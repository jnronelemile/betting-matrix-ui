const LEAGUES = {
  PremierLeague: [47, 47, 'premier_league'], LaLiga: [87, 87, 'laliga'],
  ScottishPremiership: [201, 64, 'premiership'], BrazilianSerieA: [303, 268, 'brazilian_serie_a'],
  SaudiProLeague: [306, 536, 'saudi_pro_league']
};

const date = value => typeof value === 'string' && Number.isFinite(Date.parse(value));
const season = value => String(value || '').replace(/(\d{4})\/(\d{2})$/, (_, y, n) => `${y}/${y.slice(0, 2)}${n}`);
const evidenceValid = e => e && typeof e.source === 'string' && /^https:\/\//.test(e.url || '') && date(e.collected_at);

export function analysisCurrent(analysis, now) {
  return analysis?.status === 'current' && date(analysis.generated_at) && Date.parse(analysis.generated_at) <= now && Date.parse(analysis.valid_until) > now;
}
export function topRankings(team, analysis) {
  return (analysis?.rankings || []).filter(r => Number.isInteger(r.rank) && r.rank > 0 && r.rank <= 5 && r.metric && r.value?.value != null && team.players.some(p => p.observation_id === r.observation_id && p.statistics?.season_scope === 'current' && season(p.statistics.fixture_season) === season(r.season)));
}
// A new request invalidates all earlier results, including same-batch refreshes.
export function createRequestGate() {
  let version = 0;
  return { begin() { const token = ++version; return () => token === version; }, cancel() { version++; } };
}
export function validateFixture(fixture, analyses, provider) {
  if (!['collected','partial','failed','skipped_started','unverified'].includes(fixture.status) || !date(fixture.kickoff_utc) || !Array.isArray(analyses)) return false;
  const cutoff = Date.parse(fixture.kickoff_utc);
  for (const t of fixture.teams) {
    if (typeof t.name !== 'string' || !['reported','reported_empty','unknown','failed'].includes(t.coverage) || !Array.isArray(t.players)) return false;
    const ids = new Set();
    for (const p of t.players) {
      if (!p || typeof p.name !== 'string' || !p.observation_id || ids.has(p.observation_id) || p.team_id !== t.team_id || !date(p.last_verified_at) || Date.parse(p.last_verified_at) >= cutoff || !Array.isArray(p.evidence) || !p.evidence.every(e => evidenceValid(e) && Date.parse(e.collected_at) < cutoff) || !p.statistics || typeof p.statistics !== 'object') return false;
      for (const v of Object.values(p.statistics)) if (typeof v === 'number' && !Number.isFinite(v)) return false;
      ids.add(p.observation_id);
    }
    const entries = analyses.filter(a => a?.match_id === fixture.match_id && a.team_id === t.team_id);
    if (entries.length > 1) return false;
    for (const a of entries) {
      if (!['pending','current','stale','failed'].includes(a.status) || !['prematch','retrospective'].includes(a.temporal_scope) || typeof a.text !== 'string' || !date(a.generated_at) || !date(a.valid_until) || Date.parse(a.valid_until) < Date.parse(a.generated_at) || !Array.isArray(a.observation_ids) || !a.observation_ids.every(id => ids.has(id)) || !Array.isArray(a.supplements) || !Array.isArray(a.rankings || [])) return false;
      if (a.temporal_scope === 'prematch' && (Date.parse(a.generated_at) >= cutoff || Date.parse(a.valid_until) > cutoff)) return false;
      for (const r of a.rankings || []) {
        const p = t.players.find(p => p.observation_id === r.observation_id);
        if (!p || r.match_id !== fixture.match_id || r.team_id !== t.team_id || r.provider_league_id !== provider || r.scope !== 'partial' || !r.metric || !Number.isInteger(r.rank) || r.rank < 0 || !date(r.collected_at) || Date.parse(r.collected_at) > Date.parse(a.generated_at) || !r.url?.startsWith('https://www.fotmob.com/') || p.statistics.season_scope !== 'current' || !r.season || season(r.season) !== season(p.statistics.fixture_season)) return false;
      }
      for (const s of a.supplements) if (!Array.isArray(s.observation_ids) || !s.observation_ids.every(id => ids.has(id)) || typeof s.claim !== 'string' || !Array.isArray(s.evidence) || !s.evidence.length || !s.evidence.every(e => evidenceValid(e) && (s.classification !== 'official_confirmed' || e.source === 'official'))) return false;
    }
  }
  return analyses.every(a => a && a.match_id && a.team_id);
}

export async function loadTeamPlayerIntelligence(match, options = {}) {
  const league = LEAGUES[match?.League];
  if (!league || !match?.team_player_batch_file || !match?.fotmob_match_id) return { status: 'unavailable' };
  const fetchFn = options.fetchFn || fetch;
  try {
    const manifest = options.manifest || (await import('virtual:titanium-manifest')).default;
    const suffix = `/team_player_intelligence_${league[2]}.json`;
    const paths = (manifest.teamPlayerIntelligence || []).filter(p => p.endsWith(suffix));
    if (paths.length !== 1) return { status: 'unavailable' };
    const [batchResponse, dataResponse] = await Promise.all([
      fetchFn(`/data/titanium_v2/matches/${encodeURIComponent(match.team_player_batch_file)}`, { cache: 'no-store' }),
      fetchFn(paths[0], { cache: 'no-store' })
    ]);
    if (!batchResponse.ok || !dataResponse.ok) return { status: 'unavailable' };
    const bytes = await batchResponse.arrayBuffer();
    const digest = await (options.crypto || globalThis.crypto).subtle.digest('SHA-256', bytes);
    const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
    const batch = JSON.parse(new TextDecoder().decode(bytes));
    const data = await dataResponse.json();
    if (data.task_id !== 'DATA-004' || data.schema_version !== '1.1.0' || data.storage !== 'batch' || data.batch_sha256 !== hash || !data.batch_id?.endsWith(`_${hash}`) || data.league_id !== league[0] || data.provider_league_id !== league[1] || data.league_slug !== league[2] || !Array.isArray(data.fixtures)) return { status: 'invalid' };
    const rows = Array.isArray(batch[match.League]) ? batch[match.League].filter(f => String(f.fotmob_match_id) === String(match.fotmob_match_id)) : [];
    const candidates = data.fixtures.filter(f => String(f.match_id) === String(match.fotmob_match_id));
    if (rows.length !== 1 || candidates.length !== 1) return { status: 'invalid' };
    const row = rows[0], fixture = candidates[0];
    if (fixture.league_id !== league[0] || !Array.isArray(fixture.teams) || fixture.teams.length !== 2 || row.home !== fixture.teams[0].name || row.away !== fixture.teams[1].name || row.home !== match.shortHome || row.away !== match.shortAway || !row.kickoff_utc || Date.parse(row.kickoff_utc) !== Date.parse(fixture.kickoff_utc) || Date.parse(row.kickoff_utc) !== Date.parse(match.kickoff_utc)) return { status: 'invalid' };
    if (!validateFixture(fixture, data.analyses, league[1]) || data.analyses.some(a => a.match_id === fixture.match_id && !fixture.teams.some(t => t.team_id === a.team_id))) return { status: 'invalid' };
    const analyses = fixture.teams.map(team => {
      const found = (data.analyses || []).filter(a => a.match_id === fixture.match_id && a.team_id === team.team_id && team.team_id != null);
      return found.length === 1 ? found[0] : null;
    });
    return { status: 'matched', fixture, analyses, batchHash: hash };
  } catch { return { status: 'invalid' }; }
}

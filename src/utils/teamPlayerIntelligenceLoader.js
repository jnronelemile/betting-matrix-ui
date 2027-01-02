import { areSessionsCompatible } from './titaniumLoader.js';

const SECTORS = new Set(['goalkeeper', 'defence', 'midfield', 'attack', 'unknown']);
const SIGNIFICANCE_LEVELS = new Set(['important', 'major', 'not_established']);
const DISRUPTION_STATES = new Set(['new', 'persistent', 'not_evaluable']);
const ASSESSMENT_RESULTS = new Set(['alert', 'no_alert', 'not_evaluable']);
const ALERT_LEVELS = new Set(['moderate', 'high']);
const CLAIM_FIELDS = [
  'sector_claim_ids',
  'role_claim_ids',
  'participation_claim_ids',
  'major_claim_ids',
  'temporal_claim_ids',
  'current_absence_claim_ids',
  'suspension_applicability_claim_ids',
  'relevance_claim_ids',
  'collective_disruption_claim_ids'
];

export const CANONICAL_LEAGUES = [
  { leagueId: 47, providerLeagueId: 47, slug: 'premier_league', code: 'PL', aliases: ['Premier League'] },
  { leagueId: 53, providerLeagueId: 53, slug: 'ligue_1', code: 'LIG1', aliases: ['Ligue 1'] },
  { leagueId: 54, providerLeagueId: 54, slug: 'bundesliga', code: 'BUND', aliases: ['Bundesliga'] },
  { leagueId: 55, providerLeagueId: 55, slug: 'serie_a', code: 'SERIEA', aliases: ['Serie A'] },
  { leagueId: 57, providerLeagueId: 57, slug: 'eredivisie', code: 'EDV', aliases: ['Eredivisie'] },
  { leagueId: 61, providerLeagueId: 61, slug: 'liga_portugal', code: 'POR1', aliases: ['Liga Portugal', 'Primeira Liga'] },
  { leagueId: 87, providerLeagueId: 87, slug: 'laliga', code: 'LIGA', aliases: ['La Liga', 'LaLiga'] },
  { leagueId: 101, providerLeagueId: 48, slug: 'championship', code: 'CHAM', aliases: ['Championship'] },
  { leagueId: 102, providerLeagueId: 146, slug: 'bundesliga_2', code: 'BUND2', aliases: ['2. Bundesliga', '2.Bundesliga'] },
  { leagueId: 103, providerLeagueId: 86, slug: 'serie_b', code: 'SERIEB', aliases: ['Serie B'] },
  { leagueId: 104, providerLeagueId: 140, slug: 'laliga_2', code: 'LIGA2', aliases: ['LaLiga2', 'LaLiga 2'] },
  { leagueId: 105, providerLeagueId: 110, slug: 'ligue_2', code: 'LIG2', aliases: ['Ligue 2'] },
  { leagueId: 201, providerLeagueId: 64, slug: 'premiership', code: 'PREM', aliases: ['Scottish Premiership'] },
  { leagueId: 202, providerLeagueId: 71, slug: 'tur1', code: 'TUR1', aliases: ['Süper Lig', 'Super Lig'] },
  { leagueId: 203, providerLeagueId: 63, slug: 'rus1', code: 'RUS1', aliases: ['Russian Premier League'] },
  { leagueId: 204, providerLeagueId: 40, slug: 'bel1', code: 'BEL1', aliases: ['Belgian Pro League'] },
  { leagueId: 205, providerLeagueId: 69, slug: 'sui1', code: 'SUI1', aliases: ['Swiss Super League'] },
  { leagueId: 206, providerLeagueId: 38, slug: 'aut1', code: 'AUT1', aliases: ['Austrian Bundesliga'] },
  {
    leagueId: 207,
    providerLeagueId: 135,
    slug: 'gre1',
    code: 'GRE1',
    aliases: ['Super League Greece', 'Super League Conference League Group']
  },
  { leagueId: 209, providerLeagueId: 196, slug: 'pol1', code: 'POL1', aliases: ['Ekstraklasa'] },
  { leagueId: 211, providerLeagueId: 46, slug: 'den1', code: 'DEN1', aliases: ['Superligaen'] },
  { leagueId: 230, providerLeagueId: 230, slug: 'liga_mx', code: 'MEX1', aliases: ['Liga MX'] },
  { leagueId: 301, providerLeagueId: 59, slug: 'eliteserien', code: 'NOR1', aliases: ['Eliteserien'] },
  { leagueId: 302, providerLeagueId: 67, slug: 'allsvenskan', code: 'SWE1', aliases: ['Allsvenskan'] },
  { leagueId: 303, providerLeagueId: 268, slug: 'brazilian_serie_a', code: 'BRA1', aliases: ['Brazilian Serie A'] },
  {
    leagueId: 304,
    providerLeagueId: 130,
    slug: 'mls',
    code: 'MLS',
    aliases: ['Major League Soccer', 'MLS Cup', 'MLS Cup Playoffs']
  },
  { leagueId: 306, providerLeagueId: 536, slug: 'saudi_pro_league', code: 'SAUDI', aliases: ['Saudi Pro League'] },
  {
    leagueId: 307,
    providerLeagueId: 9080,
    slug: 'k_league_1',
    code: 'KOR1',
    aliases: ['K League 1', 'K-League 1', 'K-League 1 Final Group A', 'K-League 1 Final Group B']
  },
  { leagueId: 308, providerLeagueId: 223, slug: 'j1_league', code: 'JAP1', aliases: ['J1 League'] }
];

function nameKey(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

const LEAGUE_INDEX = (() => {
  const map = new Map();
  for (const spec of CANONICAL_LEAGUES) {
    const keys = [spec.slug, spec.code, String(spec.leagueId), ...spec.aliases];
    for (const rawKey of keys) {
      const k = nameKey(rawKey);
      if (k) map.set(k, spec);
    }
  }
  return map;
})();

export function resolveLeagueSpec(leagueNameOrId) {
  if (leagueNameOrId == null) return null;
  const k = nameKey(leagueNameOrId);
  return k ? (LEAGUE_INDEX.get(k) || null) : null;
}

export function getTpiMatchKey(match) {
  if (!match?.League || !match?.fotmob_match_id) return null;
  return `${match.League}::${String(match.fotmob_match_id)}`;
}

export function isZonedTimestamp(value) {
  if (typeof value !== 'string') return false;
  if (!/(?:Z|[+-]\d{2}:\d{2})$/i.test(value.trim())) return false;
  return Number.isFinite(Date.parse(value));
}

export function normalizeSeason(value) {
  if (typeof value !== 'string') return null;
  const match = value.trim().match(/^(\d{4})(?:[/-](\d{2}|\d{4}))?$/);
  if (!match) return null;
  const start = Number.parseInt(match[1], 10);
  const end = match[2];
  if (!end) return String(start);
  let year = end.length === 4 ? Number.parseInt(end, 10) : Math.floor(start / 100) * 100 + Number.parseInt(end, 10);
  if (year < start) year += 100;
  return year === start + 1 ? `${start}/${year}` : null;
}

const date = isZonedTimestamp;
const season = value => normalizeSeason(value) || '';

const evidenceValid = e => {
  if (!e || typeof e !== 'object') return false;
  if (!['fotmob', 'official', 'journalistic'].includes(e.source)) return false;
  if (typeof e.url !== 'string' || !/^https?:\/\//.test(e.url)) return false;
  if (!date(e.collected_at)) return false;
  const collected = Date.parse(e.collected_at);
  for (const ts of [e.published_at, e.source_updated_at]) {
    if (ts != null) {
      if (!date(ts) || Date.parse(ts) > collected) return false;
    }
  }
  return true;
};

export function analysisCurrent(analysis, now, fixture = null) {
  if (
    analysis?.status !== 'current' ||
    !date(analysis.generated_at) ||
    !date(analysis.valid_until) ||
    !(Date.parse(analysis.generated_at) <= now && now < Date.parse(analysis.valid_until))
  ) {
    return false;
  }
  if (fixture) {
    if (analysis.temporal_scope !== 'prematch') return false;
    if (!date(fixture.kickoff_utc) || now >= Date.parse(fixture.kickoff_utc)) return false;
  }
  return true;
}

export function topRankings(team, analysis) {
  return (analysis?.rankings || []).filter(
    r =>
      Number.isInteger(r.rank) &&
      r.rank > 0 &&
      r.rank <= 5 &&
      r.metric &&
      r.value?.value != null &&
      team.players.some(
        p =>
          p.observation_id === r.observation_id &&
          p.statistics?.season_scope === 'current' &&
          normalizeSeason(p.statistics.fixture_season) !== null &&
          normalizeSeason(p.statistics.fixture_season) === normalizeSeason(r.season)
      )
  );
}

// A new request invalidates all earlier results, including same-batch refreshes.
export function createRequestGate() {
  let version = 0;
  return {
    begin() {
      const token = ++version;
      return () => token === version;
    },
    cancel() {
      version++;
    }
  };
}

function validateFinding(finding, analysisObsSet, teamObsSet, claimsById, { requireInterpretation = false } = {}) {
  if (!finding || typeof finding !== 'object' || Array.isArray(finding)) return false;
  if (typeof finding.text !== 'string' || finding.text.length < 1 || finding.text.length > 360) return false;
  if (!['fact', 'interpretation'].includes(finding.classification)) return false;
  if (requireInterpretation && finding.classification !== 'interpretation') return false;
  if (!Array.isArray(finding.observation_ids) || !Array.isArray(finding.claim_ids) || finding.claim_ids.length === 0) {
    return false;
  }
  for (const oid of finding.observation_ids) {
    if (!analysisObsSet.has(oid) || !teamObsSet.has(oid)) return false;
  }
  const covered = new Set();
  for (const cid of finding.claim_ids) {
    const claim = claimsById.get(cid);
    if (!claim) return false;
    if (finding.observation_ids.length > 0 && !finding.observation_ids.some(oid => claim.observation_ids.includes(oid))) {
      return false;
    }
    if (finding.classification === 'fact' && claim.classification === 'interpretation') return false;
    for (const oid of claim.observation_ids) covered.add(oid);
  }
  return finding.observation_ids.every(oid => covered.has(oid));
}

function validateStructuredAnalysis(analysis, teamObsSet, claimsById) {
  if (analysis.text !== '') return false;
  const st = analysis.structured;
  if (!st || typeof st !== 'object' || Array.isArray(st)) return false;
  if (st.task_id !== 'DATA-005' || st.rules_version !== 'data_005_v1') return false;

  const syn = st.synthesis;
  if (!syn || typeof syn !== 'object' || Array.isArray(syn)) return false;
  const analysisObsSet = new Set(analysis.observation_ids);

  if (!validateFinding(syn.main_information, analysisObsSet, teamObsSet, claimsById)) return false;
  if (syn.main_information.text.length > 240) return false;

  const findings = syn.findings || [];
  if (!Array.isArray(findings) || findings.length > 4) return false;
  for (const f of findings) {
    if (!validateFinding(f, analysisObsSet, teamObsSet, claimsById)) return false;
  }

  const sectors = syn.sectors || [];
  if (!Array.isArray(sectors) || !sectors.every(sec => SECTORS.has(sec))) return false;

  if (syn.interpretation != null) {
    if (!validateFinding(syn.interpretation, analysisObsSet, teamObsSet, claimsById, { requireInterpretation: true })) {
      return false;
    }
  }

  const uncertainties = syn.uncertainties || [];
  if (!Array.isArray(uncertainties) || uncertainties.length > 4 || !uncertainties.every(u => typeof u === 'string')) {
    return false;
  }

  const blocks = [syn.main_information, ...findings, ...(syn.interpretation ? [syn.interpretation] : [])];
  const editorialLength =
    blocks.reduce((sum, item) => sum + item.text.length, 0) +
    uncertainties.reduce((sum, item) => sum + item.length, 0);
  if (editorialLength > 1800) return false;

  const sigList = st.player_significance || [];
  if (!Array.isArray(sigList)) return false;
  const seenSigIds = new Set();
  for (const item of sigList) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
    const oid = item.observation_id;
    if (typeof oid !== 'string' || seenSigIds.has(oid) || !analysisObsSet.has(oid) || !teamObsSet.has(oid)) {
      return false;
    }
    seenSigIds.add(oid);
    if (!SIGNIFICANCE_LEVELS.has(item.level)) return false;
    if (!SECTORS.has(item.sector)) return false;
    if (!DISRUPTION_STATES.has(item.disruption_state)) return false;

    for (const field of CLAIM_FIELDS) {
      const ids = item[field];
      if (!Array.isArray(ids)) return false;
      for (const cid of ids) {
        const claim = claimsById.get(cid);
        if (!claim || !claim.observation_ids.includes(oid) || claim.classification === 'interpretation') {
          return false;
        }
      }
    }

    if (item.sector !== 'unknown' && item.sector_claim_ids.length === 0) return false;
    if (!Array.isArray(item.participation) || item.participation.length > 5) return false;
    const partMatchIds = new Set();
    for (const m of item.participation) {
      if (!m || typeof m !== 'object' || typeof m.match_id !== 'string' || !date(m.kickoff_utc) || typeof m.started !== 'boolean') {
        return false;
      }
      partMatchIds.add(m.match_id);
    }
    if (item.participation.length > 0 && (item.participation.length !== 5 || partMatchIds.size !== 5 || item.participation_claim_ids.length === 0)) {
      return false;
    }
    if (item.event_at != null && !date(item.event_at)) return false;
    if (item.prior_available_at != null && !date(item.prior_available_at)) return false;
    if (item.availability_observed_at != null && !date(item.availability_observed_at)) return false;
  }

  const aa = st.availability_assessment;
  if (aa != null) {
    if (!aa || typeof aa !== 'object' || Array.isArray(aa)) return false;
    if (!ASSESSMENT_RESULTS.has(aa.result) || !DISRUPTION_STATES.has(aa.disruption_state)) return false;
    if (!Array.isArray(aa.reasons) || !aa.reasons.every(r => typeof r === 'string')) return false;

    if (aa.result === 'alert') {
      const al = aa.alert;
      if (!al || typeof al !== 'object' || Array.isArray(al)) return false;
      if (typeof al.alert_id !== 'string' || !al.alert_id) return false;
      if (!ALERT_LEVELS.has(al.level)) return false;
      if (!Array.isArray(al.rule_ids) || al.rule_ids.length === 0 || !al.rule_ids.every(r => typeof r === 'string')) return false;
      if (!Array.isArray(al.justification) || al.justification.length === 0 || !al.justification.every(j => typeof j === 'string')) return false;
      if (!Array.isArray(al.observation_ids) || al.observation_ids.length === 0 || !al.observation_ids.every(id => teamObsSet.has(id))) {
        return false;
      }
      if (!Array.isArray(al.claim_ids) || al.claim_ids.length === 0 || !al.claim_ids.every(cid => claimsById.has(cid))) {
        return false;
      }
      if (!Array.isArray(al.sectors) || !al.sectors.every(sec => SECTORS.has(sec))) return false;
    } else if (aa.alert != null) {
      return false;
    }
  }

  return true;
}

export function validateFixture(fixture, analyses, provider, schemaVersion = '1.2.0') {
  if (
    !fixture ||
    !['collected', 'partial', 'failed', 'skipped_started', 'unverified'].includes(fixture.status) ||
    !date(fixture.kickoff_utc) ||
    !Array.isArray(fixture.teams) ||
    fixture.teams.length !== 2 ||
    !Array.isArray(analyses)
  ) {
    return false;
  }
  const cutoff = Date.parse(fixture.kickoff_utc);
  if (fixture.collected_at != null && (!date(fixture.collected_at) || Date.parse(fixture.collected_at) >= cutoff)) {
    return false;
  }
  if (fixture.evidence != null && (!evidenceValid(fixture.evidence) || Date.parse(fixture.evidence.collected_at) >= cutoff)) {
    return false;
  }

  for (const t of fixture.teams) {
    if (
      !t ||
      typeof t.name !== 'string' ||
      !['reported', 'reported_empty', 'unknown', 'failed'].includes(t.coverage) ||
      !Array.isArray(t.players)
    ) {
      return false;
    }
    const ids = new Set();
    for (const p of t.players) {
      if (
        !p ||
        typeof p.name !== 'string' ||
        !p.observation_id ||
        ids.has(p.observation_id) ||
        p.team_id !== t.team_id ||
        !date(p.last_verified_at) ||
        Date.parse(p.last_verified_at) >= cutoff ||
        !Array.isArray(p.evidence) ||
        !p.evidence.every(e => evidenceValid(e) && Date.parse(e.collected_at) < cutoff) ||
        !p.statistics ||
        typeof p.statistics !== 'object'
      ) {
        return false;
      }
      if (
        p.statistics.evidence != null &&
        (!evidenceValid(p.statistics.evidence) || Date.parse(p.statistics.evidence.collected_at) >= cutoff)
      ) {
        return false;
      }
      for (const v of Object.values(p.statistics)) {
        if (typeof v === 'number' && !Number.isFinite(v)) return false;
      }
      ids.add(p.observation_id);
    }

    const entries = analyses.filter(a => a?.match_id === fixture.match_id && a.team_id === t.team_id);
    if (entries.length > 1) return false;

    for (const a of entries) {
      if (
        !['pending', 'current', 'stale', 'failed'].includes(a.status) ||
        !['prematch', 'retrospective'].includes(a.temporal_scope) ||
        typeof a.text !== 'string' ||
        a.text.length > 1800 ||
        !date(a.generated_at) ||
        !date(a.valid_until) ||
        Date.parse(a.valid_until) < Date.parse(a.generated_at) ||
        !Array.isArray(a.observation_ids) ||
        !a.observation_ids.every(id => ids.has(id)) ||
        !Array.isArray(a.supplements) ||
        !Array.isArray(a.rankings || [])
      ) {
        return false;
      }

      const generated = Date.parse(a.generated_at);
      const validUntil = Date.parse(a.valid_until);
      if (a.temporal_scope === 'prematch' && (generated >= cutoff || validUntil > cutoff)) return false;

      for (const r of a.rankings || []) {
        const p = t.players.find(pl => pl.observation_id === r.observation_id);
        if (
          !p ||
          r.match_id !== fixture.match_id ||
          r.team_id !== t.team_id ||
          r.provider_league_id !== provider ||
          r.scope !== 'partial' ||
          !r.metric ||
          !Number.isInteger(r.rank) ||
          r.rank < 0 ||
          !date(r.collected_at) ||
          Date.parse(r.collected_at) > generated ||
          (a.temporal_scope === 'prematch' && Date.parse(r.collected_at) >= cutoff) ||
          !r.url?.startsWith('https://www.fotmob.com/') ||
          p.statistics.season_scope !== 'current' ||
          !r.season ||
          season(r.season) === '' ||
          season(r.season) !== season(p.statistics.fixture_season)
        ) {
          return false;
        }
      }

      const claimsById = new Map();
      for (const s of a.supplements) {
        if (
          !s ||
          typeof s.claim_id !== 'string' ||
          !s.claim_id ||
          claimsById.has(s.claim_id) ||
          !Array.isArray(s.observation_ids) ||
          !s.observation_ids.every(id => ids.has(id)) ||
          typeof s.claim !== 'string' ||
          !Array.isArray(s.evidence) ||
          !s.evidence.length ||
          !s.evidence.every(
            e =>
              evidenceValid(e) &&
              Date.parse(e.collected_at) <= generated &&
              (a.temporal_scope !== 'prematch' || Date.parse(e.collected_at) < cutoff) &&
              (s.classification !== 'official_confirmed' || e.source === 'official')
          )
        ) {
          return false;
        }
        if (['journalistic_report', 'official_statement_reported'].includes(s.classification)) {
          if (!s.assertion_author || !s.evidence.every(e => e.source === 'journalistic')) return false;
        }
        claimsById.set(s.claim_id, s);
      }

      if (a.structured != null) {
        if (schemaVersion !== '1.2.0') return false;
        if (!validateStructuredAnalysis(a, ids, claimsById)) return false;
      }
    }
  }

  return analyses.every(a => a && a.match_id && a.team_id);
}

export function validateEnvelope(data, { batchHash, league, sessionId = null, runId = null } = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return false;
  if (data.task_id !== 'DATA-004') return false;
  if (!['1.0.0', '1.1.0', '1.2.0'].includes(data.schema_version)) return false;
  if (!['batch', 'run', 'preparatory'].includes(data.storage)) return false;
  if (!date(data.generated_at)) return false;
  if (typeof data.batch_sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(data.batch_sha256)) return false;
  if (batchHash && data.batch_sha256 !== batchHash) return false;

  if (data.storage === 'batch') {
    if (data.run_id !== null) return false;
    if (typeof data.batch_id !== 'string' || !/^[a-z0-9_]+$/.test(data.batch_id)) return false;
    if (!data.batch_id.endsWith(`_${data.batch_sha256}`)) return false;
  } else if (data.storage === 'run') {
    if (typeof data.run_id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(data.run_id)) return false;
    if ((sessionId || runId) && !areSessionsCompatible(data.run_id, sessionId, runId)) return false;
  } else if (data.storage === 'preparatory') {
    if (data.run_id !== null) return false;
  }

  if (league) {
    if (
      data.league_id !== league.leagueId ||
      data.provider_league_id !== league.providerLeagueId ||
      data.league_slug !== league.slug
    ) {
      return false;
    }
  }

  if (!Array.isArray(data.fixtures)) return false;
  if (data.schema_version === '1.0.0' && data.analyses === undefined) return true;
  if (!Array.isArray(data.analyses)) return false;

  const keys = new Set();
  for (const a of data.analyses) {
    if (!a || typeof a.match_id !== 'string' || typeof a.team_id !== 'string') return false;
    const key = `${a.match_id}::${a.team_id}`;
    if (keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}

export function verifyFileAttestation({ path, fileSha256, bytesLength, data, attestation }) {
  if (!attestation || typeof attestation !== 'object' || attestation.schema_version !== 'tpi_attestation_v1') {
    return {
      verified: false,
      status: 'not_provided',
      applicable: false,
      fileSha256: fileSha256 || null,
      validator: null,
      reason: null
    };
  }
  if (attestation.batch_sha256 && data?.batch_sha256 && attestation.batch_sha256 !== data.batch_sha256) {
    return {
      verified: false,
      status: 'obsolete',
      applicable: false,
      fileSha256: fileSha256 || null,
      validator: null,
      reason: 'ATTESTATION_BATCH_MISMATCH'
    };
  }
  const entry = attestation.files?.[path];
  if (!entry || typeof entry !== 'object') {
    return {
      verified: false,
      status: 'not_provided',
      applicable: false,
      fileSha256: fileSha256 || null,
      validator: null,
      reason: null
    };
  }
  if (!fileSha256 || typeof bytesLength !== 'number') {
    return {
      verified: false,
      status: 'integrity_error',
      applicable: true,
      fileSha256: fileSha256 || null,
      validator: null,
      reason: 'RAW_BYTES_UNAVAILABLE'
    };
  }
  if (entry.file_sha256 !== fileSha256 || entry.bytes_length !== bytesLength) {
    return {
      verified: false,
      status: 'integrity_error',
      applicable: true,
      fileSha256,
      validator: null,
      reason: 'ATTESTATION_FILE_HASH_MISMATCH'
    };
  }
  if (
    data &&
    (entry.schema_version !== data.schema_version ||
      entry.storage !== data.storage ||
      entry.batch_sha256 !== data.batch_sha256 ||
      entry.league_id !== data.league_id ||
      entry.provider_league_id !== data.provider_league_id ||
      entry.league_slug !== data.league_slug)
  ) {
    return {
      verified: false,
      status: 'integrity_error',
      applicable: true,
      fileSha256,
      validator: null,
      reason: 'ATTESTATION_METADATA_MISMATCH'
    };
  }
  return {
    verified: true,
    status: 'verified',
    applicable: true,
    fileSha256,
    validator: attestation.validator || null,
    reason: null
  };
}

/**
 * Evaluate the consumer-facing state of a team's availability alert without recalculating DATA-005 rules.
 */
export function evaluateTeamAlertState(analysis, fixture, now, options = {}) {
  if (options.attestation?.status === 'integrity_error') {
    return {
      state: 'integrity_error',
      alert: null,
      reason: options.attestation.reason || 'INTEGRITY_ERROR'
    };
  }
  if (!analysis) {
    return { state: 'unavailable', alert: null, reason: 'NO_ANALYSIS' };
  }
  if (analysis.status === 'pending' || analysis.status === 'failed') {
    return { state: analysis.status, alert: null, reason: analysis.error || null };
  }
  if (!analysis.structured) {
    return { state: 'unavailable', alert: null, reason: 'NON_STRUCTURED_ANALYSIS' };
  }
  if (analysis.temporal_scope !== 'prematch') {
    return { state: 'retrospective', alert: null, reason: 'RETROSPECTIVE_NO_LIVE_ALERT' };
  }

  const gen = date(analysis.generated_at) ? Date.parse(analysis.generated_at) : NaN;
  const exp = date(analysis.valid_until) ? Date.parse(analysis.valid_until) : NaN;
  const ko = date(fixture?.kickoff_utc) ? Date.parse(fixture.kickoff_utc) : NaN;
  if (!Number.isFinite(now) || !Number.isFinite(gen) || !Number.isFinite(exp) || !Number.isFinite(ko)) {
    return { state: 'integrity_error', alert: null, reason: 'INVALID_TIMESTAMP' };
  }

  if (analysis.status !== 'current' || now >= exp || now >= ko) {
    return {
      state: 'expired',
      alert: null,
      reason: now >= ko ? 'KICKOFF_REACHED' : now >= exp ? 'VALID_UNTIL_EXPIRED' : 'ANALYSIS_STALE'
    };
  }
  if (now < gen) {
    return { state: 'not_yet_valid', alert: null, reason: 'BEFORE_GENERATED_AT' };
  }

  const assessment = analysis.structured.availability_assessment;
  if (!assessment) {
    return { state: 'unavailable', alert: null, reason: 'MISSING_ASSESSMENT' };
  }
  if (assessment.result === 'alert' && assessment.alert) {
    return { state: 'active_alert', alert: assessment.alert, reason: null };
  }
  if (assessment.result === 'no_alert') {
    return { state: 'no_alert', alert: null, reason: null };
  }
  return {
    state: 'not_evaluable',
    alert: null,
    reason: null,
    reasons: assessment.reasons || []
  };
}

export function getActiveTeamAlert(analysis, fixture, now, options = {}) {
  const evaluated = evaluateTeamAlertState(analysis, fixture, now, options);
  return evaluated.state === 'active_alert' ? evaluated.alert : null;
}

async function sha256Hex(buffer, cryptoImpl) {
  const digest = await cryptoImpl.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}

async function readJsonPayload(response, cryptoImpl) {
  if (typeof response.arrayBuffer === 'function') {
    const bytes = await response.arrayBuffer();
    const fileSha256 = await sha256Hex(bytes, cryptoImpl);
    const data = JSON.parse(new TextDecoder().decode(bytes));
    return { data, fileSha256, bytesLength: bytes.byteLength };
  }
  const data = await response.json();
  return { data, fileSha256: null, bytesLength: null };
}

function matchFixtureAndBuildResult({
  match,
  league,
  batch,
  batchHash,
  data,
  attestationStatus
}) {
  if (!validateEnvelope(data, { batchHash, league, sessionId: match.session_id, runId: match.run_id })) {
    return { status: 'invalid', reason: 'INVALID_ENVELOPE' };
  }
  const allAnalyses = Array.isArray(data.analyses) ? data.analyses : [];
  const batchLeagueRows = Array.isArray(batch[match.League]) ? batch[match.League] : [];
  const rows = batchLeagueRows.filter(f => String(f.fotmob_match_id) === String(match.fotmob_match_id));
  const candidates = data.fixtures.filter(f => String(f.match_id) === String(match.fotmob_match_id));
  if (rows.length !== 1 || candidates.length !== 1) {
    return { status: 'invalid', reason: 'FIXTURE_MATCH_COUNT_INVALID' };
  }
  const row = rows[0];
  const fixture = candidates[0];
  if (
    fixture.league_id !== league.leagueId ||
    !Array.isArray(fixture.teams) ||
    fixture.teams.length !== 2 ||
    row.home !== fixture.teams[0].name ||
    row.away !== fixture.teams[1].name ||
    row.home !== match.shortHome ||
    row.away !== match.shortAway ||
    !row.kickoff_utc ||
    Date.parse(row.kickoff_utc) !== Date.parse(fixture.kickoff_utc) ||
    Date.parse(row.kickoff_utc) !== Date.parse(match.kickoff_utc)
  ) {
    return { status: 'invalid', reason: 'FIXTURE_IDENTITY_MISMATCH' };
  }
  const fixtureAnalyses = allAnalyses.filter(a => a && a.match_id === fixture.match_id);
  if (
    !validateFixture(fixture, fixtureAnalyses, league.providerLeagueId, data.schema_version) ||
    fixtureAnalyses.some(a => !fixture.teams.some(t => t.team_id === a.team_id))
  ) {
    return { status: 'invalid', reason: 'FIXTURE_VALIDATION_FAILED' };
  }
  const analyses = fixture.teams.map(team => {
    const found = fixtureAnalyses.filter(a => a.team_id === team.team_id && team.team_id != null);
    return found.length === 1 ? found[0] : null;
  });
  return {
    status: 'matched',
    fixture,
    analyses,
    batchHash,
    schemaVersion: data.schema_version,
    storage: data.storage,
    attestation: attestationStatus
  };
}

export async function loadTeamPlayerIntelligence(match, options = {}) {
  const league = resolveLeagueSpec(match?.League);
  if (!league || !match?.team_player_batch_file || !match?.fotmob_match_id) {
    return { status: 'unavailable' };
  }
  const fetchFn = options.fetchFn || fetch;
  const cryptoImpl = options.crypto || globalThis.crypto;
  try {
    const manifest = options.manifest || (await import('virtual:titanium-manifest')).default;
    const suffix = `/team_player_intelligence_${league.slug}.json`;
    const paths = (manifest.teamPlayerIntelligence || []).filter(p => p.endsWith(suffix));
    if (paths.length !== 1) return { status: 'unavailable' };

    const [batchResponse, dataResponse] = await Promise.all([
      fetchFn(`/data/titanium_v2/matches/${encodeURIComponent(match.team_player_batch_file)}`, { cache: 'no-store' }),
      fetchFn(paths[0], { cache: 'no-store' })
    ]);
    if (!batchResponse.ok || !dataResponse.ok) return { status: 'unavailable' };

    const batchPayload = await readJsonPayload(batchResponse, cryptoImpl);
    if (!batchPayload.fileSha256) return { status: 'invalid', reason: 'BATCH_BYTES_UNAVAILABLE' };
    const tpiPayload = await readJsonPayload(dataResponse, cryptoImpl);
    const attestationStatus = verifyFileAttestation({
      path: paths[0],
      fileSha256: tpiPayload.fileSha256,
      bytesLength: tpiPayload.bytesLength,
      data: tpiPayload.data,
      attestation: options.attestation
    });

    return matchFixtureAndBuildResult({
      match,
      league,
      batch: batchPayload.data,
      batchHash: batchPayload.fileSha256,
      data: tpiPayload.data,
      attestationStatus
    });
  } catch {
    return { status: 'invalid', reason: 'LOAD_EXCEPTION' };
  }
}

/**
 * Load and validate TPI datasets across a list of matches with 1 fetch per batch file and 1 fetch per league file.
 */
export async function loadTeamPlayerIntelligenceBatch(matches, options = {}) {
  const fetchFn = options.fetchFn || fetch;
  const cryptoImpl = options.crypto || globalThis.crypto;
  const manifest = options.manifest || (await import('virtual:titanium-manifest')).default;
  const attestationSource = options.attestation;

  const matchResults = new Map();
  const leagueStates = new Map();
  const batchHashes = new Map();
  const batchCache = new Map();
  const leagueCache = new Map();
  let fetchCount = 0;

  const getBatch = async batchFile => {
    if (!batchCache.has(batchFile)) {
      batchCache.set(
        batchFile,
        (async () => {
          fetchCount++;
          const res = await fetchFn(`/data/titanium_v2/matches/${encodeURIComponent(batchFile)}`, {
            cache: 'no-store'
          });
          if (!res.ok) return { ok: false };
          const payload = await readJsonPayload(res, cryptoImpl);
          if (!payload.fileSha256) return { ok: false };
          batchHashes.set(batchFile, payload.fileSha256);
          return { ok: true, batch: payload.data, batchHash: payload.fileSha256 };
        })()
      );
    }
    return batchCache.get(batchFile);
  };

  const getLeague = async league => {
    if (!leagueCache.has(league.slug)) {
      leagueCache.set(
        league.slug,
        (async () => {
          const suffix = `/team_player_intelligence_${league.slug}.json`;
          const paths = (manifest.teamPlayerIntelligence || []).filter(p => p.endsWith(suffix));
          if (paths.length !== 1) return { status: 'unavailable' };
          fetchCount++;
          const res = await fetchFn(paths[0], { cache: 'no-store' });
          if (!res.ok) return { status: 'unavailable' };
          const payload = await readJsonPayload(res, cryptoImpl);
          const attestation = verifyFileAttestation({
            path: paths[0],
            fileSha256: payload.fileSha256,
            bytesLength: payload.bytesLength,
            data: payload.data,
            attestation: attestationSource
          });
          return { status: 'loaded', path: paths[0], data: payload.data, attestation };
        })()
      );
    }
    return leagueCache.get(league.slug);
  };

  for (const match of matches || []) {
    const key = getTpiMatchKey(match);
    const league = resolveLeagueSpec(match?.League);
    if (!key || !league || !match?.team_player_batch_file) {
      if (key) matchResults.set(key, { status: 'unavailable' });
      continue;
    }

    try {
      const [batchState, leagueState] = await Promise.all([
        getBatch(match.team_player_batch_file),
        getLeague(league)
      ]);
      if (!batchState.ok || leagueState.status !== 'loaded') {
        matchResults.set(key, { status: 'unavailable' });
        leagueStates.set(league.slug, { status: 'unavailable' });
        continue;
      }
      leagueStates.set(league.slug, {
        status: 'loaded',
        schemaVersion: leagueState.data?.schema_version,
        storage: leagueState.data?.storage,
        attestation: leagueState.attestation
      });
      const result = matchFixtureAndBuildResult({
        match,
        league,
        batch: batchState.batch,
        batchHash: batchState.batchHash,
        data: leagueState.data,
        attestationStatus: leagueState.attestation
      });
      matchResults.set(key, result);
    } catch {
      matchResults.set(key, { status: 'invalid', reason: 'LOAD_EXCEPTION' });
    }
  }

  return { matches: matchResults, leagueStates, batchHashes, fetchCount };
}

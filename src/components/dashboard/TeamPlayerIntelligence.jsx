import React, { useEffect, useState, useRef } from 'react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { TeamLogo } from '../../utils/teamLogos';
import { PlayerAvailabilityIcon, AvailabilityIcon } from '../SquadAvailability';
import { availabilityKind, availabilityLabels } from '../../utils/squadAvailability';
import { loadTeamPlayerIntelligence, analysisCurrent, topRankings, createRequestGate } from '../../utils/teamPlayerIntelligenceLoader';

const coverageLabels = { reported: 'Liste fournisseur signalée · couverture non exhaustive', reported_empty: 'Liste fournisseur explicitement vide', unknown: 'Couverture des indisponibilités inconnue', failed: 'Collecte des indisponibilités en échec' };
const statusLabels = { injured: 'Blessé signalé', doubtful: 'Incertain', suspended: 'Suspendu signalé' };
const labels = { matches: 'Matchs', starts: 'Titularisations', minutes: 'Minutes', goals: 'Buts', assists: 'Passes décisives', xg: 'xG', xa: 'xA', chances_created: 'Occasions créées', interceptions: 'Interceptions', shots: 'Tirs', tackles: 'Tacles', total_tackle: 'Tacles · classement fournisseur' };
const status = p => statusLabels[p.availability] || `Statut signalé : ${p.availability || 'inconnu'}`;
const dateLabel = v => { const n = Date.parse(v); return Number.isFinite(n) ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(n) + ' UTC' : 'Inconnue'; };
const box = 'rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 min-w-0';
const validStats = p => p.statistics?.season_scope === 'current' && ['available', 'partial'].includes(p.statistics?.status);

// Fixed display priorities: participation, then up to two non-zero profile-relevant values.
export function metricsForPlayer(p) {
  const s = p.statistics || {};
  if (!validStats(p)) return [];
  const position = (p.position || '').toLowerCase();
  const keys = /keeper|goalkeeper/.test(position) ? [] : /back|defender|defensive/.test(position) ? ['interceptions','tackles','chances_created','xa','assists','goals','xg'] : ['chances_created','xa','assists','goals','xg','interceptions','shots'];
  return keys.filter(k => typeof s[k] === 'number' && Number.isFinite(s[k]) && s[k] !== 0).slice(0, 2);
}
function Numbers({ player, compact = false }) {
  const s = player.statistics || {};
  if (!validStats(player)) return <span className="text-xs text-slate-500">{s.season_scope === 'historical' ? `Statistiques historiques · ${s.season || 'saison inconnue'}` : 'Statistiques non vérifiées'}</span>;
  const keys = compact ? [...['minutes','starts'].filter(k => s[k] != null), ...metricsForPlayer(player), ...['matches'].filter(k => s[k] != null)].slice(0, 3) : [...['matches','starts','minutes'].filter(k => s[k] != null), ...metricsForPlayer(player)];
  return compact ? <dl className="mt-2 grid grid-cols-3 gap-2">{keys.map(k => <div key={k} className="min-w-0"><dt className="text-[10px] leading-tight text-slate-500 dark:text-slate-400">{labels[k]}</dt><dd className="mt-0.5 text-base font-bold tabular-nums text-slate-900 dark:text-slate-100">{s[k]}</dd></div>)}</dl> : <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">{keys.map(k => <span key={k}><strong className="tabular-nums">{s[k]}</strong> <span className="text-slate-500 dark:text-slate-400">{labels[k]}</span></span>)}</div>;
}
export function selectInsights(team, analysis, now, fixture) {
  if (fixture.status === 'skipped_started') return [];
  const ranks = analysisCurrent(analysis, now) ? topRankings(team, analysis) : [];
  return team.players.filter(p => validStats(p) && (typeof p.statistics.minutes === 'number' || ranks.some(r => r.observation_id === p.observation_id))).map(p => ({ player: p, rank: ranks.filter(r => r.observation_id === p.observation_id).sort((a,b) => a.rank - b.rank)[0] }))
    .sort((a,b) => Number(Boolean(b.rank)) - Number(Boolean(a.rank)) || (a.rank?.rank ?? 99) - (b.rank?.rank ?? 99) || (a.player.availability === 'injured' ? 0 : a.player.availability === 'doubtful' ? 1 : 2) - (b.player.availability === 'injured' ? 0 : b.player.availability === 'doubtful' ? 1 : 2) || (b.player.statistics.minutes ?? -1) - (a.player.statistics.minutes ?? -1) || a.player.name.localeCompare(b.player.name))
    .slice(0,2);
}
function PlayerCard({ player, analysis, now }) {
  const s = player.statistics || {};
  const ranks = (analysis?.rankings || []).filter(r => r.observation_id === player.observation_id);
  return <article className={`${box} space-y-2`}><div className="flex flex-wrap justify-between gap-1"><div><strong>{player.name}</strong><div className="text-xs text-slate-500">{player.position || 'Poste non renseigné'}</div></div><Badge variant={player.availability === 'injured' ? 'danger' : 'warning'}><PlayerAvailabilityIcon player={player} /> {status(player)}</Badge></div>
    <Numbers player={player} /><p className="text-xs text-slate-500">{validStats(player) ? `Saison ${s.season || 'inconnue'} · statistiques individuelles` : ''}</p>
    <p className="text-xs text-slate-500">Dernière apparition au club observée : {dateLabel(s.last_club_appearance_at)} · Vérifié : {dateLabel(player.last_verified_at)}</p>
    <details className="text-xs" data-no-swipe="true"><summary className="cursor-pointer font-semibold">Profil complet et sources</summary><p>Motif : {player.reason || 'inconnu'} · Début : {dateLabel(player.unavailable_since)} · Retour : {player.expected_return || 'inconnu'}</p>
      {ranks.map((r,i) => <p key={i}>{!analysisCurrent(analysis, now) && 'Classement historique ou périmé · '}{labels[r.metric] || r.metric} · rang {r.rank} · valeur fournisseur {r.value?.value ?? '—'} · {r.season} · liste partielle ({r.depth}) {r.url && <a className="underline" href={r.url} target="_blank" rel="noreferrer">Source</a>}</p>)}
      {(player.evidence || []).filter(e => /^https:\/\//.test(e.url || '')).map((e,i) => <p key={i}><a className="underline" href={e.url} target="_blank" rel="noreferrer">{e.source}</a> · Collecté {dateLabel(e.collected_at)}</p>)}
      <details><summary className="cursor-pointer">Données complètes et métadonnées</summary><pre className="whitespace-pre-wrap break-words">{JSON.stringify(player, null, 2)}</pre></details>
    </details>
  </article>;
}
// Only explicit source formatting is interpreted; no sentence splitting or generated prose.
function InlineText({ text }) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => part.startsWith('**') && part.endsWith('**') ? <strong key={i} className="font-bold text-slate-950 dark:text-white">{part.slice(2,-2)}</strong> : part);
}
export function AnalysisText({ text }) {
  const blocks = [];
  let paragraph = [], list = [];
  const flushParagraph = () => { if (paragraph.length) { blocks.push({ type: 'paragraph', lines: paragraph }); paragraph = []; } };
  const flushList = () => { if (list.length) { blocks.push({ type: 'list', lines: list }); list = []; } };
  for (const line of text.split(/\r?\n/)) {
    const heading = line.match(/^### +(.+)$/);
    const item = line.match(/^[-*] +(.+)$/);
    if (!line.trim()) { flushParagraph(); flushList(); }
    else if (heading) { flushParagraph(); flushList(); blocks.push({ type: 'heading', text: heading[1] }); }
    else if (item) { flushParagraph(); list.push(item[1]); }
    else { flushList(); paragraph.push(line); }
  }
  flushParagraph(); flushList();
  return <div className="space-y-2.5 text-sm leading-6 text-slate-700 dark:text-slate-300 break-words">{blocks.map((block,i) => {
    if (block.type === 'heading') return <h5 key={i} className="pt-2 first:pt-0 text-sm font-bold tracking-tight text-indigo-700 dark:text-indigo-300"><InlineText text={block.text} /></h5>;
    if (block.type === 'list') return <ul key={i} className="list-disc pl-5 space-y-1 marker:text-indigo-500 dark:marker:text-indigo-400">{block.lines.map((line,j) => <li key={j}><InlineText text={line} /></li>)}</ul>;
    return <p key={i} className="whitespace-pre-line"><InlineText text={block.lines.join('\n')} /></p>;
  })}</div>;
}
function AnalysisStatus({ analysis, now }) {
  if (!analysis) return <Badge>Synthèse non disponible</Badge>;
  if (analysisCurrent(analysis,now)) return <Badge variant="info">Synthèse courante</Badge>;
  if (analysis.status === 'stale' || (analysis.status === 'current' && Date.parse(analysis.valid_until) <= now)) return <Badge variant="warning">Synthèse périmée</Badge>;
  return <Badge>{analysis.status === 'failed' ? 'Synthèse en échec' : 'Synthèse en attente'}</Badge>;
}
function TeamPanel({ team, fixture, analysis, now, side }) {
  const selections = selectInsights(team, analysis, now, fixture);
  const hasPlayers = fixture.status !== 'skipped_started' && team.players.length > 0;
  const counts = Object.entries(team.players.reduce((a,p) => { const kind=availabilityKind(p); a[kind]=(a[kind] || 0)+1; return a; },{})).sort(([a],[b]) => ['injured','doubtful','red_card','yellow_card','suspended','other'].indexOf(a) - ['injured','doubtful','red_card','yellow_card','suspended','other'].indexOf(b));
  return <Card className="h-full lg:grid lg:grid-rows-subgrid lg:row-span-4 [&>div]:contents">
    <header className="flex items-center gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800">
      <TeamLogo teamName={team.name} teamId={team.team_id} size="w-10 h-10" />
      <div className="min-w-0"><div className="text-[10px] uppercase tracking-widest text-slate-500">{side}</div><h3 className="font-bold text-base tracking-tight text-slate-900 dark:text-white break-words">{team.name}</h3></div>
    </header>
    <div className="contents">
      <div className="px-4 sm:px-5 pt-3 space-y-1.5"><div className="flex flex-wrap gap-1.5">{hasPlayers && counts.map(([label,n]) => <Badge key={label} className="inline-flex items-center gap-1" variant={label === 'injured' ? 'danger' : 'warning'}><AvailabilityIcon kind={label} /> {n} · {availabilityLabels[label]}</Badge>)}</div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{coverageLabels[team.coverage] || 'Couverture invalide'}{fixture.status === 'partial' && ' · Collecte partielle'}{fixture.status === 'skipped_started' && ' · Collecte ignorée : rencontre déjà commencée.'}</p>
      </div>
      <section aria-label={`Analyse ${team.name}`} className="px-4 sm:px-5 pt-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Analyse</h4><AnalysisStatus analysis={analysis} now={now} /></div>
        {analysis?.text && <AnalysisText text={analysis.text} />}
      </section>
      <div className="px-4 sm:px-5 pt-3 pb-4 space-y-3">{selections.length > 0 && <section aria-label={`Key Insights ${team.name}`} className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Key Insights</h4>
        {selections.map(({player,rank}) => <article key={player.observation_id} className={box}><div className="text-sm font-semibold">{player.name}<span className="ml-2 font-normal text-xs text-slate-500"><PlayerAvailabilityIcon player={player} /> {status(player)}</span></div>
          
          {rank && <p className="text-xs my-1"><AvailabilityIcon kind="trophy" /> <strong>Top {rank.rank}</strong> · {labels[rank.metric] || rank.metric} · valeur fournisseur {rank.value?.value ?? '—'} · {rank.season} · liste partielle</p>}
          <div className="mt-1"><Numbers player={player} compact /></div><p className="text-[11px] text-slate-500 mt-1">Statistiques individuelles · saison {player.statistics.season}</p>
          <details className="mt-2 text-xs" data-no-swipe="true"><summary className="cursor-pointer font-medium">Profil et sources</summary><PlayerCard player={player} analysis={analysis} now={now} /></details>
        </article>)}
      </section>}
      {hasPlayers && team.players.some(p => !selections.some(s => s.player.observation_id === p.observation_id)) && <details className="text-sm border-t border-slate-200 dark:border-slate-800 pt-2" data-no-swipe="true"><summary className="cursor-pointer font-semibold">Autres joueurs signalés — {team.players.filter(p => !selections.some(s => s.player.observation_id === p.observation_id)).length}</summary><div className="space-y-2 mt-2">{team.players.filter(p => !selections.some(s => s.player.observation_id === p.observation_id)).map(p => <PlayerCard key={p.observation_id} player={p} analysis={analysis} now={now} />)}</div></details>}
      <details className="text-xs border-t border-slate-200 dark:border-slate-800 pt-2" data-no-swipe="true"><summary className="cursor-pointer font-medium">Qualifications, sources et détails</summary>
        <div className="space-y-2 mt-2 text-slate-600 dark:text-slate-400"><p>Signalements fournisseur, sans confirmation officielle automatique. Liste non exhaustive. Le tri par minutes documentées ne mesure pas l’importance sportive.</p>
          {team.players.some(p => p.statistics?.team_scope === 'unverified') && <p>Attribution exclusive au club non vérifiée : les statistiques individuelles de saison peuvent couvrir plusieurs clubs.</p>}
          {analysis && <><p>Rédigée : {dateLabel(analysis.generated_at)} · Échéance : {dateLabel(analysis.valid_until)}</p><details><summary className="cursor-pointer">Texte source intégral</summary><p className="whitespace-pre-wrap">{analysis.text}</p></details></>}
          {analysis?.supplements?.map((s,i) => <p key={i}>{s.classification} · {s.assertion_author || ''} · {s.claim} {s.evidence?.map((e,j) => <a key={j} href={e.url} target="_blank" rel="noreferrer" className="underline"> {e.source}</a>)}</p>)}
          <details><summary className="cursor-pointer">Full Analysis &amp; Evidence · données originales</summary><pre className="whitespace-pre-wrap break-words">{JSON.stringify({fixture: {...fixture, teams:[team]}, analysis}, null, 2)}</pre></details>
        </div>
      </details>
      </div>
    </div>
  </Card>;
}
export function IntelligenceContent({ fixture, analyses, now }) {
  return <div className="space-y-3">
    {Date.parse(fixture.kickoff_utc) <= now && fixture.teams.some(t => t.players.length) && <p className="text-xs text-amber-700 dark:text-amber-400">Observations pré-match historiques ; état actuel non vérifié.</p>}
    <div className="grid grid-cols-1 lg:grid-cols-2 lg:auto-rows-auto gap-3 lg:gap-x-3 lg:gap-y-0 items-stretch">{fixture.teams.map((team,i) => <TeamPanel key={team.name} team={team} fixture={fixture} analysis={analyses[i]} now={now} side={i ? 'Extérieur' : 'Domicile'} />)}</div>
  </div>;
}
export default function TeamPlayerIntelligence({ match }) {
  const key = `${match?.team_player_batch_file || ''}:${match?.fotmob_match_id || ''}:${match?.kickoff_utc || ''}:${match?.League || ''}`;
  const gate = useRef(createRequestGate());
  const [state, setState] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const refresh = () => { const active = gate.current.begin(); setNow(Date.now()); loadTeamPlayerIntelligence(match).then(result => { if (active()) { setNow(Date.now()); setState({ key, ...result }); } }); };
    setState(null); refresh();
    window.addEventListener('focus', refresh);
    return () => { gate.current.cancel(); window.removeEventListener('focus', refresh); };
  }, [key]);
  useEffect(() => { if (state?.key !== key) return; const times = (state.analyses || []).map(a => Date.parse(a?.valid_until)).filter(t => t > Date.now()); if (!times.length) return; const timer = setTimeout(() => setNow(Date.now()), Math.max(0, Math.min(2147483647, Math.min(...times) - Date.now()))); return () => clearTimeout(timer); }, [state, key, now]);
  const value = state?.key === key ? state : null;
  return <section className="mb-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-slate-900 dark:text-slate-100"><h2 className="font-bold text-lg mb-3">Team &amp; Player Intelligence</h2>
    {!value ? <p>Chargement…</p> : value.status !== 'matched' ? <p>Informations indisponibles ou identité non vérifiée pour cette rencontre.</p> : <IntelligenceContent fixture={value.fixture} analyses={value.analyses} now={now} />}
  </section>;
}

import React, { useEffect, useState, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Clock, FileText, HelpCircle, Info, ShieldAlert, XCircle } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { TeamLogo } from '../../utils/teamLogos';
import { PlayerAvailabilityIcon, AvailabilityIcon } from '../SquadAvailability';
import { availabilityKind, availabilityLabels } from '../../utils/squadAvailability';
import {
  loadTeamPlayerIntelligence,
  analysisCurrent,
  evaluateTeamAlertState,
  topRankings,
  createRequestGate
} from '../../utils/teamPlayerIntelligenceLoader';

const coverageLabels = {
  reported: 'Liste fournisseur signalée · couverture non exhaustive',
  reported_empty: 'Liste fournisseur explicitement vide',
  unknown: 'Couverture des indisponibilités inconnue',
  failed: 'Collecte des indisponibilités en échec'
};
const statusLabels = {
  injured: 'Blessé signalé',
  doubtful: 'Incertain',
  suspended: 'Suspendu signalé',
  absent: 'Absent signalé',
  return_expected: 'Retour attendu',
  returned: 'De retour',
  available: 'Disponible',
  unknown: 'Statut inconnu'
};
const sectorLabels = {
  goalkeeper: 'Gardien',
  defence: 'Défense',
  midfield: 'Milieu',
  attack: 'Attaque',
  unknown: 'Secteur non établi'
};
const significanceLabels = {
  major: 'Majeur',
  important: 'Important',
  not_established: 'Non établi'
};
const disruptionLabels = {
  new: 'Nouvelle perturbation',
  persistent: 'Perturbation persistante',
  not_evaluable: 'Temporalité non établie'
};
const ruleLabels = {
  new_important: 'Nouvelle indisponibilité d’un joueur important',
  sector_accumulation: 'Accumulation d’au moins deux joueurs importants indisponibles dans un même secteur',
  persistent_major: 'Joueur majeur en indisponibilité persistante avec pertinence actuelle étayée',
  new_major: 'Nouvelle indisponibilité d’un joueur majeur',
  new_sector_accumulation: 'Au moins deux nouvelles indisponibilités importantes dans un même secteur',
  new_collective_accumulation: 'Trois nouvelles indisponibilités importantes tous secteurs confondus',
  persistent_major_collective_disruption: 'Perturbation collective actuelle autour d’un joueur majeur persistant'
};
const assessmentReasonLabels = {
  IMPORTANCE_NOT_ESTABLISHED: 'Importance sportive non établie sur les preuves disponibles',
  CURRENT_ABSENCE_NOT_ESTABLISHED: 'Indisponibilité actuelle non établie',
  ABSENCE_NOT_ESTABLISHED: 'Absence non établie',
  SUSPENSION_APPLICABILITY_UNKNOWN: 'Applicabilité de la suspension à la compétition cible non vérifiée',
  RETROSPECTIVE_NO_LIVE_ALERT: 'Analyse rétrospective : aucune alerte active émise',
  SQUAD_COVERAGE_UNKNOWN: 'Couverture de la liste fournisseur inconnue ou en échec',
  DISRUPTION_NOT_EVALUABLE: 'Temporalité (nouvelle vs persistante) non évaluable',
  NO_ANALYSIS: 'Analyse non disponible',
  MISSING_ASSESSMENT: 'Évaluation structurée absente',
  INTEGRITY_UNVERIFIED: 'Attestation d’intégrité non vérifiée',
  KICKOFF_REACHED: 'Rencontre déjà commencée : analyse pré-match expirée',
  VALID_UNTIL_EXPIRED: 'Échéance de validité dépassée',
  ANALYSIS_STALE: 'Analyse marquée périmée suite à une évolution factuelle',
  BEFORE_GENERATED_AT: 'Horodatage courant antérieur à la génération'
};
const supplementLabels = {
  official_confirmed: 'Confirmé officiellement',
  provider_reported: 'Signalement fournisseur',
  journalistic_report: 'Source journalistique',
  official_statement_reported: 'Déclaration officielle rapportée',
  interpretation: 'Interprétation'
};
const confirmationLabels = {
  official_confirmed: 'Confirmation officielle',
  provider_reported: 'Signalement fournisseur',
  unverified: 'Confirmation non établie',
  unknown: 'Confirmation inconnue'
};
const suspensionLabels = {
  applicable: 'Suspension applicable',
  not_applicable: 'Suspension non applicable',
  unverified: 'Applicabilité non vérifiée',
  unknown: 'Applicabilité inconnue'
};
const labels = {
  matches: 'Matchs',
  starts: 'Titularisations',
  minutes: 'Minutes',
  goals: 'Buts',
  assists: 'Passes décisives',
  xg: 'xG',
  xa: 'xA',
  chances_created: 'Occasions créées',
  interceptions: 'Interceptions',
  shots: 'Tirs',
  tackles: 'Tacles',
  total_tackle: 'Tacles · classement fournisseur'
};
const status = p => statusLabels[p.availability] || `Statut signalé : ${p.availability || 'inconnu'}`;
const dateLabel = v => {
  const n = Date.parse(v);
  return Number.isFinite(n) ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }).format(n) + ' UTC' : 'Inconnue';
};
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

const SIGNIFICANCE_ORDER = { major: 0, important: 1, not_established: 2 };
const DISRUPTION_ORDER = { new: 0, persistent: 1, not_evaluable: 2 };

/**
 * Prioritize players in DATA-005 structured analyses strictly using native
 * player_significance levels and active alert involvement (no minutes/ranking heuristic).
 */
export function selectStructuredPlayers(team, analysis, activeAlert = null) {
  const players = Array.isArray(team?.players) ? team.players : [];
  const sigMap = new Map(
    (analysis?.structured?.player_significance || []).map(sig => [sig.observation_id, sig])
  );
  const alertObsIds = new Set(activeAlert?.observation_ids || []);
  const ordered = players
    .map((player, index) => {
      const significance = sigMap.get(player.observation_id) || null;
      const inActiveAlert = alertObsIds.has(player.observation_id);
      const level = significance?.level || 'not_established';
      return { player, significance, inActiveAlert, level, index };
    })
    .sort((a, b) =>
      Number(b.inActiveAlert) - Number(a.inActiveAlert)
      || (SIGNIFICANCE_ORDER[a.level] ?? 3) - (SIGNIFICANCE_ORDER[b.level] ?? 3)
      || (DISRUPTION_ORDER[a.significance?.disruption_state] ?? 3) - (DISRUPTION_ORDER[b.significance?.disruption_state] ?? 3)
      || a.index - b.index
    );

  const highlighted = ordered.filter(
    item => item.inActiveAlert || item.level === 'major' || item.level === 'important'
  );
  const secondary = ordered.filter(
    item => !item.inActiveAlert && item.level !== 'major' && item.level !== 'important'
  );
  return { ordered, highlighted, secondary };
}

function SignificanceMeta({ significance, inActiveAlert = false }) {
  if (!significance && !inActiveAlert) return null;
  const level = significance?.level || 'not_established';
  const levelVariant = level === 'major' ? 'danger' : level === 'important' ? 'info' : 'default';
  const startedCount = Array.isArray(significance?.participation)
    ? significance.participation.filter(p => p.started).length
    : 0;
  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5">
        {inActiveAlert && (
          <Badge variant="warning" className="text-[10px]">
            Alerte active
          </Badge>
        )}
        <Badge variant={levelVariant} className="text-[10px]">
          {significanceLabels[level] || level}
        </Badge>
        {significance?.sector && significance.sector !== 'unknown' && (
          <Badge className="text-[10px]">
            {sectorLabels[significance.sector] || significance.sector}
          </Badge>
        )}
        {significance?.disruption_state && significance.disruption_state !== 'not_evaluable' && (
          <Badge variant={significance.disruption_state === 'new' ? 'warning' : 'default'} className="text-[10px]">
            {disruptionLabels[significance.disruption_state] || significance.disruption_state}
          </Badge>
        )}
        {significance?.confirmed_match_absence === true && (
          <Badge variant="danger" className="text-[10px]">
            Forfait confirmé
          </Badge>
        )}
        {significance?.conflicting_availability_evidence === true && (
          <Badge variant="warning" className="text-[10px]">
            Sources contradictoires
          </Badge>
        )}
      </div>
      {(significance?.participation?.length > 0 || significance?.major_metrics?.length > 0) && (
        <p className="text-[11px] text-slate-600 dark:text-slate-400">
          {significance?.participation?.length > 0 && (
            <span>Fenêtre club : {startedCount}/{significance.participation.length} titularisations</span>
          )}
          {significance?.participation?.length > 0 && significance?.major_metrics?.length > 0 && ' · '}
          {significance?.major_metrics?.length > 0 && (
            <span>Métriques majeures : {significance.major_metrics.map(m => labels[m] || m).join(', ')}</span>
          )}
        </p>
      )}
    </div>
  );
}

function ProfileInjuryDetails({ player }) {
  const pi = player?.profile_injury;
  if (!pi) return null;
  const label = pi.name || pi.key || 'Blessure profil renseignée';
  return (
    <p className="text-slate-700 dark:text-slate-300">
      Profil blessure : <strong>{label}</strong>
      {pi.expected_return_text ? ` · Retour profil : ${pi.expected_return_text}` : ''}
      {pi.source_updated_at ? ` · Màj fournisseur : ${dateLabel(pi.source_updated_at)}` : ''}
      {/^https:\/\//.test(pi.source_url || '') && (
        <> · <a className="underline" href={pi.source_url} target="_blank" rel="noreferrer">Profil joueur</a></>
      )}
    </p>
  );
}

function PlayerCard({ player, analysis, now, significance = null, inActiveAlert = false }) {
  const s = player.statistics || {};
  const ranks = (analysis?.rankings || []).filter(r => r.observation_id === player.observation_id);
  return <article className={`${box} space-y-2`}><div className="flex flex-wrap justify-between gap-1"><div><strong>{player.name}</strong><div className="text-xs text-slate-500 dark:text-slate-400">{player.position || 'Poste non renseigné'}</div></div><Badge variant={player.availability === 'injured' ? 'danger' : 'warning'}><PlayerAvailabilityIcon player={player} /> {status(player)}</Badge></div>
    <SignificanceMeta significance={significance} inActiveAlert={inActiveAlert} />
    <Numbers player={player} /><p className="text-xs text-slate-500 dark:text-slate-400">{validStats(player) ? `Saison ${s.season || 'inconnue'} · statistiques individuelles` : ''}</p>
    <p className="text-xs text-slate-500 dark:text-slate-400">Dernière apparition au club observée : {dateLabel(s.last_club_appearance_at)} · Vérifié : {dateLabel(player.last_verified_at)}</p>
    <details className="text-xs" data-no-swipe="true"><summary className="cursor-pointer font-semibold">Profil complet et sources</summary>
      <div className="mt-1 space-y-1">
        <p>Motif : {player.reason || 'inconnu'} · Début : {dateLabel(player.unavailable_since)} · Retour attendu (match) : {player.expected_return || 'inconnu'}</p>
        <p className="text-slate-500 dark:text-slate-400">
          {confirmationLabels[player.confirmation] || player.confirmation || 'Confirmation non renseignée'}
          {player.suspension_applicability && player.suspension_applicability !== 'not_applicable'
            ? ` · ${suspensionLabels[player.suspension_applicability] || player.suspension_applicability}`
            : ''}
        </p>
        <ProfileInjuryDetails player={player} />
        {significance?.event_at && <p>Événement sourcé : {dateLabel(significance.event_at)}</p>}
        {significance?.prior_available_at && <p>Disponibilité antérieure sourcée : {dateLabel(significance.prior_available_at)}</p>}
        {ranks.map((r,i) => <p key={i}>{!analysisCurrent(analysis, now) && 'Classement historique ou périmé · '}{labels[r.metric] || r.metric} · rang {r.rank} · valeur fournisseur {r.value?.value ?? '—'} · {r.season} · liste partielle ({r.depth}) {r.url && <a className="underline" href={r.url} target="_blank" rel="noreferrer">Source</a>}</p>)}
        {(player.evidence || []).filter(e => /^https:\/\//.test(e.url || '')).map((e,i) => <p key={i}><a className="underline" href={e.url} target="_blank" rel="noreferrer">{e.source}</a> · Collecté {dateLabel(e.collected_at)}</p>)}
        <details><summary className="cursor-pointer">Données complètes et métadonnées</summary><pre className="whitespace-pre-wrap break-words">{JSON.stringify({ player, significance }, null, 2)}</pre></details>
      </div>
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
function AnalysisStatus({ analysis, fixture, now }) {
  if (!analysis) return <Badge>Synthèse non disponible</Badge>;
  if (analysis.temporal_scope === 'retrospective') return <Badge>Analyse rétrospective</Badge>;
  if (analysisCurrent(analysis, now, fixture)) return <Badge variant="info">Synthèse courante</Badge>;
  if (
    analysis.status === 'stale'
    || (analysis.status === 'current' && (Date.parse(analysis.valid_until) <= now || Date.parse(fixture?.kickoff_utc) <= now))
  ) {
    return <Badge variant="warning">Synthèse périmée</Badge>;
  }
  return <Badge>{analysis.status === 'failed' ? 'Synthèse en échec' : 'Synthèse en attente'}</Badge>;
}

const STATE_BADGE_MAP = {
  active_alert: { label: alert => alert?.level === 'high' ? 'Alerte élevée' : 'Alerte modérée', variant: alert => alert?.level === 'high' ? 'danger' : 'warning' },
  no_alert: { label: () => 'Aucune alerte', variant: () => 'success' },
  not_evaluable: { label: () => 'Évaluation incomplète', variant: () => 'default' },
  retrospective: { label: () => 'Rétrospective', variant: () => 'default' },
  expired: { label: () => 'Expirée / périmée', variant: () => 'warning' },
  not_yet_valid: { label: () => 'Non encore valide', variant: () => 'default' },
  pending: { label: () => 'En attente', variant: () => 'default' },
  failed: { label: () => 'En échec', variant: () => 'danger' },
  unavailable: { label: () => 'Indisponible', variant: () => 'default' },
  integrity_error: { label: () => 'Erreur d’intégrité', variant: () => 'danger' }
};

function AnalyticalStateBlock({ team, analysis, fixture, evalState, now }) {
  const { state, alert, reason, reasons } = evalState;
  const assessment = analysis?.structured?.availability_assessment || null;
  const badgeCfg = STATE_BADGE_MAP[state] || STATE_BADGE_MAP.unavailable;
  const playersByObsId = new Map((team?.players || []).map(p => [p.observation_id, p]));

  if (state === 'active_alert' && alert) {
    const isHigh = alert.level === 'high';
    const frameCls = isHigh
      ? 'border-rose-300 bg-rose-50/80 dark:border-rose-500/40 dark:bg-rose-950/35'
      : 'border-amber-300 bg-amber-50/80 dark:border-amber-500/40 dark:bg-amber-950/35';
    const titleCls = isHigh ? 'text-rose-800 dark:text-rose-200' : 'text-amber-800 dark:text-amber-200';
    const iconCls = isHigh ? 'text-rose-600 dark:text-rose-400' : 'text-amber-600 dark:text-amber-400';
    const alertPlayers = alert.observation_ids
      .map(id => playersByObsId.get(id)?.name || id)
      .filter(Boolean);
    return (
      <div
        data-state="active_alert"
        data-alert-level={alert.level}
        className={`rounded-lg border p-3 space-y-2 ${frameCls}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <AlertTriangle size={14} className={iconCls} aria-hidden="true" />
            <span className={`text-xs font-bold uppercase tracking-wide ${titleCls}`}>
              {isHigh ? 'Alerte effectif élevée' : 'Alerte effectif modérée'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {assessment?.disruption_state && (
              <Badge variant={assessment.disruption_state === 'new' ? 'warning' : 'default'} className="text-[10px]">
                {disruptionLabels[assessment.disruption_state] || assessment.disruption_state}
              </Badge>
            )}
            <Badge variant={badgeCfg.variant(alert)} className="text-[10px]">
              {badgeCfg.label(alert)}
            </Badge>
          </div>
        </div>
        <ul className="space-y-1 text-xs font-medium text-slate-800 dark:text-slate-100">
          {alert.justification.map((line, idx) => (
            <li key={idx}>{line}</li>
          ))}
        </ul>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
          {alertPlayers.length > 0 && (
            <span>Joueurs : <strong>{alertPlayers.join(', ')}</strong></span>
          )}
          {alert.sectors?.length > 0 && (
            <span>Secteurs : {alert.sectors.map(s => sectorLabels[s] || s).join(', ')}</span>
          )}
          {alert.rule_ids?.length > 0 && (
            <span>Règles : {alert.rule_ids.map(r => ruleLabels[r] || r).join(' · ')}</span>
          )}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Validité jusqu’à {dateLabel(analysis.valid_until)} (kickoff {dateLabel(fixture.kickoff_utc)})
        </p>
      </div>
    );
  }

  const neutralReasons = reasons?.length ? reasons : assessment?.reasons || [];
  let titleText = '';
  let detailText = '';
  let Icon = Info;
  let frameCls = 'border-slate-200 bg-slate-50 dark:border-slate-700/80 dark:bg-slate-950/70';

  if (state === 'no_alert') {
    Icon = CheckCircle2;
    frameCls = 'border-emerald-200/80 bg-emerald-50/50 dark:border-emerald-800/50 dark:bg-emerald-950/20';
    titleText = 'Aucun déclencheur d’alerte DATA-005 sur cette analyse';
    detailText = 'Une absence d’alerte ne certifie pas un effectif au complet ; elle indique qu’aucun critère d’alerte effectif n’est activé sur les preuves évaluables.';
  } else if (state === 'not_evaluable') {
    Icon = HelpCircle;
    titleText = 'Statut d’alerte non évaluable sur les données actuelles';
    detailText = 'Les preuves disponibles ne permettent pas de trancher entre alerte et absence d’alerte.';
  } else if (state === 'retrospective') {
    Icon = FileText;
    titleText = 'Analyse rétrospective : aucune alerte active';
    detailText = 'Les analyses rédigées ou qualifiées en portée rétrospective ne portent jamais d’alerte pré-match active.';
  } else if (state === 'expired') {
    Icon = Clock;
    frameCls = 'border-amber-200 bg-amber-50/60 dark:border-amber-700/50 dark:bg-amber-950/25';
    titleText = 'Analyse pré-match expirée ou périmée : aucune alerte active';
    detailText = assessmentReasonLabels[reason] || 'La fenêtre de validité pré-match est échue ; toute alerte antérieure est désactivée.';
  } else if (state === 'not_yet_valid') {
    Icon = Clock;
    titleText = 'Analyse non encore valide à l’horloge courante';
    detailText = `Générée pour ${dateLabel(analysis?.generated_at)} (horloge courante : ${dateLabel(now)}).`;
  } else if (state === 'integrity_error') {
    Icon = ShieldAlert;
    frameCls = 'border-rose-300 bg-rose-50/80 dark:border-rose-600/50 dark:bg-rose-950/35';
    titleText = 'Erreur d’intégrité des données : aucune alerte active affichée';
    detailText = `Contrôle fail-closed actif (${reason || 'INTEGRITY_ERROR'}). Les alertes ne peuvent pas être exposées tant que l’attestation SHA-256 n’est pas vérifiée.`;
  } else if (state === 'failed') {
    Icon = XCircle;
    frameCls = 'border-rose-200 bg-rose-50/60 dark:border-rose-700/50 dark:bg-rose-950/25';
    titleText = 'Synthèse structurée en échec';
    detailText = analysis?.error || 'La génération analytique a échoué.';
  } else if (state === 'pending') {
    Icon = Clock;
    titleText = 'Synthèse en attente de rédaction';
    detailText = 'Aucune synthèse structurée validée n’a encore été importée pour cette équipe.';
  } else {
    Icon = Info;
    titleText = 'Évaluation d’alerte indisponible';
    detailText = assessmentReasonLabels[reason] || 'Analyse ou évaluation absente.';
  }

  return (
    <div data-state={state} className={`rounded-lg border p-2.5 space-y-1.5 ${frameCls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
          <Icon size={14} className="shrink-0 text-slate-600 dark:text-slate-300" aria-hidden="true" />
          <span>{titleText}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {assessment?.disruption_state && state !== 'integrity_error' && state !== 'expired' && state !== 'retrospective' && (
            <Badge className="text-[10px]">
              {disruptionLabels[assessment.disruption_state] || assessment.disruption_state}
            </Badge>
          )}
          <Badge variant={badgeCfg.variant(alert)} className="text-[10px]">
            {badgeCfg.label(alert)}
          </Badge>
        </div>
      </div>
      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{detailText}</p>
      {neutralReasons.length > 0 && (
        <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
          {neutralReasons.map((code, idx) => (
            <li key={idx}>{assessmentReasonLabels[code] || code}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function StructuredSynthesisView({ structured }) {
  const syn = structured?.synthesis;
  if (!syn) return null;
  const mainIsInterpretation = syn.main_information?.classification === 'interpretation';
  const factualFindings = (syn.findings || []).filter(f => f.classification !== 'interpretation');
  const interpretedFindings = (syn.findings || []).filter(f => f.classification === 'interpretation');
  const hasInterpretations = mainIsInterpretation || Boolean(syn.interpretation) || interpretedFindings.length > 0;
  const sectors = (syn.sectors || []).filter(Boolean);
  const uncertainties = (syn.uncertainties || []).filter(Boolean);

  return (
    <div className="space-y-2.5">
      {!mainIsInterpretation && syn.main_information?.text && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/70 p-2.5 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Information principale · Fait
          </div>
          <p className="text-sm font-medium leading-relaxed text-slate-900 dark:text-slate-100">
            {syn.main_information.text}
          </p>
        </div>
      )}

      {factualFindings.length > 0 && (
        <div data-synthesis-section="findings" className="space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Faits établis
          </div>
          <ul className="list-disc pl-5 space-y-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300 marker:text-indigo-500 dark:marker:text-indigo-400">
            {factualFindings.map((finding, idx) => (
              <li key={idx}>{finding.text}</li>
            ))}
          </ul>
        </div>
      )}

      {sectors.length > 0 && (
        <div data-synthesis-section="sectors" className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Secteurs concernés :</span>
          {sectors.map((sec, idx) => (
            <Badge key={`${sec}-${idx}`} className="text-[10px]">
              {sectorLabels[sec] || sec}
            </Badge>
          ))}
        </div>
      )}

      {hasInterpretations && (
        <div data-synthesis-section="interpretation" className="rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/70 dark:bg-indigo-950/30 p-2.5 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
            Interprétation
          </div>
          {mainIsInterpretation && syn.main_information?.text && (
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{syn.main_information.text}</p>
          )}
          {syn.interpretation?.text && (
            <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{syn.interpretation.text}</p>
          )}
          {interpretedFindings.map((finding, idx) => (
            <p key={idx} className="text-sm leading-relaxed text-slate-800 dark:text-slate-200">{finding.text}</p>
          ))}
        </div>
      )}

      {uncertainties.length > 0 && (
        <div data-synthesis-section="uncertainties" className="rounded-lg border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/60 dark:bg-slate-900/60 p-2.5 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Incertitudes
          </div>
          <ul className="list-disc pl-4 space-y-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {uncertainties.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function StructuredHighlightedPlayerCard({ item, team, analysis, now }) {
  const { player, significance, inActiveAlert } = item;
  const s = player.statistics || {};
  return (
    <article className={`${box} space-y-1.5`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {player.name}
            {player.position && (
              <span className="ml-1.5 font-normal text-xs text-slate-500 dark:text-slate-400">· {player.position}</span>
            )}
          </div>
          {player.reason && (
            <div className="text-xs text-slate-600 dark:text-slate-300">{player.reason}</div>
          )}
        </div>
        <Badge variant={player.availability === 'injured' ? 'danger' : 'warning'} className="shrink-0">
          <PlayerAvailabilityIcon player={player} /> {status(player)}
        </Badge>
      </div>
      <SignificanceMeta significance={significance} inActiveAlert={inActiveAlert} />
      {validStats(player) && (
        <div className="pt-0.5">
          <Numbers player={player} compact />
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Statistiques individuelles · saison {s.season || 'inconnue'}
          </p>
        </div>
      )}
      <details className="pt-1 text-xs" data-no-swipe="true">
        <summary className="cursor-pointer font-medium text-slate-700 dark:text-slate-300">Profil et sources</summary>
        <div className="mt-2">
          <PlayerCard
            player={player}
            analysis={analysis}
            now={now}
            significance={significance}
            inActiveAlert={inActiveAlert}
          />
        </div>
      </details>
    </article>
  );
}

function TeamPanel({ team, fixture, analysis, now, side, attestation = null }) {
  const isStructured = Boolean(analysis?.structured);
  const evalState = isStructured
    ? evaluateTeamAlertState(analysis, fixture, now, { attestation })
    : null;
  const activeAlert = evalState?.state === 'active_alert' ? evalState.alert : null;

  const structuredPlayers = isStructured
    ? selectStructuredPlayers(team, analysis, activeAlert)
    : null;
  const selections = !isStructured ? selectInsights(team, analysis, now, fixture) : [];

  const hasPlayers = fixture.status !== 'skipped_started' && team.players.length > 0;
  const counts = Object.entries(
    team.players.reduce((a, p) => {
      const kind = availabilityKind(p);
      a[kind] = (a[kind] || 0) + 1;
      return a;
    }, {})
  ).sort(
    ([a], [b]) =>
      ['injured', 'doubtful', 'red_card', 'yellow_card', 'suspended', 'other'].indexOf(a)
      - ['injured', 'doubtful', 'red_card', 'yellow_card', 'suspended', 'other'].indexOf(b)
  );

  const nonStructuredHeaderBadge = !isStructured && analysis
    ? analysis.status === 'pending'
      ? { state: 'pending', reason: null, reasons: [] }
      : analysis.status === 'failed'
        ? { state: 'failed', reason: null, reasons: [] }
        : analysis.temporal_scope === 'retrospective'
          ? { state: 'retrospective', reason: 'RETROSPECTIVE_NO_LIVE_ALERT', reasons: [] }
          : !analysisCurrent(analysis, now, fixture)
            ? { state: 'expired', reason: Date.parse(fixture?.kickoff_utc) <= now ? 'KICKOFF_REACHED' : 'VALID_UNTIL_EXPIRED', reasons: [] }
            : null
    : null;

  return <Card className="h-full lg:grid lg:grid-rows-subgrid lg:row-span-4 [&>div]:contents">
    <header className="flex items-center gap-3 px-4 sm:px-5 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800">
      <TeamLogo teamName={team.name} teamId={team.team_id} size="w-10 h-10" />
      <div className="min-w-0"><div className="text-[10px] uppercase tracking-widest text-slate-500 dark:text-slate-400">{side}</div><h3 className="font-bold text-base tracking-tight text-slate-900 dark:text-white break-words">{team.name}</h3></div>
    </header>
    <div className="contents">
      <div className="px-4 sm:px-5 pt-3 space-y-2">
        <div className="flex flex-wrap gap-1.5">{hasPlayers && counts.map(([label,n]) => <Badge key={label} className="inline-flex items-center gap-1" variant={label === 'injured' ? 'danger' : 'warning'}><AvailabilityIcon kind={label} /> {n} · {availabilityLabels[label]}</Badge>)}</div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{coverageLabels[team.coverage] || 'Couverture invalide'}{fixture.status === 'partial' && ' · Collecte partielle'}{fixture.status === 'skipped_started' && ' · Collecte ignorée : rencontre déjà commencée.'}</p>
        {isStructured && evalState && (
          <AnalyticalStateBlock
            team={team}
            analysis={analysis}
            fixture={fixture}
            evalState={evalState}
            now={now}
          />
        )}
        {!isStructured && nonStructuredHeaderBadge && (
          <AnalyticalStateBlock
            team={team}
            analysis={analysis}
            fixture={fixture}
            evalState={nonStructuredHeaderBadge}
            now={now}
          />
        )}
        {!analysis && (
          <AnalyticalStateBlock
            team={team}
            analysis={null}
            fixture={fixture}
            evalState={{ state: 'unavailable', alert: null, reason: 'NO_ANALYSIS', reasons: [] }}
            now={now}
          />
        )}
      </div>

      <section aria-label={`Analyse ${team.name}`} className="px-4 sm:px-5 pt-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {isStructured ? 'Synthèse structurée' : 'Analyse'}
          </h4>
          <AnalysisStatus analysis={analysis} fixture={fixture} now={now} />
        </div>
        {isStructured ? (
          <StructuredSynthesisView structured={analysis.structured} />
        ) : (
          analysis?.text && <AnalysisText text={analysis.text} />
        )}
      </section>

      <div className="px-4 sm:px-5 pt-3 pb-4 space-y-3">
        {isStructured ? (
          <>
            {hasPlayers && structuredPlayers.highlighted.length > 0 && (
              <section aria-label={`Joueurs qualifiés ${team.name}`} className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  Joueurs qualifiés &amp; alertes ({structuredPlayers.highlighted.length})
                </h4>
                {structuredPlayers.highlighted.map(item => (
                  <StructuredHighlightedPlayerCard
                    key={item.player.observation_id}
                    item={item}
                    team={team}
                    analysis={analysis}
                    now={now}
                  />
                ))}
              </section>
            )}
            {hasPlayers && structuredPlayers.secondary.length > 0 && (
              <details className="text-sm border-t border-slate-200 dark:border-slate-800 pt-2" data-no-swipe="true">
                <summary className="cursor-pointer font-semibold">
                  {structuredPlayers.highlighted.length > 0
                    ? `Autres joueurs signalés — ${structuredPlayers.secondary.length}`
                    : `Joueurs signalés (importance non établie) — ${structuredPlayers.secondary.length}`}
                </summary>
                <div className="space-y-2 mt-2">
                  {structuredPlayers.secondary.map(item => (
                    <PlayerCard
                      key={item.player.observation_id}
                      player={item.player}
                      analysis={analysis}
                      now={now}
                      significance={item.significance}
                      inActiveAlert={item.inActiveAlert}
                    />
                  ))}
                </div>
              </details>
            )}
          </>
        ) : (
          <>
            {selections.length > 0 && <section aria-label={`Key Insights ${team.name}`} className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800"><h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">Key Insights</h4>
              {selections.map(({player,rank}) => <article key={player.observation_id} className={box}><div className="text-sm font-semibold">{player.name}<span className="ml-2 font-normal text-xs text-slate-500"><PlayerAvailabilityIcon player={player} /> {status(player)}</span></div>
                {rank && <p className="text-xs my-1"><AvailabilityIcon kind="trophy" /> <strong>Top {rank.rank}</strong> · {labels[rank.metric] || rank.metric} · valeur fournisseur {rank.value?.value ?? '—'} · {rank.season} · liste partielle</p>}
                <div className="mt-1"><Numbers player={player} compact /></div><p className="text-[11px] text-slate-500 mt-1">Statistiques individuelles · saison {player.statistics.season}</p>
                <details className="mt-2 text-xs" data-no-swipe="true"><summary className="cursor-pointer font-medium">Profil et sources</summary><PlayerCard player={player} analysis={analysis} now={now} /></details>
              </article>)}
            </section>}
            {hasPlayers && team.players.some(p => !selections.some(s => s.player.observation_id === p.observation_id)) && <details className="text-sm border-t border-slate-200 dark:border-slate-800 pt-2" data-no-swipe="true"><summary className="cursor-pointer font-semibold">Autres joueurs signalés — {team.players.filter(p => !selections.some(s => s.player.observation_id === p.observation_id)).length}</summary><div className="space-y-2 mt-2">{team.players.filter(p => !selections.some(s => s.player.observation_id === p.observation_id)).map(p => <PlayerCard key={p.observation_id} player={p} analysis={analysis} now={now} />)}</div></details>}
          </>
        )}

        <details className="text-xs border-t border-slate-200 dark:border-slate-800 pt-2" data-no-swipe="true"><summary className="cursor-pointer font-medium">Qualifications, sources et détails</summary>
          <div className="space-y-2 mt-2 text-slate-600 dark:text-slate-400">
            <p>
              Signalements fournisseur, sans confirmation officielle automatique. Liste non exhaustive.
              {!isStructured && ' Le tri par minutes documentées ne mesure pas l’importance sportive.'}
            </p>
            {team.players.some(p => p.statistics?.team_scope === 'unverified') && <p>Attribution exclusive au club non vérifiée : les statistiques individuelles de saison peuvent couvrir plusieurs clubs.</p>}
            {analysis && (
              <>
                <p>
                  Rédigée : {dateLabel(analysis.generated_at)} · Échéance : {dateLabel(analysis.valid_until)}
                  {analysis.structured?.rules_version && ` · Règles : ${analysis.structured.rules_version}`}
                </p>
                {analysis.text && (
                  <details><summary className="cursor-pointer">Texte source intégral</summary><p className="whitespace-pre-wrap">{analysis.text}</p></details>
                )}
              </>
            )}
            {analysis?.supplements?.length > 0 && (
              <div className="space-y-1">
                {analysis.supplements.map((s,i) => (
                  <p key={s.claim_id || i}>
                    <span className="font-semibold">{supplementLabels[s.classification] || s.classification}</span>
                    {s.claim_id ? ` (${s.claim_id})` : ''}
                    {s.assertion_author ? ` · ${s.assertion_author}` : ''}
                    {' · '}{s.claim}
                    {s.evidence?.map((e,j) => <a key={j} href={e.url} target="_blank" rel="noreferrer" className="underline"> {e.source}</a>)}
                  </p>
                ))}
              </div>
            )}
            <details><summary className="cursor-pointer">Full Analysis &amp; Evidence · données originales</summary><pre className="whitespace-pre-wrap break-words">{JSON.stringify({fixture: {...fixture, teams:[team]}, analysis}, null, 2)}</pre></details>
          </div>
        </details>
      </div>
    </div>
  </Card>;
}
export function IntelligenceContent({ fixture, analyses, now, attestation = null }) {
  return <div className="space-y-3">
    {Date.parse(fixture.kickoff_utc) <= now && fixture.teams.some(t => t.players.length) && <p className="text-xs text-amber-700 dark:text-amber-400">Observations pré-match historiques ; état actuel non vérifié.</p>}
    <div className="grid grid-cols-1 lg:grid-cols-2 lg:auto-rows-auto gap-3 lg:gap-x-3 lg:gap-y-0 items-stretch">{fixture.teams.map((team,i) => <TeamPanel key={team.name} team={team} fixture={fixture} analysis={analyses[i]} now={now} side={i ? 'Extérieur' : 'Domicile'} attestation={attestation} />)}</div>
  </div>;
}
export default function TeamPlayerIntelligence({
  match,
  sharedEntry,
  sharedStatus,
  sharedNow
}) {
  const isShared = sharedStatus !== undefined;
  const key = `${match?.team_player_batch_file || ''}:${match?.fotmob_match_id || ''}:${match?.kickoff_utc || ''}:${match?.League || ''}`;
  const gate = useRef(createRequestGate());
  const [state, setState] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (isShared) return undefined;
    const refresh = () => { const active = gate.current.begin(); setNow(Date.now()); loadTeamPlayerIntelligence(match).then(result => { if (active()) { setNow(Date.now()); setState({ key, ...result }); } }); };
    setState(null); refresh();
    window.addEventListener('focus', refresh);
    return () => { gate.current.cancel(); window.removeEventListener('focus', refresh); };
  }, [key, isShared]);
  useEffect(() => { if (isShared || state?.key !== key) return undefined; const times = (state.analyses || []).map(a => Date.parse(a?.valid_until)).filter(t => t > Date.now()); if (!times.length) return undefined; const timer = setTimeout(() => setNow(Date.now()), Math.max(0, Math.min(2147483647, Math.min(...times) - Date.now()))); return () => clearTimeout(timer); }, [state, key, now, isShared]);
  const value = isShared
    ? (sharedStatus === 'loading' && !sharedEntry ? null : sharedEntry || { status: 'unavailable' })
    : (state?.key === key ? state : null);
  const effectiveNow = isShared && Number.isFinite(sharedNow) ? sharedNow : now;
  return <section className="mb-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 text-slate-900 dark:text-slate-100"><h2 className="font-bold text-lg mb-3">Team &amp; Player Intelligence</h2>
    {!value ? <p>Chargement…</p> : value.status !== 'matched' ? <p>Informations indisponibles ou identité non vérifiée pour cette rencontre.</p> : <IntelligenceContent fixture={value.fixture} analyses={value.analyses} now={effectiveNow} attestation={value.attestation || null} />}
  </section>;
}

import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Activity,
  GitCompare,
  ShieldAlert,
  ShieldCheck,
  Info,
  ArrowRight,
  ArrowUpRight,
  Layers
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { getMatchDisplayDate, getMatchDisplayTime } from '../../utils/matchSchedule';
import {
  classifyMatchTemporalStatus,
  detectAnalyticalSource,
  formatNativeProbability,
  formatEnumLabel
} from '../../utils/predictionIntelligenceLoader';
import {
  normalizeInspectorItem,
  parseMatchupTeams,
  getTierBadgeMeta,
  getSeriesBadgeMeta,
  getAlignmentSummaryMeta,
  formatNullableField,
  formatMetricNum,
  formatRecentValues,
  buildSeriesDiagnosticTableModel,
  buildFeRelayComparisonModel
} from '../../utils/predictionIntelligencePresentation';
import {
  buildTeamVolumeContextModel,
  buildPostInferenceTraceabilityModel,
  formatReplayProvenance
} from '../../utils/predictionIntelligencePostInference';

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

/**
 * En-tête unifié de l'inspecteur : ligue, horaire, statut temporel et équipes avec logos.
 */
export function InspectorMatchHeader({ norm, nowMs }) {
  const { homeTeam, awayTeam } = parseMatchupTeams(norm.matchup);
  const temporal = classifyMatchTemporalStatus(
    { kickoff_utc: norm.kickoffUtc, match_date: norm.matchDate },
    nowMs
  );
  const scheduleDate = getMatchDisplayDate(
    { kickoff_utc: norm.kickoffUtc, date: norm.matchDate },
    { format: 'short' }
  );
  const scheduleTime = getMatchDisplayTime({ kickoff_utc: norm.kickoffUtc });

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-1.5 min-w-0">
          <LeagueLogo league={norm.league} size="xs" className="shrink-0" />
          <span className="font-semibold text-slate-700 dark:text-slate-200 truncate">
            {getLeagueDisplayName(norm.league)}
          </span>
        </div>

        {!norm.isSummaryExtract && (
          <div className="flex flex-wrap items-center gap-1.5">
            {(scheduleDate || scheduleTime) && (
              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-slate-500">
                <Clock size={10} />
                {[scheduleDate, scheduleTime].filter(Boolean).join(' · ')}
              </span>
            )}
            <Badge variant={TEMPORAL_VARIANT[temporal.code] || 'default'}>{temporal.label}</Badge>
            {norm.liveEligibilityReason === 'PAST_KICKOFF' && (
              <Badge variant="default">RUN: PAST_KICKOFF</Badge>
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 min-w-0 text-xs">
        {homeTeam && <TeamLogo teamName={homeTeam} league={norm.league} size="sm" className="shrink-0" />}
        <span className="font-bold text-slate-900 dark:text-white truncate">{homeTeam || norm.matchup}</span>
        {awayTeam && (
          <>
            <span className="text-[10px] text-slate-400 shrink-0">vs</span>
            <TeamLogo teamName={awayTeam} league={norm.league} size="sm" className="shrink-0" />
            <span className="font-bold text-slate-900 dark:text-white truncate">{awayTeam}</span>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Bloc principal compact : marché, cible, direction, ligne, probabilité native (neutre),
 * appréciation analytique et étape probabiliste.
 */
export function InspectorPrimaryBlock({ norm, summaryPayload = null, onInspectInExplorer = null }) {
  const prob = formatNativeProbability(norm.probability);
  const analyticalSource = detectAnalyticalSource(norm.raw, summaryPayload);
  const tierMeta = getTierBadgeMeta(norm.tier);
  const lineText = norm.line !== null && norm.line !== undefined ? ` ${norm.line}` : '';

  return (
    <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/90 dark:border-slate-800 flex flex-col gap-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-1.5">
            <span className="text-sm font-extrabold text-slate-900 dark:text-white leading-snug">
              {norm.readableMarket}
            </span>
            <span className="text-[10px] font-mono text-slate-500">({norm.market})</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cible :</span>
            <span className="font-mono text-[10.5px] px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
              {norm.entityOrSide || 'N/A'}
            </span>
            {norm.teamName && (
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                {(norm.entityOrSide === 'HOME' || norm.entityOrSide === 'AWAY') && (
                  <TeamLogo teamName={norm.teamName} league={norm.league} size="xs" className="shrink-0" />
                )}
                <span>{norm.teamName}</span>
              </span>
            )}
            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-bold">
              {norm.direction || 'N/A'}
              {lineText}
            </span>
            {norm.lineOrigin && (
              <span
                className="text-[10px] font-mono text-slate-500"
                title={`Origine de ligne : ${formatEnumLabel(norm.lineOrigin)}`}
              >
                {norm.lineOrigin}
              </span>
            )}
          </div>
        </div>

        {/* Probabilité native en couleur neutre stricte */}
        <div className="text-right shrink-0 pl-2 border-l border-slate-200/80 dark:border-slate-800">
          <div className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
            Prob. native
          </div>
          <div className="text-xl font-extrabold font-mono tabular-nums text-slate-900 dark:text-slate-100 leading-tight">
            {prob.percentText}
          </div>
          <div className="text-[10px] font-mono text-slate-500" title="Probabilité native exacte exportée">
            brut : {prob.rawText}
          </div>
        </div>
      </div>

      {/* Appréciation analytique + Étape probabiliste */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${tierMeta.className}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${tierMeta.dotClass}`} />
            {tierMeta.label}
          </span>
          <span
            className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700"
            title="Étape probabiliste native"
          >
            Étape : {norm.probabilisticStage}
          </span>
        </div>
        <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
          Descripteur qualitatif non calibré · {analyticalSource.label}
        </span>
      </div>

      {onInspectInExplorer && (
        <button
          type="button"
          onClick={() => onInspectInExplorer(norm.raw)}
          className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors"
        >
          <span>Ouvrir dans l&apos;explorateur complet</span>
          <ArrowRight size={13} />
        </button>
      )}
    </div>
  );
}

/**
 * Sections harmonisées Mécanismes de soutien & Fragilités / contradictions avec compteurs explicites.
 */
export function InspectorMechanismsSection({ norm, twoColumns = false }) {
  return (
    <div className={twoColumns ? 'grid grid-cols-1 lg:grid-cols-2 gap-3' : 'flex flex-col gap-2.5'}>
      <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
            <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
            Mécanismes de soutien
          </span>
          <span className="px-2 py-0.2 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
            {norm.supportingMechanisms.length} constat(s)
          </span>
        </div>
        {norm.supportingMechanisms.length > 0 ? (
          <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300 leading-relaxed">
            {norm.supportingMechanisms.map((m, i) => (
              <li key={i}>{m}</li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500 italic">Aucun mécanisme de soutien listé.</p>
        )}
      </div>

      <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
            <AlertTriangle size={12} className="text-amber-500 shrink-0" />
            Fragilités &amp; contradictions
          </span>
          <span className="px-2 py-0.2 rounded-full bg-amber-500/10 border border-amber-500/25 text-[10px] font-mono font-bold text-amber-700 dark:text-amber-300">
            {norm.fragilities.length} constat(s)
          </span>
        </div>
        {norm.fragilities.length > 0 ? (
          <ul className="list-disc pl-4 space-y-1 text-slate-700 dark:text-slate-300 leading-relaxed">
            {norm.fragilities.map((f, i) => (
              <li key={i}>{f}</li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500 italic">
            Aucune fragilité structurelle signalée dans les données disponibles (ne vaut pas garantie de fiabilité).
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Tableau comparatif Diagnostic Series + Relais L5 (formats Team Stats et Match Total / H2H).
 */
export function InspectorSeriesAndRelaySection({ norm }) {
  const [showSecondaryMetrics, setShowSecondaryMetrics] = useState(false);

  if (!norm.seriesEvidence) return null;

  const seriesModel = buildSeriesDiagnosticTableModel(norm.seriesEvidence);
  const seriesMeta = getSeriesBadgeMeta(seriesModel.signalState);
  const relayModel = buildFeRelayComparisonModel(norm.seriesEvidence.fe_relay, norm.market);
  const { homeTeam, awayTeam } = parseMatchupTeams(norm.matchup);

  return (
    <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
          <Activity size={12} className="text-slate-500 shrink-0" />
          Diagnostic Series &amp; Relais L5
        </span>
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${seriesMeta.className}`}>
          {seriesMeta.label}
        </span>
      </div>

      {/* Source, raison, tag, compteurs et motifs d'indisponibilité */}
      <div className="flex flex-col gap-1 text-[11px]">
        <div className="font-mono text-slate-600 dark:text-slate-400 break-words">
          <span>{seriesModel.source || 'N/A'}</span>
          {seriesModel.reason ? <span> · {seriesModel.reason}</span> : null}
          {seriesModel.detail ? <span> · {seriesModel.detail}</span> : null}
          {seriesModel.tag ? <span> · tag: {seriesModel.tag}</span> : null}
        </div>

        {seriesModel.counts && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 font-mono text-[10px]">
            <span className="px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20">
              Fav : {formatNullableField(seriesModel.counts.favorable)}
            </span>
            <span className="px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              Neu : {formatNullableField(seriesModel.counts.neutral)}
            </span>
            <span className="px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20">
              Déf : {formatNullableField(seriesModel.counts.unfavorable)}
            </span>
            <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800/70 text-slate-500">
              Abs : {formatNullableField(seriesModel.counts.missing)}
            </span>
          </div>
        )}

        {seriesModel.unavailableReasons.length > 0 && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {seriesModel.unavailableReasons.map((r) => (
              <span
                key={r}
                className="px-1.5 py-0.2 rounded bg-slate-200/70 dark:bg-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-300"
              >
                {r}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Tableau comparatif Diagnostic Series contexts */}
      {seriesModel.contextRows.length > 0 && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-1.5 px-2">Rôle · Périmètre</th>
                <th className="py-1.5 px-2 text-right">Moy.</th>
                <th className="py-1.5 px-2 text-right">Disp.</th>
                <th className="py-1.5 px-2 text-right">Q20 / Q50 / Q80</th>
                <th className="py-1.5 px-2">Tendance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono">
              {seriesModel.contextRows.map((row) => (
                <tr key={row.id}>
                  <td className="py-1.5 px-2 font-sans">
                    <div className="font-semibold text-slate-800 dark:text-slate-200">{row.roleLabel}</div>
                    <div className="text-[10px] text-slate-500">{row.scopeLabel}</div>
                  </td>
                  <td className="py-1.5 px-2 text-right text-slate-800 dark:text-slate-200">{row.profileMean}</td>
                  <td className="py-1.5 px-2 text-right text-slate-600 dark:text-slate-400">{row.profileDispersion}</td>
                  <td className="py-1.5 px-2 text-right text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {row.q20} / {row.q50} / {row.q80}
                  </td>
                  <td className="py-1.5 px-2 font-sans">
                    {row.trendLabel ? (
                      <span className="inline-block px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
                        {row.trendLabel}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-mono">
                        {row.trendStatus || 'Aucun'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tableau comparatif Relais L5 — Format 1 : Team Stats (Équipe Pour vs Adversaire Concédé) */}
      {relayModel?.mode === 'TEAM_VS_OPPONENT' && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
          <div className="px-2.5 py-1.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Relais {relayModel.source}
          </div>
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-1.5 px-2">Indicateur</th>
                <th className="py-1.5 px-2 text-right">Équipe (Pour L5)</th>
                <th className="py-1.5 px-2 text-right">Adversaire (Concédé L5)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono">
              {relayModel.rows.map((r) => (
                <tr key={r.id}>
                  <td className="py-1 px-2 font-sans text-slate-600 dark:text-slate-400">{r.label}</td>
                  <td className="py-1 px-2 text-right font-semibold text-slate-800 dark:text-slate-200">{r.left}</td>
                  <td className="py-1 px-2 text-right font-semibold text-slate-800 dark:text-slate-200">{r.right}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tableau comparatif Relais L5 — Format 2 : Match Total / H2H (Domicile vs Extérieur) */}
      {relayModel?.mode === 'HOME_VS_AWAY' && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
          <div className="px-2.5 py-1.5 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            <span>Relais L5 Domicile vs Extérieur ({relayModel.status})</span>
            <span className="font-mono font-normal">
              n={formatNullableField(relayModel.homeMatchesAnalyzed)} / n={formatNullableField(relayModel.awayMatchesAnalyzed)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="border-b border-slate-200/80 dark:border-slate-800 text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="py-1.5 px-2">Métrique L5</th>
                  <th className="py-1.5 px-2 text-right">{homeTeam || 'Domicile'} (WMA / Moy)</th>
                  <th className="py-1.5 px-2 text-right">{awayTeam || 'Extérieur'} (WMA / Moy)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono">
                {(showSecondaryMetrics ? relayModel.allRows : relayModel.primaryRows).map((r) => (
                  <tr key={r.id}>
                    <td className="py-1.5 px-2 font-sans">
                      <div className="font-semibold text-slate-700 dark:text-slate-200">{r.label}</div>
                      <div className="text-[9.5px] font-mono text-slate-400">
                        std {r.homeStd}/{r.awayStd} · slope {r.homeSlope}/{r.awaySlope}
                      </div>
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {r.homeWma} <span className="text-slate-400 font-normal">/ {r.homeAvg}</span>
                      </div>
                      <div className="text-[9.5px] text-slate-500">{r.homeRecent}</div>
                    </td>
                    <td className="py-1.5 px-2 text-right">
                      <div className="font-semibold text-slate-800 dark:text-slate-200">
                        {r.awayWma} <span className="text-slate-400 font-normal">/ {r.awayAvg}</span>
                      </div>
                      <div className="text-[9.5px] text-slate-500">{r.awayRecent}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(relayModel.secondaryRows.length > 0 || relayModel.homeDnaTags.length > 0 || relayModel.awayDnaTags.length > 0) && (
            <div className="px-2.5 py-1.5 border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
              <button
                type="button"
                onClick={() => setShowSecondaryMetrics((prev) => !prev)}
                className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400"
              >
                {showSecondaryMetrics ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <span>
                  {showSecondaryMetrics
                    ? 'Masquer les autres métriques L5 & DNA'
                    : `Afficher les ${relayModel.secondaryRows.length} autres métriques L5 & DNA`}
                </span>
              </button>

              {showSecondaryMetrics && (relayModel.homeDnaTags.length > 0 || relayModel.awayDnaTags.length > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-1.5 pt-1.5 border-t border-slate-200/60 dark:border-slate-800 text-[10.5px]">
                  <div>
                    <span className="font-bold text-slate-500">DNA {homeTeam || 'Domicile'} : </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {relayModel.homeDnaTags.length > 0 ? relayModel.homeDnaTags.join(', ') : 'Aucun'}
                    </span>
                  </div>
                  <div>
                    <span className="font-bold text-slate-500">DNA {awayTeam || 'Extérieur'} : </span>
                    <span className="text-slate-700 dark:text-slate-300">
                      {relayModel.awayDnaTags.length > 0 ? relayModel.awayDnaTags.join(', ') : 'Aucun'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Niveau C — Team Volume Context (marchés Team Stats uniquement).
 * Relie la prédiction au Match Total natif et au contexte L5 production / concessions.
 */
export function InspectorTeamVolumeSection({ norm, onJumpToPrediction = null }) {
  const model = buildTeamVolumeContextModel(norm?.raw);
  if (!model.available) return null;

  const nmt = model.nativeMatchTotal;
  const nmtProb = nmt ? formatNativeProbability(nmt.pOver) : null;
  const canJump = Boolean(nmt?.predictionKey && onJumpToPrediction);

  return (
    <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
          <Layers size={12} className="text-cyan-500 shrink-0" />
          Team Volume Context ({formatNullableField(model.fixtureSide)})
        </span>
        {model.l5?.source && (
          <span className="font-mono text-[9.5px] text-slate-500">{model.l5.source}</span>
        )}
      </div>

      {nmt && (
        <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="font-mono text-slate-700 dark:text-slate-300">
            <span className="text-slate-500">Match Total natif : </span>
            <strong>{formatNullableField(nmt.line)}</strong>
            {' · P(Over) '}
            <strong>{nmtProb?.percentText}</strong>
            {nmt.stage ? <span className="text-[10px] text-slate-500"> · {nmt.stage}</span> : null}
          </div>
          {canJump && (
            <button
              type="button"
              onClick={() => onJumpToPrediction(norm.matchId, nmt.predictionKey)}
              className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
            >
              <span>Inspecter Match Total</span>
              <ArrowUpRight size={11} />
            </button>
          )}
        </div>
      )}

      {model.l5 && (model.l5.teamFor || model.l5.opponentConceded) && (
        <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-x-auto">
          <table className="w-full text-left border-collapse text-[10.5px]">
            <thead>
              <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 text-[9.5px] font-bold uppercase tracking-wider text-slate-500">
                <th className="py-1 px-2">Indicateur L5</th>
                <th className="py-1 px-2 text-right">Production Équipe</th>
                <th className="py-1 px-2 text-right">Concessions Adv.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 font-mono">
              <tr>
                <td className="py-1 px-2 font-sans text-slate-600 dark:text-slate-400">WMA / Moyenne</td>
                <td className="py-1 px-2 text-right text-slate-800 dark:text-slate-200">
                  {formatMetricNum(model.l5.teamFor?.wma)} /{' '}
                  {formatMetricNum(
                    model.l5.teamFor?.avg !== undefined ? model.l5.teamFor.avg : model.l5.teamFor?.avgLeague
                  )}
                </td>
                <td className="py-1 px-2 text-right text-slate-800 dark:text-slate-200">
                  {formatMetricNum(model.l5.opponentConceded?.wma)} /{' '}
                  {formatMetricNum(
                    model.l5.opponentConceded?.avg !== undefined
                      ? model.l5.opponentConceded.avg
                      : model.l5.opponentConceded?.avgLeague
                  )}
                </td>
              </tr>
              <tr>
                <td className="py-1 px-2 font-sans text-slate-600 dark:text-slate-400">Dispersion (std) · Pente</td>
                <td className="py-1 px-2 text-right text-slate-600 dark:text-slate-400">
                  {formatMetricNum(model.l5.teamFor?.std)} · {formatMetricNum(model.l5.teamFor?.slope, 3)}
                </td>
                <td className="py-1 px-2 text-right text-slate-600 dark:text-slate-400">
                  {formatMetricNum(model.l5.opponentConceded?.std)} · {formatMetricNum(model.l5.opponentConceded?.slope, 3)}
                </td>
              </tr>
              {(model.l5.teamFor?.recent !== undefined || model.l5.opponentConceded?.recent !== undefined) && (
                <tr>
                  <td className="py-1 px-2 font-sans text-slate-600 dark:text-slate-400">Séquence récente</td>
                  <td className="py-1 px-2 text-right text-slate-600 dark:text-slate-400">
                    {formatRecentValues(model.l5.teamFor?.recent)}
                  </td>
                  <td className="py-1 px-2 text-right text-slate-600 dark:text-slate-400">
                    {formatRecentValues(model.l5.opponentConceded?.recent)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {model.mayOverlapWithModelInputs === true && (
        <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-500/8 border border-amber-500/20 rounded-md px-2 py-1">
          Contexte descriptif : les observations L5 et Series peuvent recouper les entrées du modèle (<code>l5_and_series_may_overlap_with_model_inputs: true</code>).
        </div>
      )}
    </div>
  );
}

/**
 * Distinction explicite entre Confrontation Post-Inférence, Admissions Risk / KS,
 * Traçabilité trivalente, Droits produits et Éligibilité Opérationnelle.
 */
export function InspectorPostInferenceAndOpsSection({ norm }) {
  const [showTraceGrid, setShowTraceGrid] = useState(false);

  const alignMeta = getAlignmentSummaryMeta(
    norm.postInf.alignment_category,
    norm.postInf.in_validated_pool,
    norm.postInf.in_choix_finaux
  );
  const trace = buildPostInferenceTraceabilityModel(norm.raw);
  const formattedReplay = formatReplayProvenance(trace.replayProvenance);
  const restrictionReasons = Array.isArray(norm.ops.restriction_reasons) ? norm.ops.restriction_reasons : [];
  const actionableState = norm.ops.actionable_in_standard_production;
  const actionableBadgeVariant =
    actionableState === true ? 'success' : actionableState === false ? 'default' : 'default';
  const actionableBadgeLabel =
    actionableState === true
      ? 'Actionable Production'
      : actionableState === false
        ? 'Restreint'
        : formatNullableField(actionableState, { nullLabel: 'Non établi (null)', absentLabel: 'Non établi (absent)' });

  return (
    <div className="flex flex-col gap-2.5">
      {/* Sous-bloc A : Confrontation Post-Inférence & Admissions Risk / KS */}
      <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
            <GitCompare size={12} className="text-slate-500 shrink-0" />
            Confrontation Post-Inférence
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {trace.available && trace.eventLinkStatus === 'AMBIGUOUS' && (
              <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-mono font-bold bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-500/30">
                LIEN AMBIGU
              </span>
            )}
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${alignMeta.className}`}>
              {alignMeta.label}
            </span>
          </div>
        </div>

        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
          {norm.postInf.explanation || 'Aucune explication disponible.'}
        </p>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] font-mono text-slate-500">
          <span>Pool validé : <strong className="text-slate-700 dark:text-slate-200">{formatNullableField(norm.postInf.in_validated_pool)}</strong></span>
          <span>CHOIX_FINAUX : <strong className="text-slate-700 dark:text-slate-200">{formatNullableField(norm.postInf.in_choix_finaux)}</strong></span>
          {norm.postInf.bet_id && <span>Bet_ID : <strong className="text-slate-700 dark:text-slate-200">{norm.postInf.bet_id}</strong></span>}
          {norm.postInf.post_inference_type && <span>Type : {norm.postInf.post_inference_type}</span>}
          {norm.postInf.streak_status && <span>Streak : {norm.postInf.streak_status}</span>}
          {norm.postInf.exclusion_rule_source && (
            <span>exclusion_rule_source : <strong className="text-slate-700 dark:text-slate-200">{norm.postInf.exclusion_rule_source}</strong></span>
          )}
        </div>

        {/* Lot 2 : Admissions Risk, selection_reason et ks_admission */}
        {trace.available && (trace.riskAdmission || trace.selectionReason || trace.ksAdmission) && (
          <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-col gap-1.5 text-[10.5px] font-mono">
            {trace.riskAdmission && (
              <div className="flex flex-wrap items-center gap-1.5 text-slate-700 dark:text-slate-300">
                <span className="font-sans text-[10px] font-bold uppercase text-slate-500">Risk Admission :</span>
                <span
                  className={`px-1.5 py-0.2 rounded border text-[10px] font-bold ${
                    trace.riskAdmission.verdict === 'ADMITTED_BY_RISK'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                      : trace.riskAdmission.verdict === 'REFUSED_BY_RISK'
                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {formatNullableField(trace.riskAdmission.verdict)}
                </span>
                {trace.riskAdmission.source && <span className="text-slate-500">via {trace.riskAdmission.source}</span>}
                {trace.riskAdmission.reason && <span className="text-slate-500">· {trace.riskAdmission.reason}</span>}
              </div>
            )}

            {trace.selectionReason && (
              <div className="flex flex-wrap items-center gap-1.5 text-slate-600 dark:text-slate-400">
                <span className="font-sans text-[10px] font-bold uppercase text-slate-500">Motif sélection :</span>
                <span className="px-1.5 py-0.2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold">
                  {formatNullableField(trace.selectionReason.status)}
                </span>
                {trace.selectionReason.source && <span>{trace.selectionReason.source}</span>}
                {trace.selectionReason.detail && <span className="break-words">· {trace.selectionReason.detail}</span>}
              </div>
            )}

            {trace.ksAdmission && (
              <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
                <span className="font-sans text-[10px] font-bold uppercase text-slate-500">KS Statistique :</span>
                <span
                  className={`px-1.5 py-0.2 rounded border text-[10px] font-bold ${
                    trace.ksAdmission.isOperational
                      ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30'
                      : trace.ksAdmission.isConfinedValidationOnly
                        ? 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                  title="Mode d'exécution KS (distinct du verdict d'admission)"
                >
                  mode: {trace.ksAdmission.isConfinedValidationOnly ? 'VALIDATION_ONLY (confiné)' : formatNullableField(trace.ksAdmission.mode)}
                </span>
                <span
                  className={`px-1.5 py-0.2 rounded border text-[10px] font-bold ${
                    trace.ksAdmission.verdict === 'ADMITTED_BY_RISK'
                      ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                      : trace.ksAdmission.verdict === 'REFUSED_BY_RISK'
                        ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                  title="Verdict KS (distinct du mode d'exécution)"
                >
                  verdict: {formatNullableField(trace.ksAdmission.verdict)}
                </span>
                {trace.ksAdmission.reason && <span className="text-slate-500">{trace.ksAdmission.reason}</span>}
                {trace.ksAdmission.betId && <span className="text-slate-700 dark:text-slate-300">· {trace.ksAdmission.betId}</span>}
              </div>
            )}
          </div>
        )}

        {/* Grille de traçabilité trivalente 4 états (dépliable) */}
        {trace.available && trace.hasTraceability && (
          <div className="pt-1 border-t border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowTraceGrid((prev) => !prev)}
              aria-expanded={showTraceGrid}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400"
            >
              {showTraceGrid ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              <span>
                Traçabilité Risk / Series / Elite / Catalogue (lien: {formatNullableField(trace.eventLinkStatus)})
              </span>
            </button>
            {showTraceGrid && (
              <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1 font-mono text-[10px] bg-white dark:bg-slate-900 p-2 rounded-lg border border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                <div>in_verified_risk_pool : <strong className="text-slate-800 dark:text-slate-200">{formatNullableField(trace.traceability.inVerifiedRiskPool)}</strong></div>
                <div>in_validated_pool_observed : <strong className="text-slate-800 dark:text-slate-200">{formatNullableField(trace.traceability.inValidatedPoolObserved)}</strong></div>
                <div>in_choix_finaux_observed : <strong className="text-slate-800 dark:text-slate-200">{formatNullableField(trace.traceability.inChoixFinauxObserved)}</strong></div>
                <div>in_verified_catalogue : <strong className="text-slate-800 dark:text-slate-200">{formatNullableField(trace.traceability.inVerifiedCatalogue)}</strong></div>
                <div>catalogue_linked_pool_elite : <strong className="text-slate-800 dark:text-slate-200">{formatNullableField(trace.traceability.catalogueLinkedToPoolAndElite)}</strong></div>
                <div>in_linked_profile_tickets : <strong className="text-slate-800 dark:text-slate-200">{formatNullableField(trace.traceability.inLinkedProfileTickets)}</strong></div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Sous-bloc B : Restrictions, Droits Produits & Temporalité (strictement distinct du soutien et de Risk) */}
      <div className="p-3 rounded-xl bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider text-[10px]">
            {actionableState === true ? (
              <ShieldCheck size={12} className="text-emerald-500 shrink-0" />
            ) : actionableState === false ? (
              <ShieldAlert size={12} className="text-amber-500 shrink-0" />
            ) : (
              <Info size={12} className="text-slate-400 shrink-0" />
            )}
            Éligibilité, Droits &amp; Temporalité
          </span>
          <Badge variant={actionableBadgeVariant}>
            {actionableBadgeLabel}
          </Badge>
        </div>

        <div className="text-[10.5px] text-slate-500 dark:text-slate-400">
          Le soutien analytique et l&apos;admission Risk restent distincts de l&apos;autorisation opérationnelle globale.
        </div>

        {trace.available && trace.productRights && (
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">
              route : <strong>{formatNullableField(trace.productRights.marketRoute)}</strong>
            </span>
            {Array.isArray(trace.productRights.allowedProductsAtAttempt) && trace.productRights.allowedProductsAtAttempt.length > 0 && (
              <span className="text-slate-500">
                produits : {trace.productRights.allowedProductsAtAttempt.join(', ')}
              </span>
            )}
          </div>
        )}

        {trace.available && (trace.predictionTemporality || trace.attemptTemporality || formattedReplay) && (
          <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 font-mono text-[10px] text-slate-600 dark:text-slate-400 flex flex-col gap-0.5">
            {trace.predictionTemporality && (
              <div>
                V9 : live_eligible=<strong>{formatNullableField(trace.predictionTemporality.liveEligible)}</strong>
                {trace.predictionTemporality.reason ? ` (${trace.predictionTemporality.reason})` : ''}
              </div>
            )}
            {trace.attemptTemporality && (
              <div>
                Tentative : cutoff={formatNullableField(trace.attemptTemporality.cutoffUtc)} · live_eligible=<strong>{formatNullableField(trace.attemptTemporality.liveEligible)}</strong>
              </div>
            )}
            {formattedReplay && (
              <div className="text-amber-700 dark:text-amber-300 font-bold break-words">
                Replay détecté : {formattedReplay} (non actionnable en production standard)
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {restrictionReasons.length > 0 ? (
            restrictionReasons.map((reason) => (
              <span
                key={reason}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-200/75 dark:bg-slate-800 text-[10px] font-mono text-slate-700 dark:text-slate-300"
              >
                <ShieldAlert size={10} />
                {reason}
              </span>
            ))
          ) : (
            <span className="text-[11px] text-slate-500 italic">
              Aucune restriction opérationnelle listée.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Sections techniques secondaires dépliables (identifiants, trajectoire, probabilités par direction,
 * éligibilité technique détaillée et traçabilité épistémique complète).
 */
export function InspectorTechnicalAccordion({ norm, showTechnical, onToggle }) {
  return (
    <div className="border-t border-slate-200 dark:border-slate-800 pt-2">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={showTechnical}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors"
      >
        {showTechnical ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        <Info size={13} />
        <span>
          {showTechnical
            ? 'Masquer les détails techniques & traçabilité épistémique'
            : 'Détails techniques & traçabilité épistémique'}
        </span>
      </button>

      {showTechnical && (
        <div className="mt-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col gap-2.5 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-400 break-all">
            <div><strong className="text-slate-800 dark:text-slate-200">prediction_key:</strong> {formatNullableField(norm.predictionKey)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">market:</strong> {formatNullableField(norm.market)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">line_origin:</strong> {formatNullableField(norm.lineOrigin)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">parameter_provenance:</strong> {formatNullableField(norm.parameterProvenance)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">attempt_id:</strong> {formatNullableField(norm.postInf.attempt_id)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">alignment_category:</strong> {formatNullableField(norm.postInf.alignment_category)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">market_coverage_status:</strong> {formatNullableField(norm.ops.market_coverage_status)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">league_profile_rule_status:</strong> {formatNullableField(norm.ops.league_profile_rule_status)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">kill_switch_active:</strong> {formatNullableField(norm.ops.kill_switch_active)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">geo_blacklisted:</strong> {formatNullableField(norm.ops.geo_blacklisted)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">live_eligible (RUN):</strong> {formatNullableField(norm.ops.live_eligible ?? norm.liveEligible)}</div>
            <div><strong className="text-slate-800 dark:text-slate-200">blocked_by_league_profile:</strong> {formatNullableField(norm.ops.blocked_by_league_profile)}</div>
          </div>

          {norm.stageTrajectory && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Trajectoire probabiliste (stage_trajectory)
              </div>
              <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono overflow-x-auto text-slate-700 dark:text-slate-300">
                {JSON.stringify(norm.stageTrajectory, null, 2)}
              </pre>
            </div>
          )}

          {norm.probabilitiesByDirection && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Probabilités par direction (probabilities_by_direction)
              </div>
              <pre className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono overflow-x-auto text-slate-700 dark:text-slate-300">
                {JSON.stringify(norm.probabilitiesByDirection, null, 2)}
              </pre>
            </div>
          )}

          {norm.epistemic.observed_facts?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Faits observés (observed_facts)
              </div>
              <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                {norm.epistemic.observed_facts.map((fact, idx) => <li key={idx}>{fact}</li>)}
              </ul>
            </div>
          )}

          {norm.epistemic.historical_evidence?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Preuves historiques (historical_evidence)
              </div>
              <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                {norm.epistemic.historical_evidence.map((ev, idx) => <li key={idx}>{ev}</li>)}
              </ul>
            </div>
          )}

          {norm.epistemic.mechanistic_inferences?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                Inférences mécanistes (mechanistic_inferences)
              </div>
              <ul className="list-disc pl-4 text-slate-700 dark:text-slate-300 space-y-0.5">
                {norm.epistemic.mechanistic_inferences.map((inf, idx) => <li key={idx}>{inf}</li>)}
              </ul>
            </div>
          )}

          {norm.supportProfile.rationale && (
            <div className="text-[11px] text-slate-600 dark:text-slate-400 pt-1 border-t border-slate-200/70 dark:border-slate-800">
              <strong>Rationale qualitatif :</strong> {norm.supportProfile.rationale}
              {norm.supportProfile.disclaimer ? ` — ${norm.supportProfile.disclaimer}` : ''}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Section Jugement Expert consolidé (Lot 3) — strictement séparée de l'analyse déterministe.
 */
export function InspectorExpertJudgmentSection({
  expertContext = null,
  isConsolidated = false,
  expertOverlayLoaded = false,
  expertOverlayLoading = false,
  onRequestExpertOverlay = null
}) {
  if (!isConsolidated || !expertContext) return null;

  const cov = expertContext.coverage || {};
  const det = expertContext.deterministic || {};
  const exp = expertContext.expert || {};
  const hub = expertContext.hubConfrontation || {};
  const disc = expertContext.discovery || {};

  const isSealedMatch = cov.status === 'COMPOSED' || cov.status === 'SEALED_NOT_COMPOSED';
  const expertTierMeta = exp.judgment?.support ? getTierBadgeMeta(exp.judgment.support) : null;
  const detTierMeta = det.qualitativeTier ? getTierBadgeMeta(det.qualitativeTier) : null;

  return (
    <div className="p-3 rounded-xl bg-indigo-500/[0.04] dark:bg-indigo-500/[0.07] border border-indigo-500/25 flex flex-col gap-2 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-extrabold uppercase tracking-wider text-[10px] text-indigo-700 dark:text-indigo-300">
          Jugement Expert &amp; Comparaison (Autorité: NONE)
        </span>
        {cov.status && (
          <span className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-[9.5px] font-bold text-slate-700 dark:text-slate-300">
            {cov.status}
          </span>
        )}
      </div>

      {/* Comparaison explicite Déterministe vs Expert (registres strictement séparés) */}
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="text-[9.5px] font-bold uppercase text-slate-400">Analyse Déterministe</div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {detTierMeta ? (
              <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${detTierMeta.className}`}>
                {det.qualitativeTier}
              </span>
            ) : (
              <span className="font-mono text-slate-500">—</span>
            )}
          </div>
          {det.alignmentCategory && (
            <div className="font-mono text-[9.5px] text-slate-500 mt-1 break-all">{det.alignmentCategory}</div>
          )}
        </div>

        <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
          <div className="text-[9.5px] font-bold uppercase text-indigo-500">Jugement Expert</div>
          <div className="mt-1 flex flex-wrap items-center gap-1">
            {exp.status === 'MATCHED' && expertTierMeta ? (
              <span className={`px-1.5 py-0.2 rounded-full text-[9.5px] font-bold border ${expertTierMeta.className}`}>
                {exp.judgment.support}
              </span>
            ) : (
              <span className="font-mono text-[10px] text-slate-500">
                {exp.status === 'UNLOADED'
                  ? 'Non chargé'
                  : exp.status === 'AMBIGUOUS_COLLISION'
                    ? 'COLLISION AMBIGUË'
                    : exp.status || 'Indisponible'}
              </span>
            )}
          </div>
          {exp.judgment?.model_comparison && (
            <div className="font-mono text-[9.5px] text-slate-500 mt-1">
              Modèle: <strong>{exp.judgment.model_comparison}</strong>
            </div>
          )}
        </div>
      </div>

      {!expertOverlayLoaded && isSealedMatch && onRequestExpertOverlay && (
        <button
          type="button"
          disabled={expertOverlayLoading}
          onClick={() => onRequestExpertOverlay()}
          className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[11px] font-semibold self-start"
        >
          {expertOverlayLoading ? 'Chargement des revues scellées...' : 'Charger le jugement expert'}
        </button>
      )}

      {!isSealedMatch && cov.status && (
        <div className="text-[11px] text-slate-600 dark:text-slate-400">
          {cov.status === 'PENDING_IN_SCOPE'
            ? 'Match en attente dans le périmètre de campagne (non encore examiné par l’expert ; ne constitue pas un rejet).'
            : 'Match hors périmètre de la campagne experte.'}
        </div>
      )}

      {exp.status === 'AMBIGUOUS_COLLISION' && (
        <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-700 dark:text-rose-300 font-mono">
          Collision détectée ({exp.collisionEntries.length} jugements pour la même clé canonique) — aucun écrasement silencieux.
        </div>
      )}

      {exp.status === 'NOT_REVIEWED_IN_SEALED_MATCH' && (
        <div className="text-[11px] text-slate-500 italic">
          Revue scellée présente pour ce match, mais cet événement spécifique n&apos;a pas été jugé (NOT_REVIEWED).
        </div>
      )}

      {exp.status === 'MATCHED' && exp.judgment && (
        <div className="flex flex-col gap-1.5">
          {cov.awaitingComposition && (
            <div className="px-2 py-1 rounded bg-amber-500/12 border border-amber-500/30 text-[10.5px] text-amber-800 dark:text-amber-300 font-semibold">
              Revue scellée non encore composée en tickets A/B/C (SEALED_NOT_COMPOSED).
            </div>
          )}

          {exp.judgment.major_contradiction_unresolved === true && (
            <div className="px-2 py-1 rounded bg-rose-500/12 border border-rose-500/30 text-[10.5px] text-rose-700 dark:text-rose-300 font-bold">
              Contradiction majeure non résolue (major_contradiction_unresolved = true)
            </div>
          )}

          {exp.judgment.verdict && (
            <p className="text-slate-800 dark:text-slate-200 leading-relaxed">{exp.judgment.verdict}</p>
          )}

          {exp.judgment.supporting?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                Appuis experts ({exp.judgment.supporting.length})
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
                {exp.judgment.supporting.map((s, idx) => (
                  <li key={idx}>{s.claim}</li>
                ))}
              </ul>
            </div>
          )}

          {exp.judgment.counter_signals?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-400">
                Contre-signaux experts ({exp.judgment.counter_signals.length})
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-700 dark:text-slate-300">
                {exp.judgment.counter_signals.map((c, idx) => (
                  <li key={idx}>{c.claim}</li>
                ))}
              </ul>
            </div>
          )}

          {exp.judgment.limitations?.length > 0 && (
            <div>
              <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">
                Limites expertes ({exp.judgment.limitations.length})
              </div>
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                {exp.judgment.limitations.map((l, idx) => (
                  <li key={idx}>{l.claim}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Confrontation Catalogue B & Découverte C si présents */}
      {hub.status === 'MATCHED' && hub.entry && (
        <div className="pt-1.5 border-t border-indigo-500/20 font-mono text-[10.5px] text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-3 gap-y-0.5">
          <span>
            Catalogue B: <strong className="text-slate-800 dark:text-slate-200">{hub.entry.expert_confrontation}</strong>
          </span>
          <span>Admission: {hub.entry.admission}</span>
          {hub.entry.bet_id && <span>Bet_ID: {hub.entry.bet_id}</span>}
        </div>
      )}

      {disc.status === 'MATCHED' && disc.entry && (
        <div className="pt-1.5 border-t border-indigo-500/20 font-mono text-[10.5px] text-sky-800 dark:text-sky-300 flex flex-wrap gap-x-3 gap-y-0.5">
          <span>
            Découverte C: <strong>{disc.decision}</strong>
            {disc.decision === 'QUALIFIED' ? ' (Abstention — non sélectionnée)' : ''}
          </span>
          {disc.entry.bet_id && <span>Bet_ID: {disc.entry.bet_id}</span>}
        </div>
      )}
    </div>
  );
}

/**
 * Corps complet harmonisé de l'inspecteur, réutilisable entre Drawer et DetailCard.
 */
export function InspectorPersistedAiSection({ analyticalSource }) {
  if (!analyticalSource?.hasPersistedAiJudgment) return null;
  return (
    <div className="p-3 rounded-xl bg-sky-500/5 border border-sky-500/20 text-xs">
      <div className="font-bold text-sky-700 dark:text-sky-300 uppercase tracking-wider text-[10px] mb-1">
        Jugement Agent IA persisté
      </div>
      <pre className="whitespace-pre-wrap font-sans text-slate-700 dark:text-slate-300">
        {typeof analyticalSource.aiJudgment === 'string'
          ? analyticalSource.aiJudgment
          : JSON.stringify(analyticalSource.aiJudgment, null, 2)}
      </pre>
    </div>
  );
}

export function buildNormalizedPrediction(item) {
  return normalizeInspectorItem(item);
}

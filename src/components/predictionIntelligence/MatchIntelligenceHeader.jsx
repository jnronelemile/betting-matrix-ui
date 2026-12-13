import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Layers,
  Activity,
  SlidersHorizontal,
  ArrowUpRight,
  Info
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo, TeamLogo } from '../../utils/teamLogos';
import { formatNativeProbability } from '../../utils/predictionIntelligenceLoader';
import { formatMetricNum, formatNullableField } from '../../utils/predictionIntelligencePresentation';
import {
  buildMatchTotalRankingModel,
  buildMatchFootballIntelligenceModel
} from '../../utils/predictionIntelligencePostInference';

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

const COVERAGE_VARIANT = {
  COMPOSED: 'success',
  SEALED_NOT_COMPOSED: 'warning',
  PENDING_IN_SCOPE: 'info',
  OUTSIDE_SCOPE: 'default'
};

export function MatchIntelligenceHeader({
  match,
  teams,
  temporal,
  hasLinePolicy = false,
  showLinePolicy = false,
  onToggleLinePolicy,
  focusedFamily = null,
  onSelectFamily,
  onJumpToPrediction,
  showMatchContext = false,
  onToggleMatchContext,
  campaignOverlay = null,
  expertOverlayLoaded = false,
  expertOverlayLoading = false,
  onRequestExpertOverlay = null,
  onOpenMatchReview = null,
  onGoToTickets = null
}) {
  const [rankingMode, setRankingMode] = useState('global'); // 'global' | 'OVER' | 'UNDER'
  const [showFiDetails, setShowFiDetails] = useState(false);

  const rankingModel = useMemo(() => buildMatchTotalRankingModel(match), [match]);
  const fiModel = useMemo(() => buildMatchFootballIntelligenceModel(match), [match]);

  if (!match) return null;

  const hasGlobal = Boolean(rankingModel.globalRanking && rankingModel.globalRanking.entries.length > 0);
  const hasDir = Boolean(rankingModel.directionalView);
  const effectiveMode =
    rankingMode === 'global' && !hasGlobal && hasDir
      ? 'OVER'
      : rankingMode !== 'global' && !hasDir
        ? 'global'
        : rankingMode;

  const activeDirBucket =
    effectiveMode === 'OVER' || effectiveMode === 'UNDER'
      ? rankingModel.directionalView?.directions?.[effectiveMode]
      : null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2.5 shadow-sm flex flex-col gap-2.5 text-xs">
      {/* Ligne 1 : Identité du match + actions dépliables */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <LeagueLogo league={match.league} size="xs" className="shrink-0" />
          <div className="flex items-center gap-1.5 min-w-0">
            {teams?.homeTeam && (
              <TeamLogo teamName={teams.homeTeam} league={match.league} size="sm" className="shrink-0" />
            )}
            <span className="font-bold text-slate-900 dark:text-white truncate">
              {teams?.homeTeam || match.matchup}
            </span>
            {teams?.awayTeam && (
              <>
                <span className="text-[10px] text-slate-400 shrink-0">vs</span>
                <TeamLogo teamName={teams.awayTeam} league={match.league} size="sm" className="shrink-0" />
                <span className="font-bold text-slate-900 dark:text-white truncate">
                  {teams.awayTeam}
                </span>
              </>
            )}
          </div>
          {temporal && (
            <Badge variant={TEMPORAL_VARIANT[temporal.code] || 'default'}>
              {temporal.label}
            </Badge>
          )}
          {match.live_eligibility_reason === 'PAST_KICKOFF' && (
            <Badge variant="default">RUN: PAST_KICKOFF</Badge>
          )}
          {campaignOverlay?.coverage_status && (
            <Badge variant={COVERAGE_VARIANT[campaignOverlay.coverage_status] || 'default'}>
              Expert: {campaignOverlay.coverage_status}
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasLinePolicy && (
            <button
              type="button"
              onClick={onToggleLinePolicy}
              aria-expanded={showLinePolicy}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                showLinePolicy
                  ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/35'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:text-indigo-600 dark:hover:text-indigo-400'
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Analyse Lignes Match Total</span>
              {showLinePolicy ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </button>
          )}
          <button
            type="button"
            onClick={onToggleMatchContext}
            aria-expanded={showMatchContext}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400"
          >
            {showMatchContext ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            <span>Contexte technique &amp; L3 AUC</span>
          </button>
        </div>
      </div>

      {/* Niveau A.0 — Overlay Campagne Experte du match (0 octet supplémentaire via pi_campaign_overlay_by_match_id) */}
      {campaignOverlay && (
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 text-slate-600 dark:text-slate-400 font-mono">
            <span>
              Campagne:{' '}
              <strong className="text-slate-800 dark:text-slate-200">{campaignOverlay.coverage_status}</strong>
            </span>
            {campaignOverlay.bc_ticket_ids?.length > 0 && (
              <button
                type="button"
                onClick={() => onGoToTickets?.()}
                className="px-1.5 py-0.5 rounded bg-indigo-500/12 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 font-bold hover:underline"
              >
                {campaignOverlay.bc_ticket_ids.length} ticket(s) B/C lié(s)
              </button>
            )}
            {campaignOverlay.c_discovery_decision_counts &&
              Object.keys(campaignOverlay.c_discovery_decision_counts).length > 0 && (
                <span>
                  Découv. C:{' '}
                  {Object.entries(campaignOverlay.c_discovery_decision_counts)
                    .map(([k, v]) => `${k}:${v}`)
                    .join(' · ')}
                </span>
              )}
          </div>

          {(campaignOverlay.coverage_status === 'COMPOSED' ||
            campaignOverlay.coverage_status === 'SEALED_NOT_COMPOSED') && (
            <div className="flex flex-wrap items-center gap-1.5">
              {onRequestExpertOverlay && !expertOverlayLoaded && (
                <button
                  type="button"
                  disabled={expertOverlayLoading}
                  onClick={() => onRequestExpertOverlay(match.match_id)}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-[11px] font-semibold transition-colors"
                >
                  {expertOverlayLoading ? 'Chargement expert...' : 'Charger overlay expert'}
                </button>
              )}
              {expertOverlayLoaded && (
                <Badge variant="success">Overlay expert actif</Badge>
              )}
              {onOpenMatchReview && (
                <button
                  type="button"
                  onClick={() => onOpenMatchReview({ match_id: match.match_id, league_slug: match.league_slug || null, status: campaignOverlay.coverage_status })}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold border border-slate-200 dark:border-slate-700"
                >
                  Ouvrir revue scellée
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Niveau A.1 — Total Ranking 2.0 & Classements directionnels Over/Under */}
      {rankingModel.available && (
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Layers size={12} className="text-indigo-500 shrink-0" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Total Ranking {rankingModel.globalRanking?.version || '2.0'}
              </span>
              <span
                className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[9.5px] text-slate-500 dark:text-slate-400"
                title="Priorité analytique uniquement — ne constitue pas une décision d'exploitation"
              >
                {effectiveMode === 'global'
                  ? rankingModel.globalRanking?.role || 'ANALYTICAL_PRIORITY_ONLY'
                  : rankingModel.directionalView?.role || 'DESCRIPTIVE_PRIORITY_ONLY'}
              </span>
            </div>

            {hasDir && (
              <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10.5px]">
                {[
                  ...(hasGlobal ? [{ id: 'global', label: 'Global 2.0' }] : []),
                  { id: 'OVER', label: 'Top Over' },
                  { id: 'UNDER', label: 'Top Under' }
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRankingMode(opt.id)}
                    className={`px-2 py-0.5 rounded-md font-semibold transition-colors ${
                      effectiveMode === opt.id
                        ? 'bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {effectiveMode === 'global' && rankingModel.globalRanking && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {rankingModel.globalRanking.entries.map((entry, idx) => {
                const prob = formatNativeProbability(entry.probability);
                const isFocused = focusedFamily && focusedFamily === entry.family;
                const isUnavailable = entry.status !== 'RANKED';

                return (
                  <button
                    key={`${entry.family || 'fam'}_${idx}`}
                    type="button"
                    onClick={() => entry.family && onSelectFamily?.(entry.family)}
                    className={`text-left p-2 rounded-lg border transition-colors flex flex-col gap-0.5 ${
                      isFocused
                        ? 'bg-indigo-500/12 border-indigo-500/40'
                        : isUnavailable
                          ? 'bg-slate-50/70 dark:bg-slate-950/40 border-slate-200/70 dark:border-slate-800 opacity-80'
                          : 'bg-slate-50/90 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 hover:border-indigo-400/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                        {entry.rank !== null && entry.rank !== undefined ? `#${entry.rank}` : '#—'}{' '}
                        {entry.family || 'N/A'}
                      </span>
                      <span className="font-mono text-[10.5px] font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                        {prob.percentText}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500 dark:text-slate-400">
                      <span className="font-mono font-semibold">
                        {isUnavailable ? entry.status || 'INDISPONIBLE' : entry.direction || 'N/A'}
                      </span>
                      {entry.event?.leagueAnchor !== null && entry.event?.leagueAnchor !== undefined && (
                        <span className="font-mono text-[9.5px]">ancre {formatMetricNum(entry.event.leagueAnchor)}</span>
                      )}
                    </div>
                    {entry.reasons.length > 0 && (
                      <div className="text-[9.5px] font-mono text-amber-700 dark:text-amber-300 truncate" title={entry.reasons.join(', ')}>
                        {entry.reasons.join(', ')}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {activeDirBucket && (
            <div className="flex flex-col gap-1.5">
              {activeDirBucket.entries.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {activeDirBucket.entries.map((entry, idx) => {
                    const prob = formatNativeProbability(entry.probability);
                    const canJump = Boolean(entry.predictionKey && onJumpToPrediction);
                    return (
                      <button
                        key={`${entry.predictionKey || entry.family}_${idx}`}
                        type="button"
                        disabled={!canJump}
                        onClick={() => canJump && onJumpToPrediction(match.match_id, entry.predictionKey)}
                        className="text-left p-2 rounded-lg bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 hover:border-emerald-400/50 transition-colors flex flex-col gap-0.5 disabled:opacity-60"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[10px] font-extrabold text-slate-800 dark:text-slate-200">
                            #{entry.rank ?? '—'} {entry.family || 'N/A'}
                            {entry.tied === true ? ' (égalité)' : ''}
                          </span>
                          <span className="font-mono text-[10.5px] font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                            {prob.percentText}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[10px] text-slate-500">
                          <span className="font-mono">
                            {effectiveMode} {entry.line !== null && entry.line !== undefined ? entry.line : 'N/A'}
                          </span>
                          {canJump && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold text-[9.5px]">
                              Inspecter <ArrowUpRight size={10} />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="text-[11px] text-slate-500 italic">
                  Aucune famille disponible dans le classement {effectiveMode}.
                </div>
              )}

              {activeDirBucket.unavailableFamilies.length > 0 && (
                <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono text-slate-500">
                  <span className="font-sans font-semibold">Indisponibles ({effectiveMode}) :</span>
                  {activeDirBucket.unavailableFamilies.map((u, idx) => (
                    <span
                      key={`${u.family}_${idx}`}
                      className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                    >
                      {u.family}
                      {u.reason ? ` (${u.reason})` : ''}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Niveau A.2 — Football Intelligence intégrée dans PI */}
      {fiModel.available && (
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <Activity size={12} className="text-emerald-500 shrink-0" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Football Intelligence
              </span>
              <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[9.5px] text-slate-600 dark:text-slate-300">
                {fiModel.status}
              </span>
              <span className="px-1.5 py-0.2 rounded bg-amber-500/10 border border-amber-500/25 font-mono text-[9.5px] text-amber-700 dark:text-amber-300">
                {fiModel.pitStatus}
              </span>
              {fiModel.provenance?.runBinding && (
                <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[9.5px] text-slate-500">
                  binding: {fiModel.provenance.runBinding}
                </span>
              )}
              <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[9.5px] text-slate-500">
                decision_effect: {fiModel.decisionEffect}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowFiDetails((prev) => !prev)}
              aria-expanded={showFiDetails}
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 shrink-0"
            >
              {showFiDetails ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
              <span>Détail FI</span>
            </button>
          </div>

          {fiModel.isMetricsAvailable ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-mono text-slate-700 dark:text-slate-300">
              <span>
                Elo : <strong>{formatMetricNum(fiModel.teamStrength?.home?.ratingPreMatch, 1)}</strong>
                {fiModel.teamStrength?.home?.rankInLeague != null ? ` (#${fiModel.teamStrength.home.rankInLeague})` : ''}
                {' vs '}
                <strong>{formatMetricNum(fiModel.teamStrength?.away?.ratingPreMatch, 1)}</strong>
                {fiModel.teamStrength?.away?.rankInLeague != null ? ` (#${fiModel.teamStrength.away.rankInLeague})` : ''}
                {' · '}Δ {formatMetricNum(fiModel.teamStrength?.diffHomeMinusAway, 1)}
              </span>
              <span>
                OQ L5 (gap) : <strong>{formatMetricNum(fiModel.opponentQuality?.home?.contextualizedGapAvg, 1)}</strong>
                {' / '}
                <strong>{formatMetricNum(fiModel.opponentQuality?.away?.contextualizedGapAvg, 1)}</strong>
              </span>
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Métriques FI non projetées ({fiModel.status})
              {fiModel.reason ? ` — ${fiModel.reason}` : ''}.
            </div>
          )}

          {showFiDetails && (
            <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-2 text-[10.5px] font-mono text-slate-600 dark:text-slate-400">
              <div>
                <div className="text-[9.5px] font-sans font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Temporalité &amp; Provenance FI
                </div>
                <div>observation_scope : {formatNullableField(fiModel.temporalAvailability?.observationScope)}</div>
                <div>kickoff : {formatNullableField(fiModel.temporalAvailability?.kickoff)}</div>
                <div>v9_prediction : {formatNullableField(fiModel.temporalAvailability?.v9Prediction)}</div>
                <div>fi_cutoff : {formatNullableField(fiModel.temporalAvailability?.fiCutoff)}</div>
                <div>v9_feature_event_cutoff : {formatNullableField(fiModel.temporalAvailability?.v9FeatureEventCutoff)}</div>
                <div>artifact_bytes_bound : {formatNullableField(fiModel.provenance?.artifactBytesBound)}</div>
              </div>
              <div>
                <div className="text-[9.5px] font-sans font-bold uppercase tracking-wider text-slate-500 mb-1">
                  Couverture &amp; Contexte ligue
                </div>
                <div>active_league_mean : {formatMetricNum(fiModel.activeLeagueMean, 2)} ({formatNullableField(fiModel.activeLeagueMeanStatus)})</div>
                <div>obs. Home (saison/tot) : {formatNullableField(fiModel.teamStrength?.home?.matchesObservedSeason)} / {formatNullableField(fiModel.teamStrength?.home?.matchesObservedTotal)}</div>
                <div>obs. Away (saison/tot) : {formatNullableField(fiModel.teamStrength?.away?.matchesObservedSeason)} / {formatNullableField(fiModel.teamStrength?.away?.matchesObservedTotal)}</div>
                <div>coverage_status : {formatNullableField(fiModel.provenance?.coverageStatus)}</div>
                {fiModel.reason && <div className="break-words">reason : {fiModel.reason}</div>}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Accordéon technique existant (distribution buts & L3 AUC) */}
      {showMatchContext && (
        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1 inline-flex items-center gap-1">
              <Info size={11} />
              Paramètres distribution buts &amp; restrictions
            </div>
            <pre className="text-[11px] font-mono overflow-x-auto text-slate-700 dark:text-slate-300">
              {JSON.stringify(
                {
                  lambda_home: match.goal_distribution_summary?.lambda_home,
                  lambda_away: match.goal_distribution_summary?.lambda_away,
                  live_eligible: match.live_eligible,
                  live_eligibility_reason: match.live_eligibility_reason,
                  operational_restrictions: match.match_context_and_dynamics?.operational_restrictions,
                  kill_switch_diagnostics: match.match_context_and_dynamics?.kill_switch_diagnostics
                },
                null,
                2
              )}
            </pre>
          </div>
          <div className="bg-slate-50 dark:bg-slate-950 p-3 rounded-lg border border-slate-200/70 dark:border-slate-800">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
              L3 AUC Breakdown (factuel · stat_dependency: {match.goal_distribution_summary?.l3_auc_breakdown?.statistical_markets_dependency || 'NONE'})
            </div>
            <pre className="text-[11px] font-mono overflow-x-auto text-slate-700 dark:text-slate-300">
              {JSON.stringify(match.goal_distribution_summary?.l3_auc_breakdown, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}

export default MatchIntelligenceHeader;

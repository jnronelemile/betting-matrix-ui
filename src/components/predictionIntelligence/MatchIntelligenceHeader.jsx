import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  ArrowUpRight,
  Info
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo, TeamLogo } from '../../utils/teamLogos';
import { formatNativeProbability } from '../../utils/predictionIntelligenceLoader';
import {
  formatMetricNum,
  formatNullableField,
  formatPlainProbabilityPercent
} from '../../utils/predictionIntelligencePresentation';
import {
  buildMatchTotalRankingModel,
  buildMatchFootballIntelligenceModel
} from '../../utils/predictionIntelligencePostInference';
import {
  PiDisclosureButton,
  PiDomainCard,
  PiExternalButton,
  PiInspectButton,
  PiNativeProbability,
  PiSecondaryButton,
  PiSurfacePanel,
  PiTechnicalButton,
  PiWarningBadge,
  PiWell
} from './piPrimitives';

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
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

  const bothComparativePanels = rankingModel.available && fiModel.available;

  return (
    <PiSurfacePanel className="p-3 flex flex-col gap-2.5 text-xs">
      {/* Ligne 1 : Identité du match + bascule Line Policy + Niveau 4 technique */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <LeagueLogo league={match.league} size="xs" className="shrink-0" />
          <div className="flex items-center gap-1.5 min-w-0">
            {teams?.homeTeam && (
              <TeamLogo teamName={teams.homeTeam} league={match.league} size="sm" className="shrink-0" />
            )}
            <span className="font-bold text-sm text-[var(--pi-text-primary)] truncate">
              {teams?.homeTeam || match.matchup}
            </span>
            {teams?.awayTeam && (
              <>
                <span className="text-[10px] text-[var(--pi-text-muted)] shrink-0">vs</span>
                <TeamLogo teamName={teams.awayTeam} league={match.league} size="sm" className="shrink-0" />
                <span className="font-bold text-sm text-[var(--pi-text-primary)] truncate">
                  {teams.awayTeam}
                </span>
              </>
            )}
          </div>
          {temporal && (
            <span className="text-[11px] font-mono text-[var(--pi-text-muted)]">
              · {temporal.label}
            </span>
          )}
          {match.live_eligibility_reason === 'PAST_KICKOFF' && (
            <span className="text-[10.5px] font-mono text-[var(--pi-text-dim)]">(PAST_KICKOFF)</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasLinePolicy && (
            <PiSecondaryButton
              onClick={onToggleLinePolicy}
              aria-expanded={showLinePolicy}
              className={`px-2.5 py-1 text-[11px] ${
                showLinePolicy ? 'border-[var(--pi-tab-active)] text-[var(--pi-tab-active)]' : ''
              }`}
            >
              <SlidersHorizontal size={12} />
              <span>Analyse Lignes Match Total</span>
              {showLinePolicy ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
            </PiSecondaryButton>
          )}
          <PiTechnicalButton expanded={showMatchContext} onClick={onToggleMatchContext}>
            <span>Contexte technique &amp; L3 AUC</span>
          </PiTechnicalButton>
        </div>
      </div>

      {/* Overlay Campagne Experte du match (0 octet réseau supplémentaire) */}
      {campaignOverlay && (
        <div className="pt-2 border-t border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2 text-[var(--pi-text-secondary)] font-mono">
            <span>
              Campagne :{' '}
              <strong className="text-[var(--pi-text-primary)]">{campaignOverlay.coverage_status}</strong>
            </span>
            {campaignOverlay.bc_ticket_ids?.length > 0 && (
              <PiExternalButton onClick={() => onGoToTickets?.()} className="px-2 py-0.5 text-[10.5px]">
                <span>{campaignOverlay.bc_ticket_ids.length} ticket(s) B/C lié(s)</span>
              </PiExternalButton>
            )}
            {campaignOverlay.c_discovery_decision_counts &&
              Object.keys(campaignOverlay.c_discovery_decision_counts).length > 0 && (
                <span className="text-[var(--pi-text-muted)]">
                  Découv. C :{' '}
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
                <PiInspectButton
                  disabled={expertOverlayLoading}
                  onClick={() => onRequestExpertOverlay(match.match_id)}
                  className="px-2.5 py-1 text-[11px]"
                >
                  {expertOverlayLoading ? 'Chargement expert...' : 'Charger overlay expert'}
                </PiInspectButton>
              )}
              {expertOverlayLoaded && (
                <Badge variant="success">Overlay expert actif</Badge>
              )}
              {onOpenMatchReview && (
                <PiSecondaryButton
                  onClick={() =>
                    onOpenMatchReview({
                      match_id: match.match_id,
                      league_slug: match.league_slug || null,
                      status: campaignOverlay.coverage_status
                    })
                  }
                  className="px-2.5 py-1 text-[11px]"
                >
                  Ouvrir revue scellée
                </PiSecondaryButton>
              )}
            </div>
          )}
        </div>
      )}

      {/* Disposition comparative 2 colonnes Desktop : Total Ranking 2.0 + Football Intelligence */}
      {(rankingModel.available || fiModel.available) && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-2.5 items-stretch">
          {rankingModel.available && (
            <div className={bothComparativePanels ? 'xl:col-span-7 flex' : 'xl:col-span-12 flex'}>
              <PiDomainCard
                domain="det"
                title={`Total Ranking ${rankingModel.globalRanking?.version || '2.0'}`}
                headerRight={
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className="px-1.5 py-0.5 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] font-mono text-[9.5px] text-[var(--pi-text-muted)]"
                      title="Priorité analytique uniquement — ne constitue pas une décision d'exploitation"
                    >
                      {effectiveMode === 'global'
                        ? rankingModel.globalRanking?.role || 'ANALYTICAL_PRIORITY_ONLY'
                        : rankingModel.directionalView?.role || 'DESCRIPTIVE_PRIORITY_ONLY'}
                    </span>
                    {hasDir && (
                      <div className="pi-dock-mode-group inline-flex items-center gap-0.5 text-[10.5px]">
                        {[
                          ...(hasGlobal ? [{ id: 'global', label: 'Global 2.0' }] : []),
                          { id: 'OVER', label: 'Top Over' },
                          { id: 'UNDER', label: 'Top Under' }
                        ].map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            data-active={effectiveMode === opt.id ? 'true' : 'false'}
                            onClick={() => setRankingMode(opt.id)}
                            className="pi-dock-mode-btn px-2 py-0.5"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                }
                className="w-full flex flex-col"
              >
                <div className="p-2.5 flex-1 flex flex-col justify-center gap-2">
                  {effectiveMode === 'global' && rankingModel.globalRanking && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                                ? 'pi-row-selected border-[var(--pi-tab-active)]'
                                : isUnavailable
                                  ? 'bg-[var(--pi-bg-well)] border-[var(--pi-border-subtle)] opacity-75'
                                  : 'bg-[var(--pi-bg-well)] border-[var(--pi-border-subtle)] hover:border-[var(--pi-border-strong)]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className="font-mono text-[10px] font-extrabold"
                                style={{ color: 'var(--pi-dom-det)' }}
                              >
                                {entry.rank !== null && entry.rank !== undefined ? `#${entry.rank}` : '#—'}{' '}
                                {entry.family || 'N/A'}
                              </span>
                              <span
                                className="font-mono tabular-nums text-[11px] font-bold text-[var(--pi-text-primary)]"
                                title={prob.rawText}
                              >
                                {formatPlainProbabilityPercent(entry.probability)}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-[var(--pi-text-muted)]">
                              <span className="font-mono font-semibold text-[var(--pi-text-secondary)]">
                                {isUnavailable ? entry.status || 'INDISPONIBLE' : entry.direction || 'N/A'}
                              </span>
                              {entry.event?.leagueAnchor !== null && entry.event?.leagueAnchor !== undefined && (
                                <span className="font-mono text-[9.5px]">ancre {formatMetricNum(entry.event.leagueAnchor)}</span>
                              )}
                            </div>
                            {entry.reasons.length > 0 && (
                              <div
                                className="text-[9.5px] font-mono truncate"
                                style={{ color: 'var(--pi-warn-text)' }}
                                title={entry.reasons.join(', ')}
                              >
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
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {activeDirBucket.entries.map((entry, idx) => {
                            const prob = formatNativeProbability(entry.probability);
                            const canJump = Boolean(entry.predictionKey && onJumpToPrediction);
                            return (
                              <button
                                key={`${entry.predictionKey || entry.family}_${idx}`}
                                type="button"
                                disabled={!canJump}
                                onClick={() => canJump && onJumpToPrediction(match.match_id, entry.predictionKey)}
                                className="text-left p-2 rounded-lg bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] hover:border-[var(--pi-inspect-bd)] transition-colors flex flex-col gap-0.5 disabled:opacity-60"
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-mono text-[10px] font-extrabold text-[var(--pi-text-primary)]">
                                    #{entry.rank ?? '—'} {entry.family || 'N/A'}
                                    {entry.tied === true ? ' (égalité)' : ''}
                                  </span>
                                  <span
                                className="font-mono tabular-nums text-[11px] font-bold text-[var(--pi-text-primary)]"
                                title={prob.rawText}
                              >
                                {formatPlainProbabilityPercent(entry.probability)}
                              </span>
                                </div>
                                <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--pi-text-muted)]">
                                  <span className="font-mono text-[var(--pi-text-secondary)]">
                                    {effectiveMode} {entry.line !== null && entry.line !== undefined ? entry.line : 'N/A'}
                                  </span>
                                  {canJump && (
                                    <span
                                      className="inline-flex items-center gap-0.5 font-semibold text-[9.5px]"
                                      style={{ color: 'var(--pi-dom-pi)' }}
                                    >
                                      Inspecter <ArrowUpRight size={10} />
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[var(--pi-text-muted)] italic">
                          Aucune famille disponible dans le classement {effectiveMode}.
                        </div>
                      )}

                      {activeDirBucket.unavailableFamilies.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1 text-[10px] font-mono text-[var(--pi-text-muted)]">
                          <span className="font-sans font-semibold">Indisponibles ({effectiveMode}) :</span>
                          {activeDirBucket.unavailableFamilies.map((u, idx) => (
                            <span
                              key={`${u.family}_${idx}`}
                              className="px-1.5 py-0.2 rounded bg-[var(--pi-bg-well)] border border-[var(--pi-border-subtle)] text-[var(--pi-text-secondary)]"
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
              </PiDomainCard>
            </div>
          )}

          {fiModel.available && (
            <div className={bothComparativePanels ? 'xl:col-span-5 flex' : 'xl:col-span-12 flex'}>
              <PiDomainCard
                domain="fi"
                title="Football Intelligence"
                headerRight={
                  <div className="flex flex-wrap items-center gap-1.5">
                    {fiModel.pitStatus && (
                      <PiWarningBadge className="font-mono text-[9.5px]">
                        {fiModel.pitStatus}
                      </PiWarningBadge>
                    )}
                    <PiDisclosureButton
                      expanded={showFiDetails}
                      onClick={() => setShowFiDetails((prev) => !prev)}
                      className="text-[10.5px]"
                    >
                      Détail FI
                    </PiDisclosureButton>
                  </div>
                }
                className="w-full flex flex-col"
              >
                <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                  {fiModel.isMetricsAvailable ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
                      <PiWell className="p-2">
                        <div className="text-[9.5px] font-sans font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                          Elo Pré-match (Δ {formatMetricNum(fiModel.teamStrength?.diffHomeMinusAway, 1)})
                        </div>
                        <div className="text-[var(--pi-text-primary)] mt-0.5">
                          <strong>{formatMetricNum(fiModel.teamStrength?.home?.ratingPreMatch, 1)}</strong>
                          {fiModel.teamStrength?.home?.rankInLeague != null ? ` (#${fiModel.teamStrength.home.rankInLeague})` : ''}
                          {' vs '}
                          <strong>{formatMetricNum(fiModel.teamStrength?.away?.ratingPreMatch, 1)}</strong>
                          {fiModel.teamStrength?.away?.rankInLeague != null ? ` (#${fiModel.teamStrength.away.rankInLeague})` : ''}
                        </div>
                      </PiWell>

                      <PiWell className="p-2">
                        <div className="text-[9.5px] font-sans font-bold uppercase tracking-wider text-[var(--pi-text-muted)]">
                          Opponent Quality L5 (gap)
                        </div>
                        <div className="text-[var(--pi-text-primary)] mt-0.5">
                          <strong>{formatMetricNum(fiModel.opponentQuality?.home?.contextualizedGapAvg, 1)}</strong>
                          {' / '}
                          <strong>{formatMetricNum(fiModel.opponentQuality?.away?.contextualizedGapAvg, 1)}</strong>
                        </div>
                      </PiWell>
                    </div>
                  ) : (
                    <div className="text-[11px] text-[var(--pi-text-muted)]">
                      Métriques FI non projetées ({fiModel.status})
                      {fiModel.reason ? ` — ${fiModel.reason}` : ''}.
                    </div>
                  )}

                  {showFiDetails && (
                    <PiWell className="p-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10.5px] font-mono text-[var(--pi-text-muted)]">
                      <div>
                        <div className="text-[9.5px] font-sans font-bold uppercase tracking-wider text-[var(--pi-text-secondary)] mb-1">
                          Temporalité &amp; Provenance FI (Niveau 4)
                        </div>
                        <div>status : {fiModel.status} · effect : {fiModel.decisionEffect}</div>
                        {fiModel.provenance?.runBinding && <div>binding : {fiModel.provenance.runBinding}</div>}
                        <div>observation_scope : {formatNullableField(fiModel.temporalAvailability?.observationScope)}</div>
                        <div>kickoff : {formatNullableField(fiModel.temporalAvailability?.kickoff)}</div>
                        <div>v9_prediction : {formatNullableField(fiModel.temporalAvailability?.v9Prediction)}</div>
                        <div>fi_cutoff : {formatNullableField(fiModel.temporalAvailability?.fiCutoff)}</div>
                        <div>v9_feature_event_cutoff : {formatNullableField(fiModel.temporalAvailability?.v9FeatureEventCutoff)}</div>
                        <div>artifact_bytes_bound : {formatNullableField(fiModel.provenance?.artifactBytesBound)}</div>
                      </div>
                      <div>
                        <div className="text-[9.5px] font-sans font-bold uppercase tracking-wider text-[var(--pi-text-secondary)] mb-1">
                          Couverture &amp; Contexte ligue
                        </div>
                        <div>active_league_mean : {formatMetricNum(fiModel.activeLeagueMean, 2)} ({formatNullableField(fiModel.activeLeagueMeanStatus)})</div>
                        <div>obs. Home (saison/tot) : {formatNullableField(fiModel.teamStrength?.home?.matchesObservedSeason)} / {formatNullableField(fiModel.teamStrength?.home?.matchesObservedTotal)}</div>
                        <div>obs. Away (saison/tot) : {formatNullableField(fiModel.teamStrength?.away?.matchesObservedSeason)} / {formatNullableField(fiModel.teamStrength?.away?.matchesObservedTotal)}</div>
                        <div>coverage_status : {formatNullableField(fiModel.provenance?.coverageStatus)}</div>
                        {fiModel.reason && <div className="break-words">reason : {fiModel.reason}</div>}
                      </div>
                    </PiWell>
                  )}
                </div>
              </PiDomainCard>
            </div>
          )}
        </div>
      )}

      {/* Accordéon technique Niveau 4 (distribution buts & L3 AUC) */}
      {showMatchContext && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-xs">
          <PiWell className="p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1 inline-flex items-center gap-1">
              <Info size={11} />
              Paramètres distribution buts &amp; restrictions (Niveau 4)
            </div>
            <pre className="text-[11px] font-mono overflow-x-auto text-[var(--pi-text-secondary)]">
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
          </PiWell>
          <PiWell className="p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--pi-text-muted)] mb-1">
              L3 AUC Breakdown (factuel · stat_dependency: {match.goal_distribution_summary?.l3_auc_breakdown?.statistical_markets_dependency || 'NONE'})
            </div>
            <pre className="text-[11px] font-mono overflow-x-auto text-[var(--pi-text-secondary)]">
              {JSON.stringify(match.goal_distribution_summary?.l3_auc_breakdown, null, 2)}
            </pre>
          </PiWell>
        </div>
      )}
    </PiSurfacePanel>
  );
}

export default MatchIntelligenceHeader;
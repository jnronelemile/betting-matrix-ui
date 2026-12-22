import React, { useMemo } from 'react';
import {
  Clock,
  ChevronRight,
  Layers,
  ArrowLeftRight,
  Users,
  Trophy,
  Flag,
  Crosshair,
  Target,
  CornerUpRight
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { LeagueLogo, TeamLogo, getLeagueDisplayName } from '../../utils/teamLogos';
import { getMatchDisplayDate, getMatchDisplayTime } from '../../utils/matchSchedule';
import {
  classifyMatchTemporalStatus,
  formatNativeProbability
} from '../../utils/predictionIntelligenceLoader';
import {
  formatReadableMarketLabel,
  formatPlainProbabilityPercent,
  getTierBadgeMeta,
  getSeriesBadgeMeta,
  getAlignmentSummaryMeta,
  getAnalyticalEvidenceSummary,
  groupPredictionsForComparison,
  mapTierToAnalyticalTone,
  mapAlignmentToOperationalTone,
  resolveH2hDisplayIndicator,
  resolveH2hHomeDominanceProbability
} from '../../utils/predictionIntelligencePresentation';
import {
  PiAnalyticalBadge,
  PiInspectButton,
  PiNativeProbability,
  PiOperationalBadge,
  PiSecondaryButton,
  PiSurfacePanel
} from './piPrimitives';

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

// Couleurs catégorielles neutres vis-à-vis de la fiabilité
const SECTION_THEME = {
  MATCH_TOTAL: {
    border: 'var(--pi-dom-det)',
    wash: 'var(--pi-dom-det-wash)'
  },
  H2H_STATS: {
    border: 'var(--pi-dom-expert)',
    wash: 'var(--pi-dom-expert-wash)'
  },
  TEAM_STATS_HOME: {
    border: 'var(--pi-dom-diag)',
    wash: 'var(--pi-dom-diag-wash)'
  },
  TEAM_STATS_AWAY: {
    border: 'var(--pi-dom-fi)',
    wash: 'var(--pi-dom-fi-wash)'
  },
  CLASSIC: {
    border: 'var(--pi-border-strong)',
    wash: 'var(--pi-bg-well)'
  }
};

function renderSectionIcon(kind, color) {
  switch (kind) {
    case 'MATCH_TOTAL':
      return <Layers size={13} style={{ color }} className="shrink-0" />;
    case 'H2H_STATS':
      return <ArrowLeftRight size={13} style={{ color }} className="shrink-0" />;
    case 'TEAM_STATS_HOME':
    case 'TEAM_STATS_AWAY':
      return <Users size={13} style={{ color }} className="shrink-0" />;
    default:
      return <Trophy size={13} style={{ color }} className="shrink-0" />;
  }
}

function renderMarketIcon(item) {
  const family = item._statFamily || '';
  if (family === 'CORNERS') return <Flag size={13} className="text-[var(--pi-text-muted)] shrink-0" />;
  if (family === 'SHOTS') return <Crosshair size={13} className="text-[var(--pi-text-muted)] shrink-0" />;
  if (family === 'SOT') return <Target size={13} className="text-[var(--pi-text-muted)] shrink-0" />;
  if (family === 'THROWS') return <CornerUpRight size={13} className="text-[var(--pi-text-muted)] shrink-0" />;
  return <Trophy size={13} className="text-[var(--pi-text-muted)] shrink-0" />;
}

const COVERAGE_VARIANT = {
  COMPOSED: 'success',
  SEALED_NOT_COMPOSED: 'warning',
  PENDING_IN_SCOPE: 'info',
  OUTSIDE_SCOPE: 'default'
};

const ENGINE_RANK_SECTION_KINDS = new Set([
  'MATCH_TOTAL',
  'H2H_STATS',
  'TEAM_STATS_HOME',
  'TEAM_STATS_AWAY'
]);

function resolveMatchEngineRank(sectionKind, matchId, item, engineRankByMatchId) {
  if (!ENGINE_RANK_SECTION_KINDS.has(sectionKind) || !engineRankByMatchId) return null;
  const matchRankMap = engineRankByMatchId.get(matchId);
  if (!matchRankMap || !item?._statFamily) return null;
  const entry = matchRankMap.get(item._statFamily);
  if (!entry || !Number.isInteger(entry.rank)) {
    return null;
  }
  return entry;
}

const H2H_DOT_COLOR_CLASS = {
  green: 'bg-emerald-500',
  yellow: 'bg-amber-400',
  red: 'bg-rose-500',
  gray: 'bg-slate-400 dark:bg-slate-500'
};

function H2hDominanceCell({ probability, sectionKind, entityOrSide, homeTeam, awayTeam }) {
  const indicator = resolveH2hDisplayIndicator({
    homeProbability: probability,
    sectionKind,
    entityOrSide
  });
  const dotClass = H2H_DOT_COLOR_CLASS[indicator.color] || H2H_DOT_COLOR_CLASS.gray;
  const hasProb = indicator.probability !== null;

  const tooltip =
    indicator.mode === 'HOME_GT_AWAY'
      ? `P(HOME > AWAY) : ${homeTeam || 'Domicile'} > ${awayTeam || 'Extérieur'} (${indicator.percentText})`
      : indicator.mode === 'AWAY_GTE_HOME'
        ? `P(AWAY >= HOME) : complément non strict de P(HOME > AWAY) — ${awayTeam || 'Extérieur'} >= ${homeTeam || 'Domicile'} (${indicator.percentText})`
        : `P(HOME > AWAY) indisponible (${homeTeam || 'Domicile'} vs ${awayTeam || 'Extérieur'})`;

  const isMatchTotal = sectionKind === 'MATCH_TOTAL';
  const clampedPct = hasProb ? Math.min(100, Math.max(0, indicator.probability * 100)) : 0;

  return (
    <div
      className="flex flex-col items-center justify-center gap-0.5 max-w-[64px] mx-auto leading-none"
      title={tooltip}
    >
      {isMatchTotal ? (
        <div
          className={`relative w-[42px] h-[4px] rounded-full overflow-hidden shrink-0 ${
            hasProb ? 'bg-slate-200 dark:bg-slate-700/80' : 'bg-slate-300 dark:bg-slate-600/80'
          }`}
          aria-hidden="true"
        >
          {hasProb && (
            <div
              className={`h-full rounded-full ${dotClass}`}
              style={{ width: `${clampedPct.toFixed(1)}%` }}
            />
          )}
          <span className="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-px bg-slate-400/80 dark:bg-slate-300/60" />
        </div>
      ) : (
        <span className={`w-3 h-3 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
      )}
      <span
        className="font-mono tabular-nums text-[10px] font-normal text-slate-400 leading-none whitespace-nowrap text-center"
      >
        {indicator.percentText}
      </span>
    </div>
  );
}

function EngineRankCell({ rankEntry }) {
  if (!rankEntry) {
    return (
      <span
        className="font-mono text-xs text-[var(--pi-text-dim)]"
        title="Rang moteur indisponible pour cette famille"
      >
        —
      </span>
    );
  }
  const isTop2 = rankEntry.rank === 1 || rankEntry.rank === 2;
  const probText = formatPlainProbabilityPercent(rankEntry.probability);
  return (
    <span
      className={`font-mono tabular-nums ${
        rankEntry.rank === 1
          ? 'text-[13px] font-extrabold text-[var(--pi-text-primary)]'
          : isTop2
            ? 'text-[12.5px] font-bold text-[var(--pi-text-primary)]'
            : 'text-xs font-normal text-[var(--pi-text-muted)]'
      }`}
      title={`Rang moteur ${rankEntry.rank}${rankEntry.tied ? ' (ex aequo)' : ''} · Prob. source OVER : ${probText}`}
    >
      {rankEntry.rank}
    </span>
  );
}

const ANALYTICAL_DOT_COLOR = {
  strong: 'var(--pi-st-strong-text)',
  conditional: 'var(--pi-st-cond-text)',
  fragile: 'var(--pi-st-frag-text)',
  contradicted: 'var(--pi-st-contra-text)',
  insufficient: 'var(--pi-st-insuff-text)'
};

const SERIES_TEXT_COLOR = {
  FAVORABLE_SIGNAL: 'var(--pi-st-strong-text)',
  FAVORABLE: 'var(--pi-st-strong-text)',
  UNFAVORABLE_SIGNAL: 'var(--pi-st-contra-text)',
  UNFAVORABLE: 'var(--pi-st-contra-text)',
  NEUTRAL_SIGNAL: 'var(--pi-text-secondary)',
  NEUTRAL: 'var(--pi-text-secondary)',
  MISSING_DATA: 'var(--pi-text-dim)'
};

const OPS_TEXT_COLOR = {
  retain: 'var(--pi-op-retain-text)',
  refuse: 'var(--pi-op-refuse-text)',
  none: 'var(--pi-text-muted)'
};

export function PredictionComparisonTable({
  displayedItems = [],
  totalFilteredCount = 0,
  visibleLimit = 40,
  pageSize = 40,
  onShowMore,
  onShowAll,
  nowMs,
  selectedPredictionKey = null,
  focusedPredictionKey = null,
  onSelectPrediction,
  onFocusMatch = null,
  singleMatchSelected = false,
  matchOverlaysByMatchId = null,
  engineRankByMatchId = null,
  h2hHomeDominanceByMatchId = null,
  compact = false
}) {
  const groupedMatches = useMemo(
    () => groupPredictionsForComparison(displayedItems),
    [displayedItems]
  );

  if (displayedItems.length === 0) {
    return (
      <PiSurfacePanel className="p-8 text-center text-xs text-[var(--pi-text-muted)]">
        Aucune prédiction ne correspond aux filtres actifs.
      </PiSurfacePanel>
    );
  }

  const desktopGridWithRankAndH2h = compact
    ? 'md:grid-cols-[minmax(104px,1.15fr)_44px_58px_minmax(58px,0.62fr)_minmax(54px,0.58fr)_minmax(98px,0.98fr)_minmax(60px,0.64fr)_minmax(98px,0.96fr)_14px] gap-1.5'
    : 'md:grid-cols-[minmax(145px,1.35fr)_68px_64px_minmax(82px,0.75fr)_minmax(76px,0.7fr)_minmax(130px,1.1fr)_minmax(84px,0.72fr)_minmax(132px,1.05fr)_20px] gap-2';
  const desktopGridNoRank = compact
    ? 'md:grid-cols-[minmax(124px,1.35fr)_minmax(68px,0.75fr)_minmax(60px,0.65fr)_minmax(112px,1.1fr)_minmax(70px,0.72fr)_minmax(116px,1.08fr)_14px] gap-1.5'
    : 'md:grid-cols-[minmax(175px,1.5fr)_minmax(96px,0.85fr)_minmax(88px,0.78fr)_minmax(150px,1.2fr)_minmax(96px,0.78fr)_minmax(150px,1.15fr)_20px] gap-2.5';
  const desktopPadClass = compact ? 'px-2.5' : 'px-3.5';

  return (
    <div className="flex flex-col gap-3">
      {groupedMatches.map((matchGroup) => {
        const temporal = classifyMatchTemporalStatus(
          { kickoff_utc: matchGroup.kickoffUtc, match_date: matchGroup.matchDate },
          nowMs
        );
        const dateStr = getMatchDisplayDate(
          { kickoff_utc: matchGroup.kickoffUtc, date: matchGroup.matchDate },
          { format: 'short' }
        );
        const timeStr = getMatchDisplayTime({ kickoff_utc: matchGroup.kickoffUtc });

        return (
          <section
            key={matchGroup.matchId}
            className="pi-panel overflow-hidden"
          >
            {/* En-tête sobre du groupe match */}
            {!singleMatchSelected && (
              <div className="px-3.5 py-2.5 border-b border-[var(--pi-border-subtle)] flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0 text-xs">
                  <LeagueLogo league={matchGroup.league} size="xs" className="shrink-0" />
                  <div className="flex items-center gap-1.5 min-w-0">
                    {matchGroup.homeTeam && (
                      <TeamLogo teamName={matchGroup.homeTeam} league={matchGroup.league} size="sm" className="shrink-0" />
                    )}
                    <span className="font-bold text-[var(--pi-text-primary)] truncate">
                      {matchGroup.homeTeam || matchGroup.matchup}
                    </span>
                    {matchGroup.awayTeam && (
                      <>
                        <span className="text-[10px] text-[var(--pi-text-muted)] shrink-0">vs</span>
                        <TeamLogo teamName={matchGroup.awayTeam} league={matchGroup.league} size="sm" className="shrink-0" />
                        <span className="font-bold text-[var(--pi-text-primary)] truncate">
                          {matchGroup.awayTeam}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] text-[var(--pi-text-muted)] hidden sm:inline">
                    {getLeagueDisplayName(matchGroup.league)}
                  </span>
                  {(dateStr || timeStr) && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--pi-text-muted)]">
                      <Clock size={11} />
                      {[dateStr, timeStr].filter(Boolean).join(' · ')}
                    </span>
                  )}
                  <span className="text-[10.5px] font-mono text-[var(--pi-text-muted)]">
                    · {temporal.label}
                  </span>
                  {matchGroup.liveEligibilityReason === 'PAST_KICKOFF' && (
                    <span className="text-[10px] font-mono text-[var(--pi-text-dim)]">
                      (PAST_KICKOFF)
                    </span>
                  )}
                  {matchOverlaysByMatchId?.[matchGroup.matchId]?.coverage_status && (
                    <span className="text-[10px] font-mono text-[var(--pi-text-muted)]">
                      · Expert: {matchOverlaysByMatchId[matchGroup.matchId].coverage_status}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2.5 shrink-0">
                  {onFocusMatch && (
                    <PiInspectButton
                      onClick={() => onFocusMatch(matchGroup.matchId)}
                      className="px-2 py-0.5 text-[10.5px]"
                    >
                      Analyser le match
                    </PiInspectButton>
                  )}
                  <span className="text-[11px] font-mono text-[var(--pi-text-muted)]">
                    {matchGroup.totalCount} affichée(s)
                  </span>
                </div>
              </div>
            )}

            {/* Sous-sections distinctes : MATCH TOTAL, H2H, TEAM STATS (Rang moteur + H2H %), CLASSIQUES */}
            <div className="flex flex-col divide-y divide-[var(--pi-border-subtle)]">
              {matchGroup.sections.map((section) => {
                const theme = SECTION_THEME[section.kind] || SECTION_THEME.CLASSIC;
                const hasEngineRankCol = ENGINE_RANK_SECTION_KINDS.has(section.kind);
                const hasH2hDominanceCol = ENGINE_RANK_SECTION_KINDS.has(section.kind);
                const sectionGridClass = hasEngineRankCol ? desktopGridWithRankAndH2h : desktopGridNoRank;

                return (
                  <div key={section.id}>
                    <div className="px-3.5 py-2 border-b border-[var(--pi-border-subtle)] bg-[var(--pi-bg-well)] flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {renderSectionIcon(section.kind, theme.border)}
                        {(section.kind === 'TEAM_STATS_HOME' || section.kind === 'TEAM_STATS_AWAY') && section.teamName && (
                          <TeamLogo teamName={section.teamName} league={matchGroup.league} size="sm" className="shrink-0" />
                        )}
                        <span className="text-[11px] font-bold uppercase tracking-wider truncate text-[var(--pi-text-primary)]">
                          {section.title}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-[var(--pi-text-muted)] shrink-0">
                        {section.items.length} prédiction(s)
                      </span>
                    </div>

                    {/* En-tête colonnes desktop */}
                    <div
                      className={`hidden md:grid ${sectionGridClass} ${desktopPadClass} pi-table-head py-1.5 text-[10px] font-bold uppercase tracking-wider items-center`}
                    >
                      <div>Marché / Cible</div>
                      {hasEngineRankCol && (
                        <div
                          className="text-center leading-tight"
                          title="Classement descriptif natif des familles statistiques du match selon les probabilités sources OVER du moteur"
                        >
                          Rang moteur
                        </div>
                      )}
                      {hasH2hDominanceCol && (
                        <div
                          className="text-center leading-tight"
                          title={`HOME : P(HOME > AWAY) · AWAY : P(AWAY >= HOME) (${matchGroup.homeTeam || 'Domicile'} vs ${matchGroup.awayTeam || 'Extérieur'})`}
                        >
                          H2H %
                        </div>
                      )}
                      <div>Dir. &amp; Ligne</div>
                      <div className="text-right">Prob. native</div>
                      <div title="Appréciation qualitative non calibrée">Soutien</div>
                      <div>Series</div>
                      <div>Post-Inférence</div>
                      <div />
                    </div>

                    <div className="divide-y divide-[var(--pi-border-subtle)]">
                      {section.items.map((item) => {
                        const prob = formatNativeProbability(item.probability);
                        const plainProbText = formatPlainProbabilityPercent(item.probability);
                        const tier = item.epistemic_breakdown?.analytical_support_profile?.qualitative_tier || 'INSUFFICIENT_EVIDENCE';
                        const tierMeta = getTierBadgeMeta(tier);
                        const tierTone = mapTierToAnalyticalTone(tier);
                        const seriesState = item.series_evidence?.signal_state || 'MISSING_DATA';
                        const seriesMeta = getSeriesBadgeMeta(seriesState);
                        const postInf = item.post_inference_confrontation || {};
                        const alignMeta = getAlignmentSummaryMeta(
                          postInf.alignment_category,
                          postInf.in_validated_pool,
                          postInf.in_choix_finaux
                        );
                        const opsTone = mapAlignmentToOperationalTone(postInf.alignment_category, postInf.in_choix_finaux);
                        const supCount = item.supporting_mechanisms?.length || 0;
                        const fragCount = item.fragilities_and_contradictions?.length || 0;
                        const evSum = getAnalyticalEvidenceSummary({
                          supportProfile: item.epistemic_breakdown?.analytical_support_profile,
                          seriesEvidence: item.series_evidence,
                          supportingMechanisms: item.supporting_mechanisms,
                          fragilities: item.fragilities_and_contradictions
                        });
                        const h2hProbFromMap = hasH2hDominanceCol
                          ? h2hHomeDominanceByMatchId?.get(matchGroup.matchId)?.get(item._statFamily)
                          : undefined;
                        const h2hHomeProb = hasH2hDominanceCol
                          ? typeof h2hProbFromMap === 'number' && Number.isFinite(h2hProbFromMap)
                            ? h2hProbFromMap
                            : resolveH2hHomeDominanceProbability(item).probability
                          : null;

                        // Ligne 2 compacte (2 à 3 petits compteurs max), distinguant strictement contextes Series et mécanismes textuels
                        const supportCompactCounters = evSum.seriesCounts
                          ? [
                              `${evSum.seriesCounts.favorable ?? '—'} fav.`,
                              `${evSum.seriesCounts.unfavorable ?? '—'} déf.`,
                              ...(fragCount > 0
                                ? [`${fragCount} frag.`]
                                : evSum.seriesCounts.neutral !== null && evSum.seriesCounts.neutral > 0
                                  ? [`${evSum.seriesCounts.neutral} neu.`]
                                  : [])
                            ]
                          : [
                              `${evSum.hasTextualMechanismsArray ? evSum.textualMechanismsCount : '—'} sout.`,
                              `${evSum.hasFragilitiesArray ? evSum.fragilitiesCount : '—'} frag.`
                            ];
                        const supportCompactLine = supportCompactCounters.join(' · ');

                        const seriesCountsTitle = evSum.seriesCounts
                          ? `Contextes Series — Favorable : ${evSum.seriesCounts.favorable ?? 'absent'}, Neutre : ${evSum.seriesCounts.neutral ?? 'absent'}, Défavorable : ${evSum.seriesCounts.unfavorable ?? 'absent'}, Manquant : ${evSum.seriesCounts.missing ?? 'absent'}`
                          : '';
                        const proofTitleParts = [
                          `Soutien modèle (model_support) : ${evSum.modelSupport === null ? 'absent' : String(evSum.modelSupport)}`,
                          seriesCountsTitle || null,
                          evSum.hasTextualMechanismsArray ? `Mécanismes textuels (supporting_mechanisms) : ${supCount}` : 'Mécanismes textuels : absent',
                          evSum.hasFragilitiesArray ? `Fragilités listées : ${fragCount}` : 'Fragilités listées : absent',
                          evSum.documentedFragility !== null ? `documented_fragility : ${String(evSum.documentedFragility)}` : null,
                          evSum.seriesDirectionalConflict === true ? 'Conflit directionnel Series actif' : null,
                          evSum.counterSignalsCount > 0 ? `Contre-signaux : ${evSum.counterSignalsCount}` : null,
                          evSum.limitationsCount > 0 ? `Limitations : ${evSum.limitationsCount}` : null,
                          evSum.hasSeriesProof ? 'Preuve Series exacte disponible' : null
                        ].filter(Boolean);
                        const proofTooltip = proofTitleParts.join(' · ');
                        const isSelected = selectedPredictionKey === item.prediction_key;
                        const isFocused = focusedPredictionKey === item.prediction_key;
                        const hasRelay = Boolean(item.series_evidence?.fe_relay);
                        const rankEntry = resolveMatchEngineRank(
                          section.kind,
                          matchGroup.matchId,
                          item,
                          engineRankByMatchId
                        );

                        return (
                          <div key={item.prediction_key}>
                            {/* Ligne Desktop (minimaliste, zéro chevauchement en Split View) */}
                            <button
                              type="button"
                              data-prediction-key={item.prediction_key}
                              aria-current={isSelected ? 'true' : undefined}
                              onClick={() => onSelectPrediction(item)}
                              className={`hidden md:grid w-full text-left ${sectionGridClass} ${desktopPadClass} items-center py-2 text-xs pi-table-row ${
                                isSelected
                                  ? 'pi-row-selected'
                                  : isFocused
                                    ? 'border-l-2 border-l-[var(--pi-tab-active)]'
                                    : ''
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 font-semibold text-[var(--pi-text-primary)] truncate">
                                  {renderMarketIcon(item)}
                                  <span className="truncate">{formatReadableMarketLabel(item.market)}</span>
                                </div>
                                <div className="flex items-center gap-1 text-[10px] text-[var(--pi-text-muted)] truncate mt-0.5">
                                  {section.kind === 'H2H_STATS' && item.team_name && (item.entity_or_side === 'HOME' || item.entity_or_side === 'AWAY') && (
                                    <TeamLogo teamName={item.team_name} league={item._league} size="xs" className="shrink-0" />
                                  )}
                                  <span className="truncate">
                                    {item.team_name ? `${item.team_name} · ` : ''}{item.entity_or_side}
                                    {isFocused ? ' · Synthèse' : ''}
                                  </span>
                                </div>
                              </div>

                              {hasEngineRankCol && (
                                <div className="flex items-center justify-center">
                                  <EngineRankCell rankEntry={rankEntry} />
                                </div>
                              )}

                              {hasH2hDominanceCol && (
                                <H2hDominanceCell
                                  probability={h2hHomeProb}
                                  sectionKind={section.kind}
                                  entityOrSide={item.entity_or_side}
                                  homeTeam={matchGroup.homeTeam}
                                  awayTeam={matchGroup.awayTeam}
                                />
                              )}

                              <div className="font-mono text-[11px] font-semibold text-[var(--pi-text-secondary)] truncate">
                                {item.direction}{item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                              </div>

                              {/* Probabilité native : valeur numérique sobre uniquement, couleur neutre, zéro barre */}
                              <div
                                className="text-right font-mono tabular-nums text-xs font-bold text-[var(--pi-text-primary)] whitespace-nowrap"
                                title={`Probabilité native exacte : ${prob.rawText}`}
                              >
                                {plainProbText}
                              </div>

                              {/* Soutien qualitatif compact (badge qualitatif + 2-3 compteurs max) */}
                              <div className="min-w-0 flex flex-col gap-0.5">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span
                                    className="w-1.5 h-1.5 rounded-full shrink-0"
                                    style={{ backgroundColor: ANALYTICAL_DOT_COLOR[tierTone] || 'var(--pi-text-dim)' }}
                                    aria-hidden="true"
                                  />
                                  <span
                                    className="text-[11px] font-semibold truncate"
                                    style={{ color: ANALYTICAL_DOT_COLOR[tierTone] || 'var(--pi-text-secondary)' }}
                                    title={tierMeta.label}
                                  >
                                    {tierMeta.label}
                                  </span>
                                </div>
                                <span
                                  className="text-[10px] font-mono text-[var(--pi-text-muted)] truncate"
                                  title={proofTooltip}
                                >
                                  {supportCompactLine}
                                </span>
                              </div>

                              <div className="min-w-0 flex items-center gap-1">
                                <span
                                  className="text-[11px] font-semibold truncate"
                                  style={{ color: SERIES_TEXT_COLOR[seriesState] || 'var(--pi-text-muted)' }}
                                  title={seriesMeta.label}
                                >
                                  {seriesMeta.label}
                                </span>
                                {hasRelay && (
                                  <span
                                    className="text-[9.5px] font-mono text-[var(--pi-text-muted)] shrink-0"
                                    title="Relais DATASET_TEAMS_AGG_L5 disponible"
                                  >
                                    · L5
                                  </span>
                                )}
                                {!hasRelay && evSum.hasSeriesProof && (
                                  <span
                                    className="text-[9.5px] font-mono text-[var(--pi-text-muted)] shrink-0"
                                    title="Preuve Series exacte (series_proof) disponible"
                                  >
                                    · Preuve
                                  </span>
                                )}
                              </div>

                              <div className="min-w-0 flex flex-col gap-0.5">
                                <span
                                  className="text-[11px] font-semibold truncate"
                                  style={{ color: OPS_TEXT_COLOR[opsTone] || 'var(--pi-text-muted)' }}
                                  title={alignMeta.label}
                                >
                                  {alignMeta.label}
                                </span>
                                {(postInf.risk_admission?.verdict === 'ADMITTED_BY_RISK' ||
                                  postInf.risk_admission?.verdict === 'REFUSED_BY_RISK' ||
                                  postInf.ks_admission?.mode === 'OPERATIONAL' ||
                                  postInf.ks_admission?.mode === 'VALIDATION_ONLY' ||
                                  postInf.event_link_status === 'AMBIGUOUS') && (
                                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] truncate">
                                    {postInf.risk_admission?.verdict === 'ADMITTED_BY_RISK' && (
                                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold" title="ADMITTED_BY_RISK">
                                        RISK:OK
                                      </span>
                                    )}
                                    {postInf.risk_admission?.verdict === 'REFUSED_BY_RISK' && (
                                      <span className="text-rose-600 dark:text-rose-400 font-semibold" title="REFUSED_BY_RISK">
                                        RISK:REFUS
                                      </span>
                                    )}
                                    {postInf.ks_admission?.mode === 'OPERATIONAL' && (
                                      <span className="text-sky-600 dark:text-sky-400 font-semibold" title={`KS mode: OPERATIONAL · verdict: ${postInf.ks_admission?.verdict ?? 'null'}`}>
                                        KS:OP
                                      </span>
                                    )}
                                    {postInf.ks_admission?.mode === 'VALIDATION_ONLY' && (
                                      <span className="text-amber-600 dark:text-amber-400 font-semibold" title={`KS mode: VALIDATION_ONLY (confiné) · verdict: ${postInf.ks_admission?.verdict ?? 'null'}`}>
                                        KS:VAL
                                      </span>
                                    )}
                                    {postInf.event_link_status === 'AMBIGUOUS' && (
                                      <span className="text-rose-600 dark:text-rose-400 font-semibold">AMBIGU</span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="flex justify-end text-[var(--pi-text-muted)]">
                                <ChevronRight size={13} />
                              </div>
                            </button>

                            {/* Ligne Mobile compacte (< md) */}
                            <button
                              type="button"
                              data-prediction-key={item.prediction_key}
                              aria-current={isSelected ? 'true' : undefined}
                              onClick={() => onSelectPrediction(item)}
                              className={`md:hidden w-full text-left px-3 py-2.5 flex flex-col gap-1.5 transition-colors ${
                                isSelected
                                  ? 'pi-row-selected'
                                  : isFocused
                                    ? 'border-l-2 border-l-[var(--pi-tab-active)]'
                                    : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {renderMarketIcon(item)}
                                  {hasEngineRankCol && rankEntry && (
                                    <span className="font-mono text-[10.5px] font-bold text-[var(--pi-text-primary)] shrink-0">
                                      R{rankEntry.rank}
                                    </span>
                                  )}
                                  <span className="text-xs font-bold text-[var(--pi-text-primary)] truncate">
                                    {formatReadableMarketLabel(item.market)}
                                  </span>
                                  <span className="font-mono text-[11px] text-[var(--pi-text-secondary)] shrink-0">
                                    {item.direction}{item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--pi-text-primary)]">
                                    {plainProbText}
                                  </span>
                                  <ChevronRight size={14} className="text-[var(--pi-text-muted)]" />
                                </div>
                              </div>

                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10.5px]">
                                <span
                                  className="font-semibold"
                                  style={{ color: ANALYTICAL_DOT_COLOR[tierTone] || 'var(--pi-text-secondary)' }}
                                >
                                  {tierMeta.label}
                                </span>
                                <span
                                  className="font-mono text-[var(--pi-text-muted)]"
                                  title={proofTooltip}
                                >
                                  {supportCompactLine}
                                </span>
                                {hasH2hDominanceCol && (
                                  <H2hDominanceCell
                                    probability={h2hHomeProb}
                                    sectionKind={section.kind}
                                    entityOrSide={item.entity_or_side}
                                    homeTeam={matchGroup.homeTeam}
                                    awayTeam={matchGroup.awayTeam}
                                  />
                                )}
                                <span
                                  className="font-semibold"
                                  style={{ color: SERIES_TEXT_COLOR[seriesState] || 'var(--pi-text-muted)' }}
                                >
                                  {seriesMeta.label}{hasRelay ? ' · L5' : ''}
                                </span>
                                <span
                                  className="font-semibold"
                                  style={{ color: OPS_TEXT_COLOR[opsTone] || 'var(--pi-text-muted)' }}
                                >
                                  {alignMeta.label}
                                </span>
                                {postInf.risk_admission?.verdict === 'ADMITTED_BY_RISK' && (
                                  <span
                                    className="px-1.5 py-0.2 rounded bg-emerald-500/10 border border-emerald-500/25 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300"
                                    title="ADMITTED_BY_RISK"
                                  >
                                    RISK:OK
                                  </span>
                                )}
                                {postInf.risk_admission?.verdict === 'REFUSED_BY_RISK' && (
                                  <span
                                    className="px-1.5 py-0.2 rounded bg-rose-500/10 border border-rose-500/25 font-mono text-[9px] font-bold text-rose-700 dark:text-rose-300"
                                    title="REFUSED_BY_RISK"
                                  >
                                    RISK:REFUS
                                  </span>
                                )}
                                {postInf.ks_admission?.mode === 'OPERATIONAL' && (
                                  <span
                                    className="px-1.5 py-0.2 rounded bg-sky-500/12 border border-sky-500/30 font-mono text-[9px] font-bold text-sky-700 dark:text-sky-300"
                                    title={`KS mode: OPERATIONAL · verdict: ${postInf.ks_admission?.verdict ?? 'null'}`}
                                  >
                                    KS:OP
                                  </span>
                                )}
                                {postInf.ks_admission?.mode === 'VALIDATION_ONLY' && (
                                  <span
                                    className="px-1.5 py-0.2 rounded bg-amber-500/12 border border-amber-500/30 font-mono text-[9px] font-bold text-amber-700 dark:text-amber-300"
                                    title={`KS mode: VALIDATION_ONLY (confiné) · verdict: ${postInf.ks_admission?.verdict ?? 'null'}`}
                                  >
                                    KS:VAL
                                  </span>
                                )}
                                {postInf.event_link_status === 'AMBIGUOUS' && (
                                  <span className="px-1.5 py-0.2 rounded bg-rose-500/12 border border-rose-500/30 font-mono text-[9px] font-bold text-rose-700 dark:text-rose-300">
                                    AMBIGU
                                  </span>
                                )}
                              </div>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      {/* Pagination progressive */}
      {visibleLimit < totalFilteredCount && (
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <PiSecondaryButton onClick={onShowMore} className="px-4 py-2 text-xs">
            Afficher +{Math.min(pageSize, totalFilteredCount - visibleLimit)} prédictions ({displayedItems.length}/{totalFilteredCount})
          </PiSecondaryButton>
          <PiSecondaryButton onClick={onShowAll} className="px-4 py-2 text-xs">
            Tout afficher ({totalFilteredCount})
          </PiSecondaryButton>
        </div>
      )}
    </div>
  );
}
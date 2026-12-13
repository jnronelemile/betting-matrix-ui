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
  getTierBadgeMeta,
  getSeriesBadgeMeta,
  getAlignmentSummaryMeta,
  groupPredictionsForComparison
} from '../../utils/predictionIntelligencePresentation';

const TEMPORAL_VARIANT = {
  UPCOMING: 'info',
  ESTIMATED_LIVE: 'success',
  PAST_KICKOFF: 'default',
  SCHEDULE_UNAVAILABLE: 'warning'
};

// Couleurs catégorielles neutres vis-à-vis de la fiabilité
const SECTION_THEME = {
  MATCH_TOTAL: {
    header: 'border-l-4 border-l-indigo-500 bg-indigo-500/[0.06] dark:bg-indigo-500/[0.08]',
    badge: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
    title: 'text-indigo-950 dark:text-indigo-100'
  },
  H2H_STATS: {
    header: 'border-l-4 border-l-violet-500 bg-violet-500/[0.06] dark:bg-violet-500/[0.08]',
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/30',
    title: 'text-violet-950 dark:text-violet-100'
  },
  TEAM_STATS_HOME: {
    header: 'border-l-4 border-l-cyan-500 bg-cyan-500/[0.06] dark:bg-cyan-500/[0.08]',
    badge: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/30',
    title: 'text-cyan-950 dark:text-cyan-100'
  },
  TEAM_STATS_AWAY: {
    header: 'border-l-4 border-l-teal-500 bg-teal-500/[0.06] dark:bg-teal-500/[0.08]',
    badge: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30',
    title: 'text-teal-950 dark:text-teal-100'
  },
  CLASSIC: {
    header: 'border-l-4 border-l-slate-400 bg-slate-100/80 dark:bg-slate-800/60',
    badge: 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
    title: 'text-slate-800 dark:text-slate-200'
  }
};

function renderSectionIcon(kind) {
  switch (kind) {
    case 'MATCH_TOTAL':
      return <Layers size={13} className="text-indigo-500 shrink-0" />;
    case 'H2H_STATS':
      return <ArrowLeftRight size={13} className="text-violet-500 shrink-0" />;
    case 'TEAM_STATS_HOME':
      return <Users size={13} className="text-cyan-500 shrink-0" />;
    case 'TEAM_STATS_AWAY':
      return <Users size={13} className="text-teal-500 shrink-0" />;
    default:
      return <Trophy size={13} className="text-slate-400 shrink-0" />;
  }
}

function renderMarketIcon(item) {
  const family = item._statFamily || '';
  if (family === 'CORNERS') return <Flag size={13} className="text-slate-400 shrink-0" />;
  if (family === 'SHOTS') return <Crosshair size={13} className="text-slate-400 shrink-0" />;
  if (family === 'SOT') return <Target size={13} className="text-slate-400 shrink-0" />;
  if (family === 'THROWS') return <CornerUpRight size={13} className="text-slate-400 shrink-0" />;
  return <Trophy size={13} className="text-slate-400 shrink-0" />;
}

const COVERAGE_VARIANT = {
  COMPOSED: 'success',
  SEALED_NOT_COMPOSED: 'warning',
  PENDING_IN_SCOPE: 'info',
  OUTSIDE_SCOPE: 'default'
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
  matchOverlaysByMatchId = null
}) {
  const groupedMatches = useMemo(
    () => groupPredictionsForComparison(displayedItems),
    [displayedItems]
  );

  if (displayedItems.length === 0) {
    return (
      <div className="p-8 text-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
        Aucune prédiction ne correspond aux filtres actifs.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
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
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-sm overflow-hidden"
          >
            {/* En-tête unique du groupe match (zéro répétition sur les lignes) */}
            {!singleMatchSelected && (
              <div className="px-3.5 py-2.5 bg-slate-50/90 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 min-w-0 text-xs">
                  <LeagueLogo league={matchGroup.league} size="xs" className="shrink-0" />
                  <div className="flex items-center gap-1.5 min-w-0">
                    {matchGroup.homeTeam && (
                      <TeamLogo teamName={matchGroup.homeTeam} league={matchGroup.league} size="sm" className="shrink-0" />
                    )}
                    <span className="font-bold text-slate-900 dark:text-white truncate">
                      {matchGroup.homeTeam || matchGroup.matchup}
                    </span>
                    {matchGroup.awayTeam && (
                      <>
                        <span className="text-[10px] text-slate-400 shrink-0">vs</span>
                        <TeamLogo teamName={matchGroup.awayTeam} league={matchGroup.league} size="sm" className="shrink-0" />
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {matchGroup.awayTeam}
                        </span>
                      </>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-500 hidden sm:inline">
                    {getLeagueDisplayName(matchGroup.league)}
                  </span>
                  {(dateStr || timeStr) && (
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500">
                      <Clock size={11} />
                      {[dateStr, timeStr].filter(Boolean).join(' · ')}
                    </span>
                  )}
                  <Badge variant={TEMPORAL_VARIANT[temporal.code] || 'default'}>{temporal.label}</Badge>
                  {matchGroup.liveEligibilityReason === 'PAST_KICKOFF' && (
                    <Badge variant="default">RUN: PAST_KICKOFF</Badge>
                  )}
                  {matchOverlaysByMatchId?.[matchGroup.matchId]?.coverage_status && (
                    <Badge variant={COVERAGE_VARIANT[matchOverlaysByMatchId[matchGroup.matchId].coverage_status] || 'default'}>
                      Expert: {matchOverlaysByMatchId[matchGroup.matchId].coverage_status}
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onFocusMatch && (
                    <button
                      type="button"
                      onClick={() => onFocusMatch(matchGroup.matchId)}
                      className="text-[10.5px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Analyser le match
                    </button>
                  )}
                  <span className="text-[11px] font-mono text-slate-500">
                    {matchGroup.totalCount} affichée(s)
                  </span>
                </div>
              </div>
            )}

            {/* Sous-sections distinctes : MATCH TOTAL, H2H STATISTIQUES, TEAM STATS HOME/AWAY, CLASSIQUES */}
            <div className="flex flex-col divide-y-2 divide-slate-200 dark:divide-slate-800">
              {matchGroup.sections.map((section) => {
                const theme = SECTION_THEME[section.kind] || SECTION_THEME.CLASSIC;
                return (
                <div key={section.id} className="pt-0.5">
                  <div className={`px-3.5 py-2 border-b border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 ${theme.header}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      {renderSectionIcon(section.kind)}
                      {(section.kind === 'TEAM_STATS_HOME' || section.kind === 'TEAM_STATS_AWAY') && section.teamName && (
                        <TeamLogo teamName={section.teamName} league={matchGroup.league} size="sm" className="shrink-0" />
                      )}
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase tracking-widest border ${theme.badge}`}>
                        {section.badgeLabel || section.kind}
                      </span>
                      <span className={`text-[11px] font-extrabold uppercase tracking-wider truncate ${theme.title}`}>
                        {section.title}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                      {section.items.length} prédiction(s)
                    </span>
                  </div>

                  {/* En-tête colonnes desktop (1 seule fois par section) */}
                  <div className="hidden md:grid md:grid-cols-[minmax(170px,1.5fr)_minmax(100px,0.9fr)_minmax(105px,0.9fr)_minmax(150px,1.25fr)_minmax(95px,0.8fr)_minmax(145px,1.1fr)_28px] gap-2 px-3.5 py-1.5 border-b border-slate-200/60 dark:border-slate-800/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <div>Marché / Cible</div>
                    <div>Dir. &amp; Ligne</div>
                    <div className="text-right pr-2">Prob. native</div>
                    <div>Soutien (non calibré)</div>
                    <div>Series</div>
                    <div>Post-Inférence / Ops</div>
                    <div />
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
                    {section.items.map((item) => {
                      const prob = formatNativeProbability(item.probability);
                      const probPctNum =
                        typeof item.probability === 'number' && Number.isFinite(item.probability)
                          ? Math.max(0, Math.min(100, item.probability * 100))
                          : 0;
                      const tier = item.epistemic_breakdown?.analytical_support_profile?.qualitative_tier || 'INSUFFICIENT_EVIDENCE';
                      const tierMeta = getTierBadgeMeta(tier);
                      const seriesMeta = getSeriesBadgeMeta(item.series_evidence?.signal_state);
                      const postInf = item.post_inference_confrontation || {};
                      const alignMeta = getAlignmentSummaryMeta(
                        postInf.alignment_category,
                        postInf.in_validated_pool,
                        postInf.in_choix_finaux
                      );
                      const supCount = item.supporting_mechanisms?.length || 0;
                      const fragCount = item.fragilities_and_contradictions?.length || 0;
                      const isSelected = selectedPredictionKey === item.prediction_key;
                      const isFocused = focusedPredictionKey === item.prediction_key;
                      const hasRelay = Boolean(item.series_evidence?.fe_relay);

                      return (
                        <div key={item.prediction_key}>
                          {/* Ligne Desktop */}
                          <button
                            type="button"
                            onClick={() => onSelectPrediction(item)}
                            className={`hidden md:grid w-full text-left md:grid-cols-[minmax(170px,1.5fr)_minmax(100px,0.9fr)_minmax(105px,0.9fr)_minmax(150px,1.25fr)_minmax(95px,0.8fr)_minmax(145px,1.1fr)_28px] items-center gap-2 px-3.5 py-2 text-xs transition-colors ${
                              isSelected
                                ? 'bg-emerald-500/10 ring-1 ring-inset ring-emerald-500/40'
                                : isFocused
                                  ? 'bg-emerald-500/5 border-l-2 border-l-emerald-500'
                                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200 truncate">
                                {renderMarketIcon(item)}
                                <span className="truncate">{formatReadableMarketLabel(item.market)}</span>
                              </div>
                              <div className="flex items-center gap-1 text-[10px] text-slate-500 truncate mt-0.5">
                                {section.kind === 'H2H_STATS' && item.team_name && (item.entity_or_side === 'HOME' || item.entity_or_side === 'AWAY') && (
                                  <TeamLogo teamName={item.team_name} league={item._league} size="xs" className="shrink-0" />
                                )}
                                <span className="truncate">
                                  {item.team_name ? `${item.team_name} · ` : ''}{item.entity_or_side}
                                  {isFocused ? ' · Ciblée synthèse' : ''}
                                </span>
                              </div>
                            </div>

                            <div className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300 truncate">
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                {item.direction}{item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                              </span>
                            </div>

                            {/* Probabilité native : couleur neutre stricte + jauge neutre */}
                            <div className="flex flex-col items-end pr-2" title={`Probabilité native exacte : ${prob.rawText}`}>
                              <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                                {prob.percentText}
                              </span>
                              <div className="w-14 h-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-0.5">
                                <div className="h-full bg-slate-400 dark:bg-slate-500" style={{ width: `${probPctNum}%` }} />
                              </div>
                            </div>

                            {/* Soutien qualitatif en couleur sémantique + compteurs descriptifs neutres */}
                            <div className="flex flex-col items-start gap-0.5 min-w-0">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${tierMeta.className}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${tierMeta.dotClass}`} />
                                <span className="truncate">{tierMeta.label}</span>
                              </span>
                              <span className="text-[10px] font-mono text-slate-500">
                                {supCount} sout. · {fragCount} frag.
                              </span>
                            </div>

                            <div className="flex items-center gap-1">
                              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${seriesMeta.className}`}>
                                {seriesMeta.label}
                              </span>
                              {hasRelay && (
                                <span className="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[9px] font-mono text-slate-600 dark:text-slate-300" title="Relais DATASET_TEAMS_AGG_L5 disponible">
                                  L5
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1 min-w-0">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border truncate ${alignMeta.className}`}>
                                {alignMeta.label}
                              </span>
                              {postInf.risk_admission?.verdict === 'ADMITTED_BY_RISK' && (
                                <span
                                  className="px-1.5 py-0.2 rounded bg-emerald-500/10 border border-emerald-500/25 font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-300"
                                  title="ADMITTED_BY_RISK (distinct de l'autorisation opérationnelle globale)"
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

                            <div className="flex justify-end text-slate-400">
                              <ChevronRight size={14} />
                            </div>
                          </button>

                          {/* Ligne Mobile compacte (< md) */}
                          <button
                            type="button"
                            onClick={() => onSelectPrediction(item)}
                            className={`md:hidden w-full text-left px-3 py-2.5 flex flex-col gap-1.5 transition-colors ${
                              isSelected
                                ? 'bg-emerald-500/10'
                                : isFocused
                                  ? 'bg-emerald-500/5 border-l-2 border-l-emerald-500'
                                  : 'active:bg-slate-100 dark:active:bg-slate-800'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                {renderMarketIcon(item)}
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {formatReadableMarketLabel(item.market)}
                                </span>
                                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
                                  {item.direction}{item.line !== null && item.line !== undefined ? ` ${item.line}` : ''}
                                </span>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="font-mono tabular-nums font-bold text-sm text-slate-900 dark:text-slate-100">
                                  {prob.percentText}
                                </span>
                                <ChevronRight size={14} className="text-slate-400" />
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold border ${tierMeta.className}`}>
                                {tierMeta.label}
                              </span>
                              <span className="font-mono text-slate-500">
                                {supCount} sout. · {fragCount} frag.
                              </span>
                              <span className={`px-1.5 py-0.5 rounded-full font-semibold border ${seriesMeta.className}`}>
                                {seriesMeta.label}{hasRelay ? ' · L5' : ''}
                              </span>
                              <span className={`px-2 py-0.5 rounded-full font-bold border ${alignMeta.className}`}>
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
          <button
            type="button"
            onClick={onShowMore}
            className="px-4 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shadow-sm"
          >
            Afficher +{Math.min(pageSize, totalFilteredCount - visibleLimit)} prédictions ({displayedItems.length}/{totalFilteredCount})
          </button>
          <button
            type="button"
            onClick={onShowAll}
            className="px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
          >
            Tout afficher ({totalFilteredCount})
          </button>
        </div>
      )}
    </div>
  );
}

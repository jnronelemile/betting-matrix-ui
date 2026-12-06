import React, { useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Users,
  ShieldAlert,
  Goal,
  Clock,
  Zap,
  CheckCircle2,
  BatteryCharging,
  Activity,
  Scale,
  ChevronDown,
  ChevronUp,
  Target,
  Shield,
  Info,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';
import { Badge } from '../ui/Badge';
import { TeamLogo } from '../../utils/teamLogos';
import { groupH2hStreaks } from '../../utils/seriesH2hAttribution';
import {
  INITIAL_TEAM_TRENDS_VISIBLE_COUNT,
  TEAM_TREND_FAMILIES,
  TEAM_TREND_SCOPES,
  sliceAndGroupTeamStreaks,
  partitionCommonTeamStreaks,
  groupH2hItemsByFamily
} from '../../utils/seriesTeamTrendsGrouping';

const TREND_FAMILY_CONFIG = {
  CORNERS: {
    label: 'Corners',
    color: 'text-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/30'
  },
  SHOTS: {
    label: 'Tirs totaux',
    color: 'text-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/30'
  },
  SOT: {
    label: 'Tirs cadrés',
    color: 'text-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
  },
  THROWS: {
    label: 'Touches',
    color: 'text-purple-500',
    badge: 'bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/30'
  }
};

const TREND_SCOPE_LABELS = {
  TEAM: 'Équipe',
  OPPONENT: 'Adversaire',
  MATCH: 'Match complet'
};

const INITIAL_VISIBLE_COUNT = INITIAL_TEAM_TRENDS_VISIBLE_COUNT;

export default function TabSeries({ stats, match, loading, onNavigateTab }) {
  const [distMode, setDistMode] = useState('season'); // 'season', 'venue', 'recent_form'
  const [liveScope, setLiveScope] = useState('season'); // 'season' or 'venue'
  const [gameStateScope, setGameStateScope] = useState('season'); // 'season' or 'venue'

  // Independent expansion state for home and away streaks + optional common grouping (WEB-012)
  const [isHomeExpanded, setIsHomeExpanded] = useState(false);
  const [isAwayExpanded, setIsAwayExpanded] = useState(false);
  const [groupCommonTrends, setGroupCommonTrends] = useState(false);

  // Accordion state for complementary sections
  const [isLateGameOpen, setIsLateGameOpen] = useState(false);
  const [isGameStateOpen, setIsGameStateOpen] = useState(false);

  // Descriptive trends state (TKT-001 - Lot B)
  const [trendContext, setTrendContext] = useState('overall'); // 'overall', 'venue', 'h2h'
  const [trendFamily, setTrendFamily] = useState('ALL'); // 'ALL', 'CORNERS', 'SHOTS', 'SOT', 'THROWS'
  const [trendScope, setTrendScope] = useState('ALL'); // 'ALL', 'TEAM', 'OPPONENT', 'MATCH'
  const [trendOnlyAvailable, setTrendOnlyAvailable] = useState(true);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center p-10 text-slate-400 dark:text-slate-500 bg-white/50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
        <div className="w-7 h-7 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mb-3"></div>
        <p className="text-xs font-mono uppercase tracking-widest">Recherche des séries statistiques v10.0...</p>
      </div>
    );
  }

  if (!stats || !stats.streaks || !stats.goal_distribution) {
    return (
      <div className="flex flex-col items-center justify-center p-10 text-slate-400 dark:text-slate-500 bg-white/50 dark:bg-slate-900/50 rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
        <TrendingUp size={40} className="mb-3 opacity-20" />
        <p className="text-xs font-mono uppercase tracking-widest">Séries statistiques non disponibles pour ce match</p>
      </div>
    );
  }

  const { streaks, goal_distribution, metadata, fatigue_profile, live_indices, game_state_distribution, descriptive_trends } = stats;
  const matchupParts = (match?.Matchup || '').split(' vs ');
  const metaFixtureParts = (metadata?.fixture || '').split(' vs ');
  const rawHome = matchupParts[0]?.trim() || metaFixtureParts[0]?.trim() || '';
  const rawAway = matchupParts[1]?.trim() || metaFixtureParts[1]?.trim() || '';
  const homeTeam = match?.displayHome || match?.shortHome || rawHome || 'Home';
  const awayTeam = match?.displayAway || match?.shortAway || rawAway || 'Away';

  // Descriptive Trends calculations (TKT-001 - Lot B)
  const trendContexts = descriptive_trends?.contexts || {};
  const currentContextTrends = Array.isArray(trendContexts[trendContext]) ? trendContexts[trendContext] : [];

  const availableCountsByContext = {
    overall: (trendContexts.overall || []).filter(t => t.status === 'AVAILABLE').length,
    venue: (trendContexts.venue || []).filter(t => t.status === 'AVAILABLE').length,
    h2h: (trendContexts.h2h || []).filter(t => t.status === 'AVAILABLE').length
  };

  const filteredDescriptiveTrends = currentContextTrends.filter(item => {
    if (!item || typeof item !== 'object') return false;
    if (trendOnlyAvailable && item.status !== 'AVAILABLE') return false;
    if (trendFamily !== 'ALL' && item.family !== trendFamily) return false;
    if (trendScope !== 'ALL' && item.stat_scope !== trendScope) return false;
    return true;
  });

  const timeSlots = ["0-15'", "15-30'", "30-45'", "45-60'", "60-75'", "75-90'"];

  // Goal distribution source resolution
  const rawDist = goal_distribution || {};
  const hasSeason = !!rawDist.season;
  const hasVenue = !!rawDist.venue;
  const hasRecentForm = !!(rawDist.recent_form && Array.isArray(rawDist.recent_form.home_scored));

  let dist = {};
  if (distMode === 'recent_form' && hasRecentForm) {
    dist = rawDist.recent_form;
  } else if (distMode === 'venue' && hasVenue) {
    dist = rawDist.venue;
  } else if (rawDist.season) {
    dist = rawDist.season;
  } else {
    dist = rawDist;
  }

  const homeScoredArr = dist.home_scored || [0,0,0,0,0,0];
  const awayConcededArr = dist.away_conceded || [0,0,0,0,0,0];
  const awayScoredArr = dist.away_scored || [0,0,0,0,0,0];
  const homeConcededArr = dist.home_conceded || [0,0,0,0,0,0];

  const homeAttackScore = homeScoredArr.map((val, i) => val + (awayConcededArr[i] || 0));
  const maxHomeAttackIdx = homeAttackScore.indexOf(Math.max(...homeAttackScore));

  const awayAttackScore = awayScoredArr.map((val, i) => val + (homeConcededArr[i] || 0));
  const maxAwayAttackIdx = awayAttackScore.indexOf(Math.max(...awayAttackScore));

  // Dynamic max for scaling
  const allGoalValues = [...homeScoredArr, ...homeConcededArr, ...awayScoredArr, ...awayConcededArr];
  const maxGoalVal = Math.max(...allGoalValues, 5);

  const homeStreaks = streaks.team_streaks?.home || [];
  const awayStreaks = streaks.team_streaks?.away || [];
  const h2hStreaks = streaks.h2h_streaks || [];
  const h2hGrouped = groupH2hStreaks(h2hStreaks, stats, match);
  const leagueHint = match?.League || match?.league || metadata?.competition || null;

  const commonPartition = partitionCommonTeamStreaks(homeStreaks, awayStreaks);
  const isCommonActive = groupCommonTrends && commonPartition.counts.commonPairs > 0;
  const activeHomeStreaks = isCommonActive ? commonPartition.specificHome : homeStreaks;
  const activeAwayStreaks = isCommonActive ? commonPartition.specificAway : awayStreaks;

  const homeGroupedTrends = sliceAndGroupTeamStreaks(activeHomeStreaks, {
    expanded: isHomeExpanded,
    initialCount: INITIAL_VISIBLE_COUNT
  });
  const awayGroupedTrends = sliceAndGroupTeamStreaks(activeAwayStreaks, {
    expanded: isAwayExpanded,
    initialCount: INITIAL_VISIBLE_COUNT
  });

  const getFamilyVisual = (familyKey) => {
    switch (familyKey) {
      case TEAM_TREND_FAMILIES.RESULTS_GOALS:
        return {
          icon: <Goal size={13} className="text-emerald-600 dark:text-emerald-400 shrink-0" />,
          titleClass: 'text-emerald-700 dark:text-emerald-400'
        };
      case TEAM_TREND_FAMILIES.SHOTS:
        return {
          icon: <Target size={13} className="text-indigo-600 dark:text-indigo-400 shrink-0" />,
          titleClass: 'text-indigo-700 dark:text-indigo-400'
        };
      case TEAM_TREND_FAMILIES.CORNERS:
        return {
          icon: <Zap size={13} className="text-sky-600 dark:text-sky-400 shrink-0" />,
          titleClass: 'text-sky-700 dark:text-sky-400'
        };
      case TEAM_TREND_FAMILIES.DISCIPLINE:
        return {
          icon: <ShieldAlert size={13} className="text-amber-600 dark:text-amber-400 shrink-0" />,
          titleClass: 'text-amber-700 dark:text-amber-400'
        };
      case TEAM_TREND_FAMILIES.THROWS_OFFSIDES:
        return {
          icon: <Activity size={13} className="text-purple-600 dark:text-purple-400 shrink-0" />,
          titleClass: 'text-purple-700 dark:text-purple-400'
        };
      case TEAM_TREND_FAMILIES.GOALKEEPERS:
        return {
          icon: <Shield size={13} className="text-teal-600 dark:text-teal-400 shrink-0" />,
          titleClass: 'text-teal-700 dark:text-teal-400'
        };
      default:
        return {
          icon: <TrendingUp size={13} className="text-slate-600 dark:text-slate-300 shrink-0" />,
          titleClass: 'text-slate-700 dark:text-slate-300'
        };
    }
  };

  const renderFamilyHeader = (family) => {
    const visual = getFamilyVisual(family.key);
    return (
      <div className="flex items-center gap-1.5 px-0.5">
        {visual.icon}
        <span className={`text-xs font-semibold tracking-tight shrink-0 ${visual.titleClass}`}>
          {family.label}
        </span>
        <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
          {family.items.length}
        </span>
        <div className="h-px flex-1 bg-slate-200/60 dark:bg-slate-800/70" />
      </div>
    );
  };

  const getScopeTextClass = (scope, isHomeSide) => {
    if (scope === TEAM_TREND_SCOPES.OPPONENT) {
      return 'text-amber-700 dark:text-amber-300';
    }
    if (scope === TEAM_TREND_SCOPES.MATCH) {
      return 'text-indigo-700 dark:text-indigo-300';
    }
    if (scope === TEAM_TREND_SCOPES.UNKNOWN) {
      return 'text-slate-600 dark:text-slate-300';
    }
    return isHomeSide
      ? 'text-emerald-700 dark:text-emerald-300'
      : 'text-blue-700 dark:text-blue-300';
  };

  const renderTeamTrendCell = (item, idx, isHomeSide) => {
    const scopeTitle = item.scope === TEAM_TREND_SCOPES.OPPONENT
      ? `Adversaires historiques de cette équipe — ${item.raw}`
      : item.raw;

    return (
      <div
        key={`${item.nativeIndex}-${idx}`}
        data-testid="team-trend-cell"
        data-scope={item.scope}
        data-family={item.family}
        title={scopeTitle}
        className="flex items-center justify-between gap-1.5 min-h-[24px] py-0.5 px-2 rounded-md bg-slate-100/75 dark:bg-slate-800/45 hover:bg-slate-100 dark:hover:bg-slate-800/75 transition-colors"
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span
            className={`text-[10px] font-mono font-semibold uppercase tracking-wide shrink-0 leading-none ${getScopeTextClass(item.scope, isHomeSide)}`}
          >
            {item.scopeBadge}
          </span>
          <span className="text-[12.5px] font-medium text-slate-900 dark:text-slate-100 tracking-tight leading-[16px] break-words">
            {item.displayLabel}
          </span>
        </div>
        <span
          className={`text-xs font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded shrink-0 leading-none ${
            isHomeSide
              ? 'text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 dark:bg-emerald-500/20'
              : 'text-blue-800 dark:text-blue-200 bg-blue-500/15 dark:bg-blue-500/20'
          }`}
        >
          {item.value || '--'}
        </span>
      </div>
    );
  };

  const renderCommonTrendCell = (item, idx) => {
    const scopeTitle = item.scope === TEAM_TREND_SCOPES.OPPONENT
      ? `Adversaires historiques de chaque équipe — ${item.homeItem.raw} / ${item.awayItem.raw}`
      : `${item.homeItem.raw} | ${item.awayItem.raw}`;

    return (
      <div
        key={`${item.matchKey}-${idx}`}
        data-testid="common-trend-cell"
        data-scope={item.scope}
        data-family={item.family}
        data-kind={item.seriesKind}
        title={scopeTitle}
        className="flex items-center justify-between gap-2 min-h-[24px] py-0.5 px-2 rounded-md bg-slate-100/75 dark:bg-slate-800/45 hover:bg-slate-100 dark:hover:bg-slate-800/75 transition-colors"
      >
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <span
            className={`text-[10px] font-mono font-semibold uppercase tracking-wide shrink-0 leading-none ${getScopeTextClass(item.scope, true)}`}
          >
            {item.scopeBadge}
          </span>
          <span className="text-[12.5px] font-medium text-slate-900 dark:text-slate-100 tracking-tight leading-[16px] break-words">
            {item.displayLabel}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span
            title={`${homeTeam} (Domicile) — ${item.homeItem.raw}`}
            className="flex items-baseline gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 leading-none"
          >
            <span className="text-[10px] font-sans font-semibold opacity-80">Dom</span>
            <span className="text-xs font-mono font-semibold tabular-nums">{item.homeItem.value}</span>
          </span>
          <span
            title={`${awayTeam} (Extérieur) — ${item.awayItem.raw}`}
            className="flex items-baseline gap-1 px-1.5 py-0.5 rounded bg-blue-500/15 dark:bg-blue-500/20 text-blue-800 dark:text-blue-200 leading-none"
          >
            <span className="text-[10px] font-sans font-semibold opacity-80">Ext</span>
            <span className="text-xs font-mono font-semibold tabular-nums">{item.awayItem.value}</span>
          </span>
        </div>
      </div>
    );
  };

  const renderH2hCell = (
    item,
    keyPrefix,
    idx,
    valueClass,
    surfaceClass = 'bg-white/95 dark:bg-slate-900/80'
  ) => (
    <div
      key={`${keyPrefix}-${idx}`}
      data-testid="h2h-trend-cell"
      title={item.raw}
      className={`${surfaceClass} min-h-[26px] px-2 py-1 rounded-md flex items-center justify-between gap-1.5`}
    >
      <div className="flex items-center gap-1.5 min-w-0 flex-1">
        <span className="text-[12.5px] font-medium text-slate-900 dark:text-slate-100 break-words leading-[16px]">
          {item.displayLabel}
        </span>
      </div>
      <span className={`text-xs font-mono font-semibold tabular-nums px-1.5 py-0.5 rounded shrink-0 leading-none ${valueClass}`}>
        {item.value || '--'}
      </span>
    </div>
  );

  const renderGoalBarGroup = (scoredArr, fullConcededArr, maxIdx, label) => {
    if (!scoredArr || !Array.isArray(scoredArr)) return null;

    return (
      <div className="flex flex-col flex-1 min-w-0">
        <div className="flex items-center justify-center mb-1.5">
          <span className="text-[8px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest">{label}</span>
        </div>
        <div className="flex items-end gap-1.5 h-20 relative">
          {scoredArr.map((val, localIdx) => {
            const globalIdx = label === "1st Half" ? localIdx : localIdx + 3;
            const con = fullConcededArr && fullConcededArr[globalIdx] !== undefined ? fullConcededArr[globalIdx] : 0;
            const isPriority = globalIdx === maxIdx && maxIdx !== -1;

            return (
              <div key={globalIdx} className="flex-1 flex flex-col justify-end gap-0.5 h-full group relative">
                <div className="flex justify-center items-center gap-0.5 mb-0.5 leading-none">
                  <span className={`text-[8px] font-mono font-bold ${val > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-300 dark:text-slate-700'}`}>{val}</span>
                  <span className="text-[7px] text-slate-300 dark:text-slate-600">/</span>
                  <span className={`text-[8px] font-mono font-bold ${con > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-300 dark:text-slate-700'}`}>{con}</span>
                </div>

                <div className="flex items-end gap-0.5 h-full max-h-[75%]">
                  <div
                    className={`flex-1 bg-emerald-500/40 rounded-t-xs transition-all group-hover:bg-emerald-500/70 ${isPriority ? 'ring-1 ring-emerald-500 bg-emerald-500/60' : ''}`}
                    style={{ height: `${Math.max((val / maxGoalVal) * 100, 6)}%` }}
                  />
                  <div
                    className={`flex-1 bg-rose-500/40 rounded-t-xs transition-all group-hover:bg-rose-500/70 ${isPriority ? 'ring-1 ring-rose-500 bg-rose-500/60' : ''}`}
                    style={{ height: `${Math.max((con / maxGoalVal) * 100, 6)}%` }}
                  />
                </div>

                <span className={`text-[8px] font-mono text-center mt-1 leading-none ${isPriority ? 'text-emerald-600 dark:text-emerald-400 font-bold underline underline-offset-2' : 'text-slate-400 dark:text-slate-500'}`}>
                  {timeSlots[globalIdx] || '--'}
                </span>

                <div className="absolute -top-7 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 text-white text-[8px] font-mono px-2 py-0.5 rounded shadow-lg z-20 whitespace-nowrap pointer-events-none border border-slate-700">
                  <span className="text-emerald-400">S:{val}</span> <span className="mx-1 opacity-30">|</span> <span className="text-rose-400">C:{con}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-4 animate-in fade-in duration-300">

      {/* 1. Team Trends (+ Optional Common Trends Grouping WEB-012) */}
      <div data-testid="team-trends-section" className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 px-0.5">
          <div className="text-[11px] font-sans leading-tight text-slate-600 dark:text-slate-300">
            TM : équipe · OPP : adversaires historiques · MATCH : total
          </div>
          <button
            type="button"
            data-testid="toggle-common-trends"
            aria-pressed={groupCommonTrends}
            onClick={() => setGroupCommonTrends(prev => !prev)}
            className={`flex items-center gap-1.5 self-start sm:self-auto px-2 py-0.5 rounded-md border text-[11px] font-sans font-medium transition-colors shrink-0 ${
              groupCommonTrends
                ? 'bg-indigo-500/15 dark:bg-indigo-500/20 text-indigo-800 dark:text-indigo-200 border-indigo-500/35'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
            }`}
          >
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${groupCommonTrends ? 'bg-indigo-500' : 'bg-slate-400 dark:bg-slate-500'}`} />
            <span>Regrouper les séries communes</span>
            <span className="text-[10px] font-mono font-semibold tabular-nums text-slate-600 dark:text-slate-300">
              ({commonPartition.counts.commonPairs})
            </span>
          </button>
        </div>

        {isCommonActive && (
          <div
            data-testid="common-trends-section"
            className="bg-white dark:bg-slate-900 rounded-xl p-2.5 sm:p-3 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden flex flex-col"
          >
            <div className="absolute top-0 left-0 w-1 h-full bg-indigo-500"></div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 mb-2 pl-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex flex-col min-w-0">
                  <span className="text-[9px] font-bold uppercase tracking-widest leading-none mb-0.5 text-indigo-600 dark:text-indigo-400">
                    Common Trends
                  </span>
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-sm truncate">
                    Séries communes ({commonPartition.counts.commonPairs})
                  </h3>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-sans text-slate-700 dark:text-slate-200 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <TeamLogo
                    teamName={rawHome || homeTeam}
                    league={leagueHint}
                    size="sm"
                    alt={homeTeam}
                  />
                  <span className="font-medium truncate max-w-[110px]" title={homeTeam}>{homeTeam}</span>
                  <span className="text-[10px] font-mono font-semibold text-emerald-700 dark:text-emerald-300">(Dom)</span>
                </div>
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <div className="flex items-center gap-1.5 min-w-0">
                  <TeamLogo
                    teamName={rawAway || awayTeam}
                    league={leagueHint}
                    size="sm"
                    alt={awayTeam}
                  />
                  <span className="font-medium truncate max-w-[110px]" title={awayTeam}>{awayTeam}</span>
                  <span className="text-[10px] font-mono font-semibold text-blue-700 dark:text-blue-300">(Ext)</span>
                </div>
              </div>
            </div>

            <div data-testid="common-trends-families" className="flex flex-col gap-1.5 pl-1.5">
              {commonPartition.commonFamilies.map(family => (
                <div
                  key={`common-${family.key}`}
                  data-testid="common-trends-family"
                  data-family={family.key}
                  className="flex flex-col gap-0.5"
                >
                  {renderFamilyHeader(family)}
                  <div className={family.items.length > 1 ? 'grid grid-cols-1 lg:grid-cols-2 gap-x-2 gap-y-1' : 'grid grid-cols-1 gap-y-1'}>
                    {family.items.map((item, idx) => renderCommonTrendCell(item, idx))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-start">
          {[
            {
              side: 'home',
              testId: 'team-trends-home',
              toggleTestId: 'team-trends-toggle-home',
              teamName: homeTeam,
              logoName: rawHome || homeTeam,
              badgeText: isCommonActive
                ? `HOME · ${commonPartition.counts.specificHome}/${homeStreaks.length}`
                : `HOME • ${homeStreaks.length}`,
              badgeTitle: isCommonActive
                ? `${commonPartition.counts.specificHome} séries spécifiques sur ${homeStreaks.length} au total`
                : undefined,
              badgeVariant: 'success',
              accentClass: 'bg-emerald-500',
              eyebrowClass: 'text-emerald-600 dark:text-emerald-400',
              toggleClass: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/10 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20 border-emerald-500/20 focus:ring-emerald-500',
              emptyText: isCommonActive && homeStreaks.length > 0
                ? 'Toutes les séries sont regroupées dans Common Trends'
                : 'Aucune série notable domicile',
              grouped: homeGroupedTrends,
              isExpanded: isHomeExpanded,
              onToggle: () => setIsHomeExpanded(prev => !prev),
              isHomeSide: true
            },
            {
              side: 'away',
              testId: 'team-trends-away',
              toggleTestId: 'team-trends-toggle-away',
              teamName: awayTeam,
              logoName: rawAway || awayTeam,
              badgeText: isCommonActive
                ? `AWAY · ${commonPartition.counts.specificAway}/${awayStreaks.length}`
                : `AWAY • ${awayStreaks.length}`,
              badgeTitle: isCommonActive
                ? `${commonPartition.counts.specificAway} séries spécifiques sur ${awayStreaks.length} au total`
                : undefined,
              badgeVariant: 'info',
              accentClass: 'bg-blue-500',
              eyebrowClass: 'text-blue-600 dark:text-blue-400',
              toggleClass: 'text-blue-600 dark:text-blue-400 bg-blue-500/5 hover:bg-blue-500/10 dark:bg-blue-500/10 dark:hover:bg-blue-500/20 border-blue-500/20 focus:ring-blue-500',
              emptyText: isCommonActive && awayStreaks.length > 0
                ? 'Toutes les séries sont regroupées dans Common Trends'
                : 'Aucune série notable extérieur',
              grouped: awayGroupedTrends,
              isExpanded: isAwayExpanded,
              onToggle: () => setIsAwayExpanded(prev => !prev),
              isHomeSide: false
            }
          ].map(panel => (
            <div
              key={panel.side}
              data-testid={panel.testId}
              className="bg-white dark:bg-slate-900 rounded-xl p-2.5 sm:p-3 border border-slate-200 dark:border-slate-800 shadow-xs relative overflow-hidden flex flex-col"
            >
              <div className={`absolute top-0 left-0 w-1 h-full ${panel.accentClass}`}></div>

              <div className="flex items-center justify-between gap-2 mb-1.5 pl-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <TeamLogo
                    teamName={panel.logoName}
                    league={leagueHint}
                    size="sm"
                    alt={panel.teamName}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className={`text-[9px] font-bold uppercase tracking-widest leading-none mb-0.5 ${panel.eyebrowClass}`}>
                      Team Trends
                    </span>
                    <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-sm truncate" title={panel.teamName}>
                      {panel.teamName}
                    </h3>
                  </div>
                </div>
                <Badge variant={panel.badgeVariant} className="font-mono text-[9px] px-2 py-0.5 shadow-2xs shrink-0" title={panel.badgeTitle}>
                  {panel.badgeText}
                </Badge>
              </div>

              {panel.grouped.families.length > 0 ? (
                <div data-testid="team-trends-families" className="flex flex-col gap-1.5 pl-1.5">
                  {panel.grouped.families.map(family => (
                    <div
                      key={family.key}
                      data-testid="team-trends-family"
                      data-family={family.key}
                      className="flex flex-col gap-0.5"
                    >
                      {renderFamilyHeader(family)}
                      <div className={family.items.length > 1 ? 'grid grid-cols-1 xl:grid-cols-2 gap-x-1.5 gap-y-1' : 'grid grid-cols-1 gap-y-1'}>
                        {family.items.map((item, idx) => renderTeamTrendCell(item, idx, panel.isHomeSide))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div data-testid="team-trends-families" className="py-4 text-center text-slate-400 text-xs italic pl-1.5">
                  {panel.emptyText}
                </div>
              )}

              {panel.grouped.totalCount > INITIAL_VISIBLE_COUNT && (
                <div className="mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-800/80 pl-1.5">
                  <button
                    type="button"
                    data-testid={panel.toggleTestId}
                    onClick={panel.onToggle}
                    className={`w-full py-1 px-2.5 rounded-lg text-xs font-sans font-semibold border flex items-center justify-center gap-1.5 transition-colors focus:outline-none focus:ring-1 ${panel.toggleClass}`}
                    aria-expanded={panel.isExpanded}
                  >
                    {panel.isExpanded ? (
                      <>
                        <span>Réduire aux {INITIAL_VISIBLE_COUNT} premières séries</span>
                        <ChevronUp size={14} />
                      </>
                    ) : (
                      <>
                        <span>Afficher les {panel.grouped.hiddenCount} autres séries (+{panel.grouped.hiddenCount})</span>
                        <ChevronDown size={14} />
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* 2. Head-to-Head History (3 Explicit Groups + Fail-Closed Indeterminate, Compact Rectangular Cards) */}
      <div data-testid="h2h-section" className="bg-white dark:bg-slate-900 rounded-xl p-3 sm:p-4 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-1 bg-indigo-500/10 rounded-lg text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shrink-0">
              <Users size={15} />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-xs sm:text-sm truncate">
              Head-to-Head History
            </h3>
          </div>
          <span
            data-testid="h2h-series-count"
            className="text-[11px] font-mono font-medium text-slate-600 dark:text-slate-300 shrink-0"
          >
            {h2hGrouped.totalSeriesCount} série{h2hGrouped.totalSeriesCount > 1 ? 's' : ''} H2H
          </span>
        </div>

        {h2hGrouped.totalSeriesCount > 0 ? (
          <div className="flex flex-col gap-2">
            {[
              {
                key: 'home',
                testId: 'h2h-group-home',
                title: homeTeam,
                badgeText: `DOM • ${h2hGrouped.home.length}`,
                items: h2hGrouped.home,
                borderClass: 'border-emerald-500/25 dark:border-emerald-500/20',
                headerBgClass: 'bg-emerald-500/5 dark:bg-emerald-500/10',
                badgeClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25',
                valueClass: 'text-emerald-800 dark:text-emerald-200 bg-emerald-500/15 dark:bg-emerald-500/20',
                iconEl: (
                  <TeamLogo
                    teamName={rawHome || homeTeam}
                    league={leagueHint}
                    size="sm"
                    alt={homeTeam}
                  />
                )
              },
              {
                key: 'away',
                testId: 'h2h-group-away',
                title: awayTeam,
                badgeText: `EXT • ${h2hGrouped.away.length}`,
                items: h2hGrouped.away,
                borderClass: 'border-blue-500/25 dark:border-blue-500/20',
                headerBgClass: 'bg-blue-500/5 dark:bg-blue-500/10',
                badgeClass: 'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25',
                valueClass: 'text-blue-800 dark:text-blue-200 bg-blue-500/15 dark:bg-blue-500/20',
                iconEl: (
                  <TeamLogo
                    teamName={rawAway || awayTeam}
                    league={leagueHint}
                    size="sm"
                    alt={awayTeam}
                  />
                )
              },
              {
                key: 'match',
                testId: 'h2h-group-match',
                title: 'Total du match',
                badgeText: `MATCH • ${h2hGrouped.match.length}`,
                items: h2hGrouped.match,
                borderClass: 'border-indigo-500/25 dark:border-indigo-500/20',
                headerBgClass: 'bg-indigo-500/5 dark:bg-indigo-500/10',
                badgeClass: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/25',
                valueClass: 'text-indigo-800 dark:text-indigo-200 bg-indigo-500/15 dark:bg-indigo-500/20',
                iconEl: <Scale size={14} className="text-indigo-500 shrink-0" />
              }
            ].map(group => {
              const h2hFamilies = group.items.length >= 8 ? groupH2hItemsByFamily(group.items) : [];
              const useFamilyClusters =
                group.items.length >= 8 &&
                h2hFamilies.length >= 2 &&
                group.items.length / h2hFamilies.length >= 2;

              return (
                <div
                  key={group.key}
                  data-testid={group.testId}
                  className={`rounded-xl border ${group.borderClass} bg-slate-50/50 dark:bg-slate-950/40 overflow-hidden`}
                >
                  <div className={`flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-slate-200/70 dark:border-slate-800/70 ${group.headerBgClass}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      {group.iconEl}
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate" title={group.title}>
                        {group.title}
                      </span>
                    </div>
                    <span className={`text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-px rounded border shrink-0 ${group.badgeClass}`}>
                      {group.badgeText}
                    </span>
                  </div>

                  {group.items.length > 0 ? (
                    useFamilyClusters ? (
                      <div className="p-2 flex flex-col gap-1.5">
                        {h2hFamilies.map(family => (
                          <div
                            key={`${group.key}-${family.key}`}
                            data-testid="h2h-family-cluster"
                            data-family={family.key}
                            className="flex flex-col gap-0.5"
                          >
                            {renderFamilyHeader(family)}
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                              {family.items.map((item, idx) => renderH2hCell(item, `${group.key}-${family.key}`, idx, group.valueClass))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                        {group.items.map((item, idx) => renderH2hCell(item, group.key, idx, group.valueClass))}
                      </div>
                    )
                  ) : (
                    <div className="px-2.5 py-1.5 text-[11px] text-slate-400 dark:text-slate-500 italic">
                      Aucune série H2H dédiée
                    </div>
                  )}
                </div>
              );
            })}

            {h2hGrouped.indeterminate.length > 0 && (
              <div
                data-testid="h2h-group-indeterminate"
                className="rounded-xl border border-amber-500/30 bg-amber-500/5 dark:bg-amber-500/10 overflow-hidden"
              >
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-amber-500/20">
                  <div className="flex items-center gap-2 min-w-0">
                    <AlertTriangle size={14} className="text-amber-500 shrink-0" />
                    <span className="text-xs font-bold text-amber-800 dark:text-amber-300 truncate">
                      Périmètre indéterminé
                    </span>
                  </div>
                  <span className="text-[9px] font-mono font-bold uppercase tracking-wider px-1.5 py-px rounded border bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 shrink-0">
                    INDÉTERMINÉ • {h2hGrouped.indeterminate.length}
                  </span>
                </div>
                <div className="p-2 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
                  {h2hGrouped.indeterminate.map((item, idx) =>
                    renderH2hCell(
                      item,
                      'indeterminate',
                      idx,
                      'text-amber-800 dark:text-amber-200 bg-amber-500/15 dark:bg-amber-500/20',
                      'bg-amber-500/10 dark:bg-amber-500/15'
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-3 text-center text-slate-400 text-xs italic">
            Aucune série H2H qualifiée disponible
          </div>
        )}
      </div>

      {/* 3. Goal Distribution Comparison */}
      <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-rose-500/10 rounded-lg text-rose-600 dark:text-rose-400 border border-rose-500/20">
              <Goal size={16} />
            </div>
            <div className="flex flex-col">
              <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-xs sm:text-sm leading-none">
                Goal Distribution Comparison
              </h3>
              <span className="text-[9px] font-mono text-slate-400 uppercase tracking-wider mt-0.5">
                Scope : {distMode.toUpperCase()}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap justify-between sm:justify-end">
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/70 dark:border-slate-700/60">
              {hasSeason && (
                <button
                  type="button"
                  onClick={() => setDistMode('season')}
                  className={`px-2.5 py-1 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider transition-all ${
                    distMode === 'season'
                      ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Season
                </button>
              )}
              {hasVenue && (
                <button
                  type="button"
                  onClick={() => setDistMode('venue')}
                  className={`px-2.5 py-1 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider transition-all ${
                    distMode === 'venue'
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Venue
                </button>
              )}
              {hasRecentForm && (
                <button
                  type="button"
                  onClick={() => setDistMode('recent_form')}
                  className={`px-2.5 py-1 rounded-md text-[9px] font-mono font-bold uppercase tracking-wider transition-all ${
                    distMode === 'recent_form'
                      ? 'bg-white dark:bg-slate-900 text-purple-600 dark:text-purple-400 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  Recent Form
                </button>
              )}
            </div>

            <div className="flex items-center gap-3 text-[9px] font-mono font-bold uppercase tracking-wider text-slate-400">
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-xs bg-emerald-500/70"></div> SCORED
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2.5 h-2.5 rounded-xs bg-rose-500/70"></div> CONCEDED
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Home Scored vs Away Conceded */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between py-1.5 px-3 bg-slate-50 dark:bg-slate-950/50 rounded-lg border border-slate-100 dark:border-slate-800/60">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate" title={`${homeTeam} vs ${awayTeam} Def`}>
                {homeTeam} vs {awayTeam} Def
              </span>
              <div className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 border border-emerald-500/20 shrink-0">
                <Zap size={11} />
                <span>Priority: {timeSlots[maxHomeAttackIdx]}</span>
              </div>
            </div>

            <div className="flex items-end gap-1 px-1">
              {renderGoalBarGroup(homeScoredArr.slice(0, 3), awayConcededArr, maxHomeAttackIdx, "1st Half")}

              <div className="w-px h-20 border-l border-dashed border-slate-300 dark:border-slate-700 relative mx-1 flex flex-col justify-end items-center pb-0.5">
                <span className="text-[7px] font-mono font-bold text-slate-400 uppercase">HT</span>
              </div>

              {renderGoalBarGroup(homeScoredArr.slice(3, 6), awayConcededArr, maxHomeAttackIdx, "2nd Half")}
            </div>
          </div>

          {/* Away Scored vs Home Conceded */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between py-1.5 px-3 bg-slate-50 dark:bg-slate-950/50 rounded-lg border border-slate-100 dark:border-slate-800/60">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate" title={`${awayTeam} vs ${homeTeam} Def`}>
                {awayTeam} vs {homeTeam} Def
              </span>
              <div className="bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded text-[10px] font-mono font-bold flex items-center gap-1 border border-blue-500/20 shrink-0">
                <Zap size={11} />
                <span>Priority: {timeSlots[maxAwayAttackIdx]}</span>
              </div>
            </div>

            <div className="flex items-end gap-1 px-1">
              {renderGoalBarGroup(awayScoredArr.slice(0, 3), homeConcededArr, maxAwayAttackIdx, "1st Half")}

              <div className="w-px h-20 border-l border-dashed border-slate-300 dark:border-slate-700 relative mx-1 flex flex-col justify-end items-center pb-0.5">
                <span className="text-[7px] font-mono font-bold text-slate-400 uppercase">HT</span>
              </div>

              {renderGoalBarGroup(awayScoredArr.slice(3, 6), homeConcededArr, maxAwayAttackIdx, "2nd Half")}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Physical Fatigue & Rest Profiles (v10.0) */}
      {fatigue_profile && (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                <BatteryCharging size={16} />
              </div>
              <div className="flex flex-col">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-xs sm:text-sm">
                  Physical Fatigue & Recovery Profile (v10.0)
                </h3>
                <span className="text-[9px] text-slate-400 font-mono uppercase tracking-wider">
                  Jours de repos et charge physique pré-match
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Home Fatigue */}
            {fatigue_profile.home && (
              <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider truncate">
                    {homeTeam}
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100">
                      {fatigue_profile.home.days_rest}
                    </span>
                    <span className="text-[10px] text-slate-500 uppercase font-mono">jours de repos</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Badge variant={fatigue_profile.home.index_score > 0.5 ? 'warning' : 'success'} className="text-[9px] uppercase tracking-wider font-mono">
                    {fatigue_profile.home.label || 'Reposé'}
                  </Badge>
                  <span className="text-[9px] font-mono text-slate-400">
                    Indice: {(fatigue_profile.home.index_score || 0).toFixed(2)}
                  </span>
                </div>
              </div>
            )}

            {/* Away Fatigue */}
            {fatigue_profile.away && (
              <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200/60 dark:border-slate-800/60 flex items-center justify-between gap-3">
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider truncate">
                    {awayTeam}
                  </span>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="text-lg font-bold font-mono text-slate-900 dark:text-slate-100">
                      {fatigue_profile.away.days_rest}
                    </span>
                    <span className="text-[10px] text-slate-500 uppercase font-mono">jours de repos</span>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Badge variant={fatigue_profile.away.index_score > 0.5 ? 'warning' : 'success'} className="text-[9px] uppercase tracking-wider font-mono">
                    {fatigue_profile.away.label || 'Reposé'}
                  </Badge>
                  <span className="text-[9px] font-mono text-slate-400">
                    Indice: {(fatigue_profile.away.index_score || 0).toFixed(2)}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 5. Historical Late-Game Indices (75' - Pre-match Analysis Accordion) */}
      {live_indices && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setIsLateGameOpen(!isLateGameOpen)}
            aria-expanded={isLateGameOpen}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 bg-indigo-500/10 rounded-lg text-indigo-600 dark:text-indigo-400 border border-indigo-500/20 shrink-0">
                <Clock size={16} />
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-xs sm:text-sm">
                    Historical Late-Game Indices (75' - Pre-match Analysis)
                  </h3>
                  <span className="text-[8px] font-mono font-bold uppercase tracking-wider px-1.5 py-0.2 rounded bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20">
                    Pré-match • Non Live
                  </span>
                </div>
                <span className="text-[9px] text-slate-400 italic mt-0.5 truncate">
                  Information analytique historique conditionnelle — aucun événement en direct.
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="hidden sm:flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/70 dark:border-slate-700/60"
                onClick={e => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setLiveScope('season')}
                  className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase tracking-wider transition-all ${
                    liveScope === 'season'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Season
                </button>
                <button
                  type="button"
                  onClick={() => setLiveScope('venue')}
                  className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase tracking-wider transition-all ${
                    liveScope === 'venue'
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Venue
                </button>
              </div>
              <div className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                {isLateGameOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </div>
          </button>

          {isLateGameOpen && (
            <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 dark:border-slate-800 animate-in fade-in duration-200">
              {/* Scope toggle on mobile */}
              <div className="flex sm:hidden items-center justify-between mb-3 pt-3">
                <span className="text-[9px] font-mono uppercase text-slate-400">Périmètre :</span>
                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setLiveScope('season')}
                    className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${liveScope === 'season' ? 'bg-white dark:bg-slate-900 text-indigo-600' : 'text-slate-500'}`}
                  >
                    Season
                  </button>
                  <button
                    type="button"
                    onClick={() => setLiveScope('venue')}
                    className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${liveScope === 'venue' ? 'bg-white dark:bg-slate-900 text-indigo-600' : 'text-slate-500'}`}
                  >
                    Venue
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 sm:pt-4">
                {/* Home Team Indices */}
                <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200/60 dark:border-slate-800/60 flex flex-col gap-2">
                  <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">{homeTeam}</span>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                      <span className="text-[8px] text-slate-400 uppercase">Clutch (75')</span>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {live_indices.home?.[liveScope]?.clutch?.index != null
                          ? `${(live_indices.home[liveScope].clutch.index * 100).toFixed(0)}%`
                          : 'N/A'}
                      </span>
                      <span className="text-[8px] text-slate-400 mt-0.5">
                        {live_indices.home?.[liveScope]?.clutch?.success_matches || 0}/{live_indices.home?.[liveScope]?.clutch?.opportunities_at_75m || 0} succès
                      </span>
                    </div>
                    <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                      <span className="text-[8px] text-slate-400 uppercase">Collapse (75')</span>
                      <span className="text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                        {live_indices.home?.[liveScope]?.collapse?.index != null
                          ? `${(live_indices.home[liveScope].collapse.index * 100).toFixed(0)}%`
                          : 'N/A'}
                      </span>
                      <span className="text-[8px] text-slate-400 mt-0.5">
                        {live_indices.home?.[liveScope]?.collapse?.failed_matches || 0}/{live_indices.home?.[liveScope]?.collapse?.opportunities_leading_by_one_at_75m || 0} échecs
                      </span>
                    </div>
                  </div>
                </div>

                {/* Away Team Indices */}
                <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200/60 dark:border-slate-800/60 flex flex-col gap-2">
                  <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">{awayTeam}</span>
                  <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                    <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                      <span className="text-[8px] text-slate-400 uppercase">Clutch (75')</span>
                      <span className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                        {live_indices.away?.[liveScope]?.clutch?.index != null
                          ? `${(live_indices.away[liveScope].clutch.index * 100).toFixed(0)}%`
                          : 'N/A'}
                      </span>
                      <span className="text-[8px] text-slate-400 mt-0.5">
                        {live_indices.away?.[liveScope]?.clutch?.success_matches || 0}/{live_indices.away?.[liveScope]?.clutch?.opportunities_at_75m || 0} succès
                      </span>
                    </div>
                    <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                      <span className="text-[8px] text-slate-400 uppercase">Collapse (75')</span>
                      <span className="text-sm font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                        {live_indices.away?.[liveScope]?.collapse?.index != null
                          ? `${(live_indices.away[liveScope].collapse.index * 100).toFixed(0)}%`
                          : 'N/A'}
                      </span>
                      <span className="text-[8px] text-slate-400 mt-0.5">
                        {live_indices.away?.[liveScope]?.collapse?.failed_matches || 0}/{live_indices.away?.[liveScope]?.collapse?.opportunities_leading_by_one_at_75m || 0} échecs
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Game-State Dynamics Accordion */}
      {game_state_distribution && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          <button
            type="button"
            onClick={() => setIsGameStateOpen(!isGameStateOpen)}
            aria-expanded={isGameStateOpen}
            className="w-full p-4 sm:p-5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors focus:outline-none focus:ring-1 focus:ring-amber-500"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-1.5 bg-amber-500/10 rounded-lg text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                <Scale size={16} />
              </div>
              <div className="flex flex-col min-w-0">
                <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-xs sm:text-sm">
                  Game-State Dynamics (Dynamique par État du Score)
                </h3>
                <span className="text-[9px] text-slate-400 font-mono uppercase tracking-wider mt-0.5 truncate">
                  Répartition des buts (Menant, Nul, Mené)
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="hidden sm:flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200/70 dark:border-slate-700/60"
                onClick={e => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setGameStateScope('season')}
                  className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase tracking-wider transition-all ${
                    gameStateScope === 'season'
                      ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Season
                </button>
                <button
                  type="button"
                  onClick={() => setGameStateScope('venue')}
                  className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase tracking-wider transition-all ${
                    gameStateScope === 'venue'
                      ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-2xs'
                      : 'text-slate-500'
                  }`}
                >
                  Venue
                </button>
              </div>
              <div className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
                {isGameStateOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </div>
            </div>
          </button>

          {isGameStateOpen && (
            <div className="p-4 sm:p-5 pt-0 border-t border-slate-100 dark:border-slate-800 animate-in fade-in duration-200">
              {/* Scope toggle on mobile */}
              <div className="flex sm:hidden items-center justify-between mb-3 pt-3">
                <span className="text-[9px] font-mono uppercase text-slate-400">Périmètre :</span>
                <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setGameStateScope('season')}
                    className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${gameStateScope === 'season' ? 'bg-white dark:bg-slate-900 text-amber-600' : 'text-slate-500'}`}
                  >
                    Season
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameStateScope('venue')}
                    className={`px-2 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${gameStateScope === 'venue' ? 'bg-white dark:bg-slate-900 text-amber-600' : 'text-slate-500'}`}
                  >
                    Venue
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 sm:pt-4">
                {/* Home Game State */}
                {game_state_distribution.home?.[gameStateScope] && (
                  <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200/60 dark:border-slate-800/60 flex flex-col gap-2">
                    <span className="text-xs font-bold text-blue-600 dark:text-blue-400 uppercase tracking-wider">{homeTeam}</span>
                    <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                      <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                        <span className="text-[8px] text-slate-400 uppercase">En Avance</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {game_state_distribution.home[gameStateScope].scored?.winning || 0}M / {game_state_distribution.home[gameStateScope].conceded?.winning || 0}E
                        </span>
                      </div>
                      <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                        <span className="text-[8px] text-slate-400 uppercase">Score Nul</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                          {game_state_distribution.home[gameStateScope].scored?.tied || 0}M / {game_state_distribution.home[gameStateScope].conceded?.tied || 0}E
                        </span>
                      </div>
                      <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                        <span className="text-[8px] text-slate-400 uppercase">En Retard</span>
                        <span className="font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                          {game_state_distribution.home[gameStateScope].scored?.losing || 0}M / {game_state_distribution.home[gameStateScope].conceded?.losing || 0}E
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Away Game State */}
                {game_state_distribution.away?.[gameStateScope] && (
                  <div className="bg-slate-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200/60 dark:border-slate-800/60 flex flex-col gap-2">
                    <span className="text-xs font-bold text-rose-600 dark:text-rose-400 uppercase tracking-wider">{awayTeam}</span>
                    <div className="grid grid-cols-3 gap-2 text-center text-xs font-mono">
                      <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                        <span className="text-[8px] text-slate-400 uppercase">En Avance</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                          {game_state_distribution.away[gameStateScope].scored?.winning || 0}M / {game_state_distribution.away[gameStateScope].conceded?.winning || 0}E
                        </span>
                      </div>
                      <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                        <span className="text-[8px] text-slate-400 uppercase">Score Nul</span>
                        <span className="font-bold text-slate-700 dark:text-slate-300 mt-0.5">
                          {game_state_distribution.away[gameStateScope].scored?.tied || 0}M / {game_state_distribution.away[gameStateScope].conceded?.tied || 0}E
                        </span>
                      </div>
                      <div className="p-2 rounded-md bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 flex flex-col">
                        <span className="text-[8px] text-slate-400 uppercase">En Retard</span>
                        <span className="font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                          {game_state_distribution.away[gameStateScope].scored?.losing || 0}M / {game_state_distribution.away[gameStateScope].conceded?.losing || 0}E
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 6. Tendances Statistiques Descriptives (TKT-001 - Lot B) */}
      {descriptive_trends && descriptive_trends.classification === 'DESCRIPTIVE_ONLY' && (
        <div className="bg-white dark:bg-slate-900 rounded-xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-xs flex flex-col gap-4">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="p-1.5 bg-indigo-500/10 rounded-lg text-indigo-600 dark:text-indigo-400 border border-indigo-500/20">
                <TrendingUp size={16} />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 dark:text-slate-100 uppercase tracking-tight text-xs sm:text-sm">
                    Tendances Statistiques Descriptives
                  </h3>
                  <span className="hidden sm:inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30">
                    DESCRIPTIVE_ONLY — Historique observé, non prédictif
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-mono">
                  Séries et régularités récentes observées sur les marchés annexes
                </span>
              </div>
            </div>
            <span className="sm:hidden px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 w-fit">
              DESCRIPTIVE_ONLY — Non prédictif
            </span>
          </div>

          {/* Context Selector Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-50 dark:bg-slate-950/60 rounded-xl border border-slate-200/60 dark:border-slate-800/60">
            {[
              { id: 'overall', label: 'Global (Saison)', count: availableCountsByContext.overall },
              { id: 'venue', label: 'Lieu (Dom./Ext.)', count: availableCountsByContext.venue },
              { id: 'h2h', label: 'Face-à-face (H2H)', count: availableCountsByContext.h2h }
            ].map(ctx => {
              const isSelected = trendContext === ctx.id;
              return (
                <button
                  key={ctx.id}
                  type="button"
                  onClick={() => setTrendContext(ctx.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    isSelected
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white dark:hover:bg-slate-900'
                  }`}
                >
                  <span>{ctx.label}</span>
                  <span className={`px-1.5 py-0.2 rounded text-[10px] font-mono font-bold ${
                    isSelected
                      ? 'bg-indigo-700 text-white'
                      : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}>
                    {ctx.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sub-Filters: Family, Scope & Availability Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
            {/* Family Filters */}
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                Famille :
              </span>
              <button
                type="button"
                onClick={() => setTrendFamily('ALL')}
                className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all ${
                  trendFamily === 'ALL'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                Toutes
              </button>
              {Object.entries(TREND_FAMILY_CONFIG).map(([famKey, famMeta]) => (
                <button
                  key={famKey}
                  type="button"
                  onClick={() => setTrendFamily(famKey)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all ${
                    trendFamily === famKey
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {famMeta.label}
                </button>
              ))}
            </div>

            {/* Scope Filters & Toggle */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mr-1 shrink-0">
                  Périmètre :
                </span>
                <button
                  type="button"
                  onClick={() => setTrendScope('ALL')}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all ${
                    trendScope === 'ALL'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  Tous
                </button>
                {Object.entries(TREND_SCOPE_LABELS).map(([scopeKey, scopeLabel]) => (
                  <button
                    key={scopeKey}
                    type="button"
                    onClick={() => setTrendScope(scopeKey)}
                    className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all ${
                      trendScope === scopeKey
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {scopeLabel}
                  </button>
                ))}
              </div>

              {/* Only Available Toggle */}
              <button
                type="button"
                onClick={() => setTrendOnlyAvailable(!trendOnlyAvailable)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold border transition-all ${
                  trendOnlyAvailable
                    ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/30'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
                title="Basculer entre les tendances qualifiées uniquement et l'intégralité des signaux évalués"
              >
                <CheckCircle2 size={12} className={trendOnlyAvailable ? 'text-emerald-500' : 'text-slate-400'} />
                <span>{trendOnlyAvailable ? 'Qualifiées (AVAILABLE)' : 'Toutes (inclus non qualifiées)'}</span>
              </button>
            </div>
          </div>

          {/* Cards Grid or Empty State */}
          {filteredDescriptiveTrends.length === 0 ? (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
              <TrendingUp className="w-8 h-8 text-slate-400 mx-auto mb-2 opacity-40" />
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                Aucune tendance descriptive qualifiée pour ces filtres
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                {trendOnlyAvailable
                  ? "Aucun seuil de régularité n'a été atteint sur ce contexte. Vous pouvez désactiver le filtre « Qualifiées » pour examiner les volumes évalués."
                  : "Aucun indicateur calculé ne correspond aux critères choisis."}
              </p>
              {(trendFamily !== 'ALL' || trendScope !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => { setTrendFamily('ALL'); setTrendScope('ALL'); }}
                  className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-500 transition-colors"
                >
                  <RotateCcw size={12} />
                  Réinitialiser les filtres
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredDescriptiveTrends.map((trend, idx) => {
                const famConfig = TREND_FAMILY_CONFIG[trend.family] || { label: trend.family, color: 'text-slate-500', badge: 'bg-slate-100 text-slate-600' };
                const isAvailable = trend.status === 'AVAILABLE';
                const isOver = trend.direction === 'OVER';
                const isMatchScope = trend.stat_scope === 'MATCH';
                const isHomeSide = !isMatchScope && trend.fixture_side === 'HOME';
                const isAwaySide = !isMatchScope && trend.fixture_side === 'AWAY';
                const sideBadgeLabel = isMatchScope ? 'MATCH' : isHomeSide ? 'DOM' : isAwaySide ? 'EXT' : 'N/D';
                const sideBadgeClass = isMatchScope
                  ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-500/20'
                  : isHomeSide
                    ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20'
                    : isAwaySide
                      ? 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20'
                      : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700';
                const subjectDisplay = isMatchScope
                  ? `${homeTeam} vs ${awayTeam}`
                  : (trend.subject_team || 'Périmètre non précisé');
                const fallbackDescription = isMatchScope
                  ? `${homeTeam} vs ${awayTeam} (${trend.status})`
                  : (trend.subject_team && trend.opponent_team
                      ? `${trend.subject_team} vs ${trend.opponent_team} (${trend.status})`
                      : `${subjectDisplay} (${trend.status})`);

                return (
                  <div
                    key={`${trend.subject_team || 'MATCH'}_${trend.family}_${trend.stat_scope}_${trend.line}_${idx}`}
                    className={`p-3 rounded-xl border transition-all flex flex-col justify-between gap-2.5 ${
                      isAvailable
                        ? 'bg-slate-50/80 dark:bg-slate-950/50 border-slate-200/80 dark:border-slate-800/80 hover:border-indigo-400 dark:hover:border-indigo-600'
                        : 'opacity-60 bg-slate-100/40 dark:bg-slate-950/20 border-dashed border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    {/* Top Row: Team, Side & Family */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold font-mono uppercase shrink-0 ${sideBadgeClass}`}>
                          {sideBadgeLabel}
                        </span>
                        <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate" title={subjectDisplay}>
                          {subjectDisplay}
                        </span>
                      </div>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border shrink-0 ${famConfig.badge}`}>
                        {famConfig.label}
                      </span>
                    </div>

                    {/* Middle Row: Direction, Line & Scope */}
                    <div className="flex items-baseline justify-between gap-2 my-0.5">
                      <div className="flex items-center gap-1.5">
                        {isAvailable && trend.direction ? (
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md font-mono text-xs font-black border ${
                            isOver
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                          }`}>
                            {isOver ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {trend.direction} {trend.line}
                          </span>
                        ) : (
                          <span className="text-xs font-mono text-slate-400 font-bold">
                            Ligne {trend.line}
                          </span>
                        )}
                        <span className="text-[10px] text-slate-500 font-medium">
                          ({TREND_SCOPE_LABELS[trend.stat_scope] || trend.stat_scope})
                        </span>
                      </div>

                      {/* Success Ratio & Canonical Status */}
                      {isAvailable ? (
                        <div className="flex flex-col items-end gap-0.5 shrink-0 font-mono">
                          <div className="flex items-baseline gap-1">
                            <span className="text-[10px] text-slate-400 font-sans">Succès / Fenêtre :</span>
                            <span className="text-sm font-black text-slate-900 dark:text-slate-100">
                              {trend.successes}/{trend.window}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                            <span title="Échantillon récent utilisable">Récent : {trend.usable_recent_count ?? trend.window}</span>
                            <span>·</span>
                            <span title="Historique total disponible">Total : {trend.history_count ?? 'N/D'}</span>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-slate-800/60 text-slate-500 border border-slate-300 dark:border-slate-700 shrink-0">
                          {trend.status}
                        </span>
                      )}
                    </div>

                    {/* Description label */}
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 truncate">
                      {trend.label || fallbackDescription}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 7. Metadata & Source Footer */}
      {metadata && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950/40 rounded-xl border border-slate-200/60 dark:border-slate-800/60 text-[10px] font-mono text-slate-400 uppercase tracking-wider">
          <div className="flex items-center gap-1.5">
            <Clock size={11} className="shrink-0" />
            <span>Généré : {new Date(metadata.generated_at).toLocaleString()}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield size={11} className="shrink-0" />
            <span>Source : {metadata.source || 'TITANIUM v10.0 Series'}</span>
          </div>
        </div>
      )}
    </div>
  );
}

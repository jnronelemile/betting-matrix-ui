/**
 * Pure filter predicates and algebraic operators for TITANIUM V2
 * Strictly consumes TITANIUM outputs without recalculating probabilities or risk decisions.
 */

import { getTpiMatchKey } from './teamPlayerIntelligenceLoader.js';
import {
  NATIVE_V9_SUPER_SIGNAL_FLAGS,
  NATIVE_V9_SUPER_SIGNAL_META,
  SIE_CATEGORIES,
  SIE_FILTER_FAMILIES,
  SIE_FILTER_SCOPES,
  SIE_MECHANISM_GROUPS,
  getUnifiedActiveSuperSignals,
  matchHasSignalMatchingCriteria,
  getSieSignalDisplayLabel,
  countUniqueMatchIds,
} from './sieSignals.js';

export const SUPER_SIGNAL_FILTER_KEYS = Object.freeze([
  'superSignalsAny',
  'superSignalsSpecific',
  'sieCategories',
  'sieFamilies',
  'sieScopes',
  'sieMechanisms',
]);

export const JUSTICE_STATUSES = Object.freeze([
  { id: 'UNDERVALUED', label: 'UNDERVALUED' },
  { id: 'FAIR', label: 'FAIR' },
  { id: 'LUCKY', label: 'LUCKY' },
]);

export const MOMENTUM_STATUSES = Object.freeze([
  { id: 'FIRE', label: 'FIRE' },
  { id: 'HOT', label: 'HOT' },
  { id: 'NEUTRAL', label: 'NEUTRAL' },
  { id: 'COLD', label: 'COLD' },
  { id: 'ICE', label: 'ICE' },
]);

export const TEAM_PROFILE_ORIENTATIONS = Object.freeze([
  { id: 'ANY', label: 'Toutes' },
  { id: 'HOME', label: 'HOME' },
  { id: 'AWAY', label: 'AWAY' },
  { id: 'FAVORITE', label: 'Favori' },
]);

export const DOMINANCE_MARKETS = Object.freeze([
  { id: 'SHOTS', label: 'Shots' },
  { id: 'SOT', label: 'SOT' },
  { id: 'CORNERS', label: 'Corners' },
  { id: 'THROWS', label: 'Throws' },
]);

export const DOMINANCE_SIDES = Object.freeze([
  { id: 'ANY', label: 'HOME ou AWAY' },
  { id: 'HOME', label: 'HOME' },
  { id: 'AWAY', label: 'AWAY' },
]);

export const DOMINATION_PATTERNS = Object.freeze([
  { id: 'HOMOGENEOUS', label: 'HOMOGENEOUS' },
  { id: 'CROSSED', label: 'CROSSED' },
]);

export const OPENNESS_REGIMES = Object.freeze([
  { id: 'OPEN', label: 'OPEN' },
  { id: 'CLOSED', label: 'CLOSED' },
]);

export const PROBABILITY_MIN_STEPS = Object.freeze([0.55, 0.60, 0.65, 0.70, 0.75, 0.80]);

export const PROBABILITY_MARKETS = Object.freeze([
  // Match probabilities (True_Probabilities)
  { id: 'PROB_1', group: 'MATCH', label: '1X2 · Victoire HOME (1)', source: 'True_Probabilities', field: 'PROB_1' },
  { id: 'PROB_X', group: 'MATCH', label: '1X2 · Nul (X)', source: 'True_Probabilities', field: 'PROB_X' },
  { id: 'PROB_2', group: 'MATCH', label: '1X2 · Victoire AWAY (2)', source: 'True_Probabilities', field: 'PROB_2' },
  { id: 'PROB_O15', group: 'MATCH', label: 'Buts · Over 1.5', source: 'True_Probabilities', field: 'PROB_O15' },
  { id: 'PROB_O25', group: 'MATCH', label: 'Buts · Over 2.5', source: 'True_Probabilities', field: 'PROB_O25' },
  { id: 'PROB_U25', group: 'MATCH', label: 'Buts · Under 2.5', source: 'True_Probabilities', field: 'PROB_U25' },
  { id: 'PROB_U35', group: 'MATCH', label: 'Buts · Under 3.5', source: 'True_Probabilities', field: 'PROB_U35' },
  { id: 'PROB_BTTS', group: 'MATCH', label: 'Buts · BTTS Yes', source: 'True_Probabilities', field: 'PROB_BTTS' },
  // Team Goals probabilities (Team_Goals_Markets)
  { id: 'PROB_FAV_O15', group: 'TEAM', label: 'Favori · Over 1.5 buts', source: 'Team_Goals_Markets.Favorite_Goals', field: 'PROB_FAV_O15' },
  { id: 'PROB_FAV_O25', group: 'TEAM', label: 'Favori · Over 2.5 buts', source: 'Team_Goals_Markets.Favorite_Goals', field: 'PROB_FAV_O25' },
  { id: 'PROB_OUT_O05', group: 'TEAM', label: 'Outsider · Over 0.5 but', source: 'Team_Goals_Markets.Outsider_Goals', field: 'PROB_OUT_O05' },
  { id: 'PROB_OUT_O15', group: 'TEAM', label: 'Outsider · Over 1.5 buts', source: 'Team_Goals_Markets.Outsider_Goals', field: 'PROB_OUT_O15' },
  // Statistical Props (Prop_Bets) — league-specific median line
  { id: 'PROB_OVER_MEDIAN_SHOTS', group: 'PROP', label: 'Shots · Over médiane ligue', source: 'Prop_Bets', field: 'PROB_OVER_MEDIAN_SHOTS', isMedianLine: true },
  { id: 'PROB_OVER_MEDIAN_SOT', group: 'PROP', label: 'SOT · Over médiane ligue', source: 'Prop_Bets', field: 'PROB_OVER_MEDIAN_SOT', isMedianLine: true },
  { id: 'PROB_OVER_MEDIAN_CORNERS', group: 'PROP', label: 'Corners · Over médiane ligue', source: 'Prop_Bets', field: 'PROB_OVER_MEDIAN_CORNERS', isMedianLine: true },
  { id: 'PROB_OVER_MEDIAN_THROWS', group: 'PROP', label: 'Throws · Over médiane ligue', source: 'Prop_Bets', field: 'PROB_OVER_MEDIAN_THROWS', isMedianLine: true },
  { id: 'PROP_HOME_MORE_SHOTS', group: 'PROP', label: 'Shots · HOME > AWAY (H2H)', source: 'Prop_Bets', field: 'PROP_HOME_MORE_SHOTS' },
  { id: 'PROP_HOME_MORE_SOT', group: 'PROP', label: 'SOT · HOME > AWAY (H2H)', source: 'Prop_Bets', field: 'PROP_HOME_MORE_SOT' },
  { id: 'PROP_HOME_MORE_CORNERS', group: 'PROP', label: 'Corners · HOME > AWAY (H2H)', source: 'Prop_Bets', field: 'PROP_HOME_MORE_CORNERS' },
]);

export const STREAK_MARKETS = Object.freeze([
  { id: '1X2', label: '1X2', tokens: ['HOME_WIN_', 'AWAY_WIN_', 'DRAW_', 'WIN_STREAK'] },
  { id: 'GOALS_OU', label: 'O/U 2.5', tokens: ['OVER_2_5', 'UNDER_2_5'] },
  { id: 'BTTS', label: 'BTTS', tokens: ['BTTS_'] },
  { id: 'CORNERS', label: 'Corners', tokens: ['CORNERS'] },
  { id: 'SHOTS', label: 'Shots', tokens: ['SHOTS'] },
  { id: 'SOT', label: 'SOT', tokens: ['SOT'] },
]);

export const AVAILABILITY_MARKETS = Object.freeze([
  { id: '1X2', label: '1X2' },
  { id: 'GOALS', label: 'Goals' },
  { id: 'SHOTS', label: 'Shots' },
  { id: 'SOT', label: 'SOT' },
  { id: 'CORNERS', label: 'Corners' },
  { id: 'THROWS', label: 'Throws' },
]);

export const INITIAL_FILTERS_STATE = {
  // Family 1: Selection & Pipeline
  masterPicksOnly: false,
  inTicketsOnly: false,
  operationalCleanOnly: false,

  // Family 2: Market Coverage (legacy predicates preserved internally)
  fullPropsOnly: false,
  market1X2UnblockedOnly: false,
  marketGoalsUnblockedOnly: false,
  availableMarkets: [], // AND group: 1X2 | GOALS | SHOTS | SOT | CORNERS | THROWS

  // Family 3: Analytical Signals
  superSignalsAny: false,
  superSignalsSpecific: [], // OR group of specific Super Signals (V9 flags or SIE signal_ids)
  sieCategories: [], // OR group: LEGACY_V9 | SIE_SINGLE_FAMILY | SIE_CROSS_FAMILY
  sieFamilies: [], // OR group: GOALS | SHOTS | SOT | CORNERS | THROWS
  sieScopes: [], // OR group: HOME | AWAY | GLOBAL
  sieMechanisms: [], // OR group of ergonomic SIE mechanism groups
  lateGameTypes: [],
  streakConfirmedOnly: false,
  streakWarningOnly: false,
  streakMarkets: [], // OR group: 1X2 | GOALS_OU | BTTS | CORNERS | SHOTS | SOT
  undervaluedTeamOnly: false, // legacy internal predicate preserved
  fireMomentumOnly: false, // legacy internal predicate preserved
  justiceStatuses: [], // OR group: UNDERVALUED | FAIR | LUCKY
  momentumStatuses: [], // OR group: FIRE | HOT | NEUTRAL | COLD | ICE
  teamProfileOrientation: 'ANY', // ANY | HOME | AWAY | FAVORITE
  dominanceMarkets: [], // OR group: SHOTS | SOT | CORNERS | THROWS
  dominanceSide: 'ANY', // ANY | HOME | AWAY
  dominanceAlignWithSignal: false,
  dominationPatterns: [], // OR group: HOMOGENEOUS | CROSSED
  opennessRegimes: [], // OR group: OPEN | CLOSED
  favoriteSide: 'ANY', // ANY | HOME | AWAY
  probabilityMarket: null, // one of PROBABILITY_MARKETS.id
  probabilityMin: null, // numeric threshold e.g. 0.65
  squadAlertsOnly: false,

  // Family 4: Risk & Integrity
  killSwitchActiveOnly: false,
  hasBlockedMarketsOnly: false,
  falseFavoriteAlertOnly: false,
};

export const LATE_GAME_TYPES = [
  { id: 'HOME_LATE_SURGE_EXPECTED', label: 'Domicile' },
  { id: 'AWAY_LATE_SURGE_EXPECTED', label: 'Extérieur' },
  { id: 'CRAZY_LATE_GAME_EXPECTED', label: 'Scénario ouvert' },
];

// null means unavailable; [] is an available, explicitly empty signal list.
export function getLateGameSignals(match) {
  const serie = match?.Serie_Intelligence;
  const hasPrimary = serie != null && typeof serie === 'object' && Object.prototype.hasOwnProperty.call(serie, 'LIVE_SIGNALS');
  const value = hasPrimary ? serie.LIVE_SIGNALS : match?.Analytical_Signals?.historical_late_game_scenarios?.scenarios;
  if (!Array.isArray(value) || !value.every(v => typeof v === 'string')) return null;
  return value.filter(v => LATE_GAME_TYPES.some(type => type.id === v));
}

export const SUPER_SIGNAL_KEYS = NATIVE_V9_SUPER_SIGNAL_FLAGS.map(id => ({
  id,
  label: NATIVE_V9_SUPER_SIGNAL_META[id].label,
  desc: NATIVE_V9_SUPER_SIGNAL_META[id].desc,
  deferred: Boolean(NATIVE_V9_SUPER_SIGNAL_META[id].deferred),
}));

/**
 * Pure check for Kill-Switch status on a match
 */
export function isMatchKillSwitch(match) {
  if (!match) return false;
  const probs = match.True_Probabilities || {};
  const investSignals = match.Risk_Management_Context?.Investment_Signals || {};
  return Boolean(
    investSignals.IS_KILL_SWITCH_ACTIVE ||
    ((probs.PROB_1 === 0 || probs.PROB_1 == null) && (probs.PROB_O25 === 0 || probs.PROB_O25 == null))
  );
}

export function hasActiveSuperSignalsFilter(filtersState) {
  if (!filtersState) return false;
  return Boolean(
    filtersState.superSignalsAny ||
    (Array.isArray(filtersState.superSignalsSpecific) && filtersState.superSignalsSpecific.length > 0) ||
    (Array.isArray(filtersState.sieCategories) && filtersState.sieCategories.length > 0) ||
    (Array.isArray(filtersState.sieFamilies) && filtersState.sieFamilies.length > 0) ||
    (Array.isArray(filtersState.sieScopes) && filtersState.sieScopes.length > 0) ||
    (Array.isArray(filtersState.sieMechanisms) && filtersState.sieMechanisms.length > 0)
  );
}

/**
 * Applies an explicit quick-access Super Signals preset without mutating any other filter family.
 * Family presets (GOALS/SHOTS/SOT/CORNERS/THROWS) intentionally span all matching origins (mono + inter + V9).
 */
export function applySuperSignalQuickPreset(currentState, presetId) {
  const base = {
    ...(currentState || INITIAL_FILTERS_STATE),
    superSignalsAny: false,
    superSignalsSpecific: [],
    sieCategories: [],
    sieFamilies: [],
    sieScopes: [],
    sieMechanisms: [],
  };

  switch (presetId) {
    case 'ALL':
      return { ...base, superSignalsAny: true };
    case 'LEGACY':
      return { ...base, sieCategories: ['LEGACY_V9'] };
    case 'INTER':
      return { ...base, sieCategories: ['SIE_CROSS_FAMILY'] };
    case 'GOALS':
    case 'SHOTS':
    case 'SOT':
    case 'CORNERS':
    case 'THROWS':
      return { ...base, sieFamilies: [presetId] };
    case 'RESET':
    default:
      return base;
  }
}

export function getMatchProbabilityValue(match, marketId) {
  if (!match || !marketId) return null;
  const def = PROBABILITY_MARKETS.find(m => m.id === marketId);
  if (!def) return null;
  let value = null;
  if (def.source === 'True_Probabilities') {
    value = match.True_Probabilities?.[def.field];
  } else if (def.source === 'Team_Goals_Markets.Favorite_Goals') {
    value = match.Team_Goals_Markets?.Favorite_Goals?.[def.field];
  } else if (def.source === 'Team_Goals_Markets.Outsider_Goals') {
    value = match.Team_Goals_Markets?.Outsider_Goals?.[def.field];
  } else if (def.source === 'Prop_Bets') {
    value = match.Prop_Bets?.[def.field];
  }
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

export function isMarketAvailable(match, marketId) {
  if (!match) return false;
  const probs = match.True_Probabilities || {};
  const pb = match.Prop_Bets || {};
  switch (marketId) {
    case '1X2':
      return typeof probs.PROB_1 === 'number' && probs.PROB_1 > 0 &&
             typeof probs.PROB_X === 'number' && probs.PROB_X > 0 &&
             typeof probs.PROB_2 === 'number' && probs.PROB_2 > 0;
    case 'GOALS':
      return typeof probs.PROB_O25 === 'number' && probs.PROB_O25 > 0;
    case 'SHOTS':
      return pb.LAMBDA_SHOTS_MATCH != null && pb.PROB_OVER_MEDIAN_SHOTS != null;
    case 'SOT':
      return pb.LAMBDA_SOT_MATCH != null && pb.PROB_OVER_MEDIAN_SOT != null;
    case 'CORNERS':
      return pb.LAMBDA_CORNERS_MATCH != null && pb.PROB_OVER_MEDIAN_CORNERS != null;
    case 'THROWS':
      return pb.LAMBDA_THROWS_MATCH != null && pb.PROB_OVER_MEDIAN_THROWS != null;
    default:
      return false;
  }
}

export function getMatchContextSummary(match) {
  const cs = match?.sie_signals?.contextSummary;
  return cs && typeof cs === 'object' ? cs : null;
}

function getDominantSideForMarket(match, market) {
  const cs = getMatchContextSummary(match);
  const val = cs?.dominant_sides?.[market];
  return val === 'HOME' || val === 'AWAY' ? val : null;
}

function streakTagMatchesMarket(tag, marketId) {
  const def = STREAK_MARKETS.find(m => m.id === marketId);
  if (!def || typeof tag !== 'string') return false;
  return def.tokens.some(tok => tag.includes(tok));
}

export function resetFilterSection(currentState, sectionId) {
  const base = { ...(currentState || INITIAL_FILTERS_STATE) };
  switch (sectionId) {
    case 'superSignals':
      return applySuperSignalQuickPreset(base, 'RESET');
    case 'justiceMomentum':
      return {
        ...base,
        undervaluedTeamOnly: false,
        fireMomentumOnly: false,
        justiceStatuses: [],
        momentumStatuses: [],
        teamProfileOrientation: 'ANY',
      };
    case 'dominanceContext':
      return {
        ...base,
        dominanceMarkets: [],
        dominanceSide: 'ANY',
        dominanceAlignWithSignal: false,
        dominationPatterns: [],
        opennessRegimes: [],
        favoriteSide: 'ANY',
        falseFavoriteAlertOnly: false,
      };
    case 'probabilities':
      return {
        ...base,
        probabilityMarket: null,
        probabilityMin: null,
      };
    case 'seriesLateGame':
      return {
        ...base,
        lateGameTypes: [],
        streakConfirmedOnly: false,
        streakWarningOnly: false,
        streakMarkets: [],
      };
    case 'secondary':
      return {
        ...base,
        masterPicksOnly: false,
        inTicketsOnly: false,
        operationalCleanOnly: false,
        killSwitchActiveOnly: false,
        hasBlockedMarketsOnly: false,
        market1X2UnblockedOnly: false,
        marketGoalsUnblockedOnly: false,
        fullPropsOnly: false,
        availableMarkets: [],
        squadAlertsOnly: false,
      };
    default:
      return base;
  }
}

/**
 * Pure evaluation of a match against the analytical filters
 */
export function matchPassesAnalyticalFilters(match, filtersState, context = null) {
  if (!match || !filtersState) return true;

  // Family 1: Selection & Pipeline
  if (filtersState.masterPicksOnly && !match.isFinalPick) {
    return false;
  }
  if (filtersState.inTicketsOnly && !match.inTickets) {
    return false;
  }
  if (filtersState.operationalCleanOnly) {
    const isKs = isMatchKillSwitch(match);
    const isComplete = (match.Data_Integrity || []).includes('COMPLETE');
    if (isKs || !isComplete) return false;
  }

  // Family 2: Market Coverage
  if (filtersState.fullPropsOnly) {
    const hasShots = match.Prop_Bets?.LAMBDA_SHOTS_MATCH != null && match.Prop_Bets?.PROB_OVER_MEDIAN_SHOTS != null;
    const hasSot = match.Prop_Bets?.LAMBDA_SOT_MATCH != null && match.Prop_Bets?.PROB_OVER_MEDIAN_SOT != null;
    const hasThrows = match.Prop_Bets?.LAMBDA_THROWS_MATCH != null && match.Prop_Bets?.PROB_OVER_MEDIAN_THROWS != null;
    if (!hasShots || !hasSot || !hasThrows) return false;
  }
  if (filtersState.market1X2UnblockedOnly) {
    const bm = match.Risk_Management_Context?.Operational_Restrictions?.blocked_markets || [];
    const is1X2Blocked = bm.includes('1X2_HOME') || bm.includes('1X2_AWAY');
    const prob1 = match.True_Probabilities?.PROB_1 || 0;
    if (is1X2Blocked || prob1 <= 0) return false;
  }
  if (Array.isArray(filtersState.availableMarkets) && filtersState.availableMarkets.length > 0) {
    if (!filtersState.availableMarkets.every(mId => isMarketAvailable(match, mId))) return false;
  }
  if (filtersState.marketGoalsUnblockedOnly) {
    const bm = match.Risk_Management_Context?.Operational_Restrictions?.blocked_markets || [];
    const isGoalsBlocked = bm.includes('OVER_2.5');
    const probO25 = match.True_Probabilities?.PROB_O25 || 0;
    if (isGoalsBlocked || probO25 <= 0) return false;
  }

  // Family 3: Analytical Signals
  if (Array.isArray(filtersState.lateGameTypes) && filtersState.lateGameTypes.length > 0) {
    const signals = getLateGameSignals(match);
    if (!signals || !filtersState.lateGameTypes.some(key => signals.includes(key))) return false;
  }
  const hasSuperSignalFilter = hasActiveSuperSignalsFilter(filtersState);
  if (hasSuperSignalFilter) {
    // All combined Super Signal attributes are evaluated on THE SAME active signal
    if (!matchHasSignalMatchingCriteria(match, filtersState)) return false;
  }
  // Streaks (status + optional market filter)
  const scArr = Array.isArray(match.Serie_Intelligence?.STREAK_CONFIRMED) ? match.Serie_Intelligence.STREAK_CONFIRMED : [];
  const swArr = Array.isArray(match.Serie_Intelligence?.STREAK_WARNING) ? match.Serie_Intelligence.STREAK_WARNING : [];
  const streakMarkets = Array.isArray(filtersState.streakMarkets) ? filtersState.streakMarkets : [];

  if (filtersState.streakConfirmedOnly) {
    const hasConfirmed = Array.isArray(match.Serie_Intelligence?.STREAK_CONFIRMED)
      ? (streakMarkets.length > 0
          ? scArr.some(tag => streakMarkets.some(mId => streakTagMatchesMarket(tag, mId)))
          : scArr.length > 0)
      : Boolean(match.Serie_Intelligence?.STREAK_CONFIRMED) && streakMarkets.length === 0;
    if (!hasConfirmed) return false;
  }
  if (filtersState.streakWarningOnly) {
    const hasWarning = Array.isArray(match.Serie_Intelligence?.STREAK_WARNING)
      ? (streakMarkets.length > 0
          ? swArr.some(tag => streakMarkets.some(mId => streakTagMatchesMarket(tag, mId)))
          : swArr.length > 0)
      : Boolean(match.Serie_Intelligence?.STREAK_WARNING) && streakMarkets.length === 0;
    if (!hasWarning) return false;
  }
  if (!filtersState.streakConfirmedOnly && !filtersState.streakWarningOnly && streakMarkets.length > 0) {
    const pool = [...scArr, ...swArr];
    if (!pool.some(tag => streakMarkets.some(mId => streakTagMatchesMarket(tag, mId)))) return false;
  }

  // Legacy Justice & Momentum boolean predicates (preserved for backward compatibility)
  if (filtersState.undervaluedTeamOnly) {
    const ji = match.Analytical_Signals?.justice_intelligence || {};
    const isUndervalued = ji.home?.status === 'UNDERVALUED' || ji.away?.status === 'UNDERVALUED';
    if (!isUndervalued) return false;
  }
  if (filtersState.fireMomentumOnly) {
    const mp = match.Analytical_Signals?.momentum_profiles || {};
    const isFire = mp.home?.momentum === 'FIRE' || mp.away?.momentum === 'FIRE';
    if (!isFire) return false;
  }

  // Unified Justice & Momentum evaluated atomically on THE SAME team side
  const jStatuses = Array.isArray(filtersState.justiceStatuses) ? filtersState.justiceStatuses : [];
  const mStatuses = Array.isArray(filtersState.momentumStatuses) ? filtersState.momentumStatuses : [];
  const tpOrientation = filtersState.teamProfileOrientation || 'ANY';
  if (jStatuses.length > 0 || mStatuses.length > 0 || tpOrientation !== 'ANY') {
    const ji = match.Analytical_Signals?.justice_intelligence || {};
    const mp = match.Analytical_Signals?.momentum_profiles || {};
    const fav = match.Standard_Handicaps?.favorite;
    let candidateSides = ['home', 'away'];
    if (tpOrientation === 'HOME') candidateSides = ['home'];
    else if (tpOrientation === 'AWAY') candidateSides = ['away'];
    else if (tpOrientation === 'FAVORITE') {
      candidateSides = fav === 'HOME' ? ['home'] : fav === 'AWAY' ? ['away'] : [];
    }
    if (candidateSides.length === 0) return false;
    const matchesSameTeam = candidateSides.some(side => {
      if (jStatuses.length > 0 && !jStatuses.includes(ji[side]?.status)) return false;
      if (mStatuses.length > 0 && !mStatuses.includes(mp[side]?.momentum)) return false;
      return true;
    });
    if (!matchesSameTeam) return false;
  }

  // Dominance & Context (strictly consuming published SS-3G context_summary & Core favorite)
  const domMarkets = Array.isArray(filtersState.dominanceMarkets) ? filtersState.dominanceMarkets : [];
  const domSideFilter = filtersState.dominanceSide || 'ANY';
  if (domMarkets.length > 0) {
    const cs = getMatchContextSummary(match);
    if (!cs) return false;
    const activeSignals = filtersState.dominanceAlignWithSignal ? getUnifiedActiveSuperSignals(match) : null;
    const passesDom = domMarkets.some(market => {
      const domSide = getDominantSideForMarket(match, market);
      if (!domSide) return false; // excludes null / TIE / undetermined
      if (domSideFilter !== 'ANY' && domSide !== domSideFilter) return false;
      if (filtersState.dominanceAlignWithSignal && activeSignals) {
        return activeSignals.some(sig => sig.families.includes(market) && sig.scope === domSide);
      }
      return true;
    });
    if (!passesDom) return false;
  }

  const domPatterns = Array.isArray(filtersState.dominationPatterns) ? filtersState.dominationPatterns : [];
  if (domPatterns.length > 0) {
    const pattern = getMatchContextSummary(match)?.domination_pattern;
    if (!pattern || !domPatterns.includes(pattern)) return false;
  }

  const opennessFilters = Array.isArray(filtersState.opennessRegimes) ? filtersState.opennessRegimes : [];
  if (opennessFilters.length > 0) {
    const env = getMatchContextSummary(match)?.openness_environment;
    if (!env || !opennessFilters.includes(env)) return false;
  }

  if (filtersState.favoriteSide && filtersState.favoriteSide !== 'ANY') {
    if (match.Standard_Handicaps?.favorite !== filtersState.favoriteSide) return false;
  }

  // V9 Probabilities threshold filter (direct consumption, zero recalculation)
  if (filtersState.probabilityMarket && typeof filtersState.probabilityMin === 'number') {
    const prob = getMatchProbabilityValue(match, filtersState.probabilityMarket);
    if (prob === null || prob < filtersState.probabilityMin) return false;
  }
  if (filtersState.squadAlertsOnly) {
    const alertKeys = context?.squadAlertMatchKeys;
    const key = getTpiMatchKey(match);
    if (!alertKeys || !key || !alertKeys.has(key)) return false;
  }

  // Family 4: Risk & Integrity
  if (filtersState.killSwitchActiveOnly) {
    if (!isMatchKillSwitch(match)) return false;
  }
  if (filtersState.hasBlockedMarketsOnly) {
    const bm = match.Risk_Management_Context?.Operational_Restrictions?.blocked_markets || [];
    if (bm.length === 0) return false;
  }
  if (filtersState.falseFavoriteAlertOnly) {
    const isFalseFav = match.Risk_Management_Context?.Tactical_Red_Flags?.IS_FALSE_FAVORITE === true;
    if (!isFalseFav) return false;
  }

  return true;
}

/**
 * Filter an array of matches by analytical filters state
 */
export function filterMatches(matches, filtersState, context = null) {
  if (!Array.isArray(matches)) return [];
  return matches.filter(m => matchPassesAnalyticalFilters(m, filtersState, context));
}

/**
 * Pure transition helper with mutual exclusion rules
 */
export function getNextFiltersState(currentState, toggleKey, subKey = null) {
  const next = { ...currentState };

  if (toggleKey === 'lateGameTypes') {
    const list = Array.isArray(next.lateGameTypes) ? next.lateGameTypes : [];
    if (!subKey) next.lateGameTypes = list.length ? [] : LATE_GAME_TYPES.map(type => type.id);
    else if (LATE_GAME_TYPES.some(type => type.id === subKey)) {
      next.lateGameTypes = list.includes(subKey) ? list.filter(key => key !== subKey) : [...list, subKey];
    }
    return next;
  }

  if (
    (toggleKey === 'superSignalsSpecific' ||
      toggleKey === 'sieCategories' ||
      toggleKey === 'sieFamilies' ||
      toggleKey === 'sieScopes' ||
      toggleKey === 'sieMechanisms' ||
      toggleKey === 'justiceStatuses' ||
      toggleKey === 'momentumStatuses' ||
      toggleKey === 'dominanceMarkets' ||
      toggleKey === 'dominationPatterns' ||
      toggleKey === 'opennessRegimes' ||
      toggleKey === 'streakMarkets' ||
      toggleKey === 'availableMarkets') &&
    subKey
  ) {
    const list = Array.isArray(next[toggleKey]) ? next[toggleKey] : [];
    if (list.includes(subKey)) {
      next[toggleKey] = list.filter(k => k !== subKey);
    } else {
      next[toggleKey] = [...list, subKey];
    }
    return next;
  }

  if (toggleKey === 'teamProfileOrientation' || toggleKey === 'dominanceSide' || toggleKey === 'favoriteSide') {
    const val = subKey || 'ANY';
    next[toggleKey] = next[toggleKey] === val ? 'ANY' : val;
    return next;
  }

  if (toggleKey === 'probabilityMarket') {
    if (!subKey || next.probabilityMarket === subKey) {
      next.probabilityMarket = null;
      next.probabilityMin = null;
    } else {
      next.probabilityMarket = subKey;
      if (typeof next.probabilityMin !== 'number') next.probabilityMin = 0.65;
    }
    return next;
  }

  if (toggleKey === 'probabilityMin') {
    if (subKey === null || next.probabilityMin === subKey) {
      next.probabilityMin = null;
      next.probabilityMarket = null;
    } else {
      next.probabilityMin = subKey;
    }
    return next;
  }

  const willBeActive = !next[toggleKey];
  next[toggleKey] = willBeActive;

  // Mutual exclusion between Kill-Switch active and Operational Clean
  if (toggleKey === 'killSwitchActiveOnly' && willBeActive) {
    next.operationalCleanOnly = false;
  } else if (toggleKey === 'operationalCleanOnly' && willBeActive) {
    next.killSwitchActiveOnly = false;
  }

  return next;
}

/**
 * Computes What-If count: the number of matching items if action is taken
 */
export function computeWhatIfCount(baseMatches, currentState, toggleKey, subKey = null, context = null) {
  if (!Array.isArray(baseMatches)) return 0;
  const next = getNextFiltersState(currentState, toggleKey, subKey);
  return countUniqueMatchIds(filterMatches(baseMatches, next, context));
}

/**
 * Computes the total number of active analytical filter criteria
 */
export function countActiveFilters(filtersState) {
  if (!filtersState) return 0;
  let count = 0;
  Object.entries(filtersState).forEach(([k, v]) => {
    if (
      k === 'superSignalsSpecific' ||
      k === 'sieCategories' ||
      k === 'sieFamilies' ||
      k === 'sieScopes' ||
      k === 'sieMechanisms' ||
      k === 'lateGameTypes' ||
      k === 'justiceStatuses' ||
      k === 'momentumStatuses' ||
      k === 'dominanceMarkets' ||
      k === 'dominationPatterns' ||
      k === 'opennessRegimes' ||
      k === 'streakMarkets' ||
      k === 'availableMarkets'
    ) {
      count += (Array.isArray(v) ? v.length : 0);
    } else if (k === 'teamProfileOrientation' || k === 'dominanceSide' || k === 'favoriteSide') {
      if (v && v !== 'ANY') count += 1;
    } else if (k === 'probabilityMarket') {
      if (v && typeof filtersState.probabilityMin === 'number') count += 1;
    } else if (v === true) {
      count += 1;
    }
  });
  return count;
}

/**
 * Returns formatted array of active filter chips for display and removal
 */
export function getActiveFilterChips(filtersState) {
  if (!filtersState) return [];
  const chips = [];

  (filtersState.lateGameTypes || []).forEach(subKey => {
    const def = LATE_GAME_TYPES.find(type => type.id === subKey);
    if (def) chips.push({ key: 'lateGameTypes', subKey, label: `Buts tardifs : ${def.label}` });
  });

  if (filtersState.masterPicksOnly) {
    chips.push({ key: 'masterPicksOnly', label: 'Master Picks' });
  }
  if (filtersState.inTicketsOnly) {
    chips.push({ key: 'inTicketsOnly', label: 'In Tickets' });
  }
  if (filtersState.operationalCleanOnly) {
    chips.push({ key: 'operationalCleanOnly', label: 'Operational Clean' });
  }
  if (filtersState.fullPropsOnly) {
    chips.push({ key: 'fullPropsOnly', label: 'Props Complets' });
  }
  if (filtersState.market1X2UnblockedOnly) {
    chips.push({ key: 'market1X2UnblockedOnly', label: '1X2 Non Bloqué' });
  }
  if (filtersState.marketGoalsUnblockedOnly) {
    chips.push({ key: 'marketGoalsUnblockedOnly', label: 'Buts O/U 2.5 Non Bloqué' });
  }
  if (filtersState.superSignalsAny) {
    chips.push({ key: 'superSignalsAny', label: 'Super Signals (Tous)' });
  }
  (filtersState.sieCategories || []).forEach(subKey => {
    const def = SIE_CATEGORIES.find(c => c.id === subKey);
    chips.push({ key: 'sieCategories', subKey, label: `SS : ${def ? def.label : subKey}` });
  });
  (filtersState.sieFamilies || []).forEach(subKey => {
    const def = SIE_FILTER_FAMILIES.find(f => f.id === subKey);
    chips.push({ key: 'sieFamilies', subKey, label: `SS Famille : ${def ? def.label : subKey}` });
  });
  (filtersState.sieScopes || []).forEach(subKey => {
    const def = SIE_FILTER_SCOPES.find(s => s.id === subKey);
    chips.push({ key: 'sieScopes', subKey, label: `SS Scope : ${def ? def.label : subKey}` });
  });
  (filtersState.sieMechanisms || []).forEach(subKey => {
    const def = SIE_MECHANISM_GROUPS.find(m => m.id === subKey);
    chips.push({ key: 'sieMechanisms', subKey, label: `SS Méca. : ${def ? def.label : subKey}` });
  });
  (filtersState.superSignalsSpecific || []).forEach(subKey => {
    const def = SUPER_SIGNAL_KEYS.find(s => s.id === subKey);
    chips.push({
      key: 'superSignalsSpecific',
      subKey,
      label: def ? def.label : getSieSignalDisplayLabel(subKey)
    });
  });
  if (filtersState.streakConfirmedOnly) {
    chips.push({ key: 'streakConfirmedOnly', label: 'Séries Confirmées' });
  }
  if (filtersState.streakWarningOnly) {
    chips.push({ key: 'streakWarningOnly', label: 'Alertes de Séries' });
  }
  if (filtersState.undervaluedTeamOnly) {
    chips.push({ key: 'undervaluedTeamOnly', label: 'Équipe Sous-Évaluée' });
  }
  if (filtersState.fireMomentumOnly) {
    chips.push({ key: 'fireMomentumOnly', label: 'Momentum Fire' });
  }
  (filtersState.justiceStatuses || []).forEach(subKey => {
    chips.push({ key: 'justiceStatuses', subKey, label: `Justice : ${subKey}` });
  });
  (filtersState.momentumStatuses || []).forEach(subKey => {
    chips.push({ key: 'momentumStatuses', subKey, label: `Momentum : ${subKey}` });
  });
  if (filtersState.teamProfileOrientation && filtersState.teamProfileOrientation !== 'ANY') {
    const def = TEAM_PROFILE_ORIENTATIONS.find(o => o.id === filtersState.teamProfileOrientation);
    chips.push({
      key: 'teamProfileOrientation',
      subKey: filtersState.teamProfileOrientation,
      label: `Profil : ${def ? def.label : filtersState.teamProfileOrientation}`,
    });
  }
  (filtersState.dominanceMarkets || []).forEach(subKey => {
    chips.push({ key: 'dominanceMarkets', subKey, label: `Dom. : ${subKey}` });
  });
  if (filtersState.dominanceSide && filtersState.dominanceSide !== 'ANY') {
    chips.push({ key: 'dominanceSide', subKey: filtersState.dominanceSide, label: `Dom. côté : ${filtersState.dominanceSide}` });
  }
  if (filtersState.dominanceAlignWithSignal) {
    chips.push({ key: 'dominanceAlignWithSignal', label: 'Dom. alignée SS' });
  }
  (filtersState.dominationPatterns || []).forEach(subKey => {
    chips.push({ key: 'dominationPatterns', subKey, label: `Structure : ${subKey}` });
  });
  (filtersState.opennessRegimes || []).forEach(subKey => {
    chips.push({ key: 'opennessRegimes', subKey, label: `Régime : ${subKey}` });
  });
  if (filtersState.favoriteSide && filtersState.favoriteSide !== 'ANY') {
    chips.push({ key: 'favoriteSide', subKey: filtersState.favoriteSide, label: `Favori : ${filtersState.favoriteSide}` });
  }
  if (filtersState.probabilityMarket && typeof filtersState.probabilityMin === 'number') {
    const def = PROBABILITY_MARKETS.find(m => m.id === filtersState.probabilityMarket);
    chips.push({
      key: 'probabilityMarket',
      subKey: filtersState.probabilityMarket,
      label: `Proba : ${def ? def.label : filtersState.probabilityMarket} ≥ ${Math.round(filtersState.probabilityMin * 100)}%`,
    });
  }
  (filtersState.streakMarkets || []).forEach(subKey => {
    const def = STREAK_MARKETS.find(m => m.id === subKey);
    chips.push({ key: 'streakMarkets', subKey, label: `Série : ${def ? def.label : subKey}` });
  });
  (filtersState.availableMarkets || []).forEach(subKey => {
    const def = AVAILABILITY_MARKETS.find(m => m.id === subKey);
    chips.push({ key: 'availableMarkets', subKey, label: `Dispo : ${def ? def.label : subKey}` });
  });
  if (filtersState.squadAlertsOnly) {
    chips.push({ key: 'squadAlertsOnly', label: 'Alertes effectif' });
  }
  if (filtersState.killSwitchActiveOnly) {
    chips.push({ key: 'killSwitchActiveOnly', label: 'Kill-Switch Actif' });
  }
  if (filtersState.hasBlockedMarketsOnly) {
    chips.push({ key: 'hasBlockedMarketsOnly', label: 'Restrictions Actives' });
  }
  if (filtersState.falseFavoriteAlertOnly) {
    chips.push({ key: 'falseFavoriteAlertOnly', label: 'Alerte Faux Favori' });
  }

  return chips;
}

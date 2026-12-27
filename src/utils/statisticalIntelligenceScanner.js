/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J2)
 * Statistical Scanner Pure Projection, Coherent Multi-Dimensional Filtering & Sorting
 *
 * Strictly read-only, shallow projections (no deep cloning of league bundles).
 * Preserves:
 * - Strict distinction between unloaded matches, errored matches, loaded matches, and filtered matches.
 * - Coherent signal-level matching (family + scope + graduation + origin must match the SAME signal record).
 * - Non-canonical Justice/Momentum statuses and fallback-zero flags preserved verbatim.
 * - Zero hardcoded dataset counts; zero predictive recalculation.
 */

import { SS3G_FAMILIES } from './statisticalIntelligenceLoader.js';
import {
  COMPARATIVE_COLOR_MODES,
  extractMatchFamilyMetricPair,
  resolveDynamicComparativeState
} from './statisticalIntelligenceMetricRegistry.js';

export const NATIVE_SUPER_SIGNAL_FLAGS = Object.freeze([
  'H_MINUS_25_ANNIHILATION',
  'U25_STERILE_DOMINATION',
  'O15_ELITE',
  'O_SHOTS_ELITE',
  'O_CORNERS_ELITE',
  'FAV_O25_STORM'
]);

export const REGIME_CROSS_PRESETS = Object.freeze([
  { id: 'ALL', label: 'Tous les croisements' },
  { id: 'HOME_UNDERVALUED_VS_AWAY_LUCKY', label: 'HOME UNDERVALUED × AWAY LUCKY' },
  { id: 'HOME_LUCKY_VS_AWAY_UNDERVALUED', label: 'HOME LUCKY × AWAY UNDERVALUED' },
  { id: 'ANY_DISCORDANT', label: 'Au moins un régime discordant (Justice ≠ Forme)' },
  { id: 'OPPOSITE_MOMENTUM_EXTREMES', label: 'Opposition extrême Momentum (FIRE/HOT × COLD/ICE)' },
  { id: 'ANY_FALLBACK_OR_NON_CANONICAL', label: 'Zéro de repli ou statut hors 15 combos' }
]);

export const INITIAL_SCANNER_FILTERS = Object.freeze({
  leaguePath: 'ALL',
  teamQuery: '',
  metricKind: 'contextual_estimator',
  colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE,
  family: 'ALL',
  scope: 'ALL',
  graduation: 'ALL',
  signalOrigin: 'ALL',
  nativeSignal: 'ALL',
  diagnosticAlert: 'ALL',
  justiceHome: 'ALL',
  justiceAway: 'ALL',
  momentumHome: 'ALL',
  momentumAway: 'ALL',
  comboHome: 'ALL',
  comboAway: 'ALL',
  regimeCross: 'ALL',
  captureCategory: 'ALL',
  sortBy: 'max_asymmetry',
  sortDir: 'desc'
});

const FAMILY_SET = new Set(SS3G_FAMILIES);

/**
 * Extracts the exact statistical families attached to ONE SuperSignalRecord.
 */
function extractSignalFamilies(signal) {
  const fams = new Set();
  const exprs = Array.isArray(signal?.statistical_expressions) ? signal.statistical_expressions : [];
  for (const expr of exprs) {
    if (FAMILY_SET.has(expr?.family)) {
      fams.add(expr.family);
    }
  }
  const sid = String(signal?.identity?.signal_id || '');
  if (fams.size === 0) {
    for (const fam of SS3G_FAMILIES) {
      if (sid.includes(`_${fam}_`) || sid.endsWith(`_${fam}`)) {
        fams.add(fam);
      }
    }
  }
  return [...fams];
}

function summarizeContextSide(sideCtx) {
  if (!sideCtx || typeof sideCtx !== 'object') {
    return {
      rawJustice: null,
      rawMomentum: null,
      combo: null,
      isCanonical15: false,
      macroRegime: null,
      isFallbackZeroJustice: false,
      isFallbackZeroMomentum: false,
      justiceZ: null,
      momentumScore: null,
      rankGlobal: null
    };
  }
  const rawJustice = sideCtx.raw_justice_status ?? null;
  const rawMomentum = sideCtx.raw_momentum_status ?? null;
  const combo =
    sideCtx.canonical_15_combo ||
    (rawJustice || rawMomentum ? `${rawJustice ?? 'MISSING'} + ${rawMomentum ?? 'MISSING'}` : null);
  return {
    rawJustice,
    rawMomentum,
    combo,
    isCanonical15: Boolean(sideCtx.is_canonical_15_combo),
    macroRegime: sideCtx.macro_regime_auxiliary ?? null,
    isFallbackZeroJustice: Boolean(sideCtx.is_fallback_zero_justice),
    isFallbackZeroMomentum: Boolean(sideCtx.is_fallback_zero_momentum),
    justiceZ: typeof sideCtx.justice_z_score === 'number' ? sideCtx.justice_z_score : null,
    momentumScore: typeof sideCtx.momentum_score === 'number' ? sideCtx.momentum_score : null,
    rankGlobal: Number.isInteger(sideCtx.rank_global) ? sideCtx.rank_global : null
  };
}

// Per-(ss3gMatch, ledgerRow, metricKind) nested WeakMap projection cache (J6-D).
// Guarantees zero stale provenance/capture/join fields if ledgerRow is replaced,
// bypasses cache when leagueError is present or ss3gMatch is unloaded, and
// auto-GCs completely on session/run reset (zero cross-session sharing).
const SCANNER_ROW_CACHE = new WeakMap();

/**
 * Builds a shallow, lightweight Scanner row for one match without cloning deep SS-3G objects.
 */
export function buildScannerRow(ledgerRow, ss3gMatch = null, { leagueError = null, metricKind = 'contextual_estimator' } = {}) {
  if (ss3gMatch && ledgerRow && !leagueError) {
    let byLedger = SCANNER_ROW_CACHE.get(ss3gMatch);
    if (!byLedger) {
      byLedger = new WeakMap();
      SCANNER_ROW_CACHE.set(ss3gMatch, byLedger);
    }
    let byMetric = byLedger.get(ledgerRow);
    if (!byMetric) {
      byMetric = new Map();
      byLedger.set(ledgerRow, byMetric);
    }
    const cached = byMetric.get(metricKind);
    if (cached) return cached;
    const built = buildScannerRowUncached(ledgerRow, ss3gMatch, { leagueError: null, metricKind });
    byMetric.set(metricKind, built);
    return built;
  }
  return buildScannerRowUncached(ledgerRow, ss3gMatch, { leagueError, metricKind });
}

function buildScannerRowUncached(ledgerRow, ss3gMatch = null, { leagueError = null, metricKind = 'contextual_estimator' } = {}) {
  const base = {
    matchId: ledgerRow.matchId,
    fixture: ledgerRow.fixture,
    league: ledgerRow.league,
    leaguePath: ledgerRow.leaguePath,
    kickoffUtc: ledgerRow.kickoffUtc,
    matchDate: ledgerRow.matchDate,
    captureCategory: ledgerRow.captureCategory,
    prospectiveAdmissible: ledgerRow.prospectiveAdmissible,
    joinStatus: ledgerRow.joinStatus,
    loadState: leagueError ? 'ERROR' : ss3gMatch ? 'LOADED' : 'UNLOADED',
    loadError: leagueError || null,
    killSwitchActive: Boolean(ledgerRow.coreMatch?.Risk_Management_Context?.Kill_Switch_Diagnostics?.active)
  };

  if (!ss3gMatch) {
    const coreNative = ledgerRow.coreMatch?.Super_Signals || {};
    const activeLegacyFlags = NATIVE_SUPER_SIGNAL_FLAGS.filter(k => Boolean(coreNative[k]));
    return {
      ...base,
      nativeFlags: coreNative,
      activeLegacyFlags,
      signals: [],
      l1Count: 0,
      l2Count: 0,
      l3Count: 0,
      nearMissCount: 0,
      hasNonLegacyL2: false,
      md1Alerts: [],
      md2Alerts: [],
      mixedOuFamilies: [],
      coexistingRegimes: [],
      context: { home: summarizeContextSide(null), away: summarizeContextSide(null) },
      metricsByFamily: null,
      maxAsymmetry: null,
      dominantFamily: null
    };
  }

  const qv = ss3gMatch.analyst_quick_view || {};
  const nativeFlags = ss3gMatch.native_super_signals_parity || {};
  const activeLegacyFlags = NATIVE_SUPER_SIGNAL_FLAGS.filter(k => Boolean(nativeFlags[k]));

  const rawSignals = Array.isArray(ss3gMatch.super_signals_enriched) ? ss3gMatch.super_signals_enriched : [];
  const signals = rawSignals.map(s => ({
    signalId: s.identity?.signal_id || '',
    origin: s.identity?.signal_origin || '',
    activationState: s.identity?.activation_state || '',
    active: Boolean(s.identity?.active),
    graduation: s.graduation_level || '',
    scope: s.orientation?.scope || '',
    mechanismTag: s.mechanism_tag || '',
    families: extractSignalFamilies(s)
  }));

  let l1Count = 0;
  let l2Count = 0;
  let l3Count = 0;
  let nearMissCount = 0;
  let hasNonLegacyL2 = false;
  for (const s of signals) {
    if (s.graduation === 'L1_REMARKABLE_STRUCTURE') l1Count += 1;
    if (s.graduation === 'L2_CANDIDATE_SUPER_SIGNAL') {
      l2Count += 1;
      if (s.origin !== 'LEGACY_ENRICHED') hasNonLegacyL2 = true;
    }
    if (s.graduation === 'L3_QUALIFIED_SUPER_SIGNAL') l3Count += 1;
    if (s.activationState === 'NEAR_MISS_WITNESS') nearMissCount += 1;
  }

  const metricsByFamily = {};
  let maxAsymmetry = -1;
  let dominantFamily = null;
  for (const fam of SS3G_FAMILIES) {
    const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, metricKind);
    metricsByFamily[fam] = pair;
    if (pair.relativeAsymmetry !== null) {
      const absAsym = Math.abs(pair.relativeAsymmetry);
      if (absAsym > maxAsymmetry) {
        maxAsymmetry = absAsym;
        dominantFamily = fam;
      }
    }
  }

  const cc = ss3gMatch.contextual_confrontation || {};
  return {
    ...base,
    killSwitchActive: Boolean(ss3gMatch.kill_switch_active),
    nativeFlags,
    activeLegacyFlags,
    signals,
    l1Count,
    l2Count,
    l3Count,
    nearMissCount,
    hasNonLegacyL2,
    md1Alerts: Array.isArray(qv.b1_saturation_alerts) ? qv.b1_saturation_alerts : [],
    md2Alerts: Array.isArray(qv.total_cancellation_alerts) ? qv.total_cancellation_alerts : [],
    mixedOuFamilies: Array.isArray(qv.mixed_over_under_families) ? qv.mixed_over_under_families : [],
    coexistingRegimes: Array.isArray(qv.coexisting_global_regimes) ? qv.coexisting_global_regimes : [],
    context: {
      home: summarizeContextSide(cc.home),
      away: summarizeContextSide(cc.away)
    },
    metricsByFamily,
    maxAsymmetry: maxAsymmetry >= 0 ? maxAsymmetry : null,
    dominantFamily
  };
}

/**
 * Projects all ledger matches into Scanner rows using currently loaded league bundles.
 */
export function buildScannerRows(ledgerRows = [], loadedLeagues = {}, leagueErrors = {}, metricKind = 'contextual_estimator') {
  return (Array.isArray(ledgerRows) ? ledgerRows : []).map(ledgerRow => {
    const err = ledgerRow.leaguePath ? leagueErrors[ledgerRow.leaguePath] || null : null;
    const bundle = ledgerRow.leaguePath ? loadedLeagues[ledgerRow.leaguePath] || null : null;
    const ss3gMatch = bundle?.byMatchId?.get(ledgerRow.matchId) || null;
    return buildScannerRow(ledgerRow, ss3gMatch, { leagueError: err, metricKind });
  });
}

function signalMatchesActiveCriteria(sig, { family, scope, graduation, signalOrigin }) {
  if (family !== 'ALL' && !sig.families.includes(family)) return false;
  if (scope !== 'ALL' && sig.scope !== scope) return false;
  if (signalOrigin !== 'ALL' && sig.origin !== signalOrigin) return false;
  if (graduation === 'L2' && sig.graduation !== 'L2_CANDIDATE_SUPER_SIGNAL') return false;
  if (graduation === 'L1' && sig.graduation !== 'L1_REMARKABLE_STRUCTURE') return false;
  if (graduation === 'L3' && sig.graduation !== 'L3_QUALIFIED_SUPER_SIGNAL') return false;
  if (graduation === 'NEAR_MISS' && sig.activationState !== 'NEAR_MISS_WITNESS') return false;
  if (
    graduation === 'NO_LEGACY_WITH_L2' &&
    !(sig.origin !== 'LEGACY_ENRICHED' && sig.graduation === 'L2_CANDIDATE_SUPER_SIGNAL')
  ) {
    return false;
  }
  return true;
}

function matchesJusticeFilter(sideCtx, filterVal) {
  if (filterVal === 'ALL') return true;
  if (filterVal === 'FALLBACK_ZERO') return sideCtx.isFallbackZeroJustice;
  if (filterVal === 'NON_CANONICAL') return !sideCtx.isCanonical15;
  return sideCtx.rawJustice === filterVal;
}

function matchesMomentumFilter(sideCtx, filterVal) {
  if (filterVal === 'ALL') return true;
  if (filterVal === 'FALLBACK_ZERO') return sideCtx.isFallbackZeroMomentum;
  return sideCtx.rawMomentum === filterVal;
}

function matchesRegimeCross(context, regimeCross) {
  if (!regimeCross || regimeCross === 'ALL') return true;
  const h = context.home;
  const a = context.away;
  if (regimeCross === 'HOME_UNDERVALUED_VS_AWAY_LUCKY') {
    return h.rawJustice === 'UNDERVALUED' && a.rawJustice === 'LUCKY';
  }
  if (regimeCross === 'HOME_LUCKY_VS_AWAY_UNDERVALUED') {
    return h.rawJustice === 'LUCKY' && a.rawJustice === 'UNDERVALUED';
  }
  if (regimeCross === 'ANY_DISCORDANT') {
    return (
      String(h.macroRegime || '').startsWith('DISCORDANT_') ||
      String(a.macroRegime || '').startsWith('DISCORDANT_')
    );
  }
  if (regimeCross === 'OPPOSITE_MOMENTUM_EXTREMES') {
    const pos = new Set(['FIRE', 'HOT']);
    const neg = new Set(['COLD', 'ICE']);
    return (
      (pos.has(h.rawMomentum) && neg.has(a.rawMomentum)) ||
      (neg.has(h.rawMomentum) && pos.has(a.rawMomentum))
    );
  }
  if (regimeCross === 'ANY_FALLBACK_OR_NON_CANONICAL') {
    return (
      h.isFallbackZeroJustice ||
      h.isFallbackZeroMomentum ||
      !h.isCanonical15 ||
      a.isFallbackZeroJustice ||
      a.isFallbackZeroMomentum ||
      !a.isCanonical15
    );
  }
  // Exact macro-regime pair match "HOME_MACRO × AWAY_MACRO"
  if (regimeCross.includes(' × ')) {
    const [expH, expA] = regimeCross.split(' × ');
    return h.macroRegime === expH && a.macroRegime === expA;
  }
  return true;
}

function matchesDiagnosticFilter(row, { diagnosticAlert, family, scope }) {
  if (diagnosticAlert === 'ALL') return true;
  if (diagnosticAlert === 'KILL_SWITCH') return row.killSwitchActive;

  if (diagnosticAlert === 'MD1_SATURATION') {
    return row.md1Alerts.some(tag => {
      const [tagFam, tagSide] = String(tag).split(':');
      if (family !== 'ALL' && tagFam !== family) return false;
      if ((scope === 'HOME' || scope === 'AWAY') && tagSide !== scope) return false;
      return true;
    });
  }
  if (diagnosticAlert === 'MD2_CANCELLATION') {
    return family === 'ALL' ? row.md2Alerts.length > 0 : row.md2Alerts.includes(family);
  }
  if (diagnosticAlert === 'MIXED_OU') {
    return family === 'ALL' ? row.mixedOuFamilies.length > 0 : row.mixedOuFamilies.includes(family);
  }
  return true;
}

/**
 * Coherently filters and sorts Scanner rows while explicitly distinguishing:
 * total, loaded valid, unloaded, errored, and filter-matching rows.
 */
export function filterAndSortScannerRows(allRows = [], rawFilters = INITIAL_SCANNER_FILTERS) {
  const filters = { ...INITIAL_SCANNER_FILTERS, ...(rawFilters || {}) };
  const q = String(filters.teamQuery || '').trim().toLowerCase();

  const matchesLedgerLevel = row => {
    if (filters.leaguePath !== 'ALL' && row.leaguePath !== filters.leaguePath) return false;
    if (filters.captureCategory !== 'ALL' && row.captureCategory !== filters.captureCategory) return false;
    if (q && !row.fixture.toLowerCase().includes(q) && !row.league.toLowerCase().includes(q)) return false;
    return true;
  };

  const hasSignalLevelFilter =
    filters.graduation !== 'ALL' ||
    filters.signalOrigin !== 'ALL' ||
    filters.scope !== 'ALL';

  const loadedRows = [];
  const unloadedRows = [];
  const errorRows = [];
  const unloadedMatchingScope = [];

  for (const row of allRows) {
    if (row.loadState === 'LOADED') {
      loadedRows.push(row);
    } else if (row.loadState === 'ERROR') {
      errorRows.push(row);
    } else {
      unloadedRows.push(row);
      if (matchesLedgerLevel(row)) unloadedMatchingScope.push(row);
    }
  }

  const matchedRows = loadedRows.filter(row => {
    if (!matchesLedgerLevel(row)) return false;

    // Native 6-flag filter
    if (filters.nativeSignal === 'ANY_LEGACY' && row.activeLegacyFlags.length === 0) return false;
    if (filters.nativeSignal === 'ZERO_LEGACY' && row.activeLegacyFlags.length > 0) return false;
    if (
      filters.nativeSignal !== 'ALL' &&
      filters.nativeSignal !== 'ANY_LEGACY' &&
      filters.nativeSignal !== 'ZERO_LEGACY' &&
      !row.nativeFlags[filters.nativeSignal]
    ) {
      return false;
    }

    if (filters.graduation === 'NO_LEGACY_WITH_L2' && row.activeLegacyFlags.length > 0) {
      return false;
    }

    // Coherent signal-record matching: ONE signal must simultaneously satisfy family + scope + graduation + origin!
    if (hasSignalLevelFilter) {
      const ok = row.signals.some(sig =>
        signalMatchesActiveCriteria(sig, {
          family: filters.family,
          scope: filters.scope,
          graduation: filters.graduation,
          signalOrigin: filters.signalOrigin
        })
      );
      if (!ok) return false;
    }

    // Diagnostic filter (also coherent with family and side scope!)
    if (!matchesDiagnosticFilter(row, filters)) return false;

    // Justice / Momentum / Combos / Cross-Regimes
    if (!matchesJusticeFilter(row.context.home, filters.justiceHome)) return false;
    if (!matchesJusticeFilter(row.context.away, filters.justiceAway)) return false;
    if (!matchesMomentumFilter(row.context.home, filters.momentumHome)) return false;
    if (!matchesMomentumFilter(row.context.away, filters.momentumAway)) return false;
    if (filters.comboHome !== 'ALL' && row.context.home.combo !== filters.comboHome) return false;
    if (filters.comboAway !== 'ALL' && row.context.away.combo !== filters.comboAway) return false;
    if (!matchesRegimeCross(row.context, filters.regimeCross)) return false;

    return true;
  });

  // Deterministic sort
  // Cross-family `max_asymmetry` uses dimensionless |H - A| / (|H| + |A|) in [0, 1] across the 4 nonnegative families.
  const dir = filters.sortDir === 'asc' ? 1 : -1;
  const activeFamily = filters.family !== 'ALL' ? filters.family : 'SHOTS';

  const sortValue = row => {
    switch (filters.sortBy) {
      case 'l2_count':
        return row.l2Count;
      case 'family_asymmetry': {
        const a = row.metricsByFamily?.[activeFamily]?.relativeAsymmetry;
        return a !== null && a !== undefined ? Math.abs(a) : -1;
      }
      case 'family_global': {
        const g = row.metricsByFamily?.[activeFamily]?.globalValue;
        return g !== null && g !== undefined ? g : -1;
      }
      case 'kickoff':
        return row.kickoffUtc || '';
      case 'league':
        return row.league || '';
      case 'max_asymmetry':
      default:
        return row.maxAsymmetry !== null ? row.maxAsymmetry : -1;
    }
  };

  matchedRows.sort((a, b) => {
    const va = sortValue(a);
    const vb = sortValue(b);
    if (typeof va === 'string' && typeof vb === 'string') {
      const cmp = va.localeCompare(vb);
      if (cmp !== 0) return cmp * dir;
    } else if (va !== vb) {
      return (va - vb) * dir;
    }
    return a.matchId.localeCompare(b.matchId);
  });

  return {
    matchedRows,
    counts: {
      totalMatches: allRows.length,
      loadedValid: loadedRows.length,
      unloaded: unloadedRows.length,
      unloadedInScope: unloadedMatchingScope.length,
      errored: errorRows.length,
      filteredMatches: matchedRows.length
    }
  };
}

/**
 * Dynamically extracts distinct Justice, Momentum, Combo, and Macro-Regime options from loaded rows,
 * preserving non-canonical statuses verbatim.
 */
export function extractContextFilterOptions(rows = []) {
  const justiceSet = new Set();
  const momentumSet = new Set();
  const comboSet = new Set();
  const macroPairSet = new Set();

  for (const row of rows) {
    if (row.loadState !== 'LOADED') continue;
    for (const side of ['home', 'away']) {
      const sc = row.context[side];
      if (sc.rawJustice) justiceSet.add(sc.rawJustice);
      if (sc.rawMomentum) momentumSet.add(sc.rawMomentum);
      if (sc.combo) comboSet.add(sc.combo);
    }
    if (row.context.home.macroRegime && row.context.away.macroRegime) {
      macroPairSet.add(`${row.context.home.macroRegime} × ${row.context.away.macroRegime}`);
    }
  }

  return {
    justices: [...justiceSet].sort(),
    momentums: [...momentumSet].sort(),
    combos: [...comboSet].sort(),
    macroPairs: [...macroPairSet].sort()
  };
}

/**
 * Computes exact parity summary strictly from currently loaded rows (no hardcoded constants).
 */
export function computeScannerParitySummary(rows = []) {
  const loaded = rows.filter(r => r.loadState === 'LOADED');
  let md1Matches = 0;
  let md2Matches = 0;
  let mixedOuMatches = 0;
  let l2Matches = 0;
  let nearMissMatches = 0;
  let zeroLegacyMatches = 0;
  let zeroLegacyWithL2Matches = 0;

  for (const r of loaded) {
    if (r.md1Alerts.length > 0) md1Matches += 1;
    if (r.md2Alerts.length > 0) md2Matches += 1;
    if (r.mixedOuFamilies.length > 0) mixedOuMatches += 1;
    if (r.l2Count > 0) l2Matches += 1;
    if (r.nearMissCount > 0) nearMissMatches += 1;
    if (r.activeLegacyFlags.length === 0) {
      zeroLegacyMatches += 1;
      if (r.hasNonLegacyL2) zeroLegacyWithL2Matches += 1;
    }
  }

  return {
    loadedMatches: loaded.length,
    md1Matches,
    md2Matches,
    mixedOuMatches,
    l2Matches,
    nearMissMatches,
    zeroLegacyMatches,
    zeroLegacyWithL2Matches
  };
}

export function countActiveScannerFilters(filters) {
  if (!filters) return 0;
  const ignore = new Set(['metricKind', 'colorMode', 'sortBy', 'sortDir']);
  let count = 0;
  for (const [k, defVal] of Object.entries(INITIAL_SCANNER_FILTERS)) {
    if (ignore.has(k)) continue;
    if (filters[k] !== defVal) count += 1;
  }
  return count;
}

export function evaluateRowFamilyComparison(row, family, colorMode) {
  const pair = row?.metricsByFamily?.[family];
  if (!pair) return null;
  const state = resolveDynamicComparativeState({
    homeValue: pair.homeValue,
    awayValue: pair.awayValue,
    homeRef: pair.homeRef,
    awayRef: pair.awayRef,
    orientation: pair.meta?.orientation,
    colorMode,
    hasContradiction: pair.hasContradiction,
    contradictionReasons: pair.contradictionReasons
  });
  return { pair, state, diagnosticAlerts: pair.diagnosticAlerts || [] };
}

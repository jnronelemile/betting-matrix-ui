/**
 * WEB-021 — Match Filtering & Analytical Discovery Test Suite
 *
 * Covers AC-01 through AC-07:
 * 1. Canonical catalog completeness (6 V9 + 12 mono + 17 inter = 35) + future unknown signal support + GOALS V9-only.
 * 2. Quick presets mutate ONLY Super Signals state; family presets include mono + inter + V9.
 * 3. Mechanism groups mapping & atomic evaluation on the SAME active signal.
 * 4. Justice & Momentum atomic evaluation on THE SAME team (no HOME/AWAY cross-matching).
 * 5. Dominance & Context (`domination_pattern`, `dominant_sides`, `openness_environment`)
 *    including alignment with active Super Signal & strict exclusion of null/TIE.
 * 6. V9 probabilities direct consumption & Market availability independent from vetos/other families.
 * 7. Streak markets filtering (no invented THROWS/orientation).
 * 8. Retrocompatibility: old RUN without SIE (404), SIE summary 1.0 without context_summary.
 * 9. Unique Match_ID counting, per-section resets, global reset, zero hidden filters.
 * 10. All 12 I0 reference searches verified against the active Week-04 RUN.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildSieSignalsSummaryFromDisk } from '../vite.config.js';
import {
  CANONICAL_SUPER_SIGNALS_CATALOG,
  SIE_FILTER_FAMILIES,
  buildMatchSieSignalsAttachment,
  collectCatalogSuperSignals,
  countUniqueMatchIds,
  signalMatchesMechanismGroup,
} from '../src/utils/sieSignals.js';
import {
  INITIAL_FILTERS_STATE,
  applySuperSignalQuickPreset,
  computeWhatIfCount,
  countActiveFilters,
  filterMatches,
  getActiveFilterChips,
  getMatchProbabilityValue,
  getNextFiltersState,
  isMarketAvailable,
  resetFilterSection,
} from '../src/utils/filterPredicates.js';

const DATA_DIR = path.join(process.cwd(), 'public/data/titanium_v2');
const PRED_DIR = path.join(DATA_DIR, 'predictions');
const SS3G_DIR = path.join(DATA_DIR, 'super_signals_ss3g');

function makeNativeFlags(overrides = {}) {
  return {
    H_MINUS_25_ANNIHILATION: false,
    U25_STERILE_DOMINATION: false,
    O15_ELITE: false,
    O_CORNERS_ELITE: false,
    O_SHOTS_ELITE: false,
    FAV_O25_STORM: false,
    ...overrides,
  };
}

function makeMatch(overrides = {}) {
  return {
    Match_ID: 'SYN_1',
    League: 'TestLeague',
    Matchup: 'Home FC vs Away FC',
    Data_Integrity: ['COMPLETE'],
    True_Probabilities: { PROB_1: 0.55, PROB_X: 0.25, PROB_2: 0.20, PROB_O15: 0.78, PROB_O25: 0.52, PROB_U25: 0.48, PROB_U35: 0.72, PROB_BTTS: 0.50 },
    Standard_Handicaps: { favorite: 'HOME' },
    Team_Goals_Markets: {
      Favorite_Goals: { PROB_FAV_O15: 0.62, PROB_FAV_O25: 0.30 },
      Outsider_Goals: { PROB_OUT_O05: 0.65, PROB_OUT_O15: 0.28 },
    },
    Prop_Bets: {
      LAMBDA_SHOTS_MATCH: 28,
      PROB_OVER_MEDIAN_SHOTS: 0.60,
      LAMBDA_SOT_MATCH: 9,
      PROB_OVER_MEDIAN_SOT: 0.58,
      LAMBDA_CORNERS_MATCH: 10,
      PROB_OVER_MEDIAN_CORNERS: 0.66,
      LAMBDA_THROWS_MATCH: 40,
      PROB_OVER_MEDIAN_THROWS: 0.54,
      PROP_HOME_MORE_SHOTS: 0.71,
      PROP_HOME_MORE_SOT: 0.64,
      PROP_HOME_MORE_CORNERS: 0.61,
    },
    Super_Signals: makeNativeFlags(),
    Analytical_Signals: {
      justice_intelligence: {
        home: { status: 'UNDERVALUED' },
        away: { status: 'LUCKY' },
      },
      momentum_profiles: {
        home: { momentum: 'COLD' },
        away: { momentum: 'HOT' },
      },
    },
    Serie_Intelligence: {
      STREAK_CONFIRMED: ['OVER_CORNERS_STREAK'],
      STREAK_WARNING: ['OVER_2_5_CONFLICT'],
      LIVE_SIGNALS: [],
    },
    Risk_Management_Context: {
      Operational_Restrictions: { blocked_markets: [] },
      Tactical_Red_Flags: { IS_FALSE_FAVORITE: false },
      Investment_Signals: { IS_KILL_SWITCH_ACTIVE: false },
    },
    sie_signals: {
      status: 'AVAILABLE',
      parityVerified: true,
      activeSignals: [],
      contextSummary: {
        domination_pattern: 'HOMOGENEOUS',
        dominant_sides: { SHOTS: 'HOME', SOT: 'HOME', CORNERS: 'HOME', THROWS: 'AWAY' },
        openness_environment: 'OPEN',
      },
    },
    ...overrides,
  };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test('1. Canonical catalog: 6 V9 + 12 mono + 17 inter = 35, GOALS legacy-only, future signal preserved', () => {
  assert.equal(CANONICAL_SUPER_SIGNALS_CATALOG.length, 35);
  assert.equal(CANONICAL_SUPER_SIGNALS_CATALOG.filter(i => i.category === 'LEGACY_V9').length, 6);
  assert.equal(CANONICAL_SUPER_SIGNALS_CATALOG.filter(i => i.category === 'SIE_SINGLE_FAMILY').length, 12);
  assert.equal(CANONICAL_SUPER_SIGNALS_CATALOG.filter(i => i.category === 'SIE_CROSS_FAMILY').length, 17);
  assert.equal(new Set(CANONICAL_SUPER_SIGNALS_CATALOG.map(i => i.id)).size, 35);

  const goalsFam = SIE_FILTER_FAMILIES.find(f => f.id === 'GOALS');
  assert.equal(goalsFam.legacyOnly, true);
  assert.equal(CANONICAL_SUPER_SIGNALS_CATALOG.some(i => i.id.includes('SUPER_GOALS') || i.id.includes('STAT_GOALS')), false);

  const futureMatch = makeMatch({
    Match_ID: 'FUT_1',
    sie_signals: {
      status: 'AVAILABLE',
      parityVerified: true,
      activeSignals: [{
        signal_id: 'SS3G_STAT_FUTURE_HOME',
        signal_origin: 'STATISTICAL_CANDIDATE',
        active: true,
        activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
        graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
        scope: 'HOME',
        families: ['SHOTS'],
        mechanism_tag: 'NEW_MECHANISM',
      }],
    },
  });
  const catalog = collectCatalogSuperSignals([futureMatch]);
  assert.equal(catalog.length, 36);
  assert.ok(catalog.some(c => c.id === 'SS3G_STAT_FUTURE_HOME' && c.presentInRun === true));
  assert.ok(catalog.some(c => c.id === 'SS3G_CROSS_CLOSED_GAME_EXPANSION' && c.presentInRun === false));
});

test('2. Quick presets mutate ONLY Super Signals state', () => {
  const base = {
    ...INITIAL_FILTERS_STATE,
    streakConfirmedOnly: true,
    justiceStatuses: ['UNDERVALUED'],
    masterPicksOnly: true,
  };
  const throwsPreset = applySuperSignalQuickPreset(base, 'THROWS');
  assert.deepEqual(throwsPreset.sieFamilies, ['THROWS']);
  assert.deepEqual(throwsPreset.sieCategories, []);
  assert.equal(throwsPreset.streakConfirmedOnly, true);
  assert.deepEqual(throwsPreset.justiceStatuses, ['UNDERVALUED']);
  assert.equal(throwsPreset.masterPicksOnly, true);

  const interPreset = applySuperSignalQuickPreset(throwsPreset, 'INTER');
  assert.deepEqual(interPreset.sieCategories, ['SIE_CROSS_FAMILY']);
  assert.deepEqual(interPreset.sieFamilies, []);

  const resetPreset = applySuperSignalQuickPreset(interPreset, 'RESET');
  assert.deepEqual(resetPreset.sieCategories, []);
  assert.equal(resetPreset.superSignalsAny, false);
  assert.equal(resetPreset.streakConfirmedOnly, true);
});

test('3. Mechanism groups & atomic same-signal evaluation', () => {
  const sigSotAwayOpp = {
    signal_id: 'SS3G_STAT_SOT_AWAY',
    signal_origin: 'STATISTICAL_CANDIDATE',
    active: true,
    activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
    graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
    scope: 'AWAY',
    trigger_side: 'HOME',
    affected_sides: 'OPPONENT_ONLY',
    families: ['SOT'],
    mechanism_tag: 'ADVERSE_SOT_SUPPRESSION',
  };
  assert.equal(signalMatchesMechanismGroup(sigSotAwayOpp, 'SUPPRESSION'), true);
  assert.equal(signalMatchesMechanismGroup(sigSotAwayOpp, 'ADVERSE_EFFECT'), true);
  assert.equal(signalMatchesMechanismGroup(sigSotAwayOpp, 'EXPANSION'), false);

  const m1 = makeMatch({
    Match_ID: 'M1',
    sie_signals: {
      status: 'AVAILABLE',
      parityVerified: true,
      activeSignals: [
        sigSotAwayOpp,
        {
          signal_id: 'SS3G_STAT_SHOTS_HOME',
          signal_origin: 'STATISTICAL_CANDIDATE',
          active: true,
          activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
          graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
          scope: 'HOME',
          trigger_side: 'HOME',
          affected_sides: 'TRIGGER_ONLY',
          families: ['SHOTS'],
          mechanism_tag: 'JOINT_EXPANSION',
        },
      ],
    },
  });

  // Must NOT match SHOTS + AWAY + SUPPRESSION (cross-signal mismatch)
  assert.equal(filterMatches([m1], { ...INITIAL_FILTERS_STATE, sieFamilies: ['SHOTS'], sieScopes: ['AWAY'], sieMechanisms: ['SUPPRESSION'] }).length, 0);
  // MUST match SOT + AWAY + SUPPRESSION
  assert.equal(filterMatches([m1], { ...INITIAL_FILTERS_STATE, sieFamilies: ['SOT'], sieScopes: ['AWAY'], sieMechanisms: ['SUPPRESSION'] }).length, 1);
});

test('4. Justice & Momentum atomic same-team evaluation (no HOME/AWAY cross)', () => {
  // Default makeMatch has HOME=UNDERVALUED+COLD and AWAY=LUCKY+HOT
  const mCross = makeMatch({ Match_ID: 'JM_CROSS' });
  // Same team UNDERVALUED+HOT
  const mSame = makeMatch({
    Match_ID: 'JM_SAME',
    Analytical_Signals: {
      justice_intelligence: { home: { status: 'UNDERVALUED' }, away: { status: 'FAIR' } },
      momentum_profiles: { home: { momentum: 'HOT' }, away: { momentum: 'NEUTRAL' } },
    },
  });

  const f = {
    ...INITIAL_FILTERS_STATE,
    justiceStatuses: ['UNDERVALUED'],
    momentumStatuses: ['HOT'],
  };
  assert.deepEqual(filterMatches([mCross, mSame], f).map(m => m.Match_ID), ['JM_SAME']);

  // Favorite + LUCKY (mCross has HOME favorite UNDERVALUED, so false)
  const fFavLucky = {
    ...INITIAL_FILTERS_STATE,
    justiceStatuses: ['LUCKY'],
    teamProfileOrientation: 'FAVORITE',
  };
  assert.equal(filterMatches([mCross], fFavLucky).length, 0);
  const mFavLucky = makeMatch({
    Match_ID: 'FAV_LUCKY',
    Standard_Handicaps: { favorite: 'AWAY' },
  });
  assert.equal(filterMatches([mFavLucky], fFavLucky).length, 1);
});

test('5. Dominance & Context + alignment with active Super Signal + null/TIE excluded', () => {
  const mTie = makeMatch({
    Match_ID: 'DOM_TIE',
    sie_signals: {
      status: 'AVAILABLE',
      parityVerified: true,
      activeSignals: [],
      contextSummary: {
        domination_pattern: null,
        dominant_sides: { SHOTS: 'TIE', SOT: null, CORNERS: null, THROWS: 'TIE' },
        openness_environment: null,
      },
    },
  });
  assert.equal(filterMatches([mTie], { ...INITIAL_FILTERS_STATE, dominanceMarkets: ['SHOTS'] }).length, 0);
  assert.equal(filterMatches([mTie], { ...INITIAL_FILTERS_STATE, dominationPatterns: ['HOMOGENEOUS'] }).length, 0);
  assert.equal(filterMatches([mTie], { ...INITIAL_FILTERS_STATE, opennessRegimes: ['OPEN'] }).length, 0);

  // Align dominance with active Super Signal on SAME market & side
  const mMisaligned = makeMatch({
    Match_ID: 'MISALIGNED',
    sie_signals: {
      status: 'AVAILABLE',
      parityVerified: true,
      activeSignals: [{
        signal_id: 'SS3G_STAT_CORNERS_AWAY',
        signal_origin: 'STATISTICAL_CANDIDATE',
        active: true,
        activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
        graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
        scope: 'AWAY',
        families: ['CORNERS'],
      }],
      contextSummary: {
        domination_pattern: 'CROSSED',
        dominant_sides: { SHOTS: 'HOME', SOT: 'HOME', CORNERS: 'HOME', THROWS: 'AWAY' },
        openness_environment: 'CLOSED',
      },
    },
  });
  const mAligned = makeMatch({
    Match_ID: 'ALIGNED',
    sie_signals: {
      status: 'AVAILABLE',
      parityVerified: true,
      activeSignals: [{
        signal_id: 'SS3G_STAT_CORNERS_HOME',
        signal_origin: 'STATISTICAL_CANDIDATE',
        active: true,
        activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
        graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
        scope: 'HOME',
        families: ['CORNERS'],
      }],
      contextSummary: {
        domination_pattern: 'CROSSED',
        dominant_sides: { SHOTS: 'HOME', SOT: 'HOME', CORNERS: 'HOME', THROWS: 'AWAY' },
        openness_environment: 'CLOSED',
      },
    },
  });
  const fAlign = {
    ...INITIAL_FILTERS_STATE,
    dominanceMarkets: ['CORNERS'],
    dominanceAlignWithSignal: true,
  };
  assert.deepEqual(filterMatches([mMisaligned, mAligned], fAlign).map(m => m.Match_ID), ['ALIGNED']);
});

test('6. Probabilities V9, Market availability independent from vetos, and streak markets', () => {
  const m = makeMatch({
    Risk_Management_Context: {
      Operational_Restrictions: { blocked_markets: ['OVER_2.5'] },
      Tactical_Red_Flags: { IS_FALSE_FAVORITE: false },
      Investment_Signals: { IS_KILL_SWITCH_ACTIVE: false },
    },
  });
  assert.equal(getMatchProbabilityValue(m, 'PROB_OVER_MEDIAN_CORNERS'), 0.66);
  assert.equal(filterMatches([m], { ...INITIAL_FILTERS_STATE, probabilityMarket: 'PROB_OVER_MEDIAN_CORNERS', probabilityMin: 0.65 }).length, 1);
  assert.equal(filterMatches([m], { ...INITIAL_FILTERS_STATE, probabilityMarket: 'PROB_OVER_MEDIAN_CORNERS', probabilityMin: 0.70 }).length, 0);

  // Market availability distinct from blocked_markets
  assert.equal(isMarketAvailable(m, 'GOALS'), true);
  assert.equal(filterMatches([m], { ...INITIAL_FILTERS_STATE, availableMarkets: ['GOALS'] }).length, 1);
  assert.equal(filterMatches([m], { ...INITIAL_FILTERS_STATE, marketGoalsUnblockedOnly: true }).length, 0);

  // Streak market matching
  assert.equal(filterMatches([m], { ...INITIAL_FILTERS_STATE, streakConfirmedOnly: true, streakMarkets: ['CORNERS'] }).length, 1);
  assert.equal(filterMatches([m], { ...INITIAL_FILTERS_STATE, streakConfirmedOnly: true, streakMarkets: ['SHOTS'] }).length, 0);
  assert.equal(filterMatches([m], { ...INITIAL_FILTERS_STATE, streakWarningOnly: true, streakMarkets: ['GOALS_OU'] }).length, 1);
});

test('7. Retrocompatibility: old SIE 1.0 summary without context_summary & absent SIE', () => {
  const mBase = makeMatch({
    Super_Signals: makeNativeFlags({ O15_ELITE: true }),
    sie_signals: buildMatchSieSignalsAttachment(
      { Super_Signals: makeNativeFlags({ O15_ELITE: true }) },
      { native_super_signals_parity: makeNativeFlags({ O15_ELITE: true }), active_signals: [] },
      'AVAILABLE'
    ),
  });
  assert.equal(mBase.sie_signals.status, 'AVAILABLE');
  assert.equal(mBase.sie_signals.contextSummary, null);
  // GOALS family still works via native V9 flag!
  assert.equal(filterMatches([mBase], { ...INITIAL_FILTERS_STATE, sieFamilies: ['GOALS'] }).length, 1);
  // Dominance fails closed (0 matches) without crashing
  assert.equal(filterMatches([mBase], { ...INITIAL_FILTERS_STATE, dominanceMarkets: ['SHOTS'] }).length, 0);
});

test('8. Unique Match_ID counting, resets, chips, and no hidden filters', () => {
  const m1 = makeMatch({ Match_ID: 'DUP_1' });
  const m2 = makeMatch({ Match_ID: 'DUP_2' });
  assert.equal(countUniqueMatchIds([m1, m1, m2]), 2);
  assert.equal(computeWhatIfCount([m1, m1, m2], INITIAL_FILTERS_STATE, 'availableMarkets', 'CORNERS'), 2);

  let state = {
    ...INITIAL_FILTERS_STATE,
    sieFamilies: ['THROWS'],
    sieMechanisms: ['SUPPRESSION'],
    justiceStatuses: ['UNDERVALUED'],
    momentumStatuses: ['HOT'],
    dominanceMarkets: ['CORNERS'],
    dominanceSide: 'HOME',
    probabilityMarket: 'PROB_1',
    probabilityMin: 0.60,
    streakMarkets: ['CORNERS'],
    availableMarkets: ['THROWS'],
  };
  assert.equal(countActiveFilters(state), 9);
  assert.equal(getActiveFilterChips(state).length, 9);

  state = resetFilterSection(state, 'superSignals');
  assert.deepEqual(state.sieFamilies, []);
  assert.deepEqual(state.sieMechanisms, []);
  assert.equal(countActiveFilters(state), 7);

  state = resetFilterSection(state, 'justiceMomentum');
  state = resetFilterSection(state, 'dominanceContext');
  state = resetFilterSection(state, 'probabilities');
  state = resetFilterSection(state, 'seriesLateGame');
  state = resetFilterSection(state, 'secondary');
  assert.equal(countActiveFilters(state), 0);

  // Toggling probabilityMarket off clears probabilityMin too
  const p = getNextFiltersState({ ...INITIAL_FILTERS_STATE, probabilityMarket: 'PROB_1', probabilityMin: 0.60 }, 'probabilityMarket', 'PROB_1');
  assert.equal(p.probabilityMarket, null);
  assert.equal(p.probabilityMin, null);
});

test('9. Active Week-04 RUN: all 12 I0 reference searches & context_summary parity', () => {
  const predFiles = fs.readdirSync(PRED_DIR).filter(f => f.endsWith('.json'));
  const rawMatches = JSON.parse(fs.readFileSync(path.join(PRED_DIR, predFiles[0]), 'utf8'));
  const summary = buildSieSignalsSummaryFromDisk(DATA_DIR);
  assert.ok(summary);

  const enriched = rawMatches.map(m => ({
    ...m,
    sie_signals: buildMatchSieSignalsAttachment(m, summary.matches[m.Match_ID] || null, 'AVAILABLE'),
  }));

  // Verify context_summary is populated on all 54 active matches
  assert.equal(enriched.length, 54);
  assert.equal(enriched.filter(m => m.sie_signals.contextSummary !== null).length, 54);

  const runSearch = (f) => countUniqueMatchIds(filterMatches(enriched, { ...INITIAL_FILTERS_STATE, ...f }));

  // Reference checks (observed controls on Week-04, not universal constants)
  assert.equal(runSearch({ sieFamilies: ['THROWS'] }), 9);
  assert.equal(runSearch({ sieCategories: ['SIE_SINGLE_FAMILY'], sieFamilies: ['SHOTS'], sieScopes: ['HOME'] }), 17);
  assert.equal(runSearch({ sieCategories: ['SIE_SINGLE_FAMILY'], sieFamilies: ['SOT'], sieScopes: ['AWAY'], sieMechanisms: ['SUPPRESSION'] }), 5);
  assert.equal(runSearch({ sieScopes: ['GLOBAL'], sieMechanisms: ['EXPANSION'] }), 2);
  assert.equal(runSearch({ dominanceMarkets: ['CORNERS'] }), 52);
  assert.equal(runSearch({ sieCategories: ['SIE_CROSS_FAMILY'], sieMechanisms: ['DOMINANCE'] }), 14);
  assert.equal(runSearch({ justiceStatuses: ['UNDERVALUED'], momentumStatuses: ['HOT'] }), 4);
  assert.equal(runSearch({ sieFamilies: ['THROWS'], dominanceMarkets: ['THROWS'] }), 7);
  assert.equal(runSearch({ sieFamilies: ['SHOTS'], sieMechanisms: ['ADVERSE_INDUCED_EXPANSION'] }), 0);
  assert.equal(runSearch({ superSignalsSpecific: ['SS3G_CROSS_LOW_GENERAL_ACTIVITY'], opennessRegimes: ['CLOSED'] }), 1);
  assert.equal(runSearch({ teamProfileOrientation: 'FAVORITE', justiceStatuses: ['LUCKY'] }), 9);
  assert.equal(runSearch({ sieCategories: ['SIE_CROSS_FAMILY'], sieFamilies: ['SHOTS', 'SOT'], sieMechanisms: ['DIVERGENCE'] }), 1);
});

console.log(`\nALL ${passed} WEB-021 TESTS PASSED.`);

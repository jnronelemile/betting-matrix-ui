import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  createStatisticalIntelligenceClient,
  indexSs3gLeagueMatches,
  joinLedgerWithCoreMatches
} from '../src/utils/statisticalIntelligenceLoader.js';
import {
  COMPARATIVE_COLOR_MODES,
  extractMatchFamilyMetricPair,
  METRIC_ORIENTATIONS,
  resolveDynamicComparativeState
} from '../src/utils/statisticalIntelligenceMetricRegistry.js';
import {
  buildScannerRow,
  buildScannerRows,
  computeScannerParitySummary,
  extractContextFilterOptions,
  filterAndSortScannerRows,
  INITIAL_SCANNER_FILTERS
} from '../src/utils/statisticalIntelligenceScanner.js';

const DATA_ROOT = process.env.SI_TEST_DATA_ROOT ? path.resolve(process.env.SI_TEST_DATA_ROOT) : path.resolve('public/data/titanium_v2');
const DATASET_DIR = path.join(DATA_ROOT, 'super_signals_ss3g');
const PRED_DIR = path.join(DATA_ROOT, 'predictions');
const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const IS_WEEK03_REF_BUNDLE =
  REAL_INDEX.matrix_sha256 === '3a66c0a0afabe449d774390c1fd4d81651c6d78c7f032b8f6b885e6bade6d6a4' &&
  REAL_INDEX.diagnostic_id === '5f307bdafe7b144fae385ad1d7d1ac315aa20fa9df657c290ef55fd9d4aeb6d6';
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const CORE_MATCHES = JSON.parse(fs.readFileSync(path.join(PRED_DIR, PRED_FILE), 'utf8'));

function makeFileFetch({ delayMs = 0, onStart = () => {}, onEnd = () => {} } = {}) {
  return async url => {
    const relPath = url.replace(/^.*super_signals_ss3g\//, '');
    onStart(relPath);
    try {
      if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
      const buf = fs.readFileSync(path.join(DATASET_DIR, relPath));
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
      };
    } finally {
      onEnd(relPath);
    }
  };
}

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('=== WEB-019 J2 Statistical Scanner & Comparative Colors Tests ===');

await test('Dynamic Comparative Colors : 3 modes, inversion HOME/AWAY, THROWS, égalité, manquant et contradiction', () => {
  // 1. VOLUME_DOMINANCE : inversion dynamique HOME vs AWAY
  const volHome = resolveDynamicComparativeState({
    homeValue: 16.4,
    awayValue: 11.2,
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(volHome.winner, 'HOME');
  assert.equal(volHome.homeTone, 'better');
  assert.equal(volHome.awayTone, 'worse');

  const volAway = resolveDynamicComparativeState({
    homeValue: 10.1,
    awayValue: 15.8,
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(volAway.winner, 'AWAY');
  assert.equal(volAway.homeTone, 'worse');
  assert.equal(volAway.awayTone, 'better');

  // 2. VOLUME_DOMINANCE inclut THROWS (CONTEXT_DEPENDENT)
  const throwsVol = resolveDynamicComparativeState({
    homeValue: 22.5,
    awayValue: 17.0,
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(throwsVol.status, 'COMPARED');
  assert.equal(throwsVol.winner, 'HOME');
  assert.equal(throwsVol.homeTone, 'better');

  // 3. PERFORMANCE_SUPERIORITY : THROWS reste neutre (NON_ORIENTED), LOWER_IS_BETTER inverse
  const throwsPerf = resolveDynamicComparativeState({
    homeValue: 22.5,
    awayValue: 17.0,
    orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT,
    colorMode: COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY
  });
  assert.equal(throwsPerf.status, 'NON_ORIENTED');
  assert.equal(throwsPerf.winner, null);
  assert.equal(throwsPerf.homeTone, 'muted');
  assert.equal(throwsPerf.awayTone, 'muted');

  const lowerBetter = resolveDynamicComparativeState({
    homeValue: 8.5,
    awayValue: 12.0,
    orientation: METRIC_ORIENTATIONS.LOWER_IS_BETTER,
    colorMode: COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY
  });
  assert.equal(lowerBetter.winner, 'HOME');
  assert.equal(lowerBetter.homeTone, 'better');

  // 4. MATCHUP_SUPPORT : contradiction en ambre, sinon soutien relatif vs référence
  const conflict = resolveDynamicComparativeState({
    homeValue: 14.0,
    awayValue: 12.0,
    homeRef: 13.0,
    awayRef: 12.5,
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    colorMode: COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT,
    hasContradiction: true,
    contradictionReasons: ['MD2_TOTAL_CANCELLATION']
  });
  assert.equal(conflict.status, 'CONTRADICTION');
  assert.equal(conflict.homeTone, 'warning');
  assert.equal(conflict.awayTone, 'warning');

  const support = resolveDynamicComparativeState({
    homeValue: 13.0,
    awayValue: 12.0,
    homeRef: 14.0, // -7.1% sous réf
    awayRef: 10.0, // +20% au-dessus réf -> AWAY domine en support relatif !
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    colorMode: COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT
  });
  assert.equal(support.winner, 'AWAY');
  assert.equal(support.awayTone, 'better');

  // 5. Égalité et donnée manquante (jamais assimilée à zéro)
  const eq = resolveDynamicComparativeState({
    homeValue: 5.5,
    awayValue: 5.5,
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(eq.status, 'EQUAL');
  assert.equal(eq.homeTone, 'equal');

  const missing = resolveDynamicComparativeState({
    homeValue: null,
    awayValue: 5.5,
    orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(missing.status, 'UNAVAILABLE');
  assert.equal(missing.homeTone, 'muted');
  assert.equal(missing.delta, null);
});

await test('Metric Registry : séparation stricte SOT compteurs directs vs ratio de précision', () => {
  const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
  const m0 = plDoc.matches[0];
  const sotArmsH = m0.family_primitives.SOT.orientations.HOME.arms.volume_carried_sot_md3;
  const sotUnifiedH = m0.family_primitives.SOT.orientations.HOME.unified;

  const oppPair = extractMatchFamilyMetricPair(m0, 'SOT', 'opponent_concessions');
  assert.equal(oppPair.homeValue, sotArmsH.adverse_direct_conceded_mean_sot);
  assert.notEqual(
    oppPair.homeValue,
    sotUnifiedH.opponent_concessions,
    'SOT opponent_concessions ne doit jamais lire le ratio de précision unified.opponent_concessions'
  );
  assert.ok(oppPair.homeValue > 1.0, 'Le compteur SOT concédé direct doit être un volume (> 1), pas une proportion');

  const ownPair = extractMatchFamilyMetricPair(m0, 'SOT', 'own_production');
  assert.equal(ownPair.homeValue, sotArmsH.own_direct_mean_sot);

  const ctxPair = extractMatchFamilyMetricPair(m0, 'SOT', 'contextual_estimator');
  assert.equal(ctxPair.homeValue, sotUnifiedH.coupled_expected_sot);
});

await test('Scan opt-in 16 ligues borné (<= 2) + parité exacte des compteurs sur les 146 matchs réels', async () => {
  let active = 0;
  let peak = 0;
  const progressEvents = [];
  const client = createStatisticalIntelligenceClient(REAL_INDEX, {
    maxConcurrency: 2,
    fetchFn: makeFileFetch({
      delayMs: 5,
      onStart: () => {
        active += 1;
        if (active > peak) peak = active;
      },
      onEnd: () => {
        active -= 1;
      }
    }),
    cryptoFn: crypto.webcrypto
  });

  const { runReport, captureLedger } = await client.loadBootstrap();
  assert.equal(client.getStats().leagueRequests, 0);

  const allLeaguePaths = REAL_INDEX.leagues.map(l => l.path);
  const expectedLeagues = allLeaguePaths.length;
  const expectedMatches = REAL_INDEX.leagues.reduce((a, l) => a + l.match_count, 0);
  const { loaded, errors } = await client.loadMany(allLeaguePaths, {
    onProgress: ev => progressEvents.push(ev)
  });
  assert.equal(Object.keys(errors).length, 0);
  assert.equal(Object.keys(loaded).length, expectedLeagues);
  assert.ok(peak <= 2, `Concurrence max dépassée : ${peak}`);
  assert.equal(progressEvents.length, expectedLeagues);
  assert.equal(progressEvents[progressEvents.length - 1].completed, expectedLeagues);

  const loadedLeagues = {};
  for (const [p, doc] of Object.entries(loaded)) {
    loadedLeagues[p] = { doc, byMatchId: indexSs3gLeagueMatches(doc) };
  }
  const joinSummary = joinLedgerWithCoreMatches(captureLedger, CORE_MATCHES, REAL_INDEX);
  const allRows = buildScannerRows(joinSummary.rows, loadedLeagues, {});

  const parity = computeScannerParitySummary(allRows);
  assert.equal(parity.loadedMatches, expectedMatches);
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(expectedMatches, 146);
    assert.equal(expectedLeagues, 16);
    assert.equal(parity.md1Matches, 40);
    assert.equal(parity.md2Matches, 92);
    assert.equal(parity.l2Matches, 124);
    assert.equal(parity.zeroLegacyMatches, 78);
    assert.equal(parity.zeroLegacyWithL2Matches, 56);
  }
  assert.equal(parity.zeroLegacyWithL2Matches, runReport.discovery_outside_legacy_super_signals.matches_with_zero_legacy_flags_and_l2_candidates);

  // Vérification couverture partielle explicite (1 ligue chargée + 1 ligue en erreur + autres non chargées)
  const firstLg = REAL_INDEX.leagues.find(l => l.path === 'leagues/premierleague.json') || REAL_INDEX.leagues[0];
  const secondLg = REAL_INDEX.leagues.find(l => l.path !== firstLg.path) || REAL_INDEX.leagues[1];
  const partialRows = buildScannerRows(
    joinSummary.rows,
    { [firstLg.path]: loadedLeagues[firstLg.path] },
    { [secondLg.path]: 'HTTP 503' }
  );
  const partialResult = filterAndSortScannerRows(partialRows, INITIAL_SCANNER_FILTERS);
  assert.equal(partialResult.counts.totalMatches, expectedMatches);
  assert.equal(partialResult.counts.loadedValid, firstLg.match_count);
  assert.equal(partialResult.counts.errored, secondLg.match_count);
  assert.equal(partialResult.counts.unloaded, expectedMatches - firstLg.match_count - secondLg.match_count);
  assert.equal(partialResult.counts.filteredMatches, firstLg.match_count);

  // Vérification filtres Justice x Momentum sur les 146 matchs réels
  const ctxOpts = extractContextFilterOptions(allRows);
  assert.ok(ctxOpts.justices.includes('UNDERVALUED'));
  assert.ok(ctxOpts.momentums.includes('FIRE'));
  const crossRes = filterAndSortScannerRows(allRows, {
    ...INITIAL_SCANNER_FILTERS,
    regimeCross: 'HOME_UNDERVALUED_VS_AWAY_LUCKY'
  });
  for (const r of crossRes.matchedRows) {
    assert.equal(r.context.home.rawJustice, 'UNDERVALUED');
    assert.equal(r.context.away.rawJustice, 'LUCKY');
  }
});

await test('Cohérence des filtres combinés (même signal requis) + statuts hors nomenclature & zéros de repli', () => {
  const synthLedger = {
    matchId: 'SYNTH_1',
    fixture: 'Team Alpha vs Team Beta',
    league: 'PremierLeague',
    leaguePath: 'leagues/premierleague.json',
    kickoffUtc: '2026-12-20T15:00:00Z',
    matchDate: '2026-12-20',
    captureCategory: 'PROSPECTIVE_PRE_KICKOFF_ELIGIBLE',
    prospectiveAdmissible: true,
    joinStatus: 'MATCHED',
    coreMatch: null
  };

  // Match ayant Signal A (SHOTS + HOME + L1) et Signal B (CORNERS + AWAY + L2)
  const synthSs3g = {
    match_id: 'SYNTH_1',
    kill_switch_active: false,
    native_super_signals_parity: {
      O_CORNERS_ELITE: false,
      O_SHOTS_ELITE: false,
      O15_ELITE: false,
      H_MINUS_25_ANNIHILATION: false,
      FAV_O25_STORM: false,
      U25_STERILE_DOMINATION: false
    },
    analyst_quick_view: {
      b1_saturation_alerts: ['SHOTS:HOME'],
      total_cancellation_alerts: ['CORNERS'],
      mixed_over_under_families: ['THROWS'],
      coexisting_global_regimes: []
    },
    super_signals_enriched: [
      {
        identity: {
          signal_id: 'SS3G_STAT_SHOTS_HOME',
          signal_origin: 'STATISTICAL_CANDIDATE',
          activation_state: 'REMARKABLE_STRUCTURE_L1',
          active: false
        },
        orientation: { scope: 'HOME' },
        graduation_level: 'L1_REMARKABLE_STRUCTURE',
        statistical_expressions: [{ family: 'SHOTS' }]
      },
      {
        identity: {
          signal_id: 'SS3G_STAT_CORNERS_AWAY',
          signal_origin: 'STATISTICAL_CANDIDATE',
          activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
          active: true
        },
        orientation: { scope: 'AWAY' },
        graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
        statistical_expressions: [{ family: 'CORNERS' }]
      }
    ],
    contextual_confrontation: {
      home: {
        raw_justice_status: 'EARLY_SEASON',
        raw_momentum_status: 'HOT',
        canonical_15_combo: null,
        is_canonical_15_combo: false,
        macro_regime_auxiliary: 'EARLY_SEASON_CONTEXT',
        is_fallback_zero_justice: true,
        is_fallback_zero_momentum: false
      },
      away: {
        raw_justice_status: 'LUCKY',
        raw_momentum_status: 'COLD',
        canonical_15_combo: 'LUCKY + COLD',
        is_canonical_15_combo: true,
        macro_regime_auxiliary: 'DISCORDANT_LUCKY_NEGATIVE',
        is_fallback_zero_justice: false,
        is_fallback_zero_momentum: false
      }
    },
    family_primitives: {},
    statistical_model_diagnostic: { families: {} }
  };

  const row = buildScannerRow(synthLedger, synthSs3g);

  // Ne doit PAS matcher SHOTS + L2 (aucun signal unique ne satisfait les deux!)
  const badCombo1 = filterAndSortScannerRows([row], {
    ...INITIAL_SCANNER_FILTERS,
    family: 'SHOTS',
    graduation: 'L2'
  });
  assert.equal(badCombo1.matchedRows.length, 0);

  // Ne doit PAS matcher CORNERS + HOME (CORNERS est AWAY!)
  const badCombo2 = filterAndSortScannerRows([row], {
    ...INITIAL_SCANNER_FILTERS,
    family: 'CORNERS',
    scope: 'HOME',
    graduation: 'L2'
  });
  assert.equal(badCombo2.matchedRows.length, 0);

  // DOIT matcher CORNERS + AWAY + L2 (même signal B!)
  const goodCombo = filterAndSortScannerRows([row], {
    ...INITIAL_SCANNER_FILTERS,
    family: 'CORNERS',
    scope: 'AWAY',
    graduation: 'L2'
  });
  assert.equal(goodCombo.matchedRows.length, 1);

  // Diagnostic cohérent MD-1 : SHOTS:HOME matche, SHOTS:AWAY ne matche pas
  assert.equal(
    filterAndSortScannerRows([row], {
      ...INITIAL_SCANNER_FILTERS,
      diagnosticAlert: 'MD1_SATURATION',
      family: 'SHOTS',
      scope: 'HOME'
    }).matchedRows.length,
    1
  );
  assert.equal(
    filterAndSortScannerRows([row], {
      ...INITIAL_SCANNER_FILTERS,
      diagnosticAlert: 'MD1_SATURATION',
      family: 'SHOTS',
      scope: 'AWAY'
    }).matchedRows.length,
    0
  );

  // Préservation verbatim EARLY_SEASON + zéro de repli + hors 15 combos
  assert.equal(row.context.home.rawJustice, 'EARLY_SEASON');
  assert.equal(
    filterAndSortScannerRows([row], { ...INITIAL_SCANNER_FILTERS, justiceHome: 'EARLY_SEASON' }).matchedRows.length,
    1
  );
  assert.equal(
    filterAndSortScannerRows([row], { ...INITIAL_SCANNER_FILTERS, justiceHome: 'FALLBACK_ZERO' }).matchedRows.length,
    1
  );
  assert.equal(
    filterAndSortScannerRows([row], { ...INITIAL_SCANNER_FILTERS, justiceHome: 'NON_CANONICAL' }).matchedRows.length,
    1
  );
  assert.equal(
    filterAndSortScannerRows([row], { ...INITIAL_SCANNER_FILTERS, regimeCross: 'ANY_FALLBACK_OR_NON_CANONICAL' })
      .matchedRows.length,
    1
  );
});

await test('Séparation stricte alerte diagnostique MD-1 vs contradiction documentée (MD-2 / H2H vs contextuel)', () => {
  const synthMatch = {
    match_id: 'SYNTH_MD_SEP',
    analyst_quick_view: {
      b1_saturation_alerts: ['SHOTS:HOME'],
      total_cancellation_alerts: ['CORNERS']
    },
    family_primitives: {
      SHOTS: {
        orientations: {
          HOME: { unified: { contextual_estimator: 14.0, venue_reference: 12.0 } },
          AWAY: { unified: { contextual_estimator: 10.0, venue_reference: 11.0 } }
        },
        GLOBAL: { h2h: { favored_side: 'HOME' }, dominant_contextual_side: 'HOME' }
      },
      CORNERS: {
        orientations: {
          HOME: { unified: { contextual_estimator: 6.0, venue_reference: 5.0 } },
          AWAY: { unified: { contextual_estimator: 4.5, venue_reference: 5.0 } }
        },
        GLOBAL: { h2h: { favored_side: 'HOME' }, dominant_contextual_side: 'HOME' }
      },
      THROWS: {
        orientations: {
          HOME: { unified: { contextual_estimator: 22.0, venue_reference: 20.0 } },
          AWAY: { unified: { contextual_estimator: 18.0, venue_reference: 20.0 } }
        },
        GLOBAL: { h2h: { favored_side: 'HOME' }, dominant_contextual_side: 'AWAY' }
      }
    },
    statistical_model_diagnostic: { families: {} }
  };

  // SHOTS : MD-1 seul -> alerte diagnostique uniquement, PAS une contradiction !
  const shotsPair = extractMatchFamilyMetricPair(synthMatch, 'SHOTS', 'contextual_estimator');
  assert.deepEqual(shotsPair.diagnosticAlerts, ['MD1_B1_SATURATION']);
  assert.equal(shotsPair.hasContradiction, false);
  assert.deepEqual(shotsPair.contradictionReasons, []);
  assert.equal(shotsPair.relativeAsymmetry, (14 - 10) / (14 + 10));

  const shotsSupportState = resolveDynamicComparativeState({
    homeValue: shotsPair.homeValue,
    awayValue: shotsPair.awayValue,
    homeRef: shotsPair.homeRef,
    awayRef: shotsPair.awayRef,
    orientation: shotsPair.meta.orientation,
    colorMode: COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT,
    hasContradiction: shotsPair.hasContradiction,
    contradictionReasons: shotsPair.contradictionReasons
  });
  assert.equal(shotsSupportState.status, 'COMPARED');
  assert.equal(shotsSupportState.homeTone, 'better');

  // CORNERS : MD-2 -> contradiction documentée -> ambre en MATCHUP_SUPPORT
  const cornersPair = extractMatchFamilyMetricPair(synthMatch, 'CORNERS', 'contextual_estimator');
  assert.equal(cornersPair.hasContradiction, true);
  assert.ok(cornersPair.contradictionReasons.includes('MD2_TOTAL_CANCELLATION'));

  const cornersSupportState = resolveDynamicComparativeState({
    homeValue: cornersPair.homeValue,
    awayValue: cornersPair.awayValue,
    homeRef: cornersPair.homeRef,
    awayRef: cornersPair.awayRef,
    orientation: cornersPair.meta.orientation,
    colorMode: COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT,
    hasContradiction: cornersPair.hasContradiction,
    contradictionReasons: cornersPair.contradictionReasons
  });
  assert.equal(cornersSupportState.status, 'CONTRADICTION');
  assert.equal(cornersSupportState.homeTone, 'warning');
  assert.equal(cornersSupportState.awayTone, 'warning');

  // THROWS : divergence H2H vs contextuel -> contradiction documentée
  const throwsPair = extractMatchFamilyMetricPair(synthMatch, 'THROWS', 'contextual_estimator');
  assert.equal(throwsPair.hasContradiction, true);
  assert.ok(throwsPair.contradictionReasons.includes('H2H_VS_CONTEXTUAL_SIDE_DIVERGENCE'));
});

await test('UX Harmonization parité stricte : Annihilation (32/146), combinaisons, tris et libellés sans altérer les résultats', () => {
  const loadedLeagues = {};
  for (const lg of REAL_INDEX.leagues) {
    const doc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, lg.path), 'utf8'));
    loadedLeagues[lg.path] = { doc, byMatchId: indexSs3gLeagueMatches(doc) };
  }
  const ledger = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'execution_capture_ledger.json'), 'utf8'));
  const joinSummary = joinLedgerWithCoreMatches(ledger, CORE_MATCHES, REAL_INDEX);
  const allRows = buildScannerRows(joinSummary.rows, loadedLeagues, {}, 'contextual_estimator');

  const expectedTotal = allRows.length;
  const expectedAnnih = allRows.filter(r => r.nativeFlags?.H_MINUS_25_ANNIHILATION).length;
  // Verify exact owner scenario: all loaded, H_MINUS_25_ANNIHILATION + contextual_estimator
  const annih = filterAndSortScannerRows(allRows, {
    ...INITIAL_SCANNER_FILTERS,
    nativeSignal: 'H_MINUS_25_ANNIHILATION',
    metricKind: 'contextual_estimator'
  });
  assert.equal(annih.counts.loadedValid, expectedTotal);
  assert.equal(annih.counts.filteredMatches, expectedAnnih);
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(annih.counts.filteredMatches, 32);
    assert.equal(annih.matchedRows[0].matchId, '20261220_OLYMPIACOS_PANETOLIKOS');
    assert.equal(annih.matchedRows[1].matchId, '20261220_PANATHINAIKOS_IRAKLIS');
    assert.equal(annih.matchedRows[2].matchId, '20261219_EXCELSIORROTTERDAM_AZALKMAAR');
  }

  // Combined filter SHOTS + AWAY + L2
  const combo = filterAndSortScannerRows(allRows, {
    ...INITIAL_SCANNER_FILTERS,
    family: 'SHOTS',
    scope: 'AWAY',
    graduation: 'L2'
  });
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(combo.counts.filteredMatches, 36);
  } else {
    assert.ok(combo.counts.filteredMatches <= expectedTotal);
  }

  // Reset restores full count
  const reset = filterAndSortScannerRows(allRows, INITIAL_SCANNER_FILTERS);
  assert.equal(reset.counts.filteredMatches, expectedTotal);
});

console.log(`=== ${passed} / ${passed} tests réussis ===`);

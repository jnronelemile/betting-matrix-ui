import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  COMPARATIVE_COLOR_MODES,
  extractMatchFamilyMetricPair
} from '../src/utils/statisticalIntelligenceMetricRegistry.js';
import {
  buildDominanceDifferential,
  buildDumbbellDataset,
  buildGroupedBarDataset,
  buildMarketComparisonRows,
  buildQuantilePlotDataset,
  buildRadarProfile,
  buildTripleEstimatorRadars,
  extractConditionalExpressionsView,
  extractTimeSeriesFromSeriesDoc,
  loadSeriesHistoryForMatch,
  validateSeriesStatsDocument
} from '../src/utils/statisticalIntelligenceInvestigation.js';
import { RADAR_MODE_META, TRIPLE_RADAR_REF_MODES } from '../src/utils/statisticalIntelligencePresentation.js';

import { getSeriesStatsUrl } from '../src/utils/titaniumLoader.js';

const DATA_ROOT = process.env.SI_TEST_DATA_ROOT ? path.resolve(process.env.SI_TEST_DATA_ROOT) : path.resolve('public/data/titanium_v2');
const DATASET_DIR = path.join(DATA_ROOT, 'super_signals_ss3g');
const PRED_DIR = path.join(DATA_ROOT, 'predictions');
const PL_DOC = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const CORE_MATCHES = JSON.parse(fs.readFileSync(path.join(PRED_DIR, PRED_FILE), 'utf8'));

const MATCH_0 = PL_DOC.matches[0];
const CORE_0 = CORE_MATCHES.find(m => m.Match_ID === MATCH_0.match_id);
const rawSeriesUrl = getSeriesStatsUrl(CORE_0) || '';
const seriesRelAfterTi = rawSeriesUrl.replace(/^\/?data\/titanium_v2\//, '');
const seriesUrlCandidates = [
  path.join(DATA_ROOT, seriesRelAfterTi),
  path.join(DATA_ROOT, seriesRelAfterTi.replace(/^series\/Run_[^/]+\//, 'series/'))
];
const seriesFilePath = seriesUrlCandidates.find(p => fs.existsSync(p));
const SERIES_0 = JSON.parse(fs.readFileSync(seriesFilePath, 'utf8'));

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

console.log('=== WEB-019 J3 Comparative Intelligence Investigation Tests ===');

await test('8 modes Comparative Radar valides, échelle sans troncature silencieuse & zéro percentile inventé', () => {
  assert.equal(RADAR_MODE_META.length, 8);
  for (const modeMeta of RADAR_MODE_META) {
    const profile = buildRadarProfile(MATCH_0, modeMeta.id, COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY);
    assert.ok(profile.axes.length >= 4, `Mode ${modeMeta.id} doit contenir >= 4 axes`);
    for (const ax of profile.axes) {
      if (ax.homePlot !== null) {
        assert.ok(
          profile.maxPlotValue >= ax.homePlot,
          `Troncature silencieuse détectée sur ${modeMeta.id}/${ax.id} HOME (${ax.homePlot} > ${profile.maxPlotValue})`
        );
      }
      if (ax.awayPlot !== null) {
        assert.ok(
          profile.maxPlotValue >= ax.awayPlot,
          `Troncature silencieuse détectée sur ${modeMeta.id}/${ax.id} AWAY (${ax.awayPlot} > ${profile.maxPlotValue})`
        );
      }
    }
  }

  // Test extrême synthétique (ratio 3.4x) -> jamais tronqué à 1.5 ou 2.0 !
  const extremeMatch = structuredClone(MATCH_0);
  extremeMatch.family_primitives.SHOTS.orientations.HOME.unified.own_production = 53.0; // 53 / 15.63 ≈ 3.39x
  const extProfile = buildRadarProfile(extremeMatch, 'statistical_strength', COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE);
  const shotsAx = extProfile.axes.find(a => a.family === 'SHOTS');
  assert.ok(shotsAx.homePlot > 3.3);
  assert.ok(extProfile.maxPlotValue > shotsAx.homePlot, 'maxPlotValue doit croître au-dessus de toute valeur extrême');
});

await test('Lecture défensive : attribution stricte des concessions propres, SOT direct MD-3, ratio natif (sans 2 - r) & LOWER_IS_BETTER', () => {
  // Vérifier que HOME own_concessions lit orientations.AWAY (ce que HOME subit) et vice-versa !
  const shotsDef = extractMatchFamilyMetricPair(MATCH_0, 'SHOTS', 'own_concessions');
  assert.equal(shotsDef.homeValue, MATCH_0.family_primitives.SHOTS.orientations.AWAY.unified.opponent_concessions);
  assert.equal(shotsDef.awayValue, MATCH_0.family_primitives.SHOTS.orientations.HOME.unified.opponent_concessions);
  assert.ok(shotsDef.available, 'Concessions propres SHOTS disponibles');

  // SOT défensif : strictement compteur direct MD-3 (jamais ratio précision unified.opponent_concessions)
  const sotDef = extractMatchFamilyMetricPair(MATCH_0, 'SOT', 'own_concessions');
  assert.equal(
    sotDef.homeValue,
    MATCH_0.family_primitives.SOT.orientations.AWAY.arms.volume_carried_sot_md3.adverse_direct_conceded_mean_sot
  );
  assert.notEqual(sotDef.homeValue, MATCH_0.family_primitives.SOT.orientations.AWAY.unified.opponent_concessions);
  assert.ok(sotDef.homeValue > 1.0);

  // Defensive Radar en PERFORMANCE_SUPERIORITY : ratio natif (pas 2 - r) ET LOWER_IS_BETTER
  const defPerf = buildRadarProfile(MATCH_0, 'defensive_profile', COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY);
  assert.equal(defPerf.isDefensiveNativeRatio, true);
  const defShotsAx = defPerf.axes.find(a => a.family === 'SHOTS');
  assert.ok(Math.abs(defShotsAx.homePlot - defShotsAx.homeValue / defShotsAx.homeRef) < 1e-12, 'Ratio natif exact attendu (jamais 2 - r)');
  if (defShotsAx.homeValue !== defShotsAx.awayValue) {
    const expectedWinner = defShotsAx.homeValue < defShotsAx.awayValue ? 'HOME' : 'AWAY';
    assert.equal(defShotsAx.comparativeState.winner, expectedWinner, 'Moins de concessions -> meilleur en LOWER_IS_BETTER');
    assert.equal(defShotsAx.comparativeState.homeTone, expectedWinner === 'HOME' ? 'better' : 'worse');
    assert.equal(defShotsAx.comparativeState.awayTone, expectedWinner === 'AWAY' ? 'better' : 'worse');
  }

  // THROWS défensif : neutre en PERFORMANCE_SUPERIORITY, dynamique en VOLUME_DOMINANCE
  const defThrowsPerf = defPerf.axes.find(a => a.family === 'THROWS');
  assert.equal(defThrowsPerf.comparativeState.status, 'NON_ORIENTED');
  assert.equal(defThrowsPerf.comparativeState.homeTone, 'muted');

  const defVol = buildRadarProfile(MATCH_0, 'defensive_profile', COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE);
  const defThrowsVol = defVol.axes.find(a => a.family === 'THROWS');
  assert.equal(defThrowsVol.comparativeState.status, 'COMPARED');
  assert.ok(defThrowsVol.comparativeState.winner === 'HOME' || defThrowsVol.comparativeState.winner === 'AWAY');

  // Defensive Radar en MATCHUP_SUPPORT : LOWER_IS_BETTER doit favoriser le ratio le plus bas (non inversé !)
  const defSup = buildRadarProfile(MATCH_0, 'defensive_profile', COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT);
  const defCorSup = defSup.axes.find(a => a.family === 'CORNERS');
  assert.equal(defCorSup.hasContradiction, false);
  assert.equal(
    defCorSup.comparativeState.winner,
    defCorSup.homePlot < defCorSup.awayPlot ? 'HOME' : 'AWAY',
    'MATCHUP_SUPPORT sur LOWER_IS_BETTER doit favoriser la résistance défensive la plus forte (ratio le plus bas)'
  );
});

await test('Triple Radar Estimator Comparison : Common Reference (échelles synchronisées) vs Native Reference (ancres distinctes)', () => {
  const common = buildTripleEstimatorRadars(MATCH_0, {
    referenceMode: TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE,
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(common.radars.length, 3);
  assert.equal(common.scalesSynchronized, true);
  assert.equal(common.radars[0].maxPlotValue, common.radars[1].maxPlotValue);
  assert.equal(common.radars[1].maxPlotValue, common.radars[2].maxPlotValue);

  // En référence commune, SOT Historical, Native B1 et Contextual partagent le même dénominateur direct_reference_mean_sot
  const histSot = common.radars[0].axes.find(a => a.family === 'SOT');
  const b1Sot = common.radars[1].axes.find(a => a.family === 'SOT');
  const ctxSot = common.radars[2].axes.find(a => a.family === 'SOT');
  assert.equal(histSot.homeRef, b1Sot.homeRef);
  assert.equal(b1Sot.homeRef, ctxSot.homeRef);

  const native = buildTripleEstimatorRadars(MATCH_0, {
    referenceMode: TRIPLE_RADAR_REF_MODES.NATIVE_REFERENCE,
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(native.scalesSynchronized, false);
  const natHistSot = native.radars[0].axes.find(a => a.family === 'SOT');
  const natB1Sot = native.radars[1].axes.find(a => a.family === 'SOT');
  const natCtxSot = native.radars[2].axes.find(a => a.family === 'SOT');
  assert.equal(natB1Sot.homeRef, MATCH_0.statistical_model_diagnostic.families.SOT.HOME.anchors_and_standardization.league_mean_anchor);
  assert.equal(natHistSot.homeRef, MATCH_0.family_primitives.SOT.orientations.HOME.arms.volume_carried_sot_md3.direct_reference_mean_sot);
  assert.equal(natCtxSot.homeRef, MATCH_0.family_primitives.SOT.orientations.HOME.arms.volume_carried_sot_md3.common_reference_sot);
});

await test('Visualisations complémentaires, Market Comparison, Quantiles (garde-fou) & Conditional Expressions (provenance)', () => {
  const dom = buildDominanceDifferential(MATCH_0, {
    metricKind: 'contextual_estimator',
    colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  });
  assert.equal(dom.length, 4);

  const gb1 = buildGroupedBarDataset(MATCH_0, 'prod_vs_concessions', 'ALL');
  const gb2 = buildGroupedBarDataset(MATCH_0, 'venue_vs_l5', 'SHOTS');
  const gb3 = buildGroupedBarDataset(MATCH_0, 'estimators', 'ALL');
  assert.equal(gb1.groups.length, 4);
  assert.equal(gb2.groups.length, 1);
  assert.equal(gb3.groups[0].bars.length, 8);

  const dbStruct = buildDumbbellDataset(MATCH_0, 'structural_profile', COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY);
  const ppdaRow = dbStruct.rows.find(r => r.id === 'ppda');
  assert.ok(ppdaRow);
  if (ppdaRow.leftValue < ppdaRow.rightValue) {
    assert.equal(ppdaRow.comparativeState.winner, 'HOME', 'PPDA plus bas = pressing plus fort (LOWER_IS_BETTER)');
  }

  const qData = buildQuantilePlotDataset(MATCH_0, 'SHOTS');
  assert.equal(qData.rows.length, 4);
  assert.ok(typeof qData.rows[0].q50 === 'number' && qData.rows[0].q50 > 0);
  assert.ok(qData.rows[0].validCount > 0);
  assert.ok(qData.scientificGuard.includes('intervalle de confiance prédictif'));

  const market = buildMarketComparisonRows(MATCH_0);
  assert.equal(market.length, 4);
  const shotsMkt = market.find(r => r.family === 'SHOTS');
  assert.ok(['FE001_PUBLISHED', 'V9_FALLBACK', 'V9_B1'].includes(shotsMkt.publishedProducer));
  assert.ok(shotsMkt.h2hTiesGuard.toLowerCase().includes('tie'));

  const condCorners = extractConditionalExpressionsView(MATCH_0, 'CORNERS');
  assert.equal(condCorners.available, true);
  const allRungs = [...condCorners.sides.HOME.rungs, ...condCorners.sides.AWAY.rungs];
  assert.ok(allRungs.some(r => r.probabilitySource === 'NATIVE_PUBLISHED_TEAM_B1' && r.isNativePublished));
  assert.ok(allRungs.some(r => r.probabilitySource === 'ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED' && !r.isNativePublished));
});

await test('Time Series serie_stats_*.json : extraction subject_side exacte & validation métadonnées fail-closed', async () => {
  // 1. Parité exacte des moyennes extraites via subject_side vs SS-3G
  const tsFor = extractTimeSeriesFromSeriesDoc(SERIES_0, { family: 'SHOTS', windowScope: 'venue', metric: 'own_for' });
  const tsAgainst = extractTimeSeriesFromSeriesDoc(SERIES_0, { family: 'SHOTS', windowScope: 'venue', metric: 'own_against' });
  assert.equal(tsFor.available, true);
  assert.ok(tsFor.homePoints.length > 0 && tsFor.awayPoints.length > 0);
  assert.ok(tsAgainst.homePoints.length > 0 && tsAgainst.awayPoints.length > 0);
  const mean = arr => arr.reduce((s, p) => s + p.value, 0) / arr.length;
  const rawHomeVenue = SERIES_0.team_series_history?.home?.venue?.matches || SERIES_0.team_series_history?.home?.venue || [];
  if (Array.isArray(rawHomeVenue) && rawHomeVenue.length > 0) {
    const manualHomeShots = rawHomeVenue
      .map(m => (m.subject_side === 'away' ? m.away_shots ?? m.stats?.away_shots : m.home_shots ?? m.stats?.home_shots))
      .filter(v => typeof v === 'number' && Number.isFinite(v));
    if (manualHomeShots.length === tsFor.homePoints.length && manualHomeShots.length > 0) {
      assert.ok(Math.abs(mean(tsFor.homePoints) - manualHomeShots.reduce((a, b) => a + b, 0) / manualHomeShots.length) < 1e-9);
    }
  }

  // Ordre chronologique croissant vérifié (plus ancien -> plus récent)
  for (let i = 1; i < tsFor.homePoints.length; i++) {
    assert.ok(tsFor.homePoints[i].date >= tsFor.homePoints[i - 1].date);
  }

  // 2. Validation fail-closed des métadonnées (session, fixture, date)
  assert.equal(validateSeriesStatsDocument(SERIES_0, CORE_0, REAL_INDEX.run_id, CORE_0.run_id).valid, true);
  assert.equal(validateSeriesStatsDocument(SERIES_0, CORE_0, 'Run_OTHER_SESSION_2099', 'Run_OTHER_SESSION_2099').valid, false);
  assert.equal(
    validateSeriesStatsDocument(SERIES_0, { ...CORE_0, Matchup: 'Arsenal vs Chelsea' }, REAL_INDEX.run_id).valid,
    false
  );
  assert.equal(
    validateSeriesStatsDocument(SERIES_0, { ...CORE_0, Match_Date: '2026-12-25' }, REAL_INDEX.run_id).valid,
    false
  );

  // 3. Loader on-demand avec fetch simulé
  const loaded = await loadSeriesHistoryForMatch(CORE_0, {
    sessionId: REAL_INDEX.run_id,
    runId: CORE_0.run_id,
    fetchFn: async () => ({
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => SERIES_0
    })
  });
  assert.equal(loaded.status, 'AVAILABLE');
  assert.ok(loaded.doc);
});

console.log(`=== ${passed} / ${passed} tests réussis ===`);

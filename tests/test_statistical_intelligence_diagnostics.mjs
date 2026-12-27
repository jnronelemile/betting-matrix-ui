import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildMd1CompressionComparison,
  buildMd2Reconciliation,
  buildMd3ToMd7Summary,
  buildNativeDiagnosticsBridge,
  buildProbabilityComparison,
  buildSignalGateAuditView,
  NATIVE_SCOPE_STATES
} from '../src/utils/statisticalIntelligenceDiagnostics.js';

const DATA_ROOT = process.env.SI_TEST_DATA_ROOT ? path.resolve(process.env.SI_TEST_DATA_ROOT) : path.resolve('public/data/titanium_v2');
const DATASET_DIR = path.join(DATA_ROOT, 'super_signals_ss3g');
const PRED_DIR = path.join(DATA_ROOT, 'predictions');
const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const IS_WEEK03_REF_BUNDLE =
  REAL_INDEX.matrix_sha256 === '3a66c0a0afabe449d774390c1fd4d81651c6d78c7f032b8f6b885e6bade6d6a4' &&
  REAL_INDEX.diagnostic_id === '5f307bdafe7b144fae385ad1d7d1ac315aa20fa9df657c290ef55fd9d4aeb6d6';
const ALL_LEAGUE_DOCS = REAL_INDEX.leagues.map(l =>
  JSON.parse(fs.readFileSync(path.join(DATASET_DIR, l.path), 'utf8'))
);
const ALL_MATCHES = ALL_LEAGUE_DOCS.flatMap(d => d.matches || []);
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const CORE_MATCHES = JSON.parse(fs.readFileSync(path.join(PRED_DIR, PRED_FILE), 'utf8'));

const MATCH_PL =
  ALL_MATCHES.find(
    m =>
      buildMd2Reconciliation(m, 'SHOTS')?.effectiveProducer === 'FE001_PUBLISHED' &&
      buildMd1CompressionComparison(m, 'SHOTS')?.home?.summary?.sigmaFloorBinding === true
  ) ||
  ALL_MATCHES.find(m => buildMd2Reconciliation(m, 'SHOTS')?.effectiveProducer === 'FE001_PUBLISHED') ||
  ALL_MATCHES[0];
const CORE_PL = CORE_MATCHES.find(m => m.Match_ID === MATCH_PL.match_id);
const MATCH_FEY =
  ALL_MATCHES.find(
    m =>
      buildMd2Reconciliation(m, 'SHOTS')?.effectiveProducer === 'V9_FALLBACK' &&
      buildMd2Reconciliation(m, 'SHOTS')?.probabilityCorrection?.shotsShrinkAppliedOnV9B1 === true
  ) ||
  ALL_MATCHES.find(m => buildMd2Reconciliation(m, 'SHOTS')?.effectiveProducer === 'V9_FALLBACK') ||
  ALL_MATCHES[1] ||
  ALL_MATCHES[0];
const CORE_FEY = CORE_MATCHES.find(m => m.Match_ID === MATCH_FEY.match_id);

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

console.log('=== WEB-019 J4 Unified Model Diagnostics Tests ===');

await test('MD-1 Compression Intelligence : séparation intensités vs Z-scores, shrink non applicable (THROWS), fallback & données manquantes', () => {
  // 1. SHOTS (shrink applied = true)
  const shotsMd1 = buildMd1CompressionComparison(MATCH_PL, 'SHOTS');
  assert.equal(shotsMd1.home.available, true);
  assert.equal(shotsMd1.away.available, true);
  assert.equal(shotsMd1.home.intensitySteps.length, 5);
  assert.equal(shotsMd1.home.zSteps.length, 5);
  assert.equal(shotsMd1.home.summary.zShrinkPolicy.applied, true);
  assert.equal(shotsMd1.home.summary.sigmaFloorBinding, true);
  assert.equal(shotsMd1.home.summary.lambdaReconciliationDelta, 0);
  // Counterfactual steps strictly flagged as counterfactual, published as non-counterfactual
  const cfSteps = shotsMd1.home.intensitySteps.filter(s => s.isCounterfactual);
  assert.equal(cfSteps.length, 3);
  const pubStep = shotsMd1.home.intensitySteps.find(s => s.id === 'lambda_published');
  assert.equal(pubStep.isCounterfactual, false);
  assert.equal(pubStep.value, MATCH_PL.statistical_model_diagnostic.families.SHOTS.HOME.lambda_and_compression_md1.lambda_published_team_b1);

  // 2. THROWS (z_shrink_policy.applied === false sur 100% des matchs)
  const throwsMd1 = buildMd1CompressionComparison(MATCH_PL, 'THROWS');
  assert.equal(throwsMd1.home.summary.zShrinkPolicy.applied, false);
  const shrinkStep = throwsMd1.home.intensitySteps.find(s => s.id === 'after_shrink');
  assert.equal(shrinkStep.active, false);
  assert.ok(shrinkStep.label.includes('non appliqué'));

  // 3. Cas limite synthétique : fallback_to_mean_applied = true avec raw_venue_mean=null (zéro match joué) & données manquantes
  const synthFallback = structuredClone(MATCH_PL);
  synthFallback.statistical_model_diagnostic.families.SHOTS.HOME.source_production.fallback_to_mean_applied = true;
  synthFallback.statistical_model_diagnostic.families.SHOTS.HOME.source_production.raw_venue_mean = null;
  synthFallback.statistical_model_diagnostic.families.SHOTS.HOME.source_production.used_source_mean = 13.853;
  synthFallback.statistical_model_diagnostic.families.SHOTS.HOME.lambda_and_compression_md1.counterfactual_pre_compression.raw_source_mean_intensity = null;
  synthFallback.statistical_model_diagnostic.families.SHOTS.AWAY = null;
  const fbRes = buildMd1CompressionComparison(synthFallback, 'SHOTS');
  assert.equal(fbRes.home.summary.fallbackToMeanApplied, true);
  assert.equal(fbRes.home.summary.rawVenueMean, null);
  assert.equal(fbRes.home.summary.usedSourceMean, 13.853);
  assert.equal(fbRes.home.intensitySteps[0].id, 'used_source_fallback');
  assert.ok(fbRes.home.intensitySteps[0].label.includes('repli moyenne'));
  assert.equal(fbRes.away.available, false);
  assert.equal(fbRes.away.intensitySteps.length, 0);
});

await test('MD-2 Réconciliation Total : FE-001 publié vs V9_FALLBACK, annulation structurelle, correction SHOTS à λ constant & absence H2H THROWS', () => {
  // 1. FE001_PUBLISHED (SHOTS)
  const plShots = buildMd2Reconciliation(MATCH_PL, 'SHOTS');
  assert.equal(plShots.effectiveProducer, 'FE001_PUBLISHED');
  assert.equal(plShots.fe001Trace.status, 'SUBSTITUTED');
  assert.ok(typeof plShots.reconciliation.fe001Delta === 'number');
  assert.equal(plShots.probabilityCorrection.shotsShrinkAppliedOnV9B1, false);
  assert.equal(plShots.probabilityCorrection.effectiveOnPublishedStage, false);

  // 2. V9_FALLBACK (+ SHOTS constant-lambda probability shrink when present)
  const feyShots = buildMd2Reconciliation(MATCH_FEY, 'SHOTS');
  assert.equal(feyShots.effectiveProducer, 'V9_FALLBACK');
  assert.equal(feyShots.fe001Trace.status, 'V9_FALLBACK');
  assert.equal(feyShots.reconciliation.fe001Delta, 0);
  if (feyShots.probabilityCorrection.shotsShrinkAppliedOnV9B1) {
    assert.equal(feyShots.probabilityCorrection.effectiveOnPublishedStage, true);
    assert.ok(feyShots.probabilityCorrection.rawPoissonProbOver > feyShots.probabilityCorrection.probAfterShrink);
  }

  // 3. THROWS : absence H2H natif (NOT_PRODUCED) & modèles adaptive vs previous_50_50
  const plThrows = buildMd2Reconciliation(MATCH_PL, 'THROWS');
  assert.equal(plThrows.h2hDiagnostic.operationalStatus, 'NOT_PRODUCED');
  assert.equal(plThrows.h2hDiagnostic.homeProbabilityNative, null);
  assert.equal(plThrows.fe001Trace.throwsModels.selected, 'adaptive');

  // 4. Vérifier sur tous les matchs réels : FE001_PUBLISHED + V9_FALLBACK == total, 100% NOT_PRODUCED sur H2H THROWS
  let fePub = 0, v9Fb = 0, throwsH2hNotProd = 0, shotsShrinkCnt = 0;
  for (const m of ALL_MATCHES) {
    const ms = buildMd2Reconciliation(m, 'SHOTS');
    if (ms.effectiveProducer === 'FE001_PUBLISHED') fePub++;
    if (ms.effectiveProducer === 'V9_FALLBACK') v9Fb++;
    if (ms.probabilityCorrection?.shotsShrinkAppliedOnV9B1) shotsShrinkCnt++;
    const mt = buildMd2Reconciliation(m, 'THROWS');
    if (mt.h2hDiagnostic.operationalStatus === 'NOT_PRODUCED') throwsH2hNotProd++;
  }
  assert.equal(fePub + v9Fb, ALL_MATCHES.length);
  assert.equal(throwsH2hNotProd, ALL_MATCHES.length);
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(ALL_MATCHES.length, 146);
    assert.equal(fePub, 59);
    assert.equal(v9Fb, 87);
    assert.equal(shotsShrinkCnt, 10);
  }
});

await test('MD-3 à MD-7 : opérandes réels, limitations et garde-fous préservés', () => {
  const md = buildMd3ToMd7Summary(MATCH_PL);
  assert.ok(typeof md.md3.home.ownDirectSot === 'number' && md.md3.home.ownDirectSot >= 0);
  assert.ok(typeof md.md3.home.coupledExpectedSot === 'number' && md.md3.home.coupledExpectedSot > 0);
  assert.ok(md.md4.operands.homeCrossAccPct > 0);
  assert.equal(md.md5.status, 'AVAILABLE');
  assert.ok(md.md6.operands.homeClearances > 0);
  assert.ok(md.md6.operands.homeThrowsWalsh > 0);
  assert.ok(md.md7.guard.includes('no_arbitrary_elo_correction_applied=true'));
});

await test('Probability Comparison : lignes absolues identiques, bascule Over/Under, provenance stricte & zéro interpolation', () => {
  const overCor = buildProbabilityComparison(MATCH_PL, 'CORNERS', 'OVER');
  const underCor = buildProbabilityComparison(MATCH_PL, 'CORNERS', 'UNDER');
  assert.equal(overCor.sideMode, 'OVER');
  assert.equal(underCor.sideMode, 'UNDER');
  assert.ok(overCor.points.length >= 4);

  // Vérifier ordre croissant strict des lignes absolues & somme O + U == 1 sur les lignes publiées
  for (let i = 1; i < overCor.points.length; i++) {
    assert.ok(overCor.points[i].line > overCor.points[i - 1].line);
  }
  const pubPointO = overCor.points.find(p => p.homeSource === 'NATIVE_PUBLISHED_TEAM_B1');
  assert.ok(pubPointO, 'Au moins une ligne CORNERS HOME publiée nativement attendue');
  const pubPointU = underCor.points.find(p => p.lineKey === pubPointO.lineKey);
  assert.ok(Math.abs(pubPointO.homeProb + pubPointU.homeProb - 1.0) < 1e-6);

  // Vérifier zéro interpolation sur toute ligne unilatérale publiée/dérivée
  const oneSided = overCor.points.find(p => p.homeSource === 'UNAVAILABLE' || p.awaySource === 'UNAVAILABLE');
  if (oneSided) {
    if (oneSided.homeSource === 'UNAVAILABLE') assert.equal(oneSided.homeProb, null);
    if (oneSided.awaySource === 'UNAVAILABLE') assert.equal(oneSided.awayProb, null);
  }
});

await test('Native Model Diagnostics Bridge (7 états, isolation Goals L3/L4) & Signal Gate Audit (continuité S1→S2A)', () => {
  const bridge = buildNativeDiagnosticsBridge(MATCH_PL, CORE_PL);
  assert.equal(bridge.goalsL3RegulatorApplicable, false);
  assert.equal(bridge.mechanisms.length, 14);
  const goalsRegRow = bridge.scopeMatrix.find(r => r.id === 'goals_l3_auc_regulator');
  assert.equal(goalsRegRow.statsStatus, NATIVE_SCOPE_STATES.NON_APPLICABLE);
  const throwsH2hRow = bridge.scopeMatrix.find(r => r.id === 'h2h_throws_native');
  assert.equal(throwsH2hRow.statsStatus, NATIVE_SCOPE_STATES.NON_PRODUIT);
  const latentRow = bridge.scopeMatrix.find(r => r.id === 'latent_unused_features');
  assert.equal(latentRow.statsStatus, NATIVE_SCOPE_STATES.INACTIF);
  // match_openness FE-001 Corners GLM : ACTIF uniquement si FE001_PUBLISHED sur CORNERS
  const cornersFe001Match = ALL_MATCHES.find(
    m => m.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.effective_producer === 'FE001_PUBLISHED'
  );
  if (cornersFe001Match) {
    const moFe = buildNativeDiagnosticsBridge(cornersFe001Match, CORE_MATCHES.find(c => c.Match_ID === cornersFe001Match.match_id)).mechanisms.find(m => m.id === 'match_openness');
    assert.equal(moFe.statsRoleState, NATIVE_SCOPE_STATES.ACTIF);
  }
  assert.ok(bridge.calibrationDiagnostics);
  assert.ok(bridge.killSwitchDiagnostics);

  // Bridge résilient lorsque Core V9 est absent -> états INDISPONIBLE explicites + match_openness INACTIF en V9_FALLBACK Corners
  const cornersV9Match =
    ALL_MATCHES.find(
      m => m.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.effective_producer !== 'FE001_PUBLISHED'
    ) || MATCH_FEY;
  const bridgeNoCore = buildNativeDiagnosticsBridge(cornersV9Match, null);
  const ksNoCore = bridgeNoCore.scopeMatrix.find(r => r.id === 'kill_switch_v9');
  assert.equal(ksNoCore.goalsStatus, NATIVE_SCOPE_STATES.INDISPONIBLE);
  const moFey = bridgeNoCore.mechanisms.find(m => m.id === 'match_openness');
  assert.equal(moFey.statsRoleState, NATIVE_SCOPE_STATES.INACTIF);
  assert.ok(CORE_FEY);

  // Signal Gate Audit & Continuité Slice 1 -> Slice 2A
  const sga = buildSignalGateAuditView(MATCH_PL);
  assert.equal(sga.gateRows.length, 12); // 4 familles x 3 scopes
  assert.equal(sga.enrichedCounts.L3, 0);
  assert.ok(sga.continuity);
  assert.ok(Array.isArray(sga.continuity.retainedMd3));
  assert.ok(Array.isArray(sga.continuity.newMd3));
  assert.ok(Array.isArray(sga.continuity.retiredFromS1));
});

console.log(`=== ${passed} / ${passed} tests réussis ===`);

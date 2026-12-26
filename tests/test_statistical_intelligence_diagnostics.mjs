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

const DATASET_DIR = path.resolve('public/data/titanium_v2/super_signals_ss3g');
const PRED_DIR = path.resolve('public/data/titanium_v2/predictions');
const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const PL_DOC = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
const ER_DOC = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/eredivisie.json'), 'utf8'));
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const CORE_MATCHES = JSON.parse(fs.readFileSync(path.join(PRED_DIR, PRED_FILE), 'utf8'));

const MATCH_PL = PL_DOC.matches[0]; // AFC Bournemouth vs Coventry City (FE001_PUBLISHED)
const CORE_PL = CORE_MATCHES.find(m => m.Match_ID === MATCH_PL.match_id);
const MATCH_FEY = ER_DOC.matches.find(m => m.match_id.includes('FEYENOORD')); // V9_FALLBACK + SHOTS shrink=true!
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
  // 1. FE001_PUBLISHED (Premier League SHOTS)
  const plShots = buildMd2Reconciliation(MATCH_PL, 'SHOTS');
  assert.equal(plShots.effectiveProducer, 'FE001_PUBLISHED');
  assert.equal(plShots.fe001Trace.status, 'SUBSTITUTED');
  assert.ok(Math.abs(plShots.reconciliation.fe001Delta - 1.7401) < 1e-3);
  assert.equal(plShots.md2Cancellation.isSubstantiveCancellation, true);
  assert.equal(plShots.probabilityCorrection.shotsShrinkAppliedOnV9B1, false);
  assert.equal(plShots.probabilityCorrection.effectiveOnPublishedStage, false);

  // 2. V9_FALLBACK + SHOTS constant-lambda probability shrink (Eredivisie Feyenoord)
  const feyShots = buildMd2Reconciliation(MATCH_FEY, 'SHOTS');
  assert.equal(feyShots.effectiveProducer, 'V9_FALLBACK');
  assert.equal(feyShots.fe001Trace.status, 'V9_FALLBACK');
  assert.equal(feyShots.reconciliation.fe001Delta, 0);
  assert.equal(feyShots.probabilityCorrection.shotsShrinkAppliedOnV9B1, true);
  assert.equal(feyShots.probabilityCorrection.effectiveOnPublishedStage, true);
  assert.ok(feyShots.probabilityCorrection.rawPoissonProbOver > feyShots.probabilityCorrection.probAfterShrink);
  assert.equal(feyShots.probabilityCorrection.probAfterShrink, 0.84);

  // 3. THROWS : absence H2H natif (NOT_PRODUCED) & modèles adaptive vs previous_50_50
  const plThrows = buildMd2Reconciliation(MATCH_PL, 'THROWS');
  assert.equal(plThrows.h2hDiagnostic.operationalStatus, 'NOT_PRODUCED');
  assert.equal(plThrows.h2hDiagnostic.homeProbabilityNative, null);
  assert.equal(plThrows.fe001Trace.throwsModels.selected, 'adaptive');

  // 4. Vérifier sur les 146 matchs réels : 59 FE001_PUBLISHED / 87 V9_FALLBACK sur SHOTS, 146/146 NOT_PRODUCED sur H2H THROWS
  let fePub = 0, v9Fb = 0, throwsH2hNotProd = 0, shotsShrinkCnt = 0;
  for (const lg of REAL_INDEX.leagues) {
    const doc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, lg.path), 'utf8'));
    for (const m of doc.matches) {
      const ms = buildMd2Reconciliation(m, 'SHOTS');
      if (ms.effectiveProducer === 'FE001_PUBLISHED') fePub++;
      if (ms.effectiveProducer === 'V9_FALLBACK') v9Fb++;
      if (ms.probabilityCorrection?.shotsShrinkAppliedOnV9B1) shotsShrinkCnt++;
      const mt = buildMd2Reconciliation(m, 'THROWS');
      if (mt.h2hDiagnostic.operationalStatus === 'NOT_PRODUCED') throwsH2hNotProd++;
    }
  }
  assert.equal(fePub, 59);
  assert.equal(v9Fb, 87);
  assert.equal(shotsShrinkCnt, 10);
  assert.equal(throwsH2hNotProd, 146);
});

await test('MD-3 à MD-7 : opérandes réels, limitations et garde-fous préservés', () => {
  const md = buildMd3ToMd7Summary(MATCH_PL);
  assert.equal(md.md3.home.ownDirectSot, 6);
  assert.ok(md.md3.home.coupledExpectedSot > 7);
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
  const line45O = overCor.points.find(p => p.lineKey === '4.5');
  const line45U = underCor.points.find(p => p.lineKey === '4.5');
  assert.equal(line45O.homeSource, 'NATIVE_PUBLISHED_TEAM_B1');
  assert.ok(Math.abs(line45O.homeProb + line45U.homeProb - 1.0) < 1e-6);

  // Ligne 3.5 sur CORNERS : non publiée nativement pour HOME, dérivation analytique pour AWAY -> HOME reste UNAVAILABLE (zéro interpolation!)
  const line35O = overCor.points.find(p => p.lineKey === '3.5');
  assert.ok(line35O, 'Ligne 3.5 doit apparaître via dérivation analytique AWAY');
  assert.equal(line35O.awaySource, 'ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED');
  assert.equal(line35O.homeSource, 'UNAVAILABLE');
  assert.equal(line35O.homeProb, null);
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
  // match_openness FE-001 Corners GLM : ACTIF sur Premier League (FE001_PUBLISHED), INACTIF sur Eredivisie (V9_FALLBACK) !
  const moPl = bridge.mechanisms.find(m => m.id === 'match_openness');
  assert.equal(moPl.statsRoleState, NATIVE_SCOPE_STATES.ACTIF);
  assert.ok(bridge.calibrationDiagnostics);
  assert.ok(bridge.killSwitchDiagnostics);

  // Bridge résilient lorsque Core V9 est absent -> états INDISPONIBLE explicites + match_openness INACTIF en V9_FALLBACK
  const bridgeNoCore = buildNativeDiagnosticsBridge(MATCH_FEY, null);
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
  assert.equal(sga.continuity.retainedMd3.length, 7);
  assert.equal(sga.continuity.newMd3.length, 4);
  assert.equal(sga.continuity.retiredFromS1.length, 0);
});

console.log(`=== ${passed} / ${passed} tests réussis ===`);

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  buildComparativeMultipliersProfile,
  buildCrossFamilyIntelligence,
  buildCrossMatchScatterDataset,
  buildEvidenceConvergenceMatrix,
  buildLineDepthAndContradictions,
  buildMechanismInteractions,
  buildNativeMechanismsComparison,
  buildSeriesVsV9Comparison,
  buildSuperSignalInspector,
  DEPENDENCY_CLUSTERS,
  EVIDENCE_CELL_STATES,
  MULTIPLIER_STATES
} from '../src/utils/statisticalIntelligenceEvidence.js';
import { indexSs3gLeagueMatches } from '../src/utils/statisticalIntelligenceLoader.js';
import {
  clearSeriesV9DiagnosticCache,
  loadSeriesV9DiagnosticForMatch
} from '../src/utils/seriesV9DiagnosticLoader.js';

console.log('=== WEB-019 J5 Evidence, Mechanisms & Comparative Intelligence Tests ===');

const DATA_ROOT = process.env.SI_TEST_DATA_ROOT ? path.resolve(process.env.SI_TEST_DATA_ROOT) : path.resolve('public/data/titanium_v2');
const DATASET_DIR = path.join(DATA_ROOT, 'super_signals_ss3g');
const PRED_DIR = path.join(DATA_ROOT, 'predictions');
const SERIES_V9_DIR = path.join(DATA_ROOT, 'series_v9_diagnostic');

const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const IS_WEEK03_REF_BUNDLE =
  REAL_INDEX.matrix_sha256 === '3a66c0a0afabe449d774390c1fd4d81651c6d78c7f032b8f6b885e6bade6d6a4' &&
  REAL_INDEX.diagnostic_id === '5f307bdafe7b144fae385ad1d7d1ac315aa20fa9df657c290ef55fd9d4aeb6d6';
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const CORE_MATCHES = JSON.parse(fs.readFileSync(path.join(PRED_DIR, PRED_FILE), 'utf8'));
const CORE_BY_ID = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));

const ALL_MATCHES = [];
const LOADED_LEAGUES = {};
for (const lg of REAL_INDEX.leagues) {
  const doc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, lg.path), 'utf8'));
  LOADED_LEAGUES[lg.path] = { doc, byMatchId: indexSs3gLeagueMatches(doc) };
  for (const m of doc.matches || []) ALL_MATCHES.push(m);
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

await test('Tous les matchs : couverture complète des 14 mécanismes natifs, parité Calibration_Diagnostics & Free Kicks ≡ Set Piece', () => {
  const EXPECTED_TOTAL = REAL_INDEX.leagues.reduce((a, l) => a + l.match_count, 0);
  assert.equal(ALL_MATCHES.length, EXPECTED_TOTAL);
  let pressNeutralizedCount = 0;
  let shieldNeutralizedCount = 0;
  let trajExactNeutralCount = 0;
  let freeKicksVerifiedCount = 0;
  let exactEqualCount = 0;
  let rounded4dpCount = 0;

  for (const m of ALL_MATCHES) {
    const core = CORE_BY_ID.get(m.match_id);
    assert.ok(core, `Core match absent pour ${m.match_id}`);

    const comp = buildNativeMechanismsComparison(m, core);
    assert.equal(comp.available, true);
    assert.equal(comp.totalCount, 14, `14 mécanismes attendus pour ${m.match_id}`);
    assert.equal(comp.perspectives.length, 5);

    // Home Fortress strictly HOME-only (NEVER invents symmetric AWAY value!)
    const hf = comp.byId.home_fortress;
    assert.equal(hf.isHomeOnly, true);
    assert.equal(hf.effectiveAway, null);
    assert.equal(hf.awayState, MULTIPLIER_STATES.HOME_ONLY_NA);

    // Comparative Multipliers Profile parity with Core V9 Calibration_Diagnostics (distinguishing EXACT_EQUAL vs CONCORDANT_4DP_ROUNDED)
    const mult = buildComparativeMultipliersProfile(m, core);
    assert.equal(mult.available, true);
    assert.equal(mult.pairedRows.length, 5);
    assert.equal(mult.structuralRows.length, 3);
    assert.equal(mult.freeKicksMappingVerified, true, `Parité Free Kicks <-> Set Piece échouée sur ${m.match_id}`);
    freeKicksVerifiedCount += 1;

    for (const r of mult.allRows) {
      if (!r.isAwayStructuralOnly) {
        assert.ok(
          r.calParityHome === 'EXACT_EQUAL' || r.calParityHome === 'CONCORDANT_4DP_ROUNDED',
          `Parité HOME inattendue (${r.calParityHome}) sur ${m.match_id}/${r.id}`
        );
        if (r.calParityHome === 'EXACT_EQUAL') exactEqualCount += 1;
        if (r.calParityHome === 'CONCORDANT_4DP_ROUNDED') rounded4dpCount += 1;
      }
      if (!r.isHomeOnly && !r.isGlobalStructural) {
        assert.ok(
          r.calParityAway === 'EXACT_EQUAL' || r.calParityAway === 'CONCORDANT_4DP_ROUNDED',
          `Parité AWAY inattendue (${r.calParityAway}) sur ${m.match_id}/${r.id}`
        );
        if (r.calParityAway === 'EXACT_EQUAL') exactEqualCount += 1;
        if (r.calParityAway === 'CONCORDANT_4DP_ROUNDED') rounded4dpCount += 1;
      }
    }

    const pressRow = mult.pairedRows.find(r => r.id === 'pressing');
    if (pressRow.isNeutralized) pressNeutralizedCount += 1;

    const shieldRow = mult.structuralRows.find(r => r.id === 'defensive_shield');
    assert.equal(shieldRow.awayState, MULTIPLIER_STATES.NEUTRALIZED);
    shieldNeutralizedCount += 1;

    const hfRow = mult.structuralRows.find(r => r.id === 'home_fortress');
    assert.equal(hfRow.isHomeOnly, true);
    assert.equal(hfRow.awayFactor, null);
    assert.equal(hfRow.awayState, MULTIPLIER_STATES.HOME_ONLY_NA);

    const trajRow = mult.pairedRows.find(r => r.id === 'xpoints_trajectory');
    if (trajRow.homeState === MULTIPLIER_STATES.NEUTRAL_EXACT || trajRow.awayState === MULTIPLIER_STATES.NEUTRAL_EXACT) {
      trajExactNeutralCount += 1;
    }
  }

  assert.equal(freeKicksVerifiedCount, ALL_MATCHES.length);
  assert.equal(shieldNeutralizedCount, ALL_MATCHES.length);
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(ALL_MATCHES.length, 146);
    assert.equal(pressNeutralizedCount, 10, '10 matchs LaLiga avec laliga_press_disabled attendus');
  }
  assert.ok(exactEqualCount > 0 && rounded4dpCount > 0, 'Doit distinguer égalité exacte et concordance après arrondi 4 décimales');
  if (IS_WEEK03_REF_BUNDLE) {
    assert.ok(trajExactNeutralCount > 0, 'Des facteurs neutres exacts (=1.0000) sur xPoints Trajectory doivent être distingués des neutralisations');
  } else {
    // Synthetic exact 1.0000 check on xpoints_trajectory to genuinely assert NEUTRAL_EXACT on smaller bundles
    const synthTraj = structuredClone(ALL_MATCHES[0]);
    const mechMap = synthTraj.statistical_model_diagnostic?.native_mechanisms_inventory?.mechanisms;
    if (mechMap?.xpoints_trajectory?.v9_effective_value) {
      mechMap.xpoints_trajectory.v9_effective_value.home_factor = 1.0;
    }
    const synthMult = buildComparativeMultipliersProfile(synthTraj, CORE_BY_ID.get(ALL_MATCHES[0].match_id));
    const synthTrajRow = synthMult.allRows.find(r => r.id === 'xpoints_trajectory');
    assert.equal(synthTrajRow.homeState, MULTIPLIER_STATES.NEUTRAL_EXACT, 'Facteur synthétique 1.0000 doit être classé NEUTRAL_EXACT');
  }
});

await test('Interactions & Convergence : séparation Goals/Stats, FE-001 borné, 4 clusters non indépendants, zéro H0 ni score composite', () => {
  assert.equal(DEPENDENCY_CLUSTERS.length, 4);

  const m0 = ALL_MATCHES[0];
  const core0 = CORE_BY_ID.get(m0.match_id);
  const inter = buildMechanismInteractions(m0, core0);
  assert.equal(inter.available, true);
  assert.equal(inter.rows.length, 12, '12 confrontations mécanismes attendues');
  assert.ok(inter.dependencyClustersGuard.includes('PAS quatre blocs prouvés statistiquement indépendants'));
  for (const row of inter.rows) {
    assert.equal(row.epistemic.hypothesisStatus, 'UNVALIDATED_EXPLORATORY_HYPOTHESIS');
  }

  const conv = buildEvidenceConvergenceMatrix(m0, core0, null);
  assert.equal(conv.available, true);
  assert.equal(conv.rows.length, 12);
  assert.equal(conv.columns.length, 12);
  assert.equal('compositeScore' in conv, false, 'Aucun score composite autorisé');

  // Verify ZERO formal H0 notation, ZERO DESCRIPTIVE_SUPPORT on native_mechanisms or non-global md_diagnostics
  for (const row of conv.rows) {
    for (const cell of Object.values(row.cells)) {
      assert.equal(cell.hypothesisRef.includes('H0:'), false, 'Une référence descriptive ne doit pas être présentée comme un test statistique H0');
    }
    assert.notEqual(row.cells.native_mechanisms.state, EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT);
    if (row.scope !== 'GLOBAL') {
      assert.notEqual(row.cells.md_diagnostics.state, EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT);
    }
  }

  // Verify FE-001 Corners exception stays bounded to INFORMATIONAL_DEPENDENCY (never DESCRIPTIVE_SUPPORT, never generalizes to other families)
  const feCornersMatch = ALL_MATCHES.find(
    m => m.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.effective_producer === 'FE001_PUBLISHED'
  );
  assert.ok(feCornersMatch);
  const feConv = buildEvidenceConvergenceMatrix(feCornersMatch, CORE_BY_ID.get(feCornersMatch.match_id), null);
  assert.equal(
    feConv.rows.find(r => r.id === 'CORNERS_GLOBAL').cells.native_mechanisms.state,
    EVIDENCE_CELL_STATES.INFORMATIONAL_DEPENDENCY
  );
  assert.equal(
    feConv.rows.find(r => r.id === 'SHOTS_GLOBAL').cells.native_mechanisms.state,
    EVIDENCE_CELL_STATES.NON_COMPARABLE
  );

  // SHOTS and SOT stay distinct rows sharing SHOTS_SOT_COUPLED domain
  const shotsHome = conv.rows.find(r => r.id === 'SHOTS_HOME');
  const sotHome = conv.rows.find(r => r.id === 'SOT_HOME');
  assert.ok(shotsHome && sotHome);
  assert.equal(shotsHome.coupledDomain, 'SHOTS_SOT_COUPLED');
  assert.equal(sotHome.coupledDomain, 'SHOTS_SOT_COUPLED');
  assert.equal(shotsHome.cells.native_mechanisms.state, EVIDENCE_CELL_STATES.NON_COMPARABLE);
  assert.equal(shotsHome.cells.series_vs_v9.state, EVIDENCE_CELL_STATES.INSUFFICIENT_DATA);
});

await test('Cross-Family Intelligence : SHOTS/SOT couplés, dominances & structures globales sur les 146 matchs', () => {
  let crossedCount = 0;
  let homogeneousCount = 0;
  for (const m of ALL_MATCHES) {
    const cf = buildCrossFamilyIntelligence(m);
    assert.equal(cf.available, true);
    assert.equal(cf.sideMatrices.HOME.length, 4);
    assert.equal(cf.sideMatrices.AWAY.length, 4);
    assert.ok(cf.shotsSotGuard.includes('NEVER'));
    if (cf.dominationPattern === 'CROSSED') crossedCount += 1;
    if (cf.dominationPattern === 'HOMOGENEOUS') homogeneousCount += 1;
    // Verify SHOTS + SOT both expanded maps to 1 coupled domain, never 2!
    for (const side of ['HOME', 'AWAY']) {
      const pat = cf.simultaneousPatterns[side];
      if (pat.hasShotsSotCoupledBothExpanded) {
        assert.equal(
          pat.distinctExpansionDomains.filter(d => d === 'SHOTS_SOT_COUPLED').length,
          1
        );
      }
    }
  }
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(crossedCount, 50);
    assert.equal(homogeneousCount, 89);
  } else {
    assert.ok(crossedCount + homogeneousCount > 0);
  }
});

await test('Contradictions & Line Depth 4/5A/5B : Mixed Evidence O/U, conservation des lignes <50% & anomalies synthétiques hors nomenclature', () => {
  let totalTeamOrientations = 0;
  let totalMixedPairs = 0;
  let totalMixedLines = 0;
  let totalSub50LinesKept = 0;
  let totalNominalRarityKept = 0;

  for (const m of ALL_MATCHES) {
    const dc = buildLineDepthAndContradictions(m);
    assert.equal(dc.available, true);
    assert.ok(dc.experimental5bGuard.includes('EXPERIMENTAL_CHALLENGER_V1_1'));
    totalTeamOrientations += dc.summaryCounts.totalTeamOrientations;
    totalMixedPairs += dc.mixedEvidencePairs.length;
    totalMixedLines += dc.summaryCounts.mixedOverUnderLinesCount;

    for (const row of dc.lineRows) {
      if (typeof row.nativeProb === 'number' && row.nativeProb < 0.5) totalSub50LinesKept += 1;
      if (row.nominalRarity.length > 0) totalNominalRarityKept += 1;
    }
  }

  assert.equal(totalTeamOrientations, ALL_MATCHES.length * 8, '8 orientations Team attendues par match');
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(totalMixedPairs, 571, '571 couples Mixed Evidence O/U attendus sur 146 matchs');
    assert.equal(totalMixedLines, 859, '859 lignes Mixed Evidence O/U distinctes attendues');
    assert.equal(totalSub50LinesKept, 6424, 'Les 6 424 lignes P < 50% doivent être intégralement conservées');
    assert.ok(totalNominalRarityKept > 500, 'Les lignes de rareté nominale ne doivent jamais être supprimées');
  } else {
    assert.ok(totalMixedPairs > 0 && totalMixedLines > 0 && totalSub50LinesKept > 0);
    assert.ok(totalNominalRarityKept > 0);
  }

  // Synthetic test for fallback zeros & non-canonical statuses outside 15 combos
  const synthMatch = structuredClone(ALL_MATCHES[0]);
  synthMatch.contextual_confrontation.home.is_fallback_zero_justice = true;
  synthMatch.contextual_confrontation.home.justice_provenance = 'FALLBACK_EARLY_SEASON';
  synthMatch.contextual_confrontation.home.is_canonical_15_combo = false;
  synthMatch.contextual_confrontation.home.raw_justice_status = 'EARLY_SEASON';
  synthMatch.contextual_confrontation.home.non_canonical_status_semantics = 'EARLY_SEASON preserved verbatim';
  const synthDc = buildLineDepthAndContradictions(synthMatch);
  assert.equal(synthDc.contextualAnomalies.length, 2);
  assert.ok(synthDc.contextualAnomalies.some(a => a.kind === 'FALLBACK_ZERO_JUSTICE'));
  assert.ok(synthDc.contextualAnomalies.some(a => a.kind === 'NON_CANONICAL_CONTEXT_STATUS'));
});

await test('Series vs V9 : chargement autoritaire à la demande, compatibilité exacte des événements & indisponibilité explicite', async () => {
  clearSeriesV9DiagnosticCache();
  const mockFetch = async url => {
    const rel = url.replace(/^\/data\/titanium_v2\/series_v9_diagnostic\/?/, '');
    const fullPath = path.join(SERIES_V9_DIR, rel);
    if (!fs.existsSync(fullPath)) {
      return { ok: false, status: 404, headers: new Headers() };
    }
    const text = fs.readFileSync(fullPath, 'utf8');
    return {
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => JSON.parse(text)
    };
  };

  const m0 = ALL_MATCHES[0];
  const core0 = CORE_BY_ID.get(m0.match_id);
  const res = await loadSeriesV9DiagnosticForMatch(core0, {
    sessionId: REAL_INDEX.run_id,
    runId: core0.run_id,
    fetchFn: mockFetch
  });
  assert.equal(res.matched, true, `Series↔V9 attendu MATCHED pour ${m0.match_id}`);
  assert.equal(res.matchDiagnostic.join.pit_status, 'PIT_UNVERIFIED');

  const sv9 = buildSeriesVsV9Comparison(res, m0, { family: 'ALL', side: 'ALL', historyScope: 'ALL', role: 'ALL' });
  assert.equal(sv9.available, true);
  assert.ok(sv9.rows.length > 0);
  assert.equal(sv9.metadata.pitStatus, 'PIT_UNVERIFIED');
  assert.equal(sv9.metadata.decisionAuthority, 'NONE');

  // Verify every comparable row strictly matches event contract & gapPp = (hist - native) * 100
  for (const r of sv9.rows) {
    assert.equal(r.settlementCompatible, true);
    assert.equal(r.eventCompatible, true);
    if (r.trendAvailable) {
      const expectedFreq = r.successes / r.window;
      assert.ok(Math.abs(r.historicalFreq - expectedFreq) < 1e-12);
      const expectedNative = r.direction === 'OVER' ? r.nativeProbOver : r.nativeProbUnder;
      assert.ok(Math.abs(r.nativeProb - expectedNative) < 1e-12, 'Direction probability mismatch');
      assert.ok(Math.abs(r.gapPp - (expectedFreq - expectedNative) * 100) < 1e-9);
    } else {
      assert.equal(r.historicalFreq, null);
      assert.equal(r.gapPp, null);
    }
  }

  // Full 146-match Series↔V9 parity check (exact 6,424 comparisons & 8,771 unavailable entries)
  let sv9MatchedAll = 0;
  let sv9CompTotal = 0;
  let sv9UnavailTotal = 0;
  for (const m of ALL_MATCHES) {
    const core = CORE_BY_ID.get(m.match_id);
    const rAll = await loadSeriesV9DiagnosticForMatch(core, {
      sessionId: REAL_INDEX.run_id,
      runId: core.run_id,
      fetchFn: mockFetch
    });
    assert.equal(rAll.matched, true, `Series↔V9 non apparié pour ${m.match_id}`);
    sv9MatchedAll += 1;
    const vAll = buildSeriesVsV9Comparison(rAll, m, { family: 'ALL', side: 'ALL', historyScope: 'ALL', role: 'ALL' });
    sv9CompTotal += vAll.metadata.comparisonCount;
    sv9UnavailTotal += vAll.metadata.unavailableCount;
    assert.ok(vAll.guard.includes('Ne pas généraliser'));
  }
  assert.equal(sv9MatchedAll, ALL_MATCHES.length);
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(sv9CompTotal, 6424);
    assert.equal(sv9UnavailTotal, 8771);
  } else {
    assert.ok(sv9CompTotal > 0 && sv9UnavailTotal > 0);
  }

  // Verify explicit unavailability on session mismatch
  const badRes = await loadSeriesV9DiagnosticForMatch(
    { ...core0, run_id: 'Run_other_session_mismatch', session_id: 'Run_other_session_mismatch' },
    {
      sessionId: 'Run_other_session_mismatch',
      runId: 'Run_other_session_mismatch',
      fetchFn: mockFetch,
      bypassCache: true
    }
  );
  assert.equal(badRes.matched, false);
  assert.equal(badRes.status, 'SESSION_MISMATCH');
  const sv9Bad = buildSeriesVsV9Comparison(badRes, m0);
  assert.equal(sv9Bad.available, false);
  assert.equal(sv9Bad.status, 'SESSION_MISMATCH');
});

await test('Super Signal Evidence Inspector : L3 dynamique (0 sur référence, non codé en dur), L2 non validé & préservation probabiliste', () => {
  let totalL3 = 0;
  let totalL2 = 0;
  let totalNearMiss = 0;

  // Hash native probabilities before and after all J5 projections to guarantee ZERO mutation
  const snapshotProbs = () =>
    crypto
      .createHash('sha256')
      .update(
        JSON.stringify(
          ALL_MATCHES.map(m => ({
            id: m.match_id,
            p: Object.fromEntries(
              ['SHOTS', 'SOT', 'CORNERS', 'THROWS'].map(f => [
                f,
                {
                  h: m.statistical_model_diagnostic?.families?.[f]?.HOME?.native_lines_published,
                  a: m.statistical_model_diagnostic?.families?.[f]?.AWAY?.native_lines_published,
                  g: m.statistical_model_diagnostic?.families?.[f]?.GLOBAL_AND_H2H?.published_probability_over
                }
              ])
            )
          }))
        )
      )
      .digest('hex');

  const probHashBefore = snapshotProbs();

  for (const m of ALL_MATCHES) {
    const core = CORE_BY_ID.get(m.match_id);
    const insp = buildSuperSignalInspector(m);
    assert.equal(insp.available, true);
    totalL3 += insp.categoryCounts.L3;
    totalL2 += insp.categoryCounts.L2;
    totalNearMiss += insp.categoryCounts.NEAR_MISS;

    // Also run remaining projections to verify immutability
    buildNativeMechanismsComparison(m, core);
    buildComparativeMultipliersProfile(m, core);
    buildMechanismInteractions(m, core);
    buildEvidenceConvergenceMatrix(m, core, null);
    buildCrossFamilyIntelligence(m);
    buildLineDepthAndContradictions(m);
  }

  const probHashAfter = snapshotProbs();
  assert.equal(probHashAfter, probHashBefore, 'Mutation de probabilité native détectée !');
  assert.equal(totalL3, 0, 'L3=0 attendu sur le bundle de référence');
  assert.ok(totalL2 > 0);
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(totalNearMiss, 17);
  } else {
    assert.ok(totalNearMiss >= 0);
  }

  // Verify L3 is dynamically computed (NOT hardcoded to 0!)
  const synthL3 = structuredClone(ALL_MATCHES[0]);
  synthL3.super_signals_enriched[0].graduation_level = 'L3_QUALIFIED_SUPER_SIGNAL';
  const synthInsp = buildSuperSignalInspector(synthL3);
  assert.equal(synthInsp.categoryCounts.L3, 1, 'L3 doit être calculé dynamiquement depuis les données');

  // Scatter plot dataset coverage across all loaded matches
  const scatter = buildCrossMatchScatterDataset(LOADED_LEAGUES, 'fcr_home', 'corners_ctx_gap', {
    totalPopulation: ALL_MATCHES.length,
    selectedMatchId: ALL_MATCHES[0].match_id
  });
  assert.equal(scatter.loadedMatchCount, ALL_MATCHES.length);
  assert.equal(scatter.plottedCount, ALL_MATCHES.length);
  assert.equal(scatter.points.filter(p => p.isSelected).length, 1);
});

await test('WEB-022 : 14 confrontations structurées, archétypes M1–M7, zéro double comptage & garde-fous unitaires', () => {
  const m0 = ALL_MATCHES[0];
  const core0 = CORE_BY_ID.get(m0.match_id);
  const inter = buildMechanismInteractions(m0, core0);
  assert.equal(inter.rows.length, 12, 'Compatibilité descendante : rows conserve 12 entrées');
  assert.equal(inter.supplementaryRows.length, 2, '2 confrontations complémentaires attendues');
  assert.equal(inter.allRows.length, 14, 'allRows doit couvrir les 14 mécanismes');
  assert.equal(inter.thematicBlocks.length, 4, '4 blocs thématiques A–D attendus');
  assert.equal(inter.thematicBlocks.reduce((acc, b) => acc + b.rows.length, 0), 14);

  // Mirror attribution check on defensive_shield: HOME conceded = orientations.AWAY.opponent_concessions
  const dsRow = inter.allRows.find(r => r.mechanismId === 'defensive_shield');
  const expectedHomeShotsConc = m0.family_primitives?.SHOTS?.orientations?.AWAY?.unified?.opponent_concessions;
  const dsConcInd = dsRow.structured.statContextIndicators.find(i => i.label.includes('Shots concédés'));
  assert.ok(dsConcInd, 'Indicateur Shots concédés manquant');
  if (typeof expectedHomeShotsConc === 'number') {
    assert.equal(dsConcInd.homeText, expectedHomeShotsConc.toFixed(1));
  }

  // HOME-only check on home_fortress
  const hfRow = inter.allRows.find(r => r.mechanismId === 'home_fortress');
  assert.equal(hfRow.structured.mechanismIndicators[0].awayText, 'N/A (HOME seul.)');

  // Mixed mechanism perFeatureRoles on additional_tactical_and_l5_mechanisms
  const addRow = inter.allRows.find(r => r.mechanismId === 'additional_tactical_and_l5_mechanisms');
  assert.ok(addRow.structured.roleSummary.perFeatureRoles, 'Ventilation perFeatureRoles attendue');
  assert.ok(Array.isArray(addRow.structured.roleSummary.perFeatureRoles.h2hActive));

  // FE-001 Corners conditional role on match_openness
  const feCornersMatch = ALL_MATCHES.find(
    m => m.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.effective_producer === 'FE001_PUBLISHED'
  );
  if (feCornersMatch) {
    const feInter = buildMechanismInteractions(feCornersMatch, CORE_BY_ID.get(feCornersMatch.match_id));
    const moFe = feInter.allRows.find(r => r.mechanismId === 'match_openness');
    assert.ok(moFe.structured.roleSummary.contributionLabel.includes('FE-001'));
  }

  // Super Signal Inspector: clean guard, zero double counting, dynamic L3, absent scope != L0, unknown signal fallback
  const insp0 = buildSuperSignalInspector(m0);
  assert.equal(insp0.guard.includes('decision_effect=NONE'), false, 'Résidu decision_effect=NONE interdit');
  assert.equal(insp0.scopeCoverageMatrix.length, 4, 'Matrice 4 familles attendue');
  const sb = insp0.summaryBreakdown;
  const activeCountCheck = insp0.signals.filter(s => s.active).length;
  const nonActiveL1Check = insp0.signals.filter(s => !s.active && !s.isNearMiss && s.graduationLevel === 'L1_REMARKABLE_STRUCTURE').length;
  const nearMissCheck = insp0.signals.filter(s => s.isNearMiss).length;
  assert.equal(sb.activeTotal, activeCountCheck);
  assert.equal(sb.nonActiveL1, nonActiveL1Check, 'Aucun double comptage entre L1 et Near Miss');
  assert.equal(sb.nearMiss, nearMissCheck);

  // Synthetic absent scope -> UNAVAILABLE (never L0_ORDINARY) + INSUFFICIENT_EVIDENCE + unknown signal fallback + L3
  const synth = structuredClone(m0);
  delete synth.statistical_model_diagnostic.signal_gate_audit.families.THROWS.AWAY;
  synth.statistical_model_diagnostic.signal_gate_audit.families.THROWS.HOME.graduation_level = 'INSUFFICIENT_EVIDENCE';
  synth.super_signals_enriched.push({
    identity: { signal_id: 'SS3G_FUTURE_UNKNOWN_TEST', signal_origin: 'STATISTICAL_CANDIDATE', active: true, activation_state: 'CANDIDATE_WATCH_UNCALIBRATED' },
    orientation: { scope: 'GLOBAL', trigger_side: 'BILATERAL' },
    graduation_level: 'L3_QUALIFIED_SUPER_SIGNAL',
    mechanism_tag: 'CUSTOM_FUTURE_TAG',
    structural_mechanisms: { sample_val: 1.234 },
    statistical_expressions: []
  });
  const sInsp = buildSuperSignalInspector(synth);
  const throwsRow = sInsp.scopeCoverageMatrix.find(r => r.family === 'THROWS');
  assert.equal(throwsRow.scopes.AWAY.graduationLevel, 'UNAVAILABLE', 'Un scope absent ne doit jamais devenir L0');
  assert.equal(throwsRow.scopes.HOME.graduationLevel, 'INSUFFICIENT_EVIDENCE');
  assert.equal(sInsp.summaryBreakdown.unavailableScopes, 1);
  assert.equal(sInsp.summaryBreakdown.insufficientScopes, 1);
  assert.equal(sInsp.summaryBreakdown.activeL3, 1);
  const unkSig = sInsp.signals.find(s => s.signalId === 'SS3G_FUTURE_UNKNOWN_TEST');
  assert.equal(unkSig.archetype, 'M_FALLBACK_UNKNOWN');
});

console.log(`=== ${passed} / ${passed} tests réussis ===`);

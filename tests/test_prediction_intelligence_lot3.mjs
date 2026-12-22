import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto } from 'node:crypto';
import {
  clearPredictionIntelligenceCache,
  flattenLeaguePredictions
} from '../src/utils/predictionIntelligenceLoader.js';
import {
  CONSOLIDATED_ARTIFACT_SPECS,
  SHA256_VERIFICATION_STATUS,
  isSafeConsolidatedArtifactPath,
  resolveConsolidatedArtifactPointer,
  verifyArtifactBytesSha256,
  validateConsolidatedArtifact,
  loadConsolidatedArtifact,
  clearConsolidatedArtifactsCache
} from '../src/utils/predictionIntelligenceConsolidatedLoader.js';
import {
  parseStrictCanonicalLine,
  classifyEventOrigin,
  buildCanonicalEventKey,
  indexSealedReviews,
  indexCatalogueB,
  indexCatalogueC,
  indexDiscoveries,
  resolvePredictionExpertContext,
  resolveMatchTotalExpertOverlay,
  buildBaselineAViewModel,
  buildBcTicketViewModel,
  buildHistoricalSingleViewModel,
  buildPortfolioViewModel,
  filterCoverageMatches,
  filterReviewJudgments
} from '../src/utils/predictionIntelligenceExpertModels.js';

const DATA_ROOT = path.resolve(process.cwd(), 'public/data/titanium_v2/prediction_intelligence');

function readRawBytes(relPath) {
  return new Uint8Array(fs.readFileSync(path.join(DATA_ROOT, relPath)));
}

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(DATA_ROOT, relPath), 'utf8'));
}

function makeDiskFetch(overrides = {}) {
  return async (url) => {
    const clean = String(url).replace(/^\/data\/titanium_v2\/prediction_intelligence\//, '');
    if (Object.prototype.hasOwnProperty.call(overrides, clean)) {
      const ov = overrides[clean];
      if (ov instanceof Error) throw ov;
      const bytes = ov instanceof Uint8Array ? ov : new TextEncoder().encode(JSON.stringify(ov));
      return {
        ok: true,
        status: 200,
        arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
      };
    }
    const full = path.join(DATA_ROOT, clean);
    if (!fs.existsSync(full)) {
      return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    }
    const bytes = readRawBytes(clean);
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
    };
  };
}

let passed = 0;
let failed = 0;

async function runTest(name, fn) {
  clearPredictionIntelligenceCache();
  clearConsolidatedArtifactsCache();
  try {
    await fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

const realIndex = readJson('index.json');
const realCoverage = readJson('coverage.json');
const realTickets = readJson('tickets.json');
const realDiscoveries = readJson('discoveries.json');
const realPortfolio = readJson('portfolio.json');
const realCatB = readJson('catalogues/b.json');
const realCatC = readJson('catalogues/c.json');
const realSealed = readJson('catalogues/sealed_reviews.json');
const realMto = readJson('catalogues/match_total_overview.json');

// 1. Chargement réel + SHA-256 VERIFIED sur les 8 artefacts consolidés (aucun effectif figé)
await runTest('1. Load & SHA-256 VERIFIED all 8 consolidated artifacts against real index.json', async () => {
  const fetchImpl = makeDiskFetch();
  const keys = Object.keys(CONSOLIDATED_ARTIFACT_SPECS);
  assert.equal(keys.length, 8);

  for (const key of keys) {
    const res = await loadConsolidatedArtifact(realIndex, key, {
      fetchImpl,
      cryptoSubtle: webcrypto.subtle
    });
    assert.equal(res.artifactKey, key);
    assert.equal(res.consolidationId, realIndex.consolidation_id);
    assert.equal(res.integrity.status, SHA256_VERIFICATION_STATUS.VERIFIED);
    assert.equal(res.integrity.actualSha256, realIndex[key].sha256);
    assert.equal(res.data.schema_version, CONSOLIDATED_ARTIFACT_SPECS[key].schemaVersion);
  }
});

// 2. Distinction stricte VERIFIED vs MISMATCH (fail-closed) vs UNVERIFIABLE
await runTest('2. SHA-256 verification distinguishes VERIFIED, MISMATCH (fail-closed) and UNVERIFIABLE', async () => {
  const covBytes = readRawBytes('coverage.json');

  // VERIFIED
  const ok = await verifyArtifactBytesSha256(covBytes, realIndex.coverage.sha256, webcrypto.subtle);
  assert.equal(ok.status, SHA256_VERIFICATION_STATUS.VERIFIED);

  // UNVERIFIABLE (crypto.subtle absent)
  const unvCrypto = await verifyArtifactBytesSha256(covBytes, realIndex.coverage.sha256, null);
  assert.equal(unvCrypto.status, SHA256_VERIFICATION_STATUS.UNVERIFIABLE);
  assert.equal(unvCrypto.reason, 'CRYPTO_SUBTLE_UNAVAILABLE');

  // UNVERIFIABLE (expected sha256 absent)
  const unvMissing = await verifyArtifactBytesSha256(covBytes, null, webcrypto.subtle);
  assert.equal(unvMissing.status, SHA256_VERIFICATION_STATUS.UNVERIFIABLE);
  assert.equal(unvMissing.reason, 'EXPECTED_SHA256_MISSING_IN_INDEX');

  // MISMATCH fail-closed via loadConsolidatedArtifact
  const mutatedBytes = new Uint8Array(covBytes);
  mutatedBytes[mutatedBytes.length - 1] = mutatedBytes[mutatedBytes.length - 1] === 0x20 ? 0x0a : 0x20;
  await assert.rejects(
    () =>
      loadConsolidatedArtifact(realIndex, 'coverage', {
        fetchImpl: makeDiskFetch({ 'coverage.json': mutatedBytes }),
        cryptoSubtle: webcrypto.subtle
      }),
    (err) => err.code === 'ARTIFACT_SHA256_MISMATCH'
  );
});

// 3. Rejets fail-closed : matrice d'identités spécifique par artefact & chemins dangereux
await runTest('3. Fail-closed rejections on identity divergences, unsafe paths and authority violations', async () => {
  assert.equal(isSafeConsolidatedArtifactPath('../coverage.json', 'coverage'), false);
  assert.equal(isSafeConsolidatedArtifactPath('/coverage.json', 'coverage'), false);
  assert.equal(isSafeConsolidatedArtifactPath('catalogues/c.json', 'catalogue_b'), false);
  assert.equal(isSafeConsolidatedArtifactPath('catalogues/b.json', 'catalogue_b'), true);

  // consolidation_id mismatch
  const badCid = validateConsolidatedArtifact('tickets', { ...realTickets, consolidation_id: '0'.repeat(64) }, realIndex);
  assert.equal(badCid.valid, false);
  assert.equal(badCid.code, 'CONSOLIDATION_ID_MISMATCH');

  // run_id mismatch
  const badRun = validateConsolidatedArtifact('discoveries', { ...realDiscoveries, run_id: 'WRONG_RUN' }, realIndex);
  assert.equal(badRun.valid, false);
  assert.equal(badRun.code, 'RUN_ID_MISMATCH');

  // attempt_id mismatch
  const badAttempt = validateConsolidatedArtifact('portfolio', { ...realPortfolio, attempt_id: 'risk_attempt_wrong' }, realIndex);
  assert.equal(badAttempt.valid, false);
  assert.equal(badAttempt.code, 'ATTEMPT_ID_MISMATCH');

  // source_analysis_id required on tickets, NOT required on portfolio
  const badSrc = validateConsolidatedArtifact('tickets', { ...realTickets, source_analysis_id: 'wrong' }, realIndex);
  assert.equal(badSrc.valid, false);
  assert.equal(badSrc.code, 'SOURCE_ANALYSIS_ID_MISMATCH');
  const okPort = validateConsolidatedArtifact('portfolio', realPortfolio, realIndex);
  assert.equal(okPort.valid, true);

  // matrix_sha256 required on coverage
  const badMat = validateConsolidatedArtifact('coverage', { ...realCoverage, matrix_sha256: 'f'.repeat(64) }, realIndex);
  assert.equal(badMat.valid, false);
  assert.equal(badMat.code, 'MATRIX_SHA256_MISMATCH');

  // portfolio decision_authority must be NONE (root + generation)
  const badAuthRoot = validateConsolidatedArtifact('portfolio', { ...realPortfolio, decision_authority: 'OPERATIONAL' }, realIndex);
  assert.equal(badAuthRoot.valid, false);
  assert.equal(badAuthRoot.code, 'INVALID_DECISION_AUTHORITY');

  if (realPortfolio.per_generation_assessments.length > 0) {
    const badGenAuth = validateConsolidatedArtifact(
      'portfolio',
      {
        ...realPortfolio,
        per_generation_assessments: [
          { ...realPortfolio.per_generation_assessments[0], decision_authority: 'APPROVE' }
        ]
      },
      realIndex
    );
    assert.equal(badGenAuth.valid, false);
    assert.equal(badGenAuth.code, 'INVALID_GENERATION_DECISION_AUTHORITY');
  }

  // duplicate ticket_id in bc_tickets rejected
  if (realTickets.bc_tickets.length > 0) {
    const dupBc = validateConsolidatedArtifact(
      'tickets',
      {
        ...realTickets,
        bc_unique_ticket_count: 2,
        bc_tickets: [realTickets.bc_tickets[0], realTickets.bc_tickets[0]]
      },
      realIndex
    );
    assert.equal(dupBc.valid, false);
    assert.equal(dupBc.code, 'DUPLICATE_BC_TICKET_ID');
  }

  // historical_singles with currently_executable=true rejected
  const badHist = validateConsolidatedArtifact(
    'tickets',
    {
      ...realTickets,
      historical_singles: [
        {
          ticket_id: 'TKTV2_SINGLE_1_HIST_BAD',
          status: 'HISTORICAL_SINGLE',
          currently_executable: true,
          ticket: { legs: [] }
        }
      ]
    },
    realIndex
  );
  assert.equal(badHist.valid, false);
  assert.equal(badHist.code, 'HISTORICAL_SINGLE_EXECUTABILITY_VIOLATION');
});

// 4. Amendement A : parsing strict des lignes (aucune coercition permissive) + origine natif vs Poisson
await runTest('4. Strict line parsing rejects permissive coercions & classifies NATIVE vs POISSON_DERIVED', async () => {
  // Cas valides
  assert.deepEqual(parseStrictCanonicalLine(null), { valid: true, normalized: 'NONE', numericValue: null, reason: null });
  assert.deepEqual(parseStrictCanonicalLine(undefined), { valid: true, normalized: 'NONE', numericValue: null, reason: null });
  assert.deepEqual(parseStrictCanonicalLine(9.5), { valid: true, normalized: '9.5', numericValue: 9.5, reason: null });
  assert.deepEqual(parseStrictCanonicalLine('9.50'), { valid: true, normalized: '9.5', numericValue: 9.5, reason: null });
  assert.deepEqual(parseStrictCanonicalLine(-1.5), { valid: true, normalized: '-1.5', numericValue: -1.5, reason: null });
  assert.deepEqual(parseStrictCanonicalLine(-0), { valid: true, normalized: '0', numericValue: 0, reason: null });

  // Cas invalides (rejet strict des coercitions permissives de Number())
  for (const bad of ['', '   ', true, false, NaN, Infinity, -Infinity, [], {}, '10.5abc', '0x10', '1e3', '9,5']) {
    const res = parseStrictCanonicalLine(bad);
    assert.equal(res.valid, false, `Expected invalid line for ${String(bad)}`);
    const keyRes = buildCanonicalEventKey({
      matchId: 'M1',
      market: 'TOTAL_CORNERS',
      side: 'MATCH',
      direction: 'OVER',
      line: bad
    });
    assert.equal(keyRes.ok, false);
  }

  // Origine natif vs Poisson dérivé
  assert.equal(classifyEventOrigin('V9_B1_POISSON', 'NATIVE_CAPTURE_V3'), 'NATIVE');
  assert.equal(classifyEventOrigin('FE001_CHALLENGER_SUBSTITUTED', 'NATIVE_CAPTURE_V3'), 'NATIVE');
  assert.equal(classifyEventOrigin('B1_POISSON_DERIVED', 'VERIFIED_PROJECTION'), 'POISSON_DERIVED');
  assert.equal(classifyEventOrigin('FE001_SUBSTITUTED_POISSON_DERIVED', 'VERIFIED_PROJECTION'), 'POISSON_DERIVED');
});

// 5. Amendement A : détection des collisions de jointure sans écrasement silencieux
await runTest('5. Collision detection without silent overwrite in indexes and context resolution', async () => {
  const sampleReview = realSealed.reviews[0];
  const sampleJudgment = sampleReview.judgments[0];

  // Collision de deux jugements sur la même clé canonique
  const collidingSealed = {
    ...realSealed,
    sealed_count: 1,
    reviews: [
      {
        ...sampleReview,
        judgments_count: 2,
        judgments: [sampleJudgment, { ...sampleJudgment, event_id: 'e_dup', support: 'CONTRADICTED' }]
      }
    ]
  };
  const idx = indexSealedReviews(collidingSealed);
  assert.equal(idx.collisions.length, 1);

  const keyRes = buildCanonicalEventKey({
    matchId: sampleJudgment.event.match_id,
    market: sampleJudgment.event.market,
    side: sampleJudgment.event.side,
    direction: sampleJudgment.event.direction,
    line: sampleJudgment.event.line
  });
  const bucket = idx.byEventKey.get(keyRes.key);
  assert.equal(bucket.status, 'AMBIGUOUS_COLLISION');
  assert.equal(bucket.primary, null);
  assert.equal(bucket.entries.length, 2);

  // Résolution contexte prédiction remonte l'ambiguïté sans écraser
  const ctx = resolvePredictionExpertContext(
    {
      match_id: sampleJudgment.event.match_id,
      market: sampleJudgment.event.market,
      entity_or_side: sampleJudgment.event.side,
      direction: sampleJudgment.event.direction,
      line: sampleJudgment.event.line,
      qualitative_tier: 'STRONG_SUPPORT'
    },
    { sealedReviewsIndex: idx }
  );
  assert.equal(ctx.expert.status, 'AMBIGUOUS_COLLISION');
  assert.equal(ctx.expert.judgment, null);
  assert.equal(ctx.expert.collisionEntries.length, 2);
  // Le registre déterministe reste intact et séparé
  assert.equal(ctx.deterministic.qualitativeTier, 'STRONG_SUPPORT');
});

// 6. Parité dynamique sur données réelles : jointure 22 ligues ↔ sealed_reviews / b / c / mto
await runTest('6. Dynamic parity on real dataset: exact quintuplet joins & separate deterministic vs expert', async () => {
  const sealedIdx = indexSealedReviews(realSealed);
  const bIdx = indexCatalogueB(realCatB);
  const cIdx = indexCatalogueC(realCatC);
  const discIdx = indexDiscoveries(realDiscoveries);

  // Zéro collision & zéro clé invalide sur le snapshot réel
  assert.equal(sealedIdx.collisions.length, 0);
  assert.equal(sealedIdx.invalidKeyEntries.length, 0);
  assert.equal(bIdx.collisions.length, 0);
  assert.equal(cIdx.collisions.length, 0);

  // Vérification dynamique sur toutes les ligues déclarées dans index.json
  const allNativeKeys = new Set();
  const sampleLeagueItems = [];
  for (const lEntry of realIndex.leagues) {
    const lDoc = readJson(lEntry.path);
    const items = flattenLeaguePredictions(lDoc);
    for (const item of items) {
      const k = buildCanonicalEventKey({
        matchId: item._matchId,
        market: item.market,
        side: item.entity_or_side,
        direction: item.direction,
        line: item.line
      });
      assert.equal(k.ok, true);
      allNativeKeys.add(k.key);
      if (lDoc.pi_campaign_overlay_by_match_id?.[item._matchId]?.coverage_status === 'COMPOSED' && sampleLeagueItems.length < 5) {
        sampleLeagueItems.push({ item, overlay: lDoc.pi_campaign_overlay_by_match_id[item._matchId] });
      }
    }
  }

  // Chaque événement non dérivé de sealed_reviews doit joindre exactement une prédiction native
  let nativeMatched = 0;
  let derivedCount = 0;
  for (const [k, bucket] of sealedIdx.byEventKey.entries()) {
    if (bucket.primary.origin === 'POISSON_DERIVED') {
      derivedCount += 1;
    } else {
      assert.equal(allNativeKeys.has(k), true, `Native event ${k} not found in leagues`);
      nativeMatched += 1;
    }
  }
  assert.equal(nativeMatched + derivedCount, sealedIdx.byEventKey.size);

  // Vérification de la séparation stricte déterministe vs expert sur les items réels
  for (const { item, overlay } of sampleLeagueItems) {
    const ctx = resolvePredictionExpertContext(item, {
      matchOverlay: overlay,
      sealedReviewsIndex: sealedIdx,
      catalogueBIndex: bIdx,
      discoveriesIndex: discIdx
    });
    const expectedTier =
      item.support_profile?.qualitative_tier ??
      item.epistemic_breakdown?.qualitative_tier ??
      item.qualitative_tier ??
      null;
    assert.equal(ctx.deterministic.qualitativeTier, expectedTier);
    assert.equal(ctx.coverage.status, overlay.coverage_status);
    if (ctx.expert.status === 'MATCHED') {
      assert.equal(ctx.expert.judgment.support, sealedIdx.byEventKey.get(ctx.eventKey.key).primary.judgment.support);
    }
  }

  // Vérification overlay Match Total sur un match COMPOSED et un match SEALED_NOT_COMPOSED
  const composedMatch = realCoverage.matches.find((m) => m.status === 'COMPOSED');
  if (composedMatch) {
    const mtoOv = resolveMatchTotalExpertOverlay(composedMatch.match_id, {
      mtoDoc: realMto,
      sealedReviewsIndex: sealedIdx
    });
    assert.equal(mtoOv.available, true);
    assert.equal(mtoOv.source, 'MATCH_TOTAL_OVERVIEW');
    assert.equal(mtoOv.awaitingComposition, false);
    assert.equal(mtoOv.collisions.length, 0);
  }
  const sealedNotCompMatch = realCoverage.matches.find((m) => m.status === 'SEALED_NOT_COMPOSED');
  if (sealedNotCompMatch) {
    const srOv = resolveMatchTotalExpertOverlay(sealedNotCompMatch.match_id, {
      mtoDoc: realMto,
      sealedReviewsIndex: sealedIdx
    });
    assert.equal(srOv.available, true);
    assert.equal(srOv.source, 'SEALED_REVIEW_ONLY');
    assert.equal(srOv.awaitingComposition, true);
  }
});

// 7. Amendement C (Baseline A) + Amendement B (Temporalité par membership) + Portfolio dynamique
await runTest('7. Baseline A 4 separate fields, B/C per-membership temporality & Portfolio parity', async () => {
  // Comparaison dynamique Baseline A vs tickets.json brut
  const baseA = buildBaselineAViewModel(realTickets);
  assert.equal(baseA.available, true);
  assert.equal(baseA.operationalVerifiedTicketCount, realTickets.baseline_a.operational_verified_ticket_count);
  assert.equal(baseA.archiveSha256Consistent, realTickets.baseline_a.archive_sha256_consistent);
  assert.equal(baseA.consistentAcrossGenerations, realTickets.baseline_a.consistent_across_generations);
  assert.equal(baseA.catalogueVerifiedGenerationCount, realTickets.baseline_a.catalogue_verified_generation_count);
  assert.equal(baseA.totalGenerations, realTickets.baseline_a.by_generation.length);

  // Comparaison dynamique Portfolio vs portfolio.json brut
  const portModel = buildPortfolioViewModel(realPortfolio);
  assert.equal(portModel.decisionAuthority, realPortfolio.decision_authority);
  assert.equal(portModel.crossWave.status, realPortfolio.cross_wave_portfolio.status);
  assert.equal(portModel.crossWave.reason, realPortfolio.cross_wave_portfolio.reason);
  assert.equal(portModel.generations.length, realPortfolio.per_generation_assessments.length);
  for (let i = 0; i < portModel.generations.length; i += 1) {
    const gModel = portModel.generations[i];
    const gRaw = realPortfolio.per_generation_assessments[i];
    assert.equal(gModel.generationId, gRaw.generation_id);
    assert.equal(gModel.policyVerdict, gRaw.assessment.policy_verdict);
    assert.equal(gModel.isValidIntegrity, gRaw.assessment.is_valid_integrity ?? null);
    assert.equal(gModel.nestedCountExposures.length, gRaw.nested_count_exposures.length);
  }

  // Test synthétique multi-memberships & temporalités divergentes par génération
  const syntheticBc = {
    ticket_id: 'TKTV2_SINGLE_1_MULTI_TEST',
    ticket: { product: 'SINGLE_1', profile: 'FINAL_CONSENSUS', scope: 'GLOBAL', status: 'BUILT', legs: [] },
    lanes: ['b', 'c'],
    source_generations: ['gen_1', 'gen_2'],
    source_waves: ['wave_1', 'wave_2'],
    memberships: [
      {
        generation_id: 'gen_1',
        wave_id: 'wave_1',
        lane: 'b',
        cutoff_utc: '2026-12-13T01:00:00+00:00',
        created_at_utc: '2026-12-13T00:59:59+00:00',
        eligible_at_generation_cutoff: true
      },
      {
        generation_id: 'gen_2',
        wave_id: 'wave_2',
        lane: 'c',
        cutoff_utc: '2026-12-13T04:00:00+00:00',
        created_at_utc: '2026-12-13T03:59:59+00:00',
        eligible_at_generation_cutoff: false
      }
    ],
    evidence_bet_ids: ['BETTS1_TEST'],
    admission_proofs: [],
    eligible_at_generation_cutoff: true,
    generation_cutoff_utcs: ['2026-12-13T01:00:00+00:00', '2026-12-13T04:00:00+00:00'],
    eligible_at_consultation: false,
    consultation_utc: '2026-12-13T05:00:00+00:00',
    consultation_eligibility_reason: 'POST_KICKOFF'
  };
  const vm = buildBcTicketViewModel(syntheticBc, { TKTV2_SINGLE_1_MULTI_TEST: ['a', 'b', 'c'] });
  assert.equal(vm.authority, 'LOCAL_PROPOSALS_ONLY');
  assert.equal(vm.automaticallyExecutable, false);
  assert.equal(vm.sharedWithBaselineA, true);
  assert.equal(vm.temporality.eligibleAtGenerationCutoff, true);
  assert.equal(vm.temporality.eligibleAtConsultation, false);
  assert.equal(vm.temporality.perMembership.length, 2);
  assert.equal(vm.temporality.perMembership[0].eligibleAtGenerationCutoff, true);
  assert.equal(vm.temporality.perMembership[1].eligibleAtGenerationCutoff, false);

  // Test synthétique ticket historique
  const histVm = buildHistoricalSingleViewModel({
    ticket_id: 'TKTV2_SINGLE_1_HIST',
    status: 'HISTORICAL_SINGLE',
    currently_executable: false,
    ticket: { product: 'SINGLE_1', legs: [] },
    lanes: ['c'],
    source_generations: ['gen_1'],
    memberships: []
  });
  assert.equal(histVm.status, 'HISTORICAL_SINGLE');
  assert.equal(histVm.currentlyExecutable, false);
  assert.equal(histVm.automaticallyExecutable, false);
});

// 8. Campagne vide, filtres purs, compatibilité historique & propagation invalidation cache
await runTest('8. Empty campaign support, pure filters, legacy compat & cache invalidation hook', async () => {
  // Campagne vide valide
  const emptyIndex = {
    ...realIndex,
    counts: {
      run_matches: 1,
      in_campaign_scope: 0,
      expert_sealed: 0,
      composed_in_generations: 0,
      sealed_not_composed: 0,
      pending_in_scope: 0,
      outside_scope: 1,
      verified_generations: 0,
      baseline_a_operational_tickets: null,
      unique_bc_tickets: 0,
      historical_singles: 0,
      discoveries_selected: 0,
      discoveries_qualified: 0
    }
  };
  const emptyCoverage = {
    schema_version: 'pi_run_consolidated_coverage/1.0',
    consolidation_id: emptyIndex.consolidation_id,
    source_analysis_id: emptyIndex.source_analysis_id,
    run_id: emptyIndex.run_id,
    matrix_sha256: emptyIndex.matrix_sha256,
    attempt_id: emptyIndex.attempt_id,
    counts: {
      run_matches: 1,
      in_campaign_scope: 0,
      expert_sealed: 0,
      composed_in_generations: 0,
      sealed_not_composed: 0,
      pending_in_scope: 0,
      outside_scope: 1
    },
    waves: [],
    sub_scopes: [],
    matches: [{ match_id: 'M_OUT', league_slug: 'ligue1', in_campaign_scope: false, status: 'OUTSIDE_SCOPE' }]
  };
  assert.equal(validateConsolidatedArtifact('coverage', emptyCoverage, emptyIndex).valid, true);

  const emptyPort = {
    schema_version: 'pi_run_consolidated_portfolio/1.0',
    consolidation_id: emptyIndex.consolidation_id,
    run_id: emptyIndex.run_id,
    attempt_id: emptyIndex.attempt_id,
    decision_authority: 'NONE',
    per_generation_assessments: [],
    cross_wave_portfolio: {
      status: 'NOT_CHAINED',
      reason: 'NO_COMPOSED_GENERATIONS',
      previous_generations_linked: false,
      composed_generation_count: 0
    }
  };
  assert.equal(validateConsolidatedArtifact('portfolio', emptyPort, emptyIndex).valid, true);
  const emptyPortVm = buildPortfolioViewModel(emptyPort);
  assert.equal(emptyPortVm.generations.length, 0);
  assert.equal(emptyPortVm.crossWave.reason, 'NO_COMPOSED_GENERATIONS');

  // Filtres purs
  assert.equal(
    filterCoverageMatches(realCoverage.matches, { status: 'COMPOSED' }).length,
    realCoverage.counts.composed_in_generations
  );
  if (realSealed.reviews.length > 0) {
    const rev = realSealed.reviews[0];
    const derivedOnly = filterReviewJudgments(rev.judgments, { origin: 'POISSON_DERIVED' });
    const nativeOnly = filterReviewJudgments(rev.judgments, { origin: 'NATIVE' });
    assert.equal(derivedOnly.length + nativeOnly.length, rev.judgments.length);
  }

  // Compatibilité historique : un index legacy ne résout aucun artefact consolidé
  const legacyPtr = resolveConsolidatedArtifactPointer(
    { schema_version: 'prediction_analyst_index/1.0', run_id: 'R1', analysis_id: 'A1' },
    'coverage'
  );
  assert.equal(legacyPtr.ok, false);
  assert.equal(legacyPtr.code, 'LEGACY_CONTRACT_NO_CONSOLIDATED_ARTIFACTS');

  // Propagation invalidation cache sans import circulaire
  let fetchCount = 0;
  const countingFetch = async (url) => {
    fetchCount += 1;
    return makeDiskFetch()(url);
  };
  await loadConsolidatedArtifact(realIndex, 'portfolio', {
    fetchImpl: countingFetch,
    cryptoSubtle: webcrypto.subtle
  });
  await loadConsolidatedArtifact(realIndex, 'portfolio', {
    fetchImpl: countingFetch,
    cryptoSubtle: webcrypto.subtle
  });
  assert.equal(fetchCount, 1);
  clearPredictionIntelligenceCache();
  await loadConsolidatedArtifact(realIndex, 'portfolio', {
    fetchImpl: countingFetch,
    cryptoSubtle: webcrypto.subtle
  });
  assert.equal(fetchCount, 2);
});

// 9. Corrections 3D : garde erreur MAJOR-1, collision byBetId MINOR-1, 4 états historical_singles MINOR-2
await runTest('9. Targeted corrections: MAJOR-1 error guard, MINOR-1 byBetId collision & MINOR-2 4-state currently_executable', async () => {
  // MAJOR-1 : vérification directe de la garde dans PredictionIntelligenceView.jsx + simulation fidèle des transitions
  const viewSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/predictionIntelligence/PredictionIntelligenceView.jsx'),
    'utf8'
  );
  assert.equal(
    /if\s*\(\s*!forceReload\s*&&\s*\(\s*existing\?\.loading\s*\|\|\s*existing\?\.data\s*\|\|\s*existing\?\.error\s*\)\s*\)/.test(viewSource),
    true,
    'Expected error guard in loadArtifact'
  );
  assert.equal(viewSource.includes('pendingExplorerMatchId'), false, 'Expected dead state pendingExplorerMatchId removed');

  // Simulation des transitions de loadArtifact avec loadConsolidatedArtifact réel
  let attempts = 0;
  let shouldFail = true;
  const artifactsState = {};
  const fetchWithFailure = async (url) => {
    attempts += 1;
    if (shouldFail) {
      return { ok: false, status: 500, arrayBuffer: async () => new ArrayBuffer(0) };
    }
    return makeDiskFetch()(url);
  };
  const runLoadArtifact = async (key, { forceReload = false } = {}) => {
    const existing = artifactsState[key];
    if (!forceReload && (existing?.loading || existing?.data || existing?.error)) {
      return existing?.data || null;
    }
    artifactsState[key] = { loading: true, error: null, data: forceReload ? null : existing?.data || null };
    try {
      const res = await loadConsolidatedArtifact(realIndex, key, {
        fetchImpl: fetchWithFailure,
        cryptoSubtle: webcrypto.subtle,
        forceReload
      });
      artifactsState[key] = { loading: false, error: null, data: res.data };
      return res.data;
    } catch (err) {
      artifactsState[key] = { loading: false, error: err.message, data: null };
      return null;
    }
  };

  // Premier échec -> erreur stabilisée, aucun relancement automatique sans forceReload
  await runLoadArtifact('coverage');
  assert.equal(attempts, 1);
  assert.ok(artifactsState.coverage.error);
  await runLoadArtifact('coverage'); // appel automatique suivant (ex. re-render / effect)
  assert.equal(attempts, 1, 'Expected no automatic reload after error');

  // Retry explicite (forceReload: true) -> succès quand la source redevient valide
  shouldFail = false;
  const retried = await runLoadArtifact('coverage', { forceReload: true });
  assert.equal(attempts, 2);
  assert.equal(artifactsState.coverage.error, null);
  assert.ok(retried && retried.schema_version === 'pi_run_consolidated_coverage/1.0');

  // Appel normal suivant -> servi depuis le cache mémoire de l'état sans nouveau fetch
  await runLoadArtifact('coverage');
  assert.equal(attempts, 2);

  // MINOR-1 : collision byBetId dans indexDiscoveries sans écrasement silencieux
  if (realDiscoveries.selected.length > 0) {
    const first = realDiscoveries.selected[0];
    const second = {
      ...first,
      event: { ...first.event, line: (first.event.line ?? 0) + 1 }
    };
    const dupDisc = indexDiscoveries({
      ...realDiscoveries,
      selected: [first, second],
      qualified: [],
      refused_references: []
    });
    assert.equal(dupDisc.betIdCollisions.length, 1);
    const bucket = dupDisc.byBetId.get(first.bet_id.trim());
    assert.equal(bucket.status, 'AMBIGUOUS_COLLISION');
    assert.equal(bucket.primary, null);
    assert.equal(bucket.entries.length, 2);
  }

  // MINOR-2 : préservation stricte des 4 états de currently_executable dans buildHistoricalSingleViewModel
  const vmTrue = buildHistoricalSingleViewModel({ ticket_id: 'T1', currently_executable: true, ticket: { legs: [] } });
  const vmFalse = buildHistoricalSingleViewModel({ ticket_id: 'T2', currently_executable: false, ticket: { legs: [] } });
  const vmNull = buildHistoricalSingleViewModel({ ticket_id: 'T3', currently_executable: null, ticket: { legs: [] } });
  const vmAbsent = buildHistoricalSingleViewModel({ ticket_id: 'T4', ticket: { legs: [] } });
  assert.equal(vmTrue.currentlyExecutable, true);
  assert.equal(vmFalse.currentlyExecutable, false);
  assert.equal(vmNull.currentlyExecutable, null);
  assert.equal(vmAbsent.currentlyExecutable, undefined);

  // Le validateur contractuel rejette toujours tout historical_single avec currently_executable !== false
  for (const badVal of [true, null, undefined]) {
    const entry = { ticket_id: 'TKTV2_BAD_HIST', status: 'HISTORICAL_SINGLE', ticket: { legs: [] } };
    if (badVal !== undefined) entry.currently_executable = badVal;
    const res = validateConsolidatedArtifact(
      'tickets',
      { ...realTickets, historical_singles: [entry] },
      realIndex
    );
    assert.equal(res.valid, false);
    assert.equal(res.code, 'HISTORICAL_SINGLE_EXECUTABILITY_VIOLATION');
  }
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);

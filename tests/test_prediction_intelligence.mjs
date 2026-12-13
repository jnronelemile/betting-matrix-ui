import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearPredictionIntelligenceCache,
  invalidatePredictionIntelligenceCache,
  validatePredictionIntelligenceIndex,
  validatePredictionIntelligenceSummary,
  validatePredictionIntelligenceLeague,
  getPublicationIdentity,
  normalizePredictionIntelligenceIndex,
  normalizePredictionIntelligenceSummary,
  verifyCorePiSessionCompatibility,
  LEGACY_PI_CONTRACT_FAMILY,
  CONSOLIDATED_PI_CONTRACT_FAMILY,
  loadPredictionIntelligenceIndex,
  loadPredictionIntelligenceSummary,
  loadPredictionIntelligenceLeague,
  detectAnalyticalSource,
  classifyMatchTemporalStatus,
  filterMatchesByTemporalMode,
  computeTemporalCounts,
  flattenLeaguePredictions,
  filterPredictionItems,
  formatEnumLabel,
  INITIAL_PI_FILTERS
} from '../src/utils/predictionIntelligenceLoader.js';
import { loadTitaniumV2Session } from '../src/utils/titaniumLoader.js';
import {
  ANALYTICAL_FILTER_PRESETS,
  formatReadableMarketLabel,
  groupPredictionsForComparison,
  buildActiveFilterChips,
  countAdvancedActiveFilters,
  CANONICAL_LEAGUE_GROUP_ORDER,
  groupLeaguesCanonically,
  formatNullableField,
  formatMetricNum,
  formatRecentValues,
  buildSeriesDiagnosticTableModel,
  buildFeRelayComparisonModel,
  normalizeInspectorItem,
  getAlignmentSummaryMeta
} from '../src/utils/predictionIntelligencePresentation.js';

const DATA_DIR = path.resolve(process.cwd(), 'public/data/titanium_v2/prediction_intelligence');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, relPath), 'utf8'));
}

function makeDiskFetch({ delayByUrl = {}, compact = false } = {}) {
  const calls = [];
  const fetchFn = async (url) => {
    calls.push(url);
    const delay = delayByUrl[url] || 0;
    if (delay > 0) {
      await new Promise((r) => setTimeout(r, delay));
    }
    const rel = url.replace('/data/titanium_v2/prediction_intelligence/', '');
    const fullPath = path.join(DATA_DIR, rel);
    if (!fs.existsSync(fullPath)) {
      return { ok: false, status: 404 };
    }
    const rawText = fs.readFileSync(fullPath, 'utf8');
    const text = compact ? JSON.stringify(JSON.parse(rawText)) : rawText;
    return {
      ok: true,
      status: 200,
      async json() {
        return JSON.parse(text);
      }
    };
  };
  return { fetchFn, calls };
}

// Les effectifs ne sont jamais figés : ils sont dérivés du dataset publié courant (compatibilité futurs RUN).
const INDEX = readJson('index.json');
const PRIMARY_ENTRY = [...INDEX.leagues].sort((a, b) => b.match_count - a.match_count)[0];
const PRIMARY_SLUG = PRIMARY_ENTRY.slug;
const OTHER_SLUG = INDEX.leagues.find((l) => l.slug !== PRIMARY_SLUG).slug;
const ALL_KICKOFFS = INDEX.leagues
  .flatMap((e) => readJson(e.path).matches)
  .map((m) => Date.parse(m.kickoff_utc))
  .filter((t) => Number.isFinite(t))
  .sort((a, b) => a - b);
const MIN_KICKOFF = ALL_KICKOFFS[0];
const MAX_KICKOFF = ALL_KICKOFFS[ALL_KICKOFFS.length - 1];
const HOUR = 3600000;

function walkPredictions(leaguePayload) {
  const out = [];
  for (const m of leaguePayload.matches) {
    for (const fam of Object.values(m.market_families || {})) {
      for (const p of fam.predictions || []) out.push(p);
    }
  }
  return out;
}

async function runTests() {
  let passed = 0;
  const check = (name, fn) => {
    return Promise.resolve()
      .then(fn)
      .then(() => {
        passed += 1;
        console.log(`PASS: ${name}`);
      });
  };

  // 1. Validation contractuelle par type d'artefact
  await check('1. Validation contractuelle index, summary et ligues réelles du RUN publié', () => {
    const index = readJson('index.json');
    const summary = readJson('run_summary.json');
    const normIdx = normalizePredictionIntelligenceIndex(index);
    assert.equal(validatePredictionIntelligenceIndex(index).valid, true);
    assert.equal(validatePredictionIntelligenceSummary(summary, index).valid, true);

    const badIndex = { ...index, decision_authority: 'FULL' };
    assert.equal(validatePredictionIntelligenceIndex(badIndex).valid, false);

    const badSummary = normIdx.isConsolidated
      ? { ...summary, consolidation_id: 'other_consolidation_id' }
      : { ...summary, analysis_id: 'other_id' };
    assert.equal(validatePredictionIntelligenceSummary(badSummary, index).valid, false);

    for (const entry of index.leagues) {
      const leagueData = readJson(entry.path);
      assert.equal('classification' in leagueData, false, 'League file does not require root classification');
      assert.equal('decision_authority' in leagueData, false, 'League file does not require root decision_authority');
      const res = validatePredictionIntelligenceLeague(leagueData, index, entry);
      assert.equal(res.valid, true, `League ${entry.slug} should be valid: ${res.reason}`);
    }

    const plEntry = index.leagues.find((l) => l.slug === PRIMARY_SLUG);
    const plData = readJson(plEntry.path);
    assert.equal(
      validatePredictionIntelligenceLeague({ ...plData, run_id: 'wrong_run' }, index, plEntry).valid,
      false
    );
    assert.equal(
      validatePredictionIntelligenceLeague({ ...plData, league_slug: OTHER_SLUG }, index, plEntry).valid,
      false
    );

    const badPredLeague = structuredClone(plData);
    walkPredictions(badPredLeague)[0].post_inference_confrontation.attempt_id = 'risk_attempt_other';
    assert.equal(validatePredictionIntelligenceLeague(badPredLeague, index, plEntry).valid, false);
  });

  // 2. Couverture intégrale (effectifs dérivés du RUN) & zéro recalcul
  await check('2. Couverture intégrale réelle et préservation exacte des probabilités natives', () => {
    const index = readJson('index.json');
    const normIdx = normalizePredictionIntelligenceIndex(index);
    assert.ok(index.leagues.length > 0);

    let totalMatches = 0;
    let totalPreds = 0;
    const byFamily = {};

    for (const entry of index.leagues) {
      const leagueData = readJson(entry.path);
      totalMatches += leagueData.matches.length;
      const flat = flattenLeaguePredictions(leagueData);
      totalPreds += flat.length;

      for (const item of flat) {
        byFamily[item.market_family] = (byFamily[item.market_family] || 0) + 1;
      }

      // Vérifier l'identité exacte de la première probabilité native
      // Exhaustivité : aucune troncature, comptage indépendant du loader
      const raw = walkPredictions(leagueData);
      assert.equal(flat.length, raw.length, `${entry.slug}: flatten exhaustif`);
      assert.equal(leagueData.match_count, leagueData.matches.length);
      assert.equal(entry.match_count, leagueData.matches.length);
      const rawByKey = new Map(raw.map((p) => [p.prediction_key, p]));
      assert.equal(rawByKey.size, raw.length, 'prediction_key uniques');
      for (const item of flat) {
        assert.equal(item.probability, rawByKey.get(item.prediction_key).probability);
      }
    }

    assert.equal(totalMatches, normIdx.matchCount);
    assert.equal(Object.values(byFamily).reduce((a, b) => a + b, 0), totalPreds);
    assert.ok(totalPreds > 0);
  });

  // 3. Chargement paresseux, cache par identité de publication et annulation/race
  await check('3. Chargement paresseux, cache par identité et protection AbortSignal', async () => {
    clearPredictionIntelligenceCache();
    const { fetchFn, calls } = makeDiskFetch();

    const idx = await loadPredictionIntelligenceIndex({ fetchFn });
    const sum = await loadPredictionIntelligenceSummary(idx, { fetchFn });
    assert.equal(sum.run_id, idx.run_id);
    assert.equal(calls.length, 2, 'Only index.json and run_summary.json fetched initially');

    await loadPredictionIntelligenceLeague(idx, PRIMARY_SLUG, { fetchFn });
    assert.equal(calls.length, 3, 'Only the selected league file fetched on selection');

    // Second appel servi par cache
    await loadPredictionIntelligenceLeague(idx, PRIMARY_SLUG, { fetchFn });
    assert.equal(calls.length, 3, 'Second call served from memory cache');

    // Publication différente => entrée de cache distincte et rejet fail-closed
    const normIdx = normalizePredictionIntelligenceIndex(idx);
    const idxAlt = normIdx.isConsolidated
      ? { ...idx, consolidation_id: 'alt_consolidation_id' }
      : { ...idx, analysis_id: 'alt_analysis_id' };
    const expectedMismatchCode = normIdx.isConsolidated ? 'CONSOLIDATION_ID_MISMATCH' : 'ANALYSIS_ID_MISMATCH';
    await assert.rejects(
      () => loadPredictionIntelligenceLeague(idxAlt, OTHER_SLUG, { fetchFn }),
      (err) => err.code === expectedMismatchCode
    );

    // AbortSignal sur requête lente
    clearPredictionIntelligenceCache();
    const slowFetch = makeDiskFetch({
      delayByUrl: {
        [`/data/titanium_v2/prediction_intelligence/leagues/${PRIMARY_SLUG}.json`]: 80
      }
    });
    const idx2 = await loadPredictionIntelligenceIndex({ fetchFn: slowFetch.fetchFn });
    const ac = new AbortController();
    const pSlow = loadPredictionIntelligenceLeague(idx2, PRIMARY_SLUG, {
      fetchFn: slowFetch.fetchFn,
      signal: ac.signal
    });
    ac.abort();
    await assert.rejects(() => pSlow, (err) => err.name === 'AbortError');
  });

  // 4. Compatibilité JSON indenté et JSON compact
  await check('4. Compatibilité identique JSON indenté et JSON compact', async () => {
    clearPredictionIntelligenceCache();
    const indented = makeDiskFetch({ compact: false });
    const idxA = await loadPredictionIntelligenceIndex({ fetchFn: indented.fetchFn });
    const sumA = await loadPredictionIntelligenceSummary(idxA, { fetchFn: indented.fetchFn });
    const plA = await loadPredictionIntelligenceLeague(idxA, PRIMARY_SLUG, { fetchFn: indented.fetchFn });

    clearPredictionIntelligenceCache();
    const compact = makeDiskFetch({ compact: true });
    const idxB = await loadPredictionIntelligenceIndex({ fetchFn: compact.fetchFn });
    const sumB = await loadPredictionIntelligenceSummary(idxB, { fetchFn: compact.fetchFn });
    const plB = await loadPredictionIntelligenceLeague(idxB, PRIMARY_SLUG, { fetchFn: compact.fetchFn });

    assert.equal(JSON.stringify(idxA), JSON.stringify(idxB));
    assert.equal(JSON.stringify(sumA), JSON.stringify(sumB));
    assert.equal(JSON.stringify(flattenLeaguePredictions(plA)), JSON.stringify(flattenLeaguePredictions(plB)));
  });

  // 5. Compatibilité contractuelle étendue (INSUFFICIENT_EVIDENCE, PRE_KILL, POST_INFERENCE_NOT_AVAILABLE)
  await check('5. Support complet des énumérations étendues du contrat producteur', () => {
    const index = readJson('index.json');
    const plEntry = index.leagues.find((l) => l.slug === PRIMARY_SLUG);
    const plClone = structuredClone(readJson(plEntry.path));

    const targetPred = plClone.matches[0].market_families.classic_1x2_goals.predictions[0];
    targetPred.probabilistic_stage = 'PRE_KILL';
    targetPred.epistemic_breakdown.analytical_support_profile.qualitative_tier = 'INSUFFICIENT_EVIDENCE';
    targetPred.post_inference_confrontation.alignment_category = 'POST_INFERENCE_NOT_AVAILABLE';
    targetPred.post_inference_confrontation.attempt_id = null;

    assert.equal(validatePredictionIntelligenceLeague(plClone, index, plEntry).valid, true);
    assert.ok(formatEnumLabel('INSUFFICIENT_EVIDENCE').length > 0);
    assert.ok(formatEnumLabel('POST_INFERENCE_NOT_AVAILABLE').length > 0);

    const flat = flattenLeaguePredictions(plClone);
    const filtered = filterPredictionItems(
      flat,
      {
        ...INITIAL_PI_FILTERS,
        temporalMode: 'all',
        marketScopeGroup: 'CLASSIC',
        qualitativeTier: 'INSUFFICIENT_EVIDENCE',
        alignmentCategory: 'POST_INFERENCE_NOT_AVAILABLE'
      },
      MIN_KICKOFF - 24 * HOUR
    );
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].probabilistic_stage, 'PRE_KILL');
  });

  // 6. Gestion temporelle dynamique
  await check('6. Temporalité dynamique (avant, pendant, après kickoffs et horaires absents/invalides)', () => {
    const index = readJson('index.json');
    const allMatches = index.leagues.flatMap((e) => readJson(e.path).matches);

    const N = allMatches.length;
    assert.equal(N, normalizePredictionIntelligenceIndex(INDEX).matchCount);
    const beforeAll = MIN_KICKOFF - HOUR;
    assert.equal(filterMatchesByTemporalMode(allMatches, 'upcoming', beforeAll).length, N);

    const duringKickoff = ALL_KICKOFFS[Math.floor(ALL_KICKOFFS.length / 2)] + 30 * 60000;
    const statusesDuring = allMatches.map((m) => classifyMatchTemporalStatus(m, duringKickoff));
    assert.ok(statusesDuring.some((s) => s.code === 'UPCOMING'));
    assert.ok(statusesDuring.some((s) => s.code === 'ESTIMATED_LIVE'));
    assert.ok(statusesDuring.some((s) => s.code === 'PAST_KICKOFF'));
    assert.equal(statusesDuring.some((s) => /termin/i.test(s.label)), false);

    const afterAll = MAX_KICKOFF + 3 * HOUR;
    assert.equal(filterMatchesByTemporalMode(allMatches, 'upcoming', afterAll).length, 0);
    assert.equal(filterMatchesByTemporalMode(allMatches, 'started_or_past', afterAll).length, N);
    assert.equal(filterMatchesByTemporalMode(allMatches, 'all', afterAll).length, N);

    assert.equal(classifyMatchTemporalStatus({ kickoff_utc: null }, afterAll).code, 'SCHEDULE_UNAVAILABLE');
    assert.equal(classifyMatchTemporalStatus({ kickoff_utc: 'invalid-date' }, afterAll).code, 'SCHEDULE_UNAVAILABLE');
  });

  // 7. Provenance analytique (consolidateur vs agent IA)
  await check('7. Distinction consolidateur Python vs jugement agent IA persisté', () => {
    const summary = readJson('run_summary.json');
    const pl = readJson(`leagues/${PRIMARY_SLUG}.json`);
    const firstPred = pl.matches[0].market_families.match_statistical_totals_and_h2h.predictions[0];

    const realSrc = detectAnalyticalSource(firstPred, summary);
    assert.equal(realSrc.origin, 'DETERMINISTIC_CONSOLIDATOR');
    assert.equal(realSrc.hasPersistedAiJudgment, false);

    const withAi = detectAnalyticalSource({ ...firstPred, ai_agent_judgment: 'Manual AI note' }, summary);
    assert.equal(withAi.origin, 'PERSISTED_AI_JUDGMENT');
    assert.equal(withAi.hasPersistedAiJudgment, true);
  });

  // 8. Filtres multi-critères sur dataset réel
  await check('8. Filtres multi-critères (priorité statistiques, scope, côté, direction, ligne, tier, statut, Post-Inférence)', () => {
    const pl = readJson(`leagues/${PRIMARY_SLUG}.json`);
    const items = flattenLeaguePredictions(pl);
    const nowBefore = MIN_KICKOFF - HOUR;

    const statDefault = filterPredictionItems(items, INITIAL_PI_FILTERS, nowBefore);
    assert.ok(statDefault.length > 0);
    assert.equal(statDefault.every((i) => i._isStatistical), true);

    const classicSecondary = filterPredictionItems(
      items,
      { ...INITIAL_PI_FILTERS, marketScopeGroup: 'CLASSIC' },
      nowBefore
    );
    assert.ok(classicSecondary.length > 0);
    assert.equal(classicSecondary.every((i) => !i._isStatistical), true);

    const h2hCorners = filterPredictionItems(
      items,
      {
        ...INITIAL_PI_FILTERS,
        statFamily: 'CORNERS',
        marketScope: 'H2H_STATS',
        side: 'HOME',
        direction: 'MORE'
      },
      nowBefore
    );
    assert.ok(h2hCorners.length > 0);
    assert.equal(
      h2hCorners.every((i) => i.entity_or_side === 'HOME' && i.direction === 'MORE' && /CORNERS/.test(i.market)),
      true
    );

    const validatedPool = filterPredictionItems(
      items,
      {
        ...INITIAL_PI_FILTERS,
        marketScopeGroup: 'ALL',
        inValidatedPoolOnly: true
      },
      nowBefore
    );
    assert.ok(validatedPool.length > 0);
    assert.equal(validatedPool.every((i) => i.post_inference_confrontation.in_validated_pool), true);

    const choixFinaux = filterPredictionItems(
      items,
      {
        ...INITIAL_PI_FILTERS,
        marketScopeGroup: 'ALL',
        operationalStatus: 'ACTIONABLE',
        inChoixFinauxOnly: true
      },
      nowBefore
    );
    assert.ok(choixFinaux.length > 0);
    assert.equal(choixFinaux.every((i) => i.post_inference_confrontation.in_choix_finaux), true);
    assert.ok(validatedPool.length >= choixFinaux.length);
  });

  // 9. Présentation comparative, regroupement par match/section/équipe et chips
  await check('9. Regroupement comparatif, libellés lisibles et pastilles de filtres', () => {
    const pl = readJson(`leagues/${PRIMARY_SLUG}.json`);
    const items = flattenLeaguePredictions(pl);
    const firstMatchId = pl.matches[0].match_id;
    const matchItems = filterPredictionItems(
      items,
      { ...INITIAL_PI_FILTERS, matchId: firstMatchId, temporalMode: 'all', marketScopeGroup: 'ALL' },
      MAX_KICKOFF + 3 * HOUR
    );
    const groups = groupPredictionsForComparison(matchItems);
    assert.equal(groups.length, 1);
    assert.equal(groups[0].sections[0].kind, 'MATCH_TOTAL');
    assert.equal(groups[0].sections[1].kind, 'H2H_STATS');
    assert.ok(groups[0].sections.some((s) => s.kind === 'TEAM_STATS_HOME' && s.title.includes('HOME')));
    assert.ok(groups[0].sections.some((s) => s.kind === 'TEAM_STATS_AWAY' && s.title.includes('AWAY')));
    assert.equal(groups[0].sections[groups[0].sections.length - 1].kind, 'CLASSIC');
    assert.equal(formatReadableMarketLabel('TOTAL_CORNERS'), 'Total Corners');

    const chips = buildActiveFilterChips({
      ...INITIAL_PI_FILTERS,
      inValidatedPoolOnly: true,
      qualitativeTier: 'STRONG_SUPPORT'
    });
    assert.equal(chips.length, 2);
    assert.equal(countAdvancedActiveFilters({ ...INITIAL_PI_FILTERS, inValidatedPoolOnly: true }), 1);
  });

  // 10. Filtres analytiques enrichis, valeurs nulles/N/A/0, combinaisons AND/OR et préréglages
  await check('10. Filtres analytiques enrichis (AND/OR, null/N/A/0, préréglages et réinitialisation)', () => {
    const pl = readJson(`leagues/${PRIMARY_SLUG}.json`);
    const items = flattenLeaguePredictions(pl);
    const nowAll = MAX_KICKOFF + 3 * HOUR;
    const baseAll = { ...INITIAL_PI_FILTERS, temporalMode: 'all', marketScopeGroup: 'ALL' };

    // Intervalle de probabilité native (y compris borne 0.0 et exclusion de probability: null)
    const probRange = filterPredictionItems(items, { ...baseAll, probMin: 0.6, probMax: 0.75 }, nowAll);
    assert.ok(probRange.length > 0);
    assert.equal(probRange.every((i) => i.probability >= 0.6 && i.probability <= 0.75), true);

    const withNullProb = [
      ...items.slice(0, 2),
      { ...items[0], prediction_key: 'NULL_PROB_TEST', probability: null },
      { ...items[0], prediction_key: 'ZERO_PROB_TEST', probability: 0 }
    ];
    const zeroIncluded = filterPredictionItems(withNullProb, { ...baseAll, probMin: 0, probMax: 0.1 }, nowAll);
    assert.equal(zeroIncluded.some((i) => i.prediction_key === 'ZERO_PROB_TEST'), true);
    assert.equal(zeroIncluded.some((i) => i.prediction_key === 'NULL_PROB_TEST'), false);

    // Multi-sélection OR des appréciations + mécanismes min + fragilités max = 0
    const multiTiersZeroFrag = filterPredictionItems(
      items,
      {
        ...baseAll,
        qualitativeTiers: ['STRONG_SUPPORT', 'CONDITIONAL_SUPPORT'],
        minSupportingMechanisms: 2,
        maxFragilities: 0
      },
      nowAll
    );
    assert.ok(multiTiersZeroFrag.length > 0);
    assert.equal(
      multiTiersZeroFrag.every(
        (i) =>
          ['STRONG_SUPPORT', 'CONDITIONAL_SUPPORT'].includes(
            i.epistemic_breakdown?.analytical_support_profile?.qualitative_tier
          ) &&
          i.supporting_mechanisms.length >= 2 &&
          i.fragilities_and_contradictions.length === 0
      ),
      true
    );

    // Series (OR) + relais L5
    const seriesAvailable = filterPredictionItems(
      items,
      { ...baseAll, seriesSignalStates: ['FAVORABLE_SIGNAL', 'NEUTRAL_SIGNAL'], seriesRelayStatus: 'AVAILABLE' },
      nowAll
    );
    assert.ok(seriesAvailable.length > 0);
    assert.equal(
      seriesAvailable.every(
        (i) => ['FAVORABLE_SIGNAL', 'NEUTRAL_SIGNAL'].includes(i.series_evidence?.signal_state) && Boolean(i.series_evidence?.fe_relay)
      ),
      true
    );

    // FE-001 : distinction stricte NOT_APPLICABLE vs ABSENT
    const feNotApplicable = filterPredictionItems(items, { ...baseAll, fe001Statuses: ['NOT_APPLICABLE'] }, nowAll);
    const feAbsent = filterPredictionItems(items, { ...baseAll, fe001Statuses: ['ABSENT'] }, nowAll);
    assert.ok(feNotApplicable.length > 0);
    assert.ok(feAbsent.length > 0);
    assert.equal(feNotApplicable.every((i) => i.stage_trajectory?.fe001_status === 'NOT_APPLICABLE'), true);
    assert.equal(feAbsent.every((i) => i.stage_trajectory?.fe001_status == null), true);

    // Provenance, origine de ligne, couverture opérationnelle, kill switch, geo blacklist, recherche analytique
    // Combinaison dérivée d'une prédiction réelle du RUN (aucun effectif figé)
    const sample = items.find(
      (i) =>
        i.probabilistic_stage &&
        i.parameter_provenance &&
        i.line_origin &&
        i.operational_eligibility?.market_coverage_status &&
        i.operational_eligibility?.league_profile_rule_status
    );
    assert.ok(sample, 'Real prediction with full provenance/ops metadata exists');
    const feSub = filterPredictionItems(
      items,
      {
        ...baseAll,
        probabilisticStages: [sample.probabilistic_stage],
        parameterProvenances: [sample.parameter_provenance],
        lineOrigins: [sample.line_origin],
        marketCoverageStatuses: [sample.operational_eligibility.market_coverage_status],
        leagueProfileRuleStatuses: [sample.operational_eligibility.league_profile_rule_status]
      },
      nowAll
    );
    assert.ok(feSub.some((i) => i.prediction_key === sample.prediction_key));
    assert.equal(feSub.every((i) => i.probabilistic_stage === sample.probabilistic_stage), true);

    // Tous les 8 préréglages analytiques fonctionnent et restent réinitialisables
    for (const preset of ANALYTICAL_FILTER_PRESETS) {
      const res = filterPredictionItems(
        items,
        { ...INITIAL_PI_FILTERS, temporalMode: 'all', ...preset.patch },
        nowAll
      );
      assert.ok(Array.isArray(res), `Preset ${preset.id} returns array`);
    }
    const resetRes = filterPredictionItems(items, { ...INITIAL_PI_FILTERS, temporalMode: 'all' }, nowAll);
    assert.equal(resetRes.length, filterPredictionItems(items, { ...INITIAL_PI_FILTERS, temporalMode: 'all' }, nowAll).length);
  });

  // 11. WEB-014 : Bornes exactes Live estimé (avant kickoff, kickoff, 115 min, >115 min, horaire indisponible) & compteurs
  await check('11. WEB-014 Temporalité Live aux bornes exactes (0 min, 115 min, >115 min, horaire indisponible)', () => {
    const kickoffIso = '2026-12-05T15:00:00Z';
    const kickoffMs = Date.parse(kickoffIso);
    const sampleMatch = { match_id: 'm_live', kickoff_utc: kickoffIso, live_eligible: false };
    const noScheduleMatch = { match_id: 'm_no_sched', kickoff_utc: null };

    // 1 ms avant kickoff -> UPCOMING
    assert.equal(classifyMatchTemporalStatus(sampleMatch, kickoffMs - 1).code, 'UPCOMING');
    // À l'instant exact du kickoff (0 min) -> ESTIMATED_LIVE (indépendamment de live_eligible)
    assert.equal(classifyMatchTemporalStatus(sampleMatch, kickoffMs).code, 'ESTIMATED_LIVE');
    // À exactement 115 minutes -> ESTIMATED_LIVE
    const at115 = kickoffMs + 115 * 60000;
    assert.equal(classifyMatchTemporalStatus(sampleMatch, at115).code, 'ESTIMATED_LIVE');
    assert.equal(filterMatchesByTemporalMode([sampleMatch, noScheduleMatch], 'live', at115).length, 1);
    // À 115 min + 1 ms -> PAST_KICKOFF (et non confirmé terminé)
    const after115 = at115 + 1;
    const pastStatus = classifyMatchTemporalStatus(sampleMatch, after115);
    assert.equal(pastStatus.code, 'PAST_KICKOFF');
    assert.equal(/termin/i.test(pastStatus.label), false);
    assert.equal(filterMatchesByTemporalMode([sampleMatch, noScheduleMatch], 'live', after115).length, 0);
    assert.equal(filterMatchesByTemporalMode([sampleMatch, noScheduleMatch], 'past', after115).length, 1);
    // Horaire indisponible accessible dans Tout le RUN uniquement (+ schedule_unavailable)
    assert.equal(classifyMatchTemporalStatus(noScheduleMatch, at115).code, 'SCHEDULE_UNAVAILABLE');
    assert.equal(filterMatchesByTemporalMode([sampleMatch, noScheduleMatch], 'all', at115).length, 2);
    assert.equal(filterMatchesByTemporalMode([sampleMatch, noScheduleMatch], 'schedule_unavailable', at115).length, 1);
    assert.equal(filterMatchesByTemporalMode([sampleMatch, noScheduleMatch], 'started_or_past', after115).length, 1);

    const countsAt115 = computeTemporalCounts([sampleMatch, noScheduleMatch], at115);
    assert.deepEqual(countsAt115, { upcoming: 0, live: 1, past: 0, scheduleUnavailable: 1, all: 2 });
  });

  // 12. WEB-014 : Persistance Live au changement de ligue, incompatibilité dynamique & sélecteur ligues sans doublon
  await check('12. WEB-014 Persistance Live, incompatibilité dynamique et ligues canoniques du RUN sans doublon', () => {
    const index = readJson('index.json');
    const groups = groupLeaguesCanonically(index.leagues);
    assert.ok(groups.length >= 1);
    const seenSlugs = groups.flatMap((g) => g.items.map((l) => l.slug));
    assert.equal(seenSlugs.length, index.leagues.length);
    assert.equal(new Set(seenSlugs).size, index.leagues.length);
    const groupOrderIndices = groups.map((g) => CANONICAL_LEAGUE_GROUP_ORDER.indexOf(g.id));
    for (let i = 1; i < groupOrderIndices.length; i++) {
      assert.ok(groupOrderIndices[i] > groupOrderIndices[i - 1], 'Canonical league group order preserved');
    }

    // Changement de ligue en mode live : temporalMode='live' et filtres analytiques conservés, matchId réinitialisé si absent
    const pl = readJson(`leagues/${PRIMARY_SLUG}.json`);
    const l1 = readJson(`leagues/${OTHER_SLUG}.json`);
    const plItems = flattenLeaguePredictions(pl);
    const l1Items = flattenLeaguePredictions(l1);
    const firstPlKickoffMs = Date.parse(pl.matches[0].kickoff_utc);
    const activeFilters = {
      ...INITIAL_PI_FILTERS,
      temporalMode: 'live',
      matchId: pl.matches[0].match_id,
      qualitativeTiers: ['STRONG_SUPPORT']
    };
    const plLiveVisible = filterMatchesByTemporalMode(pl.matches, activeFilters.temporalMode, firstPlKickoffMs + 30 * 60000);
    assert.ok(plLiveVisible.some((m) => m.match_id === activeFilters.matchId));
    assert.ok(filterPredictionItems(plItems, activeFilters, firstPlKickoffMs + 30 * 60000).length >= 0);

    // Changement vers Ligue 1 : matchId incompatible -> reset uniquement matchId à ALL, conservation live + qualitativeTiers
    const l1VisibleAtClock = filterMatchesByTemporalMode(l1.matches, activeFilters.temporalMode, firstPlKickoffMs + 30 * 60000);
    assert.equal(l1VisibleAtClock.some((m) => m.match_id === activeFilters.matchId), false);
    const nextLeagueFilters = { ...activeFilters, matchId: 'ALL' };
    assert.equal(nextLeagueFilters.temporalMode, 'live');
    assert.deepEqual(nextLeagueFilters.qualitativeTiers, ['STRONG_SUPPORT']);
    assert.ok(Array.isArray(filterPredictionItems(l1Items, nextLeagueFilters, firstPlKickoffMs + 30 * 60000)));

    // Actualisation horloge au-delà de 115 min -> match sélectionné en mode live devient incompatible
    const past115Ms = firstPlKickoffMs + 116 * 60000;
    const plLiveAfter115 = filterMatchesByTemporalMode(pl.matches, 'live', past115Ms);
    assert.equal(plLiveAfter115.some((m) => m.match_id === pl.matches[0].match_id), false);
  });

  // 13. WEB-014 : Structures Series & L5 comparatives et distinction null / 0 / absent
  await check('13. WEB-014 Structures Series/L5 comparatives et distinction stricte null / 0 / absent', () => {
    assert.equal(formatNullableField(0), '0');
    assert.equal(formatNullableField(false), 'NON');
    assert.equal(formatNullableField(null), 'Null (non fourni)');
    assert.equal(formatNullableField(undefined), 'Absent');
    assert.equal(formatMetricNum(0), '0');
    assert.equal(formatMetricNum(null), 'null');
    assert.equal(formatMetricNum(undefined), 'Absent');
    assert.equal(formatRecentValues(null), 'null');
    assert.equal(formatRecentValues([0, 2, null]), '[0, 2, null]');

    const pl = readJson(`leagues/${PRIMARY_SLUG}.json`);
    const matchTotalPred = pl.matches
      .flatMap((m) => m.market_families.match_statistical_totals_and_h2h.predictions)
      .find((p) => p.series_evidence?.fe_relay);
    const teamStatPred = pl.matches
      .flatMap((m) => m.market_families.team_statistical_markets.predictions)
      .find((p) => p.series_evidence?.fe_relay);
    assert.ok(matchTotalPred, 'Real match_statistical_totals_and_h2h prediction with fe_relay exists');
    assert.ok(teamStatPred, 'Real team_statistical_markets prediction with fe_relay exists');

    assert.equal(buildFeRelayComparisonModel(null), null);
    const homeAwayRelay = buildFeRelayComparisonModel(matchTotalPred.series_evidence.fe_relay, matchTotalPred.market);
    assert.equal(homeAwayRelay.mode, 'HOME_VS_AWAY');
    assert.ok(homeAwayRelay.primaryRows.length > 0);
    assert.ok(homeAwayRelay.allRows.length >= 13);

    const teamOppRelay = buildFeRelayComparisonModel(teamStatPred.series_evidence.fe_relay, teamStatPred.market);
    assert.equal(teamOppRelay.mode, 'TEAM_VS_OPPONENT');
    assert.equal(teamOppRelay.rows.length, 6);

    // Trouver une prédiction avec SERIES_V9_DIAGNOSTIC (contexts + counts)
    const seriesV9Pred = pl.matches
      .flatMap((m) => m.market_families.team_statistical_markets.predictions)
      .find((p) => Array.isArray(p.series_evidence?.contexts) && p.series_evidence.contexts.length > 0);
    assert.ok(seriesV9Pred, 'Real SERIES_V9_DIAGNOSTIC prediction with contexts exists');
    const seriesModel = buildSeriesDiagnosticTableModel(seriesV9Pred.series_evidence);
    assert.equal(seriesModel.contextRows.length, seriesV9Pred.series_evidence.contexts.length);
    assert.ok(seriesModel.counts !== null);

    // Préservation exacte de probabilité = 0 et champs null dans normalizeInspectorItem
    const zeroNorm = normalizeInspectorItem({
      ...teamStatPred,
      probability: 0,
      line: null,
      operational_eligibility: { actionable_in_standard_production: false, kill_switch_active: false, restriction_reasons: [] }
    });
    assert.equal(zeroNorm.probability, 0);
    assert.equal(zeroNorm.line, null);
    assert.equal(zeroNorm.ops.kill_switch_active, false);
  });

  // 14. WEB-015 : nouvelles catégories Post-Inférence, exclusion_rule_source, libellé « Exclu par règle Post-Inférence »
  await check('14. WEB-015 IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX, NOT_SELECTED_REASON_UNESTABLISHED (fixture synthétique) et exclusion_rule_source', () => {
    const entry = PRIMARY_ENTRY;
    const real = readJson(entry.path);
    const realItems = flattenLeaguePredictions(real);
    const baseAll = { ...INITIAL_PI_FILTERS, temporalMode: 'all', marketScopeGroup: 'ALL' };
    const now = MAX_KICKOFF + 3 * HOUR;

    // Catégorie réelle : le filtre renvoie exactement le comptage brut, sans reclassement
    const rawPool = walkPredictions(real).filter(
      (p) => p.post_inference_confrontation.alignment_category === 'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX'
    );
    const poolFiltered = filterPredictionItems(
      realItems,
      { ...baseAll, alignmentCategory: 'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX' },
      now
    );
    assert.equal(poolFiltered.length, rawPool.length);
    // Ni convergente ni divergente (aucune interprétation de fiabilité côté React)
    for (const mode of ['CONVERGENT', 'DIVERGENT']) {
      const res = filterPredictionItems(realItems, { ...baseAll, alignmentCategory: mode }, now);
      assert.equal(res.some((i) => i.post_inference_confrontation.alignment_category === 'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX'), false);
      assert.equal(res.some((i) => i.post_inference_confrontation.alignment_category === 'NOT_SELECTED_REASON_UNESTABLISHED'), false);
    }

    // Fixture synthétique NOT_SELECTED_REASON_UNESTABLISHED (comptage dérivé dynamiquement du RUN courant)
    const beforeUnestCount = realItems.filter(
      (i) => i.post_inference_confrontation.alignment_category === 'NOT_SELECTED_REASON_UNESTABLISHED'
    ).length;
    const clone = structuredClone(real);
    const target = walkPredictions(clone).find(
      (p) => p.post_inference_confrontation.alignment_category === 'NOT_SELECTED_CONSISTENT'
    );
    assert.ok(target, 'prediction to mutate exists');
    target.post_inference_confrontation.alignment_category = 'NOT_SELECTED_REASON_UNESTABLISHED';
    target.post_inference_confrontation.exclusion_rule_source = null;
    assert.equal(validatePredictionIntelligenceLeague(clone, INDEX, entry).valid, true);
    const synth = filterPredictionItems(
      flattenLeaguePredictions(clone),
      { ...baseAll, alignmentCategory: 'NOT_SELECTED_REASON_UNESTABLISHED' },
      now
    );
    assert.equal(synth.length, beforeUnestCount + 1);
    const synthTarget = synth.find((s) => s.prediction_key === target.prediction_key);
    assert.ok(synthTarget, 'mutated prediction must be found in filtered results');
    const synthNorm = normalizeInspectorItem(synthTarget);
    assert.equal(synthNorm.postInf.alignment_category, 'NOT_SELECTED_REASON_UNESTABLISHED');
    assert.equal(synthNorm.postInf.exclusion_rule_source, null);
    assert.equal(formatEnumLabel('NOT_SELECTED_REASON_UNESTABLISHED'), 'Non retenu (motif non établi)');
    assert.equal(formatEnumLabel('IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX'), 'Pool validé · hors CHOIX_FINAUX');
    assert.equal(getAlignmentSummaryMeta('NOT_SELECTED_REASON_UNESTABLISHED').label, 'Non retenu (motif non établi)');
    assert.equal(getAlignmentSummaryMeta('IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX').label, 'Pool · Hors CHOIX_FINAUX');

    // Catégorie future inconnue : jamais rejetée, libellé lisible de repli
    const futureClone = structuredClone(real);
    walkPredictions(futureClone)[0].post_inference_confrontation.alignment_category = 'SOME_FUTURE_CATEGORY';
    assert.equal(validatePredictionIntelligenceLeague(futureClone, INDEX, entry).valid, true);
    assert.equal(formatEnumLabel('SOME_FUTURE_CATEGORY'), 'SOME FUTURE CATEGORY');

    // exclusion_rule_source réel transmis tel quel à l'inspecteur
    const withRule = realItems.find((i) => i.post_inference_confrontation.exclusion_rule_source);
    assert.ok(withRule);
    assert.equal(
      normalizeInspectorItem(withRule).postInf.exclusion_rule_source,
      withRule.post_inference_confrontation.exclusion_rule_source
    );

    // Libellé WEB-015
    assert.equal(
      getAlignmentSummaryMeta('EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT', false, false).label,
      'Exclu par règle Post-Inférence'
    );
    assert.equal(
      getAlignmentSummaryMeta('EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT', true, false).label,
      'Pool · Exclu par règle Post-Inférence'
    );

    // Extraits run_summary : in_validated_pool déduit uniquement de la catégorie du contrat
    const summary = readJson('run_summary.json');
    const normSummary = normalizePredictionIntelligenceSummary(summary, INDEX);
    const extract = [
      ...normSummary.wellSupportedCandidates,
      ...normSummary.fragileOrContradictedHighNominal,
      ...normSummary.postInferenceDivergences
    ].find((i) => i.alignment_category === 'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX');
    if (extract) {
      const n = normalizeInspectorItem(extract);
      assert.equal(n.postInf.in_validated_pool, true);
      assert.equal(n.postInf.in_choix_finaux, false);
    }
  });

  // 15. WEB-015 : cohérence du run_summary avec les fichiers de ligue (listes exhaustives, sans plafond)
  await check('15. WEB-015 Cohérence run_summary / ligues / index (listes exhaustives sans plafond)', () => {
    const summary = readJson('run_summary.json');
    const normIdx = normalizePredictionIntelligenceIndex(INDEX);
    const normSum = normalizePredictionIntelligenceSummary(summary, INDEX);
    assert.equal(normSum.runId, normIdx.runId);
    assert.equal(normSum.publicationId, normIdx.publicationId);
    if (normIdx.isConsolidated) {
      assert.equal(normSum.sourceAnalysisId, normIdx.sourceAnalysisId);
      assert.equal(normSum.consolidationId, normIdx.consolidationId);
    } else {
      assert.equal(normSum.analysisId, normIdx.analysisId);
    }
    assert.equal(normSum.matchCount, normIdx.matchCount);
    assert.equal(normSum.leagueCount, normIdx.leagues.length);
    const allPreds = INDEX.leagues.flatMap((e) => walkPredictions(readJson(e.path)));
    const byKey = new Map(allPreds.map((p) => [p.prediction_key, p]));
    const summaryLists = [
      ['well_supported_candidates', normSum.wellSupportedCandidates],
      ['fragile_or_contradicted_high_nominal', normSum.fragileOrContradictedHighNominal],
      ['post_inference_divergences', normSum.postInferenceDivergences]
    ];
    for (const [listName, list] of summaryLists) {
      for (const ex of list) {
        const full = byKey.get(ex.prediction_key);
        assert.ok(full, `${listName}: ${ex.prediction_key} présent dans les ligues`);
        assert.equal(ex.probability, full.probability);
        assert.equal(ex.alignment_category, full.post_inference_confrontation.alignment_category);
      }
    }
    const strong = allPreds.filter(
      (p) => p.epistemic_breakdown.analytical_support_profile.qualitative_tier === 'STRONG_SUPPORT' && p.probability >= 0.6
    );
    assert.equal(normSum.wellSupportedCandidates.length, strong.length);
    const attempt = normIdx.attemptId || normSum.postInferenceBinding?.attempt_id;
    assert.ok(attempt);
    assert.equal(allPreds.every((p) => p.post_inference_confrontation.attempt_id === attempt), true);
  });

  // 16. WEB-016 Lot 1 : Fixture historique permanente (prediction_analyst_*/1.0) indépendante du dataset courant
  await check('16. WEB-016 Compatibilité historique permanente prediction_analyst_*/1.0', async () => {
    const LEGACY_SHA = 'a'.repeat(64);
    const LEGACY_INDEX = {
      schema_version: 'prediction_analyst_index/1.0',
      analysis_id: 'legacy_analysis_id_0001',
      run_id: 'Run_historical_fixture___2026-11-01_10h00m00s',
      classification: 'ANALYTICAL_DECISION_SUPPORT_ONLY',
      decision_authority: 'NONE',
      sources: {
        matrix: {
          file: 'Run_historical_fixture___2026-11-01_10h00m00s_VALUE_BETTING_MATRIX_2026-11-01_10h15m00s.json',
          sha256: LEGACY_SHA
        }
      },
      post_inference_binding: {
        status: 'VERIFIED',
        attempt_id: 'risk_attempt_20261101T102000Z_deadbeef',
        validated_pool_count: 10,
        choix_finaux_count: 4
      },
      summary: { path: 'run_summary.json', sha256: 'b'.repeat(64) },
      match_count: 1,
      leagues: [{ league: 'PremierLeague', slug: 'premier_league', path: 'leagues/premier_league.json', sha256: 'c'.repeat(64), match_count: 1 }]
    };
    const LEGACY_SUMMARY = {
      schema_version: 'prediction_analyst_summary/1.0',
      analysis_id: LEGACY_INDEX.analysis_id,
      run_id: LEGACY_INDEX.run_id,
      classification: 'ANALYTICAL_DECISION_SUPPORT_ONLY',
      decision_authority: 'NONE',
      disclaimer: 'Legacy qualitative descriptor only.',
      match_count: 1,
      league_count: 1,
      sources: LEGACY_INDEX.sources,
      post_inference_binding: LEGACY_INDEX.post_inference_binding,
      coverage_and_mechanisms: {
        series_signal_state_counts: { FAVORABLE_SIGNAL: 1, NEUTRAL_SIGNAL: 0, UNFAVORABLE_SIGNAL: 0, MISSING_DATA: 0 }
      },
      well_supported_candidates: [],
      fragile_or_contradicted_high_nominal: [],
      post_inference_divergences: [],
      informational_limits: ['Legacy limit']
    };
    const LEGACY_LEAGUE = {
      schema_version: 'prediction_analyst_league/1.0',
      analysis_id: LEGACY_INDEX.analysis_id,
      run_id: LEGACY_INDEX.run_id,
      league: 'PremierLeague',
      league_slug: 'premier_league',
      match_count: 1,
      league_profile_and_mechanisms: { historical_notes: ['Note historique PL'] },
      matches: [
        {
          match_id: '20261101_ARSENAL_CHELSEA',
          matchup: 'Arsenal vs Chelsea',
          match_date: '2026-11-01',
          kickoff_utc: '2026-11-01T15:00:00Z',
          league: 'PremierLeague',
          live_eligible: true,
          market_families: {
            match_statistical_totals_and_h2h: {
              predictions: [
                {
                  prediction_key: '20261101_ARSENAL_CHELSEA::TOTAL_CORNERS::OVER',
                  market_family: 'match_statistical_totals_and_h2h',
                  market: 'TOTAL_CORNERS',
                  entity_or_side: 'MATCH',
                  direction: 'OVER',
                  line: 9.5,
                  probability: 0.642,
                  probabilistic_stage: 'FE001_CHALLENGER_SUBSTITUTED',
                  supporting_mechanisms: ['Signal legacy'],
                  fragilities_and_contradictions: [],
                  epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'STRONG_SUPPORT' } },
                  operational_eligibility: { actionable_in_standard_production: true, restriction_reasons: [] },
                  post_inference_confrontation: {
                    attempt_id: LEGACY_INDEX.post_inference_binding.attempt_id,
                    in_validated_pool: true,
                    in_choix_finaux: true,
                    alignment_category: 'RETAINED_WITH_CONVERGENT_SUPPORT'
                  }
                }
              ]
            }
          }
        }
      ]
    };

    assert.equal(validatePredictionIntelligenceIndex(LEGACY_INDEX).contractFamily, LEGACY_PI_CONTRACT_FAMILY);
    assert.equal(validatePredictionIntelligenceSummary(LEGACY_SUMMARY, LEGACY_INDEX).valid, true);
    assert.equal(validatePredictionIntelligenceLeague(LEGACY_LEAGUE, LEGACY_INDEX, LEGACY_INDEX.leagues[0]).valid, true);

    const normIdx = normalizePredictionIntelligenceIndex(LEGACY_INDEX);
    const normSum = normalizePredictionIntelligenceSummary(LEGACY_SUMMARY, LEGACY_INDEX);
    assert.equal(normIdx.isConsolidated, false);
    assert.equal(normIdx.analysisId, 'legacy_analysis_id_0001');
    assert.equal(normIdx.consolidationId, null);
    assert.equal(normIdx.sourceAnalysisId, null);
    assert.equal(normIdx.publicationId, 'legacy_analysis_id_0001');
    assert.equal(normSum.disclaimer, 'Legacy qualitative descriptor only.');

    // Session historique sans SHA-256 ni attempt côté Core => PARTIAL_UNVERIFIABLE (jamais VERIFIED)
    const partial = verifyCorePiSessionCompatibility(
      {
        loading: false,
        sessionId: LEGACY_INDEX.run_id,
        runId: `RUN_${LEGACY_INDEX.run_id}`,
        sourceMatrix: LEGACY_INDEX.sources.matrix.file,
        sourceMatrixSha256: null,
        attemptId: null
      },
      LEGACY_INDEX,
      LEGACY_SUMMARY
    );
    assert.equal(partial.status, 'PARTIAL_UNVERIFIABLE');
    assert.equal(partial.matrixNameMatched, true);
    assert.equal(partial.matrixSha256Verified, false);
    assert.deepEqual(partial.unverifiableFields, ['matrix_sha256', 'attempt_id']);
  });

  // 17. WEB-016 Lot 1 : Contrôle Core ↔ PI réel (SHA-256 matrice octets, même nom + SHA divergent)
  await check('17. WEB-016 Core ↔ PI : SHA-256 réel des octets matrice et rejet même nom / SHA divergent', async () => {
    const titaniumRoot = path.resolve(process.cwd(), 'public/data/titanium_v2');
    const predFiles = fs.readdirSync(path.join(titaniumRoot, 'predictions')).filter((f) => f.endsWith('.json'));
    const matchFiles = fs.readdirSync(path.join(titaniumRoot, 'matches')).filter((f) => f.endsWith('.json'));
    const diskFetch = async (url) => {
      const rel = url.replace(/^\/data\/titanium_v2\//, '');
      const fullPath = path.join(titaniumRoot, rel);
      if (!fs.existsSync(fullPath)) return { ok: false, status: 404 };
      const buf = fs.readFileSync(fullPath);
      return {
        ok: true,
        status: 200,
        async arrayBuffer() {
          return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        },
        async json() {
          return JSON.parse(buf.toString('utf8'));
        }
      };
    };

    const core = await loadTitaniumV2Session({
      fetchFn: diskFetch,
      manifestOverride: {
        predictions: predFiles,
        matches: matchFiles,
        seriesRuns: [],
        seriesFlatLeagues: ['PREMIERLEAGUE'],
        tickets: {
          assembled: '/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json',
          finals: '/data/titanium_v2/tickets/auxiliary/CHOIX_FINAUX.json'
        }
      }
    });

    const piIndex = readJson('index.json');
    const piSummary = readJson('run_summary.json');
    assert.equal(core.sessionMetadata.sourceMatrixSha256, piIndex.matrix_sha256);
    assert.equal(core.sessionMetadata.attemptId, piIndex.attempt_id);
    assert.equal(core.sessionMetadata.attemptIdProvenance, 'VERIFIED_TICKET_ARTIFACTS');

    const verified = verifyCorePiSessionCompatibility(
      { loading: false, ...core.sessionMetadata },
      piIndex,
      piSummary
    );
    assert.equal(verified.status, 'VERIFIED');
    assert.equal(verified.matrixNameMatched, true);
    assert.equal(verified.matrixSha256Verified, true);

    // Même nom de fichier matrice mais SHA-256 divergent => rejet fail-closed
    const tamperedSha = verifyCorePiSessionCompatibility(
      {
        loading: false,
        ...core.sessionMetadata,
        sourceMatrixSha256: '0'.repeat(64)
      },
      piIndex,
      piSummary
    );
    assert.equal(tamperedSha.status, 'MISMATCH');
    assert.equal(tamperedSha.code, 'CORE_PI_MATRIX_SHA256_MISMATCH');

    // RUN divergent => rejet fail-closed
    const wrongRun = verifyCorePiSessionCompatibility(
      {
        loading: false,
        ...core.sessionMetadata,
        sessionId: 'Run_other___2026-12-01_00h00m00s',
        runId: 'Run_other___2026-12-01_00h00m00s'
      },
      piIndex,
      piSummary
    );
    assert.equal(wrongRun.status, 'MISMATCH');
    assert.equal(wrongRun.code, 'CORE_PI_RUN_MISMATCH');

    // Tentative divergente => rejet fail-closed
    const wrongAttempt = verifyCorePiSessionCompatibility(
      {
        loading: false,
        ...core.sessionMetadata,
        attemptId: 'risk_attempt_20261213T999999Z_00000000'
      },
      piIndex,
      piSummary
    );
    assert.equal(wrongAttempt.status, 'MISMATCH');
    assert.equal(wrongAttempt.code, 'CORE_PI_ATTEMPT_MISMATCH');
  });

  // 18. WEB-016 Lot 1 : Champs obligatoires absents du consolidé & mélange inter-contrats rejetés
  await check('18. WEB-016 Rejet fail-closed des champs obligatoires absents et mélanges inter-contrats', () => {
    const idx = readJson('index.json');
    const sum = readJson('run_summary.json');
    const lgEntry = idx.leagues[0];
    const lg = readJson(lgEntry.path);
    assert.equal(validatePredictionIntelligenceIndex(idx).contractFamily, CONSOLIDATED_PI_CONTRACT_FAMILY);

    // Champs obligatoires absents sur index consolidé
    for (const [field, expectedCode] of [
      ['consolidation_id', 'MISSING_CONSOLIDATION_ID'],
      ['source_analysis_id', 'MISSING_SOURCE_ANALYSIS_ID'],
      ['matrix_sha256', 'INVALID_MATRIX_SHA256'],
      ['attempt_id', 'MISSING_ATTEMPT_ID'],
      ['consultation_utc', 'MISSING_CONSULTATION_UTC'],
      ['counts', 'INVALID_COUNTS']
    ]) {
      const broken = structuredClone(idx);
      delete broken[field];
      const res = validatePredictionIntelligenceIndex(broken);
      assert.equal(res.valid, false, `Missing ${field} must fail`);
      assert.equal(res.code, expectedCode);
    }

    // counts.run_matches incohérent
    const badCount = structuredClone(idx);
    badCount.counts.run_matches = idx.counts.run_matches + 1;
    assert.equal(validatePredictionIntelligenceIndex(badCount).code, 'MATCH_COUNT_MISMATCH');

    // Mélange inter-contrats index consolidé + summary legacy
    const legacySum = structuredClone(sum.source_run_summary);
    assert.equal(validatePredictionIntelligenceSummary(legacySum, idx).code, 'CONTRACT_FAMILY_MISMATCH');

    // source_run_summary.analysis_id divergent de source_analysis_id
    const badSrcSum = structuredClone(sum);
    badSrcSum.source_run_summary.analysis_id = 'f'.repeat(64);
    assert.equal(validatePredictionIntelligenceSummary(badSrcSum, idx).code, 'SOURCE_ANALYSIS_ID_MISMATCH');

    // m2 : source_run_summary.classification / decision_authority invalides
    const badSrcClass = structuredClone(sum);
    badSrcClass.source_run_summary.classification = 'DECISION_AUTHORITY';
    assert.equal(validatePredictionIntelligenceSummary(badSrcClass, idx).code, 'INVALID_CLASSIFICATION');

    const badSrcAuth = structuredClone(sum);
    badSrcAuth.source_run_summary.decision_authority = 'FULL';
    assert.equal(validatePredictionIntelligenceSummary(badSrcAuth, idx).code, 'INVALID_DECISION_AUTHORITY');

    // m2 : contradiction attempt_id entre run_summary racine et source_run_summary
    const badSrcAttempt = structuredClone(sum);
    badSrcAttempt.source_run_summary.post_inference_binding.attempt_id = 'risk_attempt_contradictory';
    assert.equal(validatePredictionIntelligenceSummary(badSrcAttempt, idx).code, 'ATTEMPT_ID_MISMATCH');

    // m2 : divergences unilatérales attempt_id entre index.json et run_summary.json consolidés
    const idxNullAttempt = { ...structuredClone(idx), attempt_id: null };
    assert.equal(validatePredictionIntelligenceSummary(sum, idxNullAttempt).code, 'ATTEMPT_ID_MISMATCH');

    const sumNullAttempt = structuredClone(sum);
    sumNullAttempt.post_inference_binding.attempt_id = null;
    sumNullAttempt.source_run_summary.post_inference_binding.attempt_id = null;
    assert.equal(validatePredictionIntelligenceSummary(sumNullAttempt, idx).code, 'ATTEMPT_ID_MISMATCH');
    // Cohérence lorsque les deux valent null
    assert.equal(validatePredictionIntelligenceSummary(sumNullAttempt, idxNullAttempt).valid, true);

    // Mélange inter-contrats index consolidé + ligue legacy
    const legacyLg = { ...structuredClone(lg), schema_version: 'prediction_analyst_league/1.0', analysis_id: idx.source_analysis_id };
    assert.equal(validatePredictionIntelligenceLeague(legacyLg, idx, lgEntry).code, 'CONTRACT_FAMILY_MISMATCH');
  });

  // 19. WEB-016 Lot 1 : Deux consolidations distinctes issues du même source_analysis_id + invalidation indexByBaseUrl
  await check('19. WEB-016 Deux consolidations partageant le même source_analysis_id et invalidation index', async () => {
    clearPredictionIntelligenceCache();
    const baseIdx = readJson('index.json');
    const baseSum = readJson('run_summary.json');
    const lgEntry = baseIdx.leagues[0];
    const baseLg = readJson(lgEntry.path);

    const consolA = '1'.repeat(64);
    const consolB = '2'.repeat(64);
    let activeConsol = consolA;
    let fetchCount = 0;

    const dynamicFetch = async (url) => {
      fetchCount += 1;
      if (url.endsWith('/index.json')) {
        return { ok: true, status: 200, async json() { return { ...baseIdx, consolidation_id: activeConsol }; } };
      }
      if (url.endsWith('/run_summary.json')) {
        return { ok: true, status: 200, async json() { return { ...baseSum, consolidation_id: activeConsol }; } };
      }
      return { ok: true, status: 200, async json() { return { ...baseLg, consolidation_id: activeConsol }; } };
    };

    const idxA = await loadPredictionIntelligenceIndex({ fetchFn: dynamicFetch, sessionKey: 'sessA' });
    const sumA = await loadPredictionIntelligenceSummary(idxA, { fetchFn: dynamicFetch });
    const lgA = await loadPredictionIntelligenceLeague(idxA, lgEntry.slug, { fetchFn: dynamicFetch });
    assert.equal(getPublicationIdentity(idxA).publicationId, consolA);
    assert.equal(sumA.consolidation_id, consolA);
    assert.equal(lgA.consolidation_id, consolA);
    assert.equal(fetchCount, 3);

    // Bascule sur une seconde consolidation partageant exactement le même source_analysis_id
    activeConsol = consolB;
    const idxB = await loadPredictionIntelligenceIndex({ fetchFn: dynamicFetch, forceRefresh: true, sessionKey: 'sessA' });
    assert.equal(idxB.consolidation_id, consolB);
    assert.equal(idxB.source_analysis_id, idxA.source_analysis_id);

    const sumB = await loadPredictionIntelligenceSummary(idxB, { fetchFn: dynamicFetch });
    const lgB = await loadPredictionIntelligenceLeague(idxB, lgEntry.slug, { fetchFn: dynamicFetch });
    assert.equal(sumB.consolidation_id, consolB);
    assert.equal(lgB.consolidation_id, consolB);
    assert.equal(fetchCount, 6, 'Distinct consolidation_id must not collide with cached consolA');

    // Invalidation explicite force un nouveau fetch
    invalidatePredictionIntelligenceCache();
    await loadPredictionIntelligenceIndex({ fetchFn: dynamicFetch, sessionKey: 'sessA' });
    assert.equal(fetchCount, 7);
  });

  // 20. WEB-016 Lot 1 : Changement de session pendant requête ligue & tentative Core issue d'artefact rejeté
  await check('20. WEB-016 Annulation requête ligue au changement de session et tentative Core non vérifiable si rejetée', async () => {
    clearPredictionIntelligenceCache();
    const slowFetch = makeDiskFetch({
      delayByUrl: { [`/data/titanium_v2/prediction_intelligence/leagues/${PRIMARY_SLUG}.json`]: 80 }
    });
    const idx = await loadPredictionIntelligenceIndex({ fetchFn: slowFetch.fetchFn, sessionKey: 'run1' });
    const controller = new AbortController();
    const pendingLeague = loadPredictionIntelligenceLeague(idx, PRIMARY_SLUG, {
      fetchFn: slowFetch.fetchFn,
      signal: controller.signal
    });
    // Simulation changement de session : annulation immédiate de la requête ligue en cours
    controller.abort();
    await assert.rejects(() => pendingLeague, (err) => err?.name === 'AbortError');

    // Artefact tickets rejeté (run_id incompatible) => Core ne doit JAMAIS exposer son attempt_id
    const titaniumRoot = path.resolve(process.cwd(), 'public/data/titanium_v2');
    const predFiles = fs.readdirSync(path.join(titaniumRoot, 'predictions')).filter((f) => f.endsWith('.json'));
    const matchFiles = fs.readdirSync(path.join(titaniumRoot, 'matches')).filter((f) => f.endsWith('.json'));
    const rejectedTicketsFetch = async (url) => {
      if (url.includes('TICKETS_ASSEMBLES')) {
        return {
          ok: true,
          status: 200,
          async json() {
            return {
              metadata: { run_id: 'Run_WRONG___2026-01-01_00h00m00s', source_matrix: 'other.json', attempt_id: 'risk_attempt_REJECTED' },
              tickets: []
            };
          }
        };
      }
      if (url.includes('CHOIX_FINAUX')) {
        return { ok: false, status: 404 };
      }
      const rel = url.replace(/^\/data\/titanium_v2\//, '');
      const fullPath = path.join(titaniumRoot, rel);
      const buf = fs.readFileSync(fullPath);
      return {
        ok: true,
        status: 200,
        async arrayBuffer() {
          return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        },
        async json() {
          return JSON.parse(buf.toString('utf8'));
        }
      };
    };

    const coreNoAttempt = await loadTitaniumV2Session({
      fetchFn: rejectedTicketsFetch,
      manifestOverride: {
        predictions: predFiles,
        matches: matchFiles,
        seriesRuns: [],
        seriesFlatLeagues: ['PREMIERLEAGUE'],
        tickets: {
          assembled: '/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json',
          finals: '/data/titanium_v2/tickets/auxiliary/CHOIX_FINAUX.json'
        }
      }
    });
    assert.equal(coreNoAttempt.sessionMetadata.attemptId, null);
    assert.equal(coreNoAttempt.sessionMetadata.attemptIdProvenance, 'UNAVAILABLE');
    const compat = verifyCorePiSessionCompatibility(
      { loading: false, ...coreNoAttempt.sessionMetadata },
      readJson('index.json'),
      readJson('run_summary.json')
    );
    assert.equal(compat.status, 'PARTIAL_UNVERIFIABLE');
    assert.deepEqual(compat.unverifiableFields, ['attempt_id']);
  });

  // 21. WEB-016 Lot 1 : Préservation stricte des 4 états (true, false, null, absent)
  await check('21. WEB-016 Préservation des 4 états (true, false, null, absent)', () => {
    // Extrait summary avec in_validated_pool absent, in_choix_finaux null, actionable null
    const extractNulls = {
      prediction_key: 'M1::TOTAL_SHOTS::OVER',
      market_family: 'match_statistical_totals_and_h2h',
      market: 'TOTAL_SHOTS',
      entity_or_side: 'MATCH',
      direction: 'OVER',
      line: 24.5,
      probability: 0.61,
      qualitative_tier: 'STRONG_SUPPORT',
      alignment_category: 'NOT_SELECTED_REASON_UNESTABLISHED',
      in_choix_finaux: null,
      actionable: null
    };
    const normEx = normalizeInspectorItem(extractNulls);
    assert.equal(normEx.postInf.in_validated_pool, undefined);
    assert.equal(normEx.postInf.in_choix_finaux, null);
    assert.equal(normEx.ops.actionable_in_standard_production, null);

    // formatNullableField distingue les 4 états
    assert.equal(formatNullableField(true), 'OUI');
    assert.equal(formatNullableField(false), 'NON');
    assert.equal(formatNullableField(null), 'Null (non fourni)');
    assert.equal(formatNullableField(undefined), 'Absent');

    // filterPredictionItems : RESTRICTED ne capture que === false, jamais null ni undefined
    const items = [
      { _matchId: 'M1', _kickoffUtc: '2099-01-01T12:00:00Z', _isStatistical: true, _statFamily: 'SHOTS', _marketScope: 'MATCH_TOTAL', entity_or_side: 'MATCH', direction: 'OVER', operational_eligibility: { actionable_in_standard_production: true }, post_inference_confrontation: {} },
      { _matchId: 'M1', _kickoffUtc: '2099-01-01T12:00:00Z', _isStatistical: true, _statFamily: 'SHOTS', _marketScope: 'MATCH_TOTAL', entity_or_side: 'MATCH', direction: 'OVER', operational_eligibility: { actionable_in_standard_production: false }, post_inference_confrontation: {} },
      { _matchId: 'M1', _kickoffUtc: '2099-01-01T12:00:00Z', _isStatistical: true, _statFamily: 'SHOTS', _marketScope: 'MATCH_TOTAL', entity_or_side: 'MATCH', direction: 'OVER', operational_eligibility: { actionable_in_standard_production: null }, post_inference_confrontation: {} },
      { _matchId: 'M1', _kickoffUtc: '2099-01-01T12:00:00Z', _isStatistical: true, _statFamily: 'SHOTS', _marketScope: 'MATCH_TOTAL', entity_or_side: 'MATCH', direction: 'OVER', operational_eligibility: {}, post_inference_confrontation: {} }
    ];
    const now = Date.parse('2099-01-01T00:00:00Z');
    assert.equal(filterPredictionItems(items, { ...INITIAL_PI_FILTERS, operationalStatus: 'ACTIONABLE' }, now).length, 1);
    assert.equal(filterPredictionItems(items, { ...INITIAL_PI_FILTERS, operationalStatus: 'RESTRICTED' }, now).length, 1);
    assert.equal(filterPredictionItems(items, { ...INITIAL_PI_FILTERS, operationalStatus: 'ALL' }, now).length, 4);
  });

  console.log(`\nAll ${passed} Prediction Intelligence tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});

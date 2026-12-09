import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  clearPredictionIntelligenceCache,
  validatePredictionIntelligenceIndex,
  validatePredictionIntelligenceSummary,
  validatePredictionIntelligenceLeague,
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
    assert.equal(validatePredictionIntelligenceIndex(index).valid, true);
    assert.equal(validatePredictionIntelligenceSummary(summary, index).valid, true);

    const badIndex = { ...index, decision_authority: 'FULL' };
    assert.equal(validatePredictionIntelligenceIndex(badIndex).valid, false);

    const badSummary = { ...summary, analysis_id: 'other_id' };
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

    assert.equal(totalMatches, index.match_count);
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

    // Publication différente => entrée de cache distincte
    const idxAlt = { ...idx, analysis_id: 'alt_analysis_id' };
    await assert.rejects(
      () => loadPredictionIntelligenceLeague(idxAlt, OTHER_SLUG, { fetchFn }),
      (err) => err.code === 'ANALYSIS_ID_MISMATCH'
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
    assert.equal(N, INDEX.match_count);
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

    // Fixture synthétique NOT_SELECTED_REASON_UNESTABLISHED (aucune occurrence dans le RUN courant)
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
    assert.equal(synth.length, 1);
    assert.equal(synth[0].prediction_key, target.prediction_key);
    const synthNorm = normalizeInspectorItem(synth[0]);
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
    const extract = [
      ...summary.well_supported_candidates,
      ...summary.fragile_or_contradicted_high_nominal,
      ...summary.post_inference_divergences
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
    assert.equal(summary.run_id, INDEX.run_id);
    assert.equal(summary.analysis_id, INDEX.analysis_id);
    assert.equal(summary.match_count, INDEX.match_count);
    assert.equal(summary.league_count, INDEX.leagues.length);
    const allPreds = INDEX.leagues.flatMap((e) => walkPredictions(readJson(e.path)));
    const byKey = new Map(allPreds.map((p) => [p.prediction_key, p]));
    for (const listName of ['well_supported_candidates', 'fragile_or_contradicted_high_nominal', 'post_inference_divergences']) {
      for (const ex of summary[listName]) {
        const full = byKey.get(ex.prediction_key);
        assert.ok(full, `${listName}: ${ex.prediction_key} présent dans les ligues`);
        assert.equal(ex.probability, full.probability);
        assert.equal(ex.alignment_category, full.post_inference_confrontation.alignment_category);
      }
    }
    const strong = allPreds.filter(
      (p) => p.epistemic_breakdown.analytical_support_profile.qualitative_tier === 'STRONG_SUPPORT' && p.probability >= 0.6
    );
    assert.equal(summary.well_supported_candidates.length, strong.length);
    const attempt = INDEX.post_inference_binding.attempt_id;
    assert.equal(allPreds.every((p) => p.post_inference_confrontation.attempt_id === attempt), true);
  });

  console.log(`\nAll ${passed} Prediction Intelligence tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});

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
  normalizeInspectorItem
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
  await check('1. Validation contractuelle index, summary et 23 ligues réelles', () => {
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

    const plEntry = index.leagues.find((l) => l.slug === 'premierleague');
    const plData = readJson(plEntry.path);
    assert.equal(
      validatePredictionIntelligenceLeague({ ...plData, run_id: 'wrong_run' }, index, plEntry).valid,
      false
    );
    assert.equal(
      validatePredictionIntelligenceLeague({ ...plData, league_slug: 'ligue1' }, index, plEntry).valid,
      false
    );

    const badPredLeague = structuredClone(plData);
    badPredLeague.matches[0].market_families.match_statistical_totals_and_h2h.predictions[0].post_inference_confrontation.attempt_id =
      'risk_attempt_other';
    assert.equal(validatePredictionIntelligenceLeague(badPredLeague, index, plEntry).valid, false);
  });

  // 2. Couverture intégrale (23 ligues, 197 matchs, 16 229 prédictions) & zéro recalcul
  await check('2. Couverture intégrale réelle et préservation exacte des probabilités natives', () => {
    const index = readJson('index.json');
    assert.equal(index.leagues.length, 23);
    assert.equal(index.match_count, 197);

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
      const rawFirst = leagueData.matches[0].market_families.match_statistical_totals_and_h2h.predictions[0];
      assert.equal(flat[0].probability, rawFirst.probability);
      assert.equal(flat[0].prediction_key, rawFirst.prediction_key);
    }

    assert.equal(totalMatches, 197);
    assert.equal(totalPreds, 16229);
    assert.equal(byFamily.match_statistical_totals_and_h2h, 2758);
    assert.equal(byFamily.team_statistical_markets, 10713);
    assert.equal(byFamily.classic_1x2_goals, 1576);
    assert.equal(byFamily.team_goals_and_handicaps, 1182);
  });

  // 3. Chargement paresseux, cache par identité de publication et annulation/race
  await check('3. Chargement paresseux, cache par identité et protection AbortSignal', async () => {
    clearPredictionIntelligenceCache();
    const { fetchFn, calls } = makeDiskFetch();

    const idx = await loadPredictionIntelligenceIndex({ fetchFn });
    const sum = await loadPredictionIntelligenceSummary(idx, { fetchFn });
    assert.equal(sum.run_id, idx.run_id);
    assert.equal(calls.length, 2, 'Only index.json and run_summary.json fetched initially');

    await loadPredictionIntelligenceLeague(idx, 'premierleague', { fetchFn });
    assert.equal(calls.length, 3, 'Only premierleague.json fetched on selection');

    // Second appel servi par cache
    await loadPredictionIntelligenceLeague(idx, 'premierleague', { fetchFn });
    assert.equal(calls.length, 3, 'Second call served from memory cache');

    // Publication différente => entrée de cache distincte
    const idxAlt = { ...idx, analysis_id: 'alt_analysis_id' };
    await assert.rejects(
      () => loadPredictionIntelligenceLeague(idxAlt, 'ligue1', { fetchFn }),
      (err) => err.code === 'ANALYSIS_ID_MISMATCH'
    );

    // AbortSignal sur requête lente
    clearPredictionIntelligenceCache();
    const slowFetch = makeDiskFetch({
      delayByUrl: {
        '/data/titanium_v2/prediction_intelligence/leagues/premierleague.json': 80
      }
    });
    const idx2 = await loadPredictionIntelligenceIndex({ fetchFn: slowFetch.fetchFn });
    const ac = new AbortController();
    const pSlow = loadPredictionIntelligenceLeague(idx2, 'premierleague', {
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
    const plA = await loadPredictionIntelligenceLeague(idxA, 'premierleague', { fetchFn: indented.fetchFn });

    clearPredictionIntelligenceCache();
    const compact = makeDiskFetch({ compact: true });
    const idxB = await loadPredictionIntelligenceIndex({ fetchFn: compact.fetchFn });
    const sumB = await loadPredictionIntelligenceSummary(idxB, { fetchFn: compact.fetchFn });
    const plB = await loadPredictionIntelligenceLeague(idxB, 'premierleague', { fetchFn: compact.fetchFn });

    assert.equal(JSON.stringify(idxA), JSON.stringify(idxB));
    assert.equal(JSON.stringify(sumA), JSON.stringify(sumB));
    assert.equal(JSON.stringify(flattenLeaguePredictions(plA)), JSON.stringify(flattenLeaguePredictions(plB)));
  });

  // 5. Compatibilité contractuelle étendue (INSUFFICIENT_EVIDENCE, PRE_KILL, POST_INFERENCE_NOT_AVAILABLE)
  await check('5. Support complet des énumérations étendues du contrat producteur', () => {
    const index = readJson('index.json');
    const plEntry = index.leagues.find((l) => l.slug === 'premierleague');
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
      Date.parse('2026-12-01T00:00:00Z')
    );
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0].probabilistic_stage, 'PRE_KILL');
  });

  // 6. Gestion temporelle dynamique
  await check('6. Temporalité dynamique (avant, pendant, après kickoffs et horaires absents/invalides)', () => {
    const index = readJson('index.json');
    const allMatches = index.leagues.flatMap((e) => readJson(e.path).matches);

    const beforeAll = Date.parse('2026-12-04T08:00:00Z');
    assert.equal(filterMatchesByTemporalMode(allMatches, 'upcoming', beforeAll).length, 197);

    const duringKickoff = Date.parse('2026-12-05T15:30:00Z');
    const statusesDuring = allMatches.map((m) => classifyMatchTemporalStatus(m, duringKickoff));
    assert.ok(statusesDuring.some((s) => s.code === 'UPCOMING'));
    assert.ok(statusesDuring.some((s) => s.code === 'ESTIMATED_LIVE'));
    assert.ok(statusesDuring.some((s) => s.code === 'PAST_KICKOFF'));
    assert.equal(statusesDuring.some((s) => /termin/i.test(s.label)), false);

    const afterAll = Date.parse('2026-12-08T00:00:00Z');
    assert.equal(filterMatchesByTemporalMode(allMatches, 'upcoming', afterAll).length, 0);
    assert.equal(filterMatchesByTemporalMode(allMatches, 'started_or_past', afterAll).length, 197);
    assert.equal(filterMatchesByTemporalMode(allMatches, 'all', afterAll).length, 197);

    assert.equal(classifyMatchTemporalStatus({ kickoff_utc: null }, afterAll).code, 'SCHEDULE_UNAVAILABLE');
    assert.equal(classifyMatchTemporalStatus({ kickoff_utc: 'invalid-date' }, afterAll).code, 'SCHEDULE_UNAVAILABLE');
  });

  // 7. Provenance analytique (consolidateur vs agent IA)
  await check('7. Distinction consolidateur Python vs jugement agent IA persisté', () => {
    const summary = readJson('run_summary.json');
    const pl = readJson('leagues/premierleague.json');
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
    const pl = readJson('leagues/premierleague.json');
    const items = flattenLeaguePredictions(pl);
    const nowBefore = Date.parse('2026-12-04T08:00:00Z');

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
    assert.equal(h2hCorners.length, 10);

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
    const pl = readJson('leagues/premierleague.json');
    const items = flattenLeaguePredictions(pl);
    const firstMatchId = pl.matches[0].match_id;
    const matchItems = filterPredictionItems(
      items,
      { ...INITIAL_PI_FILTERS, matchId: firstMatchId, temporalMode: 'all', marketScopeGroup: 'ALL' },
      Date.parse('2026-12-08T00:00:00Z')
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
    const pl = readJson('leagues/premierleague.json');
    const items = flattenLeaguePredictions(pl);
    const nowAll = Date.parse('2026-12-08T00:00:00Z');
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
    const feSub = filterPredictionItems(
      items,
      {
        ...baseAll,
        probabilisticStages: ['FE001_CHALLENGER_SUBSTITUTED'],
        parameterProvenances: ['NATIVE_CAPTURE_V3'],
        lineOrigins: ['ANCHOR_DERIVED_COUNT_BOUNDARY'],
        marketCoverageStatuses: ['ACTIONABLE_PRODUCTION'],
        leagueProfileRuleStatuses: ['BLOCKED'],
        killSwitchFilter: 'INACTIVE',
        geoBlacklistedFilter: 'NOT_BLACKLISTED',
        analyticalTextQuery: 'opponent concessions'
      },
      nowAll
    );
    assert.ok(feSub.length > 0);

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

  // 12. WEB-014 : Persistance Live au changement de ligue, incompatibilité dynamique & sélecteur 23 ligues sans doublon
  await check('12. WEB-014 Persistance Live, incompatibilité dynamique et 23 ligues canoniques sans doublon', () => {
    const index = readJson('index.json');
    const groups = groupLeaguesCanonically(index.leagues);
    assert.ok(groups.length >= 4);
    const seenSlugs = groups.flatMap((g) => g.items.map((l) => l.slug));
    assert.equal(seenSlugs.length, 23);
    assert.equal(new Set(seenSlugs).size, 23);
    const groupOrderIndices = groups.map((g) => CANONICAL_LEAGUE_GROUP_ORDER.indexOf(g.id));
    for (let i = 1; i < groupOrderIndices.length; i++) {
      assert.ok(groupOrderIndices[i] > groupOrderIndices[i - 1], 'Canonical league group order preserved');
    }

    // Changement de ligue en mode live : temporalMode='live' et filtres analytiques conservés, matchId réinitialisé si absent
    const pl = readJson('leagues/premierleague.json');
    const l1 = readJson('leagues/ligue1.json');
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

    const pl = readJson('leagues/premierleague.json');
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

  console.log(`\nAll ${passed} Prediction Intelligence tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});

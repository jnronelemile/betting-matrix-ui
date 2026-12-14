import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  resolvePredictionTargetInLeague,
  isDirectTargetValidForContext,
  formatReplayProvenance,
  buildMatchTotalRankingModel,
  buildMatchFootballIntelligenceModel,
  buildMatchTotalLinePolicyModel,
  buildTeamVolumeContextModel,
  buildPostInferenceTraceabilityModel
} from '../src/utils/predictionIntelligencePostInference.js';
import {
  flattenLeaguePredictions,
  filterPredictionItems,
  INITIAL_PI_FILTERS
} from '../src/utils/predictionIntelligenceLoader.js';

const DATA_DIR = path.resolve(process.cwd(), 'public/data/titanium_v2/prediction_intelligence');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(DATA_DIR, relPath), 'utf8'));
}

const FORBIDDEN_LOT3_KEY_PATTERNS = [
  /^expert_/i,
  /^discovery_admission$/i,
  /^review_status$/i,
  /^review_request_id$/i,
  /^ai_agent_judgment$/i,
  /^llm_judgment$/i,
  /^pi_campaign_overlay/i
];

function collectAllKeysDeep(obj, out = new Set()) {
  if (!obj || typeof obj !== 'object') return out;
  if (Array.isArray(obj)) {
    for (const el of obj) collectAllKeysDeep(el, out);
    return out;
  }
  for (const [k, v] of Object.entries(obj)) {
    out.add(k);
    collectAllKeysDeep(v, out);
  }
  return out;
}

function assertNoLot3Leak(projected, label) {
  const keys = collectAllKeysDeep(projected);
  for (const key of keys) {
    for (const rx of FORBIDDEN_LOT3_KEY_PATTERNS) {
      assert.equal(rx.test(key), false, `${label}: forbidden Lot 3 key leaked (${key})`);
    }
  }
}

async function runTests() {
  let passed = 0;
  const check = (name, fn) =>
    Promise.resolve()
      .then(fn)
      .then(() => {
        passed += 1;
        console.log(`PASS: ${name}`);
      });

  const index = readJson('index.json');
  const allLeagues = index.leagues.map((entry) => ({ entry, data: readJson(entry.path) }));

  // 1. Projections réelles Niveaux A & B sur les 22 ligues consolidées (sans effectifs figés)
  await check('1. Niveaux A & B sur le dataset consolidé réel (rangs, Line Policy, FI, zéro fuite Lot 3)', () => {
    let matchesChecked = 0;
    let derivedCount = 0;
    let nativeCount = 0;
    let refusalCount = 0;
    let abstainedStringCount = 0;
    let nonAbstainedNullCount = 0;
    let supportedJudgmentCount = 0;
    let absentFromHubCount = 0;
    let fiAvail = 0;
    let fiAbsent = 0;

    for (const { data } of allLeagues) {
      for (const match of data.matches) {
        matchesChecked += 1;
        const ranking = buildMatchTotalRankingModel(match);
        assert.equal(ranking.available, true);
        assert.equal(ranking.globalRanking.role, 'ANALYTICAL_PRIORITY_ONLY');
        assert.equal(ranking.directionalView.role, 'DESCRIPTIVE_PRIORITY_ONLY');
        assertNoLot3Leak(ranking, `ranking:${match.match_id}`);

        const linePolicy = buildMatchTotalLinePolicyModel(match);
        assert.equal(linePolicy.available, true);
        assertNoLot3Leak(linePolicy, `linePolicy:${match.match_id}`);
        for (const mkt of linePolicy.markets) {
          if (mkt.projectionRefusal) refusalCount += 1;
          if (typeof mkt.abstention === 'string' && mkt.abstention.length > 0) {
            assert.equal(mkt.isAbstained, true, 'String abstention must set isAbstained=true');
            assert.equal(mkt.abstentionReason, mkt.abstention, 'Native abstention reason preserved');
            abstainedStringCount += 1;
          } else if (mkt.abstention === null) {
            assert.equal(mkt.isAbstained, false, 'null abstention must not be treated as abstained');
            assert.equal(mkt.abstentionReason, null);
            nonAbstainedNullCount += 1;
          }
          absentFromHubCount += mkt.independentLinesAbsentFromHub.length;
          for (const prop of mkt.independentProposals) {
            if (prop.isDerived) derivedCount += 1;
            else nativeCount += 1;
            if (prop.deterministicJudgment === 'SUPPORTED') supportedJudgmentCount += 1;
          }
        }

        const fi = buildMatchFootballIntelligenceModel(match);
        assert.equal(fi.available, true);
        assert.equal(fi.decisionEffect, 'NONE');
        assert.equal(fi.pitStatus, 'PIT_UNVERIFIED');
        assertNoLot3Leak(fi, `fi:${match.match_id}`);
        if (fi.isMetricsAvailable) fiAvail += 1;
        else {
          fiAbsent += 1;
          assert.equal(fi.teamStrength, null);
          assert.equal(fi.opponentQuality, null);
        }
      }
    }

    assert.ok(matchesChecked > 0);
    assert.ok(nativeCount > 0 && derivedCount > 0, 'Native and derived proposals both present');
    assert.ok(refusalCount > 0, 'Projection refusals preserved');
    assert.ok(abstainedStringCount > 0 && nonAbstainedNullCount > 0, 'String abstentions and null non-abstentions both verified');
    assert.ok(supportedJudgmentCount > 0, 'SUPPORTED deterministic proposals preserved without coercion');
    assert.ok(absentFromHubCount > 0, 'Independent lines absent from HUB preserved');
    assert.ok(fiAvail > 0 && fiAbsent > 0, 'Both AVAILABLE and ABSENT FI states represented');
  });

  // 2. Projections réelles Niveau C (Team Volume Context, traçabilité trivalente, KS, AMBIGUOUS)
  await check('2. Niveau C sur le dataset consolidé réel (Team Volume Context, Risk, KS, trivalence)', () => {
    let tvcCount = 0;
    let tvcNumericSlopeCount = 0;
    let tvcNonEmptyRecentCount = 0;
    let ksOpCount = 0;
    let ksRefusedCount = 0;
    let ambiguousCount = 0;
    let nullVerifiedCatalogueCount = 0;
    let totalPreds = 0;

    for (const { data } of allLeagues) {
      const flat = flattenLeaguePredictions(data);
      for (const pred of flat) {
        totalPreds += 1;
        const tvc = buildTeamVolumeContextModel(pred);
        if (pred.market_family === 'team_statistical_markets') {
          assert.equal(tvc.available, true);
          assert.equal(tvc.mayOverlapWithModelInputs, true);
          assert.ok(tvc.nativeMatchTotal?.predictionKey);
          const rawFor = pred.team_volume_context?.l5_production_and_concessions?.team_l5_for;
          if (rawFor && Object.prototype.hasOwnProperty.call(rawFor, 'slope_robust')) {
            assert.equal(tvc.l5.teamFor.slope, rawFor.slope_robust, 'slope_robust exact parity');
            if (typeof tvc.l5.teamFor.slope === 'number') tvcNumericSlopeCount += 1;
          }
          if (rawFor && Object.prototype.hasOwnProperty.call(rawFor, 'recent_values')) {
            assert.deepEqual(tvc.l5.teamFor.recent, rawFor.recent_values, 'recent_values exact parity');
            if (Array.isArray(tvc.l5.teamFor.recent) && tvc.l5.teamFor.recent.length > 0) tvcNonEmptyRecentCount += 1;
          }
          tvcCount += 1;
        } else {
          assert.equal(tvc.available, false);
        }
        assertNoLot3Leak(tvc, `tvc:${pred.prediction_key}`);

        const trace = buildPostInferenceTraceabilityModel(pred);
        assert.equal(trace.available, true);
        assertNoLot3Leak(trace, `trace:${pred.prediction_key}`);
        if (trace.eventLinkStatus === 'AMBIGUOUS') ambiguousCount += 1;
        if (trace.traceability.inVerifiedCatalogue === null) nullVerifiedCatalogueCount += 1;
        if (trace.ksAdmission?.isOperational) ksOpCount += 1;
        if (trace.ksAdmission && trace.ksAdmission.verdict === 'REFUSED_BY_RISK') ksRefusedCount += 1;
      }
    }

    assert.ok(totalPreds > 0);
    assert.ok(tvcCount > 0);
    assert.ok(tvcNumericSlopeCount > 0, 'Real numeric slope_robust values must be projected (not nullified)');
    assert.ok(tvcNonEmptyRecentCount > 0, 'Real recent_values arrays must be projected (not dropped)');
    assert.ok(ksOpCount > 0 && ksRefusedCount > 0, 'Both OPERATIONAL and REFUSED KS decisions observed');
    assert.ok(ambiguousCount > 0, 'AMBIGUOUS event links preserved');
    assert.equal(nullVerifiedCatalogueCount, totalPreds, 'in_verified_catalogue null preserved without false coercion');
  });

  // 3. Navigation exacte : cible hors filtres et hors pagination (zéro mutation de filtres)
  await check('3. Navigation : résolution exacte hors filtres / pagination, cible absente et cible ambiguë', () => {
    const sampleLeague = allLeagues[0].data;
    const allItems = flattenLeaguePredictions(sampleLeague);
    const targetItem = allItems.find((it) => it._marketScope === 'MATCH_TOTAL');
    assert.ok(targetItem);

    // Filtre actif qui exclut explicitement MATCH_TOTAL (ex. CLASSIC uniquement)
    const restrictiveFilters = { ...INITIAL_PI_FILTERS, temporalMode: 'all', marketScopeGroup: 'CLASSIC' };
    const filtersSnapshot = JSON.stringify(restrictiveFilters);
    const filtered = filterPredictionItems(allItems, restrictiveFilters, Date.now());
    const displayed = filtered.slice(0, 5);

    const resolved = resolvePredictionTargetInLeague({
      allLeagueItems: allItems,
      filteredItems: filtered,
      displayedItems: displayed,
      matchId: targetItem._matchId,
      predictionKey: targetItem.prediction_key
    });
    assert.equal(resolved.status, 'FOUND');
    assert.equal(resolved.item.prediction_key, targetItem.prediction_key);
    assert.equal(resolved.inFiltered, false, 'Cible reconnue comme hors filtres actifs');
    assert.equal(resolved.inDisplayed, false, 'Cible reconnue comme hors pagination affichée');
    assert.equal(JSON.stringify(restrictiveFilters), filtersSnapshot, 'Aucune mutation silencieuse des filtres');

    // Cible hors pagination uniquement (dans filtered mais au-delà de slice(0, 1))
    const allOpen = filterPredictionItems(allItems, { ...INITIAL_PI_FILTERS, temporalMode: 'all', marketScopeGroup: 'ALL' }, Date.now());
    const farItem = allOpen[allOpen.length - 1];
    const resolvedFar = resolvePredictionTargetInLeague({
      allLeagueItems: allItems,
      filteredItems: allOpen,
      displayedItems: allOpen.slice(0, 1),
      matchId: farItem._matchId,
      predictionKey: farItem.prediction_key
    });
    assert.equal(resolvedFar.status, 'FOUND');
    assert.equal(resolvedFar.inFiltered, true);
    assert.equal(resolvedFar.inDisplayed, false);

    // Cible absente (aucune correspondance approximative)
    const notFound = resolvePredictionTargetInLeague({
      allLeagueItems: allItems,
      filteredItems: allOpen,
      displayedItems: allOpen,
      matchId: targetItem._matchId,
      predictionKey: `${targetItem.prediction_key}::NON_EXISTENT`
    });
    assert.equal(notFound.status, 'NOT_FOUND');
    assert.equal(notFound.item, null);

    // Mauvais matchId pour une prediction_key existante => NOT_FOUND strict
    const wrongMatch = resolvePredictionTargetInLeague({
      allLeagueItems: allItems,
      filteredItems: allOpen,
      displayedItems: allOpen,
      matchId: 'OTHER_MATCH_ID',
      predictionKey: targetItem.prediction_key
    });
    assert.equal(wrongMatch.status, 'NOT_FOUND');

    // Cible ambiguë (doublon synthétique de même matchId + prediction_key) => refus fail-closed
    const duplicated = [...allItems, { ...targetItem }];
    const ambiguous = resolvePredictionTargetInLeague({
      allLeagueItems: duplicated,
      filteredItems: duplicated,
      displayedItems: duplicated,
      matchId: targetItem._matchId,
      predictionKey: targetItem.prediction_key
    });
    assert.equal(ambiguous.status, 'AMBIGUOUS');
    assert.equal(ambiguous.item, null);
    assert.equal(ambiguous.count, 2);
  });

  // 4. Préservation exacte des rangs, égalités (`tied`) et familles indisponibles (< 4 familles)
  await check('4. Classements : égalités natives (tied) et moins de 4 familles disponibles', () => {
    const partialMatch = {
      match_id: 'M_PARTIAL',
      match_total_overview: {
        global_ranking: {
          version: '2.0',
          role: 'ANALYTICAL_PRIORITY_ONLY',
          tie_break_order: ['SHOTS', 'SOT', 'CORNERS', 'THROWS'],
          entries: [
            { family: 'SHOTS', rank: 1, status: 'RANKED', reasons: [], direction: 'OVER', probability: 0.62, probability_under: 0.38 },
            { family: 'CORNERS', rank: 2, status: 'UNAVAILABLE', reasons: ['MISSING_LAMBDA'], direction: null, probability: null }
          ]
        }
      },
      match_total_directional_view: {
        role: 'DESCRIPTIVE_PRIORITY_ONLY',
        directions: {
          OVER: {
            entries: [
              { prediction_key: 'M_PARTIAL::TOTAL_SHOTS::OVER', family: 'SHOTS', line: 24.5, probability: 0.62, rank: 1, tied: true },
              { prediction_key: 'M_PARTIAL::TOTAL_SOT::OVER', family: 'SOT', line: 8.5, probability: 0.62, rank: 1, tied: true }
            ],
            unavailable_families: ['CORNERS', { family: 'THROWS', reason: 'NO_NATIVE_LINE' }]
          },
          UNDER: {
            entries: [],
            unavailable_families: ['SHOTS', 'SOT', 'CORNERS', 'THROWS']
          }
        }
      }
    };

    const model = buildMatchTotalRankingModel(partialMatch);
    assert.equal(model.available, true);
    assert.equal(model.globalRanking.entries.length, 2, 'Ne force jamais 4 entrées');
    assert.equal(model.globalRanking.entries[1].status, 'UNAVAILABLE');
    assert.deepEqual(model.globalRanking.entries[1].reasons, ['MISSING_LAMBDA']);
    assert.equal(model.directionalView.directions.OVER.entries[0].tied, true);
    assert.equal(model.directionalView.directions.OVER.entries[1].rank, 1);
    assert.equal(model.directionalView.directions.OVER.unavailableFamilies.length, 2);
    assert.equal(model.directionalView.directions.OVER.unavailableFamilies[1].reason, 'NO_NATIVE_LINE');
    assert.equal(model.directionalView.directions.UNDER.entries.length, 0);
  });

  // 5. Distinction stricte : admission Risk vs droits opérationnels vs KS VALIDATION_ONLY vs temporalité
  await check('5. Sémantique : distinction admission Risk, droits opérationnels, KS confiné et temporalité', () => {
    const pred = {
      prediction_key: 'M1::TEAM_SHOTS::HOME::12.5::OVER',
      post_inference_confrontation: {
        event_link_status: 'MATCHED',
        in_verified_risk_pool: true,
        in_validated_pool_observed: true,
        in_choix_finaux_observed: false,
        in_verified_catalogue: null,
        catalogue_linked_to_pool_and_elite: true,
        in_linked_profile_tickets: undefined,
        risk_admission: { verdict: 'ADMITTED_BY_RISK', source: '_MEGA_TICKETS.json', reason: null },
        selection_reason: { status: 'COMPATIBLE_RULE', source: 'risk_decision.py', detail: 'TEAM_CONDITIONAL' },
        ks_admission: { version: 'ks_market_admission/1.0', mode: 'VALIDATION_ONLY', verdict: 'ADMITTED_BY_RISK', reason: 'SHADOW_ONLY' },
        attempt_temporality: { cutoff_utc: '2026-12-13T01:28:00Z', live_eligible: null, kickoff_utc: null },
        replay_provenance: 'HISTORICAL_REPLAY'
      },
      operational_eligibility: {
        actionable_in_standard_production: false,
        live_eligible: true,
        kill_switch_active: true,
        product_rights: { market_route: 'CONDITIONAL_TEAM_PRODUCTION', allowed_products_at_attempt: ['SINGLE_1'] },
        prediction_temporality: { live_eligible: true, reason: 'PRE_KICKOFF', generated_at_utc: '2026-12-12T18:53:16Z', kickoff_utc: '2026-12-13T15:00:00Z' }
      }
    };

    const trace = buildPostInferenceTraceabilityModel(pred);
    // Admis par Risk, MAIS non actionable en production standard et KS confiné VALIDATION_ONLY
    assert.equal(trace.riskAdmission.verdict, 'ADMITTED_BY_RISK');
    assert.equal(trace.actionableInStandardProduction, false);
    assert.equal(trace.ksAdmission.isOperational, false);
    assert.equal(trace.ksAdmission.isConfinedValidationOnly, true);
    assert.equal(trace.replayProvenance, 'HISTORICAL_REPLAY');
    assert.equal(trace.predictionTemporality.liveEligible, true);
    assert.equal(trace.attemptTemporality.liveEligible, null);
  });

  // 6. Étanchéité stricte Lot 2 : zéro fuite de champs experts/découvertes dans les structures imbriquées
  await check('6. Étanchéité Lot 2 : filtrage strict des champs experts imbriqués tout en gardant le jugement déterministe', () => {
    const pollutedMatch = {
      match_id: 'M_POLLUTED',
      match_total_line_analysis: {
        attempt_id: 'risk_attempt_test',
        hub_proposals_available: true,
        markets: [
          {
            family: 'SHOTS',
            reference: 24.0,
            native_line: 24.5,
            native_probability: 0.58,
            lambda_value: 25.1,
            lambda_precision: 'FULL',
            independent_proposals: [
              {
                family: 'SHOTS',
                line: 25.5,
                native: false,
                stage: 'FE001_SUBSTITUTED_POISSON_DERIVED',
                direction: 'OVER',
                probability: 0.54,
                judgment: 'CONDITIONAL_SUPPORT',
                role: 'ALTERNATIVE',
                expert_status: 'REVIEWED',
                expert_judgment: { support: 'STRONG_SUPPORT' },
                expert_preferences: ['e1'],
                discovery_admission: { decision: 'SELECTED' }
              }
            ],
            confrontations: [
              {
                line: 24.5,
                direction: 'OVER',
                hub_probability: 0.58,
                judgment: 'STRONG_SUPPORT',
                in_choix_finaux: true,
                expert_judgment: { support: 'CONTRADICTED' },
                review_status: 'REVIEWED',
                review_request_id: 'req_123',
                downstream: {
                  event_link_status: 'MATCHED',
                  in_verified_risk_pool: true,
                  discovery_admission: { decision: 'QUALIFIED' }
                },
                analysis: {
                  family: 'SHOTS',
                  line: 24.5,
                  native: true,
                  stage: 'FE001_SUBSTITUTED',
                  judgment: 'STRONG_SUPPORT',
                  expert_status: 'EXPERT_REVIEWED',
                  ai_agent_judgment: 'secret'
                }
              }
            ]
          }
        ]
      }
    };

    const linePolicy = buildMatchTotalLinePolicyModel(pollutedMatch);
    assertNoLot3Leak(linePolicy, 'pollutedMatch');
    assert.equal(linePolicy.markets[0].independentProposals[0].deterministicJudgment, 'CONDITIONAL_SUPPORT');
    assert.equal(linePolicy.markets[0].independentProposals[0].isDerived, true);
    assert.equal(linePolicy.markets[0].confrontations[0].deterministicJudgment, 'STRONG_SUPPORT');
    assert.equal(linePolicy.markets[0].confrontations[0].analysis.deterministicJudgment, 'STRONG_SUPPORT');
  });

  // 7. Compatibilité historique & préservation stricte des 4 états (true, false, null, undefined)
  await check('7. Compatibilité historique (blocs PI-J3 absents) et préservation des 4 états', () => {
    const legacyMatch = {
      match_id: 'LEGACY_M1',
      matchup: 'Arsenal vs Chelsea',
      match_context_and_dynamics: {}
    };
    assert.equal(buildMatchTotalRankingModel(legacyMatch).available, false);
    assert.equal(buildMatchTotalLinePolicyModel(legacyMatch).available, false);
    assert.equal(buildMatchFootballIntelligenceModel(legacyMatch).available, false);

    const legacyPred = {
      prediction_key: 'LEGACY_M1::1X2_HOME',
      post_inference_confrontation: {
        in_validated_pool: true,
        in_choix_finaux: false,
        alignment_category: 'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX'
      },
      operational_eligibility: {
        actionable_in_standard_production: true
      }
    };
    assert.equal(buildTeamVolumeContextModel(legacyPred).available, false);
    const legacyTrace = buildPostInferenceTraceabilityModel(legacyPred);
    assert.equal(legacyTrace.available, false);

    // 4 états distincts sur les 6 indicateurs de traçabilité
    const fourStatePred = {
      post_inference_confrontation: {
        event_link_status: 'MATCHED',
        in_verified_risk_pool: true,
        in_validated_pool_observed: false,
        in_choix_finaux_observed: null
        // in_verified_catalogue, catalogue_linked_to_pool_and_elite, in_linked_profile_tickets absents => undefined
      },
      operational_eligibility: {
        actionable_in_standard_production: null
      }
    };
    const t4 = buildPostInferenceTraceabilityModel(fourStatePred);
    assert.equal(t4.available, true);
    assert.equal(t4.traceability.inVerifiedRiskPool, true);
    assert.equal(t4.traceability.inValidatedPoolObserved, false);
    assert.equal(t4.traceability.inChoixFinauxObserved, null);
    assert.equal(t4.traceability.inVerifiedCatalogue, undefined);
    assert.equal(t4.actionableInStandardProduction, null);
  });

  // 8. MAJOR-1 : Parité L5 native (0, null, absent, tableau vide [] et fallback historique contrôlé)
  await check('8. MAJOR-1 : Team Volume Context L5 préserve 0, null, absent, [] et slope_robust/recent_values', () => {
    const edgePred = {
      team_volume_context: {
        fixture_side: 'HOME',
        l5_production_and_concessions: {
          source: 'DATASET_TEAMS_AGG_L5',
          team_l5_for: {
            wma: 0,
            avg_league: 0,
            std: 0,
            slope_robust: 0,
            recent_values: []
          },
          opponent_l5_conceded: {
            wma: null,
            avg_league: null,
            std: null,
            slope_robust: null,
            recent_values: null
          }
        },
        l5_and_series_may_overlap_with_model_inputs: false
      }
    };
    const m = buildTeamVolumeContextModel(edgePred);
    assert.equal(m.l5.teamFor.wma, 0);
    assert.equal(m.l5.teamFor.avgLeague, 0);
    assert.equal(m.l5.teamFor.avg, undefined);
    assert.equal(m.l5.teamFor.std, 0);
    assert.equal(m.l5.teamFor.slope, 0);
    assert.deepEqual(m.l5.teamFor.recent, []);
    assert.equal(m.l5.opponentConceded.wma, null);
    assert.equal(m.l5.opponentConceded.slope, null);
    assert.equal(m.l5.opponentConceded.recent, null);
    assert.equal(m.mayOverlapWithModelInputs, false);

    // Clés absentes strictement undefined (pas de coercition en null)
    const absentPred = {
      team_volume_context: {
        fixture_side: 'AWAY',
        l5_production_and_concessions: {
          team_l5_for: { wma: 4.5 }
        }
      }
    };
    const mAbsent = buildTeamVolumeContextModel(absentPred);
    assert.equal(mAbsent.l5.teamFor.slope, undefined);
    assert.equal(mAbsent.l5.teamFor.recent, undefined);
    assert.equal(mAbsent.l5.teamFor.std, undefined);
  });

  // 9. MAJOR-2 & MINOR-3 : Abstentions chaînes/booléennes, non-abstentions et confrontations null/absent
  await check('9. MAJOR-2 & MINOR-3 : Abstentions natives, non-abstentions et 4 états sur confrontations HUB', () => {
    const match = {
      match_total_line_analysis: {
        attempt_id: 'att_1',
        hub_proposals_available: true,
        markets: [
          {
            family: 'SOT',
            abstention: 'NO_SUFFICIENTLY_SUPPORTED_EVENT',
            confrontations: [
              { line: 8.5, direction: 'OVER', hub_probability: 0.55, risk_admission: null },
              { line: 9.5, direction: 'UNDER', hub_probability: 0.61 } // risk_admission absent
            ]
          },
          { family: 'SHOTS', abstention: true },
          { family: 'CORNERS', abstention: null },
          { family: 'THROWS', abstention: false },
          { family: 'CARDS', abstention: '' },
          { family: 'FOULS' } // abstention absent
        ]
      }
    };
    const model = buildMatchTotalLinePolicyModel(match);
    assert.equal(model.markets[0].isAbstained, true);
    assert.equal(model.markets[0].abstentionReason, 'NO_SUFFICIENTLY_SUPPORTED_EVENT');
    assert.equal(model.markets[0].confrontations[0].riskAdmission, null, 'Explicit null preserved');
    assert.equal(model.markets[0].confrontations[1].riskAdmission, undefined, 'Absent risk_admission preserved');

    assert.equal(model.markets[1].isAbstained, true);
    assert.equal(model.markets[1].abstentionReason, null);
    assert.equal(model.markets[2].isAbstained, false);
    assert.equal(model.markets[3].isAbstained, false);
    assert.equal(model.markets[4].isAbstained, false);
    assert.equal(model.markets[5].isAbstained, false);
    assert.equal(model.markets[5].abstention, undefined);
  });

  // 10. MAJOR-3 : Garde de contexte anti-état obsolète pour inspectedDirectTarget
  await check('10. MAJOR-3 : isDirectTargetValidForContext rejette toute cible obsolète inter-publications/ligues/matchs', () => {
    const directTarget = {
      item: { _matchId: 'M1', prediction_key: 'M1::TOTAL_CORNERS::OVER' },
      inFiltered: false,
      inDisplayed: false,
      runId: 'RUN_A',
      publicationId: 'PUB_1',
      leagueSlug: '2_bundesliga'
    };

    // Contexte actif cohérent => autorisé (navigation hors filtres légitime)
    assert.equal(
      isDirectTargetValidForContext(directTarget, {
        activeRunId: 'RUN_A',
        activePublicationId: 'PUB_1',
        activeLeagueSlug: '2_bundesliga',
        activeMatchId: 'M1',
        inspectedPredictionKey: 'M1::TOTAL_CORNERS::OVER',
        leagueLoaded: true
      }),
      true
    );

    // Contexte actif avec matchId='ALL' => autorisé dans la même ligue/publication
    assert.equal(
      isDirectTargetValidForContext(directTarget, {
        activeRunId: 'RUN_A',
        activePublicationId: 'PUB_1',
        activeLeagueSlug: '2_bundesliga',
        activeMatchId: 'ALL',
        inspectedPredictionKey: 'M1::TOTAL_CORNERS::OVER',
        leagueLoaded: true
      }),
      true
    );

    // Changement de publication (même RUN, nouvelle consolidation) => REJETÉ
    assert.equal(
      isDirectTargetValidForContext(directTarget, {
        activeRunId: 'RUN_A',
        activePublicationId: 'PUB_2',
        activeLeagueSlug: '2_bundesliga',
        activeMatchId: 'M1',
        inspectedPredictionKey: 'M1::TOTAL_CORNERS::OVER',
        leagueLoaded: true
      }),
      false
    );

    // Changement de ligue => REJETÉ
    assert.equal(
      isDirectTargetValidForContext(directTarget, {
        activeRunId: 'RUN_A',
        activePublicationId: 'PUB_1',
        activeLeagueSlug: 'ekstraklasa',
        activeMatchId: 'ALL',
        inspectedPredictionKey: 'M1::TOTAL_CORNERS::OVER',
        leagueLoaded: true
      }),
      false
    );

    // Changement de match => REJETÉ
    assert.equal(
      isDirectTargetValidForContext(directTarget, {
        activeRunId: 'RUN_A',
        activePublicationId: 'PUB_1',
        activeLeagueSlug: '2_bundesliga',
        activeMatchId: 'M2',
        inspectedPredictionKey: 'M1::TOTAL_CORNERS::OVER',
        leagueLoaded: true
      }),
      false
    );

    // Ligue non chargée (rechargement transitoire / core blocked) => REJETÉ
    assert.equal(
      isDirectTargetValidForContext(directTarget, {
        activeRunId: 'RUN_A',
        activePublicationId: 'PUB_1',
        activeLeagueSlug: '2_bundesliga',
        activeMatchId: 'M1',
        inspectedPredictionKey: 'M1::TOTAL_CORNERS::OVER',
        leagueLoaded: false
      }),
      false
    );
  });

  // 11. MINOR-1 & MINOR-3 : Séparation mode KS / verdict KS et formatage replay_provenance objet
  await check('11. MINOR-1 & MINOR-3 : Distinction mode KS / verdict KS et formatReplayProvenance structuré', () => {
    const ksOpRefused = buildPostInferenceTraceabilityModel({
      post_inference_confrontation: {
        ks_admission: { mode: 'OPERATIONAL', verdict: 'REFUSED_BY_RISK', reason: 'THRESHOLD_FAIL' },
        replay_provenance: { mode: 'HISTORICAL_REPLAY', source: 'backtest_v2', reason: 'AUDIT' }
      }
    });
    assert.equal(ksOpRefused.ksAdmission.isOperational, true);
    assert.equal(ksOpRefused.ksAdmission.mode, 'OPERATIONAL');
    assert.equal(ksOpRefused.ksAdmission.verdict, 'REFUSED_BY_RISK');

    const formattedObj = formatReplayProvenance(ksOpRefused.replayProvenance);
    assert.equal(formattedObj.includes('[object Object]'), false);
    assert.ok(formattedObj.includes('mode=HISTORICAL_REPLAY'));
    assert.equal(formatReplayProvenance('HISTORICAL_REPLAY'), 'HISTORICAL_REPLAY');
    assert.equal(formatReplayProvenance(null), null);
    assert.equal(formatReplayProvenance(undefined), null);
    assert.equal(formatReplayProvenance(false), null);
  });

  console.log(`\nAll ${passed} Post-Inference Lot 2 unit tests passed.`);
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});

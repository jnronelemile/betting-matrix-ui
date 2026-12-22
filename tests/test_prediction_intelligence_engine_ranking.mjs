import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  INITIAL_PI_FILTERS,
  flattenLeaguePredictions,
  filterPredictionItems
} from '../src/utils/predictionIntelligenceLoader.js';
import {
  buildMatchEngineFamilyRankMap,
  buildLeagueEngineRankMap,
  buildActiveFilterChips,
  countAdvancedActiveFilters,
  formatPlainProbabilityPercent
} from '../src/utils/predictionIntelligencePresentation.js';

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

// ============================================================================
// PARTIE A — TESTS UNITAIRES DÉTERMINISTES (FIXTURES AUTO-PORTÉES)
// ============================================================================

const DETERMINISTIC_LEAGUE_FIXTURE = {
  league: 'Bundesliga',
  matches: [
    {
      match_id: 'FIXTURE_20261212_1FCKOLN_RBLEIPZIG',
      matchup: '1. FC Köln vs RB Leipzig',
      league: 'Bundesliga',
      kickoff_utc: '2026-12-12T14:30:00Z',
      match_total_overview: {
        directional_ranking: {
          directions: {
            OVER: [
              { stat_family: 'SHOTS', probability: 0.727 },
              { stat_family: 'SOT', probability: 0.643 },
              { stat_family: 'CORNERS', probability: 0.515 },
              { stat_family: 'THROWS', probability: 0.415 }
            ]
          }
        }
      },
      market_families: {
        match_statistical_totals_and_h2h: {
          predictions: [
            {
              prediction_key: 'K_SHOTS_OVER',
              market_family: 'match_statistical_totals_and_h2h',
              market: 'TOTAL_SHOTS',
              entity_or_side: 'MATCH',
              direction: 'OVER',
              line: 25.5,
              probability: 0.727,
              epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'STRONG_SUPPORT' } },
              series_evidence: { signal_state: 'FAVORABLE_SIGNAL' }
            },
            {
              prediction_key: 'K_SHOTS_UNDER',
              market_family: 'match_statistical_totals_and_h2h',
              market: 'TOTAL_SHOTS',
              entity_or_side: 'MATCH',
              direction: 'UNDER',
              line: 25.5,
              probability: 0.273,
              epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'CONTRADICTED' } },
              series_evidence: { signal_state: 'UNFAVORABLE_SIGNAL' }
            },
            {
              prediction_key: 'K_SOT_OVER',
              market_family: 'match_statistical_totals_and_h2h',
              market: 'TOTAL_SOT',
              entity_or_side: 'MATCH',
              direction: 'OVER',
              line: 8.5,
              probability: 0.643,
              epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'STRONG_SUPPORT' } },
              series_evidence: { signal_state: 'FAVORABLE_SIGNAL' }
            },
            {
              prediction_key: 'K_SOT_UNDER',
              market_family: 'match_statistical_totals_and_h2h',
              market: 'TOTAL_SOT',
              entity_or_side: 'MATCH',
              direction: 'UNDER',
              line: 8.5,
              probability: 0.357,
              epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'MIXED_OR_FRAGILE' } },
              series_evidence: { signal_state: 'NEUTRAL_SIGNAL' }
            },
            {
              prediction_key: 'K_CORNERS_OVER',
              market_family: 'match_statistical_totals_and_h2h',
              market: 'TOTAL_CORNERS',
              entity_or_side: 'MATCH',
              direction: 'OVER',
              line: 9.5,
              probability: 0.515,
              epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'STRONG_SUPPORT' } },
              series_evidence: { signal_state: 'FAVORABLE_SIGNAL' }
            },
            {
              prediction_key: 'K_THROWS_OVER',
              market_family: 'match_statistical_totals_and_h2h',
              market: 'TOTAL_THROWS',
              entity_or_side: 'MATCH',
              direction: 'OVER',
              line: 38.5,
              probability: 0.415,
              epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'CONDITIONAL_SUPPORT' } },
              series_evidence: { signal_state: 'NEUTRAL_SIGNAL' }
            }
          ]
        },
        team_statistical_markets: {
          predictions: [
            {
              prediction_key: 'K_TEAM_SHOTS_HOME',
              market_family: 'team_statistical_markets',
              market: 'TEAM_SHOTS',
              entity_or_side: 'HOME',
              direction: 'OVER',
              line: 12.5,
              probability: 0.68,
              epistemic_breakdown: { analytical_support_profile: { qualitative_tier: 'STRONG_SUPPORT' } },
              series_evidence: { signal_state: 'FAVORABLE_SIGNAL' }
            }
          ]
        }
      }
    }
  ]
};

// 1. Classement attendu sur la fixture propriétaire (SHOTS=1, SOT=2, CORNERS=3, THROWS=4)
runTest('1. Deterministic owner-example ranking (SHOTS=1, SOT=2, CORNERS=3, THROWS=4)', () => {
  const match = DETERMINISTIC_LEAGUE_FIXTURE.matches[0];
  const ranks = buildMatchEngineFamilyRankMap(match);
  assert.equal(ranks.get('SHOTS').rank, 1);
  assert.equal(formatPlainProbabilityPercent(ranks.get('SHOTS').probability), '72.7 %');
  assert.equal(ranks.get('SOT').rank, 2);
  assert.equal(formatPlainProbabilityPercent(ranks.get('SOT').probability), '64.3 %');
  assert.equal(ranks.get('CORNERS').rank, 3);
  assert.equal(formatPlainProbabilityPercent(ranks.get('CORNERS').probability), '51.5 %');
  assert.equal(ranks.get('THROWS').rank, 4);
  assert.equal(formatPlainProbabilityPercent(ranks.get('THROWS').probability), '41.5 %');
});

// 2. Gestion des égalités (1, 1, 3) et valeurs manquantes sans imputation
runTest('2. Tie preservation (1, 1, 3) and missing probability exclusion without imputation', () => {
  const syntheticHistoricalMatch = {
    match_id: 'SYNTH_TIE',
    market_families: {
      match_total_stats: {
        predictions: [
          { market: 'TOTAL_SHOTS', entity_or_side: 'MATCH', direction: 'OVER', probability: 0.6512 },
          { market: 'TOTAL_SOT', entity_or_side: 'MATCH', direction: 'OVER', probability: 0.6512 },
          { market: 'TOTAL_CORNERS', entity_or_side: 'MATCH', direction: 'OVER', probability: null },
          { market: 'TOTAL_THROWS', entity_or_side: 'MATCH', direction: 'OVER', probability: 0.482 }
        ]
      }
    }
  };
  const synthRanks = buildMatchEngineFamilyRankMap(syntheticHistoricalMatch);
  assert.equal(synthRanks.get('SHOTS').rank, 1);
  assert.equal(synthRanks.get('SHOTS').tied, true);
  assert.equal(synthRanks.get('SOT').rank, 1);
  assert.equal(synthRanks.get('SOT').tied, true);
  assert.equal(synthRanks.get('THROWS').rank, 3, 'Standard competition tie rank 1, 1, 3');
  assert.equal(synthRanks.get('THROWS').tied, false);
  assert.equal(synthRanks.has('CORNERS'), false, 'Missing probability must not be imputed');
});

// 3. Invariance des rangs sous filtrage, parité filtre désactivé, MATCH_TOTAL seul, OVER+UNDER conservés,
//    combinaison Soutien fort + Series favorable + Top 2, et pastilles de filtres actifs
runTest('3. Filter semantics, rank invariance, disabled parity, and combined query (Soutien fort + Series favorable + Top 2)', () => {
  const allItems = flattenLeaguePredictions(DETERMINISTIC_LEAGUE_FIXTURE);
  const leagueRanks = buildLeagueEngineRankMap(DETERMINISTIC_LEAGUE_FIXTURE.matches);
  const nowMs = Date.parse('2026-12-13T12:00:00Z');

  // Parité exacte lorsque engineRanks est désactivé
  const baselineDisabled = filterPredictionItems(allItems, { ...INITIAL_PI_FILTERS, temporalMode: 'all' }, nowMs);
  const withEmptyRanks = filterPredictionItems(
    allItems,
    { ...INITIAL_PI_FILTERS, temporalMode: 'all', engineRanks: [] },
    nowMs,
    { engineRankByMatchId: leagueRanks }
  );
  assert.deepEqual(
    baselineDisabled.map((x) => x.prediction_key),
    withEmptyRanks.map((x) => x.prediction_key),
    'Exact parity when engineRanks filter is disabled'
  );

  // Top 2 sur MATCH_TOTAL uniquement (exclut TEAM_STATS), conserve OVER + UNDER
  const top2Filtered = filterPredictionItems(
    allItems,
    {
      ...INITIAL_PI_FILTERS,
      temporalMode: 'all',
      matchId: 'FIXTURE_20261212_1FCKOLN_RBLEIPZIG',
      engineRanks: [1, 2]
    },
    nowMs,
    { engineRankByMatchId: leagueRanks }
  );
  assert.equal(top2Filtered.length, 4, 'Top 2 yields 4 MATCH_TOTAL rows (SHOTS OVER/UNDER + SOT OVER/UNDER)');
  assert.ok(top2Filtered.every((x) => x._marketScope === 'MATCH_TOTAL'));
  assert.ok(top2Filtered.every((x) => x._statFamily === 'SHOTS' || x._statFamily === 'SOT'));
  assert.ok(top2Filtered.some((x) => x.direction === 'OVER') && top2Filtered.some((x) => x.direction === 'UNDER'));

  // Combinaison réelle : Soutien fort + Series favorable + Top 2 (invariance des rangs sous filtrage)
  const combined = filterPredictionItems(
    allItems,
    {
      ...INITIAL_PI_FILTERS,
      temporalMode: 'all',
      qualitativeTiers: ['STRONG_SUPPORT'],
      seriesSignalStates: ['FAVORABLE_SIGNAL'],
      engineRanks: [1, 2]
    },
    nowMs,
    { engineRankByMatchId: leagueRanks }
  );
  assert.equal(combined.length, 2, 'Expected SHOTS OVER (#1) and SOT OVER (#2), excluding CORNERS (#3) and TEAM_SHOTS');
  for (const item of combined) {
    assert.equal(item._marketScope, 'MATCH_TOTAL');
    assert.equal(item.epistemic_breakdown?.analytical_support_profile?.qualitative_tier, 'STRONG_SUPPORT');
    assert.equal(item.series_evidence?.signal_state, 'FAVORABLE_SIGNAL');
    const rk = leagueRanks.get(item._matchId)?.get(item._statFamily)?.rank;
    assert.ok(rk === 1 || rk === 2, `Combined rank must be 1 or 2, got ${rk}`);
  }

  // Pastilles de filtres actifs & compteur de filtres avancés
  const chips = buildActiveFilterChips({ ...INITIAL_PI_FILTERS, engineRanks: [1, 2] });
  const rankChip = chips.find((c) => c.key === 'engineRanks');
  assert.ok(rankChip && rankChip.label === 'Rang moteur : Top 2' && Array.isArray(rankChip.resetValue) && rankChip.resetValue.length === 0);
  assert.equal(countAdvancedActiveFilters({ ...INITIAL_PI_FILTERS, engineRanks: [1, 2] }), 1);
  assert.equal(countAdvancedActiveFilters(INITIAL_PI_FILTERS), 0);
});

// ============================================================================
// PARTIE B — CONTRÔLE D'INTÉGRATION DYNAMIQUE SUR LE RUN RÉEL DU DÉPÔT
// ============================================================================

runTest('4. Dynamic integration parity across current workspace RUN with Core Prop_Bets.PROB_OVER_MEDIAN_*', () => {
  const ROOT = process.cwd();
  const predDir = path.resolve(ROOT, 'public/data/titanium_v2/predictions');
  const piDir = path.resolve(ROOT, 'public/data/titanium_v2/prediction_intelligence/leagues');

  const predFiles = fs.existsSync(predDir)
    ? fs.readdirSync(predDir).filter((f) => f.endsWith('.json'))
    : [];
  const leagueFiles = fs.existsSync(piDir)
    ? fs.readdirSync(piDir).filter((f) => f.endsWith('.json'))
    : [];

  assert.ok(predFiles.length > 0, 'Workspace predictions JSON must be present');
  assert.ok(leagueFiles.length > 0, 'Workspace PI league JSONs must be present');

  const predData = JSON.parse(fs.readFileSync(path.join(predDir, predFiles[0]), 'utf8'));
  const coreMatches = Array.isArray(predData) ? predData : (predData.matches || []);
  const coreByMatchId = new Map(coreMatches.map((m) => [m.Match_ID, m.Prop_Bets || {}]));
  const FAM_TO_CORE = {
    SHOTS: 'PROB_OVER_MEDIAN_SHOTS',
    SOT: 'PROB_OVER_MEDIAN_SOT',
    CORNERS: 'PROB_OVER_MEDIAN_CORNERS',
    THROWS: 'PROB_OVER_MEDIAN_THROWS'
  };

  let checkedFamilies = 0;
  let checkedMatches = 0;
  let kolnChecked = false;

  for (const file of leagueFiles) {
    const ld = JSON.parse(fs.readFileSync(path.join(piDir, file), 'utf8'));
    const leagueRankMap = buildLeagueEngineRankMap(ld.matches);
    for (const m of ld.matches || []) {
      const cp = coreByMatchId.get(m.match_id);
      if (!cp) continue;
      checkedMatches += 1;
      const mRank = leagueRankMap.get(m.match_id);
      assert.ok(mRank, `Rank map present for ${m.match_id}`);
      const coreSorted = ['SHOTS', 'SOT', 'CORNERS', 'THROWS']
        .map((fam) => ({ fam, p: cp[FAM_TO_CORE[fam]] }))
        .filter((x) => typeof x.p === 'number' && Number.isFinite(x.p))
        .sort((a, b) => b.p - a.p);

      for (let i = 0; i < coreSorted.length; i += 1) {
        const { fam, p } = coreSorted[i];
        const expectedRank =
          i > 0 && coreSorted[i].p === coreSorted[i - 1].p
            ? mRank.get(coreSorted[i - 1].fam).rank
            : i + 1;
        const entry = mRank.get(fam);
        assert.ok(entry, `Entry ${fam} present for ${m.match_id}`);
        assert.equal(entry.rank, expectedRank, `Rank mismatch ${m.match_id} ${fam}`);
        assert.ok(Math.abs(entry.probability - p) < 1e-6, `Prob mismatch ${m.match_id} ${fam}`);
        checkedFamilies += 1;
      }

      if (m.match_id === '20261212_1FCKÖLN_RBLEIPZIG') {
        assert.equal(mRank.get('SHOTS').rank, 1);
        assert.equal(mRank.get('SOT').rank, 2);
        assert.equal(mRank.get('CORNERS').rank, 3);
        assert.equal(mRank.get('THROWS').rank, 4);
        kolnChecked = true;
      }
    }
  }

  assert.ok(checkedMatches > 0, 'At least one Core↔PI match must be verified');
  assert.ok(checkedFamilies > 0, 'At least one family probability must be verified');
  console.log(
    `   (Verified ${checkedFamilies} family probabilities across ${checkedMatches} Core↔PI matches${kolnChecked ? ', incl. owner example 20261212_1FCKÖLN_RBLEIPZIG' : ''})`
  );
});

console.log(`\nSummary: ${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}

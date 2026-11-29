/**
 * tests/test_series_v9_diagnostic.mjs
 *
 * Suite de tests contractuels et fonctionnels pour TKT-001 — Diagnostic Série V1 (`Diag. Série`) :
 * - Validation du dataset réel synchronisé : 22 matchs, 396 comparaisons, 2 ligues (Brazilian Serie A & Championship)
 * - Concordance exacte des nombres affichés avec les JSON sources (aucun recalcul)
 * - Rejet strict des sessions et identités contradictoires ou ambiguës
 * - Gestion des diagnostics absents, ligues non couvertes, refus de jointure et profils partiels
 * - Distinction stricte entre valeur nulle (`null` -> `—`) et zéro observé (`0` -> `0` / `0.00`, `zero_provenance: UNVERIFIED`)
 * - Préservation des 8 onglets existants et validation des 9 libellés compacts
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clearSeriesV9DiagnosticCache,
  validateDiagnosticIndex,
  validateDiagnosticLeagueView,
  resolveDiagnosticLeagueEntry,
  resolveMatchInDiagnosticLeague,
  loadSeriesV9DiagnosticForMatch,
  formatDiagProbPercent,
  formatDiagProbRaw,
  formatDiagLambda,
  formatDiagMetric,
  formatDiagQuantile,
  formatDiagCount,
  formatDiagTrendRatio
} from '../src/utils/seriesV9DiagnosticLoader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function createDiskFetch() {
  return async (url) => {
    let cleanUrl = String(url).replace(/^\//, '').split('?')[0];
    if (cleanUrl.startsWith('data/')) {
      cleanUrl = path.join('public', cleanUrl);
    }
    const fullPath = path.resolve(ROOT_DIR, cleanUrl);
    if (!fs.existsSync(fullPath)) {
      return {
        ok: false,
        status: 404,
        headers: { get: () => 'application/json' },
        json: async () => ({})
      };
    }
    const raw = fs.readFileSync(fullPath, 'utf8');
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => JSON.parse(raw)
    };
  };
}

test('[DIAG-1] Real dataset validation: 22 matches, 396 comparisons across Brazilian Serie A (10/180) and Championship (12/216)', async () => {
  clearSeriesV9DiagnosticCache();
  const indexPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/index.json');
  const braPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/leagues/brazilian_serie_a.json');
  const chaPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/leagues/championship.json');
  const predPath = path.resolve(
    ROOT_DIR,
    'public/data/titanium_v2/predictions/Run_matches-to-predict_Week-02_A_Novembre-2026___2026-11-04_10h04m16s_VALUE_BETTING_MATRIX_2026-11-04_10h07m50s.json'
  );

  const indexData = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const braData = JSON.parse(fs.readFileSync(braPath, 'utf8'));
  const chaData = JSON.parse(fs.readFileSync(chaPath, 'utf8'));
  const predictions = JSON.parse(fs.readFileSync(predPath, 'utf8'));

  // 1. Validate index metadata and summary counts
  assert.equal(indexData.schema_version, '1.0');
  assert.equal(indexData.classification, 'EXPERIMENTAL_DESCRIPTIVE_ONLY');
  assert.equal(indexData.decision_authority, 'NONE');
  assert.equal(indexData.summary.matrix_match_count, 22);
  assert.equal(indexData.summary.identity_matched_count, 22);
  assert.equal(indexData.summary.refusal_count, 0);
  assert.equal(indexData.summary.comparison_count, 396);
  assert.equal(indexData.summary.unavailable_count, 3737);
  assert.equal(indexData.leagues.length, 2);

  const activeSession = indexData.session;
  const idxVal = validateDiagnosticIndex(indexData, activeSession, activeSession);
  assert.equal(idxVal.valid, true);

  // 2. Validate both league views against index
  const braEntry = indexData.leagues.find(l => l.slug === 'brazilian_serie_a');
  const chaEntry = indexData.leagues.find(l => l.slug === 'championship');
  assert.ok(braEntry && chaEntry);
  assert.equal(braEntry.match_count, 10);
  assert.equal(braEntry.comparison_count, 180);
  assert.equal(chaEntry.match_count, 12);
  assert.equal(chaEntry.comparison_count, 216);

  assert.equal(validateDiagnosticLeagueView(braData, indexData, braEntry).valid, true);
  assert.equal(validateDiagnosticLeagueView(chaData, indexData, chaEntry).valid, true);

  // 3. Match every single prediction in the active matrix (22 matches) via loadSeriesV9DiagnosticForMatch
  const diskFetch = createDiskFetch();
  let totalMatchedMatches = 0;
  let totalComparisons = 0;

  for (const pred of predictions) {
    const res = await loadSeriesV9DiagnosticForMatch(pred, {
      sessionId: activeSession,
      runId: pred.run_id,
      fetchFn: diskFetch
    });
    assert.equal(res.status, 'MATCHED', `Match ${pred.Match_ID} (${pred.Matchup}) must match cleanly`);
    assert.equal(res.matched, true);
    assert.ok(res.matchDiagnostic);
    assert.equal(res.matchDiagnostic.identity.match_id, pred.Match_ID);
    assert.equal(res.matchDiagnostic.join.identity_status, 'IDENTITY_MATCHED');
    assert.equal(res.matchDiagnostic.join.pit_status, 'PIT_UNVERIFIED');
    assert.equal(res.matchDiagnostic.v9_block.Operational_Status, 'INTERNAL_RESEARCH_ONLY');
    assert.equal(res.matchDiagnostic.comparisons.length, 18);

    totalMatchedMatches++;
    totalComparisons += res.matchDiagnostic.comparisons.length;
  }

  assert.equal(totalMatchedMatches, 22);
  assert.equal(totalComparisons, 396);
});

test('[DIAG-2] Exact numerical concordance between JSON records and formatting helpers (zero recalculation)', () => {
  const braPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/leagues/brazilian_serie_a.json');
  const braData = JSON.parse(fs.readFileSync(braPath, 'utf8'));

  // Match[0]: Bragantino vs Santos FC
  const m0 = braData.matches[0];
  assert.equal(m0.identity.match_id, '20261102_BRAGANTINO_SANTOSFC');

  // TEAM_CORNERS Home 5.5
  const cCorners = m0.comparisons.find(
    c => c.family === 'TEAM_CORNERS' && c.fixture_side === 'HOME' && c.line === 5.5
  );
  assert.ok(cCorners);
  assert.equal(cCorners.v9.lambda, 5.594874);
  const lam = formatDiagLambda(cCorners.v9.lambda);
  assert.equal(lam.short, '5.59');
  assert.equal(lam.exact, '5.594874');

  assert.equal(cCorners.v9.line_record.Probability_Over, 0.4872688851164255);
  assert.equal(cCorners.v9.line_record.Probability_Under, 0.5127311148835745);
  assert.equal(formatDiagProbPercent(cCorners.v9.line_record.Probability_Over), '48.7%');
  assert.equal(formatDiagProbRaw(cCorners.v9.line_record.Probability_Over), '0.4873');
  assert.equal(formatDiagProbPercent(cCorners.v9.line_record.Probability_Under), '51.3%');
  assert.equal(formatDiagProbRaw(cCorners.v9.line_record.Probability_Under), '0.5127');
  assert.equal(formatDiagCount(cCorners.v9.line_record.Over_Event_Min_Count), '6');

  // Context 1: TARGET_OWN_COUNTS OVERALL (AVAILABLE OVER 7/10)
  const ctxOwnOverall = cCorners.descriptive_contexts.find(
    ctx => ctx.role === 'TARGET_OWN_COUNTS' && ctx.history_scope === 'OVERALL'
  );
  assert.equal(ctxOwnOverall.trend.status, 'AVAILABLE');
  assert.equal(formatDiagTrendRatio(ctxOwnOverall.trend), '7/10');
  assert.equal(ctxOwnOverall.probability_for_trend_direction, cCorners.v9.line_record.Probability_Over);
  assert.equal(formatDiagProbPercent(ctxOwnOverall.probability_for_trend_direction), '48.7%');
  assert.equal(formatDiagMetric(ctxOwnOverall.distribution_profile.mean), '7.30');
  assert.equal(formatDiagMetric(ctxOwnOverall.distribution_profile.variance), '7.34');
  assert.equal(formatDiagMetric(ctxOwnOverall.distribution_profile.standard_deviation), '2.71');
  assert.equal(formatDiagMetric(ctxOwnOverall.distribution_profile.dispersion_index), '1.01');
  assert.equal(formatDiagQuantile(ctxOwnOverall.distribution_profile.quantiles.q20), '4.8');
  assert.equal(formatDiagQuantile(ctxOwnOverall.distribution_profile.quantiles.q50), '7.0');
  assert.equal(formatDiagQuantile(ctxOwnOverall.distribution_profile.quantiles.q80), '10.0');

  // Context 2: OPPONENT_CONCESSIONS OVERALL (NO_QUALIFYING_TREND -> nulls)
  const ctxOppOverall = cCorners.descriptive_contexts.find(
    ctx => ctx.role === 'OPPONENT_CONCESSIONS' && ctx.history_scope === 'OVERALL'
  );
  assert.equal(ctxOppOverall.trend.status, 'NO_QUALIFYING_TREND');
  assert.equal(ctxOppOverall.trend.direction, null);
  assert.equal(ctxOppOverall.trend.window, null);
  assert.equal(ctxOppOverall.trend.successes, null);
  assert.equal(ctxOppOverall.probability_for_trend_direction, null);
  assert.equal(formatDiagTrendRatio(ctxOppOverall.trend), '—');
  assert.equal(formatDiagProbPercent(ctxOppOverall.probability_for_trend_direction), '—');
  assert.equal(formatDiagCount(ctxOppOverall.trend.window), '—');
  assert.equal(formatDiagCount(ctxOppOverall.trend.successes), '—');

  // TEAM_THROWS Home 20.5 (AVAILABLE UNDER 5/7 -> probability_for_trend_direction equals Probability_Under)
  const cThrows = m0.comparisons.find(
    c => c.family === 'TEAM_THROWS' && c.fixture_side === 'HOME' && c.line === 20.5
  );
  const ctxThrowsOwn = cThrows.descriptive_contexts.find(
    ctx => ctx.role === 'TARGET_OWN_COUNTS' && ctx.history_scope === 'OVERALL'
  );
  assert.equal(ctxThrowsOwn.trend.direction, 'UNDER');
  assert.equal(formatDiagTrendRatio(ctxThrowsOwn.trend), '5/7');
  assert.equal(ctxThrowsOwn.probability_for_trend_direction, cThrows.v9.line_record.Probability_Under);
  assert.equal(formatDiagProbPercent(ctxThrowsOwn.probability_for_trend_direction), '63.2%');
});

test('[DIAG-3] Contradictory sessions and contradictory/ambiguous identities fail closed', async () => {
  clearSeriesV9DiagnosticCache();
  const indexPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/index.json');
  const braPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/leagues/brazilian_serie_a.json');
  const indexData = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const braData = JSON.parse(fs.readFileSync(braPath, 'utf8'));
  const diskFetch = createDiskFetch();

  // 1. Foreign session rejected at index level
  const foreignSessionRes = await loadSeriesV9DiagnosticForMatch(
    {
      Match_ID: '20261102_BRAGANTINO_SANTOSFC',
      Matchup: 'Bragantino vs Santos FC',
      League: 'BrazilianSerieA',
      Match_Date: '2026-11-02'
    },
    {
      sessionId: 'Run_FOREIGN_SESSION___2026-10-01_10h00m00s',
      fetchFn: diskFetch
    }
  );
  assert.equal(foreignSessionRes.matched, false);
  assert.equal(foreignSessionRes.status, 'SESSION_MISMATCH');

  // 2. Inverted Home/Away rejected as CONTRADICTORY_IDENTITY
  const invertedRes = resolveMatchInDiagnosticLeague(
    {
      Match_ID: '20261102_BRAGANTINO_SANTOSFC',
      Matchup: 'Santos FC vs Bragantino',
      League: 'BrazilianSerieA',
      Match_Date: '2026-11-02'
    },
    braData,
    indexData
  );
  assert.equal(invertedRes.status, 'CONTRADICTORY_IDENTITY');
  assert.match(invertedRes.reason, /INVERTED_IDENTITY/i);

  // 3. Same Match_ID but wrong date rejected as CONTRADICTORY_IDENTITY
  const wrongDateRes = resolveMatchInDiagnosticLeague(
    {
      Match_ID: '20261102_BRAGANTINO_SANTOSFC',
      Matchup: 'Bragantino vs Santos FC',
      League: 'BrazilianSerieA',
      Match_Date: '2026-11-09'
    },
    braData,
    indexData
  );
  assert.equal(wrongDateRes.status, 'CONTRADICTORY_IDENTITY');
  assert.match(wrongDateRes.reason, /Contradiction de date/i);

  // 4. Same teams and date but conflicting Match_ID rejected as CONTRADICTORY_IDENTITY
  const wrongIdRes = resolveMatchInDiagnosticLeague(
    {
      Match_ID: '20261102_WRONG_ID',
      Matchup: 'Bragantino vs Santos FC',
      League: 'BrazilianSerieA',
      Match_Date: '2026-11-02'
    },
    braData,
    indexData
  );
  assert.equal(wrongIdRes.status, 'CONTRADICTORY_IDENTITY');
  assert.match(wrongIdRes.reason, /Contradiction de match_id/i);

  // 5. Duplicate match records in league view rejected as AMBIGUOUS_IDENTITY
  const duplicatedBra = structuredClone(braData);
  duplicatedBra.matches.push(structuredClone(duplicatedBra.matches[0]));
  const dupLeagueEntry = { ...indexData.leagues[0], match_count: duplicatedBra.matches.length };
  const dupValidation = validateDiagnosticLeagueView(duplicatedBra, indexData, dupLeagueEntry);
  assert.equal(dupValidation.valid, false);
  assert.equal(dupValidation.status, 'AMBIGUOUS_IDENTITY');

  // 6. Contradictory diagnostic_id between index and league view rejected
  const tamperedBra = structuredClone(braData);
  tamperedBra.diagnostic_id = '0000000000000000000000000000000000000000000000000000000000000000';
  const tamperedVal = validateDiagnosticLeagueView(tamperedBra, indexData, indexData.leagues[0]);
  assert.equal(tamperedVal.valid, false);
  assert.equal(tamperedVal.status, 'INVALID_CONTRACT');
});

test('[DIAG-4] Missing diagnostics, unsupported leagues (e.g. Serie A vs Brazilian Serie A) and join refusals', async () => {
  clearSeriesV9DiagnosticCache();
  const indexPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/index.json');
  const indexData = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const diskFetch = createDiskFetch();

  // 1. Italian Serie A must NOT collide with Brazilian Serie A
  const serieAResolution = resolveDiagnosticLeagueEntry(indexData, 'Serie A');
  assert.equal(serieAResolution.status, 'UNSUPPORTED_LEAGUE');

  const unsupportedMatchRes = await loadSeriesV9DiagnosticForMatch(
    {
      Match_ID: '20261104_INTER_NAPOLI',
      Matchup: 'Inter vs Napoli',
      League: 'Serie A',
      Match_Date: '2026-11-04'
    },
    {
      sessionId: indexData.session,
      fetchFn: diskFetch
    }
  );
  assert.equal(unsupportedMatchRes.matched, false);
  assert.equal(unsupportedMatchRes.status, 'UNSUPPORTED_LEAGUE');
  assert.ok(unsupportedMatchRes.indexMeta);

  // 2. Missing index (404) handled cleanly
  const missingIndexRes = await loadSeriesV9DiagnosticForMatch(
    {
      Match_ID: '20261102_BRAGANTINO_SANTOSFC',
      Matchup: 'Bragantino vs Santos FC',
      League: 'BrazilianSerieA',
      Match_Date: '2026-11-02'
    },
    {
      sessionId: indexData.session,
      baseUrl: '/data/titanium_v2/non_existent_diagnostic_dir',
      bypassCache: true,
      fetchFn: async () => ({ ok: false, status: 404 })
    }
  );
  assert.equal(missingIndexRes.matched, false);
  assert.equal(missingIndexRes.status, 'INDEX_UNAVAILABLE');

  // 3. Join refusal in index.refusals[] surfaces as REFUSED_JOIN
  const indexWithRefusal = structuredClone(indexData);
  indexWithRefusal.refusals.push({
    reason: 'V9_CUTOFF_MISMATCH',
    competition: 'Championship',
    date: '2026-11-04',
    home: 'Leeds United',
    away: 'Leicester City',
    match_id: '20261104_LEEDS_LEICESTER'
  });

  const braPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/leagues/championship.json');
  const chaData = JSON.parse(fs.readFileSync(braPath, 'utf8'));

  const refusalResolution = resolveMatchInDiagnosticLeague(
    {
      Match_ID: '20261104_LEEDS_LEICESTER',
      Matchup: 'Leeds United vs Leicester City',
      League: 'Championship',
      Match_Date: '2026-11-04'
    },
    chaData,
    indexWithRefusal
  );
  assert.equal(refusalResolution.status, 'REFUSED_JOIN');
  assert.equal(refusalResolution.refusal.reason, 'V9_CUTOFF_MISMATCH');
});

test('[DIAG-5] Strict distinction between null ("—") and observed zero ("0" / "0.00") + zero_provenance: UNVERIFIED', () => {
  // Nulls and undefined must always render as "—", never 0
  assert.equal(formatDiagProbPercent(null), '—');
  assert.equal(formatDiagProbPercent(undefined), '—');
  assert.equal(formatDiagProbRaw(null), '—');
  assert.equal(formatDiagLambda(null).short, '—');
  assert.equal(formatDiagMetric(null), '—');
  assert.equal(formatDiagQuantile(null), '—');
  assert.equal(formatDiagCount(null), '—');
  assert.equal(formatDiagTrendRatio({ status: 'NO_QUALIFYING_TREND', successes: null, window: null }), '—');

  // Numeric zeros must always render as 0 / 0.0 / 0.00 / 0.0%, never "—"
  assert.equal(formatDiagProbPercent(0), '0.0%');
  assert.equal(formatDiagProbRaw(0), '0.0000');
  assert.equal(formatDiagMetric(0), '0.00');
  assert.equal(formatDiagQuantile(0), '0.0');
  assert.equal(formatDiagCount(0), '0');

  // Verify real profiles with zero_count > 0 in Brazilian Serie A (e.g. Chapecoense vs Mirassol)
  const braPath = path.resolve(ROOT_DIR, 'public/data/titanium_v2/series_v9_diagnostic/leagues/brazilian_serie_a.json');
  const braData = JSON.parse(fs.readFileSync(braPath, 'utf8'));
  const chapMatch = braData.matches.find(m => m.identity.match_id === '20261103_CHAPECOENSE_MIRASSOL');
  assert.ok(chapMatch);

  const sotComp = chapMatch.comparisons.find(c => c.family === 'TEAM_SOT' && c.fixture_side === 'HOME');
  const chapOwnOverall = sotComp.descriptive_contexts.find(
    ctx => ctx.role === 'TARGET_OWN_COUNTS' && ctx.history_scope === 'OVERALL'
  );
  assert.equal(chapOwnOverall.distribution_profile.zero_count, 1);
  assert.equal(chapOwnOverall.distribution_profile.zero_provenance, 'UNVERIFIED');
  assert.equal(formatDiagCount(chapOwnOverall.distribution_profile.zero_count), '1');
});

test('[DIAG-6] MatchDashboard preserves the 8 existing tab IDs and uses the 9 validated compact labels', () => {
  const dashboardSrc = fs.readFileSync(path.resolve(ROOT_DIR, 'src/components/MatchDashboard.jsx'), 'utf8');

  const expectedTabs = [
    { id: 'tactical', label: 'Props' },
    { id: 'core', label: 'Core' },
    { id: 'deepdive', label: 'Signaux' },
    { id: 'risk', label: 'Risque' },
    { id: 'series', label: 'Séries' },
    { id: 'narrative', label: 'Narratif' },
    { id: 'calibration', label: 'Diag. Modèle' },
    { id: 'intelligence', label: 'Football' },
    { id: 'series_diagnostic', label: 'Diag. Série' }
  ];

  for (const t of expectedTabs) {
    assert.ok(
      dashboardSrc.includes(`id: '${t.id}'`) && dashboardSrc.includes(`label: '${t.label}'`),
      `MatchDashboard TABS must include id: '${t.id}' with label: '${t.label}'`
    );
  }
});

test('[DIAG-7] TabSeriesV9Diagnostic implements the 4-Zone UX/UI architecture and keeps TARGET_OWN_COUNTS and OPPONENT_CONCESSIONS strictly separated', () => {
  const tabSrc = fs.readFileSync(
    path.resolve(ROOT_DIR, 'src/components/dashboard/TabSeriesV9Diagnostic.jsx'),
    'utf8'
  );

  // Zone A: Match & Market Selection + explicit experimental / PIT notice
  assert.ok(tabSrc.includes('data-testid="diag-level-1-header"'));
  assert.ok(tabSrc.includes('data-testid="diag-level-2-filters"'));
  assert.ok(
    tabSrc.includes('Analyse expérimentale — disponibilité temporelle PIT non vérifiée — aucune autorité décisionnelle')
  );

  // Zone B: Modèle V9 synthetic banner
  assert.ok(tabSrc.includes('data-testid="diag-level-3-v9-panel"'));
  assert.ok(tabSrc.includes('aria-label="Zone B : Modèle V9"'));

  // Zone C: Two distinct panels (1. Production statistique vs 2. Statistiques concédées)
  assert.ok(tabSrc.includes('data-testid="diag-level-4-series-panel"'));
  assert.ok(tabSrc.includes('data-testid="diag-panel-TARGET_OWN_COUNTS"'));
  assert.ok(tabSrc.includes('data-testid="diag-panel-OPPONENT_CONCESSIONS"'));
  assert.ok(tabSrc.includes('1. Production statistique de'));
  assert.ok(tabSrc.includes('2. Statistiques concédées par'));

  // Zone D: Accordion with technical tags, provenance, SHA-256, and filterable unavailable[]
  assert.ok(tabSrc.includes('data-testid="diag-level-5-advanced"'));
  assert.ok(tabSrc.includes('Zone D : Détails avancés'));
  assert.ok(tabSrc.includes('IDENTITY_MATCHED'));
  assert.ok(tabSrc.includes('PATH_SESSION_MATCHED'));
  assert.ok(tabSrc.includes('DATE_MATCHED'));
});

test('[DIAG-8] Desktop selector harmonization and sticky dock portal integration', () => {
  const dashSrc = fs.readFileSync(
    path.resolve(ROOT_DIR, 'src/components/MatchDashboard.jsx'),
    'utf8'
  );
  const tabSrc = fs.readFileSync(
    path.resolve(ROOT_DIR, 'src/components/dashboard/TabSeriesV9Diagnostic.jsx'),
    'utf8'
  );

  // 1. MatchDashboard hosts the dedicated series-diagnostic-sticky-dock
  assert.ok(dashSrc.includes('id="series-diagnostic-sticky-dock"'));
  assert.ok(dashSrc.includes('data-testid="series-diagnostic-sticky-dock"'));
  assert.ok(dashSrc.includes("activeTab === 'series_diagnostic' ? '' : 'hidden'"));
  assert.ok(dashSrc.includes("isActiveTab={activeTab === 'series_diagnostic'}"));

  // 2. TabSeriesV9Diagnostic implements portal into series-diagnostic-sticky-dock
  assert.ok(tabSrc.includes('createPortal('));
  assert.ok(tabSrc.includes('series-diagnostic-sticky-dock'));
  assert.ok(tabSrc.includes('data-testid="diag-sticky-bar"'));
  assert.ok(tabSrc.includes('data-testid={`diag-sticky-filter-family-${fam}`}'));
  assert.ok(tabSrc.includes('data-testid={`diag-sticky-filter-side-${item.side}`}'));
  assert.ok(tabSrc.includes('data-testid={`diag-sticky-filter-line-${lineVal}`}'));

  // 3. TabSeriesV9Diagnostic has data-no-swipe="true" on all interactive controls
  assert.ok(tabSrc.includes('data-no-swipe="true"'));
  assert.ok(tabSrc.includes('data-sub-swipe-ignore="true"'));

  // 4. Desktop selectors have harmonized h-9 and tabular-nums
  assert.ok(tabSrc.includes('h-9'));
  assert.ok(tabSrc.includes('tabular-nums'));
});

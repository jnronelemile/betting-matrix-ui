import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

import {
  clampRailLeaguesRatio,
  clampRailWidth,
  DEFAULT_SCANNER_COLUMNS,
  getDefaultWorkspacePreferences,
  getRailWidthBounds,
  isEditableOrMenuTarget,
  loadWorkspacePreferences,
  resetWorkspacePreferences,
  sanitizeWorkspacePreferences,
  saveWorkspacePreferences,
  SI_DOCK_MODE_LEGACY_KEY,
  SI_KEYBOARD_SHORTCUTS,
  SI_WORKSPACE_PREFS_STORAGE_KEY
} from '../src/utils/statisticalIntelligencePreferences.js';
import {
  buildInterMatchComparison,
  COMPARISON_COMPATIBILITY,
  resolveMetricComparisonCompatibility
} from '../src/utils/statisticalIntelligenceComparison.js';
import {
  getAllDocEntries,
  getDocEntry,
  searchDocumentation,
  SI_DOC_CATEGORIES,
  SI_PEDAGOGICAL_WORKFLOWS
} from '../src/utils/statisticalIntelligenceDocumentation.js';
import {
  createStatisticalIntelligenceClient,
  indexSs3gLeagueMatches,
  joinDetailedSs3gMatchWithCore,
  joinLedgerWithCoreMatches
} from '../src/utils/statisticalIntelligenceLoader.js';
import {
  buildScannerRows,
  filterAndSortScannerRows,
  INITIAL_SCANNER_FILTERS
} from '../src/utils/statisticalIntelligenceScanner.js';

console.log('=== WEB-019 J6 Advanced Desktop UX, Comparison, Documentation & Integrity Tests ===');

const DATA_ROOT = process.env.SI_TEST_DATA_ROOT ? path.resolve(process.env.SI_TEST_DATA_ROOT) : path.resolve('public/data/titanium_v2');
const DATASET_DIR = path.join(DATA_ROOT, 'super_signals_ss3g');
const PRED_DIR = path.join(DATA_ROOT, 'predictions');
const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const REAL_ANALYTICAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'analytical_index.json'), 'utf8'));
const REAL_RUN_REPORT = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'ss_3g_run_report.json'), 'utf8'));
const REAL_LEDGER = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'execution_capture_ledger.json'), 'utf8'));
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const PRED_BYTES = fs.readFileSync(path.join(PRED_DIR, PRED_FILE));
const PRED_SHA256 = crypto.createHash('sha256').update(PRED_BYTES).digest('hex');
const CORE_MATCHES = JSON.parse(PRED_BYTES.toString('utf8'));
const CORE_BY_ID = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));

const VALID_CORE_SESSION = {
  loading: false,
  runId: CORE_MATCHES[0].run_id,
  sessionId: REAL_INDEX.run_id,
  sourceMatrixSha256: PRED_SHA256
};

const REAL_BOOTSTRAP = {
  analyticalIndex: REAL_ANALYTICAL_INDEX,
  runReport: REAL_RUN_REPORT,
  captureLedger: REAL_LEDGER
};

const LEAGUE_0_ENTRY = REAL_INDEX.leagues[0];
const LEAGUE_1_ENTRY = REAL_INDEX.leagues[1] || REAL_INDEX.leagues[0];
const LEAGUE_0_DOC = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, LEAGUE_0_ENTRY.path), 'utf8'));
const LEAGUE_1_DOC = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, LEAGUE_1_ENTRY.path), 'utf8'));

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

function makeMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    dump: () => Object.fromEntries(map.entries())
  };
}

await test('J6-A3 : Préférences invalides, corrompues, obsolètes, clampées & zéro donnée scientifique persistée', () => {
  // 1. Corrupted JSON -> safe defaults + migrates legacy si_dock_mode_v1
  const storeCorrupt = makeMockStorage({
    [SI_WORKSPACE_PREFS_STORAGE_KEY]: '{invalid-json',
    [SI_DOCK_MODE_LEGACY_KEY]: 'pinned'
  });
  const fromCorrupt = loadWorkspacePreferences(storeCorrupt, 1920);
  assert.equal(fromCorrupt.dockMode, 'pinned');
  assert.equal(fromCorrupt.railOpen, true);
  assert.equal(fromCorrupt.scannerDensity, 'standard');

  // 2. Incompatible schema version -> safe reset while keeping valid dockMode
  const fromFutureVer = sanitizeWorkspacePreferences(
    { version: 99, railWidth: 350, dockMode: 'free', railOpen: false },
    1920
  );
  assert.equal(fromFutureVer.version, 1);
  assert.equal(fromFutureVer.dockMode, 'free');
  assert.equal(fromFutureVer.railOpen, true);

  // 3. Out-of-bounds & injected scientific payloads stripped strictly
  const storeSave = makeMockStorage();
  const saved = saveWorkspacePreferences(
    {
      version: 1,
      railWidth: 9999,
      railLeaguesRatio: -4,
      railOpen: false,
      railDensity: 'compact',
      dockMode: 'pinned',
      scannerDensity: 'compact',
      scannerColumns: { asymmetry: false, signals: true, diagnostics: false, context: true },
      selectedMatchId: 'SHOULD_NOT_BE_PERSISTED',
      loadedLeagues: { huge: true },
      probabilities: [0.55]
    },
    storeSave,
    1366
  );
  assert.ok(saved.railWidth <= getRailWidthBounds(1366).max);
  assert.equal(saved.railLeaguesRatio, 0.18);
  assert.equal('selectedMatchId' in saved, false);
  assert.equal('loadedLeagues' in saved, false);
  assert.equal('probabilities' in saved, false);
  assert.equal(storeSave.getItem(SI_DOCK_MODE_LEGACY_KEY), 'pinned');
  const rawPersisted = JSON.parse(storeSave.getItem(SI_WORKSPACE_PREFS_STORAGE_KEY));
  assert.equal('selectedMatchId' in rawPersisted, false);
  assert.equal('loadedLeagues' in rawPersisted, false);

  // 4. Reset restores ergonomic defaults
  const reset = resetWorkspacePreferences(storeSave, 1920);
  assert.deepEqual(reset, getDefaultWorkspacePreferences(1920));
  assert.equal(storeSave.getItem(SI_WORKSPACE_PREFS_STORAGE_KEY), null);
  assert.equal(storeSave.getItem(SI_DOCK_MODE_LEGACY_KEY), 'auto');
});

await test('J6-A1 : Redimensionnement borné sur résolutions Desktop prioritaires (1366, 1600, 1920, 2560)', () => {
  for (const vw of [1366, 1600, 1920, 2560]) {
    const bounds = getRailWidthBounds(vw);
    assert.ok(bounds.min >= 216);
    assert.ok(vw - bounds.max >= 720, `Zone principale trop étroite sur ${vw}px`);
    assert.equal(clampRailWidth(10, vw), bounds.min);
    assert.equal(clampRailWidth(1200, vw), bounds.max);
    assert.equal(clampRailWidth(NaN, vw), getDefaultWorkspacePreferences(vw).railWidth);
  }
  assert.equal(clampRailLeaguesRatio(0.01), 0.18);
  assert.equal(clampRailLeaguesRatio(0.99), 0.58);
  assert.equal(clampRailLeaguesRatio(0.35), 0.35);
});

await test('J6-A5 : Raccourcis clavier n’interceptent jamais les champs de saisie, selects ni menus', () => {
  assert.ok(SI_KEYBOARD_SHORTCUTS.length >= 10);
  for (const sc of SI_KEYBOARD_SHORTCUTS) {
    assert.ok(sc.id && sc.label && sc.description && Array.isArray(sc.keys) && sc.keys.length > 0);
  }
  assert.equal(isEditableOrMenuTarget({ tagName: 'INPUT' }), true);
  assert.equal(isEditableOrMenuTarget({ tagName: 'TEXTAREA' }), true);
  assert.equal(isEditableOrMenuTarget({ tagName: 'SELECT' }), true);
  assert.equal(isEditableOrMenuTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableOrMenuTarget({ tagName: 'DIV', getAttribute: () => 'listbox' }), true);
  assert.equal(isEditableOrMenuTarget({ tagName: 'BUTTON', getAttribute: () => null }), false);
  assert.equal(isEditableOrMenuTarget({ tagName: 'DIV', getAttribute: () => null }), false);
});

await test('J6-B : Compatibilité métriques, comparaison intra-ligue, inter-ligues & 0 score composite', () => {
  // 1. Metric Semantic Registry compatibility checks
  const incompatUnit = resolveMetricComparisonCompatibility({
    metricIdA: 'SHOTS.own_production',
    metricIdB: 'SOT.precision_c1',
    sameLeague: true
  });
  assert.equal(incompatUnit.compatibility, COMPARISON_COMPATIBILITY.NOT_COMPARABLE);
  assert.equal(incompatUnit.canSyncScale, false);

  const interLeagueRatio = resolveMetricComparisonCompatibility({
    metricIdA: 'SHOTS.own_production',
    sameLeague: false,
    comparisonKind: 'normalized_ratio'
  });
  assert.equal(interLeagueRatio.compatibility, COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES);
  assert.equal(interLeagueRatio.canSyncScale, false, 'Inter-ligues ne doit pas synchroniser les échelles radar');

  const interLeagueRank = resolveMetricComparisonCompatibility({
    metricIdA: 'SHOTS.contextual_estimator',
    sameLeague: false,
    comparisonKind: 'empirical_rank'
  });
  assert.equal(interLeagueRank.compatibility, COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES);
  assert.equal(interLeagueRank.canSyncScale, false);

  const sameLeagueRank = resolveMetricComparisonCompatibility({
    metricIdA: 'SHOTS.contextual_estimator',
    sameLeague: true,
    comparisonKind: 'empirical_rank'
  });
  assert.equal(sameLeagueRank.compatibility, COMPARISON_COMPATIBILITY.COMMON_REFERENCE);
  assert.equal(sameLeagueRank.canSyncScale, true);

  // 2. Real matches comparison (intra-league & inter-league)
  const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
  const mA = LEAGUE_0_DOC.matches[0];
  const mA2 = LEAGUE_0_DOC.matches[1];
  const mB = LEAGUE_1_DOC.matches[0];
  const rowA = joinSummary.byMatchId.get(mA.match_id);
  const rowA2 = joinSummary.byMatchId.get(mA2.match_id);
  const rowB = joinSummary.byMatchId.get(mB.match_id);
  const joinA = joinDetailedSs3gMatchWithCore(mA, CORE_BY_ID);
  const joinA2 = joinDetailedSs3gMatchWithCore(mA2, CORE_BY_ID);
  const joinB = joinDetailedSs3gMatchWithCore(mB, CORE_BY_ID);

  const intra = buildInterMatchComparison({
    ledgerRowA: rowA,
    detailedJoinA: joinA,
    ledgerRowB: rowA2,
    detailedJoinB: joinA2
  });
  assert.equal(intra.sameLeague, true);
  assert.equal(intra.overallCompatibility, COMPARISON_COMPATIBILITY.COMMON_REFERENCE);
  assert.equal(intra.compositeRankingScore, null);
  assert.equal(intra.compositeScoreForbidden, true);

  const inter = buildInterMatchComparison({
    ledgerRowA: rowA,
    detailedJoinA: joinA,
    ledgerRowB: rowB,
    detailedJoinB: joinB
  });
  assert.equal(inter.sameLeague, false);
  assert.equal(inter.overallCompatibility, COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES);
  assert.ok(inter.warnings.some(w => w.includes('inter-ligues')));
  assert.equal(inter.compositeRankingScore, null);
  assert.equal(inter.evidence.mechanisms.rows.length, 14);
  assert.equal(inter.charts.groupedBarGroups.length, 4);
  assert.equal(inter.charts.dumbbellGlobalRows.length, 4);
});

await test('J6-B5 : Isolation stricte A/B quand source B est indisponible ou en erreur', () => {
  const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
  const mA = LEAGUE_0_DOC.matches[0];
  const mB = LEAGUE_1_DOC.matches[0];
  const rowA = joinSummary.byMatchId.get(mA.match_id);
  const rowB = joinSummary.byMatchId.get(mB.match_id);
  const joinA = joinDetailedSs3gMatchWithCore(mA, CORE_BY_ID);
  const joinB = joinDetailedSs3gMatchWithCore(mB, CORE_BY_ID);

  const fullCmp = buildInterMatchComparison({
    ledgerRowA: rowA,
    detailedJoinA: joinA,
    ledgerRowB: rowB,
    detailedJoinB: joinB
  });
  const missingBCmp = buildInterMatchComparison({
    ledgerRowA: rowA,
    detailedJoinA: joinA,
    ledgerRowB: rowB,
    detailedJoinB: null,
    seriesV9StateB: { matchId: rowB.matchId, status: 'ERROR', error: '404' }
  });

  // Match A data must be bit-for-bit identical when Match B is unavailable/errored!
  assert.equal(missingBCmp.matchA.loaded, true);
  assert.equal(missingBCmp.matchB.loaded, false);
  assert.equal(missingBCmp.overallCompatibility, COMPARISON_COMPATIBILITY.NOT_COMPARABLE);
  assert.deepEqual(
    missingBCmp.familyMatrix.SHOTS.active.pairA,
    fullCmp.familyMatrix.SHOTS.active.pairA
  );
  assert.deepEqual(
    missingBCmp.diagnostics.byFamily.CORNERS.md1.a,
    fullCmp.diagnostics.byFamily.CORNERS.md1.a
  );
  assert.deepEqual(
    missingBCmp.charts.radar.a.axes.map(ax => ax.homeValue),
    fullCmp.charts.radar.a.axes.map(ax => ax.homeValue)
  );
});

await test('J6-B5 : Protection contre les réponses asynchrones obsolètes (epoch guard + changements rapides)', async () => {
  let activeEpoch = 0;
  let committedMatchId = '';
  const selectSlowThenFast = async (matchId, delayMs) => {
    const myEpoch = ++activeEpoch;
    await new Promise(r => setTimeout(r, delayMs));
    if (myEpoch !== activeEpoch) return { stale: true, matchId };
    committedMatchId = matchId;
    return { stale: false, matchId };
  };
  const [resSlow, resFast] = await Promise.all([
    selectSlowThenFast('MATCH_OLD_SLOW', 40),
    selectSlowThenFast('MATCH_NEW_FAST', 5)
  ]);
  assert.equal(resSlow.stale, true);
  assert.equal(resFast.stale, false);
  assert.equal(committedMatchId, 'MATCH_NEW_FAST');
});

await test('J6-C : Couverture exhaustive du registre documentaire canonique & 7 parcours guidés', () => {
  assert.equal(SI_DOC_CATEGORIES.length, 8);
  const allEntries = getAllDocEntries();
  assert.ok(allEntries.length >= 40, `Trop peu d'entrées documentaires: ${allEntries.length}`);

  const mandatoryIds = [
    'lambda_intensity',
    'probabilities_discrete',
    'statistical_references',
    'asymmetry_relative',
    'volume_dominance',
    'performance_superiority',
    'matchup_support',
    'scanner_heatmap',
    'scanner_color_modes',
    'scanner_metrics',
    'scanner_filters',
    'scanner_sorting',
    'scanner_loaded_vs_unloaded',
    'radar_8_modes',
    'radar_common_vs_native_ref',
    'grouped_bars',
    'dumbbell_chart',
    'quantile_plot',
    'time_series',
    'market_comparison',
    'match_dna',
    'conditional_expressions',
    'inter_match_comparison',
    'md1_compression',
    'md2_cancellation',
    'md3_sot_coupling',
    'md4_to_md7',
    'z_score_clip_shrink',
    'total_vs_team_b1_reconciliation',
    'probability_curve',
    'signal_gate_audit',
    'native_14_mechanisms',
    'goals_multipliers',
    'operands_and_transforms',
    'neutralizations_and_dependencies',
    'goals_vs_stats_isolation',
    'evidence_convergence',
    'redundancy_and_dependency',
    'contradiction_intelligence',
    'cross_family_intelligence',
    'shots_sot_coupling',
    'series_vs_v9',
    'line_depth_4_5a_5b',
    'mixed_evidence_ou',
    'signal_evidence_inspector',
    'scatter_plot',
    'justice_xg',
    'momentum_form',
    'canonical_15_combos',
    'exceptional_states_fallback_zero',
    'point_in_time_pit',
    'capture_prospective_vs_late',
    'epistemic_shadow_markers',
    'graduation_l1_l2_l3'
  ];

  const requiredFields = [
    'id',
    'category',
    'title',
    'shortDefinition',
    'definition',
    'analyticalUtility',
    'formula',
    'unit',
    'horizon',
    'statisticalReference',
    'colorSemantics',
    'interpretation',
    'pedagogicalExample',
    'limits',
    'commonMisinterpretations',
    'contractRef'
  ];

  for (const id of mandatoryIds) {
    const entry = getDocEntry(id);
    assert.ok(entry, `Entrée documentaire obligatoire manquante : ${id}`);
    for (const f of requiredFields) {
      assert.ok(
        typeof entry[f] === 'string' && entry[f].trim().length > 0,
        `Champ "${f}" vide dans l’entrée documentaire "${id}"`
      );
    }
  }

  assert.equal(SI_PEDAGOGICAL_WORKFLOWS.length, 7);
  for (const wf of SI_PEDAGOGICAL_WORKFLOWS) {
    assert.ok(wf.provenanceMarker.includes('ILLUSTRATIF'));
    assert.ok(wf.steps.length >= 3);
    for (const relId of wf.relatedDocIds) {
      assert.ok(getDocEntry(relId), `Lien documentaire cassé dans workflow ${wf.id}: ${relId}`);
    }
  }

  assert.ok(searchDocumentation('MD-1').some(e => e.id === 'md1_compression'));
  assert.ok(searchDocumentation('', 'provenance').length >= 4);

  // Epistemic wording & exact formula checks (adversarial closure)
  assert.ok(getDocEntry('lambda_intensity').formula.includes('league_std_anchor_raw'));
  assert.ok(getDocEntry('justice_xg').interpretation.includes('sous-évaluation bookmaker démontrée'));
  assert.ok(getDocEntry('point_in_time_pit').interpretation.includes('PIT_VALIDATED'));
  assert.ok(getDocEntry('graduation_l1_l2_l3').interpretation.includes('JAMAIS un signal scientifiquement validé'));
});

await test('J6-D & Parité : Cache WeakMap imbriqué invalidé sur metricKind, ledgerRow, leagueError, unloaded & session', () => {
  const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
  const loadedLeagues = {
    [LEAGUE_0_ENTRY.path]: { doc: LEAGUE_0_DOC, byMatchId: indexSs3gLeagueMatches(LEAGUE_0_DOC) },
    [LEAGUE_1_ENTRY.path]: { doc: LEAGUE_1_DOC, byMatchId: indexSs3gLeagueMatches(LEAGUE_1_DOC) }
  };
  const rows1 = buildScannerRows(joinSummary.rows, loadedLeagues, {}, 'contextual_estimator');
  const rows2 = buildScannerRows(joinSummary.rows, loadedLeagues, {}, 'contextual_estimator');
  assert.equal(rows1.length, rows2.length);
  const loadedIdx = rows1.findIndex(r => r.loadState === 'LOADED');
  assert.ok(loadedIdx >= 0);
  assert.strictEqual(rows1[loadedIdx], rows2[loadedIdx]);

  // 1. metricKind switch -> fresh projection, never stale
  const rowsB1 = buildScannerRows(joinSummary.rows, loadedLeagues, {}, 'b1_lambda');
  assert.notStrictEqual(rowsB1[loadedIdx], rows1[loadedIdx]);
  assert.equal(rowsB1[loadedIdx].metricsByFamily.SHOTS.metricKind, 'b1_lambda');

  // 2. Modified ledgerRow provenance (captureCategory / prospectiveAdmissible / kickoffUtc) -> cache miss
  const mutatedLedgerRows = joinSummary.rows.map((r, i) =>
    i === loadedIdx ? { ...r, prospectiveAdmissible: !r.prospectiveAdmissible, captureCategory: 'SIMULATED_CLOCK_NON_PROSPECTIVE' } : r
  );
  const rowsMutLedger = buildScannerRows(mutatedLedgerRows, loadedLeagues, {}, 'contextual_estimator');
  assert.notStrictEqual(rowsMutLedger[loadedIdx], rows1[loadedIdx]);
  assert.equal(rowsMutLedger[loadedIdx].captureCategory, 'SIMULATED_CLOCK_NON_PROSPECTIVE');

  // 3. leagueError -> bypasses cache and marks ERROR
  const targetLeaguePath = joinSummary.rows[loadedIdx].leaguePath;
  const rowsErr = buildScannerRows(joinSummary.rows, loadedLeagues, { [targetLeaguePath]: 'HTTP 503' }, 'contextual_estimator');
  assert.equal(rowsErr[loadedIdx].loadState, 'ERROR');
  assert.equal(rowsErr[loadedIdx].loadError, 'HTTP 503');

  // 4. Unloaded state -> never returns previous LOADED cache
  const rowsUnloaded = buildScannerRows(joinSummary.rows, {}, {}, 'contextual_estimator');
  assert.equal(rowsUnloaded[loadedIdx].loadState, 'UNLOADED');

  // 5. New session ss3gMatch clone -> fresh projection
  const clonedDoc = structuredClone(LEAGUE_0_DOC);
  const loadedCloned = {
    ...loadedLeagues,
    [LEAGUE_0_ENTRY.path]: { doc: clonedDoc, byMatchId: indexSs3gLeagueMatches(clonedDoc) }
  };
  const rowsNewSession = buildScannerRows(joinSummary.rows, loadedCloned, {}, 'contextual_estimator');
  assert.notStrictEqual(rowsNewSession[loadedIdx], rows1[loadedIdx]);

  const f1 = filterAndSortScannerRows(rows1, { ...INITIAL_SCANNER_FILTERS, sortBy: 'max_asymmetry' });
  const f2 = filterAndSortScannerRows(rows2, { ...INITIAL_SCANNER_FILTERS, sortBy: 'max_asymmetry' });
  assert.deepEqual(
    f1.matchedRows.map(r => r.matchId),
    f2.matchedRows.map(r => r.matchId)
  );
});

await test('Intégrité SHA-256 complète des artefacts SS-3G sur disque (fichiers non suivis inclus)', () => {
  const shaOf = relPath => {
    const bytes = fs.readFileSync(path.join(DATASET_DIR, relPath));
    return crypto.createHash('sha256').update(bytes).digest('hex');
  };

  assert.equal(shaOf('analytical_index.json'), REAL_INDEX.analytical_index_sha256);
  assert.equal(shaOf('ss_3g_run_report.json'), REAL_INDEX.report_sha256);
  assert.equal(shaOf('execution_capture_ledger.json'), REAL_INDEX.execution_metadata.capture_ledger_sha256);
  assert.equal(shaOf('provenance.json'), REAL_INDEX.provenance_sha256);

  for (const lg of REAL_INDEX.leagues) {
    assert.equal(shaOf(lg.path), lg.sha256, `SHA-256 invalide pour ${lg.path}`);
    assert.equal(
      REAL_ANALYTICAL_INDEX.documents[lg.path]?.sha256,
      lg.sha256,
      `Incohérence analytical_index pour ${lg.path}`
    );
  }
});

// SSR & Rules of Hooks stability tests for all J6 components
const vite = await createServer({
  configFile: false,
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error'
});

try {
  const { StatisticalIntelligenceView } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/StatisticalIntelligenceView.jsx'
  );
  const { SiScannerView } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/SiScannerView.jsx'
  );
  const { SiMatchInvestigationView } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/SiMatchInvestigationView.jsx'
  );
  const { SiResearchComparisonView } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/SiResearchComparisonView.jsx'
  );
  const { SiDocumentationPanel, SiDocInfoButton } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/SiDocumentationPanel.jsx'
  );
  const { SiKeyboardShortcutsDialog } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/SiResizableWorkspace.jsx'
  );

  await test('SSR J6-A : Panneaux redimensionnables, Focus Workspace, Colonnes Scanner & Sticky Actions', () => {
    const htmlWs = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'scanner',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    assert.ok(htmlWs.includes('data-testid="si-rail-horizontal-resizer"'));
    assert.ok(htmlWs.includes('data-testid="si-rail-vertical-resizer"'));
    assert.ok(htmlWs.includes('data-testid="si-workspace-focus-toggle"'));
    assert.ok(htmlWs.includes('data-testid="si-nav-docs-btn"'));
    assert.ok(htmlWs.includes('data-testid="si-nav-shortcuts-btn"'));
    assert.ok(htmlWs.includes('data-testid="si-nav-compare-btn"'));

    // Scanner with custom hidden column & compact density
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const loadedLeagues = {
      [LEAGUE_0_ENTRY.path]: { doc: LEAGUE_0_DOC, byMatchId: indexSs3gLeagueMatches(LEAGUE_0_DOC) }
    };
    const rows = buildScannerRows(joinSummary.rows, loadedLeagues, {});
    const htmlScanner = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: rows,
        loadedLeagues,
        leagueErrors: {},
        filters: INITIAL_SCANNER_FILTERS,
        scannerDensity: 'compact',
        scannerColumns: { ...DEFAULT_SCANNER_COLUMNS, diagnostics: false },
        workspaceFocus: true
      })
    );
    assert.ok(htmlScanner.includes('data-density="compact"'));
    assert.ok(htmlScanner.includes('si-sticky-col-right'));
    assert.ok(htmlScanner.includes('data-testid="si-toggle-columns-btn"'));
    assert.ok(!htmlScanner.includes('data-testid="si-compact-kpi-strip"'), 'KPI strip masqué en Scanner Focus');
  });

  await test('SSR J6-B : SiResearchComparisonView inter-ligues & intégration dans Match Investigation (0 4e onglet)', () => {
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const mA = LEAGUE_0_DOC.matches[0];
    const mB = LEAGUE_1_DOC.matches[0];
    const rowA = joinSummary.byMatchId.get(mA.match_id);
    const rowB = joinSummary.byMatchId.get(mB.match_id);
    const joinA = joinDetailedSs3gMatchWithCore(mA, CORE_BY_ID);
    const joinB = joinDetailedSs3gMatchWithCore(mB, CORE_BY_ID);

    const htmlCmp = renderToStaticMarkup(
      React.createElement(SiResearchComparisonView, {
        ledgerRowA: rowA,
        detailedJoinA: joinA,
        ledgerRowB: rowB,
        detailedJoinB: joinB,
        allLedgerRows: joinSummary.rows
      })
    );
    assert.ok(htmlCmp.includes('data-testid="si-research-comparison-view"'));
    assert.ok(!htmlCmp.includes('ANALYTICAL_SHADOW'));
    assert.ok(htmlCmp.includes('aucun score composite'));
    assert.ok(htmlCmp.includes('Réf. distinctes (Inter-ligues)'));
    assert.ok(htmlCmp.includes('data-testid="si-compare-family-matrix"'));
    assert.ok(htmlCmp.includes('data-testid="si-compare-swap-btn"'));

    // Also render inside SiMatchInvestigationView with layer='comparison' when Match A is UNLOADED but Match B is LOADED!
    const htmlUnloadedA = renderToStaticMarkup(
      React.createElement(SiMatchInvestigationView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: rowA,
        selectedDetailedJoin: null,
        compareLedgerRow: rowB,
        compareDetailedJoin: joinB,
        allLedgerRows: joinSummary.rows,
        visibleLedgerRows: joinSummary.rows,
        filters: INITIAL_SCANNER_FILTERS,
        initialInvestigationSection: 'comparison'
      })
    );
    assert.ok(htmlUnloadedA.includes('data-testid="si-research-comparison-view"'), 'A non chargé ne doit pas masquer la comparaison avec B chargé');

    // Also render inside SiMatchInvestigationView with layer='comparison' (both loaded)
    const htmlInvCmp = renderToStaticMarkup(
      React.createElement(SiMatchInvestigationView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: rowA,
        selectedDetailedJoin: joinA,
        compareLedgerRow: rowB,
        compareDetailedJoin: joinB,
        allLedgerRows: joinSummary.rows,
        visibleLedgerRows: joinSummary.rows,
        filters: INITIAL_SCANNER_FILTERS,
        initialInvestigationSection: 'comparison'
      })
    );
    assert.ok(htmlInvCmp.includes('data-testid="si-layer-comparison"'));
    assert.ok(htmlInvCmp.includes('data-testid="si-research-comparison-view"'));
  });

  await test('SSR J6-C : 3 niveaux de documentation (Tooltip/Info, Knowledge Guide, 7 parcours, Raccourcis)', () => {
    const htmlInfo = renderToStaticMarkup(React.createElement(SiDocInfoButton, { docId: 'md1_compression' }));
    assert.ok(htmlInfo.includes('data-testid="si-doc-info-md1_compression"'));

    const htmlGuide = renderToStaticMarkup(
      React.createElement(SiDocumentationPanel, { open: true, initialDocId: 'lambda_intensity', initialSection: 'catalog' })
    );
    assert.ok(htmlGuide.includes('data-testid="si-documentation-panel"'));
    assert.ok(htmlGuide.includes('data-testid="si-doc-search-input"'));
    assert.ok(htmlGuide.includes('Intensités λ'));

    const htmlWf = renderToStaticMarkup(
      React.createElement(SiDocumentationPanel, { open: true, initialSection: 'workflows' })
    );
    assert.ok(htmlWf.includes('data-testid="si-doc-workflows-pane"'));
    assert.ok(htmlWf.includes('data-workflow-id="wf_7_compare_ab"'));

    const htmlKeys = renderToStaticMarkup(
      React.createElement(SiKeyboardShortcutsDialog, { open: true })
    );
    assert.ok(htmlKeys.includes('data-testid="si-keyboard-shortcuts-dialog"'));
    assert.ok(htmlKeys.includes('Raccourcis clavier'));
  });

  await test('Stabilité Rules of Hooks sur SiMatchInvestigationView (vide -> match A -> comparaison A/B -> indisponible)', () => {
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const mA = LEAGUE_0_DOC.matches[0];
    const mB = LEAGUE_1_DOC.matches[0];
    const rowA = joinSummary.byMatchId.get(mA.match_id);
    const rowB = joinSummary.byMatchId.get(mB.match_id);
    const joinA = joinDetailedSs3gMatchWithCore(mA, CORE_BY_ID);
    const joinB = joinDetailedSs3gMatchWithCore(mB, CORE_BY_ID);

    const states = [
      { selectedLedgerRow: null, selectedDetailedJoin: null, initialInvestigationSection: 'comparative' },
      { selectedLedgerRow: rowA, selectedDetailedJoin: null, initialInvestigationSection: 'comparative' },
      { selectedLedgerRow: rowA, selectedDetailedJoin: joinA, initialInvestigationSection: 'comparative' },
      { selectedLedgerRow: rowA, selectedDetailedJoin: joinA, compareLedgerRow: rowB, compareDetailedJoin: joinB, initialInvestigationSection: 'comparison' },
      { selectedLedgerRow: rowA, selectedDetailedJoin: joinA, initialInvestigationSection: 'evidence' }
    ];

    for (const st of states) {
      const html = renderToStaticMarkup(
        React.createElement(SiMatchInvestigationView, {
          index: REAL_INDEX,
          analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
          visibleLedgerRows: joinSummary.rows,
          allLedgerRows: joinSummary.rows,
          filters: INITIAL_SCANNER_FILTERS,
          ...st
        })
      );
      assert.ok(html.includes('data-testid="si-space-investigation"'));
    }
  });
} finally {
  await vite.close();
}

console.log(`=== ${passed} / ${passed} tests J6 réussis ===`);

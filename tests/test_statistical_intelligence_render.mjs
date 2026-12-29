import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

console.log('=== WEB-019 J1 Statistical Intelligence Render Tests ===');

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

const vite = await createServer({
  configFile: false,
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error'
});

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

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
  const { SiModelDiagnosticsView } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/SiModelDiagnosticsView.jsx'
  );
  const { ComparativeHeatmap } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/charts/ComparativeHeatmap.jsx'
  );
  const { ComparativeRadarChart } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/charts/ComparativeRadarChart.jsx'
  );
  const { DivergingBarChart } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/charts/DivergingBarChart.jsx'
  );
  const { COMPARATIVE_COLOR_MODES, resolveDynamicComparativeState, METRIC_ORIENTATIONS } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligenceMetricRegistry.js'
  );
  const { indexSs3gLeagueMatches, joinDetailedSs3gMatchWithCore, joinLedgerWithCoreMatches } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligenceLoader.js'
  );
  const { buildScannerRows, INITIAL_SCANNER_FILTERS } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligenceScanner.js'
  );
  const { getCaptureCategoryMeta, TRIPLE_RADAR_REF_MODES, formatAdaptiveMetricPair } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligencePresentation.js'
  );
  const { getSeriesStatsUrl } = await vite.ssrLoadModule('/src/utils/titaniumLoader.js');

  const EXPECTED_TOTAL_MATCHES = REAL_INDEX.leagues.reduce((a, l) => a + l.match_count, 0);
  const EXPECTED_TOTAL_LEAGUES = REAL_INDEX.leagues.length;
  const PL_ENTRY = REAL_INDEX.leagues.find(l => l.path === 'leagues/premierleague.json') || REAL_INDEX.leagues[0];
  const ALT_ENTRY = REAL_INDEX.leagues.find(l => l.path !== PL_ENTRY.path) || REAL_INDEX.leagues[0];
  const DOMINANT_CAPTURE = Object.entries(REAL_LEDGER.capture_category_counts || {}).sort((a, b) => b[1] - a[1])[0]?.[0];
  const DOMINANT_CAPTURE_LABEL = getCaptureCategoryMeta(DOMINANT_CAPTURE).shortLabel;

  await test('Rendu fail-closed en cas de matrix_sha256 incompatible', () => {
    const html = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: { ...VALID_CORE_SESSION, sourceMatrixSha256: 'f'.repeat(64) },
        coreMatches: CORE_MATCHES
      })
    );
    assert.ok(html.includes('Validation fail-closed Statistical Intelligence échouée'));
    assert.ok(html.includes('matrix_sha256'));
  });

  await test('Coquille Desktop-Only Scanner (0 ligue au démarrage) : invariants épistémiques, capture tardive & opt-in', () => {
    const html = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'scanner',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    assert.ok(html.includes('pi-terminal si-lab'));
    assert.ok(html.includes('data-testid="si-compact-header"'));
    // Governance & capture markers are intentionally removed from the main analytical surface
    assert.ok(!html.includes('ANALYTICAL_SHADOW'));
    assert.ok(!html.includes('NOT_CONFIRMATORY'));
    assert.ok(!html.includes('decision_effect=NONE'));
    assert.ok(!html.includes('NO_CHANGE'));
    assert.ok(!html.includes(DOMINANT_CAPTURE_LABEL));
    assert.ok(html.includes(`Core 1:1 (${EXPECTED_TOTAL_MATCHES}/${EXPECTED_TOTAL_MATCHES})`));
    assert.ok(html.includes(`0/${EXPECTED_TOTAL_LEAGUES}`));
    assert.ok(html.includes('data-testid="si-analytical-match-list"'));
    assert.ok(html.includes('data-testid="si-rail-density-toggle"'));
    assert.ok(html.includes('Non chargé'));
    assert.ok(html.includes('Non chargées:'));
    assert.ok(html.includes('Volume Dominance'));
    assert.ok(html.includes('Performance Superiority'));
    assert.ok(html.includes('Matchup Support'));
    assert.ok(html.includes('Statistical Scanner'));
    assert.ok(html.includes('Match Investigation'));
    assert.ok(html.includes('Unified Model Diagnostics'));
  });

  await test('SiScannerView peuplé (Premier League chargée) : table sticky, ComparativeHeatmap & DivergingBarChart', () => {
    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const loadedLeagues = {
      'leagues/premierleague.json': { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) }
    };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const allRows = buildScannerRows(joinSummary.rows, loadedLeagues, {});

    const html = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: allRows,
        loadedLeagues,
        leagueErrors: {},
        filters: INITIAL_SCANNER_FILTERS
      })
    );
    assert.ok(html.includes('data-testid="si-scanner-table"'));
    assert.ok(html.includes('si-sticky-col'));
    assert.ok(html.includes('data-testid="si-comparative-heatmap"'));
    assert.ok(html.includes('data-testid="si-diverging-bar"'));
    assert.ok(html.includes('data-testid="si-compact-kpi-strip"'));
    assert.ok(html.includes('data-testid="si-scanner-toolbar-compact-toggle"'));
    assert.ok(html.includes('data-testid="si-scanner-toolbar-mode-pinned"'));
    assert.ok(html.includes('data-testid="si-scanner-toolbar-mode-auto"'));
    assert.ok(html.includes('data-testid="si-scanner-toolbar-mode-free"'));
    assert.ok(html.includes(`Chargées:<strong>${PL_ENTRY.match_count}</strong>`));
    assert.ok(html.includes(`Non chargées:<strong>${EXPECTED_TOTAL_MATCHES - PL_ENTRY.match_count}</strong>`));
  });

  await test('DivergingBarChart : aucun plafonnement silencieux (>0.35 linéaire), couleurs dynamiques & N/D', () => {
    // Spread = 0.40 : (7 - 3) / (7 + 3) = 0.40
    const s40 = resolveDynamicComparativeState({
      homeValue: 7,
      awayValue: 3,
      orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
      colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
    });
    // Spread = 0.80 : (9 - 1) / (9 + 1) = 0.80
    const s80 = resolveDynamicComparativeState({
      homeValue: 9,
      awayValue: 1,
      orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
      colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
    });
    const html40 = renderToStaticMarkup(
      React.createElement(DivergingBarChart, { homeValue: 7, awayValue: 3, comparativeState: s40, width: 128 })
    );
    const html80 = renderToStaticMarkup(
      React.createElement(DivergingBarChart, { homeValue: 9, awayValue: 1, comparativeState: s80, width: 128 })
    );
    const len40 = Number(html40.match(/data-bar-len="([0-9.]+)"/)?.[1]);
    const len80 = Number(html80.match(/data-bar-len="([0-9.]+)"/)?.[1]);
    assert.ok(Number.isFinite(len40) && Number.isFinite(len80));
    assert.ok(len80 > len40 * 1.9, `Plafonnement détecté : len40=${len40}, len80=${len80}`);

    // Dynamic comparative colors on HOME/AWAY numeric values (HOME dominant = better, AWAY dominated = worse)
    assert.ok(html40.includes('data-side="HOME"') && html40.includes('color:var(--si-sup-better)'));
    assert.ok(html40.includes('data-side="AWAY"') && html40.includes('color:var(--si-sup-worse)'));
    // Identity edge ticks preserved
    assert.ok(html40.includes('stroke="var(--si-team-home)"'));
    assert.ok(html40.includes('stroke="var(--si-team-away)"'));

    // Missing value displays N/D
    const htmlMissing = renderToStaticMarkup(
      React.createElement(DivergingBarChart, { homeValue: null, awayValue: 4, comparativeState: null })
    );
    assert.ok(htmlMissing.includes('N/D'));
  });

  await test('ComparativeHeatmap : valeurs colorées dynamiquement, MD-1 ≠ contradiction, THROWS & N/D', () => {
    const synthRow = {
      loadState: 'LOADED',
      md1Alerts: ['SHOTS:HOME'],
      md2Alerts: ['CORNERS'],
      metricsByFamily: {
        SHOTS: {
          available: true,
          homeValue: 14,
          awayValue: 10,
          homeRef: 12,
          awayRef: 11,
          meta: { label: 'Shots', orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER },
          diagnosticAlerts: ['MD1_B1_SATURATION'],
          hasContradiction: false,
          contradictionReasons: []
        },
        SOT: {
          available: false,
          homeValue: null,
          awayValue: 3.2,
          homeRef: 4,
          awayRef: 3,
          meta: { label: 'SOT', orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER },
          diagnosticAlerts: [],
          hasContradiction: false,
          contradictionReasons: []
        },
        CORNERS: {
          available: true,
          homeValue: 6,
          awayValue: 5,
          homeRef: 5,
          awayRef: 5,
          meta: { label: 'Corners', orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER },
          diagnosticAlerts: [],
          hasContradiction: true,
          contradictionReasons: ['MD2_TOTAL_CANCELLATION']
        },
        THROWS: {
          available: true,
          homeValue: 18,
          awayValue: 24,
          homeRef: 20,
          awayRef: 20,
          meta: { label: 'Throws', orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT },
          diagnosticAlerts: [],
          hasContradiction: false,
          contradictionReasons: []
        }
      }
    };

    const htmlVol = renderToStaticMarkup(
      React.createElement(ComparativeHeatmap, {
        row: synthRow,
        colorMode: COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
      })
    );
    // THROWS AWAY dominant in VOLUME_DOMINANCE
    assert.ok(htmlVol.includes('data-family="THROWS" data-winner="AWAY" data-tone="better" data-home-tone="worse" data-away-tone="better"'));
    // Missing SOT shows N/D
    assert.ok(htmlVol.includes('>N/D<'));
    // Numeric values use dynamic superiority vars
    assert.ok(htmlVol.includes('color:var(--si-sup-better)'));
    assert.ok(htmlVol.includes('color:var(--si-sup-worse)'));

    const htmlSupport = renderToStaticMarkup(
      React.createElement(ComparativeHeatmap, {
        row: synthRow,
        colorMode: COMPARATIVE_COLOR_MODES.MATCHUP_SUPPORT
      })
    );
    // MD-1 alone on SHOTS does NOT mark contradiction amber
    assert.ok(htmlSupport.includes('data-family="SHOTS" data-winner="HOME" data-tone="better" data-home-tone="better" data-away-tone="worse" data-has-contradiction="false"'));
    // MD-2 on CORNERS marks contradiction amber
    assert.ok(htmlSupport.includes('data-family="CORNERS" data-winner="HOME" data-tone="warning" data-home-tone="warning" data-away-tone="warning" data-has-contradiction="true"'));

    const htmlPerf = renderToStaticMarkup(
      React.createElement(ComparativeHeatmap, {
        row: synthRow,
        colorMode: COMPARATIVE_COLOR_MODES.PERFORMANCE_SUPERIORITY
      })
    );
    // THROWS neutral in PERFORMANCE_SUPERIORITY
    assert.ok(htmlPerf.includes('data-family="THROWS" data-winner="NONE" data-tone="muted"'));
  });

  await test('Clarté périmètre rail vs Scanner & rail repliable Desktop', () => {
    const htmlView = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'scanner',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    assert.ok(htmlView.includes('data-rail-open="true"'));
    assert.ok(htmlView.includes(`Filtre rail (${EXPECTED_TOTAL_LEAGUES} ligues)`));
    assert.ok(htmlView.includes('Replier le rail gauche'));

    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const loadedLeagues = {
      'leagues/premierleague.json': { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) }
    };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const allRows = buildScannerRows(joinSummary.rows, loadedLeagues, {});
    const htmlDiff = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: allRows,
        loadedLeagues,
        leagueErrors: {},
        railLeaguePath: 'leagues/premierleague.json',
        filters: INITIAL_SCANNER_FILTERS
      })
    );
    assert.ok(htmlDiff.includes('data-testid="si-rail-scope-diff"'));
    assert.ok(htmlDiff.includes('Scanner: Toutes'));
  });

  await test('Espace Match Investigation (0 ligue chargée) : conserve le budget léger & propose la sélection directe', () => {
    const html = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'investigation',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    assert.ok(html.includes('si-space-investigation'));
    assert.ok(html.includes('Aucune ligue n’est préchargée au démarrage'));
    assert.ok(html.includes('Premier League'));
  });

  await test('SiMatchInvestigationView peuplé (J3) : Radar P0, Triade Common/Native, Visualisations, Market, Match DNA & Conditional', () => {
    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, PL_ENTRY.path), 'utf8'));
    const plCore0 = CORE_MATCHES.find(m => m.Match_ID === plDoc.matches[0].match_id);
    const rawSeriesUrl = getSeriesStatsUrl(plCore0) || '';
    const relSeries = rawSeriesUrl.replace(/^\/?data\/titanium_v2\//, '');
    const seriesCandidates = [
      path.join(DATA_ROOT, relSeries),
      path.join(DATA_ROOT, relSeries.replace(/^series\/Run_[^/]+\//, 'series/'))
    ];
    const seriesDoc = JSON.parse(fs.readFileSync(seriesCandidates.find(p => fs.existsSync(p)), 'utf8'));
    const loadedLeagues = {
      'leagues/premierleague.json': { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) }
    };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const coreByMatchId = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));
    const ledgerRow = joinSummary.rows.find(r => r.matchId === plDoc.matches[0].match_id);
    const detailedJoin = joinDetailedSs3gMatchWithCore(plDoc.matches[0], coreByMatchId);

    const htmlCommon = renderToStaticMarkup(
      React.createElement(SiMatchInvestigationView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: ledgerRow,
        selectedDetailedJoin: detailedJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        coreSession: VALID_CORE_SESSION,
        filters: INITIAL_SCANNER_FILTERS,
        radarMode: 'defensive_profile',
        tripleRefMode: TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE,
        initialSeriesState: { matchId: ledgerRow.matchId, status: 'AVAILABLE', doc: seriesDoc, reason: null, url: 'mock' }
      })
    );

    assert.ok(htmlCommon.includes('data-testid="si-primary-radar"'));
    assert.ok(htmlCommon.includes('data-testid="si-radar-focus-toggle"'));
    assert.ok(htmlCommon.includes('data-testid="si-primary-radar-poly-home"'));
    assert.ok(htmlCommon.includes('data-testid="si-primary-radar-poly-away"'));
    assert.ok(htmlCommon.includes('sans transformation'));
    assert.ok(htmlCommon.includes('data-testid="si-dominance-differential"'));
    assert.ok(htmlCommon.includes('data-testid="si-comparative-heatmap"'));
    assert.ok(htmlCommon.includes('data-testid="si-triple-radar-panel" data-ref-mode="COMMON_REFERENCE"'));
    assert.ok(htmlCommon.includes('data-testid="si-triple-ref-audit"'));
    assert.ok(htmlCommon.includes('data-testid="si-grouped-bar"'));
    assert.ok(htmlCommon.includes('data-testid="si-dumbbell-chart"'));
    assert.ok(htmlCommon.includes('data-testid="si-quantile-plot"'));
    assert.ok(htmlCommon.includes('data-testid="si-quantile-guard"'));
    assert.ok(htmlCommon.includes('data-testid="si-time-series-chart"'));
    assert.ok(htmlCommon.includes('data-testid="si-market-comparison"'));
    assert.ok(htmlCommon.includes('si-badge-published'));
    assert.ok(htmlCommon.includes('si-badge-contradiction'));
    assert.ok(htmlCommon.includes('goals_l3_auc_regulator_applicable=false'));
    assert.ok(htmlCommon.includes('data-testid="si-match-dna"'));
    assert.ok(htmlCommon.includes('data-testid="si-dna-l1-matrix"'));
    assert.ok(htmlCommon.includes('Δ (H−A)'));
    assert.ok(htmlCommon.includes('pp'));
    assert.ok(!htmlCommon.includes('w-10 h-1.5'), 'Aucune micro-barre ambiguë ne doit subsister dans L1');
    assert.ok(htmlCommon.includes('data-testid="si-dna-l2-matrix"'));
    assert.ok(htmlCommon.includes('data-testid="si-dna-l3-matrix"'));
    assert.ok(htmlCommon.includes('L4 — Resultant Match Structure'));
    assert.ok(htmlCommon.includes('data-testid="si-conditional-expressions"'));
    assert.ok(htmlCommon.includes('λ B1 ='));
    assert.ok(htmlCommon.includes('Atteinte λ / Dépassement strict'));
    assert.ok(htmlCommon.includes('Natif B1'));
    assert.ok(htmlCommon.includes('data-prob-source="NATIVE_PUBLISHED_TEAM_B1"'));
    assert.ok(htmlCommon.includes('si-badge-native'));
    // Aucun badge SH:/SO:/CO:/TH: dans le rail analytique
    assert.ok(!htmlCommon.includes('SH:H') && !htmlCommon.includes('TH:H'));

    // Vérification précision adaptative L1 sur les 3 collisions réelles d'arrondi
    const p1 = formatAdaptiveMetricPair(11.65, 11.7, 1, 4);
    assert.equal(p1.hText, '11.65');
    assert.equal(p1.aText, '11.70');
    const p2 = formatAdaptiveMetricPair(51.285714285714285, 51.25, 1, 4);
    assert.equal(p2.hText, '51.29');
    assert.equal(p2.aText, '51.25');
    const p3 = formatAdaptiveMetricPair(1.5413, 1.5385, 2, 4);
    assert.equal(p3.hText, '1.541');
    assert.equal(p3.aText, '1.538');

    const htmlNative = renderToStaticMarkup(
      React.createElement(SiMatchInvestigationView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: ledgerRow,
        selectedDetailedJoin: detailedJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        coreSession: VALID_CORE_SESSION,
        filters: { ...INITIAL_SCANNER_FILTERS, family: 'CORNERS' },
        radarMode: 'statistical_strength',
        tripleRefMode: TRIPLE_RADAR_REF_MODES.NATIVE_REFERENCE,
        initialSeriesState: { matchId: ledgerRow.matchId, status: 'AVAILABLE', doc: seriesDoc, reason: null, url: 'mock' }
      })
    );
    assert.ok(htmlNative.includes('data-ref-mode="NATIVE_REFERENCE"'));
    assert.ok(htmlNative.includes('league_mean_anchor'));
    assert.ok(htmlNative.includes('Dérivé non publié'));
    assert.ok(htmlNative.includes('data-prob-source="ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED"'));
  });

  await test('Rail analytique peuplé : zéro badge marché SH/SO/CO/TH et libellés contextuels complets (non abrégés)', () => {
    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const htmlView = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'scanner',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    const listMatch = htmlView.match(/data-testid="si-analytical-match-list"[\s\S]*?<\/aside>/);
    assert.ok(listMatch);
    const railHtml = listMatch[0];
    assert.ok(!railHtml.includes('SH:') && !railHtml.includes('SO:') && !railHtml.includes('CO:') && !railHtml.includes('TH:'));
    assert.ok(!railHtml.includes('H:LCK') && !railHtml.includes('H:CLD') && !railHtml.includes('H:UND'));
    assert.ok(plDoc.matches.length === 10);
  });

  await test('ComparativeRadarChart avec axe manquant : aucun polygone artificiel, aucun point à zéro & N/D explicite', () => {
    const partialAxes = [
      {
        id: 'a1', family: 'SHOTS', label: 'Shots', shortLabel: 'SH', unit: 'shots/match',
        homeValue: 16, awayValue: 11, homeRef: 14, awayRef: 13, homePlot: 16 / 14, awayPlot: 11 / 13,
        comparativeState: { status: 'COMPARED', winner: 'HOME', homeTone: 'better', awayTone: 'worse', dominantTone: 'better', delta: 5, note: 'OK' }
      },
      {
        id: 'a2', family: 'SOT', label: 'SOT', shortLabel: 'SOT', unit: 'sot/match',
        homeValue: null, awayValue: 4.5, homeRef: 4.5, awayRef: 4.5, homePlot: null, awayPlot: 1.0,
        comparativeState: { status: 'UNAVAILABLE', winner: null, homeTone: 'muted', awayTone: 'muted', dominantTone: 'muted', delta: null, note: 'Manquant' }
      },
      {
        id: 'a3', family: 'CORNERS', label: 'Corners', shortLabel: 'COR', unit: 'corners/match',
        homeValue: 6, awayValue: 5, homeRef: 5, awayRef: 5, homePlot: 1.2, awayPlot: 1.0,
        comparativeState: { status: 'COMPARED', winner: 'HOME', homeTone: 'better', awayTone: 'worse', dominantTone: 'better', delta: 1, note: 'OK' }
      },
      {
        id: 'a4', family: 'THROWS', label: 'Throws', shortLabel: 'THR', unit: 'throws/match',
        homeValue: 20, awayValue: 20, homeRef: 20, awayRef: 20, homePlot: 1.0, awayPlot: 1.0,
        comparativeState: { status: 'EQUAL', winner: null, homeTone: 'equal', awayTone: 'equal', dominantTone: 'equal', delta: 0, note: 'Égalité' }
      }
    ];

    const htmlPartial = renderToStaticMarkup(
      React.createElement(ComparativeRadarChart, {
        axes: partialAxes,
        maxPlotValue: 1.5,
        testId: 'si-radar-partial'
      })
    );
    // HOME a un axe manquant -> PAS de polygone fermé, segments partiels ouverts uniquement !
    assert.ok(!htmlPartial.includes('data-testid="si-radar-partial-poly-home"'), 'HOME ne doit pas tracer un polygone fermé avec un axe manquant');
    assert.ok(htmlPartial.includes('data-testid="si-radar-partial-partial-home"'));
    // AWAY est complet -> polygone fermé conservé !
    assert.ok(htmlPartial.includes('data-testid="si-radar-partial-poly-away"'));
    // N/D explicite affiché
    assert.ok(htmlPartial.includes('N/D'));
  });

  await test('Espace Unified Model Diagnostics (0 ligue chargée) : isolation Goals L4 / L3 AUC & budget léger', () => {
    const html = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'diagnostics',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    assert.ok(html.includes('si-space-diagnostics'));
    assert.ok(html.includes('goals_l3_auc_regulator_applicable=false'));
    assert.ok(html.includes('Aucune ligue n’est préchargée au démarrage'));
    assert.ok(html.includes('J4'));
  });

  await test('SiModelDiagnosticsView peuplé (J4) : 5 perspectives (Overview, Compression MD-1/MD-3..7, Total/MD-2, Probabilities, Native/Gate)', async () => {
    const { buildMd2Reconciliation } = await vite.ssrLoadModule(
      '/src/utils/statisticalIntelligenceDiagnostics.js'
    );
    const allDocsList = REAL_INDEX.leagues.map(l => ({
      path: l.path,
      doc: JSON.parse(fs.readFileSync(path.join(DATASET_DIR, l.path), 'utf8'))
    }));
    const allMatchesList = allDocsList.flatMap(x => x.doc.matches || []);
    const plDoc = allDocsList.find(x => x.path === PL_ENTRY.path).doc;
    const loadedLeagues = Object.fromEntries(
      allDocsList.map(x => [x.path, { doc: x.doc, byMatchId: indexSs3gLeagueMatches(x.doc) }])
    );
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const coreByMatchId = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));

    const plMatch =
      allMatchesList.find(m => buildMd2Reconciliation(m, 'SHOTS')?.effectiveProducer === 'FE001_PUBLISHED') ||
      plDoc.matches[0];
    const plRow = joinSummary.rows.find(r => r.matchId === plMatch.match_id);
    const plJoin = joinDetailedSs3gMatchWithCore(plMatch, coreByMatchId);

    const feyMatch =
      allMatchesList.find(
        m =>
          buildMd2Reconciliation(m, 'SHOTS')?.effectiveProducer === 'V9_FALLBACK' &&
          buildMd2Reconciliation(m, 'SHOTS')?.probabilityCorrection?.shotsShrinkAppliedOnV9B1 === true
      ) ||
      allMatchesList.find(m => buildMd2Reconciliation(m, 'SHOTS')?.effectiveProducer === 'V9_FALLBACK') ||
      allMatchesList[1];
    const feyRow = joinSummary.rows.find(r => r.matchId === feyMatch.match_id);
    const feyJoin = joinDetailedSs3gMatchWithCore(feyMatch, coreByMatchId);

    // 1. Overview
    const htmlOverview = renderToStaticMarkup(
      React.createElement(SiModelDiagnosticsView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow,
        selectedDetailedJoin: plJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        filters: INITIAL_SCANNER_FILTERS,
        initialPerspective: 'overview'
      })
    );
    assert.ok(htmlOverview.includes('data-testid="si-diag-overview"'));
    assert.ok(htmlOverview.includes('data-testid="si-diag-overview-matrix"'));
    assert.ok(htmlOverview.includes('data-testid="si-overview-bullet"'));
    assert.ok(htmlOverview.includes('goals_l3_auc_regulator_applicable=false'));

    // 2. Compression (MD-1 + Z-Transform + Dumbbell + Bullet + MD-3..7)
    const htmlComp = renderToStaticMarkup(
      React.createElement(SiModelDiagnosticsView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow,
        selectedDetailedJoin: plJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        filters: { ...INITIAL_SCANNER_FILTERS, family: 'SHOTS' },
        initialPerspective: 'compression'
      })
    );
    assert.ok(htmlComp.includes('data-testid="si-diag-compression"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-waterfall-home"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-waterfall-away"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-waterfall-home-anchor-line"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-waterfall-home-anchor-legend"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-waterfall-home-anchor-delta"'));
    assert.ok(htmlComp.includes('Ancre ligue Team B1'));
    assert.ok(htmlComp.includes('Référence statistique (non une alerte)'));
    assert.ok(htmlComp.includes('var(--si-ref-anchor)'));
    assert.ok(htmlComp.includes('stroke-dasharray="6 4"'));
    assert.ok(htmlComp.includes('paint-order:stroke'));
    // Vérifier la synchronisation exacte des échelles verticales MD-1 HOME / AWAY
    const homeYMax = htmlComp.match(/data-testid="si-md1-waterfall-home"[^>]*data-y-max="([^"]+)"/)?.[1];
    const awayYMax = htmlComp.match(/data-testid="si-md1-waterfall-away"[^>]*data-y-max="([^"]+)"/)?.[1];
    assert.ok(homeYMax && awayYMax && homeYMax === awayYMax, `Échelles H/A non synchronisées: ${homeYMax} vs ${awayYMax}`);
    assert.ok(htmlComp.includes('data-testid="si-z-transform-track"'));
    assert.ok(htmlComp.includes('grandeur sans dimension'));
    assert.ok(!htmlComp.includes('±2.0σ'), 'Un Z-score est sans dimension et ne doit pas porter le suffixe σ');
    assert.ok(htmlComp.includes('Écart-type brut / floor (shots/match)'));
    assert.ok(htmlComp.includes('data-testid="si-md1-dumbbell"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-bullet"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-highlights"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-audit-table"'));
    assert.ok(htmlComp.includes('data-testid="si-md1-technical-details"'));
    assert.ok(htmlComp.includes('data-testid="si-md3-md7-grid"'));
    assert.ok(htmlComp.includes('data-testid="si-md3-matrix"'));
    assert.ok(htmlComp.includes('data-testid="si-md3-dumbbell"'));
    assert.ok(htmlComp.includes('data-testid="si-md4-matrix"'));
    assert.ok(htmlComp.includes('data-testid="si-md5-proportions-matrix"'));
    assert.ok(htmlComp.includes('data-testid="si-md5-volumes-matrix"'));
    assert.ok(htmlComp.includes('data-testid="si-md6-matrix"'));
    assert.ok(htmlComp.includes('data-testid="si-md7-dumbbell"'));
    assert.ok(htmlComp.includes('data-testid="si-md7-schedule-matrix"'));
    assert.ok(htmlComp.includes('Horizons &amp; lieux distincts'));

    // 3. Total & H2H (V9_FALLBACK + SHOTS shrink sur Feyenoord + THROWS H2H Non produit)
    const htmlTotalFey = renderToStaticMarkup(
      React.createElement(SiModelDiagnosticsView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: feyRow,
        selectedDetailedJoin: feyJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        filters: { ...INITIAL_SCANNER_FILTERS, family: 'SHOTS' },
        initialPerspective: 'total_h2h'
      })
    );
    assert.ok(htmlTotalFey.includes('data-testid="si-md2-waterfall"'));
    assert.ok(htmlTotalFey.includes('data-testid="si-md2-waterfall-anchor-line"'));
    assert.ok(htmlTotalFey.includes('data-testid="si-md2-waterfall-anchor-legend"'));
    assert.ok(htmlTotalFey.includes('Référence Total publiée'));
    assert.ok(htmlTotalFey.includes('data-testid="si-md2-cancellation-card"'));
    assert.ok(htmlTotalFey.includes('data-testid="si-shots-prob-correction"'));
    assert.ok(htmlTotalFey.includes('Shrink appliqué sur V9 B1'));

    const htmlTotalThrows = renderToStaticMarkup(
      React.createElement(SiModelDiagnosticsView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow,
        selectedDetailedJoin: plJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        filters: { ...INITIAL_SCANNER_FILTERS, family: 'THROWS' },
        initialPerspective: 'total_h2h'
      })
    );
    assert.ok(htmlTotalThrows.includes('NOT_PRODUCED'));
    assert.ok(htmlTotalThrows.includes('Non produit'));

    // 4. Probabilities (discrete lines + guard)
    const htmlProb = renderToStaticMarkup(
      React.createElement(SiModelDiagnosticsView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow,
        selectedDetailedJoin: plJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        filters: { ...INITIAL_SCANNER_FILTERS, family: 'CORNERS' },
        initialPerspective: 'probabilities'
      })
    );
    assert.ok(htmlProb.includes('data-testid="si-probability-curve-chart"'));
    assert.ok(htmlProb.includes('data-testid="si-prob-lines-table"'));
    assert.ok(htmlProb.includes('data-testid="si-probability-guard"'));

    // 5. Native Mechanisms & Signal Gate Audit (human-readable labels + [0,1] rank bar + source codes in tooltips/data-*)
    const htmlNative = renderToStaticMarkup(
      React.createElement(SiModelDiagnosticsView, {
        index: REAL_INDEX,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow,
        selectedDetailedJoin: plJoin,
        visibleLedgerRows: joinSummary.rows,
        loadedLeagues,
        filters: INITIAL_SCANNER_FILTERS,
        initialPerspective: 'native_mechanisms'
      })
    );
    assert.ok(htmlNative.includes('data-testid="si-native-scope-matrix"'));
    assert.ok(htmlNative.includes('data-testid="si-native-mechanisms-table"'));
    assert.ok(htmlNative.includes('data-testid="si-signal-gate-table"'));
    assert.ok(htmlNative.includes('data-testid="si-empirical-rank-bar"'));
    assert.ok(htmlNative.includes('Ouverture du match'));
    assert.ok(htmlNative.includes('Mécanismes tactiques &amp; L5 complémentaires'));
    assert.ok(htmlNative.includes('Hypothèse non validée'));
    assert.ok(htmlNative.includes('data-mechanism-id="match_openness"'));
    assert.ok(htmlNative.includes('non une probabilité prédictive'));
    assert.ok(htmlNative.includes('Non applicable'));
    assert.ok(htmlNative.includes('Non produit'));
    // Vérifier qu'aucun identifiant technique brut de rôle V9 ne s'affiche en texte visible hors attributs
    const visibleNativeText = htmlNative.replace(/<[^>]+>/g, ' ');
    assert.ok(!visibleNativeText.includes('ACTIVE_GOALS_L4_ONLY'));
    assert.ok(!visibleNativeText.includes('MIXED_H2H_ACTIVE_ALPHA_AND_UNUSED_LATENT_FEATURES'));
    assert.ok(!visibleNativeText.includes('L0_ORDINARY'));
    assert.ok(!visibleNativeText.includes('WITHIN_CENTRAL_QUARTILE_BAND'));
  });

  await test('Stabilité stricte des Hooks React (Rules of Hooks) lors des transitions vide → chargement → ligue A → ligue B → indisponible', () => {
    const Internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
    function traceHooks(Component, props) {
      const prev = Internals.ReactCurrentDispatcher.current;
      const hooks = [];
      Internals.ReactCurrentDispatcher.current = {
        useState(init) { hooks.push('useState'); return [typeof init === 'function' ? init() : init, () => {}]; },
        useMemo(cb) { hooks.push('useMemo'); return cb(); },
        useEffect() { hooks.push('useEffect'); },
        useCallback(cb) { hooks.push('useCallback'); return cb; },
        useRef(init) { hooks.push('useRef'); return { current: init }; },
        useContext() { hooks.push('useContext'); return undefined; },
        useReducer(r, i) { hooks.push('useReducer'); return [i, () => {}]; },
        useLayoutEffect() { hooks.push('useLayoutEffect'); }
      };
      try {
        Component(props);
        return hooks;
      } finally {
        Internals.ReactCurrentDispatcher.current = prev;
      }
    }

    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, PL_ENTRY.path), 'utf8'));
    const erDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, ALT_ENTRY.path), 'utf8'));
    const loadedPl = { [PL_ENTRY.path]: { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) } };
    const loadedBoth = {
      ...loadedPl,
      [ALT_ENTRY.path]: { doc: erDoc, byMatchId: indexSs3gLeagueMatches(erDoc) }
    };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const coreByMatchId = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));

    const plMatch = plDoc.matches[0];
    const plRow = joinSummary.rows.find(r => r.matchId === plMatch.match_id);
    const plJoin = joinDetailedSs3gMatchWithCore(plMatch, coreByMatchId);
    const erMatch = erDoc.matches[0];
    const erRow = joinSummary.rows.find(r => r.matchId === erMatch.match_id);
    const erJoin = joinDetailedSs3gMatchWithCore(erMatch, coreByMatchId);

    // 1. SiModelDiagnosticsView : 0 ligue -> chargement -> ligue A -> ligue B -> retour vide
    const diagSeq = [
      traceHooks(SiModelDiagnosticsView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: null, selectedDetailedJoin: null, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: {}, loadingLeaguePath: '', filters: INITIAL_SCANNER_FILTERS
      }),
      traceHooks(SiModelDiagnosticsView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow, selectedDetailedJoin: null, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: {}, loadingLeaguePath: 'leagues/premierleague.json', filters: INITIAL_SCANNER_FILTERS
      }),
      traceHooks(SiModelDiagnosticsView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: loadedPl, loadingLeaguePath: '', filters: INITIAL_SCANNER_FILTERS
      }),
      traceHooks(SiModelDiagnosticsView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: erRow, selectedDetailedJoin: erJoin, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: loadedBoth, loadingLeaguePath: '', filters: { ...INITIAL_SCANNER_FILTERS, family: 'CORNERS' }
      }),
      traceHooks(SiModelDiagnosticsView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: erRow, selectedDetailedJoin: null, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: loadedPl, loadingLeaguePath: '', filters: INITIAL_SCANNER_FILTERS
      })
    ];
    for (let i = 1; i < diagSeq.length; i++) {
      assert.deepEqual(
        diagSeq[i],
        diagSeq[0],
        `SiModelDiagnosticsView violation Rules of Hooks à la transition #${i} (${diagSeq[0].length} -> ${diagSeq[i].length})`
      );
    }

    // 2. SiMatchInvestigationView : 0 ligue -> chargement -> ligue A -> ligue B -> retour vide
    const invSeq = [
      traceHooks(SiMatchInvestigationView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: null, selectedDetailedJoin: null, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: {}, loadingLeaguePath: '', filters: INITIAL_SCANNER_FILTERS,
        radarMode: 'statistical_strength', tripleRefMode: TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE
      }),
      traceHooks(SiMatchInvestigationView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow, selectedDetailedJoin: null, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: {}, loadingLeaguePath: 'leagues/premierleague.json', filters: INITIAL_SCANNER_FILTERS,
        radarMode: 'statistical_strength', tripleRefMode: TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE
      }),
      traceHooks(SiMatchInvestigationView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: loadedPl, loadingLeaguePath: '', filters: INITIAL_SCANNER_FILTERS,
        radarMode: 'defensive_profile', tripleRefMode: TRIPLE_RADAR_REF_MODES.NATIVE_REFERENCE
      }),
      traceHooks(SiMatchInvestigationView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: erRow, selectedDetailedJoin: erJoin, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: loadedBoth, loadingLeaguePath: '', filters: INITIAL_SCANNER_FILTERS,
        radarMode: 'statistical_strength', tripleRefMode: TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE
      })
    ];
    for (let i = 1; i < invSeq.length; i++) {
      assert.deepEqual(invSeq[i], invSeq[0], `SiMatchInvestigationView violation Rules of Hooks à la transition #${i}`);
    }

    // 3. StatisticalIntelligenceView : loadingCore -> erreur validation -> normal
    const viewSeq = [
      traceHooks(StatisticalIntelligenceView, {
        index: REAL_INDEX, coreSession: { ...VALID_CORE_SESSION, loading: true },
        coreMatches: CORE_MATCHES, initialBootstrap: REAL_BOOTSTRAP
      }),
      traceHooks(StatisticalIntelligenceView, {
        index: REAL_INDEX, coreSession: { ...VALID_CORE_SESSION, sourceMatrixSha256: '0'.repeat(64) },
        coreMatches: CORE_MATCHES, initialBootstrap: REAL_BOOTSTRAP
      }),
      traceHooks(StatisticalIntelligenceView, {
        index: REAL_INDEX, coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES, initialTab: 'diagnostics', initialBootstrap: REAL_BOOTSTRAP
      })
    ];
    for (let i = 1; i < viewSeq.length; i++) {
      assert.deepEqual(viewSeq[i], viewSeq[0], `StatisticalIntelligenceView violation Rules of Hooks à la transition #${i}`);
    }

    // 4. SiScannerView : 0 ligue -> erreur -> ligue A chargée
    const scannerEmpty = traceHooks(SiScannerView, {
      index: REAL_INDEX, runReport: REAL_RUN_REPORT, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
      allScannerRows: buildScannerRows(joinSummary.rows, {}, {}, INITIAL_SCANNER_FILTERS.metricKind),
      loadedLeagues: {}, leagueErrors: {}, filters: INITIAL_SCANNER_FILTERS
    });
    const scannerErr = traceHooks(SiScannerView, {
      index: REAL_INDEX, runReport: REAL_RUN_REPORT, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
      allScannerRows: buildScannerRows(joinSummary.rows, {}, { 'leagues/premierleague.json': 'HTTP 404' }, INITIAL_SCANNER_FILTERS.metricKind),
      loadedLeagues: {}, leagueErrors: { 'leagues/premierleague.json': 'HTTP 404' }, filters: INITIAL_SCANNER_FILTERS
    });
    const scannerLoaded = traceHooks(SiScannerView, {
      index: REAL_INDEX, runReport: REAL_RUN_REPORT, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
      allScannerRows: buildScannerRows(joinSummary.rows, loadedPl, {}, INITIAL_SCANNER_FILTERS.metricKind),
      loadedLeagues: loadedPl, leagueErrors: {}, filters: INITIAL_SCANNER_FILTERS
    });
    assert.deepEqual(scannerErr, scannerEmpty, 'SiScannerView violation Rules of Hooks sur erreur');
    assert.deepEqual(scannerLoaded, scannerEmpty, 'SiScannerView violation Rules of Hooks sur chargement');
  });

  await test('WaterfallChart : ancre au-dessus / proche / en dessous des barres sans écrêtage ni chevauchement', async () => {
    const { WaterfallChart } = await vite.ssrLoadModule('/src/components/statisticalIntelligence/charts/WaterfallChart.jsx');
    const steps = [
      { id: 's1', label: 'Brut', shortLabel: 'Brut', value: 10.0, kind: 'SOURCE' },
      { id: 's2', label: 'Publié', shortLabel: 'λ B1', value: 12.0, kind: 'PUBLISHED' }
    ];
    // Cas 1 : ancre très au-dessus des barres -> doit être incluse dans le domaine Y
    const htmlAbove = renderToStaticMarkup(
      React.createElement(WaterfallChart, {
        steps,
        unit: 'shots/m',
        referenceAnchor: 20.0,
        referenceLabel: 'Ancre ligue Team B1',
        comparisonValue: 12.0,
        comparisonLabel: 'λ B1',
        testId: 'wf-above'
      })
    );
    const yMaxAbove = parseFloat(htmlAbove.match(/data-y-max="([^"]+)"/)?.[1] || '0');
    assert.ok(yMaxAbove >= 20.0 * 1.15, `Ancre 20.0 écrêtée (yMax=${yMaxAbove})`);
    assert.ok(htmlAbove.includes('Réf. 20.00'));
    assert.ok(htmlAbove.includes('-8.00'));

    // Cas 2 : ancre très proche d'une barre -> halo paint-order:stroke & badge dans la gouttière droite
    const htmlNear = renderToStaticMarkup(
      React.createElement(WaterfallChart, {
        steps,
        unit: 'shots/m',
        referenceAnchor: 12.05,
        referenceLabel: 'Ancre ligue Team B1',
        comparisonValue: 12.0,
        comparisonLabel: 'λ B1',
        testId: 'wf-near'
      })
    );
    assert.ok(htmlNear.includes('wf-near-anchor-line'));
    assert.ok(htmlNear.includes('Réf. 12.05'));
    assert.ok(htmlNear.includes('paint-order:stroke'));

    // Cas 3 : ancre très basse (en dessous de toutes les barres) -> badge présent et non écrêté
    const htmlBelow = renderToStaticMarkup(
      React.createElement(WaterfallChart, {
        steps,
        unit: 'shots/m',
        referenceAnchor: 0.4,
        referenceLabel: 'Référence Total publiée',
        comparisonValue: 12.0,
        comparisonLabel: 'Total publié',
        testId: 'wf-below'
      })
    );
    assert.ok(htmlBelow.includes('Réf. 0.40'));
    assert.ok(htmlBelow.includes('+11.60'));
  });

  await test('SiEvidenceMechanismsView (J5) : rendu complet des 8 perspectives, ScatterPlot & EvidenceConvergenceHeatmap', async () => {
    const { SiEvidenceMechanismsView } = await vite.ssrLoadModule(
      '/src/components/statisticalIntelligence/SiEvidenceMechanismsView.jsx'
    );
    const { ScatterPlot } = await vite.ssrLoadModule(
      '/src/components/statisticalIntelligence/charts/ScatterPlot.jsx'
    );
    const { EVIDENCE_PERSPECTIVES, buildCrossMatchScatterDataset } = await vite.ssrLoadModule(
      '/src/utils/statisticalIntelligenceEvidence.js'
    );
    const { loadSeriesV9DiagnosticForMatch } = await vite.ssrLoadModule(
      '/src/utils/seriesV9DiagnosticLoader.js'
    );

    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const loadedPl = { 'leagues/premierleague.json': { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) } };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const coreByMatchId = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));
    const plMatch = plDoc.matches[0];
    const plRow = joinSummary.rows.find(r => r.matchId === plMatch.match_id);
    const plJoin = joinDetailedSs3gMatchWithCore(plMatch, coreByMatchId);

    // Load real Series↔V9 diagnostic for this match to test populated Series vs V9 curve & table
    const seriesV9Dir = path.join(DATA_ROOT, 'series_v9_diagnostic');
    const mockFetch = async url => {
      const rel = url.replace(/^\/data\/titanium_v2\/series_v9_diagnostic\/?/, '');
      const fullPath = path.join(seriesV9Dir, rel);
      if (!fs.existsSync(fullPath)) return { ok: false, status: 404, headers: new Headers() };
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => JSON.parse(fs.readFileSync(fullPath, 'utf8'))
      };
    };
    const realSeriesRes = await loadSeriesV9DiagnosticForMatch(plJoin.coreMatch, {
      sessionId: REAL_INDEX.run_id,
      runId: plJoin.coreMatch.run_id,
      fetchFn: mockFetch
    });
    const initialSeriesV9State = { matchId: plRow.matchId, ...realSeriesRes };

    for (const persp of EVIDENCE_PERSPECTIVES) {
      const html = renderToStaticMarkup(
        React.createElement(SiEvidenceMechanismsView, {
          selectedLedgerRow: plRow,
          selectedDetailedJoin: plJoin,
          loadedLeagues: loadedPl,
          coreSession: VALID_CORE_SESSION,
          index: REAL_INDEX,
          focusedFamily: 'ALL',
          activePerspective: persp.id,
          initialSeriesV9State
        })
      );
      assert.ok(html.includes('data-testid="si-evidence-mechanisms-view"'), `Wrapper manquant pour ${persp.id}`);
      assert.ok(html.includes(`data-perspective="${persp.id}"`), `Perspective ${persp.id} non active`);
    }

    // Specific assertions on key J5 surfaces
    const htmlMech = renderToStaticMarkup(
      React.createElement(SiEvidenceMechanismsView, {
        selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, loadedLeagues: loadedPl,
        coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'mechanisms'
      })
    );
    assert.ok(htmlMech.includes('data-testid="si-multipliers-matrix-table"'));
    assert.ok(htmlMech.includes('data-testid="si-diverging-multipliers-chart"'));
    assert.ok(htmlMech.includes('data-testid="si-14-mechanisms-inventory"'));
    assert.ok(htmlMech.includes('HOME seul.'));
    assert.ok(htmlMech.includes('Free Kicks ≡ Set Piece Mismatch'));

    const htmlSeries = renderToStaticMarkup(
      React.createElement(SiEvidenceMechanismsView, {
        selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, loadedLeagues: loadedPl,
        coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'series_v9',
        initialSeriesV9State
      })
    );
    assert.ok(htmlSeries.includes('data-testid="si-series-v9-curve"'));
    assert.ok(htmlSeries.includes('data-testid="si-series-v9-table"'));
    assert.ok(!htmlSeries.includes('PIT_UNVERIFIED'));

    // WEB-022 assertions — 3. Interactions (14 confrontations, 4 blocks, collapsed dependencies, clean governance)
    const htmlInter = renderToStaticMarkup(
      React.createElement(SiEvidenceMechanismsView, {
        selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, loadedLeagues: loadedPl,
        coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'interactions'
      })
    );
    assert.ok(htmlInter.includes('data-testid="si-inter-block-control_pressing"'));
    assert.ok(htmlInter.includes('data-testid="si-inter-block-efficiency_coupling"'));
    assert.ok(htmlInter.includes('data-testid="si-inter-block-defense_openness"'));
    assert.ok(htmlInter.includes('data-testid="si-inter-block-context_schedule"'));
    assert.ok(htmlInter.includes('data-interaction-card="justice_and_momentum"'));
    assert.ok(htmlInter.includes('data-interaction-card="additional_tactical_and_l5_mechanisms"'));
    assert.ok(htmlInter.includes('data-testid="si-inter-per-feature"'));
    assert.ok(htmlInter.includes('data-testid="si-inter-dependencies-disclosure"'));
    assert.ok(!htmlInter.includes('decision_effect=NONE'));
    assert.ok(!htmlInter.includes('ANALYTICAL_SHADOW'));

    // WEB-022 assertions — 8. Super Signals across real league matches covering M1–M7 archetypes
    const { SiSuperSignalsPanel } = await vite.ssrLoadModule(
      '/src/components/statisticalIntelligence/SiSuperSignalsPanel.jsx'
    );
    const { buildSuperSignalInspector } = await vite.ssrLoadModule(
      '/src/utils/statisticalIntelligenceEvidence.js'
    );
    const allLeagueEntries = (REAL_INDEX.leagues || []).filter(l => fs.existsSync(path.join(DATASET_DIR, l.path)));
    let sawM1 = false, sawM2 = false, sawM3 = false, sawM4 = false, sawM5 = false, sawM6 = false, sawM7Sterile = false, sawM7O15 = false;
    for (const lEntry of allLeagueEntries) {
      const lDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, lEntry.path), 'utf8'));
      for (const m of (lDoc.matches || [])) {
        const insp = buildSuperSignalInspector(m);
        const htmlSig = renderToStaticMarkup(
          React.createElement(SiSuperSignalsPanel, { signalInspector: insp, homeTeamName: 'HOME', awayTeamName: 'AWAY' })
        );
        assert.ok(!htmlSig.includes('decision_effect=NONE'), 'decision_effect=NONE interdit dans Super Signals');
        assert.ok(htmlSig.includes('data-testid="si-signals-summary"'));
        assert.ok(htmlSig.includes('data-testid="si-signals-scope-matrix"'));
        assert.ok(htmlSig.includes('data-testid="si-signals-parity-disclosure"'));
        if (htmlSig.includes('data-testid="si-sig-body-m1"')) sawM1 = true;
        if (htmlSig.includes('data-testid="si-sig-body-m2"')) {
          sawM2 = true;
          assert.ok(htmlSig.includes('si-sig-md3-decomposition'), 'MD-3 decomposition doit être restituée sur M2');
        }
        if (htmlSig.includes('data-testid="si-sig-body-m3"')) sawM3 = true;
        if (htmlSig.includes('data-testid="si-sig-body-m4"')) sawM4 = true;
        if (htmlSig.includes('data-testid="si-sig-body-m5"')) sawM5 = true;
        if (htmlSig.includes('data-testid="si-sig-body-m6-dominance"') || htmlSig.includes('data-testid="si-sig-body-m6-closed"') || htmlSig.includes('data-testid="si-sig-body-m6-bilateral"')) {
          sawM6 = true;
          assert.ok(!htmlSig.includes('-1.82×'), 'openness_z_score ne doit jamais être affiché avec ×');
        }
        if (htmlSig.includes('data-testid="si-sig-body-m7-sterile"')) {
          sawM7Sterile = true;
          assert.ok(!htmlSig.includes('1.55×'), 'openness_z_score de Sterile ne doit jamais être affiché avec ×');
          assert.ok(htmlSig.includes(' z)'), 'openness_z_score doit être affiché en z');
        }
        if (htmlSig.includes('data-testid="si-sig-body-m7-o15"')) {
          sawM7O15 = true;
          assert.ok(htmlSig.includes('%'), 'Probabilité native O1.5 doit être affichée en %');
        }
      }
    }
    assert.ok(sawM1 && sawM2 && sawM3 && sawM4 && sawM5 && sawM6 && sawM7Sterile && sawM7O15, `Tous les archétypes M1–M7 doivent être couverts (M1=${sawM1}, M2=${sawM2}, M3=${sawM3}, M4=${sawM4}, M5=${sawM5}, M6=${sawM6}, Sterile=${sawM7Sterile}, O15=${sawM7O15})`);

    // Synthetic SSR edge-case test: L3 active, INSUFFICIENT_EVIDENCE, absent scope (!= L0), missing operands & unknown signal fallback
    const synthMatch = structuredClone(plMatch);
    delete synthMatch.statistical_model_diagnostic.signal_gate_audit.families.THROWS.AWAY;
    synthMatch.statistical_model_diagnostic.signal_gate_audit.families.THROWS.HOME.graduation_level = 'INSUFFICIENT_EVIDENCE';
    synthMatch.super_signals_enriched.push({
      identity: { signal_id: 'SS3G_FUTURE_UNKNOWN_TEST', signal_origin: 'STATISTICAL_CANDIDATE', active: true, activation_state: 'CANDIDATE_WATCH_UNCALIBRATED' },
      orientation: { scope: 'GLOBAL', trigger_side: 'BILATERAL' },
      graduation_level: 'L3_QUALIFIED_SUPER_SIGNAL',
      mechanism_tag: 'CUSTOM_FUTURE_TAG',
      intensity: { absolute_level: null, relative_level_vs_reference: null, empirical_rarity_rank: null, estimator_disagreement_vs_b1: null },
      structural_mechanisms: { sample_val: 1.234 },
      statistical_expressions: []
    });
    const synthInsp = buildSuperSignalInspector(synthMatch);
    const htmlSynth = renderToStaticMarkup(
      React.createElement(SiSuperSignalsPanel, { signalInspector: synthInsp, homeTeamName: 'HOME', awayTeamName: 'AWAY' })
    );
    assert.ok(htmlSynth.includes('data-testid="si-sig-body-fallback"'), 'Repli M_FALLBACK_UNKNOWN attendu pour signal inconnu');
    assert.ok(htmlSynth.includes('data-testid="si-dynamic-l3-count">1<') || htmlSynth.includes('data-testid="si-dynamic-l3-count"><span class="si-sig-stat-val">1</span>'), 'Compteur L3 dynamique doit afficher 1');
    assert.ok(htmlSynth.includes('data-graduation="INSUFFICIENT_EVIDENCE"'), 'INSUFFICIENT_EVIDENCE attendu dans la matrice 12 scopes');
    assert.ok(htmlSynth.includes('si-sig-scope-cell is-unavailable'), 'Scope absent doit être rendu Indisponible (jamais L0)');

    // Attribution regression guard: when scope === trigger_side with dominant_team !== target_team,
    // card MUST show dominant_team under scope and target_team as Cible (never swap them!).
    const scotDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/scottishpremiership.json'), 'utf8'));
    const celticMatch = (scotDoc.matches || []).find(m => /Celtic/i.test(m.fixture || ''));
    if (celticMatch) {
      const cInsp = buildSuperSignalInspector(celticMatch);
      const cHtml = renderToStaticMarkup(
        React.createElement(SiSuperSignalsPanel, { signalInspector: cInsp, homeTeamName: 'Celtic FC', awayTeamName: 'Motherwell FC' })
      );
      assert.ok(!cHtml.includes('Portée : HOME (Motherwell FC)'), 'Régression attribution : Motherwell FC ne doit jamais apparaître comme équipe HOME');
      assert.ok(cHtml.includes('Portée : HOME (Celtic FC) → Cible : Motherwell FC'), 'Attribution attendue : Dominant HOME (Celtic FC) → Cible Motherwell FC');
    }

    // SiMatchInvestigationView integrated mode (zero 4th main tab!)
    const htmlIntegrated = renderToStaticMarkup(
      React.createElement(SiMatchInvestigationView, {
        index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, visibleLedgerRows: joinSummary.rows,
        loadedLeagues: loadedPl, loadingLeaguePath: '', coreSession: VALID_CORE_SESSION,
        filters: INITIAL_SCANNER_FILTERS, radarMode: 'statistical_strength',
        tripleRefMode: TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE,
        initialInvestigationSection: 'evidence',
        initialEvidencePerspective: 'convergence'
      })
    );
    assert.ok(htmlIntegrated.includes('data-testid="si-investigation-layer-bar"'));
    assert.ok(htmlIntegrated.includes('data-testid="si-evidence-convergence-heatmap"'));

    // Standalone ScatterPlot check
    const ds = buildCrossMatchScatterDataset(loadedPl, 'fcr_home', 'corners_ctx_gap', {
      totalPopulation: EXPECTED_TOTAL_MATCHES, selectedMatchId: plRow.matchId
    });
    const htmlScatter = renderToStaticMarkup(
      React.createElement(ScatterPlot, { dataset: ds, xAxisId: 'fcr_home', yAxisId: 'corners_ctx_gap' })
    );
    assert.ok(htmlScatter.includes('data-testid="si-scatter-plot"'));
    assert.ok(htmlScatter.includes('data-testid="si-scatter-selected-point"'));
  });

  await test('Stabilité stricte des Hooks React J5 (SiEvidenceMechanismsView & SiMatchInvestigationView sur toutes transitions)', async () => {
    const { SiEvidenceMechanismsView } = await vite.ssrLoadModule(
      '/src/components/statisticalIntelligence/SiEvidenceMechanismsView.jsx'
    );
    const { EVIDENCE_PERSPECTIVES } = await vite.ssrLoadModule(
      '/src/utils/statisticalIntelligenceEvidence.js'
    );
    const Internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
    assert.ok(Internals?.ReactCurrentDispatcher);

    function traceHooks(Component, props) {
      const hooks = [];
      const prev = Internals.ReactCurrentDispatcher.current;
      Internals.ReactCurrentDispatcher.current = {
        useState(init) { hooks.push('useState'); return [typeof init === 'function' ? init() : init, () => {}]; },
        useMemo(fn) { hooks.push('useMemo'); return fn(); },
        useEffect() { hooks.push('useEffect'); },
        useCallback(cb) { hooks.push('useCallback'); return cb; },
        useRef(init) { hooks.push('useRef'); return { current: init }; },
        useContext() { hooks.push('useContext'); return undefined; },
        useReducer(r, i) { hooks.push('useReducer'); return [i, () => {}]; },
        useLayoutEffect() { hooks.push('useLayoutEffect'); }
      };
      try {
        Component(props);
        return hooks;
      } finally {
        Internals.ReactCurrentDispatcher.current = prev;
      }
    }

    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, PL_ENTRY.path), 'utf8'));
    const erDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, ALT_ENTRY.path), 'utf8'));
    const loadedPl = { [PL_ENTRY.path]: { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) } };
    const loadedBoth = { ...loadedPl, [ALT_ENTRY.path]: { doc: erDoc, byMatchId: indexSs3gLeagueMatches(erDoc) } };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const coreByMatchId = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));

    const plMatch = plDoc.matches[0];
    const plRow = joinSummary.rows.find(r => r.matchId === plMatch.match_id);
    const plJoin = joinDetailedSs3gMatchWithCore(plMatch, coreByMatchId);
    const erMatch = erDoc.matches[0];
    const erRow = joinSummary.rows.find(r => r.matchId === erMatch.match_id);
    const erJoin = joinDetailedSs3gMatchWithCore(erMatch, coreByMatchId);

    const baseEmpty = traceHooks(SiEvidenceMechanismsView, {
      selectedLedgerRow: null, selectedDetailedJoin: null, loadedLeagues: {},
      coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'convergence'
    });
    const transitions = [
      // Loading / unavailable match
      traceHooks(SiEvidenceMechanismsView, {
        selectedLedgerRow: plRow, selectedDetailedJoin: null, loadedLeagues: {},
        coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'convergence'
      }),
      // All 8 perspectives on League A
      ...EVIDENCE_PERSPECTIVES.map(p =>
        traceHooks(SiEvidenceMechanismsView, {
          selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, loadedLeagues: loadedPl,
          coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: p.id
        })
      ),
      // Switch to League B
      traceHooks(SiEvidenceMechanismsView, {
        selectedLedgerRow: erRow, selectedDetailedJoin: erJoin, loadedLeagues: loadedBoth,
        coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'series_v9',
        initialSeriesV9State: { matchId: erRow.matchId, status: 'SESSION_MISMATCH', available: false, matched: false, reason: 'Mismatch' }
      }),
      // Return to cached League A
      traceHooks(SiEvidenceMechanismsView, {
        selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, loadedLeagues: loadedBoth,
        coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'mechanisms'
      }),
      // Return to empty
      traceHooks(SiEvidenceMechanismsView, {
        selectedLedgerRow: null, selectedDetailedJoin: null, loadedLeagues: loadedBoth,
        coreSession: VALID_CORE_SESSION, index: REAL_INDEX, activePerspective: 'signal_inspector'
      })
    ];

    for (let i = 0; i < transitions.length; i++) {
      assert.deepEqual(
        transitions[i],
        baseEmpty,
        `SiEvidenceMechanismsView violation Rules of Hooks à la transition #${i} (${baseEmpty.length} -> ${transitions[i].length})`
      );
    }
  });

  await test('UX Harmonization Scanner & Rail : capture homogène vs mixte, libellés lisibles, panneau avancé & en-têtes indépendants', () => {
    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const loadedPl = { 'leagues/premierleague.json': { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) } };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const allRows = buildScannerRows(joinSummary.rows, loadedPl, {});

    // 1. Capture selector & per-row capture badge are removed; real analytical advanced filters remain surfaced
    const homogRows = allRows.map(r => ({ ...r, captureCategory: 'LATE_POST_KICKOFF_CAPTURE' }));
    const htmlHomog = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: homogRows,
        loadedLeagues: loadedPl,
        leagueErrors: {},
        filters: { ...INITIAL_SCANNER_FILTERS, nativeSignal: 'H_MINUS_25_ANNIHILATION', captureCategory: 'LATE_POST_KICKOFF_CAPTURE' }
      })
    );
    assert.equal(htmlHomog.includes('data-testid="si-row-capture-badge"'), false, 'Aucun badge de capture ne doit apparaître sur les lignes');
    assert.equal(htmlHomog.includes('Capture temporelle'), false, 'Le sélecteur Capture temporelle doit être retiré');
    assert.equal(htmlHomog.includes('si-f-cap'), false, 'Le select si-f-cap doit être retiré');
    assert.ok(htmlHomog.includes('Annihilation (-2.5)'), 'Libellé lisible attendu pour H_MINUS_25_ANNIHILATION');
    assert.ok(htmlHomog.includes('Plus forte asymétrie'), 'Libellé de tri lisible attendu');
    assert.ok(htmlHomog.includes('si-heatmap-grid'), 'Grille heatmap non tronquée attendue');

    // 2. Heterogeneous capture categories -> still NO per-row capture badge and NO hidden filter; real advanced filter IS surfaced
    const mixedRows = allRows.map((r, idx) =>
      idx === 0 ? { ...r, captureCategory: 'PROSPECTIVE_PRE_KICKOFF_ELIGIBLE' } : r
    );
    const htmlMixed = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: mixedRows,
        loadedLeagues: loadedPl,
        leagueErrors: {},
        filters: { ...INITIAL_SCANNER_FILTERS, captureCategory: 'PROSPECTIVE_PRE_KICKOFF_ELIGIBLE' }
      })
    );
    assert.equal(htmlMixed.includes('data-testid="si-row-capture-badge"'), false, 'Aucun badge de capture ne doit apparaître même en cas de catégories mixtes');
    assert.equal(htmlMixed.includes('Filtres avancés actifs :'), false, 'captureCategory retiré ne doit jamais apparaître comme filtre avancé actif');
    const htmlAdvActive = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: mixedRows,
        loadedLeagues: loadedPl,
        leagueErrors: {},
        filters: { ...INITIAL_SCANNER_FILTERS, justiceHome: 'UNDERVALUED' }
      })
    );
    assert.ok(htmlAdvActive.includes('Filtres avancés actifs :'), 'Un filtre analytique avancé actif replié ne doit jamais être masqué silencieusement');

    // 3. Independent Rail structure & clear active league header
    const htmlRail = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'scanner',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    assert.ok(htmlRail.includes('data-testid="si-rail-leagues-header"'));
    assert.ok(htmlRail.includes('data-testid="si-rail-leagues-scroll"'));
    assert.ok(htmlRail.includes('data-testid="si-rail-matches-header"'));
    assert.ok(htmlRail.includes(`Rencontres — Toutes (${EXPECTED_TOTAL_MATCHES})`));
  });

  await test('Adaptive Sticky Controls (PI Parity) : modes Épinglé/Auto/Libre, compactage, popover & stabilité Hooks', async () => {
    const { SiAdaptiveToolbar } = await vite.ssrLoadModule(
      '/src/components/statisticalIntelligence/SiAdaptiveToolbar.jsx'
    );
    const { SiModelDiagnosticsView } = await vite.ssrLoadModule(
      '/src/components/statisticalIntelligence/SiModelDiagnosticsView.jsx'
    );

    // 1. All 3 dock modes + compact + popover
    for (const mode of ['pinned', 'auto', 'free']) {
      const htmlMode = renderToStaticMarkup(
        React.createElement(SiAdaptiveToolbar, {
          dockMode: mode,
          compactControlled: mode === 'pinned',
          activeFilterCount: 2,
          popoverOpen: mode === 'auto',
          popoverContent: React.createElement('div', null, 'POPOVER_OK'),
          compactSummary: React.createElement('span', null, 'SUMMARY_COMPACT_OK'),
          testId: 'si-test-tb'
        }, React.createElement('div', null, 'EXPANDED_OK'))
      );
      assert.ok(htmlMode.includes(`data-dock-mode="${mode}"`));
      assert.ok(htmlMode.includes('data-testid="si-test-tb-mode-pinned"'));
      assert.ok(htmlMode.includes('data-testid="si-test-tb-mode-auto"'));
      assert.ok(htmlMode.includes('data-testid="si-test-tb-mode-free"'));
      if (mode === 'pinned') {
        assert.ok(htmlMode.includes('data-compact="true"'));
        assert.ok(htmlMode.includes('SUMMARY_COMPACT_OK'));
      } else {
        assert.ok(htmlMode.includes('EXPANDED_OK'));
      }
      if (mode === 'auto') {
        assert.ok(htmlMode.includes('data-testid="si-test-tb-popover"'));
        assert.ok(htmlMode.includes('POPOVER_OK'));
      }
      // 'free' must NOT apply sticky class
      if (mode === 'free') {
        assert.ok(!htmlMode.includes('class="sticky '));
      } else {
        assert.ok(htmlMode.includes('class="sticky '));
      }
    }

    // 2. Sticky top nav & Scanner adaptive toolbar + table scroll
    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const loadedPl = { 'leagues/premierleague.json': { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) } };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const coreByMatchId = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));
    const plMatch = plDoc.matches[0];
    const plRow = joinSummary.rows.find(r => r.matchId === plMatch.match_id);
    const plJoin = joinDetailedSs3gMatchWithCore(plMatch, coreByMatchId);
    const allRows = buildScannerRows(joinSummary.rows, loadedPl, {});

    const htmlRoot = renderToStaticMarkup(
      React.createElement(StatisticalIntelligenceView, {
        index: REAL_INDEX,
        coreSession: VALID_CORE_SESSION,
        coreMatches: CORE_MATCHES,
        initialTab: 'scanner',
        initialBootstrap: REAL_BOOTSTRAP
      })
    );
    assert.ok(htmlRoot.includes('data-testid="si-sticky-top-nav"'));
    assert.ok(htmlRoot.includes('data-testid="si-nav-provenance-btn"'));
    assert.ok(htmlRoot.includes('data-testid="si-nav-sources-btn"'));

    const htmlScanner = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: allRows,
        loadedLeagues: loadedPl,
        leagueErrors: {},
        dockMode: 'auto',
        filters: INITIAL_SCANNER_FILTERS
      })
    );
    assert.ok(htmlScanner.includes('data-testid="si-scanner-toolbar"'));
    assert.ok(htmlScanner.includes('si-table-scroll'));
    assert.ok(htmlScanner.includes('data-testid="si-toggle-advanced-filters"'));
    assert.ok(htmlScanner.includes('data-testid="si-league-selector"'));
    assert.ok(htmlScanner.includes('w-[18px] h-[18px]'), 'Logos équipes HOME/AWAY 18px attendus');
    assert.ok(htmlScanner.includes('data-testid="si-row-league-meta"'));
    assert.ok(htmlScanner.includes('w-3 h-3'), 'Logo compétition secondaire 12px attendu');

    // Rich league selector preserves logo & name when a specific league is active
    const htmlSelectedLeague = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: allRows,
        loadedLeagues: loadedPl,
        leagueErrors: {},
        dockMode: 'auto',
        filters: { ...INITIAL_SCANNER_FILTERS, leaguePath: 'leagues/premierleague.json' }
      })
    );
    assert.ok(htmlSelectedLeague.includes('Premier League'));
    assert.ok(htmlSelectedLeague.includes('data-active="true"'));

    // 3. Strict Rules of Hooks stability on SiMatchInvestigationView & SiModelDiagnosticsView (empty <-> loaded)
    const Internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
    const traceHooks = (Comp, props) => {
      const log = [];
      const prev = Internals.ReactCurrentDispatcher.current;
      const mk = name => (...args) => {
        log.push(name);
        if (name === 'useState') return [typeof args[0] === 'function' ? args[0]() : args[0], () => {}];
        if (name === 'useMemo') return args[0]();
        if (name === 'useCallback') return args[0];
        if (name === 'useRef') return { current: args[0] };
        if (name === 'useEffect') return undefined;
        return undefined;
      };
      Internals.ReactCurrentDispatcher.current = {
        useState: mk('useState'),
        useMemo: mk('useMemo'),
        useCallback: mk('useCallback'),
        useRef: mk('useRef'),
        useEffect: mk('useEffect'),
        useLayoutEffect: mk('useEffect'),
        useContext: mk('useContext'),
        useReducer: (r, i) => { log.push('useReducer'); return [i, () => {}]; }
      };
      try { Comp(props); } finally { Internals.ReactCurrentDispatcher.current = prev; }
      return log;
    };

    const invEmpty = traceHooks(SiMatchInvestigationView, {
      index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
      selectedLedgerRow: null, selectedDetailedJoin: null, visibleLedgerRows: joinSummary.rows,
      loadedLeagues: {}, filters: INITIAL_SCANNER_FILTERS
    });
    const invLoaded = traceHooks(SiMatchInvestigationView, {
      index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
      selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, visibleLedgerRows: joinSummary.rows,
      loadedLeagues: loadedPl, filters: INITIAL_SCANNER_FILTERS
    });
    assert.deepEqual(invLoaded, invEmpty, 'SiMatchInvestigationView violation Rules of Hooks (empty -> loaded)');

    const diagEmpty = traceHooks(SiModelDiagnosticsView, {
      index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
      selectedLedgerRow: null, selectedDetailedJoin: null, visibleLedgerRows: joinSummary.rows,
      loadedLeagues: {}, filters: INITIAL_SCANNER_FILTERS
    });
    const diagLoaded = traceHooks(SiModelDiagnosticsView, {
      index: REAL_INDEX, analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
      selectedLedgerRow: plRow, selectedDetailedJoin: plJoin, visibleLedgerRows: joinSummary.rows,
      loadedLeagues: loadedPl, filters: INITIAL_SCANNER_FILTERS
    });
    assert.deepEqual(diagLoaded, diagEmpty, 'SiModelDiagnosticsView violation Rules of Hooks (empty -> loaded)');
  });

  await test('Local Kickoff Time Display : DD/MM · HH:mm, fuseaux America/Port-au-Prince / Europe/Paris / UTC, DST, rollover & fallback', async () => {
    const {
      formatLocalKickoffCompact,
      formatKickoffTooltip,
      formatUtcCompact
    } = await vite.ssrLoadModule('/src/utils/statisticalIntelligencePresentation.js');

    // Winter UTC (standard time)
    const winterIso = '2026-12-19T15:00:00Z';
    assert.equal(formatLocalKickoffCompact(winterIso, { timeZone: 'UTC' }), '19/12 · 15:00');
    assert.equal(formatLocalKickoffCompact(winterIso, { timeZone: 'America/Port-au-Prince' }), '19/12 · 10:00');
    assert.equal(formatLocalKickoffCompact(winterIso, { timeZone: 'Europe/Paris' }), '19/12 · 16:00');

    // Summer DST (America/Port-au-Prince UTC-4, Europe/Paris UTC+2)
    const summerIso = '2026-07-15T18:30:00Z';
    assert.equal(formatLocalKickoffCompact(summerIso, { timeZone: 'UTC' }), '15/07 · 18:30');
    assert.equal(formatLocalKickoffCompact(summerIso, { timeZone: 'America/Port-au-Prince' }), '15/07 · 14:30');
    assert.equal(formatLocalKickoffCompact(summerIso, { timeZone: 'Europe/Paris' }), '15/07 · 20:30');

    // Date rollover across midnight (backward & forward)
    assert.equal(formatLocalKickoffCompact('2026-12-20T01:30:00Z', { timeZone: 'America/Port-au-Prince' }), '19/12 · 20:30');
    assert.equal(formatLocalKickoffCompact('2026-12-19T23:30:00Z', { timeZone: 'Europe/Paris' }), '20/12 · 00:30');
    // Midnight formatted strictly as 00:xx (h23, never 24:xx)
    assert.equal(formatLocalKickoffCompact('2026-12-20T00:05:00Z', { timeZone: 'UTC' }), '20/12 · 00:05');

    // Tooltip preserves original UTC timestamp & timezone label
    const tip = formatKickoffTooltip(winterIso, { timeZone: 'America/Port-au-Prince' });
    assert.ok(tip.includes('19/12 · 10:00'));
    assert.ok(tip.includes('America/Port-au-Prince'));
    assert.ok(tip.includes('2026-12-19 15:00 UTC'));

    // Scientific UTC formatter remains untouched for Provenance & Audit
    assert.equal(formatUtcCompact(winterIso), '2026-12-19 15:00 UTC');

    // Missing / invalid fallbacks
    assert.equal(formatLocalKickoffCompact(null), '');
    assert.equal(formatLocalKickoffCompact(undefined), '');
    assert.equal(formatLocalKickoffCompact(''), '');
    assert.equal(formatLocalKickoffCompact('invalid-date'), '');
    assert.equal(formatKickoffTooltip('invalid-date'), '');

    // Scanner DOM rendering: local format without UTC suffix in visible text, Source UTC in tooltip
    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const loadedPl = { 'leagues/premierleague.json': { doc: plDoc, byMatchId: indexSs3gLeagueMatches(plDoc) } };
    const joinSummary = joinLedgerWithCoreMatches(REAL_LEDGER, CORE_MATCHES, REAL_INDEX);
    const allRows = buildScannerRows(joinSummary.rows, loadedPl, {});
    const htmlScanner = renderToStaticMarkup(
      React.createElement(SiScannerView, {
        index: REAL_INDEX,
        runReport: REAL_RUN_REPORT,
        analyticalDocs: REAL_ANALYTICAL_INDEX.documents,
        allScannerRows: allRows,
        loadedLeagues: loadedPl,
        leagueErrors: {},
        filters: INITIAL_SCANNER_FILTERS
      })
    );
    const kickoffMatch = htmlScanner.match(/data-testid="si-row-kickoff"[^>]*>([^<]+)</);
    assert.ok(kickoffMatch, 'si-row-kickoff doit être rendu');
    assert.match(kickoffMatch[1], /^\d{2}\/\d{2} · \d{2}:\d{2}$/, `Format DD/MM · HH:mm attendu, reçu: ${kickoffMatch[1]}`);
    assert.ok(!kickoffMatch[1].includes('UTC'), 'Le suffixe UTC ne doit pas apparaître dans l’affichage principal');
    assert.ok(htmlScanner.includes('Source UTC :'), 'L’horodatage UTC source doit être préservé en infobulle');
  });

  await test('Justice & Momentum Semantic Colors : 15 combinaisons canoniques, états exceptionnels & contraste Dark/Light', async () => {
    const {
      getJusticeColorClass,
      getMomentumColorClass
    } = await vite.ssrLoadModule('/src/utils/statisticalIntelligencePresentation.js');

    const justices = {
      UNDERVALUED: 'text-emerald-700 dark:text-emerald-400',
      FAIR: 'text-slate-600 dark:text-slate-400',
      LUCKY: 'text-amber-700 dark:text-amber-400'
    };
    const momentums = {
      FIRE: 'text-rose-600 dark:text-rose-400',
      HOT: 'text-orange-600 dark:text-orange-400',
      NEUTRAL: 'text-slate-600 dark:text-slate-400',
      COLD: 'text-blue-600 dark:text-blue-400',
      ICE: 'text-cyan-700 dark:text-cyan-300'
    };

    // All 3 x 5 = 15 canonical combinations
    let comboCount = 0;
    for (const [j, jExpected] of Object.entries(justices)) {
      for (const [m, mExpected] of Object.entries(momentums)) {
        assert.ok(getJusticeColorClass(j).includes(jExpected), `Justice ${j} -> ${jExpected}`);
        assert.ok(getMomentumColorClass(m).includes(mExpected), `Momentum ${m} -> ${mExpected}`);
        comboCount += 1;
      }
    }
    assert.equal(comboCount, 15);

    // Exceptional states: NEVER favorable color
    for (const bad of ['EARLY_SEASON', 'MISSING', null, undefined, '', 'UNKNOWN']) {
      assert.ok(getJusticeColorClass(bad).includes('italic'), `Justice ${String(bad)} doit rester neutre`);
      assert.ok(!getJusticeColorClass(bad).includes('emerald'), `Justice ${String(bad)} ne doit jamais être émeraude`);
      assert.ok(getMomentumColorClass(bad).includes('italic'), `Momentum ${String(bad)} doit rester neutre`);
      assert.ok(!getMomentumColorClass(bad).includes('emerald'), `Momentum ${String(bad)} ne doit jamais être émeraude`);
    }
    // Fallback zero overrides valid status label to neutral italic
    assert.ok(getJusticeColorClass('UNDERVALUED', true).includes('italic'));
    assert.ok(!getJusticeColorClass('UNDERVALUED', true).includes('emerald'));
    assert.ok(getMomentumColorClass('FIRE', true).includes('italic'));
    assert.ok(!getMomentumColorClass('FIRE', true).includes('rose'));
  });

  console.log(`=== ${passed} / ${passed} tests réussis ===`);
} finally {
  await vite.close();
}

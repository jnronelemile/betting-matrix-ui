import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

console.log('=== WEB-019 J1 Statistical Intelligence Render Tests ===');

const DATASET_DIR = path.resolve('public/data/titanium_v2/super_signals_ss3g');
const PRED_DIR = path.resolve('public/data/titanium_v2/predictions');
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
  const { ComparativeHeatmap } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/charts/ComparativeHeatmap.jsx'
  );
  const { DivergingBarChart } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/charts/DivergingBarChart.jsx'
  );
  const { COMPARATIVE_COLOR_MODES, resolveDynamicComparativeState, METRIC_ORIENTATIONS } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligenceMetricRegistry.js'
  );
  const { indexSs3gLeagueMatches, joinLedgerWithCoreMatches } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligenceLoader.js'
  );
  const { buildScannerRows, INITIAL_SCANNER_FILTERS } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligenceScanner.js'
  );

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
    assert.ok(html.includes('ANALYTICAL_SHADOW'));
    assert.ok(html.includes('NOT_CONFIRMATORY'));
    assert.ok(html.includes('decision_effect=NONE'));
    assert.ok(html.includes('NO_CHANGE'));
    assert.ok(html.includes('Capture tardive (Post-Kickoff)'));
    assert.ok(html.includes('L3 qualifiés : 0'));
    assert.ok(html.includes('Core 1:1 (146/146)'));
    assert.ok(html.includes('0/16'));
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
    assert.ok(html.includes('data-testid="si-toggle-controls"'));
    assert.ok(html.includes('Chargées:<strong>10</strong>'));
    assert.ok(html.includes('Non chargées:<strong>136</strong>'));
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
    assert.ok(htmlView.includes('Filtre rail (16 ligues)'));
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

  await test('Espace Match Investigation : 6 dimensions explicitement identifiées (J3 / J5)', () => {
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
    for (const label of [
      'Team Comparison',
      'Market Comparison',
      'Match DNA',
      'Conditional Expressions',
      'Mechanism Intelligence',
      'Evidence &amp; Contradictions'
    ]) {
      assert.ok(html.includes(label), `Dimension manquante : ${label}`);
    }
    assert.ok(html.includes('J3'));
    assert.ok(html.includes('J5'));
  });

  await test('Espace Unified Model Diagnostics : isolation Goals L4 / L3 AUC et jalon J4', () => {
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
    assert.ok(html.includes('Chaîne pré-compression MD-1'));
    assert.ok(html.includes('J4'));
  });

  console.log(`=== ${passed} / ${passed} tests réussis ===`);
} finally {
  await vite.close();
}

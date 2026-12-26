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
  const { SiMatchInvestigationView } = await vite.ssrLoadModule(
    '/src/components/statisticalIntelligence/SiMatchInvestigationView.jsx'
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
  const { TRIPLE_RADAR_REF_MODES, formatAdaptiveMetricPair } = await vite.ssrLoadModule(
    '/src/utils/statisticalIntelligencePresentation.js'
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
    assert.ok(html.includes('data-testid="si-compact-header"'));
    assert.ok(html.includes('ANALYTICAL_SHADOW'));
    assert.ok(html.includes('NOT_CONFIRMATORY'));
    assert.ok(html.includes('decision_effect=NONE'));
    assert.ok(html.includes('NO_CHANGE'));
    assert.ok(html.includes('Capture tardive (Post-Kickoff)'));
    assert.ok(html.includes('L3 qualifiés : 0'));
    assert.ok(html.includes('Core 1:1 (146/146)'));
    assert.ok(html.includes('0/16'));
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
    const plDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'leagues/premierleague.json'), 'utf8'));
    const seriesDoc = JSON.parse(
      fs.readFileSync(
        path.resolve('public/data/titanium_v2/series/PREMIERLEAGUE/serie_stats_AFCBournemouth_CoventryCity_2026-12-19.json'),
        'utf8'
      )
    );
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

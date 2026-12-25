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

  await test('Coquille Desktop-First Scanner : invariants épistémiques, capture tardive, 0 ligue préchargée & jalon J2', () => {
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
    assert.ok(html.includes('Statistical Scanner'));
    assert.ok(html.includes('Match Investigation'));
    assert.ok(html.includes('Unified Model Diagnostics'));
    assert.ok(html.includes('Jalon J2'));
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

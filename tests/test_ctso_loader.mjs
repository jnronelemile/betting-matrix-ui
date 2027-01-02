import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  clearCtsoSessionStore,
  CTSO_BASE,
  createCtsoClient,
  getCtsoLeagueEntries,
  getCtsoSessionStoreSnapshot,
  getOrCreateCtsoSessionStore,
  joinCtsoMatchWithCore,
  probeCtsoIndex,
  resolveCtsoLeaguePath,
  summarizeCtsoIndexCoverage,
  validateCtsoIndex,
} from '../src/utils/ctsoIntelligenceLoader.js';
import { loadTitaniumV2Session } from '../src/utils/titaniumLoader.js';

const DATA_ROOT = path.resolve('public/data/titanium_v2');
const CTSO_DIR = path.join(DATA_ROOT, 'ctso');
const PRED_DIR = path.join(DATA_ROOT, 'predictions');
const MATCHES_DIR = path.join(DATA_ROOT, 'matches');
const SS3G_INDEX_PATH = path.join(DATA_ROOT, 'super_signals_ss3g/index.json');

const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'index.json'), 'utf8'));
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const PRED_BYTES = fs.readFileSync(path.join(PRED_DIR, PRED_FILE));
const PRED_SHA256 = crypto.createHash('sha256').update(PRED_BYTES).digest('hex');
const CORE_MATCHES = JSON.parse(PRED_BYTES.toString('utf8'));
const MATCHES_FILE = fs.readdirSync(MATCHES_DIR).find(f => f.endsWith('.json'));
const MATCHES_BYTES = fs.readFileSync(path.join(MATCHES_DIR, MATCHES_FILE));
const MATCHES_SHA256 = crypto.createHash('sha256').update(MATCHES_BYTES).digest('hex');
const SS3G_INDEX = fs.existsSync(SS3G_INDEX_PATH)
  ? JSON.parse(fs.readFileSync(SS3G_INDEX_PATH, 'utf8'))
  : null;

const VALID_CORE_SESSION = {
  runId: CORE_MATCHES[0].run_id,
  sessionId: REAL_INDEX.binding.run_id,
  sourceMatrixSha256: PRED_SHA256,
  sourceBatchSha256: MATCHES_SHA256,
};

function makeCtsoFetch({ tamperPaths = new Set(), truncatePaths = new Set(), onRequest = () => {} } = {}) {
  return async url => {
    const relPath = url.replace(/^.*\/ctso\//, '');
    onRequest(relPath);
    const full = path.join(CTSO_DIR, relPath);
    if (!fs.existsSync(full)) {
      return { ok: false, status: 404, text: async () => '', arrayBuffer: async () => new ArrayBuffer(0) };
    }
    let buf = fs.readFileSync(full);
    if (tamperPaths.has(relPath)) {
      buf = Buffer.from(buf);
      buf[buf.length - 1] = buf[buf.length - 1] === 0x20 ? 0x0a : 0x20;
    }
    if (truncatePaths.has(relPath)) {
      buf = buf.subarray(0, buf.length - 2);
    }
    return {
      ok: true,
      status: 200,
      text: async () => buf.toString('utf8'),
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    };
  };
}

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('=== WEB-025 CTSO Intelligence Loader Tests ===');

await test('CTSO_BASE pointe exclusivement sur /data/titanium_v2/ctso', () => {
  assert.equal(CTSO_BASE, '/data/titanium_v2/ctso');
  assert.equal(fs.existsSync(path.join(DATA_ROOT, 'ctso_structured_intelligence')), false);
});

await test('loadTitaniumV2Session expose sourceBatchSha256 exact', async () => {
  const localFetch = async url => {
    const clean = url.replace(/^\/data\/titanium_v2\//, '');
    const full = path.join(DATA_ROOT, clean);
    if (!fs.existsSync(full)) {
      return { ok: false, status: 404, text: async () => '', json: async () => ({}) };
    }
    const buf = fs.readFileSync(full);
    return {
      ok: true,
      status: 200,
      text: async () => buf.toString('utf8'),
      json: async () => JSON.parse(buf.toString('utf8')),
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
    };
  };
  const session = await loadTitaniumV2Session({
    fetchFn: localFetch,
    sieSummaryOverride: { status: 'UNAVAILABLE', reason: 'test' },
    manifestOverride: {
      predictions: [PRED_FILE],
      matches: [MATCHES_FILE],
      seriesRuns: [],
      seriesFlatLeagues: [],
      tickets: { assembled: '/missing_a.json', finals: '/missing_f.json' },
    },
  });
  assert.equal(session.sessionMetadata.sourceMatrixSha256, PRED_SHA256);
  assert.equal(session.sessionMetadata.sourceBatchSha256, MATCHES_SHA256);
});

await test('probeCtsoIndex gère succès, 404 et fallback HTML SPA', async () => {
  const requests = [];
  const ok = await probeCtsoIndex(CTSO_BASE, makeCtsoFetch({ onRequest: p => requests.push(p) }));
  assert.equal(ok.generation_id, REAL_INDEX.generation_id);
  assert.deepEqual(requests, ['index.json']);

  const missing = await probeCtsoIndex('/missing', async () => ({ status: 404, ok: false, text: async () => '' }));
  assert.equal(missing, null);

  const spa = await probeCtsoIndex('/missing', async () => ({
    status: 200,
    ok: true,
    text: async () => '<!doctype html><html><body>SPA</body></html>',
  }));
  assert.equal(spa, null);
});

await test('validateCtsoIndex valide Week-05 et échoue fail-closed sur toute dérive', () => {
  const ok = validateCtsoIndex(REAL_INDEX, VALID_CORE_SESSION, SS3G_INDEX);
  assert.strictEqual(ok, REAL_INDEX);

  assert.throws(() => validateCtsoIndex({ ...REAL_INDEX, schema_version: 'bad/1.0' }, VALID_CORE_SESSION), /schema_version/i);
  assert.throws(() => validateCtsoIndex({ ...REAL_INDEX, decision_effect: 'APPLY' }, VALID_CORE_SESSION), /decision_effect/i);
  assert.throws(() => validateCtsoIndex(REAL_INDEX, { ...VALID_CORE_SESSION, runId: 'Run_other___2026-01-01_00h00m00s', sessionId: 'Run_other___2026-01-01_00h00m00s' }), /session/i);
  assert.throws(() => validateCtsoIndex(REAL_INDEX, { ...VALID_CORE_SESSION, sourceMatrixSha256: '0'.repeat(64) }), /matrix_sha256/i);
  assert.throws(() => validateCtsoIndex(REAL_INDEX, { ...VALID_CORE_SESSION, sourceBatchSha256: 'f'.repeat(64) }), /batch_sha256/i);
  assert.throws(() => validateCtsoIndex(REAL_INDEX, { ...VALID_CORE_SESSION, sourceBatchSha256: null }), /sourceBatchSha256/i);
  assert.throws(
    () => validateCtsoIndex({ ...REAL_INDEX, documents: { '../secret.json': { bytes: 1, sha256: 'a'.repeat(64) } } }, VALID_CORE_SESSION),
    /chemin/i
  );
  if (SS3G_INDEX) {
    assert.throws(() => validateCtsoIndex(REAL_INDEX, VALID_CORE_SESSION, { diagnostic_id: 'a'.repeat(64) }), /diagnostic_id/i);
  }
});

await test('resolveCtsoLeaguePath et summarizeCtsoIndexCoverage couvrent les 5 ligues Week-05', () => {
  assert.equal(resolveCtsoLeaguePath(REAL_INDEX, 'PremierLeague'), 'leagues/premierleague.json');
  assert.equal(resolveCtsoLeaguePath(REAL_INDEX, 'Championship'), 'leagues/championship.json');
  assert.equal(resolveCtsoLeaguePath(REAL_INDEX, 'UnknownLeague'), null);

  const cov = summarizeCtsoIndexCoverage(REAL_INDEX);
  assert.equal(cov.leagues, 5);
  assert.equal(cov.matches, 34);
  assert.equal(cov.expertisedExpressions, 171);
  assert.equal(cov.findings, 449);
  assert.equal(cov.annotations, 702);
  assert.equal(cov.findingsUnannotated, 4);
});

await test('createCtsoClient : chargement sélectif, cache hit, et rejet bytes/SHA-256', async () => {
  const requests = [];
  const client = createCtsoClient(REAL_INDEX, { fetchFn: makeCtsoFetch({ onRequest: p => requests.push(p) }) });
  assert.equal(client.getStats().networkRequests, 0);

  const pl1 = await client.loadLeague('PremierLeague');
  assert.equal(pl1.league, 'PremierLeague');
  assert.deepEqual(requests, ['leagues/premierleague.json']);
  assert.equal(client.getStats().networkRequests, 1);

  const pl2 = await client.loadLeague('leagues/premierleague.json');
  assert.strictEqual(pl2, pl1);
  assert.equal(client.getStats().networkRequests, 1);
  assert.equal(client.getStats().cacheHits, 1);

  // Altération SHA-256
  const tamperedClient = createCtsoClient(REAL_INDEX, {
    fetchFn: makeCtsoFetch({ tamperPaths: new Set(['leagues/saudiproleague.json']) }),
  });
  await assert.rejects(() => tamperedClient.loadLeague('SaudiProLeague'), /SHA-256/i);

  // Troncature taille
  const truncClient = createCtsoClient(REAL_INDEX, {
    fetchFn: makeCtsoFetch({ truncatePaths: new Set(['leagues/ligaportugal.json']) }),
  });
  await assert.rejects(() => truncClient.loadLeague('LigaPortugal'), /taille/i);

  // Chargement réel des 5 ligues
  const entries = getCtsoLeagueEntries(REAL_INDEX);
  const { loaded, errors } = await client.loadMany(entries.map(e => e.path));
  assert.equal(Object.keys(errors).length, 0);
  assert.equal(Object.keys(loaded).length, 5);
});

await test('joinCtsoMatchWithCore : jointure exacte 1:1 et détection d’inversion HOME/AWAY', () => {
  const coreById = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));
  let matched = 0;
  for (const rel of Object.keys(REAL_INDEX.documents)) {
    const doc = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, rel), 'utf8'));
    for (const m of Object.values(doc.matches)) {
      const res = joinCtsoMatchWithCore(m, coreById);
      assert.equal(res.status, 'MATCHED', `Échec jointure pour ${m.identity.match_id}: ${res.reason}`);
      matched += 1;
    }
  }
  assert.equal(matched, 34);

  // Test d'inversion HOME/AWAY synthétique
  const pl = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'leagues/premierleague.json'), 'utf8'));
  const mu = structuredClone(pl.matches['20261230_MANCHESTERUNITED_SUNDERLANDAFC']);
  const tmp = mu.identity.teams.HOME;
  mu.identity.teams.HOME = mu.identity.teams.AWAY;
  mu.identity.teams.AWAY = tmp;
  const inverted = joinCtsoMatchWithCore(mu, coreById);
  assert.equal(inverted.status, 'CONTRADICTORY_IDENTITY');
  assert.match(inverted.reason, /invers/i);
});

await test('Session store CTSO : persistance inter-montages et invalidation sur changement RUN / génération', async () => {
  clearCtsoSessionStore();
  const requests = [];
  const fetchFn = makeCtsoFetch({ onRequest: p => requests.push(p) });

  const s1 = getOrCreateCtsoSessionStore(REAL_INDEX, { fetchFn });
  await s1.client.loadLeague('Championship');
  s1.uiState.selectedLeaguePath = 'leagues/championship.json';
  s1.uiState.selectedMatchId = '20261229_WATFORDFC_WOLVERHAMPTONWANDERERS';
  s1.uiState.lens = 'matches';
  assert.equal(requests.length, 1);

  const s2 = getOrCreateCtsoSessionStore(REAL_INDEX, { fetchFn });
  assert.strictEqual(s2, s1);
  assert.equal(s2.uiState.selectedMatchId, '20261229_WATFORDFC_WOLVERHAMPTONWANDERERS');
  assert.equal(s2.uiState.lens, 'matches');
  await s2.client.loadLeague('Championship');
  assert.equal(requests.length, 1);
  assert.equal(getCtsoSessionStoreSnapshot().metrics.cacheHits, 1);

  const nextGenIndex = { ...REAL_INDEX, generation_id: 'b'.repeat(64) };
  const s3 = getOrCreateCtsoSessionStore(nextGenIndex, { fetchFn });
  assert.notStrictEqual(s3, s1);
  assert.equal(s3.uiState.selectedMatchId, '');
  assert.equal(Object.keys(s3.indexedLeagues).length, 0);

  const nextRunIndex = {
    ...REAL_INDEX,
    binding: { ...REAL_INDEX.binding, run_id: 'Run_other___2027-01-01_00h00m00s' },
  };
  const s4 = getOrCreateCtsoSessionStore(nextRunIndex, { fetchFn });
  assert.notStrictEqual(s4, s3);

  clearCtsoSessionStore();
});

await test('Compatibilité schéma 1.0 : charge aussi les générations C5 Lot B portant expressions_by_disposition', () => {
  const lotBIndex = structuredClone(REAL_INDEX);
  for (const cov of Object.values(lotBIndex.coverage_by_league)) {
    cov.expertise.expressions_by_disposition = { UNSPECIFIED: cov.expertise.l4 };
  }
  const validated = validateCtsoIndex(lotBIndex, VALID_CORE_SESSION, SS3G_INDEX);
  assert.strictEqual(validated, lotBIndex);
  const summary = summarizeCtsoIndexCoverage(validated);
  assert.equal(summary.expertisedExpressions, 171);
});

console.log(`Passed: ${passed}`);

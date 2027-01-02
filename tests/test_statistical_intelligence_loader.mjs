import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  buildSourceAvailabilityMatrix,
  createStatisticalIntelligenceClient,
  indexSs3gLeagueMatches,
  joinDetailedSs3gMatchWithCore,
  joinLedgerWithCoreMatches,
  probeStatisticalIntelligenceIndex,
  resolveSs3gLeagueEntry,
  validateSs3gIndex
} from '../src/utils/statisticalIntelligenceLoader.js';

const DATA_ROOT = process.env.SI_TEST_DATA_ROOT ? path.resolve(process.env.SI_TEST_DATA_ROOT) : path.resolve('public/data/titanium_v2');
const DATASET_DIR = path.join(DATA_ROOT, 'super_signals_ss3g');
const PRED_DIR = path.join(DATA_ROOT, 'predictions');
const PI_LIGHT_INDEX_PATH = path.join(DATA_ROOT, 'prediction_intelligence_light/index.json');

const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const IS_WEEK03_REF_BUNDLE =
  REAL_INDEX.matrix_sha256 === '3a66c0a0afabe449d774390c1fd4d81651c6d78c7f032b8f6b885e6bade6d6a4' &&
  REAL_INDEX.diagnostic_id === '5f307bdafe7b144fae385ad1d7d1ac315aa20fa9df657c290ef55fd9d4aeb6d6';
const PRED_FILE = fs.readdirSync(PRED_DIR).find(f => f.endsWith('.json'));
const PRED_BYTES = fs.readFileSync(path.join(PRED_DIR, PRED_FILE));
const PRED_SHA256 = crypto.createHash('sha256').update(PRED_BYTES).digest('hex');
const CORE_MATCHES = JSON.parse(PRED_BYTES.toString('utf8'));
const PI_LIGHT_INDEX = fs.existsSync(PI_LIGHT_INDEX_PATH)
  ? JSON.parse(fs.readFileSync(PI_LIGHT_INDEX_PATH, 'utf8'))
  : null;

const VALID_CORE_SESSION = {
  runId: CORE_MATCHES[0].run_id,
  sessionId: REAL_INDEX.run_id,
  sourceMatrixSha256: PRED_SHA256
};

function makeFileFetch({
  delayMs = 0,
  failOncePaths = new Set(),
  tamperPaths = new Set(),
  onStart = () => {},
  onEnd = () => {}
} = {}) {
  const failedOnce = new Set();
  return async url => {
    const relPath = url.replace(/^.*super_signals_ss3g\//, '');
    onStart(relPath);
    try {
      if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
      if (failOncePaths.has(relPath) && !failedOnce.has(relPath)) {
        failedOnce.add(relPath);
        return { ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) };
      }
      let buf = fs.readFileSync(path.join(DATASET_DIR, relPath));
      if (tamperPaths.has(relPath)) {
        buf = Buffer.from(buf);
        buf[buf.length - 1] = buf[buf.length - 1] === 0x20 ? 0x0a : 0x20;
      }
      return {
        ok: true,
        status: 200,
        text: async () => buf.toString('utf8'),
        arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
      };
    } finally {
      onEnd(relPath);
    }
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

console.log('=== WEB-019 J1 Statistical Intelligence Loader Tests ===');

await test('probeStatisticalIntelligenceIndex gère succès, 404 et fallback HTML SPA', async () => {
  const okIdx = await probeStatisticalIntelligenceIndex('/data/titanium_v2/super_signals_ss3g', makeFileFetch());
  assert.equal(okIdx.diagnostic_id, REAL_INDEX.diagnostic_id);

  const notFound = await probeStatisticalIntelligenceIndex('/missing', async () => ({
    status: 404,
    ok: false,
    text: async () => ''
  }));
  assert.equal(notFound, null);

  const htmlFallback = await probeStatisticalIntelligenceIndex('/missing', async () => ({
    status: 200,
    ok: true,
    text: async () => '<!DOCTYPE html><html><body>SPA</body></html>'
  }));
  assert.equal(htmlFallback, null);
});

await test('validateSs3gIndex valide le bundle réel et échoue fail-closed sur toute dérive', async () => {
  const validated = validateSs3gIndex(REAL_INDEX, VALID_CORE_SESSION);
  assert.strictEqual(validated, REAL_INDEX);

  assert.throws(
    () => validateSs3gIndex(REAL_INDEX, { ...VALID_CORE_SESSION, sourceMatrixSha256: '0'.repeat(64) }),
    /matrix_sha256/i
  );
  assert.throws(
    () =>
      validateSs3gIndex(REAL_INDEX, {
        ...VALID_CORE_SESSION,
        runId: 'Run_matches-to-predict_Week-01_Janvier-2026___2026-01-01_00h00m00s',
        sessionId: 'Run_matches-to-predict_Week-01_Janvier-2026___2026-01-01_00h00m00s'
      }),
    /session Core incompatible/i
  );
  assert.throws(
    () => validateSs3gIndex({ ...REAL_INDEX, decision_effect: 'ACTIVE' }, VALID_CORE_SESSION),
    /decision_effect/i
  );
  assert.throws(
    () => validateSs3gIndex({ ...REAL_INDEX, schema_version: 'ss_3g_shadow/1.0' }, VALID_CORE_SESSION),
    /schema_version/i
  );
});

await test('loadBootstrap ne déclenche 0 requête ligue (< 150 KB bruts) et vérifie les SHA-256', async () => {
  const client = createStatisticalIntelligenceClient(REAL_INDEX, {
    fetchFn: makeFileFetch(),
    cryptoFn: crypto.webcrypto
  });

  const expectedTotal = REAL_INDEX.leagues.reduce((a, l) => a + l.match_count, 0);
  const { analyticalIndex, runReport, captureLedger } = await client.loadBootstrap();
  assert.equal(analyticalIndex.matches_total, expectedTotal);
  assert.equal(runReport.matches_total, expectedTotal);
  assert.equal(runReport.graduation_summary.qualified_l3_signals_count, 0);
  assert.equal(captureLedger.fixtures.length, expectedTotal);
  assert.equal(captureLedger.prospective_cohort_admissible, false);
  const catSum = Object.values(captureLedger.capture_category_counts || {}).reduce((a, b) => a + b, 0);
  assert.equal(catSum, expectedTotal);
  if (IS_WEEK03_REF_BUNDLE) {
    assert.equal(expectedTotal, 146);
    assert.equal(captureLedger.capture_category_counts.LATE_POST_KICKOFF_CAPTURE, 146);
  }

  const stats = client.getStats();
  assert.equal(stats.leagueRequests, 0, 'Aucune requête ligue ne doit être lancée au démarrage');
  assert.equal(stats.networkRequests, 3);
  assert.ok(stats.bytesTransferred < 150_000, `Bootstrap trop lourd: ${stats.bytesTransferred} B`);
});

await test('Chargement sélectif par ligue : déduplication, cache hit, et concurrence bornée <= 2', async () => {
  let active = 0;
  let peak = 0;
  const client = createStatisticalIntelligenceClient(REAL_INDEX, {
    maxConcurrency: 2,
    fetchFn: makeFileFetch({
      delayMs: 15,
      onStart: () => {
        active += 1;
        if (active > peak) peak = active;
      },
      onEnd: () => {
        active -= 1;
      }
    }),
    cryptoFn: crypto.webcrypto
  });

  await client.loadBootstrap();

  // 3 appels simultanés sur la même ligue -> 1 requête réseau, 2 déduplications
  const [pl1, pl2, pl3] = await Promise.all([
    client.loadLeague('leagues/premierleague.json'),
    client.loadLeague('PremierLeague'),
    client.loadLeague('leagues/premierleague.json')
  ]);
  assert.strictEqual(pl1, pl2);
  assert.strictEqual(pl2, pl3);
  assert.equal(pl1.matches.length, 10);
  assert.equal(client.getStats().leagueRequests, 1);
  assert.equal(client.getStats().dedupedHits, 2);

  // Relecture depuis le cache -> 0 requête réseau
  const plCached = await client.loadLeague('leagues/premierleague.json');
  assert.strictEqual(plCached, pl1);
  assert.equal(client.getStats().cacheHits, 1);
  assert.equal(client.getStats().leagueRequests, 1);

  // Concurrence bornée sur 4 ligues simultanées (dynamiques depuis index.json)
  const batchPaths = REAL_INDEX.leagues
    .map(l => l.path)
    .filter(p => p !== 'leagues/premierleague.json')
    .slice(0, 4);
  const { loaded, errors } = await client.loadMany(batchPaths);
  assert.equal(Object.keys(errors).length, 0);
  assert.equal(Object.keys(loaded).length, batchPaths.length);
  assert.ok(peak <= 2, `Concurrence max dépassée : ${peak}`);
});

await test('Rejet SHA-256 falsifié, éviction cache sur erreur et retry réussi', async () => {
  const tamperedClient = createStatisticalIntelligenceClient(REAL_INDEX, {
    fetchFn: makeFileFetch({ tamperPaths: new Set(['ss_3g_run_report.json']) }),
    cryptoFn: crypto.webcrypto
  });
  await assert.rejects(() => tamperedClient.load('ss_3g_run_report.json'), /SHA-256 incorrect/i);

  const flakyClient = createStatisticalIntelligenceClient(REAL_INDEX, {
    fetchFn: makeFileFetch({ failOncePaths: new Set(['provenance.json']) }),
    cryptoFn: crypto.webcrypto
  });
  await assert.rejects(() => flakyClient.loadProvenance(), /HTTP 503/i);
  const prov = await flakyClient.loadProvenance();
  assert.equal(prov.diagnostic_id, REAL_INDEX.diagnostic_id);
  assert.equal(prov.before_after_immutable_sources_identical, true);
});

await test('Jointure exacte 1:1 Match_ID sur les 146 matchs réels (zéro heuristique)', async () => {
  const client = createStatisticalIntelligenceClient(REAL_INDEX, {
    fetchFn: makeFileFetch(),
    cryptoFn: crypto.webcrypto
  });
  const { captureLedger } = await client.loadBootstrap();
  const join = joinLedgerWithCoreMatches(captureLedger, CORE_MATCHES, REAL_INDEX);

  const expectedTotal = REAL_INDEX.leagues.reduce((a, l) => a + l.match_count, 0);
  assert.equal(join.joinIntegrity, 'EXACT_1_TO_1');
  assert.equal(join.totalLedgerFixtures, expectedTotal);
  assert.equal(join.totalCoreMatches, expectedTotal);
  assert.equal(join.matchedCount, expectedTotal);
  assert.equal(join.contradictoryCount, 0);
  assert.equal(join.unmatchedLedgerIds.length, 0);
  assert.equal(join.coreOnlyIds.length, 0);

  // Vérification jointure détaillée + détection contradiction
  const plDoc = await client.loadLeague('leagues/premierleague.json');
  const plById = indexSs3gLeagueMatches(plDoc);
  const sampleSs3g = plDoc.matches[0];
  const coreMap = new Map(CORE_MATCHES.map(m => [m.Match_ID, m]));

  const okDetail = joinDetailedSs3gMatchWithCore(sampleSs3g, coreMap);
  assert.equal(okDetail.status, 'MATCHED');
  assert.equal(okDetail.coreMatch.Match_ID, sampleSs3g.match_id);
  assert.equal(plById.get(sampleSs3g.match_id), sampleSs3g);

  const unmatched = joinDetailedSs3gMatchWithCore({ ...sampleSs3g, match_id: 'UNKNOWN_ID' }, coreMap);
  assert.equal(unmatched.status, 'UNMATCHED_CORE');

  const contradictory = joinDetailedSs3gMatchWithCore({ ...sampleSs3g, league: 'LaLiga' }, coreMap);
  assert.equal(contradictory.status, 'CONTRADICTORY_IDENTITY');
  assert.equal(resolveSs3gLeagueEntry(REAL_INDEX, 'FakeLeague'), null);
});

await test('Matrice de disponibilité explicite (PI Light partiel, TPI absent, Replays hors Web)', async () => {
  const client = createStatisticalIntelligenceClient(REAL_INDEX, {
    fetchFn: makeFileFetch(),
    cryptoFn: crypto.webcrypto
  });
  const { runReport, captureLedger } = await client.loadBootstrap();
  const joinSummary = joinLedgerWithCoreMatches(captureLedger, CORE_MATCHES, REAL_INDEX);
  const matrix = buildSourceAvailabilityMatrix({
    coreMatches: CORE_MATCHES,
    ss3gIndex: REAL_INDEX,
    runReport,
    ledgerDoc: captureLedger,
    joinSummary,
    piLightIndex: PI_LIGHT_INDEX,
    piAdvancedIndex: null,
    tpiStatus: 'empty'
  });

  const byId = Object.fromEntries(matrix.map(item => [item.id, item]));
  assert.equal(byId.ss3g.status, 'AVAILABLE');
  assert.equal(byId.core_v9.status, 'AVAILABLE');
  assert.equal(byId.football_intel.status, 'AVAILABLE');
  assert.equal(byId.pi_light.status, PI_LIGHT_INDEX ? 'PARTIAL' : 'UNAVAILABLE_SESSION');
  assert.equal(byId.tpi.status, 'UNAVAILABLE_SESSION');
  assert.equal(byId.replays.status, 'NOT_PUBLISHED_WEB');

  // Contrôle strict des états TPI (idle, loading, unavailable, empty, integrity_error, ready)
  const tpiCases = [
    [{ tpiStatus: 'ready', tpiIntegrityErrorCount: 0 }, 'AVAILABLE', /validé au chargement/i],
    [{ tpiStatus: 'ready', tpiIntegrityErrorCount: 2 }, 'PARTIAL', /erreur d’intégrité/i],
    [{ tpiStatus: 'integrity_error' }, 'INTEGRITY_ERROR', /fail-closed/i],
    [{ tpiStatus: 'loading' }, 'LOADING', /Chargement/i],
    [{ tpiStatus: 'idle' }, 'IDLE', /Non chargé/i],
    [{ tpiStatus: 'unavailable' }, 'UNAVAILABLE_SESSION', /indisponible/i],
    [{ tpiStatus: 'empty' }, 'UNAVAILABLE_SESSION', /indisponible/i],
    [{ tpiStatus: null }, 'UNAVAILABLE_SESSION', /indisponible/i]
  ];
  for (const [opts, expectedStatus, textRe] of tpiCases) {
    const m = buildSourceAvailabilityMatrix({ ss3gIndex: REAL_INDEX, runReport, ...opts });
    const tpi = m.find(x => x.id === 'tpi');
    assert.equal(tpi.status, expectedStatus, `tpiStatus=${opts.tpiStatus} attendu ${expectedStatus}`);
    assert.match(tpi.coverageText, textRe);
    if (opts.tpiStatus === 'integrity_error') {
      assert.doesNotMatch(tpi.coverageText, /attesté|validé/i, 'integrity_error ne doit jamais afficher validé ou attesté');
    }
  }

  // Contrôle Football Intelligence conditionné à ss3gIndex et unavailable_run_dependencies
  const fiNoSs3g = buildSourceAvailabilityMatrix({ ss3gIndex: null, runReport }).find(x => x.id === 'football_intel');
  assert.equal(fiNoSs3g.status, 'UNAVAILABLE_SESSION');
  const fiDepUnavail = buildSourceAvailabilityMatrix({
    ss3gIndex: REAL_INDEX,
    runReport: { ...runReport, unavailable_run_dependencies: ['FOOTBALL_INTELLIGENCE_UNAVAILABLE'] }
  }).find(x => x.id === 'football_intel');
  assert.equal(fiDepUnavail.status, 'UNAVAILABLE_SESSION');
});

console.log(`=== ${passed} / ${passed} tests réussis ===`);

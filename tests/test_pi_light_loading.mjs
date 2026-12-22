import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  buildExactEventHints,
  buildTicketIndexes,
  createLightClient,
  resolveLeaguePathForName
} from '../src/utils/piLightLoader.js';

const DATASET_DIR = path.resolve('public/data/titanium_v2/prediction_intelligence_light');
const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));

function makeFileFetch({ delayMs = 0, failOncePaths = new Set(), onStart = () => {}, onEnd = () => {} } = {}) {
  const failedOnce = new Set();
  return async url => {
    const relPath = url.replace(/^.*prediction_intelligence_light\//, '');
    onStart(relPath);
    try {
      if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
      if (failOncePaths.has(relPath) && !failedOnce.has(relPath)) {
        failedOnce.add(relPath);
        return { ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) };
      }
      const buf = fs.readFileSync(path.join(DATASET_DIR, relPath));
      return {
        ok: true,
        status: 200,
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

console.log('=== PI Light Intelligent Loading, Concurrency & Cache Tests ===');

await test('Déduplication simultanée + réutilisation cache sans requête redondante', async () => {
  const client = createLightClient(REAL_INDEX, {
    fetchFn: makeFileFetch({ delayMs: 25 }),
    cryptoFn: crypto.webcrypto
  });

  // 3 appels simultanés sur le même document -> 1 seule requête réseau, 2 déduplications
  const [a, b, c] = await Promise.all([
    client.load('run_summary.json'),
    client.load('run_summary.json'),
    client.load('run_summary.json')
  ]);
  assert.strictEqual(a, b);
  assert.strictEqual(b, c);
  let stats = client.getStats();
  assert.equal(stats.networkRequests, 1);
  assert.equal(stats.dedupedHits, 2);
  assert.equal(stats.cacheHits, 0);

  // Réouverture depuis le cache -> 0 nouvelle requête réseau, 1 cache hit
  const d = await client.load('run_summary.json');
  assert.strictEqual(d, a);
  stats = client.getStats();
  assert.equal(stats.networkRequests, 1);
  assert.equal(stats.cacheHits, 1);
});

await test('Concurrence bornée (maxConcurrency = 2) sur loadMany multi-documents', async () => {
  let active = 0;
  let peak = 0;
  const client = createLightClient(REAL_INDEX, {
    maxConcurrency: 2,
    fetchFn: makeFileFetch({
      delayMs: 30,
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

  const { loaded, errors } = await client.loadMany([
    'run_summary.json',
    'coverage.json',
    'portfolio.json',
    'catalogues/lanes.json'
  ]);
  assert.equal(Object.keys(errors).length, 0);
  assert.equal(Object.keys(loaded).length, 4);
  assert.ok(peak <= 2, `Expected peak concurrency <= 2, got ${peak}`);
  assert.equal(client.getStats().networkRequests, 4);
});

await test('Éviction sur erreur, tolérance partielle loadMany et nouvelle tentative réussie', async () => {
  const client = createLightClient(REAL_INDEX, {
    fetchFn: makeFileFetch({ failOncePaths: new Set(['portfolio.json']) }),
    cryptoFn: crypto.webcrypto
  });

  const first = await client.loadMany(['run_summary.json', 'portfolio.json']);
  assert.ok(first.loaded['run_summary.json']);
  assert.ok(first.errors['portfolio.json']);
  assert.ok(client.getStats().failedPaths['portfolio.json']);

  // Nouvelle tentative : le cache a bien été évincé sur erreur, donc le retry réussit
  const retryDoc = await client.load('portfolio.json');
  assert.ok(retryDoc.schema_version);
  assert.equal(client.getStats().failedPaths['portfolio.json'], undefined);
  // run_summary.json reste en cache (pas re-téléchargé)
  assert.equal(client.getStats().networkRequests, 3);
});

await test('Jointure exacte event_id -> hub.bet_id -> tickets.json -> leaguePath sur dataset réel', async () => {
  const client = createLightClient(REAL_INDEX, {
    fetchFn: makeFileFetch(),
    cryptoFn: crypto.webcrypto
  });

  // Ouverture Résumé : uniquement run_summary.json + coverage.json
  await client.loadMany(['run_summary.json', 'coverage.json']);
  const summaryStats = client.getStats();
  assert.equal(summaryStats.networkRequests, 2);
  assert.equal(summaryStats.bytesTransferred, 3938 + 1006742);

  // Ouverture Jugements : judgments.json + tickets.json (coverage déjà en cache !)
  const { loaded } = await client.loadMany(['catalogues/judgments.json', 'coverage.json', 'tickets.json']);
  const judgments = loaded['catalogues/judgments.json'];
  const tickets = loaded['tickets.json'];
  const ticketIndexes = buildTicketIndexes(tickets);
  const hints = buildExactEventHints(judgments, ticketIndexes, REAL_INDEX);

  assert.equal(hints.size, 205);
  for (const hint of hints.values()) {
    assert.equal(hint.source, 'TICKET_BET_ID_JOIN');
    assert.ok(hint.betId);
    assert.ok(hint.matchName);
    assert.ok(hint.leaguePath && hint.leaguePath.startsWith('leagues/'));
    assert.equal(resolveLeaguePathForName(REAL_INDEX, hint.league), hint.leaguePath);
  }

  // Vérification qu'une ligue inconnue retourne null sans approximation
  assert.equal(resolveLeaguePathForName(REAL_INDEX, 'UnknownFakeLeague'), null);

  // Vérification réutilisation cache lors du passage à Tickets (0 nouvelle requête)
  const beforeTicketsReqs = client.getStats().networkRequests;
  await client.load('tickets.json');
  assert.equal(client.getStats().networkRequests, beforeTicketsReqs);
});

console.log(`\nTotal: ${passed} passed`);

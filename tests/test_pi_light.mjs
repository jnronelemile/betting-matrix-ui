import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash, webcrypto } from 'node:crypto';
import {
  buildTicketIndexes,
  createLightClient,
  discoverPiDatasets,
  getEventDisplayMeta,
  getEventLineGroupSiblings,
  getEventTicketJoin,
  getReviewedLeaguePaths,
  isLightReference,
  isP0SealedFallback,
  parseLightReference,
  validateLightIndex
} from '../src/utils/piLightLoader.js';

const url = '/data/titanium_v2/prediction_intelligence';
const light = `${url}_light`;
const response = (body, status = 200) => ({ status, ok: status >= 200 && status < 300, text: async () => body });

function sha256Hex(buffer) {
  return createHash('sha256').update(buffer).digest('hex');
}

function makeSyntheticBundle({
  runId = 'Run_matches-to-predict_Synthetic___2026-12-20_08h00m00s',
  attemptId = 'risk_attempt_20261220T090000Z_12345678',
  matrixSha = 'a'.repeat(64),
  consolidationId = 'b'.repeat(64),
  p0AnalysisId = 'c'.repeat(64),
  p3GenerationId = 'd'.repeat(64),
  p1PublicationId = 'e'.repeat(64),
  docsByPath = {}
} = {}) {
  const common = {
    run_id: runId,
    p0_analysis_id: p0AnalysisId,
    p3_generation_id: p3GenerationId,
    attempt_id: attemptId,
    matrix_sha256: matrixSha
  };
  const encoded = new Map();
  const documents = {};
  for (const [relPath, payload] of Object.entries(docsByPath)) {
    const full = { ...common, ...payload };
    const buf = Buffer.from(JSON.stringify(full), 'utf8');
    encoded.set(relPath, buf);
    documents[relPath] = { bytes: buf.byteLength, sha256: sha256Hex(buf) };
  }
  const index = {
    schema_version: 'pi_light_web_index/1.0',
    ...common,
    consolidation_id: consolidationId,
    source_publications: { p1_publication_id: p1PublicationId },
    documents
  };
  const requests = [];
  const fetchFn = async reqPath => {
    const rel = reqPath.replace(/^\/synthetic\//, '');
    requests.push(rel);
    const buf = encoded.get(rel);
    if (!buf) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    };
  };
  const core = { runId, sessionId: runId, attemptId, sourceMatrixSha256: matrixSha };
  return { index, core, fetchFn, requests, common };
}

for (const [name, a, l] of [
  ['none', null, null],
  ['light', null, 'pi_light_web_index/1.0'],
  ['advanced', 'pi_run_consolidated_index/1.0', null],
  ['p0', 'prediction_analyst_index/1.0', null],
  ['both', 'pi_run_consolidated_index/1.0', 'pi_light_web_index/1.0']
]) {
  test(`discovery ${name}`, async () => {
    const result = await discoverPiDatasets(async path => {
      const schema = path.startsWith(light) ? l : a;
      return schema ? response(JSON.stringify({ schema_version: schema })) : response('', 404);
    });
    assert.equal(Boolean(result.advanced), Boolean(a));
    assert.equal(Boolean(result.light), Boolean(l));
  });
}

test('absent SPA fallback and invalid JSON remain distinct', async () => {
  const result = await discoverPiDatasets(async path =>
    path.startsWith(light) ? response('<!doctype html><html>') : response('bad json')
  );
  assert.equal(result.light, null);
  assert.match(result.advanced.error, /JSON invalide/);
});

test('Light detection does not wait for the historical endpoint', async () => {
  let release;
  const stalled = new Promise(resolve => {
    release = resolve;
  });
  const updates = [];
  const discovery = discoverPiDatasets(
    path => (path.startsWith(light) ? Promise.resolve(response('{"schema_version":"pi_light_web_index/1.0"}')) : stalled),
    (key, value) => updates.push([key, value])
  );
  await new Promise(resolve => setTimeout(resolve, 0));
  assert.equal(updates[0][0], 'light');
  assert.equal(updates[0][1].index.schema_version, 'pi_light_web_index/1.0');
  release(response('', 404));
  await discovery;
});

test('reference parser recognizes all four contractual forms including l5.*', () => {
  const eid = 'e' + '1'.repeat(24);
  assert.deepEqual(parseLightReference(eid), { kind: 'event', ref: eid, eventId: eid });
  assert.deepEqual(parseLightReference(`p0.${eid}`), { kind: 'p0', ref: `p0.${eid}`, eventId: eid });
  assert.deepEqual(parseLightReference(`hub.${eid}`), { kind: 'hub', ref: `hub.${eid}`, eventId: eid });
  assert.deepEqual(parseLightReference('l5.45bf0d43d100db116d5c98df'), {
    kind: 'fact',
    ref: 'l5.45bf0d43d100db116d5c98df',
    factType: 'l5',
    hash: '45bf0d43d100db116d5c98df',
    shard: 'catalogues/facts_4.json'
  });
  assert.equal(isLightReference('l5.cfa01f4bbf14572ba9878489'), true);
  assert.equal(isLightReference('total_context.98ba6fd9e350259bd00732be'), true);
  assert.equal(isLightReference('42b739789b0eeb9bc5a18cbd2056c997d61d7e7ea0bdb1509a4c4e71c146c4e6.0'), false);
  assert.equal(isLightReference('not_a_ref'), false);
});

test('Core identity validation enforces fail-closed rules and proven sessionId fallback', () => {
  const { index, core } = makeSyntheticBundle({
    docsByPath: {
      'run_summary.json': { schema_version: 'pi_light_web_summary/1.0' }
    }
  });
  assert.equal(validateLightIndex(index, core), index);
  // Valid sessionId fallback when firstPred.run_id is absent (derived from exact verified matrix file)
  assert.equal(validateLightIndex(index, { ...core, runId: '', sessionId: index.run_id }), index);
  // Conflicting runId vs sessionId must fail-closed
  assert.throws(
    () =>
      validateLightIndex(index, {
        ...core,
        runId: 'Run_other___2026-12-01_00h00m00s',
        sessionId: index.run_id
      }),
    /run_id/
  );
  assert.throws(
    () =>
      validateLightIndex(index, {
        ...core,
        runId: index.run_id,
        sessionId: 'Run_other___2026-12-01_00h00m00s'
      }),
    /run_id/
  );
  assert.throws(() => validateLightIndex(index, { ...core, runId: '', sessionId: '' }), /runId/);
  assert.throws(() => validateLightIndex(index, { ...core, attemptId: 'wrong' }), /attempt_id/);
  assert.throws(() => validateLightIndex(index, { ...core, attemptId: '' }), /attemptId/);
  assert.throws(() => validateLightIndex(index, { ...core, sourceMatrixSha256: '0'.repeat(64) }), /matrix_sha256/);
  assert.throws(() => validateLightIndex(index, { ...core, sourceMatrixSha256: null }), /sourceMatrixSha256/);
});

test('explicit error when crypto.subtle is unavailable without bypassing SHA-256', async () => {
  const { index, fetchFn } = makeSyntheticBundle({
    docsByPath: {
      'run_summary.json': { schema_version: 'pi_light_web_summary/1.0' }
    }
  });
  const client = createLightClient(index, { base: '/synthetic', fetchFn, cryptoFn: {} });
  await assert.rejects(client.load('run_summary.json'), /WebCrypto \(crypto\.subtle\) indisponible/);
});

test('hub.* resolves strictly from judgments.p1_comparison.events without substituting event.hub', async () => {
  const reviewedId = 'e' + '1'.repeat(24);
  const unreviewedId = 'e' + '2'.repeat(24);
  const { index, fetchFn } = makeSyntheticBundle({
    docsByPath: {
      'catalogues/judgments.json': {
        schema_version: 'pi_light_web_judgments/1.0',
        independent_arguments: {},
        comparisons: {},
        p1_comparison: {
          hub_binding: { attempt_id: 'risk_attempt_20261220T090000Z_12345678', status: 'VERIFIED_ATTEMPT' },
          events: {
            [reviewedId]: {
              hub: { validated_pool: { observed: true } },
              hub_event_link_status: 'MATCHED',
              independent_verdict: 'SUPPORTED',
              python_tier: 'STRONG_SUPPORT'
            }
          }
        }
      },
      'leagues/seriea.json': {
        schema_version: 'pi_light_web_league/1.0',
        league: 'SerieA',
        league_slug: 'seriea',
        match_count: 1,
        matches: [{ match_id: '20261220_A_B', matchup: 'A vs B' }],
        events: {
          [unreviewedId]: {
            identity: { event_id: unreviewedId, match_id: '20261220_A_B', market: 'TOTAL_CORNERS', team: null },
            hub: { validated_pool: { observed: true, must_not_leak: true } }
          }
        }
      }
    }
  });
  const client = createLightClient(index, { base: '/synthetic', fetchFn, cryptoFn: webcrypto });
  const found = await client.resolve(`hub.${reviewedId}`);
  assert.equal(found.available_in_p1_comparison, true);
  assert.equal(found.hub_event_link_status, 'MATCHED');
  assert.deepEqual(found.hub, { validated_pool: { observed: true } });

  const league = await client.load('leagues/seriea.json');
  const absent = await client.resolve(`hub.${unreviewedId}`, league.events, 'leagues/seriea.json');
  assert.equal(absent.available_in_p1_comparison, false);
  assert.equal(absent.hub, null);
  assert.equal(absent.hub_event_link_status, null);
  assert.equal(absent.hub_binding.status, 'VERIFIED_ATTEMPT');
});

test('P0 sealed fallback detection, absent data handling, cache isolation and error eviction', async () => {
  const bundleA = makeSyntheticBundle({
    consolidationId: '1'.repeat(64),
    p1PublicationId: null,
    docsByPath: {
      'run_summary.json': { schema_version: 'pi_light_web_summary/1.0', classification: 'ANALYTICAL_DECISION_SUPPORT_ONLY' },
      'discoveries.json': { schema_version: 'pi_light_web_discoveries/1.0', c_enabled: true, events: {} },
      'portfolio.json': {
        schema_version: 'pi_light_web_portfolio/1.0',
        assessment: { policy_verdict: 'NOT_EVALUABLE', reason: 'NO_EXPLICIT_SELECTION' },
        selected_ticket_ids: [],
        shared_bets: {},
        shared_matches: {},
        nested_exposures: [],
        builder_pair_conflicts: []
      }
    }
  });
  const bundleB = makeSyntheticBundle({
    consolidationId: '2'.repeat(64),
    p1PublicationId: 'f'.repeat(64),
    docsByPath: {
      'run_summary.json': { schema_version: 'pi_light_web_summary/1.0', classification: 'OTHER_CONSOLIDATION' }
    }
  });

  assert.equal(isP0SealedFallback(bundleA.index), true);
  assert.equal(isP0SealedFallback(bundleB.index), false);

  // Cache isolation across distinct clients/consolidations
  const clientA = createLightClient(bundleA.index, { base: '/synthetic', fetchFn: bundleA.fetchFn, cryptoFn: webcrypto });
  const clientB = createLightClient(bundleB.index, { base: '/synthetic', fetchFn: bundleB.fetchFn, cryptoFn: webcrypto });
  const sumA = await clientA.load('run_summary.json');
  const sumB = await clientB.load('run_summary.json');
  assert.equal(sumA.classification, 'ANALYTICAL_DECISION_SUPPORT_ONLY');
  assert.equal(sumB.classification, 'OTHER_CONSOLIDATION');

  // Failed request is evicted from cache and subsequent retry succeeds
  let attempt = 0;
  const flakyFetch = async reqPath => {
    attempt += 1;
    if (attempt === 1) return { ok: false, status: 503, arrayBuffer: async () => new ArrayBuffer(0) };
    return bundleA.fetchFn(reqPath);
  };
  const retryClient = createLightClient(bundleA.index, { base: '/synthetic', fetchFn: flakyFetch, cryptoFn: webcrypto });
  await assert.rejects(retryClient.load('discoveries.json'), /HTTP 503/);
  const disc = await retryClient.load('discoveries.json');
  assert.deepEqual(disc.events, {});
  assert.equal(attempt, 2);
});

test('Team Statistics 1.2 synthetic fixture (84 events/full match) and partial population compatibility', async () => {
  const grids = {
    TEAM_SOT: [4.5, 5.5, 6.5, 7.5],
    TEAM_CORNERS: [4.5, 5.5, 6.5, 7.5],
    TEAM_SHOTS: [10.5, 12.5, 14.5, 16.5],
    TEAM_THROWS: [12.5, 14.5, 16.5, 18.5, 20.5, 22.5, 24.5, 26.5, 28.5]
  };
  const eventsFull = {};
  let seq = 0;
  for (const [market, lines] of Object.entries(grids)) {
    for (const [side, team] of [['HOME', 'Alpha FC'], ['AWAY', 'Beta United']]) {
      for (const line of lines) {
        for (const direction of ['OVER', 'UNDER']) {
          seq += 1;
          const id = 'e' + seq.toString(16).padStart(24, '0');
          eventsFull[id] = {
            identity: {
              definition: 'TITANIUM_NATIVE',
              event_id: id,
              match_id: '20261220_ALPHAFC_BETAUNITED',
              league: 'PremierLeague',
              market,
              side,
              team,
              direction,
              line,
              period: 'REGULATION'
            },
            prediction: { probability: 0.61, probabilistic_stage: 'V9_B1_POISSON', origin: 'NATIVE' },
            analyst_python: { qualitative_tier: 'STRONG_SUPPORT' },
            analyst_ai: { coverage: 'NOT_REVIEWED', effective_verdict: null },
            native_admission: 'EXACT_EVENT_NOT_ADMITTED',
            admitted: false,
            alternatives: { line_group: `${market}_${side}`, comparisons: [], preference: null }
          };
        }
      }
    }
  }
  assert.equal(Object.keys(eventsFull).length, 84);

  // Partial league with only 2 events proves 84 is never enforced as a universal constraint
  const partialIds = Object.keys(eventsFull).slice(0, 2);
  const eventsPartial = Object.fromEntries(partialIds.map(id => [id, eventsFull[id]]));

  const { index, core, fetchFn, requests } = makeSyntheticBundle({
    docsByPath: {
      'leagues/premierleague.json': {
        schema_version: 'pi_light_web_league/1.0',
        league: 'PremierLeague',
        league_slug: 'premierleague',
        match_count: 1,
        matches: [{ match_id: '20261220_ALPHAFC_BETAUNITED', matchup: 'Alpha FC vs Beta United' }],
        events: eventsFull
      },
      'leagues/laliga.json': {
        schema_version: 'pi_light_web_league/1.0',
        league: 'LaLiga',
        league_slug: 'laliga',
        match_count: 1,
        matches: [{ match_id: '20261220_ALPHAFC_BETAUNITED', matchup: 'Alpha FC vs Beta United' }],
        events: eventsPartial
      }
    }
  });
  validateLightIndex(index, core);
  const client = createLightClient(index, { base: '/synthetic', fetchFn, cryptoFn: webcrypto });

  const fullLeague = await client.load('leagues/premierleague.json');
  assert.equal(Object.keys(fullLeague.events).length, 84);
  const sot75 = Object.values(fullLeague.events).filter(e => e.identity.market === 'TEAM_SOT' && e.identity.line === 7.5);
  const corners75 = Object.values(fullLeague.events).filter(e => e.identity.market === 'TEAM_CORNERS' && e.identity.line === 7.5);
  assert.equal(sot75.length, 4);
  assert.equal(corners75.length, 4);

  // Line group siblings preserve all lines without capping to 3
  const throwsSample = Object.values(fullLeague.events).find(e => e.identity.market === 'TEAM_THROWS' && e.identity.side === 'HOME');
  const throwsSiblings = getEventLineGroupSiblings(fullLeague.events, throwsSample);
  assert.equal(throwsSiblings.length, 18); // 9 lines x 2 directions

  // Cross-league resolution loads only requested target league
  const crossId = partialIds[1];
  const resolvedCross = await client.resolve(crossId, {}, 'leagues/laliga.json');
  assert.equal(resolvedCross.identity.event_id, crossId);
  assert.deepEqual(requests, ['leagues/premierleague.json', 'leagues/laliga.json']);

  // Visual display meta distinguishes team-level vs match-level events
  assert.equal(getEventDisplayMeta(sot75[0], 'Alpha FC vs Beta United').isTeamEvent, true);
  const matchLevelMeta = getEventDisplayMeta(
    { identity: { match_id: '20261220_A_B', market: 'TOTAL_CORNERS', team: null, direction: 'OVER', line: 9.5, side: 'MATCH' } },
    'Alpha FC vs Beta United'
  );
  assert.equal(matchLevelMeta.isTeamEvent, false);
  assert.equal(matchLevelMeta.title, 'Alpha FC vs Beta United · TOTAL_CORNERS');
});

test('real dataset integrity, selective loading, l5.*, lanes.json, ticket joins and cross-league resolution', async t => {
  const root = 'public/data/titanium_v2/prediction_intelligence_light/';
  let index;
  try {
    index = JSON.parse(await readFile(root + 'index.json'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      t.skip('publication Light absente');
      return;
    }
    throw error;
  }
  assert.ok(['pi_light_web_index/1.0', 'pi_light_web_index/1.1'].includes(index.schema_version));
  const core = {
    runId: index.run_id,
    sessionId: index.run_id,
    attemptId: index.attempt_id,
    sourceMatrixSha256: index.matrix_sha256
  };
  validateLightIndex(index, core);
  assert.throws(() => validateLightIndex(index, { ...core, attemptId: 'wrong' }), /attempt_id/);
  assert.throws(
    () =>
      validateLightIndex(
        { ...index, documents: { ...index.documents, '../unsafe': { bytes: 1, sha256: '0'.repeat(64) } } },
        core
      ),
    /descripteur/
  );

  const requests = [];
  const diskFetch = async path => {
    const file = path.slice('/light/'.length);
    requests.push(file);
    const b = await readFile(root + file);
    return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) };
  };
  const client = createLightClient(index, { base: '/light', fetchFn: diskFetch, cryptoFn: webcrypto });

  // Entry screen selective load: summary + coverage only (0 leagues, 0 fact shards)
  const summary = await client.load('run_summary.json');
  const coverage = await client.load('coverage.json');
  assert.equal(summary.run_id, index.run_id);
  await client.load('run_summary.json');
  assert.deepEqual(requests, ['run_summary.json', 'coverage.json']);

  // Reviewed league hints are computed without loading any league files
  const hints = getReviewedLeaguePaths(index, coverage);
  assert.ok(hints.length > 0);
  assert.equal(requests.filter(x => x.startsWith('leagues/')).length, 0);

  // Tickets + lanes joins preserve unique ticket identity across lanes A and B
  const tickets = await client.load('tickets.json');
  const lanes = await client.load('catalogues/lanes.json');
  const ticketIndexes = buildTicketIndexes(tickets, lanes);
  assert.equal(ticketIndexes.ticketsById.size, tickets.items.length);
  assert.ok(ticketIndexes.laneCounts.a > 0);
  assert.ok(Array.isArray(lanes.ordered_bet_ids.a) && lanes.ordered_bet_ids.a.length > 0);

  // Load one reviewed league and verify event, p0.*, hub.*, l5.* and ticket joins
  const primaryLeaguePath = hints[0].path;
  const league = await client.load(primaryLeaguePath);
  const withL5 = Object.entries(league.events).find(([, e]) => typeof e.evidence?.l5 === 'string');
  assert.ok(withL5, 'expected event with l5.* evidence');
  const [l5EventId, l5Event] = withL5;
  assert.equal(isLightReference(l5Event.evidence.l5), true);
  assert.deepEqual(await client.resolve(l5EventId, league.events), l5Event);
  assert.deepEqual((await client.resolve(`p0.${l5EventId}`, {}, primaryLeaguePath)).analyst_python, l5Event.analyst_python);

  const l5Fact = await client.resolve(l5Event.evidence.l5);
  assert.ok(l5Fact && typeof l5Fact === 'object');
  const expectedShard = `catalogues/facts_${l5Event.evidence.l5.split('.')[1][0]}.json`;
  assert.ok(requests.includes(expectedShard));
  assert.equal(requests.filter(x => x.startsWith('catalogues/facts_')).length, 1);

  // Verify hub.* resolution on a real p1_comparison event
  const judgments = await client.load('catalogues/judgments.json');
  const firstP1Id = Object.keys(judgments.p1_comparison?.events || {})[0];
  assert.ok(firstP1Id);
  const hubResolved = await client.resolve(`hub.${firstP1Id}`);
  assert.equal(hubResolved.available_in_p1_comparison, true);
  assert.ok(hubResolved.hub_binding?.status);

  // Verify candidate_id -> bet_ids and selected_ticket_ids -> tickets.items[] joins on an admitted event
  const admittedEntry = Object.entries(league.events).find(([, e]) => e.admitted && e.selected_ticket_ids?.length > 0);
  if (admittedEntry) {
    const join = getEventTicketJoin(admittedEntry[1], ticketIndexes);
    assert.ok(join.selectedTickets.every(item => item.ticket !== null));
    if (join.candidateId) {
      assert.ok(join.candidateTickets.length > 0);
      assert.ok(join.laneEntries.length > 0);
    }
  }

  // Verify cross-league event resolution when a second reviewed league exists
  if (hints.length > 1) {
    const secondLeaguePath = hints[1].path;
    const secondLeague = await client.load(secondLeaguePath);
    const secondEventId = Object.keys(secondLeague.events)[0];
    const resolvedAcross = await client.resolve(secondEventId, {}, secondLeaguePath);
    assert.equal(resolvedAcross.identity.event_id, secondEventId);
  }

  await assert.rejects(client.load('../index.json'), /non déclaré/);
  const bad = createLightClient(index, {
    base: '/light',
    cryptoFn: webcrypto,
    fetchFn: async () => ({ ok: true, arrayBuffer: async () => new Uint8Array(1).buffer })
  });
  await assert.rejects(bad.load('run_summary.json'), /taille incorrecte/);
});

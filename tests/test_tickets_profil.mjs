import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildProfileCatalog, classifyProfileMarket, computeTicketWhatIfCounts, filterTickets, ticketPassesFilters, INITIAL_TICKET_FILTERS } from '../src/utils/ticketFilters.js';
import { assignHumanTicketIds } from '../src/utils/ticketIdentifier.js';
import { loadProfileTickets } from '../src/utils/titaniumLoader.js';

const assembled = JSON.parse(fs.readFileSync('public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json'));
const source = JSON.parse(fs.readFileSync('public/data/titanium_v2/tickets/TICKETS_PROFILS_V2.json'));
const classic = assignHumanTicketIds(assembled.tickets).tickets;

test('catalogue Profil conserve identités, appartenances et valeurs', () => {
  const catalog = buildProfileCatalog(source, classic);
  assert.equal(catalog.length, new Set(source.tickets.map(t => t.ticket_id)).size);
  const index = new Map(catalog.map(t => [t.ticket_id, t]));
  const classicIndex = new Map(classic.map(t => [t.ticket_id, t]));
  for (const t of catalog) {
    assert.equal(t.human_id, classicIndex.get(t.ticket_id)?.human_id);
    assert.deepEqual(t.metrics, source.tickets.find(x => x.ticket_id === t.ticket_id).metrics);
  }
  for (const r of source.profile_results) {
    if (r.ticket_id && index.has(r.ticket_id) && r.profile) assert.ok(index.get(r.ticket_id).profileMemberships.some(p => p.code === r.profile));
  }
  for (const original of source.tickets) {
    const actual = index.get(original.ticket_id);
    for (const scope of original.matched_scopes || []) assert.ok(actual.matched_scopes.includes(scope));
  }
  assert.equal(filterTickets(catalog, { ...INITIAL_TICKET_FILTERS, maxLegs: null }).length, catalog.length);
  assert.equal(classifyProfileMarket({ family_code: 'TSTAT' }), 'TEAM_STAT');
});

test('chargement différé, cache, absence et refus provenance', async () => {
  let calls = 0;
  const fetchFn = async () => { calls++; return { ok: true, json: async () => source }; };
  const args = { runId: source.run_id, sourceMatrix: source.source_matrix, attemptId: source.attempt_id, path: '/test-profile', fetchFn };
  assert.equal(calls, 0);
  assert.equal(await loadProfileTickets(args), source);
  assert.equal(await loadProfileTickets(args), source);
  assert.equal(calls, 1);
  await assert.rejects(loadProfileTickets({ ...args, runId: 'wrong' }), /Provenance/);
  assert.equal(await loadProfileTickets({ ...args, path: null }), null);
  assert.equal(await loadProfileTickets({ ...args, path: '/missing-profile', fetchFn: async () => ({ status: 404, ok: false }) }), null);
});

test('compteurs du tiroir suivent la population Profil et les filtres actifs', () => {
  const catalog = buildProfileCatalog(source, classic);
  const filters = { ...INITIAL_TICKET_FILTERS, maxLegs: null };
  const counts = computeTicketWhatIfCounts(catalog, filters, 'structure', ['ALL', 'SINGLES', 'COMBOS']);
  assert.equal(counts.ALL, catalog.length);
  assert.equal(counts.SINGLES, filterTickets(catalog, { ...filters, structure: 'SINGLES' }).length);
  assert.equal(counts.COMBOS, filterTickets(catalog, { ...filters, structure: 'COMBOS' }).length);
  const profile = catalog.flatMap(ticket => ticket.profileMemberships)[0]?.code;
  assert.ok(profile);
  const pool = catalog.filter(ticket => ticket.profileMemberships.some(member => member.code === profile));
  const active = { ...filters, structure: 'SINGLES' };
  const filteredCounts = computeTicketWhatIfCounts(pool, active, 'structure', ['ALL', 'SINGLES', 'COMBOS']);
  assert.equal(filteredCounts.ALL, pool.length);
  assert.equal(filteredCounts.SINGLES, filterTickets(pool, active).length);
  assert.equal(filteredCounts.COMBOS, filterTickets(pool, { ...filters, structure: 'COMBOS' }).length);
});

test('minimum indisponible reste visible sans seuil et ne satisfait pas un seuil Profil', () => {
  for (const minimum of [null, undefined, 'NOT_AVAILABLE']) {
    const raw = { ticket_id: 'P', product_code: 'SINGLE_1', legs: [{}],
      metrics: { leg_count: 1, min_leg_model_probability: minimum, mean_leg_model_probability: 0.9 } };
    const [profile] = buildProfileCatalog({ tickets: [raw], profile_results: [] });
    const base = { ...INITIAL_TICKET_FILTERS, maxLegs: null };
    assert.equal(profile.metrics.min_leg_model_probability, minimum);
    assert.equal(ticketPassesFilters(profile, base), true);
    assert.equal(ticketPassesFilters(profile, { ...base, minProbThreshold: 0.8 }), false);
    assert.equal(computeTicketWhatIfCounts([profile], base, 'minProbThreshold', [0, 0.8])[0.8], 0);
    if (minimum == null) assert.equal(ticketPassesFilters(raw, { ...base, minProbThreshold: 0.8 }), true);
  }
});

test('identifiants communs préservés et identifiants Profil exclusifs sans collision', () => {
  const classic = [
    { ticket_id: 'A', product_code: 'SINGLE_1', human_id: 'SINGLE-001' },
    { ticket_id: 'B', product_code: 'SINGLE_1', human_id: 'SINGLE-003' }
  ];
  const data = { tickets: [
    { ticket_id: 'A', product_code: 'SINGLE_1' },
    { ticket_id: 'C', product_code: 'SINGLE_1' },
    { ticket_id: 'D', product_code: 'SINGLE_1' }
  ], profile_results: [] };
  const first = buildProfileCatalog(data, classic);
  assert.deepEqual(first.map(t => t.human_id), ['SINGLE-001', 'SPECIAL~C', 'SPECIAL~D']);
  assert.deepEqual(buildProfileCatalog(data, classic).map(t => t.human_id), first.map(t => t.human_id));
  assert.deepEqual(first.map(t => t.ticket_id), ['A', 'C', 'D']);
});

test('tentatives isolées et provenance indéterminée distincte de l’absence', async () => {
  let calls = 0;
  const first = { run_id: 'run-rework', source_matrix: 'matrix-rework', attempt_id: 'attempt-1', tickets: [], profile_results: [] };
  const second = { ...first, attempt_id: 'attempt-2' };
  let served = first;
  const fetchFn = async () => { calls++; return { ok: true, json: async () => served }; };
  const args = { runId: first.run_id, sourceMatrix: first.source_matrix, path: '/rework-profiles', fetchFn };
  assert.equal(await loadProfileTickets({ ...args, attemptId: 'attempt-1' }), first);
  served = second;
  assert.equal(await loadProfileTickets({ ...args, attemptId: 'attempt-2' }), second);
  assert.equal(await loadProfileTickets({ ...args, attemptId: 'attempt-1' }), first);
  assert.equal(calls, 2);
  await assert.rejects(loadProfileTickets({ ...args, attemptId: 'attempt-3' }), { code: 'PROFILE_PROVENANCE_MISMATCH' });
  await assert.rejects(loadProfileTickets(args), { code: 'PROFILE_PROVENANCE_INDETERMINATE' });
  served = { ...second, attempt_id: null };
  await assert.rejects(loadProfileTickets({ ...args, path: '/missing-attempt', attemptId: 'attempt-2' }), { code: 'PROFILE_PROVENANCE_INDETERMINATE' });
  assert.equal(await loadProfileTickets({ ...args, attemptId: undefined, path: '/missing-export', fetchFn: async () => ({ status: 404, ok: false }) }), null);
  assert.equal(await loadProfileTickets({ ...args, attemptId: undefined, path: null }), null);
});


test('Team: disciplines, affiliations et identités conservées après normalisation', () => {
  const raw = source.tickets;
  const snapshot = JSON.stringify(source);
  const catalog = buildProfileCatalog(source, classic);
  const ids = list => new Set(list.map(t => t.ticket_id));
  const bets = list => new Set(list.flatMap(t => (t.legs || []).map(l => l.Bet_ID)));
  assert.deepEqual(ids(catalog), ids(raw));
  assert.deepEqual(bets(catalog), bets(raw));
  const base = { ...INITIAL_TICKET_FILTERS, maxLegs: null };
  assert.deepEqual(ids(filterTickets(catalog, base)), ids(raw));
  assert.deepEqual(bets(filterTickets(catalog, base)), bets(raw));
  for (const market of ['TEAM_CORNERS', 'TEAM_SOT', 'TEAM_SHOTS', 'TEAM_THROWS']) {
    const expected = catalog.filter(t => t.legs.some(l => l.team_stat?.market_type === market));
    const filters = { ...base, selectedMarketFamilies: ['TEAM_STAT'], selectedSubMarkets: [market] };
    const result = filterTickets(catalog, filters);
    assert.deepEqual(ids(result), ids(expected));
    assert.equal(computeTicketWhatIfCounts(catalog, { ...base, selectedMarketFamilies: ['TEAM_STAT'] }, 'selectedSubMarkets', [market])[market], expected.length);
    for (const t of result) assert.deepEqual(t.profileMemberships, catalog.find(x => x.ticket_id === t.ticket_id).profileMemberships);
  }
  assert.equal(JSON.stringify(source), snapshot);
});

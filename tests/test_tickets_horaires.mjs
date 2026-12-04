import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildHourlyCatalog, buildProfileCatalog, ticketPassesFilters, filterTickets, INITIAL_TICKET_FILTERS, computeTicketWhatIfCounts } from '../src/utils/ticketFilters.js';
import { assignHumanTicketIds } from '../src/utils/ticketIdentifier.js';
import { loadHourlyTickets } from '../src/utils/titaniumLoader.js';

const assembled = JSON.parse(fs.readFileSync('public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json'));
const source = JSON.parse(fs.readFileSync('public/data/titanium_v2/tickets/TICKETS_HORAIRES_V2.json'));
const classic = assignHumanTicketIds(assembled.tickets).tickets;
const scope = (code, date = '2026-01-01') => ({ code, local_date: date, scope_value: `${date}:${code}` });
const ticket = id => ({ ticket_id: id, product_code: 'SINGLE_1', legs: [{}], metrics: { leg_count: 1, min_leg_model_probability: null, mean_leg_model_probability: 0.9 } });
const result = (id, code = 'NIGHT') => ({ status: 'PROPOSED', ticket: ticket(id), scope: scope(code) });

// The operational export changes between publications; compare identities and scopes,
// while the fixtures below pin deterministic deduplication and filtering behaviour.
test('export horaire réel : propositions admissibles, plafonds et affiliations conservés', () => {
  for (const key of ['run_id', 'attempt_id', 'source_matrix']) {
    assert.equal(typeof source[key], 'string');
    assert.ok(source[key].trim());
    assert.equal(source[key], assembled.metadata[key]);
  }
  const proposed = source.results.filter(r => r.status === 'PROPOSED');
  const expected = new Map();
  const scopeProducts = new Map();
  for (const r of proposed) {
    assert.equal(typeof r.ticket?.ticket_id, 'string');
    assert.ok(r.ticket.ticket_id.trim());
    assert.equal(typeof r.scope?.code, 'string');
    assert.equal(typeof r.scope?.scope_value, 'string');
    const memberships = expected.get(r.ticket.ticket_id) || new Map();
    memberships.set(r.scope.scope_value, {
      code: r.scope.code, local_date: r.scope.local_date, scope_value: r.scope.scope_value,
    });
    expected.set(r.ticket.ticket_id, memberships);
    const key = JSON.stringify([r.scope.scope_value, r.product_code]);
    scopeProducts.set(key, (scopeProducts.get(key) || 0) + 1);
  }
  const budget = source.search_budget;
  for (const key of ['max_tickets', 'max_tickets_per_scope_product']) {
    assert.ok(Number.isInteger(budget[key]) && budget[key] > 0);
  }
  assert.ok(proposed.length <= budget.max_tickets);
  for (const count of scopeProducts.values()) assert.ok(count <= budget.max_tickets_per_scope_product);
  const catalog = buildHourlyCatalog(source, classic);
  const ids = tickets => new Set(tickets.map(t => t.ticket_id));
  assert.equal(catalog.length, expected.size);
  assert.deepEqual(ids(catalog), new Set(expected.keys()));
  const byClassic = new Map(classic.map(t => [t.ticket_id, t.human_id]));
  for (const t of catalog) {
    assert.deepEqual(new Map(t.hourlyMemberships.map(m => [m.scope_value, m])), expected.get(t.ticket_id));
    assert.equal(t.hourlyMemberships.length, expected.get(t.ticket_id).size);
    if (byClassic.has(t.ticket_id)) assert.equal(t.human_id, byClassic.get(t.ticket_id));
  }
  assert.deepEqual(ids(filterTickets(catalog, { ...INITIAL_TICKET_FILTERS, maxLegs: null })), new Set(expected.keys()));
});

test('identités communes, stables, injectives et fenêtres multiples', () => {
  const c = [{ ...ticket('A'), human_id: 'SINGLE-001' }];
  const hourly = { results: [result('A'), result('C'), result('D'), result('C', 'LATE_MORNING'), { status: 'NOT_BUILT', ticket: null, scope: scope('NOON') }, { status: 'SEARCH_INCOMPLETE', ticket: null, scope: scope('NOON') }] };
  const h = buildHourlyCatalog(hourly, c);
  assert.equal(h.length, 3);
  assert.deepEqual(new Set(h.map(t => t.ticket_id)), new Set(['A', 'C', 'D']));
  assert.equal(filterTickets(h, { ...INITIAL_TICKET_FILTERS, maxLegs: null }).length, 3);
  const p = buildProfileCatalog({ tickets: [ticket('D'), ticket('C'), ticket('A')], profile_results: [] }, c);
  const ids = Object.fromEntries(h.map(t => [t.ticket_id, t.human_id]));
  assert.equal(ids.A, 'SINGLE-001');
  assert.equal(new Set(h.map(t => t.human_id)).size, h.length);
  assert.deepEqual(Object.fromEntries(p.map(t => [t.ticket_id,t.human_id])), ids);
  assert.deepEqual(Object.fromEntries(buildHourlyCatalog({ results: [...hourly.results].reverse() }, c).map(t => [t.ticket_id,t.human_id])), ids);
  assert.equal(h.find(t => t.ticket_id === 'C').hourlyMemberships.length, 2);
  assert.deepEqual(new Set(h.flatMap(t => t.hourlyMemberships.map(m => m.code))), new Set(['NIGHT','LATE_MORNING']));
  assert.equal(h.find(t => t.ticket_id === 'C').ticket_id, 'C');
});

test('valeurs indisponibles et compteurs après sélection', () => {
  for (const minimum of [null, undefined, 'NOT_AVAILABLE']) {
    const r = result('C'); r.ticket.metrics.min_leg_model_probability = minimum;
    const [t] = buildHourlyCatalog({ results: [r] });
    const f = { ...INITIAL_TICKET_FILTERS, maxLegs: null };
    assert.equal(t.metrics.min_leg_model_probability, minimum);
    assert.equal(ticketPassesFilters(t, f), true);
    assert.equal(ticketPassesFilters(t, { ...f, minProbThreshold: 0.8 }), false);
    assert.equal(computeTicketWhatIfCounts([t], f, 'minProbThreshold', [0, 0.8])[0.8], 0);
  }
});

test('chargement tardif, tentatives isolées, provenance et absence', async () => {
  let calls = 0; let data = { run_id:'r', attempt_id:'a', source_matrix:'m', results: [] };
  const fetchFn = async () => { calls++; return { ok:true, json:async()=>data }; };
  const args = {runId:'r', attemptId:'a', sourceMatrix:'m', path:'/hour-test', fetchFn};
  assert.equal(calls, 0); await loadHourlyTickets(args); await loadHourlyTickets(args); assert.equal(calls, 1);
  data = { ...data, attempt_id:'b' }; await loadHourlyTickets({...args, attemptId:'b'}); assert.equal(calls,2);
  await assert.rejects(loadHourlyTickets({...args, attemptId:'c'}), {code:'HOURLY_PROVENANCE_MISMATCH'});
  await assert.rejects(loadHourlyTickets({...args, attemptId:undefined}), {code:'HOURLY_PROVENANCE_INDETERMINATE'});
  assert.equal(await loadHourlyTickets({...args, path:null}), null);
  assert.equal(await loadHourlyTickets({...args, path:'/hour-missing', fetchFn:async()=>({ok:false,status:404})}), null);
});


test('Team: disciplines, affiliations et identités conservées après normalisation', () => {
  const raw = source.results.filter(r => r.status === 'PROPOSED').map(r => r.ticket);
  const snapshot = JSON.stringify(source);
  const catalog = buildHourlyCatalog(source, classic);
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
    for (const t of result) assert.deepEqual(t.hourlyMemberships, catalog.find(x => x.ticket_id === t.ticket_id).hourlyMemberships);
  }
  assert.equal(JSON.stringify(source), snapshot);
});

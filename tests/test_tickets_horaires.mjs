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

test('export horaire réel : tous les tickets construits uniques et identifiants Classic conservés', () => {
  const proposed = source.results.filter(r => r.status === 'PROPOSED');
  const catalog = buildHourlyCatalog(source, classic);
  assert.equal(catalog.length, new Set(proposed.map(r => r.ticket.ticket_id)).size);
  assert.equal(catalog.length, 500);
  const byClassic = new Map(classic.map(t => [t.ticket_id, t.human_id]));
  for (const t of catalog) if (byClassic.has(t.ticket_id)) assert.equal(t.human_id, byClassic.get(t.ticket_id));
  assert.equal(filterTickets(catalog, { ...INITIAL_TICKET_FILTERS, maxLegs: null }).length, 500);
});

test('identités communes, stables, injectives et fenêtres multiples', () => {
  const c = [{ ...ticket('A'), human_id: 'SINGLE-001' }];
  const hourly = { results: [result('A'), result('C'), result('D'), result('C', 'LATE_MORNING'), { status: 'NOT_BUILT', ticket: null, scope: scope('NOON') }, { status: 'SEARCH_INCOMPLETE', ticket: null, scope: scope('NOON') }] };
  const h = buildHourlyCatalog(hourly, c);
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

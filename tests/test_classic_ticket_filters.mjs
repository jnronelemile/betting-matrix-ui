import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  INITIAL_TICKET_FILTERS, filterTickets, filterFinalPicks, INITIAL_PICKS_FILTERS,
  computeTicketWhatIfCounts, classifyMarketLeg, classifyProfileMarket,
  canonicalMarketFamily, MARKET_SUBDISCIPLINES, legMatchesUnifiedCriteria
} from '../src/utils/ticketFilters.js';
import { assignHumanTicketIds, getTicketFamilyMeta } from '../src/utils/ticketIdentifier.js';
import { validateAssembledTickets, loadTitaniumV2Session } from '../src/utils/titaniumLoader.js';

const read = relative => JSON.parse(fs.readFileSync(new URL(relative, import.meta.url)));
const current = read('../public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json');
const SESSION = 'Run_matches-to-predict_Test___2026-11-04_10h04m16s';
const MATRIX = `${SESSION}_VALUE_BETTING_MATRIX_2026-11-04_10h07m50s.json`;
const leg = (n, overrides = {}) => ({ Bet_ID: `BET_${n}`, Match_ID: `MATCH_${n}`, Match: `Home ${n} vs Away ${n}`,
  League: 'BrazilianSerieA', Match_Date: '2026-11-04', Type: 'TEAM_GOALS', Marche: 'OVER 1.5',
  run_id: SESSION, session_id: SESSION, source_matrix: MATRIX, ...overrides });
// Controlled legacy fixture: categories, variants and an explicit 13-leg ticket.
const legacy = {
  A1: { categorie: 'A', legs: [leg(1), leg(2)] },
  B4_PROFOND: { categorie: 'B', legs: Array.from({ length: 13 }, (_, i) => leg(i + 3)) },
  C: { categorie: 'C', variantes: [
    { legs: [leg(16, { League: 'LaLiga' }), leg(17, { League: 'LaLiga' })] },
    { legs: [leg(18, { Match_Date: '2026-11-05' }), leg(19, { Match_Date: '2026-11-05' })] }
  ] }
};
function normalize(payload) {
  if (Array.isArray(payload.tickets)) return assignHumanTicketIds(payload.tickets).tickets;
  return assignHumanTicketIds(Object.entries(payload).flatMap(([key, category]) =>
    (category.variantes || [category]).map((ticket, index) => ({ ...ticket,
      ticket_id: category.variantes ? `${key}_v${index}` : key,
      product_code: category.categorie, metrics: { leg_count: ticket.legs.length } })))).tickets;
}
const ids = tickets => new Set(tickets.map(t => t.ticket_id));
const bets = tickets => new Set(tickets.flatMap(t => t.legs.map(l => l.Bet_ID)));
const tickets = normalize(legacy);
const noLimit = { ...INITIAL_TICKET_FILTERS, maxLegs: null };

test('legacy: variantes, identités, plafond explicite et formats inconnus préservés', () => {
  assert.deepEqual(ids(tickets), new Set(['A1', 'B4_PROFOND', 'C_v0', 'C_v1']));
  assert.equal(INITIAL_TICKET_FILTERS.maxLegs, 12);
  assert.equal(filterTickets(tickets).length, 3);
  assert.equal(filterTickets(tickets, noLimit).length, 4);
  assert.equal(getTicketFamilyMeta('B').code, 'B');
  assert.equal(getTicketFamilyMeta('B').isKnown, true);
  assert.equal(getTicketFamilyMeta('B').shortLabel, 'Cat. B');
  assert.equal(filterTickets(tickets, { ...noLimit, structure: 'SINGLES' }).length, 0);
  assert.equal(filterTickets(tickets, { ...noLimit, structure: 'COMBOS' }).length, 4);
});

test('legacy: catégories, ligues, dates et compteurs what-if restent cohérents', () => {
  const counts = computeTicketWhatIfCounts(tickets, noLimit, 'productCode', ['ALL', 'A', 'B', 'C']);
  assert.deepEqual(counts, { ALL: 4, A: 1, B: 1, C: 2 });
  assert.equal(filterTickets(tickets, { ...noLimit, productCode: 'C', selectedLeagues: ['LaLiga'] }).length, 1);
  assert.equal(filterTickets(tickets, { ...noLimit, productCode: 'C', selectedDate: '2026-11-05' }).length, 1);
  assert.equal(filterTickets(tickets, { ...noLimit, selectedMarketFamilies: ['TEAM_GOALS'], selectedDate: '2026-11-04' }).length, 3);
  assert.equal(filterTickets(tickets, { ...noLimit, selectedLeagues: ['BrazilianSerieA'], selectedMarketFamilies: ['TEAM_GOALS'], selectedDate: '2026-11-04' }).length, 2);
});

test('legacy: provenance exhaustive sur jambes directes et variantes, sans mutation', () => {
  const snapshot = JSON.stringify(legacy);
  const validate = data => validateAssembledTickets(data, SESSION, SESSION, MATRIX);
  const result = validate(legacy);
  assert.equal(result.valid, true);
  assert.equal(result.format, 'legacy_categories');
  assert.equal(result.categoriesCount, 3);
  assert.equal(result.legsCount, 19);
  assert.equal(result.runId, SESSION);
  assert.equal(result.sourceMatrix, MATRIX);
  assert.equal(validateAssembledTickets(legacy, 'OTHER', 'OTHER', MATRIX).valid, false);
  assert.equal(validateAssembledTickets(legacy, SESSION, SESSION, 'OTHER.json').valid, false);
  for (const mutate of [
    x => { delete x.A1.legs[0].run_id; delete x.A1.legs[0].session_id; },
    x => { delete x.A1.legs[0].source_matrix; },
    x => { x.A1.legs[0].session_id = 'OTHER'; },
    x => { x.B4_PROFOND.legs[5].source_matrix = 'OTHER'; },
    x => { x.C.variantes[1].legs[0].run_id = 'OTHER'; x.C.variantes[1].legs[0].session_id = 'OTHER'; },
    x => { x.C.variantes[0].legs = []; }
  ]) {
    const clone = structuredClone(legacy); mutate(clone); assert.equal(validate(clone).valid, false);
  }
  assert.equal(JSON.stringify(legacy), snapshot);
});

test('V2 courant: six formats, identités et population avant filtrage intacts', () => {
  const catalog = normalize(current);
  assert.deepEqual(ids(catalog), ids(current.tickets));
  assert.deepEqual(bets(catalog), bets(current.tickets));
  assert.deepEqual(ids(filterTickets(catalog)), ids(catalog));
  assert.deepEqual(new Set(catalog.map(t => t.product_code)), new Set(['SINGLE_1', 'MICRO_2', 'CORE_3', 'CORE_4', 'STANDARD_5_8', 'EXTENDED_9_PLUS']));
  const counts = computeTicketWhatIfCounts(catalog, INITIAL_TICKET_FILTERS, 'productCode', ['ALL', ...new Set(catalog.map(t => t.product_code))]);
  assert.equal(counts.ALL, catalog.length);
  for (const code of new Set(catalog.map(t => t.product_code))) {
    assert.equal(counts[code], filterTickets(catalog, { ...INITIAL_TICKET_FILTERS, productCode: code }).length);
    assert.equal(getTicketFamilyMeta(code).isKnown, true);
  }
  assert.equal(validateAssembledTickets(current, current.metadata.run_id, current.metadata.run_id, current.metadata.source_matrix).valid, true);
  assert.equal(validateAssembledTickets({ ...current, metadata: { ...current.metadata, run_id: 'OTHER' } }, current.metadata.run_id, current.metadata.run_id, current.metadata.source_matrix).valid, false);
  assert.equal(validateAssembledTickets({ tickets: [] }, SESSION, SESSION, MATRIX).valid, false);
});

test('loader: legacy contrôlé et V2 courant, indexation inTickets préservée', async () => {
  for (const payload of [legacy, current]) {
    const r = payload.metadata?.run_id || SESSION;
    const m = payload.metadata?.source_matrix || MATRIX;
    const l = normalize(payload)[0].legs[0];
    const routes = { [`/data/titanium_v2/predictions/${m}`]: [{ run_id: r, Match_ID: l.Match_ID, League: l.League, Matchup: l.Match }], '/tickets': payload };
    const loaded = await loadTitaniumV2Session({ manifestOverride: { predictions: [m], matches: [], seriesRuns: [], seriesFlatLeagues: [], tickets: { assembled: '/tickets', finals: '/missing' } },
      fetchFn: async url => ({ ok: url in routes, status: url in routes ? 200 : 404, json: async () => routes[url] }) });
    assert.deepEqual(loaded.ticketsData.assembled, payload);
    assert.equal(loaded.matches[0].inTickets, true);
  }
});

const team = (market, extra = {}) => leg(market, { Type: 'TEAM_STAT', family_name: 'Team Statistics', family_code: 'TSTAT', team_stat: { market_type: market }, ...extra });
test('Team: quatre disciplines canoniques, aliases, absence et contradiction', () => {
  for (const market of ['TEAM_CORNERS', 'TEAM_SOT', 'TEAM_SHOTS', 'TEAM_THROWS']) {
    for (const side of ['HOME', 'AWAY']) for (const direction of ['OVER', 'UNDER']) {
      const input = team(market, { Marche: `${side} ${direction} 3.5 WRONG_TEXT` });
      const snapshot = structuredClone(input);
      assert.equal(classifyMarketLeg(input).subMarketId, market);
      assert.equal(classifyProfileMarket(input), 'TEAM_STAT');
      assert.deepEqual(input, snapshot);
    }
    for (const metadata of [{ Type: 'TEAM_STAT' }, { family_code: 'TSTAT' }, { family_name: 'Team Statistics' }, {}]) {
      assert.equal(classifyMarketLeg({ ...metadata, team_stat: { market_type: market } }).subMarketId, market);
    }
  }
  for (const input of [{ Type: 'TEAM_STAT', Marche: 'OVER CORNERS' }, { family_code: 'TSTAT', team_stat: { market_type: 'TEAM_UNKNOWN' } }]) {
    assert.equal(classifyMarketLeg(input).familyId, 'TEAM_STAT');
    assert.equal(classifyMarketLeg(input).discipline, 'AUTRE');
  }
  assert.equal(classifyMarketLeg(team('TEAM_CORNERS', { Type: 'PROP_BET' })).familyId, 'AUTRE');
  assert.equal(canonicalMarketFamily('Team Statistics'), 'TEAM_STAT');
  assert.equal(canonicalMarketFamily('TSTAT'), 'TEAM_STAT');
  assert.equal(canonicalMarketFamily('TEAM_STAT'), 'TEAM_STAT');
});

test('Team/Total: aucune collision et marchés historiques inchangés', () => {
  for (const name of ['CORNERS', 'SOT', 'SHOTS', 'THROWS']) {
    const total = leg(name, { Type: 'PROP_BET', Marche: `OVER 8.5 ${name}` });
    const t = team(`TEAM_${name}`);
    assert.equal(classifyMarketLeg(total).subMarketId, `${name}_TOTALS`);
    assert.equal(legMatchesUnifiedCriteria(total, { selectedSubMarkets: [`TEAM_${name}`] }), false);
    assert.equal(legMatchesUnifiedCriteria(t, { selectedSubMarkets: [`${name}_TOTALS`] }), false);
    assert.equal(legMatchesUnifiedCriteria(t, { selectedSubMarkets: [name] }), false);
    assert.equal(MARKET_SUBDISCIPLINES[`TEAM_${name}`].familyId, 'TEAM_STAT');
  }
  for (const [Type, Marche, expected] of [['H2H_PROP', 'HOME SOT', 'SOT_H2H'], ['CLASSIQUE_BUTS', 'OVER 2.5', 'OVER_25_GOALS'], ['TEAM_GOALS', 'OVER 1.5', 'OVER_15_TEAM'], ['CLASSIQUE_1X2', 'HOME (1)', 'HOME_1'], ['CONTRARIEN', 'HOME', 'REBOND_JUSTICE']]) {
    assert.equal(classifyMarketLeg({ Type, Marche }).subMarketId, expected);
  }
});

test('Team: combinés mono/mixtes, ANY/N/ALL et intersection sur une même jambe', () => {
  const a = team('TEAM_CORNERS');
  const b = team('TEAM_CORNERS', { League: 'LaLiga' });
  const total = leg('total', { Type: 'PROP_BET', Marche: 'OVER 8.5 CORNERS' });
  const mono = { ticket_id: 'mono', product_code: 'MICRO_2', legs: [a, b] };
  const mixed = { ticket_id: 'mixed', product_code: 'CORE_3', legs: [a, b, total] };
  const filters = { ...INITIAL_TICKET_FILTERS, selectedSubMarkets: ['TEAM_CORNERS'] };
  assert.deepEqual(ids(filterTickets([mono, mixed], filters)), new Set(['mono', 'mixed']));
  assert.equal(filterTickets([mixed], { ...filters, legMatchMode: 'AT_LEAST_2' }).length, 1);
  assert.equal(filterTickets([mixed], { ...filters, legMatchMode: 'AT_LEAST_3' }).length, 0);
  assert.equal(filterTickets([mixed], { ...filters, legMatchMode: 'CUSTOM', minLegsMatching: 2 }).length, 1);
  assert.deepEqual(ids(filterTickets([mono, mixed], { ...filters, legMatchMode: 'ALL' })), new Set(['mono']));
  const split = { ...mixed, legs: [b, total] };
  assert.equal(filterTickets([split], { ...filters, selectedLeagues: ['BrazilianSerieA'] }).length, 0);
  const pick = team('TEAM_CORNERS');
  assert.equal(filterFinalPicks([pick], { ...INITIAL_PICKS_FILTERS, selectedSubMarkets: ['TEAM_CORNERS'] }).length, 1);
});

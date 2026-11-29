import assert from 'node:assert/strict';
import {
  INITIAL_FILTERS_STATE, LATE_GAME_TYPES, getLateGameSignals, getNextFiltersState,
  filterMatches, computeWhatIfCount, countActiveFilters, getActiveFilterChips,
} from '../src/utils/filterPredicates.js';

const [home, away, crazy] = LATE_GAME_TYPES.map(t => t.id);
const fallback = { Analytical_Signals: { historical_late_game_scenarios: { scenarios: [away] } } };
assert.deepEqual(getLateGameSignals(fallback), [away]);
assert.equal(getLateGameSignals({}), null);
for (const value of [null, 'bad', [home, null], {}]) {
  assert.equal(getLateGameSignals({ ...fallback, Serie_Intelligence: { LIVE_SIGNALS: value } }), null);
}
assert.deepEqual(getLateGameSignals({ ...fallback, Serie_Intelligence: { LIVE_SIGNALS: [] } }), []);
assert.deepEqual(getLateGameSignals({ ...fallback, Serie_Intelligence: { LIVE_SIGNALS: [home, 'UNKNOWN'] } }), [home]);
assert.deepEqual(getLateGameSignals({ Serie_Intelligence: { LIVE_SIGNALS: ['UNKNOWN'] } }), []);

const fixture = [
  { Serie_Intelligence: { LIVE_SIGNALS: [home, away] }, isFinalPick: true },
  { Serie_Intelligence: { LIVE_SIGNALS: [away] }, isFinalPick: false },
  { Serie_Intelligence: { LIVE_SIGNALS: [crazy] }, isFinalPick: true },
];
let state = getNextFiltersState(INITIAL_FILTERS_STATE, 'lateGameTypes');
assert.deepEqual(state.lateGameTypes, [home, away, crazy]);
assert.equal(computeWhatIfCount(fixture, INITIAL_FILTERS_STATE, 'lateGameTypes'), 3);
assert.equal(filterMatches(fixture, state).length, 3);
for (const [type, expected] of [[home, 1], [away, 2], [crazy, 1]]) {
  assert.equal(filterMatches(fixture, { ...INITIAL_FILTERS_STATE, lateGameTypes: [type] }).length, expected);
}
assert.equal(filterMatches([fallback], { ...INITIAL_FILTERS_STATE, lateGameTypes: [away] }).length, 1);
state = { ...INITIAL_FILTERS_STATE, lateGameTypes: [home, away], masterPicksOnly: true };
assert.equal(filterMatches(fixture, state).length, 1);
assert.equal(computeWhatIfCount(fixture, state, 'lateGameTypes', crazy), 2);
assert.equal(countActiveFilters(state), 3);
assert.equal(getActiveFilterChips(state).filter(c => c.key === 'lateGameTypes').length, 2);
state = getNextFiltersState(state, 'lateGameTypes', home);
assert.deepEqual(state.lateGameTypes, [away]);
state = getNextFiltersState(state, 'lateGameTypes', away);
assert.deepEqual(state.lateGameTypes, []);
assert.equal(filterMatches(fixture, INITIAL_FILTERS_STATE).length, 3);
assert.deepEqual(getNextFiltersState(getNextFiltersState(INITIAL_FILTERS_STATE, 'lateGameTypes'), 'lateGameTypes'), INITIAL_FILTERS_STATE);
console.log('WEB-006 late-game tests passed');

/**
 * WEB-020 — Statistical Intelligence Engine — Super Signals Integration Tests
 *
 * Covers:
 * 1. Vite build-time summary parity against active `public/data/titanium_v2/super_signals_ss3g/`.
 * 2. Exact 6-flag historical V9 parity (including O_SHOTS_ELITE and FAV_O25_STORM).
 * 3. Zero duplication via `legacy_flag_binding` between V9 flags and LEGACY_ENRICHED SIE signals.
 * 4. Strict exclusion of L0, L1, NEAR_MISS_WITNESS, INSUFFICIENT_EVIDENCE, DEFERRED_SLICE_2
 *    and inactive `slice_1_baseline_active` records; future L3 active inclusion.
 * 5. Preservation of distinct `scope`, `trigger_side`, `affected_sides`, `dominant_team`, `target_team`.
 * 6. Combined multi-attribute filtering evaluated atomically on THE SAME signal + unique Match_ID counts.
 * 7. Synthetic retrocompatibility & fail-open tests:
 *    - Old RUN without SIE (absent / 404)
 *    - RUN with SIE available and 0 active signals (distinct from unavailable)
 *    - Summary from another RUN / wrong matrix_sha256 (rejected)
 *    - Corrupt JSON / invalid schema / invalid shadow marker (rejected)
 *    - Parity mismatch on a match (rejected without breaking V9)
 * 8. `vite.config.js` invalidation on missing/corrupted source files.
 * 9. Immutability of `match.Super_Signals`.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { buildSieSignalsSummaryFromDisk, SIE_SUMMARY_FILENAME } from '../vite.config.js';
import {
  NATIVE_V9_SUPER_SIGNAL_FLAGS,
  buildMatchSieSignalsAttachment,
  countUniqueMatchIds,
  formatSuperSignalsTooltip,
  getActiveSuperSignalCount,
  getMatchSieAvailability,
  getUnifiedActiveSuperSignals,
  groupUnifiedSuperSignals,
  isActiveSieSignal,
  loadSieSignalsSummary,
  validateSieSignalsSummary,
} from '../src/utils/sieSignals.js';
import {
  INITIAL_FILTERS_STATE,
  SUPER_SIGNAL_KEYS,
  computeWhatIfCount,
  countActiveFilters,
  filterMatches,
  getActiveFilterChips,
  getNextFiltersState,
} from '../src/utils/filterPredicates.js';
import { loadTitaniumV2Session } from '../src/utils/titaniumLoader.js';

const ROOT = path.resolve(process.cwd());
const DATA_DIR = path.join(ROOT, 'public/data/titanium_v2');
const PRED_DIR = path.join(DATA_DIR, 'predictions');
const SS3G_DIR = path.join(DATA_DIR, 'super_signals_ss3g');

const SHA_A = 'a'.repeat(64);
const SHA_B = 'b'.repeat(64);
const SHA_C = 'c'.repeat(64);
const SHA_D = 'd'.repeat(64);

function makeNativeFlags(overrides = {}) {
  return {
    H_MINUS_25_ANNIHILATION: false,
    U25_STERILE_DOMINATION: false,
    O15_ELITE: false,
    O_CORNERS_ELITE: false,
    O_SHOTS_ELITE: false,
    FAV_O25_STORM: false,
    ...overrides,
  };
}

function makeSummary(overrides = {}) {
  return {
    schema_version: 'sie_signals_summary/1.0',
    classification: 'ANALYTICAL_SHADOW',
    qualification: 'NOT_CONFIRMATORY',
    decision_effect: 'NONE',
    production_effect: 'NO_CHANGE',
    run_id: 'Run_Test___2026-12-28_00h00m00s',
    matrix_sha256: SHA_A,
    ss3g_schema_version: 'ss_3g_shadow/2.0',
    signal_engine_version: '2.0.0',
    diagnostic_id: SHA_B,
    capture_ledger_path: 'execution_capture_ledger.json',
    capture_ledger_sha256: SHA_C,
    ss3g_sealed_at_utc: '2026-12-28T00:00:00+00:00',
    invocation_mode: 'CLI_STANDALONE',
    matches_total: 0,
    active_signals_total: 0,
    matches: {},
    ...overrides,
  };
}

function makeResponse({ status = 200, text = '', ok = status >= 200 && status < 300 } = {}) {
  return {
    ok,
    status,
    async text() {
      return text;
    },
    async json() {
      return JSON.parse(text);
    },
  };
}

let passed = 0;
async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

await test('1. SUPER_SIGNAL_KEYS exposes all 6 native V9 flags including O_SHOTS_ELITE and FAV_O25_STORM', () => {
  assert.equal(SUPER_SIGNAL_KEYS.length, 6);
  assert.deepEqual(
    SUPER_SIGNAL_KEYS.map(k => k.id).sort(),
    [...NATIVE_V9_SUPER_SIGNAL_FLAGS].sort()
  );
  const storm = SUPER_SIGNAL_KEYS.find(k => k.id === 'FAV_O25_STORM');
  assert.equal(storm.deferred, true);
  const shots = SUPER_SIGNAL_KEYS.find(k => k.id === 'O_SHOTS_ELITE');
  assert.ok(shots);
});

await test('2. Strict exclusion of inactive/L0/L1/near-miss/deferred/Slice-1-only records and inclusion of active L2/L3', () => {
  const base = {
    signal_id: 'SS3G_STAT_SHOTS_HOME',
    signal_origin: 'STATISTICAL_CANDIDATE',
    scope: 'HOME',
    trigger_side: 'HOME',
    affected_sides: 'TRIGGER_ONLY',
    mechanism_tag: 'JOINT_EXPANSION',
    families: ['SHOTS'],
  };
  assert.equal(isActiveSieSignal({ ...base, active: true, activation_state: 'CANDIDATE_WATCH_UNCALIBRATED', graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL' }), true);
  assert.equal(isActiveSieSignal({ ...base, active: true, activation_state: 'ACTIVE_LEGACY', graduation_level: 'L3_QUALIFIED_SUPER_SIGNAL' }), true);
  assert.equal(isActiveSieSignal({ ...base, active: false, activation_state: 'REMARKABLE_STRUCTURE_L1', graduation_level: 'L1_REMARKABLE_STRUCTURE', slice_1_baseline_active: true }), false);
  assert.equal(isActiveSieSignal({ ...base, active: true, activation_state: 'REMARKABLE_STRUCTURE_L1', graduation_level: 'L1_REMARKABLE_STRUCTURE' }), false);
  assert.equal(isActiveSieSignal({ ...base, active: true, activation_state: 'NEAR_MISS_WITNESS', graduation_level: 'L1_REMARKABLE_STRUCTURE' }), false);
  assert.equal(isActiveSieSignal({ ...base, active: true, activation_state: 'DEFERRED_SLICE_2', graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL' }), false);
  assert.equal(isActiveSieSignal({ ...base, active: true, activation_state: 'INSUFFICIENT_EVIDENCE', graduation_level: 'INSUFFICIENT_EVIDENCE' }), false);
  assert.equal(isActiveSieSignal({ ...base, active: true, activation_state: 'CANDIDATE_WATCH_UNCALIBRATED', graduation_level: 'L0_ORDINARY' }), false);
});

await test('3. Deduplication via legacy_flag_binding and preservation of orientation/mechanism + Super_Signals immutability', () => {
  const native = Object.freeze(makeNativeFlags({
    H_MINUS_25_ANNIHILATION: true,
    O_SHOTS_ELITE: true,
    FAV_O25_STORM: true,
  }));
  const match = {
    Match_ID: 'M1',
    League: 'PremierLeague',
    Matchup: 'Home FC vs Away FC',
    Super_Signals: native,
  };
  const sieEntry = {
    league_path: 'leagues/premierleague.json',
    capture_category: 'PRE_KICKOFF_PIT_UNVERIFIED',
    upstream_pit_status: 'PIT_UNVERIFIED',
    native_super_signals_parity: { ...native },
    active_signals: [
      {
        signal_id: 'SS3G_HIST_ANNIHILATION',
        signal_origin: 'LEGACY_ENRICHED',
        legacy_flag_binding: 'H_MINUS_25_ANNIHILATION',
        active: true,
        activation_state: 'ACTIVE_LEGACY',
        graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
        scope: 'AWAY',
        trigger_side: 'AWAY',
        affected_sides: 'ASYMMETRIC_BOTH',
        dominant_team: 'Away FC',
        target_team: 'Home FC',
        mechanism_tag: 'PASSING_AND_SHOTS',
        families: ['CORNERS', 'SHOTS'],
      },
      {
        signal_id: 'SS3G_STAT_SOT_HOME',
        signal_origin: 'STATISTICAL_CANDIDATE',
        legacy_flag_binding: null,
        active: true,
        activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
        graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
        scope: 'HOME',
        trigger_side: 'AWAY',
        affected_sides: 'OPPONENT_ONLY',
        dominant_team: 'Away FC',
        target_team: 'Home FC',
        mechanism_tag: 'ADVERSE_SOT_SUPPRESSION',
        families: ['SOT'],
      },
      {
        signal_id: 'SS3G_CROSS_BILATERAL_EXPANSION',
        signal_origin: 'CROSS_FAMILY_CANDIDATE',
        legacy_flag_binding: null,
        active: true,
        activation_state: 'ACTIVE_STRUCTURAL_CANDIDATE',
        graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
        scope: 'GLOBAL',
        trigger_side: 'BILATERAL',
        affected_sides: 'BILATERAL_SHARED',
        dominant_team: null,
        target_team: null,
        mechanism_tag: 'BILATERAL_UP_SHOTS_CORNERS',
        families: ['CORNERS', 'SHOTS'],
      },
    ],
  };

  const enriched = {
    ...match,
    sie_signals: buildMatchSieSignalsAttachment(match, sieEntry, 'AVAILABLE'),
  };

  // Native Super_Signals remains untouched
  assert.deepEqual(enriched.Super_Signals, native);
  assert.equal(Object.isFrozen(enriched.Super_Signals), true);

  const unified = getUnifiedActiveSuperSignals(enriched);
  // 3 SIE records + 2 unbound native V9 flags (O_SHOTS_ELITE, FAV_O25_STORM) = 5 (NO duplicate ANNIHILATION!)
  assert.equal(unified.length, 5);
  assert.equal(getActiveSuperSignalCount(enriched), 5);
  const groups = groupUnifiedSuperSignals(unified);
  assert.equal(groups.legacy.length, 3);
  assert.equal(groups.singleFamily.length, 1);
  assert.equal(groups.crossFamily.length, 1);

  const sotHome = groups.singleFamily[0];
  assert.equal(sotHome.displayLabel, 'SUPER SOT');
  assert.equal(sotHome.scope, 'HOME');
  assert.equal(sotHome.trigger_side, 'AWAY');
  assert.equal(sotHome.affected_sides, 'OPPONENT_ONLY');
  assert.equal(sotHome.target_team, 'Home FC');
  assert.equal(sotHome.mechanism_tag, 'ADVERSE_SOT_SUPPRESSION');

  const tooltip = formatSuperSignalsTooltip(enriched);
  assert.ok(tooltip.includes('SUPER SOT · HOME · L2'));
  assert.ok(tooltip.includes('BILATERAL EXPANSION · GLOBAL · L2'));
});

await test('4. Multi-attribute filters are evaluated atomically on the SAME signal + unique Match_ID counting', () => {
  const mkMatch = (id, signals) => ({
    Match_ID: id,
    League: 'L1',
    Matchup: `${id} H vs ${id} A`,
    Super_Signals: makeNativeFlags(),
    sie_signals: {
      status: 'AVAILABLE',
      parityVerified: true,
      activeSignals: signals,
    },
  });

  // Has SHOTS/HOME and CORNERS/AWAY — must NOT match CORNERS + HOME
  const mCrossed = mkMatch('M_CROSSED', [
    {
      signal_id: 'SS3G_STAT_SHOTS_HOME',
      signal_origin: 'STATISTICAL_CANDIDATE',
      active: true,
      activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
      graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
      scope: 'HOME',
      families: ['SHOTS'],
    },
    {
      signal_id: 'SS3G_STAT_CORNERS_AWAY',
      signal_origin: 'STATISTICAL_CANDIDATE',
      active: true,
      activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
      graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
      scope: 'AWAY',
      families: ['CORNERS'],
    },
  ]);

  // Has CORNERS/HOME on the SAME signal
  const mMatch = mkMatch('M_SAME', [
    {
      signal_id: 'SS3G_STAT_CORNERS_HOME',
      signal_origin: 'STATISTICAL_CANDIDATE',
      active: true,
      activation_state: 'CANDIDATE_WATCH_UNCALIBRATED',
      graduation_level: 'L2_CANDIDATE_SUPER_SIGNAL',
      scope: 'HOME',
      families: ['CORNERS'],
    },
  ]);

  const f = {
    ...INITIAL_FILTERS_STATE,
    sieCategories: ['SIE_SINGLE_FAMILY'],
    sieFamilies: ['CORNERS'],
    sieScopes: ['HOME'],
  };
  assert.equal(countActiveFilters(f), 3);
  assert.equal(getActiveFilterChips(f).length, 3);
  const res = filterMatches([mCrossed, mMatch], f);
  assert.deepEqual(res.map(m => m.Match_ID), ['M_SAME']);

  // Match count is unique Match_ID, even with multiple signals or duplicate array entries
  assert.equal(countUniqueMatchIds([mCrossed, mCrossed, mMatch]), 2);

  // What-if toggle transition works cleanly
  const toggled = getNextFiltersState(INITIAL_FILTERS_STATE, 'sieFamilies', 'CORNERS');
  assert.deepEqual(toggled.sieFamilies, ['CORNERS']);
  assert.equal(computeWhatIfCount([mCrossed, mMatch], INITIAL_FILTERS_STATE, 'sieFamilies', 'CORNERS'), 2);
});

await test('5. Retrocompatibility & fail-closed validation (absent / 0 signals / mismatch / corrupt / parity mismatch)', async () => {
  const coreSession = {
    runId: 'Run_Test___2026-12-28_00h00m00s',
    sessionId: 'Run_Test___2026-12-28_00h00m00s',
    sourceMatrixSha256: SHA_A,
  };

  // Absent (404 / old RUN without SIE)
  const absentRes = await loadSieSignalsSummary(coreSession, {
    fetchFn: async () => makeResponse({ status: 404, text: '' }),
  });
  assert.equal(absentRes.status, 'ABSENT');
  assert.equal(absentRes.summary, null);

  // SPA HTML fallback treated as ABSENT
  const htmlRes = await loadSieSignalsSummary(coreSession, {
    fetchFn: async () => makeResponse({ status: 200, text: '<!doctype html><html></html>' }),
  });
  assert.equal(htmlRes.status, 'ABSENT');

  // Corrupt JSON
  const corruptRes = await loadSieSignalsSummary(coreSession, {
    fetchFn: async () => makeResponse({ status: 200, text: '{bad json' }),
  });
  assert.equal(corruptRes.status, 'INVALID');
  assert.equal(corruptRes.summary, null);

  // Wrong RUN_ID or matrix_sha256
  const wrongRun = makeSummary({ run_id: 'Run_Other___2026-12-20_00h00m00s' });
  assert.equal(validateSieSignalsSummary(wrongRun, coreSession).status, 'SESSION_MISMATCH');
  const wrongSha = makeSummary({ matrix_sha256: SHA_D });
  assert.equal(validateSieSignalsSummary(wrongSha, coreSession).status, 'SESSION_MISMATCH');

  // Invalid epistemic marker
  const badMarker = makeSummary({ decision_effect: 'BLOCK' });
  assert.equal(validateSieSignalsSummary(badMarker, coreSession).status, 'INVALID');

  // Valid summary with 0 active signals is AVAILABLE (distinct from UNAVAILABLE!)
  const zeroMatch = {
    Match_ID: 'M0',
    Super_Signals: makeNativeFlags(),
  };
  const zeroAtt = buildMatchSieSignalsAttachment(
    zeroMatch,
    { native_super_signals_parity: makeNativeFlags(), active_signals: [] },
    'AVAILABLE'
  );
  assert.equal(getMatchSieAvailability({ ...zeroMatch, sie_signals: zeroAtt }), 'AVAILABLE');
  assert.equal(getActiveSuperSignalCount({ ...zeroMatch, sie_signals: zeroAtt }), 0);

  const unavailAtt = buildMatchSieSignalsAttachment(zeroMatch, null, 'ABSENT');
  assert.equal(getMatchSieAvailability({ ...zeroMatch, sie_signals: unavailAtt }), 'UNAVAILABLE');

  // Parity mismatch blocks SIE signals without breaking native V9 flags
  const mismatchMatch = {
    Match_ID: 'M_PAR',
    Super_Signals: makeNativeFlags({ O_SHOTS_ELITE: true }),
  };
  const mismatchAtt = buildMatchSieSignalsAttachment(
    mismatchMatch,
    { native_super_signals_parity: makeNativeFlags({ O_SHOTS_ELITE: false }), active_signals: [] },
    'AVAILABLE'
  );
  assert.equal(mismatchAtt.status, 'PARITY_MISMATCH');
  assert.equal(getActiveSuperSignalCount({ ...mismatchMatch, sie_signals: mismatchAtt }), 1);
});

await test('6. Corrupted SS-3G source on disk returns null without crashing (fail-open)', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'web020_test_'));
  try {
    // Missing directory
    assert.equal(buildSieSignalsSummaryFromDisk(tmp), null);
    // Corrupt index.json
    const ss3g = path.join(tmp, 'super_signals_ss3g');
    fs.mkdirSync(ss3g, { recursive: true });
    fs.writeFileSync(path.join(ss3g, 'index.json'), '{not-json');
    assert.equal(buildSieSignalsSummaryFromDisk(tmp), null);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

await test('7. Active RUN parity: Vite summary matches SS-3G leagues and Core V9 matrix exactly (0 league fetches at load)', async () => {
  assert.ok(fs.existsSync(path.join(SS3G_DIR, 'index.json')), 'Active SS-3G index missing');
  const summary = buildSieSignalsSummaryFromDisk(DATA_DIR);
  assert.ok(summary, 'buildSieSignalsSummaryFromDisk returned null on active bundle');

  const rawJson = JSON.stringify(summary);
  const gzBytes = zlib.gzipSync(Buffer.from(rawJson)).byteLength;
  console.log(`  [SIZE] ${SIE_SUMMARY_FILENAME}: raw=${Buffer.byteLength(rawJson)} B (${(Buffer.byteLength(rawJson) / 1024).toFixed(1)} KB), gz=${gzBytes} B (${(gzBytes / 1024).toFixed(1)} KB)`);
  assert.ok(gzBytes < 64 * 1024, `Summary gzip unexpectedly large: ${gzBytes} B`);

  const ss3gIndex = JSON.parse(fs.readFileSync(path.join(SS3G_DIR, 'index.json'), 'utf8'));
  const ss3gReport = JSON.parse(fs.readFileSync(path.join(SS3G_DIR, 'ss_3g_run_report.json'), 'utf8'));
  assert.equal(summary.run_id, ss3gIndex.run_id);
  assert.equal(summary.matrix_sha256, ss3gIndex.matrix_sha256);
  assert.equal(summary.diagnostic_id, ss3gIndex.diagnostic_id);
  assert.equal(summary.capture_ledger_sha256, ss3gIndex.execution_metadata.capture_ledger_sha256);
  assert.equal(summary.matches_total, ss3gReport.matches_total);
  assert.equal(summary.classification, 'ANALYTICAL_SHADOW');
  assert.equal(summary.qualification, 'NOT_CONFIRMATORY');
  assert.equal(summary.decision_effect, 'NONE');
  assert.equal(summary.production_effect, 'NO_CHANGE');

  // Verify exact active signal parity vs all league files
  let expectedActiveTotal = 0;
  for (const league of ss3gIndex.leagues) {
    const doc = JSON.parse(fs.readFileSync(path.join(SS3G_DIR, league.path), 'utf8'));
    for (const m of doc.matches) {
      const expectedActive = (m.super_signals_enriched || []).filter(s => s.identity?.active === true);
      expectedActiveTotal += expectedActive.length;
      const got = summary.matches[m.match_id];
      assert.ok(got, `Missing match ${m.match_id} in summary`);
      assert.equal(got.active_signals.length, expectedActive.length, `Active count mismatch on ${m.match_id}`);
      assert.deepEqual(got.native_super_signals_parity, m.native_super_signals_parity);
      assert.ok(got.context_summary && typeof got.context_summary === 'object', `Missing context_summary on ${m.match_id}`);
      assert.equal(got.context_summary.domination_pattern, m.cross_market_signature?.domination_pattern ?? null);
      for (const s of got.active_signals) {
        assert.equal(s.active, true);
        assert.notEqual(s.graduation_level, 'L1_REMARKABLE_STRUCTURE');
        assert.notEqual(s.activation_state, 'NEAR_MISS_WITNESS');
      }
    }
  }
  assert.equal(summary.active_signals_total, expectedActiveTotal);

  // Verify loadTitaniumV2Session attaches sie_signals with ZERO requests to leagues/*.json
  const predFiles = fs.readdirSync(PRED_DIR).filter(f => f.endsWith('.json'));
  const matchFiles = fs.readdirSync(path.join(DATA_DIR, 'matches')).filter(f => f.endsWith('.json'));
  const requestedUrls = [];
  const session = await loadTitaniumV2Session({
    manifestOverride: {
      predictions: predFiles,
      matches: matchFiles,
      seriesRuns: [],
      seriesFlatLeagues: ['PREMIERLEAGUE'],
      tickets: {},
    },
    fetchFn: async (url) => {
      requestedUrls.push(String(url));
      if (url === `/${SIE_SUMMARY_FILENAME}`) {
        return makeResponse({ status: 200, text: rawJson });
      }
      if (String(url).startsWith('/data/titanium_v2/predictions/')) {
        const filePath = path.join(ROOT, 'public', String(url));
        const bytes = fs.readFileSync(filePath);
        return {
          ok: true,
          status: 200,
          async arrayBuffer() {
            return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
          },
          async text() {
            return bytes.toString('utf8');
          },
          async json() {
            return JSON.parse(bytes.toString('utf8'));
          },
        };
      }
      if (String(url).startsWith('/data/titanium_v2/matches/')) {
        const filePath = path.join(ROOT, 'public', String(url));
        return makeResponse({ status: 200, text: fs.readFileSync(filePath, 'utf8') });
      }
      return makeResponse({ status: 404, text: '' });
    },
  });

  // Zero fetches to super_signals_ss3g/leagues/*
  assert.equal(
    requestedUrls.some(u => u.includes('super_signals_ss3g/leagues/')),
    false,
    `Unexpected league fetch during session load: ${requestedUrls.join(', ')}`
  );
  assert.equal(session.sessionMetadata.sieSignals.status, 'AVAILABLE');
  assert.equal(session.sessionMetadata.sieSignals.matchesCovered, session.matches.length);

  // Deduplication check: every match with bound legacy flag must NOT double-count
  for (const m of session.matches) {
    assert.equal(m.sie_signals.status, 'AVAILABLE');
    assert.equal(m.sie_signals.parityVerified, true);
    const unified = getUnifiedActiveSuperSignals(m);
    const keys = new Set(unified.map(s => s.key));
    assert.equal(keys.size, unified.length, `Duplicate unified signal key on ${m.Match_ID}`);
    const legacySeen = new Set();
    for (const s of unified) {
      if (s.legacy_flag_binding) {
        assert.equal(legacySeen.has(s.legacy_flag_binding), false, `Duplicate legacy_flag_binding ${s.legacy_flag_binding} on ${m.Match_ID}`);
        legacySeen.add(s.legacy_flag_binding);
      }
    }
  }

  // Filter parity: superSignalsAny covers both legacy V9 and active SIE L2
  const anyMatches = filterMatches(session.matches, { ...INITIAL_FILTERS_STATE, superSignalsAny: true });
  const legacyOnly = filterMatches(session.matches, { ...INITIAL_FILTERS_STATE, sieCategories: ['LEGACY_V9'] });
  const monoOnly = filterMatches(session.matches, { ...INITIAL_FILTERS_STATE, sieCategories: ['SIE_SINGLE_FAMILY'] });
  const crossOnly = filterMatches(session.matches, { ...INITIAL_FILTERS_STATE, sieCategories: ['SIE_CROSS_FAMILY'] });
  assert.ok(anyMatches.length >= legacyOnly.length);
  console.log(`  [COUNTS] total=${session.matches.length}, superSignalsAny=${anyMatches.length}, LEGACY_V9=${legacyOnly.length}, SIE_SINGLE_FAMILY=${monoOnly.length}, SIE_CROSS_FAMILY=${crossOnly.length}`);
});

console.log(`\nALL ${passed} WEB-020 TESTS PASSED.`);

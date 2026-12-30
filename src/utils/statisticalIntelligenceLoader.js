/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J1)
 * Contractual SS-3G Shadow Data Access Layer (Read-Only, Fail-Closed)
 *
 * Consumes `/data/titanium_v2/super_signals_ss3g/` (`ss_3g_shadow/2.0`)
 * with strict SHA-256 integrity verification, fail-closed Core session binding,
 * zero league fetches at startup, bounded concurrency, and exact 1:1 Match_ID join.
 *
 * Zero predictive recalculation. Zero mutation of source artifacts.
 */

import { areSessionsCompatible, canonicalSessionId } from './titaniumLoader.js';

export const SS3G_BASE = '/data/titanium_v2/super_signals_ss3g';
export const SS3G_SCHEMA_VERSION = 'ss_3g_shadow/2.0';
export const SS3G_INDEX_SCHEMA_VERSION = 'ss_3g_shadow_index/2.0';

export const SS3G_FAMILIES = Object.freeze(['SHOTS', 'SOT', 'CORNERS', 'THROWS']);
export const SS3G_SIDES = Object.freeze(['HOME', 'AWAY']);
export const SS3G_SCOPES = Object.freeze(['HOME', 'AWAY', 'GLOBAL']);

export const SS3G_REQUIRED_MARKERS = Object.freeze({
  classification: 'ANALYTICAL_SHADOW',
  qualification: 'NOT_CONFIRMATORY',
  decision_effect: 'NONE',
  production_effect: 'NO_CHANGE'
});

export const SS3G_BOOTSTRAP_PATHS = Object.freeze([
  'analytical_index.json',
  'ss_3g_run_report.json',
  'execution_capture_ledger.json'
]);

const SHA256_RE = /^[a-f0-9]{64}$/;
const SAFE_LEAGUE_PATH_RE = /^leagues\/[a-z0-9_]+\.json$/;

const err = (code, message) => {
  const error = new Error(`Statistical Intelligence : ${message}`);
  error.code = code;
  return error;
};

const isNonEmptyString = value => typeof value === 'string' && value.trim().length > 0;
const isPlainObject = value =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export function normalizeLeagueLookupKey(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function assertShadowMarkers(doc, contextLabel) {
  for (const [key, expected] of Object.entries(SS3G_REQUIRED_MARKERS)) {
    if (doc?.[key] !== expected) {
      throw err(
        'SS3G_INVALID_SHADOW_MARKER',
        `marqueur épistémique invalide (${key}="${doc?.[key] ?? 'absent'}", attendu "${expected}") dans ${contextLabel}`
      );
    }
  }
}

/**
 * Fail-open discovery of `/data/titanium_v2/super_signals_ss3g/index.json`.
 * Returns `null` when absent (404/410 or Vite SPA HTML fallback).
 */
export async function probeStatisticalIntelligenceIndex(base = SS3G_BASE, fetchFn = fetch) {
  const cleanBase = String(base || SS3G_BASE).replace(/\/+$/, '');
  const response = await fetchFn(`${cleanBase}/index.json`, { cache: 'no-store' });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) {
    throw err('SS3G_PROBE_HTTP_ERROR', `HTTP ${response.status} pour ${cleanBase}/index.json`);
  }
  const text = await response.text();
  if (/^\s*<!doctype html/i.test(text) || /^\s*<html/i.test(text)) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw err('SS3G_PROBE_INVALID_JSON', `JSON invalide : ${cleanBase}/index.json`);
  }
}

/**
 * Strict fail-closed validation of `super_signals_ss3g/index.json` against Core V9 session.
 */
export function validateSs3gIndex(index, coreSession) {
  if (!isPlainObject(index)) {
    throw err('SS3G_INDEX_INVALID', 'index.json absent ou non-objet');
  }
  if (index.schema_version !== SS3G_SCHEMA_VERSION) {
    throw err(
      'SS3G_SCHEMA_INVALID',
      `schema_version invalide (${index.schema_version ?? 'absent'}, attendu ${SS3G_SCHEMA_VERSION})`
    );
  }
  assertShadowMarkers(index, 'index.json');

  for (const field of ['run_id', 'signal_engine_version', 'diagnostic_id', 'matrix_sha256']) {
    if (!isNonEmptyString(index[field])) {
      throw err('SS3G_INDEX_MISSING_FIELD', `${field} absent dans index.json`);
    }
  }
  if (!SHA256_RE.test(index.diagnostic_id) || !SHA256_RE.test(index.matrix_sha256)) {
    throw err('SS3G_INDEX_INVALID_HASH', 'empreinte diagnostic_id ou matrix_sha256 invalide dans index.json');
  }

  const manifest = index.analytical_content_manifest;
  const outputsMap = manifest?.analytical_outputs_sha256;
  if (!isPlainObject(manifest) || !isPlainObject(outputsMap) || Object.keys(outputsMap).length === 0) {
    throw err('SS3G_MANIFEST_INVALID', 'analytical_content_manifest absent ou invalide dans index.json');
  }
  if (manifest.run_id !== index.run_id || manifest.matrix_sha256 !== index.matrix_sha256) {
    throw err('SS3G_MANIFEST_MISMATCH', 'incohérence entre index.json et analytical_content_manifest');
  }

  const fixedChecks = [
    ['report_path', 'report_sha256', 'ss_3g_run_report.json'],
    ['analytical_index_path', 'analytical_index_sha256', 'analytical_index.json'],
    ['provenance_path', 'provenance_sha256', 'provenance.json']
  ];
  for (const [pathKey, shaKey, expectedPath] of fixedChecks) {
    if (index[pathKey] !== expectedPath || !SHA256_RE.test(index[shaKey] || '')) {
      throw err('SS3G_DESCRIPTOR_INVALID', `descripteur invalide pour ${expectedPath} dans index.json`);
    }
  }
  if (outputsMap['ss_3g_run_report.json'] !== index.report_sha256) {
    throw err('SS3G_DESCRIPTOR_MISMATCH', 'SHA-256 report contradictoire dans index.json');
  }
  if (outputsMap['analytical_index.json'] !== index.analytical_index_sha256) {
    throw err('SS3G_DESCRIPTOR_MISMATCH', 'SHA-256 analytical_index contradictoire dans index.json');
  }

  const execMeta = index.execution_metadata;
  if (
    !isPlainObject(execMeta) ||
    execMeta.capture_ledger_path !== 'execution_capture_ledger.json' ||
    !SHA256_RE.test(execMeta.capture_ledger_sha256 || '')
  ) {
    throw err('SS3G_EXEC_META_INVALID', 'execution_metadata ou capture_ledger_sha256 invalide dans index.json');
  }

  if (!Array.isArray(index.leagues) || index.leagues.length === 0) {
    throw err('SS3G_LEAGUES_INVALID', 'liste leagues[] absente ou vide dans index.json');
  }
  const seenPaths = new Set();
  const seenLeagueKeys = new Set();
  for (const entry of index.leagues) {
    if (
      !isPlainObject(entry) ||
      !isNonEmptyString(entry.league) ||
      !SAFE_LEAGUE_PATH_RE.test(entry.path || '') ||
      !Number.isSafeInteger(entry.match_count) ||
      entry.match_count < 0 ||
      !SHA256_RE.test(entry.sha256 || '')
    ) {
      throw err('SS3G_LEAGUE_DESCRIPTOR_INVALID', `descripteur de ligue invalide : ${entry?.path ?? 'inconnu'}`);
    }
    if (outputsMap[entry.path] !== entry.sha256) {
      throw err('SS3G_LEAGUE_HASH_MISMATCH', `SHA-256 ligue contradictoire : ${entry.path}`);
    }
    const lk = normalizeLeagueLookupKey(entry.league);
    if (seenPaths.has(entry.path) || seenLeagueKeys.has(lk)) {
      throw err('SS3G_LEAGUE_DUPLICATE', `doublon de ligue dans index.json : ${entry.league}`);
    }
    seenPaths.add(entry.path);
    seenLeagueKeys.add(lk);
  }

  // Fail-closed Core session identity check
  const coreRunId = isNonEmptyString(coreSession?.runId) ? coreSession.runId.trim() : '';
  const coreSessionId = isNonEmptyString(coreSession?.sessionId) ? coreSession.sessionId.trim() : '';
  if (!coreRunId && !coreSessionId) {
    throw err('SS3G_CORE_SESSION_UNAVAILABLE', 'identité Core indisponible : runId / sessionId');
  }
  if (coreRunId && !areSessionsCompatible(index.run_id, '', coreRunId)) {
    throw err(
      'SS3G_SESSION_MISMATCH',
      `session Core incompatible (SS-3G=${canonicalSessionId(index.run_id)} vs Core=${canonicalSessionId(coreRunId)})`
    );
  }
  if (coreSessionId && !areSessionsCompatible(index.run_id, coreSessionId, '')) {
    throw err(
      'SS3G_SESSION_MISMATCH',
      `session Core incompatible (SS-3G=${canonicalSessionId(index.run_id)} vs Core=${canonicalSessionId(coreSessionId)})`
    );
  }

  const coreSha = isNonEmptyString(coreSession?.sourceMatrixSha256) ? coreSession.sourceMatrixSha256.trim() : '';
  if (!coreSha) {
    throw err('SS3G_CORE_MATRIX_SHA_UNAVAILABLE', 'identité Core indisponible : sourceMatrixSha256');
  }
  if (coreSha !== index.matrix_sha256) {
    throw err('SS3G_MATRIX_SHA_MISMATCH', 'empreinte matrix_sha256 différente de la matrice Core active');
  }

  return index;
}

/**
 * Resolves exact league descriptor from `index.leagues[]` without substring approximation.
 */
export function resolveSs3gLeagueEntry(index, leagueNameOrPath) {
  if (!isPlainObject(index) || !Array.isArray(index.leagues) || !isNonEmptyString(leagueNameOrPath)) {
    return null;
  }
  const raw = leagueNameOrPath.trim();
  const byPath = index.leagues.find(item => item.path === raw);
  if (byPath) return byPath;

  const targetKey = normalizeLeagueLookupKey(raw);
  if (!targetKey) return null;
  const matches = index.leagues.filter(item => {
    const slug = item.path.slice(8, -5);
    return normalizeLeagueLookupKey(item.league) === targetKey || normalizeLeagueLookupKey(slug) === targetKey;
  });
  return matches.length === 1 ? matches[0] : null;
}

/**
 * Creates an isolated, SHA-256-verifying, bounded-concurrency client for one SS-3G bundle.
 */
export function createStatisticalIntelligenceClient(
  index,
  { base = SS3G_BASE, fetchFn = fetch, cryptoFn = globalThis.crypto, maxConcurrency = 2 } = {}
) {
  const cleanBase = String(base || SS3G_BASE).replace(/\/+$/, '');
  const concurrencyLimit = Math.max(1, Number.isFinite(maxConcurrency) ? Math.floor(maxConcurrency) : 2);

  // Build authoritative path -> expected descriptor map strictly from validated index.json
  const descriptorByPath = new Map([
    ['analytical_index.json', { kind: 'analytical_index', sha256: index.analytical_index_sha256, bytes: null }],
    ['ss_3g_run_report.json', { kind: 'run_report', sha256: index.report_sha256, bytes: null }],
    [
      'execution_capture_ledger.json',
      { kind: 'capture_ledger', sha256: index.execution_metadata.capture_ledger_sha256, bytes: null }
    ],
    ['provenance.json', { kind: 'provenance', sha256: index.provenance_sha256, bytes: null }]
  ]);
  for (const leagueEntry of index.leagues) {
    descriptorByPath.set(leagueEntry.path, {
      kind: 'league',
      league: leagueEntry.league,
      matchCount: leagueEntry.match_count,
      sha256: leagueEntry.sha256,
      bytes: null
    });
  }

  const cache = new Map();
  const settledPaths = new Set();
  const loadedLeaguePaths = new Set();
  const inFlightPaths = new Set();
  const failedPaths = new Map();
  const queue = [];
  let activeCount = 0;
  let networkRequests = 0;
  let leagueRequests = 0;
  let cacheHits = 0;
  let dedupedHits = 0;
  let bytesTransferred = 0;

  function runQueued(task) {
    return new Promise((resolveTask, rejectTask) => {
      const execute = () => {
        activeCount += 1;
        Promise.resolve()
          .then(task)
          .then(resolveTask, rejectTask)
          .finally(() => {
            activeCount -= 1;
            if (queue.length > 0) {
              const next = queue.shift();
              next();
            }
          });
      };
      if (activeCount < concurrencyLimit) {
        execute();
      } else {
        queue.push(execute);
      }
    });
  }

  function validateParsedDocument(relPath, desc, doc) {
    if (!isPlainObject(doc)) {
      throw err('SS3G_DOC_INVALID', `document non-objet : ${relPath}`);
    }
    assertShadowMarkers(doc, relPath);

    if (doc.run_id !== index.run_id) {
      throw err('SS3G_DOC_RUN_MISMATCH', `run_id différent dans ${relPath}`);
    }

    if (desc.kind === 'analytical_index') {
      if (doc.schema_version !== SS3G_INDEX_SCHEMA_VERSION) {
        throw err('SS3G_DOC_SCHEMA_INVALID', `schema_version invalide dans ${relPath}`);
      }
      if (doc.matrix_sha256 !== index.matrix_sha256) {
        throw err('SS3G_DOC_MATRIX_MISMATCH', `matrix_sha256 différent dans ${relPath}`);
      }
      if (!isPlainObject(doc.documents)) {
        throw err('SS3G_DOC_INVALID', `documents absent dans ${relPath}`);
      }
      // Enrich expected byte lengths from verified analytical_index.json
      for (const [docPath, meta] of Object.entries(doc.documents)) {
        const entry = descriptorByPath.get(docPath);
        if (!entry) {
          throw err('SS3G_DOC_UNDECLARED', `document non déclaré dans index.json : ${docPath}`);
        }
        if (meta?.sha256 !== entry.sha256) {
          throw err('SS3G_DOC_HASH_CONFLICT', `SHA-256 contradictoire entre index et analytical_index : ${docPath}`);
        }
        if (Number.isSafeInteger(meta?.bytes) && meta.bytes >= 0) {
          entry.bytes = meta.bytes;
        }
      }
      return;
    }

    if (doc.schema_version !== SS3G_SCHEMA_VERSION) {
      throw err('SS3G_DOC_SCHEMA_INVALID', `schema_version invalide dans ${relPath}`);
    }

    if (desc.kind === 'run_report') {
      if (doc.matrix_sha256 !== index.matrix_sha256) {
        throw err('SS3G_DOC_MATRIX_MISMATCH', `matrix_sha256 différent dans ${relPath}`);
      }
      return;
    }

    if (desc.kind === 'capture_ledger') {
      if (doc.diagnostic_id !== index.diagnostic_id) {
        throw err('SS3G_DOC_DIAG_MISMATCH', `diagnostic_id différent dans ${relPath}`);
      }
      if (!Array.isArray(doc.fixtures)) {
        throw err('SS3G_DOC_INVALID', `fixtures[] absent dans ${relPath}`);
      }
      return;
    }

    if (desc.kind === 'provenance') {
      if (doc.diagnostic_id !== index.diagnostic_id) {
        throw err('SS3G_DOC_DIAG_MISMATCH', `diagnostic_id différent dans ${relPath}`);
      }
      return;
    }

    if (desc.kind === 'league') {
      if (doc.league !== desc.league) {
        throw err('SS3G_LEAGUE_NAME_MISMATCH', `ligue contradictoire dans ${relPath}`);
      }
      if (!Array.isArray(doc.matches) || doc.matches.length !== desc.matchCount) {
        throw err(
          'SS3G_LEAGUE_COUNT_MISMATCH',
          `nombre de matchs contradictoire dans ${relPath} (attendu ${desc.matchCount}, reçu ${doc.matches?.length ?? 'absent'})`
        );
      }
    }
  }

  async function load(relPath) {
    const desc = descriptorByPath.get(relPath);
    if (!desc) {
      throw err('SS3G_PATH_UNDECLARED', `document non déclaré dans index.json : ${relPath}`);
    }

    const cacheKey = `${cleanBase}::${index.diagnostic_id}::${relPath}`;
    if (cache.has(cacheKey)) {
      if (settledPaths.has(relPath)) {
        cacheHits += 1;
      } else {
        dedupedHits += 1;
      }
      return cache.get(cacheKey);
    }

    inFlightPaths.add(relPath);
    failedPaths.delete(relPath);

    const pending = runQueued(async () => {
      if (typeof cryptoFn?.subtle?.digest !== 'function') {
        throw err(
          'SS3G_WEBCRYPTO_UNAVAILABLE',
          'vérification SHA-256 impossible : WebCrypto (crypto.subtle) indisponible dans ce contexte'
        );
      }
      networkRequests += 1;
      if (desc.kind === 'league') leagueRequests += 1;

      const res = await fetchFn(`${cleanBase}/${relPath}`, { cache: 'no-store' });
      if (!res.ok) {
        throw err('SS3G_HTTP_ERROR', `HTTP ${res.status} : ${relPath}`);
      }
      const bytes = await res.arrayBuffer();
      bytesTransferred += bytes.byteLength;

      if (desc.bytes !== null && bytes.byteLength !== desc.bytes) {
        throw err(
          'SS3G_BYTES_MISMATCH',
          `taille incorrecte : ${relPath} (attendu ${desc.bytes}, reçu ${bytes.byteLength})`
        );
      }

      const hash = Array.from(
        new Uint8Array(await cryptoFn.subtle.digest('SHA-256', bytes)),
        x => x.toString(16).padStart(2, '0')
      ).join('');
      if (hash !== desc.sha256) {
        throw err('SS3G_SHA256_MISMATCH', `SHA-256 incorrect : ${relPath}`);
      }

      let doc;
      try {
        doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      } catch {
        throw err('SS3G_INVALID_JSON', `JSON invalide : ${relPath}`);
      }

      validateParsedDocument(relPath, desc, doc);
      settledPaths.add(relPath);
      if (desc.kind === 'league') loadedLeaguePaths.add(relPath);
      return doc;
    });

    cache.set(cacheKey, pending);
    pending.then(
      () => {
        inFlightPaths.delete(relPath);
      },
      failure => {
        inFlightPaths.delete(relPath);
        cache.delete(cacheKey);
        failedPaths.set(relPath, failure?.message || String(failure));
      }
    );

    return pending;
  }

  /**
   * Loads only the lightweight bootstrap documents (0 league fetches!).
   */
  async function loadBootstrap() {
    const analyticalIndex = await load('analytical_index.json');
    const [runReport, captureLedger] = await Promise.all([
      load('ss_3g_run_report.json'),
      load('execution_capture_ledger.json')
    ]);
    return { analyticalIndex, runReport, captureLedger };
  }

  async function loadLeague(leaguePathOrName) {
    const entry = resolveSs3gLeagueEntry(index, leaguePathOrName);
    if (!entry) {
      throw err('SS3G_LEAGUE_NOT_FOUND', `ligue introuvable dans index.json : ${leaguePathOrName}`);
    }
    return load(entry.path);
  }

  async function loadProvenance() {
    return load('provenance.json');
  }

  async function loadMany(paths = [], { onProgress } = {}) {
    const unique = [...new Set((paths || []).filter(Boolean))];
    const total = unique.length;
    let completed = 0;
    const settled = await Promise.allSettled(
      unique.map(p =>
        load(p).then(
          doc => {
            completed += 1;
            onProgress?.({ completed, total, path: p, ok: true, error: null });
            return { path: p, doc };
          },
          reason => {
            completed += 1;
            const message = reason?.message || String(reason);
            onProgress?.({ completed, total, path: p, ok: false, error: message });
            throw reason;
          }
        )
      )
    );
    const loaded = {};
    const errors = {};
    for (let i = 0; i < unique.length; i += 1) {
      const item = settled[i];
      if (item.status === 'fulfilled') {
        loaded[item.value.path] = item.value.doc;
      } else {
        errors[unique[i]] = item.reason?.message || String(item.reason);
      }
    }
    return { loaded, errors };
  }

  function getStats() {
    return {
      diagnosticId: index.diagnostic_id,
      maxConcurrency: concurrencyLimit,
      networkRequests,
      leagueRequests,
      cacheHits,
      dedupedHits,
      bytesTransferred,
      loadedPaths: [...settledPaths],
      loadedLeaguePaths: [...loadedLeaguePaths],
      inFlightPaths: [...inFlightPaths],
      failedPaths: Object.fromEntries(failedPaths.entries())
    };
  }

  return {
    load,
    loadBootstrap,
    loadLeague,
    loadProvenance,
    loadMany,
    getStats
  };
}

/**
 * Exact O(1) index of Core V9 matches strictly keyed by Match_ID (zero heuristic).
 */
export function buildCoreMatchIndex(coreMatches = []) {
  const byMatchId = new Map();
  const duplicateIds = [];
  let missingIdCount = 0;

  for (const match of Array.isArray(coreMatches) ? coreMatches : []) {
    const id = isNonEmptyString(match?.Match_ID) ? match.Match_ID.trim() : '';
    if (!id) {
      missingIdCount += 1;
      continue;
    }
    if (byMatchId.has(id)) {
      duplicateIds.push(id);
      continue;
    }
    byMatchId.set(id, match);
  }

  return { byMatchId, duplicateIds, missingIdCount };
}

/**
 * Exact O(1) index of a loaded SS-3G league payload keyed strictly by match_id.
 */
export function indexSs3gLeagueMatches(leagueDoc) {
  const byMatchId = new Map();
  const matches = Array.isArray(leagueDoc?.matches) ? leagueDoc.matches : [];
  for (const m of matches) {
    if (isNonEmptyString(m?.match_id)) {
      byMatchId.set(m.match_id.trim(), m);
    }
  }
  return byMatchId;
}

/**
 * Exact 1:1 join between SS-3G `execution_capture_ledger.json` fixtures and Core V9 matches.
 * Strictly uses `fixture.match_id === coreMatch.Match_ID` (zero fuzzy matching).
 */
export function joinLedgerWithCoreMatches(ledgerDoc, coreMatches = [], indexDoc = null) {
  const coreIndex = buildCoreMatchIndex(coreMatches);
  const fixtures = Array.isArray(ledgerDoc?.fixtures) ? ledgerDoc.fixtures : [];
  const rows = [];
  const byMatchId = new Map();
  const unmatchedLedgerIds = [];
  const seenLedgerIds = new Set();

  for (const fixture of fixtures) {
    const matchId = isNonEmptyString(fixture?.match_id) ? fixture.match_id.trim() : '';
    if (!matchId) continue;
    seenLedgerIds.add(matchId);

    const coreMatch = coreIndex.byMatchId.get(matchId) || null;
    const leagueEntry = indexDoc ? resolveSs3gLeagueEntry(indexDoc, fixture.league) : null;

    let joinStatus = 'UNMATCHED_CORE';
    let contradictionReason = null;

    if (coreMatch) {
      const sameLeague =
        normalizeLeagueLookupKey(coreMatch.League) === normalizeLeagueLookupKey(fixture.league);
      if (!sameLeague) {
        joinStatus = 'CONTRADICTORY_IDENTITY';
        contradictionReason = `Ligue contradictoire : SS-3G="${fixture.league}" vs Core="${coreMatch.League}"`;
      } else {
        joinStatus = 'MATCHED';
      }
    } else {
      unmatchedLedgerIds.push(matchId);
    }

    const row = {
      matchId,
      fixture: fixture.fixture || coreMatch?.Matchup || matchId,
      league: fixture.league || coreMatch?.League || '',
      leaguePath: leagueEntry?.path || null,
      kickoffUtc: fixture.kickoff_utc || coreMatch?.kickoff_utc || null,
      matchDate: coreMatch?.Match_Date || coreMatch?.date || null,
      captureCategory: fixture.ss3g_capture_category || 'UNKNOWN',
      wallClockCaptureCategory: fixture.wall_clock_capture_category || null,
      prospectiveAdmissible: Boolean(fixture.prospective_cohort_admissible),
      upstreamPitStatus: fixture.upstream_pit_status || 'UNKNOWN',
      v9LiveEligiblePublished: fixture.v9_live_eligible_published ?? null,
      prospectiveDedupKey: fixture.prospective_dedup_key || null,
      joinStatus,
      contradictionReason,
      coreMatch
    };

    rows.push(row);
    byMatchId.set(matchId, row);
  }

  const coreOnlyIds = [];
  for (const coreId of coreIndex.byMatchId.keys()) {
    if (!seenLedgerIds.has(coreId)) {
      coreOnlyIds.push(coreId);
    }
  }

  const matchedCount = rows.filter(r => r.joinStatus === 'MATCHED').length;
  const contradictoryCount = rows.filter(r => r.joinStatus === 'CONTRADICTORY_IDENTITY').length;

  return {
    rows,
    byMatchId,
    totalLedgerFixtures: rows.length,
    totalCoreMatches: coreIndex.byMatchId.size,
    matchedCount,
    contradictoryCount,
    unmatchedLedgerIds,
    coreOnlyIds,
    duplicateCoreIds: coreIndex.duplicateIds,
    joinIntegrity:
      matchedCount === rows.length &&
      rows.length === coreIndex.byMatchId.size &&
      contradictoryCount === 0 &&
      coreIndex.duplicateIds.length === 0
        ? 'EXACT_1_TO_1'
        : 'PARTIAL_OR_CONFLICT'
  };
}

/**
 * Exact 1:1 verification when opening a detailed SS-3G match record alongside its Core V9 row.
 */
export function joinDetailedSs3gMatchWithCore(ss3gMatch, coreByMatchId) {
  if (!isPlainObject(ss3gMatch) || !isNonEmptyString(ss3gMatch.match_id)) {
    return {
      status: 'INVALID_SS3G_MATCH',
      ss3gMatch: null,
      coreMatch: null,
      contradictionReason: 'Identifiant match_id absent sur l’enregistrement SS-3G.'
    };
  }
  const matchId = ss3gMatch.match_id.trim();
  const coreMatch = coreByMatchId instanceof Map ? coreByMatchId.get(matchId) || null : null;
  if (!coreMatch) {
    return {
      status: 'UNMATCHED_CORE',
      ss3gMatch,
      coreMatch: null,
      contradictionReason: `Match_ID "${matchId}" introuvable dans la matrice Core V9 active.`
    };
  }
  const sameLeague =
    normalizeLeagueLookupKey(coreMatch.League) === normalizeLeagueLookupKey(ss3gMatch.league);
  const coreDate = coreMatch.Match_Date || coreMatch.date || null;
  const sameDate = !coreDate || !ss3gMatch.match_date || coreDate === ss3gMatch.match_date;

  if (!sameLeague || !sameDate) {
    return {
      status: 'CONTRADICTORY_IDENTITY',
      ss3gMatch,
      coreMatch: null,
      contradictionReason: !sameLeague
        ? `Contradiction ligue (${ss3gMatch.league} vs ${coreMatch.League})`
        : `Contradiction date (${ss3gMatch.match_date} vs ${coreDate})`
    };
  }
  return {
    status: 'MATCHED',
    ss3gMatch,
    coreMatch,
    contradictionReason: null
  };
}

/**
 * Builds the explicit cross-source availability matrix (Mitigation MAJOR-3).
 * Never masks partial or absent sources as neutral/available.
 */
export function buildSourceAvailabilityMatrix({
  coreMatches = [],
  ss3gIndex = null,
  runReport = null,
  ledgerDoc = null,
  joinSummary = null,
  piLightIndex = null,
  piAdvancedIndex = null,
  tpiStatus = null,
  tpiIntegrityErrorCount = 0
} = {}) {
  const totalRunMatches = runReport?.matches_total ?? coreMatches.length ?? 0;
  const ss3gLeagues = ss3gIndex?.leagues?.length ?? 0;

  const piLightMatches =
    typeof piLightIndex?.counts?.in_campaign_scope === 'number'
      ? piLightIndex.counts.in_campaign_scope
      : typeof piLightIndex?.counts?.matches === 'number'
        ? piLightIndex.counts.matches
        : null;
  const piLightLeagues = piLightIndex?.documents
    ? Object.keys(piLightIndex.documents).filter(p => p.startsWith('leagues/')).length
    : 0;

  const piAdvLeagues = Array.isArray(piAdvancedIndex?.leagues) ? piAdvancedIndex.leagues.length : 0;

  const unavailDeps = Array.isArray(runReport?.unavailable_run_dependencies)
    ? runReport.unavailable_run_dependencies
    : [];
  const fiUnavailableInRun = unavailDeps.some(dep => /football_intelligence/i.test(String(dep)));
  const fiStatus = !ss3gIndex
    ? 'UNAVAILABLE_SESSION'
    : fiUnavailableInRun
      ? 'UNAVAILABLE_SESSION'
      : 'AVAILABLE';
  const fiCoverageText = !ss3gIndex
    ? 'Indisponible (source SS-3G absente)'
    : fiUnavailableInRun
      ? 'Indisponible dans les dépendances SS-3G de ce RUN'
      : 'Elo & Opp. Quality projetés dans SS-3G (MD-7)';

  const hasTpiIntegrityErrors = Number.isFinite(tpiIntegrityErrorCount) && tpiIntegrityErrorCount > 0;
  let tpiEntryStatus = 'UNAVAILABLE_SESSION';
  let tpiCoverageText = '0 fichier / indisponible dans ce RUN';
  if (tpiStatus === 'ready' && !hasTpiIntegrityErrors) {
    tpiEntryStatus = 'AVAILABLE';
    tpiCoverageText = 'Actif (validé au chargement)';
  } else if (tpiStatus === 'ready' && hasTpiIntegrityErrors) {
    tpiEntryStatus = 'PARTIAL';
    tpiCoverageText = 'Actif partiel (ligues en erreur d’intégrité exclues)';
  } else if (tpiStatus === 'integrity_error') {
    tpiEntryStatus = 'INTEGRITY_ERROR';
    tpiCoverageText = 'Erreur d’intégrité des données (exclu fail-closed)';
  } else if (tpiStatus === 'loading') {
    tpiEntryStatus = 'LOADING';
    tpiCoverageText = 'Chargement de la session TPI…';
  } else if (tpiStatus === 'idle') {
    tpiEntryStatus = 'IDLE';
    tpiCoverageText = 'Non chargé (session en attente)';
  }

  return [
    {
      id: 'ss3g',
      label: 'SS-3G Shadow 2.0',
      status: ss3gIndex ? 'AVAILABLE' : 'UNAVAILABLE_SESSION',
      coverageText: ss3gIndex ? `${totalRunMatches} matchs · ${ss3gLeagues} ligues (ligues à la demande)` : 'Absent',
      authority: 'ANALYTICAL_SHADOW · decision_effect=NONE'
    },
    {
      id: 'core_v9',
      label: 'Core V9 Matrix',
      status: joinSummary?.joinIntegrity === 'EXACT_1_TO_1' ? 'AVAILABLE' : coreMatches.length > 0 ? 'PARTIAL' : 'UNAVAILABLE_SESSION',
      coverageText: joinSummary
        ? `${joinSummary.matchedCount}/${joinSummary.totalLedgerFixtures} jointure exacte Match_ID`
        : `${coreMatches.length} matchs`,
      authority: 'Natifs V9 (en mémoire)'
    },
    {
      id: 'series_v9',
      label: 'Series ↔ V9 Diagnostic',
      status: 'ON_DEMAND',
      coverageText: 'Chargement différé par ligue (J5)',
      authority: 'EXPERIMENTAL_DESCRIPTIVE_ONLY · PIT_UNVERIFIED'
    },
    {
      id: 'football_intel',
      label: 'Football Intelligence',
      status: fiStatus,
      coverageText: fiCoverageText,
      authority: 'Descriptif · decision_effect=NONE'
    },
    {
      id: 'pi_light',
      label: 'PI Light (P3)',
      status: piLightIndex
        ? piLightMatches !== null && piLightMatches < totalRunMatches
          ? 'PARTIAL'
          : 'AVAILABLE'
        : 'UNAVAILABLE_SESSION',
      coverageText: piLightIndex
        ? `${piLightMatches ?? '?'} / ${totalRunMatches} matchs (${piLightLeagues} ligue${piLightLeagues > 1 ? 's' : ''})`
        : 'Absent de la session',
      authority: 'Périmètre campagne P3'
    },
    {
      id: 'pi_advanced',
      label: 'PI Advanced (P0)',
      status: piAdvancedIndex ? 'ON_DEMAND' : 'UNAVAILABLE_SESSION',
      coverageText: piAdvancedIndex ? `${piAdvLeagues} ligues (non préchargé)` : 'Absent de la session',
      authority: 'ANALYTICAL_DECISION_SUPPORT_ONLY'
    },
    {
      id: 'tpi',
      label: 'Team & Player Intel',
      status: tpiEntryStatus,
      coverageText: tpiCoverageText,
      authority: 'DATA-005 pré-match'
    },
    {
      id: 'replays',
      label: 'Résultats / Replays',
      status: 'NOT_PUBLISHED_WEB',
      coverageText: 'Non publié côté Web (aucun dossier replays/)',
      authority: 'Pipeline read-only séparé (EVAL-001)'
    }
  ];
}

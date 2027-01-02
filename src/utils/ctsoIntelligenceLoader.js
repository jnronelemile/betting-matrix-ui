/**
 * TITANIUM WEB — CTSO Structured Intelligence (WEB-025 · EVAL-002/C5)
 * Contractual read-only data access layer for `/data/titanium_v2/ctso/`.
 *
 * Strictly enforces:
 * - Versioned manifest & generation identity (`ctso_structured_intelligence_index/1.0`)
 * - Core RUN / matrix_sha256 / batch_sha256 compatibility (+ optional SS-3G diagnostic_id)
 * - Bounded-concurrency selective loading by league (never fetches all leagues upfront)
 * - Byte length and SHA-256 verification on downloaded league payloads
 * - Exact 1:1 `match_id` join with strict HOME/AWAY orientation check
 *
 * Zero predictive recalculation. Zero mutation of source artifacts.
 */

import {
  areSessionsCompatible,
  canonicalSessionId,
  matchTeamNames,
} from './titaniumLoader.js';

export const CTSO_BASE = '/data/titanium_v2/ctso';
export const CTSO_INDEX_SCHEMA = 'ctso_structured_intelligence_index/1.0';
export const CTSO_LEAGUE_SCHEMA = 'ctso_structured_intelligence_league/1.0';

export const CTSO_FAMILIES = Object.freeze(['CORNERS', 'SHOTS', 'SOT', 'THROWS']);
export const CTSO_SCOPES = Object.freeze(['COMMON', 'H2H', 'TEAM_HOME', 'TEAM_AWAY', 'TOTAL']);
export const CTSO_SIDES = Object.freeze(['HOME', 'AWAY', 'GLOBAL']);

const CTSO_ALLOWED_PROFILES = new Set(['ARCHIVE_PINNED', 'CURRENT']);
const CTSO_LEAGUE_TABLES = Object.freeze([
  'matches',
  'families',
  'expressions',
  'predicates',
  'findings',
  'series',
  'signals',
  'receipts',
  'references',
  'annotations',
]);

const SHA256_RE = /^[a-f0-9]{64}$/;
const SAFE_LEAGUE_PATH_RE = /^leagues\/[a-z0-9_]+\.json$/;

const err = (code, message) => {
  const error = new Error(`CTSO Intelligence : ${message}`);
  error.code = code;
  return error;
};

const isNonEmptyString = value => typeof value === 'string' && value.trim().length > 0;
const isPlainObject = value =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

export function normalizeCtsoLeagueKey(value) {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

/**
 * Lightweight fail-open probe of `/data/titanium_v2/ctso/index.json` (~4 KB, 0 league fetched).
 * Returns `null` when absent (404/410 or SPA HTML fallback).
 */
export async function probeCtsoIndex(base = CTSO_BASE, fetchFn = fetch) {
  const cleanBase = String(base || CTSO_BASE).replace(/\/+$/, '');
  const response = await fetchFn(`${cleanBase}/index.json`, { cache: 'no-store' });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) {
    throw err('CTSO_PROBE_HTTP_ERROR', `HTTP ${response.status} pour ${cleanBase}/index.json`);
  }
  const text = await response.text();
  if (/^\s*<!doctype html/i.test(text) || /^\s*<html/i.test(text)) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw err('CTSO_PROBE_INVALID_JSON', `JSON invalide : ${cleanBase}/index.json`);
  }
}

/**
 * Fail-closed validation of `ctso/index.json` against the active Core V9 session
 * (and optional SS-3G index when available).
 */
export function validateCtsoIndex(index, coreSession, ss3gIndex = null) {
  if (!isPlainObject(index)) {
    throw err('CTSO_INDEX_INVALID', 'index.json absent ou non-objet');
  }
  if (index.schema_version !== CTSO_INDEX_SCHEMA) {
    throw err(
      'CTSO_SCHEMA_INVALID',
      `schema_version invalide (${index.schema_version ?? 'absent'}, attendu ${CTSO_INDEX_SCHEMA})`
    );
  }
  if (index.decision_effect !== 'NONE') {
    throw err(
      'CTSO_DECISION_EFFECT_INVALID',
      `decision_effect invalide (${index.decision_effect ?? 'absent'}, attendu NONE)`
    );
  }
  if (!SHA256_RE.test(index.generation_id || '')) {
    throw err('CTSO_GENERATION_ID_INVALID', 'generation_id absent ou invalide dans index.json');
  }

  const binding = index.binding;
  if (!isPlainObject(binding)) {
    throw err('CTSO_BINDING_INVALID', 'bloc binding absent dans index.json');
  }
  if (!isNonEmptyString(binding.run_id)) {
    throw err('CTSO_BINDING_MISSING_RUN', 'binding.run_id absent dans index.json');
  }
  for (const field of ['matrix_sha256', 'source_id', 'selection_result_id', 'diagnostic_id']) {
    if (!SHA256_RE.test(binding[field] || '')) {
      throw err('CTSO_BINDING_INVALID_HASH', `empreinte binding.${field} invalide dans index.json`);
    }
  }
  if (binding.batch_sha256 !== null && binding.batch_sha256 !== undefined) {
    if (!SHA256_RE.test(binding.batch_sha256)) {
      throw err('CTSO_BINDING_INVALID_BATCH_SHA', 'empreinte binding.batch_sha256 invalide dans index.json');
    }
  }
  if (!CTSO_ALLOWED_PROFILES.has(binding.profile)) {
    throw err(
      'CTSO_BINDING_INVALID_PROFILE',
      `binding.profile invalide (${binding.profile ?? 'absent'})`
    );
  }

  const docs = index.documents;
  if (!isPlainObject(docs) || Object.keys(docs).length === 0) {
    throw err('CTSO_DOCUMENTS_INVALID', 'table documents absente ou vide dans index.json');
  }
  const seenNormalized = new Set();
  for (const [relPath, meta] of Object.entries(docs)) {
    if (!SAFE_LEAGUE_PATH_RE.test(relPath)) {
      throw err('CTSO_DOCUMENT_PATH_INVALID', `chemin de ligue non autorisé : ${relPath}`);
    }
    if (
      !isPlainObject(meta) ||
      !Number.isSafeInteger(meta.bytes) ||
      meta.bytes < 0 ||
      !SHA256_RE.test(meta.sha256 || '')
    ) {
      throw err('CTSO_DOCUMENT_META_INVALID', `métadonnées bytes/sha256 invalides : ${relPath}`);
    }
    const slug = relPath.slice(8, -5);
    const norm = normalizeCtsoLeagueKey(slug);
    if (seenNormalized.has(norm)) {
      throw err('CTSO_LEAGUE_DUPLICATE', `doublon de ligue détecté : ${relPath}`);
    }
    seenNormalized.add(norm);
  }

  // Core session compatibility checks
  const coreRunId = isNonEmptyString(coreSession?.runId) ? coreSession.runId.trim() : '';
  const coreSessionId = isNonEmptyString(coreSession?.sessionId) ? coreSession.sessionId.trim() : '';
  if (!coreRunId && !coreSessionId) {
    throw err('CTSO_CORE_SESSION_UNAVAILABLE', 'identité Core indisponible (runId / sessionId)');
  }
  if (coreRunId && !areSessionsCompatible(binding.run_id, '', coreRunId)) {
    throw err(
      'CTSO_SESSION_MISMATCH',
      `session incompatible (CTSO=${canonicalSessionId(binding.run_id)} vs Core=${canonicalSessionId(coreRunId)})`
    );
  }
  if (coreSessionId && !areSessionsCompatible(binding.run_id, coreSessionId, '')) {
    throw err(
      'CTSO_SESSION_MISMATCH',
      `session incompatible (CTSO=${canonicalSessionId(binding.run_id)} vs Core=${canonicalSessionId(coreSessionId)})`
    );
  }

  const coreMatrixSha = isNonEmptyString(coreSession?.sourceMatrixSha256)
    ? coreSession.sourceMatrixSha256.trim()
    : '';
  if (!coreMatrixSha) {
    throw err('CTSO_CORE_MATRIX_SHA_UNAVAILABLE', 'empreinte Core sourceMatrixSha256 indisponible');
  }
  if (coreMatrixSha !== binding.matrix_sha256) {
    throw err('CTSO_MATRIX_SHA_MISMATCH', 'empreinte matrix_sha256 incompatible avec la matrice Core active');
  }

  if (binding.batch_sha256) {
    const coreBatchSha = isNonEmptyString(coreSession?.sourceBatchSha256)
      ? coreSession.sourceBatchSha256.trim()
      : '';
    if (!coreBatchSha) {
      throw err('CTSO_CORE_BATCH_SHA_UNAVAILABLE', 'empreinte Core sourceBatchSha256 indisponible');
    }
    if (coreBatchSha !== binding.batch_sha256) {
      throw err('CTSO_BATCH_SHA_MISMATCH', 'empreinte batch_sha256 incompatible avec le batch matches_to_predict actif');
    }
  }

  if (isPlainObject(ss3gIndex) && isNonEmptyString(ss3gIndex.diagnostic_id)) {
    if (ss3gIndex.diagnostic_id !== binding.diagnostic_id) {
      throw err(
        'CTSO_SS3G_DIAGNOSTIC_MISMATCH',
        'diagnostic_id CTSO différent du bundle SS-3G actif'
      );
    }
  }

  return index;
}

/**
 * Returns sorted league descriptors derived purely from `index.json`.
 */
export function getCtsoLeagueEntries(index) {
  if (!isPlainObject(index?.documents)) return [];
  const covMap = isPlainObject(index.coverage_by_league) ? index.coverage_by_league : {};
  return Object.entries(index.documents)
    .filter(([relPath]) => SAFE_LEAGUE_PATH_RE.test(relPath))
    .map(([relPath, meta]) => ({
      path: relPath,
      slug: relPath.slice(8, -5),
      bytes: meta.bytes,
      sha256: meta.sha256,
      coverage: covMap[relPath] || null,
    }))
    .sort((a, b) => a.slug.localeCompare(b.slug));
}

/**
 * Exact resolution of a league name (e.g. `PremierLeague`) or path to `leagues/<key>.json`.
 */
export function resolveCtsoLeaguePath(index, leagueNameOrPath) {
  if (!isPlainObject(index?.documents) || !isNonEmptyString(leagueNameOrPath)) return null;
  const raw = leagueNameOrPath.trim();
  if (Object.prototype.hasOwnProperty.call(index.documents, raw)) {
    return raw;
  }
  const target = normalizeCtsoLeagueKey(raw);
  if (!target) return null;
  const entries = getCtsoLeagueEntries(index);
  const matches = entries.filter(item => normalizeCtsoLeagueKey(item.slug) === target);
  return matches.length === 1 ? matches[0].path : null;
}

/**
 * Isolated, byte-length + SHA-256 verifying, bounded-concurrency client for one CTSO generation.
 */
export function createCtsoClient(
  index,
  { base = CTSO_BASE, fetchFn = fetch, cryptoFn = globalThis.crypto, maxConcurrency = 2 } = {}
) {
  const cleanBase = String(base || CTSO_BASE).replace(/\/+$/, '');
  const concurrencyLimit = Math.max(1, Number.isFinite(maxConcurrency) ? Math.floor(maxConcurrency) : 2);
  const docs = isPlainObject(index?.documents) ? index.documents : {};
  const binding = index?.binding || {};

  const cache = new Map();
  const settledPaths = new Set();
  const inFlightPaths = new Set();
  const failedPaths = new Map();
  const queue = [];
  let activeCount = 0;
  let networkRequests = 0;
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
            if (queue.length > 0) queue.shift()();
          });
      };
      if (activeCount < concurrencyLimit) execute();
      else queue.push(execute);
    });
  }

  function validateLeagueDoc(relPath, doc) {
    if (!isPlainObject(doc)) {
      throw err('CTSO_LEAGUE_INVALID', `document de ligue non-objet : ${relPath}`);
    }
    if (doc.schema_version !== CTSO_LEAGUE_SCHEMA) {
      throw err(
        'CTSO_LEAGUE_SCHEMA_INVALID',
        `schema_version invalide dans ${relPath} (${doc.schema_version ?? 'absent'})`
      );
    }
    for (const [key, expected] of Object.entries(binding)) {
      if (doc[key] !== expected) {
        throw err(
          'CTSO_LEAGUE_BINDING_MISMATCH',
          `liaison ${key} incompatible dans ${relPath}`
        );
      }
    }
    for (const table of CTSO_LEAGUE_TABLES) {
      if (!isPlainObject(doc[table])) {
        throw err('CTSO_LEAGUE_TABLE_INVALID', `table "${table}" absente ou invalide dans ${relPath}`);
      }
    }
    if (!Array.isArray(doc.resolution)) {
      throw err('CTSO_LEAGUE_TABLE_INVALID', `table "resolution" invalide dans ${relPath}`);
    }
  }

  async function loadLeague(leaguePathOrName) {
    const relPath = resolveCtsoLeaguePath(index, leaguePathOrName);
    if (!relPath || !SAFE_LEAGUE_PATH_RE.test(relPath)) {
      throw err('CTSO_LEAGUE_NOT_FOUND', `ligue introuvable dans index.json : ${leaguePathOrName}`);
    }
    const meta = docs[relPath];
    const cacheKey = `${cleanBase}::${index.generation_id}::${relPath}`;
    if (cache.has(cacheKey)) {
      if (settledPaths.has(relPath)) cacheHits += 1;
      else dedupedHits += 1;
      return cache.get(cacheKey);
    }

    inFlightPaths.add(relPath);
    failedPaths.delete(relPath);

    const pending = runQueued(async () => {
      if (typeof cryptoFn?.subtle?.digest !== 'function') {
        throw err(
          'CTSO_WEBCRYPTO_UNAVAILABLE',
          'vérification SHA-256 impossible : WebCrypto (crypto.subtle) indisponible'
        );
      }
      networkRequests += 1;
      const res = await fetchFn(`${cleanBase}/${relPath}`, { cache: 'no-store' });
      if (!res.ok) {
        throw err('CTSO_HTTP_ERROR', `HTTP ${res.status} : ${relPath}`);
      }
      const bytes = await res.arrayBuffer();
      bytesTransferred += bytes.byteLength;

      if (bytes.byteLength !== meta.bytes) {
        throw err(
          'CTSO_BYTES_MISMATCH',
          `taille incorrecte : ${relPath} (attendu ${meta.bytes}, reçu ${bytes.byteLength})`
        );
      }

      const hash = Array.from(
        new Uint8Array(await cryptoFn.subtle.digest('SHA-256', bytes)),
        x => x.toString(16).padStart(2, '0')
      ).join('');
      if (hash !== meta.sha256) {
        throw err('CTSO_SHA256_MISMATCH', `SHA-256 incorrect : ${relPath}`);
      }

      let doc;
      try {
        doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      } catch {
        throw err('CTSO_INVALID_JSON', `JSON invalide : ${relPath}`);
      }

      validateLeagueDoc(relPath, doc);
      settledPaths.add(relPath);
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

  async function loadMany(paths = [], { onProgress } = {}) {
    const unique = [...new Set((paths || []).filter(Boolean))];
    const total = unique.length;
    let completed = 0;
    const settled = await Promise.allSettled(
      unique.map(p =>
        loadLeague(p).then(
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
      if (item.status === 'fulfilled') loaded[item.value.path] = item.value.doc;
      else errors[unique[i]] = item.reason?.message || String(item.reason);
    }
    return { loaded, errors };
  }

  function getStats() {
    return {
      generationId: index.generation_id,
      maxConcurrency: concurrencyLimit,
      networkRequests,
      cacheHits,
      dedupedHits,
      bytesTransferred,
      loadedLeaguePaths: [...settledPaths],
      inFlightPaths: [...inFlightPaths],
      failedPaths: Object.fromEntries(failedPaths.entries()),
    };
  }

  return {
    loadLeague,
    loadMany,
    getStats,
  };
}

/**
 * Computes global coverage aggregates directly from `index.coverage_by_league`
 * without loading any league payload.
 */
export function summarizeCtsoIndexCoverage(index) {
  const entries = getCtsoLeagueEntries(index);
  const totals = {
    leagues: entries.length,
    bytes: 0,
    matches: 0,
    catalogues: 0,
    expressions: 0,
    predicates: 0,
    l1: 0,
    l2: 0,
    l3: 0,
    l4: 0,
    expertisedExpressions: 0,
    findings: 0,
    annotations: 0,
    findingsAnnotated: 0,
    findingsUnannotated: 0,
    seriesByStatus: {},
    resolution: {},
  };
  for (const entry of entries) {
    totals.bytes += entry.bytes || 0;
    const cov = entry.coverage;
    if (!cov) continue;
    totals.matches += cov.native?.matches || 0;
    totals.catalogues += cov.native?.catalogues || 0;
    totals.expressions += cov.native?.expressions || 0;
    totals.predicates += cov.native?.predicates || 0;
    totals.l1 += cov.expertise?.l1 || 0;
    totals.l2 += cov.expertise?.l2 || 0;
    totals.l3 += cov.expertise?.l3 || 0;
    totals.l4 += cov.expertise?.l4 || 0;
    totals.expertisedExpressions +=
      (cov.expertise?.expressions_by_status?.L3_L4 || 0) +
      (cov.expertise?.expressions_by_status?.L3_ONLY || 0);
    totals.findings += cov.findings?.consolidated || 0;
    totals.annotations += cov.annotations?.count || 0;
    totals.findingsAnnotated += cov.annotations?.findings_annotated || 0;
    totals.findingsUnannotated += cov.annotations?.findings_unannotated || 0;
    for (const [k, v] of Object.entries(cov.expertise?.series_by_status || {})) {
      totals.seriesByStatus[k] = (totals.seriesByStatus[k] || 0) + (v || 0);
    }
    for (const [k, v] of Object.entries(cov.resolution || {})) {
      totals.resolution[k] = (totals.resolution[k] || 0) + (v || 0);
    }
  }
  return totals;
}

/**
 * Exact 1:1 join between a CTSO match record and the Core V9 match map (`Match_ID`).
 * Strictly verifies league and HOME/AWAY orientation without ever swapping teams.
 */
export function joinCtsoMatchWithCore(ctsoMatch, coreByMatchId) {
  const id = ctsoMatch?.identity;
  if (!isPlainObject(id) || !isNonEmptyString(id.match_id)) {
    return {
      status: 'INVALID_CTSO_MATCH',
      coreMatch: null,
      reason: 'Identifiant match_id absent sur la rencontre CTSO.',
    };
  }
  const matchId = id.match_id.trim();
  const coreMatch = coreByMatchId instanceof Map ? coreByMatchId.get(matchId) || null : null;
  if (!coreMatch) {
    return {
      status: 'UNMATCHED_CORE',
      coreMatch: null,
      reason: `Match_ID "${matchId}" introuvable dans la matrice Core V9.`,
    };
  }

  if (normalizeCtsoLeagueKey(coreMatch.League) !== normalizeCtsoLeagueKey(id.league)) {
    return {
      status: 'CONTRADICTORY_IDENTITY',
      coreMatch: null,
      reason: `Ligue contradictoire : CTSO="${id.league}" vs Core="${coreMatch.League}".`,
    };
  }

  const ctsoHome = id.teams?.HOME || '';
  const ctsoAway = id.teams?.AWAY || '';
  const matchupParts = String(coreMatch.Matchup || '').split(' vs ');
  if (ctsoHome && ctsoAway && matchupParts.length >= 2) {
    const coreHome = matchupParts[0].trim();
    const coreAway = matchupParts[1].trim();
    const directOk = matchTeamNames(ctsoHome, coreHome) && matchTeamNames(ctsoAway, coreAway);
    if (!directOk) {
      const inverted = matchTeamNames(ctsoHome, coreAway) && matchTeamNames(ctsoAway, coreHome);
      return {
        status: 'CONTRADICTORY_IDENTITY',
        coreMatch: null,
        reason: inverted
          ? `Orientation HOME/AWAY inversée : CTSO="${ctsoHome} vs ${ctsoAway}" vs Core="${coreHome} vs ${coreAway}".`
          : `Équipes contradictoires : CTSO="${ctsoHome} vs ${ctsoAway}" vs Core="${coreHome} vs ${coreAway}".`,
      };
    }
  }

  return {
    status: 'MATCHED',
    coreMatch,
    reason: null,
  };
}

// =============================================================================
// Module-level session-scoped cache & UI state store (persists across unmounts)
// Automatically invalidated on any RUN, generation_id, matrix_sha256 or batch_sha256 change.
// =============================================================================

let activeSessionStore = null;

export function buildCtsoSessionStoreKey(index, base = CTSO_BASE) {
  const cleanBase = String(base || CTSO_BASE).replace(/\/+$/, '');
  if (!isPlainObject(index) || !isPlainObject(index.binding)) return '';
  const b = index.binding;
  return [
    cleanBase,
    index.generation_id || '',
    b.run_id || '',
    b.matrix_sha256 || '',
    b.batch_sha256 || '',
    b.diagnostic_id || '',
  ].join('::');
}

export function getOrCreateCtsoSessionStore(
  index,
  { base = CTSO_BASE, fetchFn = fetch, cryptoFn = globalThis.crypto, maxConcurrency = 2 } = {}
) {
  const key = buildCtsoSessionStoreKey(index, base);
  if (!key) {
    throw err('CTSO_STORE_KEY_INVALID', 'impossible de construire la clé de session CTSO');
  }
  if (activeSessionStore && activeSessionStore.key === key) {
    return activeSessionStore;
  }
  // Invalidate previous store strictly when RUN / generation / source identity changes
  activeSessionStore = {
    key,
    generationId: index.generation_id,
    runId: index.binding?.run_id || null,
    client: createCtsoClient(index, { base, fetchFn, cryptoFn, maxConcurrency }),
    indexedLeagues: {},
    leagueErrors: {},
    fiCacheByMatchId: {},
    piIndexState: { status: 'IDLE', index: null, reason: null },
    piLeaguesByName: {},
    uiState: {
      lens: 'selections',
      stanceScope: 'retained',
      selectedLeaguePath: '',
      selectedMatchId: '',
      activeFamily: 'SHOTS',
      filters: null,
      railWidth: 296,
      railLeaguesRatio: 0.34,
      railOpen: true,
      railDensity: 'analytical',
      railMatchSearch: '',
    },
    createdAt: Date.now(),
  };
  return activeSessionStore;
}

export function clearCtsoSessionStore() {
  activeSessionStore = null;
}

export function getCtsoSessionStoreSnapshot() {
  if (!activeSessionStore) return null;
  return {
    key: activeSessionStore.key,
    generationId: activeSessionStore.generationId,
    runId: activeSessionStore.runId,
    loadedLeaguePaths: Object.keys(activeSessionStore.indexedLeagues),
    metrics: activeSessionStore.client.getStats(),
  };
}

/**
 * TITANIUM Prediction Intelligence — Consolidated RUN Artifacts Loader (WEB-016 Lot 3)
 *
 * Charge, vérifie (SHA-256 + matrice d'identités spécifique par artefact) et met en cache
 * les 8 artefacts consolidés (`coverage`, `tickets`, `discoveries`, `portfolio`,
 * `catalogue_b`, `catalogue_c`, `sealed_reviews`, `match_total_overview`) exclusivement
 * via `index.json`, sans import circulaire avec `predictionIntelligenceLoader.js`.
 */

import {
  PREDICTION_INTELLIGENCE_BASE_URL,
  CONSOLIDATED_PI_CONTRACT_FAMILY,
  detectContractFamily,
  registerPredictionIntelligenceCacheInvalidator
} from './predictionIntelligenceLoader.js';

export const COVERAGE_MATCH_STATUSES = Object.freeze([
  'COMPOSED',
  'SEALED_NOT_COMPOSED',
  'PENDING_IN_SCOPE',
  'OUTSIDE_SCOPE'
]);

const COVERAGE_MATCH_STATUS_SET = new Set(COVERAGE_MATCH_STATUSES);

export const DISCOVERY_DECISIONS = Object.freeze([
  'SELECTED',
  'QUALIFIED',
  'REFUSED',
  'EXPIRED_AFTER_SELECTION'
]);

const DISCOVERY_DECISION_SET = new Set(DISCOVERY_DECISIONS);

export const SHA256_VERIFICATION_STATUS = Object.freeze({
  VERIFIED: 'VERIFIED',
  MISMATCH: 'MISMATCH',
  UNVERIFIABLE: 'UNVERIFIABLE'
});

/**
 * Matrice d'identités et schémas canoniques exacte par artefact consolidé
 * (conforme à `tools/diagnostics/prediction_analyst/run_consolidator.py`).
 */
export const CONSOLIDATED_ARTIFACT_SPECS = Object.freeze({
  coverage: Object.freeze({
    indexKey: 'coverage',
    schemaVersion: 'pi_run_consolidated_coverage/1.0',
    pathRegex: /^coverage\.json$/,
    requiresSourceAnalysisId: true,
    requiresMatrixSha256: true,
    requiresDecisionAuthorityNone: false
  }),
  tickets: Object.freeze({
    indexKey: 'tickets',
    schemaVersion: 'pi_run_consolidated_tickets/1.0',
    pathRegex: /^tickets\.json$/,
    requiresSourceAnalysisId: true,
    requiresMatrixSha256: false,
    requiresDecisionAuthorityNone: false
  }),
  discoveries: Object.freeze({
    indexKey: 'discoveries',
    schemaVersion: 'pi_run_consolidated_discoveries/1.0',
    pathRegex: /^discoveries\.json$/,
    requiresSourceAnalysisId: true,
    requiresMatrixSha256: false,
    requiresDecisionAuthorityNone: false
  }),
  portfolio: Object.freeze({
    indexKey: 'portfolio',
    schemaVersion: 'pi_run_consolidated_portfolio/1.0',
    pathRegex: /^portfolio\.json$/,
    requiresSourceAnalysisId: false,
    requiresMatrixSha256: false,
    requiresDecisionAuthorityNone: true
  }),
  catalogue_b: Object.freeze({
    indexKey: 'catalogue_b',
    schemaVersion: 'pi_run_consolidated_catalogue_b/1.0',
    pathRegex: /^catalogues\/b\.json$/,
    requiresSourceAnalysisId: true,
    requiresMatrixSha256: false,
    requiresDecisionAuthorityNone: false
  }),
  catalogue_c: Object.freeze({
    indexKey: 'catalogue_c',
    schemaVersion: 'pi_run_consolidated_catalogue_c/1.0',
    pathRegex: /^catalogues\/c\.json$/,
    requiresSourceAnalysisId: true,
    requiresMatrixSha256: false,
    requiresDecisionAuthorityNone: false
  }),
  sealed_reviews: Object.freeze({
    indexKey: 'sealed_reviews',
    schemaVersion: 'pi_run_consolidated_sealed_reviews/1.0',
    pathRegex: /^catalogues\/sealed_reviews\.json$/,
    requiresSourceAnalysisId: true,
    requiresMatrixSha256: false,
    requiresDecisionAuthorityNone: false
  }),
  match_total_overview: Object.freeze({
    indexKey: 'match_total_overview',
    schemaVersion: 'pi_run_consolidated_match_total_overview/1.0',
    pathRegex: /^catalogues\/match_total_overview\.json$/,
    requiresSourceAnalysisId: true,
    requiresMatrixSha256: false,
    requiresDecisionAuthorityNone: false
  })
});

const consolidatedCache = {
  artifactByKey: new Map(),
  inFlight: new Map()
};

function normalizeBaseUrl(baseUrl) {
  return String(baseUrl || PREDICTION_INTELLIGENCE_BASE_URL).replace(/\/+$/, '');
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidSha256Hex(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value.trim());
}

function makeValidationError(code, message, details = null) {
  const err = new Error(message);
  err.code = code;
  if (details) err.details = details;
  return err;
}

function createAbortError() {
  const err = new Error('The operation was aborted.');
  err.name = 'AbortError';
  return err;
}

function raceWithAbortSignal(promise, signal) {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(createAbortError());
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      signal.removeEventListener('abort', onAbort);
      reject(createAbortError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (val) => {
        signal.removeEventListener('abort', onAbort);
        resolve(val);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export function clearConsolidatedArtifactsCache() {
  consolidatedCache.artifactByKey.clear();
  consolidatedCache.inFlight.clear();
}

export function invalidateConsolidatedArtifactsCache(baseUrl = null) {
  if (!baseUrl) {
    clearConsolidatedArtifactsCache();
    return;
  }
  const cleanBase = normalizeBaseUrl(baseUrl);
  for (const key of Array.from(consolidatedCache.artifactByKey.keys())) {
    if (key.startsWith(`${cleanBase}::`)) {
      consolidatedCache.artifactByKey.delete(key);
    }
  }
  for (const key of Array.from(consolidatedCache.inFlight.keys())) {
    if (key.startsWith(`${cleanBase}::`)) {
      consolidatedCache.inFlight.delete(key);
    }
  }
}

registerPredictionIntelligenceCacheInvalidator((cleanBase) => {
  invalidateConsolidatedArtifactsCache(cleanBase);
});

/**
 * Vérifie strictement qu'un chemin relatif d'artefact consolidé est sûr et attendu.
 */
export function isSafeConsolidatedArtifactPath(relPath, artifactKey) {
  const spec = CONSOLIDATED_ARTIFACT_SPECS[artifactKey];
  if (!spec || typeof relPath !== 'string') return false;
  const trimmed = relPath.trim();
  if (!trimmed || trimmed.startsWith('/') || trimmed.includes('..') || trimmed.includes('\\')) {
    return false;
  }
  return spec.pathRegex.test(trimmed);
}

/**
 * Résout le pointeur canonique `{ path, sha256 }` d'un artefact exclusivement depuis `index.json`.
 */
export function resolveConsolidatedArtifactPointer(indexPayload, artifactKey) {
  const spec = CONSOLIDATED_ARTIFACT_SPECS[artifactKey];
  if (!spec) {
    return {
      ok: false,
      code: 'UNKNOWN_ARTIFACT_KEY',
      reason: `Clé d'artefact consolidé inconnue : ${artifactKey}.`
    };
  }
  if (!isPlainObject(indexPayload)) {
    return {
      ok: false,
      code: 'INVALID_INDEX',
      reason: 'index.json absent ou invalide.'
    };
  }
  if (detectContractFamily(indexPayload.schema_version, 'index') !== CONSOLIDATED_PI_CONTRACT_FAMILY) {
    return {
      ok: false,
      code: 'LEGACY_CONTRACT_NO_CONSOLIDATED_ARTIFACTS',
      reason: `L'artefact "${artifactKey}" n'est disponible que sur le contrat consolidé pi_run_consolidated_index/1.0.`
    };
  }
  const pointer = indexPayload[spec.indexKey];
  if (!isPlainObject(pointer) || !isSafeConsolidatedArtifactPath(pointer.path, artifactKey)) {
    return {
      ok: false,
      code: 'ARTIFACT_NOT_DECLARED_OR_UNSAFE_PATH',
      reason: `Pointeur "${spec.indexKey}" absent ou chemin invalide dans index.json.`
    };
  }
  return {
    ok: true,
    artifactKey,
    path: pointer.path.trim(),
    expectedSha256: isValidSha256Hex(pointer.sha256) ? pointer.sha256.trim().toLowerCase() : null
  };
}

/**
 * Calcule l'empreinte SHA-256 hexadécimale d'un ArrayBuffer / Uint8Array via Web Crypto.
 */
export async function computeBytesSha256Hex(bytes, cryptoSubtle = globalThis.crypto?.subtle) {
  if (!cryptoSubtle || typeof cryptoSubtle.digest !== 'function') {
    return {
      available: false,
      sha256: null,
      reason: 'CRYPTO_SUBTLE_UNAVAILABLE'
    };
  }
  try {
    const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const digest = await cryptoSubtle.digest('SHA-256', view);
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return { available: true, sha256: hex, reason: null };
  } catch (err) {
    return {
      available: false,
      sha256: null,
      reason: err?.message || 'SHA256_DIGEST_FAILED'
    };
  }
}

/**
 * Vérifie les octets chargés contre le SHA-256 déclaré dans `index.json`.
 * Distingue strictement VERIFIED, MISMATCH (fail-closed) et UNVERIFIABLE.
 */
export async function verifyArtifactBytesSha256(
  bytes,
  expectedSha256,
  cryptoSubtle = globalThis.crypto?.subtle
) {
  const normalizedExpected = isValidSha256Hex(expectedSha256) ? expectedSha256.trim().toLowerCase() : null;
  if (!normalizedExpected) {
    return {
      status: SHA256_VERIFICATION_STATUS.UNVERIFIABLE,
      expectedSha256: null,
      actualSha256: null,
      reason: 'EXPECTED_SHA256_MISSING_IN_INDEX'
    };
  }
  const computed = await computeBytesSha256Hex(bytes, cryptoSubtle);
  if (!computed.available || !computed.sha256) {
    return {
      status: SHA256_VERIFICATION_STATUS.UNVERIFIABLE,
      expectedSha256: normalizedExpected,
      actualSha256: null,
      reason: computed.reason || 'CRYPTO_SUBTLE_UNAVAILABLE'
    };
  }
  if (computed.sha256 !== normalizedExpected) {
    return {
      status: SHA256_VERIFICATION_STATUS.MISMATCH,
      expectedSha256: normalizedExpected,
      actualSha256: computed.sha256,
      reason: `SHA-256 divergent : attendu ${normalizedExpected}, observé ${computed.sha256}.`
    };
  }
  return {
    status: SHA256_VERIFICATION_STATUS.VERIFIED,
    expectedSha256: normalizedExpected,
    actualSha256: computed.sha256,
    reason: null
  };
}

function normalizeAttemptId(value) {
  if (value === null || value === undefined) return null;
  return isNonEmptyString(value) ? value.trim() : '__INVALID__';
}

/**
 * Valide la structure, le schéma, la matrice d'identités spécifique et les invariants
 * contractuels d'un artefact consolidé par rapport à `index.json`.
 */
export function validateConsolidatedArtifact(artifactKey, payload, indexPayload) {
  const spec = CONSOLIDATED_ARTIFACT_SPECS[artifactKey];
  if (!spec) {
    return { valid: false, code: 'UNKNOWN_ARTIFACT_KEY', reason: `Artefact inconnu : ${artifactKey}.` };
  }
  if (!isPlainObject(payload)) {
    return { valid: false, code: 'INVALID_PAYLOAD', reason: `Contenu JSON invalide pour ${artifactKey}.` };
  }
  if (!isPlainObject(indexPayload) || detectContractFamily(indexPayload.schema_version, 'index') !== CONSOLIDATED_PI_CONTRACT_FAMILY) {
    return { valid: false, code: 'INVALID_CONSOLIDATED_INDEX', reason: 'index.json consolidé requis.' };
  }
  if (payload.schema_version !== spec.schemaVersion) {
    return {
      valid: false,
      code: 'INVALID_SCHEMA_VERSION',
      reason: `schema_version invalide pour ${artifactKey} (${payload.schema_version ?? 'absent'} != ${spec.schemaVersion}).`
    };
  }

  // Identités communes à tous les artefacts consolidés
  if (!isNonEmptyString(payload.consolidation_id) || payload.consolidation_id.trim() !== String(indexPayload.consolidation_id || '').trim()) {
    return {
      valid: false,
      code: 'CONSOLIDATION_ID_MISMATCH',
      reason: `consolidation_id divergent pour ${artifactKey}.`
    };
  }
  if (!isNonEmptyString(payload.run_id) || payload.run_id.trim() !== String(indexPayload.run_id || '').trim()) {
    return {
      valid: false,
      code: 'RUN_ID_MISMATCH',
      reason: `run_id divergent pour ${artifactKey}.`
    };
  }
  const expectedAttempt = normalizeAttemptId(indexPayload.attempt_id);
  const actualAttempt = normalizeAttemptId(payload.attempt_id);
  if (!('attempt_id' in payload) || actualAttempt === '__INVALID__' || actualAttempt !== expectedAttempt) {
    return {
      valid: false,
      code: 'ATTEMPT_ID_MISMATCH',
      reason: `attempt_id divergent pour ${artifactKey} (${payload.attempt_id ?? 'absent'} != ${indexPayload.attempt_id ?? 'null'}).`
    };
  }

  // Identités spécifiques par artefact (matrice d'identités vérifiée sur run_consolidator.py)
  if (spec.requiresSourceAnalysisId) {
    if (
      !isNonEmptyString(payload.source_analysis_id) ||
      payload.source_analysis_id.trim() !== String(indexPayload.source_analysis_id || '').trim()
    ) {
      return {
        valid: false,
        code: 'SOURCE_ANALYSIS_ID_MISMATCH',
        reason: `source_analysis_id divergent pour ${artifactKey}.`
      };
    }
  }
  if (spec.requiresMatrixSha256) {
    if (
      !isValidSha256Hex(payload.matrix_sha256) ||
      payload.matrix_sha256.trim().toLowerCase() !== String(indexPayload.matrix_sha256 || '').trim().toLowerCase()
    ) {
      return {
        valid: false,
        code: 'MATRIX_SHA256_MISMATCH',
        reason: `matrix_sha256 divergent pour ${artifactKey}.`
      };
    }
  }
  if (spec.requiresDecisionAuthorityNone) {
    if (payload.decision_authority !== 'NONE') {
      return {
        valid: false,
        code: 'INVALID_DECISION_AUTHORITY',
        reason: `decision_authority invalide pour ${artifactKey} (${payload.decision_authority ?? 'absent'} != NONE).`
      };
    }
  }

  // Invariants structurels propres à chaque artefact
  if (artifactKey === 'coverage') {
    if (!isPlainObject(payload.counts) || !Array.isArray(payload.matches)) {
      return { valid: false, code: 'INVALID_COVERAGE_STRUCTURE', reason: 'counts ou matches absent dans coverage.json.' };
    }
    const c = payload.counts;
    const requiredCounts = [
      'run_matches',
      'in_campaign_scope',
      'expert_sealed',
      'composed_in_generations',
      'sealed_not_composed',
      'pending_in_scope',
      'outside_scope'
    ];
    for (const k of requiredCounts) {
      if (!Number.isInteger(c[k]) || c[k] < 0) {
        return { valid: false, code: 'INVALID_COVERAGE_COUNTS', reason: `counts.${k} invalide dans coverage.json.` };
      }
    }
    const statusSum = c.composed_in_generations + c.sealed_not_composed + c.pending_in_scope + c.outside_scope;
    if (statusSum !== c.run_matches || payload.matches.length !== c.run_matches) {
      return {
        valid: false,
        code: 'COVERAGE_COUNT_INCONSISTENCY',
        reason: `Somme des 4 états (${statusSum}) ou matches.length (${payload.matches.length}) incohérente avec run_matches (${c.run_matches}).`
      };
    }
    const seenMatches = new Set();
    for (const m of payload.matches) {
      if (!isPlainObject(m) || !isNonEmptyString(m.match_id) || !COVERAGE_MATCH_STATUS_SET.has(m.status)) {
        return { valid: false, code: 'INVALID_COVERAGE_MATCH_ENTRY', reason: 'Entrée match ou statut invalide dans coverage.json.' };
      }
      if (seenMatches.has(m.match_id)) {
        return { valid: false, code: 'DUPLICATE_COVERAGE_MATCH_ID', reason: `match_id dupliqué dans coverage.json (${m.match_id}).` };
      }
      seenMatches.add(m.match_id);
    }
  }

  if (artifactKey === 'tickets') {
    if (
      !isPlainObject(payload.baseline_a) ||
      !Array.isArray(payload.baseline_a.by_generation) ||
      !Array.isArray(payload.bc_tickets) ||
      !Array.isArray(payload.historical_singles)
    ) {
      return { valid: false, code: 'INVALID_TICKETS_STRUCTURE', reason: 'Champs obligatoires absents dans tickets.json.' };
    }
    if (!Number.isInteger(payload.bc_unique_ticket_count) || payload.bc_unique_ticket_count !== payload.bc_tickets.length) {
      return {
        valid: false,
        code: 'BC_TICKET_COUNT_MISMATCH',
        reason: `bc_unique_ticket_count (${payload.bc_unique_ticket_count}) != bc_tickets.length (${payload.bc_tickets.length}).`
      };
    }
    const seenBc = new Set();
    for (const item of payload.bc_tickets) {
      if (!isPlainObject(item) || !isNonEmptyString(item.ticket_id) || !isPlainObject(item.ticket)) {
        return { valid: false, code: 'INVALID_BC_TICKET_ENTRY', reason: 'Entrée bc_tickets invalide dans tickets.json.' };
      }
      if (seenBc.has(item.ticket_id)) {
        return { valid: false, code: 'DUPLICATE_BC_TICKET_ID', reason: `ticket_id dupliqué dans bc_tickets (${item.ticket_id}).` };
      }
      seenBc.add(item.ticket_id);
    }
    const seenHist = new Set();
    for (const hist of payload.historical_singles) {
      if (!isPlainObject(hist) || !isNonEmptyString(hist.ticket_id) || !isPlainObject(hist.ticket)) {
        return { valid: false, code: 'INVALID_HISTORICAL_SINGLE', reason: 'Entrée historical_singles invalide dans tickets.json.' };
      }
      if (hist.currently_executable !== false || hist.status !== 'HISTORICAL_SINGLE') {
        return {
          valid: false,
          code: 'HISTORICAL_SINGLE_EXECUTABILITY_VIOLATION',
          reason: `historical_single ${hist.ticket_id} doit porter status=HISTORICAL_SINGLE et currently_executable=false.`
        };
      }
      if (seenHist.has(hist.ticket_id)) {
        return { valid: false, code: 'DUPLICATE_HISTORICAL_TICKET_ID', reason: `ticket_id dupliqué dans historical_singles (${hist.ticket_id}).` };
      }
      seenHist.add(hist.ticket_id);
    }
  }

  if (artifactKey === 'discoveries') {
    if (
      !isPlainObject(payload.counts) ||
      !Array.isArray(payload.selected) ||
      !Array.isArray(payload.qualified) ||
      !Array.isArray(payload.refused_references) ||
      !Array.isArray(payload.sealed_not_composed_matches)
    ) {
      return { valid: false, code: 'INVALID_DISCOVERIES_STRUCTURE', reason: 'Champs obligatoires absents dans discoveries.json.' };
    }
    for (const listName of ['selected', 'qualified']) {
      for (const entry of payload[listName]) {
        const dec = entry?.discovery_admission?.decision;
        if (dec !== undefined && dec !== null && !DISCOVERY_DECISION_SET.has(dec)) {
          return {
            valid: false,
            code: 'INVALID_DISCOVERY_DECISION',
            reason: `Décision de découverte inconnue (${dec}) dans discoveries.${listName}.`
          };
        }
      }
    }
  }

  if (artifactKey === 'portfolio') {
    if (!isPlainObject(payload.cross_wave_portfolio) || !isNonEmptyString(payload.cross_wave_portfolio.status)) {
      return { valid: false, code: 'INVALID_CROSS_WAVE_PORTFOLIO', reason: 'cross_wave_portfolio absent ou invalide dans portfolio.json.' };
    }
    if (!Array.isArray(payload.per_generation_assessments)) {
      return { valid: false, code: 'INVALID_PORTFOLIO_GENERATIONS', reason: 'per_generation_assessments absent dans portfolio.json.' };
    }
    for (const gen of payload.per_generation_assessments) {
      if (!isPlainObject(gen) || !isNonEmptyString(gen.generation_id)) {
        return { valid: false, code: 'INVALID_PORTFOLIO_GENERATION_ENTRY', reason: 'Entrée génération invalide dans portfolio.json.' };
      }
      if (gen.decision_authority !== 'NONE') {
        return {
          valid: false,
          code: 'INVALID_GENERATION_DECISION_AUTHORITY',
          reason: `decision_authority invalide sur génération ${gen.generation_id} (${gen.decision_authority ?? 'absent'} != NONE).`
        };
      }
    }
  }

  if (artifactKey === 'catalogue_b' || artifactKey === 'catalogue_c') {
    if (!Array.isArray(payload.entries) || !Number.isInteger(payload.entry_count) || payload.entry_count !== payload.entries.length) {
      return {
        valid: false,
        code: 'INVALID_CATALOGUE_ENTRIES',
        reason: `entries ou entry_count incohérent dans ${artifactKey}.`
      };
    }
  }

  if (artifactKey === 'sealed_reviews') {
    if (!Array.isArray(payload.reviews) || !Number.isInteger(payload.sealed_count) || payload.sealed_count !== payload.reviews.length) {
      return {
        valid: false,
        code: 'INVALID_SEALED_REVIEWS',
        reason: 'reviews ou sealed_count incohérent dans sealed_reviews.json.'
      };
    }
  }

  if (artifactKey === 'match_total_overview') {
    if (
      !isPlainObject(payload.match_total_overview_by_match) ||
      !Number.isInteger(payload.match_count) ||
      payload.match_count !== Object.keys(payload.match_total_overview_by_match).length
    ) {
      return {
        valid: false,
        code: 'INVALID_MATCH_TOTAL_OVERVIEW',
        reason: 'match_total_overview_by_match ou match_count incohérent dans match_total_overview.json.'
      };
    }
  }

  return { valid: true, artifactKey };
}

/**
 * Charge à la demande un artefact consolidé via `index.json`, vérifie son SHA-256 (si vérifiable)
 * et valide son contrat en mode fail-closed.
 */
export async function loadConsolidatedArtifact(
  indexPayload,
  artifactKey,
  {
    baseUrl = PREDICTION_INTELLIGENCE_BASE_URL,
    signal,
    fetchImpl = globalThis.fetch,
    cryptoSubtle = globalThis.crypto?.subtle,
    forceReload = false
  } = {}
) {
  const pointer = resolveConsolidatedArtifactPointer(indexPayload, artifactKey);
  if (!pointer.ok) {
    throw makeValidationError(pointer.code, pointer.reason);
  }

  const cleanBase = normalizeBaseUrl(baseUrl);
  const consolidationId = String(indexPayload.consolidation_id || '').trim();
  const cacheKey = `${cleanBase}::${consolidationId}::${artifactKey}`;

  if (!forceReload && consolidatedCache.artifactByKey.has(cacheKey)) {
    return consolidatedCache.artifactByKey.get(cacheKey);
  }

  let promise = !forceReload ? consolidatedCache.inFlight.get(cacheKey) : null;
  if (!promise) {
    promise = (async () => {
      try {
        const url = `${cleanBase}/${pointer.path}`;
        const res = await fetchImpl(url, { cache: 'no-store' });
        if (!res.ok) {
          throw makeValidationError(
            'HTTP_ERROR',
            `Impossible de charger ${pointer.path} (HTTP ${res.status}).`
          );
        }

        let rawBytes;
        if (typeof res.arrayBuffer === 'function') {
          rawBytes = new Uint8Array(await res.arrayBuffer());
        } else {
          const text = await res.text();
          rawBytes = new TextEncoder().encode(text);
        }

        const integrity = await verifyArtifactBytesSha256(
          rawBytes,
          pointer.expectedSha256,
          cryptoSubtle
        );
        if (integrity.status === SHA256_VERIFICATION_STATUS.MISMATCH) {
          throw makeValidationError(
            'ARTIFACT_SHA256_MISMATCH',
            `Intégrité SHA-256 invalide pour ${pointer.path} : ${integrity.reason}`,
            integrity
          );
        }

        let payload;
        try {
          const text = new TextDecoder('utf-8').decode(rawBytes);
          payload = JSON.parse(text);
        } catch (err) {
          throw makeValidationError(
            'INVALID_JSON',
            `JSON malformé dans ${pointer.path} : ${err?.message || 'parse error'}`
          );
        }

        const validation = validateConsolidatedArtifact(artifactKey, payload, indexPayload);
        if (!validation.valid) {
          throw makeValidationError(validation.code, validation.reason);
        }

        const result = {
          artifactKey,
          path: pointer.path,
          consolidationId,
          data: payload,
          integrity
        };
        consolidatedCache.artifactByKey.set(cacheKey, result);
        return result;
      } finally {
        if (consolidatedCache.inFlight.get(cacheKey) === promise) {
          consolidatedCache.inFlight.delete(cacheKey);
        }
      }
    })();

    consolidatedCache.inFlight.set(cacheKey, promise);
  }

  return raceWithAbortSignal(promise, signal);
}

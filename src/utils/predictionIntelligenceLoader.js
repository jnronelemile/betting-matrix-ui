/**
 * TITANIUM Prediction Intelligence Loader & Pure Utilities (WEB-013)
 *
 * Charge, valide, met en cache et filtre les artefacts Prediction Analyst V1
 * (`/data/titanium_v2/prediction_intelligence/`) de façon strictement sélective
 * et en lecture seule, sans jamais recalculer les probabilités, scores ou décisions.
 */

import { ESTIMATED_LIVE_WINDOW_MINUTES } from './matchSchedule.js';
import { areSessionsCompatible, normalizeSourceMatrix } from './titaniumLoader.js';

export const PREDICTION_INTELLIGENCE_BASE_URL = '/data/titanium_v2/prediction_intelligence';

export const LEGACY_PI_CONTRACT_FAMILY = 'LEGACY_ANALYST_V1';
export const CONSOLIDATED_PI_CONTRACT_FAMILY = 'CONSOLIDATED_RUN_V1';

export const LEGACY_PI_SCHEMAS = Object.freeze({
  index: 'prediction_analyst_index/1.0',
  summary: 'prediction_analyst_summary/1.0',
  league: 'prediction_analyst_league/1.0'
});

export const CONSOLIDATED_PI_SCHEMAS = Object.freeze({
  index: 'pi_run_consolidated_index/1.0',
  summary: 'pi_run_consolidated_summary/1.0',
  league: 'pi_run_consolidated_league/1.0'
});

export const STATISTICAL_MARKET_FAMILIES = Object.freeze([
  'match_statistical_totals_and_h2h',
  'team_statistical_markets'
]);

export const CLASSIC_MARKET_FAMILIES = Object.freeze([
  'classic_1x2_goals',
  'team_goals_and_handicaps'
]);

export const MARKET_FAMILY_ORDER = Object.freeze([
  ...STATISTICAL_MARKET_FAMILIES,
  ...CLASSIC_MARKET_FAMILIES
]);

export const STATISTICAL_FAMILIES = Object.freeze([
  'SHOTS',
  'SOT',
  'CORNERS',
  'THROWS'
]);

export const MARKET_SCOPES = Object.freeze([
  'MATCH_TOTAL',
  'TEAM_STATS',
  'H2H_STATS',
  'CLASSIC'
]);

export const QUALITATIVE_TIERS = Object.freeze([
  'STRONG_SUPPORT',
  'CONDITIONAL_SUPPORT',
  'MIXED_OR_FRAGILE',
  'CONTRADICTED',
  'INSUFFICIENT_EVIDENCE'
]);

export const PROBABILISTIC_STAGES = Object.freeze([
  'FE001_CHALLENGER_SUBSTITUTED',
  'V9_B1_POISSON',
  'V9_B1_SHOTS_SHRUNK',
  'FINAL',
  'PRE_KILL',
  'RAW_INTRINSIC',
  'KILL_SWITCH_NEUTRALIZED'
]);

export const ALIGNMENT_CATEGORIES = Object.freeze([
  'RETAINED_WITH_CONVERGENT_SUPPORT',
  'RETAINED_WITH_MECHANISTIC_FRAGILITY',
  'EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT',
  'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX',
  'NOT_SELECTED_CONSISTENT',
  'NOT_SELECTED_REASON_UNESTABLISHED',
  'EXCLUDED_BY_OPERATIONAL_RESTRICTION',
  'POST_INFERENCE_NOT_AVAILABLE'
]);

export const SERIES_SIGNAL_STATES = Object.freeze([
  'FAVORABLE_SIGNAL',
  'NEUTRAL_SIGNAL',
  'UNFAVORABLE_SIGNAL',
  'MISSING_DATA'
]);

export const PARAMETER_PROVENANCES = Object.freeze([
  'NATIVE_CAPTURE_V3',
  'VERIFIED_SNAPSHOT_RECONSTRUCTED',
  'UNAVAILABLE'
]);

export const FE001_STATUSES = Object.freeze([
  'SUBSTITUTED',
  'V9_FALLBACK',
  'NOT_APPLICABLE',
  'ABSENT'
]);

export const LINE_ORIGINS = Object.freeze([
  'EXACT_HALF_LINE',
  'ANCHOR_DERIVED_COUNT_BOUNDARY',
  'NO_LINE',
  'ABSENT'
]);

export const MARKET_COVERAGE_STATUSES = Object.freeze([
  'ACTIONABLE_PRODUCTION',
  'INFORMATIONAL_ONLY',
  'INTERNAL_RESEARCH_ONLY',
  'ABSENT'
]);

export const LEAGUE_PROFILE_RULE_STATUSES = Object.freeze([
  'ACTIVE',
  'RESTRICTED',
  'BLOCKED',
  'UNSPECIFIED',
  'ABSENT'
]);

const CONVERGENT_ALIGNMENTS = new Set([
  'RETAINED_WITH_CONVERGENT_SUPPORT',
  'NOT_SELECTED_CONSISTENT',
  'EXCLUDED_BY_OPERATIONAL_RESTRICTION'
]);

const DIVERGENT_ALIGNMENTS = new Set([
  'RETAINED_WITH_MECHANISTIC_FRAGILITY',
  'EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT'
]);

export const INITIAL_PI_FILTERS = Object.freeze({
  matchId: 'ALL',
  temporalMode: 'upcoming',
  marketScopeGroup: 'STATISTICAL',
  statFamily: 'ALL',
  marketScope: 'ALL',
  side: 'ALL',
  teamQuery: '',
  direction: 'ALL',
  line: 'ALL',
  qualitativeTier: 'ALL',
  qualitativeTiers: [],
  modelSupport: 'ALL',
  probMin: null,
  probMax: null,
  minSupportingMechanisms: null,
  maxFragilities: null,
  seriesSignalStates: [],
  seriesRelayStatus: 'ALL',
  probabilisticStages: [],
  fe001Statuses: [],
  parameterProvenances: [],
  lineOrigins: [],
  marketCoverageStatuses: [],
  leagueProfileRuleStatuses: [],
  killSwitchFilter: 'ALL',
  geoBlacklistedFilter: 'ALL',
  analyticalTextQuery: '',
  operationalStatus: 'ALL',
  restrictionReason: 'ALL',
  alignmentCategory: 'ALL',
  inValidatedPoolOnly: false,
  inChoixFinauxOnly: false,
  engineRanks: []
});

const memoryCache = {
  indexByBaseUrl: new Map(),
  summaryByKey: new Map(),
  leagueByKey: new Map(),
  inFlight: new Map()
};

const cacheInvalidationListeners = new Set();

/**
 * Enregistre un hook d'invalidation de cache secondaire (sans import circulaire).
 */
export function registerPredictionIntelligenceCacheInvalidator(listener) {
  if (typeof listener !== 'function') return () => {};
  cacheInvalidationListeners.add(listener);
  return () => {
    cacheInvalidationListeners.delete(listener);
  };
}

/**
 * Réinitialise les caches mémoire (utile en test ou lors d'un rafraîchissement).
 */
export function clearPredictionIntelligenceCache() {
  memoryCache.indexByBaseUrl.clear();
  memoryCache.summaryByKey.clear();
  memoryCache.leagueByKey.clear();
  memoryCache.inFlight.clear();
  for (const listener of cacheInvalidationListeners) {
    try {
      listener(null);
    } catch {
      // Ne pas interrompre la réinitialisation du cache principal
    }
  }
}

/**
 * Invalide le cache Prediction Intelligence pour une baseUrl donnée (ou tout le cache si omis).
 */
export function invalidatePredictionIntelligenceCache(baseUrl = null) {
  if (!baseUrl) {
    clearPredictionIntelligenceCache();
    return;
  }
  const cleanBase = normalizeBaseUrl(baseUrl);
  for (const key of Array.from(memoryCache.indexByBaseUrl.keys())) {
    if (key === cleanBase || key.startsWith(`${cleanBase}::`)) {
      memoryCache.indexByBaseUrl.delete(key);
    }
  }
  for (const key of Array.from(memoryCache.summaryByKey.keys())) {
    if (key.startsWith(`${cleanBase}::`)) {
      memoryCache.summaryByKey.delete(key);
    }
  }
  for (const key of Array.from(memoryCache.leagueByKey.keys())) {
    if (key.startsWith(`${cleanBase}::`)) {
      memoryCache.leagueByKey.delete(key);
    }
  }
  for (const key of Array.from(memoryCache.inFlight.keys())) {
    if (key.includes(`::${cleanBase}`)) {
      memoryCache.inFlight.delete(key);
    }
  }
  for (const listener of cacheInvalidationListeners) {
    try {
      listener(cleanBase);
    } catch {
      // Ne pas interrompre l'invalidation du cache principal
    }
  }
}

function normalizeBaseUrl(baseUrl) {
  return String(baseUrl || PREDICTION_INTELLIGENCE_BASE_URL).replace(/\/+$/, '');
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

function makeValidationError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

/**
 * Vérifie qu'un chemin relatif d'artefact est sûr (aucune traversée de répertoire).
 */
export function isSafeRelativeArtifactPath(relPath, kind) {
  if (typeof relPath !== 'string' || !relPath.trim()) return false;
  const trimmed = relPath.trim();
  if (trimmed.startsWith('/') || trimmed.includes('..') || trimmed.includes('\\')) {
    return false;
  }
  if (kind === 'summary') {
    return trimmed === 'run_summary.json';
  }
  if (kind === 'league') {
    return /^leagues\/[a-z0-9_]+\.json$/i.test(trimmed);
  }
  return false;
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isValidSha256Hex(value) {
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value.trim());
}

export function detectContractFamily(schemaVersion, kind) {
  if (!isNonEmptyString(schemaVersion)) return null;
  if (schemaVersion === LEGACY_PI_SCHEMAS[kind]) return LEGACY_PI_CONTRACT_FAMILY;
  if (schemaVersion === CONSOLIDATED_PI_SCHEMAS[kind]) return CONSOLIDATED_PI_CONTRACT_FAMILY;
  return null;
}

/**
 * Extrait les identités natives d'un artefact PI sans jamais écraser ni fusionner
 * `analysis_id`, `source_analysis_id` et `consolidation_id`.
 */
export function getPublicationIdentity(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      contractFamily: null,
      runId: null,
      publicationId: null,
      analysisId: null,
      sourceAnalysisId: null,
      consolidationId: null,
      attemptId: null,
      matrixSha256: null
    };
  }
  const family =
    detectContractFamily(payload.schema_version, 'index') ||
    detectContractFamily(payload.schema_version, 'summary') ||
    detectContractFamily(payload.schema_version, 'league');

  if (family === CONSOLIDATED_PI_CONTRACT_FAMILY) {
    const consolidationId = isNonEmptyString(payload.consolidation_id) ? payload.consolidation_id.trim() : null;
    const sourceAnalysisId = isNonEmptyString(payload.source_analysis_id) ? payload.source_analysis_id.trim() : null;
    const attemptId = isNonEmptyString(payload.attempt_id)
      ? payload.attempt_id.trim()
      : isNonEmptyString(payload.post_inference_binding?.attempt_id)
        ? payload.post_inference_binding.attempt_id.trim()
        : null;
    const matrixSha256 = isValidSha256Hex(payload.matrix_sha256)
      ? payload.matrix_sha256.trim().toLowerCase()
      : isValidSha256Hex(payload.sources?.matrix?.sha256)
        ? payload.sources.matrix.sha256.trim().toLowerCase()
        : null;
    return {
      contractFamily: family,
      runId: isNonEmptyString(payload.run_id) ? payload.run_id.trim() : null,
      publicationId: consolidationId,
      analysisId: null,
      sourceAnalysisId,
      consolidationId,
      attemptId,
      matrixSha256
    };
  }

  const analysisId = isNonEmptyString(payload.analysis_id) ? payload.analysis_id.trim() : null;
  const attemptId = isNonEmptyString(payload.post_inference_binding?.attempt_id)
    ? payload.post_inference_binding.attempt_id.trim()
    : null;
  const matrixSha256 = isValidSha256Hex(payload.sources?.matrix?.sha256)
    ? payload.sources.matrix.sha256.trim().toLowerCase()
    : isValidSha256Hex(payload.post_inference_binding?.matrix_provenance_sha)
      ? payload.post_inference_binding.matrix_provenance_sha.trim().toLowerCase()
      : null;

  return {
    contractFamily: family,
    runId: isNonEmptyString(payload.run_id) ? payload.run_id.trim() : null,
    publicationId: analysisId,
    analysisId,
    sourceAnalysisId: null,
    consolidationId: null,
    attemptId,
    matrixSha256
  };
}

/**
 * Normalise `index.json` (ancien ou consolidé) pour la couche de présentation
 * en conservant l'objet brut et toutes les identités distinctes.
 */
export function normalizePredictionIntelligenceIndex(indexPayload) {
  if (!indexPayload || typeof indexPayload !== 'object' || Array.isArray(indexPayload)) return null;
  const identity = getPublicationIdentity(indexPayload);
  const isConsolidated = identity.contractFamily === CONSOLIDATED_PI_CONTRACT_FAMILY;
  const matchCount = Number.isInteger(indexPayload.match_count)
    ? indexPayload.match_count
    : Number.isInteger(indexPayload.counts?.run_matches)
      ? indexPayload.counts.run_matches
      : null;

  return {
    raw: indexPayload,
    schemaVersion: indexPayload.schema_version ?? null,
    contractFamily: identity.contractFamily,
    isConsolidated,
    runId: identity.runId,
    publicationId: identity.publicationId,
    analysisId: identity.analysisId,
    sourceAnalysisId: identity.sourceAnalysisId,
    consolidationId: identity.consolidationId,
    attemptId: identity.attemptId,
    matrixFile: isNonEmptyString(indexPayload.sources?.matrix?.file) ? indexPayload.sources.matrix.file.trim() : null,
    matrixSha256: identity.matrixSha256,
    classification: indexPayload.classification ?? null,
    decisionAuthority: indexPayload.decision_authority ?? null,
    matchCount,
    leagues: Array.isArray(indexPayload.leagues) ? indexPayload.leagues : [],
    postInferenceBinding:
      indexPayload.post_inference_binding && typeof indexPayload.post_inference_binding === 'object'
        ? indexPayload.post_inference_binding
        : null,
    consultationUtc: isNonEmptyString(indexPayload.consultation_utc) ? indexPayload.consultation_utc.trim() : null,
    campaignScopeId: isNonEmptyString(indexPayload.campaign_scope_id) ? indexPayload.campaign_scope_id.trim() : null,
    counts: indexPayload.counts && typeof indexPayload.counts === 'object' ? indexPayload.counts : null
  };
}

/**
 * Normalise `run_summary.json` (ancien ou consolidé) pour la couche de présentation
 * sans jamais modifier ni recalculer les données analytiques.
 */
export function normalizePredictionIntelligenceSummary(summaryPayload, indexPayload = null) {
  if (!summaryPayload || typeof summaryPayload !== 'object' || Array.isArray(summaryPayload)) return null;
  const identity = getPublicationIdentity(summaryPayload);
  const isConsolidated = identity.contractFamily === CONSOLIDATED_PI_CONTRACT_FAMILY;
  const analystSource = isConsolidated ? (summaryPayload.source_run_summary || {}) : summaryPayload;
  const normIndex = indexPayload ? normalizePredictionIntelligenceIndex(indexPayload) : null;

  const postInferenceBinding =
    (summaryPayload.post_inference_binding && typeof summaryPayload.post_inference_binding === 'object'
      ? summaryPayload.post_inference_binding
      : null) ||
    (analystSource.post_inference_binding && typeof analystSource.post_inference_binding === 'object'
      ? analystSource.post_inference_binding
      : null) ||
    normIndex?.postInferenceBinding ||
    null;

  const matrixSource = summaryPayload.sources?.matrix || analystSource.sources?.matrix || null;
  const matrixFile = isNonEmptyString(matrixSource?.file)
    ? matrixSource.file.trim()
    : normIndex?.matrixFile || null;
  const matrixSha256 = isValidSha256Hex(matrixSource?.sha256)
    ? matrixSource.sha256.trim().toLowerCase()
    : identity.matrixSha256 || normIndex?.matrixSha256 || null;

  return {
    raw: summaryPayload,
    schemaVersion: summaryPayload.schema_version ?? null,
    contractFamily: identity.contractFamily,
    isConsolidated,
    runId: identity.runId,
    publicationId: identity.publicationId,
    analysisId: identity.analysisId,
    sourceAnalysisId: identity.sourceAnalysisId,
    consolidationId: identity.consolidationId,
    attemptId: identity.attemptId || (isNonEmptyString(postInferenceBinding?.attempt_id) ? postInferenceBinding.attempt_id.trim() : null),
    classification: summaryPayload.classification ?? null,
    decisionAuthority: summaryPayload.decision_authority ?? null,
    matchCount: Number.isInteger(summaryPayload.match_count) ? summaryPayload.match_count : normIndex?.matchCount ?? null,
    leagueCount: Number.isInteger(summaryPayload.league_count) ? summaryPayload.league_count : normIndex?.leagues?.length ?? null,
    matrixFile,
    matrixSha256,
    postInferenceBinding,
    disclaimer: analystSource.disclaimer ?? summaryPayload.disclaimer ?? null,
    coverageAndMechanisms: analystSource.coverage_and_mechanisms || {},
    wellSupportedCandidates: Array.isArray(analystSource.well_supported_candidates) ? analystSource.well_supported_candidates : [],
    fragileOrContradictedHighNominal: Array.isArray(analystSource.fragile_or_contradicted_high_nominal)
      ? analystSource.fragile_or_contradicted_high_nominal
      : [],
    postInferenceDivergences: Array.isArray(analystSource.post_inference_divergences) ? analystSource.post_inference_divergences : [],
    informationalLimits: Array.isArray(analystSource.informational_limits) ? analystSource.informational_limits : [],
    campaignWarnings: Array.isArray(summaryPayload.pi_campaign_summary?.warnings) ? summaryPayload.pi_campaign_summary.warnings : [],
    consultationUtc: isNonEmptyString(summaryPayload.pi_campaign_summary?.consultation_utc)
      ? summaryPayload.pi_campaign_summary.consultation_utc.trim()
      : normIndex?.consultationUtc || null
  };
}

/**
 * Valide le contrat structurel de `prediction_intelligence/index.json`
 * (compatible dual-schema `prediction_analyst_index/1.0` et `pi_run_consolidated_index/1.0`).
 */
export function validatePredictionIntelligenceIndex(indexPayload) {
  if (!indexPayload || typeof indexPayload !== 'object' || Array.isArray(indexPayload)) {
    return { valid: false, code: 'INVALID_INDEX', reason: 'index.json absent ou non-objet JSON.' };
  }
  const family = detectContractFamily(indexPayload.schema_version, 'index');
  if (!family) {
    return {
      valid: false,
      code: 'INVALID_SCHEMA_VERSION',
      reason: `schema_version index invalide (${indexPayload.schema_version ?? 'absent'}).`
    };
  }
  if (indexPayload.classification !== 'ANALYTICAL_DECISION_SUPPORT_ONLY') {
    return {
      valid: false,
      code: 'INVALID_CLASSIFICATION',
      reason: `classification invalide (${indexPayload.classification ?? 'absent'}).`
    };
  }
  if (indexPayload.decision_authority !== 'NONE') {
    return {
      valid: false,
      code: 'INVALID_DECISION_AUTHORITY',
      reason: `decision_authority invalide (${indexPayload.decision_authority ?? 'absent'}).`
    };
  }
  if (!isNonEmptyString(indexPayload.run_id)) {
    return { valid: false, code: 'MISSING_RUN_ID', reason: 'run_id manquant dans index.json.' };
  }

  if (family === LEGACY_PI_CONTRACT_FAMILY) {
    if (!isNonEmptyString(indexPayload.analysis_id)) {
      return { valid: false, code: 'MISSING_ANALYSIS_ID', reason: 'analysis_id manquant dans index.json.' };
    }
    if (!indexPayload.post_inference_binding || typeof indexPayload.post_inference_binding !== 'object') {
      return { valid: false, code: 'MISSING_POST_INFERENCE_BINDING', reason: 'post_inference_binding manquant dans index.json.' };
    }
  } else {
    if (!isNonEmptyString(indexPayload.consolidation_id)) {
      return { valid: false, code: 'MISSING_CONSOLIDATION_ID', reason: 'consolidation_id manquant dans index.json consolidé.' };
    }
    if (!isNonEmptyString(indexPayload.source_analysis_id)) {
      return { valid: false, code: 'MISSING_SOURCE_ANALYSIS_ID', reason: 'source_analysis_id manquant dans index.json consolidé.' };
    }
    if (!isValidSha256Hex(indexPayload.matrix_sha256)) {
      return { valid: false, code: 'INVALID_MATRIX_SHA256', reason: 'matrix_sha256 absent ou invalide dans index.json consolidé.' };
    }
    if (!('attempt_id' in indexPayload) || (indexPayload.attempt_id !== null && !isNonEmptyString(indexPayload.attempt_id))) {
      return { valid: false, code: 'MISSING_ATTEMPT_ID', reason: 'attempt_id absent ou invalide dans index.json consolidé.' };
    }
    if (!isNonEmptyString(indexPayload.consultation_utc)) {
      return { valid: false, code: 'MISSING_CONSULTATION_UTC', reason: 'consultation_utc manquant dans index.json consolidé.' };
    }
    if (
      !indexPayload.counts ||
      typeof indexPayload.counts !== 'object' ||
      !Number.isInteger(indexPayload.counts.run_matches) ||
      indexPayload.counts.run_matches < 0
    ) {
      return { valid: false, code: 'INVALID_COUNTS', reason: 'counts.run_matches absent ou invalide dans index.json consolidé.' };
    }
  }

  if (!indexPayload.summary || !isSafeRelativeArtifactPath(indexPayload.summary.path, 'summary')) {
    return { valid: false, code: 'INVALID_SUMMARY_PATH', reason: 'Chemin summary invalide dans index.json.' };
  }
  if (!Array.isArray(indexPayload.leagues) || indexPayload.leagues.length === 0) {
    return { valid: false, code: 'INVALID_LEAGUES_LIST', reason: 'Liste leagues absente ou vide dans index.json.' };
  }
  let leaguesMatchSum = 0;
  for (const entry of indexPayload.leagues) {
    if (
      !entry ||
      !isNonEmptyString(entry.league) ||
      !isNonEmptyString(entry.slug) ||
      !isSafeRelativeArtifactPath(entry.path, 'league') ||
      !Number.isInteger(entry.match_count) ||
      entry.match_count < 0
    ) {
      return {
        valid: false,
        code: 'INVALID_LEAGUE_ENTRY',
        reason: `Entrée de ligue invalide dans index.json (${entry?.slug ?? 'inconnu'}).`
      };
    }
    leaguesMatchSum += entry.match_count;
  }
  if (family === CONSOLIDATED_PI_CONTRACT_FAMILY && leaguesMatchSum !== indexPayload.counts.run_matches) {
    return {
      valid: false,
      code: 'MATCH_COUNT_MISMATCH',
      reason: `counts.run_matches (${indexPayload.counts.run_matches}) incohérent avec la somme des ligues (${leaguesMatchSum}).`
    };
  }
  return { valid: true, contractFamily: family };
}

/**
 * Valide le contrat structurel de `run_summary.json` et son alignement avec `index.json`.
 */
export function validatePredictionIntelligenceSummary(summaryPayload, indexPayload) {
  if (!summaryPayload || typeof summaryPayload !== 'object' || Array.isArray(summaryPayload)) {
    return { valid: false, code: 'INVALID_SUMMARY', reason: 'run_summary.json absent ou non-objet JSON.' };
  }
  const family = detectContractFamily(summaryPayload.schema_version, 'summary');
  if (!family) {
    return {
      valid: false,
      code: 'INVALID_SCHEMA_VERSION',
      reason: `schema_version summary invalide (${summaryPayload.schema_version ?? 'absent'}).`
    };
  }
  if (summaryPayload.classification !== 'ANALYTICAL_DECISION_SUPPORT_ONLY') {
    return {
      valid: false,
      code: 'INVALID_CLASSIFICATION',
      reason: `classification summary invalide (${summaryPayload.classification ?? 'absent'}).`
    };
  }
  if (summaryPayload.decision_authority !== 'NONE') {
    return {
      valid: false,
      code: 'INVALID_DECISION_AUTHORITY',
      reason: `decision_authority summary invalide (${summaryPayload.decision_authority ?? 'absent'}).`
    };
  }
  if (!isNonEmptyString(summaryPayload.run_id)) {
    return { valid: false, code: 'MISSING_RUN_ID', reason: 'run_id manquant dans run_summary.json.' };
  }

  if (indexPayload) {
    const indexFamily = detectContractFamily(indexPayload.schema_version, 'index');
    if (indexFamily && indexFamily !== family) {
      return {
        valid: false,
        code: 'CONTRACT_FAMILY_MISMATCH',
        reason: `Famille de contrat divergente entre index.json (${indexFamily}) et run_summary.json (${family}).`
      };
    }
    if (summaryPayload.run_id !== indexPayload.run_id) {
      return { valid: false, code: 'RUN_ID_MISMATCH', reason: 'run_id divergent entre index.json et run_summary.json.' };
    }
  }

  if (family === LEGACY_PI_CONTRACT_FAMILY) {
    if (!isNonEmptyString(summaryPayload.analysis_id)) {
      return { valid: false, code: 'MISSING_ANALYSIS_ID', reason: 'analysis_id manquant dans run_summary.json.' };
    }
    if (indexPayload) {
      if (summaryPayload.analysis_id !== indexPayload.analysis_id) {
        return { valid: false, code: 'ANALYSIS_ID_MISMATCH', reason: 'analysis_id divergent entre index.json et run_summary.json.' };
      }
      const idxAttempt = indexPayload.post_inference_binding?.attempt_id ?? null;
      const sumAttempt = summaryPayload.post_inference_binding?.attempt_id ?? null;
      if (idxAttempt && sumAttempt && idxAttempt !== sumAttempt) {
        return { valid: false, code: 'ATTEMPT_ID_MISMATCH', reason: 'attempt_id Post-Inférence divergent entre index.json et run_summary.json.' };
      }
    }
    if (
      !summaryPayload.coverage_and_mechanisms ||
      !Array.isArray(summaryPayload.well_supported_candidates) ||
      !Array.isArray(summaryPayload.fragile_or_contradicted_high_nominal) ||
      !Array.isArray(summaryPayload.post_inference_divergences) ||
      !Array.isArray(summaryPayload.informational_limits)
    ) {
      return { valid: false, code: 'INCOMPLETE_SUMMARY', reason: 'Blocs requis manquants dans run_summary.json.' };
    }
    return { valid: true, contractFamily: family };
  }

  // Contrat consolidé pi_run_consolidated_summary/1.0
  if (!isNonEmptyString(summaryPayload.consolidation_id)) {
    return { valid: false, code: 'MISSING_CONSOLIDATION_ID', reason: 'consolidation_id manquant dans run_summary.json consolidé.' };
  }
  if (!isNonEmptyString(summaryPayload.source_analysis_id)) {
    return { valid: false, code: 'MISSING_SOURCE_ANALYSIS_ID', reason: 'source_analysis_id manquant dans run_summary.json consolidé.' };
  }
  if (!summaryPayload.post_inference_binding || typeof summaryPayload.post_inference_binding !== 'object') {
    return { valid: false, code: 'MISSING_POST_INFERENCE_BINDING', reason: 'post_inference_binding manquant dans run_summary.json consolidé.' };
  }
  const sourceSummary = summaryPayload.source_run_summary;
  if (!sourceSummary || typeof sourceSummary !== 'object' || Array.isArray(sourceSummary)) {
    return { valid: false, code: 'INCOMPLETE_SUMMARY', reason: 'source_run_summary manquant dans run_summary.json consolidé.' };
  }
  if (sourceSummary.schema_version !== LEGACY_PI_SCHEMAS.summary) {
    return {
      valid: false,
      code: 'INVALID_SOURCE_SUMMARY_SCHEMA',
      reason: `source_run_summary.schema_version invalide (${sourceSummary.schema_version ?? 'absent'}).`
    };
  }
  if (sourceSummary.classification !== 'ANALYTICAL_DECISION_SUPPORT_ONLY') {
    return {
      valid: false,
      code: 'INVALID_CLASSIFICATION',
      reason: `source_run_summary.classification invalide (${sourceSummary.classification ?? 'absent'}).`
    };
  }
  if (sourceSummary.decision_authority !== 'NONE') {
    return {
      valid: false,
      code: 'INVALID_DECISION_AUTHORITY',
      reason: `source_run_summary.decision_authority invalide (${sourceSummary.decision_authority ?? 'absent'}).`
    };
  }
  if (sourceSummary.run_id !== summaryPayload.run_id) {
    return { valid: false, code: 'RUN_ID_MISMATCH', reason: 'run_id divergent entre run_summary.json et source_run_summary.' };
  }
  if (sourceSummary.analysis_id !== summaryPayload.source_analysis_id) {
    return {
      valid: false,
      code: 'SOURCE_ANALYSIS_ID_MISMATCH',
      reason: 'source_run_summary.analysis_id divergent de source_analysis_id.'
    };
  }
  const sumAttempt = summaryPayload.post_inference_binding?.attempt_id ?? null;
  if (sourceSummary.post_inference_binding && typeof sourceSummary.post_inference_binding === 'object') {
    const srcAttempt = sourceSummary.post_inference_binding.attempt_id ?? null;
    if (srcAttempt !== sumAttempt) {
      return {
        valid: false,
        code: 'ATTEMPT_ID_MISMATCH',
        reason: `attempt_id divergent entre run_summary.json (${sumAttempt ?? 'null'}) et source_run_summary (${srcAttempt ?? 'null'}).`
      };
    }
  }
  if (
    !sourceSummary.coverage_and_mechanisms ||
    !Array.isArray(sourceSummary.well_supported_candidates) ||
    !Array.isArray(sourceSummary.fragile_or_contradicted_high_nominal) ||
    !Array.isArray(sourceSummary.post_inference_divergences) ||
    !Array.isArray(sourceSummary.informational_limits)
  ) {
    return { valid: false, code: 'INCOMPLETE_SUMMARY', reason: 'Blocs requis manquants dans source_run_summary.' };
  }

  if (indexPayload) {
    if (summaryPayload.consolidation_id !== indexPayload.consolidation_id) {
      return { valid: false, code: 'CONSOLIDATION_ID_MISMATCH', reason: 'consolidation_id divergent entre index.json et run_summary.json.' };
    }
    if (summaryPayload.source_analysis_id !== indexPayload.source_analysis_id) {
      return { valid: false, code: 'SOURCE_ANALYSIS_ID_MISMATCH', reason: 'source_analysis_id divergent entre index.json et run_summary.json.' };
    }
    const idxAttempt = indexPayload.attempt_id ?? null;
    if (idxAttempt !== sumAttempt) {
      return {
        valid: false,
        code: 'ATTEMPT_ID_MISMATCH',
        reason: `attempt_id divergent entre index.json (${idxAttempt ?? 'null'}) et run_summary.json (${sumAttempt ?? 'null'}).`
      };
    }
    const idxSha = isValidSha256Hex(indexPayload.matrix_sha256) ? indexPayload.matrix_sha256.toLowerCase() : null;
    const sumMatSha = isValidSha256Hex(summaryPayload.sources?.matrix?.sha256)
      ? summaryPayload.sources.matrix.sha256.toLowerCase()
      : null;
    const bindMatSha = isValidSha256Hex(summaryPayload.post_inference_binding?.matrix_provenance_sha)
      ? summaryPayload.post_inference_binding.matrix_provenance_sha.toLowerCase()
      : null;
    if (idxSha && sumMatSha && idxSha !== sumMatSha) {
      return { valid: false, code: 'MATRIX_SHA256_MISMATCH', reason: 'matrix_sha256 divergent entre index.json et sources.matrix.' };
    }
    if (idxSha && bindMatSha && idxSha !== bindMatSha) {
      return { valid: false, code: 'MATRIX_SHA256_MISMATCH', reason: 'matrix_sha256 divergent entre index.json et post_inference_binding.' };
    }
    if (
      Number.isInteger(summaryPayload.match_count) &&
      Number.isInteger(indexPayload.counts?.run_matches) &&
      summaryPayload.match_count !== indexPayload.counts.run_matches
    ) {
      return {
        valid: false,
        code: 'MATCH_COUNT_MISMATCH',
        reason: `match_count divergent entre index.json (${indexPayload.counts.run_matches}) et run_summary.json (${summaryPayload.match_count}).`
      };
    }
  }

  return { valid: true, contractFamily: family };
}

/**
 * Valide un fichier `leagues/<slug>.json` (ancien ou consolidé).
 */
export function validatePredictionIntelligenceLeague(leaguePayload, indexPayload, leagueEntry) {
  if (!leaguePayload || typeof leaguePayload !== 'object' || Array.isArray(leaguePayload)) {
    return { valid: false, code: 'INVALID_LEAGUE', reason: 'Fichier ligue absent ou non-objet JSON.' };
  }
  const family = detectContractFamily(leaguePayload.schema_version, 'league');
  if (!family) {
    return {
      valid: false,
      code: 'INVALID_SCHEMA_VERSION',
      reason: `schema_version ligue invalide (${leaguePayload.schema_version ?? 'absent'}).`
    };
  }
  if (!isNonEmptyString(leaguePayload.run_id)) {
    return { valid: false, code: 'MISSING_RUN_ID', reason: 'run_id manquant dans le fichier ligue.' };
  }

  if (indexPayload) {
    const indexFamily = detectContractFamily(indexPayload.schema_version, 'index');
    if (indexFamily && indexFamily !== family) {
      return {
        valid: false,
        code: 'CONTRACT_FAMILY_MISMATCH',
        reason: `Famille de contrat divergente entre index.json (${indexFamily}) et le fichier de ligue (${family}).`
      };
    }
    if (leaguePayload.run_id !== indexPayload.run_id) {
      return { valid: false, code: 'RUN_ID_MISMATCH', reason: 'run_id divergent entre index.json et le fichier de ligue.' };
    }
    if (family === LEGACY_PI_CONTRACT_FAMILY) {
      if (leaguePayload.analysis_id !== indexPayload.analysis_id) {
        return { valid: false, code: 'ANALYSIS_ID_MISMATCH', reason: 'analysis_id divergent entre index.json et le fichier de ligue.' };
      }
    } else {
      if (!isNonEmptyString(leaguePayload.consolidation_id) || leaguePayload.consolidation_id !== indexPayload.consolidation_id) {
        return {
          valid: false,
          code: 'CONSOLIDATION_ID_MISMATCH',
          reason: 'consolidation_id absent ou divergent entre index.json et le fichier de ligue.'
        };
      }
      if (!isNonEmptyString(leaguePayload.source_analysis_id) || leaguePayload.source_analysis_id !== indexPayload.source_analysis_id) {
        return {
          valid: false,
          code: 'SOURCE_ANALYSIS_ID_MISMATCH',
          reason: 'source_analysis_id absent ou divergent entre index.json et le fichier de ligue.'
        };
      }
      if (indexPayload.attempt_id && leaguePayload.attempt_id !== indexPayload.attempt_id) {
        return {
          valid: false,
          code: 'ATTEMPT_ID_MISMATCH',
          reason: `attempt_id racine divergent dans la ligue (${leaguePayload.attempt_id} != ${indexPayload.attempt_id}).`
        };
      }
    }
  } else if (family === CONSOLIDATED_PI_CONTRACT_FAMILY) {
    if (!isNonEmptyString(leaguePayload.consolidation_id)) {
      return { valid: false, code: 'MISSING_CONSOLIDATION_ID', reason: 'consolidation_id manquant dans le fichier ligue consolidé.' };
    }
    if (!isNonEmptyString(leaguePayload.source_analysis_id)) {
      return { valid: false, code: 'MISSING_SOURCE_ANALYSIS_ID', reason: 'source_analysis_id manquant dans le fichier ligue consolidé.' };
    }
  }

  if (leagueEntry) {
    if (leaguePayload.league_slug !== leagueEntry.slug || leaguePayload.league !== leagueEntry.league) {
      return {
        valid: false,
        code: 'LEAGUE_IDENTITY_MISMATCH',
        reason: `Identité de ligue divergente (attendu ${leagueEntry.league}/${leagueEntry.slug}, reçu ${leaguePayload.league}/${leaguePayload.league_slug}).`
      };
    }
  }
  if (!Array.isArray(leaguePayload.matches) || leaguePayload.matches.length !== leaguePayload.match_count) {
    return {
      valid: false,
      code: 'MATCH_COUNT_MISMATCH',
      reason: `match_count incohérent (${leaguePayload.match_count} annoncé, ${leaguePayload.matches?.length ?? 'N/A'} présents).`
    };
  }

  const expectedAttemptId =
    family === CONSOLIDATED_PI_CONTRACT_FAMILY
      ? (isNonEmptyString(indexPayload?.attempt_id) ? indexPayload.attempt_id.trim() : null)
      : indexPayload?.post_inference_binding?.status === 'VERIFIED'
        ? indexPayload.post_inference_binding.attempt_id || null
        : null;

  for (const match of leaguePayload.matches) {
    const families = match?.market_families;
    if (!families || typeof families !== 'object') continue;
    for (const famObj of Object.values(families)) {
      const preds = famObj?.predictions;
      if (!Array.isArray(preds)) continue;
      for (const pred of preds) {
        const conf = pred?.post_inference_confrontation;
        if (!conf || typeof conf !== 'object') {
          return {
            valid: false,
            code: 'MISSING_POST_INFERENCE_CONFRONTATION',
            reason: `post_inference_confrontation manquant pour ${pred?.prediction_key ?? 'prédiction'}.`
          };
        }
        const predAttemptId = conf.attempt_id ?? null;
        if (expectedAttemptId) {
          if (conf.alignment_category === 'POST_INFERENCE_NOT_AVAILABLE') {
            if (predAttemptId !== null && predAttemptId !== expectedAttemptId) {
              return {
                valid: false,
                code: 'ATTEMPT_ID_MISMATCH',
                reason: `attempt_id divergent (${predAttemptId} != ${expectedAttemptId}).`
              };
            }
          } else if (predAttemptId !== expectedAttemptId) {
            return {
              valid: false,
              code: 'ATTEMPT_ID_MISMATCH',
              reason: `attempt_id divergent dans la ligue (${predAttemptId} != ${expectedAttemptId}).`
            };
          }
        }
      }
    }
  }

  return { valid: true, contractFamily: family };
}

/**
 * Contrôle fail-closed d'identité entre la session Core (`titaniumLoader.js`) et Prediction Intelligence.
 * Distingue strictement correspondance nominale, preuve SHA-256 effective, divergence avérée
 * et preuve indisponible (`PARTIAL_UNVERIFIABLE`), sans jamais inventer d'identité.
 */
export function verifyCorePiSessionCompatibility(coreSession, indexPayload, summaryPayload = null) {
  const normIndex = indexPayload?.raw ? indexPayload : normalizePredictionIntelligenceIndex(indexPayload);
  const normSummary = summaryPayload?.raw ? summaryPayload : normalizePredictionIntelligenceSummary(summaryPayload, indexPayload);

  if (!normIndex) {
    return {
      status: 'MISMATCH',
      code: 'PI_INDEX_UNAVAILABLE',
      reasons: ['Index Prediction Intelligence absent ou non normalisable.'],
      verifiedFields: [],
      unverifiableFields: [],
      matrixNameMatched: false,
      matrixSha256Verified: false
    };
  }

  if (!coreSession || coreSession.loading) {
    return {
      status: 'PENDING',
      code: 'CORE_SESSION_PENDING',
      reasons: ['Session Core en cours de chargement.'],
      verifiedFields: [],
      unverifiableFields: [],
      matrixNameMatched: false,
      matrixSha256Verified: false
    };
  }

  const verifiedFields = [];
  const unverifiableFields = [];
  const mismatches = [];
  let matrixNameMatched = false;
  let matrixSha256Verified = false;

  // 1. RUN ID (strict canonical match)
  const coreSessionId = isNonEmptyString(coreSession.sessionId) ? coreSession.sessionId.trim() : '';
  const coreRunId = isNonEmptyString(coreSession.runId) ? coreSession.runId.trim() : '';
  if (coreSessionId || coreRunId) {
    if (!normIndex.runId || !areSessionsCompatible(normIndex.runId, coreSessionId, coreRunId)) {
      mismatches.push({
        code: 'CORE_PI_RUN_MISMATCH',
        reason: `RUN incompatible entre Core (${coreSessionId || coreRunId}) et Prediction Intelligence (${normIndex.runId || 'absent'}).`
      });
    } else {
      verifiedFields.push('run_id');
    }
  } else {
    unverifiableFields.push('run_id');
  }

  // 2. Matrice — correspondance nominale (source_matrix)
  const coreMatrixName = isNonEmptyString(coreSession.sourceMatrix) ? normalizeSourceMatrix(coreSession.sourceMatrix) : '';
  const piMatrixName = isNonEmptyString(normSummary?.matrixFile || normIndex.matrixFile)
    ? normalizeSourceMatrix(normSummary?.matrixFile || normIndex.matrixFile)
    : '';
  if (coreMatrixName && piMatrixName) {
    if (coreMatrixName !== piMatrixName) {
      mismatches.push({
        code: 'CORE_PI_MATRIX_NAME_MISMATCH',
        reason: `Fichier matrice incompatible entre Core (${coreMatrixName}) et PI (${piMatrixName}).`
      });
    } else {
      matrixNameMatched = true;
      verifiedFields.push('source_matrix');
    }
  } else {
    unverifiableFields.push('source_matrix');
  }

  // 3. Matrice — identité cryptographique SHA-256 des octets réellement chargés
  const coreMatrixSha = isValidSha256Hex(coreSession.sourceMatrixSha256)
    ? coreSession.sourceMatrixSha256.trim().toLowerCase()
    : null;
  const piMatrixSha = normIndex.matrixSha256 || normSummary?.matrixSha256 || null;
  if (coreMatrixSha && piMatrixSha) {
    if (coreMatrixSha !== piMatrixSha) {
      mismatches.push({
        code: 'CORE_PI_MATRIX_SHA256_MISMATCH',
        reason: `Empreinte SHA-256 de la matrice divergente entre Core (${coreMatrixSha.slice(0, 12)}…) et PI (${piMatrixSha.slice(0, 12)}…).`
      });
    } else {
      matrixSha256Verified = true;
      verifiedFields.push('matrix_sha256');
    }
  } else {
    unverifiableFields.push('matrix_sha256');
  }

  // 4. Tentative (attempt_id) — uniquement lorsque validée côté Core et présente côté PI
  const coreAttemptId = isNonEmptyString(coreSession.attemptId) ? coreSession.attemptId.trim() : null;
  const piAttemptId =
    normIndex.attemptId ||
    (normSummary?.postInferenceBinding?.status === 'VERIFIED' && isNonEmptyString(normSummary.postInferenceBinding.attempt_id)
      ? normSummary.postInferenceBinding.attempt_id.trim()
      : null);
  if (coreAttemptId && piAttemptId) {
    if (coreAttemptId !== piAttemptId) {
      mismatches.push({
        code: 'CORE_PI_ATTEMPT_MISMATCH',
        reason: `Tentative incompatible entre Core (${coreAttemptId}) et PI (${piAttemptId}).`
      });
    } else {
      verifiedFields.push('attempt_id');
    }
  } else {
    unverifiableFields.push('attempt_id');
  }

  if (mismatches.length > 0) {
    return {
      status: 'MISMATCH',
      code: mismatches[0].code,
      reasons: mismatches.map((m) => m.reason),
      verifiedFields,
      unverifiableFields,
      matrixNameMatched,
      matrixSha256Verified
    };
  }

  if (unverifiableFields.length > 0) {
    return {
      status: 'PARTIAL_UNVERIFIABLE',
      code: 'CORE_PI_PARTIAL_UNVERIFIABLE',
      reasons: [`Preuve(s) non vérifiable(s) : ${unverifiableFields.join(', ')}.`],
      verifiedFields,
      unverifiableFields,
      matrixNameMatched,
      matrixSha256Verified
    };
  }

  return {
    status: 'VERIFIED',
    code: 'CORE_PI_VERIFIED',
    reasons: [],
    verifiedFields,
    unverifiableFields: [],
    matrixNameMatched,
    matrixSha256Verified
  };
}

async function fetchJsonValidated(url, validator, fetchFn, signal) {
  const res = await fetchFn(url, signal ? { signal } : undefined);
  if (!res || !res.ok) {
    throw makeValidationError('HTTP_ERROR', `Erreur chargement ${url} (${res?.status ?? 'network'})`);
  }
  const payload = await res.json();
  const check = validator(payload);
  if (!check.valid) {
    throw makeValidationError(check.code, check.reason);
  }
  return payload;
}

/**
 * Charge et met en cache `prediction_intelligence/index.json`.
 */
export async function loadPredictionIntelligenceIndex({
  baseUrl = PREDICTION_INTELLIGENCE_BASE_URL,
  fetchFn = globalThis.fetch,
  signal,
  forceRefresh = false,
  sessionKey = null
} = {}) {
  const cleanBase = normalizeBaseUrl(baseUrl);
  const indexCacheKey = sessionKey ? `${cleanBase}::${sessionKey}` : cleanBase;

  if (forceRefresh) {
    memoryCache.indexByBaseUrl.delete(indexCacheKey);
  } else if (memoryCache.indexByBaseUrl.has(indexCacheKey)) {
    return memoryCache.indexByBaseUrl.get(indexCacheKey);
  }

  const flightKey = `index::${indexCacheKey}${forceRefresh ? `::refresh::${Date.now()}` : ''}`;
  let pending = forceRefresh ? null : memoryCache.inFlight.get(flightKey);
  if (!pending) {
    const url = `${cleanBase}/index.json`;
    pending = fetchJsonValidated(url, validatePredictionIntelligenceIndex, fetchFn, undefined)
      .then((payload) => {
        memoryCache.indexByBaseUrl.set(indexCacheKey, payload);
        return payload;
      })
      .finally(() => {
        memoryCache.inFlight.delete(flightKey);
      });
    memoryCache.inFlight.set(flightKey, pending);
  }

  return raceWithAbortSignal(pending, signal);
}

/**
 * Charge et met en cache `run_summary.json` pour une publication identifiée.
 */
export async function loadPredictionIntelligenceSummary(
  indexPayload,
  { baseUrl = PREDICTION_INTELLIGENCE_BASE_URL, fetchFn = globalThis.fetch, signal, forceRefresh = false } = {}
) {
  const idxCheck = validatePredictionIntelligenceIndex(indexPayload);
  if (!idxCheck.valid) {
    throw makeValidationError(idxCheck.code, idxCheck.reason);
  }

  const cleanBase = normalizeBaseUrl(baseUrl);
  const relPath = indexPayload.summary.path;
  const { publicationId } = getPublicationIdentity(indexPayload);
  const cacheKey = `${cleanBase}::${indexPayload.run_id}::${publicationId}::${relPath}`;

  if (forceRefresh) {
    memoryCache.summaryByKey.delete(cacheKey);
  } else if (memoryCache.summaryByKey.has(cacheKey)) {
    return memoryCache.summaryByKey.get(cacheKey);
  }

  const flightKey = `summary::${cacheKey}${forceRefresh ? `::refresh::${Date.now()}` : ''}`;
  let pending = forceRefresh ? null : memoryCache.inFlight.get(flightKey);
  if (!pending) {
    const url = `${cleanBase}/${relPath}`;
    pending = fetchJsonValidated(
      url,
      (payload) => validatePredictionIntelligenceSummary(payload, indexPayload),
      fetchFn,
      undefined
    )
      .then((payload) => {
        memoryCache.summaryByKey.set(cacheKey, payload);
        return payload;
      })
      .finally(() => {
        memoryCache.inFlight.delete(flightKey);
      });
    memoryCache.inFlight.set(flightKey, pending);
  }

  return raceWithAbortSignal(pending, signal);
}

/**
 * Résout l'entrée de ligue dans `index.json` à partir du slug ou du nom de ligue.
 */
export function resolveLeagueEntry(indexPayload, slugOrLeagueName) {
  if (!indexPayload?.leagues || !slugOrLeagueName) return null;
  const target = String(slugOrLeagueName).trim().toLowerCase();
  return (
    indexPayload.leagues.find((entry) => entry.slug.toLowerCase() === target) ||
    indexPayload.leagues.find((entry) => entry.league.toLowerCase() === target) ||
    null
  );
}

/**
 * Charge et met en cache de manière paresseuse un seul fichier `leagues/<slug>.json`.
 */
export async function loadPredictionIntelligenceLeague(
  indexPayload,
  slugOrLeagueName,
  { baseUrl = PREDICTION_INTELLIGENCE_BASE_URL, fetchFn = globalThis.fetch, signal } = {}
) {
  const idxCheck = validatePredictionIntelligenceIndex(indexPayload);
  if (!idxCheck.valid) {
    throw makeValidationError(idxCheck.code, idxCheck.reason);
  }

  const leagueEntry = resolveLeagueEntry(indexPayload, slugOrLeagueName);
  if (!leagueEntry) {
    throw makeValidationError('UNKNOWN_LEAGUE', `Ligue introuvable dans index.json : ${slugOrLeagueName}`);
  }

  const cleanBase = normalizeBaseUrl(baseUrl);
  const { publicationId } = getPublicationIdentity(indexPayload);
  const cacheKey = `${cleanBase}::${indexPayload.run_id}::${publicationId}::${leagueEntry.slug}`;

  if (memoryCache.leagueByKey.has(cacheKey)) {
    return memoryCache.leagueByKey.get(cacheKey);
  }

  const flightKey = `league::${cacheKey}`;
  let pending = memoryCache.inFlight.get(flightKey);
  if (!pending) {
    const url = `${cleanBase}/${leagueEntry.path}`;
    pending = fetchJsonValidated(
      url,
      (payload) => validatePredictionIntelligenceLeague(payload, indexPayload, leagueEntry),
      fetchFn,
      undefined
    )
      .then((payload) => {
        memoryCache.leagueByKey.set(cacheKey, payload);
        return payload;
      })
      .finally(() => {
        memoryCache.inFlight.delete(flightKey);
      });
    memoryCache.inFlight.set(flightKey, pending);
  }

  return raceWithAbortSignal(pending, signal);
}

/**
 * Distingue strictement les sorties du consolidateur déterministe Python
 * d'éventuels jugements persistés d'un agent IA autonome.
 */
export function detectAnalyticalSource(prediction = null, summaryPayload = null) {
  const candidates = [
    prediction?.ai_agent_judgment,
    prediction?.llm_judgment,
    prediction?.agent_judgment,
    summaryPayload?.ai_agent_judgment,
    summaryPayload?.agent_judgment
  ];
  const persisted = candidates.find(
    (item) =>
      item !== null &&
      item !== undefined &&
      (typeof item === 'string' ? item.trim().length > 0 : typeof item === 'object' && Object.keys(item).length > 0)
  );

  if (persisted) {
    return {
      origin: 'PERSISTED_AI_JUDGMENT',
      label: 'Consolidateur Python + Jugement Agent IA persisté',
      hasPersistedAiJudgment: true,
      aiJudgment: persisted
    };
  }

  return {
    origin: 'DETERMINISTIC_CONSOLIDATOR',
    label: 'Consolidateur déterministe Python (Analyst V1)',
    hasPersistedAiJudgment: false,
    aiJudgment: null
  };
}

/**
 * Classifie dynamiquement un match par rapport à l'horloge courante `nowMs`,
 * sans jamais assimiler un coup d'envoi passé à un match terminé.
 */
export function classifyMatchTemporalStatus(match, nowMs = Date.now()) {
  const rawKickoff = match?.kickoff_utc ?? match?._kickoffUtc;
  if (typeof rawKickoff !== 'string' || !rawKickoff.trim()) {
    return {
      code: 'SCHEDULE_UNAVAILABLE',
      label: 'Horaire indisponible',
      kickoffMs: null,
      diffMinutes: null
    };
  }

  const kickoffMs = Date.parse(rawKickoff);
  if (!Number.isFinite(kickoffMs)) {
    return {
      code: 'SCHEDULE_UNAVAILABLE',
      label: 'Horaire indisponible',
      kickoffMs: null,
      diffMinutes: null
    };
  }

  const diffMinutes = (kickoffMs - nowMs) / 60000;
  if (kickoffMs > nowMs) {
    return {
      code: 'UPCOMING',
      label: 'À venir',
      kickoffMs,
      diffMinutes
    };
  }

  const elapsedMinutes = (nowMs - kickoffMs) / 60000;
  if (elapsedMinutes >= 0 && elapsedMinutes <= ESTIMATED_LIVE_WINDOW_MINUTES) {
    return {
      code: 'ESTIMATED_LIVE',
      label: 'En cours estimé',
      kickoffMs,
      diffMinutes: -elapsedMinutes
    };
  }

  return {
    code: 'PAST_KICKOFF',
    label: "Coup d'envoi passé",
    kickoffMs,
    diffMinutes: -elapsedMinutes
  };
}

export function matchesTemporalMode(temporalStatus, temporalMode = 'upcoming') {
  if (temporalMode === 'all') return true;
  if (temporalMode === 'live') {
    return temporalStatus.code === 'ESTIMATED_LIVE';
  }
  if (temporalMode === 'past') {
    return temporalStatus.code === 'PAST_KICKOFF';
  }
  if (temporalMode === 'started_or_past') {
    return temporalStatus.code === 'ESTIMATED_LIVE' || temporalStatus.code === 'PAST_KICKOFF';
  }
  if (temporalMode === 'schedule_unavailable') {
    return temporalStatus.code === 'SCHEDULE_UNAVAILABLE';
  }
  return temporalStatus.code === 'UPCOMING';
}

export function filterMatchesByTemporalMode(matches, temporalMode = 'upcoming', nowMs = Date.now()) {
  if (!Array.isArray(matches)) return [];
  return matches.filter((match) => matchesTemporalMode(classifyMatchTemporalStatus(match, nowMs), temporalMode));
}

/**
 * Calcule les compteurs temporels sur une liste de matchs (sans altérer la sélection)
 * en distinguant strictement UPCOMING, ESTIMATED_LIVE (0–115 min), PAST_KICKOFF et SCHEDULE_UNAVAILABLE.
 */
export function computeTemporalCounts(matches, nowMs = Date.now()) {
  const counts = {
    upcoming: 0,
    live: 0,
    past: 0,
    scheduleUnavailable: 0,
    all: Array.isArray(matches) ? matches.length : 0
  };
  if (!Array.isArray(matches)) return counts;

  for (const match of matches) {
    const status = classifyMatchTemporalStatus(match, nowMs);
    if (status.code === 'UPCOMING') counts.upcoming += 1;
    else if (status.code === 'ESTIMATED_LIVE') counts.live += 1;
    else if (status.code === 'PAST_KICKOFF') counts.past += 1;
    else counts.scheduleUnavailable += 1;
  }
  return counts;
}

export function resolveStatisticalFamily(market, marketFamily) {
  if (!STATISTICAL_MARKET_FAMILIES.includes(marketFamily)) return 'CLASSIC';
  const m = String(market || '').toUpperCase();
  if (m.includes('CORNERS')) return 'CORNERS';
  if (m.includes('SOT')) return 'SOT';
  if (m.includes('SHOTS')) return 'SHOTS';
  if (m.includes('THROWS')) return 'THROWS';
  return 'OTHER_STAT';
}

export function resolveMarketScope(market, marketFamily) {
  if (!STATISTICAL_MARKET_FAMILIES.includes(marketFamily)) return 'CLASSIC';
  const m = String(market || '').toUpperCase();
  if (m.startsWith('TOTAL_')) return 'MATCH_TOTAL';
  if (m.startsWith('H2H_')) return 'H2H_STATS';
  if (m.startsWith('TEAM_')) return 'TEAM_STATS';
  return marketFamily === 'team_statistical_markets' ? 'TEAM_STATS' : 'MATCH_TOTAL';
}

/**
 * Aplatit les prédictions d'un fichier ligue en préservant l'ordre canonique
 * (marchés statistiques d'abord, marchés classiques ensuite) et les valeurs brutes.
 */
export function flattenLeaguePredictions(leaguePayload) {
  if (!leaguePayload || !Array.isArray(leaguePayload.matches)) return [];
  const items = [];

  for (const match of leaguePayload.matches) {
    const families = match?.market_families || {};
    const orderedFamilies = [
      ...MARKET_FAMILY_ORDER.filter((fam) => fam in families),
      ...Object.keys(families).filter((fam) => !MARKET_FAMILY_ORDER.includes(fam))
    ];

    for (const familyKey of orderedFamilies) {
      const famObj = families[familyKey];
      const preds = Array.isArray(famObj?.predictions) ? famObj.predictions : [];
      for (const pred of preds) {
        const resolvedFamily = pred.market_family || familyKey;
        const isStatistical = STATISTICAL_MARKET_FAMILIES.includes(resolvedFamily);
        items.push({
          ...pred,
          market_family: resolvedFamily,
          _matchId: match.match_id,
          _matchup: match.matchup,
          _matchDate: match.match_date,
          _kickoffUtc: match.kickoff_utc,
          _league: match.league || leaguePayload.league,
          _leagueSlug: leaguePayload.league_slug,
          _liveEligible: match.live_eligible,
          _liveEligibilityReason: match.live_eligibility_reason,
          _isStatistical: isStatistical,
          _statFamily: resolveStatisticalFamily(pred.market, resolvedFamily),
          _marketScope: resolveMarketScope(pred.market, resolvedFamily)
        });
      }
    }
  }

  return items;
}

/**
 * Filtre une liste aplatie de prédictions selon les critères actifs.
 */
export function filterPredictionItems(items, filters = INITIAL_PI_FILTERS, nowMs = Date.now(), options = null) {
  if (!Array.isArray(items)) return [];
  const f = { ...INITIAL_PI_FILTERS, ...filters };
  const query = String(f.teamQuery || '').trim().toLowerCase();
  const engineRankByMatchId = options?.engineRankByMatchId || null;
  const activeEngineRanks = Array.isArray(f.engineRanks)
    ? f.engineRanks.map((r) => Number(r)).filter((r) => Number.isInteger(r) && r >= 1 && r <= 4)
    : [];

  return items.filter((item) => {
    if (f.matchId !== 'ALL' && item._matchId !== f.matchId) return false;

    const temporalStatus = classifyMatchTemporalStatus(item, nowMs);
    if (!matchesTemporalMode(temporalStatus, f.temporalMode)) return false;

    if (f.marketScopeGroup === 'STATISTICAL' && !item._isStatistical) return false;
    if (f.marketScopeGroup === 'CLASSIC' && item._isStatistical) return false;

    if (f.statFamily !== 'ALL' && item._statFamily !== f.statFamily) return false;
    if (f.marketScope !== 'ALL' && item._marketScope !== f.marketScope) return false;

    if (activeEngineRanks.length > 0) {
      if (item._marketScope !== 'MATCH_TOTAL') return false;
      const rankEntry = engineRankByMatchId?.get(item._matchId)?.get(item._statFamily);
      const itemRank =
        rankEntry && Number.isInteger(rankEntry.rank)
          ? rankEntry.rank
          : Number.isInteger(item._engineFamilyRank)
            ? item._engineFamilyRank
            : null;
      if (itemRank === null || !activeEngineRanks.includes(itemRank)) return false;
    }
    if (f.side !== 'ALL' && item.entity_or_side !== f.side) return false;
    if (f.direction !== 'ALL' && item.direction !== f.direction) return false;

    if (f.line !== 'ALL') {
      if (f.line === 'NO_LINE') {
        if (item.line !== null && item.line !== undefined) return false;
      } else if (String(item.line) !== String(f.line)) {
        return false;
      }
    }

    const tier = item.epistemic_breakdown?.analytical_support_profile?.qualitative_tier || 'UNKNOWN';
    if (f.qualitativeTier !== 'ALL' && tier !== f.qualitativeTier) return false;
    if (Array.isArray(f.qualitativeTiers) && f.qualitativeTiers.length > 0 && !f.qualitativeTiers.includes(tier)) {
      return false;
    }

    if (f.modelSupport && f.modelSupport !== 'ALL') {
      const ms = item.epistemic_breakdown?.analytical_support_profile?.model_support;
      if (f.modelSupport === 'TRUE' && ms !== true) return false;
      if (f.modelSupport === 'FALSE' && ms !== false) return false;
      if (f.modelSupport === 'ABSENT' && ms !== undefined && ms !== null) return false;
    }

    const hasProbMin = f.probMin !== null && f.probMin !== undefined && Number.isFinite(Number(f.probMin));
    const hasProbMax = f.probMax !== null && f.probMax !== undefined && Number.isFinite(Number(f.probMax));
    if (hasProbMin || hasProbMax) {
      if (typeof item.probability !== 'number' || !Number.isFinite(item.probability)) return false;
      if (hasProbMin && item.probability < Number(f.probMin)) return false;
      if (hasProbMax && item.probability > Number(f.probMax)) return false;
    }

    const supCount = Array.isArray(item.supporting_mechanisms) ? item.supporting_mechanisms.length : 0;
    if (
      f.minSupportingMechanisms !== null &&
      f.minSupportingMechanisms !== undefined &&
      Number.isFinite(Number(f.minSupportingMechanisms)) &&
      supCount < Number(f.minSupportingMechanisms)
    ) {
      return false;
    }

    const fragCount = Array.isArray(item.fragilities_and_contradictions) ? item.fragilities_and_contradictions.length : 0;
    if (
      f.maxFragilities !== null &&
      f.maxFragilities !== undefined &&
      Number.isFinite(Number(f.maxFragilities)) &&
      fragCount > Number(f.maxFragilities)
    ) {
      return false;
    }

    const seriesState = item.series_evidence?.signal_state || 'MISSING_DATA';
    if (Array.isArray(f.seriesSignalStates) && f.seriesSignalStates.length > 0 && !f.seriesSignalStates.includes(seriesState)) {
      return false;
    }

    if (f.seriesRelayStatus === 'AVAILABLE' && !item.series_evidence?.fe_relay) return false;
    if (f.seriesRelayStatus === 'ABSENT' && item.series_evidence?.fe_relay) return false;

    const stage = item.probabilistic_stage || 'ABSENT';
    if (Array.isArray(f.probabilisticStages) && f.probabilisticStages.length > 0 && !f.probabilisticStages.includes(stage)) {
      return false;
    }

    if (Array.isArray(f.fe001Statuses) && f.fe001Statuses.length > 0) {
      const rawFe = item.stage_trajectory?.fe001_status;
      const feVal = rawFe === null || rawFe === undefined || rawFe === '' ? 'ABSENT' : rawFe;
      if (!f.fe001Statuses.includes(feVal)) return false;
    }

    if (Array.isArray(f.parameterProvenances) && f.parameterProvenances.length > 0) {
      const provVal = item.parameter_provenance || 'UNAVAILABLE';
      if (!f.parameterProvenances.includes(provVal)) return false;
    }

    if (Array.isArray(f.lineOrigins) && f.lineOrigins.length > 0) {
      const rawLo = item.line_origin;
      const loVal = rawLo === null || rawLo === undefined || rawLo === '' ? 'ABSENT' : rawLo;
      if (!f.lineOrigins.includes(loVal)) return false;
    }

    const ops = item.operational_eligibility || {};
    if (Array.isArray(f.marketCoverageStatuses) && f.marketCoverageStatuses.length > 0) {
      const covVal = ops.market_coverage_status || 'ABSENT';
      if (!f.marketCoverageStatuses.includes(covVal)) return false;
    }

    if (Array.isArray(f.leagueProfileRuleStatuses) && f.leagueProfileRuleStatuses.length > 0) {
      const lpVal = ops.league_profile_rule_status || 'ABSENT';
      if (!f.leagueProfileRuleStatuses.includes(lpVal)) return false;
    }

    if (f.killSwitchFilter === 'ACTIVE' && ops.kill_switch_active !== true) return false;
    if (f.killSwitchFilter === 'INACTIVE' && ops.kill_switch_active !== false) return false;

    if (f.geoBlacklistedFilter === 'BLACKLISTED' && ops.geo_blacklisted !== true) return false;
    if (f.geoBlacklistedFilter === 'NOT_BLACKLISTED' && ops.geo_blacklisted !== false) return false;

    const analyticalQuery = String(f.analyticalTextQuery || '').trim().toLowerCase();
    if (analyticalQuery) {
      const analyticalHaystack = [
        ...(Array.isArray(item.supporting_mechanisms) ? item.supporting_mechanisms : []),
        ...(Array.isArray(item.fragilities_and_contradictions) ? item.fragilities_and_contradictions : []),
        ...(Array.isArray(item.epistemic_breakdown?.mechanistic_inferences) ? item.epistemic_breakdown.mechanistic_inferences : [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!analyticalHaystack.includes(analyticalQuery)) return false;
    }

    if (f.operationalStatus === 'ACTIONABLE' && ops.actionable_in_standard_production !== true) return false;
    if (f.operationalStatus === 'RESTRICTED' && ops.actionable_in_standard_production !== false) return false;

    if (f.restrictionReason !== 'ALL') {
      const reasons = item.operational_eligibility?.restriction_reasons || [];
      if (!reasons.includes(f.restrictionReason)) return false;
    }

    const conf = item.post_inference_confrontation || {};
    const alignment = conf.alignment_category || 'POST_INFERENCE_NOT_AVAILABLE';
    if (f.alignmentCategory === 'CONVERGENT') {
      if (!CONVERGENT_ALIGNMENTS.has(alignment)) return false;
    } else if (f.alignmentCategory === 'DIVERGENT') {
      if (!DIVERGENT_ALIGNMENTS.has(alignment)) return false;
    } else if (f.alignmentCategory !== 'ALL' && alignment !== f.alignmentCategory) {
      return false;
    }

    if (f.inValidatedPoolOnly && conf.in_validated_pool !== true) return false;
    if (f.inChoixFinauxOnly && conf.in_choix_finaux !== true) return false;

    if (query) {
      const haystack = [
        item.team_name,
        item._matchup,
        item.market,
        item.prediction_key
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }

    return true;
  });
}

/**
 * Formate une probabilité native sans aucune modification ni recalcul.
 */
export function formatNativeProbability(prob) {
  if (typeof prob !== 'number' || !Number.isFinite(prob)) {
    return { percentText: 'N/A', rawText: 'N/A' };
  }
  return {
    percentText: `${(prob * 100).toFixed(1)}%`,
    rawText: String(prob)
  };
}

/**
 * Retourne un libellé lisible pour toute valeur d'énumération connue ou future.
 */
export function formatEnumLabel(value) {
  if (!value || typeof value !== 'string') return 'N/A';
  const labels = {
    STRONG_SUPPORT: 'Soutien fort',
    CONDITIONAL_SUPPORT: 'Soutien conditionnel',
    MIXED_OR_FRAGILE: 'Mixte ou fragile',
    CONTRADICTED: 'Contredit',
    INSUFFICIENT_EVIDENCE: 'Preuves insuffisantes',
    RETAINED_WITH_CONVERGENT_SUPPORT: 'Retenu (soutien convergent)',
    RETAINED_WITH_MECHANISTIC_FRAGILITY: 'Retenu avec fragilité mécaniste',
    EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT: 'Exclu par règle Post-Inférence malgré soutien',
    IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX: 'Pool validé · hors CHOIX_FINAUX',
    NOT_SELECTED_CONSISTENT: 'Non retenu (cohérent)',
    NOT_SELECTED_REASON_UNESTABLISHED: 'Non retenu (motif non établi)',
    EXCLUDED_BY_OPERATIONAL_RESTRICTION: 'Exclu (restriction opérationnelle)',
    POST_INFERENCE_NOT_AVAILABLE: 'Post-Inférence indisponible',
    FAVORABLE_SIGNAL: 'Signal favorable',
    NEUTRAL_SIGNAL: 'Signal neutre',
    UNFAVORABLE_SIGNAL: 'Signal défavorable',
    MISSING_DATA: 'Données Series absentes',
    MATCH_TOTAL: 'Match Total',
    TEAM_STATS: 'Team Stats',
    H2H_STATS: 'H2H Stats',
    CLASSIC: 'Classique',
    SHOTS: 'Shots',
    SOT: 'Shots on Target',
    CORNERS: 'Corners',
    THROWS: 'Throws',
    SUBSTITUTED: 'FE-001 Substitué',
    V9_FALLBACK: 'Fallback V9',
    NOT_APPLICABLE: 'Non applicable (N/A)',
    ABSENT: 'Absent (null)',
    EXACT_HALF_LINE: 'Demi-ligne exacte',
    ANCHOR_DERIVED_COUNT_BOUNDARY: 'Borne dérivée ancre',
    NO_LINE: 'Sans ligne (NO_LINE)',
    NATIVE_CAPTURE_V3: 'Capture native V3',
    VERIFIED_SNAPSHOT_RECONSTRUCTED: 'Snapshot vérifié reconstruit',
    UNAVAILABLE: 'Indisponible',
    ACTIONABLE_PRODUCTION: 'Actionable Production',
    INFORMATIONAL_ONLY: 'Informationnel uniquement',
    INTERNAL_RESEARCH_ONLY: 'Recherche interne uniquement',
    ACTIVE: 'Actif',
    RESTRICTED: 'Restreint',
    BLOCKED: 'Bloqué',
    UNSPECIFIED: 'Non spécifié'
  };
  return labels[value] || value.replace(/_/g, ' ');
}

/**
 * TITANIUM Prediction Intelligence — Pure Models & Canonical Joins (WEB-016 Lot 3)
 *
 * Fonctions pures de jointure canonique, détection de collisions/ambiguïtés,
 * projection lecture seule et filtrage des artefacts consolidés Lot 3.
 * Aucun recalcul probabiliste, aucune construction de ticket, aucune évaluation portefeuille.
 */

import { formatReadableMarketLabel, parseMatchupTeams } from './predictionIntelligencePresentation.js';

const STRICT_NUMERIC_LINE_RE = /^-?\d+(?:\.\d+)?$/;

const COVERAGE_STATUS_SORT_PRIORITY = Object.freeze({
  COMPOSED: 0,
  SEALED_NOT_COMPOSED: 1,
  PENDING_IN_SCOPE: 2,
  OUTSIDE_SCOPE: 3
});

const TICKET_LEG_TYPE_LABELS = Object.freeze({
  TEAM_STAT: 'Team Statistics',
  PROP_BET: 'Prop Totaux',
  H2H_PROP: 'Prop H2H',
  TEAM_GOALS: 'Team Goals',
  CLASSIQUE_BUTS: 'Classique Buts',
  CLASSIQUE_1X2: 'Classique 1X2',
  CONTRARIEN: 'Contrarien'
});

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Parse strictement une valeur de ligne sans coercition permissive (`Number("")`, `Number(true)`, etc.).
 * - `null` / `undefined` -> `{ valid: true, normalized: 'NONE', numericValue: null }`
 * - `number` fini -> `{ valid: true, normalized: '...', numericValue }`
 * - `string` strictement décimale `/^-?\d+(?:\.\d+)?$/` -> `{ valid: true, normalized: '...', numericValue }`
 * - Tout autre cas (`""`, `" "`, `true`, `false`, `NaN`, `Infinity`, `[]`, `"10.5abc"`) -> `{ valid: false }`
 */
export function parseStrictCanonicalLine(line) {
  if (line === null || line === undefined) {
    return { valid: true, normalized: 'NONE', numericValue: null, reason: null };
  }
  if (typeof line === 'number') {
    if (!Number.isFinite(line)) {
      return { valid: false, normalized: null, numericValue: null, reason: 'NON_FINITE_LINE' };
    }
    const clean = Object.is(line, -0) ? 0 : line;
    return { valid: true, normalized: String(clean), numericValue: clean, reason: null };
  }
  if (typeof line === 'string') {
    const trimmed = line.trim();
    if (!trimmed || !STRICT_NUMERIC_LINE_RE.test(trimmed)) {
      return { valid: false, normalized: null, numericValue: null, reason: 'INVALID_LINE_STRING' };
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      return { valid: false, normalized: null, numericValue: null, reason: 'NON_FINITE_LINE' };
    }
    const clean = Object.is(parsed, -0) ? 0 : parsed;
    return { valid: true, normalized: String(clean), numericValue: clean, reason: null };
  }
  return { valid: false, normalized: null, numericValue: null, reason: 'UNSUPPORTED_LINE_TYPE' };
}

/**
 * Distingue strictement un événement natif d'une projection analytique dérivée Poisson.
 */
export function classifyEventOrigin(probabilisticStage, parameterProvenance = null) {
  const stage = typeof probabilisticStage === 'string' ? probabilisticStage.trim() : '';
  const prov = typeof parameterProvenance === 'string' ? parameterProvenance.trim() : '';
  if (stage.includes('POISSON_DERIVED') || prov === 'VERIFIED_PROJECTION') {
    return 'POISSON_DERIVED';
  }
  if (stage || prov) {
    return 'NATIVE';
  }
  return 'UNKNOWN';
}

/**
 * Construit la clé canonique exacte d'un événement : (match_id, market, side, direction, line).
 */
export function buildCanonicalEventKey({ matchId, market, side, direction, line }) {
  if (!isNonEmptyString(matchId)) {
    return { ok: false, key: null, reason: 'MISSING_MATCH_ID' };
  }
  if (!isNonEmptyString(market)) {
    return { ok: false, key: null, reason: 'MISSING_MARKET' };
  }
  if (!isNonEmptyString(side)) {
    return { ok: false, key: null, reason: 'MISSING_SIDE' };
  }
  if (!isNonEmptyString(direction)) {
    return { ok: false, key: null, reason: 'MISSING_DIRECTION' };
  }
  const parsedLine = parseStrictCanonicalLine(line);
  if (!parsedLine.valid) {
    return { ok: false, key: null, reason: parsedLine.reason };
  }
  return {
    ok: true,
    key: `${matchId.trim()}::${market.trim()}::${side.trim()}::${direction.trim()}::${parsedLine.normalized}`,
    normalizedLine: parsedLine.normalized,
    numericLine: parsedLine.numericValue,
    reason: null
  };
}

/**
 * Insère une entrée dans une Map avec détection explicite de collision (aucun écrasement silencieux).
 */
function insertIntoCollisionSafeMap(map, key, entry, collisionsList) {
  const existing = map.get(key);
  if (!existing) {
    map.set(key, {
      status: 'UNIQUE',
      primary: entry,
      entries: [entry],
      collisionCount: 1
    });
    return;
  }
  existing.entries.push(entry);
  existing.collisionCount = existing.entries.length;
  existing.status = 'AMBIGUOUS_COLLISION';
  existing.primary = null;
  if (existing.collisionCount === 2) {
    collisionsList.push({ key, entries: existing.entries });
  }
}

/**
 * Indexe `catalogues/sealed_reviews.json` par `match_id` et par quintuplet canonique
 * sans écrasement silencieux.
 */
export function indexSealedReviews(sealedReviewsDoc) {
  const byMatchId = new Map();
  const byEventKey = new Map();
  const matchCollisions = [];
  const collisions = [];
  const invalidKeyEntries = [];

  const reviews = Array.isArray(sealedReviewsDoc?.reviews) ? sealedReviewsDoc.reviews : [];
  for (const review of reviews) {
    if (!isPlainObject(review) || !isNonEmptyString(review.match_id)) {
      invalidKeyEntries.push({ source: 'sealed_reviews', reason: 'MISSING_MATCH_ID', entry: review });
      continue;
    }
    insertIntoCollisionSafeMap(byMatchId, review.match_id.trim(), review, matchCollisions);

    const reviewMeta = {
      match_id: review.match_id,
      league_slug: review.league_slug ?? null,
      request_id: review.request_id ?? null,
      response_sha256: review.response_sha256 ?? null,
      file_sha256: review.file_sha256 ?? null,
      status: review.status ?? null,
      composed_in_generation_id: review.composed_in_generation_id ?? null,
      awaiting_composition: review.awaiting_composition === true,
      sub_scope_id: review.sub_scope_id ?? null,
      coverage_note: review.coverage_note ?? null,
      events_total: review.events_total ?? null,
      judgments_count: review.judgments_count ?? null,
      telemetry_provenance: review.telemetry_provenance ?? null
    };

    const judgments = Array.isArray(review.judgments) ? review.judgments : [];
    for (const judgment of judgments) {
      const ev = judgment?.event;
      const keyRes = buildCanonicalEventKey({
        matchId: ev?.match_id ?? review.match_id,
        market: ev?.market,
        side: ev?.side,
        direction: ev?.direction,
        line: ev?.line
      });
      if (!keyRes.ok) {
        invalidKeyEntries.push({
          source: 'sealed_reviews',
          match_id: review.match_id,
          event_id: judgment?.event_id ?? null,
          reason: keyRes.reason
        });
        continue;
      }
      const origin = classifyEventOrigin(ev?.probabilistic_stage, ev?.parameter_provenance);
      insertIntoCollisionSafeMap(
        byEventKey,
        keyRes.key,
        {
          eventKey: keyRes.key,
          origin,
          reviewMeta,
          judgment,
          event: ev
        },
        collisions
      );
    }
  }

  return {
    byMatchId,
    byEventKey,
    matchCollisions,
    collisions,
    invalidKeyEntries,
    sealedCount: reviews.length
  };
}

/**
 * Indexe `catalogues/b.json` par `match_id` et par quintuplet canonique sans écrasement silencieux.
 */
export function indexCatalogueB(catalogueBDoc) {
  const byMatchId = new Map();
  const byEventKey = new Map();
  const collisions = [];
  const invalidKeyEntries = [];
  const fiByMatchId = isPlainObject(catalogueBDoc?.football_intelligence_by_match_id)
    ? catalogueBDoc.football_intelligence_by_match_id
    : {};

  const entries = Array.isArray(catalogueBDoc?.entries) ? catalogueBDoc.entries : [];
  for (const entry of entries) {
    const ev = entry?.event;
    const keyRes = buildCanonicalEventKey({
      matchId: ev?.match_id,
      market: ev?.market,
      side: ev?.side,
      direction: ev?.direction,
      line: ev?.line
    });
    if (!keyRes.ok) {
      invalidKeyEntries.push({
        source: 'catalogue_b',
        event_id: entry?.event_id ?? null,
        reason: keyRes.reason
      });
      continue;
    }
    const matchId = ev.match_id.trim();
    if (!byMatchId.has(matchId)) byMatchId.set(matchId, []);
    byMatchId.get(matchId).push(entry);

    const origin = classifyEventOrigin(ev?.probabilistic_stage, ev?.parameter_provenance);
    insertIntoCollisionSafeMap(
      byEventKey,
      keyRes.key,
      { eventKey: keyRes.key, origin, entry },
      collisions
    );
  }

  return {
    byMatchId,
    byEventKey,
    fiByMatchId,
    collisions,
    invalidKeyEntries,
    entryCount: entries.length
  };
}

/**
 * Indexe `catalogues/c.json` par `match_id` et par quintuplet canonique sans écrasement silencieux.
 */
export function indexCatalogueC(catalogueCDoc) {
  const byMatchId = new Map();
  const byEventKey = new Map();
  const collisions = [];
  const invalidKeyEntries = [];

  const entries = Array.isArray(catalogueCDoc?.entries) ? catalogueCDoc.entries : [];
  for (const entry of entries) {
    const ev = entry?.event;
    const keyRes = buildCanonicalEventKey({
      matchId: ev?.match_id,
      market: ev?.market,
      side: ev?.side,
      direction: ev?.direction,
      line: ev?.line
    });
    if (!keyRes.ok) {
      invalidKeyEntries.push({
        source: 'catalogue_c',
        event_id: entry?.event_id ?? null,
        reason: keyRes.reason
      });
      continue;
    }
    const matchId = ev.match_id.trim();
    if (!byMatchId.has(matchId)) byMatchId.set(matchId, []);
    byMatchId.get(matchId).push(entry);

    const origin = classifyEventOrigin(ev?.probabilistic_stage, ev?.parameter_provenance);
    insertIntoCollisionSafeMap(
      byEventKey,
      keyRes.key,
      { eventKey: keyRes.key, origin, entry },
      collisions
    );
  }

  return {
    byMatchId,
    byEventKey,
    collisions,
    invalidKeyEntries,
    entryCount: entries.length
  };
}

/**
 * Indexe `discoveries.json` (selected, qualified, refused_references) par quintuplet canonique.
 */
export function indexDiscoveries(discoveriesDoc) {
  const byEventKey = new Map();
  const byBetId = new Map();
  const byMatchId = new Map();
  const collisions = [];
  const betIdCollisions = [];
  const invalidKeyEntries = [];

  const pushMatch = (matchId, rec) => {
    if (!byMatchId.has(matchId)) byMatchId.set(matchId, []);
    byMatchId.get(matchId).push(rec);
  };

  for (const bucketName of ['selected', 'qualified']) {
    const list = Array.isArray(discoveriesDoc?.[bucketName]) ? discoveriesDoc[bucketName] : [];
    for (const entry of list) {
      const ev = entry?.event;
      const keyRes = buildCanonicalEventKey({
        matchId: ev?.match_id,
        market: ev?.market,
        side: ev?.side,
        direction: ev?.direction,
        line: ev?.line
      });
      if (!keyRes.ok) {
        invalidKeyEntries.push({ source: `discoveries.${bucketName}`, reason: keyRes.reason });
        continue;
      }
      const wrapped = {
        bucket: bucketName,
        decision: entry?.discovery_admission?.decision || bucketName.toUpperCase(),
        eventKey: keyRes.key,
        origin: classifyEventOrigin(ev?.probabilistic_stage, ev?.parameter_provenance),
        entry
      };
      insertIntoCollisionSafeMap(byEventKey, keyRes.key, wrapped, collisions);
      pushMatch(ev.match_id.trim(), wrapped);
      if (isNonEmptyString(entry?.bet_id)) {
        insertIntoCollisionSafeMap(byBetId, entry.bet_id.trim(), wrapped, betIdCollisions);
      }
    }
  }

  const refused = Array.isArray(discoveriesDoc?.refused_references) ? discoveriesDoc.refused_references : [];
  for (const ref of refused) {
    const keyRes = buildCanonicalEventKey({
      matchId: ref?.match_id,
      market: ref?.market,
      side: ref?.side,
      direction: ref?.direction,
      line: ref?.line
    });
    if (!keyRes.ok) {
      invalidKeyEntries.push({ source: 'discoveries.refused_references', reason: keyRes.reason });
      continue;
    }
    const wrapped = {
      bucket: 'refused',
      decision: 'REFUSED',
      eventKey: keyRes.key,
      origin: 'UNKNOWN',
      entry: ref
    };
    insertIntoCollisionSafeMap(byEventKey, keyRes.key, wrapped, collisions);
    pushMatch(ref.match_id.trim(), wrapped);
  }

  return { byEventKey, byBetId, byMatchId, collisions, betIdCollisions, invalidKeyEntries };
}

/**
 * Résout le contexte expert complet d'une prédiction de l'Explorateur en gardant
 * strictement séparés le registre déterministe et le registre expert.
 */
export function resolvePredictionExpertContext(
  predictionItem,
  {
    matchOverlay = null,
    coverageMatch = null,
    sealedReviewsIndex = null,
    catalogueBIndex = null,
    discoveriesIndex = null,
    catalogueCIndex = null
  } = {}
) {
  if (!isPlainObject(predictionItem)) return null;

  const matchId = predictionItem._matchId || predictionItem.match_id || null;
  const market = predictionItem.market || null;
  const side = predictionItem.entity_or_side || predictionItem.side || null;
  const direction = predictionItem.direction || null;
  const line = predictionItem.line;

  const keyRes = buildCanonicalEventKey({ matchId, market, side, direction, line });
  const predictionOrigin = classifyEventOrigin(
    predictionItem.probabilistic_stage,
    predictionItem.parameter_provenance
  );

  // Registre déterministe (strictement séparé de l'expert)
  const deterministic = {
    qualitativeTier:
      predictionItem.support_profile?.qualitative_tier ??
      predictionItem.epistemic_breakdown?.qualitative_tier ??
      predictionItem.qualitative_tier ??
      null,
    alignmentCategory: predictionItem.post_inference_confrontation?.alignment_category ?? null,
    probability: predictionItem.probability ?? null,
    probabilisticStage: predictionItem.probabilistic_stage ?? null,
    origin: predictionOrigin,
    inValidatedPool: predictionItem.post_inference_confrontation?.in_validated_pool_observed ?? null,
    inChoixFinaux: predictionItem.post_inference_confrontation?.in_choix_finaux_observed ?? null
  };

  // Couverture campagne (depuis overlay ligue ou coverage.json)
  const coverageStatus = matchOverlay?.coverage_status || coverageMatch?.status || null;
  const coverage = {
    status: coverageStatus,
    inCampaignScope:
      matchOverlay?.in_campaign_scope ?? coverageMatch?.in_campaign_scope ?? null,
    waveId: matchOverlay?.wave_id ?? coverageMatch?.wave_id ?? null,
    generationId: matchOverlay?.generation_id ?? coverageMatch?.generation_id ?? null,
    requestId: matchOverlay?.request_id ?? coverageMatch?.request_id ?? null,
    responseSha256: matchOverlay?.response_sha256 ?? coverageMatch?.response_sha256 ?? null,
    awaitingComposition: coverageStatus === 'SEALED_NOT_COMPOSED',
    bcTicketIds: Array.isArray(matchOverlay?.bc_ticket_ids) ? matchOverlay.bc_ticket_ids : []
  };

  const resolveBucket = (indexObj, lookupKey) => {
    if (!indexObj) return { status: 'UNLOADED', primary: null, entries: [] };
    if (!lookupKey) return { status: 'INVALID_KEY', primary: null, entries: [] };
    const bucket = indexObj.byEventKey.get(lookupKey);
    if (!bucket) return { status: 'NOT_FOUND', primary: null, entries: [] };
    if (bucket.status === 'AMBIGUOUS_COLLISION') {
      return { status: 'AMBIGUOUS_COLLISION', primary: null, entries: bucket.entries };
    }
    return { status: 'MATCHED', primary: bucket.primary, entries: bucket.entries };
  };

  const reviewLookup = resolveBucket(sealedReviewsIndex, keyRes.ok ? keyRes.key : null);
  const bLookup = resolveBucket(catalogueBIndex, keyRes.ok ? keyRes.key : null);
  const discLookup = resolveBucket(discoveriesIndex, keyRes.ok ? keyRes.key : null);
  const cLookup = resolveBucket(catalogueCIndex, keyRes.ok ? keyRes.key : null);

  let expertStatus = reviewLookup.status;
  if (expertStatus === 'NOT_FOUND' && sealedReviewsIndex && matchId) {
    const matchRevBucket = sealedReviewsIndex.byMatchId.get(matchId);
    if (matchRevBucket?.status === 'AMBIGUOUS_COLLISION') {
      expertStatus = 'AMBIGUOUS_MATCH_REVIEW';
    } else if (matchRevBucket?.primary) {
      expertStatus = 'NOT_REVIEWED_IN_SEALED_MATCH';
    } else {
      expertStatus = 'MATCH_NOT_SEALED';
    }
  }

  return {
    eventKey: keyRes,
    deterministic,
    coverage,
    expert: {
      status: expertStatus,
      origin: reviewLookup.primary?.origin ?? null,
      reviewMeta: reviewLookup.primary?.reviewMeta ?? null,
      judgment: reviewLookup.primary?.judgment ?? null,
      event: reviewLookup.primary?.event ?? null,
      collisionEntries: reviewLookup.status === 'AMBIGUOUS_COLLISION' ? reviewLookup.entries : []
    },
    hubConfrontation: {
      status: bLookup.status,
      origin: bLookup.primary?.origin ?? null,
      entry: bLookup.primary?.entry ?? null,
      collisionEntries: bLookup.status === 'AMBIGUOUS_COLLISION' ? bLookup.entries : []
    },
    discovery: {
      status: discLookup.status,
      entry: discLookup.primary?.entry ?? null,
      decision: discLookup.primary?.decision ?? null,
      bucket: discLookup.primary?.bucket ?? null,
      collisionEntries: discLookup.status === 'AMBIGUOUS_COLLISION' ? discLookup.entries : []
    },
    catalogueC: {
      status: cLookup.status,
      origin: cLookup.primary?.origin ?? null,
      entry: cLookup.primary?.entry ?? null,
      collisionEntries: cLookup.status === 'AMBIGUOUS_COLLISION' ? cLookup.entries : []
    }
  };
}

/**
 * Construit un overlay expert pour les lignes Match Total d'un match donné
 * (natif ET `*_POISSON_DERIVED`), en distinguant strictement l'origine et les collisions.
 */
export function resolveMatchTotalExpertOverlay(
  matchId,
  { mtoDoc = null, sealedReviewsIndex = null } = {}
) {
  const byFamilyLineDir = new Map();
  const collisions = [];

  if (!isNonEmptyString(matchId)) {
    return { available: false, source: null, awaitingComposition: false, byFamilyLineDir, collisions };
  }
  const cleanMatchId = matchId.trim();

  // 1. Source prioritaire pour les matchs COMPOSED : catalogues/match_total_overview.json
  const mtoMatch = mtoDoc?.match_total_overview_by_match?.[cleanMatchId] || null;
  if (mtoMatch && Array.isArray(mtoMatch.families)) {
    for (const fam of mtoMatch.families) {
      const familyName = fam?.family;
      if (!isNonEmptyString(familyName)) continue;
      for (const ev of Array.isArray(fam.events) ? fam.events : []) {
        const parsedLine = parseStrictCanonicalLine(ev?.line);
        if (!parsedLine.valid || !isNonEmptyString(ev?.direction)) continue;
        const key = `${familyName.trim()}::${ev.direction.trim()}::${parsedLine.normalized}`;
        const origin = ev.native === true ? 'NATIVE' : 'POISSON_DERIVED';
        insertIntoCollisionSafeMap(
          byFamilyLineDir,
          key,
          {
            family: familyName.trim(),
            direction: ev.direction.trim(),
            line: parsedLine.numericValue,
            origin,
            native: ev.native === true,
            anchorRole: ev.anchor_role ?? null,
            expertStatus: ev.expert_status ?? null,
            expertJudgment: ev.expert_judgment ?? null,
            expertPreferences: Array.isArray(ev.expert_preferences) ? ev.expert_preferences : [],
            nativeAdmission: ev.native_admission ?? null,
            discoveryAdmission: ev.discovery_admission ?? null,
            nativeConfrontation: ev.native_confrontation ?? null,
            currentlyEligible: ev.currently_eligible ?? null,
            betId: ev.bet_id ?? null
          },
          collisions
        );
      }
    }
    return {
      available: true,
      source: 'MATCH_TOTAL_OVERVIEW',
      awaitingComposition: false,
      generationId: mtoMatch.generation_id ?? null,
      waveId: mtoMatch.wave_id ?? null,
      cutoffUtc: mtoMatch.cutoff_utc ?? null,
      byFamilyLineDir,
      collisions
    };
  }

  // 2. Repli lecture seule pour matchs SEALED_NOT_COMPOSED : catalogues/sealed_reviews.json
  const revBucket = sealedReviewsIndex?.byMatchId?.get(cleanMatchId);
  if (revBucket?.status === 'UNIQUE' && revBucket.primary) {
    const rev = revBucket.primary;
    const marketToFamily = {
      TOTAL_SHOTS: 'SHOTS',
      TOTAL_SOT: 'SOT',
      TOTAL_CORNERS: 'CORNERS',
      TOTAL_THROWS: 'THROWS'
    };
    for (const j of Array.isArray(rev.judgments) ? rev.judgments : []) {
      const ev = j?.event;
      const familyName = marketToFamily[ev?.market];
      if (!familyName || ev?.side !== 'MATCH') continue;
      const parsedLine = parseStrictCanonicalLine(ev?.line);
      if (!parsedLine.valid || !isNonEmptyString(ev?.direction)) continue;
      const key = `${familyName}::${ev.direction.trim()}::${parsedLine.normalized}`;
      const origin = classifyEventOrigin(ev?.probabilistic_stage, ev?.parameter_provenance);
      insertIntoCollisionSafeMap(
        byFamilyLineDir,
        key,
        {
          family: familyName,
          direction: ev.direction.trim(),
          line: parsedLine.numericValue,
          origin,
          native: origin === 'NATIVE',
          anchorRole: origin === 'NATIVE' ? 'NATIVE' : 'PROJECTION',
          expertStatus: 'REVIEWED',
          expertJudgment: j,
          expertPreferences: [],
          nativeAdmission: null,
          discoveryAdmission: null,
          nativeConfrontation: null,
          currentlyEligible: null,
          betId: null
        },
        collisions
      );
    }
    return {
      available: byFamilyLineDir.size > 0,
      source: 'SEALED_REVIEW_ONLY',
      awaitingComposition: rev.awaiting_composition === true,
      generationId: rev.composed_in_generation_id ?? null,
      waveId: null,
      cutoffUtc: null,
      byFamilyLineDir,
      collisions
    };
  }

  return { available: false, source: null, awaitingComposition: false, byFamilyLineDir, collisions };
}

/**
 * Construit le modèle d'affichage Baseline A en préservant strictement les 4 indicateurs distincts.
 */
export function buildBaselineAViewModel(ticketsDoc) {
  const base = ticketsDoc?.baseline_a || null;
  if (!isPlainObject(base)) {
    return {
      available: false,
      operationalVerifiedTicketCount: null,
      archiveSha256Consistent: null,
      consistentAcrossGenerations: null,
      catalogueVerifiedGenerationCount: null,
      totalGenerations: 0,
      byGeneration: []
    };
  }
  const byGen = Array.isArray(base.by_generation) ? base.by_generation : [];
  return {
    available: true,
    operationalVerifiedTicketCount: base.operational_verified_ticket_count ?? null,
    archiveSha256Consistent:
      typeof base.archive_sha256_consistent === 'boolean' ? base.archive_sha256_consistent : null,
    consistentAcrossGenerations:
      typeof base.consistent_across_generations === 'boolean' ? base.consistent_across_generations : null,
    catalogueVerifiedGenerationCount: Number.isInteger(base.catalogue_verified_generation_count)
      ? base.catalogue_verified_generation_count
      : null,
    totalGenerations: byGen.length,
    byGeneration: byGen.map((g) => ({
      generationId: g.generation_id ?? null,
      waveId: g.wave_id ?? null,
      cutoffUtc: g.cutoff_utc ?? null,
      aSha256: g.a_sha256 ?? null,
      status: g.status ?? null,
      catalogueIdsVerified:
        typeof g.catalogue_ids_verified === 'boolean' ? g.catalogue_ids_verified : null,
      archives: isPlainObject(g.archives) ? g.archives : {}
    }))
  };
}

/**
 * Construit le modèle lecture seule d'un ticket B/C dédupliqué (temporalités consolidée + par membership).
 */
export function buildBcTicketViewModel(bcEntry, portfolioMembershipsByTicketId = null) {
  if (!isPlainObject(bcEntry)) return null;
  const ticket = isPlainObject(bcEntry.ticket) ? bcEntry.ticket : {};
  const lanes = Array.isArray(bcEntry.lanes) ? bcEntry.lanes : [];
  const portfolioLanes =
    portfolioMembershipsByTicketId && Array.isArray(portfolioMembershipsByTicketId[bcEntry.ticket_id])
      ? portfolioMembershipsByTicketId[bcEntry.ticket_id]
      : null;
  const memberships = Array.isArray(bcEntry.memberships) ? bcEntry.memberships : [];

  const product = ticket.product ?? ticket.product_code ?? null;
  const profile = ticket.profile ?? null;
  const strategyCode = ticket.strategy_code ?? null;
  const scopeType = ticket.scope_type ?? null;
  const scopeValue = ticket.scope_value ?? null;
  const scope = ticket.scope ?? (scopeType && scopeValue ? `${scopeType}:${scopeValue}` : scopeType ?? null);

  return {
    ticketId: bcEntry.ticket_id,
    authority: 'LOCAL_PROPOSALS_ONLY',
    decisionAuthority: 'NONE',
    automaticallyExecutable: false,
    product,
    productCode: ticket.product_code ?? null,
    profile,
    strategyCode,
    scope,
    scopeType,
    scopeValue,
    status: ticket.status ?? null,
    attemptId: ticket.attempt_id ?? null,
    createdAtUtc: ticket.created_at_utc ?? null,
    legs: Array.isArray(ticket.legs) ? ticket.legs : [],
    metrics: isPlainObject(ticket.metrics) ? ticket.metrics : {},
    lanes,
    portfolioLanes,
    sharedWithBaselineA: Boolean(portfolioLanes && portfolioLanes.includes('a')),
    sourceGenerations: Array.isArray(bcEntry.source_generations) ? bcEntry.source_generations : [],
    sourceWaves: Array.isArray(bcEntry.source_waves) ? bcEntry.source_waves : [],
    evidenceBetIds: Array.isArray(bcEntry.evidence_bet_ids) ? bcEntry.evidence_bet_ids : [],
    admissionProofs: Array.isArray(bcEntry.admission_proofs) ? bcEntry.admission_proofs : [],
    temporality: {
      eligibleAtGenerationCutoff:
        typeof bcEntry.eligible_at_generation_cutoff === 'boolean'
          ? bcEntry.eligible_at_generation_cutoff
          : null,
      generationCutoffUtcs: Array.isArray(bcEntry.generation_cutoff_utcs)
        ? bcEntry.generation_cutoff_utcs
        : [],
      eligibleAtConsultation:
        typeof bcEntry.eligible_at_consultation === 'boolean'
          ? bcEntry.eligible_at_consultation
          : null,
      consultationUtc: bcEntry.consultation_utc ?? null,
      consultationEligibilityReason: bcEntry.consultation_eligibility_reason ?? null,
      perMembership: memberships.map((m) => ({
        generationId: m.generation_id ?? null,
        waveId: m.wave_id ?? null,
        lane: m.lane ?? null,
        cutoffUtc: m.cutoff_utc ?? null,
        createdAtUtc: m.created_at_utc ?? null,
        eligibleAtGenerationCutoff:
          typeof m.eligible_at_generation_cutoff === 'boolean'
            ? m.eligible_at_generation_cutoff
            : null
      }))
    }
  };
}

/**
 * Construit le modèle lecture seule d'un ticket historique (strictement non exécutable).
 */
export function buildHistoricalSingleViewModel(histEntry) {
  if (!isPlainObject(histEntry)) return null;
  const ticket = isPlainObject(histEntry.ticket) ? histEntry.ticket : {};
  const memberships = Array.isArray(histEntry.memberships) ? histEntry.memberships : [];
  const hasCurrentlyExecutable = Object.prototype.hasOwnProperty.call(histEntry, 'currently_executable');
  const product = ticket.product ?? ticket.product_code ?? null;
  const strategyCode = ticket.strategy_code ?? null;
  const scopeType = ticket.scope_type ?? null;
  const scopeValue = ticket.scope_value ?? null;
  const scope = ticket.scope ?? (scopeType && scopeValue ? `${scopeType}:${scopeValue}` : scopeType ?? null);

  return {
    ticketId: histEntry.ticket_id,
    status: histEntry.status ?? 'HISTORICAL_SINGLE',
    currentlyExecutable: hasCurrentlyExecutable ? histEntry.currently_executable : undefined,
    automaticallyExecutable: false,
    decisionAuthority: 'NONE',
    product,
    productCode: ticket.product_code ?? null,
    profile: ticket.profile ?? null,
    strategyCode,
    scope,
    scopeType,
    scopeValue,
    legs: Array.isArray(ticket.legs) ? ticket.legs : [],
    metrics: isPlainObject(ticket.metrics) ? ticket.metrics : {},
    lanes: Array.isArray(histEntry.lanes) ? histEntry.lanes : [],
    sourceGenerations: Array.isArray(histEntry.source_generations) ? histEntry.source_generations : [],
    memberships: memberships.map((m) => ({
      generationId: m.generation_id ?? null,
      waveId: m.wave_id ?? null,
      lane: m.lane ?? null,
      cutoffUtc: m.cutoff_utc ?? null,
      createdAtUtc: m.created_at_utc ?? null
    }))
  };
}

/**
 * Construit le modèle consultatif de `portfolio.json` sans aucune agrégation inter-générations.
 */
export function buildPortfolioViewModel(portfolioDoc) {
  if (!isPlainObject(portfolioDoc)) {
    return {
      available: false,
      decisionAuthority: 'NONE',
      crossWave: null,
      generations: []
    };
  }
  const cw = isPlainObject(portfolioDoc.cross_wave_portfolio) ? portfolioDoc.cross_wave_portfolio : {};
  const perGen = Array.isArray(portfolioDoc.per_generation_assessments)
    ? portfolioDoc.per_generation_assessments
    : [];

  return {
    available: true,
    decisionAuthority: portfolioDoc.decision_authority ?? 'NONE',
    crossWave: {
      status: cw.status ?? 'NOT_CHAINED',
      reason: cw.reason ?? null,
      previousGenerationsLinked:
        typeof cw.previous_generations_linked === 'boolean' ? cw.previous_generations_linked : null,
      composedGenerationCount: Number.isInteger(cw.composed_generation_count)
        ? cw.composed_generation_count
        : perGen.length
    },
    generations: perGen.map((g) => {
      const assess = isPlainObject(g.assessment) ? g.assessment : {};
      const metrics = isPlainObject(assess.metrics) ? assess.metrics : {};
      const familyShares = isPlainObject(metrics.family_leg_shares) ? metrics.family_leg_shares : {};
      const familyCounts = isPlainObject(metrics.family_leg_counts) ? metrics.family_leg_counts : {};
      const leagueShares = isPlainObject(metrics.league_leg_shares) ? metrics.league_leg_shares : {};
      const leagueCounts = isPlainObject(metrics.league_leg_counts) ? metrics.league_leg_counts : {};
      const matchReuse = isPlainObject(metrics.match_id_reuse_counts) ? metrics.match_id_reuse_counts : {};
      const betReuse = isPlainObject(metrics.bet_id_reuse_counts) ? metrics.bet_id_reuse_counts : {};
      const bcMembershipsObj = isPlainObject(g.bc_ticket_memberships) ? g.bc_ticket_memberships : {};

      return {
        generationId: g.generation_id ?? null,
        waveId: g.wave_id ?? null,
        cutoffUtc: g.cutoff_utc ?? null,
        previousGenerations: Array.isArray(g.previous_generations) ? g.previous_generations : [],
        sourcePortfolioSha256: g.source_portfolio_sha256 ?? null,
        decisionAuthority: g.decision_authority ?? 'NONE',
        policyVerdict: assess.policy_verdict ?? null,
        reason: assess.reason ?? null,
        isValidIntegrity:
          typeof assess.is_valid_integrity === 'boolean' ? assess.is_valid_integrity : null,
        ticketIdsCount: Array.isArray(assess.ticket_ids) ? assess.ticket_ids.length : 0,
        totalTicketMembershipsCount: Number.isInteger(g.total_ticket_memberships_count)
          ? g.total_ticket_memberships_count
          : null,
        bcTicketMemberships: Object.entries(bcMembershipsObj).map(([ticketId, lanes]) => ({
          ticketId,
          lanes: Array.isArray(lanes) ? lanes : []
        })),
        nestedCountExposures: Array.isArray(g.nested_count_exposures) ? g.nested_count_exposures : [],
        metrics: {
          portfolioTicketCount: metrics.portfolio_ticket_count ?? null,
          portfolioLegInstanceCount: metrics.portfolio_leg_instance_count ?? null,
          uniqueBetIdCount: metrics.unique_bet_id_count ?? null,
          uniqueMatchIdCount: metrics.unique_match_id_count ?? null,
          sharedMatchPairsCount: metrics.shared_match_pairs_count ?? null,
          ticketOverlapPairsCount: metrics.ticket_overlap_pairs_count ?? null
        },
        familyDistribution: Object.keys(familyCounts)
          .map((family) => ({
            family,
            count: familyCounts[family],
            share: familyShares[family] ?? null
          }))
          .sort((a, b) => (b.count ?? 0) - (a.count ?? 0)),
        leagueDistribution: Object.keys(leagueCounts)
          .map((league) => ({
            league,
            count: leagueCounts[league],
            share: leagueShares[league] ?? null
          }))
          .sort((a, b) => (b.count ?? 0) - (a.count ?? 0)),
        topReusedMatches: Object.entries(matchReuse)
          .map(([matchId, count]) => ({ matchId, count }))
          .sort((a, b) => b.count - a.count),
        topReusedBets: Object.entries(betReuse)
          .map(([betId, count]) => ({ betId, count }))
          .sort((a, b) => b.count - a.count)
      };
    })
  };
}

/**
 * Construit un registre canonique de correspondances exactes `match_id -> identité match`
 * à partir des artefacts PI déjà chargés (run_summary, leaguePayload, tickets, index).
 *
 * Règles strictes :
 * - Aucune reconstruction approximative d'un nom de match à partir de `match_id`.
 * - Détection explicite des collisions si deux sources fournissent un `matchup` divergent.
 * - Préservation de l'origine de chaque correspondance.
 */
export function buildCanonicalMatchRegistry({
  indexPayload = null,
  summaryPayload = null,
  leaguePayload = null,
  ticketsDoc = null
} = {}) {
  const leagueNameBySlug = new Map();
  const leagueSlugByName = new Map();
  const indexLeagues = Array.isArray(indexPayload?.leagues) ? indexPayload.leagues : [];
  for (const l of indexLeagues) {
    if (isNonEmptyString(l?.slug) && isNonEmptyString(l?.league)) {
      leagueNameBySlug.set(l.slug.trim(), l.league.trim());
      leagueSlugByName.set(l.league.trim().toLowerCase(), l.slug.trim());
    }
  }

  const byMatchId = new Map();
  const collisions = [];

  const registerRecord = ({
    matchId,
    matchup = null,
    league = null,
    leagueSlug = null,
    kickoffUtc = null,
    matchDate = null,
    source = 'UNKNOWN'
  }) => {
    if (!isNonEmptyString(matchId)) return;
    const id = matchId.trim();
    const cleanMatchup = isNonEmptyString(matchup) ? matchup.trim() : null;
    const cleanSlug = isNonEmptyString(leagueSlug)
      ? leagueSlug.trim()
      : isNonEmptyString(league)
        ? leagueSlugByName.get(league.trim().toLowerCase()) ?? null
        : null;
    const cleanLeague = isNonEmptyString(league)
      ? league.trim()
      : cleanSlug
        ? leagueNameBySlug.get(cleanSlug) ?? null
        : null;
    const cleanKickoff = isNonEmptyString(kickoffUtc) ? kickoffUtc.trim() : null;
    const cleanDate = isNonEmptyString(matchDate) ? matchDate.trim() : null;

    let rec = byMatchId.get(id);
    if (!rec) {
      rec = {
        matchId: id,
        status: cleanMatchup ? 'RESOLVED' : 'UNRESOLVED',
        matchup: cleanMatchup,
        homeTeam: '',
        awayTeam: '',
        conflictingMatchups: cleanMatchup ? [cleanMatchup] : [],
        league: cleanLeague,
        leagueSlug: cleanSlug,
        kickoffUtc: cleanKickoff,
        matchDate: cleanDate,
        sources: [source]
      };
      if (cleanMatchup) {
        const parsed = parseMatchupTeams(cleanMatchup);
        rec.homeTeam = parsed.homeTeam;
        rec.awayTeam = parsed.awayTeam;
      }
      byMatchId.set(id, rec);
      return;
    }

    if (!rec.sources.includes(source)) {
      rec.sources.push(source);
    }
    if (!rec.league && cleanLeague) rec.league = cleanLeague;
    if (!rec.leagueSlug && cleanSlug) rec.leagueSlug = cleanSlug;
    if (!rec.kickoffUtc && cleanKickoff) rec.kickoffUtc = cleanKickoff;
    if (!rec.matchDate && cleanDate) rec.matchDate = cleanDate;

    if (cleanMatchup) {
      if (!rec.conflictingMatchups.includes(cleanMatchup)) {
        rec.conflictingMatchups.push(cleanMatchup);
      }
      if (rec.conflictingMatchups.length === 1) {
        rec.status = 'RESOLVED';
        rec.matchup = cleanMatchup;
        const parsed = parseMatchupTeams(cleanMatchup);
        rec.homeTeam = parsed.homeTeam;
        rec.awayTeam = parsed.awayTeam;
      } else {
        const wasCollision = rec.status === 'AMBIGUOUS_COLLISION';
        rec.status = 'AMBIGUOUS_COLLISION';
        rec.matchup = null;
        rec.homeTeam = '';
        rec.awayTeam = '';
        if (!wasCollision) {
          collisions.push({
            matchId: id,
            conflictingMatchups: rec.conflictingMatchups,
            sources: rec.sources
          });
        }
      }
    }
  };

  // 1. Ligue actuellement chargée (matchup + league + kickoff_utc + match_date)
  if (isPlainObject(leaguePayload) && Array.isArray(leaguePayload.matches)) {
    const lSlug = leaguePayload.league_slug ?? null;
    const lName = leaguePayload.league ?? null;
    for (const m of leaguePayload.matches) {
      registerRecord({
        matchId: m?.match_id,
        matchup: m?.matchup,
        league: m?.league ?? lName,
        leagueSlug: lSlug,
        kickoffUtc: m?.kickoff_utc,
        matchDate: m?.match_date,
        source: 'league_payload'
      });
    }
  }

  // 2. Synthèse du RUN (déjà chargée au démarrage — couvre les extraits consolidés)
  const summarySource = isPlainObject(summaryPayload?.source_run_summary)
    ? summaryPayload.source_run_summary
    : isPlainObject(summaryPayload)
      ? summaryPayload
      : null;
  if (summarySource) {
    const extractBuckets = [
      ['run_summary.well_supported', summarySource.well_supported_candidates],
      ['run_summary.fragile', summarySource.fragile_or_contradicted_high_nominal],
      ['run_summary.divergences', summarySource.post_inference_divergences]
    ];
    for (const [sourceName, list] of extractBuckets) {
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        registerRecord({
          matchId: item?.match_id,
          matchup: item?.matchup,
          league: item?.league,
          kickoffUtc: item?.kickoff_utc,
          matchDate: item?.match_date,
          source: sourceName
        });
      }
    }
  }

  // 3. Tickets B/C & Historiques (Match_ID, Match, League, kickoff_utc)
  if (isPlainObject(ticketsDoc)) {
    const ticketLists = [
      ['tickets.bc', ticketsDoc.bc_tickets],
      ['tickets.historical', ticketsDoc.historical_singles]
    ];
    for (const [sourceName, entries] of ticketLists) {
      if (!Array.isArray(entries)) continue;
      for (const entry of entries) {
        const legs = Array.isArray(entry?.ticket?.legs) ? entry.ticket.legs : [];
        for (const leg of legs) {
          registerRecord({
            matchId: leg?.Match_ID ?? leg?.match_id,
            matchup: leg?.Match ?? leg?.matchup,
            league: leg?.League ?? leg?.league,
            kickoffUtc: leg?.kickoff_utc,
            matchDate: leg?.Date ?? leg?.match_date,
            source: sourceName
          });
        }
      }
    }
  }

  return {
    byMatchId,
    leagueNameBySlug,
    collisions,
    resolvedCount: Array.from(byMatchId.values()).filter((r) => r.status === 'RESOLVED').length
  };
}

/**
 * Résout l'identité canonique d'un match par son `match_id` exact.
 * Ne découpe jamais `match_id` pour reconstruire un nom d'équipe.
 */
export function resolveCanonicalMatchIdentity(matchRegistry, matchId, fallbackLeagueSlug = null) {
  const cleanId = isNonEmptyString(matchId) ? matchId.trim() : '';
  const cleanSlug = isNonEmptyString(fallbackLeagueSlug) ? fallbackLeagueSlug.trim() : null;
  const fallbackLeague = cleanSlug ? matchRegistry?.leagueNameBySlug?.get(cleanSlug) ?? cleanSlug : null;

  if (!cleanId) {
    return {
      matchId: '',
      status: 'MISSING_ID',
      matchup: null,
      homeTeam: '',
      awayTeam: '',
      league: fallbackLeague,
      leagueSlug: cleanSlug,
      kickoffUtc: null,
      matchDate: null,
      conflictingMatchups: [],
      sources: []
    };
  }

  const entry = matchRegistry?.byMatchId?.get(cleanId) || null;
  if (!entry) {
    return {
      matchId: cleanId,
      status: 'UNRESOLVED',
      matchup: null,
      homeTeam: '',
      awayTeam: '',
      league: fallbackLeague,
      leagueSlug: cleanSlug,
      kickoffUtc: null,
      matchDate: null,
      conflictingMatchups: [],
      sources: []
    };
  }

  return {
    ...entry,
    league: entry.league || fallbackLeague,
    leagueSlug: entry.leagueSlug || cleanSlug
  };
}

/**
 * Trie par défaut les matchs de couverture en plaçant les matchs expertisés en premier
 * (`COMPOSED`, puis `SEALED_NOT_COMPOSED`, puis `PENDING_IN_SCOPE`, puis `OUTSIDE_SCOPE`).
 */
export function sortCoverageMatchesExpertFirst(matches, matchRegistry = null) {
  const list = Array.isArray(matches) ? matches : [];
  return [...list].sort((a, b) => {
    const prioA = COVERAGE_STATUS_SORT_PRIORITY[a?.status] ?? 99;
    const prioB = COVERAGE_STATUS_SORT_PRIORITY[b?.status] ?? 99;
    if (prioA !== prioB) return prioA - prioB;

    const revA = typeof a?.reviewed === 'number' ? a.reviewed : -1;
    const revB = typeof b?.reviewed === 'number' ? b.reviewed : -1;
    if (prioA <= 1 && revA !== revB) return revB - revA;

    const idA = resolveCanonicalMatchIdentity(matchRegistry, a?.match_id, a?.league_slug);
    const idB = resolveCanonicalMatchIdentity(matchRegistry, b?.match_id, b?.league_slug);
    const labelA = idA.matchup || a?.match_id || '';
    const labelB = idB.matchup || b?.match_id || '';
    return labelA.localeCompare(labelB, 'fr', { sensitivity: 'base' });
  });
}

/**
 * Mapping présentationnel exact d'une jambe native TicketV2 (ou format legacy).
 *
 * - Compatible avec toutes les familles de marchés (TEAM_STAT via `team_stat`, PROP_BET,
 *   H2H_PROP, TEAM_GOALS, CLASSIQUE_BUTS, CLASSIQUE_1X2, CONTRARIEN, legacy).
 * - Préserve strictement `null`, `false`, `true`, `0` et `undefined` (absent).
 * - Aucun recalcul probabiliste, aucune imputation, aucune reconstruction depuis `Match_ID`.
 */
export function normalizeTicketV2Leg(leg, matchRegistry = null) {
  if (!isPlainObject(leg)) {
    return {
      schemaKind: 'INVALID',
      matchId: null,
      matchup: null,
      matchIdentityStatus: 'MISSING_ID',
      homeTeam: '',
      awayTeam: '',
      league: null,
      betId: null,
      type: null,
      typeLabel: null,
      familyCode: null,
      familyName: null,
      hasTeamStat: false,
      marketCode: null,
      rawMarket: null,
      marketLabel: null,
      selectionSummary: null,
      side: null,
      direction: null,
      line: null,
      team: null,
      probability: undefined,
      probabilityUnit: 'UNAVAILABLE',
      referenceOdds: undefined,
      kickoffUtc: null,
      date: null,
      heure: null,
      liveEligible: undefined,
      superSignal: undefined,
      validationOnly: undefined,
      tier: null,
      streakStatus: null,
      streakReason: null,
      isIncomplete: true
    };
  }

  const hasOwn = (obj, k) => Object.prototype.hasOwnProperty.call(obj, k);

  const matchId = hasOwn(leg, 'Match_ID')
    ? leg.Match_ID
    : hasOwn(leg, 'match_id')
      ? leg.match_id
      : null;

  const directMatchName = isNonEmptyString(leg.Match)
    ? leg.Match.trim()
    : isNonEmptyString(leg.matchup)
      ? leg.matchup.trim()
      : null;

  const resolvedFromRegistry = matchId ? resolveCanonicalMatchIdentity(matchRegistry, matchId) : null;
  let matchup = directMatchName;
  let matchIdentityStatus = directMatchName ? 'NATIVE_FIELD' : 'UNRESOLVED';
  if (!matchup && resolvedFromRegistry) {
    if (resolvedFromRegistry.status === 'RESOLVED') {
      matchup = resolvedFromRegistry.matchup;
      matchIdentityStatus = 'RESOLVED';
    } else {
      matchIdentityStatus = resolvedFromRegistry.status;
    }
  }
  const parsedTeams = matchup ? parseMatchupTeams(matchup) : { homeTeam: '', awayTeam: '' };

  const league = isNonEmptyString(leg.League)
    ? leg.League.trim()
    : isNonEmptyString(leg.league)
      ? leg.league.trim()
      : resolvedFromRegistry?.league ?? null;

  const betId = hasOwn(leg, 'Bet_ID') ? leg.Bet_ID : hasOwn(leg, 'bet_id') ? leg.bet_id : null;
  const type = isNonEmptyString(leg.Type) ? leg.Type.trim() : null;
  const familyCode = isNonEmptyString(leg.family_code) ? leg.family_code.trim() : null;
  const familyName = isNonEmptyString(leg.family_name) ? leg.family_name.trim() : null;
  const rawMarket = isNonEmptyString(leg.Marche) ? leg.Marche.trim() : null;

  const ts = isPlainObject(leg.team_stat) ? leg.team_stat : null;
  const hasTeamStat = Boolean(ts);

  let schemaKind = 'UNKNOWN';
  let marketCode = null;
  let side = null;
  let direction = null;
  let line = null;
  let team = null;
  let marketLabel = null;
  let selectionSummary = null;

  if (hasTeamStat) {
    schemaKind = 'TICKET_V2_TEAM_STAT';
    marketCode = isNonEmptyString(ts.market_type) ? ts.market_type.trim() : null;
    side = isNonEmptyString(ts.team_side) ? ts.team_side.trim() : null;
    direction = isNonEmptyString(ts.direction) ? ts.direction.trim() : null;
    line = hasOwn(ts, 'line') ? ts.line : null;
    team = isNonEmptyString(ts.team) ? ts.team.trim() : null;

    marketLabel = marketCode ? formatReadableMarketLabel(marketCode) : rawMarket;
    const structuredParts = [
      side,
      direction,
      line !== null && line !== undefined ? String(line) : null
    ].filter(Boolean);
    selectionSummary = structuredParts.length > 0 ? structuredParts.join(' ') : rawMarket;
  } else if (rawMarket !== null) {
    schemaKind = 'TICKET_V2_GENERAL';
    marketCode = isNonEmptyString(leg.market) ? leg.market.trim() : null;
    side = isNonEmptyString(leg.side) ? leg.side.trim() : null;
    direction = isNonEmptyString(leg.direction) ? leg.direction.trim() : null;
    line = hasOwn(leg, 'line') ? leg.line : null;
    team = isNonEmptyString(leg.team) ? leg.team.trim() : null;

    const categoryLabel = familyName || (type ? TICKET_LEG_TYPE_LABELS[type] || type : null);
    marketLabel = categoryLabel || rawMarket;
    selectionSummary = categoryLabel && categoryLabel !== rawMarket ? rawMarket : null;
  } else if (isNonEmptyString(leg.market)) {
    schemaKind = 'LEGACY_LOWERCASE';
    marketCode = leg.market.trim();
    side = isNonEmptyString(leg.side) ? leg.side.trim() : null;
    direction = isNonEmptyString(leg.direction) ? leg.direction.trim() : null;
    line = hasOwn(leg, 'line') ? leg.line : null;
    team = isNonEmptyString(leg.team) ? leg.team.trim() : null;

    marketLabel = formatReadableMarketLabel(marketCode);
    const structuredParts = [
      side,
      direction,
      line !== null && line !== undefined ? String(line) : null
    ].filter(Boolean);
    selectionSummary = structuredParts.length > 0 ? structuredParts.join(' ') : null;
  }

  // Probabilité native : préservation stricte des unités ([0, 1]) et des états absent / null
  const probability = hasOwn(leg, 'Prob')
    ? leg.Prob
    : hasOwn(leg, 'model_probability')
      ? leg.model_probability
      : undefined;

  let probabilityUnit = 'UNAVAILABLE';
  if (typeof probability === 'number' && Number.isFinite(probability)) {
    probabilityUnit = probability >= 0 && probability <= 1 ? 'RATIO_0_1' : 'OUT_OF_UNIT_RANGE';
  } else if (probability === null) {
    probabilityUnit = 'NULL';
  } else if (probability === undefined) {
    probabilityUnit = 'ABSENT';
  }

  const referenceOdds = hasOwn(leg, 'Cote_Ref')
    ? leg.Cote_Ref
    : hasOwn(leg, 'reference_odds')
      ? leg.reference_odds
      : undefined;

  const kickoffUtc = isNonEmptyString(leg.kickoff_utc)
    ? leg.kickoff_utc.trim()
    : resolvedFromRegistry?.kickoffUtc ?? null;
  const date = hasOwn(leg, 'Date') ? leg.Date : hasOwn(leg, 'match_date') ? leg.match_date : null;
  const heure = hasOwn(leg, 'Heure') ? leg.Heure : null;

  const liveEligible = hasOwn(leg, 'live_eligible') ? leg.live_eligible : undefined;
  const superSignal = hasOwn(leg, 'Super_Signal') ? leg.Super_Signal : undefined;
  const validationOnly = ts && hasOwn(ts, 'validation_only') ? ts.validation_only : undefined;

  return {
    schemaKind,
    matchId: isNonEmptyString(matchId) ? matchId.trim() : null,
    matchup,
    matchIdentityStatus,
    homeTeam: parsedTeams.homeTeam,
    awayTeam: parsedTeams.awayTeam,
    league,
    betId: isNonEmptyString(betId) ? betId.trim() : null,
    type,
    typeLabel: type ? TICKET_LEG_TYPE_LABELS[type] || type : null,
    familyCode,
    familyName,
    hasTeamStat,
    marketCode,
    rawMarket,
    marketLabel,
    selectionSummary,
    side,
    direction,
    line,
    team,
    probability,
    probabilityUnit,
    referenceOdds,
    kickoffUtc,
    date,
    heure,
    liveEligible,
    superSignal,
    validationOnly,
    tier: hasOwn(leg, 'Tier') ? leg.Tier : null,
    streakStatus: hasOwn(leg, 'Streak_Status') ? leg.Streak_Status : null,
    streakReason: hasOwn(leg, 'Streak_Reason') ? leg.Streak_Reason : null,
    isIncomplete: !marketLabel && !selectionSummary
  };
}

/**
 * Filtres purs pour la table de couverture (`coverage.json`).
 */
export function filterCoverageMatches(
  matches,
  { status = 'ALL', leagueSlug = 'ALL', query = '', matchRegistry = null } = {}
) {
  const list = Array.isArray(matches) ? matches : [];
  const q = String(query || '').trim().toLowerCase();
  return list.filter((m) => {
    if (status === 'EXPERT_REVIEWED') {
      if (m.status !== 'COMPOSED' && m.status !== 'SEALED_NOT_COMPOSED') return false;
    } else if (status !== 'ALL' && m.status !== status) {
      return false;
    }
    if (leagueSlug !== 'ALL' && m.league_slug !== leagueSlug) return false;
    if (q) {
      const resolved = matchRegistry ? resolveCanonicalMatchIdentity(matchRegistry, m.match_id, m.league_slug) : null;
      const hay = [
        m.match_id,
        resolved?.matchup,
        resolved?.league,
        m.league_slug,
        m.wave_id,
        m.generation_id,
        m.request_id
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Filtres purs pour les jugements d'une revue scellée.
 */
export function filterReviewJudgments(
  judgments,
  {
    support = 'ALL',
    modelComparison = 'ALL',
    contradictionOnly = false,
    withAlternativesOnly = false,
    origin = 'ALL',
    query = ''
  } = {}
) {
  const list = Array.isArray(judgments) ? judgments : [];
  const q = String(query || '').trim().toLowerCase();
  return list.filter((j) => {
    if (support !== 'ALL' && j.support !== support) return false;
    if (modelComparison !== 'ALL' && j.model_comparison !== modelComparison) return false;
    if (contradictionOnly && j.major_contradiction_unresolved !== true) return false;
    if (
      withAlternativesOnly &&
      !(Array.isArray(j.alternatives) && j.alternatives.length > 0) &&
      !(Array.isArray(j.comparisons) && j.comparisons.length > 0)
    ) {
      return false;
    }
    if (origin !== 'ALL') {
      const evOrigin = classifyEventOrigin(j.event?.probabilistic_stage, j.event?.parameter_provenance);
      if (evOrigin !== origin) return false;
    }
    if (q) {
      const hay = [
        j.event_id,
        j.event?.market,
        j.event?.side,
        j.event?.direction,
        j.event?.line !== null && j.event?.line !== undefined ? String(j.event.line) : '',
        j.verdict,
        j.model_interpretation?.claim
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

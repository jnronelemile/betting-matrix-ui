/**
 * TITANIUM Prediction Intelligence — Projections pures Lot 2 (WEB-016)
 *
 * Projections strictement en lecture seule des capacités analytiques Post-Inférence
 * et PI-J3 déjà présentes dans `leagues/<slug>.json`.
 *
 * Invariants :
 * - Zéro recalcul métier (rangs, probabilités, lambdas, décisions Risk conservés tels quels).
 * - Liste blanche explicite des champs Lot 2 (étanchéité totale vis-à-vis des champs experts Lot 3).
 * - Préservation stricte des quatre états : true, false, null et undefined (absent).
 * - Compatibilité complète avec les sessions historiques dépourvues de blocs PI-J3.
 */

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function preserveKey(obj, key) {
  return isPlainObject(obj) && Object.prototype.hasOwnProperty.call(obj, key) ? obj[key] : undefined;
}

function safeStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === 'string' && item.trim().length > 0);
}

/**
 * Vérifie strictement qu'une cible directe d'inspection hors-filtre appartient toujours
 * au contexte actif (publication, ligue, match et données ligue chargées).
 * Empêche toute restitution transitoire ou persistante d'une prédiction obsolète.
 */
export function isDirectTargetValidForContext(
  directTarget,
  {
    activeRunId = null,
    activePublicationId = null,
    activeLeagueSlug = null,
    activeMatchId = 'ALL',
    inspectedPredictionKey = null,
    leagueLoaded = false
  } = {}
) {
  if (!directTarget || !isPlainObject(directTarget.item) || !leagueLoaded) return false;
  if (!inspectedPredictionKey || directTarget.item.prediction_key !== inspectedPredictionKey) return false;
  if ((directTarget.runId ?? null) !== (activeRunId ?? null)) return false;
  if ((directTarget.publicationId ?? null) !== (activePublicationId ?? null)) return false;
  if ((directTarget.leagueSlug ?? null) !== (activeLeagueSlug ?? null)) return false;
  if (activeMatchId && activeMatchId !== 'ALL') {
    const itemMatchId = directTarget.item._matchId || directTarget.item.match_id || null;
    if (itemMatchId !== activeMatchId) return false;
  }
  return true;
}

/**
 * Formate proprement `replay_provenance` (chaîne ou objet structuré) sans jamais produire `[object Object]`.
 */
export function formatReplayProvenance(value) {
  if (value === undefined || value === null || value === false || value === '') return null;
  if (typeof value === 'string') return value.trim() || null;
  if (isPlainObject(value)) {
    const summaryParts = [];
    for (const key of ['mode', 'status', 'source', 'reason', 'replay_id']) {
      if (value[key] !== undefined && value[key] !== null && value[key] !== '') {
        summaryParts.push(`${key}=${String(value[key])}`);
      }
    }
    if (summaryParts.length > 0) return summaryParts.join(' · ');
    try {
      return JSON.stringify(value);
    } catch {
      return 'REPLAY_OBJECT';
    }
  }
  return String(value);
}

/**
 * Résout une cible de prédiction par identité exacte `(matchId, predictionKey)`
 * dans l'ensemble des prédictions de la ligue chargée (sans jamais modifier les filtres
 * ni faire de correspondance approximative).
 */
export function resolvePredictionTargetInLeague({
  allLeagueItems = [],
  filteredItems = [],
  displayedItems = [],
  matchId = null,
  predictionKey = null
} = {}) {
  const key = typeof predictionKey === 'string' ? predictionKey.trim() : '';
  const targetMatchId = typeof matchId === 'string' ? matchId.trim() : '';

  if (!key) {
    return {
      status: 'NOT_FOUND',
      item: null,
      count: 0,
      inFiltered: false,
      inDisplayed: false,
      reason: 'Clé de prédiction absente.'
    };
  }

  const exactMatches = (Array.isArray(allLeagueItems) ? allLeagueItems : []).filter((item) => {
    if (!item || item.prediction_key !== key) return false;
    if (targetMatchId) {
      const itemMatchId = item._matchId || item.match_id || '';
      if (itemMatchId !== targetMatchId) return false;
    }
    return true;
  });

  if (exactMatches.length === 0) {
    return {
      status: 'NOT_FOUND',
      item: null,
      count: 0,
      inFiltered: false,
      inDisplayed: false,
      reason: targetMatchId
        ? `Prédiction introuvable pour (${targetMatchId}, ${key}) dans la ligue active.`
        : `Prédiction introuvable (${key}) dans la ligue active.`
    };
  }

  if (exactMatches.length > 1) {
    return {
      status: 'AMBIGUOUS',
      item: null,
      count: exactMatches.length,
      inFiltered: false,
      inDisplayed: false,
      reason: `Cible ambiguë : ${exactMatches.length} entrées partagent exactement la clé ${key}.`
    };
  }

  const resolved = exactMatches[0];
  const resolvedMatchId = resolved._matchId || resolved.match_id || '';
  const inFiltered = (Array.isArray(filteredItems) ? filteredItems : []).some(
    (it) => it?.prediction_key === key && (it._matchId || it.match_id || '') === resolvedMatchId
  );
  const inDisplayed = (Array.isArray(displayedItems) ? displayedItems : []).some(
    (it) => it?.prediction_key === key && (it._matchId || it.match_id || '') === resolvedMatchId
  );

  return {
    status: 'FOUND',
    item: resolved,
    count: 1,
    inFiltered,
    inDisplayed,
    reason: null
  };
}

/**
 * Niveau A — Total Ranking 2.0 + Classements directionnels Over/Under.
 * Ne suppose jamais 4 familles disponibles ; préserve rangs natifs, égalités et familles indisponibles.
 */
export function buildMatchTotalRankingModel(match) {
  if (!isPlainObject(match)) {
    return { available: false, globalRanking: null, directionalView: null, topFamily: null };
  }

  const rawGlobal = isPlainObject(match.match_total_overview?.global_ranking)
    ? match.match_total_overview.global_ranking
    : null;

  let globalRanking = null;
  if (rawGlobal) {
    const rawEntries = Array.isArray(rawGlobal.entries) ? rawGlobal.entries : [];
    const entries = rawEntries
      .filter((entry) => isPlainObject(entry))
      .map((entry) => {
        const rawEvent = isPlainObject(entry.event) ? entry.event : null;
        return {
          family: entry.family ?? null,
          rank: entry.rank ?? null,
          status: entry.status ?? null,
          reasons: safeStringArray(entry.reasons),
          direction: entry.direction ?? null,
          probability: typeof entry.probability === 'number' && Number.isFinite(entry.probability) ? entry.probability : null,
          probabilityUnder:
            typeof entry.probability_under === 'number' && Number.isFinite(entry.probability_under)
              ? entry.probability_under
              : null,
          event: rawEvent
            ? {
                overMinCount: rawEvent.over_min_count ?? null,
                underMaxCount: rawEvent.under_max_count ?? null,
                leagueAnchor: rawEvent.league_anchor ?? null,
                referenceConvention: rawEvent.reference_convention ?? null,
                partition: rawEvent.partition ?? null
              }
            : null
        };
      });

    globalRanking = {
      version: rawGlobal.version ?? null,
      role: rawGlobal.role || 'ANALYTICAL_PRIORITY_ONLY',
      tieBreakOrder: safeStringArray(rawGlobal.tie_break_order),
      entries
    };
  }

  const rawDir = isPlainObject(match.match_total_directional_view) ? match.match_total_directional_view : null;
  let directionalView = null;
  if (rawDir && isPlainObject(rawDir.directions)) {
    const mapDirection = (dirKey) => {
      const bucket = isPlainObject(rawDir.directions[dirKey]) ? rawDir.directions[dirKey] : {};
      const entries = (Array.isArray(bucket.entries) ? bucket.entries : [])
        .filter((entry) => isPlainObject(entry))
        .map((entry) => ({
          predictionKey: entry.prediction_key ?? null,
          family: entry.family ?? null,
          line: entry.line ?? null,
          probability: typeof entry.probability === 'number' && Number.isFinite(entry.probability) ? entry.probability : null,
          rank: entry.rank ?? null,
          tied: preserveKey(entry, 'tied')
        }));

      const unavailableFamilies = (Array.isArray(bucket.unavailable_families) ? bucket.unavailable_families : []).map((u) => {
        if (typeof u === 'string') return { family: u, reason: null };
        if (isPlainObject(u)) return { family: u.family ?? null, reason: u.reason ?? null };
        return { family: String(u), reason: null };
      });

      return { entries, unavailableFamilies };
    };

    directionalView = {
      role: rawDir.role || 'DESCRIPTIVE_PRIORITY_ONLY',
      directions: {
        OVER: mapDirection('OVER'),
        UNDER: mapDirection('UNDER')
      }
    };
  }

  const available = Boolean(globalRanking || directionalView);
  const topFamily =
    globalRanking?.entries?.find((e) => e.status === 'RANKED' && e.rank === 1) ||
    globalRanking?.entries?.[0] ||
    null;

  return {
    available,
    globalRanking,
    directionalView,
    topFamily
  };
}

/**
 * Niveau A — Football Intelligence intégrée à Prediction Intelligence.
 * Préserve `PIT_UNVERIFIED`, `decision_effect="NONE"`, `provenance.run_binding`
 * et les motifs d'absence/refus sans jamais projeter de métriques si non `AVAILABLE`.
 */
export function buildMatchFootballIntelligenceModel(match) {
  const fi = match?.match_context_and_dynamics?.optional_enrichments?.football_intelligence;
  if (!isPlainObject(fi)) {
    return { available: false, status: 'OMITTED' };
  }

  const status = fi.status || 'UNKNOWN';
  const rawProv = isPlainObject(fi.provenance) ? fi.provenance : {};
  const provenance = {
    runBinding: preserveKey(rawProv, 'run_binding'),
    coverageFile: preserveKey(rawProv, 'coverage_file'),
    coverageStatus: preserveKey(rawProv, 'coverage_status'),
    artifact: preserveKey(rawProv, 'artifact'),
    artifactBytesBound: preserveKey(rawProv, 'artifact_bytes_bound'),
    cutoffContract: preserveKey(rawProv, 'cutoff_contract')
  };

  if (status !== 'AVAILABLE') {
    return {
      available: true,
      isMetricsAvailable: false,
      status,
      reason: fi.reason ?? null,
      decisionEffect: fi.decision_effect || 'NONE',
      pitStatus: 'PIT_UNVERIFIED',
      provenance,
      teamStrength: null,
      opponentQuality: null,
      temporalAvailability: null
    };
  }

  const rawTs = isPlainObject(fi.team_strength) ? fi.team_strength : {};
  const rawOq = isPlainObject(fi.opponent_quality) ? fi.opponent_quality : {};
  const rawTa = isPlainObject(fi.temporal_availability) ? fi.temporal_availability : {};

  const pickSideStrength = (side) => {
    if (!isPlainObject(side)) return null;
    return {
      ratingPreMatch: side.rating_pre_match ?? null,
      rankInLeague: side.rank_in_league ?? null,
      matchesObservedSeason: side.matches_observed_season ?? null,
      matchesObservedTotal: side.matches_observed_total ?? side.matches_observed ?? null,
      isNewEntrant: preserveKey(side, 'is_new_entrant'),
      isReturningAfterAbsence: preserveKey(side, 'is_returning_after_absence')
    };
  };

  const pickSideOq = (side) => {
    if (!isPlainObject(side)) return null;
    return {
      oppStrengthL5Avg: side.opp_strength_l5_avg ?? null,
      contextualizedGapAvg: side.opp_strength_l5_contextualized_gap_avg ?? null,
      scheduleDifficultyVsActiveMean: side.schedule_difficulty_vs_active_mean ?? null,
      scheduleDifficultyVsNominalAnchor: side.schedule_difficulty_vs_nominal_anchor ?? null,
      nOpponentsObserved: side.n_opponents_observed ?? null,
      flags: safeStringArray(side.flags)
    };
  };

  return {
    available: true,
    isMetricsAvailable: true,
    status,
    reason: fi.reason ?? null,
    seasonKey: fi.season_key ?? null,
    activeLeagueMean: fi.active_league_mean ?? null,
    activeLeagueMeanStatus: fi.active_league_mean_status ?? null,
    decisionEffect: fi.decision_effect || 'NONE',
    pitStatus: rawTa.pit_status || 'PIT_UNVERIFIED',
    provenance,
    teamStrength: {
      home: pickSideStrength(rawTs.home),
      away: pickSideStrength(rawTs.away),
      diffHomeMinusAway: rawTs.diff_home_minus_away ?? null,
      expectedScoreHome: rawTs.expected_score_home ?? null,
      expectedScoreAway: rawTs.expected_score_away ?? null
    },
    opponentQuality: {
      home: pickSideOq(rawOq.home),
      away: pickSideOq(rawOq.away)
    },
    temporalAvailability: {
      observationScope: rawTa.observation_scope ?? null,
      kickoff: rawTa.kickoff ?? null,
      v9Prediction: rawTa.v9_prediction ?? null,
      coverageLocalObservedAt: rawTa.coverage_local_observed_at ?? null,
      artifactLocalObservedAt: rawTa.artifact_local_observed_at ?? null,
      fiCutoff: rawTa.fi_cutoff ?? null,
      v9FeatureEventCutoff: rawTa.v9_feature_event_cutoff ?? null,
      pitStatus: rawTa.pit_status || 'PIT_UNVERIFIED'
    }
  };
}

/**
 * Projection strictement allow-listée d'une proposition ou d'une analyse de ligne Lot 2.
 * Exclut intégralement tout champ expert ou découverte (Lot 3).
 */
function pickLineProposalLot2(raw) {
  if (!isPlainObject(raw)) return null;
  const nativeFlag = preserveKey(raw, 'native');
  const stage = raw.stage ?? null;
  const isDerived =
    nativeFlag === false || (typeof stage === 'string' && stage.includes('POISSON_DERIVED'));

  return {
    family: raw.family ?? null,
    line: raw.line ?? null,
    overMinCount: raw.over_min_count ?? null,
    underMaxCount: raw.under_max_count ?? null,
    pOver: typeof raw.p_over === 'number' && Number.isFinite(raw.p_over) ? raw.p_over : null,
    pUnder: typeof raw.p_under === 'number' && Number.isFinite(raw.p_under) ? raw.p_under : null,
    native: nativeFlag,
    isDerived,
    stage,
    anchorRole: raw.anchor_role ?? null,
    b1Comparator: typeof raw.b1_comparator === 'number' && Number.isFinite(raw.b1_comparator) ? raw.b1_comparator : null,
    b1LocalShrink: preserveKey(raw, 'b1_local_shrink'),
    b1Gap: typeof raw.b1_gap === 'number' && Number.isFinite(raw.b1_gap) ? raw.b1_gap : null,
    seriesState: raw.series_state ?? null,
    direction: raw.direction ?? null,
    probability: typeof raw.probability === 'number' && Number.isFinite(raw.probability) ? raw.probability : null,
    supports: safeStringArray(raw.supports),
    contradictions: safeStringArray(raw.contradictions),
    missing: safeStringArray(raw.missing),
    // Jugement déterministe PI-J3 (distinct d'un jugement expert LLM Lot 3)
    deterministicJudgment: raw.judgment ?? null,
    role: raw.role ?? null,
    preferenceBasis: safeStringArray(raw.preference_basis)
  };
}

function pickDownstreamLot2(raw) {
  if (!isPlainObject(raw)) return null;
  return {
    eventLinkStatus: preserveKey(raw, 'event_link_status'),
    inVerifiedRiskPool: preserveKey(raw, 'in_verified_risk_pool'),
    inValidatedPoolObserved: preserveKey(raw, 'in_validated_pool_observed'),
    inChoixFinauxObserved: preserveKey(raw, 'in_choix_finaux_observed'),
    inVerifiedCatalogue: preserveKey(raw, 'in_verified_catalogue'),
    catalogueLinkedToPoolAndElite: preserveKey(raw, 'catalogue_linked_to_pool_and_elite'),
    inLinkedProfileTickets: preserveKey(raw, 'in_linked_profile_tickets'),
    replayProvenance: preserveKey(raw, 'replay_provenance')
  };
}

/**
 * Niveau B — Match Total Line Policy (`matches[].match_total_line_analysis`).
 * Liste blanche stricte à tous les niveaux imbriqués : aucune donnée experte Lot 3 exposée.
 */
export function buildMatchTotalLinePolicyModel(match) {
  const mtla = match?.match_total_line_analysis;
  if (!isPlainObject(mtla) || !Array.isArray(mtla.markets) || mtla.markets.length === 0) {
    return { available: false, attemptId: null, hubProposalsAvailable: undefined, markets: [] };
  }

  const markets = mtla.markets
    .filter((m) => isPlainObject(m))
    .map((m) => {
      const dist = isPlainObject(m.distribution)
        ? {
            distribution: m.distribution.distribution ?? null,
            lambda: m.distribution.lambda ?? null,
            variance: m.distribution.variance ?? null
          }
        : null;

      const independentProposals = (Array.isArray(m.independent_proposals) ? m.independent_proposals : [])
        .map(pickLineProposalLot2)
        .filter(Boolean);

      const abstentionDetails = (Array.isArray(m.abstention_details) ? m.abstention_details : [])
        .filter((a) => isPlainObject(a))
        .map((a) => ({
          line: a.line ?? null,
          direction: a.direction ?? null,
          deterministicJudgment: a.judgment ?? null,
          contradictions: safeStringArray(a.contradictions),
          missing: safeStringArray(a.missing)
        }));

      const confrontations = (Array.isArray(m.confrontations) ? m.confrontations : [])
        .filter((c) => isPlainObject(c))
        .map((c) => {
          const hasRiskAdmission = Object.prototype.hasOwnProperty.call(c, 'risk_admission');
          let riskAdmission;
          if (!hasRiskAdmission) {
            riskAdmission = undefined;
          } else if (c.risk_admission === null) {
            riskAdmission = null;
          } else if (isPlainObject(c.risk_admission)) {
            riskAdmission = {
              verdict: preserveKey(c.risk_admission, 'verdict'),
              source: preserveKey(c.risk_admission, 'source'),
              reason: preserveKey(c.risk_admission, 'reason'),
              mode: preserveKey(c.risk_admission, 'mode')
            };
          } else if (typeof c.risk_admission === 'string') {
            riskAdmission = {
              verdict: c.risk_admission,
              source: undefined,
              reason: undefined,
              mode: undefined
            };
          } else {
            riskAdmission = null;
          }

          return {
            line: c.line ?? null,
            direction: c.direction ?? null,
            hubProbability: typeof c.hub_probability === 'number' && Number.isFinite(c.hub_probability) ? c.hub_probability : null,
            probabilityDeltaVsHub:
              typeof c.probability_delta_vs_hub === 'number' && Number.isFinite(c.probability_delta_vs_hub)
                ? c.probability_delta_vs_hub
                : null,
            deterministicJudgment: c.judgment ?? null,
            reason: c.reason ?? null,
            betId: c.bet_id ?? null,
            riskAdmission,
            inChoixFinaux: preserveKey(c, 'in_choix_finaux'),
            downstream: pickDownstreamLot2(c.downstream),
            analysis: pickLineProposalLot2(c.analysis)
          };
        });

      const independentLinesAbsentFromHub = (
        Array.isArray(m.independent_lines_absent_from_hub) ? m.independent_lines_absent_from_hub : []
      ).map((item) => {
        if (isPlainObject(item)) {
          return {
            line: item.line ?? null,
            direction: item.direction ?? null,
            role: item.role ?? null,
            stage: item.stage ?? null,
            probability: typeof item.probability === 'number' && Number.isFinite(item.probability) ? item.probability : null
          };
        }
        return { label: String(item) };
      });

      const rawAbstention = preserveKey(m, 'abstention');
      const abstentionReason =
        typeof rawAbstention === 'string' && rawAbstention.trim().length > 0 ? rawAbstention.trim() : null;
      const isAbstained = rawAbstention === true || abstentionReason !== null;

      return {
        family: m.family ?? null,
        reason: m.reason ?? null,
        reference: m.reference ?? null,
        nativeLine: m.native_line ?? null,
        nativeProbability:
          typeof m.native_probability === 'number' && Number.isFinite(m.native_probability)
            ? m.native_probability
            : null,
        lambdaValue: typeof m.lambda_value === 'number' && Number.isFinite(m.lambda_value) ? m.lambda_value : null,
        lambdaPrecision: m.lambda_precision ?? null,
        lambdaGap: typeof m.lambda_gap === 'number' && Number.isFinite(m.lambda_gap) ? m.lambda_gap : null,
        relativeLambdaGap:
          typeof m.relative_lambda_gap === 'number' && Number.isFinite(m.relative_lambda_gap)
            ? m.relative_lambda_gap
            : null,
        distribution: dist,
        projectionRefusal: m.projection_refusal ?? null,
        abstention: rawAbstention,
        isAbstained,
        abstentionReason,
        independentProposals,
        abstentionDetails,
        confrontations,
        independentLinesAbsentFromHub
      };
    });

  return {
    available: markets.length > 0,
    attemptId: mtla.attempt_id ?? null,
    hubProposalsAvailable: preserveKey(mtla, 'hub_proposals_available'),
    markets
  };
}

/**
 * Niveau C — Team Volume Context (`team_statistical_markets.predictions[].team_volume_context`).
 */
export function buildTeamVolumeContextModel(prediction) {
  const tvc = prediction?.team_volume_context;
  if (!isPlainObject(tvc)) {
    return { available: false };
  }

  const rawNmt = isPlainObject(tvc.native_match_total) ? tvc.native_match_total : null;
  const rawL5 = isPlainObject(tvc.l5_production_and_concessions) ? tvc.l5_production_and_concessions : null;

  const pickL5Bucket = (bucket) => {
    if (!isPlainObject(bucket)) return null;
    const hasSlopeRobust = Object.prototype.hasOwnProperty.call(bucket, 'slope_robust');
    const hasRecentValues = Object.prototype.hasOwnProperty.call(bucket, 'recent_values');
    return {
      wmaLeague: preserveKey(bucket, 'wma_league'),
      wma: preserveKey(bucket, 'wma'),
      avgLeague: preserveKey(bucket, 'avg_league'),
      avg: preserveKey(bucket, 'avg'),
      std: preserveKey(bucket, 'std'),
      slope: hasSlopeRobust ? bucket.slope_robust : preserveKey(bucket, 'slope'),
      matchesAnalyzed: preserveKey(bucket, 'matches_analyzed'),
      recent: hasRecentValues ? bucket.recent_values : preserveKey(bucket, 'recent')
    };
  };

  return {
    available: true,
    fixtureSide: tvc.fixture_side ?? null,
    nativeMatchTotal: rawNmt
      ? {
          predictionKey: rawNmt.prediction_key ?? null,
          line: rawNmt.line ?? null,
          pOver: typeof rawNmt.p_over === 'number' && Number.isFinite(rawNmt.p_over) ? rawNmt.p_over : null,
          stage: rawNmt.stage ?? null
        }
      : null,
    l5: rawL5
      ? {
          source: rawL5.source || 'DATASET_TEAMS_AGG_L5',
          teamFor: pickL5Bucket(rawL5.team_l5_for),
          opponentConceded: pickL5Bucket(rawL5.opponent_l5_conceded)
        }
      : null,
    mayOverlapWithModelInputs: preserveKey(tvc, 'l5_and_series_may_overlap_with_model_inputs')
  };
}

/**
 * Niveau C — Traçabilité Post-Inférence, Admissions Risk, `selection_reason`,
 * Kill Switch (`ks_admission`), droits produits et temporalité comparée.
 * Préserve strictement les 4 états : true, false, null et undefined (absent).
 */
export function buildPostInferenceTraceabilityModel(prediction) {
  if (!isPlainObject(prediction)) {
    return { available: false };
  }

  const conf = isPlainObject(prediction.post_inference_confrontation) ? prediction.post_inference_confrontation : {};
  const ops = isPlainObject(prediction.operational_eligibility) ? prediction.operational_eligibility : {};

  const rawRa = isPlainObject(conf.risk_admission) ? conf.risk_admission : null;
  const riskAdmission = rawRa
    ? {
        verdict: rawRa.verdict ?? null,
        source: rawRa.source ?? null,
        reason: rawRa.reason ?? null,
        mode: rawRa.mode ?? null,
        betId: rawRa.bet_id ?? null,
        version: rawRa.version ?? null
      }
    : null;

  const rawSr = isPlainObject(conf.selection_reason) ? conf.selection_reason : null;
  const selectionReason = rawSr
    ? {
        status: rawSr.status ?? null,
        source: rawSr.source ?? null,
        detail: rawSr.detail ?? null
      }
    : null;

  const rawKs = isPlainObject(conf.ks_admission) ? conf.ks_admission : null;
  const ksAdmission = rawKs
    ? {
        version: rawKs.version ?? null,
        mode: preserveKey(rawKs, 'mode'),
        verdict: rawKs.verdict ?? null,
        reason: rawKs.reason ?? null,
        betId: rawKs.bet_id ?? null,
        probability: typeof rawKs.probability === 'number' && Number.isFinite(rawKs.probability) ? rawKs.probability : null,
        cutoffUtc: rawKs.cutoff_utc ?? null,
        isOperational: rawKs.mode === 'OPERATIONAL',
        isConfinedValidationOnly: rawKs.mode === 'VALIDATION_ONLY'
      }
    : null;

  const traceability = {
    inVerifiedRiskPool: preserveKey(conf, 'in_verified_risk_pool'),
    inValidatedPoolObserved: preserveKey(conf, 'in_validated_pool_observed'),
    inChoixFinauxObserved: preserveKey(conf, 'in_choix_finaux_observed'),
    inVerifiedCatalogue: preserveKey(conf, 'in_verified_catalogue'),
    catalogueLinkedToPoolAndElite: preserveKey(conf, 'catalogue_linked_to_pool_and_elite'),
    inLinkedProfileTickets: preserveKey(conf, 'in_linked_profile_tickets')
  };

  const hasTraceability = Object.values(traceability).some((v) => v !== undefined);

  const rawPr = isPlainObject(ops.product_rights) ? ops.product_rights : null;
  const productRights = rawPr
    ? {
        marketRoute: preserveKey(rawPr, 'market_route'),
        allowedProductsAtAttempt: Array.isArray(rawPr.allowed_products_at_attempt)
          ? rawPr.allowed_products_at_attempt.filter((x) => typeof x === 'string')
          : preserveKey(rawPr, 'allowed_products_at_attempt')
      }
    : null;

  const rawPt = isPlainObject(ops.prediction_temporality) ? ops.prediction_temporality : null;
  const predictionTemporality = rawPt
    ? {
        liveEligible: preserveKey(rawPt, 'live_eligible'),
        reason: preserveKey(rawPt, 'reason'),
        generatedAtUtc: preserveKey(rawPt, 'generated_at_utc'),
        kickoffUtc: preserveKey(rawPt, 'kickoff_utc')
      }
    : null;

  const rawAt = isPlainObject(conf.attempt_temporality) ? conf.attempt_temporality : null;
  const attemptTemporality = rawAt
    ? {
        cutoffUtc: preserveKey(rawAt, 'cutoff_utc'),
        liveEligible: preserveKey(rawAt, 'live_eligible'),
        kickoffUtc: preserveKey(rawAt, 'kickoff_utc')
      }
    : null;

  const eventLinkStatus = preserveKey(conf, 'event_link_status');
  const attemptCutoffUtc = preserveKey(conf, 'attempt_cutoff_utc');
  const replayProvenance = preserveKey(conf, 'replay_provenance');
  const admissionMode = preserveKey(conf, 'admission_mode');
  const teamProductRights = Array.isArray(conf.team_product_rights)
    ? conf.team_product_rights.filter((x) => typeof x === 'string')
    : preserveKey(conf, 'team_product_rights');

  const available = Boolean(
    eventLinkStatus !== undefined ||
      riskAdmission ||
      selectionReason ||
      ksAdmission ||
      hasTraceability ||
      productRights ||
      predictionTemporality ||
      attemptTemporality ||
      replayProvenance !== undefined
  );

  return {
    available,
    eventLinkStatus,
    riskAdmission,
    selectionReason,
    ksAdmission,
    admissionMode,
    traceability,
    hasTraceability,
    productRights,
    teamProductRights,
    predictionTemporality,
    attemptTemporality,
    attemptCutoffUtc,
    replayProvenance,
    // Séparation explicite : une admission Risk ne vaut pas autorisation opérationnelle globale
    actionableInStandardProduction: preserveKey(ops, 'actionable_in_standard_production'),
    killSwitchActive: preserveKey(ops, 'kill_switch_active')
  };
}

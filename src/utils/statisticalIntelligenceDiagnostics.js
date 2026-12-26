/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J4)
 * Unified Model Diagnostics Pure Projection Engine (Zero Predictive Recalculation)
 *
 * Strictly consumes verified `ss_3g_shadow/2.0` (`statistical_model_diagnostic`) and Core V9 contracts:
 * - MD-1 Compression Intelligence: unit-separated Intensity Waterfall vs Z-Score Transformation track,
 *   respecting `z_shrink_policy.applied`, `fallback_to_mean_applied`, `saturation_cap_hit`, and counterfactual guards.
 * - MD-2 Total Reconciliation & Cancellation: `Team B1 H+A -> V9 B1 unrounded -> V9 B1 published -> FE-001 Published`,
 *   strictly separating numeric reconciliation deltas from structural MD-2 cancellation and SHOTS constant-lambda probability shrink.
 * - MD-3 to MD-7 Diagnostics according to real operands and limitations.
 * - Probability Comparison: discrete published lines on identical absolute half-lines (ZERO interpolation, ZERO Poisson recalculation).
 * - Native Model Diagnostics Bridge: strict 7-state Scope & Activation Matrix isolating Goals L3/L4 from Statistical Markets.
 * - Signal Gate Audit & Slice 1 -> Slice 2A Continuity.
 */

import { SS3G_FAMILIES } from './statisticalIntelligenceLoader.js';
import { extractMatchFamilyMetricPair } from './statisticalIntelligenceMetricRegistry.js';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

export const DIAGNOSTIC_PERSPECTIVES = Object.freeze([
  { id: 'overview', label: 'Overview', shortLabel: 'Vue globale' },
  { id: 'compression', label: 'Compression (MD-1 & MD-3..7)', shortLabel: 'Compression' },
  { id: 'total_h2h', label: 'Total & H2H (MD-2 / FE-001)', shortLabel: 'Total & H2H' },
  { id: 'probabilities', label: 'Probabilities', shortLabel: 'Probabilités' },
  { id: 'native_mechanisms', label: 'Native Mechanisms & Gate Audit', shortLabel: 'Mécanismes & Audit' }
]);

export const NATIVE_SCOPE_STATES = Object.freeze({
  APPLICABLE: 'APPLICABLE',
  ACTIF: 'ACTIF',
  INACTIF: 'INACTIF',
  NON_APPLICABLE: 'NON_APPLICABLE',
  NON_PRODUIT: 'NON_PRODUIT',
  INDISPONIBLE: 'INDISPONIBLE',
  STATUT_NON_DEMONTRE: 'STATUT_NON_DEMONTRE'
});

const FAMILY_UNITS = Object.freeze({
  SHOTS: 'shots/match',
  SOT: 'sot/match',
  CORNERS: 'corners/match',
  THROWS: 'throws/match'
});

const FAMILY_LABELS = Object.freeze({
  SHOTS: 'Shots',
  SOT: 'SOT',
  CORNERS: 'Corners',
  THROWS: 'Throws'
});

function buildSideMd1(ss3gMatch, family, side) {
  const famDiag = ss3gMatch?.statistical_model_diagnostic?.families?.[family]?.[side] || null;
  const fpOri = ss3gMatch?.family_primitives?.[family]?.orientations?.[side] || null;
  if (!famDiag) {
    return {
      side,
      available: false,
      unit: FAMILY_UNITS[family] || '',
      intensitySteps: [],
      zSteps: [],
      summary: null
    };
  }

  const sp = famDiag.source_production || {};
  const anc = famDiag.anchors_and_standardization || {};
  const md1 = famDiag.lambda_and_compression_md1 || {};
  const cf = md1.counterfactual_pre_compression || {};
  const policy = anc.z_shrink_policy || { applied: false, cap: null, shrink: null };
  const shrinkApplied = Boolean(policy.applied);
  const fallbackApplied = Boolean(sp.fallback_to_mean_applied);

  const rawVenueMean = isFiniteNum(sp.raw_venue_mean) ? sp.raw_venue_mean : null;
  const usedSource = isFiniteNum(sp.used_source_mean)
    ? sp.used_source_mean
    : isFiniteNum(cf.raw_source_mean_intensity)
      ? cf.raw_source_mean_intensity
      : rawVenueMean;
  const cfBaseSource = isFiniteNum(cf.raw_source_mean_intensity) ? cf.raw_source_mean_intensity : usedSource;
  const afterFloor = isFiniteNum(cf.after_sigma_floor_only_intensity) ? cf.after_sigma_floor_only_intensity : null;
  const afterClip = isFiniteNum(cf.after_clip_only_intensity) ? cf.after_clip_only_intensity : null;
  const afterShrink = isFiniteNum(cf.after_shrink_before_round_intensity) ? cf.after_shrink_before_round_intensity : null;
  const lambdaPub = isFiniteNum(md1.lambda_published_team_b1) ? md1.lambda_published_team_b1 : null;

  // Strictly unit-homogeneous intensity chain (NEVER mixes Z-scores!)
  // Explicitly distinguishes raw production (raw_venue_mean) from effectively used production (used_source_mean) on fallback.
  const intensitySteps = [];
  const rawDiffersFromUsed =
    rawVenueMean !== null && usedSource !== null && Math.abs(rawVenueMean - usedSource) > 1e-9;

  if (fallbackApplied || rawDiffersFromUsed) {
    if (rawVenueMean !== null) {
      intensitySteps.push({
        id: 'raw_source',
        label: 'Production brute (avant repli)',
        shortLabel: 'Brut',
        value: rawVenueMean,
        delta: null,
        kind: 'SOURCE',
        isCounterfactual: false,
        note: `${sp.raw_venue_matches_played ?? 0} matchs (${sp.season_venue_window_scope || 'VENUE'})`
      });
    }
    if (usedSource !== null) {
      intensitySteps.push({
        id: 'used_source_fallback',
        label: fallbackApplied ? 'Production utilisée (repli moyenne)' : 'Production utilisée',
        shortLabel: fallbackApplied ? 'Repli moy.' : 'Utilisé',
        value: usedSource,
        delta: rawVenueMean !== null ? usedSource - rawVenueMean : null,
        kind: fallbackApplied ? 'SATURATION' : 'SOURCE',
        isCounterfactual: false,
        note: fallbackApplied
          ? `Repli à la moyenne activé (fallback_to_mean_applied=true, used_source_mean=${usedSource})`
          : `used_source_mean=${usedSource}`
      });
    }
  } else if (cfBaseSource !== null) {
    intensitySteps.push({
      id: 'raw_source',
      label: 'Production brute / utilisée',
      shortLabel: 'Brut',
      value: cfBaseSource,
      delta: null,
      kind: 'SOURCE',
      isCounterfactual: false,
      note: `${sp.raw_venue_matches_played ?? '?'} matchs (${sp.season_venue_window_scope || 'VENUE'})`
    });
  }

  const baseForFloor = usedSource ?? cfBaseSource;
  if (afterFloor !== null) {
    intensitySteps.push({
      id: 'after_sigma_floor',
      label: anc.sigma_floor_binding ? 'Après sigma floor (actif)' : 'Après sigma floor (inactif)',
      shortLabel: 'σ-floor',
      value: afterFloor,
      delta: baseForFloor !== null ? afterFloor - baseForFloor : null,
      kind: 'COUNTERFACTUAL',
      isCounterfactual: true,
      active: Boolean(anc.sigma_floor_binding),
      note: `Contrefactuel diagnostique · écart-type brut=${isFiniteNum(anc.league_std_anchor_raw) ? anc.league_std_anchor_raw : 'N/D'} ${FAMILY_UNITS[family] || ''} vs floor=${isFiniteNum(anc.league_sigma_floor) ? anc.league_sigma_floor : 'N/D'} ${FAMILY_UNITS[family] || ''}`
    });
  }
  if (afterClip !== null) {
    intensitySteps.push({
      id: 'after_clip',
      label: anc.saturation_cap_hit ? `Après clip (±${policy.cap ?? 2} · saturé)` : `Après clip (±${policy.cap ?? 2})`,
      shortLabel: 'Clip',
      value: afterClip,
      delta: afterFloor !== null ? afterClip - afterFloor : null,
      kind: anc.saturation_cap_hit ? 'SATURATION' : 'COUNTERFACTUAL',
      isCounterfactual: true,
      active: Boolean(anc.saturation_cap_hit),
      note: anc.saturation_cap_hit
        ? 'Saturation cap mathématique atteinte (alerte diagnostique MD-1, NON plafond physique ni erreur prédictive).'
        : 'Aucune saturation au cap.'
    });
  }
  if (afterShrink !== null) {
    intensitySteps.push({
      id: 'after_shrink',
      label: shrinkApplied ? `Après shrink (×${policy.shrink ?? 0.75})` : 'Shrink (non appliqué)',
      shortLabel: shrinkApplied ? 'Shrink' : 'Sans shrink',
      value: afterShrink,
      delta: afterClip !== null ? afterShrink - afterClip : null,
      kind: 'COUNTERFACTUAL',
      isCounterfactual: true,
      active: shrinkApplied,
      note: shrinkApplied
        ? `Contrefactuel après shrinkage ×${policy.shrink}`
        : 'Politique z_shrink_policy.applied=false sur cette famille.'
    });
  }
  if (lambdaPub !== null) {
    const prev = afterShrink ?? afterClip ?? afterFloor ?? baseForFloor;
    intensitySteps.push({
      id: 'lambda_published',
      label: 'λ Natif Team B1 publié',
      shortLabel: 'λ B1',
      value: lambdaPub,
      delta: prev !== null ? lambdaPub - prev : null,
      kind: 'PUBLISHED',
      isCounterfactual: false,
      note: `λ natif publié (delta réconciliation=${md1.lambda_reconciliation_delta ?? 0})`
    });
  }

  // Strictly separated Z-Score Transformation track (dimensionless σ)
  const zSteps = [
    {
      id: 'z_before_clip',
      label: 'Z avant clip',
      value: isFiniteNum(anc.z_before_clip) ? anc.z_before_clip : null,
      kind: 'SOURCE'
    },
    {
      id: 'z_after_clip',
      label: anc.saturation_cap_hit ? `Z après clip (±${policy.cap ?? 2} saturé)` : `Z après clip (±${policy.cap ?? 2})`,
      value: isFiniteNum(anc.z_after_clip) ? anc.z_after_clip : null,
      kind: anc.saturation_cap_hit ? 'SATURATION' : 'COUNTERFACTUAL'
    },
    {
      id: 'z_after_shrink_and_round',
      label: shrinkApplied ? `Z shrink (×${policy.shrink ?? 0.75}) & arrondi` : 'Z arrondi (sans shrink)',
      value: isFiniteNum(anc.z_after_shrink_and_round) ? anc.z_after_shrink_and_round : null,
      kind: 'COUNTERFACTUAL'
    },
    {
      id: 'z_published_in_tactical_gold',
      label: 'Z publié Tactical Gold',
      value: isFiniteNum(anc.z_published_in_tactical_gold) ? anc.z_published_in_tactical_gold : null,
      kind: 'PUBLISHED'
    },
    {
      id: 'z_consumed_by_v9',
      label: 'Z consommé V9',
      value: isFiniteNum(anc.z_consumed_by_v9) ? anc.z_consumed_by_v9 : null,
      kind: 'PUBLISHED'
    }
  ];

  const pairCtx = extractMatchFamilyMetricPair(ss3gMatch, family, 'contextual_estimator');
  const qOwn = fpOri?.own_venue_quantiles || null;

  return {
    side,
    available: true,
    unit: FAMILY_UNITS[family] || '',
    producer: famDiag.producer || 'V9_TEAM_B1',
    operationalStatus: famDiag.operational_status || 'INTERNAL_RESEARCH_ONLY',
    intensitySteps,
    zSteps,
    summary: {
      rawVenueMean,
      usedSourceMean: usedSource,
      rawVenueMatchesPlayed: sp.raw_venue_matches_played ?? null,
      fallbackToMeanApplied: fallbackApplied,
      leagueMeanAnchor: isFiniteNum(anc.league_mean_anchor) ? anc.league_mean_anchor : null,
      leagueStdAnchorRaw: isFiniteNum(anc.league_std_anchor_raw) ? anc.league_std_anchor_raw : null,
      leagueSigmaFloor: isFiniteNum(anc.league_sigma_floor) ? anc.league_sigma_floor : null,
      effectiveStd: isFiniteNum(anc.effective_std_in_tactical_z) ? anc.effective_std_in_tactical_z : null,
      sigmaFloorBinding: Boolean(anc.sigma_floor_binding),
      saturationCapHit: Boolean(anc.saturation_cap_hit),
      zShrinkPolicy: policy,
      zReconciliationDelta: isFiniteNum(anc.z_reconciliation_delta) ? anc.z_reconciliation_delta : null,
      lambdaPublished: lambdaPub,
      lambdaReconstructed: isFiniteNum(md1.lambda_reconstructed_from_consumed_z) ? md1.lambda_reconstructed_from_consumed_z : null,
      lambdaReconciliationDelta: isFiniteNum(md1.lambda_reconciliation_delta) ? md1.lambda_reconciliation_delta : null,
      signedGapSourceMinusLambda: isFiniteNum(md1.signed_gap_source_minus_lambda) ? md1.signed_gap_source_minus_lambda : null,
      attenuationAmplitude: isFiniteNum(md1.attenuation_amplitude) ? md1.attenuation_amplitude : null,
      compressionRegime: md1.compression_regime || null,
      deviationRetentionRatio: isFiniteNum(md1.deviation_retention_ratio) ? md1.deviation_retention_ratio : null,
      deviationRetentionStatus: md1.deviation_retention_status || null,
      counterfactualAvailability: cf.availability || 'UNAVAILABLE',
      counterfactualGuard: cf.not_validated_predictions_guard || 'Intensités contrefactuelles diagnostiques — NON des prédictions validées.',
      scientificGuards: md1.scientific_guards || {},
      contextualEstimator: side === 'HOME' ? pairCtx.homeValue : pairCtx.awayValue,
      venueReference: side === 'HOME' ? pairCtx.homeRef : pairCtx.awayRef,
      q20: isFiniteNum(qOwn?.q20) ? qOwn.q20 : null,
      q50: isFiniteNum(qOwn?.q50) ? qOwn.q50 : null,
      q80: isFiniteNum(qOwn?.q80) ? qOwn.q80 : null
    }
  };
}

/**
 * 1. MD-1 — Simultaneous HOME/AWAY Compression Intelligence.
 */
export function buildMd1CompressionComparison(ss3gMatch, family = 'SHOTS') {
  const fam = SS3G_FAMILIES.includes(family) ? family : 'SHOTS';
  const home = buildSideMd1(ss3gMatch, fam, 'HOME');
  const away = buildSideMd1(ss3gMatch, fam, 'AWAY');

  const bulletRows = [home, away]
    .filter(s => s.available && s.summary)
    .map(s => ({
      id: `${fam}_${s.side}_bullet`,
      label: `${FAMILY_LABELS[fam]} · ${s.side}`,
      side: s.side,
      unit: s.unit,
      publishedValue: s.summary.lambdaPublished,
      sourceValue: s.summary.rawVenueMean,
      contextualValue: s.summary.contextualEstimator,
      leagueAnchor: s.summary.leagueMeanAnchor,
      venueRef: s.summary.venueReference,
      q20: s.summary.q20,
      q50: s.summary.q50,
      q80: s.summary.q80,
      saturationCapHit: s.summary.saturationCapHit
    }));

  const compressionDumbbellRows = [home, away]
    .filter(s => s.available && s.summary)
    .map(s => ({
      id: `${fam}_${s.side}_md1_db`,
      label: `${FAMILY_LABELS[fam]} · ${s.side}`,
      side: s.side,
      family: fam,
      unit: s.unit,
      leftValue: s.summary.rawVenueMean,
      rightValue: s.summary.lambdaPublished,
      referenceValue: s.summary.leagueMeanAnchor,
      delta:
        isFiniteNum(s.summary.rawVenueMean) && isFiniteNum(s.summary.lambdaPublished)
          ? s.summary.lambdaPublished - s.summary.rawVenueMean
          : null,
      tone: s.summary.saturationCapHit ? 'warning' : s.side === 'HOME' ? 'home' : 'away',
      badge: s.summary.saturationCapHit
        ? 'Cap ±2.0'
        : s.summary.fallbackToMeanApplied
          ? 'Repli moy.'
          : s.summary.zShrinkPolicy?.applied === false
            ? 'Sans shrink'
            : null,
      tooltip: `${fam} ${s.side} — Brut ${s.summary.rawVenueMean?.toFixed(2) ?? 'N/D'} → λ B1 ${s.summary.lambdaPublished?.toFixed(2) ?? 'N/D'} (rétention ${s.summary.deviationRetentionStatus === 'CALCULATED' && isFiniteNum(s.summary.deviationRetentionRatio) ? `${(s.summary.deviationRetentionRatio * 100).toFixed(1)}%` : s.summary.deviationRetentionStatus || 'N/D'})`
    }));

  return {
    family: fam,
    label: FAMILY_LABELS[fam],
    unit: FAMILY_UNITS[fam],
    home,
    away,
    bulletRows,
    compressionDumbbellRows
  };
}

/**
 * 2. MD-2 — Total Reconciliation, FE-001 vs V9 B1, Structural Cancellation & SHOTS Constant-Lambda Shrink.
 */
export function buildMd2Reconciliation(ss3gMatch, family = 'SHOTS') {
  const fam = SS3G_FAMILIES.includes(family) ? family : 'SHOTS';
  const df = ss3gMatch?.statistical_model_diagnostic?.families?.[fam] || null;
  const gh = df?.GLOBAL_AND_H2H || null;
  const recon = gh?.total_vs_team_b1_reconciliation || null;
  const v9Trace = gh?.v9_b1_trace || null;
  const feTrace = gh?.fe001_pilot_trace || null;
  const probCorr = gh?.probability_correction || null;
  const h2h = gh?.h2h_diagnostic || null;
  const ssrcs = gh?.ss_rcs_global_confrontation || null;
  const md2 =
    ss3gMatch?.conditional_expressions?.families?.[fam]?.match_total_expression?.asymmetric_cancellation_md2 ||
    ss3gMatch?.statistical_match_dna?.resultant_match_structure?.asymmetric_total_cancellation_md2?.[fam] ||
    null;

  const homeB1 = isFiniteNum(df?.HOME?.lambda_and_compression_md1?.lambda_published_team_b1)
    ? df.HOME.lambda_and_compression_md1.lambda_published_team_b1
    : null;
  const awayB1 = isFiniteNum(df?.AWAY?.lambda_and_compression_md1?.lambda_published_team_b1)
    ? df.AWAY.lambda_and_compression_md1.lambda_published_team_b1
    : null;

  const steps = [];
  if (homeB1 !== null) {
    steps.push({ id: 'home_b1', label: 'Team B1 HOME', shortLabel: 'B1 H', value: homeB1, delta: null, kind: 'HOME_PART' });
  }
  if (awayB1 !== null) {
    steps.push({ id: 'away_b1', label: 'Team B1 AWAY', shortLabel: 'B1 A', value: awayB1, delta: null, kind: 'AWAY_PART' });
  }
  if (isFiniteNum(recon?.team_b1_sum)) {
    steps.push({ id: 'team_b1_sum', label: 'Somme Team B1 (H+A)', shortLabel: 'Σ B1', value: recon.team_b1_sum, delta: null, kind: 'SUBTOTAL' });
  }
  if (isFiniteNum(recon?.v9_b1_total_unrounded)) {
    steps.push({
      id: 'v9_b1_unrounded',
      label: recon.b1_floor_applied ? 'V9 B1 Total brut (floor actif)' : 'V9 B1 Total brut',
      shortLabel: 'V9 brut',
      value: recon.v9_b1_total_unrounded,
      delta: isFiniteNum(recon.b1_same_stage_floor_delta) ? recon.b1_same_stage_floor_delta : 0,
      kind: recon.b1_floor_applied ? 'SATURATION' : 'COUNTERFACTUAL'
    });
  }
  if (isFiniteNum(recon?.v9_b1_total_published)) {
    steps.push({
      id: 'v9_b1_published',
      label: 'V9 B1 Total publié',
      shortLabel: 'V9 B1',
      value: recon.v9_b1_total_published,
      delta: isFiniteNum(recon.b1_rounding_delta_v9_published) ? recon.b1_rounding_delta_v9_published : 0,
      kind: 'BASELINE'
    });
  }
  if (isFiniteNum(recon?.published_total_lambda)) {
    const feDelta = isFiniteNum(recon.fe001_substitution_delta) ? recon.fe001_substitution_delta : 0;
    steps.push({
      id: 'published_total',
      label: `Total Publié (${gh?.effective_producer || 'N/D'})`,
      shortLabel: gh?.effective_producer === 'FE001_PUBLISHED' ? 'FE-001' : 'Publié',
      value: recon.published_total_lambda,
      delta: feDelta,
      kind: 'PUBLISHED'
    });
  }

  return {
    family: fam,
    label: FAMILY_LABELS[fam],
    unit: FAMILY_UNITS[fam],
    available: Boolean(gh),
    effectiveProducer: gh?.effective_producer || 'UNAVAILABLE',
    eventLine: isFiniteNum(gh?.event_line) ? gh.event_line : null,
    referenceAnchor: isFiniteNum(gh?.reference_anchor) ? gh.reference_anchor : null,
    publishedLambda: isFiniteNum(gh?.published_lambda) ? gh.published_lambda : null,
    publishedProbabilityOver: isFiniteNum(gh?.published_probability_over) ? gh.published_probability_over : null,
    reconciliationSteps: steps,
    reconciliation: recon
      ? {
          status: recon.status || 'UNKNOWN',
          teamB1Sum: isFiniteNum(recon.team_b1_sum) ? recon.team_b1_sum : null,
          v9B1Unrounded: isFiniteNum(recon.v9_b1_total_unrounded) ? recon.v9_b1_total_unrounded : null,
          v9B1Published: isFiniteNum(recon.v9_b1_total_published) ? recon.v9_b1_total_published : null,
          publishedTotal: isFiniteNum(recon.published_total_lambda) ? recon.published_total_lambda : null,
          floorApplied: Boolean(recon.b1_floor_applied),
          floorDelta: isFiniteNum(recon.b1_same_stage_floor_delta) ? recon.b1_same_stage_floor_delta : null,
          roundingDelta: isFiniteNum(recon.b1_rounding_delta_v9_published) ? recon.b1_rounding_delta_v9_published : null,
          fe001Delta: isFiniteNum(recon.fe001_substitution_delta) ? recon.fe001_substitution_delta : null,
          totalMinusTeamSum: isFiniteNum(recon.delta_published_total_minus_team_b1_sum)
            ? recon.delta_published_total_minus_team_b1_sum
            : null
        }
      : null,
    v9Trace: v9Trace || null,
    fe001Trace: feTrace
      ? {
          status: feTrace.status || 'NONE',
          reason: feTrace.reason || null,
          v9Baseline: feTrace.v9_baseline || null,
          challenger: feTrace.challenger || null,
          published: feTrace.published || null,
          throwsModels: feTrace.throws_models || null,
          throwsAdaptiveSource: feTrace.throws_adaptive_source || null
        }
      : null,
    ssrcsConfrontation: ssrcs || null,
    // Strictly distinct from numeric reconciliation deltas:
    md2Cancellation: md2
      ? {
          availability: md2.availability || 'UNAVAILABLE',
          signedDeltaHome: isFiniteNum(md2.signed_delta_home) ? md2.signed_delta_home : null,
          signedDeltaAway: isFiniteNum(md2.signed_delta_away) ? md2.signed_delta_away : null,
          absAmplitudeSum: isFiniteNum(md2.abs_amplitude_sum) ? md2.abs_amplitude_sum : null,
          netGlobalDelta: isFiniteNum(md2.net_global_delta) ? md2.net_global_delta : null,
          cancellationRate: isFiniteNum(md2.cancellation_rate) ? md2.cancellation_rate : null,
          amplitudeSubstantive: Boolean(md2.amplitude_substantive),
          amplitudeThreshold: isFiniteNum(md2.amplitude_substantive_threshold) ? md2.amplitude_substantive_threshold : null,
          isSubstantiveCancellation: Boolean(md2.is_substantive_asymmetric_cancellation)
        }
      : null,
    // SHOTS constant-lambda probability shrink (distinct from lambda substitution!):
    probabilityCorrection: probCorr
      ? {
          mechanism: probCorr.mechanism || null,
          appliesOnlyToStage: probCorr.applies_only_to_stage || null,
          shotsShrinkAppliedOnV9B1: Boolean(probCorr.shots_shrink_applied_on_v9_b1),
          effectiveOnPublishedStage: Boolean(probCorr.effective_on_published_stage),
          lambdaThresholdRatio: isFiniteNum(probCorr.lambda_threshold_ratio) ? probCorr.lambda_threshold_ratio : null,
          rawPoissonProbOver: isFiniteNum(probCorr.raw_poisson_prob_over) ? probCorr.raw_poisson_prob_over : null,
          probAfterShrink: isFiniteNum(probCorr.prob_after_shrink_unrounded) ? probCorr.prob_after_shrink_unrounded : null
        }
      : null,
    h2hDiagnostic: h2h
      ? {
          producer: h2h.producer || 'NOT_PRODUCED',
          operationalStatus: h2h.operational_status || 'NOT_PRODUCED',
          favoredSide: h2h.favored_side || null,
          homeProbabilityNative: isFiniteNum(h2h.home_probability_native) ? h2h.home_probability_native : null,
          logitZ: isFiniteNum(h2h.logit_z) ? h2h.logit_z : null,
          tiesGuard: h2h.ties_guard || 'V9 binary H2H does not model statistical ties separately.'
        }
      : {
          producer: 'NOT_PRODUCED',
          operationalStatus: 'NOT_PRODUCED',
          favoredSide: null,
          homeProbabilityNative: null,
          logitZ: null,
          tiesGuard: 'Diagnostic H2H non produit.'
        },
    marketCoverage: gh?.market_coverage_notice?.markets?.[fam.toLowerCase()] || null
  };
}

/**
 * 3. MD-3 to MD-7 Diagnostics extracted faithfully from verified SS-3G operands.
 */
export function buildMd3ToMd7Summary(ss3gMatch) {
  if (!ss3gMatch) return null;
  const sotH = ss3gMatch.family_primitives?.SOT?.orientations?.HOME?.arms || {};
  const sotA = ss3gMatch.family_primitives?.SOT?.orientations?.AWAY?.arms || {};
  const corH = ss3gMatch.family_primitives?.CORNERS?.orientations?.HOME?.arms || {};
  const corA = ss3gMatch.family_primitives?.CORNERS?.orientations?.AWAY?.arms || {};
  const thrH = ss3gMatch.family_primitives?.THROWS?.orientations?.HOME?.arms || {};
  const thrA = ss3gMatch.family_primitives?.THROWS?.orientations?.AWAY?.arms || {};
  const addMech = ss3gMatch.statistical_model_diagnostic?.native_mechanisms_inventory?.mechanisms?.additional_tactical_and_l5_mechanisms || {};
  const rawOps = addMech.raw_operands || {};
  const tScores = addMech.transformed_score || {};
  const dnaH = ss3gMatch.statistical_match_dna?.team_statistical_dna?.HOME || {};
  const dnaA = ss3gMatch.statistical_match_dna?.team_statistical_dna?.AWAY || {};
  const md7H = ss3gMatch.statistical_match_dna?.team_contextual_regime?.HOME?.statistical_acceleration_and_schedule_md7 || {};
  const md7A = ss3gMatch.statistical_match_dna?.team_contextual_regime?.AWAY?.statistical_acceleration_and_schedule_md7 || {};

  return {
    md3: {
      code: 'MD-3',
      title: 'Volume-Carried SOT (Volume vs Précision)',
      status: sotH.volume_carried_sot_md3?.status || 'EXPERIMENTAL_EXTENSION',
      guard: sotH.volume_carried_sot_md3?.scientific_guard || 'Un déficit de précision seul n’implique pas un SOT UNDER automatique.',
      home: {
        ownDirectSot: sotH.volume_carried_sot_md3?.own_direct_mean_sot ?? null,
        adverseDirectConcededSot: sotH.volume_carried_sot_md3?.adverse_direct_conceded_mean_sot ?? null,
        c0Precision: sotH.C0_precision ?? null,
        c1Precision: sotH.C1_precision ?? null,
        coupledExpectedSot: ss3gMatch.family_primitives?.SOT?.orientations?.HOME?.unified?.coupled_expected_sot ?? null,
        coupledMinusB1: sotH.volume_carried_sot_md3?.coupled_minus_native_b1_sot ?? null,
        regime: sotH.volume_carried_sot_md3?.sot_regime || null
      },
      away: {
        ownDirectSot: sotA.volume_carried_sot_md3?.own_direct_mean_sot ?? null,
        adverseDirectConcededSot: sotA.volume_carried_sot_md3?.adverse_direct_conceded_mean_sot ?? null,
        c0Precision: sotA.C0_precision ?? null,
        c1Precision: sotA.C1_precision ?? null,
        coupledExpectedSot: ss3gMatch.family_primitives?.SOT?.orientations?.AWAY?.unified?.coupled_expected_sot ?? null,
        coupledMinusB1: sotA.volume_carried_sot_md3?.coupled_minus_native_b1_sot ?? null,
        regime: sotA.volume_carried_sot_md3?.sot_regime || null
      }
    },
    md4: {
      code: 'MD-4',
      title: 'Deflection & Box Siege (Centres & Pression Surface)',
      status: 'OPERANDS_DESCRIPTIVE',
      guard: 'crossing_threat_gap figure parmi unused_in_v9_calculations ; corner_control_ratio est actif H2H uniquement.',
      operands: {
        homeCrossAccPct: rawOps.home_cross_accuracy_pct ?? null,
        awayCrossAccPct: rawOps.away_cross_accuracy_pct ?? null,
        crossingThreatGap: tScores.crossing_threat_gap ?? null,
        cornerControlRatio: tScores.corner_control_ratio ?? null,
        homeTerritorialShare: corH.territorial_share ?? null,
        awayTerritorialShare: corA.territorial_share ?? null,
        homeTouchesOppBox: corH.touches_in_opp_box ?? null,
        awayTouchesOppBox: corA.touches_in_opp_box ?? null
      }
    },
    md5: {
      code: 'MD-5',
      title: 'Box Penetration (Volume In-Box vs Out-Box L5)',
      status: dnaH.box_penetration_md5?.availability || 'UNAVAILABLE',
      guard: `Fenêtre ${dnaH.box_penetration_md5?.window_scope || 'TARGET_LEAGUE_L5_MIXED_VENUE'} · cohérence dénominateur=${String(dnaH.box_penetration_md5?.denominator_consistency_avg_in_plus_out_matches_total ?? 'N/D')}.`,
      home: dnaH.box_penetration_md5 || null,
      away: dnaA.box_penetration_md5 || null
    },
    md6: {
      code: 'MD-6',
      title: 'Lateral Disruption (Touches, Dégagements & Duels Latéraux)',
      status: 'OPERANDS_DESCRIPTIVE',
      guard: 'Opérandes défensifs/latéraux sans ancre ligue ; defensive_activity_gap et long_ball_quality_gap inutilisés dans V9.',
      operands: {
        homeClearances: rawOps.home_clearances ?? null,
        awayClearances: rawOps.away_clearances ?? null,
        homeInterceptions: rawOps.home_interceptions ?? null,
        awayInterceptions: rawOps.away_interceptions ?? null,
        homeTackles: rawOps.home_tackles ?? null,
        awayTackles: rawOps.away_tackles ?? null,
        homeLongBallsAcc: rawOps.home_long_balls_acc ?? null,
        awayLongBallsAcc: rawOps.away_long_balls_acc ?? null,
        pressureReliefGap: tScores.pressure_relief_gap ?? null,
        tackleAggressivityGap: tScores.tackle_aggressivity_gap ?? null,
        homeThrowsWalsh: thrH.own_profile?.walsh_location ?? null,
        awayThrowsWalsh: thrA.own_profile?.walsh_location ?? null,
        homeThrowsMad: thrH.own_profile?.MAD ?? null,
        awayThrowsMad: thrA.own_profile?.MAD ?? null
      }
    },
    md7: {
      code: 'MD-7',
      title: 'Multi-Horizon Acceleration & Schedule Context',
      status: md7H.schedule_context?.opp_quality_status || 'AVAILABLE',
      guard: `no_arbitrary_elo_correction_applied=${String(md7H.no_arbitrary_elo_correction_applied ?? true)} · L5 mixte (non même lieu que Saison Venue).`,
      home: {
        families: md7H.families || {},
        schedule: md7H.schedule_context || {}
      },
      away: {
        families: md7A.families || {},
        schedule: md7A.schedule_context || {}
      }
    }
  };
}

/**
 * 4. Probability Comparison on identical absolute half-lines (ZERO interpolation, ZERO Poisson recalculation).
 */
export function buildProbabilityComparison(ss3gMatch, family = 'SHOTS', sideMode = 'OVER') {
  const fam = SS3G_FAMILIES.includes(family) ? family : 'SHOTS';
  const dirKey = sideMode === 'UNDER' ? 'under' : 'over';
  const df = ss3gMatch?.statistical_model_diagnostic?.families?.[fam] || null;
  const ce = ss3gMatch?.conditional_expressions?.families?.[fam]?.team_expressions || null;

  const hLines = df?.HOME?.native_lines_published?.[dirKey] || {};
  const aLines = df?.AWAY?.native_lines_published?.[dirKey] || {};

  // Also index any conditional expression rung that is ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED on an exact half-line
  const indexAnalytical = sideObj => {
    const map = new Map();
    const att = sideObj?.lambda_attainment_and_outperformance || {};
    for (const key of [
      'lambda_attainment',
      'lambda_strict_outperformance',
      'lambda_outperformance_plus_1',
      'lambda_outperformance_plus_2',
      'lambda_outperformance_plus_3'
    ]) {
      const r = att[key];
      if (!r || !isFiniteNum(r.equivalent_half_line)) continue;
      const lineKey = String(r.equivalent_half_line);
      if (r.probability_source === 'ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED') {
        const prob = dirKey === 'over' ? r.probability_over : r.probability_under;
        if (isFiniteNum(prob) && !map.has(lineKey)) {
          map.set(lineKey, {
            prob,
            source: 'ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED',
            rule: r.rule || key
          });
        }
      }
    }
    return map;
  };

  const hDeriv = indexAnalytical(ce?.HOME);
  const aDeriv = indexAnalytical(ce?.AWAY);

  const lineSet = new Set([
    ...Object.keys(hLines),
    ...Object.keys(aLines),
    ...hDeriv.keys(),
    ...aDeriv.keys()
  ]);

  const sortedLines = [...lineSet]
    .map(k => ({ key: k, num: Number(k) }))
    .filter(x => Number.isFinite(x.num))
    .sort((a, b) => a.num - b.num);

  const points = sortedLines.map(({ key, num }) => {
    const hNative = isFiniteNum(hLines[key]) ? hLines[key] : null;
    const aNative = isFiniteNum(aLines[key]) ? aLines[key] : null;
    const hDer = hNative === null ? hDeriv.get(key) || null : null;
    const aDer = aNative === null ? aDeriv.get(key) || null : null;

    return {
      line: num,
      lineKey: key,
      homeProb: hNative !== null ? hNative : hDer ? hDer.prob : null,
      homeSource: hNative !== null ? 'NATIVE_PUBLISHED_TEAM_B1' : hDer ? hDer.source : 'UNAVAILABLE',
      awayProb: aNative !== null ? aNative : aDer ? aDer.prob : null,
      awaySource: aNative !== null ? 'NATIVE_PUBLISHED_TEAM_B1' : aDer ? aDer.source : 'UNAVAILABLE'
    };
  });

  return {
    family: fam,
    label: FAMILY_LABELS[fam],
    sideMode: sideMode === 'UNDER' ? 'UNDER' : 'OVER',
    producer: df?.HOME?.producer || 'V9_TEAM_B1',
    operationalStatus: df?.HOME?.operational_status || 'INTERNAL_RESEARCH_ONLY',
    homeLambda: isFiniteNum(df?.HOME?.lambda_and_compression_md1?.lambda_published_team_b1)
      ? df.HOME.lambda_and_compression_md1.lambda_published_team_b1
      : null,
    awayLambda: isFiniteNum(df?.AWAY?.lambda_and_compression_md1?.lambda_published_team_b1)
      ? df.AWAY.lambda_and_compression_md1.lambda_published_team_b1
      : null,
    points,
    guard:
      'Points discrets publiés sur lignes absolues identiques (aucune interpolation, aucun recalcul Poisson côté client). Une probabilité plus élevée n’implique jamais une meilleure value.'
  };
}

/**
 * 5. Native Model Diagnostics Bridge (Core V9 <-> SS-3G) with strict 7-state Scope & Activation Matrix.
 */
export function buildNativeDiagnosticsBridge(ss3gMatch, coreMatch = null) {
  const diag = ss3gMatch?.statistical_model_diagnostic || {};
  const cal = coreMatch?.Calibration_Diagnostics || null;
  const risk = coreMatch?.Risk_Management_Context || null;
  const ks = risk?.Kill_Switch_Diagnostics || null;
  const restrictions = risk?.Operational_Restrictions || null;
  const mcn = coreMatch?.Market_Coverage_Notice || null;
  const inv = diag.native_mechanisms_inventory || {};
  const mechsObj = inv.mechanisms || {};

  // Authoritative Scope & Activation Matrix isolating Goals vs Statistical Markets
  const scopeMatrix = [
    {
      id: 'goals_l3_auc_regulator',
      label: 'Régulateur Goals L3 AUC',
      source: 'Core V9 / SS-3G Isolation',
      goalsStatus: cal ? NATIVE_SCOPE_STATES.APPLICABLE : NATIVE_SCOPE_STATES.INDISPONIBLE,
      statsStatus:
        diag.goals_l3_auc_regulator_applicable === false
          ? NATIVE_SCOPE_STATES.NON_APPLICABLE
          : NATIVE_SCOPE_STATES.STATUT_NON_DEMONTRE,
      detail: diag.goals_l3_auc_isolation_note || 'goals_l3_auc_regulator_applicable=false'
    },
    {
      id: 'goals_l4_multipliers',
      label: 'Multiplicateurs Goals L4 (TRG, Press, Fortress, Conv, Traj)',
      source: 'Core V9 Calibration_Diagnostics',
      goalsStatus: cal ? NATIVE_SCOPE_STATES.ACTIF : NATIVE_SCOPE_STATES.INDISPONIBLE,
      statsStatus: NATIVE_SCOPE_STATES.NON_APPLICABLE,
      detail: cal
        ? `λ Goals H=${cal.lambda_home} / A=${cal.lambda_away} · ρ=${cal.rho_dynamic} · conf=${cal.confidence_index}`
        : 'Calibration_Diagnostics absent.'
    },
    {
      id: 'kill_switch_v9',
      label: 'Kill-Switch V9 (Match Openness)',
      source: 'Core V9 Risk_Management_Context.Kill_Switch_Diagnostics',
      goalsStatus: ks ? (ks.active ? NATIVE_SCOPE_STATES.ACTIF : NATIVE_SCOPE_STATES.INACTIF) : NATIVE_SCOPE_STATES.INDISPONIBLE,
      statsStatus: ks
        ? ks.active
          ? NATIVE_SCOPE_STATES.APPLICABLE
          : NATIVE_SCOPE_STATES.INACTIF
        : NATIVE_SCOPE_STATES.INDISPONIBLE,
      detail: ks
        ? `rule=${ks.rule_id} · openness=${ks.input_value} vs seuil=${ks.threshold} (marge ${ks.margin >= 0 ? '+' : ''}${ks.margin})`
        : 'Kill_Switch_Diagnostics absent.'
    },
    {
      id: 'operational_restrictions',
      label: 'Restrictions opérationnelles (marchés bloqués)',
      source: 'Core V9 Risk_Management_Context.Operational_Restrictions',
      goalsStatus: restrictions
        ? restrictions.profile_applied && (restrictions.blocked_markets?.length || 0) > 0
          ? NATIVE_SCOPE_STATES.ACTIF
          : NATIVE_SCOPE_STATES.INACTIF
        : NATIVE_SCOPE_STATES.INDISPONIBLE,
      statsStatus: NATIVE_SCOPE_STATES.NON_APPLICABLE,
      detail: restrictions?.blocked_markets?.length
        ? `Bloqués : ${restrictions.blocked_markets.join(', ')}`
        : 'Aucun marché bloqué.'
    },
    {
      id: 'team_b1_prop_markets',
      label: 'Team Stat Markets B1 (Shots / SOT / Corners / Throws)',
      source: 'Core V9 Team_Stat_Markets / SS-3G MD-1',
      goalsStatus: NATIVE_SCOPE_STATES.NON_APPLICABLE,
      statsStatus: diag.families ? NATIVE_SCOPE_STATES.ACTIF : NATIVE_SCOPE_STATES.INDISPONIBLE,
      detail: 'INTERNAL_RESEARCH_ONLY · shrink appliqué sur SHOTS/SOT/CORNERS, non appliqué sur THROWS.'
    },
    {
      id: 'h2h_throws_native',
      label: 'Probabilité native H2H Throws',
      source: 'SS-3G GLOBAL_AND_H2H.h2h_diagnostic',
      goalsStatus: NATIVE_SCOPE_STATES.NON_APPLICABLE,
      statsStatus: NATIVE_SCOPE_STATES.NON_PRODUIT,
      detail: 'Aucune probabilité native H2H Throws produite par V9 (operational_status=NOT_PRODUCED).'
    },
    {
      id: 'latent_unused_features',
      label: 'Features latentes (crossing_threat, long_ball_quality, defensive_activity)',
      source: 'SS-3G native_mechanisms_inventory',
      goalsStatus: NATIVE_SCOPE_STATES.INACTIF,
      statsStatus: NATIVE_SCOPE_STATES.INACTIF,
      detail: 'Présentes dans les opérandes FE mais explicitement listées dans unused_in_v9_calculations (présence ≠ activation).'
    }
  ];

  const cornersFe001Active =
    diag.families?.CORNERS?.GLOBAL_AND_H2H?.effective_producer === 'FE001_PUBLISHED';

  // Map all 14 native mechanisms with explicit activation separation (presence != activation!)
  const mechanisms = Object.entries(mechsObj).map(([id, m]) => {
    const role = m.mechanical_role_in_v9 || 'UNKNOWN';
    let statsRoleState = NATIVE_SCOPE_STATES.NON_APPLICABLE;
    if (id === 'match_openness' && role.includes('FE001')) {
      statsRoleState = cornersFe001Active ? NATIVE_SCOPE_STATES.ACTIF : NATIVE_SCOPE_STATES.INACTIF;
    } else if (role.includes('MIXED_H2H') || role.includes('O_SHOTS_ELITE')) {
      statsRoleState = NATIVE_SCOPE_STATES.ACTIF;
    } else if (role.includes('DESCRIPTIVE')) {
      statsRoleState = NATIVE_SCOPE_STATES.INACTIF;
    }
    return {
      id,
      label: id.replace(/_/g, ' '),
      mechanicalRole: role,
      statsRoleState,
      hypothesis: m.statistical_utility_hypothesis || '',
      dependencies: Array.isArray(m.dependencies) ? m.dependencies : [],
      rawOperands: m.raw_operands || {},
      transformedScore: m.transformed_score || {},
      v9EffectiveValue: m.v9_effective_value || {}
    };
  });

  return {
    goalsL3RegulatorApplicable: diag.goals_l3_auc_regulator_applicable === false ? false : null,
    isolationNote: diag.goals_l3_auc_isolation_note || '',
    epistemicGuard: inv.epistemic_guard || 'Goals L4 multipliers are NEVER native statistical multipliers.',
    scopeMatrix,
    calibrationDiagnostics: cal,
    killSwitchDiagnostics: ks,
    operationalRestrictions: restrictions,
    marketCoverageNotice: mcn,
    mechanisms
  };
}

/**
 * 6. Signal Gate Audit & Slice 1 -> Slice 2A Continuity.
 */
export function buildSignalGateAuditView(ss3gMatch) {
  const sga = ss3gMatch?.statistical_model_diagnostic?.signal_gate_audit || {};
  const famMap = sga.families || {};
  const continuity = sga.slice_1_baseline_continuity || null;
  const enriched = Array.isArray(ss3gMatch?.super_signals_enriched) ? ss3gMatch.super_signals_enriched : [];

  const gateRows = [];
  for (const fam of SS3G_FAMILIES) {
    const fBlock = famMap[fam] || {};
    for (const scope of ['HOME', 'AWAY', 'GLOBAL']) {
      const entry = fBlock[scope];
      if (!entry) continue;
      const rankVal = isFiniteNum(entry.empirical_rank)
        ? entry.empirical_rank
        : isFiniteNum(entry.coupled_empirical_rank)
          ? entry.coupled_empirical_rank
          : isFiniteNum(entry.paired_reference_rank)
            ? entry.paired_reference_rank
            : null;
      const rankKind = isFiniteNum(entry.coupled_empirical_rank)
        ? 'coupled_empirical_rank'
        : isFiniteNum(entry.paired_reference_rank)
          ? 'paired_reference_rank'
          : 'empirical_rank';
      gateRows.push({
        id: `${fam}_${scope}`,
        family: fam,
        scope,
        graduationLevel: entry.graduation_level || 'L0_ORDINARY',
        mechanismTag: entry.mechanism_tag || '—',
        rank: rankVal,
        rankKind,
        rationale: entry.rationale || entry.reason || '—',
        slice1Active: entry.slice_1_baseline_active ?? null
      });
    }
  }

  const enrichedCounts = {
    L1: 0,
    L2: 0,
    L3: 0,
    NEAR_MISS: 0,
    LEGACY_ENRICHED: 0,
    STATISTICAL_CANDIDATE: 0,
    CROSS_FAMILY_CANDIDATE: 0
  };
  for (const s of enriched) {
    if (s.graduation_level === 'L1_REMARKABLE_STRUCTURE') enrichedCounts.L1 += 1;
    if (s.graduation_level === 'L2_CANDIDATE_SUPER_SIGNAL') enrichedCounts.L2 += 1;
    if (s.graduation_level === 'L3_QUALIFIED_SUPER_SIGNAL') enrichedCounts.L3 += 1;
    if (s.identity?.activation_state === 'NEAR_MISS_WITNESS') enrichedCounts.NEAR_MISS += 1;
    if (s.identity?.signal_origin === 'LEGACY_ENRICHED') enrichedCounts.LEGACY_ENRICHED += 1;
    if (s.identity?.signal_origin === 'STATISTICAL_CANDIDATE') enrichedCounts.STATISTICAL_CANDIDATE += 1;
    if (s.identity?.signal_origin === 'CROSS_FAMILY_CANDIDATE') enrichedCounts.CROSS_FAMILY_CANDIDATE += 1;
  }

  return {
    gateRows,
    enrichedCounts,
    enrichedSignals: enriched.map(s => ({
      signalId: s.identity?.signal_id || '',
      origin: s.identity?.signal_origin || '',
      activationState: s.identity?.activation_state || '',
      graduationLevel: s.graduation_level || '',
      scope: s.orientation?.scope || '',
      mechanismTag: s.mechanism_tag || ''
    })),
    continuity: continuity
      ? {
          baselineCheckpoint: continuity.baseline_checkpoint_reference || '—',
          status: continuity.continuity_status || '—',
          retainedMd3: Array.isArray(continuity.retained_in_slice_2a_md3) ? continuity.retained_in_slice_2a_md3 : [],
          newMd3: Array.isArray(continuity.new_in_slice_2a_md3) ? continuity.new_in_slice_2a_md3 : [],
          retiredFromS1: Array.isArray(continuity.retired_from_slice_1) ? continuity.retired_from_slice_1 : [],
          notActiveL2FromS1: Array.isArray(continuity.not_active_l2_from_slice_1) ? continuity.not_active_l2_from_slice_1 : [],
          retainedL2: Array.isArray(continuity.retained_in_slice_2a_l2) ? continuity.retained_in_slice_2a_l2 : [],
          newL2: Array.isArray(continuity.new_in_slice_2a_l2) ? continuity.new_in_slice_2a_l2 : []
        }
      : null
  };
}

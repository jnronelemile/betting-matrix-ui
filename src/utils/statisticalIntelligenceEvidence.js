/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J5)
 * Evidence, Mechanisms & Comparative Intelligence Pure Projection Engine
 *
 * Strictly consumes verified `ss_3g_shadow/2.0`, Core V9 (`Calibration_Diagnostics`),
 * and `series_v9_diagnostic/1.0` contracts.
 *
 * Epistemic & Scientific Invariants:
 * - ZERO predictive recalculation, ZERO Poisson recomputation, ZERO lambda adjustment.
 * - Goals L4 multipliers are NEVER applied to SHOTS, SOT, CORNERS or THROWS lambdas.
 * - ZERO composite confidence score, ZERO arbitrary green-cell tallying.
 * - Preserves informational dependencies (SHOTS_SOT_COUPLED, shared FCR, Conversion/Wastefulness,
 *   Justice/Momentum/TRG/Trajectory) without counting dependent features as independent proofs.
 * - Strictly separates Presence / Applicability / Effective Usage / Demonstrated Numeric Contribution /
 *   Unvalidated Scientific Hypothesis.
 * - Never invents symmetric AWAY values for HOME-only mechanisms (Home Fortress).
 * - Preserves 4/5A/5B upstream rules verbatim (5B remains EXPERIMENTAL_CHALLENGER_V1_1, non-confirmatory).
 * - Preserves simultaneous OVER/UNDER Mixed Evidence without turning them into two validated directional signals.
 */

import { SS3G_FAMILIES } from './statisticalIntelligenceLoader.js';
import { buildNativeDiagnosticsBridge } from './statisticalIntelligenceDiagnostics.js';
import { DIAGNOSTIC_FAMILY_META } from './seriesV9DiagnosticLoader.js';
import { getSieSignalDisplayLabel } from './sieSignals.js';
import {
  formatContextStatusLabel,
  formatPctFromUnit,
  formatPpFromUnit,
  formatZScore,
  getEpistemicContributionMeta
} from './statisticalIntelligencePresentation.js';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

export const EVIDENCE_PERSPECTIVES = Object.freeze([
  { id: 'convergence', label: 'Evidence Convergence', shortLabel: 'Convergence' },
  { id: 'mechanisms', label: 'Native Mechanisms & Multipliers', shortLabel: 'Mécanismes & Multi.' },
  { id: 'interactions', label: 'Mechanism Interactions', shortLabel: 'Interactions' },
  { id: 'cross_family', label: 'Cross-Family Intelligence', shortLabel: 'Cross-Family' },
  { id: 'contradictions', label: 'Contradiction Intelligence', shortLabel: 'Contradictions' },
  { id: 'series_v9', label: 'Series vs V9', shortLabel: 'Series vs V9' },
  { id: 'line_depth', label: 'Line Depth — 4/5A/5B', shortLabel: 'Line Depth 4/5A/5B' },
  { id: 'signal_inspector', label: 'Super Signal Evidence Inspector', shortLabel: 'Super Signals' }
]);

export const MECHANISM_PERSPECTIVE_GROUPS = Object.freeze([
  {
    id: 'offensive_quality',
    label: 'Qualité offensive',
    mechanismIds: ['trg_quality', 'conversion_mismatch', 'wastefulness']
  },
  {
    id: 'control_pressure',
    label: 'Contrôle et pression',
    mechanismIds: ['pressing', 'territorial_control', 'passing_proficiency']
  },
  {
    id: 'resistance_structure',
    label: 'Résistance et structure',
    mechanismIds: ['defensive_shield', 'home_fortress', 'match_openness', 'set_piece_mismatch']
  },
  {
    id: 'contextual_dynamics',
    label: 'Dynamique contextuelle',
    mechanismIds: ['xpoints_trajectory', 'justice_and_momentum', 'elo_and_opponent_quality']
  },
  {
    id: 'additional_mechanisms',
    label: 'Mécanismes complémentaires',
    mechanismIds: ['additional_tactical_and_l5_mechanisms']
  }
]);

export const MULTIPLIER_STATES = Object.freeze({
  AMPLIFICATION: 'AMPLIFICATION',
  ATTENUATION: 'ATTENUATION',
  NEUTRAL_EXACT: 'NEUTRAL_EXACT',
  NEUTRALIZED: 'NEUTRALIZED',
  HOME_ONLY_NA: 'HOME_ONLY_NA',
  ABSENT: 'ABSENT'
});

export const EVIDENCE_CELL_STATES = Object.freeze({
  DESCRIPTIVE_SUPPORT: 'DESCRIPTIVE_SUPPORT',
  OPPOSITION: 'OPPOSITION',
  DOCUMENTED_CONTRADICTION: 'DOCUMENTED_CONTRADICTION',
  MIXED_CONTEXT: 'MIXED_CONTEXT',
  INFORMATIONAL_DEPENDENCY: 'INFORMATIONAL_DEPENDENCY',
  NON_COMPARABLE: 'NON_COMPARABLE',
  INSUFFICIENT_DATA: 'INSUFFICIENT_DATA'
});

export const EVIDENCE_OBSERVATION_COLUMNS = Object.freeze([
  { id: 'own_production', label: 'Prod. propre', fullLabel: 'Production propre vs référence' },
  { id: 'opponent_concessions', label: 'Conc. adv.', fullLabel: 'Concessions adverses miroir vs référence' },
  { id: 'recent_dynamics', label: 'Forme L5', fullLabel: 'Dynamique récente L5 WMA (MD-7)' },
  { id: 'historical_distribution', label: 'Quantiles', fullLabel: 'Distributions historiques q20 / q50 / q80' },
  { id: 'contextual_estimator', label: 'Contextuel', fullLabel: 'Estimateur contextualisé SS-RCS' },
  { id: 'native_b1_lambda', label: 'λ Natif B1', fullLabel: 'Lambda natif Team B1 / Total publié' },
  { id: 'published_probabilities', label: 'Prob. & 5B', fullLabel: 'Probabilités publiées & compatibilité 5B' },
  { id: 'series_vs_v9', label: 'Series↔V9', fullLabel: 'Confrontation historique Series vs V9 (à la demande)' },
  { id: 'md_diagnostics', label: 'MD-1..7', fullLabel: 'Diagnostics structurels MD-1 à MD-7' },
  { id: 'native_mechanisms', label: 'Mécanismes', fullLabel: 'Mécanismes natifs associés (Goals L4 / tactique · non appliqué B1)' },
  { id: 'justice_momentum', label: 'Just.×Mom.', fullLabel: 'Régime contextuel Justice × Momentum' },
  { id: 'signals_structures', label: 'Signaux', fullLabel: 'Signaux enrichis & structures SS-3G' }
]);

export const DEPENDENCY_CLUSTERS_GUARD =
  'Ces quatre clusters regroupent des primitives partagées identifiées, mais ne constituent PAS quatre blocs prouvés statistiquement indépendants entre eux.';

export const DEPENDENCY_CLUSTERS = Object.freeze([
  {
    id: 'cluster_fcr_control',
    label: 'Contrôle territorial · Pressing · Gaspillage',
    mechanisms: ['territorial_control', 'pressing', 'wastefulness'],
    sharedPrimitives: ['field_control_ratio (FCR)'],
    epistemicRule: 'Ces trois mécanismes partagent field_control_ratio — ne jamais les additionner comme trois preuves indépendantes.'
  },
  {
    id: 'cluster_shots_sot',
    label: 'SHOTS ↔ SOT (Couplage exposition)',
    mechanisms: ['additional_tactical_and_l5_mechanisms', 'wastefulness'],
    sharedPrimitives: ['SHOTS_SOT_COUPLED (exposition tirs attendus)', 'shot_volume_dominance_log_gap', 'shots_on_target_log_gap'],
    epistemicRule: 'SHOTS et SOT partagent l’exposition de tirs (SHOTS_SOT_COUPLED) et ne constituent jamais deux confirmations indépendantes.'
  },
  {
    id: 'cluster_conversion_waste',
    label: 'Conversion Mismatch ↔ Wastefulness',
    mechanisms: ['conversion_mismatch', 'wastefulness'],
    sharedPrimitives: ['shots_total (dénominateur)', 'conversion_mismatch'],
    epistemicRule: 'Conversion Mismatch et Wastefulness partagent le dénominateur shots_total et le gap de conversion.'
  },
  {
    id: 'cluster_context_xg',
    label: 'Justice · Momentum · TRG Quality · xPoints Trajectory',
    mechanisms: ['justice_and_momentum', 'trg_quality', 'xpoints_trajectory'],
    sharedPrimitives: ['justice_z_score', 'L5 xG / xPts dynamique'],
    epistemicRule: 'TRG Quality intègre justice_z et L5 xG ; xPoints Trajectory prolonge la même dynamique xPts/forme récente.'
  }
]);

function classifyMultiplierState(value, { neutralized = false, homeOnlyNa = false } = {}) {
  if (homeOnlyNa) return MULTIPLIER_STATES.HOME_ONLY_NA;
  if (neutralized) return MULTIPLIER_STATES.NEUTRALIZED;
  if (!isFiniteNum(value)) return MULTIPLIER_STATES.ABSENT;
  if (Math.abs(value - 1.0) < 1e-9) return MULTIPLIER_STATES.NEUTRAL_EXACT;
  return value > 1.0 ? MULTIPLIER_STATES.AMPLIFICATION : MULTIPLIER_STATES.ATTENUATION;
}

function pairHomeAwayOperands(rawOperands = {}) {
  const paired = [];
  const standalone = [];
  const used = new Set();
  const keys = Object.keys(rawOperands || {});

  for (const key of keys) {
    if (used.has(key)) continue;
    if (key.startsWith('home_')) {
      const suffix = key.slice(5);
      const awayKey = `away_${suffix}`;
      if (Object.prototype.hasOwnProperty.call(rawOperands, awayKey)) {
        used.add(key);
        used.add(awayKey);
        const hVal = rawOperands[key];
        const aVal = rawOperands[awayKey];
        if (
          (hVal === null || typeof hVal !== 'object') &&
          (aVal === null || typeof aVal !== 'object')
        ) {
          paired.push({
            id: suffix,
            label: suffix.replace(/_/g, ' '),
            homeKey: key,
            awayKey,
            homeValue: hVal,
            awayValue: aVal
          });
          continue;
        }
      }
    }
  }

  for (const key of keys) {
    if (used.has(key)) continue;
    const val = rawOperands[key];
    if (val === null || typeof val !== 'object') {
      standalone.push({ id: key, label: key.replace(/_/g, ' '), value: val });
    } else if (!Array.isArray(val)) {
      // Flatten one level for nested operand blocks (e.g. home_trg / away_trg / home_opp_quality_full)
      for (const [subKey, subVal] of Object.entries(val)) {
        if (subVal === null || typeof subVal !== 'object') {
          standalone.push({ id: `${key}.${subKey}`, label: `${key.replace(/_/g, ' ')} · ${subKey.replace(/_/g, ' ')}`, value: subVal });
        }
      }
    }
  }

  return { paired, standalone };
}

function collectNeutralizations(mechId, mech) {
  const out = [];
  const eff = mech?.v9_effective_value;
  const raw = mech?.raw_operands;
  if (eff && typeof eff === 'object') {
    for (const key of ['l4_neutralizations', 'l4_neutralizations_home', 'l4_neutralizations_away']) {
      if (Array.isArray(eff[key])) out.push(...eff[key]);
    }
    if (Array.isArray(eff.l4_openness?.neutralizations)) {
      out.push(...eff.l4_openness.neutralizations);
    }
  }
  if (mechId === 'trg_quality' && raw) {
    if (Array.isArray(raw.home_trg?.neutralizations)) {
      out.push(...raw.home_trg.neutralizations.map(n => `HOME:${n}`));
    }
    if (Array.isArray(raw.away_trg?.neutralizations)) {
      out.push(...raw.away_trg.neutralizations.map(n => `AWAY:${n}`));
    }
  }
  return [...new Set(out.filter(Boolean))];
}

function extractRoutingComparison(mechId, mech) {
  const ts = mech?.transformed_score || {};
  const eff = mech?.v9_effective_value || {};
  if (mechId === 'pressing') {
    return {
      hasRoutingStage: true,
      beforeLabel: 'high_press_intensity_gap_raw_oriented',
      beforeValue: isFiniteNum(ts.high_press_intensity_gap_raw_oriented) ? ts.high_press_intensity_gap_raw_oriented : null,
      afterLabel: 'routed_after_geo_policy',
      afterValue: isFiniteNum(ts.routed_after_geo_policy) ? ts.routed_after_geo_policy : null,
      note: ts.routed_after_geo_policy == null ? 'Valeur post-routage non publiée séparément dans la capture (routage géo reflété par les facteurs L4 et neutralisations).' : 'Routage géographique L4 publié.'
    };
  }
  if (mechId === 'territorial_control') {
    return {
      hasRoutingStage: true,
      beforeLabel: 'field_control_ratio_home',
      beforeValue: isFiniteNum(ts.field_control_ratio_home) ? ts.field_control_ratio_home : null,
      afterLabel: 'routed_field_control_ratio',
      afterValue: isFiniteNum(eff.routed_field_control_ratio) ? eff.routed_field_control_ratio : null,
      note: eff.routed_field_control_ratio == null ? 'routed_field_control_ratio absent dans la capture ; terme pondéré L4 HOME publié.' : 'Ratio territorial post-routage publié.'
    };
  }
  if (mechId === 'justice_and_momentum') {
    return {
      hasRoutingStage: true,
      beforeLabel: 'net_justice_tension_raw',
      beforeValue: isFiniteNum(ts.net_justice_tension_raw) ? ts.net_justice_tension_raw : null,
      afterLabel: 'net_justice_tension_v9_damped',
      afterValue: isFiniteNum(ts.net_justice_tension_v9_damped) ? ts.net_justice_tension_v9_damped : null,
      note: `Clip V9 1X2 = ${isFiniteNum(ts.net_justice_tension_v9_clipped) ? ts.net_justice_tension_v9_clipped : 'N/D'}.`
    };
  }
  return { hasRoutingStage: false, beforeLabel: null, beforeValue: null, afterLabel: null, afterValue: null, note: null };
}

function classifyMechanismScaleKind(mechId) {
  if (['trg_quality', 'conversion_mismatch', 'pressing', 'set_piece_mismatch', 'xpoints_trajectory', 'home_fortress', 'defensive_shield'].includes(mechId)) {
    return 'MULTIPLIER_NEUTRAL_1';
  }
  if (['territorial_control', 'wastefulness'].includes(mechId)) {
    return 'RATIO_0_1';
  }
  if (['match_openness', 'passing_proficiency', 'justice_and_momentum', 'elo_and_opponent_quality'].includes(mechId)) {
    return 'Z_SCORE_OR_GAP';
  }
  return 'COMPOSITE_NON_MULTIPLIER';
}

function buildEpistemicStatusForMechanism(mechId, mech, cornersFe001Active) {
  const role = mech?.mechanical_role_in_v9 || 'UNKNOWN';
  const isUnusedLatent = mechId === 'additional_tactical_and_l5_mechanisms';
  const featurePresent = Boolean(mech && (mech.raw_operands || mech.transformed_score));
  const statsApplicable =
    (mechId === 'match_openness' && role.includes('FE001')) ||
    isUnusedLatent ||
    role.includes('O_SHOTS_ELITE');
  const statsEffectivelyUsed =
    (mechId === 'match_openness' && cornersFe001Active) ||
    isUnusedLatent ||
    role.includes('O_SHOTS_ELITE');

  let numericContributionStatus = 'GOALS_ONLY_NOT_STATS';
  if (mechId === 'match_openness') {
    numericContributionStatus = cornersFe001Active
      ? 'DEMONSTRATED_FE001_CORNERS_AND_GOALS_L4'
      : 'GOALS_L4_AND_KILL_SWITCH_ONLY_FE001_INACTIVE';
  } else if (mechId === 'additional_tactical_and_l5_mechanisms') {
    numericContributionStatus = 'MIXED_H2H_LOGISTIC_ACTIVE_AND_LATENT_UNUSED';
  } else if (mechId === 'elo_and_opponent_quality') {
    numericContributionStatus = 'NONE_DESCRIPTIVE_ONLY';
  } else if (mechId === 'defensive_shield') {
    numericContributionStatus = 'NEUTRALIZED_IN_L4_LEGACY_ONLY';
  } else if (mechId === 'wastefulness') {
    numericContributionStatus = 'LEGACY_SIGNALS_AND_FALSE_FAV_ONLY';
  }

  return {
    featurePresent,
    statsApplicable,
    statsEffectivelyUsed,
    numericContributionStatus,
    hypothesisStatus: 'UNVALIDATED_EXPLORATORY_HYPOTHESIS'
  };
}

/**
 * 1. Native Mechanism Comparative Intelligence (14 mechanisms across 5 presentation perspectives).
 * Reuses `buildNativeDiagnosticsBridge()` while surfacing full numerical operands, transformed scores,
 * effective V9 values, routing before/after, neutralizations, dependencies, and HOME-only guards.
 */
export function buildNativeMechanismsComparison(ss3gMatch, coreMatch = null) {
  if (!ss3gMatch) {
    return {
      available: false,
      totalCount: 0,
      epistemicGuard: 'Goals L4 multipliers are NEVER native statistical multipliers.',
      tacticalOrientationInL2: null,
      bridge: null,
      perspectives: [],
      byId: {}
    };
  }

  const bridge = buildNativeDiagnosticsBridge(ss3gMatch, coreMatch);
  const inv = ss3gMatch.statistical_model_diagnostic?.native_mechanisms_inventory || {};
  const rawMechs = inv.mechanisms || {};
  const cornersFe001Active =
    ss3gMatch.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.effective_producer === 'FE001_PUBLISHED';

  const bridgeMap = new Map((bridge.mechanisms || []).map(m => [m.id, m]));
  const byId = {};

  for (const [id, rawMech] of Object.entries(rawMechs)) {
    const bItem = bridgeMap.get(id);
    const neutralizations = collectNeutralizations(id, rawMech);
    const operands = pairHomeAwayOperands(rawMech.raw_operands || {});
    const routing = extractRoutingComparison(id, rawMech);
    const scaleKind = classifyMechanismScaleKind(id);
    const isHomeOnly = id === 'home_fortress';
    const epistemic = buildEpistemicStatusForMechanism(id, rawMech, cornersFe001Active);

    // Extract primary effective HOME/AWAY numerical values where they genuinely exist
    const eff = rawMech.v9_effective_value;
    let effectiveHome = null;
    let effectiveAway = null;
    let effectiveGlobal = null;
    let homeState = MULTIPLIER_STATES.ABSENT;
    let awayState = isHomeOnly ? MULTIPLIER_STATES.HOME_ONLY_NA : MULTIPLIER_STATES.ABSENT;

    if (id === 'trg_quality' || id === 'xpoints_trajectory') {
      effectiveHome = isFiniteNum(eff?.home_factor) ? eff.home_factor : null;
      effectiveAway = isFiniteNum(eff?.away_factor) ? eff.away_factor : null;
      const hNeut = neutralizations.some(n => n.startsWith('HOME:'));
      const aNeut = neutralizations.some(n => n.startsWith('AWAY:'));
      homeState = classifyMultiplierState(effectiveHome, { neutralized: hNeut });
      awayState = classifyMultiplierState(effectiveAway, { neutralized: aNeut });
    } else if (id === 'pressing' || id === 'conversion_mismatch' || id === 'set_piece_mismatch') {
      effectiveHome = isFiniteNum(eff?.l4_home_factor) ? eff.l4_home_factor : null;
      effectiveAway = isFiniteNum(eff?.l4_away_factor) ? eff.l4_away_factor : null;
      const isNeut = neutralizations.length > 0;
      homeState = classifyMultiplierState(effectiveHome, { neutralized: isNeut });
      awayState = classifyMultiplierState(effectiveAway, { neutralized: isNeut });
    } else if (id === 'home_fortress') {
      effectiveHome = isFiniteNum(eff?.l4_home_prior_multiplier) ? eff.l4_home_prior_multiplier : null;
      effectiveAway = null;
      homeState = classifyMultiplierState(effectiveHome, { neutralized: neutralizations.length > 0 });
      awayState = MULTIPLIER_STATES.HOME_ONLY_NA;
    } else if (id === 'defensive_shield') {
      effectiveHome = null;
      effectiveAway = isFiniteNum(eff?.l4_away_tactical_factor) ? eff.l4_away_tactical_factor : null;
      const isNeut = neutralizations.length > 0;
      homeState = MULTIPLIER_STATES.ABSENT;
      awayState = classifyMultiplierState(effectiveAway, { neutralized: isNeut });
    } else if (id === 'territorial_control') {
      effectiveHome = isFiniteNum(eff?.l4_home_weighted_term) ? eff.l4_home_weighted_term : null;
    } else if (id === 'passing_proficiency') {
      effectiveGlobal = isFiniteNum(eff?.team_goals_alpha_pp_out) ? eff.team_goals_alpha_pp_out : null;
    } else if (id === 'wastefulness') {
      effectiveGlobal = isFiniteNum(eff?.false_favorite_score) ? eff.false_favorite_score : null;
    } else if (id === 'match_openness') {
      effectiveGlobal = isFiniteNum(eff?.l4_openness?.contribution) ? eff.l4_openness.contribution : null;
    } else if (id === 'justice_and_momentum') {
      effectiveGlobal = isFiniteNum(eff?.['1x2_tension_impact']) ? eff['1x2_tension_impact'] : null;
      effectiveHome = isFiniteNum(eff?.home_motivation_adj) ? eff.home_motivation_adj : null;
      effectiveAway = isFiniteNum(eff?.away_motivation_adj) ? eff.away_motivation_adj : null;
    }

    byId[id] = {
      id,
      mechanicalRole: rawMech.mechanical_role_in_v9 || 'UNKNOWN',
      statsRoleState: bItem?.statsRoleState || 'NON_APPLICABLE',
      statisticalUtilityHypothesis: rawMech.statistical_utility_hypothesis || '',
      dependencies: Array.isArray(rawMech.dependencies) ? rawMech.dependencies : [],
      rawOperands: rawMech.raw_operands || {},
      operandPairs: operands.paired,
      operandStandalone: operands.standalone,
      transformedScore: rawMech.transformed_score || {},
      v9EffectiveValue: rawMech.v9_effective_value ?? null,
      routing,
      neutralizations,
      isNeutralized: neutralizations.length > 0,
      isHomeOnly,
      scaleKind,
      effectiveHome,
      effectiveAway,
      effectiveGlobal,
      homeState,
      awayState,
      epistemic
    };
  }

  const perspectives = MECHANISM_PERSPECTIVE_GROUPS.map(grp => ({
    ...grp,
    mechanisms: grp.mechanismIds.map(id => byId[id]).filter(Boolean)
  }));

  return {
    available: true,
    totalCount: Object.keys(byId).length,
    epistemicGuard: inv.epistemic_guard || 'Goals L4 multipliers are NEVER native statistical multipliers.',
    tacticalOrientationInL2: inv.tactical_orientation_in_l2 || null,
    bridge,
    perspectives,
    byId
  };
}

/**
 * 2. Comparative Multipliers Profile (P0).
 * Strictly isolates true neutral-at-1.00 Goals L4 multipliers (never mixing z-scores, ratios, or raw counters).
 * Cross-checks exact correspondence with Core V9 Calibration_Diagnostics (including Free Kicks <-> Set Piece Mismatch).
 */
export function buildComparativeMultipliersProfile(ss3gMatch, coreMatch = null) {
  if (!ss3gMatch) {
    return {
      available: false,
      pairedRows: [],
      structuralRows: [],
      allRows: [],
      maxAbsDeviationFrom1: 0.05,
      freeKicksMappingVerified: false,
      goalsIsolationGuard:
        'Les multiplicateurs Goals L4 ne sont PAS des multiplicateurs natifs des marchés statistiques et ne sont jamais appliqués aux lambdas SHOTS, SOT, CORNERS ou THROWS.'
    };
  }

  const mechs = ss3gMatch.statistical_model_diagnostic?.native_mechanisms_inventory?.mechanisms || {};
  const cal = coreMatch?.Calibration_Diagnostics || null;

  const checkCalParity = (ssVal, calVal) => {
    if (!isFiniteNum(ssVal) || !isFiniteNum(calVal)) return 'UNAVAILABLE';
    const diff = Math.abs(ssVal - calVal);
    if (diff <= 1e-9) return 'EXACT_EQUAL';
    if (diff <= 5.01e-5) return 'CONCORDANT_4DP_ROUNDED';
    return 'DIVERGENCE';
  };

  const makeRow = ({
    id,
    mechanismId,
    label,
    coreCalibrationLabel,
    category,
    homeFactor,
    awayFactor,
    calHome,
    calAway,
    isHomeOnly = false,
    isAwayStructuralOnly = false,
    isGlobalStructural = false,
    neutralizations = [],
    transformedSummary = '',
    rawSummary = '',
    routingNote = null,
    mappingNote = null
  }) => {
    const isNeut = neutralizations.length > 0;
    const homeNeut =
      id === 'trg_quality'
        ? neutralizations.some(n => n.startsWith('HOME:'))
        : isNeut && !isAwayStructuralOnly;
    const awayNeut =
      id === 'trg_quality'
        ? neutralizations.some(n => n.startsWith('AWAY:'))
        : isNeut;

    const hState = isAwayStructuralOnly
      ? MULTIPLIER_STATES.ABSENT
      : classifyMultiplierState(homeFactor, { neutralized: homeNeut });
    const aState = isHomeOnly
      ? MULTIPLIER_STATES.HOME_ONLY_NA
      : isGlobalStructural
        ? MULTIPLIER_STATES.ABSENT
        : classifyMultiplierState(awayFactor, { neutralized: awayNeut });

    return {
      id,
      mechanismId,
      label,
      coreCalibrationLabel,
      category,
      isHomeOnly,
      isAwayStructuralOnly,
      isGlobalStructural,
      homeFactor: isFiniteNum(homeFactor) ? homeFactor : null,
      awayFactor: isHomeOnly || isGlobalStructural ? null : isFiniteNum(awayFactor) ? awayFactor : null,
      homeDeltaFrom1: isFiniteNum(homeFactor) ? homeFactor - 1.0 : null,
      awayDeltaFrom1:
        !isHomeOnly && !isGlobalStructural && isFiniteNum(awayFactor) ? awayFactor - 1.0 : null,
      homeState: hState,
      awayState: aState,
      neutralizations,
      isNeutralized: isNeut,
      calHome: isFiniteNum(calHome) ? calHome : null,
      calAway: isFiniteNum(calAway) ? calAway : null,
      calDiffHome: isFiniteNum(homeFactor) && isFiniteNum(calHome) ? Math.abs(homeFactor - calHome) : null,
      calDiffAway:
        !isHomeOnly && !isGlobalStructural && isFiniteNum(awayFactor) && isFiniteNum(calAway)
          ? Math.abs(awayFactor - calAway)
          : null,
      calParityHome: checkCalParity(homeFactor, calHome),
      calParityAway: isHomeOnly || isGlobalStructural ? 'N/A' : checkCalParity(awayFactor, calAway),
      transformedSummary,
      rawSummary,
      routingNote,
      mappingNote,
      dependencies: mechs[mechanismId]?.dependencies || [],
      rawOperands: mechs[mechanismId]?.raw_operands || {},
      transformedScore: mechs[mechanismId]?.transformed_score || {},
      v9EffectiveValue: mechs[mechanismId]?.v9_effective_value || {}
    };
  };

  const trg = mechs.trg_quality || {};
  const press = mechs.pressing || {};
  const conv = mechs.conversion_mismatch || {};
  const sp = mechs.set_piece_mismatch || {};
  const traj = mechs.xpoints_trajectory || {};
  const fort = mechs.home_fortress || {};
  const shield = mechs.defensive_shield || {};
  const add = mechs.additional_tactical_and_l5_mechanisms || {};

  const trgNeuts = collectNeutralizations('trg_quality', trg);
  const pressNeuts = collectNeutralizations('pressing', press);
  const shieldNeuts = collectNeutralizations('defensive_shield', shield);

  const pairedRows = [
    makeRow({
      id: 'trg_quality',
      mechanismId: 'trg_quality',
      label: 'TRG Quality',
      coreCalibrationLabel: 'TRG (Quality) [trg_multiplier_home/away]',
      category: 'PAIRED_H2H',
      homeFactor: trg.v9_effective_value?.home_factor,
      awayFactor: trg.v9_effective_value?.away_factor,
      calHome: cal?.trg_multiplier_home,
      calAway: cal?.trg_multiplier_away,
      neutralizations: trgNeuts,
      transformedSummary: `Δz = ${isFiniteNum(trg.transformed_score?.delta_z_calculated) ? trg.transformed_score.delta_z_calculated.toFixed(3) : 'N/D'}`,
      rawSummary: `H xG diff ${isFiniteNum(trg.raw_operands?.home_trg?.xg_diff) ? trg.raw_operands.home_trg.xg_diff.toFixed(2) : 'N/D'} · A xG diff ${isFiniteNum(trg.raw_operands?.away_trg?.xg_diff) ? trg.raw_operands.away_trg.xg_diff.toFixed(2) : 'N/D'}`
    }),
    makeRow({
      id: 'pressing',
      mechanismId: 'pressing',
      label: 'Pressing',
      coreCalibrationLabel: 'Pressing [press_mult_home/away]',
      category: 'PAIRED_H2H',
      homeFactor: press.v9_effective_value?.l4_home_factor,
      awayFactor: press.v9_effective_value?.l4_away_factor,
      calHome: cal?.press_mult_home,
      calAway: cal?.press_mult_away,
      neutralizations: pressNeuts,
      transformedSummary: `Gap brut = ${isFiniteNum(press.transformed_score?.high_press_intensity_gap_raw_oriented) ? press.transformed_score.high_press_intensity_gap_raw_oriented.toFixed(2) : 'N/D'}`,
      rawSummary: `PPDA L5 H=${isFiniteNum(press.raw_operands?.home_ppda_l5_wma_league) ? press.raw_operands.home_ppda_l5_wma_league.toFixed(2) : 'N/D'} · A=${isFiniteNum(press.raw_operands?.away_ppda_l5_wma_league) ? press.raw_operands.away_ppda_l5_wma_league.toFixed(2) : 'N/D'}`,
      routingNote: pressNeuts.length > 0 ? `Neutralisé par routage géo (${pressNeuts.join(', ')})` : 'Routage géographique actif'
    }),
    makeRow({
      id: 'conversion_mismatch',
      mechanismId: 'conversion_mismatch',
      label: 'Conversion Mismatch',
      coreCalibrationLabel: 'Conversion [conv_mult_home/away]',
      category: 'PAIRED_H2H',
      homeFactor: conv.v9_effective_value?.l4_home_factor,
      awayFactor: conv.v9_effective_value?.l4_away_factor,
      calHome: cal?.conv_mult_home,
      calAway: cal?.conv_mult_away,
      transformedSummary: `Gap H−A = ${isFiniteNum(conv.transformed_score?.conversion_mismatch_home_minus_away) ? conv.transformed_score.conversion_mismatch_home_minus_away.toFixed(3) : 'N/D'}`,
      rawSummary: `Eff. H=${isFiniteNum(conv.transformed_score?.finishing_efficiency_home) ? (conv.transformed_score.finishing_efficiency_home * 100).toFixed(1) : 'N/D'}% · A=${isFiniteNum(conv.transformed_score?.finishing_efficiency_away) ? (conv.transformed_score.finishing_efficiency_away * 100).toFixed(1) : 'N/D'}%`
    }),
    makeRow({
      id: 'set_piece_mismatch',
      mechanismId: 'set_piece_mismatch',
      label: 'Set Piece Mismatch',
      coreCalibrationLabel: 'Free Kicks [sp_mult_home/away]',
      category: 'PAIRED_H2H',
      homeFactor: sp.v9_effective_value?.l4_home_factor,
      awayFactor: sp.v9_effective_value?.l4_away_factor,
      calHome: cal?.sp_mult_home,
      calAway: cal?.sp_mult_away,
      transformedSummary: `Gap H−A = ${isFiniteNum(sp.transformed_score?.set_piece_mismatch_gap_home_minus_away) ? sp.transformed_score.set_piece_mismatch_gap_home_minus_away.toFixed(3) : 'N/D'}`,
      rawSummary: `xG SP H=${isFiniteNum(sp.raw_operands?.home_xg_set_play) ? sp.raw_operands.home_xg_set_play.toFixed(2) : 'N/D'} · A=${isFiniteNum(sp.raw_operands?.away_xg_set_play) ? sp.raw_operands.away_xg_set_play.toFixed(2) : 'N/D'}`,
      mappingNote: 'Correspondance vérifiée : "Free Kicks" (sp_mult_home/away dans TabCalibration) correspond exactement au multiplicateur L4 set_piece_mismatch (issu de xg_set_play / xg_for).'
    }),
    makeRow({
      id: 'xpoints_trajectory',
      mechanismId: 'xpoints_trajectory',
      label: 'xPoints Trajectory',
      coreCalibrationLabel: 'Trajectory [trajectory_home/away]',
      category: 'PAIRED_H2H',
      homeFactor: traj.v9_effective_value?.home_factor,
      awayFactor: traj.v9_effective_value?.away_factor,
      calHome: cal?.trajectory_home,
      calAway: cal?.trajectory_away,
      transformedSummary: `Slope L1 H=${isFiniteNum(traj.raw_operands?.home_xpts_slope_l1) ? traj.raw_operands.home_xpts_slope_l1.toFixed(3) : 'N/D'} · A=${isFiniteNum(traj.raw_operands?.away_xpts_slope_l1) ? traj.raw_operands.away_xpts_slope_l1.toFixed(3) : 'N/D'}`,
      rawSummary: 'Pente xPoints récente L1 (neutre exactement à 1.0000 quand pente = 0)'
    })
  ];

  const structuralRows = [
    makeRow({
      id: 'home_fortress',
      mechanismId: 'home_fortress',
      label: 'Home Fortress (HOME uniquement)',
      coreCalibrationLabel: 'Home Fortress [home_fortress_multiplier]',
      category: 'STRUCTURAL_UNILATERAL',
      homeFactor: fort.v9_effective_value?.l4_home_prior_multiplier,
      awayFactor: null,
      calHome: cal?.home_fortress_multiplier,
      calAway: null,
      isHomeOnly: true,
      transformedSummary: `Prior HOME = ${isFiniteNum(fort.transformed_score?.fortress_multiplier) ? fort.transformed_score.fortress_multiplier.toFixed(4) : 'N/D'} (aucun symétrique AWAY)`,
      rawSummary: `PPG H=${isFiniteNum(fort.raw_operands?.home_ppg_home) ? fort.raw_operands.home_ppg_home.toFixed(2) : 'N/D'} vs Ext=${isFiniteNum(fort.raw_operands?.home_ppg_away) ? fort.raw_operands.home_ppg_away.toFixed(2) : 'N/D'} · Adv. ligue=${isFiniteNum(fort.raw_operands?.league_home_advantage) ? fort.raw_operands.league_home_advantage.toFixed(3) : 'N/D'}`
    }),
    makeRow({
      id: 'defensive_shield',
      mechanismId: 'defensive_shield',
      label: 'Defensive Shield (Neutralisé L4)',
      coreCalibrationLabel: 'Defensive Shield [defensive_shield]',
      category: 'STRUCTURAL_UNILATERAL',
      homeFactor: null,
      awayFactor: shield.v9_effective_value?.l4_away_tactical_factor,
      calHome: null,
      calAway: cal?.defensive_shield,
      isAwayStructuralOnly: true,
      neutralizations: shieldNeuts,
      transformedSummary: `Gap brut H−A = ${isFiniteNum(shield.transformed_score?.true_defensive_shield_gap_home_minus_away) ? shield.transformed_score.true_defensive_shield_gap_home_minus_away.toFixed(3) : 'N/D'}`,
      rawSummary: `xGA H=${isFiniteNum(shield.raw_operands?.home_xga) ? shield.raw_operands.home_xga.toFixed(2) : 'N/D'} · A=${isFiniteNum(shield.raw_operands?.away_xga) ? shield.raw_operands.away_xga.toFixed(2) : 'N/D'}`,
      routingNote: shieldNeuts.length > 0 ? `Neutralisé en L4 (${shieldNeuts.join(', ')}) — actif uniquement dans Legacy Annihilation` : null
    }),
    makeRow({
      id: 'efficiency_bias_l5',
      mechanismId: 'additional_tactical_and_l5_mechanisms',
      label: 'Efficiency Bias L5 (Facteur global)',
      coreCalibrationLabel: 'Efficiency Bias Correction [efficiency_bias_correction]',
      category: 'STRUCTURAL_UNILATERAL',
      homeFactor: add.transformed_score?.efficiency_bias_l5_factor,
      awayFactor: null,
      calHome: cal?.efficiency_bias_correction,
      calAway: null,
      isGlobalStructural: true,
      transformedSummary: `Facteur L5 = ${isFiniteNum(add.transformed_score?.efficiency_bias_l5_factor) ? add.transformed_score.efficiency_bias_l5_factor.toFixed(4) : 'N/D'}`,
      rawSummary: 'Facteur structurel de correction de biais d’efficacité L4 (appliqué côté Goals L4)'
    })
  ];

  const allRows = [...pairedRows, ...structuralRows];
  const deviations = allRows
    .flatMap(r => [r.homeDeltaFrom1, r.awayDeltaFrom1])
    .filter(isFiniteNum)
    .map(d => Math.abs(d));
  const maxAbsDeviationFrom1 = Math.max(0.05, ...deviations);

  const spRow = pairedRows.find(r => r.id === 'set_piece_mismatch');
  const isParityOk = p => p === 'EXACT_EQUAL' || p === 'CONCORDANT_4DP_ROUNDED';
  const freeKicksMappingVerified =
    isParityOk(spRow?.calParityHome) && isParityOk(spRow?.calParityAway);

  return {
    available: true,
    pairedRows,
    structuralRows,
    allRows,
    maxAbsDeviationFrom1,
    freeKicksMappingVerified,
    goalsIsolationGuard:
      'Les multiplicateurs Goals L4 ne sont PAS des multiplicateurs natifs des marchés statistiques et ne sont jamais appliqués aux lambdas SHOTS, SOT, CORNERS ou THROWS. Lecture strictement comparative, descriptive et exploratoire.'
  };
}

/**
 * 3. Mechanism Interaction Intelligence (12 exploratory confrontations + shared informational dependencies).
 */
export function buildMechanismInteractions(ss3gMatch, coreMatch = null) {
  if (!ss3gMatch) {
    return {
      available: false,
      rows: [],
      supplementaryRows: [],
      allRows: [],
      thematicBlocks: [],
      dependencyClusters: DEPENDENCY_CLUSTERS,
      dependencyClustersGuard: DEPENDENCY_CLUSTERS_GUARD,
      epistemicGuard:
        'Confrontations exploratoires uniquement — ne constituent ni une preuve causale, ni une règle prédictive validée, ni des preuves indépendantes lorsque des primitives sont partagées.'
    };
  }

  const mechComp = buildNativeMechanismsComparison(ss3gMatch, coreMatch);
  const byId = mechComp.byId;
  const fp = ss3gMatch.family_primitives || {};
  const dna = ss3gMatch.statistical_match_dna || {};
  const cc = ss3gMatch.contextual_confrontation || {};

  const getCtx = (fam, side) => fp[fam]?.orientations?.[side]?.unified?.contextual_estimator ?? null;
  const getConc = (fam, side) => fp[fam]?.orientations?.[side]?.unified?.opponent_concessions ?? null;
  const getUnit = (val, d = 2, suffix = '') => (isFiniteNum(val) ? `${val.toFixed(d)}${suffix}` : '—');
  const getPctDirect = (val, d = 1) => (isFiniteNum(val) ? `${val.toFixed(d)}%` : '—');
  const fmt = (v, d = 2) => (isFiniteNum(v) ? v.toFixed(d) : 'N/D');
  const fmtMult = v => (isFiniteNum(v) ? `${v.toFixed(4)}×` : '—');

  const formatSotRegimeShort = side => {
    const r = fp.SOT?.orientations?.[side]?.arms?.volume_carried_sot_md3?.sot_regime;
    if (!r) return '—';
    const map = {
      ADVERSE_SOT_SUPPRESSION: 'Supp. SOT adv.',
      JOINT_VOLUME_AND_PRECISION_EXPANSION: 'Exp. vol. & préc.',
      OWN_LOW_ABSOLUTE_SOT: 'Faible vol. SOT',
      PRECISION_DEFICIT_OVERRIDES_VOLUME: 'Déficit préc. dom.',
      PRECISION_DRIVEN_SOT_EXPANSION: 'Exp. par précision',
      VOLUME_DRIVEN_EXPANSION_DESPITE_PRECISION_DEFICIT: 'Exp. vol. / préc. basse'
    };
    return map[r] || String(r).replace(/_/g, ' ').toLowerCase();
  };

  const makeRoleSummary = m => {
    const contribMeta = getEpistemicContributionMeta(m.epistemic.numericContributionStatus);
    let perFeatureRoles = null;
    if (m.id === 'additional_tactical_and_l5_mechanisms' && m.v9EffectiveValue && typeof m.v9EffectiveValue === 'object') {
      perFeatureRoles = {
        h2hActive: Array.isArray(m.v9EffectiveValue.h2h_active_features) ? m.v9EffectiveValue.h2h_active_features : [],
        teamGoalsAlphaActive: Array.isArray(m.v9EffectiveValue.team_goals_alpha_active) ? m.v9EffectiveValue.team_goals_alpha_active : [],
        unusedLatent: Array.isArray(m.v9EffectiveValue.unused_in_v9_calculations) ? m.v9EffectiveValue.unused_in_v9_calculations : []
      };
    }
    return {
      presenceLabel: m.epistemic.featurePresent ? 'Présente' : 'Absente',
      applicabilityLabel: m.epistemic.statsApplicable ? 'Applicable stats' : 'Non applicable stats',
      usageLabel: m.epistemic.statsEffectivelyUsed ? 'Utilisée stats' : 'Non utilisée stats',
      contributionLabel: contribMeta.label,
      contributionShort: contribMeta.shortLabel,
      contributionDetail: contribMeta.detail,
      badgeClass: contribMeta.badgeClass,
      perFeatureRoles
    };
  };

  const specs = [
    {
      mechanismId: 'territorial_control',
      targets: ['SHOTS', 'SOT', 'CORNERS', 'Field Tilt'],
      buildObservation: m =>
        `FCR H=${fmt(m.transformedScore?.field_control_ratio_home, 3)} · Field Tilt L5 H=${fmt(m.rawOperands?.home_field_tilt_l5, 1)}% / A=${fmt(m.rawOperands?.away_field_tilt_l5, 1)}% · Touches Box L5 H=${fmt(m.rawOperands?.home_touches_opp_box_l5_wma_league, 1)} / A=${fmt(m.rawOperands?.away_touches_opp_box_l5_wma_league, 1)}`,
      buildStatContext: () =>
        `Ctx SHOTS H=${fmt(getCtx('SHOTS', 'HOME'), 1)}/A=${fmt(getCtx('SHOTS', 'AWAY'), 1)} · CORNERS H=${fmt(getCtx('CORNERS', 'HOME'), 1)}/A=${fmt(getCtx('CORNERS', 'AWAY'), 1)} · Part terr. H=${fmt(fp.CORNERS?.orientations?.HOME?.arms?.territorial_share, 2)}`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'Field Tilt L5', homeText: getPctDirect(m.rawOperands?.home_field_tilt_l5, 1), awayText: getPctDirect(m.rawOperands?.away_field_tilt_l5, 1), globalText: null, unit: '%' },
          { label: 'Touches surface adv. L5', homeText: getUnit(m.rawOperands?.home_touches_opp_box_l5_wma_league, 1), awayText: getUnit(m.rawOperands?.away_touches_opp_box_l5_wma_league, 1), globalText: null, unit: 'touches/m' },
          { label: 'Field Control Ratio (FCR)', homeText: getUnit(m.transformedScore?.field_control_ratio_home, 3), awayText: '—', globalText: null, unit: 'ratio [0–1]', note: 'Orienté HOME' }
        ],
        statContextIndicators: [
          { label: 'Shots contextuels', homeText: getUnit(getCtx('SHOTS', 'HOME'), 1), awayText: getUnit(getCtx('SHOTS', 'AWAY'), 1), globalText: null, unit: 'tirs/m' },
          { label: 'Corners contextuels', homeText: getUnit(getCtx('CORNERS', 'HOME'), 1), awayText: getUnit(getCtx('CORNERS', 'AWAY'), 1), globalText: null, unit: 'corners/m' },
          {
            label: 'Part territoriale Corners',
            homeText: formatPctFromUnit(fp.CORNERS?.orientations?.HOME?.arms?.territorial_share, 1),
            awayText: formatPctFromUnit(fp.CORNERS?.orientations?.AWAY?.arms?.territorial_share, 1),
            globalText: null,
            unit: '%'
          }
        ]
      })
    },
    {
      mechanismId: 'pressing',
      targets: ['SHOTS', 'THROWS', 'PPDA', 'Dégagements'],
      buildObservation: m =>
        `Mult L4 H=${fmt(m.effectiveHome, 4)} / A=${fmt(m.effectiveAway, 4)} · PPDA L5 H=${fmt(m.rawOperands?.home_ppda_l5_wma_league, 2)} / A=${fmt(m.rawOperands?.away_ppda_l5_wma_league, 2)}${m.isNeutralized ? ` · Neutralisé (${m.neutralizations.join(', ')})` : ''}`,
      buildStatContext: () => {
        const addRaw = byId.additional_tactical_and_l5_mechanisms?.rawOperands || {};
        return `Ctx THROWS H=${fmt(getCtx('THROWS', 'HOME'), 1)}/A=${fmt(getCtx('THROWS', 'AWAY'), 1)} · Dégagements H=${fmt(addRaw.home_clearances, 1)}/A=${fmt(addRaw.away_clearances, 1)}`;
      },
      buildStructured: m => {
        const addRaw = byId.additional_tactical_and_l5_mechanisms?.rawOperands || {};
        return {
          mechanismIndicators: [
            { label: 'PPDA L5', homeText: getUnit(m.rawOperands?.home_ppda_l5_wma_league, 2), awayText: getUnit(m.rawOperands?.away_ppda_l5_wma_league, 2), globalText: null, unit: 'passes/action', note: 'Plus bas = pressing plus haut' },
            { label: 'Préc. passes concédée', homeText: getPctDirect(m.rawOperands?.home_opp_pass_accuracy_pct, 1), awayText: getPctDirect(m.rawOperands?.away_opp_pass_accuracy_pct, 1), globalText: null, unit: '%' },
            { label: 'Multiplicateur Goals L4', homeText: fmtMult(m.effectiveHome), awayText: fmtMult(m.effectiveAway), globalText: null, unit: 'réf. 1.00', note: m.isNeutralized ? `Neutralisé (${m.neutralizations.join(', ')})` : 'Routage géo L4' }
          ],
          statContextIndicators: [
            { label: 'Throws contextuels', homeText: getUnit(getCtx('THROWS', 'HOME'), 1), awayText: getUnit(getCtx('THROWS', 'AWAY'), 1), globalText: null, unit: 'touches/m' },
            { label: 'Shots contextuels', homeText: getUnit(getCtx('SHOTS', 'HOME'), 1), awayText: getUnit(getCtx('SHOTS', 'AWAY'), 1), globalText: null, unit: 'tirs/m' },
            { label: 'Dégagements', homeText: getUnit(addRaw.home_clearances, 1), awayText: getUnit(addRaw.away_clearances, 1), globalText: null, unit: 'dég./m' }
          ]
        };
      }
    },
    {
      mechanismId: 'wastefulness',
      targets: ['SHOTS vs SOT', 'Précision', 'Conversion'],
      buildObservation: m =>
        `Wastefulness H=${fmt(m.transformedScore?.home_wastefulness_published, 3)} / A=${fmt(m.transformedScore?.away_wastefulness_published, 3)} · SOT drop H=${fmt(m.transformedScore?.home_4_factor_decomposition?.sot_drop_factor, 2)} / A=${fmt(m.transformedScore?.away_4_factor_decomposition?.sot_drop_factor, 2)}`,
      buildStatContext: () =>
        `SOT régime H=${fp.SOT?.orientations?.HOME?.arms?.volume_carried_sot_md3?.sot_regime || 'N/D'} · A=${fp.SOT?.orientations?.AWAY?.arms?.volume_carried_sot_md3?.sot_regime || 'N/D'}`,
      buildStructured: m => {
        const hDec = m.transformedScore?.home_4_factor_decomposition || {};
        const aDec = m.transformedScore?.away_4_factor_decomposition || {};
        return {
          mechanismIndicators: [
            { label: 'Score gaspillage publié', homeText: getUnit(m.transformedScore?.home_wastefulness_published, 3), awayText: getUnit(m.transformedScore?.away_wastefulness_published, 3), globalText: null, unit: '[0–1]' },
            { label: 'Facteur contrôle', homeText: getUnit(hDec.control_factor, 2), awayText: getUnit(aDec.control_factor, 2), globalText: null, unit: '[0–1]' },
            { label: 'Facteur volume', homeText: getUnit(hDec.volume_factor, 2), awayText: getUnit(aDec.volume_factor, 2), globalText: null, unit: '[0–1]' },
            { label: 'Facteur perte SOT', homeText: getUnit(hDec.sot_drop_factor, 2), awayText: getUnit(aDec.sot_drop_factor, 2), globalText: null, unit: '[0–1]' },
            { label: 'Facteur déficit conv.', homeText: getUnit(hDec.conversion_deficit_factor, 2), awayText: getUnit(aDec.conversion_deficit_factor, 2), globalText: null, unit: '[0–1]' }
          ],
          statContextIndicators: [
            { label: 'Précision SOT (C1)', homeText: formatPctFromUnit(fp.SOT?.orientations?.HOME?.arms?.C1_precision, 1), awayText: formatPctFromUnit(fp.SOT?.orientations?.AWAY?.arms?.C1_precision, 1), globalText: null, unit: '%' },
            { label: 'Écart précision (C2−C0)', homeText: formatPpFromUnit(fp.SOT?.orientations?.HOME?.arms?.contextual_precision_gap, 1), awayText: formatPpFromUnit(fp.SOT?.orientations?.AWAY?.arms?.contextual_precision_gap, 1), globalText: null, unit: 'pp' },
            { label: 'Régime SOT MD-3', homeText: formatSotRegimeShort('HOME'), awayText: formatSotRegimeShort('AWAY'), globalText: null, unit: '' }
          ]
        };
      }
    },
    {
      mechanismId: 'defensive_shield',
      targets: ['Production adverse', 'Concessions'],
      buildObservation: m =>
        `Gap H−A=${fmt(m.transformedScore?.true_defensive_shield_gap_home_minus_away, 3)} · xGA H=${fmt(m.rawOperands?.home_xga, 2)} / A=${fmt(m.rawOperands?.away_xga, 2)} · L4 neutralisé (${m.neutralizations.join(', ') || 'non'})`,
      buildStatContext: () =>
        `Concessions SHOTS subies H→A=${fmt(getConc('SHOTS', 'AWAY'), 1)} / A→H=${fmt(getConc('SHOTS', 'HOME'), 1)} · CORNERS H→A=${fmt(getConc('CORNERS', 'AWAY'), 1)} / A→H=${fmt(getConc('CORNERS', 'HOME'), 1)}`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'xGA concédés / match', homeText: getUnit(m.rawOperands?.home_xga, 2), awayText: getUnit(m.rawOperands?.away_xga, 2), globalText: null, unit: 'xGA/m' },
          { label: 'Buts concédés / match', homeText: getUnit(m.rawOperands?.home_goals_conceded, 2), awayText: getUnit(m.rawOperands?.away_goals_conceded, 2), globalText: null, unit: 'buts/m' },
          { label: 'Arrêts / Clean sheets', homeText: `${getUnit(m.rawOperands?.home_saves, 1)} / ${m.rawOperands?.home_clean_sheets ?? '—'}`, awayText: `${getUnit(m.rawOperands?.away_saves, 1)} / ${m.rawOperands?.away_clean_sheets ?? '—'}`, globalText: null, unit: 'arr./m · CS' },
          { label: 'Écart bouclier (H − A)', homeText: null, awayText: null, globalText: getUnit(m.transformedScore?.true_defensive_shield_gap_home_minus_away, 3), unit: 'gap H−A' }
        ],
        // STRICT MIRROR ATTRIBUTION: HOME's own conceded volume is orientations.AWAY.unified.opponent_concessions!
        statContextIndicators: [
          { label: 'Shots concédés par l’équipe', homeText: getUnit(getConc('SHOTS', 'AWAY'), 1), awayText: getUnit(getConc('SHOTS', 'HOME'), 1), globalText: null, unit: 'tirs/m', note: 'Attribution miroir (subis)' },
          { label: 'Corners concédés par l’équipe', homeText: getUnit(getConc('CORNERS', 'AWAY'), 1), awayText: getUnit(getConc('CORNERS', 'HOME'), 1), globalText: null, unit: 'corners/m', note: 'Attribution miroir (subis)' }
        ]
      })
    },
    {
      mechanismId: 'passing_proficiency',
      targets: ['Possession', 'Contrôle', 'Directness'],
      buildObservation: m =>
        `Gap H−A=${fmt(m.transformedScore?.passing_proficiency_gap_home_minus_away, 3)} · Passes% H=${fmt(m.rawOperands?.home_pass_accuracy_pct, 1)}% / A=${fmt(m.rawOperands?.away_pass_accuracy_pct, 1)}%`,
      buildStatContext: m => {
        const addTs = byId.additional_tactical_and_l5_mechanisms?.transformedScore || {};
        return `Possession H=${fmt(m.rawOperands?.home_possession_avg, 1)}% / A=${fmt(m.rawOperands?.away_possession_avg, 1)}% · Directness gap=${fmt(addTs.style_directness_gap, 3)}`;
      },
      buildStructured: m => {
        const addTs = byId.additional_tactical_and_l5_mechanisms?.transformedScore || {};
        return {
          mechanismIndicators: [
            { label: 'Précision passes', homeText: getPctDirect(m.rawOperands?.home_pass_accuracy_pct, 1), awayText: getPctDirect(m.rawOperands?.away_pass_accuracy_pct, 1), globalText: null, unit: '%' },
            { label: 'Possession moyenne', homeText: getPctDirect(m.rawOperands?.home_possession_avg, 1), awayText: getPctDirect(m.rawOperands?.away_possession_avg, 1), globalText: null, unit: '%' },
            { label: 'Écart maîtrise passes (H − A)', homeText: null, awayText: null, globalText: getUnit(m.transformedScore?.passing_proficiency_gap_home_minus_away, 3), unit: 'gap H−A' }
          ],
          statContextIndicators: [
            { label: 'Écart verticalité (directness)', homeText: null, awayText: null, globalText: getUnit(addTs.style_directness_gap, 3), unit: 'gap H−A' }
          ]
        };
      }
    },
    {
      mechanismId: 'trg_quality',
      targets: ['xG récents L5', 'Justice', 'Dynamique offensive'],
      buildObservation: m =>
        `Mult L4 H=${fmt(m.effectiveHome, 4)} / A=${fmt(m.effectiveAway, 4)} · Δz=${fmt(m.transformedScore?.delta_z_calculated, 2)}`,
      buildStatContext: () =>
        `Justice z H=${fmt(cc.home?.justice_z_score, 2)} (${cc.home?.raw_justice_status || 'N/D'}) / A=${fmt(cc.away?.justice_z_score, 2)} (${cc.away?.raw_justice_status || 'N/D'})`,
      buildStructured: m => {
        const hTrg = m.rawOperands?.home_trg || {};
        const aTrg = m.rawOperands?.away_trg || {};
        return {
          mechanismIndicators: [
            { label: 'Multiplicateur TRG (L4)', homeText: fmtMult(m.effectiveHome), awayText: fmtMult(m.effectiveAway), globalText: null, unit: 'réf. 1.00' },
            { label: 'xG pour / contre (WMA L5)', homeText: `${getUnit(hTrg.wma_for, 2)} / ${getUnit(hTrg.wma_against, 2)}`, awayText: `${getUnit(aTrg.wma_for, 2)} / ${getUnit(aTrg.wma_against, 2)}`, globalText: null, unit: 'xG/m' },
            { label: 'Écart Δz calculé', homeText: null, awayText: null, globalText: formatZScore(m.transformedScore?.delta_z_calculated, 2), unit: 'z' }
          ],
          statContextIndicators: [
            {
              label: 'Justice z-score (statut)',
              homeText: isFiniteNum(cc.home?.justice_z_score) ? `${formatZScore(cc.home.justice_z_score, 2)} · ${formatContextStatusLabel(cc.home.raw_justice_status)}` : '—',
              awayText: isFiniteNum(cc.away?.justice_z_score) ? `${formatZScore(cc.away.justice_z_score, 2)} · ${formatContextStatusLabel(cc.away.raw_justice_status)}` : '—',
              globalText: null,
              unit: 'z'
            }
          ]
        };
      }
    },
    {
      mechanismId: 'conversion_mismatch',
      targets: ['Efficacité finition', 'Volumes SHOTS'],
      buildObservation: m =>
        `Mult L4 H=${fmt(m.effectiveHome, 4)} / A=${fmt(m.effectiveAway, 4)} · Eff. H=${fmt((m.transformedScore?.finishing_efficiency_home ?? NaN) * 100, 1)}% / A=${fmt((m.transformedScore?.finishing_efficiency_away ?? NaN) * 100, 1)}%`,
      buildStatContext: m =>
        `Tirs bruts H=${fmt(m.rawOperands?.home_shots_total, 1)} (buts ${fmt(m.rawOperands?.home_goals_scored, 2)}) / A=${fmt(m.rawOperands?.away_shots_total, 1)} (buts ${fmt(m.rawOperands?.away_goals_scored, 2)})`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'Efficacité finition (buts/tir)', homeText: formatPctFromUnit(m.transformedScore?.finishing_efficiency_home, 1), awayText: formatPctFromUnit(m.transformedScore?.finishing_efficiency_away, 1), globalText: null, unit: '%' },
          { label: 'Multiplicateur Goals L4', homeText: fmtMult(m.effectiveHome), awayText: fmtMult(m.effectiveAway), globalText: null, unit: 'réf. 1.00' }
        ],
        statContextIndicators: [
          { label: 'Tirs bruts / Buts marqués', homeText: `${getUnit(m.rawOperands?.home_shots_total, 1)} / ${getUnit(m.rawOperands?.home_goals_scored, 2)}`, awayText: `${getUnit(m.rawOperands?.away_shots_total, 1)} / ${getUnit(m.rawOperands?.away_goals_scored, 2)}`, globalText: null, unit: 'tirs · buts/m' },
          { label: 'Shots contextuels', homeText: getUnit(getCtx('SHOTS', 'HOME'), 1), awayText: getUnit(getCtx('SHOTS', 'AWAY'), 1), globalText: null, unit: 'tirs/m' }
        ]
      })
    },
    {
      mechanismId: 'set_piece_mismatch',
      targets: ['CORNERS', 'Structures arrêtées'],
      buildObservation: m =>
        `Mult L4 H=${fmt(m.effectiveHome, 4)} / A=${fmt(m.effectiveAway, 4)} · xG SP H=${fmt(m.rawOperands?.home_xg_set_play, 2)} / A=${fmt(m.rawOperands?.away_xg_set_play, 2)}`,
      buildStatContext: () =>
        `CORNERS Ctx H=${fmt(getCtx('CORNERS', 'HOME'), 1)} / A=${fmt(getCtx('CORNERS', 'AWAY'), 1)} · Total publié=${fmt(ss3gMatch.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.published_lambda, 2)}`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'xG coups de pied arrêtés', homeText: getUnit(m.rawOperands?.home_xg_set_play, 2), awayText: getUnit(m.rawOperands?.away_xg_set_play, 2), globalText: null, unit: 'xG/m' },
          { label: 'Multiplicateur Goals L4', homeText: fmtMult(m.effectiveHome), awayText: fmtMult(m.effectiveAway), globalText: null, unit: 'réf. 1.00', note: '≡ Free Kicks (Calibration)' }
        ],
        statContextIndicators: [
          { label: 'Corners contextuels', homeText: getUnit(getCtx('CORNERS', 'HOME'), 1), awayText: getUnit(getCtx('CORNERS', 'AWAY'), 1), globalText: null, unit: 'corners/m' },
          { label: 'Total Corners publié (λ)', homeText: null, awayText: null, globalText: getUnit(ss3gMatch.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.published_lambda, 2), unit: 'corners/m' }
        ]
      })
    },
    {
      mechanismId: 'home_fortress',
      targets: ['Profil Venue', 'Dominance domicile (HOME-only)'],
      buildObservation: m =>
        `Prior L4 HOME=${fmt(m.effectiveHome, 4)} (AWAY: N/A exclusivement HOME) · PPG H=${fmt(m.rawOperands?.home_ppg_home, 2)} vs Ext=${fmt(m.rawOperands?.home_ppg_away, 2)}`,
      buildStatContext: () =>
        `Dominance contextuelle SHOTS=${fp.SHOTS?.GLOBAL?.dominant_contextual_side || 'N/D'} · CORNERS=${fp.CORNERS?.GLOBAL?.dominant_contextual_side || 'N/D'} · Pattern=${dna.resultant_match_structure?.domination_pattern || 'N/D'}`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'Prior domicile (L4)', homeText: fmtMult(m.effectiveHome), awayText: 'N/A (HOME seul.)', globalText: null, unit: 'réf. 1.00' },
          { label: 'PPG équipe HOME (Dom / Ext)', homeText: `${getUnit(m.rawOperands?.home_ppg_home, 2)} / ${getUnit(m.rawOperands?.home_ppg_away, 2)}`, awayText: 'N/A (HOME seul.)', globalText: null, unit: 'pts/m' },
          { label: 'Avantage domicile ligue', homeText: null, awayText: null, globalText: getUnit(m.rawOperands?.league_home_advantage, 3), unit: 'ratio' }
        ],
        statContextIndicators: [
          { label: 'Dominance contextuelle', homeText: null, awayText: null, globalText: `SHOTS: ${fp.SHOTS?.GLOBAL?.dominant_contextual_side || '—'} · CORNERS: ${fp.CORNERS?.GLOBAL?.dominant_contextual_side || '—'}`, unit: '' },
          { label: 'Pattern global', homeText: null, awayText: null, globalText: dna.resultant_match_structure?.domination_pattern || '—', unit: '' }
        ]
      })
    },
    {
      mechanismId: 'match_openness',
      targets: ['Volumes bilatéraux', 'Fragmentation'],
      buildObservation: m =>
        `Index=${fmt(m.transformedScore?.match_openness_index, 2)} · z=${fmt(m.transformedScore?.match_openness_z_score, 2)} · Kill-Switch=${m.v9EffectiveValue?.kill_switch_active ? 'ACTIF' : 'INACTIF'}`,
      buildStatContext: () =>
        `Bilatéral >réf : [${(ss3gMatch.cross_market_signature?.global_bilateral_above_reference_families || []).join(', ') || 'aucun'}] · <réf : [${(ss3gMatch.cross_market_signature?.global_bilateral_below_reference_families || []).join(', ') || 'aucun'}]`,
      buildStructured: m => {
        const cornersProducer = ss3gMatch.statistical_model_diagnostic?.families?.CORNERS?.GLOBAL_AND_H2H?.effective_producer || '—';
        const above = (ss3gMatch.cross_market_signature?.global_bilateral_above_reference_families || []).join(', ') || 'aucun';
        const below = (ss3gMatch.cross_market_signature?.global_bilateral_below_reference_families || []).join(', ') || 'aucun';
        return {
          mechanismIndicators: [
            { label: 'xG pour (composante)', homeText: getUnit(m.rawOperands?.home_xg_for, 2), awayText: getUnit(m.rawOperands?.away_xg_for, 2), globalText: null, unit: 'xG/m' },
            { label: 'Indice d’ouverture / z-score', homeText: null, awayText: null, globalText: `${getUnit(m.transformedScore?.match_openness_index, 2)} · ${formatZScore(m.transformedScore?.match_openness_z_score, 2)}`, unit: 'indice · z' },
            { label: 'Kill-Switch', homeText: null, awayText: null, globalText: m.v9EffectiveValue?.kill_switch_active ? 'ACTIF' : 'Inactif', unit: '' }
          ],
          statContextIndicators: [
            { label: 'Bilatéral > réf.', homeText: null, awayText: null, globalText: above, unit: '' },
            { label: 'Bilatéral < réf.', homeText: null, awayText: null, globalText: below, unit: '' },
            { label: 'Producteur Corners Total', homeText: null, awayText: null, globalText: cornersProducer === 'FE001_PUBLISHED' ? 'FE-001 publié (ouverture active)' : cornersProducer, unit: '' }
          ]
        };
      }
    },
    {
      mechanismId: 'xpoints_trajectory',
      targets: ['Évolution récente', 'Saison'],
      buildObservation: m =>
        `Mult L4 H=${fmt(m.effectiveHome, 4)} / A=${fmt(m.effectiveAway, 4)} · Slope H=${fmt(m.rawOperands?.home_xpts_slope_l1, 3)} / A=${fmt(m.rawOperands?.away_xpts_slope_l1, 3)}`,
      buildStatContext: () =>
        `Forme L5 pts H=${cc.home?.form_last_5_pts ?? 'N/D'} (${cc.home?.raw_momentum_status || 'N/D'}) / A=${cc.away?.form_last_5_pts ?? 'N/D'} (${cc.away?.raw_momentum_status || 'N/D'})`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'Multiplicateur Goals L4', homeText: fmtMult(m.effectiveHome), awayText: fmtMult(m.effectiveAway), globalText: null, unit: 'réf. 1.00' },
          { label: 'Pente xPoints (L1)', homeText: getUnit(m.rawOperands?.home_xpts_slope_l1, 3), awayText: getUnit(m.rawOperands?.away_xpts_slope_l1, 3), globalText: null, unit: 'xPts/m' }
        ],
        statContextIndicators: [
          { label: 'Points L5 (Momentum)', homeText: cc.home?.form_last_5_pts != null ? `${cc.home.form_last_5_pts} pts · ${formatContextStatusLabel(cc.home.raw_momentum_status)}` : '—', awayText: cc.away?.form_last_5_pts != null ? `${cc.away.form_last_5_pts} pts · ${formatContextStatusLabel(cc.away.raw_momentum_status)}` : '—', globalText: null, unit: 'pts/5m' }
        ]
      })
    },
    {
      mechanismId: 'elo_and_opponent_quality',
      targets: ['Difficulté calendrier L5', 'Elo pré-match (MD-7)'],
      buildObservation: m =>
        `Elo H=${fmt(m.rawOperands?.home_elo, 0)} / A=${fmt(m.rawOperands?.away_elo, 0)} (Δ=${fmt(m.transformedScore?.elo_diff_home_minus_away, 1)}) · Opp Elo L5 H=${fmt(m.rawOperands?.home_opp_elo_l5, 0)} / A=${fmt(m.rawOperands?.away_opp_elo_l5, 0)}`,
      buildStatContext: () =>
        `MD-7 no_arbitrary_elo_correction_applied=${String(dna.team_contextual_regime?.HOME?.statistical_acceleration_and_schedule_md7?.no_arbitrary_elo_correction_applied ?? true)}`,
      buildStructured: m => {
        const noCorr = dna.team_contextual_regime?.HOME?.statistical_acceleration_and_schedule_md7?.no_arbitrary_elo_correction_applied ?? true;
        return {
          mechanismIndicators: [
            { label: 'Elo pré-match', homeText: getUnit(m.rawOperands?.home_elo, 0), awayText: getUnit(m.rawOperands?.away_elo, 0), globalText: null, unit: 'pts Elo' },
            { label: 'Elo moyen adversaires L5', homeText: getUnit(m.rawOperands?.home_opp_elo_l5, 0), awayText: getUnit(m.rawOperands?.away_opp_elo_l5, 0), globalText: null, unit: 'pts Elo' },
            { label: 'Écart Elo (H − A)', homeText: null, awayText: null, globalText: getUnit(m.transformedScore?.elo_diff_home_minus_away, 1), unit: 'pts Elo' }
          ],
          statContextIndicators: [
            { label: 'Correction Elo sur stats (MD-7)', homeText: null, awayText: null, globalText: noCorr ? 'Aucune correction Elo arbitraire appliquée' : 'Correction signalée', unit: '' }
          ]
        };
      }
    }
  ];

  const supplementarySpecs = [
    {
      mechanismId: 'justice_and_momentum',
      targets: ['xPoints Justice', 'Momentum L5', 'Tension 1X2'],
      buildObservation: m =>
        `Justice z H=${fmt(cc.home?.justice_z_score, 2)} / A=${fmt(cc.away?.justice_z_score, 2)} · Momentum H=${fmt(cc.home?.momentum_score, 2)} / A=${fmt(cc.away?.momentum_score, 2)}`,
      buildStatContext: () =>
        `Combo H=${cc.home?.canonical_15_combo || 'N/D'} / A=${cc.away?.canonical_15_combo || 'N/D'}`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'Statut Justice × Momentum', homeText: cc.home?.canonical_15_combo || '—', awayText: cc.away?.canonical_15_combo || '—', globalText: null, unit: '' },
          { label: 'Justice z-score', homeText: formatZScore(cc.home?.justice_z_score, 2), awayText: formatZScore(cc.away?.justice_z_score, 2), globalText: null, unit: 'z' },
          { label: 'Écart points (Justice gap)', homeText: isFiniteNum(cc.home?.justice_gap) ? `${cc.home.justice_gap > 0 ? '+' : ''}${cc.home.justice_gap.toFixed(2)}` : '—', awayText: isFiniteNum(cc.away?.justice_gap) ? `${cc.away.justice_gap > 0 ? '+' : ''}${cc.away.justice_gap.toFixed(2)}` : '—', globalText: null, unit: 'pts' },
          { label: 'Score Momentum / Points L5', homeText: `${getUnit(cc.home?.momentum_score, 2)} (${cc.home?.form_last_5_pts ?? '—'} pts)`, awayText: `${getUnit(cc.away?.momentum_score, 2)} (${cc.away?.form_last_5_pts ?? '—'} pts)`, globalText: null, unit: 'score · pts' }
        ],
        statContextIndicators: [
          { label: 'Tension nette brute / amortie', homeText: null, awayText: null, globalText: `${getUnit(m.transformedScore?.net_justice_tension_raw, 2)} / ${getUnit(m.transformedScore?.net_justice_tension_v9_damped, 3)}`, unit: '' },
          { label: 'Impact tension 1X2 (clippé)', homeText: null, awayText: null, globalText: getUnit(m.transformedScore?.net_justice_tension_v9_clipped, 5), unit: '' }
        ]
      })
    },
    {
      mechanismId: 'additional_tactical_and_l5_mechanisms',
      targets: ['Couplage SHOTS/SOT', 'Duels H2H', 'Activité défensive'],
      buildObservation: m =>
        `Shot log-gap=${fmt(m.transformedScore?.shot_volume_dominance_log_gap, 3)} · SOT log-gap=${fmt(m.transformedScore?.shots_on_target_log_gap, 3)} · Corner ratio=${fmt(m.transformedScore?.corner_control_ratio, 3)}`,
      buildStatContext: () =>
        `SOT couplé H=${fmt(fp.SOT?.orientations?.HOME?.unified?.coupled_expected_sot, 2)} / A=${fmt(fp.SOT?.orientations?.AWAY?.unified?.coupled_expected_sot, 2)}`,
      buildStructured: m => ({
        mechanismIndicators: [
          { label: 'Dégagements', homeText: getUnit(m.rawOperands?.home_clearances, 1), awayText: getUnit(m.rawOperands?.away_clearances, 1), globalText: null, unit: 'dég./m' },
          { label: 'Tacles / Interceptions', homeText: `${getUnit(m.rawOperands?.home_tackles, 1)} / ${getUnit(m.rawOperands?.home_interceptions, 1)}`, awayText: `${getUnit(m.rawOperands?.away_tackles, 1)} / ${getUnit(m.rawOperands?.away_interceptions, 1)}`, globalText: null, unit: 'act./m' },
          { label: 'Précision centres', homeText: getPctDirect(m.rawOperands?.home_cross_accuracy_pct, 1), awayText: getPctDirect(m.rawOperands?.away_cross_accuracy_pct, 1), globalText: null, unit: '%' },
          { label: 'Log-gap Shots / SOT (H2H)', homeText: null, awayText: null, globalText: `${getUnit(m.transformedScore?.shot_volume_dominance_log_gap, 3)} / ${getUnit(m.transformedScore?.shots_on_target_log_gap, 3)}`, unit: 'log-gap' },
          { label: 'Corner control ratio (H2H)', homeText: null, awayText: null, globalText: getUnit(m.transformedScore?.corner_control_ratio, 3), unit: 'ratio [0–1]' }
        ],
        statContextIndicators: [
          { label: 'SOT couplés attendus (MD-3)', homeText: getUnit(fp.SOT?.orientations?.HOME?.unified?.coupled_expected_sot, 2), awayText: getUnit(fp.SOT?.orientations?.AWAY?.unified?.coupled_expected_sot, 2), globalText: null, unit: 'sot/m' },
          { label: 'Régime SOT MD-3', homeText: formatSotRegimeShort('HOME'), awayText: formatSotRegimeShort('AWAY'), globalText: null, unit: '' }
        ]
      })
    }
  ];

  const materializeRow = sp => {
    const m = byId[sp.mechanismId];
    if (!m) return null;
    const sharedClusters = DEPENDENCY_CLUSTERS.filter(c => c.mechanisms.includes(sp.mechanismId));
    const structuredBody = sp.buildStructured(m);
    return {
      mechanismId: sp.mechanismId,
      targets: sp.targets,
      observation: sp.buildObservation(m),
      statContext: sp.buildStatContext(m),
      mechanicalRole: m.mechanicalRole,
      statsRoleState: m.statsRoleState,
      epistemic: m.epistemic,
      dependencies: m.dependencies,
      neutralizations: m.neutralizations || [],
      sharedClusterIds: sharedClusters.map(c => c.id),
      statisticalUtilityHypothesis: m.statisticalUtilityHypothesis,
      structured: {
        ...structuredBody,
        roleSummary: makeRoleSummary(m)
      }
    };
  };

  const rows = specs.map(materializeRow).filter(Boolean);
  const supplementaryRows = supplementarySpecs.map(materializeRow).filter(Boolean);
  const allRows = [...rows, ...supplementaryRows];
  const byRowId = new Map(allRows.map(r => [r.mechanismId, r]));

  const thematicBlocks = [
    {
      id: 'control_pressing',
      code: 'A',
      title: 'Contrôle territorial, Pressing & Circulation',
      mechanismIds: ['territorial_control', 'pressing', 'passing_proficiency']
    },
    {
      id: 'efficiency_coupling',
      code: 'B',
      title: 'Efficacité offensive & Couplage SHOTS / SOT',
      mechanismIds: ['wastefulness', 'conversion_mismatch', 'additional_tactical_and_l5_mechanisms']
    },
    {
      id: 'defense_openness',
      code: 'C',
      title: 'Structure défensive, Domicile & Ouverture',
      mechanismIds: ['defensive_shield', 'home_fortress', 'set_piece_mismatch', 'match_openness']
    },
    {
      id: 'context_schedule',
      code: 'D',
      title: 'Dynamique contextuelle & Calendrier',
      mechanismIds: ['justice_and_momentum', 'trg_quality', 'xpoints_trajectory', 'elo_and_opponent_quality']
    }
  ].map(blk => ({
    ...blk,
    rows: blk.mechanismIds.map(id => byRowId.get(id)).filter(Boolean)
  }));

  return {
    available: true,
    rows,
    supplementaryRows,
    allRows,
    thematicBlocks,
    dependencyClusters: DEPENDENCY_CLUSTERS,
    dependencyClustersGuard: DEPENDENCY_CLUSTERS_GUARD,
    epistemicGuard:
      'Confrontations exploratoires uniquement — ne constituent ni une preuve causale, ni une règle prédictive validée, ni des preuves indépendantes lorsque des primitives sont partagées.'
  };
}

/**
 * 4. Evidence Convergence Matrix (12 scopes × 12 observation dimensions).
 * Strictly preserves explicit reference hypotheses, limits, and dependencies — ZERO composite confidence score!
 */
export function buildEvidenceConvergenceMatrix(ss3gMatch, coreMatch = null, seriesV9State = null) {
  if (!ss3gMatch) {
    return {
      available: false,
      columns: EVIDENCE_OBSERVATION_COLUMNS,
      rows: [],
      guard:
        'Matrice descriptive d’observations sans score composite ni décompte arbitraire de cellules favorables.'
    };
  }

  const fp = ss3gMatch.family_primitives || {};
  const diagFams = ss3gMatch.statistical_model_diagnostic?.families || {};
  const fda = ss3gMatch.family_depth_arbitration || {};
  const dna = ss3gMatch.statistical_match_dna || {};
  const cc = ss3gMatch.contextual_confrontation || {};
  const sga = ss3gMatch.statistical_model_diagnostic?.signal_gate_audit?.families || {};
  const seriesComp = seriesV9State?.matched
    ? buildSeriesVsV9Comparison(seriesV9State, ss3gMatch)
    : null;

  const fmt = (v, d = 2) => (isFiniteNum(v) ? v.toFixed(d) : 'N/D');

  const rows = [];
  for (const fam of SS3G_FAMILIES) {
    const fPrim = fp[fam] || {};
    const fDiag = diagFams[fam] || {};
    const fDepth = fda[fam] || {};

    for (const scope of ['HOME', 'AWAY', 'GLOBAL']) {
      const cells = {};
      const isGlobal = scope === 'GLOBAL';
      const ori = !isGlobal ? fPrim.orientations?.[scope] || null : null;
      const u = ori?.unified || {};
      const sup = ori?.support || {};
      const sideDiag = !isGlobal ? fDiag[scope] || null : null;
      const ghDiag = fDiag.GLOBAL_AND_H2H || null;
      const depthSide = !isGlobal ? fDepth[scope] || null : null;
      const lowScope = scope.toLowerCase();
      const sideCtx = !isGlobal ? cc[lowScope] || null : null;
      const md7Side = !isGlobal
        ? dna.team_contextual_regime?.[scope]?.statistical_acceleration_and_schedule_md7?.families?.[fam] || null
        : null;
      const gateEntry = sga[fam]?.[scope] || null;
      const insufficientSupport = !isGlobal && ((sup.own_matches ?? 0) < 5 || (sup.adverse_matches ?? 0) < 5);

      // Col 1: Own Production
      if (isGlobal) {
        const g = fPrim.GLOBAL || {};
        const bUp = g.both_above_reference === true;
        const bDn = g.both_below_reference === true;
        cells.own_production = {
          state: bUp
            ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
            : bDn
              ? EVIDENCE_CELL_STATES.OPPOSITION
              : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
          shortText: bUp ? 'Bilat. > réf.' : bDn ? 'Bilat. < réf.' : 'Asym./Mixte',
          valueText: `Dominant: ${g.dominant_contextual_side || 'N/D'}`,
          referenceText: 'Références venue HOME & AWAY',
          hypothesisRef: 'Référence descriptive : production des deux équipes comparée à la référence venue (non un test statistique inférentiel).',
          producer: 'SS_RCS_PRIMITIVES',
          horizon: 'Saison Venue',
          limits: 'Le statut bilatéral reflète la co-orientation H & A ; ne préjuge pas d’un Over/Under validé.',
          dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
        };
      } else {
        const ownVal = fam === 'SOT' ? ori?.arms?.volume_carried_sot_md3?.own_direct_mean_sot : u.own_production;
        const refVal = fam === 'SOT' ? ori?.arms?.volume_carried_sot_md3?.direct_reference_mean_sot : u.venue_reference;
        if (insufficientSupport || !isFiniteNum(ownVal) || !isFiniteNum(refVal)) {
          cells.own_production = {
            state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
            shortText: 'Insuffisant',
            valueText: fmt(ownVal, 2),
            referenceText: fmt(refVal, 2),
            hypothesisRef: 'Référence descriptive : production propre comparée à la référence venue (comparaison descriptive, non testée inférentiellement).',
            producer: 'SS_RCS_PRIMITIVES',
            horizon: `Saison Venue ${scope} (n=${sup.own_matches ?? 0})`,
            limits: 'Support < 5 matchs ou opérande absent.',
            dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
          };
        } else {
          const delta = ownVal - refVal;
          cells.own_production = {
            state: delta > 0 ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT : delta < 0 ? EVIDENCE_CELL_STATES.OPPOSITION : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
            shortText: `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}`,
            valueText: `${fmt(ownVal, 2)} (n=${sup.own_matches})`,
            referenceText: `Réf. ${fmt(refVal, 2)}`,
            hypothesisRef: 'Référence descriptive : production propre vs référence venue (> réf. = au-dessus de la référence, < réf. = en dessous ; non un test statistique).',
            producer: fam === 'SOT' ? 'SS_RCS_MD3_DIRECT_SOT' : 'SS_RCS_PRIMITIVES',
            horizon: `Saison Venue ${scope}`,
            limits: 'Moyenne saisonnière brute sur lieu courant.',
            dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
          };
        }
      }

      // Col 2: Opponent Concessions
      if (isGlobal) {
        cells.opponent_concessions = {
          state: EVIDENCE_CELL_STATES.NON_COMPARABLE,
          shortText: 'Scope équipe',
          valueText: 'Défini par équipe (miroir)',
          referenceText: '—',
          hypothesisRef: 'Les concessions miroir s’évaluent par côté orienté (HOME vs AWAY).',
          producer: 'SS_RCS_PRIMITIVES',
          horizon: 'Saison Venue',
          limits: 'Non agrégé directement au scope GLOBAL sans passer par l’interaction L3.',
          dependencyNote: null
        };
      } else {
        const advInc = u.adverse_increment;
        const oppC = fam === 'SOT' ? ori?.arms?.volume_carried_sot_md3?.adverse_direct_conceded_mean_sot : u.opponent_concessions;
        if (insufficientSupport || !isFiniteNum(advInc)) {
          cells.opponent_concessions = {
            state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
            shortText: 'Insuffisant',
            valueText: fmt(oppC, 2),
            referenceText: 'Δ adv. N/D',
            hypothesisRef: 'Référence descriptive : incrément adverse nul (= 0) ; comparaison descriptive non inférentielle.',
            producer: 'SS_RCS_PRIMITIVES',
            horizon: `Saison Venue adv. (n=${sup.adverse_matches ?? 0})`,
            limits: 'Support adverse < 5 ou opérande absent.',
            dependencyNote: null
          };
        } else {
          cells.opponent_concessions = {
            state: advInc > 0 ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT : advInc < 0 ? EVIDENCE_CELL_STATES.OPPOSITION : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
            shortText: advInc > 0 ? `▲ +${advInc.toFixed(2)}` : advInc < 0 ? `▼ ${advInc.toFixed(2)}` : '0.00',
            valueText: `Conc. adv. ${fmt(oppC, 2)} (inc. ${advInc >= 0 ? '+' : ''}${advInc.toFixed(2)})`,
            referenceText: `Réf. ${fmt(u.venue_reference, 2)}`,
            hypothesisRef: 'Référence descriptive : incrément adverse nul (> 0 = amplification descriptive, < 0 = résistance ; non un test statistique).',
            producer: 'SS_RCS_PRIMITIVES',
            horizon: `Saison Venue adverse (n=${sup.adverse_matches})`,
            limits: 'Incrément descriptif ; un incrément négatif n’annule pas automatiquement une forte production propre.',
            dependencyNote: null
          };
        }
      }

      // Col 3: Recent Dynamics L5 (MD-7)
      if (isGlobal) {
        cells.recent_dynamics = {
          state: EVIDENCE_CELL_STATES.NON_COMPARABLE,
          shortText: 'L5 par équipe',
          valueText: 'Fenêtre L5 mixte équipe',
          referenceText: '—',
          hypothesisRef: 'Accélération L5 vs Saison Venue définie par équipe (MD-7).',
          producer: 'FE_TEAMS_AGG_L5 / MD-7',
          horizon: 'TARGET_LEAGUE_L5_MIXED_VENUE',
          limits: 'L5 mixte (domicile + extérieur) non directement homogène à Saison Venue.',
          dependencyNote: null
        };
      } else {
        const wma = md7Side?.wma_league_l5 ?? sideDiag?.source_production?.recent_l5_production?.wma_league_l5;
        const slope = md7Side?.slope_league_robust ?? sideDiag?.source_production?.recent_l5_production?.slope_league_robust;
        const seasonMean = sideDiag?.source_production?.raw_venue_mean;
        if (!isFiniteNum(wma)) {
          cells.recent_dynamics = {
            state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
            shortText: 'N/D',
            valueText: 'L5 absent',
            referenceText: fmt(seasonMean, 2),
            hypothesisRef: 'Référence descriptive : L5 WMA comparée à la moyenne saison venue (fenêtres distinctes, aucun seuil inventé).',
            producer: 'FE_TEAMS_AGG_L5',
            horizon: 'TARGET_LEAGUE_L5_MIXED_VENUE',
            limits: 'Opérande L5 indisponible.',
            dependencyNote: null
          };
        } else {
          const diff = isFiniteNum(seasonMean) ? wma - seasonMean : null;
          cells.recent_dynamics = {
            state: diff === null ? EVIDENCE_CELL_STATES.MIXED_CONTEXT : diff > 0 ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT : diff < 0 ? EVIDENCE_CELL_STATES.OPPOSITION : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
            shortText: `${wma.toFixed(1)} (${isFiniteNum(slope) ? (slope >= 0 ? '+' : '') + slope.toFixed(2) : '—'})`,
            valueText: `WMA L5=${wma.toFixed(2)} · pente=${fmt(slope, 2)}`,
            referenceText: `Saison venue=${fmt(seasonMean, 2)}`,
            hypothesisRef: 'Comparaison descriptive stricte par signe (WMA L5 mixte vs Saison Venue, sans seuil arbitraire ni test statistique).',
            producer: 'FE_TEAMS_AGG_L5 / MD-7',
            horizon: 'TARGET_LEAGUE_L5_MIXED_VENUE',
            limits: 'Fenêtre L5 mixte (tous lieux) vs Saison sur lieu spécifique : différence de périmètre explicite.',
            dependencyNote: null
          };
        }
      }

      // Col 4: Historical Distributions (q20/q50/q80)
      if (isGlobal) {
        cells.historical_distribution = {
          state: EVIDENCE_CELL_STATES.NON_COMPARABLE,
          shortText: 'Par équipe',
          valueText: 'Quantiles q20/q50/q80 par côté',
          referenceText: '—',
          hypothesisRef: 'Quantiles historiques calculés par équipe sur lieu.',
          producer: 'SS_RCS_QUANTILES',
          horizon: 'Saison Venue',
          limits: 'Non des intervalles de confiance prédictifs.',
          dependencyNote: null
        };
      } else {
        const q = ori?.own_venue_quantiles;
        const refVal = u.venue_reference;
        if (!q || !isFiniteNum(q.q50)) {
          cells.historical_distribution = {
            state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
            shortText: 'N/D',
            valueText: 'Quantiles absents',
            referenceText: fmt(refVal, 2),
            hypothesisRef: 'Référence descriptive : médiane empirique q50 comparée à la référence venue.',
            producer: 'SS_RCS_QUANTILES',
            horizon: `Saison Venue ${scope}`,
            limits: 'Échantillon insuffisant.',
            dependencyNote: null
          };
        } else {
          const above = isFiniteNum(refVal) && q.q50 > refVal;
          const below = isFiniteNum(refVal) && q.q50 < refVal;
          cells.historical_distribution = {
            state: above ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT : below ? EVIDENCE_CELL_STATES.OPPOSITION : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
            shortText: `${fmt(q.q20, 1)} / ${fmt(q.q50, 1)} / ${fmt(q.q80, 1)}`,
            valueText: `q20=${fmt(q.q20, 1)} · q50=${fmt(q.q50, 1)} · q80=${fmt(q.q80, 1)}`,
            referenceText: `Réf. ${fmt(refVal, 2)}`,
            hypothesisRef: 'Position descriptive de la médiane empirique q50 par rapport à la référence venue (non un test statistique).',
            producer: 'SS_RCS_QUANTILES',
            horizon: `Saison Venue ${scope}`,
            limits: 'Quantiles historiques empiriques — jamais un intervalle de confiance prédictif.',
            dependencyNote: null
          };
        }
      }

      // Col 5: Contextual Estimator
      if (isGlobal) {
        const gCtx = ghDiag?.ss_rcs_global_confrontation?.contextual_total_estimator;
        const gRef = ghDiag?.reference_anchor;
        if (!isFiniteNum(gCtx)) {
          cells.contextual_estimator = {
            state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
            shortText: 'N/D',
            valueText: 'Absent',
            referenceText: fmt(gRef, 2),
            hypothesisRef: 'Référence descriptive : estimateur global comparé à l’ancre de référence.',
            producer: 'SS_RCS_CONTEXTUAL',
            horizon: 'Pré-match',
            limits: 'Estimateur global indisponible.',
            dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
          };
        } else {
          const st = isFiniteNum(gRef)
            ? gCtx > gRef
              ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
              : gCtx < gRef
                ? EVIDENCE_CELL_STATES.OPPOSITION
                : EVIDENCE_CELL_STATES.MIXED_CONTEXT
            : EVIDENCE_CELL_STATES.MIXED_CONTEXT;
          cells.contextual_estimator = {
            state: st,
            shortText: `${gCtx.toFixed(1)}`,
            valueText: `Ctx global=${gCtx.toFixed(2)}`,
            referenceText: `Réf. ${fmt(gRef, 2)}`,
            hypothesisRef: 'Position descriptive de l’estimateur contextuel global face à la référence (non un test statistique).',
            producer: 'SS_RCS_CONTEXTUAL',
            horizon: 'Pré-match',
            limits: 'Un écart vs B1 est un désaccord d’estimateurs, non une preuve d’edge.',
            dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
          };
        }
      } else {
        const ctxVal = fam === 'SOT' ? u.coupled_expected_sot : u.contextual_estimator;
        const ratio = u.contextual_over_reference;
        if (!isFiniteNum(ctxVal) || !isFiniteNum(ratio)) {
          cells.contextual_estimator = {
            state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
            shortText: 'N/D',
            valueText: fmt(ctxVal, 2),
            referenceText: 'Ratio N/D',
            hypothesisRef: 'Référence descriptive : ratio contextuel/référence comparé à 1.00×.',
            producer: 'SS_RCS_CONTEXTUAL',
            horizon: 'Pré-match',
            limits: 'Estimateur ou référence indisponible.',
            dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
          };
        } else {
          cells.contextual_estimator = {
            state: fam === 'SOT'
              ? EVIDENCE_CELL_STATES.INFORMATIONAL_DEPENDENCY
              : ratio > 1.0
                ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
                : ratio < 1.0
                  ? EVIDENCE_CELL_STATES.OPPOSITION
                  : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
            shortText: `${ctxVal.toFixed(1)} (${ratio.toFixed(2)}×)`,
            valueText: `${fam === 'SOT' ? 'SOT couplé' : 'Ctx'}=${ctxVal.toFixed(2)} (${ratio.toFixed(2)}× réf.)`,
            referenceText: `Réf. ${fmt(u.venue_reference, 2)}`,
            hypothesisRef: 'Référence descriptive stricte : ratio contextuel / référence = 1.00× (sans seuil arbitraire ni test statistique).',
            producer: 'SS_RCS_CONTEXTUAL',
            horizon: 'Pré-match',
            limits: fam === 'SOT' ? 'Couplé à l’exposition SHOTS (SHOTS_SOT_COUPLED) — ne pas compter indépendamment de SHOTS.' : 'Estimateur descriptif non calibré.',
            dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
          };
        }
      }

      // Col 6: Native B1 Lambda / Published Total
      if (isGlobal) {
        const pubLam = ghDiag?.published_lambda;
        const line = ghDiag?.event_line;
        const prod = ghDiag?.effective_producer || 'N/D';
        cells.native_b1_lambda = {
          state: !isFiniteNum(pubLam)
            ? EVIDENCE_CELL_STATES.INSUFFICIENT_DATA
            : isFiniteNum(line) && pubLam > line
              ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
              : isFiniteNum(line) && pubLam < line
                ? EVIDENCE_CELL_STATES.OPPOSITION
                : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
          shortText: `${fmt(pubLam, 2)} (${prod === 'FE001_PUBLISHED' ? 'FE' : 'B1'})`,
          valueText: `λ publié=${fmt(pubLam, 2)} · prod=${prod}`,
          referenceText: `Ligne=${fmt(line, 1)} · Réf=${fmt(ghDiag?.reference_anchor, 1)}`,
          hypothesisRef: 'Position du λ publié face à la ligne publiée.',
          producer: prod,
          horizon: 'Pré-match natif',
          limits: 'Lambda natif strictement conservé sans ajustement Goals L4.',
          dependencyNote: null
        };
      } else {
        const b1 = sideDiag?.lambda_and_compression_md1?.lambda_published_team_b1;
        const anc = sideDiag?.anchors_and_standardization?.league_mean_anchor;
        const sat = Boolean(sideDiag?.anchors_and_standardization?.saturation_cap_hit);
        cells.native_b1_lambda = {
          state: !isFiniteNum(b1)
            ? EVIDENCE_CELL_STATES.INSUFFICIENT_DATA
            : isFiniteNum(anc) && b1 > anc
              ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
              : isFiniteNum(anc) && b1 < anc
                ? EVIDENCE_CELL_STATES.OPPOSITION
                : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
          shortText: `${fmt(b1, 2)}${sat ? ' [Cap]' : ''}`,
          valueText: `λ B1=${fmt(b1, 2)} (ancre=${fmt(anc, 2)})`,
          referenceText: `Ancre ligue=${fmt(anc, 2)}`,
          hypothesisRef: 'Position du λ natif Team B1 par rapport à league_mean_anchor.',
          producer: 'V9_TEAM_B1 (INTERNAL_RESEARCH_ONLY)',
          horizon: 'Pré-match natif',
          limits: sat ? 'Saturation cap ±2.0 atteinte (alerte diagnostique MD-1, non une contradiction).' : 'Lambda natif non modifié.',
          dependencyNote: null
        };
      }

      // Col 7: Published Probabilities & 5B Depth
      if (isGlobal) {
        const pOver = ghDiag?.published_probability_over;
        const h2hFav = ghDiag?.h2h_diagnostic?.favored_side;
        const ctxDom = fPrim.GLOBAL?.dominant_contextual_side;
        const h2hConflict = Boolean(h2hFav && ctxDom && h2hFav !== ctxDom);
        cells.published_probabilities = {
          state: h2hConflict
            ? EVIDENCE_CELL_STATES.DOCUMENTED_CONTRADICTION
            : !isFiniteNum(pOver)
              ? EVIDENCE_CELL_STATES.INSUFFICIENT_DATA
              : pOver >= 0.5
                ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
                : EVIDENCE_CELL_STATES.OPPOSITION,
          shortText: h2hConflict
            ? `H2H ≠ Ctx`
            : isFiniteNum(pOver)
              ? `P(O)=${(pOver * 100).toFixed(0)}%`
              : 'N/D',
          valueText: `P(Over ${fmt(ghDiag?.event_line, 1)})=${isFiniteNum(pOver) ? (pOver * 100).toFixed(1) + '%' : 'N/D'} · H2H=${h2hFav || (fam === 'THROWS' ? 'NON PRODUIT' : 'N/D')}`,
          referenceText: 'Seuil descriptif 50% (non décisionnel)',
          hypothesisRef: 'Probabilité publiée Over sur la ligne officielle + cohérence directionnelle H2H vs contextuel.',
          producer: ghDiag?.effective_producer || 'V9_B1',
          horizon: 'Pré-match natif',
          limits: fam === 'THROWS' ? 'H2H Throws non produit par V9.' : 'Modèle H2H binaire sans modélisation des égalités.',
          dependencyNote: null
        };
      } else {
        const regime = depthSide?.expression_regime || 'INSUFFICIENT_EVIDENCE';
        const mixed = depthSide?.simultaneous_over_under_lines || [];
        const matContra = [
          ...(depthSide?.OVER?.comparator_5b_experimental?.material_contradiction_lines || []),
          ...(depthSide?.UNDER?.comparator_5b_experimental?.material_contradiction_lines || [])
        ];
        const cellState =
          regime === 'CONTRADICTION' || matContra.length > 0
            ? EVIDENCE_CELL_STATES.DOCUMENTED_CONTRADICTION
            : regime === 'MIXED_EVIDENCE' || mixed.length > 0
              ? EVIDENCE_CELL_STATES.MIXED_CONTEXT
              : regime === 'EXPANSION' || regime === 'CAPPING'
                ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
                : regime === 'SUPPRESSION'
                  ? EVIDENCE_CELL_STATES.OPPOSITION
                  : EVIDENCE_CELL_STATES.INSUFFICIENT_DATA;
        cells.published_probabilities = {
          state: cellState,
          shortText: regime === 'MIXED_EVIDENCE' ? `Mixte (${mixed.length})` : regime === 'CONTRADICTION' ? `Contra (${matContra.length})` : regime,
          valueText: `Régime 5B: ${regime} · O compat=[${(depthSide?.OVER?.comparator_5b_experimental?.compatible_lines_all || []).join(', ')}] · U compat=[${(depthSide?.UNDER?.comparator_5b_experimental?.compatible_lines_all || []).join(', ')}]`,
          referenceText: 'EXP-EXIST-3 (4 / 5A / 5B expérimental)',
          hypothesisRef: 'Arbitrage de profondeur pré-match 4/5A/5B sans veto automatique.',
          producer: 'SS3G_FAMILY_DEPTH_ARBITRATION (5B EXPERIMENTAL)',
          horizon: 'Pré-match',
          limits: '5B est expérimental, non confirmatoire et non décisionnel.',
          dependencyNote: null
        };
      }

      // Col 8: Series vs V9 (On-Demand)
      if (isGlobal) {
        cells.series_vs_v9 = {
          state: EVIDENCE_CELL_STATES.NON_COMPARABLE,
          shortText: 'Équipe seul.',
          valueText: 'Series↔V9 couvre uniquement TEAM_* (HOME / AWAY)',
          referenceText: '—',
          hypothesisRef: 'Comparaison sur événements compatibles TEAM_* uniquement.',
          producer: 'series_v9_diagnostic/1.0',
          horizon: '5–10 derniers matchs',
          limits: 'Aucun appariement Match Total dans series_v9_diagnostic.',
          dependencyNote: null
        };
      } else if (!seriesV9State || seriesV9State.status === 'IDLE' || seriesV9State.status === 'LOADING') {
        cells.series_vs_v9 = {
          state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
          shortText: seriesV9State?.status === 'LOADING' ? 'Charg…' : 'À la demande',
          valueText: seriesV9State?.status === 'LOADING' ? 'Chargement en cours' : 'Non encore chargé (ouvrir onglet Series vs V9 ou bouton Charger)',
          referenceText: '—',
          hypothesisRef: 'Chargement différé à la demande sur événements compatibles.',
          producer: 'series_v9_diagnostic/1.0',
          horizon: '5–10 matchs (PIT_UNVERIFIED)',
          limits: 'Chargé strictement à la demande pour préserver le budget initial.',
          dependencyNote: null
        };
      } else if (!seriesV9State.matched || !seriesComp) {
        cells.series_vs_v9 = {
          state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
          shortText: seriesV9State.status || 'Indisp.',
          valueText: seriesV9State.reason || 'Indisponible pour cette rencontre',
          referenceText: '—',
          hypothesisRef: 'Appariement fail-closed Series↔V9.',
          producer: 'series_v9_diagnostic/1.0',
          horizon: 'PIT_UNVERIFIED',
          limits: seriesV9State.reason || 'Source indisponible.',
          dependencyNote: null
        };
      } else {
        const matchingRows = seriesComp.rows.filter(
          r => r.family === fam && r.fixtureSide === scope && r.role === 'TARGET_OWN_COUNTS' && r.trendAvailable
        );
        if (matchingRows.length === 0) {
          cells.series_vs_v9 = {
            state: EVIDENCE_CELL_STATES.INSUFFICIENT_DATA,
            shortText: '0 tend. qual.',
            valueText: 'Aucune tendance qualifiée (≥70%) sur les lignes communes',
            referenceText: 'Seuil descriptif Series ≥70%',
            hypothesisRef: 'Comparaison sur événements compatibles même famille/ligne/direction.',
            producer: 'series_v9_diagnostic/1.0',
            horizon: '5–10 matchs (PIT_UNVERIFIED)',
            limits: 'Absence de tendance qualifiée ≠ absence de probabilité V9.',
            dependencyNote: null
          };
        } else {
          const dirs = new Set(matchingRows.map(r => r.direction));
          const maxGapRow = matchingRows.reduce((best, r) =>
            Math.abs(r.gapPp ?? 0) > Math.abs(best.gapPp ?? 0) ? r : best
          );
          const hasBothDirs = dirs.size > 1;
          cells.series_vs_v9 = {
            state: hasBothDirs
              ? EVIDENCE_CELL_STATES.MIXED_CONTEXT
              : maxGapRow.direction === 'OVER'
                ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
                : EVIDENCE_CELL_STATES.OPPOSITION,
            shortText: `${maxGapRow.direction[0]} ${maxGapRow.line} (${maxGapRow.gapPp >= 0 ? '+' : ''}${maxGapRow.gapPp.toFixed(0)}pp)`,
            valueText: `${matchingRows.length} tendance(s) qualifiée(s) · écart max ${maxGapRow.direction} ${maxGapRow.line}: Hist ${(maxGapRow.historicalFreq * 100).toFixed(0)}% vs V9 ${(maxGapRow.nativeProb * 100).toFixed(1)}% (${maxGapRow.successes}/${maxGapRow.window}, ${maxGapRow.historyScope})`,
            referenceText: 'Événement identique même ligne & direction',
            hypothesisRef: 'Écart descriptif fréquence historique − probabilité native V9 (non preuve de sous-estimation).',
            producer: 'series_v9_diagnostic/1.0',
            horizon: `${maxGapRow.historyScope} (PIT_UNVERIFIED)`,
            limits: 'Une fréquence historique supérieure à P_V9 ne prouve jamais une sous-estimation prédictive.',
            dependencyNote: null
          };
        }
      }

      // Col 9: MD-1 to MD-7 Diagnostics
      if (isGlobal) {
        const md2 = ss3gMatch.conditional_expressions?.families?.[fam]?.match_total_expression?.asymmetric_cancellation_md2;
        const isCancel = Boolean(md2?.is_substantive_asymmetric_cancellation);
        cells.md_diagnostics = {
          state: isCancel ? EVIDENCE_CELL_STATES.DOCUMENTED_CONTRADICTION : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
          shortText: isCancel ? `MD-2 ${(md2.cancellation_rate * 100).toFixed(0)}%` : 'MD-2 Ras',
          valueText: isCancel
            ? `Annulation asymétrique substantielle (${(md2.cancellation_rate * 100).toFixed(1)}%) : H=${fmt(md2.signed_delta_home, 1)} / A=${fmt(md2.signed_delta_away, 1)}`
            : `Taux d’annulation MD-2 = ${isFiniteNum(md2?.cancellation_rate) ? (md2.cancellation_rate * 100).toFixed(0) + '%' : 'N/D'}`,
          referenceText: `Seuil amplitude=${fmt(md2?.amplitude_substantive_threshold, 1)}`,
          hypothesisRef: 'Détection d’annulation bilatérale dans le Total du match (MD-2).',
          producer: 'SS3G_MODEL_DIAGNOSTIC (MD-2)',
          horizon: 'Pré-match',
          limits: 'Annulation structurelle distincte des écarts de réconciliation numérique Team vs Total.',
          dependencyNote: null
        };
      } else {
        const sat = Boolean(sideDiag?.anchors_and_standardization?.saturation_cap_hit);
        const fb = Boolean(sideDiag?.source_production?.fallback_to_mean_applied);
        const sotReg = fam === 'SOT' ? ori?.arms?.volume_carried_sot_md3?.sot_regime : null;
        cells.md_diagnostics = {
          state: fam === 'SOT'
            ? EVIDENCE_CELL_STATES.INFORMATIONAL_DEPENDENCY
            : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
          shortText: sat ? 'MD-1 Cap ±2' : fb ? 'Repli moy.' : sotReg ? 'MD-3 SOT' : 'Nominal',
          valueText: `MD-1 compression=${sideDiag?.lambda_and_compression_md1?.compression_regime || 'N/D'}${sat ? ' · CAP SATURÉ' : ''}${sotReg ? ` · MD-3=${sotReg}` : ''}`,
          referenceText: `Rétention=${isFiniteNum(sideDiag?.lambda_and_compression_md1?.deviation_retention_ratio) ? (sideDiag.lambda_and_compression_md1.deviation_retention_ratio * 100).toFixed(0) + '%' : sideDiag?.lambda_and_compression_md1?.deviation_retention_status || 'N/D'}`,
          hypothesisRef: 'État diagnostique structurel MD-1..MD-7 (l’absence de saturation n’est ni un soutien directionnel ni une confirmation prédictive).',
          producer: 'SS3G_MODEL_DIAGNOSTIC (MD-1..MD-7)',
          horizon: 'Pré-match',
          limits: 'Cap mathématique ≠ plafond physique ; état nominal ≠ preuve directionnelle.',
          dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED (MD-3)' : null
        };
      }

      // Col 10: Native Mechanisms (Goals L4 / Tactical — strictly NON_COMPARABLE to B1 stats multipliers!
      // Exception FE-001 Corners concerns ONLY match_openness inside GLM Corners, NEVER the 13 other Goals L4 mechanisms!)
      const cornersFe001 = fam === 'CORNERS' && ghDiag?.effective_producer === 'FE001_PUBLISHED';
      cells.native_mechanisms = {
        state: cornersFe001 && isGlobal
          ? EVIDENCE_CELL_STATES.INFORMATIONAL_DEPENDENCY
          : EVIDENCE_CELL_STATES.NON_COMPARABLE,
        shortText: cornersFe001 && isGlobal ? 'FE-001 Open. seul' : 'Goals L4 seul.',
        valueText: cornersFe001 && isGlobal
          ? 'Exception bornée : seul match_openness intervient dans le GLM Corners FE-001 ; les 13 autres mécanismes Goals L4 restent strictement NON_APPLICABLE.'
          : 'Multiplicateurs Goals L4 (TRG, Press, Conv, SP, Traj, Fortress) non appliqués aux lambdas statistiques B1.',
        referenceText: 'Isolation stricte Goals L4 / L3 AUC vs Stats B1',
        hypothesisRef: 'Séparation stricte : l’exception FE-001 Corners est strictement limitée à match_openness et ne rend pas applicables ni comparables les autres mécanismes Goals L4.',
        producer: 'V9_L4_GOALS / SS3G_INVENTORY',
        horizon: 'Pré-match',
        limits: 'Usage exploratoire et comparatif uniquement ; ne constitue pas un soutien directionnel.',
        dependencyNote: cornersFe001 && isGlobal ? 'FE-001 Corners utilise match_openness uniquement (autres Goals L4 exclus)' : 'Partage FCR (Territorial/Pressing/Wastefulness)'
      };

      // Col 11: Justice × Momentum
      if (isGlobal) {
        const tRaw = cc.net_justice_tension_raw;
        cells.justice_momentum = {
          state: isFiniteNum(tRaw) && Math.abs(tRaw) >= 6 ? EVIDENCE_CELL_STATES.MIXED_CONTEXT : EVIDENCE_CELL_STATES.NON_COMPARABLE,
          shortText: isFiniteNum(tRaw) ? `Tens. ${tRaw >= 0 ? '+' : ''}${tRaw.toFixed(1)}` : 'N/D',
          valueText: `Net Justice Tension raw=${fmt(tRaw, 2)} (V9 damped=${fmt(cc.net_justice_tension_v9_damped, 2)})`,
          referenceText: 'Tension contextuelle 1X2 (non veto stats)',
          hypothesisRef: 'Contexte global Justice × Momentum des deux équipes.',
          producer: 'FE_CONTEXT_MASTER / V9',
          horizon: 'Saison + L5',
          limits: 'Aucun statut contextuel isolé n’implique automatiquement une instabilité ou un veto.',
          dependencyNote: 'Couplé à TRG Quality & xPoints Trajectory'
        };
      } else {
        const fbZero = Boolean(sideCtx?.is_fallback_zero_justice || sideCtx?.is_fallback_zero_momentum);
        const nonCanon = sideCtx?.is_canonical_15_combo === false;
        cells.justice_momentum = {
          state: fbZero || nonCanon
            ? EVIDENCE_CELL_STATES.INSUFFICIENT_DATA
            : EVIDENCE_CELL_STATES.INFORMATIONAL_DEPENDENCY,
          shortText: `${sideCtx?.raw_justice_status || 'N/D'}·${sideCtx?.raw_momentum_status || 'N/D'}`,
          valueText: `Combo=${sideCtx?.canonical_15_combo || sideCtx?.raw_justice_status || 'N/D'} · Jz=${fmt(sideCtx?.justice_z_score, 2)} · L5=${sideCtx?.form_last_5_pts ?? 'N/D'} pts`,
          referenceText: '15 combos canoniques FE (non veto)',
          hypothesisRef: 'Régime contextuel descriptif — partagé avec TRG Quality (ne pas double-compter).',
          producer: 'FE_CONTEXT_MASTER',
          horizon: 'Saison + L5',
          limits: fbZero ? 'Zéro de repli détecté (non neutre observé).' : nonCanon ? 'Statut hors 15 combos préservé verbatim.' : 'Contexte descriptif uniquement.',
          dependencyNote: 'Couplé à TRG Quality & xPoints Trajectory'
        };
      }

      // Col 12: Signals & Structures SS-3G
      const grad = gateEntry?.graduation_level || 'L0_ORDINARY';
      const mTag = gateEntry?.mechanism_tag || '—';
      const isSupp = mTag.includes('SUPPRESSION') || mTag.includes('COMPRESSION') || mTag.includes('LOW_ABSOLUTE');
      const isExp = mTag.includes('EXPANSION') || mTag.includes('SURGE') || mTag.includes('REMARKABLE');
      const isCancel = mTag.includes('CANCELLATION');
      cells.signals_structures = {
        state: grad === 'INSUFFICIENT_EVIDENCE'
          ? EVIDENCE_CELL_STATES.INSUFFICIENT_DATA
          : isCancel
            ? EVIDENCE_CELL_STATES.DOCUMENTED_CONTRADICTION
            : fam === 'SOT' && (grad === 'L2_CANDIDATE_SUPER_SIGNAL' || grad === 'L1_REMARKABLE_STRUCTURE')
              ? EVIDENCE_CELL_STATES.INFORMATIONAL_DEPENDENCY
              : isExp
                ? EVIDENCE_CELL_STATES.DESCRIPTIVE_SUPPORT
                : isSupp
                  ? EVIDENCE_CELL_STATES.OPPOSITION
                  : EVIDENCE_CELL_STATES.MIXED_CONTEXT,
        shortText: grad === 'L2_CANDIDATE_SUPER_SIGNAL' ? 'L2 Cand.' : grad === 'L1_REMARKABLE_STRUCTURE' ? 'L1 Rem.' : grad === 'L3_QUALIFIED_SUPER_SIGNAL' ? 'L3 Qual.' : 'L0 Ord.',
        valueText: `${grad} · ${mTag} (rang=${fmt(gateEntry?.empirical_rank ?? gateEntry?.coupled_empirical_rank ?? gateEntry?.paired_reference_rank, 2)})`,
        referenceText: 'Graduation SS-3G (L2 non validé, L3=0 sur bundle réf.)',
        hypothesisRef: gateEntry?.rationale || gateEntry?.reason || 'Audit signal_gate_audit.',
        producer: 'SS3G_SIGNAL_GATE_AUDIT',
        horizon: 'Pré-match Shadow',
        limits: 'ANALYTICAL_SHADOW · NOT_CONFIRMATORY · decision_effect=NONE.',
        dependencyNote: fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : null
      };

      rows.push({
        id: `${fam}_${scope}`,
        family: fam,
        scope,
        coupledDomain: fam === 'SHOTS' || fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : fam,
        cells
      });
    }
  }

  return {
    available: true,
    columns: EVIDENCE_OBSERVATION_COLUMNS,
    rows,
    guard:
      'Matrice comparative descriptive sans score composite de confiance ni décompte arbitraire de cellules favorables. Chaque cellule expose son hypothèse de référence, son producteur, son horizon et ses limites.'
  };
}

/**
 * 5. Cross-Family Intelligence (P0).
 * Preserves `distinct_family_domains` including `SHOTS_SOT_COUPLED`, separating SHOTS and SOT visually
 * while preventing counting them as two independent proofs.
 */
export function buildCrossFamilyIntelligence(ss3gMatch) {
  if (!ss3gMatch) {
    return {
      available: false,
      dominationPattern: null,
      dominantSides: {},
      shotsSotGuard: '',
      sideMatrices: { HOME: [], AWAY: [] },
      simultaneousPatterns: {},
      globalStructures: {},
      crossFamilySignals: [],
      relationGrid: []
    };
  }

  const cms = ss3gMatch.cross_market_signature || {};
  const fp = ss3gMatch.family_primitives || {};
  const dna = ss3gMatch.statistical_match_dna || {};
  const l4 = dna.resultant_match_structure || {};
  const enriched = Array.isArray(ss3gMatch.super_signals_enriched) ? ss3gMatch.super_signals_enriched : [];

  const sideMatrices = { HOME: [], AWAY: [] };
  const simultaneousPatterns = {
    HOME: { expansions: [], suppressions: [], divergences: [], distinctExpansionDomains: [], distinctSuppressionDomains: [] },
    AWAY: { expansions: [], suppressions: [], divergences: [], distinctExpansionDomains: [], distinctSuppressionDomains: [] }
  };

  const toDistinctDomains = famList => {
    const out = [];
    if (famList.includes('SHOTS') || famList.includes('SOT')) out.push('SHOTS_SOT_COUPLED');
    if (famList.includes('CORNERS')) out.push('CORNERS');
    if (famList.includes('THROWS')) out.push('THROWS');
    return out;
  };

  for (const side of ['HOME', 'AWAY']) {
    for (const fam of SS3G_FAMILIES) {
      const entry = cms.orientations?.[side]?.[fam] || {};
      const domain = fam === 'SHOTS' || fam === 'SOT' ? 'SHOTS_SOT_COUPLED' : fam;
      sideMatrices[side].push({
        family: fam,
        domain,
        isCoupledShotsSot: domain === 'SHOTS_SOT_COUPLED',
        mechanismTag: entry.mechanism_tag || '—',
        expansionLike: Boolean(entry.expansion_like),
        suppressionLike: Boolean(entry.suppression_like),
        remarkableExpansion: Boolean(entry.remarkable_expansion),
        remarkableSuppression: Boolean(entry.remarkable_suppression),
        remarkableDivergence: Boolean(entry.remarkable_divergence),
        contextualOverReference: isFiniteNum(entry.contextual_over_reference) ? entry.contextual_over_reference : null,
        adverseIncrement: isFiniteNum(entry.adverse_increment) ? entry.adverse_increment : null,
        empiricalRank: isFiniteNum(entry.empirical_rank) ? entry.empirical_rank : null,
        estimatorDisagreementVsB1: isFiniteNum(entry.estimator_disagreement_vs_b1) ? entry.estimator_disagreement_vs_b1 : null,
        slice1LegacySotTag: entry.slice_1_legacy_sot_signature?.mechanism_tag || null
      });
      if (entry.remarkable_expansion) simultaneousPatterns[side].expansions.push(fam);
      if (entry.remarkable_suppression) simultaneousPatterns[side].suppressions.push(fam);
      if (entry.remarkable_divergence) simultaneousPatterns[side].divergences.push(fam);
    }
    simultaneousPatterns[side].distinctExpansionDomains = toDistinctDomains(simultaneousPatterns[side].expansions);
    simultaneousPatterns[side].distinctSuppressionDomains = toDistinctDomains(simultaneousPatterns[side].suppressions);
    simultaneousPatterns[side].hasCrossFamilySplit =
      simultaneousPatterns[side].expansions.length > 0 && simultaneousPatterns[side].suppressions.length > 0;
    simultaneousPatterns[side].hasShotsSotCoupledBothExpanded =
      simultaneousPatterns[side].expansions.includes('SHOTS') && simultaneousPatterns[side].expansions.includes('SOT');
    simultaneousPatterns[side].hasShotsSotDivergence =
      (simultaneousPatterns[side].expansions.includes('SHOTS') && simultaneousPatterns[side].suppressions.includes('SOT')) ||
      (simultaneousPatterns[side].suppressions.includes('SHOTS') && simultaneousPatterns[side].expansions.includes('SOT'));
  }

  // Bilateral MD-2 cancellations & coexisting global structures
  const md2ByFamily = SS3G_FAMILIES.map(fam => {
    const md2 =
      ss3gMatch.conditional_expressions?.families?.[fam]?.match_total_expression?.asymmetric_cancellation_md2 ||
      l4.asymmetric_total_cancellation_md2?.[fam] ||
      null;
    return {
      family: fam,
      isSubstantiveCancellation: Boolean(md2?.is_substantive_asymmetric_cancellation),
      cancellationRate: isFiniteNum(md2?.cancellation_rate) ? md2.cancellation_rate : null,
      signedDeltaHome: isFiniteNum(md2?.signed_delta_home) ? md2.signed_delta_home : null,
      signedDeltaAway: isFiniteNum(md2?.signed_delta_away) ? md2.signed_delta_away : null
    };
  });

  const crossFamilySignals = enriched
    .filter(s => s.identity?.signal_origin === 'CROSS_FAMILY_CANDIDATE')
    .map(s => ({
      signalId: s.identity?.signal_id || '',
      activationState: s.identity?.activation_state || '',
      graduationLevel: s.graduation_level || '',
      scope: s.orientation?.scope || '',
      mechanismTag: s.mechanism_tag || '',
      distinctFamilyDomains: Array.isArray(s.distinct_family_domains) ? s.distinct_family_domains : [],
      dependencyGuards: Array.isArray(s.dependency_guards) ? s.dependency_guards : [],
      expressions: Array.isArray(s.statistical_expressions) ? s.statistical_expressions : []
    }));

  // Descriptive relation grid: Volume × Précision × Pénétration MD-5 × Contrôle territorial × Résistance adverse
  const relationGrid = ['HOME', 'AWAY'].map(side => {
    const l1 = dna.team_statistical_dna?.[side] || {};
    const box = l1.box_penetration_md5 || {};
    const sp = l1.structural_profile || {};
    return {
      side,
      shotsContextual: fp.SHOTS?.orientations?.[side]?.unified?.contextual_estimator ?? null,
      sotCoupled: fp.SOT?.orientations?.[side]?.unified?.coupled_expected_sot ?? null,
      sotPrecisionC1: fp.SOT?.orientations?.[side]?.arms?.C1_precision ?? null,
      boxShotShareL5: isFiniteNum(box.ratios?.box_shot_share_l5) ? box.ratios.box_shot_share_l5 * 100 : null,
      touchesOppBoxL5: box.absolute_volumes_wma_league?.touches_opp_box_for ?? null,
      fieldTiltL5: sp.field_tilt_l5 ?? null,
      territorialShare: fp.CORNERS?.orientations?.[side]?.arms?.territorial_share ?? null,
      adverseShotsIncrement: fp.SHOTS?.orientations?.[side]?.unified?.adverse_increment ?? null,
      adverseCornersIncrement: fp.CORNERS?.orientations?.[side]?.unified?.adverse_increment ?? null
    };
  });

  return {
    available: true,
    dominationPattern: cms.domination_pattern || l4.domination_pattern || 'TIED_OR_INCOMPLETE',
    dominantSides: cms.dominant_sides || {},
    shotsSotGuard:
      cms.shots_sot_dependency_guard ||
      'SHOTS and SOT share expected Shots exposure and are NEVER counted as two statistically independent proofs.',
    sideMatrices,
    simultaneousPatterns,
    globalStructures: {
      bilateralAboveFamilies: cms.global_bilateral_above_reference_families || [],
      bilateralBelowFamilies: cms.global_bilateral_below_reference_families || [],
      coexistingRegimes: l4.coexisting_global_regimes || [],
      md2ByFamily
    },
    crossFamilySignals,
    relationGrid
  };
}

/**
 * 6. Contradiction Intelligence & Line Depth — 4 / 5A / 5B (P0).
 * Consumes `family_depth_arbitration` (incl. `per_line_evidence`), contextual fallback/non-canonical flags,
 * MD-2 cancellations, and H2H divergences. Never drops rare lines (<50%) or hides mixed OVER/UNDER evidence.
 */
export function buildLineDepthAndContradictions(ss3gMatch) {
  if (!ss3gMatch) {
    return {
      available: false,
      lineRows: [],
      globalTotalRows: [],
      mixedEvidencePairs: [],
      contradictionFeed: [],
      contextualAnomalies: [],
      summaryCounts: {
        totalLines: 0,
        comp4Count: 0,
        comp5aCount: 0,
        comp5bCoreCount: 0,
        comp5bTailCount: 0,
        materialContradictionCount: 0,
        historicalConflictCount: 0,
        unfavorableHistoricalCount: 0,
        nominalRarityCount: 0,
        insufficientEvidenceCount: 0,
        mixedOverUnderLinesCount: 0
      },
      experimental5bGuard:
        'Les résultats 5B (EXPERIMENTAL_CHALLENGER_V1_1) restent expérimentaux, non confirmatoires et non décisionnels.'
    };
  }

  const fda = ss3gMatch.family_depth_arbitration || {};
  const cc = ss3gMatch.contextual_confrontation || {};
  const diagFams = ss3gMatch.statistical_model_diagnostic?.families || {};
  const fp = ss3gMatch.family_primitives || {};

  const lineRows = [];
  const globalTotalRows = [];
  const mixedEvidencePairs = [];
  const contradictionFeed = [];

  for (const fam of SS3G_FAMILIES) {
    const fObj = fda[fam] || {};
    const gTot = fObj.GLOBAL_TOTAL || null;
    if (gTot) {
      globalTotalRows.push({
        family: fam,
        scope: 'GLOBAL',
        producer: gTot.stage || diagFams[fam]?.GLOBAL_AND_H2H?.effective_producer || 'UNAVAILABLE',
        line: isFiniteNum(gTot.line) ? gTot.line : null,
        lambda: isFiniteNum(gTot.lambda) ? gTot.lambda : null,
        probabilityOver: isFiniteNum(gTot.probability_over_native) ? gTot.probability_over_native : null,
        reference: isFiniteNum(gTot.reference) ? gTot.reference : null
      });
    }

    // Check MD-2 & H2H global contradictions
    const md2 = ss3gMatch.conditional_expressions?.families?.[fam]?.match_total_expression?.asymmetric_cancellation_md2;
    if (md2?.is_substantive_asymmetric_cancellation) {
      contradictionFeed.push({
        id: `md2_${fam}`,
        category: 'MD2_BILATERAL_CANCELLATION',
        severity: 'DOCUMENTED',
        family: fam,
        scope: 'GLOBAL',
        direction: 'GLOBAL',
        line: gTot?.line ?? null,
        title: `Annulation asymétrique MD-2 (${fam})`,
        detail: `Taux ${(md2.cancellation_rate * 100).toFixed(1)}% · Δ HOME=${isFiniteNum(md2.signed_delta_home) ? md2.signed_delta_home.toFixed(1) : 'N/D'} vs Δ AWAY=${isFiniteNum(md2.signed_delta_away) ? md2.signed_delta_away.toFixed(1) : 'N/D'}`,
        producer: 'SS3G_MD2'
      });
    }
    const h2hFav = diagFams[fam]?.GLOBAL_AND_H2H?.h2h_diagnostic?.favored_side;
    const ctxDom = fp[fam]?.GLOBAL?.dominant_contextual_side;
    if (h2hFav && ctxDom && h2hFav !== ctxDom) {
      contradictionFeed.push({
        id: `h2h_div_${fam}`,
        category: 'H2H_VS_CONTEXTUAL_DIVERGENCE',
        severity: 'DOCUMENTED',
        family: fam,
        scope: 'GLOBAL',
        direction: 'H2H',
        line: null,
        title: `Divergence H2H Natif vs Contextuel (${fam})`,
        detail: `V9 H2H favorise ${h2hFav} tandis que l’estimateur contextuel favorise ${ctxDom}.`,
        producer: 'V9_H2H_LOGISTIC vs SS_RCS'
      });
    }

    for (const side of ['HOME', 'AWAY']) {
      const sObj = fObj[side];
      if (!sObj) continue;
      const mixedLines = Array.isArray(sObj.simultaneous_over_under_lines) ? sObj.simultaneous_over_under_lines : [];
      if (mixedLines.length > 0) {
        mixedEvidencePairs.push({
          family: fam,
          side,
          expressionRegime: sObj.expression_regime || 'MIXED_EVIDENCE',
          lines: mixedLines,
          note: sObj.simultaneous_over_under_note || 'Soutien simultané OVER et UNDER en 5B — jamais deux signaux directionnels validés.',
          estimatorDisagreementVsB1: isFiniteNum(sObj.estimator_disagreement_vs_b1) ? sObj.estimator_disagreement_vs_b1 : null,
          dispersion: sObj.football_count_dispersion || null
        });
        contradictionFeed.push({
          id: `mixed_${fam}_${side}`,
          category: 'MIXED_EVIDENCE_OVER_UNDER',
          severity: 'MIXED',
          family: fam,
          scope: side,
          direction: 'OVER+UNDER',
          line: mixedLines[0],
          title: `Mixed Evidence OVER/UNDER (${fam} · ${side})`,
          detail: `Ligne(s) simultanément compatible(s) OVER et UNDER en 5B : ${mixedLines.join(', ')}. Conservées comme preuve mixte non directionnelle.`,
          producer: '5B_EXPERIMENTAL_CHALLENGER_V1_1'
        });
      }

      for (const direction of ['OVER', 'UNDER']) {
        const dObj = sObj[direction];
        if (!dObj) continue;
        const c4Set = new Set((dObj.comparator_4_unranked_relevant_p2c2 || []).map(Number));
        const c5aCompatSet = new Set((dObj.comparator_5a_baseline_v1_0_compatible || []).map(Number));
        const c5aFragMap = new Map(
          (dObj.comparator_5a_fragilized || []).map(x => [Number(x.line), Array.isArray(x.reasons) ? x.reasons : []])
        );
        const c5aAbsMap = new Map(
          (dObj.comparator_5a_absences || []).map(x => [Number(x.line), x.reason || 'ABSENT'])
        );
        const c5b = dObj.comparator_5b_experimental || {};
        const perLine = c5b.per_line_evidence || {};

        const allLines = [...new Set([
          ...c4Set,
          ...c5aCompatSet,
          ...c5aFragMap.keys(),
          ...c5aAbsMap.keys(),
          ...Object.keys(perLine).map(Number)
        ])]
          .filter(Number.isFinite)
          .sort((a, b) => a - b);

        for (const line of allLines) {
          const ple = perLine[String(line)] || {};
          const isMixedLine = mixedLines.includes(line);
          const comp4Compatible = c4Set.has(line);
          const comp5aStatus = c5aCompatSet.has(line)
            ? 'COMPATIBLE'
            : c5aFragMap.has(line)
              ? 'FRAGILIZED'
              : c5aAbsMap.has(line)
                ? 'ABSENT'
                : 'UNLISTED';

          const row = {
            id: `${fam}_${side}_${direction}_${line}`,
            family: fam,
            scope: side,
            direction,
            line,
            producer: 'V9_TEAM_B1 / SS3G_4_5A_5B',
            expressionRegime: sObj.expression_regime || 'UNKNOWN',
            nativeProb: isFiniteNum(ple.native_prob) ? ple.native_prob : null,
            comp4Compatible,
            comp5aStatus,
            comp5aReasons: c5aFragMap.get(line) || (c5aAbsMap.has(line) ? [c5aAbsMap.get(line)] : []),
            comp5bZone: ple.zone || 'UNKNOWN',
            comp5bStatus: ple.status || 'INSUFFICIENT_EVIDENCE',
            comp5bChallengerTag: c5b.challenger_status || 'EXPERIMENTAL_CHALLENGER_V1_1',
            nominalRarity: Array.isArray(ple.nominal_rarity) ? ple.nominal_rarity : [],
            unfavorableHistorical: Array.isArray(ple.unfavorable_historical_evidence) ? ple.unfavorable_historical_evidence : [],
            historicalContextConflict: Array.isArray(ple.historical_context_conflict) ? ple.historical_context_conflict : [],
            materialMechanismContradiction: Array.isArray(ple.material_mechanism_contradiction) ? ple.material_mechanism_contradiction : [],
            insufficientEvidence: Array.isArray(ple.insufficient_evidence) ? ple.insufficient_evidence : [],
            isMixedOverUnderLine: isMixedLine,
            estimatorDisagreementVsB1: isFiniteNum(sObj.estimator_disagreement_vs_b1) ? sObj.estimator_disagreement_vs_b1 : null,
            dispersionVarOverMean: isFiniteNum(sObj.football_count_dispersion?.variance_to_mean)
              ? sObj.football_count_dispersion.variance_to_mean
              : null,
            throwsMad: isFiniteNum(sObj.football_count_dispersion?.throws_mad)
              ? sObj.football_count_dispersion.throws_mad
              : null
          };
          lineRows.push(row);

          if (row.materialMechanismContradiction.length > 0) {
            contradictionFeed.push({
              id: `mat_${row.id}`,
              category: 'MATERIAL_MECHANISM_CONTRADICTION',
              severity: 'MATERIAL',
              family: fam,
              scope: side,
              direction,
              line,
              title: `Contradiction mécanique 5B (${fam} ${side} ${direction} ${line})`,
              detail: `${row.materialMechanismContradiction.join(', ')} · P_V9=${isFiniteNum(row.nativeProb) ? (row.nativeProb * 100).toFixed(1) + '%' : 'N/D'}`,
              producer: '5B_EXPERIMENTAL_CHALLENGER_V1_1'
            });
          } else if (row.historicalContextConflict.length > 0) {
            contradictionFeed.push({
              id: `hist_conf_${row.id}`,
              category: 'HISTORICAL_CONTEXT_CONFLICT',
              severity: 'CONFLICT',
              family: fam,
              scope: side,
              direction,
              line,
              title: `Conflit historique/contexte (${fam} ${side} ${direction} ${line})`,
              detail: `${row.historicalContextConflict.join(', ')} · statut 5B=${row.comp5bStatus}`,
              producer: '5B_EXPERIMENTAL_CHALLENGER_V1_1'
            });
          }
        }
      }
    }
  }

  // Contextual anomalies: fallback zeros & non-canonical statuses (outside 15 combos)
  const contextualAnomalies = [];
  for (const sideKey of ['home', 'away']) {
    const sc = cc[sideKey];
    if (!sc) continue;
    const sideLabel = sideKey.toUpperCase();
    if (sc.is_fallback_zero_justice) {
      contextualAnomalies.push({
        id: `fb_j_${sideLabel}`,
        side: sideLabel,
        kind: 'FALLBACK_ZERO_JUSTICE',
        provenance: sc.justice_provenance,
        detail: `Justice z=0 de repli (${sc.justice_provenance}) — ne pas assimiler à un neutre observé.`
      });
    }
    if (sc.is_fallback_zero_momentum) {
      contextualAnomalies.push({
        id: `fb_m_${sideLabel}`,
        side: sideLabel,
        kind: 'FALLBACK_ZERO_MOMENTUM',
        provenance: sc.momentum_provenance,
        detail: `Momentum de repli (${sc.momentum_provenance}) — ne pas assimiler à un neutre observé.`
      });
    }
    if (sc.is_canonical_15_combo === false) {
      contextualAnomalies.push({
        id: `non_canon_${sideLabel}`,
        side: sideLabel,
        kind: 'NON_CANONICAL_CONTEXT_STATUS',
        provenance: `${sc.raw_justice_status} + ${sc.raw_momentum_status}`,
        detail: sc.non_canonical_status_semantics || 'Statut hors des 15 combos canoniques préservé verbatim.'
      });
    }
  }

  const summaryCounts = {
    totalLines: lineRows.length,
    totalTeamOrientations: SS3G_FAMILIES.reduce(
      (acc, f) => acc + ['HOME', 'AWAY'].filter(s => Boolean(fda[f]?.[s])).length,
      0
    ),
    comp4Count: lineRows.filter(r => r.comp4Compatible).length,
    comp5aCount: lineRows.filter(r => r.comp5aStatus === 'COMPATIBLE').length,
    comp5bCoreCount: lineRows.filter(r => r.comp5bStatus === 'CORE_COMPATIBLE').length,
    comp5bTailCount: lineRows.filter(r => r.comp5bStatus === 'TAIL_EXTENSION_COMPATIBLE').length,
    materialContradictionCount: lineRows.filter(r => r.materialMechanismContradiction.length > 0).length,
    orientationsWithMaterialContradictionCount: SS3G_FAMILIES.reduce(
      (acc, f) =>
        acc +
        ['HOME', 'AWAY'].filter(
          s =>
            (fda[f]?.[s]?.OVER?.comparator_5b_experimental?.material_contradiction_lines?.length || 0) > 0 ||
            (fda[f]?.[s]?.UNDER?.comparator_5b_experimental?.material_contradiction_lines?.length || 0) > 0
        ).length,
      0
    ),
    historicalConflictCount: lineRows.filter(r => r.historicalContextConflict.length > 0).length,
    unfavorableHistoricalCount: lineRows.filter(r => r.unfavorableHistorical.length > 0).length,
    nominalRarityCount: lineRows.filter(r => r.nominalRarity.length > 0).length,
    insufficientEvidenceCount: lineRows.filter(r => r.insufficientEvidence.length > 0).length,
    mixedOverUnderOrientationsCount: mixedEvidencePairs.length,
    mixedOverUnderLinesCount: mixedEvidencePairs.reduce((acc, p) => acc + p.lines.length, 0)
  };

  return {
    available: true,
    lineRows,
    globalTotalRows,
    mixedEvidencePairs,
    contradictionFeed,
    contextualAnomalies,
    summaryCounts,
    experimental5bGuard:
      'Les résultats 5B (EXPERIMENTAL_CHALLENGER_V1_1) restent expérimentaux, non confirmatoires et non décisionnels. Aucune ligne n’est supprimée pour P < 50%, rareté nominale ou divergence historique.'
  };
}

/**
 * 7. Series vs V9 Projection (P0 — Strictly compatible events only, zero recalculation).
 * Consumes output of authoritative `loadSeriesV9DiagnosticForMatch()`.
 */
export function buildSeriesVsV9Comparison(seriesV9State, ss3gMatch = null, options = {}) {
  const familyFilter = options.family || 'ALL';
  const sideFilter = options.side || 'ALL';
  const scopeFilter = options.historyScope || 'ALL'; // 'ALL' | 'OVERALL' | 'VENUE'
  const roleFilter = options.role || 'TARGET_OWN_COUNTS'; // 'ALL' | 'TARGET_OWN_COUNTS' | 'OPPONENT_CONCESSIONS'

  if (!seriesV9State || !seriesV9State.matched || !seriesV9State.matchDiagnostic) {
    return {
      available: false,
      status: seriesV9State?.status || 'IDLE',
      reason: seriesV9State?.reason || 'Diagnostic Series↔V9 non chargé.',
      metadata: seriesV9State?.indexMeta || null,
      rows: [],
      unavailableEntries: [],
      curveByDirection: { OVER: [], UNDER: [] },
      guard:
        'Une fréquence historique supérieure à une probabilité native n’est pas une preuve automatique de sous-estimation prédictive. Aucune probabilité recalculée côté client.'
    };
  }

  const md = seriesV9State.matchDiagnostic;
  const comparisons = Array.isArray(md.comparisons) ? md.comparisons : [];
  const unavailableEntries = Array.isArray(md.unavailable) ? md.unavailable : [];

  const rows = [];

  for (const comp of comparisons) {
    const famMeta = DIAGNOSTIC_FAMILY_META[comp.family];
    const fam = famMeta?.seriesFamily || String(comp.family || '').replace(/^TEAM_/, '');
    const fixtureSide = comp.fixture_side;
    const line = comp.line;
    const lr = comp.v9?.line_record || {};
    const overMinCount = lr.Over_Event_Min_Count;
    const expectedMinCount = isFiniteNum(line) ? Math.floor(line) + 1 : null;
    const settlementCompatible =
      isFiniteNum(line) &&
      isFiniteNum(overMinCount) &&
      overMinCount === expectedMinCount &&
      lr.Distribution === 'POISSON';

    const contexts = Array.isArray(comp.descriptive_contexts) ? comp.descriptive_contexts : [];
    for (const ctx of contexts) {
      const tr = ctx.trend || {};
      const prof = ctx.distribution_profile || {};
      const trendAvailable = tr.status === 'AVAILABLE' && isFiniteNum(tr.successes) && isFiniteNum(tr.window) && tr.window > 0;
      const direction = trendAvailable ? tr.direction : null;

      // Strictly verify exact event compatibility (family, scope/side, line, direction, settlement)
      const sameFamily = !tr.family || tr.family === fam;
      const sameLine = !isFiniteNum(tr.line) || Math.abs(tr.line - line) < 1e-9;
      const validDirection = direction === 'OVER' || direction === 'UNDER';
      const eventCompatible = Boolean(settlementCompatible && sameFamily && sameLine);

      // Strictly match native probability to the exact trend direction (NEVER mix OVER & UNDER!)
      let nativeProb = null;
      if (validDirection) {
        if (isFiniteNum(ctx.probability_for_trend_direction)) {
          nativeProb = ctx.probability_for_trend_direction;
        } else if (direction === 'OVER' && isFiniteNum(lr.Probability_Over)) {
          nativeProb = lr.Probability_Over;
        } else if (direction === 'UNDER' && isFiniteNum(lr.Probability_Under)) {
          nativeProb = lr.Probability_Under;
        }
      }

      const historicalFreq = trendAvailable ? tr.successes / tr.window : null;
      const gapPp =
        eventCompatible && isFiniteNum(historicalFreq) && isFiniteNum(nativeProb)
          ? (historicalFreq - nativeProb) * 100
          : null;

      const isVenueScope = ctx.history_scope === 'VENUE_HOME' || ctx.history_scope === 'VENUE_AWAY';

      rows.push({
        id: `${comp.family}_${fixtureSide}_${line}_${ctx.role}_${ctx.history_scope}`,
        diagnosticFamily: comp.family,
        family: fam,
        fixtureSide,
        team: comp.team || ctx.owner_team || '',
        ownerTeam: ctx.owner_team || '',
        role: ctx.role || 'TARGET_OWN_COUNTS',
        historyScope: ctx.history_scope || 'OVERALL',
        scopeBucket: isVenueScope ? 'VENUE' : 'OVERALL',
        line,
        overMinCount,
        settlementCompatible,
        eventCompatible,
        trendAvailable,
        trendStatus: tr.status || 'UNAVAILABLE',
        direction,
        trendLabel: tr.label || null,
        successes: isFiniteNum(tr.successes) ? tr.successes : null,
        window: isFiniteNum(tr.window) ? tr.window : null,
        usableRecentCount: isFiniteNum(tr.usable_recent_count) ? tr.usable_recent_count : null,
        validCount: isFiniteNum(prof.valid_count) ? prof.valid_count : null,
        recentCount: isFiniteNum(prof.recent_count) ? prof.recent_count : null,
        historyCount: isFiniteNum(prof.history_count) ? prof.history_count : null,
        profileMean: isFiniteNum(prof.mean) ? prof.mean : null,
        historicalFreq,
        nativeProb,
        nativeProbOver: isFiniteNum(lr.Probability_Over) ? lr.Probability_Over : null,
        nativeProbUnder: isFiniteNum(lr.Probability_Under) ? lr.Probability_Under : null,
        v9Lambda: isFiniteNum(comp.v9?.lambda) ? comp.v9.lambda : null,
        gapPp,
        producer: `V9_TEAM_B1 (${lr.Line_Source || 'INTERNAL_CATALOGUE'})`,
        pitStatus: md.join?.pit_status || 'PIT_UNVERIFIED'
      });
    }
  }

  const filteredRows = rows.filter(r => {
    if (familyFilter !== 'ALL' && r.family !== familyFilter) return false;
    if (sideFilter !== 'ALL' && r.fixtureSide !== sideFilter) return false;
    if (scopeFilter !== 'ALL' && r.scopeBucket !== scopeFilter) return false;
    if (roleFilter !== 'ALL' && r.role !== roleFilter) return false;
    return true;
  });

  // Build curve datasets strictly separated by OVER vs UNDER on identical absolute half-lines
  // (only for single-family + single-side + single-scope comparison to keep scales strictly compatible!)
  const curveFamily = familyFilter !== 'ALL' ? familyFilter : 'SHOTS';
  const curveSide = sideFilter !== 'ALL' ? sideFilter : 'HOME';
  const curveScope = scopeFilter === 'OVERALL' ? 'OVERALL' : 'VENUE';
  const curveRole = roleFilter === 'OPPONENT_CONCESSIONS' ? 'OPPONENT_CONCESSIONS' : 'TARGET_OWN_COUNTS';

  const curveCandidates = rows
    .filter(
      r =>
        r.family === curveFamily &&
        r.fixtureSide === curveSide &&
        r.scopeBucket === curveScope &&
        r.role === curveRole &&
        r.eventCompatible
    )
    .sort((a, b) => a.line - b.line);

  const buildCurveForDir = dir =>
    curveCandidates.map(r => ({
      line: r.line,
      lineKey: String(r.line),
      nativeProb: dir === 'OVER' ? r.nativeProbOver : r.nativeProbUnder,
      historicalFreq: r.trendAvailable && r.direction === dir ? r.historicalFreq : null,
      successes: r.trendAvailable && r.direction === dir ? r.successes : null,
      window: r.trendAvailable && r.direction === dir ? r.window : null,
      trendStatus: r.trendStatus,
      gapPp: r.trendAvailable && r.direction === dir ? r.gapPp : null
    }));

  const unavailableReasonCounts = {};
  for (const u of unavailableEntries) {
    const k = u?.reason || 'UNKNOWN';
    unavailableReasonCounts[k] = (unavailableReasonCounts[k] || 0) + 1;
  }

  return {
    available: true,
    status: seriesV9State.status,
    reason: null,
    metadata: {
      diagnosticId: seriesV9State.indexMeta?.diagnostic_id || null,
      session: seriesV9State.indexMeta?.session || null,
      classification: seriesV9State.indexMeta?.classification || 'EXPERIMENTAL_DESCRIPTIVE_ONLY',
      decisionAuthority: seriesV9State.indexMeta?.decision_authority || 'NONE',
      pitStatus: md.join?.pit_status || 'PIT_UNVERIFIED',
      identityStatus: md.join?.identity_status || 'IDENTITY_MATCHED',
      v9OperationalStatus: md.v9_block?.Operational_Status || 'INTERNAL_RESEARCH_ONLY',
      comparisonCount: comparisons.length,
      unavailableCount: unavailableEntries.length,
      unavailableReasonCounts
    },
    rows,
    filteredRows,
    unavailableEntries,
    curveMeta: {
      family: curveFamily,
      side: curveSide,
      scope: curveScope,
      role: curveRole
    },
    curveByDirection: {
      OVER: buildCurveForDir('OVER'),
      UNDER: buildCurveForDir('UNDER')
    },
    guard:
      'Comparaison strictement limitée aux événements compatibles (même famille, même côté, même demi-ligne absolue, même direction, règlement Poisson cohérent). Une fréquence historique supérieure à P_V9 n’est jamais une preuve automatique de sous-estimation prédictive. Ne pas généraliser les divergences observées aux lignes non couvertes ou sans tendance qualifiée.'
  };
}

/**
 * 8. Super Signal Evidence Inspector (P0).
 * Restitutes native & enriched signals with constitutive elements, operands, dependencies, contradictions,
 * limits, and Slice 1 -> Slice 2A continuity. Never presents L2 as validated; computes L3 count dynamically.
 */
function classifySignalArchetype(signalId, origin) {
  const id = String(signalId || '');
  if (origin === 'LEGACY_ENRICHED' || id.startsWith('SS3G_HIST_')) return 'M7_LEGACY_ENRICHED';
  if (/^SS3G_STAT_(SHOTS|CORNERS|THROWS)_(HOME|AWAY)$/.test(id)) return 'M1_TEAM_VOLUME';
  if (/^SS3G_STAT_SOT_(HOME|AWAY)$/.test(id)) return 'M2_SOT_COUPLED';
  if (/^SS3G_STAT_(SHOTS|SOT|CORNERS|THROWS)_GLOBAL$/.test(id)) return 'M3_GLOBAL_STAT';
  if (/^SS3G_CROSS_(MULTIFAMILY_EXPANSION|CONCENTRATED_EXPANSION|OPPONENT_SUPPRESSION)_(HOME|AWAY)$/.test(id)) {
    return 'M4_CROSS_TEAM_EXP_SUPP';
  }
  if (id.startsWith('SS3G_CROSS_DIVERGENCE_')) return 'M5_CROSS_DIVERGENCE';
  if (
    /^SS3G_CROSS_(HOMOGENEOUS_DOMINANCE|CROSSED_DOMINANCE|BILATERAL_EXPANSION|LOW_GENERAL_ACTIVITY|CLOSED_GAME_EXPANSION)$/.test(id)
  ) {
    return 'M6_CROSS_GLOBAL';
  }
  return 'M_FALLBACK_UNKNOWN';
}

function inferSignalFamilies(signalId, legacyFlagBinding, sm, exprs) {
  const fams = new Set();
  const id = String(signalId || '');
  const leg = String(legacyFlagBinding || '');

  const statMatch = id.match(/^SS3G_STAT_(SHOTS|SOT|CORNERS|THROWS)_/);
  if (statMatch) fams.add(statMatch[1]);

  if (leg === 'O15_ELITE' || id === 'SS3G_HIST_O15_ELITE_CARD') fams.add('GOALS');
  if (leg === 'O_SHOTS_ELITE' || id === 'SS3G_HIST_SHOTS_ELITE') fams.add('SHOTS');
  if (leg === 'O_CORNERS_ELITE' || id === 'SS3G_HIST_CORNERS_ELITE') fams.add('CORNERS');
  if (leg === 'U25_STERILE_DOMINATION' || id === 'SS3G_HIST_STERILE_DOMINATION') {
    fams.add('GOALS');
  }

  for (const key of ['expanding_families', 'suppressed_families', 'deep_tail_families_p85', 'families']) {
    if (Array.isArray(sm?.[key])) {
      for (const f of sm[key]) {
        if (SS3G_FAMILIES.includes(f)) fams.add(f);
      }
    }
  }
  if (Array.isArray(sm?.expanding_side_families)) {
    for (const pair of sm.expanding_side_families) {
      const fam = String(pair).split(':')[1];
      if (SS3G_FAMILIES.includes(fam)) fams.add(fam);
    }
  }
  for (const k of ['shots', 'sot', 'corners', 'throws']) {
    if (sm?.[k] && typeof sm[k] === 'object') fams.add(k.toUpperCase());
  }
  if (Array.isArray(exprs)) {
    for (const ex of exprs) {
      if (ex?.family && (SS3G_FAMILIES.includes(ex.family) || ex.family === 'GOALS')) {
        fams.add(ex.family);
      }
    }
  }
  const ordered = ['GOALS', 'SHOTS', 'SOT', 'CORNERS', 'THROWS'].filter(f => fams.has(f));
  return ordered;
}

export function buildSuperSignalInspector(ss3gMatch) {
  const cleanGuard =
    'Les candidats L2 restent des structures exploratoires non validées prospectivement. Les compteurs L0–L3 et états d’activation sont calculés dynamiquement depuis les artefacts du match.';
  if (!ss3gMatch) {
    return {
      available: false,
      signals: [],
      gateL0OrInsufficient: [],
      scopeCoverageMatrix: [],
      categoryCounts: {},
      summaryBreakdown: {
        activeTotal: 0,
        activeLegacy: 0,
        activeSingleL2: 0,
        activeCrossL2: 0,
        activeL3: 0,
        nonActiveL1: 0,
        nearMiss: 0,
        nonActiveOther: 0,
        evaluatedScopesTotal: 0,
        l0Scopes: 0,
        insufficientScopes: 0,
        unavailableScopes: 0
      },
      nativeParity: {},
      continuity: null,
      guard: cleanGuard
    };
  }

  const enriched = Array.isArray(ss3gMatch.super_signals_enriched) ? ss3gMatch.super_signals_enriched : [];
  const sga = ss3gMatch.statistical_model_diagnostic?.signal_gate_audit || {};
  const fda = ss3gMatch.family_depth_arbitration || {};
  const nativeParity = ss3gMatch.native_super_signals_parity || {};
  const nativeBeforeCensor = ss3gMatch.native_super_signals_before_censor || {};
  const cmsOri = ss3gMatch.cross_market_signature?.orientations || {};
  const fpAll = ss3gMatch.family_primitives || {};

  const signals = enriched.map((sig, idx) => {
    const idObj = sig.identity || {};
    const ori = sig.orientation || {};
    const inten = sig.intensity || {};
    const sm = sig.structural_mechanisms || {};
    const exprs = Array.isArray(sig.statistical_expressions) ? sig.statistical_expressions : [];
    const domains = Array.isArray(sig.distinct_family_domains) ? sig.distinct_family_domains : [];
    const guards = Array.isArray(sig.dependency_guards) ? sig.dependency_guards : [];
    const hyps = Array.isArray(sig.contextual_interaction_hypotheses) ? sig.contextual_interaction_hypotheses : [];

    // Cross-reference depth contradictions & mixed evidence on targeted (family, side) without modifying signal
    const linkedContradictions = [];
    const favorableFactors = [];
    const unfavorableFactors = [];
    const materialLimits = [];

    for (const expr of exprs) {
      if (expr.rationale) favorableFactors.push(`${expr.family} ${expr.side || ori.scope} (${expr.direction}) : ${expr.rationale}`);
      if (SS3G_FAMILIES.includes(expr.family) && (expr.side === 'HOME' || expr.side === 'AWAY')) {
        const dSide = fda[expr.family]?.[expr.side];
        if (dSide) {
          if ((dSide.simultaneous_over_under_lines || []).length > 0) {
            linkedContradictions.push(`Mixed Evidence OVER/UNDER (${expr.family} ${expr.side}) sur ligne(s) ${dSide.simultaneous_over_under_lines.join(', ')}`);
          }
          const dirKey = expr.direction === 'UNDER' ? 'UNDER' : expr.direction === 'OVER' ? 'OVER' : null;
          if (dirKey && dSide[dirKey]?.comparator_5b_experimental?.material_contradiction_lines?.length > 0) {
            linkedContradictions.push(`Contradiction mécanique 5B (${expr.family} ${expr.side} ${dirKey}) : lignes ${dSide[dirKey].comparator_5b_experimental.material_contradiction_lines.join(', ')}`);
          }
          if (dirKey && dSide[dirKey]?.comparator_5a_fragilized?.length > 0) {
            const msg = `5A fragilisé (${expr.family} ${expr.side} ${dirKey}) sur ${dSide[dirKey].comparator_5a_fragilized.length} ligne(s)`;
            unfavorableFactors.push(msg);
            materialLimits.push(msg);
          }
        }
      }
    }

    if (guards.includes('SHOTS_AND_SOT_COUPLED_NOT_INDEPENDENT')) {
      const msg = 'Dépendance SHOTS/SOT : ne pas compter comme deux preuves indépendantes.';
      unfavorableFactors.push(msg);
      materialLimits.push(msg);
    }
    if (guards.includes('DISTINCT_DOMAINS_NOT_PROVEN_STATISTICALLY_INDEPENDENT')) {
      materialLimits.push('Les domaines distincts ne sont pas prouvés statistiquement indépendants.');
    }
    if (sm.non_automatic_under_guard) {
      materialLimits.push('Sterile Domination n’est pas un signal Under 2.5 Goals automatique (solidité défensive et ouverture sont orthogonales).');
    }
    if (sm.non_automatic_handicap_guard) {
      materialLimits.push('Annihilation est une porte d’entrée structurelle, pas une admission automatique H -2.5.');
    }
    if (sm.sot_caution) {
      materialLimits.push('Déficit de précision SOT ≠ Under automatique ; un SOT couplé élevé n’est pas un veto universel contre une suppression.');
    }
    if (sm.slice_2_note) {
      materialLimits.push('Spécialisation Goals approfondie (O2.5 / O3.5 / Team Goals Alpha) différée.');
    }
    if (sig.graduation_level === 'L2_CANDIDATE_SUPER_SIGNAL') {
      unfavorableFactors.push('Candidat L2 non validé scientifiquement (prospective EVAL-001 requise).');
    }

    const signalId = idObj.signal_id || 'UNKNOWN';
    const origin = idObj.signal_origin || 'UNKNOWN';
    const archetype = classifySignalArchetype(signalId, origin);
    const families = inferSignalFamilies(signalId, idObj.legacy_flag_binding, sm, exprs);
    const primaryFamily = families.length === 1 ? families[0] : (signalId.match(/^SS3G_STAT_(SHOTS|SOT|CORNERS|THROWS)_/)?.[1] || (families.length > 0 ? 'MULTI' : 'UNKNOWN'));

    // Read-only contextual enrichment for M4 (cross-team family metrics) and M6 (bilateral global metrics) — zero recalculation
    const enrichedContext = {};
    if (archetype === 'M4_CROSS_TEAM_EXP_SUPP' && (ori.scope === 'HOME' || ori.scope === 'AWAY')) {
      const sideMap = cmsOri[ori.scope] || {};
      const allFams = new Set([
        ...(Array.isArray(sm.expanding_families) ? sm.expanding_families : []),
        ...(Array.isArray(sm.suppressed_families) ? sm.suppressed_families : []),
        ...(Array.isArray(sm.simultaneous_suppressed_families) ? sm.simultaneous_suppressed_families : []),
        ...(Array.isArray(sm.deep_tail_families_p85) ? sm.deep_tail_families_p85 : [])
      ]);
      const familyMetrics = {};
      for (const fam of allFams) {
        if (sideMap[fam]) {
          familyMetrics[fam] = sideMap[fam];
        }
      }
      enrichedContext.familyMetrics = familyMetrics;
    } else if (archetype === 'M6_CROSS_GLOBAL' && Array.isArray(sm.families)) {
      const globalMetrics = {};
      for (const fam of sm.families) {
        const g = fpAll[fam]?.GLOBAL;
        if (g) {
          globalMetrics[fam] = {
            totalContextual: g.total_contextual_count ?? g.total_contextual_index ?? null,
            totalOverReference: g.total_over_reference ?? null,
            pairedReferenceRank: g.paired_reference_rank ?? null,
            dominantSide: g.dominant_contextual_side ?? null
          };
        }
      }
      enrichedContext.globalMetrics = globalMetrics;
    }

    return {
      key: `${signalId}_${ori.scope || idx}_${idx}`,
      signalId,
      displayLabel: getSieSignalDisplayLabel(signalId, idObj.legacy_flag_binding),
      archetype,
      families,
      primaryFamily,
      origin,
      activationState: idObj.activation_state || 'UNKNOWN',
      active: Boolean(idObj.active),
      isNearMiss: idObj.activation_state === 'NEAR_MISS_WITNESS',
      legacyFlagBinding: idObj.legacy_flag_binding || null,
      phenomenonClass: idObj.phenomenon_class || null,
      graduationLevel: sig.graduation_level || 'L0_ORDINARY',
      graduationRationale: sig.graduation_rationale || '',
      constructibilityTier: sig.constructibility_tier || '',
      decisionEffect: sig.decision_effect || 'NONE',
      mechanismTag: sig.mechanism_tag || '',
      orientation: {
        scope: ori.scope || '',
        triggerSide: ori.trigger_side || '',
        dominantTeam: ori.dominant_team || '',
        targetTeam: ori.target_team || '',
        affectedSides: ori.affected_sides || ''
      },
      operands: {
        absoluteLevel: isFiniteNum(inten.absolute_level) ? inten.absolute_level : null,
        relativeLevelVsReference: isFiniteNum(inten.relative_level_vs_reference) ? inten.relative_level_vs_reference : null,
        empiricalRarityRank: isFiniteNum(inten.empirical_rarity_rank) ? inten.empirical_rarity_rank : null,
        estimatorDisagreementVsB1: isFiniteNum(inten.estimator_disagreement_vs_b1) ? inten.estimator_disagreement_vs_b1 : null,
        rarityThresholdStatus: inten.rarity_threshold_status || '',
        estimatorDisagreementNote: inten.estimator_disagreement_note || ''
      },
      structuralMechanisms: sm,
      enrichedContext,
      statisticalExpressions: exprs,
      distinctFamilyDomains: domains,
      dependencyGuards: guards,
      contextualInteractionHypotheses: hyps,
      slice1BaselineActive: Boolean(sig.slice_1_baseline_active),
      linkedContradictions: [...new Set(linkedContradictions)],
      favorableFactors,
      unfavorableFactors,
      materialLimits: [...new Set(materialLimits)]
    };
  });

  // Full 4 families × 3 scopes matrix — NEVER assigns L0_ORDINARY to an absent scope!
  const gateL0OrInsufficient = [];
  const scopeCoverageMatrix = SS3G_FAMILIES.map(fam => {
    const scopes = {};
    for (const scope of ['HOME', 'AWAY', 'GLOBAL']) {
      const entry = sga.families?.[fam]?.[scope];
      if (!entry) {
        scopes[scope] = {
          family: fam,
          scope,
          available: false,
          graduationLevel: 'UNAVAILABLE',
          mechanismTag: null,
          rank: null,
          rationale: 'Non évalué dans signal_gate_audit'
        };
      } else {
        const rank = entry.empirical_rank ?? entry.coupled_empirical_rank ?? entry.paired_reference_rank ?? null;
        const cell = {
          family: fam,
          scope,
          available: true,
          graduationLevel: entry.graduation_level || 'UNAVAILABLE',
          mechanismTag: entry.mechanism_tag || null,
          rank: isFiniteNum(rank) ? rank : null,
          rationale: entry.rationale || entry.reason || null
        };
        scopes[scope] = cell;
        if (cell.graduationLevel === 'L0_ORDINARY' || cell.graduationLevel === 'INSUFFICIENT_EVIDENCE') {
          gateL0OrInsufficient.push({
            id: `${fam}_${scope}`,
            family: fam,
            scope,
            graduationLevel: cell.graduationLevel,
            mechanismTag: cell.mechanismTag || '—',
            rank: cell.rank,
            rationale: cell.rationale || '—'
          });
        }
      }
    }
    return { family: fam, scopes };
  });

  const allScopeCells = scopeCoverageMatrix.flatMap(row => Object.values(row.scopes));
  const summaryBreakdown = {
    activeTotal: signals.filter(s => s.active).length,
    activeLegacy: signals.filter(s => s.active && s.origin === 'LEGACY_ENRICHED').length,
    activeSingleL2: signals.filter(s => s.active && s.origin === 'STATISTICAL_CANDIDATE' && s.graduationLevel === 'L2_CANDIDATE_SUPER_SIGNAL').length,
    activeCrossL2: signals.filter(s => s.active && s.origin === 'CROSS_FAMILY_CANDIDATE' && s.graduationLevel === 'L2_CANDIDATE_SUPER_SIGNAL').length,
    activeL3: signals.filter(s => s.graduationLevel === 'L3_QUALIFIED_SUPER_SIGNAL').length,
    nonActiveL1: signals.filter(s => !s.active && !s.isNearMiss && s.graduationLevel === 'L1_REMARKABLE_STRUCTURE').length,
    nearMiss: signals.filter(s => s.isNearMiss).length,
    nonActiveOther: signals.filter(s => !s.active && !s.isNearMiss && s.graduationLevel !== 'L1_REMARKABLE_STRUCTURE').length,
    evaluatedScopesTotal: allScopeCells.filter(c => c.available).length,
    l0Scopes: allScopeCells.filter(c => c.available && c.graduationLevel === 'L0_ORDINARY').length,
    insufficientScopes: allScopeCells.filter(c => c.available && c.graduationLevel === 'INSUFFICIENT_EVIDENCE').length,
    unavailableScopes: allScopeCells.filter(c => !c.available || c.graduationLevel === 'UNAVAILABLE').length
  };

  // Keep categoryCounts compatible with existing tests & consumers (L3 always computed dynamically!)
  const categoryCounts = {
    LEGACY_ENRICHED: signals.filter(s => s.origin === 'LEGACY_ENRICHED').length,
    STATISTICAL_CANDIDATE: signals.filter(s => s.origin === 'STATISTICAL_CANDIDATE').length,
    CROSS_FAMILY_CANDIDATE: signals.filter(s => s.origin === 'CROSS_FAMILY_CANDIDATE').length,
    NEAR_MISS: signals.filter(s => s.isNearMiss).length,
    L0: summaryBreakdown.l0Scopes,
    L1: signals.filter(s => s.graduationLevel === 'L1_REMARKABLE_STRUCTURE').length,
    L2: signals.filter(s => s.graduationLevel === 'L2_CANDIDATE_SUPER_SIGNAL').length,
    L3: summaryBreakdown.activeL3,
    INSUFFICIENT_EVIDENCE: summaryBreakdown.insufficientScopes
  };

  return {
    available: true,
    signals,
    gateL0OrInsufficient,
    scopeCoverageMatrix,
    categoryCounts,
    summaryBreakdown,
    nativeParity,
    nativeBeforeCensor,
    continuity: sga.slice_1_baseline_continuity || null,
    guard: cleanGuard
  };
}

/**
 * 9. Cross-Match Exploratory Scatter Plot Dataset (P1).
 * Purely descriptive point cloud across currently loaded matches (NO regression fit, NO causal claim).
 */
export const SCATTER_AXIS_CATALOG = Object.freeze([
  {
    id: 'shots_ctx_gap',
    label: 'Écart SHOTS contextuel (H − A)',
    unit: 'shots/match',
    producer: 'SS_RCS_CONTEXTUAL',
    extract: m => {
      const h = m.family_primitives?.SHOTS?.orientations?.HOME?.unified?.contextual_estimator;
      const a = m.family_primitives?.SHOTS?.orientations?.AWAY?.unified?.contextual_estimator;
      return isFiniteNum(h) && isFiniteNum(a) ? h - a : null;
    }
  },
  {
    id: 'corners_ctx_gap',
    label: 'Écart CORNERS contextuel (H − A)',
    unit: 'corners/match',
    producer: 'SS_RCS_CONTEXTUAL',
    extract: m => {
      const h = m.family_primitives?.CORNERS?.orientations?.HOME?.unified?.contextual_estimator;
      const a = m.family_primitives?.CORNERS?.orientations?.AWAY?.unified?.contextual_estimator;
      return isFiniteNum(h) && isFiniteNum(a) ? h - a : null;
    }
  },
  {
    id: 'sot_coupled_gap',
    label: 'Écart SOT couplé (H − A)',
    unit: 'sot/match',
    producer: 'SS_RCS_MD3_COUPLED',
    extract: m => {
      const h = m.family_primitives?.SOT?.orientations?.HOME?.unified?.coupled_expected_sot;
      const a = m.family_primitives?.SOT?.orientations?.AWAY?.unified?.coupled_expected_sot;
      return isFiniteNum(h) && isFiniteNum(a) ? h - a : null;
    }
  },
  {
    id: 'throws_ctx_gap',
    label: 'Écart THROWS contextuel (H − A)',
    unit: 'throws/match',
    producer: 'SS_RCS_CONTEXTUAL',
    extract: m => {
      const h = m.family_primitives?.THROWS?.orientations?.HOME?.unified?.contextual_estimator;
      const a = m.family_primitives?.THROWS?.orientations?.AWAY?.unified?.contextual_estimator;
      return isFiniteNum(h) && isFiniteNum(a) ? h - a : null;
    }
  },
  {
    id: 'fcr_home',
    label: 'Field Control Ratio (HOME)',
    unit: 'ratio [0–1]',
    producer: 'V9_TACTICAL_GOLD',
    extract: m =>
      m.statistical_model_diagnostic?.native_mechanisms_inventory?.mechanisms?.territorial_control?.transformed_score
        ?.field_control_ratio_home ?? null
  },
  {
    id: 'trg_home_factor',
    label: 'Multiplicateur TRG Quality (HOME · Goals L4)',
    unit: 'mult (neutre=1.00)',
    producer: 'V9_L4_GOALS',
    extract: m =>
      m.statistical_model_diagnostic?.native_mechanisms_inventory?.mechanisms?.trg_quality?.v9_effective_value
        ?.home_factor ?? null
  },
  {
    id: 'match_openness_z',
    label: 'Match Openness Z-Score',
    unit: 'σ (z-score)',
    producer: 'V9_TACTICAL_GOLD',
    extract: m =>
      m.statistical_model_diagnostic?.native_mechanisms_inventory?.mechanisms?.match_openness?.transformed_score
        ?.match_openness_z_score ?? null
  },
  {
    id: 'elo_diff',
    label: 'Écart Elo pré-match (H − A)',
    unit: 'pts Elo',
    producer: 'FOOTBALL_INTELLIGENCE',
    extract: m =>
      m.statistical_model_diagnostic?.native_mechanisms_inventory?.mechanisms?.elo_and_opponent_quality?.transformed_score
        ?.elo_diff_home_minus_away ?? null
  },
  {
    id: 'net_justice_tension',
    label: 'Net Justice Tension (Brut)',
    unit: 'z-tension',
    producer: 'FE_CONTEXT_MASTER',
    extract: m => m.contextual_confrontation?.net_justice_tension_raw ?? null
  },
  {
    id: 'shots_b1_disagreement_home',
    label: 'Désaccord Ctx − λ B1 (SHOTS HOME)',
    unit: 'shots/match',
    producer: 'SS_RCS vs V9_TEAM_B1',
    extract: m => m.family_primitives?.SHOTS?.orientations?.HOME?.unified?.estimator_disagreement_vs_b1 ?? null
  }
]);

export function buildCrossMatchScatterDataset(loadedLeagues = {}, xAxisId = 'fcr_home', yAxisId = 'corners_ctx_gap', options = {}) {
  const xMeta = SCATTER_AXIS_CATALOG.find(a => a.id === xAxisId) || SCATTER_AXIS_CATALOG[0];
  const yMeta = SCATTER_AXIS_CATALOG.find(a => a.id === yAxisId) || SCATTER_AXIS_CATALOG[1];
  const totalPopulation = options.totalPopulation || 146;
  const selectedMatchId = options.selectedMatchId || '';

  const points = [];
  let loadedMatchCount = 0;

  for (const [leaguePath, bundle] of Object.entries(loadedLeagues || {})) {
    const matches = bundle?.doc?.matches || [];
    for (const m of matches) {
      loadedMatchCount += 1;
      const x = xMeta.extract(m);
      const y = yMeta.extract(m);
      if (!isFiniteNum(x) || !isFiniteNum(y)) continue;
      points.push({
        matchId: m.match_id,
        fixture: m.fixture,
        league: m.league,
        leaguePath,
        x,
        y,
        isSelected: m.match_id === selectedMatchId,
        dominationPattern: m.cross_market_signature?.domination_pattern || 'UNKNOWN'
      });
    }
  }

  return {
    xAxis: xMeta,
    yAxis: yMeta,
    points,
    loadedMatchCount,
    plottedCount: points.length,
    totalPopulation,
    coveragePct: totalPopulation > 0 ? (points.length / totalPopulation) * 100 : 0,
    guard:
      'Nuage descriptif exploratoire sur les rencontres chargées (aucune droite de régression, aucun ajustement prédictif, aucune interprétation causale).'
  };
}

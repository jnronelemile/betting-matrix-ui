/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J3)
 * Pure Comparative Investigation Engine (Zero Predictive Recalculation)
 *
 * Strictly grounded in verified `ss_3g_shadow/2.0` and `team_series_history/1.0` contracts.
 * Enforces:
 * - 8 Comparative Radar modes with explicit references, units, horizons, and zero invented percentiles.
 * - Triple Radar (Historical / Native Model B1 / Contextual) supporting BOTH Common Reference and Native Reference modes.
 * - Strict defensive attribution: HOME's own concessions read from orientations.AWAY mirror (and vice versa),
 *   direct MD-3 counts for SOT, native ratios (NEVER 2 - concessions/reference), orientation LOWER_IS_BETTER.
 * - On-demand `serie_stats_*.json` loader with strict metadata/session validation and verified `subject_side` count extraction.
 * - Missing values never coerced to 0; q20-q80 never presented as a predictive confidence interval.
 */

import { SS3G_FAMILIES } from './statisticalIntelligenceLoader.js';
import {
  COMPARATIVE_COLOR_MODES,
  extractMatchFamilyMetricPair,
  METRIC_ORIENTATIONS,
  resolveDynamicComparativeState
} from './statisticalIntelligenceMetricRegistry.js';
import { TRIPLE_RADAR_REF_MODES } from './statisticalIntelligencePresentation.js';
import { areSessionsCompatible, getSeriesStatsUrl } from './titaniumLoader.js';

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

const FAMILY_LABELS = Object.freeze({
  SHOTS: 'Shots',
  SOT: 'SOT',
  CORNERS: 'Corners',
  THROWS: 'Throws'
});

const FAMILY_UNITS = Object.freeze({
  SHOTS: 'shots/match',
  SOT: 'sot/match',
  CORNERS: 'corners/match',
  THROWS: 'throws/match'
});

function safeRatio(value, ref) {
  if (!isFiniteNum(value) || !isFiniteNum(ref) || ref <= 0) return null;
  return value / ref;
}

/**
 * Helper to build one standardized radar axis from an extracted metric pair.
 */
function buildAxisFromPair({
  id,
  label,
  shortLabel,
  pair,
  colorMode,
  customHomeRef = undefined,
  customAwayRef = undefined,
  referenceLabel = '',
  extraNotes = []
}) {
  const homeVal = pair?.homeValue ?? null;
  const awayVal = pair?.awayValue ?? null;
  const homeRef = customHomeRef !== undefined ? customHomeRef : pair?.homeRef ?? null;
  const awayRef = customAwayRef !== undefined ? customAwayRef : pair?.awayRef ?? null;
  const orientation = pair?.meta?.orientation || METRIC_ORIENTATIONS.DESCRIPTIVE_ONLY;

  const homePlot = safeRatio(homeVal, homeRef);
  const awayPlot = safeRatio(awayVal, awayRef);

  const comparativeState = resolveDynamicComparativeState({
    homeValue: homeVal,
    awayValue: awayVal,
    homeRef,
    awayRef,
    orientation,
    colorMode,
    hasContradiction: Boolean(pair?.hasContradiction),
    contradictionReasons: pair?.contradictionReasons || []
  });

  return {
    id,
    family: pair?.family || null,
    label,
    shortLabel,
    unit: pair?.meta?.unit || '',
    producer: pair?.meta?.producer || '',
    horizon: pair?.meta?.horizon || '',
    scope: pair?.meta?.scope || '',
    orientation,
    homeValue: homeVal,
    awayValue: awayVal,
    homeRef,
    awayRef,
    homePlot,
    awayPlot,
    referenceLabel: referenceLabel || pair?.meta?.referencePopulation || '',
    diagnosticAlerts: pair?.diagnosticAlerts || [],
    hasContradiction: Boolean(pair?.hasContradiction),
    contradictionReasons: pair?.contradictionReasons || [],
    scientificGuard: pair?.meta?.scientificGuard || null,
    extraNotes: extraNotes.filter(Boolean),
    comparativeState
  };
}

/**
 * Computes an untruncated radar max across axes (never silently caps extreme ratios).
 */
export function computeRadarDynamicMax(axes = [], minFloor = 1.5) {
  let maxObserved = 0;
  for (const ax of axes) {
    if (isFiniteNum(ax?.homePlot) && ax.homePlot > maxObserved) maxObserved = ax.homePlot;
    if (isFiniteNum(ax?.awayPlot) && ax.awayPlot > maxObserved) maxObserved = ax.awayPlot;
  }
  if (maxObserved <= 0) return minFloor;
  // Always strictly >= maxObserved with breathing room, rounded cleanly to 0.1
  return Math.max(minFloor, Math.ceil((maxObserved * 1.08) * 10) / 10);
}

/**
 * Builds one of the 8 canonical Comparative Statistical Radar modes for a detailed SS-3G match.
 */
export function buildRadarProfile(
  ss3gMatch,
  mode = 'statistical_strength',
  colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
) {
  if (!ss3gMatch) {
    return {
      mode,
      title: 'Radar indisponible',
      subtitle: 'Aucune rencontre SS-3G chargée.',
      scaleUnitLabel: 'ratio / réf.',
      referenceBaseline: 1.0,
      isDefensiveNativeRatio: false,
      axes: [],
      maxPlotValue: 1.5,
      warnings: []
    };
  }

  const warnings = [];
  let title = '';
  let subtitle = '';
  let isDefensiveNativeRatio = false;
  let axes = [];

  if (mode === 'offensive_profile') {
    title = 'Offensive Profile';
    subtitle = 'Production propre (SHOTS, SOT direct MD-3, CORNERS), précision SOT C1/C0 et forme Shots L5 WMA — indexés sur leurs références (1.00 = réf.).';
    for (const fam of ['SHOTS', 'SOT', 'CORNERS']) {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'own_production');
      axes.push(
        buildAxisFromPair({
          id: `off_${fam.toLowerCase()}`,
          label: `${FAMILY_LABELS[fam]} Prod.`,
          shortLabel: `${FAMILY_LABELS[fam]}`,
          pair,
          colorMode,
          referenceLabel: fam === 'SOT' ? 'direct_reference_mean_sot' : 'venue_reference'
        })
      );
    }
    // 4th axis: SOT Conditional Precision C1 / C0_precision (pure dimensionless ratio)
    const sotH = ss3gMatch.family_primitives?.SOT?.orientations?.HOME?.arms || null;
    const sotA = ss3gMatch.family_primitives?.SOT?.orientations?.AWAY?.arms || null;
    const c1H = isFiniteNum(sotH?.C1_precision) ? sotH.C1_precision : null;
    const c0H = isFiniteNum(sotH?.C0_precision) ? sotH.C0_precision : null;
    const c1A = isFiniteNum(sotA?.C1_precision) ? sotA.C1_precision : null;
    const c0A = isFiniteNum(sotA?.C0_precision) ? sotA.C0_precision : null;
    axes.push(
      buildAxisFromPair({
        id: 'off_sot_precision',
        label: 'SOT Precision C1',
        shortLabel: 'SOT C1/C0',
        pair: {
          family: 'SOT',
          homeValue: c1H,
          awayValue: c1A,
          homeRef: c0H,
          awayRef: c0A,
          hasContradiction: false,
          contradictionReasons: [],
          diagnosticAlerts: [],
          meta: {
            unit: 'ratio SOT/Shots',
            producer: 'SS_3A_PRECISION',
            horizon: 'CURRENT_SEASON_VENUE',
            scope: 'TEAM',
            orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER,
            referencePopulation: 'C0_precision (venue precision anchor)'
          }
        },
        colorMode,
        referenceLabel: 'C0_precision'
      })
    );
    // 5th axis: Shots L5 WMA vs league_mean_anchor
    const l5Shots = extractMatchFamilyMetricPair(ss3gMatch, 'SHOTS', 'l5_wma');
    axes.push(
      buildAxisFromPair({
        id: 'off_shots_l5',
        label: 'Shots L5 WMA',
        shortLabel: 'Shots L5',
        pair: l5Shots,
        colorMode,
        referenceLabel: 'league_mean_anchor (FE Tactical Gold)',
        extraNotes: ['Horizon TARGET_LEAGUE_L5_MIXED_VENUE (distinct de CURRENT_SEASON_VENUE).']
      })
    );
    warnings.push('Ce mode juxtapose des ratios issus de références distinctes (venue_reference, C0_precision, league_mean_anchor) : comparer HOME vs AWAY sur chaque axe, sans assimiler deux axes de références différentes.');
    warnings.push('Les métriques tactiques sans ancre ligue (Box Penetration MD-5, Possession, Field Tilt) sont restituées en valeurs brutes dans le panneau Profil Structurel.');
  } else if (mode === 'defensive_profile') {
    title = 'Defensive Profile';
    subtitle = 'Concessions propres subies rapportées à leur référence venue (ratios natifs, SANS transformation 2 - r). Rayon plus petit = meilleure résistance défensive.';
    isDefensiveNativeRatio = true;
    axes = SS3G_FAMILIES.map(fam => {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'own_concessions');
      return buildAxisFromPair({
        id: `def_${fam.toLowerCase()}`,
        label: `${FAMILY_LABELS[fam]} Concédés`,
        shortLabel: `${FAMILY_LABELS[fam]} Conc.`,
        pair,
        colorMode,
        referenceLabel: fam === 'SOT' ? 'direct_reference_mean_sot' : 'venue_reference',
        extraNotes: [
          fam === 'THROWS'
            ? 'THROWS concédés : CONTEXT_DEPENDENT (neutre en Performance Superiority).'
            : 'Orientation LOWER_IS_BETTER : valeur plus basse = résistance défensive supérieure.'
        ]
      });
    });
    warnings.push('Lecture défensive inversée : HOME/AWAY portent leurs propres concessions subies (miroir opposé). Ratio natif conservé sans transformation 2 - r.');
  } else if (mode === 'recent_form_l5') {
    title = 'Recent Form L5';
    subtitle = 'Forme récente L5 WMA ligue (TARGET_LEAGUE_L5_MIXED_VENUE) rapportée à league_mean_anchor (FE Tactical Gold).';
    axes = SS3G_FAMILIES.map(fam => {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'l5_wma');
      const md7H = ss3gMatch.statistical_match_dna?.team_contextual_regime?.HOME?.statistical_acceleration_and_schedule_md7?.families?.[fam];
      const md7A = ss3gMatch.statistical_match_dna?.team_contextual_regime?.AWAY?.statistical_acceleration_and_schedule_md7?.families?.[fam];
      const slopeNote =
        isFiniteNum(md7H?.l5_slope_league_robust) || isFiniteNum(md7A?.l5_slope_league_robust)
          ? `Pente robuste L5 : H=${isFiniteNum(md7H?.l5_slope_league_robust) ? md7H.l5_slope_league_robust.toFixed(2) : 'N/D'} / A=${isFiniteNum(md7A?.l5_slope_league_robust) ? md7A.l5_slope_league_robust.toFixed(2) : 'N/D'}`
          : null;
      return buildAxisFromPair({
        id: `l5_${fam.toLowerCase()}`,
        label: `${FAMILY_LABELS[fam]} L5 WMA`,
        shortLabel: `${FAMILY_LABELS[fam]} L5`,
        pair,
        colorMode,
        referenceLabel: 'league_mean_anchor',
        extraNotes: [slopeNote]
      });
    });
    warnings.push('Horizon L5 mixte (domicile + extérieur en ligue cible), non directement équivalent à CURRENT_SEASON_VENUE.');
  } else if (mode === 'opponent_interaction') {
    title = 'Opponent Interaction';
    subtitle = 'Concessions adverses miroirs (opportunité offerte à chaque attaque) rapportées à la référence venue.';
    axes = SS3G_FAMILIES.map(fam => {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'opponent_concessions');
      const hInt = ss3gMatch.statistical_match_dna?.opponent_interaction?.HOME_ATTACK_VS_AWAY_DEFENSE?.families?.[fam];
      const aInt = ss3gMatch.statistical_match_dna?.opponent_interaction?.AWAY_ATTACK_VS_HOME_DEFENSE?.families?.[fam];
      const dirNote =
        hInt?.interaction_direction || aInt?.interaction_direction
          ? `Interaction : H att=${hInt?.interaction_direction || 'N/D'} · A att=${aInt?.interaction_direction || 'N/D'}`
          : null;
      return buildAxisFromPair({
        id: `opp_${fam.toLowerCase()}`,
        label: `${FAMILY_LABELS[fam]} Adv. Conc.`,
        shortLabel: `${FAMILY_LABELS[fam]} Opp`,
        pair,
        colorMode,
        referenceLabel: fam === 'SOT' ? 'direct_reference_mean_sot' : 'venue_reference',
        extraNotes: [dirNote]
      });
    });
  } else if (mode === 'native_model_profile') {
    title = 'Native Model Profile (V9 Team B1)';
    subtitle = 'Lambdas natifs publiés Team B1 rapportés à leur ancre FE Tactical Gold (league_mean_anchor).';
    axes = SS3G_FAMILIES.map(fam => {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'b1_lambda');
      const dH = ss3gMatch.statistical_model_diagnostic?.families?.[fam]?.HOME?.lambda_and_compression_md1;
      const dA = ss3gMatch.statistical_model_diagnostic?.families?.[fam]?.AWAY?.lambda_and_compression_md1;
      const compNote =
        dH?.compression_regime || dA?.compression_regime
          ? `Compression B1 : H=${dH?.compression_regime || 'N/D'} · A=${dA?.compression_regime || 'N/D'}`
          : null;
      return buildAxisFromPair({
        id: `b1_${fam.toLowerCase()}`,
        label: `${FAMILY_LABELS[fam]} λ B1`,
        shortLabel: `${FAMILY_LABELS[fam]} B1`,
        pair,
        colorMode,
        referenceLabel: 'league_mean_anchor',
        extraNotes: [compNote]
      });
    });
  } else if (mode === 'contextual_estimate_profile') {
    title = 'Contextual Estimate Profile (SS-RCS / MD-3)';
    subtitle = 'Estimateurs contextualisés (production × concessions adverses) rapportés à venue_reference (common_reference_sot pour SOT).';
    axes = SS3G_FAMILIES.map(fam => {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'contextual_estimator');
      return buildAxisFromPair({
        id: `ctx_${fam.toLowerCase()}`,
        label: `${FAMILY_LABELS[fam]} Contextuel`,
        shortLabel: `${FAMILY_LABELS[fam]} Ctx`,
        pair,
        colorMode,
        referenceLabel: fam === 'SOT' ? 'common_reference_sot' : 'venue_reference'
      });
    });
  } else if (mode === 'pre_compression_profile') {
    title = 'Pre-Compression Profile (MD-1 Counterfactual)';
    subtitle = 'Moyennes sources avant compression (sigma_floor / clip / shrink) rapportées à league_mean_anchor. Intensités diagnostiques, NON prédictions validées.';
    axes = SS3G_FAMILIES.map(fam => {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'pre_compression_raw');
      const md1H = ss3gMatch.statistical_model_diagnostic?.families?.[fam]?.HOME?.lambda_and_compression_md1;
      const md1A = ss3gMatch.statistical_model_diagnostic?.families?.[fam]?.AWAY?.lambda_and_compression_md1;
      const retNote =
        isFiniteNum(md1H?.deviation_retention_ratio) || isFiniteNum(md1A?.deviation_retention_ratio)
          ? `Rétention écart : H=${isFiniteNum(md1H?.deviation_retention_ratio) ? `${(md1H.deviation_retention_ratio * 100).toFixed(0)}%` : 'N/D'} / A=${isFiniteNum(md1A?.deviation_retention_ratio) ? `${(md1A.deviation_retention_ratio * 100).toFixed(0)}%` : 'N/D'}`
          : null;
      return buildAxisFromPair({
        id: `pre_${fam.toLowerCase()}`,
        label: `${FAMILY_LABELS[fam]} Pré-Comp.`,
        shortLabel: `${FAMILY_LABELS[fam]} Pré`,
        pair,
        colorMode,
        referenceLabel: 'league_mean_anchor',
        extraNotes: [retNote]
      });
    });
    warnings.push('Intensités contrefactuelles MD-1 uniquement diagnostiques — ne jamais interpréter comme des prédictions calibrées.');
  } else {
    // Default: statistical_strength
    title = 'Statistical Strength';
    subtitle = 'Production propre saison venue rapportée à la référence venue (SHOTS, SOT direct MD-3, CORNERS, THROWS).';
    axes = SS3G_FAMILIES.map(fam => {
      const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'own_production');
      return buildAxisFromPair({
        id: `str_${fam.toLowerCase()}`,
        label: `${FAMILY_LABELS[fam]} Prod.`,
        shortLabel: FAMILY_LABELS[fam],
        pair,
        colorMode,
        referenceLabel: fam === 'SOT' ? 'direct_reference_mean_sot' : 'venue_reference'
      });
    });
  }

  return {
    mode,
    title,
    subtitle,
    scaleUnitLabel: 'ratio / réf. (1.00 = baseline)',
    referenceBaseline: 1.0,
    isDefensiveNativeRatio,
    axes,
    maxPlotValue: computeRadarDynamicMax(axes, 1.5),
    warnings
  };
}

/**
 * Builds the Triple Radar Estimator Comparison (Historical vs Native Model B1 vs Contextual)
 * supporting BOTH `COMMON_REFERENCE` and `NATIVE_REFERENCE` comparison modes.
 */
export function buildTripleEstimatorRadars(
  ss3gMatch,
  {
    referenceMode = TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE,
    colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE
  } = {}
) {
  if (!ss3gMatch) {
    return {
      referenceMode,
      scalesSynchronized: false,
      sharedMaxPlotValue: 1.5,
      referenceAuditRows: [],
      guardNote: 'Aucune rencontre SS-3G chargée.',
      radars: []
    };
  }

  const isCommon = referenceMode === TRIPLE_RADAR_REF_MODES.COMMON_REFERENCE;

  // Build explicit reference audit table across the 4 families
  const referenceAuditRows = SS3G_FAMILIES.map(fam => {
    const histPair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'own_production');
    const b1Pair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'b1_lambda');
    const ctxPair = extractMatchFamilyMetricPair(ss3gMatch, fam, 'contextual_estimator');

    // Common reference per family: Series venue baseline (direct_reference_mean_sot for SOT)
    const commonHomeRef = histPair.homeRef;
    const commonAwayRef = histPair.awayRef;
    const unitsIdentical =
      histPair.meta?.unit?.replace(/^lambda \(|\)$/g, '') === b1Pair.meta?.unit?.replace(/^lambda \(|\)$/g, '') &&
      histPair.meta?.unit?.replace(/^lambda \(|\)$/g, '') === ctxPair.meta?.unit?.replace(/^lambda \(|\)$/g, '');
    const commonEligible =
      unitsIdentical && isFiniteNum(commonHomeRef) && commonHomeRef > 0 && isFiniteNum(commonAwayRef) && commonAwayRef > 0;

    return {
      family: fam,
      unit: FAMILY_UNITS[fam],
      unitsIdentical,
      commonEligible,
      commonRefName: fam === 'SOT' ? 'direct_reference_mean_sot' : 'venue_reference',
      commonHomeRef,
      commonAwayRef,
      nativeRefs: {
        historical: {
          name: fam === 'SOT' ? 'direct_reference_mean_sot' : 'venue_reference',
          home: histPair.homeRef,
          away: histPair.awayRef
        },
        nativeModel: {
          name: 'league_mean_anchor',
          home: b1Pair.homeRef,
          away: b1Pair.awayRef
        },
        contextual: {
          name: fam === 'SOT' ? 'common_reference_sot' : 'venue_reference',
          home: ctxPair.homeRef,
          away: ctxPair.awayRef
        }
      },
      pairs: { historical: histPair, nativeModel: b1Pair, contextual: ctxPair }
    };
  });

  const makeAxes = estimatorKey =>
    referenceAuditRows.map(row => {
      const pair = row.pairs[estimatorKey];
      const useCommon = isCommon && row.commonEligible;
      return buildAxisFromPair({
        id: `triple_${estimatorKey}_${row.family.toLowerCase()}`,
        label: FAMILY_LABELS[row.family],
        shortLabel: FAMILY_LABELS[row.family],
        pair,
        colorMode,
        customHomeRef: useCommon ? row.commonHomeRef : pair.homeRef,
        customAwayRef: useCommon ? row.commonAwayRef : pair.awayRef,
        referenceLabel: useCommon
          ? `${row.commonRefName} (réf. commune)`
          : `${row.nativeRefs[estimatorKey].name} (réf. native)`
      });
    });

  const histAxes = makeAxes('historical');
  const b1Axes = makeAxes('nativeModel');
  const ctxAxes = makeAxes('contextual');

  const allCommonEligible = referenceAuditRows.every(r => r.commonEligible);
  const scalesSynchronized = isCommon && allCommonEligible;
  const sharedMaxPlotValue = computeRadarDynamicMax([...histAxes, ...b1Axes, ...ctxAxes], 1.5);

  const radars = [
    {
      id: 'historical',
      title: 'Historical Profile',
      producerTag: 'SS_RCS_SERIES / MD-3 Direct',
      horizonTag: 'CURRENT_SEASON_VENUE',
      axes: histAxes,
      maxPlotValue: scalesSynchronized ? sharedMaxPlotValue : computeRadarDynamicMax(histAxes, 1.5),
      referenceNote: isCommon ? 'Réf. commune (venue_reference / direct_ref_sot)' : 'Réf. native : venue_reference / direct_reference_mean_sot'
    },
    {
      id: 'nativeModel',
      title: 'Native Model Profile',
      producerTag: 'V9_TEAM_B1',
      horizonTag: 'PRE_MATCH_NATIVE',
      axes: b1Axes,
      maxPlotValue: scalesSynchronized ? sharedMaxPlotValue : computeRadarDynamicMax(b1Axes, 1.5),
      referenceNote: isCommon ? 'Réf. commune (venue_reference / direct_ref_sot)' : 'Réf. native : league_mean_anchor (FE Tactical Gold)'
    },
    {
      id: 'contextual',
      title: 'Contextual Profile',
      producerTag: 'SS_RCS_CONTEXTUAL / MD-3 Coupled',
      horizonTag: 'CURRENT_SEASON_VENUE × OPP',
      axes: ctxAxes,
      maxPlotValue: scalesSynchronized ? sharedMaxPlotValue : computeRadarDynamicMax(ctxAxes, 1.5),
      referenceNote: isCommon ? 'Réf. commune (venue_reference / direct_ref_sot)' : 'Réf. native : venue_reference / common_reference_sot'
    }
  ];

  return {
    referenceMode,
    scalesSynchronized,
    sharedMaxPlotValue,
    referenceAuditRows,
    guardNote: isCommon
      ? scalesSynchronized
        ? 'Échelles synchronisées sur dénominateur commun par famille et par côté (venue_reference HOME/AWAY ou direct_reference_mean_sot ; unités identiques vérifiées). Les horizons restent distincts (Season Venue vs Pre-Match Native B1 dont l’ancre native league_mean_anchor est symétrique H/A).'
        : 'Certaines familles manquent de référence commune valide ; les échelles restent locales sans troncature.'
      : 'Mode Références Natives : chaque radar utilise l’ancre propre à son producteur (league_mean_anchor symétrique ≠ venue_reference asymétrique H/A ≠ common_reference_sot). Ne pas considérer deux ratios natifs issus de références différentes comme directement équivalents.',
    radars
  };
}

/**
 * Builds the Dominance Differential items across all 4 families for the active metric kind & color mode.
 */
export function buildDominanceDifferential(
  ss3gMatch,
  { metricKind = 'contextual_estimator', colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE } = {}
) {
  if (!ss3gMatch) return [];
  return SS3G_FAMILIES.map(fam => {
    const pair = extractMatchFamilyMetricPair(ss3gMatch, fam, metricKind);
    const state = resolveDynamicComparativeState({
      homeValue: pair.homeValue,
      awayValue: pair.awayValue,
      homeRef: pair.homeRef,
      awayRef: pair.awayRef,
      orientation: pair.meta?.orientation,
      colorMode,
      hasContradiction: pair.hasContradiction,
      contradictionReasons: pair.contradictionReasons
    });
    return {
      family: fam,
      label: FAMILY_LABELS[fam],
      unit: FAMILY_UNITS[fam],
      pair,
      state
    };
  });
}

/**
 * Builds structured Grouped Bar datasets for the 3 analytical comparisons:
 * - 'prod_vs_concessions': Own production vs Opponent concessions (attacking mirror)
 * - 'venue_vs_l5': Season Venue Own Production vs Recent Form L5 WMA
 * - 'estimators': Historical vs Pre-Compression vs Native B1 vs Contextual
 */
export function buildGroupedBarDataset(ss3gMatch, variant = 'prod_vs_concessions', focusedFamily = 'ALL') {
  if (!ss3gMatch) return { title: '', subtitle: '', warning: null, groups: [] };
  const families = focusedFamily !== 'ALL' && SS3G_FAMILIES.includes(focusedFamily) ? [focusedFamily] : SS3G_FAMILIES;

  if (variant === 'venue_vs_l5') {
    return {
      title: 'Production Saison Venue vs Forme Récente L5 (WMA Ligue)',
      subtitle: 'Comparaison descriptive par famille — attention à la différence d’horizon (CURRENT_SEASON_VENUE vs TARGET_LEAGUE_L5_MIXED_VENUE).',
      warning: 'MD-7 : L5 WMA ligue mélange domicile et extérieur ; ne constitue pas une accélération pure à lieu identique.',
      groups: families.map(fam => {
        const own = extractMatchFamilyMetricPair(ss3gMatch, fam, 'own_production');
        const l5 = extractMatchFamilyMetricPair(ss3gMatch, fam, 'l5_wma');
        return {
          id: fam,
          label: FAMILY_LABELS[fam],
          unit: FAMILY_UNITS[fam],
          referenceValue: own.homeRef,
          bars: [
            { key: 'h_venue', label: 'H Saison', side: 'HOME', value: own.homeValue, variant: 'solid' },
            { key: 'h_l5', label: 'H L5 WMA', side: 'HOME', value: l5.homeValue, variant: 'striped' },
            { key: 'a_venue', label: 'A Saison', side: 'AWAY', value: own.awayValue, variant: 'solid' },
            { key: 'a_l5', label: 'A L5 WMA', side: 'AWAY', value: l5.awayValue, variant: 'striped' }
          ]
        };
      })
    };
  }

  if (variant === 'estimators') {
    return {
      title: 'Confrontation des Estimateurs : Historique · Pré-Comp · Natif B1 · Contextuel',
      subtitle: 'Comparaison en unités natives par famille (sans lissage caché).',
      warning: 'Pré-Compression MD-1 = intensité diagnostique contrefactuelle, NON une prédiction validée.',
      groups: families.map(fam => {
        const own = extractMatchFamilyMetricPair(ss3gMatch, fam, 'own_production');
        const pre = extractMatchFamilyMetricPair(ss3gMatch, fam, 'pre_compression_raw');
        const b1 = extractMatchFamilyMetricPair(ss3gMatch, fam, 'b1_lambda');
        const ctx = extractMatchFamilyMetricPair(ss3gMatch, fam, 'contextual_estimator');
        return {
          id: fam,
          label: FAMILY_LABELS[fam],
          unit: FAMILY_UNITS[fam],
          bars: [
            { key: 'h_hist', label: 'H Hist.', side: 'HOME', value: own.homeValue, variant: 'muted' },
            { key: 'h_pre', label: 'H Pré-B1', side: 'HOME', value: pre.homeValue, variant: 'outline' },
            { key: 'h_b1', label: 'H λ B1', side: 'HOME', value: b1.homeValue, variant: 'solid' },
            { key: 'h_ctx', label: 'H Ctx', side: 'HOME', value: ctx.homeValue, variant: 'accent' },
            { key: 'a_hist', label: 'A Hist.', side: 'AWAY', value: own.awayValue, variant: 'muted' },
            { key: 'a_pre', label: 'A Pré-B1', side: 'AWAY', value: pre.awayValue, variant: 'outline' },
            { key: 'a_b1', label: 'A λ B1', side: 'AWAY', value: b1.awayValue, variant: 'solid' },
            { key: 'a_ctx', label: 'A Ctx', side: 'AWAY', value: ctx.awayValue, variant: 'accent' }
          ]
        };
      })
    };
  }

  // Default: prod_vs_concessions
  return {
    title: 'Production Propre vs Concessions Adverses Miroirs',
    subtitle: 'Confronte ce que chaque équipe produit à ce que son adversaire concède (SOT direct MD-3 uniquement).',
    warning: null,
    groups: families.map(fam => {
      const own = extractMatchFamilyMetricPair(ss3gMatch, fam, 'own_production');
      const opp = extractMatchFamilyMetricPair(ss3gMatch, fam, 'opponent_concessions');
      return {
        id: fam,
        label: FAMILY_LABELS[fam],
        unit: FAMILY_UNITS[fam],
        bars: [
          { key: 'h_prod', label: 'H Prod.', side: 'HOME', value: own.homeValue, variant: 'solid' },
          { key: 'h_opp', label: 'A Concède', side: 'HOME', value: opp.homeValue, variant: 'striped' },
          { key: 'a_prod', label: 'A Prod.', side: 'AWAY', value: own.awayValue, variant: 'solid' },
          { key: 'a_opp', label: 'H Concède', side: 'AWAY', value: opp.awayValue, variant: 'striped' }
        ]
      };
    })
  };
}

/**
 * Builds Dumbbell datasets for:
 * - 'b1_vs_contextual': Native Team B1 Lambda vs Contextual Estimator (HOME & AWAY per family)
 * - 'pre_vs_b1': Pre-Compression Raw Source Mean vs Published Team B1 Lambda (MD-1 attenuation)
 * - 'structural_profile': Tactical & Box Penetration Football Intelligence metrics without league anchors
 */
export function buildDumbbellDataset(
  ss3gMatch,
  variant = 'b1_vs_contextual',
  colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE,
  focusedFamily = 'ALL'
) {
  if (!ss3gMatch) return { title: '', subtitle: '', leftLegend: '', rightLegend: '', rows: [] };
  const families = focusedFamily !== 'ALL' && SS3G_FAMILIES.includes(focusedFamily) ? [focusedFamily] : SS3G_FAMILIES;

  if (variant === 'pre_vs_b1') {
    const rows = [];
    for (const fam of families) {
      const pre = extractMatchFamilyMetricPair(ss3gMatch, fam, 'pre_compression_raw');
      const b1 = extractMatchFamilyMetricPair(ss3gMatch, fam, 'b1_lambda');
      for (const side of ['HOME', 'AWAY']) {
        const md1 = ss3gMatch.statistical_model_diagnostic?.families?.[fam]?.[side]?.lambda_and_compression_md1;
        const leftVal = side === 'HOME' ? pre.homeValue : pre.awayValue;
        const rightVal = side === 'HOME' ? b1.homeValue : b1.awayValue;
        const anchor = side === 'HOME' ? b1.homeRef : b1.awayRef;
        const satHit = Boolean(ss3gMatch.statistical_model_diagnostic?.families?.[fam]?.[side]?.anchors_and_standardization?.saturation_cap_hit);
        rows.push({
          id: `${fam}_${side}_pre_b1`,
          label: `${FAMILY_LABELS[fam]} · ${side === 'HOME' ? 'H' : 'A'}`,
          side,
          family: fam,
          unit: FAMILY_UNITS[fam],
          leftValue: leftVal,
          rightValue: rightVal,
          referenceValue: anchor,
          delta: isFiniteNum(leftVal) && isFiniteNum(rightVal) ? rightVal - leftVal : null,
          tone: satHit ? 'warning' : side === 'HOME' ? 'home' : 'away',
          badge: satHit ? 'MD-1 Cap' : md1?.compression_regime ? (md1.compression_regime.includes('DOWNWARD') ? '↓ Comp.' : md1.compression_regime.includes('UPWARD') ? '↑ Pull' : null) : null,
          tooltip: `${fam} ${side} — Pré-Compression: ${isFiniteNum(leftVal) ? leftVal.toFixed(2) : 'N/D'} → λ B1 publié: ${isFiniteNum(rightVal) ? rightVal.toFixed(2) : 'N/D'} (ancre ${isFiniteNum(anchor) ? anchor.toFixed(2) : 'N/D'})${satHit ? ' · Saturation cap ±2.0 atteinte (alerte diagnostique MD-1)' : ''}`
        });
      }
    }
    return {
      title: 'Pré-Compression MD-1 vs Lambda Natif B1',
      subtitle: 'Visualise l’amplitude d’atténuation entre la moyenne source brute et le lambda publié Team B1.',
      leftLegend: 'Pré-Comp. (Brut)',
      rightLegend: 'λ Natif B1',
      rows
    };
  }

  if (variant === 'structural_profile') {
    const spH = ss3gMatch.statistical_match_dna?.team_statistical_dna?.HOME?.structural_profile || {};
    const spA = ss3gMatch.statistical_match_dna?.team_statistical_dna?.AWAY?.structural_profile || {};
    const bpH = ss3gMatch.statistical_match_dna?.team_statistical_dna?.HOME?.box_penetration_md5 || {};
    const bpA = ss3gMatch.statistical_match_dna?.team_statistical_dna?.AWAY?.box_penetration_md5 || {};

    const specs = [
      { id: 'possession', label: 'Possession (Saison)', unit: '%', h: spH.possession_avg_season, a: spA.possession_avg_season, orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT, horizon: 'CURRENT_SEASON' },
      { id: 'field_tilt', label: 'Field Tilt (L5)', unit: '%', h: spH.field_tilt_l5, a: spA.field_tilt_l5, orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER, horizon: 'L5' },
      { id: 'pass_acc', label: 'Pass Accuracy (Saison)', unit: '%', h: spH.pass_accuracy_pct_season, a: spA.pass_accuracy_pct_season, orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER, horizon: 'CURRENT_SEASON' },
      { id: 'box_share', label: 'Box Shot Share (MD-5 L5)', unit: '%', h: isFiniteNum(bpH.ratios?.box_shot_share_l5) ? bpH.ratios.box_shot_share_l5 * 100 : null, a: isFiniteNum(bpA.ratios?.box_shot_share_l5) ? bpA.ratios.box_shot_share_l5 * 100 : null, orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER, horizon: 'TARGET_LEAGUE_L5' },
      { id: 'touches_box', label: 'Touches Opp. Box (Saison)', unit: '/match', h: spH.touches_opp_box_season, a: spA.touches_opp_box_season, orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER, horizon: 'CURRENT_SEASON' },
      { id: 'shots_in_box', label: 'Shots Inside Box (MD-5 WMA)', unit: '/match', h: bpH.absolute_volumes_wma_league?.shots_inside_box_for, a: bpA.absolute_volumes_wma_league?.shots_inside_box_for, orientation: METRIC_ORIENTATIONS.HIGHER_IS_BETTER, horizon: 'TARGET_LEAGUE_L5' },
      { id: 'ppda', label: 'PPDA (L5 WMA · plus bas = pressing fort)', unit: 'passes/act.', h: spH.ppda_l5_wma_league, a: spA.ppda_l5_wma_league, orientation: METRIC_ORIENTATIONS.LOWER_IS_BETTER, horizon: 'TARGET_LEAGUE_L5' },
      { id: 'clearances', label: 'Clearances (Saison)', unit: '/match', h: spH.clearances_season, a: spA.clearances_season, orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT, horizon: 'CURRENT_SEASON' },
      { id: 'tackles', label: 'Tackles (Saison)', unit: '/match', h: spH.tackles_season, a: spA.tackles_season, orientation: METRIC_ORIENTATIONS.CONTEXT_DEPENDENT, horizon: 'CURRENT_SEASON' }
    ];

    const rows = specs.map(sp => {
      const state = resolveDynamicComparativeState({
        homeValue: isFiniteNum(sp.h) ? sp.h : null,
        awayValue: isFiniteNum(sp.a) ? sp.a : null,
        orientation: sp.orientation,
        colorMode
      });
      return {
        id: sp.id,
        label: sp.label,
        unit: sp.unit,
        leftValue: isFiniteNum(sp.h) ? sp.h : null,
        rightValue: isFiniteNum(sp.a) ? sp.a : null,
        delta: state.delta,
        comparativeState: state,
        tone: state.dominantTone,
        isTeamComparison: true,
        tooltip: `${sp.label} (${sp.horizon}) — HOME: ${isFiniteNum(sp.h) ? sp.h.toFixed(2) : 'N/D'} ${sp.unit} · AWAY: ${isFiniteNum(sp.a) ? sp.a.toFixed(2) : 'N/D'} ${sp.unit} · ${state.note}`
      };
    });

    return {
      title: 'Profil Structurel & Box Penetration (MD-5 · Valeurs Brutes sans Ancre Ligue)',
      subtitle: 'Comparaison directe HOME vs AWAY sans percentile inventé (chaque ligne possède son propre axe d’échelle).',
      leftLegend: 'HOME',
      rightLegend: 'AWAY',
      perRowScale: true,
      rows
    };
  }

  // Default: b1_vs_contextual
  const rows = [];
  for (const fam of families) {
    const b1 = extractMatchFamilyMetricPair(ss3gMatch, fam, 'b1_lambda');
    const ctx = extractMatchFamilyMetricPair(ss3gMatch, fam, 'contextual_estimator');
    for (const side of ['HOME', 'AWAY']) {
      const leftVal = side === 'HOME' ? b1.homeValue : b1.awayValue;
      const rightVal = side === 'HOME' ? ctx.homeValue : ctx.awayValue;
      const delta = isFiniteNum(leftVal) && isFiniteNum(rightVal) ? rightVal - leftVal : null;
      rows.push({
        id: `${fam}_${side}_b1_ctx`,
        label: `${FAMILY_LABELS[fam]} · ${side === 'HOME' ? 'H' : 'A'}`,
        side,
        family: fam,
        unit: FAMILY_UNITS[fam],
        leftValue: leftVal,
        rightValue: rightVal,
        delta,
        tone: side === 'HOME' ? 'home' : 'away',
        badge: isFiniteNum(delta) ? `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}` : null,
        tooltip: `${fam} ${side} — λ Natif B1: ${isFiniteNum(leftVal) ? leftVal.toFixed(2) : 'N/D'} vs Estimateur Contextuel: ${isFiniteNum(rightVal) ? rightVal.toFixed(2) : 'N/D'} (écart Ctx-B1: ${isFiniteNum(delta) ? `${delta >= 0 ? '+' : ''}${delta.toFixed(2)}` : 'N/D'})`
      });
    }
  }
  return {
    title: 'Lambda Natif B1 vs Estimateur Contextualisé (SS-RCS / MD-3)',
    subtitle: 'Écart descriptif entre la prédiction native Team B1 et l’estimateur contextualisé (non assimilable à un edge).',
    leftLegend: 'λ Natif B1',
    rightLegend: 'Contextuel',
    rows
  };
}

/**
 * Builds Historical Quantile Plot rows (q20 / q50 / q80 + mean + valid_count + estimators)
 * for one family or all 4 families. NEVER presents q20-q80 as a predictive confidence interval.
 */
export function buildQuantilePlotDataset(ss3gMatch, focusedFamily = 'SHOTS') {
  if (!ss3gMatch) return { family: focusedFamily, unit: '', rows: [] };
  const fam = SS3G_FAMILIES.includes(focusedFamily) ? focusedFamily : 'SHOTS';
  const fp = ss3gMatch.family_primitives?.[fam] || {};
  const b1 = extractMatchFamilyMetricPair(ss3gMatch, fam, 'b1_lambda');
  const ctx = extractMatchFamilyMetricPair(ss3gMatch, fam, 'contextual_estimator');

  const hOri = fp.orientations?.HOME || {};
  const aOri = fp.orientations?.AWAY || {};

  const makeRow = (id, label, side, role, qObj, markers = {}) => ({
    id,
    label,
    side,
    role,
    availability: qObj?.availability || 'UNAVAILABLE',
    unavailableReason: qObj?.unavailable_reason || null,
    subjectTeam: qObj?.subject_team || null,
    historyScope: qObj?.history_scope || null,
    validCount: Number.isInteger(qObj?.valid_count) ? qObj.valid_count : null,
    q20: isFiniteNum(qObj?.q20) ? qObj.q20 : null,
    q50: isFiniteNum(qObj?.q50) ? qObj.q50 : null,
    q80: isFiniteNum(qObj?.q80) ? qObj.q80 : null,
    mean: isFiniteNum(qObj?.mean) ? qObj.mean : null,
    dispersionIndex: isFiniteNum(qObj?.dispersion_index) ? qObj.dispersion_index : null,
    windowNote: qObj?.window_note || null,
    ...markers
  });

  return {
    family: fam,
    unit: FAMILY_UNITS[fam],
    scientificGuard:
      'Dispersion historique observée (q20 / q50 / q80 sur fenêtre récente ≤ 10 matchs). Ne jamais interpréter q20–q80 comme un intervalle de confiance prédictif.',
    rows: [
      makeRow('h_own', 'HOME — Prod. Propre (Venue)', 'HOME', 'OWN_PROD', hOri.own_venue_quantiles, {
        b1Marker: b1.homeValue,
        ctxMarker: ctx.homeValue,
        refMarker: ctx.homeRef
      }),
      makeRow('a_conc', 'AWAY — Concédés (Miroir Venue)', 'AWAY', 'OPP_CONC', hOri.opp_venue_quantiles, {
        refMarker: ctx.homeRef
      }),
      makeRow('a_own', 'AWAY — Prod. Propre (Venue)', 'AWAY', 'OWN_PROD', aOri.own_venue_quantiles, {
        b1Marker: b1.awayValue,
        ctxMarker: ctx.awayValue,
        refMarker: ctx.awayRef
      }),
      makeRow('h_conc', 'HOME — Concédés (Miroir Venue)', 'HOME', 'OPP_CONC', aOri.opp_venue_quantiles, {
        refMarker: ctx.awayRef
      })
    ]
  };
}

/**
 * Builds Market Comparison (Team vs Total vs H2H) across all 4 families.
 */
export function buildMarketComparisonRows(ss3gMatch) {
  if (!ss3gMatch) return [];
  const ce = ss3gMatch.conditional_expressions?.families || {};
  const diag = ss3gMatch.statistical_model_diagnostic?.families || {};
  const fp = ss3gMatch.family_primitives || {};

  return SS3G_FAMILIES.map(fam => {
    const b1 = extractMatchFamilyMetricPair(ss3gMatch, fam, 'b1_lambda');
    const ctx = extractMatchFamilyMetricPair(ss3gMatch, fam, 'contextual_estimator');
    const mt = ce[fam]?.match_total_expression || {};
    const h2h = ce[fam]?.h2h_expression || fp[fam]?.GLOBAL?.h2h || {};
    const gDiag = diag[fam]?.GLOBAL_AND_H2H || {};
    const recon = gDiag.total_vs_team_b1_reconciliation || {};
    const md2 = mt.asymmetric_cancellation_md2 || ss3gMatch.statistical_match_dna?.resultant_match_structure?.asymmetric_total_cancellation_md2?.[fam] || {};

    return {
      family: fam,
      label: FAMILY_LABELS[fam],
      unit: FAMILY_UNITS[fam],
      homeB1: b1.homeValue,
      awayB1: b1.awayValue,
      teamB1Sum: isFiniteNum(mt.team_b1_sum) ? mt.team_b1_sum : isFiniteNum(recon.team_b1_sum) ? recon.team_b1_sum : null,
      v9B1Total: isFiniteNum(mt.v9_b1_lambda) ? mt.v9_b1_lambda : isFiniteNum(recon.v9_b1_total_published) ? recon.v9_b1_total_published : null,
      publishedTotal: isFiniteNum(mt.published_lambda) ? mt.published_lambda : isFiniteNum(gDiag.published_lambda) ? gDiag.published_lambda : null,
      publishedProducer: mt.producer || fp[fam]?.GLOBAL?.native?.stage || null,
      eventLine: isFiniteNum(mt.event_line) ? mt.event_line : isFiniteNum(fp[fam]?.GLOBAL?.native?.line) ? fp[fam].GLOBAL.native.line : null,
      probOverPublished: isFiniteNum(mt.published_probability_over) ? mt.published_probability_over : null,
      probUnderPublished: isFiniteNum(mt.published_probability_under) ? mt.published_probability_under : null,
      fe001Delta: isFiniteNum(recon.fe001_substitution_delta) ? recon.fe001_substitution_delta : isFiniteNum(md2.producer_gap_fe001_minus_v9_b1) ? md2.producer_gap_fe001_minus_v9_b1 : null,
      contextualTotal: ctx.globalValue,
      referenceSum: ctx.globalRef,
      md2CancellationRate: isFiniteNum(md2.cancellation_rate) ? md2.cancellation_rate : null,
      md2Substantive: Boolean(md2.is_substantive_asymmetric_cancellation),
      md2SignedHome: isFiniteNum(md2.signed_delta_home) ? md2.signed_delta_home : null,
      md2SignedAway: isFiniteNum(md2.signed_delta_away) ? md2.signed_delta_away : null,
      h2hFavoredNative: h2h.favored_side_native || h2h.favored_side || null,
      h2hHomeProb: isFiniteNum(h2h.home_probability_native) ? h2h.home_probability_native : null,
      h2hContextualDominant: h2h.contextual_dominant_side || fp[fam]?.GLOBAL?.dominant_contextual_side || null,
      h2hStatus: h2h.status || 'UNAVAILABLE',
      h2hTiesGuard: h2h.ties_and_settlement_guard || h2h.ties_note || 'V9 binary H2H does not model statistical ties separately.'
    };
  });
}

/**
 * Extracts Conditional Expressions (Axis F) preserving exact provenance:
 * `NATIVE_PUBLISHED_TEAM_B1` vs `ANALYTICAL_MODEL_DERIVATION_NOT_PUBLISHED`.
 */
export function extractConditionalExpressionsView(ss3gMatch, family = 'SHOTS') {
  const fam = SS3G_FAMILIES.includes(family) ? family : 'SHOTS';
  const ce = ss3gMatch?.conditional_expressions;
  const famBlock = ce?.families?.[fam] || null;
  if (!famBlock) {
    return {
      family: fam,
      available: false,
      guard: ce?.no_new_calibrated_probabilities_guard || null,
      decisionEffect: ce?.decision_effect || 'NONE',
      sides: { HOME: null, AWAY: null },
      matchTotal: null,
      h2h: null
    };
  }

  const mapLadder = sideObj => {
    const att = sideObj?.lambda_attainment_and_outperformance || {};
    const keys = [
      { id: 'lambda_attainment', label: 'Atteinte λ (Y ≥ ⌈λ⌉)' },
      { id: 'lambda_strict_outperformance', label: 'Dépassement strict' },
      { id: 'lambda_outperformance_plus_1', label: 'Surperformance +1' },
      { id: 'lambda_outperformance_plus_2', label: 'Surperformance +2' },
      { id: 'lambda_outperformance_plus_3', label: 'Surperformance +3' }
    ];
    const rungs = keys
      .map(k => {
        const r = att[k.id];
        if (!r) return null;
        return {
          id: k.id,
          label: k.label,
          eventDefinition: r.event_definition || '—',
          equivalentHalfLine: isFiniteNum(r.equivalent_half_line) ? r.equivalent_half_line : null,
          probabilityOver: isFiniteNum(r.probability_over) ? r.probability_over : null,
          probabilityUnder: isFiniteNum(r.probability_under) ? r.probability_under : null,
          probabilitySource: r.probability_source || 'UNKNOWN',
          isNativePublished: r.probability_source === 'NATIVE_PUBLISHED_TEAM_B1',
          rule: r.rule || ''
        };
      })
      .filter(Boolean);

    return {
      availability: att.availability || 'UNAVAILABLE',
      rungs,
      upsideDrivers: Array.isArray(sideObj?.conditional_upside_drivers) ? sideObj.conditional_upside_drivers : [],
      downsideRisks: Array.isArray(sideObj?.conditional_downside_risks) ? sideObj.conditional_downside_risks : []
    };
  };

  return {
    family: fam,
    available: true,
    guard: ce.no_new_calibrated_probabilities_guard || null,
    decisionEffect: ce.decision_effect || 'NONE',
    sides: {
      HOME: mapLadder(famBlock.team_expressions?.HOME),
      AWAY: mapLadder(famBlock.team_expressions?.AWAY)
    },
    matchTotal: famBlock.match_total_expression || null,
    h2h: famBlock.h2h_expression || null
  };
}

/**
 * Extracts validated chronological time series from a `serie_stats_*.json` payload.
 * CRITICAL VERIFIED CONTRACT:
 * In `team_series_history.windows.{overall,venue}.{home,away}`, `counts[FAMILY]` is ALWAYS
 * `[match_home_team_value, match_away_team_value]`.
 * Therefore:
 * - if `entry.subject_side === 'HOME'`: `ownFor = counts[fam][0]`, `ownAgainst = counts[fam][1]`
 * - if `entry.subject_side === 'AWAY'`: `ownFor = counts[fam][1]`, `ownAgainst = counts[fam][0]`
 * Returns series ordered chronologically (oldest -> most recent).
 */
export function extractTimeSeriesFromSeriesDoc(seriesDoc, { family = 'SHOTS', windowScope = 'venue', metric = 'own_for' } = {}) {
  const fam = SS3G_FAMILIES.includes(family) ? family : 'SHOTS';
  const scope = windowScope === 'overall' ? 'overall' : 'venue';
  const tsh = seriesDoc?.team_series_history;
  if (!tsh || tsh.schema_version !== 'team_series_history/1.0' || !tsh.windows?.[scope]) {
    return {
      available: false,
      reason: 'Bloc team_series_history/1.0 absent ou incomplet.',
      family: fam,
      windowScope: scope,
      metric,
      homePoints: [],
      awayPoints: [],
      metadata: null
    };
  }

  const mapList = list => {
    if (!Array.isArray(list)) return [];
    const points = list
      .map(entry => {
        const pair = entry?.counts?.[fam];
        const side = entry?.subject_side;
        if (!Array.isArray(pair) || pair.length < 2 || (side !== 'HOME' && side !== 'AWAY')) {
          return null;
        }
        const ownFor = side === 'HOME' ? pair[0] : pair[1];
        const ownAgainst = side === 'HOME' ? pair[1] : pair[0];
        const value = metric === 'own_against' ? ownAgainst : ownFor;
        if (!isFiniteNum(value)) return null;
        return {
          matchId: entry.match_id || '',
          date: entry.date || '',
          subjectSide: side,
          opponent: side === 'HOME' ? entry.away_team : entry.home_team,
          ownFor,
          ownAgainst,
          value
        };
      })
      .filter(Boolean);

    // Chronological order (oldest -> newest)
    points.sort((a, b) => a.date.localeCompare(b.date));
    return points;
  };

  return {
    available: true,
    reason: null,
    family: fam,
    windowScope: scope,
    metric,
    homePoints: mapList(tsh.windows[scope].home),
    awayPoints: mapList(tsh.windows[scope].away),
    metadata: {
      fixture: tsh.fixture || seriesDoc.metadata?.fixture || null,
      date: tsh.date || seriesDoc.metadata?.date || null,
      runId: tsh.run_id || null,
      cutoffDateExclusive: tsh.cutoff_date_exclusive || null,
      competitionScope: tsh.competition_scope || null,
      pitStatus: tsh.pit_status || null,
      classification: tsh.classification || 'DESCRIPTIVE_ONLY'
    }
  };
}

/**
 * Validates metadata of an on-demand `serie_stats_*.json` document against the selected match & active session.
 */
export function validateSeriesStatsDocument(seriesDoc, targetMatch, expectedSessionId = '', expectedRunId = '') {
  if (!seriesDoc || typeof seriesDoc !== 'object' || Array.isArray(seriesDoc)) {
    return { valid: false, reason: 'Document serie_stats invalide (non-objet JSON).' };
  }
  const tsh = seriesDoc.team_series_history;
  if (!tsh || tsh.schema_version !== 'team_series_history/1.0') {
    return { valid: false, reason: 'schema_version team_series_history/1.0 manquant ou incompatible.' };
  }
  if (expectedSessionId || expectedRunId) {
    if (tsh.run_id && !areSessionsCompatible(tsh.run_id, expectedSessionId, expectedRunId)) {
      return {
        valid: false,
        reason: `Session serie_stats (${tsh.run_id}) incompatible avec la session active (${expectedSessionId || expectedRunId}).`
      };
    }
  }
  const targetFixture = String(targetMatch?.Matchup || targetMatch?.fixture || '').trim();
  const docFixture =
    tsh.fixture && tsh.fixture.home && tsh.fixture.away
      ? `${tsh.fixture.home} vs ${tsh.fixture.away}`
      : String(seriesDoc.metadata?.fixture || '').trim();
  if (targetFixture && docFixture && targetFixture.toLowerCase() !== docFixture.toLowerCase()) {
    return {
      valid: false,
      reason: `Contradiction fixture serie_stats ("${docFixture}" vs "${targetFixture}").`
    };
  }
  const targetDate = String(targetMatch?.Match_Date || targetMatch?.matchDate || '').trim();
  const docDate = String(tsh.date || seriesDoc.metadata?.date || '').trim();
  if (targetDate && docDate && targetDate !== docDate) {
    return {
      valid: false,
      reason: `Contradiction date serie_stats ("${docDate}" vs "${targetDate}").`
    };
  }
  return { valid: true, reason: null };
}

/**
 * On-demand single-match `serie_stats_*.json` loader (strictly per selected match, validated, never preloaded).
 */
export async function loadSeriesHistoryForMatch(
  coreMatch,
  { sessionId = '', runId = '', fetchFn = null } = {}
) {
  const fetcher = fetchFn || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  if (!coreMatch || !fetcher) {
    return { status: 'UNAVAILABLE', reason: 'Match Core ou fetch indisponible.', doc: null, url: null };
  }

  // Try flat topology first (canonical in current public/data/titanium_v2/series/<LEAGUE>/), then session fallback
  const candidateUrls = [];
  const flatUrl = getSeriesStatsUrl(coreMatch, 'FLAT', { mode: 'flat' });
  if (flatUrl) candidateUrls.push(flatUrl);
  const sessUrl = getSeriesStatsUrl(coreMatch, sessionId || runId, null);
  if (sessUrl && !candidateUrls.includes(sessUrl)) candidateUrls.push(sessUrl);

  if (candidateUrls.length === 0) {
    return { status: 'UNAVAILABLE', reason: 'Impossible de résoudre l’URL serie_stats pour ce match.', doc: null, url: null };
  }

  let lastReason = 'Fichier serie_stats absent.';
  for (const url of candidateUrls) {
    try {
      const res = await fetcher(url);
      if (!res || !res.ok) {
        lastReason = `HTTP ${res ? res.status : 'NETWORK_ERROR'} sur ${url}`;
        continue;
      }
      const contentType = res.headers?.get ? res.headers.get('content-type') || '' : '';
      if (contentType.includes('text/html')) {
        lastReason = `Fallback HTML détecté sur ${url}`;
        continue;
      }
      const doc = await res.json();
      const validation = validateSeriesStatsDocument(doc, coreMatch, sessionId, runId);
      if (!validation.valid) {
        return { status: 'INVALID_CONTRACT', reason: validation.reason, doc: null, url };
      }
      return { status: 'AVAILABLE', reason: null, doc, url };
    } catch (err) {
      lastReason = err?.message || String(err);
    }
  }

  return { status: 'UNAVAILABLE', reason: lastReason, doc: null, url: candidateUrls[0] };
}

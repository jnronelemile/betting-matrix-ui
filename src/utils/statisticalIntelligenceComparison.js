/**
 * TITANIUM WEB — Statistical Intelligence (WEB-019 J6-B)
 * Scientifically Compatible Inter-Match Research Comparison Engine (Match A vs Match B)
 *
 * Strictly grounded in `ss_3g_shadow/2.0` and `METRIC_SEMANTIC_REGISTRY`.
 * Enforces:
 * - Zero composite ranking score (explains configuration differences, never designates a "best bet").
 * - Strict 4-tier compatibility classification:
 *     RAW_COMPARISON | COMMON_REFERENCE | DISTINCT_NATIVE_REFERENCES | NOT_COMPARABLE.
 * - Explicit inter-league guards (units, horizons, native reference populations).
 * - Strict isolation between Match A and Match B (missing sources on B never alter A).
 * - Reuses existing J2-J5 pure projections without duplicating full React trees or recalculating probabilities.
 */

import { SS3G_FAMILIES } from './statisticalIntelligenceLoader.js';
import {
  COMPARATIVE_COLOR_MODES,
  extractMatchFamilyMetricPair,
  getMetricMeta,
  METRIC_ORIENTATIONS
} from './statisticalIntelligenceMetricRegistry.js';
import { buildScannerRow } from './statisticalIntelligenceScanner.js';
import {
  buildRadarProfile,
  computeRadarDynamicMax
} from './statisticalIntelligenceInvestigation.js';
import {
  buildMd1CompressionComparison,
  buildMd2Reconciliation,
  buildMd3ToMd7Summary,
  buildProbabilityComparison
} from './statisticalIntelligenceDiagnostics.js';
import {
  buildCrossFamilyIntelligence,
  buildLineDepthAndContradictions,
  buildNativeMechanismsComparison,
  buildSeriesVsV9Comparison,
  buildSuperSignalInspector
} from './statisticalIntelligenceEvidence.js';

export const COMPARISON_COMPATIBILITY = Object.freeze({
  RAW_COMPARISON: 'RAW_COMPARISON',
  COMMON_REFERENCE: 'COMMON_REFERENCE',
  DISTINCT_NATIVE_REFERENCES: 'DISTINCT_NATIVE_REFERENCES',
  NOT_COMPARABLE: 'NOT_COMPARABLE'
});

export const COMPARISON_COMPATIBILITY_META = Object.freeze({
  [COMPARISON_COMPATIBILITY.RAW_COMPARISON]: {
    id: COMPARISON_COMPATIBILITY.RAW_COMPARISON,
    label: 'Comparaison brute',
    shortLabel: 'Brut (même unité)',
    badgeClass: 'si-badge-native',
    description:
      'Grandeurs exprimées dans la même unité physique (ex. tirs/match, λ B1). Les écarts bruts restent lisibles même entre ligues, en conservant le contexte de chaque ligue.'
  },
  [COMPARISON_COMPATIBILITY.COMMON_REFERENCE]: {
    id: COMPARISON_COMPATIBILITY.COMMON_REFERENCE,
    label: 'Référence commune',
    shortLabel: 'Réf. commune',
    badgeClass: 'si-badge-contextual',
    description:
      'Les deux rencontres partagent la même ligue et la même population de référence : les ratios indexés (× réf.) et rangs empiriques sont comparables sur base commune.'
  },
  [COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES]: {
    id: COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES,
    label: 'Références natives distinctes',
    shortLabel: 'Réf. distinctes (Inter-ligues)',
    badgeClass: 'si-badge-contradiction',
    description:
      'Rencontres issues de ligues ou populations de référence distinctes : chaque ratio/rang est relatif à sa propre ligue. Ne pas comparer naïvement deux rangs empiriques inter-ligues.'
  },
  [COMPARISON_COMPATIBILITY.NOT_COMPARABLE]: {
    id: COMPARISON_COMPATIBILITY.NOT_COMPARABLE,
    label: 'Non comparable',
    shortLabel: 'Non comparable',
    badgeClass: 'si-badge-derivation',
    description:
      'Unités, définitions ou disponibilité incompatibles : aucune différence numérique directe n’est calculée.'
  }
});

const isFiniteNum = v => typeof v === 'number' && Number.isFinite(v);

/**
 * Classifies compatibility between a metric on Match A and a metric on Match B
 * strictly from the Metric Semantic Registry and league/reference provenance.
 */
export function resolveMetricComparisonCompatibility({
  metricIdA,
  metricIdB = metricIdA,
  sameLeague = false,
  refA = null,
  refB = null,
  comparisonKind = 'raw', // 'raw' | 'normalized_ratio' | 'empirical_rank'
  availableA = true,
  availableB = true
} = {}) {
  if (!availableA || !availableB) {
    return {
      compatibility: COMPARISON_COMPATIBILITY.NOT_COMPARABLE,
      canSyncScale: false,
      reason: 'Donnée indisponible sur au moins une des deux rencontres.'
    };
  }

  const [famA, kindA] = String(metricIdA || '').split('.');
  const [famB, kindB] = String(metricIdB || '').split('.');
  const metaA = getMetricMeta(famA, kindA);
  const metaB = getMetricMeta(famB, kindB);

  if (metaA && metaB) {
    if (metaA.unit !== metaB.unit) {
      return {
        compatibility: COMPARISON_COMPATIBILITY.NOT_COMPARABLE,
        canSyncScale: false,
        reason: `Unités incompatibles (${metaA.unit} vs ${metaB.unit}).`
      };
    }
    if (
      metaA.orientation === METRIC_ORIENTATIONS.NOT_COMPARABLE ||
      metaB.orientation === METRIC_ORIENTATIONS.NOT_COMPARABLE
    ) {
      return {
        compatibility: COMPARISON_COMPATIBILITY.NOT_COMPARABLE,
        canSyncScale: false,
        reason: 'Grandeur déclarée NOT_COMPARABLE dans le Metric Semantic Registry.'
      };
    }
  }

  if (comparisonKind === 'empirical_rank') {
    if (sameLeague) {
      return {
        compatibility: COMPARISON_COMPATIBILITY.COMMON_REFERENCE,
        canSyncScale: true,
        reason: 'Rangs empiriques issus de la même population ligue.'
      };
    }
    return {
      compatibility: COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES,
      canSyncScale: false,
      reason: 'Inter-ligues : les rangs empiriques proviennent de populations statistiques distinctes.'
    };
  }

  if (comparisonKind === 'normalized_ratio') {
    const refsEqual =
      sameLeague &&
      isFiniteNum(refA) &&
      isFiniteNum(refB) &&
      Math.abs(refA - refB) <= 1e-4;
    if (refsEqual || sameLeague) {
      return {
        compatibility: COMPARISON_COMPATIBILITY.COMMON_REFERENCE,
        canSyncScale: true,
        reason: 'Même ligue et référence statistique compatible (échelle synchronisable).'
      };
    }
    return {
      compatibility: COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES,
      canSyncScale: false,
      reason:
        'Inter-ligues : chaque ratio est relatif à l’ancre de sa propre ligue ; échelles conservées indépendantes pour éviter d’assimiler une échelle visuelle commune à une comparabilité scientifique.'
    };
  }

  // Raw unit comparison (e.g., shots/match, corners/match, lambda B1)
  return {
    compatibility: COMPARISON_COMPATIBILITY.RAW_COMPARISON,
    canSyncScale: true,
    reason: sameLeague
      ? 'Même unité et même ligue (comparaison brute directe).'
      : 'Même unité physique mais ligues distinctes : comparaison brute avec références ligues affichées.'
  };
}

function summarizeMatchSlot(slotLabel, ledgerRow, detailedJoin, seriesV9State = null) {
  const ss3gMatch = detailedJoin?.ss3gMatch || null;
  const coreMatch = detailedJoin?.coreMatch || ledgerRow?.coreMatch || null;
  const fixture = ledgerRow?.fixture || ss3gMatch?.fixture || '';
  const parts = fixture.split(' vs ');
  const homeTeam = parts[0]?.trim() || 'HOME';
  const awayTeam = parts[1]?.trim() || 'AWAY';

  const scannerRow = ledgerRow && ss3gMatch ? buildScannerRow(ledgerRow, ss3gMatch) : null;

  return {
    slot: slotLabel,
    present: Boolean(ledgerRow),
    loaded: Boolean(ss3gMatch),
    matchId: ledgerRow?.matchId || ss3gMatch?.match_id || '',
    fixture,
    homeTeam,
    awayTeam,
    league: ledgerRow?.league || ss3gMatch?.league || '',
    leaguePath: ledgerRow?.leaguePath || null,
    matchDate: ledgerRow?.matchDate || ss3gMatch?.match_date || null,
    kickoffUtc: ledgerRow?.kickoffUtc || null,
    captureCategory: ledgerRow?.captureCategory || 'UNKNOWN',
    prospectiveAdmissible: Boolean(ledgerRow?.prospectiveAdmissible),
    joinStatus: detailedJoin?.status || ledgerRow?.joinStatus || 'UNAVAILABLE',
    sources: {
      ss3g: ss3gMatch ? 'AVAILABLE' : ledgerRow ? 'UNLOADED' : 'UNAVAILABLE',
      coreV9: coreMatch ? 'AVAILABLE' : 'UNAVAILABLE',
      seriesV9: seriesV9State?.status || 'IDLE'
    },
    ss3gMatch,
    coreMatch,
    scannerRow
  };
}

function buildFamilyMetricsMatrix(matchA, matchB, sameLeague, metricKind = 'contextual_estimator') {
  const kinds = ['own_production', 'opponent_concessions', 'contextual_estimator', 'b1_lambda'];
  const families = {};

  for (const fam of SS3G_FAMILIES) {
    const byKind = {};
    for (const kind of kinds) {
      const pairA = matchA.ss3gMatch ? extractMatchFamilyMetricPair(matchA.ss3gMatch, fam, kind) : null;
      const pairB = matchB.ss3gMatch ? extractMatchFamilyMetricPair(matchB.ss3gMatch, fam, kind) : null;
      const meta = getMetricMeta(fam, kind);
      const rawCompat = resolveMetricComparisonCompatibility({
        metricIdA: `${fam}.${kind}`,
        sameLeague,
        refA: pairA?.homeRef,
        refB: pairB?.homeRef,
        comparisonKind: 'raw',
        availableA: Boolean(pairA?.available),
        availableB: Boolean(pairB?.available)
      });
      const ratioCompat = resolveMetricComparisonCompatibility({
        metricIdA: `${fam}.${kind}`,
        sameLeague,
        refA: pairA?.homeRef,
        refB: pairB?.homeRef,
        comparisonKind: 'normalized_ratio',
        availableA: Boolean(pairA?.available),
        availableB: Boolean(pairB?.available)
      });

      const globalDiff =
        isFiniteNum(pairA?.globalValue) && isFiniteNum(pairB?.globalValue)
          ? pairA.globalValue - pairB.globalValue
          : null;
      const asymDiff =
        isFiniteNum(pairA?.relativeAsymmetry) && isFiniteNum(pairB?.relativeAsymmetry)
          ? Math.abs(pairA.relativeAsymmetry) - Math.abs(pairB.relativeAsymmetry)
          : null;

      byKind[kind] = {
        family: fam,
        kind,
        meta,
        pairA,
        pairB,
        rawCompatibility: rawCompat,
        ratioCompatibility: ratioCompat,
        globalDiff,
        absAsymmetryDiff: asymDiff
      };
    }

    families[fam] = {
      family: fam,
      active: byKind[metricKind] || byKind.contextual_estimator,
      byKind
    };
  }

  return families;
}

function buildDiagnosticsContrast(matchA, matchB) {
  const out = {};
  for (const fam of SS3G_FAMILIES) {
    const md1A = matchA.ss3gMatch ? buildMd1CompressionComparison(matchA.ss3gMatch, fam) : null;
    const md1B = matchB.ss3gMatch ? buildMd1CompressionComparison(matchB.ss3gMatch, fam) : null;
    const md2A = matchA.ss3gMatch ? buildMd2Reconciliation(matchA.ss3gMatch, fam) : null;
    const md2B = matchB.ss3gMatch ? buildMd2Reconciliation(matchB.ss3gMatch, fam) : null;
    out[fam] = {
      family: fam,
      md1: {
        a: md1A
          ? {
              homeCapHit: Boolean(md1A.home?.summary?.saturationCapHit),
              awayCapHit: Boolean(md1A.away?.summary?.saturationCapHit),
              homeRetention: md1A.home?.summary?.compressionRetentionRatio ?? null,
              awayRetention: md1A.away?.summary?.compressionRetentionRatio ?? null,
              homeDelta: md1A.home?.summary?.preToPublishedDelta ?? null,
              awayDelta: md1A.away?.summary?.preToPublishedDelta ?? null,
              homeRegime: md1A.home?.summary?.compressionRegime || null,
              awayRegime: md1A.away?.summary?.compressionRegime || null
            }
          : null,
        b: md1B
          ? {
              homeCapHit: Boolean(md1B.home?.summary?.saturationCapHit),
              awayCapHit: Boolean(md1B.away?.summary?.saturationCapHit),
              homeRetention: md1B.home?.summary?.compressionRetentionRatio ?? null,
              awayRetention: md1B.away?.summary?.compressionRetentionRatio ?? null,
              homeDelta: md1B.home?.summary?.preToPublishedDelta ?? null,
              awayDelta: md1B.away?.summary?.preToPublishedDelta ?? null,
              homeRegime: md1B.home?.summary?.compressionRegime || null,
              awayRegime: md1B.away?.summary?.compressionRegime || null
            }
          : null
      },
      md2: {
        a: md2A
          ? {
              producer: md2A.effectiveProducer || null,
              cancellation: Boolean(md2A.md2Cancellation?.isSubstantiveCancellation),
              cancellationRate: md2A.md2Cancellation?.cancellationRate ?? null,
              fe001Delta: md2A.reconciliation?.fe001Delta ?? null
            }
          : null,
        b: md2B
          ? {
              producer: md2B.effectiveProducer || null,
              cancellation: Boolean(md2B.md2Cancellation?.isSubstantiveCancellation),
              cancellationRate: md2B.md2Cancellation?.cancellationRate ?? null,
              fe001Delta: md2B.reconciliation?.fe001Delta ?? null
            }
          : null
      }
    };
  }

  const md3To7A = matchA.ss3gMatch ? buildMd3ToMd7Summary(matchA.ss3gMatch) : null;
  const md3To7B = matchB.ss3gMatch ? buildMd3ToMd7Summary(matchB.ss3gMatch) : null;

  return {
    byFamily: out,
    md3To7: {
      a: md3To7A,
      b: md3To7B
    }
  };
}

function buildEvidenceAndMechanismsContrast(matchA, matchB, seriesV9StateA = null, seriesV9StateB = null) {
  const mechA = matchA.ss3gMatch ? buildNativeMechanismsComparison(matchA.ss3gMatch, matchA.coreMatch) : null;
  const mechB = matchB.ss3gMatch ? buildNativeMechanismsComparison(matchB.ss3gMatch, matchB.coreMatch) : null;
  const crossA = matchA.ss3gMatch ? buildCrossFamilyIntelligence(matchA.ss3gMatch) : null;
  const crossB = matchB.ss3gMatch ? buildCrossFamilyIntelligence(matchB.ss3gMatch) : null;
  const depthA = matchA.ss3gMatch ? buildLineDepthAndContradictions(matchA.ss3gMatch) : null;
  const depthB = matchB.ss3gMatch ? buildLineDepthAndContradictions(matchB.ss3gMatch) : null;
  const sigA = matchA.ss3gMatch ? buildSuperSignalInspector(matchA.ss3gMatch) : null;
  const sigB = matchB.ss3gMatch ? buildSuperSignalInspector(matchB.ss3gMatch) : null;

  // Strictly isolated Series↔V9 projections (missing/error on B never alters A!)
  const seriesA =
    matchA.ss3gMatch && seriesV9StateA?.status === 'AVAILABLE'
      ? buildSeriesVsV9Comparison(seriesV9StateA, matchA.ss3gMatch)
      : null;
  const seriesB =
    matchB.ss3gMatch && seriesV9StateB?.status === 'AVAILABLE'
      ? buildSeriesVsV9Comparison(seriesV9StateB, matchB.ss3gMatch)
      : null;

  // Build aligned 14-mechanism comparison table (ordered canonically via perspectives -> byId)
  const mechIdSet = new Set();
  for (const p of mechA?.perspectives || mechB?.perspectives || []) {
    for (const m of p.mechanisms || []) {
      if (m?.id) mechIdSet.add(m.id);
    }
  }
  for (const id of Object.keys(mechA?.byId || {})) mechIdSet.add(id);
  for (const id of Object.keys(mechB?.byId || {})) mechIdSet.add(id);
  const mechIds = [...mechIdSet];
  const mechanismRows = mechIds.map(id => {
    const a = mechA?.byId?.[id] || null;
    const b = mechB?.byId?.[id] || null;
    return {
      id,
      mechanicalRole: a?.mechanicalRole || b?.mechanicalRole || '',
      a,
      b
    };
  });

  return {
    mechanisms: {
      availableA: Boolean(mechA?.available),
      availableB: Boolean(mechB?.available),
      rows: mechanismRows
    },
    crossFamily: { a: crossA, b: crossB },
    lineDepth: { a: depthA, b: depthB },
    signals: { a: sigA, b: sigB },
    seriesV9: {
      statusA: seriesV9StateA?.status || 'IDLE',
      statusB: seriesV9StateB?.status || 'IDLE',
      a: seriesA,
      b: seriesB
    }
  };
}

/**
 * Builds synchronized chart datasets for Match A vs Match B while reusing
 * ComparativeRadarChart, GroupedBarChart, DumbbellChart, ComparativeHeatmap, and ProbabilityCurveChart.
 */
function buildComparisonCharts(matchA, matchB, sameLeague, {
  radarMode = 'statistical_strength',
  colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE,
  metricKind = 'contextual_estimator',
  focusedFamily = 'SHOTS',
  probSideMode = 'OVER'
} = {}) {
  const radarA = matchA.ss3gMatch ? buildRadarProfile(matchA.ss3gMatch, radarMode, colorMode) : null;
  const radarB = matchB.ss3gMatch ? buildRadarProfile(matchB.ss3gMatch, radarMode, colorMode) : null;

  const radarMetricIdByMode = {
    statistical_strength: 'SHOTS.own_production',
    offensive_profile: 'SHOTS.own_production',
    defensive_profile: 'SHOTS.own_concessions',
    recent_form_l5: 'SHOTS.l5_wma',
    opponent_interaction: 'SHOTS.opponent_concessions',
    native_model_profile: 'SHOTS.b1_lambda',
    contextual_estimate_profile: 'SHOTS.contextual_estimator',
    pre_compression_profile: 'SHOTS.pre_compression_raw'
  };
  const radarCompatibility = resolveMetricComparisonCompatibility({
    metricIdA: radarMetricIdByMode[radarMode] || 'SHOTS.own_production',
    sameLeague,
    comparisonKind: 'normalized_ratio',
    availableA: Boolean(radarA?.axes?.length),
    availableB: Boolean(radarB?.axes?.length)
  });

  // Synchronize radar scale STRICTLY when both radars share the same league & reference population
  const sharedRadarMax =
    radarA && radarB && radarCompatibility.canSyncScale
      ? computeRadarDynamicMax([...radarA.axes, ...radarB.axes], 1.5)
      : null;

  // Grouped Bar: Match A (H_A, A_A) vs Match B (H_B, A_B) per family (each family keeps its native unit scale!)
  const groupedBarGroups = SS3G_FAMILIES.map(fam => {
    const pA = matchA.ss3gMatch ? extractMatchFamilyMetricPair(matchA.ss3gMatch, fam, metricKind) : null;
    const pB = matchB.ss3gMatch ? extractMatchFamilyMetricPair(matchB.ss3gMatch, fam, metricKind) : null;
    const meta = getMetricMeta(fam, metricKind);
    return {
      id: `cmp_${fam}`,
      label: `${fam} (${metricKind === 'b1_lambda' ? 'λ B1' : metricKind === 'own_production' ? 'Prod.' : metricKind === 'opponent_concessions' ? 'Conc.' : 'Ctx.'})`,
      unit: meta?.unit || '',
      referenceValue: sameLeague && isFiniteNum(pA?.homeRef) ? pA.homeRef : null,
      bars: [
        { key: 'A_H', side: 'HOME', variant: 'solid', label: 'A·H', value: pA?.homeValue ?? null },
        { key: 'A_A', side: 'AWAY', variant: 'solid', label: 'A·A', value: pA?.awayValue ?? null },
        { key: 'B_H', side: 'HOME', variant: 'outline', label: 'B·H', value: pB?.homeValue ?? null },
        { key: 'B_A', side: 'AWAY', variant: 'outline', label: 'B·A', value: pB?.awayValue ?? null }
      ]
    };
  });

  // Dumbbell: Compare Match A Global vs Match B Global per family (native unit per family, never cross-family scale!)
  const dumbbellGlobalRows = SS3G_FAMILIES.map(fam => {
    const pA = matchA.ss3gMatch ? extractMatchFamilyMetricPair(matchA.ss3gMatch, fam, metricKind) : null;
    const pB = matchB.ss3gMatch ? extractMatchFamilyMetricPair(matchB.ss3gMatch, fam, metricKind) : null;
    const valA = pA?.globalValue ?? null;
    const valB = pB?.globalValue ?? null;
    return {
      id: `cmp_glob_${fam}`,
      family: fam,
      side: 'HOME',
      label: `${fam} · Total (${pA?.meta?.unit || ''})`,
      leftValue: valA,
      rightValue: valB,
      delta: isFiniteNum(valA) && isFiniteNum(valB) ? valB - valA : null,
      badge: sameLeague ? 'Même ligue' : 'Inter-ligues',
      tooltip: `${fam} Global — Rencontre A : ${isFiniteNum(valA) ? valA.toFixed(2) : 'N/D'} (réf. ${isFiniteNum(pA?.globalRef) ? pA.globalRef.toFixed(2) : 'N/D'}) vs Rencontre B : ${isFiniteNum(valB) ? valB.toFixed(2) : 'N/D'} (réf. ${isFiniteNum(pB?.globalRef) ? pB.globalRef.toFixed(2) : 'N/D'})`
    };
  });

  const activeFam = SS3G_FAMILIES.includes(focusedFamily) ? focusedFamily : 'SHOTS';
  const probA = matchA.ss3gMatch ? buildProbabilityComparison(matchA.ss3gMatch, activeFam, probSideMode) : null;
  const probB = matchB.ss3gMatch ? buildProbabilityComparison(matchB.ss3gMatch, activeFam, probSideMode) : null;

  return {
    radar: {
      mode: radarMode,
      compatibility: radarCompatibility,
      sharedMaxPlotValue: sharedRadarMax,
      a: radarA,
      b: radarB
    },
    groupedBarGroups,
    dumbbellGlobalRows,
    probability: {
      family: activeFam,
      sideMode: probSideMode,
      a: probA,
      b: probB
    }
  };
}

/**
 * Primary pure entry point for the Comparative Research Workspace (Match A vs Match B).
 * Strictly descriptive configuration comparison — NEVER builds a composite ranking score.
 */
export function buildInterMatchComparison({
  ledgerRowA = null,
  detailedJoinA = null,
  ledgerRowB = null,
  detailedJoinB = null,
  seriesV9StateA = null,
  seriesV9StateB = null,
  metricKind = 'contextual_estimator',
  colorMode = COMPARATIVE_COLOR_MODES.VOLUME_DOMINANCE,
  radarMode = 'statistical_strength',
  focusedFamily = 'SHOTS',
  probSideMode = 'OVER'
} = {}) {
  const matchA = summarizeMatchSlot('A', ledgerRowA, detailedJoinA, seriesV9StateA);
  const matchB = summarizeMatchSlot('B', ledgerRowB, detailedJoinB, seriesV9StateB);

  const sameMatch = Boolean(matchA.matchId && matchB.matchId && matchA.matchId === matchB.matchId);
  const sameLeague = Boolean(matchA.league && matchB.league && matchA.league === matchB.league);
  const sameCaptureCategory = Boolean(
    matchA.captureCategory && matchB.captureCategory && matchA.captureCategory === matchB.captureCategory
  );

  const warnings = [];
  if (sameMatch) {
    warnings.push('Les rencontres A et B pointent vers le même Match_ID : sélectionnez une seconde rencontre distincte.');
  }
  if (matchA.present && matchB.present && !sameLeague) {
    warnings.push(
      `Comparaison inter-ligues (${matchA.league} vs ${matchB.league}) : les références statistiques, ancres et rangs empiriques proviennent de populations distinctes.`
    );
  }
  if (matchA.present && matchB.present && !sameCaptureCategory) {
    warnings.push(
      `Statuts de capture temporelle distincts (${matchA.captureCategory} vs ${matchB.captureCategory}).`
    );
  }
  if (matchA.loaded && !matchB.loaded && matchB.present) {
    warnings.push('Rencontre B en attente ou source SS-3G indisponible : les données de la Rencontre A restent isolées et intactes.');
  }

  const familyMatrix = buildFamilyMetricsMatrix(matchA, matchB, sameLeague, metricKind);
  const diagnostics = buildDiagnosticsContrast(matchA, matchB);
  const evidence = buildEvidenceAndMechanismsContrast(matchA, matchB, seriesV9StateA, seriesV9StateB);
  const charts = buildComparisonCharts(matchA, matchB, sameLeague, {
    radarMode,
    colorMode,
    metricKind,
    focusedFamily,
    probSideMode
  });

  return {
    purpose: 'DESCRIPTIVE_CONFIGURATION_CONTRAST_ONLY',
    compositeScoreForbidden: true,
    compositeRankingScore: null,
    matchA,
    matchB,
    sameMatch,
    sameLeague,
    sameCaptureCategory,
    overallCompatibility:
      !matchA.loaded || !matchB.loaded
        ? COMPARISON_COMPATIBILITY.NOT_COMPARABLE
        : sameLeague
          ? COMPARISON_COMPATIBILITY.COMMON_REFERENCE
          : COMPARISON_COMPATIBILITY.DISTINCT_NATIVE_REFERENCES,
    warnings,
    familyMatrix,
    context: {
      a: matchA.scannerRow?.context || null,
      b: matchB.scannerRow?.context || null
    },
    diagnostics,
    evidence,
    charts
  };
}

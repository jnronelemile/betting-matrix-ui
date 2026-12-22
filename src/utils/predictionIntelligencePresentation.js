/**
 * Utilitaires purs de présentation — Prediction Intelligence (WEB-013)
 *
 * Aucun recalcul métier : formatage lisible, sémantique visuelle,
 * regroupement comparatif et pastilles de filtres actifs uniquement.
 */

import {
  INITIAL_PI_FILTERS,
  STATISTICAL_MARKET_FAMILIES,
  formatEnumLabel,
  resolveStatisticalFamily,
  resolveMarketScope
} from './predictionIntelligenceLoader.js';
import { LEAGUE_GROUPS, getLeagueGroupId } from './ticketFilters.js';

const MARKET_READABLE_LABELS = {
  TOTAL_CORNERS: 'Total Corners',
  TOTAL_SHOTS: 'Total Tirs',
  TOTAL_SOT: 'Total Tirs cadrés',
  TOTAL_THROWS: 'Total Touches',
  H2H_CORNERS: 'H2H Corners',
  H2H_SHOTS: 'H2H Tirs',
  H2H_SOT: 'H2H Tirs cadrés',
  TEAM_CORNERS: 'Corners Équipe',
  TEAM_SHOTS: 'Tirs Équipe',
  TEAM_SOT: 'Tirs cadrés Équipe',
  TEAM_THROWS: 'Touches Équipe',
  '1X2_HOME': '1X2 Domicile',
  '1X2_DRAW': '1X2 Nul',
  '1X2_AWAY': '1X2 Extérieur',
  'OVER_1.5': 'Plus de 1.5 buts',
  'OVER_2.5': 'Plus de 2.5 buts',
  'UNDER_2.5': 'Moins de 2.5 buts',
  'UNDER_3.5': 'Moins de 3.5 buts',
  BTTS: 'Les deux équipes marquent',
  FAV_O15: 'Favori +1.5 buts',
  FAV_O25: 'Favori +2.5 buts',
  OUT_O05: 'Outsider +0.5 but',
  OUT_O15: 'Outsider +1.5 buts',
  'FAV_H_-1.5': 'Favori Handicap -1.5',
  'FAV_H_-2.5': 'Favori Handicap -2.5'
};

const STAT_FAMILY_ORDER = {
  SHOTS: 0,
  SOT: 1,
  CORNERS: 2,
  THROWS: 3,
  OTHER_STAT: 4,
  CLASSIC: 5
};

const SCOPE_ORDER = {
  MATCH_TOTAL: 0,
  H2H_STATS: 1,
  TEAM_STATS: 2,
  CLASSIC: 3
};

export function formatReadableMarketLabel(market) {
  if (!market || typeof market !== 'string') return 'Marché';
  return MARKET_READABLE_LABELS[market] || market.replace(/_/g, ' ');
}

export function getTierBadgeMeta(tier) {
  switch (tier) {
    case 'STRONG_SUPPORT':
      return {
        label: 'Soutien fort',
        className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
        dotClass: 'bg-emerald-500'
      };
    case 'CONDITIONAL_SUPPORT':
      return {
        label: 'Soutien conditionnel',
        className: 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/30',
        dotClass: 'bg-sky-500'
      };
    case 'MIXED_OR_FRAGILE':
      return {
        label: 'Mixte / Fragile',
        className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30',
        dotClass: 'bg-amber-500'
      };
    case 'CONTRADICTED':
      return {
        label: 'Contredit',
        className: 'bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/30',
        dotClass: 'bg-rose-500'
      };
    case 'INSUFFICIENT_EVIDENCE':
      return {
        label: 'Preuves insuffisantes',
        className: 'bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700',
        dotClass: 'bg-slate-400'
      };
    default:
      return {
        label: formatEnumLabel(tier || 'INSUFFICIENT_EVIDENCE'),
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700',
        dotClass: 'bg-slate-400'
      };
  }
}

export function getSeriesBadgeMeta(signalState) {
  switch (signalState) {
    case 'FAVORABLE_SIGNAL':
      return {
        label: 'Favorable',
        className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
      };
    case 'NEUTRAL_SIGNAL':
      return {
        label: 'Neutre',
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
      };
    case 'UNFAVORABLE_SIGNAL':
      return {
        label: 'Défavorable',
        className: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/25'
      };
    case 'MISSING_DATA':
    default:
      return {
        label: 'Absent',
        className: 'bg-slate-100 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700/70'
      };
  }
}

export function getAlignmentSummaryMeta(alignmentCategory, inValidatedPool = undefined, inChoixFinaux = undefined) {
  if (inChoixFinaux === true) {
    if (alignmentCategory === 'RETAINED_WITH_MECHANISTIC_FRAGILITY') {
      return {
        label: 'CHOIX_FINAUX · Fragile',
        className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
      };
    }
    return {
      label: 'CHOIX_FINAUX',
      className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
    };
  }

  switch (alignmentCategory) {
    case 'RETAINED_WITH_CONVERGENT_SUPPORT':
      return {
        label: 'Retenu convergent',
        className: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
      };
    case 'RETAINED_WITH_MECHANISTIC_FRAGILITY':
      return {
        label: 'Retenu · Fragile',
        className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
      };
    case 'EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT':
      return {
        label: inValidatedPool === true ? 'Pool · Exclu par règle Post-Inférence' : 'Exclu par règle Post-Inférence',
        className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
      };
    case 'EXCLUDED_BY_OPERATIONAL_RESTRICTION':
      return {
        label: 'Restreint (Ops)',
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
      };
    case 'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX':
      return {
        label: 'Pool · Hors CHOIX_FINAUX',
        className: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/25'
      };
    case 'NOT_SELECTED_REASON_UNESTABLISHED':
      return {
        label: 'Non retenu (motif non établi)',
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
      };
    case 'NOT_SELECTED_CONSISTENT':
      return {
        label: inValidatedPool === true ? 'Pool · Non retenu' : 'Non retenu',
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
      };
    case 'POST_INFERENCE_NOT_AVAILABLE':
      return {
        label: 'PI indisponible',
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
      };
    default:
      return {
        label: formatEnumLabel(alignmentCategory || 'POST_INFERENCE_NOT_AVAILABLE'),
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
      };
  }
}

/**
 * Normalise une prédiction issue soit d'un fichier ligue, soit d'un extrait de `run_summary.json`
 * pour l'affichage dans l'Inspecteur sans inventer ni recalculer de champs.
 */
/**
 * Synthèse strictement factuelle et non additive des preuves analytiques publiées.
 * Préserve la distinction entre absent (null/undefined), vide ([]), false et numérique 0.
 * Aucun score composite ni double comptage entre sources susceptibles de se recouvrir.
 */
export function getAnalyticalEvidenceSummary({
  supportProfile = null,
  seriesEvidence = null,
  supportingMechanisms = undefined,
  fragilities = undefined
} = {}) {
  const prof = supportProfile && typeof supportProfile === 'object' ? supportProfile : null;
  const se = seriesEvidence && typeof seriesEvidence === 'object' ? seriesEvidence : null;

  const modelSupport =
    typeof prof?.model_support === 'boolean' ? prof.model_support : null;
  const seriesState =
    typeof prof?.series_state === 'string' && prof.series_state
      ? prof.series_state
      : typeof se?.signal_state === 'string' && se.signal_state
        ? se.signal_state
        : null;

  const rawCounts = se?.counts;
  const hasAnyCount =
    rawCounts &&
    typeof rawCounts === 'object' &&
    ['favorable', 'neutral', 'unfavorable', 'missing'].some(
      (k) => typeof rawCounts[k] === 'number' && Number.isFinite(rawCounts[k])
    );
  const seriesCounts = hasAnyCount
    ? {
        favorable: typeof rawCounts.favorable === 'number' && Number.isFinite(rawCounts.favorable) ? rawCounts.favorable : null,
        neutral: typeof rawCounts.neutral === 'number' && Number.isFinite(rawCounts.neutral) ? rawCounts.neutral : null,
        unfavorable: typeof rawCounts.unfavorable === 'number' && Number.isFinite(rawCounts.unfavorable) ? rawCounts.unfavorable : null,
        missing: typeof rawCounts.missing === 'number' && Number.isFinite(rawCounts.missing) ? rawCounts.missing : null
      }
    : null;

  const hasTextualMechanismsArray = Array.isArray(supportingMechanisms);
  const textualMechanismsCount = hasTextualMechanismsArray ? supportingMechanisms.length : null;
  const hasFragilitiesArray = Array.isArray(fragilities);
  const fragilitiesCount = hasFragilitiesArray ? fragilities.length : null;

  const documentedFragility =
    typeof prof?.documented_fragility === 'boolean' ? prof.documented_fragility : null;
  const seriesDirectionalConflict =
    typeof prof?.series_directional_conflict === 'boolean' ? prof.series_directional_conflict : null;

  const hasCounterSignalsArray = Array.isArray(prof?.counter_signals);
  const counterSignalsCount = hasCounterSignalsArray ? prof.counter_signals.length : null;
  const hasLimitationsArray = Array.isArray(prof?.limitations);
  const limitationsCount = hasLimitationsArray ? prof.limitations.length : null;

  const hasSeriesProof = Boolean(prof?.series_proof && typeof prof.series_proof === 'object');
  const hasL5Context = Boolean(
    prof?.l5_line_context &&
      typeof prof.l5_line_context === 'object' &&
      Object.keys(prof.l5_line_context).length > 0
  );
  const hasH2hContext = Boolean(
    prof?.h2h_context &&
      typeof prof.h2h_context === 'object' &&
      Object.keys(prof.h2h_context).length > 0
  );

  const parameterAvailability =
    typeof prof?.parameter_availability === 'string' && prof.parameter_availability
      ? prof.parameter_availability
      : null;

  return {
    modelSupport,
    seriesState,
    seriesCounts,
    hasTextualMechanismsArray,
    textualMechanismsCount,
    hasFragilitiesArray,
    fragilitiesCount,
    documentedFragility,
    seriesDirectionalConflict,
    hasCounterSignalsArray,
    counterSignalsCount,
    hasLimitationsArray,
    limitationsCount,
    hasSeriesProof,
    hasL5Context,
    hasH2hContext,
    parameterAvailability,
    rationale: typeof prof?.rationale === 'string' && prof.rationale ? prof.rationale : null,
    dependencyNote: typeof prof?.dependency_note === 'string' && prof.dependency_note ? prof.dependency_note : null,
    disclaimer: typeof prof?.disclaimer === 'string' && prof.disclaimer ? prof.disclaimer : null
  };
}

/**
 * Résout strictement la probabilité native de domination volumétrique HOME > AWAY
 * (`P(X_HOME > X_AWAY)`, issue de `Prop_Bets/PROP_HOME_MORE_*`) pour une prédiction H2H.
 * Ne calcule jamais de complément (1 - P) et ne l'assimile jamais à la domination exclusive AWAY.
 */
export function resolveH2hHomeDominanceProbability(item) {
  const fromVolDom = item?.series_evidence?.h2h_volume_dominance?.home_probability;
  if (typeof fromVolDom === 'number' && Number.isFinite(fromVolDom)) {
    return {
      probability: fromVolDom,
      source: 'series_evidence.h2h_volume_dominance.home_probability'
    };
  }
  const fromCtx = item?.epistemic_breakdown?.analytical_support_profile?.h2h_context?.home_probability;
  if (typeof fromCtx === 'number' && Number.isFinite(fromCtx)) {
    return {
      probability: fromCtx,
      source: 'analytical_support_profile.h2h_context.home_probability'
    };
  }
  return { probability: null, source: null };
}

const H2H_MARKET_TO_FAMILY = Object.freeze({
  H2H_SHOTS: 'SHOTS',
  H2H_SOT: 'SOT',
  H2H_CORNERS: 'CORNERS',
  H2H_THROWS: 'THROWS'
});

/**
 * Indexe les probabilités natives H2H (`P(X_HOME > X_AWAY)`) par `match_id` puis `statFamily`
 * (`SHOTS`, `SOT`, `CORNERS`, `THROWS` si publié) à partir des matchs déjà chargés en mémoire.
 * Strictement invariant aux filtres actifs, aucun recalcul ni inversion de direction.
 */
export function buildLeagueH2hHomeDominanceMap(matches) {
  const byMatchId = new Map();
  if (!Array.isArray(matches)) return byMatchId;
  for (const match of matches) {
    if (!match?.match_id) continue;
    const famMap = new Map();
    const families = match?.market_families || {};
    for (const famObj of Object.values(families)) {
      const preds = Array.isArray(famObj)
        ? famObj
        : Array.isArray(famObj?.predictions)
          ? famObj.predictions
          : Object.values(famObj || {}).flatMap((v) => (Array.isArray(v) ? v : []));
      for (const pred of preds) {
        const fam = H2H_MARKET_TO_FAMILY[pred?.market];
        if (!fam || famMap.has(fam)) continue;
        const resolved = resolveH2hHomeDominanceProbability(pred);
        if (typeof resolved.probability === 'number' && Number.isFinite(resolved.probability)) {
          famMap.set(fam, resolved.probability);
        }
      }
    }
    if (famMap.size > 0) {
      byMatchId.set(match.match_id, famMap);
    }
  }
  return byMatchId;
}

/**
 * Résout l'indicateur visuel `H2H %` (transformation purement informative pour l'affichage,
 * sans jamais modifier les probabilités natives, qualifications ou décisions).
 * - `TEAM_STATS_AWAY` ou `H2H_STATS` (`AWAY`) → `1 - p`, représentant `P(AWAY >= HOME)`.
 * - `TEAM_STATS_HOME`, `MATCH_TOTAL` ou `H2H_STATS` (`HOME`) → `p = P(HOME > AWAY)`.
 * Arrondi intermédiaire à 1e-6 pour éviter toute dérive flottante IEEE-754 aux bornes 45 % / 55 %.
 */
export function resolveH2hDisplayIndicator({
  homeProbability,
  sectionKind,
  entityOrSide
} = {}) {
  if (typeof homeProbability !== 'number' || !Number.isFinite(homeProbability)) {
    return {
      probability: null,
      mode: 'UNAVAILABLE',
      color: 'gray',
      percentText: '—'
    };
  }

  const isAwayView =
    sectionKind === 'TEAM_STATS_AWAY' ||
    (sectionKind === 'H2H_STATS' && entityOrSide === 'AWAY');

  const rawValue = isAwayView ? 1 - homeProbability : homeProbability;
  const clamped = Math.min(1, Math.max(0, Math.round(rawValue * 1e6) / 1e6));

  const color =
    clamped > 0.55
      ? 'green'
      : clamped >= 0.45
        ? 'yellow'
        : 'red';

  return {
    probability: clamped,
    mode: isAwayView ? 'AWAY_GTE_HOME' : 'HOME_GT_AWAY',
    color,
    percentText: formatPlainProbabilityPercent(clamped)
  };
}

export function normalizeInspectorItem(item) {
  if (!item) return null;
  const isSummaryExtract = !item.epistemic_breakdown && ('qualitative_tier' in item || 'alignment_category' in item);

  const matchId = item._matchId || item.match_id || '';
  const matchup = item._matchup || item.matchup || '';
  const league = item._league || item.league || '';
  const kickoffUtc = item._kickoffUtc || item.kickoff_utc || null;
  const matchDate = item._matchDate || item.match_date || null;

  const epistemic = item.epistemic_breakdown || {};
  const supportProfile = epistemic.analytical_support_profile || {};
  const tier = supportProfile.qualitative_tier || item.qualitative_tier || 'INSUFFICIENT_EVIDENCE';

  const postInf = item.post_inference_confrontation || {
    attempt_id: item.attempt_id !== undefined ? item.attempt_id : undefined,
    in_validated_pool:
      item.in_validated_pool !== undefined
        ? item.in_validated_pool
        : item.alignment_category === 'IN_VALIDATED_POOL_NOT_IN_CHOIX_FINAUX'
          ? true
          : undefined,
    in_choix_finaux: item.in_choix_finaux !== undefined ? item.in_choix_finaux : undefined,
    bet_id: item.bet_id !== undefined ? item.bet_id : undefined,
    post_inference_type: item.post_inference_type !== undefined ? item.post_inference_type : undefined,
    streak_status: item.streak_status !== undefined ? item.streak_status : undefined,
    exclusion_rule_source: item.exclusion_rule_source !== undefined ? item.exclusion_rule_source : undefined,
    alignment_category: item.alignment_category || 'POST_INFERENCE_NOT_AVAILABLE',
    explanation: item.post_inference_explanation || ''
  };

  const ops = item.operational_eligibility || {
    actionable_in_standard_production: item.actionable !== undefined ? item.actionable : undefined,
    restriction_reasons: Array.isArray(item.restriction_reasons) ? item.restriction_reasons : []
  };

  return {
    raw: item,
    isSummaryExtract,
    predictionKey: item.prediction_key,
    matchId,
    matchup,
    league,
    kickoffUtc,
    matchDate,
    liveEligible: item._liveEligible ?? item.live_eligible ?? null,
    liveEligibilityReason: item._liveEligibilityReason || item.live_eligibility_reason || null,
    marketFamily: item.market_family,
    market: item.market,
    readableMarket: formatReadableMarketLabel(item.market),
    entityOrSide: item.entity_or_side,
    teamName: item.team_name ?? null,
    direction: item.direction ?? null,
    line: item.line ?? null,
    lineOrigin: item.line_origin ?? null,
    probability: item.probability,
    probabilitiesByDirection: item.probabilities_by_direction || null,
    probabilisticStage: item.probabilistic_stage || 'N/A',
    stageTrajectory: item.stage_trajectory || null,
    parameterProvenance: item.parameter_provenance || null,
    tier,
    supportProfile,
    epistemic,
    supportingMechanisms: Array.isArray(item.supporting_mechanisms) ? item.supporting_mechanisms : [],
    fragilities: Array.isArray(item.fragilities_and_contradictions) ? item.fragilities_and_contradictions : [],
    seriesEvidence: item.series_evidence || null,
    ops,
    postInf
  };
}

/**
 * Préréglages de filtres analytiques modifiables (WEB-013).
 * Ne constituent ni des scores de confiance ni des décisions opérationnelles.
 */
export const ANALYTICAL_FILTER_PRESETS = Object.freeze([
  {
    id: 'strong_support',
    label: 'Soutien fort',
    description: 'Appréciation qualitative STRONG_SUPPORT',
    patch: { qualitativeTiers: ['STRONG_SUPPORT'] }
  },
  {
    id: 'series_convergence',
    label: 'Convergence Series',
    description: 'model_support = true ET signal Series favorable (toutes familles, sans exiger supporting_mechanisms)',
    patch: {
      seriesSignalStates: ['FAVORABLE_SIGNAL'],
      modelSupport: 'TRUE',
      minSupportingMechanisms: null
    }
  },
  {
    id: 'high_nominal_fragile',
    label: 'Nominal élevé fragile',
    description: 'Probabilité native >= 60% avec soutien mixte/fragile ou contredit',
    patch: { probMin: 0.6, qualitativeTiers: ['MIXED_OR_FRAGILE', 'CONTRADICTED'] }
  },
  {
    id: 'post_inference_divergences',
    label: 'Divergences Post-Inférence',
    description: 'Retenu avec fragilité ou exclu malgré soutien (tous marchés)',
    patch: { marketScopeGroup: 'ALL', alignmentCategory: 'DIVERGENT' }
  },
  {
    id: 'team_stats',
    label: 'Team Stats',
    description: 'Marchés statistiques par équipe (HOME / AWAY)',
    patch: { marketScopeGroup: 'STATISTICAL', marketScope: 'TEAM_STATS' }
  },
  {
    id: 'fe001_challenger',
    label: 'FE-001 Challenger',
    description: 'Paramètres FE-001 substitués (concessions adverses)',
    patch: { marketScopeGroup: 'STATISTICAL', fe001Statuses: ['SUBSTITUTED'] }
  },
  {
    id: 'v9_fallback',
    label: 'Fallback V9',
    description: 'Repli sur la baseline V9 (fe001_status = V9_FALLBACK)',
    patch: { marketScopeGroup: 'STATISTICAL', fe001Statuses: ['V9_FALLBACK'] }
  },
  {
    id: 'zero_fragilities',
    label: 'Aucune fragilité',
    description: 'Prédictions avec 0 fragilité structurelle enregistrée',
    patch: { maxFragilities: 0 }
  }
]);

export function parseMatchupTeams(matchup) {
  if (!matchup || typeof matchup !== 'string') {
    return { homeTeam: '', awayTeam: '' };
  }
  const parts = matchup.split(/\s+(?:vs\.?|v\.?)\s+/i);
  if (parts.length >= 2) {
    return { homeTeam: parts[0].trim(), awayTeam: parts.slice(1).join(' vs ').trim() };
  }
  const dashParts = matchup.split(/\s+-\s+/);
  if (dashParts.length >= 2) {
    return { homeTeam: dashParts[0].trim(), awayTeam: dashParts.slice(1).join(' - ').trim() };
  }
  return { homeTeam: matchup.trim(), awayTeam: '' };
}

/**
 * Regroupe des prédictions filtrées par Match -> 4 catégories statistiques distinctes
 * (MATCH TOTAL, H2H STATISTIQUES, TEAM STATS HOME, TEAM STATS AWAY) + MARCHÉS CLASSIQUES,
 * sans modifier `market_family` natif.
 */
export function groupPredictionsForComparison(items) {
  if (!Array.isArray(items) || items.length === 0) return [];

  const matchOrder = [];
  const matchesMap = new Map();

  for (const item of items) {
    const matchId = item._matchId || item.match_id || 'UNKNOWN_MATCH';
    let group = matchesMap.get(matchId);
    if (!group) {
      group = {
        matchId,
        matchup: item._matchup || item.matchup || matchId,
        league: item._league || item.league || '',
        kickoffUtc: item._kickoffUtc || item.kickoff_utc || null,
        matchDate: item._matchDate || item.match_date || null,
        liveEligibilityReason: item._liveEligibilityReason || item.live_eligibility_reason || null,
        matchTotalItems: [],
        h2hStatItems: [],
        teamStatBuckets: new Map(),
        classicItems: []
      };
      matchesMap.set(matchId, group);
      matchOrder.push(group);
    }

    const fam = item.market_family;
    if (fam === 'match_statistical_totals_and_h2h') {
      const scope = item._marketScope || resolveMarketScope(item.market, fam);
      if (scope === 'H2H_STATS') {
        group.h2hStatItems.push(item);
      } else {
        group.matchTotalItems.push(item);
      }
    } else if (fam === 'team_statistical_markets') {
      const side = item.entity_or_side === 'AWAY' ? 'AWAY' : 'HOME';
      const teamLabel = item.team_name || `Équipe ${side}`;
      const bucketKey = `${side}::${teamLabel}`;
      if (!group.teamStatBuckets.has(bucketKey)) {
        group.teamStatBuckets.set(bucketKey, {
          key: bucketKey,
          side,
          teamLabel,
          items: []
        });
      }
      group.teamStatBuckets.get(bucketKey).items.push(item);
    } else {
      group.classicItems.push(item);
    }
  }

  const sortStatItems = (arr) =>
    [...arr].sort((a, b) => {
      const famA = STAT_FAMILY_ORDER[a._statFamily || resolveStatisticalFamily(a.market, a.market_family)] ?? 99;
      const famB = STAT_FAMILY_ORDER[b._statFamily || resolveStatisticalFamily(b.market, b.market_family)] ?? 99;
      if (famA !== famB) return famA - famB;

      const scopeA = SCOPE_ORDER[a._marketScope || resolveMarketScope(a.market, a.market_family)] ?? 99;
      const scopeB = SCOPE_ORDER[b._marketScope || resolveMarketScope(b.market, b.market_family)] ?? 99;
      if (scopeA !== scopeB) return scopeA - scopeB;

      const lineA = typeof a.line === 'number' ? a.line : Number.POSITIVE_INFINITY;
      const lineB = typeof b.line === 'number' ? b.line : Number.POSITIVE_INFINITY;
      if (lineA !== lineB) return lineA - lineB;

      return String(a.direction || '').localeCompare(String(b.direction || ''));
    });

  return matchOrder.map((group) => {
    const sections = [];

    if (group.matchTotalItems.length > 0) {
      sections.push({
        id: `${group.matchId}::match_total`,
        title: 'MATCH TOTAL',
        badgeLabel: 'MATCH TOTAL',
        kind: 'MATCH_TOTAL',
        items: sortStatItems(group.matchTotalItems)
      });
    }

    if (group.h2hStatItems.length > 0) {
      sections.push({
        id: `${group.matchId}::h2h_stats`,
        title: 'H2H STATISTIQUES',
        badgeLabel: 'H2H',
        kind: 'H2H_STATS',
        items: sortStatItems(group.h2hStatItems)
      });
    }

    const teamBuckets = [...group.teamStatBuckets.values()].sort((a, b) => {
      if (a.side !== b.side) return a.side === 'HOME' ? -1 : 1;
      return a.teamLabel.localeCompare(b.teamLabel);
    });
    for (const bucket of teamBuckets) {
      sections.push({
        id: `${group.matchId}::team_${bucket.key}`,
        title: `TEAM STATS — ${bucket.side} · ${bucket.teamLabel}`,
        badgeLabel: `TEAM ${bucket.side}`,
        kind: bucket.side === 'AWAY' ? 'TEAM_STATS_AWAY' : 'TEAM_STATS_HOME',
        side: bucket.side,
        teamName: bucket.teamLabel,
        items: sortStatItems(bucket.items)
      });
    }

    if (group.classicItems.length > 0) {
      sections.push({
        id: `${group.matchId}::classic`,
        title: 'MARCHÉS CLASSIQUES (1X2, BUTS & HANDICAPS)',
        badgeLabel: 'CLASSIQUES',
        kind: 'CLASSIC',
        items: group.classicItems
      });
    }

    const parsedTeams = parseMatchupTeams(group.matchup);
    return {
      matchId: group.matchId,
      matchup: group.matchup,
      homeTeam: parsedTeams.homeTeam,
      awayTeam: parsedTeams.awayTeam,
      league: group.league,
      kickoffUtc: group.kickoffUtc,
      matchDate: group.matchDate,
      liveEligibilityReason: group.liveEligibilityReason,
      totalCount:
        group.matchTotalItems.length +
        group.h2hStatItems.length +
        teamBuckets.reduce((acc, b) => acc + b.items.length, 0) +
        group.classicItems.length,
      sections
    };
  });
}

/**
 * Construit la liste des pastilles de filtres actifs (hors matchId et temporalMode)
 * pour affichage compact et suppression individuelle.
 */
export function buildActiveFilterChips(filters) {
  const f = { ...INITIAL_PI_FILTERS, ...filters };
  const chips = [];

  if (f.marketScopeGroup !== INITIAL_PI_FILTERS.marketScopeGroup) {
    chips.push({
      key: 'marketScopeGroup',
      label: `Périmètre : ${f.marketScopeGroup === 'CLASSIC' ? 'Classiques' : 'Tous'}`,
      resetValue: INITIAL_PI_FILTERS.marketScopeGroup
    });
  }
  if (f.statFamily !== 'ALL') {
    chips.push({ key: 'statFamily', label: `Famille : ${formatEnumLabel(f.statFamily)}`, resetValue: 'ALL' });
  }
  if (f.marketScope !== 'ALL') {
    chips.push({ key: 'marketScope', label: `Catégorie : ${formatEnumLabel(f.marketScope)}`, resetValue: 'ALL' });
  }
  if (Array.isArray(f.engineRanks) && f.engineRanks.length > 0) {
    const sortedRanks = [...new Set(f.engineRanks.map((r) => Number(r)).filter((r) => Number.isInteger(r)))].sort(
      (a, b) => a - b
    );
    if (sortedRanks.length > 0) {
      const rankLabel =
        sortedRanks.length === 1 && sortedRanks[0] === 1
          ? 'Rang moteur : Top 1'
          : sortedRanks.length === 2 && sortedRanks[0] === 1 && sortedRanks[1] === 2
            ? 'Rang moteur : Top 2'
            : `Rang moteur : ${sortedRanks.join(', ')}`;
      chips.push({ key: 'engineRanks', label: rankLabel, resetValue: [] });
    }
  }
  if (f.side !== 'ALL') {
    chips.push({ key: 'side', label: `Côté : ${f.side}`, resetValue: 'ALL' });
  }
  if (f.direction !== 'ALL') {
    chips.push({ key: 'direction', label: `Direction : ${f.direction}`, resetValue: 'ALL' });
  }
  if (f.line !== 'ALL') {
    chips.push({ key: 'line', label: `Ligne : ${f.line}`, resetValue: 'ALL' });
  }
  if (f.qualitativeTier !== 'ALL') {
    chips.push({ key: 'qualitativeTier', label: `Soutien : ${formatEnumLabel(f.qualitativeTier)}`, resetValue: 'ALL' });
  }
  if (Array.isArray(f.qualitativeTiers) && f.qualitativeTiers.length > 0) {
    chips.push({
      key: 'qualitativeTiers',
      label: `Soutien (${f.qualitativeTiers.length}) : ${f.qualitativeTiers.map(formatEnumLabel).join(' / ')}`,
      resetValue: []
    });
  }
  if (f.modelSupport && f.modelSupport !== 'ALL') {
    const msLabel =
      f.modelSupport === 'TRUE'
        ? 'Oui (true)'
        : f.modelSupport === 'FALSE'
          ? 'Non (false)'
          : 'Absent';
    chips.push({ key: 'modelSupport', label: `Soutien modèle : ${msLabel}`, resetValue: 'ALL' });
  }
  if (f.probMin !== null && f.probMin !== undefined) {
    chips.push({ key: 'probMin', label: `Prob >= ${Math.round(Number(f.probMin) * 100)}%`, resetValue: null });
  }
  if (f.probMax !== null && f.probMax !== undefined) {
    chips.push({ key: 'probMax', label: `Prob <= ${Math.round(Number(f.probMax) * 100)}%`, resetValue: null });
  }
  if (f.minSupportingMechanisms !== null && f.minSupportingMechanisms !== undefined) {
    chips.push({
      key: 'minSupportingMechanisms',
      label: `Mécanismes textuels min : ${f.minSupportingMechanisms}`,
      resetValue: null
    });
  }
  if (f.maxFragilities !== null && f.maxFragilities !== undefined) {
    chips.push({
      key: 'maxFragilities',
      label: Number(f.maxFragilities) === 0 ? 'Fragilités : 0' : `Fragilités max : ${f.maxFragilities}`,
      resetValue: null
    });
  }
  if (Array.isArray(f.seriesSignalStates) && f.seriesSignalStates.length > 0) {
    chips.push({
      key: 'seriesSignalStates',
      label: `Series : ${f.seriesSignalStates.map(formatEnumLabel).join(' / ')}`,
      resetValue: []
    });
  }
  if (f.seriesRelayStatus && f.seriesRelayStatus !== 'ALL') {
    chips.push({
      key: 'seriesRelayStatus',
      label: `Relais L5 : ${f.seriesRelayStatus === 'AVAILABLE' ? 'Disponible' : 'Absent'}`,
      resetValue: 'ALL'
    });
  }
  if (Array.isArray(f.probabilisticStages) && f.probabilisticStages.length > 0) {
    chips.push({
      key: 'probabilisticStages',
      label: `Étape (${f.probabilisticStages.length}) : ${f.probabilisticStages.join(' / ')}`,
      resetValue: []
    });
  }
  if (Array.isArray(f.fe001Statuses) && f.fe001Statuses.length > 0) {
    chips.push({
      key: 'fe001Statuses',
      label: `FE-001 : ${f.fe001Statuses.map(formatEnumLabel).join(' / ')}`,
      resetValue: []
    });
  }
  if (Array.isArray(f.parameterProvenances) && f.parameterProvenances.length > 0) {
    chips.push({
      key: 'parameterProvenances',
      label: `Provenance : ${f.parameterProvenances.map(formatEnumLabel).join(' / ')}`,
      resetValue: []
    });
  }
  if (Array.isArray(f.lineOrigins) && f.lineOrigins.length > 0) {
    chips.push({
      key: 'lineOrigins',
      label: `Origine ligne : ${f.lineOrigins.map(formatEnumLabel).join(' / ')}`,
      resetValue: []
    });
  }
  if (Array.isArray(f.marketCoverageStatuses) && f.marketCoverageStatuses.length > 0) {
    chips.push({
      key: 'marketCoverageStatuses',
      label: `Couverture : ${f.marketCoverageStatuses.map(formatEnumLabel).join(' / ')}`,
      resetValue: []
    });
  }
  if (Array.isArray(f.leagueProfileRuleStatuses) && f.leagueProfileRuleStatuses.length > 0) {
    chips.push({
      key: 'leagueProfileRuleStatuses',
      label: `Règle ligue : ${f.leagueProfileRuleStatuses.map(formatEnumLabel).join(' / ')}`,
      resetValue: []
    });
  }
  if (f.killSwitchFilter && f.killSwitchFilter !== 'ALL') {
    chips.push({
      key: 'killSwitchFilter',
      label: `Kill Switch : ${f.killSwitchFilter === 'ACTIVE' ? 'Actif' : 'Inactif'}`,
      resetValue: 'ALL'
    });
  }
  if (f.geoBlacklistedFilter && f.geoBlacklistedFilter !== 'ALL') {
    chips.push({
      key: 'geoBlacklistedFilter',
      label: `Géo : ${f.geoBlacklistedFilter === 'BLACKLISTED' ? 'Blacklisté' : 'Autorisé'}`,
      resetValue: 'ALL'
    });
  }
  if (String(f.analyticalTextQuery || '').trim()) {
    chips.push({
      key: 'analyticalTextQuery',
      label: `Texte analytique : "${String(f.analyticalTextQuery).trim()}"`,
      resetValue: ''
    });
  }
  if (f.operationalStatus !== 'ALL') {
    chips.push({
      key: 'operationalStatus',
      label: `Ops : ${f.operationalStatus === 'ACTIONABLE' ? 'Actionable' : 'Restreint'}`,
      resetValue: 'ALL'
    });
  }
  if (f.restrictionReason !== 'ALL') {
    chips.push({ key: 'restrictionReason', label: `Restriction : ${f.restrictionReason}`, resetValue: 'ALL' });
  }
  if (f.alignmentCategory !== 'ALL') {
    const label =
      f.alignmentCategory === 'CONVERGENT'
        ? 'PI : Convergences'
        : f.alignmentCategory === 'DIVERGENT'
          ? 'PI : Divergences'
          : `PI : ${formatEnumLabel(f.alignmentCategory)}`;
    chips.push({ key: 'alignmentCategory', label, resetValue: 'ALL' });
  }
  if (f.inValidatedPoolOnly) {
    chips.push({ key: 'inValidatedPoolOnly', label: 'Pool validé uniquement', resetValue: false });
  }
  if (f.inChoixFinauxOnly) {
    chips.push({ key: 'inChoixFinauxOnly', label: 'CHOIX_FINAUX uniquement', resetValue: false });
  }
  if (String(f.teamQuery || '').trim()) {
    chips.push({ key: 'teamQuery', label: `Recherche : "${String(f.teamQuery).trim()}"`, resetValue: '' });
  }

  return chips;
}

export function countAdvancedActiveFilters(filters) {
  const f = { ...INITIAL_PI_FILTERS, ...filters };
  let count = 0;
  if (f.side !== 'ALL') count++;
  if (f.direction !== 'ALL') count++;
  if (f.line !== 'ALL') count++;
  if (f.qualitativeTier !== 'ALL') count++;
  if (Array.isArray(f.qualitativeTiers) && f.qualitativeTiers.length > 0) count++;
  if (f.modelSupport && f.modelSupport !== 'ALL') count++;
  if (f.probMin !== null && f.probMin !== undefined) count++;
  if (f.probMax !== null && f.probMax !== undefined) count++;
  if (f.minSupportingMechanisms !== null && f.minSupportingMechanisms !== undefined) count++;
  if (f.maxFragilities !== null && f.maxFragilities !== undefined) count++;
  if (Array.isArray(f.seriesSignalStates) && f.seriesSignalStates.length > 0) count++;
  if (f.seriesRelayStatus && f.seriesRelayStatus !== 'ALL') count++;
  if (Array.isArray(f.probabilisticStages) && f.probabilisticStages.length > 0) count++;
  if (Array.isArray(f.fe001Statuses) && f.fe001Statuses.length > 0) count++;
  if (Array.isArray(f.parameterProvenances) && f.parameterProvenances.length > 0) count++;
  if (Array.isArray(f.lineOrigins) && f.lineOrigins.length > 0) count++;
  if (Array.isArray(f.marketCoverageStatuses) && f.marketCoverageStatuses.length > 0) count++;
  if (Array.isArray(f.leagueProfileRuleStatuses) && f.leagueProfileRuleStatuses.length > 0) count++;
  if (f.killSwitchFilter && f.killSwitchFilter !== 'ALL') count++;
  if (f.geoBlacklistedFilter && f.geoBlacklistedFilter !== 'ALL') count++;
  if (String(f.analyticalTextQuery || '').trim()) count++;
  if (f.operationalStatus !== 'ALL') count++;
  if (f.restrictionReason !== 'ALL') count++;
  if (f.alignmentCategory !== 'ALL') count++;
  if (f.inValidatedPoolOnly) count++;
  if (f.inChoixFinauxOnly) count++;
  if (Array.isArray(f.engineRanks) && f.engineRanks.length > 0) count++;
  if (String(f.teamQuery || '').trim()) count++;
  return count;
}

export function isStatisticalFamilyItem(item) {
  return STATISTICAL_MARKET_FAMILIES.includes(item?.market_family);
}

/**
 * Ordre canonique des groupes de ligues aligné sur LEAGUE_GROUPS (WEB-014).
 */
export const CANONICAL_LEAGUE_GROUP_ORDER = Object.freeze([
  'TOP_7_EUROPE',
  'SECOND_TIERS_EUROPE',
  'OTHER_EUROPE',
  'AMERICAS',
  'ASIA',
  'AUTRES_LIGUES'
]);

/**
 * Regroupe les ligues de l'index Prediction Intelligence selon les groupes canoniques LEAGUE_GROUPS,
 * sans perte ni duplication, avec filtrage textuel optionnel.
 */
export function groupLeaguesCanonically(
  leagues = [],
  {
    query = '',
    getGroupId = getLeagueGroupId,
    leagueGroups = LEAGUE_GROUPS,
    getDisplayName = (league) => league,
    getCountry = () => ''
  } = {}
) {
  if (!Array.isArray(leagues) || leagues.length === 0) return [];
  const q = String(query || '').trim().toLowerCase();

  const filtered = leagues.filter((l) => {
    if (!q) return true;
    const displayName = getDisplayName(l.league);
    const country = getCountry(l.league);
    return [l.league, displayName, country, l.slug]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const byGroup = new Map();
  for (const l of filtered) {
    const gid = getGroupId(l.league) || 'AUTRES_LIGUES';
    if (!byGroup.has(gid)) byGroup.set(gid, []);
    byGroup.get(gid).push(l);
  }

  const result = [];
  for (const gid of CANONICAL_LEAGUE_GROUP_ORDER) {
    const items = byGroup.get(gid);
    if (items && items.length > 0) {
      const meta = leagueGroups[gid] || { id: gid, label: 'Autres Ligues' };
      result.push({ id: gid, label: meta.label, items });
      byGroup.delete(gid);
    }
  }
  for (const [gid, items] of byGroup.entries()) {
    result.push({ id: gid, label: leagueGroups[gid]?.label || gid, items });
  }
  return result;
}

/**
 * Formate une valeur scalaire en distinguant strictement 0, false, null, undefined et chaîne vide.
 */
export function formatNullableField(value, { nullLabel = 'Null (non fourni)', absentLabel = 'Absent' } = {}) {
  if (value === undefined) return absentLabel;
  if (value === null) return nullLabel;
  if (value === '') return 'Vide';
  if (typeof value === 'boolean') return value ? 'OUI' : 'NON';
  return String(value);
}

export function formatMetricNum(value, decimals = 2) {
  if (value === undefined) return 'Absent';
  if (value === null) return 'null';
  if (typeof value !== 'number' || !Number.isFinite(value)) return String(value);
  if (value === 0) return '0';
  if (Number.isInteger(value)) return String(value);
  return String(Number(value.toFixed(decimals)));
}

export function formatRecentValues(values) {
  if (values === undefined) return 'Absent';
  if (values === null) return 'null';
  if (!Array.isArray(values)) return String(values);
  if (values.length === 0) return '[]';
  return `[${values.map((v) => formatMetricNum(v, 2)).join(', ')}]`;
}

const CONTEXT_ROLE_LABELS = {
  TARGET_OWN_COUNTS: 'Équipe ciblée (Pour)',
  OPPONENT_CONCESSIONS: 'Adversaire (Concédé)'
};

const CONTEXT_SCOPE_LABELS = {
  OVERALL: 'Global',
  VENUE_HOME: 'Domicile',
  VENUE_AWAY: 'Extérieur'
};

/**
 * Structure les données Diagnostic Series (`contexts`, `counts`, `unavailable_reasons`)
 * en modèle tabulaire comparable sans altérer les valeurs natives.
 */
export function buildSeriesDiagnosticTableModel(seriesEvidence) {
  if (!seriesEvidence || typeof seriesEvidence !== 'object') return null;

  const rawContexts = Array.isArray(seriesEvidence.contexts) ? seriesEvidence.contexts : [];
  const contextRows = rawContexts.map((ctx, idx) => ({
    id: `${ctx.role || 'ROLE'}_${ctx.history_scope || 'SCOPE'}_${idx}`,
    role: ctx.role ?? null,
    roleLabel: CONTEXT_ROLE_LABELS[ctx.role] || ctx.role || 'N/A',
    historyScope: ctx.history_scope ?? null,
    scopeLabel: CONTEXT_SCOPE_LABELS[ctx.history_scope] || ctx.history_scope || 'N/A',
    profileStatus: ctx.profile_status ?? null,
    profileMean: formatMetricNum(ctx.profile_mean, 2),
    profileDispersion: formatMetricNum(ctx.profile_dispersion_index, 2),
    q20: formatMetricNum(ctx.profile_quantiles?.q20, 1),
    q50: formatMetricNum(ctx.profile_quantiles?.q50, 1),
    q80: formatMetricNum(ctx.profile_quantiles?.q80, 1),
    trendStatus: ctx.trend_status ?? null,
    trendLabel: ctx.trend_label ?? null,
    trendDirection: ctx.trend_direction ?? null
  }));

  const counts = seriesEvidence.counts && typeof seriesEvidence.counts === 'object' ? seriesEvidence.counts : null;
  const unavailableReasons = Array.isArray(seriesEvidence.unavailable_reasons)
    ? seriesEvidence.unavailable_reasons
    : [];

  return {
    signalState: seriesEvidence.signal_state || 'MISSING_DATA',
    source: seriesEvidence.source ?? null,
    reason: seriesEvidence.reason ?? null,
    detail: seriesEvidence.detail ?? null,
    tag: seriesEvidence.tag ?? null,
    counts,
    unavailableReasons,
    contextRows
  };
}

const FE_METRIC_LABELS = {
  xg_for: 'xG Pour',
  xg_ag: 'xG Concédés',
  goals_for: 'Buts Pour',
  goals_ag: 'Buts Concédés',
  shots_total_for: 'Tirs Pour',
  shots_total_ag: 'Tirs Concédés',
  shots_on_target_for: 'Tirs cadrés Pour',
  shots_on_target_ag: 'Tirs cadrés Concédés',
  corners_for: 'Corners Pour',
  corners_ag: 'Corners Concédés',
  throws_for: 'Touches Pour',
  throws_ag: 'Touches Concédées',
  xpts: 'xPTS'
};

function getPrimaryMetricKeysForMarket(market) {
  const m = String(market || '').toUpperCase();
  if (m.includes('CORNERS')) return ['corners_for', 'corners_ag'];
  if (m.includes('SOT')) return ['shots_on_target_for', 'shots_on_target_ag'];
  if (m.includes('SHOTS')) return ['shots_total_for', 'shots_total_ag'];
  if (m.includes('THROWS')) return ['throws_for', 'throws_ag'];
  return ['xg_for', 'xg_ag', 'goals_for', 'goals_ag'];
}

/**
 * Structure les deux formats réels de relais L5 (`fe_relay`) en tableaux comparatifs
 * (`TEAM_VS_OPPONENT` pour Team Stats, `HOME_VS_AWAY` pour Match Total / H2H).
 */
export function buildFeRelayComparisonModel(feRelay, market = '') {
  if (!feRelay || typeof feRelay !== 'object') return null;

  // Format 1 : Team Stats (`team_l5_for` vs `opponent_l5_conceded`)
  if ('team_l5_for' in feRelay || 'opponent_l5_conceded' in feRelay) {
    const team = feRelay.team_l5_for || null;
    const opp = feRelay.opponent_l5_conceded || null;
    return {
      mode: 'TEAM_VS_OPPONENT',
      source: feRelay.source || 'DATASET_TEAMS_AGG_L5',
      rows: [
        {
          id: 'wma',
          label: 'WMA',
          left: formatMetricNum(team?.wma, 2),
          right: formatMetricNum(opp?.wma, 2)
        },
        {
          id: 'wma_league',
          label: 'WMA ligue',
          left: formatMetricNum(team?.wma_league, 2),
          right: formatMetricNum(opp?.wma_league, 2)
        },
        {
          id: 'avg_league',
          label: 'Moy. ligue',
          left: formatMetricNum(team?.avg_league, 2),
          right: formatMetricNum(opp?.avg_league, 2)
        },
        {
          id: 'std',
          label: 'Écart-type (std)',
          left: formatMetricNum(team?.std, 2),
          right: formatMetricNum(opp?.std, 2)
        },
        {
          id: 'slope_robust',
          label: 'Tendance (slope)',
          left: formatMetricNum(team?.slope_robust, 3),
          right: formatMetricNum(opp?.slope_robust, 3)
        },
        {
          id: 'recent_values',
          label: 'Série L5',
          left: formatRecentValues(team?.recent_values),
          right: formatRecentValues(opp?.recent_values),
          isMonoBlock: true
        }
      ]
    };
  }

  // Format 2 : Match Total / H2H (`home` vs `away` avec dictionnaire `metrics`)
  if ('home' in feRelay || 'away' in feRelay) {
    const homeMetrics = feRelay.home?.metrics || {};
    const awayMetrics = feRelay.away?.metrics || {};
    const orderedKeys = [
      ...Object.keys(FE_METRIC_LABELS).filter((k) => k in homeMetrics || k in awayMetrics),
      ...Object.keys(homeMetrics).filter((k) => !(k in FE_METRIC_LABELS)),
      ...Object.keys(awayMetrics).filter((k) => !(k in FE_METRIC_LABELS) && !(k in homeMetrics))
    ];
    const primarySet = new Set(getPrimaryMetricKeysForMarket(market));

    const allRows = orderedKeys.map((key) => {
      const h = homeMetrics[key] || null;
      const a = awayMetrics[key] || null;
      return {
        id: key,
        label: FE_METRIC_LABELS[key] || key,
        isPrimary: primarySet.has(key),
        homeWma: formatMetricNum(h?.wma, 2),
        homeAvg: formatMetricNum(h?.avg_league, 2),
        homeStd: formatMetricNum(h?.std, 2),
        homeSlope: formatMetricNum(h?.slope_robust, 2),
        homeRecent: formatRecentValues(h?.recent_values),
        awayWma: formatMetricNum(a?.wma, 2),
        awayAvg: formatMetricNum(a?.avg_league, 2),
        awayStd: formatMetricNum(a?.std, 2),
        awaySlope: formatMetricNum(a?.slope_robust, 2),
        awayRecent: formatRecentValues(a?.recent_values)
      };
    });

    const primaryRows = allRows.filter((r) => r.isPrimary);
    const secondaryRows = allRows.filter((r) => !r.isPrimary);

    return {
      mode: 'HOME_VS_AWAY',
      status: feRelay.status || 'AVAILABLE',
      homeMatchesAnalyzed: feRelay.home?.matches_analyzed ?? null,
      awayMatchesAnalyzed: feRelay.away?.matches_analyzed ?? null,
      homeDnaTags: Array.isArray(feRelay.home?.team_dna_tags) ? feRelay.home.team_dna_tags : [],
      awayDnaTags: Array.isArray(feRelay.away?.team_dna_tags) ? feRelay.away.team_dna_tags : [],
      primaryRows: primaryRows.length > 0 ? primaryRows : allRows.slice(0, 4),
      secondaryRows: primaryRows.length > 0 ? secondaryRows : allRows.slice(4),
      allRows
    };
  }

  return {
    mode: 'RAW',
    raw: feRelay
  };
}

/**
 * WEB-017 Phase A — Registre sémantique pur des domaines analytiques PI.
 * Aucun calcul métier : libellés et codes d'identification visuelle uniquement.
 */
export const PI_DOMAIN_META = Object.freeze({
  det: { id: 'det', code: 'D', label: 'Analyse déterministe' },
  pi: { id: 'pi', code: 'PI', label: 'Prediction Intelligence' },
  fi: { id: 'fi', code: 'F', label: 'Football Intelligence' },
  expert: { id: 'expert', code: 'E', label: 'Intelligence experte' },
  postinf: { id: 'postinf', code: 'P', label: 'Post-Inférence' },
  tickets: { id: 'tickets', code: 'T', label: 'Tickets & Découvertes' },
  risk: { id: 'risk', code: 'R', label: 'Risk Manager' },
  portfolio: { id: 'portfolio', code: 'W', label: 'Portefeuille & Expositions' },
  diag: { id: 'diag', code: 'Q', label: 'Diagnostics quantitatifs' },
  audit: { id: 'audit', code: 'A', label: 'Provenance & Audit' }
});

/**
 * Mappe un palier épistémique natif vers le ton sémantique de `PiAnalyticalBadge`.
 */
export function mapTierToAnalyticalTone(tier) {
  switch (tier) {
    case 'STRONG_SUPPORT':
    case 'SUPPORTED':
      return 'strong';
    case 'CONDITIONAL_SUPPORT':
      return 'conditional';
    case 'MIXED_OR_FRAGILE':
      return 'fragile';
    case 'CONTRADICTED':
      return 'contradicted';
    case 'INSUFFICIENT_EVIDENCE':
    default:
      return 'insufficient';
  }
}

/**
 * Mappe une décision opérationnelle native (hors propositions locales B/C) vers le ton de `PiOperationalBadge`.
 */
export function mapAlignmentToOperationalTone(alignmentCategory, inChoixFinaux = undefined) {
  if (inChoixFinaux === true) return 'retain';
  switch (alignmentCategory) {
    case 'RETAINED_WITH_CONVERGENT_SUPPORT':
    case 'RETAINED_WITH_MECHANISTIC_FRAGILITY':
      return 'retain';
    case 'EXCLUDED_BY_POST_INFERENCE_RULE_DESPITE_SUPPORT':
    case 'EXCLUDED_BY_OPERATIONAL_RESTRICTION':
      return 'refuse';
    default:
      return 'none';
  }
}

/**
 * Déduplique uniquement les chaînes strictement identiques (après trim()),
 * sans jamais fusionner ni altérer deux motifs ou signaux distincts.
 */
export function deduplicateExactStrings(items) {
  if (!Array.isArray(items) || items.length === 0) return [];
  const seen = new Set();
  const out = [];
  for (const item of items) {
    if (typeof item !== 'string') {
      out.push(item);
      continue;
    }
    const normalized = item.trim();
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(item);
  }
  return out;
}

/**
 * Métadonnées purement présentationnelles des 4 niveaux de l'inspecteur PI.
 */
export function getInspectorLevelMeta() {
  return [
    { id: 'N1', code: 'N1', label: 'Lecture immédiate' },
    { id: 'N2', code: 'N2', label: 'Explication analytique' },
    { id: 'N3', code: 'N3', label: 'Diagnostic approfondi' },
    { id: 'N4', code: 'N4', label: 'Technique & Audit' }
  ];
}

/**
 * Formate une probabilité native en affichage sobre sans ornement (ex. "76.0 %").
 * Aucun recalcul probabiliste.
 */
export function formatPlainProbabilityPercent(prob) {
  if (typeof prob !== 'number' || !Number.isFinite(prob)) {
    return 'N/A';
  }
  return `${(prob * 100).toFixed(1)} %`;
}

export const ENGINE_RANK_VALUES = Object.freeze([1, 2, 3, 4]);

const ENGINE_TOTAL_MARKET_TO_FAMILY = Object.freeze({
  TOTAL_SHOTS: 'SHOTS',
  TOTAL_SOT: 'SOT',
  TOTAL_CORNERS: 'CORNERS',
  TOTAL_THROWS: 'THROWS'
});

/**
 * Construit le classement descriptif natif « Rang moteur » des 4 familles statistiques MATCH TOTAL
 * (SHOTS, SOT, CORNERS, THROWS) à partir des probabilités sources OVER de dépassement de référence
 * (identiques à Prop_Bets.PROB_OVER_MEDIAN_* dans TabTactical.jsx).
 *
 * Priorité 1 : réutilisation directe du classement natif `match_total_overview.directional_ranking.directions.OVER.entries`.
 * Priorité 2 (compatibilité historique prediction_analyst_star/1.0) : tri descriptif décroissant des probabilités
 * natives `TOTAL_*` (entity_or_side === 'MATCH', direction === 'OVER') avec préservation stricte des égalités
 * (1, 1, 3, 4) et exclusion sans imputation des probabilités manquantes.
 */
export function buildMatchEngineFamilyRankMap(match) {
  const familyMap = new Map();
  if (!match || typeof match !== 'object') return familyMap;

  const nativeOverEntries = match?.match_total_overview?.directional_ranking?.directions?.OVER?.entries;
  const nativeUnavailable = match?.match_total_overview?.directional_ranking?.directions?.OVER?.unavailable_families;

  if (Array.isArray(nativeOverEntries) && nativeOverEntries.length > 0) {
    for (const entry of nativeOverEntries) {
      const fam = entry?.family;
      if (!fam || !['SHOTS', 'SOT', 'CORNERS', 'THROWS'].includes(fam)) continue;
      if (Number.isInteger(entry.rank) && typeof entry.probability === 'number' && Number.isFinite(entry.probability)) {
        familyMap.set(fam, {
          family: fam,
          rank: entry.rank,
          tied: Boolean(entry.tied),
          probability: entry.probability,
          line: entry.line ?? null,
          status: 'RANKED',
          source: 'NATIVE_DIRECTIONAL_OVER'
        });
      }
    }
    if (Array.isArray(nativeUnavailable)) {
      for (const fam of nativeUnavailable) {
        if (fam && !familyMap.has(fam)) {
          familyMap.set(fam, {
            family: fam,
            rank: null,
            tied: false,
            probability: null,
            line: null,
            status: 'UNAVAILABLE',
            source: 'NATIVE_DIRECTIONAL_OVER'
          });
        }
      }
    }
    if (familyMap.size > 0) return familyMap;
  }

  // Fallback historique : tri descriptif décroissant des probabilités natives TOTAL_* OVER (sans recalcul)
  const candidates = [];
  const seen = new Set();
  const families = match?.market_families || {};
  for (const famObj of Object.values(families)) {
    const preds = Array.isArray(famObj?.predictions) ? famObj.predictions : [];
    for (const pred of preds) {
      if (pred?.entity_or_side !== 'MATCH' || pred?.direction !== 'OVER') continue;
      const fam = ENGINE_TOTAL_MARKET_TO_FAMILY[pred?.market];
      if (!fam || seen.has(fam)) continue;
      seen.add(fam);
      if (typeof pred.probability === 'number' && Number.isFinite(pred.probability)) {
        candidates.push({
          family: fam,
          probability: pred.probability,
          line: pred.line ?? null
        });
      }
    }
  }

  // Tri décroissant strict sur la probabilité source brute (avant arrondi d'affichage)
  candidates.sort((a, b) => b.probability - a.probability);

  for (let i = 0; i < candidates.length; i++) {
    const curr = candidates[i];
    const prev = i > 0 ? candidates[i - 1] : null;
    const isTiedWithPrev = prev !== null && curr.probability === prev.probability;
    const rank = isTiedWithPrev ? familyMap.get(prev.family).rank : i + 1;
    const next = i + 1 < candidates.length ? candidates[i + 1] : null;
    const isTiedWithNext = next !== null && curr.probability === next.probability;

    familyMap.set(curr.family, {
      family: curr.family,
      rank,
      tied: isTiedWithPrev || isTiedWithNext,
      probability: curr.probability,
      line: curr.line,
      status: 'RANKED',
      source: 'DESCRIPTIVE_OVER_SORT'
    });
  }

  return familyMap;
}

/**
 * Indexe les rangs moteur par match_id sur l'ensemble des matchs complets d'une ligue.
 * Calculé une seule fois sur les matchs complets : strictement invariant aux filtres actifs.
 */
export function buildLeagueEngineRankMap(matches) {
  const byMatchId = new Map();
  if (!Array.isArray(matches)) return byMatchId;
  for (const match of matches) {
    if (!match?.match_id) continue;
    const rankMap = buildMatchEngineFamilyRankMap(match);
    if (rankMap.size > 0) {
      byMatchId.set(match.match_id, rankMap);
    }
  }
  return byMatchId;
}

const PORTFOLIO_FAMILY_LABELS = Object.freeze({
  TSTAT: 'Team Statistics',
  PTOT: 'Prop Totaux',
  TG: 'Team Goals',
  CB: 'Classique Buts',
  PH2H: 'Prop H2H',
  C1X2: 'Classique 1X2',
  CONTR: 'Contrarien',
  UNKNOWN: 'Non classé'
});

/**
 * Retourne un libellé lisible pour un code de famille statistique du portefeuille,
 * en conservant le code natif exact.
 */
export function getPortfolioFamilyLabel(familyCode) {
  if (!familyCode || typeof familyCode !== 'string') return 'Non classé';
  const clean = familyCode.trim();
  const label = PORTFOLIO_FAMILY_LABELS[clean];
  return label ? `${label} (${clean})` : clean;
}

/**
 * Formate un horodatage ISO UTC en lecture compacte (ex. "13 déc. · 05:00 UTC").
 * Retourne null si la date est absente ou invalide (aucune reconstruction depuis match_id).
 */
export function formatUtcShortDateTime(isoUtc) {
  if (!isoUtc || typeof isoUtc !== 'string') return null;
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return null;
  const day = date.getUTCDate();
  const months = ['jan.', 'fév.', 'mar.', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sep.', 'oct.', 'nov.', 'déc.'];
  const month = months[date.getUTCMonth()] || '';
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const mm = String(date.getUTCMinutes()).padStart(2, '0');
  return `${day} ${month} · ${hh}:${mm} UTC`;
}

const EXPERT_SUPPORT_PRIORITY = Object.freeze({
  STRONG_SUPPORT: 0,
  CONDITIONAL_SUPPORT: 1,
  CONTRADICTED: 2,
  MIXED_OR_FRAGILE: 3,
  INSUFFICIENT_EVIDENCE: 4
});

/**
 * Trie optionnellement les jugements d'une revue experte par priorité de signal
 * (soutiens forts, contradictions majeures non résolues, soutiens conditionnels, etc.)
 * sans modifier aucune donnée native.
 */
export function sortReviewJudgmentsBySignal(judgments) {
  const list = Array.isArray(judgments) ? judgments : [];
  return [...list].sort((a, b) => {
    const aStrong = a?.support === 'STRONG_SUPPORT' ? 0 : 1;
    const bStrong = b?.support === 'STRONG_SUPPORT' ? 0 : 1;
    if (aStrong !== bStrong) return aStrong - bStrong;

    const aContra = a?.major_contradiction_unresolved === true ? 0 : 1;
    const bContra = b?.major_contradiction_unresolved === true ? 0 : 1;
    if (aContra !== bContra) return aContra - bContra;

    const pA = EXPERT_SUPPORT_PRIORITY[a?.support] ?? 9;
    const pB = EXPERT_SUPPORT_PRIORITY[b?.support] ?? 9;
    if (pA !== pB) return pA - pB;

    const probA = typeof a?.event?.probability === 'number' && Number.isFinite(a.event.probability) ? a.event.probability : -1;
    const probB = typeof b?.event?.probability === 'number' && Number.isFinite(b.event.probability) ? b.event.probability : -1;
    return probB - probA;
  });
}

/**
 * WEB-017 Phase D — Libellés présentationnels lisibles pour les états techniques N1–N3.
 * Les codes natifs exacts restent strictement inchangés dans les données et en N4.
 */
const DISCOVERY_ADMISSION_LABELS = Object.freeze({
  SELECTED: 'SELECTED (Voie C)',
  QUALIFIED: 'QUALIFIED · Abstention',
  REFUSED: 'Refusée (REFUSED)',
  EXPIRED_AFTER_SELECTION: 'Expirée après sélection',
  NO_DISCOVERY_ADMISSION: 'Aucune admission C'
});

/**
 * Retourne un libellé lisible pour une décision d'admission Voie C.
 * Préserve la distinction sémantique : Absence d'admission ≠ refus, Qualification ≠ sélection.
 */
export function formatDiscoveryAdmissionLabel(decision) {
  if (!decision || typeof decision !== 'string') return 'Aucune admission C';
  return DISCOVERY_ADMISSION_LABELS[decision] || formatEnumLabel(decision);
}

const EXPERT_CONFRONTATION_LABELS = Object.freeze({
  STRONG_SUPPORT: 'Soutien fort',
  CONDITIONAL_SUPPORT: 'Soutien conditionnel',
  MIXED_OR_FRAGILE: 'Mixte / Fragile',
  CONTRADICTED: 'Contredit',
  INSUFFICIENT_EVIDENCE: 'Preuves insuffisantes',
  PREFERS_ALTERNATIVE: 'Préfère une alternative',
  NOT_REVIEWED: 'Non revu'
});

/**
 * Retourne un libellé lisible pour un statut de confrontation experte (Catalogue B).
 */
export function formatExpertConfrontationLabel(code) {
  if (!code || typeof code !== 'string') return 'Non revu';
  return EXPERT_CONFRONTATION_LABELS[code] || formatEnumLabel(code);
}

const DISCOVERY_REASON_LABELS = Object.freeze({
  DIRECTIONAL_CONFLICT: 'Conflit directionnel',
  DISCOVERY_MARKET_UNSUPPORTED: 'Marché non supporté en découverte',
  PI_DISCOVERY_EXACT_KS_ADMISSION_UNAVAILABLE: 'Admission KS exacte indisponible',
  UNDER_FRAGILE_TO_VOLUME_ACCELERATION: 'Under fragile à l’accélération de volume',
  PI_DISCOVERY_MULTIPLE_QUALIFIED_IN_FAMILY: 'Plusieurs candidats qualifiés dans la même famille'
});

/**
 * Retourne un libellé lisible pour un motif d'abstention ou de refus Voie C,
 * le code natif exact restant exposé en infobulle et dans les sections N4.
 */
export function formatDiscoveryReasonLabel(reason) {
  if (!reason || typeof reason !== 'string') return '—';
  return DISCOVERY_REASON_LABELS[reason] || formatEnumLabel(reason);
}

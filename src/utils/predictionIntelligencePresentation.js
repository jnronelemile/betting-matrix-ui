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

export function getAlignmentSummaryMeta(alignmentCategory, inValidatedPool = false, inChoixFinaux = false) {
  if (inChoixFinaux) {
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
        label: inValidatedPool ? 'Pool · Exclu règle PI' : 'Exclu règle PI',
        className: 'bg-amber-500/12 text-amber-700 dark:text-amber-300 border-amber-500/30'
      };
    case 'EXCLUDED_BY_OPERATIONAL_RESTRICTION':
      return {
        label: 'Restreint (Ops)',
        className: 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700'
      };
    case 'NOT_SELECTED_CONSISTENT':
      return {
        label: inValidatedPool ? 'Pool · Non retenu' : 'Non retenu',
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
    attempt_id: item.attempt_id ?? null,
    in_validated_pool: Boolean(item.in_validated_pool),
    in_choix_finaux: Boolean(item.in_choix_finaux),
    bet_id: item.bet_id ?? null,
    post_inference_type: item.post_inference_type ?? null,
    streak_status: item.streak_status ?? null,
    alignment_category: item.alignment_category || 'POST_INFERENCE_NOT_AVAILABLE',
    explanation: item.post_inference_explanation || ''
  };

  const ops = item.operational_eligibility || {
    actionable_in_standard_production: Boolean(item.actionable),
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
    liveEligibilityReason: item._liveEligibilityReason || item.live_eligibility_reason || null,
    marketFamily: item.market_family,
    market: item.market,
    readableMarket: formatReadableMarketLabel(item.market),
    entityOrSide: item.entity_or_side,
    teamName: item.team_name,
    direction: item.direction,
    line: item.line,
    lineOrigin: item.line_origin || null,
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
    description: 'Signal Series favorable + au moins 1 mécanisme de soutien',
    patch: { seriesSignalStates: ['FAVORABLE_SIGNAL'], minSupportingMechanisms: 1 }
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
  if (f.probMin !== null && f.probMin !== undefined) {
    chips.push({ key: 'probMin', label: `Prob >= ${Math.round(Number(f.probMin) * 100)}%`, resetValue: null });
  }
  if (f.probMax !== null && f.probMax !== undefined) {
    chips.push({ key: 'probMax', label: `Prob <= ${Math.round(Number(f.probMax) * 100)}%`, resetValue: null });
  }
  if (f.minSupportingMechanisms !== null && f.minSupportingMechanisms !== undefined) {
    chips.push({ key: 'minSupportingMechanisms', label: `Soutien min : ${f.minSupportingMechanisms}`, resetValue: null });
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
  if (String(f.teamQuery || '').trim()) count++;
  return count;
}

export function isStatisticalFamilyItem(item) {
  return STATISTICAL_MARKET_FAMILIES.includes(item?.market_family);
}

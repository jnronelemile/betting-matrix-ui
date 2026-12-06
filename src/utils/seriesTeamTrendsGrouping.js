/**
 * Catalogue fermé, attribution de périmètre et regroupement par familles de marchés
 * pour les séries Team Trends et le sous-regroupement visuel H2H (WEB-011).
 *
 * Aucune dépendance React/DOM. Module purement présentatif : aucun recalcul statistique,
 * aucun reclassement heuristique entre familles avant troncature, comportement fail-closed
 * vers OTHER / UNKNOWN (N/D) pour tout libellé inconnu ou malformé.
 */

export const INITIAL_TEAM_TRENDS_VISIBLE_COUNT = 10;

export const TEAM_TREND_FAMILIES = Object.freeze({
  RESULTS_GOALS: 'RESULTS_GOALS',
  SHOTS: 'SHOTS',
  CORNERS: 'CORNERS',
  DISCIPLINE: 'DISCIPLINE',
  THROWS_OFFSIDES: 'THROWS_OFFSIDES',
  GOALKEEPERS: 'GOALKEEPERS',
  OTHER: 'OTHER'
});

export const TEAM_TREND_FAMILY_ORDER = Object.freeze([
  TEAM_TREND_FAMILIES.RESULTS_GOALS,
  TEAM_TREND_FAMILIES.SHOTS,
  TEAM_TREND_FAMILIES.CORNERS,
  TEAM_TREND_FAMILIES.DISCIPLINE,
  TEAM_TREND_FAMILIES.THROWS_OFFSIDES,
  TEAM_TREND_FAMILIES.GOALKEEPERS,
  TEAM_TREND_FAMILIES.OTHER
]);

export const TEAM_TREND_FAMILY_META = Object.freeze({
  [TEAM_TREND_FAMILIES.RESULTS_GOALS]: Object.freeze({
    key: TEAM_TREND_FAMILIES.RESULTS_GOALS,
    label: 'Résultats & Buts'
  }),
  [TEAM_TREND_FAMILIES.SHOTS]: Object.freeze({
    key: TEAM_TREND_FAMILIES.SHOTS,
    label: 'Tirs'
  }),
  [TEAM_TREND_FAMILIES.CORNERS]: Object.freeze({
    key: TEAM_TREND_FAMILIES.CORNERS,
    label: 'Corners'
  }),
  [TEAM_TREND_FAMILIES.DISCIPLINE]: Object.freeze({
    key: TEAM_TREND_FAMILIES.DISCIPLINE,
    label: 'Discipline'
  }),
  [TEAM_TREND_FAMILIES.THROWS_OFFSIDES]: Object.freeze({
    key: TEAM_TREND_FAMILIES.THROWS_OFFSIDES,
    label: 'Touches & Hors-jeu'
  }),
  [TEAM_TREND_FAMILIES.GOALKEEPERS]: Object.freeze({
    key: TEAM_TREND_FAMILIES.GOALKEEPERS,
    label: 'Gardiens'
  }),
  [TEAM_TREND_FAMILIES.OTHER]: Object.freeze({
    key: TEAM_TREND_FAMILIES.OTHER,
    label: 'Autres'
  })
});

export const TEAM_TREND_SCOPES = Object.freeze({
  TEAM: 'TEAM',
  OPPONENT: 'OPPONENT',
  MATCH: 'MATCH',
  UNKNOWN: 'UNKNOWN'
});

export const TEAM_TREND_SCOPE_BADGES = Object.freeze({
  [TEAM_TREND_SCOPES.TEAM]: 'TM',
  [TEAM_TREND_SCOPES.OPPONENT]: 'OPP',
  [TEAM_TREND_SCOPES.MATCH]: 'MATCH',
  [TEAM_TREND_SCOPES.UNKNOWN]: 'N/D'
});

export const SERIES_VALUE_KINDS = Object.freeze({
  CONSECUTIVE: 'CONSECUTIVE',
  FREQUENCY: 'FREQUENCY',
  UNKNOWN: 'UNKNOWN'
});

function cleanDisplayLabel(rawLabel) {
  return rawLabel
    .replace(/\s*\(Team\)$/i, '')
    .replace(/^Opponent\s+/i, '')
    .trim();
}

function decomposeLabelStructure(displayLabel) {
  const match = displayLabel.match(/^(Over|Under)\s+(\d+(?:\.\d+)?)\s+(.+)$/);
  if (match) {
    return {
      direction: match[1].toUpperCase(),
      threshold: match[2],
      metric: match[3].trim().toUpperCase().replace(/\s+/g, '_')
    };
  }
  return {
    direction: 'EVENT',
    threshold: null,
    metric: displayLabel.trim().toUpperCase().replace(/\s+/g, '_')
  };
}

/**
 * Valide strictement le format et les bornes arithmétiques d'une valeur de série
 * (entiers sûrs, dénominateur > 0, numérateur <= dénominateur) sans normalisation.
 */
export function classifySeriesValueKind(valueStr) {
  if (typeof valueStr !== 'string') {
    return SERIES_VALUE_KINDS.UNKNOWN;
  }
  const trimmed = valueStr.trim();
  if (!trimmed) {
    return SERIES_VALUE_KINDS.UNKNOWN;
  }

  if (/^\d+$/.test(trimmed)) {
    const num = Number(trimmed);
    return Number.isSafeInteger(num) && num > 0
      ? SERIES_VALUE_KINDS.CONSECUTIVE
      : SERIES_VALUE_KINDS.UNKNOWN;
  }

  const parts = trimmed.split('/');
  if (parts.length === 2 && /^\d+$/.test(parts[0]) && /^\d+$/.test(parts[1])) {
    const num = Number(parts[0]);
    const den = Number(parts[1]);
    return Number.isSafeInteger(num) &&
      Number.isSafeInteger(den) &&
      den > 0 &&
      num >= 0 &&
      num <= den
      ? SERIES_VALUE_KINDS.FREQUENCY
      : SERIES_VALUE_KINDS.UNKNOWN;
  }

  return SERIES_VALUE_KINDS.UNKNOWN;
}

function buildCatalogEntries() {
  const specs = [
    // 1. Résultats & Buts (21 : 16 TEAM + 5 MATCH)
    [TEAM_TREND_FAMILIES.RESULTS_GOALS, TEAM_TREND_SCOPES.TEAM, [
      'Wins',
      'No wins',
      'Losses',
      'No losses',
      'Scoring',
      'Failed to Score',
      'Clean Sheet',
      'No Clean Sheet',
      'Over 0.5 Team Goals',
      'Under 0.5 Team Goals',
      'Over 1.5 Team Goals',
      'Under 1.5 Team Goals',
      'First to score',
      'First to concede',
      'First half winner',
      'First half loser'
    ]],
    [TEAM_TREND_FAMILIES.RESULTS_GOALS, TEAM_TREND_SCOPES.MATCH, [
      'Draws',
      'Over 2.5 Goals',
      'Under 2.5 Goals',
      'BTTS Yes',
      'BTTS No'
    ]],

    // 2. Tirs (10 : 4 TEAM + 2 OPPONENT + 4 MATCH)
    [TEAM_TREND_FAMILIES.SHOTS, TEAM_TREND_SCOPES.TEAM, [
      'Over 10.5 Shots (Team)',
      'Under 10.5 Shots (Team)',
      'Over 3.5 SOT (Team)',
      'Under 3.5 SOT (Team)'
    ]],
    [TEAM_TREND_FAMILIES.SHOTS, TEAM_TREND_SCOPES.OPPONENT, [
      'Opponent Over 3.5 SOT',
      'Opponent Under 3.5 SOT'
    ]],
    [TEAM_TREND_FAMILIES.SHOTS, TEAM_TREND_SCOPES.MATCH, [
      'Over 22.5 Shots',
      'Under 22.5 Shots',
      'Over 8.5 SOT',
      'Under 8.5 SOT'
    ]],

    // 3. Corners (8 : 2 TEAM + 2 OPPONENT + 4 MATCH)
    [TEAM_TREND_FAMILIES.CORNERS, TEAM_TREND_SCOPES.TEAM, [
      'Over 4.5 Corners (Team)',
      'Under 4.5 Corners (Team)'
    ]],
    [TEAM_TREND_FAMILIES.CORNERS, TEAM_TREND_SCOPES.OPPONENT, [
      'Opponent Over 4.5 Corners',
      'Opponent Under 4.5 Corners'
    ]],
    [TEAM_TREND_FAMILIES.CORNERS, TEAM_TREND_SCOPES.MATCH, [
      'Over 9.5 Corners',
      'Under 9.5 Corners',
      'Over 10.5 Corners',
      'Under 10.5 Corners'
    ]],

    // 4. Discipline (12 : 4 TEAM + 4 OPPONENT + 4 MATCH)
    [TEAM_TREND_FAMILIES.DISCIPLINE, TEAM_TREND_SCOPES.TEAM, [
      'Over 11.5 Fouls (Team)',
      'Under 11.5 Fouls (Team)',
      'Over 1.5 Yellow Cards (Team)',
      'Under 1.5 Yellow Cards (Team)'
    ]],
    [TEAM_TREND_FAMILIES.DISCIPLINE, TEAM_TREND_SCOPES.OPPONENT, [
      'Opponent Over 11.5 Fouls',
      'Opponent Under 11.5 Fouls',
      'Opponent Over 1.5 Yellow Cards',
      'Opponent Under 1.5 Yellow Cards'
    ]],
    [TEAM_TREND_FAMILIES.DISCIPLINE, TEAM_TREND_SCOPES.MATCH, [
      'Over 22.5 Fouls',
      'Under 22.5 Fouls',
      'Over 4.5 Yellow Cards',
      'Under 4.5 Yellow Cards'
    ]],

    // 5. Touches & Hors-jeu (12 : 4 TEAM + 4 OPPONENT + 4 MATCH)
    [TEAM_TREND_FAMILIES.THROWS_OFFSIDES, TEAM_TREND_SCOPES.TEAM, [
      'Over 18.5 Throws (Team)',
      'Under 18.5 Throws (Team)',
      'Over 1.5 Offsides (Team)',
      'Under 1.5 Offsides (Team)'
    ]],
    [TEAM_TREND_FAMILIES.THROWS_OFFSIDES, TEAM_TREND_SCOPES.OPPONENT, [
      'Opponent Over 18.5 Throws',
      'Opponent Under 18.5 Throws',
      'Opponent Over 1.5 Offsides',
      'Opponent Under 1.5 Offsides'
    ]],
    [TEAM_TREND_FAMILIES.THROWS_OFFSIDES, TEAM_TREND_SCOPES.MATCH, [
      'Over 38.5 Throws',
      'Under 38.5 Throws',
      'Over 3.5 Offsides',
      'Under 3.5 Offsides'
    ]],

    // 6. Gardiens (6 : 2 TEAM + 2 OPPONENT + 2 MATCH)
    [TEAM_TREND_FAMILIES.GOALKEEPERS, TEAM_TREND_SCOPES.TEAM, [
      'Over 2.5 Keeper Saves (Team)',
      'Under 2.5 Keeper Saves (Team)'
    ]],
    [TEAM_TREND_FAMILIES.GOALKEEPERS, TEAM_TREND_SCOPES.OPPONENT, [
      'Opponent Over 2.5 Keeper Saves',
      'Opponent Under 2.5 Keeper Saves'
    ]],
    [TEAM_TREND_FAMILIES.GOALKEEPERS, TEAM_TREND_SCOPES.MATCH, [
      'Over 5.5 Keeper Saves',
      'Under 5.5 Keeper Saves'
    ]]
  ];

  const catalogObj = {};
  const structuralKeys = new Set();
  for (const [family, scope, labels] of specs) {
    for (const rawLabel of labels) {
      if (Object.prototype.hasOwnProperty.call(catalogObj, rawLabel)) {
        throw new Error(`Duplicate label in TEAM_TREND_LABEL_CATALOG: ${rawLabel}`);
      }
      const displayLabel = cleanDisplayLabel(rawLabel);
      const { metric, direction, threshold } = decomposeLabelStructure(displayLabel);
      const structuralKey = `${scope}|${metric}|${direction}|${threshold ?? 'NONE'}`;
      if (structuralKeys.has(structuralKey)) {
        throw new Error(`Duplicate structural identity in TEAM_TREND_LABEL_CATALOG: ${structuralKey}`);
      }
      structuralKeys.add(structuralKey);

      catalogObj[rawLabel] = Object.freeze({
        rawLabel,
        displayLabel,
        family,
        familyLabel: TEAM_TREND_FAMILY_META[family].label,
        scope,
        scopeBadge: TEAM_TREND_SCOPE_BADGES[scope],
        metric,
        direction,
        threshold
      });
    }
  }
  return Object.freeze(catalogObj);
}

/**
 * Catalogue fermé des 69 libellés natifs `team_streaks`.
 */
export const TEAM_TREND_LABEL_CATALOG = buildCatalogEntries();

/**
 * Index secondaire strictement réservé à l'identification visuelle de famille
 * pour des séries H2H déjà attribuées (inclut les variantes Sofascore en minuscules).
 */
const H2H_FAMILY_BY_LOWER_LABEL = (() => {
  const map = new Map();
  for (const entry of Object.values(TEAM_TREND_LABEL_CATALOG)) {
    map.set(entry.rawLabel.toLowerCase(), entry.family);
    map.set(entry.displayLabel.toLowerCase(), entry.family);
  }
  map.set('over 4.5 cards', TEAM_TREND_FAMILIES.DISCIPLINE);
  map.set('under 4.5 cards', TEAM_TREND_FAMILIES.DISCIPLINE);
  return map;
})();

/**
 * Parse une chaîne brute "Label: Value" sans altérer les données source.
 */
export function parseTeamStreak(rawStr) {
  if (typeof rawStr !== 'string') {
    return {
      raw: '',
      rawLabel: '',
      value: '',
      isMalformed: true
    };
  }
  const trimmed = rawStr.trim();
  const colonIdx = trimmed.indexOf(':');
  if (!trimmed || colonIdx === -1) {
    return {
      raw: rawStr,
      rawLabel: trimmed,
      value: '',
      isMalformed: true
    };
  }

  const rawLabel = trimmed.slice(0, colonIdx).trim();
  const value = trimmed.slice(colonIdx + 1).trim();
  return {
    raw: rawStr,
    rawLabel,
    value,
    isMalformed: !rawLabel || !value
  };
}

/**
 * Classifie une série Team Trends selon le catalogue fermé (fail-closed -> OTHER / N/D).
 */
export function classifyTeamStreak(rawStr, nativeIndex = 0) {
  const parsed = parseTeamStreak(rawStr);
  const spec = !parsed.isMalformed && Object.prototype.hasOwnProperty.call(TEAM_TREND_LABEL_CATALOG, parsed.rawLabel)
    ? TEAM_TREND_LABEL_CATALOG[parsed.rawLabel]
    : null;
  const seriesKind = parsed.isMalformed
    ? SERIES_VALUE_KINDS.UNKNOWN
    : classifySeriesValueKind(parsed.value);

  if (spec) {
    const matchKey = seriesKind !== SERIES_VALUE_KINDS.UNKNOWN
      ? `${spec.scope}|${spec.metric}|${spec.direction}|${spec.threshold ?? 'NONE'}|${seriesKind}`
      : null;

    return {
      raw: parsed.raw,
      rawLabel: parsed.rawLabel,
      displayLabel: spec.displayLabel,
      value: parsed.value,
      family: spec.family,
      familyLabel: spec.familyLabel,
      scope: spec.scope,
      scopeBadge: spec.scopeBadge,
      metric: spec.metric,
      direction: spec.direction,
      threshold: spec.threshold,
      seriesKind,
      matchKey,
      isKnown: true,
      nativeIndex
    };
  }

  return {
    raw: parsed.raw,
    rawLabel: parsed.rawLabel,
    displayLabel: parsed.rawLabel || parsed.raw || '',
    value: parsed.value,
    family: TEAM_TREND_FAMILIES.OTHER,
    familyLabel: TEAM_TREND_FAMILY_META[TEAM_TREND_FAMILIES.OTHER].label,
    scope: TEAM_TREND_SCOPES.UNKNOWN,
    scopeBadge: TEAM_TREND_SCOPE_BADGES[TEAM_TREND_SCOPES.UNKNOWN],
    metric: null,
    direction: null,
    threshold: null,
    seriesKind,
    matchKey: null,
    isKnown: false,
    nativeIndex
  };
}

function groupItemsByFamilyOrder(items, getFamilyKey) {
  const buckets = new Map();
  for (const familyKey of TEAM_TREND_FAMILY_ORDER) {
    buckets.set(familyKey, []);
  }
  for (const item of items) {
    const familyKey = getFamilyKey(item);
    const targetBucket = buckets.get(familyKey) || buckets.get(TEAM_TREND_FAMILIES.OTHER);
    targetBucket.push(item);
  }

  const families = [];
  for (const familyKey of TEAM_TREND_FAMILY_ORDER) {
    const bucket = buckets.get(familyKey);
    if (bucket && bucket.length > 0) {
      families.push({
        key: familyKey,
        label: TEAM_TREND_FAMILY_META[familyKey].label,
        items: bucket
      });
    }
  }
  return families;
}

/**
 * Découpe d'abord les séries dans leur ordre natif selon `initialCount` (si non déployé),
 * puis les regroupe visuellement par famille de marché sans aucune priorité analytique
 * entre familles ni perte de données. Masque automatiquement les familles vides.
 */
export function sliceAndGroupTeamStreaks(
  streaks,
  { expanded = false, initialCount = INITIAL_TEAM_TRENDS_VISIBLE_COUNT } = {}
) {
  const list = Array.isArray(streaks) ? streaks : [];
  const limit = Number.isInteger(initialCount) && initialCount >= 0
    ? initialCount
    : INITIAL_TEAM_TRENDS_VISIBLE_COUNT;

  const visibleRaw = expanded ? list : list.slice(0, limit);
  const classifiedVisible = visibleRaw.map((raw, idx) => classifyTeamStreak(raw, idx));
  const families = groupItemsByFamilyOrder(classifiedVisible, item => item.family);

  return {
    totalCount: list.length,
    visibleCount: classifiedVisible.length,
    hiddenCount: Math.max(0, list.length - classifiedVisible.length),
    items: classifiedVisible,
    families
  };
}

/**
 * Partitionne les listes complètes Home/Away avant toute troncature en :
 * - séries communes (univoques, même périmètre, métrique, direction, seuil et nature),
 * - séries spécifiques restantes côté Home et Away dans leur ordre natif exact.
 * Tout libellé inconnu, valeur invalide ou doublon intra-équipe reste spécifique (fail-closed).
 */
export function partitionCommonTeamStreaks(homeStreaks, awayStreaks) {
  const rawHomeList = Array.isArray(homeStreaks) ? homeStreaks : [];
  const rawAwayList = Array.isArray(awayStreaks) ? awayStreaks : [];

  const homeClassified = rawHomeList.map((raw, idx) => classifyTeamStreak(raw, idx));
  const awayClassified = rawAwayList.map((raw, idx) => classifyTeamStreak(raw, idx));

  const homeKeyCounts = new Map();
  const awayKeyCounts = new Map();
  const awayByUniqueKey = new Map();

  for (const item of homeClassified) {
    if (item.matchKey) {
      homeKeyCounts.set(item.matchKey, (homeKeyCounts.get(item.matchKey) || 0) + 1);
    }
  }
  for (const item of awayClassified) {
    if (item.matchKey) {
      awayKeyCounts.set(item.matchKey, (awayKeyCounts.get(item.matchKey) || 0) + 1);
      awayByUniqueKey.set(item.matchKey, item);
    }
  }

  const matchedKeys = new Set();
  for (const [key, hCount] of homeKeyCounts.entries()) {
    if (hCount === 1 && awayKeyCounts.get(key) === 1) {
      matchedKeys.add(key);
    }
  }

  const common = [];
  const specificHome = [];
  for (const item of homeClassified) {
    if (item.matchKey && matchedKeys.has(item.matchKey)) {
      const awayItem = awayByUniqueKey.get(item.matchKey);
      common.push({
        matchKey: item.matchKey,
        family: item.family,
        familyLabel: item.familyLabel,
        scope: item.scope,
        scopeBadge: item.scopeBadge,
        displayLabel: item.displayLabel,
        metric: item.metric,
        direction: item.direction,
        threshold: item.threshold,
        seriesKind: item.seriesKind,
        homeItem: item,
        awayItem
      });
    } else {
      specificHome.push(item.raw);
    }
  }

  const specificAway = [];
  for (const item of awayClassified) {
    if (!(item.matchKey && matchedKeys.has(item.matchKey))) {
      specificAway.push(item.raw);
    }
  }

  const commonFamilies = groupItemsByFamilyOrder(common, entry => entry.family);

  return {
    common,
    commonFamilies,
    specificHome,
    specificAway,
    counts: {
      totalHome: rawHomeList.length,
      totalAway: rawAwayList.length,
      commonPairs: common.length,
      specificHome: specificHome.length,
      specificAway: specificAway.length
    }
  };
}

/**
 * Détermine la famille visuelle d'un item H2H déjà classifié par `groupH2hStreaks()`,
 * sans jamais modifier son attribution de groupe ni ses champs d'origine.
 */
export function classifyH2hMarketFamily(h2hItem) {
  if (!h2hItem || typeof h2hItem !== 'object') {
    return TEAM_TREND_FAMILIES.OTHER;
  }
  if (typeof h2hItem.rawLabel === 'string' && Object.prototype.hasOwnProperty.call(TEAM_TREND_LABEL_CATALOG, h2hItem.rawLabel)) {
    return TEAM_TREND_LABEL_CATALOG[h2hItem.rawLabel].family;
  }
  const candidates = [h2hItem.displayLabel, h2hItem.rawLabel];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      const found = H2H_FAMILY_BY_LOWER_LABEL.get(candidate.trim().toLowerCase());
      if (found) return found;
    }
  }
  return TEAM_TREND_FAMILIES.OTHER;
}

/**
 * Regroupe légèrement des items H2H d'un même périmètre par famille de marché,
 * en préservant intégralement chaque objet `item` et son ordre relatif au sein de sa famille.
 */
export function groupH2hItemsByFamily(items) {
  const list = Array.isArray(items) ? items : [];
  return groupItemsByFamilyOrder(list, item => classifyH2hMarketFamily(item));
}

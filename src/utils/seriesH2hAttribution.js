import { matchTeamNames } from './titaniumLoader.js';

/**
 * Groupes canoniques d'attribution des séries H2H (WEB-010).
 */
export const H2H_GROUPS = Object.freeze({
  HOME: 'HOME',
  AWAY: 'AWAY',
  MATCH: 'MATCH',
  INDETERMINATE: 'INDETERMINATE'
});

/**
 * Catalogue fermé des 28 libellés natifs centrés sur l'équipe domicile (TEAM -> HOME).
 * Source autoritaire : feature_engineering/modules/etl/teams_series.py::process_team_streaks().
 */
export const NATIVE_H2H_HOME_LABELS = Object.freeze(new Set([
  // 12 libellés sans suffixe (Team)
  'Losses',
  'No losses',
  'Wins',
  'No wins',
  'Failed to Score',
  'Scoring',
  'No Clean Sheet',
  'Clean Sheet',
  'Over 1.5 Team Goals',
  'Under 1.5 Team Goals',
  'Over 0.5 Team Goals',
  'Under 0.5 Team Goals',
  // 16 libellés avec suffixe (Team)
  'Over 4.5 Corners (Team)',
  'Under 4.5 Corners (Team)',
  'Over 3.5 SOT (Team)',
  'Under 3.5 SOT (Team)',
  'Over 10.5 Shots (Team)',
  'Under 10.5 Shots (Team)',
  'Over 11.5 Fouls (Team)',
  'Under 11.5 Fouls (Team)',
  'Over 18.5 Throws (Team)',
  'Under 18.5 Throws (Team)',
  'Over 1.5 Offsides (Team)',
  'Under 1.5 Offsides (Team)',
  'Over 2.5 Keeper Saves (Team)',
  'Under 2.5 Keeper Saves (Team)',
  'Over 1.5 Yellow Cards (Team)',
  'Under 1.5 Yellow Cards (Team)'
]));

/**
 * Catalogue fermé des 14 libellés natifs adversaire (OPPONENT -> AWAY en H2H).
 * Source autoritaire : feature_engineering/modules/etl/teams_series.py::process_team_streaks().
 */
export const NATIVE_H2H_AWAY_LABELS = Object.freeze(new Set([
  'Opponent Over 11.5 Fouls',
  'Opponent Under 11.5 Fouls',
  'Opponent Over 18.5 Throws',
  'Opponent Under 18.5 Throws',
  'Opponent Over 1.5 Offsides',
  'Opponent Under 1.5 Offsides',
  'Opponent Over 2.5 Keeper Saves',
  'Opponent Under 2.5 Keeper Saves',
  'Opponent Over 1.5 Yellow Cards',
  'Opponent Under 1.5 Yellow Cards',
  'Opponent Over 4.5 Corners',
  'Opponent Under 4.5 Corners',
  'Opponent Over 3.5 SOT',
  'Opponent Under 3.5 SOT'
]));

/**
 * Catalogue fermé des 23 libellés natifs de total match ou issus symétriques (MATCH).
 * Source autoritaire : feature_engineering/modules/etl/teams_series.py::process_team_streaks().
 */
export const NATIVE_H2H_MATCH_LABELS = Object.freeze(new Set([
  'Draws',
  'Over 2.5 Goals',
  'Under 2.5 Goals',
  'BTTS Yes',
  'BTTS No',
  'Over 9.5 Corners',
  'Under 9.5 Corners',
  'Over 10.5 Corners',
  'Under 10.5 Corners',
  'Over 8.5 SOT',
  'Under 8.5 SOT',
  'Over 22.5 Shots',
  'Under 22.5 Shots',
  'Over 22.5 Fouls',
  'Under 22.5 Fouls',
  'Over 38.5 Throws',
  'Under 38.5 Throws',
  'Over 3.5 Offsides',
  'Under 3.5 Offsides',
  'Over 5.5 Keeper Saves',
  'Under 5.5 Keeper Saves',
  'Over 4.5 Yellow Cards',
  'Under 4.5 Yellow Cards'
]));

/**
 * Libellés MATCH reconnus pour les exports Sofascore historiques (casse tolérante).
 */
export const SOFASCORE_H2H_MATCH_LABELS_LOWER = Object.freeze(new Set([
  ...Array.from(NATIVE_H2H_MATCH_LABELS, label => label.toLowerCase()),
  'over 4.5 cards',
  'under 4.5 cards'
]));

/**
 * Extrait une paire ordonnée { home, away } depuis une chaîne "Home vs Away".
 */
function parseFixturePair(fixtureStr) {
  if (typeof fixtureStr !== 'string') return null;
  const parts = fixtureStr.split(/\s+vs\s+/i);
  if (parts.length !== 2) return null;
  const home = parts[0].trim();
  const away = parts[1].trim();
  if (!home || !away) return null;
  return { home, away };
}

/**
 * Valide la provenance et l'identité ordonnée de la rencontre avant toute attribution H2H.
 *
 * L'attribution implicite native (TEAM -> HOME, OPPONENT -> AWAY) n'est autorisée
 * que si metadata.source prouve une génération native et que metadata.fixture
 * (ainsi que match.Matchup s'il est fourni) confirme sans ambiguïté ni inversion
 * l'identité ordonnée des deux équipes distinctes.
 *
 * @param {object|null} stats - Payload serie_stats_*.json
 * @param {object|null} match - Objet match de la matrice active (optionnel)
 * @returns {object} Contexte de provenance et d'identité validé
 */
export function validateH2hContext(stats, match = null) {
  const source = typeof stats?.metadata?.source === 'string'
    ? stats.metadata.source.trim()
    : '';

  const isSofascoreSource = /sofascore/i.test(source);
  const isNativeSource = !isSofascoreSource && /football_master\.db\s*\(\s*100%\s*native\s*\)/i.test(source);

  const hasMetaFixtureRaw = typeof stats?.metadata?.fixture === 'string' && stats.metadata.fixture.trim() !== '';
  const metaPair = parseFixturePair(stats?.metadata?.fixture);

  const hasMatchupRaw = typeof match?.Matchup === 'string' && match.Matchup.trim() !== '';
  const matchPair = parseFixturePair(match?.Matchup);

  const metaMalformed = hasMetaFixtureRaw && !metaPair;
  const matchMalformed = hasMatchupRaw && !matchPair;

  let hasConsistentPair = !metaMalformed && !matchMalformed;
  let homeTeamName = '';
  let awayTeamName = '';

  if (hasConsistentPair && metaPair && matchPair) {
    const homeMatches = matchTeamNames(metaPair.home, matchPair.home);
    const awayMatches = matchTeamNames(metaPair.away, matchPair.away);
    if (!homeMatches || !awayMatches) {
      hasConsistentPair = false;
    } else {
      homeTeamName = matchPair.home;
      awayTeamName = matchPair.away;
    }
  } else if (hasConsistentPair && metaPair) {
    homeTeamName = metaPair.home;
    awayTeamName = metaPair.away;
  } else if (hasConsistentPair && matchPair) {
    homeTeamName = matchPair.home;
    awayTeamName = matchPair.away;
  } else {
    hasConsistentPair = false;
  }

  const hasDistinctTeams = Boolean(
    hasConsistentPair &&
    homeTeamName &&
    awayTeamName &&
    !matchTeamNames(homeTeamName, awayTeamName)
  );

  const hasValidatedNativeOrderedIdentity = Boolean(
    isNativeSource &&
    metaPair &&
    hasDistinctTeams
  );

  const hasValidatedSofascoreIdentity = Boolean(
    isSofascoreSource &&
    hasDistinctTeams
  );

  return {
    source,
    isNativeSource,
    isSofascoreSource,
    hasDistinctTeams,
    hasValidatedNativeOrderedIdentity,
    hasValidatedSofascoreIdentity,
    homeTeamName,
    awayTeamName
  };
}

/**
 * Analyse une chaîne brute de série H2H sans perdre ses marqueurs d'orientation.
 *
 * @param {string} streakStr - Chaîne brute de `streaks.h2h_streaks`
 * @returns {object} Composantes parsées et marqueurs structurels
 */
export function parseH2hStreak(streakStr) {
  if (typeof streakStr !== 'string') {
    return {
      raw: String(streakStr ?? ''),
      rawLabel: '',
      value: '',
      leadingParenMatch: null,
      hasTeamSuffix: false,
      hasOpponentPrefix: false,
      parenCount: 0,
      isMalformed: true
    };
  }

  const raw = streakStr;
  const trimmed = raw.trim();
  const colonIdx = trimmed.indexOf(':');
  if (colonIdx === -1) {
    return {
      raw,
      rawLabel: trimmed,
      value: '',
      leadingParenMatch: null,
      hasTeamSuffix: false,
      hasOpponentPrefix: false,
      parenCount: 0,
      isMalformed: true
    };
  }

  const rawLabel = trimmed.slice(0, colonIdx).trim();
  const value = trimmed.slice(colonIdx + 1).trim();
  const parenCount = (rawLabel.match(/\([^)]*\)/g) || []).length;
  const leadingParenMatch = rawLabel.match(/^\(([^)]+)\)\s+(.+)$/);
  const hasTeamSuffix = /\(Team\)$/i.test(rawLabel);
  const hasOpponentPrefix = /^Opponent\s+/i.test(rawLabel);

  return {
    raw,
    rawLabel,
    value,
    leadingParenMatch,
    hasTeamSuffix,
    hasOpponentPrefix,
    parenCount,
    isMalformed: !rawLabel || !value
  };
}

/**
 * Classifie déterministement une série H2H en HOME, AWAY, MATCH ou INDETERMINATE.
 * Fail-closed : aucune série ambiguë, non reconnue ou à provenance non validée
 * n'est attribuée arbitrairement.
 *
 * @param {string} streakStr - Chaîne brute de `streaks.h2h_streaks`
 * @param {object} context - Contexte issu de `validateH2hContext()`
 * @returns {object} Descripteur classifié préservant valeurs et chaîne brute
 */
export function classifyH2hStreak(streakStr, context) {
  const parsed = parseH2hStreak(streakStr);
  const base = {
    raw: parsed.raw,
    rawLabel: parsed.rawLabel,
    displayLabel: parsed.rawLabel || parsed.raw,
    value: parsed.value,
    matchedTeamPrefix: null
  };

  if (parsed.isMalformed) {
    return {
      ...base,
      group: H2H_GROUPS.INDETERMINATE,
      reason: 'MALFORMED_STREAK'
    };
  }

  const { rawLabel, leadingParenMatch, hasTeamSuffix, hasOpponentPrefix, parenCount } = parsed;

  // Refus strict des marqueurs contradictoires (ex: "Opponent ... (Team)")
  if (hasOpponentPrefix && hasTeamSuffix) {
    return {
      ...base,
      group: H2H_GROUPS.INDETERMINATE,
      reason: 'CONTRADICTORY_MARKERS'
    };
  }

  // 1. Préfixe explicite d'équipe `(<TeamName>) <Label>` (exports Sofascore)
  if (leadingParenMatch) {
    const teamPrefix = leadingParenMatch[1].trim();
    const rest = leadingParenMatch[2].trim();

    if (parenCount > 1 || /^opponent\s+/i.test(rest) || SOFASCORE_H2H_MATCH_LABELS_LOWER.has(rest.toLowerCase())) {
      return {
        ...base,
        group: H2H_GROUPS.INDETERMINATE,
        reason: 'CONTRADICTORY_MARKERS'
      };
    }

    if (/^(team|opponent|match|home|away)$/i.test(teamPrefix)) {
      return {
        ...base,
        group: H2H_GROUPS.INDETERMINATE,
        reason: 'INVALID_TEAM_PREFIX'
      };
    }

    if (!context?.isSofascoreSource && !context?.isNativeSource) {
      return {
        ...base,
        group: H2H_GROUPS.INDETERMINATE,
        reason: 'UNVERIFIED_PROVENANCE'
      };
    }

    if (!context?.hasDistinctTeams) {
      return {
        ...base,
        group: H2H_GROUPS.INDETERMINATE,
        reason: 'INVALID_OR_AMBIGUOUS_FIXTURE_IDENTITY'
      };
    }

    const matchesHome = matchTeamNames(teamPrefix, context.homeTeamName);
    const matchesAway = matchTeamNames(teamPrefix, context.awayTeamName);

    if (matchesHome && !matchesAway) {
      return {
        ...base,
        group: H2H_GROUPS.HOME,
        displayLabel: rest,
        matchedTeamPrefix: teamPrefix,
        reason: 'EXPLICIT_TEAM_PREFIX'
      };
    }

    if (!matchesHome && matchesAway) {
      return {
        ...base,
        group: H2H_GROUPS.AWAY,
        displayLabel: rest,
        matchedTeamPrefix: teamPrefix,
        reason: 'EXPLICIT_TEAM_PREFIX'
      };
    }

    return {
      ...base,
      group: H2H_GROUPS.INDETERMINATE,
      matchedTeamPrefix: teamPrefix,
      reason: 'AMBIGUOUS_OR_UNKNOWN_TEAM_PREFIX'
    };
  }

  // 2. Provenance requise pour toute attribution non préfixée
  if (!context?.isNativeSource && !context?.isSofascoreSource) {
    return {
      ...base,
      group: H2H_GROUPS.INDETERMINATE,
      reason: 'UNVERIFIED_PROVENANCE'
    };
  }

  // 3. Catalogue MATCH (totaux du match et issues symétriques)
  if (context.isNativeSource && NATIVE_H2H_MATCH_LABELS.has(rawLabel)) {
    if (!context.hasValidatedNativeOrderedIdentity) {
      return {
        ...base,
        group: H2H_GROUPS.INDETERMINATE,
        reason: 'INVALID_OR_AMBIGUOUS_FIXTURE_IDENTITY'
      };
    }
    return {
      ...base,
      group: H2H_GROUPS.MATCH,
      displayLabel: rawLabel,
      reason: 'NATIVE_MATCH_CATALOG'
    };
  }

  if (context.isSofascoreSource && SOFASCORE_H2H_MATCH_LABELS_LOWER.has(rawLabel.toLowerCase())) {
    if (!context.hasValidatedSofascoreIdentity) {
      return {
        ...base,
        group: H2H_GROUPS.INDETERMINATE,
        reason: 'INVALID_OR_AMBIGUOUS_FIXTURE_IDENTITY'
      };
    }
    return {
      ...base,
      group: H2H_GROUPS.MATCH,
      displayLabel: rawLabel,
      reason: 'SOFASCORE_MATCH_CATALOG'
    };
  }

  // 4. Attribution implicite native (TEAM -> HOME, OPPONENT -> AWAY)
  // Strictement interdite hors provenance native et identité ordonnée validée.
  if (context.isNativeSource) {
    if (!context.hasValidatedNativeOrderedIdentity) {
      return {
        ...base,
        group: H2H_GROUPS.INDETERMINATE,
        reason: 'INVALID_OR_AMBIGUOUS_FIXTURE_IDENTITY'
      };
    }

    if (NATIVE_H2H_HOME_LABELS.has(rawLabel)) {
      return {
        ...base,
        group: H2H_GROUPS.HOME,
        displayLabel: rawLabel.replace(/\s*\(Team\)$/, '').trim(),
        reason: 'NATIVE_TEAM_IMPLICIT_HOME'
      };
    }

    if (NATIVE_H2H_AWAY_LABELS.has(rawLabel)) {
      return {
        ...base,
        group: H2H_GROUPS.AWAY,
        displayLabel: rawLabel.replace(/^Opponent\s+/, '').trim(),
        reason: 'NATIVE_OPPONENT_IMPLICIT_AWAY'
      };
    }
  }

  // 5. Fallback fail-closed : toute série non reconnue ou orientée sans préfixe en non-natif
  return {
    ...base,
    group: H2H_GROUPS.INDETERMINATE,
    reason: context.isSofascoreSource
      ? 'SOFASCORE_UNPREFIXED_OR_UNKNOWN_LABEL'
      : 'UNRECOGNIZED_NATIVE_LABEL'
  };
}

/**
 * Regroupe les séries H2H en quatre listes ordonnées (HOME, AWAY, MATCH, INDETERMINATE)
 * sans mutation, sans recalcul et sans génération synthétique par inversion.
 *
 * @param {Array<string>} h2hStreaks - Tableau `stats.streaks.h2h_streaks`
 * @param {object|null} stats - Payload serie_stats_*.json
 * @param {object|null} match - Objet match de la matrice active (optionnel)
 * @returns {{ home: Array, away: Array, match: Array, indeterminate: Array, totalSeriesCount: number, context: object }}
 */
export function groupH2hStreaks(h2hStreaks, stats, match = null) {
  const list = Array.isArray(h2hStreaks) ? h2hStreaks : [];
  const context = validateH2hContext(stats, match);

  const home = [];
  const away = [];
  const matchGroup = [];
  const indeterminate = [];

  for (const streakStr of list) {
    const classified = classifyH2hStreak(streakStr, context);
    if (classified.group === H2H_GROUPS.HOME) {
      home.push(classified);
    } else if (classified.group === H2H_GROUPS.AWAY) {
      away.push(classified);
    } else if (classified.group === H2H_GROUPS.MATCH) {
      matchGroup.push(classified);
    } else {
      indeterminate.push(classified);
    }
  }

  return {
    home,
    away,
    match: matchGroup,
    indeterminate,
    totalSeriesCount: list.length,
    context
  };
}

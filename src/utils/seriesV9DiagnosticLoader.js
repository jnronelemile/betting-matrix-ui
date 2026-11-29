/**
 * TITANIUM Series ↔ V9 Diagnostic Loader & Adapter (TKT-001)
 *
 * Charge, valide, met en cache et apparie les artefacts diagnostiques
 * Series ↔ V9 (`/data/titanium_v2/series_v9_diagnostic/`) strictement à la demande,
 * sans modifier les données sources ni effectuer de calcul probabiliste, de cote ou d'edge.
 *
 * Contrat :
 * - schema_version: "1.0"
 * - classification: "EXPERIMENTAL_DESCRIPTIVE_ONLY"
 * - decision_authority: "NONE"
 * - pit_status: "PIT_UNVERIFIED"
 * - v9_block.Operational_Status: "INTERNAL_RESEARCH_ONLY"
 */

import { areSessionsCompatible, canonicalSessionId } from './titaniumLoader.js';

export const SERIES_V9_DIAGNOSTIC_BASE_URL = '/data/titanium_v2/series_v9_diagnostic';

export const DIAGNOSTIC_FAMILIES = Object.freeze([
  'TEAM_CORNERS',
  'TEAM_SOT',
  'TEAM_SHOTS',
  'TEAM_THROWS'
]);

export const DIAGNOSTIC_FAMILY_META = Object.freeze({
  TEAM_CORNERS: {
    code: 'TEAM_CORNERS',
    shortLabel: 'Corners',
    fullLabel: 'TEAM_CORNERS (Corners d’équipe)',
    seriesFamily: 'CORNERS'
  },
  TEAM_SOT: {
    code: 'TEAM_SOT',
    shortLabel: 'SOT',
    fullLabel: 'TEAM_SOT (Tirs cadrés)',
    seriesFamily: 'SOT'
  },
  TEAM_SHOTS: {
    code: 'TEAM_SHOTS',
    shortLabel: 'Shots',
    fullLabel: 'TEAM_SHOTS (Tirs totaux)',
    seriesFamily: 'SHOTS'
  },
  TEAM_THROWS: {
    code: 'TEAM_THROWS',
    shortLabel: 'Throws',
    fullLabel: 'TEAM_THROWS (Touches)',
    seriesFamily: 'THROWS'
  }
});

// Cache mémoire simple de session (clé : URL canonique)
const diagnosticMemoryCache = {
  indexByBaseUrl: new Map(),
  leagueByUrl: new Map()
};

/**
 * Réinitialise le cache mémoire du chargeur diagnostique (utile en test ou changement de session).
 */
export function clearSeriesV9DiagnosticCache() {
  diagnosticMemoryCache.indexByBaseUrl.clear();
  diagnosticMemoryCache.leagueByUrl.clear();
}

/**
 * Normalise un identifiant de compétition selon la convention de jointure TITANIUM
 * (suppression des espaces, tirets et underscores, mise en majuscules, sans correspondance par sous-chaîne).
 */
export function normalizeDiagnosticCompetitionKey(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[\s_-]+/g, '');
}

/**
 * Vérifie si un chemin relatif de vue de ligue est sûr (pas de traversée de répertoire).
 */
function isSafeRelativeLeaguePath(relPath) {
  if (!relPath || typeof relPath !== 'string') return false;
  const trimmed = relPath.trim();
  if (!trimmed.endsWith('.json')) return false;
  if (trimmed.startsWith('/') || trimmed.includes('..') || trimmed.includes('\\')) return false;
  return /^leagues\/[a-z0-9_]+\.json$/i.test(trimmed);
}

/**
 * Valide le contrat structurel et sémantique de `series_v9_diagnostic/index.json`
 * et sa compatibilité avec la session active.
 */
export function validateDiagnosticIndex(indexPayload, expectedSessionId = '', expectedRunId = '') {
  if (!indexPayload || typeof indexPayload !== 'object' || Array.isArray(indexPayload)) {
    return { valid: false, status: 'INVALID_CONTRACT', reason: 'Index diagnostique absent ou non-objet JSON.' };
  }

  if (indexPayload.schema_version !== '1.0') {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: `schema_version incompatible dans index.json (attendu "1.0", reçu "${indexPayload.schema_version ?? ''}").`
    };
  }

  if (indexPayload.classification !== 'EXPERIMENTAL_DESCRIPTIVE_ONLY') {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: `classification invalide dans index.json (attendu "EXPERIMENTAL_DESCRIPTIVE_ONLY", reçu "${indexPayload.classification ?? ''}").`
    };
  }

  if (indexPayload.decision_authority !== 'NONE') {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: `decision_authority invalide dans index.json (attendu "NONE", reçu "${indexPayload.decision_authority ?? ''}").`
    };
  }

  if (typeof indexPayload.diagnostic_id !== 'string' || !indexPayload.diagnostic_id.trim()) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: 'diagnostic_id manquant ou invalide dans index.json.'
    };
  }

  if (typeof indexPayload.session !== 'string' || !indexPayload.session.trim()) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: 'session manquante ou invalide dans index.json.'
    };
  }

  if (!Array.isArray(indexPayload.leagues)) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: 'Tableau leagues[] manquant dans index.json.'
    };
  }

  if (!Array.isArray(indexPayload.refusals)) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: 'Tableau refusals[] manquant dans index.json.'
    };
  }

  if (!indexPayload.summary || typeof indexPayload.summary !== 'object') {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: 'Objet summary manquant dans index.json.'
    };
  }

  // Contrôle de non-collision des ligues / slugs dans l'index
  const seenSlugs = new Set();
  const seenLeagues = new Set();
  for (const entry of indexPayload.leagues) {
    if (!entry || typeof entry !== 'object') {
      return { valid: false, status: 'INVALID_CONTRACT', reason: 'Entrée de ligue invalide dans index.leagues[].' };
    }
    const slug = typeof entry.slug === 'string' ? entry.slug.trim() : '';
    const leagueKey = normalizeDiagnosticCompetitionKey(entry.league);
    if (!slug || !leagueKey || !isSafeRelativeLeaguePath(entry.path)) {
      return {
        valid: false,
        status: 'INVALID_CONTRACT',
        reason: `Entrée de ligue incomplète ou chemin invalide dans index.leagues[] (${entry.league || slug || 'inconnu'}).`
      };
    }
    if (seenSlugs.has(slug) || seenLeagues.has(leagueKey)) {
      return {
        valid: false,
        status: 'INVALID_CONTRACT',
        reason: `Collision de ligue ou de slug détectée dans index.leagues[] (${entry.league} / ${slug}).`
      };
    }
    seenSlugs.add(slug);
    seenLeagues.add(leagueKey);
  }

  // Contrôle strict de compatibilité de session
  const hasExpectedSession = Boolean((expectedSessionId && String(expectedSessionId).trim()) || (expectedRunId && String(expectedRunId).trim()));
  if (!hasExpectedSession) {
    return {
      valid: false,
      status: 'SESSION_MISMATCH',
      reason: 'Identifiant de session active absent pour vérifier la provenance du diagnostic.'
    };
  }

  if (!areSessionsCompatible(indexPayload.session, expectedSessionId, expectedRunId)) {
    return {
      valid: false,
      status: 'SESSION_MISMATCH',
      reason: `Session du diagnostic (${canonicalSessionId(indexPayload.session)}) incompatible avec la session active (${canonicalSessionId(expectedSessionId || expectedRunId)}).`
    };
  }

  return { valid: true, status: 'OK', reason: null };
}

/**
 * Résout l'entrée de ligue dans `index.leagues[]` sans correspondance approximative ni sous-chaîne.
 */
export function resolveDiagnosticLeagueEntry(indexPayload, leagueName) {
  if (!indexPayload || !Array.isArray(indexPayload.leagues) || !leagueName) {
    return { status: 'UNSUPPORTED_LEAGUE', entry: null, reason: 'Ligue non renseignée ou index absent.' };
  }

  const targetKey = normalizeDiagnosticCompetitionKey(leagueName);
  if (!targetKey) {
    return { status: 'UNSUPPORTED_LEAGUE', entry: null, reason: 'Nom de ligue vide après normalisation.' };
  }

  const matches = indexPayload.leagues.filter(item => {
    const entryLeagueKey = normalizeDiagnosticCompetitionKey(item.league);
    const entrySlugKey = normalizeDiagnosticCompetitionKey(item.slug);
    return entryLeagueKey === targetKey || entrySlugKey === targetKey;
  });

  if (matches.length === 0) {
    return {
      status: 'UNSUPPORTED_LEAGUE',
      entry: null,
      reason: `La compétition "${leagueName}" n'est pas couverte dans l'index diagnostique de cette session.`
    };
  }

  if (matches.length > 1) {
    return {
      status: 'AMBIGUOUS_LEAGUE',
      entry: null,
      reason: `Collision ambiguë de compétition pour "${leagueName}" (${matches.length} entrées).`
    };
  }

  return { status: 'OK', entry: matches[0], reason: null };
}

/**
 * Valide le contrat d'une vue de ligue (`leagues/<slug>.json`) par rapport à `index.json`
 * et vérifie l'unicité et la cohérence interne des identités de matchs.
 */
export function validateDiagnosticLeagueView(leaguePayload, indexPayload, leagueEntry) {
  if (!leaguePayload || typeof leaguePayload !== 'object' || Array.isArray(leaguePayload)) {
    return { valid: false, status: 'INVALID_CONTRACT', reason: 'Vue de ligue absente ou non-objet JSON.' };
  }

  if (leaguePayload.schema_version !== '1.0') {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: `schema_version incompatible dans la vue de ligue (attendu "1.0", reçu "${leaguePayload.schema_version ?? ''}").`
    };
  }

  if (!indexPayload || leaguePayload.diagnostic_id !== indexPayload.diagnostic_id) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: `diagnostic_id de la vue de ligue ("${leaguePayload.diagnostic_id ?? ''}") contradictoire avec index.json ("${indexPayload?.diagnostic_id ?? ''}").`
    };
  }

  const viewLeagueKey = normalizeDiagnosticCompetitionKey(leaguePayload.league);
  const expectedLeagueKey = normalizeDiagnosticCompetitionKey(leagueEntry?.league);
  if (!viewLeagueKey || (expectedLeagueKey && viewLeagueKey !== expectedLeagueKey)) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: `Ligue de la vue ("${leaguePayload.league ?? ''}") contradictoire avec l'entrée d'index ("${leagueEntry?.league ?? ''}").`
    };
  }

  if (!Array.isArray(leaguePayload.matches)) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: 'Tableau matches[] manquant dans la vue de ligue.'
    };
  }

  if (typeof leagueEntry?.match_count === 'number' && leaguePayload.matches.length !== leagueEntry.match_count) {
    return {
      valid: false,
      status: 'INVALID_CONTRACT',
      reason: `Nombre de matchs dans la vue (${leaguePayload.matches.length}) différent de match_count déclaré dans l'index (${leagueEntry.match_count}).`
    };
  }

  const seenMatchIds = new Set();
  const seenQuadruplets = new Set();

  for (let i = 0; i < leaguePayload.matches.length; i++) {
    const m = leaguePayload.matches[i];
    const id = m?.identity;
    if (!id || typeof id !== 'object') {
      return {
        valid: false,
        status: 'INVALID_CONTRACT',
        reason: `Identité manquante pour matches[${i}] dans la vue "${leaguePayload.league}".`
      };
    }

    const { competition, date, home, away, match_id: matchId } = id;
    if (
      typeof competition !== 'string' || !competition.trim() ||
      typeof date !== 'string' || !date.trim() ||
      typeof home !== 'string' || !home.trim() ||
      typeof away !== 'string' || !away.trim() ||
      typeof matchId !== 'string' || !matchId.trim()
    ) {
      return {
        valid: false,
        status: 'INVALID_CONTRACT',
        reason: `Champs d'identité incomplets pour matches[${i}] (${matchId || 'sans ID'}).`
      };
    }

    if (home.trim() === away.trim()) {
      return {
        valid: false,
        status: 'INVALID_CONTRACT',
        reason: `Identité invalide (Home === Away : "${home}") dans matches[${i}].`
      };
    }

    if (normalizeDiagnosticCompetitionKey(competition) !== viewLeagueKey) {
      return {
        valid: false,
        status: 'INVALID_CONTRACT',
        reason: `Compétition interne "${competition}" de matches[${i}] contradictoire avec la ligue "${leaguePayload.league}".`
      };
    }

    // Cohérence interne avec descriptive_metadata.fixture si présent
    if (m.descriptive_metadata?.fixture) {
      const descHome = m.descriptive_metadata.fixture.home;
      const descAway = m.descriptive_metadata.fixture.away;
      if (descHome !== home || descAway !== away) {
        return {
          valid: false,
          status: 'CONTRADICTORY_IDENTITY',
          reason: `Contradiction interne entre identity (${home} vs ${away}) et descriptive_metadata.fixture (${descHome} vs ${descAway}).`
        };
      }
    }

    // Cohérence de session V9 interne avec l'index
    if (m.v9_provenance?.run_id) {
      if (!areSessionsCompatible(m.v9_provenance.run_id, indexPayload.session, indexPayload.session)) {
        return {
          valid: false,
          status: 'SESSION_MISMATCH',
          reason: `v9_provenance.run_id (${m.v9_provenance.run_id}) incompatible avec la session de l'index (${indexPayload.session}).`
        };
      }
    }

    const quadKey = `${normalizeDiagnosticCompetitionKey(competition)}::${date.trim()}::${home.trim()}::${away.trim()}`;
    if (seenMatchIds.has(matchId.trim()) || seenQuadruplets.has(quadKey)) {
      return {
        valid: false,
        status: 'AMBIGUOUS_IDENTITY',
        reason: `Doublon d'identité détecté dans la vue de ligue pour "${matchId}" (${home} vs ${away}).`
      };
    }
    seenMatchIds.add(matchId.trim());
    seenQuadruplets.add(quadKey);
  }

  return { valid: true, status: 'OK', reason: null };
}

/**
 * Extrait les attributs d'identité cibles depuis un objet match de l'UI.
 */
export function extractTargetMatchIdentity(match) {
  if (!match || typeof match !== 'object') {
    return { valid: false, reason: 'Objet match absent.' };
  }

  const rawMatchup = typeof match.Matchup === 'string' ? match.Matchup : '';
  const parts = rawMatchup.includes(' vs ') ? rawMatchup.split(' vs ') : [];
  const homeFromMatchup = (parts[0] || '').trim();
  const awayFromMatchup = (parts[1] || '').trim();

  const home = (homeFromMatchup || match.home || match.shortHome || '').trim();
  const away = (awayFromMatchup || match.away || match.shortAway || '').trim();

  // Si à la fois Matchup et home/away explicites sont fournis, ils ne doivent pas se contredire
  if (homeFromMatchup && match.home && homeFromMatchup !== String(match.home).trim()) {
    return {
      valid: false,
      status: 'CONTRADICTORY_IDENTITY',
      reason: `Contradiction sur l'équipe Home dans le match cible ("${homeFromMatchup}" vs "${match.home}").`
    };
  }
  if (awayFromMatchup && match.away && awayFromMatchup !== String(match.away).trim()) {
    return {
      valid: false,
      status: 'CONTRADICTORY_IDENTITY',
      reason: `Contradiction sur l'équipe Away dans le match cible ("${awayFromMatchup}" vs "${match.away}").`
    };
  }

  const matchId = String(match.Match_ID || match.match_id || '').trim() || null;
  const competition = String(match.League || match.league || match.competition || '').trim() || null;
  const rawDate = String(match.Match_Date || match.date || '').trim();
  const date = rawDate && rawDate !== 'Date Inconnue' ? rawDate : null;

  // Vérification de cohérence entre Match_Date et date si les deux sont présents
  if (
    match.Match_Date &&
    match.date &&
    match.date !== 'Date Inconnue' &&
    String(match.Match_Date).trim() !== String(match.date).trim()
  ) {
    return {
      valid: false,
      status: 'CONTRADICTORY_IDENTITY',
      reason: `Contradiction de date interne sur le match cible (Match_Date="${match.Match_Date}" vs date="${match.date}").`
    };
  }

  if (!competition) {
    return { valid: false, status: 'INVALID_MATCH_IDENTITY', reason: 'Compétition absente sur le match cible.' };
  }

  if ((!home || !away) && !matchId) {
    return {
      valid: false,
      status: 'INVALID_MATCH_IDENTITY',
      reason: 'Identité d’équipes (Home/Away) et Match_ID absents sur le match cible.'
    };
  }

  if (home && away && home === away) {
    return {
      valid: false,
      status: 'INVALID_MATCH_IDENTITY',
      reason: `Identité d'équipe invalide (Home === Away : "${home}").`
    };
  }

  return {
    valid: true,
    matchId,
    competition,
    competitionKey: normalizeDiagnosticCompetitionKey(competition),
    date,
    home: home || null,
    away: away || null
  };
}

/**
 * Recherche une éventuelle entrée de refus dans `index.refusals[]` correspondant au match cible.
 */
function findMatchingRefusal(refusals, target) {
  if (!Array.isArray(refusals) || refusals.length === 0 || !target) return null;
  for (const r of refusals) {
    if (!r || typeof r !== 'object') continue;
    const rMatchId = r.match_id || r.identity?.match_id || null;
    const rHome = r.home || r.identity?.home || null;
    const rAway = r.away || r.identity?.away || null;
    const rComp = r.competition || r.league || r.identity?.competition || null;
    const rDate = r.date || r.identity?.date || null;

    if (target.matchId && rMatchId && target.matchId === rMatchId) {
      return r;
    }
    if (
      target.home &&
      target.away &&
      rHome === target.home &&
      rAway === target.away &&
      (!rComp || normalizeDiagnosticCompetitionKey(rComp) === target.competitionKey) &&
      (!target.date || !rDate || target.date === rDate)
    ) {
      return r;
    }
  }
  return null;
}

/**
 * Contrôle conjointement `match_id`, compétition, date, Home et Away entre le match cible
 * et les enregistrements de la vue de ligue. Refuse toute contradiction ou ambiguïté.
 */
export function resolveMatchInDiagnosticLeague(match, leaguePayload, indexPayload) {
  const target = extractTargetMatchIdentity(match);
  if (!target.valid) {
    return {
      status: target.status || 'INVALID_MATCH_IDENTITY',
      reason: target.reason,
      matchDiagnostic: null,
      refusal: null
    };
  }

  const records = Array.isArray(leaguePayload?.matches) ? leaguePayload.matches : [];
  const exactMatches = [];

  for (const record of records) {
    const id = record.identity || {};
    const recMatchId = String(id.match_id || '').trim();
    const recCompKey = normalizeDiagnosticCompetitionKey(id.competition);
    const recDate = String(id.date || '').trim();
    const recHome = String(id.home || '').trim();
    const recAway = String(id.away || '').trim();

    const sameMatchId = Boolean(target.matchId && recMatchId === target.matchId);
    const sameTeams = Boolean(target.home && target.away && recHome === target.home && recAway === target.away);
    const invertedTeams = Boolean(target.home && target.away && recHome === target.away && recAway === target.home);
    const sameComp = Boolean(recCompKey && recCompKey === target.competitionKey);
    const sameDate = Boolean(target.date && recDate === target.date);

    // 1. Inversion Home / Away (même date/compétition ou même match_id)
    if (invertedTeams && (sameMatchId || (sameComp && (!target.date || sameDate)))) {
      return {
        status: 'CONTRADICTORY_IDENTITY',
        reason: `INVERTED_IDENTITY : Inversion Home/Away détectée entre le match cible (${target.home} vs ${target.away}) et le diagnostic (${recHome} vs ${recAway}).`,
        matchDiagnostic: null,
        refusal: null
      };
    }

    // 2. Même match_id mais contradiction sur compétition, date, Home ou Away
    if (sameMatchId) {
      if (!sameComp) {
        return {
          status: 'CONTRADICTORY_IDENTITY',
          reason: `Contradiction de compétition pour match_id="${target.matchId}" : cible="${target.competition}" vs diagnostic="${id.competition}".`,
          matchDiagnostic: null,
          refusal: null
        };
      }
      if (target.date && !sameDate) {
        return {
          status: 'CONTRADICTORY_IDENTITY',
          reason: `Contradiction de date pour match_id="${target.matchId}" : cible="${target.date}" vs diagnostic="${recDate}".`,
          matchDiagnostic: null,
          refusal: null
        };
      }
      if (target.home && target.away && !sameTeams) {
        return {
          status: 'CONTRADICTORY_IDENTITY',
          reason: `Contradiction d'équipes pour match_id="${target.matchId}" : cible="${target.home} vs ${target.away}" vs diagnostic="${recHome} vs ${recAway}".`,
          matchDiagnostic: null,
          refusal: null
        };
      }
    }

    // 3. Mêmes équipes et compétition, mais contradiction sur match_id ou sur la date
    if (sameComp && sameTeams) {
      if (target.date && !sameDate) {
        return {
          status: 'CONTRADICTORY_IDENTITY',
          reason: `Contradiction de date pour "${target.home} vs ${target.away}" : cible="${target.date}" vs diagnostic="${recDate}".`,
          matchDiagnostic: null,
          refusal: null
        };
      }
      if (target.matchId && recMatchId !== target.matchId) {
        return {
          status: 'CONTRADICTORY_IDENTITY',
          reason: `Contradiction de match_id pour "${target.home} vs ${target.away}" (${recDate}) : cible="${target.matchId}" vs diagnostic="${recMatchId}".`,
          matchDiagnostic: null,
          refusal: null
        };
      }
    }

    // 4. Candidat satisfaisant tous les critères disponibles
    const matchIdOk = !target.matchId || sameMatchId;
    const teamsOk = (!target.home || !target.away) || sameTeams;
    const dateOk = !target.date || sameDate;

    if (sameComp && matchIdOk && teamsOk && dateOk && (sameMatchId || sameTeams)) {
      exactMatches.push(record);
    }
  }

  if (exactMatches.length > 1) {
    return {
      status: 'AMBIGUOUS_IDENTITY',
      reason: `Ambiguïté d'appariement : ${exactMatches.length} enregistrements correspondent au match cible.`,
      matchDiagnostic: null,
      refusal: null
    };
  }

  if (exactMatches.length === 0) {
    const matchedRefusal = findMatchingRefusal(indexPayload?.refusals, target);
    if (matchedRefusal) {
      return {
        status: 'REFUSED_JOIN',
        reason: `Jointure refusée par le pipeline : ${matchedRefusal.reason || 'REFUSED'}`,
        matchDiagnostic: null,
        refusal: matchedRefusal
      };
    }
    return {
      status: 'UNMATCHED_MATCH',
      reason: `Aucun enregistrement diagnostique trouvé pour ${target.home || target.matchId} vs ${target.away || ''} (${target.date || 'date non spécifiée'}).`,
      matchDiagnostic: null,
      refusal: null
    };
  }

  const matchedRecord = exactMatches[0];

  // Contrôle du bloc join et de la session du match cible si présente
  if (match.run_id || match.session_id) {
    const matchSessionCandidate = match.session_id || match.run_id;
    if (!areSessionsCompatible(indexPayload.session, matchSessionCandidate, match.run_id)) {
      return {
        status: 'SESSION_MISMATCH',
        reason: `Session du match cible (${canonicalSessionId(matchSessionCandidate)}) incompatible avec la session diagnostique (${canonicalSessionId(indexPayload.session)}).`,
        matchDiagnostic: null,
        refusal: null
      };
    }
  }

  if (!matchedRecord.join || matchedRecord.join.identity_status !== 'IDENTITY_MATCHED') {
    return {
      status: 'INVALID_CONTRACT',
      reason: `Statut join.identity_status invalide ("${matchedRecord.join?.identity_status ?? ''}").`,
      matchDiagnostic: null,
      refusal: null
    };
  }

  if (matchedRecord.join.pit_status !== 'PIT_UNVERIFIED') {
    return {
      status: 'INVALID_CONTRACT',
      reason: `Statut join.pit_status inattendu ("${matchedRecord.join?.pit_status ?? ''}", attendu "PIT_UNVERIFIED").`,
      matchDiagnostic: null,
      refusal: null
    };
  }

  if (!Array.isArray(matchedRecord.comparisons)) {
    return {
      status: 'INVALID_CONTRACT',
      reason: 'Le champ comparisons[] est absent ou invalide pour ce match.',
      matchDiagnostic: null,
      refusal: null
    };
  }

  return {
    status: 'MATCHED',
    reason: null,
    matchDiagnostic: matchedRecord,
    refusal: null
  };
}

/**
 * Charge un JSON via `fetchFn` en rejetant proprement les réponses HTML ou HTTP en erreur.
 */
async function fetchJsonSafe(url, fetchFn) {
  const res = await fetchFn(url);
  if (!res || !res.ok) {
    const status = res ? res.status : 'NETWORK_ERROR';
    const err = new Error(`HTTP ${status} sur ${url}`);
    err.httpStatus = status;
    throw err;
  }

  const contentType = res.headers?.get ? (res.headers.get('content-type') || '') : '';
  if (contentType && contentType.includes('text/html')) {
    throw new Error(`Réponse HTML inattendue au lieu de JSON sur ${url}`);
  }

  try {
    return await res.json();
  } catch (parseErr) {
    throw new Error(`JSON invalide sur ${url} (${parseErr.message})`);
  }
}

/**
 * Charge et résout le diagnostic Series ↔ V9 pour un match donné.
 *
 * @param {object} match - Objet match provenant de `MatchDashboard`
 * @param {object} options - Options (`sessionId`, `runId`, `fetchFn`, `baseUrl`, `bypassCache`)
 */
export async function loadSeriesV9DiagnosticForMatch(match, options = {}) {
  const fetchFn = options.fetchFn || (typeof fetch !== 'undefined' ? fetch.bind(globalThis) : null);
  const baseUrl = (options.baseUrl || SERIES_V9_DIAGNOSTIC_BASE_URL).replace(/\/+$/, '');
  const bypassCache = Boolean(options.bypassCache);

  if (!match) {
    return {
      available: false,
      matched: false,
      status: 'INVALID_MATCH_IDENTITY',
      reason: 'Aucun match fourni.',
      indexMeta: null,
      leagueMeta: null,
      matchDiagnostic: null,
      refusal: null
    };
  }

  if (!fetchFn) {
    return {
      available: false,
      matched: false,
      status: 'LOAD_ERROR',
      reason: 'Fonction fetch indisponible dans cet environnement.',
      indexMeta: null,
      leagueMeta: null,
      matchDiagnostic: null,
      refusal: null
    };
  }

  const expectedSessionId = options.sessionId || match.session_id || '';
  const expectedRunId = options.runId || match.run_id || '';

  // 1. Chargement (ou lecture cache) de index.json
  const indexUrl = `${baseUrl}/index.json`;
  let indexPayload = !bypassCache ? diagnosticMemoryCache.indexByBaseUrl.get(indexUrl) : null;

  if (!indexPayload) {
    try {
      indexPayload = await fetchJsonSafe(indexUrl, fetchFn);
      if (!bypassCache) {
        diagnosticMemoryCache.indexByBaseUrl.set(indexUrl, indexPayload);
      }
    } catch (err) {
      return {
        available: false,
        matched: false,
        status: 'INDEX_UNAVAILABLE',
        reason: `Index diagnostique indisponible : ${err.message}`,
        indexMeta: null,
        leagueMeta: null,
        matchDiagnostic: null,
        refusal: null
      };
    }
  }

  // 2. Validation de index.json et de la session active
  const indexValidation = validateDiagnosticIndex(indexPayload, expectedSessionId, expectedRunId);
  if (!indexValidation.valid) {
    return {
      available: false,
      matched: false,
      status: indexValidation.status,
      reason: indexValidation.reason,
      indexMeta: null,
      leagueMeta: null,
      matchDiagnostic: null,
      refusal: null
    };
  }

  const indexMeta = {
    schema_version: indexPayload.schema_version,
    diagnostic_id: indexPayload.diagnostic_id,
    session: indexPayload.session,
    classification: indexPayload.classification,
    decision_authority: indexPayload.decision_authority,
    summary: indexPayload.summary,
    refusals: indexPayload.refusals,
    sources: indexPayload.sources || null,
    canonical: indexPayload.canonical || null,
    leagues: indexPayload.leagues
  };

  // 3. Résolution de la ligue
  const targetLeagueName = match.League || match.league || match.competition || '';
  const leagueResolution = resolveDiagnosticLeagueEntry(indexPayload, targetLeagueName);
  if (leagueResolution.status !== 'OK') {
    // Vérifier tout de même si le match figure dans les refus globaux de l'index
    const targetIdentity = extractTargetMatchIdentity(match);
    const refusal = targetIdentity.valid ? findMatchingRefusal(indexPayload.refusals, targetIdentity) : null;
    if (refusal) {
      return {
        available: false,
        matched: false,
        status: 'REFUSED_JOIN',
        reason: `Jointure refusée par le pipeline : ${refusal.reason || 'REFUSED'}`,
        indexMeta,
        leagueMeta: null,
        matchDiagnostic: null,
        refusal
      };
    }

    return {
      available: false,
      matched: false,
      status: leagueResolution.status,
      reason: leagueResolution.reason,
      indexMeta,
      leagueMeta: null,
      matchDiagnostic: null,
      refusal: null
    };
  }

  const leagueEntry = leagueResolution.entry;
  const leagueUrl = `${baseUrl}/${leagueEntry.path.replace(/^\/+/, '')}`;

  // 4. Chargement à la demande de la vue de ligue
  let leaguePayload = !bypassCache ? diagnosticMemoryCache.leagueByUrl.get(leagueUrl) : null;
  if (!leaguePayload) {
    try {
      leaguePayload = await fetchJsonSafe(leagueUrl, fetchFn);
      if (!bypassCache) {
        diagnosticMemoryCache.leagueByUrl.set(leagueUrl, leaguePayload);
      }
    } catch (err) {
      return {
        available: false,
        matched: false,
        status: 'LEAGUE_VIEW_UNAVAILABLE',
        reason: `Vue diagnostique de ligue indisponible (${leagueEntry.path}) : ${err.message}`,
        indexMeta,
        leagueMeta: leagueEntry,
        matchDiagnostic: null,
        refusal: null
      };
    }
  }

  // 5. Validation de la vue de ligue
  const leagueValidation = validateDiagnosticLeagueView(leaguePayload, indexPayload, leagueEntry);
  if (!leagueValidation.valid) {
    return {
      available: false,
      matched: false,
      status: leagueValidation.status,
      reason: leagueValidation.reason,
      indexMeta,
      leagueMeta: leagueEntry,
      matchDiagnostic: null,
      refusal: null
    };
  }

  // 6. Appariement conjoint et contrôle des contradictions
  const matchResolution = resolveMatchInDiagnosticLeague(match, leaguePayload, indexPayload);
  if (matchResolution.status !== 'MATCHED') {
    return {
      available: false,
      matched: false,
      status: matchResolution.status,
      reason: matchResolution.reason,
      indexMeta,
      leagueMeta: leagueEntry,
      matchDiagnostic: null,
      refusal: matchResolution.refusal
    };
  }

  return {
    available: true,
    matched: true,
    status: 'MATCHED',
    reason: null,
    indexMeta,
    leagueMeta: leagueEntry,
    matchDiagnostic: matchResolution.matchDiagnostic,
    refusal: null
  };
}

// ============================================================================
// Formateurs numériques purs (aucun recalcul probabiliste, null !== 0)
// ============================================================================

/**
 * Vérifie qu'une valeur est un nombre fini valide (0 est valide, null/undefined/NaN/booléen ne le sont pas).
 */
export function isValidDiagNumber(val) {
  return typeof val === 'number' && Number.isFinite(val);
}

/**
 * Formate une probabilité V9 [0, 1] en pourcentage d'affichage (ex: 0.487268 -> "48.7%").
 * Ne convertit jamais null en "0.0%".
 */
export function formatDiagProbPercent(prob, decimals = 1) {
  if (!isValidDiagNumber(prob)) return '—';
  return `${(prob * 100).toFixed(decimals)}%`;
}

/**
 * Formate une probabilité V9 [0, 1] sous sa forme décimale brute (ex: 0.487268 -> "0.4873").
 */
export function formatDiagProbRaw(prob, decimals = 4) {
  if (!isValidDiagNumber(prob)) return '—';
  return prob.toFixed(decimals);
}

/**
 * Formate le paramètre lambda Poisson V9 (affichage court à 2 décimales + valeur exacte du JSON).
 */
export function formatDiagLambda(lambda) {
  if (!isValidDiagNumber(lambda)) {
    return { short: '—', exact: '—' };
  }
  return {
    short: lambda.toFixed(2),
    exact: String(lambda)
  };
}

/**
 * Formate une métrique continue descriptive (mean, variance, standard_deviation, dispersion_index).
 * Préserve strictement 0 -> "0.00" et null -> "—".
 */
export function formatDiagMetric(val, decimals = 2) {
  if (!isValidDiagNumber(val)) return '—';
  return val.toFixed(decimals);
}

/**
 * Formate un quantile (q20, q50, q80) ou une demi-ligne (line).
 * Préserve strictement 0 -> "0.0" et null -> "—".
 */
export function formatDiagQuantile(val, decimals = 1) {
  if (!isValidDiagNumber(val)) return '—';
  return val.toFixed(decimals);
}

/**
 * Formate un compteur entier (history_count, valid_count, zero_count, Over_Event_Min_Count).
 * Préserve strictement 0 -> "0" et null -> "—".
 */
export function formatDiagCount(val) {
  if (!isValidDiagNumber(val)) return '—';
  return String(Math.trunc(val));
}

/**
 * Formate le ratio brut de tendance descriptive (successes/window) uniquement si AVAILABLE.
 * Ne calcule aucun pourcentage ni probabilité.
 */
export function formatDiagTrendRatio(trend) {
  if (!trend || trend.status !== 'AVAILABLE') return '—';
  if (!isValidDiagNumber(trend.successes) || !isValidDiagNumber(trend.window)) return '—';
  return `${Math.trunc(trend.successes)}/${Math.trunc(trend.window)}`;
}

/**
 * TITANIUM WEB — Moteur pur de filtrage & compteurs prospectifs PI Light (WEB-018)
 *
 * Responsabilités :
 * 1. Tickets PI Light : réutilisation directe de la politique canonique du Master HUB
 *    (`ticketFilters.js`) enrichie par les dimensions contractuelles PI Light
 *    (Voies A/B/C, Multi-voies, Statuts Builder, Équipes, Bornes Probabilité/Cote, LIVE estimé).
 *    - Préserve la sémantique canonique des combinés (ANY / ALL / AT_LEAST_N sur une même jambe).
 *    - Ne supprime jamais une jambe d'un ticket.
 *    - Préserve l'identité unique des tickets multi-voies.
 *    - Utilise exclusivement les valeurs sources exactes (zéro recalcul client).
 *
 * 2. Vues analytiques PI Light (Ligues, Jugements, Découvertes) :
 *    - Reprend la structure et l'ergonomie de l'explorateur Prediction Intelligence Advanced,
 *      enrichie par les dimensions indépendantes P0 / P1 / P2 / P3 / Voie C / Modèle & Temporalité.
 *    - Ne fusionne jamais soutien Python, jugement IA, admission native, qualification et sélection P3.
 *    - Distingue explicitement valeurs absentes, non évaluées, négatives et non applicables.
 *
 * 3. LIVE estimé :
 *    - Réutilise strictement `isMatchLive` et `ESTIMATED_LIVE_WINDOW_MINUTES` (0–115 min)
 *      de `matchSchedule.js`, avec priorité absolue à `kickoff_utc` et fallbacks canoniques.
 *    - Mécanisme de consultation temporelle uniquement ; aucune altération des décisions scellées.
 */

import {
  INITIAL_TICKET_FILTERS as HUB_INITIAL_TICKET_FILTERS,
  createTicketFilterPredicate,
  synchronizeFilterState,
  resolveFilterTransition,
  classifyMarketLeg,
  getLegDate,
  getLegTimeSlot,
  getLegSubTimeSlot,
  getLeagueGroupId,
  LEAGUE_GROUPS,
  TIME_SLOTS,
  SUB_TIME_SLOTS,
  PRODUCT_FAMILIES,
  STAT_DISCIPLINES,
  STAT_MARKETS,
  MARKET_SUBDISCIPLINES,
  extraCriteriaCount,
  countMatchingLegs,
  ticketMatchesLegCriteria
} from './ticketFilters.js';
import {
  ESTIMATED_LIVE_WINDOW_MINUTES,
  isMatchLive
} from './matchSchedule.js';
import {
  classifyLightMarket,
  getAiVerdictMeta,
  getConfrontationMeta,
  getHubLinkMeta,
  getLightDiscoveryDecisionMeta,
  getLightDiscoveryPolicyLabel,
  getLightDiscoveryReasonLabel,
  getLightLaneMeta,
  getLightProductMeta,
  getNativeAdmissionMeta,
  getPythonTierMeta
} from './piLightPresentation.js';

export {
  ESTIMATED_LIVE_WINDOW_MINUTES,
  isMatchLive,
  classifyMarketLeg,
  synchronizeFilterState,
  resolveFilterTransition,
  ticketMatchesLegCriteria,
  countMatchingLegs,
  LEAGUE_GROUPS,
  TIME_SLOTS,
  SUB_TIME_SLOTS,
  PRODUCT_FAMILIES,
  STAT_DISCIPLINES,
  STAT_MARKETS,
  MARKET_SUBDISCIPLINES
};

// ============================================================================
// 1. CONVENTION LIVE ESTIMÉ (0–115 min après coup d'envoi)
// ============================================================================

/**
 * Vérifie si une jambe de ticket est dans la fenêtre conventionnelle LIVE estimé [0, 115 min].
 * Priorité absolue à `kickoff_utc`, repli sur `Date`/`date` + `Heure`/`hours` via `isMatchLive`.
 */
export function isLightLegLive(leg, nowMs = Date.now()) {
  if (!leg || typeof leg !== 'object') return false;
  return isMatchLive(leg, nowMs);
}

/**
 * Politique LIVE canonique du Master HUB pour un ticket (single ou combiné) :
 * vrai si au moins une jambe du ticket est en fenêtre LIVE estimé.
 */
export function isLightTicketLive(ticket, nowMs = Date.now()) {
  if (!ticket || typeof ticket !== 'object') return false;
  const legs = Array.isArray(ticket.legs) ? ticket.legs : [];
  if (legs.length === 0) return false;
  return legs.some(leg => isLightLegLive(leg, nowMs));
}

/**
 * Vérifie si un événement analytique PI Light (Ligues / Jugements résolus / Découvertes résolues)
 * est dans la fenêtre conventionnelle LIVE estimé [0, 115 min].
 * Ne confond jamais LIVE estimé avec `temporal_status.live_eligible`, admission native ou sélection P3.
 */
export function isLightEventLive(ev, nowMs = Date.now()) {
  if (!ev || typeof ev !== 'object') return false;
  const kickoffUtc = ev.temporal_status?.kickoff_utc || ev.kickoff_utc || null;
  if (kickoffUtc) {
    return isMatchLive({ kickoff_utc: kickoffUtc }, nowMs);
  }
  const date = ev.match_date || ev.Date || ev.date || null;
  const hours = ev.Heure || ev.hours || null;
  if (date && hours) {
    return isMatchLive({ date, hours }, nowMs);
  }
  return false;
}

/**
 * Vérifie si un événement dispose d'une information temporelle exploitable pour LIVE estimé.
 */
export function hasLightEventTemporalInfo(ev) {
  if (!ev || typeof ev !== 'object') return false;
  if (ev.temporal_status?.kickoff_utc || ev.kickoff_utc) return true;
  return Boolean((ev.match_date || ev.Date || ev.date) && (ev.Heure || ev.hours));
}

// ============================================================================
// 2. TICKETS PI LIGHT — ADAPTATEUR MASTER HUB + EXTENSIONS PI LIGHT
// ============================================================================

export const INITIAL_PI_LIGHT_TICKET_FILTERS = Object.freeze({
  ...HUB_INITIAL_TICKET_FILTERS,
  sortBy: 'canonical', // Préserve l'ordre source par défaut ; supporte aussi mean_prob, min_prob, odds, legs, kickoff_asc
  // Extensions spécifiques PI Light
  selectedLanes: [], // ['a', 'b', 'c'] — vide = toutes voies
  multiLaneOnly: false, // Uniquement les tickets appartenant à >= 2 voies
  selectedBuildStatuses: [], // ex. ['PROPOSED', 'REJECTED', ...]
  selectedTeams: [], // Équipes exactes (Match split ' vs ')
  maxProbThreshold: null, // Borne max sur mean_leg_model_probability (0..1 ou null)
  minOddsThreshold: null, // Borne min sur cote de référence (number ou null)
  maxOddsThreshold: null, // Borne max sur cote de référence (number ou null)
  liveEstimatedOnly: false
});

/**
 * Synchronise proprement l'état des filtres Tickets PI Light en réutilisant
 * `synchronizeFilterState` du Master HUB (nettoyage des transitions exclusives
 * leagueGroup/selectedLeagues et neutralisation de legMatchMode).
 */
export function synchronizeLightTicketFilters(prevFilters, nextFilters) {
  const synced = synchronizeFilterState(prevFilters || INITIAL_PI_LIGHT_TICKET_FILTERS, nextFilters || INITIAL_PI_LIGHT_TICKET_FILTERS);
  return {
    ...INITIAL_PI_LIGHT_TICKET_FILTERS,
    ...synced
  };
}

/**
 * Extrait la cote de référence source d'un ticket PI Light sans aucun recalcul.
 */
export function getLightTicketRawOdds(ticket) {
  if (!ticket || typeof ticket !== 'object') return null;
  const prod = ticket.metrics?.reference_odds_floor_product;
  if (typeof prod === 'number' && Number.isFinite(prod)) return prod;
  if (Array.isArray(ticket.legs) && ticket.legs.length === 1) {
    const legOdds = ticket.legs[0]?.Cote_Ref;
    if (typeof legOdds === 'number' && Number.isFinite(legOdds)) return legOdds;
  }
  return null;
}

/**
 * Extrait la probabilité source de référence d'un ticket (moyenne publiée, ou min publiée).
 */
export function getLightTicketRawMeanProb(ticket) {
  if (!ticket || typeof ticket !== 'object') return null;
  const mean = ticket.metrics?.mean_leg_model_probability;
  if (typeof mean === 'number' && Number.isFinite(mean)) return mean;
  if (Array.isArray(ticket.legs) && ticket.legs.length === 1) {
    const p = ticket.legs[0]?.Prob;
    if (typeof p === 'number' && Number.isFinite(p)) return p;
  }
  return null;
}

/**
 * Extrait les équipes d'une jambe de ticket depuis `leg.Match` ("Home vs Away").
 */
export function extractTicketLegTeams(leg) {
  if (!leg?.Match || typeof leg.Match !== 'string') return [];
  return leg.Match.split(/\s+vs\s+/i)
    .map(s => s.trim())
    .filter(Boolean);
}

/**
 * Vérifie les critères d'extension PI Light sur un ticket enrichi (`_lanes`, `_buildStatuses`).
 * Les critères HUB canoniques sont évalués par `createTicketFilterPredicate(filters)`.
 */
export function ticketPassesLightExtensions(ticket, filters = INITIAL_PI_LIGHT_TICKET_FILTERS, options = {}) {
  if (!ticket || typeof ticket !== 'object') return false;
  const nowMs = typeof options.nowMs === 'number' ? options.nowMs : Date.now();
  const memberships = options.memberships || null;
  const buildStatusesByTicketId = options.buildStatusesByTicketId || null;

  const lanes = Array.isArray(ticket._lanes)
    ? ticket._lanes
    : (memberships ? (memberships[ticket.ticket_id] || []) : []);

  // 1. Multi-voies uniquement (>= 2 voies)
  if (filters.multiLaneOnly && lanes.length < 2) return false;

  // 2. Voies A / B / C (OR inclusif entre voies sélectionnées)
  if (Array.isArray(filters.selectedLanes) && filters.selectedLanes.length > 0) {
    if (!filters.selectedLanes.some(code => lanes.includes(code))) return false;
  }

  // 3. Statuts de proposition / résultats Builder
  if (Array.isArray(filters.selectedBuildStatuses) && filters.selectedBuildStatuses.length > 0) {
    const entries = Array.isArray(ticket._buildStatuses)
      ? ticket._buildStatuses
      : (buildStatusesByTicketId?.get(ticket.ticket_id) || []);
    const statuses = entries.map(e => (typeof e === 'string' ? e : e?.status)).filter(Boolean);
    if (!statuses.some(s => filters.selectedBuildStatuses.includes(s))) return false;
  }

  // 4. Équipes (respecte la sémantique legMatchMode du HUB si multi-jambes)
  if (Array.isArray(filters.selectedTeams) && filters.selectedTeams.length > 0) {
    const legs = Array.isArray(ticket.legs) ? ticket.legs : [];
    const targetTeams = new Set(filters.selectedTeams.map(t => t.toLowerCase()));
    const matchingTeamLegs = legs.filter(leg =>
      extractTicketLegTeams(leg).some(team => targetTeams.has(team.toLowerCase()))
    ).length;
    const mode = filters.legMatchMode || 'ANY';
    if (mode === 'ALL') {
      if (legs.length === 0 || matchingTeamLegs !== legs.length) return false;
    } else if (mode === 'AT_LEAST_2') {
      if (matchingTeamLegs < 2) return false;
    } else if (mode === 'AT_LEAST_3') {
      if (matchingTeamLegs < 3) return false;
    } else if (mode === 'CUSTOM' || mode === 'AT_LEAST_N') {
      const n = Math.max(1, Number(filters.minLegsMatching) || 1);
      if (matchingTeamLegs < n) return false;
    } else if (matchingTeamLegs < 1) {
      return false;
    }
  }

  // 5. Borne max probabilité (valeur source exacte, exclut les valeurs absentes si activée)
  if (typeof filters.maxProbThreshold === 'number' && Number.isFinite(filters.maxProbThreshold) && filters.maxProbThreshold < 1) {
    const rawProb = getLightTicketRawMeanProb(ticket);
    if (rawProb === null || rawProb > filters.maxProbThreshold) return false;
  }

  // 6. Bornes cote de référence (valeurs sources exactes, exclut les valeurs absentes si activées)
  if (typeof filters.minOddsThreshold === 'number' && Number.isFinite(filters.minOddsThreshold) && filters.minOddsThreshold > 0) {
    const rawOdds = getLightTicketRawOdds(ticket);
    if (rawOdds === null || rawOdds < filters.minOddsThreshold) return false;
  }
  if (typeof filters.maxOddsThreshold === 'number' && Number.isFinite(filters.maxOddsThreshold) && filters.maxOddsThreshold > 0) {
    const rawOdds = getLightTicketRawOdds(ticket);
    if (rawOdds === null || rawOdds > filters.maxOddsThreshold) return false;
  }

  // 7. LIVE estimé (fenêtre conventionnelle 0–115 min, au moins une jambe en LIVE)
  if (filters.liveEstimatedOnly && !isLightTicketLive(ticket, nowMs)) {
    return false;
  }

  return true;
}

/**
 * Crée le prédicat complet de filtrage des tickets PI Light :
 * combine le prédicat canonique du Master HUB (`createTicketFilterPredicate`)
 * et les extensions PI Light (`ticketPassesLightExtensions`).
 */
export function createLightTicketFilterPredicate(filters = INITIAL_PI_LIGHT_TICKET_FILTERS, options = {}) {
  const hubPredicate = createTicketFilterPredicate(filters);
  return ticket => hubPredicate(ticket) && ticketPassesLightExtensions(ticket, filters, options);
}

/**
 * Filtre et trie les tickets PI Light en préservant leur identité unique et sans muter aucune jambe.
 */
export function filterLightTickets(tickets = [], filters = INITIAL_PI_LIGHT_TICKET_FILTERS, options = {}) {
  if (!Array.isArray(tickets)) return [];
  const predicate = createLightTicketFilterPredicate(filters, options);
  const matched = tickets.filter(predicate);

  const sortBy = filters.sortBy || 'canonical';
  if (sortBy === 'canonical') return matched;

  return [...matched].sort((a, b) => {
    if (sortBy === 'mean_prob') {
      const pA = getLightTicketRawMeanProb(a) ?? -Infinity;
      const pB = getLightTicketRawMeanProb(b) ?? -Infinity;
      if (pB !== pA) return pB - pA;
    } else if (sortBy === 'min_prob') {
      const pA = typeof a.metrics?.min_leg_model_probability === 'number' ? a.metrics.min_leg_model_probability : -Infinity;
      const pB = typeof b.metrics?.min_leg_model_probability === 'number' ? b.metrics.min_leg_model_probability : -Infinity;
      if (pB !== pA) return pB - pA;
    } else if (sortBy === 'odds') {
      const oA = getLightTicketRawOdds(a) ?? -Infinity;
      const oB = getLightTicketRawOdds(b) ?? -Infinity;
      if (oB !== oA) return oB - oA;
    } else if (sortBy === 'legs') {
      const lA = a.metrics?.leg_count ?? a.legs?.length ?? 0;
      const lB = b.metrics?.leg_count ?? b.legs?.length ?? 0;
      if (lB !== lA) return lB - lA;
    } else if (sortBy === 'kickoff_asc') {
      const kA = String(a.metrics?.earliest_kickoff_utc || '9999');
      const kB = String(b.metrics?.earliest_kickoff_utc || '9999');
      if (kA !== kB) return kA.localeCompare(kB);
    }
    return (a.canonical_index ?? 0) - (b.canonical_index ?? 0);
  });
}

/**
 * Calcule les compteurs dynamiques prospectifs (what-if) pour une dimension PI Light
 * (Voies A/B/C, Multi-voies, Statuts Builder, LIVE estimé, ou dimensions HUB).
 */
export function computeLightTicketWhatIfCounts(
  tickets = [],
  currentFilters = INITIAL_PI_LIGHT_TICKET_FILTERS,
  dimensionKey,
  values = [],
  options = {}
) {
  if (!Array.isArray(tickets) || !dimensionKey || !Array.isArray(values)) return {};
  const counts = {};
  const semantic = options.semantic || 'toggle';

  for (const val of values) {
    let testFilters;
    if (dimensionKey === 'selectedLanes' || dimensionKey === 'selectedBuildStatuses' || dimensionKey === 'selectedTeams') {
      const cur = Array.isArray(currentFilters[dimensionKey]) ? currentFilters[dimensionKey] : [];
      let nextArr;
      if (val === 'ALL') {
        nextArr = [];
      } else if (semantic === 'override') {
        nextArr = [val];
      } else {
        nextArr = cur.includes(val) ? cur.filter(x => x !== val) : [...cur, val];
      }
      testFilters = { ...currentFilters, [dimensionKey]: nextArr };
    } else if (dimensionKey === 'multiLaneOnly' || dimensionKey === 'liveEstimatedOnly') {
      testFilters = { ...currentFilters, [dimensionKey]: Boolean(val) };
    } else {
      testFilters = resolveFilterTransition(currentFilters, dimensionKey, val, semantic);
    }
    const pred = createLightTicketFilterPredicate(testFilters, options);
    counts[val] = tickets.filter(pred).length;
  }
  return counts;
}

/**
 * Compte les filtres actifs sur Tickets PI Light (HUB + extensions PI Light).
 */
export function countActiveLightTicketFilters(filters = INITIAL_PI_LIGHT_TICKET_FILTERS) {
  let count = extraCriteriaCount(filters);
  if (filters.structure && filters.structure !== 'ALL') count += 1;
  if (filters.productCode && filters.productCode !== 'ALL') count += 1;
  if (filters.scopeType && filters.scopeType !== 'ALL') count += 1;
  if (filters.leagueGroup && filters.leagueGroup !== 'ALL') count += 1;
  if (Array.isArray(filters.selectedLeagues) && filters.selectedLeagues.length > 0) count += filters.selectedLeagues.length;
  if (Array.isArray(filters.selectedMarketFamilies) && filters.selectedMarketFamilies.length > 0) count += filters.selectedMarketFamilies.length;
  if (Array.isArray(filters.selectedSubMarkets) && filters.selectedSubMarkets.length > 0) count += filters.selectedSubMarkets.length;
  if (filters.selectedDate && filters.selectedDate !== 'ALL') count += 1;
  if (filters.timeSlot && filters.timeSlot !== 'ALL') count += 1;
  if (filters.minProbThreshold > 0) count += 1;
  if (typeof filters.maxProbThreshold === 'number' && filters.maxProbThreshold < 1) count += 1;
  if (typeof filters.minOddsThreshold === 'number' && filters.minOddsThreshold > 0) count += 1;
  if (typeof filters.maxOddsThreshold === 'number' && filters.maxOddsThreshold > 0) count += 1;
  if ((filters.minLegs ?? 1) > 1 || (filters.maxLegs ?? 12) < 12) count += 1;
  if (filters.legMatchMode && filters.legMatchMode !== 'ANY') count += 1;
  if (Array.isArray(filters.selectedLanes) && filters.selectedLanes.length > 0) count += filters.selectedLanes.length;
  if (filters.multiLaneOnly) count += 1;
  if (Array.isArray(filters.selectedBuildStatuses) && filters.selectedBuildStatuses.length > 0) count += filters.selectedBuildStatuses.length;
  if (Array.isArray(filters.selectedTeams) && filters.selectedTeams.length > 0) count += filters.selectedTeams.length;
  if (filters.liveEstimatedOnly) count += 1;
  if (filters.searchQuery && filters.searchQuery.trim()) count += 1;
  return count;
}

/**
 * Construit les pastilles amovibles de critères actifs pour Tickets PI Light.
 */
export function buildLightTicketFilterChips(filters = INITIAL_PI_LIGHT_TICKET_FILTERS, { formatLeague = v => v } = {}) {
  const chips = [];

  if (filters.liveEstimatedOnly) {
    chips.push({ id: 'live', label: 'LIVE estimé (0–115 min)', remove: f => ({ ...f, liveEstimatedOnly: false }) });
  }
  if (filters.multiLaneOnly) {
    chips.push({ id: 'multi-lane', label: 'Multi-voies (≥ 2)', remove: f => ({ ...f, multiLaneOnly: false }) });
  }
  for (const lane of filters.selectedLanes || []) {
    const meta = getLightLaneMeta(lane);
    chips.push({
      id: `lane-${lane}`,
      label: `Voie : ${meta.shortLabel}`,
      remove: f => ({ ...f, selectedLanes: (f.selectedLanes || []).filter(x => x !== lane) })
    });
  }
  for (const status of filters.selectedBuildStatuses || []) {
    chips.push({
      id: `build-${status}`,
      label: `Builder : ${status}`,
      remove: f => ({ ...f, selectedBuildStatuses: (f.selectedBuildStatuses || []).filter(x => x !== status) })
    });
  }
  if (filters.structure && filters.structure !== 'ALL') {
    chips.push({
      id: 'structure',
      label: filters.structure === 'SINGLES' ? 'Singles uniquement' : 'Combinés uniquement',
      remove: f => ({ ...f, structure: 'ALL' })
    });
  }
  if (filters.productCode && filters.productCode !== 'ALL') {
    chips.push({
      id: 'product',
      label: `Produit : ${getLightProductMeta(filters.productCode).label}`,
      remove: f => ({ ...f, productCode: 'ALL' })
    });
  }
  if (filters.leagueGroup && filters.leagueGroup !== 'ALL') {
    const grp = LEAGUE_GROUPS[filters.leagueGroup];
    chips.push({
      id: 'league-group',
      label: `Groupe : ${grp?.label || filters.leagueGroup}`,
      remove: f => synchronizeLightTicketFilters(f, { ...f, leagueGroup: 'ALL' })
    });
  }
  for (const lg of filters.selectedLeagues || []) {
    chips.push({
      id: `league-${lg}`,
      label: `Ligue : ${formatLeague(lg)}`,
      remove: f => synchronizeLightTicketFilters(f, { ...f, selectedLeagues: (f.selectedLeagues || []).filter(x => x !== lg) })
    });
  }
  for (const fam of filters.selectedMarketFamilies || []) {
    chips.push({
      id: `fam-${fam}`,
      label: `Famille : ${fam}`,
      remove: f => synchronizeLightTicketFilters(f, { ...f, selectedMarketFamilies: (f.selectedMarketFamilies || []).filter(x => x !== fam) })
    });
  }
  for (const sub of filters.selectedSubMarkets || []) {
    chips.push({
      id: `sub-${sub}`,
      label: `Marché : ${sub}`,
      remove: f => synchronizeLightTicketFilters(f, { ...f, selectedSubMarkets: (f.selectedSubMarkets || []).filter(x => x !== sub) })
    });
  }
  for (const sm of filters.selectedStatMarkets || []) {
    chips.push({
      id: `stat-${sm}`,
      label: `Stat : ${sm}`,
      remove: f => synchronizeLightTicketFilters(f, { ...f, selectedStatMarkets: (f.selectedStatMarkets || []).filter(x => x !== sm) })
    });
  }
  for (const tm of filters.selectedTeams || []) {
    chips.push({
      id: `team-${tm}`,
      label: `Équipe : ${tm}`,
      remove: f => ({ ...f, selectedTeams: (f.selectedTeams || []).filter(x => x !== tm) })
    });
  }
  if (filters.selectedDate && filters.selectedDate !== 'ALL') {
    chips.push({
      id: 'date',
      label: `Date : ${filters.selectedDate}`,
      remove: f => synchronizeLightTicketFilters(f, { ...f, selectedDate: 'ALL' })
    });
  }
  if (filters.timeSlot && filters.timeSlot !== 'ALL') {
    const slotMeta = TIME_SLOTS[filters.timeSlot] || SUB_TIME_SLOTS[filters.timeSlot];
    chips.push({
      id: 'slot',
      label: `Créneau : ${slotMeta?.label || filters.timeSlot}`,
      remove: f => synchronizeLightTicketFilters(f, { ...f, timeSlot: 'ALL' })
    });
  }
  if (filters.minProbThreshold > 0) {
    chips.push({
      id: 'min-prob',
      label: `Prob. min ≥ ${(filters.minProbThreshold * 100).toFixed(0)} %`,
      remove: f => ({ ...f, minProbThreshold: 0 })
    });
  }
  if (typeof filters.maxProbThreshold === 'number' && filters.maxProbThreshold < 1) {
    chips.push({
      id: 'max-prob',
      label: `Prob. max ≤ ${(filters.maxProbThreshold * 100).toFixed(0)} %`,
      remove: f => ({ ...f, maxProbThreshold: null })
    });
  }
  if (typeof filters.minOddsThreshold === 'number' && filters.minOddsThreshold > 0) {
    chips.push({
      id: 'min-odds',
      label: `Cote ≥ ${filters.minOddsThreshold.toFixed(2)}`,
      remove: f => ({ ...f, minOddsThreshold: null })
    });
  }
  if (typeof filters.maxOddsThreshold === 'number' && filters.maxOddsThreshold > 0) {
    chips.push({
      id: 'max-odds',
      label: `Cote ≤ ${filters.maxOddsThreshold.toFixed(2)}`,
      remove: f => ({ ...f, maxOddsThreshold: null })
    });
  }
  if (filters.legMatchMode && filters.legMatchMode !== 'ANY') {
    const label =
      filters.legMatchMode === 'ALL'
        ? 'Toutes les jambes (ALL)'
        : filters.legMatchMode === 'CUSTOM' || filters.legMatchMode === 'AT_LEAST_N'
          ? `≥ ${filters.minLegsMatching || 1} jambes`
          : filters.legMatchMode.replace('AT_LEAST_', '≥ ') + ' jambes';
    chips.push({
      id: 'leg-mode',
      label: `Mode jambes : ${label}`,
      remove: f => ({ ...f, legMatchMode: 'ANY', minLegsMatching: 1 })
    });
  }
  if (filters.searchQuery && filters.searchQuery.trim()) {
    chips.push({
      id: 'search',
      label: `Recherche : "${filters.searchQuery.trim()}"`,
      remove: f => ({ ...f, searchQuery: '' })
    });
  }

  return chips;
}

// ============================================================================
// 3. EXPLORATEUR ANALYTIQUE PI LIGHT — LIGUES / JUGEMENTS / DÉCOUVERTES
// ============================================================================

export const INITIAL_LIGHT_LEAGUE_FILTERS = Object.freeze({
  // Cible & marché
  match: '',
  families: [], // ['SHOTS', 'SOT', 'CORNERS', 'THROWS', 'CLASSIC']
  scopes: [], // ['MATCH_TOTAL', 'H2H_STATS', 'TEAM_HOME', 'TEAM_AWAY', 'CLASSIC']
  markets: [], // exact ev.identity.market
  team: '',
  directions: [], // ['OVER', 'UNDER', 'MORE', 'HOME', 'AWAY', 'DRAW', 'YES', 'HANDICAP']
  line: '',

  // Probabilité
  probMin: null, // 0..1 ou null
  probMax: null, // 0..1 ou null

  // Python P0
  pyTiers: [], // STRONG_SUPPORT, CONDITIONAL_SUPPORT, MIXED_OR_FRAGILE, CONTRADICTED, INSUFFICIENT_EVIDENCE
  pyModelSupport: 'ALL', // 'ALL' | 'YES' | 'NO' | 'ABSENT'
  pyFragility: 'ALL', // 'ALL' | 'YES' | 'NO' | 'ABSENT'
  pySeriesConflict: 'ALL', // 'ALL' | 'YES' | 'NO' | 'ABSENT'
  pyHasCounterSignals: 'ALL', // 'ALL' | 'YES' | 'NO'
  pyHasLimitations: 'ALL', // 'ALL' | 'YES' | 'NO'

  // IA P1 & Confrontation
  aiCoverages: [], // REVIEWED, ABSTAINED, NOT_REVIEWED
  aiIndependentVerdicts: [], // SUPPORTED, CONDITIONAL, MIXED, CONTRADICTED, ABSTAINED, NONE
  aiEffectiveVerdicts: [], // SUPPORTED, CONDITIONAL, MIXED, CONTRADICTED, ABSTAINED, NONE
  confrontationMode: 'ALL', // 'ALL' | 'ANY' | 'NUANCE' | 'CONTEST' | 'REVISED' | 'NONE'

  // Qualification & Admission (HUB / Native / Règles / P2)
  hubLinkStatuses: [], // ESTABLISHED, UNESTABLISHED, ...
  nativeAdmissions: [], // ADMITTED_NATIVELY, NOT_ADMITTED_NATIVELY, ...
  ruleQualifications: [], // NOT_ESTABLISHED, RISK_REFUSAL_OBSERVED, ...
  operationalAdmissions: [], // NOT_EVALUATED_BY_P2, ...

  // Sélection & Composition P3
  p3Selection: 'ALL', // 'ALL' | 'ADMITTED' | 'NOT_ADMITTED'
  lanes: [], // ['a', 'b', 'c']
  inTicket: 'ALL', // 'ALL' | 'YES' | 'NO'
  liveEligible: 'ALL', // 'ALL' | 'YES' | 'NO' | 'ABSENT'

  // Découvertes C & Alternatives
  discoveryDecisions: [], // SELECTED, REFUSED, NOT_REQUESTED, NONE
  hasLineGroup: 'ALL', // 'ALL' | 'YES' | 'NO'
  hasComparisons: 'ALL', // 'ALL' | 'YES' | 'NO'

  // Modèle & Provenance
  probabilisticStages: [],
  parameterProvenances: [],
  lineOrigins: [],

  // Temporalité & Recherche & Tri
  liveEstimatedOnly: false,
  search: '',
  sortBy: 'prob_desc' // 'prob_desc' | 'prob_asc' | 'kickoff_asc' | 'market_asc'
});

/**
 * Préserve l'ensemble des filtres analytiques lors d'un changement de ligue.
 * Seul le sélecteur de match (strictement lié à l'ancienne ligue) est remis à ''.
 * Les critères absents de la nouvelle ligue restent actifs (résultat 0 explicite).
 */
export function preserveLeagueFiltersOnChange(prevFilters = INITIAL_LIGHT_LEAGUE_FILTERS, nextLeaguePath, prevLeaguePath) {
  if (nextLeaguePath === prevLeaguePath) return prevFilters;
  const base = prevFilters || INITIAL_LIGHT_LEAGUE_FILTERS;
  if (!base.match) return base;
  return { ...base, match: '' };
}

export const INITIAL_LIGHT_JUDGMENT_FILTERS = Object.freeze({
  // Dimensions natives (toujours disponibles dans judgments.json)
  independentVerdicts: [], // SUPPORTED, CONDITIONAL, MIXED, CONTRADICTED, ABSTAINED
  pyTiers: [],
  confrontationMode: 'ALL', // 'ALL' | 'ANY' | 'NUANCE' | 'CONTEST' | 'REVISED' | 'NONE'
  hubLinkStatuses: [],
  enrichment: 'ALL', // 'ALL' | 'LOADED' | 'UNLOADED'

  // Dimensions enrichies (nécessitent la ligue chargée)
  league: '',
  match: '',
  families: [],
  scopes: [],
  directions: [],
  line: '',
  probMin: null,
  probMax: null,
  aiCoverages: [],
  aiEffectiveVerdicts: [],
  nativeAdmissions: [],
  p3Selection: 'ALL',
  liveEstimatedOnly: false,

  search: ''
});

export const INITIAL_LIGHT_DISCOVERY_FILTERS = Object.freeze({
  // Dimensions natives (toujours disponibles dans discoveries.json)
  decisions: [], // SELECTED, REFUSED, ...
  policies: [],
  supportVerdicts: [], // SUPPORTED, CONDITIONAL, ...
  reasons: [],
  enrichment: 'ALL', // 'ALL' | 'LOADED' | 'UNLOADED'

  // Dimensions enrichies (nécessitent la ligue chargée)
  league: '',
  match: '',
  families: [],
  scopes: [],
  directions: [],
  line: '',
  probMin: null,
  probMax: null,
  pyTiers: [],
  liveEstimatedOnly: false,

  search: ''
});

/**
 * Helpers purs pour les filtres booléens ternaires/quaternaires
 * qui distinguent strictement true / false / absent (null/undefined).
 */
function matchesTriBool(value, filterVal) {
  if (!filterVal || filterVal === 'ALL') return true;
  if (filterVal === 'YES') return value === true;
  if (filterVal === 'NO') return value === false;
  if (filterVal === 'ABSENT') return value === null || value === undefined;
  return true;
}

/**
 * Vérifie si un événement (de ligue ou issu du catalogue compact) correspond au filtre de confrontation P0/P1.
 * Utilise strictement `has_confrontation` lorsqu'il est fourni (catalogue compact), sans fabriquer d'objet factice.
 */
export function matchesConfrontationFilter(confrontation, mode, hasConfrontationIndicator = undefined) {
  if (!mode || mode === 'ALL') return true;
  const hasConf =
    hasConfrontationIndicator !== undefined
      ? hasConfrontationIndicator === true
      : Boolean(confrontation);
  if (mode === 'NONE') return !hasConf;
  if (!hasConf) return false;
  if (mode === 'ANY') return true;
  if (!confrontation) return false;
  if (mode === 'NUANCE') return confrontation.position === 'NUANCE';
  if (mode === 'CONTEST') return confrontation.position === 'CONTEST';
  if (mode === 'REVISED') {
    return Boolean(confrontation.revised_verdict || confrontation.verdict_revision || confrontation.revision);
  }
  return true;
}

/**
 * Prédicat analytique complet pour un événement de la vue Ligues.
 * Chaque dimension reste strictement indépendante.
 */
export function leagueEventPassesFilters(
  ev,
  filters = INITIAL_LIGHT_LEAGUE_FILTERS,
  { matchName = '', ticketJoin = null, nowMs = Date.now() } = {}
) {
  if (!ev || typeof ev !== 'object') return false;
  const cls = classifyLightMarket(ev);

  // 1. Cible & Marché
  if (filters.match && ev.identity?.match_id !== filters.match) return false;
  if (filters.families?.length > 0 && !filters.families.includes(cls.family)) return false;
  if (filters.scopes?.length > 0 && !filters.scopes.includes(cls.scope)) return false;
  if (filters.markets?.length > 0 && !filters.markets.includes(ev.identity?.market)) return false;
  if (filters.team) {
    const teamHay = `${ev.identity?.team || ''} ${matchName}`.toLowerCase();
    if (!teamHay.includes(filters.team.toLowerCase())) return false;
  }
  if (filters.directions?.length > 0) {
    const dir = ev.identity?.direction || 'NONE';
    if (!filters.directions.includes(dir)) return false;
  }
  if (filters.line !== '' && filters.line !== null && filters.line !== undefined) {
    if (String(ev.identity?.line ?? '') !== String(filters.line)) return false;
  }

  // 2. Probabilité (valeurs sources exactes ; exclut les absentes si borne active)
  const rawProb = ev.prediction?.probability;
  const hasNumProb = typeof rawProb === 'number' && Number.isFinite(rawProb);
  if (typeof filters.probMin === 'number' && Number.isFinite(filters.probMin) && filters.probMin > 0) {
    if (!hasNumProb || rawProb < filters.probMin) return false;
  }
  if (typeof filters.probMax === 'number' && Number.isFinite(filters.probMax) && filters.probMax < 1) {
    if (!hasNumProb || rawProb > filters.probMax) return false;
  }

  // 3. Python P0
  const py = ev.analyst_python || null;
  if (filters.pyTiers?.length > 0) {
    const tier = py?.qualitative_tier || 'ABSENT';
    if (!filters.pyTiers.includes(tier)) return false;
  }
  if (!matchesTriBool(py?.model_support, filters.pyModelSupport)) return false;
  if (!matchesTriBool(py?.documented_fragility, filters.pyFragility)) return false;
  if (!matchesTriBool(py?.series_directional_conflict, filters.pySeriesConflict)) return false;
  const hasCounterSignals = ev._compactIndicators
    ? ev._compactIndicators.has_counter_signals === true
    : Boolean(py?.counter_signals?.length > 0);
  const hasLimitations = ev._compactIndicators
    ? ev._compactIndicators.has_limitations === true
    : Boolean(py?.limitations?.length > 0);

  if (filters.pyHasCounterSignals === 'YES' && !hasCounterSignals) return false;
  if (filters.pyHasCounterSignals === 'NO' && hasCounterSignals) return false;
  if (filters.pyHasLimitations === 'YES' && !hasLimitations) return false;
  if (filters.pyHasLimitations === 'NO' && hasLimitations) return false;

  // 4. IA P1 & Confrontation
  const ai = ev.analyst_ai || null;
  if (filters.aiCoverages?.length > 0) {
    const cov = ai?.coverage || 'NOT_REVIEWED';
    if (!filters.aiCoverages.includes(cov)) return false;
  }
  if (filters.aiIndependentVerdicts?.length > 0) {
    const indV = ai?.independent?.verdict || 'NONE';
    if (!filters.aiIndependentVerdicts.includes(indV)) return false;
  }
  if (filters.aiEffectiveVerdicts?.length > 0) {
    const effV = ai?.effective_verdict || 'NONE';
    if (!filters.aiEffectiveVerdicts.includes(effV)) return false;
  }
  if (
    !matchesConfrontationFilter(
      ai?.confrontation,
      filters.confrontationMode,
      ev._compactIndicators ? ev._compactIndicators.has_confrontation : undefined
    )
  ) {
    return false;
  }

  // 5. Qualification & Admission (indépendantes)
  if (filters.hubLinkStatuses?.length > 0) {
    const link = ev.native_path?.link_status || 'ABSENT';
    if (!filters.hubLinkStatuses.includes(link)) return false;
  }
  if (filters.nativeAdmissions?.length > 0) {
    const nat = typeof ev.native_admission === 'string' ? ev.native_admission : 'ABSENT';
    if (!filters.nativeAdmissions.includes(nat)) return false;
  }
  if (filters.ruleQualifications?.length > 0) {
    const rq = ev.rule_qualification?.status || 'ABSENT';
    if (!filters.ruleQualifications.includes(rq)) return false;
  }
  if (filters.operationalAdmissions?.length > 0) {
    const op = ev.operational_admission?.status || 'ABSENT';
    if (!filters.operationalAdmissions.includes(op)) return false;
  }

  // 6. Sélection & Composition P3
  if (filters.p3Selection === 'ADMITTED' && ev.admitted !== true) return false;
  if (filters.p3Selection === 'NOT_ADMITTED' && ev.admitted !== false) return false;

  const eventLanes = Array.isArray(ticketJoin?.lanes)
    ? ticketJoin.lanes
    : Array.isArray(ticketJoin?.laneEntries)
      ? [...new Set(ticketJoin.laneEntries.map(e => e?.lane).filter(Boolean))]
      : [];
  if (filters.lanes?.length > 0) {
    if (!filters.lanes.some(l => eventLanes.includes(l))) return false;
  }

  const hasTicket =
    (Array.isArray(ev.selected_ticket_ids) && ev.selected_ticket_ids.length > 0) ||
    (Array.isArray(ticketJoin?.candidateTickets) && ticketJoin.candidateTickets.length > 0) ||
    (Array.isArray(ticketJoin?.ticketIds) && ticketJoin.ticketIds.length > 0);
  if (filters.inTicket === 'YES' && !hasTicket) return false;
  if (filters.inTicket === 'NO' && hasTicket) return false;

  if (!matchesTriBool(ev.temporal_status?.live_eligible, filters.liveEligible)) return false;

  // 7. Découvertes C & Alternatives
  if (filters.discoveryDecisions?.length > 0) {
    const dec = ev.discovery?.decision || 'NONE';
    if (!filters.discoveryDecisions.includes(dec)) return false;
  }
  const hasGroup = Boolean(ev.alternatives?.line_group);
  if (filters.hasLineGroup === 'YES' && !hasGroup) return false;
  if (filters.hasLineGroup === 'NO' && hasGroup) return false;

  const hasComp = Array.isArray(ev.alternatives?.comparisons) && ev.alternatives.comparisons.length > 0;
  if (filters.hasComparisons === 'YES' && !hasComp) return false;
  if (filters.hasComparisons === 'NO' && hasComp) return false;

  // 8. Modèle & Provenance
  if (filters.probabilisticStages?.length > 0) {
    const st = ev.prediction?.probabilistic_stage || 'ABSENT';
    if (!filters.probabilisticStages.includes(st)) return false;
  }
  if (filters.parameterProvenances?.length > 0) {
    const prov = ev.prediction?.parameter_provenance || 'ABSENT';
    if (!filters.parameterProvenances.includes(prov)) return false;
  }
  if (filters.lineOrigins?.length > 0) {
    const orig = ev.prediction?.line_origin || 'ABSENT';
    if (!filters.lineOrigins.includes(orig)) return false;
  }

  // 9. LIVE estimé (consultation temporelle 0–115 min)
  if (filters.liveEstimatedOnly && !isLightEventLive(ev, nowMs)) return false;

  // 10. Recherche analytique
  const q = (filters.search || '').trim().toLowerCase();
  if (q) {
    const hay = [
      ev.identity?.event_id,
      ev.identity?.match_id,
      matchName,
      ev.identity?.market,
      cls.marketLabel,
      cls.familyLabel,
      cls.scopeLabel,
      ev.identity?.team,
      ev.identity?.direction,
      ev.identity?.line,
      ev.analyst_python?.qualitative_tier,
      ev.analyst_ai?.effective_verdict,
      ev.analyst_ai?.independent?.verdict,
      ev.native_admission,
      ev.prediction?.probabilistic_stage,
      ev.candidate_id
    ]
      .filter(v => v !== null && v !== undefined)
      .join(' ')
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}

/**
 * Trie les événements de ligue filtrés selon le critère choisi sans altérer les valeurs sources.
 */
export function sortLightLeagueEvents(events = [], sortBy = 'prob_desc') {
  if (!Array.isArray(events)) return [];
  return [...events].sort((a, b) => {
    if (sortBy === 'prob_asc') {
      const pA = typeof a.prediction?.probability === 'number' ? a.prediction.probability : Infinity;
      const pB = typeof b.prediction?.probability === 'number' ? b.prediction.probability : Infinity;
      if (pA !== pB) return pA - pB;
    } else if (sortBy === 'kickoff_asc') {
      const kA = String(a.temporal_status?.kickoff_utc || '9999');
      const kB = String(b.temporal_status?.kickoff_utc || '9999');
      if (kA !== kB) return kA.localeCompare(kB);
    } else if (sortBy === 'market_asc') {
      const mA = String(a.identity?.market || '');
      const mB = String(b.identity?.market || '');
      if (mA !== mB) return mA.localeCompare(mB);
    } else {
      // prob_desc par défaut
      const pA = typeof a.prediction?.probability === 'number' ? a.prediction.probability : -Infinity;
      const pB = typeof b.prediction?.probability === 'number' ? b.prediction.probability : -Infinity;
      if (pB !== pA) return pB - pA;
    }
    return String(a.identity?.event_id || '').localeCompare(String(b.identity?.event_id || ''));
  });
}

/**
 * Prédicat analytique pour un enregistrement de la vue Jugements.
 * `row` combine les champs natifs de `judgments.json` et l'éventuel `row.event` issu d'une ligue chargée.
 */
export function judgmentRowPassesFilters(
  row,
  filters = INITIAL_LIGHT_JUDGMENT_FILTERS,
  { nowMs = Date.now() } = {}
) {
  if (!row || typeof row !== 'object') return false;
  const ev = row.event || null;

  // Dimensions natives (toujours disponibles)
  if (filters.independentVerdicts?.length > 0) {
    const v = row.independent_verdict || 'NONE';
    if (!filters.independentVerdicts.includes(v)) return false;
  }
  if (filters.pyTiers?.length > 0) {
    const t = row.python_tier || ev?.analyst_python?.qualitative_tier || 'ABSENT';
    if (!filters.pyTiers.includes(t)) return false;
  }
  if (
    !matchesConfrontationFilter(
      row.confrontation,
      filters.confrontationMode,
      ev?._compactIndicators ? ev._compactIndicators.has_confrontation : undefined
    )
  ) {
    return false;
  }

  if (filters.hubLinkStatuses?.length > 0) {
    const link = row.hub_event_link_status || ev?.native_path?.link_status || 'ABSENT';
    if (!filters.hubLinkStatuses.includes(link)) return false;
  }

  // LOADED / UNLOADED reflète strictement la présence du document détaillé de ligue en cache,
  // et NON la simple présence de l'événement dans le catalogue compact.
  const isDetailedLoaded =
    typeof row.isLeagueLoaded === 'boolean' ? row.isLeagueLoaded : Boolean(ev && !ev.isCompactIndex);
  if (filters.enrichment === 'LOADED' && !isDetailedLoaded) return false;
  if (filters.enrichment === 'UNLOADED' && isDetailedLoaded) return false;

  // Dimensions enrichies (nécessitent la ligue chargée : si actives et event absent -> exclu)
  const hasLeagueBoundFilter =
    Boolean(filters.league) ||
    Boolean(filters.match) ||
    (filters.families?.length > 0) ||
    (filters.scopes?.length > 0) ||
    (filters.directions?.length > 0) ||
    (filters.line !== '' && filters.line !== null && filters.line !== undefined) ||
    (typeof filters.probMin === 'number' && filters.probMin > 0) ||
    (typeof filters.probMax === 'number' && filters.probMax < 1) ||
    (filters.aiCoverages?.length > 0) ||
    (filters.aiEffectiveVerdicts?.length > 0) ||
    (filters.nativeAdmissions?.length > 0) ||
    (filters.p3Selection && filters.p3Selection !== 'ALL') ||
    Boolean(filters.liveEstimatedOnly);

  if (hasLeagueBoundFilter) {
    if (!ev) return false;
    const cls = classifyLightMarket(ev);
    if (filters.league && ev.identity?.league !== filters.league) return false;
    if (filters.match && ev.identity?.match_id !== filters.match) return false;
    if (filters.families?.length > 0 && !filters.families.includes(cls.family)) return false;
    if (filters.scopes?.length > 0 && !filters.scopes.includes(cls.scope)) return false;
    if (filters.directions?.length > 0 && !filters.directions.includes(ev.identity?.direction || 'NONE')) return false;
    if (filters.line !== '' && filters.line !== null && filters.line !== undefined) {
      if (String(ev.identity?.line ?? '') !== String(filters.line)) return false;
    }
    const rawProb = ev.prediction?.probability;
    const hasNumProb = typeof rawProb === 'number' && Number.isFinite(rawProb);
    if (typeof filters.probMin === 'number' && filters.probMin > 0 && (!hasNumProb || rawProb < filters.probMin)) return false;
    if (typeof filters.probMax === 'number' && filters.probMax < 1 && (!hasNumProb || rawProb > filters.probMax)) return false;
    if (filters.aiCoverages?.length > 0 && !filters.aiCoverages.includes(ev.analyst_ai?.coverage || 'NOT_REVIEWED')) return false;
    if (filters.aiEffectiveVerdicts?.length > 0 && !filters.aiEffectiveVerdicts.includes(ev.analyst_ai?.effective_verdict || 'NONE')) return false;
    if (filters.nativeAdmissions?.length > 0 && !filters.nativeAdmissions.includes(ev.native_admission || 'ABSENT')) return false;
    if (filters.p3Selection === 'ADMITTED' && ev.admitted !== true) return false;
    if (filters.p3Selection === 'NOT_ADMITTED' && ev.admitted !== false) return false;
    if (filters.liveEstimatedOnly && !isLightEventLive(ev, nowMs)) return false;
  }

  // Recherche
  const q = (filters.search || '').trim().toLowerCase();
  if (q) {
    const hay = [
      row.id,
      row.matchName,
      ev?.identity?.league,
      ev?.identity?.market,
      ev?.identity?.team,
      row.independent_verdict,
      row.python_tier,
      row.confrontation?.position,
      row.hub_event_link_status
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}

/**
 * Prédicat analytique pour un enregistrement de la vue Découvertes (Voie C).
 * `row` combine les champs natifs de `discoveries.json` et l'éventuel `row.event` issu d'une ligue chargée.
 */
export function discoveryRowPassesFilters(
  row,
  filters = INITIAL_LIGHT_DISCOVERY_FILTERS,
  { nowMs = Date.now() } = {}
) {
  if (!row || typeof row !== 'object') return false;
  const ev = row.event || null;

  // Dimensions natives
  if (filters.decisions?.length > 0 && !filters.decisions.includes(row.decision || 'NONE')) return false;
  if (filters.policies?.length > 0 && !filters.policies.includes(row.policy || 'NONE')) return false;
  if (filters.supportVerdicts?.length > 0 && !filters.supportVerdicts.includes(row.support?.verdict || 'NONE')) return false;
  if (filters.reasons?.length > 0) {
    const rowReasons = Array.isArray(row.reasons) ? row.reasons : row.reason ? [row.reason] : [];
    if (!filters.reasons.some(r => rowReasons.includes(r))) return false;
  }
  // LOADED / UNLOADED reflète strictement la présence du document détaillé de ligue en cache.
  const isDetailedLoaded =
    typeof row.isLeagueLoaded === 'boolean' ? row.isLeagueLoaded : Boolean(ev && !ev.isCompactIndex);
  if (filters.enrichment === 'LOADED' && !isDetailedLoaded) return false;
  if (filters.enrichment === 'UNLOADED' && isDetailedLoaded) return false;

  // Dimensions enrichies (nécessitent la ligue chargée)
  const hasLeagueBoundFilter =
    Boolean(filters.league) ||
    Boolean(filters.match) ||
    (filters.families?.length > 0) ||
    (filters.scopes?.length > 0) ||
    (filters.directions?.length > 0) ||
    (filters.line !== '' && filters.line !== null && filters.line !== undefined) ||
    (typeof filters.probMin === 'number' && filters.probMin > 0) ||
    (typeof filters.probMax === 'number' && filters.probMax < 1) ||
    (filters.pyTiers?.length > 0) ||
    Boolean(filters.liveEstimatedOnly);

  if (hasLeagueBoundFilter) {
    if (!ev) return false;
    const cls = classifyLightMarket(ev);
    if (filters.league && ev.identity?.league !== filters.league) return false;
    if (filters.match && ev.identity?.match_id !== filters.match) return false;
    if (filters.families?.length > 0 && !filters.families.includes(cls.family)) return false;
    if (filters.scopes?.length > 0 && !filters.scopes.includes(cls.scope)) return false;
    if (filters.directions?.length > 0 && !filters.directions.includes(ev.identity?.direction || 'NONE')) return false;
    if (filters.line !== '' && filters.line !== null && filters.line !== undefined) {
      if (String(ev.identity?.line ?? '') !== String(filters.line)) return false;
    }
    const rawProb = ev.prediction?.probability;
    const hasNumProb = typeof rawProb === 'number' && Number.isFinite(rawProb);
    if (typeof filters.probMin === 'number' && filters.probMin > 0 && (!hasNumProb || rawProb < filters.probMin)) return false;
    if (typeof filters.probMax === 'number' && filters.probMax < 1 && (!hasNumProb || rawProb > filters.probMax)) return false;
    if (filters.pyTiers?.length > 0 && !filters.pyTiers.includes(ev.analyst_python?.qualitative_tier || 'ABSENT')) return false;
    if (filters.liveEstimatedOnly && !isLightEventLive(ev, nowMs)) return false;
  }

  // Recherche
  const q = (filters.search || '').trim().toLowerCase();
  if (q) {
    const rowReasons = Array.isArray(row.reasons) ? row.reasons : row.reason ? [row.reason] : [];
    const hay = [
      row.id,
      row.matchName,
      ev?.identity?.league,
      ev?.identity?.market,
      ev?.identity?.team,
      row.decision,
      row.policy,
      row.support?.verdict,
      ...rowReasons
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!hay.includes(q)) return false;
  }

  return true;
}

/**
 * Compte générique de critères analytiques actifs par rapport à un état initial.
 */
export function countActiveAnalyticalFilters(filters, initial) {
  if (!filters || !initial) return 0;
  let count = 0;
  for (const [key, initVal] of Object.entries(initial)) {
    if (key === 'sortBy') continue;
    const curVal = filters[key];
    if (Array.isArray(initVal)) {
      if (Array.isArray(curVal) && curVal.length > 0) count += curVal.length;
    } else if (typeof initVal === 'boolean') {
      if (curVal !== initVal) count += 1;
    } else if (initVal === null) {
      if (curVal !== null && curVal !== undefined && curVal !== '') count += 1;
    } else if (typeof initVal === 'string') {
      if (String(curVal || '') !== initVal) count += 1;
    }
  }
  return count;
}

/**
 * Calcule des compteurs prospectifs (what-if) pour une liste d'éléments analytiques
 * (Ligues, Jugements ou Découvertes).
 */
export function computeAnalyticalWhatIfCounts(items = [], currentFilters, predicateFn, dimensionKey, values = [], options = {}) {
  if (!Array.isArray(items) || !dimensionKey || !Array.isArray(values)) return {};
  const counts = {};
  const isArrayField = Array.isArray(currentFilters?.[dimensionKey]);
  const semantic = options.semantic || 'toggle';

  for (const val of values) {
    let testFilters;
    if (isArrayField) {
      const cur = currentFilters[dimensionKey] || [];
      const nextArr =
        val === 'ALL'
          ? []
          : semantic === 'override'
            ? [val]
            : cur.includes(val)
              ? cur.filter(x => x !== val)
              : [...cur, val];
      testFilters = { ...currentFilters, [dimensionKey]: nextArr };
    } else {
      testFilters = { ...currentFilters, [dimensionKey]: val };
    }
    counts[val] = items.filter(item => predicateFn(item, testFilters)).length;
  }
  return counts;
}

const FAMILY_LABELS = {
  SHOTS: 'Tirs',
  SOT: 'Tirs cadrés',
  CORNERS: 'Corners',
  THROWS: 'Touches',
  CLASSIC: 'Classiques'
};

const SCOPE_LABELS = {
  MATCH_TOTAL: 'Match Total',
  H2H_STATS: 'H2H Stats',
  TEAM_HOME: 'Team Dom.',
  TEAM_AWAY: 'Team Ext.',
  CLASSIC: 'Classiques'
};

const CONFRONTATION_LABELS = {
  ANY: 'Avec confrontation',
  NUANCE: 'Confrontation : Nuance',
  CONTEST: 'Confrontation : Contestation',
  REVISED: 'Verdict révisé',
  NONE: 'Sans confrontation'
};

/**
 * Construit les pastilles amovibles de critères actifs pour Ligues, Jugements ou Découvertes.
 */
export function buildLightAnalyticalFilterChips(
  filters = {},
  { matchNames = {}, formatLeague = v => v } = {}
) {
  const chips = [];

  const toggleArr = (key, value) => f => ({
    ...f,
    [key]: (f[key] || []).filter(x => x !== value)
  });

  if (filters.liveEstimatedOnly) {
    chips.push({ id: 'live', label: 'LIVE estimé (0–115 min)', remove: f => ({ ...f, liveEstimatedOnly: false }) });
  }
  if (filters.league) {
    chips.push({ id: 'league', label: `Ligue : ${formatLeague(filters.league)}`, remove: f => ({ ...f, league: '' }) });
  }
  if (filters.match) {
    chips.push({ id: 'match', label: `Match : ${matchNames[filters.match] || filters.match}`, remove: f => ({ ...f, match: '' }) });
  }
  for (const fam of filters.families || []) {
    chips.push({ id: `fam-${fam}`, label: `Famille : ${FAMILY_LABELS[fam] || fam}`, remove: toggleArr('families', fam) });
  }
  for (const sc of filters.scopes || []) {
    chips.push({ id: `sc-${sc}`, label: `Scope : ${SCOPE_LABELS[sc] || sc}`, remove: toggleArr('scopes', sc) });
  }
  for (const mk of filters.markets || []) {
    chips.push({ id: `mk-${mk}`, label: `Marché : ${mk}`, remove: toggleArr('markets', mk) });
  }
  if (filters.team) {
    chips.push({ id: 'team', label: `Équipe : ${filters.team}`, remove: f => ({ ...f, team: '' }) });
  }
  for (const dir of filters.directions || []) {
    chips.push({ id: `dir-${dir}`, label: `Direction : ${dir}`, remove: toggleArr('directions', dir) });
  }
  if (filters.line !== '' && filters.line !== null && filters.line !== undefined) {
    chips.push({ id: 'line', label: `Ligne : ${filters.line}`, remove: f => ({ ...f, line: '' }) });
  }
  if (typeof filters.probMin === 'number' && filters.probMin > 0) {
    chips.push({ id: 'prob-min', label: `Prob ≥ ${(filters.probMin * 100).toFixed(0)} %`, remove: f => ({ ...f, probMin: null }) });
  }
  if (typeof filters.probMax === 'number' && filters.probMax < 1) {
    chips.push({ id: 'prob-max', label: `Prob ≤ ${(filters.probMax * 100).toFixed(0)} %`, remove: f => ({ ...f, probMax: null }) });
  }

  // Python P0
  for (const tier of filters.pyTiers || []) {
    chips.push({ id: `py-${tier}`, label: `P0 : ${getPythonTierMeta(tier).shortLabel}`, remove: toggleArr('pyTiers', tier) });
  }
  if (filters.pyModelSupport && filters.pyModelSupport !== 'ALL') {
    chips.push({ id: 'py-ms', label: `Soutien modèle : ${filters.pyModelSupport}`, remove: f => ({ ...f, pyModelSupport: 'ALL' }) });
  }
  if (filters.pyFragility && filters.pyFragility !== 'ALL') {
    chips.push({ id: 'py-frag', label: `Fragilité : ${filters.pyFragility}`, remove: f => ({ ...f, pyFragility: 'ALL' }) });
  }
  if (filters.pySeriesConflict && filters.pySeriesConflict !== 'ALL') {
    chips.push({ id: 'py-sc', label: `Conflit séries : ${filters.pySeriesConflict}`, remove: f => ({ ...f, pySeriesConflict: 'ALL' }) });
  }
  if (filters.pyHasCounterSignals && filters.pyHasCounterSignals !== 'ALL') {
    chips.push({ id: 'py-cs', label: `Contre-signaux P0 : ${filters.pyHasCounterSignals}`, remove: f => ({ ...f, pyHasCounterSignals: 'ALL' }) });
  }
  if (filters.pyHasLimitations && filters.pyHasLimitations !== 'ALL') {
    chips.push({ id: 'py-lim', label: `Limitations P0 : ${filters.pyHasLimitations}`, remove: f => ({ ...f, pyHasLimitations: 'ALL' }) });
  }

  // IA P1 & Confrontation
  for (const cov of filters.aiCoverages || []) {
    chips.push({ id: `cov-${cov}`, label: `Revue P1 : ${cov}`, remove: toggleArr('aiCoverages', cov) });
  }
  for (const v of filters.aiIndependentVerdicts || []) {
    chips.push({ id: `indv-${v}`, label: `Verdict P1 : ${getAiVerdictMeta(v).shortLabel}`, remove: toggleArr('aiIndependentVerdicts', v) });
  }
  for (const v of filters.independentVerdicts || []) {
    chips.push({ id: `jindv-${v}`, label: `Verdict P1 : ${getAiVerdictMeta(v).shortLabel}`, remove: toggleArr('independentVerdicts', v) });
  }
  for (const v of filters.aiEffectiveVerdicts || []) {
    chips.push({ id: `effv-${v}`, label: `Verdict eff. : ${getAiVerdictMeta(v).shortLabel}`, remove: toggleArr('aiEffectiveVerdicts', v) });
  }
  if (filters.confrontationMode && filters.confrontationMode !== 'ALL') {
    chips.push({
      id: 'conf',
      label: CONFRONTATION_LABELS[filters.confrontationMode] || filters.confrontationMode,
      remove: f => ({ ...f, confrontationMode: 'ALL' })
    });
  }

  // Qualification & Admission
  for (const h of filters.hubLinkStatuses || []) {
    chips.push({ id: `hub-${h}`, label: `HUB : ${getHubLinkMeta(h).label}`, remove: toggleArr('hubLinkStatuses', h) });
  }
  for (const nat of filters.nativeAdmissions || []) {
    chips.push({ id: `nat-${nat}`, label: `Admission native : ${getNativeAdmissionMeta(nat).shortLabel}`, remove: toggleArr('nativeAdmissions', nat) });
  }
  for (const rq of filters.ruleQualifications || []) {
    chips.push({ id: `rq-${rq}`, label: `Règles : ${rq}`, remove: toggleArr('ruleQualifications', rq) });
  }
  for (const op of filters.operationalAdmissions || []) {
    chips.push({ id: `op-${op}`, label: `P2 : ${op}`, remove: toggleArr('operationalAdmissions', op) });
  }

  // P3 & Voies
  if (filters.p3Selection && filters.p3Selection !== 'ALL') {
    chips.push({
      id: 'p3',
      label: filters.p3Selection === 'ADMITTED' ? 'Sélection P3 : Retenu' : 'Sélection P3 : Non retenu',
      remove: f => ({ ...f, p3Selection: 'ALL' })
    });
  }
  for (const l of filters.lanes || []) {
    chips.push({ id: `lane-${l}`, label: `Voie : ${getLightLaneMeta(l).shortLabel}`, remove: toggleArr('lanes', l) });
  }
  if (filters.inTicket && filters.inTicket !== 'ALL') {
    chips.push({
      id: 'in-ticket',
      label: filters.inTicket === 'YES' ? 'Dans un ticket' : 'Hors ticket',
      remove: f => ({ ...f, inTicket: 'ALL' })
    });
  }
  if (filters.liveEligible && filters.liveEligible !== 'ALL') {
    chips.push({ id: 'live-elig', label: `live_eligible : ${filters.liveEligible}`, remove: f => ({ ...f, liveEligible: 'ALL' }) });
  }

  // Découvertes & Alternatives
  for (const d of filters.discoveryDecisions || []) {
    chips.push({ id: `ddec-${d}`, label: `Voie C : ${getLightDiscoveryDecisionMeta(d).shortLabel}`, remove: toggleArr('discoveryDecisions', d) });
  }
  for (const d of filters.decisions || []) {
    chips.push({ id: `dec-${d}`, label: `Décision C : ${getLightDiscoveryDecisionMeta(d).shortLabel}`, remove: toggleArr('decisions', d) });
  }
  for (const p of filters.policies || []) {
    chips.push({ id: `pol-${p}`, label: `Politique : ${getLightDiscoveryPolicyLabel(p)}`, remove: toggleArr('policies', p) });
  }
  for (const v of filters.supportVerdicts || []) {
    chips.push({ id: `supv-${v}`, label: `Verdict P1 : ${getAiVerdictMeta(v).shortLabel}`, remove: toggleArr('supportVerdicts', v) });
  }
  for (const r of filters.reasons || []) {
    chips.push({ id: `rsn-${r}`, label: `Motif : ${getLightDiscoveryReasonLabel(r)}`, remove: toggleArr('reasons', r) });
  }
  if (filters.hasLineGroup && filters.hasLineGroup !== 'ALL') {
    chips.push({ id: 'lg', label: filters.hasLineGroup === 'YES' ? 'Avec groupe de lignes' : 'Sans groupe de lignes', remove: f => ({ ...f, hasLineGroup: 'ALL' }) });
  }
  if (filters.hasComparisons && filters.hasComparisons !== 'ALL') {
    chips.push({ id: 'cmp', label: filters.hasComparisons === 'YES' ? 'Avec comparaisons' : 'Sans comparaisons', remove: f => ({ ...f, hasComparisons: 'ALL' }) });
  }

  // Modèle & Provenance
  for (const s of filters.probabilisticStages || []) {
    chips.push({ id: `stg-${s}`, label: `Stade : ${s}`, remove: toggleArr('probabilisticStages', s) });
  }
  for (const p of filters.parameterProvenances || []) {
    chips.push({ id: `prov-${p}`, label: `Provenance : ${p}`, remove: toggleArr('parameterProvenances', p) });
  }
  for (const o of filters.lineOrigins || []) {
    chips.push({ id: `orig-${o}`, label: `Origine ligne : ${o}`, remove: toggleArr('lineOrigins', o) });
  }

  // Enrichissement ligues (Jugements / Découvertes)
  if (filters.enrichment && filters.enrichment !== 'ALL') {
    chips.push({
      id: 'enrich',
      label: filters.enrichment === 'LOADED' ? 'Ligue chargée' : 'Ligue non chargée',
      remove: f => ({ ...f, enrichment: 'ALL' })
    });
  }

  if (filters.search && filters.search.trim()) {
    chips.push({ id: 'search', label: `Recherche : "${filters.search.trim()}"`, remove: f => ({ ...f, search: '' }) });
  }

  return chips;
}

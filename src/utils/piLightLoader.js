import { areSessionsCompatible } from './titaniumLoader.js';
import {
  decodeEventIndexDocument,
  EVENT_INDEX_PATH,
  verifyDetailedEventConsistency
} from './piLightEventIndex.js';

export { EVENT_INDEX_PATH, verifyDetailedEventConsistency };

/** Read-only PI Light contract. Each client owns an isolated cache for one consolidation. */
export const LIGHT_BASE = '/data/titanium_v2/prediction_intelligence_light';
const COMMON = ['run_id', 'p0_analysis_id', 'p3_generation_id', 'attempt_id', 'matrix_sha256'];
const INDEX_SCHEMAS = new Set(['pi_light_web_index/1.0', 'pi_light_web_index/1.1']);
const PATHS_1_0 = /^(?:run_summary|coverage|tickets|discoveries|portfolio)\.json$|^leagues\/[a-z0-9_-]+\.json$|^catalogues\/(?:lanes|judgments|facts_[0-9a-f])\.json$/;
const PATHS_1_1 = /^(?:run_summary|coverage|tickets|discoveries|portfolio)\.json$|^leagues\/[a-z0-9_-]+\.json$|^catalogues\/(?:lanes|judgments|event_index|facts_[0-9a-f])\.json$/;
const EVENT_REF = /^e[0-9a-f]{24}$/;
const P0_REF = /^p0\.(e[0-9a-f]{24})$/;
const HUB_REF = /^hub\.(e[0-9a-f]{24})$/;
const FACT_REF = /^([a-z0-9_]+)\.([0-9a-f]{24})$/;

const typeOf = path =>
  path === 'run_summary.json'
    ? 'summary'
    : path === EVENT_INDEX_PATH
      ? 'event_index'
      : path.startsWith('leagues/')
        ? 'league'
        : path.startsWith('catalogues/facts_')
          ? 'facts'
          : path.split('/').pop().replace('.json', '');

export function getLightIndexProfile(index) {
  if (index?.schema_version === 'pi_light_web_index/1.1') return '1.1';
  if (index?.schema_version === 'pi_light_web_index/1.0') return '1.0';
  return null;
}

function allowedPathsForProfile(profile) {
  return profile === '1.1' ? PATHS_1_1 : PATHS_1_0;
}

const error = message => new Error(`Prediction Intelligence Light : ${message}`);
const isNonEmptyString = value => typeof value === 'string' && value.trim().length > 0;
const normalizeLeagueKey = value =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export function parseLightReference(value) {
  if (typeof value !== 'string' || !value) return null;
  if (EVENT_REF.test(value)) {
    return { kind: 'event', ref: value, eventId: value };
  }
  const p0 = P0_REF.exec(value);
  if (p0) {
    return { kind: 'p0', ref: value, eventId: p0[1] };
  }
  const hub = HUB_REF.exec(value);
  if (hub) {
    return { kind: 'hub', ref: value, eventId: hub[1] };
  }
  const fact = FACT_REF.exec(value);
  if (fact) {
    return {
      kind: 'fact',
      ref: value,
      factType: fact[1],
      hash: fact[2],
      shard: `catalogues/facts_${fact[2][0]}.json`
    };
  }
  return null;
}

export function isLightReference(value) {
  return parseLightReference(value) !== null;
}

export function isP0SealedFallback(index) {
  return index?.source_publications?.p1_publication_id === null;
}

export function getLightLeaguePaths(index) {
  return Object.keys(index?.documents || {})
    .filter(path => /^leagues\/[a-z0-9_-]+\.json$/.test(path))
    .sort();
}

/**
 * Résout de manière déterministe le chemin `leagues/<slug>.json` correspondant
 * à un nom canonique de ligue (ex: "PremierLeague" -> "leagues/premierleague.json").
 * Ne procède à aucune approximation floue ; retourne null si aucune correspondance exacte.
 */
export function resolveLeaguePathForName(index, leagueName) {
  if (!index?.documents || !isNonEmptyString(leagueName)) return null;
  const target = normalizeLeagueKey(leagueName);
  if (!target) return null;
  for (const path of getLightLeaguePaths(index)) {
    const slug = path.slice(8, -5);
    if (normalizeLeagueKey(slug) === target) {
      return path;
    }
  }
  return null;
}

/**
 * Construit un index de résolution exacte `event_id -> métadonnées essentielles + leaguePath`
 * exclusivement par jointure cryptographique exacte `judgments.p1_comparison.events[eid].hub.bet_id === leg.Bet_ID`
 * dans `tickets.json`.
 *
 * Zéro heuristique textuelle, zéro approximation sur les noms de matchs ou arguments.
 */
export function buildExactEventHints(judgments, ticketIndexes, index) {
  const hints = new Map();
  const p1Events = judgments?.p1_comparison?.events;
  const betsById = ticketIndexes?.betsById;
  if (!p1Events || typeof p1Events !== 'object' || !(betsById instanceof Map) || betsById.size === 0) {
    return hints;
  }

  for (const [eventId, item] of Object.entries(p1Events)) {
    const betId = item?.hub?.bet_id;
    if (!isNonEmptyString(betId)) continue;
    const leg = betsById.get(betId);
    if (!leg) continue;
    const leaguePath = resolveLeaguePathForName(index, leg.League);
    hints.set(eventId, {
      eventId,
      betId,
      league: leg.League || null,
      leaguePath,
      matchName: leg.Match || null,
      matchId: leg.Match_ID || null,
      marketLabel: leg.Marche || null,
      marketType: leg.Type || null,
      // Séparation stricte des probabilités : legs[].Prob n'est PAS prediction.probability !
      ticketLegProbability: typeof leg.Prob === 'number' && Number.isFinite(leg.Prob) ? leg.Prob : null,
      odds: typeof leg.Cote_Ref === 'number' && Number.isFinite(leg.Cote_Ref) ? leg.Cote_Ref : null,
      kickoffUtc: leg.kickoff_utc || null,
      source: 'TICKET_BET_ID_JOIN'
    });
  }
  return hints;
}

export function getReviewedLeaguePaths(index, coverage) {
  const leagues = getLightLeaguePaths(index);
  const rows = Array.isArray(coverage?.by_league_market) ? coverage.by_league_market : [];
  if (!rows.length || !leagues.length) return [];
  const reviewedByNorm = new Map();
  for (const row of rows) {
    const reviewed = Number(row?.REVIEWED || 0);
    const abstained = Number(row?.ABSTAINED || 0);
    if (reviewed > 0 || abstained > 0) {
      const key = normalizeLeagueKey(row.league);
      const prev = reviewedByNorm.get(key) || { reviewed: 0, abstained: 0, league: row.league };
      prev.reviewed += reviewed;
      prev.abstained += abstained;
      reviewedByNorm.set(key, prev);
    }
  }
  return leagues
    .filter(path => reviewedByNorm.has(normalizeLeagueKey(path.slice(8, -5))))
    .map(path => {
      const stats = reviewedByNorm.get(normalizeLeagueKey(path.slice(8, -5)));
      return {
        path,
        league: stats.league,
        reviewed: stats.reviewed,
        abstained: stats.abstained,
        bytes: index.documents[path]?.bytes ?? null
      };
    });
}

export function buildTicketIndexes(ticketData, lanesData = null) {
  const items = Array.isArray(ticketData?.items) ? ticketData.items : [];
  const memberships = ticketData?.memberships && typeof ticketData.memberships === 'object' ? ticketData.memberships : {};
  const ticketsById = new Map();
  const ticketsByBetId = new Map();
  const betsById = new Map();

  for (const ticket of items) {
    if (!ticket?.ticket_id) continue;
    ticketsById.set(ticket.ticket_id, ticket);
    const betIds = Array.isArray(ticket.bet_ids) ? ticket.bet_ids : [];
    for (const betId of betIds) {
      if (!ticketsByBetId.has(betId)) ticketsByBetId.set(betId, []);
      ticketsByBetId.get(betId).push(ticket);
    }
    const legs = Array.isArray(ticket.legs) ? ticket.legs : [];
    for (const leg of legs) {
      if (leg?.Bet_ID && !betsById.has(leg.Bet_ID)) {
        betsById.set(leg.Bet_ID, leg);
      }
      if (leg?.Bet_ID && !betIds.includes(leg.Bet_ID)) {
        if (!ticketsByBetId.has(leg.Bet_ID)) ticketsByBetId.set(leg.Bet_ID, []);
        ticketsByBetId.get(leg.Bet_ID).push(ticket);
      }
    }
  }

  const lanesByBetId = new Map();
  const orderedByLane = lanesData?.ordered_bet_ids && typeof lanesData.ordered_bet_ids === 'object' ? lanesData.ordered_bet_ids : {};
  for (const [laneCode, betList] of Object.entries(orderedByLane)) {
    if (!Array.isArray(betList)) continue;
    betList.forEach((betId, idx) => {
      if (!lanesByBetId.has(betId)) lanesByBetId.set(betId, []);
      lanesByBetId.get(betId).push({ lane: laneCode, rank: idx + 1 });
    });
  }

  const laneCounts = { a: 0, b: 0, c: 0 };
  for (const laneList of Object.values(memberships)) {
    if (!Array.isArray(laneList)) continue;
    for (const code of laneList) {
      laneCounts[code] = (laneCounts[code] || 0) + 1;
    }
  }

  return { ticketsById, ticketsByBetId, betsById, lanesByBetId, laneCounts, memberships };
}

export function getEventTicketJoin(event, ticketIndexes) {
  const selectedIds = Array.isArray(event?.selected_ticket_ids) ? event.selected_ticket_ids : [];
  const memberships = ticketIndexes?.memberships || {};
  const selectedTickets = selectedIds.map(ticketId => ({
    ticket_id: ticketId,
    ticket: ticketIndexes?.ticketsById?.get(ticketId) ?? null,
    lanes: Array.isArray(memberships[ticketId]) ? memberships[ticketId] : []
  }));
  const candidateId = isNonEmptyString(event?.candidate_id) ? event.candidate_id.trim() : null;
  const candidateTickets = candidateId ? (ticketIndexes?.ticketsByBetId?.get(candidateId) || []) : [];
  const laneEntries = candidateId ? (ticketIndexes?.lanesByBetId?.get(candidateId) || []) : [];

  // Distinction stricte entre :
  // - orderedLanes : voies ordonnées issues de catalogues/lanes.json (ordered_bet_ids)
  // - ticketLanes : appartenances A/B/C des tickets sélectionnés (tickets.json memberships)
  // - candidateTicketLanes : appartenances des tickets liés par candidate_id -> bet_ids
  const orderedLanes = [...new Set(laneEntries.map(e => e.lane).filter(Boolean))].sort();
  const ticketLanes = [
    ...new Set(selectedIds.flatMap(tid => (Array.isArray(memberships[tid]) ? memberships[tid] : [])))
  ].sort();
  const candidateTicketLanes = [
    ...new Set(candidateTickets.flatMap(t => (Array.isArray(memberships[t?.ticket_id]) ? memberships[t.ticket_id] : [])))
  ].sort();
  const lanes = [...new Set([...orderedLanes, ...ticketLanes, ...candidateTicketLanes])].sort();

  return {
    candidateId,
    selectedTickets,
    candidateTickets,
    laneEntries,
    orderedLanes,
    ticketLanes,
    candidateTicketLanes,
    lanes
  };
}

export function getEventLineGroupSiblings(events, event) {
  const groupId = event?.alternatives?.line_group;
  if (!groupId || !events || typeof events !== 'object') return [];
  return Object.entries(events)
    .filter(([, item]) => item?.alternatives?.line_group === groupId)
    .sort(([, a], [, b]) => {
      const lineA = typeof a?.identity?.line === 'number' ? a.identity.line : Number.POSITIVE_INFINITY;
      const lineB = typeof b?.identity?.line === 'number' ? b.identity.line : Number.POSITIVE_INFINITY;
      if (lineA !== lineB) return lineA - lineB;
      return String(a?.identity?.direction || '').localeCompare(String(b?.identity?.direction || ''));
    });
}

export function getEventDisplayMeta(event, matchName = null) {
  const identity = event?.identity || {};
  const isTeamEvent = isNonEmptyString(identity.team);
  const subject = isTeamEvent
    ? identity.team.trim()
    : (isNonEmptyString(matchName) ? matchName.trim() : (identity.match_id || identity.league || 'Match'));
  const market = identity.market || 'Marché';
  return {
    isTeamEvent,
    subject,
    title: `${subject} · ${market}`,
    subtitle: [
      isTeamEvent && isNonEmptyString(matchName) ? matchName.trim() : null,
      identity.direction,
      identity.line !== null && identity.line !== undefined ? String(identity.line) : null,
      identity.period,
      identity.side
    ].filter(Boolean).join(' · ')
  };
}

export async function probePiIndex(base, fetchFn = fetch) {
  const response = await fetchFn(`${base}/index.json`, { cache: 'no-store' });
  if (response.status === 404 || response.status === 410) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status} pour ${base}/index.json`);
  const text = await response.text();
  // Vite's SPA fallback returns HTML for a missing dataset.
  if (/^\s*<!doctype html/i.test(text)) return null;
  try { return JSON.parse(text); } catch { throw new Error(`JSON invalide : ${base}/index.json`); }
}

export async function discoverPiDatasets(fetchFn = fetch, onDataset = () => {}) {
  const entries = await Promise.all([
    ['advanced', '/data/titanium_v2/prediction_intelligence'],
    ['light', LIGHT_BASE]
  ].map(async ([key, base]) => {
    let value;
    try {
      const index = await probePiIndex(base, fetchFn);
      value = index ? { index } : null;
    } catch (err) {
      value = { error: err.message };
    }
    onDataset(key, value);
    return [key, value];
  }));
  return Object.fromEntries(entries);
}

export function validateLightIndex(index, core) {
  if (!INDEX_SCHEMAS.has(index?.schema_version)) {
    throw error(`schéma index invalide (${index?.schema_version ?? 'absent'})`);
  }
  const profile = getLightIndexProfile(index);
  const allowedPaths = allowedPathsForProfile(profile);

  for (const key of [...COMMON, 'consolidation_id']) {
    if (!isNonEmptyString(index[key])) throw error(`${key} absent`);
  }
  if (!/^[a-f0-9]{64}$/.test(index.matrix_sha256) || !/^[a-f0-9]{64}$/.test(index.consolidation_id)) {
    throw error('empreinte index invalide');
  }
  if (!index.documents || typeof index.documents !== 'object' || Array.isArray(index.documents)) {
    throw error('documents absent');
  }
  const hasEventIndex = Object.hasOwn(index.documents, EVENT_INDEX_PATH);
  if (profile === '1.1' && !hasEventIndex) {
    throw error(`document obligatoire absent pour le profil 1.1 : ${EVENT_INDEX_PATH}`);
  }
  if (profile === '1.0' && hasEventIndex) {
    throw error(`document interdit pour le profil 1.0 : ${EVENT_INDEX_PATH}`);
  }
  for (const [path, desc] of Object.entries(index.documents)) {
    if (!allowedPaths.test(path) || !Number.isSafeInteger(desc?.bytes) || desc.bytes < 0 || !/^[a-f0-9]{64}$/.test(desc.sha256)) {
      throw error(`descripteur invalide : ${path}`);
    }
  }

  // Provenance-verified session identity:
  // titaniumLoader derives sessionId = canonicalSessionId(firstPred.run_id) || canonicalSessionId(predFileName).
  // Require every present Core run/session identifier to match strictly; accept sessionId alone only when runId is absent.
  const coreRunId = isNonEmptyString(core?.runId) ? core.runId.trim() : '';
  const coreSessionId = isNonEmptyString(core?.sessionId) ? core.sessionId.trim() : '';
  if (!coreRunId && !coreSessionId) {
    throw error('identité Core indisponible : runId');
  }
  if (coreRunId && !areSessionsCompatible(index.run_id, '', coreRunId)) {
    throw error('identité Core différente : run_id');
  }
  if (coreSessionId && !areSessionsCompatible(index.run_id, coreSessionId, '')) {
    throw error('identité Core différente : run_id');
  }

  for (const [field, key] of [['attemptId', 'attempt_id'], ['sourceMatrixSha256', 'matrix_sha256']]) {
    if (!isNonEmptyString(core?.[field])) throw error(`identité Core indisponible : ${field}`);
    if (core[field].trim() !== index[key]) throw error(`identité Core différente : ${key}`);
  }
  return index;
}

export function createLightClient(
  index,
  { base = LIGHT_BASE, fetchFn = fetch, cryptoFn = globalThis.crypto, maxConcurrency = 2 } = {}
) {
  const cleanBase = String(base || LIGHT_BASE).replace(/\/+$/, '');
  const profile = getLightIndexProfile(index);
  const allowedPaths = allowedPathsForProfile(profile);
  const concurrencyLimit = Math.max(1, Number.isFinite(maxConcurrency) ? Math.floor(maxConcurrency) : 2);
  const cache = new Map();
  let decodedEventIndexPromise = null;
  const settledPaths = new Set();
  const inFlightPaths = new Set();
  const failedPaths = new Map();
  const queue = [];
  let activeCount = 0;
  let networkRequests = 0;
  let cacheHits = 0;
  let dedupedHits = 0;
  let bytesTransferred = 0;

  function runQueued(task) {
    return new Promise((resolveTask, rejectTask) => {
      const execute = () => {
        activeCount += 1;
        Promise.resolve()
          .then(task)
          .then(resolveTask, rejectTask)
          .finally(() => {
            activeCount -= 1;
            if (queue.length > 0) {
              const next = queue.shift();
              next();
            }
          });
      };
      if (activeCount < concurrencyLimit) {
        execute();
      } else {
        queue.push(execute);
      }
    });
  }

  async function load(path) {
    if (!allowedPaths.test(path) || !Object.hasOwn(index.documents, path)) {
      throw error(`document non déclaré : ${path}`);
    }
    const cacheKey = `${cleanBase}::${index.consolidation_id}::${path}`;
    if (cache.has(cacheKey)) {
      if (settledPaths.has(path)) {
        cacheHits += 1;
      } else {
        dedupedHits += 1;
      }
      return cache.get(cacheKey);
    }

    inFlightPaths.add(path);
    failedPaths.delete(path);

    const pending = runQueued(async () => {
      if (typeof cryptoFn?.subtle?.digest !== 'function') {
        throw error('vérification SHA-256 impossible : WebCrypto (crypto.subtle) indisponible dans ce contexte');
      }
      networkRequests += 1;
      const res = await fetchFn(`${cleanBase}/${path}`, { cache: 'no-store' });
      if (!res.ok) throw error(`HTTP ${res.status} : ${path}`);
      const bytes = await res.arrayBuffer();
      bytesTransferred += bytes.byteLength;
      const desc = index.documents[path];
      if (bytes.byteLength !== desc.bytes) throw error(`taille incorrecte : ${path}`);
      const hash = Array.from(
        new Uint8Array(await cryptoFn.subtle.digest('SHA-256', bytes)),
        x => x.toString(16).padStart(2, '0')
      ).join('');
      if (hash !== desc.sha256) throw error(`SHA-256 incorrect : ${path}`);
      let doc;
      try {
        doc = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
      } catch {
        throw error(`JSON invalide : ${path}`);
      }
      if (doc.schema_version !== `pi_light_web_${typeOf(path)}/1.0`) {
        throw error(`schéma incorrect : ${path}`);
      }
      for (const field of COMMON) {
        if (doc[field] !== index[field]) throw error(`identité ${field} différente : ${path}`);
      }
      settledPaths.add(path);
      return doc;
    });

    cache.set(cacheKey, pending);
    pending.then(
      () => {
        inFlightPaths.delete(path);
      },
      err => {
        inFlightPaths.delete(path);
        cache.delete(cacheKey);
        failedPaths.set(path, err?.message || String(err));
      }
    );

    return pending;
  }

  /**
   * Charge plusieurs documents avec déduplication et concurrence bornée,
   * sans qu'un échec isolé ne bloque la résolution des autres documents.
   */
  async function loadMany(paths = []) {
    const unique = [...new Set((paths || []).filter(Boolean))];
    const settled = await Promise.allSettled(unique.map(p => load(p).then(doc => ({ path: p, doc }))));
    const loaded = {};
    const errors = {};
    for (let i = 0; i < unique.length; i += 1) {
      const res = settled[i];
      if (res.status === 'fulfilled') {
        loaded[res.value.path] = res.value.doc;
      } else {
        errors[unique[i]] = res.reason?.message || String(res.reason);
      }
    }
    return { loaded, errors };
  }

  function getStats() {
    return {
      consolidationId: index.consolidation_id,
      maxConcurrency: concurrencyLimit,
      networkRequests,
      cacheHits,
      dedupedHits,
      bytesTransferred,
      loadedPaths: [...settledPaths],
      inFlightPaths: [...inFlightPaths],
      failedPaths: Object.fromEntries(failedPaths.entries())
    };
  }

  async function resolve(ref, events = {}, leaguePath = null) {
    const parsed = parseLightReference(ref);
    if (!parsed) throw error(`référence inconnue : ${ref}`);

    if (parsed.kind === 'hub') {
      const judgments = await load('catalogues/judgments.json');
      const p1Events = judgments.p1_comparison?.events || {};
      const present = Object.hasOwn(p1Events, parsed.eventId);
      const item = present ? p1Events[parsed.eventId] : null;
      return {
        available_in_p1_comparison: present,
        hub: item?.hub ?? null,
        hub_event_link_status: item?.hub_event_link_status ?? null,
        hub_binding: judgments.p1_comparison?.hub_binding ?? null
      };
    }

    if (parsed.kind === 'fact') {
      const doc = await load(parsed.shard);
      if (!Object.hasOwn(doc.facts || {}, parsed.ref)) {
        throw error(`preuve absente : ${parsed.ref}`);
      }
      return doc.facts[parsed.ref];
    }

    // kind === 'event' or kind === 'p0'
    let eventSource = events && typeof events === 'object' ? events : {};
    if (!Object.hasOwn(eventSource, parsed.eventId) && leaguePath) {
      eventSource = (await load(leaguePath)).events || {};
    }
    if (!Object.hasOwn(eventSource, parsed.eventId)) {
      throw error(`événement introuvable dans la ligue sélectionnée : ${parsed.eventId}`);
    }
    const targetEvent = eventSource[parsed.eventId];
    if (parsed.kind === 'event') {
      return targetEvent;
    }
    const judgments = await load('catalogues/judgments.json');
    return {
      analyst_python: targetEvent.analyst_python ?? null,
      python_tier: judgments.p1_comparison?.events?.[parsed.eventId]?.python_tier ?? null
    };
  }

  /**
   * Charge et décode le catalogue compact une seule fois par consolidation (profil 1.1 uniquement).
   * Rejette explicitement en profil 1.0 ou en cas de corruption (aucun fallback silencieux).
   */
  async function loadEventIndex() {
    if (profile !== '1.1') {
      throw error(`catalogue compact indisponible en profil ${profile ?? 'inconnu'}`);
    }
    if (!decodedEventIndexPromise) {
      decodedEventIndexPromise = load(EVENT_INDEX_PATH).then(doc => decodeEventIndexDocument(doc, index));
      decodedEventIndexPromise.catch(() => {
        decodedEventIndexPromise = null;
      });
    }
    return decodedEventIndexPromise;
  }

  return { load, loadMany, loadEventIndex, resolve, getStats, profile };
}

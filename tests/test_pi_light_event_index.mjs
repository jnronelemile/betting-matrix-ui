import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {
  compareUnicodeCodePoints,
  decodeEventIndexDocument,
  EVENT_INDEX_ABSENT,
  EVENT_INDEX_COLUMNS,
  EVENT_INDEX_FIELDS,
  EVENT_INDEX_PATH,
  EVENT_INDEX_SCHEMA_VERSION,
  verifyDetailedEventConsistency
} from '../src/utils/piLightEventIndex.js';
import {
  buildExactEventHints,
  buildTicketIndexes,
  createLightClient,
  getEventTicketJoin,
  getLightIndexProfile,
  getLightLeaguePaths,
  validateLightIndex
} from '../src/utils/piLightLoader.js';
import {
  computeAnalyticalWhatIfCounts,
  discoveryRowPassesFilters,
  filterLightTickets,
  INITIAL_LIGHT_DISCOVERY_FILTERS,
  INITIAL_LIGHT_JUDGMENT_FILTERS,
  INITIAL_LIGHT_LEAGUE_FILTERS,
  INITIAL_PI_LIGHT_TICKET_FILTERS,
  judgmentRowPassesFilters,
  leagueEventPassesFilters,
  preserveLeagueFiltersOnChange,
  sortLightLeagueEvents
} from '../src/utils/piLightFilters.js';

const DATASET_DIR = path.resolve('public/data/titanium_v2/prediction_intelligence_light');
const REAL_INDEX = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'index.json'), 'utf8'));
const REAL_CORE = {
  runId: REAL_INDEX.run_id,
  sessionId: REAL_INDEX.run_id,
  attemptId: REAL_INDEX.attempt_id,
  sourceMatrixSha256: REAL_INDEX.matrix_sha256
};

function makeFileFetch(dir = DATASET_DIR) {
  return async url => {
    const rel = url.replace(/^.*prediction_intelligence_light\//, '');
    const full = path.join(dir, rel);
    if (!fs.existsSync(full)) return { ok: false, status: 404, arrayBuffer: async () => new ArrayBuffer(0) };
    const buf = fs.readFileSync(full);
    return {
      ok: true,
      status: 200,
      arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength)
    };
  };
}

function makeMinimalEventIndexDoc(overrides = {}) {
  const dicts = {};
  for (const [field, kind] of EVENT_INDEX_COLUMNS) {
    if (kind === 'code') dicts[field] = [];
  }
  dicts['identity.match_id'] = ['M1'];
  dicts['identity.market'] = ['TOTAL_CORNERS'];
  dicts['identity.side'] = ['MATCH'];
  dicts['identity.direction'] = ['OVER'];
  dicts['identity.team'] = ['']; // chaîne vide valide à l'indice 0 !

  const row = EVENT_INDEX_COLUMNS.map(() => ({})); // tout absent par défaut
  row[0] = 0; // identity.match_id -> 'M1'
  row[3] = 0; // identity.market -> 'TOTAL_CORNERS'
  row[4] = 0; // identity.side -> 'MATCH'
  row[5] = 0; // identity.team -> '' (chaîne vide, indice 0 valide)
  row[6] = 0; // identity.direction -> 'OVER'
  row[7] = 0; // identity.line -> nombre 0 exact
  row[8] = 0.75; // prediction.probability
  row[18] = false; // analyst_python.model_support -> booléen false
  row[19] = null; // analyst_python.documented_fragility -> null explicite
  row[36] = false; // admitted -> false
  row[37] = []; // selected_ticket_ids -> tableau vide []
  row[43] = []; // alternatives.comparisons -> []

  return {
    schema_version: EVENT_INDEX_SCHEMA_VERSION,
    run_id: REAL_INDEX.run_id,
    p0_analysis_id: REAL_INDEX.p0_analysis_id,
    p3_generation_id: REAL_INDEX.p3_generation_id,
    attempt_id: REAL_INDEX.attempt_id,
    matrix_sha256: REAL_INDEX.matrix_sha256,
    matches: {
      M1: { league_slug: 'premierleague', league: 'PremierLeague', matchup: 'Arsenal vs Chelsea', match_date: '2026-12-20', kickoff_utc: '2026-12-20T18:00:00Z' }
    },
    event_fields: [...EVENT_INDEX_FIELDS],
    dictionaries: dicts,
    events: {
      e000000000000000000000001: row
    },
    ...overrides
  };
}

let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('=== PI Light Compact Event Catalogue (Profile 1.0 & 1.1) Tests ===');

// 1. Profils 1.0 / 1.1 et versions inconnues
await test('Profils 1.0 & 1.1: validation stricte et rejet des combinaisons incompatibles', async () => {
  assert.equal(getLightIndexProfile(REAL_INDEX), '1.1');
  validateLightIndex(REAL_INDEX, REAL_CORE);

  // Profil 1.1 sans event_index -> rejeté
  const docsNoIdx = { ...REAL_INDEX.documents };
  delete docsNoIdx[EVENT_INDEX_PATH];
  assert.throws(
    () => validateLightIndex({ ...REAL_INDEX, documents: docsNoIdx }, REAL_CORE),
    /document obligatoire absent/
  );

  // Profil 1.0 sans event_index -> accepté
  const index10 = { ...REAL_INDEX, schema_version: 'pi_light_web_index/1.0', documents: docsNoIdx };
  assert.equal(getLightIndexProfile(index10), '1.0');
  validateLightIndex(index10, REAL_CORE);

  // Profil 1.0 avec event_index -> rejeté
  assert.throws(
    () => validateLightIndex({ ...REAL_INDEX, schema_version: 'pi_light_web_index/1.0' }, REAL_CORE),
    /document interdit pour le profil 1\.0/
  );

  // Version inconnue -> rejetée
  assert.throws(
    () => validateLightIndex({ ...REAL_INDEX, schema_version: 'pi_light_web_index/1.2' }, REAL_CORE),
    /schéma index invalide/
  );

  // Client profil 1.0 rejette explicitement loadEventIndex()
  const client10 = createLightClient(index10, { fetchFn: makeFileFetch(), cryptoFn: crypto.webcrypto });
  await assert.rejects(() => client10.loadEventIndex(), /catalogue compact indisponible en profil 1\.0/);
});

// 2. Validations strictes du décodeur (positions, types, dictionnaires Unicode, absence vs null/false/0/""/[])
await test('Décodeur: 44 positions, dictionnaires Unicode, et distinction stricte {}/null/false/0/""/[]', async () => {
  const doc = makeMinimalEventIndexDoc();
  const decoded = decodeEventIndexDocument(doc, REAL_INDEX);
  const rec = decoded.eventsById.get('e000000000000000000000001');
  assert.ok(rec);
  assert.equal(rec.isCompactIndex, true);
  assert.equal(rec.identity.team, ''); // chaîne vide préservée (indice 0)
  assert.strictEqual(rec.identity.line, 0); // nombre 0 exact
  assert.strictEqual(rec.analyst_python.model_support, false); // booléen false
  assert.strictEqual(rec.analyst_python.documented_fragility, null); // null explicite
  assert.equal(Object.hasOwn(rec.analyst_python, 'series_directional_conflict'), false); // {} absent omis
  assert.equal(rec._rawCells[20], EVENT_INDEX_ABSENT);
  assert.deepEqual(rec.selected_ticket_ids, []); // [] préservé

  // Tri Unicode points de code (U+E000 vs U+10000 : en UTF-16 '\uD800\uDC00' < '\uE000', mais en points de code U+E000 < U+10000)
  assert.ok(compareUnicodeCodePoints('\uE000', '\u{10000}') < 0);
  const badUnicode = makeMinimalEventIndexDoc();
  badUnicode.dictionaries['identity.team'] = ['\u{10000}', '\uE000'];
  assert.throws(() => decodeEventIndexDocument(badUnicode, REAL_INDEX), /dictionnaire non trié/);

  // Longueur de ligne invalide
  const badRowLen = makeMinimalEventIndexDoc();
  badRowLen.events.e000000000000000000000001 = badRowLen.events.e000000000000000000000001.slice(0, 43);
  assert.throws(() => decodeEventIndexDocument(badRowLen, REAL_INDEX), /longueur de ligne invalide/);

  // Ordre event_fields altéré
  const badFields = makeMinimalEventIndexDoc();
  [badFields.event_fields[0], badFields.event_fields[1]] = [badFields.event_fields[1], badFields.event_fields[0]];
  assert.throws(() => decodeEventIndexDocument(badFields, REAL_INDEX), /event_fields non conforme/);

  // Indice hors bornes
  const badIdx = makeMinimalEventIndexDoc();
  badIdx.events.e000000000000000000000001[0] = 99;
  assert.throws(() => decodeEventIndexDocument(badIdx, REAL_INDEX), /indice dictionnaire invalide/);

  // Identité commune incompatible
  const badRun = makeMinimalEventIndexDoc({ run_id: 'OTHER_RUN' });
  assert.throws(() => decodeEventIndexDocument(badRun, REAL_INDEX), /identité commune incompatible/);

  // Ligue non déclarée dans l'index
  const badLeague = makeMinimalEventIndexDoc();
  badLeague.matches.M1.league_slug = 'unknown_league';
  assert.throws(() => decodeEventIndexDocument(badLeague, REAL_INDEX), /ligue non déclarée/);

  // Corruption taille / SHA-256 -> rejet explicite sans fallback silencieux
  const corruptIndex = {
    ...REAL_INDEX,
    documents: {
      ...REAL_INDEX.documents,
      [EVENT_INDEX_PATH]: { ...REAL_INDEX.documents[EVENT_INDEX_PATH], sha256: '0'.repeat(64) }
    }
  };
  const corruptClient = createLightClient(corruptIndex, { fetchFn: makeFileFetch(), cryptoFn: crypto.webcrypto });
  await assert.rejects(() => corruptClient.loadEventIndex(), /SHA-256 incorrect/);
});

// 3. Exhaustivité, cohérence 100%, parité exacte des filtres/compteurs & divergences probabilités sur bundle réel 1.1
await test('Dataset réel 1.1: exhaustivité, cohérence 7 528 événements, parité filtres/compteurs & 23 divergences prob.', async () => {
  const client = createLightClient(REAL_INDEX, { fetchFn: makeFileFetch(), cryptoFn: crypto.webcrypto });

  // A. Résumé léger (aucun chargement de catalogue compact ni de ligue)
  await client.loadMany(['run_summary.json', 'coverage.json']);
  const summaryStats = client.getStats();
  assert.equal(summaryStats.networkRequests, 2);
  assert.equal(summaryStats.loadedPaths.includes(EVENT_INDEX_PATH), false);
  const summaryBytes = summaryStats.bytesTransferred;

  // B. Chargement unique du catalogue compact 1.1
  const eventIndex = await client.loadEventIndex();
  const afterIndexStats = client.getStats();
  assert.equal(REAL_INDEX.documents[EVENT_INDEX_PATH].bytes, 2053375);
  assert.equal(eventIndex.stats.eventCount, 7528);
  assert.equal(eventIndex.stats.matchCount, 59);
  assert.equal(eventIndex.stats.leagueCount, 14);

  // Cache hit sur second appel loadEventIndex (0 requête réseau supplémentaire)
  const reqBefore = afterIndexStats.networkRequests;
  const eventIndex2 = await client.loadEventIndex();
  assert.strictEqual(eventIndex2, eventIndex);
  assert.equal(client.getStats().networkRequests, reqBefore);

  // C. Chargement des documents légers (judgments, discoveries, tickets, lanes)
  const { loaded: lightDocs } = await client.loadMany([
    'catalogues/judgments.json',
    'discoveries.json',
    'tickets.json',
    'catalogues/lanes.json'
  ]);
  const judgments = lightDocs['catalogues/judgments.json'];
  const discoveries = lightDocs['discoveries.json'];
  const tickets = lightDocs['tickets.json'];
  const lanes = lightDocs['catalogues/lanes.json'];
  const ticketIndexes = buildTicketIndexes(tickets, lanes);

  assert.equal(Object.keys(judgments.p1_comparison.events).length, 2958);
  assert.equal(Object.keys(judgments.comparisons).length, 307);
  assert.equal(Object.keys(discoveries.events).length, 1790);

  // 100% des jugements, comparaisons et découvertes résolus sans charger aucune ligue !
  for (const eid of Object.keys(judgments.p1_comparison.events)) {
    assert.ok(eventIndex.eventsById.has(eid), `Jugement absent du catalogue : ${eid}`);
  }
  for (const comp of Object.values(judgments.comparisons)) {
    for (const eid of comp.event_ids) {
      assert.ok(eventIndex.eventsById.has(eid), `Comparaison absente du catalogue : ${eid}`);
    }
  }
  for (const eid of Object.keys(discoveries.events)) {
    assert.ok(eventIndex.eventsById.has(eid), `Découverte absente du catalogue : ${eid}`);
  }

  // Vérification des 23 divergences exactes prediction.probability vs candidate_probability parmi 881 candidats
  let withCandidateProb = 0;
  let probDivergences = 0;
  for (const rec of eventIndex.eventsById.values()) {
    if (typeof rec.candidate_probability === 'number') {
      withCandidateProb += 1;
      if (rec.candidate_probability !== rec.prediction.probability) {
        probDivergences += 1;
      }
    }
  }
  assert.equal(withCandidateProb, 881);
  assert.equal(probDivergences, 23);

  // Vérification buildExactEventHints séparation stricte : ticketLegProbability != prediction.probability
  const hints = buildExactEventHints(judgments, ticketIndexes, REAL_INDEX);
  assert.equal(hints.size, 205);
  for (const h of hints.values()) {
    assert.equal(Object.hasOwn(h, 'probability'), false);
    assert.equal(typeof h.ticketLegProbability, 'number');
  }

  // D. Chargement des 14 ligues détaillées (référence de vérité) pour prouver 100% de cohérence & parité des filtres
  const leaguePaths = getLightLeaguePaths(REAL_INDEX);
  assert.equal(leaguePaths.length, 14);
  const detailedById = new Map();
  const matchNameById = new Map();
  let totalLeagueBytes = 0;

  for (const lp of leaguePaths) {
    totalLeagueBytes += REAL_INDEX.documents[lp].bytes;
    const doc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, lp), 'utf8'));
    for (const m of doc.matches || []) {
      matchNameById.set(m.match_id, m.matchup || m.match_id);
    }
    for (const [eid, ev] of Object.entries(doc.events || {})) {
      const compact = eventIndex.eventsById.get(eid);
      assert.ok(compact, `Événement détaillé absent du catalogue : ${eid}`);
      const check = verifyDetailedEventConsistency(compact, ev, doc);
      assert.equal(check.ok, true, `Divergence sur ${eid}: ${check.mismatches?.join(', ')}`);
      detailedById.set(eid, ev);
    }
  }
  assert.equal(detailedById.size, 7528);

  // E. Matrice de parité exacte des filtres (comparaison des ensembles d'IDs exacts et tris)
  const FIXED_NOW_MS = Date.parse('2026-12-20T14:30:00Z');
  const allIds = [...detailedById.keys()].sort();
  const compactEntries = allIds.map(id => [id, eventIndex.eventsById.get(id)]);
  const detailedEntries = allIds.map(id => [id, detailedById.get(id)]);

  const filterScenarios = [
    { name: 'Familles CORNERS + Scope MATCH_TOTAL', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, families: ['CORNERS'], scopes: ['MATCH_TOTAL'] } },
    { name: 'Probabilité [0.65, 0.85]', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, probMin: 0.65, probMax: 0.85 } },
    { name: 'Python P0 STRONG_SUPPORT + model_support=YES', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, pyTiers: ['STRONG_SUPPORT'], pyModelSupport: 'YES' } },
    { name: 'Python P0 has_counter_signals=YES + has_limitations=YES', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, pyHasCounterSignals: 'YES', pyHasLimitations: 'YES' } },
    { name: 'Python P0 has_counter_signals=NO', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, pyHasCounterSignals: 'NO' } },
    { name: 'IA P1 REVIEWED + SUPPORTED', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, aiCoverages: ['REVIEWED'], aiEffectiveVerdicts: ['SUPPORTED'] } },
    { name: 'Confrontation ANY', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, confrontationMode: 'ANY' } },
    { name: 'Confrontation NUANCE', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, confrontationMode: 'NUANCE' } },
    { name: 'Confrontation CONTEST', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, confrontationMode: 'CONTEST' } },
    { name: 'Confrontation REVISED', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, confrontationMode: 'REVISED' } },
    { name: 'Confrontation NONE', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, confrontationMode: 'NONE' } },
    { name: 'HUB MATCHED + P3 ADMITTED', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, hubLinkStatuses: ['MATCHED'], p3Selection: 'ADMITTED' } },
    { name: 'Voie B (ticketJoin.lanes aligné)', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, lanes: ['b'] } },
    { name: 'Voie C (ticketJoin.lanes aligné)', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, lanes: ['c'] } },
    { name: 'Présence dans un ticket (inTicket=YES)', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, inTicket: 'YES' } },
    { name: 'Découvertes Voie C SELECTED', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, discoveryDecisions: ['SELECTED'] } },
    { name: 'Alternatives line_group=YES + comparisons=YES', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, hasLineGroup: 'YES', hasComparisons: 'YES' } },
    { name: 'LIVE estimé (horloge fixe 2026-12-20T14:30:00Z)', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, liveEstimatedOnly: true } },
    { name: 'Recherche textuelle + Direction OVER', filters: { ...INITIAL_LIGHT_LEAGUE_FILTERS, directions: ['OVER'], search: 'CORNERS' } }
  ];

  const tFilter0 = performance.now();
  for (const sc of filterScenarios) {
    const evalCompact = ([, ev]) =>
      leagueEventPassesFilters(ev, sc.filters, {
        matchName: ev.matchName || '',
        ticketJoin: getEventTicketJoin(ev, ticketIndexes),
        nowMs: FIXED_NOW_MS
      });
    const evalDetailed = ([, ev]) =>
      leagueEventPassesFilters(ev, sc.filters, {
        matchName: matchNameById.get(ev.identity?.match_id) || '',
        ticketJoin: getEventTicketJoin(ev, ticketIndexes),
        nowMs: FIXED_NOW_MS
      });

    const cIds = compactEntries.filter(evalCompact).map(([id]) => id);
    const dIds = detailedEntries.filter(evalDetailed).map(([id]) => id);
    assert.deepEqual(cIds, dIds, `Écart de parité sur scénario "${sc.name}" (compact=${cIds.length}, detailed=${dIds.length})`);
  }
  const tFilter1 = performance.now();

  // Parité exacte des tris (prob_desc, kickoff_asc)
  const cSorted = sortLightLeagueEvents(compactEntries.map(([, e]) => e), 'prob_desc').map(e => e.identity.event_id);
  const dSorted = sortLightLeagueEvents(detailedEntries.map(([, e]) => e), 'prob_desc').map(e => e.identity.event_id);
  assert.deepEqual(cSorted, dSorted);

  // Parité exacte des compteurs prospectifs (what-if)
  const cFamilyCounts = computeAnalyticalWhatIfCounts(
    compactEntries,
    INITIAL_LIGHT_LEAGUE_FILTERS,
    ([, ev], f) => leagueEventPassesFilters(ev, f, { matchName: ev.matchName || '', nowMs: FIXED_NOW_MS }),
    'families',
    ['SHOTS', 'SOT', 'CORNERS', 'THROWS', 'CLASSIC']
  );
  const dFamilyCounts = computeAnalyticalWhatIfCounts(
    detailedEntries,
    INITIAL_LIGHT_LEAGUE_FILTERS,
    ([, ev], f) => leagueEventPassesFilters(ev, f, { matchName: matchNameById.get(ev.identity?.match_id) || '', nowMs: FIXED_NOW_MS }),
    'families',
    ['SHOTS', 'SOT', 'CORNERS', 'THROWS', 'CLASSIC']
  );
  assert.deepEqual(cFamilyCounts, dFamilyCounts);

  // F. Vérification LOADED / UNLOADED sur Jugements et Découvertes avec catalogue compact
  const sampleJudgmentId = Object.keys(judgments.p1_comparison.events)[0];
  const sampleCompact = eventIndex.eventsById.get(sampleJudgmentId);
  const rowCompactOnly = {
    id: sampleJudgmentId,
    ...judgments.p1_comparison.events[sampleJudgmentId],
    event: sampleCompact,
    isLeagueLoaded: false,
    matchName: sampleCompact.matchName
  };
  assert.equal(judgmentRowPassesFilters(rowCompactOnly, { ...INITIAL_LIGHT_JUDGMENT_FILTERS, enrichment: 'UNLOADED' }), true);
  assert.equal(judgmentRowPassesFilters(rowCompactOnly, { ...INITIAL_LIGHT_JUDGMENT_FILTERS, enrichment: 'LOADED' }), false);
  // Et pourtant les filtres globaux (ex: league) fonctionnent immédiatement sur la ligne compacte !
  assert.equal(
    judgmentRowPassesFilters(rowCompactOnly, { ...INITIAL_LIGHT_JUDGMENT_FILTERS, league: sampleCompact.identity.league }),
    true
  );

  const sampleDiscId = Object.keys(discoveries.events)[0];
  const discCompact = eventIndex.eventsById.get(sampleDiscId);
  const discRowCompactOnly = {
    id: sampleDiscId,
    ...discoveries.events[sampleDiscId],
    event: discCompact,
    isLeagueLoaded: false,
    matchName: discCompact.matchName
  };
  assert.equal(discoveryRowPassesFilters(discRowCompactOnly, { ...INITIAL_LIGHT_DISCOVERY_FILTERS, enrichment: 'UNLOADED' }), true);
  assert.equal(discoveryRowPassesFilters(discRowCompactOnly, { ...INITIAL_LIGHT_DISCOVERY_FILTERS, enrichment: 'LOADED' }), false);
  assert.equal(
    discoveryRowPassesFilters(discRowCompactOnly, { ...INITIAL_LIGHT_DISCOVERY_FILTERS, league: discCompact.identity.league }),
    true
  );

  // G. Vérification persistance inter-ligues & isolation des consolidations
  const f1 = { ...INITIAL_LIGHT_LEAGUE_FILTERS, match: 'M1', families: ['CORNERS'], probMin: 0.7, liveEstimatedOnly: true };
  const f2 = preserveLeagueFiltersOnChange(f1, 'leagues/laliga.json', 'leagues/premierleague.json');
  assert.equal(f2.match, '');
  assert.deepEqual(f2.families, ['CORNERS']);
  assert.equal(f2.probMin, 0.7);
  assert.equal(f2.liveEstimatedOnly, true);

  // Affichage des mesures de performance réelles (Node)
  console.log('\n  [Perf réel 1.1]');
  console.log(`    Résumé (2 docs)              : ${(summaryBytes / 1024).toFixed(1)} KB`);
  console.log(`    Catalogue compact (1 doc)    : ${(REAL_INDEX.documents[EVENT_INDEX_PATH].bytes / 1024 / 1024).toFixed(2)} MB (vs ${(totalLeagueBytes / 1024 / 1024).toFixed(2)} MB pour 14 ligues = ${(totalLeagueBytes / REAL_INDEX.documents[EVENT_INDEX_PATH].bytes).toFixed(1)}x plus léger)`);
  console.log(`    Temps décodage catalogue     : ${eventIndex.stats.decodeMs} ms (7 528 événements, 59 matchs, 14 ligues)`);
  console.log(`    Temps 19 scénarios filtrage  : ${(tFilter1 - tFilter0).toFixed(1)} ms (${((tFilter1 - tFilter0) / filterScenarios.length).toFixed(2)} ms/scénario sur 7 528 évts)`);
});

// 4. Réconciliation exacte des tickets publiés vs filtrage Web + traçabilité des probabilités Portefeuille
await test('Réconciliation tickets 883/883 (SINGLE_1: 881, MICRO_2: 2) et probabilités Celtic / PSV+Celtic', async () => {
  const ticketsDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, 'tickets.json'), 'utf8'));
  const eventIndexDoc = JSON.parse(fs.readFileSync(path.join(DATASET_DIR, EVENT_INDEX_PATH), 'utf8'));
  const items = ticketsDoc.items || [];
  const memberships = ticketsDoc.memberships || {};
  const builds = ticketsDoc.builds || {};

  const itemIds = new Set(items.map(t => t.ticket_id));
  const membershipIds = new Set(Object.keys(memberships));
  const buildIds = new Set(Object.values(builds).flat().map(b => b.ticket_id).filter(Boolean));
  const eventSelectedIds = new Set();
  for (const row of Object.values(eventIndexDoc.events || {})) {
    if (Array.isArray(row[37])) row[37].forEach(id => eventSelectedIds.add(id));
  }

  assert.equal(items.length, 883);
  assert.equal(itemIds.size, 883);
  assert.deepEqual([...itemIds].sort(), [...membershipIds].sort());
  assert.deepEqual([...itemIds].sort(), [...buildIds].sort());
  assert.deepEqual([...itemIds].sort(), [...eventSelectedIds].sort());

  // Ventilation par produit
  const byProduct = items.reduce((acc, t) => {
    acc[t.product_code] = (acc[t.product_code] || 0) + 1;
    return acc;
  }, {});
  assert.deepEqual(byProduct, { SINGLE_1: 881, MICRO_2: 2 });

  // 100 % des tickets passent le filtrage Web par défaut (0 omission silencieuse)
  const enriched = items.map((t, idx) => ({ ...t, canonical_index: idx, _lanes: memberships[t.ticket_id] || [] }));
  const filtered = filterLightTickets(enriched, INITIAL_PI_LIGHT_TICKET_FILTERS, { memberships });
  assert.deepEqual([...itemIds].sort(), filtered.map(t => t.ticket_id).sort());

  // Traçabilité exacte des probabilités Celtic & PSV+Celtic
  const celticSingle = items.find(t => t.ticket_id === 'TKTV2_SINGLE_1_c9d26c49343fd239');
  const psvCelticCombo = items.find(t => t.ticket_id === 'TKTV2_MICRO_2_4b1165e208f16944');
  assert.ok(celticSingle && psvCelticCombo);
  assert.equal(celticSingle.legs[0].Prob, 0.7526);
  assert.equal(celticSingle.metrics.mean_leg_model_probability, 0.7526);
  assert.equal(celticSingle.metrics.joint_ticket_probability, 'NOT_AVAILABLE');

  assert.equal(psvCelticCombo.legs[0].Prob, 0.7722);
  assert.equal(psvCelticCombo.legs[1].Prob, 0.7526);
  assert.equal(psvCelticCombo.metrics.mean_leg_model_probability, 0.7624);
  assert.equal(psvCelticCombo.metrics.min_leg_model_probability, 0.7526);
  assert.equal(psvCelticCombo.metrics.joint_ticket_probability, 'NOT_AVAILABLE');
});

console.log(`\nTotal: ${passed} passed`);

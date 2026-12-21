import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  ESTIMATED_LIVE_WINDOW_MINUTES,
  INITIAL_PI_LIGHT_TICKET_FILTERS,
  INITIAL_LIGHT_LEAGUE_FILTERS,
  INITIAL_LIGHT_JUDGMENT_FILTERS,
  INITIAL_LIGHT_DISCOVERY_FILTERS,
  preserveLeagueFiltersOnChange,
  isLightLegLive,
  isLightTicketLive,
  isLightEventLive,
  filterLightTickets,
  computeLightTicketWhatIfCounts,
  buildLightTicketFilterChips,
  countActiveLightTicketFilters,
  leagueEventPassesFilters,
  judgmentRowPassesFilters,
  discoveryRowPassesFilters,
  computeAnalyticalWhatIfCounts,
  buildLightAnalyticalFilterChips,
  countActiveAnalyticalFilters
} from '../src/utils/piLightFilters.js';

let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

console.log('=== PI Light Filters & LIVE Temporal Convention Tests ===');

// Fixtures Tickets (Singles & Combinés multi-voies)
const BASE_KICKOFF = '2026-12-20T18:00:00Z';
const BASE_MS = Date.parse(BASE_KICKOFF);

const TICKETS = [
  {
    ticket_id: 'T_SINGLE_CORNERS',
    product_code: 'SINGLE_1',
    canonical_index: 0,
    _lanes: ['a', 'b'],
    _buildStatuses: [{ lane: 'a', status: 'PROPOSED' }, { lane: 'b', status: 'PROPOSED' }],
    metrics: {
      leg_count: 1,
      mean_leg_model_probability: 0.78,
      min_leg_model_probability: 0.78,
      reference_odds_floor_product: 1.42,
      joint_ticket_probability: 'NOT_AVAILABLE',
      earliest_kickoff_utc: BASE_KICKOFF
    },
    legs: [
      {
        Bet_ID: 'B1',
        League: 'PremierLeague',
        Match: 'Arsenal vs Chelsea',
        Match_ID: 'M1',
        Marche: 'Over 9.5 CORNERS',
        Type: 'PROP_BET',
        Prob: 0.78,
        Cote_Ref: 1.42,
        Date: '2026-12-20',
        kickoff_utc: BASE_KICKOFF,
        live_eligible: true
      }
    ]
  },
  {
    ticket_id: 'T_COMBO_MIXED',
    product_code: 'MICRO_2',
    canonical_index: 1,
    _lanes: ['b', 'c'],
    _buildStatuses: [{ lane: 'b', status: 'PROPOSED' }, { lane: 'c', status: 'REJECTED' }],
    metrics: {
      leg_count: 2,
      mean_leg_model_probability: 0.72,
      min_leg_model_probability: 0.68,
      reference_odds_floor_product: 2.15,
      joint_ticket_probability: 'NOT_AVAILABLE',
      earliest_kickoff_utc: '2026-12-20T16:00:00Z'
    },
    legs: [
      {
        Bet_ID: 'B2',
        League: 'LaLiga',
        Match: 'Barcelona vs Sevilla',
        Match_ID: 'M2',
        Marche: 'Over 24.5 SHOTS',
        Type: 'PROP_BET',
        Prob: 0.76,
        Cote_Ref: 1.45,
        Date: '2026-12-20',
        kickoff_utc: '2026-12-20T16:00:00Z', // 120 min avant BASE_KICKOFF
        live_eligible: true
      },
      {
        Bet_ID: 'B3',
        League: 'PremierLeague',
        Match: 'Liverpool vs Everton',
        Match_ID: 'M3',
        Marche: 'Over 1.5 Liverpool',
        Type: 'TEAM_GOALS',
        Prob: 0.68,
        Cote_Ref: 1.48,
        Date: '2026-12-20',
        kickoff_utc: BASE_KICKOFF, // LIVE à BASE_MS + 30 min
        live_eligible: false
      }
    ]
  },
  {
    ticket_id: 'T_COMBO_BOTH_PL_SOT',
    product_code: 'MICRO_2',
    canonical_index: 2,
    _lanes: ['a'],
    _buildStatuses: [{ lane: 'a', status: 'PROPOSED' }],
    metrics: {
      leg_count: 2,
      mean_leg_model_probability: 0.81,
      min_leg_model_probability: 0.79,
      reference_odds_floor_product: null, // cote absente
      joint_ticket_probability: 'NOT_AVAILABLE',
      earliest_kickoff_utc: '2026-12-20T21:00:00Z'
    },
    legs: [
      {
        Bet_ID: 'B4',
        League: 'PremierLeague',
        Match: 'Man City vs Tottenham',
        Match_ID: 'M4',
        Marche: 'Over 8.5 SOT',
        Type: 'PROP_BET',
        Prob: 0.83,
        Cote_Ref: null,
        Date: '2026-12-20',
        kickoff_utc: '2026-12-20T21:00:00Z',
        live_eligible: true
      },
      {
        Bet_ID: 'B5',
        League: 'PremierLeague',
        Match: 'Newcastle vs Aston Villa',
        Match_ID: 'M5',
        Marche: 'Over 7.5 SOT',
        Type: 'PROP_BET',
        Prob: 0.79,
        Cote_Ref: null,
        Date: '2026-12-20',
        kickoff_utc: '2026-12-20T21:00:00Z',
        live_eligible: true
      }
    ]
  }
];

// 1. Singles & Combinés + Familles & Disciplines statistiques
test('Tickets: structure SINGLES / COMBOS et disciplines statistiques (CORNERS, SHOTS, SOT)', () => {
  const singles = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, structure: 'SINGLES' });
  assert.deepEqual(singles.map(t => t.ticket_id), ['T_SINGLE_CORNERS']);

  const combos = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, structure: 'COMBOS' });
  assert.deepEqual(combos.map(t => t.ticket_id), ['T_COMBO_MIXED', 'T_COMBO_BOTH_PL_SOT']);

  const sotOnly = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, statDisciplines: ['SOT'] });
  assert.deepEqual(sotOnly.map(t => t.ticket_id), ['T_COMBO_BOTH_PL_SOT']);

  const shotsOnly = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, statDisciplines: ['SHOTS'] });
  assert.deepEqual(shotsOnly.map(t => t.ticket_id), ['T_COMBO_MIXED']);
});

// 2. Modes ANY, ALL, AT_LEAST_2 et correspondance sur une MÊME jambe (sans jamais supprimer de jambe)
test('Tickets: correspondance conjointe sur une même jambe + ANY / ALL / AT_LEAST_2 sans mutilation', () => {
  // T_COMBO_MIXED a jambe 1 = LaLiga + SHOTS, jambe 2 = PremierLeague + TEAM_GOALS.
  // Aucune même jambe n'est à la fois PremierLeague ET SHOTS -> doit être EXCLU !
  const crossLegAttempt = filterLightTickets(TICKETS, {
    ...INITIAL_PI_LIGHT_TICKET_FILTERS,
    selectedLeagues: ['PremierLeague'],
    statDisciplines: ['SHOTS'],
    legMatchMode: 'ANY'
  });
  assert.equal(crossLegAttempt.length, 0);

  // Mode ANY sur PremierLeague : les 3 tickets ont au moins 1 jambe PremierLeague
  const plAny = filterLightTickets(TICKETS, {
    ...INITIAL_PI_LIGHT_TICKET_FILTERS,
    selectedLeagues: ['PremierLeague'],
    legMatchMode: 'ANY'
  });
  assert.equal(plAny.length, 3);
  // Vérifie qu'aucune jambe n'a été supprimée du combiné mixte
  assert.equal(plAny.find(t => t.ticket_id === 'T_COMBO_MIXED').legs.length, 2);

  // Mode ALL sur PremierLeague : exclut T_COMBO_MIXED (qui a 1 jambe LaLiga)
  const plAll = filterLightTickets(TICKETS, {
    ...INITIAL_PI_LIGHT_TICKET_FILTERS,
    selectedLeagues: ['PremierLeague'],
    legMatchMode: 'ALL'
  });
  assert.deepEqual(plAll.map(t => t.ticket_id), ['T_SINGLE_CORNERS', 'T_COMBO_BOTH_PL_SOT']);

  // Mode AT_LEAST_2 sur PremierLeague : seul T_COMBO_BOTH_PL_SOT a >= 2 jambes PremierLeague
  const plAtLeast2 = filterLightTickets(TICKETS, {
    ...INITIAL_PI_LIGHT_TICKET_FILTERS,
    selectedLeagues: ['PremierLeague'],
    legMatchMode: 'AT_LEAST_2'
  });
  assert.deepEqual(plAtLeast2.map(t => t.ticket_id), ['T_COMBO_BOTH_PL_SOT']);
});

// 3. Appartenances multi-voies & identité unique + Builder + bornes numériques sur valeurs absentes
test('Tickets: voies A/B/C, multi-voies sans double comptage, Builder et cotes absentes', () => {
  // Sélection multiple voies a + b -> T_SINGLE_CORNERS (a,b) apparaît UNE seule fois
  const lanesAB = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, selectedLanes: ['a', 'b'] });
  assert.equal(lanesAB.length, 3);
  assert.equal(new Set(lanesAB.map(t => t.ticket_id)).size, 3);

  // Multi-voies uniquement (>= 2 voies)
  const multiOnly = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, multiLaneOnly: true });
  assert.deepEqual(multiOnly.map(t => t.ticket_id), ['T_SINGLE_CORNERS', 'T_COMBO_MIXED']);

  // Statut Builder REJECTED
  const rejected = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, selectedBuildStatuses: ['REJECTED'] });
  assert.deepEqual(rejected.map(t => t.ticket_id), ['T_COMBO_MIXED']);

  // Borne minOddsThreshold exclut strictement les tickets dont la cote est absente (null)
  const oddsMin = filterLightTickets(TICKETS, { ...INITIAL_PI_LIGHT_TICKET_FILTERS, minOddsThreshold: 1.4 });
  assert.deepEqual(oddsMin.map(t => t.ticket_id), ['T_SINGLE_CORNERS', 'T_COMBO_MIXED']);
});

// 4. Compteurs dynamiques prospectifs Tickets + pastilles actives
test('Tickets: compteurs prospectifs what-if et pastilles de critères actifs', () => {
  const counts = computeLightTicketWhatIfCounts(
    TICKETS,
    { ...INITIAL_PI_LIGHT_TICKET_FILTERS, structure: 'COMBOS' },
    'selectedLanes',
    ['a', 'b', 'c']
  );
  assert.deepEqual(counts, { a: 1, b: 1, c: 1 });

  const activeFilters = {
    ...INITIAL_PI_LIGHT_TICKET_FILTERS,
    selectedLanes: ['b'],
    multiLaneOnly: true,
    liveEstimatedOnly: true
  };
  assert.equal(countActiveLightTicketFilters(activeFilters), 3);
  const chips = buildLightTicketFilterChips(activeFilters);
  assert.equal(chips.length, 3);
  const afterRemove = chips.find(c => c.id === 'live').remove(activeFilters);
  assert.equal(afterRemove.liveEstimatedOnly, false);
});

// 5. Frontières temporelles LIVE estimé (0–115 min exactement) + politique combiné + fallback date/hours
test('LIVE estimé: frontières strictes [0, 115] min, combiné, fallback et indépendance live_eligible', () => {
  assert.equal(ESTIMATED_LIVE_WINDOW_MINUTES, 115);

  const leg = { kickoff_utc: BASE_KICKOFF, live_eligible: false };
  // -1 minute avant kickoff -> NON LIVE
  assert.equal(isLightLegLive(leg, BASE_MS - 60_000), false);
  // 0 minute exact -> LIVE
  assert.equal(isLightLegLive(leg, BASE_MS), true);
  // 115 minutes exactes -> LIVE
  assert.equal(isLightLegLive(leg, BASE_MS + 115 * 60_000), true);
  // 116 minutes -> NON LIVE
  assert.equal(isLightLegLive(leg, BASE_MS + 116 * 60_000), false);

  // Combiné LIVE si AU MOINS une jambe est LIVE (même si live_eligible === false sur cette jambe)
  const at30Min = BASE_MS + 30 * 60_000;
  assert.equal(isLightTicketLive(TICKETS[0], at30Min), true);
  assert.equal(isLightTicketLive(TICKETS[1], at30Min), true); // jambe 2 en LIVE, jambe 1 finie (150 min)
  assert.equal(isLightTicketLive(TICKETS[2], at30Min), false); // kickoff 3h plus tard

  const liveTickets = filterLightTickets(
    TICKETS,
    { ...INITIAL_PI_LIGHT_TICKET_FILTERS, liveEstimatedOnly: true },
    { nowMs: at30Min }
  );
  assert.deepEqual(liveTickets.map(t => t.ticket_id), ['T_SINGLE_CORNERS', 'T_COMBO_MIXED']);

  // Fallback local date + hours en l'absence de kickoff_utc
  const localKickoff = new Date(2026, 11, 20, 15, 30, 0).getTime();
  assert.equal(isLightLegLive({ Date: '2026-12-20', Heure: '15:30' }, localKickoff + 45 * 60_000), true);
  assert.equal(isLightLegLive({ Date: '2026-12-20', Heure: '15:30' }, localKickoff + 120 * 60_000), false);
});

// Fixtures Événements Analytiques Ligues / Jugements / Découvertes
const EVENTS = [
  {
    identity: {
      event_id: 'E1',
      match_id: 'M1',
      league: 'PremierLeague',
      market: 'TOTAL_CORNERS',
      side: 'MATCH',
      team: null,
      direction: 'OVER',
      line: 9.5
    },
    prediction: {
      probability: 0.74,
      probabilistic_stage: 'V9_B1_POISSON',
      parameter_provenance: 'NATIVE_CAPTURE_V3',
      line_origin: 'EXACT_HALF_LINE'
    },
    analyst_python: {
      qualitative_tier: 'STRONG_SUPPORT',
      model_support: true,
      documented_fragility: false,
      series_directional_conflict: false,
      counter_signals: [],
      limitations: ['lim1']
    },
    analyst_ai: {
      coverage: 'REVIEWED',
      independent: { verdict: 'SUPPORTED' },
      effective_verdict: 'SUPPORTED',
      confrontation: { position: 'NUANCE', revision: null }
    },
    native_path: { link_status: 'MATCHED' },
    native_admission: 'VERIFIED_EXACT_ADMISSION',
    rule_qualification: { status: 'NOT_ESTABLISHED' },
    operational_admission: { status: 'NOT_EVALUATED_BY_P2' },
    admitted: true,
    selected_ticket_ids: ['T_SINGLE_CORNERS'],
    temporal_status: { kickoff_utc: BASE_KICKOFF, live_eligible: true },
    discovery: { decision: 'NOT_REQUESTED' },
    alternatives: { line_group: 'G1', comparisons: ['C1'] }
  },
  {
    identity: {
      event_id: 'E2',
      match_id: 'M2',
      league: 'LaLiga',
      market: 'TEAM_SHOTS',
      side: 'HOME',
      team: 'Barcelona',
      direction: 'UNDER',
      line: 14.5
    },
    prediction: {
      probability: null, // probabilité absente
      probabilistic_stage: 'RAW_INTRINSIC',
      parameter_provenance: 'VERIFIED_PROJECTION',
      line_origin: 'ANCHOR_DERIVED_COUNT_BOUNDARY'
    },
    analyst_python: {
      qualitative_tier: 'CONTRADICTED',
      model_support: false,
      documented_fragility: null, // absent / N.A.
      series_directional_conflict: true,
      counter_signals: ['cs1'],
      limitations: []
    },
    analyst_ai: {
      coverage: 'NOT_REVIEWED',
      independent: null,
      effective_verdict: null,
      confrontation: null
    },
    native_path: { link_status: 'UNESTABLISHED' },
    native_admission: 'NOT_ADMITTED_NATIVELY',
    rule_qualification: { status: 'RISK_REFUSAL_OBSERVED' },
    operational_admission: { status: 'NOT_EVALUATED_BY_P2' },
    admitted: false,
    selected_ticket_ids: [],
    temporal_status: { kickoff_utc: '2026-12-20T22:00:00Z', live_eligible: false },
    discovery: { decision: 'SELECTED' },
    alternatives: { line_group: null, comparisons: [] }
  }
];

// 6. Filtres analytiques indépendants P0 / P1 / P2 / P3 / Voie C / Scopes / Directions / Lignes / Modèle
test('Ligues: indépendance des dimensions P0, P1, Qualification, P3, Voie C, Scopes et Lignes', () => {
  // Scope + direction + ligne
  assert.equal(
    leagueEventPassesFilters(EVENTS[0], {
      ...INITIAL_LIGHT_LEAGUE_FILTERS,
      families: ['CORNERS'],
      scopes: ['MATCH_TOTAL'],
      directions: ['OVER'],
      line: '9.5'
    }),
    true
  );
  assert.equal(
    leagueEventPassesFilters(EVENTS[1], {
      ...INITIAL_LIGHT_LEAGUE_FILTERS,
      families: ['SHOTS'],
      scopes: ['TEAM_HOME'],
      directions: ['UNDER'],
      line: '14.5'
    }),
    true
  );

  // P0 (tier, fragilité ABSENT vs NO, conflit séries)
  assert.equal(leagueEventPassesFilters(EVENTS[0], { ...INITIAL_LIGHT_LEAGUE_FILTERS, pyFragility: 'NO' }), true);
  assert.equal(leagueEventPassesFilters(EVENTS[1], { ...INITIAL_LIGHT_LEAGUE_FILTERS, pyFragility: 'NO' }), false);
  assert.equal(leagueEventPassesFilters(EVENTS[1], { ...INITIAL_LIGHT_LEAGUE_FILTERS, pyFragility: 'ABSENT' }), true);
  assert.equal(leagueEventPassesFilters(EVENTS[1], { ...INITIAL_LIGHT_LEAGUE_FILTERS, pySeriesConflict: 'YES' }), true);

  // P1 (coverage, verdict, confrontation NUANCE)
  assert.equal(
    leagueEventPassesFilters(EVENTS[0], {
      ...INITIAL_LIGHT_LEAGUE_FILTERS,
      aiCoverages: ['REVIEWED'],
      aiEffectiveVerdicts: ['SUPPORTED'],
      confrontationMode: 'NUANCE'
    }),
    true
  );
  assert.equal(
    leagueEventPassesFilters(EVENTS[1], { ...INITIAL_LIGHT_LEAGUE_FILTERS, aiCoverages: ['NOT_REVIEWED'] }),
    true
  );

  // Qualification & P3 & Voie C & Alternatives
  assert.equal(
    leagueEventPassesFilters(EVENTS[0], {
      ...INITIAL_LIGHT_LEAGUE_FILTERS,
      nativeAdmissions: ['VERIFIED_EXACT_ADMISSION'],
      p3Selection: 'ADMITTED',
      hasLineGroup: 'YES',
      hasComparisons: 'YES'
    }),
    true
  );
  assert.equal(
    leagueEventPassesFilters(EVENTS[1], {
      ...INITIAL_LIGHT_LEAGUE_FILTERS,
      ruleQualifications: ['RISK_REFUSAL_OBSERVED'],
      p3Selection: 'NOT_ADMITTED',
      discoveryDecisions: ['SELECTED'],
      hasLineGroup: 'NO'
    }),
    true
  );

  // Probabilité absente exclue dès qu'une borne est posée
  assert.equal(leagueEventPassesFilters(EVENTS[1], { ...INITIAL_LIGHT_LEAGUE_FILTERS, probMin: 0.5 }), false);
  assert.equal(leagueEventPassesFilters(EVENTS[0], { ...INITIAL_LIGHT_LEAGUE_FILTERS, probMin: 0.7, probMax: 0.8 }), true);

  // LIVE estimé sur événement analytique
  assert.equal(isLightEventLive(EVENTS[0], BASE_MS + 60 * 60_000), true);
  assert.equal(isLightEventLive(EVENTS[1], BASE_MS + 60 * 60_000), false);
});

// 7. Jugements & Découvertes : distinction chargé vs non chargé + compteurs prospectifs
test('Jugements & Découvertes: filtrage natif vs ligue chargée et compteurs prospectifs', () => {
  const jRows = [
    { id: 'E1', independent_verdict: 'SUPPORTED', python_tier: 'STRONG_SUPPORT', hub_event_link_status: 'MATCHED', confrontation: EVENTS[0].analyst_ai.confrontation, event: EVENTS[0], matchName: 'Arsenal vs Chelsea' },
    { id: 'E_UNLOADED', independent_verdict: 'CONDITIONAL', python_tier: 'MIXED_OR_FRAGILE', hub_event_link_status: 'UNESTABLISHED', confrontation: null, event: null, matchName: null }
  ];

  // Sans filtre dépendant d'une ligue, les deux passent
  assert.equal(jRows.filter(r => judgmentRowPassesFilters(r, INITIAL_LIGHT_JUDGMENT_FILTERS)).length, 2);

  // Avec filtre dépendant de la ligue (families), l'élément non chargé est proprement exclu
  assert.deepEqual(
    jRows.filter(r => judgmentRowPassesFilters(r, { ...INITIAL_LIGHT_JUDGMENT_FILTERS, families: ['CORNERS'] })).map(r => r.id),
    ['E1']
  );

  // Compteurs what-if sur verdicts Jugements
  const jCounts = computeAnalyticalWhatIfCounts(
    jRows,
    INITIAL_LIGHT_JUDGMENT_FILTERS,
    (row, f) => judgmentRowPassesFilters(row, f),
    'independentVerdicts',
    ['SUPPORTED', 'CONDITIONAL']
  );
  assert.deepEqual(jCounts, { SUPPORTED: 1, CONDITIONAL: 1 });

  // Découvertes Voie C
  const dRows = [
    { id: 'E2', decision: 'SELECTED', policy: 'NATIVE_TOTAL_UNDER_RULES', reasons: [], support: { verdict: 'SUPPORTED' }, event: EVENTS[1], matchName: 'Barcelona vs Sevilla' },
    { id: 'E3', decision: 'REFUSED', policy: 'NATIVE_TOTAL_UNDER_RULES', reasons: ['PI_DISCOVERY_TOTAL_UNDER_RISK_GATE'], support: { verdict: 'CONDITIONAL' }, event: null, matchName: null }
  ];
  assert.deepEqual(
    dRows.filter(r => discoveryRowPassesFilters(r, { ...INITIAL_LIGHT_DISCOVERY_FILTERS, decisions: ['SELECTED'] })).map(r => r.id),
    ['E2']
  );
  assert.deepEqual(
    dRows.filter(r => discoveryRowPassesFilters(r, { ...INITIAL_LIGHT_DISCOVERY_FILTERS, reasons: ['PI_DISCOVERY_TOTAL_UNDER_RISK_GATE'] })).map(r => r.id),
    ['E3']
  );

  // Pastilles actives analytiques
  const f = { ...INITIAL_LIGHT_LEAGUE_FILTERS, families: ['CORNERS'], p3Selection: 'ADMITTED', liveEstimatedOnly: true };
  assert.equal(countActiveAnalyticalFilters(f, INITIAL_LIGHT_LEAGUE_FILTERS), 3);
  assert.equal(buildLightAnalyticalFilterChips(f).length, 3);
});

// 8. Persistance des filtres lors du changement de ligue (navigation 3 ligues, match, absences, reset manuel)
test('Persistance inter-ligues: conserve tous les critères analytiques et ajuste uniquement match', () => {
  const richFilters = {
    ...INITIAL_LIGHT_LEAGUE_FILTERS,
    match: 'M1',
    families: ['CORNERS'],
    scopes: ['MATCH_TOTAL'],
    markets: ['TOTAL_CORNERS'],
    team: 'Arsenal',
    directions: ['OVER'],
    line: '9.5',
    probMin: 0.65,
    probMax: 0.9,
    pyTiers: ['STRONG_SUPPORT'],
    pyModelSupport: 'YES',
    pyFragility: 'NO',
    pySeriesConflict: 'NO',
    aiCoverages: ['REVIEWED'],
    aiIndependentVerdicts: ['SUPPORTED'],
    aiEffectiveVerdicts: ['SUPPORTED'],
    confrontationMode: 'NUANCE',
    hubLinkStatuses: ['MATCHED'],
    nativeAdmissions: ['VERIFIED_EXACT_ADMISSION'],
    p3Selection: 'ADMITTED',
    lanes: ['a'],
    inTicket: 'YES',
    liveEligible: 'YES',
    discoveryDecisions: ['NOT_REQUESTED'],
    hasLineGroup: 'YES',
    hasComparisons: 'YES',
    probabilisticStages: ['V9_B1_POISSON'],
    parameterProvenances: ['NATIVE_CAPTURE_V3'],
    lineOrigins: ['EXACT_HALF_LINE'],
    liveEstimatedOnly: true,
    search: 'Arsenal',
    sortBy: 'kickoff_asc'
  };

  // Re-sélection de la même ligue : aucune altération, match inclus
  const sameLeague = preserveLeagueFiltersOnChange(richFilters, 'leagues/premierleague.json', 'leagues/premierleague.json');
  assert.strictEqual(sameLeague, richFilters);
  assert.equal(sameLeague.match, 'M1');

  // Navigation sur 3 ligues successives : PremierLeague -> LaLiga -> Bundesliga
  const afterLeagueB = preserveLeagueFiltersOnChange(richFilters, 'leagues/laliga.json', 'leagues/premierleague.json');
  assert.equal(afterLeagueB.match, ''); // seul critère lié à l'ancienne ligue remis à zéro
  // Tous les autres critères analytiques doivent rester strictement intacts
  for (const key of Object.keys(richFilters)) {
    if (key === 'match') continue;
    assert.deepEqual(afterLeagueB[key], richFilters[key], `Critère ${key} perdu au passage sur LaLiga`);
  }

  const afterLeagueC = preserveLeagueFiltersOnChange(afterLeagueB, 'leagues/bundesliga.json', 'leagues/laliga.json');
  assert.strictEqual(afterLeagueC, afterLeagueB); // aucune réinitialisation inutile si match est déjà ''
  assert.equal(afterLeagueC.probMin, 0.65);
  assert.equal(afterLeagueC.probMax, 0.9);
  assert.deepEqual(afterLeagueC.pyTiers, ['STRONG_SUPPORT']);
  assert.deepEqual(afterLeagueC.aiEffectiveVerdicts, ['SUPPORTED']);
  assert.equal(afterLeagueC.liveEstimatedOnly, true);
  assert.equal(afterLeagueC.sortBy, 'kickoff_asc');

  // Filtre absent de la nouvelle ligue : conservé actif et renvoie 0 résultat (sans suppression silencieuse)
  const absentResult = [EVENTS[1]].filter(ev =>
    leagueEventPassesFilters(ev, { ...INITIAL_LIGHT_LEAGUE_FILTERS, families: ['CORNERS'], line: '9.5', liveEstimatedOnly: true }, { nowMs: BASE_MS + 30 * 60_000 })
  );
  assert.equal(absentResult.length, 0);

  // Suppression individuelle via pastille active : ne retire que le critère ciblé
  const chips = buildLightAnalyticalFilterChips(afterLeagueC);
  const probMinChip = chips.find(c => c.id === 'prob-min');
  assert.ok(probMinChip);
  const withoutProbMin = probMinChip.remove(afterLeagueC);
  assert.equal(withoutProbMin.probMin, null);
  assert.equal(withoutProbMin.probMax, 0.9);
  assert.equal(withoutProbMin.liveEstimatedOnly, true);
  assert.deepEqual(withoutProbMin.families, ['CORNERS']);

  // Réinitialisation volontaire
  const resetFilters = { ...INITIAL_LIGHT_LEAGUE_FILTERS };
  assert.equal(countActiveAnalyticalFilters(resetFilters, INITIAL_LIGHT_LEAGUE_FILTERS), 0);
});

// 9. Vérification statique anti-régression sur les handlers de changement de ligue + async
test('PredictionLightView: aucune réinitialisation automatique ni référence obsolète INITIAL_LEAGUE_FILTERS', () => {
  const src = fs.readFileSync('src/components/predictionIntelligence/PredictionLightView.jsx', 'utf8');
  assert.equal(src.includes('INITIAL_LEAGUE_FILTERS'), false, 'Référence obsolète INITIAL_LEAGUE_FILTERS détectée');

  // Vérifie que les 3 handlers utilisent preserveLeagueFiltersOnChange
  const calls = src.match(/preserveLeagueFiltersOnChange\(/g) || [];
  assert.ok(calls.length >= 3, `Attendu >= 3 appels à preserveLeagueFiltersOnChange, trouvé ${calls.length}`);

  // Vérifie qu'aucune fonction async de chargement ne modifie les filtres
  const loadDocsBlock = src.slice(src.indexOf('const loadDocuments ='), src.indexOf('const handleLeagueLoadedFromInspector'));
  assert.equal(loadDocsBlock.includes('setLeagueFilters'), false);
  assert.equal(loadDocsBlock.includes('setJudgmentFilters'), false);
  assert.equal(loadDocsBlock.includes('setTicketFilters'), false);
  assert.equal(loadDocsBlock.includes('setDiscoveryFilters'), false);

  // Vérifie que les états des 4 vues sont indépendants
  assert.match(src, /const \[leagueFilters, setLeagueFilters\] = useState\(INITIAL_LIGHT_LEAGUE_FILTERS\)/);
  assert.match(src, /const \[judgmentFilters, setJudgmentFilters\] = useState\(INITIAL_LIGHT_JUDGMENT_FILTERS\)/);
  assert.match(src, /const \[ticketFilters, setTicketFilters\] = useState\(INITIAL_PI_LIGHT_TICKET_FILTERS\)/);
  assert.match(src, /const \[discoveryFilters, setDiscoveryFilters\] = useState\(INITIAL_LIGHT_DISCOVERY_FILTERS\)/);
});

// 10. Simulation de réponses asynchrones hors-ordre lors d'un changement rapide de ligues
test('Chargement asynchrone: conservation intégrale des filtres sur résolutions hors-ordre', async () => {
  let activeFilters = {
    ...INITIAL_LIGHT_LEAGUE_FILTERS,
    families: ['CORNERS'],
    probMin: 0.7,
    pyTiers: ['STRONG_SUPPORT'],
    aiEffectiveVerdicts: ['SUPPORTED'],
    liveEstimatedOnly: true,
    match: 'M1'
  };

  // Utilisateur passe rapidement de League A -> League B -> League C avec des critères actifs
  activeFilters = preserveLeagueFiltersOnChange(activeFilters, 'leagues/b.json', 'leagues/a.json');
  activeFilters = preserveLeagueFiltersOnChange(activeFilters, 'leagues/c.json', 'leagues/b.json');

  // Réponses asynchrones : C arrive avant B (hors-ordre)
  const [resC, resB] = await Promise.all([
    new Promise(r => setTimeout(() => r({ league: 'C', events: [EVENTS[0]] }), 10)),
    new Promise(r => setTimeout(() => r({ league: 'B', events: [EVENTS[1]] }), 30))
  ]);

  // Les filtres restent strictement ceux choisis par l'utilisateur
  assert.equal(activeFilters.match, '');
  assert.deepEqual(activeFilters.families, ['CORNERS']);
  assert.equal(activeFilters.probMin, 0.7);
  assert.deepEqual(activeFilters.pyTiers, ['STRONG_SUPPORT']);
  assert.deepEqual(activeFilters.aiEffectiveVerdicts, ['SUPPORTED']);
  assert.equal(activeFilters.liveEstimatedOnly, true);

  // Application sur les événements de la ligue active (C) et de la ligue B (0 résultat)
  assert.equal(resC.events.filter(ev => leagueEventPassesFilters(ev, activeFilters, { nowMs: BASE_MS + 30 * 60_000 })).length, 1);
  assert.equal(resB.events.filter(ev => leagueEventPassesFilters(ev, activeFilters, { nowMs: BASE_MS + 30 * 60_000 })).length, 0);
});

console.log(`\nTotal: ${passed} passed`);

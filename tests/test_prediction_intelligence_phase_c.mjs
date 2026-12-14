import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildCanonicalMatchRegistry,
  resolveCanonicalMatchIdentity,
  sortCoverageMatchesExpertFirst,
  filterCoverageMatches,
  normalizeTicketV2Leg,
  buildBcTicketViewModel,
  buildPortfolioViewModel
} from '../src/utils/predictionIntelligenceExpertModels.js';
import {
  formatDiscoveryAdmissionLabel,
  formatDiscoveryReasonLabel,
  formatExpertConfrontationLabel,
  formatPlainProbabilityPercent,
  formatUtcShortDateTime,
  getPortfolioFamilyLabel,
  sortReviewJudgmentsBySignal
} from '../src/utils/predictionIntelligencePresentation.js';

const PI_ROOT = path.resolve(process.cwd(), 'public/data/titanium_v2/prediction_intelligence');
const TICKETS_ROOT = path.resolve(process.cwd(), 'public/data/titanium_v2/tickets');

function readJson(fullPath) {
  return JSON.parse(fs.readFileSync(fullPath, 'utf8'));
}

let passed = 0;
let failed = 0;

function runTest(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`PASS: ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL: ${name}`);
    console.error(err);
  }
}

const realIndex = readJson(path.join(PI_ROOT, 'index.json'));
const realSummary = readJson(path.join(PI_ROOT, 'run_summary.json'));
const realCoverage = readJson(path.join(PI_ROOT, 'coverage.json'));
const realTickets = readJson(path.join(PI_ROOT, 'tickets.json'));
const realPortfolio = readJson(path.join(PI_ROOT, 'portfolio.json'));
const realSealed = readJson(path.join(PI_ROOT, 'catalogues/sealed_reviews.json'));

// 1. Résolution canonique exacte sur les données réelles + rejet de toute reconstruction approximative + collisions
runTest('1. Canonical match registry resolves real coverage matches with zero collisions and explicit missing/collision states', () => {
  const registry = buildCanonicalMatchRegistry({
    indexPayload: realIndex,
    summaryPayload: realSummary,
    ticketsDoc: realTickets
  });

  assert.equal(registry.collisions.length, 0);
  for (const m of realCoverage.matches) {
    const id = resolveCanonicalMatchIdentity(registry, m.match_id, m.league_slug);
    assert.equal(id.status, 'RESOLVED', `Expected canonical resolution for ${m.match_id}`);
    assert.ok(id.matchup && id.matchup.includes(' vs '), `Expected canonical matchup for ${m.match_id}, got ${id.matchup}`);
    assert.ok(id.homeTeam.length > 0 && id.awayTeam.length > 0);
    assert.ok(id.league && id.league.length > 0);
  }

  // Correspondance manquante : ne jamais reconstruire en découpant match_id
  const missing = resolveCanonicalMatchIdentity(registry, '20261215_TEAMALPHA_TEAMBETA', 'ligue1');
  assert.equal(missing.status, 'UNRESOLVED');
  assert.equal(missing.matchup, null);
  assert.equal(missing.homeTeam, '');
  assert.equal(missing.awayTeam, '');
  assert.equal(missing.matchId, '20261215_TEAMALPHA_TEAMBETA');

  // Collision explicite entre deux sources divergentes
  const collidingReg = buildCanonicalMatchRegistry({
    summaryPayload: {
      well_supported_candidates: [
        { match_id: 'M_COLLIDE', matchup: 'Team A vs Team B', league: 'Ligue1' }
      ]
    },
    ticketsDoc: {
      bc_tickets: [
        {
          ticket_id: 'T1',
          ticket: {
            legs: [{ Match_ID: 'M_COLLIDE', Match: 'Team X vs Team Y', League: 'Ligue1' }]
          }
        }
      ]
    }
  });
  assert.equal(collidingReg.collisions.length, 1);
  const col = resolveCanonicalMatchIdentity(collidingReg, 'M_COLLIDE');
  assert.equal(col.status, 'AMBIGUOUS_COLLISION');
  assert.equal(col.matchup, null);
  assert.deepEqual(col.conflictingMatchups, ['Team A vs Team B', 'Team X vs Team Y']);
});

// 2. Tri par défaut Campagne Experte (expertisés en premier) & recherche par nom résolu
runTest('2. Expert Campaign default sort places expertized matches first and filters by resolved team name', () => {
  const registry = buildCanonicalMatchRegistry({
    indexPayload: realIndex,
    summaryPayload: realSummary,
    ticketsDoc: realTickets
  });

  const sorted = sortCoverageMatchesExpertFirst(realCoverage.matches, registry);
  assert.equal(sorted.length, realCoverage.matches.length);

  const composedCount = realCoverage.counts.composed_in_generations;
  const sealedNotCompCount = realCoverage.counts.sealed_not_composed;
  const expertCount = composedCount + sealedNotCompCount;

  // Les N premiers sont COMPOSED, suivis des M SEALED_NOT_COMPOSED
  for (let i = 0; i < composedCount; i += 1) {
    assert.equal(sorted[i].status, 'COMPOSED');
  }
  for (let i = composedCount; i < expertCount; i += 1) {
    assert.equal(sorted[i].status, 'SEALED_NOT_COMPOSED');
  }

  // Filtre pseudo-statut EXPERT_REVIEWED
  const expertOnly = filterCoverageMatches(realCoverage.matches, {
    status: 'EXPERT_REVIEWED',
    matchRegistry: registry
  });
  assert.equal(expertOnly.length, expertCount);

  // Recherche par nom canonique d'équipe (espacé)
  const byTeam = filterCoverageMatches(realCoverage.matches, {
    query: 'Yokohama F. Marinos',
    matchRegistry: registry
  });
  assert.equal(byTeam.length, 1);
  assert.equal(byTeam[0].match_id, '20261212_YOKOHAMAFMARINOS_VVARENNAGASAKI');
});

// 3. Mapping natif TicketV2 sur les jambes B/C réelles de tickets.json
runTest('3. TicketV2 native leg mapping fixes B/C legs on real tickets.json without distorting values', () => {
  const registry = buildCanonicalMatchRegistry({
    indexPayload: realIndex,
    summaryPayload: realSummary,
    ticketsDoc: realTickets
  });

  assert.ok(realTickets.bc_tickets.length > 0);
  for (const entry of realTickets.bc_tickets) {
    const vm = buildBcTicketViewModel(entry);
    assert.equal(vm.authority, 'LOCAL_PROPOSALS_ONLY');
    assert.equal(vm.decisionAuthority, 'NONE');
    assert.equal(vm.automaticallyExecutable, false);
    assert.equal(vm.product, entry.ticket.product_code);
    assert.equal(vm.strategyCode, entry.ticket.strategy_code);

    for (const rawLeg of vm.legs) {
      const norm = normalizeTicketV2Leg(rawLeg, registry);
      assert.equal(norm.schemaKind, 'TICKET_V2_TEAM_STAT');
      assert.equal(norm.isIncomplete, false);
      assert.equal(norm.matchup, rawLeg.Match);
      assert.equal(norm.matchId, rawLeg.Match_ID);
      assert.equal(norm.league, rawLeg.League);
      assert.equal(norm.betId, rawLeg.Bet_ID);
      assert.equal(norm.marketCode, rawLeg.team_stat.market_type);
      assert.equal(norm.side, rawLeg.team_stat.team_side);
      assert.equal(norm.direction, rawLeg.team_stat.direction);
      assert.equal(norm.line, rawLeg.team_stat.line);
      assert.equal(norm.team, rawLeg.team_stat.team);
      assert.equal(norm.probability, rawLeg.Prob);
      assert.equal(norm.probabilityUnit, 'RATIO_0_1');
      assert.equal(norm.referenceOdds, rawLeg.Cote_Ref);
      assert.equal(norm.liveEligible, rawLeg.live_eligible);
      assert.equal(norm.superSignal, rawLeg.Super_Signal);
      assert.equal(norm.validationOnly, rawLeg.team_stat.validation_only);
      assert.ok(norm.marketLabel && norm.marketLabel !== 'Marché');
      assert.ok(norm.selectionSummary && !norm.selectionSummary.includes('( )'));
      assert.match(formatPlainProbabilityPercent(norm.probability), /^\d+\.\d %$/);
    }
  }
});

// 4. Compatibilité toutes familles TicketV2 (y compris sans team_stat) sur les exports réels
runTest('4. TicketV2 leg mapping handles non-team_stat families cleanly (PROP_BET, H2H_PROP, TEAM_GOALS, CLASSIQUE_*, CONTRARIEN)', () => {
  const assembledPath = path.join(TICKETS_ROOT, 'TICKETS_ASSEMBLES.json');
  assert.equal(fs.existsSync(assembledPath), true, 'Expected TICKETS_ASSEMBLES.json in dataset');
  const assembled = readJson(assembledPath);

  const collectedLegs = [];
  const walk = (obj) => {
    if (!obj || typeof obj !== 'object') return;
    if (Array.isArray(obj.legs)) collectedLegs.push(...obj.legs);
    for (const v of Object.values(obj)) {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') walk(v);
    }
  };
  walk(assembled);

  const sampleByType = new Map();
  for (const leg of collectedLegs) {
    if (leg?.Type && !sampleByType.has(leg.Type)) {
      sampleByType.set(leg.Type, leg);
    }
  }

  for (const expectedType of ['TEAM_STAT', 'PROP_BET', 'H2H_PROP', 'TEAM_GOALS', 'CLASSIQUE_BUTS', 'CLASSIQUE_1X2', 'CONTRARIEN']) {
    const rawLeg = sampleByType.get(expectedType);
    assert.ok(rawLeg, `Expected sample leg for Type=${expectedType}`);
    const norm = normalizeTicketV2Leg(rawLeg);
    assert.equal(norm.isIncomplete, false, `Leg for ${expectedType} should not be incomplete`);
    assert.equal(norm.matchup, rawLeg.Match);
    assert.equal(norm.matchId, rawLeg.Match_ID);
    assert.equal(norm.betId, rawLeg.Bet_ID);
    assert.equal(norm.probability, rawLeg.Prob);
    assert.equal(norm.referenceOdds, rawLeg.Cote_Ref);
    assert.ok(norm.marketLabel && norm.marketLabel.length > 0);
    if (expectedType !== 'TEAM_STAT') {
      assert.equal(norm.hasTeamStat, false);
      assert.equal(norm.schemaKind, 'TICKET_V2_GENERAL');
      assert.equal(norm.rawMarket, rawLeg.Marche);
    } else {
      assert.equal(norm.hasTeamStat, true);
      assert.equal(norm.schemaKind, 'TICKET_V2_TEAM_STAT');
    }
  }
});

// 5. Préservation stricte des valeurs absentes, null, false, true, 0 et format legacy
runTest('5. Strict preservation of absent, null, false, true, 0, out-of-range probability and legacy schema', () => {
  // Absent vs null vs 0 vs false vs true
  const edgeLeg = {
    Match_ID: '20261213_EDGE_TEST',
    Marche: 'Over 0.5 Goals',
    Prob: 0,
    Cote_Ref: null,
    live_eligible: false,
    Super_Signal: true,
    team_stat: {
      market_type: 'TEAM_SOT',
      team_side: 'AWAY',
      direction: 'OVER',
      line: 0,
      team: 'Edge FC',
      validation_only: true
    }
  };
  const normEdge = normalizeTicketV2Leg(edgeLeg);
  assert.equal(normEdge.matchup, null);
  assert.equal(normEdge.matchIdentityStatus, 'UNRESOLVED');
  assert.equal(normEdge.line, 0);
  assert.equal(normEdge.selectionSummary, 'AWAY OVER 0');
  assert.equal(normEdge.probability, 0);
  assert.equal(normEdge.probabilityUnit, 'RATIO_0_1');
  assert.equal(normEdge.referenceOdds, null);
  assert.equal(normEdge.liveEligible, false);
  assert.equal(normEdge.superSignal, true);
  assert.equal(normEdge.validationOnly, true);

  // Prob absente vs null vs hors [0, 1]
  const absentProb = normalizeTicketV2Leg({ Marche: 'BTTS' });
  assert.equal(absentProb.probability, undefined);
  assert.equal(absentProb.probabilityUnit, 'ABSENT');
  assert.equal(absentProb.referenceOdds, undefined);

  const nullProb = normalizeTicketV2Leg({ Marche: 'BTTS', Prob: null });
  assert.equal(nullProb.probability, null);
  assert.equal(nullProb.probabilityUnit, 'NULL');

  const pctProb = normalizeTicketV2Leg({ Marche: 'BTTS', Prob: 79.5 });
  assert.equal(pctProb.probability, 79.5);
  assert.equal(pctProb.probabilityUnit, 'OUT_OF_UNIT_RANGE');

  // Jambe vide : état incomplet explicite, aucun "Marché ( )"
  const emptyLeg = normalizeTicketV2Leg({});
  assert.equal(emptyLeg.isIncomplete, true);
  assert.equal(emptyLeg.marketLabel, null);
  assert.equal(emptyLeg.selectionSummary, null);

  // Compatibilité legacy lowercase
  const legacyLeg = normalizeTicketV2Leg({
    match_id: 'M1',
    market: 'TOTAL_CORNERS',
    side: 'MATCH',
    direction: 'OVER',
    line: 9.5,
    model_probability: 0.76,
    bet_id: 'B1',
    reference_odds: 1.55
  });
  assert.equal(legacyLeg.schemaKind, 'LEGACY_LOWERCASE');
  assert.equal(legacyLeg.marketLabel, 'Total Corners');
  assert.equal(legacyLeg.selectionSummary, 'MATCH OVER 9.5');
  assert.equal(legacyLeg.probability, 0.76);
  assert.equal(legacyLeg.referenceOdds, 1.55);
  assert.equal(legacyLeg.betId, 'B1');
});

// 6. Portefeuille, tri de revue experte, format UTC et garde opt-in Catalogue C
runTest('6. Portfolio authority/denominators, review signal sort, UTC formatting and Catalogue C opt-in guard', () => {
  const portVm = buildPortfolioViewModel(realPortfolio);
  assert.equal(portVm.decisionAuthority, 'NONE');
  assert.equal(portVm.crossWave.status, 'NOT_CHAINED');
  assert.equal(portVm.generations[0].policyVerdict, 'UNCONFIGURED');
  assert.equal(portVm.generations[0].isValidIntegrity, true);
  assert.equal(portVm.generations[1].policyVerdict, 'NOT_EVALUABLE');
  assert.equal(portVm.generations[1].isValidIntegrity, null);
  assert.equal(
    portVm.generations[0].metrics.portfolioLegInstanceCount,
    realPortfolio.per_generation_assessments[0].assessment.metrics.portfolio_leg_instance_count
  );

  // Libellés lisibles préservant les codes natifs
  assert.equal(getPortfolioFamilyLabel('TSTAT'), 'Team Statistics (TSTAT)');
  assert.equal(getPortfolioFamilyLabel('PTOT'), 'Prop Totaux (PTOT)');
  assert.equal(getPortfolioFamilyLabel('CUSTOM_CODE'), 'CUSTOM_CODE');

  // Formatage UTC compact sans reconstruction si absent
  assert.equal(formatUtcShortDateTime('2026-12-13T05:00:00Z'), '13 déc. · 05:00 UTC');
  assert.equal(formatUtcShortDateTime(null), null);
  assert.equal(formatUtcShortDateTime('invalid'), null);

  // Tri signal revue experte préserve tous les jugements sans altération
  if (realSealed.reviews.length > 0) {
    const rev = realSealed.reviews[0];
    const sortedJudgments = sortReviewJudgmentsBySignal(rev.judgments);
    assert.equal(sortedJudgments.length, rev.judgments.length);
    const hasStrong = rev.judgments.some((j) => j.support === 'STRONG_SUPPORT');
    if (hasStrong) {
      assert.equal(sortedJudgments[0].support, 'STRONG_SUPPORT');
    }
  }

  // Garde opt-in Catalogue C : aucun chargement automatique dans TicketIntelligenceView ni PredictionIntelligenceView
  const ticketViewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/predictionIntelligence/TicketIntelligenceView.jsx'),
    'utf8'
  );
  assert.equal(/if\s*\(\s*tabId\s*===\s*'catalogue_c'/.test(ticketViewSrc), false, 'Catalogue C must never auto-load on tab switch');
  assert.equal(ticketViewSrc.includes('requireExplicitOptIn'), true, 'Catalogue C must keep explicit opt-in');

  const piViewSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/predictionIntelligence/PredictionIntelligenceView.jsx'),
    'utf8'
  );
  // Vérifier qu'aucun useEffect n'appelle loadArtifact('catalogue_c')
  const effectMatches = piViewSrc.match(/useEffect\([\s\S]*?\}, \[[\s\S]*?\]\);/g) || [];
  for (const eff of effectMatches) {
    assert.equal(eff.includes("loadArtifact('catalogue_c')"), false, 'Catalogue C must never auto-load in useEffect');
  }

  // Phase D — Libellés présentationnels N1-N3 (codes natifs préservés en N4) & harmonisation logos sans chevauchement
  assert.equal(formatDiscoveryAdmissionLabel('NO_DISCOVERY_ADMISSION'), 'Aucune admission C');
  assert.equal(formatDiscoveryAdmissionLabel(null), 'Aucune admission C');
  assert.notEqual(formatDiscoveryAdmissionLabel('NO_DISCOVERY_ADMISSION'), formatDiscoveryAdmissionLabel('REFUSED'));
  assert.equal(formatDiscoveryAdmissionLabel('QUALIFIED'), 'QUALIFIED · Abstention');
  assert.equal(formatExpertConfrontationLabel('PREFERS_ALTERNATIVE'), 'Préfère une alternative');
  assert.equal(formatExpertConfrontationLabel('NOT_REVIEWED'), 'Non revu');
  assert.equal(formatDiscoveryReasonLabel('DIRECTIONAL_CONFLICT'), 'Conflit directionnel');

  const phaseDViews = [
    'ExpertCampaignView.jsx',
    'ExpertReviewDrawer.jsx',
    'TicketIntelligenceView.jsx',
    'CatalogueExplorerPanel.jsx',
    'PortfolioIntelligenceView.jsx'
  ];
  for (const file of phaseDViews) {
    const src = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/predictionIntelligence', file),
      'utf8'
    );
    assert.equal(src.includes('-space-x-'), false, `${file} must not use negative spacing on team logos`);
  }

  // Phase D Final Refinement — Géométrie rectangulaire (.pi-filter-chip) & 6 domaines Filtres avancés
  const piThemeSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/predictionIntelligence/piTheme.css'),
    'utf8'
  );
  assert.match(piThemeSrc, /\.pi-terminal \.pi-filter-chip\s*\{[\s\S]*?border-radius:\s*4px;/);
  const advDrawerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/predictionIntelligence/PredictionAdvancedFiltersDrawer.jsx'),
    'utf8'
  );
  for (const domId of ['probabilities', 'support', 'series', 'model', 'postInference', 'restrictions']) {
    assert.ok(advDrawerSrc.includes(`id: '${domId}'`), `Advanced drawer must expose domain ${domId}`);
  }
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);

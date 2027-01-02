import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  annotationsMatchFilters,
  classifyConclusionStance,
  CTSO_INITIAL_FILTERS,
  describeActiveFilterEntries,
  describeActiveFilters,
  extractCoreJusticePerformance,
  extractCoreSupplementalContext,
  extractCtsoMatchTacticalProfile,
  extractPiMatchRankingContext,
  filterCtsoKnowledgeRows,
  filterCtsoMatches,
  filterCtsoSelectionRows,
  formatJusticePositionDiffTag,
  formatNativeCatalogLabel,
  getMatchFilterReasons,
  indexCtsoLeagueDocument,
  resolveCtsoNativeFavorite,
  resolveMatchEloContext,
} from '../src/utils/ctsoIntelligenceSelectors.js';

const CTSO_DIR = path.resolve('public/data/titanium_v2/ctso');
const INDEX = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'index.json'), 'utf8'));

const indexedLeagues = Object.keys(INDEX.documents)
  .sort()
  .map(rel => {
    const doc = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, rel), 'utf8'));
    return indexCtsoLeagueDocument(doc, rel);
  });

const allMatches = indexedLeagues.flatMap(l => l.matchesList);
const allKnowledge = indexedLeagues.flatMap(l => l.knowledgeRows);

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

console.log('=== WEB-025 CTSO Selectors & Filters Tests ===');

test('Indexation exacte des 5 ligues Week-05 (sans mutation ni perte)', () => {
  assert.equal(allMatches.length, 34);
  const reserves = allMatches.filter(m => m.selectionStatus === 'RESERVE');
  assert.equal(reserves.length, 3);
  assert.equal(allMatches.reduce((a, m) => a + m.expertisedTotal, 0), 171);
  assert.equal(allKnowledge.length, 449);
  assert.equal(allKnowledge.filter(r => !r.isAnnotated).length, 4);
  assert.equal(allKnowledge.filter(r => r.isAnnotated).length, 445);
});

test('Valeurs natives préservées à l’identique (zéro recalcul)', () => {
  const pl = indexedLeagues.find(l => l.league === 'PremierLeague');
  const mu = pl.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
  const rawMu = pl.doc.matches['20261230_MANCHESTERUNITED_SUNDERLANDAFC'];
  assert.equal(mu.raw.sporting_1x2.value.probabilities.PROB_1, rawMu.sporting_1x2.value.probabilities.PROB_1);
  assert.equal(mu.raw.comparisons.rating_pre_match.home_minus_away, 18.21);
  assert.equal(mu.familiesByCode.THROWS.native_dominance.status, 'NOT_PRODUCED');
  assert.equal(mu.familiesByCode.THROWS.scopes.H2H.native_status, 'NOT_PRODUCED');
});

test('Filtres par défaut préservent les 4 non-annotés, les 3 RESERVE et les abstentions', () => {
  assert.equal(filterCtsoMatches(allMatches, CTSO_INITIAL_FILTERS).length, 34);
  const rows = filterCtsoKnowledgeRows(allKnowledge, CTSO_INITIAL_FILTERS);
  assert.equal(rows.length, 449);
  assert.equal(rows.filter(r => !r.isAnnotated).length, 4);
  assert.ok(rows.some(r => r.isAbstention));
});

test('Filtres combinables (famille, scope, phénomène, qualification, relation, profondeur, Series)', () => {
  const domContredite = filterCtsoKnowledgeRows(allKnowledge, { qualification: 'dominance_contredite' });
  assert.ok(domContredite.length >= 3);
  assert.ok(domContredite.some(r => r.matchId === '20261229_MILLWALLFC_PORTSMOUTHFC'));

  const altRows = filterCtsoKnowledgeRows(allKnowledge, { relation: 'alternative' });
  assert.ok(altRows.length >= 1);
  assert.ok(altRows.every(r => r.relations.has('alternative')));

  const equivRows = filterCtsoKnowledgeRows(allKnowledge, { relation: 'equivalence' });
  assert.ok(equivRows.length >= 1);

  const l2Throws = filterCtsoKnowledgeRows(allKnowledge, { family: 'THROWS', expertiseScope: 'WITHOUT_EXPERTISE' });
  assert.ok(l2Throws.length >= 1);
  assert.ok(l2Throws.every(r => r.family === 'THROWS' && !r.expressionId));

  const reserveMatches = filterCtsoMatches(allMatches, { selectionStatus: 'RESERVE' });
  assert.equal(reserveMatches.length, 3);

  const qualifiedNoTrend = filterCtsoKnowledgeRows(allKnowledge, {
    seriesStatus: 'QUALIFIED',
    seriesChange: 'nuancé',
  });
  assert.ok(qualifiedNoTrend.length >= 1);
  assert.ok(qualifiedNoTrend.every(r => r.unit === 'l4'));

  const attRows = filterCtsoKnowledgeRows(allKnowledge, { depthBucket: 'LAMBDA_ATTAINMENT' });
  assert.ok(attRows.length >= 1);
  const excRows = filterCtsoKnowledgeRows(allKnowledge, { depthBucket: 'LAMBDA_EXCESS' });
  assert.ok(excRows.length >= 1);
});

test('Doctrine Series : aucun tri ou déclassement automatique par statut historique', () => {
  const ch = indexedLeagues.find(l => l.league === 'Championship');
  const millwall = ch.matchesById.get('20261229_MILLWALLFC_PORTSMOUTHFC');
  const cornersH2h = millwall.expertisedByFamily.CORNERS.find(e => e.event_id === 'h2h_home');
  assert.equal(cornersH2h.series.change, 'révisé');
  assert.equal(cornersH2h.series.status, 'AVAILABLE');
  assert.equal(cornersH2h.series.v4, 'NOT_PRODUCED_FOR_CORNERS');

  // Vérifie que l'ordre des matchs est strictement kickoff_utc puis match_id
  for (let i = 1; i < allMatches.length; i += 1) {
    const prev = allMatches[i - 1];
    const curr = allMatches[i];
    if (prev.league === curr.league) {
      const ka = prev.identity.kickoff_utc || '';
      const kb = curr.identity.kickoff_utc || '';
      assert.ok(ka < kb || (ka === kb && prev.matchId <= curr.matchId));
    }
  }

  // Vérifie qu'un expression QUALIFIED peut porter NO_QUALIFYING_TREND sans être masquée
  const pl = indexedLeagues.find(l => l.league === 'PremierLeague');
  const mu = pl.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
  const over19 = mu.expertisedByFamily.SHOTS.find(e => e.event_id === 'team_home_over_19');
  assert.equal(over19.series.status, 'QUALIFIED');
  assert.ok(over19.series.proof.windows.some(w => w.status === 'NO_QUALIFYING_TREND'));
});

test('Audit classifyConclusionStance : 43 retenues, 62 alternatives, 66 abstentions et libellés hybrides 1xBet', () => {
  const allSelections = indexedLeagues.flatMap(l => l.selectionRows);
  assert.equal(allSelections.length, 171);

  const retained = filterCtsoSelectionRows(allSelections, CTSO_INITIAL_FILTERS, 'retained');
  const alternatives = filterCtsoSelectionRows(allSelections, CTSO_INITIAL_FILTERS, 'alternative');
  const abstentions = filterCtsoSelectionRows(allSelections, CTSO_INITIAL_FILTERS, 'abstention');

  assert.equal(retained.length, 43);
  assert.equal(alternatives.length, 62);
  assert.equal(abstentions.length, 66);
  assert.equal(retained.length + alternatives.length + abstentions.length, 171);

  // Cas critiques vérifiés lors de l'audit des 171 conclusions Week-05 :
  // 1. "Préférer Over 5,5." sur Over 6.5 ne doit PAS retenir Over 6.5
  assert.equal(
    allSelections.find(r => r.expressionId === '20261230_ASTONVILLA_LIVERPOOL|CORNERS|team_away_over_7')?.stance,
    'alternative'
  );
  // 2. "au second plan" ne doit PAS être retenue en vue principale
  assert.equal(
    allSelections.find(r => r.expressionId === '20261230_FULHAM_ARSENAL|SHOTS|total_under')?.stance,
    'alternative'
  );
  // 3. "Garder une abstention comme décision principale." => abstention
  assert.equal(
    allSelections.find(r => r.expressionId === '20261230_NEWCASTLEUNITED_NOTTINGHAMFOREST|SHOTS|team_away_over_15')?.stance,
    'abstention'
  );
  // 4. "Abstention sur le Team AWAY en piste principale" => abstention
  assert.equal(
    allSelections.find(r => r.expressionId === '20261230_DUNDEEUNITEDFC_CELTICFC|SHOTS|team_away_over_19')?.stance,
    'abstention'
  );
  // 5. "s’abstenir sur l’Over Team comme choix principal." => abstention
  assert.equal(
    allSelections.find(r => r.expressionId === '20261230_DUNDEEUNITEDFC_CELTICFC|SOT|team_away_over_7')?.stance,
    'abstention'
  );
  // 6. Abstention Millwall CORNERS H2H => abstention
  assert.equal(
    allSelections.find(r => r.expressionId === '20261229_MILLWALLFC_PORTSMOUTHFC|CORNERS|h2h_home')?.stance,
    'abstention'
  );
  // 7. "en simple orientation" => alternative
  assert.equal(
    allSelections.find(r => r.expressionId === '20261230_NEWCASTLEUNITED_NOTTINGHAMFOREST|CORNERS|h2h_home')?.stance,
    'alternative'
  );

  // Une sélection retenue reste visible même sans confirmation Series favorable
  assert.ok(retained.some(r => r.series?.change === 'nuancé'));
  assert.ok(retained.some(r => r.series?.change === 'confrontation_indisponible'));

  // Vérification du vocabulaire hybride 1xBet + noms courts canoniques TITANIUM Web
  const boroH2h = allSelections.find(r => r.expressionId === '20261229_MIDDLESBROUGH_BOLTONWANDERERS|CORNERS|h2h_home');
  assert.equal(boroH2h.selectionLabel, 'V1 — Middlesbrough (Corners)');
  const wolvesH2h = allSelections.find(r => r.expressionId === '20261229_WATFORDFC_WOLVERHAMPTONWANDERERS|SHOTS|h2h_away');
  assert.equal(wolvesH2h.selectionLabel, 'V2 — Wolves (Shots)');
  assert.equal(wolvesH2h.displayTeams.HOME, 'Watford');
  assert.equal(wolvesH2h.displayTeams.AWAY, 'Wolves');
  // Les identités brutes ne sont jamais modifiées
  assert.equal(wolvesH2h.teams.HOME, 'Watford FC');
  assert.equal(wolvesH2h.teams.AWAY, 'Wolverhampton Wanderers');
  const casapiaSot = allSelections.find(r => r.expressionId === '20261229_CASAPIAAC_FCFAMALICÃO|SOT|team_home_under_4');
  assert.equal(casapiaSot.selectionLabel, 'Casa Pia AC — Under 3.5 SOT');
  const kilmarnockThrows = allSelections.find(r => r.expressionId === '20261230_KILMARNOCKFC_FALKIRKFC|THROWS|team_home_over_21');
  assert.equal(kilmarnockThrows.selectionLabel, 'Kilmarnock — Over 20.5 Throw-ins');
  const birmCornersTotal = allSelections.find(r => r.expressionId === '20261229_BIRMINGHAMCITY_CARDIFFCITY|CORNERS|total_over');
  assert.equal(birmCornersTotal.selectionLabel, 'Total Corners — Over 10.5');
  const sheffCorners = allSelections.find(r => r.expressionId === '20261229_DERBYCOUNTY_SHEFFIELDUNITED|CORNERS|team_away_over_5');
  if (sheffCorners) {
    assert.match(sheffCorners.selectionLabel, /^Sheff Utd — /);
  }
  const muShots = allSelections.find(r => r.expressionId === '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SHOTS|h2h_home');
  assert.equal(muShots.selectionLabel, 'V1 — Man United (Shots)');
  assert.equal(muShots.teams.HOME, 'Manchester United');

  // Réserve explicite documentée : faux négatif connu sur Celtic H2H Shots (aucune heuristique ajoutée)
  const celticShotsH2h = allSelections.find(r => r.expressionId === '20261230_DUNDEEUNITEDFC_CELTICFC|SHOTS|h2h_away');
  assert.equal(celticShotsH2h.displayTeams.HOME, 'Dundee Utd');
  assert.equal(celticShotsH2h.displayTeams.AWAY, 'Celtic');
  assert.equal(celticShotsH2h.selectionLabel, 'V2 — Celtic (Shots)');
  assert.equal(celticShotsH2h.stance, 'alternative');

  for (const r of allSelections) {
    assert.doesNotMatch(r.selectionLabel, /\bW1\b|\bW2\b|\bdevant\b|plafond team|compteur propre|marche de profondeur|seuil team|seuil total/i);
    if (r.depthLabel) {
      assert.doesNotMatch(r.depthLabel, /plafond team|seuil team|seuil total|duel h2h|marche de profondeur/i);
    }
  }

  // Vérification directe de classifyConclusionStance
  assert.equal(classifyConclusionStance('Retenir Birmingham Over 14,5 comme production propre.'), 'retained');
  assert.equal(classifyConclusionStance('Préférer Over 5,5.'), 'alternative');
  assert.equal(classifyConclusionStance('Abstention sur Millwall devant aux corners.'), 'abstention');
  assert.equal(classifyConclusionStance('Écarter Over 6,5.'), 'abstention');
  assert.equal(classifyConclusionStance('Garder Over 5,5 en alternative de second rang.'), 'alternative');
});

test('Élimination des faux positifs croisés (jointure stricte sur constat/expression et annotation)', () => {
  // Avant correctif : 13 matchs (12 faux positifs)
  const cornersTotalRenf = filterCtsoMatches(allMatches, {
    family: 'CORNERS',
    scope: 'TOTAL',
    seriesChange: 'renforcé',
  });
  const actualCornersTotalRenf = new Set(
    filterCtsoKnowledgeRows(allKnowledge, {
      family: 'CORNERS',
      scope: 'TOTAL',
      seriesChange: 'renforcé',
    }).map(r => r.matchId)
  );
  assert.equal(cornersTotalRenf.length, 1);
  assert.equal(cornersTotalRenf.length, actualCornersTotalRenf.size);
  const reason = getMatchFilterReasons(cornersTotalRenf[0], {
    family: 'CORNERS',
    scope: 'TOTAL',
    seriesChange: 'renforcé',
  });
  assert.equal(reason.primaryFamily, 'CORNERS');
  assert.ok(reason.matchingFindings.length >= 1);
  assert.ok(reason.primaryReasonLabel);

  // Avant correctif : 15 matchs (5 faux positifs)
  const shotsExcess = filterCtsoMatches(allMatches, {
    family: 'SHOTS',
    depthBucket: 'LAMBDA_EXCESS',
  });
  const actualShotsExcess = new Set(
    filterCtsoKnowledgeRows(allKnowledge, {
      family: 'SHOTS',
      depthBucket: 'LAMBDA_EXCESS',
    }).map(r => r.matchId)
  );
  assert.equal(shotsExcess.length, 10);
  assert.equal(shotsExcess.length, actualShotsExcess.size);

  // Co-occurrence stricte sur la même annotation
  assert.equal(
    annotationsMatchFilters(
      [
        { phenomenon: 'compression', qualification: 'equilibre', relation: null },
        { phenomenon: 'production', qualification: 'dominance_contredite', relation: null },
      ],
      { phenomenon: 'compression', qualification: 'dominance_contredite' }
    ),
    false
  );
  assert.equal(
    annotationsMatchFilters(
      [
        { phenomenon: 'compression', qualification: 'equilibre', relation: null },
        { phenomenon: 'production', qualification: 'dominance_contredite', relation: null },
      ],
      { phenomenon: 'compression', qualification: 'equilibre' }
    ),
    true
  );
});

test('Nouveaux filtres (ligue, marché, orientation V1/V2/Over/Under, proba native hors H2H, niveau, décision)', () => {
  const allSelections = indexedLeagues.flatMap(l => l.selectionRows);

  const byLeague = filterCtsoSelectionRows(allSelections, { league: 'PremierLeague' }, 'retained');
  assert.ok(byLeague.length > 0 && byLeague.every(r => r.league === 'PremierLeague'));

  const v1 = filterCtsoSelectionRows(allSelections, { direction: 'V1' }, null);
  assert.ok(v1.length > 0 && v1.every(r => r.market === 'H2H' && r.side === 'HOME'));
  const v2 = filterCtsoSelectionRows(allSelections, { direction: 'V2' }, null);
  assert.ok(v2.length > 0 && v2.every(r => r.market === 'H2H' && r.side === 'AWAY'));
  const overs = filterCtsoSelectionRows(allSelections, { direction: 'OVER' }, null);
  assert.ok(overs.length > 0 && overs.every(r => r.direction === 'OVER'));
  const unders = filterCtsoSelectionRows(allSelections, { direction: 'UNDER' }, null);
  assert.ok(unders.length > 0 && unders.every(r => r.direction === 'UNDER'));

  // Seuil probabiliste exclut strictement les labels binaires H2H
  const p60 = filterCtsoSelectionRows(allSelections, { minNativeProb: '0.60' }, null);
  assert.equal(p60.length, 27);
  assert.ok(p60.every(r => r.market !== 'H2H' && r.probability >= 0.60));

  // family=MATCH ne retourne aucune sélection (corrigé)
  assert.equal(filterCtsoSelectionRows(allSelections, { family: 'MATCH' }, 'retained').length, 0);

  // Connaissances : niveau L2 & décision abstention
  const l2Only = filterCtsoKnowledgeRows(allKnowledge, { unit: 'l2' });
  assert.equal(l2Only.length, 76);
  const absL4 = filterCtsoKnowledgeRows(allKnowledge, { unit: 'l4', stance: 'abstention' });
  assert.equal(absL4.length, 66);
});

test('Extracteurs de connaissances : Watford–Wolves (FI natif, Core, PI) & couverture 5 ligues (34/34)', () => {
  // Couverture tactique CTSO : 34/34 matchs sur les 5 ligues
  for (const m of allMatches) {
    const tac = extractCtsoMatchTacticalProfile(m);
    assert.ok(tac.formLast5Pts.HOME !== null && tac.formLast5Pts.AWAY !== null);
    assert.ok(tac.objective.HOME && tac.objective.AWAY);
    assert.ok(tac.motivation.HOME !== null && tac.motivation.AWAY !== null);
    assert.ok(tac.trgXgL5?.HOME && tac.trgXgL5?.AWAY);
    assert.ok(tac.openness?.index !== null);
    assert.ok(tac.possession?.HOME !== null);
    assert.ok(tac.pressing?.ppdaHome !== null);
    assert.ok(tac.defensiveShield?.xgaHome !== null);
    assert.ok(tac.penetration?.HOME?.boxShareL5 !== null);
  }

  // Watford–Wolves : FI absent du reçu L1 CTSO -> FI_NATIVE_WEB sans falsifier ctsoBoundAtL1
  const ch = indexedLeagues.find(l => l.league === 'Championship');
  const ww = ch.matchesById.get('20261229_WATFORDFC_WOLVERHAMPTONWANDERERS');
  const fiCh = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/football_intelligence/multileague/football_intelligence_championship.json'), 'utf8'));
  const wwFiTarget = fiCh.target_matches.find(t => t.match_id === ww.matchId);
  const eloResolved = resolveMatchEloContext(ww, {
    matched: true,
    association: { target: wwFiTarget },
    dataset: { metadata: { cutoff: fiCh._metadata_.cutoff } },
  });
  assert.equal(eloResolved.available, true);
  assert.equal(eloResolved.source, 'FI_NATIVE_WEB');
  assert.equal(eloResolved.ctsoBoundAtL1, false);
  assert.equal(eloResolved.ctsoReason, 'FI_NOT_BOUND_IN_ARCHIVE');
  assert.equal(eloResolved.ratingHome, 1419.45);
  assert.equal(eloResolved.ratingAway, 1553.76);
  assert.equal(eloResolved.rankHome, 23);
  assert.equal(eloResolved.rankAway, 3);
  assert.equal(eloResolved.activeLeagueMean, 1496.93);
  assert.equal(eloResolved.oppL5Home, 1500.59);
  assert.equal(eloResolved.oppL5Away, 1527.04);

  // Sans FI : reste proprement UNAVAILABLE sans substitution
  const eloAbsent = resolveMatchEloContext(ww, null);
  assert.equal(eloAbsent.available, false);
  assert.equal(eloAbsent.ratingHome, null);

  // Core V9 & PI sur Watford–Wolves
  const predFile = fs.readdirSync(path.resolve('public/data/titanium_v2/predictions')).find(f => f.endsWith('.json'));
  const predsRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/predictions', predFile), 'utf8'));
  const wwCore = (Array.isArray(predsRaw) ? predsRaw : predsRaw.matches || predsRaw.predictions)
    .find(m => m.Match_ID === ww.matchId);
  const coreSup = extractCoreSupplementalContext(wwCore, ww);
  assert.equal(coreSup.leagueAnchors.SHOTS, 26.39);
  assert.equal(coreSup.xPointsSeason.HOME.pointsDiff, 2.83);
  assert.equal(coreSup.killSwitch.threshold, 2.486);
  // Fail-closed sur mauvais Match_ID
  assert.equal(extractCoreSupplementalContext({ Match_ID: 'OTHER' }, ww), null);

  const piIdx = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/prediction_intelligence/index.json'), 'utf8'));
  const piCh = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/prediction_intelligence/leagues/championship.json'), 'utf8'));
  const wwPi = piCh.matches.find(m => m.match_id === ww.matchId);
  const piCtx = extractPiMatchRankingContext(wwPi, piIdx, INDEX.binding.run_id, ww);
  assert.equal(piCtx.available, true);
  assert.equal(piCtx.role, 'ANALYTICAL_PRIORITY_ONLY');
  assert.equal(piCtx.entries[0].family, 'SHOTS');
  assert.equal(piCtx.entries[0].direction, 'OVER');
  assert.equal(piCtx.entries[0].probability, 0.7048);
  // Fail-closed sur mauvais run_id
  assert.equal(extractPiMatchRankingContext(wwPi, { run_id: 'WRONG_RUN' }, INDEX.binding.run_id, ww).available, false);

  // Libellés catalogue natif L0 : zéro identifiant technique (team_away_over_*, total_over, h2h_*)
  let checkedL0 = 0;
  for (const m of allMatches) {
    for (const fam of ['CORNERS', 'SHOTS', 'SOT', 'THROWS']) {
      for (const item of m.nativeCatalogByFamily[fam] || []) {
        const lbl = formatNativeCatalogLabel(item, m.identity, m.displayTeams);
        assert.ok(lbl && lbl.length > 3);
        assert.doesNotMatch(lbl, /team_home_|team_away_|total_over|total_under|h2h_home|h2h_away|scientific_|operational_/);
        checkedL0 += 1;
      }
    }
  }
  assert.ok(checkedL0 > 5000);
});

test('Helpers V7 : favori natif, position_diff natif (expected_rank - actual_rank) et tag LUCKY/UNDERVALUED', () => {
  const predFile = fs.readdirSync(path.resolve('public/data/titanium_v2/predictions')).find(f => f.endsWith('.json'));
  const predsRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/predictions', predFile), 'utf8'));
  const coreMatches = Array.isArray(predsRaw) ? predsRaw : (predsRaw.matches || predsRaw.predictions);
  const coreById = new Map(coreMatches.map(m => [m.Match_ID, m]));

  const pl = indexedLeagues.find(l => l.league === 'PremierLeague');
  const ch = indexedLeagues.find(l => l.league === 'Championship');

  // Man Utd vs Sunderland : HOME UNDERVALUED, position_diff = -7, points_diff = +8.94
  const mu = pl.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
  const muCore = coreById.get(mu.matchId);
  assert.equal(resolveCtsoNativeFavorite(mu, muCore), 'HOME');
  const muPerf = extractCoreJusticePerformance(muCore, mu);
  assert.equal(muPerf.HOME.positionDiff, -7);
  assert.equal(muPerf.HOME.pointsDiff, 8.94);
  assert.equal(formatJusticePositionDiffTag('UNDERVALUED', muPerf.HOME.positionDiff), '-7 pl.');
  assert.equal(formatJusticePositionDiffTag('FAIR', muPerf.AWAY.positionDiff), null);

  // Bristol City vs Stoke : HOME UNDERVALUED (-4), AWAY LUCKY (+11, points_diff = -13.17)
  const bs = ch.matchesById.get('20261229_BRISTOLCITY_STOKECITY');
  const bsPerf = extractCoreJusticePerformance(coreById.get(bs.matchId), bs);
  assert.equal(bsPerf.HOME.positionDiff, -4);
  assert.equal(bsPerf.AWAY.positionDiff, 11);
  assert.equal(bsPerf.AWAY.pointsDiff, -13.17);
  assert.equal(formatJusticePositionDiffTag('UNDERVALUED', bsPerf.HOME.positionDiff), '-4 pl.');
  assert.equal(formatJusticePositionDiffTag('LUCKY', bsPerf.AWAY.positionDiff), '+11 pl.');

  // Watford vs Wolves : FAIR -> tag null, mais positionDiff natif toujours exposé (1 / 0)
  const ww = ch.matchesById.get('20261229_WATFORDFC_WOLVERHAMPTONWANDERERS');
  const wwPerf = extractCoreJusticePerformance(coreById.get(ww.matchId), ww);
  assert.equal(wwPerf.HOME.positionDiff, 1);
  assert.equal(wwPerf.AWAY.positionDiff, 0);
  assert.equal(formatJusticePositionDiffTag('FAIR', wwPerf.HOME.positionDiff), null);
  assert.equal(formatJusticePositionDiffTag('UNDERVALUED', null), null);
  // Fail-closed sur mauvais Match_ID
  assert.equal(extractCoreJusticePerformance({ Match_ID: 'WRONG' }, mu), null);
});

test('Extracteur V8 : Multipliers Matrix (Calibration_Diagnostics) & Tactical Context sur Watford–Wolves', () => {
  const predFile = fs.readdirSync(path.resolve('public/data/titanium_v2/predictions')).find(f => f.endsWith('.json'));
  const predsRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/predictions', predFile), 'utf8'));
  const coreMatches = Array.isArray(predsRaw) ? predsRaw : (predsRaw.matches || predsRaw.predictions);
  const coreById = new Map(coreMatches.map(m => [m.Match_ID, m]));

  const ch = indexedLeagues.find(l => l.league === 'Championship');
  const ww = ch.matchesById.get('20261229_WATFORDFC_WOLVERHAMPTONWANDERERS');
  const sup = extractCoreSupplementalContext(coreById.get(ww.matchId), ww);

  assert.ok(sup.multipliers);
  assert.equal(sup.multipliers.trg.home, 1.042);
  assert.equal(sup.multipliers.trg.away, 0.958);
  assert.equal(sup.multipliers.pressing.home, 0.93);
  assert.equal(sup.multipliers.pressing.away, 1.07);
  assert.equal(sup.multipliers.conversion.home, 1.003);
  assert.equal(sup.multipliers.conversion.away, 0.997);
  assert.equal(sup.multipliers.freeKicks.home, 1.006);
  assert.equal(sup.multipliers.freeKicks.away, 0.994);
  assert.equal(sup.multipliers.trajectory.home, 1.0358);
  assert.equal(sup.multipliers.trajectory.away, 1.0177);
  assert.equal(sup.multipliers.homeFortress, 1.1);
  assert.equal(sup.multipliers.defensiveShield, 1);
  assert.equal(sup.tacticalFlags.matchOpennessIndex, 2.89);
  assert.equal(sup.killSwitch.medianOpenness, 2.986);
  assert.equal(sup.tacticalFlags.wastefulnessHome, 0);
  assert.equal(sup.tacticalFlags.wastefulnessAway, 0.489);

  // Couverture complète 34/34 des 5 multiplicateurs sur Week-05
  for (const m of allMatches) {
    const ctx = extractCoreSupplementalContext(coreById.get(m.matchId), m);
    assert.ok(ctx?.multipliers, `multipliers manquant pour ${m.matchId}`);
    assert.equal(typeof ctx.multipliers.trg.home, 'number');
    assert.equal(typeof ctx.multipliers.pressing.home, 'number');
    assert.equal(typeof ctx.multipliers.conversion.home, 'number');
    assert.equal(typeof ctx.multipliers.freeKicks.home, 'number');
    assert.equal(typeof ctx.multipliers.trajectory.home, 'number');
    assert.equal(typeof ctx.tacticalFlags.matchOpennessIndex, 'number');
    assert.equal(typeof ctx.killSwitch.medianOpenness, 'number');
  }
});

test('Filtres V9 : pilules individuelles describeActiveFilterEntries & seuil proba personnalisé hors H2H', () => {
  const active = {
    ...CTSO_INITIAL_FILTERS,
    family: 'CORNERS',
    market: 'TOTAL',
    minNativeProb: '0.62',
    seriesChange: 'renforcé',
  };
  const entries = describeActiveFilterEntries(active, 'selections');
  assert.deepEqual(
    entries.map(e => e.label),
    describeActiveFilters(active, 'selections')
  );
  assert.equal(entries.find(e => e.key === 'minNativeProb')?.label, '≥ 62 % (hors H2H)');
  assert.deepEqual(entries.find(e => e.key === 'seriesChange')?.resetPatch, { seriesChange: 'ALL' });

  // Vérification parité exacte V5 sur seuil personnalisé 0.62 (exclut strictement H2H)
  const allSelections = indexedLeagues.flatMap(l => l.selectionRows);
  const p62 = filterCtsoSelectionRows(allSelections, { minNativeProb: '0.62' }, null);
  assert.ok(p62.length > 0 && p62.every(r => r.market !== 'H2H' && r.probability >= 0.62));
});

console.log(`Passed: ${passed}`);

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  annotationsMatchFilters,
  classifyConclusionStance,
  CTSO_INITIAL_FILTERS,
  CTSO_STANCE_FILTER_OPTIONS,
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
  formatPredicateHuman,
  getMatchFilterReasons,
  indexCtsoLeagueDocument,
  isCtsoDoubleChance,
  resolveCtsoNativeFavorite,
  resolveExpressionDisposition,
  resolveMatchEloContext,
  summarizeCtsoSelectionCounts,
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

test('Filtres par défaut préservent les 4 non-annotés, les 3 RESERVE et les anciens reçus sans disposition', () => {
  assert.equal(filterCtsoMatches(allMatches, CTSO_INITIAL_FILTERS).length, 34);
  const rows = filterCtsoKnowledgeRows(allKnowledge, CTSO_INITIAL_FILTERS);
  assert.equal(rows.length, 449);
  assert.equal(rows.filter(r => !r.isAnnotated).length, 4);
  assert.ok(rows.some(r => r.expressionId && r.stance === null));
  assert.deepEqual(
    CTSO_STANCE_FILTER_OPTIONS.map(o => o.id),
    ['ALL', 'retained', 'alternative', 'abstention']
  );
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

test('Lot B — Rétrocompatibilité anciens reçus, zéro promotion lexicale et libellés hybrides 1xBet', () => {
  const allSelections = indexedLeagues.flatMap(l => l.selectionRows);
  assert.equal(allSelections.length, 171);

  // Sur l'archive Week-05 antérieure au lot B (sans disposition scellée), aucun classement
  // décisionnel n'est inventé : 0 retenue, 0 alternative, 0 abstention, mais les 171 restent consultables.
  const counts = summarizeCtsoSelectionCounts(allSelections);
  assert.deepEqual(counts, {
    retained: 0,
    alternative: 0,
    abstention: 0,
    all: 171,
  });
  assert.equal(filterCtsoSelectionRows(allSelections, CTSO_INITIAL_FILTERS, 'retained').length, 0);
  assert.equal(filterCtsoSelectionRows(allSelections, CTSO_INITIAL_FILTERS, 'alternative').length, 0);
  assert.equal(filterCtsoSelectionRows(allSelections, CTSO_INITIAL_FILTERS, 'abstention').length, 0);
  assert.equal(filterCtsoSelectionRows(allSelections, CTSO_INITIAL_FILTERS, null).length, 171);

  // Vérification de la provenance technique sans attribution artificielle de disposition
  for (const r of allSelections) {
    assert.equal(r.disposition, null);
    assert.equal(r.stance, null);
    assert.equal(r.isExplicitDisposition, false);
    assert.equal(r.dispositionProvenance.status, 'ABSENT_IN_RECEIPT');
    assert.equal(r.dispositionProvenance.authoritative_unit, null);
  }

  // Vérification du vocabulaire hybride 1xBet + noms courts canoniques TITANIUM Web
  const boroH2h = allSelections.find(r => r.expressionId === '20261229_MIDDLESBROUGH_BOLTONWANDERERS|CORNERS|h2h_home');
  assert.equal(boroH2h.selectionLabel, 'V1 — Middlesbrough (Corners)');
  const wolvesH2h = allSelections.find(r => r.expressionId === '20261229_WATFORDFC_WOLVERHAMPTONWANDERERS|SHOTS|h2h_away');
  assert.equal(wolvesH2h.selectionLabel, 'V2 — Wolves (Shots)');
  assert.equal(wolvesH2h.displayTeams.HOME, 'Watford');
  assert.equal(wolvesH2h.displayTeams.AWAY, 'Wolves');
  assert.equal(wolvesH2h.nativeBinaryIsComplement, true);
  // Les identités brutes ne sont jamais modifiées
  assert.equal(wolvesH2h.teams.HOME, 'Watford FC');
  assert.equal(wolvesH2h.teams.AWAY, 'Wolverhampton Wanderers');
  const casapiaSot = allSelections.find(r => r.expressionId === '20261229_CASAPIAAC_FCFAMALICÃO|SOT|team_home_under_4');
  assert.equal(casapiaSot.selectionLabel, 'Casa Pia AC — Under 3.5 SOT');
  const kilmarnockThrows = allSelections.find(r => r.expressionId === '20261230_KILMARNOCKFC_FALKIRKFC|THROWS|team_home_over_21');
  assert.equal(kilmarnockThrows.selectionLabel, 'Kilmarnock — Over 20.5 Throw-ins');
  const birmCornersTotal = allSelections.find(r => r.expressionId === '20261229_BIRMINGHAMCITY_CARDIFFCITY|CORNERS|total_over');
  assert.equal(birmCornersTotal.selectionLabel, 'Total Corners — Over 10.5');
  const muShots = allSelections.find(r => r.expressionId === '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SHOTS|h2h_home');
  assert.equal(muShots.selectionLabel, 'V1 — Man United (Shots)');
  assert.equal(muShots.teams.HOME, 'Manchester United');

  for (const r of allSelections) {
    assert.doesNotMatch(r.selectionLabel, /\bW1\b|\bW2\b|\bdevant\b|plafond team|compteur propre|marche de profondeur|seuil team|seuil total/i);
    if (r.depthLabel) {
      assert.doesNotMatch(r.depthLabel, /plafond team|seuil team|seuil total|duel h2h|marche de profondeur/i);
    }
  }

  // Zéro promotion lexicale : « garder », « envisageable », « route conditionnelle », « retenir »
  // ne produisent JAMAIS retained/alternative/abstention sans disposition scellée.
  assert.equal(classifyConclusionStance('Garder Manchester United devant aux corners en simple orientation.'), null);
  assert.equal(classifyConclusionStance('Over 3,5 envisageable si le volume se maintient.'), null);
  assert.equal(classifyConclusionStance('Sunderland Over 3,5 tirs cadrés est une route conditionnelle.'), null);
  assert.equal(classifyConclusionStance('Retenir Birmingham Over 14,5 comme production propre.'), null);
  assert.equal(classifyConclusionStance('Abstention sur Millwall devant aux corners.'), null);
  // La disposition scellée fait autorité quelle que soit la formulation textuelle
  assert.equal(classifyConclusionStance('Garder en simple orientation.', 'alternative'), 'alternative');
  assert.equal(classifyConclusionStance('Celtic domine les tirs.', 'retained'), 'retained');
  assert.equal(classifyConclusionStance({ disposition: 'abstention' }), 'abstention');
});

test('Lot B — Disposition scellée autoritaire sur les 5 cas du lot A et transitions L3→L4', () => {
  const plDoc = structuredClone(indexedLeagues.find(l => l.league === 'PremierLeague').doc);
  const lpDoc = structuredClone(indexedLeagues.find(l => l.league === 'LigaPortugal').doc);

  // 1. Sunderland Over 3.5 SOT : alternative avec Series renforcé (séparation disposition/change)
  const sunEid = '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SOT|team_away_over_4';
  const sunExpr = plDoc.expressions[sunEid];
  sunExpr.disposition = 'alternative';
  sunExpr.disposition_provenance = {
    status: 'SEALED', authoritative_unit: 'l4', authoritative_result_id: sunExpr.l4_result_id,
    l3_disposition: 'alternative', l3_result_id: sunExpr.l3_result_id,
    l4_disposition: 'alternative', l4_result_id: sunExpr.l4_result_id,
    changed_in_l4: false, change_reason: null,
  };
  plDoc.receipts[sunExpr.l3_result_id].disposition = 'alternative';
  plDoc.receipts[sunExpr.l4_result_id].disposition = 'alternative';
  plDoc.findings[`${sunExpr.l3_result_id}:0`].disposition = 'alternative';
  plDoc.findings[`${sunExpr.l4_result_id}:0`].disposition = 'alternative';

  // 2. Man Utd H2H Corners : texte commençant par « Garder », mais disposition scellée = alternative
  const muCorEid = '20261230_MANCHESTERUNITED_SUNDERLANDAFC|CORNERS|h2h_home';
  const muCorExpr = plDoc.expressions[muCorEid];
  muCorExpr.disposition = 'alternative';
  muCorExpr.disposition_provenance = {
    status: 'SEALED', authoritative_unit: 'l4', authoritative_result_id: muCorExpr.l4_result_id,
    l3_disposition: 'retained', l3_result_id: muCorExpr.l3_result_id,
    l4_disposition: 'alternative', l4_result_id: muCorExpr.l4_result_id,
    changed_in_l4: true,
    change_reason: 'Rétrogradation motivée : faible séparation hors volume domestique.',
  };
  plDoc.receipts[muCorExpr.l3_result_id].disposition = 'retained';
  plDoc.receipts[muCorExpr.l4_result_id].disposition = 'alternative';
  plDoc.receipts[muCorExpr.l4_result_id].disposition_change_reason = muCorExpr.disposition_provenance.change_reason;
  plDoc.findings[`${muCorExpr.l3_result_id}:0`].disposition = 'retained';
  plDoc.findings[`${muCorExpr.l4_result_id}:0`].disposition = 'alternative';

  // 3. Man Utd H2H Shots : retained explicite
  const muShotsEid = '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SHOTS|h2h_home';
  const muShotsExpr = plDoc.expressions[muShotsEid];
  muShotsExpr.disposition = 'retained';
  muShotsExpr.disposition_provenance = {
    status: 'SEALED', authoritative_unit: 'l4', authoritative_result_id: muShotsExpr.l4_result_id,
    l3_disposition: 'retained', l3_result_id: muShotsExpr.l3_result_id,
    l4_disposition: 'retained', l4_result_id: muShotsExpr.l4_result_id,
    changed_in_l4: false, change_reason: null,
  };
  plDoc.findings[`${muShotsExpr.l4_result_id}:0`].disposition = 'retained';

  // 4. Man Utd Over 18.5 Shots : abstention explicite
  const muOver19Eid = '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SHOTS|team_home_over_19';
  const muOver19Expr = plDoc.expressions[muOver19Eid];
  muOver19Expr.disposition = 'abstention';
  muOver19Expr.disposition_provenance = {
    status: 'SEALED', authoritative_unit: 'l4', authoritative_result_id: muOver19Expr.l4_result_id,
    l3_disposition: 'alternative', l3_result_id: muOver19Expr.l3_result_id,
    l4_disposition: 'abstention', l4_result_id: muOver19Expr.l4_result_id,
    changed_in_l4: true,
    change_reason: 'Extension de profondeur écartée après confrontation.',
  };
  plDoc.findings[`${muOver19Expr.l4_result_id}:0`].disposition = 'abstention';

  // 5. Estoril–Alverca Corners H2H : alternative avec relation liée à team_home_over_6
  const estH2hEid = '20261230_ESTORILPRAIA_FCALVERCA|CORNERS|h2h_home';
  const estH2hExpr = lpDoc.expressions[estH2hEid];
  estH2hExpr.disposition = 'alternative';
  estH2hExpr.disposition_provenance = {
    status: 'SEALED', authoritative_unit: 'l4', authoritative_result_id: estH2hExpr.l4_result_id,
    l3_disposition: 'alternative', l3_result_id: estH2hExpr.l3_result_id,
    l4_disposition: 'alternative', l4_result_id: estH2hExpr.l4_result_id,
    changed_in_l4: false, change_reason: null,
  };
  lpDoc.findings[`${estH2hExpr.l4_result_id}:0`].disposition = 'alternative';

  const plIndexed = indexCtsoLeagueDocument(plDoc, 'leagues/premierleague.json');
  const lpIndexed = indexCtsoLeagueDocument(lpDoc, 'leagues/ligaportugal.json');

  const sunRow = plIndexed.selectionRows.find(r => r.expressionId === sunEid);
  assert.equal(sunRow.stance, 'alternative');
  assert.equal(sunRow.disposition, 'alternative');
  assert.equal(sunRow.series.change, 'renforcé');
  assert.equal(sunRow.isExplicitDisposition, true);

  const muCorRow = plIndexed.selectionRows.find(r => r.expressionId === muCorEid);
  assert.equal(muCorRow.stance, 'alternative');
  assert.equal(muCorRow.dispositionProvenance.changed_in_l4, true);
  assert.equal(muCorRow.dispositionProvenance.l3_disposition, 'retained');
  assert.equal(muCorRow.dispositionProvenance.l4_disposition, 'alternative');

  const muShotsRow = plIndexed.selectionRows.find(r => r.expressionId === muShotsEid);
  assert.equal(muShotsRow.stance, 'retained');
  assert.equal(muShotsRow.probability, null);
  assert.equal(typeof muShotsRow.nativeBinaryHomeProb, 'number');

  const muOver19Row = plIndexed.selectionRows.find(r => r.expressionId === muOver19Eid);
  assert.equal(muOver19Row.stance, 'abstention');

  const estRow = lpIndexed.selectionRows.find(r => r.expressionId === estH2hEid);
  assert.equal(estRow.stance, 'alternative');
  assert.equal(estRow.selectionLabel, 'V1 — Estoril Praia (Corners)');
  assert.equal(estRow.probability, null);
  assert.equal(estRow.nativeBinaryHomeProb, 0.6353);

  // Vérifie le filtrage strict par disposition (3 catégories principales uniquement)
  assert.equal(filterCtsoSelectionRows(plIndexed.selectionRows, CTSO_INITIAL_FILTERS, 'retained').length, 1);
  assert.equal(filterCtsoSelectionRows(plIndexed.selectionRows, CTSO_INITIAL_FILTERS, 'alternative').length, 2);
  assert.equal(filterCtsoSelectionRows(plIndexed.selectionRows, CTSO_INITIAL_FILTERS, 'abstention').length, 1);
  assert.equal(filterCtsoSelectionRows(plIndexed.selectionRows, CTSO_INITIAL_FILTERS, null).length, 38);

  // Vérifie la séparation L3 vs L4 dans knowledgeRows lors d'une transition
  const l3Know = plIndexed.knowledgeRows.find(r => r.findingId === `${muCorExpr.l3_result_id}:0`);
  const l4Know = plIndexed.knowledgeRows.find(r => r.findingId === `${muCorExpr.l4_result_id}:0`);
  assert.equal(l3Know.disposition, 'retained');
  assert.equal(l4Know.disposition, 'alternative');

  // Vérifie resolveExpressionDisposition directement
  const resolved = resolveExpressionDisposition(muCorExpr, plDoc.receipts);
  assert.equal(resolved.disposition, 'alternative');
  assert.equal(resolved.provenance.changed_in_l4, true);

  // Vérifie la cohérence des compteurs sur 3 catégories avec et sans filtres actifs
  const mixedRows = [...plIndexed.selectionRows, ...lpIndexed.selectionRows];
  const mixedAllCounts = summarizeCtsoSelectionCounts(mixedRows);
  assert.deepEqual(mixedAllCounts, {
    retained: 1,
    alternative: 3,
    abstention: 1,
    all: 57,
  });
  const mixedShots = filterCtsoSelectionRows(mixedRows, { family: 'SHOTS' }, null);
  const mixedShotsCounts = summarizeCtsoSelectionCounts(mixedShots);
  assert.equal(mixedShotsCounts.retained, 1);
  assert.equal(mixedShotsCounts.abstention, 1);
  assert.equal(
    filterCtsoSelectionRows(mixedRows, { family: 'SHOTS' }, 'abstention').length,
    mixedShotsCounts.abstention
  );
  // Cohérence matchEntry.retainedCount et expertisedByFamily[*].stance
  const muMatch = plIndexed.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
  assert.equal(muMatch.retainedCount, 1);
  const muShotsExp = muMatch.expertisedByFamily.SHOTS.find(e => e.event_id === 'h2h_home');
  assert.equal(muShotsExp.stance, 'retained');
  const muSotExp = muMatch.expertisedByFamily.SOT.find(e => e.event_id === 'team_away_over_4');
  assert.equal(muSotExp.stance, 'alternative');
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

  const byLeague = filterCtsoSelectionRows(allSelections, { league: 'PremierLeague' }, null);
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

  // Connaissances : niveau L2 & constats L4 consultables sans attribution artificielle de disposition
  const l2Only = filterCtsoKnowledgeRows(allKnowledge, { unit: 'l2' });
  assert.equal(l2Only.length, 76);
  const allL4 = filterCtsoKnowledgeRows(allKnowledge, { unit: 'l4' });
  assert.equal(allL4.length, 171);
  assert.ok(allL4.every(r => r.stance === null));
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

test('Lot C — Doubles chances 1X/X2 : libellés, filtres directionnels stricts, coexistence V1+1X et zéro confusion probabiliste', () => {
  const lpDoc = structuredClone(JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'leagues/ligaportugal.json'), 'utf8')));
  const matchId = '20261230_ESTORILPRAIA_FCALVERCA';
  const v1Eid = `${matchId}|CORNERS|h2h_home`;
  const dc1xEid = `${matchId}|CORNERS|h2h_1x`;
  const dcX2Eid = `${matchId}|CORNERS|h2h_x2`;
  const v1Expr = lpDoc.expressions[v1Eid];

  // Injecter h2h_1x (retained, coexistant avec V1 retained) et h2h_x2 (abstention)
  lpDoc.expressions[v1Eid].disposition = 'retained';
  lpDoc.expressions[v1Eid].disposition_provenance = { status: 'SEALED', authoritative_unit: 'l4', changed_in_l4: false };
  lpDoc.expressions[dc1xEid] = {
    ...v1Expr,
    event_id: 'h2h_1x',
    side: 'HOME',
    direction: 'MORE_OR_TIE',
    predicate: ['HOME_MINUS_AWAY', 'GE', 0],
    probability: null,
    representation: 'PREDICATE_ONLY',
    derivation: 'UNION_WIN_OR_TIE',
    derived_from: ['h2h_home', 'h2h_global'],
    expertise: 'L3_L4',
    l3_result_id: 'dc_1x_l3',
    l4_result_id: 'dc_1x_l4',
    disposition: 'retained',
    disposition_provenance: { status: 'SEALED', authoritative_unit: 'l4', changed_in_l4: false },
  };
  lpDoc.expressions[dcX2Eid] = {
    ...v1Expr,
    event_id: 'h2h_x2',
    side: 'AWAY',
    direction: 'MORE_OR_TIE',
    predicate: ['HOME_MINUS_AWAY', 'LE', 0],
    probability: null,
    representation: 'PREDICATE_ONLY',
    derivation: 'UNION_WIN_OR_TIE',
    derived_from: ['h2h_away', 'h2h_global'],
    expertise: 'L3_ONLY',
    l3_result_id: 'dc_x2_l3',
    l4_result_id: null,
    disposition: 'abstention',
    disposition_provenance: { status: 'SEALED', authoritative_unit: 'l3', changed_in_l4: false },
  };
  lpDoc.receipts.dc_1x_l3 = { unit: 'l3', match_id: matchId, family: 'CORNERS', event_id: 'h2h_1x', disposition: 'retained' };
  lpDoc.receipts.dc_1x_l4 = {
    unit: 'l4', match_id: matchId, family: 'CORNERS', event_id: 'h2h_1x', disposition: 'retained',
    change: 'confrontation_indisponible', reason: 'V3_NO_EXACT_DOUBLE_CHANCE_EVENT',
  };
  lpDoc.receipts.dc_x2_l3 = { unit: 'l3', match_id: matchId, family: 'CORNERS', event_id: 'h2h_x2', disposition: 'abstention' };
  lpDoc.findings['dc_1x_l4:0'] = {
    result_id: 'dc_1x_l4', unit: 'l4', match_id: matchId, family: 'CORNERS', scope: 'H2H',
    expression_id: dc1xEid, side: 'HOME', disposition: 'retained',
    text: {
      scope: 'H2H', phenomenon: 'rapport_de_force',
      conclusion: 'Estoril 1X Corners protège la supériorité territoriale face au risque d’égalité.',
      uncertainty: 'Sans probabilité native 1X.', contradictions: [], refs: [], metrics: [], action: 'conclure', next: '—', missing: [],
    },
  };
  lpDoc.findings['dc_x2_l3:0'] = {
    result_id: 'dc_x2_l3', unit: 'l3', match_id: matchId, family: 'CORNERS', scope: 'H2H',
    expression_id: dcX2Eid, side: 'AWAY', disposition: 'abstention',
    text: {
      scope: 'H2H', phenomenon: 'rapport_de_force',
      conclusion: 'Abstention sur Alverca X2 Corners faute de volume extérieur suffisant.',
      uncertainty: 'Écart défavorable.', contradictions: [], refs: [], metrics: [], action: 'interrompre', next: '—', missing: [],
    },
  };
  lpDoc.series[dc1xEid] = {
    status: 'UNAVAILABLE', reason: 'V3_NO_EXACT_DOUBLE_CHANCE_EVENT',
    change: 'confrontation_indisponible',
  };

  const idx = indexCtsoLeagueDocument(lpDoc, 'leagues/ligaportugal.json');
  const v1Row = idx.selectionRows.find(r => r.expressionId === v1Eid);
  const dc1xRow = idx.selectionRows.find(r => r.expressionId === dc1xEid);
  const dcX2Row = idx.selectionRows.find(r => r.expressionId === dcX2Eid);

  assert.equal(isCtsoDoubleChance(lpDoc.expressions[v1Eid]), false);
  assert.equal(isCtsoDoubleChance(lpDoc.expressions[dc1xEid]), true);
  assert.equal(isCtsoDoubleChance(lpDoc.expressions[dcX2Eid]), true);
  assert.equal(v1Row.isDoubleChance, false);
  assert.equal(dc1xRow.isDoubleChance, true);
  assert.equal(dcX2Row.isDoubleChance, true);

  // Libellés hybrides distincts et prédicats humains exacts
  assert.equal(v1Row.selectionLabel, 'V1 — Estoril Praia (Corners)');
  assert.equal(dc1xRow.selectionLabel, '1X — Estoril Praia ou Nul (Corners)');
  assert.equal(dcX2Row.selectionLabel, 'X2 — FC Alverca ou Nul (Corners)');
  assert.equal(formatPredicateHuman(['HOME_MINUS_AWAY', 'GE', 0], { HOME: 'Estoril Praia', AWAY: 'FC Alverca' }), 'Estoril Praia ≥ FC Alverca');
  assert.equal(formatPredicateHuman(['HOME_MINUS_AWAY', 'LE', 0], { HOME: 'Estoril Praia', AWAY: 'FC Alverca' }), 'FC Alverca ≥ Estoril Praia');

  // Aucune confusion probabiliste : probabilité et label binaire strictement null sur 1X/X2
  assert.equal(dc1xRow.probability, null);
  assert.equal(dc1xRow.nativeBinaryHomeProb, null);
  assert.equal(dcX2Row.probability, null);
  assert.equal(dcX2Row.nativeBinaryHomeProb, null);
  assert.ok(typeof v1Row.nativeBinaryHomeProb === 'number');

  // Séparation stricte des filtres directionnels V1 vs 1X et V2 vs X2 + exclusion minNativeProb
  const onlyV1 = filterCtsoSelectionRows([v1Row, dc1xRow, dcX2Row], { direction: 'V1' }, null);
  assert.deepEqual(onlyV1.map(r => r.expressionId), [v1Eid]);
  const only1X = filterCtsoSelectionRows([v1Row, dc1xRow, dcX2Row], { direction: '1X' }, null);
  assert.deepEqual(only1X.map(r => r.expressionId), [dc1xEid]);
  const onlyX2 = filterCtsoSelectionRows([v1Row, dc1xRow, dcX2Row], { direction: 'X2' }, null);
  assert.deepEqual(onlyX2.map(r => r.expressionId), [dcX2Eid]);
  assert.equal(filterCtsoSelectionRows([v1Row, dc1xRow, dcX2Row], { minNativeProb: '0.55' }, null).length, 0);

  // Coexistence V1 + 1X en Retenues et X2 en Abstentions (3 catégories uniquement)
  const counts = summarizeCtsoSelectionCounts([v1Row, dc1xRow, dcX2Row]);
  assert.deepEqual(counts, { retained: 2, alternative: 0, abstention: 1, all: 3 });
});

console.log(`Passed: ${passed}`);

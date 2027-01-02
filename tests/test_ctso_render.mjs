import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

console.log('=== WEB-025 CTSO Intelligence SSR Render Tests ===');

const CTSO_DIR = path.resolve('public/data/titanium_v2/ctso');
const INDEX = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'index.json'), 'utf8'));
const PL_DOC = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'leagues/premierleague.json'), 'utf8'));
const CH_DOC = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'leagues/championship.json'), 'utf8'));
const LP_DOC = JSON.parse(fs.readFileSync(path.join(CTSO_DIR, 'leagues/ligaportugal.json'), 'utf8'));

const vite = await createServer({
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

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

try {
  const { indexCtsoLeagueDocument, CTSO_INITIAL_FILTERS } = await vite.ssrLoadModule(
    '/src/utils/ctsoIntelligenceSelectors.js'
  );
  const { CtsoForceBalancePanel } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoForceBalancePanel.jsx'
  );
  const { CtsoFamilyIntelligencePanel } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoFamilyIntelligencePanel.jsx'
  );
  const { CtsoKnowledgeLedgerView } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoKnowledgeLedgerView.jsx'
  );
  const { CtsoIntelligenceView } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoIntelligenceView.jsx'
  );
  const { CtsoSeriesConfrontationBlock } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoSeriesConfrontationBlock.jsx'
  );
  const { CtsoSelectionsView } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoSelectionsView.jsx'
  );
  const { CtsoFilterRail } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoFilterRail.jsx'
  );
  const { CtsoFiltersBar } = await vite.ssrLoadModule(
    '/src/components/ctsoIntelligence/CtsoFiltersBar.jsx'
  );

  const plIdx = indexCtsoLeagueDocument(PL_DOC, 'leagues/premierleague.json');
  const chIdx = indexCtsoLeagueDocument(CH_DOC, 'leagues/championship.json');
  const predFile = fs.readdirSync(path.resolve('public/data/titanium_v2/predictions')).find(f => f.endsWith('.json'));
  const predsRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/predictions', predFile), 'utf8'));
  const coreMatches = Array.isArray(predsRaw) ? predsRaw : (predsRaw.matches || predsRaw.predictions);
  const coreById = new Map(coreMatches.map(m => [m.Match_ID, m]));

  await test('Manchester United vs Sunderland AFC : rapports de force + L1 + SHOTS + équivalence + Series QUALIFIED', () => {
    const mu = plIdx.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
    const fbHtml = renderToStaticMarkup(
      React.createElement(CtsoForceBalancePanel, {
        matchEntry: mu,
        coreMatch: coreById.get(mu.matchId),
        defaultDetailsOpen: true,
      })
    );
    assert.match(fbHtml, /Conclusion CTSO · L1/);
    assert.match(fbHtml, /Jugement LLM · Scellé/);
    // Combos 15 avec couleurs canoniques SI (emerald pour UNDERVALUED, orange pour HOT)
    assert.match(fbHtml, /text-emerald-700[^>]*>UNDERVALUED<\/span>[\s\S]*?\+[\s\S]*?NEUTRAL/);
    assert.match(fbHtml, /FAIR<\/span>[\s\S]*?\+[\s\S]*?text-orange-600[^>]*>HOT/);
    // Distinction claire des champs Justice / position_diff / points_diff / Momentum
    assert.match(fbHtml, /Statut Justice/);
    assert.match(fbHtml, /Score Justice/);
    assert.match(fbHtml, /Écart de position/);
    assert.match(fbHtml, /Écart xPts − Pts/);
    assert.match(fbHtml, /Momentum/);
    assert.match(fbHtml, /Undervalued[\s\S]*?\(-7 pl\.\)/);
    assert.match(fbHtml, /\+8,94/);
    assert.match(fbHtml, /1520,32/);
    assert.match(fbHtml, /H2H : NOT_PRODUCED/);
    assert.match(fbHtml, /Man United/);
    assert.doesNotMatch(fbHtml, /score composite|indice de confiance/i);

    const famHtml = renderToStaticMarkup(
      React.createElement(CtsoFamilyIntelligencePanel, {
        matchEntry: mu,
        activeFamily: 'SHOTS',
        onSelectFamily: () => {},
        filters: CTSO_INITIAL_FILTERS,
        allExpressions: plIdx.expressions,
        receipts: plIdx.receipts,
        references: plIdx.references,
        defaultMechanismsOpen: true,
      })
    );
    assert.match(famHtml, /V1 — Man United \(Shots\)/);
    assert.match(famHtml, /λ \+1/);
    assert.doesNotMatch(famHtml, /lambda_home_scientific_plus_1/);
    assert.match(famHtml, /QUALIFIED/);
    assert.match(famHtml, /Dominance corroborée/);
    assert.match(famHtml, /Production vs Référence/);
    assert.match(famHtml, /Compensation Team ↔ Total/);
    assert.match(famHtml, /Standardisation &amp; Compression B1/);
    assert.match(famHtml, /Production élevée compressée vers le bas/);
    assert.doesNotMatch(famHtml, /Données brutes JSON des mécanismes/);
    // Super Signals actifs directement visibles, distincts des conclusions CTSO
    assert.match(famHtml, /Super Signals actifs natifs/);
    assert.match(famHtml, /SS-3G · distincts des conclusions CTSO/);
    // Axe 3 V8 : identité visuelle Jugement LLM sur L2 et L4 prioritaire + accès L3
    assert.match(famHtml, /Conclusion mécaniste CTSO · L2/);
    assert.match(famHtml, /Jugement LLM/);
    assert.match(famHtml, /Conclusion finale · L4/);
    assert.match(famHtml, /Voir jugement initial \(L3\)/);
  });

  await test('Series TEAM déplié affiche NO_QUALIFYING_TREND et note de non-additivité', () => {
    const mu = plIdx.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
    const over19 = mu.expertisedByFamily.SHOTS.find(e => e.event_id === 'team_home_over_19');
    const html = renderToStaticMarkup(
      React.createElement(CtsoSeriesConfrontationBlock, {
        series: over19.series,
        market: 'TEAM',
        defaultExpanded: true,
      })
    );
    assert.match(html, /NO_QUALIFYING_TREND/);
    assert.match(html, /ne s’additionnent pas/);
    assert.match(html, /ne signifie pas une confirmation directionnelle/);
  });

  await test('Millwall vs Portsmouth : dominance_contredite, Révisé, V1-V3 UNFAVORABLE', () => {
    const mw = chIdx.matchesById.get('20261229_MILLWALLFC_PORTSMOUTHFC');
    const fbHtml = renderToStaticMarkup(React.createElement(CtsoForceBalancePanel, { matchEntry: mw }));
    assert.match(fbHtml, /Indisponible/); // FI unavailable
    const famHtml = renderToStaticMarkup(
      React.createElement(CtsoFamilyIntelligencePanel, {
        matchEntry: mw,
        activeFamily: 'CORNERS',
        onSelectFamily: () => {},
        filters: CTSO_INITIAL_FILTERS,
        allExpressions: chIdx.expressions,
        receipts: chIdx.receipts,
        references: chIdx.references,
      })
    );
    assert.match(famHtml, /Dominance contredite/);
    assert.match(famHtml, /Révisé/);
    assert.match(famHtml, /UNFAVORABLE/);
    assert.match(famHtml, /NOT_PRODUCED_FOR_CORNERS/);
  });

  await test('Birmingham vs Cardiff : Total Series partiel MATCH_SERIES_COUNTERS_UNVERIFIED', () => {
    const bc = chIdx.matchesById.get('20261229_BIRMINGHAMCITY_CARDIFFCITY');
    const totalOver = bc.expertisedByFamily.CORNERS.find(e => e.event_id === 'total_over');
    const html = renderToStaticMarkup(
      React.createElement(CtsoSeriesConfrontationBlock, {
        series: totalOver.series,
        market: 'TOTAL',
        defaultExpanded: true,
      })
    );
    assert.match(html, /MATCH_SERIES_COUNTERS_UNVERIFIED/);
    assert.match(html, /OVER 8\/10/);
  });

  await test('Coventry vs Brentford (RESERVE) : état neutre sans erreur et THROWS NOT_PRODUCED', () => {
    const cb = plIdx.matchesById.get('20261230_COVENTRYCITY_BRENTFORD');
    const fbHtml = renderToStaticMarkup(React.createElement(CtsoForceBalancePanel, { matchEntry: cb }));
    assert.match(fbHtml, /RESERVE/);
    assert.match(fbHtml, /aucun constat L1–L4 scellé/);
    const thHtml = renderToStaticMarkup(
      React.createElement(CtsoFamilyIntelligencePanel, {
        matchEntry: cb,
        activeFamily: 'THROWS',
        onSelectFamily: () => {},
        filters: CTSO_INITIAL_FILTERS,
        allExpressions: plIdx.expressions,
        receipts: plIdx.receipts,
        references: plIdx.references,
      })
    );
    assert.match(thHtml, /NOT_PRODUCED/);
  });

  await test('Lentille Par Connaissances (V9) : espace de découverte regroupé par rencontre, LLM, sans registre technique L1–L4', () => {
    const html = renderToStaticMarkup(
      React.createElement(CtsoKnowledgeLedgerView, {
        rows: chIdx.knowledgeRows,
        loadedLeagueNames: ['Championship'],
        unloadedLeagueEntries: [],
        hasAnnotationFilter: false,
        onSelectRow: () => {},
        onLoadLeague: () => {},
      })
    );
    assert.match(html, /131 constats/);
    assert.match(html, /Tout explorer/);
    assert.match(html, /Dominances/);
    assert.match(html, /Dynamiques &amp; Volume/);
    assert.match(html, /Profondeur &amp; Lambda/);
    assert.match(html, /Confrontation Series/);
    assert.match(html, /Hors retenues/);
    assert.match(html, /Rapport de force global/);
    assert.match(html, /Jugement LLM/);
    assert.match(html, /Conclusion finale · LLM/);
    assert.match(html, /Non annoté/);
    assert.doesNotMatch(html, /Archives? sans disposition/);
    assert.match(html, /Dominance contredite/);
    assert.match(html, /Compression/);
    assert.match(html, /Par rencontre/);
  });

  await test('Vue CtsoSelectionsView (Lot B) : 3 catégories principales uniquement, alternatives conditionnelles distinctes, H2H binaire et rétrocompatibilité', () => {
    // 1. Anciens reçus sans disposition : aucun onglet/compteur/badge « Archives sans disposition »,
    // aucun Single retenu inventé, 3 onglets principaux uniquement
    const archiveRows = plIdx.selectionRows;
    assert.equal(archiveRows.filter(r => r.stance === 'retained').length, 0);
    assert.equal(archiveRows.filter(r => r.stance === null).length, archiveRows.length);
    const archiveHtml = renderToStaticMarkup(
      React.createElement(CtsoSelectionsView, {
        rows: [],
        totalCounts: { retained: 0, alternative: 0, abstention: 0, all: archiveRows.length },
        stanceScope: 'retained',
        onChangeStanceScope: () => {},
        leagueEntries: [{ path: 'leagues/premierleague.json', slug: 'premierleague', bytes: 3671930 }],
        loadedLeagues: { 'leagues/premierleague.json': plIdx },
        loadingPaths: {},
        coreByMatchId: new Map(),
        onToggleLeague: () => {},
        onOpenMatch: () => {},
      })
    );
    assert.match(archiveHtml, /Retenues[\s\S]*?\(0\)/);
    assert.match(archiveHtml, /Alternatives[\s\S]*?\(0\)/);
    assert.match(archiveHtml, /Abstentions[\s\S]*?\(0\)/);
    assert.doesNotMatch(archiveHtml, /Archives? sans disposition/i);
    assert.doesNotMatch(archiveHtml, /Archive · Sans disposition/i);
    assert.doesNotMatch(archiveHtml, /Single CTSO/);
    assert.doesNotMatch(archiveHtml, /\bL0\b|\bL1\b|\bL2\b|\bL3\b|\bL4\b|L3\/L4/);
    assert.doesNotMatch(archiveHtml, /predicate_id|result_id|NATIVE_PUBLISHED|V9_TEAM_B1|HOME_MINUS_AWAY/);

    // 2. Cas scellés Lot B : Retenue (Single CTSO), Alternatives conditionnelles (Sunderland + Estoril), Abstention
    const plLotB = structuredClone(PL_DOC);
    const lpLotB = structuredClone(LP_DOC);
    const setDisp = (doc, eid, disp, { l3Disp = disp, changeReason = null } = {}) => {
      const expr = doc.expressions[eid];
      expr.disposition = disp;
      expr.disposition_provenance = {
        status: 'SEALED',
        authoritative_unit: 'l4',
        authoritative_result_id: expr.l4_result_id,
        l3_disposition: l3Disp,
        l3_result_id: expr.l3_result_id,
        l4_disposition: disp,
        l4_result_id: expr.l4_result_id,
        changed_in_l4: l3Disp !== disp,
        change_reason: changeReason,
      };
      doc.receipts[expr.l3_result_id].disposition = l3Disp;
      doc.receipts[expr.l4_result_id].disposition = disp;
      if (changeReason) doc.receipts[expr.l4_result_id].disposition_change_reason = changeReason;
      doc.findings[`${expr.l3_result_id}:0`].disposition = l3Disp;
      doc.findings[`${expr.l4_result_id}:0`].disposition = disp;
    };

    const retainedEid = '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SHOTS|h2h_home';
    const sunEid = '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SOT|team_away_over_4';
    const absEid = '20261230_MANCHESTERUNITED_SUNDERLANDAFC|SHOTS|team_home_over_19';
    const estEid = '20261230_ESTORILPRAIA_FCALVERCA|CORNERS|h2h_home';
    setDisp(plLotB, retainedEid, 'retained');
    setDisp(plLotB, sunEid, 'alternative');
    setDisp(plLotB, absEid, 'abstention', {
      l3Disp: 'alternative',
      changeReason: 'Extension écartée après confrontation historique.',
    });
    setDisp(lpLotB, estEid, 'alternative');
    const estTeamEid = '20261230_ESTORILPRAIA_FCALVERCA|CORNERS|team_home_over_6';
    const estTeamL4 = lpLotB.expressions[estTeamEid].l4_result_id;
    lpLotB.annotations.est_alt_link = {
      finding_id: `${estTeamL4}:0`,
      pointer: '/conclusion',
      quote: 'Le duel reste une alternative moins dépendante du volume absolu.',
      phenomenon: 'rapport_de_force',
      qualification: null,
      side: 'HOME',
      family: 'CORNERS',
      relation: 'alternative',
      expression_ids: [estEid],
      match_id: '20261230_ESTORILPRAIA_FCALVERCA',
      scope: 'TEAM_HOME',
    };

    const plLotBIdx = indexCtsoLeagueDocument(plLotB, 'leagues/premierleague.json');
    const lpLotBIdx = indexCtsoLeagueDocument(lpLotB, 'leagues/ligaportugal.json');

    // Retenue : badge Single CTSO + Label binaire distinct pour H2H
    const retainedRow = plLotBIdx.selectionRows.find(r => r.expressionId === retainedEid);
    const retainedHtml = renderToStaticMarkup(
      React.createElement(CtsoSelectionsView, {
        rows: [retainedRow],
        totalCounts: { retained: 1, alternative: 2, abstention: 1, unspecified: 0, all: 4 },
        stanceScope: 'retained',
        onChangeStanceScope: () => {},
        leagueEntries: [{ path: 'leagues/premierleague.json', slug: 'premierleague', bytes: 3671930 }],
        loadedLeagues: { 'leagues/premierleague.json': plLotBIdx },
        loadingPaths: {},
        coreByMatchId: new Map(),
        onToggleLeague: () => {},
        onOpenMatch: () => {},
      })
    );
    assert.match(retainedHtml, /Single CTSO/);
    assert.match(retainedHtml, /Voir Match/);
    assert.match(retainedHtml, /V1 — Man United \(Shots\)/);
    assert.match(retainedHtml, /Label binaire/);
    assert.match(retainedHtml, /Victoire stricte ≠ label/);
    assert.doesNotMatch(retainedHtml, /Prob\.\s+\d/);

    // Alternatives (Sunderland Over 3.5 SOT + Estoril–Alverca Corners H2H) :
    // jamais présentées comme Single CTSO, conditions & réserves directement sur la carte
    const sunRow = plLotBIdx.selectionRows.find(r => r.expressionId === sunEid);
    const estRow = lpLotBIdx.selectionRows.find(r => r.expressionId === estEid);
    const altHtml = renderToStaticMarkup(
      React.createElement(CtsoSelectionsView, {
        rows: [sunRow, estRow],
        totalCounts: { retained: 1, alternative: 2, abstention: 1, unspecified: 0, all: 4 },
        stanceScope: 'alternative',
        onChangeStanceScope: () => {},
        leagueEntries: [
          { path: 'leagues/premierleague.json', slug: 'premierleague', bytes: 3671930 },
          { path: 'leagues/ligaportugal.json', slug: 'ligaportugal', bytes: 1000000 },
        ],
        loadedLeagues: {
          'leagues/premierleague.json': plLotBIdx,
          'leagues/ligaportugal.json': lpLotBIdx,
        },
        loadingPaths: {},
        coreByMatchId: new Map(),
        onToggleLeague: () => {},
        onOpenMatch: () => {},
      })
    );
    assert.match(altHtml, /Alternative conditionnelle/);
    assert.doesNotMatch(altHtml, /Single CTSO/);
    assert.match(altHtml, /Conditions &amp; réserves/);
    assert.match(altHtml, /4,84 à volume B1 surestime/);
    assert.match(altHtml, /Alverca garde davantage de tilt/);
    assert.match(altHtml, /V1 — Estoril Praia \(Corners\)/);
    assert.match(altHtml, /Expression liée : Estoril Praia — Over 5\.5 Corners/);
    assert.match(altHtml, /Label binaire/);
    assert.match(altHtml, /Victoire stricte ≠ label/);
    assert.match(altHtml, /Prob\.\s+55,0 %/);
    assert.doesNotMatch(altHtml, /\bL0\b|\bL1\b|\bL2\b|\bL3\b|\bL4\b|L3\/L4/);

    // Abstention avec transition L3→L4 : badge Abstention CTSO (jamais Single CTSO) + motif visible
    const absRow = plLotBIdx.selectionRows.find(r => r.expressionId === absEid);
    const absHtml = renderToStaticMarkup(
      React.createElement(CtsoSelectionsView, {
        rows: [absRow],
        totalCounts: { retained: 1, alternative: 2, abstention: 1, unspecified: 0, all: 4 },
        stanceScope: 'abstention',
        onChangeStanceScope: () => {},
        leagueEntries: [{ path: 'leagues/premierleague.json', slug: 'premierleague', bytes: 3671930 }],
        loadedLeagues: { 'leagues/premierleague.json': plLotBIdx },
        loadingPaths: {},
        coreByMatchId: new Map(),
        onToggleLeague: () => {},
        onOpenMatch: () => {},
      })
    );
    assert.match(absHtml, /Abstention CTSO/);
    assert.doesNotMatch(absHtml, /Single CTSO/);
    assert.match(absHtml, /Révision disposition :/);
    assert.match(absHtml, /Extension écartée après confrontation historique/);

    // 3. Cohérence des panneaux CtsoForceBalancePanel & CtsoFamilyIntelligencePanel :
    // anciens reçus consultables sans groupe spécifique ni disposition inventée, et 3 catégories sur Lot B
    const muHist = plIdx.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
    const muHistFb = renderToStaticMarkup(
      React.createElement(CtsoForceBalancePanel, { matchEntry: muHist })
    );
    assert.doesNotMatch(muHistFb, /\d+ ret\./);
    const muHistFam = renderToStaticMarkup(
      React.createElement(CtsoFamilyIntelligencePanel, {
        matchEntry: muHist,
        activeFamily: 'SHOTS',
        onSelectFamily: () => {},
        filters: CTSO_INITIAL_FILTERS,
        allExpressions: plIdx.expressions,
        receipts: plIdx.receipts,
        references: plIdx.references,
      })
    );
    assert.match(muHistFam, /V1 — Man United \(Shots\)/);
    assert.doesNotMatch(muHistFam, /Archives? sans disposition/i);
    assert.doesNotMatch(muHistFam, />Retenues \(\d+\)</);

    const muLotB = plLotBIdx.matchesById.get('20261230_MANCHESTERUNITED_SUNDERLANDAFC');
    const muLotBFb = renderToStaticMarkup(
      React.createElement(CtsoForceBalancePanel, { matchEntry: muLotB })
    );
    assert.match(muLotBFb, /1 ret\./);
    const muLotBFam = renderToStaticMarkup(
      React.createElement(CtsoFamilyIntelligencePanel, {
        matchEntry: muLotB,
        activeFamily: 'SHOTS',
        onSelectFamily: () => {},
        filters: CTSO_INITIAL_FILTERS,
        allExpressions: plLotBIdx.expressions,
        receipts: plLotBIdx.receipts,
        references: plLotBIdx.references,
      })
    );
    assert.match(muLotBFam, /Retenues \(1\)/);
    assert.match(muLotBFam, /Abstentions \(1\)/);
    assert.doesNotMatch(muLotBFam, /Archives? sans disposition/i);

    // 4. CtsoSelectionsView ne montre que les 3 onglets principaux
    const mixedRows = [...plLotBIdx.selectionRows, ...lpLotBIdx.selectionRows];
    const mixedCounts = {
      retained: mixedRows.filter(r => r.stance === 'retained').length,
      alternative: mixedRows.filter(r => r.stance === 'alternative').length,
      abstention: mixedRows.filter(r => r.stance === 'abstention').length,
      all: mixedRows.length,
    };
    const mixedHtml = renderToStaticMarkup(
      React.createElement(CtsoSelectionsView, {
        rows: mixedRows.filter(r => r.stance === 'abstention'),
        totalCounts: mixedCounts,
        stanceScope: 'abstention',
        onChangeStanceScope: () => {},
        leagueEntries: [],
        loadedLeagues: {
          'leagues/premierleague.json': plLotBIdx,
          'leagues/ligaportugal.json': lpLotBIdx,
        },
        loadingPaths: {},
        coreByMatchId: new Map(),
        onToggleLeague: () => {},
        onOpenMatch: () => {},
      })
    );
    assert.match(mixedHtml, new RegExp(`Retenues[\\s\\S]*?\\(${mixedCounts.retained}\\)`));
    assert.match(mixedHtml, new RegExp(`Alternatives[\\s\\S]*?\\(${mixedCounts.alternative}\\)`));
    assert.match(mixedHtml, new RegExp(`Abstentions[\\s\\S]*?\\(${mixedCounts.abstention}\\)`));
    assert.doesNotMatch(mixedHtml, /Archives? sans disposition/i);
  });

  await test('Watford vs Wolves : Elo FI natif, référence active, tactique, ancres Core et classement PI Total', () => {
    const ww = chIdx.matchesById.get('20261229_WATFORDFC_WOLVERHAMPTONWANDERERS');
    const fiCh = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/football_intelligence/multileague/football_intelligence_championship.json'), 'utf8'));
    const wwFiTarget = fiCh.target_matches.find(t => t.match_id === ww.matchId);
    const predFile = fs.readdirSync(path.resolve('public/data/titanium_v2/predictions')).find(f => f.endsWith('.json'));
    const predsRaw = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/predictions', predFile), 'utf8'));
    const wwCore = (Array.isArray(predsRaw) ? predsRaw : predsRaw.matches || predsRaw.predictions)
      .find(m => m.Match_ID === ww.matchId);
    const piIdx = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/prediction_intelligence/index.json'), 'utf8'));
    const piCh = JSON.parse(fs.readFileSync(path.resolve('public/data/titanium_v2/prediction_intelligence/leagues/championship.json'), 'utf8'));
    const wwPi = piCh.matches.find(m => m.match_id === ww.matchId);

    const fbHtml = renderToStaticMarkup(
      React.createElement(CtsoForceBalancePanel, {
        matchEntry: ww,
        fiMatchResult: {
          matched: true,
          association: { target: wwFiTarget },
          dataset: { metadata: { cutoff: fiCh._metadata_.cutoff } },
        },
        coreMatch: wwCore,
        piMatchContext: wwPi,
        piIndex: piIdx,
        expectedRunId: INDEX.binding.run_id,
      })
    );
    assert.match(fbHtml, /1419,45/);
    assert.match(fbHtml, /1553,76/);
    assert.match(fbHtml, /#23/);
    assert.match(fbHtml, /#3/);
    assert.match(fbHtml, /#20/);
    assert.match(fbHtml, /#2/);
    assert.match(fbHtml, /#17/);
    assert.match(fbHtml, /#4/);
    assert.match(fbHtml, /Classements &amp; Elo/);
    assert.match(fbHtml, /-134,30/);
    assert.match(fbHtml, /1496,93/);
    assert.match(fbHtml, /FI natif/);
    assert.match(fbHtml, /1500,59/);
    assert.match(fbHtml, /1527,04/);
    assert.match(fbHtml, /5 pts/);
    assert.match(fbHtml, /8 pts/);
    assert.match(fbHtml, /SURVIVAL PANIC/);
    assert.match(fbHtml, /PLAYOFF SECURED/);
    assert.match(fbHtml, /44,8%/);
    assert.match(fbHtml, /55,5%/);
    assert.match(fbHtml, /ANALYTICAL_PRIORITY_ONLY/);
    assert.match(fbHtml, /26,39/);
    assert.match(fbHtml, /70,5 %/);
    // Axe 2 V8 : Multipliers Matrix (H2H) & Tactical Context Core V9
    assert.match(fbHtml, /Multipliers Matrix \(H2H\)/);
    assert.match(fbHtml, /TRG \(Quality\)/);
    assert.match(fbHtml, /Pressing/);
    assert.match(fbHtml, /Conversion/);
    assert.match(fbHtml, /Free Kicks/);
    assert.match(fbHtml, /Trajectory/);
    assert.match(fbHtml, /1\.0420/);
    assert.match(fbHtml, /0\.9580/);
    assert.match(fbHtml, /Tactical Context/);
    assert.match(fbHtml, /Match Openness Index/);
    assert.match(fbHtml, /Réf\. Ligue \(médiane\) :/);
    assert.match(fbHtml, /Wastefulness Scores/);
    assert.match(fbHtml, /0\.489/);

    // Sans FI ni PI compatibles : état explicite sans substitution silencieuse
    const fbNoSupp = renderToStaticMarkup(
      React.createElement(CtsoForceBalancePanel, {
        matchEntry: ww,
        fiMatchResult: null,
        piStatus: { status: 'INCOMPATIBLE', reason: 'RUN_ID_MISMATCH' },
      })
    );
    assert.match(fbNoSupp, /Indisponible/);
    assert.match(fbNoSupp, /PI incompatible/);
    assert.doesNotMatch(fbNoSupp, /1419,45/);
  });

  await test('CtsoFilterRail : template SI exact (ligues groupées, #rang, Fav., Combos 15 colorés, position_diff, zéro Mo)', () => {
    const html = renderToStaticMarkup(
      React.createElement(CtsoFilterRail, {
        railRef: { current: null },
        leagueEntries: [
          {
            path: 'leagues/premierleague.json',
            slug: 'premierleague',
            bytes: 3671930,
            coverage: { native: { matches: 10 } },
          },
          {
            path: 'leagues/championship.json',
            slug: 'championship',
            bytes: 4000000,
            coverage: { native: { matches: 12 } },
          },
        ],
        loadedLeagues: {
          'leagues/premierleague.json': plIdx,
        },
        loadingPaths: {},
        selectedLeaguePath: 'leagues/premierleague.json',
        onSelectLeague: () => {},
        activeLeagueLabel: 'Premier League',
        matches: plIdx.matchesList,
        coreByMatchId: coreById,
        matchReasonsById: new Map(),
        selectedMatchId: '20261230_MANCHESTERUNITED_SUNDERLANDAFC',
        onSelectMatch: () => {},
        activeLeagueLoading: false,
        activeLeagueError: null,
        railMatchSearch: '',
        onChangeRailMatchSearch: () => {},
        railDensity: 'analytical',
        onToggleRailDensity: () => {},
        railLeaguesRatio: 0.34,
        onChangeRailLeaguesRatio: () => {},
        onResetRailLeaguesRatio: () => {},
        onCloseRail: () => {},
      })
    );
    assert.match(html, /si-rail/);
    assert.match(html, /Filtre rail \(2 ligues\)/);
    assert.match(html, /TOP 7 EUROPÉEN/i);
    assert.match(html, /LIGUES SECONDAIRES EUROPE/i);
    assert.match(html, /#17/);
    assert.match(html, /#15/);
    assert.match(html, /Fav\./);
    assert.match(html, /Undervalued[\s\S]*?-7 pl\./);
    assert.match(html, /text-emerald-700/);
    // Archive historique sans disposition : aucune retenue inventée dans le rail
    assert.match(html, /Pistes :/);
    assert.doesNotMatch(html, /Retenues :/);
    assert.doesNotMatch(html, /\+ Comp\. B/);
    assert.doesNotMatch(html, /\d+,\d+\s*Mo|\d+\s*Mo\b/i);

    // Avec disposition scellée `retained` : le rail affiche `Retenues : 1`
    const plWithRetained = structuredClone(PL_DOC);
    const shotH2h = plWithRetained.expressions['20261230_MANCHESTERUNITED_SUNDERLANDAFC|SHOTS|h2h_home'];
    shotH2h.disposition = 'retained';
    plWithRetained.receipts[shotH2h.l4_result_id].disposition = 'retained';
    const plRetIdx = indexCtsoLeagueDocument(plWithRetained, 'leagues/premierleague.json');
    const htmlWithRetained = renderToStaticMarkup(
      React.createElement(CtsoFilterRail, {
        railRef: { current: null },
        leagueEntries: [
          {
            path: 'leagues/premierleague.json',
            slug: 'premierleague',
            bytes: 3671930,
            coverage: { native: { matches: 10 } },
          },
        ],
        loadedLeagues: { 'leagues/premierleague.json': plRetIdx },
        loadingPaths: {},
        selectedLeaguePath: 'leagues/premierleague.json',
        onSelectLeague: () => {},
        activeLeagueLabel: 'Premier League',
        matches: plRetIdx.matchesList,
        coreByMatchId: coreById,
        matchReasonsById: new Map(),
        selectedMatchId: '20261230_MANCHESTERUNITED_SUNDERLANDAFC',
        onSelectMatch: () => {},
        activeLeagueLoading: false,
        activeLeagueError: null,
        railMatchSearch: '',
        onChangeRailMatchSearch: () => {},
        railDensity: 'analytical',
        onToggleRailDensity: () => {},
        railLeaguesRatio: 0.34,
        onChangeRailLeaguesRatio: () => {},
        onResetRailLeaguesRatio: () => {},
        onCloseRail: () => {},
      })
    );
    assert.match(htmlWithRetained, /Retenues :[\s\S]*?1/);
  });

  await test('CtsoFiltersBar (WEB-025) : barre sticky plein espace, panneau avancé flottant compact ancré, familles sans bouton Match', () => {
    const activeFilters = {
      ...CTSO_INITIAL_FILTERS,
      family: 'SHOTS',
      market: 'TEAM',
      minNativeProb: '0.62',
      qualification: 'dominance_corroboree',
    };
    const selectionsHtml = renderToStaticMarkup(
      React.createElement(CtsoFiltersBar, {
        lens: 'selections',
        filters: activeFilters,
        currentLensFilters: activeFilters,
        onUpdateFilters: () => {},
        onResetAll: () => {},
        loadedLeagueNames: ['Championship', 'PremierLeague'],
        loadedLeaguesCount: 2,
        filteredCount: 4,
        filteredUnitLabel: 'sél.',
        showAdvancedFilters: true,
        onToggleAdvancedFilters: () => {},
        activeAdvancedCount: 2,
      })
    );
    assert.match(selectionsHtml, /ctso-filters-sticky/);
    assert.match(selectionsHtml, /data-stuck="false"/);
    assert.match(selectionsHtml, /pi-dock-surface/);
    assert.match(selectionsHtml, /pi-segmented-group/);
    assert.match(selectionsHtml, /pi-control-field/);
    assert.match(selectionsHtml, /ctso-active-filter-pills/);
    assert.match(selectionsHtml, /ctso-advanced-filters-panel/);
    assert.match(selectionsHtml, /ctso-adv-popover/);
    assert.match(selectionsHtml, /ctso-adv-input/);
    assert.match(selectionsHtml, /Voir 4 résultats/);
    assert.match(selectionsHtml, /≥ 62 %/);
    assert.match(selectionsHtml, /Exclut strictement les labels binaires H2H/);
    // Plus de grand tiroir latéral PI ni de navigation latérale interne
    assert.doesNotMatch(selectionsHtml, /ctso-advanced-filters-drawer/);
    assert.doesNotMatch(selectionsHtml, /pi-adv-nav-item/);
    assert.doesNotMatch(selectionsHtml, /type="range"/);

    // Vérification du sélecteur de familles sur Par Rencontres et Par Connaissances :
    // uniquement Toutes, Corners, Tirs, Cadrés, Touches (sans bouton Match dans la barre principale),
    // mais accès préservé aux connaissances globales de rencontre dans les filtres appropriés.
    for (const lensName of ['matches', 'knowledge']) {
      const html = renderToStaticMarkup(
        React.createElement(CtsoFiltersBar, {
          lens: lensName,
          filters: CTSO_INITIAL_FILTERS,
          currentLensFilters: CTSO_INITIAL_FILTERS,
          onUpdateFilters: () => {},
          onResetAll: () => {},
          loadedLeagueNames: ['Championship', 'PremierLeague'],
          loadedLeaguesCount: 2,
          filteredCount: 12,
          filteredUnitLabel: lensName === 'matches' ? 'rencontres' : 'constats',
          showAdvancedFilters: true,
          onToggleAdvancedFilters: () => {},
          activeAdvancedCount: 0,
        })
      );
      const familyGroups = html.match(/role="group" aria-label="Familles statistiques"[\s\S]*?<\/div>/g) || [];
      assert.equal(familyGroups.length, 2, `2 groupes familles (mobile + desktop) attendus pour ${lensName}`);
      for (const group of familyGroups) {
        assert.match(group, />Toutes<\/button>/);
        assert.match(group, />Corners<\/span>/);
        assert.match(group, />Tirs<\/span>/);
        assert.match(group, />Cadrés<\/span>/);
        assert.match(group, />Touches<\/span>/);
        assert.doesNotMatch(group, />Match<\/button>/);
      }
      // Accès préservé aux connaissances globales de rencontre (Match global L1 + marché Global)
      assert.match(html, /ctso-filter-global-match/);
      assert.match(html, /Match global \(L1\)/);
      assert.match(html, /Global \(Match \/ Famille\)/);
      if (lensName === 'knowledge') {
        assert.match(html, /Match · L1/);
      }
    }
  });

  await test('CtsoIntelligenceView échoue fail-closed si batch_sha256 ou matrix_sha256 incompatible', () => {
    const html = renderToStaticMarkup(
      React.createElement(CtsoIntelligenceView, {
        index: INDEX,
        coreSession: {
          runId: INDEX.binding.run_id,
          sessionId: INDEX.binding.run_id,
          sourceMatrixSha256: '0'.repeat(64),
          sourceBatchSha256: INDEX.binding.batch_sha256,
        },
      })
    );
    assert.match(html, /indisponible/i);
    assert.match(html, /matrix_sha256/i);
  });

  await test('Vue Lot C — Doubles chances 1X/X2 : rendu compact, coexistence V1+1X et absence de confusion probabiliste', () => {
    const lpDcDoc = JSON.parse(
      fs.readFileSync(path.join(CTSO_DIR, 'leagues/ligaportugal.json'), 'utf8')
    );
    const matchId = '20261230_ESTORILPRAIA_FCALVERCA';
    const v1Eid = `${matchId}|CORNERS|h2h_home`;
    const dc1xEid = `${matchId}|CORNERS|h2h_1x`;
    const v1Expr = lpDcDoc.expressions[v1Eid];
    lpDcDoc.expressions[v1Eid].disposition = 'retained';
    lpDcDoc.expressions[v1Eid].disposition_provenance = { status: 'SEALED', authoritative_unit: 'l4', changed_in_l4: false };
    lpDcDoc.expressions[dc1xEid] = {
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
    lpDcDoc.receipts.dc_1x_l3 = { unit: 'l3', match_id: matchId, family: 'CORNERS', event_id: 'h2h_1x', disposition: 'retained' };
    lpDcDoc.receipts.dc_1x_l4 = {
      unit: 'l4', match_id: matchId, family: 'CORNERS', event_id: 'h2h_1x', disposition: 'retained',
      change: 'confrontation_indisponible', reason: 'V3_NO_EXACT_DOUBLE_CHANCE_EVENT',
    };
    lpDcDoc.findings['dc_1x_l4:0'] = {
      result_id: 'dc_1x_l4', unit: 'l4', match_id: matchId, family: 'CORNERS', scope: 'H2H',
      expression_id: dc1xEid, side: 'HOME', disposition: 'retained',
      text: {
        scope: 'H2H', phenomenon: 'rapport_de_force',
        conclusion: 'Double chance 1X Estoril Corners justifiée par le risque d’égalité.',
        uncertainty: 'Probabilité native indisponible.', contradictions: [], refs: [], metrics: [], action: 'conclure', next: '—', missing: [],
      },
    };
    lpDcDoc.series[dc1xEid] = {
      status: 'UNAVAILABLE', reason: 'V3_NO_EXACT_DOUBLE_CHANCE_EVENT',
      change: 'confrontation_indisponible',
    };

    const dcIdx = indexCtsoLeagueDocument(lpDcDoc, 'leagues/ligaportugal.json');
    const v1Row = dcIdx.selectionRows.find(r => r.expressionId === v1Eid);
    const dc1xRow = dcIdx.selectionRows.find(r => r.expressionId === dc1xEid);

    // Rendu isolé de la carte 1X : zéro label binaire affiché comme probabilité
    const dcOnlyHtml = renderToStaticMarkup(
      React.createElement(CtsoSelectionsView, {
        rows: [dc1xRow],
        totalCounts: { retained: 2, alternative: 0, abstention: 0, all: 2 },
        stanceScope: 'retained',
        onChangeStanceScope: () => {},
        leagueEntries: [{ path: 'leagues/ligaportugal.json', slug: 'ligaportugal', bytes: 1000000 }],
        loadedLeagues: { 'leagues/ligaportugal.json': dcIdx },
        loadingPaths: {},
        coreByMatchId: new Map(),
        onToggleLeague: () => {},
        onOpenMatch: () => {},
      })
    );
    assert.match(dcOnlyHtml, /1X — Estoril Praia ou Nul \(Corners\)/);
    assert.match(dcOnlyHtml, /Prob\. indisponible/);
    assert.match(dcOnlyHtml, /Double chance/);
    assert.doesNotMatch(dcOnlyHtml, /Label binaire/);
    assert.doesNotMatch(dcOnlyHtml, /Victoire stricte ≠ label/);
    assert.doesNotMatch(dcOnlyHtml, /Archives? sans disposition/i);

    // Coexistence simultanée V1 + 1X dans Retenues
    const coexistHtml = renderToStaticMarkup(
      React.createElement(CtsoSelectionsView, {
        rows: [v1Row, dc1xRow],
        totalCounts: { retained: 2, alternative: 0, abstention: 0, all: 2 },
        stanceScope: 'retained',
        onChangeStanceScope: () => {},
        leagueEntries: [{ path: 'leagues/ligaportugal.json', slug: 'ligaportugal', bytes: 1000000 }],
        loadedLeagues: { 'leagues/ligaportugal.json': dcIdx },
        loadingPaths: {},
        coreByMatchId: new Map(),
        onToggleLeague: () => {},
        onOpenMatch: () => {},
      })
    );
    assert.match(coexistHtml, /V1 — Estoril Praia \(Corners\)/);
    assert.match(coexistHtml, /1X — Estoril Praia ou Nul \(Corners\)/);

    // Panneau famille : affichage compact + prédicat humain exact
    const estMatch = dcIdx.matchesById.get(matchId);
    const famHtml = renderToStaticMarkup(
      React.createElement(CtsoFamilyIntelligencePanel, {
        matchEntry: estMatch,
        activeFamily: 'CORNERS',
        onSelectFamily: () => {},
        filters: CTSO_INITIAL_FILTERS,
        allExpressions: dcIdx.expressions,
        receipts: dcIdx.receipts,
        references: dcIdx.references,
      })
    );
    assert.match(famHtml, /1X — Estoril Praia ou Nul \(Corners\)/);
    assert.match(famHtml, /Prob\. native indisponible/);
    assert.match(famHtml, /Estoril Praia ≥ FC Alverca/);
  });
} finally {
  await vite.close();
}

console.log(`Passed: ${passed}`);

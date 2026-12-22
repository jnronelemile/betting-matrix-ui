import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import react from '@vitejs/plugin-react';

console.log('=== PI Advanced / PI Light Analytical Support Restitution Tests ===');

const vite = await createServer({
  configFile: false,
  plugins: [react()],
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error'
});

let passed = 0;
async function test(name, fn) {
  await fn();
  console.log(`  ✓ ${name}`);
  passed += 1;
}

try {
  const {
    ANALYTICAL_FILTER_PRESETS,
    buildActiveFilterChips,
    buildLeagueEngineRankMap,
    buildLeagueH2hHomeDominanceMap,
    countAdvancedActiveFilters,
    getAnalyticalEvidenceSummary,
    normalizeInspectorItem,
    resolveH2hDisplayIndicator,
    resolveH2hHomeDominanceProbability
  } = await vite.ssrLoadModule('/src/utils/predictionIntelligencePresentation.js');
  const {
    INITIAL_PI_FILTERS,
    filterPredictionItems,
    flattenLeaguePredictions
  } = await vite.ssrLoadModule('/src/utils/predictionIntelligenceLoader.js');
  const { PredictionComparisonTable } = await vite.ssrLoadModule(
    '/src/components/predictionIntelligence/PredictionComparisonTable.jsx'
  );
  const {
    AnalyticalSupportProfileSummary,
    H2hContextCard,
    L5LineContextTable,
    SeriesProofTable
  } = await vite.ssrLoadModule(
    '/src/components/predictionIntelligence/PredictionInspectorSections.jsx'
  );
  const { PiLightLeaguesView } = await vite.ssrLoadModule(
    '/src/components/predictionIntelligence/PiLightLeaguesView.jsx'
  );
  const { INITIAL_LIGHT_LEAGUE_FILTERS } = await vite.ssrLoadModule('/src/utils/piLightFilters.js');
  const { buildTicketIndexes } = await vite.ssrLoadModule('/src/utils/piLightLoader.js');

  const noop = () => {};

  await test('getAnalyticalEvidenceSummary: distingue strictement absent/null, vide [], false et 0', () => {
    const empty = getAnalyticalEvidenceSummary({});
    assert.equal(empty.modelSupport, null);
    assert.equal(empty.seriesState, null);
    assert.equal(empty.seriesCounts, null);
    assert.equal(empty.hasTextualMechanismsArray, false);
    assert.equal(empty.textualMechanismsCount, null);
    assert.equal(empty.hasFragilitiesArray, false);
    assert.equal(empty.fragilitiesCount, null);
    assert.equal(empty.documentedFragility, null);
    assert.equal(empty.seriesDirectionalConflict, null);
    assert.equal(empty.counterSignalsCount, null);
    assert.equal(empty.limitationsCount, null);

    const zeroAndFalse = getAnalyticalEvidenceSummary({
      supportProfile: {
        model_support: false,
        series_state: 'UNFAVORABLE_SIGNAL',
        documented_fragility: false,
        series_directional_conflict: false,
        counter_signals: [],
        limitations: ['Limitation structurale']
      },
      seriesEvidence: {
        signal_state: 'UNFAVORABLE_SIGNAL',
        counts: { favorable: 0, neutral: 0, unfavorable: 3, missing: 0 }
      },
      supportingMechanisms: [],
      fragilities: []
    });
    assert.equal(zeroAndFalse.modelSupport, false);
    assert.equal(zeroAndFalse.documentedFragility, false);
    assert.equal(zeroAndFalse.seriesDirectionalConflict, false);
    assert.equal(zeroAndFalse.hasTextualMechanismsArray, true);
    assert.equal(zeroAndFalse.textualMechanismsCount, 0);
    assert.equal(zeroAndFalse.hasFragilitiesArray, true);
    assert.equal(zeroAndFalse.fragilitiesCount, 0);
    assert.equal(zeroAndFalse.seriesCounts.favorable, 0);
    assert.equal(zeroAndFalse.seriesCounts.unfavorable, 3);
    assert.equal(zeroAndFalse.counterSignalsCount, 0);
    assert.equal(zeroAndFalse.limitationsCount, 1);
  });

  await test('Convergence Series preset: supprime minSupportingMechanisms résiduel & filtre exact sur 16 ligues', () => {
    const preset = ANALYTICAL_FILTER_PRESETS.find((p) => p.id === 'series_convergence');
    assert.ok(preset);
    assert.equal(preset.patch.modelSupport, 'TRUE');
    assert.deepEqual(preset.patch.seriesSignalStates, ['FAVORABLE_SIGNAL']);
    assert.equal(preset.patch.minSupportingMechanisms, null);

    // Simule un état contenant déjà un minSupportingMechanisms résiduel
    const residualFilters = {
      ...INITIAL_PI_FILTERS,
      minSupportingMechanisms: 2,
      ...preset.patch
    };
    assert.equal(residualFilters.minSupportingMechanisms, null);

    // Chips & compteurs
    const chips = buildActiveFilterChips(residualFilters);
    assert.ok(chips.some((c) => c.key === 'modelSupport' && c.label.includes('Oui')));
    assert.ok(chips.some((c) => c.key === 'seriesSignalStates'));
    assert.ok(!chips.some((c) => c.key === 'minSupportingMechanisms'));
    assert.equal(countAdvancedActiveFilters(residualFilters), 2);

    // Vérification sur le filtre indépendant minSupportingMechanisms
    const manualChips = buildActiveFilterChips({ ...INITIAL_PI_FILTERS, minSupportingMechanisms: 1 });
    assert.ok(manualChips.some((c) => c.label === 'Mécanismes textuels min : 1'));

    // Population réelle sur les 16 ligues PI Advanced
    const dir = 'public/data/titanium_v2/prediction_intelligence/leagues';
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    const allItems = [];
    for (const f of files) {
      const leagueData = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      allItems.push(...flattenLeaguePredictions(leagueData));
    }

    const oldMatches = filterPredictionItems(allItems, {
      ...INITIAL_PI_FILTERS,
      temporalMode: 'all',
      marketScopeGroup: 'ALL',
      seriesSignalStates: ['FAVORABLE_SIGNAL'],
      minSupportingMechanisms: 1
    });
    const newMatches = filterPredictionItems(allItems, {
      ...INITIAL_PI_FILTERS,
      temporalMode: 'all',
      marketScopeGroup: 'ALL',
      ...preset.patch
    });
    const favAll = filterPredictionItems(allItems, {
      ...INITIAL_PI_FILTERS,
      temporalMode: 'all',
      marketScopeGroup: 'ALL',
      seriesSignalStates: ['FAVORABLE_SIGNAL']
    });
    const favModelFalse = filterPredictionItems(allItems, {
      ...INITIAL_PI_FILTERS,
      temporalMode: 'all',
      marketScopeGroup: 'ALL',
      seriesSignalStates: ['FAVORABLE_SIGNAL'],
      modelSupport: 'FALSE'
    });

    assert.equal(oldMatches.length, 314);
    assert.equal(newMatches.length, 5057);
    assert.equal(favAll.length, 5667);
    assert.equal(favModelFalse.length, 610);
    assert.equal(newMatches.length + favModelFalse.length, favAll.length);
    // Vérifie que 100 % des STRONG_SUPPORT (1 558) sont retenus
    const strongInNew = newMatches.filter(
      (x) => x.epistemic_breakdown?.analytical_support_profile?.qualitative_tier === 'STRONG_SUPPORT'
    );
    assert.equal(strongInNew.length, 1558);
  });

  await test('Trabzonspor vs Kocaelispor (PI Advanced): Soutien compact, Rang moteur & H2H % sur TEAM_*', () => {
    const superlig = JSON.parse(
      fs.readFileSync('public/data/titanium_v2/prediction_intelligence/leagues/superlig.json', 'utf8')
    );
    const engineRankByMatchId = buildLeagueEngineRankMap(superlig.matches);
    const h2hHomeDominanceByMatchId = buildLeagueH2hHomeDominanceMap(superlig.matches);
    const items = flattenLeaguePredictions(superlig).filter(
      (p) =>
        p._matchId === '20261221_TRABZONSPOR_KOCAELISPOR' &&
        p.epistemic_breakdown?.analytical_support_profile?.qualitative_tier === 'STRONG_SUPPORT'
    );
    assert.ok(items.length >= 4, `Attendu >= 4 STRONG_SUPPORT, trouvé ${items.length}`);

    const html = renderToStaticMarkup(
      React.createElement(PredictionComparisonTable, {
        displayedItems: items.slice(0, 4),
        totalFilteredCount: items.slice(0, 4).length,
        engineRankByMatchId,
        h2hHomeDominanceByMatchId,
        onSelectPrediction: noop,
        nowMs: Date.now()
      })
    );
    assert.ok(!html.includes('0 sout. · 0 frag.'), 'Le compteur trompeur ne doit plus apparaître');
    assert.ok(html.includes('<div title="Appréciation qualitative non calibrée">Soutien</div>'));
    assert.ok(!html.includes('Soutien (non calibré)'));
    assert.ok(html.includes('H2H %'), 'Colonne H2H % attendue sur TEAM_*');
    assert.ok(html.includes('Rang moteur'), 'Rang moteur doit être affiché sur les marchés TEAM_*');
    assert.ok(html.includes('fav.') && html.includes('déf.'), 'Compteurs Series natifs (fav./déf.) attendus sur TEAM_*');
    assert.ok(!html.includes('series_evidence.h2h_volume_dominance'), 'Aucun chemin JSON technique dans l’infobulle H2H');
    assert.ok(html.includes('P(HOME &gt; AWAY)'), 'Infobulle courte P(HOME > AWAY) attendue');
    assert.ok(!html.includes('>Mod. Oui<'), 'Les infos secondaires ne doivent pas encombrer la cellule Soutien');
    assert.ok(html.includes('Soutien modèle (model_support) : true'), 'Les infos secondaires restent dans l’infobulle');

    // Vérifie le profil analytique enrichi sur le premier événement
    const norm = normalizeInspectorItem(items[0]);
    const profHtml = renderToStaticMarkup(
      React.createElement(AnalyticalSupportProfileSummary, {
        supportProfile: norm.supportProfile,
        seriesStateFallback: norm.seriesEvidence?.signal_state
      })
    );
    assert.ok(profHtml.includes('Modèle : Oui'));
    assert.ok(profHtml.includes('NATIVE_CAPTURE_V3'));
    assert.ok(profHtml.includes('Fragilité doc. : Non'));
    assert.ok(profHtml.includes('ne signifie pas absence absolue de limitations'));
    assert.ok(profHtml.includes('Model and exact-event Series agree'));
    assert.ok(profHtml.includes('observations may overlap'));
  });

  await test('H2H % répartition (HOME p / AWAY 1-p non strict), bornes couleur (61/39, 50/50, 55/45, 0/100, absent) et layout empilé <= 64px', () => {
    // Cas limites exigés : 61/39, 50/50, 55/45, 0/100, donnée indisponible
    const c61Home = resolveH2hDisplayIndicator({ homeProbability: 0.61, sectionKind: 'TEAM_STATS_HOME', entityOrSide: 'HOME' });
    const c61Away = resolveH2hDisplayIndicator({ homeProbability: 0.61, sectionKind: 'TEAM_STATS_AWAY', entityOrSide: 'AWAY' });
    assert.deepEqual(c61Home, { probability: 0.61, mode: 'HOME_GT_AWAY', color: 'green', percentText: '61.0 %' });
    assert.deepEqual(c61Away, { probability: 0.39, mode: 'AWAY_GTE_HOME', color: 'red', percentText: '39.0 %' });

    const c50Home = resolveH2hDisplayIndicator({ homeProbability: 0.5, sectionKind: 'MATCH_TOTAL', entityOrSide: 'MATCH' });
    const c50Away = resolveH2hDisplayIndicator({ homeProbability: 0.5, sectionKind: 'TEAM_STATS_AWAY', entityOrSide: 'AWAY' });
    assert.deepEqual(c50Home, { probability: 0.5, mode: 'HOME_GT_AWAY', color: 'yellow', percentText: '50.0 %' });
    assert.deepEqual(c50Away, { probability: 0.5, mode: 'AWAY_GTE_HOME', color: 'yellow', percentText: '50.0 %' });

    // Vérifie qu'il n'y a aucune dérive IEEE-754 sur 1 - 0.55 = 0.44999999999999996
    const c55Home = resolveH2hDisplayIndicator({ homeProbability: 0.55, sectionKind: 'TEAM_STATS_HOME', entityOrSide: 'HOME' });
    const c55Away = resolveH2hDisplayIndicator({ homeProbability: 0.55, sectionKind: 'H2H_STATS', entityOrSide: 'AWAY' });
    assert.deepEqual(c55Home, { probability: 0.55, mode: 'HOME_GT_AWAY', color: 'yellow', percentText: '55.0 %' });
    assert.deepEqual(c55Away, { probability: 0.45, mode: 'AWAY_GTE_HOME', color: 'yellow', percentText: '45.0 %' });

    const c0Home = resolveH2hDisplayIndicator({ homeProbability: 0, sectionKind: 'TEAM_STATS_HOME', entityOrSide: 'HOME' });
    const c0Away = resolveH2hDisplayIndicator({ homeProbability: 0, sectionKind: 'TEAM_STATS_AWAY', entityOrSide: 'AWAY' });
    assert.deepEqual(c0Home, { probability: 0, mode: 'HOME_GT_AWAY', color: 'red', percentText: '0.0 %' });
    assert.deepEqual(c0Away, { probability: 1, mode: 'AWAY_GTE_HOME', color: 'green', percentText: '100.0 %' });

    const c100Home = resolveH2hDisplayIndicator({ homeProbability: 1, sectionKind: 'H2H_STATS', entityOrSide: 'HOME' });
    const c100Away = resolveH2hDisplayIndicator({ homeProbability: 1, sectionKind: 'H2H_STATS', entityOrSide: 'AWAY' });
    assert.deepEqual(c100Home, { probability: 1, mode: 'HOME_GT_AWAY', color: 'green', percentText: '100.0 %' });
    assert.deepEqual(c100Away, { probability: 0, mode: 'AWAY_GTE_HOME', color: 'red', percentText: '0.0 %' });

    const cMissing = resolveH2hDisplayIndicator({ homeProbability: null, sectionKind: 'MATCH_TOTAL', entityOrSide: 'MATCH' });
    assert.deepEqual(cMissing, { probability: null, mode: 'UNAVAILABLE', color: 'gray', percentText: '—' });

    // Rendu réel sur MATCH_TOTAL, TEAM_STATS_HOME, TEAM_STATS_AWAY, H2H_STATS (HOME/AWAY) & THROWS absent
    const laliga = JSON.parse(
      fs.readFileSync('public/data/titanium_v2/prediction_intelligence/leagues/laliga.json', 'utf8')
    );
    const engineRankByMatchId = buildLeagueEngineRankMap(laliga.matches);
    const h2hHomeDominanceByMatchId = buildLeagueH2hHomeDominanceMap(laliga.matches);
    const match0 = laliga.matches[0];
    const allMatch0 = flattenLeaguePredictions(laliga).filter((p) => p._matchId === match0.match_id);
    const cornersSample = [
      allMatch0.find((p) => p.market === 'TOTAL_CORNERS' && p.direction === 'OVER'),
      allMatch0.find((p) => p.market === 'TEAM_CORNERS' && p.entity_or_side === 'HOME' && p.direction === 'OVER'),
      allMatch0.find((p) => p.market === 'TEAM_CORNERS' && p.entity_or_side === 'AWAY' && p.direction === 'OVER'),
      allMatch0.find((p) => p.market === 'H2H_CORNERS' && p.entity_or_side === 'HOME'),
      allMatch0.find((p) => p.market === 'H2H_CORNERS' && p.entity_or_side === 'AWAY')
    ].filter(Boolean);
    assert.equal(cornersSample.length, 5);

    const throwsRow = allMatch0.find((p) => p.market === 'TOTAL_THROWS' && p.direction === 'OVER');
    const itemsToRender = throwsRow ? [...cornersSample, throwsRow] : cornersSample;

    const homeRow = cornersSample.find((p) => p.market === 'H2H_CORNERS' && p.entity_or_side === 'HOME');
    const awayRow = cornersSample.find((p) => p.market === 'H2H_CORNERS' && p.entity_or_side === 'AWAY');
    const domHome = resolveH2hHomeDominanceProbability(homeRow);
    const domAway = resolveH2hHomeDominanceProbability(awayRow);
    assert.equal(domHome.probability, domAway.probability, 'La source native reste inchangée sur HOME et AWAY');
    assert.equal(domHome.probability, homeRow.series_evidence.h2h_volume_dominance.home_probability);
    assert.equal(resolveH2hHomeDominanceProbability({}).probability, null);

    const html = renderToStaticMarkup(
      React.createElement(PredictionComparisonTable, {
        displayedItems: itemsToRender,
        totalFilteredCount: itemsToRender.length,
        engineRankByMatchId,
        h2hHomeDominanceByMatchId,
        onSelectPrediction: noop,
        nowMs: Date.now()
      })
    );
    assert.ok(html.includes('>H2H %<'), 'Titre de colonne H2H % attendu');
    assert.ok(!html.includes('H2H — HOME &gt; AWAY'), 'Ancien titre long supprimé');
    assert.ok(html.includes('max-w-[64px]'), 'Largeur maximale 64px requise');
    assert.ok(html.includes('flex flex-col items-center justify-center'), 'Pastille empilée au-dessus du pourcentage centré');
    assert.ok(html.includes('Rang moteur'));

    const homePct = `${(domHome.probability * 100).toFixed(1)} %`;
    const awayPct = `${((1 - domHome.probability) * 100).toFixed(1)} %`;
    // 3 lignes HOME/TOTAL (TOTAL_CORNERS, TEAM_CORNERS HOME, H2H_CORNERS HOME) x 2 (desktop+mobile) = 6 occurrences min
    assert.ok(html.split(homePct).length - 1 >= 6, `Attendu >= 6 occurrences de ${homePct} (HOME/TOTAL desktop+mobile)`);
    // 2 lignes AWAY (TEAM_CORNERS AWAY, H2H_CORNERS AWAY) x 2 (desktop+mobile) = 4 occurrences min
    assert.ok(html.split(awayPct).length - 1 >= 4, `Attendu >= 4 occurrences de ${awayPct} (AWAY desktop+mobile)`);
    assert.ok(html.includes('P(HOME &gt; AWAY)'), 'Infobulle HOME > AWAY attendue');
    assert.ok(html.includes('P(AWAY &gt;= HOME)'), 'Infobulle AWAY >= HOME attendue');
    assert.ok(html.includes('bg-amber-400'), 'Pastille jaune attendue dans TEAM_STATS_* / H2H_STATS pour 45% <= p <= 55%');
    assert.ok(html.includes('w-3 h-3 rounded-full'), 'Pastille 12x12 px conservée hors MATCH_TOTAL');
    assert.ok(html.includes('w-[42px] h-[4px]'), 'Mini-barre 42x4 px attendue dans MATCH_TOTAL');
    assert.ok(!html.includes('bg-sky-500/80'), 'Le remplissage bleu statique doit être supprimé');
    assert.ok(html.includes('h-full rounded-full bg-amber-400'), 'Couleur dynamique de resolveH2hDisplayIndicator attendue sur la mini-barre MATCH_TOTAL');
    assert.ok(html.includes('left-1/2 -translate-x-1/2 w-px'), 'Repère vertical à 50 % attendu dans MATCH_TOTAL');
    if (throwsRow && !h2hHomeDominanceByMatchId.get(match0.match_id)?.has('THROWS')) {
      assert.ok(html.includes('bg-slate-300 dark:bg-slate-600/80'), 'Barre grise attendue si H2H THROWS indisponible dans MATCH_TOTAL');
      assert.ok(html.includes('P(HOME &gt; AWAY) indisponible'));
    }
    assert.ok(html.includes('sout.') && html.includes('frag.'), 'Format compact sout. · frag. conservé hors Series counts');
  });

  await test('documented_fragility: false ne masque jamais les limitations ni les contre-signaux', () => {
    const html = renderToStaticMarkup(
      React.createElement(AnalyticalSupportProfileSummary, {
        supportProfile: {
          model_support: true,
          series_state: 'CONDITIONAL_SUPPORT',
          documented_fragility: false,
          series_directional_conflict: true,
          counter_signals: ['MODEL_DIRECTION_DIVERGENCE'],
          limitations: ['Structural 2-class logistic omits Tie outcome.'],
          rationale: 'Test rationale',
          dependency_note: 'Test dependency note',
          parameter_availability: 'VERIFIED_PROJECTION'
        }
      })
    );
    assert.ok(html.includes('Fragilité doc. : Non'));
    assert.ok(html.includes('Conflit directionnel Series'));
    assert.ok(html.includes('Contre-signaux (1)'));
    assert.ok(html.includes('MODEL_DIRECTION_DIVERGENCE'));
    assert.ok(html.includes('Limitations documentées (1)'));
    assert.ok(html.includes('Structural 2-class logistic omits Tie outcome.'));
    assert.ok(html.includes('VERIFIED_PROJECTION'));
  });

  await test('PI Light: utilise series_state et expose L5/Series/H2H/Preuve sur le dataset actif', () => {
    const lightDir = 'public/data/titanium_v2/prediction_intelligence_light/leagues';
    const lightFiles = fs.readdirSync(lightDir).filter((f) => f.endsWith('.json'));
    assert.ok(lightFiles.length > 0, 'Au moins une ligue PI Light requise');
    const chosenFile = lightFiles.includes('superlig.json') ? 'superlig.json' : lightFiles[0];
    const lightLeague = JSON.parse(fs.readFileSync(path.join(lightDir, chosenFile), 'utf8'));
    const allLightEntries = Object.entries(lightLeague.events || {});
    const teamEntry =
      allLightEntries.find(
        ([, ev]) =>
          ev.analyst_python?.qualitative_tier === 'STRONG_SUPPORT' &&
          ev.analyst_python?.l5_line_context
      ) || allLightEntries.find(([, ev]) => ev.analyst_python?.l5_line_context);
    const totalEntry =
      allLightEntries.find(
        ([, ev]) =>
          ev.analyst_python?.qualitative_tier === 'STRONG_SUPPORT' &&
          ev.analyst_python?.series_proof
      ) || allLightEntries.find(([, ev]) => ev.analyst_python?.series_proof);
    assert.ok(teamEntry && totalEntry, 'Événements avec l5_line_context et series_proof attendus');

    const leaguePathRel = `leagues/${chosenFile}`;
    const htmlTeam = renderToStaticMarkup(
      React.createElement(PiLightLeaguesView, {
        indexProfile: '1.1',
        eventIndex: null,
        leagueOptions: [{ path: leaguePathRel, slug: chosenFile.replace(/\.json$/, ''), league: lightLeague.league || chosenFile, total: allLightEntries.length, reviewed: 10, abstained: 0, notReviewed: 0 }],
        loadedDocs: { [leaguePathRel]: true },
        resolvedEvents: lightLeague.events,
        leaguePath: leaguePathRel,
        league: lightLeague,
        loading: false,
        loadingPath: '',
        filters: INITIAL_LIGHT_LEAGUE_FILTERS,
        onChangeFilters: noop,
        onResetFilters: noop,
        onSelectLeague: noop,
        eventId: teamEntry[0],
        onSelectEvent: noop,
        judgments: { p1_comparison: { events: {} }, comparisons: {} },
        ticketData: null,
        lanesData: null,
        hasLanesDocument: false,
        ticketIndexes: buildTicketIndexes({ items: [], memberships: {}, builds: {} }),
        onLoadTicketsAndLanes: noop,
        onOpenTicket: noop,
        onReference: noop,
        ticketLabel: (id) => id,
        stickyDockTop: '46px'
      })
    );
    assert.ok(htmlTeam.includes('Modèle : Oui') || htmlTeam.includes('Modèle : Non'));
    assert.ok(htmlTeam.includes('Series : Favorable'));
    assert.ok(htmlTeam.includes('Contexte L5 ligne'));
    assert.ok(htmlTeam.includes('observations may overlap'));

    const htmlProof = renderToStaticMarkup(
      React.createElement(SeriesProofTable, { seriesProof: totalEntry[1].analyst_python.series_proof })
    );
    assert.ok(htmlProof.includes('Preuve Series'));
    assert.ok(htmlProof.includes('Domicile') && htmlProof.includes('Extérieur'));

    const htmlL5 = renderToStaticMarkup(
      React.createElement(L5LineContextTable, { l5LineContext: teamEntry[1].analyst_python.l5_line_context })
    );
    assert.ok(htmlL5.includes('Équipe (Pour L5)') && htmlL5.includes('Adversaire (Concédé L5)'));

    const htmlH2h = renderToStaticMarkup(
      React.createElement(H2hContextCard, {
        h2hContext: {
          status: 'AVAILABLE',
          pit_status: 'PIT_UNVERIFIED',
          home_probability: 0.5686,
          probabilistic_stage: 'V9_B1_BINARY_LOGISTIC',
          evidence: {
            unique_observations: 10,
            contrasts: { production: 2, concession: -1, dominance: 1 },
            v0: { state: 'MISSING' },
            v1: { state: 'CONFLICT' },
            v2: { state: 'FAVORABLE' },
            v3: { state: 'CONFLICT' }
          }
        }
      })
    );
    assert.ok(htmlH2h.includes('Contexte H2H') && htmlH2h.includes('56.9 %'));
    assert.ok(htmlH2h.includes('V2 : FAVORABLE'));
  });

  console.log(`\nTotal: ${passed} passed`);
} finally {
  await vite.close();
}

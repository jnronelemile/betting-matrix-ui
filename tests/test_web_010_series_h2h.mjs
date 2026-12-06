import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { buildSync } from 'esbuild';

import {
  H2H_GROUPS,
  NATIVE_H2H_HOME_LABELS,
  NATIVE_H2H_AWAY_LABELS,
  NATIVE_H2H_MATCH_LABELS,
  SOFASCORE_H2H_MATCH_LABELS_LOWER,
  parseH2hStreak,
  validateH2hContext,
  classifyH2hStreak,
  groupH2hStreaks
} from '../src/utils/seriesH2hAttribution.js';
import { matchTeamNames } from '../src/utils/titaniumLoader.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const compiledTabSeries = buildSync({
  entryPoints: [path.join(ROOT_DIR, 'src/components/dashboard/TabSeries.jsx')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['react', 'virtual:titanium-manifest'],
  write: false
}).outputFiles[0].text;

const tabSeriesModule = { exports: {} };
new Function('module', 'exports', 'require', compiledTabSeries)(
  tabSeriesModule,
  tabSeriesModule.exports,
  require
);
const TabSeries = tabSeriesModule.exports.default;
const renderTabSeries = (props) => renderToStaticMarkup(React.createElement(TabSeries, props));

console.log('=== DÉBUT DE LA SUITE DE TESTS WEB-010 (ATTRIBUTION SÉRIES H2H) ===\n');

// =============================================================================
// BLOC 1 : FIXTURES DÉTERMINISTES (UNITAIRES + FAIL-CLOSED + RENDU SSR)
// =============================================================================
console.log('[BLOC 1] Fixtures déterministes : catalogue fermé, Sofascore, fail-closed et SSR');

// 1.1 Exhaustivité et disjonction stricte du catalogue fermé des 65 libellés natifs
{
  const homeCount = NATIVE_H2H_HOME_LABELS.size;
  const awayCount = NATIVE_H2H_AWAY_LABELS.size;
  const matchCount = NATIVE_H2H_MATCH_LABELS.size;
  assert.equal(homeCount, 28, 'Le catalogue natif HOME doit contenir exactement 28 libellés');
  assert.equal(awayCount, 14, 'Le catalogue natif AWAY doit contenir exactement 14 libellés');
  assert.equal(matchCount, 23, 'Le catalogue natif MATCH doit contenir exactement 23 libellés');
  assert.equal(homeCount + awayCount + matchCount, 65, 'Le catalogue natif fermé doit totaliser 65 libellés');

  const union = new Set([
    ...NATIVE_H2H_HOME_LABELS,
    ...NATIVE_H2H_AWAY_LABELS,
    ...NATIVE_H2H_MATCH_LABELS
  ]);
  assert.equal(union.size, 65, 'Les 3 sous-catalogues natifs doivent être strictement disjoints');

  const nativeStats = {
    metadata: {
      source: 'football_master.db (100% Native)',
      fixture: 'Team Alpha vs Team Beta'
    }
  };
  const nativeMatch = { Matchup: 'Team Alpha vs Team Beta', League: 'LaLiga' };

  const syntheticAll65 = [
    ...Array.from(NATIVE_H2H_HOME_LABELS, (l, idx) => `${l}: ${idx % 2 === 0 ? '3' : '5/6'}`),
    ...Array.from(NATIVE_H2H_AWAY_LABELS, (l, idx) => `${l}: ${idx % 2 === 0 ? '6/6' : '4/5'}`),
    ...Array.from(NATIVE_H2H_MATCH_LABELS, (l, idx) => `${l}: ${idx % 2 === 0 ? '5/6' : '4'}`)
  ];
  const snapshot = JSON.stringify(syntheticAll65);
  const grouped = groupH2hStreaks(syntheticAll65, nativeStats, nativeMatch);

  assert.equal(JSON.stringify(syntheticAll65), snapshot, 'Les entrées ne doivent jamais être mutées');
  assert.equal(grouped.totalSeriesCount, 65);
  assert.equal(grouped.home.length, 28);
  assert.equal(grouped.away.length, 14);
  assert.equal(grouped.match.length, 23);
  assert.equal(grouped.indeterminate.length, 0);

  // Préservation des valeurs et de l'ordre relatif
  assert.deepEqual(
    grouped.home.map(item => item.rawLabel),
    Array.from(NATIVE_H2H_HOME_LABELS)
  );
  assert.deepEqual(
    grouped.away.map(item => item.rawLabel),
    Array.from(NATIVE_H2H_AWAY_LABELS)
  );
  assert.deepEqual(
    grouped.match.map(item => item.rawLabel),
    Array.from(NATIVE_H2H_MATCH_LABELS)
  );

  // Vérification du nettoyage visuel (Team) / Opponent sans altérer raw
  const teamSuffixItem = grouped.home.find(i => i.rawLabel === 'Over 4.5 Corners (Team)');
  assert.equal(teamSuffixItem.displayLabel, 'Over 4.5 Corners');
  assert.equal(teamSuffixItem.raw, 'Over 4.5 Corners (Team): 3');
  assert.equal(teamSuffixItem.value, '3');

  const oppPrefixItem = grouped.away.find(i => i.rawLabel === 'Opponent Under 3.5 SOT');
  assert.equal(oppPrefixItem.displayLabel, 'Under 3.5 SOT');
  assert.equal(oppPrefixItem.raw, 'Opponent Under 3.5 SOT: 4/5');
  assert.equal(oppPrefixItem.value, '4/5');

  // Draws doit toujours aller dans MATCH, jamais dans HOME
  const drawsItem = grouped.match.find(i => i.rawLabel === 'Draws');
  assert.ok(drawsItem, 'Draws doit être classé dans MATCH');
  assert.equal(drawsItem.value, '5/6');
}

// 1.2 Compatibilité Sofascore déterministe (préfixes d'équipe + totaux match)
{
  const sofaStats = {
    metadata: {
      source: 'football_master.db + Sofascore',
      fixture: 'RCD Espanyol vs Real Sociedad'
    }
  };
  const sofaMatch = { Matchup: 'RCD Espanyol vs Real Sociedad', League: 'LaLiga' };
  const sofaInput = [
    '(Real Sociedad) No losses: 6',
    '(Espanyol) No Clean Sheet: 6',
    'Over 2.5 goals: 4/5',
    'BTTS Yes: 4/5',
    '(Real Sociedad) First to score: 5/6',
    'Under 4.5 cards: 4/5',
    'Under 10.5 corners: 5/6'
  ];

  const grouped = groupH2hStreaks(sofaInput, sofaStats, sofaMatch);
  assert.equal(grouped.totalSeriesCount, 7);
  assert.equal(grouped.home.length, 1);
  assert.equal(grouped.home[0].displayLabel, 'No Clean Sheet');
  assert.equal(grouped.home[0].value, '6');
  assert.equal(grouped.home[0].matchedTeamPrefix, 'Espanyol');

  assert.equal(grouped.away.length, 2);
  assert.deepEqual(grouped.away.map(x => [x.displayLabel, x.value]), [
    ['No losses', '6'],
    ['First to score', '5/6']
  ]);

  assert.equal(grouped.match.length, 4);
  assert.deepEqual(grouped.match.map(x => x.displayLabel), [
    'Over 2.5 goals',
    'BTTS Yes',
    'Under 4.5 cards',
    'Under 10.5 corners'
  ]);
  assert.equal(grouped.indeterminate.length, 0);
}

// 1.3 Tests fail-closed stricts : provenance inconnue, identité ambiguë, contradictions, séries inconnues
{
  const validFixture = {
    metadata: {
      source: 'football_master.db (100% Native)',
      fixture: 'Athletic Club vs Real Madrid'
    }
  };
  const validMatch = { Matchup: 'Athletic Club vs Real Madrid', League: 'LaLiga' };

  // 1.3.a Provenance absente ou inconnue => 100% INDETERMINATE
  for (const badSource of [undefined, null, '', 'manual', 'football_master.db']) {
    const res = groupH2hStreaks(
      ['Losses: 3', 'Opponent Over 3.5 SOT: 6/6', 'Over 2.5 Goals: 5/6', '(Athletic Club) Wins: 3'],
      { metadata: { source: badSource, fixture: 'Athletic Club vs Real Madrid' } },
      validMatch
    );
    assert.equal(res.home.length, 0);
    assert.equal(res.away.length, 0);
    assert.equal(res.match.length, 0);
    assert.equal(res.indeterminate.length, 4, `Source non prouvée "${badSource}" doit tout classer en INDETERMINATE`);
  }

  // 1.3.b Export Sofascore contenant une série orientée équipe SANS préfixe (<Équipe>) => INDETERMINATE
  {
    const res = groupH2hStreaks(
      ['Losses: 3', 'No Clean Sheet: 6', 'Under 3.5 SOT (Team): 5/6', 'Opponent Over 3.5 SOT: 6/6', 'Over 2.5 goals: 5/6'],
      { metadata: { source: 'football_master.db + Sofascore', fixture: 'Athletic Club vs Real Madrid' } },
      validMatch
    );
    assert.equal(res.home.length, 0);
    assert.equal(res.away.length, 0);
    assert.equal(res.match.length, 1);
    assert.equal(res.indeterminate.length, 4);
  }

  // 1.3.c Identité ordonnée invalide / inversée / absente / homonyme => INDETERMINATE
  for (const badCtx of [
    { stats: { metadata: { source: 'football_master.db (100% Native)' } }, match: validMatch },
    { stats: { metadata: { source: 'football_master.db (100% Native)', fixture: 'Real Madrid vs Athletic Club' } }, match: validMatch },
    { stats: { metadata: { source: 'football_master.db (100% Native)', fixture: 'Athletic Club vs Athletic Club' } }, match: { Matchup: 'Athletic Club vs Athletic Club' } },
    { stats: validFixture, match: { Matchup: 'Athletic Club' } }
  ]) {
    const res = groupH2hStreaks(
      ['Losses: 3', 'Opponent Over 3.5 SOT: 6/6', 'Over 2.5 Goals: 5/6'],
      badCtx.stats,
      badCtx.match
    );
    assert.equal(res.home.length, 0);
    assert.equal(res.away.length, 0);
    assert.equal(res.match.length, 0);
    assert.equal(res.indeterminate.length, 3);
  }

  // 1.3.d Contradictions entre marqueurs, préfixes ambigus/inconnus, libellés inconnus, chaînes malformées
  const badItems = [
    '(Athletic Club) Opponent Over 3.5 SOT: 6/6',
    '(Real Madrid) Under 3.5 SOT (Team): 5/6',
    'Opponent Under 3.5 SOT (Team): 5/6',
    '(Athletic Club) BTTS Yes: 5/6',
    '(Athletic Club) Draws: 3',
    '(Team) Losses: 3',
    '(Opponent) Wins: 3',
    '(Athletic Club) (Real Madrid) Wins: 3',
    '(Unknown FC) Wins: 4',
    'Over 99.5 Corners: 5/6',
    'Malformed without colon',
    'Losses:',
    ''
  ];
  const resBad = groupH2hStreaks(badItems, validFixture, validMatch);
  assert.equal(resBad.home.length, 0);
  assert.equal(resBad.away.length, 0);
  assert.equal(resBad.match.length, 0);
  assert.equal(resBad.indeterminate.length, badItems.length);
}

// 1.4 Rendu SSR déterministe de TabSeries.jsx
{
  const baseGoalDist = {
    season: {
      home_scored: [1, 2, 1, 2, 1, 3],
      home_conceded: [0, 1, 1, 1, 0, 2],
      away_scored: [2, 1, 2, 1, 3, 2],
      away_conceded: [1, 0, 1, 1, 1, 1]
    }
  };
  const baseMatch = {
    Matchup: 'Athletic Club vs Real Madrid',
    League: 'LaLiga',
    Match_Date: '2026-12-06'
  };
  const baseStats = {
    metadata: {
      competition: 'La Liga',
      fixture: 'Athletic Club vs Real Madrid',
      date: '2026-12-06',
      generated_at: '2026-12-04T08:01:28.284359',
      source: 'football_master.db (100% Native)',
      version: '10.0'
    },
    streaks: {
      team_streaks: {
        home: ['No Clean Sheet: 4', 'Over 4.5 Corners (Team): 7/10'],
        away: ['Scoring: 15', 'Over 3.5 SOT (Team): 10/10']
      },
      h2h_streaks: [
        'Losses: 3',
        'Opponent Over 3.5 SOT: 6/6',
        'Under 22.5 Shots: 5/6',
        'Unexpected Unknown Signal: 5/6'
      ]
    },
    goal_distribution: baseGoalDist,
    descriptive_trends: {
      schema_version: '1.0',
      classification: 'DESCRIPTIVE_ONLY',
      fixture: { home: 'Athletic Club', away: 'Real Madrid' },
      contexts: {
        overall: [],
        venue: [],
        h2h: [
          {
            subject_team: null,
            opponent_team: null,
            fixture_side: null,
            history_scope: 'H2H',
            stat_scope: 'MATCH',
            family: 'CORNERS',
            line: 9.5,
            direction: 'OVER',
            label: 'Over 9.5 Corners: 5/6',
            history_count: 6,
            usable_recent_count: 6,
            window: 6,
            successes: 5,
            status: 'AVAILABLE'
          },
          {
            subject_team: null,
            opponent_team: null,
            fixture_side: null,
            history_scope: 'H2H',
            stat_scope: 'MATCH',
            family: 'SHOTS',
            line: 22.5,
            direction: null,
            label: null,
            history_count: 0,
            usable_recent_count: 0,
            window: null,
            successes: null,
            status: 'INSUFFICIENT_HISTORY'
          },
          {
            subject_team: 'Athletic Club',
            opponent_team: 'Real Madrid',
            fixture_side: null,
            history_scope: 'H2H',
            stat_scope: 'TEAM',
            family: 'SOT',
            line: 4.5,
            direction: 'OVER',
            label: 'Over 4.5 SOT (Team): 5/6',
            history_count: 6,
            usable_recent_count: 6,
            window: 6,
            successes: 5,
            status: 'AVAILABLE'
          }
        ]
      }
    }
  };

  const html = renderTabSeries({ stats: baseStats, match: baseMatch, loading: false });
  assert.ok(html.includes('data-testid="h2h-series-count"'));
  assert.ok(html.includes('4 séries H2H'), 'Le compteur doit afficher le nombre exact de séries H2H');
  assert.ok(!html.includes('confrontation directe') && !html.includes('confrontations directes'));
  assert.ok(html.includes('data-testid="h2h-group-home"'));
  assert.ok(html.includes('data-testid="h2h-group-away"'));
  assert.ok(html.includes('data-testid="h2h-group-match"'));
  assert.ok(html.includes('data-testid="h2h-group-indeterminate"'));
  assert.ok(html.includes('Périmètre indéterminé'));
  assert.ok(html.includes('Unexpected Unknown Signal'));
  assert.ok(html.includes('Total du match'));
  assert.ok(html.includes('alt="Athletic Club"') && html.includes('alt="Real Madrid"'), 'Les logos Domicile/Extérieur doivent être rendus dans H2H');
  assert.ok(html.includes('Team Trends') && html.includes('Goal Distribution Comparison') && html.includes('Tendances Statistiques Descriptives'));

  // Absence du bloc INDETERMINATE lorsque toutes les séries sont classées
  const cleanStats = {
    ...baseStats,
    streaks: {
      ...baseStats.streaks,
      h2h_streaks: ['Losses: 3', 'Opponent Over 3.5 SOT: 6/6', 'Under 22.5 Shots: 5/6']
    }
  };
  const cleanHtml = renderTabSeries({ stats: cleanStats, match: baseMatch, loading: false });
  assert.ok(cleanHtml.includes('3 séries H2H'));
  assert.ok(!cleanHtml.includes('data-testid="h2h-group-indeterminate"'), 'Le groupe INDETERMINATE doit rester masqué si vide');

  // État vide H2H
  const emptyStats = {
    ...baseStats,
    streaks: { ...baseStats.streaks, h2h_streaks: [] }
  };
  const emptyHtml = renderTabSeries({ stats: emptyStats, match: baseMatch, loading: false });
  assert.ok(emptyHtml.includes('0 série H2H'));
  assert.ok(emptyHtml.includes('Aucune série H2H qualifiée disponible'));
  assert.ok(!emptyHtml.includes('Aucune confrontation directe récente enregistrée'));

  // Correctif descriptive_trends : stat_scope === 'MATCH' et fixture_side === null non assimilé à MATCH quand stat_scope !== 'MATCH'
  assert.ok(!html.includes('null vs null'), 'null vs null ne doit jamais être rendu');
  // L'entrée AVAILABLE MATCH doit être affichée (note: default tab est 'overall', donc on vérifie les helpers ou le DOM overall/h2h)
  // Vérifier aussi sur le contexte overall si un enregistrement MATCH y figurait ou vérifier le code source / rendu direct :
  const matchTrendOnlyStats = {
    ...baseStats,
    descriptive_trends: {
      ...baseStats.descriptive_trends,
      contexts: {
        overall: baseStats.descriptive_trends.contexts.h2h,
        venue: [],
        h2h: []
      }
    }
  };
  const trendHtml = renderTabSeries({ stats: matchTrendOnlyStats, match: baseMatch, loading: false });
  assert.ok(!trendHtml.includes('null vs null'));
  // L'entrée stat_scope === 'MATCH' affiche MATCH et Athletic Club vs Real Madrid
  assert.ok(trendHtml.includes('>MATCH<') && trendHtml.includes('Athletic Club vs Real Madrid'));
  // L'entrée stat_scope === 'TEAM' avec fixture_side === null affiche N/D (ni MATCH ni EXT)
  assert.ok(trendHtml.includes('>N/D<'), 'Un fixture_side absent avec stat_scope=TEAM ne doit pas être assimilé à MATCH ni à EXT');
  assert.ok(!trendHtml.includes('>EXT<'), 'Aucune carte sans fixture_side=AWAY ne doit afficher EXT');
}

console.log('  ✓ Bloc 1 validé avec succès.\n');

// =============================================================================
// BLOC 2 : TESTS DYNAMIQUES SUR LES DATASETS PRÉSENTS SUR DISQUE
// =============================================================================
console.log('[BLOC 2] Validation dynamique sur les datasets series publiés');

function walkSeriesFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkSeriesFiles(full));
    } else if (entry.isFile() && entry.name.startsWith('serie_stats_') && entry.name.endsWith('.json')) {
      results.push(full);
    }
  }
  return results.sort();
}

// 2.1 Parcours dynamique des séries natives publiées sous public/data/titanium_v2/series/
{
  const nativeRoot = path.join(ROOT_DIR, 'public/data/titanium_v2/series');
  const nativeFiles = walkSeriesFiles(nativeRoot);
  assert.ok(nativeFiles.length > 0, 'Au moins un fichier serie_stats natif doit exister');

  const observedLabels = new Set();
  let totalSeriesEvaluated = 0;
  let filesWithH2h = 0;

  for (const filePath of nativeFiles) {
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const h2h = payload?.streaks?.h2h_streaks;
    assert.ok(Array.isArray(h2h), `h2h_streaks doit être un tableau dans ${path.basename(filePath)}`);
    if (h2h.length > 0) filesWithH2h++;

    const grouped = groupH2hStreaks(h2h, payload, {
      Matchup: payload?.metadata?.fixture || '',
      League: payload?.metadata?.competition || ''
    });

    assert.equal(
      grouped.indeterminate.length,
      0,
      `Aucune série INDETERMINATE attendue dans ${path.basename(filePath)} : ${JSON.stringify(grouped.indeterminate)}`
    );
    assert.equal(
      grouped.home.length + grouped.away.length + grouped.match.length,
      h2h.length,
      `Partition exhaustive attendue pour ${path.basename(filePath)}`
    );

    for (const s of h2h) {
      const parsed = parseH2hStreak(s);
      observedLabels.add(parsed.rawLabel);
      totalSeriesEvaluated++;
    }

    // Préservation de l'ordre relatif et des chaînes brutes dans chaque groupe
    const byRaw = new Map(
      [...grouped.home, ...grouped.away, ...grouped.match].map(item => [item.raw, item])
    );
    assert.equal(byRaw.size, new Set(h2h).size);
  }

  console.log(`  ✓ Datasets natifs scannés dynamiquement : ${nativeFiles.length} fichiers (${filesWithH2h} avec H2H, ${totalSeriesEvaluated} séries, ${observedLabels.size} libellés distincts, 0 INDETERMINATE).`);
}

// 2.2 Parcours dynamique des exports Sofascore historiques sous public/data/SERIE_STATS/
{
  const legacyRoot = path.join(ROOT_DIR, 'public/data/SERIE_STATS');
  const legacyFiles = walkSeriesFiles(legacyRoot);

  if (legacyFiles.length > 0) {
    let totalLegacySeries = 0;
    let totalPrefixed = 0;
    let totalMatchScoped = 0;

    for (const filePath of legacyFiles) {
      const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
      const h2h = payload?.streaks?.h2h_streaks || [];
      const fixture = payload?.metadata?.fixture || '';
      const [homeName, awayName] = fixture.split(' vs ').map(s => s.trim());

      const grouped = groupH2hStreaks(h2h, payload, {
        Matchup: fixture,
        League: payload?.metadata?.competition || ''
      });

      assert.equal(
        grouped.indeterminate.length,
        0,
        `Aucune série INDETERMINATE attendue dans le fichier Sofascore ${path.basename(filePath)} : ${JSON.stringify(grouped.indeterminate)}`
      );
      assert.equal(
        grouped.home.length + grouped.away.length + grouped.match.length,
        h2h.length
      );

      for (const item of [...grouped.home, ...grouped.away]) {
        totalPrefixed++;
        assert.ok(item.matchedTeamPrefix, `Préfixe équipe attendu dans ${path.basename(filePath)}: ${item.raw}`);
        const isHome = matchTeamNames(item.matchedTeamPrefix, homeName);
        const isAway = matchTeamNames(item.matchedTeamPrefix, awayName);
        assert.equal(Number(isHome) + Number(isAway), 1, `Résolution univoque attendue pour ${item.matchedTeamPrefix}`);
      }
      for (const item of grouped.match) {
        totalMatchScoped++;
        assert.ok(SOFASCORE_H2H_MATCH_LABELS_LOWER.has(item.rawLabel.toLowerCase()));
      }
      totalLegacySeries += h2h.length;
    }

    console.log(`  ✓ Exports Sofascore scannés dynamiquement : ${legacyFiles.length} fichiers (${totalLegacySeries} séries : ${totalPrefixed} préfixées résolues, ${totalMatchScoped} MATCH, 0 INDETERMINATE).`);
  } else {
    console.log('  ℹ Aucun fichier legacy SERIE_STATS présent sur disque (contrôle dynamique ignoré).');
  }
}

console.log('');

// =============================================================================
// BLOC 3 : RECETTE DU BATCH DE RÉFÉRENCE (Athletic Club vs Real Madrid)
// =============================================================================
console.log('[BLOC 3] Recette du cas réel de référence : Athletic Club vs Real Madrid (2026-12-06)');
{
  const refPath = path.join(
    ROOT_DIR,
    'public/data/titanium_v2/series/LALIGA/serie_stats_AthleticClub_RealMadrid_2026-12-06.json'
  );
  assert.ok(fs.existsSync(refPath), `Le fichier de référence doit exister : ${refPath}`);

  const refPayload = JSON.parse(fs.readFileSync(refPath, 'utf8'));
  const refMatch = {
    Matchup: 'Athletic Club vs Real Madrid',
    League: 'LaLiga',
    Match_Date: '2026-12-06'
  };

  const grouped = groupH2hStreaks(refPayload.streaks.h2h_streaks, refPayload, refMatch);
  assert.equal(grouped.totalSeriesCount, 13);
  assert.equal(grouped.home.length, 8, 'Athletic Club doit recevoir exactement 8 séries');
  assert.equal(grouped.away.length, 2, 'Real Madrid doit recevoir exactement 2 séries');
  assert.equal(grouped.match.length, 3, 'Total du match doit recevoir exactement 3 séries');
  assert.equal(grouped.indeterminate.length, 0, 'Aucune série indéterminée attendue');

  assert.deepEqual(
    grouped.home.map(i => `${i.displayLabel}: ${i.value}`),
    [
      'Losses: 3',
      'No wins: 3',
      'No Clean Sheet: 6',
      'Under 3.5 SOT: 5/6',
      'Under 10.5 Shots: 6/6',
      'Over 11.5 Fouls: 6/6',
      'Under 18.5 Throws: 4/5',
      'Over 2.5 Keeper Saves: 5/6'
    ]
  );
  assert.deepEqual(
    grouped.away.map(i => `${i.displayLabel}: ${i.value}`),
    [
      'Under 11.5 Fouls: 6/6',
      'Over 3.5 SOT: 6/6'
    ]
  );
  assert.deepEqual(
    grouped.match.map(i => `${i.displayLabel}: ${i.value}`),
    [
      'Under 22.5 Shots: 5/6',
      'Under 38.5 Throws: 6/6',
      'Under 4.5 Yellow Cards: 5/6'
    ]
  );

  // Vérification du rendu SSR complet sur le JSON réel de référence
  const refHtml = renderTabSeries({ stats: refPayload, match: refMatch, loading: false });
  assert.ok(refHtml.includes('13 séries H2H'));
  assert.ok(refHtml.includes('DOM • 8'));
  assert.ok(refHtml.includes('EXT • 2'));
  assert.ok(refHtml.includes('MATCH • 3'));
  assert.ok(!refHtml.includes('data-testid="h2h-group-indeterminate"'));
  assert.ok(!refHtml.includes('confrontation directe') && !refHtml.includes('confrontations directes'));
  assert.ok(!refHtml.includes('null vs null'));

  console.log('  ✓ Recette référence validée : 8 HOME (Athletic Club), 2 AWAY (Real Madrid), 3 MATCH, 0 INDETERMINATE, 13 séries H2H.\n');
}

console.log('=== TOUS LES TESTS WEB-010 ONT RÉUSSI ===');

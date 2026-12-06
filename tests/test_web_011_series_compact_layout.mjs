import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import viteConfig from '../vite.config.js';

import {
  INITIAL_TEAM_TRENDS_VISIBLE_COUNT,
  TEAM_TREND_FAMILIES,
  TEAM_TREND_FAMILY_ORDER,
  TEAM_TREND_FAMILY_META,
  TEAM_TREND_SCOPES,
  TEAM_TREND_SCOPE_BADGES,
  TEAM_TREND_LABEL_CATALOG,
  parseTeamStreak,
  classifyTeamStreak,
  sliceAndGroupTeamStreaks,
  classifyH2hMarketFamily,
  groupH2hItemsByFamily
} from '../src/utils/seriesTeamTrendsGrouping.js';
import { groupH2hStreaks } from '../src/utils/seriesH2hAttribution.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

const require = createRequire(import.meta.url);
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const manifestPlugin = viteConfig.plugins.flat().find(p => p?.name === 'titanium-manifest');
assert(manifestPlugin && typeof manifestPlugin.resolveId === 'function' && typeof manifestPlugin.load === 'function', 'titanium-manifest plugin requis');

const virtualManifestPlugin = {
  name: 'resolve-virtual-titanium-manifest',
  setup(b) {
    b.onResolve({ filter: /^virtual:titanium-manifest$/ }, () => ({
      path: 'virtual:titanium-manifest',
      namespace: 'titanium-virtual'
    }));
    b.onLoad({ filter: /.*/, namespace: 'titanium-virtual' }, () => {
      const resolvedId = manifestPlugin.resolveId('virtual:titanium-manifest');
      const contents = manifestPlugin.load(resolvedId);
      assert(typeof contents === 'string' && contents.includes('export default'), 'Manifeste virtuel invalide');
      return { contents, loader: 'js' };
    });
  }
};

const compiledTabSeries = (await build({
  entryPoints: [path.join(ROOT_DIR, 'src/components/dashboard/TabSeries.jsx')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['react'],
  plugins: [virtualManifestPlugin],
  write: false
})).outputFiles[0].text;

const tabSeriesModule = { exports: {} };
new Function('module', 'exports', 'require', compiledTabSeries)(
  tabSeriesModule,
  tabSeriesModule.exports,
  require
);
const TabSeries = tabSeriesModule.exports.default;
const renderTabSeries = (props) => renderToStaticMarkup(React.createElement(TabSeries, props));

function createStatefulTabSeriesDriver(initialProps) {
  const states = [];
  let cursor = 0;

  const statefulUseState = (init) => {
    const idx = cursor++;
    if (!(idx in states)) {
      states[idx] = typeof init === 'function' ? init() : init;
    }
    const setState = (updater) => {
      states[idx] = typeof updater === 'function' ? updater(states[idx]) : updater;
    };
    return [states[idx], setState];
  };

  const reactShim = {
    ...React,
    useState: statefulUseState,
    default: {
      ...React,
      useState: statefulUseState
    }
  };

  const statefulRequire = (id) => (id === 'react' ? reactShim : require(id));
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', compiledTabSeries)(mod, mod.exports, statefulRequire);
  const Component = mod.exports.default;

  const renderTree = (props = initialProps) => {
    cursor = 0;
    return Component(props);
  };

  const findAll = (node, predicate, out = []) => {
    if (!node || typeof node !== 'object') return out;
    if (Array.isArray(node)) {
      for (const child of node) findAll(child, predicate, out);
      return out;
    }
    if (predicate(node)) out.push(node);
    if (node.props && node.props.children !== undefined) {
      findAll(node.props.children, predicate, out);
    }
    return out;
  };

  const extractText = (node) => {
    if (node === null || node === undefined || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(extractText).join('');
    if (typeof node === 'object' && node.props) return extractText(node.props.children);
    return '';
  };

  return { renderTree, findAll, extractText };
}

console.log('=== DÉBUT DE LA SUITE DE TESTS WEB-011 (COMPACTIFICATION & REGROUPEMENT ONGLET SÉRIES) ===\n');

// =============================================================================
// BLOC 1 : CATALOGUE FERMÉ, FAIL-CLOSED, SLICING NATIF, H2H, SSR & COMPORTEMENT
// =============================================================================
console.log('[BLOC 1] Catalogue 69 libellés, fail-closed, slice-first, H2H léger, SSR et comportement');

// 1.1 Exhaustivité et disjonction des 69 libellés actuels + 6 familles + 3 scopes
{
  assert.equal(INITIAL_TEAM_TRENDS_VISIBLE_COUNT, 10, 'Le seuil initial doit être 10');
  const keys = Object.keys(TEAM_TREND_LABEL_CATALOG);
  assert.equal(keys.length, 69, 'Le catalogue actuel fermé doit couvrir exactement 69 libellés natifs');

  const countByFamily = new Map(TEAM_TREND_FAMILY_ORDER.map(k => [k, 0]));
  const countByScope = new Map(Object.values(TEAM_TREND_SCOPES).map(k => [k, 0]));
  for (const label of keys) {
    const entry = TEAM_TREND_LABEL_CATALOG[label];
    countByFamily.set(entry.family, countByFamily.get(entry.family) + 1);
    countByScope.set(entry.scope, countByScope.get(entry.scope) + 1);
    assert.ok(entry.displayLabel && !entry.displayLabel.endsWith('(Team)') && !entry.displayLabel.startsWith('Opponent '));
  }

  assert.equal(countByFamily.get(TEAM_TREND_FAMILIES.RESULTS_GOALS), 21);
  assert.equal(countByFamily.get(TEAM_TREND_FAMILIES.SHOTS), 10);
  assert.equal(countByFamily.get(TEAM_TREND_FAMILIES.CORNERS), 8);
  assert.equal(countByFamily.get(TEAM_TREND_FAMILIES.DISCIPLINE), 12);
  assert.equal(countByFamily.get(TEAM_TREND_FAMILIES.THROWS_OFFSIDES), 12);
  assert.equal(countByFamily.get(TEAM_TREND_FAMILIES.GOALKEEPERS), 6);
  assert.equal(countByFamily.get(TEAM_TREND_FAMILIES.OTHER), 0);

  assert.equal(countByScope.get(TEAM_TREND_SCOPES.TEAM), 32);
  assert.equal(countByScope.get(TEAM_TREND_SCOPES.OPPONENT), 14);
  assert.equal(countByScope.get(TEAM_TREND_SCOPES.MATCH), 23);
  assert.equal(countByScope.get(TEAM_TREND_SCOPES.UNKNOWN), 0);
}

// 1.2 Comportement fail-closed distinct pour futurs libellés inconnus / malformés
{
  const unknownSamples = [
    'Future Exotic Market: 7/10',
    'wins: 3', // sensibilité stricte à la casse sur Team Trends
    'MissingColon',
    'Wins:',
    ''
  ];
  for (const sample of unknownSamples) {
    const item = classifyTeamStreak(sample, 0);
    assert.equal(item.isKnown, false);
    assert.equal(item.family, TEAM_TREND_FAMILIES.OTHER);
    assert.equal(item.familyLabel, 'Autres');
    assert.equal(item.scope, TEAM_TREND_SCOPES.UNKNOWN);
    assert.equal(item.scopeBadge, TEAM_TREND_SCOPE_BADGES[TEAM_TREND_SCOPES.UNKNOWN]);
    assert.equal(item.raw, sample);
  }
  assert.equal(parseTeamStreak(null).isMalformed, true);
}

// 1.3 Invariant slice-first-then-group (Ajustement 2C : zéro priorité implicite entre familles) + immutabilité
{
  const synthetic15 = [
    'Wins: 4',                           // 0 RESULTS_GOALS
    'Scoring: 8',                        // 1 RESULTS_GOALS
    'Over 4.5 Corners (Team): 7/10',     // 2 CORNERS
    'Opponent Under 3.5 SOT: 6/10',      // 3 SHOTS
    'Under 22.5 Fouls: 7/10',            // 4 DISCIPLINE
    'Clean Sheet: 3',                    // 5 RESULTS_GOALS
    'Over 10.5 Shots (Team): 8/10',      // 6 SHOTS
    'Under 1.5 Yellow Cards (Team): 7/10', // 7 DISCIPLINE
    'Over 18.5 Throws (Team): 6/10',     // 8 THROWS_OFFSIDES
    'Under 2.5 Goals: 7/10',             // 9 RESULTS_GOALS
    'Over 9.5 Corners: 9/10',            // 10 CORNERS (hors top 10 initial !)
    'Over 2.5 Keeper Saves (Team): 8/10', // 11 GOALKEEPERS (hors top 10 initial !)
    'Opponent Over 11.5 Fouls: 7/10',    // 12 DISCIPLINE
    'Over 38.5 Throws: 7/10',            // 13 THROWS_OFFSIDES
    'Future Exotic Market: 5/10'         // 14 OTHER
  ];
  const snapshot = JSON.stringify(synthetic15);

  const collapsed = sliceAndGroupTeamStreaks(synthetic15, { expanded: false });
  assert.equal(JSON.stringify(synthetic15), snapshot, 'Le tableau source ne doit jamais être muté');
  assert.equal(collapsed.totalCount, 15);
  assert.equal(collapsed.visibleCount, 10);
  assert.equal(collapsed.hiddenCount, 5);
  assert.deepEqual(
    collapsed.items.map(i => i.raw),
    synthetic15.slice(0, 10),
    'En mode réduit, les 10 séries visibles doivent être strictement les 10 premières natives'
  );
  assert.deepEqual(
    collapsed.families.map(f => f.key),
    [
      TEAM_TREND_FAMILIES.RESULTS_GOALS,
      TEAM_TREND_FAMILIES.SHOTS,
      TEAM_TREND_FAMILIES.CORNERS,
      TEAM_TREND_FAMILIES.DISCIPLINE,
      TEAM_TREND_FAMILIES.THROWS_OFFSIDES
    ],
    'Les familles vides (GOALKEEPERS, OTHER dans les 10 premières) doivent être masquées'
  );
  assert.ok(!collapsed.items.some(i => i.raw === 'Over 2.5 Keeper Saves (Team): 8/10'));

  const expanded = sliceAndGroupTeamStreaks(synthetic15, { expanded: true });
  assert.equal(expanded.visibleCount, 15);
  assert.equal(expanded.hiddenCount, 0);
  assert.equal(expanded.families.length, 7, 'En mode déployé, les 6 familles + Autres sont visibles car toutes non vides');
  const otherItem = expanded.families.find(f => f.key === TEAM_TREND_FAMILIES.OTHER).items[0];
  assert.equal(otherItem.scopeBadge, 'N/D');
  assert.equal(otherItem.displayLabel, 'Future Exotic Market');
  assert.equal(otherItem.value, '5/10');
}

// 1.4 Regroupement léger H2H : aucune altération de l'attribution WEB-010
{
  const h2hStats = {
    metadata: { source: 'football_master.db (100% Native)', fixture: 'Athletic Club vs Real Madrid' }
  };
  const h2hMatch = { Matchup: 'Athletic Club vs Real Madrid', League: 'LaLiga' };
  const h2hGrouped = groupH2hStreaks(
    [
      'Losses: 3',
      'Under 3.5 SOT (Team): 5/6',
      'Under 10.5 Shots (Team): 6/6',
      'Over 11.5 Fouls (Team): 6/6',
      'Unknown H2H Label: 4/5'
    ],
    h2hStats,
    h2hMatch
  );
  const homeFamilies = groupH2hItemsByFamily(h2hGrouped.home);
  assert.equal(homeFamilies.length, 3);
  assert.deepEqual(homeFamilies.map(f => f.key), [
    TEAM_TREND_FAMILIES.RESULTS_GOALS,
    TEAM_TREND_FAMILIES.SHOTS,
    TEAM_TREND_FAMILIES.DISCIPLINE
  ]);
  assert.equal(classifyH2hMarketFamily(h2hGrouped.indeterminate[0]), TEAM_TREND_FAMILIES.OTHER);
}

// 1.5 Rendu SSR + validation comportementale React (expansion/réduction indépendante)
{
  const refPath = path.join(
    ROOT_DIR,
    'public/data/titanium_v2/series/LALIGA/serie_stats_AthleticClub_RealMadrid_2026-12-06.json'
  );
  const refStats = JSON.parse(fs.readFileSync(refPath, 'utf8'));
  const refMatch = { Matchup: 'Athletic Club vs Real Madrid', League: 'LaLiga', Match_Date: '2026-12-06' };

  const html = renderTabSeries({ stats: refStats, match: refMatch, loading: false });
  assert.ok(html.includes('data-testid="team-trends-section"'));
  assert.ok(html.includes('Afficher les 3 autres séries (+3)'), 'Home (13) doit masquer 3 séries avec seuil initial 10');
  assert.ok(html.includes('Afficher les 14 autres séries (+14)'), 'Away (24) doit masquer 14 séries avec seuil initial 10');
  assert.ok(html.includes('>TM<') && html.includes('>MATCH<'), 'TM et MATCH présents dans les 10 premières séries');
  assert.ok(!html.includes('>OPP<'), 'Aucun OPP dans les 10 premières séries natives de Athletic/Real Madrid (index >= 10)');
  assert.ok(html.includes('adversaires historiques'));
  assert.ok(!html.includes('data-family="OTHER"'), 'Aucune famille Autres vide ne doit être rendue sur le cas nominal');
  assert.ok(html.includes('13 séries H2H') && html.includes('DOM • 8') && html.includes('EXT • 2') && html.includes('MATCH • 3'));

  // Vérifier l'abandon du rendu flex-wrap / inline-flex au profit de lignes rectangulaires structurées dans Sections 1 & 2
  const sec1And2Html = html.slice(
    html.indexOf('data-testid="team-trends-section"'),
    html.indexOf('Goal Distribution Comparison')
  );
  assert.ok(sec1And2Html.includes('xl:grid-cols-2') && sec1And2Html.includes('justify-between') && sec1And2Html.includes('min-h-[24px]'), 'Grille rectangulaire attendue dans Team Trends');
  assert.ok(sec1And2Html.includes('lg:grid-cols-4') && sec1And2Html.includes('min-h-[26px]'), 'Grille rectangulaire compacte attendue dans H2H');
  assert.ok(!sec1And2Html.includes('inline-flex') && !sec1And2Html.includes('flex-wrap'), 'Aucune mini-carte flottante flex-wrap/inline-flex ne doit être rendue dans Sections 1 & 2');

  // Injection d'un libellé inconnu + d'une série adversaire pour vérifier "Autres", "N/D" et "OPP"
  const unknownInjectedStats = {
    ...refStats,
    streaks: {
      ...refStats.streaks,
      team_streaks: {
        home: ['Future Unknown Market: 9/10', 'Opponent Over 3.5 SOT: 6/6', ...refStats.streaks.team_streaks.home.slice(0, 4)],
        away: refStats.streaks.team_streaks.away.slice(0, 5)
      }
    }
  };
  const unknownHtml = renderTabSeries({ stats: unknownInjectedStats, match: refMatch, loading: false });
  assert.ok(unknownHtml.includes('data-family="OTHER"') && unknownHtml.includes('Autres'));
  assert.ok(unknownHtml.includes('>N/D<') && unknownHtml.includes('Future Unknown Market'));
  assert.ok(unknownHtml.includes('>OPP<'), 'Le badge OPP doit apparaître pour une série Opponent');

  // Validation comportementale d'expansion / réduction indépendante (Athletic Club 13 / Real Madrid 24)
  const driver = createStatefulTabSeriesDriver({ stats: refStats, match: refMatch, loading: false });
  const getSideState = (tree, side) => {
    const panel = driver.findAll(tree, n => n.props?.['data-testid'] === `team-trends-${side}`)[0];
    const cells = driver.findAll(panel, n => n.props?.['data-testid'] === 'team-trend-cell');
    const toggle = driver.findAll(panel, n => n.props?.['data-testid'] === `team-trends-toggle-${side}`)[0] || null;
    return { panel, cells, toggle };
  };

  let tree = driver.renderTree();
  let home = getSideState(tree, 'home');
  let away = getSideState(tree, 'away');
  assert.equal(home.cells.length, 10);
  assert.equal(away.cells.length, 10);
  assert.equal(home.toggle.props['aria-expanded'], false);
  assert.equal(away.toggle.props['aria-expanded'], false);

  // Déployer Home uniquement -> Away doit rester à 10
  home.toggle.props.onClick();
  tree = driver.renderTree();
  home = getSideState(tree, 'home');
  away = getSideState(tree, 'away');
  assert.equal(home.cells.length, 13);
  assert.equal(home.toggle.props['aria-expanded'], true);
  assert.ok(driver.extractText(home.toggle).includes('Réduire aux 10 premières séries'));
  assert.equal(away.cells.length, 10);
  assert.equal(away.toggle.props['aria-expanded'], false);

  // Déployer Away -> Home reste 13, Away passe à 24
  away.toggle.props.onClick();
  tree = driver.renderTree();
  home = getSideState(tree, 'home');
  away = getSideState(tree, 'away');
  assert.equal(home.cells.length, 13);
  assert.equal(away.cells.length, 24);
  assert.equal(away.toggle.props['aria-expanded'], true);

  // Replier Home uniquement -> Home 10, Away reste 24
  home.toggle.props.onClick();
  tree = driver.renderTree();
  home = getSideState(tree, 'home');
  away = getSideState(tree, 'away');
  assert.equal(home.cells.length, 10);
  assert.equal(home.toggle.props['aria-expanded'], false);
  assert.equal(away.cells.length, 24);
  assert.equal(away.toggle.props['aria-expanded'], true);

  // Replier Away -> retour 10 / 10
  away.toggle.props.onClick();
  tree = driver.renderTree();
  home = getSideState(tree, 'home');
  away = getSideState(tree, 'away');
  assert.equal(home.cells.length, 10);
  assert.equal(away.cells.length, 10);

  // Cas asymétrique <= 10 (Hartberg 8 / Grazer AK 18) -> aucun toggle Home, toggle Away (+8) actif
  const hartbergPath = path.join(
    ROOT_DIR,
    'public/data/titanium_v2/series/AUSTRIANBUNDESLIGA/serie_stats_Hartberg_GrazerAK_2026-12-05.json'
  );
  const hartbergStats = JSON.parse(fs.readFileSync(hartbergPath, 'utf8'));
  const hartbergDriver = createStatefulTabSeriesDriver({
    stats: hartbergStats,
    match: { Matchup: 'Hartberg vs Grazer AK', League: 'Austrian Bundesliga', Match_Date: '2026-12-05' },
    loading: false
  });
  let hTree = hartbergDriver.renderTree();
  let hHome = getSideState(hTree, 'home');
  let hAway = getSideState(hTree, 'away');
  assert.equal(hHome.cells.length, 8);
  assert.equal(hHome.toggle, null, 'Home avec 8 séries <= 10 ne doit pas afficher de bouton toggle');
  assert.equal(hAway.cells.length, 10);
  assert.ok(hartbergDriver.extractText(hAway.toggle).includes('Afficher les 8 autres séries (+8)'));
  hAway.toggle.props.onClick();
  hTree = hartbergDriver.renderTree();
  assert.equal(getSideState(hTree, 'away').cells.length, 18);
}

console.log('  ✓ Bloc 1 validé avec succès.\n');

// =============================================================================
// BLOC 2 : SCAN DYNAMIQUE SUR TOUS LES DATASETS DISPONIBLES SUR DISQUE
// =============================================================================
console.log('[BLOC 2] Validation dynamique sur les datasets series publiés et legacy');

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

for (const [label, rootDir] of [
  ['natifs titanium_v2', path.join(ROOT_DIR, 'public/data/titanium_v2/series')],
  ['legacy SERIE_STATS', path.join(ROOT_DIR, 'public/data/SERIE_STATS')]
]) {
  const files = walkSeriesFiles(rootDir);
  if (files.length === 0) {
    console.log(`  ℹ Aucun fichier sous ${label} (ignoré).`);
    continue;
  }

  let totalTeamSeries = 0;
  let unknownLabels = 0;

  for (const filePath of files) {
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    for (const side of ['home', 'away']) {
      const list = payload?.streaks?.team_streaks?.[side] || [];
      assert.ok(Array.isArray(list), `${filePath} (${side}) doit être un tableau`);

      const collapsed = sliceAndGroupTeamStreaks(list, { expanded: false });
      const expanded = sliceAndGroupTeamStreaks(list, { expanded: true });

      assert.equal(collapsed.visibleCount, Math.min(list.length, INITIAL_TEAM_TRENDS_VISIBLE_COUNT));
      assert.deepEqual(collapsed.items.map(i => i.raw), list.slice(0, INITIAL_TEAM_TRENDS_VISIBLE_COUNT));

      const flattenedExpanded = expanded.families.flatMap(f => f.items);
      assert.equal(flattenedExpanded.length, list.length, `Bijection exacte requise sur ${filePath} (${side})`);
      assert.deepEqual(
        flattenedExpanded.map(i => i.raw).sort(),
        [...list].sort(),
        `Conservation 1:1 des chaînes brutes requise sur ${filePath} (${side})`
      );

      for (const item of expanded.items) {
        if (item.family === TEAM_TREND_FAMILIES.OTHER || item.scope === TEAM_TREND_SCOPES.UNKNOWN) {
          unknownLabels++;
        }
      }
      totalTeamSeries += list.length;
    }
  }

  assert.equal(unknownLabels, 0, `Couverture exhaustive attendue sur le catalogue actuel (${label})`);
  console.log(`  ✓ ${label} : ${files.length} fichiers scannés, ${totalTeamSeries} séries Team Trends vérifiées 1:1, 0 OTHER / N/D.`);
}

console.log('');

// =============================================================================
// BLOC 3 : RECETTE DES TROIS RENCONTRES DE RÉFÉRENCE
// =============================================================================
console.log('[BLOC 3] Recette des trois rencontres de référence');
for (const ref of [
  {
    name: 'Athletic Club vs Real Madrid',
    relPath: 'public/data/titanium_v2/series/LALIGA/serie_stats_AthleticClub_RealMadrid_2026-12-06.json',
    league: 'LaLiga',
    date: '2026-12-06',
    expectedHome: 13,
    expectedAway: 24,
    expectedH2h: 13
  },
  {
    name: 'Aalesund vs Bodø/Glimt',
    relPath: 'public/data/titanium_v2/series/ELITESERIEN/serie_stats_Aalesund_Bodø_Glimt_2026-12-05.json',
    league: 'Eliteserien',
    date: '2026-12-05',
    expectedHome: 26,
    expectedAway: 18,
    expectedH2h: 4
  },
  {
    name: 'Hartberg vs Grazer AK',
    relPath: 'public/data/titanium_v2/series/AUSTRIANBUNDESLIGA/serie_stats_Hartberg_GrazerAK_2026-12-05.json',
    league: 'Austrian Bundesliga',
    date: '2026-12-05',
    expectedHome: 8,
    expectedAway: 18,
    expectedH2h: 15
  },
  {
    name: 'Getafe CF vs Valencia CF',
    relPath: 'public/data/titanium_v2/series/LALIGA/serie_stats_GetafeCF_ValenciaCF_2026-12-06.json',
    league: 'LaLiga',
    date: '2026-12-06',
    expectedHome: 18,
    expectedAway: 18,
    expectedH2h: 24,
    expectH2hCluster: true
  }
]) {
  const payload = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, ref.relPath), 'utf8'));
  const homeGroup = sliceAndGroupTeamStreaks(payload.streaks.team_streaks.home, { expanded: true });
  const awayGroup = sliceAndGroupTeamStreaks(payload.streaks.team_streaks.away, { expanded: true });
  assert.equal(homeGroup.totalCount, ref.expectedHome);
  assert.equal(awayGroup.totalCount, ref.expectedAway);

  const html = renderTabSeries({
    stats: payload,
    match: { Matchup: ref.name, League: ref.league, Match_Date: ref.date },
    loading: false
  });
  assert.ok(html.includes(`HOME • ${ref.expectedHome}`));
  assert.ok(html.includes(`AWAY • ${ref.expectedAway}`));
  assert.ok(html.includes(`${ref.expectedH2h} série${ref.expectedH2h > 1 ? 's' : ''} H2H`));
  if (ref.expectH2hCluster) {
    assert.ok(html.includes('data-testid="h2h-family-cluster"'), 'Un groupe H2H dense (>= 8 items regroupables) doit activer la catégorisation discrète');
  }
  console.log(`  ✓ ${ref.name} : HOME=${ref.expectedHome}, AWAY=${ref.expectedAway}, H2H=${ref.expectedH2h} validé.`);
}

console.log('\n=== TOUS LES TESTS WEB-011 ONT RÉUSSI ===');

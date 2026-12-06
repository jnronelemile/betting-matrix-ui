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
  TEAM_TREND_SCOPES,
  TEAM_TREND_LABEL_CATALOG,
  SERIES_VALUE_KINDS,
  classifySeriesValueKind,
  classifyTeamStreak,
  partitionCommonTeamStreaks
} from '../src/utils/seriesTeamTrendsGrouping.js';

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

console.log('=== DÉBUT DE LA SUITE DE TESTS WEB-012 (COMMON TRENDS) ===\n');

// =============================================================================
// BLOC 1 : VALIDITÉ ARITHMÉTIQUE, APPARIEMENT STRICT, FAIL-CLOSED & COMPORTEMENT
// =============================================================================
console.log('[BLOC 1] Identité structurelle, bornes arithmétiques des valeurs, fail-closed et comportement React');

// 1.1 Unicité des 69 quadruplets (scope, metric, direction, threshold)
{
  const keys = Object.values(TEAM_TREND_LABEL_CATALOG).map(
    e => `${e.scope}|${e.metric}|${e.direction}|${e.threshold ?? 'NONE'}`
  );
  assert.equal(keys.length, 69);
  assert.equal(new Set(keys).size, 69, 'Chaque libellé du catalogue fermé doit avoir un quadruplet unique');
}

// 1.2 Validation arithmétique stricte des valeurs (Ajustement 3A : aucune regex seule)
{
  for (const okConsec of ['1', '3', '15']) {
    assert.equal(classifySeriesValueKind(okConsec), SERIES_VALUE_KINDS.CONSECUTIVE, `${okConsec} valide`);
  }
  for (const okFreq of ['0/5', '4/5', '10/10', '6/8']) {
    assert.equal(classifySeriesValueKind(okFreq), SERIES_VALUE_KINDS.FREQUENCY, `${okFreq} valide`);
  }
  for (const bad of ['0', '-3', '5/0', '7/5', '-1/5', '3.5/5', '3.5', '5/10/1', '5 / 10', 'NaN', '', null, undefined]) {
    assert.equal(classifySeriesValueKind(bad), SERIES_VALUE_KINDS.UNKNOWN, `${String(bad)} doit être rejeté (UNKNOWN)`);
  }
}

// 1.3 Règles strictes d'appariement, rejet fail-closed & conservation 2*C + specH + specA = H + A
{
  const homeInput = [
    'Over 0.5 Team Goals: 5/7',      // 0 -> commune FREQUENCY (5/7 vs 10/10)
    'Scoring: 15',                   // 1 -> commune CONSECUTIVE (15 vs 4)
    'Clean Sheet: 3',                // 2 -> spécifique Home (absente Away)
    'Over 10.5 Shots (Team): 8/10',  // 3 -> spécifique Home (Away a Over 22.5 Shots = MATCH)
    'Over 4.5 Corners (Team): 7/10', // 4 -> spécifique Home (Away a Opponent Over 4.5 Corners = OPP)
    'Draws: 3',                      // 5 -> non appariée (Away a Draws: 3/5 = nature différente !)
    'Under 2.5 Goals: 7/10',         // 6 -> doublon ambigu intra-équipe (aussi à l'index 7)
    'Under 2.5 Goals: 8/10',         // 7 -> doublon ambigu intra-équipe -> aucune occurrence appariée
    'Over 1.5 Team Goals: 7/5',      // 8 -> invalide (num > den) -> fail-closed spécifique
    'Wins: 0',                       // 9 -> invalide (consécutive = 0) -> fail-closed spécifique
    'Draws: 4/0',                    // 10 -> doublon Draws côté Home déjà, mais valeur invalide aussi (den=0)
    'Future Market: 5/6'             // 11 -> inconnu -> fail-closed spécifique
  ];
  const awayInput = [
    'Over 0.5 Team Goals: 10/10',    // -> commune avec home[0]
    'Scoring: 4',                    // -> commune avec home[1]
    'Over 22.5 Shots: 10/10',        // -> MATCH (non appariée avec TEAM home[3])
    'Opponent Over 4.5 Corners: 9/10', // -> OPP (non appariée avec TEAM home[4])
    'Draws: 3/5',                    // -> nature FREQUENCY vs CONSECUTIVE home[5]
    'Under 2.5 Goals: 9/10',         // -> ne peut pas être appariée à cause du doublon Home
    'Over 1.5 Team Goals: 9/10',     // -> home[8] invalide (7/5), donc non appariée
    'Future Market: 8/10',           // -> inconnu des deux côtés -> JAMAIS appariée
    'Losses: 4'                      // -> spécifique Away
  ];
  const homeSnap = JSON.stringify(homeInput);
  const awaySnap = JSON.stringify(awayInput);

  const part = partitionCommonTeamStreaks(homeInput, awayInput);
  assert.equal(JSON.stringify(homeInput), homeSnap, 'homeInput ne doit jamais être muté');
  assert.equal(JSON.stringify(awayInput), awaySnap, 'awayInput ne doit jamais être muté');

  assert.equal(part.counts.commonPairs, 2);
  assert.deepEqual(
    part.common.map(c => [c.scopeBadge, c.displayLabel, c.seriesKind, c.homeItem.value, c.awayItem.value]),
    [
      ['TM', 'Over 0.5 Team Goals', 'FREQUENCY', '5/7', '10/10'],
      ['TM', 'Scoring', 'CONSECUTIVE', '15', '4']
    ]
  );

  assert.equal(
    2 * part.counts.commonPairs + part.counts.specificHome + part.counts.specificAway,
    homeInput.length + awayInput.length,
    'Conservation stricte des occurrences requise'
  );
  assert.equal(part.counts.specificHome, 10);
  assert.equal(part.counts.specificAway, 7);
  assert.ok(part.specificHome.includes('Over 1.5 Team Goals: 7/5'), 'Valeur invalide conservée brute sans normalisation');
  assert.ok(part.specificHome.includes('Future Market: 5/6') && part.specificAway.includes('Future Market: 8/10'));
  assert.ok(part.specificHome.includes('Under 2.5 Goals: 7/10') && part.specificHome.includes('Under 2.5 Goals: 8/10'));
  assert.ok(part.specificAway.includes('Under 2.5 Goals: 9/10'));
}

// 1.4 Appariement sur listes complètes AVANT troncature + validation comportementale OFF/ON dans TabSeries
{
  const refPath = path.join(
    ROOT_DIR,
    'public/data/titanium_v2/series/LALIGA/serie_stats_AthleticClub_RealMadrid_2026-12-06.json'
  );
  const refStats = JSON.parse(fs.readFileSync(refPath, 'utf8'));
  const refMatch = { Matchup: 'Athletic Club vs Real Madrid', League: 'LaLiga', Match_Date: '2026-12-06' };

  // Notice: 'First to score: 4/5' est à l'index 12 (> 9!) côté Athletic Club et index 16 (> 9!) côté Real Madrid :
  // prouve l'appariement avant troncature !
  const partRef = partitionCommonTeamStreaks(refStats.streaks.team_streaks.home, refStats.streaks.team_streaks.away);
  assert.equal(partRef.counts.commonPairs, 8);
  assert.ok(partRef.common.some(c => c.displayLabel === 'First to score'), 'First to score (> index 9) doit être apparié');
  assert.equal(partRef.counts.specificHome, 5);
  assert.equal(partRef.counts.specificAway, 16);

  // Driver comportemental OFF -> ON -> expand Away -> OFF
  const driver = createStatefulTabSeriesDriver({ stats: refStats, match: refMatch, loading: false });
  const getView = (tree) => {
    const toggleCommon = driver.findAll(tree, n => n.props?.['data-testid'] === 'toggle-common-trends')[0];
    const commonSection = driver.findAll(tree, n => n.props?.['data-testid'] === 'common-trends-section')[0] || null;
    const commonCells = commonSection ? driver.findAll(commonSection, n => n.props?.['data-testid'] === 'common-trend-cell') : [];
    const homePanel = driver.findAll(tree, n => n.props?.['data-testid'] === 'team-trends-home')[0];
    const awayPanel = driver.findAll(tree, n => n.props?.['data-testid'] === 'team-trends-away')[0];
    const homeCells = driver.findAll(homePanel, n => n.props?.['data-testid'] === 'team-trend-cell');
    const awayCells = driver.findAll(awayPanel, n => n.props?.['data-testid'] === 'team-trend-cell');
    const homeToggle = driver.findAll(homePanel, n => n.props?.['data-testid'] === 'team-trends-toggle-home')[0] || null;
    const awayToggle = driver.findAll(awayPanel, n => n.props?.['data-testid'] === 'team-trends-toggle-away')[0] || null;
    return {
      toggleCommon,
      commonSection,
      commonCells,
      homePanelText: driver.extractText(homePanel),
      awayPanelText: driver.extractText(awayPanel),
      homeCells,
      awayCells,
      homeToggle,
      awayToggle
    };
  };

  // État initial OFF = identique WEB-011
  let tree = driver.renderTree();
  let view = getView(tree);
  assert.equal(view.toggleCommon.props['aria-pressed'], false);
  assert.equal(view.commonSection, null, 'Common Trends doit être masqué par défaut (OFF)');
  assert.equal(view.homeCells.length, 10);
  assert.equal(view.awayCells.length, 10);
  assert.ok(view.homePanelText.includes('HOME • 13'));
  assert.ok(view.awayPanelText.includes('AWAY • 24'));

  // Activer Regrouper les séries communes -> ON
  view.toggleCommon.props.onClick();
  tree = driver.renderTree();
  view = getView(tree);
  assert.equal(view.toggleCommon.props['aria-pressed'], true);
  assert.ok(view.commonSection, 'Common Trends doit être affiché en mode ON');
  assert.equal(view.commonCells.length, 8);
  for (const cell of view.commonCells) {
    const txt = driver.extractText(cell);
    assert.ok(txt.includes('Dom') && txt.includes('Ext'), `Attribution explicite Dom/Ext attendue sur ${txt}`);
  }
  assert.ok(view.homePanelText.includes('HOME · 5/13'), 'Compteur transparent HOME · 5/13 attendu');
  assert.ok(view.awayPanelText.includes('AWAY · 16/24'), 'Compteur transparent AWAY · 16/24 attendu');
  assert.equal(view.homeCells.length, 5);
  assert.equal(view.homeToggle, null, 'Home réduit à 5 spécifiques <= 10 ne doit plus afficher de bouton toggle');
  assert.equal(view.awayCells.length, 10);
  assert.ok(view.awayToggle && driver.extractText(view.awayToggle).includes('Afficher les 6 autres séries (+6)'));

  // Déployer Away en mode ON et vérifier la conservation exacte des 37 entrées
  view.awayToggle.props.onClick();
  tree = driver.renderTree();
  view = getView(tree);
  assert.equal(view.awayCells.length, 16);
  assert.equal(2 * view.commonCells.length + view.homeCells.length + view.awayCells.length, 13 + 24);

  // Vérifier les captures SSR HTML OFF vs ON (compatibilité règles WEB-010/WEB-011)
  const htmlOn = renderToStaticMarkup(tree);
  const sec1On = htmlOn.slice(
    htmlOn.indexOf('data-testid="team-trends-section"'),
    htmlOn.indexOf('data-testid="h2h-section"')
  );
  assert.ok(!sec1On.includes('>EXT<'), 'Aucun badge >EXT< littéral dans Team Trends / Common Trends');
  assert.ok(!sec1On.includes('inline-flex') && !sec1On.includes('flex-wrap'), 'Pas de mini-cartes flex-wrap/inline-flex');

  // Re-cliquer OFF -> retour strict WEB-011
  view.toggleCommon.props.onClick();
  tree = driver.renderTree();
  view = getView(tree);
  assert.equal(view.toggleCommon.props['aria-pressed'], false);
  assert.equal(view.commonSection, null);
  assert.ok(view.homePanelText.includes('HOME • 13'));
  assert.ok(view.awayPanelText.includes('AWAY • 24'));
  assert.equal(view.homeCells.length, 10);

  // Cas réel 0 série commune (ADO Den Haag vs Excelsior Rotterdam) : bloc Common masqué même si ON
  const adoPath = path.join(
    ROOT_DIR,
    'public/data/titanium_v2/series/EREDIVISIE/serie_stats_ADODenHaag_ExcelsiorRotterdam_2026-12-06.json'
  );
  const adoStats = JSON.parse(fs.readFileSync(adoPath, 'utf8'));
  const adoDriver = createStatefulTabSeriesDriver({
    stats: adoStats,
    match: { Matchup: 'ADO Den Haag vs Excelsior Rotterdam', League: 'Eredivisie', Match_Date: '2026-12-06' },
    loading: false
  });
  let adoTree = adoDriver.renderTree();
  let adoView = getView(adoTree);
  assert.ok(adoDriver.extractText(adoView.toggleCommon).includes('(0)'));
  adoView.toggleCommon.props.onClick();
  adoTree = adoDriver.renderTree();
  adoView = getView(adoTree);
  assert.equal(adoView.commonSection, null, 'Le bloc Common Trends doit rester masqué lorsqu aucune série commune n existe');
  assert.ok(adoView.homePanelText.includes('HOME • 18'));
  assert.ok(adoView.awayPanelText.includes('AWAY • 13'));
}

console.log('  ✓ Bloc 1 validé avec succès.\n');

// =============================================================================
// BLOC 2 : SCAN DYNAMIQUE COMPLET (197 NATIFS + 30 LEGACY)
// =============================================================================
console.log('[BLOC 2] Conservation exacte sur tous les datasets series publiés et legacy');

function walkSeriesFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkSeriesFiles(full));
    else if (entry.isFile() && entry.name.startsWith('serie_stats_') && entry.name.endsWith('.json')) results.push(full);
  }
  return results.sort();
}

for (const [label, rootDir] of [
  ['natifs titanium_v2', path.join(ROOT_DIR, 'public/data/titanium_v2/series')],
  ['legacy SERIE_STATS', path.join(ROOT_DIR, 'public/data/SERIE_STATS')]
]) {
  const files = walkSeriesFiles(rootDir);
  if (files.length === 0) continue;

  let totalCommonPairs = 0;
  let totalEntries = 0;

  for (const filePath of files) {
    const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const home = payload?.streaks?.team_streaks?.home || [];
    const away = payload?.streaks?.team_streaks?.away || [];
    const part = partitionCommonTeamStreaks(home, away);

    // Conservation arithmétique et bijection exacte des chaînes brutes
    assert.equal(
      2 * part.counts.commonPairs + part.counts.specificHome + part.counts.specificAway,
      home.length + away.length,
      `Conservation exacte attendue sur ${filePath}`
    );

    const reconstructedHome = [
      ...part.common.map(c => c.homeItem.raw),
      ...part.specificHome
    ].sort();
    const reconstructedAway = [
      ...part.common.map(c => c.awayItem.raw),
      ...part.specificAway
    ].sort();

    assert.deepEqual(reconstructedHome, [...home].sort(), `Bijection Home sur ${filePath}`);
    assert.deepEqual(reconstructedAway, [...away].sort(), `Bijection Away sur ${filePath}`);

    for (const c of part.common) {
      assert.equal(c.homeItem.isKnown, true);
      assert.equal(c.awayItem.isKnown, true);
      assert.notEqual(c.seriesKind, SERIES_VALUE_KINDS.UNKNOWN);
      assert.equal(c.homeItem.matchKey, c.awayItem.matchKey);
    }

    totalCommonPairs += part.counts.commonPairs;
    totalEntries += home.length + away.length;
  }

  console.log(`  ✓ ${label} : ${files.length} fichiers scannés, ${totalEntries} entrées, ${totalCommonPairs} paires communes vérifiées 1:1.`);
}

console.log('');

// =============================================================================
// BLOC 3 : RECETTES DES CAS RÉELS DE RÉFÉRENCE
// =============================================================================
console.log('[BLOC 3] Recettes des cas réels de référence');
for (const ref of [
  {
    name: 'Athletic Club vs Real Madrid',
    relPath: 'public/data/titanium_v2/series/LALIGA/serie_stats_AthleticClub_RealMadrid_2026-12-06.json',
    expectedCommon: 8,
    expectedSpecH: 5,
    expectedSpecA: 16
  },
  {
    name: 'Aalesund vs Bodø/Glimt',
    relPath: 'public/data/titanium_v2/series/ELITESERIEN/serie_stats_Aalesund_Bodø_Glimt_2026-12-05.json',
    expectedCommon: 6,
    expectedSpecH: 20,
    expectedSpecA: 12
  },
  {
    name: 'AS Saint-Etienne vs AS Nancy Lorraine',
    relPath: 'public/data/titanium_v2/series/LIGUE2/serie_stats_ASSaint-Etienne_ASNancyLorraine_2026-12-05.json',
    expectedCommon: 15,
    expectedSpecH: 7,
    expectedSpecA: 7
  },
  {
    name: 'ADO Den Haag vs Excelsior Rotterdam',
    relPath: 'public/data/titanium_v2/series/EREDIVISIE/serie_stats_ADODenHaag_ExcelsiorRotterdam_2026-12-06.json',
    expectedCommon: 0,
    expectedSpecH: 18,
    expectedSpecA: 13
  }
]) {
  const payload = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, ref.relPath), 'utf8'));
  const part = partitionCommonTeamStreaks(
    payload.streaks.team_streaks.home,
    payload.streaks.team_streaks.away
  );
  assert.equal(part.counts.commonPairs, ref.expectedCommon);
  assert.equal(part.counts.specificHome, ref.expectedSpecH);
  assert.equal(part.counts.specificAway, ref.expectedSpecA);
  console.log(`  ✓ ${ref.name} : communes=${part.counts.commonPairs}, specH=${part.counts.specificHome}, specA=${part.counts.specificAway}.`);
}

console.log('\n=== TOUS LES TESTS WEB-012 ONT RÉUSSI ===');

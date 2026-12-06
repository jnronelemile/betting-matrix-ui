import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import viteConfig from '../vite.config.js';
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
const compiled = (await build({
  entryPoints: ['src/components/dashboard/LateGameIntelligence.jsx'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  external: ['react'],
  plugins: [virtualManifestPlugin],
  write: false
})).outputFiles[0].text;
const mod = { exports: {} };
new Function('module', 'exports', 'require', compiled)(mod, mod.exports, require);
const View = mod.exports.default;
const render = props => renderToStaticMarkup(React.createElement(View, props));
const match = { Matchup: 'Real Madrid vs Deportivo Alaves', Serie_Intelligence: { LIVE_SIGNALS: ['AWAY_LATE_SURGE_EXPECTED'] }, Team_Goals_Markets: { Target_Entity: { Favorite: 'Real Madrid' } }, Risk_Management_Context: { Team_Psychology: { motivation_home: 1.004 }, Situational_Narrative: { Home_Team: { objective: 'TITLE_CHASE' } } }, Analytical_Signals: { historical_late_game_scenarios: { metrics: { home_clutch_index: 0.8 } } } };
const stats = { live_indices: { home: { season: { clutch: { index: 0.8, success_matches: 4, opportunities_at_75m: 5 }, collapse: { index: 0, failed_matches: 0, opportunities_leading_by_one_at_75m: 0 } }, venue: { collapse: { index: 0, failed_matches: 0, opportunities_leading_by_one_at_75m: 0 } } } }, goal_distribution: { season: { home_scored: [0, 1, 2, 3, 4, 5] } }, game_state_distribution: { home: { season: { scored: { winning: 0 }, conceded: { winning: 1 } } } } };
let html = render({ match, stats });
for (const text of ['Real Madrid', 'TITLE_CHASE', '1.004', 'AWAY_LATE_SURGE_EXPECTED', '80.0%', 'Aucune opportunité (0/0)', 'Forme récente', 'winning', '0 / 1']) assert(html.includes(text), text);
html = render({ match: { Matchup: 'Grasshoppers vs FC Basel', Serie_Intelligence: { LIVE_SIGNALS: ['HOME_LATE_SURGE_EXPECTED'] } }, loading: true });
assert(html.includes('Chargement des séries'));
assert(html.includes('HOME_LATE_SURGE_EXPECTED'));
assert(!html.includes('Real Madrid'));
html = render({ match: { Matchup: 'Grasshoppers vs FC Basel', Serie_Intelligence: { LIVE_SIGNALS: ['HOME_LATE_SURGE_EXPECTED'] } }, stats: { live_indices: { home: { season: { clutch: { index: 0.36, success_matches: 4, opportunities_at_75m: 11 } } }, away: { season: { collapse: { index: 1, failed_matches: 2, opportunities_leading_by_one_at_75m: 2 } } } } } });
assert(html.includes('36.0%'));
assert(html.includes('4/11'));
assert(html.includes('100.0%'));
assert(html.includes('2/2'));
assert(render({ match, error: 'rejected' }).includes('Séries indisponibles'));
assert(render({ match: { Matchup: 'A vs B', Serie_Intelligence: { LIVE_SIGNALS: [] } } }).includes('Aucun signal exporté'));
const marketMatch = { ...match, True_Probabilities: { PROB_1: 0.6, PROB_X: 0.2, PROB_2: 0.2, PROB_O25: 0.55, PROB_BTTS: 0.4 }, True_Odds: { ODDS_1: 1.67, ODDS_BTTS: 2.5 }, Team_Goals_Markets: { Target_Entity: { Favorite: 'FC Basel', Outsider: 'Grasshoppers' }, Favorite_Goals: { PROB_FAV_O15: 0.62, ODDS_FAV_O15: 1.61 }, Outsider_Goals: { PROB_OUT_O05: 0.7, ODDS_OUT_O05: 1.43 } }, Risk_Management_Context: { Operational_Restrictions: { blocked_markets: ['BTTS'] } } };
html = render({ match: marketMatch, stats });
for (const text of ['60.0%', '@1.67', 'FC Basel O1.5', 'Grasshoppers O0.5', '62.0%', 'BLOCKED', '75′–90′']) assert(html.includes(text), text);
html = render({ match: { ...marketMatch, Risk_Management_Context: { Investment_Signals: { IS_KILL_SWITCH_ACTIVE: true } } }, stats });
assert(html.includes('KILL-SWITCH'));
assert(html.includes('Incohérence : Kill-Switch actif'));
assert(!html.includes('62.0%'));
assert(!html.includes('60.0%'));
html = render({ match: { ...marketMatch, True_Probabilities: { ...marketMatch.True_Probabilities, PROB_1: 0 } }, stats });
assert(html.includes('Marché 1X2 neutralisé'));
assert(html.includes('62.0%'));
assert(!html.includes('60.0%'));
html = render({ match: { ...marketMatch, True_Probabilities: { ...marketMatch.True_Probabilities, PROB_O25: 0 } }, stats });
assert(html.includes('Marchés buts et BTTS neutralisés'));
assert(html.includes('60.0%'));
assert(!html.includes('62.0%'));
html = render({ match: marketMatch, stats: { game_state_distribution: { home: { season: { scored: { winning: 10 }, conceded: { winning: 0 } } }, away: { season: { scored: { winning: 5 } } } } } });
assert(html.includes('winning'));
assert(html.includes('Real Madrid'));
assert(html.includes('Deportivo Alaves'));
assert(html.includes('— / —'));
assert(html.includes('10 / 0'));
html = render({ match: marketMatch, stats });
for (const text of ['1st Half', '2nd Half', 'Real Madrid · marqués', 'Deportivo Alaves · encaissés', 'Deportivo Alaves · marqués', 'Real Madrid · encaissés']) assert(html.includes(text), text);
const { readFileSync } = require('node:fs');
const dashboard = readFileSync('src/components/MatchDashboard.jsx', 'utf8');
const deep = readFileSync('src/components/dashboard/TabDeepDive.jsx', 'utf8');
assert(dashboard.indexOf("id: 'deepdive'") < dashboard.indexOf("id: 'late_game'"));
assert(dashboard.includes("case 'late_game':"));
assert(!deep.includes('<LateGameIntelligence'));
html = render({ match: { ...marketMatch, Calibration_Diagnostics: { lambda_home: 1.8854, lambda_away: 0 }, Risk_Management_Context: { Team_Psychology: { motivation_home: 1.004 } }, Analytical_Signals: { momentum_profiles: { home: { momentum: 'FIRE', momentum_score: 0.333, form_last_5_pts: 12 } } } }, stats });
for (const text of ['1.89', '0.00', '1.004', '0.333', '@2.50', 'tabular-nums', 'L5 : 12 pts']) assert(html.includes(text), text);
html = render({ match: marketMatch, stats });
for (const text of ['Market Overview', 'Team Dynamics', 'Goal Distribution Comparison', 'Game State Dynamics', 'Clutch / Collapse', 'HT', 'Échelle commune', '75′–90′', '—']) assert(html.includes(text), text);
assert(html.indexOf('Market Overview') < html.indexOf('Team Dynamics'));
assert(html.indexOf('Team Dynamics') < html.indexOf('Goal Distribution Comparison'));
assert(html.indexOf('Goal Distribution Comparison') < html.indexOf('Game State Dynamics'));
assert(html.indexOf('Clutch / Collapse') < html.indexOf('Market Overview'));
assert(html.includes('grid grid-cols-1 lg:grid-cols-3 gap-3'));
assert(html.indexOf('1X2 · probabilité') < html.indexOf('Total Goals &amp; BTTS'));
assert(html.indexOf('Total Goals &amp; BTTS') < html.indexOf('Team Goals'));
assert(html.indexOf('Goal Distribution Comparison') < html.indexOf('Game State Dynamics'));
console.log('WEB-007 tests passed');

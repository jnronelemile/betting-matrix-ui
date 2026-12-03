import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';
import { loadTitaniumV2Session } from '../src/utils/titaniumLoader.js';
import { loadTeamPlayerIntelligence } from '../src/utils/teamPlayerIntelligenceLoader.js';

const root = 'public/data/titanium_v2';
const manifest = { predictions: fs.readdirSync(`${root}/predictions`), matches: fs.readdirSync(`${root}/matches`), seriesRuns: [], seriesFlatLeagues: [], tickets: {}, teamPlayerIntelligence: fs.readdirSync(`${root}/team_player_intelligence`).map(f => `/data/titanium_v2/team_player_intelligence/${f}`) };
const fetchFn = async url => { try { const bytes = fs.readFileSync(`public${decodeURIComponent(url)}`); return { ok: true, json: async () => JSON.parse(bytes), arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) }; } catch { return { ok: false, status: 404 }; } };
const session = await loadTitaniumV2Session({ manifestOverride: manifest, fetchFn });
assert.equal(session.matches.length, 31);
for (const match of session.matches) {
  const load = m => loadTeamPlayerIntelligence(m, { manifest, fetchFn, crypto: webcrypto });
  assert.equal((await load(match)).status, 'matched', match.Matchup);
  assert.equal((await load({ ...match, kickoff_utc: '2000-01-01T00:00:00Z' })).status, 'invalid');
  assert.equal((await load({ ...match, shortHome: 'contradiction' })).status, 'invalid');
}
const changedBatch = async (url, opts) => url.includes('/matches/') ? { ok: true, arrayBuffer: async () => new TextEncoder().encode('{}').buffer } : fetchFn(url, opts);
assert.equal((await loadTeamPlayerIntelligence(session.matches[0], { manifest, fetchFn: changedBatch, crypto: webcrypto })).status, 'invalid');
console.log('WEB-008: 31 associations and mismatch checks passed');

const { analysisCurrent, topRankings, createRequestGate } = await import('../src/utils/teamPlayerIntelligenceLoader.js');
const original = JSON.parse(fs.readFileSync(`${root}/team_player_intelligence/team_player_intelligence_premier_league.json`));
const target = session.matches.find(m => m.fotmob_match_id === '5795544');
async function altered(edit) {
  const data = structuredClone(original); edit(data);
  return loadTeamPlayerIntelligence(target, { manifest, crypto: webcrypto, fetchFn: async (url, opts) => {
    assert.equal(opts.cache, 'no-store');
    return url.includes('/team_player_intelligence/') ? { ok: true, json: async () => data } : fetchFn(url);
  } });
}
for (const edit of [d => { delete d.fixtures; }, d => { d.analyses[0].observation_ids = ['foreign']; }, d => { d.analyses.push(d.analyses[0]); }, d => { d.fixtures.find(f=>f.match_id==='5795544').teams[0].players = null; }, d => { d.analyses[0].rankings[0].season='1999/2000'; }, d => { d.analyses[0].rankings[0].team_id='foreign'; }]) assert.equal((await altered(edit)).status, 'invalid');
assert.equal((await altered(d => { d.analyses[0].text = 'Updated same batch'; })).analyses[0].text, 'Updated same batch');
assert.equal((await altered(d => { d.analyses=[]; })).analyses[0], null);
const gate = createRequestGate(); const old = gate.begin(); const next = gate.begin(); assert.equal(old(),false); assert.equal(next(),true); gate.cancel(); assert.equal(next(),false);
const a = original.analyses[0], expiry=Date.parse(a.valid_until);
assert.equal(analysisCurrent(a,expiry-1),true);assert.equal(analysisCurrent(a,expiry),false);assert.equal(analysisCurrent({...a,status:'stale'},expiry-1),false);assert.equal(analysisCurrent(null,expiry),false);

// Render the real card with React SSR, without adding test dependencies.
const { createRequire } = await import('node:module'); const require = createRequire(import.meta.url);
const { buildSync } = require('esbuild'); const { renderToStaticMarkup } = require('react-dom/server'); const React=require('react');
const compiled=buildSync({entryPoints:['src/components/dashboard/TeamPlayerIntelligence.jsx'],bundle:true,platform:'node',format:'cjs',write:false,external:['react','virtual:titanium-manifest']}).outputFiles[0].text;
const mod={exports:{}}; new Function('require','module','exports',compiled)(require,mod,mod.exports);
const fixture=original.fixtures.find(f=>f.match_id==='5795544');const team=fixture.teams[0];
const render=(f, analyses, now)=>renderToStaticMarkup(React.createElement(mod.exports.IntelligenceContent,{fixture:f,analyses,now}));
const html=render(fixture,original.analyses,expiry-1);
assert.ok(html.includes('Key Insights'));assert.ok(html.includes('Mathys Tel'));assert.ok(html.includes('Oscar Bobb'));assert.ok(html.includes('attribution'));assert.ok(html.includes('Occasions créées'));assert.ok(html.includes('Full Analysis'));
for (const [coverage,label] of [['reported_empty','Liste fournisseur explicitement vide'],['unknown','Couverture des indisponibilités inconnue'],['failed','Collecte des indisponibilités en échec']]) { const f=structuredClone(fixture);f.teams[0].coverage=coverage;f.teams[0].players=[];assert.ok(render(f,[null,null],expiry).includes(label)); }
const skipped=structuredClone(fixture);skipped.status='skipped_started';skipped.teams.forEach(t=>t.players=[]);assert.ok(render(skipped,[null,null],expiry).includes('Collecte ignorée'));assert.ok(!render(skipped,[null,null],expiry).includes('Key Insights'));
const dataSaudi=JSON.parse(fs.readFileSync(`${root}/team_player_intelligence/team_player_intelligence_saudi_pro_league.json`));const sf=dataSaudi.fixtures.find(f=>f.match_id==='1000021484');const sa=sf.teams.map(t=>dataSaudi.analyses.find(x=>x.match_id===sf.match_id && x.team_id===t.team_id));const sh=render(sf,sa,Date.parse(sf.kickoff_utc)-1);assert.ok(sh.includes('Couverture des indisponibilités inconnue'));assert.ok(sh.includes('Nabil Fekir'));assert.ok(sh.includes('Top 5'));
const brazil=JSON.parse(fs.readFileSync(`${root}/team_player_intelligence/team_player_intelligence_brazilian_serie_a.json`));const bf=brazil.fixtures.find(f=>f.match_id==='5103742');const ba=bf.teams.map(t=>brazil.analyses.find(x=>x.match_id===bf.match_id && x.team_id===t.team_id));const bh=render(bf,ba,Date.parse(bf.kickoff_utc)+1);assert.ok(bh.includes('Synthèse périmée'));assert.ok(bh.includes('historiques'));
const z=structuredClone(fixture);z.teams[0].players[0].statistics.minutes=0;assert.ok(render(z,original.analyses,expiry-1).includes('0</strong>'));assert.ok(!render(z,original.analyses,expiry-1).includes('null</strong>'));
const r={...a.rankings[0],rank:5,value:{value:0},season:team.players[0].statistics.fixture_season};assert.equal(topRankings(team,{rankings:[r]}).length,1);assert.equal(topRankings(team,{rankings:[{...r,rank:6}]}).length,0);assert.equal(topRankings(team,{rankings:[{...r,season:'1999'}]}).length,0);
const dashboard = fs.readFileSync('src/components/MatchDashboard.jsx', 'utf8');
assert.ok(dashboard.includes("id: 'intelligence', label: 'Football', mobileLabel: 'Football'"));
assert.ok(dashboard.includes("id: 'team_player_intelligence', label: 'Teams', mobileLabel: 'Teams'"));
const footballCase = dashboard.match(/case 'intelligence':([\s\S]*?)(?=case ')/)[1];
const teamsCase = dashboard.match(/case 'team_player_intelligence':([\s\S]*?)(?=case ')/)[1];
assert.ok(footballCase.includes('return <TabFootballIntelligence'));
assert.ok(!footballCase.includes('TeamPlayerIntelligence'));
assert.ok(teamsCase.includes('return <TeamPlayerIntelligence match={match} />'));
assert.ok(!teamsCase.includes('fiState') && !teamsCase.includes('TabFootballIntelligence'));
console.log('WEB-008: malformed data, references, same-batch refresh, request isolation, expiry, SSR coverage, null/zero and Top 5 passed');

// Team-centred presentation: logos, visible source analysis and no repeated profiles.
assert.ok(html.includes('/logos/teams/8586.png'));
assert.ok(html.includes('/logos/teams/9879.png'));
assert.ok(sh.includes('/logos/teams/205686.png'));
assert.ok(sh.includes('/logos/teams/150414.png'));
assert.ok(html.includes('grid-cols-1 lg:grid-cols-2'));
assert.ok(html.indexOf('FotMob signale Tel') < html.indexOf('Key Insights'));
assert.ok(html.indexOf('FotMob signale Oscar Bobb') < html.lastIndexOf('Key Insights'));
assert.ok(html.includes('Autres joueurs signalés — 5'));
assert.ok(html.includes('Autres joueurs signalés — 2'));
assert.ok(!html.includes('attribution au club non vérifiée'));
assert.ok(html.includes('Qualifications, sources et détails'));
const noSource = render(fixture,[null,null],expiry-1);
assert.ok(!noSource.slice(0,noSource.indexOf('Qualifications, sources et détails')).includes('Attribution exclusive'));
const unknownLogo=structuredClone(fixture);unknownLogo.teams[0].team_id='missing';unknownLogo.teams[0].name='Unknown club without registry entry';
assert.ok(render(unknownLogo,[null,null],expiry).includes('/logos/teams/default.svg'));
const formatted=renderToStaticMarkup(React.createElement(mod.exports.AnalysisText,{text:'**Titre**\n\n- Premier\n- Second'}));
assert.ok(formatted.includes('>Titre</strong>'));
assert.ok(formatted.includes('<ul'));
const hostile=renderToStaticMarkup(React.createElement(mod.exports.AnalysisText,{text:'<script>alert(1)</script>'}));
assert.ok(!hostile.includes('<script>'));
for (const analysis of original.analyses) assert.ok(html.includes(analysis.text.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#x27;')));
console.log('WEB-008 visual hierarchy: four logos, fallback, analysis placement, original text and explicit formatting passed');

const summaryCases = [
  ['legacy', 'FotMob signale Oscar Bobb blessé : 816 minutes en 11 matchs.', ['<p', '816 minutes'], ['<h5', '<strong>816']],
  ['themes', '### Création offensive\n**Mathys Tel** : **10 occasions créées**.\n### Participation\n- **Sávio** : 356 minutes\n- Tel : 482 minutes', ['<h5','<ul','>Mathys Tel</strong>'], ['###']],
  ['single', '### Disponibilité\n**Bobb** est signalé blessé.', ['<h5','<p'], ['<ul']],
  ['rank', '### Distinction\n**Khaled Al Shamrani** : **rang 5**, liste partielle, saison 2026/27 ; valeur fournisseur **4,2**, unité non documentée.', ['>rang 5</strong>','2026/27','>4,2</strong>'], []],
  ['numbers', '### Mesures\n**1,76 xA** ; **12,5 %** ; **4.2** ; **482 minutes** ; 2026/27 ; 2026-12-03 ; identifiant 150414.', ['>12,5 %</strong>','>4.2</strong>','2026-12-03'], ['<strong>2026','<strong>150414']],
  ['unknown', '### Couverture\nAl-Taawoun : **couverture inconnue**. Ce silence ne signifie pas zéro absent.', ['>couverture inconnue</strong>','ne signifie pas zéro'], []],
  ['historical', '### Statistiques historiques\n**Simons** : saison **2025/26** ; rôle actuel non établi.', ['>2025/26</strong>','rôle actuel non établi'], []],
  ['new-theme', '### Rotation et options disponibles\n**Contexte inédit**\n- Une observation\nParagraphe final.', ['Rotation et options disponibles','>Contexte inédit</strong>','<li>Une observation</li>','<p'], []]
];
for (const [name,text,present,absent] of summaryCases) {
  const rendered=renderToStaticMarkup(React.createElement(mod.exports.AnalysisText,{text}));
  for (const value of present) assert.ok(rendered.includes(value),`${name}: ${value}`);
  for (const value of absent) assert.ok(!rendered.includes(value),`${name}: unexpected ${value}`);
}
console.log('Dynamic summaries: eight formatting cases passed (percentages are synthetic typography fixtures)');
// A deliberately reversed source order must keep the same icon order for both sides.
const reversed=structuredClone(fixture);reversed.teams.forEach(t=>t.players.reverse());
const ordered=render(reversed,original.analyses,expiry-1);
for (const teamName of ['Tottenham Hotspur','Fulham']) {
 const section=ordered.slice(ordered.indexOf(teamName),ordered.indexOf(`Analyse ${teamName}`));
 assert.ok(section.indexOf('Blessure signalée') < section.indexOf('Disponibilité incertaine'),teamName);
}
assert.ok(ordered.includes('lg:grid-rows-subgrid'));
assert.ok(ordered.includes('<dl class="mt-2 grid grid-cols-3'));
assert.ok(ordered.includes('font-bold text-slate-950 dark:text-white') || formatted.includes('font-bold text-slate-950 dark:text-white'));
console.log('Availability order, shared desktop rows and structured numeric indicators PASS');

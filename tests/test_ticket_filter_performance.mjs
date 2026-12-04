import test from 'node:test';
import assert from 'node:assert/strict';
import {createTicketFilterPredicate,ticketPassesFilters,INITIAL_TICKET_FILTERS} from '../src/utils/ticketFilters.js';

const rows = [
 {ticket_id:'team',product_code:'SINGLE_1',legs:[{Type:'TEAM_STAT',family_code:'TSTAT',team_stat:{market_type:'TEAM_THROWS',direction:'OVER'},Heure:'15:00'}]},
 {ticket_id:'mixed',product_code:'MICRO_2',legs:[{Type:'TEAM_STAT',family_code:'TSTAT',team_stat:{market_type:'TEAM_CORNERS'},Heure:'08:00'},{Type:'TEAM_GOALS',Marche:'OVER 1.5',Heure:'15:00'}]},
];
test('batch predicate preserves transitions, same-leg ANY/N/ALL and favorite identity',()=>{
 const before=JSON.stringify(rows);
 for(const mode of ['ANY','AT_LEAST_2','ALL','CUSTOM'])
 for(const markets of [[],['TEAM_THROWS'],['TEAM_CORNERS']])
 for(const slot of ['ALL','MATIN','APRES_MIDI'])
 for(const favorites of [null,new Set(['team']),new Set(['mixed'])]) {
  const filters={...INITIAL_TICKET_FILTERS,maxLegs:null,selectedStatMarkets:markets,legMatchMode:mode,minLegsMatching:2,timeSlot:slot,favoritesOnly:!!favorites,favoriteTicketIds:favorites};
  const expected=rows.filter(row=>ticketPassesFilters(row,filters));
  assert.deepEqual(rows.filter(createTicketFilterPredicate(filters)),expected);
 }
 assert.equal(JSON.stringify(rows),before);
});

test('closed drawer sections mount no option counters',async()=>{
 const {build}=await import('esbuild');
 const {createRequire}=await import('node:module');
 const require=createRequire(import.meta.url);
 const React=require('react');
 const {renderToString}=require('react-dom/server');
 const compiled=await build({entryPoints:[new URL('../src/components/filters/TicketFilterDrawer.jsx',import.meta.url).pathname],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});
 const module={exports:{}};
 new Function('require','module','exports',compiled.outputFiles[0].text)(require,module,module.exports);
 const html=renderToString(React.createElement(module.exports.TicketDimensionControls,{tickets:rows,filters:{...INITIAL_TICKET_FILTERS,maxLegs:null},setFilters:()=>{},quick:false}));
 assert.ok(html.includes('Marchés et composition'));
 assert.ok(html.replace(/<!--.*?-->/g,'').includes('Actuellement : 2 résultats'));
 assert.ok(!html.includes('<fieldset'),'closed sections must not mount fields or evaluate their counters');
});

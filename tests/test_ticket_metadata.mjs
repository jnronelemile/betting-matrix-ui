import test from 'node:test';import assert from 'node:assert/strict';
import {profileRegistry,decisionSummary,enrichTicketCatalog,enrichFinalSelections} from '../src/utils/ticketMetadata.js';
const identity={run_id:'r',attempt_id:'a',source_matrix:'m'};
const leg={Bet_ID:'b',Match_ID:'x',run_id:'r',source_matrix:'m',Prob:0.7};
const t={ticket_id:'t',legs:[leg],matched_scopes:[]};
const results=[{profile:'P01',status:'PROPOSED',ticket_id:'t',team_total_ranks:{b:1}},{profile:'P01',status:'PROPOSED',ticket_id:'t'},{profile:'P11',status:'NOT_BUILT',reason_codes:['PIT_CRITERIA_UNAVAILABLE']}];
test('registre complet, refus distincts et tickets uniques',()=>{
 const registry=profileRegistry({profile_results:results});assert.equal(registry.length,24);
 assert.equal(registry.find(p=>p.code==='P01').ticketCount,1);assert.equal(registry.find(p=>p.code==='P11').ticketCount,0);
 assert.equal(registry.find(p=>p.code==='P12').decisions.length,0);
 assert.deepEqual(decisionSummary({results:[{status:'SEARCH_INCOMPLETE'},{status:'NOT_BUILT'}]}),{SEARCH_INCOMPLETE:1,NOT_BUILT:1});
});
test('jointure vérifiée, conflits et immutabilité des preuves/rangs',()=>{
 const data={metadata:identity,profile_results:results};const finals={...identity,Selections:[{...leg,match_series_proof:{observed:true}}]};
 const before=JSON.stringify([data,finals,t]);const [out]=enrichTicketCatalog([t],data,finals);
 assert.equal(out.legs[0].Prob,0.7);assert.deepEqual(out.profileMemberships,[{code:'P01',name:'Team Corners'}]);assert.equal(out.legs[0].selectionMetadata.rank,1);assert.deepEqual(out.legs[0].selectionMetadata.series.match_series_proof,{observed:true});
 assert.equal(enrichTicketCatalog([t],data,{...finals,attempt_id:'other'})[0].legs[0].selectionMetadata.series,null);
 assert.equal(enrichTicketCatalog([t],data,{...finals,Selections:[...finals.Selections,{...leg,Prob:0.9}]})[0].legs[0].selectionMetadata.series,null);
 assert.equal(JSON.stringify([data,finals,t]),before);
});
import {filterTickets,filterFinalPicks,INITIAL_TICKET_FILTERS,INITIAL_PICKS_FILTERS,computeTicketWhatIfCounts,synchronizeFilterState,sanitizeLegFilters} from '../src/utils/ticketFilters.js';
const team=(id,market,direction='OVER')=>({Bet_ID:id,Type:'TEAM_STAT',family_code:'TSTAT',team_stat:{market_type:market,direction,team_side:'HOME',line:8.5},confidence_category:'GOLD',selectionMetadata:{rank:1}});
const corn=team('c','TEAM_CORNERS'),shots=team('s','TEAM_SHOTS','UNDER');
const tickets=[{ticket_id:'mono',product_code:'MICRO_2',legs:[corn,{...corn,Bet_ID:'c2'}],profileMemberships:[{code:'P01'}]}, {ticket_id:'mixed',product_code:'CORE_3',legs:[corn,shots,team('t','TEAM_THROWS')],profileMemberships:[{code:'P01'},{code:'P02'}],hourlyMemberships:[{code:'NIGHT'}]}];
test('composition et disciplines obligatoires restent distinctes de ANY/N/ALL',()=>{
 const base={...INITIAL_TICKET_FILTERS,maxLegs:null};
 assert.equal(filterTickets(tickets,{...base,composition:'MONO'}).length,1);
 assert.equal(filterTickets(tickets,{...base,composition:'MIXED'}).length,1);
 assert.equal(filterTickets(tickets,{...base,requiredSubMarkets:['TEAM_CORNERS','TEAM_SHOTS']}).length,1);
 for(const [mode,n] of [['ANY',2],['AT_LEAST_2',1],['ALL',1]]) assert.equal(filterTickets(tickets,{...base,selectedSubMarkets:['TEAM_CORNERS'],legMatchMode:mode}).length,n);
 assert.equal(filterTickets(tickets,{...base,requiredSubMarkets:['TEAM_CORNERS','TEAM_SHOTS'],teamDirections:['UNDER'],legMatchMode:'ANY'}).length,1);
 assert.equal(filterTickets(tickets,{...base,requiredSubMarkets:['TEAM_CORNERS','TEAM_SHOTS'],teamDirections:['UNDER'],legMatchMode:'ALL'}).length,0);
 assert.equal(sanitizeLegFilters({...base,teamSides:['HOME'],legMatchMode:'ALL'}).legMatchMode,'ALL');
});
test('métadonnées, affiliations et compteurs respectent les autres critères',()=>{
 const base={...INITIAL_TICKET_FILTERS,maxLegs:null,selectedProfiles:['P01','P02']};
 assert.equal(filterTickets(tickets,base).length,2);
 for(const [key,value] of [['selectedHours','NIGHT'],['selectedProducts','CORE_3'],['teamDirections','UNDER']]) assert.equal(filterTickets(tickets,{...base,[key]:[value]}).length,1);
 for(const [key,value] of [['teamSides','AWAY'],['teamLines','9.5'],['confidenceCategories','PLATINUM'],['selectionRanks','2']]) assert.equal(filterTickets(tickets,{...base,[key]:[value]}).length,0);
 const current={...base,selectedProducts:['MICRO_2']};
 const counts=computeTicketWhatIfCounts(tickets,current,'selectedProfiles',['P01','P02']);
 assert.equal(counts.P02,1);assert.equal(counts.P01,0);
 assert.equal(filterFinalPicks([corn,shots],{...INITIAL_PICKS_FILTERS,selectedSubMarkets:['TEAM_SHOTS'],teamDirections:['UNDER']}).length,1);
 assert.equal(filterTickets([{...tickets[0],legs:[{}]}],{...base,composition:'MONO'}).length,0);
});
test('transitions scalaires historiques et menus multiples sont exclusifs',()=>{
 const next=synchronizeFilterState({productCode:'MICRO_2'},{productCode:'MICRO_2',selectedProducts:['CORE_3']});assert.equal(next.productCode,'ALL');
 assert.deepEqual(synchronizeFilterState(next,{...next,productCode:'CORE_4'}).selectedProducts,[]);
});
import fs from 'node:fs';import {execFileSync} from 'node:child_process';
import {assignHumanTicketIds} from '../src/utils/ticketIdentifier.js';
import {buildProfileCatalog,buildHourlyCatalog} from '../src/utils/ticketFilters.js';
test('S1/S2 : identités, probabilités, périmètres et affiliations conservés',()=>{
 const root='public/data/titanium_v2/';
 for(const ref of [null,...(process.env.WEB005_S2_REF?[process.env.WEB005_S2_REF]:[])]) {
  const read=path=>JSON.parse(ref?execFileSync('git',['show',ref+':'+root+path],{maxBuffer:100*1024*1024}):fs.readFileSync(root+path));
  const a=read('tickets/TICKETS_ASSEMBLES.json'),f=read('tickets/auxiliary/CHOIX_FINAUX.json'),p=read('tickets/TICKETS_PROFILS_V2.json'),h=read('tickets/TICKETS_HORAIRES_V2.json');
  const snapshot=JSON.stringify([a,f,p,h]);const classic=assignHumanTicketIds(a.tickets).tickets;
  const report={};
  for(const [name,raw,data] of [['classic',classic,a],['profil',buildProfileCatalog(p,classic),p],['horaire',buildHourlyCatalog(h,classic),{...h,profile_results:a.profile_results}]]) {
   const out=enrichTicketCatalog(raw,data,f), base={...INITIAL_TICKET_FILTERS,maxLegs:null};
   const filtered=filterTickets(out,base);
   assert.deepEqual(new Set(out.map(t=>t.ticket_id)),new Set(raw.map(t=>t.ticket_id)));
   assert.deepEqual(new Set(filtered.map(t=>t.ticket_id)),new Set(raw.map(t=>t.ticket_id)));
   const bets=ts=>new Set(ts.flatMap(t=>t.legs.map(l=>l.Bet_ID)));assert.deepEqual(bets(raw),bets(out));assert.deepEqual(bets(raw),bets(filtered));
   for(let i=0;i<out.length;i++) {
    assert.deepEqual(out[i].matched_scopes,raw[i].matched_scopes);
    assert.deepEqual(out[i].hourlyMemberships,raw[i].hourlyMemberships);
    for(let j=0;j<out[i].legs.length;j++) {const {selectionMetadata,...original}=out[i].legs[j];assert.deepEqual(original,raw[i].legs[j]);}
    for(const member of raw[i].profileMemberships||[]) assert.ok(out[i].profileMemberships.some(m=>m.code===member.code));
   }
   report[name]=[out.length,bets(out).size];
  }
  const markets=['TEAM_CORNERS','TEAM_SOT','TEAM_SHOTS','TEAM_THROWS'];
  report.team=markets.map(m=>filterTickets(classic.filter(t=>t.product_code==='SINGLE_1'),{...INITIAL_TICKET_FILTERS,selectedSubMarkets:[m]}).length);
  assert.deepEqual(report.team,ref?[22,28,39,55]:[2,7,6,11]);
  assert.equal(JSON.stringify([a,f,p,h]),snapshot);
  console.log(ref?'S2':'S1',JSON.stringify(report));
 }
});

test('retrait du dernier format/profil historique et refus des preuves contradictoires',()=>{
 assert.equal(synchronizeFilterState({productCode:'MICRO_2',selectedProducts:[]},{productCode:'MICRO_2',selectedProducts:[]}).productCode,'ALL');
 assert.equal(synchronizeFilterState({selectedProfile:'P01',selectedProfiles:[]},{selectedProfile:'P01',selectedProfiles:[]}).selectedProfile,'ALL');
 const f={...identity,Selections:[{...leg,match_series_proof:{yes:true}},{...leg,Prob:0.9}]};
 const enriched=enrichFinalSelections(f,{metadata:identity,profile_results:results});
 assert.ok(enriched.every(p=>p.selectionMetadata.rank===null && p.selectionMetadata.series===null));
});

test('périmètres de construction distincts de la date/heure des jambes',()=>{
 const daily={...tickets[0],scope_type:'PROFILE_SCOPED',scope_value:'P06|FULL_DAY',matched_scopes:['PROFILE_SCOPED:P06|FULL_DAY']};
 const hourly={...tickets[1],scope_type:'TIME_WINDOW',scope_value:'2026-12-02:NIGHT',matched_scopes:[]};
 const base={...INITIAL_TICKET_FILTERS,maxLegs:null};
 assert.deepEqual(filterTickets([daily,hourly],{...base,selectedConstructionScopes:['PROFILE_SCOPED:P06|FULL_DAY']}).map(t=>t.ticket_id),['mono']);
 assert.deepEqual(filterTickets([daily,hourly],{...base,selectedConstructionScopes:['TIME_WINDOW:2026-12-02:NIGHT']}).map(t=>t.ticket_id),['mixed']);
 assert.equal(filterTickets([daily,hourly],{...base,selectedConstructionScopes:['PROFILE_SCOPED:P06|FULL_DAY','TIME_WINDOW:2026-12-02:NIGHT']}).length,2);
});

test('formats, périmètres et disciplines indépendants — combinaisons S1/S2',()=>{
 const root='public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json';
 const cases=[
  ['Simple · Team · toutes','SINGLE_1',['TEAM'],[]],
  ['Simple · Total · toutes','SINGLE_1',['TOTAL'],[]],
  ['Simple · Team · Corners','SINGLE_1',['TEAM'],['CORNERS']],
  ['Simple · Total · SOT','SINGLE_1',['TOTAL'],['SOT']],
  ['Simple · Team · Shots + Throw-ins','SINGLE_1',['TEAM'],['SHOTS','THROWS']],
  ['Simple · Team et Total · toutes','SINGLE_1',['TEAM','TOTAL'],[]],
  ['Micro · Team · toutes','MICRO_2',['TEAM'],[]],
  ['Tous formats · Total · Corners + SOT',null,['TOTAL'],['CORNERS','SOT']]
 ];
 for(const ref of [null,...(process.env.WEB005_S2_REF?[process.env.WEB005_S2_REF]:[])]) {
  const source=JSON.parse(ref?execFileSync('git',['show',ref+':'+root],{maxBuffer:100*1024*1024}):fs.readFileSync(root));
  const before=JSON.stringify(source);const rows=source.tickets;
  const oracle=l=>l.team_stat?.market_type?{scope:'TEAM',discipline:l.team_stat.market_type.replace('TEAM_','')}:
   l.family_code==='PTOT'?{scope:'TOTAL',discipline:String(l.Marche).toUpperCase().match(/CORNERS|SOT|SHOTS|THROWS/)?.[0]}:null;
  const report={};
  for(const [label,product,scopes,disciplines] of cases) {
   const filters={...INITIAL_TICKET_FILTERS,maxLegs:null,selectedProducts:product?[product]:[],statScopes:scopes,statDisciplines:disciplines};
   const actual=filterTickets(rows,filters);
   const expected=rows.filter(t=>(!product||t.product_code===product)&&t.legs.some(l=>{const m=oracle(l);return m&&scopes.includes(m.scope)&&(!disciplines.length||disciplines.includes(m.discipline));}));
   assert.deepEqual(new Set(actual.map(t=>t.ticket_id)),new Set(expected.map(t=>t.ticket_id)),label);
   assert.ok(actual.every(t=>!product||t.product_code===product));report[label]=actual.length;
  }
  assert.equal(JSON.stringify(source),before);
  console.log('COMBINAISONS',ref?'S2':'S1',JSON.stringify(report));
 }
 const mixed={ticket_id:'mixed-scopes',product_code:'MICRO_2',legs:[team('team','TEAM_CORNERS'),{Type:'PROP_BET',family_code:'PTOT',Marche:'OVER 8.5 SOT'}]};
 for(const mode of ['ANY','AT_LEAST_2','ALL'])assert.equal(filterTickets([mixed],{...INITIAL_TICKET_FILTERS,maxLegs:null,statScopes:['TOTAL'],statDisciplines:['CORNERS'],legMatchMode:mode}).length,0,'même jambe');
 assert.equal(filterTickets([mixed],{...INITIAL_TICKET_FILTERS,maxLegs:null,statScopes:['TOTAL','TEAM'],legMatchMode:'ALL'}).length,1);
});

test('retour de N vers ANY neutralise le seuil précédent',()=>{
 const prev={...INITIAL_TICKET_FILTERS,statScopes:['TEAM'],legMatchMode:'CUSTOM',minLegsMatching:3};
 const next=synchronizeFilterState(prev,{...prev,legMatchMode:'ANY'});
 assert.equal(next.minLegsMatching,1);
 assert.equal(filterTickets([tickets[1]],next).length,1);
});

test('compteurs des raccourcis historiques synchronisés aux formats multiples',()=>{
 const current={...INITIAL_TICKET_FILTERS,selectedProducts:['CORE_3']};
 assert.equal(computeTicketWhatIfCounts(tickets,current,'productCode',['MICRO_2']).MICRO_2,1);
});

test('huit marchés statistiques sélectionnables individuellement et en combinaison',()=>{
 const ids=['CORNERS_TOTALS','SOT_TOTALS','SHOTS_TOTALS','THROWS_TOTALS','TEAM_CORNERS','TEAM_SOT','TEAM_SHOTS','TEAM_THROWS'];
 const total=d=>({Type:'PROP_BET',family_code:'PTOT',Marche:`OVER 8.5 ${d}`});
 const legs=[...['CORNERS','SOT','SHOTS','THROWS'].map(total),...['CORNERS','SOT','SHOTS','THROWS'].map(d=>team(d,`TEAM_${d}`))];
 const rows=legs.map((l,i)=>({ticket_id:ids[i],product_code:'SINGLE_1',legs:[l]}));
 for(const id of ids) assert.deepEqual(filterTickets(rows,{...INITIAL_TICKET_FILTERS,selectedStatMarkets:[id]}).map(t=>t.ticket_id),[id]);
 assert.deepEqual(new Set(filterTickets(rows,{...INITIAL_TICKET_FILTERS,selectedStatMarkets:['SOT_TOTALS','TEAM_THROWS']}).map(t=>t.ticket_id)),new Set(['SOT_TOTALS','TEAM_THROWS']));
 for(const ref of [null,...(process.env.WEB005_S2_REF?[process.env.WEB005_S2_REF]:[])]) {
  const path='public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json';
  const a=JSON.parse(ref?execFileSync('git',['show',ref+':'+path],{maxBuffer:100*1024*1024}):fs.readFileSync(path));
  assert.equal(filterTickets(a.tickets,{...INITIAL_TICKET_FILTERS,maxLegs:null,selectedProducts:['SINGLE_1'],selectedStatMarkets:['TEAM_THROWS']}).length,ref?55:11);
 }
});

test('raccourci Team Throw-ins : marché canonique sans profil ni format imposé',async()=>{
 const {toggleStatMarket}=await import('../src/utils/ticketFilters.js');
 for(const ref of [null,...(process.env.WEB005_S2_REF?[process.env.WEB005_S2_REF]:[])]){
  const path='public/data/titanium_v2/tickets/TICKETS_ASSEMBLES.json';
  const a=JSON.parse(ref?execFileSync('git',['show',`${ref}:${path}`],{maxBuffer:100*1024*1024}):fs.readFileSync(path));
  const all={...INITIAL_TICKET_FILTERS,maxLegs:null};
  const next=toggleStatMarket(all,'TEAM','THROWS');
  assert.deepEqual(next.selectedStatMarkets,['TEAM_THROWS']);
  assert.deepEqual(next.selectedProfiles,[]);assert.deepEqual(next.selectedProducts,[]);
  const found=filterTickets(a.tickets,next);
  assert.equal(found.filter(t=>t.product_code==='SINGLE_1').length,ref?55:11);
  assert.deepEqual(new Set(found.map(t=>t.ticket_id)),new Set(filterTickets(a.tickets,{...all,selectedStatMarkets:['TEAM_THROWS']}).map(t=>t.ticket_id)));
  assert.deepEqual(toggleStatMarket(next,'TEAM','THROWS').selectedStatMarkets,[]);
  const retained=toggleStatMarket({...all,selectedProfiles:['P09'],selectedProducts:['MICRO_2']},'TEAM','THROWS');
  assert.deepEqual(retained.selectedProfiles,['P09']);assert.deepEqual(retained.selectedProducts,['MICRO_2']);
 }
});


test('sélection successive des huit marchés conserve le filtre actif et ses compteurs',async()=>{
 const {toggleStatMarket,STAT_MARKETS}=await import('../src/utils/ticketFilters.js');
 const ids=Object.keys(STAT_MARKETS);
 const rows=ids.map(id=>({ticket_id:id,product_code:'SINGLE_1',legs:[id.startsWith('TEAM_')?team(id,id):{Type:'PROP_BET',family_code:'PTOT',Marche:`OVER 8.5 ${id.replace('_TOTALS','')}`}]}));
 rows.push({ticket_id:'classique',product_code:'SINGLE_1',legs:[{Type:'TEAM_GOALS',Marche:'OVER 1.5'}]});
 let state={...INITIAL_TICKET_FILTERS,maxLegs:null};
 assert.equal(filterTickets(rows,state).length,9);
 for(const [i,id] of ids.entries()) {
  const meta=STAT_MARKETS[id];state=toggleStatMarket(state,meta.scope,meta.discipline);
  assert.equal(state.selectedStatMarkets.length,i+1);
  assert.equal(filterTickets(rows,state).length,i+1);
 }
 assert.deepEqual(new Set(state.selectedStatMarkets),new Set(ids));
 assert.equal(filterTickets(rows,state).some(t=>t.ticket_id==='classique'),false);
 const removed=toggleStatMarket(state,'TEAM','THROWS');
 assert.equal(removed.selectedStatMarkets.length,7);
 assert.equal(filterTickets(rows,removed).length,7);
 assert.equal(filterTickets(rows,removed).some(t=>t.ticket_id==='TEAM_THROWS'),false);
 assert.equal(computeTicketWhatIfCounts(rows,state,'selectedStatMarkets',['TEAM_THROWS']).TEAM_THROWS,7);
 assert.equal(computeTicketWhatIfCounts(rows,removed,'selectedStatMarkets',['TEAM_THROWS']).TEAM_THROWS,8);
 assert.equal(toggleStatMarket(removed,'TEAM','THROWS').selectedStatMarkets.length,8);
});

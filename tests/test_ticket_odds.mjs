import test from 'node:test';import assert from 'node:assert/strict';import{publishedTicketOdds}from'../src/utils/ticketMetadata.js';
const meta={run_id:'r',source_matrix:'m',attempt_id:'a'};
const t={ticket_id:'t',product_code:'MICRO_2',legs:[{Bet_ID:'b',Match_ID:'m1',run_id:'r',source_matrix:'m',Prob:.7,Cote_Ref:1.5}],metrics:{reference_odds_floor_product:null}};
const c={...t,metrics:{reference_odds_floor_product:2.1}};
test('published quote reuse preserves identity and never computes a product',()=>{
 const get=(row=t,data=meta,source=c)=>publishedTicketOdds([row],data,[source],{metadata:meta}).get('t');
 assert.equal(get(),2.1);assert.equal(get(t,{metadata:meta}),2.1);
 assert.equal(get(t,{...meta,attempt_id:'other'}),undefined);assert.equal(get(t,{run_id:'r'}),undefined);
 assert.equal(get({...t,ticket_id:'other'}),undefined);
 for(const change of [{Bet_ID:'other'},{Prob:.8},{Cote_Ref:1.6},{Match_ID:'other'}])assert.equal(get({...t,legs:[{...t.legs[0],...change}]}),undefined);
 for(const value of [null,'2.1',NaN,0])assert.equal(get(t,meta,{...c,metrics:{reference_odds_floor_product:value}}),undefined);
 assert.equal(t.metrics.reference_odds_floor_product,null);
});
import{ticketReferenceOdds}from'../src/utils/ticketMetadata.js';
test('ticket, legacy, verified reuse and single leg fallback are distinct',()=>{
 assert.equal(ticketReferenceOdds(c,3),2.1);
 assert.equal(ticketReferenceOdds({...t,metrics:{reference_odds_floor_product:'NOT_AVAILABLE',cote_totale:1.8}},3),1.8);
 assert.equal(ticketReferenceOdds(t,2),2);
 assert.equal(ticketReferenceOdds(t),1.5);
 assert.equal(ticketReferenceOdds({...t,legs:[...t.legs,...t.legs]}),null,'no product of individual quotes');
 assert.equal(ticketReferenceOdds({...t,legs:[{Cote_Ref:null}]}),null);
 assert.equal(ticketReferenceOdds({...t,legs:[{Cote_Ref:'1.5'}]}),null);
});

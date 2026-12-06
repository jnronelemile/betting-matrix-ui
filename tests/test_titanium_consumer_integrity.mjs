import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveFinalPicks, validateAssembledTickets, ticketIdentityStatus, buildFinalPickIndexes, loadTitaniumV2Session } from '../src/utils/titaniumLoader.js';
const root = 'public/data/titanium_v2/';
const assembled = JSON.parse(fs.readFileSync(root+'tickets/TICKETS_ASSEMBLES.json'));
const finals = JSON.parse(fs.readFileSync(root+'tickets/auxiliary/CHOIX_FINAUX.json'));
const meta = assembled.metadata;
test('triplet complet obligatoire, chaque incompatibilité refusée', () => {
  assert.equal(ticketIdentityStatus(finals, meta), 'VERIFIED');
  for (const key of ['run_id','source_matrix','attempt_id']) {
    assert.equal(ticketIdentityStatus({...finals,[key]:'other'},meta),'MISMATCH');
    assert.equal(ticketIdentityStatus({...finals,[key]:null},meta),'INDETERMINATE');
    assert.equal(ticketIdentityStatus(finals,{...meta,[key]:null}),'INDETERMINATE');
  }
});
test('collections, ordre, doublons et conflits Bet_ID sans mutation', () => {
  const a={Bet_ID:'a',Match_ID:'m',Match:'H vs A',Prob:0.7};
  const b={...a,Bet_ID:'b',Prob:0.8};
  const snapshot=JSON.stringify([a,b]);
  for(const list of [[a,b,a],[b,a]]) {
    const index=buildFinalPickIndexes(list);
    assert.deepEqual(new Set(index.byMatchId.get('m').map(p=>p.Bet_ID)),new Set(['a','b']));
  }
  const bad=buildFinalPickIndexes([a,b,{...a,Prob:0.9}]);
  assert.deepEqual(bad.conflicts,['a']);
  assert.deepEqual(bad.byMatchId.get('m'),[b]);
  assert.equal(JSON.stringify([a,b]),snapshot);
});
test('catalogue courant : chaque Bet_ID reste disponible dans les index',()=>{
  const idx=buildFinalPickIndexes(finals.Selections);
  assert.deepEqual(new Set([...idx.byMatchId.values()].flat().map(p=>p.Bet_ID)),new Set(finals.Selections.map(p=>p.Bet_ID)));
});
test('chargement intégré : refus attempt et métadonnées absentes avant jointure',async()=>{
 const predictions=JSON.parse(fs.readFileSync(root+'predictions/'+meta.source_matrix));
 const manifest={predictions:[meta.source_matrix],matches:[],seriesRuns:[],seriesFlatLeagues:[],tickets:{assembled:'/a',finals:'/f'}};
 for(const mode of ['valid','mismatch','missing']) {
  const f=structuredClone(finals);
  if(mode==='mismatch') f.attempt_id='other';
  if(mode==='missing') delete f.attempt_id;
  const session=await loadTitaniumV2Session({manifestOverride:manifest,fetchFn:async path=>({ok:true,json:async()=>path==='/a'?assembled:path==='/f'?f:predictions})});
  if(mode==='valid') {
   assert.equal(session.ticketsData.finals.Selections.length,finals.Selections.length);
   assert.ok(session.matches.some(m=>m.finalPicks.length>1 && m.finalPick===null && m.masterReason===null));
  } else {
   assert.equal(session.ticketsData.finals,null);
   assert.ok(session.matches.every(m=>m.finalPicks.length===0));
   assert.equal(session.sessionMetadata.ticketProvenance.finals,mode==='missing'?'INDETERMINATE':'MISMATCH');
  }
 }
});

function verifyFinalsSelectionIntegrity(rawFinals, loadedSelections) {
 assert.ok(Array.isArray(rawFinals?.Selections));
 assert.ok(Array.isArray(loadedSelections));
 const expectedCount = rawFinals.Selections.length;
 const expectedByBetId = new Map(rawFinals.Selections.map(p => [p.Bet_ID, p]));
 assert.equal(expectedByBetId.size, expectedCount);
 assert.equal(loadedSelections.length, expectedCount);

 const indexed = buildFinalPickIndexes(loadedSelections);
 assert.equal(indexed.conflicts.length, 0);
 const retained = [...indexed.byMatchId.values()].flat();
 assert.equal(retained.length, expectedCount);
 assert.equal(new Set(retained.map(p => p.Bet_ID)).size, expectedCount);
 assert.deepEqual(new Map(retained.map(p => [p.Bet_ID, p])), expectedByBetId);
 return expectedCount;
}

test('S1/S2 publiés : tous les Bet_ID et probabilités conservés', async()=>{
 const {execFileSync}=await import('node:child_process');
 // Optional historical reconciliation; ordinary tests need no local archive or Git history.
 const historical=path=>JSON.parse(execFileSync('git',['show',process.env.WEB005_S2_REF+':'+root+path],{maxBuffer:100*1024*1024}).toString());
 for(const [label,a,f,read] of [['S1',assembled,finals,path=>JSON.parse(fs.readFileSync(root+path))],...(process.env.WEB005_S2_REF ? [['S2',historical('tickets/TICKETS_ASSEMBLES.json'),historical('tickets/auxiliary/CHOIX_FINAUX.json'),historical]] : [])]) {
  const snapshot=JSON.stringify([a,f]);
  assert.equal(ticketIdentityStatus(f,a.metadata),'VERIFIED');
  for(const path of ['tickets/TICKETS_PROFILS_V2.json','tickets/TICKETS_HORAIRES_V2.json']) assert.equal(ticketIdentityStatus(read(path),a.metadata),'VERIFIED');
  const predictions=read('predictions/'+a.metadata.source_matrix);
  const session=await loadTitaniumV2Session({manifestOverride:{predictions:[a.metadata.source_matrix],matches:[],seriesRuns:[],seriesFlatLeagues:[],tickets:{assembled:'/a',finals:'/f'}},fetchFn:async path=>({ok:true,json:async()=>path==='/a'?a:path==='/f'?f:predictions})});
  const count=verifyFinalsSelectionIntegrity(f,session.ticketsData.finals.Selections);
  assert.equal(JSON.stringify([a,f]),snapshot);
  console.log(label,count,'Bet_ID conservés');
 }
});

test('intégrité CHOIX_FINAUX : détecte sélection perdue, probabilité altérée ou conflit Bet_ID', () => {
 const baseSelections = finals.Selections.length >= 2
  ? finals.Selections.slice(0, 2)
  : [
     { Bet_ID: 'neg-1', Match_ID: 'm-1', Match: 'H1 vs A1', Prob: 0.55 },
     { Bet_ID: 'neg-2', Match_ID: 'm-2', Match: 'H2 vs A2', Prob: 0.62 }
    ];
 const rawRef = { ...finals, Selections: structuredClone(baseSelections) };

 // Cas sain (y compris contrat vide à 0 sélection)
 assert.equal(verifyFinalsSelectionIntegrity({ ...finals, Selections: [] }, []), 0);
 assert.equal(verifyFinalsSelectionIntegrity(rawRef, structuredClone(baseSelections)), baseSelections.length);

 // Sélection perdue
 assert.throws(() => verifyFinalsSelectionIntegrity(rawRef, structuredClone(baseSelections.slice(1))));

 // Probabilité altérée
 const altered = structuredClone(baseSelections);
 altered[0].Prob = (typeof altered[0].Prob === 'number' ? altered[0].Prob : 0.5) + 0.01;
 assert.throws(() => verifyFinalsSelectionIntegrity(rawRef, altered));

 // Conflit Bet_ID
 const conflicted = [
  ...structuredClone(baseSelections),
  { ...structuredClone(baseSelections[0]), Prob: (typeof baseSelections[0].Prob === 'number' ? baseSelections[0].Prob : 0.5) + 0.02 }
 ];
 assert.throws(() => verifyFinalsSelectionIntegrity(rawRef, conflicted));
});

test('favoris multiples : aucune métrique ou raison représentative',async()=>{
 const {buildMatchFavorite}=await import('../src/utils/favoritesStorage.js');
 const pick={Bet_ID:'one',Score_EV:9,Tier:1};
 const favorite=buildMatchFavorite({Match_ID:'m',Matchup:'Home vs Away',League:'Test',Match_Date:'2026-12-04',finalPicks:[pick,{...pick,Bet_ID:'two'}],finalPick:null,masterReason:'wrong',score_ev:9,tier:1,isFinalPick:true});
 assert.deepEqual(favorite.snapshot.finalPickIds,['one','two']);
 assert.equal(favorite.snapshot.masterReason,null);
 assert.equal(favorite.snapshot.scoreEV,null);
 assert.equal(favorite.snapshot.tier,null);
});

test('legacy conserve les contrôles exhaustifs des jambes sans inventer une tentative',()=>{
 const leg={run_id:meta.run_id,session_id:meta.run_id,source_matrix:meta.source_matrix};
 const legacy={A:{legs:[leg]},B:{variantes:[{legs:[{...leg}]}]}};
 assert.equal(validateAssembledTickets(legacy,meta.run_id,meta.run_id,meta.source_matrix).valid,true);
 legacy.B.variantes[0].legs[0].source_matrix='other.json';
 assert.equal(validateAssembledTickets(legacy,meta.run_id,meta.run_id,meta.source_matrix).valid,false);
 assert.equal(ticketIdentityStatus(legacy.metadata,meta),'INDETERMINATE');
});


test('repli textuel : unicité des deux côtés et contexte temporel/géographique', () => {
 const pred = {Matchup:'Home vs Away',League:'League A',Match_Date:'2026-12-04',kickoff_utc:'2026-12-04T18:00:00Z'};
 const pick = {Bet_ID:'bet',Match_ID:'match',Match:'Home vs Away',League:pred.League,Match_Date:pred.Match_Date,kickoff_utc:pred.kickoff_utc};
 const resolve = (p, predictions, selections) => resolveFinalPicks(p, predictions, buildFinalPickIndexes(selections));
 assert.deepEqual(resolve(pred,[pred],[pick]),[pick]);
 assert.deepEqual(resolve(pred,[pred,{...pred}],[pick]),[]);
 assert.deepEqual(resolve(pred,[pred,{Matchup:pred.Matchup}],[pick]),[]);
 assert.deepEqual(resolve(pred,[pred,{...pred,Match_Date:null,kickoff_utc:null}],[pick]),[]);
 assert.deepEqual(resolve(pred,[pred,{...pred,Match_ID:'match'}],[pick]),[]);
 // Homonyms on other dates/leagues are separate encounters, in both catalogues.
 for (const override of [{Match_Date:'2026-12-05',kickoff_utc:'2026-12-05T18:00:00Z'}, {League:'League B'}, {kickoff_utc:'2026-12-04T20:00:00Z'}]) {
  const other={...pred,...override};
  const otherPick={...pick,...override,Match_ID:'other',Bet_ID:'other-bet'};
  assert.deepEqual(resolve(pred,[pred,other],[pick,otherPick]),[pick]);
  assert.deepEqual(resolve(other,[pred,other],[pick,otherPick]),[otherPick]);
  assert.deepEqual(resolve(pred,[pred],[otherPick]),[]);
 }
 assert.deepEqual(resolve(pred,[pred],[pick,{...pick,Match_ID:'other',Bet_ID:'b'}]),[]);
 const contradictory={...pred,Match_ID:'wrong'};
 assert.deepEqual(resolve(contradictory,[contradictory],[pick]),[]);
 // Lack of an explicit ID alone is not sufficient evidence for a name match.
 for (const override of [{League:null},{Match_Date:null,kickoff_utc:null},{Match_Date:'2026-02-30'}]) {
  const incomplete={...pred,...override};
  assert.deepEqual(resolve(incomplete,[incomplete],[pick]),[]);
 }
 const kickoffOnly={...pred,Match_Date:null};
 assert.deepEqual(resolve(kickoffOnly,[kickoffOnly],[{...pick,Match_Date:null,kickoff_utc:'2026-12-04T19:00:00+01:00'}]).map(s=>s.Bet_ID),['bet']);
 // Distinct bets of a proven encounter all survive; no representative is chosen.
 assert.equal(resolve(pred,[pred],[pick,{...pick,Bet_ID:'second'}]).length,2);
 const noId={...pick}; delete noId.Match_ID;
 assert.deepEqual(resolve(pred,[pred],[noId]),[noId]);
});

test('chargement intégré : repli homonyme et Match_ID contradictoire', async () => {
 const template=JSON.parse(fs.readFileSync(root+'predictions/'+meta.source_matrix))[0];
 const p={...template,Match_ID:null,Matchup:'Home vs Away',League:'Test',Match_Date:'2026-12-04',kickoff_utc:'2026-12-04T18:00:00Z'};
 const selection={...finals.Selections[0],Bet_ID:'test',Match_ID:'match',Match:p.Matchup,League:p.League,Match_Date:p.Match_Date,kickoff_utc:p.kickoff_utc};
 const manifest={predictions:[meta.source_matrix],matches:[],seriesRuns:[],seriesFlatLeagues:[],tickets:{assembled:'/a',finals:'/f'}};
 for(const predictions of [[p],[p,{...p}],[{...p,Match_ID:'wrong'}]]) {
  const session=await loadTitaniumV2Session({manifestOverride:manifest,fetchFn:async path=>({ok:true,json:async()=>path==='/a'?assembled:path==='/f'?{...finals,Selections:[selection]}:predictions})});
  assert.equal(session.matches[0].finalPicks.length,predictions.length===1 && !predictions[0].Match_ID ? 1:0);
 }
});

test('import favoris : neutralisation multiple, doublons et snapshots historiques', async () => {
 const {buildMatchFavorite,createInitialStore,validateImportPayload}=await import('../src/utils/favoritesStorage.js');
 const favorite=buildMatchFavorite({Match_ID:'m',Matchup:'Home vs Away',League:'Test',Match_Date:'2026-12-04'});
 for(const ids of [undefined,['a'],['a','a'],['a','b','a']]) {
  const store=createInitialStore();
  store.matches.m={...favorite,snapshot:{...favorite.snapshot,finalPickIds:ids,scoreEV:9,tier:1,masterReason:'reason'}};
  const result=validateImportPayload(JSON.stringify(store));
  assert.equal(result.valid,true,JSON.stringify(result.errors));
  const snapshot=result.store.matches.m.snapshot;
  const multiple=ids?.includes('b');
  assert.equal(snapshot.scoreEV,multiple?null:9);
  assert.equal(snapshot.tier,multiple?null:1);
  assert.equal(snapshot.masterReason,multiple?null:'reason');
  assert.deepEqual(snapshot.finalPickIds,ids?[...new Set(ids)]:[]);
 }
});

test('parsing assemblé : PARSE_ERROR distinct et aucune jointure downstream', async () => {
 const predictions=JSON.parse(fs.readFileSync(root+'predictions/'+meta.source_matrix));
 const manifest={predictions:[meta.source_matrix],matches:[],seriesRuns:[],seriesFlatLeagues:[],tickets:{assembled:'/a',finals:'/f'}};
 const session=await loadTitaniumV2Session({manifestOverride:manifest,fetchFn:async path=>({ok:true,json:async()=>{
  if(path==='/a') return JSON.parse('{invalid');
  return path==='/f'?finals:predictions;
 }})});
 assert.equal(session.sessionMetadata.ticketProvenance.assembled,'PARSE_ERROR');
 assert.equal(session.ticketsData.assembled,null);
 assert.equal(session.ticketsData.finals,null);
 assert.ok(session.matches.every(m=>!m.isFinalPick && m.finalPicks.length===0));
 assert.equal(session.sessionMetadata.ticketProvenance.finals,'INDETERMINATE');
});

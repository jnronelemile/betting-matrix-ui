import { ticketIdentityStatus, buildFinalPickIndexes } from './titaniumLoader.js';

export const PROFILE_LABELS = Object.freeze({
 P01:'Team Corners',P02:'Team SOT',P03:'Team Shots',P04:'Statistical Duo',P05:'Statistical Trio',
 P06:'Daily Statistics',P07:'Time Slots',P08:'Daily Corners',P09:'Throw-ins Micro',P10:'Goals + Statistics',
 P11:'Team Goals Favorites',P12:'Team Goals Balanced',P13:'Statistical Favorites',P14:'Strong Outsiders',
 P15:'Best Statistical Picks',P16:'Total Match Statistics',P17:'League Groups',P18:'League Group Mix',
 FIRST_ENTRY_ONLY:'Première entrée uniquement',FIRST_ENTRY_MIX:'Première entrée mixte',
 FALLBACK_INCLUDED:'Fallback inclus',TEAM_CLASSIC_MIX:'Team et classiques',TOTAL_TEAM_MIX:'Total et Team',NO_OUTSIDERS:'Sans outsiders'
});
export const SELECTION_ROUTES = ['FIRST_ENTRY_ONLY','FIRST_ENTRY_MIX','FALLBACK_INCLUDED'];
export const REASON_LABELS = Object.freeze({
 PIT_CRITERIA_UNAVAILABLE:'Critères PIT indisponibles', EMPTY_SCOPED_UNIVERSE:'Univers vide pour ce périmètre',
 INSUFFICIENT_COMPLIANT_CANDIDATES:'Candidats conformes insuffisants',REQUIRED_PROFILE_FAMILIES_UNAVAILABLE:'Familles requises indisponibles',
 PROFILE_MICRO_ONLY:'Profil limité au format Micro',PROFILE_REQUIRES_MULTIPLE_FAMILIES:'Plusieurs familles requises',
 INSUFFICIENT_PROFILE_FAMILIES_OR_MATCHES:'Familles ou matchs insuffisants',TOTAL_FALLBACK_UNAVAILABLE:'Fallback Total indisponible',
 NO_ADMISSIBLE_COMPOSITION:'Aucune composition admissible',SEARCH_INCOMPLETE:'Recherche bornée, non exhaustive'
});
export function profileRegistry(data) {
 const entries=new Map(Object.entries(PROFILE_LABELS).map(([code,name])=>[code,{code,name,proposed:new Set(),decisions:[]} ]));
 for(const r of data?.profile_results || []) {
  const code=r.profile || r.scope?.profile; if(!code) continue;
  if(!entries.has(code)) entries.set(code,{code,name:r.profile_name || code,proposed:new Set(),decisions:[]});
  const item=entries.get(code); item.decisions.push(r);
  if(r.status==='PROPOSED' && r.ticket_id) item.proposed.add(r.ticket_id);
 }
 return [...entries.values()].map(r=>({...r,ticketCount:r.proposed.size}));
}
export function decisionSummary(data) {
 const results=data?.profile_results || data?.results || [];
 return results.reduce((a,r)=>({...a,[r.status]:(a[r.status]||0)+1}),{});
}
// Descriptive additions only. No mutation, probability computation or inferred ranks.
export function enrichTicketCatalog(tickets, data, finals) {
 const meta=data?.metadata || data;
 const valid=ticketIdentityStatus(meta,finals)==='VERIFIED';
 const index=valid?buildFinalPickIndexes(finals.Selections || []):null;
 const picks=new Map(index?[...index.byMatchId.values()].flat().map(p=>[p.Bet_ID,p]):[]);
 const decisions=new Map();
 for(const r of data?.profile_results || []) {if(!decisions.has(r.ticket_id)) decisions.set(r.ticket_id,[]);decisions.get(r.ticket_id).push(r);}
 return tickets.map(t=>{
  const memberships=new Map((t.profileMemberships||[]).map(p=>[p.code,p.name]));
  const ranks={};
  for(const r of decisions.get(t.ticket_id)||[]) if(r.status==='PROPOSED') {
   const code=r.profile || r.scope?.profile;
   if(code) memberships.set(code,PROFILE_LABELS[code] || r.profile_name || code);
   for(const [id,rank] of Object.entries(r.team_total_ranks||{})) {
    if(!ranks[id]) ranks[id]=new Set(); ranks[id].add(rank);
   }
  }
  for(const scope of t.matched_scopes||[]) { const m=/^PROFILE_SCOPED:([^|]+)/.exec(scope); if(m) memberships.set(m[1],PROFILE_LABELS[m[1]]||m[1]); }
  return {...t,profileMemberships:[...memberships].map(([code,name])=>({code,name})),legs:(t.legs||[]).map(l=>{
   const pick=picks.get(l.Bet_ID);
   const joined=pick && pick.Match_ID===l.Match_ID && pick.source_matrix===l.source_matrix && pick.run_id===l.run_id && l.run_id===meta.run_id && l.source_matrix===meta.source_matrix;
   return {...l,selectionMetadata:{rank:ranks[l.Bet_ID]?.size===1?[...ranks[l.Bet_ID]][0]:null,
    series:joined?{match_series_proof:pick.match_series_proof,team_statistics_series:pick.team_statistics_series}:null}};
  })};
 });
}

export function enrichFinalSelections(finals, assembled) {
 if(ticketIdentityStatus(finals,assembled?.metadata)!=='VERIFIED') return finals?.Selections || [];
 const eligible=new Set([...buildFinalPickIndexes(finals.Selections||[]).byMatchId.values()].flat().map(p=>p.Bet_ID));
 const ranks=new Map();
 for(const r of assembled.profile_results||[]) if(r.status==='PROPOSED') for(const [id,rank] of Object.entries(r.team_total_ranks||{})) {
  if(!ranks.has(id)) ranks.set(id,new Set()); ranks.get(id).add(rank);
 }
 return (finals.Selections||[]).map(p=>({...p,selectionMetadata:{rank:eligible.has(p.Bet_ID) && ranks.get(p.Bet_ID)?.size===1?[...ranks.get(p.Bet_ID)][0]:null,
  series:eligible.has(p.Bet_ID)?{match_series_proof:p.match_series_proof,team_statistics_series:p.team_statistics_series}:null}}));
}

// Reuse a published ticket quote only across verified, identical selections.
export function publishedTicketOdds(tickets, data, classicTickets, assembled) {
 const quotes=new Map();
 if(ticketIdentityStatus(data?.metadata||data,assembled?.metadata)!=='VERIFIED')return quotes;
 const index=new Map(classicTickets.map(t=>[t.ticket_id,t]));
 const signature=t=>JSON.stringify((t.legs||[]).map(l=>[l.Bet_ID,l.Match_ID,l.run_id,l.source_matrix,l.Prob,l.Cote_Ref]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
 for(const ticket of tickets){
  const source=index.get(ticket.ticket_id),value=source?.metrics?.reference_odds_floor_product;
  if(source&&source.product_code===ticket.product_code&&typeof value==='number'&&Number.isFinite(value)&&value>1&&ticket.legs?.length&&signature(source)===signature(ticket))quotes.set(ticket.ticket_id,value);
 }
 return quotes;
}

export function ticketReferenceOdds(ticket, publishedOdds) {
 const legs=Array.isArray(ticket?.legs)?ticket.legs:[];
 const values=[ticket?.metrics?.reference_odds_floor_product,ticket?.metrics?.cote_totale,publishedOdds,...(legs.length===1?[legs[0].Cote_Ref]:[])];
 return values.find(v=>typeof v==='number'&&Number.isFinite(v)&&v>1)??null;
}

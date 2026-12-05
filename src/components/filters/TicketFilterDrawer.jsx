import React from 'react';
import { X, Check, RotateCcw, Sliders, ChevronDown, Search, Layers, Globe, Target, BarChart3 } from 'lucide-react';
import { PRODUCT_FAMILIES, MARKET_SUBDISCIPLINES, SUB_TIME_SLOTS, TIME_SLOTS, LEAGUE_GROUPS,
 STAT_DISCIPLINES, STAT_MARKETS, canonicalMarketFamily, classifyMarketLeg, getLegDate, formatDateDisplay,
 getScopeTypeLabel, toggleStatMarket, createTicketFilterPredicate, pickPassesFilters, synchronizeFilterState, resolveFilterTransition } from '../../utils/ticketFilters.js';
import { PROFILE_LABELS, SELECTION_ROUTES } from '../../utils/ticketMetadata.js';

const inputClass='w-full rounded-lg bg-slate-100 dark:bg-slate-800/70 px-3 py-2.5 text-sm text-slate-900 dark:text-slate-100 outline-none focus:ring-2 focus:ring-emerald-500/50';
const EMPTY_OPTIONS=[];
// Same immutable catalog array is reused across drawer openings.
const legCache = new WeakMap();
const groupCache = new WeakMap();
const unique=values=>[...new Set(values.filter(v=>v!==null && v!==undefined && v!==''))].sort();
const scalarKeys=['composition','selectedDate','timeSlot','scopeType','structure','tier','streakStatus','selectedType','sortBy','leagueGroup','legMatchMode'];
const booleanKeys=['favoritesOnly','liveEstimatedOnly','liveOnly','alphaOnly','superSignalOnly'];
const scopeLabel=value=>value.split(/[:|]/).map(p=>PROFILE_LABELS[p]||SUB_TIME_SLOTS[p]?.label||({FULL_DAY:'Daily',FULL_POOL:'Pool général',PROFILE_SCOPED:'Profil',TIME_WINDOW:'Créneau',LEAGUE_SCOPED:'Ligue',LEAGUE_GROUP_SCOPED:'Groupe de ligues',ALL:'Tous'})[p]||p).join(' · ');

export function TicketFilterDrawer(props) {
 const {isOpen,onClose,tab='strategies',ticketFilters,picksFilters,setTicketFilters,setPicksFilters,onResetTicketFilters,onResetPicksFilters,filteredTicketsCount=0,filteredPicksCount=0}=props;
 const isTickets=tab==='strategies';const ref=React.useRef(null);
 React.useEffect(()=>{
  if(!isOpen) return;
  const previous=document.activeElement;ref.current?.querySelector('button')?.focus();
  return ()=>previous?.focus?.();
 },[isOpen]);
 if(!isOpen) return null;
 return <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex justify-end" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}>
  <div ref={ref} role="dialog" aria-modal="true" aria-label="Filtres avancés" onKeyDown={e=>{
   if(e.key==='Escape'){e.stopPropagation();onClose();}
   if(e.key==='Tab') {const nodes=[...ref.current.querySelectorAll('button,input,summary,select,a[href]')].filter(n=>n.getClientRects().length&&!n.disabled);const first=nodes[0],last=nodes.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
  }} className="w-full sm:w-[90vw] lg:w-[48vw] sm:max-w-none h-full bg-white dark:bg-slate-900 shadow-2xl flex flex-col text-slate-900 dark:text-slate-100">
   <header className="flex items-center justify-between px-5 py-5"><h2 className="flex items-center gap-3 font-semibold text-lg"><Sliders size={18} className="text-emerald-500"/>Filtres <span className="text-xs font-normal text-slate-500">{isTickets?'Tickets':'Picks'}</span></h2><button type="button" title="Fermer" aria-label="Fermer les filtres" onClick={onClose} className="p-2 text-slate-400 hover:text-emerald-400 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"><X size={20}/></button></header>
   <div className="flex-1 min-h-0 overflow-y-auto px-5 pb-4"><TicketDimensionControls {...props} quick={false} filteredResultsCount={isTickets?filteredTicketsCount:filteredPicksCount} isTickets={isTickets} filters={isTickets?ticketFilters:picksFilters} setFilters={isTickets?setTicketFilters:setPicksFilters} /></div>
   <footer className="px-5 py-4 bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800/60 flex gap-3 items-center"><button type="button" onClick={isTickets?onResetTicketFilters:onResetPicksFilters} className="flex items-center justify-center gap-2 rounded-lg border border-slate-300 dark:border-slate-600 px-4 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 hover:text-emerald-600"><RotateCcw size={14}/>Réinitialiser</button><button type="button" onClick={onClose} className="flex-[1.5] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 py-3 font-semibold text-sm">Voir {isTickets?filteredTicketsCount:filteredPicksCount} résultats</button></footer>
  </div>
 </div>;
}
// Keep disclosure state local: opening the drawer must not rerender the catalog cards.
export const ManagedTicketFilterDrawer=React.forwardRef(function ManagedTicketFilterDrawer(props,ref) {
 const [open,setOpen]=React.useState(false);
 React.useImperativeHandle(ref,()=>({open:()=>setOpen(true)}),[]);
 return <TicketFilterDrawer {...props} isOpen={open} onClose={()=>setOpen(false)}/>;
});
export default TicketFilterDrawer;

export function TicketDimensionControls({tickets=[],picks=[],filters={},setFilters,isTickets=true,profiles=EMPTY_OPTIONS,profileOptions=EMPTY_OPTIONS,quick=true,nowMs=Date.now(),isTicketLive,onReset,quickLive,filteredResultsCount}) {
 const rows=isTickets?tickets:picks;
 const legs=React.useMemo(()=>{
  if(!isTickets)return rows;
  let cached=legCache.get(rows);
  if(!cached){cached=rows.flatMap(t=>t.legs||[]);legCache.set(rows,cached);}
  return cached;
 },[rows,isTickets]);
 const [query,setQuery]=React.useState('');
 const sectionId=React.useId();
 const candidates=profiles.length?profiles:profileOptions;
 const profileEntries=React.useMemo(()=>candidates.length?candidates:unique(isTickets?rows.flatMap(t=>(t.profileMemberships||[]).map(p=>p.code)):rows.flatMap(p=>Array.isArray(p.Profile)?p.Profile:(p.Profile?[p.Profile]:[]))).map(p=>[p,PROFILE_LABELS[p]||p]),[candidates,rows,isTickets]);
 const groups=React.useMemo(()=>{
 let byOptions=groupCache.get(rows);
 if(!byOptions){byOptions=new WeakMap();groupCache.set(rows,byOptions);}
 let byMode=byOptions.get(candidates);
 if(!byMode){byMode=new Map();byOptions.set(candidates,byMode);}
 if(byMode.has(isTickets))return byMode.get(isTickets);
 const families=unique(legs.map(l=>classifyMarketLeg(l).familyId)).map(f=>[f,({PROP_TOTAUX:'Total Match',TEAM_STAT:'Team Statistics',PROP_H2H:'Statistiques H2H',TEAM_GOALS:'Team Goals',CLASSIQUE_BUTS:'Buts',CLASSIQUE_1X2:'1X2',CONTRARIEN:'Contrarien'})[f]||f]);
 const groups=[
  ['Profils et formats',[
   ['selectedProfiles','Profils TITANIUM',profileEntries.map(([code,name])=>[code,`${name} (${code})`])],
   ...(isTickets?[
    ['selectedProducts','Formats',[['SINGLE_1','Simple'],...PRODUCT_FAMILIES.filter(p=>p.code!=='SINGLE_1').map(p=>[p.code,p.label])]],
    ['structure','Structure',[['ALL','Tous'],['SINGLES','Simples'],['COMBOS','Combinés']]]
   ]:[])
  ]],
  ['Marchés et composition',[
   ['statScopes','Périmètre statistique',[['STAT_ALL','Tous les marchés statistiques'],['TOTAL','Total Match'],['TEAM','Team Statistics']]],
   ['statDisciplines','Disciplines statistiques',Object.entries(STAT_DISCIPLINES)],
   ['selectedMarketFamilies','Familles de marchés',families],
   ['selectedSubMarkets','Marchés classiques',Object.values(MARKET_SUBDISCIPLINES).filter(m=>!STAT_MARKETS[m.id]).map(m=>[m.id,m.label])],
   ...(isTickets?[
    ['composition','Composition',[['ALL','Tous'],['MONO','Mono'],['MIXED','Mixte']]],
    ['requiredSubMarkets','Disciplines obligatoires',Object.values(MARKET_SUBDISCIPLINES).map(m=>[m.id,m.label])]
   ]:[])
  ]],
  ['Périmètres et horaires',[
   ['selectedDate','Date des matchs',[['ALL','Toutes'],...unique(legs.map(getLegDate)).map(v=>[v,formatDateDisplay(v)])]],
   ['timeSlot','Heure des matchs',[['ALL','Toutes'],...Object.entries({...TIME_SLOTS,...SUB_TIME_SLOTS}).map(([id,m])=>[id,m.label])]],
   ...(isTickets?[
    ['selectedConstructionScopes','Construction · Daily et créneaux',unique(rows.flatMap(t=>[...(t.matched_scopes||[]),...(t.scope_type&&t.scope_value?[`${t.scope_type}:${t.scope_value}`]:[])])).map(v=>[v,scopeLabel(v)])],
    ['scopeType','Type de construction',[['ALL','Tous'],...unique(rows.map(t=>t.scope_type)).map(v=>[v,getScopeTypeLabel(v)])]],
    ['selectedHours','Créneaux de construction',unique(rows.flatMap(t=>(t.hourlyMemberships||[]).map(m=>m.code))).map(v=>[v,SUB_TIME_SLOTS[v]?.label||v])]
   ]:[]),
   ['leagueGroup','Groupe de ligues',[['ALL','Tous'],...Object.entries(LEAGUE_GROUPS).map(([id,m])=>[id,m.label])]],
   ['selectedLeagues','Ligues',unique(legs.map(l=>l.League)).map(v=>[v,v])]
  ]],
  ['Critères de sélection',[
   ['teamDirections','Direction Team',[['OVER','Over'],['UNDER','Under']]],
   ['teamSides','Équipe Team',[['HOME','Home'],['AWAY','Away']]],
   ['teamLines','Ligne Team',unique(legs.map(l=>l.team_stat?.line)).map(v=>[String(v),String(v)])],
   ['confidenceCategories','Confiance publiée',unique(legs.map(l=>l.confidence_category)).map(v=>[v,v])],
   ['selectionRanks','Rang publié',unique(legs.map(l=>l.selectionMetadata?.rank)).map(v=>[String(v),`Rang ${v}`])],
   ...(isTickets?[
    ['selectedRoutes','Voies publiées',SELECTION_ROUTES.map(v=>[v,PROFILE_LABELS[v]])],
    ['legMatchMode','Critères sur une même jambe',[['ANY','Au moins une · ANY'],['AT_LEAST_2','Au moins 2'],['AT_LEAST_3','Au moins 3'],['CUSTOM','Au moins N'],['ALL','Toutes · ALL']]],
    ['favoritesOnly','Favoris uniquement',[[true,'Favoris uniquement']]]
   ]:[
    ['tier','Tier',[['ALL','Tous'],...unique(rows.map(p=>p.Tier)).map(v=>[String(v),`Tier ${v}`])]],
    ['streakStatus','Series',[['ALL','Tous'],['STREAK_CONFIRMED','STREAK_CONFIRMED'],['STREAK_NEUTRAL','STREAK_NEUTRAL'],['STREAK_WARNING','STREAK_WARNING']]],
    ['alphaOnly','Alpha',[[true,'Alpha uniquement']]],['superSignalOnly','Super Signal',[[true,'Super Signal uniquement']]],['liveOnly','Éligibilité moteur',[[true,'Live Eligible']]],
    ['selectedType','Type publié',[['ALL','Tous'],...unique(rows.map(p=>p.Type)).map(v=>[v,v])]]
   ]),
   ['liveEstimatedOnly','LIVE estimé',[[true,'LIVE estimé']]]
  ]]
 ];
 byMode.set(isTickets,groups);
 return groups;
 },[legs,rows,isTickets,profileEntries,candidates]);
 const valuesFor=(state,key)=>key==='selectedProducts'&&!state[key]?.length&&state.productCode&&state.productCode!=='ALL'?[state.productCode]:key==='selectedProfiles'&&!state[key]?.length&&state.selectedProfile&&state.selectedProfile!=='ALL'?[state.selectedProfile]:state[key]||[];
 const transition=(state,key,value)=>{
  if(key==='statScopes'&&value==='STAT_ALL') return {...state,statScopes:state.statScopes?.length===2?[]:['TOTAL','TEAM']};
  if(booleanKeys.includes(key)) return {...state,[key]:!state[key]};
  const list=valuesFor(state,key);
  const next=scalarKeys.includes(key)?{...state,[key]:value}:resolveFilterTransition({...state,[key]:list},key,value);
  return synchronizeFilterState(state,next);
 };
 const count=React.useMemo(()=>{const cache=new Map();return next=>{const key=JSON.stringify(next);if(cache.has(key))return cache.get(key);const pickCriteria={...next,currentNowMs:nowMs};const predicate=isTickets?createTicketFilterPredicate(next):row=>pickPassesFilters(row,pickCriteria);const result=rows.filter(row=>predicate(row)&&(!isTickets||!next.liveEstimatedOnly||!isTicketLive||isTicketLive(row,nowMs))).length;cache.set(key,result);return result;};},[rows,filters,isTickets,nowMs,isTicketLive]);
 const selected=(key,id)=>key==='statScopes'&&id==='STAT_ALL'?filters.statScopes?.includes('TOTAL')&&filters.statScopes?.includes('TEAM'):id==='ALL'&&!scalarKeys.includes(key)?!valuesFor(filters,key).length:booleanKeys.includes(key)?Boolean(filters[key]):scalarKeys.includes(key)?(filters[key]||'ALL')===id:valuesFor(filters,key).includes(id);
 const renderField=([key,label,options])=>{ if(!options.length)return null; if(key==='statScopes')return <StatMarketPicker key="statistics" quick={quick} filters={filters} setFilters={setFilters} rows={rows} count={count} />;if(key==='statDisciplines')return null; const field=<FilterField quick={quick} key={key} label={label} options={scalarKeys.includes(key)||booleanKeys.includes(key)?options:[['ALL',key==='statDisciplines'?'Toutes les disciplines':key==='statScopes'?'Tous les marchés':'Tous'],...options]} selected={id=>selected(key,id)} onSelect={id=>setFilters(prev=>transition(prev,key,id))} count={id=>count(transition(filters,key,id))}/>;
  const fold=(quick?['selectedMarketFamilies','selectedSubMarkets','requiredSubMarkets']:['requiredSubMarkets']).includes(key)||key==='selectedConstructionScopes'||(!quick&&['selectedHours','selectedLeagues'].includes(key));
  return fold?<LazyFilterSection key={key} title={label} className={key==='selectedProfiles'?'py-2 sm:col-span-2':'py-2'}>{()=>field}</LazyFilterSection>:field;
 };
 const marketFields=groups[1][1], periodFields=groups[2][1];
 const quickGroups=[['Profils',groups[0][1].filter(([k])=>k==='selectedProfiles')],...(isTickets?[['Formats',groups[0][1].filter(([k])=>k==='selectedProducts')]]:[]),['Marchés',marketFields.filter(([k])=>['statScopes','statDisciplines','selectedMarketFamilies','selectedSubMarkets'].includes(k))],['Périodes',periodFields.filter(([k])=>['selectedDate','timeSlot','selectedConstructionScopes','selectedHours'].includes(k))]];
 const fields=groups.flatMap(([,items])=>items);
 if(filters.selectedStatMarkets?.length) fields.push(['selectedStatMarkets','Marché statistique',Object.entries(STAT_MARKETS).map(([id,m])=>[id,`${m.scope==='TEAM'?'Team':'Total'} ${STAT_DISCIPLINES[m.discipline]}`])]);
 const active=fields.flatMap(([key,label,options])=>{
  const values=booleanKeys.includes(key)?(filters[key]?[true]:[]):scalarKeys.includes(key)?(filters[key]&&filters[key]!=='ALL'&&filters[key]!=='ANY'?[filters[key]]:[]):valuesFor(filters,key);
  return values.map(value=>({key,value,label:options.find(([id])=>id===value)?.[1]||value,dimension:label}));
 });
 for(const [key,label] of [['minLegs','Jambes min.'],['maxLegs','Jambes max.'],['minLegsMatching','N jambes'],['minProbThreshold','Seuil probabilité']]) {if((key==='minLegs'&&filters[key]>1)||(key==='maxLegs'&&filters[key]!=null&&filters[key]!==12)||(key==='minLegsMatching'&&filters.legMatchMode==='CUSTOM')||(key==='minProbThreshold'&&filters[key]>0))active.push({key,value:filters[key],label:`${label} ${filters[key]}`,dimension:label,numeric:true});}
 const clear=({key,value,numeric})=>setFilters(prev=>synchronizeFilterState(prev,{...prev,[key]:numeric?(key==='minLegs'||key==='minLegsMatching'?1:key==='minProbThreshold'?0:null):booleanKeys.includes(key)?false:scalarKeys.includes(key)?'ALL':valuesFor(prev,key).filter(v=>v!==value),...(key==='selectedProducts'?{productCode:'ALL'}:{}),...(key==='selectedProfiles'?{selectedProfile:'ALL'}:{})}));
 return <section aria-label="Dimensions des tickets" className={quick?'contents':'space-y-4'}>
  {!quick&&<><div className="relative mb-4"><Search size={15} className="absolute left-3 top-3 text-slate-400"/><input aria-label="Rechercher un filtre" placeholder="Rechercher un filtre…" value={query} onChange={e=>setQuery(e.target.value)} className={inputClass+' pl-9'}/></div><p className="text-[11px] text-slate-500 mb-4">Actuellement : {filteredResultsCount ?? count(filters)} résultats. Options : résultats après ajout ou retrait.</p></>}
  {active.length>0&&<div className={quick?'flex flex-wrap gap-1.5 items-center':'flex flex-wrap gap-1.5 items-center py-2'} aria-label="Dimensions actives">{active.map(item=><button type="button" key={item.key+item.value} aria-label={`Retirer ${item.dimension} ${item.value}`} onClick={()=>clear(item)} className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 text-xs">{item.label}<X size={12}/></button>)}{active.length>0&&onReset&&<button type="button" onClick={onReset} className="ml-2 text-xs text-slate-500 hover:text-emerald-500">Effacer</button>}</div>}
  {!quick&&<nav aria-label="Navigation des filtres" className="sticky top-0 z-20 flex flex-wrap gap-2 py-3 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-700">{groups.map(([title],i)=><button key={title} type="button" onClick={()=>document.getElementById(`${sectionId}-${i}`)?.scrollIntoView({block:'start',behavior:'smooth'})} className="rounded-full border border-slate-300 dark:border-slate-600 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-300">{['Profils','Marchés','Périodes','Sélection'][i]}</button>)}</nav>}
  {quick?<div className="col-span-full flex flex-wrap items-center gap-1.5 sm:gap-2">{quickGroups.filter(([,items])=>items.some(([, ,o])=>o.length)).map(([label,items])=><FilterPopover key={label} label={label}>{()=>items.map(renderField)}</FilterPopover>)}{quickLive&&<div className="ml-auto flex items-center">{quickLive}</div>}</div>:
   <div className="space-y-4">{groups.map(([title,items],groupIndex)=>{
    const visible=items.filter(([,label,opts])=>opts.length&&(!query||`${title} ${label} ${opts.flat().join(' ')}`.toLowerCase().includes(query.toLowerCase())));
    return visible.length?<section key={title} id={`${sectionId}-${groupIndex}`} className="scroll-mt-24 border-b border-slate-200 dark:border-slate-700 pb-6 pt-3"><h3 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">{React.createElement([Layers,BarChart3,Globe,Target][groupIndex],{size:18,className:['text-emerald-500','text-blue-500','text-purple-500','text-amber-500'][groupIndex]})}{title}</h3><div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">{visible.map(renderField)}{title==='Critères de sélection'&&isTickets&&<div className="grid grid-cols-2 gap-3">{[['minLegs','Jambes min.'],['maxLegs','Jambes max.'],['minLegsMatching','N jambes'],['minProbThreshold','Seuil probabilité']].filter(([key])=>key!=='minLegsMatching'||filters.legMatchMode==='CUSTOM').map(([key,label])=><label key={key} className="text-xs text-slate-400 space-y-1 block">{label}<input aria-label={label} type="number" min={key==='minProbThreshold'?0:1} max={key==='minProbThreshold'?1:undefined} step={key==='minProbThreshold'?0.05:1} value={filters[key]??''} onChange={e=>setFilters(prev=>({...prev,[key]:e.target.value===''?null:Number(e.target.value)}))} className={inputClass}/></label>)}<p className="col-span-2 text-[11px] text-slate-500">Le seuil utilise le minimum publié ; Classic conserve son repli historique sur la moyenne. ANY/N/ALL porte sur une même jambe, indépendamment de la composition.</p></div>}</div></section>:null;
   })}</div>}

  {!quick&&<p className="text-[11px] text-slate-500 mt-4">Compteurs : résultats après ajout ou retrait du critère. Dans chaque liste : OR ; entre dimensions : AND. Les disciplines obligatoires portent sur le ticket. Un zéro ne démontre pas une impossibilité de construction.</p>}
 </section>;
}
// Mount options only when their section is visible; closed native details still render children.
function LazyFilterSection({title,expanded=false,defaultOpen=false,primary=false,className,children}) {
 const [open,setOpen]=React.useState(defaultOpen);
 const visual=({'Profils et formats':[Layers,'text-emerald-500'],'Marchés et composition':[BarChart3,'text-blue-500'],'Périmètres et horaires':[Globe,'text-purple-500'],'Critères de sélection':[Target,'text-amber-500']})[title];
 const Icon=visual?.[0];
 return <details open={expanded||open} onToggle={e=>setOpen(e.currentTarget.open)} className={className}>
  <summary className={primary?"flex items-center justify-between cursor-pointer font-semibold text-sm list-none":"flex items-center justify-between list-none cursor-pointer text-xs text-slate-500 hover:text-emerald-400"}><span className="flex items-center gap-2">{Icon&&<Icon size={16} className={visual[1]}/>} {title}</span>{<ChevronDown size={15} className="text-slate-500"/>}</summary>
  {(expanded||open)&&<div className="mt-2">{children()}</div>}
 </details>;
}
function StatMarketPicker({filters,setFilters,count,quick=false}) {
 const apply=toggleStatMarket;
 const active=id=>{
  const chosen=filters.selectedStatMarkets||[];const m=STAT_MARKETS[id];
  return chosen.length?chosen.includes(id):(!(filters.statScopes||[]).length||filters.statScopes.includes(m.scope))&&(!(filters.statDisciplines||[]).length||filters.statDisciplines.includes(m.discipline));
 };
 const restricted=(filters.selectedStatMarkets||[]).length||(filters.statScopes||[]).length||(filters.statDisciplines||[]).length;
 return <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:col-span-2"><div className="flex items-center justify-between sm:col-span-2"><span className="text-[11px] uppercase tracking-wider font-bold text-slate-600 dark:text-slate-300">Marchés statistiques</span><button type="button" onClick={()=>setFilters(prev=>({...prev,selectedStatMarkets:[],statScopes:[],statDisciplines:[]}))} className="text-xs text-emerald-600 dark:text-emerald-400">Tous</button></div>
 {['TOTAL','TEAM'].map(scope=><fieldset key={scope} className={scope==='TOTAL'?'min-w-0 border-l-2 border-blue-500 pl-3':'min-w-0 border-l-2 border-violet-500 pl-3'}><legend className={scope==='TOTAL'?'text-xs text-blue-700 dark:text-blue-300 font-bold px-1':'text-xs text-violet-700 dark:text-violet-300 font-bold px-1'}>{scope==='TOTAL'?'Total Match':'Team Statistics'}</legend><div className="grid grid-cols-2 gap-1">{Object.keys(STAT_MARKETS).filter(id=>STAT_MARKETS[id].scope===scope).map(id=>{
 const m=STAT_MARKETS[id],selected=Boolean(restricted&&active(id)),n=<DeferredCount compute={()=>count(apply(filters,scope,m.discipline))}/>;
 return <button type="button" key={id} aria-label={`${scope==='TOTAL'?'Total':'Team'} ${STAT_DISCIPLINES[m.discipline]}`} aria-pressed={selected} onClick={()=>setFilters(prev=>apply(prev,scope,m.discipline))} className={'rounded-md px-2 py-2 sm:py-1 min-h-[40px] text-xs min-w-0 '+(quick?'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1.5 text-left ':'flex items-center justify-between gap-1 ')+(selected?'bg-emerald-100 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/60':'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300')}><span className={quick?"min-w-0 break-words leading-tight":"min-w-0 truncate"}>{STAT_DISCIPLINES[m.discipline]}</span><span className="shrink-0 text-[11px] font-semibold text-slate-600 dark:text-slate-300">{n}</span></button>})}</div><button type="button" onClick={()=>setFilters(prev=>apply(prev,scope))} className="text-[11px] text-slate-500 hover:text-emerald-500 mt-1">Basculer les quatre {scope==='TOTAL'?'Total':'Team'}</button></fieldset>)}
 </div>;
}
// Compute only visible counters, outside the interaction render. Each option is a
// separate idle task so a long list cannot monopolize the main thread.
function DeferredCount({compute}) {
 const ref=React.useRef(null);
 const [result,setResult]=React.useState(null);
 React.useEffect(()=>{
  let cancelled=false,task=null;
  const schedule=()=>{
   if(task!==null)return;
   const run=()=>{if(!cancelled)setResult({compute,value:compute()});};
   task=window.requestIdleCallback?window.requestIdleCallback(run):window.setTimeout(run,0);
  };
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){observer.disconnect();schedule();}
  });
  observer.observe(ref.current);
  return ()=>{cancelled=true;observer.disconnect();if(task!==null){if(window.cancelIdleCallback)window.cancelIdleCallback(task);else window.clearTimeout(task);}};
 },[compute]);
 const value=result?.compute===compute?result.value:null;
 return <span ref={ref} aria-busy={value===null}>{value===null?'…':value}</span>;
}
function FilterField({label,options,selected,onSelect,count,quick=false}) {
 const [query,setQuery]=React.useState('');
 const visible=options.filter(([id,name])=>`${id} ${name}`.toLowerCase().includes(query.toLowerCase()));
 return <fieldset className={label==='Profils TITANIUM'?'min-w-0 sm:col-span-2':'min-w-0'}><legend className="mb-2 text-[11px] uppercase tracking-wider font-bold text-slate-600 dark:text-slate-300">{label}</legend>
  {options.length>12&&<input aria-label={`Rechercher ${label}`} placeholder="Rechercher…" value={query} onChange={e=>setQuery(e.target.value)} className={inputClass+' mb-2'}/>}
  <div className={'grid gap-1.5 '+(options.length>12?'grid-cols-1 sm:grid-cols-2':'grid-cols-2')}>
   {visible.map(([id,name])=>{const checked=selected(id);const n=<DeferredCount compute={()=>count(id)}/>;return <button type="button" key={String(id)} aria-pressed={checked} title={`Résultats après ${checked?'retrait ou sélection':'sélection'}`} onClick={()=>onSelect(id)} className={'flex items-center gap-2 text-left rounded-lg px-2 sm:px-2 py-2 sm:py-1 min-h-[40px] text-xs transition-colors focus-visible:ring-2 focus-visible:ring-emerald-500 outline-none '+(checked?'bg-emerald-100 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-100 ring-1 ring-emerald-500/60':'bg-slate-100 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800')}><span className="flex-1">{name}</span><span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 font-mono">{n}</span>{checked&&<Check size={12}/>}</button>})}
  </div>
 </fieldset>;
}
function FilterPopover({label,children}) {
 const [open,setOpen]=React.useState(false),[top,setTop]=React.useState(160);const ref=React.useRef(null);
 React.useEffect(()=>{
  if(!open)return;const close=e=>{if(!ref.current?.contains(e.target))ref.current.open=false;};document.addEventListener('pointerdown',close);return()=>document.removeEventListener('pointerdown',close);
 },[open]);
 return <details ref={ref} onToggle={e=>{setOpen(e.currentTarget.open);setTop(Math.max(64,Math.min(e.currentTarget.getBoundingClientRect().bottom+8,window.innerHeight-350)));}} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();ref.current.open=false;ref.current.querySelector('summary').focus();}}} className="relative">
  <summary className="flex items-center justify-between gap-1 sm:gap-2 list-none cursor-pointer min-h-[40px] rounded-lg bg-slate-100 dark:bg-slate-800/70 px-2 sm:px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 focus-visible:ring-2 focus-visible:ring-emerald-500 outline-none"><span className="truncate">{label}</span><ChevronDown size={13} className="text-slate-400"/></summary>
  {open&&<div style={{'--filter-top':`${top}px`}} className={`fixed left-3 right-3 top-[var(--filter-top)] sm:absolute sm:top-full sm:left-0 sm:right-auto ${label==='Marchés'?'sm:w-[32rem]':'sm:w-96'} mt-2 max-h-[min(calc(100dvh-5rem),32rem)] overflow-y-auto z-40 rounded-xl bg-white dark:bg-slate-900 shadow-2xl p-3 space-y-3 ring-1 ring-slate-200 dark:ring-slate-800/80`}><p className="text-[10px] text-slate-500">Nombre après action sur le critère</p>{children()}</div>}
 </details>;
}

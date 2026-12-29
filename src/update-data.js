import {parseUpdate,sources} from './update-source.js?v=shared1';
const endpoint='https://mission-companion-bedford-updates.whateverfps.chatgpt.site/v1';
let personal='';
const shared=()=>window.__mcReadAccess?.();
export const signed=()=>!!personal;
export async function call(op,params={},key=personal||shared()){
 if(!key)throw Error('Lock and sign back in to reconnect to project updates.');
 const res=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
   signal:AbortSignal.timeout(op==='status'?12000:90000),
   headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...params,key,op})});
 const data=await res.json().catch(()=>({error:'Project service unavailable.'}));
 if(!res.ok||data.error){
  if(res.status===401&&personal===key)personal='';
  throw Error(data.error||'Could not reach project updates.');
 }
 return data;
}
export async function identify(key){
 if(!key){personal='';return call('status')}
 const state=await call('status',{},key);
 personal=key;return state;
}
const paths={rfi:'imports/user-procore-imports.json',submittal:'imports/user-procore-imports.json',p6:'schedules/bedford-p6-xer.json',plan:'schedules/contractor-lookahead-2026-12-16.json'};
export async function bundled(kind){
 const r=await fetch('./project-data/bedford/'+paths[kind],{cache:'no-cache'});
 if(!r.ok)throw Error('Missing base file for '+sources[kind]);
 return r.json();
}
export async function versionData(kind,heads){
 if(!heads[kind])return bundled(kind);
 const source=await call('read',{id:heads[kind]});
 if(kind!==source.kind)throw Error('Unexpected source type.');
 return parseUpdate(source).data;
}
let loading;
export function release(){
 return loading??=(async()=>{
  try{
   const state=await call('status',{light:true});
   const entries=await Promise.all(Object.keys(state.heads).map(async k=>[k,await versionData(k,state.heads)]));
   return {...state,sets:Object.fromEntries(entries)};
  }catch(error){
   return {error:error.message,version:null,heads:{},sets:{}};
  }
 })();
}
export function overlay(procore,sets){
 let {records,identityReview=[],stagedAt}=procore;
 for(const kind of ['rfi','submittal']){
  const update=sets[kind];if(!update)continue;
  records=[...records.filter(r=>r.recordType!==kind),...update.records];
  identityReview=[...identityReview.filter(r=>kind==='submittal'?/rfi/i.test(r.file):!/rfi/i.test(r.file)),...update.identityReview];
 }
 if(sets.rfi||sets.submittal)stagedAt='RFIs '+(sets.rfi?.stagedAt||stagedAt||'base')+' · Submittals '+(sets.submittal?.stagedAt||stagedAt||'base');
 return {records,identityReview,stagedAt};
}
export async function ownerData([procore,schedule,lookahead]){
 const r=await release();
 if(r.error)throw Error('Latest project version unavailable. Refresh to reconnect.');
 return [procore?overlay(procore,r.sets):null,r.sets.p6||schedule,r.sets.plan||lookahead];
}
export function watch(r){
 const alert=(message)=>{
  if(document.getElementById('mc-sync-alert'))return;
  const b=document.createElement('button');
  b.id='mc-sync-alert';b.textContent=message+' · Reload';
  b.style.cssText='position:fixed;inset:auto 12px 14px auto;max-width:90vw;z-index:1001;background:#75411c;color:white;padding:13px 18px;border-radius:10px;border:none;cursor:pointer;font:600 14px system-ui';
  b.onclick=()=>location.reload();document.body.append(b);
 };
 if(r.error){alert('Offline · Showing bundled and local records');return}
 let last=Date.now();
 const check=async()=>{
  if(document.hidden||Date.now()-last<30000)return;
  last=Date.now();
  try{
   const state=await call('status',{light:true},shared());
   if(state.version!==r.version)alert('Project version '+state.version+' is available');
  }catch{alert('Unable to check for newer data')}
 };
 setInterval(check,90000);window.addEventListener('focus',check);
}

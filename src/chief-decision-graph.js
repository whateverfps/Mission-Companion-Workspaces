import {day,label} from './schedule-dates.js';
import {p6ActivityRelationships} from './p6-schedule-model.js';

const words=s=>new Set(String(s||'').toLowerCase().match(/[a-z]{4,}/g)||[]);
const common=new Set(['building','work','construction','project','activity','planned','install','installation','start','finish','final','area']);
const meaningful=s=>[...words(s)].filter(x=>!common.has(x));
const overlap=(a,b)=>{const x=meaningful(a),y=words(b);return x.length?x.filter(t=>y.has(t)).length/x.length:0};
export function buildDecisionGraph({schedule,contractor=[],activities=[],question='',from='',end=''}){
 const nodes=[],edges=[],findings=[];
 const add=(id,type,title,source)=>{if(!nodes.some(n=>n.id===id))nodes.push({id,type,title,source});return id};
 const matched=activities.filter(t=>!(/abatement|barrier|excavat|demolition|ductbank/i.test(question))||overlap(question,t.name)>0);
 const p6=matched.length?matched:activities;
 for(const t of p6){
  const id=add('p6:'+t.id,'planned-activity',t.name,{kind:'task',id:t.id});
  for(const rel of p6ActivityRelationships(schedule,t.id).predecessors){
   if(!rel.activity)continue;
   const pid=add('p6:'+rel.activity.id,'predecessor',rel.activity.name,{kind:'task',id:rel.activity.id});
   edges.push({from:pid,to:id,type:'p6-predecessor',basis:'P6 relationship '+(rel.type||'unspecified'),verification:'actual completion not established'});
  }
 }
 for(const c of contractor){
  const id=add('lookahead:'+String(c.row||nodes.length),'contractor-plan',c.name,{kind:'lookahead',id:String(c.row||'')});
  const candidates=p6.filter(t=>overlap(c.name,t.name)>=0.7&&overlap(t.name,c.name)>=0.5);
  // Similar descriptions do not prove identical scope; never create a dependency edge.
  if(candidates.length)findings.push({kind:'possible-correspondence',lookahead:id,p6:candidates.map(t=>t.id),status:'unverified',reason:'Similar activity descriptions; no verified crosswalk'});
 }
 if(p6.length&&contractor.length&&!findings.length)findings.push({kind:'unmapped-sources',status:'unverified',reason:'P6 and contractor lookahead have no verified activity crosswalk'});
 const dated=contractor.filter(c=>day(c.start)&&day(c.finish)&&day(c.start)<=end&&day(c.finish)>=from);
 if(dated.length)findings.push({kind:'planned-work',status:'documented-plan',reason:`${dated.length} contractor activities overlap ${label(from)}–${label(end)}; field status not established`});
 return {nodes,edges,findings,gate:{state:'not-established',reason:'No verified approval and field completion evidence tied to this work',confirmedBlockers:0,unverifiedDependencies:edges.length}};
}

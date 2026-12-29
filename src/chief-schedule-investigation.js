import {day,label,shiftDate} from './schedule-dates.js';
import {p6Area,areaName} from './p6-schedule-model.js';
import {findScheduleSubmittalLinks} from './chief-schedule-submittal-links.js?v=local-review-1';
import {identifyWorkPrerequisites} from './chief-work-prerequisites.js?v=local-review-1';
import {explicitBuildings,matchesBuilding} from './building-source-scope.js';
import {submittalRows,referencedSheets,specKey} from './project-records-view.js';
import {effectiveRecord} from './structured-records.js';

const live=t=>!t.actualFinish&&!/^(completed?|finished|closed)$/i.test(t.status);
const inWindow=(t,start,end)=>Boolean(day(t.start||t.finish)) && day(t.start||t.finish)<=end &&
  day(t.finish||t.start)>=start && day(t.finish||t.start)>=day(t.start||t.finish);
const date=t=>label(t.start||t.finish);
const text=r=>[r.title,r.data?.description,r.data?.specificationSection].filter(Boolean).join(' ');
const areaOf=t=>/^utility ductbank$/i.test(t.building)?'SITE':String(t.building||'').toUpperCase();
const coded=r=>explicitBuildings(r.data?.location||r.location);
const scopeOf=r=>coded(r).length?coded(r):explicitBuildings(r.title);
const matches=(area,locations)=>!!area && !!locations.length && matchesBuilding(locations,area);

// Report only stored link types. Adjacent dates alone cannot prove a dependency.
export function acceptanceLogic(schedule,final,install,taskRef){
  const info=[];
  const successors=(schedule?.relationships||[]).filter(r=>r.predecessor===final.id && r.type==='PR_FS');
  const sameArea=(schedule?.activities||[]).filter(t=>p6Area(t)===p6Area(final));
  const milestone=sameArea.find(t=>/^Building Acceptance\b/i.test(t.name)&&/FinMile|finish milestone/i.test(t.activityType)&&day(t.finish)&&successors.some(r=>r.successor===t.id));
  if(install) {
    const explicit=successors.some(r=>r.successor===install.id);
    info.push((explicit?'P6 uses a finish-to-start link from that acceptance activity to switch installation on ':'P6 separately shows switch installation on ')+date(install)+'.');
    taskRef(install);
  }
  if(milestone) {
    info.push('The linked Building Acceptance milestone is '+label(milestone.finish)+' ('+milestone.id+').'+(/inspection/i.test(final.wbs)?' The earlier activity belongs to '+final.wbs+'.':''));
    taskRef(milestone);
  }
  return info.join(' ');
}


export function dateConflicts({entries,tasks,today,model,name,q,add,taskRef,lines,done,area,explain}){
  const until=shiftDate(today,20);
  const groups=new Map();
  for(const row of entries) {
    const id=areaOf(row);
    if(!id)continue;
    if(!groups.has(id))groups.set(id,[]);
    groups.get(id).push(row);
  }
  const facts=[];
  let issue=false;
  if(area&&!groups.has(area))groups.set(area,[]);
  const acceptanceOnly=/acceptance|accept(ed)? before|switch install/.test(q);
  const sequenceOnly=/aha|hazard analys|barrier/.test(q)&&!acceptanceOnly;
  for(const [id,activities] of groups) {
    const location=areaName(id)||id;
    const planRef=()=>add('plan',id,location+' plan');
    if(!acceptanceOnly)for(const check of identifyWorkPrerequisites({activities,from:today,end:until})){
      if(check.status!=='planning-date-conflict')continue;
      const after=check.sourceCandidates.find(c=>c.finish>check.target.start);
      if(!after)continue;
      issue=true;
      facts.push('**'+location+' · Check the sequence** — '+check.target.name+' is planned for '+label(check.target.start)+' (row '+check.target.row+'). '+after.name+' runs through '+label(after.finish)+' (row '+after.row+'). Verify the actual submission, acceptance or completion date.');
      planRef();
    }
    if(sequenceOnly)continue;
    const local=tasks.filter(t=>p6Area(t)===id);
    for(const final of local.filter(t=>/^VA Final Acceptance\b|^Final Acceptance\b/i.test(t.name)&&t.finish)){
      const work=activities.filter(t=>inWindow(t,today,until)&&day(t.finish)>day(final.finish)&&
        /\b(abatement|demolition|demo|excavation|build[- ]out|install(?:ation)?)\b/i.test(t.name)&&
        !/\b(submit\w*|review|notice|meeting|approval|aha|permit|assessment|plan|make safe)\b/i.test(t.name));
      const install=local.find(t=>/^VA Install Switch\b/i.test(t.name)&&day(t.start)>day(final.finish)&&inWindow(t,today,until));
      if(!work.length&&!(acceptanceOnly&&install))continue;
      const parts=['**'+location+' · Acceptance** — P6 '+final.id+' shows final acceptance on '+label(final.finish)+'.'];
      if(work.length){
        issue=true;
        for(const t of work.slice(0,3))parts.push('Contractor row '+t.row+' shows '+t.name.replace(/^(?:start|begin) /i,'')+' through '+label(t.finish)+'.');
        if(work.some(t=>/abatement/i.test(t.name))){
          const related=local.filter(t=>/^(?:asbestos|lead) abatement\b/i.test(t.name)&&day(t.finish)&&day(t.finish)<day(final.finish)).sort((a,b)=>day(a.finish).localeCompare(day(b.finish)));
          if(related.length){
            parts.push('P6 places '+related.length+' abatement activities earlier, with the last planned finish on '+label(related.at(-1).finish)+'. Confirm whether the contractor row covers those rooms.');
            related.slice(-3).forEach(taskRef);
          }
        }
        planRef();
      }
      taskRef(final);
      parts.push(acceptanceLogic(model.p6Schedule,final,install,taskRef));
      facts.push(parts.join(' '));
    }
  }
  lines.push('**'+name+' · Schedule comparison**');
  if(facts.length) {
    if(explain)lines.push('I compared the dated contractor rows with each other and with acceptance milestones for the same building. The plans have different reporting dates. Confirm the current sequence before drawing conclusions.');
    lines.push(...facts,issue?'The dates conflict if these activities share the same scope. The files do not establish the cause or actual progress.':'A scheduled successor alone does not establish a conflict. Confirm what each acceptance activity covers.',
      'Ask the scheduler for the current P6 update, the acceptance scope and the predecessor links to the work shown above.');
  }else{
    lines.push('I found no matching date conflict in the available comparison. This check covers work preparation, final acceptance and switch installation. Unlinked dates still need confirmation.');
  }
  lines.push('P6 data date '+label(model.p6Schedule?.summary?.projectDataDate)+' · Contractor plan '+label(model.contractorLookahead?.documentDate)+' · Window '+label(today)+' – '+label(until)+'.');
  return done(null,{investigation:'conflicts',investigationQuestion:q});
}

// Only an exact ID or unique activity name can establish a direct schedule link.
// A scoped trade match suggests a question for the scheduler, never a blocker.
const trades=[
  [/\brebar\b|reinforcing steel/i,/\b(?:concrete|conc\.?)\s+(?:wall|footing|slab|pier|foundation)|\brebar\b/i,'reinforcing steel and concrete work'],
  [/\bducts?\b|ductwork/i,/\bductwork\b|\bhvac ducts?\b/i,'ductwork'],
  [/\bdampers?\b/i,/\bdampers?\b/i,'dampers'],
  [/\b(?:xfmr|transformers?)\b/i,/\b(?:xfmr|transformers?)\b/i,'transformers'],
  [/\bfire[- ]?stop/i,/\bfire[- ]?stop/i,'firestopping'],
  [/\b(?:lead|asbestos) abatement\b/i,/\babatement\b/i,'abatement'],
  [/\bbarrier plan\b/i,/\binstall\w* .{0,25}barrier/i,'barrier installation']
];
function traceRecord(r,ctx) {
  const {model,recordRef,sheetRef,specRef,lines,area}=ctx;
  const sheets=referencedSheets(r.record,model.drawings?.records||[]);
  const section=r.data?.specificationSection;
  const spec=section&&model.specificationManual?.find(s=>s.sourcePageAudit==='verified-heading'&&specKey(s.sectionNumber)===specKey(section));
  const cited=sheets.filter(s=>!area||String(s.buildingId).toUpperCase()===area);
  const numbers=new Set(cited.map(s=>s.sheetNumber));
  for(const link of (model.chiefLinks||[]).filter(l=>l.origin==='pdf-citation'&&numbers.has(l.sheetNumber)&&spec&&specKey(l.sectionNumber)===specKey(spec.sectionNumber)).slice(0,2)){
    lines.push('Sheet '+link.sheetNumber+' names the same section as this submittal ('+spec.sectionNumber+'). Check the detail and submitted scope together.');
    sheetRef(link);specRef(spec);
  }
  if(!cited.length)return;
  for(const rf of ctx.rfis.filter(x=>x.open&&!x.unknownStatus)){
    const same=referencedSheets(rf.record,cited);
    if(!same.length)continue;
    lines.push('Open RFI '+rf.number+' references '+same[0].sheetNumber+' too. Check whether its question changes this detail.');
    recordRef(rf);sheetRef(same[0]);
  }
}
export function impactReview(ctx){
  const {model,all,q,tasks,today,w,name,rfis,subs,lines,done,recordRef,taskRef}=ctx;
  const weekday=(new Date(today+'T12:00Z').getUTCDay()+6)%7;
  const nextWeek=/\bnext week\b/.test(q);
  const from=nextWeek?shiftDate(today,7-weekday):today;
  const until=shiftDate(from,nextWeek?6:/\bthis week\b/.test(q)?6-weekday:/\btoday\b/.test(q)?0:20);
  const active=tasks.filter(t=>live(t)&&inWindow(t,from,until)).sort((a,b)=>day(a.start).localeCompare(day(b.start)));
  const {linked,unverified}=findScheduleSubmittalLinks({records:all,schedule:model.p6Schedule,workspace:w});
  const explicit=new Map(linked.map(l=>[l.recordId,l]));
  const byId=new Map(tasks.map(t=>[t.id,t]));
  const candidates=w?submittalRows(all).filter(r=>{
    const locations=coded(r);
    if(locations.length&&!matches(ctx.area,locations))return false;
    return subs.some(s=>s.record.recordId===r.record.recordId)||explicit.has(r.record.recordId);
  }):subs;
  const kind=/\brfis?\b/.test(q)?(/\bsubmittals?\b/.test(q)?'both':'rfi'):'submittal';
  const status=/overdue|past due|\blate\b/.test(q)?'overdue':'open';
  const pool=[...(kind==='rfi'?[]:candidates),...(kind==='submittal'?[]:rfis)].filter(r=>r.open&&!r.unknownStatus&&
    (status==='open'||(r.due&&r.due<today)));
  const rows=pool.filter(r=>!r.ambiguous).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
  const groups={direct:[],possible:[],outside:[],unresolved:[]};
  for(const row of rows){
    const id=row.record.recordId;
    const data=effectiveRecord(row.record).effective;
    const value=String(data.scheduleTask||'').trim();
    const ref=explicit.get(id);
    const raw=value&&model.p6Schedule?.activities?.filter(t=>t.id===value);
    const task=ref?byId.get(ref.activityId):raw?.length===1&&tasks.includes(raw[0])&&row.record.recordType==='rfi'?raw[0]:null;
    const scope=scopeOf(row);
    if(task&&(!scope.length||matches(p6Area(task),scope))){
      if(active.includes(task))groups.direct.push({row,task,basis:ref?.linkBasis||'exact activity ID'});
      else if(!live(task)||day(task.start||task.finish))groups.outside.push({row,task});
      else groups.unresolved.push({row,basis:'linked dates unavailable'});
      continue;
    }
    if(value){
      groups.unresolved.push({row,basis:unverified.find(x=>x.recordId===id)?.reason||'check activity ID or building scope'});
      continue;
    }
    const trade=trades.find(([pattern])=>pattern.test(text(row)));
    const hits=trade?active.filter(t=>matches(p6Area(t),scope)&&trade[1].test(t.name)):[];
    const hit=hits[0];
    if(hit)groups.possible.push({row,task:hit,basis:trade[2],others:hits.slice(1,4)});
    else groups.unresolved.push({row,basis:'no activity reference'});
  }
  const noun=kind==='both'?'records':kind==='rfi'?'RFIs':'submittals';
  lines.push('**'+name+' · '+rows.length+' '+status+' '+noun+'** · '+label(from)+' – '+label(until),
    '**'+groups.direct.length+' direct matches** · '+groups.possible.length+' possible · '+groups.outside.length+' completed or outside the window · '+groups.unresolved.length+' unresolved.');
  if(ctx.explain)lines.push('I checked each current record for a unique P6 reference, an unfinished activity and dates in the window. A trade match in the same building is a lead to investigate.');
  if(ctx.owners){
    const totals=new Map();
    for(const row of rows){
      const name=row.ownerLabel||row.owner||'Unassigned';
      totals.set(name,(totals.get(name)||0)+1);
    }
    if(totals.size)lines.push('**Current register holders** · '+[...totals].map(([owner,n])=>owner+' ('+n+')').join(' · ')+'. Assignment alone does not establish responsibility for a delay.');
  }
  if(!model.p6Schedule?.activities?.length)lines.push('P6 is unavailable. Schedule impact cannot be evaluated.');
  if(!rows.length)lines.push('No qualifying records were verified in this scope. Check the import and building assignments.');
  if(pool.length!==rows.length)lines.push((pool.length-rows.length)+' rows with ambiguous revisions excluded.');
  const describe=r=>(r.record.recordType==='rfi'?'RFI ':'')+r.number+' · '+r.title+(r.due?' · due '+label(r.due):'');
  for(const [key,list] of Object.entries(groups)){
    if(!list.length)continue;
    lines.push('### '+({direct:'Direct activity links',possible:'Possible links to check',outside:'Outside this review',unresolved:'No verified activity match'})[key]);
    for(const {row,task,basis,others} of list.slice(0,8)){
      recordRef(row);
      let detail=describe(row);
      if(task){detail+=' → '+task.id+' · '+task.name+' ('+date(task)+')';taskRef(task);}
      if(others?.length)for(const extra of others){detail+=' · also '+extra.id+' '+extra.name; taskRef(extra);}
      if(ctx.owners)detail+=' · '+(row.ownerLabel||row.owner||'Unassigned');
      if(basis)detail+=' · '+basis;
      lines.push('- '+detail);
      if(key==='possible')lines.push('Shared building and related work only. Ask the scheduler to confirm the work package and required approval date.');
      if(key==='direct'||key==='possible')traceRecord(row,ctx);
    }
    if(list.length>8)lines.push('Showing 8 of '+list.length+'.');
  }
  lines.push('An overdue review alone does not establish delay. Request the affected activity ID, latest disposition and required-on-site date before assigning an impact.');
  return done(null,{investigation:'impact',investigationQuestion:'Which '+status+' '+(kind==='both'?'RFIs and submittals':noun)+' affect '+(nextWeek?'next week':/this week/.test(q)?'this week':/today/.test(q)?'today':'the next three weeks')+'?'});
}

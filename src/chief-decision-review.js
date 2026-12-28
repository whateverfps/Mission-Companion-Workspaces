import {proposedStartSequence,workTopic,isPreparation} from './chief-start-sequence.js?v=local-review-1';
import {buildStartDecisionBrief,startChecks} from './chief-decision-brief.js?v=local-review-1';
import {findScheduleSubmittalLinks} from './chief-schedule-submittal-links.js?v=local-review-1';
import {assessApprovalEvidence} from './chief-approval-evidence.js?v=local-review-1';
import {findAbatementClauses} from './chief-contract-clause-check.js?v=local-review-1';
import {identifyWorkPrerequisites} from './chief-work-prerequisites.js?v=local-review-1';
import {buildDecisionGraph} from './chief-decision-graph.js';
import {day,label,shiftDate,projectToday} from './schedule-dates.js';
import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
import {rfiRows,submittalRows} from './project-records-view.js';
import {effectiveRecord} from './structured-records.js';
import {explicitScope} from './workspace-rfi-links.js';
import {matchesBuilding} from './building-source-scope.js';

function asksForStart(question){
 return /\b(?:can|may|should|could|ready to|clear to|authorized to|allowed to)\b.{0,90}\b(?:start|begin|proceed|commence|mobiliz)/i.test(question)
  || /\b(?:what|which|anything)\b.{0,70}\b(?:preventing|blocking|holding up|stopping|delaying|before|prior to)\b.{0,90}\b(?:start|begin|proceed|commence|abatement|work|mobiliz)/i.test(question)
  || /\b(?:blockers?|constraints?|prerequisites?|readiness)\b.{0,60}\b(?:start|begin|abatement|work|building)/i.test(question)
  || /\b(?:is|are)\b.{0,90}\b(?:ready|clear|approved|authorized|allowed|safe)\b.{0,50}\b(?:work|abatement|start|begin|proceed|commence)/i.test(question)
  || /\b(?:building|bldg)\s*\d+\w?\s+(?:ready|readiness|blockers?)\b/i.test(question);
}

function reviewWindow(question,today){
 const weekday=(new Date(today+'T12:00Z').getUTCDay()+6)%7;
 const first=shiftDate(today,-weekday);
 const named=question.match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(20\d{2}))?\b/i);
 const numeric=question.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(20\d{2}|\d{2}))?\b/);
 if(named||numeric){
  const month=named?1+'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(named[1].toLowerCase()):+numeric[1];
  const [, ,date,year]=named||numeric;
  const suffix='-'+String(month).padStart(2,'0')+'-'+date.padStart(2,'0');
  const thisYear=+today.slice(0,4);
  const from=String(year?year.padStart(4,'20'):thisYear+Number(thisYear+suffix<today))+suffix;
  if(!Number.isFinite(Date.parse(from))||shiftDate(from,0)!==from)return null;
  return {from,end:/week of/i.test(question)?shiftDate(from,6):from};
 }
 const iso=question.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
 if(iso&&Number.isFinite(Date.parse(iso))&&shiftDate(iso,0)===iso)return {from:iso,end:/week of/i.test(question)?shiftDate(iso,6):iso};
 if(iso)return null;
 if(/\btomorrow\b/i.test(question))return {from:shiftDate(today,1),end:shiftDate(today,1)};
 if(/\bnext week\b/i.test(question))return {from:shiftDate(first,7),end:shiftDate(first,13)};
 if(/\bthis week\b/i.test(question))return {from:today,end:shiftDate(first,6)};
 return {from:today,end:shiftDate(today,/\b(?:3|three)[ -]weeks?\b/i.test(question)?20:/\btoday\b/i.test(question)?0:6)};
}

export function reviewStartDecision({question,workspace,schedule,records=[],today=projectToday(),lookahead,specifications=[]}){
 if(!workspace||!asksForStart(question))return null;
 const scope=String(workspace.buildingId||workspace.id.replace(/^building-/,'')).toUpperCase();
 const window=reviewWindow(question,today);
 if(!window)return {content:'That date is invalid. Give a calendar date such as 2027-01-04.',chiefSources:[],chiefFocus:{workspace:workspace.id},chiefScope:workspace.name};
 const {from,end}=window;
 const topic=workTopic(question);
 const decisionTopic=topic?.label||'planned construction work';
 const matches=t=>(!topic||topic.test(t.name))&&!isPreparation(t.name);
 const byDate=(a,b)=>day(a.start).localeCompare(day(b.start));
 const tasks=scheduleWorkspaceActivities(workspace,schedule?.activities||[]);
 const selected=tasks.filter(t=>day(t.start)>=from&&day(t.start)<=end&&matches(t)).sort(byDate);
 const activities=(lookahead?.activities||[]).filter(t=>String(t.building||'').toUpperCase()===scope);
 const contractor=activities.filter(t=>day(t.start)&&day(t.start)<=end&&day(t.finish)>=from&&matches(t)).sort(byDate);
 const sequence=topic?[]:proposedStartSequence({activities,building:scope,from,end,question}).ordered;
 const graph=buildDecisionGraph({schedule,contractor,activities:selected,question,from,end});
 const predecessors=graph.edges.map(e=>({
  id:e.from.slice(3),name:graph.nodes.find(n=>n.id===e.from)?.title,target:e.to.slice(3),type:e.basis
 }));
 const checks=identifyWorkPrerequisites({activities,question,from,end}).filter(c=>matches(c.target));
 const clauses=findAbatementClauses(specifications,question);
 const approvals=topic?assessApprovalEvidence({records,building:scope,work:question}):[];
 const taskLinks=findScheduleSubmittalLinks({records,schedule,workspace});
 const ids=new Set(selected.map(t=>t.id));
 const links=taskLinks.linked.filter(l=>ids.has(l.activityId));
 const openSub=submittalRows(records,workspace).filter(r=>r.open||r.revise);
 const openRfi=rfiRows(records,workspace,'all','',today).filter(r=>{
  const location=explicitScope(r.location);
  return /^(open|pending|in review|under review)$/i.test(r.status)&&(!location.length||matchesBuilding(location,scope));
 });
 const relatedRfi=openRfi.filter(r=>{
  const d=effectiveRecord(r.record).effective;
  return ids.has(d.scheduleTask)||topic?.test([r.title,d.question].join(' '));
 });
 const actions=startChecks({links,approvals,checks,relatedRfi,predecessors,topic:decisionTopic,selected,contractor});
 const brief=buildStartDecisionBrief({workspace,from:label(from),end:label(end),selected,contractor,clauses,scheduleDate:label(schedule?.summary?.projectDataDate),lookaheadDate:label(lookahead?.documentDate),topic:decisionTopic,actions,sequence});
 const refs=[];
 function add(kind,id,title,page){
  if(id&&!refs.some(r=>r.kind===kind&&r.id===id))refs.push({kind,id,title,page});
 }
 if(contractor.length||sequence.length||checks.length)add('plan',scope,'Contractor plan');
 for(const l of links.slice(0,3))add('record',l.recordId,'Submittal '+l.number);
 for(const r of relatedRfi.slice(0,3))add('record',r.recordId,'RFI '+r.number);
 for(const a of approvals.filter(a=>a.workLink!=='unverified').slice(0,3))add('record',a.recordId,'Submittal '+a.number);
 for(const t of selected.slice(0,3))add('task',t.id,t.id);
 for(const p of predecessors.slice(0,2))add('task',p.id,p.id);
 for(const c of clauses)add('spec',c.section,'§'+c.section,c.sourcePage);
 const lines=[brief];
 if(/\b(?:full|detailed|details|show (?:all|the) evidence|explain in depth)\b/i.test(question)){
  lines.push('**Decision graph**',`${graph.edges.length} P6 predecessor links. ${links.length} submittal references to these starts. ${relatedRfi.length} potentially relevant open RFIs. Verify each dependency before assigning impact.`);
  for(const p of predecessors.slice(0,6))lines.push(`- ${p.id} · ${p.name} → ${p.target} · ${p.type}`);
  for(const l of links.slice(0,6))lines.push(`- Submittal ${l.number} rev ${l.revision||'unknown'} · ${l.status||'status unknown'} → ${l.activityId} · ${l.linkBasis}`);
  for(const c of checks.slice(0,6))lines.push(`- ${c.target.name} · ${c.question} ${c.description}`);
  for(const c of clauses)lines.push(`- §${c.section} · “${c.exactText}”`);
  lines.push(...actions.slice(4).map(x=>'- '+x));
  if(taskLinks.unverified.length)lines.push(`${taskLinks.unverified.length} schedule references could not be uniquely resolved in this workspace.`);
  lines.push('**Practical next step**','Ask the contractor to match the proposed work to the current P6 activity and provide the signed approval and field records for the checks above.');
 }
 const evidence={
  p6Starts:selected.length,contractorActivities:contractor.length,openRfis:openRfi.length,openSubmittals:openSub.length,
  linkedSubmittals:links.map(({number,revision,status,activityId})=>({number,revision,status,activityId})).slice(0,8),
  candidateSubmittals:approvals.map(({number,revision,status,workLink})=>({number,revision,status,workLink})).slice(0,8),
  unmatchedScheduleReferences:taskLinks.unverified.length,actions:actions.slice(0,4),from,end
 };
 const decisionScope=workspace.name||'Building '+scope;
 return {content:lines.join('\n'),chiefSources:refs.slice(0,15),chiefFocus:{workspace:workspace.id,decisionQuestion:question,decisionTopic,decisionScope,decisionEvidence:evidence},chiefScope:decisionScope};
}

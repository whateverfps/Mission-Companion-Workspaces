import {proposedStartSequence} from './chief-start-sequence.js';
import {buildStartDecisionBrief} from './chief-decision-brief.js';
import {findScheduleSubmittalLinks} from './chief-schedule-submittal-links.js';
import {assessApprovalEvidence} from './chief-approval-evidence.js?v=approval-revisions-20261228';
import {findAbatementClauses} from './chief-contract-clause-check.js';
import {identifyWorkPrerequisites} from './chief-work-prerequisites.js';
import {buildDecisionGraph} from './chief-decision-graph.js';
import {day,label,shiftDate} from './schedule-dates.js';
import {scheduleWorkspaceActivities,p6ActivityRelationships} from './p6-schedule-model.js';
import {rfiRows,submittalRows} from './project-records-view.js';

// This is a bounded decision review, not a substitute for a reasoning model.
// Evidence is limited to direct schedule/record facts; keyword-adjacent specs
// and drawings cannot be used to claim an authorization.
export function reviewStartDecision({question,workspace,schedule,records=[],today,lookahead,specifications=[]}){
 if(!workspace||!(/\b(?:can|may|should|could)\b.{0,90}\b(?:start|begin|proceed|commence|mobiliz)/i.test(question)||/\b(?:is|are)\b.{0,90}\b(?:ready|clear|approved|authorized|allowed|safe)\b.{0,50}\b(?:start|begin|proceed|commence|work|abatement)/i.test(question)||/\b(?:what(?:'s| is)?|which|anything)\b.{0,60}\b(?:preventing|blocking|holding up|stopping|delaying)\b.{0,90}\b(?:start|begin|proceed|commence|abatement|work)/i.test(question)||/\b(?:blockers?|constraints?|prerequisites?)\b.{0,60}\b(?:start|begin|abatement|work)/i.test(question)))return null;
 const scope=String(workspace.buildingId||workspace.id.replace(/^building-/,'')).toUpperCase();
 const tasks=scheduleWorkspaceActivities(workspace,schedule?.activities||[]);
 const end=shiftDate(today,/next week/i.test(question)?13:6);
 const from=/next week/i.test(question)?shiftDate(today,7):today;
 const activity=tasks.filter(t=>day(t.start)&&day(t.start)>=from&&day(t.start)<=end).sort((a,b)=>day(a.start).localeCompare(day(b.start)));
 const topic=/\b(?:abatement|asbestos|lead)\b/i.test(question)?/abatement|asbestos|lead/i:/\bbarrier\b/i.test(question)?/barrier/i:null;
 const matching=activity.filter(t=>topic?topic.test(t.name):true);
 const selected=topic?matching:activity;
 const contractor=(lookahead?.activities||[]).filter(t=>String(t.building||'').toUpperCase()===scope&&day(t.start)&&day(t.finish)&&day(t.start)<=end&&day(t.finish)>=from).sort((a,b)=>day(a.start).localeCompare(day(b.start)));
 const proposed=proposedStartSequence({activities:lookahead?.activities||[],building:scope,from,end,question});
 const topicContractor=topic?contractor.filter(t=>topic.test(t.name)):contractor;
 const decisionContractor=topicContractor.length?topicContractor:proposed.ordered;
 const openRfi=rfiRows(records,workspace,'all','',today).filter(r=>r.open);
 const openSub=submittalRows(records,workspace).filter(r=>r.open||r.revise);
 const graph=buildDecisionGraph({schedule,contractor:decisionContractor,activities:selected,question,from,end});
 const candidateChecks=identifyWorkPrerequisites({activities:(lookahead?.activities||[]).filter(t=>String(t.building||'').toUpperCase()===scope),question,from,end}).filter(c=>!topic||topic.test(c.target.name));
 const lines=[`**${workspace.name||'Building '+scope} · Start decision review**`,
 '**Conclusion: The imported records do not establish authorization to start.** A planned activity date, a related specification, or a submitted document is not proof of approval or site readiness.',
 `**Scheduled evidence:** P6 data date ${label(schedule?.summary?.projectDataDate)}; ${selected.length} P6 activity starts in ${label(from)} – ${label(end)}. Contractor lookahead dated ${label(lookahead?.documentDate)} contains ${contractor.length} overlapping building rows. These sources are not equivalent and may conflict. Field completion is unverified.`];
 lines.push(`**Decision graph:** ${graph.nodes.length} source-linked activity nodes, ${graph.edges.length} P6 predecessor relationships; ${graph.gate.confirmedBlockers} confirmed blockers, ${graph.gate.unverifiedDependencies} predecessor completions unverified. This is not an approval determination.`);
 if(graph.findings.some(f=>f.kind==='unmapped-sources'))lines.push('**Source conflict:** No verified crosswalk connects the contractor work to these P6 activities. Do not interpret the P6 closeout dates as evidence that the contractor abatement or barrier work is complete.');
 if(topicContractor.length){lines.push('**Contractor planned work for the requested topic (separate from P6):**');for(const t of topicContractor.slice(0,6))lines.push(`- ${t.name} · ${label(t.start)} to ${label(t.finish)} · lookahead row ${t.row||'unknown'}`)}
 if(candidateChecks.length){
  lines.push('**Work-specific planning checks (not yet verified contract requirements):**');
  for(const check of candidateChecks.slice(0,6)){
   lines.push(`- ${check.target.name}: ${check.question} ${check.description}`);
   if(check.sourceCandidates.length)lines.push('  - Lookahead candidates: '+check.sourceCandidates.slice(0,3).map(c=>`${c.name} (row ${c.row||'unknown'}, ${label(c.start)}–${label(c.finish)})`).join('; '));
  }
  if(candidateChecks.length>6)lines.push(`${candidateChecks.length-6} additional candidate checks not shown.`);
 }
 const refs=[];
 const clauses=findAbatementClauses(specifications,question);
 if(clauses.length){
  lines.push('**Exact specification passages (method applicability not established):**');
  for(const clause of clauses){
   refs.push({kind:'spec',id:clause.section,title:`§${clause.section} ¶${clause.paragraph}`,page:clause.sourcePage});
   lines.push(`- §${clause.section} ¶${clause.paragraph} (${clause.method}): “${clause.exactText}”`);
   lines.push('  - '+clause.note+' Source page '+(clause.sourcePage||'unverified')+'; page audit '+clause.sourcePageAudit+'.');
  }
  lines.push('**Do not apply the 14-day period to the abatement start date.** The cited trigger is the pre-start meeting, and its date must be established separately.');
 }
 for(const t of selected.slice(0,4)){
   lines.push(`- P6 ${t.id} · ${t.name} · planned ${label(t.start)}${day(t.finish)?' to '+label(t.finish):''}`);
   refs.push({kind:'task',id:t.id,title:t.id});
   const pred=p6ActivityRelationships(schedule,t.id).predecessors;
   if(pred.length){
     lines.push(`  - ${pred.length} P6 predecessor relationships; their actual completion is not verified here.`);
     for(const {activity:a,type} of pred.slice(0,2))if(a){lines.push(`  - Predecessor ${a.id} · ${a.name} · ${type||'link type not reported'}`);refs.push({kind:'task',id:a.id,title:a.id})}
   }
 }
 const approvals=assessApprovalEvidence({records,building:scope,work:question+' '+topicContractor.map(t=>t.name).join(' ')});
 if(approvals.length){
  lines.push('**Candidate submittal approval evidence (imported register, not authorization):**');
  for(const item of approvals.slice(0,5)){
   lines.push(`- ${item.number||item.recordId} · ${item.title} · Rev ${item.revision||"unreported"} · status ${item.status} · ${item.scope} · work link ${item.workLink}. ${item.conclusion}`);
   refs.push({kind:'record',id:item.recordId,title:item.number||item.recordId});
  }
  if(approvals.length>5)lines.push(`${approvals.length-5} additional candidate records not shown.`);
 }else lines.push('**Approval evidence:** No candidate submittal found in the imported register using the building, work description, or related topic. This does not establish that an approval is absent.');
 const taskLinks=findScheduleSubmittalLinks({records,schedule,workspace});
 const relevantLinks=topic?taskLinks.linked.filter(link=>topic.test(link.activityName)):taskLinks.linked;
 if(relevantLinks.length){
  lines.push('**Explicit submittal-to-P6 links for the requested work (not confirmed schedule blockers):**');
  for(const link of relevantLinks.slice(0,6)){
   lines.push(`- Submittal ${link.number} rev ${link.revision||'unreported'} · ${link.status||'status unknown'} → P6 ${link.activityId} · ${link.activityName}. Link basis: ${link.linkBasis}; verify approval and whether this submittal is required for that activity.`);
   refs.push({kind:'record',id:link.recordId,title:link.number});refs.push({kind:'task',id:link.activityId,title:link.activityId});
  }
 }else lines.push('**Schedule-submittal crosswalk:** No explicit submittal Schedule Task value matched a P6 activity for the requested work in this building. Open submittals cannot be called schedule blockers from this data alone.');
 if(taskLinks.unverified.length)lines.push(`${taskLinks.unverified.length} submittal schedule references could not be uniquely matched to P6 in this building; review the source IDs before asserting a link.`);
 lines.push(`**Register context:** ${openRfi.length} open RFIs and ${openSub.length} open/revision-required submittals scoped to this workspace. These are not automatically blockers; each needs a verified connection to the work before treating it as one.`);
 if(topic&&!selected.length&&!topicContractor.length)lines.push('**Requested work not found in this date window:** No matching P6 or contractor lookahead activity was found. This does not prove the work is complete, cancelled, or authorized.');
 lines.push('**What is not established:** Signed work-specific approvals, actual predecessor completion, required safety/infection-control measures, site access, and contractor field readiness. Do not infer these from nearby drawing or specification citations.');
 lines.push('**Practical next step:** Ask the contractor to identify the exact activity and planned start, provide the approved work package and preparatory/field verification records, and confirm each applicable prerequisite with the COR and site authorities. Then make a start/no-start determination against those records.');
 if(lookahead?.documentDate)lines.push('Contractor lookahead source date '+label(lookahead.documentDate)+'; verify whether it has been superseded.');
 let brief=buildStartDecisionBrief({workspace,from:label(from),end:label(end),selected,contractor:decisionContractor,approvals,links:relevantLinks,clauses,checks:candidateChecks,openRfi,openSub,scheduleDate:label(schedule?.summary?.projectDataDate),lookaheadDate:label(lookahead?.documentDate),unmatched:taskLinks.unverified.length});
 const evidenceSummary={p6Starts:selected.length,contractorActivities:decisionContractor.length,openRfis:openRfi.length,openSubmittals:openSub.length,linkedSubmittals:relevantLinks.map(l=>({number:l.number,revision:l.revision,status:l.status,activityId:l.activityId})).slice(0,8),candidateSubmittals:approvals.map(a=>({number:a.number,revision:a.revision,status:a.status,workLink:a.workLink})).slice(0,8),unmatchedScheduleReferences:taskLinks.unverified.length};
 if(!topic&&proposed.found)brief=brief.replace('**Verified from imported records:**','**Contractor proposed start sequence (not authorization):**\n'+proposed.ordered.slice(0,7).map(a=>`- ${a.name}: ${label(a.start)}–${label(a.finish)} (lookahead row ${a.row||'unknown'})`).join('\n')+'\n**Verified from imported records:**');
 const wantsDetail=/\b(?:full|detailed|details|show (?:all|the) evidence|explain in depth)\b/i.test(question);
 return {content:wantsDetail?lines.join('\n'):brief,chiefSources:refs.slice(0,15),chiefFocus:{workspace:workspace.id,decisionQuestion:question,decisionTopic:topic?/abatement|asbestos|lead/.test(topic.source)?'abatement':/barrier/.test(topic.source)?'barrier work':'the requested work':'planned construction work',decisionScope:workspace.name||'Building '+scope,decisionEvidence:evidenceSummary},chiefScope:workspace.name||'Building '+scope};
}

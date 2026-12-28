import {approvedStatus} from './chief-approval-evidence.js?v=local-review-1';
import {label} from './schedule-dates.js';

// Each suggested action follows a specific evidence gap. Keep the source ID in
// the sentence so users can check it even when copying a brief outside the UI.
export function startChecks({links=[],approvals=[],checks=[],relatedRfi=[],predecessors=[],topic='',selected=[],contractor=[]}){
 const items=[];
 for(const c of checks.filter(x=>x.status==='planning-date-conflict').slice(0,2)){
  items.push('Possible sequencing conflict for '+c.target.name+'. '+c.description);
 }
 for(const l of links.filter(x=>!approvedStatus(x.status)||x.ambiguousRevision).slice(0,2)){
  items.push(`Submittal ${l.number||l.recordId} rev ${l.revision||'unknown'} (${l.status||'status unknown'}) references P6 ${l.activityId}. ${l.ambiguousRevision?'Resolve the revision history first.':'Confirm whether this activity requires acceptance of that revision.'}`);
 }
 for(const r of relatedRfi.slice(0,2)){
  const due=r.due?' · '+(r.overdue?'past due ':'due ')+label(r.due):'';
  items.push(`RFI ${r.number} · ${r.title} (${r.status}${due}). Confirm ${r.owner?'with '+r.owner+' ':''}whether the answer changes this work.`);
 }
 for(const a of approvals.filter(a=>a.workLink!=='unverified'&&!links.some(l=>l.recordId===a.recordId)).slice(0,2)){
  const action=a.ambiguous?'Resolve the revision history.':a.approved?'Check the signed disposition and conditions.':'Check whether acceptance is needed before starting.';
  items.push(`Submittal ${a.number||a.recordId} rev ${a.revision||'unknown'} · ${a.title} (${a.status}). ${action}`);
 }
 if(predecessors.length){
  const {id,name,type,target}=predecessors[0];
  items.push(`Verify the field status of P6 ${id} · ${name}, linked to ${target} (${type||'relationship unspecified'}).`);
 }
 if(!selected.length&&!contractor.length)items.push('No matching start or field work appears in this window. Ask for the current activity ID, planned date and field update.');
 if(/abatement/.test(topic))items.push('Confirm the abatement method, applicable hazard analysis, barrier acceptance and preparatory meeting record.');
 if(/barrier/.test(topic))items.push('Check the proposed location and assembly against the accepted barrier plan and applicable infection control requirements.');
 if(!items.length)items.push('Request the signed work package and field checks for the planned activity.');
 return items;
}

export function buildStartDecisionBrief({workspace,from,end,selected=[],contractor=[],clauses=[],scheduleDate,lookaheadDate,topic,actions,sequence=[]}){
 const rows=[`**${workspace.name||workspace.id} · Start decision · ${topic}**`,
  '**Start authorization not established.** Verify the following before relying on the proposed date.',
  '**Potential constraints requiring confirmation**',
  ...actions.slice(0,4).map(x=>'- '+x),
  `**Plans for ${from} – ${end}**`,
  `P6 data date ${scheduleDate} · ${selected.length} matching starts. Contractor lookahead dated ${lookaheadDate} · ${contractor.length} overlapping field activities.`];
 if(sequence.length)rows.push('**Contractor proposed start sequence** (planning only, not authorization)');
 for(const a of (sequence.length?sequence:contractor).slice(0,5))rows.push(`- Contractor row ${a.row||'unknown'} · ${a.name} · ${label(a.start)} – ${label(a.finish)}`);
 for(const a of selected.slice(0,3))rows.push(`- P6 ${a.id} · ${a.name} · ${label(a.start)}`);
 for(const c of clauses.slice(0,2))rows.push(`- §${c.section} ¶${c.paragraph} · ${c.method}. If applicable, submissions are due at least 14 days before the pre-start meeting. Verify the method and meeting date.`);
 rows.push('Check actual progress and clearance with the contractor and site authorities. These plans alone cannot establish delay or approval.');
 return rows.join('\n');
}

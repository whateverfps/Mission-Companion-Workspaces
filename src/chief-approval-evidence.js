import {currentSubmittals,specKey} from './project-records-view.js';
import {matchesBuilding} from './building-source-scope.js';
import {explicitScope} from './workspace-rfi-links.js';
const text=x=>String(x??'').trim();
import {workTopic} from './chief-start-sequence.js?v=local-review-1';
export const approvedStatus=s=>/^(?:A|AAN|approved|approved as noted)$/i.test(text(s));
/** Candidate records, never automatic work authorization. Use only current revisions. */
export function assessApprovalEvidence({records=[],building='',work='',section=''}){
 const result=[],scope=text(building).toUpperCase(),requested=workTopic(work);
 for(const item of currentSubmittals(records)){
  const record=item.record,d=item.data||{};
  const direct=Boolean(scope&&matchesBuilding(explicitScope(d.location),scope));
  if(scope && explicitScope(d.location).length && !direct)continue;
  const named=Boolean(scope&&matchesBuilding(explicitScope(d.title),scope));
  const described=Boolean(scope&&matchesBuilding(explicitScope(d.description),scope));
  const sectionMatch=Boolean(section&&specKey(d.specificationSection)===specKey(section));
  const topic=requested?.test([d.title,d.description].join(' '));
  if(requested&&!topic&&!sectionMatch)continue;
  // Never pull a generic project record solely because it mentions the same type of work.
  if(!direct&&!named&&!described&&!sectionMatch)continue;
  const workLink=(direct||named)&&topic?'building-and-topic':sectionMatch&&direct?'building-and-section':'unverified';
  const status=text(d.status),approved=approvedStatus(status);
  const scopeEvidence=direct?'explicit-building':named?'building-in-title':described?'building-in-description':'same-spec-section';
  const conclusion=item.ambiguous?'Revision sequence ambiguous; confirm the current revision before relying on this record.':approved&&workLink!=='unverified'?'Current imported revision has an approved status and relevant scope indicators; verify the actual approval document, applicability, and field prerequisites.':'No verified work-specific approval is established by this record.';
  result.push({recordId:record.recordId,number:text(d.submittalNumber),revision:text(d.revision),title:text(d.title),status:status||'not reported',approved:approved&&!item.ambiguous,ambiguous:!!item.ambiguous,scope:scopeEvidence,workLink,sourceRow:record.sourceRow||null,conclusion});
 }
 return result.sort((a,b)=>Number(b.workLink!=='unverified')-Number(a.workLink!=='unverified')||Number(a.approved)-Number(b.approved)).slice(0,12);
}

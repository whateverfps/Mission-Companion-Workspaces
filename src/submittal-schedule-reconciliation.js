import {effectiveRecord} from './structured-records.js';
import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
import {explicitBuildings,buildingId} from './building-source-scope.js';
const txt=v=>String(v??'').trim();
const statuses={A:'Approved',AAN:'Approved as noted','D/RR':'Revise and resubmit',Open:'Open',Closed:'Closed',Draft:'Draft',FIO:'For information only'};
// Respect explicit building identifiers in source fields for every workspace.
// A generic section number or an unqualified number is not building evidence.
const scopeKeys=workspace=>{
 const key=buildingId(workspace?.buildingId||workspace?.id);
 const groups={'17-29':['17','29'],'21-19':['21','19'],'78-78A':['78','78A']};
 return groups[key]||[key];
};
const activityId=v=>txt(v).match(/\bBFV\.[A-Z0-9.-]+\b/i)?.[0]||'';
export function reconcileSubmittalsSchedule({records=[],schedule=null,workspace=null,today=new Date().toISOString().slice(0,10)}={}){
 const all=schedule?.activities||[];
 const scoped=workspace?scheduleWorkspaceActivities(workspace,all):all;
 const byId=new Map(all.map(a=>[a.id.toLowerCase(),a]));
 const keys=workspace?scopeKeys(workspace):[];
 const scopedIds=new Set(scoped.map(a=>a.id.toUpperCase()));
 const rows=records.filter(r=>r.recordType==='submittal').map(record=>{
  const data=effectiveRecord(record).effective||record.normalized||{};
  const status=txt(data.status),locations=explicitBuildings(data.location),titles=explicitBuildings([data.title,data.drawingReference].filter(Boolean).join(' '));
  const reference=activityId(data.scheduleTask);
  const explicit=reference?byId.get(reference.toLowerCase()):null;
  const direct=!!(workspace&&keys.some(k=>locations.includes(k))),related=!!(workspace&&!direct&&keys.some(k=>titles.includes(k)));
  const inScope=!!(explicit&&scopedIds.has(explicit.id.toUpperCase()));
  const scope=workspace?(direct?'Direct building location':related?'Building mentioned in title — verify':inScope?'Explicit activity reference':'Not scoped'):'Project-wide';
  const due=txt(data.requiredOnSiteDate||data.finalDueDate||data.submitBy);
  return {recordId:record.recordId,number:txt(data.submittalNumber),title:txt(data.title),status,statusLabel:statuses[status]||status||'Not reported',location:txt(data.location),scope,direct,related,requiredOnSiteDate:txt(data.requiredOnSiteDate),finalDueDate:txt(data.finalDueDate),submitBy:txt(data.submitBy),due,overdue:!!(due&&due<today&&!['A','AAN','Closed','FIO'].includes(status)),responsible:txt(data.ballInCourt||data.responsibleParty||data.submittalManager||data.responsibleContractor),explicitActivity:inScope?explicit:null,sourceRow:record.sourceRow,sourceDocumentId:record.sourceDocumentId,needsLink:!inScope};
 }).filter(row=>!workspace||row.scope!=='Not scoped');
 const direct=rows.filter(r=>!workspace||r.direct||r.scope==='Explicit activity reference');
 const summary={total:rows.length,direct:direct.length,related:rows.length-direct.length,explicitLinked:rows.filter(r=>r.explicitActivity).length,missingScheduleTask:rows.filter(r=>r.needsLink).length,overdue:rows.filter(r=>r.overdue).length,statusCounts:Object.fromEntries(Object.keys(statuses).map(s=>[s,rows.filter(r=>r.status===s).length]))};
 return {rows,summary,scheduledActivities:scoped.length,scheduleDate:txt(schedule?.summary?.projectDataDate),warning:'Only source-identified building records and in-scope P6 IDs are included. Title mentions require verification. Building-level location or title is not proof of an activity prerequisite. Approval status does not establish release to work.'};
}

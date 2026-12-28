import {workspaceDailyBrief} from './workspace-daily-brief.js';
const day=v=>String(v||'').slice(0,10);
const stages=[{id:'submittals',name:'Required submittals approved'},{id:'icra',name:'ICRA / PCRA authorization'},{id:'safety',name:'Safety / preparatory meeting and APP'},{id:'access',name:'Access, outages and coordination'},{id:'quality',name:'CQC inspection / work release'},{id:'oit',name:'OIT acceptance and activation prerequisites'}];
const statusLabel={A:'Approved',AAN:'Approved as noted','D/RR':'Revise and resubmit',Open:'Open',Closed:'Closed',Draft:'Draft',FIO:'For information only'};
export function buildWorkspaceReadiness({workspace,schedule,rfis=[],submittals=[],allSubmittals=submittals,decisions=[],today=new Date().toISOString().slice(0,10)}={}){
 const daily=workspaceDailyBrief({workspace,schedule,rfis,submittals,today});
 const horizon=new Date(Date.parse(today+'T12:00:00Z')+21*86400000).toISOString().slice(0,10);
 const bySubmittal=new Map(allSubmittals.map(r=>[r.recordId,r]));
 const latest=new Map();for(const d of decisions){if(d.workspaceId===workspace?.id&&d.submittalId&&d.activityId&&['confirmed','rejected'].includes(d.decision))latest.set(`${d.submittalId}\u0000${d.activityId}`,d)}
 const confirmed=new Map();for(const d of latest.values()){if(d.decision!=='confirmed'||!bySubmittal.has(d.submittalId))continue;const group=confirmed.get(d.activityId)||[];group.push({decision:d,record:bySubmittal.get(d.submittalId)});confirmed.set(d.activityId,group)}
 const rows=daily.activities.filter(a=>day(a.start)&&day(a.start)<=horizon&&day(a.finish)>=today).sort((a,b)=>day(a.start).localeCompare(day(b.start))).map(a=>{
  const links=(confirmed.get(a.id)||[]).map(({record,decision})=>{const data=record.normalized||{};const status=String(data.status||'');return {recordId:record.recordId,number:data.submittalNumber||'',title:data.title||'',status,statusLabel:statusLabel[status]||status||'Not reported',reviewer:decision.reviewer,reason:decision.reason,reviewedAt:decision.reviewedAt,sourceDocumentId:record.sourceDocumentId,sourceRow:record.sourceRow,approvalEvidenceVerified:false}});
  const prerequisites=stages.map(s=>({...s,status:'Not verified',evidence:s.id==='submittals'?links:[],responsibleParty:'Not established'}));
  const unresolved=links.filter(l=>!['A','AAN','Closed'].includes(l.status));
  return {id:a.id,name:a.name,start:a.start,finish:a.finish,wbs:a.wbs,status:'Not verified',reason:links.length?`${links.length} human-confirmed submittal relationship(s); approval applicability and other work prerequisites not verified.`:'Activity-specific approvals and release evidence have not been linked.',links,unresolvedSubmittals:unresolved.length,prerequisites,sourceRow:a.sourceRow,source:'P6 XER TASK'};
 });
 return {workspaceId:workspace?.id,today,rows,total:rows.length,notVerified:rows.length,verifiedReady:0,confirmedBlocked:0,linkedActivities:rows.filter(r=>r.links.length).length,linkedSubmittals:rows.reduce((n,r)=>n+r.links.length,0),unresolvedLinkedSubmittals:rows.reduce((n,r)=>n+r.unresolvedSubmittals,0),openDirectRfis:daily.openRfis.length,openDirectSubmittals:daily.openSubmittals.length,stages,warning:'Human-confirmed submittal associations are shown with their imported Procore statuses. These links do not establish approval applicability, procurement readiness, or authorization to start work. All work release statuses remain Not verified.'};
}

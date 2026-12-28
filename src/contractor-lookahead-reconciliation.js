import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
const tokens=s=>new Set((String(s||'').toLowerCase().match(/[a-z]{4,}/g)||[]).filter(t=>!['building','bldg','start','submit','work','installation','meeting','prepatory','preparatory','const','existing'].includes(t)));
const date=s=>String(s||'').slice(0,10);
export function reconcileContractorLookahead({schedule,lookahead,building='61'}={}){
 const activities=scheduleWorkspaceActivities({id:`building-${building}`},schedule?.activities||[]);
 const rows=(lookahead?.activities||[]).filter(x=>x.building===building).map(item=>{
  const words=tokens(item.name);
  const candidates=activities.map(a=>{const name=tokens(a.name);const shared=[...words].filter(t=>name.has(t));return {id:a.id,name:a.name,start:date(a.start),finish:date(a.finish),shared,score:shared.length};}).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,3);
  const exact=candidates.length===1&&candidates[0].score>=3?candidates[0]:null;
  return {...item,candidates,comparison:'Needs P6 activity verification',dateVariance:exact?{startDays:Math.round((Date.parse(item.start)-Date.parse(exact.start))/86400000),finishDays:Math.round((Date.parse(item.finish)-Date.parse(exact.finish))/86400000)}:null};
 });
 return {rows,sourceFile:lookahead?.sourceFile||'',documentDate:lookahead?.documentDate||'',p6DataDate:date(schedule?.summary?.projectDataDate),p6ActivityCount:activities.length,otherScopeCount:(lookahead?.activities||[]).filter(x=>x.building!==building).length,warning:'Lookahead PDF has row numbers, not native P6 activity IDs. Candidate matches are text-based and unverified; dates are not accepted as P6 revisions. Check work status and approvals against current evidence.'};
}
export function validateLookaheadMapping({schedule,lookahead,building='61',row,activityId,reviewer,reason,decision='confirmed'}={}){
 const item=(lookahead?.activities||[]).find(x=>x.building===building&&x.row===Number(row));
 const activity=scheduleWorkspaceActivities({id:`building-${building}`},schedule?.activities||[]).find(a=>a.id===activityId);
 if(!item||!activity)throw Error('Select a valid contractor row and Building 61 P6 activity');
 if(!['confirmed','rejected'].includes(decision))throw Error('Invalid mapping decision');
 if(!String(reviewer||'').trim()||!String(reason||'').trim())throw Error('Reviewer and supporting reason are required');
 return {building,row:Number(row),activityId,decision,reviewer:reviewer.trim(),reason:reason.trim(),reviewedAt:new Date().toISOString(),sourceFile:lookahead.sourceFile,sourcePage:lookahead.sourcePage,sourceDate:lookahead.documentDate};
}
export function applyLookaheadMappings({comparison,schedule,decisions=[]}={}){
 const activities=new Map((schedule?.activities||[]).map(a=>[a.id,a]));
 const latest=new Map();for(const d of decisions){if(d.building==='61'&&Number.isInteger(d.row))latest.set(d.row,d)}
 return {...comparison,rows:(comparison?.rows||[]).map(row=>{
  const review=latest.get(row.row),a=review?.decision==='confirmed'?activities.get(review.activityId):null;
  const variance=a?{startDays:Math.round((Date.parse(row.start)-Date.parse(String(a.start).slice(0,10)))/86400000),finishDays:Math.round((Date.parse(row.finish)-Date.parse(String(a.finish).slice(0,10)))/86400000)}:null;
  return {...row,verifiedMapping:a?{id:a.id,name:a.name,start:date(a.start),finish:date(a.finish),reviewer:review.reviewer,reason:review.reason,reviewedAt:review.reviewedAt}:null,verifiedVariance:variance,mappingStatus:a?'Human-confirmed P6 relationship':review?.decision==='rejected'?'Rejected candidate — mapping required':'Not mapped',prerequisites:[{name:'Activity-specific approved submittals',status:'Not verified'},{name:'Approved ICRA/PCRA and barriers as applicable',status:'Not verified'},{name:'AHA and preparatory meeting as applicable',status:'Not verified'},{name:'Outage / utility make-safe and access approvals as applicable',status:'Not verified'}]};
 })};
}

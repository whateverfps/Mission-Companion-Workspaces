import {currentSubmittals} from './project-records-view.js';
import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
import {explicitScope} from './workspace-rfi-links.js';
import {matchesBuilding} from './building-source-scope.js';
const txt=x=>String(x??'').trim();
const key=x=>txt(x).toUpperCase();
function index(rows,field){
 const map=new Map();
 for(const row of rows){
  const value=key(row[field]);
  if(!map.has(value))map.set(value,[]);
  map.get(value).push(row);
 }
 return map;
}
// A building filter must not make an ambiguous project-wide task look unique.
export function findScheduleSubmittalLinks({records=[],schedule={},workspace=null}){
 const all=schedule?.activities||[];
 const activities=workspace?scheduleWorkspaceActivities(workspace,all):all;
 const scoped=new Set(activities);
 const scope=key(workspace?.buildingId||workspace?.id?.replace(/^building-/,''));
 const byId=index(all,'id'),byName=index(all,'name'),localNames=index(activities,'name');
 const linked=[],unverified=[];
 for(const item of currentSubmittals(records)){
  const d=item.data||{},value=txt(d.scheduleTask);
  if(!value)continue;
  const located=explicitScope(d.location);
  if(scope&&located.length&&!matchesBuilding(located,scope))continue;
  const ids=byId.get(key(value))||[];
  const names=(scope&&located.length===1?localNames:byName).get(key(value))||[];
  const candidates=ids.length?ids:names;
  if(scope&&!located.length&&!candidates.some(a=>scoped.has(a)))continue;
  const record={recordId:item.record.recordId,number:txt(d.submittalNumber),revision:txt(d.revision),title:txt(d.title),status:txt(d.status),scheduleTask:value,ambiguousRevision:!!item.ambiguous};
  if(candidates.length!==1||!scoped.has(candidates[0])){
   unverified.push({...record,reason:candidates.length>1?'ambiguous activity '+(ids.length?'ID':'name'):'no matching activity in selected P6 scope'});
   continue;
  }
  const [activity]=candidates;
  linked.push({...record,activityId:activity.id,activityName:activity.name,linkBasis:ids.length?'exact-activity-id':'unique-exact-activity-name',approvalUnverified:true});
 }
 return {linked,unverified};
}

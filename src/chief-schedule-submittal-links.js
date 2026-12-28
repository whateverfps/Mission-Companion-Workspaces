import {currentSubmittals} from './project-records-view.js';
import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
import {explicitScope} from './workspace-rfi-links.js';
import {matchesBuilding} from './building-source-scope.js';
const txt=x=>String(x??'').trim();
/** Only explicit activity IDs or unique exact names establish a schedule link. */
export function findScheduleSubmittalLinks({records=[],schedule={},workspace=null}){
 const activities=workspace?scheduleWorkspaceActivities(workspace,schedule.activities||[]):schedule.activities||[];
 const byId=new Map(activities.map(a=>[txt(a.id).toUpperCase(),a]));
 const byName=new Map();for(const a of activities){const k=txt(a.name).toLowerCase();if(!byName.has(k))byName.set(k,[]);byName.get(k).push(a)}
 const linked=[],unverified=[];
 for(const item of currentSubmittals(records)){
  const d=item.data||{},value=txt(d.scheduleTask);if(!value)continue;
  const scope=txt(workspace?.buildingId||workspace?.id?.replace(/^building-/,'')).toUpperCase();
  const located=explicitScope(d.location);
  if(scope&&located.length&&!matchesBuilding(located,scope))continue;
  const exact=byId.get(value.toUpperCase());const names=byName.get(value.toLowerCase())||[];
  const activity=exact||(names.length===1?names[0]:null);
  const record={recordId:item.record.recordId,number:txt(d.submittalNumber),revision:txt(d.revision),title:txt(d.title),status:txt(d.status),scheduleTask:value,ambiguousRevision:!!item.ambiguous};
  if(activity){linked.push({...record,activityId:activity.id,activityName:activity.name,linkBasis:exact?'exact-activity-id':'unique-exact-activity-name',approvalUnverified:true});}
  else unverified.push({...record,reason:names.length>1?'ambiguous activity name':'no matching activity in selected P6 scope'});
 }
 return {linked,unverified};
}

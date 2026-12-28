import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
export function auditBuilding61Pilot({schedule,records=[],today=new Date().toISOString().slice(0,10)}={}){
 const activities=scheduleWorkspaceActivities({id:'building-61'},schedule?.activities||[]);
 const ids=new Set(activities.map(a=>a.id));
 const relationships=(schedule?.relationships||[]).filter(r=>ids.has(r.predecessor)||ids.has(r.successor));
 const within=relationships.filter(r=>ids.has(r.predecessor)&&ids.has(r.successor));
 const cross=relationships.length-within.length;
 const dates=activities.map(a=>String(a.start||'').slice(0,10)).filter(Boolean).sort();
 const finishes=activities.map(a=>String(a.finish||'').slice(0,10)).filter(Boolean).sort();
 const statusCounts=Object.fromEntries([...new Set(activities.map(a=>a.status))].map(status=>[status,activities.filter(a=>a.status===status).length]));
 const pastPlanned=activities.filter(a=>a.finish&&String(a.finish).slice(0,10)<today&&!a.actualFinish);
 const submittals=records.filter(r=>r.recordType==='submittal');
 const taskLinked=submittals.filter(r=>String(r.normalized?.scheduleTask||'').trim());
 return {activityCount:activities.length,earliestStart:dates[0]||'',latestFinish:finishes.at(-1)||'',statusCounts,pastPlanned:pastPlanned.length,internalRelationships:within.length,crossBuildingRelationships:cross,submittalCount:submittals.length,submittalsWithScheduleTask:taskLinked.length,dataDate:String(schedule?.summary?.projectDataDate||'').slice(0,10),isStale:!!(schedule?.summary?.projectDataDate&&String(schedule.summary.projectDataDate).slice(0,10)<today),source:'Imported P6 XER and Procore CSV snapshots'};
}

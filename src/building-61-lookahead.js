import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
const date=v=>String(v||'').slice(0,10);
const plus=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function building61Lookahead({schedule,readiness,today=new Date().toISOString().slice(0,10)}={}){
 const activities=scheduleWorkspaceActivities({id:'building-61'},schedule?.activities||[]);
 const end=plus(today,21);
 const rows=activities.filter(a=>date(a.start)&&date(a.finish)&&date(a.start)<=end&&date(a.finish)>=today).sort((a,b)=>date(a.start).localeCompare(date(b.start))||a.id.localeCompare(b.id)).map(a=>{
  const evidence=readiness?.rows?.find(r=>r.id===a.id);
  return {id:a.id,name:a.name,start:date(a.start),finish:date(a.finish),status:a.status,sourceRow:a.sourceRow,reviewedLinks:evidence?.links||[],workRelease:'Not verified',needsCurrentUpdate:true};
 });
 const past=activities.filter(a=>date(a.finish)&&date(a.finish)<today&&!a.actualFinish).sort((a,b)=>date(b.finish).localeCompare(date(a.finish)));
 const stale=!!date(schedule?.summary?.projectDataDate)&&date(schedule.summary.projectDataDate)<today;
 return {today,end,rows,pastPlanned:past,stale,dataDate:date(schedule?.summary?.projectDataDate),totalActivities:activities.length,missingActuals:activities.filter(a=>!a.actualStart&&!a.actualFinish).length,warning:'This is a 21-calendar-day projection from the imported P6 XER, not a contractor-issued current three-week lookahead. Field status, updated logic, preparatory meetings, and approved work releases must be reconciled against current contractor evidence.'};
}

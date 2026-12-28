import {projectToday} from './schedule-dates.js';
import {scheduleWorkspaceActivities} from './p6-schedule-model.js';
const date=v=>String(v||'').slice(0,10);
const completed=a=>/^(completed|finished|closed)$/i.test(String(a.status||''));
const closed=v=>/^(closed|approved|accepted|complete|completed|void|cancelled|canceled|withdrawn)$/i.test(String(v||''));
export function workspaceDailyBrief({workspace,schedule,rfis=[],submittals=[],today=projectToday()}={}){
 const activities=scheduleWorkspaceActivities(workspace,schedule?.activities||[]);
 const due=activities.filter(a=>!completed(a)&&date(a.finish)===today);
 const starts=activities.filter(a=>!completed(a)&&date(a.start)===today);
 const active=activities.filter(a=>!completed(a)&&date(a.start)<=today&&date(a.finish)>=today&&date(a.start)&&date(a.finish));
 const past=activities.filter(a=>!completed(a)&&date(a.finish)&&date(a.finish)<today).sort((a,b)=>date(b.finish).localeCompare(date(a.finish)));
 const horizon=new Date(Date.parse(today+'T12:00:00Z')+21*86400000).toISOString().slice(0,10);
 const upcoming=activities.filter(a=>!completed(a)&&((date(a.start)>=today&&date(a.start)<=horizon)||(date(a.finish)>=today&&date(a.finish)<=horizon))).sort((a,b)=>date(a.start).localeCompare(date(b.start)));
 const directRfis=rfis.filter(r=>r.direct),openRfis=directRfis.filter(r=>!closed(r.status));
 const openSubmittals=submittals.filter(r=>!closed(r.normalized?.status||r.status));
 return {today,activities,starts,due,active,past,upcoming,openRfis,openSubmittals,directRfis,sourceDate:date(schedule?.summary?.projectDataDate),warning:'P6 is a dated export, not verified field progress. Past planned finishes are exceptions to reconcile, not confirmed delays.'};
}

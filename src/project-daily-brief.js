import {projectToday} from './schedule-dates.js';
import { analyzeP6Schedule } from './p6-schedule-controls.js';
import { analyzeRfiRegister } from './rfi-register-intelligence.js';
const day=v=>String(v||'').slice(0,10);
export function buildProjectDailyBrief({schedule=null,records=[],today=projectToday()}={}) {
 const p6=schedule?analyzeP6Schedule(schedule,{today}):null;
 const rfi=analyzeRfiRegister(records,{today});
 const activities=schedule?.activities||[];
 const notDone=a=>!a.actualFinish&&!/^(completed?|finished|closed)$/i.test(String(a.status||''));
 const startsToday=activities.filter(a=>notDone(a)&&day(a.start)===today);
 const finishesToday=activities.filter(a=>notDone(a)&&day(a.finish)===today);
 const scheduledActive=activities.filter(a=>notDone(a)&&day(a.start)&&day(a.finish)&&day(a.start)<=today&&day(a.finish)>=today);
 const pastFinish=p6?.overdue||[];
 const dueRfis=rfi.entries.filter(a=>!a.isClosed&&a.dueDate===today);
 return {today,scheduleDate:day(schedule?.summary?.projectDataDate),scheduleImported:!!schedule,startsToday,finishesToday,scheduledActive,pastFinish,startingSoon:p6?.starting||[],finishingSoon:p6?.finishing||[],rfi:{open:rfi.open,dueToday:dueRfis,overdue:rfi.overdue,dueSoon:rfi.dueSoon,missingResponse:rfi.missingResponse},dataWarning:'P6 is an imported snapshot, not live field progress. Past planned finishes are reconciliation items, not confirmed delays.',source:'P6 XER + imported Procore RFI register'};
}

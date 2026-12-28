import {day,label,range,shiftDate} from './schedule-dates.js';
import {p6Area,areaName} from './p6-schedule-model.js';
import {findScheduleSubmittalLinks} from './chief-schedule-submittal-links.js?v=local-review-1';
import {identifyWorkPrerequisites} from './chief-work-prerequisites.js?v=local-review-1';

const dateOf = t => day(t.start || t.finish);
const finishOf = t => day(t.finish || t.start);
const byDate = (a,b) => dateOf(a).localeCompare(dateOf(b)) || finishOf(a).localeCompare(finishOf(b));
const open = t => !t.actualFinish && !/^(?:completed?|finished|closed)$/i.test(t.status);
const overlaps = (t,from,to) => dateOf(t) && dateOf(t)<=to && finishOf(t)>=from && dateOf(t)<=finishOf(t);
export function wantsLookahead(q) {
  return /\b(?:lookahead|(?:3|three)[ -]weeks?(?:[ -]ahead| plan| outlook| schedule)|next (?:three|3) weeks|next 21 days)\b/.test(q)
    && !/\b(?:requirements?|required|requires?|contract|specs?|shall|compliance|must|how often|submit|submission|format|include|contain|what is a|definition)\b/.test(q)
    && !/\b(?:next|for|over) (?!3 weeks?\b|21 days?\b)\d+ (?:days?|weeks?)|\b(?:this|next) week\b/.test(q);
}

// Rolling 21 calendar days. Never merge similar descriptions across plan sources.
export function writeLookahead({q,today,w,name,model,tasks,entries,records,rfis,subs,matched,lines,add,taskRef,recordRef,line,tab}) {
  const remainder = [];
  const end = shiftDate(today,20);
  const baselineOnly = /\b(?:p6|baseline) only\b/.test(q);
  const contractorOnly = /\bcontractor (?:plan |lookahead )?only\b/.test(q);
  const planned = baselineOnly ? [] : entries.filter(t=>matched(t)&&overlaps(t,today,end)).sort(byDate);
  const baseline = contractorOnly ? [] : tasks.filter(t=>open(t)&&matched(t)&&overlaps(t,today,end)).sort(byDate);
  const activityIds = new Set(baseline.map(t=>t.id));
  const {linked} = findScheduleSubmittalLinks({records,schedule:model.p6Schedule,workspace:w});
  const checks = linked.filter(l=>activityIds.has(l.activityId)&&(l.ambiguousRevision||! /^(?:A|AAN|approved(?: as noted)?)$/i.test(l.status)));
  const late = [...rfis,...subs].filter(r=>!r.ambiguous && !r.unknownStatus && r.open && r.due && r.due<today).sort((a,b)=>a.due.localeCompare(b.due));
  lines.push('**'+name+' · Three-week lookahead · '+label(today)+' – '+label(end)+'**');
  if (late.length) {
    lines.push('**Past due in this scope · '+late.length+'** · Confirm current status with the listed owners. Their effect on the plan is unverified.');
    for (const r of late.slice(0,2)) { lines.push('- '+line(r)); recordRef(r); }
  }
  const lookahead = model.contractorLookahead;
  const source = [];
  if (!baselineOnly) {
    source.push(lookahead?.activities?.length ? 'Contractor plan dated '+label(lookahead.documentDate)+' · '+planned.length+' matching rows' : 'Contractor plan unavailable');
    if (planned.length) add('plan',w?.buildingId || w?.id?.replace(/^building-/,'') || 'all','Contractor plan');
  }
  if (!contractorOnly) {
    source.push(model.p6Schedule?.activities?.length ? 'P6 data date '+label(model.p6Schedule.summary?.projectDataDate)+' · '+baseline.length+' unfinished activities in the snapshot' : 'P6 unavailable');
    tab('schedule','Open Gantt');
  }
  lines.push(source.join('\n'));
  const groups = new Map();
  for (const row of entries) {
    if (!row.building) continue;
    if (!groups.has(row.building)) groups.set(row.building,[]);
    groups.get(row.building).push(row);
  }
  const conflicts = baselineOnly ? [] : [...groups.values()].flatMap(activities =>
    identifyWorkPrerequisites({activities,from:today,end})).filter(c=>c.status==='planning-date-conflict' && matched(c.target));
  for (const c of conflicts.slice(0,2)) lines.push('**Check sequence** · '+c.target.name+' (plan row '+c.target.row+'). '+c.description);
  for (const l of checks.slice(0,3)) {
    lines.push('**Check before work** · submittal '+l.number+' references '+l.activityId+' ('+(l.ambiguousRevision?'revision unresolved':l.status||'status missing')+'). Verify the disposition and whether this activity depends on it.');
    add('record',l.recordId,'Submittal '+l.number);add('task',l.activityId,l.activityId);
  }
  if (!contractorOnly && !baselineOnly) {
    for (const row of planned.filter(t=>/^(?:start |begin )?.*(?:abatement|demolition)/i.test(t.name)&&!/(submit|meeting|review|aha|preparatory)/i.test(t.name))) {
      const area=String(row.building||'').toUpperCase();
      const acceptance=tasks.find(t=>p6Area(t)===area && /^VA Final Acceptance\b/i.test(t.name) && finishOf(t) && finishOf(t)<finishOf(row));
      if (!acceptance) continue;
      lines.push('**Reconcile the dates for '+areaName(area)+'** · P6 '+acceptance.id+' shows final acceptance '+label(finishOf(acceptance))+'. The contractor shows '+row.name+' through '+label(finishOf(row))+' (row '+row.row+'). Ask for the updated acceptance date and activity links.');
      taskRef(acceptance);
      break;
    }
  }
  for (let i=0;i<3;i++) {
    const from=shiftDate(today,i*7), to=shiftDate(from,6);
    lines.push('### Week '+(i+1)+' · '+label(from)+' – '+label(to));
    for (const [kind,rows,limit] of [['Contractor',planned,6],['P6',baseline,4]]) {
      if (kind==='Contractor'?baselineOnly:contractorOnly) continue;
      const group=rows.filter(t=>overlaps(t,from,to));
      const starts=group.filter(t=>dateOf(t)>=from);
      const ongoing=group.filter(t=>dateOf(t)<from);
      if (!group.length) { lines.push(kind+' · No matching rows in the loaded dates.'); continue; }
      lines.push('**'+kind+'** · '+starts.length+' starts · '+ongoing.length+' carried over');
      const extra=[];
      for (const [index,row] of [...starts,...ongoing].entries()) {
        const location = w ? '' : (areaName(String(row.building||'')) || row.building || areaName(p6Area(row)) || 'Project')+' · ';
        const ref = kind==='P6' ? row.id : 'row '+(row.row||'unknown');
        const text=location+row.name+' · '+(row.start&&row.finish?range(row):label(dateOf(row)))+' · '+ref;
        if(index>=limit){extra.push({text,task:kind==='P6'?row.id:null});continue;}
        lines.push('- '+text);
        if (kind==='P6') taskRef(row);
      }
      if (extra.length) {
        remainder.push({week:i+1,source:kind,rows:extra});
        lines.push('Showing '+limit+' of '+group.length+' rows, starts first. Expand the remaining rows below.');
      }
    }
  }
  lines.push('Dates are planned. Carryovers repeat across weeks. Confirm field progress and approvals before releasing work.');
  return remainder;
}

import {acceptanceLogic} from './chief-schedule-investigation.js';
import {hazardFacts} from './chief-investigation.js';
import {workTopic} from './chief-start-sequence.js?v=local-review-1';
import {day,label,range,shiftDate} from './schedule-dates.js';
import {p6Area,areaName} from './p6-schedule-model.js';
import {findScheduleSubmittalLinks} from './chief-schedule-submittal-links.js?v=local-review-1';
import {identifyWorkPrerequisites} from './chief-work-prerequisites.js?v=local-review-1';

const dateOf = t => day(t.start || t.finish);
const finishOf = t => day(t.finish || t.start);
const byDate = (a,b) => dateOf(a).localeCompare(dateOf(b)) || finishOf(a).localeCompare(finishOf(b));
const short = d => label(d).replace(/, \d{4}$/, '');
const location = t => areaName(String(t.building||'')) || t.building || areaName(p6Area(t)) || 'Project';
const period = t => dateOf(t)===finishOf(t) ? short(dateOf(t)) : short(dateOf(t))+'–'+short(finishOf(t));
const open = t => !t.actualFinish && !/^(?:completed?|finished|closed)$/i.test(t.status);
const overlaps = (t,from,to) => dateOf(t) && dateOf(t)<=to && finishOf(t)>=from && dateOf(t)<=finishOf(t);
export function wantsLookahead(q) {
  return /\b(?:lookahead|(?:3|three)[ -]weeks?(?:[ -]ahead| plan| forecast| work| activities| report| outlook| schedule)|next (?:three|3) weeks|next 21 days)\b/.test(q)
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
  const due = [...rfis,...subs].filter(r=>!r.ambiguous && !r.unknownStatus && r.open && r.due && r.due<=end).sort((a,b)=>a.due.localeCompare(b.due));
  const late = due.filter(r=>r.due<today);
  const upcoming = due.filter(r=>r.due>=today);
  const upcomingRfis=upcoming.filter(r=>r.record.recordType==='rfi').length;
  lines.push('**'+name+' · Three-week lookahead · '+label(today)+' – '+label(end)+'**');
  if (late.length) {
    const oldest=late[0];
    lines.push('**Past due in this scope · '+late.length+'** · Follow up first on '+oldest.title+' (due '+short(oldest.due)+(oldest.ownerLabel||oldest.owner?' · '+(oldest.ownerLabel||oldest.owner):'')+').');
    recordRef(oldest);
  }
  if (due.length) remainder.push({source:'Register · overdue first',rows:due.map(r=>({record:r.record.recordId,text:line(r)}))});
  const lookahead = model.contractorLookahead;
  const source = [];
  if (!baselineOnly) {
    source.push(lookahead?.activities?.length ? 'Contractor plan dated '+label(lookahead.documentDate)+' · '+planned.length+' matching rows' : 'Contractor plan unavailable');
    if (planned.length) add('plan',w?.buildingId || w?.id?.replace(/^building-/,'') || 'all','Contractor plan');
  }
  if (!contractorOnly) {
    source.push(model.p6Schedule?.activities?.length ? 'P6 data date '+label(model.p6Schedule.summary?.projectDataDate)+' · '+baseline.length+' matching activities in the snapshot' : 'P6 unavailable');
    tab('schedule','Open Gantt');
  }

  const groups = new Map();
  for (const row of entries) {
    if (!row.building) continue;
    if (!groups.has(row.building)) groups.set(row.building,[]);
    groups.get(row.building).push(row);
  }
  const conflicts = baselineOnly ? [] : [...groups.values()].flatMap(activities =>
    identifyWorkPrerequisites({activities,from:today,end}).map(c=>({...c,area:location(activities[0])}))).filter(c=>c.status==='planning-date-conflict' && matched(c.target));
  for (const c of conflicts.slice(0,2)) {
    const target=c.target;
    const later=c.sourceCandidates.filter(x=>x.finish>target.start).sort((a,b)=>a.finish.localeCompare(b.finish))[0];
    if (!later) continue;
    const action=c.id.endsWith(':abatement-aha')?'Ask the contractor for the dated activity hazard analysis (AHA) and its review status before relying on the start.':'Verify the sequence and required sign-off with the contractor.';
    lines.push('**Check sequence · '+c.area+'** · '+target.name.replace(/^(?:start|begin) /i,'').replace(/^./,c=>c.toUpperCase())+' starts '+short(target.start)+', but “'+later.name+'” runs through '+short(later.finish)+' (plan rows '+target.row+' and '+later.row+'). '+action);
    if(c.id.endsWith(':abatement-aha')){
      const field=planned.find(r=>r.row===target.row && location(r)===c.area && r.name===target.name);
      if(field){
        const {direct,general}=hazardFacts({all:records,area:String(field.building).toUpperCase()},workTopic(target.name));
        const item=direct[0]||general[0];
        if(item){
          lines.push('Submittal '+item.number+' rev '+(item.revision||'unspecified')+' · '+(item.ambiguous?'revision unclear':item.status)+' · '+(item.data.location||'location unspecified')+'. Verify the reviewed scope and conditions for '+c.area+'.');
          recordRef(item);
        }
      }
    }
  }
  for (const l of checks.slice(0,3)) {
    lines.push('**Check before work** · submittal '+l.number+' references '+l.activityId+' ('+(l.ambiguousRevision?'revision unresolved':l.status||'status missing')+'). Verify the disposition and whether this activity depends on it.');
    add('record',l.recordId,'Submittal '+l.number);add('task',l.activityId,l.activityId);
  }
  if (!contractorOnly && !baselineOnly) {
    for (const row of planned.filter(t=>/^(?:start |begin )?.*(?:abatement|demolition)/i.test(t.name)&&!/(submit|meeting|review|aha|preparatory)/i.test(t.name))) {
      const area=String(row.building||'').toUpperCase();
      const acceptance=tasks.find(t=>p6Area(t)===area && /^VA Final Acceptance\b/i.test(t.name) && finishOf(t) && finishOf(t)<finishOf(row));
      if (!acceptance) continue;
      lines.push('**Reconcile '+areaName(area)+'** · P6 shows final acceptance '+short(finishOf(acceptance))+' while the contractor plans '+row.name.replace(/^(?:start|begin) /i,'')+' through '+short(finishOf(row))+'. Request a current P6 update linking the work to acceptance.');
      taskRef(acceptance);
      const install=baseline.find(t=>p6Area(t)===area && /^VA Install Switch\b/i.test(t.name) && dateOf(t)>finishOf(acceptance));
      const sequence=acceptanceLogic(model.p6Schedule,acceptance,install,taskRef);
      if(sequence)lines.push(sequence);
      break;
    }
  }
  // Keep decisions and near-term work in view. Each underlying activity stays
  // available in the same answer, including carryovers in every affected week.
  lines.push(source.join(' · ')+'. Dates are planned. Field progress and approvals are unverified.');
  for (let i=0;i<3;i++) {
    const from=shiftDate(today,i*7), to=shiftDate(from,6);
    lines.push('### Week '+(i+1)+' · '+short(from)+' – '+short(to));
    const weekPlan=planned.filter(t=>overlaps(t,from,to));
    const weekP6=baseline.filter(t=>overlaps(t,from,to));
    if (!baselineOnly) {
      const byArea=new Map();
      for (const t of weekPlan) {
        const key=location(t);
        if(!byArea.has(key))byArea.set(key,[]);
        byArea.get(key).push(t);
      }
      for (const [area,rows] of byArea) {
        const text=rows.map(t=>dateOf(t)>=from ? t.name+' ('+period(t)+')' :
          t.name.replace(/^(?:start|begin) /i,'').replace(/^./,c=>c.toUpperCase())+' ('+(finishOf(t)>to?'continues':'through '+short(finishOf(t)))+')');
        lines.push('- **'+area+'** · '+text.join(' · '));
      }
      if (!weekPlan.length) lines.push('Contractor plan · No matching work shown this week.');
      else remainder.push({week:i+1,source:'Contractor plan',rows:weekPlan.map(t=>({text:location(t)+' · '+t.name+' · '+range(t)+' · row '+(t.row||'unknown')}))});
    }
    if (!contractorOnly) {
      const starts=weekP6.filter(t=>dateOf(t)>=from);
      const ongoing=weekP6.filter(t=>dateOf(t)<from);
      const summary=starts.length+' starts · '+ongoing.length+' carried over';
      const extra=[];
      // A short P6 list or an uncovered week merits an inline preview.
      const limit=weekPlan.length && starts.length>4 ? 0 : 4;
      if (weekP6.length) lines.push('P6 · '+summary);
      else if (baselineOnly || !weekPlan.length) lines.push('P6 · No matching work shown this week.');
      for (const [index,row] of [...starts,...ongoing].entries()) {
        const text=(w?'':location(row)+' · ')+row.name+' · '+(row.start&&row.finish?range(row):label(dateOf(row)))+' · '+row.id;
        if(index>=limit){extra.push({text,task:row.id});continue;}
        lines.push('- '+text);
        taskRef(row);
      }
      if (extra.length) remainder.push({week:i+1,source:'P6',additional:!!limit,rows:extra});
    }
  }
  lines.push('### Coordination and verification');
  if (due.length) lines.push(late.length+' already overdue · '+upcoming.length+' due during these three weeks ('+upcomingRfis+' RFIs, '+(upcoming.length-upcomingRfis)+' submittals). Verify impacts against the linked activities.');
  else lines.push('No open items with verified due dates through '+short(end)+' were found in this scope.');
  lines.push('Check actual starts and finishes with the contractor. Work spanning weeks appears in each affected week.');
  return remainder;
}

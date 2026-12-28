import {currentSubmittals} from './project-records-view.js';
import {day, label, range, projectToday, shiftDate} from './schedule-dates.js';
import {areaName, p6Area, scheduleWorkspaceActivities} from './p6-schedule-model.js?v=20261224-ui23';

const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Derive the picker from native work packages. Shared activities and records
// mentioning a building stay outside its baseline totals.
function scheduleAreas(schedule, lookahead, area) {
  const keys = new Set((schedule?.activities || []).map(p6Area).filter(Boolean));
  for (const row of lookahead?.activities || []) {
    const key = contractorArea(row);
    if (areaName(key)) keys.add(key);
  }
  if (area !== 'all' && areaName(area)) keys.add(area);
  keys.delete('all');
  return ['all', ...[...keys].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))];
}
function contractorArea(row) {
  const source = String(row.building || '').trim().toUpperCase();
  if (source==='UTILITY DUCTBANK') return 'SITE';
  if (/^\d{1,2}A?$/.test(source)) return p6Area({id:'BFV.'+source.padStart(2,'0')+'.'});
  return source;
}
function fiberReferences(schedule, area) {
  if (area==='all') return '';
  const rows = (schedule?.activities || []).filter(a=>{
    if (!/^BFV\.Fib\./i.test(a.id)) return false;
    const match = /^New Fiber Activation @ (?:Bldg\. (\d{2}A?)|Crescent House (BCH))$/i.exec(a.name);
    return match && p6Area({id:'BFV.'+(match[1]||match[2])+'.'})===area;
  });
  if (!rows.length) return '';
  return `<h3>Fiber activation · project schedule</h3>
    <p class="plan-note">Separate from the building activity count. Opens the project P6 record.</p>
    ${rows.map(a=>`<button class="plan-row" data-overview-p6-activity="${esc(a.id)}"><strong>${range(a)}</strong><span>${esc(a.name)}<small>${esc(a.id)}</small></span></button>`).join('')}`;
}
const byStart = (a,b) => day(a.start).localeCompare(day(b.start)) || day(a.finish).localeCompare(day(b.finish));
const events = (a, date) => day(a.start) === date || day(a.finish) === date;
const isOpen = a => !a.actualFinish && !/^(completed?|finished|closed)$/i.test(a.status || '');

// Report a document's own status only. Similar titles are not schedule links.
function relatedDocuments(records) {
  const data = currentSubmittals(records).filter(r=>!r.ambiguous).map(({data,record})=>({
    ...data, row:record.sourceRow, recordId:record.recordId
  }));
  const one = matches => matches.length===1 ? matches[0] : null;
  const direct = r => /^(building|bldg\.?)\s*#?\s*61$/i.test(String(r.location || '').trim());
  const ahas = data.filter(r=>/\bAHAs?\b/i.test(r.title) && /\babatement\b/i.test(r.title));
  const local = ahas.filter(direct);
  return {
    aha:one(local.length ? local : ahas.filter(r=>/^general$/i.test(r.location))),
    barrier:one(data.filter(r=>direct(r) && /construction barrier plan/i.test(r.title)))
  };
}

function statusOf(r) {
  const labels = {A:'Approved',AAN:'Approved as noted','D/RR':'Revise and resubmit',FIO:'For information only'};
  return labels[r.status] || r.status || 'Status unavailable';
}

export function scheduleFacts({schedule, lookahead, records=[], area='61', today=projectToday()}) {
  const all = area === 'all';
  const p6 = schedule?.activities || [];
  const activities = all ? p6 : scheduleWorkspaceActivities({id:'building-'+area.toLowerCase()},p6);
  const entries = (lookahead?.activities || []).filter(a=>all || contractorArea(a) === area);
  const contractor = entries.length > 0;
  const source = contractor ? entries : activities.filter(isOpen);
  const dated = source.filter(a=>day(a.start) && day(a.finish)).sort(byStart);
  const until = shiftDate(today,21);
  const current = dated.filter(a=>events(a,today));
  const ongoing = dated.filter(a=>day(a.start)<today && day(a.finish)>today);
  const next = dated.filter(a=>day(a.start)>today && day(a.start)<=until);
  const later = dated.filter(a=>day(a.start)>until);
  const past = dated.filter(a=>day(a.finish)<today).sort((a,b)=>day(b.finish).localeCompare(day(a.finish)));
  const checks = [];
  // Compare dates only. Never infer an approval, a delay or a one-to-one P6 match.
  const b61 = entries.filter(a=>String(a.building)==='61');
  const aha = b61.find(a=>/\bAHA\b.*abatement/i.test(a.name));
  const abatement = b61.find(a=>/^start .*abatement/i.test(a.name));
  const barrier = b61.find(a=>/^install construction barrier/i.test(a.name));
  const documents = b61.length ? relatedDocuments(records) : {};
  const references = new Map();
  if (barrier && documents.barrier) references.set(barrier,documents.barrier);
  if (aha && documents.aha) references.set(aha,documents.aha);
  const acceptance = activities.find(a=>a.id.startsWith('BFV.61.') && /^VA Final Acceptance\b/i.test(a.name));
  if (abatement && aha && day(abatement.start) && day(aha.finish)>day(abatement.start)) {
    const general = /^general$/i.test(documents.aha?.location);
    checks.push({title:general?'Does the general AHA cover Building 61?':'Confirm the abatement AHA date',
      text:`Abatement starts ${label(abatement.start)}. The plan shows AHA submission ending ${label(aha.finish)}.`,
      rows:[aha.row,abatement.row]});
  }
  if (abatement && day(acceptance?.finish) && day(acceptance.finish)<day(abatement.finish)) {
    checks.push({title:'Ask for an updated acceptance date', text:`P6 lists VA final acceptance on ${label(acceptance.finish)}. The contractor plans abatement through ${label(abatement.finish)}.`, rows:[abatement.row], activity:acceptance});
  }
  return {today,until,area,activities,references,contractor,current,ongoing,next,later,past,checks,entries};
}

function planRows(items, facts) {
  return items.map(a=>{
    const scope = facts.area==='all' ? (areaName(a.building) || a.building || a.id) : '';
    const doc = facts.references.get(a);
    const documentName = /barrier plan/i.test(doc?.title) ? "Barrier plan" : "Abatement AHA";
    const status = doc ? `<small class="plan-status">${documentName} · ${esc(doc.location)} · ${esc(statusOf(doc))} · Submittal ${esc(doc.submittalNumber)}</small>` : '';
    const title = `<span>${scope?`<small>${esc(scope)}</small>`:''}${esc(a.name)}${status}</span>`;
    const dates = `<strong>${range(a)}</strong>`;
    if (!facts.contractor) return `<button class="plan-row" data-p6-activity="${esc(a.id)}">${dates}${title}</button>`;
    if (doc?.recordId) return `<button class="plan-row" data-record="${esc(doc.recordId)}">${dates}${title}</button>`;
    return `<div class="plan-row">${dates}${title}</div>`;
  }).join('');
}

export function planPreview(options) {
  const facts = scheduleFacts(options);
  const {current,ongoing,next,later,contractor,today} = facts;
  const first = next[0] || later[0];
  if (!contractor && !facts.activities.length) return '';
  return `<div class="plan-preview">
    <div class="plan-heading"><h2>${esc(areaName(facts.area) || options.name)} · ${label(today)}</h2>
    <button ${options.workspace?'data-workspace-section':'data-overview-pilot'}="schedule">Open schedule →</button></div>
    <p class="plan-note">${contractor?'Contractor plan · '+label(options.lookahead.documentDate):'P6 plan'} · Field progress unconfirmed</p>
    <h3>Today</h3>${current.length?planRows(current.slice(0,3),facts):ongoing.length?'':'<p>No work listed today.</p>'}
    ${planRows(ongoing.slice(0,2),facts)}
    ${first?`<h3>Next start</h3>${planRows([first],facts)}`:''}
  </div>`;
}

function planMarkup(facts,schedule,lookahead) {
  const {current,ongoing,next,later,past,checks,contractor,area,today,until} = facts;
  const group = (heading,items) => items.length ? `<h3>${heading}</h3>${planRows(items,facts)}` : '';
  const source = contractor ? `Contractor plan dated ${label(lookahead.documentDate)}${area==='SITE'?' · Utility Ductbank':area==='all'?' · Only areas listed in this lookahead':''}`
    : facts.activities.length ? `P6 last scheduled ${label(schedule?.summary?.projectDataDate)} · No contractor plan listed for this area`
    : 'No dated plan available for this area';
  const folded = (heading,items) => items.length ? `<details><summary>${heading} (${items.length})</summary>${planRows(items,facts)}</details>` : '';
  return `<p class="plan-note">${source} · Field progress unconfirmed</p>
    <h3>Today · ${label(today)}</h3>
    ${current.length ? planRows(current,facts) : ongoing.length?'':'<p>No work listed today.</p>'}
    ${planRows(ongoing,facts)}
    ${group('Upcoming starts through '+label(until),next)}
    ${!next.length && later.length ? group('Next listed start',later.slice(0,1)) : ''}
    ${!next.length && !later.length ? '<p>No later starts listed in this plan.</p>':''}
    ${checks.length?`<aside class="plan-checks"><h3>Confirm with the contractor${area==='all'?' · Building 61':''}</h3>
    ${checks.map(c=>`<p><strong>${esc(c.title)}</strong> · ${esc(c.text)}</p>`).join('')}</aside>`:''}
    ${fiberReferences(schedule,area)}
    ${folded('Later starts',next.length?later:later.slice(1))}
    ${folded('Earlier dates',past)}
    <details><summary>Source dates and records</summary>
    ${contractor?`<p>${esc(lookahead.sourceFile)} · Page ${esc(lookahead.sourcePage)} · Rows ${facts.entries.map(a=>esc(a.row)).join(', ')}</p>`:''}
    ${schedule?`<p>${esc(schedule.sourceFile)} · P6 last scheduled ${label(schedule.summary?.projectDataDate)}</p>`:'<p>P6 schedule unavailable.</p>'}
    ${[...facts.references.values()].map(r=>`<p>Submittal ${esc(r.submittalNumber)} · ${esc(r.title)} · ${esc(r.location)} · ${esc(statusOf(r))} · Revision ${esc(r.revision || 'unlisted')} · Row ${esc(r.row)}</p>`).join('')}
    ${checks.map(c=>`<p>${esc(c.title)} · PDF row(s) ${c.rows.map(esc).join(', ')} ${c.activity?`<button data-p6-activity="${esc(c.activity.id)}">Open ${esc(c.activity.id)}</button>`:''}</p>`).join('')}
    </details>`;
}

export function renderSchedule({schedule,lookahead,records,workspace,selected={},renderP6,today=projectToday()}) {
  const area = workspace ? workspace.id.replace(/^building-/,'').toUpperCase() : selected.scheduleArea || '61';
  const facts = scheduleFacts({schedule,lookahead,records,area,today});
  const view = selected.p6Display || (workspace ? 'gantt' : 'plan');
  const title = areaName(area) || workspace?.name;
  const details = selected.p6ActivityId;
  const tabs = [['plan','Plan'],['gantt','P6 Gantt'],['list','P6 list']];
  // The original P6 baseline can be months away from today's date. Anchor a
  // building chart to its own first dated activity, not an empty 'today' window.
  const firstDated = facts.activities.map(a=>day(a.start)).filter(Boolean).sort()[0];
  const chartSelected = view==='gantt' && area!=='all' && !selected.p6Anchor
    ? {...selected,p6Display:view,p6GanttFit:selected.p6GanttFit||'all',p6Anchor:firstDated||today,p6Zoom:selected.p6Zoom||'quarter'}
    : {...selected,p6Display:view};
  const content = details || view!=='plan' ? renderP6(schedule,chartSelected,facts.activities,today) : planMarkup(facts,schedule,lookahead);
  return `<section class="next-p6-schedule simple-plan" tabindex="-1">
    <div class="plan-heading ${workspace?'building-schedule-heading':''}"><h2>${workspace?esc(title)+' schedule':'Schedule'}</h2>
    ${workspace || details?'':`<select aria-label="Schedule area" data-schedule-area>${scheduleAreas(schedule,lookahead,area).map(key=>`<option value="${esc(key)}" ${key===area?'selected':''}>${esc(areaName(key))}</option>`).join('')}</select>`}</div>
    ${details?'':`<div class="next-p6-display">${tabs.map(([key,name])=>`<button data-p6-display="${key}" aria-pressed="${key===view}">${name}</button>`).join('')}</div>`}
    ${content}</section>`;
}

import {submittalRows, rfiRows, recordButton} from './project-records-view.js?v=20261224-ui26';
import {scheduleWorkspaceActivities} from './p6-schedule-model.js?v=20261224-ui26';
import {analyzeP6Schedule} from './p6-schedule-controls.js?v=20261224-ui26';
import {scheduleFacts} from './schedule-facts.js?v=20261224-ui26';
import {projectToday, day, label, shiftDate} from './schedule-dates.js';

const esc = v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function portfolioRows(model,today=projectToday()) {
  const records=(model.records||[]).filter(r=>['rfi','submittal'].includes(r.recordType));
  const activities=model.p6Schedule?.activities||[];
  const rows=(model.workspaces||[]).map(w=>{
    const c=model.workspaceConnections?.[w.id]||{};
    const tasks=scheduleWorkspaceActivities(w,activities);
    const first=tasks.map(t=>day(t.start)).filter(Boolean).sort()[0];
    const last=tasks.map(t=>day(t.finish)).filter(Boolean).sort().at(-1);
    const acceptance=tasks.find(t=>day(t.finish||t.start)>=today&&/^VA Final Acceptance\b/i.test(t.name));
    const {starting}=analyzeP6Schedule({activities:tasks},{today});
    const next=tasks.filter(t=>day(t.start)>=today&&!t.actualFinish&&!/^(completed?|finished|closed)$/i.test(t.status||''))
      .sort((a,b)=>day(a.start).localeCompare(day(b.start))||a.id.localeCompare(b.id))[0];
    const plan=scheduleFacts({schedule:{activities:tasks},lookahead:model.contractorLookahead,records,area:w.id.replace(/^building-/,'').toUpperCase(),today});
    const contractor=plan.contractor&&plan.entries.filter(a=>day(a.start)>=today).sort((a,b)=>day(a.start).localeCompare(day(b.start)))[0];
    const rfis=rfiRows(records,w,'all','',today);
    const subs=submittalRows(records,w,c.relatedSubmittals);
    const identified=subs.filter(r=>r.scope!=='Shared specification');
    const open=rfis.filter(r=>r.open);
    const pending=identified.filter(r=>r.open||r.revise);
    const due=[...open,...pending].filter(r=>r.due).sort((a,b)=>a.due.localeCompare(b.due))[0];
    const drawings=c.drawings?.length||0,specs=c.indexedSpecifications?.length||0;
    return {w,first,last,acceptance,finishing:tasks.filter(t=>day(t.finish)>=today&&!t.actualFinish).sort((a,b)=>day(a.finish).localeCompare(day(b.finish)))[0],firstDue:due,contractor,checks:plan.checks.length,pilot:w.id==='building-61',next,starts:starting.length,activities:tasks.length,drawings,specs,
      identifiedIds:[...rfis,...identified].map(r=>r.record.recordId),records:rfis.length+identified.length,rfis:rfis.length,subs:subs.length,shared:subs.length-identified.length,
      open:open.length,pending:pending.length,due:due?.due||'',attention:open.length+pending.length,
      gaps:!tasks.length||!drawings||!specs};
  });
  const natural=(a,b)=>String(a.w.buildingId||a.w.name).localeCompare(String(b.w.buildingId||b.w.name),'en',{numeric:true});
  const soon=(a,b)=>(day(a.next?.start)||'9999').localeCompare(day(b.next?.start)||'9999');
  rows.sort(natural).forEach((r,i)=>r.order=i);
  rows.sort((a,b)=>soon(a,b)||natural(a,b)).forEach((r,i)=>r.chronological=i);
  return rows.sort((a,b)=>Number(b.pilot)-Number(a.pilot)||Number(!!b.attention)-Number(!!a.attention)||
    (a.due||'9999').localeCompare(b.due||'9999')||b.attention-a.attention||Number(!!b.starts)-Number(!!a.starts)||soon(a,b)||natural(a,b));
}

function projectReview(records,rows,today){
  const matched=new Set(rows.flatMap(r=>r.identifiedIds));
  const subs=submittalRows(records).filter(r=>(r.open||r.revise)&&!matched.has(r.record.recordId));
  const rfis=rfiRows(records,null,'open','',today).filter(r=>!matched.has(r.recordId));
  if(!subs.length&&!rfis.length)return '';
  const group=(label,items)=>items.length?`<div><h3>${label} · ${items.length}</h3>${items.map(r=>recordButton(r,today)).join('')}</div>`:'';
  return `<details class="portfolio-other"><summary>No building match · ${rfis.length} RFIs and ${subs.length} submittals</summary>
    <p>Includes general project work and records without a clear location. A shared specification alone does not assign work to a building.</p>
    <div class="desk-grid">${group('RFIs',rfis)}${group('Open or revise',subs)}</div></details>`;
}

function icon(key){
 const d={
   building:'M3 21h18M5 21V5l10-3v19m0-12 5 2v10M8 8h.5M11.5 7h.5M8 12h.5M11.5 11h.5M8 16h.5M11.5 15h.5',
   site:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',
   mcr:'M3 3h18v7H3zM3 14h18v7H3zM6 6.5h1M6 17.5h1M14 6.5h4M14 17.5h4',
   arrow:'M5 12h14m-6-6 6 6-6 6',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
   clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
   calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
   flag:'M5 21V4h13l-3 5 3 5H5',
   alert:'M12 3 2 20h20L12 3zm0 6v4m0 3v.5',
   schedule:'M3 3v18h18M6 6h7m-4 5h10m-6 5h7',
   drawings:'M3 4h18v16H3zM10 4v6H3m7 10v-6m5-4h6',
   specifications:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
   rfis:'M3 4h18v13H9l-5 4v-4H3zM10 9a2 2 0 1 1 3 1.7L12 12m0 2v.1',
   submittals:'M6 3h9l4 4v14H5V3h1m8 0v5h5M8 14l3 3 5-6'
 };
 return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"><path d="${d[key]||d.building}"/></svg>`;
}
function skyline(){
 // Isometric line work is decorative, independent of the construction drawings.
 const block=(x,y,n,m,h)=>{
   let lines='';
   for(const [k,dir] of [[n,-1],[m,1]]){
     for(let i=0;i<=k;i++)lines+=`M${i*dir*12} ${-i*4}v${h}`;
     for(let j=0;j<=h;j+=12)lines+=`M0 ${j}l${dir*k*12} ${-k*4}`;
   }
   return `<g transform="translate(${x} ${y})"><path fill="#17453d" d="M0 0l${-n*12} ${-n*4} 0 ${h} ${n*12} ${n*4} ${m*12} ${-m*4} 0 ${-h}Z"/><path fill="#24594d" d="M0 0l${-n*12} ${-n*4} ${m*12} ${-m*4} ${n*12} ${n*4}Z"/><path fill="none" d="${lines}"/></g>`;
 };
 return `<svg class="project-skyline" viewBox="0 0 540 170" aria-hidden="true" stroke="#91cebd" stroke-width=".85">
 <path fill="none" d="M0 118l354-118M0 166L490 3M204 170L540 58M0 0l510 170M90 0l450 150M244 0l296 99M20 82h520M104 26h436"/>
 ${block(444,65,11,6,60)}${block(130,91,8,5,48)}${block(293,68,11,5,84)}${block(280,31,3,2,12)}${block(375,106,6,8,48)}${block(213,126,6,5,36)}
 </svg>`;
}

function projectHeader(model,today,rows) {
  const {identity={},records=[],p6Schedule:schedule,contractorLookahead:plan}=model;
  const controls=analyzeP6Schedule(schedule,{today});
  const events=new Set([...controls.starting,...controls.finishing].filter(t=>day(t.start)===today||day(t.finish)===today).map(t=>t.id));
  const subs=submittalRows(records),rfis=rfiRows(records,null,'open','',today);
  const open=subs.filter(r=>r.open),revise=subs.filter(r=>r.revise);
  const assigned=[...rfis,...open,...revise].filter(r=>r.ownerLabel||r.owner).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
  const past=[...rfis,...open].filter(r=>r.due&&r.due<today).sort((a,b)=>a.due.localeCompare(b.due));
  const metric=(n,label,attrs)=>`<button ${attrs}><strong>${n}</strong><span>${label}</span>${icon('arrow')}</button>`;
  const list=(id,label,items,expanded=false)=>`<details class="mc-queue" id="${id}"${expanded?' open':''}><summary>${label} · ${items.length}</summary><div class="project-register">${items.map(r=>recordButton(r,today)).join('')||'<p>No matching records in this import.</p>'}</div></details>`;
  const pastDuePanel=`<section class="past-due-priority" id="past-records" aria-labelledby="past-due-title"><h2 id="past-due-title">Past due records <span>${past.length}</span></h2><p>Open project records with due dates before today. Review the responsible party and current status.</p><div class="project-register">${past.map(r=>recordButton(r,today)).join('')||'<p>No past-due records in the current import.</p>'}</div></section>`;
  return `<div class="project-brief">
    ${skyline()}
    <div class="project-lead"><span>${esc(identity.number)} &nbsp; / &nbsp; ${label(today)}</span>
    <h1>${esc(identity.name||'Building workspaces')}</h1>
    <p class="portfolio-stats">${schedule?`P6 baseline ${label(schedule.summary?.projectDataDate)} · ${controls.total.toLocaleString('en-US')} activities`:'P6 unavailable'}${plan?.documentDate?` &nbsp; / &nbsp; Contractor plan ${label(plan.documentDate)}`:''}</p></div>
    <div class="project-metrics">
    ${metric(events.size,'P6 starts & finishes today','data-overview-brief="today"')}
    ${metric(rfis.length,'Open RFIs','data-register-open="rfis" data-record-filter="open"')}
    ${metric(open.length,'Open submittals','data-register-open="submittals" data-record-filter="open"')}
    ${metric(revise.length,'Revise & resubmit','data-register-open="submittals" data-record-filter="revise"')}
    ${metric(past.length,'Past due records','data-show-queue="past-records" aria-controls="past-records" aria-expanded="true"')}
    </div>
  </div>
  ${pastDuePanel}
  <div class="project-review">
    <span class="review-label">Needs attention</span>
    <button data-overview-brief="outstanding">${controls.overdue.length} past P6 finishes to confirm ${icon('arrow')}</button>
    ${list('assigned-records','Ball in court',assigned)}
    ${projectReview(records,rows,today)}
    ${model.identityReview?.length ? `<details class="portfolio-other" id="id-review"><summary>Check record IDs · ${model.identityReview.length}</summary>
      <p>Confirm the number and revision in Procore. These rows are excluded from totals.</p>
      ${model.identityReview.map(r=>`<p><strong>${esc(r.title)}</strong> · ${esc(r.file)} row ${esc(r.row)} · ${esc(r.issue)} ${esc(r.number||'')}${r.revision?` · Rev ${esc(r.revision)}`:''} · ${esc(r.status)}</p>`).join('')}
      </details>` : ''}
  </div>`;
}

function card(r,i,today,domain){
 const {w,contractor,next}=r,id=esc(w.id),name=esc(w.name),primary=contractor||next;
 const button=(tab,content,description,attrs='')=>`<button data-portfolio-open="${id}" data-portfolio-tab="${tab}" aria-label="${name} · ${esc(description)}" title="${esc(description)}" ${attrs}>${content}</button>`;
 const count=(tab,n,label)=>button(tab,`${n||'—'}<span>${label}</span>${tab==='submittals'&&r.shared?`<small>${r.shared} shared</small>`:''}`,`${n} ${label}${tab==='submittals'&&r.shared?' including '+r.shared+' shared':''}`,`class="portfolio-count"`);
 const schedule=(body,attrs,description)=>`<button data-open-building="${id}" data-open-tab="schedule" ${attrs} title="${esc(description)}">${body}</button>`;
 const start=(item,isPlan)=>{
   if(!item)return '<p class="mc-quiet">No future starts in the current schedule.</p>';
   const date=label(item.start);
   const text=String(item.name||'Untitled activity').replace(/\s*\[(?:Bldg\.?|Building|MCR)[^\]]*\]\s*$/i,'');
   return schedule(`<span class="card-kicker">${icon('calendar')}${isPlan?'Contractor plan':'Next P6 start'} <b>${date}</b></span><strong>${esc(text)}</strong>`,
     `class="card-task" ${isPlan?'data-contractor="true"':`data-next-task="${esc(item.id)}"`}`,`${item.name} · ${date}`);
 };
 const event=contractor?next:r.acceptance||r.finishing;
 const secondary=event?schedule(`<span>${icon(contractor?'clock':'flag')}${contractor?'Next P6 start':r.acceptance?'VA acceptance':'Next P6 finish'}</span><b>${label(contractor?event.start:event.finish||event.start)}</b>`,
   `class="card-event" data-next-task="${esc(event.id)}"`,event.name):'<div class="card-event mc-quiet">No later milestone listed</div>';
 const pct=date=>Math.max(0,Math.min(100,100*(Date.parse(date)-domain.start)/domain.spanMs));
 const bar=r.first&&r.last?`<span class="card-track"><i style="left:${pct(r.first)}%;width:${Math.max(.35,pct(r.last)-pct(r.first))}%"></i><u style="left:${pct(today)}%"></u></span>
   <span class="card-endpoints"><span>${label(r.first)}</span><span>${label(r.last)}</span></span>`:'';
 const actions=[
   r.checks?schedule(`${r.checks} date checks`,'data-contractor="checks"','Compare contractor and P6 dates'):'',
   r.open?button('rfis',`${r.open} open RFI${r.open===1?'':'s'}`,'Open RFIs','data-queue="open"'):'',
   r.pending?button('submittals',`${r.pending} submittal${r.pending===1?'':'s'}`,'Open or revise · building references','data-queue="action"'):''
 ].join('');
 const soon=r.starts?schedule(`${r.starts} P6 start${r.starts===1?'':'s'} in 21 days`,'data-starts="true"','Show upcoming P6 starts'):'';
 const notice=r.due?`<button class="card-due ${r.due<today?'late':''}" data-record="${esc(r.firstDue.record.recordId)}" title="${esc(r.firstDue.title)}">${icon('clock')}${r.due<today?'Past due':'Due'} ${label(r.due)} · ${esc(r.firstDue.ownerLabel||r.firstDue.owner||r.firstDue.number)}</button>`:'';
 return `<article class="portfolio-row ${r.pilot?'portfolio-pilot':''}" data-workspace-search="${esc(`${w.name} ${w.buildingId||''} ${w.id}`.toLowerCase())}"
  data-portfolio-records="${r.records}" data-portfolio-drawings="${r.drawings}" data-portfolio-p6="${r.activities}"
  data-attention="${r.attention}" data-starting="${r.starts}" data-gaps="${Number(r.gaps)}" data-priority="${i}" data-number="${r.order}" data-date="${r.chronological}">
  <div class="card-head"><span class="card-icon">${icon(w.id.slice(9))}</span>
  <button class="portfolio-building" data-workspace="${id}" title="${name}">${name}${r.pilot?'<small>Pilot</small>':''}${icon('arrow')}</button></div>
  <div class="card-body">${start(primary,!!contractor)}${secondary}
    <div class="card-actions">${actions||`<span>${r.records?'No open items linked':'No building-specific RFIs or submittals'}</span>`}</div>
    <div class="card-note">${notice}${soon}</div>
  </div>
  ${button('schedule',`${r.activities}<span> P6 activities</span><b>${icon('schedule')} Gantt</b>${bar}`,`${r.activities} P6 activities · full baseline on project scale, tick marks today`,'class="portfolio-count card-range"')}
  <div class="card-library">${count('drawings',r.drawings,'Drawings')}${count('specifications',r.specs,'Specs')}${count('submittals',r.subs,'Submittals')}${count('rfis',r.rfis,'RFIs')}</div>
 </article>`;
}

export function buildingBrief(model,workspace){
 const r=portfolioRows({...model,workspaces:[workspace]})[0],item=r.contractor||r.next;
 const related=r.subs-r.shared;
 return `<div class="building-brief workspace-data-line">
   <div><small>${r.contractor?'Next contractor start':'Next P6 start'}</small>${item?`<button data-brief-plan ${r.contractor?'data-contract="yes"':`data-task="${esc(item.id)}"`}>${label(item.start)} · ${esc(item.name)}</button>`:'No upcoming start listed'}</div>
   <div><small>Needs review</small><span>${r.open?`<button data-register-open="rfis" data-record-filter="open">${r.open} open RFIs</button>`:''}
   ${r.pending?`<button data-register-open="submittals" data-record-filter="action">${r.pending} submittals</button>`:''}
   ${r.checks?`<button data-brief-plan data-contract="checks">${r.checks} date checks</button>`:''}
   ${r.attention||r.checks?'':r.records?'No open items linked':'No building-specific RFIs or submittals'}</span></div>
   <div><small>Source coverage</small>${r.activities} P6 baseline activities · ${related} identified submittals · ${r.shared} shared</div>
 </div>`;
}

export function workspaceDirectoryPage(model){
 const today=projectToday(),rows=portfolioRows(model,today),total=rows.length;
 const dates=(model.p6Schedule?.activities||[]).flatMap(a=>[day(a.start),day(a.finish)]).filter(Boolean).sort();
 const start=Date.parse(dates[0]),spanMs=Math.max(86400000,Date.parse(dates.at(-1))-start);
 const filters=[['all','All buildings',total],['attention','Open items',rows.filter(r=>r.attention).length],
   ['starting','Starts within 21 days',rows.filter(r=>r.starts).length],['records','Matched records',rows.filter(r=>r.records).length],
   ['no-records','No record match',rows.filter(r=>!r.records).length],['gaps','Missing links',rows.filter(r=>r.gaps).length]];
 return `<main class="next-main workspace-directory portfolio-command">
   ${projectHeader(model,today,rows)}
   ${model.missingCatalogs?.length?`<p role="alert">Some drawing catalogs did not load. Reload to retry · ${esc(model.missingCatalogs.join(', '))}</p>`:''}
   <div class="portfolio-tools"><h2>Building workspaces <span data-portfolio-visible role="status">${total}</span></h2>
     <label>${icon('search')}<input type="search" data-workspace-search-input aria-label="Find building" placeholder="Find building or area"></label>
     <select data-portfolio-filter aria-label="Filter buildings">${filters.map(([key,title,n])=>`<option value="${key}">${title} (${n})</option>`).join('')}</select>
     <select data-portfolio-sort aria-label="Sort workspaces"><option value="priority">Priority first</option><option value="number">Building number</option><option value="date">Next P6 start</option></select>
     <button data-portfolio-reset hidden>Reset</button>
   </div>
   <p class="portfolio-key" data-portfolio-note></p>
   <div class="portfolio-grid">${rows.map((r,i)=>card(r,i,today,{start,spanMs})).join('')}</div>
   <p data-workspace-empty hidden>No buildings match. Try another number or reset the filters.</p>
 </main>`;
}

import {label, range, projectToday} from './schedule-dates.js';
import { searchP6Activities } from './p6-schedule-model.js?v=20261224-ui23';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date = v => String(v || '').slice(0,10);
const epoch = v => Date.parse(date(v)+'T12:00:00Z');
const plus = (d,n) => new Date(epoch(d)+n*86400000).toISOString().slice(0,10);
export function ganttWindow(anchor, zoom='month') {
 const days = zoom==='week'?56:zoom==='quarter'?365:168;
 const start=plus(anchor,-Math.floor(days/7));
 return {start,end:plus(start,days),days};
}
export function ganttFullRange(activities=[]) {
 const dates=activities.flatMap(a=>[date(a.start),date(a.finish)]).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(epoch(d))).sort();
 if(!dates.length)return null;
 const start=plus(dates[0],-7),end=plus(dates.at(-1),7);
 return {start,end,days:Math.round((epoch(end)-epoch(start))/86400000)};
}
export function ganttRows(snapshot,{query='',status='',workspace=null,window=null,scope='window',offset=0,limit=60,floatOnly=false}={}) {
 const all=searchP6Activities(snapshot,{query,status,workspace,offset:0,limit:Number.MAX_SAFE_INTEGER}).rows;
 const filtered=all.filter(a=>{
  if(floatOnly && (String(a.totalFloatHours??'').trim()===''||!Number.isFinite(Number(a.totalFloatHours))||Number(a.totalFloatHours)>0))return false;
  if(scope!=='window'||!window)return true;
  return Number.isFinite(epoch(a.start))&&Number.isFinite(epoch(a.finish))&&epoch(a.start)<=epoch(window.end)&&epoch(a.finish)>=epoch(window.start);
 });
 filtered.sort((a,b)=>date(a.start).localeCompare(date(b.start))||a.id.localeCompare(b.id));
 return {total:filtered.length,offset,limit,rows:filtered.slice(offset,offset+limit)};
}
export function renderP6Gantt(snapshot,selected={},workspace=null,{today=projectToday()}={}) {
 const zoom=selected.p6Zoom||'week',anchor=selected.p6Anchor||today;
 const filters={query:selected.p6Query||'',status:selected.p6Status||'',workspace,floatOnly:!!selected.p6FloatOnly};
 const full=selected.p6GanttFit==='all'
   ? ganttFullRange(ganttRows(snapshot,{...filters,scope:'all',limit:Number.MAX_SAFE_INTEGER}).rows)
   : null;
 const window=full||ganttWindow(anchor,zoom);
 const result=ganttRows(snapshot,{...filters,window,scope:selected.p6GanttScope||'window',offset:selected.p6Offset||0});
 const span=window.days+1;
 const x=d=>(epoch(d)-epoch(window.start))/86400000;
 // At the narrowest supported scale the plot is ~540px wide. Leave room
 // for the full month/day label and mark the year on rollover.
 const ticks=[],step=full?Math.max(7,Math.ceil(span/8)):zoom==='week'?7:zoom==='quarter'?49:22;
 for(let i=0;i+span/9<=span;i+=step){
   const tick=plus(window.start,i);
   const year=i===0 || tick.slice(0,4)!==plus(window.start,i-step).slice(0,4);
   ticks.push(`<span title="${label(tick)}" style="left:${100*i/span}%;top:5px;line-height:1.12">${label(tick).split(',')[0]}${year?'<br>'+tick.slice(0,4):''}</span>`);
 }
 const now=x(today);
 const todayLine=now>=0&&now<span?`<line x1="${now+.5}" x2="${now+.5}" y1="0" y2="32" stroke="#b85913" stroke-width="2" vector-effect="non-scaling-stroke"/>`:'';
 const grid=ticks.map((_,i)=>`<line x1="${i*step}" x2="${i*step}" y1="0" y2="32" stroke="#dbe6df" vector-effect="non-scaling-stroke"/>`).join('');
 const rows=result.rows.map(a=>{
   const start=Math.max(0,x(a.start)),end=Math.min(span,x(a.finish)+1);
   const bar=end>start?`<rect x="${start}" y="11" width="${Math.max(end-start,span/240)}" height="10" fill="#317554"/>`:'';
   return `<button class="timeline-row" data-p6-gantt-activity="${esc(a.id)}" title="${esc(a.id)} · ${range(a)}">
     <span>${esc(a.name)}<strong>${range(a)}</strong><small style="display:block;color:#536b60">${esc(a.id)}</small></span>
     <svg aria-hidden="true" viewBox="0 0 ${span} 32" preserveAspectRatio="none">${grid}${bar}${todayLine}</svg></button>`;
 }).join('');
 return `<div class="next-gantt">
   <div class="next-gantt-controls"><button data-p6-gantt-fit="all" aria-pressed="${!!full}">${selected.scheduleArea==='all'?'Entire project':selected.p6Query||selected.p6FloatOnly||selected.p6Status||(selected.p6Focus&&selected.p6Focus!=='all')?'Fit matches':'Entire building'}</button><button data-p6-gantt-fit="window" aria-pressed="${!full}">Date window</button><button data-p6-gantt-shift="prev" data-anchor="${esc(anchor)}" data-zoom="${esc(zoom)}">← Earlier</button><button data-p6-gantt-today>Today</button><button data-p6-gantt-shift="next" data-anchor="${esc(anchor)}" data-zoom="${esc(zoom)}">Later →</button>
   <select data-p6-zoom aria-label="Chart scale">${[['week','8 weeks'],['month','24 weeks'],['quarter','1 year']].map(([key,name])=>`<option value="${key}" ${zoom===key?'selected':''}>${name}</option>`).join('')}</select>
   <strong>${label(window.start)} – ${label(window.end)}</strong></div>
   <p class="plan-note">${full?'Full baseline date range · ':''}${result.total} activities in chart range · Bars are planned dates${todayLine?' · Orange line marks today':''}</p>
   ${rows?`<div class="next-gantt-scroll"><div class="timeline">
     <div class="timeline-row timeline-head"><span>Activity and planned dates</span><div>${ticks.join('')}</div></div>
     ${rows}</div></div>`:'<p>No matching activities in these dates. Try a wider scale or another date range.</p>'}
   ${result.total>result.limit?`<div class="next-gantt-pagination"><button data-p6-page="prev" ${result.offset<=0?'disabled':''}>Previous</button><span>${result.offset+1}–${result.offset+result.rows.length} of ${result.total}</span><button data-p6-page="next" ${result.offset+result.limit>=result.total?'disabled':''}>Next</button></div>`:''}
   <details><summary>More chart options</summary><label><input type="checkbox" data-p6-gantt-float ${selected.p6FloatOnly?'checked':''}> Only activities with zero or negative float</label>
   <label> Show <select data-p6-gantt-scope><option value="window" ${selected.p6GanttScope!=='all'?'selected':''}>Visible dates</option><option value="all" ${selected.p6GanttScope==='all'?'selected':''}>Include off-screen activities</option></select></label></details>
 </div>`;
}

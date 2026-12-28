import {effectiveRecord} from './structured-records.js';
import {analyzeRfiRegister,filterRfiEntries} from './rfi-register-intelligence.js';
import {matchesBuilding} from './building-source-scope.js?v=20261224-ui25';
import {workspaceRfiLinks,explicitScope} from './workspace-rfi-links.js?v=20261224-ui25';
import {label,projectToday} from './schedule-dates.js';

const esc = v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text = v=>String(v??'').trim();
const statusNames = {A:'Approved',AAN:'Approved as noted','D/RR':'Revise and resubmit',FIO:'For information only'};
export const statusName = s=>statusNames[text(s)] || text(s) || 'Status unavailable';
export const specKey = v=>text(v).split(/\s+[-–—]\s+/)[0].replace(/\s/g,'').toUpperCase();
const normalized = record=>effectiveRecord(record).effective;
const sheetKey = v=>text(v).toUpperCase().replace(/[\s-]/g,'');
export function referencedSheets(record,sheets) {
  const d=normalized(record);
  const references = [d.drawingReference,d.title,d.description,d.question,d.response].join(' ');
  const names = new Set([...references.matchAll(/\b(?:MCR|\d{1,3})[A-Z]{1,4}[- ]?\d{3}(?:\.\d+)?[A-Z]?\b/gi)].map(m=>sheetKey(m[0])));
  return sheets.filter(s=>names.has(sheetKey(s.sheetNumber||s)));
}

// Only order comparable series. Mixed or missing labels stay visible.
export function currentSubmittals(records) {
  const groups=new Map(),result=[];
  for(const record of records) {
    if(record.recordType!=='submittal')continue;
    const d=normalized(record), number=text(d.submittalNumber);
    const key=JSON.stringify([record.projectId,number||record.recordId]);
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push({record,data:d,revision:text(d.revision).toUpperCase()});
  }
  for(const items of groups.values()) {
    const values=items.map(x=>x.revision);
    const numbered=values.every(v=>/^\d+$/.test(v));
    const lettered=values.every(v=>/^(0|[A-Z])$/.test(v));
    const rank=v=>numbered?Number(v):v==='0'?0:v.charCodeAt(0)-64;
    if(items.length>1 && ((!numbered&&!lettered)||new Set(values.map(rank)).size!==items.length)){
      for(const item of items)result.push({...item,history:[],ambiguous:true});
      continue;
    }
    const [first,...history]=items.sort((a,b)=>rank(b.revision)-rank(a.revision));
    result.push({...first,history});
  }
  return result;
}

const byDue = (a,b)=>(a.due||'9999').localeCompare(b.due||'9999')||a.number.localeCompare(b.number,undefined,{numeric:true});
function ownerLabel(value) {
  const names=text(value).split(/[\r\n;]+/).map(text).filter(Boolean);
  return names.length>1?`${names[0]} + ${names.length-1} more`:names[0]||'';
}
export function submittalRows(records,workspace=null,related=[]) {
  const key=workspace?.id.replace(/^building-/,'').toUpperCase();
  const ids=new Set(related.map(r=>r.recordId));
  return currentSubmittals(records).flatMap(item=>{
    const d=item.data, status=text(d.status), number=text(d.submittalNumber);
    const locations=explicitScope(d.location), titles=explicitScope(d.title);
    const direct=!key||matchesBuilding(locations,key);
    const mentioned=!!key&&matchesBuilding(titles,key);
    const described=!!key&&matchesBuilding(explicitScope(d.description),key);
    const cited=key&&workspace.sourceSheets?.length?referencedSheets(item.record,workspace.sourceSheets):[];
    const scope=direct?text(d.location):mentioned?'Named in title':cited.length?'Sheet '+cited.map(s=>s.sheetNumber||s).join(', '):described?'Named in description':'Shared specification';
    if(scope==='Shared specification'&&(!ids.has(item.record.recordId)||locations.length||titles.length||explicitScope(d.description).length))return [];
    const open=/^(open|pending|in review|under review)$/i.test(status);
    const revise=/^(D\/RR|revise and resubmit)$/i.test(status);
    const date=d.workflowDueDate||d.finalDueDate;
    return [{...item,number,title:d.title||(d.specificationSection?'Spec · '+d.specificationSection:number),open,revise,status:statusName(status),
      related:!direct,scope,
      due:open&&/^\d{4}-\d{2}-\d{2}$/.test(date)?date:'',
      owner:ownerLabel(d.ballInCourtCompany||d.ballInCourt||d.responsibleParty)}];
  }).sort(byDue);
}
export function rfiRows(records,workspace=null,filter='all',query='',today=projectToday()) {
  const links=new Map((workspace?workspaceRfiLinks(workspace,records):[]).map(r=>[r.recordId,r]));
  const scoped=workspace?records.filter(r=>links.has(r.recordId)):records;
  const analysis=analyzeRfiRegister(scoped,{today});
  return filterRfiEntries(analysis,{filter,query}).map(e=>{
    const ref=links.get(e.recordId);
    return {...e,open:!e.isClosed,due:e.isClosed?'':e.dueDate,ownerLabel:ownerLabel(e.owner),
      scope:ref&&!ref.direct?'Title or sheet reference':e.location};
  }).sort(byDue);
}
export function recordButton(row,today=projectToday()) {
  const rfi=row.record.recordType==='rfi';
  const due=row.due ? (row.due===today?'Due today':(row.due<today?'Past due · ':'Due ')+label(row.due)) : '';
  const owner=rfi?row.ownerLabel:row.owner;
  const ref=[rfi?'RFI '+row.number:row.number,!rfi&&row.revision?'Rev '+row.revision:'',row.scope,row.ambiguous?'Check revision':''].filter(Boolean).map(esc).join(' · ');
  return `<button class="record-line" data-record="${esc(row.record.recordId)}">
    <span><small>${ref}</small><strong>${esc(row.title||'Untitled')}</strong>${owner&&(row.open||row.revise)?`<small>With ${esc(owner)}</small>`:''}</span>
    <span class="record-state"><strong>${esc(row.status)}</strong>${due?`<small class="${row.due<=today?'due-now':''}">${due}</small>`:''}</span></button>`;
}

export function registerView({records,workspace,selected,kind,related=[],labels={}}) {
  const rfi=kind==='rfis', name=rfi?'RFIs':'Submittals';
  const query=selected.registerQuery||'',filter=selected.registerFilter||'all',today=projectToday();
  const source=rfi?rfiRows(records,workspace,'all','',today):submittalRows(records,workspace,related).filter(r=>!selected.onlyDirect||!r.related);
  const options=rfi?[['all','All'],['open','Open'],['closed','Closed'],['overdue','Overdue'],['dueToday','Due today'],['dueSoon','Due within 7 days'],['dueIn14Days','Due within 14 days'],['agedOver30','Open over 30 days'],['missingDueDate','No due date'],['missingOwner','No owner'],['missingQuestion','No question'],['missingResponse','No response in export'],['unknownStatus','Unknown status'],['scheduleImpactUnknown','Schedule impact TBD'],['costImpactUnknown','Cost impact TBD']]:
    [['all','All'],['open','Open'],['revise','Revise and resubmit'],['due','Due today or earlier'],['approved','Approved or approved as noted'],['other','Other statuses'],...(workspace?[['action','Open or revise · building references'],['mentions','Open or revise · title mentions'],['references','Open or revise · related building references']]:[])];
  const approved=r=>/^(approved|approved as noted)$/i.test(r.status);
  const match={references:r=>r.related&&r.scope!=='Shared specification'&&(r.open||r.revise),action:r=>r.scope!=='Shared specification'&&(r.open||r.revise),mentions:r=>r.scope==='Named in title'&&(r.open||r.revise),open:r=>r.open,revise:r=>r.revise,due:r=>r.due&&r.due<=today,approved,other:r=>!approved(r)&&!r.open&&!r.revise};
  const rows=rfi?rfiRows(records,workspace,filter,query,today):source.filter(r=>
    (!match[filter]||match[filter](r)) && [r.title,r.number,r.status,r.scope,r.owner,r.data.specificationSection,r.data.description,r.data.ballInCourt,r.data.responsibleContractor,r.data.status].some(v=>text(v).toLowerCase().includes(query.trim().toLowerCase())));
  const list=items=>items.map(row=>recordButton(row,today)).join('');
  const direct=rows.filter(r=>!r.related),others=rows.filter(r=>r.related&&r.scope!=='Shared specification'),shared=rows.filter(r=>r.scope==='Shared specification');
  const description=rfi?'':selected.onlyDirect?'<p class="plan-note">Showing directly located records. Clear to include related records.</p>':`<p class="plan-note">Latest identifiable revision per number. Open a submittal for earlier revisions.</p>`;
  return `<div class="project-register"><div class="plan-heading"><h2>${name}</h2>${rfi?'<button data-register-csv>Export results</button>':''}</div>
    ${description}<form class="register-find" data-register-find>
    <input name="query" type="search" aria-label="Search ${name}" placeholder="Search by number, title or location" value="${esc(query)}">
    <select name="filter" aria-label="Filter ${name}">${options.map(([id,title])=>`<option value="${id}" ${id===filter?'selected':''}>${title}</option>`).join('')}</select>
    <button>Search</button>${filter!=='all'||query||selected.onlyDirect?'<button type="button" data-register-reset>Clear</button>':''}</form>
    <p class="plan-note" role="status">${rows.length} of ${source.length} shown${!rfi&&workspace?' · '+direct.length+' direct':''}</p>
    ${workspace&&!rfi&&direct.length?`<h3>${labels.direct}</h3>`:''}${list(direct)}
    ${others.length?`<details open><summary>${labels.related} (${others.length})</summary><p>${labels.explanation}</p>${list(others)}</details>`:''}
    ${shared.length?`<details ${!direct.length&&!others.length||query||filter!=='all'?'open':''}><summary>Shared specifications (${shared.length})</summary><p>These project records cite the same section. Confirm which buildings they cover.</p>${list(shared)}</details>`:''}
    ${rows.length?'':`<p>${source.length?'No matches. Clear the filters to see all records.':'No linked records in this import.'}</p>`}
    </div>`;
}

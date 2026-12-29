import {normalizeRfiRow,normalizeSubmittalRow,parseDelimitedRows} from './structured-records.js';

export const sources={rfi:'RFIs',submittal:'Submittals',p6:'P6 schedule',plan:'Contractor lookahead'};
const invalid=msg=>{throw Error(msg)};
const text=s=>String(s??'').trim();
const day=s=>{
 const v=text(s).slice(0,10);
 const m=v.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
 const d=m?m[3]+'-'+m[1].padStart(2,'0')+'-'+m[2].padStart(2,'0'):v;
 if(!/^\d{4}-\d\d-\d\d$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)invalid('Check date "'+v+'". Use YYYY-MM-DD.');
 return d;
};
function xer(s){
 const tables={},wanted=new Set('PROJECT TASK PROJWBS CALENDAR TASKPRED TASKRSRC RSRC TASKACTV ACTVCODE ACTVTYPE'.split(' '));
 let table,keys;
 for(const [i,line] of s.text.split(/\r?\n/).entries()){
  if(line.startsWith('%T\t')){table=line.slice(3).trim();keys=null;continue}
  if(!wanted.has(table))continue;
  const [tag,...fields]=line.split('\t');
  if(tag==='%F')keys=fields;
  if(tag==='%R'&&keys){
   const r=Object.fromEntries(keys.map((k,j)=>[k,fields[j]||'']));
   (tables[table]??=[]).push({...r,sourceRow:i+1});
  }
 }
 const {PROJECT=[],TASK=[],TASKPRED=[],PROJWBS=[],CALENDAR=[],RSRC=[],ACTVCODE=[],ACTVTYPE=[],TASKACTV=[],TASKRSRC=[]}=tables;
 if(PROJECT.length!==1||!TASK.length)invalid('Select a single-project P6 XER with activities.');
 const p=PROJECT[0];
 if(!/518[- .]?22[- .]?700|bedford/i.test([p.proj_short_name,...PROJWBS.map(w=>w.wbs_name)].join(' ')))invalid('The XER does not identify Bedford project 518-22-700.');
 const index=(rows,key)=>new Map(rows.map(r=>[r[key],r]));
 const group=(rows,convert)=>{
  const m=new Map();for(const r of rows){if(!m.has(r.task_id))m.set(r.task_id,[]);m.get(r.task_id).push(convert(r))}return m;
 };
 const tasks=index(TASK,'task_id'),wbs=index(PROJWBS,'wbs_id'),cal=index(CALENDAR,'clndr_id'),rs=index(RSRC,'rsrc_id'),codes=index(ACTVCODE,'actv_code_id'),types=index(ACTVTYPE,'actv_code_type_id');
 const assignments=group(TASKRSRC,r=>({resource:rs.get(r.rsrc_id)?.rsrc_name||'',targetHours:r.target_qty,remainingHours:r.remain_qty,actualRegularHours:r.act_reg_qty,targetCost:r.target_cost,remainingCost:r.remain_cost,sourceRow:r.sourceRow}));
 const tags=group(TASKACTV,r=>{const c=codes.get(r.actv_code_id);return {type:types.get(r.actv_code_type_id)?.actv_code_type||'',code:c?.short_name||'',description:c?.actv_code_name||''}});
 const statusCounts={};
 const activities=TASK.map(t=>{
  const status=({TK_NotStart:'Not Started',TK_Active:'In Progress',TK_Complete:'Completed'})[t.status_code]||t.status_code;
  statusCounts[status]=(statusCounts[status]||0)+1;
  const a=assignments.get(t.task_id)||[];
  if(!t.task_code||!t.task_name||!t.task_id)invalid('Missing activity identity at XER row '+t.sourceRow);
  return {id:t.task_code,taskId:t.task_id,name:t.task_name,status,wbs:wbs.get(t.wbs_id)?.wbs_name||'',wbsId:t.wbs_id,start:t.target_start_date,finish:t.target_end_date,earlyStart:t.early_start_date,earlyFinish:t.early_end_date,lateStart:t.late_start_date,lateFinish:t.late_end_date,actualStart:t.act_start_date,actualFinish:t.act_end_date,remainingDurationHours:t.remain_drtn_hr_cnt,plannedDurationHours:t.target_drtn_hr_cnt,totalFloatHours:t.total_float_hr_cnt,freeFloatHours:t.free_float_hr_cnt,calendarId:t.clndr_id,calendarName:cal.get(t.clndr_id)?.clndr_name||'',activityType:t.task_type,percentComplete:t.phys_complete_pct,constraintType:t.cstr_type,constraintDate:t.cstr_date,constraintType2:t.cstr_type2,constraintDate2:t.cstr_date2,codes:tags.get(t.task_id)||[],assignments:a,resources:[...new Set(a.map(x=>x.resource).filter(Boolean))].sort().join(', '),sourceRow:t.sourceRow};
 });
 if(tasks.size!==activities.length||index(activities,'id').size!==activities.length)invalid('Duplicate activity IDs in schedule.');
 const relationships=TASKPRED.map(r=>({predecessor:tasks.get(r.pred_task_id)?.task_code,successor:tasks.get(r.task_id)?.task_code,type:r.pred_type,lagHours:r.lag_hr_cnt,sourceRow:r.sourceRow}));
 if(relationships.some(r=>!r.predecessor||!r.successor))invalid('Unresolved relationship endpoints. Use the full XER.');
 const summary={activities:activities.length,relationships:relationships.length,relationshipsWithUnmatchedEndpoint:0,statusCounts,resourceAssignments:TASKRSRC.length,wbsNodes:wbs.size,calendars:cal.size,activityCodeAssignments:TASKACTV.length,projectDataDate:p.last_schedule_date,nextDataDate:p.next_data_date,projectPlannedStart:p.plan_start_date,projectScheduledFinish:p.scd_end_date};
 s.date=day(p.last_schedule_date);
 return {projectId:'bedford',sourceFile:s.name,importType:'read-only-P6-XER',summary,activities,relationships,calendars:CALENDAR.map(c=>({id:c.clndr_id,name:c.clndr_name,hoursPerDay:c.day_hr_cnt,type:c.clndr_type,sourceRow:c.sourceRow}))};
}
function verifyCsv(source){
 const s=source.replace(/^\uFEFF/,'');
 let row=[],names,privateCols,quoted=false,cell='',line=0;
 for(let i=0;i<=s.length;i++){
  const c=i===s.length?'\n':s[i];
  if(c==='"'){
   if(quoted&&s[i+1]==='"'){cell+='"';i++}
   else quoted=!quoted;
  }else if(!quoted&&(c===','||c==='\r'||c==='\n')){
   row.push(cell.trim());cell='';
   if(c===',')continue;
   if(c==='\r'&&s[i+1]==='\n')i++;
   if(row.some(Boolean)){
    line++;
    if(!names){
     names=row.map(n=>n.toLowerCase());
     if(new Set(names).size!==names.length||names.includes(''))return 'Each column needs a unique heading.';
     privateCols=names.flatMap((n,i)=>/^(is[ _-]?)?private\??$/.test(n)?[i]:[]);
    }else{
     if(row.length!==names.length)return 'Column count differs at CSV record '+line+'.';

    }
   }
   row=[];
  }else cell+=c;
 }
 if(quoted||line<2)return 'Incomplete CSV file.';
 return '';
}
const encodeCsv=rows=>{
 const header=Object.keys(rows[0]),encode=v=>'"'+String(v??'').replaceAll('"','""')+'"';
 return [header,...rows.map(r=>header.map(h=>r[h]))].map(r=>r.map(encode).join(',')).join('\n');
};
const hidden=r=>Object.entries(r).some(([k,v])=>/^(is[ _-]?)?private\??$/i.test(k.trim())&&text(v)&&!/^(no|false|0|n)$/i.test(text(v)));
export function parseUpdate(s){
 if(!Object.hasOwn(sources,s.kind)||!text(s.text))invalid('Choose a supported, nonempty source.');
 if(s.kind==='p6')return {data:xer(s),withheld:[]};
 const issue=verifyCsv(s.text);if(issue)invalid(issue);
 const rows=parseDelimitedRows(s.text);
 if(!rows.length)invalid('No data rows found. Use a comma-separated CSV with a header row.');
 const headers=Object.keys(rows[0]),has=re=>headers.some(k=>re.test(k));
 if(headers.some(h=>/^(?:__proto__|prototype|constructor)$/i.test(h)))invalid('Invalid header.');
 const included=rows.filter(r=>!hidden(r));
 const excluded=rows.length-included.length;
 if(!included.length)invalid('No shareable rows. Private records are excluded.');
 if(excluded){s.text=encodeCsv(included);s.excluded=excluded}
 if(s.kind==='plan'){
  const activities=included.map((r,i)=>{
   const v=re=>text(r[headers.find(k=>re.test(k))]);
   const name=v(/^(activity( name)?|task|name|description|work)$/i),building=v(/^(area|location|building|bldg)$/i);
   if(!name||!building)invalid('Use Building, Activity, Start, Finish columns. Check row '+(i+2)+'.');
   const start=day(v(/^start( date)?$/i)),finish=day(v(/^(finish|end)( date)?$/i));
   if(finish<start)invalid('Finish before start at row '+(i+2));
   return {row:i+2,name,building:building.replace(/^(?:bldg\.?|building)\s*#?\s*/i,''),start,finish};
  });
  return {data:{activities,documentDate:day(s.date),sourceFile:s.name,sourceType:'Contractor CSV',sourcePage:null},excluded,withheld:[]};
 }
 const rfi=s.kind==='rfi';
 if(!has(/^(status|updated status|rfi status|review status)$/i)||
    !(rfi?has(/^(rfi (number|no\.?|#|id)|number|id)$/i)&&!has(/submittal/i):has(/^submittal (number|#|no\.?)$/i)))invalid('Check the register type, number and status columns.');
 const normalize=rfi?normalizeRfiRow:normalizeSubmittalRow;
 const all=included.map((row,i)=>normalize(row,{projectId:'bedford',sourceSystem:'Procore export',sourceDocumentId:'user-procore:'+s.name,sourceFileName:s.name,sourceFormat:'csv',sourceImportedAt:day(s.date),rowNumber:i+2}));
 const count=new Map();
 for(const r of all)count.set(r.recordId,(count.get(r.recordId)||0)+1);
 const withheld=[],records=[];
 for(const r of all){
  if(!r.recordId||count.get(r.recordId)>1){
   withheld.push({file:s.name,row:r.sourceRow,title:r.normalized.title||'Untitled',number:r.sourceRecordId,revision:r.normalized.revision||'',status:r.normalized.status,issue:r.recordId?'Duplicate ID':'Missing ID'});continue;
  }
  if(!r.normalized.status)invalid('Check title and status at row '+r.sourceRow+'.');
  records.push(r);
 }
 if(!records.length)invalid('No unambiguous records found.');
 return {data:{records,stagedAt:s.date,identityReview:withheld},withheld,excluded,untitled:records.filter(r=>!r.normalized.title).length};
}
export function compare(kind,oldData,newData){
 const changes=[],lookup=data=>{
  const map=new Map();
  const links=new Map();
  for(const r of data?.relationships||[]){const list=links.get(r.successor)||[];list.push([r.predecessor,r.type,r.lagHours].join(' '));links.set(r.successor,list)}
  for(const row of data?.records||data?.activities||[]){
   if(row.recordType&&row.recordType!==kind)continue;
   const {sourceRow,row:line,...rest}=row.normalized||row;
   const item={...rest};
   if(kind==='p6'){
    item.predecessors=(links.get(row.id)||[]).sort();
    item.assignments=(item.assignments||[]).map(({sourceRow,...v})=>v);
   }
   const id=row.recordId||row.id||[row.building,row.name].join(' · ');
   if(map.has(id))invalid('Duplicate identity: '+id);
   map.set(id,item);
  }
  return map;
 };
 const a=lookup(oldData),b=lookup(newData);
 for(const [id,before] of a){
  const after=b.get(id);
  if(!after){changes.push({id,type:'Removed',before});continue}
  const fields=[...new Set([...Object.keys(before),...Object.keys(after)])].filter(k=>JSON.stringify(before[k]??'')!==JSON.stringify(after[k]??''));
  if(fields.length)changes.push({id,type:'Changed',fields,before,after});
 }
 for(const [id,after] of b)if(!a.has(id))changes.push({id,type:'Added',after});
 return {changes,previous:a.size,incoming:b.size};
}

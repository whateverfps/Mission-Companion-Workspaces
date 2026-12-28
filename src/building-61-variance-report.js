import {reviewedBuilding61Crosswalk} from './building-61-reviewed-mapping.js';
const days=(a,b)=>Math.round((Date.parse(a+'T12:00:00Z')-Date.parse(b+'T12:00:00Z'))/86400000);
export function building61VarianceReport({schedule,lookahead}={}){
 const crosswalk=reviewedBuilding61Crosswalk({schedule,lookahead});
 const rows=crosswalk.rows.map(row=>{
  const {kind,counterparts,note,confidence}=row.review||{};
  const direct=kind==='direct'&&counterparts.length===1;
  const provisional=kind==='related'&&row.row===9&&counterparts.length===1;
  const aggregate=kind==='multiple'&&counterparts.length>0;
  const differences=(direct||provisional||aggregate)?counterparts.map(a=>({...a,startDifferenceDays:days(row.start,a.start),finishDifferenceDays:days(row.finish,a.finish)})):[];
  const classification=direct?'Direct comparable — analyst reviewed':provisional?'Provisional scope comparison — verify':aggregate?'Aggregated lookahead versus multiple P6 tasks':kind==='related'?'Related activities only — not date comparable':'No equivalent P6 activity established';
  const action=direct?'Confirm dates and whether current lookahead reflects an accepted P6 update.':provisional?'Confirm barrier scope, location and limits before treating dates as a variance.':aggregate?'Break contractor abatement into TR-specific work packages, verify lead scope and sequence, then confirm dates.':row.row===5?'Identify separate AHA submission/review activity and approval evidence.':row.row===6?'Confirm basement turnover, owner and completion evidence; establish schedule logic.':row.row===11?'Identify electrical, water and fire protection isolation/clearance activities and predecessor links.':'Identify whether a preparatory meeting is represented as a distinct activity and confirm required timing.';
  return {row:row.row,name:row.name,contractorStart:row.start,contractorFinish:row.finish,classification,confidence,note,differences,action,source:`Contractor lookahead PDF p.1 row ${row.row}`,status:'Open — contractor/CM validation required',owner:'Contractor scheduler / CM — proposed',isApprovedChange:false,isConfirmedDelay:false};
 });
 return {rows,sourceFile:lookahead?.sourceFile||'',contractorDate:lookahead?.documentDate||'',p6Date:String(schedule?.summary?.projectDataDate||'').slice(0,10),direct:rows.filter(r=>r.classification.startsWith('Direct')).length,provisional:rows.filter(r=>r.classification.startsWith('Provisional')).length,aggregated:rows.filter(r=>r.classification.startsWith('Aggregated')).length,noDirect:rows.filter(r=>r.differences.length===0).length,warning:'Calendar-day differences compare dated planned values from different source snapshots. They are not approved baseline revisions, confirmed field delays, or a critical-path analysis.'};
}

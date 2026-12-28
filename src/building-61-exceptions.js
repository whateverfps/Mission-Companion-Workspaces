export function building61Exceptions({comparison,readiness,reconciliation}={}){
 const issues=[];
 for(const r of comparison?.rows||[]){
  const base={id:`lookahead-${r.row}`,source:`Contractor PDF row ${r.row}`,activity:r.name,owner:'Contractor scheduler / CM — confirm',date:r.start};
  if(!r.verifiedMapping)issues.push({...base,kind:'Unmapped lookahead',priority:'Review',detail:'No human-confirmed P6 activity ID; schedule comparison not established.'});
  else if(r.verifiedVariance&&(r.verifiedVariance.startDays||r.verifiedVariance.finishDays))issues.push({...base,kind:'Planned date variance',priority:'Review',detail:`Start ${r.verifiedVariance.startDays>0?'+':''}${r.verifiedVariance.startDays} days; finish ${r.verifiedVariance.finishDays>0?'+':''}${r.verifiedVariance.finishDays} days versus imported P6. Not an approved change.`});
  issues.push({...base,id:`readiness-${r.row}`,kind:'Work release evidence',priority:'Not verified',detail:'Applicable ICRA/PCRA, AHA, preparatory meetings, approvals and utility controls need activity-specific evidence.',owner:'Contractor CQC / VA reviewer — assign'});
 }
 for(const r of reconciliation?.rows||[]){if(!['A','AAN','Closed','FIO'].includes(r.status))issues.push({id:`submittal-${r.recordId}`,source:`Procore row ${r.sourceRow}`,activity:r.title,kind:'Submittal status',priority:'Review',detail:`${r.number}: ${r.statusLabel}. Building association ${r.scope}; no proven activity dependency.`,owner:r.responsible||'Submittal manager — assign',date:r.due,recordId:r.recordId});}
 return {issues,unmapped:issues.filter(x=>x.kind==='Unmapped lookahead').length,variance:issues.filter(x=>x.kind==='Planned date variance').length,unverified:issues.filter(x=>x.kind==='Work release evidence').length,submittals:issues.filter(x=>x.kind==='Submittal status').length};
}

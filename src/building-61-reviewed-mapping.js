// Analyst-reviewed crosswalk proposals. They are NOT contractor-confirmed mappings.
export const building61ReviewedMapping = Object.freeze({
  4:{kind:'direct',ids:['BFV.61.Pre-1000'],confidence:'High — same deliverable and building',note:'P6 notification of work commencement is the direct counterpart; planned dates differ.'},
  5:{kind:'no-direct',ids:['BFV.61.Pre-1040'],confidence:'Related only',note:'P6 activity is request for abatement survey/monitoring, not AHA submission. Do not equate these deliverables.'},
  6:{kind:'no-direct',ids:[],confidence:'No direct P6 counterpart identified',note:'Staff relocation / basement turnover appears as a prerequisite not separately represented in Building 61 P6.'},
  7:{kind:'related',ids:['BFV.61.Pre-1010','BFV.61.Gr-1000'],confidence:'Related work, not the meeting',note:'Barrier plan submission and ICRA barrier setup are separate from the preparatory meeting.'},
  8:{kind:'related',ids:['BFV.61.Gr-1010'],confidence:'Related milestone only',note:'TR work commencement is not a preparatory meeting; scope includes multiple TRs.'},
  9:{kind:'related',ids:['BFV.61.Gr-1000'],confidence:'Probable scope relationship — verify',note:'P6 Set up ICRA Barrier is the likely field counterpart, but confirm whether contractor construction barrier has the same scope and limits.'},
  10:{kind:'multiple',ids:['BFV.61.Ar-2020','BFV.61.Ar-1020','BFV.61.Ar-2160'],confidence:'Three room-specific P6 counterparts',note:'Contractor lookahead aggregates abatement; P6 separately lists TR-124, TR-B13 and TR-226. Confirm that lead work and basement limits are included.'},
  11:{kind:'no-direct',ids:[],confidence:'Pre-demolition prerequisite; no direct match',note:'Do not map utility make-safe to demolition execution. Separate electrical, water and fire-protection clearances are needed.'}
});
export function reviewedBuilding61Crosswalk({schedule,lookahead}={}){
 const activities=new Map((schedule?.activities||[]).map(a=>[a.id,a]));
 const rows=(lookahead?.activities||[]).filter(a=>a.building==='61').map(row=>{
  const review=building61ReviewedMapping[row.row];if(!review)return {...row,review:null};
  const counterparts=review.ids.map(id=>activities.get(id)).filter(Boolean).map(a=>({id:a.id,name:a.name,start:String(a.start||'').slice(0,10),finish:String(a.finish||'').slice(0,10)}));
  return {...row,review:{...review,counterparts,missingIds:review.ids.filter(id=>!activities.has(id)),status:'Analyst-proposed — requires contractor / CM verification'}};
 });
 return {rows,direct:rows.filter(r=>r.review?.kind==='direct').length,aggregated:rows.filter(r=>r.review?.kind==='multiple').length,unmapped:rows.filter(r=>r.review?.kind==='no-direct').length,related:rows.filter(r=>r.review?.kind==='related').length};
}

// Compact owner-facing summary. Unknown field status is never inferred from historical P6 dates.
export function activityBrief(row,{crosswalk,requirements=[],evidence=[]}={}){
 const confirmed=Boolean(crosswalk?.activityId);
 const reviewed=requirements.length;
 const accepted=requirements.filter(req=>evidence.some(ev=>ev.sectionNumber===req.sectionNumber&&ev.paragraph===req.paragraph&&ev.status==='accepted')).length;
 const pending=reviewed-accepted;
 const questions=[];
 if(!confirmed)questions.push('Which current P6 activity corresponds to this contractor look-ahead item?');
 if(!reviewed)questions.push('Which specification clauses and approvals govern this work?');
 else if(pending)questions.push('What accepted documentation satisfies the '+pending+' reviewed requirement'+(pending===1?'':'s')+' still without accepted evidence?');
 questions.push('What is the current field status, and what dated record verifies it?');
 questions.push('Have ICRA/PCRA, safety, access, and preparatory prerequisites been approved where applicable?');
 return {activity:row.name,row:row.row,plannedStart:row.start,plannedFinish:row.finish,confirmedP6:confirmed?crosswalk.activityId:null,reviewedRequirements:reviewed,acceptedEvidenceRequirements:accepted,pendingEvidenceRequirements:pending,fieldStatus:'Not verified',authorization:'Not determined',questions};
}
export function briefText(b){return ['Building 61 — '+b.activity+' (GC look-ahead row '+b.row+')','Planned: '+b.plannedStart+' to '+b.plannedFinish,'P6 crosswalk: '+(b.confirmedP6||'Not verified'),'Reviewed requirements: '+b.reviewedRequirements+'; with accepted evidence: '+b.acceptedEvidenceRequirements+'; without: '+b.pendingEvidenceRequirements,'Field status: '+b.fieldStatus+'; authorization: '+b.authorization,'Meeting questions:',...b.questions.map((q,i)=>(i+1)+'. '+q)].join('\n');}

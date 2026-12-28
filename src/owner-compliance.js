// Owner evidence register: receipt and review are distinct from compliance acceptance.
const KEY='mission-owner-evidence-v1';
export function readEvidence(storage){try{const x=JSON.parse(storage.getItem(KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
export function validateEvidence({row,sectionNumber,paragraph,recordId,documentReference,reviewer,status,reviewNote,requirements,records}){
 const req=(requirements[row]||[]).find(x=>x.sectionNumber===sectionNumber&&x.paragraph===paragraph);
 if(!req)throw Error('Select a reviewed specification requirement');
 const rec=recordId?(records||[]).find(x=>x.recordId===recordId):null;
 if(recordId&&!rec)throw Error('Selected Procore record is not in the current import');
 if(!rec&&String(documentReference||'').trim().length<5)throw Error('Provide a source document reference');
 if(!['received','under-review','accepted','rejected'].includes(status))throw Error('Choose an evidence review state');
 if(!String(reviewer||'').trim())throw Error('Reviewer required');
 if(String(reviewNote||'').trim().length<12)throw Error('Record the review basis in at least 12 characters');
 return {row:Number(row),sectionNumber,paragraph,recordId:recordId||'',documentReference:String(documentReference||'').trim(),reviewer:reviewer.trim(),status,reviewNote:reviewNote.trim(),reviewedAt:new Date().toISOString()};
}
export function saveEvidence(storage,entry){const all=readEvidence(storage);const list=all[entry.row]||[];all[entry.row]=[...list,entry];storage.setItem(KEY,JSON.stringify(all));return all;}
export function removeEvidence(storage,row,index){const all=readEvidence(storage);all[row]=(all[row]||[]).filter((_,i)=>i!==index);storage.setItem(KEY,JSON.stringify(all));return all;}
export function evidenceState(requirements,evidence,row){const reqs=requirements[row]||[],entries=evidence[row]||[];return {requirements:reqs.length,linked:entries.length,accepted:reqs.filter(r=>entries.some(e=>e.sectionNumber===r.sectionNumber&&e.paragraph===r.paragraph&&e.status==='accepted')).length,readyToProceed:false};}

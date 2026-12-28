// Explicitly reviewed requirement references; never inferred compliance.
const KEY='mission-owner-requirements-v1';
export const requirementKey=()=>KEY;
export function readRequirements(storage){try{const x=JSON.parse(storage.getItem(KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
export function validateRequirement({row,sectionNumber,pdfPage,paragraph,requirement,reviewer,sourcePages}){
 if(!Number.isInteger(Number(row))||Number(row)<1)throw Error('Invalid lookahead row');
 const source=(sourcePages||[]).find(s=>s.sectionNumber===sectionNumber);
 if(!source)throw Error('Choose a specification section from the indexed source');
 const page=Number(pdfPage);
 if(!Number.isInteger(page)||page<source.startPage||page>source.endPage)throw Error('PDF page must be within the selected section');
 if(!String(paragraph||'').trim())throw Error('Exact paragraph or clause reference required');
 if(String(requirement||'').trim().length<15)throw Error('Describe the verified requirement in at least 15 characters');
 if(!String(reviewer||'').trim())throw Error('Reviewer name required');
 return {row:Number(row),sectionNumber,pdfPage:page,paragraph:paragraph.trim(),requirement:requirement.trim(),reviewer:reviewer.trim(),reviewedAt:new Date().toISOString(),status:'reviewed-reference'};
}
export function saveRequirement(storage,entry){const all=readRequirements(storage);const list=all[entry.row]||[];const id=entry.sectionNumber+'|'+entry.paragraph;all[entry.row]=[...list.filter(x=>x.sectionNumber+'|'+x.paragraph!==id),entry];storage.setItem(KEY,JSON.stringify(all));return all;}
export function removeRequirement(storage,row,sectionNumber,paragraph){const all=readRequirements(storage);all[row]=(all[row]||[]).filter(x=>!(x.sectionNumber===sectionNumber&&x.paragraph===paragraph));storage.setItem(KEY,JSON.stringify(all));return all;}

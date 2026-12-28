// Meeting follow-ups are notes, not proof of field status or construction authorization.
const KEY='mission-owner-questions-v1';
export function readQuestions(storage){try{const x=JSON.parse(storage.getItem(KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
export function saveQuestion(storage,{row,question,answer,source,reviewer}){
 if(!Number.isInteger(Number(row))||Number(row)<1)throw Error('Invalid activity row');
 if(String(question||'').trim().length<8)throw Error('Question is required');
 if(String(answer||'').trim().length<8)throw Error('Provide the answer or current follow-up');
 if(String(source||'').trim().length<5)throw Error('Identify the source, meeting, or person responsible');
 if(!String(reviewer||'').trim())throw Error('Reviewer required');
 const all=readQuestions(storage),list=all[row]||[];
 const item={question:question.trim(),answer:answer.trim(),source:source.trim(),reviewer:reviewer.trim(),updatedAt:new Date().toISOString(),state:'documented-follow-up'};
 all[row]=[...list.filter(x=>x.question!==item.question),item];storage.setItem(KEY,JSON.stringify(all));return item;
}
export function removeQuestion(storage,row,question){const all=readQuestions(storage);all[row]=(all[row]||[]).filter(x=>x.question!==question);storage.setItem(KEY,JSON.stringify(all));}

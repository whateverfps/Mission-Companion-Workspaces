// Human-reviewed links are stored separately from imported source evidence.
const KEY='mission-owner-confirmations-v1';
export function readDecisions(storage){try{const x=JSON.parse(storage.getItem(KEY)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:{};}catch{return {};}}
export function validateDecision({row,activityId,reviewer,evidence,activityIds}){
 if(!Number.isInteger(Number(row))||Number(row)<1)throw Error('Valid contractor lookahead row required');
 if(!activityIds.includes(activityId))throw Error('Select a valid Building 61 P6 activity');
 if(!String(reviewer||'').trim())throw Error('Reviewer is required');
 if(String(evidence||'').trim().length<12)throw Error('Provide a specific source or explanation (at least 12 characters)');
 return {row:Number(row),activityId,reviewer:reviewer.trim(),evidence:evidence.trim(),reviewedAt:new Date().toISOString()};
}
export function saveDecision(storage,decision){const all=readDecisions(storage);all[decision.row]=decision;storage.setItem(KEY,JSON.stringify(all));return all;}
export function clearDecision(storage,row){const all=readDecisions(storage);delete all[row];storage.setItem(KEY,JSON.stringify(all));return all;}
export function decisionKey(){return KEY;}

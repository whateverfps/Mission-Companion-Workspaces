// Deterministic interpretation of common project register requests.
// Distinguishes operations on a register from searches for records containing those words.
const normalize=s=>String(s||'').toLowerCase().replace(/[’']/g,'').replace(/\s+/g,' ').trim();
export function registerIntent(question,context={}){
 const q=normalize(question);
 const explicit=/\bsubmittals?\b/.test(q)?'submittal':/\brfis?\b|requests? for information/.test(q)?'rfi':null;
 const follow=/^(?:what about|and|how many|which ones|show me|break (?:it|them) down|summarize (?:them|those)|give me (?:the|a) breakdown|what is their status|who has (?:them|those)|which are (?:open|approved|pending))\b/.test(q);
 const kind=explicit||((follow||/\b(those|them|their)\b/.test(q))&&['rfi','submittal'].includes(context.register)?context.register:null);
 if(!kind)return null;
 const summary=/\b(?:summary|summarize|summarise|overview|snapshot|breakdown|rollup|roll-up|status report|status breakdown)\b/.test(q)||/\b(?:how many|total number|count of|number of)\b/.test(q)||/\bwhat is their status\b/.test(q);
 const status=/\b(?:open|outstanding|pending|awaiting|in review)\b/.test(q)?'open':/\b(?:approved|accepted)\b/.test(q)?'approved':/\b(?:revise|resubmit|revision|d\/rr)\b/.test(q)?'revise':/\b(?:overdue|past due|late)\b/.test(q)?'late':null;
 return {kind,operation:summary?'aggregate':'list',status,followUp:!explicit};
}

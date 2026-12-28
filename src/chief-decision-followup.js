// Contextual follow-ups for an earlier construction-start assessment.
// Roles are verification requests, not claims of contractual assignment.
export function startDecisionFollowup(question,focus={}){
 if(!focus.decisionQuestion||!focus.workspace)return null;
 const q=String(question||'').toLowerCase().trim();
 if(/\b(?:rfis?|submittals?|drawings?|specifications?|before starting|prior to starting)\b/.test(q))return null;
 const evidence=/\b(?:what|which|show|list|need|provide)\b.{0,55}\b(?:evidence|documents?|proof|records?|approvals?)\b|\bwhat do we need\b/.test(q);
 const owners=/\b(?:who|responsible|owner|owns|assigned|ball in court)\b/.test(q)&&!/\b(?:rfi|submittal|#\d+)\b/.test(q);
 const blockers=/\b(?:which|what|whats|list|show)\b.{0,45}\b(?:blockers?|blocking|constraints?|holding (?:it |us )?up|preventing|stopping|delaying)\b|\bany confirmed blockers?\b/.test(q);
 if(!evidence&&!owners&&!blockers)return null;
 const topic=focus.decisionTopic||'the planned work';
 const ev=focus.decisionEvidence||{};
 const facts=ev.p6Starts==null?'':`\n${ev.p6Starts} matching P6 starts and ${ev.contractorActivities} matching contractor field activities. The workspace has ${ev.openRfis} open RFIs and ${ev.openSubmittals} open or revision-required submittals.`;
 const checks=(ev.actions||[]).slice(0,3).map(x=>'- '+x).join('\n');
 let content;
 if(evidence)content=`**Evidence to request for ${topic}**
${checks}
Ask for applicable signed approvals, preparatory meeting minutes and documented field checks. The imports alone do not prove these documents are complete or missing.`;
 else if(owners)content=`**Who should verify ${topic}**
- **Contractor PM/superintendent** — confirm the proposed date and sequence.
- **Contractor CQC and safety personnel** — document preparatory checks and applicable controls.
- **COR and site authorities** — verify clearance.
These are suggested roles, **not verified assignments**.`;
 else content=`**Confirmed blockers for ${topic}**\nThe assessment did not establish a confirmed blocker. Verify the following before assigning an impact.\n${checks||'Request the applicable approval and field records.'}`;
 content+=facts;
 return {content,chiefSources:[],chiefFocus:{...focus},chiefScope:focus.decisionScope||'Construction start review'};
}

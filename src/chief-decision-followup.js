// Contextual follow-ups for an earlier construction-start assessment.
// Roles are verification requests, not claims of contractual assignment.
export function startDecisionFollowup(question,focus={}){
 if(!focus.decisionQuestion||!focus.workspace)return null;
 const q=String(question||'').toLowerCase().trim();
 const evidence=/\b(?:what|which|show|list|need|provide)\b.{0,55}\b(?:evidence|documents?|proof|records?|approvals?)\b|\bwhat do we need\b/.test(q);
 const owners=/\b(?:who|responsible|owner|owns|assigned|ball in court)\b/.test(q)&&!/\b(?:rfi|submittal|#\d+)\b/.test(q);
 const blockers=/\b(?:which|what|list|show)\b.{0,45}\b(?:blockers?|constraints?|holding up|preventing)\b|\bany confirmed blockers?\b/.test(q);
 if(!evidence&&!owners&&!blockers)return null;
 const topic=focus.decisionTopic||'the planned work';
 const ev=focus.decisionEvidence||{};
 const sourceFacts=`Previous source check: ${ev.p6Starts??'unknown'} matching P6 starts, ${ev.contractorActivities??'unknown'} matching contractor activities, ${ev.openRfis??'unknown'} open RFIs, ${ev.openSubmittals??'unknown'} open/revision-required submittals. ${ev.linkedSubmittals?.length||0} explicit submittal-to-P6 links for this work.`;
 let content;
 if(evidence)content=`**Evidence to request for ${topic}:**\n1. Contractor: current work activity and lookahead, approved work package, and applicable submittal revisions.\n2. Contractor/CQC: preparatory meeting minutes, inspection/test records, and documented completion of work-specific prerequisites.\n3. COR and applicable site authorities: confirmation of required approvals and site access/ICRA/PCRA conditions where applicable.\n**${sourceFacts}**\n**Not yet established:** The imported records alone do not prove these documents are complete or missing. Match each requirement to its governing clause and actual work method.`;
 else if(owners)content=`**Who should verify ${topic}:**\n- **Contractor PM/superintendent:** proposed start, sequencing, work package, and field coordination.\n- **Contractor CQC and safety personnel:** documented preparatory checks and applicable safety controls.\n- **COR and relevant VA/site authorities:** applicable acceptance and authorization requirements.\n**${sourceFacts}**\nThese are suggested verification roles, **not verified assignments** from the current register. Obtain the named responsible party from the approved project responsibility matrix or correspondence.`;
 else content=`**Confirmed blockers for ${topic}:** The previous assessment did not establish a confirmed blocker.\n**Still unresolved:** work-specific approvals, predecessor completion, field prerequisites, and any explicit submittal-to-activity dependencies.\n**${sourceFacts}**\nAn open RFI or submittal is not a blocker without evidence of its effect on this work. Ask for the exact record and governing requirement before assigning responsibility or schedule impact.`;
 return {content,chiefSources:[],chiefFocus:{...focus},chiefScope:focus.decisionScope||'Construction start review'};
}

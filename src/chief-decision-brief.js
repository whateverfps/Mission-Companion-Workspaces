// Short, auditable meeting brief assembled from already checked source facts.
// Does not infer approvals, blockers or completed work from dates/status alone.
export function buildStartDecisionBrief({workspace,from,end,selected=[],contractor=[],approvals=[],links=[],clauses=[],checks=[],openRfi=[],openSub=[],scheduleDate='',lookaheadDate='',unmatched=0}){
 const scope=workspace?.name||'Building';
 const rows=[`**${scope} · Start decision**`,
 '**Decision: Start authorization not established by the available records.** This is not a determination that work is prohibited or delayed.',
 '**Verified from imported records:**',
 `- P6 data date ${scheduleDate||'unknown'}: ${selected.length} relevant planned ${selected.length===1?'start':'starts'} in the requested window (${from}–${end}).`,
 `- Contractor lookahead ${lookaheadDate||'date unknown'}: ${contractor.length} relevant planned ${contractor.length===1?'activity':'activities'}. Dates are plans, not proof of progress.`,
 `- ${openRfi.length} open RFIs and ${openSub.length} open/revision-required submittals in this workspace; none is automatically a blocker.`];
 for(const a of contractor.slice(0,3))rows.push(`- Contractor: ${a.name} (${a.start}–${a.finish}; row ${a.row||'unreported'}).`);
 for(const a of selected.slice(0,3))rows.push(`- P6 ${a.id}: ${a.name} (${a.start||'undated'}).`);
 rows.push('**Potential constraints requiring confirmation:**');
 const candidates=links.filter(x=>!/^approved|^A$/i.test(x.status||'')||x.ambiguousRevision);
 if(candidates.length)for(const l of candidates.slice(0,3))rows.push(`- Submittal ${l.number||l.recordId}, rev ${l.revision||'unreported'} (${l.status||'status unknown'}) explicitly references P6 ${l.activityId}. Confirm whether its approval is a prerequisite.`);
 if(approvals.length)for(const a of approvals.filter(x=>x.workLink!=='unverified').slice(0,2))rows.push(`- Submittal ${a.number||a.recordId}, rev ${a.revision||'unreported'} (${a.status}) relates to this building/work. Verify signed approval and applicability.`);
 for(const c of checks.filter(x=>x.status==='planning-date-conflict').slice(0,2))rows.push(`- Possible sequencing conflict: ${c.target.name}. ${c.description}`);
 if(!candidates.length&&!checks.some(x=>x.status==='planning-date-conflict'))rows.push('- No confirmed work-specific blocker is established by the linked records; missing approval and field evidence still require verification.');
 if(unmatched)rows.push(`- ${unmatched} submittal schedule references could not be uniquely matched to P6; do not assume an impact.`);
 if(clauses.length)for(const c of clauses.slice(0,2))rows.push(`- Spec §${c.section} ¶${c.paragraph} identifies a ${c.method} pre-start requirement; confirm this method applies before using it as a gate.`);
 rows.push('**Next actions:**',
 '1. Contractor: identify the exact work activity, current lookahead date, and applicable approved work package.',
 '2. Contractor/CQC: provide signed approvals, preparatory meeting records, and documented field prerequisite completion.',
 '3. COR and relevant site authorities: verify applicable requirements and decide whether the work may proceed.',
 '**Evidence limits:** P6 and contractor plans are not verified actual progress. No schedule delay, denied approval, or start prohibition has been established by this review.');
 return rows.join('\n');
}

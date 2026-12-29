import {submittalRows} from './project-records-view.js';
import {explicitBuildings,matchesBuilding} from './building-source-scope.js';
import {workTopic,isPreparation} from './chief-start-sequence.js?v=local-review-1';
import {manualPages} from './chief-manual-pages.js?v=local-review-1';
import {day,label,shiftDate} from './schedule-dates.js';
import {impactReview,dateConflicts} from './chief-schedule-investigation.js';

const hazard=/\b(?:[aj]has?|jsas?|(?:activity|job) (?:hazard|safety) analys\w*)\b/i;
const cite=r=>r.number+(r.revision?' rev '+r.revision:'')+' · '+r.title+' · '+(r.ambiguous?'revision unclear':r.status)+' · '+(r.data.location||'location unspecified');
const normalized=s=>String(s||'').replace(/\s+/g,' ').trim();
const byDate=(a,b)=>day(a.start).localeCompare(day(b.start));

export function hazardFacts(ctx,topic) {
  const {area,all}=ctx;
  const direct=[],general=[],local=[];
  for(const r of submittalRows(all)) {
    const body=normalized([r.title,r.data.description].join(' '));
    if(!hazard.test(body))continue;
    const stated=explicitBuildings(r.data.location);
    const mentioned=explicitBuildings(body);
    const located=stated.length?stated:mentioned;
    if(area && located.length&&!matchesBuilding(located,area))continue;
    if(area&&mentioned.length&&!matchesBuilding(mentioned,area))continue;
    const match=topic?.test(body) && (!/^(lead|asbestos) abatement$/.test(topic.label)||/abatement|removal|remediat/i.test(body));
    if(topic&&!match){
      // A building-only JHA cannot be combined with a trade-only AHA to
      // manufacture a single accepted work package.
      if(area&&located.length&&!workTopic(body)&&/^(?:(?:job|activity) hazard analys[ei]s|\b[aj]ha\b)[^a-z]*(?:[aj]ha[^a-z]*)?(?:building|bldg)/i.test(r.title))local.push(r);
      continue;
    }
    if(!area || located.length)direct.push(r);
    else if(match)general.push(r);
  }
  return {direct,general,local};
}

function governingClause(ctx) {
  const sections=ctx.model.specificationManual||[];
  const s=sections.find(s=>s.sectionNumber?.replace(/\s/g,'')==='013526'&&s.sourcePageAudit==='verified-heading');
  if(!s)return;
  const pages=ctx.options.pages||manualPages(sections);
  for(let p=+s.sourcePage;p<=Math.min(pages.length,+s.sourcePageEnd);p++){
    const text=normalized(pages[p-1]);
    const quote=text.match(/Work shall not begin until the AHA for the work activity has been accepted by [^.]{1,400}and discussed with [^.]{1,300}\./i)?.[0];
    if(quote)return {s,p,quote};
  }
}

function hazardReview(ctx,topic,roles) {
  const {area,name,lines,recordRef,add,done,planned,today,q,specRef}=ctx;
  const {direct,general,local}=hazardFacts(ctx,topic);
  const subject=topic?.label||'work activity';
  const until=shiftDate(today,20);
  const entries=planned().filter(t=>day(t.start)&&day(t.finish||t.start)>=today&&day(t.start)<=until).sort(byDate);
  const field=topic&&area&&entries.find(t=>topic.test(t.name)&&!isPreparation(t.name));
  const prep=field&&entries.find(t=>hazard.test(t.name)&&
    (topic.test(t.name)||(/abatement/i.test(subject)&&/abatement/i.test(t.name)&&!/\b(asbestos|lead)\b/i.test(t.name))));
  const clause=governingClause(ctx);
  const accepted=direct.filter(r=>!r.ambiguous&&/^approved(?: as noted)?$/i.test(r.status));
  if(ctx.followup && !roles){
    if(/block|hold|stop|delay/.test(q))lines.push('**No confirmed stop was established.** Check whether the applicable approval and field records cover this work.');
    else if(/why|explain/.test(q))lines.push('**How I checked** · I compared the latest revisions against the work activity and building separately. An approval for a trade and a separate location record cannot prove coverage together.');
    else lines.push('**Evidence to verify** · Match the reviewed revision, scope, disposition notes and meeting records to the planned activity.');
  }
  if(roles)lines.push('**'+name+' · Suggested verification roles'+(field?' before '+label(field.start):'')+'**');
  if(!topic)lines.push('**'+name+' · Which activity do you mean?** Hazard analyses are work-specific. Name the trade or work method to check its status.');
  else if(!area)lines.push('**Project register · '+subject+'** · Specify a building to check applicability.');
  else if(!direct.length)lines.push('**I cannot confirm '+subject+' AHA acceptance for '+name+'.** The register does not tie a matching analysis to both the activity and location.');
  else if(accepted.length)lines.push('**'+name+' · '+accepted.length+' matching '+subject+' record'+(accepted.length===1?' has':'s have')+' an approval status.** Check the signed scope and conditions before relying on it.');
  else lines.push('**'+name+' · Acceptance unverified for '+subject+'.** No unambiguous current matching revision shows approval.');
  for(const r of direct.slice(0,5)){lines.push('- '+cite(r));recordRef(r);}
  for(const r of general.slice(0,3)){
    lines.push('- '+cite(r)+'. The activity matches. Coverage of '+name+' is unverified.');recordRef(r);
  }
  for(const r of local.slice(0,2)){
    lines.push('- '+cite(r)+'. The location matches. The title does not identify '+subject+'.');recordRef(r);
  }
  if(!direct.length&&!general.length&&!local.length)lines.push('No matching hazard analysis was found in the imported register. Check the latest export and attachments.');
  if(field){
    add('plan',area,'Contractor plan');
    lines.push('Contractor plan row '+field.row+' shows '+subject+' starting '+label(field.start)+'.'+
      (prep?' Row '+prep.row+' shows '+prep.name+' through '+label(prep.finish)+'.'+
       (day(prep.finish)>day(field.start)?' Check whether that line is outdated or covers another submission.':''):''));
  }
  if(clause){
    lines.push('**'+clause.s.sectionNumber+' · PDF p. '+clause.p+'** · The work-specific AHA must be accepted and discussed with participants at the preparatory and initial control phase meetings.');
    if(/exact|quote|wording/.test(q))lines.push('“'+clause.quote+'”');
    specRef(clause.s,clause.p);
  }
  const first=accepted[0]||direct[0]||general[0];
  const what=first?'submittal '+first.number+(first.ambiguous?' (confirm the current revision)':first.revision?' rev '+first.revision:''):'the applicable AHA';
  if(roles){
    lines.push('- Contractor PM and safety lead · Provide '+what+', the covered areas, work method and responses to review notes.',
      '- CQC · Match the work package to the preparatory and initial meeting records.',
      '- COR or designated authority · Confirm the acceptance record for this scope and resolve any conflicting plan dates.',
      'These are suggested checks. Named assignments and permission to start remain unverified.');
  }else if(topic)lines.push('**Next check** · Obtain '+what+' with the disposition, covered areas and meeting records. A register status alone cannot authorize a start.');
  return done(null,{investigation:'hazard',investigationQuestion:(roles?'Who should verify ':'Check ')+subject+' AHA approval',investigationTopic:subject});
}

// Enrich the normal start review without changing its independent gate.
export function addHazardContext(result,ctx){
  const topic=workTopic(result.chiefFocus?.decisionTopic||'');
  if(!topic||!ctx.area||!(/abatement|demolition|electrical|excavation|barrier/.test(topic.label)))return result;
  const {direct,general}=hazardFacts(ctx,topic);
  const row=general[0];
  if(direct.length||!row)return result;
  const note='- '+cite(row)+'. Verify that its scope includes '+ctx.name+' and the proposed work method.';
  const marker='**Potential constraints requiring confirmation**';
  if(!result.content.includes(note))result.content=result.content.includes(marker)?result.content.replace(marker,marker+'\n'+note):result.content+'\n'+note;
  if(!result.chiefSources.some(s=>s.kind==='record'&&s.id===row.record.recordId))
    result.chiefSources.unshift({kind:'record',id:row.record.recordId,title:'Submittal '+row.number});
  return result;
}

export function investigate(ctx){
  const {q,last}=ctx;
  const prior=last.investigation;
  const priorWork=last.investigationTopic||last.decisionTopic;
  let topic=workTopic(q)||workTopic(priorWork||'');
  if(!topic && ctx.area && hazard.test(q) && (last.investigation==='conflicts'||/look[- ]?ahead/i.test(last.lastQuestion||''))){
    const related=ctx.planned().filter(t=>hazard.test(t.name)&&day(t.finish)>=ctx.today&&day(t.start)<=shiftDate(ctx.today,20)).map(t=>workTopic(t.name)).filter(Boolean);
    if(related.length===1)topic=related[0];
  }
  const roles=/\b(?:who|whose|responsible|assignments?|roles?)\b/.test(q);
  const follow=/^(?:and |so |then )?(?:what (?:am i missing|should (?:i|we) (?:check|do)(?: next)?|do we need|evidence do we need)|why|how do (?:we|i) verify (?:it|that)|what now|whats next|what about (?:it|that)|explain that|what does (?:it|that) mean|what else)[?.!]*$/.test(q);
  const impact=!/^who (?:is )?holding up (?:the )?(?:rfis?|submittals?)\b/.test(q)&&/\b(?:affect\w*|impact\w*|delay\w*|block\w*|hold(?:ing)? up|jeopardize|put at risk|threaten\w*|at risk|linked|tied)\b/.test(q);
  const conflicts=/\b(?:conflicts?|conflict(?:ing)? dates|contradictions?|inconsistenc\w*|discrepanc\w*|dates? (?:clash|disagree)|doesnt line up|doesnt add up)\b/.test(q);
  const acceptance=/\b(?:acceptance|accepted|punchlist|switch installation)\b/.test(q)&&/\b(?:before|after|while|how can|why|earlier|conflict)\b/.test(q)&&/acceptance|switch installation/.test(q);
  const scheduleContext=/look[- ]?ahead|schedul|three[- ]week|3[- ]week/.test(last.lastQuestion||'')||last.decisionQuestion||prior==='conflicts';
  const hazardFollow=!acceptance&&prior==='hazard'&&/^(?:whats?|which|is|can|are|does|why|when|has|could)\b.*\b(?:blocking|blocker|holding|stopping|preventing|start|proceed|clear|conditions?|acceptance|approved|covers?|verify|approval)\b/.test(q)&&!/\b(rfis?|submittals?|drawings?|schedule|specifications?|specs?)\b/.test(q);
  if((last.decisionQuestion&&topic&&/what am i missing|what should (?:we|i) check/.test(q)) ||
    (hazard.test(q)&&!/\b(?:summary|all submittals|list all|how many)\b/.test(q)) ||
    (prior==='hazard'&&(follow||hazardFollow||roles&&!/rfis?|submittals?|schedule|drawing/.test(q)||/\b(?:its status|was it approved|is it approved|does it cover|exact clause|quote it)\b/.test(q)))||
    (roles && topic && last.decisionQuestion && /\b(before|by|prior to|needs to do)\b/.test(q)&&!/rfis?|submittals?/.test(q))){
    return hazardReview({...ctx,followup:prior==='hazard'&&!hazard.test(q)},topic,roles);
  }
  if(impact&&(/\b(?:rfis?|submittals?)\b/.test(q)||last.register&&/\b(those|these|them|which ones)\b/.test(q))||
     prior==='impact'&&(follow||roles&&!/rfis?|submittals?|schedule|drawing/.test(q))){
    const inherited=prior==='impact'&&last.investigationQuestion?last.investigationQuestion:
      [last.status==='late'?'overdue':'',last.register==='rfi'?'RFIs':'submittals'].join(' ');
    return impactReview({...ctx,owners:roles,explain:follow,q:/\b(?:rfis?|submittals?)\b/.test(q)?q:inherited.toLowerCase()});
  }
  if(acceptance || conflicts&&(/\b(?:dates?|schedule|timing|p6|plan|lookahead|milestones?|sequence|abatement|start)\b/.test(q)||scheduleContext)&&!/\b(?:rfis?|submittals?|drawings?|specs?)\b/.test(q) ||
     (follow&&scheduleContext&&!last.decisionQuestion)){
    return dateConflicts({...ctx,entries:ctx.planned(),explain:follow,q:follow&&prior==='conflicts'?last.investigationQuestion:follow?'Which dates conflict?':q});
  }
  return null;
}

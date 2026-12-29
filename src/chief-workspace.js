import {investigate,addHazardContext} from './chief-investigation.js';
import {answerInContext} from './chief-conversation.js?v=investigate-20261229a';
import {manualPages} from './chief-manual-pages.js?v=local-review-1';
import {isClauseQuestion,clauseAnswer,passageRelevant} from './chief-clause-evidence.js?v=local-review-1';
import {wantsLookahead,writeLookahead} from './chief-lookahead.js?v=investigate-20261229a';
import {startDecisionFollowup} from './chief-decision-followup.js?v=local-review-1';
import {registerIntent} from './chief-question-intent.js';
import {reviewStartDecision} from './chief-decision-review.js?v=local-review-1';
import {BEDFORD_PROJECT_MILESTONES} from './workspace-milestones.js';
import {rfiRows, submittalRows, specKey, referencedSheets} from './project-records-view.js';
import {effectiveRecord} from './structured-records.js';
import {scheduleWorkspaceActivities,p6ActivityRelationships,p6Area,areaName} from './p6-schedule-model.js';
import {day,label,range,shiftDate,projectToday} from './schedule-dates.js';
import {scheduleFacts} from './schedule-facts.js';

const clean=x=>String(x??'').replace(/\s+/g,' ').trim();
const fold=x=>clean(x).toLowerCase().replace(/[’']/g,'').replace(/fire[- ]stop/g,'firestop').replace(/look[- ]ahead/g,'lookahead');
const code=x=>fold(x).replace(/[^a-z0-9]/g,'');
const cut=(s,n=240)=>clean(s).length>n?clean(s).slice(0,n).replace(/\s+\S*$/,'')+'…':clean(s);
const unique=a=>[...new Set(a)];
const num=n=>n.toLocaleString('en-US');
const stop=new Set(('a an all and any as at about are be by can could did do does for from get give has have how i if in is it its me my of on or our please show tell that the their these this those to us we what whats when where which who why with would you your need needs required requirement requirements require requires per project contract contractor work specs spec section sections specification specifications say says want know find list details explain summarize must shall should under there related provide regarding only applicable according long many days take allowed allowance much before after supposed during').split(' '));
const terms=s=>unique((fold(s).match(/[a-z0-9]+/g)||[]).filter(w=>w.length>1&&!stop.has(w)).map(w=>w.replace(/s$/,'')));
const area=w=>String(w?.buildingId||w?.id?.replace(/^building-/,'')||'').toUpperCase();
function scopes(q,model){
 const keys=[...q.matchAll(/\b(?:buildings?|bldgs?\.?|b)\s*#?\s*0*(\d{1,3}a?)\b/gi)].map(m=>m[1].toUpperCase());
 for(const m of q.matchAll(/\b(?:buildings?|bldgs?\.?|b)\s*#?\s*0*\d+a?\s*(?:and|vs\.?|versus|&|,|\/|to)\s*0*(\d{1,3}a?)\b/gi))keys.push(m[1].toUpperCase());
 if(/\bmcr\b|main computer room/.test(q))keys.push('MCR');
 if(/\b(?:crescent house|bch)\b/.test(q))keys.push('CRESCENT-HOUSE');
 if(/\b(?:site work|sitework|site drawings|site schedule|osp|ductbank)\b/.test(q))keys.push('SITE');
 return unique(keys.map(k=>model.workspaces.find(w=>area(w)===k||area(w).split('-').includes(k))||k));
}
const fmtTask=t=>`${t.name} · ${day(t.start)&&day(t.finish)?range(t):label(t.start||t.finish)}`;
const byStart=(a,b)=>day(a.start||a.finish).localeCompare(day(b.start||b.finish));
const sectionRx=/\b(\d{2}[\s-]?\d{2}[\s-]?\d{2}(?:\.\d{1,2})?)\b/;
const noData='The current project files do not establish that. Try an RFI number, a sheet ID, a spec topic or a building number.';
export function answerChief(prompt,model,context={},options={}){
 return answerInContext(answerResolved,prompt,model,context,options);
}

async function answerResolved(prompt,model,context={},options={}){
 const q=fold(prompt).replace(/\b(?:3|three)[ -]wk\b/g,'three week').replace(/\birca\b/g,'icra').replace(/\bpast-due\b/g,'past due').replace(/\bover due\b/g,'overdue'), today=options.today||projectToday(), refs=[], lines=[];
 const all=model.records.filter(r=>['submittal','rfi'].includes(r.recordType));
 const sheets=model.drawings?.records||[], sections=model.specificationManual||[];
 const links=(model.chiefLinks||[]).filter(l=>l.origin==='pdf-citation');
 const schedule=model.p6Schedule, sourceDate=day(schedule?.summary?.projectDataDate);
 const whole=/\b(?:for|across) the (?:project|campus)\b|\b(project[- ]?wide|campus[- ]?wide|entire project|all (?:buildings|workspaces)|whole project|overall|across the project)\b/.test(q);
 const asked=scopes(q,model);
 const missing=asked.find(x=>typeof x==='string');
 const last=whole||asked.length?{}:context;
 const w=asked[0]||model.workspaces.find(w=>w.id===last.workspace);
 const name=w?areaName(area(w))||w.name:'Project wide';
 const state={workspace:w?.id};
 const add=(kind,id,title,page)=>{if(id&&!refs.some(r=>r.kind===kind&&r.id===id&&r.page===page))refs.push({kind,id,title,page})};
 const done=(s,more={})=>({content:(s||lines.join('\n')||noData).replace(/\b1 ((?:open )?)(RFIs|submittals|activities|sheets|sections)\b/g,(_,adj,noun)=>'1 '+adj+(noun==='activities'?'activity':noun.slice(0,-1))),chiefSources:refs.slice(0,15),chiefFocus:{...state,...more},chiefScope:name});
 const specFor=n=>sections.find(s=>specKey(s.sectionNumber)===specKey(n));
 const specRef=(s,p)=>s&&add('spec',s.sectionNumber,s.sectionNumber+(p?' · p. '+p:''),p);
 const sheetRef=s=>add('sheet',s.sheetNumber,s.sheetNumber);
 const recordRef=r=>add('record',r.record.recordId,(r.record.recordType==='rfi'?'RFI ':'Submittal ')+r.number);
 const tab=(t,title,work=w)=>work&&add(t,work.id,title);
 const taskRef=t=>add('task',t.id,t.id);
 if(missing)return done('I can’t find Building '+missing+' in the imported workspace list. Check the building number.');
 const conn=model.workspaceConnections?.[w?.id]||{};
 const localSheets=w?sheets.filter(s=>area(s)===area(w)||conn.drawings?.some(d=>d.sheetNumber===s.sheetNumber)):sheets;
 const tasks=w?scheduleWorkspaceActivities(w,schedule?.activities):schedule?.activities||[];
 const rfis=rfiRows(all,w,'all','',today);
 const subs=submittalRows(all,w,conn.relatedSubmittals).filter(r=>r.scope!=='Shared specification');
 const due=r=>r.due?(r.due<today?'past due ':'due ')+label(r.due):'';
 const owner=r=>r.ownerLabel||r.owner;
 const line=r=>[r.record.recordType==='rfi'?'RFI '+r.number:r.number+(r.revision?' rev '+r.revision:''),r.title,r.status,due(r),owner(r)&&(r.open||r.revise)?'With '+owner(r):''].filter(Boolean).join(' · ');
 const planned=()=>scheduleFacts({schedule,lookahead:model.contractorLookahead,area:w?area(w):'all',today}).entries;
 const questionRfi=/\brfis?\b|requests? for information/.test(q);
 const requiredItems=/submittal|submit /i.test(q)&&/requir|must|shall|need to submit|per spec|under section/.test(q)&&!/resubmit/.test(q);
 const questionSub=/\bsubmittals?\b|resubmi|d\/rr|revise and/.test(q);
 const number=q.match(/\brfi\s*(?:number|no\.?)?\s*#?\s*0*(\d+)\b/)?.[1];
 const sheetId=q.replace(/\b(?:on |of )?(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s+20\d{2})?\b/g,'').replace(/\b(?:clin|rfi|section|bldg|spec|building)\s+\d+\b/g,'').match(/\b(?:[a-z]{0,4}\d{1,3}|mcr|bch|site)?[a-z]{1,5}[- ]?\d{3}(?:\.\d+)?[a-z]?\b/i)?.[0];
 const sec=q.match(sectionRx)?.[1]?.replace(/-/g,' ');
 const direct=sec?specFor(sec):null;
 const subId=q.match(/\b(?:submittal\s*#?\s*)?(\d\d\s?\d\d\s?\d\d(?:\.\d+)?-\d+)\b/)?.[1];
 const exactTask=q.match(/\bbfv\.[a-z0-9.-]+/i)?.[0]?.replace(/\.$/,'');
 const isDrawing=/\b(drawings?|sheets?|plans?|blueprints?)\b/.test(q)&&!/contractor|lookahead|p6|ahead of|planned|schedule|barrier plan/.test(q);
 const isSpec=/have to submit|when.*submit|\b(specs?|sections?|specifications?|contract|requirements?|require[ds]?|shall|allowance|permitted|code|standard|clause)\b/.test(q);
 const topic=q.replace(/\b(?:our|entire) (?:job|project)\b/g,'').replace(/project[- ]wide|all buildings|entire project|campus wide|whole project/g,'').replace(/\b(?:buildings?|bldgs?\.?|b)\s*#?\s*0*\d+a?\b|\bmcr\b|crescent house/gi,'');
 const follow=/\b(it|its|that|this|those|them|these|there|same|they|he|she|these|his|her)\b|^(and |what about|who|when|why|how long|show me more|what else|where|which)/.test(q);
 const scheduleAsk=wantsLookahead(q)||/\b(planned|due to start|schedule|contractor plan|p6|schedule[ds]?|gantt|starts?|starting|finishe?s?|finishing|coming up|upcoming|next|lookahead|today|week|timeline|milestones?|activities|activity|completion|critical path|float|behind|delayed|happening|on track|cutover|activation|predecessors?|successors?)\b/.test(q);
 const prevTask=last.task&&/\b(predecessors?|successors?|float|depends on|before it|after it|this activity|that activity)\b/.test(q);


 if(isClauseQuestion(q)&&!number&&!subId&&!questionRfi&&!questionSub&&!sheetId){
   if(sec&&!direct)return done('The requested section is absent from the indexed manual. Check the section number.');
   if(direct?.sourcePageAudit && direct.sourcePageAudit!=='verified-heading')return done('I could not verify the requested section heading.');
   const pages=options.pages||manualPages(sections);
   if(!pages.length)return done('Verified manual pages are unavailable. I cannot confirm the requirement from the register or schedule.');
   const review=clauseAnswer(q,pages,model,{workspace:w?.id,name,focus:direct});
   if(review)return review;
 }
 const reviewContext={q,last,model,options,today,all,w,area:area(w),name,lines,add,done,planned,tasks,subs,rfis,recordRef,taskRef,sheetRef,specRef};
 if(asked.length<2&&!number&&!subId&&!exactTask&&!sheetId){
   const investigation=investigate(reviewContext);
   if(investigation)return investigation;
 }
 const decisionFollowup=!asked.length?startDecisionFollowup(prompt,last):null;
 if(decisionFollowup){
  const refreshed=reviewStartDecision({question:last.decisionQuestion,workspace:w,schedule,records:all,today,lookahead:model.contractorLookahead,specifications:model.specificationManual||[]});
  if(refreshed){
   const response=startDecisionFollowup(prompt,refreshed.chiefFocus);
   if(response){
    response.chiefSources=refreshed.chiefSources||[];
    response.content+='\n\n*Rechecked against the currently loaded project records for this follow-up.*';
    return response;
   }
  }
  return {...decisionFollowup,content:decisionFollowup.content+'\n\n*The previous assessment could not be recalculated. Counts reflect the prior review, not a fresh verification.*'};
 }
 const decision=asked.length>1||number||subId||exactTask?null:reviewStartDecision({question:prompt,workspace:w,schedule,records:all,today,lookahead:model.contractorLookahead,specifications:model.specificationManual||[]});
 if(decision)return addHazardContext(decision,reviewContext);
 const durationAsk=/\b(ntp|notice to proceed|period of performance|contract (?:completion|duration|end)|project (?:duration|completion|finish|end)|duration of (?:the |this )?(?:project|contract)|how long (?:is|does) (?:the |this )?(?:project|contract))\b/.test(q);
 if(durationAsk&&!asked.length&&!number&&!subId){
   for(const m of BEDFORD_PROJECT_MILESTONES.filter(m=>m.category==='contract'&&/^(Notice to Proceed|Contract Completion)/i.test(m.name))){
     lines.push('**'+m.name+'** · '+label(m.dueDate));add('ntp','notice','C08 notice');
   }
   if(schedule?.summary?.projectScheduledFinish)lines.push('P6 scheduled finish · '+label(schedule.summary.projectScheduledFinish)+' (schedule date, separate from the contract milestone).');
   const manual=options.pages||manualPages(sections);
   const s=specFor('01 00 00');
   if(s?.sourcePageAudit==='verified-heading')for(let p=s.sourcePage;p<=s.sourcePageEnd;p++){
     const quote=manual[p-1]?.match(/Period of performance is projected to be [^.]+\./i);
     if(quote){lines.push(quote[0]+' · 01 00 00, p. '+p);specRef(s,p);break}
   }
   return done();
 }
 if(w&&/\b(scope|trades|disciplines)\b/.test(q)&&!isSpec&&!questionSub&&!questionRfi){
   const groups=new Map();
   for(const s of localSheets){
     const key=s.discipline||s.originalDiscipline||'Other';
     if(!groups.has(key))groups.set(key,[]);
     groups.get(key).push(s);
   }
   lines.push('**'+name+' · '+localSheets.length+' sheets and '+tasks.length+' P6 activities**');
   for(const [trade,group] of [...groups].sort((a,b)=>b[1].length-a[1].length).slice(0,9)){
     const example=group.find(s=>/plan|riser|layout|demolition/i.test(s.sheetTitle||s.title))||group[0];
     lines.push('- '+trade+' · '+group.length+' sheets · '+example.sheetNumber+' '+(example.sheetTitle||example.title));sheetRef(example);
   }
   lines.push('Scope overview from drawing titles. Confirm limits in the drawings and contract.');
   tab('drawings','All drawings');tab('schedule','Open Gantt');return done();
 }
 if(exactTask||prevTask){
   const t=schedule?.activities?.find(t=>fold(t.id)===(exactTask||fold(last.task)));
   if(!t)return done('No P6 activity with that ID appears in the loaded schedule.');
   taskRef(t);
   lines.push('**'+t.id+'** · '+fmtTask(t),'Baseline · '+t.status+' · Total float '+(t.totalFloatHours!==''?t.totalFloatHours+' hours':'unavailable'));
   const relations=p6ActivityRelationships(schedule,t.id);
   for(const [heading,items] of Object.entries(relations)){
     lines.push('### '+heading+' ('+items.length+')');
     for(const {activity:a,type,lagHours} of items.slice(0,4))if(a){
       lines.push('- '+a.id+' · '+fmtTask(a)+' · '+type+(+lagHours?' · lag '+lagHours+' h':''));taskRef(a);
     }
   }
   return done(null,{task:t.id,workspace:model.workspaces.find(work=>area(work)===p6Area(t))?.id});
 }
 const recFocus=last.record&&(!isSpec||/\b(this|that|it|its)\b/.test(q))&&!scheduleAsk&&(follow||/status|due|ball in court|responsible|question|response|answer|impact|assigned|holding|explain/.test(q))&&!number&&!subId&&!sec&&!sheetId&&!/\b(rfis|submittals)\b/.test(q);
 if(number||subId||recFocus){
   const pool=number?rfiRows(all,null,'all','',today):subId?submittalRows(all):[...rfiRows(all,null,'all','',today),...submittalRows(all)];
   const r=pool.find(r=>number?+r.number===+number:subId?code(r.number)===code(subId):r.record.recordId===last.record);
   if(r?.ambiguous||number&&pool.filter(x=>+x.number===+number).length>1)return done('Multiple records match that number. Resolve the record or revision before relying on its status.');
   if(w&&r&&![...rfis,...subs].some(x=>x.record.recordId===r.record.recordId)){
     if(asked.length)return done('That record exists in the project register, but I cannot tie it to '+name+'. Ask for the record project wide to check its scope.');
     return answerResolved(prompt,model,{...context,workspace:undefined},options);
   }
   if(!r)return done('That ID is absent from the current register. Check the number or import a newer export.');
   const d=effectiveRecord(r.record).effective;
   recordRef(r);
   lines.push('**'+line(r)+'**');
   if(d.question)lines.push('Question · '+cut(d.question,550));
   if(d.response)lines.push('Response · '+cut(d.response,550));
   else if(r.record.recordType==='rfi')lines.push('The export has no response text. '+(d.question?'':'Only the subject is available for the question.'));
   if(d.description&&!d.question)lines.push(cut(d.description,350));
   if(d.responsibleParty||d.ballInCourt)lines.push('Assigned · '+clean(d.ballInCourt||d.responsibleParty));
   if(d.rfiManager)lines.push('RFI manager · '+d.rfiManager);
   if(d.scheduleImpact||d.costImpact)lines.push('Schedule impact · '+(d.scheduleImpact||'Unknown')+' / Cost impact · '+(d.costImpact||'Unknown'));
   const s=specFor(d.specificationSection);
   if(s){lines.push('Section '+s.sectionNumber+' · '+s.title);specRef(s)}
   const cited=referencedSheets(r.record,sheets);
   if(cited.length){lines.push('Named sheets · '+cited.map(s=>s.sheetNumber).join(', '));cited.forEach(sheetRef)}
   if(r.history?.length)lines.push('Previous revisions · '+r.history.map(h=>h.revision+' ('+h.data.status+')').join(', '));
   if(r.record.sourceRow)lines.push('Procore export · row '+r.record.sourceRow);
   if(r.revise)lines.push('Request the corrected revision and confirm it addresses the review comments.');
   else if(r.open&&r.due&&r.due<today)lines.push('Follow up on the overdue '+(r.record.recordType==='rfi'?'response':'review')+' with '+(owner(r)||'the register manager')+'. Confirm any impact against the affected activity.');
   return done(null,{record:r.record.recordId,section:s?.sectionNumber});
 }
 const sheet=(sheetId&&!/^b\s?\d+$/i.test(sheetId))?sheetId:last.sheet&&follow&&!questionRfi&&!questionSub&&!sec&&!scheduleAsk?last.sheet:'';
 if(sheet){
   const s=sheets.find(x=>code(x.sheetNumber)===code(sheet));
   if(!s)return done('I couldn’t match '+sheet.toUpperCase()+' to an indexed sheet. Check the sheet number.');
   sheetRef(s);
   const refs=links.filter(l=>l.sheetNumber===s.sheetNumber);
   lines.push('**'+s.sheetNumber+' · '+(s.sheetTitle||s.title)+'** · Drawing PDF page '+(s.pdfPageNumber||s.pageNumber));
   if(!refs.length)lines.push('No verified specification citation is indexed for this sheet. Check the drawing notes directly.');
   for(const l of refs.slice(0,8)){lines.push('- '+l.sectionNumber+' · '+(l.sectionTitle||specFor(l.sectionNumber)?.title||'')+' — '+cut(l.evidenceText,115));specRef(specFor(l.sectionNumber))}
   const named=all.filter(r=>referencedSheets(r,[s]).length);
   for(const r of named.slice(0,4)){const d=effectiveRecord(r).effective;lines.push('- '+r.recordType.toUpperCase()+' '+r.sourceRecordId+' · '+d.title);add('record',r.recordId,r.sourceRecordId)}
   return done(null,{sheet:s.sheetNumber,section:refs.length===1?refs[0].sectionNumber:null,workspace:model.workspaces.find(x=>area(x)===area(s))?.id});
 }
 if(asked.length>1){
   lines.push('**Workspace comparison · '+label(today)+'**');
   for(const x of asked){
     const scope=scheduleWorkspaceActivities(x,schedule?.activities),c=model.workspaceConnections?.[x.id]||{};
     const starts=scope.filter(t=>day(t.start)>=today).sort(byStart);
     const nr=rfiRows(all,x,'open','',today).length;
     const ns=submittalRows(all,x,c.relatedSubmittals).filter(r=>r.scope!=='Shared specification'&&(r.open||r.revise)).length;
     lines.push('### '+areaName(area(x)),`${nr} open RFIs · ${ns} submittals needing action · ${c.drawings?.length||0} sheets · ${c.indexedSpecifications?.length||0} linked sections`,`${scope.length} baseline activities. `+(starts[0]?'Next P6 start · '+fmtTask(starts[0]):'No upcoming P6 start.'));
     tab('schedule',areaName(area(x)),x);
   }
   return done();
 }
 const intent=registerIntent(prompt,last);
 if(!w&&/\b(?:can|may|should|could)\b.{0,60}\b(?:start|begin|commence|mobilize|proceed)\b/.test(q)&&!questionSub&&!questionRfi&&!isSpec){
   return done('Which building and work activity should I check? Include a proposed date or week so I can compare the plan with open decisions and prerequisites.');
 }
 const genericActions=/due today|due this week|past due|overdue|ball in court|outstanding|^whats open|action items|resubmit|revise and|d\/rr/.test(q);
 const ownerAsk=/who (?:has|owns|is holding|is responsible|is assigned)|ball in court|by (?:owner|person)/.test(q);
 const followRows=last.register&&!questionSub&&!questionRfi&&/\b(them|those|these|ones|which are|who has|who owns|which of|how many are)\b/.test(q)&&!isSpec&&!isDrawing&&!scheduleAsk;
 if(!requiredItems&&(intent?.operation==='aggregate'||questionSub||questionRfi||genericActions||followRows||ownerAsk)&&!(isSpec&&!direct&&/require|shall|must|what.*submit under/.test(q)&&!genericActions)){
   const kind=questionRfi&&questionSub?'both':intent?.kind||(followRows?last.register:'both');
   const summary=intent?.operation==='aggregate'&&kind!=='both';
   const check=/revis[eion]|resubmi|d\/rr/.test(q);
   const status=/due today/.test(q)?'today':/due this week/.test(q)?'week':/overdue|past due|late\b/.test(q)?'late':check?'revise':/not (?:yet )?approved|unapproved/.test(q)?'unapproved':/approved|accepted/.test(q)?'approved':/\bclosed/.test(q)?'closed':ownerAsk||/open|pending|outstanding|ball in court|action|awaiting|in review/.test(q)?'open':(followRows||/^what about/.test(q))&&last.status?last.status:'all';
   const query=terms(topic.replace(sectionRx,'').replace(/\b(?:summary|summari[sz]e|breakdown|roll[- ]?up|snapshot|overview|status report|count of|number of|in review|awaiting|list|accepted|not yet approved|not approved|unapproved|requests? for information|us|give|need(?:s)? attention|we|of those|provide|i have|all|ever|showing|could|our|yet|report|currently|needing|now|please|see|submit(?:ted)?|is assigned|project wide|have been|marked|got)\b/g,'').replace(/\b(?:do we have|have we got|right now|current(?:ly)?|have been|are there|are we|to be|need to be|left|working on|being|being held|on the project|waiting on|still waiting|out there|in total|received|has been|of them|on site|need to go|due dates?|give me|see|every|everything|their|his|her|over due|pending review|per company|grouped|latest|get|tied|linked|associated|assigned|belong|belonging|across all|project[- ]wide)\b/g,'').replace(/\b(rfis?|submittals?|current|outstanding|open|closed|pending|approved|overdue|late|past due|revis(?:ed?|ions?)|resubmit(?:ted|tals?)?|resubmissions?|and|review|action items|ball in court|d\/rr|by owner|holding|responsible|for information|project wide|across|buildings|them|those|with|who has|more|about|need|where|going|back|are|still|which|ones|give|total|up|this week|count|register|log|have|there|please|any|attention|status|whose|owns|waiting|today|these|right now)\b/g,'')).filter(x=>!['assignee','owner','responsible','person','number','due','court','ball','sent','how','company','hold','oldest','urgent','item','needs','needed'].includes(x));
   const topicFilter=r=>{
     const d=effectiveRecord(r.record).effective;
     if(sec&&specKey(d.specificationSection)!==specKey(sec))return false;
     if(query.length&&!query.every(k=>fold([r.title,r.number,d.description,d.responsibleParty,d.ballInCourt,d.ballInCourtCompany,d.location].join(' ')).includes(k)))return false;
     return true;
   };
   if(status==='revise'&&kind==='rfi')return done('Revision status applies to the submittal register. Ask for open or closed RFIs.');
   const pool=[...(kind==='submittal'||status==='revise'?[]:rfis),...(kind==='rfi'?[]:subs)].filter(topicFilter);
   const unresolved=pool.filter(r=>r.ambiguous||r.unknownStatus);
   const current=pool.filter(r=>!r.ambiguous&&!r.unknownStatus);
   const approved=r=>/^(?:approved|approved as noted)$/i.test(r.status);
   const filter=r=>status==='today'?r.open&&r.due===today:status==='week'?r.open&&r.due>=today&&r.due<=shiftDate(today,6):status==='late'?r.open&&r.due&&r.due<today:status==='revise'?r.revise:status==='unapproved'?(r.open||r.revise):status==='approved'?approved(r):status==='closed'?(r.isClosed||/^(closed|resolved)$/i.test(r.status)):status==='open'?r.open:true;
   const found=current.filter(filter).sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
   const rr=found.filter(r=>r.record.recordType==='rfi'),ss=found.filter(r=>r.record.recordType==='submittal');
   const registerQuery=[...query,...(sec?[sec]:[])];
   const tag=({today:'due today',unapproved:'open or for revision',week:'due within 7 days',open:'open',late:'past due',revise:'for revision',approved:'approved',closed:'closed',all:'current'})[status]||'current';
   const late=found.filter(r=>r.open&&r.due&&r.due<today);
   if(summary){
     const title=kind==='rfi'?'RFI':'Submittal';
     lines.push('**'+name+' · '+title+' register summary**');
     lines.push('**'+found.length+' '+(status==='all'?'current':status==='late'?'past due':tag)+' '+(kind==='rfi'?'RFI':'submittal')+(found.length===1?' record**':' records**')+(registerQuery.length?' matching “'+registerQuery.join(' ')+'”':'')+(status==='all'?'':' out of '+current.length+' in scope')+'.');
     const needing=found.filter(r=>r.open||r.revise);
     if(needing.length)lines.push('**'+late.length+' past due** · '+(kind==='rfi'?'':needing.filter(r=>r.revise).length+' for revision · ')+needing.filter(r=>r.open&&!r.due).length+' open without a due date.');
     const breakdown=new Map();
     for(const row of found)breakdown.set(row.status,(breakdown.get(row.status)||0)+1);
     if(found.length)lines.push('**Status breakdown**',...[...breakdown].sort((a,b)=>b[1]-a[1]).map(([label,count])=>'- '+label+' · '+count));
     if(late.length)lines.push('Follow up with '+(owner(late[0])||'the register manager')+' on the oldest overdue item, '+title+' '+late[0].number+'.');
     else if(needing.some(r=>r.revise))lines.push('Request revised submissions and check for a newer disposition.');
     const sample=needing.length?needing:found;
     for(const r of sample.slice(0,5)){recordRef(r);lines.push('- '+line(r))}
     if(sample.length>5)lines.push('Showing 5 of '+sample.length+(needing.length?' needing attention.':' matching records.'));
   }else{
   lines.push('**'+name+' · '+[kind!=='submittal'&&status!=='revise'?rr.length+' RFIs':'',kind!=='rfi'?ss.length+' submittals':''].filter(Boolean).join(' and ')+' '+tag+'**'+(sec?' · '+sec:'')+(query.length?' · Matching “'+query.join(' ')+'”':''));
   if(ownerAsk&&found.length){
     const counts=new Map();
     for(const r of found){const k=owner(r)||'Unassigned';counts.set(k,(counts.get(k)||0)+1)}
     lines.push([...counts].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,n])=>k+' ('+n+')').join(' · '));
   }
   for(const r of found.slice(0,7)){recordRef(r);lines.push('- '+line(r))}
   if(found.length>7)lines.push('Showing the first 7 by due date.');
   }
   if(unresolved.length)lines.push(unresolved.length+' rows excluded because the revision or status is unresolved.');
   if(!found.length)lines.push('No matching records were verified in this import. Check the scope and latest export before concluding none exist.');
   if(w)lines.push('Building matches only. A shared specification alone does not assign a record.');
   lines.push('Imported register'+(model.chiefImportDate?' · '+model.chiefImportDate:'')+(status==='late'?' · Compared with '+label(today):''));
   if(kind!=='rfi'&&model.identityReview?.length)lines.push(model.identityReview.length+' rows with unresolved IDs are excluded from the project register.');
   return done(null,{register:kind,status,registerQuery,record:found.length===1?found[0].record.recordId:null});
 }


 const general=/can .*start|going on|latest|update|issue|prioriti|pending decision|stand today|start work|\b(brief|briefing|overview|summary|priorities|attention|status|focus|risks?|blocking|blockers?|ready|readiness|concerns?|watch|look for|whats going on|where do we stand|tell me about)\b/.test(q);
 const trade=topic.match(/\b(plumbing|electrical|mechanical|architectural|telecom(?:munications)?|structural|civil|fire protection|hvac|security)\b/)?.[1];
 const contractAsk=/have to submit|when.*submit|\b(contract|require|requires|requirements?|required|allowed|allowance|how (many days|long)|shall|must|clause)\b/.test(q);
 if(isDrawing&&!requiredItems&&!contractAsk&&!/shop drawings/.test(q)||w&&isSpec&&!contractAsk&&!sec&&terms(topic).filter(x=>!['apply','applie','link','linked','building','referenced','associated','tied','relevant','connected','used','cover','there','available'].includes(x)).length===0){
   const discipline=s=>!trade||fold([s.discipline,s.sheetTitle,s.title].join(' ')).includes(trade.replace('telecommunications','telecom').replace('hvac','mechanical'));
   const match=localSheets.filter(discipline);
   const numbers=new Set(match.map(s=>s.sheetNumber));
   const cited=links.filter(l=>numbers.has(l.sheetNumber)&&(!sec||specKey(sec)===specKey(l.sectionNumber)));
   if(isSpec&&!sec){
     const titles=unique(cited.map(l=>l.sectionNumber));
     lines.push(`**${name} · ${titles.length} sections cited directly on ${unique(cited.map(l=>l.sheetNumber)).length} sheets**`);
     for(const n of titles.slice(0,7)){
       const group=cited.filter(l=>l.sectionNumber===n),l=group[0];
       lines.push('- '+n+' · '+(l.sectionTitle||specFor(l.sectionNumber)?.title||'')+' · '+group.map(x=>x.sheetNumber).slice(0,3).join(', '));specRef(specFor(n));sheetRef(l);
     }
     if(w)lines.push((conn.indexedSpecifications?.length||0)+' linked sections in the workspace include broader associations.');
     tab('specifications','All linked specs');
   }else{
     const search=terms(topic.replace(sectionRx,'')).filter(x=>!['drawing','sheet','plan','available','number','total','floor','call','out','cite','reference','index','have','contain','refer','showing','open','linked','callout','associated','spec','every','related','applie'].includes(x)&&!trade?.startsWith(x));
     const found=sec?match.filter(s=>cited.some(l=>l.sheetNumber===s.sheetNumber)):match.filter(s=>search.every(k=>fold(s.sheetNumber+' '+(s.sheetTitle||s.title)+' '+s.discipline).includes(k)));
     lines.push('**'+name+' · '+found.length+' '+(trade||'drawing')+' sheets**'+(sec?' citing '+sec:''));
     for(const s of found.slice(0,8)){lines.push('- '+s.sheetNumber+' · '+(s.sheetTitle||s.title)+' · p. '+(s.pdfPageNumber||s.pageNumber));sheetRef(s)}
     if(found.length>8)lines.push('Showing the first 8 sheets.');
     tab('drawings','Open drawings');
   }
   return done();
 }
 const specFollow=last.section&&follow&&!scheduleAsk&&/\b(it|that section|this spec|that spec|that|this|its|what else|those)\b/.test(q)&&!/firestop|commission|abatement|oit|icra/.test(q);
 const scheduleTopic=topic.match(/\b(abatement|asbestos|lead|barriers?|icra|testing|commissioning|cutover|activation|demo(?:lition)?|electrical|fiber|cabling|acceptance|inspection|outages?|power|shutdown|tr build-out)\b/);
 if(!direct&&!requiredItems&&!isSpec&&!contractAsk&&!/\b(?:load monitoring|load test|fire rating)\b/.test(q)&&(scheduleAsk||general||w&&!terms(topic).length||w&&scheduleTopic)&&!specFollow){

   const matched=t=>!scheduleTopic||fold(t.name).includes(scheduleTopic[1].replace(/s$/,'').replace('demolition','demo'));
   if(wantsLookahead(q)){
     const chiefMoreRows=writeLookahead({q,today,w,name,model,tasks,entries:planned(),records:all,rfis,subs,matched,lines,add,taskRef,recordRef,line,tab});
     return {...done(),chiefMoreRows};
   }
   if(!schedule?.activities?.length)return done('The P6 schedule did not load. Refresh the workspace before using schedule dates.');
   const windowMatch=q.match(/next (\d+) (days?|weeks?)/);
   const monday=shiftDate(today,-((new Date(today+'T12:00Z').getUTCDay()+6)%7));
   const from=/next week/.test(q)?shiftDate(monday,7):today;
   const until=windowMatch?shiftDate(today,Math.min(3650,+windowMatch[1]*(windowMatch[2].startsWith('week')?7:1))-1):/today/.test(q)?today:/this week/.test(q)?shiftDate(monday,6):/next week/.test(q)?shiftDate(monday,13):null;
   const plan=planned().filter(matched).sort(byStart);
   const allTasks=tasks.filter(matched).sort(byStart);
   const upcoming=t=>day(t.finish||t.start)>=from&&(!until||day(t.start||t.finish)<=until);
   const wantPast=/past|overdue|slip|behind|missed/.test(q);
   const critical=/critical|negative float/.test(q);
   const dated=allTasks.filter(t=>t.start||t.finish);
   const dates=dated.flatMap(t=>[day(t.start),day(t.finish)]).filter(Boolean).sort();
   lines.push('**'+name+' · '+num(tasks.length)+' P6 activities**'+(dates.length?' · '+(scheduleTopic?'Matching dates ':'')+label(dates[0])+' – '+label(dates.at(-1)):''));
   tab('schedule','Open Gantt');
   if(/ready|can .*start|clear to start/.test(q))lines.unshift('**Start authorization is unconfirmed.** Check signed approvals, the applicable safety controls and the latest field update before treating a planned date as clearance.');
   if(general){
     const action=[...rfis.filter(r=>r.open),...subs.filter(r=>r.open||r.revise)].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
     lines.push('### Decisions to check',`${rfis.filter(r=>r.open).length} open RFIs · ${subs.filter(r=>r.open).length} open submittals · ${subs.filter(r=>r.revise).length} to revise`);
     for(const r of action.slice(0,3)){lines.push('- '+line(r));recordRef(r)}
     if(w)lines.push(localSheets.length+' sheets · '+(conn.indexedSpecifications?.length||0)+' linked sections. Verify approvals and field conditions separately.');
   }
   if(plan.length&&!critical&&!/\b(p6 only|baseline only)\b/.test(q)){
     const show=plan.filter(t=>until?upcoming(t):scheduleTopic||wantPast||upcoming(t));
     lines.push('### Contractor lookahead · '+label(model.contractorLookahead.documentDate));
     if(!show.length)lines.push('No matching work in this date window.');
     for(const t of show.slice(0,5))lines.push('- '+(!w?t.building+' · ':'')+fmtTask(t)+' · row '+t.row);
     add('plan',area(w)||'all','Contractor plan');
     const issues=scheduleFacts({schedule,lookahead:model.contractorLookahead,records:all,area:area(w)||'all',today}).checks||[];
     if(w&&issues.length&&!scheduleTopic)for(const c of issues.slice(0,2))lines.push('**Check** · '+c.title+(c.text?' — '+c.text:''));
   }else if(/lookahead|contractor/.test(q))lines.push('No matching contractor lookahead rows were found.');
   const past=dated.filter(t=>day(t.finish)&&day(t.finish)<today&&!t.actualFinish&&!/^(completed?|finished|closed)$/i.test(t.status));
   const list=critical?dated.filter(t=>t.totalFloatHours!==''&&Number(t.totalFloatHours)<=(/negative/.test(q)?-0.00001:0)):wantPast?past:until?dated.filter(upcoming):scheduleTopic?dated:dated.filter(t=>day(t.start)>=today&&!t.actualFinish);
   const heading=critical?'Float screen':wantPast?'Past planned finishes':until?'Planned in the requested window':scheduleTopic?'Matching baseline work':'Next P6 starts';
   lines.push('### '+heading+' · '+num(list.length));
   for(const t of list.slice(0,4)){lines.push('- '+t.id+' · '+fmtTask(t)+(critical?' · '+t.totalFloatHours+' h float':''));taskRef(t)}
   if(!list.length)lines.push('No matching P6 rows.');
   if(wantPast||general||/delay|on track/.test(q))lines.push(num(past.length)+' planned finishes have passed without a recorded actual finish. Check the latest progress update before calling a delay.');
   lines.push('P6 data date '+label(sourceDate)+'. Dates are planned. Field progress is unconfirmed.');
   return done(null,{task:list.length===1?list[0].id:null});
 }
 if(sec&&!direct)return done('Section '+sec+' was not found in the indexed Bedford manual. Check the full section number.');
 const focus=direct||((specFollow||requiredItems)&&last.section?specFor(last.section):null);
 const query=terms((/after[- ]hours|hours of (operation|work)|work hours/.test(q)?'working hours':/mcr/.test(q)?q:topic).replace(sectionRx,'').replace(/\b(does it|it|its|about that|what about|cover|please|under|from|explain|which|give|me|tell|where|there|can|find|says|include|involve|apply|have|we|must|what is|for this|the same|that|allow|regarding)\b/g,''));
 if((isSpec||focus||query.length||requiredItems)&&sections.length){
   const verified=sections.filter(s=>s.sourcePageAudit==='verified-heading'&&s.sourcePage&&s.sourcePageEnd);
   if(focus&&!verified.includes(focus))return done('The section heading is not verified. Check the IFC manual before relying on this section.');
   if(!focus&&!query.length&&!requiredItems)return done('Which requirement? Give me a section number or a topic like firestopping or OIT cutover.');
   const pages=options.pages||manualPages(sections);
   if(!pages.length||focus&&!pages.slice(focus.sourcePage-1,focus.sourcePageEnd).some(Boolean))return done('The text for this section could not be verified against the page index. Check the source PDF.');
   const relevant=focus?[focus]:verified;
   if(!focus&&!isSpec&&query.length===1&&['hour','day','time','money','brief','thing','change','problem','latest','update','question','help','cost'].includes(query[0]))return done(noData);
   if(requiredItems){
     const matches=focus?[focus]:verified.filter(s=>terms(s.title).some(k=>query.filter(x=>!x.startsWith('submi')).includes(k)));
     if(matches.length!==1)return done('Which spec section? I need a single section number to distinguish required submittals from the imported register.');
     const s=matches[0];
     for(let p=Number(s.sourcePage);p<=s.sourcePageEnd;p++){
       const page=pages[p-1]||'';
       const header=page.match(/\b\d+\.\d+\s+(?:(?:ACTION|INFORMATIONAL|CLOSEOUT) )?SUBMITTALS?\b/);
       if(!header)continue;
       const body=page.slice(header.index+header[0].length).replace(/^[:. ]+/,'').split(/\b\d+\.\d+ [A-Z]{3,}\b/)[0];
       const excerpt=cut(body,1050).replace(/\s([A-Z]\.) /g,'\n- $1 ');
       lines.push('**'+s.sectionNumber+' · '+s.title+'**',header[0]+' · PDF p. '+p,excerpt,'Check the source for continuation and exceptions. This list describes requirements, not approval status.');
       specRef(s,p);return done(null,{section:s.sectionNumber});
     }
     specRef(s);return done('No separate submittal heading was found in '+s.sectionNumber+'. Check the section directly.');
   }
   const special=clauseAnswer(q,pages,model,{workspace:w?.id,name,focus});
   if(special)return special;
   const result=findClauses({pages,sections:relevant,query,q,focus});
   if(result.length){
     lines.push('**Related manual passages** · I could not establish a project-specific decision from these excerpts alone.');
     for(const {s,p,text} of result){
       lines.push('### '+s.sectionNumber+' · '+s.title+' · PDF p. '+p,text);
       specRef(s,p);
     }
     lines.push('Bedford IFC manual · Excerpts. Open the cited page for surrounding conditions.');
     return done(null,{section:result[0].s.sectionNumber});
   }
 }
 return done(focus?'No matching clause was found in '+focus.sectionNumber+'. Try a narrower term or check the section directly.':noData);
}

// Search within verified page ranges. Score individual passages, not whole divisions.
function findClauses({pages,sections,query,q,focus}){
 const timing=/allowance|how long|how many days|time frame|duration|notice|hours|prior|deadline/.test(q);
 const keys=query.filter(k=>!['allowed','time','duration','after','give','needed','contractual','scheduling','permitted','window','applie','period','minimum','provide','prior','related','listed','taken','pertain','allowance','information','detail','summary','summarize'].includes(k));
 const termsFor=k=>({
   icra:['icra','infection control risk assessment'], tr:['tr','telecommunications room'], oit:['oit','office of information'],aha:['aha','activity hazard analysis'],
   barrier:['barrier','partition'],firestop:['firestop'],firestopping:['firestop'],activation:['activation','cutover'],
   commissioning:['commission'], submittal:['submittal','submit'], clinic:['clinic'],testing:['test'], inspection:['inspect'],rated:['rated','rating'],
   lookahead:['lookahead','look ahead','short interval'],cutover:['cutover','cut-over'],asbestos:['asbestos','acm'],abatement:['abatement','removal'],cqc:['cqc','contractor quality control']
 }[k]||[k]);
 const wordGroups=keys.map(k=>termsFor(k).map(s=>new RegExp('\\b'+s+(s.length<=3?'s?\\b':''),'i')));
 const count=s=>wordGroups.reduce((n,g)=>n+Number(g.some(r=>r.test(s))),0);
 if(!focus&&!keys.length)return [];
 const candidates=[];
 const phrase=keys.join(' ');
 for(const s of sections){
   const title=fold(s.title);
   const titleHits=count(title);
   const exact=phrase&&title===phrase;
   for(let p=+s.sourcePage;p<=+s.sourcePageEnd&&p<=pages.length;p++){
     const raw=pages[p-1]||'';
     const page=fold(raw);
     if(!page)continue;
     const hits=count(page);
     if(keys.length&&!hits&&!titleHits)continue;
     if(!focus&&keys.length>=2&&hits+titleHits<Math.ceil(keys.length*.6))continue;
     const excerpts=[];
     const pieces=raw.split(/(?<=[.?!])\s+(?=[A-Z0-9])/).reduce((a,t)=>{
       if(a.length&&/^(?:[A-Z]|\d{1,3})\.$/.test(a.at(-1)))a[a.length-1]+=' '+t;
       else a.push(t);return a;
     },[]);
     for(let j=0;j<pieces.length;j++){
       let text=pieces[j].replace(/^SECTION [\d .]+[A-Z ,&/-]+PART 1\s*-\s*GENERAL\s*/,'').trim();
       if(text.length<28||/\.{5}|END OF SECTION|TABLE OF CONTENTS/i.test(text))continue;
       const lower=fold(text),hit=count(lower);
       const timed=/\b(?:\d+|seven|fourteen|thirty)\s*(?:\(\d+\)\s*)?(?:(?:work(?:ing)?|business|calendar|consecutive)\s*)?(?:day|week|hour|month)s?\b/i.test(text);
       const directive=/\b(shall|must|provide|submit|install|maintain|perform|allow|requires?|required|include|obtain|do not|before|prior to)\b/i.test(text);
       if(keys.length&&!hit&&!(titleHits&&directive))continue;
       if(!focus&&keys.length>1&&hit+titleHits<Math.ceil(keys.length*.55))continue;
       if(keys.length>1&&wordGroups.some(group=>!group.some(r=>r.test(title+' '+lower))))continue;
       if(!passageRelevant(q,keys,title,text))continue;
       let score=hit*11+titleHits*8+(exact?21:0)+(directive?7:0)+(timing&&timed?28:0)+(phrase&&lower.includes(phrase)?5:0)+(j===0?1:0);
       if(/hours?|working time/.test(q)&&/working hours|normal work hours/i.test(text))score+=32;
       if(exact&&p===Number(s.sourcePage)&&directive)score+=18;
       if(!keys.length&&focus)score+=p===Number(s.sourcePage)?18:0;
       if(/related work|refer to section|applicable publications|SECTION \d|^\d+\.\s*Section /i.test(text))score-=10;
       if(text.length>520){
         const at=Math.max(0,wordGroups.flat().map(r=>lower.search(r)).filter(i=>i>=0).sort((a,b)=>a-b)[0]||0);
         text=(at>135?'…':'')+text.slice(Math.max(0,at-130));
       }
       const visible=cut(text,415);
       if(!passageRelevant(q,keys,title,visible))continue;
       if(keys.length>1&&wordGroups.some(group=>!group.some(r=>r.test(title+' '+fold(visible)))))continue;
       excerpts.push({score,text:visible,j,hit,timed});
     }
     excerpts.sort((a,b)=>b.score-a.score||a.j-b.j);
     if(!excerpts.length)continue;
     const best=excerpts[0],second=excerpts.find((e,i)=>i&&e.score>=best.score-4&&e.text!==best.text);
     candidates.push({s,p,score:best.score+Math.min(4,hits),text:[best,second].filter(Boolean).sort((a,b)=>a.j-b.j).map(e=>e.text).join('\n')});
   }
 }
 candidates.sort((a,b)=>b.score-a.score||a.p-b.p);
 return candidates.filter((r,i)=>r.score>=candidates[0].score-12&&i<2);
}

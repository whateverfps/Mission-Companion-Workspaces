import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {answerChief} from '../src/chief-workspace.js';
import {buildSpecificationsModel} from '../src/specifications-adapter.js';

// Replay the field questions against the bundled snapshot. No network or saved chats.
const file=name=>JSON.parse(readFileSync(new URL('../project-data/bedford/'+name+'.json',import.meta.url),'utf8'));
const audits=file('specifications/source-page-audit').checks;
const manual=buildSpecificationsModel({indexedSections:file('specifications/bedford-spec-index'),canonicalSections:file('specifications/authoritative-spec-index')});
const workspaces=['61','62','MCR'].map(buildingId=>({buildingId,id:'building-'+buildingId.toLowerCase(),name:'Building '+buildingId}));
const model={records:file('imports/user-procore-imports').records,workspaces,drawings:{records:[]},
  p6Schedule:file('schedules/bedford-p6-xer'),contractorLookahead:file('schedules/contractor-lookahead-2026-12-16'),
  specificationManual:manual.records.map(s=>({...s,sourcePageAudit:audits.find(a=>a.sectionNumber===s.sectionNumber)?.status}))};
const ask=(prompt,prior,m=model)=>answerChief(prompt,m,prior?.chiefFocus||{},{today:'2026-12-29'});
const start=()=>ask('Can Building 61 start lead abatement next week?');
const plan=()=>ask('Three week lookahead for building 61');

test('overdue impact preserves the full open population and separates possible matches',async()=>{
 const result=await ask('Which of the overdue submittals actually affect the next three weeks?',await ask('Three week lookahead'));
 assert.match(result.content,/7 overdue submittals/i);
 assert.match(result.content,/0 (?:direct|verified|explicit)/i);
 assert.match(result.content,/03 30 00-1/);
 assert.match(result.content,/possible|candidate/i);
 assert.ok(result.chiefSources.some(s=>s.kind==='task'&&s.id.startsWith('BFV.MCR.St-')));
 assert.doesNotMatch(result.content,/0 submittals past due|no impact|Matching “/i);
 const why=await ask('Why?',result);
 assert.match(why.content,/activity|task/i);
 assert.match(why.content,/MCR/);
});

test('building scope does not acquire every project overdue record',async()=>{
 const r=await ask('Which overdue submittals affect the lookahead for Building 61?');
 assert.doesNotMatch(r.content,/03 30 00-1|7 overdue submittals/);
 assert.match(r.content,/Building 61/);
});

test('explain conflicting acceptance and field dates without claiming a cause',async()=>{
 const p=await plan();
 for(const q of ['Which dates conflict?','Why is final acceptance scheduled before abatement is finished?']){
  const r=await ask(q,p);
  assert.match(r.content,/Jan 11/);assert.match(r.content,/Jan 14/);
  assert.match(r.content,/cause|cannot tell why|do not explain why/i);
  assert.ok(r.chiefSources.some(s=>s.kind==='plan'));
  assert.ok(r.chiefSources.some(s=>s.id==='BFV.61.Qc-1060'));
  assert.doesNotMatch(r.content,/246 P6 activities/);
 }
});

test('the apparent AHA date conflict is reassessed against the current register and verified clause',async()=>{
 const decision=await start();
 assert.match(decision.content,/01 35 26-12/);
 const answer=await ask('Has the AHA already been approved?',decision);
 for(const re of [/01 35 26-12/,/Approved as noted/i,/General/,/01 35 26-5/,/Jan 8/,/Jan 12/,/unverified|cannot confirm|not verified/i]) assert.match(answer.content,re);
 assert.ok(answer.chiefSources.some(s=>s.page===709&&s.id==='01 35 26'));
 assert.doesNotMatch(answer.content,/01 35 26-10\b|01 35 26-11\b/);
 const proof=await ask('Where does it say that?',answer);
 assert.match(proof.content,/709/);
 const why=await ask('Why?',answer);
 assert.match(why.content,/General/);
 const newAnswer=await ask('Why?',answer,{...model,records:[]});
 assert.doesNotMatch(newAnswer.content,/01 35 26-12/);
});

test('verification roles address the proposed start without assuming assignments',async()=>{
 const r=await ask('Who needs to do what before January 8?',await start());
 assert.match(r.content,/Jan(?:uary)? 8/);
 assert.match(r.content,/01 35 26-12/);
 assert.match(r.content,/COR/);
 assert.match(r.content,/suggested|proposed roles/i);
});


const fakeSub=(n,revision,status,title,location,more={})=>({recordId:n+'-'+revision,recordType:'submittal',normalized:{
 submittalNumber:n,revision,status,title,location,workflowDueDate:'2026-12-01',...more}});
const fakeTask={id:'BFV.61.1234',name:'Concrete wall',start:'2027-01-07',finish:'2027-01-10'};
const make=(records,activities=[fakeTask])=>({records,workspaces,p6Schedule:{activities},contractorLookahead:{activities:[]},drawings:{records:[]}});
test('a later revision supersedes approval and another building is never substituted',async()=>{
 const m=make([fakeSub('A','0','A','Lead abatement AHA','Building 61'),fakeSub('A','1','Open','Lead abatement AHA','Building 61'),fakeSub('B','0','A','Lead abatement AHA','Building 62')]);
 const r=await ask('Is the lead abatement AHA approved for Building 61?',null,m);
 assert.match(r.content,/A rev 1/);assert.doesNotMatch(r.content,/A rev 0|B rev 0/);
 assert.match(r.content,/unverified/i);
 const change=await ask('And for Building 62?',r,m);
 assert.match(change.content,/B rev 0/);assert.doesNotMatch(change.content,/A rev 1/);
});
test('same location plus a trade is not an explicit link. Completed, duplicate and out-of-scope references stay separate',async()=>{
 const task=fakeTask;
 const q='Which overdue submittals affect the next three weeks?';
 for(const [loc,taskId,activities,expected] of [
  ['Building 61',task.id,[task],/1 direct/],['Building 61','',[task],/1 possible/],
  ['Building 62',task.id,[task],/1 unresolved/],['Building 61',task.id,[task,task],/1 unresolved/],
  ['Building 61',task.id,[{...task,status:'Complete'}],/1 completed/],
  ['Building 61',task.id,[{...task,start:'2027-01-22',finish:'2027-01-28'}],/1 completed/]
 ]){
  const r=await ask(q,null,make([fakeSub('A','0','Open','Rebar',''+loc,{scheduleTask:taskId})],activities));
  assert.match(r.content,expected);
 }
});
test('inspection uses only direct sheet, RFI, and specification references',async()=>{
 const m=make([fakeSub('A','0','Open','Rebar','Building 61',{scheduleTask:fakeTask.id,drawingReference:'61S-102',specificationSection:'03 30 00'}),
  {recordType:'rfi',recordId:'R1',normalized:{title:'Edge detail on 61S-102',rfiNumber:'1',status:'Open'}}]);
 m.drawings.records=[{sheetNumber:'61S-102',buildingId:'61'}];
 m.specificationManual=[{sectionNumber:'03 30 00',sourcePageAudit:'verified-heading'}];
 m.chiefLinks=[{sheetNumber:'61S-102',sectionNumber:'03 30 00',origin:'pdf-citation'}];
 const q='Which overdue submittals affect the next three weeks?';
 const r=await ask(q,null,m);
 for(const id of ['A-0','R1','61S-102','03 30 00',fakeTask.id])assert.ok(r.chiefSources.some(x=>x.id===id),id);
 m.chiefLinks[0].origin='drawing-type-inference';
 assert.doesNotMatch((await ask(q,null,m)).content,/names the same section/);
});
test('impact follow-ups preserve the overdue filter and list current owners',async()=>{
 const r=await ask('Which submittals are past due?');
 const a=await ask('Which of those affect the next three weeks?',r);
 assert.match(a.content,/7 overdue submittals/);
 assert.match((await ask('Who owns those?',a)).content,/7 overdue submittals/);
});
test('follow-up after AHA keeps the issue and names the needed evidence',async()=>{
 const r=await ask('Has the AHA been approved?',await start());
 assert.match((await ask("What's blocking it?",r)).content,/01 35 26-12/);
 const b=await ask('What is blocking it?',r);
 assert.match(b.content,/01 35 26-12/);assert.doesNotMatch(b.content,/246 P6/);
 const x=await ask('What am I missing?',b);
 assert.match(x.content,/meeting/);
});
test('a changed contractor plan clears the old conflict, with no stale source claims',async()=>{
 const r=await ask('Which dates conflict?',await plan());
 const a=await ask('Why?',r,{...model,contractorLookahead:{activities:[]}});
 assert.doesNotMatch(a.content,/Jan 14|row 10/);
});
test('owner, count and unrelated requests do not turn into impact reviews',async()=>{
 for(const q of ['Who is holding up submittals?','How many open RFIs are there?','What does RFI 40 say?']){
   const r=await ask(q);
   assert.doesNotMatch(r.content,/direct matches/);
 }
});

test('acceptance milestones are distinguished, finish-to-start requires an explicit link',async()=>{
 const q='Why is final acceptance scheduled before abatement is finished?';
 const r=await ask(q,await plan());
 assert.match(r.content,/finish-to-start/);
 assert.match(r.content,/Mar 22, 2027/);
 assert.match(r.content,/Oct 27, 2026/);
 assert.ok(r.chiefSources.some(s=>s.id==='BFV.61.Gr-1060'));
 const unlinked=await ask(q,await plan(),{...model,p6Schedule:{...model.p6Schedule,relationships:[]}});
 assert.doesNotMatch(unlinked.content,/finish-to-start|linked Building Acceptance/);
});

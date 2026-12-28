import test from 'node:test';
import assert from 'node:assert/strict';
import {answerChief} from '../src/chief-workspace.js';
import {manualPages} from '../src/chief-manual-pages.js';

const tasks=[
  ['A','Prior start','2026-12-21','2026-12-28'],
  ['B','Ends at boundary','2027-01-17','2027-01-17'],
  ['C','Outside window','2027-01-18','2027-01-19'],
  ['D','Completed task','2026-12-28','2026-12-29','Completed']
].map(([id,name,start,finish,status])=>({id:'BFV.61.'+id,name,start,finish,status}));
const lookahead={documentDate:'2026-12-16',activities:[
 {building:'61',row:1,name:'Submit AHA for abatement',start:'2026-12-16',finish:'2027-01-12'},
 {building:'61',row:2,name:'Start lead abatement',start:'2027-01-08',finish:'2027-01-11'},
 {building:'62',row:3,name:'Other site',start:'2027-01-09',finish:'2027-01-09'}
]};
const records=['A','Open','D/RR'].map((status,i)=>({recordId:'item'+i,projectId:'test',recordType:'submittal',normalized:{
 title:i===2?'Fiber cable':'Barrier plan',submittalNumber:'S'+i,revision:'0',status,location:'Building 61',workflowDueDate:'2026-12-23',ballInCourtCompany:'Reviewer'
}}));
const model={records,workspaces:['61','62'].map(buildingId=>({id:'building-'+buildingId,buildingId,name:'Building '+buildingId})),p6Schedule:{activities:tasks},contractorLookahead:lookahead};
const ask=(q,c={},m=model)=>answerChief(q,m,c,{today:'2026-12-28'});

test('rolling 21-day plan uses overlap, names sources, flags sequence and narrows to a building',async()=>{
 const first=await ask('Give me a three week look ahead for the project.');
 assert.match(first.content,/Jan 17, 2027/);
 assert.match(first.content,/Prior start/);
 assert.match(first.content,/Ends at boundary/);
 assert.match(first.content,/Other site/);
 assert.doesNotMatch(first.content,/Outside window|Completed task/);
 assert.equal(first.content.match(/### Week/g).length,3);
 assert.ok(first.content.indexOf('Past due')<first.content.indexOf('Week 1'));
 const local=await ask('And for Building 61?',first.chiefFocus);
 assert.doesNotMatch(local.content,/Other site/);
 assert.match(local.content,/Check sequence/);
 assert.ok(local.chiefSources.some(x=>x.kind==='plan'&&x.id==='61'));
 const all=await ask('Project wide?',local.chiefFocus);
 assert.match(all.content,/Other site/);
});
test('a plan can be read when P6 is unavailable',async()=>{
 const result=await ask('3-week lookahead',{}, {...model,p6Schedule:null});
 assert.match(result.content,/P6 unavailable/);
 assert.match(result.content,/Other site/);
});
test('follow-up retains topic and overdue filter for owners, then switches scope',async()=>{
 const first=await ask('How many barrier submittals are there for Building 61?');
 assert.match(first.content,/2 current submittal records/);
 const late=await ask('How many are past due?',first.chiefFocus);
 assert.match(late.content,/1 past due submittal record/);
 assert.doesNotMatch(late.content,/Fiber/);
 const owners=await ask('Who has them?',late.chiefFocus);
 assert.match(owners.content,/Reviewer \(1\)/);
 const other=await ask('And Building 62?',owners.chiefFocus);
 assert.doesNotMatch(other.content,/Reviewer/);
 assert.equal(other.chiefFocus.workspace,'building-62');
});
test('specified dates take priority over this week and blocker followup uses same plan',async()=>{
 for(const date of ['January 8','1/8/27','2027-01-08']){
  const start=await ask('Can we start lead abatement in Building 61 on '+date+'?');
  assert.equal(start.chiefFocus.decisionEvidence.from,'2027-01-08');
  const follow=await ask('What is blocking it?',start.chiefFocus);
  assert.match(follow.content,/sequencing conflict/);
  assert.ok(follow.chiefSources.some(x=>x.kind==='plan'));
 }
});
test('page reconstruction preserves gaps and rejects changed page boundaries',()=>{
 const s={sectionNumber:'X',sourcePage:2,sourcePageEnd:4,indexedContent:'one   two',sourcePageAudit:'verified-heading'};
 assert.deepEqual(manualPages([s],{X:[2,3,0,3]}).slice(1),['one','','two']);
 assert.equal(manualPages([s],{X:[2,4,0,2]}).length,0);
});
test('an unsupported requirement is not inferred from plan data or isolated keywords',async()=>{
 const s={sectionNumber:'01 00 00',title:'General',sourcePage:1,sourcePageEnd:1,sourcePageAudit:'verified-heading'};
 const fixture={...model,specificationManual:[s]};
 for(const q of ['What does the contract require for a three week look ahead?','What are the electrical load monitoring requirements?']){
   const a=await answerChief(q,fixture,{}, {pages:['Submit the manuals three weeks before final inspection. Electrical distribution loads. Monitoring equipment.']});
   assert.equal(a.chiefSources.length,0);
   assert.match(a.content,/could not verify/i);
   assert.doesNotMatch(a.content,/Week 1|final inspection/);
 }
});
test('every remaining P6 row is available and source follow-ups do not duplicate the full plan',async()=>{
 const activities=Array.from({length:11},(_,i)=>({...tasks[0],id:'BFV.61.'+i}));
 const m={...model,p6Schedule:{activities}};
 const result=await ask('Three week look ahead for Building 61',{},m);
 const extra=result.chiefMoreRows.find(group=>group.week===1&&group.source==='P6');
 assert.equal(extra.rows.length,7);
 assert.equal(extra.rows.at(-1).task,'BFV.61.10');
 const sources=await ask('Show sources',result.chiefFocus,m);
 assert.deepEqual(sources.chiefMoreRows,[]);
});
test('a busy week shows all contractor starts, flags acceptance conflict, separates due buckets and keeps P6 drill-down',async()=>{
 const activities=Array.from({length:12},(_,i)=>({id:'BFV.61.'+i,name:'Scheduled '+i,start:'2027-01-04',finish:'2027-01-05'}));
 activities.push({id:'BFV.61.Qc-1',name:'VA Final Acceptance',start:'2027-01-09',finish:'2027-01-09'});
 const plan=[...Array.from({length:9},(_,i)=>({name:'Other work '+i,building:'62',row:i+3,start:'2027-01-04',finish:'2027-01-07'})),...lookahead.activities];
 const open={recordId:'rfi',recordType:'rfi',normalized:{rfiNumber:'12',status:'Open',dueDate:'2027-01-17'}};
 const m={...model,records:[...records,open],p6Schedule:{activities},contractorLookahead:{activities:plan}};
 const result=await ask('Give me a three-week lookahead.',{},m);
 const weeks=result.content.split('### Week');
 assert.match(weeks[0],/Check sequence · Building 61/);
 assert.match(weeks[0],/final acceptance Jan 9.*through Jan 11/);
 assert.match(weeks[2],/Start lead abatement.*Jan 8/);
 assert.doesNotMatch(weeks[2],/Scheduled 1/);
 assert.match(result.content,/1 already overdue · 1 due during/);
 assert.equal(result.chiefMoreRows.find(g=>g.source==='P6'&&g.week===2).rows.length,13);
 assert.ok(result.chiefSources.some(s=>s.id==='BFV.61.Qc-1'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewStartDecision} from '../src/chief-decision-review.js';
import {findScheduleSubmittalLinks} from '../src/chief-schedule-submittal-links.js';
import {startDecisionFollowup} from '../src/chief-decision-followup.js';
const workspace={id:'building-61',buildingId:'61',name:'Building 61'};
const task={id:'BFV.61.10',name:'Lead abatement',start:'2027-01-04',finish:'2027-01-07'};
const schedule={activities:[task,{...task,id:'BFV.61.20',name:'Asbestos abatement'}]};
const sub={recordType:'submittal',recordId:'s1',normalized:{submittalNumber:'S1',title:'Lead abatement plan',revision:'B',scheduleTask:task.id,status:'D/RR',location:'Building 61'}};
const rfi={recordType:'rfi',recordId:'r1',normalized:{rfiNumber:'1',title:'Lead abatement limits',status:'Open',location:'Building 61',dueDate:'2026-12-01'}};
const lookahead={activities:[{...task,building:'61',row:1},{...task,building:'61',name:'Submit AHA for lead abatement',row:2}]};
const review=(question,other={})=>reviewStartDecision({question,workspace,schedule,today:'2026-12-29',lookahead,records:[rfi,sub],...other});
test('next week starts on Monday and isolates the hazard, documents and field work',()=>{
 const a=review('What do we need before starting lead abatement next week?');
 assert.equal(a.chiefFocus.decisionEvidence.from,'2027-01-04');
 assert.equal(a.chiefFocus.decisionEvidence.contractorActivities,1);
 assert.match(a.content,/Possible sequencing conflict/);
 assert.match(a.content,/S1 rev B.*D\/RR/);
 assert.match(a.content,/RFI 1.*past due/);
 assert.doesNotMatch(a.content,/Asbestos/);
 assert.deepEqual(a.chiefSources.map(x=>x.id).sort(),['61','BFV.61.10','r1','s1']);
 assert.match(startDecisionFollowup('Which blockers are confirmed?',a.chiefFocus).content,/S1 rev B/);
});
test('unrelated, closed or unknown RFIs and out of window schedule links stay out',()=>{
 for(const delta of [{status:'Closed'},{status:''},{title:'Asbestos'},{location:'Building 13'}]){
  const a=review('Can we start lead abatement today?',{records:[sub,{...rfi,normalized:{...rfi.normalized,...delta}}]});
  assert.equal(a.chiefFocus.decisionEvidence.linkedSubmittals.length,0);
  assert.equal(a.chiefSources.some(s=>s.id==='r1'),false);
 }
});
test('no blanket asbestos requirement on barrier, general work or lead reviews',()=>{
 const specifications=[{sectionNumber:'02 82 11',indexedContent:'Submit to the VA a minimum of 14 days prior to the pre-start meeting the following for review and approval. Meeting this requirement is a prerequisite for the pre-start meeting for this project:'}];
 for(const work of ['lead abatement','barrier installation','work'])assert.doesNotMatch(review('Can we start '+work+'?',{specifications}).content,/14 days/);
 assert.match(review('Can we start asbestos abatement?',{specifications}).content,/14 days before the pre-start meeting/);
});
test('duplicate task IDs and unscoped names shared by two buildings are ambiguous',()=>{
 for(const [scheduleTask,otherId] of [[task.id,task.id],[task.name,'BFV.13.20']]){
  const result=findScheduleSubmittalLinks({workspace,records:[{...sub,normalized:{...sub.normalized,scheduleTask,location:''}}],schedule:{activities:[task,{...task,id:otherId}]}});
  assert.equal(result.linked.length,0);
  assert.match(result.unverified[0].reason,/ambiguous/);
 }
});

import test from 'node:test';import assert from 'node:assert/strict';import {answerChief} from '../src/chief-workspace.js';
const w={id:'building-61',buildingId:'61',name:'Building 61'};
const make=(n)=>({workspaces:[w],records:[],drawings:{records:[]},specificationManual:[],p6Schedule:{summary:{projectDataDate:'2026-11-18'},activities:Array.from({length:n},(_,i)=>({id:`BFV.61.${i}`,name:'Lead abatement',start:'2027-01-05',finish:'2027-01-09'})),relationships:[]},contractorLookahead:{documentDate:'2026-12-16',activities:[]}});
test('follow-up refreshes P6 evidence instead of using saved counts',async()=>{
 const first=await answerChief('Can Building 61 start abatement next week?',make(1),{}, {today:'2026-12-29'});
 assert.equal(first.chiefFocus.decisionEvidence.p6Starts,1);
 const follow=await answerChief('Which blockers are confirmed?',make(2),first.chiefFocus,{today:'2026-12-29'});
 assert.match(follow.content,/2 matching P6 starts/);assert.match(follow.content,/Rechecked against the currently loaded/);
 assert.equal(follow.chiefFocus.decisionEvidence.p6Starts,2);
});
test('unrelated register question is not treated as start-decision follow-up',async()=>{
 const first=await answerChief('Can Building 61 start abatement next week?',make(1),{}, {today:'2026-12-29'});
 const next=await answerChief('Give me an RFI summary',make(1),first.chiefFocus,{today:'2026-12-29'});
 assert.doesNotMatch(next.content,/Rechecked against the currently loaded/);
});

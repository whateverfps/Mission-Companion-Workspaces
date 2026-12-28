import test from 'node:test';import assert from 'node:assert/strict';import {reviewStartDecision} from '../src/chief-decision-review.js';
const workspace={id:'building-61',buildingId:'61',name:'Building 61'};
const schedule={summary:{projectDataDate:'2026-11-18'},activities:[{id:'BFV.61.100',name:'Lead abatement',start:'2027-01-05',finish:'2027-01-09'},{id:'BFV.61.200',name:'Final punchlist',start:'2027-01-06',finish:'2027-01-08'}],relationships:[]};
const lookahead={documentDate:'2026-12-16',activities:[{building:'61',name:'Lead abatement',start:'2027-01-05',finish:'2027-01-09',row:12},{building:'61',name:'Paint corridor',start:'2027-01-05',finish:'2027-01-08',row:13}]};
const run=q=>reviewStartDecision({question:q,workspace,schedule,records:[],today:'2026-12-29',lookahead,specifications:[]});
test('ordinary blocker question triggers bounded start decision',()=>{const a=run("What's preventing Building 61 from starting abatement next week?");assert.match(a.content,/Start decision/);assert.match(a.content,/authorization not established/i);assert.match(a.content,/Lead abatement/);assert.doesNotMatch(a.content,/Paint corridor/);assert.doesNotMatch(a.content,/P6 BFV\.61\.200/)});
test('constraints question triggers the same decision review',()=>{assert.match(run('What are the blockers to start abatement next week?').content,/Potential constraints requiring confirmation/)});
test('unrelated questions are not intercepted',()=>{assert.equal(run('Give me the submittal summary'),null)});

test('detailed mode preserves source-rich decision graph',()=>{const a=run('Give me a detailed review: what are the blockers to start abatement next week?');assert.match(a.content,/Decision graph/);assert.match(a.content,/Practical next step/)});

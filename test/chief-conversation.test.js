import test from 'node:test';
import assert from 'node:assert/strict';
import {answerInContext} from '../src/chief-conversation.js';

const echo = (question, model, focus) => ({
 content:question, chiefFocus:focus, chiefSources:model.refs || [], chiefScope:focus.workspace || 'Project wide'
});
const run = (question, context, model = {}) => answerInContext(echo, question, model, context);
const reg = {workspace:'building-61', register:'submittal', status:'late', registerQuery:['lead', 'abatement']};

test('three-week lookahead transfers between scopes without accumulating building names',async()=>{
 const prior=await run('Show me the three week lookahead');
 const one=await run('and for building 61?', prior.chiefFocus);
 assert.equal(one.content,'Show me the three week lookahead building 61');
 const two=await run('What about Building 22?',one.chiefFocus);
 assert.equal(two.content,'Show me the three week lookahead building 22');
 const project=await run('Project wide?',two.chiefFocus);
 assert.equal(project.content,'Show me the three week lookahead project wide');
});
test('register followups retain filters, accept changes and allow explicit topic switches', async()=>{
 assert.equal((await run('who owns them?',reg)).content,'who has overdue submittals lead abatement');
 assert.equal((await run('how many are approved?',reg)).content,'how many approved submittals lead abatement');
 assert.equal((await run('only open ones for Bldg. 23',reg)).content,'list open submittals lead abatement bldg. 23');
 assert.equal((await run('list all',reg)).content,'list submittals lead abatement');
 assert.equal((await run('Who owns RFI 12?',reg)).content,'Who owns RFI 12?');
 assert.equal((await run('What are the working hours?',reg)).chiefFocus.register,undefined);
});
test('sources use a new lookup, preserve the question and never invent a citation',async()=>{
 const first=await run('When is cutover?',{}, {refs:[{kind:'spec',id:'Old section'}]});
 const fresh=await run('Where does it say that?',first.chiefFocus,{refs:[{kind:'spec',id:'New section',page:18}]});
 assert.match(fresh.content,/New section · p. 18/);
 assert.doesNotMatch(fresh.content,/Old section/);
 assert.equal(fresh.chiefFocus.lastQuestion,'When is cutover?');
 assert.match((await run('Sources?',fresh.chiefFocus)).content,/could not verify/);
});
test('explicit resets and project switches cannot leak prior context',async()=>{
 const first=await run('Schedule',reg,{projectId:'a'});
 assert.deepEqual((await run('start over',first.chiefFocus)).chiefFocus,{});
 const second=await run('sources?',first.chiefFocus,{projectId:'b'});
 assert.match(second.content,/Which answer/);
 assert.equal(second.chiefFocus.workspace,undefined);
});
test('selected task, section and barrier topic support concise questions',async()=>{
 assert.equal((await run('What comes after it?',{task:'BFV.61.100'})).content,'Successors of BFV.61.100');
 assert.equal((await run('What must we submit?',{section:'01 33 23'})).content,'Required submittals under section 01 33 23');
 assert.match((await run('Do they have to be fire rated?',{lastQuestion:'What does the spec say about ICRA barriers?'})).content,/ICRA barriers/);
});
test('scope changes never recast an exact RFI as belonging to another building',async()=>{
 const focus={record:'rfi-12',lastQuestion:'RFI 12'};
 assert.equal((await run('What about 4?',focus)).content,'RFI 4');
 assert.doesNotMatch((await run('What about Building 23?',focus)).content,/RFI 12/);
});

test('door questions retain the partition topic and where requests recheck it', async()=>{
 const focus={lastQuestion:'Do ICRA barriers have to be fire rated?'};
 const door=await run('What about the doors?',focus);
 assert.match(door.content,/ICRA barrier doors fire rating/);
 const source=await run('Where in the spec?',door.chiefFocus,{refs:[{kind:'spec',id:'A',page:4}]});
 assert.match(source.content,/p\. 4/);
 assert.equal(source.chiefFocus.lastQuestion,door.content);
});
test('time changes remove the old lookahead duration from the question',async()=>{
 for(const term of ['three-week','3 week','next 3 weeks','three weeks']) {
   const next=await run('And next week?',{lastQuestion:'Building 61 '+term+' look ahead?'});
   assert.equal(next.content,'Building 61 look ahead next week');
 }
});
test('abbreviated register changes preserve only compatible filters',async()=>{
 assert.equal((await run('What about RFIs?',reg)).content,'list overdue RFIs lead abatement');
 assert.equal((await run('What about RFIs?',{...reg,status:'approved'})).content,'list RFIs lead abatement');
 assert.match((await run('why?',{...reg,lastQuestion:'Past due submittals'})).content,/due date before/);
});

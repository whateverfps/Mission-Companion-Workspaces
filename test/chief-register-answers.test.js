import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {answerChief} from '../src/chief-workspace.js';
const data=JSON.parse(readFileSync(new URL('../project-data/bedford/imports/user-procore-imports.json',import.meta.url),'utf8'));
const model={records:data.records,workspaces:[],drawings:{records:[]},specificationManual:[],p6Schedule:{activities:[]},workspaceConnections:{},contractorLookahead:{activities:[]},identityReview:[],chiefImportDate:'2026-12-22'};
test('project submittal summary analyzes real imported register instead of searching for summary',async()=>{
 const result=await answerChief('Provide me a submittal summary.',model,{}, {today:'2026-12-28'});
 assert.match(result.content,/Submittal register summary/);assert.match(result.content,/Status breakdown/);assert.doesNotMatch(result.content,/Matching “summary”/);
 assert.match(result.content,/\d+ current submittal records/);
});
test('follow-up asks for approved counts in the same register',async()=>{
 const first=await answerChief('Submittal summary',model,{}, {today:'2026-12-28'});
 const second=await answerChief('How many are approved?',model,first.chiefFocus,{today:'2026-12-28'});
 assert.match(second.content,/approved submittal records/);assert.equal(second.chiefFocus.register,'submittal');
});
test('RFI summary is not mistaken for a title search',async()=>{
 const result=await answerChief('Give me an RFI summary',model,{}, {today:'2026-12-28'});
 assert.match(result.content,/RFI register summary/);assert.doesNotMatch(result.content,/Matching “summary”/);
});

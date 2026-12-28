import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clauseAnswer,isClauseQuestion,passageRelevant} from '../src/chief-clause-evidence.js';

const s = {sectionNumber:'01 01 10',sourcePage:1,sourcePageEnd:3,sourcePageAudit:'verified-heading'};
const model = {specificationManual:[s]};
const q = 'Do the IRCA barriers have to be fire rated?';
const noise = 'Install rated extinguisher cabinets in temporary partitions. Provide fire-rated firestop seals at temporary barrier penetrations.';
const products = 'Risk assessment. Barrier Doors: Self closing one-hour fire-rated wood 3. Dust proof one-hour fire-rated drywall 4. Filters';
const wall = 'Temporary Construction Partitions: 1. Install temporary partitions to ensure smoke-tight separation. At openings, install ¾ hour fire/smoke rated doors. 2. Install one-hour fire-rated temporary construction partitions as shown on drawings near stairs.';
test('typo, scope, conditional assembly, smoke separation and distinct doors', () => {
  const answer = clauseAnswer(q,[noise,products,wall],model,{workspace:'building-4',name:'Building 4'});
  assert.match(answer.content,/depends on the location/);
  assert.match(answer.content,/smoke-tight/);
  assert.match(answer.content,/one-hour fire-rated drywall/);
  assert.match(answer.content,/¾ hour fire\/smoke rated doors/);
  assert.match(answer.content,/which provision governs this opening/);
  assert.doesNotMatch(answer.content,/cabinet|firestop/);
  assert.equal(answer.chiefFocus.workspace,'building-4');
  assert.deepEqual(answer.chiefSources.map(x=>x.page),[3,2]);
});
test('unverified and off-topic pages cannot establish a rating', () => {
  for (const answer of [
    clauseAnswer(q,[noise],model),
    clauseAnswer(q,[wall],model,{focus:{...s,sourcePageAudit:'unchecked'}}),
    clauseAnswer(q,['','','',wall],model)
  ]) {
    assert.match(answer.content,/could not verify/);
    assert.deepEqual(answer.chiefSources,[]);
  }
  assert.match(clauseAnswer(q,[products],model).content,/could not verify/);
});
test('different ratings require comparison, never select a winner', () => {
  const answer = clauseAnswer(q,[wall,'All ICRA barriers shall be two-hour fire rated.'],model);
  assert.match(answer.content,/clauses differ/);
  assert.equal(answer.chiefSources.length,2);
});
test('avoid swallowing unrelated questions', () => {
  for (const question of ['Can barrier installation begin?', 'ICRA submittal status','Are the firestop cabinets rated?', 'Has the dig permit been approved?', 'Show the OIT schedule'])
    assert.equal(isClauseQuestion(question),false,question);
  assert.equal(clauseAnswer('OIT cutover allowance',[],model),null);
});
test('timing checks keep both denominators and use the supplied values', () => {
  const answer = clauseAnswer('What allowances are required for OIT activation and CLIN commissioning?',[
    'Each TR shall include 13 days for activation.',
    'Contractor shall schedule 19 days after each CLIN for commissioning.'
  ],model);
  assert.match(answer.content,/13 days/);
  assert.match(answer.content,/19 days/);
  assert.equal(answer.chiefSources.length,2);
});
test('hours and permit deadlines retain approval conditions', () => {
  const hours = 'With the exception of noisy tasks, work shall occur during normal work hours. Normal working hours for this contract are 6 to 9. 2. Performing on-site work outside hours requires approval. Requests shall be filed 24 hours prior.';
  assert.ok(clauseAnswer('working hours',[hours],model).content.includes(hours));
  const permit = 'The contractor shall file the electrical work permit 72 hours prior to starting electrical work.';
  assert.ok(clauseAnswer('Electrical permit lead time',[permit],model).content.includes(permit));
});
test('independent passage checks exclude stray mentions on the same page', () => {
  assert.equal(passageRelevant('load monitoring',['load','monitoring'],'Power','This concerns power monitoring.'),false);
  assert.equal(passageRelevant('load monitoring',['load','monitoring'],'Power','This concerns load monitoring.'),true);
  assert.equal(passageRelevant('How many days for commissioning?',['commissioning'],'Systems','Commissioning requires tests.'),false);
});

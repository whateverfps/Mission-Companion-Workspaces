import test from 'node:test';
import assert from 'node:assert/strict';
import {parseUpdate,compare} from '../src/update-source.js';
import {overlay} from '../src/update-data.js';
const sample=(text,kind='rfi')=>({text,kind,name:'sample.csv',date:'2026-12-29'});
const lines='Number,Subject,Status,Private\n1,Meeting,Open,false\n2,Restricted,Open,true';
test('only shareable CSV rows leave the browser, including with multiline fields',()=>{
 const file=sample(lines.replace('Meeting','"Meeting,\nminutes"'));
 const changes=parseUpdate(file);
 assert.equal(changes.excluded,1);
 assert.equal(changes.data.records.length,1);
 assert.ok(!file.text.includes('Restricted'));
 assert.equal(parseUpdate(file).data.records[0].normalized.title,'Meeting,\nminutes');
});
test('refuse empty, malformed, private-only or mislabeled exports',()=>{
 for(const csv of ['Number,Subject,Status\n1,Hello','Number,Subject,Status\n1,"hello,Open',lines.replace('false','true'),'Number,Subject,Subject,Status\n1,a,b,c'])assert.throws(()=>parseUpdate(sample(csv)));
 assert.throws(()=>parseUpdate(sample(lines,'submittal')));
});
test('withhold ambiguous identities and show all register removals',()=>{
 const base=parseUpdate(sample(lines.replace('true','false'))).data;
 const changes=parseUpdate(sample(lines+'\n3,Takeoff,Open,false\n3,Takeoff,Closed,false'));
 assert.equal(changes.withheld.length,2);
 const diff=compare('rfi',base,changes.data);
 assert.deepEqual(diff.changes.map(d=>d.type),['Removed']);
});
test('separate shared sources preserve the other register',()=>{
 const rfi=parseUpdate(sample(lines)).data;
 const sub=parseUpdate(sample('Submittal Number,Title,Status,Rev.\n101,Door,Open,1','submittal')).data;
 const revised=overlay(rfi,{submittal:sub});
 assert.equal(revised.records.length,2);
 assert.equal(revised.records[0].normalized.title,'Meeting');
 assert.equal(revised.records[1].normalized.title,'Door');
});
test('contractor plan keeps actual dates and rejects reverse intervals',()=>{
 const source='Building,Activity,Start,Finish\n61,Check plans,12/31/2026,01/02/2027';
 const plan=parseUpdate(sample(source,'plan')).data;
 assert.equal(plan.activities[0].finish,'2027-01-02');
 assert.throws(()=>parseUpdate(sample(source.replace('2027','2025'),'plan')));
});
test('P6 import rejects unmatched endpoints, duplicate IDs, and the wrong project',()=>{
 const source='%T\tPROJECT\n%F\tproj_short_name\tlast_schedule_date\n%R\tBedford\t2026-12-18 08:00\n%T\tTASK\n%F\ttask_code\ttask_id\ttask_name\n%R\tA\t1\tStart';
 assert.equal(parseUpdate(sample(source,'p6')).data.activities[0].id,'A');
 for(const bad of [source+'\n%T\tTASKPRED\n%F\ttask_id\tpred_task_id\n%R\t1\t2',source+'\n%R\tA\t2\tFinish',source.replace('Bedford','Elsewhere')])assert.throws(()=>parseUpdate(sample(bad,'p6')));
});

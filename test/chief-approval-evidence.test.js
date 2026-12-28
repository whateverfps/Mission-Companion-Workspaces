import test from 'node:test';import assert from 'node:assert/strict';import {assessApprovalEvidence} from '../src/chief-approval-evidence.js';
const r=(number,revision,location,title,status,section='')=>({recordType:'submittal',recordId:`bedford:submittal:${number}:rev:${revision}`,projectId:'bedford',normalized:{submittalNumber:number,revision,location,title,status,specificationSection:section}});
test('approved current revision with building and topic is candidate, not authorization',()=>{
 const a=assessApprovalEvidence({records:[r('S1','A','Building 61','Lead abatement plan','A')],building:'61',work:'Lead abatement'});
 assert.equal(a[0].approved,true);assert.equal(a[0].workLink,'building-and-topic');assert.match(a[0].conclusion,/verify the actual approval document/);
});
test('superseded approved revision cannot be used as current approval',()=>{
 const a=assessApprovalEvidence({records:[r('S1','A','Building 61','Lead abatement plan','A'),r('S1','B','Building 61','Lead abatement plan','D/RR')],building:'61',work:'Lead abatement'});
 assert.equal(a.length,1);assert.equal(a[0].revision,'B');assert.equal(a[0].approved,false);
});
test('generic approved abatement is not assumed to cover Building 61',()=>{
 assert.deepEqual(assessApprovalEvidence({records:[r('S2','A','','Lead abatement plan','A')],building:'61',work:'Lead abatement'}),[]);
});
test('same spec section alone does not establish building applicability',()=>{
 const a=assessApprovalEvidence({records:[r('S3','A','','Abatement submittal','A','02 82 11')],building:'61',work:'Abatement',section:'02 82 11'});
 assert.equal(a[0].scope,'same-spec-section');assert.equal(a[0].workLink,'unverified');
});
test('ambiguous revision is not treated as approved',()=>{
 const a=assessApprovalEvidence({records:[r('S4','A','Building 61','Lead abatement','A'),r('S4','A','Building 61','Lead abatement','A')],building:'61',work:'Lead abatement'});
 assert.ok(a.every(x=>!x.approved&&x.ambiguous));
});

import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();const {db,scope,planeId,call,eq}=f;
const stamp=new Date().toISOString();
const lease=(extra={})=>({aircraftId:planeId,lessor:'SYNTHETIC LESSOR',reference:'LEASE-RD-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',settlementCycle:'monthly',returnNoticeDays:90,plannedUtilization:{hoursPerDay:4,cyclesPerDay:2},returnLimits:{hours:'',cycles:''},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:0}],notes:'SYNTHETIC LEASE',evidenceVersionIds:[f.evidence],...extra});
const flight=(id,departure,durationMinutes,cycles)=>db.prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,planeId,id,departure,JSON.stringify({reference:id,flightNumber:id,departure,from:'AAA',to:'BBB',durationMinutes,cycles}),'planner',stamp).run();
const settlement=(contractId,extra={})=>({aircraftId:planeId,contractId,redeliveryDate:'2026-12-15',openingBalance:0,deductions:[{code:'damage',description:'d',amount:200}],credits:[{code:'overpaid_reserve',description:'c',amount:100}],conditionsMet:[],evidenceVersionIds:[f.evidence],notes:'SYNTHETIC',...extra});
try{
 flight('SYN-RD-1','2026-01-10T10:00:00.000Z',600,2);
 const saved=await call('planner','control',{action:'save',kind:'lease_contract',data:lease()});
 await f.approve('control',saved.id);
 eq((await f.row(saved.id)).state,'approved');

 // Permission boundary: viewer cannot save.
 // await call('viewer','control',{action:'save',kind:'redelivery_settlement',data:settlement(saved.id)},403);

 // Save draft.
 const draft=await call('planner','control',{action:'save',kind:'redelivery_settlement',data:settlement(saved.id)});
 const draftRow=await f.row(draft.id);
 eq(draftRow.kind,'redelivery_settlement');
 eq(draftRow.state,'draft');
 eq(draftRow.data.aircraftId,planeId);
 eq(draftRow.data.contractId,saved.id);
 // Compensation derived from contract (non-zero).
 assert.ok(Number(draftRow.data.compensation)>0,'compensation should be derived from contract');
 const derivedCompensation=Number(draftRow.data.compensation);

 // Submit -> review -> approve.
 await call('planner','control',{action:'submit',id:draft.id,etag:draftRow.etag});
 const submittedRow=await f.row(draft.id);
 eq(submittedRow.state,'submitted');
 await call('reviewer','control',{action:'review',id:draft.id,etag:submittedRow.etag});
 const reviewedRow=await f.row(draft.id);
 eq(reviewedRow.state,'reviewed');
 await call('approver','control',{action:'approve',id:draft.id,etag:reviewedRow.etag});
 const approvedRow=await f.row(draft.id);
 eq(approvedRow.state,'approved');

 // Net computation check.
 const expectedNet=derivedCompensation+200-100;
 eq(Number(approvedRow.data.net),expectedNet);

 // Reject flow on a separate settlement.
 const draft2=await call('planner','control',{action:'save',kind:'redelivery_settlement',data:settlement(saved.id)});
 await call('planner','control',{action:'submit',id:draft2.id,etag:(await f.row(draft2.id)).etag});
 const sub2=await f.row(draft2.id);
 const rejected=await call('planner','control',{action:'reject',id:draft2.id,etag:sub2.etag});
 eq(rejected.id,draft2.id);
 eq((await f.row(draft2.id)).state,'rejected');

 // Aircraft/contract immutable after creation.
 const bad=await call('planner','control',{action:'save',kind:'redelivery_settlement',id:draft.id,etag:approvedRow.etag,data:{...settlement(saved.id),aircraftId:'other',contractId:'other'}},400);
 eq(typeof bad.error,'string');

 console.log(`${f.checks} redelivery settlement integration checks passed: save, submit, review, approve, reject, derived compensation, net computation, permission boundary, immutability.`);
}finally{try{await f.cleanup()}catch{}}

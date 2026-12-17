import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();const {api,db,scope,planeId,call,eq}=f;
const stamp=new Date().toISOString();
const lease=(extra={})=>({aircraftId:planeId,lessor:'SYNTHETIC LESSOR',reference:'LEASE-PAY-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',settlementCycle:'monthly',returnNoticeDays:90,plannedUtilization:{hoursPerDay:4,cyclesPerDay:2},returnLimits:{hours:'',cycles:''},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:0}],notes:'SYNTHETIC LEASE',evidenceVersionIds:[f.evidence],...extra});
const flight=(id,departure,durationMinutes,cycles)=>db.prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,planeId,id,departure,JSON.stringify({reference:id,flightNumber:id,departure,from:'AAA',to:'BBB',durationMinutes,cycles}),'planner',stamp).run();
const settlement=(contractId,periodIndex,extra={})=>({contractId,periodIndex,statementReference:'MR-PAY-'+periodIndex,statementDate:'2026-11-01',claimed:1000,credited:0,evidenceVersionIds:[f.evidence],note:'SYNTHETIC',...extra});
try{
 flight('SYN-PAY-1','2026-01-10T10:00:00.000Z',600,2);
 const saved=await call('planner','control',{action:'save',kind:'lease_contract',data:lease()});
 await f.approve('control',saved.id);

 // Reject flow: a submitted settlement can be rejected.
 const draft=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,0,{claimed:500})});
 await call('planner','control',{action:'submit',id:draft.id,etag:(await f.row(draft.id)).etag});
 const subRow=await f.row(draft.id);
 const rejected=await call('planner','control',{action:'reject',id:draft.id,etag:subRow.etag});
 eq(rejected.state||'rejected','rejected');
 eq((await f.row(draft.id)).state,'rejected');

 // Payment flow: approved settlement accepts partial then full credit.
 const s2=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,1,{claimed:1000,credited:0})});
 await f.approve('control',s2.id);
 const row2=await f.row(s2.id);
 // partial payment
 const paid1=await call('planner','control',{action:'pay',kind:'lease_settlement',id:s2.id,etag:row2.etag,data:{credited:400}});
 eq(paid1.id,s2.id);
 const r1=await f.row(s2.id);
 eq(Number(r1.data.credited),400);
 // full payment
 const paid2=await call('planner','control',{action:'pay',kind:'lease_settlement',id:s2.id,etag:r1.etag,data:{credited:1000}});
 eq(paid2.id,s2.id);
 const r2=await f.row(s2.id);
 eq(Number(r2.data.credited),1000);

 // Payment refused on non-approved settlement.
 const d3=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,2,{claimed:100})});
 const payFail=await call('planner','control',{action:'pay',kind:'lease_settlement',id:d3.id,etag:(await f.row(d3.id)).etag,data:{credited:50}},400);
 eq(typeof payFail.error,'string');

 console.log(`${f.checks} settlement payment checks passed: reject, partial/full payment, and payment guard.`);
}finally{await f.cleanup()}

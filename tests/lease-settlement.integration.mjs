import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();const {api,db,scope,planeId,call,eq}=f;
const stamp=new Date().toISOString();
// Due dates are reported relative to the request clock, so compare them the same way.
const dueDays=(date)=>Math.round((Date.parse(date+'T00:00:00.000Z')-Date.now())/86400000);
// Overdue follows the request clock and ignores statements that are in flight or approved.
const monthDue=Array.from({length:12},(_,m)=>new Date(Date.UTC(2026,m+1,0)+30*86400000).toISOString().slice(0,10));
const overdueAt=(recorded,pending)=>monthDue.filter((d)=>d<new Date().toISOString().slice(0,10)).length-recorded-pending;
const lease=(extra={})=>({aircraftId:planeId,lessor:'SYNTHETIC LESSOR',reference:'LEASE-SET-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',settlementCycle:'monthly',returnNoticeDays:90,plannedUtilization:{hoursPerDay:4,cyclesPerDay:2},returnLimits:{hours:'',cycles:''},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:0},{code:'ENGINE',basis:'flight_cycle',rate:20,cap:100,openingBalance:0},{code:'MONTHLY',basis:'calendar_month',rate:1000,cap:5000,openingBalance:0}],notes:'SYNTHETIC LEASE',evidenceVersionIds:[f.evidence],...extra});
const flight=(id,departure,durationMinutes,cycles)=>db.prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,planeId,id,departure,JSON.stringify({reference:id,flightNumber:id,departure,from:'AAA',to:'BBB',durationMinutes,cycles}),'planner',stamp).run();
const settlement=(contractId,periodIndex,extra={})=>({contractId,periodIndex,statementReference:'MR-2026-'+periodIndex,statementDate:'2026-11-01',claimed:0,credited:0,evidenceVersionIds:[f.evidence],note:'SYNTHETIC STATEMENT',...extra});
try{
 flight('SYN-SET-1','2026-01-10T10:00:00.000Z',600,2);
 flight('SYN-SET-2','2026-02-05T10:00:00.000Z',300,1);
 const saved=await call('planner','control',{action:'save',kind:'lease_contract',data:lease()});
 await f.approve('control',saved.id);
 eq((await f.row(saved.id)).state,'approved');

 // Settlement writes use the same permission boundary and three-stage approval as contracts.
 await call('viewer','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,0,{claimed:1040})},403);
 const january=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,0,{claimed:1040,credited:1040})});
 const januaryRow=await f.row(january.id);
 eq(januaryRow.kind,'lease_settlement');
 eq(januaryRow.state,'draft');
 eq(januaryRow.data.aircraftId,planeId);
 eq([januaryRow.data.periodFrom,januaryRow.data.periodTo,januaryRow.data.periodDue],['2026-01-01','2026-01-31','2026-03-02']);

 // An unapproved statement is visible but never counted as recorded, and the claim is
 // matched against the journal-driven accrual of its own period.
 const pending=await call('viewer','leasing');
 const pendingPeriod=pending.contracts[0].settlements[0];
 eq(pendingPeriod.state,'pending');
 eq(pendingPeriod.accrued,1040);
 eq(pendingPeriod.settlement.claimed,1040);
 eq(pendingPeriod.settlement.variance,0);
 eq(pendingPeriod.settlement.claimState,'matched');
 eq(pendingPeriod.settlement.creditState,'settled');
 eq(pendingPeriod.settlement.outstanding,0);
 eq(pending.contracts[0].settlement,{periods:12,recorded:0,pending:1,overdue:overdueAt(0,1),claimed:0,credited:0,outstanding:0,variance:0,disputed:0,nextDue:{index:1,label:'2026-02-01 → 2026-02-28',dueDate:'2026-03-30',state:'overdue',days:dueDays('2026-03-30')}});

 await f.approve('control',january.id);
 eq((await f.row(january.id)).state,'approved');
 const recorded=await call('viewer','leasing');
 eq(recorded.contracts[0].settlements[0].state,'recorded');
 eq(recorded.contracts[0].settlement.recorded,1);
 eq(recorded.contracts[0].settlement.pending,0);
 eq(recorded.contracts[0].settlement.claimed,1040);
 eq(recorded.contracts[0].settlement.outstanding,0);
 eq(recorded.settlement.recorded,1);
 eq(recorded.settlement.periods,12);
 eq(recorded.settlement.claimed,1040);

 // One statement per period, only after the period ended, and never dated in the future.
 const duplicate=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,0,{claimed:1000})},400);
 eq(duplicate.error.includes('مسجلة بالفعل'),true);
 const openPeriod=pending.contracts[0].settlements.find((p)=>p.state==='current');
 eq(Boolean(openPeriod),true);
 const current=await call('planner','control',{action:'save',kind:'lease_settlement',data:{...settlement(saved.id,openPeriod.index,{claimed:1}),statementDate:openPeriod.from}},400);
 eq(current.error.includes('بعد نهايتها'),true);
 const future=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,1,{claimed:1,statementDate:new Date(Date.now()+86400000).toISOString().slice(0,10)})},400);
 eq(future.error.includes('لا يتجاوز اليوم'),true);
 const beforePeriod=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,1,{claimed:1,statementDate:'2025-12-15'})},400);
 eq(beforePeriod.error.includes('قبل بداية الفترة'),true);
 const badCredit=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,1,{claimed:100,credited:500})},400);
 eq(badCredit.error.includes('يتجاوز المطالبة'),true);
 const missingContract=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement('no-such-contract',1,{claimed:1})},404);
 eq(typeof missingContract.error,'string');

 // A draft statement can be corrected before approval; the variance is announced, not hidden.
 const february=await call('planner','control',{action:'save',kind:'lease_settlement',data:settlement(saved.id,1,{claimed:4000})});
 const edited=await call('planner','control',{action:'save',kind:'lease_settlement',id:february.id,etag:(await f.row(february.id)).etag,data:settlement(saved.id,1,{claimed:5000,credited:2000})});
 eq(edited.id,february.id);
 await f.approve('control',february.id);
 const final=await call('viewer','leasing');
 const period1=final.contracts[0].settlements[1];
 eq(period1.accrued,1520);
 eq(period1.state,'recorded');
 eq(period1.settlement.variance,3480);
 eq(period1.settlement.claimState,'over_claim');
 eq(period1.settlement.creditState,'partial');
 eq(period1.settlement.outstanding,3000);
 eq(final.contracts[0].settlement,{periods:12,recorded:2,pending:0,overdue:overdueAt(2,0),claimed:6040,credited:3040,outstanding:3000,variance:3480,disputed:1,nextDue:{index:2,label:'2026-03-01 → 2026-03-31',dueDate:'2026-04-30',state:'overdue',days:dueDays('2026-04-30')}});
 eq(final.settlement.recorded,2);
 eq(final.settlement.disputed,1);
 eq(final.settlement.nextDue.aircraft,'SYN-A');
 const notice=final.contracts[0].notice;
 eq([notice.days,notice.opensOn,notice.state], [90,'2026-10-02','open']);

 // The scoped read model filters statements by aircraft like contracts.
 const scoped=await call('viewer','leasing',undefined,200,'?aircraftId='+planeId);
 eq(scoped.contracts[0].settlement.recorded,2);

 // The backup reader re-derives the statement period, so a tampered window is refused.
 const rows=(await db.prepare("SELECT * FROM extension_items WHERE kind IN ('lease_contract','lease_settlement','aircraft_reference','aircraft_reference_revision','document')").all()).results;
 const planes=(await db.prepare('SELECT * FROM records').all()).results;
 const versions=(await db.prepare('SELECT * FROM document_versions').all()).results;
 const files=versions.map((v)=>({versionId:v.id,sourceKey:v.storage_key,backupKey:'backups/'+scope+'/lease-settlement/'+v.id,digest:v.digest,size:Number(v.size)}));
 const snapshot=await api.sealSnapshot(scope,{extension_items:rows,records:planes,document_versions:versions},undefined,files);
 eq((await api.validateSnapshot(snapshot,scope)).valid,true);
 const tampered=JSON.parse(JSON.stringify(snapshot));
 const target=tampered.tables.extension_items.find((r)=>r.kind==='lease_settlement'&&JSON.parse(r.data).periodIndex===0);
 const parsed=JSON.parse(target.data);
 parsed.periodDue='2026-04-01';
 target.data=JSON.stringify(parsed);
 const resealed=await api.sealSnapshot(scope,{extension_items:tampered.tables.extension_items,records:tampered.tables.records,document_versions:tampered.tables.document_versions},tampered.createdAt,files);
 await assert.rejects(()=>api.validateSnapshot(resealed,scope),/فترة التسوية لا تطابق دورة عقد الإيجار/);
 console.log(`${f.checks} lease settlement integration checks passed: permission boundary, staged approval, pending vs recorded statements, journal matching, duplicate/period/date guards, draft correction, scoped reads and backup tamper detection.`);
}finally{await f.cleanup()}

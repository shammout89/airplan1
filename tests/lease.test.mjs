import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/lease.ts'],outfile:'.sites-runtime/lease-test.mjs',bundle:true,platform:'node',format:'esm'});
const {validateLeaseData,completeMonths,leaseAccrual,leasePortfolio,normalizeLease}=await import('../.sites-runtime/lease-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},reject=(fn,label)=>{assert.throws(fn,undefined,label);checks++};

const now=Date.parse('2026-11-25T00:00:00.000Z');
const plane={id:'p1',kind:'aircraft',data:{name:'SYN-A',hours:1000,cycles:500,profileStatus:'verified'}};
const other={id:'p2',kind:'aircraft',data:{name:'SYN-B',hours:10,cycles:5,profileStatus:'verified'}};
const draft={id:'p3',kind:'aircraft',data:{name:'SYN-C',hours:1,cycles:1,profileStatus:'draft'}};
const flight=(id,departure,durationMinutes,cycles)=>({id,aircraft_id:'p1',departure,data:{departure,durationMinutes,cycles,reference:id}});
const c={records:[plane,other,draft],items:[],planning:[],flights:[flight('F1','2026-02-01T10:00:00.000Z',100,1),flight('F2','2026-03-01T10:00:00.000Z',200,2),flight('F3','2025-12-01T10:00:00.000Z',600,6),flight('F4','2027-01-05T10:00:00.000Z',600,6)]};
const contract=(extra={})=>({id:'lease-1',kind:'lease_contract',code:'LEASE-1',state:'approved',data:{aircraftId:'p1',lessor:'SYNTHETIC LESSOR',reference:'LEASE-SYN-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',plannedUtilization:{hoursPerDay:5,cyclesPerDay:2},returnLimits:{hours:1200,cycles:700},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:50},{code:'ENGINE',basis:'flight_cycle',rate:20,cap:100,openingBalance:0},{code:'MONTHLY',basis:'calendar_month',rate:1000,cap:5000,openingBalance:500}],notes:''},...extra});

// Calendar months count complete months only.
eq(completeMonths('2026-01-15',Date.parse('2026-03-14T00:00:00.000Z')),1);
eq(completeMonths('2026-01-15',Date.parse('2026-03-15T00:00:00.000Z')),2);
eq(completeMonths('2026-01-31',Date.parse('2026-02-28T00:00:00.000Z')),0);
eq(completeMonths('2026-06-01',Date.parse('2026-01-01T00:00:00.000Z')),0);

// Contract validation: identity, window, utilisation and reserve lines.
const valid=validateLeaseData({lessor:'LESSOR',reference:'REF-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',plannedUtilization:{hoursPerDay:'5',cyclesPerDay:2},returnLimits:{hours:'',cycles:'501'},reserves:[{code:'af',basis:'flight_hour',rate:'100',cap:'',openingBalance:''},{code:'FC',basis:'flight_cycle',rate:20,cap:100,openingBalance:0}],notes:'ok'});
eq(valid.reserves[0],{code:'AF',basis:'flight_hour',rate:100,cap:0,openingBalance:0});
eq(valid.returnLimits,{hours:'',cycles:501});
eq(valid.plannedUtilization,{hoursPerDay:5,cyclesPerDay:2});
const base={lessor:'LESSOR',reference:'REF-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',reserves:[{code:'AF',basis:'flight_hour',rate:10}]};
const withExtra=validateLeaseData({...base,securityDeposit:'250000',phaseInCost:12000,phaseOutCost:'8000',terminationNoticeDate:'2026-10-01'});
eq(withExtra.securityDeposit,250000);eq(withExtra.phaseInCost,12000);eq(withExtra.phaseOutCost,8000);eq(withExtra.terminationNoticeDate,'2026-10-01');
eq(validateLeaseData(base).securityDeposit,0);reject(()=>validateLeaseData({...base,securityDeposit:-1}),'negative security deposit');
const accounting=validateLeaseData({...base,rouAsset:'500000.5',leaseLiability:400000,discountRatePct:'7.5'});
eq(accounting.rouAsset,500000.5);eq(accounting.leaseLiability,400000);eq(accounting.discountRatePct,7.5);
const blankAccounting=validateLeaseData(base);eq(blankAccounting.rouAsset,0);eq(blankAccounting.leaseLiability,0);eq(blankAccounting.discountRatePct,0);eq(blankAccounting.phaseInCost,0);eq(blankAccounting.phaseOutCost,0);
reject(()=>validateLeaseData({...base,discountRatePct:101}),'discount rate over 100');
reject(()=>validateLeaseData({...base,rouAsset:-1}),'negative right-of-use asset');
reject(()=>validateLeaseData({...base,terminationNoticeDate:'2026-02-30'}),'invalid termination notice date');
reject(()=>validateLeaseData({...base,leaseType:'charter'}),'unknown lease type');
reject(()=>validateLeaseData({...base,redeliveryDate:'2025-12-31'}),'redelivery before accrual');
reject(()=>validateLeaseData({...base,reserves:[]}),'no reserves');
reject(()=>validateLeaseData({...base,reserves:Array.from({length:13},(_,i)=>({code:'R'+i,basis:'flight_hour',rate:1}))}),'too many reserves');
reject(()=>validateLeaseData({...base,reserves:[{code:'AF',basis:'flight_hour',rate:10},{code:'AF',basis:'flight_cycle',rate:10}]}),'duplicate reserve code');
reject(()=>validateLeaseData({...base,reserves:[{code:'AF',basis:'per_year',rate:10}]}),'unknown basis');
reject(()=>validateLeaseData({...base,reserves:[{code:'AF',basis:'flight_hour',rate:0}]}),'zero rate');
reject(()=>validateLeaseData({...base,reserves:[{code:'AF',basis:'flight_hour',rate:10,cap:100,openingBalance:200}]}),'opening above cap');
reject(()=>validateLeaseData({...base,plannedUtilization:{hoursPerDay:25,cyclesPerDay:0}}),'daily hours over 24');

// Overlap guard: a second contract for the same tail cannot be approved over an existing one.
reject(()=>normalizeLease({aircraftId:'p1',...base,reference:'REF-2'},null,{...c,items:[contract()]}),'overlapping contract');
eq(normalizeLease({aircraftId:'p1',...base},null,{...c,items:[contract({data:{...contract().data,aircraftId:'p2'}})]}).data.aircraftId,'p1');
reject(()=>normalizeLease({aircraftId:'p3',...base},null,c),'aircraft card not verified');
reject(()=>normalizeLease({aircraftId:'p2',...base,reference:'CHANGED'},{id:'lease-x',data:{...contract().data,aircraftId:'p2',reference:'REF-1'}},c),'reference is stable');
eq(normalizeLease({aircraftId:'p2',...base,reference:'REF-9'},null,c).data.reference,'REF-9');

// Accrual: only flights inside the accrual window count; caps bind; the opening balance is preserved.
const status=leaseAccrual(contract(),c,now);
eq(status.aircraft,'SYN-A');
eq(status.accrual,{hours:5,cycles:3,months:10,flights:2,windowDays:328});
eq(status.utilization.source,'observed');
eq(status.reserves[0].accrued,550);
eq(status.reserves[1].accrued,60);
eq(status.reserves[1].remainingToCap,40);
eq(status.reserves[2].accrued,5000);
eq(status.reserves[2].capped,true);
eq(status.totals.accrued,5610);
eq(status.totals.remainingToCap,40);
eq(status.daysToRedelivery,37);
eq(status.state,'active');
eq(status.projection.returnLimits.hours.state,'ok');
eq(status.projection.returnLimits.cycles.state,'ok');
eq(status.projection.returnLimits.cycles.projected,500.3);
eq(status.projection.returnLimits.hours.projected,1000.6);
eq(status.partial,false);
// Forecast beyond the return limit is flagged instead of silently passing.
const exceeded=leaseAccrual(contract({data:{...contract().data,returnLimits:{hours:1000,cycles:500}}}),c,now);
eq(exceeded.projection.returnLimits.hours.state,'exceeded');
eq(exceeded.projection.returnLimits.cycles.state,'exceeded');
eq(exceeded.projection.returnLimits.hours.remaining,-0.6);
// No flight history falls back to the contract assumption, and flags the result as a planning estimate.
const assumed=leaseAccrual(contract({id:'lease-2',code:'LEASE-2',data:{...contract().data,aircraftId:'p2',accrualStart:'2026-11-01',redeliveryDate:'2026-12-01',reserves:[{code:'AF',basis:'flight_hour',rate:10,cap:0,openingBalance:0}]}}),c,now);
eq(assumed.utilization.source,'planned');
eq(assumed.accrual.hours,0);
eq(assumed.daysToRedelivery,7);
eq(assumed.projection.hours,45);
eq(assumed.reserves[0].projectedAtRedelivery,350);
eq(assumed.reserves[0].additionalToRedelivery,350);
eq(assumed.assumptions.some(line=>line.includes('تقدير تخطيطي')),true);
// No history and no assumption: the forecast is explicitly unavailable, never a fabricated number.
const unknown=leaseAccrual(contract({id:'lease-3',data:{...contract().data,aircraftId:'p2',plannedUtilization:{hoursPerDay:0,cyclesPerDay:0}}}),c,now);
eq(unknown.projection.hours,null);
eq(unknown.totals.projectedAtRedelivery,null);
eq(unknown.partial,true);
eq(unknown.assumptions.some(line=>line.includes('لا حركات مسجلة')),true);
// Before the accrual start nothing is accrued and no flight is counted.
const early=leaseAccrual(contract({data:{...contract().data,accrualStart:'2027-01-01',redeliveryDate:'2027-12-31'}}),c,now);
eq(early.state,'not_started');
eq(early.accrual.flights,0);
eq(early.accrual.months,0);
eq(early.reserves[0].accrued,50);

// Portfolio ignores unapproved records and totals the approved ones.
const portfolio=leasePortfolio([contract(),contract({id:'lease-2',state:'draft',data:{...contract().data,aircraftId:'p2'}}),contract({id:'lease-3',state:'superseded',data:{...contract().data,aircraftId:'p2'}})],c,now);
eq(portfolio.totals.contracts,1);
eq(portfolio.totals.accrued,5610);
eq(portfolio.totals.returnAlerts,0);
eq(portfolio.contracts[0].contractId,'lease-1');

console.log(`${checks} lease MR checks passed: contract validation, overlap guard, journal accrual, caps, complete-month basis, utilisation fallback and redelivery return limits.`);

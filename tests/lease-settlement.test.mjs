import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/lease.ts','lib/lease-settlement.ts','lib/lease-view.ts'],outdir:'.sites-runtime/settlement-tests',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {leaseAccrual,leasePortfolio,leaseSettlementPeriods}=await import('../.sites-runtime/settlement-tests/lease.mjs');
const {validateLeaseSettlementData,normalizeLeaseSettlement}=await import('../.sites-runtime/settlement-tests/lease-settlement.mjs');
const {leaseSettlementDefaults}=await import('../.sites-runtime/settlement-tests/lease-view.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++},reject=(fn,label)=>{assert.throws(fn,undefined,label);checks++};

const now=Date.parse('2026-11-25T00:00:00.000Z');
const plane={id:'p1',kind:'aircraft',data:{name:'SYN-A',hours:9000,cycles:4000,profileStatus:'verified'}};
const flight=(id,departure,durationMinutes,cycles)=>({id,aircraft_id:'p1',departure,data:{departure,durationMinutes,cycles,reference:id}});
const c={records:[plane],planning:[],items:[],flights:[
 flight('F1','2026-01-10T09:00:00.000Z',600,2),
 flight('F2','2026-03-05T09:00:00.000Z',300,1),
 flight('F3','2026-08-20T09:00:00.000Z',120,0),
 flight('F4','2026-10-05T09:00:00.000Z',900,3)]};
const leaseData=()=>({
 aircraftId:'p1',lessor:'SYNTHETIC LESSOR',reference:'LEASE-SYN-2',leaseType:'dry',
 accrualStart:'2026-01-01',redeliveryDate:'2026-09-30',settlementCycle:'monthly',returnNoticeDays:90,
 plannedUtilization:{hoursPerDay:5,cyclesPerDay:2},returnLimits:{hours:1200,cycles:700},
 reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:50},{code:'ENGINE',basis:'flight_cycle',rate:20,cap:100,openingBalance:0}],
 notes:''});
const contract=(data=leaseData())=>({id:'lease-1',kind:'lease_contract',code:'LEASE-1',state:'approved',data});
const record=(periodIndex,extra={})=>({id:'set-'+periodIndex,kind:'lease_settlement',code:'SET-'+periodIndex,state:'approved',data:{contractId:'lease-1',periodIndex,statementReference:'MR-2026-'+periodIndex,statementDate:'2026-11-01',claimed:0,credited:0,note:'',...extra}});

// Settlement periods follow the contract cadence without drifting, and the final
// period is cut at redelivery.
const monthly=leaseSettlementPeriods(leaseData());
eq(monthly.length,9);
eq(monthly[0],{index:0,from:'2026-01-01',to:'2026-01-31',dueDate:'2026-03-02'});
eq(monthly[1].from,'2026-02-01');
eq(monthly[8],{index:8,from:'2026-09-01',to:'2026-09-30',dueDate:'2026-10-30'});
const quarterly=leaseSettlementPeriods({...leaseData(),settlementCycle:'quarterly',redeliveryDate:'2027-06-15'});
eq(quarterly.length,6);
eq(quarterly[2].from,'2026-07-01');
eq(quarterly[5],{index:5,from:'2027-04-01',to:'2027-06-15',dueDate:'2027-07-15'});
const anchored=leaseSettlementPeriods({...leaseData(),accrualStart:'2026-01-31',redeliveryDate:'2026-06-30'});
eq(anchored.map(p=>p.from),['2026-01-31','2026-02-28','2026-03-31','2026-04-30','2026-05-31','2026-06-30']);
eq(leaseSettlementPeriods({...leaseData(),redeliveryDate:'2025-12-31'}).length,0);

// Period accrual is journal-derived: the sum over periods equals the contract accrual
// minus the opening balance, and out-of-window flights never leak into a period.
const accrual=leaseAccrual(contract(),c,now);
const sum=(rows,key)=>Math.round(rows.reduce((n,r)=>n+Number(r[key]||0),0)*100)/100;
eq(accrual.settlements.length,9);
eq(accrual.settlements[0].accrued,1040);
eq(accrual.settlements[1].accrued,0);
eq(accrual.settlements[2].accrued,520);
eq(accrual.settlements[7].accrued,200);
eq(accrual.settlements[8].accrued,0);
eq(sum(accrual.settlements,'accrued'),1760);
eq(accrual.totals.accrued,1810);
eq(accrual.settlements[0].accrual,{hours:10,cycles:2,months:0});
eq(accrual.settlements[0].lines,[{code:'AIRFRAME',accrued:1000},{code:'ENGINE',accrued:40}]);
// Calendar-month accrual belongs to the period in which the month completes, so the
// period totals still add up to the contract accrual.
const monthlyContract=contract({...leaseData(),reserves:[{code:'RENT',basis:'calendar_month',rate:1000,cap:0,openingBalance:0}]});
const monthAccrual=leaseAccrual(monthlyContract,c,now);
eq(monthAccrual.settlements[0].accrued,0);
eq(monthAccrual.settlements[1].accrual.months,1);
eq(monthAccrual.settlements[1].accrued,1000);
eq(sum(monthAccrual.settlements,'accrued'),8000);
eq(monthAccrual.totals.accrued,8000);

// Without a statement every elapsed period is either due inside the grace window or
// overdue after it; current and future periods are never reported as late.
eq(accrual.settlements.map(p=>p.state),['overdue','overdue','overdue','overdue','overdue','overdue','overdue','overdue','overdue']);
eq(accrual.settlement,{periods:9,recorded:0,pending:0,overdue:9,claimed:0,credited:0,outstanding:0,variance:0,disputed:0,nextDue:{index:0,label:'2026-01-01 → 2026-01-31',dueDate:'2026-03-02',state:'overdue',days:-268}});
const mid=leaseAccrual(contract(),c,Date.parse('2026-09-15T00:00:00.000Z'));
eq(mid.settlements[7].state,'due');
eq(mid.settlements[8].state,'current');
const before=leaseAccrual(contract(),c,Date.parse('2026-02-10T00:00:00.000Z'));
eq(before.settlements[0].state,'due');
eq(before.settlements[1].state,'current');
eq(before.settlements[2].state,'upcoming');

// Claim matching is announced, never silently corrected: variance = claim - accrual,
// tolerance = max(1, 1% of accrual), and credit settles the claim independently.
const matched=leaseAccrual(contract(),c,now,[record(0,{claimed:1040,credited:1040})]).settlements[0];
eq(matched.settlement.claimState,'matched');
eq(matched.settlement.variance,0);
eq(matched.settlement.tolerance,10.4);
eq(matched.settlement.creditState,'settled');
eq(matched.settlement.outstanding,0);
eq(matched.state,'recorded');
const over=leaseAccrual(contract(),c,now,[record(0,{claimed:2040,credited:1040})]).settlements[0];
eq(over.settlement.claimState,'over_claim');
eq(over.settlement.variance,1000);
eq(over.settlement.creditState,'partial');
eq(over.settlement.outstanding,1000);
const under=leaseAccrual(contract(),c,now,[record(0,{claimed:1000,credited:0})]).settlements[0];
eq(under.settlement.claimState,'under_claim');
eq(under.settlement.variance,-40);
eq(under.settlement.creditState,'unpaid');
const tolerance=leaseAccrual(contract(),c,now,[record(0,{claimed:1045})]).settlements[0];
eq(tolerance.settlement.claimState,'matched');
eq(tolerance.settlement.variance,5);
const floor=leaseAccrual(contract({...leaseData(),reserves:[{code:'FLAT',basis:'flight_hour',rate:0.5,cap:0,openingBalance:0}]}),{...c,flights:[]},now,[record(0,{claimed:1})]).settlements[0];
eq(floor.settlement.tolerance,1);
eq(floor.settlement.claimState,'matched');

// The highest workflow state wins for a period, and drafts stay "pending" so the UI
// cannot mistake an unapproved claim for a recorded one.
const precedence=leaseAccrual(contract(),c,now,[{...record(0,{claimed:1040}),id:'set-draft',code:'SET-D',state:'draft'},record(0,{claimed:1040})]).settlements[0];
eq(precedence.settlement.code,'SET-0');
eq(precedence.state,'recorded');
const pending=leaseAccrual(contract(),c,now,[{...record(0,{claimed:1040}),state:'submitted'}]).settlements[0];
eq(pending.state,'pending');
eq(pending.settlement.claimState,'matched');

// Portfolio totals reconcile across contracts and skip unapproved ones.
const second={...contract(),id:'lease-2',code:'LEASE-2',data:{...leaseData(),reference:'LEASE-SYN-3'}};
const portfolio=leasePortfolio([contract(),second],c,now,[record(0,{claimed:1240,credited:500}),{...record(1,{claimed:0}),state:'draft'}]);
eq(portfolio.settlement.periods,18);
eq(portfolio.settlement.recorded,1);
eq(portfolio.settlement.pending,1);
eq(portfolio.settlement.overdue,16);
eq(portfolio.settlement.claimed,1240);
eq(portfolio.settlement.credited,500);
eq(portfolio.settlement.outstanding,740);
eq(portfolio.settlement.variance,200);
eq(portfolio.settlement.disputed,1);
eq(portfolio.settlement.nextDue,{contractId:'lease-2',aircraft:'SYN-A',label:'2026-01-01 → 2026-01-31',dueDate:'2026-03-02',state:'overdue',days:-268});
const onlyDraft=leasePortfolio([contract({...leaseData()}),{...contract(),id:'lease-2',state:'draft'}],c,now,[{...record(0,{claimed:1040}),state:'draft'}]);
eq(onlyDraft.settlement.recorded,0);
eq(onlyDraft.settlement.claimed,0);

// Return-notice window uses the stored notice lead time and never reports "open"
// after redelivery.
eq(accrual.notice,{days:90,opensOn:'2026-07-02',state:'passed',daysToOpen:0});
eq(leaseAccrual(contract(),c,Date.parse('2026-08-01T00:00:00.000Z')).notice.state,'open');
eq(leaseAccrual(contract(),c,Date.parse('2026-05-01T00:00:00.000Z')).notice,{days:90,opensOn:'2026-07-02',state:'upcoming',daysToOpen:62});
eq(leaseAccrual(contract({...leaseData(),returnNoticeDays:30}),c,now).notice.opensOn,'2026-08-31');

// Statement validation: structure, window, future statements, credit over claim.
const raw=(extra={})=>({contractId:'lease-1',periodIndex:0,statementReference:'MR-1',statementDate:'2026-02-15',claimed:1000,credited:0,note:'',...extra});
eq(validateLeaseSettlementData(raw({claimed:'1000',credited:'250'})),{contractId:'lease-1',periodIndex:0,statementReference:'MR-1',statementDate:'2026-02-15',claimed:1000,credited:250,note:''});
reject(()=>validateLeaseSettlementData(raw({periodIndex:240})),'period above the structural bound');
reject(()=>validateLeaseSettlementData(raw({periodIndex:'1.5'})),'fractional period');
reject(()=>validateLeaseSettlementData(raw({claimed:''})),'missing claim');
reject(()=>validateLeaseSettlementData(raw({credited:1200})),'credit above claim');
reject(()=>validateLeaseSettlementData(raw({statementDate:'15-02-2026'})),'bad statement date');

const withContract={...c,items:[contract()]};
const normalized=normalizeLeaseSettlement(raw(),null,withContract,now);
eq(normalized.data.periodFrom,'2026-01-01');
eq(normalized.data.periodTo,'2026-01-31');
eq(normalized.data.periodDue,'2026-03-02');
eq(normalized.data.aircraftId,'p1');
reject(()=>normalizeLeaseSettlement(raw({periodIndex:8}),null,withContract,now),'settlement before the period ended');
reject(()=>normalizeLeaseSettlement(raw({periodIndex:9}),null,withContract,now),'period outside the contract window');
reject(()=>normalizeLeaseSettlement(raw({statementDate:'2025-12-20'}),null,withContract,now),'statement before the period');
reject(()=>normalizeLeaseSettlement(raw({statementDate:'2026-12-01'}),null,withContract,now),'statement in the future');
reject(()=>normalizeLeaseSettlement(raw(),null,{...c,items:[contract({...leaseData()})].map(r=>({...r,state:'reviewed'}))},now),'settlement on an unapproved contract');
reject(()=>normalizeLeaseSettlement(raw(),null,{...c,items:[contract(),{...record(0),data:{...record(0).data,periodIndex:0}}]},now),'duplicate settlement for the period');
reject(()=>normalizeLeaseSettlement(raw({contractId:'lease-9'}),null,withContract,now),'unknown contract');
const edited=normalizeLeaseSettlement(raw({claimed:900}),{id:'set-0',data:record(0,{}).data},withContract,now);
eq(edited.data.claimed,900);
reject(()=>normalizeLeaseSettlement(raw({contractId:'lease-2'}),{id:'set-0',data:record(0,{}).data},withContract,now),'contract and period are immutable');

eq(leaseSettlementDefaults('lease-1',0),{contractId:'lease-1',periodIndex:0,statementReference:'',statementDate:'',claimed:'',credited:'',evidenceVersionIds:[],note:''});

console.log(`${checks} lease settlement checks passed: period cadence, journal-derived period accrual, due/overdue states, claim matching tolerance, credit settlement, notice window, statement validation and duplicate guard.`);

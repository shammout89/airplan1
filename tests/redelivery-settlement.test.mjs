import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/redelivery-settlement.ts'],outfile:'.sites-runtime/redelivery-settlement-test.mjs',bundle:true,platform:'node',format:'esm'});
const {validateRedeliverySettlementData,normalizeRedeliverySettlement,redeliverySettlementPortfolio}=await import('../.sites-runtime/redelivery-settlement-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const reject=(fn,label)=>{assert.throws(fn,undefined,label);checks++};

const plane={id:'p1',kind:'aircraft',data:{name:'SYN-A',profileStatus:'verified'}};
const contract={id:'lc1',kind:'lease_contract',code:'LC-1',state:'approved',data:{aircraftId:'p1',lessor:'L',reference:'R',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',reserves:[]}};
const c={records:[plane],items:[contract],planning:[]};

const valid=validateRedeliverySettlementData({aircraftId:'p1',contractId:'lc1',redeliveryDate:'2026-12-15',compensation:5000,deductions:[{code:'damage',description:'d',amount:200}],credits:[{code:'overpaid_reserve',description:'c',amount:100}],notes:'n'});
eq(valid.compensation,5000);eq(valid.deductions.length,1);eq(valid.credits.length,1);
reject(()=>validateRedeliverySettlementData({aircraftId:'p1',contractId:'lc1',redeliveryDate:'2026-12-15',compensation:0,deductions:[{code:'bad',description:'',amount:0}],credits:[]}),'bad deduction code');
reject(()=>validateRedeliverySettlementData({aircraftId:'p1',contractId:'lc1',redeliveryDate:'2026-12-15',compensation:0,deductions:[],credits:[{code:'nope',description:'',amount:0}]}),'bad credit code');
reject(()=>normalizeRedeliverySettlement({aircraftId:'p1',contractId:'lc1',redeliveryDate:'2025-12-01',compensation:0,deductions:[],credits:[]},null,c),'redelivery before accrual');

const n=normalizeRedeliverySettlement({aircraftId:'p1',contractId:'lc1',redeliveryDate:'2026-12-15',compensation:5000,deductions:[{code:'damage',description:'d',amount:200}],credits:[{code:'overpaid_reserve',description:'c',amount:100}]},null,c);
eq(n.data.compensation,0);eq(n.data.net,100);eq(n.data.deductionsTotal,200);eq(n.data.creditsTotal,100);eq(n.data.aircraftId,'p1');
reject(()=>normalizeRedeliverySettlement({aircraftId:'p1',contractId:'lc1',redeliveryDate:'2026-12-15',compensation:0,deductions:[],credits:[]},null,{...c,items:[{...contract,state:'reviewed'}]}),'unapproved contract');
reject(()=>normalizeRedeliverySettlement({aircraftId:'p1',contractId:'lc1',redeliveryDate:'2026-12-15',compensation:0,deductions:[],credits:[]},null,{...c,records:[{...plane,data:{...plane.data,profileStatus:'draft'}}]}),'unverified aircraft');

const row={id:'r1',code:'RD-1',kind:'redelivery_settlement',state:'approved',data:n.data};
const port=redeliverySettlementPortfolio([row],c);
eq(port.totals.records,1);eq(port.totals.net,100);
eq([port.items.length,port.items[0].etag], [1,undefined]);
const draftRow={...row,id:'r2',code:'RD-2',state:'draft',etag:'draft-etag',data:{...n.data,net:50,deductionsTotal:0}};
const mixed=redeliverySettlementPortfolio([draftRow,row],c);
eq([mixed.items.length,mixed.totals.records,mixed.items.find((x)=>x.id==='r2').etag,mixed.items.find((x)=>x.id==='r2').state],[2,1,'draft-etag','draft']);

// Derived compensation from a contract with flights/reserves.
const plane2={id:'p2',kind:'aircraft',data:{name:'SYN-B',profileStatus:'verified',hours:10,cycles:5}};
const contract2={id:'lc2',kind:'lease_contract',code:'LC-2',state:'approved',data:{aircraftId:'p2',lessor:'L',reference:'R2',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',plannedUtilization:{hoursPerDay:4,cyclesPerDay:2},reserves:[{code:'AF',basis:'flight_hour',rate:10,cap:0,openingBalance:0}]}};
const c2={records:[plane2],items:[contract2],planning:[],flights:[{aircraft_id:'p2',departure:'2026-06-01T10:00:00.000Z',data:{departure:'2026-06-01T10:00:00.000Z',durationMinutes:600,cycles:2}}]};
const n2=normalizeRedeliverySettlement({aircraftId:'p2',contractId:'lc2',redeliveryDate:'2026-12-15',deductions:[],credits:[]},null,c2);
assert.ok(n2.data.compensation>0,'compensation should be derived from contract');

console.log(`${checks} redelivery settlement checks passed`);

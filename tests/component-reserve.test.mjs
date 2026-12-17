import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/component-reserve.ts'],outfile:'.sites-runtime/component-reserve-test.mjs',bundle:true,platform:'node',format:'esm'});
const {validateComponentReserveData,normalizeComponentReserve,componentReserveAccrual,componentReservePortfolio,componentReserveTypes}=await import('../.sites-runtime/component-reserve-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const reject=(fn,label)=>{assert.throws(fn,undefined,label);checks++};

const plane={id:'p1',kind:'aircraft',data:{name:'SYN-A',hours:1000,cycles:500,profileStatus:'verified'}};
const draft={id:'p2',kind:'aircraft',data:{name:'SYN-B',profileStatus:'draft'}};
const comp={id:'c1',kind:'component',code:'ENG-1',state:'approved',data:{name:'Engine 1',category:'ROTABLE',condition:'serviceable',totalHours:200,totalCycles:100,counterMode:'aircraft',installation:{aircraftId:'p1',aircraftHours:0,aircraftCycles:0,at:'2025-01-01T00:00:00.000Z'}}};
const c={records:[plane,draft],items:[],planning:[comp]};

// Validation
const valid=validateComponentReserveData({aircraftId:'p1',componentType:'engine',name:'Engine MR',accrualStart:'2026-01-01',limits:{hours:5000,cycles:2000,expiryDate:''},consumedHours:10,consumedCycles:5,reserves:[{code:'eng',basis:'flight_hour',rate:10,cap:1000,openingBalance:0}]});
eq(valid.componentType,'engine');eq(valid.reserves[0].code,'ENG');eq(valid.consumedHours,10);
reject(()=>validateComponentReserveData({aircraftId:'p1',componentType:'foo',name:'x',accrualStart:'2026-01-01',reserves:[{code:'A',basis:'flight_hour',rate:1}]}),'bad type');
reject(()=>validateComponentReserveData({aircraftId:'p1',componentType:'engine',name:'x',accrualStart:'2026-01-01',reserves:[]}),'no reserves');
reject(()=>validateComponentReserveData({aircraftId:'p1',componentType:'engine',name:'x',accrualStart:'2026-01-01',reserves:[{code:'A',basis:'flight_hour',rate:1},{code:'A',basis:'flight_cycle',rate:1}]}),'duplicate code');
reject(()=>validateComponentReserveData({aircraftId:'p1',componentType:'engine',name:'x',accrualStart:'2026-01-01',reserves:[{code:'A',basis:'flight_hour',rate:0}]}),'zero rate');

// Normalization
const n=normalizeComponentReserve({aircraftId:'p1',componentId:'c1',componentType:'engine',name:'Engine MR',accrualStart:'2026-01-01',limits:{hours:'',cycles:'',expiryDate:''},consumedHours:0,consumedCycles:0,reserves:[{code:'ENG',basis:'flight_hour',rate:10}]},null,c);
eq(n.data.aircraftId,'p1');eq(n.data.componentId,'c1');
reject(()=>normalizeComponentReserve({aircraftId:'p2',componentType:'engine',name:'x',accrualStart:'2026-01-01',limits:{hours:'',cycles:'',expiryDate:''},consumedHours:0,consumedCycles:0,reserves:[{code:'A',basis:'flight_hour',rate:1}]},null,c),'unverified aircraft');
reject(()=>normalizeComponentReserve({aircraftId:'p1',componentId:'c1',componentType:'engine',name:'x',accrualStart:'2026-01-01',limits:{hours:'',cycles:'',expiryDate:''},consumedHours:0,consumedCycles:0,reserves:[{code:'A',basis:'flight_hour',rate:1}]},null,{...c,planning:[]}),'missing component');

// Accrual from component counters
const row={id:'r1',code:'CR-1',kind:'component_reserve',state:'approved',data:n.data};
const status=componentReserveAccrual(row,c,Date.parse('2026-02-01T00:00:00.000Z'));
eq(status.consumed.hours,1200);
eq(status.componentType,'engine');
const port=componentReservePortfolio([row],c,Date.parse('2026-02-01T00:00:00.000Z'));
eq(port.totals.records,1);

// Manual consumed hours path
const manual=validateComponentReserveData({aircraftId:'p1',componentType:'apu',name:'APU MR',accrualStart:'2026-01-01',limits:{hours:'',cycles:'',expiryDate:''},consumedHours:50,consumedCycles:10,reserves:[{code:'APU',basis:'flight_hour',rate:5}]});
eq(manual.consumedHours,50);
const mrow={id:'r2',code:'CR-2',kind:'component_reserve',state:'approved',data:{...manual,aircraftId:'p1'}};
const mstatus=componentReserveAccrual(mrow,{records:[plane],items:[],planning:[]},Date.parse('2026-02-01T00:00:00.000Z'));
eq(mstatus.consumed.hours,50);

console.log(`${checks} component reserve checks passed`);

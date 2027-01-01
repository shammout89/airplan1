import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/lease-payment.ts'],outfile:'.sites-runtime/lease-payment-test.mjs',bundle:true,platform:'node',format:'esm'});
const {normalizeLessorPayment,lessorPaymentCategories,lessorPaymentMethods}=await import('../.sites-runtime/lease-payment-test.mjs');
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};const reject=(fn,m)=>{assert.throws(fn,undefined,m);checks++};
const now=Date.parse('2026-11-25T00:00:00.000Z');
const c={items:[
 {id:'lease-1',kind:'lease_contract',state:'approved',data:{aircraftId:'p1',lessor:'LESSOR',reference:'REF-1'}},
 {id:'lease-2',kind:'lease_contract',state:'draft',data:{aircraftId:'p2',lessor:'LESSOR',reference:'REF-2'}},
 {id:'st-1',kind:'lease_settlement',state:'approved',data:{contractId:'lease-1',aircraftId:'p1',periodIndex:2,claimed:1000,credited:200}},
 {id:'st-2',kind:'lease_settlement',state:'draft',data:{contractId:'lease-1',aircraftId:'p1',periodIndex:3,claimed:500,credited:0}},
 {id:'st-3',kind:'lease_settlement',state:'approved',data:{contractId:'lease-2',aircraftId:'p2',periodIndex:0,claimed:500,credited:0}},
 {id:'pay-1',kind:'lease_lessor_payment',state:'approved',data:{contractId:'lease-1',settlementId:'st-1',amount:300}},
]};
const base={contractId:'lease-1',settlementId:'st-1',category:'mr_credit',amount:'500',currency:'usd',paidDate:'2026-11-20',method:'bank_transfer',reference:'TR-1',notes:'ok'};
const v=normalizeLessorPayment(base,null,c,now);
eq(v.data.amount,500);eq(v.data.currency,'USD');eq(v.data.periodIndex,2);eq(v.data.aircraftId,'p1');eq(v.data.category,'mr_credit');
reject(()=>normalizeLessorPayment({...base,amount:'500.01'},null,c,now),'exceeds remaining settlement balance');
eq(normalizeLessorPayment({...base,amount:500},c.items.find(x=>x.id==='pay-1'),c,now).data.amount,500);
reject(()=>normalizeLessorPayment({...base,amount:800.01},c.items.find(x=>x.id==='pay-1'),c,now),'exceeds remaining on edit');
reject(()=>normalizeLessorPayment({...base,contractId:'lease-2'},c.items.find(x=>x.id==='pay-1'),c,now),'contract stable on edit');
reject(()=>normalizeLessorPayment({...base,contractId:'lease-2'},null,c,now),'contract must be approved');
reject(()=>normalizeLessorPayment({...base,settlementId:''},null,c,now),'mr_credit needs settlement');
reject(()=>normalizeLessorPayment({...base,settlementId:'st-2'},null,c,now),'settlement must be approved');
reject(()=>normalizeLessorPayment({...base,settlementId:'st-3'},null,c,now),'settlement must belong to contract');
reject(()=>normalizeLessorPayment({...base,category:'bonus'},null,c,now),'bad category');
reject(()=>normalizeLessorPayment({...base,method:'cash'},null,c,now),'bad method');
reject(()=>normalizeLessorPayment({...base,currency:'US'},null,c,now),'bad currency');
reject(()=>normalizeLessorPayment({...base,amount:0},null,c,now),'zero amount');
reject(()=>normalizeLessorPayment({...base,amount:-5},null,c,now),'negative amount');
reject(()=>normalizeLessorPayment({...base,paidDate:'2026-11-26'},null,c,now),'future date');
reject(()=>normalizeLessorPayment({...base,paidDate:'2026-13-01'},null,c,now),'invalid date');
reject(()=>normalizeLessorPayment({...base,reference:'x'},null,c,now),'short reference');
const refund=normalizeLessorPayment({...base,category:'deposit_refund',settlementId:'',amount:'1200'},null,c,now);
eq(refund.data.amount,1200);eq(refund.data.settlementId,'');eq(refund.data.periodIndex,null);
eq(Object.keys(lessorPaymentCategories).length,4);eq(Object.keys(lessorPaymentMethods).length,4);
console.log(`${checks} lessor payment checks passed`);

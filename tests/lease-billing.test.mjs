import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/lease-billing.ts'],outfile:'.sites-runtime/lease-billing-test.mjs',bundle:true,platform:'node',format:'esm'});
const {validateLeaseBilling,leaseBillingPeriods,completeYears,calculateLeaseInvoice,normalizeLeaseInvoice,leaseInvoiceView,leaseBillingSummary,validateLeaseInvoicePayment,validateLeaseInvoiceData}=await import('../.sites-runtime/lease-billing-test.mjs');
let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};const reject=(fn,label)=>{assert.throws(fn,undefined,label);checks++};

const billing=(extra={})=>({currency:'usd',method:'fixed',monthlyRent:1000,hourlyRate:0,cycleRate:0,overrunHours:0,overrunCycles:0,escalationPct:0,paymentTermsDays:30,graceDays:0,lateFeePct:0,fxRate:1,...extra});
const contract=(billingOverride={},dataExtra={})=>({id:'lc1',kind:'lease_contract',code:'LC-1',state:'approved',data:{aircraftId:'p1',lessor:'L',reference:'R',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',plannedUtilization:{hoursPerDay:0,cyclesPerDay:0},returnLimits:{hours:'',cycles:''},reserves:[{code:'AF',basis:'flight_hour',rate:1,cap:0,openingBalance:0}],billing:validateLeaseBilling(billing(billingOverride)),...dataExtra}});
const flight=(departure,durationMinutes,cycles)=>({aircraft_id:'p1',departure,data:{departure,durationMinutes,cycles}});

// Contract billing validation and defaults.
eq(validateLeaseBilling(undefined),{currency:'USD',method:'fixed',monthlyRent:0,hourlyRate:0,cycleRate:0,overrunHours:0,overrunCycles:0,escalationPct:0,paymentTermsDays:30,graceDays:0,lateFeePct:0,fxRate:1});
eq(validateLeaseBilling(billing({currency:'eur',escalationPct:'2.5',paymentTermsDays:'45',fxRate:'3.75'})),{currency:'EUR',method:'fixed',monthlyRent:1000,hourlyRate:0,cycleRate:0,overrunHours:0,overrunCycles:0,escalationPct:2.5,paymentTermsDays:45,graceDays:0,lateFeePct:0,fxRate:3.75});
reject(()=>validateLeaseBilling(billing({currency:'US'})),'bad currency');
reject(()=>validateLeaseBilling(billing({method:'unknown'})),'bad method');
reject(()=>validateLeaseBilling(billing({escalationPct:150})),'escalation too high');
reject(()=>validateLeaseBilling(billing({paymentTermsDays:400})),'terms too high');

// Monthly billing periods, proration and complete years.
const year=leaseBillingPeriods({accrualStart:'2026-01-01',redeliveryDate:'2026-12-31'});
eq(year.length,12);eq(year[0],{index:0,from:'2026-01-01',to:'2026-01-31'});eq(year[11].to,'2026-12-31');
const partial=leaseBillingPeriods({accrualStart:'2026-01-15',redeliveryDate:'2026-03-15'});
eq(partial.length,3);eq(partial[0],{index:0,from:'2026-01-15',to:'2026-02-14'});eq(partial[2],{index:2,from:'2026-03-15',to:'2026-03-15'});
eq(completeYears('2026-01-01','2026-12-31'),0);eq(completeYears('2026-01-01','2027-01-01'),1);

// Calculation methods: fixed, PBH and fixed+overrun.
const baseCtx={items:[contract()],records:[],flights:[]};
const fixed=calculateLeaseInvoice(contract(),baseCtx,0,0,'2026-01-01');
eq([fixed.baseRent,fixed.usageCharge,fixed.overrunCharge,fixed.total,fixed.dueDate],[1000,0,0,1000,'2026-01-31']);
eq(fixed.periodFrom,'2026-01-01');eq(fixed.periodTo,'2026-01-31');
const lastPartial=calculateLeaseInvoice(contract({}, {redeliveryDate:'2026-03-15'}),baseCtx,2,0,'2026-03-01');
eq([lastPartial.baseRent,lastPartial.periodFrom,lastPartial.periodTo],[483.87,'2026-03-01','2026-03-15']);
// Annual escalation compounds from the second lease year.
const escalated=calculateLeaseInvoice(contract({escalationPct:10},{redeliveryDate:'2027-12-31'}),baseCtx,12,0,'2027-01-01');
eq([escalated.baseRent,escalated.escalationPct],[1100,10]);
// PBH uses actual flight hours and cycles in the period.
const pbhContract=contract({method:'pbh',monthlyRent:0,hourlyRate:500,cycleRate:100});
const pbhCtx={...baseCtx,items:[pbhContract],flights:[flight('2026-01-10T10:00:00.000Z',120,3),flight('2026-02-02T10:00:00.000Z',60,1)]};
const pbh=calculateLeaseInvoice(pbhContract,pbhCtx,0,0,'2026-01-31');
eq([pbh.baseRent,pbh.hours,pbh.cycles,pbh.usageCharge,pbh.total],[0,2,3,1300,1300]);
// Fixed+overrun charges only hours/cycles above the included limits.
const overContract=contract({method:'fixed_overrun',monthlyRent:1000,hourlyRate:100,cycleRate:50,overrunHours:10,overrunCycles:1});
const overCtx={...baseCtx,items:[overContract],flights:[flight('2026-01-10T10:00:00.000Z',720,3)]};
const over=calculateLeaseInvoice(overContract,overCtx,0,0,'2026-01-31');
eq([over.hours,over.cycles,over.overrunCharge,over.total],[12,3,300,1300]);
// Adjustment changes subtotal and rejects a non-positive total.
const adjusted=calculateLeaseInvoice(contract(),baseCtx,0,-100,'2026-01-01');
eq([adjusted.adjustment,adjusted.total],[ -100,900 ]);
reject(()=>calculateLeaseInvoice(contract(),baseCtx,0,-2000,'2026-01-01'),'negative total');
reject(()=>calculateLeaseInvoice(contract(),baseCtx,99,0,'2026-01-01'),'period out of contract');
eq(calculateLeaseInvoice(contract(),baseCtx,0,0,'2026-02-05').dueDate,'2026-03-07');

// Invoice normalization: approved contract, duplicate guard, future date guard, strict period start.
const ctx={items:[contract()],records:[],flights:[]};
const draft=normalizeLeaseInvoice({contractId:'lc1',periodIndex:0,invoiceDate:'2026-01-05',adjustment:'',note:'n'},null,ctx,false,Date.parse('2026-01-10T00:00:00.000Z'));
eq([draft.data.total,draft.data.dueDate,draft.data.periodFrom,draft.data.periodTo,draft.data.payments.length,draft.data.currency],[1000,'2026-02-04','2026-01-01','2026-01-31',0,'USD']);
const oldInvoice={id:'inv1',kind:'lease_invoice',code:'LC-INV-1',state:'draft',data:draft.data};
reject(()=>normalizeLeaseInvoice({contractId:'lc1',periodIndex:0},null,{...ctx,items:[contract(),oldInvoice]}),'duplicate period');
reject(()=>normalizeLeaseInvoice({contractId:'lc1',periodIndex:0,invoiceDate:'2026-02-01'},null,ctx,false,Date.parse('2026-01-10T00:00:00.000Z')),'future invoice date');
reject(()=>normalizeLeaseInvoice({contractId:'lc1',periodIndex:0,invoiceDate:'2026-01-05'},null,ctx,true,Date.parse('2025-12-31T00:00:00.000Z')),'strict before period start');
reject(()=>normalizeLeaseInvoice({contractId:'lc1',periodIndex:0},null,{...ctx,items:[{...contract(),state:'reviewed'}]}),'unapproved contract');
reject(()=>normalizeLeaseInvoice({contractId:'missing',periodIndex:0},null,ctx),'missing contract');
reject(()=>normalizeLeaseInvoice({contractId:'lc1',periodIndex:0,adjustment:-5000},null,ctx),'zero total invoice');

// Payment validation: approved invoice, partial, overpayment, future date, duplicate reference.
const approved={id:'inv1',kind:'lease_invoice',code:'LC-INV-1',state:'approved',etag:'e1',data:draft.data};
const paidRaw=validateLeaseInvoicePayment({amount:400,date:'2026-01-10',method:'bank_transfer',reference:'PAY-1',note:'partial'},approved,Date.parse('2026-01-20T00:00:00.000Z'));
const paidData=normalizeLeaseInvoice(paidRaw,approved,ctx,false,Date.parse('2026-01-20T00:00:00.000Z')).data;
eq([paidData.paid,paidData.balance,paidData.payments.length],[400,600,1]);
const paidRow={...approved,data:paidData};
const view=leaseInvoiceView(paidRow,Date.parse('2026-01-20T00:00:00.000Z'));
eq([view.status,view.paid,view.balance,view.overdue,view.lateFee],['partial',400,600,false,0]);
eq([leaseInvoiceView(paidRow,Date.parse('2026-02-10T00:00:00.000Z')).status,leaseInvoiceView(paidRow,Date.parse('2026-02-10T00:00:00.000Z')).overdue],['overdue',true]);
const lateInvoice={...approved,data:{...draft.data,graceDays:5,lateFeePct:10}};
eq([leaseInvoiceView(lateInvoice,Date.parse('2026-02-05T00:00:00.000Z')).status,leaseInvoiceView(lateInvoice,Date.parse('2026-02-04T00:00:00.000Z')).overdue],['issued',false]);
eq(leaseInvoiceView({...lateInvoice,data:{...lateInvoice.data,dueDate:'2026-01-31',graceDays:0}},Date.parse('2026-02-04T00:00:00.000Z')).lateFee,100);
reject(()=>validateLeaseInvoicePayment({amount:700,reference:'PAY-2'},paidRow,Date.parse('2026-01-20T00:00:00.000Z')),'overpayment');
reject(()=>validateLeaseInvoicePayment({amount:100,date:'2026-02-01',reference:'PAY-X'},approved,Date.parse('2026-01-20T00:00:00.000Z')),'future payment');
reject(()=>validateLeaseInvoicePayment({amount:100,reference:''},approved,Date.parse('2026-01-20T00:00:00.000Z')),'missing reference');
reject(()=>validateLeaseInvoicePayment({amount:100,reference:'PAY-1'},paidRow,Date.parse('2026-01-20T00:00:00.000Z')),'duplicate payment reference');
reject(()=>validateLeaseInvoicePayment({amount:100,reference:'PAY-X'},{...approved,state:'draft'},Date.parse('2026-01-20T00:00:00.000Z')),'payment on draft');
const fullRaw=validateLeaseInvoicePayment({amount:600,date:'2026-01-15',method:'cash',reference:'PAY-2'},paidRow,Date.parse('2026-01-20T00:00:00.000Z'));
const fullData=normalizeLeaseInvoice(fullRaw,paidRow,ctx,false,Date.parse('2026-01-20T00:00:00.000Z')).data;
eq([fullData.paid,fullData.balance,leaseInvoiceView({...approved,data:fullData},Date.parse('2026-01-20T00:00:00.000Z')).status],[1000,0,'paid']);
eq(validateLeaseInvoiceData(fullData).total,1000);

// Statement summary uses approved invoices only and preserves currency totals.
const summary=leaseBillingSummary([
  {...approved,data:paidData},
  {...approved,id:'inv2',code:'LC-INV-2',state:'draft',data:{...draft.data,periodIndex:1,periodFrom:'2026-02-01',periodTo:'2026-02-28',invoiceDate:'2026-02-01',dueDate:'2026-03-03'}},
  {...approved,id:'inv3',code:'LC-INV-3',state:'rejected',data:{...draft.data,periodIndex:2}},
],Date.parse('2026-02-10T00:00:00.000Z'));
eq([summary.invoices.length,summary.totals.invoiced,summary.totals.paid,summary.totals.outstanding,summary.totals.draft,summary.totals.overdue],[3,1000,400,600,1,1]);
console.log(`${checks} lease billing checks passed: validation, periods, proration, escalation, fixed/PBH/overrun calculation, invoices, payments, statuses and statement summary.`);

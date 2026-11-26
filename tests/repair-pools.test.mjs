import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {build} from 'esbuild';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/repair-pools-view.ts'],outfile:'.sites-runtime/repair-pools-test.mjs',bundle:true,platform:'node',format:'esm'});
const {validateRepairOrderData,normalizeRepairOrder,validateRepairReceiptData,normalizeRepairReceipt,repairOrderStatus,validatePoolData,normalizePool,validateLoanData,normalizeLoan,loanStatus,repairPoolsReport}=await import('../.sites-runtime/repair-pools-test.mjs');

let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const ok=value=>{assert(value);checks++};
const reject=(fn,label)=>{assert.throws(fn,undefined,label);checks++};

const now=Date.parse('2026-11-26T09:00:00.000Z');
const plane={id:'p1',kind:'aircraft',state:'approved',data:{name:'SYN-A',model:'SYN',hours:1000,cycles:500,profileStatus:'verified'}};
const other={id:'p2',kind:'aircraft',data:{name:'SYN-B',profileStatus:'verified'}};
const component={id:'c1',kind:'component',state:'approved',data:{name:'HYD PUMP',partNumber:'SYN-PN-1',installation:{aircraftId:'p1'}}};
const loose={id:'c2',kind:'component',state:'draft',data:{name:'DRAFT UNIT',partNumber:'SYN-PN-2',installation:{aircraftId:'p1'}}};
const bag=()=>({records:[plane,other],planning:[component,loose],items:[]});

const orderForm=(extra={})=>({aircraftId:'p1',componentId:'',vendor:'SYN MRO',orderNumber:'SYN-RO-1',reason:'scheduled',sentDate:'2026-11-01',expectedReturnDate:'2026-12-01',scope:'IRC inspection and repair of the hydraulic pump',costEstimate:{amount:'1200',currency:'USD'},warrantyMonths:'6',shippingReference:'AWB-1',notes:'',...extra});

// ---- repair order contract ----
const order=validateRepairOrderData(orderForm());
eq(order.vendor,'SYN MRO');eq(order.reason,'scheduled');eq(order.costEstimate,{amount:1200,currency:'USD'});
eq(order.warrantyMonths,6);eq(order.componentId,'');
eq(validateRepairOrderData(orderForm({expectedReturnDate:''})).expectedReturnDate,'');
eq(validateRepairOrderData(orderForm({costEstimate:{amount:'',currency:'EUR'}})).costEstimate,{amount:null,currency:'EUR'});
reject(()=>validateRepairOrderData(orderForm({aircraftId:'p1',componentId:'c1'})),'two targets');
reject(()=>validateRepairOrderData(orderForm({aircraftId:'',componentId:''})),'no target');
reject(()=>validateRepairOrderData(orderForm({reason:'unknown'})),'unknown reason');
reject(()=>validateRepairOrderData(orderForm({sentDate:'2026-13-01'})),'invalid sent date');
reject(()=>validateRepairOrderData(orderForm({expectedReturnDate:'2026-10-01'})),'return before send');
reject(()=>validateRepairOrderData(orderForm({warrantyMonths:130})),'warranty over 120');
reject(()=>validateRepairOrderData(orderForm({costEstimate:{amount:-1,currency:'USD'}})),'negative cost');
reject(()=>validateRepairOrderData(orderForm({costEstimate:{amount:1,currency:'XYZ'}})),'unsupported currency');
reject(()=>validateRepairOrderData(orderForm({scope:''})),'empty scope');
reject(()=>validateRepairOrderData(null),'missing payload');

// A component order derives its aircraft and records the component dependency.
const componentOrder=normalizeRepairOrder(orderForm({aircraftId:'',componentId:'c1'}),null,bag());
eq(componentOrder.data.aircraftId,'p1');
eq(componentOrder.data.componentId,'c1');
eq(componentOrder.checks.length,2);
reject(()=>normalizeRepairOrder(orderForm({aircraftId:'',componentId:'c2'}),null,bag()),'draft component');
reject(()=>normalizeRepairOrder(orderForm({aircraftId:'p9'}),null,bag()),'unknown aircraft');
reject(()=>normalizeRepairOrder(orderForm(),null,{...bag(),items:[{id:'x',kind:'repair_order',code:'RO-X',state:'submitted',data:orderForm()}]}),'duplicate order number at the same vendor');
eq(normalizeRepairOrder(orderForm(),null,{...bag(),items:[{id:'x',kind:'repair_order',code:'RO-X',state:'submitted',data:orderForm({vendor:'OTHER MRO'})}]}).data.orderNumber,'SYN-RO-1');
reject(()=>normalizeRepairOrder(orderForm({orderNumber:'SYN-RO-2'}),{id:'o1',data:orderForm()},bag()),'order number is stable');
eq(normalizeRepairOrder(orderForm({vendor:'OTHER MRO'}),{id:'o1',data:{...orderForm()}},bag()).data.vendor,'OTHER MRO');

// ---- receipt contract ----
const receiptForm=(extra={})=>({orderId:'o1',receivedDate:'2026-11-20',outcome:'serviceable',certificateRef:'F1-2026-77',workPerformed:'Replaced seals',hours:'1010',cycles:'505',costActual:{amount:'1180',currency:'USD'},newSerialNumber:'',notes:'',...extra});
const receipt=validateRepairReceiptData(receiptForm());
eq(receipt.hours,1010);eq(receipt.cycles,505);eq(receipt.costActual,{amount:1180,currency:'USD'});
eq(validateRepairReceiptData(receiptForm({hours:'',cycles:''})).hours,null);
reject(()=>validateRepairReceiptData(receiptForm({outcome:'lost'})),'unknown outcome');
reject(()=>validateRepairReceiptData(receiptForm({certificateRef:''})),'missing certificate');
reject(()=>validateRepairReceiptData(receiptForm({hours:-1})),'negative hours');
const approvedOrder={id:'o1',kind:'repair_order',code:'RO-1',state:'approved',data:{...orderForm(),evidenceVersionIds:[]}};
const draftOrder={id:'o2',kind:'repair_order',code:'RO-2',state:'draft',data:{...orderForm(),orderNumber:'SYN-RO-2',evidenceVersionIds:[]}};
eq(normalizeRepairReceipt(receiptForm(),null,{...bag(),items:[approvedOrder]}).data.aircraftId,'p1');
reject(()=>normalizeRepairReceipt(receiptForm({orderId:'o2'}),null,{...bag(),items:[draftOrder]}),'receipt before order approval');
reject(()=>normalizeRepairReceipt(receiptForm({receivedDate:'2026-10-01'}),null,{...bag(),items:[approvedOrder]}),'receipt before send');
reject(()=>normalizeRepairReceipt(receiptForm(),null,{...bag(),items:[approvedOrder,{id:'r1',kind:'repair_receipt',code:'RC-1',state:'approved',data:receiptForm()}]}),'duplicate receipt');

// ---- derived order status ----
const status=(data,items=[])=>repairOrderStatus({id:'o1',code:'RO-1',state:'approved',updated:'2026-11-01T00:00:00.000Z',data:{...orderForm(),...data}},items,now);
eq(status({expectedReturnDate:'2026-12-20'}).state,'at_vendor');
eq(status({}).state,'due_soon');
eq(status({}).daysOpen,25);
eq(status({expectedReturnDate:'2026-11-29'}).state,'due_soon');
const late=status({expectedReturnDate:'2026-11-10'});
eq(late.state,'overdue');eq(late.daysLate,16);
eq(status({expectedReturnDate:''}).state,'unknown');
const received=status({expectedReturnDate:'2026-11-10'},[{id:'r1',kind:'repair_receipt',state:'approved',updated:'2026-11-20T00:00:00.000Z',data:receiptForm()}]);
eq(received.state,'received');
eq(received.receipt.outcome,'serviceable');
eq(received.daysLate,0);
eq(received.daysOpen,19);
const draftReceipt=status({expectedReturnDate:'2026-11-10'},[{id:'r1',kind:'repair_receipt',state:'draft',data:receiptForm()}]);
eq(draftReceipt.state,'overdue');

// ---- pools ----
const poolForm=(extra={})=>({poolType:'rotable',name:'SYN ROTABLE POOL',provider:'SYN POOL PROVIDER',agreementRef:'AGR-1',model:'SYN',feePerDay:'25',currency:'USD',maxLoanDays:'30',returnCondition:'Serviceable with 8130-3',contactEmail:'pool@example.test',notes:'',...extra});
const pool=validatePoolData(poolForm());
eq(pool.feePerDay,25);eq(pool.maxLoanDays,30);eq(pool.currency,'USD');
reject(()=>validatePoolData(poolForm({poolType:'unknown'})),'unknown pool type');
reject(()=>validatePoolData(poolForm({currency:'XYZ'})),'pool currency');
reject(()=>validatePoolData(poolForm({feePerDay:-5})),'negative fee');
reject(()=>validatePoolData(poolForm({maxLoanDays:0})),'zero loan term');
reject(()=>validatePoolData(poolForm({contactEmail:'not-an-email'})),'pool contact email');
const approvedPool={id:'pool1',kind:'component_pool',code:'POOL-1',state:'approved',data:{...poolForm(),evidenceVersionIds:[]}};
eq(normalizePool(poolForm(),null,{...bag(),items:[]}).data.name,'SYN ROTABLE POOL');
reject(()=>normalizePool(poolForm(),null,{...bag(),items:[approvedPool]}),'duplicate agreement');
reject(()=>normalizePool(poolForm({provider:'OTHER'}),approvedPool,{...bag(),items:[approvedPool]}),'provider is stable');

// ---- loans ----
const loanForm=(extra={})=>({poolId:'pool1',direction:'borrowed',aircraftId:'p1',componentId:'',partNumber:'SYN-PN-9',serialNumber:'SN-9',outDate:'2026-11-01',dueDate:'2026-11-30',returnDate:'',exchangeRef:'EX-1',recipient:'',notes:'',...extra});
const loan=validateLoanData(loanForm());
eq(loan.direction,'borrowed');eq(loan.returnDate,'');
reject(()=>validateLoanData(loanForm({dueDate:'2026-10-01'})),'due before out');
reject(()=>validateLoanData(loanForm({returnDate:'2026-09-01'})),'return before out');
reject(()=>validateLoanData(loanForm({aircraftId:''})),'borrowed without aircraft');
reject(()=>validateLoanData(loanForm({direction:'loaned_out',recipient:''})),'loaned out without recipient');
const borrowed=normalizeLoan(loanForm(),null,{...bag(),items:[approvedPool]},now);
eq(borrowed.data.poolId,'pool1');
eq(borrowed.checks.length,2);
reject(()=>normalizeLoan(loanForm(),null,{...bag(),items:[{...approvedPool,state:'draft'}]},now),'loan before pool approval');
reject(()=>normalizeLoan(loanForm({returnDate:'2026-12-10'}),null,{...bag(),items:[approvedPool]},now),'future return date');
reject(()=>normalizeLoan(loanForm(),null,{...bag(),items:[approvedPool,{id:'l0',kind:'pool_loan',code:'LOAN-0',state:'approved',data:loanForm()}]},now),'duplicate open serial');
eq(normalizeLoan(loanForm(),null,{...bag(),items:[approvedPool,{id:'l0',kind:'pool_loan',code:'LOAN-0',state:'approved',data:loanForm({returnDate:'2026-11-10'})}]},now).data.serialNumber,'SN-9');
reject(()=>normalizeLoan(loanForm({componentId:'c1',aircraftId:'p2'}),null,{...bag(),items:[approvedPool]},now),'component belongs to another aircraft');
eq(normalizeLoan(loanForm({componentId:'c1',aircraftId:''}),null,{...bag(),items:[approvedPool]},now).data.aircraftId,'p1');
reject(()=>normalizeLoan(loanForm(),approvedPool,{...bag(),items:[approvedPool]},now),'pool and serial are stable');

// ---- derived loan status, fees and pool term ----
const openLoan={id:'l1',code:'LOAN-1',state:'approved',data:loanForm()};
const open=loanStatus(openLoan,approvedPool,now);
eq(open.state,'out');eq(open.daysOut,25);eq(open.overdueDays,0);
eq(loanStatus({...openLoan,data:loanForm({dueDate:'2026-11-28'})},approvedPool,now).state,'due_soon');
eq(open.fee,{direction:'cost',currency:'USD',amount:625});
eq(open.beyondPoolTerm,false);
const overdue=loanStatus({...openLoan,data:loanForm({dueDate:'2026-10-20'})},approvedPool,now);
eq(overdue.state,'overdue');eq(overdue.overdueDays,37);
eq(overdue.beyondPoolTerm,false);
eq(loanStatus({...openLoan,data:loanForm({outDate:'2026-10-01',dueDate:'2026-10-20'})},approvedPool,now).beyondPoolTerm,true);
eq(loanStatus({...openLoan,data:loanForm({returnDate:'2026-11-10'})},approvedPool,now).state,'returned');
eq(loanStatus({...openLoan,data:loanForm({direction:'loaned_out',recipient:'SYN PARTNER',dueDate:'2026-12-20'})},approvedPool,now).fee.direction,'income');
eq(loanStatus(openLoan,{data:{feePerDay:0,currency:'USD',maxLoanDays:0}},now).fee.amount,0);

// ---- combined read model ----
const rows={
 orders:[approvedOrder,{...draftOrder,data:{...draftOrder.data,costEstimate:{amount:50,currency:'EUR'}}}],
 receipts:[{id:'r1',kind:'repair_receipt',state:'approved',updated:'2026-11-20T00:00:00.000Z',data:receiptForm()}],
 pools:[approvedPool],
 loans:[openLoan,{...openLoan,id:'l2',code:'LOAN-2',data:loanForm({direction:'loaned_out',recipient:'SYN PARTNER',serialNumber:'SN-10',dueDate:'2026-10-20'})}],
};
const report=repairPoolsReport(rows,{records:[plane],planning:[component]},now);
eq(report.orders.length,2);
eq(report.orders[0].aircraft,'SYN-A');
eq(report.orders[0].state,'received');
eq(report.orders[1].state,'pending');
eq(report.totals.orders,2);eq(report.totals.approvedOrders,1);
eq(report.totals.openOrders,0);eq(report.totals.receivedOrders,1);
eq(report.totals.overdueOrders,0);
eq(report.totals.unserviceableReturns,0);
eq(report.totals.pools,1);
eq(report.totals.openLoans,2);eq(report.totals.overdueLoans,1);
eq(report.totals.loanCosts,[{currency:'USD',amount:625}]);
eq(report.totals.loanIncome,[{currency:'USD',amount:625}]);
eq(report.totals.estimatedRepairCosts,[{currency:'USD',amount:1200}]);
eq(report.totals.actualRepairCosts,[{currency:'USD',amount:1180}]);
eq(report.pools[0].openLoans,2);eq(report.pools[0].overdueLoans,1);
eq(report.loans[0].state,'overdue');
eq(report.loans[1].state,'out');
eq(report.components.length,1);
eq(report.poolOptions.length,1);
ok(report.generatedFor.startsWith('2026-11-26'));

console.log(`${checks} repair-order / pool checks passed: order and receipt contracts, duplicate guards, immutable identity, derived overdue states, pool terms, loan directions and fees, and the combined per-currency read model.`);

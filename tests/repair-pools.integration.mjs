import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();const {api,db,scope,planeId,call,eq}=f;
const day=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
const orderData=(extra={})=>({aircraftId:planeId,componentId:'',vendor:'SYNTHETIC MRO',orderNumber:'SYN-RO-1',reason:'unscheduled',sentDate:day(-20),expectedReturnDate:day(10),scope:'SYNTHETIC hydraulic pump repair',costEstimate:{amount:'2500',currency:'USD'},warrantyMonths:'6',shippingReference:'SYN-AWB',notes:'SYNTHETIC ONLY',evidenceVersionIds:[f.evidence],...extra});
const poolData=(extra={})=>({poolType:'rotable',name:'SYNTHETIC ROTABLE POOL',provider:'SYNTHETIC POOL PROVIDER',agreementRef:'SYN-AGR-1',model:'SYN',feePerDay:'10',currency:'USD',maxLoanDays:'30',returnCondition:'Serviceable with 8130-3',contactEmail:'pool@example.test',notes:'',evidenceVersionIds:[f.evidence],...extra});
const loanData=(extra={})=>({poolId:'',direction:'borrowed',aircraftId:planeId,componentId:'',partNumber:'SYN-PN-9',serialNumber:'SN-SYN-9',outDate:day(-10),dueDate:day(-2),returnDate:'',exchangeRef:'SYN-EX-1',recipient:'',notes:'',evidenceVersionIds:[f.evidence],...extra});
try{
 // A viewer cannot create anything; technical staff prepare the order.
 await call('viewer','control',{action:'save',kind:'repair_order',data:orderData()},403);
 const order=await call('planner','control',{action:'save',kind:'repair_order',data:orderData()});
 eq((await f.row(order.id)).state,'draft');
 eq((await f.row(order.id)).kind,'repair_order');
 await f.approve('control',order.id);
 eq((await f.row(order.id)).state,'approved');
 // Before any receipt the order is open, not settled.
 let report=await call('viewer','pools');
 eq(report.totals.orders,1);
 eq(report.totals.approvedOrders,1);
 eq(report.totals.openOrders,1);
 eq(report.orders[0].state,'at_vendor');
 eq(report.orders[0].aircraft,'SYN-A');
 eq(report.orders[0].daysLate,0);
 eq(report.totals.estimatedRepairCosts,[{currency:'USD',amount:2500}]);
 // A second order with the same number at the same vendor is refused.
 await call('planner','control',{action:'save',kind:'repair_order',data:orderData({scope:'SYNTHETIC duplicate'})},400);
 // Receipts need an approved certificate reference and cannot be duplicated.
 await call('planner','control',{action:'save',kind:'repair_receipt',data:{orderId:order.id,receivedDate:day(0),outcome:'serviceable',certificateRef:'',hours:1001,cycles:501,evidenceVersionIds:[f.evidence]}},400);
 const receipt=await call('planner','control',{action:'save',kind:'repair_receipt',data:{orderId:order.id,receivedDate:day(0),outcome:'serviceable',certificateRef:'SYN-F1-1',workPerformed:'SYNTHETIC seal replacement',hours:1001,cycles:501,costActual:{amount:'2400',currency:'USD'},evidenceVersionIds:[f.evidence]}});
 await f.approve('control',receipt.id);
 report=await call('viewer','pools');
 eq(report.orders[0].state,'received');
 eq(report.orders[0].receipt.certificateRef,'SYN-F1-1');
 eq(report.totals.openOrders,0);
 eq(report.totals.receivedOrders,1);
 eq(report.totals.actualRepairCosts,[{currency:'USD',amount:2400}]);
 await call('planner','control',{action:'save',kind:'repair_receipt',data:{orderId:order.id,receivedDate:day(0),outcome:'serviceable',certificateRef:'SYN-F1-2',evidenceVersionIds:[f.evidence]}},400);

 // Pools are approved records; loans reference an approved pool only.
 const pool=await call('planner','control',{action:'save',kind:'component_pool',data:poolData()});
 await call('planner','control',{action:'save',kind:'pool_loan',data:loanData({poolId:pool.id})},400);
 await f.approve('control',pool.id);
 const poolRow=await call('viewer','pools');
 eq(poolRow.totals.pools,1);
 eq(poolRow.pools[0].provider,'SYNTHETIC POOL PROVIDER');
 const loan=await call('planner','control',{action:'save',kind:'pool_loan',data:loanData({poolId:pool.id})});
 await f.approve('control',loan.id);
 report=await call('viewer','pools');
 eq(report.totals.openLoans,1);
 eq(report.totals.overdueLoans,1);
 eq(report.loans[0].state,'overdue');
 eq(report.loans[0].overdueDays,2);
 eq(report.loans[0].daysOut,10);
 eq(report.loans[0].fee,{direction:'cost',currency:'USD',amount:100});
 eq(report.totals.loanCosts,[{currency:'USD',amount:100}]);
 eq(report.pools[0].overdueLoans,1);
 // The same serial cannot be open twice.
 await call('planner','control',{action:'save',kind:'pool_loan',data:loanData({poolId:pool.id})},400);
 // A returned unit closes the loan and stops the accrual.
 const returned=await call('planner','control',{action:'save',kind:'pool_loan',data:loanData({poolId:pool.id,serialNumber:'SN-SYN-10',outDate:day(-8),dueDate:day(-4),returnDate:day(-5)})});
 await f.approve('control',returned.id);
 report=await call('viewer','pools');
 eq(report.totals.openLoans,1);
 eq(report.loans.find((l)=>l.serialNumber==='SN-SYN-10').state,'returned');
 eq(report.loans.find((l)=>l.serialNumber==='SN-SYN-10').fee.amount,30);

 // Backup validation understands the four kinds and rejects a resealed corruption.
 const rows=(await db.prepare("SELECT * FROM extension_items WHERE kind IN ('repair_order','repair_receipt','component_pool','pool_loan','aircraft_reference','aircraft_reference_revision','document')").all()).results;
 const planes=(await db.prepare('SELECT * FROM records').all()).results;
 const versions=(await db.prepare('SELECT * FROM document_versions').all()).results;
 const files=versions.map((v)=>({versionId:v.id,sourceKey:v.storage_key,backupKey:'backups/'+scope+'/pool-test/'+v.id,digest:v.digest,size:Number(v.size)}));
 const snapshot=await api.sealSnapshot(scope,{extension_items:rows,records:planes,document_versions:versions},undefined,files);
 const validation=await api.validateSnapshot(snapshot,scope);
 eq(validation.valid,true);
 eq(validation.counts.extension_items,rows.length);
 const tampered=JSON.parse(JSON.stringify(snapshot));
 const target=tampered.tables.extension_items.find((r)=>r.kind==='pool_loan'&&JSON.parse(r.data).serialNumber==='SN-SYN-9');
 const parsed=JSON.parse(target.data);
 parsed.dueDate=day(-40);
 parsed.outDate=day(-30);
 target.data=JSON.stringify(parsed);
 const resealed=await api.sealSnapshot(scope,{extension_items:tampered.tables.extension_items,records:tampered.tables.records,document_versions:tampered.tables.document_versions},tampered.createdAt,files);
 await assert.rejects(()=>api.validateSnapshot(resealed,scope),/تاريخ الاستحقاق قبل تاريخ الخروج|بيانات إعارة غير مطابقة/);
 // A corrupted receipt outcome is also refused.
 const bad=JSON.parse(JSON.stringify(snapshot));
 const receiptRow=bad.tables.extension_items.find((r)=>r.kind==='repair_receipt');
 const receiptData=JSON.parse(receiptRow.data);receiptData.outcome='lost';receiptRow.data=JSON.stringify(receiptData);
 const resealed2=await api.sealSnapshot(scope,{extension_items:bad.tables.extension_items,records:bad.tables.records,document_versions:bad.tables.document_versions},bad.createdAt,files);
 await assert.rejects(()=>api.validateSnapshot(resealed2,scope),/نتيجة استلام|غير مطابقة/);
 console.log(`${f.checks} repair-order/pool integration checks passed: staged approval, duplicate guards, certificate refusal, derived overdue states, per-currency fees, returned loans and backup tamper detection.`);
}finally{await f.cleanup()}

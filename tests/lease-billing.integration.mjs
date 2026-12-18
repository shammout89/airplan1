import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();const {api,db,scope,planeId,call,eq}=f;
const stamp=new Date().toISOString();
const lease=(extra={})=>({aircraftId:planeId,lessor:'SYNTHETIC LESSOR',reference:'LEASE-BILL-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',settlementCycle:'monthly',returnNoticeDays:90,plannedUtilization:{hoursPerDay:4,cyclesPerDay:2},returnLimits:{hours:'',cycles:''},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:0}],billing:{currency:'USD',method:'fixed',monthlyRent:1000,hourlyRate:0,cycleRate:0,overrunHours:0,overrunCycles:0,escalationPct:0,paymentTermsDays:30,graceDays:0,lateFeePct:10,fxRate:1},notes:'SYNTHETIC LEASE',evidenceVersionIds:[f.evidence],...extra});
const invoice=(contractId,periodIndex,extra={})=>({contractId,periodIndex,invoiceDate:'2026-01-05',adjustment:'',adjustmentNote:'',evidenceVersionIds:[f.evidence],note:'SYNTHETIC INVOICE',...extra});
try{
 // Contract with billing terms saves and approves through the existing lease workflow.
 const saved=await call('planner','control',{action:'save',kind:'lease_contract',data:lease()});
 await f.approve('control',saved.id);
 eq((await f.row(saved.id)).state,'approved');
 eq((await f.row(saved.id)).data.billing.monthlyRent,1000);

 // Viewer cannot save an invoice; planner can save a draft for a valid contract period.
 await call('viewer','control',{action:'save',kind:'lease_invoice',data:invoice(saved.id,0)},403);
 const draft=await call('planner','control',{action:'save',kind:'lease_invoice',data:invoice(saved.id,0)});
 const draftRow=await f.row(draft.id);
 eq(draftRow.kind,'lease_invoice');
 eq(draftRow.state,'draft');
 eq(draftRow.data.aircraftId,planeId);
 eq(draftRow.data.contractId,saved.id);
 eq(draftRow.data.periodFrom,'2026-01-01');
 eq(draftRow.data.periodTo,'2026-01-31');
 eq(draftRow.data.total,1000);
 eq(draftRow.data.dueDate,'2026-02-04');
 eq(draftRow.data.payments,[]);

 // One active invoice per contract period, and the period must exist in the contract.
 const duplicate=await call('planner','control',{action:'save',kind:'lease_invoice',data:invoice(saved.id,0)},400);
 eq(duplicate.error.includes('مسجلة بالفعل'),true);
 const outOfRange=await call('planner','control',{action:'save',kind:'lease_invoice',data:invoice(saved.id,99)},400);
 eq(outOfRange.error.includes('خارج نطاق'),true);
 const badDate=await call('planner','control',{action:'save',kind:'lease_invoice',data:invoice(saved.id,1,{invoiceDate:'2099-01-01'})},400);
 eq(badDate.error.includes('لا يتجاوز اليوم'),true);

 // Draft can be corrected before submission (adjustment changes the total).
 const edited=await call('planner','control',{action:'save',kind:'lease_invoice',id:draft.id,etag:draftRow.etag,data:invoice(saved.id,0,{adjustment:-100,adjustmentNote:'SYNTHETIC CREDIT'})});
 eq((await f.row(edited.id)).data.total,900);
 // Period index and contract are immutable after creation.
 const moved=await call('planner','control',{action:'save',kind:'lease_invoice',id:draft.id,etag:(await f.row(draft.id)).etag,data:invoice(saved.id,1)},400);
 eq(moved.error.includes('ثابتان'),true);

 // Staged approval issues the invoice; payment is only allowed after approval.
 await f.approve('control',edited.id);
 const approvedRow=await f.row(edited.id);
 eq(approvedRow.state,'approved');
 await call('viewer','control',{action:'pay',kind:'lease_invoice',id:edited.id,etag:approvedRow.etag,data:{amount:100,date:'2026-01-15',method:'bank_transfer',reference:'PAY-V'}},403);
 const paid=await call('planner','control',{action:'pay',kind:'lease_invoice',id:edited.id,etag:approvedRow.etag,data:{amount:400,date:'2026-01-15',method:'bank_transfer',reference:'PAY-1',note:'partial'}});
 eq(paid.id,edited.id);
 let row=await f.row(edited.id);
 eq(row.data.payments.length,1);
 eq(row.data.paid,400);
 eq(row.data.balance,500);
 eq(row.data.total,900);
 // Duplicate reference and overpayment are refused.
 const dupPay=await call('planner','control',{action:'pay',kind:'lease_invoice',id:edited.id,etag:row.etag,data:{amount:100,date:'2026-01-16',method:'bank_transfer',reference:'PAY-1'}},400);
 eq(dupPay.error.includes('مستخدم بالفعل'),true);
 const overPay=await call('planner','control',{action:'pay',kind:'lease_invoice',id:edited.id,etag:row.etag,data:{amount:600,date:'2026-01-16',method:'cash',reference:'PAY-2'}},400);
 eq(overPay.error.includes('يتجاوز'),true);
 // Second payment settles the invoice.
 await call('planner','control',{action:'pay',kind:'lease_invoice',id:edited.id,etag:row.etag,data:{amount:500,date:'2026-01-20',method:'cash',reference:'PAY-2'}});
 row=await f.row(edited.id);
 eq([row.data.payments.length,row.data.paid,row.data.balance],[2,900,0]);
 const extra=await call('planner','control',{action:'pay',kind:'lease_invoice',id:edited.id,etag:row.etag,data:{amount:1,date:'2026-01-21',method:'cash',reference:'PAY-3'}},400);
 eq(extra.error.includes('مسددة'),true);

 // Scoped read API and invoice kind listing still respond after billing records are added.
 const listed=await call('viewer','leasing',undefined,200,'?aircraftId='+planeId);
 eq(listed.contracts.length,1);
 eq(listed.contracts[0].aircraft,'SYN-A');
 const invoices=await call('viewer','controls',undefined,200,'?kind=lease_invoice');
 eq(invoices.items.length,1);
 eq(invoices.items[0].kind,'lease_invoice');

 // The backup reader validates the invoice snapshot and rejects tampered totals.
 const rows=(await db.prepare("SELECT * FROM extension_items WHERE kind IN ('lease_contract','lease_invoice','aircraft_reference','aircraft_reference_revision','document')").all()).results;
 const planes=(await db.prepare('SELECT * FROM records').all()).results;
 const versions=(await db.prepare('SELECT * FROM document_versions').all()).results;
 const files=versions.map((v)=>({versionId:v.id,sourceKey:v.storage_key,backupKey:'backups/'+scope+'/lease-billing/'+v.id,digest:v.digest,size:Number(v.size)}));
 const snapshot=await api.sealSnapshot(scope,{extension_items:rows,records:planes,document_versions:versions},undefined,files);
 eq((await api.validateSnapshot(snapshot,scope)).valid,true);
 const tampered=JSON.parse(JSON.stringify(snapshot));
 const target=tampered.tables.extension_items.find((r)=>r.kind==='lease_invoice');
 const parsed=JSON.parse(target.data);
 parsed.total=9999;
 parsed.subtotal=9999;
 target.data=JSON.stringify(parsed);
 const resealed=await api.sealSnapshot(scope,{extension_items:tampered.tables.extension_items,records:tampered.tables.records,document_versions:tampered.tables.document_versions},tampered.createdAt,files);
 await assert.rejects(()=>api.validateSnapshot(resealed,scope),/بنود الفاتورة|بنودها/);
 console.log(`${f.checks} lease billing integration checks passed: permission boundary, draft/approval workflow, duplicate/period/date guards, adjustments, payments, overpayment/duplicate reference guards, scoped reads and backup tamper detection.`);
}finally{await f.cleanup()}

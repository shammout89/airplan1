import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
const {db, scope, planeId, call, eq} = f;
const stamp = new Date().toISOString();

const lease = (extra = {}) => ({
  aircraftId: planeId, lessor: 'SYNTHETIC LESSOR', reference: 'LEASE-ERP-1', leaseType: 'dry',
  accrualStart: '2026-01-01', redeliveryDate: '2026-12-31', settlementCycle: 'monthly', returnNoticeDays: 90,
  plannedUtilization: {hoursPerDay: 4, cyclesPerDay: 2}, returnLimits: {hours: '', cycles: ''},
  reserves: [{code: 'AIRFRAME', basis: 'flight_hour', rate: 100, cap: 0, openingBalance: 0}],
  billing: {currency: 'USD', method: 'fixed', monthlyRent: 1000, hourlyRate: 0, cycleRate: 0, overrunHours: 0, overrunCycles: 0, escalationPct: 0, paymentTermsDays: 30, graceDays: 0, lateFeePct: 10, fxRate: 1},
  notes: 'SYNTHETIC LEASE', evidenceVersionIds: [f.evidence], ...extra,
});
const invoice = (contractId, periodIndex, extra = {}) => ({
  contractId, periodIndex, invoiceDate: '2026-01-05', adjustment: '', adjustmentNote: '',
  evidenceVersionIds: [f.evidence], note: 'SYNTHETIC INVOICE', ...extra,
});
const flight = (id, departure, durationMinutes, cycles) => db.prepare('INSERT INTO flights VALUES(?,?,?,?,?,?,?,?)')
  .bind(id, scope, planeId, id, departure, JSON.stringify({reference: id, flightNumber: id, departure, from: 'AAA', to: 'BBB', durationMinutes, cycles}), 'planner', stamp).run();

async function raw(who, query = '') {
  globalThis.__headers = new Headers({'oai-authenticated-user-id': who, 'oai-authenticated-user-email': who + '@example.test'});
  return f.api.erpExport(new Request('https://test.local/api/erpExport' + query, {method: 'GET', headers: {origin: 'https://test.local'}}));
}
async function json(who, query) {
  const response = await raw(who, query);
  const body = await response.json();
  assert.equal(response.status, 200, JSON.stringify(body));
  return body;
}

try {
  flight('SYN-ERP-F1', '2026-01-10T10:00:00.000Z', 600, 2);

  // Approved contract, one approved+partially paid invoice, one draft invoice.
  const contract = await call('planner', 'control', {action: 'save', kind: 'lease_contract', data: lease()});
  await f.approve('control', contract.id);
  const draftInvoice = await call('planner', 'control', {action: 'save', kind: 'lease_invoice', data: invoice(contract.id, 0)});
  await f.approve('control', draftInvoice.id);
  const approvedInvoiceRow = await f.row(draftInvoice.id);
  await call('planner', 'control', {action: 'pay', kind: 'lease_invoice', id: draftInvoice.id, etag: approvedInvoiceRow.etag, data: {amount: 400, date: '2026-01-15', method: 'bank_transfer', reference: 'PAY-ERP-1', note: 'partial'}});
  await call('planner', 'control', {action: 'save', kind: 'lease_invoice', data: invoice(contract.id, 1, {invoiceDate: '2026-02-05'})});

  // Approved component reserve (50 consumed hours × 10 = 500).
  const reserveDraft = await call('planner', 'control', {action: 'save', kind: 'component_reserve', data: {
    aircraftId: planeId, contractId: contract.id, componentType: 'engine', name: 'SYNTHETIC ENGINE RESERVE', reference: 'CR-ERP-1',
    accrualStart: '2026-01-01', limits: {hours: '', cycles: '', expiryDate: ''}, consumedHours: 50, consumedCycles: 0,
    reserves: [{code: 'ENG', basis: 'flight_hour', rate: 10, cap: 0, openingBalance: 0}], notes: 'SYNTHETIC', evidenceVersionIds: [f.evidence],
  }});
  await f.approve('control', reserveDraft.id);
  const reserveRow = await f.row(reserveDraft.id);
  eq(reserveRow.state, 'approved');

  // Approved lessor settlement for period 0 (claimed 500, credited 100 → outstanding 400).
  const settlementDraft = await call('planner', 'control', {action: 'save', kind: 'lease_settlement', data: {
    contractId: contract.id, periodIndex: 0, statementReference: 'STMT-ERP-1', statementDate: '2026-02-05', claimed: 500, credited: 100, note: 'SYNTHETIC', evidenceVersionIds: [f.evidence],
  }});
  await f.approve('control', settlementDraft.id);
  const settlementRow = await f.row(settlementDraft.id);
  eq(settlementRow.state, 'approved');

  // Approved redelivery settlement (compensation derived + deductions 200 − credits 100).
  const redeliveryDraft = await call('planner', 'control', {action: 'save', kind: 'redelivery_settlement', data: {
    aircraftId: planeId, contractId: contract.id, redeliveryDate: '2026-12-15', openingBalance: 0,
    deductions: [{code: 'damage', description: 'd', amount: 200}], credits: [{code: 'overpaid_reserve', description: 'c', amount: 100}],
    conditionsMet: [], evidenceVersionIds: [f.evidence], notes: 'SYNTHETIC',
  }});
  await f.approve('control', redeliveryDraft.id);
  const redeliveryRow = await f.row(redeliveryDraft.id);
  eq(redeliveryRow.state, 'approved');

  // JSON export matches the internal billing fields and totals (approved records only).
  const all = await json('planner', '?format=json');
  eq(all.invoices.length, 2);
  eq(all.reserves.length, 1);
  eq(all.leaseSettlements.length, 1);
  eq(all.redeliverySettlements.length, 1);
  eq(all.rows.length, 5);
  const internal = await f.row(draftInvoice.id);
  const contractRow = await f.row(contract.id);
  const inv = all.invoices.find((r) => r.documentNo === internal.code);
  eq(inv !== undefined, true);
  eq(inv.documentType, 'lease_invoice');
  eq(inv.status, 'overdue');
  eq(inv.account, 'LEASE_RENT');
  eq(inv.lessor, 'SYNTHETIC LESSOR');
  eq(inv.aircraft, 'SYN-A');
  eq(inv.currency, 'USD');
  eq(inv.amount, internal.data.total);
  eq(inv.paidOrCredited, internal.data.paid);
  eq(inv.balance, internal.data.balance);
  eq(inv.lateFee, 60);
  eq(inv.debit, internal.data.total);
  eq(inv.credit, internal.data.paid);
  eq(all.invoices.find((r) => r.status === 'draft') !== undefined, true);

  const res = all.reserves[0];
  eq(res.documentType, 'component_reserve');
  eq(res.status, 'approved');
  eq(res.account, 'MAINTENANCE_RESERVE');
  eq(res.amount, 500);
  eq(res.contractCode, contractRow.code);
  eq(res.currency, 'USD');

  const stmt = all.leaseSettlements[0];
  eq(stmt.documentType, 'lease_settlement');
  eq(stmt.status, 'approved');
  eq(stmt.account, 'MAINTENANCE_RESERVE_SETTLEMENT');
  eq(stmt.reference, 'STMT-ERP-1');
  eq(stmt.amount, 500);
  eq(stmt.paidOrCredited, 100);
  eq(stmt.balance, 400);
  eq(stmt.debit, 500);
  eq(stmt.credit, 100);

  const red = all.redeliverySettlements[0];
  eq(red.documentType, 'redelivery_settlement');
  eq(red.status, 'approved');
  eq(red.account, 'REDELIVERY_SETTLEMENT');
  eq(red.amount, Number(redeliveryRow.data.net));
  eq(red.compensation, Number(redeliveryRow.data.compensation));
  eq(red.deductions, 200);
  eq(red.credits, 100);
  eq(red.openingBalance, 0);

  eq(all.totals.invoices, {count: 1, total: 1000, paid: 400, balance: 600, lateFees: 60});
  eq(all.totals.reserves, {count: 1, accrued: 500});
  eq(all.totals.leaseSettlements, {count: 1, claimed: 500, credited: 100, outstanding: 400});
  eq(all.totals.redeliverySettlements.count, 1);
  eq(all.totals.redeliverySettlements.net, Number(redeliveryRow.data.net));
  eq(all.totals.redeliverySettlements.deductions, 200);
  eq(all.totals.redeliverySettlements.credits, 100);

  // Type filter and read access for a viewer.
  const onlyInvoices = await json('viewer', '?format=json&type=invoices');
  eq(onlyInvoices.invoices.length, 2);
  eq(onlyInvoices.reserves.length, 0);
  eq(onlyInvoices.leaseSettlements.length, 0);
  eq(onlyInvoices.redeliverySettlements.length, 0);
  eq(onlyInvoices.rows.length, 2);

  // CSV (English) is a BOM-prefixed UTF-8 attachment with one row per document.
  const csvEn = await raw('planner', '?format=csv');
  eq(csvEn.status, 200);
  eq(csvEn.headers.get('content-type'), 'text/csv; charset=utf-8');
  eq(csvEn.headers.get('content-disposition'), 'attachment; filename="AeroPlan-erp-export-all.csv"');
  const bytesEn = new Uint8Array(await csvEn.clone().arrayBuffer());
  eq(bytesEn[0] === 0xef && bytesEn[1] === 0xbb && bytesEn[2] === 0xbf, true);
  const textEn = await csvEn.text();
  const linesEn = textEn.replace(/^\ufeff/, '').split('\r\n');
  eq(linesEn.length, 6); // header + 2 invoices + reserve + settlement + redelivery
  eq(linesEn[0].replaceAll('"', '').startsWith('document_type,document_no,status,account'), true);
  eq(linesEn.some((line) => line.includes('"lease_invoice"') && line.includes('"LEASE_RENT"')), true);
  eq(linesEn.some((line) => line.includes('"component_reserve"') && line.includes('"MAINTENANCE_RESERVE"')), true);
  eq(linesEn.some((line) => line.includes('"lease_settlement"') && line.includes('"MAINTENANCE_RESERVE_SETTLEMENT"')), true);
  eq(linesEn.some((line) => line.includes('"redelivery_settlement"') && line.includes('"REDELIVERY_SETTLEMENT"')), true);

  // CSV (Arabic) localizes the header and keeps the same data.
  const csvAr = await raw('planner', '?format=csv&lang=ar&type=settlements');
  eq(csvAr.status, 200);
  const textAr = await csvAr.text();
  const linesAr = textAr.replace(/^\ufeff/, '').split('\r\n');
  eq(linesAr.length, 2);
  eq(linesAr[0].includes('"نوع المستند"') && linesAr[0].includes('"المبلغ"'), true);
  eq(linesAr[1].includes('"STMT-ERP-1"') && linesAr[1].includes('500') && linesAr[1].includes('400'), true);

  // Default format is CSV; invalid type is rejected; out-of-scope aircraft is refused.
  const defaultCsv = await raw('planner', '');
  eq(defaultCsv.status, 200);
  eq(defaultCsv.headers.get('content-type'), 'text/csv; charset=utf-8');
  const badType = await raw('planner', '?format=json&type=bogus');
  eq(badType.status, 400);
  const filteredPlane = await json('planner', '?format=json&aircraftId=' + planeId);
  eq(filteredPlane.rows.length, 5);
  const noRows = await json('planner', '?format=json&aircraftId=not-a-plane');
  eq(noRows.rows.length, 0);

  console.log(`${f.checks} ERP export integration checks passed: CSV/JSON export of lease invoices, component reserves, lessor settlements and redelivery settlements, bilingual headers, type filter, scoped read access and internal billing totals.`);
} finally {
  await f.cleanup();
}

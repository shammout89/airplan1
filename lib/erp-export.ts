import {csv} from './flexibility';
import {leaseInvoiceView} from './lease-billing';
import {componentReservePortfolio} from './component-reserve';
import {redeliverySettlementPortfolio} from './redelivery-settlement';

// 0.74.0 — P0-5 accounting export (CSV/JSON) for lease invoices, maintenance reserves,
// lessor settlements and redelivery settlements. The system exports only; it never
// keeps a general ledger.

export const erpExportTypes = ['invoices', 'reserves', 'settlements', 'redelivery'] as const;
export type ErpExportType = (typeof erpExportTypes)[number] | 'all';

export const erpColumns = [
  'documentType', 'documentNo', 'status', 'account', 'reference', 'contractId', 'contractCode',
  'aircraftId', 'aircraft', 'lessor', 'currency', 'fxRate', 'date', 'dueDate', 'periodFrom', 'periodTo',
  'amount', 'paidOrCredited', 'balance', 'lateFee', 'debit', 'credit',
  'compensation', 'deductions', 'credits', 'openingBalance', 'recordId', 'note',
] as const;

export type ErpColumn = (typeof erpColumns)[number];
export type ErpRow = Record<ErpColumn, string | number>;

export const erpHeaderLabels: Record<'en' | 'ar', Record<ErpColumn, string>> = {
  en: {
    documentType: 'document_type', documentNo: 'document_no', status: 'status', account: 'account',
    reference: 'reference', contractId: 'contract_id', contractCode: 'contract_code',
    aircraftId: 'aircraft_id', aircraft: 'aircraft', lessor: 'lessor', currency: 'currency',
    fxRate: 'fx_rate', date: 'date', dueDate: 'due_date', periodFrom: 'period_from', periodTo: 'period_to',
    amount: 'amount', paidOrCredited: 'paid_or_credited', balance: 'balance', lateFee: 'late_fee',
    debit: 'debit', credit: 'credit', compensation: 'compensation', deductions: 'deductions',
    credits: 'credits', openingBalance: 'opening_balance', recordId: 'record_id', note: 'note',
  },
  ar: {
    documentType: 'نوع المستند', documentNo: 'رقم المستند', status: 'الحالة', account: 'الحساب',
    reference: 'المرجع', contractId: 'رقم العقد', contractCode: 'رمز العقد',
    aircraftId: 'معرف الطائرة', aircraft: 'الطائرة', lessor: 'المؤجر', currency: 'العملة',
    fxRate: 'سعر الصرف', date: 'التاريخ', dueDate: 'تاريخ الاستحقاق', periodFrom: 'بداية الفترة', periodTo: 'نهاية الفترة',
    amount: 'المبلغ', paidOrCredited: 'المدفوع/الائتمان', balance: 'الرصيد', lateFee: 'الغرامة التقديرية',
    debit: 'مدين', credit: 'دائن', compensation: 'التعويض', deductions: 'الخصومات',
    credits: 'الاعتمادات', openingBalance: 'الرصيد الافتتاحي', recordId: 'معرف السجل', note: 'ملاحظات',
  },
};

const round = (value: unknown) => Math.round((Number(value) || 0) * 100) / 100;

function makeRow(values: Partial<Record<ErpColumn, unknown>>): ErpRow {
  const out = {} as ErpRow;
  for (const col of erpColumns) {
    const value = values[col];
    out[col] = value === null || value === undefined ? '' : (typeof value === 'number' ? value : String(value));
  }
  return out;
}

export interface ErpExportContext {
  items?: any[];
  records?: any[];
  planning?: any[];
  flights?: any[];
}

export interface ErpExportOptions {
  type?: string;
  aircraftId?: string | null;
  allowed?: Set<string> | null;
}

export function normalizeErpExportType(type: string | null | undefined): ErpExportType {
  if (!type || type === 'all') return 'all';
  if ((erpExportTypes as readonly string[]).includes(type)) return type as ErpExportType;
  throw Error('نوع التصدير المحاسبي غير صالح');
}

export function buildErpExport(c: ErpExportContext, now = Date.now(), opts: ErpExportOptions = {}) {
  const items = Array.isArray(c.items) ? c.items : [];
  const records = Array.isArray(c.records) ? c.records : [];
  const selected = normalizeErpExportType(opts.type);
  const contractById = new Map<string, any>(
    items.filter((r) => r.kind === 'lease_contract').map((r) => [String(r.id), r]),
  );
  const aircraftById = new Map<string, string>(
    records.filter((r) => r.kind === 'aircraft').map((r) => [String(r.id), String(r.data?.name ?? r.id)]),
  );
  const allowed = opts.allowed ?? null;
  const filterAircraft = opts.aircraftId || '';
  const inScope = (id: unknown) => {
    const aircraftId = String(id || '');
    if (!aircraftId) return false;
    if (allowed && !allowed.has(aircraftId)) return false;
    if (filterAircraft && aircraftId !== filterAircraft) return false;
    return true;
  };
  const contractOf = (id: unknown) => contractById.get(String(id || ''));
  const billingOf = (contract: any) => (contract?.data?.billing && typeof contract.data.billing === 'object') ? contract.data.billing : {};
  const planeName = (id: unknown) => aircraftById.get(String(id || '')) || '';
  const want = (type: ErpExportType) => selected === 'all' || selected === type;

  const invoiceRows: ErpRow[] = [];
  if (want('invoices')) {
    for (const r of items.filter((x) => x.kind === 'lease_invoice' && inScope(x.data?.aircraftId))) {
      const v = leaseInvoiceView(r, now);
      const contract = contractOf(v.contractId);
      invoiceRows.push(makeRow({
        documentType: 'lease_invoice', documentNo: v.code, status: v.status, account: 'LEASE_RENT',
        reference: String(contract?.data?.reference || contract?.code || ''),
        contractId: v.contractId, contractCode: String(contract?.code || ''),
        aircraftId: v.aircraftId, aircraft: planeName(v.aircraftId),
        lessor: String(contract?.data?.lessor || ''),
        currency: v.currency, fxRate: v.fxRate, date: v.invoiceDate, dueDate: v.dueDate,
        periodFrom: v.periodFrom, periodTo: v.periodTo,
        amount: round(v.total), paidOrCredited: round(v.paid), balance: round(v.balance),
        lateFee: round(v.lateFee), debit: round(v.total), credit: round(v.paid),
        recordId: String(r.id || ''), note: v.note,
      }));
    }
  }

  const reserveRows: ErpRow[] = [];
  if (want('reserves')) {
    const filtered = items.filter((x) => x.kind === 'component_reserve' && inScope(x.data?.aircraftId));
    const portfolio = componentReservePortfolio(filtered, c as any, now);
    for (const it of portfolio.items as any[]) {
      const contract = contractOf(it.contractId);
      const billing = billingOf(contract);
      const amount = round(it.totals?.accrued);
      reserveRows.push(makeRow({
        documentType: 'component_reserve', documentNo: it.code, status: it.state, account: 'MAINTENANCE_RESERVE',
        reference: String(it.reference || ''), contractId: String(it.contractId || ''),
        contractCode: String(contract?.code || ''), aircraftId: String(it.aircraftId || ''),
        aircraft: String(it.aircraft || planeName(it.aircraftId)), lessor: String(contract?.data?.lessor || ''),
        currency: String(billing.currency || ''), fxRate: Number(billing.fxRate) || 1,
        date: String(it.accrualStart || ''), periodFrom: String(it.accrualStart || ''),
        amount, paidOrCredited: 0, balance: amount, lateFee: 0, debit: amount, credit: 0,
        recordId: String(it.reserveId || ''), note: String(it.name || ''),
      }));
    }
  }

  const leaseSettlementRows: ErpRow[] = [];
  if (want('settlements')) {
    for (const r of items.filter((x) => x.kind === 'lease_settlement' && inScope(x.data?.aircraftId))) {
      const d = r.data || {};
      const contract = contractOf(d.contractId);
      const billing = billingOf(contract);
      const claimed = round(d.claimed), credited = round(d.credited);
      leaseSettlementRows.push(makeRow({
        documentType: 'lease_settlement', documentNo: r.code, status: r.state, account: 'MAINTENANCE_RESERVE_SETTLEMENT',
        reference: String(d.statementReference || ''), contractId: String(d.contractId || ''),
        contractCode: String(contract?.code || ''), aircraftId: String(d.aircraftId || ''),
        aircraft: planeName(d.aircraftId), lessor: String(contract?.data?.lessor || ''),
        currency: String(billing.currency || ''), fxRate: Number(billing.fxRate) || 1,
        date: String(d.statementDate || ''), dueDate: String(d.periodDue || ''),
        periodFrom: String(d.periodFrom || ''), periodTo: String(d.periodTo || ''),
        amount: claimed, paidOrCredited: credited, balance: round(Math.max(0, claimed - credited)),
        lateFee: 0, debit: claimed, credit: credited, recordId: String(r.id || ''), note: String(d.note || ''),
      }));
    }
  }

  const redeliveryRows: ErpRow[] = [];
  if (want('redelivery')) {
    const filtered = items.filter((x) => x.kind === 'redelivery_settlement' && inScope(x.data?.aircraftId));
    const portfolio = redeliverySettlementPortfolio(filtered, c as any, now);
    for (const it of portfolio.items as any[]) {
      const contract = contractOf(it.contractId);
      const billing = billingOf(contract);
      const net = round(it.net);
      redeliveryRows.push(makeRow({
        documentType: 'redelivery_settlement', documentNo: String(it.code || ''), status: String(it.state || ''),
        account: 'REDELIVERY_SETTLEMENT', reference: String(contract?.code || ''),
        contractId: String(it.contractId || ''), contractCode: String(contract?.code || ''),
        aircraftId: String(it.aircraftId || ''), aircraft: planeName(it.aircraftId),
        lessor: String(contract?.data?.lessor || ''), currency: String(billing.currency || ''),
        fxRate: Number(billing.fxRate) || 1, date: String(it.redeliveryDate || ''),
        amount: net, paidOrCredited: 0, balance: net, lateFee: 0, debit: net, credit: 0,
        compensation: round(it.compensation), deductions: round(it.deductionsTotal),
        credits: round(it.creditsTotal), openingBalance: round(it.openingBalance),
        recordId: String(it.id || ''), note: String(it.notes || ''),
      }));
    }
  }

  const sum = (rows: ErpRow[], pick: (r: ErpRow) => string | number) => round(rows.reduce((total, r) => total + Number(pick(r) || 0), 0));
  const approvedInvoices = invoiceRows.filter((r) => ['issued', 'partial', 'paid', 'overdue'].includes(String(r.status)));
  const approvedReserves = reserveRows.filter((r) => r.status === 'approved');
  const approvedSettlements = leaseSettlementRows.filter((r) => r.status === 'approved');
  const approvedRedelivery = redeliveryRows.filter((r) => r.status === 'approved');

  const totals = {
    invoices: {
      count: approvedInvoices.length, total: sum(approvedInvoices, (r) => r.amount),
      paid: sum(approvedInvoices, (r) => r.paidOrCredited), balance: sum(approvedInvoices, (r) => r.balance),
      lateFees: sum(approvedInvoices, (r) => r.lateFee),
    },
    reserves: { count: approvedReserves.length, accrued: sum(approvedReserves, (r) => r.amount) },
    leaseSettlements: {
      count: approvedSettlements.length, claimed: sum(approvedSettlements, (r) => r.amount),
      credited: sum(approvedSettlements, (r) => r.paidOrCredited), outstanding: sum(approvedSettlements, (r) => r.balance),
    },
    redeliverySettlements: {
      count: approvedRedelivery.length, net: sum(approvedRedelivery, (r) => r.amount),
      compensation: sum(approvedRedelivery, (r) => r.compensation),
      deductions: sum(approvedRedelivery, (r) => r.deductions),
      credits: sum(approvedRedelivery, (r) => r.credits),
    },
  };

  const rows = [...invoiceRows, ...reserveRows, ...leaseSettlementRows, ...redeliveryRows];
  return {
    generatedAt: new Date(now).toISOString(),
    filters: {type: selected, aircraftId: filterAircraft || null},
    columns: [...erpColumns],
    invoices: invoiceRows,
    reserves: reserveRows,
    leaseSettlements: leaseSettlementRows,
    redeliverySettlements: redeliveryRows,
    rows,
    totals,
  };
}

export function erpExportCsv(rows: ErpRow[], lang: 'en' | 'ar' = 'en'): string {
  const labels = erpHeaderLabels[lang] || erpHeaderLabels.en;
  const columns = erpColumns.map((col) => labels[col]);
  const mapped = rows.map((row) => {
    const out: Record<string, string | number> = {};
    for (const col of erpColumns) out[labels[col]] = row[col] ?? '';
    return out;
  });
  return csv(mapped, columns);
}

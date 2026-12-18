'use client';

import {t, type Lang} from '../../lib/i18n';
import {leaseBillingMethods, leaseBillingDefaults, leaseInvoiceStates} from '../../lib/lease-view';
import {leaseBillingSummary} from '../../lib/lease-billing';

export function LeasingBillingPanel({lang, busy, canSave, can, canAct, pending, contract, invoiceRows, fmt, onNewInvoice, onEditInvoice, onPayInvoice, onAction}: {
  lang: Lang; busy: boolean; canSave: boolean; can: (p: string) => boolean;
  canAct: (p: string, id: string) => boolean; pending: (id: string, p: string) => boolean;
  contract: any; invoiceRows: any[]; fmt: (n: any) => string;
  onNewInvoice: () => void; onEditInvoice: (row: any) => void; onPayInvoice: (row: any) => void; onAction: (body: any) => void;
}) {
  const billing = {...leaseBillingDefaults(), ...(contract.data?.billing || {})};
  const contractRows = (invoiceRows || []).filter((r: any) => r.data?.contractId === contract.id);
  const summary = leaseBillingSummary(contractRows, Date.now());
  const rawById = new Map(contractRows.map((r: any) => [r.id, r]));
  const statusClass = (status: string) => status === 'paid' ? 'ok' : status === 'overdue' ? 'overdue' : status === 'draft' || status === 'rejected' ? 'unknown' : 'soon';
  return (
    <div className="lease-billing">
      <div className="sectionhead">
        <div>
          <h3>{t(lang, 'lease.billing.title', 'فوترة الإيجار والتحصيل')}</h3>
          <p className="hint">{t(lang, 'lease.billing.hint', 'فواتير شهرية من جدول العقد ودفتر الرحلات، مع تسجيل الدفعات وكشف حساب المستأجر.')}</p>
        </div>
        {canSave && <div className="programactions"><button type="button" className="secondary" disabled={busy} onClick={onNewInvoice}>{t(lang, 'lease.billing.new', 'فاتورة جديدة')}</button></div>}
      </div>
      <div className="programmeta">
        <div><small>{t(lang, 'lease.billing.methodLabel', 'طريقة الفوترة')}</small><strong>{t(lang, 'lease.billing.method.' + billing.method, leaseBillingMethods[billing.method] || billing.method)}</strong><small>{billing.currency}</small></div>
        <div><small>{t(lang, 'lease.billing.monthlyRent', 'الإيجار الشهري')}</small><strong>{fmt(billing.monthlyRent)}</strong><small>{t(lang, 'lease.billing.terms', 'مهلة السداد {a} يوم', {a: String(billing.paymentTermsDays)})}</small></div>
        <div><small>{t(lang, 'lease.billing.escalation', 'التصعيد السنوي')}</small><strong>{fmt(billing.escalationPct)}%</strong><small>{t(lang, 'lease.billing.fx', 'سعر الصرف {a}', {a: fmt(billing.fxRate)})}</small></div>
        <div><small>{t(lang, 'lease.billing.outstanding', 'المستحق على المستأجر')}</small><strong>{fmt(summary.totals.outstanding)}</strong><small>{t(lang, 'lease.billing.paidOf', 'مدفوع {a} من {b}', {a: fmt(summary.totals.paid), b: fmt(summary.totals.invoiced)})}</small></div>
        <div><small>{t(lang, 'lease.billing.overdue', 'فواتير متأخرة')}</small><strong>{String(summary.totals.overdue)}</strong><small>{t(lang, 'lease.billing.lateFees', 'غرامات تقديرية {a}', {a: fmt(summary.totals.lateFees)})}</small></div>
      </div>
      {!contractRows.length && <div className="empty">{t(lang, 'lease.billing.empty', 'لا توجد فواتير إيجار لهذا العقد.')}</div>}
      {!!contractRows.length && <div className="tablewrap"><table>
        <thead><tr>
          <th>{t(lang, 'lease.billing.csv.period', 'الفترة')}</th>
          <th>{t(lang, 'lease.billing.csv.invoiceDate', 'تاريخ الفاتورة')}</th>
          <th>{t(lang, 'lease.billing.csv.dueDate', 'الاستحقاق')}</th>
          <th>{t(lang, 'lease.billing.csv.baseRent', 'الإيجار')}</th>
          <th>{t(lang, 'lease.billing.csv.usage', 'استخدام/تجاوز')}</th>
          <th>{t(lang, 'lease.billing.csv.adjustment', 'تسوية')}</th>
          <th>{t(lang, 'lease.billing.csv.total', 'الإجمالي')}</th>
          <th>{t(lang, 'lease.billing.csv.paid', 'المدفوع')}</th>
          <th>{t(lang, 'lease.billing.csv.balance', 'المتبقي')}</th>
          <th>{t(lang, 'lease.billing.csv.status', 'الحالة')}</th>
          <th>{t(lang, 'lease.billing.csv.action', 'إجراء')}</th>
        </tr></thead>
        <tbody>
          {summary.invoices.map((v) => {
            const raw = rawById.get(v.id) as any;
            return <tr key={v.id || v.code}>
              <td><strong className="mono">{v.code || '—'}</strong><small>#{v.periodIndex + 1} · {v.periodFrom} → {v.periodTo}</small></td>
              <td>{v.invoiceDate}</td>
              <td>{v.dueDate}{v.overdue && <small className="badge overdue">{t(lang, 'lease.billing.overdueBadge', 'متأخرة')}</small>}</td>
              <td>{fmt(v.baseRent)}</td>
              <td>{fmt(v.usageCharge + v.overrunCharge)}<small>{v.hours} FH · {v.cycles} FC</small></td>
              <td>{fmt(v.adjustment)}{v.adjustmentNote && <small>{v.adjustmentNote}</small>}</td>
              <td><strong>{fmt(v.total)}</strong><small>{v.currency}{v.fxRate !== 1 ? ' · ' + fmt(v.baseTotal) : ''}</small></td>
              <td>{fmt(v.paid)}<small>{v.payments.length} {t(lang, 'lease.billing.paymentCount', 'دفعة')}</small></td>
              <td><strong>{fmt(v.balance)}</strong>{v.lateFee > 0 && <small>{t(lang, 'lease.billing.lateFee', 'غرامة تقديرية {a}', {a: fmt(v.lateFee)})}</small>}</td>
              <td><span className={'badge ' + statusClass(v.status)}>{t(lang, 'lease.invoiceState.' + v.status, leaseInvoiceStates[v.status] || v.status)}</span></td>
              <td>{raw && <div className="programactions">
                {raw.state === 'draft' && canSave && <button type="button" className="secondary" disabled={busy} onClick={() => onEditInvoice(raw)}>{t(lang, 'lease.billing.edit', 'تعديل الفاتورة')}</button>}
                {[['submit', 'draft', t(lang, 'lease.billing.submit', 'إرسال للمراجعة')], ['review', 'submitted', t(lang, 'lease.billing.review', 'تأكيد المراجعة')], ['approve', 'reviewed', t(lang, 'lease.billing.approve', 'اعتماد الفاتورة')]].filter(([p, st]) => canAct(p, raw.id) && (raw.state === st || (p === 'approve' && pending(raw.id, 'approve')))).map(([p, , label]) => <button type="button" key={p} className="primary" disabled={busy} onClick={() => onAction({action: p, id: raw.id, etag: raw.etag})}>{label}</button>)}
                {['submitted', 'reviewed'].includes(raw.state) && (can('manage_technical') || can('review') || can('approve')) && <button type="button" className="secondary" disabled={busy} onClick={() => onAction({action: 'return', id: raw.id, etag: raw.etag})}>{t(lang, 'lease.billing.return', 'إعادة للمسودة')}</button>}
                {['submitted', 'reviewed'].includes(raw.state) && (can('manage_technical') || can('review') || can('approve')) && <button type="button" className="secondary" disabled={busy} onClick={() => onAction({action: 'reject', id: raw.id, etag: raw.etag})}>{t(lang, 'lease.billing.reject', 'رفض')}</button>}
                {raw.state === 'approved' && v.balance > 0.005 && canSave && <button type="button" className="secondary" disabled={busy} onClick={() => onPayInvoice(raw)}>{t(lang, 'lease.billing.pay', 'تسجيل دفعة')}</button>}
              </div>}</td>
            </tr>;
          })}
        </tbody>
      </table></div>}
    </div>
  );
}

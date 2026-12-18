'use client';

import {t, type Lang} from '../../lib/i18n';
import {X} from 'lucide-react';
import {leaseBillingPeriods} from '../../lib/lease-billing';

export function LeasingInvoiceModal({lang, busy, canSave, form, setForm, contract, invoiceRows, data, onSave, onClose}: {
  lang: Lang; busy: boolean; canSave: boolean; form: any; setForm: (f: any) => void;
  contract: any; invoiceRows: any[]; data?: any; onSave: (f: any) => void | Promise<void>; onClose: () => void;
}) {
  if (!form || !contract) return null;
  const periods = leaseBillingPeriods(contract.data || {});
  const used = new Set((invoiceRows || []).filter((r: any) => r.data?.contractId === contract.id && r.id !== form.id && r.state !== 'rejected').map((r: any) => Number(r.data?.periodIndex)));
  const options = periods.filter((p) => !used.has(p.index) || String(p.index) === String(form.periodIndex));
  const selected = periods.find((p) => String(p.index) === String(form.periodIndex));
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={form.id ? t(lang, 'lease.billing.editInvoice', 'تعديل فاتورة الإيجار') : t(lang, 'lease.billing.newInvoice', 'فاتورة إيجار جديدة')}>
      <div className="sectionhead"><h2>{form.id ? t(lang, 'lease.billing.editInvoice', 'تعديل فاتورة الإيجار') : t(lang, 'lease.billing.newInvoice', 'فاتورة إيجار جديدة')}</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang, 'p2862158d', 'إغلاق')}><X /></button></div>
      <form onSubmit={async (e) => { e.preventDefault(); await onSave(form); }}>
        <fieldset className="formfieldset" disabled={busy}>
          <div className="lease-form-body">
            <div className="lease-form-section"><h3>{t(lang, 'lease.billing.invoicePeriod', 'الفترة والفاتورة')}</h3>
              <div className="formgrid">
                <label>{t(lang, 'lease.billing.period', 'فترة الفوترة')}
                  {form.id ? <input readOnly value={selected ? `#${selected.index + 1} · ${selected.from} → ${selected.to}` : String(form.periodIndex)} /> :
                    <select required value={form.periodIndex} onChange={(e) => setForm({...form, periodIndex: e.target.value})}>
                      <option value="">{t(lang, 'pbd1c8c01', 'اختر…')}</option>
                      {options.map((p) => <option key={p.index} value={String(p.index)}>#{p.index + 1} · {p.from} → {p.to}</option>)}
                    </select>}
                </label>
                <label>{t(lang, 'lease.billing.csv.invoiceDate', 'تاريخ الفاتورة')}<input type="date" required max={today} value={form.invoiceDate || today} onChange={(e) => setForm({...form, invoiceDate: e.target.value})} /></label>
                <label>{t(lang, 'lease.billing.csv.adjustment', 'تسوية')}<input type="number" step="any" value={form.adjustment ?? ''} onChange={(e) => setForm({...form, adjustment: e.target.value})} /><small className="hint">{t(lang, 'lease.billing.adjustmentHint', 'مبلغ موجب يضاف أو سالب يخصم من الفاتورة.')}</small></label>
                <label>{t(lang, 'lease.billing.adjustmentNote', 'بيان التسوية')}<input maxLength={300} value={form.adjustmentNote || ''} onChange={(e) => setForm({...form, adjustmentNote: e.target.value})} /></label>
              </div>
              <p className="hint">{t(lang, 'lease.billing.computeHint', 'تُحسب قيمة الإيجار والاستخدام والتجاوز من شروط العقد ودفتر الرحلات عند الحفظ.')}</p>
            </div>
            <div className="lease-form-section"><h3>{t(lang, 'lease.billing.evidenceSection', 'الدليل والملاحظات')}</h3><div className="formgrid">
              <label>{t(lang, 'lease.billing.evidence', 'دليل الفاتورة المنشور — مطلوب للاعتماد')}<select multiple value={form.evidenceVersionIds || []} onChange={(e) => setForm({...form, evidenceVersionIds: Array.from(e.target.selectedOptions).map((o) => o.value)})}>{(data?.evidence || []).map((v: any) => <option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select><small className="hint">{t(lang, 'lease.billing.evidenceHint', 'كما في بقية السجلات المتحكمة: لا اعتماد بلا دليل منشور.')}</small></label>
              <label className="cert-notes">{t(lang, 'p48065634', 'ملاحظات')}<textarea rows={3} maxLength={1000} value={form.note || ''} onChange={(e) => setForm({...form, note: e.target.value})} /></label>
            </div></div>
          </div>
        </fieldset>
        <div className="modalfoot"><button type="submit" className="primary" disabled={busy || !canSave}>{busy ? t(lang, 'p89312289', 'جارٍ الحفظ…') : t(lang, 'p32834635', 'حفظ المسودة')}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang, 'pb2f71776', 'إلغاء')}</button></div>
      </form>
    </section></div>
  );
}

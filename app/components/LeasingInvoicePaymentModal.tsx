'use client';

import {t, type Lang} from '../../lib/i18n';
import {X} from 'lucide-react';
import {leasePaymentMethods} from '../../lib/lease-view';

export function LeasingInvoicePaymentModal({lang, busy, form, setForm, onSave, onClose}: {
  lang: Lang; busy: boolean; form: any; setForm: (f: any) => void;
  onSave: (f: any) => void | Promise<void>; onClose: () => void;
}) {
  if (!form) return null;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={t(lang, 'lease.billing.recordPayment', 'تسجيل دفعة إيجار')}>
      <div className="sectionhead"><h2>{t(lang, 'lease.billing.recordPayment', 'تسجيل دفعة إيجار')}</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang, 'p2862158d', 'إغلاق')}><X /></button></div>
      <form onSubmit={async (e) => { e.preventDefault(); await onSave(form); }}>
        <fieldset className="formfieldset" disabled={busy}>
          <div className="lease-form-body">
            <div className="lease-form-section"><h3>{form.invoiceCode} — {t(lang, 'lease.billing.paymentDetails', 'بيانات الدفعة')}</h3>
              <div className="programmeta">
                <div><small>{t(lang, 'lease.billing.csv.total', 'الإجمالي')}</small><strong>{Number(form.total || 0).toLocaleString('en-US', {maximumFractionDigits: 2})}</strong></div>
                <div><small>{t(lang, 'lease.billing.csv.paid', 'المدفوع')}</small><strong>{Number(form.paid || 0).toLocaleString('en-US', {maximumFractionDigits: 2})}</strong></div>
                <div><small>{t(lang, 'lease.billing.csv.balance', 'المتبقي')}</small><strong>{Number(form.balance || 0).toLocaleString('en-US', {maximumFractionDigits: 2})} {form.currency}</strong></div>
              </div>
              <div className="formgrid">
                <label>{t(lang, 'lease.billing.paymentDate', 'تاريخ الدفعة')}<input type="date" required max={today} value={form.date || today} onChange={(e) => setForm({...form, date: e.target.value})} /></label>
                <label>{t(lang, 'lease.billing.paymentAmount', 'مبلغ الدفعة')}<input type="number" required min={0.01} max={form.balance} step="any" value={form.amount || ''} onChange={(e) => setForm({...form, amount: e.target.value})} /></label>
                <label>{t(lang, 'lease.billing.paymentMethod', 'طريقة الدفع')}<select value={form.method || 'bank_transfer'} onChange={(e) => setForm({...form, method: e.target.value})}>{Object.entries(leasePaymentMethods).map(([k, v]) => <option key={k} value={k}>{t(lang, 'lease.paymentMethod.' + k, v)}</option>)}</select></label>
                <label>{t(lang, 'lease.billing.paymentReference', 'مرجع الدفعة')}<input required maxLength={100} value={form.reference || ''} onChange={(e) => setForm({...form, reference: e.target.value})} /></label>
                <label className="cert-notes">{t(lang, 'lease.billing.paymentNote', 'ملاحظة الدفعة')}<textarea rows={2} maxLength={300} value={form.note || ''} onChange={(e) => setForm({...form, note: e.target.value})} /></label>
              </div>
            </div>
          </div>
        </fieldset>
        <div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy ? t(lang, 'p89312289', 'جارٍ الحفظ…') : t(lang, 'lease.billing.savePayment', 'حفظ الدفعة')}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang, 'pb2f71776', 'إلغاء')}</button></div>
      </form>
    </section></div>
  );
}

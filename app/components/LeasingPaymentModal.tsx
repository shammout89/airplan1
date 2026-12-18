'use client';
import {t, tr, type Lang} from '../../lib/i18n';
import {X} from 'lucide-react';

export interface LeasingPaymentModalProps {
  lang: Lang;
  busy: boolean;
  form: any;
  setForm: (f: any) => void;
  onSave: (f: any) => void | Promise<void>;
  onClose: () => void;
}
export function LeasingPaymentModal({lang, busy, form, setForm, onSave, onClose}: LeasingPaymentModalProps) {
  if (!form) return null;
  return (
<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={t(lang,'lease.pay','تسجيل دفعة')}><div className="sectionhead"><h2>{t(lang,'lease.pay','تسجيل دفعة')}</h2><button type="button" className="iconbutton" aria-label={t(lang,'p705993e9','إغلاق')} disabled={busy} onClick={onClose}><X/></button></div>


   <form onSubmit={async(e)=>{e.preventDefault();await onSave(form)}}>


    <fieldset disabled={busy}>


     <div className="lease-form-section"><div className="formgrid">


      <label>{t(lang,'lease.claimed','المبلغ المطالب به')}<input readOnly value={form.claimed}/></label>


      <label>{t(lang,'lease.credited','الائتمان (المدفوع)')}<input type="number" min={0} step="any" value={form.credited} onChange={e=>setForm({...form,credited:e.target.value})}/></label>


     </div></div>


    </fieldset>


    <div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{t(lang,'p76bbdf87','حفظ المسودة')}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang,'pe776b020','إلغاء')}</button></div>


   </form>


  </section></div>
  );
}

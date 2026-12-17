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
<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true"><div className="sectionhead"><h2>{t(lang,'lease.pay','طھط³ط¬ظٹظ„ ط¯ظپط¹ط©')}</h2><button type="button" className="iconbutton" aria-label={t(lang,'p705993e9','إغلاق')} disabled={busy} onClick={onClose}><X/></button></div>


   <form onSubmit={async(e)=>{e.preventDefault();await onSave(form)}}>


    <fieldset disabled={busy}>


     <div className="lease-form-section"><div className="formgrid">


      <label>{t(lang,'lease.claimed','ط§ظ„ظ…ط¨ظ„ط؛ ط§ظ„ظ…ط·ط§ظ„ط¨ ط¨ظ‡')}<input readOnly value={form.claimed}/></label>


      <label>{t(lang,'lease.credited','ط§ظ„ط§ط¦طھظ…ط§ظ† (ط§ظ„ظ…ط¯ظپظˆط¹)')}<input type="number" min={0} step="any" value={form.credited} onChange={e=>setForm({...form,credited:e.target.value})}/></label>


     </div></div>


    </fieldset>


    <div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{t(lang,'p76bbdf87','ط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط©')}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang,'pe776b020','ط¥ظ„ط؛ط§ط،')}</button></div>


   </form>


  </section></div>
  );
}

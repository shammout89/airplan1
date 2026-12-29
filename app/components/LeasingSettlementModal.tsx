'use client';
import {t, type Lang} from '../../lib/i18n';
import {X} from 'lucide-react';
import {leaseSettlementCycles,leaseClaimTolerancePct,leaseReference} from '../../lib/lease-view';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};

export interface LeasingSettlementModalProps {
  lang: Lang;
  busy: boolean;
  canSave: boolean;
  form: any;
  setForm: (f: any) => void;
  settleContract: any;
  settlePeriod: any;
  todayISO: string;
  error: string | null;
  data: any;
  onSave: (f: any) => void | Promise<void>;
  onClose: () => void;
}
export function LeasingSettlementModal({lang, busy, canSave, form, setForm, settleContract, settlePeriod, todayISO, error, data, onSave, onClose}: LeasingSettlementModalProps) {
  if (!form) return null;
  return (
<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={t(lang, "p2a49b90c", "تسوية احتياطي الصيانة مع كشف المؤجر")}>
   <div className="sectionhead"><div><h2>{t(lang,"pa95e3764","كشف المؤجر — {a}",{a:settleContract?leaseReference(settleContract):'—'})}</h2><p>{settleContract?settleContract.data.lessor+t(lang, "p5d46dbb8", " · دورة ")+t(lang,'lease.cycle.'+(settleContract.data.settlementCycle||'monthly'),leaseSettlementCycles[settleContract.data.settlementCycle||'monthly']):'—'}{settlePeriod?t(lang, "pad9564d6", " · الفترة #")+(settlePeriod.index+1)+' ('+settlePeriod.label+')':''}</p></div><button type="button" className="iconbutton" aria-label={t(lang, "p5bf826c5", "إغلاق")} onClick={onClose}><X size={18}/></button></div>
   <form onSubmit={onSave}>
    <fieldset disabled={busy}>
     {error&&<div className="error" role="alert">{error}</div>}
     <div className="lease-form-section"><h3>{t(lang, "p87447ed7", "الفترة والمطالبة")}</h3><div className="formgrid">
      <label>{t(lang, "pd0312e58", "مرجع كشف المؤجر")}<input required maxLength={100} value={form.statementReference||''} onChange={e=>setForm({...form,statementReference:e.target.value})} placeholder={t(lang, "p47432a99", "رقم الكشف أو الفاتورة")}/></label>
      <label>{t(lang, "p47d4dce8", "تاريخ كشف المؤجر")}<input type="date" required min={settlePeriod?.from||''} max={todayISO} value={form.statementDate||''} onChange={e=>setForm({...form,statementDate:e.target.value})}/></label>
      <label>{t(lang, "p4d61f723", "المبلغ المطالب به في الكشف")}<input type="number" required min={0} step="any" value={form.claimed??''} onChange={e=>setForm({...form,claimed:e.target.value})}/></label>
      <label>{t(lang, "p76b24c79", "الائتمان المسجل من المؤجر")}<input type="number" min={0} step="any" value={form.credited??''} onChange={e=>setForm({...form,credited:e.target.value})} placeholder={t(lang, "p0e0beae4", "اتركه فارغًا قبل وصول الائتمان")}/></label>
      <label>{t(lang, "pede5fb98", "المستحق المحسوب من دفتر الرحلات")}<input readOnly value={settlePeriod?fmt(settlePeriod.accrued):'—'}/><small className="hint">{t(lang,"pec67cd6a","تُعلن المقارنة الفرق عند الاعتماد (سماحية {a}% أو وحدة).",{a:leaseClaimTolerancePct})}</small></label>
      <label>{t(lang, "p17d85a3e", "فترة التسوية")}<input readOnly value={settlePeriod?'#'+(settlePeriod.index+1)+' · '+settlePeriod.label:'—'}/><small className="hint">{t(lang, "pb372a0c2", "تُشتق من دورة العقد ولا تتغير بعد الحفظ؛ وتُسجل بعد نهاية الفترة فقط.")}</small></label>
     </div></div>
     <div className="lease-form-section"><h3>{t(lang, "p58f5d77a", "الدليل والملاحظات")}</h3><div className="formgrid">
      <label>{t(lang, "p7986b912", "كشف المؤجر المنشور — مطلوب للاعتماد")}<select multiple value={form.evidenceVersionIds||[]} onChange={e=>setForm({...form,evidenceVersionIds:Array.from(e.target.selectedOptions).map(o=>o.value)})}>{(data.evidence||[]).map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select><small className="hint">{t(lang, "pfce851f3", "كما في بقية السجلات المتحكمة: لا اعتماد بلا دليل منشور.")}</small></label>
      <label className="cert-notes">{t(lang, "p48065634", "ملاحظات")}<textarea rows={3} maxLength={1000} value={form.note||''} onChange={e=>setForm({...form,note:e.target.value})}/></label>
     </div></div>
    </fieldset>
    <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?t(lang, "p97f917e1", "جارٍ الحفظ…"):t(lang, "p76bbdf87", "حفظ المسودة")}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang, "pe776b020", "إلغاء")}</button></div>
   </form>
  </section></div>
  );
}

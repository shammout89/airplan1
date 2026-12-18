'use client';
import {t, tr, type Lang} from '../../lib/i18n';
import {Plus, X, Trash2} from 'lucide-react';
import {redeliveryDeductionCodes, redeliveryCreditCodes} from '../../lib/redelivery-settlement';

export interface LeasingRedeliveryModalProps {
  lang: Lang;
  busy: boolean;
  canSave: boolean;
  form: any;
  setForm: (f: any) => void;
  data: any;
  contracts: any[];
  status: (row: any) => any;
  onSave: (f: any) => void | Promise<void>;
  onClose: () => void;
}
export function LeasingRedeliveryModal({lang, busy, canSave, form, setForm, data, contracts, status, onSave, onClose}: LeasingRedeliveryModalProps) {
  if (!form) return null;
  const rdForm = form;
  const setRdForm = setForm;
  return (
    <div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true">
      <div className="sectionhead"><h2>{t(lang,'rd.new','تسوية إرجاع جديدة')}</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang,'p5bf826c5','إغلاق')}><X/></button></div>
      <form onSubmit={async(e)=>{e.preventDefault(); await onSave(rdForm);}}>
        <fieldset className="formfieldset" disabled={busy}>
          <div className="lease-form-body">
            <div className="lease-form-section"><h3>{t(lang,'cr.identity','المكون والطائرة')}</h3><div className="formgrid">
              <label>{t(lang,'cr.aircraft','الطائرة')}<select required value={rdForm.aircraftId} onChange={e=>setRdForm({...rdForm,aircraftId:e.target.value})}><option value="">{t(lang,'pbd1c8c01','اختر…')}</option>{data.aircraft.map((a:any)=><option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
              <label>{t(lang,'rd.contract','عقد الإيجار')}<select required value={rdForm.contractId} onChange={e=>{const c=contracts.find((r:any)=>r.id===e.target.value);const s=c?status(c):null;const v=s?.totals?.projectedAtRedelivery??s?.totals?.accrued;setRdForm({...rdForm,contractId:e.target.value,compensation:v!==null&&v!==undefined?String(v):rdForm.compensation})}}><option value="">{t(lang,'pbd1c8c01','اختر…')}</option>{(data.items||[]).filter((r:any)=>r.kind==='lease_contract').map((r:any)=><option key={r.id} value={r.id}>{r.code}</option>)}</select></label>
              <label>{t(lang,'rd.date','تاريخ الإرجاع')}<input type="date" required value={rdForm.redeliveryDate} onChange={e=>setRdForm({...rdForm,redeliveryDate:e.target.value})}/></label>
              <label>{t(lang,'rd.opening','رصيد افتتاحي')}<input type="number" min={0} step="any" value={rdForm.openingBalance} onChange={e=>setRdForm({...rdForm,openingBalance:e.target.value})}/></label>
              <p className="hint">{t(lang,'rd.compDerived','التعويض يُحسب تلقائيًا من العقد في تاريخ الإرجاع.')}</p>
            </div></div>
            <div className="lease-form-section"><h3>{t(lang,'rd.deductions','الخصومات')}</h3><div className="tablewrap"><table><thead><tr><th>{t(lang,'rd.type','النوع')}</th><th>{t(lang,'rd.desc','الوصف')}</th><th>{t(lang,'rd.amount','المبلغ')}</th><th></th></tr></thead><tbody>
              {(rdForm.deductions||[]).map((d:any,i:number)=><tr key={i}>
                <td><select value={d.code} onChange={e=>{const arr=[...rdForm.deductions];arr[i]={...arr[i],code:e.target.value};setRdForm({...rdForm,deductions:arr})}}>{Object.entries(redeliveryDeductionCodes).map(([k,v])=><option key={k} value={k}>{t(lang,'rd.deduction.'+k,v)}</option>)}</select></td>
                <td><input maxLength={200} value={d.description} onChange={e=>{const arr=[...rdForm.deductions];arr[i]={...arr[i],description:e.target.value};setRdForm({...rdForm,deductions:arr})}}/></td>
                <td><input type="number" min={0} step="any" value={d.amount} onChange={e=>{const arr=[...rdForm.deductions];arr[i]={...arr[i],amount:e.target.value};setRdForm({...rdForm,deductions:arr})}}/></td>
                <td><button type="button" className="iconbutton" onClick={()=>setRdForm({...rdForm,deductions:rdForm.deductions.filter((_:any,j:number)=>j!==i)})}><Trash2 size={15}/></button></td>
              </tr>)}
            </tbody></table></div>
            <button type="button" className="secondary" onClick={()=>setRdForm({...rdForm,deductions:[...(rdForm.deductions||[]),{code:'other',description:'',amount:''}]})}><Plus size={15}/> {t(lang,'rd.addDeduction','إضافة خصم')}</button>
            </div>
            <div className="lease-form-section"><h3>{t(lang,'rd.credits','الاعتمادات')}</h3><div className="tablewrap"><table><thead><tr><th>{t(lang,'rd.type','النوع')}</th><th>{t(lang,'rd.desc','الوصف')}</th><th>{t(lang,'rd.amount','المبلغ')}</th><th></th></tr></thead><tbody>
              {(rdForm.credits||[]).map((cr:any,i:number)=><tr key={i}>
                <td><select value={cr.code} onChange={e=>{const arr=[...rdForm.credits];arr[i]={...arr[i],code:e.target.value};setRdForm({...rdForm,credits:arr})}}>{Object.entries(redeliveryCreditCodes).map(([k,v])=><option key={k} value={k}>{t(lang,'rd.credit.'+k,v)}</option>)}</select></td>
                <td><input maxLength={200} value={cr.description} onChange={e=>{const arr=[...rdForm.credits];arr[i]={...arr[i],description:e.target.value};setRdForm({...rdForm,credits:arr})}}/></td>
                <td><input type="number" min={0} step="any" value={cr.amount} onChange={e=>{const arr=[...rdForm.credits];arr[i]={...arr[i],amount:e.target.value};setRdForm({...rdForm,credits:arr})}}/></td>
                <td><button type="button" className="iconbutton" onClick={()=>setRdForm({...rdForm,credits:rdForm.credits.filter((_:any,j:number)=>j!==i)})}><Trash2 size={15}/></button></td>
              </tr>)}
            </tbody></table></div>
            <button type="button" className="secondary" onClick={()=>setRdForm({...rdForm,credits:[...(rdForm.credits||[]),{code:'other',description:'',amount:''}]})}><Plus size={15}/> {t(lang,'rd.addCredit','إضافة اعتماد')}</button>
            </div>
            <div className="lease-form-section"><h3>{t(lang,'cr.notes','ملاحظات')}</h3><div className="formgrid"><label className="cert-notes">{t(lang,'p48065634','ملاحظات')}<textarea rows={3} maxLength={2000} value={rdForm.notes} onChange={e=>setRdForm({...rdForm,notes:e.target.value})}/></label></div></div>
          </div>
        </fieldset>
        <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?t(lang,'p97f917e1','جارٍ الحفظ…'):t(lang,'p76bbdf87','حفظ المسودة')}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang,'pe776b020','إلغاء')}</button></div>
      </form>
    </section></div>
  );
}

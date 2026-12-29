'use client';
import {t, type Lang} from '../../lib/i18n';
import {Plus, X, Trash2} from 'lucide-react';
import {leaseReference} from '../../lib/lease-view';

export interface LeasingReserveModalProps {
  lang: Lang;
  busy: boolean;
  canSave: boolean;
  form: any;
  setForm: (f: any) => void;
  data: any;
  planningComponents: any[];
  contracts: any[];
  onSave: (f: any) => void | Promise<void>;
  onClose: () => void;
}
export function LeasingReserveModal({lang, busy, canSave, form, setForm, data, planningComponents, contracts, onSave, onClose}: LeasingReserveModalProps) {
  if (!form) return null;
  const crForm = form;
  const setCrForm = setForm;
  return (
    <div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={crForm.id?t(lang,'cr.edit','تعديل احتياطي المكون'):t(lang,'cr.new','احتياطي مكون جديد')}>
      <div className="sectionhead"><h2>{crForm.id?t(lang,'cr.edit','تعديل احتياطي المكون'):t(lang,'cr.new','احتياطي مكون جديد')}</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang,'p5bf826c5','إغلاق')}><X/></button></div>
      <form onSubmit={async (e) => { e.preventDefault(); await onSave(crForm); }}>
        <fieldset className="formfieldset" disabled={busy}>
          <div className="lease-form-body">
            <div className="lease-form-section"><h3>{t(lang,'cr.identity','المكون والطائرة')}</h3><div className="formgrid">
              <label>{t(lang,'cr.aircraft','الطائرة')}<select required value={crForm.aircraftId} onChange={e=>setCrForm({...crForm,aircraftId:e.target.value,componentId:'',contractId:''})}><option value="">{t(lang,'pbd1c8c01','اختر…')}</option>{(data.aircraft||[]).filter((a:any)=>a?.data?.profileStatus==='verified').map((a:any)=><option key={a.id} value={a.id}>{a.data.name}{a.data?.model?' · '+a.data.model:''}</option>)}</select></label>
              <label>{t(lang,'cr.contract','عقد الإيجار المرتبط (اختياري)')}<select value={crForm.contractId||''} onChange={e=>setCrForm({...crForm,contractId:e.target.value})}><option value="">{t(lang,'cr.noContract','بدون ربط بعقد')}</option>{contracts.filter((c:any)=>c.state==='approved'&&(!crForm.aircraftId||c.data?.aircraftId===crForm.aircraftId)).map((c:any)=><option key={c.id} value={c.id}>{leaseReference(c)}</option>)}</select></label>
              <label>{t(lang,'cr.component','المكوّن')}<select value={crForm.componentId||''} onChange={e=>{const comp=planningComponents.find((c:any)=>c.id===e.target.value);setCrForm({...crForm,componentId:e.target.value,name:comp?comp.data?.name||crForm.name:crForm.name})}}><option value="">{t(lang,'pbd1c8c01','اختر… (اختياري)')}</option>{planningComponents.filter((c:any)=>!crForm.aircraftId||(c.data?.installation?.aircraftId===crForm.aircraftId)).map((c:any)=><option key={c.id} value={c.id}>{c.code} — {c.data?.name}</option>)}</select></label>
              <label>{t(lang,'cr.type','النوع')}<select value={crForm.componentType} onChange={e=>setCrForm({...crForm,componentType:e.target.value})}><option value="engine">{t(lang,'cr.type.engine','محرك')}</option><option value="apu">{t(lang,'cr.type.apu','APU')}</option><option value="landing_gear">{t(lang,'cr.type.landing_gear',' معدات الهبوط')}</option></select></label>
              <label>{t(lang,'cr.name','الاسم')}<input required maxLength={150} value={crForm.name} onChange={e=>setCrForm({...crForm,name:e.target.value})}/></label>
              <label>{t(lang,'cr.reference','المرجع')}<input maxLength={100} value={crForm.reference} onChange={e=>setCrForm({...crForm,reference:e.target.value})}/></label>
              <label>{t(lang,'cr.accrualStart','بداية التراكم')}<input type="date" required value={crForm.accrualStart} onChange={e=>setCrForm({...crForm,accrualStart:e.target.value})}/></label>
            </div></div>
            <div className="lease-form-section"><h3>{t(lang,'cr.limits','الحدود')}</h3><div className="formgrid">
              <label>{t(lang,'cr.limitHours','حد الساعات')}<input type="number" min={1} step="any" value={crForm.limits.hours} onChange={e=>setCrForm({...crForm,limits:{...crForm.limits,hours:e.target.value}})}/></label>
              <label>{t(lang,'cr.limitCycles','حد الدورات')}<input type="number" min={1} step="any" value={crForm.limits.cycles} onChange={e=>setCrForm({...crForm,limits:{...crForm.limits,cycles:e.target.value}})}/></label>
              <label>{t(lang,'cr.consumedHours','الساعات المستهلكة')}<input type="number" min={0} step="any" value={crForm.consumedHours} onChange={e=>setCrForm({...crForm,consumedHours:e.target.value})}/></label>
              <label>{t(lang,'cr.consumedCycles','الدورات المستهلكة')}<input type="number" min={0} step="any" value={crForm.consumedCycles} onChange={e=>setCrForm({...crForm,consumedCycles:e.target.value})}/></label>
              <label>{t(lang,'cr.expiry','تاريخ الانتهاء')}<input type="date" value={crForm.limits.expiryDate} onChange={e=>setCrForm({...crForm,limits:{...crForm.limits,expiryDate:e.target.value}})}/></label>
            </div></div>
            <div className="lease-form-section"><h3>{t(lang,'cr.reserves','البنود')}</h3><div className="tablewrap"><table><thead><tr><th>{t(lang,'p9c64331d','الرمز')}</th><th>{t(lang,'pb92d8199','الأساس')}</th><th>{t(lang,'p21abcc01','المعدل')}</th><th>{t(lang,'pf47e8bd9','السقف')}</th><th>{t(lang,'p4dc348ae','افتتاحي')}</th><th></th></tr></thead><tbody>
              {crForm.reserves.map((r:any,i:number)=><tr key={i}>
                <td><input required maxLength={60} value={r.code} onChange={e=>{const rr=[...crForm.reserves];rr[i]={...rr[i],code:e.target.value.toUpperCase()};setCrForm({...crForm,reserves:rr})}}/></td>
                <td><select value={r.basis} onChange={e=>{const rr=[...crForm.reserves];rr[i]={...rr[i],basis:e.target.value};setCrForm({...crForm,reserves:rr})}}>{Object.entries({flight_hour:'FH',flight_cycle:'FC',calendar_month:t(lang,'cr.basis.month','شهر')}).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></td>
                <td><input type="number" required min={0} step="any" value={r.rate} onChange={e=>{const rr=[...crForm.reserves];rr[i]={...rr[i],rate:e.target.value};setCrForm({...crForm,reserves:rr})}}/></td>
                <td><input type="number" min={0} step="any" value={r.cap} onChange={e=>{const rr=[...crForm.reserves];rr[i]={...rr[i],cap:e.target.value};setCrForm({...crForm,reserves:rr})}}/></td>
                <td><input type="number" min={0} step="any" value={r.openingBalance} onChange={e=>{const rr=[...crForm.reserves];rr[i]={...rr[i],openingBalance:e.target.value};setCrForm({...crForm,reserves:rr})}}/></td>
                <td>{crForm.reserves.length>1&&<button type="button" className="iconbutton" onClick={()=>setCrForm({...crForm,reserves:crForm.reserves.filter((_:any,j:number)=>j!==i)})}><Trash2 size={15}/></button>}</td>
              </tr>)}
            </tbody></table></div>
            {crForm.reserves.length<12&&<button type="button" className="secondary" onClick={()=>setCrForm({...crForm,reserves:[...crForm.reserves,{code:'',basis:'flight_hour',rate:'',cap:'',openingBalance:''}]})}><Plus size={15}/> {t(lang,'cr.addReserve','إضافة بند')}</button>}
            </div>
            <div className="lease-form-section"><h3>{t(lang,'cr.evidenceSection','الدليل والملاحظات')}</h3><div className="formgrid"><label>{t(lang,'cr.evidence','دليل احتياطي المكون المنشور — مطلوب للاعتماد')}<select multiple value={crForm.evidenceVersionIds||[]} onChange={e=>setCrForm({...crForm,evidenceVersionIds:Array.from(e.target.selectedOptions).map(o=>o.value)})}>{(data.evidence||[]).map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}</select><small className="hint">{t(lang,'cr.evidenceHint','كما في بقية السجلات المتحكمة: لا اعتماد بلا دليل منشور.')}</small></label><label className="cert-notes">{t(lang,'p48065634','ملاحظات')}<textarea rows={3} maxLength={2000} value={crForm.notes||''} onChange={e=>setCrForm({...crForm,notes:e.target.value})}/></label></div></div>
          </div>
        </fieldset>
        <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?t(lang,'p97f917e1','جارٍ الحفظ…'):t(lang,'p76bbdf87','حفظ المسودة')}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang,'pe776b020','إلغاء')}</button></div>
      </form>
    </section></div>
  );
}

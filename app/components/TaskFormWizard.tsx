'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useState} from 'react';
import {ChevronLeft,ChevronRight,Check,Lock} from 'lucide-react';
import AircraftDateInput from './AircraftDateInput';
import ProgramDefinitionPicker from './ProgramDefinitionPicker';
import CustomFields from './CustomFields';
import {aircraftPlanningReady} from '../../lib/aircraft';
import {describeLimit} from '../../lib/program';

const states=(lang:unknown):unknown=>({open:t(lang,"p85e181e2","مفتوح"),closed:t(lang,"pa75eb986","مغلق — تسجيل تجريبي")});

/**
 * TaskFormWizard (Recommendation 6): splits the long single-form task modal into 3 steps.
 *   Step 1 — الهوية:     aircraft + program version + program task picker + name + reference
 *   Step 2 — الحدود:     FH + FC + date + status
 *   Step 3 — التفاصيل:   administrative note + custom fields
 *
 * The wizard produces the same `form` state as the previous flat form, so the parent's
 * save() handler works unchanged. Step navigation preserves all entered values.
 * A progress indicator at the top shows the current step and lets the user jump back.
 */
export default function TaskFormWizard({
 form,setForm,modal,aircraft,programs,fields,layoutOrder,can,
 readOnlyName,readOnlyCounters,onActivateAircraft,saving,formError
}:unknown){
 const {lang}=useLanguage();
 const [step,setStep]=useState(1);
 const total=3;
 const order=(key:string)=>{const o=layoutOrder||[];const i=o.indexOf(key);return i<0?1000:i};
 const change=(key:string,value:unknown)=>setForm({...form,[key]:value});
 const input=(key:string,label:string,type='text',required=false,extra:unknown={})=><label key={key} style={{order:order(key)}}>{label}{type==='date'?<AircraftDateInput aria-label={label} allowFuture required={required} value={form[key]??''} onChange={(v:string)=>change(key,v)} {...extra}/>:<input type={type} required={required} min={type==='number'?0:undefined} step={key==='cycles'?1:'any'} value={form[key]??''} readOnly={extra.readOnly} onChange={e=>change(key,e.target.value)}/>}</label>;

 // Step 1 validation: must have an aircraft selected to proceed
 const step1Valid=!!form.aircraftId;
 // Step 2 validation: at least one limit or status
 const step2Valid=form.status==='open'||form.hours||form.cycles||form.date;

 const canProceed=step===1?step1Valid:step===2?true:true;

 return <div className="task-wizard">
  {/* Progress indicator */}
  <div className="wizard-progress" role="tablist" aria-label={t(lang,"pc1848d60","خطوات النموذج")}>
   {[1,2,3].map(n=>{
    const labels=(lang:unknown):unknown=>([t(lang,"pa4c4fed3","الهوية"),t(lang,"p64c11d68","الحدود"),t(lang,"pb2959a33","التفاصيل")]);
    const done=n<step;
    const active=n===step;
    return <button key={n} type="button" role="tab" aria-selected={active} className={'wizard-step-dot'+(active?' active':'')+(done?' done':'')} onClick={()=>{if(n<step)setStep(n)}}>
     <span className="wizard-step-num">{done?<Check size={14}/>:n}</span>
     <span className="wizard-step-label">{labels(lang)[n-1]}</span>
    </button>;
   })}
  </div>

  {/* Step content */}
  <div className="wizard-body">
   {step===1&&<div className="wizard-step-content">
    <div className="programlinkfield">
     <div className="formgrid">
      <label>{t(lang,"pbd1c8c01","الطائرة")}<select required value={form.aircraftId||''} onChange={e=>setForm({...form,aircraftId:e.target.value,programRevisionId:'',programTaskCode:'',programSnapshot:undefined})}><option value="">{t(lang,"p8f90a9f0","اختر الطائرة")}</option>{aircraft.filter((a:unknown)=>aircraftPlanningReady(a.data)||a.id===form.aircraftId).map((a:unknown)=><option key={a.id} value={a.id} disabled={!aircraftPlanningReady(a.data)}>{a.data.name}{aircraftPlanningReady(a.data)?'':t(lang,"p587fc7d4"," — تحتاج تحقق")}</option>)}</select></label>
      <label>{t(lang,"p2fdbf4e1","إصدار برنامج الصيانة")}<select value={form.programRevisionId||''} onChange={e=>setForm({...form,programRevisionId:e.target.value,programTaskCode:'',programSnapshot:undefined})}><option value="">{form.aircraftId?t(lang,"p885b7b1b","مهمة مستقلة — دون ربط برنامج"):t(lang,"p7977b821","مهمة مستقلة — اختر الطائرة أولًا")}</option>{programs.filter((p:unknown)=>(p.state==='approved'||p.id===form.programRevisionId)&&p.data.aircraftIds.includes(form.aircraftId)).map((p:unknown)=><option key={p.id} value={p.id}>{p.code} / Rev {p.revision}{p.state==='superseded'?t(lang,"p355eb0f3"," — سابق"):''}</option>)}</select></label>
      {form.programRevisionId&&<div className="task-picker-full"><ProgramDefinitionPicker programId={form.programRevisionId} aircraftId={form.aircraftId} value={form.programTaskCode} onChange={(t:unknown)=>setForm({...form,programTaskCode:t?.code||'',name:t?.title||form.name,reference:t?.reference||form.reference})}/></div>}
     </div>
     <p className="hint">{t(lang,"p675ec3ba","اختر الطائرة أولًا؛ تظهر الإصدارات المعتمدة المنطبقة عليها أعلاه. تُحفظ نسخة مرجعية مع المهمة، وتُدخل تفاصيل المهمة وحدود استحقاقها في الخطوة التالية.")}</p>
     {(()=>{const p=programs.find((p:unknown)=>p.id===form.programRevisionId);const t=p?.data.tasks.find((t:unknown)=>t.code===form.programTaskCode);return t?<p className="hint">{t(lang,"p25af91ec","الفحص الأول: {a} · التكرار: {b}",{a:describeLimit(t.first),b:describeLimit(t.repeat)})}</p>:null})()}
    </div>
    <div className="formgrid">
     {input('name',t(lang,"p2879b042","اسم المهمة"),'text',true)}
     {input('reference',t(lang,"p5f2856ca","مرجع المهمة / MPD"),'text',false,{readOnly:readOnlyName})}
    </div>
    {!step1Valid&&<p className="hint error-text" role="alert">{t(lang,"p37315ef9","اختر طائرة للمتابعة.")}</p>}
   </div>}

   {step===2&&<div className="wizard-step-content">
     {form.schedule&&<div className="notice" role="status">{t(lang,"p05b3e3df","هذه مهمة آلية محفوظة. استخدم «الاستحقاق والتنفيذ»؛ الحدود لا تقبل التعديل المباشر.")}</div>}
     <div className="formgrid">
      {input('date',t(lang,"p928b6aa9","حد الاستحقاق بالتاريخ"),'date',false)}
      {input('hours',t(lang,"p9f59691e","حد إجمالي الساعات FH"),'number',false,{readOnly:readOnlyCounters})}
      {input('cycles',t(lang,"p18fc4c14","حد إجمالي الدورات FC"),'number',false,{readOnly:readOnlyCounters})}
      <label style={{order:order('status')}}>{t(lang,"pd6370401","الحالة")}<select value={form.status||'open'} onChange={e=>change('status',e.target.value)}><option value="open">{t(lang,"p85e181e2","مفتوح")}</option><option disabled value="closed">{t(lang,"pa75eb986","مغلق — تسجيل تجريبي")}</option></select></label>
     </div>
     <p className="hint">{t(lang,"p8b26c8cf","هذه حدود يدوية مطلقة. لتفعيل التكرار افتح «الاستحقاق والتنفيذ» وهيئ الحساب الآلي.")}</p>
     {readOnlyCounters&&<p className="hint"><Lock size={11} style={{display:'inline',verticalAlign:'-1px'}}/> {t(lang,"p23cb3ad1","الحدود مقفلة لأن المهمة آلية أو مرتبطة برصيد محفوظ.")}</p>}
   </div>}

   {step===3&&<div className="wizard-step-content">
    <label className="task-form-full" style={{order:1001}}>{t(lang,"p437d2a5a","ملاحظة إدارية اختيارية")}<textarea maxLength={2000} value={form.administrativeNote||''} onChange={e=>change('administrativeNote',e.target.value)}/></label>
    <CustomFields allowIncomplete={false} fields={fields} entity="task" data={form} onChange={setForm} order={layoutOrder} previous={undefined}/>
    {formError&&<div className="aircraft-save-error" role="alert"><strong>{t(lang,"p13adc6aa","تعذّر حفظ المهمة")}</strong><p>{formError}</p></div>}
   </div>}
  </div>

  {/* Navigation */}
  <div className="wizard-nav">
   {step>1&&<button type="button" className="secondary" onClick={()=>setStep(step-1)}><ChevronRight size={14}/> {t(lang,"pf533ebab","السابق")}</button>}
   <span className="wizard-step-counter">{t(lang,"p05f5311c","خطوة {a} من {b}",{a:step,b:total})}</span>
   {step<total?(
     <button type="button" className="primary" disabled={!canProceed} onClick={()=>setStep(step+1)}>{t(lang,"p2fa61978","التالي")} <ChevronLeft size={14}/></button>
   ):(<button type="submit" className="primary" disabled={saving}>{saving?t(lang,"p97f917e1","جارٍ الحفظ…"):t(lang,"p15e3b1e5","حفظ البيانات")}</button>)}
  </div>
 </div>;
 }

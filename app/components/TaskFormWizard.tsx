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

const states:any={open:'مفتوح',closed:'مغلق — تسجيل تجريبي'};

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
}:any){
 const {lang}=useLanguage();
 const [step,setStep]=useState(1);
 const total=3;
 const order=(key:string)=>{const o=layoutOrder||[];const i=o.indexOf(key);return i<0?1000:i};
 const change=(key:string,value:any)=>setForm({...form,[key]:value});
 const input=(key:string,label:string,type='text',required=false,extra:any={})=><label key={key} style={{order:order(key)}}>{label}{type==='date'?<AircraftDateInput aria-label={label} allowFuture required={required} value={form[key]??''} onChange={(v:string)=>change(key,v)} {...extra}/>:<input type={type} required={required} min={type==='number'?0:undefined} step={key==='cycles'?1:'any'} value={form[key]??''} readOnly={extra.readOnly} onChange={e=>change(key,e.target.value)}/>}</label>;

 // Step 1 validation: must have an aircraft selected to proceed
 const step1Valid=!!form.aircraftId;
 // Step 2 validation: at least one limit or status
 const step2Valid=form.status==='open'||form.hours||form.cycles||form.date;

 const canProceed=step===1?step1Valid:step===2?true:true;

 return <div className="task-wizard">
  {/* Progress indicator */}
  <div className="wizard-progress" role="tablist" aria-label="خطوات النموذج">
   {[1,2,3].map(n=>{
    const labels=['الهوية','الحدود','التفاصيل'];
    const done=n<step;
    const active=n===step;
    return <button key={n} type="button" role="tab" aria-selected={active} className={'wizard-step-dot'+(active?' active':'')+(done?' done':'')} onClick={()=>{if(n<step)setStep(n)}}>
     <span className="wizard-step-num">{done?<Check size={14}/>:n}</span>
     <span className="wizard-step-label">{labels[n-1]}</span>
    </button>;
   })}
  </div>

  {/* Step content */}
  <div className="wizard-body">
   {step===1&&<div className="wizard-step-content">
    <div className="programlinkfield">
     <div className="formgrid">
      <label>الطائرة<select required value={form.aircraftId||''} onChange={e=>setForm({...form,aircraftId:e.target.value,programRevisionId:'',programTaskCode:'',programSnapshot:undefined})}><option value="">اختر الطائرة</option>{aircraft.filter((a:any)=>aircraftPlanningReady(a.data)||a.id===form.aircraftId).map((a:any)=><option key={a.id} value={a.id} disabled={!aircraftPlanningReady(a.data)}>{a.data.name}{aircraftPlanningReady(a.data)?'':' — تحتاج تحقق'}</option>)}</select></label>
      <label>إصدار برنامج الصيانة<select value={form.programRevisionId||''} onChange={e=>setForm({...form,programRevisionId:e.target.value,programTaskCode:'',programSnapshot:undefined})}><option value="">{form.aircraftId?'مهمة مستقلة — دون ربط برنامج':'مهمة مستقلة — اختر الطائرة أولًا'}</option>{programs.filter((p:any)=>(p.state==='approved'||p.id===form.programRevisionId)&&p.data.aircraftIds.includes(form.aircraftId)).map((p:any)=><option key={p.id} value={p.id}>{p.code} / Rev {p.revision}{p.state==='superseded'?' — سابق':''}</option>)}</select></label>
      {form.programRevisionId&&<div className="task-picker-full"><ProgramDefinitionPicker programId={form.programRevisionId} aircraftId={form.aircraftId} value={form.programTaskCode} onChange={(t:any)=>setForm({...form,programTaskCode:t?.code||'',name:t?.title||form.name,reference:t?.reference||form.reference})}/></div>}
     </div>
     <p className="hint">اختر الطائرة أولًا؛ تظهر الإصدارات المعتمدة المنطبقة عليها أعلاه. تُحفظ نسخة مرجعية مع المهمة، وتُدخل تفاصيل المهمة وحدود استحقاقها في الخطوة التالية.</p>
     {(()=>{const p=programs.find((p:any)=>p.id===form.programRevisionId);const t=p?.data.tasks.find((t:any)=>t.code===form.programTaskCode);return t?<p className="hint">الفحص الأول: {describeLimit(t.first)} · التكرار: {describeLimit(t.repeat)}</p>:null})()}
    </div>
    <div className="formgrid">
     {input('name','اسم المهمة','text',true)}
     {input('reference','مرجع المهمة / MPD','text',false,{readOnly:readOnlyName})}
    </div>
    {!step1Valid&&<p className="hint error-text" role="alert">اختر طائرة للمتابعة.</p>}
   </div>}

   {step===2&&<div className="wizard-step-content">
     {form.schedule&&<div className="notice" role="status">هذه مهمة آلية محفوظة. استخدم «الاستحقاق والتنفيذ»؛ الحدود لا تقبل التعديل المباشر.</div>}
     <div className="formgrid">
      {input('date','حد الاستحقاق بالتاريخ','date',false)}
      {input('hours','حد إجمالي الساعات FH','number',false,{readOnly:readOnlyCounters})}
      {input('cycles','حد إجمالي الدورات FC','number',false,{readOnly:readOnlyCounters})}
      <label style={{order:order('status')}}>الحالة<select value={form.status||'open'} onChange={e=>change('status',e.target.value)}><option value="open">مفتوح</option><option disabled value="closed">مغلق — تسجيل تجريبي</option></select></label>
     </div>
     <p className="hint">هذه حدود يدوية مطلقة. لتفعيل التكرار افتح «الاستحقاق والتنفيذ» وهيئ الحساب الآلي.</p>
     {readOnlyCounters&&<p className="hint"><Lock size={11} style={{display:'inline',verticalAlign:'-1px'}}/> الحدود مقفلة لأن المهمة آلية أو مرتبطة برصيد محفوظ.</p>}
   </div>}

   {step===3&&<div className="wizard-step-content">
    <label className="task-form-full" style={{order:1001}}>ملاحظة إدارية اختيارية<textarea maxLength={2000} value={form.administrativeNote||''} onChange={e=>change('administrativeNote',e.target.value)}/></label>
    <CustomFields allowIncomplete={false} fields={fields} entity="task" data={form} onChange={setForm} order={layoutOrder} previous={undefined}/>
    {formError&&<div className="aircraft-save-error" role="alert"><strong>تعذّر حفظ المهمة</strong><p>{formError}</p></div>}
   </div>}
  </div>

  {/* Navigation */}
  <div className="wizard-nav">
   {step>1&&<button type="button" className="secondary" onClick={()=>setStep(step-1)}><ChevronRight size={14}/> السابق</button>}
   <span className="wizard-step-counter">خطوة {step} من {total}</span>
   {step<total?(
     <button type="button" className="primary" disabled={!canProceed} onClick={()=>setStep(step+1)}>التالي <ChevronLeft size={14}/></button>
   ):(<button type="submit" className="primary" disabled={saving}>{saving?'جارٍ الحفظ…':'حفظ البيانات'}</button>)}
  </div>
 </div>;
 }

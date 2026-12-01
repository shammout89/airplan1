'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useState,useMemo} from 'react';
import {X,ChevronLeft,ChevronRight,Check,AlertTriangle,Lock,FileText} from 'lucide-react';
import DocumentReferenceField from './DocumentReferenceField';
import {COLORS} from '../../lib/design-tokens';

/**
 * AssemblyWizard: 3-step guided assembly configuration form.
 * Matches TRAX/AMOS/Ramco/Ultramain pattern for build-up/break-down.
 *
 * Step 1 — العملية والمكوّن: select operation + component (with status preview)
 * Step 2 — الهدف والموضع: select parent assembly + position (structured, shows availability)
 *          For detach: select after-condition + location
 * Step 3 — المرجع والأدلة: reference (DocumentReferenceField) + evidence + LLP warning + confirm
 */
export default function AssemblyWizard({
 data,form,setForm,onSave,onClose,busy,error,modal
}:{data:any;form:any;setForm:(v:any)=>void;onSave:(e:any)=>void;onClose:()=>void;busy:boolean;error:string;modal:any}){
 const [step,setStep]=useState(1);
 const total=3;
 const isEdit=!!modal?.id;

 // Find selected component and parent
 const selectedComponent=data.components.find((c:any)=>c.id===form.componentId);
 const selectedParent=data.components.find((c:any)=>c.id===form.parentId);

 // Occupied positions in the selected parent
 const occupiedPositions=useMemo(():Set<string>=>{
  if(!form.parentId)return new Set<string>();
  return new Set<string>(data.components
   .filter((c:any)=>c.data.assembly?.parentId===form.parentId&&c.id!==form.componentId)
   .map((c:any)=>String(c.data.assembly.position)));
 },[form.parentId,form.componentId,data.components]);

 // Standard positions (used by international systems for engine modules)
 const standardPositions=['POS 1','POS 2','POS 3','POS 4','POS 5','POS 6','BUTT 1','BUTT 2'];

 // Component status preview
 const componentStatus=selectedComponent?(()=>{
  if(selectedComponent.error)return{label:'خطأ في العمر',color:COLORS.danger};
  if(selectedComponent.data.condition==='scrapped')return{label:'مستبعد',color:COLORS.danger};
  if(selectedComponent.data.condition==='quarantine')return{label:'حجر',color:COLORS.warning};
  if(selectedComponent.data.condition==='suspected')return{label:'مشتبه به',color:COLORS.warning};
  if(selectedComponent.life?.status==='expired')return{label:'منتهي العمر',color:COLORS.danger};
  if(selectedComponent.data.category==='LLP'&&selectedComponent.life?.limitsKnown){
   const leftH=selectedComponent.life.leftHours,leftC=selectedComponent.life.leftCycles;
   const minLeft=Math.min(...[leftH,leftC].filter(v=>v!==null).map(v=>Number(v)));
   const limitH=Number(selectedComponent.data.limitHours)||Infinity,limitC=Number(selectedComponent.data.limitCycles)||Infinity;
   const pct=Math.min(...[leftH/limitH*100,leftC/limitC*100].filter(v=>Number.isFinite(v)));
   if(pct<=10)return{label:`LLP ⚠ ${pct.toFixed(0)}% متبقي`,color:COLORS.danger};
   if(pct<=20)return{label:`LLP ⚠ ${pct.toFixed(0)}% متبقي`,color:COLORS.warning};
   return{label:`LLP — ${pct.toFixed(0)}% متبقي`,color:COLORS.success};
  }
  return{label:'صالح',color:COLORS.success};
 })():null;

 // Parent counters display
 const parentCounters=selectedParent?(()=>{
  if(selectedParent.life)return{hours:selectedParent.life.hours,cycles:selectedParent.life.cycles};
  if(selectedParent.data.installation){
   const plane=data.aircraft.find((a:any)=>a.id===selectedParent.data.installation.aircraftId);
   return{hours:plane?.data.hours,cycles:plane?.data.cycles};
  }
  return null;
 })():null;

 // LLP warning for attach
 const llpWarning=form.operation==='attach'&&componentStatus&&componentStatus.color===COLORS.danger&&componentStatus.label.includes('منتهي');

 // Step validation
 const step1Valid=!!form.operation&&!!form.componentId;
 const step2Valid=form.operation==='detach'?!!form.afterCondition&&!!form.location:!!form.parentId&&!!form.position;
 const step3Valid=!!form.at&&!!form.recordType&&!!form.reference;

 const next=()=>{if(step<total&&((step===1&&step1Valid)||(step===2&&step2Valid)))setStep(step+1)};
 const prev=()=>{if(step>1)setStep(step-1)};

 const stepLabels=['العملية والمكوّن','الهدف والموضع','المرجع والتأكيد'];

 return <div className="overlay"><section className="modal assembly-wizard" role="dialog" aria-modal="true" aria-label="تكوين تجميعة">
  <div className="sectionhead"><h2>{isEdit?'تعديل':'تكوين'} تجميعة</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label="إغلاق"><X/></button></div>

  {/* Progress indicator */}
  <div className="wizard-progress">
   {[1,2,3].map(n=>{
    const done=n<step,active=n===step;
    return <button key={n} type="button" className={'wizard-step-dot'+(active?' active':'')+(done?' done':'')} onClick={()=>{if(n<step)setStep(n)}}>
     <span className="wizard-step-num">{done?<Check size={14}/>:n}</span>
     <span className="wizard-step-label">{stepLabels[n-1]}</span>
    </button>;
   })}
  </div>

  <form onSubmit={onSave}>
   <fieldset className="formfieldset" disabled={busy||isEdit}>

   {/* ─── Step 1: Operation + Component ─── */}
   {step===1&&<div className="wizard-step-content">
    <div className="formgrid">
     <label>الإجراء *<select required value={form.operation||''} onChange={e=>setForm({...form,operation:e.target.value})} disabled={isEdit}>
      <option value="">اختر…</option>
      <option value="attach">تركيب داخل تجميعة</option>
      <option value="detach">فك من تجميعة</option>
     </select></label>
     <label>المكوّن الفرعي *<select required value={form.componentId||''} onChange={e=>setForm({...form,componentId:e.target.value})} disabled={isEdit}>
      <option value="">اختر…</option>
      {data.components.map((r:any)=><option key={r.id} value={r.id}>{r.code} — {r.data.partNumber}/{r.data.serialNumber}</option>)}
     </select></label>
    </div>

    {/* Component status preview */}
    {selectedComponent&&<div className="assembly-status-preview" style={{borderColor:componentStatus?.color}}>
     <div className="assembly-status-header">
      <strong>{selectedComponent.code}</strong>
      <small>{selectedComponent.data.partNumber} / {selectedComponent.data.serialNumber}</small>
      <span className="badge" style={{background:componentStatus?.color+'22',color:componentStatus?.color}}>{componentStatus?.label}</span>
     </div>
     {selectedComponent.life&&!selectedComponent.error&&<div className="assembly-status-life">
      <span>TSN: {selectedComponent.life.hours} FH / {selectedComponent.life.cycles} FC</span>
      {selectedComponent.life.leftHours!==null&&<span>متبقي: {selectedComponent.life.leftHours} FH</span>}
      {selectedComponent.life.leftCycles!==null&&<span>متبقي: {selectedComponent.life.leftCycles} FC</span>}
      {selectedComponent.data.assembly&&<small className="hint">⚠ مركّب حالياً في: {data.components.find((p:any)=>p.id===selectedComponent.data.assembly.parentId)?.code} / {selectedComponent.data.assembly.position}</small>}
      {!selectedComponent.data.assembly&&!selectedComponent.data.installation&&<small className="hint">📍 {selectedComponent.data.location||'مخزن'}</small>}
     </div>}
     {llpWarning&&<div className="assembly-llp-warning"><AlertTriangle size={14}/> تحذير: هذا المكوّن منتهي العمر — لا يمكن تركيبه. حدّد حالة «حجر» أو «مستبعد» بدلاً من التركيب.</div>}
    </div>}

    {!step1Valid&&<p className="hint error-text" role="alert">اختر الإجراء والمكوّن للمتابعة.</p>}
   </div>}

   {/* ─── Step 2: Target + Position ─── */}
   {step===2&&<div className="wizard-step-content">
    {form.operation==='attach'?<>
     <div className="formgrid">
      <label>التجميعة الأم *<select required value={form.parentId||''} onChange={e=>setForm({...form,parentId:e.target.value,position:''})}>
       <option value="">اختر…</option>
       {data.components.filter((r:any)=>r.id!==form.componentId).map((r:any)=><option key={r.id} value={r.id}>{r.code} — {r.data.partNumber}/{r.data.serialNumber}</option>)}
      </select></label>
      <label>الموضع *<select required value={form.position||''} onChange={e=>setForm({...form,position:e.target.value})}>
       <option value="">اختر موضعاً متاحاً…</option>
       {standardPositions.map(pos=>{
        const occupied=occupiedPositions.has(pos);
        return <option key={pos} value={pos} disabled={occupied}>{pos}{occupied?' (مشغول)':''}</option>;
       })}
       {/* Allow custom position if standard ones don't apply */}
       <option value="__custom">موضع مخصص…</option>
      </select></label>
     </div>

     {/* Parent counters display */}
     {selectedParent&&parentCounters&&<div className="assembly-parent-counters">
      <strong>عدّادات التجميعة الأم:</strong>
      <span>FH {parentCounters.hours} / FC {parentCounters.cycles}</span>
      {selectedParent.data.installation&&<small>على الطائرة: {data.aircraft.find((a:any)=>a.id===selectedParent.data.installation.aircraftId)?.data.name||'—'}</small>}
     </div>}

     {/* Custom position input */}
     {form.position==='__custom'&&<label>الموضع المخصص *<input required value="" onChange={e=>setForm({...form,position:e.target.value.toUpperCase()})} maxLength={50} placeholder="مثال: BOSS 1"/></label>}

     {/* Occupied positions list */}
     {selectedParent&&<div className="assembly-positions-list">
      <small className="hint">المواضع المشغولة في {selectedParent.code}:</small>
      {[...occupiedPositions].map((pos:string)=><span key={pos} className="position-chip occupied">{pos}</span>)}
      {!occupiedPositions.size&&<small className="hint">لا توجد مواضع مشغولة — التجميعة فارغة.</small>}
     </div>}
    </>:<>
     {/* Detach: after condition + location */}
     <div className="formgrid">
      <label>الحالة بعد الفك *<select required value={form.afterCondition||''} onChange={e=>setForm({...form,afterCondition:e.target.value})}>
       <option value="">اختر…</option>
       <option value="quarantine">حجر</option>
       <option value="serviceable">صالح حسب الشهادة</option>
       <option value="scrapped">مستبعد</option>
      </select></label>
      <label>الموقع بعد الفك *<input required value={form.location||''} onChange={e=>setForm({...form,location:e.target.value})} maxLength={100} placeholder="مثال: مخزن القطع المستعملة"/></label>
     </div>
     {/* Show current assembly info */}
     {selectedComponent?.data.assembly&&<div className="assembly-current-info">
      <strong>الموضع الحالي:</strong>
      <span>{selectedComponent.data.assembly.position}</span>
      <small>في: {data.components.find((p:any)=>p.id===selectedComponent.data.assembly.parentId)?.code}</small>
     </div>}
    </>}

    {!step2Valid&&<p className="hint error-text" role="alert">أكمل الحقول المطلوبة للمتابعة.</p>}
   </div>}

   {/* ─── Step 3: Reference + Evidence + Confirm ─── */}
   {step===3&&<div className="wizard-step-content">
    <div className="formgrid">
     <label>وقت مرجع العدّادات UTC *<input type="datetime-local" required value={(form.at||'').slice(0,16)} onChange={e=>setForm({...form,at:e.target.value?new Date(e.target.value+'Z').toISOString():''})}/></label>
     <label>نوع سجل التكوين *<select required value={form.recordType||''} onChange={e=>setForm({...form,recordType:e.target.value})}>
      <option value="">اختر…</option>
      <option value="opening">تكوين افتتاحي موثق</option>
      <option value="movement">حركة تركيب / فك</option>
     </select></label>
    </div>

    {/* Reference — hybrid document field */}
    <DocumentReferenceField label="مرجع شهادة التكوين" required value={form.reference||''} onChange={(text:string)=>setForm({...form,reference:text})} disabled={isEdit}/>

    {/* Evidence */}
    <label>شهادات وسجلات منشورة<select multiple value={form.evidenceVersionIds||[]} onChange={e=>setForm({...form,evidenceVersionIds:Array.from(e.target.selectedOptions).map(o=>o.value)})}>
     {data.evidence.map((v:any)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}
    </select></label>

    {/* LLP final warning */}
    {form.operation==='attach'&&componentStatus&&componentStatus.color===COLORS.warning&&<div className="assembly-llp-warning amber"><AlertTriangle size={14}/> تنبيه: هذا المكوّن LLP ومتبقي منه أقل من 20% — تأكد من مراجعة العمر قبل الاعتماد.</div>}

    {/* Summary */}
    <div className="assembly-summary">
     <h3>ملخص الإجراء</h3>
     <div className="assembly-summary-grid">
      <div><strong>العملية</strong><span>{form.operation==='attach'?'تركيب':'فك'}</span></div>
      <div><strong>المكوّن</strong><span>{selectedComponent?.code||'—'}</span></div>
      {form.operation==='attach'&&<><div><strong>التجميعة الأم</strong><span>{selectedParent?.code||'—'}</span></div><div><strong>الموضع</strong><span>{form.position}</span></div></>}
      {form.operation==='detach'&&<><div><strong>الحالة بعد الفك</strong><span>{form.afterCondition}</span></div><div><strong>الموقع</strong><span>{form.location}</span></div></>}
      <div><strong>وقت المرجع</strong><span>{(form.at||'').slice(0,16).replace('T',' ')}</span></div>
      <div><strong>المرجع</strong><span>{form.reference||'—'}</span></div>
     </div>
    </div>

    <label>ملاحظات<textarea value={form.notes||''} onChange={e=>setForm({...form,notes:e.target.value})} maxLength={2000} style={{minHeight:60}}/></label>
   </div>}

   </fieldset>

   {/* Navigation */}
   <div className="wizard-nav">
    {step>1&&<button type="button" className="secondary" onClick={prev}><ChevronRight size={14}/> السابق</button>}
    <span className="wizard-step-counter">خطوة {step} من {total}</span>
    {step<total?(
     <button type="button" className="primary" disabled={busy||(step===1&&!step1Valid)||(step===2&&!step2Valid)} onClick={next}>التالي <ChevronLeft size={14}/></button>
    ):(
     <button type="submit" className="primary" disabled={busy||(isEdit?false:!step3Valid)}>{busy?'جارٍ الحفظ…':isEdit?'حفظ التعديل':'حفظ تكوين التجميعة'}</button>
    )}
   </div>

   {error&&<div className="error programerror" role="alert">{error}</div>}
  </form>
 </section></div>;
}

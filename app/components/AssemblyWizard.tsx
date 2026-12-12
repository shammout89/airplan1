'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useState,useMemo} from 'react';
import { X, ChevronLeft, ChevronRight, Check, AlertTriangle } from 'lucide-react';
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
}:{data:unknown;form:unknown;setForm:(v:unknown)=>void;onSave:(e:unknown)=>void;onClose:()=>void;busy:boolean;error:string;modal:unknown}){const {lang}=useLanguage();
 const [step,setStep]=useState(1);
 const total=3;
 const isEdit=!!modal?.id;

 // Find selected component and parent
 const selectedComponent=data.components.find((c:unknown)=>c.id===form.componentId);
 const selectedParent=data.components.find((c:unknown)=>c.id===form.parentId);

 // Occupied positions in the selected parent
 const occupiedPositions=useMemo(():Set<string>=>{
  if(!form.parentId)return new Set<string>();
  return new Set<string>(data.components
   .filter((c:unknown)=>c.data.assembly?.parentId===form.parentId&&c.id!==form.componentId)
   .map((c:unknown)=>String(c.data.assembly.position)));
 },[form.parentId,form.componentId,data.components]);

 // Standard positions (used by international systems for engine modules)
 const standardPositions=['POS 1','POS 2','POS 3','POS 4','POS 5','POS 6','BUTT 1','BUTT 2'];

 // Component status preview
 const componentStatus=selectedComponent?(()=>{
  if(selectedComponent.error)return{label:t(lang,"p637878d2","خطأ في العمر"),color:COLORS.danger};
  if(selectedComponent.data.condition==='scrapped')return{label:t(lang,"pd76f6b15","مستبعد"),color:COLORS.danger};
  if(selectedComponent.data.condition==='quarantine')return{label:t(lang,"pb40dd208","حجر"),color:COLORS.warning};
  if(selectedComponent.data.condition==='suspected')return{label:t(lang,"p007d2298","مشتبه به"),color:COLORS.warning};
  if(selectedComponent.life?.status==='expired')return{label:t(lang,"pd91116dc","منتهي العمر"),color:COLORS.danger};
  if(selectedComponent.data.category==='LLP'&&selectedComponent.life?.limitsKnown){
   const leftH=selectedComponent.life.leftHours,leftC=selectedComponent.life.leftCycles;
   const minLeft=Math.min(...[leftH,leftC].filter(v=>v!==null).map(v=>Number(v)));
   const limitH=Number(selectedComponent.data.limitHours)||Infinity,limitC=Number(selectedComponent.data.limitCycles)||Infinity;
   const pct=Math.min(...[leftH/limitH*100,leftC/limitC*100].filter(v=>Number.isFinite(v)));
   if(pct<=10)return{label:t(lang,"p75e8fa2b","LLP ⚠ {a}% متبقي",{a:String(pct.toFixed(0))}),color:COLORS.danger};
   if(pct<=20)return{label:t(lang,"p75e8fa2b","LLP ⚠ {a}% متبقي",{a:String(pct.toFixed(0))}),color:COLORS.warning};
   return{label:t(lang,"pc2acbef9","LLP — {a}% متبقي",{a:String(pct.toFixed(0))}),color:COLORS.success};
  }
  return{label:t(lang,"pb32b6c91","صالح"),color:COLORS.success};
 })():null;

 // Parent counters display
 const parentCounters=selectedParent?(()=>{
  if(selectedParent.life)return{hours:selectedParent.life.hours,cycles:selectedParent.life.cycles};
  if(selectedParent.data.installation){
   const plane=data.aircraft.find((a:unknown)=>a.id===selectedParent.data.installation.aircraftId);
   return{hours:plane?.data.hours,cycles:plane?.data.cycles};
  }
  return null;
 })():null;

 // LLP warning for attach
 const llpWarning=form.operation==='attach'&&componentStatus&&componentStatus.color===COLORS.danger&&componentStatus.label.includes(t(lang,"pa6ed2a71","منتهي"));

 // Step validation
 const step1Valid=!!form.operation&&!!form.componentId;
 const step2Valid=form.operation==='detach'?!!form.afterCondition&&!!form.location:!!form.parentId&&!!form.position;
 const step3Valid=!!form.at&&!!form.recordType&&!!form.reference;

 const next=()=>{if(step<total&&((step===1&&step1Valid)||(step===2&&step2Valid)))setStep(step+1)};
 const prev=()=>{if(step>1)setStep(step-1)};

 const stepLabels=(lang:unknown):unknown=>([t(lang,"pc1e06592","العملية والمكوّن"),t(lang,"p97e4b19c","الهدف والموضع"),t(lang,"p82bdc655","المرجع والتأكيد")]);

 return <div className="overlay"><section className="modal assembly-wizard" role="dialog" aria-modal="true" aria-label={t(lang,"p8d7e3775","تكوين تجميعة")}>
  <div className="sectionhead"><h2>{isEdit?t(lang,"pb4f76c3a","تعديل"):t(lang,"p4394417c","تكوين")}  {t(lang,"pf9d06b19","تجميعة")}</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang,"p5bf826c5","إغلاق")}><X/></button></div>

  {/* Progress indicator */}
  <div className="wizard-progress">
   {[1,2,3].map(n=>{
    const done=n<step,active=n===step;
    return <button key={n} type="button" className={'wizard-step-dot'+(active?' active':'')+(done?' done':'')} onClick={()=>{if(n<step)setStep(n)}}>
     <span className="wizard-step-num">{done?<Check size={14}/>:n}</span>
     <span className="wizard-step-label">{stepLabels(lang)[n-1]}</span>
    </button>;
   })}
  </div>

  <form onSubmit={onSave}>
   <fieldset className="formfieldset" disabled={busy||isEdit}>

   {/* ─── Step 1: Operation + Component ─── */}
   {step===1&&<div className="wizard-step-content">
    <div className="formgrid">
     <label>{t(lang,"p9f7a9481","الإجراء *")}<select required value={form.operation||''} onChange={e=>setForm({...form,operation:e.target.value})} disabled={isEdit}>
      <option value="">{t(lang,"pbfb9bd45","اختر…")}</option>
      <option value="attach">{t(lang,"pf427b876","تركيب داخل تجميعة")}</option>
      <option value="detach">{t(lang,"pf1c92c33","فك من تجميعة")}</option>
     </select></label>
     <label>{t(lang,"p5f803cc5","المكوّن الفرعي *")}<select required value={form.componentId||''} onChange={e=>setForm({...form,componentId:e.target.value})} disabled={isEdit}>
      <option value="">{t(lang,"pbfb9bd45","اختر…")}</option>
      {data.components.map((r:unknown)=><option key={r.id} value={r.id}>{r.code} — {r.data.partNumber}/{r.data.serialNumber}</option>)}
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
      {selectedComponent.life.leftHours!==null&&<span>{t(lang,"pe60fb0b5","متبقي: {a} FH",{a:selectedComponent.life.leftHours})}</span>}
      {selectedComponent.life.leftCycles!==null&&<span>{t(lang,"pa2c0929a","متبقي: {a} FC",{a:selectedComponent.life.leftCycles})}</span>}
      {selectedComponent.data.assembly&&<small className="hint">{t(lang,"p4f7b36aa","⚠ مركّب حالياً في: {a} / {b}",{a:data.components.find((p:unknown)=>p.id===selectedComponent.data.assembly.parentId)?.code,b:selectedComponent.data.assembly.position})}</small>}
      {!selectedComponent.data.assembly&&!selectedComponent.data.installation&&<small className="hint">📍 {selectedComponent.data.location||t(lang,"pe0c5992c","مخزن")}</small>}
     </div>}
     {llpWarning&&<div className="assembly-llp-warning"><AlertTriangle size={14}/> {t(lang,"pfc29d8d3","تحذير: هذا المكوّن منتهي العمر — لا يمكن تركيبه. حدّد حالة «حجر» أو «مستبعد» بدلاً من التركيب.")}</div>}
    </div>}

    {!step1Valid&&<p className="hint error-text" role="alert">{t(lang,"pa011537b","اختر الإجراء والمكوّن للمتابعة.")}</p>}
   </div>}

   {/* ─── Step 2: Target + Position ─── */}
   {step===2&&<div className="wizard-step-content">
    {form.operation==='attach'?<>
     <div className="formgrid">
      <label>{t(lang,"pefd9c9d0","التجميعة الأم *")}<select required value={form.parentId||''} onChange={e=>setForm({...form,parentId:e.target.value,position:''})}>
       <option value="">{t(lang,"pbfb9bd45","اختر…")}</option>
       {data.components.filter((r:unknown)=>r.id!==form.componentId).map((r:unknown)=><option key={r.id} value={r.id}>{r.code} — {r.data.partNumber}/{r.data.serialNumber}</option>)}
      </select></label>
      <label>{t(lang,"p1ff7da42","الموضع *")}<select required value={form.position||''} onChange={e=>setForm({...form,position:e.target.value})}>
       <option value="">{t(lang,"pf9384c46","اختر موضعاً متاحاً…")}</option>
       {standardPositions.map(pos=>{
        const occupied=occupiedPositions.has(pos);
        return <option key={pos} value={pos} disabled={occupied}>{pos}{occupied?t(lang,"p36229185"," (مشغول)"):''}</option>;
       })}
       {/* Allow custom position if standard ones don't apply */}
       <option value="__custom">{t(lang,"pbbccb59e","موضع مخصص…")}</option>
      </select></label>
     </div>

     {/* Parent counters display */}
     {selectedParent&&parentCounters&&<div className="assembly-parent-counters">
      <strong>{t(lang,"p260b8b18","عدّادات التجميعة الأم:")}</strong>
      <span>FH {parentCounters.hours} / FC {parentCounters.cycles}</span>
      {selectedParent.data.installation&&<small>{t(lang,"p3297c67b","على الطائرة: {a}",{a:data.aircraft.find((a:unknown)=>a.id===selectedParent.data.installation.aircraftId)?.data.name||'—'})}</small>}
     </div>}

     {/* Custom position input */}
     {form.position==='__custom'&&<label>{t(lang,"pb0928a28","الموضع المخصص *")}<input required value="" onChange={e=>setForm({...form,position:e.target.value.toUpperCase()})} maxLength={50} placeholder={t(lang,"p4de2b13f","مثال: BOSS 1")}/></label>}

     {/* Occupied positions list */}
     {selectedParent&&<div className="assembly-positions-list">
      <small className="hint">{t(lang,"peb1ea002","المواضع المشغولة في {a}:",{a:selectedParent.code})}</small>
      {[...occupiedPositions].map((pos:string)=><span key={pos} className="position-chip occupied">{pos}</span>)}
      {!occupiedPositions.size&&<small className="hint">{t(lang,"pe80874c3","لا توجد مواضع مشغولة — التجميعة فارغة.")}</small>}
     </div>}
    </>:<>
     {/* Detach: after condition + location */}
     <div className="formgrid">
      <label>{t(lang,"p84113dc5","الحالة بعد الفك *")}<select required value={form.afterCondition||''} onChange={e=>setForm({...form,afterCondition:e.target.value})}>
       <option value="">{t(lang,"pbfb9bd45","اختر…")}</option>
       <option value="quarantine">{t(lang,"pb40dd208","حجر")}</option>
       <option value="serviceable">{t(lang,"p3ce7ff24","صالح حسب الشهادة")}</option>
       <option value="scrapped">{t(lang,"pd76f6b15","مستبعد")}</option>
      </select></label>
      <label>{t(lang,"p38e37a0c","الموقع بعد الفك *")}<input required value={form.location||''} onChange={e=>setForm({...form,location:e.target.value})} maxLength={100} placeholder={t(lang,"p907fbc43","مثال: مخزن القطع المستعملة")}/></label>
     </div>
     {/* Show current assembly info */}
     {selectedComponent?.data.assembly&&<div className="assembly-current-info">
      <strong>{t(lang,"p806021dd","الموضع الحالي:")}</strong>
      <span>{selectedComponent.data.assembly.position}</span>
      <small>{t(lang,"pfae6cd86","في: {a}",{a:data.components.find((p:unknown)=>p.id===selectedComponent.data.assembly.parentId)?.code})}</small>
     </div>}
    </>}

    {!step2Valid&&<p className="hint error-text" role="alert">{t(lang,"p59a7b213","أكمل الحقول المطلوبة للمتابعة.")}</p>}
   </div>}

   {/* ─── Step 3: Reference + Evidence + Confirm ─── */}
   {step===3&&<div className="wizard-step-content">
    <div className="formgrid">
     <label>{t(lang,"p77e3adc7","وقت مرجع العدّادات UTC *")}<input type="datetime-local" required value={(form.at||'').slice(0,16)} onChange={e=>setForm({...form,at:e.target.value?new Date(e.target.value+'Z').toISOString():''})}/></label>
     <label>{t(lang,"p3bc89436","نوع سجل التكوين *")}<select required value={form.recordType||''} onChange={e=>setForm({...form,recordType:e.target.value})}>
      <option value="">{t(lang,"pbfb9bd45","اختر…")}</option>
      <option value="opening">{t(lang,"p399dc41d","تكوين افتتاحي موثق")}</option>
      <option value="movement">{t(lang,"p10d7f1c8","حركة تركيب / فك")}</option>
     </select></label>
    </div>

    {/* Reference — hybrid document field */}
    <DocumentReferenceField label={t(lang,"p3e2c706c","مرجع شهادة التكوين")} required value={form.reference||''} onChange={(text:string)=>setForm({...form,reference:text})} disabled={isEdit}/>

    {/* Evidence */}
    <label>{t(lang,"p40f03abb","شهادات وسجلات منشورة")}<select multiple value={form.evidenceVersionIds||[]} onChange={e=>setForm({...form,evidenceVersionIds:Array.from(e.target.selectedOptions).map(o=>o.value)})}>
     {data.evidence.map((v:unknown)=><option key={v.id} value={v.id}>{v.file_name} / {v.revision}</option>)}
    </select></label>

    {/* LLP final warning */}
    {form.operation==='attach'&&componentStatus&&componentStatus.color===COLORS.warning&&<div className="assembly-llp-warning amber"><AlertTriangle size={14}/> {t(lang,"p6b7ccd5a","تنبيه: هذا المكوّن LLP ومتبقي منه أقل من 20% — تأكد من مراجعة العمر قبل الاعتماد.")}</div>}

    {/* Summary */}
    <div className="assembly-summary">
     <h3>{t(lang,"p5b800353","ملخص الإجراء")}</h3>
     <div className="assembly-summary-grid">
      <div><strong>{t(lang,"pf8046d0f","العملية")}</strong><span>{form.operation==='attach'?t(lang,"p264cb44f","تركيب"):t(lang,"pbd676d89","فك")}</span></div>
      <div><strong>{t(lang,"padb73f0e","المكوّن")}</strong><span>{selectedComponent?.code||'—'}</span></div>
      {form.operation==='attach'&&<><div><strong>{t(lang,"p0baad304","التجميعة الأم")}</strong><span>{selectedParent?.code||'—'}</span></div><div><strong>{t(lang,"p47f22546","الموضع")}</strong><span>{form.position}</span></div></>}
      {form.operation==='detach'&&<><div><strong>{t(lang,"p5cd94829","الحالة بعد الفك")}</strong><span>{form.afterCondition}</span></div><div><strong>{t(lang,"pae203974","الموقع")}</strong><span>{form.location}</span></div></>}
      <div><strong>{t(lang,"p3fa10a87","وقت المرجع")}</strong><span>{(form.at||'').slice(0,16).replace('T',' ')}</span></div>
      <div><strong>{t(lang,"p848712fe","المرجع")}</strong><span>{form.reference||'—'}</span></div>
     </div>
    </div>

    <label>{t(lang,"p48065634","ملاحظات")}<textarea value={form.notes||''} onChange={e=>setForm({...form,notes:e.target.value})} maxLength={2000} style={{minHeight:60}}/></label>
   </div>}

   </fieldset>

   {/* Navigation */}
   <div className="wizard-nav">
    {step>1&&<button type="button" className="secondary" onClick={prev}><ChevronRight size={14}/> {t(lang,"pf533ebab","السابق")}</button>}
    <span className="wizard-step-counter">{t(lang,"p05f5311c","خطوة {a} من {b}",{a:step,b:total})}</span>
    {step<total?(
     <button type="button" className="primary" disabled={busy||(step===1&&!step1Valid)||(step===2&&!step2Valid)} onClick={next}>{t(lang,"p2fa61978","التالي")} <ChevronLeft size={14}/></button>
    ):(
     <button type="submit" className="primary" disabled={busy||(isEdit?false:!step3Valid)}>{busy?t(lang,"p97f917e1","جارٍ الحفظ…"):isEdit?t(lang,"p861cd359","حفظ التعديل"):t(lang,"pebf2d71c","حفظ تكوين التجميعة")}</button>
    )}
   </div>

   {error&&<div className="error programerror" role="alert">{error}</div>}
  </form>
 </section></div>;
}

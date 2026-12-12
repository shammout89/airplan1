'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect,useId,useRef,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {approvalModes,taskMode,taskReviewLabel} from '../../lib/task-approval';
import {roleLabel} from '../../lib/i18n';
import {computeTaskWorkflowGuide} from '../../lib/task-workflow-guide';
import TaskLifecycleBar from './TaskLifecycleBar';

type ApprovalTab = 'decision' | 'changes' | 'evidence' | 'log';

const eventLabels=(lang:unknown):unknown=>({prepared:t(lang,"p336b84a8","إعداد / تعديل"),submit:t(lang,"p90cf87a4","إرسال"),review:t(lang,"p8f07ae73","مراجعة فنية مستقلة"),approve:t(lang,"pf8ad8d23","اعتماد"),return:t(lang,"p3d050c54","إعادة للمسودة")});

const fieldLabels=(lang:unknown):unknown=>({name:t(lang,"pac52ea8a","اسم المهمة (فني)"),administrativeNote:t(lang,"pdd74cf9e","الملاحظة الإدارية"),aircraftId:t(lang,"pbd1c8c01","الطائرة"),reference:t(lang,"p848712fe","المرجع"),hours:t(lang,"p508d1244","حد FH"),cycles:t(lang,"p0f0e1679","حد FC"),date:t(lang,"pa9ff9f62","حد التاريخ"),custom:t(lang,"pb89294d4","الحقول المخصصة"),status:t(lang,"pd6370401","الحالة"),programSnapshot:t(lang,"p084af1bc","مرجع البرنامج")});

export default function TaskApprovalDialog({id,initialAction='',session,accomplishment=null,onChanged,onClose}:unknown){
 const {lang}=useLanguage();
 const [view,setView]=useState<unknown>(null),[action,setAction]=useState(initialAction),[checks,setChecks]=useState<unknown>({}),[note,setNote]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [activeTab,setActiveTab]=useState<ApprovalTab>('decision');
 const titleId=useId(),dialog=useRef<HTMLElement>(null),closeRef=useRef(onClose);closeRef.current=onClose;const busyRef=useRef(false);busyRef.current=busy;
 async function load(){const r=await apiFetch('/api/task-approval-policy?taskId='+encodeURIComponent(id)),j:unknown=await r.json();if(!r.ok)throw Error(j.error);setView(j);return j;}
 useEffect(()=>{let active=true;(async()=>{try{const r=await apiFetch('/api/task-approval-policy?taskId='+encodeURIComponent(id)),j:unknown=await r.json();if(!r.ok)throw Error(j.error);if(active)setView(j)}catch(e:unknown){if(active)setError(e.message)}})();return()=>{active=false}},[id]);
 useEffect(()=>{
  const previousFocus=document.activeElement as HTMLElement|null,prior=[document.documentElement,document.body].map(node=>({node,value:node.style.getPropertyValue('overflow'),priority:node.style.getPropertyPriority('overflow')}));prior.forEach(({node})=>node.style.setProperty('overflow','hidden','important'));dialog.current?.focus();
  const key=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!busyRef.current){e.preventDefault();closeRef.current()}if(e.key==='Tab'){const nodes=Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled),textarea:not(:disabled),select:not(:disabled),summary,[tabindex="0"]')||[]).filter(n=>!n.matches(':disabled'));if(!nodes.length){e.preventDefault();dialog.current?.focus()}else if(e.shiftKey&&(document.activeElement===nodes[0]||document.activeElement===dialog.current)){e.preventDefault();nodes.at(-1)?.focus()}else if(!e.shiftKey&&document.activeElement===nodes.at(-1)){e.preventDefault();nodes[0]?.focus()}}};document.addEventListener('keydown',key);
  return()=>{document.removeEventListener('keydown',key);prior.forEach(({node,value,priority})=>{if(value)node.style.setProperty('overflow',value,priority);else node.style.removeProperty('overflow')});previousFocus?.focus()};
 },[]);
 const task=view?.task,w=task?.taskApproval,mode=taskMode(task),can=(p:string)=>session?.permissions?.includes(p),state=task?.reviewState||'draft';
 const isContributor=!!task&&[...(w?.contributors||[]),task.modifiedBy,task.submittedBy].includes(session?.userId),eligible=(key:string)=>!w||w.policy[key].includes(session?.role);
 const actions=task&&!['closed','withdrawn'].includes(task.status)?[
  ...(state==='draft'&&can('submit')?[['submit',t(lang,"pedf29691","إرسال للمراجعة")]]:[]),
  ...(state==='submitted'&&mode==='three_person'&&can('review')&&eligible('reviewerRoles')&&!isContributor?[['review',t(lang,"p93478e27","تسجيل المراجعة الفنية")]]:[]),
  ...(((state==='reviewed'&&mode==='three_person'&&task.reviewedBy!==session?.userId)||(state==='submitted'&&mode==='two_person'))&&can('approve')&&eligible('approverRoles')&&!isContributor?[['approve',mode==='two_person'?t(lang,"p3723e866","مراجعة واعتماد"):t(lang,"p3f2488c5","اعتماد التخطيط")]]:[]),
  ...(['submitted','reviewed'].includes(state)&&(can('edit_task')||(can('review')&&eligible('reviewerRoles'))||(can('approve')&&eligible('approverRoles')))?[['return',t(lang,"p3d050c54","إعادة للمسودة")]]:[])
 ]:[];
 const combined=action==='approve'&&mode==='two_person';
 async function perform(){const lang=currentLang();if(busyRef.current)return;busyRef.current=true;setBusy(true);setError('');setMessage('');try{const r=await apiFetch('/api/workflow',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,action,expectedRevision:task._revision,expectedAircraftRevision:view.aircraft?.data._revision,reviewConfirmations:checks,reviewNote:note,reason})}),j:unknown=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged();setAction('');setChecks({});setNote('');setReason('');setMessage(t(lang,"p8f3c10af","سُجل الإجراء في تاريخ الطلب."));}catch(e:unknown){setError(e.message)}finally{busyRef.current=false;setBusy(false)}}
 const person=(uid:string)=>view?.people.find((p:unknown)=>p.user_id===uid)?.email||uid||t(lang,"p217215b7","غير مسجل");
 const guide=task?computeTaskWorkflowGuide({taskData:task,accomplishment,session}):null;

 // When an action is selected, jump to the decision tab so the form is visible.
 useEffect(()=>{if(action)setActiveTab('decision')},[action]);

 // Tab definitions — show only the relevant ones; badge counts for evidence/changes/log.
 const tabs:{id:ApprovalTab,label:string,count?:number}[]=[
  {id:'decision',label:t(lang,"pf71413f6","القرار")},
  {id:'changes',label:t(lang,"p2790d75c","التغييرات"),count:view?.baseline?view.changes?.length||0:0},
  {id:'evidence',label:t(lang,"p9e4c82a8","الأدلة"),count:view?.evidence?.length||0},
  {id:'log',label:t(lang,"p082eaf20","السجل"),count:view?.totalEvents??view?.events?.length??0},
 ];

 return <div className="overlay"><section className="modal task-approval-dialog" ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}>
 <div className="sectionhead"><h2 id={titleId}>{t(lang,"paeb50113","مسار الاعتماد وسجله")}</h2><button type="button" className="secondary" aria-label={t(lang,"peb85dd26","إغلاق النافذة")} disabled={busy} onClick={onClose}>{t(lang,"p5bf826c5","إغلاق")}</button></div>
 <div className="task-approval-body">{!view?<p role="status">{t(lang,"p6a2916ae","جارٍ تحميل نسخة المهمة…")}</p>:<>

  {/* ---------- Tab strip ---------- */}
  <div className="execution-tabs task-approval-tabs" role="tablist" aria-label={t(lang,"p7f45c875","أقسام مسار الاعتماد")}>
   {tabs.map(t=>(
    <button type="button" key={t.id} role="tab" aria-selected={activeTab===t.id} aria-controls={'approval-panel-'+t.id} className={'execution-tab'+(activeTab===t.id?' active':'')} onClick={()=>setActiveTab(t.id)}>
     {t.label}{typeof t.count==='number'&&t.count>0&&<span className="task-approval-tab-count">{t.count}</span>}
    </button>
   ))}
  </div>

  {/* ---------- Decision tab ---------- */}
  {activeTab==='decision'&&(<>
   <h3>{task.name}</h3>
   <p>{t(lang,taskReviewLabel(task))} · {approvalModes[mode as keyof typeof approvalModes]}</p>
   {guide&&<TaskLifecycleBar guide={guide} compact/>}
   <p>{t(lang,"p111ae14a","نوع التغيير: {a} · إصدار السياسة:",{a:w?.risk==='routine'?t(lang,"pa21c4db4","إداري"):t(lang,"p47f1d423","إنشاء / تعديل فني")})} <code>{w?.settingId||t(lang,"p79bb02a2","سياسة تاريخية محفوظة")}</code></p>
   {w&&<p>{t(lang,"p4629e322","مرجع الإجراء: {a} · معرف الطلب:",{a:w.policy.procedureReference||t(lang,"pa127fcd2","السياسة الافتراضية")})} <code>{w.requestId}</code></p>}
   {task.planningApprovalOrigin&&<p className="notice" role="status">{t(lang,"pb88a96d5","اعتماد ناتج عن إجراء مستقل موثق: {a} ·",{a:task.planningApprovalOrigin.type==='opening_status'?t(lang,"p05a9e00f","حالة افتتاحية"):t(lang,"p93f02e4e","إنجاز معتمد وإعادة حساب آلية")})} <code>{task.planningApprovalOrigin.id}</code></p>}
   {view.legacy&&!task.planningApprovalOrigin&&<p className="notice" role="status">{t(lang,"pba7d1377","سجل سابق للتحديث؛ يحتفظ بمسار المراجعة والاعتماد المستقلين.")}</p>}

   <dl className="task-approval-facts"><dt>{t(lang,"pbd1c8c01","الطائرة")}</dt><dd>{view.aircraft?.data.name||task.aircraftId}</dd><dt>{t(lang,"p240a43ff","رصيد الطائرة الحالي")}</dt><dd>FH {view.aircraft?.data.hours??t(lang,"p217215b7","غير مسجل")} · FC {view.aircraft?.data.cycles??t(lang,"p217215b7","غير مسجل")}</dd><dt>{t(lang,"pb06373d8","مصدر الرصيد")}</dt><dd>{view.aircraft?.data.counterSource||t(lang,"p217215b7","غير مسجل")} · {view.aircraft?.data.counterAsOf||''}</dd><dt>{t(lang,"pd437068d","مرجع المهمة")}</dt><dd>{task.reference}</dd><dt>{t(lang,"p508d1244","حد FH")}</dt><dd>{task.hours===''?t(lang,"pb2c702e7","غير محدد"):task.hours}</dd><dt>{t(lang,"p0f0e1679","حد FC")}</dt><dd>{task.cycles===''?t(lang,"pb2c702e7","غير محدد"):task.cycles}</dd><dt>{t(lang,"pa9ff9f62","حد التاريخ")}</dt><dd>{task.date||t(lang,"pb2c702e7","غير محدد")}</dd><dt>{t(lang,"p5843c8aa","المعدّون / المرسل")}</dt><dd>{[...new Set([...(w?.contributors||[]),task.modifiedBy,task.submittedBy].filter(Boolean))].map((u:unknown)=>person(u)).join(t(lang,"p8715d7bc","، "))}</dd></dl>

   {task.administrativeNote&&<p>{t(lang,"p35dee716","ملاحظة إدارية: {a}",{a:task.administrativeNote})}</p>}
   {w?.decision?.combined&&<p className="notice" role="status">{t(lang,"p2d9b3ea7","مراجعة واعتماد بواسطة معتمد مستقل واحد: {a}. نتيجة المراجعة: {b}",{a:person(w.decision.actorId),b:w.decision.note})}</p>}
   {isContributor&&['submitted','reviewed'].includes(state)&&<p className="hint">{t(lang,"p49e4c966","ساهمت في إعداد هذا الطلب أو إرساله؛ يلزم مراجع ومعتمد مستقلان عنك بحسب مساره.")}</p>}

   {actions.length>0&&<div className="actions">{actions.map(([value,label]:unknown)=><button type="button" className={action===value?'primary':'secondary'} key={value} disabled={busy} onClick={()=>{setAction(value);setError('');setMessage('')}}>{label}</button>)}</div>}

   {action&&actions.some(([value]:unknown)=>value===action)&&<div className="configblock"><h3>{actions.find(([value]:unknown)=>value===action)?.[1]}</h3>
    {combined&&<><p>{t(lang,"pca4b7ac5","أنت مسؤول عن المراجعة الفنية والاعتماد معًا وفق السياسة المثبتة. راجع تفاصيل المهمة ومصادرها قبل التأكيد.")}</p>
     {[['identityAndApplicability',t(lang,"p02831609","راجعت هوية الطائرة وانطباق المهمة ومرجعها")],['limitsAndSource',t(lang,"pfd53518f","راجعت حدود FH وFC والتاريخ ومصدر الحساب")],['evidenceAndChanges',t(lang,"pcb36ceb4","راجعت الأدلة والتغييرات عن الاعتماد السابق")]].map(([key,label]:unknown)=><label className="check" key={key}><input type="checkbox" checked={checks[key]===true} disabled={busy} onChange={e=>setChecks({...checks,[key]:e.target.checked})}/>{label}</label>)}
     <label>{t(lang,"p2359b9ad","نتيجة المراجعة الفنية")}<textarea minLength={10} maxLength={2000} value={note} disabled={busy} onChange={e=>setNote(e.target.value)}/></label>
    </>}
    {action==='return'&&<label>{t(lang,"p66551640","سبب الإعادة")}<textarea minLength={10} maxLength={1000} disabled={busy} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
   </div>}
  </>)}

  {/* ---------- Changes tab ---------- */}
  {activeTab==='changes'&&(<>
   <h3>{t(lang,"p35b85029","التغييرات عن الاعتماد السابق")}</h3>
   {view.baseline?<div className="tablewrap"><table><thead><tr><th>{t(lang,"pc9acda61","الحقل")}</th><th>{t(lang,"p78b26afc","قبل")}</th><th>{t(lang,"p026978aa","النسخة الحالية")}</th></tr></thead><tbody>{view.changes.map((c:unknown)=><tr key={c.field}><td>{fieldLabels(lang)[c.field]||c.field}</td><td>{typeof c.before==='object'?JSON.stringify(c.before):String(c.before??'—')}</td><td>{typeof c.after==='object'?JSON.stringify(c.after):String(c.after??'—')}</td></tr>)}</tbody></table></div>:<p>{t(lang,"p6ee22449","لا يوجد اعتماد سابق مسجل للمقارنة.")}</p>}
   {view.changes?.length===0&&view.baseline&&<p className="hint">{t(lang,"p335bdb00","لا توجد تغييرات منذ آخر اعتماد؛ تطابق المحتوى المُعتمد سابقًا.")}</p>}
  </>)}

  {/* ---------- Evidence tab ---------- */}
  {activeTab==='evidence'&&(<>
   <h3>{t(lang,"pf41aa674","المستندات المنشورة المرتبطة")}</h3>
   {view.evidence?.length?view.evidence.map((e:unknown)=><p key={e.versionId}><a href={'/api/documents?version='+encodeURIComponent(e.versionId)} target="_blank" rel="noreferrer">{e.fileName}  {t(lang,"p940ccf47","· الإصدار {a}",{a:e.revision})}</a> · <code>{e.digest}</code></p>):<p>{t(lang,"p02596d89","لا توجد مستندات منشورة مرتبطة بالمهمة.")}</p>}

   <h3>{t(lang,"p2e19a09f","تفاصيل التعريف ومصدر الحدود")}</h3>
   <details><summary>{t(lang,"p3cc15bdc","عرض تفاصيل البرنامج والمرجع والحقول المخصصة")}</summary>
    <p>{t(lang,"pc62d441a","البرنامج: {a}",{a:task.programSnapshot?task.programSnapshot.programCode+' / '+task.programSnapshot.revision+' / '+task.programSnapshot.taskCode:t(lang,"p25867a49","تعريف يدوي")})}</p>
    <p>{t(lang,"p02c4212d","مرجع المصدر: {a} · الإصدار: {b}",{a:task.programSnapshot?.sourceReference||task.reference,b:task.programSnapshot?.sourceRevision||t(lang,"pb2c702e7","غير محدد")})}</p>
    {Object.keys(task.custom||{}).length>0&&<pre>{JSON.stringify(task.custom,null,2)}</pre>}
    <p>{t(lang,"p0ad0941d","مرجع الرصيد والمراجع المنشورة: راجع بطاقة الطائرة ومكتبة الوثائق المرتبطة قبل القرار.")}</p>
   </details>
   {task.administrativeNote&&<p>{t(lang,"p35dee716","ملاحظة إدارية: {a}",{a:task.administrativeNote})}</p>}
  </>)}

  {/* ---------- Log tab ---------- */}
  {activeTab==='log'&&(<>
   <h3>{t(lang,"pa28aa5de","تاريخ الطلبات والقرارات")}</h3>
   <p className="hint">{t(lang,"p4a608e5b","آخر {a} من {b} حدث. الأدوار المسجلة هي الأدوار وقت القرار.",{a:view.events?.length||0,b:(view.totalEvents??view.events?.length??0)||0})}</p>
   {view.events?.map((event:unknown)=>{const ev=event.taskEvent;return <details key={event.id}><summary>{ev?'#'+ev.sequence+' · '+(eventLabels(lang)[ev.event]||ev.event):t(lang,"p3006be3d","سياسة إرسال تاريخية")} · {new Date(event.created).toLocaleString('ar-JO',{timeZone:'Asia/Amman'})}</summary>{ev?<><p>{person(ev.actorId)} · {roleLabel(lang,ev.actorRole)} · {approvalModes[ev.mode as keyof typeof approvalModes]}</p><p>{t(lang,"pa7d26d5f","معرف الطلب:")} <code>{ev.requestId}</code> {t(lang,"pc1e45878","· بصمة المحتوى:")} <code>{ev.contentHash||t(lang,"p46a54865","تاريخي")}</code></p><p>{ev.snapshot?.reference} · FH {ev.snapshot?.hours??'—'} · FC {ev.snapshot?.cycles??'—'} · {ev.snapshot?.date||t(lang,"p4d73525a","دون حد تاريخ")}</p>{ev.snapshot?.taskApproval?.decision?.combined&&<p>{t(lang,"pea036948","مراجعة واعتماد مدمجان: {a}",{a:ev.snapshot.taskApproval.decision.note})}</p>}{ev.reason&&<p>{t(lang,"p3bb0d115","سبب الإعادة: {a}",{a:ev.reason})}</p>}{ev.previousApproval&&<p>{t(lang,"p474985ff","اعتماد سابق محفوظ: {a} · المراجع {b} · المرجع {c}",{a:person(ev.previousApproval.approvedBy),b:person(ev.previousApproval.reviewedBy),c:ev.previousApproval.reference})}</p>}</>:<p>{t(lang,"pa9f9165c","الإصدار:")} <code>{event.settingId||t(lang,"p950962ab","الافتراضي")}</code></p>}</details>})||<p>{t(lang,"p5dfb61f5","لا يوجد سجل قرارات بعد.")}</p>}
  </>)}

 </>}
 </div>

 <div className="task-approval-footer">
  {error&&<p className="error" role="alert">{error}</p>}
  {message&&<p className="notice" role="status">{message}</p>}
  <button type="button" className="secondary" disabled={busy} onClick={async()=>{try{await load();await onChanged();setChecks({});setNote('');setError('');setMessage(t(lang,"p5e4b5b4b","حُملت النسخة الحالية؛ راجعها قبل اتخاذ القرار."))}catch(e:unknown){setError(e.message)}}}>{t(lang,"p4ba40253","تحديث نسخة المهمة")}</button>
  {view&&action&&actions.some(([value]:unknown)=>value===action)&&<button type="submit" className="primary" disabled={busy||(combined&&(!['identityAndApplicability','limitsAndSource','evidenceAndChanges'].every(k=>checks[k]===true)||note.trim().length<10))||(action==='return'&&reason.trim().length<10)} onClick={perform}>{busy?t(lang,"p9ae01b17","جارٍ التسجيل…"):t(lang,"p32783a0b","تأكيد الإجراء")}</button>}
 </div>

 </section></div>;
}

'use client';
import {useEffect,useId,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {taskReviewLabel} from '../../lib/task-approval';
import {programToday} from '../../lib/program';
import {computeTaskWorkflowGuide} from '../../lib/task-workflow-guide';
import TaskLifecycleBar from './TaskLifecycleBar';
import {useLanguage} from './LanguageProvider';
import {useApprovalAccess,usePendingApproval} from './ApprovalAccess';
import { t, currentLang } from '../../lib/i18n';

const labels=(lang:unknown):Record<string,string>=>({draft:t(lang,'me.draft','مسودة'),submitted:t(lang,'me.submitted','للمراجعة'),reviewed:t(lang,'me.reviewed','للاعتماد'),approved:t(lang,'me.approved','معتمد')});
export default function ManualExecution({task,aircraft,entries,permissions,session,onChanged,onClose}:unknown){
 const {lang}=useLanguage();
 const entry=entries.find((e:unknown)=>e.task_id===task.id),can=(p:string)=>permissions.includes(p),canAct=useApprovalAccess(permissions),pending=usePendingApproval();
 const formId=useId(),titleId=useId();
 const [form,setForm]=useState<unknown>({date:programToday(),hours:aircraft?.data.hours??'',cycles:aircraft?.data.cycles??'',reference:'',performedBy:'',method:'internal',organisation:'',evidenceVersionIds:[],notes:'',exceptionReference:''});
 const [evidence,setEvidence]=useState<any[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 const [evidenceState,setEvidenceState]=useState<'loading'|'ready'|'error'>('loading');
 useEffect(()=>{if(entry)setForm(entry.data)},[entry?.etag]);
 useEffect(()=>{
  const previous=[document.documentElement,document.body].map(node=>({node,value:node.style.getPropertyValue('overflow'),priority:node.style.getPropertyPriority('overflow')}));
  for(const {node} of previous)node.style.setProperty('overflow','hidden','important');
  return()=>{for(const {node,value,priority} of previous){if(value)node.style.setProperty('overflow',value,priority);else node.style.removeProperty('overflow')}};
 },[]);
 useEffect(()=>{let live=true;apiFetch('/api/documents').then(async r=>{const j:unknown=await r.json();if(!r.ok)throw Error(j.error);if(live){setEvidence(j.versions.filter((v:unknown)=>v.published));setEvidenceState('ready')}}).catch(e=>{if(live){setError(e.message);setEvidenceState('error')}});return()=>{live=false}},[]);
 async function act(action:string){const lang=currentLang();setBusy(true);setError('');setMessage('');try{const r=await apiFetch('/api/execution',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,taskId:task.id,etag:entry?.etag,data:form})});const j:unknown=await r.json();if(!r.ok)throw Error(j.error);await onChanged();setMessage(action==='approve'?t(lang,'me.approvedMsg','اعتمد الإنجاز وأغلقت المهمة مع حفظ الأدلة.'):t(lang,'me.savedMsg','حفظ الإجراء'))}catch(e:unknown){setError(e.message)}finally{setBusy(false)}}
 const field=(key:string,label:string,type='text',required=true)=><label>{label}<input type={type} value={form[key]??''} required={required} min={type==='number'?0:undefined} step={key==='cycles'?1:'0.000001'} max={type==='date'?programToday():undefined} maxLength={key==='notes'?4000:500} onChange={e=>setForm({...form,[key]:e.target.value})}/></label>;
 const closed=task.data.status==='closed',canSave=!closed&&can('record_execution')&&(!entry||entry.state==='draft');
 const guide=computeTaskWorkflowGuide({taskData:task.data,accomplishment:entry,session:session?{...session,permissions}:{permissions}});
 return <div className="overlay manual-execution-overlay"><section className="modal executionmodal manual-execution-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-label={t(lang,'me.aria','تنفيذ مهمة يدوية')}><div className="sectionhead"><h2 id={titleId}>{t(lang,'me.title','سجل إنجاز')}: {task.data.name}</h2><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang,'me.closeWindow','إغلاق النافذة')}</button></div><div className="manual-execution-body">
 <p>{t(lang,'me.bodyHint','المهمة اليدوية لا تولد تكرارًا تلقائيًا. الإغلاق يتطلب سجل إنجاز ومراجعة واعتمادًا مستقلين. اعتماد البيانات هنا لا يصدر تصريح إفراج للطائرة.')}</p>
 <TaskLifecycleBar guide={guide} compact showGuidance/>
 {task.data.status==='closed'?<section><h3>{t(lang,'me.closedRecord','سجل مغلق')}</h3>{entry?<><p>{entry.data.date} · {entry.data.reference} · {entry.data.performedBy}</p><p>{t(lang,"p8b828645","طريقة الإثبات: {a}",{a:entry.data.method==='external'?t(lang,'me.externalCert','شهادة خارجية'):t(lang,'me.internalRecord','سجل داخلي')})}</p><p>{entry.data.evidenceSnapshot?.map((e:unknown)=>e.fileName+' / '+e.revision).join(t(lang,"p8715d7bc","، "))}</p></>:<p className="error">{t(lang,'me.noApprovedRecord','سجل تاريخي مغلق بلا إنجاز معتمد؛ يحتاج مطابقة وإجراء تصحيح موثق.')}</p>}</section>:<>
 <p>{t(lang,"p8b1b8ab7","حالة الإنجاز: {a} · حالة التخطيط: {b}",{a:entry?labels(lang)[entry.state]:t(lang,'me.notRecorded','لم يسجل'),b:t(lang,taskReviewLabel(task.data))})}</p>
 <form id={formId} onSubmit={e=>{e.preventDefault();act('save')}}><fieldset className="formfieldset" disabled={busy||!can('record_execution')||entry&&entry.state!=='draft'}><div className="formgrid">
 {field('date',t(lang,"p9ff2653f","تاريخ الإنجاز"),'date')}{field('hours',t(lang,"p567118a3","FH عند الإنجاز"),'number')}{field('cycles',t(lang,"pae09882d","FC عند الإنجاز"),'number')}{field('reference',t(lang,"p7f0e437b","مرجع أمر العمل / الشهادة"))}{field('performedBy',t(lang,"p118c3f6f","منفذ العمل حسب السجل"))}
 <label>{t(lang,"pa95e67a9","طريقة الإثبات")}<select value={form.method||'internal'} onChange={e=>setForm({...form,method:e.target.value})}><option value="internal">{t(lang,'me.internalAccomp','سجل إنجاز داخلي')}</option><option value="external">{t(lang,'me.externalCertOrg','شهادة مؤسسة صيانة خارجية')}</option></select></label>
 {field('organisation',t(lang,"pa0e2eb11","مؤسسة الصيانة"),'text',form.method==='external')}{field('exceptionReference',t(lang,"p0564ecdd","مرجع معالجة تجاوز فعلي إن وجد"),'text',false)}{field('notes',t(lang,"p48065634","ملاحظات"),'text',false)}
 </div><p>{t(lang,"p5a626083","أدلة منشورة {a}",{a:form.method==='external'?t(lang,"p01cdca87","— مطلوبة للشهادة الخارجية"):''})}</p><div className="checklist">{evidence.map(v=><label key={v.id} className="check"><input type="checkbox" checked={(form.evidenceVersionIds||[]).includes(v.id)} onChange={e=>setForm({...form,evidenceVersionIds:e.target.checked?[...(form.evidenceVersionIds||[]),v.id]:(form.evidenceVersionIds||[]).filter((id:string)=>id!==v.id)})}/>{v.file_name} / {v.revision}</label>)}</div>
 {evidenceState==='loading'&&<p className="hint" role="status">{t(lang,'me.loadingDocs','جارٍ تحميل المستندات المنشورة…')}</p>}{evidenceState==='error'&&<p className="hint">{t(lang,'me.loadDocsFail','تعذّر تحميل المستندات المنشورة.')}</p>}{evidenceState==='ready'&&!evidence.length&&<p className="hint">{t(lang,'me.noPublishedDocs','لا توجد مستندات منشورة متاحة للاختيار.')}</p>}</fieldset></form>
 </>}
 </div><div className="modalfoot manual-execution-footer">
 {error&&<p className="error manual-execution-feedback" role="alert">{error}</p>}{message&&<p className="manual-execution-feedback" role="status">{message}</p>}
 {canSave&&<button type="submit" form={formId} className="primary" disabled={busy}>{t(lang,'me.saveDraft','حفظ مسودة الإنجاز')}</button>}
 {!closed&&entry&&<>{[['submit','draft',t(lang,'me.submitAccomp','إرسال الإنجاز')],['review','submitted',t(lang,'me.independentReview','مراجعة مستقلة')],['approve','reviewed',t(lang,'me.approveClose','اعتماد الإنجاز وإغلاق المهمة')]].filter(([p,s])=>canAct(p,entry.id)&&(entry.state===s||(p==='approve'&&pending(entry.id,'approve')))).map(([action,,label])=><button type="button" key={action} className="primary" disabled={busy} onClick={()=>act(action)}>{label}</button>)}{can('record_execution')&&['submitted','reviewed'].includes(entry.state)&&<button type="button" className="secondary" disabled={busy} onClick={()=>act('return')}>{t(lang,'me.returnDraft','إعادة للمسودة')}</button>}</>}
 <button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang,'me.closeWindow','إغلاق النافذة')}</button>
 </div></section></div>;
}

'use client';
import {type FormEvent,useEffect,useState} from 'react';
import {Plus,X,FileText,Check,AlertTriangle,Clock,MinusCircle,FileCheck2,type LucideIcon} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import DocumentReferenceField from './DocumentReferenceField';

interface DirectiveData{
 directiveNumber:string;
 directiveType:string;
 issueDate:string;
 deadline?:string;
 subject:string;
 applicableModels:string[];
 complianceMethod:string;
 sourceReference:string;
 sourceDocumentVersionId?:string;
}
interface ComplianceRecord{
 id?:string;
 status:string;
 complianceDate?:string;
 complianceReference?:string;
 evidenceVersionId?:string;
 notes?:string;
}
interface MatrixAircraftCell{
 aircraft:{id:string;data?:{name?:string;model?:string}};
 compliance:ComplianceRecord|null;
}
interface MatrixRow{
 directive:{id:string;data:DirectiveData};
 aircraft:MatrixAircraftCell[];
}
interface ViewState{
 matrix?:MatrixRow[];
 states?:{id:string;label:string}[];
 types?:{id:string;label:string}[];
 aircraft:{id:string;name?:string;model?:string}[];
}
interface ComplianceModalState{
 directiveId:string;
 directiveNumber:string;
 aircraftId:string;
 aircraftName:string;
 status:string;
 complianceDate:string;
 complianceReference:string;
 evidenceVersionId:string;
 notes:string;
}

const statusIcons:Record<string,LucideIcon>={compliant:Check,in_progress:Clock,overdue:AlertTriangle,not_applicable:MinusCircle};
const statusColors:Record<string,string>={compliant:'#15803d',in_progress:'#1e73be',overdue:'#b91c1c',not_applicable:'#6b7280'};

export default function AirworthinessDirectives({permissions,onChanged}:{permissions:string[];onChanged:()=>Promise<void>}){
 const [view,setView]=useState<ViewState|null>(null);
 const [modal,setModal]=useState<DirectiveData|null>(null);
 const [complianceModal,setComplianceModal]=useState<ComplianceModalState|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [modalError,setModalError]=useState('');
 const [toast,setToast]=useState('');
 const can=permissions.includes('manage_technical');

 async function load(){
  try{
   const r=await apiFetch('/api/airworthiness-directives/compliance');
   const j=await r.json() as ViewState&{error?:string};
   if(!r.ok)throw Error(j.error||'تعذر تحميل التوجيهات الإلزامية');
   setView(j);
  }catch(e:unknown){setError(e instanceof Error?e.message:String(e))}
 }
 useEffect(()=>{let active=true;apiFetch("/api/airworthiness-directives/compliance").then(async r=>{const j=await r.json() as ViewState&{error?:string};if(!r.ok)throw Error(j.error||"تعذر تحميل التوجيهات الإلزامية");if(active)setView(j)}).catch((e:unknown)=>{if(active)setError(e instanceof Error?e.message:String(e))});return ()=>{active=false}},[]);
 useEffect(()=>{
  if(!modal&&!complianceModal)return;
  function onKey(e:KeyboardEvent){
   if(e.key==='Escape'&&!busy){setModal(null);setComplianceModal(null);setModalError('')}
  }
  window.addEventListener('keydown',onKey);
  return ()=>window.removeEventListener('keydown',onKey);
 },[modal,complianceModal,busy]);

 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setModalError('');
  try{
   const r=await apiFetch('/api/airworthiness-directives',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...modal,data:modal})});
   const j=await r.json() as {error?:string};
   if(!r.ok)throw Error(j.error||'تعذر حفظ التوجيه');
   setModal(null);
   await load();await onChanged();
   setToast('تم حفظ التوجيه');setTimeout(()=>setToast(''),3000);
  }catch(e:unknown){setModalError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }

 async function submitCompliance(payload:{directiveId:string;aircraftId:string;status:string;complianceDate?:string;complianceReference?:string;evidenceVersionId?:string;notes?:string}){
  setBusy(true);setError('');setModalError('');
  try{
   const r=await apiFetch('/api/airworthiness-directives/compliance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const j=await r.json() as {error?:string};
   if(!r.ok)throw Error(j.error||'تعذر حفظ حالة الامتثال');
   setComplianceModal(null);
   await load();await onChanged();
   setToast('تم تحديث حالة الامتثال');setTimeout(()=>setToast(''),2000);
   return true;
  }catch(e:unknown){
   const msg=e instanceof Error?e.message:String(e);
   if(complianceModal)setModalError(msg);else setError(msg);
   return false;
  }finally{setBusy(false)}
 }

 function openComplianceModal(row:MatrixRow,cell:MatrixAircraftCell,overrideStatus?:string){
  const d=row.directive.data;
  const comp=cell.compliance;
  setModalError('');
  setComplianceModal({
   directiveId:row.directive.id,
   directiveNumber:d.directiveNumber,
   aircraftId:cell.aircraft.id,
   aircraftName:cell.aircraft.data?.name||cell.aircraft.id,
   status:overrideStatus||comp?.status||'not_applicable',
   complianceDate:comp?.complianceDate||'',
   complianceReference:comp?.complianceReference||'',
   evidenceVersionId:comp?.evidenceVersionId||'',
   notes:comp?.notes||'',
  });
 }

 async function handleStatusChange(row:MatrixRow,cell:MatrixAircraftCell,newStatus:string){
  if(!newStatus)return;
  if(newStatus==='compliant'){
   openComplianceModal(row,cell,'compliant');
   return;
  }
  await submitCompliance({
   directiveId:row.directive.id,
   aircraftId:cell.aircraft.id,
   status:newStatus,
   complianceDate:cell.compliance?.complianceDate||'',
   complianceReference:cell.compliance?.complianceReference||'',
   evidenceVersionId:cell.compliance?.evidenceVersionId||'',
   notes:cell.compliance?.notes||'',
  });
 }

 async function saveCompliance(e:FormEvent){
  e.preventDefault();
  if(!complianceModal)return;
  await submitCompliance({
   directiveId:complianceModal.directiveId,
   aircraftId:complianceModal.aircraftId,
   status:complianceModal.status,
   complianceDate:complianceModal.complianceDate,
   complianceReference:complianceModal.complianceReference,
   evidenceVersionId:complianceModal.evidenceVersionId,
   notes:complianceModal.notes,
  });
 }

 const types=view?.types||[];
 const states=view?.states||[];
 const matrix=view?.matrix||[];

 return <div className="panel"><div className="sectionhead"><div><h2>التوجيهات الإلزامية (AD/SB)</h2><p>تتبّع امتثال كل طائرة للتوجيهات الإلزامية ولوائح الخدمة الإلزامية.</p></div>{can&&<button type="button" className="primary" onClick={()=>{setModalError('');setModal({directiveNumber:'',directiveType:'ad',issueDate:'',subject:'',applicableModels:[],complianceMethod:'',deadline:'',sourceReference:'',sourceDocumentVersionId:''})}}><Plus size={16}/> إضافة توجيه</button>}</div>
 {error&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!view?<p role="status">جارٍ التحميل…</p>:<>
 {!matrix.length?<div className="empty"><FileText size={36}/><h3>لا توجد توجيهات بعد</h3><p>أضف أول توجيه إلزامي لبدء تتبّع الامتثال.</p></div>:
 <div className="tablewrap"><table><thead><tr><th>رقم التوجيه</th><th>النوع</th><th>الموضوع</th><th>الإصدار</th><th>الموعد</th>{view.aircraft.map(p=><th key={p.id} className="mono" style={{fontSize:10}}>{p.name}</th>)}</tr></thead>
 <tbody>{matrix.map(row=>{const d=row.directive.data;return <tr key={row.directive.id}>
  <td><strong>{d.directiveNumber}</strong></td><td><span className="badge soon">{types.find(t=>t.id===d.directiveType)?.label||d.directiveType}</span></td>
  <td style={{maxWidth:200,overflow:'hidden',textOverflow:'ellipsis'}}>{d.subject}</td><td className="mono">{d.issueDate}</td><td className="mono">{d.deadline||'—'}</td>
  {row.aircraft.map(cell=>{const statusKey=cell.compliance?.status||'not_applicable';const Icon=statusIcons[statusKey]||MinusCircle;const color=statusColors[statusKey]||'#6b7280';const aircraftName=cell.aircraft.data?.name||cell.aircraft.id;return <td key={cell.aircraft.id} style={{textAlign:'center'}}>
   <div style={{display:'inline-flex',alignItems:'center',gap:4}}>
    {can?<select aria-label={`حالة امتثال ${d.directiveNumber} للطائرة ${aircraftName}`} value={cell.compliance?.status||''} onChange={e=>void handleStatusChange(row,cell,e.target.value)} disabled={busy} style={{fontSize:10,padding:'2px 4px',borderColor:color,color}}>
     <option value="">—</option>{states.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
    </select>:<Icon size={16} color={color}/>}
    {(can||cell.compliance)&&<button type="button" className="iconbutton" onClick={()=>openComplianceModal(row,cell)} title={cell.compliance?'تفاصيل وتعديل الامتثال':'تسجيل تفاصيل الامتثال'} aria-label={`تفاصيل الامتثال ${d.directiveNumber} للطائرة ${aircraftName}`} style={{padding:2}}><FileCheck2 size={14} color={cell.compliance?color:'#64748b'}/></button>}
   </div>
  </td>})}
 </tr>})}</tbody></table></div>}
 </>}
 {modal&&<div className="overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy){setModal(null);setModalError('')}}}><section className="modal" role="dialog" aria-modal="true" aria-label="توجيه إلزامي جديد"><div className="sectionhead"><h2>توجيه إلزامي جديد</h2><button type="button" className="iconbutton" aria-label="إغلاق" onClick={()=>{setModal(null);setModalError('')}}><X/></button></div>
 {modalError&&<p className="error" role="alert">{modalError}</p>}
 <form onSubmit={save}><fieldset disabled={busy}>
 <div className="formgrid">
  <label>رقم التوجيه *<input required value={modal.directiveNumber} onChange={e=>setModal({...modal,directiveNumber:e.target.value})} maxLength={100}/></label>
  <label>النوع *<select value={modal.directiveType} onChange={e=>setModal({...modal,directiveType:e.target.value})}>{types.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
 </div>
 <div className="formgrid"><label>تاريخ الإصدار *<input type="date" required value={modal.issueDate} onChange={e=>setModal({...modal,issueDate:e.target.value})}/></label><label>الموعد النهائي<input type="date" value={modal.deadline||''} onChange={e=>setModal({...modal,deadline:e.target.value})}/></label></div>
 <label>الموضوع *<input required value={modal.subject} onChange={e=>setModal({...modal,subject:e.target.value})} maxLength={500}/></label>
 <DocumentReferenceField label="مرجع المصدر" required value={modal.sourceReference||''} documentVersionId={modal.sourceDocumentVersionId||''} onChange={(text:string,docVersionId:string)=>setModal({...modal,sourceReference:text,sourceDocumentVersionId:docVersionId})}/>
 <label>طريقة الامتثال *<textarea required value={modal.complianceMethod} onChange={e=>setModal({...modal,complianceMethod:e.target.value})} maxLength={2000} style={{minHeight:80}}/></label>
 </fieldset><div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ التوجيه'}</button><button type="button" className="secondary" onClick={()=>{setModal(null);setModalError('')}}>إلغاء</button></div></form></section></div>}
 {complianceModal&&<div className="overlay" onClick={e=>{if(e.target===e.currentTarget&&!busy){setComplianceModal(null);setModalError('')}}}><section className="modal" role="dialog" aria-modal="true" aria-label={`امتثال ${complianceModal.directiveNumber} للطائرة ${complianceModal.aircraftName}`}><div className="sectionhead"><div><h2>امتثال التوجيه {complianceModal.directiveNumber}</h2><p className="hint">الطائرة: <span className="mono">{complianceModal.aircraftName}</span></p></div><button type="button" className="iconbutton" aria-label="إغلاق" onClick={()=>{setComplianceModal(null);setModalError('')}}><X/></button></div>
 {modalError&&<p className="error" role="alert">{modalError}</p>}
 <form onSubmit={saveCompliance}><fieldset disabled={busy||!can}>
 <div className="formgrid">
  <label>حالة الامتثال *<select value={complianceModal.status} onChange={e=>setComplianceModal({...complianceModal,status:e.target.value})}>{states.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
  <label>تاريخ الامتثال {complianceModal.status==='compliant'&&'*'}<input type="date" required={complianceModal.status==='compliant'} value={complianceModal.complianceDate} onChange={e=>setComplianceModal({...complianceModal,complianceDate:e.target.value})}/></label>
 </div>
 <DocumentReferenceField label="مرجع الامتثال" required={complianceModal.status==='compliant'} disabled={busy||!can} value={complianceModal.complianceReference||''} documentVersionId={complianceModal.evidenceVersionId||''} onChange={(text:string,docVersionId:string)=>setComplianceModal({...complianceModal,complianceReference:text,evidenceVersionId:docVersionId})}/>
 <label>ملاحظات<textarea value={complianceModal.notes} onChange={e=>setComplianceModal({...complianceModal,notes:e.target.value})} maxLength={2000} style={{minHeight:80}}/></label>
 </fieldset><div className="modalfoot">{can&&<button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ حالة الامتثال'}</button>}<button type="button" className="secondary" onClick={()=>{setComplianceModal(null);setModalError('')}}>{can?'إلغاء':'إغلاق'}</button></div></form></section></div>}
 </div>;
}

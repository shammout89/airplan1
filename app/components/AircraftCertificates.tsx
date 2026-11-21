'use client';
import {useEffect,useState,useRef} from 'react';
import {Plus,X,Upload,FileText,Trash2,Eye,AlertTriangle,Check,Clock} from 'lucide-react';
import {apiFetch} from '../client-fetch';

const statusIcons:any={valid:Check,expiring_soon:Clock,expired:AlertTriangle};
const statusColors:any={valid:'#15803d',expiring_soon:'#b45309',expired:'#b91c1c'};

export default function AircraftCertificates({permissions,onChanged}:{permissions:string[];onChanged:()=>Promise<void>}){
 const [view,setView]=useState<any>(null),[modal,setModal]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState(''),[selectedFile,setSelectedFile]=useState<File|null>(null),fileInputRef=useRef<HTMLInputElement|null>(null);
 const can=permissions.includes('manage_technical');
 async function load(){try{const r=await apiFetch('/api/aircraft-certificates'),j:any=await r.json();if(!r.ok)throw Error(j.error);setView(j)}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 function onFileChange(e:React.ChangeEvent<HTMLInputElement>){const f=e.target.files?.[0];if(!f)return;setError('');try{const allowedTypes=view?.allowedFileTypes||['application/pdf','image/jpeg','image/png'];const maxSize=view?.maxFileSize||10485760;if(!allowedTypes.includes(f.type)){throw Error(`نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG`)}if(f.size>maxSize){throw Error(`حجم الملف يتجاوز ${Math.round(maxSize/1048576)} ميجابايت`)}setSelectedFile(f)}catch(e:any){setError(e.message);e.target.value='';setSelectedFile(null)}}
 async function save(e:any){e.preventDefault();setBusy(true);setError('');try{const form=new FormData();form.set('aircraftId',modal.aircraftId);form.set('certificateType',modal.certificateType);form.set('certificateNumber',modal.certificateNumber||'');form.set('issueDate',modal.issueDate||'');form.set('expiryDate',modal.expiryDate||'');form.set('issuingAuthority',modal.issuingAuthority||'');form.set('notes',modal.notes||'');if(selectedFile)form.set('file',selectedFile);const r=await apiFetch('/api/aircraft-certificates',{method:'POST',body:form}),j:any=await r.json();if(!r.ok)throw Error(j.error);setModal(null);setSelectedFile(null);await load();await onChanged();setToast('تم حفظ الشهادة');setTimeout(()=>setToast(''),3000)}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 async function remove(id:string,type:string,aircraft:string){if(!confirm(`حذف شهادة "${view.types.find((t:any)=>t.id===type)?.label}" للطائرة ${aircraft}؟ سيُحذف الملف أيضاً.`))return;setBusy(true);try{const r=await apiFetch('/api/aircraft-certificates',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}),j:any=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged();setToast('تم حذف الشهادة');setTimeout(()=>setToast(''),2000)}catch(e:any){setToast(e.message)}finally{setBusy(false)}}
 return <div className="panel"><div className="sectionhead"><div><h2>شهادات الطائرة</h2><p>تتبّع شهادات الصلاحية والتسجيل والتأمين وتواريخ انتهائها. رفع ملفات PDF/JPG/PNG (حد أقصى 10 ميجابايت).</p></div>{can&&<button className="primary" onClick={()=>setModal({aircraftId:'',certificateType:'cofa',certificateNumber:'',issueDate:'',expiryDate:'',issuingAuthority:'',notes:''})}><Plus size={16}/> إضافة شهادة</button>}</div>
 {error&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!view?<p role="status">جارٍ التحميل…</p>:<>
 {!view.certificates.length?<div className="empty"><FileText size={36}/><h3>لا توجد شهادات بعد</h3><p>أضف أول شهادة طائرة لبدء التتبّع.</p></div>:
 <div className="tablewrap"><table><thead><tr><th>الطائرة</th><th>النوع</th><th>الرقم</th><th>الإصدار</th><th>الانتهاء</th><th>الحالة</th><th>الملف</th><th></th></tr></thead>
 <tbody>{view.certificates.map((cert:any)=>{const Icon=statusIcons[cert.status];const aircraft=view.aircraft.find((p:any)=>p.id===cert.aircraftId);const typeLabel=view.types.find((t:any)=>t.id===cert.certificateType)?.label||cert.certificateType;return <tr key={cert.id}>
  <td className="mono">{aircraft?.name||cert.aircraftId}</td><td>{typeLabel}</td><td>{cert.certificateNumber||'—'}</td><td className="mono">{cert.issueDate||'—'}</td><td className="mono">{cert.expiryDate||'—'}</td>
  <td><span style={{color:statusColors[cert.status],fontWeight:600}}><Icon size={14}/> {cert.statusLabel}</span></td>
  <td>{cert.file?<a href={'/api/documents?version='+encodeURIComponent(cert.file.versionId)} target="_blank" rel="noreferrer"><Eye size={14}/> عرض</a>:<span className="hint">—</span>}</td>
  <td>{can&&<button className="link" disabled={busy} onClick={()=>remove(cert.id,cert.certificateType,aircraft?.name||'')}><Trash2 size={14}/></button>}</td>
 </tr>})}</tbody></table></div>}
 </>}
 {modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true"><div className="sectionhead"><h2>شهادة طائرة جديدة</h2><button className="iconbutton" onClick={()=>{setModal(null);setSelectedFile(null)}}><X/></button></div>
 <form onSubmit={save}><fieldset disabled={busy}>
 <div className="formgrid">
  <label>الطائرة *<select required value={modal.aircraftId} onChange={e=>setModal({...modal,aircraftId:e.target.value})}><option value="">اختر الطائرة</option>{view.aircraft.map((p:any)=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
  <label>النوع *<select value={modal.certificateType} onChange={e=>setModal({...modal,certificateType:e.target.value})}>{view.types.map((t:any)=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
 </div>
 <div className="formgrid"><label>رقم الشهادة<input value={modal.certificateNumber} onChange={e=>setModal({...modal,certificateNumber:e.target.value})} maxLength={100}/></label><label>جهة الإصدار<input value={modal.issuingAuthority} onChange={e=>setModal({...modal,issuingAuthority:e.target.value})} maxLength={200}/></label></div>
 <div className="formgrid"><label>تاريخ الإصدار<input type="date" value={modal.issueDate} onChange={e=>setModal({...modal,issueDate:e.target.value})}/></label><label>تاريخ الانتهاء<input type="date" value={modal.expiryDate} onChange={e=>setModal({...modal,expiryDate:e.target.value})}/></label></div>
 <label>ملاحظات<textarea value={modal.notes} onChange={e=>setModal({...modal,notes:e.target.value})} maxLength={2000} style={{minHeight:60}}/></label>
 <label className="cert-file-upload"><input ref={fileInputRef} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={onFileChange} disabled={busy}/>
  <span className="cert-file-upload-label"><Upload size={16}/> {selectedFile?selectedFile.name:'اختر ملف (PDF/JPG/PNG، حد أقصى 10 ميجابايت)'}</span>
  {selectedFile&&<small className="hint">{(selectedFile.size/1024).toFixed(1)} KB — {selectedFile.type}</small>}
 </label>
 </fieldset><div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ الشهادة'}</button><button type="button" className="secondary" onClick={()=>{setModal(null);setSelectedFile(null)}}>إلغاء</button></div></form></section></div>}
 </div>;
}

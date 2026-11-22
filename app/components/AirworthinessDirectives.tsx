'use client';
import {useEffect,useState} from 'react';
import {Plus,X,FileText,Check,AlertTriangle,Clock,XCircle,MinusCircle} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import DocumentReferenceField from './DocumentReferenceField';

const statusIcons:any={compliant:Check,in_progress:Clock,overdue:AlertTriangle,not_applicable:MinusCircle};
const statusColors:any={compliant:'#15803d',in_progress:'#1e73be',overdue:'#b91c1c',not_applicable:'#6b7280'};

export default function AirworthinessDirectives({permissions,onChanged}:{permissions:string[];onChanged:()=>Promise<void>}){
 const [view,setView]=useState<any>(null),[modal,setModal]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
 const can=permissions.includes('manage_technical');
 async function load(){try{const r=await apiFetch('/api/airworthiness-directives'),j:any=await r.json();if(!r.ok)throw Error(j.error);setView(j)}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 async function save(e:any){e.preventDefault();setBusy(true);setError('');try{const r=await apiFetch('/api/airworthiness-directives',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...modal,data:modal})}),j:any=await r.json();if(!r.ok)throw Error(j.error);setModal(null);await load();await onChanged();setToast('تم حفظ التوجيه');setTimeout(()=>setToast(''),3000)}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 async function setCompliance(directiveId:string,aircraftId:string,status:string){setBusy(true);try{const r=await apiFetch('/api/airworthiness-directives/compliance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({directiveId,aircraftId,status})}),j:any=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged();setToast('تم تحديث حالة الامتثال');setTimeout(()=>setToast(''),2000)}catch(e:any){setToast(e.message)}finally{setBusy(false)}}
 return <div className="panel"><div className="sectionhead"><div><h2>التوجيهات الإلزامية (AD/SB)</h2><p>تتبّع امتثال كل طائرة للتوجيهات الإلزامية ولوائح الخدمة الإلزامية.</p></div>{can&&<button className="primary" onClick={()=>setModal({directiveNumber:'',directiveType:'ad',issueDate:'',subject:'',applicableModels:[],complianceMethod:'',deadline:'',sourceReference:''})}><Plus size={16}/> إضافة توجيه</button>}</div>
 {error&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!view?<p role="status">جارٍ التحميل…</p>:<>
 {!view.directives.length?<div className="empty"><FileText size={36}/><h3>لا توجد توجيهات بعد</h3><p>أضف أول توجيه إلزامي لبدء تتبّع الامتثال.</p></div>:
 <div className="tablewrap"><table><thead><tr><th>رقم التوجيه</th><th>النوع</th><th>الموضوع</th><th>الإصدار</th><th>الموعد</th>{view.aircraft.map((p:any)=><th key={p.id} className="mono" style={{fontSize:10}}>{p.name}</th>)}</tr></thead>
 <tbody>{view.matrix.map((row:any)=>{const d=row.directive.data;return <tr key={row.directive.id}>
  <td><strong>{d.directiveNumber}</strong></td><td><span className="badge soon">{view.types.find((t:any)=>t.id===d.directiveType)?.label||d.directiveType}</span></td>
  <td style={{maxWidth:200,overflow:'hidden',textOverflow:'ellipsis'}}>{d.subject}</td><td className="mono">{d.issueDate}</td><td className="mono">{d.deadline||'—'}</td>
  {row.aircraft.map((cell:any)=>{const Icon=statusIcons[cell.compliance?.status||'not_applicable'];const color=statusColors[cell.compliance?.status||'not_applicable'];return <td key={cell.aircraft.id} style={{textAlign:'center'}}>
   {can?<select value={cell.compliance?.status||''} onChange={e=>setCompliance(row.directive.id,cell.aircraft.id,e.target.value)} disabled={busy} style={{fontSize:10,padding:'2px 4px',borderColor:color,color}}>
    <option value="">—</option>{view.states.map((s:any)=><option key={s.id} value={s.id}>{s.label}</option>)}
   </select>:<Icon size={16} color={color}/>}
  </td>})}
 </tr>})}</tbody></table></div>}
 </>}
 {modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true"><div className="sectionhead"><h2>توجيه إلزامي جديد</h2><button className="iconbutton" onClick={()=>setModal(null)}><X/></button></div>
 <form onSubmit={save}><fieldset disabled={busy}>
 <div className="formgrid">
  <label>رقم التوجيه *<input required value={modal.directiveNumber} onChange={e=>setModal({...modal,directiveNumber:e.target.value})} maxLength={100}/></label>
  <label>النوع *<select value={modal.directiveType} onChange={e=>setModal({...modal,directiveType:e.target.value})}>{view.types.map((t:any)=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
 </div>
 <div className="formgrid"><label>تاريخ الإصدار *<input type="date" required value={modal.issueDate} onChange={e=>setModal({...modal,issueDate:e.target.value})}/></label><label>الموعد النهائي<input type="date" value={modal.deadline} onChange={e=>setModal({...modal,deadline:e.target.value})}/></label></div>
 <label>الموضوع *<input required value={modal.subject} onChange={e=>setModal({...modal,subject:e.target.value})} maxLength={500}/></label>
 <DocumentReferenceField label="مرجع المصدر" required value={modal.sourceReference||''} onChange={(text:string)=>setModal({...modal,sourceReference:text})}/>
 <label>طريقة الامتثال *<textarea required value={modal.complianceMethod} onChange={e=>setModal({...modal,complianceMethod:e.target.value})} maxLength={2000} style={{minHeight:80}}/></label>
 </fieldset><div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ التوجيه'}</button><button type="button" className="secondary" onClick={()=>setModal(null)}>إلغاء</button></div></form></section></div>}
 </div>;
}

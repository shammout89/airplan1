'use client';
import {useEffect,useState} from 'react';
import {Plus,X,Trash2} from 'lucide-react';
import {apiFetch} from '../client-fetch';

export default function AirportsManager({onChanged}:{onChanged:()=>Promise<void>}){
 const [airports,setAirports]=useState<any[]|null>(null),[modal,setModal]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
 async function load(){try{const r=await apiFetch('/api/airports'),j:any=await r.json();if(!r.ok)throw Error(j.error);setAirports(j.airports)}catch(e:any){setError(e.message)}}
 useEffect(()=>{load()},[]);
 async function save(e:any){e.preventDefault();setBusy(true);setError('');try{const r=await apiFetch('/api/airports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(modal)}),j:any=await r.json();if(!r.ok)throw Error(j.error);setModal(null);await load();await onChanged();setToast('تم حفظ المطار');setTimeout(()=>setToast(''),3000)}catch(e:any){setError(e.message)}finally{setBusy(false)}}
 async function remove(id:string,iata:string){if(!confirm(`حذف مطار ${iata}؟`))return;setBusy(true);try{const r=await apiFetch('/api/airports',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}),j:any=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged();setToast('تم حذف المطار')}catch(e:any){setToast(e.message)}finally{setBusy(false)}}
 return <div className="panel"><div className="sectionhead"><div><h2>المطارات</h2><p>قائمة المطارات المستخدمة في ترحيل الرحلات. أدخل رمز ICAO و IATA واسم المطار والمدينة والدولة.</p></div><button type="button" className="primary" onClick={()=>setModal({icaoCode:'',iataCode:'',name:'',city:'',country:''})}><Plus size={16}/> إضافة مطار</button></div>
 {error&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!airports?<p role="status">جارٍ التحميل…</p>:!airports.length?<div className="empty"><p>لا توجد مطارات بعد. أضف مطاراتك أولاً.</p></div>:
 <div className="tablewrap"><table><thead><tr><th>IATA</th><th>ICAO</th><th>الاسم</th><th>المدينة</th><th>الدولة</th><th></th></tr></thead><tbody>{airports.map((a:any)=><tr key={a.id}><td className="mono"><strong>{a.data.iataCode}</strong></td><td className="mono">{a.data.icaoCode}</td><td>{a.data.name}</td><td>{a.data.city}</td><td>{a.data.country}</td><td><button type="button" className="link" disabled={busy} onClick={()=>remove(a.id,a.data.iataCode)}><Trash2 size={14}/></button></td></tr>)}</tbody></table></div>}
 {modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true"><div className="sectionhead"><h2>{modal.id?'تعديل مطار':'مطار جديد'}</h2><button type="button" className="iconbutton" onClick={()=>setModal(null)}><X/></button></div>
 <form onSubmit={save}><fieldset disabled={busy}>
 <div className="formgrid"><label>رمز IATA (3 أحرف) *<input required maxLength={3} value={modal.iataCode} onChange={e=>setModal({...modal,iataCode:e.target.value.toUpperCase()})} placeholder="AMM" className="mono"/></label><label>رمز ICAO (4 أحرف) *<input required maxLength={4} value={modal.icaoCode} onChange={e=>setModal({...modal,icaoCode:e.target.value.toUpperCase()})} placeholder="OJAI" className="mono"/></label></div>
 <div className="formgrid"><label>اسم المطار *<input required value={modal.name} onChange={e=>setModal({...modal,name:e.target.value})} placeholder="Queen Alia International"/></label><label>المدينة *<input required value={modal.city} onChange={e=>setModal({...modal,city:e.target.value})} placeholder="Amman"/></label></div>
 <label>الدولة *<input required value={modal.country} onChange={e=>setModal({...modal,country:e.target.value})} placeholder="Jordan"/></label>
 </fieldset><div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ'}</button><button type="button" className="secondary" onClick={()=>setModal(null)}>إلغاء</button></div></form></section></div>}
 </div>;
}

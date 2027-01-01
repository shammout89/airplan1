'use client';
import {useEffect,useState} from 'react';
import {History,Plus} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';

type Plane={id:string;data?:Record<string,unknown>;[key:string]:unknown};
type Row={id:string;etag?:string;data:Record<string,string>};

export default function AircraftHistory({aircraft}:{aircraft:Plane[]}){
 const {lang}=useLanguage();
 const [rows,setRows]=useState<Row[]>([]);
 const [types,setTypes]=useState<{id:string;label:string}[]>([]);
 const [aircraftId,setAircraftId]=useState('');
 const [eventType,setEventType]=useState('transfer');
 const [date,setDate]=useState('');
 const [from,setFrom]=useState('');
 const [to,setTo]=useState('');
 const [reference,setReference]=useState('');
 const [notes,setNotes]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [message,setMessage]=useState('');
 async function load(){
  try{
   const r=await apiFetch('/api/aircraft-history');const j:any=await r.json();
   if(!r.ok)throw Error(j.error||t(lang,'history.loadError','تعذر تحميل سجل الطائرة.'));
   setRows(j.records||[]);setTypes(j.types||[]);
  }catch(e:any){setError(e.message)}
 }
 useEffect(()=>{load()},[]);
 async function save(e?:{preventDefault?:()=>void}){
  e?.preventDefault?.();if(!aircraftId||busy)return;
  setBusy(true);setError('');setMessage('');
  try{
   const r=await apiFetch('/api/aircraft-history',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data:{aircraftId,eventType,date,from,to,reference,notes}})});
   const j:any=await r.json();if(!r.ok)throw Error(j.error||'error');
   setDate('');setFrom('');setTo('');setReference('');setNotes('');
   setMessage(t(lang,'history.saved','تمت إضافة الحدث إلى سجل الطائرة.'));
   await load();
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 const name=(id:string)=>{const p=aircraft.find(a=>a.id===id);return String(p?.data?.name||id||'—')};
 const shown=aircraftId?rows.filter(r=>r.data.aircraftId===aircraftId):rows;
 return <section className="panel modulepanel" aria-label={t(lang,'history.title','سجل تاريخ الطائرة والنقل')}>
  <div className="sectionhead"><div><h2><History size={18}/> {t(lang,'history.title','سجل تاريخ الطائرة والنقل')}</h2><p>{t(lang,'history.desc','سجل أحداث الطائرة: التسجيل ونقل الملكية أو التشغيل وتغيير الإيجار والتعديلات والقبول.')}</p></div></div>
  {error&&<div className="error" role="alert">{error}</div>}{message&&<div className="notice" role="status">{message}</div>}
  <form onSubmit={save}><div className="formgrid">
   <label>{t(lang,'history.aircraft','الطائرة')}<select required value={aircraftId} onChange={e=>setAircraftId(e.target.value)}><option value="">{t(lang,'common.select','—')}</option>{aircraft.map(a=><option key={a.id} value={a.id}>{String(a.data?.name||a.id)}</option>)}</select></label>
   <label>{t(lang,'history.event','نوع الحدث')}<select value={eventType} onChange={e=>setEventType(e.target.value)}>{types.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
   <label>{t(lang,'history.date','تاريخ الحدث')}<input type="date" required value={date} onChange={e=>setDate(e.target.value)}/></label>
   <label>{t(lang,'history.from','الطرف السابق / المشغّل السابق')}<input maxLength={150} value={from} onChange={e=>setFrom(e.target.value)}/></label>
   <label>{t(lang,'history.to','الطرف الجديد / المشغّل الجديد')}<input maxLength={150} value={to} onChange={e=>setTo(e.target.value)}/></label>
   <label>{t(lang,'history.reference','المرجع')}<input maxLength={100} value={reference} onChange={e=>setReference(e.target.value)}/></label>
   <label className="aircraft-wide-field">{t(lang,'history.notes','ملاحظات')}<textarea maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></label>
  </div><div className="modalfoot"><button type="submit" className="primary" disabled={busy||!aircraftId}><Plus size={15}/> {t(lang,'history.add','إضافة الحدث')}</button></div></form>
  <div className="tablewrap"><table><thead><tr><th>{t(lang,'history.date','تاريخ الحدث')}</th><th>{t(lang,'history.aircraft','الطائرة')}</th><th>{t(lang,'history.event','نوع الحدث')}</th><th>{t(lang,'history.fromLabel','الطرف السابق')}</th><th>{t(lang,'history.toLabel','الطرف الجديد')}</th><th>{t(lang,'history.reference','المرجع')}</th></tr></thead><tbody>{shown.map(r=><tr key={r.id}><td className="mono">{r.data.date}</td><td>{name(r.data.aircraftId)}</td><td>{types.find(x=>x.id===r.data.eventType)?.label||r.data.eventType}</td><td>{r.data.from||'—'}</td><td>{r.data.to||'—'}</td><td>{r.data.reference||'—'}{r.data.notes&&<small>{r.data.notes}</small>}</td></tr>)}{!shown.length&&<tr><td colSpan={6}>{t(lang,'history.empty','لا أحداث مسجلة بعد.')}</td></tr>}</tbody></table></div>
 </section>;
}

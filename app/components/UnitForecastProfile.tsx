'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
export default function UnitForecastProfile({unit,canEdit,onChanged}:any){
 const {lang}=useLanguage();
 const [row,setRow]=useState<any>(null),[form,setForm]=useState({hoursPerDay:'',cyclesPerDay:'',reference:''}),[error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let live=true;apiFetch('/api/planning').then(async r=>{const j:any=await r.json();if(!r.ok)throw Error(j.error);const p=j.items.find((i:any)=>i.kind==='unit_profile'&&i.data.componentId===unit.id);if(live){setRow(p);setForm(p?.data||{hoursPerDay:'',cyclesPerDay:'',reference:''})}}).catch(e=>{if(live)setError(e.message)});return()=>{live=false}},[unit.id]);
 if(unit.data.counterMode!=='independent')return null;
 return <section className="panel"><h3>{t(lang,'ufp.title','معدل استخدام الوحدة المستقل')}</h3><p className="hint">{t(lang,'ufp.hint','يُستخدم لتوقع العمر والعمرة؛ لا يُستبدل بمعدل ساعات الطائرة.')}</p>{error&&<p className="error">{error}</p>}{message&&<p role="status">{message}</p>}<form onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');try{const r=await apiFetch('/api/planning',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',kind:'unit_profile',id:row?.id,etag:row?.etag,data:{...form,componentId:unit.id}})});const j:any=await r.json();if(!r.ok)throw Error(j.error);const p=await apiFetch('/api/planning');const state:any=await p.json();setRow(state.items.find((x:any)=>x.id===j.id));setMessage(t(lang,'ufp.saved','حفظ معدل استخدام الوحدة'));await onChanged?.()}catch(x:any){setError(x.message)}finally{setBusy(false)}}}><fieldset className="formfieldset" disabled={!canEdit||busy}><div className="formgrid">{[['hoursPerDay',t(lang,'ufp.hours','ساعات الوحدة / يوم')],['cyclesPerDay',t(lang,'ufp.cycles','دورات الوحدة / يوم')],['reference',t(lang,'ufp.ref','مرجع الافتراض')]].map(([k,l])=><label key={k}>{l}<input required type={k==='reference'?'text':'number'} min={0} step="any" value={(form as any)[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/></label>)}</div><button type="submit" className="secondary">{t(lang,'ufp.save','حفظ معدل الاستخدام')}</button></fieldset></form></section>;
}

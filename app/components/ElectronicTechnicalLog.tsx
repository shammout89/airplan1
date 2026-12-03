import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t,currentLang} from '../../lib/i18n';

export default function ElectronicTechnicalLog({permissions,onChanged}:{permissions:string[],onChanged:()=>Promise<void>}){
  const {lang}=useLanguage();
  const can=permissions.includes('manage_technical');
  const [items,setItems]=useState<any[]>([]);
  const [aircraft,setAircraft]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [modal,setModal]=useState<any>(null);
  const [form,setForm]=useState<any>({aircraftId:'',flightReference:'',flightDate:new Date().toISOString().slice(0,10),defects:[],deferrals:[],notes:'',rtsStatement:'Release to service per approved ETL'});
  const [busy,setBusy]=useState(false);

  async function load(){setLoading(true);setError('');try{const r=await apiFetch('/api/etl'),j:any=await r.json();if(!r.ok)throw Error(j.error);setItems(j.items||[]);setAircraft(j.aircraft||[])}catch(e:any){setError(e.message)}finally{setLoading(false)}}
  useEffect(()=>{load()},[]);

  function open(row?:any){setError('');if(row){setForm({...row.data,rtsStatement:row.data?.rts?.statement||'Release to service per approved ETL'});setModal({row})}else{setForm({aircraftId:'',flightReference:'',flightDate:new Date().toISOString().slice(0,10),defects:[],deferrals:[],notes:'',rtsStatement:'Release to service per approved ETL'});setModal({})}}
  async function save(e:any){e.preventDefault();setBusy(true);setError('');try{const body={action:'save',kind:'etl_entry',data:{aircraftId:form.aircraftId,flightReference:form.flightReference,flightDate:form.flightDate,defects:form.defects,deferrals:form.deferrals,notes:form.notes},id:modal?.row?.id,etag:modal?.row?.etag};const r=await apiFetch('/api/etl',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();if(!r.ok)throw Error(j.error);setModal(null);await load();await onChanged()}catch(e:any){setError(e.message)}finally{setBusy(false)}}
  async function act(row:any,action:string){setBusy(true);setError('');try{const r=await apiFetch('/api/etl',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id:row.id,etag:row.etag,rtsStatement:form.rtsStatement})}),j:any=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged()}catch(e:any){setError(e.message)}finally{setBusy(false)}}

  return <div className="modulegrid">
    <div className="programhero"><div><div className="eyebrow">ELECTRONIC TECHNICAL LOG</div><h2>{t(lang,'etl.title','سجل تقني إلكتروني (eTL)')}</h2><p>{t(lang,'etl.desc','سجل رحلة + أعطال + تأجيل + إفراج للخدمة بتوقيع رقمي.')}</p></div></div>
    <div className="opactions">{can&&<button type="button" className="primary" onClick={()=>open()}>{t(lang,'etl.new','إدخال eTL جديد')}</button>}<button type="button" className="secondary" onClick={load}>{t(lang,'common.refresh','تحديث')}</button></div>
    {error&&!modal&&<div className="error" role="alert">{error}</div>}
    {loading?<p>{t(lang,'common.loading','جارٍ التحميل…')}</p>:<div className="airgrid">{items.map((r:any)=><section className="panel aircard" key={r.id}><span className={'badge '+(r.state==='approved'?'ok':r.state==='reviewed'?'soon':'')}>{r.state}</span><h2>{r.data.flightReference}</h2><p>{aircraft.find(a=>a.id===r.data.aircraftId)?.data?.name||r.data.aircraftId} · {r.data.flightDate}</p><p>{t(lang,'etl.defects','أعطال')}: {r.data.defects?.length||0} · {t(lang,'etl.deferrals','تأجيلات')}: {r.data.deferrals?.length||0}</p>{r.data.rts&&<small>{t(lang,'etl.rts','إفراج')}: {r.data.rts.signer} @ {r.data.rts.signedAt}</small>}{can&&r.state!=='approved'&&<div className="opactions"><button type="button" className="secondary" onClick={()=>act(r,'submit')}>{t(lang,'common.submit','إرسال')}</button><button type="button" className="secondary" onClick={()=>act(r,'review')}>{t(lang,'common.review','مراجعة')}</button><button type="button" className="primary" onClick={()=>act(r,'approve')}>{t(lang,'common.approve','اعتماد')}</button></div>}</section>)}</div>}
    {modal&&<div className="overlay"><div className="modal"><h3>{modal.row?t(lang,'etl.edit','تعديل eTL'):t(lang,'etl.new','إدخال eTL جديد')}</h3><form onSubmit={save}>
      <label>{t(lang,'etl.aircraft','الطائرة')}<select value={form.aircraftId} onChange={e=>setForm({...form,aircraftId:e.target.value})} required><option value="">{t(lang,'common.select','—')}</option>{aircraft.map(a=><option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
      <label>{t(lang,'etl.flightRef','مرجع الرحلة')}<input value={form.flightReference} onChange={e=>setForm({...form,flightReference:e.target.value})} required/></label>
      <label>{t(lang,'etl.flightDate','تاريخ الرحلة')}<input type="date" value={form.flightDate} onChange={e=>setForm({...form,flightDate:e.target.value})} required/></label>
      <label>{t(lang,'etl.notes','ملاحظات')}<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      {error&&<div className="error" role="alert">{error}</div>}
      <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>{t(lang,'common.cancel','إلغاء')}</button><button type="submit" className="primary" disabled={busy}>{t(lang,'common.save','حفظ')}</button></div>
    </form></div></div>}
  </div>;
}

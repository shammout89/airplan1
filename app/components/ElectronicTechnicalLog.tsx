import {useEffect,useState} from 'react';
import {X} from 'lucide-react';
import {useApprovalAccess} from './ApprovalAccess';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {createEtlOutboxStore,readEtlCache,writeEtlCache} from './etl-outbox-store';
import {drainEtlOutbox,enqueueEtlSave,etlIdempotencyKey,etlSaveBody,isClientOffline,retryEtlEntry,summarizeEtlOutbox} from '../../lib/etl-outbox';
import type {EtlOutboxSummary} from '../../lib/etl-outbox';
import type {EtlEntry} from '../../lib/etl';

const emptyOutbox:EtlOutboxSummary={total:0,pending:0,conflicts:0,failed:0};

export default function ElectronicTechnicalLog({permissions,onChanged}:{permissions:string[],onChanged:()=>Promise<void>}){
  const {lang}=useLanguage();
  const can=permissions.includes('manage_technical');
  const canAct=useApprovalAccess(permissions);
  const [items,setItems]=useState<any[]>([]);
  const [aircraft,setAircraft]=useState<any[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  const [online,setOnline]=useState(true);
  const [outbox,setOutbox]=useState<EtlOutboxSummary>(emptyOutbox);
  const [syncing,setSyncing]=useState(false);
  const [modal,setModal]=useState<any>(null);
  const [form,setForm]=useState<any>({aircraftId:'',flightReference:'',flightDate:new Date().toISOString().slice(0,10),defects:[],deferrals:[],notes:'',rtsStatement:'Release to service per approved ETL'});
  const [busy,setBusy]=useState(false);

  async function refreshOutbox(){
    try{setOutbox(summarizeEtlOutbox(await createEtlOutboxStore().getAll()))}catch{setOutbox(emptyOutbox)}
  }

  async function fetchList(){
    try{
      const r=await apiFetch('/api/etl'),j:any=await r.json();
      if(!r.ok)throw Error(j.error);
      const snapshot={items:j.items||[],aircraft:j.aircraft||[]};
      setItems(snapshot.items);setAircraft(snapshot.aircraft);writeEtlCache(snapshot);
    }catch(e:any){
      const cached=readEtlCache();
      if(cached){setItems(cached.items);setAircraft(cached.aircraft);setError(t(lang,'etl.offlineCache','لا اتصال بالخادم؛ تُعرض آخر قائمة محفوظة على هذا الجهاز.'))}
      else setError(e.message);
    }
  }

  async function load(){setLoading(true);setError('');setMessage('');try{await fetchList()}finally{setLoading(false)}await refreshOutbox()}

  async function syncOutbox(){
    if(syncing)return;
    setSyncing(true);setError('');setMessage('');
    try{
      const queued=await drainEtlOutbox({store:createEtlOutboxStore(),post:async(body)=>{
        const r=await apiFetch('/api/etl',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
        return {ok:r.ok,status:r.status,text:await r.text()};
      }});
      setOutbox(summarizeEtlOutbox(queued));
      if(queued.some((e)=>e.status==='conflict'||e.status==='failed'))setError(t(lang,'etl.outboxProblem','بعض سجلات eTL في الطابور تحتاج معالجة يدوية (تعارض إصدار أو رفض من الخادم).'));
      else if(queued.length===0)setMessage(t(lang,'etl.outboxSynced','تمت مزامنة سجلات eTL المحفوظة على هذا الجهاز.'));
      await fetchList();await onChanged();
    }catch(e:any){setError(e.message)}finally{setSyncing(false)}
  }

  async function retryOutbox(){
    const store=createEtlOutboxStore();
    for(const entry of await store.getAll())if(entry.status!=='pending')await store.put(retryEtlEntry(entry));
    await syncOutbox();
  }

  useEffect(()=>{
    if(typeof window==='undefined')return;
    setOnline(navigator.onLine!==false);
    const onOnline=()=>{setOnline(true);void syncOutbox()};
    const onOffline=()=>setOnline(false);
    window.addEventListener('online',onOnline);window.addEventListener('offline',onOffline);
    void (async()=>{await load();if(navigator.onLine!==false&&(await createEtlOutboxStore().getAll()).some((e)=>e.status==='pending'))void syncOutbox()})();
    return ()=>{window.removeEventListener('online',onOnline);window.removeEventListener('offline',onOffline)};
  },[]);

  function baseForm(){return{aircraftId:'',flightReference:'',flightDate:new Date().toISOString().slice(0,10),defects:[],deferrals:[],notes:'',rtsStatement:'Release to service per approved ETL'}}
  function open(row?:any){setError('');setMessage('');if(row){setForm({...row.data,rtsStatement:row.data?.rts?.statement||'Release to service per approved ETL'});setModal({row})}else{setForm(baseForm());setModal({})}}

  async function queueOffline(data:EtlEntry,id?:string,etag?:string){
    const key=etlIdempotencyKey();
    await enqueueEtlSave(createEtlOutboxStore(),{data,id,etag},key);
    setModal(null);await refreshOutbox();
    setMessage(t(lang,'etl.savedOffline','حُفظ eTL على هذا الجهاز. سيُرسل تلقائيًا عند عودة الاتصال.'));
  }

  async function save(e:any){
    e.preventDefault();setBusy(true);setError('');setMessage('');
    const data:EtlEntry={aircraftId:form.aircraftId,flightReference:form.flightReference,flightDate:form.flightDate,defects:form.defects||[],deferrals:form.deferrals||[],notes:form.notes};
    try{
      if(isClientOffline()){await queueOffline(data,modal?.row?.id,modal?.row?.etag);return}
      const key=etlIdempotencyKey();
      const body=etlSaveBody({data,id:modal?.row?.id,etag:modal?.row?.etag},key);
      const r=await apiFetch('/api/etl',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();
      if(!r.ok)throw Error(j.error);
      setModal(null);await load();await onChanged();
    }catch(e:any){
      if(e?.name==='TypeError'||/fetch|network/i.test(String(e?.message||''))){
        await queueOffline(data,modal?.row?.id,modal?.row?.etag);return;
      }
      setError(e.message);
    }finally{setBusy(false)}
  }

  async function act(row:any,action:string){
    setBusy(true);setError('');setMessage('');
    if(isClientOffline()){setError(t(lang,'etl.actionsOnline','إجراءات الإرسال والمراجعة والاعتماد تتطلب اتصالًا بالخادم.'));setBusy(false);return}
    try{
      const r=await apiFetch('/api/etl',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id:row.id,etag:row.etag,rtsStatement:form.rtsStatement})}),j:any=await r.json();
      if(!r.ok)throw Error(j.error);await load();await onChanged();
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }

  return <div className="modulegrid">
    <div className="programhero"><div><div className="eyebrow">ELECTRONIC TECHNICAL LOG</div><h2>{t(lang,'etl.title','سجل تقني إلكتروني (eTL)')}</h2><p>{t(lang,'etl.desc','سجل رحلة + أعطال + تأجيل + إفراج للخدمة بتوقيع رقمي.')}</p></div></div>
    <div className="opactions">{can&&<button type="button" className="primary" onClick={()=>open()}>{t(lang,'etl.new','إدخال eTL جديد')}</button>}<button type="button" className="secondary" onClick={()=>void load()}>{t(lang,'common.refresh','تحديث')}</button></div>
    {!online&&<div className="notice" role="status">{t(lang,'etl.offline','وضع بلا اتصال: تُحفظ مسودات eTL على هذا الجهاز وتُزامن عند عودة الاتصال.')}</div>}
    {outbox.total>0&&<div className="notice" role="status" style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
      <span>{t(lang,'etl.outbox','صندوق eTL المحلي')}: {outbox.pending} {t(lang,'etl.outboxPending','بانتظار المزامنة')}{outbox.conflicts?` · ${outbox.conflicts} ${t(lang,'etl.outboxConflict','تعارض')}`:''}{outbox.failed?` · ${outbox.failed} ${t(lang,'etl.outboxFailed','فشل')}`:''}</span>
      <button type="button" className="secondary" disabled={syncing} onClick={()=>void syncOutbox()}>{syncing?t(lang,'etl.syncing','تتم المزامنة…'):t(lang,'etl.syncNow','مزامنة الآن')}</button>
      {outbox.conflicts+outbox.failed>0&&<button type="button" className="secondary" disabled={syncing} onClick={()=>void retryOutbox()}>{t(lang,'etl.outboxRetry','إعادة المحاولة')}</button>}
    </div>}
    {message&&!modal&&<div className="notice" role="status">{message}</div>}
    {error&&!modal&&<div className="error" role="alert">{error}</div>}
    {loading?<p>{t(lang,'common.loading','جارٍ التحميل…')}</p>:<div className="airgrid">{items.map((r:any)=><section className="panel aircard" key={r.id}><span className={'badge '+(r.state==='approved'?'ok':r.state==='reviewed'?'soon':'')}>{r.state}</span><h2>{r.data.flightReference}</h2><p>{aircraft.find(a=>a.id===r.data.aircraftId)?.data?.name||r.data.aircraftId} · {r.data.flightDate}</p><p>{t(lang,'etl.defects','أعطال')}: {r.data.defects?.length||0} · {t(lang,'etl.deferrals','تأجيلات')}: {r.data.deferrals?.length||0}</p>{r.data.rts&&<small>{t(lang,'etl.rts','إفراج')}: {r.data.rts.signer} @ {r.data.rts.signedAt}</small>}{(can||canAct('review',r.id)||canAct('approve',r.id))&&r.state!=='approved'&&<div className="opactions"><button type="button" className="secondary" onClick={()=>act(r,'submit')}>{t(lang,'common.submit','إرسال')}</button><button type="button" className="secondary" onClick={()=>act(r,'review')}>{t(lang,'common.review','مراجعة')}</button><button type="button" className="primary" onClick={()=>act(r,'approve')}>{t(lang,'common.approve','اعتماد')}</button></div>}</section>)}</div>}
    {modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true" aria-label={modal.row?t(lang,'etl.edit','تعديل eTL'):t(lang,'etl.new','إدخال eTL جديد')}><div className="sectionhead"><h3>{modal.row?t(lang,'etl.edit','تعديل eTL'):t(lang,'etl.new','إدخال eTL جديد')}</h3><button type="button" className="iconbutton" aria-label={t(lang,'common.close','إغلاق')} onClick={()=>setModal(null)}><X/></button></div><form onSubmit={save}>
      <label>{t(lang,'etl.aircraft','الطائرة')}<select value={form.aircraftId} onChange={e=>setForm({...form,aircraftId:e.target.value})} required><option value="">{t(lang,'common.select','—')}</option>{aircraft.map(a=><option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
      <label>{t(lang,'etl.flightRef','مرجع الرحلة')}<input value={form.flightReference} onChange={e=>setForm({...form,flightReference:e.target.value})} required/></label>
      <label>{t(lang,'etl.flightDate','تاريخ الرحلة')}<input type="date" value={form.flightDate} onChange={e=>setForm({...form,flightDate:e.target.value})} required/></label>
      <label>{t(lang,'etl.notes','ملاحظات')}<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      {error&&<div className="error" role="alert">{error}</div>}
      <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>{t(lang,'common.cancel','إلغاء')}</button><button type="submit" className="primary" disabled={busy}>{t(lang,'common.save','حفظ')}</button></div>
    </form></section></div>}
  </div>;
}

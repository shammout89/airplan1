import {useEffect,useState} from 'react';
import {X} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';

const EVENT_AR:Record<string,string>={'etl.approved':'اعتماد eTL','return_package.signed':'توقيع حزمة الإرجاع'};

export default function Webhooks({permissions}:{permissions:string[]}){
  const {lang}=useLanguage();
  const can=permissions.includes('configure');
  const [data,setData]=useState<any>({subscriptions:[],deliveries:[],events:[],signingConfigured:false});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [modal,setModal]=useState<any>(null);
  const [issuedSecret,setIssuedSecret]=useState<{name:string;secret:string}|null>(null);
  const [form,setForm]=useState<any>({name:'',url:'',events:[],reference:'',notes:'',enabled:true});

  async function load(){setLoading(true);setError('');try{const r=await apiFetch('/api/webhooks'),j:any=await r.json();if(!r.ok)throw Error(j.error);setData(j)}catch(e:any){setError(e.message)}finally{setLoading(false)}}
  useEffect(()=>{load()},[]);

  function open(row?:any){
    setError('');
    if(row)setForm({name:row.data.name,url:row.data.url,events:row.data.events||[],reference:row.data.reference||'',notes:row.data.notes||'',enabled:row.data.enabled!==false});
    else setForm({name:'',url:'',events:[],reference:'',notes:'',enabled:true});
    setModal({row});
  }
  async function post(body:any){
    const r=await apiFetch('/api/webhooks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();
    if(!r.ok)throw Error(j.error);
    return j;
  }
  async function save(e:any){
    e.preventDefault();setBusy(true);setError('');
    try{const j=await post({action:'save',id:modal?.row?.id,etag:modal?.row?.etag,...form});if(j.secret)setIssuedSecret({name:form.name,secret:j.secret});setModal(null);await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  async function toggle(row:any){
    setBusy(true);setError('');
    try{await post({action:'toggle',id:row.id,etag:row.etag,enabled:row.data.enabled===false});await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  async function rotate(row:any){
    setBusy(true);setError('');
    try{const j=await post({action:'rotate',id:row.id,etag:row.etag});setIssuedSecret({name:row.data.name,secret:j.secret});await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  async function dispatch(){
    setBusy(true);setError('');
    try{await post({action:'dispatch'});await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  async function emitTest(){
    setBusy(true);setError('');
    try{await post({action:'emit',type:data.events[0],data:{test:true,at:new Date().toISOString()}});await load()}catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  const eventLabel=(key:string)=>t(lang,'webhooks.event.'+key,EVENT_AR[key]||key);

  return <div className="modulegrid">
    <div className="programhero"><div><div className="eyebrow">SIGNED OUTBOUND WEBHOOKS</div><h2>{t(lang,'webhooks.title','Webhooks موقّعة (P2.3)')}</h2><p>{t(lang,'webhooks.desc','أحداث منضبطة تُرسل إلى أنظمة الشركة بتوقيع HMAC-SHA256 على الطابع الزمني ومعرّف الحدث والحمولة.')}</p></div></div>
    {!data.signingConfigured&&<div className="notice" role="status">{t(lang,'webhooks.noKey','مفتاح توقيع Webhook غير مهيأ؛ تُسجَّل الأحداث ولا تُرسل حتى يُضبط WEBHOOK_SIGNING_KEY.')}</div>}
    <div className="opactions">
      {can&&<button type="button" className="primary" onClick={()=>open()}>{t(lang,'webhooks.new','اشتراك Webhook جديد')}</button>}
      {can&&<button type="button" className="secondary" disabled={busy||!data.signingConfigured} onClick={dispatch}>{t(lang,'webhooks.dispatch','إرسال المعلّق الآن')}</button>}
      {can&&<button type="button" className="secondary" disabled={busy||!data.signingConfigured} onClick={emitTest}>{t(lang,'webhooks.test','حدث اختباري')}</button>}
      <button type="button" className="secondary" onClick={load}>{t(lang,'common.refresh','تحديث')}</button>
    </div>
    {issuedSecret&&<div className="notice" role="status">
      <strong>{t(lang,'webhooks.secretOnce','سر توقيع الاشتراك «{a}» — يُعرض مرة واحدة فقط؛ انسخه إلى مستقبل الأحداث الآن.',{a:issuedSecret.name})}</strong>
      <p className="mono" style={{overflowWrap:'anywhere'}}>{issuedSecret.secret}</p>
      <div className="opactions"><button type="button" className="secondary" onClick={()=>{void navigator.clipboard?.writeText(issuedSecret.secret)}}>{t(lang,'webhooks.copy','نسخ السر')}</button><button type="button" className="secondary" onClick={()=>setIssuedSecret(null)}>{t(lang,'webhooks.hide','إخفاء')}</button></div>
      <small>{t(lang,'webhooks.secretHint','وقّع المستقبل بـ HMAC-SHA256 على <timestamp>.<eventId>.<body> بالمفتاح نفسه؛ لن يعرضه النظام مرة أخرى.')}</small>
    </div>}
    {error&&!modal&&<div className="error" role="alert">{error}</div>}
    {loading?<p>{t(lang,'common.loading','جارٍ التحميل…')}</p>:<>
      <div className="airgrid">{data.subscriptions.map((row:any)=><section className="panel aircard" key={row.id}>
        <span className={'badge '+(row.data.enabled===false?'':'ok')}>{row.data.enabled===false?t(lang,'webhooks.disabled','معطّل'):t(lang,'webhooks.active','مفعّل')}</span>
        <h2>{row.data.name}</h2>
        <p className="mono" style={{overflowWrap:'anywhere'}}>{row.data.url}</p>
        <p>{(row.data.events||[]).map(eventLabel).join(' · ')}</p>
        <p><span className={'badge '+(row.data.secretConfigured?'ok':'overdue')}>{row.data.secretConfigured?t(lang,'webhooks.secretConfigured','سر التوقيع مهيأ'):t(lang,'webhooks.secretMissing','سر التوقيع غير مهيأ')}</span>{row.data.secretKeyId&&<small className="mono"> {row.data.secretKeyId}</small>}</p>
        {can&&<div className="opactions"><button type="button" className="secondary" onClick={()=>open(row)}>{t(lang,'common.edit','تعديل')}</button><button type="button" className="secondary" disabled={busy} onClick={()=>toggle(row)}>{row.data.enabled===false?t(lang,'webhooks.enable','تفعيل'):t(lang,'webhooks.disable','تعطيل')}</button><button type="button" className="secondary" disabled={busy} title={t(lang,'webhooks.rotateHint','يكسر التوقيع الحالي؛ حدّث المستقبل بالسر الجديد')} onClick={()=>rotate(row)}>{t(lang,'webhooks.rotate','تدوير السر')}</button></div>}
      </section>)}</div>
      <section className="panel">
        <div className="sectionhead"><h2>{t(lang,'webhooks.deliveries','آخر محاولات الإرسال')}</h2><span className="badge">{data.deliveries.length}</span></div>
        {data.deliveries.length?<table><thead><tr><th>{t(lang,'webhooks.type','الحدث')}</th><th>{t(lang,'webhooks.state','الحالة')}</th><th>{t(lang,'webhooks.attempts','المحاولات')}</th><th>{t(lang,'webhooks.http','HTTP')}</th><th>{t(lang,'webhooks.at','الوقت')}</th><th>{t(lang,'webhooks.nextAttempt','المحاولة التالية')}</th></tr></thead><tbody>{data.deliveries.map((d:any)=><tr key={d.id}><td>{eventLabel(d.type)}</td><td><span className={'badge '+(d.state==='delivered'?'ok':d.state==='failed'?'overdue':'soon')}>{d.state==='failed'&&d.nextAttemptAt?t(lang,'webhooks.retrying','سيُعاد تلقائيًا'):d.exhausted?t(lang,'webhooks.exhausted','استُنفدت المحاولات'):d.state}</span></td><td>{d.attempts}</td><td>{d.lastStatus??'—'}{d.lastError?<small> {d.lastError}</small>:null}</td><td>{new Date(d.occurredAt).toLocaleString(lang==='en'?'en-GB':'ar-JO',{timeZone:'Asia/Amman'})}</td><td>{d.nextAttemptAt?new Date(d.nextAttemptAt).toLocaleString(lang==='en'?'en-GB':'ar-JO',{timeZone:'Asia/Amman'}):'—'}</td></tr>)}</tbody></table>:<p>{t(lang,'webhooks.empty','لا توجد محاولات إرسال بعد.')}</p>}
      </section>
    </>}
    {modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true" aria-label={modal.row?t(lang,'webhooks.edit','تعديل اشتراك Webhook'):t(lang,'webhooks.new','اشتراك Webhook جديد')}><div className="sectionhead"><h3>{modal.row?t(lang,'webhooks.edit','تعديل اشتراك Webhook'):t(lang,'webhooks.new','اشتراك Webhook جديد')}</h3><button type="button" className="iconbutton" aria-label={t(lang,'common.close','إغلاق')} onClick={()=>setModal(null)}><X/></button></div><form onSubmit={save}>
      <label>{t(lang,'webhooks.name','الاسم')}<input value={form.name} onChange={e=>setForm({...form,name:e.target.value})} required/></label>
      <label>{t(lang,'webhooks.url','عنوان الاستقبال (https)')}<input value={form.url} onChange={e=>setForm({...form,url:e.target.value})} placeholder="https://company.example/hooks/aeroplan" required/></label>
      <fieldset><legend>{t(lang,'webhooks.events','الأحداث')}</legend>{data.events.map((ev:string)=><label key={ev} style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={form.events.includes(ev)} onChange={e=>setForm({...form,events:e.target.checked?[...form.events,ev]:form.events.filter((x:string)=>x!==ev)})}/>{eventLabel(ev)}</label>)}</fieldset>
      <label>{t(lang,'webhooks.reference','مرجع الاشتراك')}<input value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/></label>
      <label>{t(lang,'webhooks.notes','ملاحظات')}<textarea value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
      <label style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={form.enabled} onChange={e=>setForm({...form,enabled:e.target.checked})}/>{t(lang,'webhooks.enabled','مفعّل')}</label>
      {error&&<div className="error" role="alert">{error}</div>}
      <div className="modal-actions"><button type="button" className="secondary" onClick={()=>setModal(null)}>{t(lang,'common.cancel','إلغاء')}</button><button type="submit" className="primary" disabled={busy}>{t(lang,'common.save','حفظ')}</button></div>
    </form></section></div>}
  </div>;
}

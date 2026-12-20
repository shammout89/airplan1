'use client';
import {useLanguage} from './LanguageProvider';
import {t,currentLang} from '../../lib/i18n';
import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {Plus,X,Trash2} from 'lucide-react';
import {apiFetch} from '../client-fetch';

type FeedState={at:string;url:string;status:'ok'|'partial'|'failed';total:number;imported:number;skipped:number;failed:number;error?:string};
type Provider={id:string;name:string;authority:string;url:string;enabled:boolean;intervalHours:number;format:'json'|'csv';state:FeedState|null};
type Draft={id?:string;name:string;authority:string;url:string;intervalHours:number;enabled:boolean;format:'json'|'csv'};
type ProvidersResponse={ok?:boolean;error?:string;id?:string|null;providers?:Provider[]};
type AuthoritiesResponse={authorities?:{id:string;data:{name:string}}[]};
function errorMessage(error:unknown):string{return error instanceof Error?error.message:String(error)}

export default function AdFeedProviders({onChanged}:{onChanged:()=>Promise<void>}){
 const {lang}=useLanguage();
 const [providers,setProviders]=useState<Provider[]|null>(null),[previousId,setPreviousId]=useState<string|null>(null),[authorities,setAuthorities]=useState<string[]>([]);
 const [modal,setModal]=useState<Draft|null>(null),[pendingDelete,setPendingDelete]=useState<Provider|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
 function apply(j:ProvidersResponse){setProviders(j.providers??[]);setPreviousId(j.id??null)}
 async function load(){
  try{const r=await apiFetch('/api/ad-feed-providers'),j=await r.json() as ProvidersResponse;if(!r.ok)throw Error(j.error);apply(j)}catch(e){setError(errorMessage(e))}
  try{const r=await apiFetch('/api/directive-authorities');if(r.ok){const j=await r.json() as AuthoritiesResponse;setAuthorities((j.authorities??[]).map(a=>a.data.name))}}catch{}
 }
 useEffect(()=>{const timer=window.setTimeout(()=>{void load()},0);return()=>window.clearTimeout(timer)},[]);
 async function post(body:Record<string,unknown>){const r=await apiFetch('/api/ad-feed-providers',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j=await r.json() as ProvidersResponse;if(!r.ok)throw Error(j.error);return j}
 async function save(e:FormEvent<HTMLFormElement>){
  const lang=currentLang();e.preventDefault();if(!modal)return;setBusy(true);setError('');
  try{
   const provider={...(modal.id?{id:modal.id}:{}),name:modal.name,authority:modal.authority,url:modal.url,intervalHours:Number(modal.intervalHours),enabled:modal.enabled,format:modal.format};
   const j=await post({action:'save',provider,previousId});apply(j);setModal(null);await onChanged();setToast(t(lang,'adf.saved','تم حفظ مصدر المنشورات'));setTimeout(()=>setToast(''),3000);
  }catch(err){setError(errorMessage(err))}finally{setBusy(false)}
 }
 async function confirmDelete(){
  const lang=currentLang();if(!pendingDelete)return;setBusy(true);setError('');
  try{const j=await post({action:'delete',id:pendingDelete.id,previousId});apply(j);setPendingDelete(null);await onChanged();setToast(t(lang,'adf.deleted','تم حذف مصدر المنشورات'));setTimeout(()=>setToast(''),3000)}catch(err){setToast(errorMessage(err))}finally{setBusy(false)}
 }
 const start=(p?:Provider)=>setModal(p?{id:p.id,name:p.name,authority:p.authority,url:p.url,intervalHours:p.intervalHours,enabled:p.enabled,format:p.format}:{name:'',authority:'',url:'',intervalHours:24,enabled:true,format:'json'});
 const statusLabel=(s:FeedState['status'])=>s==='ok'?t(lang,'adf.stateOk','ناجح'):s==='partial'?t(lang,'adf.statePartial','جزئي'):t(lang,'adf.stateFailed','فشل');
 const knownAuthority=modal?.authority&&!authorities.includes(modal.authority)?modal.authority:'';
 return <div className="panel"><div className="sectionhead"><div><h3>{t(lang,'adf.title','مصادر منشورات AD')}</h3><p>{t(lang,'adf.desc','روابط الشركات المزوّدة لمنشورات AD وجدولتها. كل مصدر يُسحب وفق فاصله ويُخزَّن له آخر نتيجة. تظهر المصادر المفعّلة في شاشة AD لاحقًا.')}</p></div><button type="button" className="primary" onClick={()=>start()}><Plus size={16}/> {t(lang,'adf.add','إضافة مصدر')}</button></div>
 {error&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!providers?<p role="status">{t(lang,'common.loading','جارٍ التحميل…')}</p>:!providers.length?<div className="empty"><p>{t(lang,'adf.none','لا توجد مصادر بعد. أضف مصدر منشورات AD أولاً.')}</p></div>:
 <div className="tablewrap"><table><thead><tr><th>{t(lang,'adf.name','اسم المصدر')}</th><th>{t(lang,'adf.authority','الجهة الافتراضية')}</th><th>{t(lang,'adf.format','الصيغة')}</th><th>{t(lang,'adf.interval','فاصل السحب (ساعات)')}</th><th>{t(lang,'adf.statusCol','الحالة')}</th><th>{t(lang,'adf.last','آخر سحب')}</th><th></th></tr></thead><tbody>{providers.map(p=><tr key={p.id}>
 <td><strong>{p.name}</strong><br/><small dir="ltr" className="mono">{p.url}</small></td>
 <td>{p.authority||'—'}</td><td className="mono">{p.format.toUpperCase()}</td><td className="mono">{p.intervalHours}</td>
 <td>{p.enabled?t(lang,'adf.on','مفعّل'):t(lang,'adf.off','معطّل')}</td>
 <td>{p.state?<><span>{statusLabel(p.state.status)}</span><br/><small className="mono">{p.state.at.slice(0,16).replace('T',' ')}</small><br/><small>{t(lang,'adf.imported','مستورد')} {p.state.imported} · {t(lang,'adf.skipped','مكرر')} {p.state.skipped} · {t(lang,'adf.failed','فاشل')} {p.state.failed}</small>{p.state.error&&<><br/><small className="error" title={p.state.error}>{p.state.error}</small></>}</>:t(lang,'adf.never','لم يُسحب بعد')}</td>
 <td><button type="button" className="link" disabled={busy} onClick={()=>start(p)} aria-label={`${t(lang,'adf.edit','تعديل مصدر المنشورات')} ${p.name}`}>{t(lang,'common.edit','تعديل')}</button><button type="button" className="link" disabled={busy} onClick={()=>setPendingDelete(p)} aria-label={`${t(lang,'adf.delete','حذف مصدر المنشورات')} ${p.name}`}><Trash2 size={14}/></button></td>
 </tr>)}</tbody></table></div>}
 {modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true" aria-label={modal.id?t(lang,'adf.editTitle','تعديل مصدر المنشورات'):t(lang,'adf.newTitle','مصدر منشورات AD جديد')}><div className="sectionhead"><h2>{modal.id?t(lang,'adf.editTitle','تعديل مصدر المنشورات'):t(lang,'adf.newTitle','مصدر منشورات AD جديد')}</h2><button type="button" className="iconbutton" onClick={()=>setModal(null)} aria-label={t(lang,'common.close','إغلاق')}><X/></button></div>
 <form onSubmit={save}><fieldset disabled={busy}>
 <label>{t(lang,'adf.name','اسم المصدر')} *<input required autoFocus minLength={2} maxLength={120} value={modal.name} onChange={e=>setModal({...modal,name:e.target.value})} placeholder={t(lang,'adf.namePlaceholder','EASA AD feed')}/></label>
 <div className="formgrid">
 <label>{t(lang,'adf.authority','الجهة الافتراضية')}<select value={modal.authority} onChange={e=>setModal({...modal,authority:e.target.value})}><option value="">{t(lang,'adf.noAuthority','بدون جهة افتراضية')}</option>{authorities.map(name=><option key={name} value={name}>{name}</option>)}{knownAuthority&&<option value={knownAuthority}>{knownAuthority}</option>}</select></label>
 <label>{t(lang,'adf.format','الصيغة')}<select value={modal.format} onChange={e=>setModal({...modal,format:e.target.value as 'json'|'csv'})}><option value="json">JSON</option><option value="csv">CSV</option></select></label>
 </div>
 <label>{t(lang,'adf.url','رابط الموجز (HTTPS)')} *<input required type="url" dir="ltr" className="mono" placeholder="https://provider.example/ad-feed.json" value={modal.url} onChange={e=>setModal({...modal,url:e.target.value})}/></label>
 <div className="formgrid">
 <label>{t(lang,'adf.interval','فاصل السحب (ساعات)')} *<input required type="number" min={1} max={168} step={1} value={modal.intervalHours} onChange={e=>setModal({...modal,intervalHours:Number(e.target.value)})}/></label>
 <label className="check"><input type="checkbox" checked={modal.enabled} onChange={e=>setModal({...modal,enabled:e.target.checked})}/>{t(lang,'adf.enabled','مفعّل')}</label>
 </div>
 <p className="hint">{t(lang,'adf.formHint','رابط HTTPS فقط، وبلا شبكة داخلية. الفاصل من 1 إلى 168 ساعة.')}</p>
 </fieldset><div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?t(lang,'common.saving','جارٍ الحفظ…'):t(lang,'common.save','حفظ')}</button><button type="button" className="secondary" onClick={()=>setModal(null)}>{t(lang,'common.cancel','إلغاء')}</button></div></form></section></div>}
 {pendingDelete&&<div className="overlay" role="presentation"><section className="modal" role="dialog" aria-modal="true" aria-label={`${t(lang,'adf.confirmDelete','تأكيد حذف مصدر المنشورات')} ${pendingDelete.name}`}><div className="sectionhead"><h2>{t(lang,'adf.deleteTitle','حذف مصدر المنشورات')} {pendingDelete.name}</h2><button type="button" className="iconbutton" onClick={()=>setPendingDelete(null)} aria-label={t(lang,'common.close','إغلاق')}><X/></button></div><div className="padded"><p>{t(lang,'adf.deleteNote','سيُحذف المصدر من القائمة ويتوقف سحبه المجدول. المنشورات المستوردة سابقًا تبقى كما هي.')}</p></div><div className="modalfoot"><button type="button" className="primary" disabled={busy} onClick={confirmDelete}>{busy?t(lang,'adf.deleting','جارٍ الحذف…'):t(lang,'adf.deleteBtn','حذف المصدر')}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setPendingDelete(null)}>{t(lang,'common.cancel','إلغاء')}</button></div></section></div>}
 </div>;
}

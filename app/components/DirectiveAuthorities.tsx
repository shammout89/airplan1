'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect,useState} from 'react';
import type {FormEvent} from 'react';
import {Plus,X,Trash2} from 'lucide-react';
import {apiFetch} from '../client-fetch';

interface AuthorityItem { id:string; etag:string; data:{name:string}; created?:string }
interface AuthorityDraft { id?:string; etag?:string; name:string }
interface AuthoritiesResponse { error?:string; authorities?:AuthorityItem[] }
function errorMessage(error:unknown):string{return error instanceof Error?error.message:String(error)}

export default function DirectiveAuthorities({onChanged}:{onChanged:()=>Promise<void>}){
 const {lang}=useLanguage();
 const [authorities,setAuthorities]=useState<AuthorityItem[]|null>(null),[modal,setModal]=useState<AuthorityDraft|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
 async function load(){try{const r=await apiFetch('/api/directive-authorities'),j=await r.json() as AuthoritiesResponse;if(!r.ok)throw Error(j.error);setAuthorities(j.authorities??[])}catch(e){setError(errorMessage(e))}}
 useEffect(()=>{const timer=window.setTimeout(()=>{void load()},0);return()=>window.clearTimeout(timer)},[]);
 async function save(e:FormEvent<HTMLFormElement>){const lang=currentLang();e.preventDefault();setBusy(true);setError('');try{const r=await apiFetch('/api/directive-authorities',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(modal)}),j=await r.json() as AuthoritiesResponse;if(!r.ok)throw Error(j.error);setModal(null);await load();await onChanged();setToast(t(lang,'da.saved','تم حفظ الجهة المصدرة'));setTimeout(()=>setToast(''),3000)}catch(err){setError(errorMessage(err))}finally{setBusy(false)}}
 async function remove(id:string,name:string){const lang=currentLang();if(!confirm(t(lang,'da.confirmDelete','حذف الجهة المصدرة')+' '+name+t(lang,"pd14862b0","؟")))return;setBusy(true);try{const r=await apiFetch('/api/directive-authorities',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}),j=await r.json() as AuthoritiesResponse;if(!r.ok)throw Error(j.error);await load();await onChanged();setToast(t(lang,'da.deleted','تم حذف الجهة المصدرة'))}catch(err){setToast(errorMessage(err))}finally{setBusy(false)}}
 return <div className="panel"><div className="sectionhead"><div><h3>{t(lang,'da.title','الجهات المصدرة للتوجيهات')}</h3><p>{t(lang,'da.desc','قائمة الجهات المصدرة المعتمدة (FAA/EASA/GACA…) التي تظهر في حقل «الجهة المصدرة» الإلزامي بنموذج التوجيه الإلزامي. أضف أي جهة هنا لتظهر مباشرة في النموذج.')}</p></div><button type="button" className="primary" onClick={()=>setModal({name:''})}><Plus size={16}/> {t(lang,'da.add','إضافة جهة')}</button></div>
 {error&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!authorities?<p role="status">{t(lang,'common.loading','جارٍ التحميل…')}</p>:!authorities.length?<div className="empty"><p>{t(lang,'da.none','لا توجد جهات بعد. أضف الجهات المصدرة أولاً.')}</p></div>:
 <div className="tablewrap"><table><thead><tr><th>{t(lang,'da.name','الاسم')}</th><th>{t(lang,'da.added','أُضيفت')}</th><th></th></tr></thead><tbody>{authorities.map(a=><tr key={a.id}><td>{a.data.name}</td><td className="mono">{a.created?a.created.slice(0,10):'—'}</td><td><button type="button" className="link" disabled={busy} onClick={()=>remove(a.id,a.data.name)} aria-label={`${t(lang,'da.delete','حذف الجهة المصدرة')} ${a.data.name}`}><Trash2 size={14}/></button><button type="button" className="link" disabled={busy} onClick={()=>setModal({id:a.id,etag:a.etag,name:a.data.name})} aria-label={`${t(lang,'da.edit','تعديل الجهة المصدرة')} ${a.data.name}`}>{t(lang,'common.edit','تعديل')}</button></td></tr>)}</tbody></table></div>}
 {modal&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true"><div className="sectionhead"><h2>{modal.id?t(lang,'da.editTitle','تعديل جهة مصدرة'):t(lang,'da.newTitle','جهة مصدرة جديدة')}</h2><button type="button" className="iconbutton" onClick={()=>setModal(null)} aria-label={t(lang,'common.close','إغلاق')}><X/></button></div>
 <form onSubmit={save}><fieldset disabled={busy}>
 <label>{t(lang,'da.authorityName','اسم الجهة المصدرة')} *<input required autoFocus maxLength={150} value={modal.name} onChange={e=>setModal({...modal,name:e.target.value})} placeholder={t(lang,"pf12230fd","FAA / GACA (السعودية) / EASA")}/></label>
 <p className="hint">{t(lang,'da.nameHint','الاسم يظهر نصاً في حقل الجهة المصدرة بنموذج التوجيه، وفي مصفوفة الامتثال وملف CSV للسلطة التنظيمية.')}</p>
 </fieldset><div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?t(lang,'common.saving','جارٍ الحفظ…'):t(lang,'common.save','حفظ')}</button><button type="button" className="secondary" onClick={()=>setModal(null)}>{t(lang,'common.cancel','إلغاء')}</button></div></form></section></div>}
 </div>;
}

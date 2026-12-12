'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {attachmentCategoriesFromSetting,type AttachmentCategoryItem,attachmentCategoryFileError,attachmentAcceptString} from '../../lib/attachment-categories';

export default function AttachmentCategoriesField({modelKey,recordId,value,onChange}:{modelKey:string;recordId:string|null;value:unknown[];onChange:(next:unknown[])=>void}){
 const {lang}=useLanguage();
 const [categories,setCategories]=useState<AttachmentCategoryItem[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [rowErrors,setRowErrors]=useState<Record<string,string>>({});
 useEffect(()=>{let live=true;(async()=>{try{const r=await apiFetch('/api/settings');const j:unknown=await r.json();if(!r.ok)throw new Error(j.error);const s=(j.settings||[]).find((x:unknown)=>x.kind==='attachment_categories'&&(x.code===modelKey||x.code==='list'&&modelKey==='lease_contract'));setCategories(attachmentCategoriesFromSetting(s));}catch(e:unknown){if(live)setError(e.message)}})();return()=>{live=false}},[modelKey]);
 if(!recordId) return <small className="hint">{t(lang,'attach.saveFirst','احفظ السجل أولًا لتمكين رفع المرفقات.')}</small>;
 const activeCats=categories.filter(c=>c.active!==false);
 const existing=(catId:string)=>(value||[]).find((a:unknown)=>a.categoryId===catId);
 async function upload(cat:AttachmentCategoryItem,file:File,replace:boolean){
  const err=attachmentCategoryFileError(cat,file.name,file.size);
  if(err){setRowErrors(prev=>({...prev,[cat.id]:err}));return;}
  setRowErrors(prev=>{const n={...prev};delete n[cat.id];return n;});
  setError('');setBusy(true);
  try{
   const fd=new FormData();fd.append('action','upload');fd.append('kind',modelKey);fd.append('recordId',String(recordId));fd.append('categoryId',cat.id);fd.append('file',file,file.name);
   const r=await apiFetch('/api/attachments',{method:'POST',body:fd});const j:unknown=await r.json();if(!r.ok)throw new Error(j.error);
   onChange(Array.isArray(j.attachments)?j.attachments:(value||[]));
  }catch(e:unknown){setError(e.message)}finally{setBusy(false)}
 }
 async function remove(versionId:string){
  setBusy(true);setError('');
  try{
   const r=await apiFetch('/api/attachments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'remove',kind:modelKey,recordId,versionId})});const j:unknown=await r.json();if(!r.ok)throw new Error(j.error);
   onChange(Array.isArray(j.attachments)?j.attachments:(value||[]).filter((a:unknown)=>a.versionId!==versionId));
  }catch(e:unknown){setError(e.message)}finally{setBusy(false)}
 }
 return <div className="lease-attachments">
  <div className="lease-attachments-head"><h4>{t(lang,'attach.title','مرفقات (تصنيفات مُعرّفة)')}</h4><small className="hint">{t(lang,'attach.hint','لكل تصنيف مرفق واحد (اختياري). القيود تُعرّف من «تهيئة النظام ← تصنيفات المرفقات».')}</small></div>
  {error&&<p className="error" role="alert">{error}</p>}
  {activeCats.length===0&&(
   <div className="lease-attachments-empty" role="status">
    <span>{t(lang,'attach.none','لا توجد تصنيفات مفعّلة لهذا النموذج. أضفها من «تهيئة النظام ← تصنيفات المرفقات» (اختياري).')}</span>
   </div>
  )}
  <div className="lease-category-grid" role="list">
   {activeCats.map((cat:AttachmentCategoryItem)=>{
     const ex=existing(cat.id);
     const state=ex?'saved':'empty';
     return <div key={cat.id} className={'lease-cat-card lease-cat-'+state} role="listitem">
      <div className="lease-cat-head">
       <strong className="lease-cat-label">{cat.label}</strong>
       <span className={'lease-cat-badge lease-cat-badge-'+state}>{state==='saved'?t(lang,'attach.saved','محفوظ'):t(lang,'attach.empty','فارغ')}</span>
      </div>
      <small className="lease-cat-constraints">{cat.extensions.join(', ')} · {t(lang,'attach.limit','حد')} {cat.maxSizeMB} {t(lang,'attach.mb','م.ب.')}</small>
      {rowErrors[cat.id]&&<small className="lease-cat-error" role="alert">{rowErrors[cat.id]}</small>}
      {ex&&<div className="lease-cat-saved"><a href={'/api/documents?version='+encodeURIComponent(ex.versionId)} target="_blank" rel="noreferrer">{ex.name}</a><span className="lease-attachment-size">{(Number(ex.size)/1024).toFixed(1)}  {t(lang,"pb82f53db","ك.ب.")}</span><button type="button" className="iconbutton" aria-label={t(lang,'attach.remove','إزالة')} disabled={busy} onClick={()=>remove(ex.versionId)}><span>×</span></button></div>}
      <div className="lease-cat-actions">
       <label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)upload(cat,f,!!ex);e.currentTarget.value=''}} aria-label={ex?t(lang,'attach.replace','استبدال'):t(lang,'attach.upload','رفع')}/>{ex?t(lang,'attach.replace','استبدال'):t(lang,'attach.upload','رفع')}</label>
      </div>
     </div>;
   })}
  </div>
 </div>;
}
'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {attachmentCategoriesFromSetting,type AttachmentCategoryItem,attachmentCategoryFileError,attachmentAcceptString} from '../../lib/attachment-categories';

export default function AttachmentCategoriesField({modelKey,recordId,value,onChange}:{modelKey:string;recordId:string|null;value:any[];onChange:(next:any[])=>void}){
 const [categories,setCategories]=useState<AttachmentCategoryItem[]>([]);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [pending,setPending]=useState<Record<string,File>>({});
 useEffect(()=>{let live=true;(async()=>{try{const r=await apiFetch('/api/settings');const j:any=await r.json();if(!r.ok)throw new Error(j.error);const s=(j.settings||[]).find((x:any)=>x.kind==='attachment_categories'&&(x.code===modelKey||x.code==='list'&&modelKey==='lease_contract'));setCategories(attachmentCategoriesFromSetting(s));}catch(e:any){if(live)setError(e.message)}})();return()=>{live=false}},[modelKey]);
 if(!recordId) return <small className="hint">احفظ السجل أولًا لتمكين رفع المرفقات.</small>;
 const activeCats=categories.filter(c=>c.active!==false);
 const existing=(catId:string)=>(value||[]).find((a:any)=>a.categoryId===catId);
 async function upload(cat:AttachmentCategoryItem,file:File){
  const err=attachmentCategoryFileError(cat,file.name,file.size);if(err){setError(err);return;}
  setError('');setBusy(true);
  try{
   const fd=new FormData();fd.append('action','upload');fd.append('kind',modelKey);   fd.append('recordId',String(recordId));fd.append('categoryId',cat.id);fd.append('file',file,file.name);
   const r=await apiFetch('/api/attachments',{method:'POST',body:fd});const j:any=await r.json();if(!r.ok)throw new Error(j.error);
   onChange(Array.isArray(j.attachments)?j.attachments:(value||[]));
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 async function remove(versionId:string){
  setBusy(true);setError('');
  try{
   const r=await apiFetch('/api/attachments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'remove',kind:modelKey,recordId,versionId})});const j:any=await r.json();if(!r.ok)throw new Error(j.error);
   onChange(Array.isArray(j.attachments)?j.attachments:(value||[]).filter((a:any)=>a.versionId!==versionId));
  }catch(e:any){setError(e.message)}finally{setBusy(false)}
 }
 return <div className="lease-attachments">
  <div className="lease-attachments-head"><h4>مرفقات (تصنيفات مُعرّفة)</h4><small className="hint">لكل تصنيف مرفق واحد (اختياري). القيود تُعرّف من «تهيئة النظام ← تصنيفات المرفقات».</small></div>
  {error&&<p className="error" role="alert">{error}</p>}
  {activeCats.length===0&&<small className="hint">لا توجد تصنيفات مفعّلة لهذا النموذج.</small>}
  <div className="lease-category-list">
   {activeCats.map((cat:AttachmentCategoryItem)=>{
     const ex=existing(cat.id);
     return <div key={cat.id} className="lease-category-row">
      <div className="lease-category-info"><strong>{cat.label}</strong><small className="hint">{cat.extensions.join(', ')} · حد {cat.maxSizeMB} م.ب.</small></div>
      <div className="lease-category-actions">
       {ex&&<span className="lease-attachment-item saved"><a href={'/api/documents?version='+encodeURIComponent(ex.versionId)} target="_blank" rel="noreferrer">{ex.name}</a><span className="lease-attachment-size">{(Number(ex.size)/1024).toFixed(1)} ك.ب.</span><button type="button" className="iconbutton" aria-label="إزالة" disabled={busy} onClick={()=>remove(ex.versionId)}><span>×</span></button></span>}
       <label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)upload(cat,f);e.currentTarget.value=''}} aria-label={ex?'استبدال':'رفع'}/>{ex?'استبدال':'رفع'}</label>
      </div>
     </div>;
   })}
  </div>
 </div>;
}

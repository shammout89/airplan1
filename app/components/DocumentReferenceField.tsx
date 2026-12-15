'use client';
import {useEffect,useState} from 'react';
import {FileText, Link2, X} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
type DocVersion = { versionId: string; fileName: string; revision: string; docCode: string; docTitle: string; digest: string };

/**
 * DocumentReferenceField: a hybrid field that accepts BOTH a text reference
 * (for external systems like ACARS, FDR, paper ATL) AND an optional link
 * to a published document in the system's document library.
 *
 * UI:
 *   [text input....................] [📋 ربط]
 *   └ if linked: 📄 filename.pdf — [عرض] [إزالة]
 *
 * When the user clicks t(lang,"pc91b0e1d","ربط"), a dropdown of published documents appears.
 * Selecting one fills the text field with the document's file name and
 * stores the version ID for the link.
 */
export default function DocumentReferenceField({
 label,value='',documentVersionId='',onChange,required=false,disabled=false,placeholder
}:{label:string;value?:string;documentVersionId?:string;onChange:(text:string,docVersionId:string)=>void;required?:boolean;disabled?:boolean;placeholder?:string}){
 const {lang}=useLanguage();
 const ph=placeholder||t(lang,'drf.placeholder','اكتب مرجعاً نصياً أو اربط وثيقة من المكتبة');
 const [docs,setDocs]=useState<DocVersion[]>([]);
 const [showPicker,setShowPicker]=useState(false);
 const [linkedDoc,setLinkedDoc]=useState<DocVersion | null>(null);

 useEffect(()=>{
  apiFetch('/api/documents').then(r=>r.ok?r.json():null).then((j: unknown)=>{
   const data = (j && typeof j === 'object') ? j as Record<string,unknown> : null;
   if(!data) return;
   if(data){
    // Flatten: collect all published versions with their parent document info
    const versions: DocVersion[]=[];
    for(const doc of (data.documents as Record<string,unknown>[] )||[]){
     const docVersions=((data.versions as Record<string,unknown>[] )||[]).filter((v: Record<string,unknown>)=>v.document_id===doc.id&&v.published);
     for(const v of docVersions){
      versions.push({versionId:String(v.id),fileName:String(v.file_name),revision:String(v.revision),docCode:String(doc.code),docTitle:String((doc.data as Record<string,unknown>)?.title||doc.code),digest:String(v.digest)});
     }
    }
    setDocs(versions);
    // Find currently linked doc
    if(documentVersionId){
     const found=versions.find(v=>v.versionId===documentVersionId);
     if(found)setLinkedDoc(found);
    }
  }}).catch(()=>{});
 },[documentVersionId]);

 function linkDoc(versionId:string){
  if(!versionId){setLinkedDoc(null);onChange(value,'');return;}
  const doc=docs.find(d=>d.versionId===versionId);
  if(doc){
   setLinkedDoc(doc);
   // Fill the text field with the document name if empty or if it was the previous linked name
   const textToUse=value&&!linkedDoc?value:doc.fileName;
   onChange(textToUse,versionId);
  }
  setShowPicker(false);
 }

 function unlinkDoc(){
  setLinkedDoc(null);
  onChange(value,'');
 }

 return <label className="doc-ref-field">
  <span>{label}{required&&<span className="required-mark" aria-hidden="true"> *</span>}</span>
  <div className="doc-ref-input-row">
   <input type="text" aria-label={label} value={value} required={required} disabled={disabled} placeholder={ph}
    onChange={e=>onChange(e.target.value,documentVersionId)}
    className={linkedDoc?'doc-ref-linked':''}/>
   {!disabled&&<button type="button" className="doc-ref-link-btn" aria-expanded={showPicker} aria-haspopup="dialog" onClick={()=>setShowPicker(!showPicker)} title={t(lang,'drf.linkTitle','ربط وثيقة من المكتبة')}>
    <Link2 size={14}/> {t(lang,'drf.link','ربط')}
   </button>}
  </div>
  {showPicker&&!disabled&&(
   <select className="doc-ref-picker" autoFocus onChange={e=>linkDoc(e.target.value)} value="">
    <option value="">{t(lang,'drf.choosePublished','— اختر وثيقة منشورة —')}</option>
    {docs.map(d=><option key={d.versionId} value={d.versionId}>{d.docCode} / {d.revision} — {d.fileName}</option>)}
   </select>
  )}
  {linkedDoc&&(
   <div className="doc-ref-linked-info">
    <FileText size={13}/>
    <a href={'/api/documents?version='+encodeURIComponent(linkedDoc.versionId)} target="_blank" rel="noreferrer">
     {linkedDoc.docCode} / {linkedDoc.revision} — {linkedDoc.fileName}
    </a>
    <button type="button" className="doc-ref-unlink" onClick={unlinkDoc} disabled={disabled} title={t(lang,'drf.unlinkTitle','إزالة الربط')}><X size={12}/></button>
   </div>
  )}
 </label>;
}

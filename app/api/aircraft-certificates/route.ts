import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeCertificate,validateCertFile,ALLOWED_CERT_FILE_TYPES,MAX_CERT_FILE_SIZE,certificateStatus,certificateExpiryError} from '../../../lib/fleet-compliance';
import {currentSetting} from '../../../lib/settings';
import {certificateItemsFromSetting,certificateExpiryRequiredIds} from '../../../lib/certificate-types';
import {issuingAuthorityItemsFromSetting,issuingAuthorityWriteError} from '../../../lib/issuing-authorities';
import {placeOfIssueItemsFromSetting,placeOfIssueWriteError} from '../../../lib/places-of-issue';
import {certificateIssueDateError,certificateExpiryDateError,certificateEffectiveDateError,certificateValidityMonthsError} from '../../../lib/certificate-issue-date';
import {readWriteBody} from '../../../lib/payload';
export const dynamic='force-dynamic';
export async function GET(req:Request){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope,{flights:'none'});
 const aircraftId=new URL(req.url).searchParams.get('aircraftId');
 const certs=c.items.filter((r:any)=>r.kind==='aircraft_certificate').filter((r:any)=>!aircraftId||r.data.aircraftId===aircraftId);
 // Attach file metadata from document_versions
 const result=certs.map((r:any)=>{const ids=Array.isArray(r.data.fileVersionIds)?r.data.fileVersionIds:(r.data.fileVersionId?[r.data.fileVersionId]:[]);const files=ids.map((id:string)=>{const v=c.versions.find((ver:any)=>ver.id===id);return v?{name:v.file_name,size:Number(v.size),type:v.content_type,versionId:v.id}:null}).filter(Boolean);const v=files[0]??null;return{id:r.id,aircraftId:r.data.aircraftId,certificateType:r.data.certificateType,certificateNumber:r.data.certificateNumber,issueDate:r.data.issueDate,expiryDate:r.data.expiryDate,issuingAuthority:r.data.issuingAuthority,notes:r.data.notes,placeOfIssue:r.data.placeOfIssue||'',regulationReference:r.data.regulationReference||'',validityMonths:r.data.validityMonths||0,effectiveDate:r.data.effectiveDate||'',status:certificateStatus(r.data.expiryDate).id,statusLabel:certificateStatus(r.data.expiryDate).label,reviewState:r.data.reviewState||'approved',reviewedBy:r.data.reviewedBy||'',reviewedAt:r.data.reviewedAt||'',approvedBy:r.data.approvedBy||'',approvedAt:r.data.approvedAt||'',rejectionReason:r.data.rejectionReason||'',file:v,files,etag:r.etag,created:r.created,updated:r.updated}});
 const aircraft=c.records.filter((r:any)=>r.kind==='aircraft'&&r.data.profileStatus==='verified').map((r:any)=>({id:r.id,name:r.data.name,model:r.data.model}));
 // Synchronized type list: the settings-managed list (certificate_types/list) drives
 // the form dropdown; labels for deactivated types still resolve for old records.
 const certItems=certificateItemsFromSetting(await currentSetting(env.DB!,a.scope,'certificate_types','list'));
 // Synchronized managed authority list drives the form dropdown; legacy free-text
 // values of old records still display (the tolerant reader covers old rows).
 const authorityItems=issuingAuthorityItemsFromSetting(await currentSetting(env.DB!,a.scope,'issuing_authorities','list'));
 const placeItems=placeOfIssueItemsFromSetting(await currentSetting(env.DB!,a.scope,'places_of_issue','list'));
 return Response.json({certificates:result,aircraft,types:certItems,authorities:authorityItems,placesOfIssue:placeItems,expiryRequiredTypes:certificateExpiryRequiredIds(certItems),allowedFileTypes:ALLOWED_CERT_FILE_TYPES,maxFileSize:MAX_CERT_FILE_SIZE});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);
 const db=env.DB!,bucket=env.BUCKET!;
 const contentType=req.headers.get('Content-Type')||'';
 // Certificate approval workflow: draft/submitted -> approved/rejected.
 if(contentType.startsWith('application/json')){
  const probe:any=await req.clone().json().catch(()=>({}));
  if(['submit','approve','reject'].includes(probe.action)){
   const act=String(probe.action);
   if(!probe.id)throw new AccessError('معرف الشهادة مطلوب',400);
   const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
   const old=c.items.find((r:any)=>r.id===probe.id&&r.kind==='aircraft_certificate');
   if(!old)throw new AccessError('الشهادة غير موجودة',404);
   if(probe.etag&&probe.etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
   const cur=String(old.data.reviewState||'approved');
   const now=new Date().toISOString();
   let data:any={...old.data};
   if(act==='submit'){
    requirePermission(a,'manage_technical');
    if(!['draft','rejected'].includes(cur))throw new AccessError('لا يمكن إرسال الشهادة في حالتها الحالية',409);
    data={...data,reviewState:'submitted',submittedBy:a.userId,submittedAt:now};delete data.rejectionReason;delete data.reviewedBy;delete data.reviewedAt;delete data.approvedBy;delete data.approvedAt;
   }else{
    requirePermission(a,'approve');
    if(cur!=='submitted')throw new AccessError('الشهادة غير مرسلة للاعتماد',409);
    if(act==='approve'){
      if(old.data.expiryDate&&String(old.data.expiryDate)<now.slice(0,10)&&!probe.allowExpired)throw new AccessError('لا يمكن اعتماد شهادة منتهية',409);
      data={...data,reviewState:'approved',reviewedBy:a.userId,reviewedAt:now,approvedBy:a.userId,approvedAt:now};delete data.rejectionReason;
    }else{
      const reason=String(probe.reason||'').trim();
      if(reason.length<3)throw new AccessError('سبب الرفض مطلوب',400);
      data={...data,reviewState:'rejected',reviewedBy:a.userId,reviewedAt:now,rejectionReason:reason};delete data.approvedBy;delete data.approvedAt;
    }
   }
   await commitDomain(db,a,lock,old,'aircraft_certificate',old.code||String(old.id),data,old.state||'active',{modified:a.userId},[],()=>[],`شهادة طائرة ${old.data.aircraftId}: ${act}`);
   await releaseWrite(lease);lease=null;
   return Response.json({ok:true,id:old.id,reviewState:data.reviewState});
  }
 }
 requirePermission(a,'manage_technical');
 // Handle multipart form data for file upload
 let certId:string='',aircraftId:string,certificateType:string,certificateNumber:string='',issueDate:string='',expiryDate:string='',issuingAuthority:string='',notes:string='',placeOfIssue:string='',regulationReference:string='',validityMonths:string='',effectiveDate:string='',uploadedFiles:any[]=[];
 if(contentType.startsWith('multipart/form-data')){
  const form=await req.formData();
  certId=String(form.get('id')||'');
  aircraftId=String(form.get('aircraftId')||'');
  certificateType=String(form.get('certificateType')||'');
  certificateNumber=String(form.get('certificateNumber')||'');
  issueDate=String(form.get('issueDate')||'');
  expiryDate=String(form.get('expiryDate')||'');
  issuingAuthority=String(form.get('issuingAuthority')||'');
  notes=String(form.get('notes')||'');
  placeOfIssue=String(form.get('placeOfIssue')||'');
  regulationReference=String(form.get('regulationReference')||'');
  validityMonths=String(form.get('validityMonths')||'');
  effectiveDate=String(form.get('effectiveDate')||'');
  const fs=form.getAll('file').filter((x:any)=>x instanceof File) as File[];
  uploadedFiles=await Promise.all(fs.map(async (f:File)=>{let content=await f.text();if(f.type==='application/pdf'||f.type.startsWith('image/')){const buf=await f.arrayBuffer();content=Buffer.from(buf).toString('base64')}return {name:f.name,type:f.type,size:f.size,content}}));
 }else{
  // JSON body without file
  const b:any=await readWriteBody(req);certId=b.id||'';aircraftId=b.aircraftId;certificateType=b.certificateType;certificateNumber=b.certificateNumber||'';issueDate=b.issueDate||'';expiryDate=b.expiryDate||'';issuingAuthority=b.issuingAuthority||'';notes=b.notes||'';placeOfIssue=b.placeOfIssue||'';regulationReference=b.regulationReference||'';validityMonths=b.validityMonths||'';effectiveDate=b.effectiveDate||'';
 }
 // Synchronized managed list: unknown ids are rejected, deactivated ids only pass
 // when the save updates an existing record of that type (checked after `old` is
 // loaded). Strict checks run before any file/bucket write so a rejected save
 // leaves no orphan object.
 const certItems=certificateItemsFromSetting(await currentSetting(db,a.scope,'certificate_types','list'));
 const certTypeItem=certItems.find(i=>i.id===certificateType);
 if(!certTypeItem)throw Error('نوع الشهادة غير معتمد. أضفه أو فعّله من الإعدادات ← تهيئة النظام ← أنواع شهادات الطائرات');
 // Type-aware mandatory expiry (built-in renewable documents + custom types marked
 // «يتطلب تاريخ انتهاء» in the managed list).
 const expiryErr=certificateExpiryError(certificateType,expiryDate,certItems);
 if(expiryErr)throw Error(expiryErr);
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const aircraft=c.records.find((r:any)=>r.id===aircraftId&&r.kind==='aircraft');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 if(aircraft.data?.profileStatus!=='verified')throw new AccessError('أكمل بطاقة الطائرة والتحقق منها قبل إصدار شهادة',409);
 requireAircraftIdInScope(a,aircraftId);
 // An id selects the existing certificate to update (edit/renew). Without an id a
 // new independent record is created even when another certificate of the same
 // aircraft+type already exists.
 const old=certId?c.items.find((r:any)=>r.id===certId&&r.kind==='aircraft_certificate'):undefined;
 if(certId&&!old)throw new AccessError('الشهادة غير موجودة',404);
 if(old&&(old.data.aircraftId!==aircraftId||old.data.certificateType!==certificateType))throw Error('لا يمكن تغيير الطائرة أو نوع الشهادة عند تعديل شهادة قائمة');
 if(!certTypeItem.active&&!old)throw Error('نوع الشهادة «'+certTypeItem.label+'» معطّل في الإعدادات؛ فعّله من «أنواع شهادات الطائرات» لحفظ شهادة جديدة به');
 // Synchronized managed authority list: same rule as types — any values rejected
 // for new records, legacy free-text values kept when updating the same record (the
 // write rule also accepts empty since the field is optional). Runs before any
 // file/bucket write so a rejected save leaves no orphan object.
 const authorityErr=issuingAuthorityWriteError(issuingAuthority,issuingAuthorityItemsFromSetting(await currentSetting(db,a.scope,'issuing_authorities','list')),old?.data?.issuingAuthority||'');
 if(authorityErr)throw Error(authorityErr);
 const placeErr=placeOfIssueWriteError(placeOfIssue,placeOfIssueItemsFromSetting(await currentSetting(db,a.scope,'places_of_issue','list')),old?.data?.placeOfIssue||'');
 if(placeErr)throw Error(placeErr);
 const issueErr=certificateIssueDateError(issueDate);
 if(issueErr)throw Error(issueErr);
 const expiryDateErr=certificateExpiryDateError(expiryDate);
 if(expiryDateErr)throw Error(expiryDateErr);
 if(issueDate&&expiryDate&&expiryDate<issueDate)throw Error('تاريخ الانتهاء قبل الإصدار');
 const effectiveErr=certificateEffectiveDateError(effectiveDate);
 if(effectiveErr)throw Error(effectiveErr);
 if(issueDate&&effectiveDate&&effectiveDate<issueDate)throw Error('تاريخ السريان قبل الإصدار');
 const validityErr=certificateValidityMonthsError(validityMonths);
 if(validityErr)throw Error(validityErr);
 if(!String(regulationReference||'').trim())throw Error('المرجع التنظيمي مطلوب');
 // Validate and store files if provided (supports multiple files per certificate).
 // The record id scopes the document id and storage path so two certificates of the
 // same aircraft+type never collide in document_versions or the bucket.
 const recordId=old?.id||crypto.randomUUID();
 const documentId=aircraftId+'|'+certificateType+'|'+recordId;
 const now=new Date().toISOString();
 const oldIds=Array.isArray(old?.data?.fileVersionIds)?old.data.fileVersionIds:(old?.data?.fileVersionId?[old.data.fileVersionId]:[]);
 let fileVersionIds:string[]=[];
 let fileMeta:{name:string;size:number;type:string;digest:string}|null=null;
 if(uploadedFiles.length){
  // Remove previous files (bucket + document_versions) before storing the new set.
  for(const oid of oldIds){
   const v=await db.prepare('SELECT id,storage_key FROM document_versions WHERE id=? AND workspace_id=?').bind(oid,a.scope).first() as any;
   if(v?.storage_key)await bucketDelete(env.BUCKET!,String(v.storage_key)).catch(()=>{});
   await db.prepare('DELETE FROM document_versions WHERE id=? AND workspace_id=?').bind(oid,a.scope).run();
  }
  for(let i=0;i<uploadedFiles.length;i++){
   const file=uploadedFiles[i];
   const sanitized=validateCertFile(file);
   const content=file.content||'';
   if(!content)throw Error('محتوى الملف فارغ');
   let buffer:Buffer;
   if(file.type==='application/pdf'||file.type.startsWith('image/')){buffer=Buffer.from(content,'base64')}
   else{buffer=Buffer.from(content,'utf8')}
   const digestArray=await crypto.subtle.digest('SHA-256',new Uint8Array(buffer));const digest=Array.from(new Uint8Array(digestArray),b=>b.toString(16).padStart(2,'0')).join('');
   const storageKey=`certificates/${a.scope}/${aircraftId}/${certificateType}/${recordId}/${i+1}-${sanitized}`;
   await bucket.put(storageKey,buffer);
   const versionId=crypto.randomUUID();
   await db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId,a.scope,documentId,String(i+1),storageKey,sanitized,file.type,String(buffer.length),digest,'شهادة طائرة',a.userId,now,now).run();
   fileVersionIds.push(versionId);
   if(i===0)fileMeta={name:sanitized,size:buffer.length,type:file.type,digest};
  }
 }
 if(!uploadedFiles.length){
  // Preserve existing files when no replacement is given.
  fileVersionIds=oldIds.slice();
 }
 const valid=normalizeCertificate({aircraftId,certificateType,certificateNumber,issueDate,expiryDate,issuingAuthority,notes,placeOfIssue,regulationReference,validityMonths:validityMonths?Number(validityMonths):undefined,effectiveDate,fileVersionIds},old,aircraft,recordId);
 const result=await commitDomain(db,a,lock,old,'aircraft_certificate',valid.code,valid,'active',{modified:a.userId},[],()=>[],`شهادة طائرة ${aircraft.data.name}: ${certTypeItem.label||certificateType}${fileMeta?' — رفع ملف '+fileMeta.name:''}`,recordId);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
export async function DELETE(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 const db=env.DB!,b:any=await readWriteBody(req);
 if(!b.id)throw Error('معرف الشهادة مطلوب');
 const c=await domainContext(db,a.scope);
 const cert=c.items.find((r:any)=>r.id===b.id&&r.kind==='aircraft_certificate');
 if(!cert)throw new AccessError('الشهادة غير موجودة',404);
 // Delete the certificate record, its document_versions row and the stored object together;
 // keeping the row after deleting the object would break future backups (missing file).
 const certIds=Array.isArray(cert.data.fileVersionIds)?cert.data.fileVersionIds:(cert.data.fileVersionId?[cert.data.fileVersionId]:[]);
 for(const vid of certIds){const v=c.versions.find((ver:any)=>ver.id===vid);if(v){await bucketDelete(env.BUCKET!,v.storage_key).catch(()=>{});await db.prepare('DELETE FROM document_versions WHERE id=? AND workspace_id=?').bind(v.id,a.scope).run()}}
 const now=new Date().toISOString();
 await db.batch([db.prepare('DELETE FROM extension_items WHERE id=? AND workspace_id=?').bind(b.id,a.scope),db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(),a.scope,`${a.email} — حذف شهادة طائرة: ${cert.data.certificateType} للطائرة ${cert.data.aircraftId}`,now)]);
 return Response.json({ok:true});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
async function bucketDelete(bucket:any,key:string){if(bucket.delete)return bucket.delete(key);if(bucket.remove)return bucket.remove(key)}

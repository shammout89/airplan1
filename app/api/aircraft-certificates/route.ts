import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeCertificate,validateCertFile,ALLOWED_CERT_FILE_TYPES,MAX_CERT_FILE_SIZE,certificateStatus,certificateExpiryError} from '../../../lib/fleet-compliance';
import {currentSetting} from '../../../lib/settings';
import {certificateItemsFromSetting,certificateExpiryRequiredIds} from '../../../lib/certificate-types';
import {issuingAuthorityItemsFromSetting,issuingAuthorityWriteError} from '../../../lib/issuing-authorities';
import {readWriteBody} from '../../../lib/payload';
export const dynamic='force-dynamic';
export async function GET(req:Request){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope,{flights:'none'});
 const aircraftId=new URL(req.url).searchParams.get('aircraftId');
 const certs=c.items.filter((r:unknown)=>r.kind==='aircraft_certificate').filter((r:unknown)=>!aircraftId||r.data.aircraftId===aircraftId);
 // Attach file metadata from document_versions
 const result=certs.map((r:unknown)=>{const v=c.versions.find((ver:unknown)=>ver.id===r.data.fileVersionId);return{id:r.id,aircraftId:r.data.aircraftId,certificateType:r.data.certificateType,certificateNumber:r.data.certificateNumber,issueDate:r.data.issueDate,expiryDate:r.data.expiryDate,issuingAuthority:r.data.issuingAuthority,notes:r.data.notes,status:certificateStatus(r.data.expiryDate).id,statusLabel:certificateStatus(r.data.expiryDate).label,file:v?{name:v.file_name,size:Number(v.size),type:v.content_type,versionId:v.id}:null,etag:r.etag,created:r.created,updated:r.updated}});
 const aircraft=c.records.filter((r:unknown)=>r.kind==='aircraft').map((r:unknown)=>({id:r.id,name:r.data.name,model:r.data.model}));
 // Synchronized type list: the settings-managed list (certificate_types/list) drives
 // the form dropdown; labels for deactivated types still resolve for old records.
 const certItems=certificateItemsFromSetting(await currentSetting(env.DB!,a.scope,'certificate_types','list'));
 // Synchronized managed authority list drives the form dropdown; legacy free-text
 // values of old records still display (the tolerant reader covers old rows).
 const authorityItems=issuingAuthorityItemsFromSetting(await currentSetting(env.DB!,a.scope,'issuing_authorities','list'));
 return Response.json({certificates:result,aircraft,types:certItems,authorities:authorityItems,expiryRequiredTypes:certificateExpiryRequiredIds(certItems),allowedFileTypes:ALLOWED_CERT_FILE_TYPES,maxFileSize:MAX_CERT_FILE_SIZE});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 const db=env.DB!,bucket=env.BUCKET!;
 const contentType=req.headers.get('Content-Type')||'';
 // Handle multipart form data for file upload
 let aircraftId:string,certificateType:string,certificateNumber:string='',issueDate:string='',expiryDate:string='',issuingAuthority:string='',notes:string='',file:{name:string;type:string;size:number;content?:string}={name:'',type:'',size:0};
 if(contentType.startsWith('multipart/form-data')){
  const form=await req.formData();
  aircraftId=String(form.get('aircraftId')||'');
  certificateType=String(form.get('certificateType')||'');
  certificateNumber=String(form.get('certificateNumber')||'');
  issueDate=String(form.get('issueDate')||'');
  expiryDate=String(form.get('expiryDate')||'');
  issuingAuthority=String(form.get('issuingAuthority')||'');
  notes=String(form.get('notes')||'');
  const f=form.get('file') as File|null;
  if(f){file={name:f.name,type:f.type,size:f.size,content:await f.text()};
   // For binary files, read as ArrayBuffer and convert to base64
   if(f.type==='application/pdf'||f.type.startsWith('image/')){const buf=await f.arrayBuffer();file.content=Buffer.from(buf).toString('base64')}
  }
 }else{
  // JSON body without file
  const b:unknown=await readWriteBody(req);aircraftId=b.aircraftId;certificateType=b.certificateType;certificateNumber=b.certificateNumber||'';issueDate=b.issueDate||'';expiryDate=b.expiryDate||'';issuingAuthority=b.issuingAuthority||'';notes=b.notes||'';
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
 const aircraft=c.records.find((r:unknown)=>r.id===aircraftId&&r.kind==='aircraft');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 requireAircraftIdInScope(a,aircraftId);
 const old=c.items.find((r:unknown)=>r.kind==='aircraft_certificate'&&r.data.aircraftId===aircraftId&&r.data.certificateType===certificateType&&r.state==='active');
 if(!certTypeItem.active&&!old)throw Error('نوع الشهادة «'+certTypeItem.label+'» معطّل في الإعدادات؛ فعّله من «أنواع شهادات الطائرات» لحفظ شهادة جديدة به');
 // Synchronized managed authority list: same rule as types — unknown values rejected
 // for new records, legacy free-text values kept when updating the same record (the
 // write rule also accepts empty since the field is optional). Runs before any
 // file/bucket write so a rejected save leaves no orphan object.
 const authorityErr=issuingAuthorityWriteError(issuingAuthority,issuingAuthorityItemsFromSetting(await currentSetting(db,a.scope,'issuing_authorities','list')),old?.data?.issuingAuthority||'');
 if(authorityErr)throw Error(authorityErr);
 // Validate file if provided
 let fileVersionId:string|null=null,fileMeta:{name:string;size:number;type:string;digest:string}|null=null;
 if(file.name){
  const sanitized=validateCertFile(file);
  const content=file.content||'';
  if(!content)throw Error('محتوى الملف فارغ');
  // Decode base64 if needed
  let buffer:Buffer;
  if(file.type==='application/pdf'||file.type.startsWith('image/')){buffer=Buffer.from(content,'base64')}
  else{buffer=Buffer.from(content,'utf8')}
  const digestArray=await crypto.subtle.digest('SHA-256',new Uint8Array(buffer));const digest=Array.from(new Uint8Array(digestArray),b=>b.toString(16).padStart(2,'0')).join('');
  const storageKey=`certificates/${a.scope}/${aircraftId}/${certificateType}/${sanitized}`;
  // Always store/overwrite the object: the row digest is updated below, and the backup
  // engine verifies bucket bytes against the row digest, so they must never diverge.
  await bucket.put(storageKey,buffer);
  fileMeta={name:sanitized,size:buffer.length,type:file.type,digest};
  // Store the certificate file as a document_versions entry. The (document_id,revision) index
  // is unique, so a re-upload must UPDATE the existing row instead of inserting a new id
  // (INSERT OR IGNORE with a fresh UUID would leave data.fileVersionId pointing nowhere).
  const now=new Date().toISOString();
  const documentId=aircraftId+'|'+certificateType;
  const existingVersion=await db.prepare('SELECT id,digest FROM document_versions WHERE workspace_id=? AND document_id=? AND revision=?').bind(a.scope,documentId,'1').first();
  let versionId:string;
  if(existingVersion){versionId=String(existingVersion.id);await db.prepare('UPDATE document_versions SET storage_key=?,file_name=?,content_type=?,size=?,digest=?,uploaded_by=?,published=? WHERE id=? AND workspace_id=?').bind(storageKey,sanitized,file.type,String(buffer.length),digest,a.userId,now,versionId,a.scope).run();}
  else{versionId=crypto.randomUUID();await db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId,a.scope,documentId,'1',storageKey,sanitized,file.type,String(buffer.length),digest,'شهادة طائرة',a.userId,now,now).run();}
  fileVersionId=versionId;
 }
 const valid=normalizeCertificate({aircraftId,certificateType,certificateNumber,issueDate,expiryDate,issuingAuthority,notes},old,aircraft);
 if(fileVersionId)valid.fileVersionId=fileVersionId;
 // Preserve existing fileVersionId if not replacing
 if(!fileVersionId&&old?.data?.fileVersionId)valid.fileVersionId=old.data.fileVersionId;
 const result=await commitDomain(db,a,lock,old,'aircraft_certificate',valid.code,valid,'active',{modified:a.userId},[],()=>[],`شهادة طائرة ${aircraft.data.name}: ${certTypeItem.label||certificateType}${fileMeta?' — رفع ملف '+fileMeta.name:''}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
export async function DELETE(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 const db=env.DB!,b:unknown=await readWriteBody(req);
 if(!b.id)throw Error('معرف الشهادة مطلوب');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const cert=c.items.find((r:unknown)=>r.id===b.id&&r.kind==='aircraft_certificate');
 if(!cert)throw new AccessError('الشهادة غير موجودة',404);
 // Delete the certificate record, its document_versions row and the stored object together;
 // keeping the row after deleting the object would break future backups (missing file).
 if(cert.data.fileVersionId){const v=c.versions.find((ver:unknown)=>ver.id===cert.data.fileVersionId);if(v){await bucketDelete(env.BUCKET!,v.storage_key).catch(()=>{});await db.prepare('DELETE FROM document_versions WHERE id=? AND workspace_id=?').bind(v.id,a.scope).run()}}
 const now=new Date().toISOString();
 await db.batch([db.prepare('DELETE FROM extension_items WHERE id=? AND workspace_id=?').bind(b.id,a.scope),db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(),a.scope,`${a.email} — حذف شهادة طائرة: ${cert.data.certificateType} للطائرة ${cert.data.aircraftId}`,now)]);
 return Response.json({ok:true});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
async function bucketDelete(bucket:unknown,key:string){if(bucket.delete)return bucket.delete(key);if(bucket.remove)return bucket.remove(key)}

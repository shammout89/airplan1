// 0.37.0 — Opening balance evidence documents API.
// Lets the aircraft form attach one or more supporting documents (PDF/PNG/JPG/
// DOCX/XLSX) that prove where the opening FH/FC values came from at counterAsOf.
//
// Storage mirrors aircraft certificates:
//  - document_versions row with document_id `${aircraftId}|opening_balance`
//  - storage_key opening-balance/${scope}/${aircraftId}/${versionId}
//  - SHA-256 digest verified on every download
//  - bucket object + row deleted together (otherwise backups break)
//
// The aircraft row records the list of versionIds in counterEvidenceFileIds.
// We do NOT mutate the aircraft row here — the form patches counterEvidenceFileIds
// through the normal aircraft save endpoint. This keeps the upload path simple
// (one file write, one row insert) and lets the user delete a single attachment
// without touching aircraft identity.
import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext} from '../../../lib/domain';
import {
 validateOpeningBalanceFile,
 openingBalanceDocumentId,
 openingBalanceStorageKey,
 projectOpeningBalanceFile,
 assertUnderFileCap,
 openingBalanceDocTypeKnown,
 openingBalanceDocTypeLabel,
 openingBalanceNoteForType,
 openingBalanceTypeFromNote,
 OPENING_BALANCE_DOC_TYPES,
 OPENING_BALANCE_REQUIRED_TYPES,
 DEFAULT_OPENING_BALANCE_DOC_TYPE,
 ALLOWED_OPENING_BALANCE_FILE_TYPES,
 MAX_OPENING_BALANCE_FILE_SIZE,
 MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT,
} from '../../../lib/opening-balance-files';
import {readWriteBody} from '../../../lib/payload';

export const dynamic='force-dynamic';

// GET /api/aircraft-opening-balance?aircraftId=...
// Returns the list of evidence files attached to the aircraft, plus the
// allowed file types and size cap so the form can render hints.
export async function GET(req:Request){try{
 const a=await access(),db=env.DB!;
 const aircraftId=new URL(req.url).searchParams.get('aircraftId');
 if(!aircraftId)throw Error('معرف الطائرة مطلوب');
 await requireAircraftIdInScope(a,aircraftId);
 const documentId=openingBalanceDocumentId(aircraftId);
 const rows=(await db.prepare('SELECT * FROM document_versions WHERE workspace_id=? AND document_id=? ORDER BY created ASC').bind(a.scope,documentId).all()).results;
 const files=rows.map(projectOpeningBalanceFile);
 return Response.json({
  aircraftId,
  files,
  types:OPENING_BALANCE_DOC_TYPES,
  requiredTypes:OPENING_BALANCE_REQUIRED_TYPES,
  allowedFileTypes:ALLOWED_OPENING_BALANCE_FILE_TYPES,
  allowedFileExtensions:['.pdf','.jpg','.jpeg','.png','.docx','.xlsx'],
  maxFileSize:MAX_OPENING_BALANCE_FILE_SIZE,
  maxFiles:MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT,
 });
}catch(e){return failure(e)}}

// POST /api/aircraft-opening-balance (multipart/form-data)
//  - aircraftId (string, required)
//  - file (File, required)
// Returns the new versionId + projected file metadata. The form then adds
// the versionId to counterEvidenceFileIds when saving the aircraft.
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();
 requirePermission(a,'manage_technical');
 lease=await acquireWrite(a,req);
 const db=env.DB!,bucket=env.BUCKET!;
 if(!bucket)throw Error('مخزن الملفات غير متاح');
 const contentType=req.headers.get('Content-Type')||'';
 if(!contentType.startsWith('multipart/form-data'))throw Error('الطلب يجب أن يكون multipart/form-data');
 if(Number(req.headers.get('content-length')||0)>11*1024*1024)throw Error('الحد الأقصى للطلب 11 MiB');
 const form=await req.formData();
 const aircraftId=String(form.get('aircraftId')||'');
 if(!aircraftId)throw Error('معرف الطائرة مطلوب');
 const file=form.get('file');
 if(!(file instanceof File)||file.size===0)throw Error('اختر ملفًا غير فارغ');
 // Verify the aircraft exists and is in the user's scope.
 const ctx=await domainContext(db,a.scope);
 const aircraft=ctx.records.find((r:Record<string,unknown>)=>r.id===aircraftId&&r.kind==='aircraft');
 if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 await requireAircraftIdInScope(a,aircraftId);
 // Enforce the per-aircraft file cap before any bucket write.
 const documentId=openingBalanceDocumentId(aircraftId);
 const existing=(await db.prepare('SELECT id FROM document_versions WHERE workspace_id=? AND document_id=?').bind(a.scope,documentId).all()).results;
 assertUnderFileCap(existing.length);
 // Document type comes from the form's type picker. An any non-empty value
 // is refused instead of being stored, so the taxonomy cannot drift; a missing
 // value falls back to «other» for older clients.
 const requestedType=String(form.get('type')||'').trim();
 if(requestedType&&!openingBalanceDocTypeKnown(requestedType))throw new AccessError('نوع المستند غير معروف',422);
 const docType=requestedType||DEFAULT_OPENING_BALANCE_DOC_TYPE;
 // Validate name/extension/content-type/size.
 const validated=validateOpeningBalanceFile({name:file.name,type:file.type,size:file.size});
 // Read bytes and verify magic bytes (renamed-extension defense).
 const bytes=await file.arrayBuffer();
 const head=new Uint8Array(bytes.slice(0,8));
 const extOk=
  (validated.ext==='pdf'&&new TextDecoder().decode(head.slice(0,5))==='%PDF-')||
  (['docx','xlsx'].includes(validated.ext)&&head[0]===80&&head[1]===75)||
  (validated.ext==='png'&&head[0]===137&&head[1]===80)||
  (['jpg','jpeg'].includes(validated.ext)&&head[0]===255&&head[1]===216);
 if(!extOk)throw Error('محتوى الملف لا يطابق امتداده');
 // Compute digest and store the object.
 const digestArray=await crypto.subtle.digest('SHA-256',bytes);
 const digest=Array.from(new Uint8Array(digestArray),b=>b.toString(16).padStart(2,'0')).join('');
 const versionId=crypto.randomUUID();
 const storageKey=openingBalanceStorageKey(a.scope,aircraftId,versionId);
 await bucket.put(storageKey,bytes,{httpMetadata:{contentType:file.type},customMetadata:{digest,aircraftId,uploadedBy:a.userId}});
 // Insert the document_versions row. The (document_id,revision) index is unique;
 // we use the versionId as the revision string so multiple files coexist.
 const now=new Date().toISOString();
 try{
  await db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
   .bind(versionId,a.scope,documentId,versionId,storageKey,validated.name,file.type,String(bytes.byteLength),digest,openingBalanceNoteForType(docType),a.userId,now,now).run();
 }catch(e){
  // Roll back the bucket write if the row insert failed (orphan guard).
  await bucket.delete(storageKey).catch(()=>{});
  throw e;
 }
 await db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)')
  .bind(crypto.randomUUID(),a.scope,`${a.email} — رفع مستند دليل رصيد افتتاحي للطائرة ${aircraftId}: ${validated.name} [${openingBalanceDocTypeLabel(docType)}] (${bytes.byteLength} بايت)`,now).run();
 const projected=projectOpeningBalanceFile({
  id:versionId,file_name:validated.name,content_type:file.type,size:String(bytes.byteLength),
  digest,note:openingBalanceNoteForType(docType),uploaded_by:a.userId,created:now,revision:versionId,
 });
 return Response.json({ok:true,aircraftId,versionId,file:projected});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}

// DELETE /api/aircraft-opening-balance (JSON body {aircraftId, versionId})
// Removes the bucket object and the document_versions row together. The form
// is responsible for also removing the versionId from counterEvidenceFileIds
// when saving the aircraft.
export async function DELETE(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();
 requirePermission(a,'manage_technical');
 lease=await acquireWrite(a,req);
 const db=env.DB!,bucket=env.BUCKET!;
 const b= await readWriteBody(req);
 const aircraftId=String(b.aircraftId||''),versionId=String(b.versionId||'');
 if(!aircraftId||!versionId)throw Error('معرف الطائرة ومعرف المستند مطلوبان');
 await requireAircraftIdInScope(a,aircraftId);
 const documentId=openingBalanceDocumentId(aircraftId);
 const row=await db.prepare('SELECT * FROM document_versions WHERE id=? AND workspace_id=? AND document_id=?').bind(versionId,a.scope,documentId).first();
 if(!row)throw new AccessError('المستند غير موجود',404);
 // Delete the bucket object first; tolerate already-missing objects.
 const storageKey=String(row.storage_key||'');
 await bucketDelete(bucket,storageKey).catch(()=>{});
 await db.batch([
  db.prepare('DELETE FROM document_versions WHERE id=? AND workspace_id=?').bind(versionId,a.scope),
  db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(),a.scope,`${a.email} — حذف مستند دليل رصيد افتتاحي للطائرة ${aircraftId}: ${row.file_name} [${openingBalanceDocTypeLabel(openingBalanceTypeFromNote(row.note))}]`,new Date().toISOString()),
 ]);
 return Response.json({ok:true,aircraftId,versionId});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
// R2Bucket exposes .delete(key); legacy MinIO/SDK stores expose .remove(key).
// Same pattern as the aircraft-certificates route — `any` is intentional because
// the Workers R2 type and the self-host storage adapter diverge on this name.
async function bucketDelete(bucket:unknown,key:string){const b=bucket as Record<string,unknown>;if(typeof b.delete==='function')return (b.delete as (k:string)=>Promise<void>)(key);if(typeof b.remove==='function')return (b.remove as (k:string)=>Promise<void>)(key)}

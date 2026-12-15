import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {planningContext} from '../../../lib/planning-context';
import {componentAircraftId} from '../../../lib/component-tree';
import {validateCertFile,ALLOWED_CERT_FILE_TYPES,MAX_CERT_FILE_SIZE} from '../../../lib/fleet-compliance';
import {readWriteBody} from '../../../lib/payload';
export const dynamic='force-dynamic';
// v0.31.0 — ملف وثيقة الإصدار المرفق لسجل المكوّن (EASA Form 1 / FAA 8130-3 ممسوحًا).
// الملف يُخزَّن في مخزن الكائنات بمفتاح components/{workspace}/{componentId}/release-doc/{name}
// مع صف في document_versions (document_id='component|{componentId}', revision='1') يحمل البصمة،
// ويشير إليه حقل releaseDocFileVersionId داخل بيانات المكوّن — نفس نمط شهادات الطائرات،
// لذا يرث النسخ الاحتياطي الكامل والتحقق من البصمة دون أي تغيير في المخطط.
// القفل: الرفع والحذف في المسودة فقط («السجل مقفل بعد الإرسال للمراجعة»)، والعرض متاح للجميع عبر /api/documents?version=.
const DOC_REVISION='1';
const documentId=(componentId:string)=>'component|'+componentId;
async function loadComponent(db:D1Database,scope:string,componentId:string){
 if(!componentId||typeof componentId!=='string')throw Error('معرف المكوّن مطلوب');
 const row=await db.prepare("SELECT * FROM planning_items WHERE id=? AND workspace_id=? AND kind='component'").bind(componentId,scope).first() as Record<string,unknown>|null;
 if(!row)throw new AccessError('السجل غير موجود',404);
 return {...row,data:JSON.parse(String(row.data))} as Record<string,unknown>;
}
function magicError(ext:string,head:Uint8Array):string|null{
 if(ext==='.pdf'&&new TextDecoder().decode(head.slice(0,5))!=='%PDF-')return 'محتوى الملف لا يطابق امتداده (PDF)';
 if(ext==='.png'&&(head[0]!==137||head[1]!==80))return 'محتوى الملف لا يطابق امتداده (PNG)';
 if(['.jpg','.jpeg'].includes(ext)&&(head[0]!==255||head[1]!==216))return 'محتوى الملف لا يطابق امتداده (JPEG)';
 return null;
}
async function versionRow(db:D1Database,scope:string,versionId:string,componentId:string){
 return await db.prepare('SELECT id,storage_key,file_name,content_type,size FROM document_versions WHERE id=? AND workspace_id=? AND document_id=? AND revision=?').bind(versionId,scope,documentId(componentId),DOC_REVISION).first() as Record<string,unknown>|null;
}
async function bucketDelete(bucket:unknown,key:string|null){if(!key)return;const b=bucket as Record<string, (k:string)=>Promise<unknown>>;if(b.delete)return b.delete(key);if(b.remove)return b.remove(key)}
export async function GET(req:Request){try{
 const a=await access(),url=new URL(req.url),componentId=url.searchParams.get('componentId')||'';
 const old=await loadComponent(env.DB!,a.scope,componentId);
 const v=(old.data as Record<string,unknown>).releaseDocFileVersionId?await versionRow(env.DB!,a.scope,String((old.data as Record<string,unknown>).releaseDocFileVersionId),componentId):null;
 return Response.json({file:v?{name:v.file_name,size:Number(v.size),type:v.content_type,versionId:v.id}:null,editable:old.state==='draft',state:old.state,allowedFileTypes:ALLOWED_CERT_FILE_TYPES,maxFileSize:MAX_CERT_FILE_SIZE});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'edit_planning');lease=await acquireWrite(a,req);
 const db=env.DB!,bucket=env.BUCKET!,contentType=req.headers.get('Content-Type')||'';
 if(!contentType.startsWith('multipart/form-data'))throw Error('طلب رفع الملف غير صحيح');
 const form=await req.formData();
 const componentId=String(form.get('componentId')||''),etag=String(form.get('etag')||'');
 const f=form.get('file') as File|null;
 if(!f||!(f instanceof File)||f.size===0)throw Error('اختر ملف وثيقة الإصدار بحجم لا يتجاوز 10 ميجابايت');
 // Validate the file before touching any storage so a rejected upload leaves no orphan object.
 const sanitized=validateCertFile({name:f.name,type:f.type,size:f.size});
 const ext=sanitized.toLowerCase().match(/\.[^.]+$/)?.[0]||'';
 const bytes=new Uint8Array(await f.arrayBuffer());
 if(!bytes.byteLength||bytes.byteLength>MAX_CERT_FILE_SIZE)throw Error('حجم الملف يتجاوز 10 ميجابايت');
 const magic=magicError(ext,bytes.slice(0,5));if(magic)throw Error(magic);
 const digest=Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex');
 const c=await planningContext(db,a.scope),old=await loadComponent(db,a.scope,componentId);
 if(old.state!=='draft')throw new AccessError('السجل مقفل بعد الإرسال للمراجعة',409);
 if(!etag||etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
 const oldAid=componentAircraftId(old,c.items as Record<string,unknown>[]);if(oldAid)await requireAircraftIdInScope(a,oldAid);
 const storageKey=`components/${a.scope}/${componentId}/release-doc/${sanitized}`;
 const previous=(old.data as Record<string,unknown>).releaseDocFileVersionId?await versionRow(db,a.scope,String((old.data as Record<string,unknown>).releaseDocFileVersionId),componentId):null;
 // Re-upload keeps the same (document_id,revision) row and thus the same version id;
 // a first upload inserts a fresh version id, mirroring the aircraft-certificates pattern.
 const now=new Date().toISOString(),token=crypto.randomUUID();
 const existingVersion=await db.prepare('SELECT id FROM document_versions WHERE workspace_id=? AND document_id=? AND revision=?').bind(a.scope,documentId(componentId),DOC_REVISION).first();
 let versionId:string;
 const versionWrite=existingVersion?(versionId=String(existingVersion.id),db.prepare('UPDATE document_versions SET storage_key=?,file_name=?,content_type=?,size=?,digest=?,uploaded_by=?,published=? WHERE id=? AND workspace_id=? AND document_id=? AND revision=?').bind(storageKey,sanitized,f.type,String(bytes.byteLength),digest,a.userId,now,versionId,a.scope,documentId(componentId),DOC_REVISION)):(versionId=crypto.randomUUID(),db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId,a.scope,documentId(componentId),DOC_REVISION,storageKey,sanitized,f.type,String(bytes.byteLength),digest,'وثيقة إصدار مكوّن',a.userId,now,now));
 await bucket.put(storageKey,bytes);
 const data={...(old.data as Record<string,unknown>),releaseDocFileVersionId:versionId};
 const proof='EXISTS(SELECT 1 FROM planning_items WHERE id=? AND workspace_id=? AND etag=?)';
 const result=await db.batch([
  db.prepare('UPDATE planning_items SET data=?,etag=?,modified_by=?,updated=? WHERE id=? AND workspace_id=? AND etag=?').bind(JSON.stringify(data),token,a.userId,now,componentId,a.scope,old.etag),
  versionWrite,
  db.prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE '+proof).bind(crypto.randomUUID(),a.scope,`${a.email} — رفع ملف وثيقة إصدار المكوّن: ${(old.data as Record<string,unknown>).partNumber} / ${(old.data as Record<string,unknown>).serialNumber} (${sanitized})`,now,componentId,a.scope,token)]);
 if(!result[0].meta.changes)throw new AccessError('تغير السجل أثناء رفع الملف. حدّث الصفحة',409);
 if(previous&&previous.storage_key&&previous.storage_key!==storageKey)await bucketDelete(bucket,previous.storage_key as string|null).catch(()=>{});
 return Response.json({ok:true,etag:token,file:{name:sanitized,size:bytes.byteLength,type:f.type,versionId}});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}
export async function DELETE(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'edit_planning');lease=await acquireWrite(a,req);
 const db=env.DB!,bucket=env.BUCKET!,b= await readWriteBody(req);
 const c=await planningContext(db,a.scope),old=await loadComponent(db,a.scope,String(b?.componentId||''));
 if(old.state!=='draft')throw new AccessError('السجل مقفل بعد الإرسال للمراجعة',409);
 if(!b?.etag||b.etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
 const oldAid=componentAircraftId(old,c.items as Record<string,unknown>[]);if(oldAid)await requireAircraftIdInScope(a,oldAid);
 const versionId=String((old.data as Record<string,unknown>).releaseDocFileVersionId||'');
 const version=versionId?await versionRow(db,a.scope,versionId,String(old.id)):null;
 const now=new Date().toISOString(),token=crypto.randomUUID(),data={...(old.data as Record<string,unknown>),releaseDocFileVersionId:''};
 const proof='EXISTS(SELECT 1 FROM planning_items WHERE id=? AND workspace_id=? AND etag=?)';
 const statements=[
  db.prepare('UPDATE planning_items SET data=?,etag=?,modified_by=?,updated=? WHERE id=? AND workspace_id=? AND etag=?').bind(JSON.stringify(data),token,a.userId,now,old.id,a.scope,old.etag),
  db.prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE '+proof).bind(crypto.randomUUID(),a.scope,`${a.email} — حذف ملف وثيقة إصدار المكوّن: ${(old.data as Record<string,unknown>).partNumber} / ${(old.data as Record<string,unknown>).serialNumber}${version?` (${version.file_name})`:''}`,now,old.id,a.scope,token)];
 if(version)statements.splice(1,0,db.prepare('DELETE FROM document_versions WHERE id=? AND workspace_id=? AND document_id=? AND revision=?').bind(version.id,a.scope,documentId(String(old.id)),DOC_REVISION));
 const result=await db.batch(statements);
 if(!result[0].meta.changes)throw new AccessError('تغير السجل أثناء حذف الملف. حدّث الصفحة',409);
 if(version)await bucketDelete(bucket,version.storage_key as string|null).catch(()=>{});
 return Response.json({ok:true,etag:token});
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}

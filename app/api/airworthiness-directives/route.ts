import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeDirective,adDirectiveTypes,adDirectiveStates,adComplianceCategories,validateCertFile} from '../../../lib/fleet-compliance';
import {readWriteBody} from '../../../lib/payload';
export const dynamic='force-dynamic';
export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope);
 const directives=c.items.filter((r:any)=>r.kind==='ad_directive').map((r:any)=>({id:r.id,code:r.code,state:r.state,data:r.data,etag:r.etag,modifiedBy:r.modified_by,created:r.created,updated:r.updated}));
 const aircraft=c.records.filter((r:any)=>r.kind==='aircraft').map((r:any)=>({id:r.id,name:r.data.name,model:r.data.model}));
 return Response.json({directives,aircraft,types:adDirectiveTypes,states:adDirectiveStates,categories:adComplianceCategories});
}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'manage_technical');lease=await acquireWrite(a,req);
 interface DirectiveWriteBody { data?: unknown; state?: unknown; id?: string; etag?: string }
const db=env.DB!;let b:DirectiveWriteBody;let dirFile:{name:string;type:string;size:number;buffer:Buffer}|null=null;const ct=String(req.headers.get('content-type')||'');
 if(ct.includes('multipart/form-data')){// 0.55.0 — مستند مصدر التوجيه: مسار multipart يوازي عقد JSON حرفياً في التحققات والصلاحيات وقفل التزامن
  const fd=await req.formData();const f=fd.get('file');if(f&&typeof f==='object'&&'arrayBuffer'in f){const buf=Buffer.from(await (f as File).arrayBuffer());dirFile={name:(f as File).name,type:(f as File).type,size:buf.length,buffer:buf}}
  const pl=JSON.parse(String(fd.get('payload')||'{}'));b={data:pl.data||pl,state:pl.state,id:pl.id,etag:pl.etag};
 }else b=await readWriteBody(req) as unknown as DirectiveWriteBody;
 if(JSON.stringify(b).length>13000)throw Error('حجم السجل كبير');
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const old=b.id?c.items.find((r:any)=>r.id===b.id&&r.kind==='ad_directive'):null;
 if(b.id&&!old)throw new AccessError('التوجيه غير موجود',404);
 if(old&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);
 // 0.18.0 lifecycle: a directive may be marked superseded or cancelled. The state column and
 // the stored data.state move together so the backup validator and matrix filtering stay
 // consistent; reverting to active is also allowed to correct a mistake.
 const stateOverride=typeof b.state==='string'&&adDirectiveStates.some((s:any)=>s.id===b.state)?b.state:undefined;
 if(old&&old.state!=='active'&&stateOverride&&stateOverride!=='active'&&stateOverride!==old.state)throw new AccessError('التوجيه المؤرشف لا يقبل تغيير حالة إلا بالعودة إلى ساري',409);
 const valid=normalizeDirective(b.data||b,old,stateOverride);
 // 0.57.0 — الجهة المصدرة إلزامية عند الإنشاء بنمط الأنظمة العالمية (AMOS/TRAX). البوابة في مسار
 // الـAPI لا تُدخل normalizeDirective عمداً (نمط certificateExpiryError الموثق) حتى يبقى استعادة
 // النسخ الاحتياطية للسجلات المحفوظة قبل 0.57.0 (بلا جهة) صادقة بلا أي كسر.
 if(!old&&!valid.authority)throw Error('الجهة المصدرة مطلوبة — اخترها من قائمة الجهات المعتمدة في تهيئة النظام');
 if(old&&old.data?.authority&&!valid.authority)throw Error('لا يمكن حذف الجهة المصدرة المسجلة');
 // 0.55.0 — خط المستند المصدر: كل التحققات قبل أي كتابة للملف أو السجل حتى لا يبقى كائن يتيم عند الرفض؛
 // الرفع إلى Bucket ثم صف document_versions يُكتب حتمياً مع كتابة التوجيه في نفس الدفعة الذرية (extras)،
 // ومرجع الطلب يصبح اسم الملف المعتمد، والاستبدال يحدّث الصف نفسه (فهرس document_id+revision الفريد).
 const now=new Date().toISOString(),id=old?.id||crypto.randomUUID();let dvStmt:ReturnType<typeof db.prepare>|null=null;
 if(dirFile){
  if(!env.BUCKET)throw Error('خدمة تخزين الملفات غير متاحة');
  const sanitized=validateCertFile({name:dirFile.name,type:dirFile.type,size:dirFile.size});
  const dg=await crypto.subtle.digest('SHA-256',new Uint8Array(dirFile.buffer));
  const digest=Array.from(new Uint8Array(dg),x=>x.toString(16).padStart(2,'0')).join('');
  const fileMeta={name:sanitized,size:dirFile.buffer.length,type:dirFile.type,digest};
  const storageKey='directives/'+a.scope+'/'+id+'/'+fileMeta.name;
  const existingVersion=await db.prepare('SELECT id FROM document_versions WHERE workspace_id=? AND document_id=? AND revision=?').bind(a.scope,id,'1').first();
  const versionId=existingVersion?String(existingVersion.id):crypto.randomUUID();
  await env.BUCKET.put(storageKey,dirFile.buffer);
  dvStmt=existingVersion?db.prepare('UPDATE document_versions SET storage_key=?,file_name=?,content_type=?,size=?,digest=?,uploaded_by=?,published=? WHERE id=? AND workspace_id=?').bind(storageKey,fileMeta.name,fileMeta.type,String(fileMeta.size),fileMeta.digest,a.userId,now,versionId,a.scope):db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId,a.scope,id,'1',storageKey,fileMeta.name,fileMeta.type,String(fileMeta.size),fileMeta.digest,'مستند مصدر التوجيه',a.userId,now,now);
  valid.sourceReference=sanitized;valid.fileVersionId=versionId;valid.file=fileMeta;
 }
 const state=valid.state;
 const result=await commitDomain(db,a,lock,old,'ad_directive',valid.code,valid,state,{modified:a.userId},[],()=>[...(dvStmt?[dvStmt]:[])],'توجيه إلزامي: '+valid.directiveNumber+' — '+valid.subject.slice(0,80)+(state!=='active'?' / الحالة: '+(adDirectiveStates.find((s:any)=>s.id===state)?.label||state):''),id);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}

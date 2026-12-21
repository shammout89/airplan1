import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {normalizeDirective,adDirectiveTypes,adDirectiveStates,adComplianceCategories,validateCertFile,adPlanDates} from '../../../lib/fleet-compliance';
import {componentComplianceInserts,aircraftComplianceInserts} from '../../../lib/component-obligations';
import {readWriteBody} from '../../../lib/payload';
export const dynamic='force-dynamic';
export async function GET(){try{
 const a=await access(),c=await domainContext(env.DB!,a.scope,{flights:'none'});
 const directives=c.items.filter((r:any)=>r.kind==='ad_directive').map((r:any)=>({id:r.id,code:r.code,state:r.state,data:r.data,etag:r.etag,modifiedBy:r.modified_by,created:r.created,updated:r.updated}));
 const aircraft=c.records.filter((r:any)=>r.kind==='aircraft').map((r:any)=>({id:r.id,name:r.data.name,model:r.data.model,msn:r.data.msn||''}));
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
 // 0.59.0 — ربط الإصدارات (supersession linking) بنمط الأنظمة العالمية (IFS/Maintenix):
 // الإصدار الجديد يُربط بالسابق بـ ID (supersedesId)، رقم السابق يُملأ تلقائياً، ويصبح
 // السابق «مُستبدلاً» في نفس الدفعة الذرية أسفل. الحمايات: منع ربط السجل بنفسه، منع
 // السلسلة الدائرية (cycle)، منع التفرّع (سابق له خليفة مسجّل)، ومنع استبدال ملغى.
 interface AdItem { id:string; kind?:string; code?:string; state?:string; data?:{supersedesId?:string;supersedesNumber?:string;revision?:string;directiveNumber?:string;authority?:string} }
 const items=c.items as AdItem[];
 const writeData:Record<string,unknown>=(b.data&&typeof b.data==='object')?b.data as Record<string,unknown>:b as unknown as Record<string,unknown>;
 const rawSupersedesId=typeof writeData?.supersedesId==='string'?String(writeData.supersedesId).trim():'';
 let resolvedSupersedesId='';
 if(rawSupersedesId){
  const prior=items.find(r=>r.kind==='ad_directive'&&r.id===rawSupersedesId);
  if(!prior)throw new AccessError('التوجيه المُشار إليه (يحل محلّه) غير موجود',404);
  if(old&&prior.id===old.id)throw new AccessError('لا يمكن ربط التوجيه بنفسه',400);
  if(prior.state==='cancelled')throw new AccessError('لا يمكن استبدال توجيه ملغى من الجهة المصدرة؛ اربط بالإصدار الساري',400);
  const successor=items.find(r=>r.kind==='ad_directive'&&r.data?.supersedesId===prior.id&&r.id!==old?.id);
  if(successor)throw new AccessError('التوجيه المحدد له خليفة مسجّل بالفعل ('+(successor.data?.revision||successor.data?.directiveNumber||'')+')؛ اربط بالسلسلة عند آخر إصدار',409);
  const byId=new Map(items.filter(r=>r.kind==='ad_directive').map(r=>[r.id,r] as [string,AdItem]));
  const seen=new Set<string>();
  let cur:AdItem|undefined=prior;
  while(cur){
   if(seen.has(cur.id))throw new AccessError('السلسلة المحفوظة تحتوي دورة؛ صحّح الروابط قبل الحفظ',400);
   seen.add(cur.id);
   if(old&&cur.id===old.id)throw new AccessError('دورة في سلسلة الإصدارات (cycle detected)',400);
   const pid:string|undefined=cur.data?.supersedesId;
   cur=pid?byId.get(pid):undefined;
  }
  resolvedSupersedesId=prior.id;
  if(!writeData.supersedesNumber)writeData.supersedesNumber=prior.data?.directiveNumber||'';
 }
 // المفتاح يُكتب فقط عند وجود رابط فعلي — فكّ الربط يحذفه فلا تُخزَّن قيمة فارغة زائدة.
 if(writeData&&typeof writeData==='object'){
  if(resolvedSupersedesId)writeData.supersedesId=resolvedSupersedesId;
  else if('supersedesId' in writeData)delete writeData.supersedesId;
  else if(old?.data?.supersedesId)writeData.supersedesId=old.data.supersedesId;
 }
 const valid=normalizeDirective(b.data||b,old,stateOverride);
 // 0.57.0 — الجهة المصدرة إلزامية عند الإنشاء بنمط الأنظمة العالمية (AMOS/TRAX). البوابة في مسار
 // الـAPI لا تُدخل normalizeDirective عمداً (نمط certificateExpiryError الموثق) حتى يبقى استعادة
 // النسخ الاحتياطية للسجلات المحفوظة قبل 0.57.0 (بلا جهة) صادقة بلا أي كسر.
 if(!old&&!valid.authority)throw Error('الجهة المصدرة مطلوبة — اخترها من قائمة الجهات المعتمدة في تهيئة النظام');
 if(old&&old.data?.authority&&!valid.authority)throw Error('لا يمكن حذف الجهة المصدرة المسجلة');
 // 0.59.0 — رمز السجل فريد لكل (مساحة، نوع، رمز). الإصدار الجديد في الأنظمة العالمية يحمل
 // الرقم نفسه ويُميَّز بـ Revision، فرمز العمود يأخذ لاحقة إصدار (البيانات تحتفظ برقم التوجيه
 // الأصلي كما كتبه المستخدم، فلا يمس مدقق النسخ الاحتياطي). التكرار بلا ربط = 409 واضح.
 let recordCode=valid.code;
 if(items.some(r=>r.kind==='ad_directive'&&r.id!==old?.id&&r.code===recordCode)){
  if(!resolvedSupersedesId)throw new AccessError('رقم التوجيه مستخدم بالفعل؛ أضف «الإصدار» واربطه بالتوجيه السابق كإصدار جديد',409);
  const base=recordCode+' / '+(valid.revision||'R2');
  let candidate=base,n=2;
  while(items.some(r=>r.kind==='ad_directive'&&r.code===candidate&&r.id!==old?.id)){candidate=base+' ('+n+')';n++}
  recordCode=candidate;
 }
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
 const obligationStmts=state==='active'?[...await componentComplianceInserts(db,a.scope,a.userId,now,{id,state:'active',data:valid}),...await aircraftComplianceInserts(db,a.scope,a.userId,now,{id,state:'active',data:valid})]:[];
 const result=await commitDomain(db,a,lock,old,'ad_directive',recordCode,valid,state,{modified:a.userId},[],(w:any)=>[...(dvStmt?[dvStmt]:[]),...(resolvedSupersedesId?[db.prepare("UPDATE extension_items SET state='superseded',data=json_set(data,'$.state','superseded'),etag=?,updated=? WHERE id=? AND workspace_id=? AND state='active' AND "+w.proof).bind(crypto.randomUUID(),w.now,resolvedSupersedesId,a.scope,...w.proofArgs)]:[]),...obligationStmts],'AD directive: '+valid.directiveNumber+' - '+valid.subject.slice(0,80)+(state!=='active'?' / state: '+(adDirectiveStates.find((s:any)=>s.id===state)?.label||state):''),id);
 // Intervals / due-date recompute on directive changes: when an existing directive is
 // updated, recompute plannedDate/dueDate for every compliance record that points at
 // it, so a changed initial/recurring interval or deadline flows through to tails
 // and components without a manual re-save.
 if(old){
  const plan=adPlanDates(valid);
  const nowIso=new Date().toISOString();
  const affected=(c.items as any[]).filter((r:any)=>(r.kind==='ad_compliance'||r.kind==='component_compliance')&&String(r.data?.directiveId||'')===String(id));
  for(const rec of affected){
   let data:any;try{data=typeof rec.data==='object'&&rec.data?{...rec.data}:JSON.parse(String(rec.data))}catch{data={}}
   const wasAuto=data.autoPlanned===true;
   const hadPlanned=typeof data.plannedDate==='string'&&data.plannedDate.trim()!=='';
   const hadDue=typeof data.dueDate==='string'&&data.dueDate.trim()!=='';
   // Only overwrite when there is no user-set value or the value was auto-planned.
   const canOverwritePlanned=!hadPlanned||wasAuto;
   const canOverwriteDue=!hadDue||wasAuto;
   const changedFields:string[]=[];
   if(canOverwritePlanned&&plan.plannedDate&&data.plannedDate!==plan.plannedDate){data.plannedDate=plan.plannedDate;changedFields.push('plannedDate')}
   if(canOverwriteDue&&plan.dueDate&&data.dueDate!==plan.dueDate){data.dueDate=plan.dueDate;changedFields.push('dueDate')}
   // keep the auto-planned marker when it was already set
   if(changedFields.length){
     await db.prepare('UPDATE extension_items SET data=?,etag=?,updated=?,modified_by=? WHERE id=? AND workspace_id=?').bind(JSON.stringify(data),crypto.randomUUID(),nowIso,a.userId,rec.id,a.scope).run();
     // Append a due-change history row for each recomputed record so the audit
     // trail stays complete (aircraft and component compliance).
     const historyKind=rec.kind==='component_compliance'?'component_compliance_history':'ad_compliance_history';
     const historyCode=rec.kind==='component_compliance'
      ? String(data.directiveId||id)+'|'+String(data.componentId||'')+':due:'+String(rec.id)
      : String(data.directiveId||id)+'|'+String(data.aircraftId||'')+':due:'+String(rec.id);
     await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),a.scope,historyKind,historyCode,'recorded',JSON.stringify({complianceId:rec.id,directiveId:data.directiveId,aircraftId:data.aircraftId||null,componentId:data.componentId||null,actor:a.email,changedFields:changedFields,previousStatus:data.status||null,newStatus:data.status,changeReason:'directive_change:'+String(valid.directiveNumber||''),changedAt:nowIso}),crypto.randomUUID(),a.userId,nowIso,nowIso).run();
   }
  }
 }
 return Response.json(result);
 }catch(e){return failure(e)}finally{await releaseWrite(lease)}

}

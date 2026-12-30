import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftIdInScope,scopedAircraftSet} from '../../../lib/access';
import {AccessError,allowed,workflowTransition} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain,newDependencies,publishedEvidence} from '../../../lib/domain';
import {applyRedeliveryCaseAction,redeliveryStages,stageIndex,validateTransitionCaseReferences,redeliveryContractBasis,normalizePackageManifest} from '../../../lib/redelivery-case';
import {sha256,canonical} from '../../../lib/backup-format';
import {caseLiveReadiness} from '../../../lib/redelivery-readiness';
import {policyGate,policyWrites} from '../../../lib/approval-policy';
import {controlledKinds,controlPermission,normalizeControlled,controlledEffects} from '../../../lib/controlled';
import {normalizeLeaseSettlement} from '../../../lib/lease-settlement';
import {validateLeaseInvoicePayment,validateLeaseInvoiceData} from '../../../lib/lease-billing';
import {unitTaskView} from '../../../lib/unit-tasks';
import {componentAircraftId} from '../../../lib/component-tree';
import {readWriteBody} from '../../../lib/payload';
import {currentSetting} from '../../../lib/settings';
import {lessorItemsFromSetting,lessorWriteError} from '../../../lib/lessors';
import {attachmentCategoriesFromSetting,attachmentCategoryFileError} from '../../../lib/attachment-categories';
export const dynamic='force-dynamic';
function controlAircraftIds(kind:string,d:any,c:any):string[]|null{
 if(!d)return null;
 if(kind==='lease_contract'||kind==='lease_settlement'||kind==='lease_invoice'||kind==='damage_finding'||kind==='component_reserve'||kind==='redelivery_settlement'||kind==='redelivery_case'||kind==='contract_amendment'||kind==='contractual_condition')return d.aircraftId?[d.aircraftId]:[];
 if(['repair_order','repair_receipt','pool_loan'].includes(kind))return d.aircraftId?[d.aircraftId]:[];
 if(kind==='component_pool')return [];
 if(['storage_plan','return_to_service','sector_plan'].includes(kind))return d.aircraftId?[d.aircraftId]:[];
 if(kind==='engineering_change'){
  if(d.aircraftId)return [d.aircraftId];
  if(d.targetType==='aircraft'&&d.targetId)return [d.targetId];
  if(d.targetType==='component'&&d.targetId){const comp=c.planning.find((p:any)=>p.id===d.targetId&&p.kind==='component');const aid=comp?componentAircraftId(comp,c.planning):null;return aid?[aid]:[];}
  return [];
 }
 if(['reliability_action','reliability_review','report_snapshot'].includes(kind))return Array.isArray(d.aircraftIds)?d.aircraftIds:[];
 if(kind==='program_transition'){
  const ids:string[]=[...(Array.isArray(d.aircraftIds)?d.aircraftIds:[])];
  for(const cid of Array.isArray(d.componentIds)?d.componentIds:[]){const comp=c.planning.find((p:any)=>p.id===cid&&p.kind==='component');const aid=comp?componentAircraftId(comp,c.planning):null;if(aid)ids.push(aid);}
  return ids;
 }
 if(kind==='work_card'){
  if(d.aircraftId)return [d.aircraftId];
  if(d.taskType==='task'){const t=c.records.find((r:any)=>r.id===d.taskId&&r.kind==='task');return t?.data?.aircraftId?[t.data.aircraftId]:[];}
  if(d.taskType==='unit_task'){const ut=c.items.find((r:any)=>r.id===d.taskId&&r.kind==='unit_task');const comp=ut?c.planning.find((p:any)=>p.id===ut.data.componentId&&p.kind==='component'):null;const aid=comp?componentAircraftId(comp,c.planning):null;return aid?[aid]:[];}
  return [];
 }
 if(kind==='lot_issue'){
  if(d.targetType==='task'){const t=c.records.find((r:any)=>r.id===d.targetId&&r.kind==='task');return t?.data?.aircraftId?[t.data.aircraftId]:[];}
  if(d.targetType==='package'){const pkg=c.planning.find((p:any)=>p.id===d.targetId&&p.kind==='package');return pkg?.data?.aircraftId?[pkg.data.aircraftId]:[];}
  if(d.targetType==='unit_task'){const ut=c.items.find((r:any)=>r.id===d.targetId&&r.kind==='unit_task');const comp=ut?c.planning.find((p:any)=>p.id===ut.data.componentId&&p.kind==='component'):null;const aid=comp?componentAircraftId(comp,c.planning):null;return aid?[aid]:[];}
  return [];
 }
 if(['unit_task','unit_execution','unit_variation','unit_classification','unit_usage','unit_correction','unit_service'].includes(kind)){
  let cid=d.componentId;
  if(!cid&&d.taskId){const ut=c.items.find((r:any)=>r.id===d.taskId&&r.kind==='unit_task');cid=ut?.data?.componentId;}
  const comp=cid?c.planning.find((p:any)=>p.id===cid&&p.kind==='component'):null;
  const aid=comp?componentAircraftId(comp,c.planning):null;
  return aid?[aid]:[];
 }
 return null;
}
function itemInAircraftScope(r:any,c:any,allowedPlanes:Set<string>|null){
 if(!allowedPlanes)return true;
 const ids=controlAircraftIds(r.kind,r.data,c);
 if(ids===null)return true;
 if(!ids.length)return ['program_transition','engineering_change','unit_task','unit_execution','unit_variation','unit_classification','unit_usage','unit_correction','unit_service'].includes(r.kind);
 return ids.every((id:string)=>allowedPlanes.has(id));
}
export async function GET(req:Request){try{const a=await access(),c=await domainContext(env.DB!,a.scope),u=new URL(req.url),kind=u.searchParams.get('kind'),componentId=u.searchParams.get('componentId'),q=(u.searchParams.get('q')||'').slice(0,150).toLowerCase(),offset=Math.max(0,Math.floor(Number(u.searchParams.get('offset'))||0)),allowedPlanes=await scopedAircraftSet(a,c.records.filter((r:any)=>r.kind==='aircraft'));const all=c.items.slice().sort((a:any,b:any)=>b.updated.localeCompare(a.updated)||a.id.localeCompare(b.id)).filter((r:any)=>controlledKinds.includes(r.kind)&&(!kind||r.kind===kind)&&(!componentId||r.data.componentId===componentId)&&(!q||r.code.toLowerCase().includes(q)||String(r.data.name||r.data.reference||'').toLowerCase().includes(q))&&itemInAircraftScope(r,c,allowedPlanes));const programs=(await env.DB!.prepare("SELECT * FROM program_revisions WHERE workspace_id=? ORDER BY updated DESC").bind(a.scope).all()).results.map((p:any)=>({...p,data:{...JSON.parse(p.data),tasks:[]}}));return Response.json({ownerUserId:a.workspace.ownerUserId,items:all.slice(offset,offset+50).map((r:any)=>r.kind==='unit_task'?unitTaskView(r,c):r),total:all.length,offset,limit:50,programs,tasks:c.records.filter((r:any)=>r.kind==='task'&&(!allowedPlanes||allowedPlanes.has(r.data.aircraftId))).map((r:any)=>({id:r.id,kind:r.kind,data:{name:r.data.name,aircraftId:r.data.aircraftId,status:r.data.status,reference:r.data.reference}})),registers:c.items.filter((r:any)=>[...controlledKinds,'stock','material','defect','integration_event'].includes(r.kind)&&['approved','superseded','active','open','deferred','closed','applied'].includes(r.state)&&(!allowedPlanes||(r.kind==='defect'?allowedPlanes.has(r.data.aircraftId):itemInAircraftScope(r,c,allowedPlanes)))),packages:c.planning.filter((r:any)=>r.kind==='package'&&(!allowedPlanes||allowedPlanes.has(r.data.aircraftId))),resources:c.planning.filter((r:any)=>r.kind==='resource'),members:c.members.filter((r:any)=>r.state==='active').map((r:any)=>({id:r.user_id,name:r.email,role:r.role})),components:c.planning.filter((p:any)=>p.kind==='component'&&p.state==='approved'&&(!allowedPlanes||!componentAircraftId(p,c.planning)||allowedPlanes.has(componentAircraftId(p,c.planning)!))),aircraft:c.records.filter((p:any)=>p.kind==='aircraft'&&(!allowedPlanes||allowedPlanes.has(p.id))),evidence:c.versions.filter((v:any)=>v.published).map((v:any)=>{const copy={...v};delete copy.storage_key;return copy})})}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access(),db=env.DB!;lease=await acquireWrite(a,req);
 // 0.62.0 — دعم رفع مرفقات عقد الإيجار (متعدّد) عبر multipart، following the AD/certificate pattern.
 const uploadedFiles:{name:string;type:string;size:number;buffer:Uint8Array}[]=[];
 const uploadedFileCategories:string[]=[];
 let b:any;
 const ct=String(req.headers.get('content-type')||'');
 if(ct.includes('multipart/form-data')){
  const fd=await req.formData();
  const collected:File[]=[];
  for(const v of fd.getAll('file'))if(v instanceof File)collected.push(v);
  for(const v of fd.getAll('files'))if(v instanceof File)collected.push(v);
  const cats=fd.getAll('fileCategory').map((v:any)=>String(v||''));
  for(let i=0;i<collected.length;i++){const f=collected[i];uploadedFiles.push({name:f.name,type:f.type,size:f.size,buffer:new Uint8Array(await f.arrayBuffer())});uploadedFileCategories.push(cats[i]||'');}
  const pl=JSON.parse(String(fd.get('payload')||'{}')) as {action?:string;id?:string;etag?:string;kind?:string;data?:unknown;state?:string};
  b={action:pl.action,id:pl.id,etag:pl.etag,kind:pl.kind,data:pl.data||pl,state:pl.state};
 }else b=await readWriteBody(req);
 if(JSON.stringify(b).length>400000)throw Error('السجل كبير؛ قسم العمل إلى سجلات أصغر');const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope),old=b.id?c.items.find((r:any)=>r.id===b.id&&controlledKinds.includes(r.kind)):null;if(b.id&&!old)throw new AccessError('السجل غير موجود',404);if(old&&b.etag!==old.etag)throw new AccessError('تغير السجل؛ حدّث الصفحة',409);const kind=old?.kind||b.kind;if(!controlledKinds.includes(kind))throw Error('نوع سجل غير صالح');const id=old?.id||crypto.randomUUID();let state=old?.state||'draft',valid:any,actors:any={modified:old?.modified_by||a.userId},pending:any;
 if(old){const oldIds=controlAircraftIds(kind,old.data,c);if(oldIds)for(const aid of oldIds)await requireAircraftIdInScope(a,aid);}
 if(b.action==='save'){requirePermission(a,controlPermission(kind));if(state!=='draft')throw Error('السجل مقفل بعد الإرسال');
 // 0.62.0 — رفع مرفقات عقد الإيجار (متعدّد): التحقق والتخزين وإنشاء إصدارات document_versions، ثم دمجها في data.attachments.
 if(kind==='lease_contract'&&uploadedFiles.length){
  if(!env.BUCKET)throw Error('خدمة تخزين الملفات غير متاحة');
  const created:{versionId:string;name:string;size:number;type:string;digest:string;uploadedAt:string;categoryId?:string;categoryName?:string}[]=[];
  const now=new Date().toISOString();
  const categories=attachmentCategoriesFromSetting((await currentSetting(db,a.scope,'lease_document_types','list'))||undefined);
  const catById=new Map(categories.map((c)=>[c.id,c]));
  const mimeMap:Record<string,string>={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',gif:'image/gif',bmp:'image/bmp',tiff:'image/tiff',txt:'text/plain',csv:'text/csv',zip:'application/zip',rar:'application/x-rar-compressed','7z':'application/x-7z-compressed'};
  const allowed=['pdf','docx','xlsx','png','jpg','jpeg','gif','bmp','tiff','txt','csv','zip','rar','7z'];
  for(let i=0;i<uploadedFiles.length;i++){
   const f=uploadedFiles[i];
   const categoryId=uploadedFileCategories[i]||'';
   const category=categoryId?catById.get(categoryId):undefined;
   const name=f.name.replace(/[\r\n/\\\x00]/g,'_').slice(0,180);
   const ext=name.split('.').pop()?.toLowerCase();
   if(category){
    const cerr=attachmentCategoryFileError(category,name,f.size);
    if(cerr)throw new AccessError(cerr,400);
   }else{
    if(!ext||!allowed.includes(ext))throw Error('الملفات المدعومة: PDF وDOCX وXLSX وPNG وJPEG');
    if(f.size<=0||f.size>10*1024*1024)throw Error('حجم الملف يتجاوز 10 ميجابايت أو فارغ');
   }
   const contentType=category?(mimeMap[ext||'']||f.type||'application/octet-stream'):(mimeMap[ext||'']);
   if(!contentType)throw Error('نوع ملف غير مدعوم');
   const head=f.buffer.slice(0,8);
   if(!category){
    if((ext==='pdf'&&new TextDecoder().decode(head.slice(0,5))!=='%PDF-')||(['docx','xlsx'].includes(ext||'')&&(head[0]!==0x50||head[1]!==0x4B))||(ext==='png'&&(head[0]!==0x89||head[1]!==0x50))||(['jpg','jpeg'].includes(ext||'')&&(head[0]!==0xFF||head[1]!==0xD8)))throw Error('محتوى الملف لا يطابق امتداده');
   }
   const dg=await crypto.subtle.digest('SHA-256',f.buffer as BufferSource);
   const digest=[...new Uint8Array(dg)].map(v=>v.toString(16).padStart(2,'0')).join('');
   const storageKey=`leases/${a.scope}/${id}/${created.length}-${name}`;
   await env.BUCKET.put(storageKey,f.buffer,{httpMetadata:{contentType},customMetadata:{digest}});
   const versionId=crypto.randomUUID();
   try{
    await db.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId,a.scope,id,versionId,storageKey,name,contentType,String(f.size),digest,'مرفق عقد إيجار',a.userId,now,now).run();
   }catch(e){await env.BUCKET.delete(storageKey);throw e;}
   const att:{versionId:string;name:string;size:number;type:string;digest:string;uploadedAt:string;categoryId?:string;categoryName?:string}={versionId,name,size:f.size,type:contentType,digest,uploadedAt:now};
   if(category){att.categoryId=category.id;att.categoryName=category.label;}
   else if(categoryId){att.categoryId=categoryId;}
   created.push(att);
  }
  b.data={...(b.data||{}),attachments:[...((b.data?.attachments)||[]),...created]};
 }
 valid=await normalizeControlled(kind,b.data,old,c,db,env.BUCKET,a.scope,id);actors={modified:a.userId};
  // 0.58.0 — الجهة المؤجرة تُقبل من القائمة المفعّلة في الإعدادات بعد تهيئتها، وتُقبل
  // القيمة المحفوظة في السجل نفسه (تحرير عقد قديم أو جهة عُطّلت) فلا تنكسر العقود السابقة.
  if(kind==='lease_contract'){const lessorError=lessorWriteError(String(valid.data?.lessor||''),lessorItemsFromSetting(await currentSetting(db,a.scope,'lessors','list')||undefined),old?.data?.lessor);if(lessorError)throw new AccessError(lessorError,400);}}
 else if(b.action==='return'){
  if(!allowed(a,controlPermission(kind))&&!allowed(a,'review')&&!allowed(a,'approve'))throw new AccessError('ليس لديك صلاحية لتنفيذ هذا الإجراء');
  if(!old||!['submitted','reviewed'].includes(state))throw Error('لا يمكن إعادة السجل');
  pending=await policyGate(db,a,kind,old,'return');
  if(pending?.notify){const reason=String(b.rejectionReason||'').trim().slice(0,2000),code=String(b.rejectionReasonCode||'').trim().slice(0,40);(pending.notify as any).rejectionReason=code&&reason?`${code}: ${reason}`:(reason||code||null);}
  state='draft';valid={data:old.data,checks:[]};
 }
 else if(b.action==='reject'){
  if(!allowed(a,controlPermission(kind))&&!allowed(a,'review')&&!allowed(a,'approve'))throw new AccessError('ليس لديك صلاحية لتنفيذ هذا الإجراء');
  if(!old||!['submitted','reviewed','draft'].includes(state))throw Error('لا يمكن رفض السجل في حالته الحالية');
  pending=await policyGate(db,a,kind,old,'return');
  if(pending?.notify){const reason=String(b.rejectionReason||'').trim().slice(0,2000),code=String(b.rejectionReasonCode||'').trim().slice(0,40);(pending.notify as any).rejectionReason=code&&reason?`${code}: ${reason}`:(reason||code||null);(pending.notify as any).action='reject';}
  state='rejected';valid={data:old.data,checks:[]};actors={modified:old.modified_by,reviewed:a.userId,approved:old.approved_by};
 }
 else if(b.action==='pay'){requirePermission(a,controlPermission(kind));if(kind==='lease_invoice'){if(!old||old.state!=='approved')throw Error('الدفع يُسجل على فاتورة معتمدة فقط');const merged=validateLeaseInvoicePayment(b.data||{},old,Date.now());const snap=validateLeaseInvoiceData(merged);valid={checks:[],data:{...merged,payments:snap.payments,paid:snap.paid,balance:snap.balance}};}else{if(!old||old.state!=='approved')throw Error('الدفع يُسجل على تسوية معتمدة فقط');const merged={...old.data,credited:b.data?.credited??old.data.credited};valid=await normalizeLeaseSettlement(merged,old,c);}state='approved';actors={modified:old?.modified_by,submitted:old?.submitted_by,reviewed:old?.reviewed_by,approved:old?.approved_by};}
 else if(kind==='redelivery_case'&&b.action==='case'){
  if(!allowed(a,'manage_technical')&&!['approver','admin'].includes(a.role))throw new AccessError('ليس لديك صلاحية لتنفيذ هذا الإجراء',403);
  if(!old||old.state!=='approved')throw Error('إجراءات حالة الإرجاع تُنفَّذ على حالة معتمدة فقط');
  const dep=newDependencies();
  const ids=Array.isArray(b.data?.evidenceVersionIds)?b.data.evidenceVersionIds:[];
  const evidence=await publishedEvidence(c,ids,dep,env.BUCKET,false,false);
  const action=String(b.data?.action||''),fromStage=String(old.data?.stage||'');
  const nextStage=redeliveryStages[stageIndex(fromStage)+1];
  const needsLive=action==='package'||action==='handover'||action==='readiness_snapshot'||action==='final_report'||(action==='advance'&&['package_preparation','closed'].includes(String(nextStage)));
  let live:any=null;
  if(needsLive){
    const aircraft=c.records.find((r:any)=>r.kind==='aircraft'&&r.id===old.data?.aircraftId);
    if(!aircraft)throw Error('طائرة الحالة غير موجودة');
    // Fail closed: package, handover and closure actions must use the live overlay.
    try{live=await caseLiveReadiness(c,aircraft,old.data);}catch{throw Error('تعذر التحقق من الجاهزية الحية للحالة');}
    if(!live||!Array.isArray(live.dimensions)||live.dimensions.length!==18)throw Error('تعذر التحقق من الجاهزية الحية للحالة');
  }
  const contractBasis=redeliveryContractBasis(c,old.data);
  let manifestDigest='';
  if(action==='package'&&Array.isArray(b.data?.manifest)&&b.data.manifest.length){
    try{const normalized=normalizePackageManifest(b.data.manifest);manifestDigest=await sha256(canonical(normalized));b.data={...b.data,manifest:normalized};}catch{throw Error('تعذر احتساب بصمة بيان الحزمة');}
  }
  const next=applyRedeliveryCaseAction(old.data,b.data,{actor:a.userId,role:a.role,at:new Date().toISOString(),evidence,live,contractBasis,manifestDigest});
  if(action==='notify'){
    const notice=Array.isArray(next.notifications)&&next.notifications.length?next.notifications[next.notifications.length-1]:null;
    const member=await db.prepare("SELECT role,user_id FROM members WHERE workspace_id=? AND user_id=? AND state='active'").bind(a.scope,notice?.toUserId||'').first();
    if(!member)throw Error('مستلم الإشعار غير موجود أو غير نشط');
    if(!['admin','owner','approver','reviewer','planner'].includes(String((member as any).role)))throw new AccessError('مستلم الإشعار لا يملك صلاحية الوصول إلى حالات الانتقال',403);
  }
  validateTransitionCaseReferences(next,c);
  valid={checks:dep.checks,data:next};state='approved';actors={modified:a.userId,submitted:old.submitted_by,reviewed:old.reviewed_by,approved:old.approved_by};
 }
 else if(kind==='redelivery_case'&&b.action==='reject'){
  if(!allowed(a,controlPermission(kind))&&!allowed(a,'review')&&!allowed(a,'approve'))throw new AccessError('ليس لديك صلاحية لتنفيذ هذا الإجراء',403);
  if(!old)throw Error('حالة الإرجاع غير موجودة');
  if(!['submitted','reviewed','draft'].includes(String(state)))throw Error('لا يمكن رفض الحالة في حالتها الحالية');
  const reason=String(b.rejectionReason||b.data?.rejectionReason||'').trim();
  if(reason.length<3)throw Error('رفض الحالة يتطلب سببًا (3 أحرف على الأقل)');
  pending=await policyGate(db,a,kind,old,'return');
  state='rejected';
  valid={checks:[],data:{...old.data,rejectionReason:reason,rejectedBy:a.userId,rejectedAt:new Date().toISOString()}};
  actors={modified:old.modified_by,submitted:old.submitted_by,reviewed:a.userId,approved:old.approved_by};
  if(pending?.notify){(pending.notify as any).rejectionReason=reason;(pending.notify as any).action='reject';}
 }
 else{if(!old||!['submit','review','approve'].includes(b.action))throw Error('إجراء غير صالح');if(kind==='authorization'&&['review','approve'].includes(b.action)&&old.data.userId===a.userId)throw new AccessError('لا يمكنك مراجعة أو اعتماد تفويضك المهني');pending=await policyGate(db,a,kind,old,b.action);const n=workflowTransition({reviewState:state,modifiedBy:old.modified_by,submittedBy:old.submitted_by,reviewedBy:old.reviewed_by},b.action,a.userId,a.role,pending?.policy?.mode,pending?.policy?.approvers);state=n.reviewState;actors={modified:old.modified_by,submitted:n.submittedBy,reviewed:n.reviewedBy,approved:n.approvedBy};valid=await normalizeControlled(kind,old.data,old,c,db,env.BUCKET,a.scope,id,true);}
 const targetIds=controlAircraftIds(kind,valid.data,c);
 if(targetIds)for(const aid of targetIds)await requireAircraftIdInScope(a,aid);
 if(kind==='authorization'&&Array.isArray(valid.data?.aircraftIds))for(const aid of valid.data.aircraftIds)await requireAircraftIdInScope(a,aid);
 return Response.json(await commitDomain(db,a,lock,old,kind,old?.code||kind+'-'+id,valid.data,state,actors,valid.checks,w=>[...policyWrites(db,a,pending,w.id,w.token),...(state==='approved'?controlledEffects(db,a.scope,kind,valid.data,c,w):[])],kind+' / '+b.action,id));
 }catch(e){return failure(e)}finally{await releaseWrite(lease)}}

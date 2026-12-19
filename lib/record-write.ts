import {AccessContext,AccessDb,requireAircraftIdInScope,requireAircraftInScope} from './access';
import {AccessError} from './permissions';
import {aircraftReferences,resolveAircraftReferences} from './aircraft-references';
import {programDefinition} from './program-store';
import {taskLimits} from './task-validation';
import {normalizeWorkCost} from './work-cost';
import {aircraftIdentityKey,normalizeAircraft,requireAircraftReady} from './aircraft';
import {applyCustom,normalizeField} from './flexibility';
import {counter,serviceBaseline} from './recurrence';
import {applies,programToday} from './program';
import {programRevisions} from '../db/schema';
import {and,eq} from 'drizzle-orm';

/**
 * Record write preparation for `POST /api/data`.
 *
 * Extracted from the route so the three kinds (aircraft, task, custom field) each
 * have one readable preparation step. The order of every check, every message and
 * every status code is the order the route used before the extraction; the route
 * still owns authorization, the write lease, the optimistic guard and the batch.
 */

export type RecordRow={id:string;owner:string;kind:string;data:string;updated:string};

/** The fields these preparations read or write. Unknown fields pass through. */
export type WriteData=Record<string,unknown>&{
 _revision?:string;
 name?:string;
 label?:string;
 identityKey?:string;
 profileStatus?:string;
 profileChangeReason?:string;
 status?:string;
 aircraftId?:string;
 schedule?:unknown;
 authorizedVariation?:unknown;
 programRevisionId?:string;
 programTaskCode?:string;
 programSnapshot?:unknown;
 requiredWorkCard?:boolean;
 reference?:string;
 hours?:number|null;
 cycles?:number|null;
 counterAsOf?:unknown;
 counterSource?:unknown;
 counterEvidenceVersionId?:string|null;
 counterSnapshot?:Record<string,unknown>;
 key?:string;
};

export type WriteBody={id?:string;action?:string;kind:string;data:WriteData};

export type AircraftPreparation={catalogProofs:{id:string;etag:string}[];aircraftReason:string};
export type TaskPreparation={planeGuard:RecordRow|null;programGuard:{id:string;etag:string}|null};

function parsed(row:RecordRow|null):WriteData|null{
 return row?JSON.parse(row.data) as WriteData:null;
}

export async function prepareAircraftRecord({a,raw,all,prior,body,data}:{
 a:AccessContext;raw:D1Database;all:RecordRow[];prior:RecordRow|null;body:WriteBody;data:WriteData;
}):Promise<AircraftPreparation>{
 const old=parsed(prior);
 const en=(body as Record<string,unknown>)?.lang==='en';
 if(prior)requireAircraftInScope(a,{id:prior.id,...old});
 if(prior&&data._revision!==old?._revision)throw new AccessError(en?'The aircraft card changed; refresh the page':'تغيرت بطاقة الطائرة؛ حدّث الصفحة',409);
 const aircraftReason=String(data.profileChangeReason||'').trim();
 if(aircraftReason.length>500||/[\x00-\x1f]/.test(aircraftReason))throw Error(en?'Invalid edit reason':'سبب التعديل غير صالح');
 const resolved=await resolveAircraftReferences(data,old,await aircraftReferences(raw,a.scope),body.action==='activateAircraft');
 const catalogProofs=(resolved.proofs||[]) as {id:string;etag:string}[];
 const normalized=normalizeAircraft(resolved.data,old,{activate:body.action==='activateAircraft',userId:a.userId,email:a.email,reason:aircraftReason,lang:(body as Record<string,unknown>).lang==='en'?'en':'ar',catalog:resolved.catalog});
 requireAircraftInScope(a,{id:body.id||'__new__',model:normalized.model,type:normalized.type});
 for(const key of Object.keys(data))delete data[key];
 Object.assign(data,normalized);
 if(!data.name?.trim())throw Error(en?'Name is required':'الاسم مطلوب');
 if(all.some(r=>r.kind==='aircraft'&&r.id!==body.id&&(String(JSON.parse(r.data).name).trim().toUpperCase()===data.name||(data.identityKey&&aircraftIdentityKey(JSON.parse(r.data))===data.identityKey))))throw Error(en?'Aircraft registration or manufacturer identity and MSN already exists':'تسجيل الطائرة أو هوية المصنع والطراز وMSN موجودة');
 const protectedKeys=['usageOpening','usageMinutes','usageCycles','usageAdjustments','usageLastDeparture','lastCorrectionId'];
 for(const key of protectedKeys){if(old&&old[key]!==undefined)data[key]=old[key];else delete data[key];}
 const installedComponent=prior?await raw.prepare("SELECT id FROM planning_items WHERE workspace_id=? AND kind='component' AND state='approved' AND json_extract(data,'$.installation.aircraftId')=? LIMIT 1").bind(a.scope,prior.id).first():null;
 const managed=!!installedComponent||!!old?.usageOpening||all.some(r=>r.kind==='task'&&JSON.parse(r.data).aircraftId===prior?.id&&JSON.parse(r.data).schedule);
 if(managed&&(Number(data.hours)!==Number(old?.hours)||Number(data.cycles)!==Number(old?.cycles)))throw new AccessError(en?'Update counters via flight log or an approved correction request':'حدّث العدادات عبر سجل الرحلات أو طلب تصحيح معتمد');
 if(data.hours!==null)counter(data.hours,'الساعات الحالية');
 if(data.cycles!==null)counter(data.cycles,'الدورات الحالية',true);
 if(old&&((old.hours!=null&&(data.hours==null||Number(data.hours)<Number(old.hours)))||(old.cycles!=null&&(data.cycles==null||Number(data.cycles)<Number(old.cycles)))))throw Error(en?'Counters cannot be reduced. A correction requires a separate approved action':'لا يمكن تخفيض العدادات. التصحيح يحتاج إجراءً معتمدًا منفصلًا');
 const serviceKeys=['serviceDate','serviceHours','serviceCycles'];
 const hasService=serviceKeys.some(key=>data[key]!==''&&data[key]!==null&&data[key]!==undefined);
 if(hasService&&data.profileStatus==='verified')serviceBaseline(data);
 if(managed&&old&&['counterAsOf','counterSource','counterEvidenceVersionId'].some(key=>String(old[key]??'')!==String(data[key]??''))&&old.counterSnapshot)throw new AccessError(en?'The opening-balance reference is protected after use; document the correction through the approved procedure':'مرجع الرصيد الافتتاحي محمي بعد بدء الاستخدام؛ وثّق التصحيح عبر الإجراء المعتمد');
 if(managed&&old?.counterSnapshot)data.counterSnapshot=old.counterSnapshot as Record<string,unknown>;
 const used=all.some(r=>r.kind==='task'&&JSON.parse(r.data).aircraftId===prior?.id&&JSON.parse(r.data).schedule);
 if(used&&serviceKeys.some(key=>String(old?.[key]??'')!==String(data[key]??'')))throw new AccessError(en?'The service-entry reference is used in saved calculations and cannot be changed directly':'مرجع بدء الخدمة مستخدم في حسابات محفوظة ولا يمكن تغييره مباشرة');
 Object.assign(data,applyCustom(all.filter(r=>r.kind==='field').map(r=>JSON.parse(r.data)),'aircraft',data,old,true,data.profileStatus!=='verified').data);
 if(data.counterEvidenceVersionId){
  const version=await raw.prepare('SELECT * FROM document_versions WHERE id=? AND workspace_id=? AND published IS NOT NULL').bind(data.counterEvidenceVersionId,a.scope).first();
  const doc=version?await raw.prepare("SELECT * FROM extension_items WHERE id=? AND workspace_id=? AND kind='document'").bind(version.document_id,a.scope).first():null;
  const meta=doc?JSON.parse(String(doc.data)):null;
  const retained=old?.counterEvidenceVersionId===data.counterEvidenceVersionId&&(old?.counterEvidenceSnapshot as {digest?:string}|undefined)?.digest===version?.digest;
  if(!body.id||!version||!meta||(!retained&&(meta.activeLinks||[]).every((link:{type?:string;id?:string})=>link.type!=='aircraft'||link.id!==body.id)))throw Error(en?'Choose a published document version linked to this aircraft':'اختر إصدار مستند منشور مرتبط بهذه الطائرة');
  data.counterEvidenceSnapshot={versionId:version.id,documentId:version.document_id,digest:version.digest,fileName:version.file_name,revision:version.revision};
 }else delete data.counterEvidenceSnapshot;
 return {catalogProofs,aircraftReason};
}

export async function prepareTaskRecord({a,db,raw,all,prior,data}:{
 a:AccessContext;db:AccessDb;raw:D1Database;all:RecordRow[];prior:RecordRow|null;data:WriteData;
}):Promise<TaskPreparation>{
 const old=parsed(prior);
 if(old?.aircraftId)await requireAircraftIdInScope(a,old.aircraftId);
 for(const key of ['closedBy','closedAt','completionId','nextTaskId','planningApprovalOrigin']){if(old?.[key]!==undefined)data[key]=old[key];else delete data[key];}
 if(data.authorizedVariation)throw new AccessError('التسامح يدار عبر طلب موثق مستقل');
 if(old?.schedule||data.schedule)throw new AccessError('المهمة الآلية محمية. استخدم سجل التنفيذ والاعتماد لإعادة حسابها');
 if(data.status==='closed'&&old?.status!=='closed')throw new AccessError('يتم الإغلاق عبر إجراء الإغلاق بعد اعتماد المهمة');
 if(data.status==='withdrawn'||old?.status==='withdrawn')throw new AccessError('سحب التخطيط يدار بخطة انتقال معتمدة');
 if(old?.status==='closed')throw new AccessError('المهمة مغلقة ولا تقبل التعديل');
 if(prior&&data._revision!==old?._revision)throw new AccessError('تغيرت المهمة؛ حدّث الصفحة قبل التعديل',409);
 data.reviewState='draft';data.modifiedBy=a.userId;data.submittedBy=null;data.reviewedBy=null;data.approvedBy=null;
 let programGuard:{id:string;etag:string}|null=null;
 if(data.programRevisionId){
  const p=(await db.select().from(programRevisions).where(and(eq(programRevisions.id,data.programRevisionId),eq(programRevisions.workspaceId,a.scope))))[0];
  const retained=old?.programRevisionId===data.programRevisionId&&old?.programTaskCode===data.programTaskCode&&old?.aircraftId===data.aircraftId;
  if(!p||!(p.state==='approved'||(p.state==='superseded'&&retained)))throw new AccessError('اختر إصدار برنامج معتمدًا وساريًا');
  programGuard={id:p.id,etag:p.etag};
  const program=JSON.parse(p.data);
  const definition=await programDefinition(raw,a.scope,p,data.programTaskCode as string);
  if(program.effectiveDate>programToday()||!definition||!applies(program,definition,data.aircraftId as string))throw Error('المهمة لا تنطبق على الطائرة المختارة أو لم يحن سريان البرنامج');
  data.requiredWorkCard=definition.requiredWorkCard===true;
  data.programSnapshot={programCode:p.code,revision:p.revision,taskCode:definition.code,sourceReference:program.sourceReference,sourceRevision:program.sourceRevision,first:definition.first,repeat:definition.repeat};
  data.reference=definition.reference;data.name=definition.title;
 }else{delete data.programSnapshot;delete data.programTaskCode;delete data.programRevisionId;}
 if(!data.name?.trim())throw Error('الاسم مطلوب');
 const planeGuard=all.find(r=>r.id===data.aircraftId&&r.kind==='aircraft')||null;
 requireAircraftReady(planeGuard?JSON.parse(planeGuard.data):null);
 if(!planeGuard)throw Error('اختر طائرة');
 requireAircraftInScope(a,{id:planeGuard.id,...JSON.parse(planeGuard.data)});
 Object.assign(data,taskLimits(data));
 const taskCost=normalizeWorkCost(data.cost,'تكلفة المهمة');if(taskCost)data.cost=taskCost;else delete data.cost;
 if(!['open','closed'].includes(data.status as string))throw Error('حالة غير صحيحة');
 Object.assign(data,applyCustom(all.filter(r=>r.kind==='field').map(r=>JSON.parse(r.data)),'task',data,old,true,false).data);
 return {planeGuard,programGuard};
}

export async function prepareFieldRecord({all,prior,data}:{
 all:RecordRow[];prior:RecordRow|null;data:WriteData;
}):Promise<void>{
 const old=parsed(prior);
 if(prior&&data._revision!==old?._revision)throw new AccessError('تغير تعريف الحقل. حدّث الصفحة',409);
 const normalized=normalizeField(data,old,all.filter(r=>r.kind==='field').map(r=>JSON.parse(r.data)),all.map(r=>({...r,data:JSON.parse(r.data)})));
 for(const key of Object.keys(data))delete data[key];
 Object.assign(data,normalized.field);
}

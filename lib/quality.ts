import {newDependencies,isoTime} from './domain';
import {shortText} from './planning';
import {counter} from './recurrence';
import {validDate} from './program';
import {canonical} from './backup-format';
import {componentAircraftId} from './component-tree';

export const qualityKinds=['authorization','calibration','stock_lot','lot_issue','work_template','work_card'];
export const privileges=['maintenance','inspection','release','planning_review','engineering_approval'];

type Dict=Record<string,unknown>;

// A hydrated extension row (or record/planning row): the facade decodes the JSON
// `data` column in place, so the payload is read by kind below.
interface Row{
 id:string;
 kind:string;
 state?:string;
 created?:string;
 user_id?:string;
 data:Dict;
}

type AuthorizationData={
 userId:string;organization:string;licenseNumber:string;validFrom:string;validUntil:string;licenseExpires:string;trainingExpires:string;
 privileges:string[];allModels:boolean;models:string[];aircraftIds?:string[];subjectKey:string;status:string;supersedesId:string|null;reference:string;notes?:string;
};

type CalibrationData={
 resourceId:string;serialNumber:string;calibratedAt:string;validUntil:string;provider:string;rangeAndUncertainty:string;
 status:string;subjectKey:string;supersedesId:string|null;reference:string;
};

type StockLotData={
 partId:string;batchNumber:string;serialNumber:string;receivedAt:string;receivedQuantity:number;remaining:number;expiryDate:string;
 noShelfLimit:boolean;status:string;inspectorAuthorizationId:string;model:string;supplier:string;certificateType:string;reference:string;notes?:string;
};

type CertificateSnapshot={reference:string;batchNumber:string;serialNumber:string;expiryDate:string;evidence:unknown};

type LotIssueData={
 lotId:string;partId:string;quantity:number;issuedAt:string;targetType:string;targetId:string;
 materialRequestId:string|null;reference:string;certificateSnapshot:CertificateSnapshot;usedByCard?:string;
};

type WorkStep={
 code:string;description:string;manualReference:string;manualRevision:string;
 minimum:number|null;maximum:number|null;unit:string;independentRequired:boolean;naAllowed:boolean;
};

type RequiredPart={partId:string;quantity:number};

type WorkTemplateData={
 templateCode:string;revision:string;name:string;taskReference:string;allAssets:boolean;models:string[];partNumbers:string[];
 steps:WorkStep[];requiredToolIds:string[];requiredParts:RequiredPart[];reference:string;
};

type WorkResult=Dict&{code:string;value:number|null;naReference:string;performerAuthorizationId?:string;inspectorAuthorizationId?:string;result?:string};

type WorkCardData={
 targetIdentitySnapshot:{model:string;partNumber:string;serialNumber:string;aircraftId:string|null};
 taskType:string;taskId:string;aircraftId:string|null;componentId:string|null;templateId:string;templateSnapshot:Dict;
 startAt:string;endAt:string;results:WorkResult[];calibrationIds:string[];toolSnapshot:unknown[];issueIds:string[];materialSnapshot:unknown[];
 actualManHours:number;performerAuthorizationId:string;inspectorAuthorizationId:string;reference:string;replacesId:string|null;notes?:string;
};

interface Statement{prepare(sql:string):{bind(...args:unknown[]):unknown}}

interface EffectWriter{id:string;token:string;now:string;proof:string;proofArgs:unknown[]}

type DependencySet=ReturnType<typeof newDependencies>;

const record=(v:unknown):Dict=>(v&&typeof v==='object'?v as Dict:{});
const stateOf=(row:Row)=>row.state??'';
const readableStates:readonly string[]=['approved','superseded'];

const list=(raw:unknown,max=100)=>{
 if(!Array.isArray(raw)||raw.length>max||new Set(raw).size!==raw.length||raw.some(x=>typeof x!=='string'||!x.trim()||x.length>150))throw Error('قائمة غير صالحة');
 return (raw as string[]).map(v=>v.trim()).sort();
};
const day=(v:unknown,label:string)=>{if(!validDate(v as string))throw Error('تحقق من '+label);return v as string};
const qty=(v:unknown)=>{const n=counter(v,'الكمية');if(n<=0||n!==Math.round(n*1e6)/1e6)throw Error('كمية موجبة بدقة ست منازل عشرية مطلوبة');return n};
const measure=(v:unknown)=>{if(v===''||v==null)return null;if(!['string','number'].includes(typeof v)||String(v).trim()===''||!Number.isFinite(Number(v))||Math.abs(Number(v))>1e12)throw Error('قياس أو حد قبول غير صحيح');return Number(v)};

function previousVersion(kind:string,key:string,c:{items:Row[]},dep:DependencySet){
 const p=c.items.find(r=>r.kind===kind&&r.state==='approved'&&r.data.subjectKey===key);
 if(p)dep.add('extension_items',p);
 return p?.id||null;
}

export function authorizationAt(c:{items:Row[]},id:string,at:string,model:string,privilege:string,dep?:DependencySet,aircraftId?:string|null){
 const row=c.items.find(r=>r.id===id&&r.kind==='authorization'&&readableStates.includes(stateOf(r)));
 if(!row)throw Error('تفويض الموظف غير معتمد');
 const d=row.data as AuthorizationData,date=at.slice(0,10);
 if(d.status!=='active'||date<d.validFrom||date>d.validUntil||date>d.licenseExpires||date>d.trainingExpires||!d.privileges.includes(privilege)||!d.allModels&&!d.models.includes(model))throw Error('ترخيص أو تدريب أو تفويض الموظف لا يغطي التاريخ والطراز والإجراء');
 if(Array.isArray(d.aircraftIds)&&d.aircraftIds.length&&aircraftId&&!d.aircraftIds.includes(aircraftId))throw Error('تفويض الموظف لا يغطي هذه الطائرة ضمن نطاقه');
 const later=c.items.filter(r=>r.kind==='authorization'&&readableStates.includes(stateOf(r))&&(r.data as AuthorizationData).subjectKey===d.subjectKey&&(r.data as AuthorizationData).validFrom<=date).sort((a,b)=>(b.data as AuthorizationData).validFrom.localeCompare((a.data as AuthorizationData).validFrom)||(b.created??'').localeCompare(a.created??''))[0];
 if(later&&later.id!==row.id)throw Error('يوجد إصدار تفويض أحدث سارٍ في وقت الإجراء');
 dep?.add('extension_items',row);
 return row;
}

export function calibrationAt(c:{items:Row[]},id:string,start:string,end:string,dep?:DependencySet){
 const row=c.items.find(r=>r.id===id&&r.kind==='calibration'&&readableStates.includes(stateOf(r)));
 if(!row)throw Error('معايرة الأداة لا تغطي نافذة الاستخدام كاملة');
 const d=row.data as CalibrationData;
 if(d.status!=='valid'||start.slice(0,10)<d.calibratedAt||end.slice(0,10)>d.validUntil)throw Error('معايرة الأداة لا تغطي نافذة الاستخدام كاملة');
 const later=c.items.filter(r=>r.kind==='calibration'&&readableStates.includes(stateOf(r))&&(r.data as CalibrationData).subjectKey===d.subjectKey&&(r.data as CalibrationData).calibratedAt<=end.slice(0,10)).sort((a,b)=>(b.data as CalibrationData).calibratedAt.localeCompare((a.data as CalibrationData).calibratedAt)||(b.created??'').localeCompare(a.created??''))[0];
 if(later&&later.id!==row.id)throw Error('حالة أداة أحدث تسري في نافذة الاستخدام');
 dep?.add('extension_items',row);
 return row;
}

export function normalizeWorkSteps(raw:unknown){
 if(!Array.isArray(raw)||!raw.length||raw.length>100)throw Error('القالب يتطلب 1–100 خطوة');
 const seen=new Set<string>();
 return raw.map((item:unknown):WorkStep=>{
  const r=record(item),code=shortText(r.code,'رمز الخطوة',40).toUpperCase();
  if(seen.has(code))throw Error('خطوة مكررة');
  seen.add(code);
  const minimum=measure(r.minimum),maximum=measure(r.maximum);
  if(minimum!==null&&maximum!==null&&minimum>maximum)throw Error('حدود قبول معكوسة');
  return {code,description:shortText(r.description,'وصف الخطوة',1000),manualReference:shortText(r.manualReference,'مرجع بيانات العمل',300),manualRevision:shortText(r.manualRevision,'إصدار بيانات العمل',100),minimum,maximum,unit:shortText(r.unit||'','وحدة القياس',50,minimum!==null||maximum!==null),independentRequired:r.independentRequired===true,naAllowed:r.naAllowed===true};
 });
}

export function validateWorkResults(template:{steps:WorkStep[]},raw:unknown){
 if(!Array.isArray(raw)||raw.length!==template.steps.length||new Set(raw.map((r:unknown)=>record(r).code)).size!==raw.length)throw Error('أكمل كل خطوات القالب دون حذف أو تكرار');
 return template.steps.map((step):WorkResult=>{
  const r=(raw as Dict[]).find(x=>x.code===step.code);
  if(!r||!['pass','not_applicable'].includes(r.result as string))throw Error('الخطوة غير منفذة أو راسبة: '+step.code);
  const value=measure(r.value),naReference=shortText(r.naReference||'','مرجع عدم الانطباق',500,false);
  if(r.result==='not_applicable'&&(!step.naAllowed||!naReference))throw Error('عدم انطباق غير مسموح أو بلا مرجع');
  if(r.result==='pass'&&(step.minimum!==null||step.maximum!==null)&&(value===null||step.minimum!==null&&value<step.minimum||step.maximum!==null&&value>step.maximum))throw Error('القياس خارج حد القبول: '+step.code);
  return {...r,code:step.code,value,naReference};
 });
}

export function normalizeQuality(kind:string,raw:Dict,old:Row|undefined,c:{items:Row[];planning:Row[];records:Row[];members:Row[]}){
 const dep=newDependencies();
 let data:Dict;
 if(kind==='authorization'){
  const userId=shortText(raw.userId,'هوية الموظف',150);
  if(!c.members.some(m=>m.user_id===userId&&m.state==='active'))throw Error('اختر موظفًا بعضوية فعالة');
  const organization=shortText(raw.organization,'مؤسسة التفويض'),licenseNumber=shortText(raw.licenseNumber,'رقم الترخيص'),validFrom=day(raw.validFrom,'بداية التفويض'),validUntil=day(raw.validUntil,'نهاية التفويض'),licenseExpires=day(raw.licenseExpires,'انتهاء الترخيص'),trainingExpires=day(raw.trainingExpires,'انتهاء التدريب'),p=list(raw.privileges||[]),models=list(raw.models||[]),aircraftIds=list(raw.aircraftIds||[],500);
  for(const pid of aircraftIds)dep.add('records',c.records.find(r=>r.id===pid&&r.kind==='aircraft'));
  if(validFrom>validUntil||validFrom>licenseExpires||validFrom>trainingExpires||!p.length||p.some(v=>!privileges.includes(v))||!raw.allModels&&!models.length)throw Error('فترة التفويض أو الصلاحيات أو الطرز غير صحيحة');
  const subjectKey=userId+'|'+organization;
  data={userId,organization,licenseNumber,validFrom,validUntil,licenseExpires,trainingExpires,privileges:p,allModels:raw.allModels===true,models,aircraftIds,subjectKey,status:raw.status==='suspended'?'suspended':'active',supersedesId:previousVersion(kind,subjectKey,c,dep),reference:shortText(raw.reference,'مرجع تفويض المؤسسة')};
 }else if(kind==='calibration'){
  const resource=dep.add('planning_items',c.planning.find(p=>p.id===raw.resourceId&&p.kind==='resource'&&p.data.type==='tool')),serialNumber=shortText(raw.serialNumber,'تسلسل الأداة',100).toUpperCase(),calibratedAt=day(raw.calibratedAt,'تاريخ المعايرة'),validUntil=day(raw.validUntil,'انتهاء المعايرة');
  if(validUntil<calibratedAt)throw Error('فترة معايرة غير صحيحة');
  const subjectKey=resource.id+'|'+serialNumber;
  data={resourceId:resource.id,serialNumber,calibratedAt,validUntil,provider:shortText(raw.provider,'جهة المعايرة'),rangeAndUncertainty:shortText(raw.rangeAndUncertainty,'نطاق المعايرة ودقتها / إحالة الشهادة',2000),status:raw.status==='quarantine'?'quarantine':'valid',subjectKey,supersedesId:previousVersion(kind,subjectKey,c,dep),reference:shortText(raw.reference,'رقم شهادة المعايرة')};
 }else if(kind==='stock_lot'){
  const part=dep.add('extension_items',c.items.find(p=>p.id===raw.partId&&p.kind==='stock')),batchNumber=shortText(raw.batchNumber,'رقم الدفعة',100).toUpperCase(),serialNumber=shortText(raw.serialNumber||'','تسلسل القطعة',100,false).toUpperCase(),receivedQuantity=qty(raw.receivedQuantity),receivedAt=isoTime(raw.receivedAt,'وقت الاستلام');
  if(serialNumber&&receivedQuantity!==1)throw Error('القطعة ذات التسلسل الفردي كميتها واحد');
  if(c.items.some(r=>r.id!==old?.id&&r.kind==='stock_lot'&&r.state==='approved'&&(r.data as StockLotData).partId===part.id&&(r.data as StockLotData).batchNumber===batchNumber&&(r.data as StockLotData).serialNumber===serialNumber))throw Error('الدفعة والتسلسل مسجلان');
  const allocated=c.items.filter(r=>r.id!==old?.id&&r.kind==='stock_lot'&&r.state==='approved'&&(r.data as StockLotData).partId===part.id).reduce((n,r)=>n+(r.data as StockLotData).remaining,0);
  if(receivedQuantity+allocated>part.data.onHand+0.000001)throw Error('كميات الدفعات تتجاوز الرصيد الفعلي');
  const expiryDate=raw.noShelfLimit===true?'':day(raw.expiryDate,'انتهاء صلاحية الرف'),status=raw.status==='released'?'released':'quarantine',inspectorAuthorizationId=(raw.inspectorAuthorizationId as string|undefined)||'';
  if(status==='released')authorizationAt(c,inspectorAuthorizationId,receivedAt,(raw.model as string|undefined)||'','inspection',dep);
  data={partId:part.id,batchNumber,serialNumber,receivedAt,receivedQuantity,remaining:receivedQuantity,expiryDate,noShelfLimit:raw.noShelfLimit===true,status,inspectorAuthorizationId,model:shortText(raw.model||'','طراز الفحص',150,false),supplier:shortText(raw.supplier,'المورد'),certificateType:shortText(raw.certificateType,'نوع شهادة الإطلاق / المطابقة',100),reference:shortText(raw.reference,'مرجع شهادة الدفعة')};
 }else if(kind==='lot_issue'){
  const lot=dep.add('extension_items',c.items.find(r=>r.id===raw.lotId&&r.kind==='stock_lot'&&r.state==='approved')),part=dep.add('extension_items',c.items.find(r=>r.id===lot.data.partId&&r.kind==='stock')),quantity=qty(raw.quantity),issuedAt=isoTime(raw.issuedAt,'وقت الصرف');
  if(lot.data.status!=='released'||lot.data.expiryDate&&issuedAt.slice(0,10)>lot.data.expiryDate||issuedAt<lot.data.receivedAt||quantity>lot.data.remaining||part.data.externalMaster)throw Error('الدفعة غير صالحة أو رصيدها غير كافٍ أو مرجعه نظام خارجي');
  let materialRequestId:string|null=null,targetType=raw.targetType as string,targetId=raw.targetId as string;
  if(raw.materialRequestId){
   const material=dep.add('extension_items',c.items.find(r=>r.id===raw.materialRequestId&&r.kind==='material'&&r.state==='approved'));
   if(material.data.partId!==part.id||material.data.quantity!==quantity)throw Error('الطلب لا يطابق المادة والكمية');
   materialRequestId=material.id;
   targetType=material.data.targetType as string;
   targetId=material.data.targetId as string;
  }
  if(quantity>part.data.onHand-(materialRequestId?0:part.data.reserved)||materialRequestId&&quantity>part.data.reserved)throw Error('الرصيد أو الحجز غير كافٍ');
  const target=targetType==='task'?dep.add('records',c.records.find(t=>t.id===targetId&&t.kind==='task')):targetType==='package'?dep.add('planning_items',c.planning.find(t=>t.id===targetId&&t.kind==='package')):targetType==='unit_task'?dep.add('extension_items',c.items.find(t=>t.id===targetId&&t.kind==='unit_task')):null;
  if(!target)throw Error('اربط الصرف بمهمة أو حزمة');
  data={lotId:lot.id,partId:part.id,quantity,issuedAt,targetType,targetId,materialRequestId,reference:shortText(raw.reference,'مرجع الصرف'),certificateSnapshot:{reference:lot.data.reference,batchNumber:lot.data.batchNumber,serialNumber:lot.data.serialNumber,expiryDate:lot.data.expiryDate,evidence:lot.data.evidenceSnapshot}};
 }else if(kind==='work_template'){
  const code=shortText(raw.templateCode,'رمز القالب',60).toUpperCase(),revision=shortText(raw.revision,'إصدار البطاقة',40),models=list(raw.models||[]),partNumbers=list(raw.partNumbers||[]),requiredToolIds=list(raw.requiredToolIds||[],30),requiredParts=raw.requiredParts||[];
  if(!raw.allAssets&&!models.length&&!partNumbers.length)throw Error('حدد انطباق القالب');
  for(const id of requiredToolIds)dep.add('planning_items',c.planning.find(p=>p.id===id&&p.kind==='resource'&&p.data.type==='tool'));
  if(!Array.isArray(requiredParts)||requiredParts.length>30||new Set(requiredParts.map((p:Dict)=>p.partId)).size!==requiredParts.length)throw Error('مواد القالب غير صحيحة');
  const parts=requiredParts.map((p:Dict)=>({partId:dep.add('extension_items',c.items.find(r=>r.kind==='stock'&&r.id===p.partId)).id,quantity:qty(p.quantity)}));
  if(c.items.some(r=>r.id!==old?.id&&r.kind===kind&&(r.data as WorkTemplateData).templateCode===code&&(r.data as WorkTemplateData).revision===revision))throw Error('إصدار القالب موجود');
  data={templateCode:code,revision,name:shortText(raw.name,'اسم بطاقة العمل'),taskReference:shortText(raw.taskReference,'رمز مهمة البرنامج أو مرجع المهمة'),allAssets:raw.allAssets===true,models,partNumbers,steps:normalizeWorkSteps(raw.steps),requiredToolIds,requiredParts:parts,reference:shortText(raw.reference,'بيانات العمل المعتمدة')};
 }else if(kind==='work_card'){
  const taskType=raw.taskType as string;
  if(!['task','unit_task'].includes(taskType))throw Error('نوع مهمة البطاقة غير صحيح');
  const template=dep.add('extension_items',c.items.find(r=>r.id===raw.templateId&&r.kind==='work_template'&&r.state==='approved')),task=taskType==='task'?dep.add('records',c.records.find(t=>t.id===raw.taskId&&t.kind==='task')):dep.add('extension_items',c.items.find(t=>t.id===raw.taskId&&t.kind==='unit_task'&&t.state==='approved')),component=taskType==='unit_task'?dep.add('planning_items',c.planning.find(p=>p.id===task.data.componentId&&p.kind==='component')):null,plane=c.records.find(p=>p.id===(component?componentAircraftId(component,c.planning):task.data.aircraftId));
  if(plane)dep.add('records',plane);
  const model=component?.data.model||plane?.data.model||'',taskReference=task.data.programTaskCode||task.data.definitionCode||task.data.reference;
  if(task.data.status==='withdrawn'||task.data.phase==='withdrawn'||template.data.taskReference!==taskReference||!template.data.allAssets&&!template.data.models.includes(model)&&!template.data.partNumbers.includes(component?.data.partNumber))throw Error('قالب العمل لا ينطبق على الواجب والأصل');
  const startAt=isoTime(raw.startAt,'بداية التنفيذ'),endAt=isoTime(raw.endAt,'نهاية التنفيذ');
  if(endAt<=startAt)throw Error('نافذة تنفيذ غير صحيحة');
  const results=validateWorkResults(template.data as WorkTemplateData,raw.results),people=new Set<unknown>();
  for(const r of results){
   const performer=authorizationAt(c,r.performerAuthorizationId||(raw.performerAuthorizationId as string|undefined)||'',startAt,model,'maintenance',dep,plane?.id||null);
   authorizationAt(c,performer.id,endAt,model,'maintenance',dep,plane?.id||null);
   people.add(performer.data.userId);
   r.performerAuthorizationId=performer.id;
   const step=(template.data as WorkTemplateData).steps.find(s=>s.code===r.code)!;
   if(step.independentRequired&&r.result==='pass'){
    const inspector=authorizationAt(c,r.inspectorAuthorizationId||(raw.inspectorAuthorizationId as string|undefined)||'',startAt,model,'inspection',dep,plane?.id||null);
    authorizationAt(c,inspector.id,endAt,model,'inspection',dep,plane?.id||null);
    if(inspector.data.userId===performer.data.userId)throw Error('الفحص المستقل يتطلب شخصًا مختلفًا عن المنفذ');
    people.add(inspector.data.userId);
    r.inspectorAuthorizationId=inspector.id;
   }
  }
  const tools=list(raw.calibrationIds||[],30).map(id=>calibrationAt(c,id,startAt,endAt,dep));
  if((template.data as WorkTemplateData).requiredToolIds.some(id=>!tools.some(r=>(r.data as CalibrationData).resourceId===id)))throw Error('أداة مطلوبة أو معايرتها غير مكتملة');
  const issueIds=list(raw.issueIds||[],30),issues=issueIds.map(id=>dep.add('extension_items',c.items.find(r=>r.id===id&&r.kind==='lot_issue'&&r.state==='approved')));
  for(const issue of issues){
   if(issue.data.certificateSnapshot.expiryDate&&endAt.slice(0,10)>issue.data.certificateSnapshot.expiryDate)throw Error('صلاحية المادة لا تغطي نافذة استخدامها');
   if(issue.data.issuedAt>endAt||issue.data.usedByCard&&issue.data.usedByCard!==raw.replacesId)throw Error('صرف بعد التنفيذ أو مستخدم ببطاقة أخرى');
   const p=issue.data.targetType==='package'?c.planning.find(x=>x.id===issue.data.targetId):null;
   if(!(issue.data.targetId===task.id&&issue.data.targetType===taskType)&&!(p?.data as {taskIds?:string[]}|undefined)?.taskIds?.includes(task.id))throw Error('الصرف لا يخص المهمة أو حزمتها');
  }
  if((template.data as WorkTemplateData).requiredParts.some(p=>issues.filter(i=>i.data.partId===p.partId).reduce((n,i)=>n+Number(i.data.quantity),0)<p.quantity))throw Error('مواد بطاقة العمل غير مكتملة');
  const actualManHours=counter(raw.actualManHours,'ساعات العمل الفعلية');
  if(actualManHours<=0||actualManHours>(Date.parse(endAt)-Date.parse(startAt))/3600000*people.size+0.000001)throw Error('ساعات العمل تتجاوز عدد العاملين ونافذة التنفيذ');
  let replacesId:string|null=null;
  if(raw.replacesId){
   const previous=dep.add('extension_items',c.items.find(r=>r.id===raw.replacesId&&r.kind==='work_card'&&r.state==='approved'&&r.data.taskId===task.id&&r.data.taskType===taskType));
   replacesId=previous.id;
  }else if(c.items.some(r=>r.kind==='work_card'&&r.state==='approved'&&(r.data as WorkCardData).taskId===task.id&&(r.data as WorkCardData).taskType===taskType))throw Error('توجد بطاقة معتمدة؛ أنشئ مراجعة مرتبطة بالأصل');
  data={targetIdentitySnapshot:{model,partNumber:component?.data.partNumber||'',serialNumber:component?.data.serialNumber||'',aircraftId:plane?.id||null},taskType,taskId:task.id,aircraftId:plane?.id||null,componentId:component?.id||null,templateId:template.id,templateSnapshot:template.data,startAt,endAt,results,calibrationIds:tools.map(r=>r.id),toolSnapshot:tools.map(r=>({id:r.id,...r.data})),issueIds,materialSnapshot:issues.map(r=>({id:r.id,...r.data})),actualManHours,performerAuthorizationId:(raw.performerAuthorizationId as string|undefined)||'',inspectorAuthorizationId:(raw.inspectorAuthorizationId as string|undefined)||'',reference:shortText(raw.reference,'أمر العمل / البطاقة الموقعة'),replacesId};
 }else throw Error('سجل جودة غير مدعوم');
 if(old&&old.data.reference!==data.reference)throw Error('مرجع السجل ثابت');
 data.notes=shortText(raw.notes||'','ملاحظات',2000,false);
 return {data,checks:dep.checks};
}

export function qualityEffects(db:Statement,scope:string,kind:string,d:Dict,c:{items:Row[];records:Row[]},w:EffectWriter){
 const result:unknown[]=[],update=(row:Row,data:Dict,state:string|undefined=row.state)=>db.prepare('UPDATE extension_items SET data=?,state=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND '+w.proof).bind(JSON.stringify(data),state,w.token,w.now,row.id,scope,...w.proofArgs);
 if(d.supersedesId){const prior=c.items.find(r=>r.id===d.supersedesId)!;result.push(update(prior,prior.data,'superseded'))}
 if(kind==='stock_lot'){const lot=d as StockLotData,part=c.items.find(r=>r.id===lot.partId)!;result.push(update(part,{...part.data,lotControlled:true}));}
 if(kind==='lot_issue'){
  const issue=d as LotIssueData,part=c.items.find(r=>r.id===issue.partId)!;
  const partData=part.data as {onHand:number;reserved:number},lot=c.items.find(r=>r.id===issue.lotId)!,lotData=lot.data as StockLotData;
  result.push(update(part,{...part.data,onHand:Math.round((partData.onHand-issue.quantity)*1e6)/1e6,reserved:Math.round((partData.reserved-(issue.materialRequestId?issue.quantity:0))*1e6)/1e6}),update(lot,{...lot.data,remaining:Math.round((lotData.remaining-issue.quantity)*1e6)/1e6}));
  if(issue.materialRequestId){const request=c.items.find(r=>r.id===issue.materialRequestId)!;result.push(update(request,{...request.data,issuedByMovement:w.id},'fulfilled'))}
 }
 if(kind==='work_card'){
  const card=d as WorkCardData;
  if(card.replacesId){const prev=c.items.find(r=>r.id===card.replacesId)!;result.push(update(prev,prev.data,'superseded'))}
  for(const id of card.issueIds){const issue=c.items.find(r=>r.id===id)!;result.push(update(issue,{...issue.data,usedByCard:w.id}));}
  if(card.taskType==='task'){const task=c.records.find(r=>r.id===card.taskId)!;result.push(db.prepare('UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND '+w.proof).bind(JSON.stringify({...task.data,workCardId:w.id,_revision:w.token}),w.now,task.id,scope,...w.proofArgs));}
  else{const task=c.items.find(r=>r.id===card.taskId)!;result.push(update(task,{...task.data,workCardId:w.id}));}
 }
 return result;
}

export function validateQualitySnapshot(items:Row[],planning:Row[],records:Row[]){
 for(const r of items.filter(r=>qualityKinds.includes(r.kind))){
  const d=r.data;
  if(r.kind==='authorization'){
   const a=d as AuthorizationData;
   day(a.validFrom,'بداية التفويض');day(a.validUntil,'نهاية التفويض');day(a.licenseExpires,'انتهاء الترخيص');day(a.trainingExpires,'انتهاء التدريب');
   if(a.validUntil<a.validFrom||!Array.isArray(a.privileges)||a.privileges.some(p=>!privileges.includes(p)))throw Error('تفويض غير صالح');
   if(Array.isArray(a.aircraftIds))for(const pid of a.aircraftIds)if(!records.some(x=>x.id===pid&&x.kind==='aircraft'))throw Error('طائرة في نطاق التفويض غير موجودة');
  }
  else if(r.kind==='calibration'){
   const cal=d as CalibrationData;
   if(!planning.some(p=>p.id===cal.resourceId&&p.kind==='resource'&&p.data.type==='tool')||!validDate(cal.validUntil)||cal.validUntil<cal.calibratedAt)throw Error('مرجع معايرة غير صحيح');
  }
  else if(r.kind==='stock_lot'){
   const lot=d as StockLotData,used=items.filter(i=>i.kind==='lot_issue'&&i.state==='approved'&&(i.data as LotIssueData).lotId===r.id).reduce((n,i)=>n+(i.data as LotIssueData).quantity,0);
   if(!items.some(p=>p.kind==='stock'&&p.id===lot.partId)||lot.remaining<0||r.state==='approved'&&Math.abs(lot.receivedQuantity-used-lot.remaining)>0.000001)throw Error('رصيد دفعة غير مطابق');
  }
  else if(r.kind==='lot_issue'){
   const issue=d as LotIssueData;
   if(!items.some(i=>i.kind==='stock_lot'&&i.id===issue.lotId&&(i.data as StockLotData).partId===issue.partId))throw Error('مصدر صرف دفعة مفقود');
  }
  else if(r.kind==='work_template')normalizeWorkSteps((d as WorkTemplateData).steps);
  else{
   const card=d as WorkCardData,template=items.find(t=>t.id===card.templateId&&t.kind==='work_template');
   if(!template||canonical(template.data)!==canonical(card.templateSnapshot))throw Error('قالب بطاقة العمل غير مطابق');
   const templateData=template.data as WorkTemplateData,results=validateWorkResults(templateData,card.results),ctx={items},model=card.targetIdentitySnapshot?.model;
   if(typeof model!=='string')throw Error('هوية أصل بطاقة العمل مفقودة');
   for(const v of results){
    const p=authorizationAt(ctx,v.performerAuthorizationId??'',card.startAt,model,'maintenance',undefined,card.aircraftId);
    authorizationAt(ctx,p.id,card.endAt,model,'maintenance',undefined,card.aircraftId);
    const step=templateData.steps.find(s=>s.code===v.code)!;
    if(step.independentRequired&&v.result==='pass'){
     const i=authorizationAt(ctx,v.inspectorAuthorizationId??'',card.startAt,model,'inspection',undefined,card.aircraftId);
     authorizationAt(ctx,i.id,card.endAt,model,'inspection',undefined,card.aircraftId);
     if(p.data.userId===i.data.userId)throw Error('فحص مستقل غير مستقل');
    }
   }
   for(const id of card.calibrationIds)calibrationAt(ctx,id,card.startAt,card.endAt);
   if(!(card.taskType==='task'?records:items).some(t=>t.id===card.taskId))throw Error('مهمة بطاقة العمل مفقودة');
   for(const id of card.issueIds){
    const issue=items.find(i=>i.id===id&&i.kind==='lot_issue');
    if(!issue)throw Error('صرف بطاقة العمل مفقود');
    if(r.state==='approved'&&(issue.data as LotIssueData).usedByCard!==r.id)throw Error('صرف بطاقة العمل مستخدم في بطاقة أخرى');
   }
  }
 }
}

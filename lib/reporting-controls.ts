import {newDependencies,isoTime} from './domain';
import {reliabilityRange,analyzeReliability} from './reliability';
import {augmentReliability} from './reliability-statistics';
import {programToday,validDate} from './program';
import {counter} from './recurrence';
import {shortText} from './planning';
import {canonical,sha256} from './backup-format';
import {poissonInterval} from './statistics';
import {componentAircraftId,resolvedComponentLife} from './component-tree';
import {due} from './due';
import {technicalMatrix} from './technical';
import {AccessError} from './permissions';

export const reportingKinds=['reliability_action','reliability_review','report_snapshot'];

type Dict=Record<string,unknown>;

// A hydrated domain row: the facade parses the JSON `data` column in place, so callers
// pass the row object as stored plus the decoded payload. `raw` keeps the untouched
// serialized payload for the dependency proof.
interface ReportingRow{
 id:string;
 kind:string;
 state?:string;
 code?:string;
 data:Dict;
 raw?:string;
 etag?:string;
 updated?:string;
 target_id?:string;
 version?:string|number|null;
 document_id?:string;
 published?:boolean|string|null;
 revision?:string|number;
 file_name?:string;
 digest?:string;
 storage_key?:string;
 size?:number;
 aircraft_id?:string;
}

interface ReportingContext{
 records:ReportingRow[];
 planning:ReportingRow[];
 items:ReportingRow[];
 flights:ReportingRow[];
 effective:ReportingRow[];
 completions:ReportingRow[];
 versions:ReportingRow[];
}

interface Criterion{
 event:'defects'|'unscheduled_removals'|'confirmed_failures';
 denominator:'hours'|'cycles';
 maximumRate:number;
 minimumExposure:number;
}

interface PoissonBound{rate:number|null;lower:number|null;upper:number|null;confidence:number}

interface Series{events:number;per1000FH:PoissonBound;per1000FC:PoissonBound}

interface ReliabilityPayload{
 summary:{hours:number;cycles:number;defects:number;unscheduledRemovals:number;unclassifiedRemovals:number;[key:string]:number};
 statistical:{defects:Series;unscheduledRemovals:Series;confirmedFailures:Series;unclassifiedFailures:number};
}

interface Statement{prepare(sql:string):{bind(...args:unknown[]):unknown}}

interface EffectWriter{id:string;token:string;now:string;proof:string;proofArgs:unknown[]}

const isOneOf=(value:string,allowed:readonly string[])=>allowed.includes(value);
const lessOrEqual=(left:number|null,right:number)=>left===null?0<=right:left<=right;
const greaterThan=(left:number|null,right:number)=>left===null?0>right:left>right;

function selectContext(raw:Dict,c:ReportingContext,dep:ReturnType<typeof newDependencies>){
 if(!Array.isArray(raw.aircraftIds)||!raw.aircraftIds.length||raw.aircraftIds.length>500||new Set(raw.aircraftIds).size!==raw.aircraftIds.length)throw Error('حدد 1–500 طائرة للنطاق');
 const ids=new Set<unknown>(raw.aircraftIds);
 for(const id of ids)dep.add('records',c.records.find(p=>p.id===id&&p.kind==='aircraft'));
 const components=c.planning.filter(p=>p.kind==='component'&&(ids.has(componentAircraftId(p,c.planning))||c.planning.some(m=>m.kind==='movement'&&m.state==='approved'&&m.data.componentId===p.id&&ids.has(m.data.aircraftId)))),
  unitIds=new Set<unknown>(components.map(p=>p.id));
 for(const p of components)dep.add('planning_items',p);
 return {...c,records:c.records.filter(r=>r.kind==='field'||r.kind==='aircraft'&&ids.has(r.id)||r.kind==='task'&&ids.has(r.data.aircraftId)),planning:c.planning.filter(r=>r.kind==='component'?unitIds.has(r.id):!r.data.aircraftId||ids.has(r.data.aircraftId)),flights:c.flights.filter(r=>ids.has(r.aircraft_id)),items:c.items.filter(r=>!['program_definition','report_snapshot','reliability_review','notification_job','alert_incident'].includes(r.kind)&&(!r.data.aircraftId||ids.has(r.data.aircraftId))&&(!r.data.componentId||unitIds.has(r.data.componentId)))};
}

async function factDigest(c:ReportingContext){
 const sorted=(rows:ReportingRow[])=>rows.slice().sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 return sha256(canonical({records:sorted(c.records),planning:sorted(c.planning),flights:sorted(c.flights),effective:sorted(c.effective),items:sorted(c.items),completions:sorted(c.completions),versions:sorted(c.versions).map(v=>({id:v.id,digest:v.digest,published:v.published}))}));
}

function intervalCriterion(raw:Dict):Criterion{
 const event=raw?.event as string;
 if(!isOneOf(event,['defects','unscheduled_removals','confirmed_failures'])||!isOneOf(raw?.denominator as string,['hours','cycles']))throw Error('حدد المؤشر ومقام التعرض');
 const denominator=raw.denominator as 'hours'|'cycles';
 const maximumRate=counter(raw.maximumRate,'أعلى معدل مقبول لكل 1000'),minimumExposure=counter(raw.minimumExposure,'أقل تعرض للمراجعة',denominator==='cycles');
 if(maximumRate>1e6||minimumExposure<=0)throw Error('حد معدل أو تعرض غير صحيح');
 return {event:event as Criterion['event'],denominator,maximumRate,minimumExposure};
}

function analysis(c:ReportingContext,from:string,to:string):ReliabilityPayload{
 const value=augmentReliability(c,analyzeReliability(c,{from,to})) as ReliabilityPayload&{generatedAt?:string};
 delete value.generatedAt;
 return value;
}

function evaluateCriterion(report:ReliabilityPayload,criterion:Criterion){
 const series=criterion.event==='defects'?report.statistical.defects:criterion.event==='unscheduled_removals'?report.statistical.unscheduledRemovals:report.statistical.confirmedFailures,
  exposure=report.summary[criterion.denominator],
  bounds=criterion.denominator==='hours'?series.per1000FH:series.per1000FC,
  classificationGap=criterion.event==='confirmed_failures'&&report.statistical.unclassifiedFailures>0||criterion.event==='unscheduled_removals'&&report.summary.unclassifiedRemovals>0;
 return {exposure,events:series.events,...bounds,conclusion:classificationGap?'classification_gap':exposure<criterion.minimumExposure?'insufficient_exposure':lessOrEqual(bounds.upper,criterion.maximumRate)?'effective':greaterThan(bounds.lower,criterion.maximumRate)?'ineffective':'insufficient_evidence'};
}

export async function normalizeReporting(kind:string,raw:Dict,old:ReportingRow|undefined,c:ReportingContext,strict=false){
 const dep=newDependencies();
 let data:Dict;
 const aircraftIds=(Array.isArray(raw.aircraftIds)?raw.aircraftIds:[]) as string[];
 if(kind==='report_snapshot'&&strict&&old&&old.data.snapshotPolicy==='historical_at_capture'){
  if(await sha256(canonical(old.data.payload))!==old.data.payloadDigest)throw new AccessError('بصمة اللقطة غير مطابقة',409);
  return {data:old.data,checks:[],historicalContext:true};
 }
 if(kind==='reliability_action'){
  const selected=selectContext(raw,c,dep),defectIds=(raw.defectIds as string[]|undefined)||[];
  if(!Array.isArray(defectIds)||defectIds.length>100||new Set(defectIds).size!==defectIds.length)throw Error('بلاغات غير صحيحة');
  for(const id of defectIds)dep.add('extension_items',selected.items.find(r=>r.id===id&&r.kind==='defect'));
  const classificationAt=isoTime(raw.classificationAt,'وقت التقييم الفني');
  const discoveredOn=(id:string)=>String(selected.items.find(r=>r.id===id)?.data.discoveredAt??'');
  if(defectIds.some(id=>discoveredOn(id)>classificationAt))throw Error('التقييم يسبق البلاغ');
  const failureDetermination=raw.failureDetermination as string;
  if(!isOneOf(failureDetermination,['confirmed_failure','no_fault','undetermined']))throw Error('حدد نتيجة تصنيف العطل');
  const dueDate=String(raw.dueDate||'');
  if(!validDate(dueDate))throw Error('موعد إجراء غير صالح');
  data={aircraftIds:aircraftIds.slice().sort(),defectIds:defectIds.slice().sort(),classificationAt,failureDetermination,title:shortText(raw.title,'عنوان الإجراء'),rootCause:shortText(raw.rootCause,'نتيجة تحليل السبب أو خطة التحقيق',3000),actionPlan:shortText(raw.actionPlan,'الإجراء التصحيحي ومؤشر متابعته',3000),responsible:shortText(raw.responsible,'المسؤول'),dueDate,criterion:intervalCriterion(raw.criterion as Dict),ampRecommendation:shortText(raw.ampRecommendation||'','أثر مقترح على AMP',2000,false),reference:shortText(raw.reference,'مرجع اجتماع / إجراء الاعتمادية'),phase:'open'};
 }else if(kind==='reliability_review'){
  const action=dep.add('extension_items',c.items.find(r=>r.id===raw.actionId&&r.kind==='reliability_action'&&r.state==='approved'));
  if(old&&old.data.actionId!==action.id)throw Error('الإجراء المستهدف ثابت');
  const selected=selectContext(action.data,c,dep);
  const from=raw.from as string,to=raw.to as string;
  reliabilityRange(from,to);
  if(to>programToday())throw Error('المراجعة تستخدم فترة فعلية مكتملة');
  const implementedAt=isoTime(raw.implementedAt,'وقت تنفيذ الإجراء'),reviewedAt=isoTime(raw.reviewedAt,'وقت مراجعة الفاعلية');
  if(reviewedAt<implementedAt||from<implementedAt.slice(0,10)||reviewedAt.slice(0,10)<to)throw Error('فترة مراجعة الفاعلية لا تسبق تنفيذ الإجراء ولا تنتهي بعد المراجعة');
  const report=analysis(selected,from,to),sourceDigest=await factDigest(selected);
  if(strict&&old!.data.sourceDigest!==sourceDigest)throw new AccessError('تغيرت مصادر المراجعة؛ احفظها وأعد فحصها',409);
  data={actionId:action.id,aircraftIds:action.data.aircraftIds,implementedAt,reviewedAt,from,to,criterion:action.data.criterion,evaluation:evaluateCriterion(report,action.data.criterion as Criterion),report,sourceDigest,implementationReference:shortText(raw.implementationReference,'دليل تنفيذ الإجراء',500),assessment:shortText(raw.assessment,'مراجعة المختص للنتيجة والقيود',3000),reference:shortText(raw.reference,'مرجع مراجعة الفاعلية')};
 }else{
  const snapshotPolicy=raw.snapshotPolicy?raw.snapshotPolicy as string:'require_current_source';
  if(!isOneOf(snapshotPolicy,['historical_at_capture','require_current_source']))throw Error('أساس اعتماد تقرير غير صالح');
  const selected=selectContext(raw,c,dep),reportType=raw.reportType as string;
  if(!isOneOf(reportType,['due','components','technical','reliability','quality','handover']))throw Error('نوع تقرير غير صحيح');
  const asOfDate=(strict?old!.data.asOfDate:programToday()) as string,generatedAt=(strict?old!.data.generatedAt:new Date().toISOString()) as string;
  const from=(raw.from as string|undefined)||'',to=(raw.to as string|undefined)||'';
  let payload:unknown;
  const dueRows=()=>selected.records.filter(t=>t.kind==='task').map(t=>({id:t.id,name:t.data.name,reference:t.data.reference,aircraft:selected.records.find(p=>p.id===t.data.aircraftId)?.data.name,nominal:{date:t.data.date,hours:t.data.hours,cycles:t.data.cycles},programRevisionId:t.data.programRevisionId||null,programTaskCode:t.data.programTaskCode||null,state:t.data.status,reviewState:t.data.reviewState,...due(t.data,selected.records.find(p=>p.id===t.data.aircraftId)?.data,asOfDate)}));
  const componentRows=()=>selected.planning.filter(r=>r.kind==='component').map(r=>{try{return {id:r.id,code:r.code,name:r.data.name,unitType:r.data.unitType||'component',aircraftId:componentAircraftId(r,c.planning),partNumber:r.data.partNumber,serialNumber:r.data.serialNumber,life:resolvedComponentLife(r,c.planning,c.records)}}catch(err){return {id:r.id,code:r.code,error:err instanceof Error?err.message:String(err)}}});
  if(reportType==='due')payload={rows:dueRows()};else if(reportType==='components')payload={rows:componentRows()};else if(reportType==='technical')payload={rows:await technicalMatrix({...selected,completions:selected.completions.map(r=>({...r,correctionId:selected.effective.find(e=>e.kind==='completion'&&e.target_id===r.id)?.version||null}))})};
  else if(reportType==='reliability'){reliabilityRange(from,to);if(to>asOfDate)throw Error('فترة اعتمادية مستقبلية');payload=analysis(selected,from,to)}
  else if(reportType==='quality')payload={rows:selected.items.filter(r=>['authorization','calibration','stock_lot','work_card'].includes(r.kind)).map(r=>({id:r.id,kind:r.kind,state:r.state,reference:r.data.reference,validUntil:r.data.validUntil||r.data.expiryDate||null,taskId:r.data.taskId||null,evidence:r.data.evidenceSnapshot||[]}))};
  else {
   const revisionIds=selected.records.map(r=>r.data.programRevisionId as string|undefined).filter((v):v is string=>!!v),
    targetIds=new Set<string>([...selected.records.map(r=>r.id),...selected.planning.map(r=>r.id),...revisionIds]),
    linksOf=(v:unknown)=>(Array.isArray(v)?v:[]) as {id:string}[],
    documents=c.items.filter(r=>r.kind==='document'&&linksOf(r.data.activeLinks).some(l=>targetIds.has(l.id))),
    docIds=new Set<string>(documents.map(r=>r.id));
   payload={fleet:selected.records.filter(r=>r.kind==='aircraft').map(r=>({id:r.id,...r.data})),due:dueRows(),components:componentRows(),technical:await technicalMatrix(selected),defects:selected.items.filter(r=>r.kind==='defect').map(r=>({id:r.id,state:r.state,...r.data})),documents:c.versions.filter(v=>v.published&&v.document_id!==undefined&&docIds.has(v.document_id)).map(v=>({id:v.id,revision:v.revision,fileName:v.file_name,digest:v.digest}))};
  }
  const sourceDigest=await factDigest(selected),payloadDigest=await sha256(canonical(payload));
  if(strict&&(old!.data.sourceDigest!==sourceDigest||old!.data.payloadDigest!==payloadDigest))throw new AccessError('تغيرت مصادر التقرير؛ أعد الحفظ والمراجعة',409);
  data={snapshotPolicy,reportType,title:shortText(raw.title,'عنوان التقرير'),aircraftIds:aircraftIds.slice().sort(),asOfDate,generatedAt,from,to,reference:shortText(raw.reference,'مرجع التقرير'),payload,payloadDigest,sourceDigest,sourceManifest:{aircraft:selected.records.filter(r=>r.kind==='aircraft').map(r=>({id:r.id,revision:r.data._revision})),flightIds:selected.flights.map(r=>r.id),effectiveVersions:selected.effective.map(r=>({kind:r.kind,targetId:r.target_id,version:r.version})),documents:c.versions.filter(v=>v.published).map(v=>({id:v.id,digest:v.digest}))}};
 }
 data.notes=shortText(raw.notes||'','ملاحظات',2000,false);
 return {data,checks:dep.checks};
}

export function reportingEffects(db:Statement,scope:string,kind:string,data:Dict,c:ReportingContext,w:EffectWriter){
 if(kind!=='reliability_review')return [];
 const action=c.items.find(r=>r.id===data.actionId)!;
 const conclusion=(data.evaluation as {conclusion:string}).conclusion;
 return [db.prepare('UPDATE extension_items SET data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND '+w.proof).bind(JSON.stringify({...action.data,phase:conclusion==='effective'?'closed':conclusion==='ineffective'?'followup':'awaiting_evidence',lastReviewId:w.id}),w.token,w.now,action.id,scope,...w.proofArgs)];
}

function validateStatistics(report:ReliabilityPayload){
 for(const key of ['hours','cycles','defects','unscheduledRemovals','unclassifiedRemovals'])counter(report?.summary?.[key],'تعرض أو عدد تقرير',key!=='hours');
 for(const [key,count] of [['defects',report.summary.defects],['unscheduledRemovals',report.summary.unscheduledRemovals],['confirmedFailures',report.statistical?.confirmedFailures?.events]] as const){
  const events=counter(count,'أحداث التقرير',true),expected={events,per1000FH:poissonInterval(events,report.summary.hours),per1000FC:poissonInterval(events,report.summary.cycles)};
  const a=key==='confirmedFailures'?report.statistical?.confirmedFailures:key==='defects'?report.statistical?.defects:report.statistical?.unscheduledRemovals;
  const actualCore=a?{events:a.events,per1000FH:a.per1000FH,per1000FC:a.per1000FC}:undefined;
  if(canonical(expected)!==canonical(actualCore))throw Error('حدود ثقة لا تطابق أحداث التقرير وتعرضه');
 }
 counter(report.statistical.unclassifiedFailures,'أعطال غير مصنفة',true);
}

export async function validateReportingSnapshot(items:ReportingRow[],planeIds:Set<string>){
 for(const r of items.filter(r=>reportingKinds.includes(r.kind))){
  const d=r.data;
  if(!Array.isArray(d.aircraftIds)||!d.aircraftIds.length||d.aircraftIds.length>500||new Set(d.aircraftIds).size!==d.aircraftIds.length||d.aircraftIds.some((id:string)=>!planeIds.has(id)))throw Error('نطاق تقرير مفقود أو غير صحيح');
  if(r.kind==='report_snapshot'){
   const snapshotPolicy=d.snapshotPolicy as string,reportType=d.reportType as string;
   if(!isOneOf(snapshotPolicy,['historical_at_capture','require_current_source'])||!isOneOf(reportType,['due','components','technical','reliability','quality','handover'])||!validDate(d.asOfDate as string)||!Number.isFinite(Date.parse(d.generatedAt as string))||!d.sourceManifest||!/^[a-f0-9]{64}$/.test(d.sourceDigest as string)||await sha256(canonical(d.payload))!==d.payloadDigest)throw Error('محتوى التقرير المجمد أو بصمته غير صحيح');
   if(reportType==='reliability'){reliabilityRange(d.from,d.to);validateStatistics(d.payload as ReliabilityPayload);}
  }else if(r.kind==='reliability_action'){
   intervalCriterion(d.criterion as Dict);
   if(d.lastReviewId&&!items.some(x=>x.id===d.lastReviewId&&x.kind==='reliability_review'&&x.state==='approved'&&x.data.actionId===r.id))throw Error('مراجعة فاعلية مفقودة');
  }else{
   const action=items.find(x=>x.id===d.actionId&&x.kind==='reliability_action'&&x.state==='approved');
   if(!action||canonical(action.data.criterion)!==canonical(d.criterion))throw Error('معيار مراجعة الفاعلية لا يطابق الإجراء المعتمد');
   intervalCriterion(d.criterion as Dict);
   reliabilityRange(d.from,d.to);
   validateStatistics(d.report as ReliabilityPayload);
   const expected=evaluateCriterion(d.report as ReliabilityPayload,d.criterion as Criterion);
   if(canonical(expected)!==canonical(d.evaluation))throw Error('نتيجة فاعلية لا تطابق التعرض وحدود الثقة');
  }
 }
}

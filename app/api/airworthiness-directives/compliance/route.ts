import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {normalizeCompliance,adComplianceStates,adDirectiveTypes,adComplianceCategories,complianceForecast,adMatrixSummary,adEffectivity,adComponentApplicability,adMatrixCsv} from '../../../../lib/fleet-compliance';
import {currentSetting} from '../../../../lib/settings';
import {readWriteBody} from '../../../../lib/payload';
import {backfillAircraftCompliance} from '../../../../lib/component-obligations';
export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>;etag?:string;updated?:string;modified_by?:string;submitted_by?:string;reviewed_by?:string;approved_by?:string};

export async function GET(req?:Request){try{
 const a=await access();
 const reqUrl=req?new URL(req.url):null;
 if(reqUrl?.searchParams.get('history')==='1'){const cid=reqUrl.searchParams.get('id');if(!cid)throw new AccessError('id مطلوب',400);const rows=(await env.DB!.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance_history' AND json_extract(data,'$.complianceId')=? ORDER BY created DESC").bind(a.scope,cid).all()).results||[];return Response.json({history:rows.map((r:any)=>({...r,data:JSON.parse(String(r.data))}))})}
 const c=await domainContext(env.DB!,a.scope);
 const directives=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state==='active');
 const archived=(c.items as DomainRow[]).filter(r=>r.kind==='ad_directive'&&r.state!=='active').map(r=>({id:r.id,state:r.state,data:r.data,etag:r.etag,updated:r.updated}));
 // 0.73.x — только الطائرات المحقَّقة (المفعلة) تدخل مصفوفة AD:
 // مسودات/بطاقات غير محقَّقة لا تظهر في شاشة AD.
 const aircraft=(c.records as DomainRow[]).filter(r=>r.kind==='aircraft'&&r.data?.profileStatus==='verified');
 const components=(c.records as DomainRow[]).filter(r=>r.kind==='component');
 const compliance=(c.items as DomainRow[]).filter(r=>r.kind==='ad_compliance');
 const componentCompliance=(c.items as DomainRow[]).filter(r=>r.kind==='component_compliance');
 const today=new Date().toISOString().slice(0,10);
 const cutoverSetting=await currentSetting(env.DB!,a.scope,'ad_migration','evidence');
 const cutover=!!cutoverSetting;
 const ceMap=new Map<string,string[]>();
 if(cutover){
  const ceRows=(await env.DB!.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='compliance_evidence'").bind(a.scope).all()).results||[];
  for(const ce of ceRows as Record<string,unknown>[]){let dd:Record<string,unknown>={};try{dd=JSON.parse(String(ce.data))}catch{};const cid=String(dd.complianceId||'');if(!cid)continue;if(!ceMap.has(cid))ceMap.set(cid,[]);ceMap.get(cid)!.push(String(dd.documentVersionId||''));}
 }
 // One cell shape for aircraft and component compliance records.
 const complianceRecord=(row:DomainRow|undefined|null)=>row?{id:row.id,state:String(row.state||''),status:String(row.data.status||''),applicability:String(row.data.applicability||'pending'),applicabilityReason:String(row.data.applicabilityReason||''),assessedBy:String(row.data.assessedBy||''),assessedAt:String(row.data.assessedAt||''),preliminary:row.data.preliminary===true,complianceDate:String(row.data.complianceDate||''),complianceReference:String(row.data.complianceReference||''),workOrderReference:String(row.data.workOrderReference||''),workOrderId:String(row.data.workOrderId||''),requiredPartNumber:String(row.data.requiredPartNumber||''),crsReference:String(row.data.crsReference||''),verifiedBy:String(row.data.verifiedBy||''),complianceMethodUsed:String(row.data.complianceMethodUsed||''),evidenceVersionId:cutover?(ceMap.get(row.id)||[])[0]||'':String(row.data.evidenceVersionId||''),evidenceVersionIds:cutover?(ceMap.get(row.id)||[]): (Array.isArray(row.data.evidenceVersionIds)?row.data.evidenceVersionIds:[]),accomplishedParts:Array.isArray(row.data.accomplishedParts)?row.data.accomplishedParts:[],notes:String(row.data.notes||''),plannedDate:String(row.data.plannedDate||''),dueDate:String(row.data.dueDate||''),complianceHours:row.data.complianceHours!=null?String(row.data.complianceHours):'',complianceCycles:row.data.complianceCycles!=null?String(row.data.complianceCycles):''}:null;
 const matrix=directives.map(d=>{
  const aircraftCells=aircraft.map(p=>{
   const comp=compliance.find(cr=>cr.data.directiveId===d.id&&cr.data.aircraftId===p.id);
   const record=complianceRecord(comp);
   return {aircraft:p,compliance:record,forecast:complianceForecast(d,record,today,p),scope:adEffectivity(d,p)};
  });
  const componentCells=components.map(cp=>{
   const comp=componentCompliance.find(cr=>cr.data.directiveId===d.id&&cr.data.componentId===cp.id);
   const record=complianceRecord(comp);
   // A recurring AD on a component is evaluated against the counters of the host
   // aircraft it is installed on, not against the last compliance reading itself.
   const host=aircraft.find(p=>p.id===String(cp.data?.currentAircraftId||''));
   return {component:{id:cp.id,name:String(cp.data?.name||cp.id),componentType:String(cp.data?.componentType||''),partNumber:String(cp.data?.partNumber||''),serialNumber:String(cp.data?.serialNumber||''),currentAircraftId:String(cp.data?.currentAircraftId||'')},compliance:record,forecast:complianceForecast(d,record,today,host),scope:adComponentApplicability(d,cp.data,host)};
  });
  return {directive:d,aircraft:aircraftCells,components:componentCells};
 });
 const format=req?new URL(req.url).searchParams.get('format'):null;
 if(format==='report'){
  const perDirective=matrix.map((m:any)=>({directiveId:m.directive?.id,directiveNumber:m.directive?.data?.directiveNumber,subject:m.directive?.data?.subject,type:m.directive?.data?.directiveType,total:m.aircraft?.length||0,compliant:(m.aircraft||[]).filter((c:any)=>c.compliance?.status==='compliant').length,overdue:(m.aircraft||[]).filter((c:any)=>c.compliance?.status==='overdue'||c.forecast?.dueState==='overdue').length,pending:(m.aircraft||[]).filter((c:any)=>!c.compliance?.status||c.compliance?.status==='pending').length,notApplicable:(m.aircraft||[]).filter((c:any)=>c.compliance?.status==='not_applicable').length}));
  const perAircraft=aircraft.map((p:any)=>({aircraftId:p.id,name:String(p.data?.name||''),model:String(p.data?.model||''),msn:String(p.data?.msn||''),total:matrix.length,compliant:matrix.filter((m:any)=>m.aircraft?.find((c:any)=>c.aircraft?.id===p.id)?.compliance?.status==='compliant').length,overdue:matrix.filter((m:any)=>m.aircraft?.find((c:any)=>c.aircraft?.id===p.id)?.compliance?.status==='overdue'||m.aircraft?.find((c:any)=>c.aircraft?.id===p.id)?.forecast?.dueState==='overdue').length}));
  return Response.json({summary:adMatrixSummary(matrix),perDirective,perAircraft,generatedAt:new Date().toISOString()});
 }
 if(format==='csv'){
  const lang=req&&new URL(req.url).searchParams.get('lang')==='en'?'en':'ar';
  const list=aircraft.map((p:any)=>({...p,name:String(p.data.name||''),model:String(p.data.model||''),msn:String(p.data.msn||'')}));
  return new Response(adMatrixCsv(matrix,list,adDirectiveTypes,adComplianceCategories,lang,today),{headers:{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="AeroPlan-ad-matrix.csv"','Cache-Control':'no-store'}});
 }
 if(format==='certificate'){
  const aid=reqUrl?.searchParams.get('aircraftId')||'';
  const plane=aircraft.find((p:any)=>p.id===aid);
  if(!plane)throw new AccessError('الطائرة غير موجودة',404);
  const escapeMap:Record<string,string>={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};const esc=(s:unknown)=>String(s??'').replace(/[&<>"']/g,(ch:string)=>escapeMap[ch]||ch);
  const rows=matrix.map((m:any)=>{const cell=(m.aircraft||[]).find((c:any)=>c.aircraft?.id===aid);if(!cell||cell.scope?.applicable===false)return null;const d=m.directive?.data||{};const comp=cell.compliance||{};return {directiveNumber:String(d.directiveNumber||''),subject:String(d.subject||''),directiveType:String(d.directiveType||''),status:String(comp.status||'pending'),complianceDate:String(comp.complianceDate||''),complianceReference:String(comp.complianceReference||''),workOrderReference:String(comp.workOrderReference||''),dueDate:String(cell.forecast?.nextDue||cell.forecast?.dueDate||'')};}).filter(Boolean);
  const compliant=rows.filter((r:any)=>r.status==='compliant').length;
  const body={aircraft:{id:plane.id,name:String(plane.data?.name||''),model:String(plane.data?.model||''),msn:String(plane.data?.msn||'')},generatedAt:new Date().toISOString(),generatedBy:a.email,total:rows.length,compliant,directives:rows};
  const digestBuf=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(body)));
  const digest=Array.from(new Uint8Array(digestBuf),b=>b.toString(16).padStart(2,'0')).join('');
  const tr=(r:any)=>`<tr><td>${esc(r.directiveNumber)}</td><td>${esc(r.subject)}</td><td>${esc(r.status)}</td><td>${esc(r.complianceDate)}</td><td>${esc(r.complianceReference)}</td><td>${esc(r.workOrderReference)}</td></tr>`;
  const html=`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>شهادة امتثال التوجيهات - ${esc(body.aircraft.name)}</title><style>body{font-family:Arial,sans-serif;margin:32px;color:#111}h1{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px}td,th{border:1px solid #999;padding:6px;text-align:right}th{background:#eee}.meta{margin:4px 0}.hash{font-family:monospace;direction:ltr;font-size:11px;word-break:break-all}.sign{margin-top:40px;display:flex;justify-content:space-between}@media print{body{margin:12mm}}</style></head><body><h1>شهادة امتثال التوجيهات الإلزامية</h1><p class="meta">الطائرة: <strong>${esc(body.aircraft.name)}</strong> · الطراز: ${esc(body.aircraft.model)} · الرقم التسلسلي: ${esc(body.aircraft.msn)}</p><p class="meta">تاريخ الإصدار: ${body.generatedAt} · أُصدرت بواسطة: ${esc(body.generatedBy)}</p><p class="meta">إجمالي التوجيهات المنطبقة: ${body.total} · الممتثل: ${compliant}</p><table><thead><tr><th>رقم التوجيه</th><th>الموضوع</th><th>الحالة</th><th>تاريخ الامتثال</th><th>المرجع</th><th>أمر العمل</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table><p class="meta" style="margin-top:16px">بصمة الشهادة (SHA-256): <span class="hash">${digest}</span></p><div class="sign"><div>توقيع المسؤول الفني: ____________________</div><div>توقيع مدير الصيانة: ____________________</div></div></body></html>`;
  return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
 }
 return Response.json({matrix,states:adComplianceStates,types:adDirectiveTypes,categories:adComplianceCategories,directives,archived,summary:adMatrixSummary(matrix),aircraft:aircraft.map(p=>{const refs=(p.data.catalogRefs||{}) as Record<string,unknown>;const snapshots=(p.data.catalogSnapshot||{}) as Record<string,unknown>;return{id:p.id,name:String(p.data.name||''),model:String(p.data.model||''),msn:String(p.data.msn||''),variantId:String(refs.variant||''),catalogRefs:refs,catalogSnapshot:snapshots,hours:p.data.hours!=null&&String(p.data.hours).trim()!==''?String(p.data.hours):'',cycles:p.data.cycles!=null&&String(p.data.cycles).trim()!==''?String(p.data.cycles):''}})});
}catch(e){return failure(e)}}

export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);
 const db=env.DB!,b=await readWriteBody(req) as Record<string,unknown>;
 if(JSON.stringify(b).length>12000)throw Error('حجم السجل كبير');
 if(b.action==='backfillObligations'){requirePermission(a,'manage_technical');const result=await backfillAircraftCompliance(db,a.scope,a.userId,new Date().toISOString());await releaseWrite(lease);lease=null;return Response.json({ok:true,...result});}
 if(b.action==='create-work-order'||b.action==='generate-work-order'){
  requirePermission(a,'manage_technical');
  const directiveId=String(b.directiveId||'').trim(),aircraftId=String(b.aircraftId||'').trim();
  if(!directiveId||!aircraftId)throw new AccessError('directiveId و aircraftId مطلوبان',400);
  const lock=await domainLock(db,a.scope),c2=await domainContext(db,a.scope);
  const directive=(c2.items as DomainRow[]).find(r=>r.kind==='ad_directive'&&r.id===directiveId);
  if(!directive)throw new AccessError('التوجيه غير موجود',404);
  if(directive.state!=='active')throw new AccessError('التوجيه غير ساري',409);
  const plane=(c2.records as DomainRow[]).find(r=>r.kind==='aircraft'&&r.id===aircraftId);
  if(!plane)throw new AccessError('الطائرة غير موجودة',404);
  const planning=((c2.planning||[]) as DomainRow[]);
  const oldComp=(c2.items as DomainRow[]).find(r=>r.kind==='ad_compliance'&&r.data.directiveId===directiveId&&r.data.aircraftId===aircraftId);
  const now=new Date().toISOString();
  const dnum=String(directive.data.directiveNumber||directive.id);
  const dtype=String(directive.data.directiveType||'ad');
  const prefix=dtype.startsWith('sb')?'SB':'AD';
  const aircraftName=String(plane.data?.name||'');
  const compId=oldComp?.id||crypto.randomUUID();
  const compActors=(comp:any)=>({modified:comp?.modified_by||a.userId,submitted:comp?.submitted_by,reviewed:comp?.reviewed_by,approved:comp?.approved_by});
  const buildComp=(existing:any,woId:string,woRef:string)=>{
   if(existing)return {data:{...existing.data,workOrderId:woId,workOrderReference:woRef},state:existing.state||'draft',recordId:undefined as string|undefined,actors:compActors(existing)};
   const norm=normalizeCompliance({directiveId,aircraftId,status:'pending',applicability:'applicable',workOrderId:woId,workOrderReference:woRef,autoPlan:true,plannedDate:'',dueDate:'',notes:''},null,directive,plane) as Record<string,unknown>;
   const actors={modified:a.userId,submitted:null,reviewed:null,approved:null};
   const data:Record<string,unknown>={...norm,workOrderId:woId,workOrderReference:woRef,state:'draft',code:directiveId+'|'+aircraftId,modifiedBy:actors.modified,submittedBy:null,reviewedBy:null,approvedBy:null};
   data.assessedBy=String(data.assessedBy||a.email||a.userId||'');data.assessedAt=String(data.assessedAt||now.slice(0,10));
   return {data,state:'draft',recordId:compId,actors};
  };
  const existingPkg=planning.find((r:any)=>r.kind==='package'&&r.state!=='cancelled'&&r.data?.directiveId===directiveId&&r.data?.aircraftId===aircraftId);
  if(existingPkg){
   const existingRef=String(existingPkg.code||'');
   if(oldComp&&oldComp.data.workOrderId===existingPkg.id&&oldComp.data.workOrderReference===existingRef){
    await releaseWrite(lease);lease=null;
    return Response.json({ok:true,workOrderId:existingPkg.id,workOrderReference:existingRef,complianceId:oldComp.id,complianceEtag:oldComp.etag,complianceState:oldComp.state||'draft',reused:true});
   }
   const comp=buildComp(oldComp,existingPkg.id,existingRef);
   const result=await commitDomain(db,a,lock,oldComp||null,'ad_compliance',directiveId+'|'+aircraftId,comp.data,comp.state,comp.actors,[],()=>[],`ربط أمر العمل ${existingRef} بامتثال التوجيه ${dnum} / ${aircraftName}`,oldComp?undefined:comp.recordId);
   await releaseWrite(lease);lease=null;
   return Response.json({ok:true,workOrderId:existingPkg.id,workOrderReference:existingRef,complianceId:comp.recordId||oldComp?.id||compId,complianceEtag:result.etag,complianceState:comp.state,reused:true});
  }
  const packageId=crypto.randomUUID();
  const baseRef='WO-'+prefix+'-'+dnum.replace(/[^A-Za-z0-9-]/g,'').slice(0,24)+'-'+now.slice(0,10);
  const usedCodes=new Set(planning.filter((r:any)=>r.kind==='package').map((r:any)=>String(r.code||'').toUpperCase()));
  let woRef=baseRef;
  if(usedCodes.has(woRef.toUpperCase())){const tail=aircraftId.replace(/[^A-Za-z0-9]/g,'').slice(-6)||crypto.randomUUID().slice(0,4);woRef=baseRef+'-'+tail;let tries=0;while(usedCodes.has(woRef.toUpperCase())&&tries<5){woRef=baseRef+'-'+crypto.randomUUID().slice(0,4);tries++;}}
  const startIso=now;
  const dueRaw=String(oldComp?.data?.dueDate||oldComp?.data?.plannedDate||directive.data.deadline||'');
  let endIso='';
  if(/^\d{4}-\d{2}-\d{2}$/.test(dueRaw)){const candidate=dueRaw+'T23:59:59.000Z';if(Date.parse(candidate)>Date.parse(startIso))endIso=candidate;}
  if(!endIso)endIso=new Date(Date.parse(startIso)+7*86400000).toISOString();
  const subject=String(directive.data.subject||'').replace(/\s+/g,' ').trim();
  const title=(prefix+' '+dnum+(subject?' — '+subject:'')).slice(0,200);
  const profile=planning.find((r:any)=>r.kind==='profile'&&r.data?.aircraftId===aircraftId);
  const reservations=planning.filter((r:any)=>r.kind==='package'&&['approved','started'].includes(r.state)).map((r:any)=>[r.id,r.etag]).sort((x:any,y:any)=>String(x[0]).localeCompare(String(y[0])));
  const pkgContext={plane:(plane as any).raw||JSON.stringify(plane.data),tasks:[],resources:[],profile:profile?.etag||null,reservations};
  const pkgData={taskPlan:[],criticalPathHours:0,name:title,aircraftId,start:startIso,end:endIso,taskIds:[],resources:[],plannedManHours:0,station:prefix+' compliance',reference:(prefix+' '+dnum).slice(0,200),riskReference:'',notes:('Work order generated from '+prefix+' '+dnum+' — '+aircraftName).slice(0,2000),warnings:[],source:'directive_work_order',directiveId,directiveNumber:dnum,directiveType:dtype,directiveSubject:subject.slice(0,500),complianceId:compId,context:pkgContext};
  const comp=buildComp(oldComp,packageId,woRef);
  const workOrderExtra=(w:any)=>[db.prepare("INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM extension_items WHERE id=? AND workspace_id=? AND etag=?)").bind(packageId,a.scope,'package',woRef,'draft',JSON.stringify(pkgData),crypto.randomUUID(),a.userId,w.now,w.now,...w.proofArgs)];
  const result=await commitDomain(db,a,lock,oldComp||null,'ad_compliance',directiveId+'|'+aircraftId,comp.data,comp.state,comp.actors,[],workOrderExtra,`توليد أمر عمل (حزمة عمل) ${woRef} للتوجيه ${dnum} / ${aircraftName}`,oldComp?undefined:comp.recordId);
  await releaseWrite(lease);lease=null;
  return Response.json({ok:true,workOrderId:packageId,workOrderReference:woRef,planningPackageId:packageId,complianceId:oldComp?.id||compId,complianceEtag:result.etag,complianceState:comp.state});
 }
 if(b.action==='bulk-update'){
  requirePermission(a,'manage_technical');
  const ids=Array.isArray(b.ids)?b.ids.filter((x:any)=>typeof x==='string'):[];
  if(!ids.length)throw new AccessError('لا توجد سجلات للتحديث',400);
  if(ids.length>200)throw new AccessError('الحد الأقصى 200 سجل في عملية واحدة',400);
  const newStatus=String(b.status||'').trim();
  if(!newStatus)throw new AccessError('الحالة مطلوبة',400);
  const c2=await domainContext(db,a.scope);
  const updated:number[]=[];
  for(const id of ids){
   const old=(c2.items as DomainRow[]).find(r=>r.id===id&&(r.kind==='ad_compliance'||r.kind==='component_compliance'));
   if(!old)continue;
   const lock=await domainLock(db,a.scope);
   const data={...old.data,status:newStatus};
   const actors={modified:a.userId,submitted:old.submitted_by,reviewed:old.reviewed_by,approved:old.approved_by};
   await commitDomain(db,a,lock,old,old.kind,old.code||String(old.id),data,old.state||'draft',actors,[],()=>[],`امتثال ${String(old.data.directiveId||'')}: تحديث مجمّع → ${newStatus}`);
   updated.push(1);
  }
  await releaseWrite(lease);lease=null;
  return Response.json({ok:true,updated:updated.length,total:ids.length});
 }
 if(b.action==='etl-import'||b.format==='etl-import'){
  requirePermission(a,'manage_technical');
  const records=Array.isArray(b.records)?b.records:[];
  if(!records.length)throw new AccessError('لا توجد سجلات لل importing',400);
  if(records.length>500)throw new AccessError('الحد الأقصى 500 سجل في عملية ETL',400);
  const c2=await domainContext(db,a.scope);
  const directives=(c2.items as DomainRow[]).filter(r=>r.kind==='ad_directive');
  const aircraft=(c2.records as DomainRow[]).filter(r=>r.kind==='aircraft');
  let imported=0,skipped=0,errors:string[]=[];
  for(const rec of records){
   try{
    const dirNum=String(rec.directiveNumber||'').trim();
    const acReg=String(rec.aircraftRegistration||rec.aircraftId||'').trim();
    const dir=directives.find(d=>String(d.data.directiveNumber||'')===dirNum);
    if(!dir){errors.push('توجيه غير موجود: '+dirNum);skipped++;continue;}
    const ac=aircraft.find(p=>String(p.data.name||'')===acReg||p.id===acReg);
    if(!ac){errors.push('طائرة غير موجودة: '+acReg);skipped++;continue;}
    const existing=(c2.items as DomainRow[]).find(r=>r.kind==='ad_compliance'&&r.data.directiveId===dir.id&&r.data.aircraftId===ac.id);
    if(existing){errors.push('امتثال موجود مسبقًا: '+dirNum+' / '+acReg);skipped++;continue;}
    const lock=await domainLock(db,a.scope);
    const data={directiveId:dir.id,aircraftId:ac.id,status:String(rec.status||'pending'),complianceDate:String(rec.complianceDate||''),complianceReference:String(rec.complianceReference||''),notes:String(rec.notes||''),state:'active',code:dir.id+'|'+ac.id,source:'etl'};
    const actors={modified:a.userId,submitted:a.userId,reviewed:a.userId,approved:a.userId};
    await commitDomain(db,a,lock,null,'ad_compliance',dir.id+'|'+ac.id,data,'active',actors,[],()=>[],'ETL import: '+dirNum+' / '+acReg);
    imported++;
   }catch(e){errors.push(String(e));skipped++;}
  }
  await releaseWrite(lease);lease=null;
  return Response.json({ok:true,imported,skipped,total:records.length,errors:errors.slice(0,50)});
 }
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const isComponent=!!b.componentId;
 const kind=isComponent?'component_compliance':'ad_compliance';
 // Resolve old record
 let old=(c.items as DomainRow[]).find(r=>r.id===b.id&&r.kind===kind);
 if(!old){
  if(isComponent) old=(c.items as DomainRow[]).find(r=>r.kind===kind&&r.data.directiveId===b.directiveId&&r.data.componentId===b.componentId);
  else old=(c.items as DomainRow[]).find(r=>r.kind===kind&&r.data.directiveId===b.directiveId&&r.data.aircraftId===b.aircraftId);
 }

 // Upsert branch
 requirePermission(a,isComponent?'manage_components':'manage_technical');
 if(old&&b.etag&&b.etag!==old.etag)throw new AccessError('تغير السجل. حدّث الصفحة',409);
 if(!b.directiveId)throw new AccessError('directiveId مطلوب',400);
 const directive=(c.items as DomainRow[]).find(r=>r.kind==='ad_directive'&&r.id===b.directiveId);
 if(!directive)throw new AccessError('التوجيه غير موجود',404);
 let aircraft:DomainRow|undefined;
 let componentRecord:DomainRow|null=null;
 if(isComponent){
  componentRecord=(c.records as DomainRow[]).find(r=>r.kind==='component'&&r.id===b.componentId)||null;
  if(!componentRecord)throw new AccessError('المكوّن غير موجود',404);
 } else {
  aircraft=(c.records as DomainRow[]).find(r=>r.kind==='aircraft'&&r.id===b.aircraftId);
  if(!aircraft)throw new AccessError('الطائرة غير موجودة',404);
 }
 let data:Record<string,unknown>;
 if(isComponent){
  // Same evidence contract as the aircraft path: `normalizeCompliance` validates the
  // status, the compliance date/reference and the counter rules. The host aircraft
  // supplies current counters; a stored component (no host) keeps the date/reference
  // rule and skips the counter comparison.
  const host=(c.records as DomainRow[]).find(r=>r.kind==='aircraft'&&r.id===String(componentRecord?.data?.currentAircraftId||''));
  const validated=normalizeCompliance({...b,status:String(b.status||'pending')},old,directive,host||{id:'component:'+String(b.componentId),data:{}}) as Record<string,unknown>;
  // Keep the whole validated record, like the aircraft path, so no validated field is
  // dropped and no raw field is stored. Only the synthetic aircraft identity used for
  // validation is removed; the component key takes its place.
  const validatedRecord={...validated};
  delete validatedRecord.aircraftId;
  delete validatedRecord.code;
  data={...validatedRecord,directiveId:String(b.directiveId),componentId:String(b.componentId)};
 } else {
  data=normalizeCompliance(b,old,directive,aircraft);
 }
 // cutover: legacy evidence fields read-only
 const cutover=await currentSetting(db,a.scope,'ad_migration','evidence');
 if(cutover){
  if(old){data.evidenceVersionId=old.data?.evidenceVersionId||'';data.evidenceVersionIds=Array.isArray(old.data?.evidenceVersionIds)?old.data.evidenceVersionIds:[];}
  else {data.evidenceVersionId='';data.evidenceVersionIds=[];}
 }
 // 0.75 — assessedBy linked to the signed-in user: record who assessed applicability.
 const oldData=(old?.data&&typeof old.data==='object')?old.data as Record<string,unknown>:{};
 const appChanged=!old||String(oldData.applicability||'')!==String(data.applicability||'')||String(oldData.applicabilityReason||'')!==String(data.applicabilityReason||'');
 if(appChanged||!oldData.assessedBy){data.assessedBy=a.email||a.userId||'';data.assessedAt=new Date().toISOString().slice(0,10);delete data.preliminary;}
 else{data.assessedBy=oldData.assessedBy;if(oldData.assessedAt)data.assessedAt=oldData.assessedAt;}
 const code=isComponent?String(b.directiveId)+'|'+String(b.componentId):String(b.directiveId)+'|'+String(b.aircraftId);
 const state=old?(old.state||'draft'):'draft';
 data.state=state;
 const actors={modified:old?.modified_by||a.userId,submitted:old?.submitted_by,reviewed:old?.reviewed_by,approved:old?.approved_by};
 // E-signatures: persist actor identities in data so the evidence bundle can carry them.
 data.modifiedBy=actors.modified;data.submittedBy=actors.submitted||null;data.reviewedBy=actors.reviewed||null;data.approvedBy=actors.approved||null;
 // Audit trail: capture which fields changed on this save.
 const previousData=(old?.data&&typeof old.data==='object')?old.data:null;
 const changedFields=previousData?Object.keys(data).filter(k=>JSON.stringify(previousData[k])!==JSON.stringify(data[k])):Object.keys(data);
 const historyExtras=(w:any)=>[db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),a.scope,'ad_compliance_history',String(b.directiveId)+'|'+String(b.aircraftId||b.componentId)+':'+w.now,'recorded',JSON.stringify({complianceId:w.id,directiveId:data.directiveId,aircraftId:data.aircraftId||null,componentId:data.componentId||null,actor:a.email,changedFields,previousStatus:previousData?.status||null,newStatus:data.status,changedAt:w.now}),w.token,a.userId,w.now,w.now)];
 const result=await commitDomain(db,a,lock,old,kind,code,data,state,actors,[],historyExtras,`امتثال ${isComponent?'مكوّن':'توجيه'} ${isComponent?b.componentId:b.aircraftId}: حفظ`);
 await releaseWrite(lease);lease=null;
 return Response.json({ok:true,id:result.id,etag:result.etag,state});
}catch(e){return failure(e)}finally{if(lease)await releaseWrite(lease)}}
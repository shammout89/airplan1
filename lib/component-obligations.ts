import {adComponentApplicability,adEffectivity,adPlanDates,AD_REASON_FALLBACK} from './fleet-compliance';

export async function componentComplianceInserts(db:any,scope:string,userId:string,now:string,directive:any):Promise<any[]>{
 const comps=(await db.prepare("SELECT * FROM planning_items WHERE workspace_id=? AND kind='component' AND state='approved'").bind(scope).all()).results||[];
 const recs=(await db.prepare('SELECT * FROM records WHERE owner=?').bind(scope).all()).results||[];
 const planes=new Map(recs.filter((r:any)=>r.kind==='aircraft').map((r:any)=>{try{return [r.id,{...r,data:JSON.parse(r.data)}]}catch{return [r.id,r]}}));
 const stmts:any[]=[];
 for(const cr of comps as any[]){
  let comp:any;try{comp={...cr,data:JSON.parse(cr.data)}}catch{comp=cr}
  const planeId=comp?.data?.installation?.aircraftId;
  const plane=planeId?(planes.get(planeId) as any):null;
  const rows=componentComplianceObligations({records:recs.map((r:any)=>{try{return {...r,data:JSON.parse(r.data)}}catch{return r}}),items:comps.map((r:any)=>{try{return {...r,data:JSON.parse(r.data)}}catch{return r}})},comp,plane,[directive]);
  for(const o of rows){
   stmts.push(db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM extension_items WHERE workspace_id=? AND kind=? AND code=?)').bind(crypto.randomUUID(),scope,'component_compliance',o.code,'draft',JSON.stringify(o.data),crypto.randomUUID(),userId,now,now,scope,'component_compliance',o.code));
  }
 }
 return stmts;
}

/**
 * Build the open AD/SB obligations for a component in its current installation context.
 * Runs the Phase 1 applicability engine on every active directive. Rows are inserted
 * idempotently by code (`{directiveId}|{componentId}`), so a re-evaluation never
 * duplicates a compliance record.
 */
export function componentComplianceObligations(c:any,component:any,aircraft:any,directives?:any[]){
 const active=(directives||(c.items||[]).filter((r:any)=>r.kind==='ad_directive'&&r.state==='active')).filter((r:any)=>r.state==='active');
 const view={
  componentType:String(component.data?.unitType||'component'),
  partNumber:String(component.data?.partNumber||''),
  serialNumber:String(component.data?.serialNumber||'')
 };
 const installedAircraft=aircraft?{id:aircraft.id,...aircraft.data}:null;
 const rows:any[]=[];
 for(const directive of active){
  const verdict=adComponentApplicability(directive,view,installedAircraft);
  if(!verdict.applicable)continue;
  rows.push({
   directiveId:directive.id,
   code:directive.id+'|'+component.id,
   data:{
    directiveId:directive.id,
    componentId:component.id,
    applicability:'applicable',
    applicabilityReason:'',
    status:'pending',
    installationContextId:aircraft?.id||'',
    aircraftIdAtTime:aircraft?.id||'',
    notes:'',
    ...(()=>{const p=adPlanDates(directive);const r:any={};if(p.plannedDate){r.plannedDate=p.plannedDate;r.autoPlanned=true}if(p.dueDate){r.dueDate=p.dueDate;r.autoPlanned=true}return r})()
   }
  });
 }
 return rows;
}

function effectivityReasonText(v:{reason:string,reasonVars?:Record<string,any>}):string{
 const base=AD_REASON_FALLBACK[v.reason]||v.reason||'';
 return base.replace(/\{(\w+)\}/g,(_m,k)=>v.reasonVars&&v.reasonVars[k]!=null?String(v.reasonVars[k]):'');
}

/**
 * Build the preliminary aircraft-level AD classification for every verified aircraft,
 * based on adEffectivity: applicable -> pending obligation; not applicable -> recorded
 * not_applicable with its reason; unverified (missing MSN) -> recorded unverified with
 * its reason. Rows carry preliminary:true and stay drafts until an engineer confirms
 * them in the compliance modal. Rows are inserted idempotently by code
 * (`{directiveId}|{aircraftId}`), so re-saving a directive never duplicates a record,
 * and the shape is canonical under normalizeCompliance so backup validation matches.
 */
export function aircraftComplianceObligations(directive:any,aircraft:any[]){
 const rows:any[]=[];
 for(const plane of aircraft||[]){
  const data=plane?.data||plane||{};
  if(data.profileStatus!=='verified')continue;
  const verdict=adEffectivity(directive,plane);
  const rec:any={directiveId:directive.id,aircraftId:plane.id,status:'pending',complianceDate:'',complianceReference:'',evidenceVersionId:'',notes:'',state:'draft',code:directive.id+'|'+plane.id,preliminary:true};
  if(!verdict.applicable){
   rec.applicability='not_applicable';rec.status='not_applicable';rec.applicabilityReason=effectivityReasonText(verdict)||'خارج نطاق التوجيه';
  } else if(verdict.unverified){
   rec.applicability='unverified';rec.status='pending';rec.applicabilityReason=effectivityReasonText(verdict)||'MSN غير مسجل — تحقق من الانطباق يدوياً';
  } else {
   rec.applicability='applicable';
   const plan=adPlanDates(directive);
   if(plan.plannedDate){rec.plannedDate=plan.plannedDate;rec.autoPlanned=true}
   if(plan.dueDate){rec.dueDate=plan.dueDate;rec.autoPlanned=true}
  }
  rows.push({code:rec.code,data:rec});
 }
 return rows;
}

export async function aircraftComplianceInserts(db:any,scope:string,userId:string,now:string,directive:any):Promise<any[]>{
 const raw=(await db.prepare("SELECT * FROM records WHERE owner=? AND kind='aircraft'").bind(scope).all()).results||[];
 const planes=raw.map((r:any)=>{try{return {...r,data:typeof r.data==='string'?JSON.parse(r.data):r.data}}catch{return r}});
 const rows=aircraftComplianceObligations(directive,planes);
 const stmts:any[]=[];
 for(const o of rows){
  stmts.push(db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM extension_items WHERE workspace_id=? AND kind=? AND code=?)').bind(crypto.randomUUID(),scope,'ad_compliance',o.code,'draft',JSON.stringify(o.data),crypto.randomUUID(),userId,now,now,scope,'ad_compliance',o.code));
 }
 return stmts;
}

/**
 * Idempotent backfill of aircraft-level AD obligations for active directives.
 * Creates a draft ad_compliance classification row for every verified aircraft (applicable,
 * not applicable, or unverified with its reason; draft aircraft are skipped).
 * Uses the same `{directiveId}|{aircraftId}` code guard as the live path, so existing
 * records (including applied/approved ones) are never touched or duplicated.
 */
export async function backfillAircraftCompliance(db:any,scope:string,userId:string,now:string):Promise<{inserted:number,directives:number,aircraft:number}>{
 const rawDirs=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_directive' AND state='active'").bind(scope).all()).results||[];
 const rawPlanes=(await db.prepare("SELECT * FROM records WHERE owner=? AND kind='aircraft'").bind(scope).all()).results||[];
 const planes=rawPlanes.map((r:any)=>{try{return {...r,data:typeof r.data==='string'?JSON.parse(r.data):r.data}}catch{return r}});
 let inserted=0,directives=0;
 for(const rawDir of rawDirs as any[]){
  let dir:any;try{dir={...rawDir,data:typeof rawDir.data==='string'?JSON.parse(rawDir.data):rawDir.data}}catch{continue}
  const rows=aircraftComplianceObligations(dir,planes);
  if(!rows.length)continue;
  let added=0;
  for(const o of rows){
   const res=await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM extension_items WHERE workspace_id=? AND kind=? AND code=?)').bind(crypto.randomUUID(),scope,'ad_compliance',o.code,'draft',JSON.stringify(o.data),crypto.randomUUID(),userId,now,now,scope,'ad_compliance',o.code).run();
   added+=Number(res?.meta?.changes||0);
  }
  if(added>0){inserted+=added;directives++;}
 }
 return {inserted,directives,aircraft:planes.length};
}

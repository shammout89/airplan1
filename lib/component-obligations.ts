import {adComponentApplicability,adPlanDates} from './fleet-compliance';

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

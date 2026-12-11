import {adComponentApplicability} from './fleet-compliance';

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
  rows.push({
   directiveId:directive.id,
   code:directive.id+'|'+component.id,
   data:{
    directiveId:directive.id,
    componentId:component.id,
    applicability:verdict.applicable?'applicable':'not_applicable',
    applicabilityReason:verdict.reason||'',
    status:verdict.applicable?'pending':'not_applicable',
    installationContextId:aircraft?.id||'',
    aircraftIdAtTime:aircraft?.id||'',
    notes:''
   }
  });
 }
 return rows;
}

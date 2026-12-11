import {fixtureRequest} from './reference-fixture.mjs';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase,LocalBucket} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {POST as plan,GET as planningList} from './app/api/planning/route';export {POST as aircraft} from './app/api/data/route';export {expandPermissions} from './lib/permissions';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/components-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-components-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  for(const [id,role] of [['planner','planner'],['reviewer','reviewer'],['approver','approver'],['viewer','viewer']])await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,id+'@example.test',id,role,'active',now,now).run();
  // The migration runner applies db/migrations/*.sql (schema objects, not table changes).
  const triggers=(await db.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()).results.map(r=>r.name);
  eq(triggers.includes('trg_planning_component_identity_insert'),true,'component identity trigger applied by the migration runner');
  eq(triggers.includes('trg_applicability_invariants'),true,'applicability invariant trigger applied by the migration runner');
  await assert.rejects(async()=>{await db.prepare('INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('bad-identity',scope,'component','|','draft',JSON.stringify({partNumber:'',serialNumber:''}),'x','planner',now,now).run()},'DB rejects a component with empty identity');
  checks++;

  globalThis.__env={DB:db,BUCKET:new LocalBucket(db,path.join(dir,'objects'))};
  const api=await import('../.sites-runtime/components-test.mjs');

  // manage_components is first-class and auto-granted from manage_technical.
  eq(api.expandPermissions(['manage_technical']).includes('manage_components'),true,'auto-grant from manage_technical');
  eq(api.expandPermissions(['read']).includes('manage_components'),false,'no auto-grant without manage_technical');

  async function call(who,fn,body,status=200){body=await fixtureRequest(db,scope,fn,body);globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'});const r=await api[fn](new Request('https://test.local/api/'+fn,{method:body?'POST':'GET',headers:{origin:'https://test.local','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined})),j=await r.json();assert.ok(Array.isArray(status)?status.includes(r.status):r.status===status,fn+': '+JSON.stringify(j));checks++;return j}
  const row=async(id)=>{const r=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first();return r?{...r,data:JSON.parse(r.data)}:null};
  const itemRow=async(id)=>{const r=await db.prepare('SELECT * FROM planning_items WHERE id=?').bind(id).first();return r?{...r,data:JSON.parse(r.data)}:null};
  async function approve(fn,id){for(const [who,action] of [['planner','submit'],['reviewer','review'],['approver','approve']]){const r=await row(id)||await itemRow(id);await call(who,fn,{action,id,etag:r.etag})}}

  async function plane(name,msn){await call('planner','aircraft',{action:'activateAircraft',kind:'aircraft',data:{name,manufacturer:'SYN',model:'SYN',msn,registrationCountry:'TEST',fleetStatus:'in_service',hours:1000,cycles:500,serviceDate:'2020-01-01',serviceHours:0,serviceCycles:0,counterAsOf:'2026-11-01T00:00:00.000Z',counterSource:'SYNTHETIC',counterConfirmed:true}});return (await db.prepare("SELECT * FROM records WHERE kind='aircraft' AND json_extract(data,'$.name')=?").bind(name).first())}
  const planeA=await plane('SYN-A','A1'),planeB=await plane('SYN-B','B1');

  // Two active component-scope directives; the second is part-number specific.
  await db.prepare('INSERT INTO extension_items VALUES(?,?,?,?,?,?,?,?,NULL,NULL,NULL,?,?)').bind('ad-2',scope,'ad_directive','AD-SYN-2','active',JSON.stringify({directiveNumber:'AD-SYN-2',title:'SYN PART NUMBER AD',applicabilityScope:'component',applicableComponentTypes:['component'],applicablePartNumbers:['PN-NEW']}),'ad-2','planner',now,now).run();
  // Active component-scope directive: every type 'component' is applicable.
  await db.prepare('INSERT INTO extension_items VALUES(?,?,?,?,?,?,?,?,NULL,NULL,NULL,?,?)').bind('ad-1',scope,'ad_directive','AD-SYN-1','active',JSON.stringify({directiveNumber:'AD-SYN-1',title:'SYN COMPONENT AD',applicabilityScope:'component',applicableComponentTypes:['component']}),'ad-1','planner',now,now).run();

  const component={name:'SYN PUMP',partNumber:'PN-SYN-1',serialNumber:'SN-SYN-1',ata:'29',category:'ROTABLE',condition:'serviceable',unitType:'component',counterMode:'airframe',totalHours:100,totalCycles:50,limitHours:2000,limitCycles:null,expiryDate:'',reference:'SYN LIFECYCLE',location:'SYN STORE',releaseDocType:'easa_form1',releaseDocNumber:'EASA-SYN-1',releaseDocDate:'2026-01-01',notes:''};
  await call('viewer','plan',{action:'save',kind:'component',data:component},403);
  const created=await call('planner','plan',{action:'save',kind:'component',data:component});
  eq((await itemRow(created.id)).state,'draft','new component starts as draft');
  await approve('plan',created.id);
  eq((await itemRow(created.id)).state,'approved','component approved');

  async function movement(data){const r=await call('planner','plan',{action:'save',kind:'movement',data});await approve('plan',r.id);return r}
  eq((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='component_compliance'").first()).n,0,'no obligation before installation');

  await movement({componentId:created.id,action:'install',aircraftId:planeA.id,position:'POS1',reference:'SYN-INSTALL-A',notes:''});
  let comp=await itemRow(created.id);
  eq(comp.data.installation.aircraftId,planeA.id,'installed on aircraft A');
  // Airframe-mounted counters accumulate with the aircraft since installation.
  const planeAData=JSON.parse((await db.prepare('SELECT data FROM records WHERE id=?').bind(planeA.id).first()).data);
  await db.prepare('UPDATE records SET data=? WHERE id=?').bind(JSON.stringify({...planeAData,hours:Number(planeAData.hours)+10,cycles:Number(planeAData.cycles)+5}),planeA.id).run();
  let listing=await call('planner','planningList');
  let view=listing.components.find(c=>c.id===created.id);
  eq(view.life.hours,110,'life follows aircraft hours since installation');
  eq(view.life.cycles,55,'life follows aircraft cycles since installation');
  await db.prepare('UPDATE records SET data=? WHERE id=?').bind(JSON.stringify(planeAData),planeA.id).run();
  eq(comp.data.installation.position,'POS1','position recorded');
  eq((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='component_compliance' AND json_extract(data,'$.applicability')='applicable'").first()).n,1,'applicable directive creates one obligation');
  const obligation=await db.prepare("SELECT * FROM extension_items WHERE kind='component_compliance' AND json_extract(data,'$.applicability')='applicable'").first();
  eq(JSON.parse(obligation.data).componentId,created.id,'obligation points at component');
  eq(JSON.parse(obligation.data).status,'pending','obligation starts pending');
  eq(obligation.state,'draft','obligation is an open draft');

  await movement({componentId:created.id,action:'remove',afterCondition:'serviceable',location:'SYN STORE',removalReason:'scheduled',reference:'SYN-REMOVE-A',notes:''});
  comp=await itemRow(created.id);
  eq(comp.data.installation,null,'removed to storage');
  eq(comp.data.condition,'serviceable','condition after removal');
  eq(comp.data.totalHours,100,'airframe-mounted counter frozen in storage');

  await movement({componentId:created.id,action:'install',aircraftId:planeA.id,position:'POS2',reference:'SYN-REINSTALL-A',notes:''});
  await movement({componentId:created.id,action:'transfer',aircraftId:planeB.id,position:'POS9',reference:'SYN-TRANSFER-AB',notes:''});
  comp=await itemRow(created.id);
  eq(comp.data.installation.aircraftId,planeB.id,'transferred to aircraft B');
  eq(comp.data.installation.position,'POS9','position after transfer');
  eq(comp.data.totalHours,100,'counter frozen across transfer');
  eq((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='component_compliance' AND json_extract(data,'$.applicability')='applicable'").first()).n,1,'transfer does not duplicate compliance records');

  await call('planner','plan',{action:'save',kind:'movement',data:{componentId:created.id,action:'transfer',aircraftId:planeB.id,position:'POS8',reference:'SYN-TRANSFER-SAME',notes:''}},400);

  // Identity update: PN/SN editable in draft, duplicate identity refused.
  const rename=await call('planner','plan',{action:'save',kind:'component',data:{...component,name:'SYN PUMP RENAMED',partNumber:'PN-OLD',serialNumber:'SN-OLD',limitCycles:null,reference:'SYN RENAME'}});
  let renamed=await itemRow(rename.id);
  await call('planner','plan',{action:'save',kind:'component',id:rename.id,etag:renamed.etag,data:{...renamed.data,partNumber:'PN-NEW',serialNumber:'SN-NEW'}});
  renamed=await itemRow(rename.id);
  eq(renamed.code,'PN-NEW|SN-NEW','identity update rewrites the record code');
  await call('planner','plan',{action:'save',kind:'component',id:rename.id,etag:renamed.etag,data:{...renamed.data,partNumber:'PN-SYN-1',serialNumber:'SN-SYN-1'}},400);
  await approve('plan',rename.id);
  eq((await db.prepare("SELECT count(*) AS n FROM extension_items WHERE kind='component_compliance' AND json_extract(data,'$.componentId')=?").bind(rename.id).first()).n,0,'no obligation before the renamed component is installed');
  await movement({componentId:rename.id,action:'install',aircraftId:planeA.id,position:'POS4',reference:'SYN-RENAMED-INSTALL',notes:''});
  const renamedObligations=(await db.prepare("SELECT * FROM extension_items WHERE kind='component_compliance' AND json_extract(data,'$.componentId')=?").bind(rename.id).all()).results;
  eq(renamedObligations.length,2,'install after identity change evaluates both directives');
  eq(renamedObligations.some(o=>JSON.parse(o.data).directiveId==='ad-2'),true,'part-number directive applies after the identity change');

  // Opening balance: refused while installed, entered and approved while in storage.
  await call('planner','plan',{action:'save',kind:'component_opening',data:{componentId:created.id,date:'2026-01-01',hours:100,cycles:50,reference:'SYN-OPENING-INSTALLED',notes:''}},400);
  const second=await call('planner','plan',{action:'save',kind:'component',data:{...component,name:'SYN VALVE',partNumber:'PN-SYN-2',serialNumber:'SN-SYN-2',totalHours:0,totalCycles:0,limitHours:null,limitCycles:null,releaseDocType:'easa_form1',releaseDocNumber:'EASA-SYN-2',releaseDocDate:'2026-01-01'}});
  await call('planner','plan',{action:'save',kind:'movement',data:{componentId:second.id,action:'install',aircraftId:planeA.id,position:'POS3',reference:'SYN-DRAFT-INSTALL',notes:''}},400);
  await approve('plan',second.id);
  const opened=await call('planner','plan',{action:'save',kind:'component_opening',data:{componentId:second.id,date:'2026-01-01',hours:40,cycles:15,reference:'SYN OPENING BASELINE',notes:''}});
  eq((await itemRow(opened.id)).state,'draft','opening balance starts as draft');
  let opening=await itemRow(opened.id);
  await call('planner','plan',{action:'submit',id:opening.id,etag:opening.etag});
  opening=await itemRow(opened.id);
  await call('planner','plan',{action:'approve',id:opening.id,etag:opening.etag},[400,403]);
  await call('reviewer','plan',{action:'review',id:opening.id,etag:opening.etag});
  opening=await itemRow(opened.id);
  await call('approver','plan',{action:'approve',id:opening.id,etag:opening.etag});
  const secondAfter=await itemRow(second.id);
  eq(secondAfter.data.totalHours,40,'opening hours become the component baseline');
  eq(secondAfter.data.totalCycles,15,'opening cycles become the component baseline');
  eq(secondAfter.data.openingBaseline.reference,'SYN OPENING BASELINE','opening source kept on the component');
  const movements=(await db.prepare("SELECT * FROM planning_items WHERE kind='movement' AND json_extract(data,'$.componentId')=?").bind(created.id).all()).results;
  eq(movements.length,4,'every movement keeps its own history row; the rejected transfer adds none');

  console.log(`${checks} component registry checks passed: permissions auto-grant, identity registration, counter accumulation, frozen counters in storage, transfer, single obligation per directive, opening balance with independent approval.`);
}finally{db.close();await rm(dir,{recursive:true,force:true})}

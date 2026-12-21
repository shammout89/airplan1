import {fixtureRequest} from './reference-fixture.mjs';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {POST as comp} from './app/api/airworthiness-directives/compliance/route'; export {POST as wf} from './app/api/airworthiness-directives/compliance/workflow/route';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/ad-compliance-post-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-adcomp-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)').bind('ap-ad',scope,'approval','ad_compliance',JSON.stringify({reviewerRoles:['reviewer'],approverRoles:['approver'],requireDocument:false,mode:'three_person',approvers:[]}),null,'owner',now).run();
  for(const [id,role] of [['planner','planner'],['reviewer','reviewer'],['approver','approver']])await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,id+'@example.test',id,role,'active',now,now).run();
  // aircraft record
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind('plane-1',scope,'aircraft',JSON.stringify({name:'Test Plane',model:'A320',hours:1000,cycles:500}),now).run();
  // component record
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind('comp-1',scope,'component',JSON.stringify({name:'Wing Bolt',componentType:'bolt',manufacturer:'ACME',partNumber:'PN-9',serialNumber:'SN-9'}),now).run();
  // directive
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('ad-1',scope,'ad_directive','AD-1','active',JSON.stringify({directiveNumber:'AD-1',subject:'test'}),'e1','owner',now,now).run();

  globalThis.__env={DB:db};
  const api=await import('../.sites-runtime/ad-compliance-post-test.mjs');
  async function call(who,body={},status=200){
    const b=await fixtureRequest(db,scope,'comp',body);
    globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'});
    const isWf=!!b.action&&b.action!=='backfillObligations';
    const fn=isWf?api.wf:api.comp;
    const url=isWf?'https://test.local/api/airworthiness-directives/compliance/workflow':'https://test.local/api/airworthiness-directives/compliance';
    const r=await fn(new Request(url,{method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify(b)})),j=await r.json();
    assert.ok(Array.isArray(status)?status.includes(r.status):r.status===status,'adcomp '+JSON.stringify(b)+': '+r.status+' '+JSON.stringify(j));
    checks++;return j
  }
  async function row(){
    return db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance'").bind(scope).first();
  }

  // 1. upsert create
  let r=await call('planner',{directiveId:'ad-1',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-01-01',complianceReference:'WO-1',notes:'note'});
  eq(r.ok,true,'upsert create ok');
  let rec=await row();
  eq(rec.state,'draft','new record state draft');
  const data=JSON.parse(rec.data);
  eq(data.status,'compliant','status stored');
  eq(data.complianceReference,'WO-1','reference stored');
  eq(data.assessedBy,'planner@example.test','assessedBy is linked to the signed-in user');
  eq(typeof data.assessedAt,'string','assessedAt is recorded with the assessment');
  const auditAfterCreate=(await db.prepare('SELECT COUNT(*) AS n FROM audit WHERE owner=?').bind(scope).first()).n;
  eq(auditAfterCreate,1,'audit entry written on upsert create');

  // 1b. component upsert create
  let r2=await call('planner',{directiveId:'ad-1',componentId:'comp-1',status:'pending'});
  eq(r2.ok,true,'component upsert create ok');
  let crow=await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='component_compliance'").bind(scope).first();
  eq(crow.state,'draft','component record state draft');
  eq(JSON.parse(crow.data).componentId,'comp-1','componentId stored');


  // 2. upsert update preserves state and updates fields
  r=await call('planner',{directiveId:'ad-1',aircraftId:'plane-1',status:'partially_complied',complianceDate:'2026-01-01',complianceReference:'WO-2',notes:'updated',id:rec.id,etag:rec.etag});
  rec=await row();
  const data2=JSON.parse(rec.data);
  eq(data2.status,'partially_complied','status updated');
  eq(data2.complianceReference,'WO-2','reference updated');
  const auditAfterUpdate=(await db.prepare('SELECT COUNT(*) AS n FROM audit WHERE owner=?').bind(scope).first()).n;
  eq(auditAfterUpdate,3,'audit entry written on upsert update');

  // 1c. component save shares the aircraft-path validation: dates, applicability, limits.
  const compRow=()=>db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='component_compliance'").bind(scope).first();
  for(const extra of [
    {applicability:'bogus'},
    {plannedDate:'13/12/2026'},
    {assessedAt:'2026-13-45'},
    {assessedBy:'x'.repeat(151)},
    {applicability:'not_applicable'},
    {notes:'x'.repeat(2001)},
    {status:'compliant',complianceDate:'2026-01-01'},
    {status:'compliant',complianceDate:'2026-13-45',complianceReference:'WO-BAD-DATE'},
    {complianceDate:'13/12/2026'}
  ]){
    await call('planner',{directiveId:'ad-1',componentId:'comp-1',status:'pending',...extra},400);
  }
  const cBefore=JSON.parse((await compRow()).data);
  eq(cBefore.status,'pending','rejected component saves leave the record unchanged');
  eq(cBefore.applicability,undefined,'the invalid applicability value is not stored');

  // A valid component save keeps every validated field and drops unknown raw keys.
  r2=await call('planner',{directiveId:'ad-1',componentId:'comp-1',status:'in_progress',applicability:'applicable',plannedDate:'2026-02-01',workOrderReference:'WO-C-1',verifiedBy:'inspector',notAField:'drop-me'});
  eq(r2.ok,true,'valid component save ok');
  const cData=JSON.parse((await compRow()).data);
  eq(cData.status,'in_progress','component status stored');
  eq(cData.assessedBy,'planner@example.test','component assessedBy is linked to the signed-in user');
  eq(cData.plannedDate,'2026-02-01','component save keeps the validated planned date');
  eq(cData.workOrderReference,'WO-C-1','component save keeps the validated work order reference');
  eq(cData.verifiedBy,'inspector','component save keeps the validated verifier');
  eq(cData.notAField,undefined,'raw unknown fields are not stored');

  // 3. workflow submit/review/approve/apply
  rec=await row();
  await call('planner',{id:rec.id,etag:rec.etag,action:'submit'});
  rec=await row();
  eq(rec.state,'submitted','submit');
  rec=await row();
  await call('reviewer',{id:rec.id,etag:rec.etag,action:'review'});
  rec=await row();
  eq(rec.state,'reviewed','review');
  rec=await row();
  await call('approver',{id:rec.id,etag:rec.etag,action:'approve'});
  rec=await row();
  eq(rec.state,'approved','approve');
  rec=await row();
  await call('approver',{id:rec.id,etag:rec.etag,action:'apply'});
  rec=await row();
  eq(rec.state,'applied','apply');
  eq(JSON.parse(rec.data).status,'compliant','apply sets compliant');
  eq(JSON.parse(rec.data).state,'applied','stored data.state matches the workflow state');

  // apply without compliance evidence is refused. The date and the reference are
  // each required, so one without the other is also refused.
  const insertApproved=(id,extra)=>db.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated,approved_by) VALUES(?,?,?,?,?,?,?,?,?,?,?)")
    .bind(id,scope,'ad_compliance','ad-1|plane-2-'+id,'approved',JSON.stringify({directiveId:'ad-1',aircraftId:'plane-2',status:'pending',...extra}),'etag-'+id,'planner',now,now,'approver').run();
  for(const [id,extra,label] of [['ad-noevid',{},'without evidence'],['ad-nodate',{complianceReference:'WO-9'},'with a reference but no date'],['ad-noref',{complianceDate:'2026-01-01'},'with a date but no reference']]){
    await insertApproved(id,extra);
    await call('approver',{id,etag:'etag-'+id,action:'apply'},400);
    const after=await db.prepare('SELECT state,data FROM extension_items WHERE id=?').bind(id).first();
    eq(after.state,'approved',`apply ${label} keeps the approved state`);
    eq(JSON.parse(after.data).status,'pending',`apply ${label} does not claim compliant`);
  }

  // Counter rules on apply: a recurring hours AD needs a reading, and the reading
  // cannot pass the host aircraft counter (plane-1 has 1000 FH).
  await db.prepare("INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind('ad-rec',scope,'ad_directive','AD-REC','active',JSON.stringify({directiveNumber:'AD-REC',subject:'recurring hours directive',recurring:true,recurringIntervalHours:500}),'e-rec','owner',now,now).run();
  for(const [id,extra,label] of [
    ['ad-recnone',{directiveId:'ad-rec',aircraftId:'plane-1',complianceDate:'2026-01-01',complianceReference:'WO-R1'},'a recurring hours AD without a reading'],
    ['ad-rechigh',{directiveId:'ad-rec',aircraftId:'plane-1',complianceDate:'2026-01-01',complianceReference:'WO-R2',complianceHours:'2000'},'a reading above the aircraft counter']
  ]){
    await insertApproved(id,extra);
    await call('approver',{id,etag:'etag-'+id,action:'apply'},400);
    const after=await db.prepare('SELECT state,data FROM extension_items WHERE id=?').bind(id).first();
    eq(after.state,'approved',`apply with ${label} keeps the approved state`);
    eq(JSON.parse(after.data).status,'pending',`apply with ${label} does not claim compliant`);
  }
  await insertApproved('ad-recok',{directiveId:'ad-rec',aircraftId:'plane-1',complianceDate:'2026-01-01',complianceReference:'WO-R3',complianceHours:'900'});
  await call('approver',{id:'ad-recok',etag:'etag-ad-recok',action:'apply'});
  const recOk=await db.prepare('SELECT state,data FROM extension_items WHERE id=?').bind('ad-recok').first();
  const recOkData=JSON.parse(recOk.data);
  eq(recOk.state,'applied','apply with a valid recurring reading succeeds');
  eq(recOkData.status,'compliant','apply stores compliant');
  eq(recOkData.complianceHours,900,'apply stores the counter reading');

  // 3b. aircraft-obligation backfill action is wired and idempotent (no verified aircraft here)
  let bf=await call('planner',{action:'backfillObligations'});
  eq(bf.ok,true,'backfillObligations action ok');
  eq(bf.inserted,0,'no verified aircraft => nothing to backfill');
  eq(typeof bf.directives,'number','backfill reports directives count');

  // 3c. preliminary auto-classification is confirmed by the first engineer save:
  // the assessor is linked and the preliminary marker is cleared.
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('ad-prelim',scope,'ad_directive','AD-PRELIM','active',JSON.stringify({directiveNumber:'AD-PRELIM',subject:'preliminary classification',applicableModels:['A320'],msnFrom:100,msnTo:200}),'ep','owner',now,now).run();
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('prelim-row',scope,'ad_compliance','ad-prelim|plane-1','draft',JSON.stringify({directiveId:'ad-prelim',aircraftId:'plane-1',status:'pending',applicability:'unverified',applicabilityReason:'MSN غير مسجل — تحقق من الانطباق يدوياً',preliminary:true,complianceDate:'',complianceReference:'',evidenceVersionId:'',notes:''}),'epr','admin',now,now).run();
  const prelimRow=await db.prepare("SELECT * FROM extension_items WHERE id='prelim-row'").first();
  await call('planner',{directiveId:'ad-prelim',aircraftId:'plane-1',status:'pending',applicability:'unverified',applicabilityReason:'MSN غير مسجل — تحقق من الانطباق يدوياً',id:'prelim-row',etag:prelimRow.etag});
  const confirmed=JSON.parse((await db.prepare("SELECT data FROM extension_items WHERE id='prelim-row'").first()).data);
  eq(confirmed.applicability,'unverified','engineer confirmation keeps the unverified classification');
  eq(confirmed.preliminary,undefined,'engineer confirmation clears the preliminary marker');
  eq(confirmed.assessedBy,'planner@example.test','engineer confirmation links the assessor');

  // 4. invalid action
  rec=await row();
  await call('planner',{id:rec.id,etag:rec.etag,action:'frobnicate'},400);

  // 5. read-only legacy evidence after cutover
  // set cutover flag
  await db.prepare("INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)").bind('sv-1',scope,'ad_migration','evidence',JSON.stringify({evidence_migration_completed_at:now}),null,'owner',now).run();
  // Re-set: put legacy evidence on the compliance record directly
  await db.prepare("UPDATE extension_items SET data=? WHERE id=?").bind(JSON.stringify({directiveId:'ad-1',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-01-01',complianceReference:'WO-4',evidenceVersionId:'ver-legacy',evidenceVersionIds:['ver-legacy']}),rec.id).run();
  const before=JSON.parse((await db.prepare('SELECT data FROM extension_items WHERE id=?').bind(rec.id).first()).data);
  eq(before.evidenceVersionId,'ver-legacy','legacy present before');
  // POST with new evidence value should be ignored
  const rec2=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(rec.id).first();
  await call('planner',{directiveId:'ad-1',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-01-01',complianceReference:'WO-5',evidenceVersionId:'ver-new',evidenceVersionIds:['ver-new'],id:rec.id,etag:rec2.etag});
  const after=JSON.parse((await db.prepare('SELECT data FROM extension_items WHERE id=?').bind(rec.id).first()).data);
  eq(after.evidenceVersionId,'ver-legacy','legacy evidence preserved (read-only)');
  eq(after.complianceReference,'WO-5','other fields updated');

  // Phase 3 (planning): auto-plan dates from directive limits when requested.
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('ad-2',scope,'ad_directive','AD-2','active',JSON.stringify({directiveNumber:'AD-2',subject:'plan test',effectiveDate:'2026-01-01',initialComplianceDays:30,deadline:'2026-02-15'}),'e2','owner',now,now).run();
  let rp=await call('planner',{directiveId:'ad-2',aircraftId:'plane-1',status:'pending',autoPlan:true});
  eq(rp.ok,true,'auto-plan create ok');
  let rprec=await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance' AND json_extract(data,'$.directiveId')='ad-2'").bind(scope).first();
  const rpdata=JSON.parse(rprec.data);
  eq(rpdata.dueDate,'2026-01-31','auto-plan dueDate from initialComplianceDays');
  eq(rpdata.plannedDate,'2026-01-31','auto-plan plannedDate defaults to dueDate');
  // explicit values are preserved
  await call('planner',{directiveId:'ad-2',aircraftId:'plane-1',status:'pending',plannedDate:'2026-03-01',dueDate:'2026-03-15',id:rprec.id,etag:rprec.etag});
  const rprec2=JSON.parse((await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance' AND json_extract(data,'$.directiveId')='ad-2'").bind(scope).first()).data);
  eq(rprec2.plannedDate,'2026-03-01','explicit plannedDate preserved');
  eq(rprec2.dueDate,'2026-03-15','explicit dueDate preserved');
  // without autoPlan, empty fields stay absent
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('ad-3',scope,'ad_directive','AD-3','active',JSON.stringify({directiveNumber:'AD-3',subject:'no plan',deadline:'2026-04-01'}),'e3','owner',now,now).run();
  let rp3=await call('planner',{directiveId:'ad-3',aircraftId:'plane-1',status:'pending'});
  eq(rp3.ok,true,'no-auto-plan create ok');
  const rp3data=JSON.parse((await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance' AND json_extract(data,'$.directiveId')='ad-3'").bind(scope).first()).data);
  eq(rp3data.dueDate,undefined,'no auto-plan leaves dueDate absent');
  // initialComplianceDate and deadline fallback
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('ad-4',scope,'ad_directive','AD-4','active',JSON.stringify({directiveNumber:'AD-4',subject:'deadline fallback',deadline:'2026-05-10'}),'e4','owner',now,now).run();
  let rp4=await call('planner',{directiveId:'ad-4',aircraftId:'plane-1',status:'pending',autoPlan:true});
  eq(rp4.ok,true,'deadline fallback create ok');
  const rp4data=JSON.parse((await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance' AND json_extract(data,'$.directiveId')='ad-4'").bind(scope).first()).data);
  eq(rp4data.dueDate,'2026-05-10','auto-plan falls back to deadline');

  console.log(`${checks} ad-compliance POST checks passed.`);
}finally{db.close();await rm(dir,{recursive:true,force:true, maxRetries:5, retryDelay:100})}
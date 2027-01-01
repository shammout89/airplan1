// Integration checks for: AD work-order generation, certificate approve/reject/submit workflow,
// and the printable AD compliance certificate endpoint.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {GET as adGet,POST as adPost} from './app/api/airworthiness-directives/compliance/route'; export {POST as certPost} from './app/api/aircraft-certificates/route'; export {GET as planningGet} from './app/api/planning/route';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/fleet-new-ops-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-fleetops-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};const ok=(v,msg)=>{assert.ok(v,msg);checks++};
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  for(const [id,role] of [['admin','admin'],['planner','planner'],['approver','approver'],['viewer','viewer']])
    await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,id+'@example.test',id,role,'active',now,now).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('plane-1',scope,'aircraft',JSON.stringify({name:'SYN-A',model:'A320',msn:'150',hours:1000,cycles:500,profileStatus:'verified'}),now).run();
  const insertExt=async(id,kind,code,state,data)=>{await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,scope,kind,code,state,JSON.stringify(data),'e-'+id,'owner',now,now).run()};
  await insertExt('ad-1','ad_directive','AD-CERT-1','active',{directiveNumber:'AD-CERT-1',subject:'<b>Check frame</b>',effectiveDate:'2026-01-01',deadline:'2026-02-01',applicableModels:['A320']});
  await insertExt('ad-2','ad_directive','AD-CERT-2','active',{directiveNumber:'AD-CERT-2',subject:'Only B737',effectiveDate:'2026-01-01',deadline:'2026-02-01',applicableModels:['B737']});
  await insertExt('comp-1','ad_compliance','ad-1|plane-1','draft',{directiveId:'ad-1',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-01-10',complianceReference:'CRS-100',applicability:'applicable',workOrderReference:''});
  await insertExt('comp-2','ad_compliance','ad-2|plane-1','draft',{directiveId:'ad-2',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-01-10',complianceReference:'CRS-200',applicability:'applicable'});
  // Second aircraft with no compliance record yet (work-order generation must create it).
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('plane-2',scope,'aircraft',JSON.stringify({name:'SYN-B',model:'A320',msn:'160',hours:1000,cycles:500,profileStatus:'verified'}),now).run();
  await insertExt('sb-1','ad_directive','SB-CERT-1','active',{directiveNumber:'SB-CERT-1',directiveType:'sb_mandatory',subject:'Inspect bracket',effectiveDate:'2026-01-01',deadline:'2026-02-01',applicableModels:['B737']});
  await insertExt('ad-old','ad_directive','AD-OLD-1','superseded',{directiveNumber:'AD-OLD-1',subject:'Old directive',effectiveDate:'2025-01-01',deadline:'2025-02-01',applicableModels:['A320']});

  globalThis.__env={DB:db};
  const api=await import('../.sites-runtime/fleet-new-ops-test.mjs');
  async function call(who,handler,url,body,method='POST'){
    globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'});
    const r=await handler(new Request('https://test.local'+url,{method,headers:{origin:'https://test.local','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}));
    return r;
  }
  const jsonCall=async(who,handler,url,body,method='POST',status=200)=>{
    const r=await call(who,handler,url,body,method),j=await r.json();
    assert.equal(r.status,status,JSON.stringify(j));checks++;return j;
  };

  // ── 1. AD/SB work-order (planning package) generation ───────────────────
  const wo=await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'ad-1',aircraftId:'plane-1'});
  eq(wo.ok,true,'work-order action ok');
  ok(String(wo.workOrderReference).startsWith('WO-AD-AD-CERT-1-'),'work-order reference is generated from directive number and date');
  ok(wo.workOrderId,'work-order id returned');
  const woRow=await db.prepare("SELECT * FROM planning_items WHERE workspace_id=? AND id=? AND kind='package'").bind(scope,wo.workOrderId).first();
  ok(woRow,'work order is stored as a planning package');
  const woData=JSON.parse(woRow.data);
  eq(woData.directiveId,'ad-1');eq(woData.aircraftId,'plane-1');eq(woData.directiveNumber,'AD-CERT-1');eq(woData.directiveType,'ad');eq(woData.source,'directive_work_order');
  ok(String(woData.name).includes('AD-CERT-1'),'work-order title includes directive number');
  ok(Array.isArray(woData.taskIds)&&woData.taskIds.length===0&&Array.isArray(woData.resources)&&woData.resources.length===0,'directive work package starts without tasks or resource reservations');
  ok(woData.context&&Array.isArray(woData.context.tasks),'planning context snapshot stored');
  const compAfter=JSON.parse((await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND id='comp-1'").bind(scope).first()).data);
  eq(compAfter.workOrderId,wo.workOrderId,'compliance record linked to work-order id');
  eq(compAfter.workOrderReference,wo.workOrderReference,'compliance record linked to work-order reference');
  const planList=await jsonCall('planner',api.planningGet,'/api/planning',undefined,'GET');
  ok((planList.items||[]).some((i)=>i.kind==='package'&&i.id===wo.workOrderId&&i.data?.directiveId==='ad-1'&&i.data?.aircraftId==='plane-1'),'planning GET exposes the directive work package');
  // Direct generation on an aircraft with no existing compliance record creates both the package and the linked draft compliance.
  const wo2=await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'ad-1',aircraftId:'plane-2'});
  eq(wo2.ok,true);ok(wo2.workOrderId&&wo2.workOrderId!==wo.workOrderId,'second aircraft gets its own package');
  ok(String(wo2.workOrderReference).startsWith('WO-AD-AD-CERT-1-'),'second package keeps directive reference prefix');
  ok(wo2.workOrderReference!==wo.workOrderReference,'package code stays unique across aircraft');
  ok(await db.prepare("SELECT id FROM planning_items WHERE workspace_id=? AND id=? AND kind='package'").bind(scope,wo2.workOrderId).first(),'second package stored');
  const compNewRow=await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_compliance' AND code='ad-1|plane-2'").bind(scope).first();
  ok(compNewRow,'missing compliance record created automatically');
  const compNew=JSON.parse(compNewRow.data);
  eq(compNew.workOrderId,wo2.workOrderId,'new compliance linked to package');eq(compNew.workOrderReference,wo2.workOrderReference,'new compliance linked to package code');
  eq(compNew.status,'pending','new compliance starts pending');
  const woAgain=await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'ad-1',aircraftId:'plane-2'});
  eq(woAgain.workOrderId,wo2.workOrderId,'repeat generation reuses the existing package');eq(woAgain.reused,true,'repeat generation reports reuse');
  // SB directive (mandatory service bulletin) gets its own SB work package and compliance link.
  const sbWo=await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'sb-1',aircraftId:'plane-1'});
  eq(sbWo.ok,true,'SB work-order action ok');
  ok(String(sbWo.workOrderReference).startsWith('WO-SB-SB-CERT-1-'),'SB work-order reference is generated from directive number');
  const sbRow=await db.prepare("SELECT * FROM planning_items WHERE workspace_id=? AND id=? AND kind='package'").bind(scope,sbWo.workOrderId).first();
  ok(sbRow,'SB work order is stored as a planning package');
  const sbData=JSON.parse(sbRow.data);
  eq(sbData.directiveType,'sb_mandatory');eq(sbData.aircraftId,'plane-1');ok(String(sbData.name).includes('SB-CERT-1'),'SB work-order title includes directive number');
  const sbComp=await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='ad_compliance' AND code='sb-1|plane-1'").bind(scope).first();
  ok(sbComp,'SB compliance record created');
  eq(JSON.parse(sbComp.data).workOrderId,sbWo.workOrderId,'SB compliance linked to package');
  const woAlias=await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'generate-work-order',directiveId:'ad-1',aircraftId:'plane-1'});
  eq(woAlias.workOrderId,wo.workOrderId,'generate-work-order alias reuses the existing package');eq(woAlias.reused,true,'alias reports reuse');
  await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'ad-old',aircraftId:'plane-1'},'POST',409);
  await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'missing',aircraftId:'plane-1'},'POST',404);
  await jsonCall('planner',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'ad-1',aircraftId:'missing'},'POST',404);
  await jsonCall('viewer',api.adPost,'/api/airworthiness-directives/compliance',{action:'create-work-order',directiveId:'ad-1',aircraftId:'plane-1'},'POST',403);
  // The directives GET matrix exposes the work-order link back on the compliance cell.
  const matrixRes=await call('admin',api.adGet,'/api/airworthiness-directives/compliance',undefined,'GET');
  eq(matrixRes.status,200,'directives matrix GET ok');
  const matrixJson=await matrixRes.json();
  const adRow=(matrixJson.matrix||[]).find((row)=>row.directive?.id==='ad-1');
  const adCell=(adRow?.aircraft||[]).find((cell)=>cell.aircraft?.id==='plane-1');
  ok(adCell,'matrix cell for AD-CERT-1 / plane-1 present');
  eq(adCell.compliance?.workOrderId,wo.workOrderId,'matrix cell exposes linked work-order id');
  eq(adCell.compliance?.workOrderReference,wo.workOrderReference,'matrix cell exposes linked work-order reference');

  // ── 2. Certificate approval workflow ─────────────────────────────────────
  const certPayload={aircraftId:'plane-1',certificateType:'cofa',certificateNumber:'CERT-100',issueDate:'2026-01-01',expiryDate:'2030-01-01',issuingAuthority:'',notes:'Certificate workflow test',placeOfIssue:'amman-carc',regulationReference:'CAR-OPS 1.001',validityMonths:'12',effectiveDate:'2026-01-01'};
  const created=await jsonCall('planner',api.certPost,'/api/aircraft-certificates',certPayload);
  ok(created.ok,'certificate created');
  let certRow=await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='aircraft_certificate'").bind(scope).first();
  ok(certRow,'certificate stored');
  let certData=JSON.parse(certRow.data);
  eq(certData.reviewState,'submitted','new certificate starts submitted');
  const certId=certRow.id;
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{action:'approve',id:certId,etag:certRow.etag},'POST',403);
  let wf=await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:certId,etag:certRow.etag});
  eq(wf.reviewState,'approved');
  certRow=await db.prepare("SELECT * FROM extension_items WHERE id=?").bind(certId).first();certData=JSON.parse(certRow.data);
  eq(certData.reviewState,'approved');eq(certData.approvedBy,'approver');ok(certData.approvedAt,'approvedAt recorded');ok(certData.reviewedAt,'reviewedAt recorded');
  await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:certId,etag:certRow.etag},'POST',409);
  await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'reject',id:certId,etag:certRow.etag,reason:''},'POST',409);

  const created2=await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...certPayload,certificateNumber:'CERT-101'});
  ok(created2.ok,'second certificate created');
  const cert2=await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='aircraft_certificate' AND id<>?").bind(scope,certId).first();
  await jsonCall('viewer',api.certPost,'/api/aircraft-certificates',{action:'reject',id:cert2.id,etag:cert2.etag,reason:'Missing insurance page'},'POST',403);
  await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'reject',id:cert2.id,etag:cert2.etag,reason:'no'},'POST',400);
  wf=await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'reject',id:cert2.id,etag:cert2.etag,reason:'Missing insurance page'});
  eq(wf.reviewState,'rejected');
  let cert2Data=JSON.parse((await db.prepare('SELECT data FROM extension_items WHERE id=?').bind(cert2.id).first()).data);
  eq(cert2Data.reviewState,'rejected');eq(cert2Data.rejectionReason,'Missing insurance page');eq(cert2Data.reviewedBy,'approver');
  const cert2Rejected=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(cert2.id).first();
  wf=await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{action:'submit',id:cert2.id,etag:cert2Rejected.etag});
  eq(wf.reviewState,'submitted');
  cert2Data=JSON.parse((await db.prepare('SELECT data FROM extension_items WHERE id=?').bind(cert2.id).first()).data);
  eq(cert2Data.reviewState,'submitted');ok(!cert2Data.rejectionReason,'rejection reason cleared on submit');
  const cert2Fresh=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(cert2.id).first();
  wf=await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:cert2.id,etag:cert2Fresh.etag});
  eq(wf.reviewState,'approved');
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{action:'submit',id:cert2.id,etag:cert2Fresh.etag},'POST',409);

  // ── 3. AD compliance certificate ─────────────────────────────────────────
  globalThis.__headers=new Headers({'oai-authenticated-user-id':'admin','oai-authenticated-user-email':'admin@example.test'});
  let r=await api.adGet(new Request('https://test.local/api/airworthiness-directives/compliance?format=certificate&aircraftId=plane-1'));
  eq(r.status,200);ok((r.headers.get('Content-Type')||'').includes('text/html'),'certificate is HTML');
  const html=await r.text();
  ok(html.includes('شهادة امتثال التوجيهات الإلزامية'),'certificate title present');
  ok(html.includes('SYN-A'),'aircraft name present');
  ok(html.includes('AD-CERT-1')&&html.includes('CRS-100'),'applicable directive and reference present');
  ok(html.includes(wo.workOrderReference),'linked work-order reference present in certificate');
  ok(!html.includes('AD-CERT-2'),'non-applicable directive is excluded');
  ok(html.includes('&lt;b&gt;Check frame&lt;/b&gt;')&&!html.includes('<b>Check frame</b>'),'HTML is escaped');
  ok(html.includes('إجمالي التوجيهات المنطبقة: 1')&&html.includes('الممتثل: 1'),'totals are correct');
  ok(/[0-9a-f]{64}/.test(html),'SHA-256 digest present');
  const rHtml2=await api.adGet(new Request('https://test.local/api/airworthiness-directives/compliance?format=certificate&aircraftId=plane-1'));
  ok((await rHtml2.text()).includes('CRS-100'),'certificate repeatable');
  const rMissing=await api.adGet(new Request('https://test.local/api/airworthiness-directives/compliance?format=certificate&aircraftId=missing'));
  eq(rMissing.status,404,'unknown aircraft returns 404');
  const rNoId=await api.adGet(new Request('https://test.local/api/airworthiness-directives/compliance?format=certificate'));
  eq(rNoId.status,404,'missing aircraftId returns 404');

  console.log(`${checks} fleet new operations checks passed`);
} finally { await rm(dir,{recursive:true,force:true}).catch(()=>{}); }

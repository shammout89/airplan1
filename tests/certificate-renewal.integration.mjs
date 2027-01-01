// Integration checks for the aircraft certificate approval and renewal workflow:
// approval state and permissions, renewal links/history, supersede on approval,
// edit re-approval, delete guards, and backup-compatible normalization.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {GET as certGet,POST as certPost,DELETE as certDelete} from './app/api/aircraft-certificates/route'; export {normalizeCertificate,certificateRenewalHistory} from './lib/fleet-compliance';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/certificate-renewal-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-certrenew-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};const ok=(v,msg)=>{assert.ok(v,msg);checks++};
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  for(const [id,role] of [['planner','planner'],['approver','approver'],['viewer','viewer']])
    await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,id+'@example.test',id,role,'active',now,now).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('plane-1',scope,'aircraft',JSON.stringify({name:'SYN-A',model:'A320',msn:'150',hours:1000,cycles:500,profileStatus:'verified'}),now).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('plane-2',scope,'aircraft',JSON.stringify({name:'SYN-B',model:'A320',msn:'160',hours:1000,cycles:500,profileStatus:'verified'}),now).run();

  globalThis.__env={DB:db};
  const api=await import('../.sites-runtime/certificate-renewal-test.mjs');
  async function call(who,handler,url,body,method='POST'){
    globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'});
    return handler(new Request('https://test.local'+url,{method,headers:{origin:'https://test.local','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)}));
  }
  async function jsonCall(who,handler,url,body,method='POST',status=200){
    const r=await call(who,handler,url,body,method),j=await r.json();
    assert.equal(r.status,status,JSON.stringify(j));checks++;return j;
  }
  const row=async id=>db.prepare('SELECT * FROM extension_items WHERE id=? AND workspace_id=?').bind(id,scope).first();
  const dataOf=async id=>JSON.parse((await row(id)).data);

  const base={aircraftId:'plane-1',certificateType:'cofr',certificateNumber:'CERT-R-100',issueDate:'2026-01-01',expiryDate:'2027-01-01',issuingAuthority:'',notes:'Renewal workflow test',placeOfIssue:'amman-carc',regulationReference:'CAR-OPS 1.001',validityMonths:'12',effectiveDate:'2026-01-01'};

  // ── 1. First certificate: created submitted with actor, approved by approver only ──
  const created=await jsonCall('planner',api.certPost,'/api/aircraft-certificates',base);
  ok(created.ok&&created.id,'first certificate created');
  const oldId=created.id;
  let oldData=await dataOf(oldId);
  eq(oldData.reviewState,'submitted','new certificate starts submitted');
  eq(oldData.submittedBy,'planner','submittedBy recorded for new certificate');
  ok(oldData.submittedAt,'submittedAt recorded for new certificate');
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{action:'approve',id:oldId,etag:(await row(oldId)).etag},'POST',403);
  let wf=await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:oldId,etag:(await row(oldId)).etag});
  eq(wf.reviewState,'approved','approver approves first certificate');
  oldData=await dataOf(oldId);
  eq(oldData.approvedBy,'approver','approvedBy recorded');
  ok(oldData.approvedAt&&oldData.reviewedAt,'approval timestamps recorded');

  // ── 2. Renewal validation and permissions ──
  const renewBody={...base,certificateNumber:'CERT-R-101',issueDate:'2026-12-01',expiryDate:'2027-12-01',effectiveDate:'2026-12-01',renewedFromId:oldId};
  await jsonCall('viewer',api.certPost,'/api/aircraft-certificates',renewBody,'POST',403);
  await jsonCall('approver',api.certPost,'/api/aircraft-certificates',renewBody,'POST',403);
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...renewBody,renewedFromId:'missing-id'},'POST',404);
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...renewBody,aircraftId:'plane-2'},'POST',400);
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...renewBody,certificateType:'cofa'},'POST',400);
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...renewBody,id:oldId},'POST',400);

  // Renewing a non-approved certificate is blocked.
  const pending=await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...base,certificateNumber:'CERT-R-200',certificateType:'cofa',expiryDate:'2030-01-01'});
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...base,certificateNumber:'CERT-R-201',certificateType:'cofa',issueDate:'2026-01-01',expiryDate:'2030-01-01',renewedFromId:pending.id},'POST',409);
  await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:pending.id,etag:(await row(pending.id)).etag});

  // ── 3. Create renewal: new linked record, previous stays approved until approval ──
  const renewal=await jsonCall('planner',api.certPost,'/api/aircraft-certificates',renewBody);
  ok(renewal.ok&&renewal.id&&renewal.id!==oldId,'renewal creates a new certificate record');
  const newId=renewal.id;
  const newData=await dataOf(newId);
  eq(newData.reviewState,'submitted','renewal enters as submitted');
  eq(newData.submittedBy,'planner','renewal submittedBy recorded');
  eq(newData.renewedFromId,oldId,'renewal links to previous certificate');
  eq(newData.renewedFromNumber,'CERT-R-100','renewal snapshots previous certificate number');
  eq(newData.renewedFromExpiry,'2027-01-01','renewal snapshots previous expiry');
  eq(newData.code,'plane-1|cofr|'+newId,'renewal code embeds its own record id');
  eq(newData.fileVersionIds,[],'renewal does not share previous file versions');
  oldData=await dataOf(oldId);
  eq(oldData.supersededBy||'','', 'previous certificate not superseded before renewal approval');
  ok(oldData.reviewState==='approved','previous certificate stays approved before renewal approval');
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...renewBody,certificateNumber:'CERT-R-102'},'POST',409);

  // GET exposes approval state, renewal link and history.
  let g=await call('viewer',api.certGet,'/api/aircraft-certificates');
  eq(g.status,200,'GET certificates returns 200');
  let listed=await g.json();
  let oldView=listed.certificates.find((c)=>c.id===oldId),newView=listed.certificates.find((c)=>c.id===newId);
  eq(oldView.reviewState,'approved','GET old approval state');
  eq(oldView.renewalPending,true,'GET old shows renewal pending');
  eq(oldView.supersededBy,'','GET old not superseded yet');
  eq(newView.reviewState,'submitted','GET new approval state');
  eq(newView.renewedFromId,oldId,'GET new renewedFromId');
  eq(newView.submittedBy,'planner','GET new submittedBy');
  eq(newView.renewalHistory.map((h)=>h.id),[oldId,newId],'GET renewal history ordered oldest first');
  eq(newView.renewalHistory.map((h)=>h.reviewState),['approved','submitted'],'GET history approval states');

  // ── 4. Approve renewal: previous becomes superseded atomically ──
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{action:'approve',id:newId,etag:(await row(newId)).etag},'POST',403);
  wf=await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:newId,etag:(await row(newId)).etag});
  eq(wf.reviewState,'approved','approver approves renewal');
  eq(wf.supersededPrevious,oldId,'approval reports superseded previous certificate');
  const newApproved=await dataOf(newId);
  eq(newApproved.approvedBy,'approver','renewal approvedBy recorded');
  oldData=await dataOf(oldId);
  eq(oldData.supersededBy,newId,'previous certificate supersededBy renewal id');
  ok(oldData.supersededAt,'previous certificate supersededAt recorded');
  ok(oldData.reviewState==='approved','previous keeps its approval history fields');
  await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:newId,etag:(await row(newId)).etag},'POST',409);

  g=await call('viewer',api.certGet,'/api/aircraft-certificates');listed=await g.json();
  oldView=listed.certificates.find((c)=>c.id===oldId);newView=listed.certificates.find((c)=>c.id===newId);
  eq(oldView.supersededBy,newId,'GET old supersededBy');
  eq(oldView.renewalPending,false,'GET old no longer renewal pending');
  eq(newView.renewalHistory.length,2,'GET history has two entries');
  eq(newView.renewalHistory[0].supersededBy,newId,'GET history marks superseded row');
  eq(newView.renewalHistory[1].supersededBy,'','GET history current row has no supersede marker');
  ok(newView.renewalHistory[0].supersededAt,'GET history includes supersededAt');

  // Trying to start another renewal from an already superseded certificate fails.
  await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{...renewBody,certificateNumber:'CERT-R-103'},'POST',409);

  // ── 5. Edit of an approved certificate returns it to submitted for re-approval ──
  const other=listed.certificates.find((c)=>c.id===pending.id);
  const editRes=await jsonCall('planner',api.certPost,'/api/aircraft-certificates',{aircraftId:'plane-1',certificateType:'cofa',certificateNumber:'CERT-R-200',issueDate:'2026-01-01',expiryDate:'2031-01-01',issuingAuthority:'',notes:'Edited after approval',placeOfIssue:'amman-carc',regulationReference:'CAR-OPS 1.001',validityMonths:'12',effectiveDate:'2026-01-01',id:other.id});
  ok(editRes.ok,'edit of approved certificate saved');
  const editedData=await dataOf(other.id);
  eq(editedData.reviewState,'submitted','edited approved certificate returns to submitted');
  eq(editedData.submittedBy,'planner','edited certificate records submitter');
  ok(!editedData.approvedBy&&!editedData.approvedAt,'edited certificate clears old approval fields');
  eq(editedData.certificateNumber,'CERT-R-200','edited certificate number kept');
  wf=await jsonCall('approver',api.certPost,'/api/aircraft-certificates',{action:'approve',id:other.id,etag:(await row(other.id)).etag});
  eq(wf.reviewState,'approved','edited certificate re-approved');

  // ── 6. Delete guards and cleanup ──
  await jsonCall('planner',api.certDelete,'/api/aircraft-certificates',{id:oldId},'DELETE',409);
  const delNew=await jsonCall('planner',api.certDelete,'/api/aircraft-certificates',{id:newId},'DELETE');
  eq(delNew.ok,true,'deleting the renewal record succeeds');
  oldData=await dataOf(oldId);
  ok(!oldData.supersededBy&&!oldData.supersededAt,'deleting the renewal clears the previous supersede marker');
  g=await call('viewer',api.certGet,'/api/aircraft-certificates');listed=await g.json();
  oldView=listed.certificates.find((c)=>c.id===oldId);
  eq(oldView.renewalHistory.map((h)=>h.id),[oldId],'history returns to the single current certificate');
  eq(oldView.renewalPending,false,'old certificate available for renewal again');

  // ── 7. Backup-compatible normalization of stored renewal/superseded rows ──
  const plane={id:'plane-1',data:{name:'SYN-A'}};
  const rows=await db.prepare("SELECT id,data FROM extension_items WHERE workspace_id=? AND kind='aircraft_certificate'").bind(scope).all();
  for(const r of rows.results){
    const stored=JSON.parse(r.data);
    eq(api.normalizeCertificate(stored,{data:stored},plane),stored,'normalizeCertificate round-trips stored certificate '+r.id);
  }
  // Pure history helper handles legacy rows without links.
  eq(api.certificateRenewalHistory([{id:'legacy-1',kind:'aircraft_certificate',data:{certificateNumber:'L-1'}}],'legacy-1').map((h)=>h.id),['legacy-1'],'history helper tolerates legacy rows');
  eq(api.certificateRenewalHistory([],'missing').length,0,'history helper returns empty for unknown id');

  // Superseded row round-trip is validated explicitly as well.
  const oldRow=await row(oldId);
  const supersededData={...JSON.parse(oldRow.data),supersededBy:'renewal-x',supersededAt:now};
  eq(api.normalizeCertificate(supersededData,{data:supersededData},plane),supersededData,'normalizeCertificate preserves supersede markers');

  console.log(`${checks} certificate renewal checks passed`);
} finally { await rm(dir,{recursive:true,force:true}).catch(()=>{}); }

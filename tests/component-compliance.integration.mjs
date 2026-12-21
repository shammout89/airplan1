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
  stdin:{contents:`export {POST as comp} from './app/api/component-compliance/route';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/component-compliance-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-cc-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)').bind('ap-cc',scope,'approval','component_compliance',JSON.stringify({reviewerRoles:['reviewer'],approverRoles:['approver'],requireDocument:false,mode:'three_person',approvers:[]}),null,'owner',now).run();
  for(const [id,role] of [['planner','planner'],['reviewer','reviewer'],['approver','approver'],['viewer','viewer']])await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,id+'@example.test',id,role,'active',now,now).run();
  globalThis.__env={DB:db};
  const api=await import('../.sites-runtime/component-compliance-test.mjs');
  async function call(who,action,body={},status=200){
    const b=await fixtureRequest(db,scope,'comp',{...body,action});
    globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'});
    const r=await api.comp(new Request('https://test.local/api/component-compliance',{method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify(b)})),j=await r.json();
    assert.ok(Array.isArray(status)?status.includes(r.status):r.status===status,'comp '+action+': '+JSON.stringify(j));
    checks++;return j
  }
  async function row(id){const r=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first();return r?{...r,data:JSON.parse(r.data)}:null}
  function insert(id,state,modifiedBy='planner'){const data=JSON.stringify({directiveId:'ad-1',componentId:'comp-1',applicability:'applicable',status:'pending',complianceDate:'2026-01-01',complianceReference:'WO-CC-1',installationContextId:'',aircraftIdAtTime:''});return db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated,submitted_by,reviewed_by,approved_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,scope,'component_compliance','ad-1|comp-1-'+id,state,data,'etag-'+id,modifiedBy,now,now,null,null,null).run()}

  // permission: viewer cannot submit
  await insert('cc-1','draft','planner');
  let r=await row('cc-1');
  await call('viewer','submit',{id:'cc-1',etag:r.etag},403);

  // submit by planner
  r=await row('cc-1');
  await call('planner','submit',{id:'cc-1',etag:r.etag});
  r=await row('cc-1');
  eq(r.state,'submitted','submit moves to submitted');
  eq(r.submitted_by,'planner','submittedBy recorded');

  // self-review blocked
  r=await row('cc-1');
  await call('planner','review',{id:'cc-1',etag:r.etag},[400,403]);

  // review by reviewer
  r=await row('cc-1');
  await call('reviewer','review',{id:'cc-1',etag:r.etag});
  r=await row('cc-1');
  eq(r.state,'reviewed','review moves to reviewed');

  // self-approval blocked for reviewer
  r=await row('cc-1');
  await call('reviewer','approve',{id:'cc-1',etag:r.etag},[400,403]);

  // approve by approver
  r=await row('cc-1');
  await call('approver','approve',{id:'cc-1',etag:r.etag});
  r=await row('cc-1');
  eq(r.state,'approved','approve moves to approved');

  // apply permission: planner cannot apply
  r=await row('cc-1');
  await call('planner','apply',{id:'cc-1',etag:r.etag},403);

  // apply by approver
  r=await row('cc-1');
  await call('approver','apply',{id:'cc-1',etag:r.etag});
  r=await row('cc-1');
  eq(r.state,'applied','apply moves to applied');
  eq(r.data.status,'compliant','apply sets status compliant');

  // apply without evidence is refused: «ممتثل» needs a date AND a reference,
  // and each one is checked on its own.
  const insertApproved=(id,extra)=>db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated,submitted_by,reviewed_by,approved_by) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id,scope,'component_compliance','ad-1|comp-1-'+id,'approved',JSON.stringify({directiveId:'ad-1',componentId:'comp-1',applicability:'applicable',status:'pending',...extra}),'etag-'+id,'planner',now,now,null,null,'approver').run();
  for(const [id,extra,label] of [['cc-5',{},'without evidence'],['cc-6',{complianceDate:'2026-01-01'},'with a date but no reference'],['cc-7',{complianceReference:'WO-9'},'with a reference but no date']]){
    await insertApproved(id,extra);
    r=await row(id);
    await call('approver','apply',{id,etag:r.etag},400);
    eq((await row(id)).state,'approved',`apply ${label} keeps the approved state`);
    eq((await row(id)).data.status,'pending',`apply ${label} does not claim compliant`);
  }

  // return flow
  await insert('cc-2','submitted','planner');
  // set submitted_by
  await db.prepare('UPDATE extension_items SET submitted_by=? WHERE id=?').bind('planner','cc-2').run();
  r=await row('cc-2');
  // short reason rejected
  await call('planner','return',{id:'cc-2',etag:r.etag,rejectionReason:'no'},400);
  // valid return
  r=await row('cc-2');
  await call('planner','return',{id:'cc-2',etag:r.etag,rejectionReason:'needs more evidence'});
  r=await row('cc-2');
  eq(r.state,'draft','return moves to draft');
  eq(r.submitted_by,null,'return clears submittedBy');
  eq(r.data.rejectedReason,'needs more evidence','return stores reason');

  // named approver chain
  await insert('cc-4','draft','planner');
  r=await row('cc-4');
  await db.prepare('INSERT INTO approval_bindings(id,workspace_id,entity,target_id,source_etag,data,created) VALUES(?,?,?,?,?,?,?)').bind('bind-cc4',scope,'component_compliance','cc-4',r.etag,JSON.stringify({approvers:['reviewer','approver'],mode:'three_person'}),now).run();
  await call('planner','submit',{id:'cc-4',etag:r.etag});
  r=await row('cc-4');
  await call('reviewer','review',{id:'cc-4',etag:r.etag});
  r=await row('cc-4');
  eq(r.state,'reviewed','named reviewer moves to reviewed');
  // non-named cannot review after reset? check approve gating instead
  r=await row('cc-4');
  await call('reviewer','approve',{id:'cc-4',etag:r.etag},[400,403]);
  r=await row('cc-4');
  await call('approver','approve',{id:'cc-4',etag:r.etag});
  r=await row('cc-4');
  eq(r.state,'approved','named approver moves to approved');

  // invalid action
  await insert('cc-3','draft','planner');
  r=await row('cc-3');
  await call('planner','frobnicate',{id:'cc-3',etag:r.etag},400);

  console.log(`${checks} component compliance checks passed: submit, review, approve, apply, return, permissions, self-approval.`);
}finally{db.close();await rm(dir,{recursive:true,force:true, maxRetries:5, retryDelay:100})}
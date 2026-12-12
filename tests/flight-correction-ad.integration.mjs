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
  stdin:{contents:`
   export {GET as read,POST as write} from './app/api/data/route';
   export {GET as team,POST as member} from './app/api/team/route';
   export {GET as operations,POST as operate} from './app/api/operations/route';
   export {kindApprovalLevel} from './lib/correction-reasons';
   export {complianceForecast} from './lib/fleet-compliance';
  `,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/fc-ad-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'test-bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__testHeaders}':'export const env=globalThis.__testEnv',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-fcad-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  for(const [id,role] of [['planner','planner'],['reviewer','reviewer'],['approver','approver']])await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,id+'@example.test',id,role,'active',now,now).run();
  globalThis.__testEnv={DB:db};
  const api=await import('../.sites-runtime/fc-ad-test.mjs');
  const owner={id:'owner',email:'owner@example.test'},planner={id:'planner',email:'planner@example.test'},reviewer={id:'reviewer',email:'reviewer@example.test'},approver={id:'approver',email:'approver@example.test'};
  async function call(who,fn,body,status=200){
    if(fn==='write'&&body?.kind==='aircraft')body={...body,action:'activateAircraft',data:{manufacturer:'SYNTHETIC',msn:'TEST-'+body.data.name,registrationCountry:'TEST',fleetStatus:'in_service',counterAsOf:'2026-09-01T00:00:00.000Z',counterSource:'SYNTHETIC TEST ONLY',profileChangeReason:'Synthetic fixture amendment',...body.data,counterConfirmed:true}};
    const b=await fixtureRequest(db,scope,fn,body);
      globalThis.__testHeaders=new Headers({'oai-authenticated-user-id':who.id,'oai-authenticated-user-email':who.email});
    const r=await api[fn](new Request('https://test.local/api/'+fn,{method:body?'POST':'GET',headers:{origin:'https://test.local','Content-Type':'application/json'},body:body?JSON.stringify(b):undefined})),j=await r.json();
    assert.equal(r.status,status,`${fn}: ${JSON.stringify(j)}`);
    checks++;return j
  }
  // create aircraft
  await call(planner,'write',{kind:'aircraft',data:{name:'TEST-001',model:'A320',hours:100,cycles:30,custom:{}}});
  const allData=await call(owner,'read');
  const plane=allData.records.find(r=>r.kind==='aircraft');
  assert(plane);
  // insert AD directive directly
  const adId='ad-1';
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(adId,scope,'ad_directive','AD-1','active',JSON.stringify({directiveNumber:'AD-1',subject:'test recurring',directiveType:'ad',issueDate:'2026-01-01',complianceMethod:'check',sourceReference:'SRC-1',authority:'FAA',recurring:true,recurringIntervalHours:120}), 'e1','owner',now,now).run();
  // insert compliance record with complianceHours 100
  const compId='comp-1';
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(compId,scope,'ad_compliance','AD-1|'+plane.id,'applied',JSON.stringify({directiveId:adId,aircraftId:plane.id,status:'compliant',complianceDate:'2026-09-01',complianceReference:'WO-1',complianceHours:100}), 'e2','owner',now,now).run();

  // post a flight (60 min) -> aircraft 101 FH
  let lp=await call(owner,'read').then(d=>d.records.find(r=>r.id===plane.id));
  const flightData={reference:'LOG-100/1',flightNumber:'TEST100',from:'AMM',to:'AQJ',departure:'2026-09-01T10:00:00.000Z',durationMinutes:60,cycles:1,notes:'synthetic'};
  const baseFlight={action:'flight',aircraftId:plane.id,aircraftRevision:lp.data._revision,openingAsOf:'2026-09-01T00:00:00.000Z',confirmOpening:true,data:flightData};
  await call(planner,'operate',baseFlight);
  lp=await call(owner,'read').then(d=>d.records.find(r=>r.id===plane.id));
  assert.equal(lp.data.hours,101);

  // forecast before correction (aircraft 101) should be ok (target 300, left 199)
  const directive=JSON.parse((await db.prepare("SELECT data FROM extension_items WHERE id=?").bind(adId).first()).data);
  const compRow=await db.prepare("SELECT data FROM extension_items WHERE id=?").bind(compId).first();
  const comp=JSON.parse(compRow.data);
  const before=api.complianceForecast({state:'active',data:directive},comp,'2026-09-02',{data:{hours:lp.data.hours,cycles:lp.data.cycles}});
  assert.equal(before.dueState,'ok');

  // create flight correction: change duration 60 -> 6060 (+100 FH)
  const operations=await call(owner,'operations');
  const firstFlight=operations.flights.find(f=>f.reference==='LOG-100/1');
  assert(firstFlight);
  const makeCorrection=async(kind,targetId,proposed,label='TEST correction')=>call(planner,'operate',{action:'saveCorrection',kind,targetId,proposed,reason:'Synthetic documented correction',reference:label});
  const flightChange=await makeCorrection('flight',firstFlight.id,{durationMinutes:2880,cycles:1});
  const approval=async(id)=>{
    let r=await call(owner,'operations').then(o=>o.corrections.find(c=>c.id===id));
    await call(planner,'operate',{action:'submit',id,etag:r.etag});
    r=await call(owner,'operations').then(o=>o.corrections.find(c=>c.id===id));
    if(api.kindApprovalLevel(r.kind||r.data?.kind||'')==='three_person'){await call(reviewer,'operate',{action:'review',id,etag:r.etag});r=await call(owner,'operate').then(o=>o.corrections.find(c=>c.id===id))}
    await call(approver,'operate',{action:'approve',id,etag:r.etag});
    return call(owner,'operations').then(o=>o.corrections.find(c=>c.id===id));
  };
  await approval(flightChange.id);

  // re-read aircraft counters
  lp=await call(owner,'read').then(d=>d.records.find(r=>r.id===plane.id));
  assert.equal(lp.data.hours,148);

  // recompute forecast
  const after=api.complianceForecast({state:'active',data:directive},comp,'2026-09-02',{data:{hours:lp.data.hours,cycles:lp.data.cycles}});
  assert.notEqual(after.dueState,before.dueState);
  assert.equal(after.dueState,'due_soon');

  console.log(`${checks} flight-correction-ad checks passed.`);
}finally{db.close();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100})}
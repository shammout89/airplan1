// Route-level guard for the recurring component AD forecast (0.73.x fix).
// GET /api/airworthiness-directives/compliance must compare the component's last
// compliance counter against the CURRENT counters of the host aircraft. The old
// route passed the compliance reading as the aircraft counter, so the component
// cell always stayed "ok". This test seeds a real SQLite workspace and reads the
// real matrix response, then moves the host aircraft counter past the target.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {GET} from './app/api/airworthiness-directives/compliance/route';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/ad-component-forecast-route-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-adforecast-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};
const plane=(hours)=>JSON.stringify({name:'Test Plane',model:'A320',hours,cycles:100});
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('planner',scope,'planner@example.test','planner','planner','active',now,now).run();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind('plane-1',scope,'aircraft',plane(1450),now).run();
  // A second aircraft with a high counter proves the cell follows currentAircraftId,
  // not simply the first aircraft in the workspace.
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind('plane-2',scope,'aircraft',plane(9999),now).run();
  await db.prepare('INSERT INTO records(id,owner,kind,data,updated) VALUES(?,?,?,?,?)').bind('comp-1',scope,'component',JSON.stringify({name:'Wing Bolt',componentType:'bolt',manufacturer:'ACME',partNumber:'PN-9',serialNumber:'SN-9',currentAircraftId:'plane-1'}),now).run();
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .bind('ad-1',scope,'ad_directive','AD-1','active',JSON.stringify({directiveNumber:'AD-1',subject:'recurring component AD',recurring:true,recurringIntervalHours:500}),'e1','owner',now,now).run();
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .bind('cc-1',scope,'component_compliance','AD-1|comp-1','draft',JSON.stringify({directiveId:'ad-1',componentId:'comp-1',status:'compliant',complianceDate:'2026-01-01',complianceHours:'1000'}),'e2','owner',now,now).run();

  globalThis.__env={DB:db};
  globalThis.__headers=new Headers({'oai-authenticated-user-id':'planner','oai-authenticated-user-email':'planner@example.test'});
  const api=await import('../.sites-runtime/ad-component-forecast-route-test.mjs');
  const cell=async()=>{const r=await api.GET();assert.equal(r.status,200,'GET matrix returns 200');const j=await r.json();return j.matrix[0].components[0]};

  // Last reading 1000 FH + 500 FH interval = 1500 FH target, host at 1450 FH.
  let c=await cell();
  eq(c.forecast.nextDueCounter.hours,1500,'target is the last reading plus the interval');
  eq(c.forecast.dueState,'due_soon','50 FH left on the host aircraft → قريب الاستحقاق');

  // Move the host aircraft past the target: the same record turns overdue.
  await db.prepare("UPDATE records SET data=? WHERE id='plane-1'").bind(plane(1520)).run();
  c=await cell();
  eq(c.forecast.dueState,'overdue','host passed 1500 FH → متجاوز الموعد');

  // At 1200 FH the same record is still regular, so the state follows the host, not the reading.
  await db.prepare("UPDATE records SET data=? WHERE id='plane-1'").bind(plane(1200)).run();
  c=await cell();
  eq(c.forecast.dueState,'ok','300 FH left → منتظم');

  console.log(`AD component forecast route: ${checks} checks — the matrix cell follows the host aircraft selected by currentAircraftId (due_soon/overdue/ok) instead of the last compliance reading.`);
}finally{
  db.close();await rm(dir,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}

import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

// P2 #14: the extracted-field indexes must exist on a freshly migrated database,
// must be re-appliable without error (checksum guard), and must actually change the
// query plan and the measured time of the hot lookups they were added for.
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(value,message)=>{assert.ok(value,message);checks++};

const directory=await mkdtemp(path.join(os.tmpdir(),'aeroplan-indexes-'));
const db=new LocalDatabase(path.join(directory,'aeroplan.sqlite'));
try{
  await migrate(db,process.cwd());
  const applied=(await db.prepare("SELECT name FROM _local_migrations WHERE name LIKE '0013_%'").all()).results;
  eq(applied.length,1,'the index migration is recorded');
  // Re-running migrate must be a no-op; a changed digest would throw instead.
  await migrate(db,process.cwd());
  eq((await db.prepare("SELECT COUNT(*) n FROM _local_migrations WHERE name LIKE '0013_%'").first()).n,1,'migration stays single after replay');

  const indexNames=async table=>(await db.prepare(`PRAGMA index_list('${table}')`).all()).results.map(row=>row.name);
  const recordIndexes=await indexNames('records');
  for(const name of ['records_aircraft_name','records_aircraft_identity','records_task_aircraft','records_task_status'])ok(recordIndexes.includes(name),`records index ${name} exists`);
  ok((await indexNames('audit')).includes('audit_owner_created'),'audit lookup index exists');
  ok((await indexNames('extension_items')).includes('extension_task_lookup'),'extension task lookup index exists');
  ok((await indexNames('planning_items')).includes('planning_component_aircraft'),'component installation index exists');

  // A 20k-row fixture makes the planner difference measurable rather than theoretical.
  const scope='maintenance-department';
  const now=new Date().toISOString();
  db.sqlite.exec("INSERT OR IGNORE INTO workspaces(id,name,owner_user_id,created) VALUES('maintenance-department','Maintenance Department','test-owner','"+now+"')");
  db.sqlite.exec("INSERT OR IGNORE INTO workspaces(id,name,owner_user_id,created) VALUES('another-workspace','Another Workspace','test-owner','"+now+"')");
  db.sqlite.exec('BEGIN');
  const insert=db.sqlite.prepare('INSERT INTO records (id,owner,kind,data,updated) VALUES (?,?,?,?,?)');
  for(let plane=0;plane<200;plane++)insert.run('ac-'+plane,scope,'aircraft',JSON.stringify({name:'JY-'+plane,identityKey:'A320-'+plane}),now);
  for(let task=0;task<20000;task++)insert.run('task-'+task,scope,'task',JSON.stringify({name:'TASK-'+task,aircraftId:'ac-'+(task%200),status:task%2?'open':'closed',reference:'REF-'+task}),now);
  insert.run('task-other','another-workspace','task',JSON.stringify({name:'FOREIGN',aircraftId:'ac-0',status:'open'}),now);
  db.sqlite.exec('COMMIT');
  db.sqlite.exec('ANALYZE');

  const planOf=async(sql,...args)=>(await db.prepare('EXPLAIN QUERY PLAN '+sql).bind(...args).all()).results.map(row=>row.detail).join(' | ');
  const taskByAircraft="SELECT id FROM records WHERE owner=? AND kind='task' AND json_extract(data,'$.aircraftId')=?";
  const taskByStatus="SELECT id FROM records WHERE owner=? AND kind='task' AND json_extract(data,'$.status')=?";
  const aircraftByName="SELECT id FROM records WHERE owner=? AND kind='aircraft' AND upper(trim(json_extract(data,'$.name')))=?";
  const auditList='SELECT id FROM audit WHERE owner=? ORDER BY created DESC LIMIT 100';
  const componentByAircraft="SELECT id FROM planning_items WHERE workspace_id=? AND kind='component' AND state='approved' AND json_extract(data,'$.installation.aircraftId')=?";

  const aircraftPlan=await planOf(taskByAircraft,scope,'ac-7');
  const statusPlan=await planOf(taskByStatus,scope,'open');
  const namePlan=await planOf(aircraftByName,scope,'JY-7');
  const auditPlan=await planOf(auditList,scope);
  const componentPlan=await planOf(componentByAircraft,scope,'ac-7');
  ok(aircraftPlan.includes('records_task_aircraft'),'task-by-aircraft uses its index: '+aircraftPlan);
  ok(statusPlan.includes('records_task_status'),'task-by-status uses its index: '+statusPlan);
  ok(namePlan.includes('records_aircraft_name'),'aircraft name uniqueness uses its index: '+namePlan);
  ok(auditPlan.includes('audit_owner_created'),'audit list uses its index: '+auditPlan);
  ok(componentPlan.includes('planning_component_aircraft'),'component installation lookup uses its index: '+componentPlan);

  const timed=async(sql,...args)=>{const started=performance.now();for(let run=0;run<5;run++)await db.prepare(sql).bind(...args).all();return (performance.now()-started)/5};
  const countSql="SELECT COUNT(*) n FROM records WHERE owner=? AND kind='task' AND json_extract(data,'$.aircraftId')=?";
  const indexedMs=await timed(countSql,scope,'ac-7');
  db.sqlite.exec('DROP INDEX records_task_aircraft');
  const unindexedMs=await timed(countSql,scope,'ac-7');
  db.sqlite.exec("CREATE INDEX records_task_aircraft ON records(owner, json_extract(data,'$.aircraftId')) WHERE kind='task'");
  ok(indexedMs<unindexedMs,`indexed lookup is faster (${indexedMs.toFixed(2)}ms vs ${unindexedMs.toFixed(2)}ms)`);
  console.log(`Index lookup on 20000 tasks: ${indexedMs.toFixed(2)}ms with records_task_aircraft, ${unindexedMs.toFixed(2)}ms without.`);

  // The same filter must still return only the scope that owns the rows.
  eq((await db.prepare(countSql).bind(scope,'ac-0').first()).n,100);
  eq((await db.prepare(countSql).bind('another-workspace','ac-0').first()).n,1);

  console.log(`PASS: ${checks} index checks (created, replayed, used by the query planner, and measured faster on 20000 task rows).`);
}finally{
  db.close();
  for(let i=0;i<5;i++){try{await rm(directory,{recursive:true,force:true, maxRetries:5, retryDelay:100});break}catch(e){if(i===4)throw e;await new Promise(r=>setTimeout(r,200))}}
}

import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {DatabaseSync} from 'node:sqlite';

// The paginated read model and the write-payload validator are TypeScript modules;
// bundle them the same way the other domain tests do, then exercise them against a
// real SQLite engine (JSON1 functions included).
await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {pagedRecords} from './lib/record-query';export {readJson,recordWriteSchema,teamWriteSchema,workflowWriteSchema,settingsWriteSchema,notificationWriteSchema,companyWriteSchema,PayloadError} from './lib/payload';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/pagination-payload.mjs',bundle:true,platform:'node',format:'esm',
});
const {pagedRecords,readJson,recordWriteSchema,teamWriteSchema,workflowWriteSchema,settingsWriteSchema,notificationWriteSchema,companyWriteSchema,PayloadError}=await import('../.sites-runtime/pagination-payload.mjs');

let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const ok=value=>{assert.ok(value);checks++};

// Minimal D1-shaped adapter over node:sqlite, matching the calls the read model makes.
const sqlite=new DatabaseSync(':memory:');
sqlite.exec("CREATE TABLE records(id TEXT PRIMARY KEY,owner TEXT NOT NULL,kind TEXT NOT NULL,data TEXT NOT NULL,updated TEXT)");
const db={prepare(sql){let params=[];const statement={bind(...values){params=values;return statement},first(){return sqlite.prepare(sql).get(...params)},all(){return {results:sqlite.prepare(sql).all(...params)}}};return statement}};
const insert=(id,owner,kind,data)=>sqlite.prepare('INSERT INTO records (id,owner,kind,data,updated) VALUES (?,?,?,?,?)').run(id,owner,kind,JSON.stringify(data),'2026-01-01T00:00:00.000Z');
const scope='maintenance-department';
const aircraft=[
  {id:'ac-1',model:'A320',type:'A320-200',name:'JY-A1'},
  {id:'ac-2',model:'A320',type:'A320-200',name:'JY-A2'},
  {id:'ac-3',model:'B737',type:'B737-800',name:'JY-B1'},
];
for(const plane of aircraft)insert(plane.id,scope,'aircraft',{name:plane.name,model:plane.model,type:plane.type,status:'active'});
for(let index=1;index<=6;index++)insert(`task-${index}`,scope,'task',{name:`TASK-${index}`,reference:`REF-${index}`,aircraftId:index<=3?'ac-1':index<=5?'ac-2':'ac-3',status:index%2?'open':'closed'});
insert('field-1',scope,'field',{key:'shop',label:'الورشة',status:'active'});
insert('field-2',scope,'field',{key:'bay',label:'الحظيرة',status:'inactive'});
insert('ac-x','another-workspace','aircraft',{name:'JY-X1',model:'A320',type:'A320-200'});
insert('task-x','another-workspace','task',{name:'TASK-X',aircraftId:'ac-x'});

const url=query=>new URL('https://local/api/data?view=records&'+query);
const all=await pagedRecords(db,scope,url('limit=4'),{mode:'all'});
eq(all.paging.total,11);
eq(all.records.length,4);
eq(all.paging.pages,3);
eq(all.paging.hasMore,true);
eq(all.paging.scope,'workspace');
ok(all.records.every(row=>row.id!=='ac-x'&&row.id!=='task-x'));

const secondPage=await pagedRecords(db,scope,url('limit=4&page=2'),{mode:'all'});
eq(secondPage.records.length,4);
ok(!secondPage.records.some(row=>all.records.some(first=>first.id===row.id)));
const lastPage=await pagedRecords(db,scope,url('limit=4&page=3'),{mode:'all'});
eq(lastPage.records.length,3);
eq(lastPage.paging.hasMore,false);

const tasks=await pagedRecords(db,scope,url('kind=task&limit=50'),{mode:'all'});
eq(tasks.paging.total,6);
ok(tasks.records.every(row=>row.kind==='task'));

const search=await pagedRecords(db,scope,url('q=TASK-5'),{mode:'all'});
eq(search.paging.total,1);
eq(search.records[0].id,'task-5');
const byReference=await pagedRecords(db,scope,url('q=REF-2'),{mode:'all'});
eq(byReference.paging.total,1);

const closed=await pagedRecords(db,scope,url('kind=task&status=closed'),{mode:'all'});
eq(closed.paging.total,3);
const filteredSearch=await pagedRecords(db,scope,url('kind=task&status=open&q=TASK'),{mode:'all'});
eq(filteredSearch.paging.total,3);

// Aircraft scope must be enforced inside the query: total, pages and rows agree, and
// no row outside the restricted aircraft set is transferred.
const restricted={mode:'restricted',aircraftIds:['ac-1'],models:[]};
const scoped=await pagedRecords(db,scope,url('limit=50'),restricted);
eq(scoped.paging.scope,'restricted');
eq(scoped.paging.total,6); // ac-1, three tasks, two fields
const scopedIds=new Set(scoped.records.map(row=>row.id));
eq([...scopedIds].sort(),['ac-1','field-1','field-2','task-1','task-2','task-3']);
eq((await pagedRecords(db,scope,url('kind=task'),restricted)).paging.total,3);
eq((await pagedRecords(db,scope,url('kind=aircraft'),restricted)).paging.total,1);
const emptyScope=await pagedRecords(db,scope,url(''),{mode:'restricted',aircraftIds:[],models:[]});
eq(emptyScope.paging.total,0);
eq(emptyScope.paging.pages,0);

// Bounds: page and limit are clamped instead of trusting the query string.
const clamped=await pagedRecords(db,scope,url('page=0&limit=9999'),{mode:'all'});
eq(clamped.paging.page,1);
eq(clamped.paging.limit,200);
const garbage=await pagedRecords(db,scope,url('kind=unknown&page=abc&limit=abc'),{mode:'all'});
eq(garbage.paging.kind,'all');
eq(garbage.paging.page,1);
eq(garbage.paging.limit,50);

// ---- write payloads -------------------------------------------------------------
const jsonRequest=(value,headers={})=>new Request('https://local/api/data',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:typeof value==='string'?value:JSON.stringify(value)});
const rejection=async(request,schema,substring,maxBytes)=>{
  await assert.rejects(()=>readJson(request,schema,maxBytes),error=>{
    ok(error instanceof PayloadError);
    eq(error.status,400);
    ok(error.message.includes(substring));
    return true;
  });
  return true;
};

const accepted=await readJson(jsonRequest({kind:'aircraft',id:'ac-9',action:'activateAircraft',data:{name:'JY-NEW',hours:12},unrelated:true}),recordWriteSchema);
eq(accepted.kind,'aircraft');
eq(accepted.data.name,'JY-NEW');
eq(accepted.unrelated,true);

await rejection(jsonRequest({kind:'component',data:{}}),recordWriteSchema,'kind');
await rejection(jsonRequest({kind:'task'}),recordWriteSchema,'data');
await rejection(jsonRequest({kind:'task',data:['not','an','object']}),recordWriteSchema,'data');
await rejection(jsonRequest({kind:'task',data:{name:'x'.repeat(20001)}}),recordWriteSchema,'data');
await rejection(jsonRequest('{not json'),recordWriteSchema,'JSON');
await assert.rejects(()=>readJson(jsonRequest({kind:'task',data:{}}),recordWriteSchema,8),error=>{eq(error.status,413);return true});checks++;

const teamAccepted=await readJson(jsonRequest({action:'create',email:'planner@example.test',name:'مخطط',role:'planner',password:'a'.repeat(12),confirm:'a'.repeat(12)}),teamWriteSchema,16384);
eq(teamAccepted.action,'create');
await rejection(jsonRequest({action:'delete'}),teamWriteSchema,'action');
await rejection(jsonRequest({role:'planner',state:'archived'}),teamWriteSchema,'state');
await rejection(jsonRequest({role:'planner',email:12345}),teamWriteSchema,'email');

// The approval, settings, notification and company envelopes are validated the same
// way: a complete body still passes (unknown fields included) and only structural
// violations are refused.
const workflowAccepted=await readJson(jsonRequest({id:'task-1',action:'return',expectedRevision:'rev-1',expectedAircraftRevision:'rev-plane',reason:'دليل ناقص',note:'حقل إضافي'}),workflowWriteSchema);
eq(workflowAccepted.action,'return');
eq(workflowAccepted.note,'حقل إضافي');
await rejection(jsonRequest({id:'task-1',action:'delete',expectedRevision:'rev-1'}),workflowWriteSchema,'action');
// A missing id or revision must reach the route so it keeps answering 404/409 with
// the recovery prompt clients depend on; the schema only rejects wrong types.
const missingRevision=await readJson(jsonRequest({id:'task-1',action:'submit'}),workflowWriteSchema);
eq(missingRevision.expectedRevision,undefined);
const missingId=await readJson(jsonRequest({action:'submit',expectedRevision:'rev-1'}),workflowWriteSchema);
eq(missingId.id,undefined);

const settingsAccepted=await readJson(jsonRequest({kind:'layout',code:'board',data:{columns:['a']},preview:true,previousId:null}),settingsWriteSchema);
eq(settingsAccepted.kind,'layout');
eq(settingsAccepted.previousId,null);
await rejection(jsonRequest({kind:'layout',preview:'yes'}),settingsWriteSchema,'preview');
await rejection(jsonRequest({kind:7}),settingsWriteSchema,'kind');

const notificationAccepted=await readJson(jsonRequest({action:'acknowledge',id:'incident-1',reason:'متابعة'}),notificationWriteSchema);
eq(notificationAccepted.id,'incident-1');
await rejection(jsonRequest({action:'dismiss',id:'incident-1'}),notificationWriteSchema,'action');

const companyAccepted=await readJson(jsonRequest({data:{companyName:'SYN Airline'},expectedVersion:null}),companyWriteSchema);
eq(companyAccepted.expectedVersion,null);
await rejection(jsonRequest({data:{companyName:'SYN Airline'},expectedVersion:{id:'x'}}),companyWriteSchema,'expectedVersion');
await rejection(jsonRequest({expectedVersion:null}),companyWriteSchema,'data');

console.log(`PASS: ${checks} pagination and write-payload checks (SQL paging with aircraft scope, filters, clamping, zod envelope rejection).`);

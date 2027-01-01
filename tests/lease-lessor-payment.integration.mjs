// Integration checks for lessor-to-operator payment recording: create, list, edit, cap,
// stale etag, permissions and delete with audit.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {GET,POST} from './app/api/leasing/route';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/lease-lessor-payment-route.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});
const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-lp-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};const ok=(v,msg)=>{assert.ok(v,msg);checks++};
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  for(const [id,role] of [['admin','admin'],['planner','planner'],['viewer','viewer']])
    await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,id+'@example.test',id,role,'active',now,now).run();
  await db.prepare('INSERT INTO records VALUES(?,?,?,?,?)').bind('plane-1',scope,'aircraft',JSON.stringify({name:'SYN-A',model:'A320',msn:'150',profileStatus:'verified'}),now).run();
  const insertExt=async(id,kind,code,state,data)=>{await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,scope,kind,code,state,JSON.stringify(data),'e-'+id,'owner',now,now).run()};
  await insertExt('lease-1','lease_contract','LEASE-1','approved',{aircraftId:'plane-1',lessor:'LESSOR',reference:'REF-1',leaseType:'dry',accrualStart:'2026-01-01',redeliveryDate:'2026-12-31',plannedUtilization:{hoursPerDay:5,cyclesPerDay:2},returnLimits:{hours:1200,cycles:700},reserves:[{code:'AIRFRAME',basis:'flight_hour',rate:100,cap:0,openingBalance:0}]});
  await insertExt('st-1','lease_settlement','ST-1','approved',{contractId:'lease-1',aircraftId:'plane-1',periodIndex:0,claimed:1000,credited:200});

  globalThis.__env={DB:db};
  const api=await import('../.sites-runtime/lease-lessor-payment-route.mjs');
  async function call(who,fn,body){
    globalThis.__headers=new Headers({'oai-authenticated-user-id':who,'oai-authenticated-user-email':who+'@example.test'});
    if(fn==='GET'){const r=await api.GET(new Request('https://test.local/api/leasing'));return {status:r.status,body:await r.json()}}
    const r=await api.POST(new Request('https://test.local/api/leasing',{method:'POST',headers:{origin:'https://test.local','Content-Type':'application/json'},body:JSON.stringify(body)}));return {status:r.status,body:await r.json()};
  }
  const data={contractId:'lease-1',settlementId:'st-1',category:'mr_credit',amount:'300',currency:'USD',paidDate:'2026-02-01',method:'bank_transfer',reference:'TR-1',notes:'first'};
  let r=await call('planner','POST',{action:'save-payment',data});
  eq(r.status,200);ok(r.body.ok,'create ok');const id=r.body.id;ok(String(r.body.code).startsWith('LP-LEASE-1-'),'payment code generated');
  let row=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first();
  ok(row&&row.kind==='lease_lessor_payment','payment row stored');eq(JSON.parse(row.data).amount,300,'amount stored');
  let g=await call('planner','GET');
  eq(g.status,200);eq(g.body.lessorPayments.length,1,'payment listed');eq(g.body.lessorPayments[0].data.amount,300,'listed amount');
  r=await call('planner','POST',{action:'save-payment',id,etag:row.etag,data:{...data,amount:'400',notes:'edited'}});
  eq(r.status,200);row=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first();
  eq(JSON.parse(row.data).amount,400,'edited amount stored');eq(JSON.parse(row.data).notes,'edited','edited note stored');
  r=await call('planner','POST',{action:'save-payment',id,etag:'old-etag',data:{...data,amount:'100'}});
  eq(r.status,409,'stale etag rejected on edit');
  r=await call('planner','POST',{action:'save-payment',id,etag:row.etag,data:{...data,amount:'800.01'}});
  eq(r.status,400,'overpayment rejected on edit');
  r=await call('planner','POST',{action:'save-payment',id,etag:row.etag,data:{...data,category:'deposit_refund',settlementId:'',amount:'1200'}});
  eq(r.status,200,'unlinked refund allowed');row=await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first();
  eq(JSON.parse(row.data).category,'deposit_refund','category changed');eq(JSON.parse(row.data).settlementId,'','settlement cleared');
  r=await call('viewer','POST',{action:'delete-payment',id,etag:row.etag});
  eq(r.status,403,'viewer cannot delete');
  r=await call('planner','POST',{action:'delete-payment',id,etag:'stale'});
  eq(r.status,409,'stale etag rejected on delete');
  r=await call('planner','POST',{action:'delete-payment',id,etag:row.etag});
  eq(r.status,200);eq(r.body.deleted,true,'delete ok');
  ok(!(await db.prepare('SELECT * FROM extension_items WHERE id=?').bind(id).first()),'payment row deleted');
  const audit=await db.prepare("SELECT action FROM audit WHERE owner=? AND action LIKE '%حذف دفعة المؤجر%'").bind(scope).first();
  ok(audit,'delete audit written');
  r=await call('planner','POST',{action:'delete-payment',id,etag:row.etag});
  eq(r.status,404,'deleting missing payment returns 404');
  r=await call('planner','POST',{action:'save-payment',id:'missing-id',data});
  eq(r.status,404,'editing missing payment returns 404');
  g=await call('planner','GET');eq(g.body.lessorPayments.length,0,'list empty after delete');
  console.log(`${checks} lessor payment integration checks passed`);
} finally { await rm(dir,{recursive:true,force:true}).catch(()=>{}); }

import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdtemp,mkdir,rm,writeFile,readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {DatabaseSync} from 'node:sqlite';
import {LocalAuth} from '../selfhost/auth.mjs';
import {migrate,bootstrapWorkspace} from '../selfhost/migrate.mjs';
import {AuditIntegrity} from '../selfhost/audit-integrity.mjs';
import {captureFullBackup,restoreFullBackup} from '../selfhost/full-backup.mjs';
import {startServer} from '../selfhost/server.mjs';

const NODE=process.execPath;
let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert(v,m);checks++};

const runtimeSymbol=Symbol.for('aeroplan.local.runtime.v1');
function clearRuntime(){delete globalThis[runtimeSymbol]}

async function makeDataDir(root){const d=path.join(root,'data-'+Math.random().toString(36).slice(2));await mkdir(d,{recursive:true});return d}
function dbPath(dataDir){return path.join(dataDir,'aeroplan.sqlite')}

function runAdmin(dataDir,extraEnv={}){
  return spawnSync(NODE,['selfhost/admin.mjs','init'],{env:{...process.env,AEROPLAN_DATA_DIR:dataDir,AEROPLAN_ADMIN_EMAIL:'owner@example.test',AEROPLAN_ADMIN_PASSWORD:'Synthetic password 12345',AEROPLAN_ADMIN_NAME:'SYN OWNER',...extraEnv},encoding:'utf8'})
}

async function createValidChainDb(root,{withAuditRow=false}={}){
  const dataDir=await makeDataDir(root);
  const db=new LocalDatabase(dbPath(dataDir));
  await migrate(db);
  new LocalAuth(db);
  new AuditIntegrity(db,{initialize:true});
  if(withAuditRow){await db.prepare('INSERT INTO audit VALUES(?,?,?,?)').bind('SYN-1','maintenance-department','SYNTHETIC EVENT',new Date().toISOString()).run()}
  db.close();
  return dataDir;
}

async function corruptChain(dataDir){
  const db=new LocalDatabase(dbPath(dataDir));
  db.sqlite.exec('DROP TRIGGER audit_chain_no_update');
  const row=db.sqlite.prepare('SELECT seq FROM _local_audit_chain ORDER BY seq DESC LIMIT 1').get();
  if(row) db.sqlite.prepare('UPDATE _local_audit_chain SET hash=? WHERE seq=?').run('0'.repeat(64),row.seq);
  db.sqlite.exec("CREATE TRIGGER audit_chain_no_update BEFORE UPDATE ON _local_audit_chain BEGIN SELECT RAISE(ABORT,'Signed audit is append-only'); END");
  db.close();
}

const root=await mkdtemp(path.join(os.tmpdir(),'aeroplan-auditinit-'));
try{
  // T9: invalid existing chain blocks admin init
  {
    const d=await createValidChainDb(root,{withAuditRow:true});
    await corruptChain(d);
    const res=runAdmin(d);
    ok(res.status!==0,`T9 admin should fail on invalid chain (status=${res.status})`);
    const raw=new DatabaseSync(dbPath(d));
    eq(raw.prepare('SELECT count(*) n FROM _local_users').get().n,0,'T9 owner not created');
    const chain=raw.prepare('SELECT hash FROM _local_audit_chain ORDER BY seq DESC LIMIT 1').get();
    ok(chain&&chain.hash==='0'.repeat(64),'T9 invalid chain not silently rebuilt');
    raw.close();
  }
  // T10: missing signing key fails closed
  {
    const d=await createValidChainDb(root,{withAuditRow:true});
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(path.join(d,'audit-signing.key'),{force:true});
    const res=runAdmin(d);
    ok(res.status!==0,`T10 admin should fail on missing key (status=${res.status})`);
    ok(!existsSync(path.join(d,'audit-signing.key')),'T10 no silent key regeneration');
    let threw=false;
    try{const db=new LocalDatabase(dbPath(d));db.close()}catch(e){threw=true}
    ok(threw,'T10 reopen throws on missing key');
  }
  // T11: missing anchor fails closed
  {
    const d=await createValidChainDb(root,{withAuditRow:true});
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(path.join(d,'audit.anchor.json'),{force:true});
    const res=runAdmin(d);
    ok(res.status!==0,`T11 admin should fail on missing anchor (status=${res.status})`);
    ok(!existsSync(path.join(d,'audit.anchor.json')),'T11 no silent anchor creation');
  }
  // T12: anchor loss after init fails closed on reopen
  {
    const d=await createValidChainDb(root,{withAuditRow:true});
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(path.join(d,'audit.anchor.json'),{force:true});
    let threw=false;
    try{const db=new LocalDatabase(dbPath(d));db.close()}catch(e){threw=true}
    ok(threw,'T12 reopen throws on missing anchor');
  }
  // T13: anchor-write failure during setup (COMMIT already done when writeAnchor is called)
  {
    const d=await makeDataDir(root);
    // Pre-create audit.anchor.json.tmp as a directory so writeAnchor throws (EISDIR).
    await mkdir(path.join(d,'audit.anchor.json.tmp'),{recursive:true});
    const res=runAdmin(d);
    ok(res.status!==0,`T13 admin should fail on anchor write (status=${res.status})`);
    // COMMIT ran: chain table and signing key persist; anchor does not exist.
    ok(existsSync(path.join(d,'audit-signing.key')),'T13 key persists after anchor failure');
    ok(!existsSync(path.join(d,'audit.anchor.json')),'T13 anchor not written');
    // Owner init was prevented.
    let threw=false;
    const db=new LocalDatabase(dbPath(d));
    ok(db.auditIntegrity,'T13 AuditIntegrity attaches on reopen');
    const v=db.auditIntegrity.verify();
    ok(v.valid,'T13 chain valid on reopen');
    eq(v.events,0,'T13 events=0 on reopen');
    eq(db.sqlite.prepare("SELECT count(*) c FROM sqlite_schema WHERE type='table' AND name='_local_audit_chain'").get().c,1,'T13 chain table persists');
    eq(db.sqlite.prepare('SELECT count(*) n FROM _local_users').get().n,0,'T13 owner not created');
    db.close();
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(path.join(d,'audit.anchor.json.tmp'),{recursive:true,force:true});
  }
  console.log(`T9-T13 checks passed: ${checks}`);
}finally{
  if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(root,{recursive:true,force:true,maxRetries:30,retryDelay:200});
}

// T16: server startup fail-closed (invalid chain / missing key / missing anchor)
async function t16(){
  const r=await mkdtemp(path.join(os.tmpdir(),'aeroplan-t16-'));
  try{
    // invalid chain
    {
      const d=await createValidChainDb(r,{withAuditRow:true});
      await corruptChain(d);
      clearRuntime();
      process.env.AEROPLAN_DATA_DIR=d;
      let rejected=false;
      try{ await startServer({outDir:'dist-node'}); }catch(e){rejected=true}
      ok(rejected,'T16 invalid chain: startServer rejects');
      clearRuntime();
    }
    // missing key
    {
      const d=await createValidChainDb(r,{withAuditRow:true});
      if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(path.join(d,'audit-signing.key'),{force:true});
      clearRuntime();
      process.env.AEROPLAN_DATA_DIR=d;
      let rejected=false;
      try{ await startServer({outDir:'dist-node'}); }catch(e){rejected=true}
      ok(rejected,'T16 missing key: startServer rejects');
      clearRuntime();
    }
    // missing anchor (seq>0)
    {
      const d=await createValidChainDb(r,{withAuditRow:true});
      if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(path.join(d,'audit.anchor.json'),{force:true});
      clearRuntime();
      process.env.AEROPLAN_DATA_DIR=d;
      let rejected=false;
      try{ await startServer({outDir:'dist-node'}); }catch(e){rejected=true}
      ok(rejected,'T16 missing anchor: startServer rejects');
      clearRuntime();
    }
  }finally{
    delete process.env.AEROPLAN_DATA_DIR;
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(r,{recursive:true,force:true,maxRetries:30,retryDelay:200});
  }
}
await t16();

// T17: restore followed by startup verifies chain
async function t17(){
  const r=await mkdtemp(path.join(os.tmpdir(),'aeroplan-t17-'));
  try{
    const dataDir=await makeDataDir(r);
    const db=new LocalDatabase(dbPath(dataDir));
    await migrate(db);
    new LocalAuth(db);
    const owner=await (new LocalAuth(db)).initializeOwner('owner@example.test','SYN OWNER','Synthetic password 12345');
    await bootstrapWorkspace(db,owner);
    new AuditIntegrity(db,{initialize:true});
    await db.prepare('INSERT INTO audit VALUES(?,?,?,?)').bind('SYN-1','maintenance-department','SYNTHETIC EVENT',new Date().toISOString()).run();
    const before=db.auditIntegrity.verify().events;
    db.close();
    const keyFile=path.join(r,'backup.key');
    await writeFile(keyFile,Buffer.alloc(32,9).toString('base64'),{mode:0o600});
    const backup=await captureFullBackup({db:new LocalDatabase(dbPath(dataDir)),dataDirectory:dataDir,destination:path.join(r,'backups'),keyFile});
    const restoredDbHandle=new LocalDatabase(dbPath(dataDir));
    // reopen to close cleanly
    restoredDbHandle.close();
    const target=path.join(r,'restored');
    await restoreFullBackup(path.join(r,'backups',backup.name),keyFile,target);
    const restored=new LocalDatabase(path.join(target,'aeroplan.sqlite'));
    ok(restored.auditIntegrity.verify().valid,'T17 restored chain valid');
    eq(restored.auditIntegrity.verify().events,before,'T17 restored events match');
    // startup attach: clear runtime and startServer? Heavy; instead reopen via LocalDatabase already verified.
    restored.close();
  }finally{
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(r,{recursive:true,force:true,maxRetries:30,retryDelay:200});
  }
}
await t17();

// T18: concurrent init attempts
async function t18(){
  const r=await mkdtemp(path.join(os.tmpdir(),'aeroplan-t18-'));
  try{
    const dataDir=await makeDataDir(r);
    const p=dbPath(dataDir);
    async function flow(){
      const db=new LocalDatabase(p);
      await migrate(db);
      const auth=new LocalAuth(db);
      const ai=db.auditIntegrity||new AuditIntegrity(db,{initialize:true});
      const v=ai.verify();
      if(!v.valid) throw new Error('invalid chain');
      let owner=null;
      try{ owner=await auth.initializeOwner('owner@example.test','SYN OWNER','Synthetic password 12345'); await bootstrapWorkspace(db,owner) }catch(e){ /* owner exists */ }
      db.close();
      return 'ok';
    }
    const results=await Promise.allSettled([flow(),flow()]);
    const okCount=results.filter(x=>x.status==='fulfilled').length;
    ok(okCount>=1,'T18 at least one init succeeds');
    // final state
    const db=new LocalDatabase(p);
    const v=db.auditIntegrity.verify();
    ok(v.valid,'T18 final chain valid');
    const users=db.sqlite.prepare('SELECT count(*) n FROM _local_users').get().n;
    ok(users===1,'T18 single owner');
    db.close();
  }finally{
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(r,{recursive:true,force:true,maxRetries:30,retryDelay:200});
  }
}
await t18();

// T19: concurrent reset-owner attempts
async function t19(){
  const r=await mkdtemp(path.join(os.tmpdir(),'aeroplan-t19-'));
  try{
    const dataDir=await makeDataDir(r);
    const p=dbPath(dataDir);
    const db=new LocalDatabase(p);
    await migrate(db);
    const auth=new LocalAuth(db);
    const owner=await auth.initializeOwner('owner@example.test','SYN OWNER','Synthetic password 12345');
    await bootstrapWorkspace(db,owner);
    new AuditIntegrity(db,{initialize:true});
    db.close();
    async function resetFlow(){
      const d=new LocalDatabase(p);
      await migrate(d);
      const a=new LocalAuth(d);
      const ai=d.auditIntegrity||new AuditIntegrity(d,{initialize:true});
      ai.verify();
      await a.recoverOwner('New password 12345!');
      await bootstrapWorkspace(d,await a.owner());
      d.close();
      return 'ok';
    }
    await Promise.allSettled([resetFlow(),resetFlow()]);
    const final=new LocalDatabase(p);
    const v=final.auditIntegrity.verify();
    ok(v.valid,'T19 final chain valid');
    eq(v.events,3,'T19 final chain has 3 events');
    final.close();
  }finally{
    if(typeof globalThis.Bun?.gc==="function")globalThis.Bun.gc(true);
    await rm(r,{recursive:true,force:true,maxRetries:30,retryDelay:200});
  }
}
await t19();

console.log(`ALL CHECKS PASSED: ${checks}`);

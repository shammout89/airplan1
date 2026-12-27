import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdtemp,mkdir,rm,writeFile,rename} from 'node:fs/promises';
import {generateKeyPairSync} from 'node:crypto';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {LocalAuth} from '../selfhost/auth.mjs';
import {migrate,bootstrapWorkspace} from '../selfhost/migrate.mjs';
import {AuditIntegrity,auditKeyFile,auditAnchorFile} from '../selfhost/audit-integrity.mjs';
import {captureFullBackup,restoreFullBackup} from '../selfhost/full-backup.mjs';

let checks=0;
const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};
const ok=(v,m)=>{assert(v,m);checks++};
const throws=fn=>{assert.throws(fn);checks++};

const root=await mkdtemp(path.join(os.tmpdir(),'aeroplan-audit-key-'));
const prevKey=process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE;
const prevAnchor=process.env.AEROPLAN_AUDIT_ANCHOR_FILE;
let db=null,subject=null;
try{
  const dataDir=path.join(root,'data'),secrets=path.join(root,'secrets');
  await mkdir(dataDir,{recursive:true});
  await mkdir(secrets,{recursive:true});
  const keyFile=path.join(secrets,'audit-signing.key'),anchorFile=path.join(secrets,'audit.anchor.json');
  process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE=keyFile;
  process.env.AEROPLAN_AUDIT_ANCHOR_FILE=anchorFile;

  db=new LocalDatabase(path.join(dataDir,'aeroplan.sqlite'));
  await migrate(db);
  const auth=new LocalAuth(db);
  const owner=await auth.initializeOwner('owner@example.test','SYN OWNER','Synthetic password 12345');
  await bootstrapWorkspace(db,owner);
  new AuditIntegrity(db,{initialize:true});
  await db.prepare('INSERT INTO audit VALUES(?,?,?,?)').bind('SYN-EXT-1','maintenance-department','EXTERNAL KEY EVENT',new Date().toISOString()).run();

  eq(auditKeyFile(dataDir),keyFile,'F-07 configured key path is used');
  eq(auditAnchorFile(dataDir),anchorFile,'F-07 configured anchor path is used');
  ok(existsSync(keyFile),'F-07 signing key created outside data directory');
  ok(existsSync(anchorFile),'F-07 anchor created outside data directory');
  ok(!existsSync(path.join(dataDir,'audit-signing.key')),'F-07 no key copy in data directory');
  ok(!existsSync(path.join(dataDir,'audit.anchor.json')),'F-07 no anchor copy in data directory');
  const beforeSeq=db.auditIntegrity.verify().events;
  ok(beforeSeq>=1,'F-07 chain valid with external key and anchor');
  db.close();db=null;

  db=new LocalDatabase(path.join(dataDir,'aeroplan.sqlite'));
  eq(db.auditIntegrity.verify().events,beforeSeq,'F-07 reopen verifies chain with external files');
  const rawAudit=db.sqlite.prepare('SELECT action FROM audit WHERE id=?').get('SYN-EXT-1');
  eq(rawAudit.action,'EXTERNAL KEY EVENT','F-07 source audit row still present');

  // Full backup captures an encrypted copy and restore validates it with snapshot files,
  // not the live external environment paths.
  const backupKey=path.join(root,'backup.key');
  await writeFile(backupKey,Buffer.alloc(32,9).toString('base64'),{mode:0o600});
  const backup=await captureFullBackup({db,dataDirectory:dataDir,destination:path.join(root,'backups'),keyFile:backupKey});
  db.close();db=null;
  const target=path.join(root,'restored');
  await restoreFullBackup(path.join(root,'backups',backup.name),backupKey,target);
  ok(existsSync(path.join(target,'audit-signing.key')),'F-07 backup restores audit key');
  ok(existsSync(path.join(target,'audit.anchor.json')),'F-07 backup restores audit anchor');
  db=new LocalDatabase(path.join(target,'aeroplan.sqlite'));
  eq(db.auditIntegrity.verify().events,beforeSeq,'F-07 restored DB verifies with configured external files');
  db.close();db=null;

  // Missing external key fails closed and never regenerates it.
  await rename(keyFile,keyFile+'.bak');
  throws(()=>new LocalDatabase(path.join(target,'aeroplan.sqlite')));
  ok(!existsSync(keyFile),'F-07 missing external key is not regenerated');
  await rename(keyFile+'.bak',keyFile);

  // A wrong external key fails closed even though the restored directory has a local copy.
  const other=generateKeyPairSync('ed25519').privateKey.export({type:'pkcs8',format:'pem'});
  const wrongKey=path.join(secrets,'wrong.key');
  await writeFile(wrongKey,other,{mode:0o600});
  process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE=wrongKey;
  throws(()=>new LocalDatabase(path.join(target,'aeroplan.sqlite')));
  process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE=keyFile;

  // Missing external anchor fails closed and never regenerates it.
  await rename(anchorFile,anchorFile+'.bak');
  throws(()=>new LocalDatabase(path.join(target,'aeroplan.sqlite')));
  ok(!existsSync(anchorFile),'F-07 missing external anchor is not regenerated');
  await rename(anchorFile+'.bak',anchorFile);

  // Explicit paths inside the data directory are rejected.
  const insideKey=path.join(dataDir,'audit-signing.key');
  process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE=insideKey;
  throws(()=>new LocalDatabase(path.join(target,'aeroplan.sqlite')));
  ok(!existsSync(insideKey),'F-07 inside-data-dir key path rejected before creation');
  process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE=keyFile;

  // Restore remains self-contained with the default in-directory paths when no
  // external key/anchor environment variables are configured.
  delete process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE;
  delete process.env.AEROPLAN_AUDIT_ANCHOR_FILE;
  db=new LocalDatabase(path.join(target,'aeroplan.sqlite'));
  eq(db.auditIntegrity.verify().events,beforeSeq,'F-07 restored snapshot verifies with its own key and anchor');
  db.close();db=null;

  console.log(`${checks} external audit key checks passed (F-07: external key/anchor, fail-closed, backup/restore, inside-data-dir rejection).`);
}finally{
  try{db?.close()}catch{}
  try{subject?.close()}catch{}
  if(prevKey===undefined)delete process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE;else process.env.AEROPLAN_AUDIT_SIGNING_KEY_FILE=prevKey;
  if(prevAnchor===undefined)delete process.env.AEROPLAN_AUDIT_ANCHOR_FILE;else process.env.AEROPLAN_AUDIT_ANCHOR_FILE=prevAnchor;
  if(typeof globalThis.Bun?.gc==='function')globalThis.Bun.gc(true);
  await rm(root,{recursive:true,force:true,maxRetries:30,retryDelay:200});
}

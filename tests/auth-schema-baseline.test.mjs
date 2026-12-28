import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,mkdir,copyFile,readdir,readFile,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {LocalAuth} from '../selfhost/auth.mjs';
import {SSOStore} from '../selfhost/sso.mjs';
import {SCIMService} from '../selfhost/scim.mjs';
import {migrate,bootstrapWorkspace} from '../selfhost/migrate.mjs';

let checks=0;
const eq=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);checks++};
const ok=(value,message)=>{assert.ok(value,message);checks++};
const reject=async(action,pattern)=>{await assert.rejects(action,pattern);checks++};

const root=await mkdtemp(path.join(os.tmpdir(),'aeroplan-auth-schema-'));
const authTables=['_local_users','_local_auth_meta','_local_sessions','_local_enrollment','_local_login_limits','_local_auth_audit','_local_mfa','_local_sso','_local_sso_state','_local_scim_tokens'];
const authIndexes=['_local_scim_tokens_hash'];
const AUTH_MIGRATION='sql:0.75.0_auth_baseline.sql';
const LEGACY_AUTH_DDL=`
 CREATE TABLE IF NOT EXISTS _local_users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password TEXT,enabled INTEGER NOT NULL DEFAULT 1,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_auth_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_enrollment(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL,created_by TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_login_limits(key TEXT PRIMARY KEY,failures INTEGER NOT NULL,window_start INTEGER NOT NULL,blocked_until INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_auth_audit(id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_mfa(user_id TEXT PRIMARY KEY,secret TEXT NOT NULL,enabled INTEGER NOT NULL DEFAULT 0,last_step INTEGER NOT NULL DEFAULT -1,pending_expires INTEGER,recovery TEXT NOT NULL DEFAULT '[]');
 CREATE TABLE IF NOT EXISTS _local_sso(id INTEGER PRIMARY KEY CHECK (id=1),enabled INTEGER NOT NULL,issuer TEXT,client_id TEXT,secret TEXT,domains TEXT NOT NULL DEFAULT '[]',default_role TEXT NOT NULL,role_map TEXT NOT NULL DEFAULT '{}',updated TEXT,updated_by TEXT);
 CREATE TABLE IF NOT EXISTS _local_sso_state(state_hash TEXT PRIMARY KEY,nonce TEXT NOT NULL,verifier TEXT NOT NULL,return_to TEXT,created INTEGER NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_scim_tokens(id TEXT PRIMARY KEY,name TEXT NOT NULL,token_hash TEXT NOT NULL UNIQUE,created_by TEXT NOT NULL,created TEXT NOT NULL,revoked TEXT,last_used TEXT);
 CREATE INDEX IF NOT EXISTS _local_scim_tokens_hash ON _local_scim_tokens(token_hash);`;
const OLDER_AUTH_DDL=LEGACY_AUTH_DDL.slice(0,LEGACY_AUTH_DDL.indexOf(' CREATE TABLE IF NOT EXISTS _local_sso('));
const open=(directory,name)=>new LocalDatabase(path.join(directory,name+'.sqlite'));
const names=(db,type)=>db.sqlite.prepare('SELECT name FROM sqlite_master WHERE type=? ORDER BY name').all(type).map(row=>row.name);
const schemaOf=(db,table)=>db.sqlite.prepare('PRAGMA table_info('+table+')').all().map(row=>({name:row.name,type:row.type,notnull:row.notnull,dflt:row.dflt_value,pk:row.pk}));
const indexNames=(db,table)=>db.sqlite.prepare('PRAGMA index_list('+table+')').all().map(row=>row.name).sort();
const authSchema=db=>Object.fromEntries(authTables.map(table=>[table,schemaOf(db,table)]));
const ledgerRow=db=>db.sqlite.prepare('SELECT name,digest FROM _local_migrations WHERE name=?').get(AUTH_MIGRATION);
async function legacyReleaseRoot(){
 const directory=path.join(root,'legacy-release');
 await mkdir(path.join(directory,'drizzle'),{recursive:true});
 await mkdir(path.join(directory,'db','migrations'),{recursive:true});
 for(const file of (await readdir('drizzle')).filter(name=>/^\d+_.+\.sql$/.test(name)))await copyFile(path.join('drizzle',file),path.join(directory,'drizzle',file));
 const oldSql=['0.73.0_triggers.sql','0.74.0_ad_compliance_history.sql'];
 for(const file of oldSql)await copyFile(path.join('db/migrations',file),path.join(directory,'db/migrations',file));
 await writeFile(path.join(directory,'db','migrations','manifest.json'),JSON.stringify({schemaVersion:1,files:oldSql}));
 return directory;
}

try{
 const manifest=JSON.parse(await readFile('db/migrations/manifest.json','utf8'));
 eq(manifest.files.includes('0.75.0_auth_baseline.sql'),true,'auth baseline is registered in the manifest');
 const laterSqlMigrations=manifest.files.length-2;
 const baselineSql=(await readFile('db/migrations/0.75.0_auth_baseline.sql','utf8')).replace(/\r\n?/g,'\n');
 const baselineDigest=createHash('sha256').update(baselineSql).digest('hex');

 // 1. A fresh database gets every auth/security table from the migration runner only.
 const fresh=open(root,'fresh');
 try{
  const applied=await migrate(fresh,process.cwd());
  ok(applied>0,'fresh migrate applies migrations');
  for(const table of authTables)ok(names(fresh,'table').includes(table),'migration creates table '+table);
  for(const index of authIndexes)ok(names(fresh,'index').includes(index),'migration creates index '+index);
  eq({...ledgerRow(fresh)},{name:AUTH_MIGRATION,digest:baselineDigest},'auth baseline is recorded with its SHA-256 digest');
  eq(await migrate(fresh,process.cwd()),0,'second migrate is a no-op');
  ok(!!fresh.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='_local_scim_tokens_hash'").get(),'SCIM token index is usable');
  const freshSchema=authSchema(fresh);

  const reference=open(root,'reference');
  try{
   reference.sqlite.exec(LEGACY_AUTH_DDL);
   eq(freshSchema,authSchema(reference),'baseline schema matches the legacy runtime DDL exactly');
   eq(indexNames(fresh,'_local_scim_tokens'),indexNames(reference,'_local_scim_tokens'),'baseline SCIM index matches the legacy runtime DDL');
  }finally{reference.close()}

  const auth=new LocalAuth(fresh);
  const password='Synthetic auth baseline 12345';
  const owner=await auth.initializeOwner('owner@example.test','SYN OWNER',password);
  await bootstrapWorkspace(fresh,owner);
  ok(!!await auth.login(owner.email,password,'127.0.0.1'),'auth flow works on migration-created tables');
  eq((await auth.mfa.state(owner.id)).enabled,false,'MFA flow works on migration-created tables');
  const sso=new SSOStore(fresh,{dataDir:path.join(root,'sso')});
  await sso.init();
  const scim=new SCIMService(fresh,{auth});
  eq(await scim.tokens(),[],'SSO and SCIM work on migration-created tables');
 }finally{fresh.close()}

 // 2. Constructors and module init do not create auth tables.
 const bare=open(root,'bare');
 try{
  new LocalAuth(bare);
  new SSOStore(bare,{dataDir:path.join(root,'bare-sso')});
  new SCIMService(bare,{});
  const existing=names(bare,'table').filter(name=>name.startsWith('_local_'));
  eq(existing,[],'constructors create no _local_ tables');
  await reject(()=>new LocalAuth(bare).owner(),/no such table/);
  await reject(()=>new SSOStore(bare,{dataDir:path.join(root,'bare-sso')}).init(),/no such table/);
 }finally{bare.close()}

 // 3. An existing legacy database with rows upgrades once and keeps its rows and schema.
 const legacyRoot=await legacyReleaseRoot();
 const upgrade=open(root,'upgrade');
 try{
  await migrate(upgrade,legacyRoot);
  upgrade.sqlite.exec(LEGACY_AUTH_DDL);
  const auth=new LocalAuth(upgrade),password='Synthetic legacy upgrade 12345';
  const owner=await auth.initializeOwner('legacy@example.test','SYN LEGACY',password);
  await bootstrapWorkspace(upgrade,owner);
  const signed=await auth.login(owner.email,password,'legacy-fixture');
  upgrade.sqlite.prepare("INSERT INTO _local_sso(id,enabled,default_role,updated,updated_by) VALUES(1,0,'viewer','2026-01-01','legacy')").run();
  upgrade.sqlite.prepare("INSERT INTO _local_scim_tokens VALUES('legacy-token','legacy',?,'legacy','2026-01-01',NULL,NULL)").run('a'.repeat(64));
  const beforeSchema=authSchema(upgrade),beforeIndexes=indexNames(upgrade,'_local_scim_tokens');
  const beforeRows=Object.fromEntries(authTables.map(table=>[table,upgrade.sqlite.prepare('SELECT * FROM '+table+' ORDER BY rowid').all()]));
  eq(ledgerRow(upgrade),undefined,'legacy database has no auth baseline ledger row');
  eq(await migrate(upgrade,process.cwd()),laterSqlMigrations,'upgrade applies the auth baseline and later pending SQL migrations');
  eq({...ledgerRow(upgrade)},{name:AUTH_MIGRATION,digest:baselineDigest},'upgrade records the auth baseline digest');
  eq(authSchema(upgrade),beforeSchema,'upgrade keeps the auth table schema unchanged');
  eq(indexNames(upgrade,'_local_scim_tokens'),beforeIndexes,'upgrade keeps the SCIM token index unchanged');
  for(const table of authTables)eq(upgrade.sqlite.prepare('SELECT * FROM '+table+' ORDER BY rowid').all(),beforeRows[table],'upgrade keeps rows in '+table);
  eq(await migrate(upgrade,process.cwd()),0,'upgrade re-run is a no-op');
  ok(!!await auth.session('aeroplan_session='+signed.token),'existing session remains valid after upgrade');
  ok(!!await auth.login(owner.email,password,'127.0.0.1'),'existing account can still log in after upgrade');
 }finally{upgrade.close()}

 // 4. An older database with only the first auth tables gets the newer SSO/SCIM tables without data loss.
 const partial=open(root,'partial');
 try{
  await migrate(partial,legacyRoot);
  partial.sqlite.exec(OLDER_AUTH_DDL);
  const auth=new LocalAuth(partial),password='Synthetic older upgrade 12345';
  const owner=await auth.initializeOwner('older@example.test','SYN OLDER',password);
  await bootstrapWorkspace(partial,owner);
  const beforeUsers=partial.sqlite.prepare('SELECT * FROM _local_users ORDER BY rowid').all();
  eq(names(partial,'table').filter(name=>['_local_sso','_local_sso_state','_local_scim_tokens'].includes(name)),[],'older database lacks SSO and SCIM tables');
  eq(await migrate(partial,process.cwd()),laterSqlMigrations,'older database applies the auth baseline and later pending SQL migrations');
  const tables=names(partial,'table');
  for(const table of ['_local_sso','_local_sso_state','_local_scim_tokens'])ok(tables.includes(table),'baseline adds missing table '+table);
  ok(names(partial,'index').includes('_local_scim_tokens_hash'),'baseline adds the missing SCIM index');
  eq(partial.sqlite.prepare('SELECT * FROM _local_users ORDER BY rowid').all(),beforeUsers,'older database keeps its user rows');
  const sso=new SSOStore(partial,{dataDir:path.join(root,'partial-sso')});
  await sso.init();
  eq(await new SCIMService(partial,{auth}).tokens(),[],'added SSO and SCIM tables are usable');
  ok(!!await auth.login(owner.email,password,'127.0.0.1'),'older database account still logs in');
 }finally{partial.close()}

 console.log(`${checks} F-09 auth schema checks passed: baseline migration, exact schema parity, constructor no-DDL, legacy and partial upgrade with data retention.`);
}finally{
 await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}

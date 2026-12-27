import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from '../selfhost/storage.mjs';
import {migrate,applySqlMigrations} from '../selfhost/migrate.mjs';

let checks=0;
const eq=(actual,expected,message)=>{assert.deepEqual(actual,expected,message);checks++};
const ok=(value,message)=>{assert.ok(value,message);checks++};
const reject=async(action,pattern)=>{await assert.rejects(action,pattern);checks++};
const root=await mkdtemp(path.join(os.tmpdir(),'aeroplan-migration-gate-'));
let fixtureCount=0;
async function fixture(name,files={}){
 const directory=path.join(root,String(++fixtureCount)+'-'+name);
 for(const [file,content] of Object.entries(files)){
  const target=path.join(directory,file);
  await mkdir(path.dirname(target),{recursive:true});
  await writeFile(target,content);
 }
 return directory;
}
function open(directory,name){return new LocalDatabase(path.join(directory,name+'.sqlite'))}
const digest=sql=>createHash('sha256').update(sql.replace(/\r\n?/g,'\n')).digest('hex');
const manifest=files=>JSON.stringify({schemaVersion:1,files});
const base={'drizzle/0000_base.sql':'CREATE TABLE base(id TEXT PRIMARY KEY);\n'};

try{
 // 1. The real project applies every declared object once, and the journal matches the files.
 const project=open(root,'project');
 try{
  const drizzleFiles=(await readdir('drizzle')).filter(name=>/^\d+_.+\.sql$/.test(name));
  const sqlFiles=(await readdir('db/migrations')).filter(name=>/^[0-9.]+_.+\.sql$/.test(name));
  const applied=await migrate(project,process.cwd());
  eq(applied,drizzleFiles.length+sqlFiles.length,'fresh database applies every migration');
  eq((await project.prepare('SELECT count(*) n FROM _local_migrations').first()).n,drizzleFiles.length+sqlFiles.length,'ledger records each migration once');
  eq(await migrate(project,process.cwd()),0,'second migrate is a no-op');
  eq(await applySqlMigrations(project,process.cwd()),0,'applySqlMigrations is a no-op after migrate');

  const declaredTriggers=[];
  for(const file of sqlFiles){
   const sql=await readFile(path.join('db/migrations',file),'utf8');
   declaredTriggers.push(...[...sql.matchAll(/CREATE\s+TRIGGER\s+(?:IF NOT EXISTS\s+)?([a-zA-Z0-9_]+)/gi)].map(match=>match[1]));
  }
  const actualTriggers=(await project.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all()).results.map(row=>row.name);
  ok(declaredTriggers.length>0,'the project has trigger migrations');
  for(const trigger of declaredTriggers)ok(actualTriggers.includes(trigger),'migration runner creates trigger '+trigger);

  const drizzleSql=(await Promise.all(drizzleFiles.map(file=>readFile(path.join('drizzle',file),'utf8')))).join('\n');
  const tableNames=[...new Set([...drizzleSql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?`?([a-z_]+)`?/g)].map(match=>match[1]))];
  const indexNames=[...new Set([...drizzleSql.matchAll(/CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?`?([a-z_]+)`?/g)].map(match=>match[1]))];
  const actualTables=(await project.prepare("SELECT name FROM sqlite_master WHERE type='table'").all()).results.map(row=>row.name);
  const actualIndexes=(await project.prepare("SELECT name FROM sqlite_master WHERE type='index'").all()).results.map(row=>row.name);
  for(const table of tableNames)ok(actualTables.includes(table),'migration runner creates table '+table);
  for(const index of indexNames)ok(actualIndexes.includes(index),'migration runner creates index '+index);

  const journal=JSON.parse(await readFile('drizzle/meta/_journal.json','utf8'));
  const sortedFiles=[...drizzleFiles].sort((left,right)=>Number(left.match(/^(\d+)_/)[1])-Number(right.match(/^(\d+)_/)[1]));
  eq(journal.entries.map(entry=>entry.tag),sortedFiles.map(file=>file.slice(0,-4)),'Drizzle journal lists every SQL migration');
  ok(journal.entries.every((entry,index)=>entry.idx===index),'Drizzle journal indexes are contiguous');
  const legacySql=await readFile('db/migrations/0.73.0_triggers.sql','utf8');
  eq((await project.prepare("SELECT digest FROM _local_migrations WHERE name='sql:0.73.0_triggers.sql'").first()).digest,digest(legacySql),'legacy SQL migration keeps the original SHA-256 digest');
 }finally{project.close()}

 // 2. Checksum changes fail before a new migration is applied.
 const checksumRoot=await fixture('checksum',{...base,'db/migrations/manifest.json':manifest([])});
 const checksumDb=open(checksumRoot,'db');
 try{
  await migrate(checksumDb,checksumRoot);
  await mkdir(path.join(checksumRoot,'db','migrations'),{recursive:true});
  await writeFile(path.join(checksumRoot,'db','migrations','manifest.json'),manifest([]));
  await writeFile(path.join(checksumRoot,'drizzle','0000_base.sql'),'CREATE TABLE base(id TEXT PRIMARY KEY, changed TEXT);\n');
  await writeFile(path.join(checksumRoot,'drizzle','0001_pending.sql'),'CREATE TABLE pending(id TEXT PRIMARY KEY);\n');
  await reject(()=>migrate(checksumDb,checksumRoot),/checksum/);
  eq(!!checksumDb.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pending'").get(),false,'pending migration waits when an earlier checksum fails');
 }finally{checksumDb.close()}

 const sqlChecksumRoot=await fixture('sql-checksum',{
  ...base,
  'db/migrations/manifest.json':manifest(['0.73.0_gate.sql']),
  'db/migrations/0.73.0_gate.sql':'CREATE TABLE gate_old(id TEXT PRIMARY KEY);\n'
 });
 const sqlChecksumDb=open(sqlChecksumRoot,'db');
 try{
  await migrate(sqlChecksumDb,sqlChecksumRoot);
  await writeFile(path.join(sqlChecksumRoot,'db','migrations','0.73.0_gate.sql'),'-- edited\nCREATE TABLE gate_old(id TEXT PRIMARY KEY);\n');
  await reject(()=>migrate(sqlChecksumDb,sqlChecksumRoot),/checksum/);
  eq((await sqlChecksumDb.prepare('SELECT count(*) n FROM _local_migrations').first()).n,2,'checksum failure leaves the ledger unchanged');
 }finally{sqlChecksumDb.close()}

 // 3. Non-trigger statements run, and a failure rolls back the whole file and its ledger row.
 const mixedRoot=await fixture('mixed',{
  ...base,
  'db/migrations/manifest.json':manifest(['0.75.0_gate.sql']),
  'db/migrations/0.75.0_gate.sql':[
   '-- This migration contains table, data and trigger statements.',
   'CREATE TABLE gate_marker(id TEXT PRIMARY KEY, value TEXT NOT NULL);',
   "INSERT INTO gate_marker VALUES('one','kept');",
   'CREATE TRIGGER trg_gate_marker',
   'BEFORE DELETE ON gate_marker',
   'FOR EACH ROW',
   'BEGIN',
   "  SELECT RAISE(ABORT, 'kept');",
   'END;',
   ''
  ].join('\n')
 });
 const mixedDb=open(mixedRoot,'db');
 try{
  eq(await migrate(mixedDb,mixedRoot),2,'Drizzle and SQL migrations apply');
  eq((await mixedDb.prepare("SELECT value FROM gate_marker WHERE id='one'").first()).value,'kept','non-trigger INSERT runs');
  ok(!!(await mixedDb.prepare("SELECT 1 FROM sqlite_master WHERE type='trigger' AND name='trg_gate_marker'").first()),'trigger SQL runs');
  ok(!!(await mixedDb.prepare("SELECT 1 FROM _local_migrations WHERE name='sql:0.75.0_gate.sql'").first()),'SQL migration is recorded');
  await reject(()=>mixedDb.prepare("DELETE FROM gate_marker WHERE id='one'").run(),/kept/);
 }finally{mixedDb.close()}

 const rollbackRoot=await fixture('rollback',{
  ...base,
  'db/migrations/manifest.json':manifest(['0.75.0_bad.sql']),
  'db/migrations/0.75.0_bad.sql':'CREATE TABLE rolled_back(id TEXT PRIMARY KEY);\nINSERT INTO missing_table VALUES(1);\n'
 });
 const rollbackDb=open(rollbackRoot,'db');
 try{
  await reject(()=>migrate(rollbackDb,rollbackRoot),/missing_table/);
  eq(!!rollbackDb.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='rolled_back'").get(),false,'failed file rolls back earlier statements');
  eq(!!rollbackDb.sqlite.prepare("SELECT 1 FROM _local_migrations WHERE name='sql:0.75.0_bad.sql'").get(),false,'failed file does not enter the ledger');
 }finally{rollbackDb.close()}

 // 4. Registration, manifest order, missing files and transaction control fail closed.
 const unlistedRoot=await fixture('unlisted',{
  ...base,
  'db/migrations/manifest.json':manifest([]),
  'db/migrations/0.75.0_unlisted.sql':'CREATE TABLE unlisted(id TEXT PRIMARY KEY);\n'
 });
 const unlistedDb=open(unlistedRoot,'db');
 try{
  await reject(()=>migrate(unlistedDb,unlistedRoot),/not listed/);
  eq(!!unlistedDb.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='base'").get(),false,'unlisted file blocks every migration');
 }finally{unlistedDb.close()}

 const missingRoot=await fixture('missing',{
  ...base,
  'db/migrations/manifest.json':manifest(['0.73.0_present.sql','0.74.0_missing.sql']),
  'db/migrations/0.73.0_present.sql':'CREATE TABLE present(id TEXT PRIMARY KEY);\n'
 });
 const missingDb=open(missingRoot,'db');
 try{
  await reject(()=>migrate(missingDb,missingRoot),/missing/);
  eq(!!missingDb.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='present'").get(),false,'missing manifest file blocks earlier files');
 }finally{missingDb.close()}

 const noManifestRoot=await fixture('no-manifest',{
  ...base,
  'db/migrations/0.75.0_unregistered.sql':'CREATE TABLE unregistered(id TEXT PRIMARY KEY);\n'
 });
 const noManifestDb=open(noManifestRoot,'db');
 try{
  await reject(()=>migrate(noManifestDb,noManifestRoot),/manifest missing/);
 }finally{noManifestDb.close()}

 const orderRoot=await fixture('manifest-order',{
  ...base,
  'db/migrations/manifest.json':manifest(['0.74.0_second.sql','0.73.0_first.sql']),
  'db/migrations/0.74.0_second.sql':'CREATE TABLE second(id TEXT PRIMARY KEY);\n',
  'db/migrations/0.73.0_first.sql':'CREATE TABLE first(id TEXT PRIMARY KEY);\n'
 });
 const orderDb=open(orderRoot,'db');
 try{
  await reject(()=>migrate(orderDb,orderRoot),/increasing version order/);
 }finally{orderDb.close()}

 const controlRoot=await fixture('control',{
  ...base,
  'db/migrations/manifest.json':manifest(['0.75.0_control.sql']),
  'db/migrations/0.75.0_control.sql':'CREATE TABLE doomed(id TEXT PRIMARY KEY);\nCOMMIT;\n'
 });
 const controlDb=open(controlRoot,'db');
 try{
  await reject(()=>migrate(controlDb,controlRoot),/forbidden/);
  eq(!!controlDb.sqlite.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='doomed'").get(),false,'transaction control is rejected before execution');
 }finally{controlDb.close()}

 // 5. Unknown ledger rows and migration order gaps fail closed.
 const unknownRoot=await fixture('unknown',{...base,'db/migrations/manifest.json':manifest([])});
 const unknownDb=open(unknownRoot,'db');
 try{
  await migrate(unknownDb,unknownRoot);
  await unknownDb.prepare("INSERT INTO _local_migrations(name,digest,applied) VALUES('9999_unknown.sql','x','now')").run();
  await reject(()=>migrate(unknownDb,unknownRoot),/not present/);
 }finally{unknownDb.close()}

 const gapRoot=await fixture('gap',{
  'drizzle/0000_first.sql':'CREATE TABLE first(id TEXT PRIMARY KEY);\n',
  'drizzle/0001_second.sql':'CREATE TABLE second(id TEXT PRIMARY KEY);\n',
  'db/migrations/manifest.json':manifest([])
 });
 const gapDb=open(gapRoot,'db');
 try{
  await migrate(gapDb,gapRoot);
  await gapDb.prepare("DELETE FROM _local_migrations WHERE name='0000_first.sql'").run();
  await reject(()=>migrate(gapDb,gapRoot),/order gap/);
 }finally{gapDb.close()}

 console.log(`${checks} migration gate checks passed: manifest loading, checksum preflight, transactional execution, rollback, fail-closed errors, trigger/table/index drift and Drizzle journal alignment.`);
}finally{
 await rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}

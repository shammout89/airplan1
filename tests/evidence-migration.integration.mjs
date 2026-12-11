import {fixtureRequest} from './reference-fixture.mjs';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {LocalDatabase,LocalBucket} from '../selfhost/storage.mjs';
import {migrate} from '../selfhost/migrate.mjs';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {migrateEvidenceToComplianceEvidence,migrateLegacyComplianceStates,classifyLegacy} from './lib/evidence-migration';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/evidence-migration-test.mjs',bundle:true,platform:'node',format:'esm',
  plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__headers}':'export const env=globalThis.__env',loader:'js'}))}}]
});

const dir=await mkdtemp(path.join(os.tmpdir(),'aeroplan-evidence-')),db=new LocalDatabase(path.join(dir,'test.sqlite')),scope='maintenance-department',now=new Date().toISOString();
let checks=0;const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};
try{
  await migrate(db);
  await db.prepare('INSERT INTO workspaces VALUES(?,?,?,?)').bind(scope,'SYNTHETIC','owner',now).run();
  await db.prepare('INSERT INTO members VALUES(?,?,?,?,?,?,?,?)').bind('owner',scope,'owner@example.test','owner','admin','active',now,now).run();

  globalThis.__env={DB:db,BUCKET:new LocalBucket(db,path.join(dir,'objects'))};

  const api=await import('../.sites-runtime/evidence-migration-test.mjs');

  // classifyLegacy pure checks (legacy arbitrary state -> Class A-D; recognized state -> X)
  eq(api.classifyLegacy({state:'',data:{status:'compliant',complianceDate:'2026-01-01'}}).cls,'A','class A: completed compliant');
  eq(api.classifyLegacy({state:'',data:{status:'in_progress',plannedDate:'2026-02-01'}}).cls,'B','class B: in progress planned');
  eq(api.classifyLegacy({state:'',data:{status:'pending'}}).cls,'C','class C: pending no date');
  eq(api.classifyLegacy({state:'',data:{status:'pending',complianceDate:'2026-01-01'}}).cls,'D','class D: conflicting pending+date');
  eq(api.classifyLegacy({state:'approved',data:{}}).cls,'X','approved stays approved (X)');

  // Seed document versions: one existing, one missing referenced.
  const key='documents/'+scope+'/ok'; await db.prepare('INSERT INTO document_versions VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind('ver-ok',scope,'doc-1','R1',key,'ok.pdf','application/pdf','10','0'.repeat(64),'SYNTHETIC','owner',now,now).run();

  // ad_compliance record with evidenceVersionId (existing) + evidenceVersionIds (one existing, one missing)
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(
    'comp-air-1',scope,'ad_compliance','ad-1|plane-1','applied',
    JSON.stringify({directiveId:'ad-1',aircraftId:'plane-1',status:'compliant',complianceDate:'2026-01-01',complianceReference:'WO-1',evidenceVersionId:'ver-ok',evidenceVersionIds:['ver-ok','ver-missing']}),'e1','owner',now,now).run();

  // component_compliance record with missing version only
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(
    'comp-comp-1',scope,'component_compliance','ad-1|c-1','draft',
    JSON.stringify({directiveId:'ad-1',componentId:'c-1',applicability:'applicable',status:'pending',evidenceVersionIds:['ver-missing2']}),'e2','owner',now,now).run();

  const legacyRes=await api.migrateLegacyComplianceStates(db,scope,'owner');
  eq(legacyRes.processed,2,'legacy: two compliance records processed');
  eq(legacyRes.updated,0,'legacy: no state change for recognized states');

  const result=await api.migrateEvidenceToComplianceEvidence(db,scope,'owner');
  eq(result.counts.complianceRecords,2,'two compliance records processed');
  eq(result.counts.distinctPairs,3,'distinct pairs: ver-ok, ver-missing, ver-missing2');
  eq(result.counts.migrated,1,'one pair migrated (ver-ok)');
  eq(result.counts.skipped,2,'two pairs skipped');
  eq(result.verification.passed,true,'verification passed');
  eq(result.cutoverSet,true,'cutover flag set');

  // compliance_evidence row exists for ver-ok
  const ce=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='compliance_evidence'").bind(scope).all()).results;
  eq(ce.length,1,'one compliance_evidence row');
  eq(JSON.parse(ce[0].data).documentVersionId,'ver-ok','correct version id');
  eq(ce[0].code,'comp-air-1:ver-ok','code format');

  // exception rows
  const ex=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_evidence_migration_exception'").bind(scope).all()).results;
  eq(ex.length,2,'two exception rows');
  const exCodes=new Set(ex.map((r)=>r.code));
  eq(exCodes.has('comp-air-1:ver-missing'),true,'exception for ver-missing');
  eq(exCodes.has('comp-comp-1:ver-missing2'),true,'exception for ver-missing2');

  // migration report (evidence migration writes one; legacy-state migration writes a separate one)
  const rep=(await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='ad_migration_report' AND code NOT LIKE 'legacy-state-%'").bind(scope).all()).results;
  eq(rep.length,1,'one evidence migration report');

  // audit summary
  const aud=(await db.prepare("SELECT * FROM audit WHERE owner=? AND action='ad.evidence.migration.skipped'").bind(scope).all()).results;
  eq(aud.length,1,'audit summary written');

  // cutover flag
  const setting=await db.prepare("SELECT data FROM settings_versions WHERE workspace_id=? AND kind='ad_migration' AND code='evidence' ORDER BY rowid DESC LIMIT 1").bind(scope).first();
  eq(JSON.parse(setting.data).evidence_migration_completed_at!=null,true,'cutover timestamp present');

  // Idempotency: re-run produces no duplicate rows
  const result2=await api.migrateEvidenceToComplianceEvidence(db,scope,'owner');
  const ce2=(await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='compliance_evidence'").bind(scope).first()).n;
  const ex2=(await db.prepare("SELECT COUNT(*) AS n FROM extension_items WHERE workspace_id=? AND kind='ad_evidence_migration_exception'").bind(scope).first()).n;
  eq(ce2,1,'no duplicate compliance_evidence on re-run');
  eq(ex2,2,'no duplicate exceptions on re-run');
  eq(result2.counts.migrated,1,'idempotent migrated count');

  console.log(`${checks} evidence migration checks passed: migration, exceptions, report, audit, cutover, idempotency, legacy state.`);
}finally{db.close();await rm(dir,{recursive:true,force:true, maxRetries:5, retryDelay:100})}
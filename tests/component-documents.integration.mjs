process.env.AEROPLAN_OWNER_EMAIL='owner@example.test';
// 0.31.0 — ملف وثيقة الإصدار المرفق لسجل المكوّن: رفع/استبدال/حذف عبر /api/component-documents
// مع قفل المسودة، تحقق الملكية عبر document_id، بصمة SHA-256، وصولاً للتنزيل عبر /api/documents?version=.
// Actual route handlers, isolated LocalDatabase + LocalBucket, real bytes — no synthetic shortcuts.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir,mkdtemp,readFile,readdir,rm} from 'node:fs/promises';
import path from 'node:path';import os from 'node:os';
import {LocalDatabase,LocalBucket} from '../selfhost/storage.mjs';
await mkdir('.sites-runtime',{recursive:true});
const exports=`export {GET as planning,POST as plan} from './app/api/planning/route';export {GET as compDocs,POST as compDocUpload,DELETE as compDocDelete} from './app/api/component-documents/route';export {GET as documents} from './app/api/documents/route';export {POST as member} from './app/api/team/route';export {GET as data} from './app/api/data/route';`;
await build({stdin:{contents:exports,resolveDir:process.cwd(),loader:'ts'},outfile:'.sites-runtime/comp-doc-test.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'test'}));b.onLoad({filter:/.*/,namespace:'test'},a=>({contents:a.path==='next/headers'?'export async function headers(){return globalThis.__testHeaders}':'export const env=globalThis.__testEnv',loader:'js'}))}}]});
const directory=await mkdtemp(path.join(os.tmpdir(),'aeroplan-comp-doc-')),ldb=new LocalDatabase(path.join(directory,'test.sqlite')),bucket=new LocalBucket(ldb,path.join(directory,'objects'));
let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++};
let api=null;
async function uploadRaw(who,componentId,etag,file,status){globalThis.__testHeaders=new Headers({'oai-authenticated-user-id':who.id,'oai-authenticated-user-email':who.email});const form=new FormData();form.set('componentId',componentId);form.set('etag',etag||'');if(file)form.set('file',file);const r=await api.compDocUpload(new Request('https://test.local/api/component-documents',{method:'POST',headers:{origin:'https://test.local'},body:form}));let j=null;try{j=await r.clone().json()}catch{}assert.equal(r.status,status,`upload: expected ${status}, got ${r.status} ${j?JSON.stringify(j):''}`);checks++;return j}
const mk=(bytes,name,type)=>new File([Buffer.from(bytes)],name,{type});
try{const db=ldb;globalThis.__testEnv={DB:db,BUCKET:bucket,SYSTEM_SERVICE_TOKEN:'synthetic-only-service-token-01234567890123456789',INSTALLATION_ID:'SYNTHETIC-INSTALLATION'};for(const f of (await readdir('drizzle')).filter(f=>f.endsWith('.sql')).sort())for(const s of (await readFile('drizzle/'+f,'utf8')).split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean))await db.prepare(s).run();
const api2=await import('../.sites-runtime/comp-doc-test.mjs');api=api2;
const owner={id:'owner',email:'owner@example.test'},planner={id:'planner',email:'planner@example.test'},reviewer={id:'reviewer',email:'reviewer@example.test'},approver={id:'approver',email:'approver@example.test'},viewer={id:'viewer',email:'viewer@example.test'};
async function call(who,fn,body,status=200,search=''){globalThis.__testHeaders=new Headers(who?{'oai-authenticated-user-id':who.id,'oai-authenticated-user-email':who.email}:{});const r=await api[fn](new Request('https://test.local/api/'+fn+search,{method:body?'POST':'GET',headers:{origin:'https://test.local','Content-Type':'application/json'},body:body?JSON.stringify(body):undefined}));const j=await r.json().catch(()=>({}));assert.equal(r.status,status,`${fn}: ${JSON.stringify(j)}`);checks++;return j}
const part=async(id)=>{const r=await db.prepare('SELECT * FROM planning_items WHERE id=?').bind(id).first();return {...r,data:JSON.parse(r.data)}};
await call(null,'compDocs',null,401,'?componentId=x');
await call(owner,'data');
for(const [p,role] of [[planner,'planner'],[reviewer,'reviewer'],[approver,'approver'],[viewer,'viewer']]){await call(owner,'member',{email:p.email,role});await call(p,'data')}
// ─── 1. حفظ مسودة مكوّن موثق بوثيقة إصدار دون ملف ──
const compData={name:'مكوّن اختبار الوثيقة',partNumber:'PN-DOC-TEST',serialNumber:'SN-DOC-TEST',ata:'72',category:'LLP',condition:'quarantine',totalHours:10,totalCycles:5,limitHours:20000,limitCycles:'',expiryDate:'',reference:'REF-DOC-TEST',location:'المستودع',notes:'',releaseDocType:'easa_form1',releaseDocNumber:'EASA-2026-99',releaseDocIssuer:'AMO-145/0124',releaseDocDate:'2026-10-01',btbConfirmed:false,installation:null};
const comp=await call(planner,'plan',{action:'save',kind:'component',data:compData});ok(comp.id,'component draft saved');
let row=await part(comp.id);
// ─── 2. GET قبل الرفع ──
let meta=await call(planner,'compDocs',null,200,'?componentId='+comp.id);eq(meta.file,null,'no file before upload');eq(meta.editable,true,'draft is editable');ok(meta.maxFileSize>0,'max size advertised');eq(meta.state,'draft','state reported');
// ─── 3. حرّاس الرفع: etag خاطئ، امتداد غير مسموح، محتوى لا يطابق الامتداد، طلب غير multipart ──
const pdfBytes=new Uint8Array(Buffer.from('%PDF-1.5\n% AeroPlan synthetic Form 1 fixture\n'));
await uploadRaw(planner,comp.id,'wrong-etag',mk(pdfBytes,'Form1-99.pdf','application/pdf'),409);
await uploadRaw(planner,comp.id,row.etag,mk(pdfBytes,'Form1-99.exe','application/pdf'),400);
await uploadRaw(planner,comp.id,row.etag,mk(Buffer.from('PLAIN TEXT NOT PDF'),'Form1-99.pdf','application/pdf'),400);
await call(planner,'compDocUpload',{componentId:comp.id,etag:row.etag},400);
// ─── 4. رفع PDF صحيح ──
const up=await uploadRaw(planner,comp.id,row.etag,mk(pdfBytes,'Form1-99.pdf','application/pdf'),200);
ok(up.ok&&up.etag&&up.file?.versionId,'upload returns etag and version id');eq(up.file.name,'Form1-99.pdf','file name preserved');
row=await part(comp.id);eq(row.data.releaseDocFileVersionId,up.file.versionId,'planning data carries the version id');eq(row.etag,up.etag,'etag rotated after upload');
const ver=await db.prepare('SELECT * FROM document_versions WHERE id=?').bind(up.file.versionId).first();
ok(ver,'document_versions row created');eq(ver.document_id,'component|'+comp.id,'document_id bound to the component');eq(ver.revision,'1','revision pinned');eq(ver.file_name,'Form1-99.pdf','row file name');eq(Number(ver.size),pdfBytes.byteLength,'row size matches bytes');eq(ver.digest,Buffer.from(await crypto.subtle.digest('SHA-256',pdfBytes)).toString('hex'),'digest matches SHA-256');
const storedObj=await bucket.get(ver.storage_key);ok(storedObj,'object stored in the bucket');eq(Buffer.from(await storedObj.arrayBuffer()).toString(),Buffer.from(pdfBytes).toString(),'stored bytes match upload');
meta=await call(planner,'compDocs',null,200,'?componentId='+comp.id);eq(meta.file?.name,'Form1-99.pdf','GET meta resolves the file');
const fleet=await call(planner,'planning',null,200);const fleetRow=fleet.components.find(c=>c.id===comp.id);ok(fleetRow,'component listed in planning GET');eq(fleetRow.docFile?.versionId,up.file.versionId,'planning GET carries docFile metadata');
// ─── 5. التنزيل عبر /api/documents?version= مع التحقق من البصمة ──
{globalThis.__testHeaders=new Headers({'oai-authenticated-user-id':planner.id,'oai-authenticated-user-email':planner.email});const r=await api.documents(new Request('https://test.local/api/documents?version='+encodeURIComponent(up.file.versionId),{headers:{origin:'https://test.local'}}));assert.equal(r.status,200,'document download OK');checks++;const bytes=new Uint8Array(await r.arrayBuffer());eq(Buffer.from(bytes).toString(),Buffer.from(pdfBytes).toString(),'downloaded bytes identical');eq(r.headers.get('Content-Type'),'application/pdf','content type pdf');eq(r.headers.get('X-Content-Type-Options'),'nosniff','nosniff header')}
// ─── 6. حفظ النموذج يحمل معرف الملف، والتحقق يرفض الملف الغائب أو التابع لسجل آخر ──
await call(planner,'plan',{action:'save',kind:'component',id:comp.id,etag:row.etag,data:{...compData,releaseDocFileVersionId:up.file.versionId}});
row=await part(comp.id);eq(row.data.releaseDocFileVersionId,up.file.versionId,'form save preserves the file version id');
const comp2=await call(planner,'plan',{action:'save',kind:'component',data:{...compData,partNumber:'PN-DOC-2',serialNumber:'SN-DOC-2',releaseDocType:'faa_8130_3',releaseDocNumber:'8130-3-77',releaseDocDate:'2026-10-02'}});
let row2=await part(comp2.id);
await call(planner,'plan',{action:'save',kind:'component',id:comp2.id,etag:row2.etag,data:{...compData,partNumber:'PN-DOC-2',serialNumber:'SN-DOC-2',releaseDocType:'faa_8130_3',releaseDocNumber:'8130-3-77',releaseDocDate:'2026-10-02',releaseDocFileVersionId:'00000000-0000-4000-8000-000000000000'}},400);
await call(planner,'plan',{action:'save',kind:'component',id:comp2.id,etag:row2.etag,data:{...compData,partNumber:'PN-DOC-2',serialNumber:'SN-DOC-2',releaseDocType:'faa_8130_3',releaseDocNumber:'8130-3-77',releaseDocDate:'2026-10-02',releaseDocFileVersionId:up.file.versionId}},400);
row2=await part(comp2.id);eq(row2.data.releaseDocFileVersionId,'','second component keeps no file after rejected saves');
// ─── 7. الاستبدال: نسخة PNG باسم مختلف تحدّث الصف نفسه وتحذف الكائن القديم ──
const pngBytes=new Uint8Array(Buffer.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]));
const oldKey=ver.storage_key;
const up2=await uploadRaw(planner,comp.id,row.etag,mk(pngBytes,'Form1-99-scan.png','image/png'),200);
eq(up2.file.versionId,up.file.versionId,'re-upload keeps the same version id');
row=await part(comp.id);eq(row.data.releaseDocFileVersionId,up2.file.versionId,'planning data still points at the version');
const ver2=await db.prepare('SELECT * FROM document_versions WHERE id=?').bind(up2.file.versionId).first();
eq(ver2.file_name,'Form1-99-scan.png','row file name updated');eq(Number(ver2.size),pngBytes.byteLength,'row size updated');
ok(await bucket.get(ver2.storage_key),'new object present');
eq(await bucket.get(oldKey),null,'old object removed after replacement');
// ─── 8. القفل: بعد الاعتماد يُرفض الرفع والحذف ولا يوجد عودة للمسودة ──
for(const [p,action] of [[planner,'submit'],[reviewer,'review'],[approver,'approve']]){const r=await part(comp.id);await call(p,'plan',{action,id:comp.id,etag:r.etag})}
row=await part(comp.id);eq(row.state,'approved','component approved');
await uploadRaw(planner,comp.id,row.etag,mk(pdfBytes,'Form1-99.pdf','application/pdf'),409);
await call(planner,'compDocDelete',{componentId:comp.id,etag:row.etag},409);
await call(planner,'plan',{action:'return',id:comp.id,etag:row.etag},409);
row=await part(comp.id);eq(row.state,'approved','still approved — file stays immutable for the audit trail');
eq(row.data.releaseDocFileVersionId,up2.file.versionId,'approved record keeps its file version id');
// ─── 9. الحذف من مسودة أخرى ينظف الصف والكائن والبيانات ويكتب التدقيق ──
const comp2File=await uploadRaw(planner,comp2.id,row2.etag,mk(pdfBytes,'8130-3-77.pdf','application/pdf'),200);
row2=await part(comp2.id);eq(row2.data.releaseDocFileVersionId,comp2File.file.versionId,'second component got its own file');
const delVer=await db.prepare('SELECT * FROM document_versions WHERE id=?').bind(comp2File.file.versionId).first();
const del=await call(planner,'compDocDelete',{componentId:comp2.id,etag:row2.etag});
ok(del.ok&&del.etag,'delete returns new etag');
row2=await part(comp2.id);eq(row2.data.releaseDocFileVersionId,'','planning data cleared after delete');
eq(await db.prepare('SELECT count(*) n FROM document_versions WHERE id=?').bind(comp2File.file.versionId).first().then(r=>r.n),0,'version row removed');
eq(await bucket.get(delVer.storage_key),null,'bucket object removed after delete');
const audits=await db.prepare("SELECT count(*) n FROM audit WHERE action LIKE '%حذف ملف وثيقة إصدار%'").first();ok(audits.n>0,'deletion audited');
const upAudits=await db.prepare("SELECT count(*) n FROM audit WHERE action LIKE '%رفع ملف وثيقة إصدار%'").first();ok(upAudits.n>=2,'both uploads audited');
meta=await call(planner,'compDocs',null,200,'?componentId='+comp2.id);eq(meta.file,null,'GET meta empty after delete');
// ─── 10. حرّاس الحذف: etag خاطئ ومعرف غير موجود ──
await call(planner,'compDocDelete',{componentId:comp2.id,etag:'stale'},409);
await call(planner,'compDocDelete',{componentId:'missing-id',etag:'x'},404);
eq(await bucket.get(oldKey),null,'first-generation object still gone');
ok(await bucket.get(ver2.storage_key),'approved component object retained (lock holds)');
}catch(e){throw e}finally{await ldb.close();await rm(directory,{recursive:true,force:true, maxRetries:5, retryDelay:100})}
console.log(`${checks} component release-document endpoint checks passed`);

import {generateKeyPairSync,createPrivateKey,createPublicKey,createHash,sign,verify} from 'node:crypto';
import {lstatSync,readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs';import path from 'node:path';
const sources={audit:{columns:['id','owner','action','created']},_local_auth_audit:{columns:['id','actor','action','target','created']}};
const hash=value=>createHash('sha256').update(value).digest('hex'),zero='0'.repeat(64),payload=(source,prefix='')=>'json_array('+sources[source].columns.map(c=>prefix+c).join(',')+')';
const digest=r=>hash(JSON.stringify([Number(r.seq),r.source,r.source_id,r.payload,r.previous_hash]));
// P1.2: every statement here runs through a small dialect port instead of the DatabaseSync
// handle. The live database supplies one from the storage adapter, and backup validation
// wraps its read-only snapshot in the same port, so this module holds no direct SQLite
// access at all. PostgreSQL replaces the port and the trigger body; the chain format,
// signatures and anchor files stay dialect-neutral.
const portOf=source=>typeof source?.auditPort==='function'?source.auditPort():source;
const DEFAULT_KEY_FILE='audit-signing.key',DEFAULT_ANCHOR_FILE='audit.anchor.json';
const configuredPath=name=>{const value=(process.env[name]||'').trim();return value?path.resolve(value):null};
const insideDirectory=(parent,file)=>{const rel=path.relative(path.resolve(parent),path.resolve(file));return rel===''||(!rel.startsWith('..')&&!path.isAbsolute(rel))};
// F-07: the signing key and anchor can be moved outside the database data directory with
// AEROPLAN_AUDIT_SIGNING_KEY_FILE and AEROPLAN_AUDIT_ANCHOR_FILE. Explicit paths inside the
// data directory are rejected so a configuration mistake cannot keep the key beside the DB.
export function auditPaths(directory){const base=path.resolve(directory),keyEnv=configuredPath('AEROPLAN_AUDIT_SIGNING_KEY_FILE'),anchorEnv=configuredPath('AEROPLAN_AUDIT_ANCHOR_FILE'),keyFile=keyEnv||path.join(base,DEFAULT_KEY_FILE),anchorFile=anchorEnv||path.join(base,DEFAULT_ANCHOR_FILE);if(keyEnv&&insideDirectory(base,keyEnv))throw Error('مفتاح توقيع التدقيق يجب أن يكون خارج مجلد البيانات');if(anchorEnv&&insideDirectory(base,anchorEnv))throw Error('مرساة التدقيق يجب أن تكون خارج مجلد البيانات');if(keyFile===anchorFile)throw Error('مسارا مفتاح التدقيق والمرساة يجب أن يكونا مختلفين');return {keyFile,anchorFile}}
export const auditKeyFile=directory=>auditPaths(directory).keyFile;
export const auditAnchorFile=directory=>auditPaths(directory).anchorFile;
function key(file,create=false){let bytes;try{const s=lstatSync(file);const modeUnsafe=process.platform!=='win32'&&(s.mode&0o077)!==0;if(!s.isFile()||s.isSymbolicLink()||modeUnsafe||s.size>8192)throw Error('ملف توقيع التدقيق غير محمي');bytes=readFileSync(file)}catch(e){if(!create||e.code!=='ENOENT')throw Error('مفتاح توقيع التدقيق غير متاح');const {privateKey}=generateKeyPairSync('ed25519');mkdirSync(path.dirname(file),{recursive:true,mode:0o700});try{writeFileSync(file,privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600,flag:'wx'})}catch(error){if(error.code!=='EEXIST')throw error}return key(file,false)}const privateKey=createPrivateKey(bytes),publicKey=createPublicKey(privateKey),publicPem=publicKey.export({type:'spki',format:'pem'}),keyId=hash(publicPem);return {privateKey,publicKey,publicPem,keyId}}
const schemaHash=port=>hash(JSON.stringify(port.all("SELECT type,name,sql FROM sqlite_schema WHERE (type='trigger' AND name LIKE 'audit_%') OR (type='table' AND name IN ('audit','_local_auth_audit','_local_audit_chain')) ORDER BY type,name")));
export function auditAnchorFromSQL(source){const port=portOf(source),row=port.get('SELECT seq,hash,signature,key_id FROM _local_audit_chain ORDER BY seq DESC LIMIT 1');return {format:'AeroPlan-audit-anchor-v1',seq:Number(row?.seq||0),hash:row?.hash||zero,signature:row?.signature||null,keyId:row?.key_id||null,schemaHash:schemaHash(port)}}
function checkAnchor(port,anchorFile,latest){let stored;try{const s=lstatSync(anchorFile);if(!s.isFile()||s.isSymbolicLink())throw Error();stored=JSON.parse(readFileSync(anchorFile,'utf8'))}catch(e){if(e.code==='ENOENT'&&latest.seq===0)return;throw Error('مرساة سجل التدقيق مفقودة أو غير صالحة')}
 if(stored.format!=='AeroPlan-audit-anchor-v1'||!Number.isSafeInteger(stored.seq)||stored.seq<0||stored.schemaHash!==latest.schemaHash)throw Error('تغير مخطط حماية سجل التدقيق');if(stored.seq>latest.seq)throw Error('كُشف اقتطاع سجل التدقيق');if(stored.seq){const row=port.get('SELECT hash,key_id FROM _local_audit_chain WHERE seq=?',stored.seq);if(!row||row.hash!==stored.hash||row.key_id!==stored.keyId)throw Error('سجل التدقيق لا يطابق المرساة المحفوظة')}
}
export function verifyAuditDirectory(directory,source,{anchor=true,keyFile,anchorFile}={}){
 const port=portOf(source),paths=auditPaths(directory),resolvedKey=keyFile?path.resolve(keyFile):paths.keyFile,resolvedAnchor=anchorFile?path.resolve(anchorFile):paths.anchorFile,keys=key(resolvedKey),rows=port.all('SELECT * FROM _local_audit_chain ORDER BY seq');let previous=zero,count=0;
 for(const row of rows){if(row.seq!==++count||!sources[row.source]||row.previous_hash!==previous||row.key_id!==keys.keyId||digest(row)!==row.hash||!verify(null,Buffer.from(row.hash,'hex'),keys.publicKey,Buffer.from(row.signature,'base64')))throw Error('فشل التحقق من سلسلة توقيع التدقيق');const actual=port.get('SELECT '+payload(row.source)+' payload FROM '+row.source+' WHERE id=?',row.source_id);if(!actual||actual.payload!==row.payload)throw Error('تغير سجل تدقيق موقع أو حُذف');previous=row.hash}
 const total=Object.keys(sources).reduce((n,t)=>n+Number(port.get('SELECT count(*) n FROM '+t).n),0);if(total!==rows.length)throw Error('توجد سجلات تدقيق غير موقعة');const end=auditAnchorFromSQL(port);if(anchor)checkAnchor(port,resolvedAnchor,end);return {valid:true,events:rows.length,anchor:{...end,keyId:keys.keyId},publicKey:keys.publicPem,checkedAt:new Date().toISOString()};
}
export function verifyAuditExport(data,trustedKeyId){if(data?.format!=='AeroPlan-audit-export-v1'||typeof data.publicKey!=='string'||!Array.isArray(data.events)||hash(data.publicKey)!==data.anchor?.keyId||trustedKeyId&&trustedKeyId!==data.anchor.keyId)throw Error('مفتاح أو صيغة تصدير التدقيق غير مطابقين');const publicKey=createPublicKey(data.publicKey);let previous=zero,count=0;for(const row of data.events){if(row.seq!==++count||row.previous_hash!==previous||row.key_id!==data.anchor.keyId||digest(row)!==row.hash||!verify(null,Buffer.from(row.hash,'hex'),publicKey,Buffer.from(row.signature,'base64')))throw Error('فشل توثيق سجل التدقيق المصدر');previous=row.hash}if(count!==data.anchor.seq||previous!==data.anchor.hash)throw Error('تصدير تدقيق ناقص');return {valid:true,events:count,keyId:data.anchor.keyId}}
export class AuditIntegrity{
 static exists(source){return !!portOf(source).get("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='_local_audit_chain'")}
 constructor(db,{initialize=false,keyFile,anchorFile}={}){
  this.db=db;this.port=portOf(db);this.directory=path.dirname(db.filename);const paths=auditPaths(this.directory);this.keyFile=keyFile?path.resolve(keyFile):paths.keyFile;this.anchorFile=anchorFile?path.resolve(anchorFile):paths.anchorFile;const existed=AuditIntegrity.exists(this.port);if(!existed&&!initialize)throw Error('سلسلة التدقيق غير مهيأة');this.keys=key(this.keyFile,!existed&&initialize);
  this.port.registerSeal((seq,source,id,text,previous)=>{const r={seq,source,source_id:id,payload:text,previous_hash:previous},value=digest(r);return JSON.stringify({hash:value,signature:sign(null,Buffer.from(value,'hex'),this.keys.privateKey).toString('base64')})});
  if(!existed)this.initialize();this.last=verifyAuditDirectory(this.directory,this.port,{keyFile:this.keyFile,anchorFile:this.anchorFile});this.verifiedSeq=this.last.events;this.verifiedHash=this.last.anchor.hash;db.auditIntegrity=this;
 }
 initialize(){const port=this.port;port.exec('BEGIN IMMEDIATE');try{
  port.exec('CREATE TABLE _local_audit_chain(seq INTEGER PRIMARY KEY,source TEXT NOT NULL,source_id TEXT NOT NULL,payload TEXT NOT NULL,previous_hash TEXT NOT NULL,hash TEXT NOT NULL,signature TEXT NOT NULL,key_id TEXT NOT NULL,UNIQUE(source,source_id))');
  const legacy=Object.keys(sources).flatMap(source=>port.all('SELECT id,created,'+payload(source)+' payload FROM '+source).map(r=>({...r,source}))).sort((a,b)=>a.created.localeCompare(b.created)||a.source.localeCompare(b.source)||a.id.localeCompare(b.id));
  let previous=zero,seq=0;for(const row of legacy){const r={seq:++seq,source:row.source,source_id:row.id,payload:row.payload,previous_hash:previous},value=digest(r),signature=sign(null,Buffer.from(value,'hex'),this.keys.privateKey).toString('base64');port.run('INSERT INTO _local_audit_chain VALUES(?,?,?,?,?,?,?,?)',seq,r.source,r.source_id,r.payload,previous,value,signature,this.keys.keyId);previous=value}
  for(const source of Object.keys(sources)){
   port.exec(`CREATE TRIGGER audit_seal_${source} AFTER INSERT ON ${source} BEGIN
    INSERT INTO _local_audit_chain(seq,source,source_id,payload,previous_hash,hash,signature,key_id)
    SELECT seq,'${source}',NEW.id,${payload(source,'NEW.')},previous_hash,json_extract(sealed,'$.hash'),json_extract(sealed,'$.signature'),'${this.keys.keyId}' FROM
    (SELECT seq,previous_hash,aeroplan_audit_seal(seq,'${source}',NEW.id,${payload(source,'NEW.')},previous_hash) sealed FROM
    (SELECT COALESCE((SELECT max(seq) FROM _local_audit_chain),0)+1 seq,COALESCE((SELECT hash FROM _local_audit_chain ORDER BY seq DESC LIMIT 1),'${zero}') previous_hash)); END;
    CREATE TRIGGER audit_no_update_${source} BEFORE UPDATE ON ${source} BEGIN SELECT RAISE(ABORT,'Audit source is append-only'); END;
    CREATE TRIGGER audit_no_delete_${source} BEFORE DELETE ON ${source} BEGIN SELECT RAISE(ABORT,'Audit source is append-only'); END;`);
  }
  port.exec("CREATE TRIGGER audit_chain_no_update BEFORE UPDATE ON _local_audit_chain BEGIN SELECT RAISE(ABORT,'Signed audit is append-only'); END;CREATE TRIGGER audit_chain_no_delete BEFORE DELETE ON _local_audit_chain BEGIN SELECT RAISE(ABORT,'Signed audit is append-only'); END;");port.exec('COMMIT');this.writeAnchor(auditAnchorFromSQL(port));
 }catch(e){if(port.inTransaction())port.exec('ROLLBACK');throw e}}
 writeAnchor(anchor){const temp=this.anchorFile+'.tmp';mkdirSync(path.dirname(this.anchorFile),{recursive:true,mode:0o700});writeFileSync(temp,JSON.stringify(anchor),{mode:0o600});renameSync(temp,this.anchorFile)}
 checkpoint(){const port=this.port;if(port.inTransaction())return;const latest=auditAnchorFromSQL(port);checkAnchor(port,this.anchorFile,latest);if(latest.seq===this.verifiedSeq&&latest.hash===this.verifiedHash)return;let previous=this.verifiedHash;const added=port.all('SELECT * FROM _local_audit_chain WHERE seq>? ORDER BY seq',this.verifiedSeq);let seq=this.verifiedSeq;for(const row of added){if(row.seq!==++seq||row.previous_hash!==previous||digest(row)!==row.hash||!verify(null,Buffer.from(row.hash,'hex'),this.keys.publicKey,Buffer.from(row.signature,'base64')))throw Error('تغيرت سلسلة التدقيق');previous=row.hash}if(seq!==latest.seq)throw Error('كُشف اقتطاع سجل التدقيق');this.writeAnchor(latest);this.verifiedSeq=latest.seq;this.verifiedHash=latest.hash;this.lastError=null}
 verify(){this.last=verifyAuditDirectory(this.directory,this.port,{keyFile:this.keyFile,anchorFile:this.anchorFile});this.lastError=null;return this.last}
 export(){const result=this.verify(),events=this.port.all('SELECT * FROM _local_audit_chain ORDER BY seq');if(events.length>100000)throw Error('تصدير التدقيق أكبر من السعة المباشرة؛ استخدم النسخة الكاملة للتحليل المعزول');return {format:'AeroPlan-audit-export-v1',...result,events}}
}

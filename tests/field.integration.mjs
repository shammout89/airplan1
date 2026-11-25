import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();const {api,db,scope,planeId,call,eq}=f;
const now=new Date().toISOString();
const keypair=async()=>{const keys=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);return {keys,jwk:await crypto.subtle.exportKey('jwk',keys.publicKey)}};
const sign=async(packet,keys)=>{const bytes=new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},keys.privateKey,new TextEncoder().encode(api.signingPayload(packet))));return api.base64urlEncode(bytes)};
const damage=(extra={})=>({zoneCode:'53-10',zoneLabel:'قاع جسم الطائرة',view:'top',x:0.2,y:0.4,damageType:'dent',dimensions:{length:40,width:20,depth:5},srm:{reference:'SRM 53-10-01',revision:'R12',allowable:50},description:'انبعاج اصطدام أرضي',discoveredAt:now,...extra});
try{
 const planner=await keypair();
 // Devices are registered by their owner, never silently trusted, and a viewer cannot enrol one.
 await call('viewer','fieldDeviceWrite',{action:'register',label:'VIEWER TABLET',publicJwk:planner.jwk},403);
 const device=await call('planner','fieldDeviceWrite',{action:'register',label:'FIELD TABLET 1',publicJwk:planner.jwk,platform:'Rugged Windows tablet'});
 eq(device.fingerprint,await api.deviceFingerprint(planner.jwk));
 eq(device.fingerprint.length,64);
 eq(device.validFrom,now.slice(0,10));
 const devices=await call('planner','fieldDevices');
 eq(devices.devices.length,1);
 eq(devices.devices[0].publicJwk,undefined);
 eq(devices.devices[0].label,'FIELD TABLET 1');
 await call('planner','fieldDeviceWrite',{action:'register',label:'PAST DEVICE',publicJwk:planner.jwk,validUntil:'2020-01-01'},400);
 const basePacket=(extra={})=>({deviceId:device.id,clientId:crypto.randomUUID(),capturedAt:now,aircraftId:planeId,type:'damage',payload:damage(),baseEntityId:'',baseRevision:'',...extra});
 // An unsigned or altered packet is refused and nothing is stored.
 const unsigned=basePacket();
 const rejected=await call('planner','fieldSync',{packets:[unsigned]});
 eq(rejected.counts.failed,1);
 eq(rejected.results[0].error.includes('توقيع'),true);
 eq((await call('planner','fieldSyncView')).reports.length,0);
 const first=basePacket();
 const applied=await call("planner","fieldSync",{packets:[{...first,signature:await sign(first,planner.keys)}]});
 eq(applied.counts.applied,1);
 eq(applied.results[0].state,'received');
 const reportId=applied.results[0].id;
 const inbox=await call('planner','fieldSyncView');
 eq(inbox.reports.length,1);
 eq(inbox.reports[0].signature.verified,true);
 eq(inbox.reports[0].deviceFingerprint,device.fingerprint);
 eq(inbox.reports[0].payload.assessment.status,'within');
 eq(inbox.reports[0].code.startsWith('FIELD-'),true);
 // A retry of the same packet is a duplicate; a re-signed different payload is a forgery.
 const duplicate=await call('planner','fieldSync',{packets:[{...first,signature:await sign(first,planner.keys)}]});
 eq(duplicate.counts.duplicate,1);
 eq((await call('planner','fieldSyncView')).reports.length,1);
 const forged=basePacket();
 const forgedSigned={...forged,signature:await sign(forged,planner.keys)};
 forgedSigned.payload={...forgedSigned.payload,dimensions:{...forgedSigned.payload.dimensions,length:99}};
 const tampered=await call('planner','fieldSync',{packets:[forgedSigned]});
 eq(tampered.counts.failed,1);
 eq((await call('planner','fieldSyncView')).reports.length,1);
 // A valid signature from another user's device is still refused: the device is bound to its owner.
 const admin=await keypair();
 const adminDevice=await call('admin','fieldDeviceWrite',{action:'register',label:'ADMIN TABLET',publicJwk:admin.jwk});
 const foreign=basePacket({deviceId:adminDevice.id});
 const foreignResult=await call('planner','fieldSync',{packets:[{...foreign,signature:await sign(foreign,admin.keys)}]});
 eq(foreignResult.counts.failed,1);
 eq(foreignResult.results[0].error.includes('مستخدم آخر'),true);
 // Revocation is immediate for later packets, and the engineer can enrol a replacement device.
 await call('planner','fieldDeviceWrite',{action:'revoke',id:device.id});
 const revokedPacket=basePacket();
 const revoked=await call('planner','fieldSync',{packets:[{...revokedPacket,signature:await sign(revokedPacket,planner.keys)}]});
 eq(revoked.counts.failed,1);
 eq(revoked.results[0].error.includes('ملغى'),true);
 const replacement=await call('planner','fieldDeviceWrite',{action:'register',label:'FIELD TABLET 2',publicJwk:planner.jwk});
 const second=basePacket({deviceId:replacement.id});
 eq((await call('planner','fieldSync',{packets:[{...second,signature:await sign(second,planner.keys)}]})).counts.applied,1);
 // The field report becomes a controlled damage finding with an SRM assessment, not a free-text note.
 const finding=await call('planner','control',{action:'save',kind:'damage_finding',data:{aircraftId:planeId,...damage(),sourceReportId:reportId,evidenceVersionIds:[f.evidence]}});
 await f.approve('control',finding.id);
 const stored=await f.row(finding.id);
 eq(stored.state,'approved');
 eq(stored.data.assessment.status,'within');
 eq(stored.data.assessment.governing,40);
 eq(stored.data.sourceReportId,reportId);
 eq(stored.data.srm.reference,'SRM 53-10-01');
 const outside=await call('planner','control',{action:'save',kind:'damage_finding',data:{aircraftId:planeId,...damage({zoneCode:'53-20',srm:{reference:'SRM 53-20-02',allowable:10}}),evidenceVersionIds:[f.evidence]}});
 await f.approve('control',outside.id);
 const exceeded=(await f.row(outside.id)).data.assessment;
 eq(exceeded.status,'exceeded');
 eq(exceeded.exceededBy,30);
 await call('viewer','control',{action:'save',kind:'damage_finding',data:{aircraftId:planeId,...damage(),evidenceVersionIds:[f.evidence]}},403);
 // Offline edits carry the server revision: a stale revision is reported as a conflict and never overwrites.
 const before=await f.row(finding.id);
 const stale=basePacket({deviceId:replacement.id,type:'damage_update',baseEntityId:finding.id,baseRevision:'11111111-1111-4111-8111-111111111111',payload:damage({srm:{reference:'SRM 53-10-01',revision:'R12',allowable:5}})});
 const staleResult=await call('planner','fieldSync',{packets:[{...stale,signature:await sign(stale,planner.keys)}]});
 eq(staleResult.counts.conflict,1);
 eq(staleResult.results[0].state,'conflict');
 eq((await f.row(finding.id)).etag,before.etag);
 const conflictReport=await db.prepare("SELECT state,data FROM extension_items WHERE id=?").bind(staleResult.results[0].id).first();
 eq(conflictReport.state,'conflict');
 eq(JSON.parse(conflictReport.data).conflict.id,finding.id);
 const fresh=basePacket({deviceId:replacement.id,type:'damage_update',baseEntityId:finding.id,baseRevision:before.etag});
 eq((await call('planner','fieldSync',{packets:[{...fresh,signature:await sign(fresh,planner.keys)}]})).counts.applied,1);
 // Visibility: a viewer sees only their own reports; technical staff see the inbox.
 eq((await call('viewer','fieldSyncView')).reports.length,0);
 eq((await call('planner','fieldSyncView')).reports.length,4);
 // Backup: field devices, reports and damage findings survive seal/validate, and a tampered assessment is rejected.
 const kinds="('damage_finding','field_device','field_report','aircraft_reference','aircraft_reference_revision','document')";
 const rows=(await db.prepare('SELECT * FROM extension_items WHERE kind IN '+kinds).all()).results;
 const planes=(await db.prepare('SELECT * FROM records').all()).results;
 const versions=(await db.prepare('SELECT * FROM document_versions').all()).results;
 const members=(await db.prepare('SELECT * FROM members').all()).results;
 const files=versions.map((v)=>({versionId:v.id,sourceKey:v.storage_key,backupKey:'backups/'+scope+'/field-test/'+v.id,digest:v.digest,size:Number(v.size)}));
 const snapshot=await api.sealSnapshot(scope,{extension_items:rows,records:planes,document_versions:versions,members},undefined,files);
 const validation=await api.validateSnapshot(snapshot,scope);
 eq(validation.valid,true);
 eq(validation.counts.extension_items,rows.length);
 const tamperedSnapshot=JSON.parse(JSON.stringify(snapshot));
 const target=tamperedSnapshot.tables.extension_items.find((r)=>r.kind==='damage_finding'&&JSON.parse(r.data).assessment.status==='within');
 const payload=JSON.parse(target.data);
 payload.assessment={status:'undetermined',governing:40,exceededBy:null};
 target.data=JSON.stringify(payload);
 const resealed=await api.sealSnapshot(scope,{extension_items:tamperedSnapshot.tables.extension_items,records:tamperedSnapshot.tables.records,document_versions:tamperedSnapshot.tables.document_versions,members:tamperedSnapshot.tables.members},tamperedSnapshot.createdAt,files);
 await assert.rejects(()=>api.validateSnapshot(resealed,scope),/تقييمها المسجل/);
 console.log(`${f.checks} field integration checks passed: device enrolment and revocation, signed packet intake, forgery and foreign-device refusal, idempotency, revision conflict, controlled damage approval and backup tamper detection.`);
}finally{await f.cleanup()}

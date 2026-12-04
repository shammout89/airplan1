import path from 'node:path';
import {LocalDatabase,LocalBucket} from './storage.mjs';
const key=Symbol.for('aeroplan.local.runtime.v1');
export function localRuntime(){if(!globalThis[key]){const directory=path.resolve(process.env.AEROPLAN_DATA_DIR||'data'),db=new LocalDatabase(path.join(directory,'aeroplan.sqlite'));globalThis[key]={directory,db,bucket:new LocalBucket(db,path.join(directory,'objects'))}}return globalThis[key]}
// P1.2: the installation id is created once at boot through the async facade and cached on
// the runtime, so the synchronous env getter never touches the SQLite handle.
export async function ensureInstallationId(){const runtime=localRuntime(),db=runtime.db;if(runtime.installationId)return runtime.installationId;await db.prepare('CREATE TABLE IF NOT EXISTS _local_auth_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL)').run();await db.prepare("INSERT OR IGNORE INTO _local_auth_meta(key,value) VALUES('installation_id',?)").bind(crypto.randomUUID()).run();const row=await db.prepare("SELECT value FROM _local_auth_meta WHERE key='installation_id'").first();runtime.installationId=row?.value;return runtime.installationId}
export const env=new Proxy({},{get(_target,name){if(name==='DB')return localRuntime().db;if(name==='BUCKET')return localRuntime().bucket;if(name==='AUTH_PROVIDER')return 'local';if(name==='LOCAL_PUBLIC_ORIGIN')return localRuntime().publicOrigin;if(name==='LOCAL_AUTH')return localRuntime().auth;if(name==='LOCAL_PASSWORD_OPERATION')return localRuntime().withPasswordOperation;if(name==='INSTALLATION_ID')return localRuntime().installationId;if(name==='BUILD_FINGERPRINT')return localRuntime().buildFingerprint;if(name==='SYSTEM_SERVICE_TOKEN')return localRuntime().serviceToken;
if(name==='WEBHOOK_SIGNING_KEY')return process.env.WEBHOOK_SIGNING_KEY;
if(name==='AUDIT_SEAL_KEY')return process.env.AUDIT_SEAL_KEY;if(name==='BACKUP_SERVICE_TOKEN')return undefined;return undefined}});

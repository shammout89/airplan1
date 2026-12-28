import {prepareTaskApproval,taskPolicyHeadGuard,taskEventWrites,taskActorGuard} from '../../../lib/task-approval-store';
import {workspaceData,selectorRecords} from '../../../lib/workspace-data';
import {pagedRecords} from '../../../lib/record-query';
import {readJson,recordWriteSchema} from '../../../lib/payload';
import {aircraftAudit} from '../../../lib/aircraft';
import {prepareAircraftRecord,prepareTaskRecord,prepareFieldRecord} from '../../../lib/record-write';
import {recoveryState,acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission,requireAircraftInScope,requireAircraftIdInScope,scopedAircraftSet} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {records,audit} from '../../../db/schema';
import {eq,desc} from 'drizzle-orm';
export const dynamic='force-dynamic';
export async function GET(req?:Request){try{const a=await access();const recovery=await recoveryState(a.scope);const url=new URL(req?.url||'https://local/api/data'),view=url.searchParams.get('view');if(view==='record'){const row=await env.DB!.prepare('SELECT * FROM records WHERE id=? AND owner=?').bind(url.searchParams.get('id'),a.scope).first() as Record<string,unknown>|null;if(!row)throw new AccessError('السجل غير موجود',404);const parsed=JSON.parse(String(row.data)) as Record<string,unknown>;if(row.kind==='aircraft')requireAircraftInScope(a,{id:String(row.id),...parsed} as never);if(row.kind==='task')await requireAircraftIdInScope(a,String(parsed.aircraftId));return Response.json({record:{...row,data:parsed}})}if(view==='selectors')return Response.json({records:await selectorRecords(env.DB!,a.scope,a.aircraftScope)});if(view==='records')return Response.json(await pagedRecords(env.DB!,a.scope,url,a.aircraftScope));const workspace=view==='workspace'?await workspaceData(env.DB!,a.scope,url,a.aircraftScope):null;let fullRecords=workspace?.records;if(!fullRecords){const allRows=(await a.db.select().from(records).where(eq(records.owner,a.scope))).map(r=>({...r,data:JSON.parse(r.data)}));const allowedPlanes=await scopedAircraftSet(a,allRows.filter(r=>r.kind==='aircraft'));fullRecords=allowedPlanes?allRows.filter(r=>r.kind==='aircraft'?allowedPlanes.has(r.id):r.kind==='task'?allowedPlanes.has(r.data.aircraftId):true):allRows;}return Response.json({...workspace,session:{authProvider:env.AUTH_PROVIDER||'chatgpt',recoveryEpoch:recovery.epoch,writeMode:recovery.mode,email:a.email,userId:a.userId,role:a.role,permissions:a.permissions,aircraftScope:a.aircraftScope,workspace:a.workspace.name,isOwner:a.isOwner},records:fullRecords,audit:a.permissions.includes('audit')?await a.db.select().from(audit).where(eq(audit.owner,a.scope)).orderBy(desc(audit.created)).limit(100):[]});}catch(e){return failure(e)}}
export async function POST(req:Request){let lease:string|null=null;try{checkOrigin(req);const a=await access();lease=await acquireWrite(a,req);const owner=a.scope;
 const body=await readJson(req,recordWriteSchema);const {kind,data}=body;if(!['aircraft','task','field'].includes(kind)||!data||JSON.stringify(data).length>20000)throw Error('بيانات غير صالحة');
 requirePermission(a,kind==='field'?'configure':kind==='aircraft'?'edit_aircraft':'edit_task');
 const db=a.db;const all=await db.select().from(records).where(eq(records.owner,owner));
 const prior=body.id?all.find(r=>r.id===body.id&&r.kind===kind):null;
 if(body.id&&!prior)throw new AccessError('السجل غير موجود',404);
 // Kind-specific preparation lives in lib/record-write.ts; the order of checks,
 // messages and status codes is the order this route applied before the extraction.
 let programGuard: Record<string,unknown>|null=null,planeGuard: Record<string,unknown>|null=null;let catalogProofs: Record<string,unknown>[]=[];let aircraftReason='';
 if(kind==='aircraft'){const prepared=await prepareAircraftRecord({a,raw:env.DB!,all,prior:prior??null,body,data});catalogProofs=prepared.catalogProofs;aircraftReason=prepared.aircraftReason}
 else if(kind==='task'){const prepared=await prepareTaskRecord({a,db,raw:env.DB!,all,prior:prior??null,data});planeGuard=prepared.planeGuard;programGuard=prepared.programGuard}
 else await prepareFieldRecord({all,prior:prior??null,data});
 const id=body.id||crypto.randomUUID();if(body.id&&!all.some(r=>r.id===id&&r.kind===kind))throw Error('السجل غير موجود');
 let taskPrepared: Record<string,unknown>|null=null;
 if(kind==='task'){taskPrepared=await prepareTaskApproval(env.DB!,a,id,data,prior?JSON.parse(prior.data):null);if(taskPrepared.unchanged)return Response.json({ok:true,unchanged:true});Object.keys(data).forEach(k=>delete data[k]);Object.assign(data,taskPrepared!.data);}
 const now=new Date().toISOString();data._revision=crypto.randomUUID();const encoded=JSON.stringify(data);const raw=env.DB!;
 const taskGuard=kind==='task'?taskPolicyHeadGuard(a.scope,taskPrepared!.policyHead as string|null):{sql:'',args:[]},actorGuard=kind==='task'?taskActorGuard(a):{sql:'',args:[]};
 const catalogGuard=catalogProofs.map(()=>" AND EXISTS(SELECT 1 FROM extension_items WHERE id=? AND workspace_id=? AND etag=? AND kind='aircraft_reference')").join('');
 const guard=taskGuard.sql+actorGuard.sql+catalogGuard+(planeGuard?' AND EXISTS(SELECT 1 FROM records WHERE id=? AND owner=? AND data=?)':'')+(programGuard?' AND EXISTS (SELECT 1 FROM program_revisions WHERE id=? AND workspace_id=? AND etag=?)':'')+(kind==='aircraft'?" AND NOT EXISTS(SELECT 1 FROM records WHERE owner=? AND kind='aircraft' AND id<>? AND (upper(trim(json_extract(data,'$.name')))=? OR (?<>'' AND json_extract(data,'$.identityKey')=?)))":'');
 const args: unknown[]=[...taskGuard.args,...actorGuard.args,...catalogProofs.flatMap(p=>[p.id,a.scope,p.etag]),...(planeGuard?[planeGuard.id,a.scope,planeGuard.data]:[]),...(programGuard?[programGuard.id,a.scope,programGuard.etag]:[])];if(kind==='aircraft')args.push(a.scope,id,data.name,data.identityKey,data.identityKey);
 const write=prior?raw.prepare('UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND data=?'+guard).bind(encoded,now,id,owner,prior.data,...args):raw.prepare('INSERT INTO records (id,owner,kind,data,updated) SELECT ?,?,?,?,? WHERE 1=1'+guard).bind(id,owner,kind,encoded,now,...args);
 const fieldHistory=kind==='field'?[raw.prepare("INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) SELECT ?,?,?,?,?,(SELECT id FROM settings_versions WHERE workspace_id=? AND kind='field' AND code=? ORDER BY rowid DESC LIMIT 1),?,? WHERE EXISTS(SELECT 1 FROM records WHERE id=? AND owner=? AND data=?)").bind(crypto.randomUUID(),a.scope,'field',data.key,encoded,a.scope,data.key,a.email,now,id,owner,encoded)]:[];
 const taskHistory=kind==='task'?taskEventWrites(raw,a,id,encoded,data,'prepared',taskPrepared!.archived?{previousApproval:taskPrepared!.archived}:{}):[];
 const result=await raw.batch([write,...fieldHistory,...taskHistory,raw.prepare('INSERT INTO audit (id,owner,action,created) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM records WHERE id=? AND owner=? AND data=?)').bind(crypto.randomUUID(),owner,a.email+' — '+(kind==='aircraft'?aircraftAudit(prior?JSON.parse(prior.data):null,data,aircraftReason):((body.id?'تعديل':'إضافة')+' — '+(data.name||data.label))),now,id,owner,encoded)]);
 if(!result[0].meta.changes)throw new AccessError('تغير السجل أو بيانات الطائرة أثناء الحفظ، أو تكررت هويتها. حدّث الصفحة',409);
 // 0.37.1 — return the record id so callers (e.g. AircraftFields auto-save-draft
 // before uploading an opening-balance document) can immediately use it without
 // an extra round-trip. Existing callers ignore this field; adding it is safe.
 return Response.json({ok:true,id});
 }catch(e){return failure(e)}finally{await releaseWrite(lease)}}

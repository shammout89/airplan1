import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../lib/domain';
import {readWriteBody} from '../../../lib/payload';
import {normalizeAircraftHistory,aircraftHistoryTypes} from '../../../lib/aircraft-history';
export const dynamic='force-dynamic';
export async function GET(){
 try{
  const a=await access(),c=await domainContext(env.DB!,a.scope,{flights:'none'});
  const rows=c.items.filter((r:any)=>r.kind==='aircraft_history').map((r:any)=>({id:r.id,code:r.code,data:r.data,etag:r.etag,created:r.created,updated:r.updated})).sort((x:any,y:any)=>String(y.data.date).localeCompare(String(x.data.date)));
  const aircraft=c.records.filter((r:any)=>r.kind==='aircraft').map((r:any)=>({id:r.id,name:r.data.name,model:r.data.model||'',msn:r.data.msn||''}));
  return Response.json({records:rows,aircraft,types:Object.entries(aircraftHistoryTypes).map(([id,label])=>({id,label}))});
 }catch(e){return failure(e)}
}
export async function POST(req:Request){let lease:string|null=null;try{
 checkOrigin(req);const a=await access();requirePermission(a,'edit_aircraft');lease=await acquireWrite(a,req);
 const db=env.DB!,b:any=await readWriteBody(req);
 const lock=await domainLock(db,a.scope),c=await domainContext(db,a.scope);
 const old=b.id?c.items.find((r:any)=>r.id===b.id&&r.kind==='aircraft_history'):null;
 if(b.id&&!old)throw Error('سجل الطائرة غير موجود');
 if(old&&b.etag&&b.etag!==old.etag)throw Error('تغير السجل؛ حدّث الصفحة');
 const valid=normalizeAircraftHistory(b.data||b,old);
 const plane=c.records.find((r:any)=>r.id===valid.aircraftId&&r.kind==='aircraft');
 if(!plane)throw Error('الطائرة غير موجودة');
 const aircraftId=valid.aircraftId;
 const {aircraftId:aid,...rest}=valid;
 const data={aircraftId:aid,...rest};
 const code=old?.code||'AH-'+aircraftId+'-'+Date.now().toString(36)+'-'+String(b.data?.eventType||'');
 const result=await commitDomain(db,a,lock,old,'aircraft_history',code,data,'active',{modified:a.userId},[],()=>[],`سجل الطائرة ${plane.data.name}: ${data.eventType} — ${data.date}`);
 return Response.json(result);
}catch(e){return failure(e)}finally{await releaseWrite(lease)}}

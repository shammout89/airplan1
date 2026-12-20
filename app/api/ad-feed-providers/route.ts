import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../lib/write-gate';
import {readWriteBody} from '../../../lib/payload';
import {adFeedKind,adFeedProviderStatus,adProvidersCode,normalizeAdFeedProvider,normalizeAdFeedProviderList} from '../../../lib/ad-publication-sync';
import {seedDefaultDirectiveAuthorities} from '../../../lib/directive-authorities';
import {saveSetting} from '../../../lib/settings';

export const dynamic='force-dynamic';

/** Read the AD publication sources. Available to technical managers (the AD screen
 * will use it for its source picker); no URL secrets are stored in a source. */
export async function GET(){
  try{
    const a=await access();
    requirePermission(a,'manage_technical');
    return Response.json({ok:true,...await adFeedProviderStatus(env.DB!,a.scope)});
  }catch(e){return failure(e)}
}

/** Add, update or delete a publication source. Configuration permission is required. */
export async function POST(req:Request){
  let lease:string|null=null;
  try{
    checkOrigin(req);
    const a=await access();
    requirePermission(a,'configure');
    const b=await readWriteBody(req,20000);
    const action=String(b.action||'');
    if(action!=='save'&&action!=='delete')throw Error('إجراء مصدر منشورات AD غير صالح');
    const db=env.DB!;
    const current=await adFeedProviderStatus(db,a.scope);
    const list=current.providers.map(p=>({id:p.id,name:p.name,authority:p.authority,url:p.url,enabled:p.enabled,intervalHours:p.intervalHours,format:p.format}));

    if(action==='delete'){
      const id=String(b.id||'');
      if(!id)throw Error('معرّف المصدر مطلوب');
      if(!list.some(p=>p.id===id))throw new AccessError('مصدر منشورات AD غير موجود',404);
      lease=await acquireWrite(a,req);
      await saveSetting(db,a,adFeedKind,adProvidersCode,{providers:list.filter(p=>p.id!==id)},b.previousId);
      return Response.json({ok:true,...await adFeedProviderStatus(db,a.scope)});
    }

    const raw=b.provider&&typeof b.provider==='object'&&!Array.isArray(b.provider)?b.provider as Record<string,unknown>:null;
    if(!raw)throw Error('بيانات المصدر مطلوبة');
    const existingId=typeof raw.id==='string'&&raw.id.trim()?raw.id.trim():'';
    const existing=existingId?list.find(p=>p.id===existingId):null;
    if(existingId&&!existing)throw new AccessError('مصدر منشورات AD غير موجود',404);
    const id=existing?existing.id:crypto.randomUUID();
    const provider=normalizeAdFeedProvider({...raw,id},id);

    if(provider.authority){
      const readAuthorities=async()=>((await db.prepare("SELECT data FROM extension_items WHERE workspace_id=? AND kind='directive_authority' AND state='active'").bind(a.scope).all()).results||[]) as {data?:unknown}[];
      let rows=await readAuthorities();
      // The authority list is seeded lazily; a workspace that never opened its
      // authority screen must still accept one of the approved default regulators.
      if(!rows.length){await seedDefaultDirectiveAuthorities(db,a.scope);rows=await readAuthorities()}
      const names=new Set(rows.map(row=>{try{return String((JSON.parse(String(row.data||'{}')) as {name?:unknown}).name||'')}catch{return ''}}));
      if(!names.has(provider.authority))throw Error('الجهة الافتراضية يجب أن تكون من الجهات المصدرة المعتمدة');
    }

    const next=existing?list.map(p=>p.id===id?provider:p):[...list,provider];
    const normalized=normalizeAdFeedProviderList({providers:next});
    lease=await acquireWrite(a,req);
    await saveSetting(db,a,adFeedKind,adProvidersCode,{providers:normalized},b.previousId);
    return Response.json({ok:true,...await adFeedProviderStatus(db,a.scope)});
  }catch(e){return failure(e)}
  finally{await releaseWrite(lease)}
}

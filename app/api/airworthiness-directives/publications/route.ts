import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {readWriteBody} from '../../../../lib/payload';
import {fetchAdPublicationCsvFeed,fetchAdPublicationFeed,fetchAdPublicationSource,fetchFederalRegisterFeed,isFederalRegisterFeedUrl,matchAdPublication,normalizeAdPublication,parseAdPublicationCsv} from '../../../../lib/ad-publications';
import {componentComplianceInserts,aircraftComplianceInserts} from '../../../../lib/component-obligations';
import {adFeedProviderStatus,adFeedStatus,findStoredAdDirective,importAdPublications,normalizeAdFeedConfig,saveLegacyAdFeed} from '../../../../lib/ad-publication-sync';

export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;state?:string;data?:{directiveNumber?:unknown;revision?:unknown}};

/** Resolve a stored AD publication source into a provenance pair. Returns null when
 * the id is missing or unknown, so provenance stays optional and backward compatible. */
async function resolveProviderProvenance(db:any,scope:string,providerId:unknown):Promise<{id:string;name:string}|null>{
  const id=typeof providerId==='string'?providerId.trim():'';
  if(!id)return null;
  try{
    const full=await adFeedProviderStatus(db,scope);
    const provider=(full?.providers||[]).find((p:any)=>p.id===id);
    if(provider)return {id:provider.id,name:provider.name};
  }catch{}
  return null;
}

const NEW_ACTIONS=['preview','import','pull-preview','pull-import','csv-preview','csv-import','fetch-publication','feed-config','feed-save'];

export async function POST(req:Request){
  let lease:string|null=null;
  try{
    checkOrigin(req);
    const a=await access();requirePermission(a,'manage_technical');
    const b= await readWriteBody(req);
    const action=String(b.action||'');
    if(!NEW_ACTIONS.includes(action))throw Error('إجراء منشور AD غير صالح');
    const db=env.DB!;

    // 0.71.0 — the stored feed and its server schedule (worker cron and self-host
    // timer). These two actions only read or write settings, so they run before the
    // domain context is loaded.
    if(action==='feed-config')return Response.json({ok:true,...await adFeedStatus(db,a.scope)});
    if(action==='feed-save'){
      const config=normalizeAdFeedConfig((b.feed||{}) as Record<string,unknown>);
      lease=await acquireWrite(a,req);
      // Kept for the current screen: the legacy single feed updates the first
      // source in the managed source list instead of a separate setting.
      return Response.json({ok:true,...await saveLegacyAdFeed(db,a,config,b.previousId)});
    }

    const c=await domainContext(db,a.scope);
    const aircraft=c.records.filter((r:Record<string,unknown>)=>r.kind==='aircraft');
    const duplicateOf=(items:DomainRow[],number:string)=>findStoredAdDirective(items,number) as DomainRow|null;

    // 0.70.x — pull a JSON publication feed (authority connector) without writing,
    // and match every valid publication against the operating fleet.
    if(action==='pull-preview'){
            const list=String(b.format||'json')==='csv'
        ? (await fetchAdPublicationCsvFeed(b.feedUrl)).map(item=>item.publication)
        : isFederalRegisterFeedUrl(b.feedUrl)
          ? await fetchFederalRegisterFeed(b.feedUrl)
          : await fetchAdPublicationFeed(b.feedUrl);
      const items=list.map((raw,index)=>{
        try{
          const {directive,publication}=normalizeAdPublication(raw);
          const match=matchAdPublication(directive,aircraft);
          const duplicate=duplicateOf(c.items as DomainRow[],String(String(directive.directiveNumber)));
          return{ok:true,index,directiveNumber:String(directive.directiveNumber),publication,directive,match,duplicate:duplicate?{id:duplicate.id,revision:duplicate.data?.revision||'',state:duplicate.state}:null};
        }catch(e){return{ok:false,index,error:e instanceof Error?e.message:String(e)}}
      });
      const valid=items.filter(i=>i.ok);
      const counts={total:items.length,valid:valid.length,invalid:items.length-valid.length,duplicates:valid.filter(i=>i.duplicate).length,new:valid.filter(i=>!i.duplicate).length};
      return Response.json({ok:true,items,counts});
    }

    // P1-1 — CSV publication package (FAA/EASA AD/SB export): preview per row with
    // applicability match and duplicate check without writing anything.
    if(action==='csv-preview'){
      const rows=parseAdPublicationCsv(b.csv);
      const items=rows.map(({row,publication:raw})=>{
        try{
          const {directive,publication}=normalizeAdPublication(raw);
          const match=matchAdPublication(directive,aircraft);
          const duplicate=duplicateOf(c.items as DomainRow[],String(String(directive.directiveNumber)));
          return{ok:true,row,directiveNumber:String(directive.directiveNumber),publication,directive,match,duplicate:duplicate?{id:duplicate.id,revision:duplicate.data?.revision||'',state:duplicate.state}:null};
        }catch(e){return{ok:false,row,error:e instanceof Error?e.message:String(e)}}
      });
      const valid=items.filter(i=>i.ok);
      const counts={total:items.length,valid:valid.length,invalid:items.length-valid.length,duplicates:valid.filter(i=>i.duplicate).length,new:valid.filter(i=>!i.duplicate).length};
      return Response.json({ok:true,items,counts});
    }

    if(action==='csv-import'){
      const rows=parseAdPublicationCsv(b.csv);
      lease=await acquireWrite(a,req);
      const provenance=await resolveProviderProvenance(db,a.scope,b.providerId);
      const {imported,skipped,failed}=await importAdPublications(db,{scope:a.scope,actor:{userId:a.userId,email:a.email},list:rows.map(r=>r.publication),note:(directive,publication)=>`استيراد منشور AD ${String(directive.directiveNumber)} من ${publication.authority}: ${String(directive.subject).slice(0,80)} — ملف CSV`,provenance:provenance||undefined});
      return Response.json({ok:failed.length===0,imported,skipped,failed});
    }

    // 0.72.x — fetch one publication JSON from an authority HTTPS URL with the same
    // safety rules as the feed, then preview it against the fleet without writing.
    if(action==='fetch-publication'){
      const source=await fetchAdPublicationSource(b.publicationUrl??b.url);
      const {directive,publication}=normalizeAdPublication(source);
      const match=matchAdPublication(directive,aircraft);
      const duplicate=duplicateOf(c.items as DomainRow[],String(String(directive.directiveNumber)));
      return Response.json({ok:true,payload:source,publication,directive,match,duplicate:duplicate?{id:duplicate.id,revision:duplicate.data?.revision||'',state:duplicate.state}:null});
    }

    // Batch import of publications that were previewed. Each valid, new publication
    // is committed on its own (fresh domain lock) so one bad row cannot erase the
    // rows around it; duplicates are reported, never overwritten.
    if(action==='pull-import'){
      const list=Array.isArray(b.publications)?b.publications:[];
      if(!list.length)throw Error('لا منشورات للإدراج');
      if(list.length>50)throw Error('الحد الأقصى 50 منشورًا في الدفعة');
      lease=await acquireWrite(a,req);
      const provenance=await resolveProviderProvenance(db,a.scope,b.providerId);
      const {imported,skipped,failed}=await importAdPublications(db,{scope:a.scope,actor:{userId:a.userId,email:a.email},list,note:(directive,publication)=>`استيراد منشور AD ${String(directive.directiveNumber)} من ${publication.authority}: ${String(directive.subject).slice(0,80)} — دفعة موجز`,provenance:provenance||undefined});
      return Response.json({ok:failed.length===0,imported,skipped,failed});
    }

    const provenance=await resolveProviderProvenance(db,a.scope,b.providerId);
    const {directive,publication}=normalizeAdPublication(b.publication??b,provenance||undefined);
    const match=matchAdPublication(directive,aircraft);
    const duplicate=duplicateOf(c.items as DomainRow[],String(String(directive.directiveNumber)));
    if(action==='preview')return Response.json({ok:true,publication,directive,match,duplicate:duplicate?{id:duplicate.id,revision:duplicate.data?.revision||'',state:duplicate.state}:null});
    if(duplicate)throw new AccessError('رقم التوجيه مسجل بالفعل ('+(duplicate.data?.revision||'بلا إصدار')+')؛ أضف الإصدار الجديد من شاشة التوجيهات ليربط السابق',409);
    lease=await acquireWrite(a,req);
    const lock=await domainLock(db,a.scope);
    const id=crypto.randomUUID();
    const now=new Date().toISOString();
    const obligationStmts=[...await componentComplianceInserts(db,a.scope,a.userId,now,{id,state:'active',data:directive}),...await aircraftComplianceInserts(db,a.scope,a.userId,now,{id,state:'active',data:directive})];
    const result=await commitDomain(db,a,lock,null,'ad_directive',String(directive.directiveNumber),directive,'active',{modified:a.userId},[],()=>[...obligationStmts],`استيراد منشور AD ${String(directive.directiveNumber)} من ${publication.authority}: ${String(directive.subject).slice(0,80)} — منطبق ${match.counts.applicable} / غير منطبق ${match.counts.notApplicable} / MSN غير مسجل ${match.counts.unverified}`,id);
    return Response.json({ok:true,id:result.id,publication,directive,match});
  }catch(e){return failure(e)}
  finally{await releaseWrite(lease)}
}

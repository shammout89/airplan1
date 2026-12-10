import {env} from 'cloudflare:workers';
import {access,checkOrigin,failure,requirePermission} from '../../../../lib/access';
import {AccessError} from '../../../../lib/permissions';
import {acquireWrite,releaseWrite} from '../../../../lib/write-gate';
import {domainContext,domainLock,commitDomain} from '../../../../lib/domain';
import {readWriteBody} from '../../../../lib/payload';
import {fetchAdPublicationFeed,matchAdPublication,normalizeAdPublication} from '../../../../lib/ad-publications';
import {adFeedCode,adFeedKind,adFeedStatus,normalizeAdFeedConfig} from '../../../../lib/ad-publication-sync';
import {saveSetting} from '../../../../lib/settings';

export const dynamic='force-dynamic';

type DomainRow={id:string;kind:string;state?:string;data?:{directiveNumber?:unknown;revision?:unknown}};

const NEW_ACTIONS=['preview','import','pull-preview','pull-import','feed-config','feed-save'];

export async function POST(req:Request){
  let lease:string|null=null;
  try{
    checkOrigin(req);
    const a=await access();requirePermission(a,'manage_technical');
    const b:any=await readWriteBody(req);
    const action=String(b.action||'');
    if(!NEW_ACTIONS.includes(action))throw Error('إجراء منشور AD غير صالح');
    const db=env.DB!;

    // 0.71.0 — the stored feed and its server schedule (worker cron and self-host
    // timer). These two actions only read or write settings, so they run before the
    // domain context is loaded.
    if(action==='feed-config')return Response.json({ok:true,...await adFeedStatus(db,a.scope)});
    if(action==='feed-save'){
      const config=normalizeAdFeedConfig(b.feed);
      lease=await acquireWrite(a,req);
      await saveSetting(db,a,adFeedKind,adFeedCode,config,b.previousId);
      return Response.json({ok:true,...await adFeedStatus(db,a.scope)});
    }

    const c=await domainContext(db,a.scope);
    const aircraft=c.records.filter((r:any)=>r.kind==='aircraft');
    const duplicateOf=(items:DomainRow[],number:string)=>items.find(r=>r.kind==='ad_directive'&&String(r.data?.directiveNumber||'').trim().toLowerCase()===number.trim().toLowerCase())||null;

    // 0.70.x — pull a JSON publication feed (authority connector) without writing,
    // and match every valid publication against the operating fleet.
    if(action==='pull-preview'){
      const list=await fetchAdPublicationFeed(b.feedUrl);
      const items=list.map((raw,index)=>{
        try{
          const {directive,publication}=normalizeAdPublication(raw);
          const match=matchAdPublication(directive,aircraft);
          const duplicate=duplicateOf(c.items as DomainRow[],directive.directiveNumber);
          return{ok:true,index,directiveNumber:directive.directiveNumber,publication,directive,match,duplicate:duplicate?{id:duplicate.id,revision:duplicate.data?.revision||'',state:duplicate.state}:null};
        }catch(e){return{ok:false,index,error:e instanceof Error?e.message:String(e)}}
      });
      const valid=items.filter(i=>i.ok);
      const counts={total:items.length,valid:valid.length,invalid:items.length-valid.length,duplicates:valid.filter(i=>i.duplicate).length,new:valid.filter(i=>!i.duplicate).length};
      return Response.json({ok:true,items,counts});
    }

    // Batch import of publications that were previewed. Each valid, new publication
    // is committed on its own (fresh domain lock) so one bad row cannot erase the
    // rows around it; duplicates are reported, never overwritten.
    if(action==='pull-import'){
      const list=Array.isArray(b.publications)?b.publications:[];
      if(!list.length)throw Error('لا منشورات للإدراج');
      if(list.length>50)throw Error('الحد الأقصى 50 منشورًا في الدفعة');
      lease=await acquireWrite(a,req);
      const imported:{id:string;directiveNumber:string}[]=[];
      const skipped:{directiveNumber:string;reason:string;revision:string}[]=[];
      const failed:{directiveNumber:string;error:string}[]=[];
      for(const raw of list){
        let number='';
        try{
          const {directive,publication}=normalizeAdPublication(raw);
          number=directive.directiveNumber;
          const fresh=await domainContext(db,a.scope);
          const duplicate=duplicateOf(fresh.items as DomainRow[],number);
          if(duplicate){skipped.push({directiveNumber:number,reason:'duplicate',revision:String(duplicate.data?.revision||'')});continue}
          const lock=await domainLock(db,a.scope);
          const result=await commitDomain(db,a,lock,null,'ad_directive',directive.directiveNumber,directive,'active',{modified:a.userId},[],()=>[],`استيراد منشور AD ${directive.directiveNumber} من ${publication.authority}: ${directive.subject.slice(0,80)} — دفعة موجز`);
          imported.push({id:result.id,directiveNumber:number});
        }catch(e){failed.push({directiveNumber:number,error:e instanceof Error?e.message:String(e)})}
      }
      return Response.json({ok:failed.length===0,imported,skipped,failed});
    }

    if(JSON.stringify(b).length>64000)throw Error('منشور AD كبير');
    const {directive,publication}=normalizeAdPublication(b.publication??b);
    const match=matchAdPublication(directive,aircraft);
    const duplicate=duplicateOf(c.items as DomainRow[],directive.directiveNumber);
    if(action==='preview')return Response.json({ok:true,publication,directive,match,duplicate:duplicate?{id:duplicate.id,revision:duplicate.data?.revision||'',state:duplicate.state}:null});
    if(duplicate)throw new AccessError('رقم التوجيه مسجل بالفعل ('+(duplicate.data?.revision||'بلا إصدار')+')؛ أضف الإصدار الجديد من شاشة التوجيهات ليربط السابق',409);
    lease=await acquireWrite(a,req);
    const lock=await domainLock(db,a.scope);
    const result=await commitDomain(db,a,lock,null,'ad_directive',directive.directiveNumber,directive,'active',{modified:a.userId},[],()=>[],`استيراد منشور AD ${directive.directiveNumber} من ${publication.authority}: ${directive.subject.slice(0,80)} — منطبق ${match.counts.applicable} / غير منطبق ${match.counts.notApplicable} / MSN غير مسجل ${match.counts.unverified}`);
    return Response.json({ok:true,id:result.id,publication,directive,match});
  }catch(e){return failure(e)}
  finally{await releaseWrite(lease)}
}

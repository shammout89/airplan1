// P2.3 — AD publication import: an authority publication is validated with the same
// directive contract used by the AD screen, then matched automatically against the
// operating fleet by model family and MSN window. The verdict is returned for every
// tail (applicable / not applicable / unverified when the MSN is missing), so the
// importer never claims effectivity that rests on an unknown serial.
import {adEffectivity,normalizeDirective} from './fleet-compliance';

export type AdPublicationTail = {id:string;name:string;model:string;msn:string;applicable:boolean;unverified:boolean;reason:string};
export type AdPublicationMatch = {applicable:AdPublicationTail[];notApplicable:AdPublicationTail[];unverified:AdPublicationTail[];counts:{total:number;applicable:number;notApplicable:number;unverified:number}};

const isoDate=(v:unknown)=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))&&Number.isFinite(Date.parse(String(v)));

export function normalizeAdPublication(raw:any):{directive:any;publication:{authority:string;sourceReference:string;publishedAt:string;revision:string;directiveNumber:string}}{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('منشور AD غير صالح');
  const directive=(raw.directive&&typeof raw.directive==='object'&&!Array.isArray(raw.directive)?raw.directive:raw) as any;
  const valid=normalizeDirective(directive,null);
  if(!valid.authority)throw Error('الجهة المصدرة مطلوبة لمنشور AD');
  const publishedAt=typeof raw.publishedAt==='string'?raw.publishedAt.trim():'';
  if(publishedAt&&!isoDate(publishedAt))throw Error('تاريخ نشر AD غير صالح (YYYY-MM-DD)');
  return {directive:valid,publication:{authority:valid.authority,sourceReference:valid.sourceReference,publishedAt,revision:valid.revision||'',directiveNumber:valid.directiveNumber}};
}

const FEED_MAX_ITEMS=50;
const FEED_MAX_BYTES=4*1024*1024;
const privateHost=(host:string)=>/^(localhost|\[?::1\]?|0\.0\.0\.0|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(host);

/**
 * Read one authority publication feed (JSON) with the same safety rules as the
 * other external connectors: HTTPS only, no credentials in the URL, no private
 * hosts, no redirects, a 20-second timeout and a 4 MiB ceiling. The feed is a
 * JSON service in the publication contract — the system does not scrape HTML.
 * Accepted shapes: an array, {publications:[...]} or {items:[...]}.
 */
export async function fetchAdPublicationFeed(rawUrl:unknown,{fetcher=fetch,timeoutMs=20000}:{fetcher?:typeof fetch;timeoutMs?:number}={}):Promise<unknown[]>{
  let url:URL;
  try{url=new URL(String(rawUrl||'').trim())}catch{throw Error('رابط موجز المنشورات غير صالح')}
  if(url.protocol!=='https:')throw Error('رابط موجز المنشورات يجب أن يكون HTTPS');
  if(url.username||url.password||url.hash)throw Error('رابط موجز المنشورات غير صالح');
  if(privateHost(url.hostname))throw Error('رابط موجز المنشورات يشير إلى شبكة داخلية');
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),Math.max(1000,timeoutMs));
  try{
    const response=await fetcher(url,{headers:{Accept:'application/json'},redirect:'error',signal:controller.signal});
    if(!response.ok)throw Error('فشل موجز المنشورات برمز HTTP '+response.status);
    const body=await response.text();
    if(new TextEncoder().encode(body).length>FEED_MAX_BYTES)throw Error('موجز المنشورات أكبر من 4 ميجابايت');
    let parsed:unknown;
    try{parsed=JSON.parse(body)}catch{throw Error('موجز المنشورات ليس JSON صالحًا')}
    const list=Array.isArray(parsed)?parsed:(parsed&&typeof parsed==='object'&&Array.isArray((parsed as {publications?:unknown}).publications)?(parsed as {publications:unknown[]}).publications:(parsed&&typeof parsed==='object'&&Array.isArray((parsed as {items?:unknown}).items)?(parsed as {items:unknown[]}).items:null));
    if(!list)throw Error('موجز المنشورات لا يطابق العقد (publications أو items)');
    if(list.length>FEED_MAX_ITEMS)throw Error('الموجز أكبر من 50 منشورًا');
    return list;
  }finally{clearTimeout(timer)}
}

/** Automatic effectivity match of one publication against the operating fleet. */
export function matchAdPublication(directive:any,aircraft:{id:string;data?:{name?:unknown;model?:unknown;msn?:unknown}}[]):AdPublicationMatch{
  const applicable:AdPublicationTail[]=[],notApplicable:AdPublicationTail[]=[],unverified:AdPublicationTail[]=[];
  for(const plane of aircraft||[]){
    const verdict=adEffectivity({data:directive},plane);
    const tail:AdPublicationTail={id:plane.id,name:String(plane.data?.name??plane.id),model:String(plane.data?.model??''),msn:String(plane.data?.msn??'').trim(),...verdict};
    if(verdict.unverified)unverified.push(tail);
    else if(verdict.applicable)applicable.push(tail);
    else notApplicable.push(tail);
  }
  const byName=(a:AdPublicationTail,b:AdPublicationTail)=>a.name.localeCompare(b.name,'en');
  return {applicable:applicable.sort(byName),notApplicable:notApplicable.sort(byName),unverified:unverified.sort(byName),counts:{total:applicable.length+notApplicable.length+unverified.length,applicable:applicable.length,notApplicable:notApplicable.length,unverified:unverified.length}};
}

// P2.3 — AD publication import: an authority publication is validated with the same
// directive contract used by the AD screen, then matched automatically against the
// operating fleet by model family and MSN window. The verdict is returned for every
// tail (applicable / not applicable / unverified when the MSN is missing), so the
// importer never claims effectivity that rests on an unknown serial.
import {adEffectivity,normalizeDirective} from './fleet-compliance';

export type AdPublicationTail = {id:string;name:string;model:string;msn:string;applicable:boolean;unverified:boolean;reason:string;reasonVars?:Record<string,unknown>};
export type AdPublicationMatch = {applicable:AdPublicationTail[];notApplicable:AdPublicationTail[];unverified:AdPublicationTail[];counts:{total:number;applicable:number;notApplicable:number;unverified:number}};

const isoDate=(v:unknown)=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))&&Number.isFinite(Date.parse(String(v)));

export function normalizeAdPublication(raw:unknown):{directive:Record<string,unknown>;publication:{authority:string;sourceReference:string;publishedAt:string;revision:string;directiveNumber:string}}{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('منشور AD غير صالح');
  const record=raw as Record<string,unknown>;
  // A publication file may wrap the record as {publication:{...}} or {directive:{...}}.
  const source=record.publication&&typeof record.publication==='object'&&!Array.isArray(record.publication)?record.publication as Record<string,unknown>:record;
  const directive=source.directive&&typeof source.directive==='object'&&!Array.isArray(source.directive)?source.directive:source;
  const valid=normalizeDirective(directive,null);
  if(!valid.authority)throw Error('الجهة المصدرة مطلوبة لمنشور AD');
  const publishedAt=typeof source.publishedAt==='string'?source.publishedAt.trim():(typeof record.publishedAt==='string'?record.publishedAt.trim():'');
  if(publishedAt&&!isoDate(publishedAt))throw Error('تاريخ نشر AD غير صالح (YYYY-MM-DD)');
  return {directive:valid,publication:{authority:valid.authority,sourceReference:valid.sourceReference,publishedAt,revision:valid.revision||'',directiveNumber:valid.directiveNumber}};
}

const FEED_MAX_ITEMS=50;
const FEED_MAX_BYTES=4*1024*1024;
type FeedResolver=(host:string)=>Promise<string[]>;

// 0.72.1 — one address classifier for literals and resolved answers. The hostname
// rule alone let a public-looking name resolve to 10.0.0.5, and IPv6 literals such
// as ::ffff:127.0.0.1 passed the old IPv4 pattern.
function ipv4Bytes(host:string):number[]|null{
  const parts=host.split('.');
  if(parts.length!==4)return null;
  const bytes=parts.map(part=>/^\d{1,3}$/.test(part)?Number(part):-1);
  return bytes.every(n=>n>=0&&n<=255)?bytes:null;
}
function internalIpv4([a,b,c]:number[]):boolean{
  return a===0||a===10||a===127||a>=224
    ||(a===100&&b>=64&&b<=127)
    ||(a===169&&b===254)
    ||(a===172&&b>=16&&b<=31)
    ||(a===192&&b===168)
    ||(a===192&&b===0&&(c===0||c===2))
    ||(a===198&&(b===18||b===19))
    ||(a===198&&b===51&&c===100)
    ||(a===203&&b===0&&c===113);
}
function ipv6Words(host:string):number[]|null{
  const text=host.replace(/^\[|\]$/g,'').toLowerCase();
  if(!text.includes(':'))return null;
  const lastColon=text.lastIndexOf(':');
  const tail=ipv4Bytes(text.slice(lastColon+1));
  const expanded=tail?text.slice(0,lastColon+1)+((tail[0]<<8)|tail[1]).toString(16)+':'+((tail[2]<<8)|tail[3]).toString(16):text;
  const halves=expanded.split('::');
  if(halves.length>2)return null;
  const left=halves[0]?halves[0].split(':'):[];
  const right=halves.length===2&&halves[1]?halves[1].split(':'):[];
  const missing=8-left.length-right.length;
  if(halves.length===1?left.length!==8:missing<0)return null;
  const words=[...left,...Array(halves.length===2?missing:0).fill('0'),...right].map(word=>/^[0-9a-f]{1,4}$/.test(word)?parseInt(word,16):-1);
  return words.every(word=>word>=0)?words:null;
}
function internalIpv6(words:number[]):boolean{
  const mapped=words.slice(0,5).every(word=>word===0)&&words[5]===0xffff;
  if(mapped)return internalIpv4([words[6]>>8,words[6]&0xff,words[7]>>8,words[7]&0xff]);
  if(words.slice(0,6).every(word=>word===0))return true; // ::, ::1 and the deprecated ::/96 forms
  if((words[0]&0xfe00)===0xfe00)return true;             // fe80::/10 link-local
  if((words[0]&0xfe00)===0xfc00)return true;             // fc00::/7 unique local
  return (words[0]&0xff00)===0xff00;                     // ff00::/8 multicast
}
function internalAddress(address:string):boolean{
  const v4=ipv4Bytes(address);
  if(v4)return internalIpv4(v4);
  const v6=ipv6Words(address);
  return v6?internalIpv6(v6):false;
}
function internalFeedHost(hostname:string):boolean{
  const host=hostname.toLowerCase();
  return host==='localhost'||host.endsWith('.localhost')||internalAddress(host);
}

// Node resolves the name before the fetch; the worker runtime has no resolver and
// enforces its own egress rules, so it returns no answers and the fetch decides.
async function systemLookup(host:string):Promise<string[]>{
  const getBuiltin=(globalThis as {process?:{getBuiltinModule?:(m:string)=>unknown}}).process?.getBuiltinModule;
  if(typeof getBuiltin!=='function')return [];
  const dns=(getBuiltin('node:dns/promises')??getBuiltin('dns/promises')) as Record<string,unknown>;
  if(typeof dns?.lookup!=='function')return [];
  const rows=await (dns.lookup as (h:string,o:{all:boolean})=>Promise<{address:string}[]>)(host,{all:true});
  return rows.map(row=>String(row.address));
}

async function assertPublicTarget(url:URL,label:string,{resolve=systemLookup}:{resolve?:FeedResolver}={}):Promise<void>{
  if(internalFeedHost(url.hostname))throw Error('رابط '+label+' يشير إلى شبكة داخلية');
  if(ipv4Bytes(url.hostname)||ipv6Words(url.hostname))return;
  let addresses:string[];
  try{addresses=await resolve(url.hostname)}catch{return} // a dead name fails at the fetch
  if(addresses.some(internalAddress))throw Error('رابط '+label+' يشير إلى شبكة داخلية');
}
/**
 * Read one authority publication feed (JSON) with the same safety rules as the
 * other external connectors: HTTPS only, no credentials in the URL, no internal
 * targets (literal or after name resolution), no redirects, a 20-second timeout
 * and a 4 MiB ceiling. The feed is a
 * JSON service in the publication contract — the system does not scrape HTML.
 * Accepted shapes: an array, {publications:[...]} or {items:[...]}.
 */
/** One URL rule for every caller: the manual pull, the stored schedule and a single publication. */
function publicJsonUrl(rawUrl:unknown,label:string):URL{
  let url:URL;
  try{url=new URL(String(rawUrl||'').trim())}catch{throw Error('رابط '+label+' غير صالح')}
  if(url.protocol!=='https:')throw Error('رابط '+label+' يجب أن يكون HTTPS');
  if(url.username||url.password||url.hash)throw Error('رابط '+label+' غير صالح');
  if(internalFeedHost(url.hostname))throw Error('رابط '+label+' يشير إلى شبكة داخلية');
  return url;
}
export function adFeedUrl(rawUrl:unknown):URL{return publicJsonUrl(rawUrl,'موجز المنشورات')}
function adPublicationUrl(rawUrl:unknown):URL{return publicJsonUrl(rawUrl,'منشور AD')}

async function fetchJsonBody(url:URL,label:string,{fetcher=fetch,timeoutMs=20000}:{fetcher?:typeof fetch;timeoutMs?:number}):Promise<unknown>{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),Math.max(1000,timeoutMs));
  try{
    const response=await fetcher(url,{headers:{Accept:'application/json'},redirect:'error',signal:controller.signal});
    if(!response.ok)throw Error('فشل '+label+' برمز HTTP '+response.status);
    const body=await response.text();
    if(new TextEncoder().encode(body).length>FEED_MAX_BYTES)throw Error(label+' أكبر من 4 ميجابايت');
    let parsed:unknown;
    try{parsed=JSON.parse(body)}catch{throw Error(label+' ليس JSON صالحًا')}
    return parsed;
  }finally{clearTimeout(timer)}
}

export async function fetchAdPublicationFeed(rawUrl:unknown,{fetcher=fetch,timeoutMs=20000,resolve}:{fetcher?:typeof fetch;timeoutMs?:number;resolve?:FeedResolver}={}):Promise<unknown[]>{
  const url=adFeedUrl(rawUrl);
  await assertPublicTarget(url,'موجز المنشورات',{resolve});
  const parsed=await fetchJsonBody(url,'موجز المنشورات',{fetcher,timeoutMs});
  const list=Array.isArray(parsed)?parsed:(parsed&&typeof parsed==='object'&&Array.isArray((parsed as {publications?:unknown}).publications)?(parsed as {publications:unknown[]}).publications:(parsed&&typeof parsed==='object'&&Array.isArray((parsed as {items?:unknown}).items)?(parsed as {items:unknown[]}).items:null));
  if(!list)throw Error('موجز المنشورات لا يطابق العقد (publications أو items)');
  if(list.length>FEED_MAX_ITEMS)throw Error('الموجز أكبر من 50 منشورًا');
  return list;
}

/** Fetch one authority publication JSON with the feed's safety rules: HTTPS only, no
 * credentials, no internal targets (literal or after name resolution), no redirects,
 * a 20-second timeout, a 4 MiB ceiling and JSON only. The caller normalizes it. */
export async function fetchAdPublicationSource(rawUrl:unknown,{fetcher=fetch,timeoutMs=20000,resolve}:{fetcher?:typeof fetch;timeoutMs?:number;resolve?:FeedResolver}={}):Promise<unknown>{
  const url=adPublicationUrl(rawUrl);
  await assertPublicTarget(url,'منشور AD',{resolve});
  return fetchJsonBody(url,'منشور AD',{fetcher,timeoutMs});
}

/** Automatic effectivity match of one publication against the operating fleet. */
export function matchAdPublication(directive:Record<string,unknown>,aircraft:{id:string;data?:{name?:unknown;model?:unknown;msn?:unknown}}[]):AdPublicationMatch{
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

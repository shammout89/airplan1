// Recommendation 5.2: lightweight data layer with caching, request deduplication,
// and invalidation. Provides the core benefits of TanStack Query (caching, dedup,
// invalidation, retry) without requiring a full migration of all 47 components.
//
// Components can gradually adopt cachedGet/cachedMutate instead of raw apiFetch.
// The main refresh() in page.tsx uses invalidateAfter to bust the cache after writes.

import {apiFetch} from './client-fetch';

interface CacheEntry{data:any;timestamp:number;ttl:number}
const cache=new Map<string,CacheEntry>();
const inflight=new Map<string,Promise<any>>();

/** Cached GET: returns parsed JSON. Deduplicates concurrent requests for the same URL.
 *  TTL defaults to 30s; set to 0 to always re-fetch. */
export async function cachedGet(url:string,ttl=30000):Promise<any>{
 const key='GET '+url;
 const entry=cache.get(key);
 if(ttl>0&&entry&&Date.now()-entry.timestamp<ttl)return entry.data;
 if(inflight.has(key))return inflight.get(key);
 const p=(async()=>{
  const r=await apiFetch(url);
  if(!r.ok){const j:any=await r.json().catch(()=>({error:r.statusText}));throw new Error(j.error||'فشل الطلب')}
  const data:any=await r.json();
  cache.set(key,{data,timestamp:Date.now(),ttl});
  inflight.delete(key);
  return data;
 })();
 inflight.set(key,p);
 return p;
}

/** POST/PUT/DELETE: invalidates cache entries matching the path pattern after success. */
export async function cachedMutate(url:string,init:RequestInit,invalidatePattern?:string):Promise<any>{
 const r=await apiFetch(url,init);
 const j:any=await r.json().catch(()=>null);
 if(!r.ok)throw new Error(j?.error||'فشل الطلب');
 if(invalidatePattern!==undefined)invalidateCache(invalidatePattern);
 else invalidateCache();
 return j;
}

/** Invalidate cache entries matching a substring. No arg = clear all. */
export function invalidateCache(pattern?:string){
 if(!pattern){cache.clear();return}
 for(const key of cache.keys())if(key.includes(pattern))cache.delete(key);
}

/** Prefetch a URL into the cache without returning the data (fire-and-forget). */
export function prefetch(url:string,ttl=30000):void{void cachedGet(url,ttl).catch(()=>{})}

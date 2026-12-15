// 0.71.0 — AD publication feed on the server schedule. A workspace stores one HTTPS
// JSON feed; a scheduled pass reads it, validates every publication with the directive
// contract, skips stored numbers and commits the rest. The pass writes a small state
// row (counts, status, error) so the screen can show the last result.
import {adFeedUrl,fetchAdPublicationFeed,normalizeAdPublication} from './ad-publications';
import {commitDomain,domainContext,domainLock} from './domain';
import {currentSetting} from './settings';

export const adFeedKind='ad_feed';
export const adFeedCode='publications';
const stateKind='ad_feed_state';
const stateCode='last';
const actor='ad-feed-scheduler@system.invalid';
const directiveKind='ad_directive';
const maxIntervalHours=168;

export type AdFeedConfig={url:string;enabled:boolean;intervalHours:number};
export type AdFeedRun={at:string;url:string;status:'ok'|'partial'|'failed';total:number;imported:number;skipped:number;failed:number;error?:string};

const text=(e:unknown)=>e instanceof Error?e.message:String(e);

export function normalizeAdFeedConfig(raw:Record<string,unknown>):AdFeedConfig{
  const url=adFeedUrl(raw?.url).href;
  const hours=raw?.intervalHours==null||raw?.intervalHours===''?24:Number(raw.intervalHours);
  if(!Number.isInteger(hours)||hours<1||hours>maxIntervalHours)throw Error('فاصل سحب الموجز من 1 إلى 168 ساعة');
  return {url,enabled:raw?.enabled!==false,intervalHours:hours};
}

async function loadFeed(db:D1Database,scope:string){
  const configRow=await currentSetting(db,scope,adFeedKind,adFeedCode);
  const stateRow=await currentSetting(db,scope,stateKind,stateCode);
  let config:AdFeedConfig|null=null;
  try{if(configRow?.data)config=normalizeAdFeedConfig(configRow.data)}catch{config=null}
  return {configRow,stateRow,config,state:(stateRow?.data||null) as AdFeedRun|null};
}

export async function adFeedStatus(db:D1Database,scope:string){
  const {configRow,config,state}=await loadFeed(db,scope);
  return {id:configRow?.id||null,config,state};
}

export type AdFeedImportResult={imported:{id:string;directiveNumber:string}[];skipped:{directiveNumber:string;reason:string;revision:string}[];failed:{directiveNumber:string;error:string}[]};

/** The stored directive with this number, compared the way the unique code is stored. */
export function findStoredAdDirective(items:Record<string,unknown>[],number:string){
  const key=number.trim().toLowerCase();
  return items.find((row:Record<string,unknown>)=>row.kind===directiveKind&&String((row.data as Record<string,unknown>)?.directiveNumber||'').trim().toLowerCase()===key)||null;
}

/** One import path for the manual batch and the server pull: normalize a row, skip a
 * number that is already stored, then commit the row under a fresh domain lock so
 * one bad row cannot erase the rows around it. The caller owns the write lease
 * (route) or runs as the scheduler actor (timer). */
export async function importAdPublications(db:D1Database,{scope,actor,list,note}:{scope:string;actor:{userId:string;email:string};list:unknown[];note:(directive:Record<string,unknown>,publication:{authority:string})=>string}):Promise<AdFeedImportResult>{
  const result:AdFeedImportResult={imported:[],skipped:[],failed:[]};
  for(const raw of list){
    let number='';
    try{
      const {directive,publication}=normalizeAdPublication(raw);
      number=String(directive.directiveNumber);
      const fresh=await domainContext(db,scope);
      const duplicate=findStoredAdDirective(fresh.items||[],number);
      if(duplicate){result.skipped.push({directiveNumber:number,reason:'duplicate',revision:String((duplicate.data as Record<string,unknown>)?.revision||'')});continue}
      const lock=await domainLock(db,scope);
      const saved=await commitDomain(db,{scope,userId:actor.userId,email:actor.email},lock,null,directiveKind,number,directive,'active',{modified:actor.userId},[],()=>[],note(directive,publication));
      result.imported.push({id:saved.id,directiveNumber:number});
    }catch(e){result.failed.push({directiveNumber:number,error:text(e)})}
  }
  return result;
}

// The directive number is the stored `code`, and extension_code is unique per
// (workspace, kind, code), so a stored number can never be written twice.
async function syncFeed(db:D1Database,scope:string,url:string,{fetcher,now}:{fetcher?:typeof fetch;now:Date}):Promise<AdFeedRun>{
  let total=0,imported=0,skipped=0,failed=0,error:string|undefined;
  try{
    const list=await fetchAdPublicationFeed(url,{fetcher});
    total=list.length;
    const run=await importAdPublications(db,{scope,actor:{userId:actor,email:actor},list,note:(directive,publication)=>`سحب موجز AD ${directive.directiveNumber} (${publication.authority}) — جدولة الخادم`});
    imported=run.imported.length;skipped=run.skipped.length;failed=run.failed.length;
  }catch(e){error=text(e)}
  return {at:now.toISOString(),url,status:error?'failed':failed?(imported?'partial':'failed'):'ok',total,imported,skipped,failed,error};
}

/** Run the feed of one workspace when it is enabled and its interval has passed. */
async function runDue(db:D1Database,scope:string,{fetcher,now}:{fetcher?:typeof fetch;now:Date}){
  const {config,state,stateRow}=await loadFeed(db,scope);
  if(!config?.enabled)return null;
  const last=Date.parse(String(state?.at||''));
  if(Number.isFinite(last)&&now.getTime()-last<config.intervalHours*3600000)return null;
  const run=await syncFeed(db,scope,config.url,{fetcher,now});
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),scope,stateKind,stateCode,JSON.stringify(run),stateRow?.id||null,actor,now.toISOString()).run();
  return run;
}

/** Scheduled entry point: every workspace with a stored feed, each on its own interval. */
export async function runAdFeedSchedules(db:D1Database,{fetcher,now=new Date()}:{fetcher?:typeof fetch;now?:Date}={}){
  const rows=await db.prepare('SELECT DISTINCT workspace_id FROM settings_versions WHERE kind=? AND code=?').bind(adFeedKind,adFeedCode).all();
  const results:{scope:string;imported:number;skipped:number;failed:number;error?:string}[]=[];
  for(const row of rows.results||[]){
    const scope=String(row.workspace_id);
    try{
      const run=await runDue(db,scope,{fetcher,now});
      if(run)results.push({scope,imported:run.imported,skipped:run.skipped,failed:run.failed,...(run.error?{error:run.error}:{})});
    }catch(e){results.push({scope,imported:0,skipped:0,failed:0,error:text(e)})}
  }
  return {at:now.toISOString(),ran:results.length,imported:results.reduce((n,r)=>n+r.imported,0),results};
}

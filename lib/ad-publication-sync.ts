// 0.71.0 — AD publication feed on the server schedule. A workspace stores one HTTPS
// JSON feed; a scheduled pass reads it, validates every publication with the directive
// contract, skips stored numbers and commits the rest. The pass writes a small state
// row (counts, status, error) so the screen can show the last result.
import {adFeedUrl,fetchAdPublicationFeed,normalizeAdPublication} from './ad-publications';
import {commitDomain,domainLock} from './domain';
import {currentSetting} from './settings';

export const adFeedKind='ad_feed';
export const adFeedCode='publications';
const stateKind='ad_feed_state';
const stateCode='last';
const actor='ad-feed-scheduler@system.invalid';
const maxIntervalHours=168;

export type AdFeedConfig={url:string;enabled:boolean;intervalHours:number};
export type AdFeedRun={at:string;url:string;status:'ok'|'partial'|'failed';total:number;imported:number;skipped:number;failed:number;error?:string};

const text=(e:unknown)=>e instanceof Error?e.message:String(e);

export function normalizeAdFeedConfig(raw:any):AdFeedConfig{
  const url=adFeedUrl(raw?.url).href;
  const hours=raw?.intervalHours==null||raw?.intervalHours===''?24:Number(raw.intervalHours);
  if(!Number.isInteger(hours)||hours<1||hours>maxIntervalHours)throw Error('فاصل سحب الموجز من 1 إلى 168 ساعة');
  return {url,enabled:raw?.enabled!==false,intervalHours:hours};
}

async function loadFeed(db:any,scope:string){
  const configRow=await currentSetting(db,scope,adFeedKind,adFeedCode);
  const stateRow=await currentSetting(db,scope,stateKind,stateCode);
  let config:AdFeedConfig|null=null;
  try{if(configRow?.data)config=normalizeAdFeedConfig(configRow.data)}catch{config=null}
  return {configRow,stateRow,config,state:(stateRow?.data||null) as AdFeedRun|null};
}

export async function adFeedStatus(db:any,scope:string){
  const {configRow,config,state}=await loadFeed(db,scope);
  return {id:configRow?.id||null,config,state};
}

// The directive number is the stored `code`, and extension_code is unique per
// (workspace, kind, code), so a stored number can never be written twice.
async function syncFeed(db:any,scope:string,url:string,{fetcher,now}:{fetcher?:typeof fetch;now:Date}):Promise<AdFeedRun>{
  let total=0,imported=0,skipped=0,failed=0,error:string|undefined;
  try{
    const list=await fetchAdPublicationFeed(url,{fetcher});
    total=list.length;
    const stored=(await db.prepare("SELECT code FROM extension_items WHERE workspace_id=? AND kind='ad_directive'").bind(scope).all()).results||[];
    const seen=new Set(stored.map((row:any)=>String(row.code||'').trim().toLowerCase()));
    for(const raw of list){
      try{
        const {directive,publication}=normalizeAdPublication(raw);
        const key=String(directive.directiveNumber).trim().toLowerCase();
        if(seen.has(key)){skipped++;continue}
        const lock=await domainLock(db,scope);
        await commitDomain(db,{scope,userId:actor,email:actor},lock,null,'ad_directive',directive.directiveNumber,directive,'active',{modified:actor},[],()=>[],`سحب موجز AD ${directive.directiveNumber} (${publication.authority}) — جدولة الخادم`);
        seen.add(key);imported++;
      }catch{failed++}
    }
  }catch(e){error=text(e)}
  return {at:now.toISOString(),url,status:error?'failed':failed?(imported?'partial':'failed'):'ok',total,imported,skipped,failed,error};
}

/** Run the feed of one workspace when it is enabled and its interval has passed. */
async function runDue(db:any,scope:string,{fetcher,now}:{fetcher?:typeof fetch;now:Date}){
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
export async function runAdFeedSchedules(db:any,{fetcher,now=new Date()}:{fetcher?:typeof fetch;now?:Date}={}){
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

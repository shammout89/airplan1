// AD publication sources. A workspace can store a list of sources
// (settings_versions: kind='ad_feed', code='providers'). Each source keeps its own
// URL, default authority, format, enable flag, interval and last-run state. The old
// single feed (kind='ad_feed', code='publications') is migrated once into the first
// source. The server scheduler reads every enabled source independently; stored
// directives are never duplicated because the directive number is the stored code.
import {adFeedUrl,fetchAdPublicationCsvFeed,fetchAdPublicationFeed,fetchFederalRegisterFeed,isFederalRegisterFeedUrl,normalizeAdPublication} from './ad-publications';
import {commitDomain,domainContext,domainLock} from './domain';
import {currentSetting,saveSetting} from './settings';
import {componentComplianceInserts,aircraftComplianceInserts} from './component-obligations';

export const adFeedKind='ad_feed';
export const adFeedCode='publications';
export const adProvidersCode='providers';
const stateKind='ad_feed_state';
const stateCode='last';
const legacyProviderId='legacy-feed';
const migrationActor='ad-feed-migration@system.invalid';
const actor='ad-feed-scheduler@system.invalid';
const directiveKind='ad_directive';
const maxIntervalHours=168;
const maxProviders=50;
const providerIdPattern=/^[A-Za-z0-9_-]{1,60}$/;

export type AdFeedConfig={url:string;enabled:boolean;intervalHours:number};
export type AdFeedFormat='json'|'csv';
export type AdFeedProvider={id:string;name:string;authority:string;url:string;enabled:boolean;intervalHours:number;format:AdFeedFormat};
export type AdFeedRun={at:string;url:string;status:'ok'|'partial'|'failed';total:number;imported:number;skipped:number;failed:number;error?:string};
export type AdFeedProviderStatus=AdFeedProvider&{state:AdFeedRun|null};

const text=(e:unknown)=>e instanceof Error?e.message:String(e);
const hasControl=(v:string)=>/[\x00-\x1f]/.test(v);

function feedIntervalHours(raw:unknown):number{
  const hours=raw==null||raw===''?24:Number(raw);
  if(!Number.isInteger(hours)||hours<1||hours>maxIntervalHours)throw Error('فاصل سحب الموجز من 1 إلى 168 ساعة');
  return hours;
}

export function normalizeAdFeedConfig(raw:Record<string,unknown>):AdFeedConfig{
  return {url:adFeedUrl(raw?.url).href,enabled:raw?.enabled!==false,intervalHours:feedIntervalHours(raw?.intervalHours)};
}

/** Validate one AD publication source. The id is required so callers can pass a fresh
 * UUID for a new source or an existing id for an update. */
export function normalizeAdFeedProvider(raw:unknown,id?:string):AdFeedProvider{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('بيانات مصدر منشورات AD غير صالحة');
  const record=raw as Record<string,unknown>;
  const rawId=typeof record.id==='string'&&record.id.trim()?record.id.trim():(id||'');
  if(!providerIdPattern.test(rawId))throw Error('معرّف مصدر منشورات AD غير صالح');
  const name=typeof record.name==='string'?record.name.trim():'';
  if(name.length<2||name.length>120||hasControl(name))throw Error('اسم مصدر منشورات AD مطلوب (2-120 حرفًا)');
  if(record.authority!=null&&typeof record.authority!=='string')throw Error('الجهة الافتراضية للمصدر غير صالحة');
  const authority=typeof record.authority==='string'?record.authority.trim():'';
  if(authority.length>150||hasControl(authority))throw Error('الجهة الافتراضية للمصدر غير صالحة');
  const url=adFeedUrl(record.url).href;
  const rawFormat=record.format==null||record.format===''?'json':String(record.format).trim().toLowerCase();
  if(rawFormat!=='json'&&rawFormat!=='csv')throw Error('صيغة مصدر المنشورات يجب أن تكون json أو csv');
  return {id:rawId,name,authority,url,enabled:record.enabled!==false,intervalHours:feedIntervalHours(record.intervalHours),format:rawFormat as AdFeedFormat};
}

/** Validate the whole source list stored in settings_versions and enforce unique ids
 * and case-insensitive unique names. */
export function normalizeAdFeedProviderList(raw:unknown):AdFeedProvider[]{
  const source=Array.isArray(raw)?raw:(raw&&typeof raw==='object'&&Array.isArray((raw as {providers?:unknown}).providers)?(raw as {providers:unknown[]}).providers:null);
  if(!source)throw Error('قائمة مصادر منشورات AD غير صالحة');
  if(source.length>maxProviders)throw Error('الحد الأقصى 50 مصدرًا لمنشورات AD');
  const providers=source.map(item=>normalizeAdFeedProvider(item));
  const ids=new Set<string>(),names=new Set<string>();
  for(const provider of providers){
    if(ids.has(provider.id))throw Error('معرّف مصدر منشورات AD مكرر');
    ids.add(provider.id);
    const key=provider.name.toLowerCase();
    if(names.has(key))throw Error(`اسم المصدر «${provider.name}» مستخدم مسبقًا`);
    names.add(key);
  }
  return providers;
}

type SettingRow={id:string;data?:unknown};

async function readStoredProviders(db:D1Database,scope:string):Promise<{row:SettingRow|null;providers:AdFeedProvider[]|null}>{
  const row=await currentSetting(db,scope,adFeedKind,adProvidersCode) as SettingRow|null;
  if(!row)return {row:null,providers:null};
  try{return {row,providers:normalizeAdFeedProviderList(row.data)}}
  catch{return {row,providers:[]}}
}

/** Read the stored source list. When it does not exist and the old single feed
 * (ad_feed/publications) exists, migrate it once to a 'legacy-feed' source. */
async function ensureAdFeedProviders(db:D1Database,scope:string):Promise<{row:SettingRow|null;providers:AdFeedProvider[]}>{
  const stored=await readStoredProviders(db,scope);
  if(stored.row)return {row:stored.row,providers:stored.providers||[]};
  const legacy=await currentSetting(db,scope,adFeedKind,adFeedCode);
  if(!legacy?.data)return {row:null,providers:[]};
  let config:AdFeedConfig;
  try{config=normalizeAdFeedConfig(legacy.data as Record<string,unknown>)}catch{return {row:null,providers:[]}}
  const providers:AdFeedProvider[]=[{id:legacyProviderId,name:'المصدر الحالي',authority:'',url:config.url,enabled:config.enabled,intervalHours:config.intervalHours,format:'json'}];
  const id=crypto.randomUUID(),now=new Date().toISOString();
  const inserted=await db.batch([
    db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM settings_versions WHERE workspace_id=? AND kind=? AND code=?)')
      .bind(id,scope,adFeedKind,adProvidersCode,JSON.stringify({providers}),null,migrationActor,now,scope,adFeedKind,adProvidersCode),
    db.prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM settings_versions WHERE id=?)')
      .bind(crypto.randomUUID(),scope,`${migrationActor} — ترحيل إعداد موجز AD إلى قائمة المصادر`,now,id),
  ]);
  if(inserted?.[0]?.meta?.changes)return {row:{id,data:{providers}},providers};
  const after=await readStoredProviders(db,scope);
  return {row:after.row,providers:after.providers||[]};
}

async function readProviderState(db:D1Database,scope:string,providerId:string):Promise<{row:SettingRow|null;state:AdFeedRun|null}>{
  const own=await currentSetting(db,scope,stateKind,providerId) as SettingRow|null;
  if(own)return {row:own,state:(own.data||null) as AdFeedRun|null};
  if(providerId===legacyProviderId){
    const legacy=await currentSetting(db,scope,stateKind,stateCode);
    if(legacy?.data)return {row:null,state:legacy.data as AdFeedRun};
  }
  return {row:null,state:null};
}

/** New source list with each source's own last-run state. */
export async function adFeedProviderStatus(db:D1Database,scope:string):Promise<{id:string|null;providers:AdFeedProviderStatus[]}>{
  const {row,providers}=await ensureAdFeedProviders(db,scope);
  const list:AdFeedProviderStatus[]=[];
  for(const provider of providers){
    const {state}=await readProviderState(db,scope,provider.id);
    list.push({...provider,state});
  }
  return {id:row?.id||null,providers:list};
}

/** Legacy single-feed view kept for the current AD screen until the source picker
 * ships. It reflects the first source and its last-run state. */
export async function adFeedStatus(db:D1Database,scope:string){
  const {row,providers}=await ensureAdFeedProviders(db,scope);
  const first=providers[0];
  if(!first)return {id:row?.id||null,config:null,state:null};
  const {state}=await readProviderState(db,scope,first.id);
  return {id:row?.id||null,config:{url:first.url,enabled:first.enabled,intervalHours:first.intervalHours},state};
}

/** Legacy feed-save: update the first source (or create one from the old config). */
export async function saveLegacyAdFeed(db:D1Database,a:{scope:string;email:string},rawConfig:unknown,previousId?:unknown){
  const config=normalizeAdFeedConfig(rawConfig as Record<string,unknown>);
  const {providers}=await ensureAdFeedProviders(db,a.scope);
  const list=providers.map(provider=>({...provider}));
  if(list.length)list[0]={...list[0],url:config.url,enabled:config.enabled,intervalHours:config.intervalHours};
  else list.push({id:legacyProviderId,name:'المصدر الحالي',authority:'',url:config.url,enabled:config.enabled,intervalHours:config.intervalHours,format:'json'});
  const normalized=normalizeAdFeedProviderList({providers:list});
  await saveSetting(db,a,adFeedKind,adProvidersCode,{providers:normalized},previousId);
  return adFeedStatus(db,a.scope);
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
export async function importAdPublications(db:D1Database,{scope,actor,list,note,provenance,createObligations=true}:{scope:string;actor:{userId:string;email:string};list:unknown[];note:(directive:Record<string,unknown>,publication:{authority:string})=>string;provenance?:{id?:string;name?:string};createObligations?:boolean}):Promise<AdFeedImportResult>{
  const result:AdFeedImportResult={imported:[],skipped:[],failed:[]};
  for(const raw of list){
    let number='';
    try{
      const {directive,publication}=normalizeAdPublication(raw,provenance);
      number=String(directive.directiveNumber);
      const fresh=await domainContext(db,scope);
      const duplicate=findStoredAdDirective(fresh.items||[],number);
      if(duplicate){result.skipped.push({directiveNumber:number,reason:'duplicate',revision:String((duplicate.data as Record<string,unknown>)?.revision||'')});continue}
      const lock=await domainLock(db,scope);
      const id=crypto.randomUUID();
      const now=new Date().toISOString();
      const obligationStmts=createObligations?[...await componentComplianceInserts(db,scope,actor.userId,now,{id,state:'active',data:directive}),...await aircraftComplianceInserts(db,scope,actor.userId,now,{id,state:'active',data:directive})]:[];
      const saved=await commitDomain(db,{scope,userId:actor.userId,email:actor.email},lock,null,directiveKind,number,directive,'active',{modified:actor.userId},[],()=>[...obligationStmts],note(directive,publication),id);
      result.imported.push({id:saved.id,directiveNumber:number});
    }catch(e){result.failed.push({directiveNumber:number,error:text(e)})}
  }
  return result;
}

// The directive number is the stored `code`, and extension_code is unique per
// (workspace, kind, code), so a stored number can never be written twice.
async function syncFeed(db:D1Database,scope:string,provider:AdFeedProvider,{fetcher,now}:{fetcher?:typeof fetch;now:Date}):Promise<AdFeedRun>{
  let total=0,imported=0,skipped=0,failed=0,error:string|undefined;
  // Health/retry: a transient fetch failure is retried once before the run is
  // recorded as failed, so a single network blip does not mark the source down.
    const fetchOnce=async()=>provider.format==='csv'
    ? (await fetchAdPublicationCsvFeed(provider.url,{fetcher})).map(item=>item.publication)
    : isFederalRegisterFeedUrl(provider.url)
      ? await fetchFederalRegisterFeed(provider.url,{fetcher})
      : await fetchAdPublicationFeed(provider.url,{fetcher});
  try{
    let list:unknown[];
    try{list=await fetchOnce()}
    catch(firstError){
      await new Promise(resolve=>setTimeout(resolve,250));
      try{list=await fetchOnce()}
      catch{throw firstError}
    }
    total=list.length;
    const run=await importAdPublications(db,{scope,actor:{userId:actor,email:actor},list,note:(directive,publication)=>`سحب موجز AD ${directive.directiveNumber} (${publication.authority}) — ${provider.name} — جدولة الخادم`,provenance:{id:provider.id,name:provider.name}});
    imported=run.imported.length;skipped=run.skipped.length;failed=run.failed.length;
    // Auto-feed update: notify active members when new AD/SB directives are imported.
    if(run.imported.length>0){
      try{
        const members=(await db.prepare("SELECT user_id FROM members WHERE workspace_id=? AND state='active' AND user_id IS NOT NULL").bind(scope).all()).results||[];
        const now=new Date().toISOString();
        for(const imp of run.imported){
          for(const m of members){
            const uid=String((m as any).user_id||'');
            if(!uid)continue;
            await db.prepare("INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),scope,'user_notification','ad-feed:'+imp.id+':'+uid,'open',JSON.stringify({userId:uid,title:'منشور AD/SB جديد: '+imp.directiveNumber,entity:'ad_directives',targetId:imp.id,step:-1,createdAt:now}),crypto.randomUUID(),actor,now,now).run();
          }
        }
      }catch{/* notification failure must not break the feed import */}
    }
  }catch(e){error=text(e)}
  return {at:now.toISOString(),url:provider.url,status:error?'failed':failed?(imported?'partial':'failed'):'ok',total,imported,skipped,failed,error};
}

/** Run one source when it is enabled and its own interval has passed. */
async function runProviderDue(db:D1Database,scope:string,provider:AdFeedProvider,{fetcher,now}:{fetcher?:typeof fetch;now:Date}){
  if(!provider.enabled)return null;
  const {row,state}=await readProviderState(db,scope,provider.id);
  const last=Date.parse(String(state?.at||''));
  if(Number.isFinite(last)&&now.getTime()-last<provider.intervalHours*3600000)return null;
  const run=await syncFeed(db,scope,provider,{fetcher,now});
  await db.prepare('INSERT INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)')
    .bind(crypto.randomUUID(),scope,stateKind,provider.id,JSON.stringify(run),row?.id||null,actor,now.toISOString()).run();
  return run;
}

/** Scheduled entry point: every source of every workspace runs on its own interval. */
export async function runAdFeedSchedules(db:D1Database,{fetcher,now=new Date()}:{fetcher?:typeof fetch;now?:Date}={}){
  const rows=await db.prepare('SELECT DISTINCT workspace_id FROM settings_versions WHERE (kind=? AND code=?) OR (kind=? AND code=?)').bind(adFeedKind,adFeedCode,adFeedKind,adProvidersCode).all();
  const results:{scope:string;providerId:string;name:string;imported:number;skipped:number;failed:number;error?:string}[]=[];
  for(const row of rows.results||[]){
    const scope=String(row.workspace_id);
    try{
      const {providers}=await ensureAdFeedProviders(db,scope);
      for(const provider of providers){
        try{
          const run=await runProviderDue(db,scope,provider,{fetcher,now});
          if(run)results.push({scope,providerId:provider.id,name:provider.name,imported:run.imported,skipped:run.skipped,failed:run.failed,...(run.error?{error:run.error}:{})});
        }catch(e){results.push({scope,providerId:provider.id,name:provider.name,imported:0,skipped:0,failed:0,error:text(e)})}
      }
    }catch(e){results.push({scope,providerId:'',name:'',imported:0,skipped:0,failed:0,error:text(e)})}
  }
  return {at:now.toISOString(),ran:results.length,imported:results.reduce((n,r)=>n+r.imported,0),results};
}

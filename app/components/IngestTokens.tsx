'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import Link from 'next/link';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';

const SAMPLE = JSON.stringify({
  messages: [{
    registration: 'JY-RAA',
    flightNumber: 'RJ100',
    from: 'AMM',
    to: 'DXB',
    out: '2026-12-01T08:00:00.000Z',
    off: '2026-12-01T08:10:00.000Z',
    on: '2026-12-01T10:00:00.000Z',
    in: '2026-12-01T10:12:00.000Z',
    externalId: 'RJ100-2026-12-01',
  }],
}, null, 2);

const STATE_TONE: Record<string, string> = {applied: 'ok', ready: 'unknown', conflict: 'soon', failed: 'overdue', invalid: 'alert'};
const STATE_TEXT: Record<string, string> = {applied: 'مُرحّل', ready: 'بانتظار الترحيل', conflict: 'تعارض مصدر', invalid: 'بيانات غير صالحة', failed: 'تعذر الترحيل'};

type Token = {id: string; label: string; created_by?: string | null; created: string; last_used_at?: string | null; revoked_at?: string | null; expires_at?: string | null; require_signature?: number | null};
type Planned = {state: 'matched' | 'unplanned' | 'no_plan'; verdict: 'on_time' | 'deviation' | 'unplanned' | 'no_plan'; planId: string; planCode: string; reference: string; plannedDeparture: string; plannedArrival: string; from: string; to: string; outDeviationMinutes: number | null; inDeviationMinutes: number | null; routeMismatch: boolean; reason: string};
type UnplannedSector = {reference: string; registration: string; from: string; to: string; out: string; reason: string};
type Reconciliation = {planAvailable: boolean; evaluated: number; matched: number; onTime: number; deviation: number; unplanned: number; noPlan: number; averageOutDeviationMinutes: number | null; worstDeviation: {reference: string; minutes: number} | null; unplannedSectors: UnplannedSector[]};
type IngestMessage = {eventId: string; state: string; updated: string; receivedAt: string; externalId: string; reference: string; registration: string; flightNumber: string; from: string; to: string; out: string; airborneMinutes: number | null; flightId: string | null; tokenLabel: string; error: string; planned?: Planned | null};
type Summary = {received: number; applied: number; pending: number; failed: number; conflict: number; invalid: number; successRate: number | null};
type Alias = {id: string; kind: 'registration' | 'station'; from: string; to: string; note: string; created: string; createdBy: string};
type PartialSector = {sectorKey: string; registration: string; flightNumber: string; from: string; to: string; out: string; off: string; on: string; in: string; missing: string[]; tokenLabel: string; updated: string};
type Status = {windowHours: number; summary: Summary; reasons: {error: string; count: number}[]; tokens: Record<string, number>; partials: PartialSector[]; reconciliation?: Reconciliation; messages: IngestMessage[]};
type Normalized = {externalId: string; sectorKey?: string; registration: string; flightNumber: string; from: string; to: string; out?: string; in?: string; airborneMinutes?: number; blockMinutes?: number; state?: string; missing?: string[]; times?: Record<string, string | undefined>; planned?: Planned | null};
type FleetCheck = {registration: string; found: boolean; ready: boolean; reason: string};
type Validation = {ok: boolean; error?: string; format?: string; messages?: Normalized[]; fleet?: FleetCheck[]; mapped?: {kind: string; from: string; to: string}[]; reconciliation?: Reconciliation};
type TokenList = {error?: string; tokens?: Token[]; aliases?: Alias[]; status?: Status | null; statusError?: string};

export default function IngestTokens(){
  const {lang}=useLanguage();
  const [tokens,setTokens]=useState<Token[]|null>(null);
  const [aliases,setAliases]=useState<Alias[]>([]);
  const [aliasKind,setAliasKind]=useState<'registration'|'station'>('registration');
  const [aliasFrom,setAliasFrom]=useState('');
  const [aliasTo,setAliasTo]=useState('');
  const [aliasNote,setAliasNote]=useState('');
  const [status,setStatus]=useState<Status|null>(null);
  const [statusError,setStatusError]=useState('');
  const [label,setLabel]=useState('');
  const [expiresDays,setExpiresDays]=useState('90');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [issued,setIssued]=useState<{token:string}|null>(null);
  const [copied,setCopied]=useState('');
  const [sample,setSample]=useState(SAMPLE);
  const [validation,setValidation]=useState<Validation|null>(null);
  const base=typeof window==='undefined'?'':window.location.origin;
  const endpoint=(base||'')+'/api/ingest/oooi';
  const stateName=(state:string)=>t(lang,'ingest.state.'+state,STATE_TEXT[state]||state);
  const message=(e:unknown)=>e instanceof Error?e.message:String(e);
  // A signed deviation in minutes: +12 means the aircraft left twelve minutes late.
  const signedMin=(value:number|null|undefined)=>{if(value==null)return '';return (value>0?'+':'')+value+' min'};
  const ON_TIME_MINUTES=15;
  const plannedCell=(p:Planned|null|undefined)=>{
    if(!p)return <span>—</span>;
    if(p.state==='matched')return <><span className={'badge '+(p.verdict==='on_time'?'ok':'soon')}>{p.verdict==='on_time'?t(lang,'ingest.matchOnTime','On time'):t(lang,'ingest.matchDeviation','Deviation')}</span><small className="mono" dir="ltr">{p.reference} {signedMin(p.outDeviationMinutes)}{p.inDeviationMinutes!=null?' / '+signedMin(p.inDeviationMinutes):''}</small></>;
    if(p.state==='unplanned')return <><span className="badge overdue">{t(lang,'ingest.matchUnplanned','Not planned')}</span>{p.reason?<small>{p.reason}</small>:null}</>;
    return <><span className="badge unknown">{t(lang,'ingest.matchNoPlan','No plan')}</span></>;
  };

  async function load(){
    const r=await apiFetch('/api/ingest-tokens'),j=await r.json() as TokenList;
    if(!r.ok)throw Error(j.error);
    setTokens(j.tokens||null);setAliases(j.aliases||[]);setStatus(j.status||null);setStatusError(String(j.statusError||''));
  }
  useEffect(()=>{
    let alive=true;
    apiFetch('/api/ingest-tokens')
      .then(async r=>({ok:r.ok,body:await r.json() as TokenList}))
      .then(({ok,body})=>{
        if(!alive)return;
        if(!ok)throw Error(body.error);
        setTokens(body.tokens||null);setAliases(body.aliases||[]);setStatus(body.status||null);setStatusError(String(body.statusError||''));
      })
      .catch(e=>{if(alive)setError(message(e))});
    return ()=>{alive=false};
  },[]);

  async function post<T>(body:Record<string,unknown>){
    const r=await apiFetch('/api/ingest-tokens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json() as {error?: string};
    if(!r.ok)throw Error(j.error||'تعذر تنفيذ الإجراء');
    return j as T;
  }
  async function create(e:{preventDefault:()=>void}){
    e.preventDefault();setBusy(true);setError('');
    try{setIssued(await post<{token:string;expiresAt?:string|null}>({action:'create',label,expiresInDays:Number(expiresDays)}));setLabel('');await load()}
    catch(e){setError(message(e))}finally{setBusy(false)}
  }
  async function revoke(id:string){
    setBusy(true);setError('');
    try{await post({action:'revoke',id});await load()}catch(e){setError(message(e))}finally{setBusy(false)}
  }
  async function requireSignature(id:string){
    if(!window.confirm(t(lang,'ingest.requireSigningConfirm','فرض التوقيع يقطع الطلبات غير الموقعة لهذا الرمز فورًا. حدّث البوابة أولًا أو أبقِ رمزًا آخر للانتقال التدريجي. متابعة؟')))return;
    setBusy(true);setError('');
    try{await post({action:'requireSignature',id});await load()}catch(e){setError(message(e))}finally{setBusy(false)}
  }
  async function createAlias(e:{preventDefault:()=>void}){
    e.preventDefault();setBusy(true);setError('');
    try{await post({action:'aliasCreate',kind:aliasKind,from:aliasFrom,to:aliasTo,note:aliasNote});setAliasFrom('');setAliasTo('');setAliasNote('');await load()}
    catch(e){setError(message(e))}finally{setBusy(false)}
  }
  async function removeAlias(id:string){
    setBusy(true);setError('');
    try{await post({action:'aliasRemove',id});await load()}catch(e){setError(message(e))}finally{setBusy(false)}
  }
  async function eventAction(action:'retry'|'refresh',id:string){
    setBusy(true);setError('');
    try{await post({action,id});await load()}catch(e){setError(message(e))}finally{setBusy(false)}
  }
  async function validate(){
    setBusy(true);setError('');setValidation(null);
    try{setValidation(await post<Validation>({action:'validate',sample,lang:currentLang()}))}
    catch(e){setValidation({ok:false,error:message(e)})}finally{setBusy(false)}
  }
  async function copy(text:string,key:string){
    const l=currentLang();
    try{await navigator.clipboard.writeText(text);setCopied(key);setTimeout(()=>setCopied(current=>current===key?'':current),4000)}
    catch{setError(t(l,'ingest.copyFailed','تعذر النسخ من المتصفح؛ انسخ الرمز يدويًا'))}
  }

  const summary=status?.summary;
  const curl=`curl -sS -X POST "${endpoint}" \\\n  -H "Authorization: Bearer $AEROPLAN_INGEST_TOKEN" \\\n  -H "Content-Type: application/json" \\\n  --data-binary @oooi.json`;
  const signed=`TS=$(date +%s)\nSIG="v1=$(printf '%s.%s' "$TS" "$(cat envelope.json)" | openssl dgst -sha256 -hmac "$TOKEN" -binary | base64 -w0)"\ncurl -sS -X POST "${endpoint}" \\\n  -H "Authorization: Bearer $TOKEN" \\\n  -H "X-AeroPlan-Timestamp: $TS" \\\n  -H "X-AeroPlan-Signature: $SIG" \\\n  -H "Content-Type: application/json" \\\n  --data-binary @envelope.json`;
  const node=`const raw = JSON.stringify({format:'acars.v1', provider:'SITA', messages:[telegram]});\nconst ts = String(Math.floor(Date.now()/1000));\nconst key = await crypto.subtle.importKey('raw', new TextEncoder().encode(TOKEN), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);\nconst mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ts+'.'+raw)));\nawait fetch(ENDPOINT, {method:'POST', headers:{'Content-Type':'application/json', authorization:'Bearer '+TOKEN,\n  'X-AeroPlan-Timestamp':ts, 'X-AeroPlan-Signature':'v1='+Buffer.from(mac).toString('base64')}, body:raw});`;
  const stat=(key:string)=>{if(!summary)return '—';const value=summary[key as keyof Summary];return value==null?'—':String(value)};

  return <div className="modulegrid">
    <section className="panel modulepanel">
      <div className="sectionhead"><h2>{t(lang,'ingest.title','استقبال OOOI من قمرة القيادة')}</h2><span className="badge ok">{t(lang,'ingest.protocol','رمز Bearer · POST فقط · 1–200 رسالة · 512 KiB')}</span></div>
      <p>{t(lang,'ingest.desc','تُرحَّل رسائل الحركة (Out / Off / On / In) تلقائيًا إلى سجل الرحلات بعد التحقق من تسلسل العدادات وقيود الأعطال. الرسالة التي يرفضها الخادم تبقى في دفتر الاستقبال بسببها ولا تُعتمد تلقائيًا.')}</p>
      <p className="hint" dir="ltr">{endpoint}</p>
      <p className="hint">{t(lang,'ingest.rateLimit','Per-token limit: 120 requests per minute. Going over it returns 429, reads no body and writes no data; the counter resets every UTC minute.')}</p>
      <p className="hint">{t(lang,'ingest.hint','POST بترويسة')} <span dir="ltr">Authorization: Bearer aero_…</span> {t(lang,'ingest.hint2','وجسم')} <span dir="ltr">{'{"messages":[…] }'}</span> — {t(lang,'ingest.hint3','حتى 200 رسالة. الحقول: registration, flightNumber, from, to, out, off, on, in، واختياريًا externalId, reference, cycles, notes, confirmOpening, openingAsOf.')}</p>
    </section>

    {error&&<p className="error" role="alert">{error}</p>}

    <section className="panel modulepanel">
      <div className="sectionhead"><h3>{t(lang,'ingest.monitor','مراقبة الاستقبال — آخر 24 ساعة')}</h3><button type="button" className="secondary" disabled={busy} onClick={()=>load().catch(e=>setError(message(e)))}>{t(lang,'ingest.reload','تحديث')}</button></div>
      {!status?<div className="empty">{statusError||t(lang,'ingest.loadingStatus','جارٍ قراءة دفتر الاستقبال…')}</div>:<>
        <section className="stats">{[['received','المستلمة'],['applied','المُرحّلة'],['failed','المتعذرة'],['conflict','التعارضات'],['successRate','نسبة الترحيل %']].map(([key,fallback])=><div className="stat" key={key}><div>{t(lang,'ingest.'+key,fallback)}</div><strong>{stat(key)}</strong></div>)}</section>
        <p className="hint">{t(lang,'ingest.summaryHint','الأرقام من دفتر الاستقبال غير القابل للتعديل: المتعذرة والتعارضات وغير الصالحة تحتاج إجراءً، والتكرار لا يُنشئ رحلة ثانية.')}</p>
        <div className="sectionhead"><h3>{t(lang,'ingest.reasons','أكثر أسباب الرفض')}</h3></div>
        {status.reasons.length?<div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.reason','السبب')}</th><th>{t(lang,'ingest.count','العدد')}</th></tr></thead><tbody>{status.reasons.map(r=><tr key={r.error}><td>{r.error}</td><td><strong>{r.count}</strong></td></tr>)}</tbody></table></div>:<p className="empty">{t(lang,'ingest.noReasons','لا يوجد رفض في هذه النافذة.')}</p>}
      </>}
    </section>

          {status&&status.reconciliation&&status.reconciliation.evaluated>0&&<section className="panel modulepanel">
        <div className="sectionhead"><h3>{t(lang,'ingest.reconcile','Planned-sector reconciliation')}</h3><span className={'badge '+(status.reconciliation.deviation||status.reconciliation.unplanned?'soon':'ok')}>{status.reconciliation.matched} / {status.reconciliation.evaluated}</span></div>
        <p className="hint">{t(lang,'ingest.reconcileHint','Each applied sector is compared with the approved operating sector plan. On time means OUT and IN are within {a} minutes of the planned departure and arrival; a deviation is reported, never written into the flight or the plan.',{a:String(ON_TIME_MINUTES)})}</p>
        <section className="stats">{[['onTime',status.reconciliation.onTime,'المطابقة في الوقت'],['deviation',status.reconciliation.deviation,'انحراف'],['unplanned',status.reconciliation.unplanned,'غير مخططة'],['noPlan',status.reconciliation.noPlan,'بلا خطة']].map(([key,value,fallback])=><div className="stat" key={String(key)}><div>{t(lang,'ingest.'+String(key),String(fallback))}</div><strong>{String(value)}</strong></div>)}</section>
        {status.reconciliation.averageOutDeviationMinutes!=null&&<p className="hint">{t(lang,'ingest.averageDeviation','Average OUT deviation')}: <span className="mono" dir="ltr">{signedMin(status.reconciliation.averageOutDeviationMinutes)}</span>{status.reconciliation.worstDeviation?<> · {t(lang,'ingest.worstDeviation','Worst')}: <span className="mono" dir="ltr">{status.reconciliation.worstDeviation.reference} {signedMin(status.reconciliation.worstDeviation.minutes)}</span></>:null}</p>}
        {status.reconciliation.unplannedSectors.length?<div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.reference','Reference')}</th><th>{t(lang,'ingest.aircraftRoute','الطائرة / القطاع')}</th><th>{t(lang,'ingest.times','OUT / الطيران')}</th></tr></thead><tbody>{status.reconciliation.unplannedSectors.map(u=><tr key={u.reference+u.out}>
          <td className="mono" dir="ltr">{u.reference||'—'}</td>
          <td><strong className="mono">{u.registration||'—'}</strong><small>{u.from&&u.to?u.from+' → '+u.to:''}</small></td>
          <td className="mono">{u.out?u.out.slice(11,16):'—'}</td>
        </tr>)}</tbody></table></div>:null}
      </section>}

      {status&&<section className="panel modulepanel">
        <div className="sectionhead"><h3>{t(lang,'ingest.messages','آخر رسائل الاستقبال')}</h3><Link className="link" href="/?section=fleet&tab=usage">{t(lang,'ingest.openFlights','الرحلات والاستخدام')}</Link></div>
      {status.messages.length?<div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.time','الاستلام')}</th><th>{t(lang,'ingest.aircraftRoute','الطائرة / القطاع')}</th><th>{t(lang,'ingest.times','OUT / الطيران')}</th><th>{t(lang,'ingest.planMatch','المطابقة المخططة')}</th><th>{t(lang,'ingest.state','الحالة')}</th><th>{t(lang,'ingest.reason','السبب')}</th><th></th></tr></thead><tbody>{status.messages.map(m=><tr key={m.eventId}>
        <td>{String(m.receivedAt||m.updated||'').slice(0,16).replace('T',' ')}<small>{m.tokenLabel}</small></td>
        <td><strong className="mono">{m.registration||'—'}</strong><small>{m.flightNumber||m.reference||m.externalId}</small><small>{m.from&&m.to?m.from+' → '+m.to:''}</small></td>
        <td className="mono">{m.out?m.out.slice(11,16):'—'}{m.airborneMinutes!=null?' / '+m.airborneMinutes+' min':''}</td>
        <td>{plannedCell(m.planned)}</td>
        <td><span className={'badge '+(STATE_TONE[m.state]||'unknown')}>{stateName(m.state)}</span></td>
        <td>{m.error||'—'}</td>
        <td><div className="opactions" style={{margin:0}}>
          {['ready','failed'].includes(m.state)&&<button type="button" className="link" disabled={busy} onClick={()=>eventAction('retry',m.eventId)}>{t(lang,'ingest.retry','إعادة الترحيل')}</button>}
          {m.state==='invalid'&&<button type="button" className="link" disabled={busy} onClick={()=>eventAction('refresh',m.eventId)}>{t(lang,'ingest.refresh','تحديث المعاينة')}</button>}
          {m.flightId&&<span className="mono" style={{fontSize:10}} dir="ltr">{m.flightId.slice(0,8)}</span>}
        </div></td>
      </tr>)}</tbody></table></div>:<p className="empty">{t(lang,'ingest.noMessages','لم تُستقبل رسالة بعد.')}</p>}
    </section>}

    {status&&<section className="panel modulepanel">
      <div className="sectionhead"><h3>{t(lang,'ingest.partials','Open partial OOOI sectors')}</h3><span className={'badge '+(status.partials.length?'soon':'ok')}>{status.partials.length}</span></div>
      <p className="hint">{t(lang,'ingest.partialsHint','OUT, OFF, ON and IN may arrive as separate reports. No flight is posted and no counter moves until all four times are known; an identical phase is idempotent and a different time for the same phase is a conflict.')}</p>
      {status.partials.length?<div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.aircraftRoute','Aircraft / sector')}</th><th>{t(lang,'ingest.recorded','Recorded')}</th><th>{t(lang,'ingest.missing','Missing')}</th><th>{t(lang,'ingest.updated','Updated')}</th></tr></thead><tbody>{status.partials.map(p=><tr key={p.sectorKey}>
        <td><strong className="mono">{p.registration||'—'}</strong><small>{p.flightNumber} {p.from}→{p.to}</small></td>
        <td className="mono">{(['out','off','on','in'] as const).filter(k=>p[k]).map(k=>k.toUpperCase()+' '+p[k].slice(11,16)).join(' · ')||'—'}</td>
        <td className="mono">{p.missing.map(k=>k.toUpperCase()).join(', ')||'—'}</td>
        <td>{p.updated.slice(0,16).replace('T',' ')}{p.tokenLabel?<small>{p.tokenLabel}</small>:null}</td>
      </tr>)}</tbody></table></div>:<p className="empty">{t(lang,'ingest.noPartials','No partial sector is open.')}</p>}
    </section>}

    <section className="panel modulepanel">
      <h3>{t(lang,'ingest.check','اختبار العقد قبل ربط البوابة')}</h3>
      <p className="hint">{t(lang,'ingest.checkDesc','يُحلَّل جسم الرسالة بالمُطابِق نفسه الذي يستخدمه المسار، وتُفحص الطائرة والتأهيل للترحيل. لا يُكتب شيء: لا سطر في الدفتر ولا رحلة.')}</p>
      <label>{t(lang,'ingest.sample','جسم الرسالة (عقد OOOI أو ظرف acars.v1)')}<textarea dir="ltr" className="mono" rows={10} value={sample} onChange={e=>{setSample(e.target.value);setValidation(null)}}/></label>
      <div className="opactions"><button type="button" className="primary" disabled={busy||!sample.trim()} onClick={validate}>{busy?t(lang,'common.working','جارٍ التنفيذ…'):t(lang,'ingest.checkRun','تحقق من العينة')}</button></div>
      {validation&&<div role="status">
        {!validation.ok?<p className="error">{t(lang,'ingest.checkFailed','العينة مرفوضة')}: {validation.error}</p>:<>
          <p className="notice">{t(lang,'ingest.checkPassed','العينة مطابقة للعقد. الصيغة: {a} · لا كتابة.',{a:String(validation.format)})}</p>
          {(validation.mapped||[]).map((m,i)=><p className="hint" key={m.kind+m.from+i}>{t(lang,'ingest.aliasApplied','Mapped')}: <span className="mono" dir="ltr">{m.from} → {m.to}</span></p>)}
          {validation.reconciliation&&validation.reconciliation.evaluated>0?<p className="hint">{t(lang,'ingest.planPreview','Planned plan')}: <span className="mono" dir="ltr">{validation.reconciliation.matched} / {validation.reconciliation.evaluated} · ±{ON_TIME_MINUTES} min</span></p>:null}
          {(validation.messages||[]).map((m,i)=><p className="hint" key={(m.externalId||m.sectorKey||'')+i}>{m.state==='partial'
            ? <span className="mono" dir="ltr">{m.registration} · {m.flightNumber} · {m.from}→{m.to} · {t(lang,'ingest.recorded','Recorded')}: {(['out','off','on','in'] as const).filter(k=>m.times?.[k]).join(', ')||'—'} · {t(lang,'ingest.missing','Missing')}: {(m.missing||[]).join(', ')||'—'}</span>
            : <span className="mono" dir="ltr">{m.registration} · {m.flightNumber} · {m.from}→{m.to} · {String(m.out||'').slice(11,16)}/{String(m.in||'').slice(11,16)} · {m.airborneMinutes} min{m.planned?.state==='matched'?' · '+m.planned.reference+' '+signedMin(m.planned.outDeviationMinutes):m.planned?.state==='unplanned'?' · '+t(lang,'ingest.matchUnplanned','Not planned'):m.planned?.state==='no_plan'?' · '+t(lang,'ingest.matchNoPlan','No plan'):''}</span>}</p>)}
          {(validation.fleet||[]).map(f=><p className={f.ready?'hint':'error'} key={f.registration}><strong>{f.registration}</strong>: {f.found?(f.ready?t(lang,'ingest.aircraftReady','جاهزة للترحيل'):t(lang,'ingest.aircraftBlocked','غير جاهزة للترحيل')+' — '+f.reason):t(lang,'ingest.aircraftMissing','التسجيل غير موجود في الأسطول')}</p>)}
        </>}
      </div>}
    </section>

    {issued&&<section className="panel modulepanel">
      <h3>{t(lang,'ingest.newToken','الرمز الجديد — يُعرض مرة واحدة')}</h3>
      <p className="notice">{t(lang,'ingest.copyNow','انسخه الآن إلى نظام مصدر الحركة. لن يُعرض مرة أخرى، ولا يمكن استرجاعه بعد الإغلاق.')}</p>
      <p dir="ltr" className="mono" style={{wordBreak:'break-all'}}>{issued.token}</p>
      <div className="opactions"><button type="button" className="primary" onClick={()=>copy(issued.token,'token')}>{copied==='token'?t(lang,'ingest.copied','تم النسخ'):t(lang,'ingest.copy','نسخ الرمز')}</button><button type="button" className="secondary" onClick={()=>setIssued(null)}>{t(lang,'common.close','إغلاق')}</button></div>
    </section>}

    <section className="panel modulepanel">
      <h3>{t(lang,'ingest.tokens','رموز الاستقبال')}</h3>
      <form onSubmit={create} className="formgrid"><label>{t(lang,'ingest.tokenName','اسم الرمز — الجهة أو النظام المستخدم')}<input required minLength={2} maxLength={80} value={label} placeholder="ACARS Gateway / Flight Ops" onChange={e=>setLabel(e.target.value)}/></label><label>{t(lang,'ingest.expiresDays','الصلاحية بالأيام')}<input type="number" min={0} max={3650} step={1} value={expiresDays} onChange={e=>setExpiresDays(e.target.value)}/></label><div className="opactions"><button type="submit" className="primary" disabled={busy||label.trim().length<2}>{busy?t(lang,'common.working','جارٍ التنفيذ…'):t(lang,'ingest.issue','إصدار رمز جديد')}</button></div></form>
      <p className="hint">{t(lang,'ingest.expiresHint','New tokens expire after 90 days unless you choose another period. 0 means no expiry and is recorded in the audit log.')}</p>
      <p className="hint">{t(lang,'ingest.signingHint','New tokens must sign every request with X-AeroPlan-Timestamp and X-AeroPlan-Signature over the exact body (300 s window). Tokens issued earlier keep bearer-only until you require signing here, so a gateway can move one token at a time.')}</p>
      {!tokens?<div className="empty">{t(lang,'ingest.loading','جارٍ قراءة الرموز…')}</div>:tokens.length?<div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.name','الاسم')}</th><th>{t(lang,'ingest.issued','أُصدر')}</th><th>{t(lang,'ingest.lastUsed','آخر استخدام')}</th><th>{t(lang,'ingest.tokenMessages','رسائل 24س')}</th><th>{t(lang,'ingest.expires','ينتهي')}</th><th>{t(lang,'ingest.signing','التوقيع')}</th><th>{t(lang,'ingest.status','الحالة')}</th><th></th></tr></thead><tbody>{tokens.map(tk=><tr key={tk.id}><td>{tk.label}<small>{tk.created_by}</small></td><td>{tk.created.slice(0,16).replace('T',' ')}</td><td>{tk.last_used_at?tk.last_used_at.slice(0,16).replace('T',' '):t(lang,'ingest.unused','لم يُستخدم')}</td><td>{status?.tokens?.[tk.id]??'—'}</td><td>{tk.expires_at?(tk.expires_at<=new Date().toISOString()?<span className="badge overdue">{t(lang,'ingest.expiresExpired','منتهي')}</span>:tk.expires_at.slice(0,16).replace('T',' ')):<span className="badge unknown">{t(lang,'ingest.expiresNever','بلا انتهاء')}</span>}</td><td>{Number(tk.require_signature)===1?<span className="badge ok">{t(lang,'ingest.signingRequired','موقّع إلزامي')}</span>:<span className="badge unknown">{t(lang,'ingest.signingOptional','Bearer فقط')}</span>}</td><td>{tk.revoked_at?<span className="badge unknown">{t(lang,'ingest.revoked','ملغى')}</span>:<span className="badge ok">{t(lang,'ingest.active','فعّال')}</span>}</td><td>{!tk.revoked_at&&<div className="opactions" style={{margin:0}}>{Number(tk.require_signature)!==1&&<button type="button" className="link" disabled={busy} onClick={()=>requireSignature(tk.id)}>{t(lang,'ingest.requireSigning','فرض التوقيع')}</button>}<button type="button" className="link" disabled={busy} onClick={()=>revoke(tk.id)}>{t(lang,'common.revoke','إلغاء')}</button></div>}</td></tr>)}</tbody></table></div>:<p className="empty">{t(lang,'ingest.none','لم يُصدر رمز استقبال بعد.')}</p>}
      <p className="hint">{t(lang,'ingest.revokeNote','الإلغاء يسري فورًا على الطلب التالي. الرموز لا تُحفظ في النسخ الاحتياطية؛ بعد الاستعادة أصدر رمزًا جديدًا وألغِ القديم في النظام المصدر.')}</p>
    </section>

    <section className="panel modulepanel">
      <h3>{t(lang,'ingest.aliases','Alias map')}</h3>
      <p className="hint">{t(lang,'ingest.aliasesHint','Translate the registration and station spellings a source system sends into the airline file values before validation. A registration alias must point at an existing aircraft; removal keeps the audit history.')}</p>
      <form onSubmit={createAlias} className="formgrid">
        <label>{t(lang,'ingest.aliasKind','Type')}<select value={aliasKind} onChange={e=>setAliasKind(e.target.value==='station'?'station':'registration')}><option value="registration">{t(lang,'ingest.aliasRegistration','Aircraft registration')}</option><option value="station">{t(lang,'ingest.aliasStation','Station')}</option></select></label>
        <label>{t(lang,'ingest.aliasFrom','Source value')}<input dir="ltr" required maxLength={20} value={aliasFrom} placeholder={aliasKind==='registration'?'PTR - JO':'XXX'} onChange={e=>setAliasFrom(e.target.value)}/></label>
        <label>{t(lang,'ingest.aliasTo','Canonical value')}<input dir="ltr" required maxLength={20} value={aliasTo} placeholder={aliasKind==='registration'?'JY-RAR':'AMM'} onChange={e=>setAliasTo(e.target.value)}/></label>
        <label>{t(lang,'ingest.aliasNote','Note')}<input maxLength={200} value={aliasNote} onChange={e=>setAliasNote(e.target.value)}/></label>
        <div className="opactions"><button type="submit" className="primary" disabled={busy||aliasFrom.trim().length<3||aliasTo.trim().length<3}>{busy?t(lang,'common.working','جارٍ التنفيذ…'):t(lang,'ingest.aliasAdd','Add map')}</button></div>
      </form>
      {aliases.length?<div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.aliasKind','Type')}</th><th>{t(lang,'ingest.aliasFrom','Source value')}</th><th>{t(lang,'ingest.aliasTo','Canonical value')}</th><th>{t(lang,'ingest.aliasNote','Note')}</th><th></th></tr></thead><tbody>{aliases.map(a=><tr key={a.id}><td>{a.kind==='registration'?t(lang,'ingest.aliasRegistration','Aircraft registration'):t(lang,'ingest.aliasStation','Station')}</td><td className="mono" dir="ltr">{a.from}</td><td className="mono" dir="ltr">{a.to}</td><td>{a.note||'—'}</td><td><button type="button" className="link" disabled={busy} onClick={()=>removeAlias(a.id)}>{t(lang,'ingest.aliasRemove','Remove')}</button></td></tr>)}</tbody></table></div>:<p className="empty">{t(lang,'ingest.aliasNone','No alias map yet; source values must match the fleet and station codes exactly.')}</p>}
    </section>

    <section className="panel modulepanel">
      <details>
        <summary><strong>{t(lang,'ingest.snippets','مقتطفات ربط جاهزة')}</strong></summary>
        <div className="sectionhead"><h4>{t(lang,'ingest.canonical','العقد الكنسي — Bearer')}</h4><button type="button" className="link" onClick={()=>copy(curl,'curl')}>{copied==='curl'?t(lang,'ingest.copied','تم النسخ'):t(lang,'ingest.copy','نسخ')}</button></div>
        <pre dir="ltr" className="mono">{curl}</pre>
        <div className="sectionhead"><h4>{t(lang,'ingest.signed','ظرف acars.v1 — موقّع')}</h4><button type="button" className="link" onClick={()=>copy(signed,'signed')}>{copied==='signed'?t(lang,'ingest.copied','تم النسخ'):t(lang,'ingest.copy','نسخ')}</button></div>
        <pre dir="ltr" className="mono">{signed}</pre>
        <div className="sectionhead"><h4>{t(lang,'ingest.node','بوابة Node — HMAC')}</h4><button type="button" className="link" onClick={()=>copy(node,'node')}>{copied==='node'?t(lang,'ingest.copied','تم النسخ'):t(lang,'ingest.copy','نسخ')}</button></div>
        <pre dir="ltr" className="mono">{node}</pre>
      </details>
    </section>

    <section className="panel modulepanel">
      <details>
        <summary><strong>{t(lang,'ingest.contract','العقد الكامل وقاموس الرفض')}</strong></summary>
        <div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.field','الحقل')}</th><th>{t(lang,'ingest.rule','القاعدة')}</th></tr></thead><tbody>
          <tr><td className="mono">registration</td><td>{t(lang,'ingest.ruleRegistration','إلزامي — كما في بطاقة الطائرة، ولا يقبل التسجيل النائب')}</td></tr>
          <tr><td className="mono">flightNumber / from / to</td><td>{t(lang,'ingest.ruleSector','إلزامية — رقم الرحلة حتى 30 حرفًا، ومحطتان مختلفتان')}</td></tr>
          <tr><td className="mono">out / off / on / in</td><td>{t(lang,'ingest.ruleTimes','UTC بصيغة YYYY-MM-DDTHH:mm:ss.sssZ وبالترتيب OUT ≤ OFF ≤ ON ≤ IN')}</td></tr>
          <tr><td className="mono">partial reports</td><td>{t(lang,'ingest.rulePartial','A report may carry any subset of the four times (OUT ≤ OFF ≤ ON ≤ IN among those present); the sector posts only when all four are known')}</td></tr>
          <tr><td className="mono">sectorKey</td><td>{t(lang,'ingest.ruleSectorKey','Optional for full messages — ties split reports of one sector together; default is registration, flight, route and date')}</td></tr>
          <tr><td className="mono">externalId / reference</td><td>{t(lang,'ingest.ruleIdentity','اختيارية — هوية ثابتة تمنع التكرار؛ ومرجع القطاع المُرحّل')}</td></tr>
          <tr><td className="mono">cycles</td><td>{t(lang,'ingest.ruleCycles','اختياري — عدد صحيح 1–100، والافتراضي دورة لكل قطاع')}</td></tr>
          <tr><td className="mono">confirmOpening / openingAsOf</td><td>{t(lang,'ingest.ruleOpening','لازمان لأول قطاع على سجل عدادات غير مفتوح، ويُرسلان داخل الرسالة نفسها')}</td></tr>
          <tr><td className="mono">format: acars.v1</td><td>{t(lang,'ingest.ruleAcars','ظرف موقّع بـ HMAC-SHA256 على البايتات المرسلة، ونافذة 300 ثانية')}</td></tr>
          <tr><td className="mono">rate limit</td><td>{t(lang,'ingest.ruleRate','120 طلبًا في الدقيقة لكل رمز؛ الزيادة تُرجع 429 ولا تقرأ الجسم ولا تكتب شيئًا')}</td></tr>
          <tr><td className="mono">X-AeroPlan-Signature</td><td>{t(lang,'ingest.ruleCanonicalSignature','الرموز الجديدة توقّع البايتات نفسها: طابع زمني يونكس (300 ثانية) وتوقيع HMAC-SHA256 على `<unix>.<body>` بمفتاح الرمز')}</td></tr>
        </tbody></table></div>
        <div className="tablewrap"><table><thead><tr><th>{t(lang,'ingest.rejection','سبب الرفض')}</th><th>{t(lang,'ingest.fix','ما يلزم')}</th></tr></thead><tbody>
          <tr><td>{t(lang,'ingest.errOrder','ترتيب أوقات OOOI غير صحيح')}</td><td>{t(lang,'ingest.fixOrder','صحّح الأوقات أو المنطقة الزمنية؛ كل الأوقات UTC')}</td></tr>
          <tr><td>{t(lang,'ingest.errPartial','رسالة ACARS جزئية (يلزم OUT وOFF وON وIN)')}</td><td>{t(lang,'ingest.fixPartial','أرسل القطاع كاملًا؛ الإرسال الجزئي غير مدعوم بعد')}</td></tr>
          <tr><td>{t(lang,'ingest.errRegistration','تسجيل الطائرة غير موجود أو غير فريد')}</td><td>{t(lang,'ingest.fixRegistration','طابق التسجيل مع بطاقة الطائرة، أو صحّح البطاقة أولًا')}</td></tr>
          <tr><td>{t(lang,'ingest.errMaintenance','الطائرة تحت الصيانة أو مخزنة')}</td><td>{t(lang,'ingest.fixMaintenance','أعد الطائرة للخدمة ثم أعد إرسال الرسالة من الشاشة')}</td></tr>
          <tr><td>{t(lang,'ingest.errDefect','توجد قيود أعطال أو مؤجلات')}</td><td>{t(lang,'ingest.fixDefect','راجع القيود وسجّل استثناءً موثقًا؛ لا يُعتمد تلقائيًا')}</td></tr>
          <tr><td>{t(lang,'ingest.errReference','مرجع القطاع مُرحّل بالفعل')}</td><td>{t(lang,'ingest.fixReference','استخدم externalId مختلفًا لكل قطاع؛ التكرار المطابق لا يضر')}</td></tr>
          <tr><td>{t(lang,'ingest.errOverlap','تداخل مع الرحلة السابقة للطائرة')}</td><td>{t(lang,'ingest.fixOverlap','رتّب الترحيل زمنيًا أو صحّح أوقات القطاع السابق')}</td></tr>
          <tr><td>{t(lang,'ingest.errToken','رمز الاستقبال غير صالح أو أُلغي')}</td><td>{t(lang,'ingest.fixToken','أصدر رمزًا جديدًا وحدّث خزنة أسرار البوابة')}</td></tr>
          <tr><td>{t(lang,'ingest.errSignature','توقيع الطلب لا يطابق الحمولة أو الرمز')}</td><td>{t(lang,'ingest.fixSignature','وقّع البايتات المرسلة نفسها، وتحقق من ساعة الخادم')}</td></tr>
        </tbody></table></div>
      </details>
    </section>

    <section className="panel modulepanel">
      <h3>{t(lang,'ingest.howProcessed','كيف تُعالج الرسالة')}</h3>
      <ol className="hint"><li>{t(lang,'ingest.step1','تُخزَّن الرسالة في دفتر استقبال غير قابل للتعديل ببصمة محتواها.')}</li><li>{t(lang,'ingest.step2','تكرار الرسالة نفسها لا يكرر الرحلة؛ ويُعدّ نجاحًا.')}</li><li>{t(lang,'ingest.step3','نفس الهوية ببيانات مختلفة = تعارض يتطلب تصحيحًا معتمدًا، لا استبدالًا صامتًا.')}</li><li>{t(lang,'ingest.step4','أي رفض من قواعد الطائرة (أعطال، MEL، تسلسل عدادات، صيانة أو تخزين) يُسجل كفشل بسبب ظاهر في هذه الشاشة، ويمكن إعادة ترحيله بعد المعالجة.')}</li><li>{t(lang,'ingest.step5','يجوز أن تصل الأوقات الأربعة كتقارير منفصلة بمفتاح قطاع واحد؛ تُدمج بأمان وتُرحّل مرة واحدة عند اكتمال آخر مرحلة.')}</li></ol>
    </section>
  </div>;
}

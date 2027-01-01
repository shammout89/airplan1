import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t, tr} from '../../lib/i18n';
import {leaseReference} from '../../lib/lease-view';
import {COLORS} from '../../lib/design-tokens';
import {CheckCircle2, XCircle, AlertTriangle, Download, RefreshCw, Search, Copy, Trash2, ExternalLink, FileJson, FileSpreadsheet, Clock, Plane, ShieldCheck, Package, Wrench, FileText, ChevronRight} from 'lucide-react';

export default function ReturnToLessorPackage({permissions, onNavigate}:{permissions:string[]; onNavigate?:(tab:string)=>void}){
  const {lang}=useLanguage();
  const canGenerate=permissions.includes('read');
  const [aircraft,setAircraft]=useState<any[]>([]);
  const [contracts,setContracts]=useState<any[]>([]);
  const [aircraftId,setAircraftId]=useState('');
  const [sign,setSign]=useState(false);
  const [pkg,setPkg]=useState<any>(null);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [tokens,setTokens]=useState<any[]>([]);
  const [tokenLabel,setTokenLabel]=useState('');
  const [tokenDays,setTokenDays]=useState(90);
  const [tokenBusy,setTokenBusy]=useState(false);
  const [newToken,setNewToken]=useState('');
  const [section,setSection]=useState<'ad'|'components'|'reserve'|'evidence'|'assumptions'>('ad');
  const [q,setQ]=useState('');
  const [records,setRecords]=useState<any[]>([]);
  const [comparison,setComparison]=useState<any>(null);
  const [ackBy,setAckBy]=useState('');
  const [ackNote,setAckNote]=useState('');
  const [deliveryTo,setDeliveryTo]=useState('');
  const [deliveryMethod,setDeliveryMethod]=useState('email');
  const [deliveryRef,setDeliveryRef]=useState('');
  const [rejectReasons,setRejectReasons]=useState<Record<string,string>>({});

  async function loadTokens(){try{const r=await apiFetch('/api/lessor-portal/tokens');const j:any=await r.json();if(r.ok)setTokens(j.tokens||[])}catch{}}
  useEffect(()=>{loadTokens()},[]);

  useEffect(()=>{(async()=>{try{const [lr,cr]=await Promise.all([apiFetch('/api/leasing'),apiFetch('/api/control?kind=lease_contract')]);const j:any=await lr.json();if(!lr.ok)throw Error(j.error);const cj:any=await cr.json().catch(()=>({}));const planes=j.aircraft||[];setAircraft(planes);const controlRows=Array.isArray(cj.items)?cj.items.filter((x:any)=>x.kind==='lease_contract'):[];const leasingRows=(Array.isArray(j.contracts)?j.contracts:[]).map((c:any)=>({id:c.contractId||c.id,code:c.code,data:{reference:c.reference,lessor:c.lessor}}));const merged=[...controlRows];for(const row of leasingRows)if(row.id&&!merged.some((x:any)=>x.id===row.id))merged.push(row);setContracts(merged);if(planes[0])setAircraftId(planes[0].id)}catch(e:any){setError(e.message)}finally{setLoading(false)}})()},[]);

  async function generate(){
    if(!aircraftId)return;
    setBusy(true);setError('');setPkg(null);
    try{
      const r=await apiFetch('/api/return-package',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({aircraftId,sign})}),j:any=await r.json();
      if(!r.ok)throw Error(j.error);
      setPkg(j.package);
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  async function loadRecords(id=aircraftId){ if(!id){setRecords([]);return} try{ const r=await apiFetch('/api/return-package?aircraftId='+encodeURIComponent(id)+'&records=1'); const j:any=await r.json(); if(r.ok)setRecords(j.records||[]); }catch{} }
  async function lifecycle(action:string,row:any,extra:any={}){
    setBusy(true);setError('');
    try{
      const body=action==='save'?{action:'save',aircraftId,sign}:{action,id:row?.id,etag:row?.etag,aircraftId,...extra};
      const r=await apiFetch('/api/return-package',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j:any=await r.json();
      if(!r.ok)throw Error(j.error||'error');
      await loadRecords();
      if(action==='reject'&&row?.id)setRejectReasons(prev=>{const next={...prev};delete next[row.id];return next});
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  async function compareWith(row:any){
    if(!aircraftId)return;setBusy(true);setError('');
    try{
      const r=await apiFetch('/api/return-package',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'compare',aircraftId,baselineId:row.id})});const j:any=await r.json();
      if(!r.ok)throw Error(j.error||'error');
      setComparison(j);
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  async function compareLatest(){
    if(!aircraftId)return;setBusy(true);setError('');
    try{
      const r=await apiFetch('/api/return-package',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'compare',aircraftId})});const j:any=await r.json();
      if(!r.ok)throw Error(j.error||'error');
      setComparison(j);
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }
  function downloadPdf(){ if(!aircraftId)return; window.open('/api/return-package?aircraftId='+encodeURIComponent(aircraftId)+'&pdf=1','_blank'); }
  function downloadVersionPdf(row:any){ if(!aircraftId||!row?.id)return; window.open('/api/return-package?aircraftId='+encodeURIComponent(aircraftId)+'&id='+encodeURIComponent(row.id)+'&pdf=1','_blank'); }
  useEffect(()=>{loadRecords(aircraftId)},[aircraftId]);
  async function reload(){ if(!aircraftId)return; setBusy(true); setError(''); try{ const r=await apiFetch('/api/return-package?aircraftId='+encodeURIComponent(aircraftId)); const j:any=await r.json(); if(!r.ok)throw Error(j.error); setPkg(j.package);}catch(e:any){setError(e.message)}finally{setBusy(false)} }
  async function createToken(){
    if(!tokenLabel.trim()||!aircraftId)return;
    setTokenBusy(true);setNewToken('');
    try{
      const r=await apiFetch('/api/lessor-portal/tokens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({label:tokenLabel.trim(),aircraftId,expiresInDays:tokenDays})});const j:any=await r.json();
      if(!r.ok)throw Error(j.error);
      setNewToken(j.token);setTokenLabel('');loadTokens();
    }catch(e:any){setError(e.message)}finally{setTokenBusy(false)}
  }
  async function revokeToken(id:string){
    setTokenBusy(true);
    try{
      const r=await apiFetch('/api/lessor-portal/tokens',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'revoke',id})});const j:any=await r.json();
      if(!r.ok)throw Error(j.error);
      loadTokens();
    }catch(e:any){setError(e.message)}finally{setTokenBusy(false)}
  }
  function copyLink(){
    if(!newToken)return;
    const url=window.location.origin+'/lessor-portal?token='+encodeURIComponent(newToken);
    navigator.clipboard?.writeText(url);
  }
  function downloadJson(){
    if(!pkg)return;
    const blob=new Blob([JSON.stringify(pkg,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=`return-package-${String(pkg.aircraftName||pkg.aircraftId).replace(/[^\\w.-]+/g,'_')}-${String(pkg.generatedAt).slice(0,10)}.json`;
    a.click();URL.revokeObjectURL(url);
  }
  function downloadCsv(){
    if(!pkg)return;
    const rows:string[]=['section,state,summary'];
    for(const sec of pkg.sections||[]){ for(const item of sec.items||[]){ rows.push([sec.kind,item.state,String(item.summary||'').replace(/"/g,'""')].map(v=>`"${v}"`).join(',')); } }
    rows.push(''); rows.push('total,key,value');
    for(const [k,v] of Object.entries(pkg.totals||{})) rows.push(`totals,${k},${v}`);
    const blob=new Blob([rows.join('\n')],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=`return-package-${String(pkg.aircraftName||pkg.aircraftId).replace(/[^\\w.-]+/g,'_')}-${String(pkg.generatedAt).slice(0,10)}.csv`;
    a.click();URL.revokeObjectURL(url);
  }
  function printPkg(){ if(!pkg)return; window.print(); }

  const stat=(label:string,value:any)=> <div className="stat" key={label}><div>{label}</div><strong>{value==null?'—':String(value)}</strong></div>;
  const viaFallback:Record<string,string>={direct:'رابط مباشر',task:'مهمة',execution:'سجل تنفيذ',work_card:'بطاقة عمل',package:'حزمة عمل',program:'إصدار برنامج',assembly:'تجميعة',deferral:'تأجيل / إصلاح',ad_citation:'استشهاد امتثال AD'};
  const viaLabel=(via:string)=>t(lang,'returnpkg.via.'+via,viaFallback[via]||via);
  const checkFallback:Record<string,string>={ad_compliance:'امتثال التوجيهات',components:'المكوّنات',evidence:'الشواهد',lease_contract:'عقد الإيجار',reserve:'احتياطي الصيانة'};
  const checkLabel=(key:string)=>t(lang,'returnpkg.check.'+key,checkFallback[key]||key);

  const uuidLike=(value:unknown)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value??'').trim());
  const readable=(value:unknown)=>{const text=String(value??'').trim();return text&&!uuidLike(text)?text:'';};
  const planeName=(a:any)=>{for(const value of [a?.registration,a?.tailNumber,a?.data?.registration,a?.data?.tailNumber,a?.name,a?.data?.name]){const text=readable(value);if(text)return text;}return '';};
  const aircraftName=(id:string)=>planeName(aircraft.find(a=>a.id===id))||(pkg&&pkg.aircraftId===id?readable(pkg.aircraftName):'')||'—';
  const pkgPlaneName=()=>pkg?aircraftName(pkg.aircraftId):'—';
  const leaseRef=(id:string|null|undefined)=>{if(!id)return '—';const c=contracts.find(x=>x.id===id);return c?leaseReference(c):'—';};
  const sectionKeys:Record<string,string>={ad_compliance:'ad',components:'components',maintenance_reserve:'reserve',evidence:'evidence'};
  const sectionFallback:Record<string,string>={ad:'امتثال التوجيهات',components:'حالة المكوّنات',reserve:'احتياطي الصيانة',evidence:'الشواهد المنشورة'};
  const sectionLabelFor=(s:any)=>{if(!s)return '';const key=sectionKeys[s.kind]||s.kind;return t(lang,'returnpkg.section.'+key,sectionFallback[key]||String(s.label||s.kind));};
  const totals=pkg?.totals||{};
  const readiness=pkg?.readiness;
  const sections=pkg?.sections||[];
  const sectionKinds:Record<string,string>={ad:'ad_compliance',components:'components',reserve:'maintenance_reserve',evidence:'evidence'};
  const currentSection=sections.find((s:any)=>s.kind===(sectionKinds[section]||section))||sections[0];

  const filteredItems=(items:any[])=>{
    if(!q.trim())return items;
    const qq=q.toLowerCase();
    return items.filter((it:any)=>String(it.summary||'').toLowerCase().includes(qq) || String(it.state||'').toLowerCase().includes(qq) || String(it.viaLabel||'').toLowerCase().includes(qq));
  };

  const stateText=(state:string)=>t(lang,'returnpkg.state.'+String(state||'').toLowerCase(),String(state||''));
  const statusText=(status:string)=>t(lang,'returnpkg.status.'+String(status||'').toLowerCase(),String(status||''));

  // English presentation for readiness details/blockers derived from the same checks.
  const checkDetail=(c:any)=>{
    if(lang!=='en')return c.detail;
    switch(c.key){
      case 'ad_compliance': return c.ok?'No pending or overdue directives':[Number(totals.adOverdue||0)>0?`${totals.adOverdue} overdue directive(s)`: '',Number(totals.adPending||0)>0?`${totals.adPending} pending or unverified directive(s)`:''].filter(Boolean).join(' · ');
      case 'components': return c.ok?'No components at limit':`${totals.componentsExpired||0} at limit · ${totals.componentsCritical||0} critical`;
      case 'evidence': return c.ok?`${totals.evidencePublished||0} published evidence`:'No published evidence';
      case 'lease_contract': return c.ok?'Approved lease contract':'No approved lease contract';
      case 'reserve': return totals.reserveOutstanding==null?'No reserve data':Number(totals.reserveOutstanding)<=0?'No outstanding reserve':`Outstanding: ${totals.reserveOutstanding}`;
      default: return c.detail;
    }
  };
  const blockerText=(b:string)=>{const c=(readiness?.checks||[]).find((x:any)=>!x.ok&&x.detail===b);return lang==='en'&&c?checkDetail(c):b;};

  // The package file keeps its stored Arabic summaries; English mode translates the
  // fixed wording so the screen shows English labels and values only.
  const summaryEn=(text:string)=>String(text||'')
    .replace('تعذر احتساب احتياطي الصيانة من بيانات العقد والرحلات المسجلة','Maintenance reserve could not be calculated from the contract and flight data')
    .replaceAll('تعذر احتساب العمر','Unable to calculate life')
    .replaceAll('بلغ حد العمر','Life limit reached')
    .replaceAll('قريب من الحد','Near limit')
    .replaceAll('ضمن الحدود المسجلة','Within recorded limits')
    .replaceAll('لا حدود مسجلة','No recorded limits')
    .replaceAll(' · التالي ',' · Next ')
    .replaceAll(' · تجاوز الموعد',' · Overdue')
    .replaceAll(' · المتبقي ',' · Remaining ')
    .replaceAll(' يوم',' days')
    .replaceAll('المستحق ','Accrued ')
    .replaceAll('/ السقف ','/ Cap ')
    .replaceAll(' · المتوقع عند الإرجاع ',' · Projected at redelivery ')
    .replaceAll('إصدار ','Rev ');
  const itemSummary=(item:any)=>lang==='en'?summaryEn(item.summary):String(item.summary||'');

  const stateBadge=(state:string)=>{
    const s=String(state||'').toLowerCase();
    if(['compliant','within','published','accruing','ok'].includes(s)) return 'ok';
    if(['expired','overdue','critical'].includes(s)) return 'overdue';
    if(['due_soon','soon','capped'].includes(s)) return 'soon';
    return '';
  };

  const tokenStateBadge=(state:string)=> state==='active'?'ok':'overdue';

  return <div className="modulegrid">
    <div className="programhero">
      <div>
        <div className="eyebrow">RETURN-TO-LESSOR PACKAGE</div>
        <h2>{t(lang,'returnpkg.title','حزمة الإرجاع للمؤجّر')}</h2>
        <p>{t(lang,'returnpkg.desc','امتثال التوجيهات + حالة المكوّنات + احتياطي الصيانة + الشواهد المنشورة في ملف واحد قابل للتحقق.')}</p>
      </div>
      {pkg && <span className={readiness?.ready?'badge ok':'badge soon'} style={{alignSelf:'center'}}>{readiness?.ready?t(lang,'returnpkg.ready','جاهز'):t(lang,'returnpkg.notReady','غير جاهز')}</span>}
    </div>

    <div className="opactions" style={{flexWrap:'wrap',gap:8}}>
      <label>{t(lang,'returnpkg.aircraft','الطائرة')}<select value={aircraftId} onChange={e=>setAircraftId(e.target.value)} disabled={loading||busy}><option value="">{t(lang,'common.select','—')}</option>{aircraft.map(a=><option key={a.id} value={a.id}>{planeName(a)||'—'}</option>)}</select></label>
      <label style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={sign} onChange={e=>setSign(e.target.checked)} disabled={busy}/>{t(lang,'returnpkg.sign','توقيع الحزمة بمفتاح ختم التدقيق')}</label>
      <button type="button" className="primary" onClick={generate} disabled={busy||!aircraftId}>{busy?t(lang,'common.saving','جارٍ…'):t(lang,'returnpkg.generate','توليد الحزمة')}</button>
      <button type="button" className="secondary" onClick={()=>lifecycle('save',null)} disabled={busy||!aircraftId}>{t(lang,'returnpkg.saveVersion','حفظ إصدار جديد')}</button>
      {aircraftId&&<button type="button" className="secondary" onClick={downloadPdf}><FileText size={14}/> PDF</button>}
      {aircraftId&&records.length>0&&<button type="button" className="secondary" onClick={compareLatest} disabled={busy}>{t(lang,'returnpkg.compare','مقارنة بالإصدار السابق')}</button>}
      {pkg&&<>
        <button type="button" className="secondary" onClick={downloadJson} title={t(lang,'returnpkg.download','تنزيل JSON')}><FileJson size={14}/> {t(lang,'returnpkg.download','تنزيل JSON')}</button>
        <button type="button" className="secondary" onClick={downloadCsv} title="CSV"><FileSpreadsheet size={14}/> CSV</button>
        <button type="button" className="secondary" onClick={reload} disabled={busy} title={t(lang,'lease.refresh','تحديث')}><RefreshCw size={14}/></button>
      </>}
      {onNavigate && <>
        <button type="button" className="secondary" onClick={()=>onNavigate('leasing')} title={t(lang,'nav.leasing','عقود الإيجار')}><ExternalLink size={14}/> {t(lang,'nav.leasing','عقود الإيجار')}</button>
        <button type="button" className="secondary" onClick={()=>onNavigate('ad_directives')} title={t(lang,'nav.ad_directives','التوجيهات')}><ExternalLink size={14}/> {t(lang,'nav.ad_directives','التوجيهات')}</button>
        <button type="button" className="secondary" onClick={()=>onNavigate('documents')} title={t(lang,'nav.documents','الوثائق')}><ExternalLink size={14}/> {t(lang,'nav.documents','الوثائق')}</button>
      </>}
    </div>

    {!canGenerate&&<div className="error" role="alert">{t(lang,'returnpkg.noAccess','لا تملك صلاحية قراءة بيانات الحزمة.')}</div>}
    {error&&<div className="error" role="alert">{error}</div>}
    {loading&&<p>{t(lang,'common.loading','جارٍ التحميل…')}</p>}

    {aircraftId&&<section className="panel">
      <div className="sectionhead"><h2>{t(lang,'returnpkg.lifecycle','إصدارات الحزمة واعتمادها وتسليمها')}</h2><span className="badge">{records.length} {t(lang,'returnpkg.versions','إصدار')}</span></div>
      <div className="tablewrap"><table><thead><tr><th>{t(lang,'returnpkg.version','الإصدار')}</th><th>{t(lang,'returnpkg.status','الحالة')}</th><th>{t(lang,'returnpkg.generatedAt','تاريخ التوليد')}</th><th>{t(lang,'returnpkg.actions','إجراءات')}</th></tr></thead><tbody>
        {records.map((row:any)=>{
          const latest=Number(row.data.version)===Math.max(...records.map((r:any)=>Number(r.data.version)||0));
          return <tr key={row.id}><td className="mono">v{row.data.version}</td><td>{statusText(row.data.status)}
            {row.data.rejectionReason&&<small style={{display:'block',color:COLORS.dangerStrong}}>{t(lang,'returnpkg.rejectReason','سبب الرفض')}: {row.data.rejectionReason}</small>}
            {row.data.lessorAck&&<small style={{display:'block'}}>{row.data.lessorAck.receivedBy}{row.data.lessorAck.note?` · ${row.data.lessorAck.note}`:''}</small>}
            {row.data.delivery&&<small style={{display:'block'}}>{row.data.delivery.recipient} · {row.data.delivery.method}{row.data.delivery.reference?` · ${row.data.delivery.reference}`:''}</small>}
          </td><td className="mono">{String(row.data.payload?.generatedAt||row.created||'').slice(0,10)}</td><td>
            <button type="button" className="secondary" disabled={busy} onClick={()=>downloadVersionPdf(row)}><FileText size={12}/> {t(lang,'returnpkg.versionPdf','PDF للإصدار')}</button>
            <button type="button" className="secondary" disabled={busy} onClick={()=>compareWith(row)}>{t(lang,'returnpkg.compareSelected','مقارنة مع الحزمة الحالية')}</button>
            {latest&&(row.data.status==='draft'||row.data.status==='rejected')?<button type="button" className="secondary" disabled={busy} onClick={()=>lifecycle('submit',row)}>{t(lang,'returnpkg.submit','إرسال للاعتماد')}</button>:null}
            {latest&&row.data.status==='submitted'?<><button type="button" className="secondary" disabled={busy} onClick={()=>lifecycle('approve',row)}>{t(lang,'returnpkg.approve','اعتماد')}</button><input placeholder={t(lang,'returnpkg.rejectReason','سبب الرفض')} value={rejectReasons[row.id]||''} onChange={e=>setRejectReasons(prev=>({...prev,[row.id]:e.target.value}))}/><button type="button" className="secondary" disabled={busy||!String(rejectReasons[row.id]||'').trim()} onClick={()=>lifecycle('reject',row,{reason:rejectReasons[row.id]||''})}>{t(lang,'returnpkg.reject','رفض')}</button></>:null}
            {latest&&row.data.status==='approved'?<><input placeholder={t(lang,'returnpkg.ackBy','مستلم المؤجر')} value={ackBy} onChange={e=>setAckBy(e.target.value)}/><input placeholder={t(lang,'returnpkg.ackNote','ملاحظة الإقرار')} value={ackNote} onChange={e=>setAckNote(e.target.value)}/><button type="button" className="secondary" disabled={busy} onClick={()=>lifecycle('acknowledge',row,{receivedBy:ackBy,note:ackNote})}>{t(lang,'returnpkg.ack','إقرار المؤجر')}</button></>:null}
            {latest&&(row.data.status==='approved'||row.data.status==='acknowledged')?<><input placeholder={t(lang,'returnpkg.deliveryTo','جهة التسليم')} value={deliveryTo} onChange={e=>setDeliveryTo(e.target.value)}/><select value={deliveryMethod} onChange={e=>setDeliveryMethod(e.target.value)}><option value="email">Email</option><option value="portal">Portal</option><option value="courier">Courier</option></select><input placeholder={t(lang,'returnpkg.deliveryRef','مرجع الإرسال')} value={deliveryRef} onChange={e=>setDeliveryRef(e.target.value)}/><button type="button" className="secondary" disabled={busy} onClick={()=>lifecycle('deliver',row,{recipient:deliveryTo,method:deliveryMethod,reference:deliveryRef})}>{t(lang,'returnpkg.deliver','تسجيل التسليم')}</button></>:null}
          </td></tr>})}
        {!records.length&&<tr><td colSpan={4}>{t(lang,'returnpkg.noVersions','لا إصدارات محفوظة بعد.')}</td></tr>}
      </tbody></table></div>
    </section>}
    {comparison&&(()=>{const cmp=comparison.comparison||{};const totals=cmp.totals||[];const secs=cmp.sections||[];return <section className="panel"><div className="sectionhead"><h2>{t(lang,'returnpkg.compareTitle','مقارنة الحزمة')}{comparison.baselineVersion?` · v${comparison.baselineVersion}`:''}</h2><button type="button" className="secondary" onClick={()=>setComparison(null)}>{t(lang,'common.close','إغلاق')}</button></div>
      <div style={{display:'grid',gap:8}}>
        <div>{t(lang,'returnpkg.before','قبل')}: {cmp.readyBefore?t(lang,'returnpkg.ready','جاهز'):t(lang,'returnpkg.notReady','غير جاهز')} → {t(lang,'returnpkg.after','بعد')}: {cmp.readyAfter?t(lang,'returnpkg.ready','جاهز'):t(lang,'returnpkg.notReady','غير جاهز')}</div>
        {(cmp.blockersAdded?.length>0||cmp.blockersRemoved?.length>0)&&<div>{t(lang,'returnpkg.blockers','موانع')}: {[...(cmp.blockersAdded||[]).map((b:string)=>'+ '+b),...(cmp.blockersRemoved||[]).map((b:string)=>'- '+b)].join(' · ')}</div>}
        {totals.length>0&&<div className="tablewrap"><table><thead><tr><th>{t(lang,'returnpkg.compareTitle','مقارنة الحزمة')}</th><th>{t(lang,'returnpkg.before','قبل')}</th><th>{t(lang,'returnpkg.after','بعد')}</th></tr></thead><tbody>{totals.map((trow:any)=><tr key={trow.key}><td className="mono">{trow.key}</td><td>{String(trow.before)}</td><td>{String(trow.after)}</td></tr>)}</tbody></table></div>}
        {secs.length>0?<ul className="plainlist">{secs.map((s:any)=><li key={s.kind}>{s.label} · {t(lang,'returnpkg.changed','متغير')}: {s.changes.length} · {t(lang,'returnpkg.added','مضاف')}: {s.added.length} · {t(lang,'returnpkg.removed','محذوف')}: {s.removed.length}</li>)}</ul>:<p>{t(lang,'returnpkg.noChanges','لا فروقات.')}</p>}
      </div>
      <details style={{marginTop:8}}><summary>JSON</summary><pre className="mono" style={{whiteSpace:'pre-wrap',fontSize:12}} dir="ltr">{JSON.stringify(comparison.comparison||comparison,null,2)}</pre></details>
    </section>})()}

    {pkg&&<>
      <section className="panel">
        <div className="sectionhead">
          <div>
            <h2>{pkgPlaneName()}</h2>
            <small className="mono">{t(lang,'returnpkg.aircraft','الطائرة')}: {pkgPlaneName()}</small>
          </div>
          <div style={{display:'flex',gap:6,flexWrap:'wrap'}}>
            <span className={readiness?.ready?'badge ok':'badge soon'}>{readiness?.ready?t(lang,'returnpkg.ready','جاهز'):t(lang,'returnpkg.notReady','غير جاهز')}</span>
            <span className={pkg.signature?'badge ok':'badge'}>{pkg.signature?t(lang,'returnpkg.signed','موقّعة'):t(lang,'returnpkg.unsigned','غير موقّعة (مفتاح الختم غير مهيأ)')}</span>
            {pkg.leaseContractId && <span className="badge">{t(lang,'returnpkg.leaseContract','عقد الإيجار')}: {leaseRef(pkg.leaseContractId)}</span>}
          </div>
        </div>
        <div style={{display:'flex',gap:16,flexWrap:'wrap',fontSize:13,marginTop:8}}>
          <span><Clock size={13} style={{verticalAlign:'middle'}}/> {t(lang,'returnpkg.generatedAt','تاريخ التوليد')}: {new Date(pkg.generatedAt).toLocaleString(lang==='en'?'en-GB':'ar-JO',{timeZone:'Asia/Amman'})}</span>
          <span className="mono" style={{overflowWrap:'anywhere'}}>{t(lang,'returnpkg.digest','بصمة الحزمة')}: {pkg.digest}</span>
          {pkg.signature&&<span className="mono">{t(lang,'returnpkg.signature','التوقيع')}: {pkg.signature.signer} · {pkg.signature.keyId} · {pkg.signature.signedAt}</span>}
        </div>
      </section>

      {/* Readiness checklist */}
      {readiness && <section className="panel">
        <div className="sectionhead"><h2>{t(lang,'returnpkg.readiness','جاهزية الإرجاع')}</h2><span className={readiness.ready?'badge ok':'badge soon'}>{readiness.ready?t(lang,'returnpkg.ready','جاهز'):t(lang,'returnpkg.notReady','غير جاهز')} · {readiness.checks?.filter((c:any)=>c.ok).length||0}/{readiness.checks?.length||0}</span></div>
        <ul className="plainlist" style={{display:'grid',gap:6}}>
          {(readiness.checks||[]).map((c:any)=><li key={c.key} style={{display:'flex',alignItems:'center',gap:8}}>
            {c.ok?<CheckCircle2 size={16} color={COLORS.successIndicator}/>:<XCircle size={16} color={COLORS.dangerStrong}/>}
            <strong style={{minWidth:140}}>{checkLabel(c.key)}</strong>
            <span style={{color:'var(--color-neutral-7)'}}>{checkDetail(c)}</span>
          </li>)}
        </ul>
        {readiness.blockers?.length>0 && <div style={{marginTop:8}}>
          <strong>{t(lang,'returnpkg.blockers','موانع')}</strong>
          <ul className="plainlist">{readiness.blockers.map((b:string)=><li key={b} style={{color:COLORS.dangerStrong}}><AlertTriangle size={14} style={{verticalAlign:'middle'}}/> {blockerText(b)}</li>)}</ul>
        </div>}
      </section>}

      {/* KPI grid */}
      <section className="stats" style={{gridTemplateColumns:'repeat(auto-fit,minmax(150px,1fr))'}}>
        {stat(t(lang,'returnpkg.adApplicable','توجيهات منطبقة'),totals.adApplicable)}
        {stat(t(lang,'returnpkg.adCompliant','ممتثلة'),totals.adCompliant)}
        {stat(t(lang,'returnpkg.adOverdue','متجاوزة'),totals.adOverdue)}
        {stat(t(lang,'returnpkg.adDueSoon','قريبة الاستحقاق'),totals.adDueSoon)}
        {stat(t(lang,'returnpkg.adPending','معلقة'),totals.adPending)}
        {stat(t(lang,'returnpkg.components','مكوّنات مركبة'),totals.components)}
        {stat(t(lang,'returnpkg.componentsExpired','بلغت الحد'),totals.componentsExpired)}
        {stat(t(lang,'returnpkg.componentsCritical','حرجة'),totals.componentsCritical)}
        {stat(t(lang,'returnpkg.reserveAccrued','MR المستحق'),totals.reserveAccrued)}
        {stat(t(lang,'returnpkg.reserveProjected','متوقع عند الإرجاع'),totals.reserveProjectedAtRedelivery)}
        {stat(t(lang,'returnpkg.reserveOutstanding','مستحقات معلقة'),totals.reserveOutstanding)}
        {stat(t(lang,'returnpkg.evidence','شواهد منشورة'),totals.evidencePublished)}
      </section>

      {/* Section tabs */}
      <div className="opactions" style={{gap:6,flexWrap:'wrap'}}>
        {[
          {k:'ad',label:t(lang,'returnpkg.section.ad','امتثال التوجيهات'),count:sections.find((s:any)=>s.kind==='ad_compliance')?.count},
          {k:'components',label:t(lang,'returnpkg.section.components','حالة المكوّنات'),count:sections.find((s:any)=>s.kind==='components')?.count},
          {k:'reserve',label:t(lang,'returnpkg.section.reserve','احتياطي الصيانة'),count:sections.find((s:any)=>s.kind==='maintenance_reserve')?.count},
          {k:'evidence',label:t(lang,'returnpkg.section.evidence','الشواهد المنشورة'),count:sections.find((s:any)=>s.kind==='evidence')?.count},
          {k:'assumptions',label:t(lang,'returnpkg.assumptions','الافتراضات'),count:pkg.assumptions?.length},
        ].map(tab=>(
          <button key={tab.k} type="button" className={section===tab.k?'primary':'secondary'} onClick={()=>setSection(tab.k as any)} style={{display:'flex',alignItems:'center',gap:6}}>
            {tab.label} <span className="badge" style={{marginInlineStart:4}}>{tab.count??0}</span>
          </button>
        ))}
        <div className="lease-search" style={{marginInlineStart:'auto'}}>
          <Search size={14} style={{color:'var(--color-neutral-6)'}}/>
          <input type="search" aria-label={t(lang,'returnpkg.search','بحث في العناصر…')} placeholder={t(lang,'returnpkg.search','بحث في العناصر…')} value={q} onChange={e=>setQ(e.target.value)}/>
        </div>
      </div>

      {/* Active section */}
      {section!=='assumptions' && currentSection && (
        <section className="panel">
          <div className="sectionhead"><h2>{sectionLabelFor(currentSection)}</h2><span className="badge">{currentSection.count}</span></div>
          {filteredItems(currentSection.items||[]).length?(
            <ul className="plainlist" style={{display:'grid',gap:8}}>
              {filteredItems(currentSection.items||[]).map((item:any)=><li key={item.id} style={{padding:'8px 10px',border:`1px solid ${COLORS.borderSubtle}`,borderRadius:8,display:'flex',flexWrap:'wrap',gap:8,alignItems:'flex-start'}}>
                <span className={'badge '+(stateBadge(item.state))}>{stateText(item.state)}</span>
                {item.via && <span className="badge" title={item.via}>{lang==='en'?viaLabel(item.via):(item.viaLabel||viaLabel(item.via))}</span>}
                <span style={{flex:1,minWidth:200}}>{itemSummary(item)}</span>
                {onNavigate && section==='evidence' && <button type="button" className="secondary" style={{padding:'2px 8px'}} onClick={()=>onNavigate('documents')}><FileText size={12}/></button>}
              </li>)}
            </ul>
          ):<p>{t(lang,'returnpkg.empty','لا توجد عناصر مسجلة لهذا القسم.')}</p>}
        </section>
      )}
      {section==='assumptions' && (
        <section className="panel">
          <div className="sectionhead"><h2>{t(lang,'returnpkg.assumptions','الافتراضات وحدود البيانات')}</h2></div>
          <ul className="plainlist">{(pkg.assumptions||[]).map((line:string)=><li key={line}>{tr(lang,line)}</li>)}</ul>
        </section>
      )}

      {/* Quick links */}
      {onNavigate && <section className="panel">
        <div className="sectionhead"><h2>{t(lang,'returnpkg.quickLinks','روابط سريعة')}</h2></div>
        <div className="opactions" style={{gap:6,flexWrap:'wrap'}}>
          <button type="button" className="secondary" onClick={()=>onNavigate('aircraft')}><Plane size={14}/> {t(lang,'nav.aircraft','الأسطول')}</button>
          <button type="button" className="secondary" onClick={()=>onNavigate('ad_directives')}><ShieldCheck size={14}/> {t(lang,'nav.ad_directives','التوجيهات')}</button>
          <button type="button" className="secondary" onClick={()=>onNavigate('leasing')}><Wrench size={14}/> {t(lang,'nav.leasing','عقود الإيجار')}</button>
          <button type="button" className="secondary" onClick={()=>onNavigate('documents')}><FileText size={14}/> {t(lang,'nav.documents','الوثائق')}</button>
          <button type="button" className="secondary" onClick={()=>onNavigate('components')}><Package size={14}/> {t(lang,'nav.components','المكونات')}</button>
        </div>
      </section>}
    </>}

    {/* Lessor portal */}
    <section className="panel">
      <div className="sectionhead"><h2>{t(lang,'lp.title','بوابة المؤجر (قراءة فقط)')}</h2></div>
      <div className="opactions" style={{flexWrap:'wrap',gap:8}}>
        <label>{t(lang,'lp.label','اسم الرمز')}<input value={tokenLabel} onChange={e=>setTokenLabel(e.target.value)} disabled={tokenBusy}/></label>
        <label>{t(lang,'lp.expires','صلاحية (أيام)')}<input type="number" min={0} max={3650} value={tokenDays} onChange={e=>setTokenDays(Number(e.target.value))} disabled={tokenBusy}/></label>
        <button type="button" className="primary" onClick={createToken} disabled={tokenBusy||!tokenLabel.trim()||!aircraftId}>{t(lang,'lp.create','إصدار رمز بوابة')}</button>
      </div>
      {newToken&&<div className="hint"><strong>{t(lang,'lp.link','رابط البوابة')}:</strong> <code className="mono">{window.location.origin}/lessor-portal?token={newToken}</code> <button type="button" className="secondary" onClick={copyLink}>{t(lang,'lp.copy','نسخ الرابط')}</button></div>}
      {tokens.length===0&&<p>{t(lang,'lp.empty','لا توجد رموز بوابة.')}</p>}
      <div style={{display:'grid',gap:6,marginTop:8}}>
        {tokens.map((tk:any)=><div className="alertrow" key={tk.id} style={{alignItems:'center'}}>
          <span className={'badge '+(tokenStateBadge(tk.state))}>{tk.state}</span>
          <div style={{flex:1}}>
            <strong>{tk.label}</strong>
            <small style={{display:'block'}}>{aircraftName(tk.aircraftId)} · {tk.expiresAt?new Date(tk.expiresAt).toLocaleDateString(lang==='en'?'en-GB':'ar-JO'):t(lang,'lp.noExpiry','بلا انتهاء')}{tk.lastUsedAt?` · ${t(lang,'lp.lastUsed','آخر استخدام')}: ${new Date(tk.lastUsedAt).toLocaleDateString(lang==='en'?'en-GB':'ar-JO')}`:''}</small>
          </div>
          {tk.state==='active'&&<button type="button" className="secondary" onClick={()=>revokeToken(tk.id)} disabled={tokenBusy}>{t(lang,'lp.revoke','إلغاء')}</button>}
        </div>)}
      </div>
    </section>
  </div>;
}

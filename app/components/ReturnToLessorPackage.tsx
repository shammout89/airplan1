import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';

export default function ReturnToLessorPackage({permissions}:{permissions:string[]}){
  const {lang}=useLanguage();
  const canGenerate=permissions.includes('read');
  const [aircraft,setAircraft]=useState<any[]>([]);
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
  async function loadTokens(){try{const r=await apiFetch('/api/lessor-portal/tokens');const j:any=await r.json();if(r.ok)setTokens(j.tokens||[])}catch{}}
  useEffect(()=>{loadTokens()},[]);

  useEffect(()=>{(async()=>{try{const r=await apiFetch('/api/leasing'),j:any=await r.json();if(!r.ok)throw Error(j.error);const planes=j.aircraft||[];setAircraft(planes);if(planes[0])setAircraftId(planes[0].id)}catch(e:any){setError(e.message)}finally{setLoading(false)}})()},[]);

  async function generate(){
    if(!aircraftId)return;
    setBusy(true);setError('');setPkg(null);
    try{
      const r=await apiFetch('/api/return-package',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({aircraftId,sign})}),j:any=await r.json();
      if(!r.ok)throw Error(j.error);
      setPkg(j.package);
    }catch(e:any){setError(e.message)}finally{setBusy(false)}
  }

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
  function download(){
    if(!pkg)return;
    const blob=new Blob([JSON.stringify(pkg,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=`return-package-${String(pkg.aircraftName||pkg.aircraftId).replace(/[^\w.-]+/g,'_')}-${String(pkg.generatedAt).slice(0,10)}.json`;
    a.click();URL.revokeObjectURL(url);
  }

  const stat=(label:string,value:any)=> <div className="stat" key={label}><div>{label}</div><strong>{value==null?'—':String(value)}</strong></div>;
  const viaFallback:Record<string,string>={direct:'رابط مباشر',task:'مهمة',execution:'سجل تنفيذ',work_card:'بطاقة عمل',package:'حزمة عمل',program:'إصدار برنامج',assembly:'تجميعة',deferral:'تأجيل / إصلاح',ad_citation:'استشهاد امتثال AD'};
  const viaLabel=(via:string)=>t(lang,'returnpkg.via.'+via,viaFallback[via]||via);

  return <div className="modulegrid">
    <div className="programhero"><div><div className="eyebrow">RETURN-TO-LESSOR PACKAGE</div><h2>{t(lang,'returnpkg.title','حزمة الإرجاع للمؤجّر')}</h2><p>{t(lang,'returnpkg.desc','امتثال التوجيهات + حالة المكوّنات + احتياطي الصيانة + الشواهد المنشورة في ملف واحد قابل للتحقق.')}</p></div></div>
    <div className="opactions">
      <label>{t(lang,'returnpkg.aircraft','الطائرة')}<select value={aircraftId} onChange={e=>setAircraftId(e.target.value)} disabled={loading||busy}><option value="">{t(lang,'common.select','—')}</option>{aircraft.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
      <label style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={sign} onChange={e=>setSign(e.target.checked)} disabled={busy}/>{t(lang,'returnpkg.sign','توقيع الحزمة بمفتاح ختم التدقيق')}</label>
      <button type="button" className="primary" onClick={generate} disabled={busy||!aircraftId}>{t(lang,'returnpkg.generate','توليد الحزمة')}</button>
      {pkg&&<button type="button" className="secondary" onClick={download}>{t(lang,'returnpkg.download','تنزيل JSON')}</button>}
    </div>
    {!canGenerate&&<div className="error" role="alert">{t(lang,'returnpkg.noAccess','لا تملك صلاحية قراءة بيانات الحزمة.')}</div>}
    {error&&<div className="error" role="alert">{error}</div>}
    {loading&&<p>{t(lang,'common.loading','جارٍ التحميل…')}</p>}
    {pkg&&<>
      <section className="panel">
        <div className="sectionhead"><h2>{pkg.aircraftName}</h2><span className={pkg.readiness?.ready?'badge ok':'badge soon'}>{pkg.readiness?.ready?t(lang,'returnpkg.ready','جاهز'):t(lang,'returnpkg.notReady','غير جاهز')}</span><span className={pkg.signature?'badge ok':'badge'}>{pkg.signature?t(lang,'returnpkg.signed','موقّعة'):t(lang,'returnpkg.unsigned','غير موقّعة (مفتاح الختم غير مهيأ)')}</span></div>
        <p>{t(lang,'returnpkg.generatedAt','تاريخ التوليد')}: {new Date(pkg.generatedAt).toLocaleString(lang==='en'?'en-GB':'ar-JO',{timeZone:'Asia/Amman'})}</p>
        <p className="mono" style={{overflowWrap:'anywhere'}}>{t(lang,'returnpkg.digest','بصمة الحزمة')}: {pkg.digest}</p>
        {pkg.signature&&<p className="mono">{t(lang,'returnpkg.signature','التوقيع')}: {pkg.signature.signer} · {pkg.signature.keyId} · {pkg.signature.signedAt}</p>}
      </section>
      <section className="stats">
        {stat(t(lang,'returnpkg.adApplicable','توجيهات منطبقة'),pkg.totals.adApplicable)}
        {stat(t(lang,'returnpkg.adCompliant','ممتثلة'),pkg.totals.adCompliant)}
        {stat(t(lang,'returnpkg.adOverdue','متجاوزة'),pkg.totals.adOverdue)}
        {stat(t(lang,'returnpkg.components','مكوّنات مركبة'),pkg.totals.components)}
        {stat(t(lang,'returnpkg.componentsExpired','بلغت الحد'),pkg.totals.componentsExpired)}
        {stat(t(lang,'returnpkg.reserveAccrued','MR المستحق'),pkg.totals.reserveAccrued)}
        {stat(t(lang,'returnpkg.evidence','شواهد منشورة'),pkg.totals.evidencePublished)}
      </section>
      {pkg.sections.map((sec:any)=><section className="panel" key={sec.kind}>
        <div className="sectionhead"><h2>{sec.label}</h2><span className="badge">{sec.count}</span></div>
        {sec.items.length?<ul className="plainlist">{sec.items.map((item:any)=><li key={item.id}><span className={'badge '+(item.state==='compliant'||item.state==='within'||item.state==='published'?'ok':item.state==='expired'||item.state==='overdue'?'overdue':item.state==='critical'||item.state==='due_soon'?'soon':'')}>{item.state}</span>{item.via&&<span className="badge">{viaLabel(item.via)}</span>} {item.summary}</li>)}</ul>:<p>{t(lang,'returnpkg.empty','لا توجد عناصر مسجلة لهذا القسم.')}</p>}
      </section>)}
      {pkg.readiness&&!pkg.readiness.ready&&<section className="panel"><div className="sectionhead"><h2>{t(lang,'returnpkg.blockers','موانع')}</h2></div><ul className="plainlist">{pkg.readiness.blockers.map((b:string)=><li key={b}>{b}</li>)}</ul></section>}
      <section className="panel"><div className="sectionhead"><h2>{t(lang,'returnpkg.assumptions','الافتراضات وحدود البيانات')}</h2></div><ul className="plainlist">{pkg.assumptions.map((line:string)=><li key={line}>{line}</li>)}</ul></section>
    </>}
    <section className="panel">
      <div className="sectionhead"><h2>{t(lang,'lp.title','بوابة المؤجر (قراءة فقط)')}</h2></div>
      <div className="opactions">
        <label>{t(lang,'lp.label','اسم الرمز')}<input value={tokenLabel} onChange={e=>setTokenLabel(e.target.value)} disabled={tokenBusy}/></label>
        <label>{t(lang,'lp.expires','صلاحية (أيام)')}<input type="number" min={0} max={3650} value={tokenDays} onChange={e=>setTokenDays(Number(e.target.value))} disabled={tokenBusy}/></label>
        <button type="button" className="primary" onClick={createToken} disabled={tokenBusy||!tokenLabel.trim()||!aircraftId}>{t(lang,'lp.create','إصدار رمز بوابة')}</button>
      </div>
      {newToken&&<div className="hint"><strong>{t(lang,'lp.link','رابط البوابة')}:</strong> <code className="mono">{window.location.origin}/lessor-portal?token={newToken}</code> <button type="button" className="secondary" onClick={copyLink}>{t(lang,'lp.copy','نسخ الرابط')}</button></div>}
      {tokens.length===0&&<p>{t(lang,'lp.empty','لا توجد رموز بوابة.')}</p>}
      {tokens.map((tk:any)=><div className="alertrow" key={tk.id}><span className={'badge '+(tk.state==='active'?'ok':'overdue')}>{tk.state}</span><div><strong>{tk.label}</strong><small>{tk.aircraftId} · {tk.expiresAt||'—'}</small></div>{tk.state==='active'&&<button type="button" className="secondary" onClick={()=>revokeToken(tk.id)} disabled={tokenBusy}>{t(lang,'lp.revoke','إلغاء')}</button>}</div>)}
    </section>
  </div>;
}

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
  const [pkg,setPkg]=useState<unknown>(null);
  const [busy,setBusy]=useState(false);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');

  useEffect(()=>{(async()=>{try{const r=await apiFetch('/api/leasing'),j:unknown=await r.json();if(!r.ok)throw Error(j.error);const planes=j.aircraft||[];setAircraft(planes);if(planes[0])setAircraftId(planes[0].id)}catch(e:unknown){setError(e.message)}finally{setLoading(false)}})()},[]);

  async function generate(){
    if(!aircraftId)return;
    setBusy(true);setError('');setPkg(null);
    try{
      const r=await apiFetch('/api/return-package',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({aircraftId,sign})}),j:unknown=await r.json();
      if(!r.ok)throw Error(j.error);
      setPkg(j.package);
    }catch(e:unknown){setError(e.message)}finally{setBusy(false)}
  }

  function download(){
    if(!pkg)return;
    const blob=new Blob([JSON.stringify(pkg,null,2)],{type:'application/json'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download=`return-package-${String(pkg.aircraftName||pkg.aircraftId).replace(/[^\w.-]+/g,'_')}-${String(pkg.generatedAt).slice(0,10)}.json`;
    a.click();URL.revokeObjectURL(url);
  }

  const stat=(label:string,value:unknown)=> <div className="stat" key={label}><div>{label}</div><strong>{value==null?'—':String(value)}</strong></div>;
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
        <div className="sectionhead"><h2>{pkg.aircraftName}</h2><span className={pkg.signature?'badge ok':'badge'}>{pkg.signature?t(lang,'returnpkg.signed','موقّعة'):t(lang,'returnpkg.unsigned','غير موقّعة (مفتاح الختم غير مهيأ)')}</span></div>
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
      {pkg.sections.map((sec:unknown)=><section className="panel" key={sec.kind}>
        <div className="sectionhead"><h2>{sec.label}</h2><span className="badge">{sec.count}</span></div>
        {sec.items.length?<ul className="plainlist">{sec.items.map((item:unknown)=><li key={item.id}><span className={'badge '+(item.state==='compliant'||item.state==='within'||item.state==='published'?'ok':item.state==='expired'||item.state==='overdue'?'overdue':item.state==='critical'||item.state==='due_soon'?'soon':'')}>{item.state}</span>{item.via&&<span className="badge">{viaLabel(item.via)}</span>} {item.summary}</li>)}</ul>:<p>{t(lang,'returnpkg.empty','لا توجد عناصر مسجلة لهذا القسم.')}</p>}
      </section>)}
      <section className="panel"><div className="sectionhead"><h2>{t(lang,'returnpkg.assumptions','الافتراضات وحدود البيانات')}</h2></div><ul className="plainlist">{pkg.assumptions.map((line:string)=><li key={line}>{line}</li>)}</ul></section>
    </>}
  </div>;
}

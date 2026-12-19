'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {t,type Lang} from '../../lib/i18n';
import {useLanguage} from './LanguageProvider';

// P0-3: dashboard card with aircraft readiness derived from deferred defects and MEL deadlines.
export default function MelReadinessCard(){
  const {lang}=useLanguage();
  const [data,setData]=useState<any>(null),[error,setError]=useState('');
  useEffect(()=>{apiFetch('/api/defects').then(async r=>{const j:any=await r.json();if(!r.ok)throw Error(j.error);setData(j)}).catch(e=>setError(e.message))},[]);
  const readiness=data?.readiness;
  const statusName=(s:string)=>s==='grounded'?t(lang as Lang,"pmelgrounded","غير جاهز — إيقاف"):s==='deferred'?t(lang as Lang,"pmeldeferredStatus","مؤجل معتمد"):t(lang as Lang,"pmelairworthy","صالح للطيران");
  return <section className="panel modulepanel" aria-label={t(lang as Lang,"pmelcardtitle","جاهزية الطائرات — MEL والأعطال المؤجّلة")}>
    <div className="sectionhead"><h2>{t(lang as Lang,"pmelcardtitle","جاهزية الطائرات — MEL والأعطال المؤجّلة")}</h2><a className="link" href="/?tab=defects">{t(lang as Lang,"pmelopenlist","فتح قائمة MEL")}</a></div>
    {error?<div className="error" role="alert">{error}</div>:!readiness?<p role="status">{t(lang as Lang,"pmelloading","جارٍ تحميل جاهزية الطائرات…")}</p>:<>
      <p role="status">{t(lang as Lang,"pmelsummary","صالح: {a} · مؤجل: {b} · غير جاهز: {c}",{a:readiness.summary.airworthy,b:readiness.summary.deferred,c:readiness.summary.grounded})}</p>
      <div className="airgrid">{readiness.aircraft.map((r:any)=><div className="aircard" key={r.aircraftId}>
        <span className={'badge '+(r.status==='grounded'?'overdue':r.status==='deferred'?'soon':'ok')}>{statusName(r.status)}</span>
        <h3>{r.registration}</h3>
        <small>{t(lang as Lang,"pmelopenCount","أعطال مفتوحة: {a}",{a:r.openDefects})}{r.nearestDueAt?' · '+new Date(r.nearestDueAt).toISOString():''}</small>
      </div>)}</div>
    </>}
  </section>;
}

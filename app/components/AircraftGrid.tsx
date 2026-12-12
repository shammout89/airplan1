'use client';
import {Plane,Search,AlertTriangle} from 'lucide-react';
import {aircraftPlanningReady,aircraftPlanningBlock,fleetStates} from '../../lib/aircraft';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {COLORS} from '../../lib/design-tokens';

/**
 * AircraftGrid (Recommendation 5.1): extracted from page.tsx.
 * Renders the tab==='aircraft' screen — a searchable grid of aircraft cards.
 */
export default function AircraftGrid({aircraft,fields,query,onQueryChange,onOpen,onNavigate}:{aircraft:unknown[];fields:unknown[];query:string;onQueryChange:(q:string)=>void;onOpen:(kind:string,row?:unknown)=>void;onNavigate?:(tab:string,aircraftId:string)=>void}){
 const {lang}=useLanguage();
 const filtered=aircraft.filter(a=>JSON.stringify(a.data).toLowerCase().includes(query.toLowerCase()));
 // Airworthiness review status
 const arcStatus=(d:string):{label:string;color:string}|null=>{if(!d)return null;const now=new Date().toISOString().slice(0,10);const days=(Date.parse(d)-Date.parse(now))/86400000;if(days<0)return{label:t(lang,'ag.reviewOverdue','مراجعة الصلاحية متأخرة'),color:COLORS.danger};if(days<=30)return{label:`${t(lang,'ag.reviewWithin','مراجعة الصلاحية خلال')} ${Math.ceil(days)} ${t(lang,'ag.day','يوم')}`,color:COLORS.warning};return null};
 return <>
  <div className="toolbar"><Search size={17}/><input placeholder={t(lang,'ag.search','بحث بالتسجيل أو نوع الطائرة…')} value={query} onChange={e=>onQueryChange(e.target.value)}/><span>{aircraft.length} {t(lang,'ag.aircraft','طائرات')}</span></div>
  <div className="airgrid">
   {filtered.map(a=>{
    const arc=arcStatus(a.data.nextAirworthinessReview);
    return <div className="panel aircard" key={a.id}>
    <div className="sectionhead"><span className="planeicon"><Plane/></span><span className={'badge '+(aircraftPlanningReady(a.data)?'ok':'unknown')}>{aircraftPlanningReady(a.data)?t(lang,'ag.verified','متحقق منها للحسابات'):t(lang,'ag.needsCompletion','تحتاج استكمالًا / تحققًا')}</span></div>
    <h2 className="mono">{a.data.name}</h2>
    <p>{a.data.manufacturer} · {a.data.model||t(lang,'ag.modelUnregistered','الطراز غير مسجل')}{a.data.icaoType&&<span className="mono" style={{opacity:.7}}> · {a.data.icaoType}</span>}</p>
    <small>MSN: {a.data.msn||t(lang,'ag.unregistered','غير مسجل')} · {t(lang,fleetStates[a.data.fleetStatus]||t(lang,'ag.fleetStatusUndefined','حالة الأسطول غير محددة'))}</small>
    {(a.data.engineModel||a.data.apuModel)&&<small className="mono" style={{display:'block',marginTop:4}}>{t(lang,'ag.engine','المحرك')}: {a.data.engineModel||'—'} · APU: {a.data.apuModel||'—'}</small>}
    {a.data.mtow&&<small style={{display:'block'}}>MTOW: {Number(a.data.mtow).toLocaleString('en-US')} {t(lang,'ag.kg','كجم')}</small>}
    {arc&&<p style={{color:arc.color,fontWeight:600,fontSize:11,margin:'4px 0'}}><AlertTriangle size={11} style={{display:'inline',verticalAlign:'-1px'}}/> {arc.label}</p>}
    {aircraftPlanningBlock(a.data,lang)&&<p className="hint">{aircraftPlanningBlock(a.data,lang)}</p>}
    <div className="airnumbers">
     <div><strong>{a.data.hours==null||a.data.hours===''?t(lang,'ag.unregistered','غير مسجل'):Number(a.data.hours).toLocaleString('en-US')}</strong><small>{t(lang,'ag.hours','ساعات')} FH</small></div>
     <div><strong>{a.data.cycles==null||a.data.cycles===''?t(lang,'ag.unregistered','غير مسجل'):Number(a.data.cycles).toLocaleString('en-US')}</strong><small>{t(lang,'ag.cycles','دورات')} FC</small></div>
    </div>
    {fields.filter(f=>f.data.entity==='aircraft').map(f=><small key={f.id}>{f.data.label}: {a.data.custom?.[f.data.key]||'—'}</small>)}
    <button type="button" className="secondary full" onClick={()=>onOpen('aircraft',a)}>{t(lang,'ag.viewUpdate','عرض وتحديث البيانات')}</button>
    {onNavigate&&<div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}}>
     <button type="button" className="secondary" style={{flex:'1 1 0'}} onClick={()=>onNavigate('usage',a.id)}>{t(lang,'ag.goUsage','رحلات')}</button>
     <button type="button" className="secondary" style={{flex:'1 1 0'}} onClick={()=>onNavigate('corrections',a.id)}>{t(lang,'ag.goCorr','تصحيحات')}</button>
     <button type="button" className="secondary" style={{flex:'1 1 0'}} onClick={()=>onNavigate('ad_directives',a.id)}>{t(lang,'ag.goAd','AD')}</button>
    </div>}
   </div>;})}
  </div>
  {!aircraft.length&&<div className="empty">{t(lang,'ag.addFirst','أضف أول طائرة من الزر أعلاه.')}</div>}
 </>;
}

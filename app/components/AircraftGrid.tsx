'use client';
import {useState} from 'react';
import {Plane,Search,AlertTriangle} from 'lucide-react';
import {aircraftPlanningReady,aircraftPlanningBlock,fleetStates} from '../../lib/aircraft';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {COLORS} from '../../lib/design-tokens';

/**
 * AircraftGrid (Recommendation 5.1): extracted from page.tsx.
 * Renders the tab==='aircraft' screen — a searchable grid of aircraft cards.
 */
export default function AircraftGrid({aircraft,fields,query,onQueryChange,onOpen,onNavigate}:{aircraft:Record<string,unknown>[];fields:Record<string,unknown>[];query:string;onQueryChange:(q:string)=>void;onOpen:(kind:string,row?:Record<string,unknown>)=>void;onNavigate?:(tab:string,aircraftId:string)=>void}){
 const {lang}=useLanguage();
 const [statusFilter,setStatusFilter]=useState('all');
 const filtered=aircraft.filter(a=>{const d=a.data as Record<string,unknown>;const qok=JSON.stringify(a.data).toLowerCase().includes(query.toLowerCase());const fs=String(d.fleetStatus ?? '');const sok=statusFilter==='all' || fs===statusFilter;return qok && sok;});
 // Airworthiness review status
 const arcStatus=(d:string):{label:string;color:string}|null=>{if(!d)return null;const now=new Date().toISOString().slice(0,10);const days=(Date.parse(d)-Date.parse(now))/86400000;if(days<0)return{label:t(lang,'ag.reviewOverdue','مراجعة الصلاحية متأخرة'),color:COLORS.danger};if(days<=30)return{label:`${t(lang,'ag.reviewWithin','مراجعة الصلاحية خلال')} ${Math.ceil(days)} ${t(lang,'ag.day','يوم')}`,color:COLORS.warning};return null};
 const now=new Date().toISOString().slice(0,10);
 const reviewDays=(a:Record<string,unknown>)=>{const rv=(a.data as Record<string,unknown>).nextAirworthinessReview as string;if(!rv)return null;return (Date.parse(rv)-Date.parse(now))/86400000;};
 const readyCount=aircraft.filter(a=>aircraftPlanningReady(a.data as Record<string,unknown>)).length;
 const overdueReviewCount=aircraft.filter(a=>{const d=reviewDays(a);return d!==null&&d<0;}).length;
 const soonReviewCount=aircraft.filter(a=>{const d=reviewDays(a);return d!==null&&d>=0&&d<=30;}).length;
 return <>
  <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:8,marginBottom:12}}>
   <div className="panel" style={{padding:8,textAlign:'center'}}><strong style={{display:'block',fontSize:18}}>{aircraft.length}</strong><small>{t(lang,'ag.aircraft','طائرات')}</small></div>
   <div className="panel" style={{padding:8,textAlign:'center'}}><strong style={{display:'block',fontSize:18}}>{readyCount}</strong><small>{t(lang,'ag.verified','متحقق منها للحسابات')}</small></div>
   <div className="panel" style={{padding:8,textAlign:'center'}}><strong style={{display:'block',fontSize:18,color:COLORS.danger}}>{overdueReviewCount}</strong><small>{t(lang,'ag.reviewOverdue','مراجعة الصلاحية متأخرة')}</small></div>
   <div className="panel" style={{padding:8,textAlign:'center'}}><strong style={{display:'block',fontSize:18,color:COLORS.warning}}>{soonReviewCount}</strong><small>{t(lang,'ag.reviewWithin30','Airworthiness review within 30 days')}</small></div>
  </div>
  <div className="toolbar"><Search size={17}/><input aria-label={t(lang,'ag.search','بحث بالتسجيل أو نوع الطائرة…')} placeholder={t(lang,'ag.search','بحث بالتسجيل أو نوع الطائرة…')} value={query} onChange={e=>onQueryChange(e.target.value)}/><select aria-label={t(lang,'el.allAircraft','كل الطائرات')} value={statusFilter} onChange={e=>setStatusFilter(e.target.value)}><option value="all">{t(lang,'el.all','الكل')}</option>{Object.keys(fleetStates).map(k=><option value={k} key={k}>{t(lang,fleetStates[k],fleetStates[k])}</option>)}</select><span>{filtered.length}/{aircraft.length} {t(lang,'ag.aircraft','طائرات')}</span></div>
  <div className="airgrid">
   {filtered.map(a=>{
    const d=a.data as Record<string,unknown>;
    const arc=arcStatus(d.nextAirworthinessReview as string);
    return <div className="panel aircard" key={String(a.id)}>
    <div className="sectionhead"><span className="planeicon"><Plane/></span><span className={'badge '+(aircraftPlanningReady(d)?'ok':'unknown')}>{aircraftPlanningReady(d)?t(lang,'ag.verified','متحقق منها للحسابات'):t(lang,'ag.needsCompletion','تحتاج استكمالًا / تحققًا')}</span></div>
    <h2 className="mono">{String(d.name ?? "")}</h2>
    <p>{String(d.manufacturer ?? '')} · {String(d.model ?? '')||t(lang,'ag.modelUnregistered','الطراز غير مسجل')}{!!d.icaoType&&<span className="mono" style={{opacity:1}}> · {String(d.icaoType)}</span>}</p>
    <small>MSN: {String(d.msn ?? '')||t(lang,'ag.unregistered','غير مسجل')} · {t(lang,fleetStates[String(d.fleetStatus ?? '')]||t(lang,'ag.fleetStatusUndefined','حالة الأسطول غير محددة'))}</small>
    {!!(d.engineModel||d.apuModel||d.engineSerial||d.apuSerial)&&<small className="mono" style={{display:'block',marginTop:4}}>{t(lang,'ag.engine','المحرك')}: {String(d.engineModel ?? '')||'—'}{d.engineSerial?` · SN ${String(d.engineSerial)}`:''} · APU: {String(d.apuModel ?? '')||'—'}{d.apuSerial?` · SN ${String(d.apuSerial)}`:''}</small>}
    {!!(d.phaseInDate||d.phaseOutDate)&&<small style={{display:'block'}}>{t(lang,'pphasein','تاريخ phase-in')}: {String(d.phaseInDate ?? '')||'—'} · {t(lang,'pphaseout','تاريخ phase-out')}: {String(d.phaseOutDate ?? '')||'—'}</small>}
    {!!d.mtow&&<small style={{display:'block'}}>MTOW: {Number(d.mtow).toLocaleString('en-US')} {t(lang,'ag.kg','كجم')}</small>}
    {arc&&<p style={{color:arc.color,fontWeight:600,fontSize:11,margin:'4px 0'}}><AlertTriangle size={11} style={{display:'inline',verticalAlign:'-1px'}}/> {arc.label}</p>}
    {aircraftPlanningBlock(d,lang)&&<p className="hint">{aircraftPlanningBlock(d,lang)}</p>}
    <div className="airnumbers">
     <div><strong>{d.hours==null||d.hours===''?t(lang,'ag.unregistered','غير مسجل'):Number(d.hours).toLocaleString('en-US')}</strong><small>{t(lang,'ag.hours','ساعات')} FH</small></div>
     <div><strong>{d.cycles==null||d.cycles===''?t(lang,'ag.unregistered','غير مسجل'):Number(d.cycles).toLocaleString('en-US')}</strong><small>{t(lang,'ag.cycles','دورات')} FC</small></div>
    </div>
    {fields.filter(f=>(f.data as Record<string,unknown>)?.entity==='aircraft').map(f=><small key={String(f.id)}>{String((f.data as Record<string,unknown>)?.label ?? '')}: {String((d.custom as Record<string,unknown> | undefined)?.[(f.data as Record<string,unknown>).key as string] ?? '')||'—'}</small>)}
    <button type="button" className="secondary full" onClick={()=>onOpen('aircraft',a)}>{t(lang,'ag.viewUpdate','عرض وتحديث البيانات')}</button>
    {onNavigate&&<div style={{display:'flex',gap:6,flexWrap:'wrap',marginTop:6}}>
     <button type="button" className="secondary" style={{flex:'1 1 0'}} onClick={()=>onNavigate('usage',String(a.id))}>{t(lang,'ag.goUsage','رحلات')}</button>
     <button type="button" className="secondary" style={{flex:'1 1 0'}} onClick={()=>onNavigate('corrections',String(a.id))}>{t(lang,'ag.goCorr','تصحيحات')}</button>
     <button type="button" className="secondary" style={{flex:'1 1 0'}} onClick={()=>onNavigate('ad_directives',String(a.id))}>{t(lang,'ag.goAd','AD')}</button>
    </div>}
   </div>;})}
  </div>
  {!aircraft.length&&<div className="empty">{t(lang,'ag.addFirst','أضف أول طائرة من الزر أعلاه.')}</div>}
 </>;
}

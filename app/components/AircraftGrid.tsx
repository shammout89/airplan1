'use client';
import {Plane,Search,AlertTriangle} from 'lucide-react';
import {aircraftPlanningReady,aircraftPlanningBlock,fleetStates} from '../../lib/aircraft';
import {COLORS} from '../../lib/design-tokens';

/**
 * AircraftGrid (Recommendation 5.1): extracted from page.tsx.
 * Renders the tab==='aircraft' screen — a searchable grid of aircraft cards.
 */
export default function AircraftGrid({aircraft,fields,query,onQueryChange,onOpen}:{aircraft:any[];fields:any[];query:string;onQueryChange:(q:string)=>void;onOpen:(kind:string,row?:any)=>void}){
 const filtered=aircraft.filter(a=>JSON.stringify(a.data).toLowerCase().includes(query.toLowerCase()));
 // Airworthiness review status
 const arcStatus=(d:string):{label:string;color:string}|null=>{if(!d)return null;const now=new Date().toISOString().slice(0,10);const days=(Date.parse(d)-Date.parse(now))/86400000;if(days<0)return{label:'مراجعة الصلاحية متأخرة',color:COLORS.danger};if(days<=30)return{label:`مراجعة الصلاحية خلال ${Math.ceil(days)} يوم`,color:COLORS.warning};return null};
 return <>
  <div className="toolbar"><Search size={17}/><input placeholder="بحث بالتسجيل أو نوع الطائرة…" value={query} onChange={e=>onQueryChange(e.target.value)}/><span>{aircraft.length} طائرات</span></div>
  <div className="airgrid">
   {filtered.map(a=>{
    const arc=arcStatus(a.data.nextAirworthinessReview);
    return <div className="panel aircard" key={a.id}>
    <div className="sectionhead"><span className="planeicon"><Plane/></span><span className={'badge '+(aircraftPlanningReady(a.data)?'ok':'unknown')}>{aircraftPlanningReady(a.data)?'متحقق منها للحسابات':'تحتاج استكمالًا / تحققًا'}</span></div>
    <h2 className="mono">{a.data.name}</h2>
    <p>{a.data.manufacturer} · {a.data.model||'الطراز غير مسجل'}{a.data.icaoType&&<span className="mono" style={{opacity:.7}}> · {a.data.icaoType}</span>}</p>
    <small>MSN: {a.data.msn||'غير مسجل'} · {fleetStates[a.data.fleetStatus]||'حالة الأسطول غير محددة'}</small>
    {(a.data.engineModel||a.data.apuModel)&&<small className="mono" style={{display:'block',marginTop:4}}>المحرك: {a.data.engineModel||'—'} · APU: {a.data.apuModel||'—'}</small>}
    {a.data.mtow&&<small style={{display:'block'}}>MTOW: {Number(a.data.mtow).toLocaleString('en-US')} كجم</small>}
    {arc&&<p style={{color:arc.color,fontWeight:600,fontSize:11,margin:'4px 0'}}><AlertTriangle size={11} style={{display:'inline',verticalAlign:'-1px'}}/> {arc.label}</p>}
    {aircraftPlanningBlock(a.data)&&<p className="hint">{aircraftPlanningBlock(a.data)}</p>}
    <div className="airnumbers">
     <div><strong>{a.data.hours==null||a.data.hours===''?'غير مسجل':Number(a.data.hours).toLocaleString('en-US')}</strong><small>ساعات FH</small></div>
     <div><strong>{a.data.cycles==null||a.data.cycles===''?'غير مسجل':Number(a.data.cycles).toLocaleString('en-US')}</strong><small>دورات FC</small></div>
    </div>
    {fields.filter(f=>f.data.entity==='aircraft').map(f=><small key={f.id}>{f.data.label}: {a.data.custom?.[f.data.key]||'—'}</small>)}
    <button type="button" className="secondary full" onClick={()=>onOpen('aircraft',a)}>عرض وتحديث البيانات</button>
   </div>;})}
  </div>
  {!aircraft.length&&<div className="empty">أضف أول طائرة من الزر أعلاه.</div>}
 </>;
}

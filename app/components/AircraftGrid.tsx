'use client';
import {Plane,Search} from 'lucide-react';
import {aircraftPlanningReady,aircraftPlanningBlock,fleetStates} from '../../lib/aircraft';

/**
 * AircraftGrid (Recommendation 5.1): extracted from page.tsx.
 * Renders the tab==='aircraft' screen — a searchable grid of aircraft cards.
 */
export default function AircraftGrid({aircraft,fields,query,onQueryChange,onOpen}:{aircraft:any[];fields:any[];query:string;onQueryChange:(q:string)=>void;onOpen:(kind:string,row?:any)=>void}){
 const filtered=aircraft.filter(a=>JSON.stringify(a.data).toLowerCase().includes(query.toLowerCase()));
 return <>
  <div className="toolbar"><Search size={17}/><input placeholder="بحث بالتسجيل أو نوع الطائرة…" value={query} onChange={e=>onQueryChange(e.target.value)}/><span>{aircraft.length} طائرات</span></div>
  <div className="airgrid">
   {filtered.map(a=><div className="panel aircard" key={a.id}>
    <div className="sectionhead"><span className="planeicon"><Plane/></span><span className={'badge '+(aircraftPlanningReady(a.data)?'ok':'unknown')}>{aircraftPlanningReady(a.data)?'متحقق منها للحسابات':'تحتاج استكمالًا / تحققًا'}</span></div>
    <h2 className="mono">{a.data.name}</h2>
    <p>{a.data.manufacturer} · {a.data.model||'الطراز غير مسجل'}</p>
    <small>MSN: {a.data.msn||'غير مسجل'} · {fleetStates[a.data.fleetStatus]||'حالة الأسطول غير محددة'}</small>
    {aircraftPlanningBlock(a.data)&&<p className="hint">{aircraftPlanningBlock(a.data)}</p>}
    <div className="airnumbers">
     <div><strong>{a.data.hours==null||a.data.hours===''?'غير مسجل':Number(a.data.hours).toLocaleString('en-US')}</strong><small>ساعات FH</small></div>
     <div><strong>{a.data.cycles==null||a.data.cycles===''?'غير مسجل':Number(a.data.cycles).toLocaleString('en-US')}</strong><small>دورات FC</small></div>
    </div>
    {fields.filter(f=>f.data.entity==='aircraft').map(f=><small key={f.id}>{f.data.label}: {a.data.custom?.[f.data.key]||'—'}</small>)}
    <button className="secondary full" onClick={()=>onOpen('aircraft',a)}>عرض وتحديث البيانات</button>
   </div>)}
  </div>
  {!aircraft.length&&<div className="empty">أضف أول طائرة من الزر أعلاه.</div>}
 </>;
}

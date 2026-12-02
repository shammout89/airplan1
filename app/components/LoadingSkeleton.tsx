'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';

/**
 * LoadingSkeleton: replaces plain t(lang,"p38b7f99d","جارٍ تحميل البيانات…") text with animated
 * placeholder shapes that match the expected content layout. This gives users
 * a visual cue of what's coming and reduces perceived latency.
 *
 * Variants:
 *   - 'tasks': a compact task table skeleton (4 rows × 4 columns)
 *   - 'cards': an aircraft card grid skeleton (3 cards)
 *   - 'dashboard': a stats row + two panels
 *   - 'generic': a few lines of text (default)
 */
export default function LoadingSkeleton({variant='generic',rows=4}:{variant?:'tasks'|'cards'|'dashboard'|'generic';rows?:number}){
 const {lang}=useLanguage();
 if(variant==='tasks'){
  return <div className="tablewrap skeleton-container">
   <table className="task-table-compact">
    <thead><tr><th>{t(lang,'ls.taskRef','المهمة / المرجع')}</th><th>{t(lang,'ls.aircraft','الطائرة')}</th><th>{t(lang,'ls.status','الحالة')}</th><th>{t(lang,'ls.action','الإجراء')}</th></tr></thead>
    <tbody>
     {Array.from({length:rows}).map((_,i)=>(
      <tr key={i}>
       <td><div className="skeleton-line skeleton-w-40"/><div className="skeleton-line skeleton-w-20 skeleton-mt"/></td>
       <td><div className="skeleton-line skeleton-w-16"/></td>
       <td><div className="skeleton-badge"/></td>
       <td><div className="skeleton-button"/></td>
      </tr>
     ))}
    </tbody>
   </table>
  </div>;
 }
 if(variant==='cards'){
  return <div className="airgrid skeleton-container">
   {Array.from({length:3}).map((_,i)=>(
    <div className="panel aircard skeleton-card" key={i}>
     <div className="sectionhead"><div className="skeleton-circle skeleton-w-8"/><div className="skeleton-badge"/></div>
     <div className="skeleton-line skeleton-w-24 skeleton-mt"/>
     <div className="skeleton-line skeleton-w-32 skeleton-mt"/>
     <div className="skeleton-line skeleton-w-20 skeleton-mt"/>
     <div className="airnumbers"><div><div className="skeleton-line skeleton-w-12"/><div className="skeleton-line skeleton-w-8 skeleton-mt"/></div><div><div className="skeleton-line skeleton-w-12"/><div className="skeleton-line skeleton-w-8 skeleton-mt"/></div></div>
     <div className="skeleton-button skeleton-full"/>
    </div>
   ))}
  </div>;
 }
 if(variant==='dashboard'){
  return <div className="skeleton-container">
   <section className="stats">{Array.from({length:4}).map((_,i)=>(
    <div className="stat" key={i}><div className="skeleton-line skeleton-w-20"/><div className="skeleton-line skeleton-w-16 skeleton-mt skeleton-h-8"/><div className="skeleton-line skeleton-w-24 skeleton-mt"/></div>
   ))}</section>
   <section className="overview">
    <div className="panel fleetpanel"><div className="sectionhead"><div className="skeleton-line skeleton-w-20"/></div>
     {Array.from({length:3}).map((_,i)=>(<div className="fleetrow skeleton-row" key={i}><div className="skeleton-circle"/><div className="skeleton-line skeleton-w-20"/><div className="skeleton-line skeleton-w-16"/></div>))}
    </div>
   </section>
  </div>;
 }
 // generic
 return <div className="skeleton-container">
  {Array.from({length:rows}).map((_,i)=>(<div className="skeleton-line" key={i} style={{width:`${60+Math.random()*30}%`}}/>))}
 </div>;
}

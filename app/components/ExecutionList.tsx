'use client';
import {useState,useMemo} from 'react';
import {Search} from 'lucide-react';
import {useLanguage} from './LanguageProvider';
import {t, type Lang} from '../../lib/i18n';
import {executionStates} from './executionStates';

/**
 * ExecutionList: table of accomplishment records with search, filter, and summary.
 * Features added to match international MRO systems (TRAX, AMOS):
 *   - Search by task name, aircraft registration, or reference
 *   - Filter by execution state (draft/submitted/reviewed/approved)
 *   - Filter by aircraft
 *   - Summary counts at the top
 */
export default function ExecutionList({entries,tasks,aircraft,onShowExecution}:any){
 const {lang}=useLanguage();
 const [query,setQuery]=useState('');
 const [statusFilter,setStatusFilter]=useState('all');
 const [aircraftFilter,setAircraftFilter]=useState('all');

 // Build lookup maps
 const taskMap=useMemo(()=>new Map(tasks.map((t:any)=>[t.id,t])),[tasks]);
 const aircraftMap=useMemo(()=>new Map(aircraft.map((a:any)=>[a.id,a])),[aircraft]);

 // Summary counts
 const counts=useMemo(()=>{
  const c:any={total:entries.length,draft:0,submitted:0,reviewed:0,approved:0};
  for(const e of entries){const s=e.state||'draft';if(c[s]!==undefined)c[s]++;else c[s]=1;}
  return c;
 },[entries]);

 // Filtered entries
 const filtered=useMemo(()=>{
  return entries.filter((e:any)=>{
   const task:any=taskMap.get(e.task_id);
   const plane:any=aircraftMap.get(task?.data?.aircraftId);
   // Status filter
   if(statusFilter!=='all'&&(e.state||'draft')!==statusFilter)return false;
   // Aircraft filter
   if(aircraftFilter!=='all'&&task?.data?.aircraftId!==aircraftFilter)return false;
   // Search query
   if(query.trim()){
    const q=query.toLowerCase().trim();
    const haystack=[task?.data?.name||'',plane?.data?.name||'',e.data.reference||'',e.data.performedBy||'',e.data.date||''].join(' ').toLowerCase();
    if(!haystack.includes(q))return false;
   }
   return true;
  });
 },[entries,taskMap,aircraftMap,query,statusFilter,aircraftFilter]);

 // Aircraft that have execution records (for the filter dropdown)
 const aircraftWithExec=useMemo<any[]>(()=>{
  const ids=new Set<string>();
  for(const e of entries){const task:any=taskMap.get(e.task_id);if(task?.data?.aircraftId)ids.add(task.data.aircraftId);}
  return aircraft.filter((a:any)=>ids.has(a.id));
 },[entries,taskMap,aircraft]);

 const summaryItems=(lang: Lang):any=>([
  {label:t(lang,'el.all','الكل'),value:'all',count:counts.total,color:'blue'},
  {label:t(lang,'el.draft','مسودة'),value:'draft',count:counts.draft||0,color:'amber'},
  {label:t(lang,'el.submitted','قيد المراجعة'),value:'submitted',count:counts.submitted||0,color:'amber'},
  {label:t(lang,'el.reviewed','مراجَع'),value:'reviewed',count:counts.reviewed||0,color:'amber'},
  {label:t(lang,'el.approved','معتمد'),value:'approved',count:counts.approved||0,color:'ok'},
 ]);

 return <section className="panel executionlist">
  <div className="sectionhead"><div><h2>{t(lang,'el.title','سجل التنفيذ والمراجعة والاعتماد')}</h2><p>{t(lang,'el.subtitle','سجلات إنجاز المهام ودورة المراجعة والاعتماد المستقل.')}</p></div></div>

  {/* Summary bar */}
  <div className="exec-summary-bar">
   {summaryItems(lang).map((s:any)=>(
    <button type="button" key={s.value} className={'exec-summary-chip'+(statusFilter===s.value?' active':'')} onClick={()=>setStatusFilter(s.value)}>
     <span className={'exec-summary-count statdot '+s.color}/>{s.count}<small>{s.label}</small>
    </button>
   ))}
  </div>

  {/* Toolbar: search + aircraft filter */}
  <div className="toolbar">
   <Search size={17}/>
   <input aria-label={t(lang,'el.search','بحث بالمهمة أو الطائرة أو المرجع أو المنفذ…')} placeholder={t(lang,'el.search','بحث بالمهمة أو الطائرة أو المرجع أو المنفذ…')} value={query} onChange={e=>setQuery(e.target.value)}/>
   {aircraftWithExec.length>1&&<select value={aircraftFilter} onChange={e=>setAircraftFilter(e.target.value)}>
    <option value="all">{t(lang,'el.allAircraft','كل الطائرات')}</option>
    {aircraftWithExec.map((a:any)=><option key={a.id} value={a.id}>{a.data.name}</option>)}
   </select>}
   <span>{filtered.length}  {t(lang,"p84d28ac9","من {a}",{a:entries.length})}</span>
  </div>

  {/* Table */}
  <div className="tablewrap"><table><thead><tr><th>{t(lang,'el.taskAircraft','المهمة / الطائرة')}</th><th>{t(lang,'el.dateCounters','التاريخ والعدادات')}</th><th>{t(lang,'el.execRef','مرجع التنفيذ')}</th><th>{t(lang,'el.status','الحالة')}</th><th></th></tr></thead>
   <tbody>
    {filtered.map((e:any)=>{
     const task:any=taskMap.get(e.task_id);
     const plane:any=aircraftMap.get(task?.data?.aircraftId);
     return <tr key={e.id}>
      <td><strong>{task?.data?.name||'—'}</strong><small>{plane?.data?.name||'—'}</small></td>
      <td>{e.data.date}<small>FH {e.data.hours} · FC {e.data.cycles}</small></td>
      <td>{e.data.reference}<small>{e.data.performedBy}</small>{e.correctionId&&<span className="autotag">{t(lang,"pbfd44a3d","تنفيذ مصحح — {a}",{a:t(lang,'el.originalPreserved','الأصل محفوظ')})}</span>}</td>
      <td><span className={'badge '+(e.state==='approved'?'ok':'soon')}>{executionStates[e.state]}</span></td>
      <td><button type="button" className="link" onClick={()=>onShowExecution(e.task_id)}>{t(lang,'el.viewRecord','عرض السجل ↖')}</button></td>
     </tr>;
    })}
   </tbody>
  </table>
  {!filtered.length&&<div className="empty">{!entries.length?t(lang,'el.openTask','افتح «الاستحقاق والتنفيذ» من إحدى المهام لبدء التوثيق.'):t(lang,'el.noMatch','لا توجد سجلات مطابقة للبحث.')}</div>}
 </div></section>;
}

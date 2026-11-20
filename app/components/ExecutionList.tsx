'use client';
import {executionStates} from './Execution';

/**
 * ExecutionList (Recommendation 5.1): extracted from page.tsx to reduce file size.
 * Renders the tab==='execution' screen — a table of accomplishment records with
 * their review/approval state and a link to open the full execution record.
 */
export default function ExecutionList({entries,tasks,aircraft,onShowExecution}:any){
 return <section className="panel executionlist">
  <div className="sectionhead"><h2>سجل التنفيذ والمراجعة والاعتماد</h2><span>{entries.length} سجلات</span></div>
  <div className="tablewrap"><table><thead><tr><th>المهمة / الطائرة</th><th>التاريخ والعدادات</th><th>مرجع التنفيذ</th><th>الحالة</th><th></th></tr></thead>
   <tbody>
    {entries.map((e:any)=>{
     const task=tasks.find((t:any)=>t.id===e.task_id);
     return <tr key={e.id}>
      <td><strong>{task?.data.name||'—'}</strong><small>{aircraft.find((a:any)=>a.id===task?.data.aircraftId)?.data.name}</small></td>
      <td>{e.data.date}<small>FH {e.data.hours} · FC {e.data.cycles}</small></td>
      <td>{e.data.reference}<small>{e.data.performedBy}</small>{e.correctionId&&<span className="autotag">تنفيذ مصحح — الأصل محفوظ</span>}</td>
      <td><span className={'badge '+(e.state==='approved'?'ok':'soon')}>{executionStates[e.state]}</span></td>
      <td><button className="link" onClick={()=>onShowExecution(e.task_id)}>عرض السجل ↖</button></td>
     </tr>;
    })}
   </tbody>
  </table>
  {!entries.length&&<div className="empty">افتح «الاستحقاق والتنفيذ» من إحدى المهام لبدء التوثيق.</div>}
 </div></section>;
}

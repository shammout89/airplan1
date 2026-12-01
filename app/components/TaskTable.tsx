'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useState,useEffect,useRef,Fragment} from 'react';
import {MoreHorizontal,ChevronDown,ChevronLeft,UserCheck,ArrowUpLeft,FileText} from 'lucide-react';
import {due} from '../../lib/due';
import {taskMode,taskReviewLabel} from '../../lib/task-approval';
import {computeTaskWorkflowGuide} from '../../lib/task-workflow-guide';
import type {TaskRecord,AircraftRecord,Accomplishment,ProgramRevision,AssignmentRecord,Session} from '../../lib/types';

const states:any={overdue:'مستحق / متجاوز',soon:'قريب الاستحقاق',ok:'ضمن الحدود',closed:'مغلق',withdrawn:'مسحوب بخطة انتقال',unknown:'غير محدد'};

interface TaskTableProps{
 tasks:TaskRecord[];
 aircraft:AircraftRecord[];
 entries:Accomplishment[];
 programs:ProgramRevision[];
 assignments:AssignmentRecord[];
 session:Session|null;
 selectable?:boolean;
 selectedTaskIds?:string[];
 onToggleSelect?:(id:string,checked:boolean)=>void;
 can:(p:string)=>boolean;
 onWorkflow:(t:TaskRecord,action:string)=>void;
 onShowExecution:(id:string)=>void;
 onOpen:(kind:string,row?:TaskRecord|AircraftRecord|any)=>void;
 onOpenApproval:(id:string)=>void;
 onAssign:(target:any)=>void;
 onInlineEdit?:(taskId:string,key:string,value:string)=>void;
 compact?:boolean;
}

/**
 * TaskTable (Recommendations 9 & 10):
 * - Default columns reduced to: المهمة/المرجع · الطائرة · الحالة · الإجراء.
 * - Secondary details (المسؤول، المتبقي للحد، لقطة البرنامج، تلميح دورة الحياة) moved into an expandable row.
 * - Five action buttons replaced by ONE primary action (the next workflow step the user can take) +
 *   a "↧ إجراءات" dropdown for the rest (view/edit, approval path, assignment, execution).
 */
export default function TaskTable({
 tasks,aircraft,entries,programs,assignments,session,
 selectable,selectedTaskIds,onToggleSelect,
 can,onWorkflow,onShowExecution,onOpen,onOpenApproval,onAssign,onInlineEdit,
 compact=false
}:TaskTableProps){
 const {lang}=useLanguage();
 const [expandedRows,setExpandedRows]=useState<Record<string,boolean>>({});
 const [openMenuId,setOpenMenuId]=useState<string|null>(null);
 const menuRef=useRef<HTMLDivElement|null>(null);
 // Recommendation 7: inline editing state. editingKey = `${taskId}:${fieldName}`.
 const [editingKey,setEditingKey]=useState<string|null>(null);
 const [editingValue,setEditingValue]=useState<string>('');

 // Close the actions menu when clicking outside or pressing Escape.
 useEffect(()=>{
  if(!openMenuId)return;
  const onClick=(e:MouseEvent)=>{
   if(menuRef.current&&!menuRef.current.contains(e.target as Node))setOpenMenuId(null);
  };
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpenMenuId(null)};
  document.addEventListener('mousedown',onClick);
  document.addEventListener('keydown',onKey);
  return()=>{document.removeEventListener('mousedown',onClick);document.removeEventListener('keydown',onKey)};
 },[openMenuId]);

 const findAssignment=(targetType:'task'|'package',targetId:string)=>assignments.find((a:any)=>a.data?.targetType===targetType&&a.data?.targetId===targetId);
 const isAssignedToMe=(targetType:'task'|'package',targetId:string)=>{const a=findAssignment(targetType,targetId)?.data;return Boolean(a&&session?.userId&&(a.primaryUserId===session.userId||a.backupUserId===session.userId))};
 const status=(t:any)=>due(t.data,aircraft.find((a:any)=>a.id===t.data.aircraftId)?.data);

 function nextWorkflowAction(t:any):[string,string]|null{
  const d=status(t);
  if(['closed','withdrawn'].includes(t.data.status))return null;
  const mode=taskMode(t.data);
  const st=t.data.reviewState||'draft';
  const isContributor=[...(t.data.taskApproval?.contributors||[]),t.data.modifiedBy,t.data.submittedBy].includes(session?.userId);
  const eligible=(key:string)=>!t.data.taskApproval||t.data.taskApproval.policy[key].includes(session?.role);
  if(st==='draft'&&can('submit'))return ['submit','إرسال للمراجعة'];
  if(st==='submitted'&&mode==='three_person'&&can('review')&&eligible('reviewerRoles')&&!isContributor)return ['review','مراجعة'];
  if(((st==='reviewed'&&mode==='three_person'&&t.data.reviewedBy!==session?.userId)||(st==='submitted'&&mode==='two_person'))&&can('approve')&&eligible('approverRoles')&&!isContributor)return ['approve',mode==='two_person'?'مراجعة واعتماد':'اعتماد'];
  return null;
 }

 // Recommendation 7: inline editing helpers.
 // Only draft tasks (reviewState==='draft' or no taskApproval) can be inline-edited without
 // resetting approval. Approved/submitted/reviewed tasks keep the full-modal path so the user
 // sees the approval-implication notice.
 const canInlineEdit=(t:any)=>can('edit_task')&&(t.data.reviewState==='draft'||!t.data.taskApproval)&&!t.data.schedule;
 const startEdit=(taskId:string,field:string,current:string)=>{setEditingKey(taskId+':'+field);setEditingValue(current||'')};
 const cancelEdit=()=>{setEditingKey(null);setEditingValue('')};
 const commitEdit=(taskId:string,field:string,oldValue:string)=>{if(onInlineEdit&&editingValue.trim()!==(oldValue||'').trim()){onInlineEdit(taskId,field,editingValue.trim())}cancelEdit()};
 const isEditing=(taskId:string,field:string)=>editingKey===taskId+':'+field;

 return <div className="tablewrap">
  <table className="task-table-compact">
   <thead><tr>
    {selectable&&<th style={{width:32}}>تحديد</th>}
    <th>المهمة / المرجع</th>
    <th style={{width:'18%'}}>الطائرة</th>
    <th style={{width:'22%'}}>الحالة / المراجعة</th>
    <th style={{width:'28%'}}>الإجراء</th>
   </tr></thead>
   <tbody>
    {tasks.map((t:any)=>{
     const d=status(t);
     const assigned=findAssignment('task',t.id);
     const taskEntry=entries.find((e:any)=>e.task_id===t.id);
     const taskGuide=computeTaskWorkflowGuide({taskData:t.data as any,accomplishment:taskEntry as any,program:programs.find((p:any)=>p.id===t.data.programRevisionId) as any,session:session as any});
     const eligibleForPkg=t.data.reviewState==='approved'&&!['closed','withdrawn'].includes(t.data.status);
     const checked=selectedTaskIds?.includes(t.id);
     const isExpanded=!!expandedRows[t.id];
     const primaryAction=nextWorkflowAction(t);
     const plane=aircraft.find((a:any)=>a.id===t.data.aircraftId);
     const isExecutionFocus=t.data.reviewState==='approved'&&!['closed','withdrawn'].includes(t.data.status);

     return <Fragment key={t.id}>
      <tr>
       {selectable&&<td>{eligibleForPkg?<input type="checkbox" aria-label={`تحديد ${t.data.name}`} checked={checked} onChange={e=>onToggleSelect?.(t.id,e.target.checked)}/>:<span aria-hidden>—</span>}</td>}
       <td>
        <div className="task-cell-title">
         <button type="button" className="task-expand-toggle" aria-expanded={isExpanded} aria-label={isExpanded?'طي التفاصيل':'توسيع التفاصيل'} onClick={()=>setExpandedRows(prev=>({...prev,[t.id]:!prev[t.id]}))}>
          {isExpanded?<ChevronDown size={14}/>:<ChevronLeft size={14}/>}
         </button>
         <div className="task-cell-title-text">
          {isEditing(t.id,'name')?(
           <input className="task-inline-edit" autoFocus value={editingValue} onChange={e=>setEditingValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commitEdit(t.id,'name',t.data.name)}else if(e.key==='Escape'){e.preventDefault();cancelEdit()}}} onBlur={()=>commitEdit(t.id,'name',t.data.name)} maxLength={150}/>
          ):(
           <strong className={canInlineEdit(t)?'task-inline-editable':''} title={canInlineEdit(t)?'انقر مرتين للتحرير':undefined} onDoubleClick={canInlineEdit(t)?()=>startEdit(t.id,'name',t.data.name):undefined}>{t.data.name}</strong>
          )}
          <small>{t.data.reference||'بدون مرجع'}</small>
         </div>
        </div>
       </td>
       <td className="mono">{plane?.data.name||'—'}</td>
       <td>
        <span className={'badge '+d.status}>{states[d.status]}</span>
        <small>{taskReviewLabel(t.data)}</small>
       </td>
       <td>
        <div className="task-actions-cell task-actions-compact">
         <div className="workflowbuttons">
          {/* Primary quick action — the next workflow step available to this user (Recommendation 10). */}
          {primaryAction?(
           <button type="button" className="primary task-primary-action" onClick={()=>onWorkflow(t,primaryAction[0])}>{primaryAction[1]}</button>
          ):(isExecutionFocus?(
           <button type="button" className="secondary enginebutton" onClick={()=>onShowExecution(t.id)}>الاستحقاق والتنفيذ ↖</button>
          ):(['closed','withdrawn'].includes(t.data.status)?(
            <span className="task-no-action">—</span>
           ):(
            <span className="task-no-action hint">لا يوجد إجراء متاح لك</span>
           )))}
          {/* Overflow menu for secondary actions */}
          <div className="task-actions-menu" ref={openMenuId===t.id?menuRef:undefined}>
           <button type="button" className="link task-actions-trigger" aria-haspopup="menu" aria-expanded={openMenuId===t.id} aria-label="المزيد من الإجراءات" onClick={()=>setOpenMenuId(prev=>prev===t.id?null:t.id)}>
            <MoreHorizontal size={16}/> إجراءات
           </button>
           {openMenuId===t.id&&(
            <div role="menu" className="task-actions-popover">
             <button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onShowExecution(t.id)}}>
              <ArrowUpLeft size={14}/> الاستحقاق والتنفيذ
             </button>
             <button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onOpen('task',t)}}>
              <FileText size={14}/> {can('edit_task')?'عرض وتعديل':'عرض التفاصيل'}
             </button>
             <button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onOpenApproval(t.id)}}>
              <FileText size={14}/> مسار الاعتماد وسجله
             </button>
             {can('edit_task')&&<button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onAssign({targetType:'task',targetId:t.id,targetTitle:t.data.name,existing:assigned})}}>
              <UserCheck size={14}/> تعيين مسؤول
             </button>}
            </div>
           )}
          </div>
         </div>
        </div>
       </td>
      </tr>
      {isExpanded&&(
       <tr className="task-row-detail">
        {selectable&&<td></td>}
        <td colSpan={4}>
         <div className="task-detail-grid">
          <div className="task-detail-col">
           <h4>الاستحقاق والحدود</h4>
           {d.reason&&<small className="error-text">{d.reason}</small>}
           {d.limits.length?d.limits.map((l:any)=><small key={l.unit}>{l.left.toLocaleString('en-US')} {l.unit}</small>):<small className="hint">لا حدود مسجلة.</small>}
           {d.variationStatus&&<small className="variation-label">{d.variationStatus==='within'?'تسامح معتمد — راجع الحدود':'بلغ حد التسامح المعتمد'}</small>}
          </div>
          <div className="task-detail-col">
           <h4>البرنامج والاعتماد</h4>
           {t.data.schedule&&<small className="autotag">استحقاق آلي · المرة {t.data.schedule.sequence}</small>}
           {t.data.programSnapshot&&<small className={programs.find((p:any)=>p.id===t.data.programRevisionId)?.state==='superseded'?'programold':'programtag'}>{t.data.programSnapshot.programCode} / Rev {t.data.programSnapshot.revision} · {t.data.programSnapshot.taskCode}{programs.find((p:any)=>p.id===t.data.programRevisionId)?.state==='superseded'?' — مرتبط بإصدار سابق':''}</small>}
           {isExecutionFocus&&<small className="lifecycle-subhint">{taskGuide.executionBadgeLabel} · المطلوب: {taskGuide.waitingOn}</small>}
          </div>
          <div className="task-detail-col">
           <h4>الإسناد</h4>
           {assigned?.data?(
            <small className={'assignment-badge'+(isAssignedToMe('task',t.id)?' mine':'')}>المسؤول: {(assigned.data.primaryEmail||'غير محدد').split('@')[0]}{assigned.data.shiftLabel?` · ${assigned.data.shiftLabel}`:''}</small>
           ):<small className="hint">لم يُعَيّن مسؤول.</small>}
          </div>
         </div>
         {/* Recommendation 7: inline-editable administrative note in the expanded row. */}
         {canInlineEdit(t)&&(
          <div className="task-inline-note-row">
           <span className="task-inline-note-label">ملاحظة إدارية</span>
           {isEditing(t.id,'administrativeNote')?(
            <textarea className="task-inline-edit task-inline-note" aria-label="ملاحظة إدارية" autoFocus value={editingValue} onChange={e=>setEditingValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();commitEdit(t.id,'administrativeNote',t.data.administrativeNote||'')}else if(e.key==='Escape'){e.preventDefault();cancelEdit()}}} onBlur={()=>commitEdit(t.id,'administrativeNote',t.data.administrativeNote||'')} maxLength={2000} placeholder="أدخل ملاحظة ثم Ctrl+Enter للحفظ…"/>
           ):(
            <div className={'task-inline-note-display'+(t.data.administrativeNote?'':' task-inline-note-empty')} title="انقر مرتين للتحرير" onDoubleClick={()=>startEdit(t.id,'administrativeNote',t.data.administrativeNote||'')}>{t.data.administrativeNote||'— انقر مرتين لإضافة ملاحظة —'}</div>
           )}
          </div>
         )}
        </td>
       </tr>
      )}
     </Fragment>;
    })}
   </tbody>
  </table>
  {!tasks.length&&<div className="empty">لا توجد مهام مطابقة. أضف مهمة للبدء.</div>}
 </div>;
}


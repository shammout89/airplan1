'use client';

import {useLanguage} from './LanguageProvider';

import { t as tr, currentLang } from '../../lib/i18n';

import {useState,useEffect,useRef,Fragment} from 'react';

import {MoreHorizontal,ChevronDown,ChevronLeft,UserCheck,ArrowUpLeft,FileText} from 'lucide-react';

import {due} from '../../lib/due';

import {taskMode,taskReviewLabel} from '../../lib/task-approval';

import {computeTaskWorkflowGuide} from '../../lib/task-workflow-guide';

import type {TaskRecord,AircraftRecord,Accomplishment,ProgramRevision,AssignmentRecord,Session} from '../../lib/types';



const states=(lang:unknown):unknown=>({overdue:tr(lang,"p8ee5c12c","مستحق / متجاوز"),soon:tr(lang,"pd101e4a1","قريب الاستحقاق"),ok:tr(lang,"p0a281cda","ضمن الحدود"),closed:tr(lang,"pd59687ba","مغلق"),withdrawn:tr(lang,"p55c4928e","مسحوب بخطة انتقال"),unknown:tr(lang,"pb2c702e7","غير محدد")});

const stateOf=(lang:unknown):unknown=>({overdue:tr(lang,'tt.overdue','مستحق / متجاوز'),soon:tr(lang,'tt.soon','قريب الاستحقاق'),ok:tr(lang,'tt.ok','ضمن الحدود'),closed:tr(lang,'tt.closed','مغلق'),withdrawn:tr(lang,'tt.withdrawn','مسحوب بخطة انتقال'),unknown:tr(lang,'tt.unknown','غير محدد')});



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

 onAssign:(target:unknown)=>void;

 onInlineEdit?:(taskId:string,key:string,value:string)=>void;

 compact?:boolean;

}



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

 const [editingKey,setEditingKey]=useState<string|null>(null);

 const [editingValue,setEditingValue]=useState<string>('');



 useEffect(()=>{

  if(!openMenuId)return;

  const onClick=(e:MouseEvent)=>{

   if(menuRef.current&&!menuRef.current.contains(e.target as Node))setOpenMenuId(null);

  };

  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpenMenuId(null)};

  document.addEventListener('mousedown',onClick);

  document.addEventListener('keydown',onKey);

  return()=>{document.removeEventListener('mousedown',onClick);document.removeEventListener('keydown',onKey)}

 },[openMenuId]);



 const findAssignment=(targetType:'task'|'package',targetId:string)=>assignments.find((a:unknown)=>a.data?.targetType===targetType&&a.data?.targetId===targetId);

 const isAssignedToMe=(targetType:'task'|'package',targetId:string)=>{const a=findAssignment(targetType,targetId)?.data;return Boolean(a&&session?.userId&&(a.primaryUserId===session.userId||a.backupUserId===session.userId))};

 const status=(t:unknown)=>due(t.data,aircraft.find((a:unknown)=>a.id===t.data.aircraftId)?.data);



 function nextWorkflowAction(t:unknown):[string,string]|null{const lang=currentLang();

  const d=status(t);

  if(['closed','withdrawn'].includes(t.data.status))return null;

  const mode=taskMode(t.data);

  const st=t.data.reviewState||'draft';

  const isContributor=[...(t.data.taskApproval?.contributors||[]),t.data.modifiedBy,t.data.submittedBy].includes(session?.userId);

  const eligible=(key:string)=>!t.data.taskApproval||t.data.taskApproval.policy[key].includes(session?.role);

  if(st==='draft'&&can('submit'))return ['submit',tr(lang,'tt.submit','إرسال للمراجعة')];

  if(st==='submitted'&&mode==='three_person'&&can('review')&&eligible('reviewerRoles')&&!isContributor)return ['review',tr(lang,'tt.review','مراجعة')];

  if(((st==='reviewed'&&mode==='three_person'&&t.data.reviewedBy!==session?.userId)||(st==='submitted'&&mode==='two_person'))&&can('approve')&&eligible('approverRoles')&&!isContributor)return ['approve',mode==='two_person'?tr(lang,'tt.reviewApprove','مراجعة واعتماد'):tr(lang,'tt.approve','اعتماد')];

  return null;

 }



 const canInlineEdit=(t:unknown)=>can('edit_task')&&(t.data.reviewState==='draft'||!t.data.taskApproval)&&!t.data.schedule;

 const startEdit=(taskId:string,field:string,current:string)=>{setEditingKey(taskId+':'+field);setEditingValue(current||'')};

 const cancelEdit=()=>{setEditingKey(null);setEditingValue('')};

 const commitEdit=(taskId:string,field:string,oldValue:string)=>{if(onInlineEdit&&editingValue.trim()!==(oldValue||'').trim()){onInlineEdit(taskId,field,editingValue.trim())}cancelEdit()};

 const isEditing=(taskId:string,field:string)=>editingKey===taskId+':'+field;



 return <div className="tablewrap">

  <table className="task-table-compact">

   <thead><tr>

    {selectable&&<th style={{width:32}}>{tr(lang,'tt.select','تحديد')}</th>}

    <th>{tr(lang,'tt.taskRef','المهمة / المرجع')}</th>

    <th style={{width:'18%'}}>{tr(lang,'tt.aircraft','الطائرة')}</th>

    <th style={{width:'22%'}}>{tr(lang,'tt.statusReview','الحالة / المراجعة')}</th>

    <th style={{width:'28%'}}>{tr(lang,'tt.action','الإجراء')}</th>

   </tr></thead>

   <tbody>

    {tasks.map((t:unknown)=>{

     const d=status(t);

     const assigned=findAssignment('task',t.id);

     const taskEntry=entries.find((e:unknown)=>e.task_id===t.id);

     const taskGuide=computeTaskWorkflowGuide({taskData:t.data as unknown,accomplishment:taskEntry as unknown,program:programs.find((p:unknown)=>p.id===t.data.programRevisionId) as unknown,session:session as unknown});

     const eligibleForPkg=t.data.reviewState==='approved'&&!['closed','withdrawn'].includes(t.data.status);

     const checked=selectedTaskIds?.includes(t.id);

     const isExpanded=!!expandedRows[t.id];

     const primaryAction=nextWorkflowAction(t);

     const plane=aircraft.find((a:unknown)=>a.id===t.data.aircraftId);

     const isExecutionFocus=t.data.reviewState==='approved'&&!['closed','withdrawn'].includes(t.data.status);



     return <Fragment key={t.id}>

      <tr>

       {selectable&&<td>{eligibleForPkg?<input type="checkbox" aria-label={`${tr(lang,'tt.select','تحديد')} ${t.data.name}`} checked={checked} onChange={e=>onToggleSelect?.(t.id,e.target.checked)}/>:<span aria-hidden>—</span>}</td>}

       <td>

        <div className="task-cell-title">

         <button type="button" className="task-expand-toggle" aria-expanded={isExpanded} aria-label={isExpanded?tr(lang,'tt.collapseDetails','طي التفاصيل'):tr(lang,'tt.expandDetails','توسيع التفاصيل')} onClick={()=>setExpandedRows(prev=>({...prev,[t.id]:!prev[t.id]}))}>

          {isExpanded?<ChevronDown size={14}/>:<ChevronLeft size={14}/>}

         </button>

         <div className="task-cell-title-text">

          {isEditing(t.id,'name')?(

           <input className="task-inline-edit" autoFocus value={editingValue} onChange={e=>setEditingValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();commitEdit(t.id,'name',t.data.name)}else if(e.key==='Escape'){e.preventDefault();cancelEdit()}}} onBlur={()=>commitEdit(t.id,'name',t.data.name)} maxLength={150}/>

          ):(

           <strong className={canInlineEdit(t)?'task-inline-editable':''} title={canInlineEdit(t)?tr(lang,'tt.doubleClickEdit','انقر مرتين للتحرير'):undefined} onDoubleClick={canInlineEdit(t)?()=>startEdit(t.id,'name',t.data.name):undefined}>{t.data.name}</strong>

          )}

          <small>{t.data.reference||tr(lang,'tt.noReference','بدون مرجع')}</small>

         </div>

        </div>

       </td>

       <td className="mono">{plane?.data.name||'—'}</td>

       <td>

        <span className={'badge '+d.status}>{stateOf(lang)[d.status]}</span>

        <small>{tr(lang,taskReviewLabel(t.data))}</small>

       </td>

       <td>

        <div className="task-actions-cell task-actions-compact">

         <div className="workflowbuttons">

          {primaryAction?(

           <button type="button" className="primary task-primary-action" onClick={()=>onWorkflow(t,primaryAction[0])}>{primaryAction[1]}</button>

          ):(isExecutionFocus?(

           <button type="button" className="secondary enginebutton" onClick={()=>onShowExecution(t.id)}>{tr(lang,'tt.dueExecution','الاستحقاق والتنفيذ ↖')}</button>

          ):(['closed','withdrawn'].includes(t.data.status)?(

            <span className="task-no-action">—</span>

           ):(

            <span className="task-no-action hint">{tr(lang,'tt.noAction','لا يوجد إجراء متاح لك')}</span>

           )))}

          <div className="task-actions-menu" ref={openMenuId===t.id?menuRef:undefined}>

           <button type="button" className="link task-actions-trigger" aria-haspopup="menu" aria-expanded={openMenuId===t.id} aria-label={tr(lang,'tt.moreActions','المزيد من الإجراءات')} onClick={()=>setOpenMenuId(prev=>prev===t.id?null:t.id)}>

            <MoreHorizontal size={16}/> {tr(lang,'tt.actions','إجراءات')}

           </button>

           {openMenuId===t.id&&(

            <div role="menu" className="task-actions-popover">

             <button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onShowExecution(t.id)}}>

              <ArrowUpLeft size={14}/> {tr(lang,'tt.dueExecution','الاستحقاق والتنفيذ')}

             </button>

             <button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onOpen('task',t)}}>

              <FileText size={14}/> {can('edit_task')?tr(lang,'tt.viewEdit','عرض وتعديل'):tr(lang,'tt.viewDetails','عرض التفاصيل')}

             </button>

             <button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onOpenApproval(t.id)}}>

              <FileText size={14}/> {tr(lang,'tt.approvalPath','مسار الاعتماد وسجله')}

             </button>

             {can('edit_task')&&<button type="button" role="menuitem" className="task-actions-item" onClick={()=>{setOpenMenuId(null);onAssign({targetType:'task',targetId:t.id,targetTitle:t.data.name,existing:assigned})}}>

              <UserCheck size={14}/> {tr(lang,'tt.assignOwner','تعيين مسؤول')}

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

           <h4>{tr(lang,'tt.dueLimits','الاستحقاق والحدود')}</h4>

           {d.reason&&<small className="error-text">{d.reason}</small>}

           {d.limits.length?d.limits.map((l:unknown)=><small key={l.unit}>{l.left.toLocaleString('en-US')} {l.unit}</small>):<small className="hint">{tr(lang,'tt.noLimits','لا حدود مسجلة.')}</small>}

           {d.variationStatus&&<small className="variation-label">{d.variationStatus==='within'?tr(lang,'tt.withinVariation','تسامح معتمد — راجع الحدود'):tr(lang,'tt.reachedVariation','بلغ حد التسامح المعتمد')}</small>}

          </div>

          <div className="task-detail-col">

           <h4>{tr(lang,'tt.programApproval','البرنامج والاعتماد')}</h4>

           {t.data.schedule&&<small className="autotag">{tr(lang,'tt.autoDue','استحقاق آلي')} · {tr(lang,'tt.occurrence','المرة')} {t.data.schedule.sequence}</small>}

           {t.data.programSnapshot&&<small className={programs.find((p:unknown)=>p.id===t.data.programRevisionId)?.state==='superseded'?'programold':'programtag'}>{t.data.programSnapshot.programCode} / Rev {t.data.programSnapshot.revision} · {t.data.programSnapshot.taskCode}{programs.find((p:unknown)=>p.id===t.data.programRevisionId)?.state==='superseded'?' — '+tr(lang,'tt.priorRevision','مرتبط بإصدار سابق'):''}</small>}

           {isExecutionFocus&&<small className="lifecycle-subhint">{taskGuide.executionBadgeLabel} · {tr(lang,'tt.required','المطلوب:')} {taskGuide.waitingOn}</small>}

          </div>

          <div className="task-detail-col">

           <h4>{tr(lang,'tt.assignment','الإسناد')}</h4>

           {assigned?.data?(

            <small className={'assignment-badge'+(isAssignedToMe('task',t.id)?' mine':'')}>{tr(lang,'tt.assignee','المسؤول:')} {(assigned.data.primaryEmail||tr(lang,'tt.notSpecified','غير محدد')).split('@')[0]}{assigned.data.shiftLabel?` · ${assigned.data.shiftLabel}`:''}</small>

           ):<small className="hint">{tr(lang,'tt.notAssigned','لم يُعَيّن مسؤول.')}</small>}

          </div>

         </div>

         {canInlineEdit(t)&&(

          <div className="task-inline-note-row">

           <span className="task-inline-note-label">{tr(lang,'tt.adminNote','ملاحظة إدارية')}</span>

           {isEditing(t.id,'administrativeNote')?(

            <textarea className="task-inline-edit task-inline-note" aria-label={tr(lang,'tt.adminNote','ملاحظة إدارية')} autoFocus value={editingValue} onChange={e=>setEditingValue(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();commitEdit(t.id,'administrativeNote',t.data.administrativeNote||'')}else if(e.key==='Escape'){e.preventDefault();cancelEdit()}}} onBlur={()=>commitEdit(t.id,'administrativeNote',t.data.administrativeNote||'')} maxLength={2000} placeholder={tr(lang,'tt.addNote','أدخل ملاحظة ثم Ctrl+Enter للحفظ…')}/>

           ):(

            <div className={'task-inline-note-display'+(t.data.administrativeNote?'':' task-inline-note-empty')} title={tr(lang,'tt.doubleClickEdit','انقر مرتين للتحرير')} onDoubleClick={()=>startEdit(t.id,'administrativeNote',t.data.administrativeNote||'')}>{t.data.administrativeNote||tr(lang,'tt.noNote','— انقر مرتين لإضافة ملاحظة —')}</div>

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

  {!tasks.length&&<div className="empty">{tr(lang,'tt.noTasks','لا توجد مهام مطابقة. أضف مهمة للبدء.')}</div>}

 </div>;

}


'use client';
import {useEffect,useRef,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {Bell} from 'lucide-react';
import {usePendingApproval,useManagedApproval} from './ApprovalAccess';

const TAB_BY_ENTITY:Record<string,string>={
 program:'program',correction:'corrections',execution:'execution',
 package:'packages',component:'components',movement:'resources',
 document:'documents',material:'inventory',stock_move:'inventory',
 technical_revision:'technical',applicability:'technical',technical_execution:'technical',
 unit_classification:'powerunits',unit_usage:'powerunits',unit_correction:'powerunits',unit_service:'powerunits',
 deferral_rule:'defects',deferral:'defects',defect_extension:'defects',rectification:'technical',
 assembly:'components',opening_status:'aircraft',schedule_variation:'fleetplan',
 work_card:'execution',work_template:'technical',calibration:'inventory',
 engineering_change:'technical',damage_finding:'fieldwork',repair_order:'repairpools',
};

type Entry={id:string,title:string,subtitle?:string,rejectionReason?:string,createdAt?:string,read:boolean,tab:string,action?:unknown};

export default function NotificationBell({session,liveItems,onAction,onNavigate}:{session:unknown,liveItems:unknown[],onAction:(item:unknown)=>void,onNavigate:(tab:string)=>void}){
 const {lang}=useLanguage();
 const [open,setOpen]=useState(false),[items,setItems]=useState<Entry[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const box=useRef<HTMLDivElement>(null);
 // Close the panel on a click outside it or with Escape.
 useEffect(()=>{
  if(!open)return;
  const onDown=(e:MouseEvent)=>{if(box.current&&!box.current.contains(e.target as Node))setOpen(false)};
  const onKey=(e:KeyboardEvent)=>{if(e.key==='Escape')setOpen(false)};
  document.addEventListener('mousedown',onDown);
  document.addEventListener('keydown',onKey);
  return()=>{document.removeEventListener('mousedown',onDown);document.removeEventListener('keydown',onKey)};
 },[open]);
 const pending=usePendingApproval(),managed=useManagedApproval();
 // Live items come from the loaded screen data, not from the user's own rows.
 // Hide any approval action that is not this user's step, and execution steps
 // that the server already sends as a per-user notification.
 const concerns=(x:unknown)=>{
  if(!x)return true;
  if(['execute_review','execute_approve'].includes(x.actionKind))return false;
  if(x.entityType==='task'||!['review','approve'].includes(x.actionKind))return true;
  if(!managed(x.entityId))return true;
  return pending(x.entityId,x.actionKind);
 };
 const visible=items.filter(i=>!i.action||concerns(i.action));

 async function load(){
  try{
   const r=await apiFetch('/api/notifications/inbox'),j:unknown=await r.json();
   if(!r.ok)throw Error(j.error);
   const read=new Set<string>(Array.isArray(j.readIds)?j.readIds:[]);
   const server:Entry[]=(j.items||[]).map((x:unknown)=>({id:x.id,title:x.title,subtitle:x.entity?undefined:undefined,rejectionReason:x.rejectionReason||undefined,createdAt:x.createdAt,read:!!x.read||read.has(x.id),tab:TAB_BY_ENTITY[x.entity]||'dashboard',action:null}));
   const liveRaw=(liveItems||[]).slice(0,20).map((x:unknown)=>({id:'live:'+x.id,title:x.title,subtitle:x.subtitle,createdAt:undefined,read:read.has('live:'+x.id),tab:x.tab||'dashboard',action:x}));
   setItems([...liveRaw,...server]);
   setError('');
  }catch(e:unknown){setError(e.message)}
 }
 useEffect(()=>{load();const timer=setInterval(load,60000);const onFocus=()=>load();window.addEventListener('focus',onFocus);return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus)}},[session?.userId,liveItems.length]);

 const unread=visible.filter(i=>!i.read).length;

 async function markRead(ids:string[]){
  if(!ids.length)return;
  try{
   const r=await apiFetch('/api/notifications/inbox',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ids})});
   const j:unknown=await r.json();
   if(!r.ok)throw Error(j.error);
   setItems(prev=>prev.map(i=>ids.includes(i.id)?{...i,read:true}:i));
  }catch(e:unknown){setError(e.message)}
 }

 function choose(item:Entry){
  if(!item.read)markRead([item.id]);
  setOpen(false);
  if(item.action)onAction(item.action);
  else onNavigate(item.tab);
 }

 async function markAll(){
  setBusy(true);
  await markRead(visible.filter(i=>!i.read).map(i=>i.id));
  setBusy(false);
 }

 return <div className="notification-center" ref={box}>
  <button type="button" className="secondary notification-bell" aria-label={t(lang,'appr.bellAria','مركز الإشعارات ({a} غير مقروء)',{a:unread})} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>
   <Bell size={17}/>
   {unread>0&&<span className="notification-count">{unread>99?'99+':unread}</span>}
  </button>
  {open&&<div className="notification-popover" role="region" aria-label={t(lang,'appr.bell','مركز الإشعارات')}>
   <div className="notification-head">
    <strong>{t(lang,'appr.bell','مركز الإشعارات')} {unread>0&&<span className="badge soon">{unread}</span>}</strong>
    {unread>0&&<button type="button" disabled={busy} onClick={markAll}>{t(lang,'appr.markAll','تحديد الكل كمقروء')}</button>}
   </div>
   {error&&<p className="error" role="alert">{error}</p>}
   {!visible.length?<p className="notification-empty">{t(lang,'appr.empty','لا توجد إشعارات تحتاج تدخلك الآن.')}</p>:
    <div className="notification-list">
     {visible.map(item=><button type="button" className={'notification-item '+(item.read?'read':'unread')} key={item.id} onClick={()=>choose(item)}>
      <span className="notification-dot" aria-hidden="true"/>
      <div>
       <strong>{item.title}</strong>
       {item.rejectionReason&&<small className="error-text notification-rejection">{item.rejectionReason}</small>}
       {item.subtitle&&<small>{item.subtitle}</small>}
       {item.createdAt&&<time>{new Date(item.createdAt).toLocaleString('ar-JO',{timeZone:'Asia/Amman'})}</time>}
      </div>
     </button>)}
    </div>}
  </div>}
 </div>;
}

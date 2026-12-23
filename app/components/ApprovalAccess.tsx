'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import type {ComponentType} from 'react';
import {apiFetch} from '../client-fetch';


// targetId -> the action the current user must take next (review or approve).
// A named approver sees the action button without the role permission. The
// server still checks every step when the action is sent.
const ApprovalSteps=createContext<Map<string,string>>(new Map());
const ManagedTargets=createContext<Set<string>>(new Set());
type ReassignmentData={pending:any[];members:any[];actorId:string};
type ReassignmentCenterProps={data:ReassignmentData;onRefresh:()=>void;onClose:()=>void};

export function ApprovalAccessProvider({children}:{children:React.ReactNode}){
 const [steps,setSteps]=useState<Map<string,string>>(new Map());
 const [managed,setManaged]=useState<Set<string>>(new Set());
 const [reassignmentData,setReassignmentData]=useState<ReassignmentData|null>(null);
 const [ReassignmentCenter,setReassignmentCenter]=useState<ComponentType<ReassignmentCenterProps>|null>(null);
 const openReassignmentCenter=async()=>{const module=await import('./ApprovalReassignmentCenter');setReassignmentCenter(()=>module.default)};
 useEffect(()=>{
  let alive=true;
  const load=()=>{apiFetch('/api/approvals/mine').then(r=>r.ok?r.json():null).then((raw:unknown)=>{const j=raw as {keys?:{targetId:unknown;action:unknown}[];managed?:unknown[];canReassign?:boolean}|null;if(!alive||!j)return;if(Array.isArray(j.keys))setSteps(new Map(j.keys.map((k:{targetId:unknown;action:unknown})=>[String(k.targetId),String(k.action)])));if(Array.isArray(j.managed))setManaged(new Set(j.managed.map(String)));if(j.canReassign)apiFetch('/api/approvals/reassign').then(r=>r.ok?r.json():null).then((data:unknown)=>{if(alive)setReassignmentData(data&&typeof data==='object'?data as ReassignmentData:null)}).catch(()=>{if(alive)setReassignmentData(null)});else setReassignmentData(null)}).catch(()=>{if(alive)setReassignmentData(null)})};
  load();
  window.addEventListener('approval-access-refresh',load);
  return()=>{alive=false;window.removeEventListener('approval-access-refresh',load)};
 },[]);
 return <ApprovalSteps.Provider value={steps}><ManagedTargets.Provider value={managed}>{children}{reassignmentData?.pending.length? <div className="fixed bottom-4 end-4 z-[90]" dir={typeof document!=='undefined'&&document.documentElement.lang==='en'?'ltr':'rtl'}><button type="button" onClick={()=>{void openReassignmentCenter()}} className="rounded-full border border-[var(--color-blue-29)] bg-[var(--color-neutral-1)] px-4 py-2 text-sm font-semibold shadow-lg hover:bg-[var(--color-blue-38)]" aria-haspopup="dialog">{typeof document!=='undefined'&&document.documentElement.lang==='en'?'Approver management':'إدارة المعتمدين'} <span className="ms-1 rounded-full bg-[var(--color-blue-38)] px-2 py-0.5 text-xs">{reassignmentData.pending.length}</span></button></div>:null}{ReassignmentCenter&&reassignmentData&&<ReassignmentCenter data={reassignmentData} onRefresh={()=>window.dispatchEvent(new Event('approval-access-refresh'))} onClose={()=>setReassignmentCenter(null)}/>}</ManagedTargets.Provider></ApprovalSteps.Provider>;
}

export function useApprovalAccess(permissions?:string[]|null){
 const steps=useContext(ApprovalSteps);
 return (action:string,targetId?:string|null)=>Boolean(permissions?.includes(action)||(targetId&&steps.get(String(targetId))===action));
}

// True when the current user is the next named approver for this record.
// Used to show the approve button on a submitted record in a one-user chain.
export function useManagedApproval(){
 const managed=useContext(ManagedTargets);
 return (targetId?:string|null)=>Boolean(targetId&&managed.has(String(targetId)));
}

export function usePendingApproval(){
 const steps=useContext(ApprovalSteps);
 return (targetId?:string|null,action?:string)=>Boolean(targetId&&steps.get(String(targetId))===action);
}

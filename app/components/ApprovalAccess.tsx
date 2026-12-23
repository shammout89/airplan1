'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import dynamic from 'next/dynamic';
import {apiFetch} from '../client-fetch';
const ApprovalReassignmentCenter=dynamic(()=>import('./ApprovalReassignmentCenter'),{ssr:false});

// targetId -> the action the current user must take next (review or approve).
// A named approver sees the action button without the role permission. The
// server still checks every step when the action is sent.
const ApprovalSteps=createContext<Map<string,string>>(new Map());
const ManagedTargets=createContext<Set<string>>(new Set());

export function ApprovalAccessProvider({children}:{children:React.ReactNode}){
 const [steps,setSteps]=useState<Map<string,string>>(new Map());
 const [managed,setManaged]=useState<Set<string>>(new Set());
 const [reassignmentData,setReassignmentData]=useState<{pending:any[];members:any[];actorId:string}|null>(null);
 useEffect(()=>{
  let alive=true;
  const load=()=>{apiFetch('/api/approvals/mine').then(r=>r.ok?r.json():null).then((raw:unknown)=>{const j=raw as {keys?:{targetId:unknown;action:unknown}[];managed?:unknown[];canReassign?:boolean}|null;if(!alive||!j)return;if(Array.isArray(j.keys))setSteps(new Map(j.keys.map((k:{targetId:unknown;action:unknown})=>[String(k.targetId),String(k.action)])));if(Array.isArray(j.managed))setManaged(new Set(j.managed.map(String)));if(j.canReassign)apiFetch('/api/approvals/reassign').then(r=>r.ok?r.json():null).then((data:unknown)=>{if(alive)setReassignmentData(data&&typeof data==='object'?data as {pending:any[];members:any[];actorId:string}:null)}).catch(()=>{if(alive)setReassignmentData(null)});else setReassignmentData(null)}).catch(()=>{if(alive)setReassignmentData(null)})};
  load();
  window.addEventListener('approval-access-refresh',load);
  return()=>{alive=false;window.removeEventListener('approval-access-refresh',load)};
 },[]);
 return <ApprovalSteps.Provider value={steps}><ManagedTargets.Provider value={managed}>{children}{reassignmentData&&<ApprovalReassignmentCenter data={reassignmentData} onRefresh={()=>window.dispatchEvent(new Event('approval-access-refresh'))}/>}</ManagedTargets.Provider></ApprovalSteps.Provider>;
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

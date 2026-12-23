'use client';
import {useState} from 'react';
import {apiFetch} from '../client-fetch';

type PendingApproval={
 entity:string;targetId:string;etag:string;state:string;stepIndex:number;action:string;
 currentApproverId:string;currentApproverEmail:string|null;label:string;targetLabel:string;
 blockedUserIds:string[];
};
type Member={userId:string;email:string;role:string};
type Props={data:{pending:PendingApproval[];members:Member[];actorId:string};onRefresh:()=>void};

export default function ApprovalReassignmentCenter({data,onRefresh}:Props){
 const [open,setOpen]=useState(false),[selectedKey,setSelectedKey]=useState(''),[replacement,setReplacement]=useState(''),[reason,setReason]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const lang=typeof document!=='undefined'&&document.documentElement.lang==='en'?'en':'ar';
 const tx=(ar:string,en:string)=>lang==='en'?en:ar;
 if(!data.pending.length)return null;
 const selected=data.pending.find(p=>p.entity+':'+p.targetId===selectedKey)||null;
 const candidates=selected?data.members.filter(m=>!selected.blockedUserIds.includes(m.userId)):[];
 const openPanel=()=>{setSelectedKey(data.pending[0].entity+':'+data.pending[0].targetId);setReplacement('');setReason('');setError('');setOpen(true)};
 const closePanel=()=>{if(!busy)setOpen(false)};
 const submit=async()=>{
  if(!selected||!replacement||reason.trim().length<10)return;
  setBusy(true);setError('');
  try{
   const response=await apiFetch('/api/approvals/reassign',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
    action:'reassign',entity:selected.entity,targetId:selected.targetId,etag:selected.etag,
    expectedApproverId:selected.currentApproverId,replacementApproverId:replacement,reason:reason.trim()
   })});
   const result=await response.json().catch(()=>({})) as {error?:unknown};
   if(!response.ok)throw new Error(String(result?.error||tx('تعذر إعادة تعيين المعتمد','Could not reassign approver')));
   setOpen(false);setSelectedKey('');setReplacement('');setReason('');onRefresh();
  }catch(e){setError(e instanceof Error?e.message:tx('تعذر إتمام العملية','The operation could not be completed'))}
  finally{setBusy(false)}
 };
 return <div className="fixed bottom-4 end-4 z-[90]" dir={lang==='ar'?'rtl':'ltr'}>
  <button type="button" onClick={openPanel} className="rounded-full border border-[var(--color-blue-29)] bg-[var(--color-neutral-1)] px-4 py-2 text-sm font-semibold shadow-lg hover:bg-[var(--color-blue-38)]" aria-haspopup="dialog" aria-expanded={open}>
   {tx('إدارة المعتمدين','Approver management')} <span className="ms-1 rounded-full bg-[var(--color-blue-38)] px-2 py-0.5 text-xs">{data.pending.length}</span>
  </button>
  {open&&<div role="presentation" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/45 p-4" onClick={closePanel}>
   <section role="dialog" aria-modal="true" aria-labelledby="approval-reassign-title" className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[var(--color-blue-29)] bg-[var(--color-neutral-1)] p-5 shadow-2xl" onClick={e=>e.stopPropagation()}>
    <div className="mb-4 flex items-start justify-between gap-3">
     <div>
      <h2 id="approval-reassign-title" className="text-lg font-bold">{tx('إعادة تعيين المعتمد المنتظر','Reassign pending approver')}</h2>
      <p className="mt-1 text-sm text-[var(--color-blue-9)]">{tx('يُحفظ المعتمد الأصلي وسجل التغيير وسببه. لا تُعاد كتابة سلسلة الموافقة الأصلية.','The original approver and the reason for reassignment are retained in the audit history.')}</p>
     </div>
     <button type="button" onClick={closePanel} className="rounded-lg border border-[var(--color-blue-29)] px-3 py-1 text-sm" aria-label={tx('إغلاق','Close')}>×</button>
    </div>
    <div className="space-y-4">
     <label className="block text-sm font-medium">
      {tx('الطلب','Request')}
      <select className="mt-1 w-full rounded-lg border border-[var(--color-blue-29)] bg-[var(--color-neutral-1)] p-2" value={selectedKey} onChange={e=>{setSelectedKey(e.target.value);setReplacement('');setReason('');setError('')}}>
       <option value="">{tx('اختر طلباً','Select a request')}</option>
       {data.pending.map(p=><option key={p.entity+':'+p.targetId} value={p.entity+':'+p.targetId}>{p.label} — {p.targetLabel} — {p.currentApproverEmail||p.currentApproverId}</option>)}
      </select>
     </label>
     {selected&&<>
      <div className="rounded-lg bg-[var(--color-blue-38)] p-3 text-sm">
       <div><strong>{tx('المعتمد المنتظر:','Current approver:')}</strong> {selected.currentApproverEmail||selected.currentApproverId}</div>
       <div className="mt-1"><strong>{tx('الخطوة:','Step:')}</strong> {selected.action==='approve'?tx('اعتماد نهائي','Final approval'):tx('مراجعة','Review')}</div>
      </div>
      <label className="block text-sm font-medium">
       {tx('المعتمد البديل','Replacement member')}
       <select className="mt-1 w-full rounded-lg border border-[var(--color-blue-29)] bg-[var(--color-neutral-1)] p-2" value={replacement} onChange={e=>setReplacement(e.target.value)}>
        <option value="">{tx('اختر عضواً نشطاً','Select an active member')}</option>
        {candidates.map(m=><option key={m.userId} value={m.userId}>{m.email} ({m.role})</option>)}
       </select>
      </label>
      <label className="block text-sm font-medium">
       {tx('سبب إعادة التعيين (10 أحرف على الأقل)','Reason for reassignment (at least 10 characters)')}
       <textarea className="mt-1 min-h-24 w-full rounded-lg border border-[var(--color-blue-29)] bg-[var(--color-neutral-1)] p-2" rows={3} maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)} placeholder={tx('اذكر سبب عدم توفر المعتمد الحالي...','Explain why the current approver is unavailable...')}/>
      </label>
     </>}
     {error&&<p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-800">{error}</p>}
     <div className="flex flex-wrap justify-end gap-2">
      <button type="button" onClick={closePanel} disabled={busy} className="rounded-lg border border-[var(--color-blue-29)] px-4 py-2 text-sm">{tx('إلغاء','Cancel')}</button>
      <button type="button" onClick={submit} disabled={busy||!selected||!replacement||reason.trim().length<10||!candidates.length} className="rounded-lg bg-[var(--color-teal-1)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{busy?tx('جارٍ الحفظ...','Saving...'):tx('تأكيد إعادة التعيين','Confirm reassignment')}</button>
     </div>
    </div>
   </section>
  </div>}
 </div>;
}

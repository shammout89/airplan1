'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t,roleLabel} from '../../lib/i18n';
import {approvalModuleCodes,approvalModuleLabel} from '../../lib/approval-labels';
import {ChevronUp,ChevronDown,X,Users} from 'lucide-react';

// Simple approval policy: one module dropdown, one ordered approver list,
// one save button. No task/program editors, no role checkboxes, no history.
export default function TaskApprovalPolicy(){
 const {lang}=useLanguage();
 const [canEdit,setCanEdit]=useState(false);
 const [users,setUsers]=useState<any[]>([]);
 const [policies,setPolicies]=useState<Record<string,any>>({});
 const [moduleSel,setModuleSel]=useState('');
 const [approvers,setApprovers]=useState<string[]>([]);
 const [previousId,setPreviousId]=useState<string|null>(null);
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');

 async function load(){
  setLoading(true);setError('');
  try{
   const r=await apiFetch('/api/settings'),j:any=await r.json();
   if(!r.ok)throw Error(j.error);
   setCanEdit(!!j.canEdit);
   const map:Record<string,any>={};
   for(const s of (j.settings||[]))if(s.kind==='approval')map[s.code]=s;
   setPolicies(map);
   if(j.canEdit){
    const u=await apiFetch('/api/team'),uj:any=await u.json();
    setUsers(u.ok?(uj.members||[]).filter((m:any)=>m.userId&&m.state!=='disabled'):[]);
   }else{
    setUsers([]);
   }
  }catch(e:any){setError(e.message)}
  finally{setLoading(false)}
 }
 useEffect(()=>{load()},[]);

 function chooseModule(code:string){
  setModuleSel(code);setMessage('');setError('');
  const p=policies[code];
  setApprovers(Array.isArray(p?.data?.approvers)?p.data.approvers:[]);
  setPreviousId(p?.id||null);
 }
 function move(index:number,direction:number){
  const next=[...approvers],to=index+direction;
  if(to<0||to>=next.length)return;
  [next[index],next[to]]=[next[to],next[index]];
  setApprovers(next);setMessage('');
 }
 function remove(id:string){setApprovers(prev=>prev.filter(x=>x!==id));setMessage('')}
 function add(id:string){if(!id||approvers.includes(id))return;setApprovers(prev=>[...prev,id]);setMessage('')}

 async function save(e:React.FormEvent){
  e.preventDefault();
  if(!moduleSel)return;
  setBusy(true);setError('');setMessage('');
  try{
   const prior=policies[moduleSel]?.data||{};const data={...prior,reviewerRoles:Array.isArray(prior.reviewerRoles)&&prior.reviewerRoles.length?prior.reviewerRoles:['admin','reviewer'],approverRoles:Array.isArray(prior.approverRoles)&&prior.approverRoles.length?prior.approverRoles:['admin','approver'],requireDocument:moduleSel==='document'?false:prior.requireDocument===true,approvers:[...approvers],mode:prior.mode==='two_person'?'two_person':'three_person'};
   const r=await apiFetch('/api/settings',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:'approval',code:moduleSel,data,previousId})});
   const j:any=await r.json();
   if(!r.ok)throw Error(j.error);
   setPreviousId(j.id);
   setPolicies(prev=>({...prev,[moduleSel]:{...prev[moduleSel],id:j.id,data:{...prev[moduleSel]?.data,...data}}}));
   setMessage(t(lang,'appr.saved','حُفظت سياسة الاعتماد. سيصل إشعار إلى كل مستخدم في مركز الإشعارات عند وصول دوره.'));
  }catch(e:any){setError(e.message)}
  finally{setBusy(false)}
 }

 const available=users.filter(u=>!approvers.includes(u.userId));
 const person=(id:string)=>users.find(u=>u.userId===id);

 if(loading)return <section className="panel modulepanel approval-policy-simple"><p role="status">{t(lang,'appr.loading','جارٍ تحميل سياسة الاعتماد…')}</p></section>;

 return <section className="panel modulepanel approval-policy-simple">
  <h2><Users size={20}/> {t(lang,'appr.title','سياسة الاعتماد')}</h2>
  <p>{t(lang,'appr.desc','اختر الموديول أو الإجراء، ثم أضف المستخدمين بالترتيب. ينفّذ كل مستخدم خطوته بالترتيب، ويعتمد الأخير الطلب.')}</p>

  {error&&<p className="error" role="alert">{error} <button type="button" className="secondary" onClick={load}>{t(lang,'appr.reload','إعادة التحميل')}</button></p>}
  {message&&<p className="notice" role="status">{message}</p>}
  {!canEdit&&<p className="notice" role="status">{t(lang,'appr.readonly','عرض فقط. تعديل سياسة الاعتماد متاح لمالك النظام.')}</p>}

  <label className="approval-field">{t(lang,'appr.module','الموديول أو الإجراء')}
   <select value={moduleSel} onChange={e=>chooseModule(e.target.value)} disabled={busy||!canEdit}>
    <option value="">{t(lang,'appr.chooseModule','— اختر الموديول أو الإجراء —')}</option>
    {approvalModuleCodes.map(code=><option value={code} key={code}>{approvalModuleLabel(code, lang)}</option>)}
   </select>
  </label>

  {moduleSel&&<form onSubmit={save}>
   <h3>{t(lang,'appr.approvers','المستخدمون المعتمدون بالترتيب')}</h3>
   <p className="hint">{t(lang,'appr.approversHint','الخطوة الأولى لأول مستخدم في القائمة، ثم التالي، والأخير يعتمد. المستخدم الوحيد يعتمد في خطوة واحدة.')}</p>

   <div className="approval-order" role="list">
    {approvers.map((id,index)=>{
     const u=person(id);
     return <div className="approval-order-row" role="listitem" key={id}>
      <span className="approval-step">{index+1}</span>
      <span className="approval-person">
       <strong>{u?.email||id}</strong>
       {u?.role&&<small>{roleLabel(lang,u.role)}</small>}
      </span>
      <span className="approval-arrows">
       <button type="button" aria-label={t(lang,'appr.moveUp','تحريك لأعلى')} disabled={index===0||busy||!canEdit} onClick={()=>move(index,-1)}><ChevronUp size={16}/></button>
       <button type="button" aria-label={t(lang,'appr.moveDown','تحريك لأسفل')} disabled={index===approvers.length-1||busy||!canEdit} onClick={()=>move(index,1)}><ChevronDown size={16}/></button>
       <button type="button" aria-label={t(lang,'appr.remove','إزالة')} disabled={busy||!canEdit} onClick={()=>remove(id)}><X size={16}/></button>
      </span>
     </div>;
    })}
    {!approvers.length&&<p className="hint">{t(lang,'appr.noApprovers','لم تحدد معتمدين لهذا الموديول بعد.')}</p>}
   </div>

   <label className="approval-field">{t(lang,'appr.addUser','إضافة مستخدم للموافقة')}
    <select value="" onChange={e=>add(e.target.value)} disabled={busy||!canEdit||!available.length}>
     <option value="">{available.length?t(lang,'appr.chooseUser','— اختر مستخدمًا —'):t(lang,'appr.allAdded','كل المستخدمين مضافون')}</option>
     {available.map(u=><option value={u.userId} key={u.userId}>{u.email} — {roleLabel(lang,u.role)}</option>)}
    </select>
   </label>
   {!users.length&&canEdit&&<p className="hint">{t(lang,'appr.noUsers','لا يوجد مستخدمون نشطون. أضف المستخدمين من قسم المستخدمون والصلاحيات.')}</p>}

   {canEdit&&<button type="submit" className="primary" disabled={busy} style={{marginTop:12}}>{busy?t(lang,'appr.saving','جارٍ الحفظ…'):t(lang,'appr.save','حفظ سياسة الاعتماد')}</button>}
  </form>}
 </section>;
}

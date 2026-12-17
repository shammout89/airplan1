'use client';
import {t, type Lang} from '../../lib/i18n';
import {Plus,X,Trash2,Plane,Wallet,Gauge,CalendarClock,Upload,FileText,Paperclip} from 'lucide-react';
import {leaseTypes,leaseReserveBases,leaseReturnConditions,maxLeaseReserves,leaseSettlementCycles,leaseFormDefaults} from '../../lib/lease-view';
import {attachmentCategoriesFromSetting,type AttachmentCategoryItem,attachmentCategoryFileError,attachmentAcceptString} from '../../lib/attachment-categories';
import {type LessorItem} from '../../lib/lessors';
import {EvidenceList} from './OperationalForm';

const fmt=(n:any)=>{if(n===null||n===undefined||n==='')return '—';const v=Number(n);return Number.isFinite(v)?v.toLocaleString('en-US',{maximumFractionDigits:1}):'—'};
const basisLabel=(b:string)=>leaseReserveBases[b]||b;

export function LeasingContractFormModal({lang, busy, canSave, form, setForm, data, activeLessors, lessorChoices, attachmentCategories, leaseFiles, setLeaseFiles, leaseFileCategories, setLeaseFileCategories, leaseCategoryErrors, setLeaseCategoryErrors, error, reserve, condition, onSave, onClose}: {lang:Lang;busy:boolean;canSave:boolean;form:any;setForm:(f:any)=>void;data:any;activeLessors:LessorItem[];lessorChoices:string[];attachmentCategories:AttachmentCategoryItem[];leaseFiles:File[];setLeaseFiles:(f:File[]|((prev:File[])=>File[]))=>void;leaseFileCategories:string[];setLeaseFileCategories:(f:string[]|((prev:string[])=>string[]))=>void;leaseCategoryErrors:Record<string,string>;setLeaseCategoryErrors:(f:Record<string,string>|((prev:Record<string,string>)=>Record<string,string>))=>void;error:any;reserve:(index:number,key:string,value:any)=>void;condition:(code:string,on:boolean)=>void;onSave:(e:any)=>void;onClose:()=>void}) {
  if (!form) return null;
  return (
<div className="overlay"><section className="modal programmodal lease-modal" role="dialog" aria-modal="true" aria-label={t(lang,"p37a940ca","ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ط·ط§ط¦ط±ط©")}>
   <div className="sectionhead"><h2>{form.id?t(lang,"p0ed84ba0","طھط¹ط¯ظٹظ„ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط±"):t(lang,"p7f804d48","ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ط¬ط¯ظٹط¯")}</h2><button type="button" className="iconbutton" disabled={busy} onClick={onClose} aria-label={t(lang,"p5bf826c5","ط¥ط؛ظ„ط§ظ‚")}><X/></button></div>
   <form onSubmit={onSave}>
    <fieldset className="formfieldset" disabled={busy}>
     <div className="lease-form-body">
      {error&&<div className="error" role="alert">{error}</div>}
      {!activeLessors.length&&<div className="notice" role="status">{t(lang,"p7ba62718","ظ„ط§ طھظˆط¬ط¯ ط¬ظ‡ط§طھ ظ…ط¤ط¬ط±ط© ظ…ظپط¹ظ‘ظ„ط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھط› ظپط¹ظ‘ظ„ ط¬ظ‡ط© ظ…ظ† آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ… â†گ ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط©آ» ظ‚ط¨ظ„ ط¥ظ†ط´ط§ط، ط¹ظ‚ط¯ ط¬ط¯ظٹط¯.")}</div>}
      <div className="lease-form-section">
       <h3>{t(lang,"p57837eda","ط£ط·ط±ط§ظپ ط§ظ„ط¹ظ‚ط¯ ظˆظ…ط±ط¬ط¹ظٹطھظ‡")}</h3>
       <div className="formgrid">
        <label>{t(lang,"pbd1c8c01","ط§ظ„ط·ط§ط¦ط±ط©")}<select required value={form.aircraftId} disabled={!!form.id} onChange={e=>setForm({...form,aircraftId:e.target.value})}><option value="">{t(lang,"pbfb9bd45","ط§ط®طھط±â€¦")}</option>{data.aircraft.map((a:any)=><option key={a.id} value={a.id}>{a.data.name}</option>)}</select></label>
        <label>{t(lang,"pc8420520","ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…ط¤ط¬ط±ط©")}<select required value={form.lessor||''} onChange={e=>setForm({...form,lessor:e.target.value})}><option value="">{t(lang,"pbfb9bd45","ط§ط®طھط±â€¦")}</option>{lessorChoices.map((label:string)=><option key={label} value={label}>{label}{activeLessors.some(l=>l.label===label)?'':t(lang,"p6d8c3356"," â€” ظ…ط¹ط·ظ‘ظ„ط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ")}</option>)}</select><small className="hint">{t(lang,"pf4133f79","طھظڈط¯ط§ط± ط§ظ„ظ‚ط§ط¦ظ…ط© ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ… â†گ ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط©.")}</small></label>
        <label>{t(lang,"p5761b7e4","ظ…ط±ط¬ط¹ ط§ظ„ط¹ظ‚ط¯")}<input required maxLength={100} readOnly={!!form.id} value={form.reference} onChange={e=>setForm({...form,reference:e.target.value})}/></label>
        <label>{t(lang,"p0060869e","ظ†ظˆط¹ ط§ظ„ط¥ظٹط¬ط§ط±")}<select value={form.leaseType} onChange={e=>setForm({...form,leaseType:e.target.value})}>{Object.entries(leaseTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
        <label>{t(lang,"pf9e22c86","طھط§ط±ظٹط® طھظˆظ‚ظٹط¹ ط§ظ„ط¹ظ‚ط¯")}<input type="date" value={form.contractDate||''} min="1900-01-01" onChange={e=>setForm({...form,contractDate:e.target.value})}/><small className="hint">{t(lang,"p59b88092","ط§ط®طھظٹط§ط±ظٹ â€” طھط§ط±ظٹط® طھظˆظ‚ظٹط¹ ط§ظ„ط¹ظ‚ط¯ ط§ظ„ط£طµظ„ظٹ ظ„ظ„طھظˆط«ظٹظ‚.")}</small></label>
        <label>{t(lang,"p1969e23a","ظ…ط±ط¬ط¹ ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط© ط§ظ„ظ…ط¹طھظ…ط¯ (AMP)")}<input maxLength={100} value={form.ampReference||''} onChange={e=>setForm({...form,ampReference:e.target.value})}/><small className="hint">{t(lang,"p7623db96","ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„ط³ط§ط±ظٹ ط¹ظ„ظ‰ ط§ظ„ط·ط§ط¦ط±ط© ظˆظ‚طھ ط§ظ„طھط³ظ„ظٹظ….")}</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"p999ae582","ظ†ط§ظپط°ط© ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…طھظˆظ‚ط¹")}</h3>
       <div className="formgrid">
        <label>{t(lang,"pcb261d85","ط¨ط¯ط§ظٹط© طھط±ط§ظƒظ… ط§ظ„ط§ط­طھظٹط§ط·ظٹ")}<input type="date" required value={form.accrualStart} onChange={e=>setForm({...form,accrualStart:e.target.value})}/></label>
        <label>{t(lang,"p83abe489","طھط§ط±ظٹط® ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ…")}<input type="date" required value={form.redeliveryDate} onChange={e=>setForm({...form,redeliveryDate:e.target.value})}/></label>
        <label>{t(lang,"p91333ce2","ط³ط§ط¹ط§طھ ط§ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظٹظˆظ…ظٹط© ط§ظ„ظ…طھظˆظ‚ط¹ط© FH")}<input type="number" min={0} max={24} step="any" value={form.plannedUtilization?.hoursPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,hoursPerDay:e.target.value}})}/><small className="hint">{t(lang,"pbf32006f","طھظڈط³طھط®ط¯ظ… ظ„ظ„طھظˆظ‚ط¹ ط¹ظ†ط¯ظ…ط§ ظ„ط§ ظٹظˆط¬ط¯ ط³ط¬ظ„ ط±ط­ظ„ط§طھ ظƒط§ظپظچ.")}</small></label>
        <label>{t(lang,"pc104c58c","ط¯ظˆط±ط§طھ ط§ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظٹظˆظ…ظٹط© ط§ظ„ظ…طھظˆظ‚ط¹ط© FC")}<input type="number" min={0} max={1000} step="any" value={form.plannedUtilization?.cyclesPerDay??''} onChange={e=>setForm({...form,plannedUtilization:{...form.plannedUtilization,cyclesPerDay:e.target.value}})}/></label>
        <label>{t(lang,"p9b4781c8","ط¯ظˆط±ظٹط© طھط³ظˆظٹط© ظƒط´ظپ ط§ظ„ط§ط­طھظٹط§ط·ظٹ")}<select value={form.settlementCycle||'monthly'} onChange={e=>setForm({...form,settlementCycle:e.target.value})}>{Object.entries(leaseSettlementCycles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select><small className="hint">{t(lang,"p4eb0f40b","ظˆطھظٹط±ط© ط§ط³طھظ„ط§ظ… ظƒط´ظپ ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆطھط³ظˆظٹطھظ‡ ظ…ط¹ ط§ظ„ظ…ط¤ط¬ط±.")}</small></label>
       </div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"pcbf7cc7d","ط­ط¯ظˆط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ… ظˆط´ط±ظˆط·ظ‡ط§")}</h3>
       <div className="formgrid">
        <label>{t(lang,"p8f521118","ط­ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ… â€” ط³ط§ط¹ط§طھ ط§ظ„ط·ط§ط¦ط±ط©")}<input type="number" min={1} step="any" value={form.returnLimits?.hours??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,hours:e.target.value}})} placeholder={t(lang,"pa40192c1","ط§طھط±ظƒظ‡ ظپط§ط±ط؛ظ‹ط§ ط¥ظ† ظ„ظ… ظٹظڈط³ط¬ظ„")}/></label>
        <label>{t(lang,"pbd255dda","ط­ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ… â€” ط¯ظˆط±ط§طھ ط§ظ„ط·ط§ط¦ط±ط©")}<input type="number" min={1} step="any" value={form.returnLimits?.cycles??''} onChange={e=>setForm({...form,returnLimits:{...form.returnLimits,cycles:e.target.value}})} placeholder={t(lang,"pa40192c1","ط§طھط±ظƒظ‡ ظپط§ط±ط؛ظ‹ط§ ط¥ظ† ظ„ظ… ظٹظڈط³ط¬ظ„")}/></label>
        <label>{t(lang,"p71655fa0","ظ…ظ‡ظ„ط© ط¥ط´ط¹ط§ط± ط§ظ„ط¥ط±ط¬ط§ط¹ ظ‚ط¨ظ„ ط§ظ„طھط³ظ„ظٹظ…")}<input type="number" required min={1} max={365} step={1} value={form.returnNoticeDays??'90'} onChange={e=>setForm({...form,returnNoticeDays:e.target.value})}/><small className="hint">{t(lang,"p5fde4a06","ط¨ط§ظ„ط£ظٹط§ظ… â€” طھظڈط³طھط®ط¯ظ… ظ„ظ„طھظ†ط¨ظٹظ‡ ظ‚ط¨ظ„ ظ…ظˆط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ….")}</small></label>
        <label>{t(lang,"p7b548eb1","ظ…ظƒط§ظ† ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ…")}<input maxLength={100} value={form.redeliveryLocation||''} onChange={e=>setForm({...form,redeliveryLocation:e.target.value})} placeholder={t(lang,"p16d4986a","ظ…ط·ط§ط± ط£ظˆ ظ…ظ†ط´ط£ط© ط§ظ„ط¥ط±ط¬ط§ط¹ (ط§ط®طھظٹط§ط±ظٹ)")}/></label>
       </div>
       <div className="lease-returnconditions">{(leaseReturnConditions||[]).map(c=><label key={c.code}><input type="checkbox" checked={(form.returnConditions||[]).includes(c.code)} onChange={e=>condition(c.code,e.target.checked)}/>{c.label}</label>)}</div>
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"p806114d8","ط¨ظ†ظˆط¯ ط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© â€” ط­طھظ‰ {a} ط¨ظ†ظˆط¯",{a:maxLeaseReserves})}</h3>
       <div className="tablewrap"><table><thead><tr><th>{t(lang,"p9c64331d","ط§ظ„ط±ظ…ط²")}</th><th>{t(lang,"pb92d8199","ط§ظ„ط£ط³ط§ط³")}</th><th>{t(lang,"p21abcc01","ط§ظ„ظ…ط¹ط¯ظ„ ظ„ظƒظ„ ظˆط­ط¯ط©")}</th><th>{t(lang,"pf47e8bd9","ط§ظ„ط³ظ‚ظپ (0 = ط¨ظ„ط§ ط³ظ‚ظپ)")}</th><th>{t(lang,"p4dc348ae","ط±طµظٹط¯ ط§ظپطھطھط§ط­ظٹ")}</th><th></th></tr></thead><tbody>
        {form.reserves.map((r:any,i:number)=><tr key={i}>
         <td><input required maxLength={60} value={r.code} onChange={e=>reserve(i,'code',e.target.value.toUpperCase())}/></td>
         <td><select aria-label={t(lang,"p73ca0fa4","ط£ط³ط§ط³ ط§ط­طھط³ط§ط¨ ط§ظ„ط¨ظ†ط¯ ")+(i+1)} value={r.basis} onChange={e=>reserve(i,'basis',e.target.value)}>{Object.entries(leaseReserveBases).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></td>
         <td><input type="number" required min={0} step="any" aria-label={t(lang,"p31c3fcfd","ظ…ط¹ط¯ظ„ ط§ظ„ط¨ظ†ط¯ ")+(i+1)} value={r.rate} onChange={e=>reserve(i,'rate',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={t(lang,"p19985227","ط³ظ‚ظپ ط§ظ„ط¨ظ†ط¯ ")+(i+1)} value={r.cap} onChange={e=>reserve(i,'cap',e.target.value)}/></td>
         <td><input type="number" min={0} step="any" aria-label={t(lang,"p0d535db0","ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظ„ظ„ط¨ظ†ط¯ ")+(i+1)} value={r.openingBalance} onChange={e=>reserve(i,'openingBalance',e.target.value)}/></td>
         <td>{form.reserves.length>1&&<button type="button" className="iconbutton" aria-label={t(lang,"p3d324578","ط­ط°ظپ ط§ظ„ط¨ظ†ط¯")} onClick={()=>setForm({...form,reserves:form.reserves.filter((_:any,j:number)=>j!==i)})}><Trash2 size={15}/></button>}</td>
        </tr>)}
       </tbody></table></div>
       {form.reserves.length<maxLeaseReserves&&<button type="button" className="secondary" onClick={()=>setForm({...form,reserves:[...form.reserves,{code:'',basis:'flight_hour',rate:'',cap:'',openingBalance:''}]})}><Plus size={15}/> {t(lang,"pdf1f6b31","ط¥ط¶ط§ظپط© ط¨ظ†ط¯")}</button>}
      </div>
      <div className="lease-form-section">
       <h3>{t(lang,"p34a92f34","ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ظˆط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ")}</h3>
              <div className="formgrid">
        <label className="cert-notes">{t(lang,"p48065634","ظ…ظ„ط§ط­ط¸ط§طھ")}<textarea rows={3} maxLength={2000} value={form.notes??''} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
       </div>
              <div className="lease-attachments">
        <div className="lease-attachments-head"><h4>{t(lang,"pd2dd7c75","ظ…ط±ظپظ‚ط§طھ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± â€” طھطµظ†ظٹظپط§طھ ظ…ظڈط¹ط±ظ‘ظپط©")}</h4><small className="hint">{t(lang,"p2dbd7143","ظ„ظƒظ„ طھطµظ†ظٹظپ ظ…ط±ظپظ‚ ظˆط§ط­ط¯ (ط§ط®طھظٹط§ط±ظٹ). ط§ظ„ظ‚ظٹظˆط¯ (ط§ظ…طھط¯ط§ط¯/ط­ط¬ظ…) ظ„ظƒظ„ طھطµظ†ظٹظپ طھظڈط¹ط±ظ‘ظپ ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ… â†گ طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھ.")}</small></div>
        {attachmentCategories.filter(c=>c.active!==false).length===0&&(
         <div className="lease-attachments-empty" role="status">
          <Paperclip size={18}/>
          <div><strong>{t(lang,"pdc006db2","ظ„ط§ طھظˆط¬ط¯ طھطµظ†ظٹظپط§طھ ظ…ط±ظپظ‚ط§طھ ظ…ظپط¹ظ‘ظ„ط© ظ„ظ‡ط°ط§ ط§ظ„ظ†ظ…ظˆط°ط¬.")}</strong><small className="hint">{t(lang,"p634f09d0","ط£ط¶ظپظ‡ط§ ظ…ظ† آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ… â†گ طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھآ» (ط§ط®طھظٹط§ط±ظٹ). ظٹظ…ظƒظ† ط­ظپط¸ ط§ظ„ط¹ظ‚ط¯ ط¨ط¯ظˆظ† ظ…ط±ظپظ‚ط§طھ.")}</small></div>
         </div>
        )}
        <div className="lease-category-grid" role="list">
         {attachmentCategories.filter(c=>c.active!==false).map((cat:AttachmentCategoryItem)=>{
          const existing=(form.attachments||[]).find((a:any)=>a.categoryId===cat.id);
          const pendingIndex=leaseFileCategories.findIndex((cid:string)=>cid===cat.id);
          const pendingFile=pendingIndex>=0?leaseFiles[pendingIndex]:null;
          const rowError=leaseCategoryErrors[cat.id];
          const state=existing&&!pendingFile?'saved':pendingFile?'pending':'empty';
          const handleFile=(f:File|null,replace:boolean)=>{
           if(!f)return;
           const err=attachmentCategoryFileError(cat,f.name,f.size);
           if(err){setLeaseCategoryErrors((prev:any)=>({...prev,[cat.id]:err}));return;}
           setLeaseCategoryErrors((prev:any)=>{const next={...prev};delete next[cat.id];return next;});
           if(existing&&replace)setForm({...form,attachments:(form.attachments||[]).filter((a:any)=>a.versionId!==existing.versionId)});
           setLeaseFiles((prev:any)=>[...prev,f]);
           setLeaseFileCategories((prev:any)=>[...prev,cat.id]);
          };
          return <div key={cat.id} className={'lease-cat-card lease-cat-'+state} role="listitem">
           <div className="lease-cat-head">
            <strong className="lease-cat-label">{cat.label}</strong>
            <span className={'lease-cat-badge lease-cat-badge-'+state}>{state==='saved'?t(lang,"p15f0f9de","ظ…ط­ظپظˆط¸"):state==='pending'?t(lang,"pd6e7dcde","ظ…ط¹ظ„ظ‘ظ‚"):t(lang,"p26614bfb","ظپط§ط±ط؛")}</span>
           </div>
           <small className="lease-cat-constraints">{cat.extensions.join(', ')}  {t(lang,"pce46c05a","آ· ط­ط¯ {a} ظ….ط¨.",{a:cat.maxSizeMB})}</small>
           {rowError&&<small className="lease-cat-error" role="alert">{rowError}</small>}
           {(existing&&!pendingFile)&&<div className="lease-cat-saved"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(existing.versionId)} target="_blank" rel="noreferrer">{existing.name}</a><span className="lease-attachment-size">{(Number(existing.size)/1024).toFixed(1)}  {t(lang,"pb82f53db","ظƒ.ط¨.")}</span><button type="button" className="iconbutton" aria-label={t(lang,"p7a7b225d","ط¥ط²ط§ظ„ط© ط§ظ„ظ…ط±ظپظ‚")} onClick={()=>setForm({...form,attachments:(form.attachments||[]).filter((a:any)=>a.versionId!==existing.versionId)})}><X size={13}/></button></div>}
           {pendingFile&&<div className="lease-cat-pending"><FileText size={13}/><span className="lease-attachment-name">{pendingFile.name}</span><span className="lease-attachment-size">{(pendingFile.size/1024).toFixed(1)}  {t(lang,"pb82f53db","ظƒ.ط¨.")}</span><button type="button" className="iconbutton" aria-label={t(lang,"p705993e9","ط¥ط²ط§ظ„ط© ط§ظ„ظ…ظ„ظپ")} onClick={()=>{const idx=pendingIndex;setLeaseFiles((prev:any)=>prev.filter((_:any,j:any)=>j!==idx));setLeaseFileCategories((prev:any)=>prev.filter((_:any,j:any)=>j!==idx))}}><X size={13}/></button></div>}
           <div className="lease-cat-actions">
            {state==='empty'&&<label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} onChange={e=>{handleFile(e.target.files?.[0]??null,false);e.currentTarget.value=''}} aria-label={t(lang,"p2abab5b9","ط±ظپط¹ ")+cat.label}/><Upload size={14}/> {t(lang,"pb3241849","ط±ظپط¹")}</label>}
            {state!=='empty'&&<label className="secondary lease-upload-btn"><input type="file" accept={attachmentAcceptString(cat)} onChange={e=>{handleFile(e.target.files?.[0]??null,true);e.currentTarget.value=''}} aria-label={t(lang,"p69eea157","ط§ط³طھط¨ط¯ط§ظ„ ")+cat.label}/><Upload size={14}/> {t(lang,"pb5ce96d4","ط§ط³طھط¨ط¯ط§ظ„")}</label>}
           </div>
          </div>;
         })}
        </div>
        {!!(form.attachments||[]).filter((a:any)=>!a.categoryId).length&&(
         <div className="lease-attachments-legacy">
          <small className="hint">{t(lang,"p51f9999b","ظ…ط±ظپظ‚ط§طھ ط¨ط¯ظˆظ† طھطµظ†ظٹظپ (ظ‚ط¯ظٹظ…ط©):")}</small>
          <ul className="lease-attachment-list">{(form.attachments||[]).filter((a:any)=>!a.categoryId).map((a: {versionId:string;name:string;size:number},i:number)=><li key={a.versionId||i} className="lease-attachment-item saved"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(a.versionId)} target="_blank" rel="noreferrer">{a.name}</a><span className="lease-attachment-size">{(Number(a.size)/1024).toFixed(1)}  {t(lang,"p2b0b09b4","ظƒظٹظ„ظˆط¨ط§ظٹطھ")}</span><button type="button" className="iconbutton" aria-label={t(lang,"p9c45b24d","ط¥ط²ط§ظ„ط© ط§ظ„ظ…ط±ظپظ‚ ط§ظ„ظ…ط­ظپظˆط¸")} onClick={()=>setForm({...form,attachments:(form.attachments||[]).filter((x:any)=>x.versionId!==a.versionId)})}><X size={13}/></button></li>)}</ul>
         </div>
        )}
       </div>
       <div className="hint" style={{display:'flex',gap:16,flexWrap:'wrap',marginTop:12}}><span><Wallet size={13}/> {t(lang,"p3dd140b3","ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظٹظ…ط«ظ„ طھط±ط§ظƒظ…ظ‹ط§ ط³ط§ط¨ظ‚ظ‹ط§ ط£ظڈط¯ط®ظ„ ظٹط¯ظˆظٹظ‹ط§.")}</span><span><Gauge size={13}/> {t(lang,"p3a6298b4","ط§ظ„طھط±ط§ظƒظ… ط§ظ„ظ„ط§ط­ظ‚ ظ…ظ† ط¯ظپطھط± ط§ظ„ط±ط­ظ„ط§طھ ط§ظ„ظ…ط³ط¬ظ„.")}</span><span><CalendarClock size={13}/> {t(lang,"p7f1d3745","ط§ظ„طھظˆظ‚ط¹ ط­طھظ‰ طھط§ط±ظٹط® ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ….")}</span></div>
      </div>
     </div>
    </fieldset>
    <div className="modalfoot"><button type="submit" className="primary" disabled={busy||!canSave}>{busy?t(lang,"p97f917e1","ط¬ط§ط±ظچ ط§ظ„ط­ظپط¸â€¦"):t(lang,"p76bbdf87","ط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط©")}</button><button type="button" className="secondary" disabled={busy} onClick={onClose}>{t(lang,"pe776b020","ط¥ظ„ط؛ط§ط،")}</button></div>
   </form>
  </section></div>
  );
}

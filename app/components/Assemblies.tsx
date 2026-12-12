'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect,useState,useMemo} from 'react';
import { Search, Download, ChevronDown, ChevronLeft, Plus } from 'lucide-react';
import {apiFetch} from '../client-fetch';
import OperationalForm,{OpField,WorkflowActions,EvidenceList} from './OperationalForm';
import AssemblyWizard from './AssemblyWizard';
import {planningStateLabels} from '../../lib/planning';
import {csv} from '../../lib/flexibility';

/**
 * Assemblies: hierarchical component configuration tree with LLP tracking,
 * search/filter, and CSV export. Matches TRAX/AMOS/Ramco/Ultramain pattern.
 *
 * Features:
 *   1. Hierarchical tree (expand/collapse) — components nested by parentId
 *   2. LLP color coding — green/amber/red based on remaining life
 *   3. Search by PN/SN/position/ATA
 *   4. CSV export of the full tree
 *   5. Existing event cards and form preserved
 */
export default function Assemblies({permissions,onChanged}:unknown){
 const {lang}=useLanguage();
 const [data,setData]=useState<unknown>({components:[],items:[],evidence:[],aircraft:[]}),[modal,setModal]=useState<unknown>(null),[form,setForm]=useState<unknown>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [query,setQuery]=useState('');
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 async function load(){const r=await apiFetch('/api/assemblies'),j:unknown=await r.json();if(!r.ok)throw Error(j.error);setData(j);const roots=j.components.filter((c:unknown)=>!c.data.assembly);setExpanded(Object.fromEntries(roots.map((r:unknown)=>[r.id,true])))}
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function request(body:unknown){setBusy(true);setError('');try{const r=await apiFetch('/api/assemblies',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:unknown=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged?.();return j}catch(e:unknown){setError(e.message);return null}finally{setBusy(false)}}
 function open(row?:unknown){setModal(row||{});setForm(row?.data||{operation:'attach',componentId:'',parentId:'',position:'',at:'',recordType:'movement',reference:'',afterCondition:'quarantine',location:'',notes:'',evidenceVersionIds:[]})}
 const fields=(lang:unknown):unknown=>([{key:'operation',label:t(lang,"p3b0975be","الإجراء"),type:'select',required:true,readOnly:!!modal?.id,options:[{value:'attach',label:t(lang,"pf427b876","تركيب داخل تجميعة")},{value:'detach',label:t(lang,"pf1c92c33","فك من تجميعة")}]},{key:'componentId',label:t(lang,"p236cec6f","المكوّن الفرعي PN / SN"),type:'select',required:true,readOnly:!!modal?.id,options:data.components.map((r:unknown)=>({value:r.id,label:r.code}))},{key:'parentId',label:t(lang,"p0baad304","التجميعة الأم"),type:'select',required:form.operation==='attach',show:form.operation==='attach',options:data.components.filter((r:unknown)=>r.id!==form.componentId).map((r:unknown)=>({value:r.id,label:r.code}))},{key:'position',label:t(lang,"pb0b05555","الموضع داخل التجميعة"),required:form.operation==='attach',show:form.operation==='attach'},{key:'at',label:t(lang,"p16a34fcb","وقت مرجع العدّادات UTC"),type:'datetime',required:true},{key:'recordType',label:t(lang,"pe99168a8","نوع سجل التكوين"),type:'select',required:true,options:[{value:'opening',label:t(lang,"p399dc41d","تكوين افتتاحي موثق")},{value:'movement',label:t(lang,"p10d7f1c8","حركة تركيب / فك")}]},{key:'reference',label:t(lang,"p3e2c706c","مرجع شهادة التكوين"),required:true,readOnly:!!modal?.id},{key:'afterCondition',label:t(lang,"p5cd94829","الحالة بعد الفك"),type:'select',show:form.operation==='detach',required:form.operation==='detach',options:[{value:'quarantine',label:t(lang,"pb40dd208","حجر")},{value:'serviceable',label:t(lang,"p3ce7ff24","صالح حسب الشهادة")},{value:'scrapped',label:t(lang,"pd76f6b15","مستبعد")}]},{key:'location',label:t(lang,"pd42ebfaf","الموقع بعد الفك"),show:form.operation==='detach',required:form.operation==='detach'},{key:'evidenceVersionIds',label:t(lang,"p40f03abb","شهادات وسجلات منشورة"),type:'multi',options:data.evidence.map((v:unknown)=>({value:v.id,label:v.file_name+' / '+v.revision}))},{key:'notes',label:t(lang,"p48065634","ملاحظات"),type:'textarea'}]);

 // Build tree structure: roots are components without assembly parent
 const tree=useMemo(()=>{
  const byParent=new Map<string,any[]>();
  const roots:unknown[]=[];
  for(const c of data.components){
   if(c.data.assembly){
    const arr=byParent.get(c.data.assembly.parentId)||[];
    arr.push(c);byParent.set(c.data.assembly.parentId,arr);
   }else{roots.push(c)}
  }
  return {roots,children:(id:string)=>byParent.get(id)||[]};
 },[data.components]);

 // Search filter — matches PN, SN, position, ATA, name
 const matchesQuery=(c:unknown)=>{
  if(!query.trim())return true;
  const q=query.toLowerCase().trim();
  const haystack=[c.code||'',c.data?.partNumber||'',c.data?.serialNumber||'',c.data?.name||'',c.data?.ata||'',c.data?.assembly?.position||'',c.data?.location||''].join(' ').toLowerCase();
  return haystack.includes(q);
 };

 // Check if a component or any descendant matches the query (for tree expansion)
 const subtreeMatches=(c:unknown):boolean=>{
  if(matchesQuery(c))return true;
  return tree.children(c.id).some(subtreeMatches);
 };

 // LLP life status: returns color class
 const lifeColor=(c:unknown)=>{
  if(!c.life)return '';
  if(c.life.status==='expired')return 'llp-red';
  if(c.data.category==='LLP'||c.life.limitsKnown){
   const leftH=c.life.leftHours,leftC=c.life.leftCycles;
   const minLeft=Math.min(...[leftH,leftC].filter(v=>v!==null).map(v=>Number(v)));
   if(minLeft<0)return 'llp-red';
   // Calculate percentage of remaining life
   const limitH=Number(c.data.limitHours)||Infinity,limitC=Number(c.data.limitCycles)||Infinity;
   const pct=Math.min(...[leftH/limitH*100,leftC/limitC*100].filter(v=>Number.isFinite(v)));
   if(pct<=10)return 'llp-red';
   if(pct<=20)return 'llp-amber';
   return 'llp-green';
  }
  return '';
 };

 // CSV export
 function exportCSV(){const lang=currentLang();
  const rows=data.components.map((c:unknown)=>({
   partNumber:c.data?.partNumber||'',
   serialNumber:c.data?.serialNumber||'',
   name:c.data?.name||'',
   ata:c.data?.ata||'',
   category:c.data?.category||'',
   condition:c.data?.condition||'',
   parent:c.data.assembly?data.components.find((p:unknown)=>p.id===c.data.assembly.parentId)?.code||'':t(lang,"pe0c5992c","مخزن"),
   position:c.data.assembly?.position||c.data.installation?.position||'',
   aircraft:data.aircraft.find((p:unknown)=>p.id===c.aircraftId)?.data.name||'',
   tsnHours:c.life?.hours||'',
   tsnCycles:c.life?.cycles||'',
   limitHours:c.data?.limitHours||'',
   limitCycles:c.data?.limitCycles||'',
   leftHours:c.life?.leftHours??'',
   leftCycles:c.life?.leftCycles??'',
   status:c.life?.status||'',
   location:c.data?.location||''
  }));
  const content=csv(rows,['partNumber','serialNumber','name','ata','category','condition','parent','position','aircraft','tsnHours','tsnCycles','limitHours','limitCycles','leftHours','leftCycles','status','location']);
  const blob=new Blob([content],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='AeroPlan-assemblies.csv';a.click();
 }

 // Recursive tree node renderer
 function TreeNode({node,depth}:{node:unknown;depth:number}){const lang=currentLang();
  const children=tree.children(node.id);
  const hasChildren=children.length>0;
  const isExpanded=!!expanded[node.id];
  const show=matchesQuery(node)||subtreeMatches(node);
  if(!show)return null;
  const colorClass=lifeColor(node);
  const plane=data.aircraft.find((p:unknown)=>p.id===node.aircraftId);
  return <>
   <tr className={'assembly-row depth-'+depth+' '+colorClass}>
    <td style={{paddingInlineStart:depth*24+12}}>
     {hasChildren&&<button type="button" className="tree-toggle" aria-expanded={isExpanded} aria-label={isExpanded?t(lang,"p035c0640","طي المكوّن"):t(lang,"p9a7f3896","توسيع المكوّن")} onClick={()=>setExpanded(prev=>({...prev,[node.id]:!prev[node.id]}))}>{isExpanded?<ChevronDown size={14}/>:<ChevronLeft size={14}/>}</button>}
     <strong className="mono">{node.code}</strong>
     {node.data.category==='LLP'&&<span className="llp-badge">LLP</span>}
     {node.data.condition==='quarantine'&&<span className="badge soon">{t(lang,"pb40dd208","حجر")}</span>}
     {node.data.condition==='scrapped'&&<span className="badge overdue">{t(lang,"pd76f6b15","مستبعد")}</span>}
     <small>{node.data.partNumber} / {node.data.serialNumber}</small>
    </td>
    <td>{node.data.assembly?node.data.assembly.position:node.data.installation?.position||t(lang,"pe0c5992c","مخزن")}</td>
    <td>{plane?.data.name||'—'}</td>
    <td>
     {node.error?<span className="error-text" role="alert">{node.error}</span>:<>
      <span className="mono">{node.life?.hours} FH / {node.life?.cycles} FC</span>
      {node.life?.limitsKnown&&<small className={colorClass}>
        {node.life.leftHours!==null&&` ← ${node.life.leftHours} FH`}
        {node.life.leftCycles!==null&&` ← ${node.life.leftCycles} FC`}
        {node.life.status==='expired'&&<span className="error-text" role="alert"> {t(lang,"p77d039c3","⚠ منتهي")}</span>}
      </small>}
     </>}
    </td>
   </tr>
   {hasChildren&&isExpanded&&children.map((child:unknown)=><TreeNode key={child.id} node={child} depth={depth+1}/>)}
  </>;
 }

 return <section className="panel modulepanel">
  <div className="sectionhead"><div><h2>{t(lang,"pcc53e7ec","شجرة التكوين والتجميعات")}</h2><p>{t(lang,"pda6c0951","عمر الجزء يتبع مصدر عدّادات التجميعة الأم. LLP مُبرز بالألوان: أخضر (>20%) · أصفر (10-20%) · أحمر (<10% أو منتهي).")}</p></div>
   <div className="opactions" style={{gap:8}}>
    <button type="button" className="secondary" onClick={exportCSV}><Download size={14}/> {t(lang,"p5de1a201","تصدير التكوين")}</button>
    {permissions.includes('edit_planning')&&<button type="button" className="secondary" onClick={()=>open()}><Plus size={14}/> {t(lang,"pdca116fd","إجراء تجميعة")}</button>}
   </div>
  </div>
  {error&&!modal&&<p className="error" role="alert">{error}</p>}
  {/* Search toolbar */}
  <div className="toolbar"><Search size={16}/><input placeholder={t(lang,"p7e51e74c","بحث برقم القطعة أو التسلسل أو ATA أو الموضع…")} value={query} onChange={e=>setQuery(e.target.value)}/><span>{data.components.length}  {t(lang,"pc3adcb0d","مكوّن")}</span></div>
  {/* Hierarchical tree table */}
  <div className="tablewrap"><table className="assembly-tree-table">
   <thead><tr><th>{t(lang,"p3088db38","المكوّن / التكوين")}</th><th>{t(lang,"p47f22546","الموضع")}</th><th>{t(lang,"pbd1c8c01","الطائرة")}</th><th>{t(lang,"p075eafa4","العمر / المتبقي")}</th></tr></thead>
   <tbody>
    {tree.roots.length?tree.roots.map((root:unknown)=><TreeNode key={root.id} node={root} depth={0}/>)
    :<tr><td colSpan={4}><div className="empty">{t(lang,"pd797964d","لا توجد مكوّنات معتمدة بعد.")}</div></td></tr>}
   </tbody>
  </table></div>
  {/* Event cards — preserved from original */}
  {data.items.length>0&&<h3 style={{padding:'16px 24px 8px'}}>{t(lang,"p0c073a7d","سجل حركات التكوين")}</h3>}
  {data.items.map((r:unknown)=><article className="event-card" key={r.id}><h3>{r.data.operation==='attach'?t(lang,"p264cb44f","تركيب"):t(lang,"pbd676d89","فك")} · {r.data.reference}</h3><p>{data.components.find((p:unknown)=>p.id===r.data.componentId)?.code} / {data.components.find((p:unknown)=>p.id===r.data.parentId)?.code} · {r.data.position} · {r.data.at} · {t(lang,planningStateLabels[r.state])}</p><p>{t(lang,"p9e0dd9a3","مرجع عدّادات الأم: {a} / {b}",{a:r.data.parentCounters.hours,b:r.data.parentCounters.cycles})}</p><EvidenceList rows={r.data.evidenceSnapshot}/><WorkflowActions row={r} permissions={permissions} busy={busy} onEdit={()=>open(r)} onAction={action=>request({action,id:r.id,etag:r.etag})}/></article>)}
  {/* Form modal — preserved from original */}
  {modal&&<AssemblyWizard data={data} form={form} setForm={setForm} modal={modal} onSave={async e=>{e.preventDefault();if(await request({action:'save',id:modal.id,etag:modal.etag,data:form}))setModal(null)}} onClose={()=>setModal(null)} busy={busy} error={error}/>}
 </section>;
}

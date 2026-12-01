'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useEffect,useState,useMemo} from 'react';
import {Search,Download,ChevronDown,ChevronLeft,Plus,AlertTriangle,Check,X} from 'lucide-react';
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
export default function Assemblies({permissions,onChanged}:any){
 const {lang}=useLanguage();
 const [data,setData]=useState<any>({components:[],items:[],evidence:[],aircraft:[]}),[modal,setModal]=useState<any>(null),[form,setForm]=useState<any>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [query,setQuery]=useState('');
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 async function load(){const r=await apiFetch('/api/assemblies'),j:any=await r.json();if(!r.ok)throw Error(j.error);setData(j);const roots=j.components.filter((c:any)=>!c.data.assembly);setExpanded(Object.fromEntries(roots.map((r:any)=>[r.id,true])))}
 useEffect(()=>{load().catch(e=>setError(e.message))},[]);
 async function request(body:any){setBusy(true);setError('');try{const r=await apiFetch('/api/assemblies',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),j:any=await r.json();if(!r.ok)throw Error(j.error);await load();await onChanged?.();return j}catch(e:any){setError(e.message);return null}finally{setBusy(false)}}
 function open(row?:any){setModal(row||{});setForm(row?.data||{operation:'attach',componentId:'',parentId:'',position:'',at:'',recordType:'movement',reference:'',afterCondition:'quarantine',location:'',notes:'',evidenceVersionIds:[]})}
 const fields:OpField[]=[{key:'operation',label:'الإجراء',type:'select',required:true,readOnly:!!modal?.id,options:[{value:'attach',label:'تركيب داخل تجميعة'},{value:'detach',label:'فك من تجميعة'}]},{key:'componentId',label:'المكوّن الفرعي PN / SN',type:'select',required:true,readOnly:!!modal?.id,options:data.components.map((r:any)=>({value:r.id,label:r.code}))},{key:'parentId',label:'التجميعة الأم',type:'select',required:form.operation==='attach',show:form.operation==='attach',options:data.components.filter((r:any)=>r.id!==form.componentId).map((r:any)=>({value:r.id,label:r.code}))},{key:'position',label:'الموضع داخل التجميعة',required:form.operation==='attach',show:form.operation==='attach'},{key:'at',label:'وقت مرجع العدّادات UTC',type:'datetime',required:true},{key:'recordType',label:'نوع سجل التكوين',type:'select',required:true,options:[{value:'opening',label:'تكوين افتتاحي موثق'},{value:'movement',label:'حركة تركيب / فك'}]},{key:'reference',label:'مرجع شهادة التكوين',required:true,readOnly:!!modal?.id},{key:'afterCondition',label:'الحالة بعد الفك',type:'select',show:form.operation==='detach',required:form.operation==='detach',options:[{value:'quarantine',label:'حجر'},{value:'serviceable',label:'صالح حسب الشهادة'},{value:'scrapped',label:'مستبعد'}]},{key:'location',label:'الموقع بعد الفك',show:form.operation==='detach',required:form.operation==='detach'},{key:'evidenceVersionIds',label:'شهادات وسجلات منشورة',type:'multi',options:data.evidence.map((v:any)=>({value:v.id,label:v.file_name+' / '+v.revision}))},{key:'notes',label:'ملاحظات',type:'textarea'}];

 // Build tree structure: roots are components without assembly parent
 const tree=useMemo(()=>{
  const byParent=new Map<string,any[]>();
  const roots:any[]=[];
  for(const c of data.components){
   if(c.data.assembly){
    const arr=byParent.get(c.data.assembly.parentId)||[];
    arr.push(c);byParent.set(c.data.assembly.parentId,arr);
   }else{roots.push(c)}
  }
  return {roots,children:(id:string)=>byParent.get(id)||[]};
 },[data.components]);

 // Search filter — matches PN, SN, position, ATA, name
 const matchesQuery=(c:any)=>{
  if(!query.trim())return true;
  const q=query.toLowerCase().trim();
  const haystack=[c.code||'',c.data?.partNumber||'',c.data?.serialNumber||'',c.data?.name||'',c.data?.ata||'',c.data?.assembly?.position||'',c.data?.location||''].join(' ').toLowerCase();
  return haystack.includes(q);
 };

 // Check if a component or any descendant matches the query (for tree expansion)
 const subtreeMatches=(c:any):boolean=>{
  if(matchesQuery(c))return true;
  return tree.children(c.id).some(subtreeMatches);
 };

 // LLP life status: returns color class
 const lifeColor=(c:any)=>{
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
 function exportCSV(){
  const rows=data.components.map((c:any)=>({
   partNumber:c.data?.partNumber||'',
   serialNumber:c.data?.serialNumber||'',
   name:c.data?.name||'',
   ata:c.data?.ata||'',
   category:c.data?.category||'',
   condition:c.data?.condition||'',
   parent:c.data.assembly?data.components.find((p:any)=>p.id===c.data.assembly.parentId)?.code||'':'مخزن',
   position:c.data.assembly?.position||c.data.installation?.position||'',
   aircraft:data.aircraft.find((p:any)=>p.id===c.aircraftId)?.data.name||'',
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
 function TreeNode({node,depth}:{node:any;depth:number}){
  const children=tree.children(node.id);
  const hasChildren=children.length>0;
  const isExpanded=!!expanded[node.id];
  const show=matchesQuery(node)||subtreeMatches(node);
  if(!show)return null;
  const colorClass=lifeColor(node);
  const plane=data.aircraft.find((p:any)=>p.id===node.aircraftId);
  return <>
   <tr className={'assembly-row depth-'+depth+' '+colorClass}>
    <td style={{paddingInlineStart:depth*24+12}}>
     {hasChildren&&<button type="button" className="tree-toggle" aria-expanded={isExpanded} aria-label={isExpanded?'طي المكوّن':'توسيع المكوّن'} onClick={()=>setExpanded(prev=>({...prev,[node.id]:!prev[node.id]}))}>{isExpanded?<ChevronDown size={14}/>:<ChevronLeft size={14}/>}</button>}
     <strong className="mono">{node.code}</strong>
     {node.data.category==='LLP'&&<span className="llp-badge">LLP</span>}
     {node.data.condition==='quarantine'&&<span className="badge soon">حجر</span>}
     {node.data.condition==='scrapped'&&<span className="badge overdue">مستبعد</span>}
     <small>{node.data.partNumber} / {node.data.serialNumber}</small>
    </td>
    <td>{node.data.assembly?node.data.assembly.position:node.data.installation?.position||'مخزن'}</td>
    <td>{plane?.data.name||'—'}</td>
    <td>
     {node.error?<span className="error-text" role="alert">{node.error}</span>:<>
      <span className="mono">{node.life?.hours} FH / {node.life?.cycles} FC</span>
      {node.life?.limitsKnown&&<small className={colorClass}>
        {node.life.leftHours!==null&&` ← ${node.life.leftHours} FH`}
        {node.life.leftCycles!==null&&` ← ${node.life.leftCycles} FC`}
        {node.life.status==='expired'&&<span className="error-text" role="alert"> ⚠ منتهي</span>}
      </small>}
     </>}
    </td>
   </tr>
   {hasChildren&&isExpanded&&children.map((child:any)=><TreeNode key={child.id} node={child} depth={depth+1}/>)}
  </>;
 }

 return <section className="panel modulepanel">
  <div className="sectionhead"><div><h2>شجرة التكوين والتجميعات</h2><p>عمر الجزء يتبع مصدر عدّادات التجميعة الأم. LLP مُبرز بالألوان: أخضر (&gt;20%) · أصفر (10-20%) · أحمر (&lt;10% أو منتهي).</p></div>
   <div className="opactions" style={{gap:8}}>
    <button type="button" className="secondary" onClick={exportCSV}><Download size={14}/> تصدير التكوين</button>
    {permissions.includes('edit_planning')&&<button type="button" className="secondary" onClick={()=>open()}><Plus size={14}/> إجراء تجميعة</button>}
   </div>
  </div>
  {error&&!modal&&<p className="error" role="alert">{error}</p>}
  {/* Search toolbar */}
  <div className="toolbar"><Search size={16}/><input placeholder="بحث برقم القطعة أو التسلسل أو ATA أو الموضع…" value={query} onChange={e=>setQuery(e.target.value)}/><span>{data.components.length} مكوّن</span></div>
  {/* Hierarchical tree table */}
  <div className="tablewrap"><table className="assembly-tree-table">
   <thead><tr><th>المكوّن / التكوين</th><th>الموضع</th><th>الطائرة</th><th>العمر / المتبقي</th></tr></thead>
   <tbody>
    {tree.roots.length?tree.roots.map((root:any)=><TreeNode key={root.id} node={root} depth={0}/>)
    :<tr><td colSpan={4}><div className="empty">لا توجد مكوّنات معتمدة بعد.</div></td></tr>}
   </tbody>
  </table></div>
  {/* Event cards — preserved from original */}
  {data.items.length>0&&<h3 style={{padding:'16px 24px 8px'}}>سجل حركات التكوين</h3>}
  {data.items.map((r:any)=><article className="event-card" key={r.id}><h3>{r.data.operation==='attach'?'تركيب':'فك'} · {r.data.reference}</h3><p>{data.components.find((p:any)=>p.id===r.data.componentId)?.code} / {data.components.find((p:any)=>p.id===r.data.parentId)?.code} · {r.data.position} · {r.data.at} · {planningStateLabels[r.state]}</p><p>مرجع عدّادات الأم: {r.data.parentCounters.hours} / {r.data.parentCounters.cycles}</p><EvidenceList rows={r.data.evidenceSnapshot}/><WorkflowActions row={r} permissions={permissions} busy={busy} onEdit={()=>open(r)} onAction={action=>request({action,id:r.id,etag:r.etag})}/></article>)}
  {/* Form modal — preserved from original */}
  {modal&&<AssemblyWizard data={data} form={form} setForm={setForm} modal={modal} onSave={async e=>{e.preventDefault();if(await request({action:'save',id:modal.id,etag:modal.etag,data:form}))setModal(null)}} onClose={()=>setModal(null)} busy={busy} error={error}/>}
 </section>;
}

'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {type FormEvent,useEffect,useMemo,useRef,useState} from 'react';
import {Plus,X,FileText,Check,AlertTriangle,Clock,MinusCircle,FileCheck2,Download,Archive,ArchiveRestore,Upload,Copy,GitBranch,type LucideIcon} from 'lucide-react';
import {apiFetch} from '../client-fetch';
import DocumentReferenceField from './DocumentReferenceField';
import {adComplianceCategories,adDirectiveStates,complianceForecast,adMatrixSummary,adMatrixCsv,counterDueLabel,adEffectivity,adEffectivityLabel,adDueHorizon} from '../../lib/fleet-compliance';
import {COLORS} from '../../lib/design-tokens';

interface DirectiveData{
 directiveNumber:string;
 directiveType:string;
 issueDate:string;
 deadline?:string;
 subject:string;
 applicableModels:string[];
 complianceMethod:string;
 sourceReference:string;
 fileVersionId?:string;
 file?:{name:string;size?:number;type?:string;digest?:string}|null;
 authority?:string;
 revision?:string;
 complianceCategory?:string;
 recurring?:boolean;
 recurringIntervalDays?:number;
 recurringIntervalHours?:number;
 recurringIntervalCycles?:number;
 supersedesNumber?:string;
 supersedesId?:string;
 msnFrom?:number;
 msnTo?:number;
}
interface ComplianceRecord{
 id?:string;
 status:string;
 complianceDate?:string;
 complianceReference?:string;
 evidenceVersionId?:string;
 notes?:string;
 plannedDate?:string;
 dueDate?:string;
 complianceHours?:number|string;
 complianceCycles?:number|string;
}
interface Forecast{dueState?:'ok'|'due_soon'|'overdue'|null;nextDueDate?:string|null;basis?:string;nextDueCounter?:{hours?:number,cycles?:number}|null}
interface MatrixAircraftCell{
 aircraft:{id:string;data?:{name?:string;model?:string;msn?:string;hours?:number|string;cycles?:number|string}};
 compliance:ComplianceRecord|null;
 forecast?:Forecast;
 scope?:{applicable:boolean;unverified:boolean;reason:string};
}
interface MatrixRow{
 directive:{id:string;kind:string;code?:string;state:string;data:DirectiveData;etag?:string};
 aircraft:MatrixAircraftCell[];
}
// 0.59.0 — سجل سلسلة الإصدارات: صف المصفوفة أو صف الأرشيف بالشكل نفسه الذي يقرأه buildChain.
type SeriesEntry={id:string,state:string,data:DirectiveData,etag?:string,updated?:string};
interface ViewState{
 matrix?:MatrixRow[];
 states?:{id:string,label:string}[];
 types?:{id:string,label:string}[];
 archived?:{id:string,state:string,data:DirectiveData;etag?:string;updated?:string}[];
 aircraft:{id:string;name?:string;model?:string;msn?:string}[];
}
interface DirectiveModalState{
 id?:string;
 etag?:string;
 state:string;
 directiveNumber:string;
 directiveType:string;
 issueDate:string;
 deadline:string;
 subject:string;
 authority:string;
 revision:string;
 complianceCategory:string;
 applicableModels:string[];
 wholeFleet:boolean;
 recurring:boolean;
 recurringIntervalDays:string;
 recurringIntervalHours:string;
 recurringIntervalCycles:string;
 supersedesNumber:string;
 supersedesId:string;
 supersedesExternal:boolean;
 msnFrom:string;
 msnTo:string;
 sourceReference:string;
 fileVersionId?:string;
 file?:{name:string;size?:number;type?:string;digest?:string}|null;
 complianceMethod:string;
}
interface ComplianceModalState{
 directiveId:string;
 directiveNumber:string;
 aircraftId:string;
 aircraftName:string;
 status:string;
 complianceDate:string;
 complianceReference:string;
 evidenceVersionId:string;
 plannedDate:string;
 dueDate:string;
 notes:string;
 complianceHours:string;
 complianceCycles:string;
 aircraftHours:string;
 aircraftCycles:string;
 intervalHours:number|null;
 intervalCycles:number|null;
}

const statusIcons:Record<string,LucideIcon>={compliant:Check,in_progress:Clock,overdue:AlertTriangle,not_applicable:MinusCircle};
const statusColors:Record<string,string>={compliant:COLORS.success,in_progress:COLORS.info,overdue:COLORS.danger,not_applicable:COLORS.neutral};
const dueColors:Record<string,string>={overdue:COLORS.danger,due_soon:COLORS.warning,ok:COLORS.success};
const dueLabels:Record<string,string>={overdue:'متجاوز الموعد',due_soon:'قريب الاستحقاق',ok:'منتظم'};
const stateLabels:Record<string,string>={active:'ساري',superseded:'مُستبدل بإصدار أحدث',cancelled:'ملغى من الجهة المصدرة'};
const emptyDirective=():DirectiveModalState=>({state:'active',directiveNumber:'',directiveType:'ad',issueDate:'',deadline:'',subject:'',authority:'',revision:'',complianceCategory:'',applicableModels:[],wholeFleet:true,recurring:false,recurringIntervalDays:'',recurringIntervalHours:'',recurringIntervalCycles:'',supersedesNumber:'',supersedesId:'',supersedesExternal:false,msnFrom:'',msnTo:'',sourceReference:'',fileVersionId:'',file:null,complianceMethod:''});

export default function AirworthinessDirectives({permissions,onChanged}:{permissions:string[];onChanged:()=>Promise<void>}){
 const [view,setView]=useState<ViewState|null>(null);
 const [modal,setModal]=useState<DirectiveModalState|null>(null);
 const [complianceModal,setComplianceModal]=useState<ComplianceModalState|null>(null);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [modalError,setModalError]=useState('');
 const [toast,setToast]=useState('');
 const [query,setQuery]=useState('');
 const [typeFilter,setTypeFilter]=useState('all');
 const [stateFilter,setStateFilter]=useState('all');
 // 0.60.0 — تركيز على الانطباق: خارج النطاق أو MSN غير مسجل أو داخل النطاق
 const [scopeFilter,setScopeFilter]=useState('all');
 const [aircraftFilter,setAircraftFilter]=useState('all');
 const [sortBy,setSortBy]=useState('deadline');
 const [showArchived,setShowArchived]=useState(false);
 const [chainModal,setChainModal]=useState<{id:string}|null>(null);
 // 0.57.0 — الجهة المصدرة: قائمة تهيئة النظام المُزامنة (الإعدادات ← الجهات المصدرة للتوجيهات)
 const [authorities,setAuthorities]=useState<{id?:string;name:string}[]>([]);
 async function loadAuthorities(){try{const r=await apiFetch('/api/directive-authorities');const j=await r.json() as {authorities?:{id:string;data?:{name?:string}}[]};if(r.ok)setAuthorities((j.authorities||[]).map((x)=>({id:x.id,name:String(x.data?.name||'').trim()})).filter((x:{name:string})=>x.name))}catch{/* عند الفشل تبقى القائمة الأخيرة المعروفة */}}
 // 0.55.0 — مستند المصدر المرفوع: نفس نظام مرفقات الشهادات (سحب وإفلات، PDF/JPG/PNG، ≤10MB)
 const [adFile,setAdFile]=useState<File|null>(null);
 const [adDrag,setAdDrag]=useState(false);
 const adFileRef=useRef<HTMLInputElement|null>(null);
 const can=permissions.includes('manage_technical');

 const AD_DOC_TYPES=['application/pdf','image/jpeg','image/png'];
 function acceptAdFile(f:File){setModalError('');try{if(!AD_DOC_TYPES.includes(f.type))throw Error('نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG');if(f.size<=0)throw Error('الملف فارغ');if(f.size>10485760)throw Error('حجم الملف يتجاوز 10 ميجابايت');setAdFile(f)}catch(err){setModalError(err instanceof Error?err.message:String(err));if(adFileRef.current)adFileRef.current.value='';setAdFile(null)}}

 async function load(){
  try{
   const r=await apiFetch('/api/airworthiness-directives/compliance');
   const j=await r.json() as ViewState&{error?:string};
   if(!r.ok)throw Error(j.error||'تعذر تحميل التوجيهات الإلزامية');
   setView(j);
  }catch(e:unknown){setError(e instanceof Error?e.message:String(e))}
 }
 useEffect(()=>{void load();void loadAuthorities()},[]);
 useEffect(()=>{
  if(!modal&&!complianceModal)return;
  function onKey(e:KeyboardEvent){
   if(e.key==='Escape'&&!busy){setModal(null);setComplianceModal(null);setModalError('')}
  }
  window.addEventListener('keydown',onKey);
  return ()=>window.removeEventListener('keydown',onKey);
 },[modal,complianceModal,busy]);

 // Client-side forecast so the screen also works against cached payloads: API-provided
 // forecasts are reused when present, otherwise computed here from the same rules.
 const today=new Date().toISOString().slice(0,10);
 // 0.60.0 — كل خلية تحمل حكم الانطباق (طراز + مجال MSN) قبل أي عرض أو حساب، فتُبنى
 // المؤشرات على الطائرات المنطبقة فقط ويظهر «خارج النطاق» كرقم مستقل.
 const matrix:MatrixRow[]=useMemo(()=>{
  const rows=view?.matrix||[];
  return rows.map(row=>({...row,aircraft:row.aircraft.map(cell=>({...cell,scope:cell.scope||adEffectivity(row.directive,cell.aircraft),forecast:cell.forecast||complianceForecast(row.directive,cell.compliance,today,cell.aircraft)}))}));
 },[view,today]);
 const scopedMatrix:MatrixRow[]=useMemo(()=>matrix.map(row=>({...row,aircraft:row.aircraft.filter(cell=>cell.scope?.applicable!==false)})),[matrix]);
 const summary=useMemo(()=>adMatrixSummary(scopedMatrix),[scopedMatrix]);
 const outOfScope=useMemo(()=>matrix.reduce((n,row)=>n+row.aircraft.filter(cell=>cell.scope?.applicable===false).length,0),[matrix]);
 const unverifiedScope=useMemo(()=>matrix.reduce((n,row)=>n+row.aircraft.filter(cell=>cell.scope?.unverified).length,0),[matrix]);
 const horizon=useMemo(()=>adDueHorizon(scopedMatrix,today),[scopedMatrix,today]);
 const archived=view?.archived||[];
 const aircraftList=useMemo(()=>view?.aircraft||[],[view?.aircraft]);

 const filteredMatrix:MatrixRow[]=useMemo(()=>{
  const q=query.trim().toLowerCase();
  let rows=[...matrix];
  if(sortBy==='deadline')rows.sort((a,b)=>{const da=a.directive.data.deadline||'9999-12-31',db=b.directive.data.deadline||'9999-12-31';return da<db?-1:da>db?1:0});
  else if(sortBy==='subject')rows.sort((a,b)=>a.directive.data.subject.localeCompare(b.directive.data.subject,'ar'));
  else rows.sort((a,b)=>a.directive.data.directiveNumber.localeCompare(b.directive.data.directiveNumber,'en'));
  if(typeFilter!=='all')rows=rows.filter(r=>r.directive.data.directiveType===typeFilter);
  if(q)rows=rows.filter(r=>[r.directive.data.directiveNumber,r.directive.data.subject,r.directive.data.authority||'',r.directive.data.supersedesNumber||''].some(v=>v.toLowerCase().includes(q)));
  if(stateFilter!=='all')rows=rows.filter(r=>r.aircraft.some(cell=>{
   const status=cell.compliance?.status||'';
   const f=cell.forecast||{};
   if(stateFilter==='overdue')return status==='overdue'||f.dueState==='overdue';
   if(stateFilter==='due_soon')return status!=='overdue'&&f.dueState==='due_soon';
   if(stateFilter==='pending')return !status;
   return status===stateFilter;
  }));
  if(scopeFilter!=='all')rows=rows.filter(r=>r.aircraft.some(cell=>{
   const s=cell.scope;
   if(scopeFilter==='out')return s?.applicable===false;
   if(scopeFilter==='unverified')return !!s?.unverified;
   return s?.applicable!==false&&!s?.unverified;
  }));
  return rows;
 },[matrix,query,typeFilter,stateFilter,scopeFilter,sortBy]);
 const shownAircraft=aircraftFilter==='all'?aircraftList:aircraftList.filter(p=>p.id===aircraftFilter);

 function cellKey(cell:MatrixAircraftCell){
  const status=cell.compliance?.status||'';
  const f=cell.forecast||{};
  if(status==='overdue'||f.dueState==='overdue')return 'overdue';
  if(status!=='overdue'&&f.dueState==='due_soon')return 'due_soon';
  if(status)return status;
  return 'pending';
 }

 async function save(e:FormEvent){
  e.preventDefault();setBusy(true);setModalError('');
  try{
   if(!modal!.id&&!adFile){setModalError('أرفق ملف المستند المصدر (PDF/JPG/PNG، حد أقصى 10 ميجابايت)');return}
   // 0.56.0 — باب «بُعد واحد على الأقل»: التوجيه التكراري يلزم فاصلاً واحداً على الأقل
   // (أيام / ساعات / دورات) بنفس قاعدة الخادم — الحقول الثلاثة اختيارية individually.
   if(modal!.recurring&&!modal!.recurringIntervalDays.trim()&&!modal!.recurringIntervalHours.trim()&&!modal!.recurringIntervalCycles.trim()){
    setModalError('التوجيه التكراري يحتاج بُعد تكرار واحداً على الأقل (أيام / ساعات / دورات)');return
   }
   // 0.57.0 — الجهة المصدرة إلزامية بنمط الأنظمة العالمية (AMOS/TRAX): اختيار من قائمة تهيئة النظام
   if(!modal!.authority.trim()){setModalError('الجهة المصدرة مطلوبة — اخترها من قائمة الجهات المعتمدة في تهيئة النظام');return}
   // 0.57.0 — «كل الأسطول» صريحاً: إما الخيار أو طراز واحد على الأقل من قائمة الأسطول العامل
   if(!modal!.wholeFleet&&!modal!.applicableModels.length){setModalError('اختر «كل الأسطول» أو طرازاً واحداً على الأقل من القائمة');return}
   // 0.60.0 — مجال MSN: الحدّان معاً أو لا شيء، والبداية لا تتجاوز النهاية (نفس قاعدة الخادم)
   const msnFrom=modal!.msnFrom.trim(),msnTo=modal!.msnTo.trim();
   if((!!msnFrom)!==(!!msnTo)){setModalError('مجال MSN يحتاج الحدّين معاً (من/إلى)');return}
   if(msnFrom&&Number(msnFrom)>Number(msnTo)){setModalError('بداية مجال MSN يجب ألا تتجاوز نهايته');return}
   const data:DirectiveData={
    directiveNumber:modal!.directiveNumber,
    directiveType:modal!.directiveType,
    issueDate:modal!.issueDate,
    deadline:modal!.deadline,
    subject:modal!.subject,
    applicableModels:modal!.wholeFleet?[]:[...modal!.applicableModels],
    complianceMethod:modal!.complianceMethod,
    sourceReference:adFile?adFile.name:(modal!.sourceReference||''),
    authority:modal!.authority,revision:modal!.revision,complianceCategory:modal!.complianceCategory,
    recurring:modal!.recurring,
    recurringIntervalDays:modal!.recurring?Number(modal!.recurringIntervalDays||0):0,
    recurringIntervalHours:modal!.recurring?Number(modal!.recurringIntervalHours||0):0,
    recurringIntervalCycles:modal!.recurring?Number(modal!.recurringIntervalCycles||0):0,
    supersedesNumber:modal!.supersedesNumber,
    supersedesId:modal!.supersedesId,
    ...(msnFrom?{msnFrom:Number(msnFrom),msnTo:Number(msnTo)}:{}),
    ...(modal!.fileVersionId&&!adFile?{fileVersionId:modal!.fileVersionId,file:modal!.file||null}:{}),
   };
   const meta:Record<string, unknown>={data,state:modal!.state};
   if(modal!.id){meta.id=modal!.id;meta.etag=modal!.etag||''}
   // 0.55.0 — الحفظ يرسل FormData عند وجود مستند بدل JSON حتى ينتقل الملف بأمان؛ مسار JSON القديم يبقى للتوافق (تعديل توجيه قديم بلا ملف)
   const r=await apiFetch('/api/airworthiness-directives',adFile?{method:'POST',body:(()=>{const fd=new FormData();fd.append('payload',JSON.stringify(meta));fd.append('file',adFile,adFile.name);return fd})()}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(meta)});
   const j=await r.json() as {error?:string};
   if(!r.ok)throw Error(j.error||'تعذر حفظ التوجيه');
   setModal(null);setAdFile(null);
   await load();await onChanged();
   setToast(modal!.id?'تم تحديث التوجيه':'تم حفظ التوجيه');setTimeout(()=>setToast(''),3000);
  }catch(e:unknown){setModalError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }

 async function submitCompliance(payload:{directiveId:string;aircraftId:string;status:string;complianceDate?:string;complianceReference?:string;evidenceVersionId?:string;plannedDate?:string;dueDate?:string;notes?:string;complianceHours?:string;complianceCycles?:string}){
  setBusy(true);setError('');setModalError('');
  try{
   const r=await apiFetch('/api/airworthiness-directives/compliance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
   const j=await r.json() as {error?:string};
   if(!r.ok)throw Error(j.error||'تعذر حفظ حالة الامتثال');
   setComplianceModal(null);
   await load();await onChanged();
   setToast('تم تحديث حالة الامتثال');setTimeout(()=>setToast(''),2000);
   return true;
  }catch(e:unknown){
   const msg=e instanceof Error?e.message:String(e);
   if(complianceModal)setModalError(msg);else setError(msg);
   return false;
  }finally{setBusy(false)}
 }

 function openComplianceModal(row:MatrixRow,cell:MatrixAircraftCell,overrideStatus?:string){
  const d=row.directive.data;
  const comp=cell.compliance;
  setModalError('');
  setComplianceModal({
   directiveId:row.directive.id,
   directiveNumber:d.directiveNumber,
   aircraftId:cell.aircraft.id,
   aircraftName:cell.aircraft.data?.name||cell.aircraft.id,
   status:overrideStatus||comp?.status||'not_applicable',
   complianceDate:comp?.complianceDate||'',
   complianceReference:comp?.complianceReference||'',
   evidenceVersionId:comp?.evidenceVersionId||'',
   plannedDate:comp?.plannedDate||'',
   dueDate:comp?.dueDate||'',
   notes:comp?.notes||'',
   complianceHours:comp?.complianceHours!=null?String(comp.complianceHours):'',
   complianceCycles:comp?.complianceCycles!=null?String(comp.complianceCycles):'',
   aircraftHours:cell.aircraft.data?.hours!=null?String(cell.aircraft.data.hours):'',
   aircraftCycles:cell.aircraft.data?.cycles!=null?String(cell.aircraft.data.cycles):'',
   intervalHours:d.recurringIntervalHours!=null?d.recurringIntervalHours:null,
   intervalCycles:d.recurringIntervalCycles!=null?d.recurringIntervalCycles:null,
  });
 }

 function openEditModal(row:MatrixRow){
  const d=row.directive.data;
  setModalError('');setAdFile(null);setAdDrag(false);
  void loadAuthorities();
  setModal({
   id:row.directive.id,etag:row.directive.etag||'',state:row.directive.state||'active',
   directiveNumber:d.directiveNumber,directiveType:d.directiveType,issueDate:d.issueDate,deadline:d.deadline||'',subject:d.subject,
   authority:d.authority||'',revision:d.revision||'',complianceCategory:d.complianceCategory||'',
   applicableModels:[...(d.applicableModels||[])],
   wholeFleet:(d.applicableModels||[]).length===0,
   recurring:d.recurring===true,recurringIntervalDays:d.recurringIntervalDays!=null?String(d.recurringIntervalDays):'',recurringIntervalHours:d.recurringIntervalHours!=null?String(d.recurringIntervalHours):'',recurringIntervalCycles:d.recurringIntervalCycles!=null?String(d.recurringIntervalCycles):'',
   supersedesNumber:d.supersedesNumber||'',supersedesId:d.supersedesId||'',supersedesExternal:!!(d.supersedesNumber&&!d.supersedesId),msnFrom:d.msnFrom!=null?String(d.msnFrom):'',msnTo:d.msnTo!=null?String(d.msnTo):'',sourceReference:d.sourceReference||'',fileVersionId:d.fileVersionId||'',file:d.file||null,
   complianceMethod:d.complianceMethod||'',
  });
 }

 function openCopyModal(row:MatrixRow){
  const d=row.directive.data;
  setModalError('');setAdFile(null);setAdDrag(false);
  void loadAuthorities();
  const rev=d.revision||'';
  let nextRev=rev;
  if(rev){const m=rev.match(/(\d+)/);if(m)nextRev=rev.replace(/(\d+)/,String(Number(m[1])+1));else nextRev=rev+'2'}else nextRev='R1';
  const ivDays=d.recurringIntervalDays!=null?String(d.recurringIntervalDays):'';
  const ivHours=d.recurringIntervalHours!=null?String(d.recurringIntervalHours):'';
  const ivCycles=d.recurringIntervalCycles!=null?String(d.recurringIntervalCycles):'';
  setModal({
   id:'',etag:'',state:'active',
   directiveNumber:d.directiveNumber,directiveType:d.directiveType,issueDate:d.issueDate||'',deadline:d.deadline||'',subject:d.subject,
   authority:d.authority||'',revision:nextRev,complianceCategory:d.complianceCategory||'',
   applicableModels:[...(d.applicableModels||[])],
   wholeFleet:(d.applicableModels||[]).length===0,
   recurring:d.recurring===true,recurringIntervalDays:ivDays,recurringIntervalHours:ivHours,recurringIntervalCycles:ivCycles,
   supersedesNumber:d.directiveNumber,supersedesId:row.directive.id,supersedesExternal:false,
   msnFrom:d.msnFrom!=null?String(d.msnFrom):'',msnTo:d.msnTo!=null?String(d.msnTo):'',
   sourceReference:d.sourceReference||'',fileVersionId:'',file:null,
   complianceMethod:d.complianceMethod||'',
  });
 }
 function buildChain(startId:string){
  const all:SeriesEntry[]=[...(view?.matrix||[]).map((r:MatrixRow)=>r.directive),...(view?.archived||[])];
  const byId=new Map(all.map(d=>[d.id,d] as [string,SeriesEntry]));
  const seed=all.find(d=>d.id===startId);
  const ids=new Set<string>();
  // walk up
  const up:string[]=[];
  const seen=new Set<string>();
  let cur:SeriesEntry|undefined=seed;
  while(cur&&!seen.has(cur.id)){seen.add(cur.id);up.unshift(cur.id);ids.add(cur.id);const pid:string|undefined=cur.data?.supersedesId;cur=pid?byId.get(pid):undefined}
  // walk down
  let changed=true;
  while(changed){changed=false;for(const d of all){if(d.data?.supersedesId&&ids.has(d.data.supersedesId)&&!ids.has(d.id)){ids.add(d.id);changed=true}}}
  // also include by matching supersedesNumber to the seed's directiveNumber
  for(const d of all){if(d.data?.supersedesNumber===seed?.data?.directiveNumber&&!ids.has(d.id))ids.add(d.id)}
  return all.filter(d=>ids.has(d.id)).sort((a,b)=>String(a.data?.issueDate||'').localeCompare(String(b.data?.issueDate||'')));
 }
 async function handleStatusChange(row:MatrixRow,cell:MatrixAircraftCell,newStatus:string){
  if(!newStatus)return;
  if(newStatus==='compliant'){
   openComplianceModal(row,cell,'compliant');
   return;
  }
  await submitCompliance({
   directiveId:row.directive.id,
   aircraftId:cell.aircraft.id,
   status:newStatus,
   complianceDate:cell.compliance?.complianceDate||'',
   complianceReference:cell.compliance?.complianceReference||'',
   evidenceVersionId:cell.compliance?.evidenceVersionId||'',
   plannedDate:cell.compliance?.plannedDate||'',
   dueDate:cell.compliance?.dueDate||'',
   notes:cell.compliance?.notes||'',
   complianceHours:cell.compliance?.complianceHours!=null?String(cell.compliance.complianceHours):'',
   complianceCycles:cell.compliance?.complianceCycles!=null?String(cell.compliance.complianceCycles):'',
  });
 }

 async function saveCompliance(e:FormEvent){
  e.preventDefault();
  if(!complianceModal)return;
  await submitCompliance({
   directiveId:complianceModal.directiveId,
   aircraftId:complianceModal.aircraftId,
   status:complianceModal.status,
   complianceDate:complianceModal.complianceDate,
   complianceReference:complianceModal.complianceReference,
   evidenceVersionId:complianceModal.evidenceVersionId,
   plannedDate:complianceModal.plannedDate,
   dueDate:complianceModal.dueDate,
   notes:complianceModal.notes,
   complianceHours:complianceModal.complianceHours,
   complianceCycles:complianceModal.complianceCycles,
  });
 }

 async function restoreDirective(d:{id:string;etag?:string;data:DirectiveData}){
  setBusy(true);setError('');
  try{
   const r=await apiFetch('/api/airworthiness-directives',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:d.id,etag:d.etag||'',state:'active',data:d.data})});
   const j=await r.json() as {error?:string};
   if(!r.ok)throw Error(j.error||'تعذر إعادة تفعيل التوجيه');
   await load();await onChanged();
   setToast('أُعيد التوجيه إلى ساري');setTimeout(()=>setToast(''),2000);
  }catch(e:unknown){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}
 }

 function exportCsv(){
  const csv=adMatrixCsv(matrix,aircraftList,view?.types||[],adComplianceCategories);
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='AD-compliance-'+today+'.csv';
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  setToast('تم تصدير مصفوفة الامتثال');setTimeout(()=>setToast(''),2000);
 }

 const types=view?.types||[];
 const states=view?.states||[];
 const directiveStates=adDirectiveStates;
 const categories=adComplianceCategories;
 // 0.57.0 — قائمة الطرازات تُقرأ من الأسطول العامل (مصدر مُشترك مع المصفوفة والمرشّح)
 const fleetModels=useMemo(()=>[...new Set(aircraftList.map(p=>(p.model||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'en')),[aircraftList]);
 const allDirectives=useMemo<SeriesEntry[]>(()=>[...(view?.matrix||[]).map((r:MatrixRow)=>r.directive),...(view?.archived||[])],[view]);
 const candidatePriors=useMemo(()=>modal?allDirectives.filter(d=>d.id!==modal.id):[],[allDirectives,modal]);
 // 0.60.0 — تحذير تكرار مبكر داخل النموذج (الخادم يبقى الحكم النهائي بالرفض 409)
 const duplicateNumber=useMemo(()=>{
  if(!modal)return null;
  const key=modal.directiveNumber.trim().toLowerCase();
  if(key.length<3)return null;
  return allDirectives.find(d=>d.id!==modal.id&&String(d.data?.directiveNumber||'').trim().toLowerCase()===key)||null;
 },[allDirectives,modal]);
 // 0.60.0 — مراجعة الانطباق قبل الحفظ: الطرازات + مجال MSN مقابل أسطول التشغيل الحالي
 const effectivityPreview=useMemo(()=>{
  if(!modal)return null;
  const from=modal.msnFrom.trim(),to=modal.msnTo.trim();
  const directive={data:{applicableModels:modal.wholeFleet?[]:modal.applicableModels,...(from&&to?{msnFrom:Number(from),msnTo:Number(to)}:{})}};
  const rows=aircraftList.map(p=>({name:p.name||p.id,verdict:adEffectivity(directive,{data:{model:p.model||'',msn:p.msn||''}})}));
  return{inScope:rows.filter(r=>r.verdict.applicable).length,total:rows.length,outside:rows.filter(r=>!r.verdict.applicable),unverified:rows.filter(r=>r.verdict.unverified).length};
 },[aircraftList,modal]);
 // 0.60.0 — بطاقة الامتثال تعلن حكم الانطباق أيضًَا (خصوصًا MSN غير المسجل)
 const modalScope=useMemo(()=>{
  if(!complianceModal)return null;
  const d=allDirectives.find(x=>x.id===complianceModal.directiveId);
  if(!d)return null;
  const p=aircraftList.find(x=>x.id===complianceModal.aircraftId);
  const verdict=adEffectivity(d,{data:{model:p?.model||'',msn:p?.msn||''}});
  return verdict.applicable&&!verdict.unverified?null:verdict;
 },[allDirectives,aircraftList,complianceModal]);

 return <div className="panel"><div className="sectionhead"><div><h2>التوجيهات الإلزامية (AD/SB)</h2><p>تتبّع امتثال كل طائرة للتوجيهات الإلزامية ولوائح الخدمة الإلزامية، مع التكرار والاستحقاق القادم ودورة حياة الإصدارات.</p></div>
 <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
  <button type="button" className="secondary" onClick={exportCsv} disabled={!matrix.length} title="تصدير مصفوفة الامتثال للسلطة التنظيمية"><Download size={15}/> تصدير CSV</button>
  {!!archived.length&&<button type="button" className="secondary" aria-expanded={showArchived} onClick={()=>setShowArchived(v=>!v)}>{showArchived?<ArchiveRestore size={15}/>:<Archive size={15}/>}{showArchived?'إخفاء الأرشيف':'الأرشيف ('+archived.length+')'}</button>}
  {can&&<button type="button" className="primary" onClick={()=>{setModalError('');setAdFile(null);setAdDrag(false);setModal(emptyDirective());void loadAuthorities()}}><Plus size={16}/> إضافة توجيه</button>}
 </div></div>
 {error&&<p className="error" role="alert">{error}</p>}{toast&&<p className="notice" role="status">{toast}</p>}
 {!view?<p role="status">جارٍ التحميل…</p>:<>
 <div className="stats ad-summary" aria-label="ملخص امتثال التوجيهات">
  {[['إجمالي الخلايا',summary.total,'blue'],['ممتثل',summary.compliant,'green'],['قيد التنفيذ',summary.inProgress,'blue'],['متجاوز الموعد',summary.overdue,'red'],['قريب الاستحقاق',summary.dueSoon,'amber'],['غير منطبق',summary.notApplicable,'gray'],['بانتظار التصنيف',summary.pending,'gray'],['خارج النطاق',outOfScope,'gray'],['MSN غير مسجل',unverifiedScope,'amber']].map(([l,v,c])=><div className="stat" key={l as string}><div>{l as string}<span className={'statdot '+(c as string)}/></div><strong>{String(v).padStart(2,'0')}</strong></div>)}
 </div>
 <div className="stats ad-horizon" aria-label="أفق الاستحقاق القادم">
  {[['خلال 30 يوماً',horizon.d30],['خلال 60 يوماً',horizon.d60],['خلال 90 يوماً',horizon.d90]].map(([l,v])=><div className="stat" key={l as string}><div>{l as string}</div><strong>{String(v).padStart(2,'0')}</strong></div>)}
 </div>
 <div className="toolbar" aria-label="تصفية التوجيهات">
  <input placeholder="بحث برقم التوجيه أو الموضوع أو الجهة…" aria-label="بحث في التوجيهات" value={query} onChange={e=>setQuery(e.target.value)}/>
  <select aria-label="تصفية النوع" value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="all">كل الأنواع</option>{types.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select>
  <select aria-label="تصفية الحالة" value={stateFilter} onChange={e=>setStateFilter(e.target.value)}>
   <option value="all">كل الحالات</option>
   <option value="compliant">ممتثل</option><option value="in_progress">قيد التنفيذ</option><option value="overdue">متجاوز الموعد</option><option value="due_soon">قريب الاستحقاق</option><option value="not_applicable">غير منطبق</option><option value="pending">بانتظار التصنيف</option>
  </select>
  <select aria-label="تصفية الانطباق" value={scopeFilter} onChange={e=>setScopeFilter(e.target.value)}><option value="all">كل الانطباقات</option><option value="in">داخل النطاق</option><option value="out">خارج النطاق</option><option value="unverified">MSN غير مسجل</option></select>
  <select aria-label="تركيز على طائرة" value={aircraftFilter} onChange={e=>setAircraftFilter(e.target.value)}><option value="all">كل الطائرات</option>{aircraftList.map(p=><option key={p.id} value={p.id}>{p.name}{p.model?' · '+p.model:''}</option>)}</select>
  <select aria-label="ترتيب" value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="deadline">الأقرب موعدًا</option><option value="number">رقم التوجيه</option><option value="subject">الموضوع</option></select>
 </div>
 {showArchived&&!!archived.length&&<div className="tablewrap" aria-label="أرشيف التوجيهات"><table><thead><tr><th>رقم التوجيه</th><th>الموضوع</th><th>الحالة</th><th>آخر تحديث</th><th></th></tr></thead><tbody>
  {archived.map(d=><tr key={d.id}><td><strong className="mono">{d.data.directiveNumber}</strong></td><td>{d.data.subject}</td><td><span className="badge">{stateLabels[d.state]||d.state}</span></td><td className="mono">{d.updated?d.updated.slice(0,10):'—'}</td><td>{can&&<button type="button" className="iconbutton" onClick={()=>void restoreDirective(d)} aria-label={`إعادة تفعيل التوجيه ${d.data.directiveNumber}`} title="إعادة التوجيه إلى ساري" style={{padding:2}}><ArchiveRestore size={14}/></button>}</td></tr>)}
 </tbody></table></div>}
 {!filteredMatrix.length?<div className="empty"><FileText size={36}/><h3>{matrix.length?'لا نتائج مطابقة للتصفية':'لا توجد توجيهات بعد'}</h3><p>{matrix.length?'عدّل البحث أو الفلاتر لعرض التوجيهات.':'أضف أول توجيه إلزامي لبدء تتبّع الامتثال.'}</p></div>:
 <div className="tablewrap"><table><thead><tr><th>رقم التوجيه</th><th>النوع</th><th>الموضوع</th><th>الجهة</th><th>الفئة</th><th>الإصدار</th><th>الموعد</th><th>الاستحقاق القادم</th>{shownAircraft.map(p=><th key={p.id} className="mono" style={{fontSize:10}}>{p.name}</th>)}</tr></thead>
 <tbody>{filteredMatrix.map(row=>{const d=row.directive.data;const nextDueCells=row.aircraft.filter(c=>c.scope?.applicable!==false).map(c=>c.forecast).filter(f=>f&&(f.nextDueDate||f.nextDueCounter));const nextDueCell=nextDueCells.sort((a,b)=>{const da=a!.nextDueDate||'9999-12-31',db=b!.nextDueDate||'9999-12-31';if(da!==db)return da<db?-1:1;return a!.nextDueDate?-1:1})[0];const recurringBadge=d.recurring===true?[d.recurringIntervalDays!=null&&Number.isSafeInteger(d.recurringIntervalDays)&&d.recurringIntervalDays>0?d.recurringIntervalDays+'ي':'',d.recurringIntervalHours!=null?d.recurringIntervalHours+'س':'',d.recurringIntervalCycles!=null?d.recurringIntervalCycles+'د':''].filter(Boolean).join('/'):'';const scopeLabel=adEffectivityLabel(row.directive);return <tr key={row.directive.id}>
  <td><strong className="mono">{d.directiveNumber}</strong>{d.fileVersionId&&<a href={'/api/documents?version='+encodeURIComponent(d.fileVersionId)} target="_blank" rel="noreferrer" title="المستند المصدر المرفق" aria-label={`المستند المصدر المرفق للتوجيه ${d.directiveNumber}`} style={{display:'inline-flex',alignItems:'center',marginInlineStart:6,color:COLORS.info,verticalAlign:'middle'}}><FileText size={12}/></a>}{recurringBadge&&<span className="badge soon" style={{marginInlineStart:6}}>تكراري {recurringBadge}</span>}{row.directive.state!=='active'&&<span className="badge" style={{marginInlineStart:6}}>{stateLabels[row.directive.state]||row.directive.state}</span>}{can&&row.directive.state==='active'&&<button type="button" className="iconbutton" onClick={()=>openEditModal(row)} title="تعديل التوجيه ودورة حياته" aria-label={`تعديل التوجيه ${d.directiveNumber}`} style={{padding:2,marginInlineStart:6}}><FileCheck2 size={13}/></button>}{can&&row.directive.state==='active'&&<button type="button" className="iconbutton" onClick={()=>openCopyModal(row)} title="نسخ كإصدار جديد (يحل محل هذا الإصدار)" aria-label={`نسخ التوجيه ${d.directiveNumber} كإصدار جديد`} style={{padding:2,marginInlineStart:6}}><Copy size={13}/></button>}<button type="button" className="iconbutton" onClick={()=>setChainModal({id:row.directive.id})} title="عرض سلسلة الإصدارات" aria-label={`عرض سلسلة إصدارات التوجيه ${d.directiveNumber}`} style={{padding:2,marginInlineStart:6}}><GitBranch size={13}/></button>{scopeLabel!=='كل الأسطول'&&<small style={{display:'block',color:COLORS.muted,fontSize:10}}>تطبق على: {scopeLabel}</small>}</td>
  <td><span className="badge soon">{types.find(t=>t.id===d.directiveType)?.label||d.directiveType}</span></td>
  <td style={{maxWidth:200,overflow:'hidden',textOverflow:'ellipsis'}}>{d.subject}</td>
  <td style={{maxWidth:110,overflow:'hidden',textOverflow:'ellipsis',fontSize:11}}>{d.authority||'—'}</td>
  <td style={{fontSize:11}}>{categories.find(c=>c.id===d.complianceCategory)?.label||'—'}</td>
  <td className="mono">{d.revision||'—'}</td><td className="mono">{d.deadline||'—'}</td>
  <td className="mono" title={nextDueCell?.basis||''}>{nextDueCell?(nextDueCell.nextDueDate||counterDueLabel(nextDueCell.nextDueCounter)):'—'}</td>
  {row.aircraft.filter(cell=>shownAircraft.some(p=>p.id===cell.aircraft.id)).map(cell=>{const statusKey=cell.compliance?.status||'not_applicable';const Icon=statusIcons[statusKey]||MinusCircle;const color=statusColors[statusKey]||COLORS.neutral;const due=cell.forecast?.dueState;const dueColor=due?dueColors[due]:null;const aircraftName=cell.aircraft.data?.name||cell.aircraft.id;const scope=cell.scope||adEffectivity(row.directive,cell.aircraft);const inScope=scope.applicable;const tip=[cell.compliance?.plannedDate?'مخطط: '+cell.compliance.plannedDate:'',cell.compliance?.dueDate?'استحقاق: '+cell.compliance.dueDate:'',due?dueLabels[due]+(cell.forecast?.basis?' — '+cell.forecast.basis:''):'',(cell.compliance?.notes||'').slice(0,120),!inScope?scope.reason:'',scope.unverified?scope.reason:''].filter(Boolean).join('\n');return <td key={cell.aircraft.id} style={{textAlign:'center'}}>
   <div style={{display:'inline-flex',alignItems:'center',gap:4}} title={tip||undefined}>
    {inScope&&dueColor&&due&&<span aria-label={`حالة الاستحقاق ${d.directiveNumber} للطائرة ${aircraftName}: ${dueLabels[due]||''}`} style={{width:8,height:8,borderRadius:'50%',background:dueColor,display:'inline-block',flexShrink:0}}/>}
    {!inScope?<span className="badge" title={scope.reason} aria-label={`خارج النطاق: ${d.directiveNumber} للطائرة ${aircraftName}`} style={{fontSize:9,padding:'1px 5px'}}>خارج النطاق</span>:can?<select aria-label={`حالة امتثال ${d.directiveNumber} للطائرة ${aircraftName}`} value={cell.compliance?.status||''} onChange={e=>void handleStatusChange(row,cell,e.target.value)} disabled={busy} style={{fontSize:10,padding:'2px 4px',borderColor:color,color}}>
     <option value="">—</option>{states.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
    </select>:<Icon size={16} color={color}/>}
    {inScope&&scope.unverified&&<span title={scope.reason} aria-label={`MSN غير مسجل: ${d.directiveNumber} للطائرة ${aircraftName}`} style={{fontSize:9,color:COLORS.warning,fontWeight:700}}>MSN؟</span>}
    {inScope&&(can||cell.compliance)&&<button type="button" className="iconbutton" onClick={()=>openComplianceModal(row,cell)} title={cell.compliance?'تفاصيل وتعديل الامتثال':'تسجيل تفاصيل الامتثال'} aria-label={`تفاصيل الامتثال ${d.directiveNumber} للطائرة ${aircraftName}`} style={{padding:2}}><FileCheck2 size={14} color={cell.compliance?color:COLORS.muted}/></button>}
   </div>
  </td>})}
 </tr>})}</tbody></table></div>}
 </>}
 {modal&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget&&!busy){setModal(null);setAdFile(null);setAdDrag(false);setModalError('')}}}><section className="modal ad-directive-modal" role="dialog" aria-modal="true" aria-label={modal.id?'تعديل التوجيه الإلزامي':'توجيه إلزامي جديد'}>{/* قفل المالك 0.57.0: نموذج «توجيه إلزامي» مقفل منذ 0.55.0 (رفع مستند المصدر بنمط 0.54.0) ثم 0.56.0 (فاصلا الساعات والدورات وقراءات الامتثال بإذن المالك «الأصالة الكاملة»)؛ أضيف 0.57.0 بإذن المالك: «الجهة المصدرة» قائمة إلزامية مُدارة من تهيئة النظام (نمط البرامج العالمية) وقائمة الطرازات اختيار متعدد من الأسطول مع «كل الأسطول» صريحاً؛ وأضيف 0.59.0 بإذن المالك: «يحل محل التوجيه» حقل هجين (ربط by ID من سلسلة الإصدارات + رقم خارجي)، وزر «نسخ كإصدار جديد»، وزر «عرض السلسلة» على الصف؛ وأضيف 0.60.0 بإذن المالك («طوّر الشاشة والنموذج ليواكب البرامج العالمية ويتفوق عليها»): مجال MSN للانطباق، ومراجعة الانطباق قبل الحفظ، وتحذير التكرار المبكر، وأفق الاستحقاق 30/60/90، وعرض «خارج النطاق» للمصفوفة؛ أي تعديل هيكلي آخر يستلزم موافقة صريحة؛ العقد مثبت في tests/airworthiness-directives-modal.integration.mjs */}<div className="sectionhead"><div><h2>{modal.id?'تعديل التوجيه':'توجيه إلزامي جديد'}</h2><p>{modal.id?'حدّث بيانات التوجيه ودورة حياته؛ حالات امتثال الطائرات لا تتأثر بالحفظ.':'سجّل بيانات التوجيه ومصدره؛ بعد الحفظ تُوثَّق حالة امتثال كل طائرة من مصفوفة الأسطول.'}</p></div><button type="button" className="iconbutton" aria-label="إغلاق" onClick={()=>{setModal(null);setAdFile(null);setAdDrag(false);setModalError('')}}><X/></button></div>
 {modalError&&<p className="error" role="alert">{modalError}</p>}
 <form onSubmit={save} autoComplete="off"><fieldset className="formfieldset" disabled={busy}>
 <div className="formgrid ad-form">
  <p className="ad-form-sec">بيانات التوجيه</p>
  <label>رقم التوجيه *<input className="mono" required autoFocus value={modal.directiveNumber} onChange={e=>setModal({...modal,directiveNumber:e.target.value})} maxLength={100} placeholder="EASA AD 2026-0154R1"/></label>
  <label>النوع *<select value={modal.directiveType} onChange={e=>setModal({...modal,directiveType:e.target.value})}>{types.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
  <label>تاريخ الإصدار *<input type="date" required value={modal.issueDate} onChange={e=>setModal({...modal,issueDate:e.target.value})}/></label>
  <label>الموعد النهائي<input type="date" min={modal.issueDate||undefined} value={modal.deadline||''} onChange={e=>setModal({...modal,deadline:e.target.value})}/></label>
  <label className="ad-wide">الموضوع *<input required value={modal.subject} onChange={e=>setModal({...modal,subject:e.target.value})} maxLength={500}/></label>
  {duplicateNumber&&<p className="notice ad-duplicate-warning" role="status" style={{gridColumn:'1 / -1'}}>رقم التوجيه مسجل بالفعل ({duplicateNumber.data?.revision||'بلا إصدار'}) — استخدم «نسخ كإصدار جديد» أو اربط «يحل محل التوجيه» قبل الحفظ.</p>}
  <p className="ad-form-sec">الامتثال والتكرار</p>
  <label>الجهة المصدرة *<select required value={modal.authority} onChange={e=>setModal({...modal,authority:e.target.value})} aria-label="الجهة المصدرة"><option value="">اختر الجهة المصدرة…</option>{authorities.map(a=><option key={a.id||a.name} value={a.name}>{a.name}</option>)}{modal.authority&&!authorities.some(a=>a.name===modal.authority)&&<option value={modal.authority}>{modal.authority} — قيمة محفوظة خارج القائمة</option>}</select><small style={{display:'block',color:COLORS.muted}}>تُدار من الإعدادات ← الجهات المصدرة للتوجيهات</small></label>
  <label>الإصدار (Revision)<input className="mono" value={modal.revision} onChange={e=>setModal({...modal,revision:e.target.value})} maxLength={40} placeholder="R1 / R2…"/></label>
  <label>فئة الامتثال<select value={modal.complianceCategory} onChange={e=>setModal({...modal,complianceCategory:e.target.value})}><option value="">—</option>{categories.map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label>
  <div className="ad-wide"><span>الطرازات المنطبقة <span className="required-mark" aria-hidden="true">*</span></span><div className="model-chips" role="group" aria-label="الطرازات المنطبقة"><label className={'check fleet-chip'+(modal.wholeFleet?' fleet-chip-active':'')}><input type="checkbox" checked={modal.wholeFleet} onChange={e=>setModal({...modal,wholeFleet:e.target.checked,applicableModels:e.target.checked?[]:modal.applicableModels})}/> كل الأسطول</label>{fleetModels.map(m=><label className="check fleet-chip" key={m}><input type="checkbox" aria-label={'الطراز '+m} disabled={modal.wholeFleet} checked={!modal.wholeFleet&&modal.applicableModels.includes(m)} onChange={e=>setModal({...modal,applicableModels:e.target.checked?[...modal.applicableModels,m]:modal.applicableModels.filter(x=>x!==m)})}/> {m}</label>)}{modal.applicableModels.filter(m=>!fleetModels.includes(m)).map(m=><label className="check fleet-chip" key={'legacy-'+m}><input type="checkbox" aria-label={'الطراز '+m+' — خارج الأسطول الحالي'} disabled={modal.wholeFleet} checked={!modal.wholeFleet} onChange={e=>{if(!e.target.checked)setModal({...modal,applicableModels:modal.applicableModels.filter(x=>x!==m)})}}/> {m} — خارج الأسطول الحالي</label>)}</div><small style={{display:'block',color:COLORS.muted}}>اختر «كل الأسطول» أو حدد الطرازات من قائمة الأسطول العامل؛ الطرازات المحفوظة القديمة تظهر ولو خرجت من الأسطول.</small></div>
  <label>مجال MSN — من<input type="number" min={0} max={1000000000} step={1} value={modal.msnFrom} onChange={e=>setModal({...modal,msnFrom:e.target.value})} placeholder="مثال: 1001"/><small style={{display:'block',color:COLORS.muted}}>اختياري — رقم الهيكل الأول المنطبق</small></label>
  <label>مجال MSN — إلى<input type="number" min={0} max={1000000000} step={1} value={modal.msnTo} onChange={e=>setModal({...modal,msnTo:e.target.value})} placeholder="مثال: 2500"/><small style={{display:'block',color:COLORS.muted}}>يُكتب الحدّان معاً أو يُتركان فارغين</small></label>
  <div className="ad-wide ad-effectivity-preview" role="status" aria-live="polite">
   {effectivityPreview&&<><strong>مراجعة الانطباق: {effectivityPreview.inScope} من {effectivityPreview.total} طائرة داخل النطاق.</strong>{effectivityPreview.outside.length>0&&<small style={{display:'block',color:COLORS.muted}}>خارج النطاق: {effectivityPreview.outside.map(r=>r.name+' ('+r.verdict.reason+')').join(' · ')}</small>}{effectivityPreview.unverified>0&&<small style={{display:'block',color:COLORS.warning}}>{effectivityPreview.unverified} طائرة بلا MSN مسجل — يبقى الانطباق بحاجة إلى تحقق يدوي.</small>}{effectivityPreview.total>0&&effectivityPreview.inScope===0&&<small style={{display:'block',color:COLORS.danger}}>لا طائرة في الأسطول الحالي داخل هذا النطاق؛ راجع الطرازات ومجال MSN قبل الحفظ.</small>}</>}
  </div>
  <label className="check"><input type="checkbox" checked={modal.recurring} onChange={e=>setModal({...modal,recurring:e.target.checked})}/> توجيه تكراري (Repetitive AD)</label>
  <label>مدة التكرار (يوم)<input type="number" min={0} max={36500} step={1} disabled={!modal.recurring} value={modal.recurringIntervalDays} onChange={e=>setModal({...modal,recurringIntervalDays:e.target.value})} placeholder="200"/></label>
  <label>فاصل الساعات (ساعة طيران)<input type="number" min={0} max={1000000} step={0.5} disabled={!modal.recurring} value={modal.recurringIntervalHours} onChange={e=>setModal({...modal,recurringIntervalHours:e.target.value})} placeholder="500"/></label>
  <label>فاصل الدورات<input type="number" min={0} max={1000000} step={1} disabled={!modal.recurring} value={modal.recurringIntervalCycles} onChange={e=>setModal({...modal,recurringIntervalCycles:e.target.value})} placeholder="300"/></label>
  <small style={{gridColumn:'1 / -1',display:'block',color:COLORS.muted}}>التكراري يلزم بُعداً واحداً على الأقل: تقويمي (أيام) أو ساعات طيران أو دورات — يكفي واحد ويجوز اجتماعها، والاستحقاق يُحسب على البُعد الأنسب للطائرة.</small>
  <label className={modal.id?'':'ad-wide'}>يحل محل التوجيه<select value={modal.supersedesId||(modal.supersedesExternal?'__ext__':(modal.supersedesNumber?'__ext__':''))} onChange={e=>{const v=e.target.value;if(v==='')setModal({...modal,supersedesId:'',supersedesNumber:'',supersedesExternal:false});else if(v==='__ext__')setModal({...modal,supersedesId:'',supersedesExternal:true});else{const prior=candidatePriors.find(c=>c.id===v);setModal({...modal,supersedesId:v,supersedesNumber:prior?.data?.directiveNumber||modal.supersedesNumber,supersedesExternal:false})}}} aria-label="يحل محل التوجيه"><option value="">— لا يحل محل توجيه —</option>{candidatePriors.map(c=><option key={c.id} value={c.id}>{c.data?.directiveNumber}{c.data?.revision?' · '+c.data.revision:''}{c.data?.authority?' — '+c.data.authority:''}</option>)}<option value="__ext__">أدخل رقم خارجي…</option></select>{(!modal.supersedesId&&(modal.supersedesExternal||modal.supersedesNumber))&&<input className="mono" value={modal.supersedesNumber} onChange={e=>setModal({...modal,supersedesNumber:e.target.value,supersedesExternal:true})} maxLength={100} placeholder="رقم التوجيه السابق (خارجي)" style={{marginTop:4}}/>}<small style={{display:'block',color:COLORS.muted}}>يُربط تلقائياً بالنسخة السابقة ويُحدّث حالتها إلى «مُستبدل» عند الحفظ (نمط البرامج العالمية). للربط خارجي (AD من جهة أخرى) استخدم «أدخل رقم خارجي».</small></label>
  {modal.id&&<label>حالة التوجيه<select value={modal.state} onChange={e=>setModal({...modal,state:e.target.value})}>{directiveStates.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select><small style={{display:'block',color:COLORS.muted}}>المؤرشف يخرج من مصفوفة الامتثال ويظهر في الأرشيف</small></label>}
  <p className="ad-form-sec">المصدر وطريقة الامتثال</p>
  <div className="ad-wide"><label className={adDrag?'cert-file-upload dragover':'cert-file-upload'} onDragOver={e=>{e.preventDefault();setAdDrag(true)}} onDragLeave={()=>setAdDrag(false)} onDrop={e=>{e.preventDefault();setAdDrag(false);const f=e.dataTransfer.files?.[0];if(f)acceptAdFile(f)}}><input ref={adFileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>{const f=e.target.files?.[0];if(f)acceptAdFile(f)}} disabled={busy} aria-label="مستند مصدر التوجيه"/><span className="cert-file-upload-label"><Upload size={16}/> {adFile?'الملف المختار: '+adFile.name:(modal.id?'اختر ملفًا جديدًا لاستبدال المستند الحالي (اختياري عند التعديل)':'اختر ملف المستند المصدر (PDF/JPG/PNG، حد أقصى 10 ميجابايت)')}<span className="required-mark" aria-hidden="true"> *</span></span><small className="hint" style={{marginTop:6}}>أو اسحب الملف وأفلته هنا</small></label>{modal.id&&modal.file&&!adFile&&<div className="doc-ref-linked-info"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(modal.fileVersionId||'')} target="_blank" rel="noreferrer">{modal.file.name}</a><span>{Math.round(Number(modal.file.size||0)/1024)} كيلوبايت</span></div>}</div>
  <label className="ad-wide">طريقة الامتثال *<textarea required value={modal.complianceMethod} onChange={e=>setModal({...modal,complianceMethod:e.target.value})} maxLength={2000} style={{minHeight:80}}/></label>
 </div>
 </fieldset><div className="modalfoot"><button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':modal.id?'حفظ التغييرات':'حفظ التوجيه'}</button><button type="button" className="secondary" onClick={()=>{setModal(null);setAdFile(null);setAdDrag(false);setModalError('')}}>إلغاء</button></div></form></section></div>}
 {complianceModal&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget&&!busy){setComplianceModal(null);setModalError('')}}}><section className="modal" role="dialog" aria-modal="true" aria-label={`امتثال ${complianceModal.directiveNumber} للطائرة ${complianceModal.aircraftName}`}><div className="sectionhead"><div><h2>امتثال التوجيه {complianceModal.directiveNumber}</h2><p className="hint">الطائرة: <span className="mono">{complianceModal.aircraftName}</span></p>{modalScope&&<p className="notice" role="status">الانطباق: {modalScope.reason}</p>}</div><button type="button" className="iconbutton" aria-label="إغلاق" onClick={()=>{setComplianceModal(null);setModalError('')}}><X/></button></div>
 {modalError&&<p className="error" role="alert">{modalError}</p>}
 <form onSubmit={saveCompliance}><fieldset disabled={busy||!can}>
 <div className="formgrid">
  <label>حالة الامتثال *<select value={complianceModal.status} onChange={e=>setComplianceModal({...complianceModal,status:e.target.value})}>{states.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}</select></label>
  <label>تاريخ الامتثال {complianceModal.status==='compliant'&&'*'}<input type="date" required={complianceModal.status==='compliant'} value={complianceModal.complianceDate} onChange={e=>setComplianceModal({...complianceModal,complianceDate:e.target.value})}/></label>
 </div>
 <div className="formgrid">
  <label>التاريخ المخطط<input type="date" value={complianceModal.plannedDate} onChange={e=>setComplianceModal({...complianceModal,plannedDate:e.target.value})}/></label>
  <label>استحقاق الطائرة<input type="date" value={complianceModal.dueDate} onChange={e=>setComplianceModal({...complianceModal,dueDate:e.target.value})}/></label>
 </div>
 {/* 0.56.0 — قراءات العدادات عند الامتثال: إلزامية لتوجيه تكراري أساسه ساعات/دورات، واختيارية لغيره؛
 التلميح يعرض عدادات الطائرة الحالية كمرجع؛ القراءات المحفوظة لا تُحذف من النموذج — التصحيح عبر الإجراء المعتمد. */}
 <div className="formgrid">
  <label>ساعات الطائرة عند الامتثال {complianceModal.intervalHours!=null&&<span className="required-mark" aria-hidden="true"> *</span>}<input type="number" min={0} max={1000000000} step={0.5} value={complianceModal.complianceHours} onChange={e=>setComplianceModal({...complianceModal,complianceHours:e.target.value})} placeholder={complianceModal.aircraftHours?"الطائرة الآن: "+complianceModal.aircraftHours:"قراءة العداد عند الامتثال"}/></label>
  <label>دورات الطائرة عند الامتثال {complianceModal.intervalCycles!=null&&<span className="required-mark" aria-hidden="true"> *</span>}<input type="number" min={0} max={1000000000} step={1} value={complianceModal.complianceCycles} onChange={e=>setComplianceModal({...complianceModal,complianceCycles:e.target.value})} placeholder={complianceModal.aircraftCycles?"الطائرة الآن: "+complianceModal.aircraftCycles:"قراءة العداد عند الامتثال"}/></label>
 </div>
 {(complianceModal.intervalHours!=null||complianceModal.intervalCycles!=null)&&(complianceModal.aircraftHours||complianceModal.aircraftCycles)?<small style={{display:'block',color:COLORS.muted}}>عدادات الطائرة الحالية: {complianceModal.aircraftHours?complianceModal.aircraftHours+' ساعة':''}{complianceModal.aircraftHours&&complianceModal.aircraftCycles?' / ':''}{complianceModal.aircraftCycles?complianceModal.aircraftCycles+' دورة':''} — القراءة القادمة = آخر قراءة + فاصل التوجيه.</small>:null}
 <DocumentReferenceField label="مرجع الامتثال" required={complianceModal.status==='compliant'} disabled={busy||!can} value={complianceModal.complianceReference||''} documentVersionId={complianceModal.evidenceVersionId||''} onChange={(text:string,docVersionId:string)=>setComplianceModal({...complianceModal,complianceReference:text,evidenceVersionId:docVersionId})}/>
 <label>ملاحظات<textarea value={complianceModal.notes} onChange={e=>setComplianceModal({...complianceModal,notes:e.target.value})} maxLength={2000} style={{minHeight:80}}/></label>
 </fieldset><div className="modalfoot">{can&&<button type="submit" className="primary" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ حالة الامتثال'}</button>}<button type="button" className="secondary" onClick={()=>{setComplianceModal(null);setModalError('')}}>{can?'إلغاء':'إغلاق'}</button></div></form></section></div>}
 {chainModal&&(()=>{const chain=buildChain(chainModal.id);const seed=allDirectives.find(d=>d.id===chainModal.id);return <div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)setChainModal(null)}}><section className="modal" role="dialog" aria-modal="true" aria-label="سلسلة إصدارات التوجيه"><div className="sectionhead"><div><h2>سلسلة إصدارات {seed?.data?.directiveNumber}</h2><p className="hint">{chain.length} إصدار مرتبط</p></div><button type="button" className="iconbutton" aria-label="إغلاق" onClick={()=>setChainModal(null)}><X/></button></div>
 <div className="tablewrap"><table><thead><tr><th>رقم التوجيه</th><th>الإصدار</th><th>الجهة</th><th>الحالة</th><th>تاريخ الإصدار</th><th>يحل محل</th></tr></thead><tbody>{chain.map(d=>{const isCurrent=d.id===chainModal.id;return <tr key={d.id} style={isCurrent?{background:'var(--color-info-surface,rgba(59,130,246,.08))'}:{}}><td><strong className="mono">{d.data?.directiveNumber}</strong>{isCurrent&&<span className="badge" style={{marginInlineStart:6}}>الحالي</span>}</td><td className="mono">{d.data?.revision||'—'}</td><td style={{fontSize:11}}>{d.data?.authority||'—'}</td><td><span className="badge">{stateLabels[d.state]||d.state}</span></td><td className="mono">{d.data?.issueDate||'—'}</td><td className="mono" style={{fontSize:10}}>{d.data?.supersedesNumber||'—'}</td></tr>})}</tbody></table></div>
 <div className="modalfoot"><button type="button" className="secondary" onClick={()=>setChainModal(null)}>إغلاق</button></div></section></div>})()}
 </div>;
}


'use client';

import {useLanguage} from './LanguageProvider';

import { t, tr, currentLang , type Lang} from '../../lib/i18n';

import {type FormEvent,useEffect,useMemo,useRef,useState} from 'react';

import {Plus,X,FileText,Check,CheckCircle2,AlertTriangle,Clock,Hourglass,MinusCircle,FileCheck2,Archive,ArchiveRestore,Upload,Copy,GitBranch,Search,RotateCcw,Building2,ShieldCheck,LayoutGrid,Plane,List,Wrench,type LucideIcon} from 'lucide-react';

import {apiFetch} from '../client-fetch';
import {AD_PACKAGE_ACCEPT,packageFileToCsv,type AdPackageFormat} from '../../lib/ad-publication-files';
import {parseAdPdfFile,type AdPdfDraft} from '../../lib/ad-pdf';



import {useApprovalAccess,usePendingApproval} from './ApprovalAccess';

import {adComplianceCategories,adDirectiveStates,complianceForecast,adMatrixSummary,counterDueLabel,adEffectivity,adEffectivityLabel,adDueHorizon,AD_REASON_FALLBACK} from '../../lib/fleet-compliance';

import {COLORS} from '../../lib/design-tokens';



interface DirectiveData{

 directiveNumber:string;

 directiveType:string;

 issueDate:string;

 effectiveDate?:string;

 deadline?:string;

 subject:string;

 unsafeCondition?:string;

 affectedComponents?:string;

 partNumbers?:string;

 serialNumbers?:string;

 serviceBulletinRef?:string;

 complianceRequirements?:string;

 initialComplianceDays?:string;

 initialComplianceHours?:string;

 initialComplianceCycles?:string;

 initialComplianceDate?:string;

 initialComplianceBasis?:string;

 amoc?:string;

 applicableModels:string[];

 applicableModelRefs?:{id:string;name:string}[];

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

 // 0.73.0 Phase 1 new directive fields

 adCategory?:string;

 mandatoryLevel?:string;

 mandatoryBasis?:string;

 applicabilityDetails?:string;
 applicabilityUnverified?:boolean;

 effectivityReference?:string;

 terminatingAction?:string;

 relationshipType?:string;

 revisesId?:string;

 revisionDate?:string;

 revisionImpact?:string;

 applicabilityScope?:string;

 dueEvaluationMethod?:string;

 dueEvaluationMethodSource?:string;

 dueEvaluationMethodConfirmed?:boolean;

   applicableComponentTypes?:string[];
  applicablePartNumbers?:string[];
  applicableSerialNumbers?:string[];
  applicableTails?:string[];
  applicableConfigurations?:string[];
  sourceProviderId?:string;
  sourceProviderName?:string;

 gracePeriod?:{value:number;unit:string;source:string}[];

}

interface ComplianceRecord{

 id?:string;

 state?:string;

 applicability?:string;

 applicabilityReason?:string;

 preliminary?:boolean;

 assessedBy?:string;

 assessedAt?:string;

 status:string;

 complianceDate?:string;

 complianceReference?:string;

 evidenceVersionId?:string;

 notes?:string;

 plannedDate?:string;

 dueDate?:string;

 complianceHours?:number|string;

 complianceCycles?:number|string;

 // 0.73.0 Phase 1 new compliance fields

 complianceMethodUsed?:string;

 workOrderReference?:string;

 workOrderId?:string;

 requiredPartNumber?:string;

 crsReference?:string;

 verifiedBy?:string;

 accomplishedParts?:string[];

 evidenceVersionIds?:string[];

}

interface Forecast{dueState?:'ok'|'due_soon'|'overdue'|null;nextDueDate?:string|null;basis?:string;nextDueCounter?:{hours?:number,cycles?:number}|null}

interface MatrixAircraftCell{
 aircraft:{id:string;data?:{name?:string;model?:string;msn?:string;hours?:number|string;cycles?:number|string;catalogRefs?:Record<string,string>}};
 compliance:ComplianceRecord|null;
 forecast?:Forecast;
 scope?:{applicable:boolean;unverified:boolean;reason:string;reasonVars?:Record<string,unknown>};
}
interface MatrixComponentCell{
 component:{id:string;name?:string;componentType?:string;partNumber?:string;serialNumber?:string;currentAircraftId?:string};
 compliance:ComplianceRecord|null;
 forecast?:Forecast;
 scope?:{applicable:boolean;unverified:boolean;reason:string;reasonVars?:Record<string,unknown>};
}
interface MatrixRow{
 directive:{id:string;kind:string;code?:string;state:string;data:DirectiveData;etag?:string};
 aircraft:MatrixAircraftCell[];
 components?:MatrixComponentCell[];
}

// 0.70.x — استيراد منشور AD: الحمولة المهنية نفسها، مع معاينة انطباق لكل طائرة.

type ImportTail={id:string;name:string;model:string;msn:string;applicable:boolean;unverified:boolean;reason:string;reasonVars?:Record<string,unknown>};

type ImportMatch={counts:{total:number;applicable:number;notApplicable:number;unverified:number};applicable:ImportTail[];notApplicable:ImportTail[];unverified:ImportTail[]};


type FeedItem={ok:boolean;index:number;directiveNumber?:string;directive?:Record<string,unknown>;match?:ImportMatch;publication?:{authority?:string;revision?:string};duplicate?:{id?:string;revision?:string}|null;error?:string};

type EvidenceDocsPayload={documents?:{id:string;code:string}[];versions?:{id:string;document_id:string;published?:boolean;file_name:string;revision:string}[]};

type CompliancePayload={directiveId:string;aircraftId:string;id?:string;action?:string;rejectionReason?:string;status?:string;applicability?:string;applicabilityReason?:string;complianceDate?:string;complianceReference?:string;
 workOrderReference?:string;
 workOrderId?:string;
 requiredPartNumber?:string;
 crsReference?:string;verifiedBy?:string;complianceMethodUsed?:string;
 evidenceVersionId?:string;
evidenceVersionIds?:string[];accomplishedParts?:string[];plannedDate?:string;dueDate?:string;autoPlan?:boolean;notes?:string;complianceHours?:string;complianceCycles?:string};

type FeedPreview={items:FeedItem[];counts:{total:number;valid:number;invalid:number;duplicates:number;new:number}};

// 0.71.0 — آخر سحب مجدول على الخادم: الوقت والنتيجة والأعداد والخطأ إن وُجد.

type FeedState={at?:string;status?:string;total?:number;imported?:number;skipped?:number;failed?:number;error?:string};

type FeedProvider={id:string;name:string;authority:string;url:string;enabled:boolean;intervalHours:number;format:'json'|'csv';state?:FeedState|null};

// 0.59.0 — سجل سلسلة الإصدارات: صف المصفوفة أو صف الأرشيف بالشكل نفسه الذي يقرأه buildChain.

type SeriesEntry={id:string,state:string,data:DirectiveData,etag?:string,updated?:string};

interface ViewState{

 matrix?:MatrixRow[];

 states?:{id:string,label:string}[];

 types?:{id:string,label:string}[];

 archived?:{id:string,state:string,data:DirectiveData;etag?:string;updated?:string}[];

 aircraft:{id:string;name?:string;model?:string;msn?:string;variantId?:string}[];

}

interface DirectiveModalState{

 id?:string;

 etag?:string;

 state:string;

 directiveNumber:string;

 directiveType:string;

 issueDate:string;

 effectiveDate:string;

 deadline:string;

 subject:string;

 unsafeCondition:string;

 affectedComponents:string;

 partNumbers:string;

 serialNumbers:string;

 serviceBulletinRef:string;

 complianceRequirements:string;

 initialComplianceDays:string;

 initialComplianceHours:string;

 initialComplianceCycles:string;

 initialComplianceDate:string;

 initialComplianceBasis:string;

 amoc:string;

 authority:string;

 revision:string;

 complianceCategory:string;

 applicableModels:string[];

 applicableModelRefs:{id:string;name:string}[];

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

 // 0.73.0 Phase 1 new directive fields

 adCategory:string;

 mandatoryLevel:string;

 mandatoryBasis:string;

 applicabilityScope:string;

 dueEvaluationMethod:string;

 dueEvaluationMethodSource:string;

 dueEvaluationMethodConfirmed:boolean;

 applicabilityDetails:string;
 applicabilityUnverified:boolean;
 effectivityReference:string;

 terminatingAction:string;

 relationshipType:string;

 revisesId:string;

 revisionDate:string;

 revisionImpact:string;

   applicableComponentTypes:string;
  applicablePartNumbers:string;
  applicableSerialNumbers:string;
  applicableTails:string;
  applicableConfigurations:string;

 graceDays:string;

 graceHours:string;

 graceCycles:string;

 graceSource:string;

}

interface ComplianceModalState{

 id:string;

 directiveId:string;

 methodOptions?:string[];

 directiveNumber:string;

 aircraftId:string;

 aircraftName:string;

 applicability:string;

 applicabilityReason:string;

 status:string;

 complianceDate:string;

 complianceReference:string;

 workOrderReference:string;
 workOrderId:string;
 requiredPartNumber:string;
 crsReference:string;

 verifiedBy:string;

 complianceMethodUsed:string;

 evidenceVersionId:string;

 evidenceVersionIds:string[];

 accomplishedParts:string[];

 plannedDate:string;

 dueDate:string;

 autoPlanDates:boolean;

 notes:string;

 complianceHours:string;

 complianceCycles:string;

 aircraftHours:string;

 aircraftCycles:string;

 intervalHours:number|null;

 intervalCycles:number|null;

 state:string;

 rejectionReason:string;

}



function isValidComplianceDate(value:string){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const [y,m,d]=value.split('-').map(Number);const dt=new Date(Date.UTC(y,m-1,d));return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d}
function complianceMethodOptions(d:DirectiveData){const out:string[]=[];const add=(v:any)=>{const s=String(v??'').trim();if(s&&s.length<=200&&!out.includes(s))out.push(s)};for(const part of String(d.complianceMethod||'').split(/[\r\n;؛،]+/))add(part);if(d.amoc)add(d.amoc);return out.slice(0,20)}
const statusIcons:Record<string,LucideIcon>={compliant:Check,partially_complied:CheckCircle2,in_progress:Clock,overdue:AlertTriangle,pending:Hourglass,not_applicable:MinusCircle};
const statusColors:Record<string,string>={compliant:COLORS.success,partially_complied:COLORS.warning,in_progress:COLORS.info,overdue:COLORS.danger,pending:COLORS.neutral,not_applicable:COLORS.neutral};

const dueColors:Record<string,string>={overdue:COLORS.danger,due_soon:COLORS.warning,ok:COLORS.success};

const dueLabels=(lang: Lang):Record<string,string>=>({overdue:t(lang,"pb8556a0b","متجاوز الموعد"),due_soon:t(lang,"pd101e4a1","قريب الاستحقاق"),ok:t(lang,"p1abd0953","منتظم")});

const stateLabels=(lang: Lang):Record<string,string>=>({active:t(lang,"p939bb494","ساري"),superseded:t(lang,"p6a80034b","مُستبدل بإصدار أحدث"),cancelled:t(lang,"p2b927004","ملغى من الجهة المصدرة")});

const typeLabel=(lang: Lang,types:{id:string,label:string}[],id:string)=>{const row=types.find(ty=>ty.id===id);return row?t(lang,row.label):id};

const wfStateLabels=(lang: Lang):Record<string,string>=>({draft:t(lang,"ad.wfDraft","مسودة"),submitted:t(lang,"ad.wfSubmitted","مُرسل"),reviewed:t(lang,"ad.wfReviewed","تمت مراجعته"),approved:t(lang,"ad.wfApproved","معتمد"),applied:t(lang,"ad.wfApplied","مطبّق")});

function pdfWarningText(lang:Lang,w:string):string{
 switch(w){
  case 'scope':return t(lang,'adPdf.warn.scope','تعذر قراءة نطاق الانطباق؛ راجعه يدويًا. لا تُنشئ هذه العملية التزامات امتثال.');
  case 'effectiveDate':return t(lang,'adPdf.warn.effectiveDate','تعذر قراءة تاريخ السريان؛ أدخله يدويًا.');
  case 'subject':return t(lang,'adPdf.warn.subject','تعذر قراءة الموضوع من سطر ATA؛ راجع الموضوع.');
  case 'complianceMethod':return t(lang,'adPdf.warn.complianceMethod','تعذر قراءة طريقة الامتثال؛ أدخلها يدويًا.');
  case 'revision':return t(lang,'adPdf.warn.revision','لم يُحدد رقم الإصدار؛ راجعه.');
  case 'applicabilityUnverified':return t(lang,'adPdf.warn.applicabilityUnverified','نطاق الانطباق غير مُتحقق؛ راجعه يدويًا.');
  case 'applicability':return t(lang,'adPdf.warn.applicability','تعذر قراءة فقرة الانطباق؛ أدخلها يدويًا.');
  case 'complianceTime':return t(lang,'adPdf.warn.complianceTime','تعذر قراءة وقت الامتثال؛ أدخله يدويًا.');
  case 'issueDate':return t(lang,'adPdf.warn.issueDate','تعذر قراءة تاريخ النشر؛ أدخله يدويًا.');
  default:return w;
 }
}

const emptyDirective=():DirectiveModalState=>({state:'active',directiveNumber:'',directiveType:'ad',issueDate:'',effectiveDate:'',deadline:'',subject:'',authority:'',revision:'',complianceCategory:'',applicableModels:[],applicableModelRefs:[],wholeFleet:true,recurring:false,recurringIntervalDays:'',recurringIntervalHours:'',recurringIntervalCycles:'',supersedesNumber:'',supersedesId:'',supersedesExternal:false,msnFrom:'',msnTo:'',sourceReference:'',fileVersionId:'',file:null,complianceMethod:'',unsafeCondition:'',affectedComponents:'',partNumbers:'',serialNumbers:'',serviceBulletinRef:'',complianceRequirements:'',initialComplianceDays:'',initialComplianceHours:'',initialComplianceCycles:'',initialComplianceDate:'',initialComplianceBasis:'',amoc:'',adCategory:'',mandatoryLevel:'',mandatoryBasis:'',applicabilityScope:'aircraft',dueEvaluationMethod:'',dueEvaluationMethodSource:'',dueEvaluationMethodConfirmed:false,applicabilityDetails:'',applicabilityUnverified:false,effectivityReference:'',terminatingAction:'',relationshipType:'',revisesId:'',revisionDate:'',revisionImpact:'',applicableComponentTypes:'',applicablePartNumbers:'',applicableSerialNumbers:'',applicableTails:'',applicableConfigurations:'',graceDays:'',graceHours:'',graceCycles:'',graceSource:''});



// 0.73.0 — the grace-period array round-trips through four compact modal fields:
// one value per unit plus a shared regulatory source. Empty value = unit not used.
function graceModalFields(g?:{value:number;unit:string;source:string}[]){
 const find=(unit:string)=>g?.find(x=>x&&x.unit===unit);
 const value=(unit:string)=>{const row=find(unit);return row&&Number.isFinite(Number(row.value))?String(row.value):''};
 return{graceDays:value('days'),graceHours:value('hours'),graceCycles:value('cycles'),graceSource:g?.find(x=>x&&x.source)?.source||''}
}

function clampDateYear(e: React.FormEvent<HTMLInputElement>){const el=e.currentTarget;const v=el.value;if(v&&v.length>10){const parts=v.split('-');if(parts[0]&&parts[0].length>4){parts[0]=parts[0].slice(0,4);el.value=parts.join('-')}}}



export default function AirworthinessDirectives({permissions,onChanged,focusAircraftId,onFocusAircraftConsumed}:{permissions:string[];onChanged:()=>Promise<void>;focusAircraftId?:string|null;onFocusAircraftConsumed?:()=>void}){const {lang}=useLanguage();

 const [view,setView]=useState<ViewState|null>(null);

 const [evidenceDocs,setEvidenceDocs]=useState<{versionId:string;fileName:string;docCode:string;revision:string}[]>([]);

 async function loadEvidenceDocs(){try{const r=await apiFetch('/api/documents');if(!r.ok)return;const j=await r.json() as EvidenceDocsPayload;const versions:{versionId:string;fileName:string;docCode:string;revision:string}[]=[];for(const doc of j.documents||[]){const vs=(j.versions||[]).filter((v)=>v.document_id===doc.id&&v.published);for(const v of vs)versions.push({versionId:v.id,fileName:v.file_name,revision:v.revision,docCode:doc.code})}setEvidenceDocs(versions)}catch{}}

 useEffect(()=>{void loadEvidenceDocs()},[]);

 const [modal,setModal]=useState<DirectiveModalState|null>(null);

 const [complianceModal,setComplianceModal]=useState<ComplianceModalState|null>(null);
 const [complianceHistory,setComplianceHistory]=useState<any[]>([]);
 const [historyOpen,setHistoryOpen]=useState(false);
 const [historyLoading,setHistoryLoading]=useState(false);

 const [busy,setBusy]=useState(false);

 const [error,setError]=useState('');

 const [modalError,setModalError]=useState('');

 const [complianceFieldErrors,setComplianceFieldErrors]=useState<{date?:string;reference?:string}>({});

 const [toast,setToast]=useState('');

 const [query,setQuery]=useState('');

 const [typeFilter,setTypeFilter]=useState('all');
 const [authorityFilter,setAuthorityFilter]=useState('all');

 const [stateFilter,setStateFilter]=useState('all');

 // 0.60.0 — تركيز على الانطباق: خارج النطاق أو MSN غير مسجل أو داخل النطاق

 const [scopeFilter,setScopeFilter]=useState('all');

 const [aircraftFilter,setAircraftFilter]=useState(focusAircraftId||'all');
 const [planningPackages,setPlanningPackages]=useState<{id:string;code:string;name:string;state:string}[]>([]);
 async function loadPlanningPackages(){try{const r=await apiFetch('/api/planning');if(!r.ok)return;const j=await r.json() as {items?:{id:string;kind:string;code:string;state:string;data:{name?:string;aircraftId?:string}}[]};const pkgs=(j.items||[]).filter(i=>i.kind==='package').map(i=>({id:i.id,code:i.code,name:String(i.data?.name||''),state:i.state}));setPlanningPackages(pkgs)}catch{/* ignore */}}

  const [sortBy,setSortBy]=useState('deadline');
 const [showArchived,setShowArchived]=useState(false);
 const [certAid,setCertAid]=useState('');
 const [chainModal,setChainModal]=useState<{id:string}|null>(null);
 const [adViewMode,setAdViewMode]=useState<'fleet'|'aircraft'|'matrix'>('fleet');
 const [adAircraftViewId,setAdAircraftViewId]=useState(focusAircraftId||'');

 // 0.70.x — استيراد منشور AD وسحب موجز السلطة (JSON) من الشاشة

 const [importOpen,setImportOpen]=useState(false);



 const [importError,setImportError]=useState('');



 const [feedPreview,setFeedPreview]=useState<FeedPreview|null>(null);

 // مصادر منشورات AD المُدارة من الإعدادات ← مصادر منشورات AD

 const [providers,setProviders]=useState<FeedProvider[]|null>(null);
 const [providersError,setProvidersError]=useState('');
 const [providerId,setProviderId]=useState('');

 // P1-1 — حزمة منشورات CSV (FAA/EASA): معاينة صفوف ومرشحو انطباق ثم إدراج.

 const [csvText,setCsvText]=useState('');
 const [pkgFormat,setPkgFormat]=useState<AdPackageFormat>('csv');
 const pkgFileRef=useRef<HTMLInputElement|null>(null);
 const [pdfDraft,setPdfDraft]=useState<AdPdfDraft|null>(null);
 const [pdfFileName,setPdfFileName]=useState('');
 const [pdfReviewed,setPdfReviewed]=useState(false);
 const pdfIsFaa=pdfDraft?.pdfKind==='faa';

 const [csvPreview,setCsvPreview]=useState<{items:{ok:boolean;row:number;directiveNumber?:string;error?:string;duplicate?:{id:string}|null;match?:{counts:{applicable:number;notApplicable:number;unverified:number}};directive?:{directiveType?:string}}[];counts:{total:number;valid:number;invalid:number;duplicates:number;new:number}}|null>(null);

 // 0.57.0 — الجهة المصدرة: قائمة تهيئة النظام المُزامنة (الإعدادات ← الجهات المصدرة للتوجيهات)

 const [authorities,setAuthorities]=useState<{id?:string;name:string}[]>([]);

 async function loadAuthorities(){try{const r=await apiFetch('/api/directive-authorities');const j=await r.json() as {authorities?:{id:string;data?:{name?:string}}[]};if(r.ok)setAuthorities((j.authorities||[]).map((x)=>({id:x.id,name:String(x.data?.name||'').trim()})).filter((x:{name:string})=>x.name))}catch{/* عند الفشل تبقى القائمة الأخيرة المعروفة */}}

 async function loadProviders(){try{const r=await apiFetch('/api/ad-feed-providers');const j=await r.json() as {providers?:FeedProvider[];error?:string};if(!r.ok)throw Error(j.error||t(currentLang(),"ad.sourceFailed","تعذر تحميل مصادر منشورات AD"));const list=Array.isArray(j.providers)?j.providers:[];setProviders(list);setProvidersError('');setProviderId(cur=>cur&&list.some(p=>p.id===cur&&p.enabled)?cur:(list.find(p=>p.enabled)?.id||''))}catch(e){setProvidersError(e instanceof Error?e.message:String(e));setProviders([])}}

 // 0.69.x — الطرازات المنطبقة من البيانات الأساسية المُدارة (نفس الكتالوج الذي

 // يغذي نموذج الطائرة). عند فشل القراءة تبقى القائمة الأخيرة، ثم طرازات الأسطول.

 // التخزين يحتفظ بالاسم للتوافق، ويُضاف مرجع الطراز عند اختياره من الكتالوج.

 const [modelCatalog,setModelCatalog]=useState<{id:string;name:string}[]>([]);

 async function loadModelCatalog(){try{const r=await apiFetch('/api/aircraft-references');const j=await r.json() as {items?:{id:string;effectiveActive?:boolean;data?:{type?:string;name?:string}}[]};if(!r.ok||!Array.isArray(j.items))return;setModelCatalog(j.items.filter(x=>x?.data?.type==='variant'&&x?.effectiveActive!==false&&typeof x.data?.name==='string').map(x=>({id:String(x.id),name:String(x.data!.name).trim()})).filter(x=>x.name))}catch{/* يبقى المصدر الاحتياطي: طرازات الأسطول */}}

 // 0.55.0 — مستند المصدر المرفوع: نفس نظام مرفقات الشهادات (سحب وإفلات، PDF/JPG/PNG، ≤10MB)

 const [adFile,setAdFile]=useState<File|null>(null);

 const [adDrag,setAdDrag]=useState(false);

 const adFileRef=useRef<HTMLInputElement|null>(null);
 const searchRef=useRef<HTMLInputElement|null>(null);
 const openerRef=useRef<HTMLElement|null>(null);
 const complianceDateRef=useRef<HTMLInputElement|null>(null);
 const complianceReferenceRef=useRef<HTMLInputElement|null>(null);

 const can=permissions.includes('manage_technical'),canAct=useApprovalAccess(permissions),pending=usePendingApproval(),canApprove=permissions.includes('approve');
 const enabledProviders=(providers||[]).filter(p=>p.enabled);
 const selectedProvider=enabledProviders.find(p=>p.id===providerId)||null;



 const AD_DOC_TYPES=['application/pdf','image/jpeg','image/png'];

 function acceptAdFile(f:File){const lang=currentLang();setModalError('');try{if(!AD_DOC_TYPES.includes(f.type))throw Error(t(lang,"pd181c3e6","نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG"));if(f.size<=0)throw Error(t(lang,"p35d9326e","الملف فارغ"));if(f.size>10485760)throw Error(t(lang,"pec47233d","حجم الملف يتجاوز 10 ميجابايت"));setAdFile(f)}catch(err){setModalError(err instanceof Error?err.message:String(err));if(adFileRef.current)adFileRef.current.value='';setAdFile(null)}}



 async function load(){const lang=currentLang();

  try{

   const r=await apiFetch('/api/airworthiness-directives/compliance');

   const j=await r.json() as ViewState&{error?:string};

   if(!r.ok)throw Error(j.error||t(lang,"pc2c24a05","تعذر تحميل التوجيهات الإلزامية"));

   setView(j);

  }catch(e){setError(e instanceof Error?e.message:String(e))}

 }

 useEffect(()=>{void load();void loadAuthorities();void loadModelCatalog();void loadProviders();void loadPlanningPackages()},[]);
 useEffect(()=>{if(focusAircraftId&&onFocusAircraftConsumed)onFocusAircraftConsumed()},[]);

 useEffect(()=>{

  function onKey(e:KeyboardEvent){

   if(e.key!=='Escape')return;

   if(modal||complianceModal){if(!busy){setModal(null);setComplianceModal(null);setModalError('')}}

   else if(chainModal)setChainModal(null);

   else if(importOpen&&!busy){setImportOpen(false);setImportError('')}

  }

  window.addEventListener('keydown',onKey);

  return ()=>window.removeEventListener('keydown',onKey);

 },[modal,complianceModal,chainModal,importOpen,busy]);

 // 0.72.1 — keyboard contract for every dialog: focus moves inside on open, Tab

 // stays inside, and closing returns focus to the control that opened it.

 // 2026-12-16 — remember the opener before autoFocus moves focus into the dialog.

 useEffect(()=>{

  function onFocusIn(e:FocusEvent){const t=e.target as HTMLElement|null;if(t&&typeof t.closest==='function'&&!t.closest('[role="dialog"]'))openerRef.current=t}

  document.addEventListener('focusin',onFocusIn);

  return ()=>document.removeEventListener('focusin',onFocusIn);

 },[]);

 useEffect(()=>{

  const dialog=document.querySelector<HTMLElement>('[role="dialog"]');

  if(!dialog)return;

  const node=dialog;

  const opener=openerRef.current;

  const items=()=>[...node.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href]')].filter(el=>el.getClientRects().length);

  if(!node.contains(document.activeElement)){

   (node.querySelector<HTMLElement>('input:not([disabled]),select:not([disabled]),textarea:not([disabled])')||items()[0]||node).focus();

  }

  function onKey(e:KeyboardEvent){

   if(e.key!=='Tab')return;

   const list=items();

   if(!list.length){e.preventDefault();node.focus();return}

   const first=list[0],last=list[list.length-1],current=document.activeElement as HTMLElement|null;

   if(!current||!node.contains(current)){e.preventDefault();first.focus();return}

   if(e.shiftKey&&current===first){e.preventDefault();last.focus()}

   else if(!e.shiftKey&&current===last){e.preventDefault();first.focus()}

  }

  document.addEventListener('keydown',onKey);

  return ()=>{document.removeEventListener('keydown',onKey);if(opener?.isConnected&&!opener.closest('[role="dialog"]'))opener.focus()};

 },[!!modal,!!complianceModal,!!chainModal,importOpen]);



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
 useEffect(()=>{ if(adViewMode==='aircraft' && !adAircraftViewId && aircraftList.length) setAdAircraftViewId(aircraftList[0].id) },[adViewMode,adAircraftViewId,aircraftList]);



 const filteredMatrix:MatrixRow[]=useMemo(()=>{

  const q=query.trim().toLowerCase();

  let rows=[...matrix];

  if(sortBy==='deadline')rows.sort((a,b)=>{const da=a.directive.data.deadline||'9999-12-31',db=b.directive.data.deadline||'9999-12-31';return da<db?-1:da>db?1:0});

  else if(sortBy==='subject')rows.sort((a,b)=>a.directive.data.subject.localeCompare(b.directive.data.subject,'ar'));

  else rows.sort((a,b)=>a.directive.data.directiveNumber.localeCompare(b.directive.data.directiveNumber,'en'));

  if(typeFilter!=='all')rows=rows.filter(r=>r.directive.data.directiveType===typeFilter);
 if(authorityFilter!=='all')rows=rows.filter(r=>(r.directive.data.authority||'')===authorityFilter);

  if(q)rows=rows.filter(r=>[r.directive.data.directiveNumber,r.directive.data.subject,r.directive.data.authority||'',r.directive.data.supersedesNumber||''].some(v=>v.toLowerCase().includes(q)));

  if(stateFilter!=='all')rows=rows.filter(r=>r.aircraft.some(cell=>{

   const status=cell.compliance?.status||'';

   const f=cell.forecast||{};

   if(stateFilter==='overdue')return status==='overdue'||f.dueState==='overdue';

   if(stateFilter==='due_soon')return status!=='overdue'&&f.dueState==='due_soon';

   if(stateFilter==='pending')return status===''||status==='pending';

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
 const hasActiveFilters=query.trim()!==''||typeFilter!=='all'||stateFilter!=='all'||scopeFilter!=='all'||aircraftFilter!=='all'||authorityFilter!=='all'||sortBy!=='deadline';
 const aircraftAdRows=useMemo(()=>{
  if(adViewMode!=='aircraft'||!adAircraftViewId) return [];
  const out: {row:MatrixRow; cell:any}[]=[];
  for(const row of filteredMatrix){
   const cell=row.aircraft.find(c=>c.aircraft.id===adAircraftViewId);
   if(cell && cell.scope?.applicable!==false) out.push({row,cell});
  }
  return out;
 },[adViewMode,adAircraftViewId,filteredMatrix]);

 // 0.73.x — قائمة إجراءات: توجيهات مستحقة/متأخرة (overdue/due_soon) تتطلب إجراءً.
 const actionQueue=useMemo(()=>{
  const items:{row:MatrixRow;cell:any;due:string}[]=[];
  for(const row of matrix){
   for(const cell of row.aircraft){
    if(cell.scope?.applicable===false)continue;
    const status=cell.compliance?.status||'';
    const due=cell.forecast?.dueState||'';
    if(status==='overdue'||due==='overdue'||due==='due_soon'){
     items.push({row,cell,due:due||status});
    }
   }
  }
  items.sort((a,b)=>{
   const ra=a.due==='overdue'?0:1,rb=b.due==='overdue'?0:1;
   if(ra!==rb)return ra-rb;
   const da=a.cell.forecast?.nextDueDate||a.cell.compliance?.dueDate||'9999-12-31';
   const db=b.cell.forecast?.nextDueDate||b.cell.compliance?.dueDate||'9999-12-31';
   return da<db?-1:da>db?1:0;
  });
  return items.slice(0,10);
 },[matrix]);





 async function save(e:FormEvent){const lang=currentLang();

  e.preventDefault();setBusy(true);setModalError('');

  try{

   if(!modal!.id&&!adFile){setModalError(t(lang,"pc9bd60d2","أرفق ملف المستند المصدر (PDF/JPG/PNG، حد أقصى 10 ميجابايت)"));return}

   // 0.56.0 — باب «بُعد واحد على الأقل»: التوجيه التكراري يلزم فاصلاً واحداً على الأقل

   // (أيام / ساعات / دورات) بنفس قاعدة الخادم — الحقول الثلاثة اختيارية individually.

   if(modal!.recurring&&!modal!.recurringIntervalDays.trim()&&!modal!.recurringIntervalHours.trim()&&!modal!.recurringIntervalCycles.trim()){

    setModalError(t(lang,"p54e9e163","التوجيه التكراري يحتاج بُعد تكرار واحداً على الأقل (أيام / ساعات / دورات)"));return

   }

   // 0.57.0 — الجهة المصدرة إلزامية بنمط الأنظمة العالمية (AMOS/TRAX): اختيار من قائمة تهيئة النظام

   if(!modal!.authority.trim()){setModalError(t(lang,"p9d3af4d8","الجهة المصدرة مطلوبة — اخترها من قائمة الجهات المعتمدة في تهيئة النظام"));return}

   // 0.57.0 — «كل الأسطول» صريحاً: إما الخيار أو طراز واحد على الأقل من قائمة الأسطول العامل

   if(!modal!.wholeFleet&&!modal!.applicableModels.length){setModalError(t(lang,"p7919d31c","اختر «كل الأسطول» أو طرازاً واحداً على الأقل من القائمة"));return}

   // 0.60.0 — مجال MSN: الحدّان معاً أو لا شيء، والبداية لا تتجاوز النهاية (نفس قاعدة الخادم)

   const msnFrom=modal!.msnFrom.trim(),msnTo=modal!.msnTo.trim();

   if((!!msnFrom)!==(!!msnTo)){setModalError(t(lang,"p8a1b372f","مجال MSN يحتاج الحدّين معاً (من/إلى)"));return}

   if(msnFrom&&Number(msnFrom)>Number(msnTo)){setModalError(t(lang,"p6c4e3cb6","بداية مجال MSN يجب ألا تتجاوز نهايته"));return}

   // 0.73.0 — grace period: each unit is optional, the source is mandatory when any unit is set
   // (same rule as the server), and the array is written only when at least one unit is used.
   const graceSource=modal!.graceSource.trim();
   const gracePeriod=[['days',modal!.graceDays.trim()],['hours',modal!.graceHours.trim()],['cycles',modal!.graceCycles.trim()]]
    .filter(([,v])=>v!=='')
    .map(([unit,v])=>({value:Number(v),unit,source:graceSource}));
   if(gracePeriod.length&&graceSource.length<3){setModalError(t(lang,"ad.graceSourceRequired","مصدر فترة السماح مطلوب (3-500 حرف)"));return}
   if(gracePeriod.some(g=>!Number.isFinite(g.value)||g.value<0)){setModalError(t(lang,"ad.graceInvalid","قيمة فترة السماح غير صالحة"));return}
   const data:DirectiveData={

    directiveNumber:modal!.directiveNumber,

    directiveType:modal!.directiveType,

    issueDate:modal!.issueDate,

    deadline:modal!.deadline,

    subject:modal!.subject,

    applicableModels:modal!.wholeFleet?[]:[...modal!.applicableModels],

    ...(modal!.wholeFleet||!modal!.applicableModelRefs.length?{}:{applicableModelRefs:[...modal!.applicableModelRefs]}),

    complianceMethod:modal!.complianceMethod,

    sourceReference:adFile?adFile.name:(modal!.sourceReference||''),

    authority:modal!.authority,revision:modal!.revision,complianceCategory:modal!.complianceCategory,

    effectiveDate:modal!.effectiveDate,

    unsafeCondition:modal!.unsafeCondition,

    affectedComponents:modal!.affectedComponents,

    partNumbers:modal!.partNumbers,

    serialNumbers:modal!.serialNumbers,

    serviceBulletinRef:modal!.serviceBulletinRef,

    complianceRequirements:modal!.complianceRequirements,

    initialComplianceDays:modal!.initialComplianceDays,

    initialComplianceHours:modal!.initialComplianceHours,

    initialComplianceCycles:modal!.initialComplianceCycles,

    initialComplianceDate:modal!.initialComplianceDate,

    initialComplianceBasis:modal!.initialComplianceBasis,

    amoc:modal!.amoc,

    adCategory:modal!.adCategory,

    mandatoryLevel:modal!.mandatoryLevel,

    mandatoryBasis:modal!.mandatoryBasis,

    applicabilityScope:modal!.applicabilityScope,

    dueEvaluationMethod:modal!.dueEvaluationMethod,

    dueEvaluationMethodSource:modal!.dueEvaluationMethodSource,

    dueEvaluationMethodConfirmed:modal!.dueEvaluationMethodConfirmed,

    applicabilityDetails:modal!.applicabilityDetails,

    applicabilityUnverified:!!modal!.applicabilityUnverified,

    effectivityReference:modal!.effectivityReference,

    terminatingAction:modal!.terminatingAction,

    relationshipType:modal!.relationshipType,

    revisesId:modal!.revisesId,

    revisionDate:modal!.revisionDate,

    revisionImpact:modal!.revisionImpact,

    applicableComponentTypes:modal!.applicableComponentTypes?String(modal!.applicableComponentTypes).split(',').map((s:string)=>s.trim()).filter(Boolean):[],

    applicablePartNumbers:modal!.applicablePartNumbers?String(modal!.applicablePartNumbers).split(',').map((s:string)=>s.trim()).filter(Boolean):[],

    applicableSerialNumbers:modal!.applicableSerialNumbers?String(modal!.applicableSerialNumbers).split(',').map((s:string)=>s.trim()).filter(Boolean):[],
    applicableTails:modal!.applicableTails?String(modal!.applicableTails).split(',').map((s:string)=>s.trim()).filter(Boolean):[],
    applicableConfigurations:modal!.applicableConfigurations?String(modal!.applicableConfigurations).split(',').map((s:string)=>s.trim()).filter(Boolean):[],

    recurring:modal!.recurring,

    recurringIntervalDays:modal!.recurring?Number(modal!.recurringIntervalDays||0):0,

    recurringIntervalHours:modal!.recurring?Number(modal!.recurringIntervalHours||0):0,

    recurringIntervalCycles:modal!.recurring?Number(modal!.recurringIntervalCycles||0):0,

    supersedesNumber:modal!.supersedesNumber,

    supersedesId:modal!.supersedesId,

    ...(msnFrom?{msnFrom:Number(msnFrom),msnTo:Number(msnTo)}:{}),

    ...(modal!.fileVersionId&&!adFile?{fileVersionId:modal!.fileVersionId,file:modal!.file||null}:{}),

    ...(gracePeriod.length?{gracePeriod}:{}),

   };

   const meta:{data:DirectiveData;state:string;id?:string;etag?:string}={data,state:modal!.state};

   if(modal!.id){meta.id=modal!.id;meta.etag=modal!.etag||''}

   // 0.55.0 — الحفظ يرسل FormData عند وجود مستند بدل JSON حتى ينتقل الملف بأمان؛ مسار JSON القديم يبقى للتوافق (تعديل توجيه قديم بلا ملف)

   const r=await apiFetch('/api/airworthiness-directives',adFile?{method:'POST',body:(()=>{const fd=new FormData();fd.append('payload',JSON.stringify(meta));fd.append('file',adFile,adFile.name);return fd})()}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(meta)});

   const j=await r.json() as {error?:string};

   if(!r.ok)throw Error(j.error||t(lang,"pec1344c1","تعذر حفظ التوجيه"));

   setModal(null);setAdFile(null);

   await load();await onChanged();

   setToast(modal!.id?t(lang,"p3954506b","تم تحديث التوجيه"):t(lang,"p18dcc109","تم حفظ التوجيه"));setTimeout(()=>setToast(''),3000);

  }catch(e){setModalError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}

 }



 async function postCompliance(payload:CompliancePayload){const lang=currentLang();

  setBusy(true);setError('');setModalError('');

  try{

   const url=payload?.action?'/api/airworthiness-directives/compliance/workflow':'/api/airworthiness-directives/compliance';
   const r=await apiFetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,lang:currentLang()})});

   const j=await r.json() as {error?:string};

   if(!r.ok)throw Error(j.error||t(lang,"p2bacb425","تعذر حفظ حالة الامتثال"));

   setComplianceModal(null);await load();await onChanged();

   setToast(t(lang,"p4733d86d","تم تحديث حالة الامتثال"));setTimeout(()=>setToast(''),2000);

   return true;

  }catch(e){

   const msg=e instanceof Error?e.message:String(e);

   if(complianceModal)setModalError(msg);else setError(msg);

   return false;

  }finally{setBusy(false)}

 }



 function complianceAction(action:string){if(!complianceModal)return;const reason=String(complianceModal.rejectionReason||'').trim();
  if(busy)return;
  if(action==='return'&&reason.length<5){setModalError(t(lang,"ad.wfReturnReason","سبب الإعادة (5 أحرف على الأقل)"));return}
  void postCompliance({directiveId:complianceModal.directiveId,aircraftId:complianceModal.aircraftId,action,id:complianceModal.id,...(action==='return'?{rejectionReason:reason}:{})});
 }



 async function generateWorkOrder(directiveId:string,aircraftId:string){
  const lang=currentLang();
  if(busy)return null;
  setBusy(true);setError('');setModalError('');
  try{
   const r=await apiFetch('/api/airworthiness-directives/compliance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'create-work-order',directiveId,aircraftId})});
   const j=await r.json() as {error?:string;workOrderReference?:string;workOrderId?:string;complianceId?:string;complianceState?:string;reused?:boolean};
   if(!r.ok)throw Error(j.error||t(lang,"ad.workOrderError","تعذر توليد أمر العمل"));
   await load();await loadPlanningPackages();await onChanged();
   const ref=String(j.workOrderReference||'');
   setToast(j.reused?t(lang,"ad.workOrderExists","أمر العمل {a} موجود مسبقاً وتم ربطه",{a:ref}):t(lang,"ad.workOrderGenerated","تم توليد أمر العمل {a}",{a:ref}));
   setTimeout(()=>setToast(''),2500);
   setComplianceModal(cur=>cur&&cur.directiveId===directiveId&&cur.aircraftId===aircraftId?{...cur,id:j.complianceId||cur.id||'',state:j.complianceState||cur.state,workOrderId:j.workOrderId||'',workOrderReference:ref}:cur);
   return j;
  }catch(e){
   const msg=e instanceof Error?e.message:String(e);
   setError(msg);if(complianceModal)setModalError(msg);setToast(msg);setTimeout(()=>setToast(''),3500);
   return null;
  }finally{setBusy(false)}
 }

 function openComplianceModal(row:MatrixRow,cell:MatrixAircraftCell,overrideStatus?:string){

  const d=row.directive.data;

  const comp=cell.compliance;

  setModalError('');setComplianceFieldErrors({});

  setComplianceModal({

   id:comp?.id||'',

   directiveId:row.directive.id,

   directiveNumber:d.directiveNumber,

   aircraftId:cell.aircraft.id,

   aircraftName:cell.aircraft.data?.name||cell.aircraft.id,

   status:overrideStatus||comp?.status||'not_applicable',

   applicability:comp?.applicability||'applicable',methodOptions:complianceMethodOptions(d),

   applicabilityReason:comp?.applicabilityReason||'',

   state:comp?.state||'',

   rejectionReason:'',

   complianceDate:comp?.complianceDate||'',

   complianceReference:comp?.complianceReference||'',

   workOrderReference:comp?.workOrderReference||'',
   workOrderId:comp?.workOrderId||'',
   requiredPartNumber:comp?.requiredPartNumber||'',
   crsReference:comp?.crsReference||'',

   verifiedBy:comp?.verifiedBy||'',

   complianceMethodUsed:comp?.complianceMethodUsed||'',

   evidenceVersionId:comp?.evidenceVersionId||'',

   evidenceVersionIds:Array.isArray(comp?.evidenceVersionIds)?comp.evidenceVersionIds:[],

   accomplishedParts:Array.isArray(comp?.accomplishedParts)?comp.accomplishedParts:[],

   plannedDate:comp?.plannedDate||'',

   dueDate:comp?.dueDate||'',

   autoPlanDates:!(comp?.plannedDate||comp?.dueDate),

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

  void loadAuthorities();void loadModelCatalog();

  setModal({

   id:row.directive.id,etag:row.directive.etag||'',state:row.directive.state||'active',

   directiveNumber:d.directiveNumber,directiveType:d.directiveType,issueDate:d.issueDate,effectiveDate:d.effectiveDate||'',deadline:d.deadline||'',subject:d.subject,

   authority:d.authority||'',revision:d.revision||'',complianceCategory:d.complianceCategory||'',

   applicableModels:[...(d.applicableModels||[])],

   applicableModelRefs:[...(d.applicableModelRefs||[])],

   wholeFleet:(d.applicableModels||[]).length===0,

   recurring:d.recurring===true,recurringIntervalDays:d.recurringIntervalDays!=null?String(d.recurringIntervalDays):'',recurringIntervalHours:d.recurringIntervalHours!=null?String(d.recurringIntervalHours):'',recurringIntervalCycles:d.recurringIntervalCycles!=null?String(d.recurringIntervalCycles):'',

   supersedesNumber:d.supersedesNumber||'',supersedesId:d.supersedesId||'',supersedesExternal:!!(d.supersedesNumber&&!d.supersedesId),msnFrom:d.msnFrom!=null?String(d.msnFrom):'',msnTo:d.msnTo!=null?String(d.msnTo):'',sourceReference:d.sourceReference||'',fileVersionId:d.fileVersionId||'',file:d.file||null,

   complianceMethod:d.complianceMethod||'',

   unsafeCondition:d.unsafeCondition||'',affectedComponents:d.affectedComponents||'',partNumbers:d.partNumbers||'',serialNumbers:d.serialNumbers||'',serviceBulletinRef:d.serviceBulletinRef||'',complianceRequirements:d.complianceRequirements||'',initialComplianceDays:d.initialComplianceDays!=null?String(d.initialComplianceDays):'',initialComplianceHours:d.initialComplianceHours!=null?String(d.initialComplianceHours):'',initialComplianceCycles:d.initialComplianceCycles!=null?String(d.initialComplianceCycles):'',initialComplianceDate:d.initialComplianceDate||'',initialComplianceBasis:d.initialComplianceBasis||'',amoc:d.amoc||'',adCategory:d.adCategory||'',mandatoryLevel:d.mandatoryLevel||'',mandatoryBasis:d.mandatoryBasis||'',applicabilityScope:d.applicabilityScope||'aircraft',dueEvaluationMethod:d.dueEvaluationMethod||'',dueEvaluationMethodSource:d.dueEvaluationMethodSource||'',dueEvaluationMethodConfirmed:!!d.dueEvaluationMethodConfirmed,applicabilityDetails:d.applicabilityDetails||'',applicabilityUnverified:!!d.applicabilityUnverified,effectivityReference:d.effectivityReference||'',terminatingAction:d.terminatingAction||'',relationshipType:d.relationshipType||'',revisesId:d.revisesId||'',revisionDate:d.revisionDate||'',revisionImpact:d.revisionImpact||'',applicableComponentTypes:(d.applicableComponentTypes||[]).join(','),applicablePartNumbers:(d.applicablePartNumbers||[]).join(','),applicableSerialNumbers:(d.applicableSerialNumbers||[]).join(','),applicableTails:(d.applicableTails||[]).join(','),applicableConfigurations:(d.applicableConfigurations||[]).join(','),...graceModalFields(d.gracePeriod),

  });

 }



 function openCopyModal(row:MatrixRow){

  const d=row.directive.data;

  setModalError('');setAdFile(null);setAdDrag(false);

  void loadAuthorities();void loadModelCatalog();

  const rev=d.revision||'';

  let nextRev=rev;

  if(rev){const m=rev.match(/(\d+)/);if(m)nextRev=rev.replace(/(\d+)/,String(Number(m[1])+1));else nextRev=rev+'2'}else nextRev='R1';

  const ivDays=d.recurringIntervalDays!=null?String(d.recurringIntervalDays):'';

  const ivHours=d.recurringIntervalHours!=null?String(d.recurringIntervalHours):'';

  const ivCycles=d.recurringIntervalCycles!=null?String(d.recurringIntervalCycles):'';

  setModal({

   id:'',etag:'',state:'active',

   directiveNumber:d.directiveNumber,directiveType:d.directiveType,issueDate:d.issueDate||'',effectiveDate:d.effectiveDate||'',deadline:d.deadline||'',subject:d.subject,

   authority:d.authority||'',revision:nextRev,complianceCategory:d.complianceCategory||'',

   applicableModels:[...(d.applicableModels||[])],

   applicableModelRefs:[...(d.applicableModelRefs||[])],

   wholeFleet:(d.applicableModels||[]).length===0,

   recurring:d.recurring===true,recurringIntervalDays:ivDays,recurringIntervalHours:ivHours,recurringIntervalCycles:ivCycles,

   supersedesNumber:d.directiveNumber,supersedesId:row.directive.id,supersedesExternal:false,

   msnFrom:d.msnFrom!=null?String(d.msnFrom):'',msnTo:d.msnTo!=null?String(d.msnTo):'',

   sourceReference:d.sourceReference||'',fileVersionId:'',file:null,

   complianceMethod:d.complianceMethod||'',

   unsafeCondition:d.unsafeCondition||'',affectedComponents:d.affectedComponents||'',partNumbers:d.partNumbers||'',serialNumbers:d.serialNumbers||'',serviceBulletinRef:d.serviceBulletinRef||'',complianceRequirements:d.complianceRequirements||'',initialComplianceDays:d.initialComplianceDays!=null?String(d.initialComplianceDays):'',initialComplianceHours:d.initialComplianceHours!=null?String(d.initialComplianceHours):'',initialComplianceCycles:d.initialComplianceCycles!=null?String(d.initialComplianceCycles):'',initialComplianceDate:d.initialComplianceDate||'',initialComplianceBasis:d.initialComplianceBasis||'',amoc:d.amoc||'',adCategory:d.adCategory||'',mandatoryLevel:d.mandatoryLevel||'',mandatoryBasis:d.mandatoryBasis||'',applicabilityScope:d.applicabilityScope||'aircraft',dueEvaluationMethod:d.dueEvaluationMethod||'',dueEvaluationMethodSource:d.dueEvaluationMethodSource||'',dueEvaluationMethodConfirmed:!!d.dueEvaluationMethodConfirmed,applicabilityDetails:d.applicabilityDetails||'',applicabilityUnverified:!!d.applicabilityUnverified,effectivityReference:d.effectivityReference||'',terminatingAction:d.terminatingAction||'',relationshipType:d.relationshipType||'',revisesId:d.revisesId||'',revisionDate:d.revisionDate||'',revisionImpact:d.revisionImpact||'',applicableComponentTypes:(d.applicableComponentTypes||[]).join(','),applicablePartNumbers:(d.applicablePartNumbers||[]).join(','),applicableSerialNumbers:(d.applicableSerialNumbers||[]).join(','),applicableTails:(d.applicableTails||[]).join(','),applicableConfigurations:(d.applicableConfigurations||[]).join(','),...graceModalFields(d.gracePeriod),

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

  await postCompliance({

   directiveId:row.directive.id,

   aircraftId:cell.aircraft.id,

   applicability:cell.compliance?.applicability,applicabilityReason:cell.compliance?.applicabilityReason||'',status:newStatus,

   complianceDate:cell.compliance?.complianceDate||'',

   complianceReference:cell.compliance?.complianceReference||'',

   workOrderReference:cell.compliance?.workOrderReference||'',
   workOrderId:cell.compliance?.workOrderId||'',
   requiredPartNumber:cell.compliance?.requiredPartNumber||'',

   crsReference:cell.compliance?.crsReference||'',

   verifiedBy:cell.compliance?.verifiedBy||'',

   complianceMethodUsed:cell.compliance?.complianceMethodUsed||'',

   evidenceVersionId:cell.compliance?.evidenceVersionId||'',

   evidenceVersionIds:Array.isArray(cell.compliance?.evidenceVersionIds)?cell.compliance.evidenceVersionIds:[],

   accomplishedParts:Array.isArray(cell.compliance?.accomplishedParts)?cell.compliance.accomplishedParts:[],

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

  if(complianceModal.applicability==='not_applicable' && !complianceModal.applicabilityReason.trim()){

   setComplianceFieldErrors({});setModalError(t(lang,"ad.applicabilityReasonRequired","مبرر عدم الانطباق مطلوب عند اختيار «غير منطبق»"));return;

  }

  if(complianceModal.applicability==='unverified' && !complianceModal.applicabilityReason.trim()){

   setComplianceFieldErrors({});setModalError(t(lang,"ad.unverifiedReasonRequired","مبرر عدم التحقق مطلوب عند اختيار «غير متحقق»"));return;

  }

  const fieldErrors:{date?:string;reference?:string}={};

  if(complianceModal.status==='compliant'){

   const date=String(complianceModal.complianceDate||'').trim();

   if(!date)fieldErrors.date=t(lang,"ad.complianceDateRequired","تاريخ الامتثال مطلوب عند حالة «ممتثل»");

   else if(!isValidComplianceDate(date))fieldErrors.date=t(lang,"ad.complianceDateInvalid","تاريخ الامتثال غير صالح");

   if(!String(complianceModal.complianceReference||'').trim())fieldErrors.reference=t(lang,"ad.complianceReferenceRequired","مرجع الامتثال مطلوب عند حالة «ممتثل»");

  }

  if(fieldErrors.date||fieldErrors.reference){

   setModalError('');setComplianceFieldErrors(fieldErrors);

   if(fieldErrors.date)complianceDateRef.current?.focus();else complianceReferenceRef.current?.focus();

   return;

  }

  setComplianceFieldErrors({});



  await postCompliance({

   directiveId:complianceModal.directiveId,

   aircraftId:complianceModal.aircraftId,

   applicability:complianceModal.applicability,

   applicabilityReason:complianceModal.applicabilityReason,

   status:complianceModal.status,

   complianceDate:complianceModal.complianceDate,

   complianceReference:complianceModal.complianceReference,

   workOrderReference:complianceModal.workOrderReference,
   workOrderId:complianceModal.workOrderId,
   requiredPartNumber:complianceModal.requiredPartNumber,
   crsReference:complianceModal.crsReference,

   verifiedBy:complianceModal.verifiedBy,

   complianceMethodUsed:complianceModal.complianceMethodUsed,

   evidenceVersionId:complianceModal.evidenceVersionIds?.[0]||complianceModal.evidenceVersionId||'',

   evidenceVersionIds:complianceModal.evidenceVersionIds||[],

   accomplishedParts:complianceModal.accomplishedParts||[],

   plannedDate:complianceModal.plannedDate,

   dueDate:complianceModal.dueDate,

   autoPlan:complianceModal.autoPlanDates===true,

   notes:complianceModal.notes,

   complianceHours:complianceModal.complianceHours,

   complianceCycles:complianceModal.complianceCycles,

  });

 }



 async function restoreDirective(d:{id:string;etag?:string;data:DirectiveData}){const lang=currentLang();

  setBusy(true);setError('');

  try{

   const r=await apiFetch('/api/airworthiness-directives',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:d.id,etag:d.etag||'',state:'active',data:d.data})});

   const j=await r.json() as {error?:string};

   if(!r.ok)throw Error(j.error||t(lang,"p0f421575","تعذر إعادة تفعيل التوجيه"));

   await load();await onChanged();

   setToast(t(lang,"pe7a5d05b","أُعيد التوجيه إلى ساري"));setTimeout(()=>setToast(''),2000);

  }catch(e){setError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}

 }





 async function importPackageFile(file:File){const lang=currentLang();

  if(busy||!file)return;

  setBusy(true);setImportError('');setCsvPreview(null);setPdfDraft(null);setPdfFileName('');setPdfReviewed(false);

  try{

   if(pkgFormat==='pdf'){

    const draft=await parseAdPdfFile(file);

    setPdfDraft(draft);setPdfFileName(file.name);

    return;

   }

   const text=await packageFileToCsv(file,pkgFormat);

   setCsvText(text);

   await csvImport('csv-preview',text);

  }catch(e){setCsvText('');setImportError(tr(lang,e instanceof Error?e.message:String(e)))}finally{setBusy(false)}

 }

 function resetPackage(){setCsvText('');setCsvPreview(null);setPdfDraft(null);setPdfFileName('');setPdfReviewed(false);setImportError('');if(pkgFileRef.current)pkgFileRef.current.value=''}

 async function importPdfDraft(){const lang=currentLang();

  if(busy||!pdfDraft)return;
  if(pdfDraft.applicabilityStatus==='unverified'&&!pdfReviewed)return;
  setBusy(true);setImportError('');
  try{
   const publication={authority:pdfDraft.authority,directiveNumber:pdfDraft.directiveNumber,directiveType:pdfDraft.directiveType,revision:pdfDraft.revision,issueDate:pdfDraft.issueDate,effectiveDate:pdfDraft.effectiveDate,subject:pdfDraft.subject,complianceMethod:pdfDraft.complianceMethod,sourceReference:pdfDraft.sourceReference,publishedAt:pdfDraft.publishedAt,applicabilityDetails:pdfDraft.applicabilityDetails||undefined,applicableModels:pdfDraft.applicableModels.length?pdfDraft.applicableModels:undefined,applicabilityUnverified:pdfDraft.applicabilityStatus==='unverified'?true:undefined};

   const r=await apiFetch('/api/airworthiness-directives/publications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'manual-import',publication,providerId:selectedProvider?.id})});

   const j=await r.json() as {error?:string;imported?:unknown[];skipped?:{reason?:string}[];failed?:{error?:string}[]};

   if(!r.ok)throw Error(j.error||t(lang,"adPdf.failed","تعذر استيراد منشور AD من ملف PDF"));

   if((j.skipped||[]).length&&!(j.imported||[]).length){setImportError(t(lang,"adPdf.duplicate","رقم التوجيه مسجل مسبقًا؛ لم يُستورد."));return}

   if((j.failed||[]).length)throw Error((j.failed||[])[0]?.error||t(lang,"adPdf.failed","تعذر استيراد منشور AD من ملف PDF"));

   setPdfDraft(null);setPdfFileName('');setPdfReviewed(false);
   await load();await onChanged();

   setToast(t(lang,"adPdf.imported","أُضيف منشور AD بلا التزامات امتثال"));setTimeout(()=>setToast(''),2500);

  }catch(e){setImportError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}

 }

 // 0.72.x — جلب منشور واحد من رابط HTTPS مباشر (JSON) ثم معاينته أمام الأسطول.

 // 0.72.x — جلب منشور واحد من رابط HTTPS مباشر (JSON) ثم معاينته أمام الأسطول.

 async function csvImport(action:'csv-preview'|'csv-import',textArg?:string){const lang=currentLang();

  setBusy(true);setImportError('');

  try{

   const r=await apiFetch('/api/airworthiness-directives/publications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,csv:textArg??csvText,providerId:selectedProvider?.id})});

   const j=await r.json() as {error?:string;items?:{ok:boolean;row:number;directiveNumber?:string;error?:string;duplicate?:{id:string}|null;match?:{counts:{applicable:number;notApplicable:number;unverified:number}}}[];counts?:{total:number;valid:number;invalid:number;duplicates:number;new:number};imported?:unknown[];skipped?:unknown[];failed?:unknown[]};

   if(!r.ok)throw Error(j.error||t(lang,"adCsv.failed","تعذرت معالجة ملف CSV"));

   if(action==='csv-preview'){setCsvPreview({items:j.items||[],counts:j.counts||{total:0,valid:0,invalid:0,duplicates:0,new:0}});return}

   setCsvText('');setCsvPreview(null);

   await load();await onChanged();

   setToast(t(lang,"adCsv.imported","استُوردت {a} منشورًا وتخطّي {b} مكررًا وفشل {c}",{a:(j.imported||[]).length,b:(j.skipped||[]).length,c:(j.failed||[]).length}));setTimeout(()=>setToast(''),2500);

  }catch(e){setImportError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}

 }

 async function pullFeed(mode:'preview'|'import',urlArg?:string,format:'json'|'csv'='json'){const lang=currentLang();

  setBusy(true);setImportError('');

  try{

   if(mode==='preview'){

    const url=(urlArg??(selectedProvider?.url||'')).trim();

    if(!url)throw Error(t(lang,"adFeed.url","رابط موجز المنشورات (JSON)"));

    const r=await apiFetch('/api/airworthiness-directives/publications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'pull-preview',feedUrl:url,format})});

    const j=await r.json() as FeedPreview&{error?:string};

    if(!r.ok)throw Error(j.error||t(lang,"adFeed.failed","تعذر قراءة الموجز"));

    setFeedPreview(j);

    setToast(t(lang,"adFeed.pulled","تم فحص الموجز"));setTimeout(()=>setToast(''),1500);

    return;

   }

   const publications=(feedPreview?.items||[]).filter(i=>i.ok&&!i.duplicate).map(i=>i.directive).filter(Boolean);

   if(!publications.length)return;

   const batchSize=50;
   const imported:unknown[]=[];const skipped:unknown[]=[];const failed:unknown[]=[];
   for(let i=0;i<publications.length;i+=batchSize){
     const batch=publications.slice(i,i+batchSize);
     const r=await apiFetch('/api/airworthiness-directives/publications',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'pull-import',publications:batch,providerId:selectedProvider?.id})});
     const j=await r.json() as {error?:string;imported?:unknown[];skipped?:unknown[];failed?:unknown[]};
     if(!r.ok)throw Error(j.error||t(lang,"adFeed.failed","تعذر قراءة الموجز"));
     imported.push(...(j.imported||[]));
     skipped.push(...(j.skipped||[]));
     failed.push(...(j.failed||[]));
   }

   setFeedPreview(null);setImportOpen(false);

   await load();await onChanged();void loadProviders();

   setToast(t(lang,"adFeed.imported","أُدرج {a} منشورًا؛ تُخطّي {b} مكررًا؛ فشل {c}.",{a:imported.length,b:skipped.length,c:failed.length}));setTimeout(()=>setToast(''),3000);

  }catch(e){setImportError(e instanceof Error?e.message:String(e))}finally{setBusy(false)}

 }



 const types=view?.types||[];

 const states=view?.states||[];

 const directiveStates=adDirectiveStates;

 const categories=adComplianceCategories;

 // 0.69.x — خيارات الطرازات = طرازات الكتالوج المُدار + طرازات الأسطول العامل،

 // بلا تكرار وبالاسم. اختيار طراز موجود في الكتالوج يحفظ مرجع هويته.

 const modelChoices=useMemo(()=>{

  const byName=new Map<string,{name:string;refId?:string}>();

  for(const item of modelCatalog)if(!byName.has(item.name))byName.set(item.name,{name:item.name,refId:item.id});

  for(const p of aircraftList){const name=String(p.model||'').trim();if(name&&!byName.has(name))byName.set(name,{name})}

  return [...byName.values()].sort((a,b)=>a.name.localeCompare(b.name,'en'));

 },[modelCatalog,aircraftList]);

 function toggleModel(name:string,refId:string|undefined,checked:boolean){

  setModal(cur=>{

   if(!cur)return cur;

   const applicableModels=checked?[...cur.applicableModels.filter(m=>m!==name),name]:cur.applicableModels.filter(m=>m!==name);

   const applicableModelRefs=cur.applicableModelRefs.filter(r=>r.name!==name);

   if(checked&&refId)applicableModelRefs.push({id:refId,name});

   return {...cur,applicableModels,applicableModelRefs};

  });

 }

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

  const directive={data:{applicableModels:modal.wholeFleet?[]:modal.applicableModels,...(!modal.wholeFleet&&modal.applicableModelRefs.length?{applicableModelRefs:modal.applicableModelRefs}:{}),...(from&&to?{msnFrom:Number(from),msnTo:Number(to)}:{})}};

  const rows=aircraftList.map(p=>({name:p.name||p.id,verdict:adEffectivity(directive,p)}));

  return{inScope:rows.filter(r=>r.verdict.applicable).length,total:rows.length,outside:rows.filter(r=>!r.verdict.applicable),unverified:rows.filter(r=>r.verdict.unverified).length};

 },[aircraftList,modal]);

 // 0.60.0 — بطاقة الامتثال تعلن حكم الانطباق أيضًَا (خصوصًا MSN غير المسجل)

 const modalScope=useMemo(()=>{

  if(!complianceModal)return null;

  const d=allDirectives.find(x=>x.id===complianceModal.directiveId);

  if(!d)return null;

  const p=aircraftList.find(x=>x.id===complianceModal.aircraftId);

  const verdict=adEffectivity(d,p);

  return verdict.applicable&&!verdict.unverified?null:verdict;

 },[allDirectives,aircraftList,complianceModal]);



 return <div className="panel ad-screen"><div className="sectionhead ad-hero"><div className="ad-hero-text"><h2>{t(lang,"pa15c3f19","التوجيهات الإلزامية (AD/SB)")}</h2><p>{t(lang,"p36603af8","تتبّع امتثال كل طائرة للتوجيهات الإلزامية ولوائح الخدمة الإلزامية، مع التكرار والاستحقاق القادم ودورة حياة الإصدارات.")}</p></div>

 <div className="ad-hero-actions">

  {!!archived.length&&<button type="button" className="secondary" aria-expanded={showArchived} onClick={()=>setShowArchived(v=>!v)}>{showArchived?<ArchiveRestore size={15}/>:<Archive size={15}/>}{showArchived?t(lang,"p1336d641","إخفاء الأرشيف"):t(lang,"pefe785ad","الأرشيف (")+archived.length+')'}</button>}

  {can&&<button type="button" className="primary" onClick={()=>{setModalError('');setAdFile(null);setAdDrag(false);setModal(emptyDirective());void loadAuthorities();void loadModelCatalog()}}><Plus size={16}/> {t(lang,"p9e4af59c","إضافة توجيه")}</button>}
  {can&&<button type="button" className="secondary" disabled={busy} onClick={async()=>{if(busy)return;setBusy(true);try{const r=await apiFetch('/api/airworthiness-directives/compliance',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'backfillObligations'})});const j:any=await r.json();if(!r.ok)throw Error(j.error||t(lang,"ad.backfillError","تعذر إنشاء الالتزامات. أعد المحاولة."));setToast(t(lang,"ad.backfillDone","أُنشئت {a} التزامًا للطائرات المنطبقة",{a:String(j.inserted??0)}));await load()}catch(e:any){setToast(e.message||'')}finally{setBusy(false)}}}>{t(lang,"ad.backfillObligations","تعبئة الالتزامات الناقصة")}</button>}

 </div></div>

 {error&&<p className="error" role="alert">{error}</p>}<p className={toast?'notice':'sr-live'} role="status" aria-live="polite" aria-atomic="true">{toast}</p>

 {!view?<p role="status">{t(lang,"pd6eff703","جارٍ التحميل…")}</p>:<>

 <div className="ad-overview">
 <div className="stats ad-summary" aria-label={t(lang,"p4782ab85","ملخص امتثال التوجيهات")}>

  {[[t(lang,"p7517c667","إجمالي الخلايا"),summary.total,'blue'],[t(lang,"pd62df742","ممتثل"),summary.compliant,'green'],[t(lang,"p6fcdf0ed","قيد التنفيذ"),summary.inProgress,'blue'],[t(lang,"pb8556a0b","متجاوز الموعد"),summary.overdue,'red'],[t(lang,"pd101e4a1","قريب الاستحقاق"),summary.dueSoon,'amber'],[t(lang,"p1001325d","غير منطبق"),summary.notApplicable,'gray'],[t(lang,"p49e5a47f","بانتظار التصنيف"),summary.pending,'gray'],[t(lang,"pb55f394f","خارج النطاق"),outOfScope,'gray'],[t(lang,"ad.needsManualReview","يتطلب تحققًا يدويًا"),unverifiedScope,'amber']].map(([l,v,c])=><div className="stat" key={l as string}><div>{l as string}<span className={'statdot '+(c as string)}/></div><strong>{String(v).padStart(2,'0')}</strong></div>)}

 </div>

 <div className="stats ad-horizon" aria-label={t(lang,"p205134a2","أفق الاستحقاق القادم")}><p className="ad-horizon-title">{t(lang,"p205134a2","أفق الاستحقاق القادم")}</p>

  {[[t(lang,"p01f6ab58","خلال 30 يوماً"),horizon.d30],[t(lang,"pe5524ee8","خلال 60 يوماً"),horizon.d60],[t(lang,"p7717553e","خلال 90 يوماً"),horizon.d90]].map(([l,v])=><div className="stat" key={l as string}><div>{l as string}</div><strong>{String(v).padStart(2,'0')}</strong></div>)}

 </div>
 </div>

 {actionQueue.length>0&&<div className="ad-action-queue" style={{margin:'12px 0',padding:12,border:`1px solid ${COLORS.borderSubtle}`,borderRadius:8,background:COLORS.white}}>
  <p style={{margin:'0 0 8px',display:'flex',alignItems:'center',gap:6}}><strong>{t(lang,"ad.ui.actionQueue","قائمة الإجراءات")}</strong><span className="badge" style={{fontSize:10}}>{actionQueue.length}</span></p>
  <ul style={{margin:0,paddingInlineStart:18,fontSize:13}}>
   {actionQueue.map(({row,cell,due})=>{const d=row.directive.data;const name=cell.aircraft.data?.name||cell.aircraft.id;const next=cell.forecast?.nextDueDate||cell.compliance?.dueDate||'';return <li key={row.directive.id+'-'+cell.aircraft.id} style={{marginBottom:4,display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}>
    <span style={{color:due==='overdue'?COLORS.dangerStrong:COLORS.warningStrong,fontWeight:700,fontSize:11}}>{due==='overdue'?t(lang,"pb8556a0b","متجاوز الموعد"):t(lang,"pd101e4a1","قريب الاستحقاق")}</span>
    <strong className="mono" style={{fontSize:12}}>{d.directiveNumber}</strong>
    <span style={{fontSize:12}}>{d.subject}</span>
    <span style={{fontSize:11,color:COLORS.neutral}}>· {name}{next?' · '+next:''}</span>
    {cell.compliance?.workOrderId&&<a href="/?section=planning&tab=packages" target="_blank" rel="noreferrer" style={{fontSize:10,color:COLORS.info,fontStyle:'italic',textDecoration:'underline'}}>{t(lang,"ad.linkedWO","WO: ")+ (planningPackages.find(p=>p.id===cell.compliance?.workOrderId)?.code||cell.compliance?.workOrderReference||'')}</a>}
    {can&&!cell.compliance?.workOrderId&&<button type="button" className="secondary" disabled={busy} onClick={()=>void generateWorkOrder(row.directive.id,cell.aircraft.id)} style={{fontSize:10,padding:'2px 6px'}}>{t(lang,"ad.generateWorkOrderShort","أمر عمل")}</button>}
    {can&&<button type="button" className="iconbutton" onClick={()=>openComplianceModal(row,cell)} title={t(lang,"p56d18ea0","تسجيل تفاصيل الامتثال")} style={{padding:2}}><FileCheck2 size={14}/></button>}
   </li>})}
  </ul>
 </div>}

 <div className="toolbar ad-toolbar" aria-label={t(lang,"p942f89b1","تصفية التوجيهات")}>
  <div className="ad-search"><Search size={15} aria-hidden="true"/><input ref={searchRef} placeholder={t(lang,"pac05fbee","بحث برقم التوجيه أو الموضوع أو الجهة…")} aria-label={t(lang,"p96ae8ac0","بحث في التوجيهات")} value={query} onChange={e=>setQuery(e.target.value)}/></div>
 <div className="ad-filters">
  <select aria-label={t(lang,"p86d5cb88","تصفية الحالة")} value={stateFilter} onChange={e=>setStateFilter(e.target.value)}>
   <option value="all">{t(lang,"p8029f660","كل الحالات")}</option>
   <option value="compliant">{t(lang,"pd62df742","ممتثل")}</option><option value="partially_complied">{t(lang,"ad.partiallyComplied","ممتثل جزئياً")}</option><option value="in_progress">{t(lang,"p6fcdf0ed","قيد التنفيذ")}</option><option value="overdue">{t(lang,"pb8556a0b","متجاوز الموعد")}</option><option value="due_soon">{t(lang,"pd101e4a1","قريب الاستحقاق")}</option><option value="not_applicable">{t(lang,"p1001325d","غير منطبق")}</option><option value="pending">{t(lang,"p49e5a47f","بانتظار التصنيف")}</option>
  </select>
  <details className="ad-more-filters">
   <summary>{t(lang,"ad.moreFilters","مرشحات إضافية")}</summary>
   <div className="ad-more-grid">
    <select aria-label={t(lang,"p46da1089","تصفية النوع")} value={typeFilter} onChange={e=>setTypeFilter(e.target.value)}><option value="all">{t(lang,"pd7dbbe51","كل الأنواع")}</option>{types.map(ty=><option key={ty.id} value={ty.id}>{t(lang,ty.label)}</option>)}</select>
    <select aria-label={t(lang,'ad.filterAuthority','تصفية الجهة')} value={authorityFilter} onChange={e=>setAuthorityFilter(e.target.value)}><option value="all">{t(lang,'ad.allAuthorities','كل الجهات')}</option>{[...new Set(matrix.map(r=>r.directive.data.authority).filter(Boolean))].map((a:any)=><option key={a} value={a}>{a}</option>)}</select>
    <select aria-label={t(lang,"pcf89294e","تصفية الانطباق")} value={scopeFilter} onChange={e=>setScopeFilter(e.target.value)}><option value="all">{t(lang,"p11c05a3b","كل الانطباقات")}</option><option value="in">{t(lang,"p47f2fcbd","داخل النطاق")}</option><option value="out">{t(lang,"pb55f394f","خارج النطاق")}</option><option value="unverified">{t(lang,"ad.needsManualReview","يتطلب تحققًا يدويًا")}</option></select>
    <select aria-label={t(lang,"p32e472d0","تركيز على طائرة")} value={aircraftFilter} onChange={e=>{setAircraftFilter(e.target.value)}}><option value="all">{t(lang,"p57db368c","كل الطائرات")}</option>{aircraftList.map(p=><option key={p.id} value={p.id}>{p.name}{p.model?' · '+p.model:''}</option>)}</select>
    <select aria-label={t(lang,"p577a3c68","ترتيب")} value={sortBy} onChange={e=>setSortBy(e.target.value)}><option value="deadline">{t(lang,"pa09d61b1","الأقرب موعدًا")}</option><option value="number">{t(lang,"p5e4bae10","رقم التوجيه")}</option><option value="subject">{t(lang,"p9fa8e94a","الموضوع")}</option></select>
   </div>
  </details>
  {hasActiveFilters&&<button type="button" className="iconbutton ad-reset" onClick={()=>{setQuery('');setTypeFilter('all');setStateFilter('all');setScopeFilter('all');setAircraftFilter('all');setAuthorityFilter('all');setSortBy('deadline');requestAnimationFrame(()=>searchRef.current?.focus())}}><RotateCcw size={14} aria-hidden="true"/> {t(lang,"ad.ui.resetFilters","إعادة ضبط الفلاتر")}</button>}
  {can&&<button type="button" className="primary ad-import-open" onClick={()=>{setImportOpen(true);setFeedPreview(null);setImportError('');void loadProviders()}}><Upload size={15}/> {t(lang,"adImport.open","استيراد منشور AD")}</button>}
 {providers&&providers.some(p=>p.state)&&<span style={{fontSize:11,color:COLORS.muted,display:'inline-flex',alignItems:'center',gap:4}} title={t(lang,'ad.lastFeedRun','آخر سحب تلقائي')}>{t(lang,'ad.lastFeedRun','آخر سحب تلقائي')}: {providers.filter(p=>p.state).sort((a,b)=>String(b.state?.at||'').localeCompare(String(a.state?.at||'')))[0]?.state?.at?.slice(0,16).replace('T',' ')||'—'}{providers.some(p=>p.state?.status==='failed')&&<span style={{color:COLORS.dangerStrong,marginInlineStart:4}}>⚠</span>}</span>}
 </div>
 </div>

 <div className="ad-viewbar" role="toolbar" aria-label={t(lang,"ad.ui.viewMode","وضع العرض")}>
  <div className="ad-viewbar-group" role="group" aria-label={t(lang,"ad.ui.viewMode","وضع العرض")}>
   {[{id:'fleet',label:t(lang,"ad.ui.fleetView","عرض الأسطول"),Icon:Building2},{id:'aircraft',label:t(lang,"ad.ui.aircraftView","عرض طائرة"),Icon:Plane},{id:'matrix',label:t(lang,"ad.ui.matrixView","عرض المصفوفة"),Icon:LayoutGrid}].map(v=>{const Icon=v.Icon;return <button key={v.id} type="button" className={adViewMode===v.id?'primary':'secondary'} aria-pressed={adViewMode===v.id} onClick={()=>{setAdViewMode(v.id as 'fleet'|'aircraft'|'matrix'); if(v.id==='aircraft' && !adAircraftViewId && aircraftList.length) setAdAircraftViewId(aircraftList[0].id)}}><Icon size={14} aria-hidden="true"/>{v.label}</button>})}
  </div>
  {adViewMode==='aircraft'&&<select className="ad-viewbar-select" aria-label={t(lang,"p32e472d0","تركيز على طائرة")} value={adAircraftViewId} onChange={e=>setAdAircraftViewId(e.target.value)}><option value="">{t(lang,"p57db368c","كل الطائرات")}</option>{aircraftList.map(p=><option key={p.id} value={p.id}>{p.name}{p.model?' · '+p.model:''}</option>)}</select>}
 </div>
 <div className="ad-resultbar"><span role="status" aria-live="polite">{t(lang,"ad.ui.resultsCount","عرض {a} من {b} توجيه",{a:filteredMatrix.length,b:matrix.length})}</span><a className="ad-export" href="/api/airworthiness-directives/compliance?format=csv">{t(lang,"adCsv.exportMatrix","تصدير المصفوفة CSV")}</a><select className="ad-viewbar-select" aria-label={t(lang,'adCert.aircraft','طائرة الشهادة')} value={certAid} onChange={e=>setCertAid(e.target.value)}><option value="">{t(lang,'adCert.aircraft','طائرة الشهادة')}</option>{aircraftList.map((p:any)=><option key={p.id} value={p.id}>{p.name||p.id}</option>)}</select><a className="ad-export" aria-disabled={!certAid} href={certAid?'/api/airworthiness-directives/compliance?format=certificate&aircraftId='+encodeURIComponent(certAid):undefined} target="_blank" rel="noreferrer" onClick={e=>{if(!certAid)e.preventDefault()}}>{t(lang,'adCert.view','شهادة امتثال AD')}</a><a className="ad-export" href="/api/airworthiness-directives/compliance?format=report" target="_blank" rel="noreferrer">{t(lang,'adReport.view','تقرير متقدم')}</a></div>{showArchived&&!!archived.length&&<div className="tablewrap ad-archive" aria-label={t(lang,"p3e0802e2","أرشيف التوجيهات")}><table><thead><tr><th>{t(lang,"p5e4bae10","رقم التوجيه")}</th><th>{t(lang,"p9fa8e94a","الموضوع")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th>{t(lang,"p2723fb0d","آخر تحديث")}</th><th></th></tr></thead><tbody>

  {archived.map(d=><tr key={d.id}><td><strong className="mono">{d.data.directiveNumber}</strong></td><td>{d.data.subject}</td><td><span className="badge">{stateLabels(lang)[d.state]||d.state}</span></td><td className="mono">{d.updated?d.updated.slice(0,10):'—'}</td><td>{can&&<button type="button" className="iconbutton" onClick={()=>void restoreDirective(d)} aria-label={t(lang,"p8d6d81b2","إعادة تفعيل التوجيه {a}",{a:String(d.data.directiveNumber)})} title={t(lang,"p5d41ca25","إعادة التوجيه إلى ساري")} style={{padding:2}}><ArchiveRestore size={14}/></button>}</td></tr>)}

 </tbody></table></div>}

 {adViewMode!=='matrix'?null:(!filteredMatrix.length?<div className="empty ad-empty"><FileText size={36}/><h3>{matrix.length?t(lang,"p8cd6f0e5","لا نتائج مطابقة للتصفية"):t(lang,"pf48b4c45","لا توجد توجيهات بعد")}</h3><p>{matrix.length?t(lang,"pbc4c6f6e","عدّل البحث أو الفلاتر لعرض التوجيهات."):t(lang,"p9b0a4594","أضف أول توجيه إلزامي لبدء تتبّع الامتثال.")}</p></div>:

 <div className="tablewrap ad-matrix-wrap"><table className="ad-matrix"><thead><tr><th>{t(lang,"p5e4bae10","رقم التوجيه")}</th><th>{t(lang,"p03362615","النوع")}</th><th>{t(lang,"p9fa8e94a","الموضوع")}</th><th>{t(lang,"pf541dca4","الجهة")}</th><th>{t(lang,"p59de6a8f","الفئة")}</th><th>{t(lang,"pf9cfac51","الإصدار")}</th><th>{t(lang,"pd74fa27f","الموعد")}</th><th>{t(lang,"pf2e9e646","الاستحقاق القادم")}</th>{shownAircraft.map(p=><th key={p.id} className="mono" style={{fontSize:10}}>{p.name}</th>)}</tr></thead>

 <tbody>{filteredMatrix.map(row=>{const d=row.directive.data;const nextDueCells=row.aircraft.filter(c=>c.scope?.applicable!==false).map(c=>c.forecast).filter(f=>f&&(f.nextDueDate||f.nextDueCounter));const nextDueCell=nextDueCells.sort((a,b)=>{const da=a!.nextDueDate||'9999-12-31',db=b!.nextDueDate||'9999-12-31';if(da!==db)return da<db?-1:1;return a!.nextDueDate?-1:1})[0];const recurringBadge=d.recurring===true?[d.recurringIntervalDays!=null&&Number.isSafeInteger(d.recurringIntervalDays)&&d.recurringIntervalDays>0?d.recurringIntervalDays+t(lang,"pf9025892","ي"):'',d.recurringIntervalHours!=null?d.recurringIntervalHours+t(lang,"p499cc95f","س"):'',d.recurringIntervalCycles!=null?d.recurringIntervalCycles+t(lang,"p5cff1093","د"):''].filter(Boolean).join('/'):'';const scopeLabel=adEffectivityLabel(row.directive,t(lang,"pcbb2dbfd","كل الأسطول"),t(lang,"ad.scopeUnverified","نطاق غير مُتحقق — راجع يدويًا"));return <tr key={row.directive.id}>

  <td><strong className="mono">{d.directiveNumber}</strong>{d.fileVersionId&&<a href={'/api/documents?version='+encodeURIComponent(d.fileVersionId)} target="_blank" rel="noreferrer" title={t(lang,"p2e5d3061","المستند المصدر المرفق")} aria-label={t(lang,"pc1b2b32c","المستند المصدر المرفق للتوجيه {a}",{a:String(d.directiveNumber)})} style={{display:'inline-flex',alignItems:'center',marginInlineStart:6,color:COLORS.info,verticalAlign:'middle'}}><FileText size={12}/></a>}{recurringBadge&&<span className="badge soon" style={{marginInlineStart:6}}>{t(lang,"p060b925a","تكراري {a}",{a:recurringBadge})}</span>}{d.applicabilityUnverified===true&&<span className="badge soon" style={{marginInlineStart:6}}>{t(lang,"ad.scopeUnverifiedBadge","نطاق غير مُتحقق")}</span>}{row.directive.state!=='active'&&<span className="badge" style={{marginInlineStart:6}}>{stateLabels(lang)[row.directive.state]||row.directive.state}</span>}{can&&row.directive.state==='active'&&<button type="button" className="iconbutton" onClick={()=>openEditModal(row)} title={t(lang,"pc5fe4874","تعديل التوجيه ودورة حياته")} aria-label={t(lang,"paa88ddc9","تعديل التوجيه {a}",{a:String(d.directiveNumber)})} style={{padding:2,marginInlineStart:6}}><FileCheck2 size={13}/></button>}{can&&row.directive.state==='active'&&<button type="button" className="iconbutton" onClick={()=>openCopyModal(row)} title={t(lang,"pe2fb2226","نسخ كإصدار جديد (يحل محل هذا الإصدار)")} aria-label={t(lang,"p613ba5f7","نسخ التوجيه {a} كإصدار جديد",{a:String(d.directiveNumber)})} style={{padding:2,marginInlineStart:6}}><Copy size={13}/></button>}<button type="button" className="iconbutton" onClick={()=>setChainModal({id:row.directive.id})} title={t(lang,"p01c77581","عرض سلسلة الإصدارات")} aria-label={t(lang,"p1384e440","عرض سلسلة إصدارات التوجيه {a}",{a:String(d.directiveNumber)})} style={{padding:2,marginInlineStart:6}}><GitBranch size={13}/></button>{scopeLabel!==t(lang,"pcbb2dbfd","كل الأسطول")&&<small style={{display:'block',color:COLORS.muted,fontSize:10}}>{t(lang,"p3bcd25bc","تطبق على: {a}",{a:scopeLabel})}</small>}{d.sourceProviderName&&<small style={{display:'block',color:COLORS.muted,fontSize:10}}>{t(lang,"ad.sourceProvider","المصدر: {a}",{a:String(d.sourceProviderName)})}</small>}</td>

  <td><span className="badge soon">{typeLabel(lang,types,d.directiveType)}</span></td>

  <td className="ad-subject-cell">{d.subject}</td>

  <td className="ad-authority-cell">{d.authority||'—'}</td>

  <td style={{fontSize:11}}>{categories.find(c=>c.id===d.complianceCategory)?.label||'—'}</td>

  <td className="mono">{d.revision||'—'}</td><td className="mono">{d.deadline||'—'}</td>

  <td className="mono" title={nextDueCell?.basis||''}>{nextDueCell?(nextDueCell.nextDueDate||counterDueLabel(nextDueCell.nextDueCounter)):'—'}</td>

  {row.aircraft.filter(cell=>shownAircraft.some(p=>p.id===cell.aircraft.id)).map(cell=>{const statusKey=cell.compliance?.status||'not_applicable';const Icon=statusIcons[statusKey]||MinusCircle;const color=statusColors[statusKey]||COLORS.neutral;const due=cell.forecast?.dueState;const dueColor=due?dueColors[due]:null;const aircraftName=cell.aircraft.data?.name||cell.aircraft.id;const scope=cell.scope||adEffectivity(row.directive,cell.aircraft);const inScope=scope.applicable;const tip=(lang: Lang):string=>([cell.compliance?.plannedDate?t(lang,"p03bd7999","مخطط: ")+cell.compliance.plannedDate:'',cell.compliance?.dueDate?t(lang,"pa2867c14","استحقاق: ")+cell.compliance.dueDate:'',due?dueLabels(lang)[due]+(cell.forecast?.basis?' — '+cell.forecast.basis:''):'',(cell.compliance?.notes||'').slice(0,120),!inScope?(scope.reason?t(lang,scope.reason,AD_REASON_FALLBACK[scope.reason]||scope.reason,scope.reasonVars):''):'',scope.unverified?(scope.reason?t(lang,scope.reason,AD_REASON_FALLBACK[scope.reason]||scope.reason,scope.reasonVars):''):'']).filter(Boolean).join('\n');return <td key={cell.aircraft.id} style={{textAlign:'center'}}>

   <div style={{display:'inline-flex',alignItems:'center',gap:4}} title={tip(lang)||undefined}>

    {inScope&&dueColor&&due&&<span aria-label={t(lang,"p36845659","حالة الاستحقاق {a} للطائرة {b}: {c}",{a:String(d.directiveNumber),b:String(aircraftName),c:String(dueLabels(lang)[due]||'')})} style={{width:8,height:8,borderRadius:'50%',background:dueColor,display:'inline-block',flexShrink:0}}/>}

    {!inScope?<span className="badge" title={scope.reason?t(lang,scope.reason,AD_REASON_FALLBACK[scope.reason]||scope.reason,scope.reasonVars):''} aria-label={t(lang,"p5ffe4a21","خارج النطاق: {a} للطائرة {b}",{a:String(d.directiveNumber),b:String(aircraftName)})} style={{fontSize:9,padding:'1px 5px'}}>{t(lang,"pb55f394f","خارج النطاق")}</span>:can?<select aria-label={t(lang,"pad4ffff3","حالة امتثال {a} للطائرة {b}",{a:String(d.directiveNumber),b:String(aircraftName)})} value={cell.compliance?.status||''} onChange={e=>void handleStatusChange(row,cell,e.target.value)} disabled={busy} style={{fontSize:10,padding:'2px 4px',borderColor:color,color}}>

     <option value="">—</option>{states.map(st=><option key={st.id} value={st.id}>{t(lang,st.label)}</option>)}

    </select>:<Icon size={16} color={color}/>}

    {inScope&&cell.compliance?.applicability&&<span className="badge" title={[cell.compliance.preliminary?t(lang,"ad.autoPreliminary","تصنيف آلي — بانتظار المراجعة"):'',cell.compliance.applicabilityReason,cell.compliance.assessedBy? (t(lang,"ad.assessedByLabel","المقيّم: ")+cell.compliance.assessedBy):'',cell.compliance.assessedAt? (t(lang,"ad.assessedAtLabel","التاريخ: ")+cell.compliance.assessedAt):''].filter(Boolean).join(' · ')} style={{fontSize:9,padding:'1px 5px',background:cell.compliance.applicability==='applicable'?'var(--color-success-surface,rgba(34,197,94,.12))':cell.compliance.applicability==='not_applicable'?'var(--color-danger-surface,rgba(239,68,68,.12))':'var(--color-warning-surface,rgba(234,179,8,.12))'}}>{cell.compliance.applicability==='applicable'?t(lang,"ad.applicable","منطبق"):cell.compliance.applicability==='not_applicable'?t(lang,"ad.notApplicable","غير منطبق"):cell.compliance.applicability==='unverified'?t(lang,"ad.unverified","غير متحقق"):t(lang,"ad.pending","بانتظار")}</span>}

    {inScope&&scope.unverified&&<span title={scope.reason?t(lang,scope.reason,AD_REASON_FALLBACK[scope.reason]||scope.reason,scope.reasonVars):''} aria-label={scope.reason==='ad.reason.scopeUnverified'?t(lang,"ad.scopeUnverifiedCell","نطاق غير مُتحقق: {a} للطائرة {b}",{a:String(d.directiveNumber),b:String(aircraftName)}):t(lang,"p2540f9ec","MSN غير مسجل: {a} للطائرة {b}",{a:String(d.directiveNumber),b:String(aircraftName)})} style={{fontSize:9,color:COLORS.warning,fontWeight:700}}>{scope.reason==='ad.reason.scopeUnverified'?t(lang,"ad.scopeUnverifiedShort","نطاق؟"):t(lang,"p05636733","MSN؟")}</span>}

    {inScope&&(can||cell.compliance)&&<button type="button" className="iconbutton" onClick={()=>openComplianceModal(row,cell)} title={cell.compliance?t(lang,"p4dbfc9f7","تفاصيل وتعديل الامتثال"):t(lang,"p56d18ea0","تسجيل تفاصيل الامتثال")} aria-label={t(lang,"pacd2ae8e","تفاصيل الامتثال {a} للطائرة {b}",{a:String(d.directiveNumber),b:String(aircraftName)})} style={{padding:2}}><FileCheck2 size={14} color={cell.compliance?color:COLORS.muted}/></button>}{inScope&&cell.compliance?.workOrderId&&<a href="/?section=planning&tab=packages" target="_blank" rel="noreferrer" title={t(lang,"ad.openWorkOrder","فتح حزمة العمل ↖")} aria-label={t(lang,"ad.linkedWO","WO: ")+(planningPackages.find(p=>p.id===cell.compliance?.workOrderId)?.code||cell.compliance?.workOrderReference||'')} style={{fontSize:9,color:COLORS.info,textDecoration:'underline',marginInlineStart:4}}>{planningPackages.find(p=>p.id===cell.compliance?.workOrderId)?.code||cell.compliance?.workOrderReference||'WO'}</a>}{inScope&&can&&!cell.compliance?.workOrderId&&<button type="button" className="iconbutton" disabled={busy} onClick={()=>void generateWorkOrder(row.directive.id,cell.aircraft.id)} title={t(lang,"ad.generateWorkOrder","توليد أمر عمل تلقائي")} aria-label={t(lang,"ad.generateWorkOrderFor","توليد أمر عمل للتوجيه {a} للطائرة {b}",{a:String(d.directiveNumber),b:String(aircraftName)})} style={{padding:2,marginInlineStart:2}}><Wrench size={13}/></button>}

   </div>{inScope&&cell.compliance?.assessedBy&&<small style={{display:'block',fontSize:8,color:COLORS.muted,whiteSpace:'normal',overflowWrap:'anywhere'}}>{cell.compliance.assessedBy}{cell.compliance.assessedAt?' · '+cell.compliance.assessedAt:''}</small>}{inScope&&cell.compliance?.applicabilityReason&&<small style={{display:'block',fontSize:8,color:COLORS.muted,whiteSpace:'normal',overflowWrap:'anywhere'}}>{cell.compliance.applicabilityReason}</small>}

  </td>})}

 </tr>})}</tbody></table></div>)}

 {adViewMode==='aircraft' && adAircraftViewId && (
  <div className="ad-aircraft-view" style={{margin:'12px 0'}}>
   {aircraftAdRows.length===0
     ? <div className="empty ad-empty"><FileText size={36}/><h3>{t(lang,"ad.ui.noApplicable","لا توجد توجيهات منطبقة لهذه الطائرة")}</h3></div>
     : <ul className="ad-aircraft-list">{aircraftAdRows.map(({row,cell})=>{const d=row.directive.data;const st=cell.compliance?.status||'';return <li key={row.directive.id} style={{padding:'6px 0',borderBottom:`1px solid ${COLORS.borderSubtle}`}}><strong className="mono">{d.directiveNumber}</strong> — {d.subject} <span className="badge" style={{marginInlineStart:6}}>{st||'—'}</span> {cell.forecast?.nextDueDate? <span className="mono" style={{marginInlineStart:6}}>{cell.forecast.nextDueDate}</span> : null}{cell.compliance?.workOrderId?<a href="/?section=planning&tab=packages" target="_blank" rel="noreferrer" style={{marginInlineStart:6,fontSize:11,color:COLORS.info,textDecoration:'underline'}}>{t(lang,"ad.linkedWO","WO: ")+(planningPackages.find(p=>p.id===cell.compliance?.workOrderId)?.code||cell.compliance?.workOrderReference||'')}</a>:can&&<button type="button" className="secondary" disabled={busy} onClick={()=>void generateWorkOrder(row.directive.id,cell.aircraft.id)} style={{marginInlineStart:6,fontSize:11}}>{t(lang,"ad.generateWorkOrderShort","أمر عمل")}</button>}</li>})}</ul>}
  </div>
 )}

 {adViewMode==='fleet' && (
  <div className="ad-fleet-summary" style={{margin:'12px 0',padding:12,border:`1px solid ${COLORS.borderSubtle}`,borderRadius:8}}>
   <p style={{margin:0}}><strong>{t(lang,"ad.ui.fleetSummary","ملخص الأسطول")}</strong></p>
   <p style={{margin:'4px 0 0',fontSize:13}}>{t(lang,"ad.ui.fleetSummaryCounts","{a} توجيه · {b} منطبق · {c} ممتثل · {d} مستحق · {e} متأخر",{a:matrix.length,b:summary.total,c:summary.compliant,d:summary.dueSoon,e:summary.overdue})}</p>
   <p style={{margin:'4px 0 0',fontSize:12,color:COLORS.neutral}}>{t(lang,"ad.ui.fleetSummaryHint","استخدم «عرض طائرة» أو «عرض المصفوفة» لعرض التفاصيل.")}</p>
  </div>
 )}

 </>}

 {modal&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget&&!busy){setModal(null);setAdFile(null);setAdDrag(false);setModalError('')}}}><section className="modal ad-directive-modal" role="dialog" aria-modal="true" aria-label={modal.id?t(lang,"p8aa823c8","تعديل التوجيه الإلزامي"):t(lang,"p134c6c55","توجيه إلزامي جديد")}>{/* قفل المالك 0.57.0: نموذج «توجيه إلزامي» مقفل منذ 0.55.0 (رفع مستند المصدر بنمط 0.54.0) ثم 0.56.0 (فاصلا الساعات والدورات وقراءات الامتثال بإذن المالك «الأصالة الكاملة»)؛ أضيف 0.57.0 بإذن المالك: «الجهة المصدرة» قائمة إلزامية مُدارة من تهيئة النظام (نمط البرامج العالمية) وقائمة الطرازات اختيار متعدد من الأسطول مع «كل الأسطول» صريحاً؛ وأضيف 0.59.0 بإذن المالك: «يحل محل التوجيه» حقل هجين (ربط by ID من سلسلة الإصدارات + رقم خارجي)، وزر «نسخ كإصدار جديد»، وزر «عرض السلسلة» على الصف؛ وأضيف 0.60.0 بإذن المالك («طوّر الشاشة والنموذج ليواكب البرامج العالمية ويتفوق عليها»): مجال MSN للانطباق، ومراجعة الانطباق قبل الحفظ، وتحذير التكرار المبكر، وأفق الاستحقاق 30/60/90، وعرض «خارج النطاق» للمصفوفة؛ وأضيف 0.69.x بإذن المالك («ما هو الأفضل والمعتمد في البرامج العالمية المعتمدة»): «الطرازات المنطبقة» تُقرأ أيضًا من الكتالوج المُدار (المصنّع ← العائلة ← الطراز الدقيق) وتُخزَّن مع مرجع هوية الطراز `applicableModelRefs` فتُطابق بطاقة الطائرة بالمرجع وتبقى مطابقة الأسماء للسجلات القديمة؛ أي تعديل هيكلي آخر يستلزم موافقة صريحة؛ العقد مثبت في tests/airworthiness-directives-modal.integration.mjs */}<div className="sectionhead ad-modal-head"><div><h2>{modal.id?t(lang,"pcce125bd","تعديل التوجيه"):t(lang,"p134c6c55","توجيه إلزامي جديد")}</h2><p>{modal.id?t(lang,"p9117f91a","حدّث بيانات التوجيه ودورة حياته؛ حالات امتثال الطائرات لا تتأثر بالحفظ."):t(lang,"pffb8de80","سجّل بيانات التوجيه ومصدره؛ بعد الحفظ تُوثَّق حالة امتثال كل طائرة من مصفوفة الأسطول.")}</p></div><button type="button" className="iconbutton" aria-label={t(lang,"p5bf826c5","إغلاق")} onClick={()=>{setModal(null);setAdFile(null);setAdDrag(false);setModalError('')}}><X/></button></div>

 {modalError&&<p className="error" role="alert">{modalError}</p>}

 <form onSubmit={save} autoComplete="off"><fieldset className="formfieldset" disabled={busy}>

 <div className="formgrid ad-form">
 <p className="ad-form-note ad-wide">{t(lang,"ad.ui.formNote","الحقول المعلّمة بـ * إلزامية. تُحفظ بيانات التوجيه أولاً، ثم تُسجَّل حالة امتثال كل طائرة من المصفوفة.")}</p>

  <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><FileText size={13}/></span>{t(lang,"p102226e0","بيانات التوجيه")}</p>
  <div className="ad-card ad-wide"><div className="ad-card-grid">

  <label>{t(lang,"pa6a5e842","رقم التوجيه *")}<input className="mono" required autoFocus value={modal.directiveNumber} onChange={e=>setModal({...modal,directiveNumber:e.target.value})} maxLength={100} placeholder="EASA AD 2026-0154R1"/></label>

  <label>{t(lang,"p18d69bcc","النوع *")}<select value={modal.directiveType} onChange={e=>setModal({...modal,directiveType:e.target.value})}>{types.map(ty=><option key={ty.id} value={ty.id}>{t(lang,ty.label)}</option>)}</select></label>

  <label>{t(lang,"p991e68de","تاريخ الإصدار *")}<input type="date" required min="1900-01-01" max="9999-12-31" value={modal.issueDate} onChange={e=>setModal({...modal,issueDate:e.target.value})} onInput={clampDateYear}/></label>

  <label>{t(lang,"p4b45b1f1","الموعد النهائي")}<input type="date" min={modal.issueDate||'1900-01-01'} max="9999-12-31" value={modal.deadline||''} onChange={e=>setModal({...modal,deadline:e.target.value})} onInput={clampDateYear}/></label>

  <label className="ad-wide">{t(lang,"p811ba096","الموضوع *")}<input required value={modal.subject} onChange={e=>setModal({...modal,subject:e.target.value})} maxLength={500}/></label>

  {duplicateNumber&&<p className="notice ad-duplicate-warning" role="status" style={{gridColumn:'1 / -1'}}>{t(lang,"p5cc46f27","رقم التوجيه مسجل بالفعل ({a}) — استخدم «نسخ كإصدار جديد» أو اربط «يحل محل التوجيه» قبل الحفظ.",{a:duplicateNumber.data?.revision||t(lang,"p9f0f4b83","بلا إصدار")})}</p>}
  </div></div>

  <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><Building2 size={13}/></span>{t(lang,"ad.ui.agencySection","الجهة المصدرة والإصدار")}</p>
  <div className="ad-card ad-wide"><div className="ad-card-grid">

  <label>{t(lang,"pc533af13","الجهة المصدرة *")}<select required value={modal.authority} onChange={e=>setModal({...modal,authority:e.target.value})} aria-label={t(lang,"p3b2d159e","الجهة المصدرة")}><option value="">{t(lang,"pea73ffc2","اختر الجهة المصدرة…")}</option>{authorities.map(a=><option key={a.id||a.name} value={a.name}>{a.name}</option>)}{modal.authority&&!authorities.some(a=>a.name===modal.authority)&&<option value={modal.authority}>{modal.authority}  {t(lang,"pc34317fe","— قيمة محفوظة خارج القائمة")}</option>}</select><small style={{display:'block',color:COLORS.muted}}>{t(lang,"p67ceec6e","تُدار من الإعدادات ← الجهات المصدرة للتوجيهات")}</small></label>

  <label>{t(lang,"p004c900f","الإصدار (Revision)")}<input className="mono" value={modal.revision} onChange={e=>setModal({...modal,revision:e.target.value})} maxLength={40} placeholder="R1 / R2…"/></label>

  <label>{t(lang,"pcd903ad8","فئة الامتثال")}<select value={modal.complianceCategory} onChange={e=>setModal({...modal,complianceCategory:e.target.value})}><option value="">—</option>{categories.map(ct=><option key={ct.id} value={ct.id}>{t(lang,ct.label)}</option>)}</select></label>

  <div className="ad-wide"><span>{t(lang,"p06e100a8","الطرازات المنطبقة")} <span className="required-mark" aria-hidden="true">*</span></span><div className="model-chips" role="group" aria-label={t(lang,"p06e100a8","الطرازات المنطبقة")}><label className={'check fleet-chip'+(modal.wholeFleet?' fleet-chip-active':'')}><input type="checkbox" checked={modal.wholeFleet} onChange={e=>setModal({...modal,wholeFleet:e.target.checked,applicableModels:e.target.checked?[]:modal.applicableModels,applicableModelRefs:e.target.checked?[]:modal.applicableModelRefs})}/> {t(lang,"pcbb2dbfd","كل الأسطول")}</label>{modelChoices.map(choice=><label className="check fleet-chip" key={choice.name} title={choice.refId?t(lang,"p315bfb18","مرجع كتالوج الطراز — المطابقة بهوية الطراز على بطاقة الطائرة"):undefined}><input type="checkbox" aria-label={t(lang,"pdeeee70b","الطراز ")+choice.name} disabled={modal.wholeFleet} checked={!modal.wholeFleet&&modal.applicableModels.includes(choice.name)} onChange={e=>toggleModel(choice.name,choice.refId,e.target.checked)}/> {choice.name}</label>)}{modal.applicableModels.filter(m=>!modelChoices.some(c=>c.name===m)).map(m=><label className="check fleet-chip" key={'legacy-'+m}><input type="checkbox" aria-label={t(lang,"pdeeee70b","الطراز ")+m+t(lang,"p6e63c27d"," — خارج الأسطول الحالي")} disabled={modal.wholeFleet} checked={!modal.wholeFleet} onChange={e=>{if(!e.target.checked)setModal({...modal,applicableModels:modal.applicableModels.filter(x=>x!==m)})}}/> {m}  {t(lang,"pa945f68d","— خارج الأسطول الحالي")}</label>)}</div><small style={{display:'block',color:COLORS.muted}}>{t(lang,"p3a25c45e","اختر «كل الأسطول» أو حدد الطرازات من قائمة الأسطول العامل؛ الطرازات المحفوظة القديمة تظهر ولو خرجت من الأسطول.")} {t(lang,"pe341bef9","الطرازات من الكتالوج المُدار تُطابق بهوية الطراز على بطاقة الطائرة؛ والطرازات خارج الكتالوج تُطابق بالاسم.")}</small></div>

  <label>{t(lang,"peb73a592","مجال MSN — من")}<input type="number" min={0} max={1000000000} step={1} value={modal.msnFrom} onChange={e=>setModal({...modal,msnFrom:e.target.value})} placeholder={t(lang,"pd14431e0","مثال: 1001")}/><small style={{display:'block',color:COLORS.muted}}>{t(lang,"pde50c84d","اختياري — رقم الهيكل الأول المنطبق")}</small></label>

  <label>{t(lang,"p34d7a243","مجال MSN — إلى")}<input type="number" min={0} max={1000000000} step={1} value={modal.msnTo} onChange={e=>setModal({...modal,msnTo:e.target.value})} placeholder={t(lang,"p06562573","مثال: 2500")}/><small style={{display:'block',color:COLORS.muted}}>{t(lang,"p010d240b","يُكتب الحدّان معاً أو يُتركان فارغين")}</small></label>

  <div className="ad-wide ad-effectivity-preview" role="status" aria-live="polite">

   {effectivityPreview&&<><strong>{t(lang,"p9495b32f","مراجعة الانطباق: {a} من {b} طائرة داخل النطاق.",{a:effectivityPreview.inScope,b:effectivityPreview.total})}</strong>{effectivityPreview.outside.length>0&&<small style={{display:'block',color:COLORS.muted}}>{t(lang,"p17f265a2","خارج النطاق: {a}",{a:effectivityPreview.outside.map(r=>r.name+' ('+(r.verdict.reason?t(lang,r.verdict.reason,AD_REASON_FALLBACK[r.verdict.reason]||r.verdict.reason,r.verdict.reasonVars):'')+')').join(' · ')})}</small>}{effectivityPreview.unverified>0&&<small style={{display:'block',color:COLORS.warning}}>{effectivityPreview.unverified} {t(lang,"p24174344","طائرة بلا MSN مسجل — يبقى الانطباق بحاجة إلى تحقق يدوي.")}</small>}{effectivityPreview.total>0&&effectivityPreview.inScope===0&&<small style={{display:'block',color:COLORS.danger}}>{t(lang,"p0410e775","لا طائرة في الأسطول الحالي داخل هذا النطاق؛ راجع الطرازات ومجال MSN قبل الحفظ.")}</small>}</>}

  </div>
  </div></div>
  <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><Clock size={13}/></span>{t(lang,"ad.ui.recurrenceSection","التكرار والاستبدال")}</p>
  <div className="ad-card ad-wide"><div className="ad-card-grid">

  <label className="check"><input type="checkbox" checked={modal.recurring} onChange={e=>setModal({...modal,recurring:e.target.checked})}/> {t(lang,"p2c6aec1c","توجيه تكراري (Repetitive AD)")}</label>

  <label>{t(lang,"p3f63c00c","مدة التكرار (يوم)")}<input type="number" min={0} max={36500} step={1} disabled={!modal.recurring} value={modal.recurringIntervalDays} onChange={e=>setModal({...modal,recurringIntervalDays:e.target.value})} placeholder="200"/></label>

  <label>{t(lang,"p2699604b","فاصل الساعات (ساعة طيران)")}<input type="number" min={0} max={1000000} step={0.5} disabled={!modal.recurring} value={modal.recurringIntervalHours} onChange={e=>setModal({...modal,recurringIntervalHours:e.target.value})} placeholder="500"/></label>

  <label>{t(lang,"p10b8cdca","فاصل الدورات")}<input type="number" min={0} max={1000000} step={1} disabled={!modal.recurring} value={modal.recurringIntervalCycles} onChange={e=>setModal({...modal,recurringIntervalCycles:e.target.value})} placeholder="300"/></label>

  <small style={{gridColumn:'1 / -1',display:'block',color:COLORS.muted}}>{t(lang,"p9660a490","التكراري يلزم بُعداً واحداً على الأقل: تقويمي (أيام) أو ساعات طيران أو دورات — يكفي واحد ويجوز اجتماعها، والاستحقاق يُحسب على البُعد الأنسب للطائرة.")}</small>

  <label className={modal.id?'':'ad-wide'}>{t(lang,"p50152bc8","يحل محل التوجيه")}<select value={modal.supersedesId||(modal.supersedesExternal?'__ext__':(modal.supersedesNumber?'__ext__':''))} onChange={e=>{const v=e.target.value;if(v==='')setModal({...modal,supersedesId:'',supersedesNumber:'',supersedesExternal:false});else if(v==='__ext__')setModal({...modal,supersedesId:'',supersedesExternal:true});else{const prior=candidatePriors.find(c=>c.id===v);setModal({...modal,supersedesId:v,supersedesNumber:prior?.data?.directiveNumber||modal.supersedesNumber,supersedesExternal:false})}}} aria-label={t(lang,"p50152bc8","يحل محل التوجيه")}><option value="">{t(lang,"pc8b7053c","— لا يحل محل توجيه —")}</option>{candidatePriors.map(c=><option key={c.id} value={c.id}>{c.data?.directiveNumber}{c.data?.revision?' · '+c.data.revision:''}{c.data?.authority?' — '+c.data.authority:''}</option>)}<option value="__ext__">{t(lang,"p0968d2a3","أدخل رقم خارجي…")}</option></select>{(!modal.supersedesId&&(modal.supersedesExternal||modal.supersedesNumber))&&<input className="mono" value={modal.supersedesNumber} onChange={e=>setModal({...modal,supersedesNumber:e.target.value,supersedesExternal:true})} maxLength={100} placeholder={t(lang,"pc3c99d58","رقم التوجيه السابق (خارجي)")} style={{marginTop:4}}/>}<small style={{display:'block',color:COLORS.muted}}>{t(lang,"pcf20c19d","يُربط تلقائياً بالنسخة السابقة ويُحدّث حالتها إلى «مُستبدل» عند الحفظ (نمط البرامج العالمية). للربط خارجي (AD من جهة أخرى) استخدم «أدخل رقم خارجي».")}</small></label>

  {modal.id&&<label>{t(lang,"p511c6ceb","حالة التوجيه")}<select value={modal.state} onChange={e=>setModal({...modal,state:e.target.value})}>{directiveStates.map(ds=><option key={ds.id} value={ds.id}>{t(lang,ds.label)}</option>)}</select><small style={{display:'block',color:COLORS.muted}}>{t(lang,"p8032b1f8","المؤرشف يخرج من مصفوفة الامتثال ويظهر في الأرشيف")}</small></label>}
  </div></div>

  <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><FileCheck2 size={13}/></span>{t(lang,"ad.sourceAndCompliance","المصدر وطريقة الامتثال")}</p>
  <div className="ad-card ad-wide"><div className="ad-card-grid"><p className="ad-subhead">{t(lang,"ad.ui.sourceSub","المستند المصدر")}</p>

  <div className="ad-wide"><label className={adDrag?'cert-file-upload dragover':'cert-file-upload'} onDragOver={e=>{e.preventDefault();setAdDrag(true)}} onDragLeave={()=>setAdDrag(false)} onDrop={e=>{e.preventDefault();setAdDrag(false);const f=e.dataTransfer.files?.[0];if(f)acceptAdFile(f)}}><input ref={adFileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={e=>{const f=e.target.files?.[0];if(f)acceptAdFile(f)}} disabled={busy} aria-label={t(lang,"p45556931","مستند مصدر التوجيه")}/><span className="cert-file-upload-label"><Upload size={16}/> {adFile?t(lang,"pac108b63","الملف المختار: ")+adFile.name:(modal.id?t(lang,"pf373c51e","اختر ملفًا جديدًا لاستبدال المستند الحالي (اختياري عند التعديل)"):t(lang,"pebafe3fc","اختر ملف المستند المصدر (PDF/JPG/PNG، حد أقصى 10 ميجابايت)"))}<span className="required-mark" aria-hidden="true"> *</span></span><small className="hint" style={{marginTop:6}}>{t(lang,"pe0f0619c","أو اسحب الملف وأفلته هنا")}</small></label>{modal.id&&modal.file&&!adFile&&<div className="doc-ref-linked-info"><FileText size={13}/><a href={'/api/documents?version='+encodeURIComponent(modal.fileVersionId||'')} target="_blank" rel="noreferrer">{modal.file.name}</a><span>{Math.round(Number(modal.file.size||0)/1024)} {t(lang,"p2b0b09b4","كيلوبايت")}</span></div>}</div>
  <p className="ad-subhead">{t(lang,"ad.ui.methodSub","طريقة الامتثال ووصف الحالة")}</p>

  <label className="ad-wide">{t(lang,"p660feedc","طريقة الامتثال *")}<textarea required value={modal.complianceMethod} onChange={e=>setModal({...modal,complianceMethod:e.target.value})} maxLength={2000} style={{minHeight:80}}/></label>

  <label>{t(lang,"pf5edd731","تاريخ السريان")}<input type="date" min="1900-01-01" max="9999-12-31" value={modal.effectiveDate} onChange={e=>setModal({...modal,effectiveDate:e.target.value})} placeholder="YYYY-MM-DD" onInput={clampDateYear}/><small style={{display:'block',color:COLORS.muted}}>{t(lang,"ad.effectiveDateHint","تاريخ بدء إلزامية التوجيه")}</small></label>

  <label className="ad-wide">{t(lang,"ad.unsafeCondition","وصف الحالة غير الآمنة")}<textarea value={modal.unsafeCondition} onChange={e=>setModal({...modal,unsafeCondition:e.target.value})} maxLength={4000} style={{minHeight:60}}/></label>

  <label>{t(lang,"ad.affectedComponents","الطائرات أو المكونات المتأثرة")}<input value={modal.affectedComponents} onChange={e=>setModal({...modal,affectedComponents:e.target.value})} maxLength={500}/></label>

  <label>{t(lang,"ad.partNumber","Part Number (P/N)")}<input className="mono" value={modal.partNumbers} onChange={e=>setModal({...modal,partNumbers:e.target.value})} maxLength={500}/></label>

  <label>{t(lang,"ad.serialNumber","Serial Number (S/N)")}<input className="mono" value={modal.serialNumbers} onChange={e=>setModal({...modal,serialNumbers:e.target.value})} maxLength={1000}/></label>

  <label>{t(lang,"ad.serviceBulletinRef","مرجع النشرة الفنية (SB)")}<input className="mono" value={modal.serviceBulletinRef} onChange={e=>setModal({...modal,serviceBulletinRef:e.target.value})} maxLength={200}/></label>

  <label className="ad-wide">{t(lang,"ad.complianceRequirements","متطلبات التنفيذ التفصيلية")}<textarea value={modal.complianceRequirements} onChange={e=>setModal({...modal,complianceRequirements:e.target.value})} maxLength={8000} style={{minHeight:80}}/></label>
  <p className="ad-subhead">{t(lang,"ad.ui.firstLimitSub","الحد الأول للامتثال")}</p>

  <label>{t(lang,"ad.initialComplianceDays","الحد الأول — أيام")}<input type="number" min={0} max={36500} value={modal.initialComplianceDays} onChange={e=>setModal({...modal,initialComplianceDays:e.target.value})}/></label>

  <label>{t(lang,"ad.initialComplianceHours","الحد الأول — ساعات")}<input type="number" min={0} max={1000000} step={0.5} value={modal.initialComplianceHours} onChange={e=>setModal({...modal,initialComplianceHours:e.target.value})}/></label>

  <label>{t(lang,"ad.initialComplianceCycles","الحد الأول — دورات")}<input type="number" min={0} max={1000000} step={1} value={modal.initialComplianceCycles} onChange={e=>setModal({...modal,initialComplianceCycles:e.target.value})}/></label>

  <label>{t(lang,"ad.initialComplianceDate","الحد الأول — تاريخ")}<input type="date" min="1900-01-01" max="9999-12-31" value={modal.initialComplianceDate} onChange={e=>setModal({...modal,initialComplianceDate:e.target.value})} onInput={clampDateYear}/></label>

  <label>{t(lang,"ad.initialComplianceBasis","أساس الحد الأول")}<select value={modal.initialComplianceBasis} onChange={e=>setModal({...modal,initialComplianceBasis:e.target.value})}><option value="">—</option><option value="effective_date">{t(lang,"ad.fromEffectiveDate","من تاريخ السريان")}</option><option value="fixed_date">{t(lang,"ad.fromFixedDate","من تاريخ محدد")}</option><option value="counter">{t(lang,"ad.fromCounter","من عداد محدد")}</option></select></label>
  <p className="ad-subhead">{t(lang,"ad.ui.alternateSub","طريقة الامتثال البديلة")}</p>

  <label className="ad-wide">{t(lang,"ad.amoc","طريقة الامتثال البديلة (AMOC)")}<textarea value={modal.amoc} onChange={e=>setModal({...modal,amoc:e.target.value})} maxLength={4000} style={{minHeight:60}}/></label>
  </div></div>

  <details className="ad-card ad-advanced ad-wide"><summary className="ad-advanced-summary"><span className="ad-sec-ico" aria-hidden="true"><ShieldCheck size={13}/></span>{t(lang,"ad.phase1Section","انطباق المكونات والنسخ (0.73.0)")}</summary><div className="ad-card-grid">
  <p className="ad-subhead">{t(lang,"ad.ui.advancedClass","التصنيف والإلزام وطريقة التقييم")}</p>

  <label>{t(lang,"ad.adCategory","تصنيف التوجيه")}<select value={modal.adCategory} onChange={e=>setModal({...modal,adCategory:e.target.value})}><option value="">—</option><option value="emergency">{t(lang,"ad.categoryEmergency","طارئ")}</option><option value="non_emergency">{t(lang,"ad.categoryNonEmergency","غير طارئ")}</option></select></label>

  <label>{t(lang,"ad.mandatoryLevel","مستوى الإلزام")}<select value={modal.mandatoryLevel} onChange={e=>setModal({...modal,mandatoryLevel:e.target.value})}><option value="">—</option><option value="mandatory">{t(lang,"ad.mandatory","إلزامي")}</option><option value="recommended">{t(lang,"ad.recommended","موصى به")}</option></select></label>

  <label>{t(lang,"ad.mandatoryBasis","أساس الإلزام")}<input value={modal.mandatoryBasis} onChange={e=>setModal({...modal,mandatoryBasis:e.target.value})} maxLength={2000}/></label>

  <label>{t(lang,"ad.applicabilityScope","نطاق الانطباق")}<select value={modal.applicabilityScope} onChange={e=>setModal({...modal,applicabilityScope:e.target.value})}><option value="aircraft">{t(lang,"ad.aircraftOnly","طائرة فقط")}</option><option value="engine">{t(lang,"ad.engineOnly","محرك فقط")}</option><option value="component">{t(lang,"ad.componentOnly","مكوّن فقط")}</option><option value="all">{t(lang,"ad.allScopes","الكل")}</option></select></label>

  <label>{t(lang,"ad.dueEvaluationMethod","طريقة تقييم الاستحقاق")}<select value={modal.dueEvaluationMethod} onChange={e=>setModal({...modal,dueEvaluationMethod:e.target.value})}><option value="">—</option><option value="any">{t(lang,"ad.any","أي حد (OR)")}</option><option value="all">{t(lang,"ad.all","جميع الحدود (AND)")}</option><option value="calendar_only">{t(lang,"ad.calendarOnly","تقويمي فقط")}</option><option value="counter_only">{t(lang,"ad.counterOnly","عداد فقط")}</option></select></label>

  <label>{t(lang,"ad.dueEvaluationMethodSource","مصدر طريقة التقييم")}<input value={modal.dueEvaluationMethodSource} onChange={e=>setModal({...modal,dueEvaluationMethodSource:e.target.value})} maxLength={100}/></label>

  <label className="check"><input type="checkbox" checked={modal.dueEvaluationMethodConfirmed} onChange={e=>setModal({...modal,dueEvaluationMethodConfirmed:e.target.checked})}/> {t(lang,"ad.dueEvaluationMethodConfirmed","طريقة التقييم مؤكدة")}</label>
  <p className="ad-subhead">{t(lang,"ad.ui.advancedComponent","تفاصيل الانطباق والمكونات والعلاقات")}</p>

  <label className="ad-wide">{t(lang,"ad.applicabilityDetails","تفاصيل الانطباق")}<textarea value={modal.applicabilityDetails} onChange={e=>setModal({...modal,applicabilityDetails:e.target.value})} maxLength={2000} style={{minHeight:60}}/></label>
  <label className="check ad-wide"><input type="checkbox" checked={modal.applicabilityUnverified} onChange={e=>setModal({...modal,applicabilityUnverified:e.target.checked})}/>{t(lang,"ad.applicabilityUnverified","نطاق الانطباق غير مُتحقق — يتطلب مراجعة يدوية")}</label>

  <label className="ad-wide">{t(lang,"ad.effectivityReference","مرجع الفعالية")}<input value={modal.effectivityReference} onChange={e=>setModal({...modal,effectivityReference:e.target.value})} maxLength={200}/></label>

  <label className="ad-wide">{t(lang,"ad.terminatingAction","الإجراء المُنهي")}<textarea value={modal.terminatingAction} onChange={e=>setModal({...modal,terminatingAction:e.target.value})} maxLength={2000} style={{minHeight:60}}/></label>

  <label>{t(lang,"ad.relationshipType","نوع العلاقة")}<select value={modal.relationshipType} onChange={e=>setModal({...modal,relationshipType:e.target.value})}><option value="">—</option><option value="revises">{t(lang,"ad.revises","يُراجع")}</option><option value="supersedes">{t(lang,"ad.supersedes","يُستبدل")}</option><option value="cancels">{t(lang,"ad.cancels","يُلغى")}</option></select></label>

  <label>{t(lang,"ad.revisesId","معرف التوجيه المُراجع")}<input className="mono" value={modal.revisesId} onChange={e=>setModal({...modal,revisesId:e.target.value})} maxLength={100}/></label>

  <label>{t(lang,"ad.revisionDate","تاريخ النسخة")}<input type="date" value={modal.revisionDate} onChange={e=>setModal({...modal,revisionDate:e.target.value})} onInput={clampDateYear}/></label>

  <label>{t(lang,"ad.revisionImpact","أثر النسخة")}<input value={modal.revisionImpact} onChange={e=>setModal({...modal,revisionImpact:e.target.value})} maxLength={200}/></label>

  <label className="ad-wide">{t(lang,"ad.applicableComponentTypes","أنواع المكونات المنطبقة (مفصولة بفواصل)")}<input value={modal.applicableComponentTypes} onChange={e=>setModal({...modal,applicableComponentTypes:e.target.value})} maxLength={500}/></label>

  <label className="ad-wide">{t(lang,"ad.applicablePartNumbers","أرقام Part (مفصولة بفواصل)")}<input className="mono" value={modal.applicablePartNumbers} onChange={e=>setModal({...modal,applicablePartNumbers:e.target.value})} maxLength={1000}/></label>

  <label className="ad-wide">{t(lang,"ad.applicableSerialNumbers","الأرقام التسلسلية (مفصولة بفواصل)")}<input className="mono" value={modal.applicableSerialNumbers} onChange={e=>setModal({...modal,applicableSerialNumbers:e.target.value})} maxLength={2000}/></label>

  <label className="ad-wide">{t(lang,"ad.applicableTails","أرقام الذيل (مفصولة بفواصل)")}<input className="mono" value={modal.applicableTails} onChange={e=>setModal({...modal,applicableTails:e.target.value})} maxLength={2000}/></label>

  <label className="ad-wide">{t(lang,"ad.applicableConfigurations","التكوينات (مفصولة بفواصل)")}<input className="mono" value={modal.applicableConfigurations} onChange={e=>setModal({...modal,applicableConfigurations:e.target.value})} maxLength={2000}/></label>
  <p className="ad-subhead">{t(lang,"ad.ui.advancedGrace","فترة السماح")}</p>

  <label>{t(lang,"ad.graceDays","فترة السماح — أيام")}<input type="number" min={0} max={36500} value={modal.graceDays} onChange={e=>setModal({...modal,graceDays:e.target.value})}/></label>

  <label>{t(lang,"ad.graceHours","فترة السماح — ساعات")}<input type="number" min={0} max={1000000} step={0.5} value={modal.graceHours} onChange={e=>setModal({...modal,graceHours:e.target.value})}/></label>

  <label>{t(lang,"ad.graceCycles","فترة السماح — دورات")}<input type="number" min={0} max={1000000} step={1} value={modal.graceCycles} onChange={e=>setModal({...modal,graceCycles:e.target.value})}/></label>

  <label className="ad-wide">{t(lang,"ad.graceSource","مصدر فترة السماح")}<input value={modal.graceSource} onChange={e=>setModal({...modal,graceSource:e.target.value})} maxLength={500} placeholder={t(lang,"ad.graceSourceHint","المرجع التنظيمي الذي يسمح بفترة السماح")}/></label>

  </div></details>
 </div>

 </fieldset><div className="modalfoot ad-form-foot"><p className="ad-foot-note">{t(lang,"ad.ui.requiredNote","الحقول المعلّمة بـ * إلزامية")}</p><div className="ad-foot-actions"><button type="submit" className="primary" disabled={busy}>{busy?t(lang,"p97f917e1","جارٍ الحفظ…"):modal.id?t(lang,"p33081e44","حفظ التغييرات"):t(lang,"p58b0cf31","حفظ التوجيه")}</button><button type="button" className="secondary" onClick={()=>{setModal(null);setAdFile(null);setAdDrag(false);setModalError('')}}>{t(lang,"pe776b020","إلغاء")}</button></div></div></form></section></div>}

 {complianceModal&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget&&!busy){setComplianceModal(null);setModalError('')}}}><section className="modal ad-directive-modal" role="dialog" aria-modal="true" aria-label={t(lang,"p013d7e35","امتثال {a} للطائرة {b}",{a:String(complianceModal.directiveNumber),b:String(complianceModal.aircraftName)})}><div className="sectionhead ad-modal-head"><div><h2>{t(lang,"pb1db6076","امتثال التوجيه {a}",{a:complianceModal.directiveNumber})}</h2><p className="hint">{t(lang,"p4f0b2998","الطائرة:")} <span className="mono">{complianceModal.aircraftName}</span></p>{modalScope&&<p className="notice" role="status">{t(lang,"p51084062","الانطباق: {a}",{a:modalScope.reason?t(lang,modalScope.reason,AD_REASON_FALLBACK[modalScope.reason]||modalScope.reason,modalScope.reasonVars):''})}</p>}{complianceModal.state&&wfStateLabels(lang)[complianceModal.state]&&<p className="hint">{t(lang,"ad.wfState","حالة المسار")}: <strong>{wfStateLabels(lang)[complianceModal.state]}</strong></p>}</div><button type="button" className="iconbutton" aria-label={t(lang,"p5bf826c5","إغلاق")} onClick={()=>{setComplianceModal(null);setModalError('')}}><X/></button></div>

 {modalError&&<p className="error" role="alert">{modalError}</p>}

 <form className="ad-form" onSubmit={saveCompliance} autoComplete="off" noValidate><fieldset className="formfieldset" disabled={busy||!can}>

 <p className="ad-form-note ad-wide">{t(lang,"ad.ui.requiredNote","الحقول المعلّمة بـ * إلزامية")}</p>

 <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><ShieldCheck size={13}/></span>{t(lang,"ad.ui.applicabilitySection","الانطباق والامتثال")}</p>
 <div className="ad-card ad-wide"><div className="ad-card-grid">

  <label>{t(lang,"ad.applicabilityDecision","قرار الانطباق")}<select value={complianceModal.applicability} onChange={e=>setComplianceModal({...complianceModal,applicability:e.target.value})}><option value="pending">{t(lang,"ad.pendingAssessment","بانتظار المراجعة (Pending Review)")}</option><option value="applicable">{t(lang,"ad.applicableFull","منطبق (Applicable)")}</option><option value="not_applicable">{t(lang,"ad.notApplicableFull","غير منطبق (Not Applicable)")}</option><option value="unverified">{t(lang,"ad.unverifiedFull","غير متحقق (Unverified)")}</option></select></label>
  {complianceModal.applicability==='applicable'&&complianceModal.methodOptions&&complianceModal.methodOptions.length>0&&<label>{t(lang,"ad.complianceMethodSelect","طريقة الامتثال (من التوجيه)")}<select value={complianceModal.methodOptions.includes(complianceModal.complianceMethodUsed)?complianceModal.complianceMethodUsed:''} onChange={e=>setComplianceModal({...complianceModal,complianceMethodUsed:e.target.value})}><option value="">{t(lang,"ad.chooseMethod","— اختر طريقة —")}</option>{complianceModal.methodOptions.map(m=><option key={m} value={m}>{m}</option>)}</select></label>}

 </div></div>

 <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><CheckCircle2 size={13}/></span>{t(lang,"ad.ui.statusSection","الحالة والتواريخ")}</p>
 <div className="ad-card ad-wide"><div className="ad-card-grid">

  <label>{t(lang,"p6487b53c","حالة الامتثال *")}<select value={complianceModal.status} onChange={e=>{const status=e.target.value;setComplianceModal({...complianceModal,status});if(status!=='compliant'&&(complianceFieldErrors.date||complianceFieldErrors.reference))setComplianceFieldErrors({})}}>{states.map(st=><option key={st.id} value={st.id}>{t(lang,st.label)}</option>)}</select></label>

  <label>{t(lang,"pdf556443","تاريخ الامتثال {a}",{a:complianceModal.status==='compliant'&&'*'})}<input ref={complianceDateRef} type="date" required={complianceModal.status==='compliant'} aria-invalid={!!complianceFieldErrors.date} aria-describedby={complianceFieldErrors.date?'ad-compliance-date-error':undefined} min="1900-01-01" max="9999-12-31" value={complianceModal.complianceDate} onChange={e=>{setComplianceModal({...complianceModal,complianceDate:e.target.value});if(complianceFieldErrors.date)setComplianceFieldErrors({...complianceFieldErrors,date:undefined})}} onInput={clampDateYear}/>{complianceFieldErrors.date&&<small id="ad-compliance-date-error" className="error" role="alert">{complianceFieldErrors.date}</small>}</label>

 

  <label>{t(lang,"pc97a9d55","التاريخ المخطط")}<input type="date" min="1900-01-01" max="9999-12-31" value={complianceModal.plannedDate} onChange={e=>setComplianceModal({...complianceModal,plannedDate:e.target.value})} onInput={clampDateYear}/></label>

  <label>{t(lang,"p2dca732d","استحقاق الطائرة")}<input type="date" min="1900-01-01" max="9999-12-31" value={complianceModal.dueDate} onChange={e=>setComplianceModal({...complianceModal,dueDate:e.target.value})} onInput={clampDateYear}/></label>

 <label className="check ad-wide"><input type="checkbox" checked={complianceModal.autoPlanDates===true} onChange={e=>setComplianceModal({...complianceModal,autoPlanDates:e.target.checked})}/> {t(lang,"ad.autoPlanDates","Plan dates from directive when empty")}</label>
 </div></div>

 {/* 0.56.0 — قراءات العدادات عند الامتثال: إلزامية لتوجيه تكراري أساسه ساعات/دورات، واختيارية لغيره؛

 التلميح يعرض عدادات الطائرة الحالية كمرجع؛ القراءات المحفوظة لا تُحذف من النموذج — التصحيح عبر الإجراء المعتمد. */}

 <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><Clock size={13}/></span>{t(lang,"ad.ui.countersSection","العدادات")}</p>
 <div className="ad-card ad-wide"><div className="ad-card-grid">

  <label><span>{t(lang,"p8660b2f6","ساعات الطائرة عند الامتثال")} {complianceModal.intervalHours!=null&&<span className="required-mark" aria-hidden="true"> *</span>}</span><input type="number" min={0} max={1000000000} step={0.5} value={complianceModal.complianceHours} onChange={e=>setComplianceModal({...complianceModal,complianceHours:e.target.value})} placeholder={complianceModal.aircraftHours?t(lang,"p42c1033f","الطائرة الآن: ")+complianceModal.aircraftHours:t(lang,"pb03b0c2b","قراءة العداد عند الامتثال")}/></label>

    <label><span>{t(lang,"p73c30b3c","دورات الطائرة عند الامتثال")} {complianceModal.intervalCycles!=null&&<span className="required-mark" aria-hidden="true"> *</span>}</span><input type="number" min={0} max={1000000000} step={1} value={complianceModal.complianceCycles} onChange={e=>setComplianceModal({...complianceModal,complianceCycles:e.target.value})} placeholder={complianceModal.aircraftCycles?t(lang,"p42c1033f","الطائرة الآن: ")+complianceModal.aircraftCycles:t(lang,"pb03b0c2b","قراءة العداد عند الامتثال")}/></label>

  {(complianceModal.intervalHours!=null||complianceModal.intervalCycles!=null)&&(complianceModal.aircraftHours||complianceModal.aircraftCycles)?<small className="ad-wide" style={{display:'block',color:COLORS.muted}}>{t(lang,"pebc28137","عدادات الطائرة الحالية: {a}{b}{c} — القراءة القادمة = آخر قراءة + فاصل التوجيه.",{a:complianceModal.aircraftHours?complianceModal.aircraftHours+t(lang,"p4544fc85"," ساعة"):'',b:complianceModal.aircraftHours&&complianceModal.aircraftCycles?' / ':'',c:complianceModal.aircraftCycles?complianceModal.aircraftCycles+t(lang,"p44519dde"," دورة"):''})}</small>:null}
  </div></div>

 <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><FileCheck2 size={13}/></span>{t(lang,"ad.ui.referencesSection","المراجع والتوثيق")}</p>
 <div className="ad-card ad-wide"><div className="ad-card-grid">
  <label>{t(lang,"p3c1b4f2f","مرجع الامتثال")}<input ref={complianceReferenceRef} type="text" value={complianceModal.complianceReference||''} disabled={busy||!can} aria-invalid={!!complianceFieldErrors.reference} aria-describedby={complianceFieldErrors.reference?'ad-compliance-reference-error':undefined} onChange={e=>{setComplianceModal({...complianceModal,complianceReference:e.target.value});if(complianceFieldErrors.reference)setComplianceFieldErrors({...complianceFieldErrors,reference:undefined})}}/>{complianceFieldErrors.reference&&<small id="ad-compliance-reference-error" className="error" role="alert">{complianceFieldErrors.reference}</small>}</label>
  <label>{t(lang,"ad.workOrderReference","أمر العمل (WO)")}<input type="text" value={complianceModal.workOrderReference||''} disabled={busy||!can} onChange={e=>setComplianceModal({...complianceModal,workOrderReference:e.target.value})} maxLength={200}/></label>
  <label>{t(lang,"ad.linkedWorkOrder","حزمة عمل مرتبطة (WO)")}<select value={complianceModal.workOrderId||''} disabled={busy||!can} onChange={e=>{const pkg=planningPackages.find(p=>p.id===e.target.value);setComplianceModal({...complianceModal,workOrderId:e.target.value,workOrderReference:pkg?pkg.code:complianceModal.workOrderReference})}}><option value="">{t(lang,"ad.noLinkedWorkOrder","— بدون ربط —")}</option>{planningPackages.map(p=><option key={p.id} value={p.id}>{p.code} — {p.name} ({p.state})</option>)}</select>{can&&<button type="button" className="secondary" disabled={busy} onClick={()=>void generateWorkOrder(complianceModal.directiveId,complianceModal.aircraftId)}>{t(lang,'ad.generateWorkOrder','توليد أمر عمل تلقائي')}</button>}{complianceModal.workOrderId&&<small style={{display:'block',color:COLORS.muted}}><a href="/?section=planning&tab=packages" target="_blank" rel="noreferrer" style={{textDecoration:'underline'}}>{t(lang,"ad.openWorkOrder","فتح حزمة العمل ↖")}</a></small>}</label>
   <label>{t(lang,'ad.requiredPartNumber','رقم القطعة المطلوبة (مخزون)')}<input value={complianceModal.requiredPartNumber||''} disabled={busy||!can} onChange={e=>setComplianceModal({...complianceModal,requiredPartNumber:e.target.value})} placeholder="PN-12345"/>{complianceModal.requiredPartNumber&&<small style={{display:'block',color:COLORS.muted}}><a href="/?section=inventory" target="_blank" rel="noreferrer" style={{textDecoration:'underline'}}>{t(lang,'ad.openInventory','فتح المخزون ↖')}</a></small>}</label>
  <label>{t(lang,"ad.crsReference","مرجع CRS")}<input type="text" value={complianceModal.crsReference||''} disabled={busy||!can} onChange={e=>setComplianceModal({...complianceModal,crsReference:e.target.value})} maxLength={200}/></label>
  <label>{t(lang,"ad.verifiedBy","المتحقق")}<input type="text" value={complianceModal.verifiedBy||''} disabled={busy||!can} onChange={e=>setComplianceModal({...complianceModal,verifiedBy:e.target.value})} maxLength={150}/></label>
  <label>{t(lang,"ad.complianceMethodUsed","طريقة الامتثال المستخدمة")}<input type="text" value={complianceModal.complianceMethodUsed||''} disabled={busy||!can} onChange={e=>setComplianceModal({...complianceModal,complianceMethodUsed:e.target.value})} maxLength={2000}/></label>
 </div></div>

  <div className="ad-card ad-wide" style={{padding:12,display:'flex',gap:8,flexWrap:'wrap'}}>
  <button type="button" className="secondary" disabled={busy||!complianceModal.id} onClick={async()=>{if(historyOpen){setHistoryOpen(false);return}setHistoryLoading(true);setHistoryOpen(true);try{const r=await fetch('/api/airworthiness-directives/compliance?history=1&id='+encodeURIComponent(complianceModal.id));const j:any=await r.json();setComplianceHistory(Array.isArray(j.history)?j.history:[])}catch{setComplianceHistory([])}finally{setHistoryLoading(false)}}}>{t(lang,"ad.history","سجل التغييرات")}</button>
  {complianceModal.id&&<a href={'/api/evidence?id='+encodeURIComponent(complianceModal.id)} target="_blank" rel="noreferrer" className="secondary" style={{textDecoration:'none',display:'inline-flex',alignItems:'center',gap:4}}><FileCheck2 size={14}/> {t(lang,'ad.evidence','حزمة الأدلة (E-Signature)')}</a>}
  {historyOpen&&<div className="ad-wide" style={{maxHeight:220,overflow:'auto',border:`1px solid ${COLORS.borderMedium}`,padding:8}}>{historyLoading&&<p>{t(lang,"common.loading","جارٍ التحميل…")}</p>}{!historyLoading&&complianceHistory.length===0&&<p>{t(lang,"ad.noHistory","لا توجد تغييرات مسجلة.")}</p>}{complianceHistory.map((h:any)=><div key={h.id} style={{borderBottom:`1px solid ${COLORS.borderLight}`,padding:'4px 0'}}><strong>{h.data?.actor||'—'}</strong> <span className="mono">{h.created}</span><br/><small>{Array.isArray(h.data?.changedFields)?h.data.changedFields.join(', '):''}</small>{h.data?.previousStatus!=null&&<small> · {h.data.previousStatus} → {h.data.newStatus}</small>}</div>)}</div>}
 </div>

 <div className="configblock"><h4>{t(lang,"p04a42e95","إصدارات المستندات المنشورة المرتبطة (دليل)")}</h4><div className="checksrow">{evidenceDocs.map(v=><label className="check" key={v.versionId}><input type="checkbox" disabled={busy||!can} checked={(complianceModal.evidenceVersionIds||[]).includes(v.versionId)} onChange={e=>setComplianceModal({...complianceModal,evidenceVersionIds:e.target.checked?[...(complianceModal.evidenceVersionIds||[]),v.versionId]:(complianceModal.evidenceVersionIds||[]).filter((id:string)=>id!==v.versionId)})}/><a href={"/api/documents?version="+encodeURIComponent(v.versionId)} target="_blank" rel="noreferrer" onClick={e=>e.stopPropagation()} style={{marginInlineStart:4,textDecoration:"underline"}}>{v.docCode} / {v.revision}</a> — {v.fileName}</label>)}</div>{!evidenceDocs.length&&<p>{t(lang,"p7cf2c173","انشر مستند المصدر من مكتبة الوثائق أولًا.")}</p>}</div>
 <p className="ad-form-sec"><span className="ad-sec-ico" aria-hidden="true"><FileText size={13}/></span>{t(lang,"ad.ui.notesSection","الملاحظات والأدلة")}</p>
 <div className="ad-card ad-wide"><div className="ad-card-grid">
  <label className="ad-wide">{t(lang,"p48065634","ملاحظات")}<textarea value={complianceModal.notes} onChange={e=>setComplianceModal({...complianceModal,notes:e.target.value})} maxLength={2000} style={{minHeight:80}}/></label>
  <label className="ad-wide">{t(lang,"ad.accomplishedParts","الأجزاء المنجزة (مفصولة بفواصل)")}<textarea value={(complianceModal.accomplishedParts||[]).join(', ')} onChange={e=>setComplianceModal({...complianceModal,accomplishedParts:e.target.value.split(',').map(s=>s.trim()).filter(Boolean)})} maxLength={4000} style={{minHeight:60}}/></label>
  <label className="ad-wide">{t(lang,"ad.applicabilityReasonLabel","مبرر عدم الانطباق (عند اختيار غير منطبق)")}<textarea value={complianceModal.applicabilityReason} onChange={e=>setComplianceModal({...complianceModal,applicabilityReason:e.target.value})} maxLength={2000} style={{minHeight:60}}/></label>
 </div></div>

 {(complianceModal.state==='submitted'||complianceModal.state==='reviewed')&&can&&<label className="ad-wide">{t(lang,"ad.wfReturnReason","سبب الإعادة (5 أحرف على الأقل)")}<input value={complianceModal.rejectionReason} onChange={e=>setComplianceModal({...complianceModal,rejectionReason:e.target.value})} maxLength={500}/></label>}

 </fieldset><div className="modalfoot ad-form-foot"><p className="ad-foot-note">{t(lang,"ad.ui.requiredNote","الحقول المعلّمة بـ * إلزامية")}</p><div className="ad-foot-actions">{!['submitted','reviewed','approved','applied'].includes(complianceModal.state)&&can&&<button type="submit" className="primary" disabled={busy}>{busy?t(lang,"p97f917e1","جارٍ الحفظ…"):t(lang,"p646e2248","حفظ حالة الامتثال")}</button>}{complianceModal.state==='draft'&&canAct('submit',complianceModal.id)&&<button type="button" className="primary" disabled={busy} onClick={()=>complianceAction('submit')}>{t(lang,"ad.wfSubmit","إرسال للمراجعة")}</button>}{canAct('review',complianceModal.id)&&(complianceModal.state==='submitted'||pending(complianceModal.id,'review'))&&<button type="button" className="primary" disabled={busy} onClick={()=>complianceAction('review')}>{t(lang,"ad.wfReview","تأكيد المراجعة")}</button>}{canAct('approve',complianceModal.id)&&(complianceModal.state==='reviewed'||pending(complianceModal.id,'approve'))&&<button type="button" className="primary" disabled={busy} onClick={()=>complianceAction('approve')}>{t(lang,"ad.wfApprove","اعتماد")}</button>}{complianceModal.state==='approved'&&canApprove&&<button type="button" className="primary" disabled={busy} onClick={()=>complianceAction('apply')}>{t(lang,"ad.wfApply","تطبيق")}</button>}{(complianceModal.state==='submitted'||complianceModal.state==='reviewed')&&can&&<button type="button" className="secondary" disabled={busy} onClick={()=>complianceAction('return')}>{t(lang,"ad.wfReturn","إعادة للمسودة")}</button>}<button type="button" className="secondary" onClick={()=>{setComplianceModal(null);setModalError('')}}>{can?t(lang,"pe776b020","إلغاء"):t(lang,"p5bf826c5","إغلاق")}</button></div></div></form></section></div>}

 {chainModal&&(()=>{const chain=buildChain(chainModal.id);const seed=allDirectives.find(d=>d.id===chainModal.id);return <div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget)setChainModal(null)}}><section className="modal" role="dialog" aria-modal="true" aria-label={t(lang,"pf627fd92","سلسلة إصدارات التوجيه")}><div className="sectionhead"><div><h2>{t(lang,"pa5f4131d","سلسلة إصدارات {a}",{a:seed?.data?.directiveNumber})}</h2><p className="hint">{chain.length} {t(lang,"pa538cee6","إصدار مرتبط")}</p></div><button type="button" className="iconbutton" aria-label={t(lang,"p5bf826c5","إغلاق")} onClick={()=>setChainModal(null)}><X/></button></div>

 <div className="tablewrap"><table><thead><tr><th>{t(lang,"p5e4bae10","رقم التوجيه")}</th><th>{t(lang,"pf9cfac51","الإصدار")}</th><th>{t(lang,"pf541dca4","الجهة")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th>{t(lang,"p6dd03402","تاريخ الإصدار")}</th><th>{t(lang,"pdf2827d7","يحل محل")}</th></tr></thead><tbody>{chain.map(d=>{const isCurrent=d.id===chainModal.id;return <tr key={d.id} style={isCurrent?{background:'var(--color-info-surface,rgba(59,130,246,.08))'}:{}}><td><strong className="mono">{d.data?.directiveNumber}</strong>{isCurrent&&<span className="badge" style={{marginInlineStart:6}}>{t(lang,"p327aae31","الحالي")}</span>}</td><td className="mono">{d.data?.revision||'—'}</td><td style={{fontSize:11}}>{d.data?.authority||'—'}</td><td><span className="badge">{stateLabels(lang)[d.state]||d.state}</span></td><td className="mono">{d.data?.issueDate||'—'}</td><td className="mono" style={{fontSize:10}}>{d.data?.supersedesNumber||'—'}</td></tr>})}</tbody></table></div>

 <div className="modalfoot"><button type="button" className="secondary" onClick={()=>setChainModal(null)}>{t(lang,"p5bf826c5","إغلاق")}</button></div></section></div>})()}

 {importOpen&&<div className="overlay" role="presentation" onClick={e=>{if(e.target===e.currentTarget&&!busy){setImportOpen(false);setImportError('')}}}><section className="modal ad-import-modal" role="dialog" aria-modal="true" aria-label={t(lang,"adImport.open","استيراد منشور AD")}>
  <div className="sectionhead"><div><h2>{t(lang,"adImport.open","استيراد منشور AD")}</h2><p className="hint">{t(lang,"ad.importHint","اختر مصدر منشورات مسجلًا واسحب المنشورات لمعاينتها، أو افتح الاستيراد اليدوي المتقدم.")}</p></div><button type="button" className="iconbutton" aria-label={t(lang,"p5bf826c5","إغلاق")} onClick={()=>{setImportOpen(false);setImportError('')}}><X/></button></div>

  {importError&&<p className="error" role="alert">{importError}</p>}

  <div className="formgrid ad-source-pick">
   <label className="ad-wide">{t(lang,"ad.pickSource","مصدر منشورات AD")}<select aria-label={t(lang,"ad.pickSource","مصدر منشورات AD")} value={providerId} onChange={e=>{setProviderId(e.target.value);setFeedPreview(null)}}><option value="">{t(lang,"ad.chooseSource","— اختر المصدر —")}</option>{enabledProviders.map(p=><option key={p.id} value={p.id}>{p.name}{p.authority?' — '+p.authority:''} ({p.format.toUpperCase()})</option>)}</select><small style={{display:'block',color:COLORS.muted}}>{t(lang,"ad.sourceHint","تُدار المصادر من الإعدادات ← تهيئة النظام ← مصادر منشورات AD. تظهر المصادر المفعّلة فقط.")}</small></label>
   {selectedProvider&&<p className="ad-wide hint" role="status">{t(lang,"ad.sourceMeta","الجهة: {a} · الصيغة: {b} · كل {c} ساعة",{a:selectedProvider.authority||'—',b:selectedProvider.format.toUpperCase(),c:selectedProvider.intervalHours})}</p>}
  </div>
  {providersError&&<p className="error" role="alert">{providersError}</p>}
  {!providers&&!providersError&&<p role="status">{t(lang,"common.loading","جارٍ التحميل…")}</p>}
  {providers&&!enabledProviders.length&&<p className="notice" role="status">{t(lang,"ad.noSources","لا توجد مصادر مفعّلة. أضف مصدرًا من الإعدادات ← تهيئة النظام ← مصادر منشورات AD.")} <a href="/?settings=field&topic=ad_feed_providers">{t(lang,"ad.manageSources","فتح مصادر منشورات AD")}</a></p>}
  {selectedProvider?.state&&<p className="hint" role="status">{selectedProvider.state.at?t(lang,"adFeed.lastRun","آخر سحب: {a} — إدراج {b}، تخطي {c}، فشل {d}.",{a:selectedProvider.state.at.slice(0,16).replace('T',' '),b:selectedProvider.state.imported||0,c:selectedProvider.state.skipped||0,d:selectedProvider.state.failed||0}):t(lang,"adFeed.never","لم يُجرَ سحب مجدول بعد.")}{selectedProvider.state.error?' — '+selectedProvider.state.error:''}</p>}

  {feedPreview&&<div className="stats" aria-label={t(lang,"adFeed.pulled","تم فحص الموجز")}>
   <div className="stat"><div>{t(lang,"adFeed.total","إجمالي")}</div><strong>{String(feedPreview.counts.total).padStart(2,'0')}</strong></div>
   <div className="stat"><div>{t(lang,"adFeed.new","جديد")}<span className="statdot green"/></div><strong>{String(feedPreview.counts.new).padStart(2,'0')}</strong></div>
   <div className="stat"><div>{t(lang,"adFeed.duplicates","مكرر")}<span className="statdot gray"/></div><strong>{String(feedPreview.counts.duplicates).padStart(2,'0')}</strong></div>
   <div className="stat"><div>{t(lang,"adFeed.invalid","غير صالح")}<span className="statdot amber"/></div><strong>{String(feedPreview.counts.invalid).padStart(2,'0')}</strong></div>
  </div>}

  {feedPreview&&!!feedPreview.items.length&&<div className="tablewrap"><table aria-label={t(lang,"adFeed.pulled","تم فحص الموجز")}><thead><tr><th>#</th><th>{t(lang,"p5e4bae10","رقم التوجيه")}</th><th>{t(lang,"adImport.revision","الإصدار")}</th><th>{t(lang,"adImport.authority","الجهة")}</th><th>{t(lang,"adImport.verdict","الانطباق")}</th><th>{t(lang,"adImport.status","الحالة")}</th></tr></thead><tbody>{feedPreview.items.map(item=><tr key={item.index}><td className="mono">{item.index+1}</td><td className="mono">{item.directiveNumber||'—'}</td><td className="mono">{item.publication?.revision||item.duplicate?.revision||'—'}</td><td>{item.publication?.authority||'—'}</td><td>{item.match?t(lang,"adImport.matchSummary","منطبق {a} · غير منطبق {b} · MSN غير مسجل {c}",{a:item.match.counts.applicable,b:item.match.counts.notApplicable,c:item.match.counts.unverified}):'—'}</td><td>{!item.ok?<span className="badge overdue">{t(lang,"adFeed.invalid","غير صالح")} — {item.error}</span>:item.duplicate?<span className="badge soon">{t(lang,"adFeed.duplicate","مكرر")} {item.duplicate.revision||''}</span>:<span className="badge ok">{t(lang,"adFeed.new","جديد")}</span>}</td></tr>)}</tbody></table></div>}

  <div className="modalfoot ad-provider-actions"><button type="button" className="secondary" disabled={busy||!selectedProvider} onClick={()=>selectedProvider&&void pullFeed('preview',selectedProvider.url,selectedProvider.format)}>{t(lang,"adFeed.pull","سحب ومعاينة")}</button><button type="button" className="primary" disabled={busy||!feedPreview||!feedPreview.counts.new} onClick={()=>void pullFeed('import')}>{t(lang,"adFeed.import","إدراج المنشورات الجديدة")}</button></div>

  <details className="ad-advanced ad-wide">
    <summary className="ad-advanced-summary">{t(lang,"adImport.manualAdvanced","استيراد يدوي (متقدم)")}</summary>
    <div className="ad-card-grid">
      <fieldset className="formgrid ad-pkg-format">
        <legend>{t(lang,"adPkg.title","حزم منشورات AD/SP")}</legend>
        <label className="check"><input type="radio" name="ad-pkg-format" value="csv" checked={pkgFormat==='csv'} disabled={busy} onChange={()=>{setPkgFormat('csv');setCsvPreview(null);setCsvText('');setPdfDraft(null);setPdfFileName('');setImportError('')}}/>{t(lang,"adPkg.csv","حزمة منشورات AD/SP (CSV)")}</label>
        <label className="check"><input type="radio" name="ad-pkg-format" value="xlsx" checked={pkgFormat==='xlsx'} disabled={busy} onChange={()=>{setPkgFormat('xlsx');setCsvPreview(null);setCsvText('');setPdfDraft(null);setPdfFileName('');setImportError('')}}/>{t(lang,"adPkg.excel","حزمة منشورات AD/SP (Excel)")}</label>
        <label className="check"><input type="radio" name="ad-pkg-format" value="pdf" checked={pkgFormat==='pdf'} disabled={busy} onChange={()=>{setPkgFormat('pdf');setCsvPreview(null);setCsvText('');setPdfDraft(null);setPdfFileName('');setImportError('')}}/>{t(lang,"adPkg.pdf","حزمة منشورات AD/SP (PDF)")}</label>
      </fieldset>
      <p className="hint">{pkgFormat==='pdf'?t(lang,"adPkg.pdfHint","ملف PDF لتوجيه EASA أو FAA AD: تُقرأ الحقول للمراجعة قبل الاستيراد. لا تُنشئ هذه العملية التزامات امتثال."):t(lang,"adCsv.hint","صف لكل منشور؛ النوع AD أو SB، والطرازات مفصولة بفاصلة منقوطة أو شرطة عمودية. يُتحقق من كل صف ثم يُطابق عبر النموذج وMSN.")}</p>
      <input key={pkgFormat} ref={pkgFileRef} type="file" style={{display:'none'}} accept={AD_PACKAGE_ACCEPT[pkgFormat]} disabled={busy} aria-label={t(lang,"adCsv.fileLabel","ملف حزمة المنشورات")} onChange={e=>{const f=e.target.files?.[0];e.currentTarget.value='';if(f)void importPackageFile(f)}}/>
      <div className="modalfoot">
        <button type="button" className="primary" disabled={busy} onClick={()=>pkgFileRef.current?.click()}>{busy?t(lang,"common.loading","جارٍ التحميل…"):pkgFormat==='csv'?t(lang,"adCsv.import","إدراج CSV"):pkgFormat==='xlsx'?t(lang,"adCsv.importExcel","إدراج Excel"):t(lang,"adCsv.importPdf","إدراج PDF")}</button>
        {csvPreview&&<button type="button" className="primary" disabled={busy||csvPreview.counts.valid===0} onClick={()=>void csvImport('csv-import')}>{t(lang,"adCsv.confirm","تأكيد الاستيراد")}</button>}
        {(csvPreview||csvText||pdfDraft||pdfFileName)&&<button type="button" className="secondary" disabled={busy} onClick={resetPackage}>{t(lang,"adCsv.reset","إعادة تعيين")}</button>}
      </div>
      {pdfDraft&&<div className="formgrid" role="group" aria-label={t(lang,"adPdf.review","مراجعة حقول منشور AD")}>
        {pdfFileName&&<p className="hint ad-wide" role="status">{t(lang,"adPdf.file","الملف: {a}",{a:pdfFileName})}</p>}
        {pdfDraft.warnings.length>0&&<ul className="notice ad-wide" role="status">{pdfDraft.warnings.map(w=><li key={w}>{pdfWarningText(lang,w)}</li>)}</ul>}
        <label>{t(lang,"adImport.authority","الجهة")}<input value={pdfDraft.authority} onChange={e=>setPdfDraft({...pdfDraft,authority:e.target.value})}/></label>
        <label>{t(lang,"adPdf.directiveNumber","رقم التوجيه")}<input className="mono" value={pdfDraft.directiveNumber} onChange={e=>setPdfDraft({...pdfDraft,directiveNumber:e.target.value})}/></label>
        <label>{t(lang,"adPdf.revision","الإصدار")}<input className="mono" value={pdfDraft.revision} onChange={e=>setPdfDraft({...pdfDraft,revision:e.target.value})}/></label>
        <label>{pdfIsFaa?t(lang,"adPdf.publicationDate","تاريخ النشر"):t(lang,"adPdf.issueDate","تاريخ الإصدار")}<input type="date" value={pdfDraft.issueDate} onChange={e=>setPdfDraft({...pdfDraft,issueDate:e.target.value})}/></label>
        <label>{t(lang,"adPdf.effectiveDate","تاريخ السريان")}<input type="date" value={pdfDraft.effectiveDate} onChange={e=>setPdfDraft({...pdfDraft,effectiveDate:e.target.value})}/></label>
        <label className="ad-wide">{t(lang,"adPdf.subject","الموضوع")}<input value={pdfDraft.subject} onChange={e=>setPdfDraft({...pdfDraft,subject:e.target.value})}/></label>
        <label className="ad-wide">{pdfIsFaa?t(lang,"adPdf.complianceTime","وقت الامتثال"):t(lang,"adPdf.complianceMethod","طريقة الامتثال")}<textarea style={{minHeight:110}} value={pdfDraft.complianceMethod} onChange={e=>setPdfDraft({...pdfDraft,complianceMethod:e.target.value})}/></label>
        {(pdfDraft.applicableModels.length>0||pdfDraft.msnRanges.length>0||pdfDraft.exclusions.length>0)&&<div className="notice ad-wide" role="status" aria-label={t(lang,"adPdf.scopeSummary","نطاق الانطباق المستخرج")}>
          <strong>{t(lang,"adPdf.scopeSummary","نطاق الانطباق المستخرج")}</strong>
          {pdfDraft.applicableModels.length>0&&<p>{t(lang,"adPdf.models","الطرازات")}: {pdfDraft.applicableModels.join(', ')}</p>}
          {pdfDraft.msnRanges.length>0&&<p>{t(lang,"adPdf.msnRanges","مجالات MSN")}: {pdfDraft.msnRanges.map(r=>r.to==null?`${r.from}+`:`${r.from}–${r.to}`).join(', ')}</p>}
          {pdfDraft.exclusions.length>0&&<p>{t(lang,"adPdf.exclusions","الاستثناءات")}: {pdfDraft.exclusions.join('; ')}</p>}
        </div>}
        {(pdfIsFaa||pdfDraft.applicabilityStatus==='unverified')&&<label className="ad-wide">{t(lang,"adPdf.applicability","فقرة الانطباق")}<textarea style={{minHeight:90}} value={pdfDraft.applicabilityDetails} onChange={e=>setPdfDraft({...pdfDraft,applicabilityDetails:e.target.value})}/></label>}
        {pdfDraft.applicabilityStatus==='unverified'&&<label className="check ad-wide"><input type="checkbox" checked={pdfReviewed} onChange={e=>setPdfReviewed(e.target.checked)}/>{t(lang,"adPdf.reviewConfirm","راجعت فقرة الانطباق وأؤكد الاستيراد.")}</label>}
        <label className="ad-wide">{t(lang,"adPdf.sourceReference","مرجع المصدر")}<input className="mono" value={pdfDraft.sourceReference} onChange={e=>setPdfDraft({...pdfDraft,sourceReference:e.target.value})}/></label>
        <div className="modalfoot ad-wide"><button type="button" className="primary" disabled={busy||!pdfDraft.directiveNumber.trim()||!pdfDraft.issueDate||!pdfDraft.subject.trim()||!pdfDraft.complianceMethod.trim()||(pdfDraft.applicabilityStatus==='unverified'&&!pdfReviewed)} onClick={()=>void importPdfDraft()}>{t(lang,"adPdf.confirm","تأكيد الاستيراد بلا التزامات")}</button></div>
      </div>}
      {csvPreview&&<div className="notice" role="status">{t(lang,"adCsv.summary","الإجمالي {a} · صالح {b} · غير صالح {c} · مكرر {d} · جديد {e}",{a:csvPreview.counts.total,b:csvPreview.counts.valid,c:csvPreview.counts.invalid,d:csvPreview.counts.duplicates,e:csvPreview.counts.new})}</div>}
      {csvPreview&&csvPreview.items.length>0&&<div className="tablewrap"><table aria-label={t(lang,"adCsv.label","حزمة منشورات AD / SB (CSV)")}><thead><tr><th>{t(lang,"adCsv.row","الصف")}</th><th>{t(lang,"adImport.authority","الجهة")}</th><th>{t(lang,"adCsv.status","الحالة")}</th></tr></thead><tbody>{csvPreview.items.map(i=><tr key={i.row}><td className="mono">{i.row}</td><td className="mono">{i.directiveNumber||'—'}</td><td>{!i.ok?<span className="badge overdue">{i.error||t(lang,"adCsv.invalid","غير صالح")}</span>:i.duplicate?<span className="badge soon">{t(lang,"adCsv.duplicate","مكرر — يُتخطى")}</span>:<span className="badge ok">{t(lang,"adCsv.new","جديد")}{i.match?' · '+t(lang,"adImport.applicable","منطبق")+' '+i.match.counts.applicable+' · '+t(lang,"adImport.notApplicable","غير منطبق")+' '+i.match.counts.notApplicable+' · '+t(lang,"adImport.unverified","MSN غير مسجل")+' '+i.match.counts.unverified:''}</span>}</td></tr>)}</tbody></table></div>}
    </div>
  </details>
 </section></div>}

 </div>;

}


'use client';
import {type FormEvent,useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {redeliveryCaseTypes,redeliveryStages,stageIndex,redeliveryDimensions,redeliveryDimensionStates,transitionTypes,partyRoles,contractScopeKinds,inspectionStatuses,findingClasses,findingSeverities,findingStates,recordAuditCategories,recordAuditApplicabilities,recordAuditStates,recordsAuditRequirements,digitalVerificationStates} from '../../lib/redelivery-case-model';
import {contractAmendmentTimeline} from '../../lib/contract-amendment';
import {contractualConditionsMatrix} from '../../lib/contractual-condition';
import {AlertTriangle} from 'lucide-react';

type DynamicValue = ReturnType<typeof JSON.parse>;
type CaseItem = {
  id:string; state:string; etag:string; caseReference?:string; aircraftId?:string; contractReference?:string; caseType?:string;
  transitionType?:string; legacyTransitionUnconfirmed?:boolean;
  lessor?:string; lessee?:string; effectiveRedeliveryDate?:string; originalRedeliveryDate?:string; stage:string;
  readiness?:string; dimensions?:{key:string;state:string}[]; reasons?:string[]; lessorState?:string; custodyState?:string; handoverState?:string;
  financialState?:string; financialOutstanding?:number|null; openExceptions?:number; resolvedExceptions?:number;
  reopenCount?:number; closed?:boolean; liveReadiness?:DynamicValue; data?:DynamicValue;
};
type EvidenceVersion = {id:string;label:string};
type ActionKey = 'advance'|'correction'|'dimension'|'package'|'conditions'|'lessor'|'receiving'|'handover'|'financial'|'custody'|'scope'|'party'|'responsibility'|'milestone'|'notify'|'exceptions'|'inspection'|'findingAdd'|'findingAct'|'audit'|'regulatory'|'digital'|'snapshot'|'finalReport'|'reopen';

const EN_STAGE:Record<string,string>={
  case_initiated:'Case initiated',contract_scope_review:'Contract scope review',redelivery_planning:'Redelivery planning',
  technical_assessment:'Technical assessment',physical_inspection:'Physical inspection',records_evidence_audit:'Records and evidence audit',
  financial_reconciliation:'Financial reconciliation',internal_readiness_review:'Internal readiness review',
  package_preparation:'Package preparation',package_submitted:'Package submitted',lessor_review:'Lessor review',
  lessor_decision:'Lessor decision',outstanding_items_resolution:'Outstanding items resolution',
  handover_preparation:'Handover preparation',physical_handover:'Physical handover',
  final_documentation_settlement:'Final documentation and settlement',closed:'Closed',
};
const AR_STAGE:Record<string,string>={
  case_initiated:'بدء الحالة',contract_scope_review:'مراجعة نطاق العقد',redelivery_planning:'تخطيط الإرجاع',
  technical_assessment:'التقييم الفني',physical_inspection:'الفحص الفيزيائي',records_evidence_audit:'تدقيق السجلات والأدلة',
  financial_reconciliation:'التسوية المالية',internal_readiness_review:'مراجعة الجاهزية الداخلية',
  package_preparation:'تحضير الحزمة',package_submitted:'تقديم الحزمة',lessor_review:'مراجعة المؤجر',
  lessor_decision:'قرار المؤجر',outstanding_items_resolution:'معالجة البنود المعلقة',
  handover_preparation:'تحضير التسليم',physical_handover:'التسليم الفعلي',
  final_documentation_settlement:'الوثائق النهائية والتسوية',closed:'مغلق',
};
const EN_DIM:Record<string,string>={
  regulatory_compliance:'Regulatory compliance',contractual_compliance:'Contractual compliance',
  aircraft_technical_condition:'Aircraft technical condition',engine_apu_condition:'Engine / APU condition',
  landing_gear_llp:'Landing gear / LLP',component_status:'Component status',maintenance_forecast:'Maintenance forecast',
  records_completeness:'Records completeness',evidence_verification:'Evidence verification',physical_inspection:'Physical inspection',
  reserve_reconciliation:'Reserve reconciliation',financial_settlement:'Financial settlement',
  open_findings_exceptions:'Open findings and exceptions',lessor_review_acceptance:'Lessor review acceptance',
  regulatory_transition:'Regulatory transition',custody_transfer:'Custody transfer',physical_handover:'Physical handover',
  digital_data_handover:'Digital data handover',
};
const AR_DIM:Record<string,string>={
  regulatory_compliance:'الامتثال التنظيمي',contractual_compliance:'الامتثال التعاقدي',
  aircraft_technical_condition:'الحالة الفنية للطائرة',engine_apu_condition:'حالة المحرك و APU',
  landing_gear_llp:'عجلات الهبوط ومحدودو العمر',component_status:'حالة المكوّنات',maintenance_forecast:'توقع الصيانة',
  records_completeness:'اكتمال السجلات',evidence_verification:'التحقق من الأدلة',physical_inspection:'الفحص الفيزيائي',
  reserve_reconciliation:'مطابقة الاحتياطي',financial_settlement:'التسوية المالية',
  open_findings_exceptions:'النتائج والاستثناءات المفتوحة',lessor_review_acceptance:'قبول مراجعة المؤجر',
  regulatory_transition:'الانتقال التنظيمي',custody_transfer:'نقل الحيازة',physical_handover:'التسليم الفعلي',
  digital_data_handover:'تسليم البيانات الرقمية',
};
const AR_CASE_TYPE:Record<string,string>={
  end_of_lease:'إرجاع نهاية الإيجار',early_termination:'إنهاء مبكر للإيجار',extension_redelivery:'تمديد الإيجار ثم الإرجاع',
  aircraft_transfer:'نقل الطائرة',lessor_change:'تغيير المؤجر',lessee_change:'تغيير المستأجر أو المشغل',other:'انتقال تعاقدي آخر',
};
const STATE_TEXT:Record<string,{en:string;ar:string}>={
  PASS:{en:'Pass',ar:'ناجح'},FAIL:{en:'Fail',ar:'فشل'},WARNING:{en:'Warning',ar:'تحذير'},PENDING:{en:'Pending',ar:'معلق'},
  UNDER_REVIEW:{en:'Under review',ar:'قيد المراجعة'},NOT_APPLICABLE:{en:'Not applicable',ar:'غير منطبق'},
  WAIVED:{en:'Waived',ar:'معفى'},BLOCKED:{en:'Blocked',ar:'محظور'},
  accepted:{en:'Accepted',ar:'مقبول'},conditionally_accepted:{en:'Conditionally accepted',ar:'مقبول بشروط'},
  rejected:{en:'Rejected',ar:'مرفوض'},under_review:{en:'Under review',ar:'قيد المراجعة'},
  not_submitted:{en:'Not submitted',ar:'لم يقدم'},completed:{en:'Completed',ar:'مكتمل'},pending:{en:'Pending',ar:'معلق'},
  settled:{en:'Settled',ar:'مسدد'},reconciled:{en:'Reconciled',ar:'مطابق'},disputed:{en:'Disputed',ar:'متنازع عليه'},
  transferred:{en:'Transferred',ar:'نقلت'},transfer_pending:{en:'Transfer pending',ar:'نقل الحيازة معلق'},
  with_lessee:{en:'With lessee',ar:'لدى المستأجر'},approved:{en:'Approved',ar:'معتمد'},submitted:{en:'Submitted',ar:'مقدم'},
  reviewed:{en:'Reviewed',ar:'مراجع'},draft:{en:'Draft',ar:'مسودة'},open:{en:'Open',ar:'مفتوح'},closed:{en:'Closed',ar:'مغلق'},
  resolved:{en:'Resolved',ar:'محلول'},unresolved:{en:'Unresolved',ar:'غير محلول'},superseded:{en:'Superseded',ar:'مستبدل'},
  planned:{en:'Planned',ar:'مخطط'},in_progress:{en:'In progress',ar:'قيد التنفيذ'},cancelled:{en:'Cancelled',ar:'ملغى'},
  rectified:{en:'Rectified',ar:'مُصحح'},verified:{en:'Verified',ar:'مُتحقق'},gap:{en:'Gap',ar:'فجوة'},failed:{en:'Failed',ar:'فشل'},
  not_required:{en:'Not required',ar:'غير مطلوب'},required:{en:'Required',ar:'مطلوب'},conditional:{en:'Conditional',ar:'شرطي'},complete:{en:'Complete',ar:'مكتمل'},
};
const ACTION_KEYS:ActionKey[]=['advance','correction','dimension','package','conditions','lessor','receiving','handover','financial','custody','scope','party','responsibility','milestone','notify','exceptions','inspection','findingAdd','findingAct','audit','regulatory','digital','snapshot','finalReport','reopen'];
const EN_ACTION_LABELS:Partial<Record<ActionKey,string>>={
  lessor:'Lessor decision',receiving:'Receiving-party decision',scope:'Contract scope',party:'Party',responsibility:'Responsibility',milestone:'Milestone',notify:'Notify',inspection:'Inspection',findingAdd:'Add finding',findingAct:'Rectify / verify finding',audit:'Records audit',regulatory:'Regulatory transition',digital:'Digital receipt',snapshot:'Readiness snapshot',finalReport:'Final report',
};
const EMPTY_FORMS:Record<ActionKey,Record<string,DynamicValue>>={
  advance:{note:''},
  correction:{targetStage:'',note:''},
  dimension:{dimension:'',state:'PENDING',note:''},
  package:{digest:'',generatedAt:'',signed:false,manifest:''},
  conditions:{conditionId:''},
  lessor:{state:'accepted',decidedAt:'',note:'',conditions:''},
  receiving:{state:'accepted',party:'',decidedAt:'',note:'',conditions:''},
  handover:{date:'',location:'',time:'',hours:'',cycles:'',fuel:'',configuration:'',condition:'',keysDocuments:'',checklist:'',inventory:'',lessorRep:'',lesseeRep:'',note:''},
  financial:{state:'reconciled',outstanding:'',currency:'',calculatedAmount:'',approvedAmount:'',disputedAmount:'',settledAmount:'',linkedSettlementId:'',note:''},
  custody:{state:'transferred',transferredAt:'',effectiveAt:'',location:'',physicalPossession:'',operationalResponsibility:'',riskResponsibility:'',insuranceResponsibility:'',note:''},
  scope:{index:'',kind:'other',reference:'',description:''},
  party:{index:'',role:'other',organization:'',representative:'',note:''},
  responsibility:{id:'',role:'',person:'',organization:'',dueDate:'',state:'open',note:''},
  milestone:{id:'',code:'',label:'',targetDate:'',completedDate:'',note:''},
  notify:{toUserId:'',title:'',message:''},
  exceptions:{ref:'',description:'',reason:'',responsible:'',dueDate:'',exceptionId:'',decision:'approved',note:''},
  inspection:{id:'',scope:'',method:'',plannedDate:'',performedDate:'',inspector:'',organization:'',reference:'',status:'planned',note:''},
  findingAdd:{inspectionId:'',classification:'observation',severity:'minor',description:'',linkedDefectId:'',linkedWorkCardId:'',linkedTaskId:'',correctiveAction:'',responsible:'',dueDate:'',note:''},
  findingAct:{id:'',state:'rectified',correctiveAction:'',responsible:'',dueDate:'',reinspectionDate:'',reinspectionBy:'',reinspectionResult:'',reinspectionNote:'',note:''},
  audit:{category:'aircraft_logbooks',applicability:'required',requirementSource:'',reference:'',state:'complete',note:'',findings:''},
  regulatory:{fromAuthority:'',fromCountry:'',toAuthority:'',toCountry:'',summary:'',sourceReferences:''},
  digital:{recipient:'',recipientType:'',deliveredAt:'',receiptAt:'',verification:'pending',note:''},
  snapshot:{reason:''},
  finalReport:{note:''},
  reopen:{note:''},
};

const EMPTY_CREATE:Record<string,DynamicValue>={
  transitionType:'lease_redelivery', aircraftId:'', contractId:'', caseType:'end_of_lease',
  effectiveRedeliveryDate:'', caseManager:'', lessee:'', location:'',
  currentOwner:'', currentOperator:'', receivingOwner:'', receivingOperator:'',
  counterpartyRole:'other', counterpartyOrg:'', scopeKind:'sale', scopeReference:'', scopeDescription:'',
  relatedCaseId:'', concurrentJustification:'', notes:'',
};
const humanize=(value:string)=>String(value||'').replace(/[_-]+/g,' ').replace(/^\w/,c=>c.toUpperCase());
const badgeClass=(state:string)=>{
  const s=String(state||'').toUpperCase();
  if(['PASS','ACCEPTED','TRANSFERRED','COMPLETED','SETTLED','APPROVED','CLOSED','RECONCILED','RESOLVED'].includes(s))return 'ok';
  if(['FAIL','BLOCKED','REJECTED','DISPUTED','OVERDUE'].includes(s))return 'overdue';
  if(['WARNING','PENDING','UNDER_REVIEW','NOT_SUBMITTED','CONDITIONALLY_ACCEPTED','TRANSFER_PENDING','WITH_LESSEE','OPEN','SUBMITTED','REVIEWED','DRAFT'].includes(s))return 'soon';
  return 'unknown';
};
const errorMessage=(e:unknown)=>e instanceof Error?e.message:String(e);
const fmtAmount=(value:unknown)=>value===null||value===undefined||value===''?'—':Number.isFinite(Number(value))?Number(value).toLocaleString('en-US',{maximumFractionDigits:2}):String(value);

export default function RedeliveryCases({permissions}:{permissions:string[]}){
  const {lang}=useLanguage();
  const [cases,setCases]=useState<CaseItem[]>([]);
  const [aircraft,setAircraft]=useState<DynamicValue[]>([]);
  const [contracts,setContracts]=useState<DynamicValue[]>([]);
  const [evidence,setEvidence]=useState<EvidenceVersion[]>([]);
  const [amendments,setAmendments]=useState<DynamicValue[]>([]);
  const [conditionsList,setConditionsList]=useState<DynamicValue[]>([]);
  const [notifyRecipients,setNotifyRecipients]=useState<DynamicValue[]>([]);
  const [govBusy,setGovBusy]=useState(false);
  const [govError,setGovError]=useState('');
  const [amendmentForm,setAmendmentForm]=useState({reference:'',amendmentType:'amendment',effectiveDate:'',signedDate:'',title:'',summary:'',clauses:'',notes:''});
  const [conditionForm,setConditionForm]=useState({code:'',clause:'',title:'',description:'',category:'technical',comparator:'none',threshold:'',thresholdMax:'',unit:'none',evidenceRequired:true,waived:false,waiverReason:''});
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [loadError,setLoadError]=useState('');
  const [actionError,setActionError]=useState('');
  const [message,setMessage]=useState('');
  const [actionTab,setActionTab]=useState<ActionKey>('advance');
  const [form,setForm]=useState<Record<string,DynamicValue>>(()=>({...EMPTY_FORMS.advance}));
  const [costForm,setCostForm]=useState<Record<string,DynamicValue>>({});
  const [followForm,setFollowForm]=useState<Record<string,DynamicValue>>({});
  const [evidenceIds,setEvidenceIds]=useState<string[]>([]);
  const [showCreate,setShowCreate]=useState(false);
  const [createBusy,setCreateBusy]=useState(false);
  const [createError,setCreateError]=useState('');
  const [createForm,setCreateForm]=useState<Record<string,DynamicValue>>(()=>({...EMPTY_CREATE}));
  const [createEvidenceIds,setCreateEvidenceIds]=useState<string[]>([]);
  const [rejectReason,setRejectReason]=useState('');
  const [showReject,setShowReject]=useState(false);

  const stageText=(value:string)=>lang==='en'?(EN_STAGE[value]||humanize(value)):(AR_STAGE[value]||humanize(value));
  const dimText=(value:string)=>lang==='en'?(EN_DIM[value]||humanize(value)):(AR_DIM[value]||humanize(value));
  const stateText=(value:string)=>{const row=STATE_TEXT[value];return row?(lang==='en'?row.en:row.ar):humanize(value)};
  const caseTypeText=(value:string)=>lang==='en'?(redeliveryCaseTypes[value]||humanize(value)):(AR_CASE_TYPE[value]||redeliveryCaseTypes[value]||humanize(value));
  const trText=(value:string)=>transitionTypes[value]||humanize(value);
  const aircraftName=(id:string)=>String(aircraft.find(a=>a.id===id)?.name||'').trim()||'—';
  const actionLabel=(key:ActionKey)=>EN_ACTION_LABELS[key]||t(lang,'rdc.action.'+key,({
    advance:'Advance',correction:'Correction',dimension:'Record dimension',package:'Register package',conditions:'Resolve condition',lessor:'Lessor decision',receiving:'Receiving-party decision',handover:'Handover',financial:'Financial',custody:'Custody',scope:'Contract scope',party:'Party',responsibility:'Responsibility',milestone:'Milestone',notify:'Notify',exceptions:'Exceptions',reopen:'Reopen',
  } as Record<string,string>)[key]||humanize(key));

  async function load(keepId?:string){
    setLoading(true);setLoadError('');
    try{
      const [res,docRes]=await Promise.all([apiFetch('/api/redelivery-cases'),apiFetch('/api/documents').catch(()=>null)]);
      const j:DynamicValue=await res.json().catch(()=>({}));
      if(!res.ok)throw Error(j.error||t(lang,'rdc.loadFailed','تعذر تحميل حالات الإرجاع.'));
      const dj:DynamicValue=docRes&&docRes.ok?await docRes.json().catch(()=>({})):{};
      const next:CaseItem[]=Array.isArray(j.cases)?j.cases:[];
      const docCodes=new Map((dj.documents||[]).map((d:DynamicValue)=>[d.id,d.code]));
      setCases(next);
      setAircraft(Array.isArray(j.aircraft)?j.aircraft:[]);
      setContracts(Array.isArray(j.contracts)?j.contracts:[]);
      setAmendments(Array.isArray(j.contractAmendments)?j.contractAmendments:[]);
      setConditionsList(Array.isArray(j.contractualConditions)?j.contractualConditions:[]);
      setNotifyRecipients(Array.isArray(j.notifyRecipients)?j.notifyRecipients:[]);
      setEvidence((dj.versions||[]).filter((v:DynamicValue)=>v.published).map((v:DynamicValue)=>({
        id:String(v.id),
        label:`${docCodes.get(v.document_id)||v.document_id||''} / ${v.revision||''} — ${v.file_name||v.id}`,
      })));
      setSelectedId(prev=>keepId??(prev&&next.some(c=>c.id===prev)?prev:(next[0]?.id||null)));
    }catch(e:unknown){setLoadError(errorMessage(e))}
    finally{setLoading(false)}
  }
  useEffect(()=>{const timer=setTimeout(()=>{void load()},0);return ()=>clearTimeout(timer);},[]); // eslint-disable-line react-hooks/exhaustive-deps

  const selected=cases.find(c=>c.id===selectedId)||null;
  const data=selected?.data||{};
  const live=selected?.liveReadiness||{};
  const liveDims=Array.isArray(live.dimensions)&&live.dimensions.length?live.dimensions:(selected?.dimensions||[]).map((d:DynamicValue)=>({
    key:d.key,state:d.state,recorded:d.state,live:null,derived:false,detail:t(lang,'rdc.noLive','لا اشتقاق حي؛ استُخدم التقييم المسجل.'),source:[],
  }));
  const exceptions=Array.isArray(data.exceptions)?data.exceptions:[];
  const inspectionsList=Array.isArray(data.inspections)?data.inspections:[];
  const findingsList=Array.isArray(data.findings)?data.findings:[];
  const auditList=Array.isArray(data.recordsAudit)?data.recordsAudit:[];
  const snapshotsList=Array.isArray(data.readinessSnapshots)?data.readinessSnapshots:[];
  const finalReportsList=Array.isArray(data.finalReports)?data.finalReports:[];
  const latestReport=finalReportsList.length?finalReportsList[finalReportsList.length-1]:null;
  const regulatoryAssessment=data.regulatoryTransitionAssessment||null;
  const digitalHandover=data.digitalHandover||null;
  const auditSuggestions=recordsAuditRequirements(selected?.transitionType&&selected.transitionType!=='legacy_unconfirmed'?selected.transitionType:'');
  const leaseCase=selected?.transitionType==='lease_redelivery'||selected?.transitionType==='lessor_lessee_transition'||!!data.contractId||!selected?.transitionType||selected?.transitionType==='legacy_unconfirmed';
  const la=(leaseCase?(data.lessorAcceptance||{}):(data.receivingAcceptance||{}));
  const ho=data.handover||{};
  const fin=data.financial||{};
  const cu=data.custody||{};
  const canAct=permissions.includes('manage_technical')||permissions.includes('approve');
  const canSave=permissions.includes('manage_technical');
  const canReview=permissions.includes('review');
  const canApprove=permissions.includes('approve');
  const canSubmit=canAct&&selected?.state==='approved'&&selected?.stage!=='closed';
  const canReopen=canAct&&selected?.state==='approved'&&selected?.stage==='closed'&&permissions.includes('approve');
  const currentIndex=selected?stageIndex(selected.stage):-1;
  const nextStage=currentIndex>=0?redeliveryStages[currentIndex+1]:undefined;
  const priorStages=currentIndex>0?redeliveryStages.slice(0,currentIndex):[];
  const createLeaseBased=createForm.transitionType==='lease_redelivery'||createForm.transitionType==='lessor_lessee_transition';
  const createContracts=contracts.filter((c)=>c.aircraftId===createForm.aircraftId&&c.state==='approved');
  const createActiveCases=cases.filter((c:CaseItem)=>!!createForm.aircraftId&&c.aircraftId===createForm.aircraftId&&c.stage!=='closed'&&c.state!=='rejected');

  function chooseCase(id:string){
    setSelectedId(id);setForm({...EMPTY_FORMS[actionTab]});setEvidenceIds([]);setActionError('');setMessage('');
  }
  function openTab(key:ActionKey){
    setActionTab(key);setForm({...EMPTY_FORMS[key]});setEvidenceIds([]);setActionError('');setMessage('');
  }
  function setField(key:string,value:unknown){setForm(prev=>({...prev,[key]:value}))}
  function toggleEvidence(id:string,checked:boolean){setEvidenceIds(prev=>checked?[...prev,id]:prev.filter(x=>x!==id))}
  function requireEvidence(){if(!evidenceIds.length)throw Error(t(lang,'rdc.evidenceRequired','اختر دليلاً منشوراً واحداً على الأقل.'))}

  async function postAction(payload:Record<string,unknown>){
    if(!selected)return;
    setBusy(true);setActionError('');setMessage('');
    try{
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'case',id:selected.id,etag:selected.etag,data:payload})});
      const j:DynamicValue=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      setMessage(t(lang,'rdc.saved','تم حفظ إجراء الحالة.'));
      await load(selected.id);
    }catch(e:unknown){setActionError(errorMessage(e))}
    finally{setBusy(false)}
  }
  async function submitAction(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    try{
      let payload:Record<string,unknown>;
      if(actionTab==='advance')payload={action:'advance',note:String(form.note||'')};
      else if(actionTab==='correction')payload={action:'return_for_correction',targetStage:String(form.targetStage||''),note:String(form.note||'')};
      else if(actionTab==='dimension'){
        const state=String(form.state||'');
        if(state==='PASS'||state==='WAIVED')requireEvidence();
        payload={action:'dimension',key:String(form.dimension||''),state,note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='package'){
        const manifest=String(form.manifest||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>{
          const parts=line.split('|').map(x=>x.trim());
          return {fileName:parts[0]||'',versionId:parts[1]||'',sha256:parts[2]||'',size:Number(parts[3]||0)};
        });
        payload={action:'package',digest:String(form.digest||'').trim(),generatedAt:String(form.generatedAt||'').trim(),signed:!!form.signed,...(manifest.length?{manifest}:{})};
      }else if(actionTab==='conditions'){
        requireEvidence();
        payload={action:'condition_resolve',id:String(form.conditionId||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='lessor'){
        requireEvidence();
        payload={action:'lessor',state:String(form.state||''),decidedAt:String(form.decidedAt||''),note:String(form.note||''),evidenceVersionIds:evidenceIds,
          ...(form.state==='conditionally_accepted'?{conditions:String(form.conditions||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)}:{})};
      }else if(actionTab==='receiving'){
        requireEvidence();
        payload={action:'receiving_acceptance',state:String(form.state||''),party:String(form.party||''),decidedAt:String(form.decidedAt||''),note:String(form.note||''),evidenceVersionIds:evidenceIds,
          ...(form.state==='conditionally_accepted'?{conditions:String(form.conditions||'').split(/\r?\n/).map((x:string)=>x.trim()).filter(Boolean)}:{})};
      }else if(actionTab==='handover'){
        requireEvidence();
        const checklist=String(form.checklist||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>{const p=line.split('|').map(x=>x.trim());return {item:p[0]||'',status:p[1]||'ok',note:p.slice(2).join('|').trim()};});
        const inventory=String(form.inventory||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean).map(line=>{const p=line.split('|').map(x=>x.trim());return {item:p[0]||'',quantity:p[1]||'',note:p.slice(2).join('|').trim()};});
        payload={action:'handover',date:String(form.date||''),time:String(form.time||''),location:String(form.location||''),hours:form.hours,cycles:form.cycles,fuel:String(form.fuel||''),configuration:String(form.configuration||''),condition:String(form.condition||''),keysDocuments:String(form.keysDocuments||''),lessorRep:String(form.lessorRep||''),lesseeRep:String(form.lesseeRep||''),note:String(form.note||''),evidenceVersionIds:evidenceIds,...(checklist.length?{checklist}:{}),...(inventory.length?{inventory}:{})};
      }else if(actionTab==='financial'){
        requireEvidence();
        payload={action:'financial',state:String(form.state||''),outstanding:form.outstanding,currency:String(form.currency||''),calculatedAmount:form.calculatedAmount??'',approvedAmount:form.approvedAmount??'',disputedAmount:form.disputedAmount??'',settledAmount:form.settledAmount??'',linkedSettlementId:String(form.linkedSettlementId||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='custody'){
        if(form.state==='transferred')requireEvidence();
        payload={action:'custody',state:String(form.state||''),transferredAt:String(form.transferredAt||''),effectiveAt:String(form.effectiveAt||''),location:String(form.location||''),physicalPossession:String(form.physicalPossession||''),operationalResponsibility:String(form.operationalResponsibility||''),riskResponsibility:String(form.riskResponsibility||''),insuranceResponsibility:String(form.insuranceResponsibility||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='scope'){
        payload={action:'contract_scope_save',index:form.index===''||form.index===undefined?undefined:Number(form.index),kind:String(form.kind||''),reference:String(form.reference||''),description:String(form.description||'')};
      }else if(actionTab==='party'){
        payload={action:'party_save',index:form.index===''||form.index===undefined?undefined:Number(form.index),role:String(form.role||''),organization:String(form.organization||''),representative:String(form.representative||''),note:String(form.note||'')};
      }else if(actionTab==='responsibility'){
        payload={action:'responsibility_save',id:String(form.id||''),role:String(form.role||''),person:String(form.person||''),organization:String(form.organization||''),dueDate:String(form.dueDate||''),state:String(form.state||'open'),note:String(form.note||'')};
      }else if(actionTab==='milestone'){
        payload={action:'milestone_save',id:String(form.id||''),code:String(form.code||''),label:String(form.label||''),targetDate:String(form.targetDate||''),completedDate:String(form.completedDate||''),note:String(form.note||'')};
      }else if(actionTab==='notify'){
        payload={action:'notify',toUserId:String(form.toUserId||''),title:String(form.title||''),message:String(form.message||'')};
      }else if(actionTab==='inspection'){
        if(form.status==='completed')requireEvidence();
        payload={action:'inspection_save',id:String(form.id||''),scope:String(form.scope||''),method:String(form.method||''),plannedDate:String(form.plannedDate||''),performedDate:String(form.performedDate||''),inspector:String(form.inspector||''),organization:String(form.organization||''),reference:String(form.reference||''),status:String(form.status||'planned'),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='findingAdd'){
        payload={action:'finding_add',inspectionId:String(form.inspectionId||''),classification:String(form.classification||'observation'),severity:String(form.severity||'minor'),description:String(form.description||''),linkedDefectId:String(form.linkedDefectId||''),linkedWorkCardId:String(form.linkedWorkCardId||''),linkedTaskId:String(form.linkedTaskId||''),correctiveAction:String(form.correctiveAction||''),responsible:String(form.responsible||''),dueDate:String(form.dueDate||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='findingAct'){
        const nextState=String(form.state||'rectified');
        requireEvidence();
        if(nextState==='rectified')payload={action:'finding_update',id:String(form.id||''),state:'rectified',correctiveAction:String(form.correctiveAction||''),responsible:String(form.responsible||''),dueDate:String(form.dueDate||''),note:String(form.note||''),lessorResponse:String(form.lessorResponse||''),evidenceVersionIds:evidenceIds};
        else payload={action:'finding_verify',id:String(form.id||''),state:nextState,reinspectionDate:String(form.reinspectionDate||''),reinspectionBy:String(form.reinspectionBy||''),reinspectionResult:String(form.reinspectionResult||''),reinspectionNote:String(form.reinspectionNote||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='audit'){
        if(form.state==='complete')requireEvidence();
        payload={action:'records_audit_save',category:String(form.category||'aircraft_logbooks'),applicability:String(form.applicability||'required'),requirementSource:String(form.requirementSource||''),reference:String(form.reference||''),state:String(form.state||'pending'),note:String(form.note||''),findings:String(form.findings||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='regulatory'){
        requireEvidence();
        payload={action:'regulatory_assessment',fromAuthority:String(form.fromAuthority||''),fromCountry:String(form.fromCountry||''),toAuthority:String(form.toAuthority||''),toCountry:String(form.toCountry||''),summary:String(form.summary||''),sourceReferences:String(form.sourceReferences||'').split(/\r?\n/).map((x:string)=>x.trim()).filter(Boolean),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='digital'){
        if(['verified','failed'].includes(String(form.verification||'')))requireEvidence();
        payload={action:'digital_receipt',recipient:String(form.recipient||''),recipientType:String(form.recipientType||''),deliveredAt:String(form.deliveredAt||''),receiptAt:String(form.receiptAt||''),verification:String(form.verification||'pending'),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='snapshot'){
        payload={action:'readiness_snapshot',reason:String(form.reason||'')};
      }else if(actionTab==='finalReport'){
        payload={action:'final_report',note:String(form.note||'')};
      }else if(actionTab==='reopen'){
        payload={action:'reopen',note:String(form.note||'')};
      }else{
        requireEvidence();
        payload={action:'exception_decide',id:String(form.exceptionId||''),decision:String(form.decision||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }
      await postAction(payload);
    }catch(err:unknown){setActionError(errorMessage(err))}
  }
  async function submitCost(e:FormEvent<HTMLFormElement>){e.preventDefault();await postAction({action:'cost_add',category:String(costForm.category||''),estimated:Number(costForm.estimated||0),actual:Number(costForm.actual||0),currency:String(costForm.currency||'USD'),note:String(costForm.note||'')});setCostForm({})}
  async function submitFollow(e:FormEvent<HTMLFormElement>){e.preventDefault();await postAction({action:'follow_up_add',title:String(followForm.title||''),note:String(followForm.note||''),dueDate:String(followForm.dueDate||''),responsible:String(followForm.responsible||'')});setFollowForm({})}
  async function submitAddException(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    await postAction({action:'exception_add',ref:String(form.ref||''),description:String(form.description||''),reason:String(form.reason||''),responsible:String(form.responsible||''),dueDate:String(form.dueDate||'')});
  }
  async function submitDecideException(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    try{
      requireEvidence();
      await postAction({action:'exception_decide',id:String(form.exceptionId||''),decision:String(form.decision||''),note:String(form.note||''),evidenceVersionIds:evidenceIds});
    }catch(err:unknown){setActionError(errorMessage(err))}
  }

  const selectedContractId=String(data.contractId||'');
  const selectedAmendments=amendments.filter((r)=>String(r?.data?.contractId||'')===selectedContractId);
  const selectedConditions=conditionsList.filter((r)=>String(r?.data?.contractId||'')===selectedContractId);
  const amendmentTimeline=contractAmendmentTimeline(selectedAmendments.map((r:DynamicValue)=>({id:r.id,code:r.code,state:r.state,kind:'contract_amendment',data:r.data||{}})));
  const conditionMatrix=contractualConditionsMatrix(selectedConditions.map((r:DynamicValue)=>({id:r.id,code:r.code,state:r.state,kind:'contractual_condition',data:r.data||{}})));

  async function saveAmendment(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!selected||!selectedContractId)return;
    setGovBusy(true);setGovError('');
    try{
      const clauses=amendmentForm.clauses.split('\n').map((line:string)=>{
        const parts=line.split('|');
        return {clause:String(parts[0]||'').trim(),version:String(parts[1]||'').trim()||'v1',text:parts.slice(2).join('|').trim(),previousText:''};
      }).filter((c)=>c.clause&&c.text);
      if(!clauses.length)throw Error(t(lang,'rdc.amendmentClausesRequired','أدخل بندًا واحدًا على الأقل (clause | version | text).'));
      const payload={
        contractId:selectedContractId,
        contractReference:String(data.contractReference||''),
        aircraftId:String(data.aircraftId||''),
        reference:String(amendmentForm.reference||'').trim(),
        amendmentType:String(amendmentForm.amendmentType||'amendment'),
        effectiveDate:String(amendmentForm.effectiveDate||'').trim(),
        signedDate:String(amendmentForm.signedDate||'').trim(),
        title:String(amendmentForm.title||'').trim(),
        summary:String(amendmentForm.summary||'').trim(),
        clauses,
        notes:String(amendmentForm.notes||'').trim(),
        evidenceVersionIds:evidenceIds,
      };
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',kind:'contract_amendment',data:payload})});
      const j:DynamicValue=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      setAmendmentForm({reference:'',amendmentType:'amendment',effectiveDate:'',signedDate:'',title:'',summary:'',clauses:'',notes:''});
      setEvidenceIds([]);
      await load(selected.id);
    }catch(err:unknown){setGovError(errorMessage(err))}
    finally{setGovBusy(false)}
  }

  async function saveCondition(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(!selected||!selectedContractId)return;
    setGovBusy(true);setGovError('');
    try{
      const payload={
        contractId:selectedContractId,
        contractReference:String(data.contractReference||''),
        aircraftId:String(data.aircraftId||''),
        code:String(conditionForm.code||'').trim(),
        clause:String(conditionForm.clause||'').trim(),
        title:String(conditionForm.title||'').trim(),
        description:String(conditionForm.description||'').trim(),
        category:String(conditionForm.category||'technical'),
        comparator:String(conditionForm.comparator||'none'),
        threshold:conditionForm.threshold===''?null:Number(conditionForm.threshold),
        thresholdMax:conditionForm.thresholdMax===''?null:Number(conditionForm.thresholdMax),
        unit:String(conditionForm.unit||'none'),
        evidenceRequired:!!conditionForm.evidenceRequired,
        waived:!!conditionForm.waived,
        waiverReason:String(conditionForm.waiverReason||'').trim(),
        evidenceVersionIds:evidenceIds,
      };
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',kind:'contractual_condition',data:payload})});
      const j:DynamicValue=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      setConditionForm({code:'',clause:'',title:'',description:'',category:'technical',comparator:'none',threshold:'',thresholdMax:'',unit:'none',evidenceRequired:true,waived:false,waiverReason:''});
      setEvidenceIds([]);
      await load(selected.id);
    }catch(err:unknown){setGovError(errorMessage(err))}
    finally{setGovBusy(false)}
  }

  async function workflowGovernance(kind:string,id:string,etag:string,action:string){
    if(!selected)return;
    setGovBusy(true);setGovError('');
    try{
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,kind,id,etag})});
      const j:DynamicValue=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      await load(selected.id);
    }catch(err:unknown){setGovError(errorMessage(err))}
    finally{setGovBusy(false)}
  }

  function setCreateField(key:string,value:unknown){setCreateForm(prev=>({...prev,[key]:value}))}
  function chooseCreateAircraft(id:string){const a=aircraft.find((x:DynamicValue)=>x.id===id);setCreateForm(prev=>({...prev,aircraftId:id,contractId:'',relatedCaseId:'',concurrentJustification:'',currentOwner:String(a?.owner||''),currentOperator:String(a?.operator||''),receivingOwner:'',receivingOperator:'',lessee:''}))}
  function changeCreateType(type:string){setCreateForm(prev=>({...prev,transitionType:type,contractId:'',caseType:type==='lease_redelivery'?'end_of_lease':type==='lessor_lessee_transition'?'lessor_change':'',relatedCaseId:'',concurrentJustification:''}))}
  function buildCreatePayload(){
    const parties:{role:string;organization:string}[]=[];
    if(createForm.transitionType==='lease_redelivery'){
      if(String(createForm.lessee||'').trim())parties.push({role:'lessee',organization:String(createForm.lessee).trim()});
    }else if(createForm.transitionType==='ownership_transfer'){
      if(String(createForm.currentOwner||'').trim())parties.push({role:'owner',organization:String(createForm.currentOwner).trim()});
      if(String(createForm.currentOperator||'').trim())parties.push({role:'operator',organization:String(createForm.currentOperator).trim()});
      if(String(createForm.receivingOwner||'').trim())parties.push({role:'receiving_owner',organization:String(createForm.receivingOwner).trim()});
    }else if(createForm.transitionType==='operator_transition'){
      if(String(createForm.currentOwner||'').trim())parties.push({role:'owner',organization:String(createForm.currentOwner).trim()});
      if(String(createForm.currentOperator||'').trim())parties.push({role:'operator',organization:String(createForm.currentOperator).trim()});
      if(String(createForm.receivingOperator||'').trim())parties.push({role:'receiving_operator',organization:String(createForm.receivingOperator).trim()});
    }else if(createForm.transitionType==='lessor_lessee_transition'){
      if(String(createForm.lessee||'').trim())parties.push({role:'lessee',organization:String(createForm.lessee).trim()});
    }else if(String(createForm.counterpartyOrg||'').trim()){
      parties.push({role:String(createForm.counterpartyRole||'other'),organization:String(createForm.counterpartyOrg).trim()});
    }
    const contractScope=createForm.transitionType==='other_contractual_transition'?[{kind:String(createForm.scopeKind||'other'),reference:String(createForm.scopeReference||'').trim(),description:String(createForm.scopeDescription||'').trim()}]:[];
    const payload:Record<string,unknown>={
      transitionType:createForm.transitionType,
      aircraftId:createForm.aircraftId,
      contractId:createForm.contractId||'',
      effectiveRedeliveryDate:createForm.effectiveRedeliveryDate,
      caseManager:String(createForm.caseManager||'').trim(),
      lessee:String(createForm.lessee||'').trim(),
      location:String(createForm.location||'').trim(),
      notes:String(createForm.notes||'').trim(),
      parties, contractScope, evidenceVersionIds:createEvidenceIds,
    };
    if(['lease_redelivery','lessor_lessee_transition'].includes(createForm.transitionType))payload.caseType=createForm.caseType;
    if(createForm.relatedCaseId){payload.relatedCaseId=createForm.relatedCaseId;payload.concurrentJustification=String(createForm.concurrentJustification||'').trim();}
    return payload;
  }
  async function submitCreate(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    setCreateBusy(true);setCreateError('');setMessage('');
    try{
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'save',kind:'redelivery_case',data:buildCreatePayload()})});
      const j:DynamicValue=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||'The transition case could not be saved.');
      setMessage('Transition case draft saved.');
      setShowCreate(false);setCreateForm({...EMPTY_CREATE});setCreateEvidenceIds([]);
      await load(j.id||selectedId||undefined);
    }catch(err:unknown){setCreateError(errorMessage(err))}
    finally{setCreateBusy(false)}
  }
  async function workflowCase(action:string,reason?:string){
    if(!selected)return;
    setBusy(true);setActionError('');setMessage('');
    try{
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,kind:'redelivery_case',id:selected.id,etag:selected.etag,rejectionReason:reason||''})});
      const j:DynamicValue=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      setMessage(t(lang,'rdc.saved','تم حفظ إجراء الحالة.'));
      await load(selected.id);
    }catch(e:unknown){setActionError(errorMessage(e))}
    finally{setBusy(false)}
  }

  const evidencePicker=()=><div className="configblock">
    <h4>{t(lang,'rdc.evidence','الأدلة المنشورة')}</h4>
    <p className="hint">{t(lang,'rdc.evidenceHint','اختر إصدارات المستندات المنشورة التي يتطلبها الإجراء.')}</p>
    {evidence.length?<div className="checksrow">{evidence.map(v=><label className="check" key={v.id}><input type="checkbox" checked={evidenceIds.includes(v.id)} onChange={e=>toggleEvidence(v.id,e.target.checked)}/>{v.label}</label>)}</div>:<p className="hint">{t(lang,'rdc.noEvidence','لا توجد إصدارات مستندات منشورة متاحة.')}</p>}
  </div>;

  return <div className="modulegrid">
    <div className="modulehero">
      <div>
        <span className="eyebrow">AIRCRAFT TRANSITION MANAGEMENT</span>
        <h2>{t(lang,'rdc.title','حالات إرجاع الطائرات')}</h2>
        <p>{t(lang,'rdc.desc','تابع حالات إرجاع الطائرات عبر مراحلها، واعرض الجاهزية المسجلة والحية، ونفّذ قرارات المؤجر والتسليم والتسوية المالية والحيازة والاستثناءات.')}</p>
      </div>
      <span className="modulecount">{cases.length}<small>{t(lang,'rdc.cases','حالات')}</small></span>
    </div>

    {loadError&&<div className="error" role="alert">{loadError} <button type="button" className="secondary" onClick={()=>void load(selectedId||undefined)} disabled={loading||busy}>{t(lang,'rdc.refresh','تحديث')}</button></div>}
    {message&&<div className="notice" role="status">{message}</div>}
    {actionError&&<div className="error" role="alert">{actionError}</div>}

    <div className="opactions" style={{flexWrap:'wrap',gap:8}}>
      <label>{t(lang,'rdc.selectCase','الحالة')}<select value={selectedId||''} onChange={e=>chooseCase(e.target.value)} disabled={loading||busy}>
        {!cases.length&&<option value="">—</option>}
        {cases.map(c=><option key={c.id} value={c.id}>{c.caseReference||c.id} — {stageText(c.stage)}</option>)}
      </select></label>
      {canSave&&<button type="button" className="primary" aria-expanded={showCreate} onClick={()=>{setShowCreate(v=>!v);setCreateError('');}} disabled={loading||busy}>{showCreate?'Close new case form':'New transition case'}</button>}
    </div>

    {loading&&!cases.length&&<p>{t(lang,'rdc.loading','جارٍ التحميل…')}</p>}
    {!loading&&!cases.length&&!loadError&&!showCreate&&<section className="panel modulepanel"><p>{t(lang,'rdc.empty','لا توجد حالات إرجاع مسجلة.')}</p></section>}

    {showCreate&&canSave&&<section className="panel modulepanel">
      <div className="sectionhead"><div><span className="eyebrow">NEW CASE</span><h2>Create transition case</h2><p>Select the transition type. Only the fields that apply are requested. The draft then follows the normal review and approval workflow.</p></div></div>
      {createError&&<div className="error" role="alert">{createError}</div>}
      <form onSubmit={submitCreate}>
        <div className="formgrid">
          <label>Transition type<select required value={createForm.transitionType} onChange={e=>changeCreateType(e.target.value)}>
            {Object.entries(transitionTypes).map(([key,label])=><option key={key} value={key}>{label}</option>)}
          </select></label>
          <label>Aircraft<select required value={createForm.aircraftId} onChange={e=>chooseCreateAircraft(e.target.value)}>
            <option value="">—</option>
            {aircraft.map((a:DynamicValue)=><option key={a.id} value={a.id}>{a.name||a.id}{a.msn?` · MSN ${a.msn}`:''}</option>)}
          </select></label>
          <label>{createLeaseBased?'Approved lease contract':'Lease contract (optional)'}<select required={createLeaseBased} value={createForm.contractId} onChange={e=>setCreateField('contractId',e.target.value)}>
            <option value="">{createLeaseBased?'—':'None (no lease contract)'}</option>
            {createContracts.map((c:DynamicValue)=><option key={c.id} value={c.id}>{c.reference||c.code} — {c.lessor||''}</option>)}
          </select></label>
          {createForm.transitionType==='lease_redelivery'&&<label>Lease case type<select value={createForm.caseType} onChange={e=>setCreateField('caseType',e.target.value)}>
            <option value="end_of_lease">End-of-Lease Redelivery</option>
            <option value="early_termination">Early Lease Termination</option>
            <option value="extension_redelivery">Lease Extension Followed by Redelivery</option>
          </select></label>}
          {createForm.transitionType==='lessor_lessee_transition'&&<label>Lease change type<select value={createForm.caseType} onChange={e=>setCreateField('caseType',e.target.value)}>
            <option value="lessor_change">Change of Lessor</option>
            <option value="lessee_change">Change of Lessee or Operator</option>
          </select></label>}
          <label>Effective transition date<input type="date" required value={createForm.effectiveRedeliveryDate} onChange={e=>setCreateField('effectiveRedeliveryDate',e.target.value)}/></label>
          <label>Case manager<input maxLength={160} value={createForm.caseManager} onChange={e=>setCreateField('caseManager',e.target.value)}/></label>
          <label>Location<input maxLength={160} value={createForm.location} onChange={e=>setCreateField('location',e.target.value)}/></label>
          {createLeaseBased&&<label>{createForm.transitionType==='lessor_lessee_transition'?'Receiving lessee':'Lessee / operator'}<input required={createForm.transitionType==='lessor_lessee_transition'} maxLength={160} value={createForm.lessee} onChange={e=>setCreateField('lessee',e.target.value)}/></label>}
          {createForm.transitionType==='ownership_transfer'&&<>
            <label>Current owner<input maxLength={160} value={createForm.currentOwner} onChange={e=>setCreateField('currentOwner',e.target.value)}/></label>
            <label>Receiving owner<input required maxLength={160} value={createForm.receivingOwner} onChange={e=>setCreateField('receivingOwner',e.target.value)}/></label>
            <label>Current operator<input maxLength={160} value={createForm.currentOperator} onChange={e=>setCreateField('currentOperator',e.target.value)}/></label>
          </>}
          {createForm.transitionType==='operator_transition'&&<>
            <label>Current operator<input maxLength={160} value={createForm.currentOperator} onChange={e=>setCreateField('currentOperator',e.target.value)}/></label>
            <label>Receiving operator<input required maxLength={160} value={createForm.receivingOperator} onChange={e=>setCreateField('receivingOperator',e.target.value)}/></label>
            <label>Current owner<input maxLength={160} value={createForm.currentOwner} onChange={e=>setCreateField('currentOwner',e.target.value)}/></label>
          </>}
          {createForm.transitionType==='other_contractual_transition'&&<>
            <label>Counterparty role<select value={createForm.counterpartyRole} onChange={e=>setCreateField('counterpartyRole',e.target.value)}>
              {Object.entries(partyRoles).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>Counterparty organization<input maxLength={160} value={createForm.counterpartyOrg} onChange={e=>setCreateField('counterpartyOrg',e.target.value)}/></label>
            <label>Contract scope kind<select value={createForm.scopeKind} onChange={e=>setCreateField('scopeKind',e.target.value)}>
              {Object.entries(contractScopeKinds).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select></label>
            <label>Contract scope reference<input required maxLength={120} value={createForm.scopeReference} onChange={e=>setCreateField('scopeReference',e.target.value)}/></label>
            <label>Contract scope description<textarea maxLength={1000} value={createForm.scopeDescription} onChange={e=>setCreateField('scopeDescription',e.target.value)}/></label>
          </>}
          {!!createActiveCases.length&&<>
            <label>Related active case<select required value={createForm.relatedCaseId} onChange={e=>setCreateField('relatedCaseId',e.target.value)}>
              <option value="">—</option>
              {createActiveCases.map((c:CaseItem)=><option key={c.id} value={c.id}>{c.caseReference||c.id} — {stageText(c.stage)}</option>)}
            </select></label>
            <label>Concurrent transition justification<textarea required maxLength={1000} value={createForm.concurrentJustification} onChange={e=>setCreateField('concurrentJustification',e.target.value)}/></label>
          </>}
          <label>Notes<textarea maxLength={2000} value={createForm.notes} onChange={e=>setCreateField('notes',e.target.value)}/></label>
        </div>
        <div className="configblock"><strong>Published evidence</strong><p className="hint">Select at least one published document version. Case submission and approval require it.</p><div className="checksrow">{evidence.map((v:any)=><label className="check" key={v.id}><input type="checkbox" checked={createEvidenceIds.includes(v.id)} onChange={e=>setCreateEvidenceIds(prev=>e.target.checked?[...prev,v.id]:prev.filter(id=>id!==v.id))}/>{v.file_name} / Rev {v.revision}</label>)}</div>{!evidence.length&&<p className="hint">No published evidence found. Publish source documents in the document library first.</p>}</div>
        {!!createActiveCases.length&&<p className="hint">This aircraft has an active transition case. Link the new case to it and record why both transitions run together. The case approval records the justification.</p>}
        <p className="hint">Creating saves a draft. Use Submit for review, Review and Approve on the case to complete approval.</p>
        <button type="submit" className="primary" disabled={createBusy}>{createBusy?'Saving…':'Save draft case'}</button>
      </form>
    </section>}

    {selected&&<>
      <section className="panel modulepanel">
        <div className="sectionhead">
          <div>
            <span className="eyebrow">{selected.contractReference||'AIRCRAFT TRANSITION'}</span>
            <h2>{selected.caseReference||selected.id}</h2>
            <p>{aircraftName(selected.aircraftId||'')} · {selected.transitionType&&selected.transitionType!=='legacy_unconfirmed'?trText(selected.transitionType):caseTypeText(selected.caseType||'')}</p>
          </div>
          <div style={{display:'flex',gap:6,flexWrap:'wrap',justifyContent:'flex-end'}}>
            <span className={'badge '+(selected.stage==='closed'?'ok':'soon')}>{stageText(selected.stage)}</span>
            <span className={'badge '+badgeClass(selected.state)}>{stateText(selected.state)}</span>
            <span className={'badge '+badgeClass(selected.readiness||'PENDING')}>{t(lang,'rdc.recordedReadiness','الجاهزية المسجلة')}: {stateText(selected.readiness||'PENDING')}</span>
            <span className={'badge '+badgeClass(live.overall||'PENDING')}>{t(lang,'rdc.liveReadiness','الجاهزية الحية')}: {live.error?t(lang,'rdc.liveUnavailable','تعذر اشتقاق الجاهزية الحية'):stateText(live.overall||'PENDING')}</span>
          </div>
        </div>
        <div className="programmeta">
          <div><small>{t(lang,'rdc.aircraft','الطائرة')}</small><strong>{aircraftName(selected.aircraftId||'')}</strong></div>
          <div><small>{t(lang,'rdc.contract','عقد الإيجار')}</small><strong>{selected.contractReference||'—'}</strong></div>
          <div><small>{t(lang,'rdc.lessor','المؤجر')}</small><strong>{selected.lessor||'—'}</strong></div>
          <div><small>{t(lang,'rdc.lessee','المستأجر / المشغل')}</small><strong>{selected.lessee||'—'}</strong></div>
          <div><small>{t(lang,'rdc.redeliveryDate','تاريخ الإرجاع الفعلي المعتمد')}</small><strong>{selected.effectiveRedeliveryDate||'—'}</strong></div>
          <div><small>{t(lang,'rdc.originalDate','تاريخ الإرجاع التعاقدي')}</small><strong>{selected.originalRedeliveryDate||'—'}</strong></div>
          <div><small>{t(lang,'rdc.manager','مدير الحالة')}</small><strong>{data.caseManager||'—'}</strong></div>
          <div><small>{t(lang,'rdc.reopenCount','عدد إعادة الفتح')}</small><strong>{selected.reopenCount??0}</strong></div>
          <div><small>{t(lang,'rdc.openExceptions','الاستثناءات المفتوحة')}</small><strong>{selected.openExceptions??exceptions.filter((e:DynamicValue)=>e.state==='open').length}</strong></div>
        </div>
        {selected.legacyTransitionUnconfirmed&&<p className="hint">Legacy aircraft transfer case. Confirm whether this is an ownership transfer or an operator transition when the case is next saved.</p>}
        {selected.state!=='approved'&&<div className="opactions" style={{marginTop:8}}>
          {selected.state==='draft'&&canSave&&<button type="button" className="primary" disabled={busy} onClick={()=>void workflowCase('submit')}>Submit for review</button>}
          {selected.state==='submitted'&&canReview&&<button type="button" className="secondary" disabled={busy} onClick={()=>void workflowCase('review')}>Review</button>}
          {selected.state==='reviewed'&&canApprove&&<button type="button" className="primary" disabled={busy} onClick={()=>void workflowCase('approve')}>Approve</button>}
          {(selected.state==='submitted'||selected.state==='reviewed')&&(canReview||canApprove)&&<button type="button" className="secondary" disabled={busy} onClick={()=>{setShowReject(v=>!v);setRejectReason('');}}>{showReject?'Cancel reject':'Reject'}</button>}
          <span className="hint">Case approval: {stateText(selected.state)}</span>
        </div>}
        {showReject&&(selected.state==='submitted'||selected.state==='reviewed')&&(canReview||canApprove)&&<div className="opactions" style={{marginTop:8}}>
          <textarea value={rejectReason} onChange={e=>setRejectReason(e.target.value)} placeholder="Rejection reason (required)" rows={3} style={{width:'100%'}} />
          <button type="button" className="primary" disabled={busy||rejectReason.trim().length<3} onClick={async()=>{await workflowCase('reject',rejectReason.trim());setShowReject(false);setRejectReason('');}}>Confirm reject</button>
        </div>}
      </section>

      <section className="panel modulepanel">
        <div className="sectionhead">
          <h2>{t(lang,'rdc.liveReadiness','الجاهزية الحية')}</h2>
          <span className={'badge '+badgeClass(live.overall||'PENDING')}>{live.error?t(lang,'rdc.liveUnavailable','تعذر اشتقاق الجاهزية الحية'):stateText(live.overall||'PENDING')}</span>
        </div>
        {live.error&&<div className="error" role="alert">{live.error}</div>}
        {Array.isArray(live.blockers)&&live.blockers.length>0&&<div className="configblock">
          <h4>{t(lang,'rdc.blockers','موانع الجاهزية الحية')}</h4>
          <ul className="plainlist">{live.blockers.map((key:string)=><li key={key}><AlertTriangle size={14} style={{verticalAlign:'middle'}}/> {dimText(key)} <span className="mono">({key})</span></li>)}</ul>
        </div>}
        <div className="tablewrap"><table>
          <thead><tr>
            <th>{t(lang,'rdc.dimension','البعد')}</th>
            <th>{t(lang,'rdc.effective','الحالة الفعلية')}</th>
            <th>Applicable</th>
            <th>Basis</th>
            <th>{t(lang,'rdc.live','الحالة الحية')}</th>
            <th>{t(lang,'rdc.recorded','الحالة المسجلة')}</th>
            <th>{t(lang,'rdc.detail','التفصيل')}</th>
            <th>{t(lang,'rdc.source','المصدر')}</th>
          </tr></thead>
          <tbody>
            {liveDims.map((d:DynamicValue)=><tr key={d.key}>
              <td><strong>{dimText(d.key)}</strong><small className="mono">{d.key}</small></td>
              <td><span className={'badge '+badgeClass(d.state)}>{stateText(d.state)}</span></td>
              <td>{d.applicable===false?<><span className="badge soon">Not applicable by rule</span><small>{d.applicabilityReason||''}</small></>:<span className="badge ok">Applicable</span>}</td>
              <td>{d.basis?<span className="badge unknown">{humanize(d.basis)}</span>:'—'}</td>
              <td>{d.live?<span className={'badge '+badgeClass(d.live)}>{stateText(d.live)}</span>:<small>{t(lang,'rdc.noLive','لا اشتقاق حي؛ استُخدم التقييم المسجل.')}</small>}</td>
              <td>{d.recorded?<span className={'badge '+badgeClass(d.recorded)}>{stateText(d.recorded)}</span>:'—'}</td>
              <td>{d.detail||'—'}</td>
              <td>{Array.isArray(d.source)&&d.source.length?d.source.join(', '):'—'}</td>
            </tr>)}
          </tbody>
        </table></div>
      </section>

      <section className="panel modulepanel">
        <div className="sectionhead"><h2>{t(lang,'rdc.caseStatus','حالة السجلات')}</h2></div>
        <div className="programmeta">
          <div>
            <small>{leaseCase?'Lessor acceptance':'Receiving-party acceptance'}</small>
            <strong><span className={'badge '+badgeClass(la.state||'not_submitted')}>{stateText(la.state||'not_submitted')}</span></strong>
            {la.decidedAt&&<small>{stateText('submitted')} {la.decidedAt}</small>}
            {!!(la.conditions&&la.conditions.length)&&<ul className="plainlist">{la.conditions.map((c:DynamicValue)=><li key={c.id}>{c.text} <span className={'badge '+(c.resolved?'ok':'soon')}>{stateText(c.resolved?'resolved':'unresolved')}</span></li>)}</ul>}
          </div>
          <div>
            <small>{t(lang,'rdc.handoverState','التسليم الفعلي')}</small>
            <strong><span className={'badge '+badgeClass(ho.state||'pending')}>{stateText(ho.state||'pending')}</span></strong>
            {ho.date&&<small>{ho.date} · {ho.location||'—'} · {ho.hours??'—'} FH · {ho.cycles??'—'} FC</small>}
          </div>
          <div>
            <small>{t(lang,'rdc.financialState','التسوية المالية')}</small>
            <strong><span className={'badge '+badgeClass(fin.state||'pending')}>{stateText(fin.state||'pending')}</span></strong>
            <small>{t(lang,'rdc.outstanding','المبلغ المعلق')}: {fmtAmount(fin.outstanding)}</small>
          </div>
          <div>
            <small>{t(lang,'rdc.custodyState','الحيازة')}</small>
            <strong><span className={'badge '+badgeClass(cu.state||'with_lessee')}>{stateText(cu.state||'with_lessee')}</span></strong>
            {cu.transferredAt&&<small>{cu.transferredAt} · {cu.location||'—'}</small>}
          </div>
          <div>
            <small>{t(lang,'rdc.packageState','حزمة الإرجاع')}</small>
            <strong><span className={'badge '+(data.package?.digest?'ok':'soon')}>{data.package?.digest?t(lang,'rdc.packageRegistered','مسجلة'):t(lang,'rdc.packageMissing','غير مسجلة')}</span></strong>
            {data.package?.digest&&<small><span className="mono">{String(data.package.digest).slice(0,12)}…</span> · {data.package.signed?t(lang,'rdc.packageSignedTag','موقعة'):t(lang,'rdc.packageUnsignedTag','غير موقعة')}{data.package.generatedAt?` · ${data.package.generatedAt}`:''}</small>}
          </div>
          <div>
            <small>{t(lang,'rdc.closedState','إغلاق الحالة')}</small>
            <strong><span className={'badge '+(data.closure?'ok':'soon')}>{data.closure?stateText('closed'):stateText('open')}</span></strong>
            {data.closure?.closedAt&&<small>{data.closure.closedAt} · {data.closure.closedBy||''}</small>}
          </div>
        </div>
        <h4>{t(lang,'rdc.exceptions','الاستثناءات')}</h4>
        {exceptions.length?<div className="tablewrap"><table>
          <thead><tr><th>{t(lang,'rdc.exRef','مرجع الاستثناء')}</th><th>{t(lang,'rdc.exDescription','الوصف')}</th><th>{t(lang,'rdc.exReason','السبب')}</th><th>{t(lang,'rdc.exResponsible','المسؤول')}</th><th>{t(lang,'rdc.exDueDate','تاريخ الاستحقاق')}</th><th>{t(lang,'rdc.decision','القرار')}</th></tr></thead>
          <tbody>{exceptions.map((e:DynamicValue)=><tr key={e.id}>
            <td>{e.ref}<small className="mono">{e.id}</small></td>
            <td>{e.description}</td>
            <td>{e.reason}</td>
            <td>{e.responsible||'—'}</td>
            <td>{e.dueDate||'—'}</td>
            <td><span className={'badge '+badgeClass(e.state)}>{stateText(e.state)}</span>{e.decisionNote&&<small>{e.decisionNote}</small>}</td>
          </tr>)}</tbody>
        </table></div>:<p>{t(lang,'rdc.noExceptions','لا توجد استثناءات مسجلة.')}</p>}
      </section>

      <section className="panel modulepanel">
        <div className="sectionhead"><div><h2>Technical assessment, inspections and records</h2><p>Live values come from authoritative records. Inspections, findings, records audit, regulatory assessment and digital receipt are recorded, evidence-backed events shown separately.</p></div></div>
        <div className="programmeta">
          <div><small>Inspections completed</small><strong>{inspectionsList.filter((x:DynamicValue)=>x.status==='completed').length}/{inspectionsList.length}</strong></div>
          <div><small>Open findings</small><strong>{findingsList.filter((f:DynamicValue)=>['open','rectified'].includes(String(f.state))).length}</strong></div>
          <div><small>Records audit gaps</small><strong>{auditList.filter((a:DynamicValue)=>a.state==='gap'&&a.applicability!=='not_required').length}</strong></div>
          <div><small>Readiness snapshots</small><strong>{snapshotsList.length}</strong></div>
        </div>
        <div className="configblock"><h4>Physical inspections</h4>
          {inspectionsList.length?<div className="tablewrap"><table>
            <thead><tr><th>Scope</th><th>Status</th><th>Planned</th><th>Performed</th><th>Inspector / organization</th><th>Reference</th></tr></thead>
            <tbody>{inspectionsList.map((x:DynamicValue)=><tr key={x.id}>
              <td>{x.scope}<small className="mono">{x.id}</small></td>
              <td><span className={'badge '+badgeClass(x.status)}>{stateText(x.status)}</span></td>
              <td>{x.plannedDate||'—'}</td><td>{x.performedDate||'—'}</td>
              <td>{[x.inspector,x.organization].filter(Boolean).join(' · ')||'—'}</td><td>{x.reference||'—'}</td>
            </tr>)}</tbody>
          </table></div>:<p className="hint">No physical inspection recorded.</p>}
        </div>
        <div className="configblock"><h4>Findings (linked to existing defect, work card or task records; no duplicate defect records)</h4>
          {findingsList.length?<div className="tablewrap"><table>
            <thead><tr><th>Description</th><th>Class / severity</th><th>State</th><th>Linked record</th><th>Corrective action / responsible</th><th>Reinspection</th></tr></thead>
            <tbody>{findingsList.map((f:DynamicValue)=><tr key={f.id}>
              <td>{f.description}<small className="mono">{f.id}</small></td>
              <td>{findingClasses[f.classification]||humanize(f.classification)} · {findingSeverities[f.severity]||humanize(f.severity)}</td>
              <td><span className={'badge '+badgeClass(f.state)}>{findingStates[f.state]||stateText(f.state)}</span>{f.verifiedBy&&<small>{f.verifiedBy} {f.verifiedAt||''}</small>}</td>
              <td>{[f.linkedDefectId&&`Defect ${f.linkedDefectId}`,f.linkedWorkCardId&&`Work card ${f.linkedWorkCardId}`,f.linkedTaskId&&`Task ${f.linkedTaskId}`].filter(Boolean).join(' · ')||'—'}</td>
              <td>{f.correctiveAction||'—'}{f.responsible?` · ${f.responsible}`:''}{f.dueDate?` · ${f.dueDate}`:''}{f.lessorResponse?` · ${t(lang,'rdc.lessorResponse','رد المؤجر على النتيجة')}: ${f.lessorResponse}`:''}</td>
              <td>{f.reinspection?[f.reinspection.date,f.reinspection.result,f.reinspection.by].filter(Boolean).join(' · '):'—'}</td>
            </tr>)}</tbody>
          </table></div>:<p className="hint">No inspection findings recorded.</p>}
        </div>
        <div className="configblock"><h4>Technical records audit</h4>
          {auditList.length?<div className="tablewrap"><table>
            <thead><tr><th>Category</th><th>Applicability</th><th>State</th><th>Requirement source / reference</th><th>Notes</th></tr></thead>
            <tbody>{auditList.map((a:DynamicValue)=><tr key={a.id}>
              <td>{recordAuditCategories[a.category]||humanize(a.category)}<small className="mono">{a.category}</small></td>
              <td>{recordAuditApplicabilities[a.applicability]||humanize(a.applicability)}{a.confirmedBy&&<small>Confirmed by {a.confirmedBy} {a.confirmedAt||''}</small>}</td>
              <td><span className={'badge '+badgeClass(a.state)}>{recordAuditStates[a.state]||stateText(a.state)}</span>{a.verifiedBy&&<small>{a.verifiedBy} {a.verifiedAt||''}</small>}</td>
              <td>{[a.requirementSource,a.reference].filter(Boolean).join(' · ')||'—'}</td>
              <td>{[a.note,a.findings].filter(Boolean).join(' · ')||'—'}</td>
            </tr>)}</tbody>
          </table></div>:<p className="hint">No records audit entries recorded. Suggested categories for this transition type: {auditSuggestions.map(k=>recordAuditCategories[k]||k).join(', ')}</p>}
          <p className="hint">Suggested categories are conditional, not a universal checklist. Marking a category not required needs a documented reason and approver confirmation.</p>
        </div>
        <div className="configblock"><h4>Regulatory transition assessment</h4>
          {regulatoryAssessment?<p><strong>{regulatoryAssessment.fromAuthority} ({regulatoryAssessment.fromCountry}) → {regulatoryAssessment.toAuthority} ({regulatoryAssessment.toCountry})</strong><br/>{regulatoryAssessment.summary}<br/><small>Sources: {(regulatoryAssessment.sourceReferences||[]).join(' | ')} · Confirmed by {regulatoryAssessment.confirmedBy} {regulatoryAssessment.confirmedAt}</small></p>:<p className="hint">Not recorded. No regulatory transition rules are hard-coded; record a source-referenced assessment with evidence as approver.</p>}
        </div>
        <div className="configblock"><h4>Digital data handover</h4>
          {digitalHandover?<p><strong>{digitalHandover.recipient}</strong>{digitalHandover.recipientType?` (${digitalHandover.recipientType})`:''} · Verification: <span className={'badge '+badgeClass(digitalHandover.verification)}>{digitalVerificationStates[digitalHandover.verification]||stateText(digitalHandover.verification)}</span><br/><small>Package {String(digitalHandover.packageDigest||'').slice(0,12)}… · Delivered {digitalHandover.deliveredAt} · Receipt {digitalHandover.receiptAt||'—'} · Recorded by {digitalHandover.recordedBy} {digitalHandover.recordedAt}</small></p>:<p className="hint">No digital delivery and recipient receipt recorded. Package registration alone is not digital handover.</p>}
        </div>
        <div className="configblock"><h4>Contractual scope, parties and coordination</h4>
          {Array.isArray(data.contractScope)&&data.contractScope.length?<div className="tablewrap"><table>
            <thead><tr><th>Scope kind</th><th>Reference</th><th>Description</th></tr></thead>
            <tbody>{data.contractScope.map((s:DynamicValue,i:number)=><tr key={i}><td>{contractScopeKinds[s.kind]||humanize(s.kind)}</td><td>{s.reference}</td><td>{s.description||'—'}</td></tr>)}</tbody>
          </table></div>:<p className="hint">No contractual scope entry recorded.</p>}
          {Array.isArray(data.parties)&&data.parties.length?<div className="tablewrap"><table>
            <thead><tr><th>Party role</th><th>Organization</th><th>Representative</th><th>Note</th></tr></thead>
            <tbody>{data.parties.map((p:DynamicValue,i:number)=><tr key={i}><td>{partyRoles[p.role]||humanize(p.role)}</td><td>{p.organization}</td><td>{p.representative||'—'}</td><td>{p.note||'—'}</td></tr>)}</tbody>
          </table></div>:<p className="hint">No parties recorded.</p>}
          <h4>Responsibilities</h4>
          {Array.isArray(data.responsibilities)&&data.responsibilities.length?<div className="tablewrap"><table>
            <thead><tr><th>Role</th><th>Person</th><th>Organization</th><th>Due date</th><th>State</th><th>Note</th></tr></thead>
            <tbody>{data.responsibilities.map((r:DynamicValue)=><tr key={r.id}><td>{r.role}</td><td>{r.person}</td><td>{r.organization||'—'}</td><td>{r.dueDate||'—'}</td><td><span className={'badge '+badgeClass(r.state||'open')}>{stateText(r.state||'open')}</span></td><td>{r.note||'—'}</td></tr>)}</tbody>
          </table></div>:<p className="hint">No responsibilities recorded.</p>}
          <h4>Milestones</h4>
          {Array.isArray(data.milestones)&&data.milestones.length?<div className="tablewrap"><table>
            <thead><tr><th>Code</th><th>Milestone</th><th>Target date</th><th>Completed date</th><th>Note</th></tr></thead>
            <tbody>{data.milestones.map((m:DynamicValue)=><tr key={m.id}><td>{m.code}</td><td>{m.label}</td><td>{m.targetDate||'—'}</td><td>{m.completedDate||'—'}</td><td>{m.note||'—'}</td></tr>)}</tbody>
          </table></div>:<p className="hint">No milestones recorded.</p>}
          <h4>Contract basis snapshots bound to decisions</h4>
          {Array.isArray(data.contractBasisHistory)&&data.contractBasisHistory.length?<div className="tablewrap"><table>
            <thead><tr><th>Captured at</th><th>Action</th><th>Contract / scope</th><th>Amendments</th><th>Conditions</th><th>Captured by</th></tr></thead>
            <tbody>{data.contractBasisHistory.map((b:DynamicValue)=><tr key={b.id}>
              <td>{b.capturedAt}<small className="mono">{b.id}</small></td><td>{humanize(b.action)}</td>
              <td>{b.leaseBased?`${b.contractReference||b.contractId||'—'}${b.contractEtag?` @ ${String(b.contractEtag).slice(0,10)}…`:''}`:`${(b.contractScope||[]).length} scope entry(ies)`}</td>
              <td>{Array.isArray(b.amendments)&&b.amendments.length?b.amendments.map((a:DynamicValue)=>`${a.reference||a.id} v${a.version??'—'}`).join(' · '):'—'}</td>
              <td>{Array.isArray(b.conditions)&&b.conditions.length?b.conditions.map((c:DynamicValue)=>`${c.code}${c.waived?' (waived)':''}`).join(' · '):'—'}</td>
              <td>{b.capturedBy}</td>
            </tr>)}</tbody>
          </table></div>:<p className="hint">No contract basis snapshot recorded. Decision actions capture the current contract, amendment, condition, scope and party state so later changes do not rewrite the basis.</p>}
        </div>
        <div className="configblock"><h4>Package and digital handover history</h4>
          {Array.isArray(data.packageHistory)&&data.packageHistory.length?<div className="tablewrap"><table>
            <thead><tr><th>Package digest</th><th>Generated</th><th>Signed flag</th><th>Manifest files</th><th>Manifest digest</th><th>Recorded</th></tr></thead>
            <tbody>{data.packageHistory.map((p:DynamicValue,i:number)=><tr key={i}>
              <td><span className="mono">{String(p.digest||'').slice(0,16)}…</span></td><td>{p.generatedAt}</td><td>{p.signed?'Signed flag':'Unsigned'}</td>
              <td>{Array.isArray(p.manifest)&&p.manifest.length?<details><summary>{p.manifest.length} file(s)</summary><ul className="plainlist">{p.manifest.map((m:DynamicValue,j:number)=><li key={j}>{m.fileName} · <span className="mono">{String(m.sha256||'').slice(0,12)}…</span> · {m.size} bytes</li>)}</ul></details>:'—'}</td>
              <td><span className="mono">{p.manifestDigest?String(p.manifestDigest).slice(0,16)+'…':'—'}</span></td><td>{p.recordedAt||'—'} {p.recordedBy?`· ${p.recordedBy}`:''}</td>
            </tr>)}</tbody>
          </table></div>:<p className="hint">No package version history recorded.</p>}
          {Array.isArray(data.digitalHandoverHistory)&&data.digitalHandoverHistory.length?<div className="tablewrap"><table>
            <thead><tr><th>Recipient</th><th>Package digest</th><th>Delivered</th><th>Receipt</th><th>Verification</th><th>Recorded</th></tr></thead>
            <tbody>{data.digitalHandoverHistory.map((r:DynamicValue,i:number)=><tr key={i}>
              <td>{r.recipient}{r.recipientType?` (${r.recipientType})`:''}</td><td><span className="mono">{String(r.packageDigest||'').slice(0,16)}…</span></td>
              <td>{r.deliveredAt}</td><td>{r.receiptAt||'—'}</td><td><span className={'badge '+badgeClass(r.verification)}>{digitalVerificationStates[r.verification]||stateText(r.verification)}</span></td><td>{r.recordedAt||'—'} {r.recordedBy?`· ${r.recordedBy}`:''}</td>
            </tr>)}</tbody>
          </table></div>:<p className="hint">No digital receipt history recorded.</p>}
          <p className="hint">The signed flag is package metadata only; it is not a claim of legal signature or non-repudiation. Integrity is checked against published document versions and recorded SHA-256 values.</p>
        </div>
        <div className="configblock"><h4>Case notifications</h4>
          {Array.isArray(data.notifications)&&data.notifications.length?<div className="tablewrap"><table>
            <thead><tr><th>Recipient</th><th>Title</th><th>Message</th><th>Created</th></tr></thead>
            <tbody>{data.notifications.map((n:DynamicValue)=><tr key={n.id}><td>{n.toUserId}</td><td>{n.title}</td><td>{n.message}</td><td>{n.createdAt} {n.createdBy?`· ${n.createdBy}`:''}</td></tr>)}</tbody>
          </table></div>:<p className="hint">No case notifications recorded.</p>}
        </div>
        <div className="configblock"><h4>Final transition reports (append-only)</h4>
          {latestReport?<>
            <p><strong>{latestReport.report?.identity?.caseReference||selected.caseReference||selected.id}</strong> · {latestReport.report?.identity?.transitionTypeLabel||trText(latestReport.report?.identity?.transitionType||selected.transitionType||'')} · Generated {latestReport.generatedAt} by {latestReport.generatedBy} ({latestReport.trigger})</p>
            <div className="programmeta">
              <div><small>Current readiness (report time)</small><strong><span className={'badge '+badgeClass(latestReport.report?.current?.readiness?.overall)}>{stateText(latestReport.report?.current?.readiness?.overall||'PENDING')}</span></strong></div>
              <div><small>Recorded readiness</small><strong><span className={'badge '+badgeClass(latestReport.report?.current?.readiness?.recordedOverall)}>{stateText(latestReport.report?.current?.readiness?.recordedOverall||'PENDING')}</span></strong></div>
              <div><small>Stage at report</small><strong>{stageText(latestReport.report?.current?.stage||'')}</strong></div>
              <div><small>Open findings</small><strong>{latestReport.report?.current?.findings?.open??'—'}</strong></div>
              <div><small>Open exceptions</small><strong>{latestReport.report?.current?.exceptions?.open??'—'}</strong></div>
              <div><small>Historical readiness snapshots</small><strong>{latestReport.report?.historical?.readinessSnapshotCount??0}</strong></div>
              <div><small>Contract basis snapshots</small><strong>{latestReport.report?.historical?.contractBasisCount??0}</strong></div>
              <div><small>Closure</small><strong>{latestReport.report?.historical?.closure?`${latestReport.report.historical.closure.closedAt} · ${latestReport.report.historical.closure.closedBy}`:'Open'}</strong></div>
            </div>
            <p className="hint">Current values in the report are the values at generation time. Historical snapshots (readiness snapshots, contract basis, package and receipt versions, closure history) are shown separately and are never rewritten by later source changes.</p>
          </>:<p className="hint">No final transition report generated yet. Use the Final report action; closing the case also generates one automatically.</p>}
          {finalReportsList.length>0&&<div className="tablewrap"><table>
            <thead><tr><th>Generated at</th><th>Trigger</th><th>Generated by</th><th>Overall at report</th><th>Note</th></tr></thead>
            <tbody>{finalReportsList.map((r:DynamicValue)=><tr key={r.id}><td>{r.generatedAt}<small className="mono">{r.id}</small></td><td>{humanize(r.trigger)}</td><td>{r.generatedBy}</td><td><span className={'badge '+badgeClass(r.report?.current?.readiness?.overall)}>{stateText(r.report?.current?.readiness?.overall||'PENDING')}</span></td><td>{r.note||'—'}</td></tr>)}</tbody>
          </table></div>}
        </div>
        <div className="configblock"><h4>Readiness snapshots (recorded history, immutable)</h4>
          {snapshotsList.length?<div className="tablewrap"><table>
            <thead><tr><th>Captured at</th><th>Captured by</th><th>Stage</th><th>Overall</th><th>Reason</th></tr></thead>
            <tbody>{snapshotsList.map((s:DynamicValue)=><tr key={s.id}>
              <td>{s.capturedAt}<small className="mono">{s.id}</small></td><td>{s.capturedBy}</td><td>{stageText(s.stage)}</td>
              <td><span className={'badge '+badgeClass(s.overall)}>{stateText(s.overall)}</span></td><td>{s.reason}</td>
            </tr>)}</tbody>
          </table></div>:<p className="hint">No readiness snapshot recorded. Current live values can change when source records change; capture a snapshot to preserve a point-in-time assessment.</p>}
        </div>
      </section>

      <section className="panel modulepanel">
        <div className="sectionhead">
          <h2>{t(lang,'rdc.actions','إجراءات الحالة')}</h2>
          {!canAct&&<span className="badge unknown">{t(lang,'rdc.readOnly','عرض فقط')}</span>}
        </div>
        <div className="opactions" style={{flexWrap:'wrap',gap:6}}>
          {ACTION_KEYS.map(key=><button type="button" key={key} className={actionTab===key?'primary':'secondary'} onClick={()=>openTab(key)} disabled={busy||(selected.state==='approved'&&selected.stage==='closed'&&key!=='reopen')}>{actionLabel(key)}</button>)}
        </div>
        {!canAct&&<p className="hint">{t(lang,'rdc.noAccess','ليست لديك صلاحية لتنفيذ إجراءات حالة الإرجاع.')}</p>}
        {canAct&&selected.state!=='approved'&&<p className="hint">{t(lang,'rdc.notApproved','يجب اعتماد الحالة قبل تنفيذ الإجراءات.')}</p>}
        {canAct&&selected.state==='approved'&&selected.stage==='closed'&&!canReopen&&<p className="hint">{t(lang,'rdc.reopenApprover','إعادة فتح الحالة المغلقة تتطلب صلاحية معتمد.')}</p>}
        {canReopen&&actionTab!=='reopen'&&<p className="hint">{t(lang,'rdc.closedChooseReopen','الحالة مغلقة. اختر إعادة الفتح للمتابعة.')}</p>}
        {canSubmit&&<>
          {actionTab==='advance'&&<form onSubmit={submitAction}>
            <p className="hint">{t(lang,'rdc.nextStage','المرحلة التالية')}: <strong>{nextStage?stageText(nextStage):'—'}</strong></p>
            <div className="formgrid"><label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label></div>
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyAdvance','التقدم للمرحلة التالية')}</button>
          </form>}
          {actionTab==='correction'&&<form onSubmit={submitAction}>
            <p className="hint">{t(lang,'rdc.correctionHint','تعيد الحالة إلى مرحلة سابقة مع تسجيل السبب.')}</p>
            <div className="formgrid">
              <label>{t(lang,'rdc.targetStage','مرحلة التصحيح المستهدفة')}<select required value={form.targetStage||''} onChange={e=>setField('targetStage',e.target.value)}>
                <option value="">—</option>{priorStages.map(s=><option key={s} value={s}>{stageText(s)}</option>)}
              </select></label>
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea required maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyCorrection','إعادة للتصحيح')}</button>
          </form>}
          {actionTab==='dimension'&&<form onSubmit={submitAction}>
            <p className="hint">{t(lang,'rdc.dimensionHint','سجّل حالة بعد جاهزية واحد مع الملاحظة والأدلة المنشورة عند الحاجة.')}</p>
            <div className="formgrid">
              <label>{t(lang,'rdc.dimension','البعد')}<select required value={form.dimension||''} onChange={e=>setField('dimension',e.target.value)}>
                <option value="">—</option>{redeliveryDimensions.map(k=><option key={k} value={k}>{dimText(k)}</option>)}
              </select></label>
              <label>{t(lang,'rdc.dimensionState','حالة البعد')}<select value={form.state||'PENDING'} onChange={e=>setField('state',e.target.value)}>
                {redeliveryDimensionStates.map(s=><option key={s} value={s}>{stateText(s)}</option>)}
              </select></label>
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {(form.state==='PASS'||form.state==='WAIVED')&&evidencePicker()}
            <button type="submit" className="primary" disabled={busy||((form.state==='WAIVED'||form.state==='NOT_APPLICABLE')&&!canApprove)}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyDimension','تسجيل البعد')}</button>
            {(form.state==='WAIVED'||form.state==='NOT_APPLICABLE')&&!canApprove&&<p className="hint">Approver authority is required for a waiver or not-applicable decision.</p>}
          </form>}
          {actionTab==='package'&&<form onSubmit={submitAction}>
            <p className="hint">{t(lang,'rdc.packageHint','سجّل بصمة حزمة الإرجاع المولدة. يلزم أن تكون الحالة في مرحلة تحضير الحزمة أو بعدها وأن تكون الجاهزية الحية ناجحة.')}</p>
            <div className="formgrid">
              <label>{t(lang,'rdc.packageDigest','بصمة الحزمة (SHA-256)')}<input required maxLength={64} value={form.digest||''} onChange={e=>setField('digest',e.target.value)}/></label>
              <label>{t(lang,'rdc.packageGeneratedAt','وقت توليد الحزمة (ISO)')}<input required placeholder="2026-12-29T09:00:00.000Z" value={form.generatedAt||''} onChange={e=>setField('generatedAt',e.target.value)}/></label>
              <label className="check"><input type="checkbox" checked={!!form.signed} onChange={e=>setField('signed',e.target.checked)}/>{t(lang,'rdc.packageSigned','الحزمة موقعة')}</label>
              <label>File manifest (optional: fileName | published version ID | SHA-256 | size, one per line)<textarea maxLength={30000} placeholder="return-package.pdf | ver-id | 64-hex-sha256 | 12345" value={form.manifest||''} onChange={e=>setField('manifest',e.target.value)}/></label>
            </div>
            <p className="hint">Manifest files must reference published document versions. The server checks each SHA-256 and size against the published version and records a manifest digest. Registering a new package keeps previous package versions in history.</p>
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyPackage','تسجيل الحزمة')}</button>
          </form>}
          {actionTab==='conditions'&&<form onSubmit={submitAction}>
            <p className="hint">{t(lang,'rdc.conditionsHint','حل شرطًا واحدًا من شروط القبول المشروط مع دليل منشور.')}</p>
            <div className="formgrid">
              <label>{t(lang,'rdc.conditionSelect','الشرط')}<select required value={form.conditionId||''} onChange={e=>setField('conditionId',e.target.value)}>
                <option value="">—</option>{(la.conditions||[]).map((c:DynamicValue)=><option key={c.id} value={c.id}>{c.text} — {stateText(c.resolved?'resolved':'unresolved')}</option>)}
              </select></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyCondition','حل الشرط')}</button>
          </form>}
          {actionTab==='lessor'&&<form onSubmit={submitAction}>
            <div className="formgrid">
              <label>{t(lang,'rdc.decision','القرار')}<select value={form.state||'accepted'} onChange={e=>setField('state',e.target.value)}>
                <option value="accepted">{stateText('accepted')}</option>
                <option value="conditionally_accepted">{stateText('conditionally_accepted')}</option>
                <option value="rejected">{stateText('rejected')}</option>
              </select></label>
              <label>{t(lang,'rdc.decidedAt','تاريخ القرار')}<input type="date" required value={form.decidedAt||''} onChange={e=>setField('decidedAt',e.target.value)}/></label>
              {form.state==='conditionally_accepted'&&<label>{t(lang,'rdc.conditions','الشروط (سطر لكل شرط)')}<textarea required value={form.conditions||''} onChange={e=>setField('conditions',e.target.value)}/></label>}
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea required={form.state==='rejected'} maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyLessor','تسجيل قرار المؤجر')}</button>
          </form>}
          {actionTab==='receiving'&&<form onSubmit={submitAction}>
            <p className="hint">Receiving-party review is separate from internal readiness and from physical handover. Record the external decision against the current package with published evidence. Further information required keeps the case pending until a new decision is recorded.</p>
            <div className="formgrid">
              <label>Decision<select value={form.state||'accepted'} onChange={e=>setField('state',e.target.value)}>
                <option value="accepted">Accepted</option><option value="conditionally_accepted">Conditionally accepted</option><option value="rejected">Rejected</option><option value="further_info_required">Further information required</option>
              </select></label>
              <label>Receiving party<input maxLength={200} placeholder="Receiving owner / operator / party" value={form.party||''} onChange={e=>setField('party',e.target.value)}/></label>
              <label>Decision date<input type="date" required value={form.decidedAt||''} onChange={e=>setField('decidedAt',e.target.value)}/></label>
              {form.state==='conditionally_accepted'&&<label>Conditions (one per line)<textarea required value={form.conditions||''} onChange={e=>setField('conditions',e.target.value)}/></label>}
              <label>Note<textarea required={form.state==='rejected'||form.state==='further_info_required'} maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save receiving-party decision'}</button>
            {leaseCase&&<p className="hint">This is a lease-based transition: use the Lessor decision action.</p>}
          </form>}
          {actionTab==='handover'&&<form onSubmit={submitAction}>
            <div className="formgrid">
              <label>{t(lang,'rdc.handoverDate','تاريخ التسليم الفعلي')}<input type="date" required value={form.date||''} onChange={e=>setField('date',e.target.value)}/></label>
              <label>Handover time<input type="time" value={form.time||''} onChange={e=>setField('time',e.target.value)}/></label>
              <label>{t(lang,'rdc.location','الموقع')}<input required maxLength={160} value={form.location||''} onChange={e=>setField('location',e.target.value)}/></label>
              <label>{t(lang,'rdc.hours','ساعات الطائرة عند التسليم')}<input type="number" min={0} step="any" required value={form.hours??''} onChange={e=>setField('hours',e.target.value)}/></label>
              <label>{t(lang,'rdc.cycles','دورات الطائرة عند التسليم')}<input type="number" min={0} step="1" required value={form.cycles??''} onChange={e=>setField('cycles',e.target.value)}/></label>
              <label>{t(lang,'rdc.lessorRep','ممثل المؤجر')}<input required maxLength={160} value={form.lessorRep||''} onChange={e=>setField('lessorRep',e.target.value)}/></label>
              <label>{t(lang,'rdc.lesseeRep','ممثل المستأجر')}<input required maxLength={160} value={form.lesseeRep||''} onChange={e=>setField('lesseeRep',e.target.value)}/></label>
              <label>{t(lang,'rdc.fuel','حالة الوقود')}<input maxLength={120} value={form.fuel||''} onChange={e=>setField('fuel',e.target.value)}/></label>
              <label>Configuration at handover<input maxLength={1000} value={form.configuration||''} onChange={e=>setField('configuration',e.target.value)}/></label>
              <label>Condition at handover<textarea maxLength={2000} value={form.condition||''} onChange={e=>setField('condition',e.target.value)}/></label>
              <label>Keys, documents and physical items<input maxLength={1000} value={form.keysDocuments||''} onChange={e=>setField('keysDocuments',e.target.value)}/></label>
              <label>Checklist (item | ok/missing/accepted_exception/not_applicable | note)<textarea maxLength={10000} placeholder="Aircraft keys | ok |&#10;Technical library | missing | Digital library delivered" value={form.checklist||''} onChange={e=>setField('checklist',e.target.value)}/></label>
              <label>Inventory (item | quantity | note)<textarea maxLength={10000} placeholder="Halon extinguisher | 1 | In cockpit" value={form.inventory||''} onChange={e=>setField('inventory',e.target.value)}/></label>
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            <p className="hint">Missing or accepted-exception checklist items need a note. Missing items keep the live handover dimension at WARNING. The actual handover event stays in history.</p>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyHandover','تسجيل التسليم الفعلي')}</button>
          </form>}
          {actionTab==='financial'&&<form onSubmit={submitAction}>
            <div className="formgrid">
              <label>{t(lang,'rdc.finState','حالة التسوية المالية')}<select value={form.state||'reconciled'} onChange={e=>setField('state',e.target.value)}>
                <option value="reconciled">{stateText('reconciled')}</option>
                <option value="settled">{stateText('settled')}</option>
                <option value="disputed">{stateText('disputed')}</option>
              </select></label>
              <label>{t(lang,'rdc.outstanding','المبلغ المعلق')}<input type="number" min={0} step="any" required value={form.outstanding??''} onChange={e=>setField('outstanding',e.target.value)}/></label>
              <label>Currency (ISO 4217, when amounts are entered)<input maxLength={3} placeholder="USD" value={form.currency||''} onChange={e=>setField('currency',e.target.value.toUpperCase())}/></label>
              <label>Calculated amount<input type="number" min={0} step="any" value={form.calculatedAmount??''} onChange={e=>setField('calculatedAmount',e.target.value)}/></label>
              <label>Approved amount<input type="number" min={0} step="any" value={form.approvedAmount??''} onChange={e=>setField('approvedAmount',e.target.value)}/></label>
              <label>Disputed amount<input type="number" min={0} step="any" value={form.disputedAmount??''} onChange={e=>setField('disputedAmount',e.target.value)}/></label>
              <label>Settled amount<input type="number" min={0} step="any" value={form.settledAmount??''} onChange={e=>setField('settledAmount',e.target.value)}/></label>
              <label>Linked settlement record ID (existing finance record)<input maxLength={100} value={form.linkedSettlementId||''} onChange={e=>setField('linkedSettlementId',e.target.value)}/></label>
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            <p className="hint">Calculated, approved, disputed and settled amounts stay distinct. A linked settlement ID must reference an existing finance/settlement record. Financial reconciliation applies only where the transition scope includes it; missing information is never treated as zero.</p>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyFinancial','تسجيل التسوية المالية')}</button>
          </form>}
          {actionTab==='custody'&&<form onSubmit={submitAction}>
            <div className="formgrid">
              <label>{t(lang,'rdc.custodyStateField','حالة الحيازة')}<select value={form.state||'transferred'} onChange={e=>setField('state',e.target.value)}>
                <option value="transfer_pending">{stateText('transfer_pending')}</option>
                <option value="transferred">{stateText('transferred')}</option>
              </select></label>
              <label>{t(lang,'rdc.transferredAt','تاريخ نقل الحيازة')}<input type="date" required={form.state==='transferred'} value={form.transferredAt||''} onChange={e=>setField('transferredAt',e.target.value)}/></label>
              <label>Effective at (ISO, optional)<input placeholder="2026-12-30T12:00:00.000Z" value={form.effectiveAt||''} onChange={e=>setField('effectiveAt',e.target.value)}/></label>
              <label>{t(lang,'rdc.location','الموقع')}<input maxLength={160} value={form.location||''} onChange={e=>setField('location',e.target.value)}/></label>
              <label>Physical possession<input maxLength={160} placeholder="Receiving party / operator" value={form.physicalPossession||''} onChange={e=>setField('physicalPossession',e.target.value)}/></label>
              <label>Operational responsibility<input maxLength={160} value={form.operationalResponsibility||''} onChange={e=>setField('operationalResponsibility',e.target.value)}/></label>
              <label>Risk responsibility<input maxLength={160} value={form.riskResponsibility||''} onChange={e=>setField('riskResponsibility',e.target.value)}/></label>
              <label>Insurance responsibility<input maxLength={160} value={form.insuranceResponsibility||''} onChange={e=>setField('insuranceResponsibility',e.target.value)}/></label>
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            <p className="hint">Possession, operational responsibility, custody, risk and insurance are recorded separately. Custody transfer is distinct from physical handover.</p>
            {form.state==='transferred'&&evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyCustody','تسجيل الحيازة')}</button>
          </form>}
          {actionTab==='scope'&&<form onSubmit={submitAction}>
            <p className="hint">Record the contractual scope for any transition type. Non-lease transitions use their documented scope and never need a lease contract.</p>
            <div className="formgrid">
              <label>Existing scope entry (optional update)<select value={form.index??''} onChange={e=>{const idx=e.target.value;const row=idx===''?null:(data.contractScope||[])[Number(idx)];setForm((prev)=>({...prev,index:idx,kind:row?.kind||'other',reference:row?.reference||'',description:row?.description||''}));}}>
                <option value="">— New scope entry —</option>
                {(data.contractScope||[]).map((s:DynamicValue,i:number)=><option key={i} value={i}>{s.kind} — {s.reference}</option>)}
              </select></label>
              <label>Scope kind<select value={form.kind||'other'} onChange={e=>setField('kind',e.target.value)}>{Object.entries(contractScopeKinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Reference<input required maxLength={120} value={form.reference||''} onChange={e=>setField('reference',e.target.value)}/></label>
              <label>Description<textarea maxLength={1000} value={form.description||''} onChange={e=>setField('description',e.target.value)}/></label>
            </div>
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save contract scope'}</button>
          </form>}
          {actionTab==='party'&&<form onSubmit={submitAction}>
            <p className="hint">Record parties and representatives for this transition. Updating a party keeps the prior case history and a contract-basis snapshot.</p>
            <div className="formgrid">
              <label>Existing party (optional update)<select value={form.index??''} onChange={e=>{const idx=e.target.value;const row=idx===''?null:(data.parties||[])[Number(idx)];setForm((prev)=>({...prev,index:idx,role:row?.role||'other',organization:row?.organization||'',representative:row?.representative||'',note:row?.note||''}));}}>
                <option value="">— New party —</option>
                {(data.parties||[]).map((p:DynamicValue,i:number)=><option key={i} value={i}>{p.role} — {p.organization}</option>)}
              </select></label>
              <label>Role<select value={form.role||'other'} onChange={e=>setField('role',e.target.value)}>{Object.entries(partyRoles).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Organization<input required maxLength={160} value={form.organization||''} onChange={e=>setField('organization',e.target.value)}/></label>
              <label>Representative<input maxLength={120} value={form.representative||''} onChange={e=>setField('representative',e.target.value)}/></label>
              <label>Note<textarea maxLength={500} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save party'}</button>
          </form>}
          {actionTab==='responsibility'&&<form onSubmit={submitAction}>
            <p className="hint">Assign a responsible role, person or organization with a due date and state.</p>
            <div className="formgrid">
              <label>Existing responsibility (optional update)<select value={form.id||''} onChange={e=>{const row=(data.responsibilities||[]).find((x:DynamicValue)=>x.id===e.target.value);setForm((prev)=>row?{...prev,id:row.id,role:row.role||'',person:row.person||'',organization:row.organization||'',dueDate:row.dueDate||'',state:row.state||'open',note:row.note||''}:{...prev,id:'',role:'',person:'',organization:'',dueDate:'',state:'open',note:''});}}>
                <option value="">— New responsibility —</option>
                {(data.responsibilities||[]).map((r:DynamicValue)=><option key={r.id} value={r.id}>{r.role} — {r.person}</option>)}
              </select></label>
              <label>Role<input required maxLength={80} value={form.role||''} onChange={e=>setField('role',e.target.value)}/></label>
              <label>Person<input required maxLength={120} value={form.person||''} onChange={e=>setField('person',e.target.value)}/></label>
              <label>Organization<input maxLength={160} value={form.organization||''} onChange={e=>setField('organization',e.target.value)}/></label>
              <label>Due date<input type="date" value={form.dueDate||''} onChange={e=>setField('dueDate',e.target.value)}/></label>
              <label>State<select value={form.state||'open'} onChange={e=>setField('state',e.target.value)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="done">Done</option></select></label>
              <label>Note<textarea maxLength={1000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save responsibility'}</button>
          </form>}
          {actionTab==='milestone'&&<form onSubmit={submitAction}>
            <p className="hint">Plan and complete transition milestones. Completed dates cannot precede the target date.</p>
            <div className="formgrid">
              <label>Existing milestone (optional update)<select value={form.id||''} onChange={e=>{const row=(data.milestones||[]).find((x:DynamicValue)=>x.id===e.target.value);setForm((prev)=>row?{...prev,id:row.id,code:row.code||'',label:row.label||'',targetDate:row.targetDate||'',completedDate:row.completedDate||'',note:row.note||''}:{...prev,id:'',code:'',label:'',targetDate:'',completedDate:'',note:''});}}>
                <option value="">— New milestone —</option>
                {(data.milestones||[]).map((m:DynamicValue)=><option key={m.id} value={m.id}>{m.code} — {m.label}</option>)}
              </select></label>
              <label>Code<input required maxLength={60} value={form.code||''} onChange={e=>setField('code',e.target.value)}/></label>
              <label>Label<input required maxLength={120} value={form.label||''} onChange={e=>setField('label',e.target.value)}/></label>
              <label>Target date<input type="date" value={form.targetDate||''} onChange={e=>setField('targetDate',e.target.value)}/></label>
              <label>Completed date<input type="date" value={form.completedDate||''} onChange={e=>setField('completedDate',e.target.value)}/></label>
              <label>Note<textarea maxLength={1000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save milestone'}</button>
          </form>}
          {actionTab==='notify'&&<form onSubmit={submitAction}>
            <p className="hint">Send an in-app notification to an authorized active member. The recipient must hold a transition-access role; viewer accounts are refused server-side. Do not include confidential financial or contractual details.</p>
            <div className="formgrid">
              <label>Recipient<select required value={form.toUserId||''} onChange={e=>setField('toUserId',e.target.value)}>
                <option value="">—</option>{notifyRecipients.map((m:DynamicValue)=><option key={m.userId} value={m.userId}>{m.email} ({m.role})</option>)}
              </select></label>
              <label>Title<input required maxLength={200} value={form.title||''} onChange={e=>setField('title',e.target.value)}/></label>
              <label>Message<textarea required maxLength={800} value={form.message||''} onChange={e=>setField('message',e.target.value)}/></label>
            </div>
            <button type="submit" className="primary" disabled={busy}>{busy?'Sending…':'Send notification'}</button>
          </form>}
          {actionTab==='exceptions'&&<>
            <form onSubmit={submitAddException}>
              <h4>{t(lang,'rdc.addException','إضافة استثناء')}</h4>
              <div className="formgrid">
                <label>{t(lang,'rdc.exRef','مرجع الاستثناء')}<input required maxLength={200} value={form.ref||''} onChange={e=>setField('ref',e.target.value)}/></label>
                <label>{t(lang,'rdc.exResponsible','المسؤول')}<input maxLength={160} value={form.responsible||''} onChange={e=>setField('responsible',e.target.value)}/></label>
                <label>{t(lang,'rdc.exDescription','الوصف')}<input required maxLength={1000} value={form.description||''} onChange={e=>setField('description',e.target.value)}/></label>
                <label>{t(lang,'rdc.exDueDate','تاريخ الاستحقاق')}<input type="date" value={form.dueDate||''} onChange={e=>setField('dueDate',e.target.value)}/></label>
                <label>{t(lang,'rdc.exReason','السبب')}<textarea required maxLength={1000} value={form.reason||''} onChange={e=>setField('reason',e.target.value)}/></label>
              </div>
              <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.addException','إضافة استثناء')}</button>
            </form>
            <form onSubmit={submitDecideException}>
              <h4>{t(lang,'rdc.decideException','تسجيل قرار الاستثناء')}</h4>
              <div className="formgrid">
                <label>{t(lang,'rdc.exSelect','الاستثناء')}<select required value={form.exceptionId||''} onChange={e=>setField('exceptionId',e.target.value)}>
                  <option value="">—</option>{exceptions.map((e:DynamicValue)=><option key={e.id} value={e.id}>{e.ref} — {stateText(e.state)}</option>)}
                </select></label>
                <label>{t(lang,'rdc.exDecision','قرار الاستثناء')}<select value={form.decision||'approved'} onChange={e=>setField('decision',e.target.value)}>
                  <option value="approved">{stateText('approved')}</option>
                  <option value="rejected">{stateText('rejected')}</option>
                  <option value="closed">{stateText('closed')}</option>
                </select></label>
                <label>{t(lang,'rdc.exNote','ملاحظة القرار')}<textarea required={form.decision!=='closed'} maxLength={1000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
              </div>
              {evidencePicker()}
              <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.decideException','تسجيل قرار الاستثناء')}</button>
            </form>
          </>}
          {actionTab==='inspection'&&<form onSubmit={submitAction}>
            <p className="hint">Record a physical inspection event. A completed inspection requires a performance date and published evidence. Updating an existing inspection keeps the prior details in case history.</p>
            <div className="formgrid">
              <label>Existing inspection (optional update)<select value={form.id||''} onChange={e=>{const ins=(data.inspections||[]).find((x:DynamicValue)=>x.id===e.target.value);setForm((prev)=>ins?{...prev,id:ins.id,scope:ins.scope||'',method:ins.method||'',plannedDate:ins.plannedDate||'',performedDate:ins.performedDate||'',inspector:ins.inspector||'',organization:ins.organization||'',reference:ins.reference||'',status:ins.status||'planned',note:ins.note||''}:{...prev,id:'',scope:'',method:'',plannedDate:'',performedDate:'',inspector:'',organization:'',reference:'',status:'planned',note:''});setEvidenceIds(Array.isArray(ins?.evidenceVersionIds)?ins.evidenceVersionIds:[]);}}>
                <option value="">— New inspection —</option>
                {(data.inspections||[]).map((x:DynamicValue)=><option key={x.id} value={x.id}>{x.scope} — {stateText(x.status)}</option>)}
              </select></label>
              <label>Inspection scope<textarea required maxLength={300} value={form.scope||''} onChange={e=>setField('scope',e.target.value)}/></label>
              <label>Method<input maxLength={200} value={form.method||''} onChange={e=>setField('method',e.target.value)}/></label>
              <label>Status<select value={form.status||'planned'} onChange={e=>setField('status',e.target.value)}>{Object.entries(inspectionStatuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Planned date<input type="date" value={form.plannedDate||''} onChange={e=>setField('plannedDate',e.target.value)}/></label>
              <label>Performed date<input type="date" value={form.performedDate||''} onChange={e=>setField('performedDate',e.target.value)}/></label>
              <label>Inspector<input maxLength={160} value={form.inspector||''} onChange={e=>setField('inspector',e.target.value)}/></label>
              <label>Organization<input maxLength={160} value={form.organization||''} onChange={e=>setField('organization',e.target.value)}/></label>
              <label>Reference<input maxLength={200} value={form.reference||''} onChange={e=>setField('reference',e.target.value)}/></label>
              <label>Note<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save inspection'}</button>
          </form>}
          {actionTab==='findingAdd'&&<form onSubmit={submitAction}>
            <p className="hint">Findings do not create duplicate defects. A defect finding must reference an existing defect for this aircraft; corrective work may reference an existing work card or task. Verification and closure require approver authority and published evidence.</p>
            <div className="formgrid">
              <label>Inspection<select value={form.inspectionId||''} onChange={e=>setField('inspectionId',e.target.value)}>
                <option value="">— Not linked to a single inspection —</option>
                {inspectionsList.map((x:DynamicValue)=><option key={x.id} value={x.id}>{x.scope} — {stateText(x.status)}</option>)}
              </select></label>
              <label>Classification<select value={form.classification||'observation'} onChange={e=>setField('classification',e.target.value)}>{Object.entries(findingClasses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Severity<select value={form.severity||'minor'} onChange={e=>setField('severity',e.target.value)}>{Object.entries(findingSeverities).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Description<textarea required maxLength={2000} value={form.description||''} onChange={e=>setField('description',e.target.value)}/></label>
              <label>Linked defect record ID (required for a defect finding)<input required={form.classification==='defect'} maxLength={100} value={form.linkedDefectId||''} onChange={e=>setField('linkedDefectId',e.target.value)}/></label>
              <label>Linked work card ID<input maxLength={100} value={form.linkedWorkCardId||''} onChange={e=>setField('linkedWorkCardId',e.target.value)}/></label>
              <label>Linked task ID<input maxLength={100} value={form.linkedTaskId||''} onChange={e=>setField('linkedTaskId',e.target.value)}/></label>
              <label>Corrective action<textarea maxLength={2000} value={form.correctiveAction||''} onChange={e=>setField('correctiveAction',e.target.value)}/></label>
              <label>Responsible<input maxLength={160} value={form.responsible||''} onChange={e=>setField('responsible',e.target.value)}/></label>
              <label>Due date<input type="date" value={form.dueDate||''} onChange={e=>setField('dueDate',e.target.value)}/></label>
              <label>Note<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save finding'}</button>
          </form>}
          {actionTab==='findingAct'&&<form onSubmit={submitAction}>
            <p className="hint">Rectification requires evidence. Verification and closure require approver authority and published evidence; closing a defect finding is refused while the linked defect record is still open.</p>
            <div className="formgrid">
              <label>Finding<select required value={form.id||''} onChange={e=>setField('id',e.target.value)}>
                <option value="">—</option>{findingsList.map((f:DynamicValue)=><option key={f.id} value={f.id}>{f.description} — {findingStates[f.state]||stateText(f.state)}</option>)}
              </select></label>
              <label>Action<select value={form.state||'rectified'} onChange={e=>setField('state',e.target.value)}>
                <option value="rectified">Record corrective action / rectified</option>
                <option value="verified">Verify (approver)</option>
                <option value="closed">Close after verification (approver)</option>
              </select></label>
              {(form.state||'rectified')==='rectified'&&<>
                <label>Corrective action<textarea required maxLength={2000} value={form.correctiveAction||''} onChange={e=>setField('correctiveAction',e.target.value)}/></label>
                <label>Responsible<input maxLength={160} value={form.responsible||''} onChange={e=>setField('responsible',e.target.value)}/></label>
                <label>Due date<input type="date" value={form.dueDate||''} onChange={e=>setField('dueDate',e.target.value)}/></label>
                <label>{t(lang,'rdc.lessorResponse','رد المؤجر على النتيجة')}<textarea maxLength={2000} value={form.lessorResponse||''} onChange={e=>setField('lessorResponse',e.target.value)}/></label>
              </>}
              {(form.state||'')!=='rectified'&&<>
                <label>Reinspection date<input type="date" value={form.reinspectionDate||''} onChange={e=>setField('reinspectionDate',e.target.value)}/></label>
                <label>Reinspection by<input maxLength={160} value={form.reinspectionBy||''} onChange={e=>setField('reinspectionBy',e.target.value)}/></label>
                <label>Reinspection result<input maxLength={200} value={form.reinspectionResult||''} onChange={e=>setField('reinspectionResult',e.target.value)}/></label>
                <label>Reinspection note<textarea maxLength={1000} value={form.reinspectionNote||''} onChange={e=>setField('reinspectionNote',e.target.value)}/></label>
              </>}
              <label>Note<textarea required={form.state==='closed'} maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy||((form.state||'rectified')!=='rectified'&&!canApprove)}>{busy?'Saving…':'Save finding action'}</button>
            {(form.state||'rectified')!=='rectified'&&!canApprove&&<p className="hint">Approver authority is required to verify or close a finding.</p>}
          </form>}
          {actionTab==='audit'&&<form onSubmit={submitAction}>
            <p className="hint">Record the technical records audit for one category. Complete categories require published evidence. Not required needs a documented reason and approver confirmation. Suggested categories for this transition: {auditSuggestions.map(k=>recordAuditCategories[k]||k).join(', ')}.</p>
            <div className="formgrid">
              <label>Category<select value={form.category||'aircraft_logbooks'} onChange={e=>setField('category',e.target.value)}>{Object.entries(recordAuditCategories).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Applicability<select value={form.applicability||'required'} onChange={e=>setField('applicability',e.target.value)}>{Object.entries(recordAuditApplicabilities).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>State<select value={form.state||'complete'} onChange={e=>setField('state',e.target.value)}>{Object.entries(recordAuditStates).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Requirement source<input maxLength={200} placeholder="Contract clause, regulation or internal procedure" value={form.requirementSource||''} onChange={e=>setField('requirementSource',e.target.value)}/></label>
              <label>Reference<input maxLength={300} value={form.reference||''} onChange={e=>setField('reference',e.target.value)}/></label>
              <label>Note / justification<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
              <label>Gap or deficiency<textarea maxLength={2000} value={form.findings||''} onChange={e=>setField('findings',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy||(form.applicability==='not_required'&&!canApprove)}>{busy?'Saving…':'Save records audit entry'}</button>
            {form.applicability==='not_required'&&!canApprove&&<p className="hint">Approver authority is required to mark a record category not required.</p>}
          </form>}
          {actionTab==='regulatory'&&<form onSubmit={submitAction}>
            {!canApprove&&<p className="hint">Recording a regulatory transition assessment requires approver authority.</p>}
            <p className="hint">No authority rules are hard-coded. Record a source-referenced assessment with published evidence; the approver confirms it.</p>
            <div className="formgrid">
              <label>Current authority<input required maxLength={160} value={form.fromAuthority||''} onChange={e=>setField('fromAuthority',e.target.value)}/></label>
              <label>Current state of registry<input required maxLength={100} value={form.fromCountry||''} onChange={e=>setField('fromCountry',e.target.value)}/></label>
              <label>Receiving authority<input required maxLength={160} value={form.toAuthority||''} onChange={e=>setField('toAuthority',e.target.value)}/></label>
              <label>Receiving state of registry<input required maxLength={100} value={form.toCountry||''} onChange={e=>setField('toCountry',e.target.value)}/></label>
              <label>Requirements summary<textarea required maxLength={3000} value={form.summary||''} onChange={e=>setField('summary',e.target.value)}/></label>
              <label>Source references (one per line)<textarea required maxLength={10000} placeholder="Authority publication title, reference and date" value={form.sourceReferences||''} onChange={e=>setField('sourceReferences',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy||!canApprove}>{busy?'Saving…':'Save regulatory assessment'}</button>
          </form>}
          {actionTab==='digital'&&<form onSubmit={submitAction}>
            {!data.package?.digest&&<p className="hint">Register the return package digest before recording digital delivery and receipt.</p>}
            <p className="hint">Record recipient delivery and receipt against the current package digest. Package registration alone is not digital handover.</p>
            <div className="formgrid">
              <label>Recipient<input required maxLength={200} value={form.recipient||''} onChange={e=>setField('recipient',e.target.value)}/></label>
              <label>Recipient type<input maxLength={100} placeholder="Lessor, receiving operator, owner" value={form.recipientType||''} onChange={e=>setField('recipientType',e.target.value)}/></label>
              <label>Delivered at (ISO)<input required placeholder="2026-12-30T09:00:00.000Z" value={form.deliveredAt||''} onChange={e=>setField('deliveredAt',e.target.value)}/></label>
              <label>Receipt at (ISO)<input placeholder="2026-12-30T10:00:00.000Z" value={form.receiptAt||''} onChange={e=>setField('receiptAt',e.target.value)}/></label>
              <label>Verification<select value={form.verification||'pending'} onChange={e=>setField('verification',e.target.value)}>{Object.entries(digitalVerificationStates).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
              <label>Note<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Save digital receipt'}</button>
          </form>}
          {actionTab==='snapshot'&&<form onSubmit={submitAction}>
            <p className="hint">Capture the current live and recorded readiness as an immutable history snapshot. Existing snapshots are never rewritten when source data changes.</p>
            <div className="formgrid"><label>Reason<textarea required maxLength={500} value={form.reason||''} onChange={e=>setField('reason',e.target.value)}/></label></div>
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Capture readiness snapshot'}</button>
          </form>}
          {actionTab==='finalReport'&&<form onSubmit={submitAction}>
            <p className="hint">Generate the final transition report from current case data, live readiness and historical snapshots. Reports are stored append-only on the case; closure also generates one automatically. Reopening never deletes earlier reports.</p>
            <div className="formgrid"><label>Report note (optional)<textarea maxLength={500} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label></div>
            <button type="submit" className="primary" disabled={busy}>{busy?'Saving…':'Generate final report'}</button>
          </form>}
          {actionTab==='finalReport'&&<form onSubmit={submitCost}>
            <p className="hint">{t(lang,'rdc.costsHint','تتبّع تكاليف الإرجاع المقدّرة والفعلية لكل بند.')}</p>
            <div className="formgrid"><label>{t(lang,'rdc.costCategory','بند التكلفة')}<input required value={String(costForm.category||'')} onChange={e=>setCostForm({...costForm,category:e.target.value})}/></label><label>{t(lang,'rdc.costEstimated','التكلفة المقدّرة')}<input type="number" min="0" step="0.01" value={String(costForm.estimated??'')} onChange={e=>setCostForm({...costForm,estimated:e.target.value})}/></label><label>{t(lang,'rdc.costActual','التكلفة الفعلية')}<input type="number" min="0" step="0.01" value={String(costForm.actual??'')} onChange={e=>setCostForm({...costForm,actual:e.target.value})}/></label><label>{t(lang,'rdc.currency','العملة')}<input value={String(costForm.currency||'USD')} onChange={e=>setCostForm({...costForm,currency:e.target.value})}/></label><label>{t(lang,'rdc.note','ملاحظة')}<input value={String(costForm.note||'')} onChange={e=>setCostForm({...costForm,note:e.target.value})}/></label></div>
            <button type="submit" className="secondary" disabled={busy}>{t(lang,'rdc.addCost','إضافة بند تكلفة')}</button>
            {!!(data.costs||[]).length&&<ul className="plainlist">{data.costs.map((c:any)=><li key={c.id}>{c.category}: {c.currency} {c.estimated} → {c.currency} {c.actual}{c.note?' · '+c.note:''}</li>)}</ul>}
          </form>}
          {actionTab==='finalReport'&&<form onSubmit={submitFollow}>
            <p className="hint">{t(lang,'rdc.followHint','متابعة ما بعد التسليم: بنود مفتوحة ومسؤولوها وتواريخ استحقاقها.')}</p>
            <div className="formgrid"><label>{t(lang,'rdc.followTitle','عنوان بند المتابعة')}<input required value={String(followForm.title||'')} onChange={e=>setFollowForm({...followForm,title:e.target.value})}/></label><label>{t(lang,'rdc.followDue','تاريخ الاستحقاق')}<input type="date" value={String(followForm.dueDate||'')} onChange={e=>setFollowForm({...followForm,dueDate:e.target.value})}/></label><label>{t(lang,'rdc.followResponsible','المسؤول')}<input value={String(followForm.responsible||'')} onChange={e=>setFollowForm({...followForm,responsible:e.target.value})}/></label><label>{t(lang,'rdc.note','ملاحظة')}<input value={String(followForm.note||'')} onChange={e=>setFollowForm({...followForm,note:e.target.value})}/></label></div>
            <button type="submit" className="secondary" disabled={busy}>{t(lang,'rdc.addFollow','إضافة بند متابعة')}</button>
            {!!(data.followUps||[]).length&&<ul className="plainlist">{data.followUps.map((f:any)=><li key={f.id}>{f.title} · {f.state} · {f.dueDate||'—'} · {f.responsible||'—'}{f.note?' · '+f.note:''}</li>)}</ul>}
          </form>}
        </>}
        {canReopen&&actionTab==='reopen'&&<form onSubmit={submitAction}>
          <p className="hint">{t(lang,'rdc.reopenHint','تعيد إعادة الفتح حالة مغلقة إلى الوثائق النهائية والتسوية. يبقى سجل الإغلاق في تاريخ الحالة.')}</p>
          <div className="formgrid"><label>{t(lang,'rdc.reopenNote','سبب إعادة الفتح')}<textarea required maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label></div>
          <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyReopen','إعادة فتح الحالة')}</button>
        </form>}
      </section>
      <section className="panel modulepanel">
        <div className="sectionhead"><h2>{t(lang,'rdc.contractGovernance','حوكمة العقد: التعديلات والشروط')}</h2></div>
        {govError&&<div className="error" role="alert">{govError}</div>}
        <div className="configblock">
          <h4>{t(lang,'rdc.amendmentVersion','نسخة العقد الحالية')}: {amendmentTimeline.currentVersion||0}</h4>
          <p className="hint">{t(lang,'rdc.amendmentHint','التعديلات المُعتمدة تُظهر نسخة العقد السارية (v0 = العقد الأساسي).')}</p>
        </div>
        <div className="tablewrap"><table>
          <thead><tr>
            <th>{t(lang,'rdc.amendmentRef','مرجع التعديل')}</th>
            <th>{t(lang,'rdc.amendmentType','النوع')}</th>
            <th>{t(lang,'rdc.amendmentVersionCol','النسخة')}</th>
            <th>{t(lang,'rdc.amendmentEffective','تاريخ السريان')}</th>
            <th>{t(lang,'rdc.amendmentState','الحالة')}</th>
            <th>{t(lang,'rdc.actions','إجراءات')}</th>
          </tr></thead>
          <tbody>
            {selectedAmendments.map((r:DynamicValue)=><tr key={r.id}>
              <td><strong>{r.data?.reference||r.code||r.id}</strong><br/><small>{r.data?.title||''}</small></td>
              <td>{r.data?.amendmentType||'—'}</td>
              <td>v{r.data?.version||0}</td>
              <td>{r.data?.effectiveDate||'—'}</td>
              <td><span className={'badge '+badgeClass(r.state)}>{stateText(r.state)}</span></td>
              <td style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                {r.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={govBusy} onClick={()=>void workflowGovernance('contract_amendment',r.id,r.etag,'submit')}>{t(lang,'rdc.submit','تقديم')}</button>}
                {r.state==='submitted'&&canReview&&<button type="button" className="secondary" disabled={govBusy} onClick={()=>void workflowGovernance('contract_amendment',r.id,r.etag,'review')}>{t(lang,'rdc.review','مراجعة')}</button>}
                {r.state==='reviewed'&&canApprove&&<button type="button" className="primary" disabled={govBusy} onClick={()=>void workflowGovernance('contract_amendment',r.id,r.etag,'approve')}>{t(lang,'rdc.approve','اعتماد')}</button>}
              </td>
            </tr>)}
            {!selectedAmendments.length&&<tr><td colSpan={6}>{t(lang,'rdc.noAmendments','لا توجد تعديلات مسجلة.')}</td></tr>}
          </tbody>
        </table></div>
        {canSave&&<form onSubmit={saveAmendment} className="configblock">
          <h4>{t(lang,'rdc.newAmendment','تعديل جديد (مسودة)')}</h4>
          <div className="formgrid">
            <label>{t(lang,'rdc.amendmentRef','مرجع التعديل')}<input required maxLength={100} value={amendmentForm.reference} onChange={e=>setAmendmentForm(p=>({...p,reference:e.target.value}))}/></label>
            <label>{t(lang,'rdc.amendmentType','النوع')}<select value={amendmentForm.amendmentType} onChange={e=>setAmendmentForm(p=>({...p,amendmentType:e.target.value}))}>
              <option value="amendment">{t(lang,'rdc.amendmentTypeAmendment','تعديل')}</option>
              <option value="extension">{t(lang,'rdc.amendmentTypeExtension','تمديد')}</option>
              <option value="side_letter">{t(lang,'rdc.amendmentTypeSideLetter','خطاب جانبي')}</option>
              <option value="restatement">{t(lang,'rdc.amendmentTypeRestatement','إعادة صياغة')}</option>
            </select></label>
            <label>{t(lang,'rdc.amendmentEffective','تاريخ السريان')}<input required type="date" value={amendmentForm.effectiveDate} onChange={e=>setAmendmentForm(p=>({...p,effectiveDate:e.target.value}))}/></label>
            <label>{t(lang,'rdc.amendmentSigned','تاريخ التوقيع')}<input type="date" value={amendmentForm.signedDate} onChange={e=>setAmendmentForm(p=>({...p,signedDate:e.target.value}))}/></label>
            <label>{t(lang,'rdc.amendmentTitle','العنوان')}<input required maxLength={200} value={amendmentForm.title} onChange={e=>setAmendmentForm(p=>({...p,title:e.target.value}))}/></label>
            <label>{t(lang,'rdc.amendmentSummary','الملخص')}<textarea maxLength={2000} value={amendmentForm.summary} onChange={e=>setAmendmentForm(p=>({...p,summary:e.target.value}))}/></label>
            <label>{t(lang,'rdc.amendmentClauses','البنود (clause | version | text)')}<textarea required maxLength={20000} value={amendmentForm.clauses} onChange={e=>setAmendmentForm(p=>({...p,clauses:e.target.value}))} placeholder="8.2 | v2 | New clause text"/></label>
            <label>{t(lang,'rdc.amendmentNotes','ملاحظات')}<textarea maxLength={2000} value={amendmentForm.notes} onChange={e=>setAmendmentForm(p=>({...p,notes:e.target.value}))}/></label>
          </div>
          {evidencePicker()}
          <button type="submit" className="primary" disabled={govBusy}>{govBusy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.saveAmendment','حفظ تعديل (مسودة)')}</button>
        </form>}

        <div className="configblock">
          <h4>{t(lang,'rdc.conditionsMatrix','مصفوفة الشروط')}</h4>
          <p className="hint">{t(lang,'rdc.conditionsHint','الحالة: معتمد = ممتثل، معفى = معفى، مسودة/مقدم/مراجع = قيد المراجعة، مرفوض = فاشل.')}</p>
          <div className="programmeta">
            <div><small>{t(lang,'rdc.conditionsTotal','الإجمالي')}</small><strong>{conditionMatrix.summary.total}</strong></div>
            <div><small>{t(lang,'rdc.conditionsCompliant','ممتثل')}</small><strong>{conditionMatrix.summary.compliant}</strong></div>
            <div><small>{t(lang,'rdc.conditionsWaived','معفى')}</small><strong>{conditionMatrix.summary.waived}</strong></div>
            <div><small>{t(lang,'rdc.conditionsPending','قيد المراجعة')}</small><strong>{conditionMatrix.summary.pending}</strong></div>
            <div><small>{t(lang,'rdc.conditionsFailed','فاشل')}</small><strong>{conditionMatrix.summary.failed}</strong></div>
          </div>
          <div className="tablewrap"><table>
            <thead><tr>
              <th>{t(lang,'rdc.conditionCode','الرمز')}</th>
              <th>{t(lang,'rdc.conditionClause','البند')}</th>
              <th>{t(lang,'rdc.conditionTitle','العنوان')}</th>
              <th>{t(lang,'rdc.conditionThreshold','الحد')}</th>
              <th>{t(lang,'rdc.conditionUnit','الوحدة')}</th>
              <th>{t(lang,'rdc.conditionWaiver','الإعفاء')}</th>
              <th>{t(lang,'rdc.amendmentState','الحالة')}</th>
              <th>{t(lang,'rdc.actions','إجراءات')}</th>
            </tr></thead>
            <tbody>
              {conditionMatrix.conditions.map((r:DynamicValue)=><tr key={r.id}>
                <td><strong>{r.code}</strong></td>
                <td>{r.clause}</td>
                <td>{r.title}</td>
                <td>{r.threshold===null?'—':r.threshold}{r.thresholdMax!==null?` – ${r.thresholdMax}`:''}</td>
                <td>{r.unit}</td>
                <td>{r.waived?(r.waiverReason||t(lang,'rdc.waived','معفى')):'—'}</td>
                <td><span className={'badge '+badgeClass(r.state)}>{stateText(r.state)}</span> <span className={'badge '+(r.status==='failed'?'overdue':r.status==='waived'?'ok':r.status==='compliant'?'ok':'soon')}>{r.status}</span></td>
                <td style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                  {r.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={govBusy} onClick={()=>void workflowGovernance('contractual_condition',r.id,selectedConditions.find((x:DynamicValue)=>x.id===r.id)?.etag,'submit')}>{t(lang,'rdc.submit','تقديم')}</button>}
                  {r.state==='submitted'&&canReview&&<button type="button" className="secondary" disabled={govBusy} onClick={()=>void workflowGovernance('contractual_condition',r.id,selectedConditions.find((x:DynamicValue)=>x.id===r.id)?.etag,'review')}>{t(lang,'rdc.review','مراجعة')}</button>}
                  {r.state==='reviewed'&&canApprove&&<button type="button" className="primary" disabled={govBusy} onClick={()=>void workflowGovernance('contractual_condition',r.id,selectedConditions.find((x:DynamicValue)=>x.id===r.id)?.etag,'approve')}>{t(lang,'rdc.approve','اعتماد')}</button>}
                </td>
              </tr>)}
              {!conditionMatrix.conditions.length&&<tr><td colSpan={8}>{t(lang,'rdc.noConditions','لا توجد شروط تعاقديّة مسجلة.')}</td></tr>}
            </tbody>
          </table></div>
        </div>
        {canSave&&<form onSubmit={saveCondition} className="configblock">
          <h4>{t(lang,'rdc.newCondition','شرط تعاقدي جديد (مسودة)')}</h4>
          <div className="formgrid">
            <label>{t(lang,'rdc.conditionCode','الرمز')}<input required maxLength={40} value={conditionForm.code} onChange={e=>setConditionForm(p=>({...p,code:e.target.value}))}/></label>
            <label>{t(lang,'rdc.conditionClause','البند/ال clause')}<input required maxLength={80} value={conditionForm.clause} onChange={e=>setConditionForm(p=>({...p,clause:e.target.value}))}/></label>
            <label>{t(lang,'rdc.conditionTitle','العنوان')}<input required maxLength={200} value={conditionForm.title} onChange={e=>setConditionForm(p=>({...p,title:e.target.value}))}/></label>
            <label>{t(lang,'rdc.conditionDescription','الوصف')}<textarea maxLength={2000} value={conditionForm.description} onChange={e=>setConditionForm(p=>({...p,description:e.target.value}))}/></label>
            <label>{t(lang,'rdc.conditionCategory','الفئة')}<select value={conditionForm.category} onChange={e=>setConditionForm(p=>({...p,category:e.target.value}))}>
              <option value="technical">{t(lang,'rdc.catTechnical','فني')}</option>
              <option value="records">{t(lang,'rdc.catRecords','سجلات')}</option>
              <option value="financial">{t(lang,'rdc.catFinancial','مالي')}</option>
              <option value="custody">{t(lang,'rdc.catCustody','حيازة')}</option>
              <option value="regulatory">{t(lang,'rdc.catRegulatory','تنظيمي')}</option>
              <option value="commercial">{t(lang,'rdc.catCommercial','تجاري')}</option>
              <option value="other">{t(lang,'rdc.catOther','أخرى')}</option>
            </select></label>
            <label>{t(lang,'rdc.conditionComparator','المقارنة')}<select value={conditionForm.comparator} onChange={e=>setConditionForm(p=>({...p,comparator:e.target.value,unit:e.target.value==='none'?'none':conditionForm.unit}))}>
              <option value="none">{t(lang,'rdc.cmpNone','بدون مقارنة')}</option>
              <option value="lte">{t(lang,'rdc.cmpLte','أقل أو يساوي')}</option>
              <option value="gte">{t(lang,'rdc.cmpGte','أكبر أو يساوي')}</option>
              <option value="eq">{t(lang,'rdc.cmpEq','يساوي')}</option>
              <option value="range">{t(lang,'rdc.cmpRange','ضمن مجال')}</option>
            </select></label>
            <label>{t(lang,'rdc.conditionThreshold','الحد')}<input type="number" min="0" value={conditionForm.threshold} onChange={e=>setConditionForm(p=>({...p,threshold:e.target.value}))} disabled={conditionForm.comparator==='none'}/></label>
            <label>{t(lang,'rdc.conditionThresholdMax','الحد الأعلى')}<input type="number" min="0" value={conditionForm.thresholdMax} onChange={e=>setConditionForm(p=>({...p,thresholdMax:e.target.value}))} disabled={conditionForm.comparator!=='range'}/></label>
            <label>{t(lang,'rdc.conditionUnit','الوحدة')}<select value={conditionForm.unit} onChange={e=>setConditionForm(p=>({...p,unit:e.target.value}))} disabled={conditionForm.comparator==='none'}>
              <option value="none">{t(lang,'rdc.unitNone','بدون')}</option>
              <option value="flight_hours">{t(lang,'rdc.unitHours','ساعات طيران')}</option>
              <option value="flight_cycles">{t(lang,'rdc.unitCycles','دورات')}</option>
              <option value="calendar_days">{t(lang,'rdc.unitDays','أيام')}</option>
              <option value="calendar_months">{t(lang,'rdc.unitMonths','أشهر')}</option>
              <option value="count">{t(lang,'rdc.unitCount','عدد')}</option>
              <option value="currency">{t(lang,'rdc.unitCurrency','مبلغ')}</option>
              <option value="percent">{t(lang,'rdc.unitPercent','نسبة')}</option>
            </select></label>
            <label style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={conditionForm.evidenceRequired} onChange={e=>setConditionForm(p=>({...p,evidenceRequired:e.target.checked}))}/>{t(lang,'rdc.conditionEvidenceRequired','يتطلب شاهدًا')}</label>
            <label style={{display:'flex',alignItems:'center',gap:6}}><input type="checkbox" checked={conditionForm.waived} onChange={e=>setConditionForm(p=>({...p,waived:e.target.checked}))}/>{t(lang,'rdc.conditionWaived','معفى')}</label>
            {conditionForm.waived&&<label>{t(lang,'rdc.conditionWaiverReason','سبب الإعفاء')}<textarea required maxLength={2000} value={conditionForm.waiverReason} onChange={e=>setConditionForm(p=>({...p,waiverReason:e.target.value}))}/></label>}
          </div>
          {evidencePicker()}
          <button type="submit" className="primary" disabled={govBusy}>{govBusy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.saveCondition','حفظ شرط (مسودة)')}</button>
        </form>}
      </section>
    </>}
  </div>;
}

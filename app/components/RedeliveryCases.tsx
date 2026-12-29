'use client';
import {useEffect,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {useLanguage} from './LanguageProvider';
import {t,type Lang} from '../../lib/i18n';
import {redeliveryCaseTypes,redeliveryStages,stageIndex,redeliveryDimensions,redeliveryDimensionStates} from '../../lib/redelivery-case-model';
import {contractAmendmentTimeline} from '../../lib/contract-amendment';
import {contractualConditionsMatrix} from '../../lib/contractual-condition';
import {RefreshCw,AlertTriangle,CheckCircle2,XCircle,Clock,Plane,ShieldCheck,FileText,Package,Wrench} from 'lucide-react';

type CaseItem = {
  id:string; state:string; etag:string; caseReference?:string; aircraftId?:string; contractReference?:string; caseType?:string;
  lessor?:string; lessee?:string; effectiveRedeliveryDate?:string; originalRedeliveryDate?:string; stage:string;
  readiness?:string; dimensions?:any[]; reasons?:string[]; lessorState?:string; custodyState?:string; handoverState?:string;
  financialState?:string; financialOutstanding?:number|null; openExceptions?:number; resolvedExceptions?:number;
  reopenCount?:number; closed?:boolean; liveReadiness?:any; data?:any;
};
type EvidenceVersion = {id:string;label:string};
type ActionKey = 'advance'|'correction'|'dimension'|'package'|'conditions'|'lessor'|'handover'|'financial'|'custody'|'exceptions'|'reopen';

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
};
const ACTION_KEYS:ActionKey[]=['advance','correction','dimension','package','conditions','lessor','handover','financial','custody','exceptions','reopen'];
const EMPTY_FORMS:Record<ActionKey,Record<string,any>>={
  advance:{note:''},
  correction:{targetStage:'',note:''},
  dimension:{dimension:'',state:'PENDING',note:''},
  package:{digest:'',generatedAt:'',signed:false},
  conditions:{conditionId:''},
  lessor:{state:'accepted',decidedAt:'',note:'',conditions:''},
  handover:{date:'',location:'',hours:'',cycles:'',fuel:'',lessorRep:'',lesseeRep:'',note:''},
  financial:{state:'reconciled',outstanding:'',note:''},
  custody:{state:'transferred',transferredAt:'',location:'',note:''},
  exceptions:{ref:'',description:'',reason:'',responsible:'',dueDate:'',exceptionId:'',decision:'approved',note:''},
  reopen:{note:''},
};

const humanize=(value:string)=>String(value||'').replace(/[_-]+/g,' ').replace(/^\w/,c=>c.toUpperCase());
const badgeClass=(state:string)=>{
  const s=String(state||'').toUpperCase();
  if(['PASS','ACCEPTED','TRANSFERRED','COMPLETED','SETTLED','APPROVED','CLOSED','RECONCILED','RESOLVED'].includes(s))return 'ok';
  if(['FAIL','BLOCKED','REJECTED','DISPUTED','OVERDUE'].includes(s))return 'overdue';
  if(['WARNING','PENDING','UNDER_REVIEW','NOT_SUBMITTED','CONDITIONALLY_ACCEPTED','TRANSFER_PENDING','WITH_LESSEE','OPEN','SUBMITTED','REVIEWED','DRAFT'].includes(s))return 'soon';
  return 'unknown';
};
const fmtAmount=(value:any)=>value===null||value===undefined||value===''?'—':Number.isFinite(Number(value))?Number(value).toLocaleString('en-US',{maximumFractionDigits:2}):String(value);

export default function RedeliveryCases({permissions}:{permissions:string[]}){
  const {lang}=useLanguage();
  const [cases,setCases]=useState<CaseItem[]>([]);
  const [aircraft,setAircraft]=useState<any[]>([]);
  const [evidence,setEvidence]=useState<EvidenceVersion[]>([]);
  const [amendments,setAmendments]=useState<any[]>([]);
  const [conditionsList,setConditionsList]=useState<any[]>([]);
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
  const [form,setForm]=useState<Record<string,any>>(()=>({...EMPTY_FORMS.advance}));
  const [evidenceIds,setEvidenceIds]=useState<string[]>([]);

  const stageText=(value:string)=>lang==='en'?(EN_STAGE[value]||humanize(value)):(AR_STAGE[value]||humanize(value));
  const dimText=(value:string)=>lang==='en'?(EN_DIM[value]||humanize(value)):(AR_DIM[value]||humanize(value));
  const stateText=(value:string)=>{const row=STATE_TEXT[value];return row?(lang==='en'?row.en:row.ar):humanize(value)};
  const caseTypeText=(value:string)=>lang==='en'?(redeliveryCaseTypes[value]||humanize(value)):(AR_CASE_TYPE[value]||redeliveryCaseTypes[value]||humanize(value));
  const aircraftName=(id:string)=>String(aircraft.find(a=>a.id===id)?.name||'').trim()||'—';
  const actionLabel=(key:ActionKey)=>t(lang,'rdc.action.'+key,({
    advance:'تقدم',correction:'تصحيح',dimension:'تسجيل بعد الجاهزية',package:'تسجيل الحزمة',conditions:'حل الشروط',lessor:'قرار المؤجر',handover:'التسليم',financial:'المالية',custody:'الحيازة',exceptions:'الاستثناءات',reopen:'إعادة فتح',
  } as Record<ActionKey,string>)[key]);

  async function load(keepId?:string){
    setLoading(true);setLoadError('');
    try{
      const [res,docRes]=await Promise.all([apiFetch('/api/redelivery-cases'),apiFetch('/api/documents').catch(()=>null)]);
      const j:any=await res.json().catch(()=>({}));
      if(!res.ok)throw Error(j.error||t(lang,'rdc.loadFailed','تعذر تحميل حالات الإرجاع.'));
      const dj:any=docRes&&docRes.ok?await docRes.json().catch(()=>({})):{};
      const next:CaseItem[]=Array.isArray(j.cases)?j.cases:[];
      const docCodes=new Map((dj.documents||[]).map((d:any)=>[d.id,d.code]));
      setCases(next);
      setAircraft(Array.isArray(j.aircraft)?j.aircraft:[]);
      setAmendments(Array.isArray(j.contractAmendments)?j.contractAmendments:[]);
      setConditionsList(Array.isArray(j.contractualConditions)?j.contractualConditions:[]);
      setEvidence((dj.versions||[]).filter((v:any)=>v.published).map((v:any)=>({
        id:String(v.id),
        label:`${docCodes.get(v.document_id)||v.document_id||''} / ${v.revision||''} — ${v.file_name||v.id}`,
      })));
      setSelectedId(prev=>keepId??(prev&&next.some(c=>c.id===prev)?prev:(next[0]?.id||null)));
    }catch(e:any){setLoadError(e.message||String(e))}
    finally{setLoading(false)}
  }
  useEffect(()=>{void load()},[]);

  const selected=cases.find(c=>c.id===selectedId)||null;
  const data:any=selected?.data||{};
  const live:any=selected?.liveReadiness||{};
  const liveDims:any[]=Array.isArray(live.dimensions)&&live.dimensions.length?live.dimensions:(selected?.dimensions||[]).map((d:any)=>({
    key:d.key,state:d.state,recorded:d.state,live:null,derived:false,detail:t(lang,'rdc.noLive','لا اشتقاق حي؛ استُخدم التقييم المسجل.'),source:[],
  }));
  const exceptions:any[]=Array.isArray(data.exceptions)?data.exceptions:[];
  const la:any=data.lessorAcceptance||{};
  const ho:any=data.handover||{};
  const fin:any=data.financial||{};
  const cu:any=data.custody||{};
  const canAct=permissions.includes('manage_technical')||permissions.includes('approve');
  const canSave=permissions.includes('manage_technical');
  const canReview=permissions.includes('review');
  const canApprove=permissions.includes('approve');
  const canSubmit=canAct&&selected?.state==='approved'&&selected?.stage!=='closed';
  const canReopen=canAct&&selected?.state==='approved'&&selected?.stage==='closed'&&permissions.includes('approve');
  const currentIndex=selected?stageIndex(selected.stage):-1;
  const nextStage=currentIndex>=0?redeliveryStages[currentIndex+1]:undefined;
  const priorStages=currentIndex>0?redeliveryStages.slice(0,currentIndex):[];

  function chooseCase(id:string){
    setSelectedId(id);setForm({...EMPTY_FORMS[actionTab]});setEvidenceIds([]);setActionError('');setMessage('');
  }
  function openTab(key:ActionKey){
    setActionTab(key);setForm({...EMPTY_FORMS[key]});setEvidenceIds([]);setActionError('');setMessage('');
  }
  function setField(key:string,value:any){setForm(prev=>({...prev,[key]:value}))}
  function toggleEvidence(id:string,checked:boolean){setEvidenceIds(prev=>checked?[...prev,id]:prev.filter(x=>x!==id))}
  function requireEvidence(){if(!evidenceIds.length)throw Error(t(lang,'rdc.evidenceRequired','اختر دليلاً منشوراً واحداً على الأقل.'))}

  async function postAction(payload:Record<string,unknown>){
    if(!selected)return;
    setBusy(true);setActionError('');setMessage('');
    try{
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'case',id:selected.id,etag:selected.etag,data:payload})});
      const j:any=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      setMessage(t(lang,'rdc.saved','تم حفظ إجراء الحالة.'));
      await load(selected.id);
    }catch(e:any){setActionError(e.message||String(e))}
    finally{setBusy(false)}
  }
  async function submitAction(e:any){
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
        payload={action:'package',digest:String(form.digest||'').trim(),generatedAt:String(form.generatedAt||'').trim(),signed:!!form.signed};
      }else if(actionTab==='conditions'){
        requireEvidence();
        payload={action:'condition_resolve',id:String(form.conditionId||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='lessor'){
        requireEvidence();
        payload={action:'lessor',state:String(form.state||''),decidedAt:String(form.decidedAt||''),note:String(form.note||''),evidenceVersionIds:evidenceIds,
          ...(form.state==='conditionally_accepted'?{conditions:String(form.conditions||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean)}:{})};
      }else if(actionTab==='handover'){
        requireEvidence();
        payload={action:'handover',date:String(form.date||''),location:String(form.location||''),hours:form.hours,cycles:form.cycles,fuel:String(form.fuel||''),lessorRep:String(form.lessorRep||''),lesseeRep:String(form.lesseeRep||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='financial'){
        requireEvidence();
        payload={action:'financial',state:String(form.state||''),outstanding:form.outstanding,note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='custody'){
        if(form.state==='transferred')requireEvidence();
        payload={action:'custody',state:String(form.state||''),transferredAt:String(form.transferredAt||''),location:String(form.location||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }else if(actionTab==='reopen'){
        payload={action:'reopen',note:String(form.note||'')};
      }else{
        requireEvidence();
        payload={action:'exception_decide',id:String(form.exceptionId||''),decision:String(form.decision||''),note:String(form.note||''),evidenceVersionIds:evidenceIds};
      }
      await postAction(payload);
    }catch(err:any){setActionError(err.message||String(err))}
  }
  async function submitAddException(e:any){
    e.preventDefault();
    await postAction({action:'exception_add',ref:String(form.ref||''),description:String(form.description||''),reason:String(form.reason||''),responsible:String(form.responsible||''),dueDate:String(form.dueDate||'')});
  }
  async function submitDecideException(e:any){
    e.preventDefault();
    try{
      requireEvidence();
      await postAction({action:'exception_decide',id:String(form.exceptionId||''),decision:String(form.decision||''),note:String(form.note||''),evidenceVersionIds:evidenceIds});
    }catch(err:any){setActionError(err.message||String(err))}
  }

  const selectedContractId=String(data.contractId||'');
  const selectedAmendments=amendments.filter((r:any)=>String(r?.data?.contractId||'')===selectedContractId);
  const selectedConditions=conditionsList.filter((r:any)=>String(r?.data?.contractId||'')===selectedContractId);
  const amendmentTimeline=contractAmendmentTimeline(selectedAmendments.map((r:any)=>({id:r.id,code:r.code,state:r.state,kind:'contract_amendment',data:r.data||{}})));
  const conditionMatrix=contractualConditionsMatrix(selectedConditions.map((r:any)=>({id:r.id,code:r.code,state:r.state,kind:'contractual_condition',data:r.data||{}})));

  async function saveAmendment(e:any){
    e.preventDefault();
    if(!selected||!selectedContractId)return;
    setGovBusy(true);setGovError('');
    try{
      const clauses=amendmentForm.clauses.split('\n').map((line:string)=>{
        const parts=line.split('|');
        return {clause:String(parts[0]||'').trim(),version:String(parts[1]||'').trim()||'v1',text:parts.slice(2).join('|').trim(),previousText:''};
      }).filter((c:any)=>c.clause&&c.text);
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
      const j:any=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      setAmendmentForm({reference:'',amendmentType:'amendment',effectiveDate:'',signedDate:'',title:'',summary:'',clauses:'',notes:''});
      setEvidenceIds([]);
      await load(selected.id);
    }catch(err:any){setGovError(err.message||String(err))}
    finally{setGovBusy(false)}
  }

  async function saveCondition(e:any){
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
      const j:any=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      setConditionForm({code:'',clause:'',title:'',description:'',category:'technical',comparator:'none',threshold:'',thresholdMax:'',unit:'none',evidenceRequired:true,waived:false,waiverReason:''});
      setEvidenceIds([]);
      await load(selected.id);
    }catch(err:any){setGovError(err.message||String(err))}
    finally{setGovBusy(false)}
  }

  async function workflowGovernance(kind:string,id:string,etag:string,action:string){
    if(!selected)return;
    setGovBusy(true);setGovError('');
    try{
      const r=await apiFetch('/api/control',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,kind,id,etag})});
      const j:any=await r.json().catch(()=>({}));
      if(!r.ok)throw Error(j.error||t(lang,'rdc.actionFailed','تعذر تنفيذ الإجراء.'));
      await load(selected.id);
    }catch(err:any){setGovError(err.message||String(err))}
    finally{setGovBusy(false)}
  }

  const evidencePicker=()=><div className="configblock">
    <h4>{t(lang,'rdc.evidence','الأدلة المنشورة')}</h4>
    <p className="hint">{t(lang,'rdc.evidenceHint','اختر إصدارات المستندات المنشورة التي يتطلبها الإجراء.')}</p>
    {evidence.length?<div className="checksrow">{evidence.map(v=><label className="check" key={v.id}><input type="checkbox" checked={evidenceIds.includes(v.id)} onChange={e=>toggleEvidence(v.id,e.target.checked)}/>{v.label}</label>)}</div>:<p className="hint">{t(lang,'rdc.noEvidence','لا توجد إصدارات مستندات منشورة متاحة.')}</p>}
  </div>;

  return <div className="modulegrid">
    <div className="modulehero">
      <div>
        <span className="eyebrow">AIRCRAFT REDELIVERY</span>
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
      <button type="button" className="secondary" onClick={()=>void load(selectedId||undefined)} disabled={loading||busy}><RefreshCw size={14}/> {t(lang,'rdc.refresh','تحديث')}</button>
    </div>

    {loading&&!cases.length&&<p>{t(lang,'rdc.loading','جارٍ التحميل…')}</p>}
    {!loading&&!cases.length&&!loadError&&<section className="panel modulepanel"><p>{t(lang,'rdc.empty','لا توجد حالات إرجاع مسجلة.')}</p></section>}

    {selected&&<>
      <section className="panel modulepanel">
        <div className="sectionhead">
          <div>
            <span className="eyebrow">{selected.contractReference||''}</span>
            <h2>{selected.caseReference||selected.id}</h2>
            <p>{aircraftName(selected.aircraftId||'')} · {caseTypeText(selected.caseType||'')}</p>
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
          <div><small>{t(lang,'rdc.openExceptions','الاستثناءات المفتوحة')}</small><strong>{selected.openExceptions??exceptions.filter(e=>e.state==='open').length}</strong></div>
        </div>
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
            <th>{t(lang,'rdc.live','الحالة الحية')}</th>
            <th>{t(lang,'rdc.recorded','الحالة المسجلة')}</th>
            <th>{t(lang,'rdc.detail','التفصيل')}</th>
            <th>{t(lang,'rdc.source','المصدر')}</th>
          </tr></thead>
          <tbody>
            {liveDims.map((d:any)=><tr key={d.key}>
              <td><strong>{dimText(d.key)}</strong><small className="mono">{d.key}</small></td>
              <td><span className={'badge '+badgeClass(d.state)}>{stateText(d.state)}</span></td>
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
            <small>{t(lang,'rdc.lessorState','قبول المؤجر')}</small>
            <strong><span className={'badge '+badgeClass(la.state||'not_submitted')}>{stateText(la.state||'not_submitted')}</span></strong>
            {la.decidedAt&&<small>{stateText('submitted')} {la.decidedAt}</small>}
            {!!(la.conditions&&la.conditions.length)&&<ul className="plainlist">{la.conditions.map((c:any)=><li key={c.id}>{c.text} <span className={'badge '+(c.resolved?'ok':'soon')}>{stateText(c.resolved?'resolved':'unresolved')}</span></li>)}</ul>}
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
          <tbody>{exceptions.map((e:any)=><tr key={e.id}>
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
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyDimension','تسجيل البعد')}</button>
          </form>}
          {actionTab==='package'&&<form onSubmit={submitAction}>
            <p className="hint">{t(lang,'rdc.packageHint','سجّل بصمة حزمة الإرجاع المولدة. يلزم أن تكون الحالة في مرحلة تحضير الحزمة أو بعدها وأن تكون الجاهزية الحية ناجحة.')}</p>
            <div className="formgrid">
              <label>{t(lang,'rdc.packageDigest','بصمة الحزمة (SHA-256)')}<input required maxLength={64} value={form.digest||''} onChange={e=>setField('digest',e.target.value)}/></label>
              <label>{t(lang,'rdc.packageGeneratedAt','وقت توليد الحزمة (ISO)')}<input required placeholder="2026-12-29T09:00:00.000Z" value={form.generatedAt||''} onChange={e=>setField('generatedAt',e.target.value)}/></label>
              <label className="check"><input type="checkbox" checked={!!form.signed} onChange={e=>setField('signed',e.target.checked)}/>{t(lang,'rdc.packageSigned','الحزمة موقعة')}</label>
            </div>
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyPackage','تسجيل الحزمة')}</button>
          </form>}
          {actionTab==='conditions'&&<form onSubmit={submitAction}>
            <p className="hint">{t(lang,'rdc.conditionsHint','حل شرطًا واحدًا من شروط القبول المشروط مع دليل منشور.')}</p>
            <div className="formgrid">
              <label>{t(lang,'rdc.conditionSelect','الشرط')}<select required value={form.conditionId||''} onChange={e=>setField('conditionId',e.target.value)}>
                <option value="">—</option>{(la.conditions||[]).map((c:any)=><option key={c.id} value={c.id}>{c.text} — {stateText(c.resolved?'resolved':'unresolved')}</option>)}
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
          {actionTab==='handover'&&<form onSubmit={submitAction}>
            <div className="formgrid">
              <label>{t(lang,'rdc.handoverDate','تاريخ التسليم الفعلي')}<input type="date" required value={form.date||''} onChange={e=>setField('date',e.target.value)}/></label>
              <label>{t(lang,'rdc.location','الموقع')}<input required maxLength={160} value={form.location||''} onChange={e=>setField('location',e.target.value)}/></label>
              <label>{t(lang,'rdc.hours','ساعات الطائرة عند التسليم')}<input type="number" min={0} step="any" required value={form.hours??''} onChange={e=>setField('hours',e.target.value)}/></label>
              <label>{t(lang,'rdc.cycles','دورات الطائرة عند التسليم')}<input type="number" min={0} step="1" required value={form.cycles??''} onChange={e=>setField('cycles',e.target.value)}/></label>
              <label>{t(lang,'rdc.lessorRep','ممثل المؤجر')}<input required maxLength={160} value={form.lessorRep||''} onChange={e=>setField('lessorRep',e.target.value)}/></label>
              <label>{t(lang,'rdc.lesseeRep','ممثل المستأجر')}<input required maxLength={160} value={form.lesseeRep||''} onChange={e=>setField('lesseeRep',e.target.value)}/></label>
              <label>{t(lang,'rdc.fuel','حالة الوقود')}<input maxLength={120} value={form.fuel||''} onChange={e=>setField('fuel',e.target.value)}/></label>
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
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
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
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
              <label>{t(lang,'rdc.location','الموقع')}<input maxLength={160} value={form.location||''} onChange={e=>setField('location',e.target.value)}/></label>
              <label>{t(lang,'rdc.note','ملاحظة')}<textarea maxLength={2000} value={form.note||''} onChange={e=>setField('note',e.target.value)}/></label>
            </div>
            {form.state==='transferred'&&evidencePicker()}
            <button type="submit" className="primary" disabled={busy}>{busy?t(lang,'rdc.working','جارٍ الحفظ…'):t(lang,'rdc.applyCustody','تسجيل الحيازة')}</button>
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
                  <option value="">—</option>{exceptions.map((e:any)=><option key={e.id} value={e.id}>{e.ref} — {stateText(e.state)}</option>)}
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
            {selectedAmendments.map((r:any)=><tr key={r.id}>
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
              {conditionMatrix.conditions.map((r:any)=><tr key={r.id}>
                <td><strong>{r.code}</strong></td>
                <td>{r.clause}</td>
                <td>{r.title}</td>
                <td>{r.threshold===null?'—':r.threshold}{r.thresholdMax!==null?` – ${r.thresholdMax}`:''}</td>
                <td>{r.unit}</td>
                <td>{r.waived?(r.waiverReason||t(lang,'rdc.waived','معفى')):'—'}</td>
                <td><span className={'badge '+badgeClass(r.state)}>{stateText(r.state)}</span> <span className={'badge '+(r.status==='failed'?'overdue':r.status==='waived'?'ok':r.status==='compliant'?'ok':'soon')}>{r.status}</span></td>
                <td style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                  {r.state==='draft'&&canSave&&<button type="button" className="secondary" disabled={govBusy} onClick={()=>void workflowGovernance('contractual_condition',r.id,selectedConditions.find((x:any)=>x.id===r.id)?.etag,'submit')}>{t(lang,'rdc.submit','تقديم')}</button>}
                  {r.state==='submitted'&&canReview&&<button type="button" className="secondary" disabled={govBusy} onClick={()=>void workflowGovernance('contractual_condition',r.id,selectedConditions.find((x:any)=>x.id===r.id)?.etag,'review')}>{t(lang,'rdc.review','مراجعة')}</button>}
                  {r.state==='reviewed'&&canApprove&&<button type="button" className="primary" disabled={govBusy} onClick={()=>void workflowGovernance('contractual_condition',r.id,selectedConditions.find((x:any)=>x.id===r.id)?.etag,'approve')}>{t(lang,'rdc.approve','اعتماد')}</button>}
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

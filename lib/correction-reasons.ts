// رموز سبب التصحيح — توافق مفهوم Adjustment Reason Code في أنظمة CAMO العالمية (AMOS/TRAX).
// الرموز الستة الافتراضية تُزرع كقائمة ابتدائية، ويمكن لمدير النظام إضافة رموز جديدة من شاشة الإعدادات
// (نوع الإعداد: correction_reasons / code: list في settings_versions) تظهر فورًا في نموذج طلب التصحيح.
// يُخزَّن الرمز المختار داخل حقل data في جدول corrections بوصفه reasonCode، دون تغيير مخطط قاعدة البيانات.
export const correctionReasonCodes:Record<string,string>={
 data_entry:'خطأ إدخال بيانات',
 reading_error:'خطأ قراءة عداد / مؤشر',
 maintenance_effect:'أثر صيانة أو عمرة',
 audit_finding:'نتيجة تدقيق داخلي أو جهة رقابية',
 system_migration:'تسوية ترحيل من نظام سابق',
 other:'أخرى — تُوضَّح تفصيلًا في السبب'
};
export function reasonCodeLabel(code:unknown):string{return correctionReasonCodes[String(code)]||'غير محدد'}
export function isValidReasonCode(v:unknown):boolean{return typeof v==='string'&&Object.prototype.hasOwnProperty.call(correctionReasonCodes,v)}
export type ReasonItem={id:string,code:string,label:string,active:boolean,builtin:boolean};
export const defaultReasonItems:ReasonItem[]=Object.entries(correctionReasonCodes).map(([code,label])=>({id:'builtin-'+code,code,label,active:true,builtin:true}));
// قائمة الرموز المُدارة: إضافة وتعديل تسمية وتعطيل فقط — لا حذف ولا تغيير المفتاح الثابت (حماية سلسلة التدقيق).
export function normalizeReasonList(raw:Record<string,unknown>,prior?:Record<string,unknown>):{items:ReasonItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>60)throw Error('قائمة رموز سبب التصحيح غير صالحة');
 const items:ReasonItem[]=raw.items.map((it:Record<string,unknown>,n:number)=>{
  const code=String(it?.code||'').trim(),label=String(it?.label||'').trim();
  if(!/^[A-Za-z0-9_-]{1,40}$/.test(code))throw Error('مفتاح رمز السبب رقم '+(n+1)+' غير صالح');
  if(!label||label.length>80)throw Error('تسمية رمز السبب رقم '+(n+1)+' مطلوبة بحد 80 حرفًا');
  return {id:String(it?.id||'code-'+code),code,label,active:it?.active!==false,builtin:it?.builtin===true};
 });
 const codes=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(codes.has(it.code))throw Error('مفتاح رمز السبب مكرر: '+it.code);
  if(labels.has(it.label))throw Error('تسمية رمز السبب مكررة: '+it.label);
  codes.add(it.code);labels.add(it.label);
 }
 if(Array.isArray(prior?.items)&&prior.items.length){
  for(const old of prior.items){
   const kept=items.find((i:ReasonItem)=>i.id===old.id||i.code===old.code);
   if(!kept)throw Error('لا يمكن حذف رمز سبب قائم؛ استخدم التعطيل لحماية الطلبات السابقة');
   if(kept.code!==old.code)throw Error('لا يمكن تغيير المفتاح الثابت لرمز السبب؛ عدّل التسمية فقط');
  }
 }
 return {items};
}
// 0.44.0 — Phase 3+4+5: per-kind metadata for correction types
// Phase 3: per-kind reason codes (which reason codes apply to which kind)
// Phase 4: variable approval level (two_person vs three_person based on severity)
// Phase 5: regulatory impact (description of regulatory consequences)
export type ApprovalLevel='two_person'|'three_person';
export const CORRECTION_BASE_KINDS=['counters','identity','flight','completion','independent_counters','configuration'] as const;
export type CorrectionBaseKind=typeof CORRECTION_BASE_KINDS[number];
export interface CorrectionKindMeta{
 kind:string;
 approvalLevel:ApprovalLevel;
 regulatoryImpact:string;
 reasonCodes:string[];
}
export const correctionKindMeta:Record<string,CorrectionKindMeta>={
 counters:{kind:'counters',approvalLevel:'two_person',regulatoryImpact:'لا تأثير تنظيمي مباشر؛ تأثير على حسابات الاستحقاق',reasonCodes:['data_entry','reading_error','maintenance_effect','audit_finding','system_migration','other']},
 identity:{kind:'identity',approvalLevel:'three_person',regulatoryImpact:'⚠️ إشعار الجهة الرقابية إلزامي — تغيير MSN أو بلد التسجيل يتطلب تحديث التسجيل الرسمي',reasonCodes:['data_entry','audit_finding','system_migration','other']},
 flight:{kind:'flight',approvalLevel:'two_person',regulatoryImpact:'لا تأثير تنظيمي مباشر؛ تأثير على عدادات الاستخدام',reasonCodes:['data_entry','audit_finding','system_migration','other']},
 completion:{kind:'completion',approvalLevel:'two_person',regulatoryImpact:'لا تأثير تنظيمي مباشر؛ تأثير على حسابات الاستحقاق',reasonCodes:['data_entry','maintenance_effect','audit_finding','other']},
 independent_counters:{kind:'independent_counters',approvalLevel:'two_person',regulatoryImpact:'لا تأثير تنظيمي مباشر؛ تأثير على عمر المكوّن',reasonCodes:['reading_error','maintenance_effect','audit_finding','other']},
 configuration:{kind:'configuration',approvalLevel:'three_person',regulatoryImpact:'⚠️ تحديث دليل الصيانة可能 مطلوب — تغيير مرجع التركيب يؤثر على تتبّع المكوّنات',reasonCodes:['data_entry','audit_finding','system_migration','other']},
};
export function kindReasonCodes(kind:string):string[]{return correctionKindMeta[kind]?.reasonCodes||Object.keys(correctionReasonCodes)}
export function kindApprovalLevel(kind:string):ApprovalLevel{return correctionKindMeta[kind]?.approvalLevel||'two_person'}
export function kindRegulatoryImpact(kind:string):string{return correctionKindMeta[kind]?.regulatoryImpact||'غير محدد'}

// 0.55.0 — Correction kinds (types) managed via Settings (like reason codes).
// Stored as setting kind='correction_kinds', code='list'.
export interface CorrectionKindItem {
  id: string;
  code: string;          // kind key (e.g. counters)
  baseKind: CorrectionBaseKind; // which built-in correction engine applies
  label: string;
  active: boolean;
  builtin: boolean;
  entityType: 'aircraft' | 'flight' | 'task' | 'component';
  fields: string[];      // subset of fieldLabels keys
  approvalLevel: ApprovalLevel;
  regulatoryImpact: string;
  reasonCodes: string[];
  group: string;         // grouping label in the dropdown
}

export const defaultCorrectionKindItems: CorrectionKindItem[] = [
  { id: 'builtin-counters', code: 'counters', baseKind: 'counters', label: 'عدادات طائرة', active: true, builtin: true, entityType: 'aircraft', fields: ['hours', 'cycles'], approvalLevel: 'two_person', regulatoryImpact: 'لا تأثير تنظيمي مباشر؛ تأثير على حسابات الاستحقاق', reasonCodes: ['data_entry', 'reading_error', 'maintenance_effect', 'audit_finding', 'system_migration', 'other'], group: 'طائرة' },
  { id: 'builtin-identity', code: 'identity', baseKind: 'identity', label: 'هوية طائرة', active: true, builtin: true, entityType: 'aircraft', fields: ['msn', 'manufacturer', 'family', 'model', 'registrationCountry', 'authority'], approvalLevel: 'three_person', regulatoryImpact: '⚠️ إشعار الجهة الرقابية إلزامي', reasonCodes: ['data_entry', 'audit_finding', 'system_migration', 'other'], group: 'طائرة' },
  { id: 'builtin-flight', code: 'flight', baseKind: 'flight', label: 'استخدام رحلة', active: true, builtin: true, entityType: 'flight', fields: ['durationMinutes', 'cycles', 'flightNumber', 'from', 'to', 'departure'], approvalLevel: 'two_person', regulatoryImpact: 'لا تأثير تنظيمي مباشر؛ تأثير على عدادات الاستخدام', reasonCodes: ['data_entry', 'audit_finding', 'system_migration', 'other'], group: 'رحلة' },
  { id: 'builtin-completion', code: 'completion', baseKind: 'completion', label: 'تنفيذ معتمد', active: true, builtin: true, entityType: 'task', fields: ['date', 'hours', 'cycles', 'reference', 'performedBy', 'notes', 'exceptionReference'], approvalLevel: 'two_person', regulatoryImpact: 'لا تأثير تنظيمي مباشر؛ تأثير على حسابات الاستحقاق', reasonCodes: ['data_entry', 'maintenance_effect', 'audit_finding', 'other'], group: 'مهمة' },
  { id: 'builtin-independent_counters', code: 'independent_counters', baseKind: 'independent_counters', label: 'عدادات محرك/APU مستقلة', active: true, builtin: true, entityType: 'component', fields: ['totalHours', 'totalCycles'], approvalLevel: 'two_person', regulatoryImpact: 'لا تأثير تنظيمي مباشر؛ تأثير على عمر المكوّن', reasonCodes: ['reading_error', 'maintenance_effect', 'audit_finding', 'other'], group: 'مكوّن' },
  { id: 'builtin-configuration', code: 'configuration', baseKind: 'configuration', label: 'تكوين (تركيب مكوّن)', active: true, builtin: true, entityType: 'component', fields: ['installationAt', 'installationReference'], approvalLevel: 'three_person', regulatoryImpact: '⚠️ تحديث دليل الصيانة可能 مطلوب', reasonCodes: ['data_entry', 'audit_finding', 'system_migration', 'other'], group: 'مكوّن' },
];

export function normalizeCorrectionKindList(raw: Record<string,unknown>, prior?: Record<string,unknown>): { items: CorrectionKindItem[] } {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items) || raw.items.length < 1 || raw.items.length > 60) throw Error('قائمة أنواع التصحيح غير صالحة');
  const items: CorrectionKindItem[] = raw.items.map((it: Record<string,unknown>, n: number) => {
    const code = String(it?.code || '').trim(), label = String(it?.label || '').trim();
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(code)) throw Error('مفتاح نوع التصحيح رقم ' + (n + 1) + ' غير صالح');
    if (!label || label.length > 80) throw Error('تسمية نوع التصحيح رقم ' + (n + 1) + ' مطلوبة بحد 80 حرفًا');
    const entityType = (['aircraft', 'flight', 'task', 'component'].includes(String(it?.entityType)) ? String(it?.entityType) : 'aircraft') as CorrectionKindItem['entityType'];
    const approvalLevel: ApprovalLevel = it?.approvalLevel === 'three_person' ? 'three_person' : 'two_person';
    const baseKind: CorrectionBaseKind = (CORRECTION_BASE_KINDS as readonly string[]).includes(String(it?.baseKind)) ? (String(it?.baseKind) as CorrectionBaseKind) : (entityType === 'flight' ? 'flight' : entityType === 'task' ? 'completion' : entityType === 'component' ? 'independent_counters' : 'counters');
    const fields = Array.isArray(it?.fields) ? it.fields.map((x: unknown) => String(x).trim()).filter(Boolean).slice(0, 40) : [];
    const reasonCodes = Array.isArray(it?.reasonCodes) ? it.reasonCodes.map((x: unknown) => String(x).trim()).filter(Boolean) : [];
    return {
      id: String(it?.id || 'kind-' + code),
      code,
      baseKind,
      label,
      active: it?.active !== false,
      builtin: it?.builtin === true,
      entityType,
      fields,
      approvalLevel,
      regulatoryImpact: String(it?.regulatoryImpact || '').slice(0, 300),
      reasonCodes,
      group: String(it?.group || 'أخرى').slice(0, 40),
    };
  });
  const codes = new Set<string>(), labels = new Set<string>();
  for (const it of items) {
    if (codes.has(it.code)) throw Error('مفتاح نوع التصحيح مكرر: ' + it.code);
    if (labels.has(it.label)) throw Error('تسمية نوع التصحيح مكررة: ' + it.label);
    codes.add(it.code); labels.add(it.label);
  }
  if (Array.isArray(prior?.items) && prior.items.length) {
    for (const old of prior.items) {
      const kept = items.find((i: CorrectionKindItem) => i.id === old.id || i.code === old.code);
      if (!kept) throw Error('لا يمكن حذف نوع تصحيح قائم؛ استخدم التعطيل');
      if (kept.code !== old.code) throw Error('لا يمكن تغيير المفتاح الثابت لنوع التصحيح');
    }
  }
  return { items };
}

// 0.56.0 — configured kinds delegate to a built-in correction engine while keeping their own code.
export function correctionKindItem(code:string,items?:CorrectionKindItem[]|null):CorrectionKindItem|null{return (items||[]).find(i=>i.code===code)||null}
export function correctionBaseKindOf(code:string,items?:CorrectionKindItem[]|null):CorrectionBaseKind{const it=correctionKindItem(code,items);if(it)return it.baseKind;return (CORRECTION_BASE_KINDS as readonly string[]).includes(code)?code as CorrectionBaseKind:'counters'}
export function correctionApprovalLevelOf(code:string,items?:CorrectionKindItem[]|null):ApprovalLevel{const it=correctionKindItem(code,items);return it?.approvalLevel||kindApprovalLevel(code)}
export function correctionRegulatoryImpactOf(code:string,items?:CorrectionKindItem[]|null):string{const it=correctionKindItem(code,items);return it?.regulatoryImpact||kindRegulatoryImpact(code)}
export function correctionReasonCodesOf(code:string,items?:CorrectionKindItem[]|null):string[]{const it=correctionKindItem(code,items);return it&&it.reasonCodes.length?it.reasonCodes:kindReasonCodes(code)}

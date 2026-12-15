// رموز أنواع المستندات المؤيدة لطلب التصحيح — محاذاة مع أنظمة CAMO العالمية
// (AMOS/TRAX/MX): لكل مستند مؤيد نوع قياسي قابل للإدارة من شاشة الإعدادات
// (نوع الإعداد: correction_document_types / code: list في settings_versions).
// يُخزَّن النوع داخل note في document_versions (correction:<code>) — دون تغيير المخطط.
export type CorrectionDocType={code:string,ar:string,en:string,required:boolean};

export const CORRECTION_DOC_TYPES:CorrectionDocType[]=[
 {code:'technical_log',ar:'صفحة السجل الفني (ATL) المؤيدة',en:'Supporting aircraft technical log (ATL) page',required:true},
 {code:'maintenance_record',ar:'سجل صيانة / بطاقة عمل',en:'Maintenance record or work card',required:false},
 {code:'audit_finding',ar:'نتيجة تدقيق / تقرير جودة',en:'Audit finding or quality report',required:false},
 {code:'ad_sb_status',ar:'كشف حالة التوجيهات الإلزامية AD/SB',en:'AD/SB compliance status list',required:false},
 {code:'counter_evidence',ar:'مستند يثبت قيمة العداد (FH/FC) عند نقطة التأثير',en:'Counter evidence (FH/FC) at effective point',required:false},
 {code:'engineering_order',ar:'أمر هندسي / توجيه فني',en:'Engineering order or technical instruction',required:false},
 {code:'other',ar:'مستند داعم آخر',en:'Other supporting document',required:false},
];

export type CorrectionDocItem={id:string,code:string,label:string,active:boolean,builtin:boolean};

export const defaultCorrectionDocItems:CorrectionDocItem[]=CORRECTION_DOC_TYPES.map(t=>({id:'builtin-'+t.code,code:t.code,label:t.ar,active:true,builtin:true}));

export function correctionDocType(code:unknown):CorrectionDocType{
 return CORRECTION_DOC_TYPES.find(t=>t.code===String(code||''))||CORRECTION_DOC_TYPES[CORRECTION_DOC_TYPES.length-1];
}
export function correctionDocTypeLabel(code:unknown,lang:'ar'|'en'='ar'){
 const item=CORRECTION_DOC_TYPES.find(t=>t.code===String(code||''));
 return item?(lang==='en'?item.en:item.ar): (lang==='en'?'Other supporting document':'مستند داعم آخر');
}
export function correctionDocTypeKnown(code:unknown){return CORRECTION_DOC_TYPES.some(t=>t.code===String(code||''))}

export function normalizeCorrectionDocList(raw:Record<string,unknown>,prior?:Record<string,unknown>):{items:CorrectionDocItem[]}{
 if(!raw||typeof raw!=='object'||!Array.isArray(raw.items)||raw.items.length<1||raw.items.length>60)throw Error('قائمة أنواع مستندات التصحيح غير صالحة');
 const items:CorrectionDocItem[]=raw.items.map((it:Record<string,unknown>,n:number)=>{
  const code=String(it?.code||'').trim(),label=String(it?.label||'').trim();
  if(!/^[A-Za-z0-9_-]{1,40}$/.test(code))throw Error('مفتاح نوع المستند رقم '+(n+1)+' غير صالح');
  if(!label||label.length>80)throw Error('تسمية نوع المستند رقم '+(n+1)+' مطلوبة بحد 80 حرفًا');
  return {id:String(it?.id||'doc-'+code),code,label,active:it?.active!==false,builtin:it?.builtin===true};
 });
 const codes=new Set<string>(),labels=new Set<string>();
 for(const it of items){
  if(codes.has(it.code))throw Error('مفتاح نوع المستند مكرر: '+it.code);
  if(labels.has(it.label))throw Error('تسمية نوع المستند مكررة: '+it.label);
  codes.add(it.code);labels.add(it.label);
 }
 if(Array.isArray(prior?.items)&&prior.items.length){
  for(const old of prior.items as Record<string,unknown>[]){
   const kept=items.find((i:CorrectionDocItem)=>i.id===old.id||i.code===old.code);
   if(!kept)throw Error('لا يمكن حذف نوع مستند قائم؛ استخدم التعطيل لحماية الطلبات السابقة');
   if(kept.code!==old.code)throw Error('لا يمكن تغيير المفتاح الثابت لنوع المستند؛ عدّل التسمية فقط');
  }
 }
 return {items};
}
export function isValidCorrectionDocType(v:unknown){return typeof v==='string'&&correctionDocTypeKnown(v)}
export function correctionDocNoteForType(code:unknown){return 'correction:'+correctionDocType(code).code}
export function correctionDocTypeFromNote(note:unknown){const m=/^correction:([a-z0-9_]+)$/.exec(String(note||'').trim());return m&&correctionDocTypeKnown(m[1])?m[1]:'other'}

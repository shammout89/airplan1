// 0.37.0 — Opening balance evidence documents.
// Supports the counterSource field on the aircraft form by allowing users to
// attach one or more supporting documents (PDF/PNG/JPG/DOCX/XLSX) that prove
// where the opening FH/FC values came from at counterAsOf.
//
// Reuses the same security posture as aircraft certificates:
//  - extension list (defense-in-depth with content-type + magic bytes)
//  - size cap (10 MiB per file)
//  - SHA-256 digest stored on the row, verified on every download
//  - storage key scoped by workspace + aircraft id (multi-tenant isolation)
//
// Documents are stored as document_versions rows with a synthetic document_id
// `${aircraftId}|opening_balance` and a unique revision per file. This keeps
// backup/restore, audit trail, and access control working automatically with
// no extra plumbing. Each versionId is recorded on the aircraft row as an entry
// in `counterEvidenceFileIds`, so the form can render the list of attached
// files and let the user delete a single attachment without touching the others.

import {AccessError} from './permissions';

// ─── File security ────────────────────────────────────────────────────────
// Same allowed set as the documents library (POST /api/documents), so users
// who already upload AD/SB evidence or library documents see a consistent list.
export const ALLOWED_OPENING_BALANCE_FILE_TYPES=[
 'application/pdf',
 'image/jpeg',
 'image/png',
 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
] as const;
export const ALLOWED_OPENING_BALANCE_FILE_EXTENSIONS=['.pdf','.jpg','.jpeg','.png','.docx','.xlsx'] as const;
export const MAX_OPENING_BALANCE_FILE_SIZE=10*1024*1024; // 10 MiB
export const MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT=10;

// 0.69.x — Document taxonomy for the opening-balance evidence bundle. Mirrors
// the handover / entry-into-service pack used by approved CAMO systems: a signed
// statement of the FH/FC at transfer, the last technical-log page, an AD/SB
// status list, LLP status, the weight & balance schedule and work cards. Two
// types are required before planning can be activated on an aircraft that
// carries uploaded evidence; the rest are optional supporting records. Labels
// live in both languages here so server and client render the same names.
export type OpeningBalanceDocType={code:string,ar:string,en:string,required:boolean};
export const OPENING_BALANCE_DOC_TYPES:OpeningBalanceDocType[]=[
 {code:'status_report',ar:'تقرير حالة/تسليم موقّع يثبت FH/FC بتاريخ النقل',en:'Signed status/delivery statement showing FH/FC at transfer',required:true},
 {code:'atl_page',ar:'صفحة السجل الفني للطائرة (ATL) الأخيرة',en:'Last aircraft technical log (ATL) page',required:true},
 {code:'ad_sb_status',ar:'كشف حالة التوجيهات الإلزامية (AD/SB)',en:'Airworthiness directive and service bulletin status list',required:false},
 {code:'llp_status',ar:'كشف المكوّنات محدودة العمر (LLP) للمحركات وAPU',en:'Engine and APU life-limited parts (LLP) status',required:false},
 {code:'weight_balance',ar:'جدول الأوزان والتوازن الحالي',en:'Current weight and balance schedule',required:false},
 {code:'work_card',ar:'بطاقة عمل أو تقرير صيانة مؤيد',en:'Work card or supporting maintenance report',required:false},
 {code:'other',ar:'مستند داعم آخر',en:'Other supporting document',required:false},
];
export const OPENING_BALANCE_REQUIRED_TYPES=OPENING_BALANCE_DOC_TYPES.filter(t=>t.required).map(t=>t.code);
export const DEFAULT_OPENING_BALANCE_DOC_TYPE='other';
const DOC_TYPE_CODES=new Set(OPENING_BALANCE_DOC_TYPES.map(t=>t.code));
export function openingBalanceDocTypeKnown(code:unknown){return DOC_TYPE_CODES.has(String(code||''))}
export function openingBalanceDocType(code:unknown):OpeningBalanceDocType{return OPENING_BALANCE_DOC_TYPES.find(t=>t.code===String(code||''))||OPENING_BALANCE_DOC_TYPES[OPENING_BALANCE_DOC_TYPES.length-1]}
export function openingBalanceDocTypeLabel(code:unknown,lang:'ar'|'en'='ar'){const item=openingBalanceDocType(code);return lang==='en'?item.en:item.ar}
// The type lives in document_versions.note as `opening_balance:<code>`, so the
// existing schema, backup format and audit trail keep working with no migration.
// Rows uploaded before this version carry the old free-text note and read back as
// «other»: old evidence stays visible without inventing a type for it.
export function openingBalanceNoteForType(code:unknown){return 'opening_balance:'+openingBalanceDocType(code).code}
export function openingBalanceTypeFromNote(note:unknown){const m=/^opening_balance:([a-z0-9_]+)$/.exec(String(note||'').trim());return m&&DOC_TYPE_CODES.has(m[1])?m[1]:DEFAULT_OPENING_BALANCE_DOC_TYPE}
// Required types with no attached file yet. Only files listed on the aircraft
// row count, so deleting a file cannot keep its type «covered».
export function missingOpeningBalanceTypes(types:Record<string,string>|null|undefined,fileIds:string[]=[]){
 const ids=new Set((Array.isArray(fileIds)?fileIds:[]).map(String)),covered=new Set<string>();
 if(types&&typeof types==='object'&&!Array.isArray(types))for(const [id,code] of Object.entries(types))if(ids.has(String(id))&&openingBalanceDocTypeKnown(code))covered.add(String(code));
 return OPENING_BALANCE_REQUIRED_TYPES.filter(code=>!covered.has(code));
}
// Per-type file counts for the readiness checklist in the aircraft form.
export function openingBalanceCoverage(types:Record<string,string>|null|undefined,fileIds:string[]=[]){
 const ids=(Array.isArray(fileIds)?fileIds:[]).map(String);
 return OPENING_BALANCE_DOC_TYPES.map(t=>({...t,count:ids.filter(id=>String(types?.[id]||DEFAULT_OPENING_BALANCE_DOC_TYPE)===t.code).length}));
}

const CONTROL_CHARS=/[\x00-\x08\x0b\x0c\x0e-\x1f]/;

// sanitize + validate file name, extension, content-type and size.
// Returns the sanitized name. Throws on any deviation so the API route can
// surface a user-facing error without writing to the bucket first (an orphan
// object would break backup integrity — same rule as certificates).
export function validateOpeningBalanceFile(file:{name:string;type:string;size:number}){
 if(!file.name||typeof file.name!=='string')throw Error('اسم الملف غير صالح');
 const sanitized=file.name.replace(/[\/\\]/g,'').replace(CONTROL_CHARS,'').replace(/\.{2,}/g,'.').trim();
 if(!sanitized||sanitized.length>200)throw Error('اسم الملف غير صالح أو طويل جداً');
 const ext=sanitized.toLowerCase().match(/\.([^./\\]+)$/);
 if(!ext||!ALLOWED_OPENING_BALANCE_FILE_EXTENSIONS.includes(('.'+ext[1]) as (typeof ALLOWED_OPENING_BALANCE_FILE_EXTENSIONS)[number]))throw Error('نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG, DOCX, XLSX');
 if(!(ALLOWED_OPENING_BALANCE_FILE_TYPES as readonly string[]).includes(file.type))throw Error('نوع المحتوى غير مسموح');
 if(file.size<=0)throw Error('الملف فارغ');
 if(file.size>MAX_OPENING_BALANCE_FILE_SIZE)throw Error('حجم الملف يتجاوز 10 ميجابايت');
 return {name:sanitized,ext:ext[1].toLowerCase()};
}

// Public (anyone who can read the aircraft) — but enforced again at download
// time by the documents API which checks workspace scope. We keep a separate
// helper here so the aircraft form can render the list without re-implementing
// the document_id convention.
export function openingBalanceDocumentId(aircraftId:string){return aircraftId+'|opening_balance'}

// Build the storage key. Scope is the workspace id (multi-tenant isolation
// required by access.ts: a user in workspace A must never read workspace B's
// files even if they guess a versionId).
export function openingBalanceStorageKey(scope:string,aircraftId:string,versionId:string){
 return `opening-balance/${scope}/${aircraftId}/${versionId}`;
}

// Map a document_versions row to the shape the form expects. The form also
// uses this in the GET path so the same projection runs on server and client.
export function projectOpeningBalanceFile(v:Record<string,unknown>):{id:string,name:string,size:number,type:string,docType:string,uploadedBy:string,uploadedAt:string,revision:string}{
 return {
  id:String(v.id),
  name:String(v.file_name||''),
  docType:openingBalanceTypeFromNote(v.note),
  size:Number(v.size||0),
  type:String(v.content_type||''),
  uploadedBy:String(v.uploaded_by||''),
  uploadedAt:String(v.created||''),
  revision:String(v.revision||''),
 };
}

// Enforce the per-aircraft file count cap before a new upload writes anything.
// The caller passes the current list of versionIds attached to the aircraft.
export function assertUnderFileCap(currentCount:number){
 if(currentCount>=MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT){
  throw new AccessError(
   `الحد الأقصى ${MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT} مستندات لكل طائرة. احذف مستندًا قديمًا قبل رفع جديد.`,
   422
  );
 }
}

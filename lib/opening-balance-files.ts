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
 if(!ext||!ALLOWED_OPENING_BALANCE_FILE_EXTENSIONS.includes(('.'+ext[1]) as any))throw Error('نوع الملف غير مسموح. الأنواع المسموحة: PDF, JPG, PNG, DOCX, XLSX');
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
export function projectOpeningBalanceFile(v:any):{id:string,name:string,size:number,type:string,uploadedBy:string,uploadedAt:string,revision:string}{
 return {
  id:String(v.id),
  name:String(v.file_name||''),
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

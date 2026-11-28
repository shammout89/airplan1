// Issuing authorities for mandatory directives (AD/SB) — managed via extension_items
// with kind='directive_authority'. Same pattern as airports (lib/airports.ts): a
// settings-managed list that the directive form reads live, and the admin can add,
// edit or disable entries from Settings ← الجهات المصدرة للتوجيهات.
// 0.57.0 (owner-approved «عاملها كما تعاملها البرامج العالمية المعتمدة»): the
// issuing authority becomes a MANDATORY picklist on the directive form (AMOS/TRAX
// practice) fed by this list, with the approved 18-authority seed list below.

export interface DirectiveAuthorityData{
 name:string; // e.g., 'FAA' or 'GACA (السعودية)'
}

// Approved seed list (owner-approved 0.57.0): world + regional regulators in one
// list, editable afterwards from Settings. Values are stored verbatim as the
// directive's `authority` string so the matrix, CSV and search keep working.
export const DEFAULT_DIRECTIVE_AUTHORITIES:string[]=[
 'FAA',
 'EASA',
 'GACA (السعودية)',
 'GCAA (الإمارات)',
 'CARC (الأردن)',
 'QCAA (قطر)',
 'BCAA (البحرين)',
 'هيئة الطيران المدني (عُمان)',
 'DGCA (الكويت)',
 'ECAA (مصر)',
 'CAFAC',
 'CAA (المملكة المتحدة)',
 'TCCA (كندا)',
 'CASA (أستراليا)',
 'CAAC (الصين)',
 'JCAB (اليابان)',
 'ANAC (البرازيل)',
 'DGAC (المكسيك)',
];

const text=(v:unknown,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\x00-\x1f]/.test(v);

interface AuthorityStatement {
 bind(...values: unknown[]): AuthorityStatement;
 first<T = Record<string, unknown>>(): Promise<T | null>;
}
interface AuthorityDatabase {
 prepare(sql: string): AuthorityStatement;
 batch(statements: unknown[]): Promise<unknown>;
}

export function normalizeDirectiveAuthority(raw:unknown,previous?:unknown):{data:DirectiveAuthorityData,code:string}{
 void previous; // kept for callers that pass the stored record; normalisation is idempotent
 if(!raw||typeof raw!=='object')throw Error('بيانات الجهة المصدرة غير صالحة');
 const record=raw as {name?:unknown};
 const name=(typeof record.name==='string'?record.name.trim():'');
 if(!text(name,2,150))throw Error('اسم الجهة المصدرة مطلوب (2-150 حرف)');
 return {data:{name},code:name};
}

/** Seed the approved authorities into extension_items if none exist yet. Idempotent:
 * deterministic ids + INSERT OR IGNORE keep it safe under concurrent first GETs. */
export async function seedDefaultDirectiveAuthorities(db:AuthorityDatabase,scope:string){
 const existing=await db.prepare("SELECT COUNT(*) as n FROM extension_items WHERE workspace_id=? AND kind='directive_authority'").bind(scope).first<{n:number}>();
 if(existing&&existing.n>0)return;
 const now=new Date().toISOString();
 const stmts=DEFAULT_DIRECTIVE_AUTHORITIES.map((name,i)=>{
  const id='dirauth-seed-'+String(i+1).padStart(2,'0');
  return db.prepare('INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,scope,'directive_authority',name,'active',JSON.stringify({name}),name+'-seed','system',now,now);
 });
 await db.batch(stmts);
}

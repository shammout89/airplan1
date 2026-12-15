import { canonical, sha256 } from './backup-format';

export const etlKind = 'etl_entry';

export type EtlStatus = 'draft' | 'submitted' | 'reviewed' | 'approved' | 'void';

export type RtsSignature = {
  statement: string;
  signer: string;
  signedAt: string;
  signature?: string;
  keyId?: string;
};

export type EtlEntry = {
  aircraftId: string;
  flightReference: string;
  flightDate: string;
  defects: string[];
  deferrals: string[];
  notes: string;
  /** Client-generated key for an offline draft, so a replayed save never duplicates the record. */
  clientRequestId?: string;
  rts?: RtsSignature;
};

export type NormalizedEtl = {
  data: EtlEntry;
  checks: string[];
  code: string;
};

function str(v: unknown): string { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }
function arr(v: unknown): string[] { return Array.isArray(v) ? v.map(str).filter(Boolean) : []; }

export function normalizeEtlEntry(raw: unknown, existing?: unknown): NormalizedEtl {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string,unknown>;
  const e = (existing && typeof existing === 'object' ? existing : {}) as Record<string,unknown>;
  const ed = (e.data && typeof e.data === 'object' ? e.data : {}) as Record<string,unknown>;
  const aircraftId = str(r.aircraftId || ed.aircraftId).trim();
  if (!aircraftId) throw new Error('اختر الطائرة');
  const flightReference = str(r.flightReference || ed.flightReference).trim();
  if (!flightReference) throw new Error('أدخل مرجع الرحلة');
  const flightDate = str(r.flightDate || ed.flightDate).trim();
  if (!flightDate || !/^\d{4}-\d{2}-\d{2}/.test(flightDate)) throw new Error('أدخل تاريخ الرحلة (YYYY-MM-DD)');
  const defects = arr(r.defects ?? ed.defects);
  const deferrals = arr(r.deferrals ?? ed.deferrals);
  const notes = str(r.notes ?? ed.notes).slice(0, 2000);
  const rts: RtsSignature | undefined = ed.rts as RtsSignature | undefined;
  const clientRequestId = str(r.clientRequestId ?? ed.clientRequestId).trim().slice(0, 100) || undefined;
  const data: EtlEntry = { aircraftId, flightReference, flightDate, defects, deferrals, notes, rts };
  if (clientRequestId) data.clientRequestId = clientRequestId;
  const code = `ETL-${flightReference}`;
  const checks: string[] = [];
  if (defects.length) checks.push(`defects:${defects.length}`);
  if (deferrals.length) checks.push(`deferrals:${deferrals.length}`);
  return { data, checks, code };
}

export type EtlLinkItem = { id: string; kind: string };

export function validateEtlLinks(data: EtlEntry, items: EtlLinkItem[]): void {
  const has = (kind: string, id: string) => items.some((i) => i.id === id && i.kind === kind);
  const missingDefects = data.defects.filter((id) => !has('defect', id));
  const missingDeferrals = data.deferrals.filter((id) => !has('deferral', id));
  const problems: string[] = [];
  if (missingDefects.length) problems.push(`بلاغات غير موجودة في مساحة العمل: ${missingDefects.join(', ')}`);
  if (missingDeferrals.length) problems.push(`تأجيلات غير موجودة في مساحة العمل: ${missingDeferrals.join(', ')}`);
  if (problems.length) throw new Error(problems.join('؛ '));
}

export function rtsMaterial(entry: EtlEntry): string {
  return canonical({ aircraftId: entry.aircraftId, flightReference: entry.flightReference, flightDate: entry.flightDate, defects: entry.defects, deferrals: entry.deferrals, notes: entry.notes, statement: entry.rts?.statement || '' });
}

function base64(bytes: Uint8Array) {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

async function hmac(key: Uint8Array, message: string) {
  const cryptoKey = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64(new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message))));
}

export async function signRts(entry: EtlEntry, signer: string, statement: string, key: Uint8Array): Promise<EtlEntry> {
  if (key.length !== 32) throw new Error('مفتاح الختم يجب أن يكون 32 بايت');
  if (!signer) throw new Error('أدخل موقّع الإفراج');
  if (!statement) throw new Error('أدخل بيان الإفراج للخدمة');
  const rts: RtsSignature = { statement, signer, signedAt: new Date().toISOString() };
  const withRts = { ...entry, rts };
  const signature = await hmac(key, rtsMaterial(withRts));
  rts.signature = signature;
  const keyHash = await sha256(base64(key));
  rts.keyId = keyHash.slice(0, 16);
  return { ...entry, rts };
}

export async function verifyRts(entry: EtlEntry, key?: Uint8Array): Promise<{ valid: boolean; problems: string[] }> {
  const problems: string[] = [];
  if (!entry.rts) { problems.push('لا يوجد إفراج للخدمة'); return { valid: false, problems }; }
  if (!entry.rts.signature) { problems.push('الإفراج غير موقّع'); return { valid: false, problems }; }
  if (key) {
    if (key.length !== 32) { problems.push('مفتاح غير صالح'); return { valid: false, problems }; }
    const expected = await hmac(key, rtsMaterial(entry));
    if (expected !== entry.rts.signature) problems.push('توقيع الإفراج لا يطابق المفتاح أو تغيّرت البيانات');
  }
  return { valid: problems.length === 0, problems };
}

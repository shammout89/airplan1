import {sha256} from './backup-format';
import {AccessError} from './permissions';

// Ingest credentials are machine credentials: only the SHA-256 of the token is stored,
// the plaintext is shown once at creation, and revocation is immediate because every
// request resolves the hash against the live row.
export const INGEST_PREFIX = 'aero_';
// One connector token may deliver a burst of batches, but not an unbounded stream. The
// counter is per token and per UTC minute, stored next to the token so a restart or a
// second Worker isolate cannot reset it.
export const INGEST_RATE_LIMIT_PER_MINUTE = 120;

export async function consumeIngestRate(db: D1Database, tokenId: string, limit = INGEST_RATE_LIMIT_PER_MINUTE, nowMs = Date.now()) {
  const window = new Date(Math.floor(nowMs / 60000) * 60000).toISOString();
  // SQLite evaluates the SET expressions against the old row, so the CASE compares the
  // stored window with the new one before it is replaced: a new minute starts at 1.
  const advanced = await db.prepare('UPDATE ingest_rate SET window_start=?, count=CASE WHEN window_start=? THEN count+1 ELSE 1 END WHERE token_id=?').bind(window, window, tokenId).run();
  if (!advanced?.meta?.changes) {
    const inserted = await db.prepare('INSERT OR IGNORE INTO ingest_rate(token_id,window_start,count) VALUES(?,?,1)').bind(tokenId, window).run();
    // A concurrent first request may have created the row between the update and the
    // insert; count this one too and read back the stored value below.
    if (!inserted?.meta?.changes) await db.prepare('UPDATE ingest_rate SET count=count+1 WHERE token_id=? AND window_start=?').bind(tokenId, window).run();
  }
  const row= await db.prepare('SELECT count FROM ingest_rate WHERE token_id=? AND window_start=?').bind(tokenId, window).first();
  if (Number(row?.count || 0) > limit) throw new AccessError('تجاوز الرمز حد الطلبات (' + limit + ' في الدقيقة)؛ أعد المحاولة بعد قليل', 429);
  return {window, count: Number(row?.count || 0)};
}

export function mintIngestToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let raw = '';
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return INGEST_PREFIX + btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function ingestTokenHash(token: string) {
  return sha256(token);
}

export async function authenticateIngest(db: D1Database, req: Request) {
  const header = (req.headers.get('authorization') || '').trim();
  const match = /^Bearer (aero_[A-Za-z0-9_-]{43})$/.exec(header);
  if (!match) throw new AccessError('أرسل رمز استقبال صالحًا في ترويسة Authorization: Bearer', 401);
  const hash = await ingestTokenHash(match[1]);
  const row= await db.prepare('SELECT * FROM ingest_tokens WHERE token_hash=? AND revoked_at IS NULL').bind(hash).first();
  if (!row) throw new AccessError('رمز الاستقبال غير صالح أو أُلغي', 401);
  const now = new Date().toISOString();
  // 0.66.0 — a token has a bounded life. A leaked machine credential stops working on its
  // own instead of waiting for somebody to notice and revoke it; rows without expires_at
  // (issued before this release) keep working and can be rotated at leisure.
  if (row.expires_at && String(row.expires_at) <= now) throw new AccessError('انتهت صلاحية رمز الاستقبال؛ أصدر رمزًا جديدًا وحدّث خزنة أسرار البوابة', 401);
  await consumeIngestRate(db, String(row.id));
  await db.prepare('UPDATE ingest_tokens SET last_used_at=? WHERE id=? AND revoked_at IS NULL').bind(now, String(row.id)).run();
  // 0.68.0 — new tokens must sign every canonical request. Tokens issued before this
  // release stay bearer-only until an administrator requires signing, which is the
  // documented migration path: rotate one gateway at a time instead of breaking all.
  return {id: row.id as string, scope: row.workspace_id as string, label: row.label as string, expiresAt: (row.expires_at as string) || null, requireSignature: Number(row.require_signature) === 1, token: match[1]};
}

// P2.3 — signed inbound API. External ACARS sources sign the exact request body with
// their ingest token as the HMAC key, so a captured request cannot be replayed or
// altered even if transport is terminated somewhere else.
export const INGEST_SIGNATURE_TOLERANCE_SECONDS = 300;

async function hmacBase64(secret: string, message: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(message)));
  let raw = '';
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return btoa(raw);
}

/** Canonical string is `<unix timestamp>.<exact body>`; the timestamp travels in a header. */
export async function signIngestBody(token: string, timestamp: number | string, body: string) {
  return 'v1=' + await hmacBase64(token, `${timestamp}.${body}`);
}

export async function verifyIngestSignature(input: { token: string; body: string; timestamp: string | null; signature: string | null; now?: number; toleranceSeconds?: number }) {
  const timestamp = Number(input.timestamp);
  const tolerance = input.toleranceSeconds ?? INGEST_SIGNATURE_TOLERANCE_SECONDS;
  if (!input.timestamp || !Number.isFinite(timestamp)) throw new AccessError('ترويسة X-AeroPlan-Timestamp مطلوبة لطلب موقّع', 401);
  if (Math.abs(Math.floor((input.now ?? Date.now()) / 1000) - timestamp) > tolerance) throw new AccessError('الطابع الزمني للتوقيع خارج نافذة السماحية', 401);
  const signature = String(input.signature || '');
  if (!signature.startsWith('v1=')) throw new AccessError('ترويسة X-AeroPlan-Signature مطلوبة لطلب موقّع', 401);
  const expected = await signIngestBody(input.token, input.timestamp as string, input.body);
  const [a, b] = await Promise.all([crypto.subtle.digest('SHA-256', new TextEncoder().encode(signature)), crypto.subtle.digest('SHA-256', new TextEncoder().encode(expected))]);
  const left = new Uint8Array(a), right = new Uint8Array(b);
  if (left.some((value, index) => value !== right[index])) throw new AccessError('توقيع الطلب لا يطابق الحمولة أو الرمز', 401);
  return true;
}


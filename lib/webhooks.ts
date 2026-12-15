// P2.3 — signed outbound webhooks. A workspace configures one or more endpoints;
// controlled events are queued as deliveries and dispatched with an HMAC-SHA256
// signature over "<unix timestamp>.<event id>.<body>" (v1 scheme, Stripe-style
// timestamp tolerance). No event is sent unsigned.
export const webhookEvents = ['etl.approved', 'return_package.signed'] as const;
export type WebhookEventType = (typeof webhookEvents)[number];

export const webhookMaxSubscriptions = 20;
export const webhookMaxAttempts = 5;
export const webhookRetryBaseMs = 30_000;
export const webhookRetryMaxMs = 3_600_000;
export const webhookToleranceSeconds = 300;
export const webhookMaxPayloadChars = 64000;

export type WebhookSubscriptionData = {
  name: string;
  url: string;
  events: string[];
  enabled: boolean;
  reference: string;
  notes: string;
  // P2.3 — each subscription signs with its own secret. The secret is sealed with the
  // workspace master key before it is stored, so dispatch can open it but no read API
  // returns it; only the derived key id is exposed for diagnostics.
  secretSealed?: string;
  secretKeyId?: string;
};
const SEALED=/^v1\.[A-Za-z0-9+/]{16}\.[A-Za-z0-9+/]{20,}$/;

function text(value: unknown, label: string, max: number, required = true): string {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) throw new Error('تحقق من ' + label);
  return value.trim();
}

function decode(row: Record<string,unknown>) {
  return { ...row, data: typeof row.data === 'string' ? JSON.parse(String(row.data)) : row.data };
}

function base64(bytes: Uint8Array) {
  let out = '';
  for (const byte of bytes) out += String.fromCharCode(byte);
  return btoa(out);
}

export function base64Bytes(raw: string): Uint8Array {
  const bytes = Uint8Array.from(atob(String(raw).trim()), (c) => c.charCodeAt(0));
  if (bytes.length !== 32) throw new Error('مفتاح توقيع Webhook يجب أن يكون 32 بايت Base64');
  return bytes;
}

async function hmac(key: Uint8Array, message: string): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64(new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message))));
}

async function sha256Hex(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...digest].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function webhookKeyId(key: Uint8Array): Promise<string> {
  return (await sha256Hex(base64(key))).slice(0, 16);
}

function bytesB64(raw: string): Uint8Array {
  return Uint8Array.from(atob(raw), (c) => c.charCodeAt(0));
}

/** A fresh per-subscription signing secret (Base64, 32 bytes). */
export function webhookSecret(): string {
  return base64(crypto.getRandomValues(new Uint8Array(32)));
}

/** Seal a subscription secret with the workspace master key (AES-256-GCM). */
export async function sealWebhookSecret(masterKey: Uint8Array, secret: string): Promise<string> {
  if (masterKey.length !== 32) throw new Error('مفتاح رئيسي لأسرار Webhook يجب أن يكون 32 بايت');
  const key = await crypto.subtle.importKey('raw', masterKey as BufferSource, 'AES-GCM', false, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(secret)));
  return 'v1.' + base64(iv) + '.' + base64(sealed);
}

export async function openWebhookSecret(masterKey: Uint8Array, sealed: string): Promise<string> {
  if (masterKey.length !== 32 || !SEALED.test(String(sealed))) throw new Error('سر اشتراك Webhook غير صالح');
  const [, iv, body] = String(sealed).split('.');
  try {
    const key = await crypto.subtle.importKey('raw', masterKey as BufferSource, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytesB64(iv) as BufferSource }, key, bytesB64(body) as BufferSource);
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('تعذر فك سر اشتراك Webhook؛ تحقق من المفتاح الرئيسي');
  }
}

/** Subscription row safe for read APIs: the sealed secret never leaves the server. */
export function publicSubscription<T extends { data?: unknown }>(row: T) {
  const { secretSealed, ...rest } = (row.data || {}) as Record<string,unknown>;
  return { ...row, data: { ...rest, secretConfigured: typeof secretSealed === 'string' && secretSealed.length > 0 } };
}

export function normalizeSubscription(raw: unknown, old?: unknown): { checks: string[]; data: WebhookSubscriptionData } {
  const r = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw as Record<string,unknown> : {};
  const o = (old && typeof old === 'object' && !Array.isArray(old)) ? old as Record<string,unknown> : {};
  const od = (o.data && typeof o.data === 'object' && !Array.isArray(o.data)) ? o.data as Record<string,unknown> : {};
  const name = text(r.name ?? od.name, 'اسم اشتراك Webhook', 120);
  const url = text(r.url ?? od.url, 'عنوان Webhook', 500);
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error('عنوان Webhook غير صالح'); }
  if (parsed.username || parsed.password) throw new Error('لا تضع بيانات اعتماد داخل عنوان Webhook');
  const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(parsed.hostname);
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && loopback)) throw new Error('Webhook يتطلب https (يُسمح بـ http لعنوان محلي فقط)');
  const requested = Array.isArray(r.events) ? (r.events as unknown[]).map((v: unknown) => String(v)) : [];
  const events = [...new Set<string>(requested)];
  if (!events.length || events.length > webhookEvents.length || events.some((e) => !(webhookEvents as readonly string[]).includes(e))) throw new Error('اختر نوعًا واحدًا على الأقل من أحداث Webhook المدعومة');
  const reference = text(r.reference ?? od.reference ?? '', 'مرجع اشتراك Webhook', 200, false);
  const notes = text(r.notes ?? od.notes ?? '', 'ملاحظات اشتراك Webhook', 2000, false);
  const enabled = (r.enabled ?? od.enabled ?? true) !== false;
  if (r.secret != null) throw new Error('لا تُرسل سر الاشتراك في حمولة التعديل؛ استخدم إجراء تدوير السر');
  const secretSealed = r.secretSealed ?? od.secretSealed;
  if (secretSealed != null && secretSealed !== '' && !SEALED.test(String(secretSealed))) throw new Error('سر اشتراك Webhook المخزن غير صالح');
  const secretKeyId = r.secretKeyId ?? od.secretKeyId;
  if (secretKeyId != null && secretKeyId !== '' && !/^[0-9a-f]{16}$/.test(String(secretKeyId))) throw new Error('معرّف مفتاح اشتراك Webhook غير صالح');
  const data: WebhookSubscriptionData = { name, url, events, enabled, reference, notes };
  if (secretSealed) data.secretSealed = String(secretSealed);
  if (secretKeyId) data.secretKeyId = String(secretKeyId);
  return { checks: [], data };
}

// Failed deliveries are retried automatically by the scheduler; each retry waits
// longer than the previous one, capped at one hour.
export function webhookBackoffMs(attempts: number, options: { baseDelayMs?: number; maxDelayMs?: number } = {}) {
  const base = Math.max(1000, options.baseDelayMs ?? webhookRetryBaseMs);
  const max = Math.max(base, options.maxDelayMs ?? webhookRetryMaxMs);
  const step = Math.max(1, Math.floor(attempts));
  return Math.min(max, base * 2 ** (step - 1));
}

export function webhookHeaders(input: { timestamp: string; signature: string; keyId: string; type: string; eventId: string }) {
  return {
    'Content-Type': 'application/json',
    'User-Agent': 'AeroPlan-Webhook/1',
    'X-AeroPlan-Event': input.type,
    'X-AeroPlan-Event-Id': input.eventId,
    'X-AeroPlan-Timestamp': input.timestamp,
    'X-AeroPlan-Key-Id': input.keyId,
    'X-AeroPlan-Signature': input.signature,
  } as Record<string, string>;
}

export async function signWebhook(key: Uint8Array, timestamp: number, eventId: string, body: string) {
  if (key.length !== 32) throw new Error('مفتاح توقيع Webhook يجب أن يكون 32 بايت');
  return {
    timestamp: String(timestamp),
    signature: `v1=${await hmac(key, `${timestamp}.${eventId}.${body}`)}`,
    keyId: await webhookKeyId(key),
  };
}

export async function verifyWebhookSignature(input: {
  key: Uint8Array;
  body: string;
  eventId: string;
  timestamp: string;
  signature: string;
  toleranceSeconds?: number;
  now?: number;
}): Promise<{ valid: boolean; problems: string[] }> {
  const problems: string[] = [];
  if (input.key.length !== 32) problems.push('مفتاح غير صالح');
  const timestamp = Number(input.timestamp);
  const now = Math.floor((input.now ?? Date.now()) / 1000);
  const tolerance = input.toleranceSeconds ?? webhookToleranceSeconds;
  if (!Number.isFinite(timestamp)) problems.push('طابع زمني غير صالح');
  else if (Math.abs(now - timestamp) > tolerance) problems.push('الطابع الزمني خارج نافذة السماحية');
  if (input.key.length === 32 && Number.isFinite(timestamp)) {
    const expected = `v1=${await hmac(input.key, `${input.timestamp}.${input.eventId}.${input.body}`)}`;
    if (expected !== input.signature) problems.push('التوقيع لا يطابق الحمولة أو المفتاح');
  }
  return { valid: problems.length === 0, problems };
}

export async function emitWebhookEvent(db: D1Database, scope: string, type: string, data: unknown, at = new Date().toISOString()) {
  if (!(webhookEvents as readonly string[]).includes(type)) throw new Error('نوع حدث Webhook غير مدعوم');
  const payload = { id: crypto.randomUUID(), type, occurredAt: at, data };
  const body = JSON.stringify(payload);
  if (body.length > webhookMaxPayloadChars) throw new Error('حمولة حدث Webhook كبيرة');
  const subscriptions = (await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='webhook_subscription' AND state='active'").bind(scope).all()).results.map((r) => decode(r as Record<string,unknown>)) as Record<string,unknown>[];
  const matching = subscriptions.filter((s: Record<string,unknown>) => Array.isArray(s.data && (s.data as Record<string,unknown>).events) && ((s.data as Record<string,unknown>).events as unknown[]).includes(type));
  for (const subscription of matching) {
    await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(crypto.randomUUID(), scope, 'webhook_delivery', 'WHD-' + crypto.randomUUID().slice(0, 8), 'pending',
        JSON.stringify({ subscriptionId: subscription.id, eventId: payload.id, type, payload, occurredAt: at, attempts: 0, lastStatus: null, lastError: '', deliveredAt: null, lastAttemptAt: null, nextAttemptAt: at, exhausted: false }),
        crypto.randomUUID(), 'system', at, at).run();
  }
  return { eventId: payload.id, queued: matching.length };
}

export async function dispatchWebhooks(db: D1Database, scope: string, options: { masterKey: Uint8Array; fetchImpl?: typeof fetch; limit?: number; now?: number; baseDelayMs?: number; maxDelayMs?: number }) {
  const masterKey = options.masterKey;
  if (masterKey.length !== 32) throw new Error('المفتاح الرئيسي لأسرار Webhook يجب أن يكون 32 بايت');
  const fetchImpl = options.fetchImpl || fetch;
  const limit = Math.min(100, Math.max(1, options.limit || 50));
  const now = options.now ?? Date.now();
  const candidates: Record<string,unknown>[] = (await db.prepare("SELECT * FROM extension_items WHERE workspace_id=? AND kind='webhook_delivery' AND state IN ('pending','failed') ORDER BY created,id LIMIT 100").bind(scope).all()).results.map((r) => decode(r as Record<string,unknown>));
  const rows = candidates.filter((d: Record<string,unknown>) => { const due = (d.data as Record<string,unknown>)?.nextAttemptAt; return !due || Date.parse(String(due)) <= now; }).slice(0, limit);
  const result = { attempted: 0, delivered: 0, failed: 0, retrying: 0, skipped: 0, errors: [] as string[] };
  for (const delivery of rows) {
    const data = (delivery.data && typeof delivery.data === 'object' && !Array.isArray(delivery.data)) ? delivery.data as Record<string,unknown> : {};
    if (Number(data.attempts || 0) >= webhookMaxAttempts) { result.skipped++; continue; }
    const subscriptionRow= await db.prepare("SELECT * FROM extension_items WHERE id=? AND workspace_id=? AND kind='webhook_subscription'").bind(data.subscriptionId, scope).first() as Record<string,unknown> | null;
    const subscription = (subscriptionRow ? decode(subscriptionRow as Record<string,unknown>) : null) as Record<string,unknown> | null;
    const subData = (subscription && typeof subscription.data === 'object' && !Array.isArray(subscription.data)) ? subscription.data as Record<string,unknown> : {};
    if (!subscription || String(subscription.state) !== 'active' || !Array.isArray(subData.events) || !subData.events.includes(data.type)) {
      const changed = { ...data, attempts: webhookMaxAttempts, lastStatus: null, lastError: 'الاشتراك غير مفعّل أو لا يغطي الحدث', lastAttemptAt: new Date(now).toISOString(), nextAttemptAt: null, exhausted: true };
      await db.prepare('UPDATE extension_items SET state=?,data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=?').bind('failed', JSON.stringify(changed), crypto.randomUUID(), new Date(now).toISOString(), delivery.id, scope, delivery.etag).run();
      result.failed++; result.errors.push(`${delivery.id}: subscription inactive`); continue;
    }
    let secret: Uint8Array;
    try {
      if (!subData.secretSealed) throw new Error('الاشتراك بلا سر توقيع مخزن');
      secret = base64Bytes(await openWebhookSecret(masterKey, String(subData.secretSealed)));
    } catch (e: unknown) {
      const changed = { ...data, attempts: webhookMaxAttempts, lastStatus: null, lastError: 'سر توقيع الاشتراك غير متاح: ' + String((e as Error)?.message || ''), lastAttemptAt: new Date(now).toISOString(), nextAttemptAt: null, exhausted: true };
      await db.prepare('UPDATE extension_items SET state=?,data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=?').bind('failed', JSON.stringify(changed), crypto.randomUUID(), new Date(now).toISOString(), delivery.id, scope, delivery.etag).run();
      result.failed++; result.errors.push(`${delivery.id}: subscription secret unavailable`); continue;
    }
    const body = JSON.stringify(data.payload);
    const signature = await signWebhook(secret, Math.floor(now / 1000), String(data.eventId), body);
    result.attempted++;
    let ok = false; let status = 0; let error = '';
    try {
      const response = await fetchImpl(String(subData.url), { method: 'POST', headers: webhookHeaders({ ...signature, type: String(data.type), eventId: String(data.eventId) }), body, signal: typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(10000) : undefined });
      status = response.status; ok = response.ok;
      if (!ok) error = 'HTTP ' + status;
    } catch (e: unknown) { error = String((e as Error)?.message || 'تعذر الاتصال'); }
    const attempts = Number(data.attempts || 0) + 1;
    const exhausted = !ok && attempts >= webhookMaxAttempts;
    const next = { ...data, attempts, lastStatus: status || null, lastError: error, deliveredAt: ok ? new Date(now).toISOString() : null, lastAttemptAt: new Date(now).toISOString(), nextAttemptAt: ok || exhausted ? null : new Date(now + webhookBackoffMs(attempts, options)).toISOString(), exhausted, keyId: signature.keyId };
    await db.prepare('UPDATE extension_items SET state=?,data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=?').bind(ok ? 'delivered' : 'failed', JSON.stringify(next), crypto.randomUUID(), new Date(now).toISOString(), delivery.id, scope, delivery.etag).run();
    if (ok) result.delivered++;
    else { result.failed++; if (!exhausted) result.retrying++; if (error) result.errors.push(`${delivery.id}: ${error}`); }
  }
  return result;
}

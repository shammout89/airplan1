import {AccessError} from './permissions';
import type {AccessContext} from './access';
import {canonical, normalizeFieldPacket, signingPayload, base64urlDecode} from './field-protocol';

type FieldDeviceRow = { id: string; state: string; etag: string; data: Record<string, unknown> };
type ExtRow = { id: string; state: string; etag: string; data: string; code?: string; created?: string; updated?: string };

// Field device trust and offline packet intake (0.49.0).
// A device key is registered by its owner and later verified on every packet. This is a
// registration-trust model (the administrator/owner knows the fingerprint); X.509 chain
// validation and hardware attestation are not implemented and are documented as such.
const MAX_DEVICES = 3;
const MAX_PACKETS = 50;

const hex = async (value: string) => {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map((v) => v.toString(16).padStart(2, '0')).join('');
};

function day(value: unknown, label: string) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || new Date(value + 'T00:00:00.000Z').toISOString().slice(0, 10) !== value || Number(value.slice(0, 4)) < 2020) throw Error('تحقق من ' + label);
  return value;
}

function publicJwk(raw: unknown) {
  const r = raw as Record<string, unknown>;
  if (!r || r.kty !== 'EC' || r.crv !== 'P-256') throw new AccessError('مفتاح الجهاز يجب أن يكون ECDSA P-256', 400);
  if (typeof r.x !== 'string' || typeof r.y !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(r.x) || !/^[A-Za-z0-9_-]{43}$/.test(r.y)) throw new AccessError('إحداثيات مفتاح الجهاز غير صالحة', 400);
  return {kty: 'EC', crv: 'P-256', x: r.x as string, y: r.y as string};
}

// Fingerprints cover only the curve point, so clients hashing an exported JWK (with key_ops
// and ext) and the server hashing its stored public key agree on the same value.
export async function deviceFingerprint(jwk: unknown) {
  const r = (jwk ?? {}) as Record<string, unknown>;
  return hex(canonical({kty: r.kty, crv: r.crv, x: r.x, y: r.y}));
}

export async function verifyPacketSignature(jwk: unknown, message: string, signature: string) {
  try {
    const r = (jwk ?? {}) as Record<string, unknown>;
    const key = await crypto.subtle.importKey('jwk', {kty: 'EC', crv: 'P-256', x: r.x as string, y: r.y as string, ext: true}, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['verify']);
    return await crypto.subtle.verify({name: 'ECDSA', hash: 'SHA-256'}, key, base64urlDecode(signature), new TextEncoder().encode(message));
  } catch {
    return false;
  }
}

function label(value: unknown) {
  const text = typeof value === 'string' ? value.trim() : '';
  if (text.length < 2 || text.length > 80 || /[\u0000-\u001f]/.test(text)) throw new AccessError('اسم الجهاز من 2 إلى 80 حرفًا دون رموز تحكم', 400);
  return text;
}

async function audit(db: D1Database, scope: string, action: string, now: string) {
  await db.prepare('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)').bind(crypto.randomUUID(), scope, action, now).run();
}

export async function registerFieldDevice(db: D1Database, a: AccessContext, body: Record<string, unknown>, now = new Date()) {
  const name = label(body?.label);
  const jwk = publicJwk(body?.publicJwk);
  const fingerprint = await deviceFingerprint(jwk);
  const today = now.toISOString().slice(0, 10);
  const validFrom = day(body?.validFrom || today, 'بداية اعتماد الجهاز');
  if (validFrom > today) throw new AccessError('بداية اعتماد الجهاز لا تكون في المستقبل', 400);
  const validUntil = body?.validUntil ? day(body.validUntil, 'نهاية اعتماد الجهاز') : new Date(now.getTime() + 365 * 86400000).toISOString().slice(0, 10);
  if (validUntil < today) throw new AccessError('نهاية اعتماد الجهاز سابقة لليوم', 400);
  const rows = ((await db.prepare("SELECT id,state,etag,data FROM extension_items WHERE workspace_id=? AND kind='field_device'").bind(a.scope).all()).results as unknown as ExtRow[]).map((r: ExtRow) => ({...r, data: JSON.parse(r.data) as Record<string, unknown>})) as FieldDeviceRow[];
  const prior = rows.find((r: FieldDeviceRow) => r.data.fingerprint === fingerprint);
  if (prior && prior.state === 'active') throw new AccessError('هذا الجهاز مسجل مسبقًا', 409);
  if (prior && prior.data.userId !== a.userId) throw new AccessError('هذا الجهاز مسجل لمستخدم آخر', 409);
  if (rows.filter((r: FieldDeviceRow) => r.state === 'active' && r.data.userId === a.userId && r.id !== prior?.id).length >= MAX_DEVICES) throw new AccessError('الحد الأقصى ' + MAX_DEVICES + ' أجهزة فعّالة لكل مستخدم؛ ألغِ جهازًا أولًا', 409);
  if (prior) {
    // Re-enrolling the same key after revocation reactivates that row instead of duplicating its code.
    const at = now.toISOString();
    const reactivated = {...prior.data, userId: a.userId, email: a.email, label: name, validFrom, validUntil, status: 'active', platform: typeof body?.platform === 'string' ? body.platform.trim().slice(0, 60) : '', revokedAt: null, revokedBy: null, lastUsedAt: null};
    await db.prepare("UPDATE extension_items SET state='active',data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=?").bind(JSON.stringify(reactivated), crypto.randomUUID(), at, prior.id, a.scope, prior.etag).run();
    await audit(db, a.scope, a.email + ' — إعادة تفعيل جهاز ميدان: ' + name + ' / ' + fingerprint.slice(0, 16), at);
    return {id: prior.id, label: name, fingerprint, validFrom, validUntil, created: prior.data.created};
  }
  const id = crypto.randomUUID(), etag = crypto.randomUUID(), created = now.toISOString();
  const data = {userId: a.userId, email: a.email, label: name, fingerprint, publicJwk: jwk, algorithm: 'ECDSA-P256', platform: typeof body?.platform === 'string' ? body.platform.trim().slice(0, 60) : '', validFrom, validUntil, status: 'active', created, lastUsedAt: null};
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id, a.scope, 'field_device', 'DEVICE-' + fingerprint.slice(0, 16).toUpperCase(), 'active', JSON.stringify(data), etag, a.userId, created, created).run();
  await audit(db, a.scope, a.email + ' — تسجيل جهاز ميدان: ' + name + ' / ' + fingerprint.slice(0, 16), created);
  return {id, label: name, fingerprint, validFrom, validUntil, created};
}

export async function revokeFieldDevice(db: D1Database, a: AccessContext, body: Record<string, unknown>, now = new Date()) {
  const id = String(body?.id || '');
  const row = await db.prepare("SELECT * FROM extension_items WHERE id=? AND workspace_id=? AND kind='field_device'").bind(id, a.scope).first() as Record<string, unknown> | null;
  if (!row) throw new AccessError('جهاز الميدان غير موجود', 404);
  const data = JSON.parse(String(row.data)) as Record<string, unknown>;
  if (data.userId !== a.userId && !(a.permissions || []).includes('manage_members')) throw new AccessError('إلغاء جهاز مستخدم آخر يتطلب صلاحية إدارة الأعضاء', 403);
  if (String(row.state) !== 'active') throw new AccessError('الجهاز ملغى مسبقًا', 409);
  const at = now.toISOString();
  await db.prepare("UPDATE extension_items SET state='revoked',data=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=?").bind(JSON.stringify({...data, status: 'revoked', revokedAt: at, revokedBy: a.email}), crypto.randomUUID(), at, id, a.scope, String(row.etag)).run();
  await audit(db, a.scope, a.email + ' — إلغاء جهاز ميدان: ' + data.label, at);
  return {ok: true};
}

export async function listFieldDevices(db: D1Database, a: AccessContext) {
  const rows = ((await db.prepare("SELECT id,state,data,created FROM extension_items WHERE workspace_id=? AND kind='field_device' ORDER BY created DESC").bind(a.scope).all()).results as unknown as ExtRow[]).map((r: ExtRow) => ({id: r.id, state: r.state, ...(JSON.parse(r.data) as Record<string, unknown>), publicJwk: undefined}));
  return rows.filter((r: Record<string, unknown>) => r.userId === a.userId || (a.permissions || []).includes('manage_members'));
}

// Applies a signed offline batch. Every packet is independent: one failure never blocks the
// rest, nothing is overwritten, and the deterministic record id makes retries idempotent.
export async function syncFieldPackets(db: D1Database, a: AccessContext, packets: unknown, allowedPlanes: Set<string> | null, now = new Date()) {
  if (!Array.isArray(packets) || !packets.length || packets.length > MAX_PACKETS) throw new AccessError('أرسل من 1 إلى ' + MAX_PACKETS + ' حزمة ميدانية في الطلب', 400);
  if (JSON.stringify(packets).length > 524288) throw new AccessError('حجم دفعة الميدان أكبر من الحد', 413);
  const at = now.toISOString(), results: Record<string, unknown>[] = [], counts = {applied: 0, duplicate: 0, conflict: 0, failed: 0};
  for (const raw of packets) {
    const clientId = typeof raw?.clientId === 'string' ? raw.clientId.slice(0, 64) : '';
    try {
      const packet = normalizeFieldPacket(raw, now.getTime());
      const deviceRow = await db.prepare("SELECT * FROM extension_items WHERE id=? AND workspace_id=? AND kind='field_device'").bind(packet.deviceId, a.scope).first() as Record<string, unknown> | null;
      if (!deviceRow) throw new AccessError('جهاز الميدان غير مسجل', 403);
      const device = JSON.parse(String(deviceRow.data)) as Record<string, unknown>;
      if (String(deviceRow.state) !== 'active' || device.status !== 'active') throw new AccessError('اعتماد جهاز الميدان ملغى', 403);
      if (device.userId !== a.userId) throw new AccessError('جهاز الميدان مسجل لمستخدم آخر', 403);
      const capturedDay = packet.capturedAt.slice(0, 10);
      if (capturedDay < String(device.validFrom) || capturedDay > String(device.validUntil)) throw new AccessError('وقت الالتقاط خارج صلاحية اعتماد الجهاز', 403);
      if (!(await verifyPacketSignature(device.publicJwk, signingPayload(packet), typeof raw.signature === 'string' ? raw.signature : ''))) throw new AccessError('توقيع حزمة الميدان غير صالح', 403);
      if (allowedPlanes && !allowedPlanes.has(packet.aircraftId)) throw new AccessError('الطائرة خارج نطاق صلاحياتك', 403);
      const plane = await db.prepare("SELECT id FROM records WHERE id=? AND owner=? AND kind='aircraft'").bind(packet.aircraftId, a.scope).first();
      if (!plane) throw new AccessError('طائرة الحزمة غير موجودة في مساحة العمل', 404);
      let state = 'received', conflict: Record<string, unknown> | null = null;
      if (packet.type === 'damage_update') {
        const target = await db.prepare("SELECT * FROM extension_items WHERE id=? AND workspace_id=? AND kind='damage_finding'").bind(packet.baseEntityId, a.scope).first() as Record<string, unknown> | null;
        if (!target) throw new AccessError('سجل الضرر الأصلي غير موجود', 404);
        if (String(target.etag) !== packet.baseRevision) {
          state = 'conflict';
          const data = JSON.parse(String(target.data)) as Record<string, unknown>;
          conflict = {id: String(target.id), etag: String(target.etag), state: String(target.state), assessment: data.assessment, updated: String(target.updated)};
        }
      }
      const id = 'field-' + (await hex(a.scope + '|' + packet.deviceId + '|' + packet.clientId)).slice(0, 32);
      const record = {...packet, deviceFingerprint: device.fingerprint, deviceLabel: device.label, reporterId: a.userId, reporterEmail: a.email, receivedAt: at, signature: {algorithm: 'ECDSA-P256', value: raw.signature, verified: true}, conflict};
      const written = await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(id, a.scope, 'field_report', 'FIELD-' + packet.clientId, state, JSON.stringify(record), crypto.randomUUID(), a.userId, at, at).run();
      if (!written.meta.changes) {
        const existing = await db.prepare('SELECT state FROM extension_items WHERE id=? AND workspace_id=?').bind(id, a.scope).first();
        counts.duplicate++;
        results.push({clientId: packet.clientId, state: 'duplicate', id, recordState: existing?.state || 'received'});
        continue;
      }
      await db.prepare('UPDATE extension_items SET data=?,updated=? WHERE id=? AND workspace_id=?').bind(JSON.stringify({...device, lastUsedAt: at}), at, packet.deviceId, a.scope).run();
      if (state === 'conflict') counts.conflict++; else counts.applied++;
      results.push({clientId: packet.clientId, state, id, conflict});
    } catch (e: unknown) {
      counts.failed++;
      results.push({clientId, state: 'failed', error: e instanceof Error ? e.message : 'تعذر استلام الحزمة'});
    }
  }
  if (counts.applied || counts.conflict) await audit(db, a.scope, a.email + ' — مزامنة ميدانية: ' + counts.applied + ' مستلمة، ' + counts.conflict + ' متعارضة، ' + counts.duplicate + ' مكررة، ' + counts.failed + ' مرفوضة', at);
  return {results, counts, asOf: at};
}

export async function fieldReports(db: D1Database, a: AccessContext, limit = 100) {
  const rows = (await db.prepare("SELECT id,state,code,data,created,updated FROM extension_items WHERE workspace_id=? AND kind='field_report' ORDER BY created DESC LIMIT ?").bind(a.scope, Math.min(Math.max(Number(limit) || 100, 1), 200)).all()).results as unknown as ExtRow[];
  const all = rows.map((r: ExtRow) => ({id: r.id, state: r.state, code: r.code, created: r.created, updated: r.updated, ...(JSON.parse(r.data) as Record<string, unknown>)}));
  const canSeeAll = (a.permissions || []).includes('manage_technical');
  return canSeeAll ? all : all.filter((r: Record<string, unknown>) => r.reporterId === a.userId);
}

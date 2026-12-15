// Shared field-capture protocol (0.49.0).
// Pure helpers used by both the offline tablet client and the server: no server imports,
// so the browser can sign exactly the bytes the server verifies.

export const damageTypes: Record<string, string> = {
  dent: 'انبعاج',
  crack: 'تشقق',
  corrosion: 'تآكل',
  disbond: 'انفصال ربط',
  delamination: 'تقشر طبقات',
  burn: 'احتراق',
  other: 'ضرر آخر',
};

export const damageViews: Record<string, string> = {
  left: 'الجانب الأيسر',
  right: 'الجانب الأيمن',
  top: 'من الأعلى',
  internal: 'داخلي',
};

export const damageAssessmentLabels: Record<string, string> = {
  within: 'داخل حدود SRM',
  exceeded: 'يتجاوز حدود SRM',
  undetermined: 'غير محدد — يلزم تقييم هندسي',
};

export const fieldReportStates: Record<string, string> = {
  received: 'مستلم من الميدان',
  conflict: 'تعارض مع نسخة الخادم',
  rejected: 'مرفوض',
  converted: 'محوّل إلى بلاغ ضرر',
};

export const fieldReportTypes: Record<string, string> = {
  damage: 'اكتشاف ضرر جديد',
  damage_update: 'تحديث ضرر مسجل',
  note: 'ملاحظة ميدانية',
};

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_AGE_DAYS = 90;

export function canonical(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  return '{' + Object.keys(value as Record<string,unknown>).sort().map((k) => JSON.stringify(k) + ':' + canonical((value as Record<string,unknown>)[k])).join(',') + '}';
}

export function roundMeasure(value: number, digits = 3) {
  return Math.round(value * 10 ** digits) / 10 ** digits;
}

function text(value: unknown, label: string, max = 200, required = true) {
  if (value === null || value === undefined || value === '') {
    if (required) throw Error('حقل مطلوب: ' + label);
    return '';
  }
  if (typeof value !== 'string') throw Error('تحقق من ' + label);
  const trimmed = value.trim();
  if (trimmed.length > max || (required && !trimmed)) throw Error('تحقق من ' + label);
  return trimmed;
}

function instant(value: unknown, label: string, now = Date.now()) {
  if (typeof value !== 'string' || !ISO.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) throw Error('تحقق من ' + label + ' بصيغة UTC');
  const at = Date.parse(value);
  if (at > now + 10 * 60000) throw Error(label + ' في المستقبل');
  if (at < now - MAX_AGE_DAYS * 86400000) throw Error(label + ' أقدم من 90 يومًا؛ أعد تسجيل الوقت');
  return value;
}

function unit(value: unknown, label: string) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < 0 || number > 1) throw Error('تحقق من ' + label + ' (0 إلى 1 على المخطط)');
  return roundMeasure(number, 4);
}

function measure(value: unknown, label: string, min = 0.001) {
  const number = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(number) || number < min || number > 10000) throw Error('تحقق من ' + label + ' بالمليمتر (0.001–10000)');
  return roundMeasure(number, 2);
}

// Numeric comparison against the SRM allowable. Absence of an allowable is reported as
// undetermined instead of being treated as acceptable.
export function damageAssessment(dimensions: unknown, srm: unknown) {
  const d = dimensions as Record<string,unknown>, s = srm as Record<string,unknown>;
  const governing = Math.max(Number(d.length), Number(d.width), Number(d.depth || 0));
  if (s.allowable === null || s.allowable === undefined) return {status: 'undetermined', governing: roundMeasure(governing, 2), exceededBy: null};
  const exceededBy = roundMeasure(governing - Number(s.allowable), 2);
  return {status: exceededBy > 0 ? 'exceeded' : 'within', governing: roundMeasure(governing, 2), exceededBy: exceededBy > 0 ? exceededBy : 0};
}

export function normalizeDamagePayload(raw: unknown) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات الضرر غير صالحة');
  const r = raw as Record<string,unknown>;
  const zoneCode = text(r.zoneCode, 'رمز منطقة الضرر', 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{1,39}$/.test(zoneCode)) throw Error('رمز منطقة الضرر غير صالح');
  if (!damageViews[String(r.view)]) throw Error('حدد منظور خريطة الضرر');
  if (!damageTypes[String(r.damageType)]) throw Error('حدد نوع الضرر');
  const dims = (r.dimensions && typeof r.dimensions === 'object' && !Array.isArray(r.dimensions)) ? r.dimensions as Record<string,unknown> : {};
  const dimensions = {
    length: measure(dims.length, 'طول الضرر'),
    width: measure(dims.width, 'عرض الضرر'),
    depth: dims.depth === '' || dims.depth === null || dims.depth === undefined ? 0 : measure(dims.depth, 'عمق الضرر', 0),
    unit: 'mm',
  };
  const srmRaw = (r.srm && typeof r.srm === 'object' && !Array.isArray(r.srm)) ? r.srm as Record<string,unknown> : {};
  const srm = {
    reference: text(srmRaw.reference, 'مرجع SRM', 120),
    revision: text(srmRaw.revision || '', 'إصدار SRM', 40, false),
    allowable: srmRaw.allowable === '' || srmRaw.allowable === null || srmRaw.allowable === undefined ? null : measure(srmRaw.allowable, 'حد SRM المسموح'),
  };
  return {
    zoneCode,
    zoneLabel: text(r.zoneLabel || '', 'وصف المنطقة', 120, false),
    view: r.view,
    x: unit(r.x, 'إحداثي X'),
    y: unit(r.y, 'إحداثي Y'),
    damageType: r.damageType,
    dimensions,
    srm,
    assessment: damageAssessment(dimensions, srm),
    description: text(r.description, 'وصف الضرر', 2000),
    discoveredAt: instant(r.discoveredAt, 'وقت اكتشاف الضرر'),
  };
}

const PACKET_FIELDS = new Set(['deviceId', 'clientId', 'capturedAt', 'aircraftId', 'type', 'payload', 'baseEntityId', 'baseRevision', 'signature']);
const TYPES = new Set(['damage', 'damage_update', 'note']);

export function normalizeFieldPacket(raw: unknown, now = Date.now()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('حزمة الميدان يجب أن تكون كائنًا');
  const r = raw as Record<string,unknown>;
  for (const key of Object.keys(raw)) if (!PACKET_FIELDS.has(key)) throw Error('حقل غير معروف في حزمة الميدان: ' + String(key).slice(0, 40));
  const deviceId = String(r.deviceId || '');
  if (!UUID.test(deviceId)) throw Error('هوية جهاز الميدان غير صالحة');
  const clientId = String(r.clientId || '');
  if (!UUID.test(clientId)) throw Error('معرّف الحزمة الميدانية غير صالح');
  const capturedAt = instant(r.capturedAt, 'وقت الالتقاط', now);
  const aircraftId = String(r.aircraftId || '');
  if (!UUID.test(aircraftId)) throw Error('طائرة الحزمة الميدانية غير صالحة');
  if (!TYPES.has(String(r.type))) throw Error('نوع حزمة الميدان غير صالح');
  let payload: unknown;
  if (r.type === 'note') {
    const pl = (r.payload && typeof r.payload === 'object' && !Array.isArray(r.payload)) ? r.payload as Record<string,unknown> : {};
    payload = {text: text(pl.text, 'نص الملاحظة', 2000)};
  } else payload = normalizeDamagePayload(r.payload);
  const baseEntityId = r.type === 'damage_update' ? String(r.baseEntityId || '') : '';
  const baseRevision = r.type === 'damage_update' ? String(r.baseRevision || '') : '';
  if (r.type === 'damage_update') {
    if (!UUID.test(baseEntityId)) throw Error('تحديث الضرر يتطلب سجل ضرر أصليًا');
    if (!/^[0-9a-f-]{8,64}$/i.test(baseRevision)) throw Error('تحديث الضرر يتطلب نسخة الخادم المعروفة');
  }
  return {deviceId, clientId, capturedAt, aircraftId, type: r.type, payload, baseEntityId, baseRevision};
}

// The exact bytes signed by the tablet. The payload is normalized first so the client can
// sign the fields it captured while the server verifies the normalized projection; derived
// assessments remain server-side and the signature itself is deliberately excluded.
export function signingPayload(packet: unknown) {
  const p = packet as Record<string,unknown>;
  const pl = (p?.payload && typeof p.payload === 'object' && !Array.isArray(p.payload)) ? p.payload as Record<string,unknown> : {};
  const payload = p?.type === 'note' ? {text: String(pl.text || '')} : normalizeDamagePayload(p?.payload);
  return canonical({version: 1, deviceId: p?.deviceId, clientId: p?.clientId, capturedAt: p?.capturedAt, aircraftId: p?.aircraftId, type: p?.type, payload, baseEntityId: p?.baseEntityId || '', baseRevision: p?.baseRevision || ''});
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function base64urlEncode(bytes: Uint8Array) {
  let result = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const chunk = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
    const remaining = bytes.length - i;
    result += ALPHABET[(chunk >> 18) & 63] + ALPHABET[(chunk >> 12) & 63];
    if (remaining > 1) result += ALPHABET[(chunk >> 6) & 63];
    if (remaining > 2) result += ALPHABET[chunk & 63];
  }
  return result;
}
export function base64urlDecode(value: string) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw Error('توقيع غير صالح');
  const bytes: number[] = [];
  for (let i = 0; i < value.length; i += 4) {
    const a = ALPHABET.indexOf(value[i]), b = ALPHABET.indexOf(value[i + 1] || 'A'), c = ALPHABET.indexOf(value[i + 2] || 'A'), d = ALPHABET.indexOf(value[i + 3] || 'A');
    const chunk = (a << 18) | (b << 12) | (c << 6) | d;
    bytes.push((chunk >> 16) & 255);
    if (i + 2 < value.length) bytes.push((chunk >> 8) & 255);
    if (i + 3 < value.length) bytes.push(chunk & 255);
  }
  return new Uint8Array(bytes);
}

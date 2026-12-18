// OOOI (Out/Off/On/In) ingestion contract.
// A push message is the minimum a flight-ops gateway can send: aircraft registration,
// flight number, stations and the four ACARS timestamps. Airborne time is derived from
// OFF→ON, cycles default to one per sector, and every derived value stays auditable
// because the raw four timestamps are returned alongside the posted flight payload.
//
// 0.64.0 — a gateway may also send the four timestamps as separate reports (OUT, then
// OFF, then ON, then IN). A report is normalised here as an event that carries the
// phases it knows; the endpoint accumulates events per sector key and posts the flight
// only once all four are present, so the counter and defect rules never see half a
// sector.
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MESSAGE_FIELDS = new Set([
  'externalId', 'registration', 'flightNumber', 'from', 'to', 'out', 'off', 'on', 'in',
  'cycles', 'reference', 'notes', 'confirmOpening', 'openingAsOf', 'sectorKey', 'tah', 'tac',
]);
const PHASES = ['out', 'off', 'on', 'in'] as const;
type Phase = typeof PHASES[number];

export type OooiTimes = Partial<Record<Phase, string>>;
export type OooiEvent = {
  sectorKey: string;
  externalId: string;
  registration: string;
  flightNumber: string;
  from: string;
  to: string;
  times: OooiTimes;
  complete: boolean;
  missing: Phase[];
  reference: string;
  cycles: number;
  notes: string;
  confirmOpening: boolean;
  openingAsOf: string;
  tah: number | null;
  tac: number | null;
};

function instant(value: unknown, label: string) {
  if (typeof value !== 'string' || !ISO.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw Error('تحقق من ' + label + ' بصيغة UTC (YYYY-MM-DDTHH:mm:ss.sssZ)');
  }
  return value;
}

function airport(value: unknown, label: string) {
  if (typeof value !== 'string') throw Error('حقل مطلوب: ' + label);
  const code = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(code)) throw Error('رمز ' + label + ' يجب أن يتكون من 3 أو 4 أحرف/أرقام');
  return code;
}

function totalCounter(value: unknown, label: string) {
  if (value == null || value === '') return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e9) throw Error('تحقق من ' + label);
  return Math.round(value * 1e6) / 1e6;
}

function text(value: unknown, label: string, max: number, required = true) {
  if (value == null || value === '') {
    if (required) throw Error('حقل مطلوب: ' + label);
    return '';
  }
  if (typeof value !== 'string') throw Error('تحقق من ' + label);
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw Error('تحقق من ' + label);
  return trimmed;
}

/** One inbound report: any non-empty subset of the four phases. */
export function normalizeOooiEvent(raw: unknown): OooiEvent {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('رسالة OOOI يجب أن تكون كائنًا');
  const r = raw as Record<string,unknown>;
  for (const key of Object.keys(raw)) {
    if (!MESSAGE_FIELDS.has(key)) throw Error('حقل غير معروف في رسالة OOOI: ' + key.slice(0, 40));
  }
  const registration = text(r.registration, 'تسجيل الطائرة', 20).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(registration)) throw Error('تسجيل الطائرة غير صالح');
  const flightNumber = text(r.flightNumber, 'رقم الرحلة', 30).toUpperCase();
  const from = airport(r.from, 'محطة المغادرة');
  const to = airport(r.to, 'محطة الوصول');
  if (from === to) throw Error('محطة المغادرة والوصول متطابقتان');
  const times: OooiTimes = {};
  for (const phase of PHASES) {
    const value = r[phase];
    if (value == null || value === '') continue;
    times[phase] = instant(value, 'وقت ' + phase.toUpperCase());
  }
  const missing = PHASES.filter(phase => !times[phase]);
  if (missing.length === PHASES.length) throw Error('رسالة OOOI بلا أي وقت: أرسل OUT أو OFF أو ON أو IN على الأقل');
  let previous: string | null = null;
  for (const phase of PHASES) {
    const value = times[phase];
    if (!value) continue;
    if (previous && Date.parse(previous) > Date.parse(value)) throw Error('ترتيب أوقات OOOI غير صحيح: OUT ≤ OFF ≤ ON ≤ IN');
    previous = value;
  }
  if (times.off && times.on) {
    const airborne = Math.round((Date.parse(times.on) - Date.parse(times.off)) / 60000);
    if (airborne < 1 || airborne > 2880) throw Error('زمن الطيران بين OFF وON يجب أن يكون بين دقيقة و2880 دقيقة');
  }
  if (times.out && times.in && times.off && times.on) {
    const airborne = Math.round((Date.parse(times.on) - Date.parse(times.off)) / 60000);
    const block = Math.round((Date.parse(times.in) - Date.parse(times.out)) / 60000);
    if (block < airborne) throw Error('زمن الحجب أقل من زمن الطيران');
  }
  const cycles = r.cycles == null ? 1 : r.cycles;
  if (typeof cycles !== 'number' || !Number.isInteger(cycles) || cycles < 1 || cycles > 100) throw Error('عدد الدورات يجب أن يكون عددًا صحيحًا بين 1 و100');
  if (r.confirmOpening != null && typeof r.confirmOpening !== 'boolean') throw Error('تأكيد الرصيد الافتتاحي يجب أن يكون منطقيًا');
  const confirmOpening = r.confirmOpening === true;
  const openingAsOf = r.openingAsOf == null || r.openingAsOf === '' ? '' : instant(r.openingAsOf, 'تاريخ الرصيد الافتتاحي');
  if (confirmOpening && !openingAsOf) throw Error('تأكيد الافتتاح يتطلب تاريخ openingAsOf');
  if (openingAsOf && !confirmOpening) throw Error('openingAsOf بلا تأكيد افتتاح صريح');
  const tah = totalCounter(r.tah, 'إجمالي ساعات الطائرة TAH');
  const tac = totalCounter(r.tac, 'إجمالي دورات الطائرة TAC');
  const first = times.out || times.off || times.on || times.in;
  if (confirmOpening && first && Date.parse(openingAsOf) > Date.parse(first)) throw Error('تاريخ الافتتاح بعد أول وقت OOOI');
  const sectorKey = text(r.sectorKey, 'مفتاح القطاع', 200, false)
    || registration + '|' + flightNumber + '|' + from + '|' + to + '|' + String(first).slice(0, 10);
  return {
    sectorKey,
    externalId: text(r.externalId, 'هوية الرسالة الخارجية', 200, false),
    registration,
    flightNumber,
    from,
    to,
    times,
    complete: missing.length === 0,
    missing,
    reference: text(r.reference, 'مرجع القطاع', 120, false),
    cycles,
    notes: text(r.notes, 'ملاحظات', 2000, false),
    confirmOpening,
    openingAsOf,
    tah,
    tac,
  };
}

/** Build the single posting payload for a sector whose four phases are all known. */
export function oooiMessageFromEvent(event: OooiEvent) {
  if (!event.complete) throw Error('رسالة OOOI جزئية: يلزم OUT وOFF وON وIN لترحيل القطاع');
  const {out, off, on, in: arrival} = event.times as Record<Phase, string>;
  const airborneMinutes = Math.round((Date.parse(on) - Date.parse(off)) / 60000);
  if (airborneMinutes < 1 || airborneMinutes > 2880) throw Error('زمن الطيران بين OFF وON يجب أن يكون بين دقيقة و2880 دقيقة');
  const blockMinutes = Math.round((Date.parse(arrival) - Date.parse(out)) / 60000);
  if (blockMinutes < airborneMinutes) throw Error('زمن الحجب أقل من زمن الطيران');
  const externalId = event.externalId || event.registration + '-' + event.flightNumber + '-' + out;
  const reference = (event.reference || externalId).toUpperCase();
  const notes = event.notes || 'OOOI ' + event.from + '→' + event.to + ' · حجب ' + blockMinutes + ' دقيقة · ' + out + ' / ' + arrival;
  const reported = {...(event.tah != null ? {tah: event.tah} : {}), ...(event.tac != null ? {tac: event.tac} : {})};
  return {
    externalId,
    oooi: {out, off, on, in: arrival, airborneMinutes, blockMinutes},
    payload: {
      registration: event.registration,
      confirmOpening: event.confirmOpening,
      openingAsOf: event.openingAsOf,
      flight: {reference, flightNumber: event.flightNumber, from: event.from, to: event.to, departure: out, durationMinutes: airborneMinutes, cycles: event.cycles, notes, source: 'ACARS', evidenceRef: externalId, ...reported},
    },
  };
}

export function normalizeOooiMessage(raw: unknown) {
  return oooiMessageFromEvent(normalizeOooiEvent(raw));
}

function messagesOf(body: unknown) {
  const b = body as Record<string,unknown>;
  const messages = Array.isArray(body) ? body : b && Array.isArray(b.messages) ? b.messages : null;
  if (!messages || !messages.length || messages.length > 200) throw Error('أرسل 1–200 رسالة OOOI في الطلب');
  if (JSON.stringify(b).length > 524288) throw Error('حجم دفعة OOOI أكبر من الحد');
  return messages;
}

/** Batch of reports; each report may be partial. */
export function normalizeOooiEvents(body: unknown) {
  return messagesOf(body).map(normalizeOooiEvent);
}

/** Batch of complete sectors (the original contract). */
export function normalizeOooiBatch(body: unknown) {
  return messagesOf(body).map(normalizeOooiMessage);
}

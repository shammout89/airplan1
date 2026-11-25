// OOOI (Out/Off/On/In) ingestion contract.
// A push message is the minimum a flight-ops gateway can send: aircraft registration,
// flight number, stations and the four ACARS timestamps. Airborne time is derived from
// OFF→ON, cycles default to one per sector, and every derived value stays auditable
// because the raw four timestamps are returned alongside the posted flight payload.
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
const MESSAGE_FIELDS = new Set([
  'externalId', 'registration', 'flightNumber', 'from', 'to', 'out', 'off', 'on', 'in',
  'cycles', 'reference', 'notes', 'confirmOpening', 'openingAsOf',
]);

function instant(value: any, label: string) {
  if (typeof value !== 'string' || !ISO.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString() !== value) {
    throw Error('تحقق من ' + label + ' بصيغة UTC (YYYY-MM-DDTHH:mm:ss.sssZ)');
  }
  return value;
}

function airport(value: any, label: string) {
  if (typeof value !== 'string') throw Error('حقل مطلوب: ' + label);
  const code = value.trim().toUpperCase();
  if (!/^[A-Z0-9]{3,4}$/.test(code)) throw Error('رمز ' + label + ' يجب أن يتكون من 3 أو 4 أحرف/أرقام');
  return code;
}

function text(value: any, label: string, max: number, required = true) {
  if (value == null || value === '') {
    if (required) throw Error('حقل مطلوب: ' + label);
    return '';
  }
  if (typeof value !== 'string') throw Error('تحقق من ' + label);
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) throw Error('تحقق من ' + label);
  return trimmed;
}

export function normalizeOooiMessage(raw: any) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('رسالة OOOI يجب أن تكون كائنًا');
  for (const key of Object.keys(raw)) {
    if (!MESSAGE_FIELDS.has(key)) throw Error('حقل غير معروف في رسالة OOOI: ' + key.slice(0, 40));
  }
  const registration = text(raw.registration, 'تسجيل الطائرة', 20).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(registration)) throw Error('تسجيل الطائرة غير صالح');
  const flightNumber = text(raw.flightNumber, 'رقم الرحلة', 30).toUpperCase();
  const from = airport(raw.from, 'محطة المغادرة');
  const to = airport(raw.to, 'محطة الوصول');
  if (from === to) throw Error('محطة المغادرة والوصول متطابقتان');
  const out = instant(raw.out, 'وقت OUT');
  const off = instant(raw.off, 'وقت OFF');
  const on = instant(raw.on, 'وقت ON');
  const arrival = instant(raw.in, 'وقت IN');
  if (Date.parse(out) > Date.parse(off) || Date.parse(off) > Date.parse(on) || Date.parse(on) > Date.parse(arrival)) {
    throw Error('ترتيب أوقات OOOI غير صحيح: OUT ≤ OFF ≤ ON ≤ IN');
  }
  const airborneMinutes = Math.round((Date.parse(on) - Date.parse(off)) / 60000);
  if (airborneMinutes < 1 || airborneMinutes > 2880) throw Error('زمن الطيران بين OFF وON يجب أن يكون بين دقيقة و2880 دقيقة');
  const blockMinutes = Math.round((Date.parse(arrival) - Date.parse(out)) / 60000);
  if (blockMinutes < airborneMinutes) throw Error('زمن الحجب أقل من زمن الطيران');
  const cycles = raw.cycles == null ? 1 : raw.cycles;
  if (typeof cycles !== 'number' || !Number.isInteger(cycles) || cycles < 1 || cycles > 100) throw Error('عدد الدورات يجب أن يكون عددًا صحيحًا بين 1 و100');
  if (raw.confirmOpening != null && typeof raw.confirmOpening !== 'boolean') throw Error('تأكيد الرصيد الافتتاحي يجب أن يكون منطقيًا');
  const confirmOpening = raw.confirmOpening === true;
  const openingAsOf = raw.openingAsOf == null || raw.openingAsOf === '' ? '' : instant(raw.openingAsOf, 'تاريخ الرصيد الافتتاحي');
  if (confirmOpening && !openingAsOf) throw Error('تأكيد الافتتاح يتطلب تاريخ openingAsOf');
  if (openingAsOf && !confirmOpening) throw Error('openingAsOf بلا تأكيد افتتاح صريح');
  if (confirmOpening && Date.parse(openingAsOf) > Date.parse(out)) throw Error('تاريخ الافتتاح بعد وقت OUT');
  const externalId = text(raw.externalId, 'هوية الرسالة الخارجية', 200, false) || registration + '-' + flightNumber + '-' + out;
  const reference = (text(raw.reference, 'مرجع القطاع', 120, false) || externalId).toUpperCase();
  const notes = text(raw.notes, 'ملاحظات', 2000, false) || 'OOOI ' + from + '→' + to + ' · حجب ' + blockMinutes + ' دقيقة · ' + out + ' / ' + arrival;
  return {
    externalId,
    oooi: { out, off, on, in: arrival, airborneMinutes, blockMinutes },
    payload: {
      registration,
      confirmOpening,
      openingAsOf,
      flight: { reference, flightNumber, from, to, departure: out, durationMinutes: airborneMinutes, cycles, notes },
    },
  };
}

export function normalizeOooiBatch(body: any) {
  const messages = Array.isArray(body) ? body : body && Array.isArray(body.messages) ? body.messages : null;
  if (!messages || !messages.length || messages.length > 200) throw Error('أرسل 1–200 رسالة OOOI في الطلب');
  if (JSON.stringify(body).length > 524288) throw Error('حجم دفعة OOOI أكبر من الحد');
  return messages.map(normalizeOooiMessage);
}

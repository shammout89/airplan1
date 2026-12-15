// P2.3 — ACARS/OOOI connection: adapts the documented external ACARS source envelope
// (raw ARINC 620 / SITA telegrams or provider JSON) to the canonical OOOI contract used
// by POST /api/ingest/oooi. Parsing is the shipped lib/acars parser; every adapted
// message is then re-validated by normalizeOooiMessage, so the journal, idempotency and
// flight rules stay identical to the canonical push path.
import {parseAcarsMessage} from './acars';
import {normalizeOooiMessage} from './oooi';

export const ACARS_ENVELOPE_FORMAT = 'acars.v1';
const PROVIDER = /^[A-Za-z0-9][A-Za-z0-9 ._-]{1,39}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function rollDay(iso: string, days: number) {
  return new Date(Date.parse(iso) + days * 86400000).toISOString();
}

/** Times that step backwards across midnight belong to the next UTC day. */
function sequence(times: {out: string; off: string; on: string; in: string}) {
  const out = times.out;
  let off = times.off;
  if (Date.parse(off) < Date.parse(out)) off = rollDay(off, 1);
  let on = times.on;
  if (Date.parse(on) < Date.parse(off)) on = rollDay(on, 1);
  let arrival = times.in;
  if (Date.parse(arrival) < Date.parse(on)) arrival = rollDay(arrival, 1);
  return {out, off, on, in: arrival};
}

function messageFor(input: unknown, index: number, provider: string, date: string | undefined, defaults: {confirmOpening?: boolean; openingAsOf?: string}) {
  const parsed = parseAcarsMessage(typeof input === 'string' ? input : (input as Record<string, unknown>), date ? date + 'T00:00:00.000Z' : undefined);
  if (!parsed.oooi.out || !parsed.oooi.off || !parsed.oooi.on || !parsed.oooi.in) {
    throw Error(`رسالة ACARS #${index + 1} جزئية (${parsed.type}) — يلزم OUT وOFF وON وIN لترحيل القطاع`);
  }
  const times = sequence(parsed.oooi as {out: string; off: string; on: string; in: string});
  const externalId = String(parsed.messageId || `ACARS-${provider.replace(/\s+/g, '-')}-${parsed.registration}-${parsed.flightNumber}-${times.out}`).slice(0, 200);
  const raw: Record<string, unknown> = typeof input === 'object' && input ? (input as Record<string, unknown>) : {};
  return normalizeOooiMessage({
    externalId,
    registration: parsed.registration,
    flightNumber: parsed.flightNumber,
    from: parsed.from,
    to: parsed.to,
    out: times.out,
    off: times.off,
    on: times.on,
    in: times.in,
    cycles: parsed.cycles,
    notes: `ACARS ${provider} · ${parsed.type} · OUT ${times.out} / IN ${times.in}`,
    confirmOpening: raw.confirmOpening ?? defaults.confirmOpening,
    openingAsOf: raw.openingAsOf ?? defaults.openingAsOf,
  });
}

/**
 * Envelope: { format: 'acars.v1', provider, date?, confirmOpening?, openingAsOf?, messages: [...] }
 * A message is a raw ARINC 620 telegram string or a provider JSON object; both are parsed
 * by lib/acars. The batch is validated whole: one malformed message rejects the request.
 */
export function normalizeAcarsBatch(body: Record<string, unknown>) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error('ظرف ACARS يجب أن يكون كائنًا');
  if (body.format !== ACARS_ENVELOPE_FORMAT) throw Error('صيغة مصدر ACARS غير مدعومة؛ استخدم format=acars.v1');
  const provider = typeof body.provider === 'string' ? body.provider.trim() : '';
  if (!PROVIDER.test(provider)) throw Error('اسم مزوّد ACARS مطلوب (2–40 حرفًا)');
  const date = body.date == null || body.date === '' ? undefined : String(body.date);
  if (date && !ISO_DATE.test(date)) throw Error('تاريخ دفعة ACARS غير صالح (YYYY-MM-DD)');
  if (body.confirmOpening != null && typeof body.confirmOpening !== 'boolean') throw Error('تأكيد الرصيد الافتتاحي يجب أن يكون منطقيًا');
  const openingAsOf = body.openingAsOf == null ? undefined : String(body.openingAsOf);
  if (body.confirmOpening === true && !openingAsOf) throw Error('تأكيد الافتتاح يتطلب تاريخ openingAsOf');
  const messages = Array.isArray(body.messages) ? body.messages : null;
  if (!messages || !messages.length || messages.length > 200) throw Error('أرسل 1–200 رسالة ACARS في الطلب');
  if (JSON.stringify(body).length > 524288) throw Error('حجم دفعة ACARS أكبر من الحد');
  return messages.map((message: unknown, index: number) => messageFor(message, index, provider, date, {confirmOpening: body.confirmOpening as boolean | undefined, openingAsOf}));
}

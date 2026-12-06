// 0.65.0 — source systems rarely spell the aircraft and stations the way the airline
// file does: a legacy tail number such as "PTR - JO" or a handler code that is not the
// IATA station. The map translates those values before the OOOI contract validates the
// message, so the aircraft lookup, the sector key and the stored flight all see the
// canonical registration and station, and a typo in the source cannot create a second
// aircraft or a station that does not exist.
export type OooiAliasKind = 'registration' | 'station';
export type OooiAlias = {id: string; kind: OooiAliasKind; from: string; to: string; note: string; created: string; createdBy: string};
export type AliasMaps = {registration: Map<string, string>; station: Map<string, string>};
export type AliasHit = {kind: OooiAliasKind; from: string; to: string};

type Db = {prepare(sql: string): {bind(...values: unknown[]): {all(): Promise<{results: unknown[]}>}}};

const REGISTRATION = /^[A-Z0-9][A-Z0-9-]{2,19}$/;
const SOURCE_REGISTRATION = /^[A-Z0-9][A-Z0-9 -]{2,19}$/;
const STATION = /^[A-Z0-9]{3,4}$/;

export function aliasCode(kind: OooiAliasKind, from: string) {
  return sha('oooi_alias|' + kind + '|' + from);
}

async function sha(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(bytes)].map(v => v.toString(16).padStart(2, '0')).join('');
}

export function normalizeAlias(kind: unknown, from: unknown, to: unknown, note: unknown) {
  if (kind !== 'registration' && kind !== 'station') throw Error('نوع الخريطة يجب أن يكون registration أو station');
  const source = typeof from === 'string' ? from.trim().toUpperCase() : '';
  const target = typeof to === 'string' ? to.trim().toUpperCase() : '';
  if (!source) throw Error('أدخل القيمة كما تصل من المصدر');
  if (!target) throw Error('أدخل القيمة المعتمدة في AeroPlan');
  if (source === target) throw Error('القيمة المصدر والقيمة الهدف متطابقتان');
  if (kind === 'station') {
    if (!STATION.test(source) || !STATION.test(target)) throw Error('رمز المحطة 3 أو 4 أحرف/أرقام');
  } else {
    if (!SOURCE_REGISTRATION.test(source)) throw Error('تسجيل المصدر غير صالح (حتى 20 حرفًا وأرقامًا وشرطات ومسافات)');
    if (!REGISTRATION.test(target)) throw Error('تسجيل الهدف غير صالح');
  }
  if (note != null && typeof note !== 'string') throw Error('تحقق من الملاحظة');
  const trimmed = typeof note === 'string' ? note.trim() : '';
  if (trimmed.length > 200) throw Error('الملاحظة حتى 200 حرف');
  return {kind: kind as OooiAliasKind, from: source, to: target, note: trimmed};
}

export function aliasMaps(aliases: OooiAlias[]): AliasMaps {
  const registration = new Map<string, string>(), station = new Map<string, string>();
  for (const alias of aliases) (alias.kind === 'registration' ? registration : station).set(alias.from, alias.to);
  return {registration, station};
}

// Applied to the raw contract message before normalisation, so the derived sector key,
// the default external id and the station checks all use the canonical values.
export function mapOooiMessages(messages: Record<string, unknown>[], aliases: OooiAlias[]) {
  const maps = aliasMaps(aliases), mapped: AliasHit[] = [];
  if (!maps.registration.size && !maps.station.size) return {messages, mapped};
  const output = messages.map(message => {
    const registration = typeof message.registration === 'string' ? message.registration.trim().toUpperCase() : '';
    const from = typeof message.from === 'string' ? message.from.trim().toUpperCase() : '';
    const to = typeof message.to === 'string' ? message.to.trim().toUpperCase() : '';
    const next = {...message};
    const mappedRegistration = maps.registration.get(registration);
    if (mappedRegistration) { next.registration = mappedRegistration; mapped.push({kind: 'registration', from: registration, to: mappedRegistration}); }
    const mappedFrom = maps.station.get(from);
    if (mappedFrom) { next.from = mappedFrom; mapped.push({kind: 'station', from, to: mappedFrom}); }
    const mappedTo = maps.station.get(to);
    if (mappedTo) { next.to = mappedTo; mapped.push({kind: 'station', from: to, to: mappedTo}); }
    return next;
  });
  return {messages: output, mapped};
}

export function mapOooiBody(body: unknown, aliases: OooiAlias[]) {
  if (Array.isArray(body)) {
    const result = mapOooiMessages(body as Record<string, unknown>[], aliases);
    return {body: result.messages, mapped: result.mapped};
  }
  if (body && typeof body === 'object' && Array.isArray((body as {messages?: unknown}).messages)) {
    const envelope = body as {messages: Record<string, unknown>[]};
    const result = mapOooiMessages(envelope.messages, aliases);
    return {body: {...envelope, messages: result.messages}, mapped: result.mapped};
  }
  return {body, mapped: [] as AliasHit[]};
}

export async function loadAliases(db: Db, workspace: string): Promise<OooiAlias[]> {
  const rows = (await db.prepare("SELECT id,data,created FROM extension_items WHERE workspace_id=? AND kind='oooi_alias' AND state='active' ORDER BY created,id").bind(workspace).all()).results as {id: string; data: string; created: string}[];
  const aliases: OooiAlias[] = [];
  for (const row of rows) {
    try {
      const data = JSON.parse(row.data) as {kind?: OooiAliasKind; from?: string; to?: string; note?: string; createdBy?: string};
      if ((data.kind !== 'registration' && data.kind !== 'station') || !data.from || !data.to) continue;
      aliases.push({id: row.id, kind: data.kind, from: data.from, to: data.to, note: data.note || '', created: row.created, createdBy: data.createdBy || ''});
    } catch { /* an unreadable alias row must not stop ingestion */ }
  }
  return aliases;
}

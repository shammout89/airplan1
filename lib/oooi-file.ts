// P0-1 — OOOI file import: converts a CSV of completed sectors into the canonical
// OOOI message contract. The same ingest token, signature, journal and counter rules
// apply; rows cannot omit OUT/OFF/ON/IN, repeat inside the file, or carry
// non-numeric TAH/TAC readings.
import {parseCSV} from './excel-reader';

const REQUIRED = ['registration', 'flightNumber', 'from', 'to', 'out', 'off', 'on', 'in'] as const;
const OPTIONAL = ['cycles', 'reference', 'externalId', 'sectorKey', 'notes', 'tah', 'tac', 'confirmOpening', 'openingAsOf'] as const;
const ALIASES: Record<string, string> = {
  reg: 'registration', tail: 'registration',
  flight: 'flightNumber',
  origin: 'from', dep: 'from',
  destination: 'to', arr: 'to',
  outtime: 'out', offtime: 'off', takeoff: 'off', ontime: 'on', landing: 'on', intime: 'in', blockin: 'in',
};
const COLUMNS: Record<string, string> = Object.fromEntries(
  [...REQUIRED, ...OPTIONAL].map((key) => [key.toLowerCase(), key]),
);
const columnFor = (header: string) => COLUMNS[header.toLowerCase()] || ALIASES[header.toLowerCase()] || '';

/** Parse a CSV file of complete OOOI sectors into canonical message objects. */
export function parseOooiCsv(text: unknown): Record<string, unknown>[] {
  if (typeof text !== 'string' || !text.trim()) throw Error('ملف OOOI فارغ');
  const rows = parseCSV(text.replace(/^\ufeff/, '')).filter((row) => row.some((cell) => cell.trim() !== ''));
  if (rows.length < 2) throw Error('ملف OOOI يتطلب صف ترويسة وصف بيانات واحدًا على الأقل');
  const headers = rows[0].map((cell) => cell.trim());
  const mapped = headers.map(columnFor);
  const known = mapped.filter(Boolean);
  if (new Set(known).size !== known.length) throw Error('عمود CSV مكرر');
  const missingColumns = REQUIRED.filter((key) => !known.includes(key));
  if (missingColumns.length) throw Error('أعمدة OOOI المطلوبة ناقصة: ' + missingColumns.join(', '));
  const dataRows = rows.slice(1);
  if (dataRows.length > 200) throw Error('أرسل 1–200 رسالة OOOI في الملف');
  const messages: Record<string, unknown>[] = [];
  const seenRows = new Set<string>();
  const seenIds = new Set<string>();
  dataRows.forEach((cells, rowIndex) => {
    const rowNumber = rowIndex + 2;
    if (cells.length > headers.length && cells.slice(headers.length).some((cell) => cell.trim() !== '')) {
      throw Error('صف OOOI رقم ' + rowNumber + ' يحتوي أعمدة أكثر من الترويسة');
    }
    const values: Record<string, string> = {};
    for (let c = 0; c < mapped.length; c++) if (mapped[c]) values[mapped[c]] = String(cells[c] ?? '').trim();
    for (const key of REQUIRED) if (!values[key]) throw Error('صف OOOI رقم ' + rowNumber + ' ناقص: ' + key);
    const rowKey = REQUIRED.map((key) => values[key]).join('|').toUpperCase();
    if (seenRows.has(rowKey)) throw Error('صف OOOI مكرر في الملف: ' + rowNumber);
    seenRows.add(rowKey);
    if (values.externalId) {
      const idKey = values.externalId.toUpperCase();
      if (seenIds.has(idKey)) throw Error('externalId مكرر في الملف: ' + values.externalId);
      seenIds.add(idKey);
    }
    const message: Record<string, unknown> = {};
    for (const key of REQUIRED) message[key] = values[key];
    if (values.cycles) message.cycles = Number(values.cycles);
    for (const key of ['reference', 'externalId', 'sectorKey', 'notes', 'openingAsOf'] as const) {
      if (values[key]) message[key] = values[key];
    }
    for (const key of ['tah', 'tac'] as const) {
      if (values[key]) {
        const numeric = Number(values[key]);
        if (!Number.isFinite(numeric) || numeric < 0) throw Error('قيمة ' + key.toUpperCase() + ' غير رقمية في الصف ' + rowNumber);
        message[key] = numeric;
      }
    }
    if (values.confirmOpening) {
      const flag = values.confirmOpening.toLowerCase();
      if (flag !== 'true' && flag !== 'false') throw Error('قيمة confirmOpening غير منطقية في الصف ' + rowNumber);
      message.confirmOpening = flag === 'true';
    }
    messages.push(message);
  });
  return messages;
}

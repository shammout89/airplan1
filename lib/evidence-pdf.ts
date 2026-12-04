// P1.3 — printable evidence package. The PDF carries the human-readable summary plus
// the complete canonical bundle as Base64 text, so the same offline verifier can
// validate the file without any AeroPlan installation. The summary is ASCII (a PDF
// built without an Arabic font cannot shape it); the embedded bundle keeps every
// original character.
import type {EvidenceBundle} from './evidence';

const MARKER = 'AEROPLAN-EVIDENCE-BASE64:';
const END = ':END';
const LINES_PER_PAGE = 62;

function base64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let raw = '';
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return btoa(raw);
}

function utf8FromBase64(value: string): string {
  const raw = atob(value);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  for (let i = 0; i < text.length; i += width) lines.push(text.slice(i, i + width));
  return lines;
}

function esc(line: string): string {
  return line.replace(/[^\x20-\x7e]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
}

function bytes(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Build a one-or-more-page PDF with the bundle embedded for offline verification. */
export function evidencePdf(bundle: EvidenceBundle): Uint8Array {
  const json = JSON.stringify(bundle);
  const summary = [
    'AeroPlan — Record Evidence Package',
    `Format: ${bundle.format}`,
    `Record: ${bundle.id} (${bundle.kind})`,
    `State: ${bundle.state || '-'}    Revision: ${bundle.revision || '-'}`,
    `Sealed at: ${bundle.sealedAt}`,
    `Digest (SHA-256): ${bundle.digest}`,
    `Seal: ${bundle.seal ? `${bundle.sealAlgorithm || 'HMAC-SHA256'} · key ${bundle.keyId || '-'}` : 'hash only (no installation key)'}`,
    '',
    'Signatures:',
    ...(bundle.signatures.length ? bundle.signatures.map((s) => `  ${s.role}: ${s.actor}${s.at ? ` at ${s.at}` : ''}`) : ['  (none recorded)']),
    '',
    'Verify offline:',
    '  node scripts/verify-evidence.mjs <this-file>.pdf --key-file seal.key',
    'The complete canonical bundle follows as Base64 between the markers below.',
    MARKER,
    ...wrap(base64Utf8(json), 72).map((chunk) => 'B64:' + chunk),
    END,
  ];
  const pages: string[][] = [];
  for (let i = 0; i < summary.length; i += LINES_PER_PAGE) pages.push(summary.slice(i, i + LINES_PER_PAGE));

  const objects: string[] = [];
  objects.push('<< /Type /Catalog /Pages 2 0 R >>');
  const pageIds = pages.map((_, index) => 3 + index * 2);
  objects.push(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  pages.forEach((lines, index) => {
    const contentId = 4 + index * 2;
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${3 + pages.length * 2} 0 R >> >> /Contents ${contentId} 0 R >>`);
    const stream = ['BT', '/F1 8 Tf', '10.5 TL', '36 806 Td', ...lines.flatMap((line, lineIndex) => [`(${esc(line)}) Tj`, lineIndex === lines.length - 1 ? '' : 'T*']).filter(Boolean), 'ET'].join('\n');
    objects.push(`<< /Length ${bytes(stream)} >>\nstream\n${stream}\nendstream`);
  });
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((object, index) => {
    offsets.push(bytes(pdf));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const startxref = bytes(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${startxref}\n%%EOF\n`;
  return new TextEncoder().encode(pdf);
}

/** Extract the embedded canonical bundle from an exported evidence PDF. */
export function evidenceBundleFromPdf(input: Uint8Array | string): EvidenceBundle {
  const text = typeof input === 'string' ? input : new TextDecoder('latin1').decode(input);
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => line.includes(MARKER));
  if (start < 0) throw new Error('ملف PDF لا يحوي حزمة إثبات AeroPlan مضمّنة');
  const chunks: string[] = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].includes(END)) break;
    const match = /B64:([A-Za-z0-9+/=]+)/.exec(lines[i]);
    if (match) chunks.push(match[1]);
  }
  if (!chunks.length) throw new Error('ملف PDF لا يحوي حزمة إثبات AeroPlan مضمّنة');
  return JSON.parse(utf8FromBase64(chunks.join(''))) as EvidenceBundle;
}

export const evidencePdfMarker = MARKER;

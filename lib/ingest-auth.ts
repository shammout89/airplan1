import {sha256} from './backup-format';
import {AccessError} from './permissions';

// Ingest credentials are machine credentials: only the SHA-256 of the token is stored,
// the plaintext is shown once at creation, and revocation is immediate because every
// request resolves the hash against the live row.
export const INGEST_PREFIX = 'aero_';

export function mintIngestToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let raw = '';
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return INGEST_PREFIX + btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function ingestTokenHash(token: string) {
  return sha256(token);
}

export async function authenticateIngest(db: any, req: Request) {
  const header = (req.headers.get('authorization') || '').trim();
  const match = /^Bearer (aero_[A-Za-z0-9_-]{43})$/.exec(header);
  if (!match) throw new AccessError('أرسل رمز استقبال صالحًا في ترويسة Authorization: Bearer', 401);
  const hash = await ingestTokenHash(match[1]);
  const row: any = await db.prepare('SELECT * FROM ingest_tokens WHERE token_hash=? AND revoked_at IS NULL').bind(hash).first();
  if (!row) throw new AccessError('رمز الاستقبال غير صالح أو أُلغي', 401);
  const now = new Date().toISOString();
  await db.prepare('UPDATE ingest_tokens SET last_used_at=? WHERE id=? AND revoked_at IS NULL').bind(now, row.id).run();
  return {id: row.id as string, scope: row.workspace_id as string, label: row.label as string};
}

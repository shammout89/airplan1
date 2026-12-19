import {sha256} from './backup-format';

// Lessor portal credentials are machine credentials, like ingest tokens: only the
// SHA-256 of the token is stored, the plaintext is shown once at creation, and
// revocation is immediate because every request resolves the hash against the
// live row.
export const LESSOR_PORTAL_PREFIX = 'lp_';

export function mintLessorPortalToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let raw = '';
  for (const byte of bytes) raw += String.fromCharCode(byte);
  return LESSOR_PORTAL_PREFIX + btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function lessorPortalTokenHash(token: string) {
  return sha256(token);
}

export function lessorPortalTokenRegex() {
  return /^lp_[A-Za-z0-9_-]{43}$/;
}

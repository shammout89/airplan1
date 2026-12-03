import { canonical, sha256 } from './backup-format';

/**
 * P1.3 — record evidence chain.
 *
 * A bundle binds one record revision to the people who prepared, reviewed and
 * approved it, then seals the whole thing with a digest and (when a key is
 * supplied) an HMAC over the canonical JSON. The digest can be recomputed by
 * anyone holding the bundle; the seal needs the installation key. This is a
 * symmetric seal held by the installation, not a public-key signature: it
 * proves the bundle was produced by this installation and was not altered
 * afterwards, and it is verified by `scripts/verify-evidence.mjs`.
 */

type Data = Record<string, unknown>;
type RecordLike = { id: string; kind: string; state?: string; data: Data };

export type EvidenceSignature = { role: 'prepared' | 'reviewed' | 'approved' | 'modified'; actor: string; at?: string };

export type EvidenceBundle = {
  format: 'AeroPlan-evidence-v1';
  id: string;
  kind: string;
  revision: string;
  state: string;
  digest: string;
  snapshot: { id: string; kind: string; state: string; revision: string; data: Data };
  signatures: EvidenceSignature[];
  sealedAt: string;
  seal?: string;
  sealAlgorithm?: 'HMAC-SHA256';
  keyId?: string;
};

const signatureFields: { role: EvidenceSignature['role']; field: string }[] = [
  { role: 'modified', field: 'modifiedBy' },
  { role: 'prepared', field: 'submittedBy' },
  { role: 'reviewed', field: 'reviewedBy' },
  { role: 'approved', field: 'approvedBy' },
];

/** Stable material of a revision: identity, state and the data itself. */
export function revisionMaterial(record: RecordLike) {
  const state = record.state || (typeof record.data.state === 'string' ? record.data.state : '');
  const revision = record.data._revision === undefined ? '' : String(record.data._revision);
  return { id: record.id, kind: record.kind, state, revision, data: record.data };
}

export async function revisionDigest(record: RecordLike) {
  return sha256(canonical(revisionMaterial(record)));
}

export function evidenceSignatures(data: Data | undefined): EvidenceSignature[] {
  const out: EvidenceSignature[] = [];
  for (const { role, field } of signatureFields) {
    const actor = data?.[field];
    if (typeof actor === 'string' && actor) out.push({ role, actor });
  }
  return out;
}

export async function buildEvidenceBundle(record: RecordLike, options: { at?: string } = {}): Promise<EvidenceBundle> {
  const snapshot = revisionMaterial(record);
  return {
    format: 'AeroPlan-evidence-v1',
    id: record.id,
    kind: record.kind,
    revision: snapshot.revision,
    state: snapshot.state,
    digest: await revisionDigest(record),
    snapshot,
    signatures: evidenceSignatures(record.data),
    sealedAt: options.at || new Date().toISOString(),
  };
}

function base64(bytes: Uint8Array) {
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

async function hmac(key: Uint8Array, message: string) {
  const cryptoKey = await crypto.subtle.importKey('raw', key as BufferSource, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return base64(new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, new TextEncoder().encode(message))));
}

function sealMaterial(bundle: EvidenceBundle) {
  return canonical({ format: bundle.format, id: bundle.id, kind: bundle.kind, revision: bundle.revision, state: bundle.state, digest: bundle.digest, snapshot: bundle.snapshot, signatures: bundle.signatures, sealedAt: bundle.sealedAt });
}

/** Seal a bundle with the installation key (32 raw bytes). */
export async function sealEvidence(bundle: EvidenceBundle, key: Uint8Array): Promise<EvidenceBundle> {
  if (key.length !== 32) throw Error('مفتاح الختم يجب أن يكون 32 بايت');
  const seal = await hmac(key, sealMaterial(bundle));
  return { ...bundle, seal, sealAlgorithm: 'HMAC-SHA256', keyId: (await sha256(base64(key))).slice(0, 16) };
}

/** Recompute the digest and, when a key is given, the seal. Returns the reasons it failed. */
export async function verifyEvidenceBundle(bundle: EvidenceBundle, record: RecordLike | null, key?: Uint8Array) {
  const problems: string[] = [];
  if (bundle.format !== 'AeroPlan-evidence-v1') problems.push('صيغة الحزمة غير معروفة');
  // The bundle carries its own snapshot, so a digest mismatch is detectable offline.
  if (bundle.snapshot) {
    const recomputed = await sha256(canonical(bundle.snapshot));
    if (recomputed !== bundle.digest) problems.push('محتوى الحزمة لا يطابق بصمتها: عُدِّلت الحزمة');
  }
  if (record) {
    const digest = await revisionDigest(record);
    if (digest !== bundle.digest) problems.push('بصمة السجل لا تطابق الحزمة: تغيّر السجل بعد إصدار الحزمة');
    const signatures = evidenceSignatures(record.data);
    if (JSON.stringify(signatures) !== JSON.stringify(bundle.signatures)) problems.push('توقيعات الحزمة لا تطابق السجل');
  }
  if (key) {
    if (!bundle.seal) problems.push('الحزمة غير مختومة');
    else {
      const expected = await hmac(key, sealMaterial(bundle));
      if (expected !== bundle.seal) problems.push('الختم لا يطابق المفتاح أو تغيّرت الحزمة');
    }
  }
  return { valid: problems.length === 0, problems };
}

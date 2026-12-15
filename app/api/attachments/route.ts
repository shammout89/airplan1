import {env} from 'cloudflare:workers';
import {access, checkOrigin, failure, requirePermission} from '../../../lib/access';
import {AccessError} from '../../../lib/permissions';
import {attachmentCategoriesFromSetting, attachmentCategoryFileError} from '../../../lib/attachment-categories';
import {readWriteBody} from '../../../lib/payload';

export const dynamic = 'force-dynamic';

async function loadRecord(db: D1Database, scope: string, kind: string, id: string) {
  const row = await db.prepare('SELECT * FROM records WHERE id=? AND owner=? AND kind=?').bind(id, scope, kind).first() as Record<string,unknown> | null;
  if (!row) throw new AccessError('السجل غير موجود', 404);
  return { ...row, data: JSON.parse(String(row.data)) };
}

async function loadCategories(db: D1Database, scope: string, kind: string) {
  const setting = await db.prepare("SELECT data FROM settings_versions WHERE workspace_id=? AND kind='attachment_categories' AND code=? ORDER BY created DESC LIMIT 1").bind(scope, kind).first() as Record<string,unknown> | null;
  let fallback: Record<string,unknown> | null = null;
  if (!setting && kind === 'lease_contract') {
    const s = await db.prepare("SELECT data FROM settings_versions WHERE workspace_id=? AND kind='attachment_categories' AND code='list' ORDER BY created DESC LIMIT 1").bind(scope).first() as Record<string,unknown> | null;
    fallback = s;
  }
  const src = setting || fallback;
  if (!src) return [];
  try { return attachmentCategoriesFromSetting({ data: JSON.parse(String(src.data)) }); } catch { return []; }
}

async function storeFile(env: unknown, buffer: Uint8Array, name: string, type: string, kind: string, recordId: string, index: number) {
  const e = env as Record<string,unknown>;
  if (!e.BUCKET) throw new Error('خدمة تخزين الملفات غير متاحة');
  const bucket = e.BUCKET as R2Bucket;
  const safe = name.replace(/[\r\n/\\\x00]/g, '_').slice(0, 180);
  const storageKey = `${kind}/${recordId}/${index}-${safe}`;
  await bucket.put(storageKey, buffer, { httpMetadata: { contentType: type }, customMetadata: {} });
  return { storageKey, safe };
}

export async function GET(req: Request) {
  try {
    const a = await access();
    const url = new URL(req.url);
    const kind = String(url.searchParams.get('kind') || '');
    const recordId = String(url.searchParams.get('recordId') || '');
    if (!kind || !recordId) throw new AccessError('kind و recordId مطلوبان', 400);
    const rec = await loadRecord(env.DB!, a.scope, kind, recordId);
    return Response.json({ attachments: Array.isArray(rec.data?.attachments) ? rec.data.attachments : [] });
  } catch (e) { return failure(e); }
}

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const a = await access();
    const ct = String(req.headers.get('content-type') || '');
    let action = 'upload';
    let kind = '';
    let recordId = '';
    let categoryId = '';
    let versionId = '';
    let file: File | null = null;
    if (ct.includes('multipart/form-data')) {
      const fd = await req.formData();
      action = String(fd.get('action') || 'upload');
      kind = String(fd.get('kind') || '');
      recordId = String(fd.get('recordId') || '');
      categoryId = String(fd.get('categoryId') || '');
      versionId = String(fd.get('versionId') || '');
      const f = fd.get('file');
      if (f instanceof File) file = f;
    } else {
      const b = await readWriteBody(req) as Record<string,unknown>;
      action = String(b.action || 'upload');
      kind = String(b.kind || '');
      recordId = String(b.recordId || '');
      categoryId = String(b.categoryId || '');
      versionId = String(b.versionId || '');
    }
    if (!kind || !recordId) throw new AccessError('kind و recordId مطلوبان', 400);
    requirePermission(a, kind === 'field' ? 'configure' : kind === 'aircraft' ? 'edit_aircraft' : 'edit_task');
    const rec = await loadRecord(env.DB!, a.scope, kind, recordId);
    const attachments: {versionId?: string; categoryId?: string; [k: string]: unknown}[] = Array.isArray(rec.data?.attachments) ? [...rec.data.attachments] : [];

    if (action === 'remove') {
      if (!versionId) throw new AccessError('versionId مطلوب', 400);
      const next = attachments.filter((x) => x.versionId !== versionId);
      rec.data.attachments = next;
      const now = new Date().toISOString();
      await env.DB!.prepare('UPDATE records SET data=?, updated=? WHERE id=? AND owner=? AND kind=?').bind(JSON.stringify(rec.data), now, recordId, a.scope, kind).run();
      return Response.json({ ok: true, attachments: next });
    }

    if (!file) throw new AccessError('ملف مطلوب', 400);
    const categories = await loadCategories(env.DB!, a.scope, kind);
    const category = categoryId ? categories.find((c: Record<string,unknown>) => c.id === categoryId) : undefined;
    if (categoryId && !category) throw new AccessError('تصنيف غير موجود', 404);

    const name = file.name.replace(/[\r\n/\\\x00]/g, '_').slice(0, 180);
    const ext = name.split('.').pop()?.toLowerCase() || '';
    if (category) {
      const err = attachmentCategoryFileError(category, name, file.size);
      if (err) throw new AccessError(err, 400);
    } else {
      const allowed = ['pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'txt', 'csv', 'zip', 'rar', '7z'];
      if (!allowed.includes(ext)) throw new AccessError('الملفات المدعومة: PDF وDOCX وXLSX وPNG وJPEG', 400);
      if (file.size <= 0 || file.size > 10 * 1024 * 1024) throw new AccessError('حجم الملف يتجاوز 10 ميجابايت أو فارغ', 400);
    }
    const buffer = new Uint8Array(await file.arrayBuffer());
    const mimeMap: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', gif: 'image/gif', bmp: 'image/bmp', tiff: 'image/tiff', txt: 'text/plain', csv: 'text/csv', zip: 'application/zip', rar: 'application/x-rar-compressed', '7z': 'application/x-7z-compressed' };
    const contentType = category ? (mimeMap[ext] || file.type || 'application/octet-stream') : mimeMap[ext];
    if (!contentType) throw new AccessError('نوع ملف غير مدعوم', 400);

    const dg = await crypto.subtle.digest('SHA-256', buffer as BufferSource);
    const digest = [...new Uint8Array(dg)].map(v => v.toString(16).padStart(2, '0')).join('');
    const now = new Date().toISOString();
    const { storageKey } = await storeFile(env, buffer, name, contentType, kind, recordId, attachments.length);
    versionId = crypto.randomUUID();
    try {
      await env.DB!.prepare('INSERT INTO document_versions(id,workspace_id,document_id,revision,storage_key,file_name,content_type,size,digest,note,uploaded_by,published,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(versionId, a.scope, recordId, versionId, storageKey, name, contentType, String(file.size), digest, 'مرفق ' + kind, a.userId, now, now).run();
    } catch (e) {
      await env.BUCKET!.delete(storageKey);
      throw e;
    }

    // cardinality 1: replace existing attachment with same categoryId
    const filtered = categoryId ? attachments.filter((x) => x.categoryId !== categoryId) : attachments;
    const att: Record<string,unknown> = { versionId, name, size: file.size, type: contentType, digest, uploadedAt: now };
    if (category) { att.categoryId = category.id; att.categoryName = category.label; }
    else if (categoryId) { att.categoryId = categoryId; }
    filtered.push(att);

    rec.data.attachments = filtered;
    await env.DB!.prepare('UPDATE records SET data=?, updated=? WHERE id=? AND owner=? AND kind=?').bind(JSON.stringify(rec.data), now, recordId, a.scope, kind).run();
    return Response.json({ ok: true, attachment: att, attachments: filtered });
  } catch (e) { return failure(e); }
}

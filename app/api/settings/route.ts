import {env} from 'cloudflare:workers';

import {access, checkOrigin, failure, requirePermission} from '../../../lib/access';

import {acquireWrite, releaseWrite} from '../../../lib/write-gate';

import {normalizeSetting, saveSetting, settings, reportBase, currentSetting, validateApprovalApprovers} from '../../../lib/settings';

import {AccessError} from '../../../lib/permissions';

import {normalizeField, baseFields} from '../../../lib/flexibility';

import {readJson, settingsWriteSchema} from '../../../lib/payload';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const a = await access();
    const all = await settings(env.DB!, a.scope);
    const history = a.permissions.includes('configure')
      ? (await env.DB!.prepare('SELECT id,kind,code,previous_id,created_by,created FROM settings_versions WHERE workspace_id=? ORDER BY rowid DESC LIMIT 100').bind(a.scope).all()).results
      : [];
    return Response.json({ settings: all.filter((s: Record<string,unknown>) => ['layout','correction_reasons','correction_kinds','correction_document_types','lease_document_types','mel_categories'].includes(String(s.kind)) || a.permissions.includes('configure') || ['report','alert','lessors'].includes(String(s.kind))), history, baseFields, reportBase, canEdit: a.isOwner === true });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    requirePermission(a, 'configure');
    lease = await acquireWrite(a, req);
    const b = await readJson(req, settingsWriteSchema, 65536) as Record<string,unknown>;
    const rows = (await env.DB!.prepare('SELECT * FROM records WHERE owner=?').bind(a.scope).all()).results.map((r: Record<string,unknown>) => ({ ...r, data: JSON.parse(String(r.data)) }));
    const fields = rows.filter((r: Record<string,unknown>) => r.kind === 'field').map((r: Record<string,unknown>) => r.data);

    if (b.kind === 'fieldPreview') {
      const prior = rows.find((r: Record<string,unknown>) => r.id === b.id && r.kind === 'field');
      if (b.id && !prior) throw Error('الحقل غير موجود');
      return Response.json(normalizeField(b.data, prior?.data, fields, rows));
    }
    if (b.kind === 'approval' && b.code === 'task') throw new AccessError('استخدم الإعدادات ← سياسة الاعتماد لإدارة مسار المهام');

    const priorKind = String(b.kind) === 'attachment_categories' ? String(b.code || '') : (['correction_reasons', 'correction_kinds', 'certificate_types', 'issuing_authorities', 'places_of_issue', 'lessors', 'lease_document_types', 'mel_categories'].includes(String(b.kind)) ? 'list' : null);
    const data = normalizeSetting(String(b.kind), String(b.code || ''), b.data, fields, priorKind ? await currentSetting(env.DB!, a.scope, String(b.kind), priorKind) : undefined);
    if (b.kind === 'approval') await validateApprovalApprovers(env.DB!, a.scope, data.approvers || []);
    if (b.kind === 'approval' && b.code === 'program') {
      const prior = await currentSetting(env.DB!, a.scope, 'approval', 'program');
      const priorMode = prior?.data?.mode || 'three_person';
      if (data.mode !== priorMode && !a.isOwner) throw new AccessError('تغيير مسار اعتماد برامج الصيانة متاح لمالك النظام فقط');
    }
    if (b.preview) return Response.json({ data, appliesToNextSubmission: b.kind === 'approval', priorVersionsPreserved: true });

    const saved = await saveSetting(env.DB!, a, String(b.kind), String(b.code || ''), data, (b.previousId as string) ?? undefined);

    if (b.kind === 'approval' && Array.isArray(data.approvers) && data.approvers.length) {
      try {
        const now = new Date().toISOString();
        const code = 'approval-policy:' + b.code + ':' + saved.id;
        const incidentId = crypto.randomUUID();
        const cycle = crypto.randomUUID();
        await env.DB!.prepare("INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)")
          .bind(incidentId, a.scope, 'alert_incident', code, 'open', JSON.stringify({ title: 'تم تحديث سياسة الاعتماد: ' + b.code, target: b.code, entity: 'approval_policy', targetId: saved.id, roles: ['admin'], severity: 'info', openedAt: now, lastSeenAt: now, cycle }), crypto.randomUUID(), a.email, now, now)
          .run();
        const members = (await env.DB!.prepare("SELECT user_id,email FROM members WHERE workspace_id=? AND state='active'").bind(a.scope).all()).results as {user_id: string; email: string}[];
        for (const uid of data.approvers) {
          const m = members.find((x) => x.user_id === uid);
          if (!m || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m.email)) continue;
          const jobCode = 'approval-job:' + saved.id + ':' + uid;
          await env.DB!.prepare("INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)")
            .bind(crypto.randomUUID(), a.scope, 'notification_job', jobCode, 'queued', JSON.stringify({ incidentId, cycle, recipientId: uid, to: m.email, title: 'تم تحديث سياسة الاعتماد: ' + b.code, target: b.code, entity: 'approval_policy', targetId: saved.id, severity: 'info', escalated: false, slot: 0, attempts: 0, nextAttemptAt: now, messageId: '<' + jobCode + '@aeroplan.invalid>', createdAt: now }), crypto.randomUUID(), 'system:notifications', now, now)
            .run();
        }
      } catch { }
    }

    return Response.json(saved);
  } catch (e) {
    return failure(e);
  } finally {
    await releaseWrite(lease);
  }
}

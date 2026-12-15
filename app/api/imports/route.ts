import { currentTaskPolicy, prepareTaskApproval, taskPolicyHeadGuard, taskEventWrites, taskActorGuard } from '../../../lib/task-approval-store';
import { aircraftReferences } from '../../../lib/aircraft-references';
import { env } from 'cloudflare:workers';
import { access, checkOrigin, failure, requirePermission, requireAircraftInScope, requireAircraftIdInScope } from '../../../lib/access';
import { AccessError } from '../../../lib/permissions';
import { acquireWrite, releaseWrite } from '../../../lib/write-gate';
import { prepareImport } from '../../../lib/importing';
import { sha256, canonical } from '../../../lib/backup-format';
import { readWriteBody } from '../../../lib/payload';

export const dynamic = 'force-dynamic';

const kindPermission: Record<string, string> = {
  aircraft: 'edit_aircraft',
  task: 'edit_task',
  stock: 'manage_inventory',
  component: 'edit_planning',
  directive: 'manage_technical',
};

async function context(db: D1Database, scope: string) {
  const records = (await db.prepare('SELECT * FROM records WHERE owner=? ORDER BY id').bind(scope).all()).results;
  const stock = (
    await db.prepare("SELECT id,code,data FROM extension_items WHERE workspace_id=? AND kind='stock' ORDER BY id").bind(scope).all()
  ).results;
  const planning = (
    await db
      .prepare("SELECT id,code,data FROM planning_items WHERE workspace_id=? AND kind='component' ORDER BY id")
      .bind(scope)
      .all()
  ).results;
  const directives = (
    await db
      .prepare("SELECT id,code,data FROM extension_items WHERE workspace_id=? AND kind='ad_directive' ORDER BY id")
      .bind(scope)
      .all()
  ).results;
  const catalog = await aircraftReferences(db, scope);
  return {
    catalog,
    sqlCatalog: JSON.stringify(catalog.map((r: Record<string,unknown>) => r.id + ':' + r.etag).sort()),
    fingerprint: await sha256(
      canonical({
        records,
        stock,
        planning: planning.map((r: Record<string,unknown>) => r.id + ':' + r.code),
        directives: directives.map((r: Record<string,unknown>) => r.id + ':' + r.code),
        catalog,
      }),
    ),
    records: records.map((r: Record<string,unknown>) => ({ ...r, data: JSON.parse(String(r.data)) })),
    stock,
    planning: planning.map((r: Record<string,unknown>) => ({ ...r, data: JSON.parse(String(r.data)) })),
    directives: directives.map((r: Record<string,unknown>) => ({ ...r, data: JSON.parse(String(r.data)) })),
    sqlRecords: JSON.stringify(records.map((r: Record<string,unknown>) => r.id + ':' + r.data)),
    sqlStock: JSON.stringify(stock.map((r: Record<string,unknown>) => r.id + ':' + r.code + ':' + r.data)),
    sqlPlanning: JSON.stringify(planning.map((r: Record<string,unknown>) => r.id + ':' + r.code)),
    sqlDirectives: JSON.stringify(directives.map((r: Record<string,unknown>) => r.id + ':' + r.code)),
  };
}

export async function GET() {
  try {
    const a = await access();
    requirePermission(a, 'import_data');
    const rows = await env
      .DB!.prepare('SELECT id,kind,state,created_by,created,updated,data FROM import_batches WHERE workspace_id=? ORDER BY created DESC LIMIT 30')
      .bind(a.scope)
      .all();
    return Response.json({ batches: rows.results.map((r: Record<string,unknown>) => ({ ...r, data: JSON.parse(String(r.data)) })) });
  } catch (e) {
    return failure(e);
  }
}

export async function POST(req: Request) {
  let lease: string | null = null;
  try {
    checkOrigin(req);
    const a = await access();
    const db = env.DB!;
    requirePermission(a, 'import_data');
    lease = await acquireWrite(a, req);
    const b = await readWriteBody(req) as Record<string,unknown>;
    if (JSON.stringify(b).length > 500000) throw Error('الملف أكبر من المسموح');
    const now = new Date().toISOString();

    if (String(b.action) === 'preview') {
      requirePermission(a, kindPermission[String(b.kind)] || 'import_data');
      const ctx = await context(db, a.scope);
      const report = prepareImport(String(b.kind), (b.rows as Record<string,unknown>[]) || [], ctx.records as { kind: string; id: string; code?: string; data: Record<string,unknown> }[], ctx.stock as { code: string }[], ctx.catalog as Record<string,unknown>[], {
        planning: ctx.planning,
        directives: ctx.directives,
      });
      for (const row of report.prepared) {
        if (row.op !== 'create') continue;
        if (String(b.kind) === 'aircraft') requireAircraftInScope(a, { id: '__new__', model: String(row.data.model ?? ''), type: String(row.data.type ?? '') });
        else if (String(b.kind) === 'task') await requireAircraftIdInScope(a, String(row.data.aircraftId ?? ''));
      }
      const id = crypto.randomUUID();
      const data = {
        ...report,
        sourceName: String(b.sourceName || 'Excel').slice(0, 180),
        sourceDigest: String(b.sourceDigest || '').slice(0, 64),
        fingerprint: ctx.fingerprint,
        rawRows: b.rows,
      };
      await db
        .prepare("INSERT INTO import_batches(id,workspace_id,kind,state,data,etag,created_by,created,updated) VALUES(?,?,?,'previewed',?,?,?,?,?)")
        .bind(id, a.scope, String(b.kind), JSON.stringify(data), crypto.randomUUID(), a.email, now, now)
        .run();
      return Response.json({ id, ...report });
    }

    if (String(b.action) !== 'commit') throw Error('إجراء غير معروف');
    const batch = await db.prepare('SELECT * FROM import_batches WHERE id=? AND workspace_id=?').bind(b.id, a.scope).first() as Record<string,unknown> | null;
    if (!batch) throw new AccessError('دفعة الاستيراد غير موجودة', 404);
    if (String(batch.state) === 'applied') return Response.json({ ok: true, alreadyApplied: true });
    if (String(batch.state) !== 'previewed') throw Error('الدفعة غير قابلة للتطبيق');
    requirePermission(a, kindPermission[String(batch.kind)] || 'import_data');

    const saved = JSON.parse(String(batch.data));
    const ctx = await context(db, a.scope);
    if (ctx.fingerprint !== saved.fingerprint) {
      throw new AccessError('تغيرت البيانات في المصدر منذ المعاينة. أعد تشغيل المعاينة', 409);
    }
    const report = prepareImport(String(batch.kind), (saved.rawRows || []) as Record<string,unknown>[], ctx.records as { kind: string; id: string; code?: string; data: Record<string,unknown> }[], ctx.stock as { code: string }[], ctx.catalog as Record<string,unknown>[], {
      planning: ctx.planning,
      directives: ctx.directives,
    });
    if (!report.valid) throw Error('الملف يحتوي صفوفًا غير صالحة بعد إعادة التحقق');
    if (JSON.stringify(report.summary) !== JSON.stringify(saved.summary)) throw Error('تغيّر تصنيف الصفوف منذ المعاينة');

    const token = crypto.randomUUID();
    const guard =
      "EXISTS(SELECT 1 FROM import_batches WHERE id=? AND workspace_id=? AND etag=? AND state='applied')";
    const args = [batch.id, a.scope, token];
    const selectedPolicy = batch.kind === 'task' ? await currentTaskPolicy(db, a.scope) : null;
    const head = taskPolicyHeadGuard(a.scope, selectedPolicy?.id || null);
    const actor = taskActorGuard(a);

    const writes = [
      db
        .prepare(
          "UPDATE import_batches SET state='applied',etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=? AND state='previewed'" +
            " AND (SELECT json_group_array(id || ':' || data) FROM (SELECT id,data FROM records WHERE owner=? ORDER BY id))=?" +
            " AND (SELECT json_group_array(id || ':' || code || ':' || data) FROM (SELECT id,code,data FROM extension_items WHERE workspace_id=? AND kind='stock' ORDER BY id))=?" +
            " AND (SELECT json_group_array(id || ':' || etag) FROM (SELECT id,etag FROM extension_items WHERE workspace_id=? AND kind='aircraft_reference' ORDER BY id))=?" +
            " AND (SELECT json_group_array(id || ':' || code) FROM (SELECT id,code FROM planning_items WHERE workspace_id=? AND kind='component' ORDER BY id))=?" +
            " AND (SELECT json_group_array(id || ':' || code) FROM (SELECT id,code FROM extension_items WHERE workspace_id=? AND kind='ad_directive' ORDER BY id))=?" +
            head.sql +
            actor.sql,
        )
        .bind(
          token,
          now,
          batch.id,
          a.scope,
          batch.etag,
          a.scope,
          ctx.sqlRecords,
          a.scope,
          ctx.sqlStock,
          a.scope,
          ctx.sqlCatalog,
          a.scope,
          ctx.sqlPlanning,
          a.scope,
          ctx.sqlDirectives,
          ...head.args,
          ...actor.args,
        ),
    ];

    for (const [index, fresh] of report.prepared.entries()) {
      if (fresh.op === 'skip') continue;
      const id = saved.prepared[index].id;
      if (fresh.op === 'update') {
        const current = ctx.records.find((r: Record<string,unknown>) => r.id === id);
        if (!current) throw new AccessError('السجل المراد تحديثه غير موجود', 409);
        await requireAircraftIdInScope(a, id);
        const merged: Record<string,unknown> = { ...(current.data as Record<string,unknown>) };
        for (const change of fresh.changes) merged[change.field] = fresh.data[change.field];
        merged._revision = crypto.randomUUID();
        merged.importBatchId = batch.id;
        writes.push(
          db
            .prepare('UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND ' + guard)
            .bind(JSON.stringify(merged), now, id, a.scope, ...args),
        );
        continue;
      }
      const base = { ...fresh.data, importBatchId: batch.id, _revision: crypto.randomUUID() };
      if (batch.kind === 'task') {
        const prepared = await prepareTaskApproval(
          db,
          a,
          id,
          { ...base, modifiedBy: a.userId, submittedBy: null, reviewedBy: null, approvedBy: null },
          null,
          selectedPolicy,
        );
        writes.push(
          db.prepare('INSERT INTO records(id,owner,kind,data,updated) SELECT ?,?,?,?,? WHERE ' + guard).bind(
            id,
            a.scope,
            'task',
            JSON.stringify(prepared.data),
            now,
            ...args,
          ),
        );
        writes.push(...taskEventWrites(db, a, id, JSON.stringify(prepared.data), prepared.data, 'prepared', { importBatchId: batch.id }));
      } else if (batch.kind === 'aircraft') {
        writes.push(
          db.prepare('INSERT INTO records(id,owner,kind,data,updated) SELECT ?,?,?,?,? WHERE ' + guard).bind(
            id,
            a.scope,
            'aircraft',
            JSON.stringify(base),
            now,
            ...args,
          ),
        );
      } else if (batch.kind === 'stock') {
        writes.push(
          db
            .prepare(
              "INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,'stock',?,'active',?,?,?,?,? WHERE " +
                guard,
            )
            .bind(id, a.scope, fresh.code, JSON.stringify(base), crypto.randomUUID(), a.userId, now, now, ...args),
        );
      } else if (batch.kind === 'component') {
        writes.push(
          db
            .prepare(
              "INSERT INTO planning_items(id,workspace_id,kind,code,state,data,etag,modified_by,submitted_by,reviewed_by,approved_by,created,updated) SELECT ?,?,'component',?,'approved',?,?,?,?,?,?,?,? WHERE " +
                guard,
            )
            .bind(id, a.scope, fresh.code, JSON.stringify(base), crypto.randomUUID(), a.userId, a.userId, a.userId, a.userId, now, now, ...args),
        );
      } else {
        writes.push(
          db
            .prepare(
              "INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) SELECT ?,?,'ad_directive',?,?,?,?,?,?,? WHERE " +
                guard,
            )
            .bind(id, a.scope, fresh.code, fresh.data.state || 'active', JSON.stringify(base), crypto.randomUUID(), a.userId, now, now, ...args),
        );
      }
    }
    const created = report.summary.create;
    const updated = report.summary.update;
    writes.push(
      db
        .prepare('INSERT INTO audit(id,owner,action,created) SELECT ?,?,?,? WHERE ' + guard)
        .bind(crypto.randomUUID(), a.scope, `${a.email} — استيراد ${batch.kind}: ${created} جديد / ${updated} تحديث / ${report.summary.skip} متخطى / ${batch.id}`, now, ...args),
    );
    const result = await db.batch(writes);
    if (!result[0].meta.changes) throw new AccessError('سجل الدفعة غير متاح: أعد المعاينة', 409);
    return Response.json({ ok: true, count: created + updated, created, updated, skipped: report.summary.skip });
  } catch (e) {
    return failure(e);
  } finally {
    await releaseWrite(lease);
  }
}

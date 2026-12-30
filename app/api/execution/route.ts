import {prepareTaskApproval,taskPolicyHeadGuard,taskEventWrites,taskActorGuard,currentTaskPolicy} from '../../../lib/task-approval-store';
import {programDefinition} from '../../../lib/program-store';
import {initializeSchedule, nextOccurrence} from '../../../lib/scheduling';
import {taskLimits} from '../../../lib/task-validation';
import {executionRecord} from '../../../lib/execution-record';
import { pinScheduleEvidence } from '../../../lib/schedule-evidence';
import { requireAircraftReady } from '../../../lib/aircraft';
import { routePolicy, policyWrites } from '../../../lib/approval-policy';
import { acquireWrite, releaseWrite } from '../../../lib/write-gate';
import { env } from 'cloudflare:workers';
import { access, checkOrigin, failure, requirePermission, requireAircraftInScope, requireAircraftIdInScope, scopedAircraftSet } from '../../../lib/access';
import { AccessError, workflowTransition } from '../../../lib/permissions';
import {serviceBaseline} from '../../../lib/recurrence';
import { applies, programToday } from '../../../lib/program';
import {readWriteBody} from '../../../lib/payload';
export const dynamic = 'force-dynamic';
export async function GET(req?: Request) {
    try {
        const a = await access(), db = env.DB!, url = new URL(req?.url || 'https://local/api/execution'), taskId = url.searchParams.get('taskId');
        let chain: Record<string, unknown> | null = null, taskIds: string[] = [];
        if (taskId) {
            const selected = await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='task'").bind(taskId, a.scope).first() as Record<string, unknown> | null;
            if (!selected)
                throw new AccessError('المهمة غير موجودة', 404);
            const task = JSON.parse(String(selected.data)) as Record<string, unknown>;
            await requireAircraftIdInScope(a, String(task.aircraftId));
            const root = (task.schedule as Record<string, unknown>)?.rootTaskId || selected.id, offset = Math.max(0, Math.min(1000000, Math.floor(Number(url.searchParams.get('offset')) || 0))), where = "owner=? AND kind='task' AND (id=? OR json_extract(data,'$.schedule.rootTaskId')=?)", args = [a.scope, root, root], count = await db.prepare('SELECT COUNT(*) total FROM records WHERE ' + where).bind(...args).first() as Record<string, unknown>, rows = await db.prepare("SELECT * FROM records WHERE " + where + " ORDER BY CAST(json_extract(data,'$.schedule.sequence') AS INTEGER) DESC,id LIMIT 50 OFFSET ?").bind(...args, offset).all();
            chain = { records: (rows.results as Record<string, unknown>[]).map((r: Record<string, unknown>) => ({ ...r, data: JSON.parse(String(r.data)) as Record<string, unknown> })), total: Number(count.total), limit: 50, offset };
            taskIds = (chain.records as Record<string, unknown>[]).map((r: Record<string, unknown>) => String(r.id));
        }
        const allowedPlanes = !taskId ? await scopedAircraftSet(a) : null;
        let scopedTaskIds: Set<string> | null = null;
        if (allowedPlanes) {
            const taskRows = await db.prepare("SELECT id, json_extract(data,'$.aircraftId') aircraftId FROM records WHERE owner=? AND kind='task'").bind(a.scope).all();
            scopedTaskIds = new Set((taskRows.results || []).filter((t: Record<string, unknown>) => allowedPlanes.has(String(t.aircraftId))).map((t: Record<string, unknown>) => String(t.id)));
        }
        const filter = taskId ? ' AND task_id IN (' + (taskIds.length ? taskIds.map(() => '?').join(',') : 'NULL') + ')' : '', result = await db.prepare('SELECT * FROM accomplishments WHERE workspace_id=?' + filter + ' ORDER BY updated DESC').bind(a.scope, ...taskIds).all(), overrides = await db.prepare("SELECT * FROM effective_values WHERE workspace_id=? AND kind='completion'").bind(a.scope).all();
        const filteredAccomplishments = scopedTaskIds ? (result.results as Record<string, unknown>[]).filter((r: Record<string, unknown>) => scopedTaskIds!.has(String(r.task_id))) : (result.results as Record<string, unknown>[]);
        return Response.json({ chain, accomplishments: (filteredAccomplishments as Record<string, unknown>[]).map((r: Record<string, unknown>) => { const original = JSON.parse(String(r.data)) as Record<string, unknown>, o = (overrides.results as Record<string, unknown>[]).find((v: Record<string, unknown>) => v.target_id === r.id) as Record<string, unknown> | undefined; return { ...r, originalData: original, data: o ? { ...original, ...(JSON.parse(String(o.data)) as Record<string, unknown>) } : original, correctionId: o?.version || null }; }) });
    }
    catch (e) {
        return failure(e);
    }
}
export async function POST(req: Request) {
    let lease: string | null = null;
    try {
        checkOrigin(req);
        const a = await access(), db = env.DB!;
        lease = await acquireWrite(a, req);
        const body = await readWriteBody(req) as Record<string, unknown>;
        const pendingPolicy = await routePolicy(env.DB!, a, 'execution', body);
        if (JSON.stringify(body).length > 16000)
            throw Error('حجم بيانات التنفيذ كبير');
        const task = await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='task'").bind(String(body.taskId), a.scope).first() as Record<string, unknown> | null;
        if (!task)
            throw new AccessError('المهمة غير موجودة', 404);
        const t = JSON.parse(String(task.data)) as Record<string, unknown>;Object.defineProperty(t,'_taskId',{value:task.id});
        taskLimits(t);if(t.continuationUntil&&t.continuationUntil<new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Amman'}))throw Error('انتهت مهلة الاستمرار بالإصدار السابق؛ اعتمد خطة انتقال محدثة');
        if (['closed','withdrawn'].includes(String(t.status)))
            throw new AccessError('تم إغلاق هذه المرة بالفعل', 409);
        const plane = await db.prepare("SELECT * FROM records WHERE id=? AND owner=? AND kind='aircraft'").bind(String(t.aircraftId), a.scope).first() as Record<string, unknown> | null;
        if (!plane)
            throw Error('الطائرة غير موجودة');
        const aircraft = JSON.parse(String(plane.data)) as Record<string, unknown>;
        requireAircraftInScope(a, { id: String(plane.id), ...aircraft } as never);
        if (body.action !== 'return')
            requireAircraftReady(aircraft);
        const program = t.programRevisionId ? await db.prepare('SELECT * FROM program_revisions WHERE id=? AND workspace_id=?').bind(String(t.programRevisionId), a.scope).first() as Record<string, unknown> | null : null;
        if ((t.schedule||t.programRevisionId) && (!program || !['approved', 'superseded'].includes(String(program.state))))
            throw Error('يلزم برنامج معتمد لهذه المهمة');
        const p = program ? JSON.parse(String(program.data)) as Record<string, unknown> : null, definition = program ? await programDefinition(db, a.scope, program, String(t.programTaskCode)) : null;
        if (p&&(!definition || !applies(p as never, definition, String(t.aircraftId)) || String(p.effectiveDate) > programToday()))
            throw Error('تعريف المهمة غير منطبق أو غير ساري');
        if ((t.schedule as Record<string,unknown>)?.policy && body.action !== 'return') {
            await pinScheduleEvidence(db, env.BUCKET!, a.scope, { tasks: [definition] }, true);
            if (JSON.stringify((t.schedule as Record<string,unknown>).policy) !== JSON.stringify(definition.schedulePolicy) || JSON.stringify((t.schedule as Record<string,unknown>).policyEvidence) !== JSON.stringify(definition.scheduleEvidence))
                throw Error('سياسة المهمة لا تطابق إصدار البرنامج المثبت');
        }
        const now = new Date().toISOString(), token = crypto.randomUUID();
        const touchedPlane = JSON.stringify({ ...aircraft, _revision: token });
        const touch = (id: string, table = 'accomplishments', proof = token) => db.prepare(`UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND EXISTS(SELECT 1 FROM ${table} WHERE id=? AND ${table === 'records' ? 'data' : 'etag'}=?)`).bind(touchedPlane, now, plane.id, a.scope, id, proof);
        const audit = (action: string, table: string, id: string) => db.prepare(`INSERT INTO audit (id,owner,action,created) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM ${table} WHERE id=? AND ${table === 'records' ? 'owner' : 'workspace_id'}=? AND ${table === 'records' ? 'data' : 'etag'}=?)`).bind(crypto.randomUUID(), a.scope, `${a.email} — ${action}: ${t.name}`, now, id, a.scope, table === 'records' ? JSON.stringify(nextData) : token);
        let nextData: Record<string, unknown> | undefined;
        if (body.action === 'initialize') {
            requirePermission(a, 'edit_task');
            if(!program||!definition)throw Error('اربط المهمة ببرنامج معتمد لتهيئة التكرار');
            if (t.schedule)
                throw new AccessError('المهمة مهيأة بالفعل', 409);
            if (program.state !== 'approved')
                throw Error('اختر الإصدار الحالي قبل تهيئة الاستحقاق');
            if (body.taskRevision !== t._revision)
                throw new AccessError('تغيرت المهمة. حدّث الصفحة', 409);
            await pinScheduleEvidence(db, env.BUCKET!, a.scope, { tasks: [definition] }, true);
            const baseline = serviceBaseline(aircraft), initialized = initializeSchedule(definition, baseline, String(task.id)), limits = initialized.limits;
            nextData = { ...t, ...limits, reviewState: 'draft', modifiedBy: a.userId, submittedBy: null, reviewedBy: null, approvedBy: null, _revision: token, schedule: { ...initialized.schedule, policyEvidence: definition.scheduleEvidence || [], initializedBy: a.userId, initializedAt: now } };
            const prepared=await prepareTaskApproval(db,a,String(task.id),nextData,t);nextData={...prepared.data,_revision:token};const head=taskPolicyHeadGuard(a.scope,prepared.policyHead),actor=taskActorGuard(a);
            const result = await db.batch([db.prepare('UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND data=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND data=?) AND EXISTS(SELECT 1 FROM program_revisions WHERE id=? AND etag=?)'+head.sql+actor.sql).bind(JSON.stringify(nextData), now, String(task.id), a.scope, task.data, String(plane.id), plane.data, String(program.id), String(program.etag),...head.args,...actor.args),...taskEventWrites(db,a,String(task.id),JSON.stringify(nextData),nextData,'prepared',prepared.archived?{previousApproval:prepared.archived}:{}), touch(String(task.id), 'records', JSON.stringify(nextData)), audit('تهيئة الاستحقاق الأول', 'records', String(task.id))]);
            if (!result[0].meta.changes)
                throw new AccessError('تغيرت البيانات أثناء التهيئة', 409);
            return Response.json({ ok: true });
        }
        if (t.programRevisionId&&(!(t.schedule) || (t.schedule as Record<string,unknown>).mode !== 'automatic'))
            throw Error('هيئ الاستحقاق الآلي أولًا');
        const existing = await db.prepare('SELECT * FROM accomplishments WHERE workspace_id=? AND task_id=?').bind(a.scope, String(task.id)).first() as Record<string, unknown> | null;
        if (body.action === 'save') {
            requirePermission(a, 'record_execution');
            if (existing && existing.state !== 'draft')
                throw new AccessError('سجل التنفيذ مقفل للمراجعة أو معتمد');
            if (existing && body.etag !== existing.etag)
                throw new AccessError('تغير سجل التنفيذ', 409);
            const data = await executionRecord(db,env.BUCKET!,a.scope,body.data as Record<string,unknown>,aircraft,t), id = String(existing?.id || crypto.randomUUID());
            const guard = ' AND EXISTS(SELECT 1 FROM records WHERE id=? AND owner=? AND data=?) AND EXISTS(SELECT 1 FROM records WHERE id=? AND data=?)';
            const write = existing ? db.prepare("UPDATE accomplishments SET data=?,etag=?,modified_by=?,updated=? WHERE id=? AND workspace_id=? AND etag=? AND state='draft'" + guard).bind(JSON.stringify(data), token, a.userId, now, id, a.scope, existing.etag, task.id, a.scope, task.data, plane.id, plane.data) : db.prepare("INSERT INTO accomplishments(id,workspace_id,task_id,state,data,etag,modified_by,created,updated) SELECT ?,?,?,'draft',?,?,?,?,? WHERE 1=1" + guard).bind(id, a.scope, task.id, JSON.stringify(data), token, a.userId, now, now, task.id, a.scope, task.data, plane.id, plane.data);
            const result = await db.batch([write, touch(id), audit('حفظ تنفيذ', 'accomplishments', id)]);
            if (!result[0].meta.changes)
                throw new AccessError('تغيرت البيانات أثناء الحفظ', 409);
            return Response.json({ ok: true });
        }
        if (!existing)
            throw new AccessError('سجل التنفيذ غير موجود', 404);
        if (body.etag !== existing.etag)
            throw new AccessError('تغير سجل التنفيذ. حدّث الصفحة', 409);
        let state: string, submitted = existing.submitted_by, reviewed = existing.reviewed_by, approved = existing.approved_by;
        const completion = body.action==='return' ? JSON.parse(String(existing.data)) as Record<string, unknown> : await executionRecord(db, env.BUCKET!, a.scope, JSON.parse(String(existing.data)) as Record<string, unknown>, aircraft, t, true);
        if (body.action === 'return') {
            requirePermission(a, 'record_execution');
            if (!['submitted', 'reviewed'].includes(String(existing.state)))
                throw new AccessError('لا يمكن إعادة السجل إلى المسودة', 409);
            state = 'draft';
            submitted = null;
            reviewed = null;
            approved = null;
        }
        else {
            if (!['submit', 'review', 'approve'].includes(String(body.action)))
                throw Error('إجراء غير صالح');
            if (t.reviewState !== 'approved')
                throw new AccessError('يجب اعتماد تخطيط المهمة قبل إرسال تنفيذها', 409);
            const next = workflowTransition({ reviewState: String(existing.state), modifiedBy: String(existing.modified_by), submittedBy: existing.submitted_by as string | null, reviewedBy: existing.reviewed_by as string | null }, String(body.action), a.userId, a.role, pendingPolicy?.policy?.mode, pendingPolicy?.policy?.approvers as string[] | undefined);
            state = String(next.reviewState ?? '');
            submitted = (next.submittedBy as string) ?? submitted;
            reviewed = (next.reviewedBy as string) ?? reviewed;
            approved = (next.approvedBy as string) ?? approved;
        }
        const resultData: Record<string, unknown> = { ...completion };
        let nextId: string | null = null, nextTask: Record<string, unknown> | null = null;
        if (state === 'approved') {
            if (program?.state === 'superseded') {
                const ref = String(body.continuationReference || t.programTransitionReference || '').trim();
                if (body.acknowledgeSuperseded !== true || !ref || ref.length > 300)
                    throw Error('راجع استمرار تطبيق الإصدار السابق وأدخل مرجع القرار قبل الاعتماد');
                resultData.continuationReference = ref;
                resultData.continuedSupersededProgram = true;
            }
            const nextOccurrenceResult = t.schedule?nextOccurrence(t, completion):null, nextLimits = nextOccurrenceResult?.limits;
            if (nextLimits) {
                nextId = crypto.randomUUID();
                const rawNextTask: Record<string, unknown> = { ...t, workCardId:null, ...nextLimits, status: 'open', reviewState: 'draft', modifiedBy: a.userId, submittedBy: null, reviewedBy: null, approvedBy: null, _revision: crypto.randomUUID(), schedule: { ...nextOccurrenceResult!.schedule, previousTaskId: task.id, generatedFromCompletion: existing.id, generatedAt: now } };
                delete rawNextTask.taskApproval;
                rawNextTask.planningApprovalOrigin = {type:'approved_completion',id:String(existing.id),previousTaskId:String(task.id)};
                delete rawNextTask.completionId;
                delete rawNextTask.nextTaskId;
                delete rawNextTask.authorizedVariation;
                const selectedPolicy = await currentTaskPolicy(db, a.scope);
                const prepared = await prepareTaskApproval(db, a, nextId, rawNextTask, null, selectedPolicy);
                nextTask = prepared.data;
            }
            resultData.nextCalculation = nextOccurrenceResult?.schedule.calculation || null;
            resultData.scheduleSnapshot = t.schedule||null;
            resultData.variationSnapshot = t.authorizedVariation || null;
            resultData.nextTaskId = nextId;
            resultData.taskSnapshot = { name: t.name, aircraftId: t.aircraftId, programSnapshot: t.programSnapshot||null, due: { hours: t.hours, cycles: t.cycles, date: t.date }, sequence: (t.schedule as Record<string, unknown>)?.sequence||null } as Record<string, unknown>;
            nextData = { ...t, status: 'closed', completionId: existing.id, nextTaskId: nextId, _revision: token, closedBy: a.userId, closedAt: now };
        }
        const programGuard=program?' AND EXISTS(SELECT 1 FROM program_revisions WHERE id=? AND etag=?)':'',programArgs=program?[String(program.id),String(program.etag)]:[];
        const statements = [db.prepare('UPDATE accomplishments SET state=?,data=?,submitted_by=?,reviewed_by=?,approved_by=?,etag=?,updated=? WHERE id=? AND workspace_id=? AND etag=? AND EXISTS(SELECT 1 FROM records WHERE id=? AND owner=? AND data=?) AND EXISTS(SELECT 1 FROM records WHERE id=? AND data=?)'+programGuard).bind(state, JSON.stringify(resultData), submitted, reviewed, approved, token, now, String(existing.id), a.scope, String(existing.etag), String(task.id), a.scope, task.data, String(plane.id), plane.data,...programArgs)];
        statements.push(...policyWrites(db, a, pendingPolicy, String(existing.id), token), touch(String(existing.id)));
        if (state === 'approved') {
            statements.push(db.prepare('UPDATE records SET data=?,updated=? WHERE id=? AND owner=? AND data=? AND EXISTS(SELECT 1 FROM accomplishments WHERE id=? AND etag=?)').bind(JSON.stringify(nextData), now, String(task.id), a.scope, task.data, String(existing.id), token));
            if (nextTask)
                statements.push(db.prepare("INSERT INTO records(id,owner,kind,data,updated) SELECT ?,?,'task',?,? WHERE EXISTS(SELECT 1 FROM accomplishments WHERE id=? AND etag=?)").bind(nextId, a.scope, JSON.stringify(nextTask), now, existing.id, token));
        }
        statements.push(audit('تنفيذ / ' + body.action, 'accomplishments', String(existing.id)));
        const result = await db.batch(statements);
        if (!result[0].meta.changes)
            throw new AccessError('تغيرت البيانات أثناء الاعتماد أو المراجعة', 409);
        return Response.json({ ok: true, nextTaskId: nextId });
    }
    catch (e) {
        return failure(e);
    }
    finally {
        await releaseWrite(lease);
    }
}

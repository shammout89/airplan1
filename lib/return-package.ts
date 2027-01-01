import { canonical, sha256 } from './backup-format';
import { adEffectivity, complianceForecast } from './fleet-compliance';
import { componentLife } from './planning';
import { componentStatus } from './component-status';
import { leaseAccrual } from './lease';
import type { LeaseSettlementRecord } from './lease';

// P2.2 — return-to-lessor package. One attestable file that gathers the aircraft's
// AD compliance, installed-component life status, maintenance-reserve accrual and
// published evidence. Everything is derived from records already stored in the
// workspace; nothing here writes counters, flights or contracts.
export const returnPackageFormat = 'AeroPlan-return-package-v1' as const;

export type ReturnPackageItem = { id: string; state: string; summary: string; via?: string; viaLabel?: string };

// Human-readable chain labels stored in the exported file (section labels are Arabic too).
export const evidenceChainLabels: Record<string, string> = {
  direct: 'رابط مباشر',
  task: 'مهمة',
  execution: 'سجل تنفيذ',
  work_card: 'بطاقة عمل',
  package: 'حزمة عمل',
  program: 'إصدار برنامج',
  assembly: 'تجميعة',
  deferral: 'تأجيل / إصلاح',
  ad_citation: 'استشهاد امتثال AD',
};
export type ReturnPackageSection = { kind: string; label: string; count: number; items: ReturnPackageItem[] };

export type ReturnPackageTotals = {
  adApplicable: number;
  adCompliant: number;
  adOverdue: number;
  adDueSoon: number;
  adPending: number;
  components: number;
  componentsExpired: number;
  componentsCritical: number;
  reserveAccrued: number | null;
  reserveProjectedAtRedelivery: number | null;
  reserveOutstanding: number | null;
  evidencePublished: number;
};

export type ReturnPackageReadinessCheck = { key: string; ok: boolean; detail: string };
export type ReturnPackageReadiness = { ready: boolean; blockers: string[]; checks: ReturnPackageReadinessCheck[] };
export type ReturnPackagePayload = {
  format: typeof returnPackageFormat;
  aircraftId: string;
  aircraftName: string;
  generatedAt: string;
  leaseContractId: string | null;
  sections: ReturnPackageSection[];
  totals: ReturnPackageTotals;
  readiness: ReturnPackageReadiness;
  assumptions: string[];
};

export type ReturnPackageSignature = { signer: string; signedAt: string; keyId: string; value: string };
export type ReturnPackage = ReturnPackagePayload & { digest: string; signature?: ReturnPackageSignature };

function str(v: unknown): string { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }
function num(v: unknown): number | null { const n = Number(v); return Number.isFinite(n) ? n : null; }

function section(kind: string, label: string, items: ReturnPackageItem[]): ReturnPackageSection {
  return { kind, label, count: items.length, items };
}

export async function buildReturnPackage(input: {
  aircraft: Record<string,unknown>;
  directives?: Record<string,unknown>[];
  compliance?: Record<string,unknown>[];
  components?: Record<string,unknown>[];
  defects?: Record<string,unknown>[];
  tasks?: Record<string,unknown>[];
  completions?: Record<string,unknown>[];
  assemblies?: Record<string,unknown>[];
  packages?: Record<string,unknown>[];
  workCards?: Record<string,unknown>[];
  leaseContracts?: Record<string,unknown>[];
  settlements?: Record<string,unknown>[];
  documents?: Record<string,unknown>[];
  versions?: Record<string,unknown>[];
  flights?: Record<string,unknown>[];
  generatedAt?: string;
  now?: number;
}): Promise<ReturnPackage> {
  const D = (x: unknown) => (x && typeof x === 'object' && !Array.isArray(x)) ? x as Record<string,unknown> : {};
  const generatedAt = input.generatedAt || new Date().toISOString();
  const now = input.now ?? Date.parse(generatedAt);
  const today = generatedAt.slice(0, 10);
  const aircraft = input.aircraft;
  const aircraftId = str(aircraft?.id);
  const aircraftName = str(D(aircraft?.data)?.name);
  if (!aircraftId) throw new Error('الطائرة غير موجودة');
  const directives = (input.directives || []).filter((d) => d.kind === 'ad_directive' && d.state === 'active');
  const compliance = (input.compliance || []).filter((r) => r.kind === 'ad_compliance' && D(r.data)?.aircraftId === aircraftId);
  const components = (input.components || []).filter((r) => D(D(r.data).installation).aircraftId === aircraftId);
  const defectChainKinds = ['defect', 'deferral', 'defect_extension', 'rectification'];
  const defectChain = (input.defects || []).filter((r) => defectChainKinds.includes(str(r.kind)));
  const defects = defectChain.filter((r) => r.kind === 'defect' && D(r.data)?.aircraftId === aircraftId);
  const contracts = (input.leaseContracts || []).filter((r) => r.kind === 'lease_contract' && r.state === 'approved' && D(r.data)?.aircraftId === aircraftId);
  const contract = contracts[0] || null;

  // 1 — AD compliance for directives whose effectivity covers this tail.
  let adCompliant = 0, adOverdue = 0, adDueSoon = 0, adPending = 0;
  const adItems: ReturnPackageItem[] = [];
  for (const directive of directives) {
    const effect = adEffectivity(directive, aircraft);
    if (!effect.applicable) continue;
    const comp = compliance.find((r) => D(r.data)?.directiveId === directive.id) || null;
    const record = comp ? {
      id: comp.id,
      status: str(D(comp.data)?.status),
      complianceDate: str(D(comp.data)?.complianceDate),
      complianceReference: str(D(comp.data)?.complianceReference),
      evidenceVersionId: str(D(comp.data)?.evidenceVersionId),
      notes: str(D(comp.data)?.notes),
      plannedDate: str(D(comp.data)?.plannedDate),
      dueDate: str(D(comp.data)?.dueDate),
      complianceHours: D(comp.data)?.complianceHours != null ? str(D(comp.data).complianceHours) : '',
      complianceCycles: D(comp.data)?.complianceCycles != null ? str(D(comp.data).complianceCycles) : '',
    } : null;
    const forecast = complianceForecast(directive, record, today, aircraft);
    const status = record?.status || (effect.unverified ? 'unverified' : 'pending');
    if (status === 'compliant') adCompliant++;
    else if (forecast.dueState === 'overdue' || status === 'overdue') adOverdue++;
    else adPending++;
    if (forecast.dueState === 'due_soon') adDueSoon++;
    const code = str(directive.code) || str(D(directive.data)?.directiveNumber);
    adItems.push({
      id: str(directive.id),
      state: status,
      summary: `${code} · ${status}${forecast.nextDueDate ? ` · التالي ${forecast.nextDueDate}` : ''}${status === 'compliant' && forecast.dueState === 'overdue' ? ' · تجاوز الموعد' : ''}`,
    });
  }

  // 2 — Installed components and their life status against recorded limits.
  let componentsExpired = 0, componentsCritical = 0;
  const componentItems: ReturnPackageItem[] = components.map((row) => {
    let life: ReturnType<typeof componentLife> | null = null;
    let status: { id: string; label: string } = { id: 'error', label: 'تعذر احتساب العمر' };
    try {
      life = componentLife(D(row.data), D(aircraft.data));
      status = componentStatus({ data: D(row.data), life });
    } catch {
      status = componentStatus({ data: D(row.data), life: null, error: true });
    }
    if (status.id === 'expired') componentsExpired++;
    if (status.id === 'critical') componentsCritical++;
    const position = str(D(D(row.data).installation).position);
    const remaining = life
      ? [life.leftHours != null ? `${life.leftHours} FH` : '', life.leftCycles != null ? `${life.leftCycles} FC` : '', life.leftDays != null ? `${life.leftDays} يوم` : ''].filter(Boolean).join(' / ')
      : '';
    return {
      id: str(row.id),
      state: status.id,
      summary: `${str(D(row.data)?.name)} · PN ${str(D(row.data)?.partNumber)} / SN ${str(D(row.data)?.serialNumber)}${position ? ` · ${position}` : ''} · ${status.label}${remaining ? ` · المتبقي ${remaining}` : ''}`,
    };
  });

  // 3 — Maintenance-reserve accrual from the lease contract and recorded flights.
  let reserveAccrued: number | null = null;
  let reserveProjectedAtRedelivery: number | null = null;
  let reserveOutstanding: number | null = null;
  const reserveItems: ReturnPackageItem[] = [];
  if (contract) {
    try {
      const accrual = leaseAccrual(contract, { records: [aircraft], flights: input.flights || [], planning: [] }, now, (input.settlements || []) as unknown as LeaseSettlementRecord[]);
      for (const reserve of accrual.reserves || []) {
        reserveItems.push({
          id: str(reserve.code),
          state: reserve.capped ? 'capped' : 'accruing',
          summary: `${str(reserve.code)} · المستحق ${num(reserve.accrued) ?? 0}${reserve.cap > 0 ? ` / السقف ${reserve.cap}` : ''}${reserve.projectedAtRedelivery != null ? ` · المتوقع عند الإرجاع ${reserve.projectedAtRedelivery}` : ''}`,
        });
      }
      reserveAccrued = num((accrual.totals as Record<string,unknown>)?.accrued);
      reserveProjectedAtRedelivery = num((accrual.totals as Record<string,unknown>)?.projectedAtRedelivery);
      reserveOutstanding = num((accrual.settlement as Record<string,unknown>)?.outstanding);
    } catch {
      reserveItems.push({ id: str(contract.id), state: 'unavailable', summary: 'تعذر احتساب احتياطي الصيانة من بيانات العقد والرحلات المسجلة' });
    }
  }

  // 4 — Published evidence linked to this tail directly or through an indirect chain
  // (task, execution, work card, package, defect/deferral, assembly, settlement), or
  // cited as evidence by an AD compliance record.
  const componentIds = new Set(components.map((c) => str(c.id)));
  const defectIds = new Set(defects.map((d) => str(d.id)));
  const defectChainIds = new Set(defectChain.filter((r) => defectIds.has(str(D(r.data)?.defectId))).map((r) => str(r.id)));
  const aircraftTasks = (input.tasks || []).filter((r) => r.kind === 'task' && D(r.data)?.aircraftId === aircraftId);
  const taskIds = new Set(aircraftTasks.map((r) => str(r.id)));
  const executionIds = new Set((input.completions || []).filter((r) => taskIds.has(str(r.task_id ?? r.taskId))).map((r) => str(r.id)));
  const workCardIds = new Set((input.workCards || []).filter((r) => r.kind === 'work_card' && taskIds.has(str(D(r.data)?.taskId))).map((r) => str(r.id)));
  const packageIds = new Set((input.packages || []).filter((r) => r.kind === 'package' && Array.isArray(D(r.data)?.taskIds) && (D(r.data)?.taskIds as unknown[]).some((id: unknown) => taskIds.has(str(id)))).map((r) => str(r.id)));
  // Program revisions governing this tail's tasks (and any tail-level program reference).
  const programIds = new Set<string>();
  for (const source of [D(aircraft.data), ...aircraftTasks.map((t) => D(t.data))]) {
    for (const key of ['programRevisionId', 'governingProgramId', 'programId']) {
      const id = str((source as Record<string,unknown>)[key]);
      if (id) programIds.add(id);
    }
  }
  // Assembly hierarchy: start from installed components, include their immediate
  // assembly records on either side, then walk up every parent chain (bounded).
  const assemblies = (input.assemblies || []).filter((r) => r.kind === 'assembly');
  const hierarchyComponents = new Set<string>(componentIds);
  const assemblyIds = new Set<string>();
  for (const a of assemblies) {
    const parent = str(D(a.data)?.parentComponentId), child = str(D(a.data)?.childComponentId);
    if (!parent || !child) continue;
    if (hierarchyComponents.has(parent) || hierarchyComponents.has(child)) {
      assemblyIds.add(str(a.id));
      hierarchyComponents.add(parent);
      hierarchyComponents.add(child);
    }
  }
  for (let guard = 0; guard < 200; guard++) {
    let grew = false;
    for (const a of assemblies) {
      const parent = str(D(a.data)?.parentComponentId), child = str(D(a.data)?.childComponentId);
      if (!parent || !child || !hierarchyComponents.has(child)) continue;
      assemblyIds.add(str(a.id));
      if (!hierarchyComponents.has(parent)) { hierarchyComponents.add(parent); grew = true; }
    }
    if (!grew) break;
  }
  const settlementIds = new Set((input.settlements || []).filter((r) => r.kind === 'lease_settlement' && ((contract && str(D(r.data)?.contractId) === str(contract.id)) || str(D(r.data)?.aircraftId) === aircraftId)).map((r) => str(r.id)));
  const directIds = new Set<string>([aircraftId, ...componentIds, ...defectIds, ...(contract ? [str(contract.id)] : []), ...settlementIds]);
  const parentComponentIds = new Set([...hierarchyComponents].filter((id) => !componentIds.has(id)));
  // Ordered chains: the first chain that contains a document link explains why it counts.
  const evidenceChains: { via: string; ids: Set<string> }[] = [
    { via: 'direct', ids: directIds },
    { via: 'task', ids: taskIds },
    { via: 'execution', ids: executionIds },
    { via: 'work_card', ids: workCardIds },
    { via: 'package', ids: packageIds },
    { via: 'program', ids: programIds },
    { via: 'assembly', ids: new Set([...assemblyIds, ...parentComponentIds]) },
    { via: 'deferral', ids: defectChainIds },
  ];
  const citedEvidence = new Set(compliance.map((r) => str(D(r.data)?.evidenceVersionId)).filter(Boolean));
  const documentById = new Map((input.documents || []).filter((d) => d.kind === 'document').map((d) => [str(d.id), d]));
  const evidenceItems: ReturnPackageItem[] = [];
  for (const version of input.versions || []) {
    if (!version.published) continue;
    const id = str(version.id);
    const document = documentById.get(str(version.document_id ?? version.documentId));
    const links = document ? [...((D(document.data)?.activeLinks as unknown[]) || []), ...((D(document.data)?.links as unknown[]) || [])] : [];
    let via = evidenceChains.find((chain) => links.some((link: unknown) => chain.ids.has(str((link as Record<string,unknown>)?.id))))?.via;
    if (!via && citedEvidence.has(id)) via = 'ad_citation';
    if (!via) continue;
    evidenceItems.push({
      id,
      state: 'published',
      via,
      viaLabel: evidenceChainLabels[via] || via,
      summary: `${str(version.file_name ?? version.fileName)} · إصدار ${str(version.revision)} · SHA-256 ${str(version.digest).slice(0, 12)}`,
    });
  }

  const sections: ReturnPackageSection[] = [
    section('ad_compliance', 'امتثال التوجيهات الإلزامية', adItems),
    section('components', 'حالة المكوّنات', componentItems),
    section('maintenance_reserve', 'احتياطي الصيانة (MR)', reserveItems),
    section('evidence', 'الشواهد المنشورة', evidenceItems),
  ];

  const assumptions = [
    'امتثال التوجيهات مشتق من سجلات الامتثال المسجلة ومن انطباق النطاق والطراز وMSN؛ لا يُصدر حكمًا نيابة عن السلطة.',
    'حالة المكوّنات مشتقة من العدادات والحدود المسجلة في سجل المكوّن والطائرة.',
    'احتياطي الصيانة يتراكم من دفتر الرحلات المسجل فقط، والرصيد الافتتاحي تراكم سابق مُدخل يدويًا.',
    'الشواهد المدرجة هي إصدارات منشورة ومرتبطة بهذه الطائرة أو مكوّناتها أو أعطالها أو عقدها.',
  ];

  // Redelivery readiness: a single gate that aggregates the aircraft's AD, component,
  // reserve and evidence state so a lessor can see whether the tail is ready.
  const readinessChecks: ReturnPackageReadinessCheck[] = [
    { key: 'ad_compliance', ok: adOverdue === 0 && adPending === 0, detail: adOverdue === 0 && adPending === 0 ? 'لا توجيهات معلقة أو متجاوزة' : [adOverdue > 0 ? `${adOverdue} توجيه متجاوز` : '', adPending > 0 ? `${adPending} توجيه معلق أو غير محقق` : ''].filter(Boolean).join(' · ') },
    { key: 'components', ok: componentsExpired === 0 && componentsCritical === 0, detail: componentsExpired === 0 && componentsCritical === 0 ? 'لا مكونات بلغت الحد' : `${componentsExpired} بلغت الحد · ${componentsCritical} حرجة` },
    { key: 'evidence', ok: evidenceItems.length > 0, detail: evidenceItems.length > 0 ? `${evidenceItems.length} شاهد منشور` : 'لا شواهد منشورة' },
    { key: 'lease_contract', ok: !!contract, detail: contract ? 'عقد إيجار معتمد' : 'لا عقد إيجار معتمد' },
    { key: 'reserve', ok: reserveOutstanding === null || reserveOutstanding <= 0, detail: reserveOutstanding === null ? 'لا بيانات احتياطي' : reserveOutstanding <= 0 ? 'لا مستحقات معلقة' : `مستحقات معلقة: ${reserveOutstanding}` },
  ];
  const readinessBlockers = readinessChecks.filter((c) => !c.ok).map((c) => c.detail);
  const readiness: ReturnPackageReadiness = { ready: readinessBlockers.length === 0, blockers: readinessBlockers, checks: readinessChecks };

  const payload: ReturnPackagePayload = {
    format: returnPackageFormat,
    aircraftId,
    aircraftName,
    generatedAt,
    leaseContractId: contract ? str(contract.id) : null,
    sections,
    totals: {
      adApplicable: adItems.length,
      adCompliant,
      adOverdue,
      adDueSoon,
      adPending,
      components: componentItems.length,
      componentsExpired,
      componentsCritical,
      reserveAccrued,
      reserveProjectedAtRedelivery,
      reserveOutstanding,
      evidencePublished: evidenceItems.length,
    },
    readiness,
    assumptions,
  };

  const digest = await sha256(canonical(payload));
  return { ...payload, digest };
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

function packageMaterial(pkg: { format: string; aircraftId: string; digest: string }) {
  return `${pkg.format}:${pkg.aircraftId}:${pkg.digest}`;
}

export async function signReturnPackage(pkg: ReturnPackage, signer: string, key: Uint8Array): Promise<ReturnPackage> {
  if (key.length !== 32) throw new Error('مفتاح الختم يجب أن يكون 32 بايت');
  if (!signer) throw new Error('أدخل موقّع الحزمة');
  const keyId = (await sha256(base64(key))).slice(0, 16);
  const value = await hmac(key, packageMaterial(pkg));
  return { ...pkg, signature: { signer, signedAt: new Date().toISOString(), keyId, value } };
}

export async function verifyReturnPackage(pkg: ReturnPackage, key?: Uint8Array): Promise<{ valid: boolean; problems: string[] }> {
  const problems: string[] = [];
  const { digest, signature, ...payload } = pkg;
  const expected = await sha256(canonical(payload));
  if (expected !== digest) problems.push('بصمة الحزمة لا تطابق محتواها');
  if (key) {
    if (key.length !== 32) problems.push('مفتاح غير صالح');
    else if (!signature) problems.push('الحزمة غير موقّعة');
    else if ((await hmac(key, packageMaterial(pkg))) !== signature.value) problems.push('توقيع الحزمة لا يطابق المفتاح');
  }
  return { valid: problems.length === 0, problems };
}

export const returnPackageStatuses: Record<string, string> = {
  draft: 'مسودة', submitted: 'مُرسلة للاعتماد', approved: 'معتمدة', rejected: 'مرفوضة', acknowledged: 'مُقرّة من المؤجر', delivered: 'مُسلّمة',
};
export type ReturnPackageRecordData = {
  aircraftId: string; leaseContractId: string | null; version: number; status: string;
  payload: ReturnPackage; digest: string; signature?: ReturnPackageSignature;
  submittedBy?: string; submittedAt?: string; approvedBy?: string; approvedAt?: string; rejectedBy?: string; rejectedAt?: string; rejectionReason?: string;
  lessorAck?: { receivedBy: string; receivedAt: string; note: string };
  delivery?: { method: string; recipient: string; sentAt: string; reference: string };
};
export function normalizeReturnPackageRecord(raw: unknown, old: any = null): ReturnPackageRecordData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('بيانات حزمة الإرجاع غير صالحة');
  const d = raw as Record<string, unknown>;
  const aircraftId = String(d.aircraftId ?? old?.data?.aircraftId ?? '').trim();
  if (!aircraftId) throw Error('الطائرة مطلوبة');
  const version = Number(d.version ?? old?.data?.version ?? 1);
  if (!Number.isInteger(version) || version < 1) throw Error('رقم إصدار الحزمة غير صالح');
  const status = String(d.status ?? old?.data?.status ?? 'draft');
  if (!Object.hasOwn(returnPackageStatuses, status)) throw Error('حالة الحزمة غير صالحة');
  const payload = d.payload as ReturnPackage;
  if (!payload || typeof payload !== 'object' || (payload as any).format !== returnPackageFormat) throw Error('محتوى الحزمة غير صالح');
  const out: ReturnPackageRecordData = { aircraftId, leaseContractId: payload.leaseContractId ?? null, version, status, payload, digest: String(payload.digest || '') };
  if (payload.signature) out.signature = payload.signature;
  for (const k of ['submittedBy', 'submittedAt', 'approvedBy', 'approvedAt', 'rejectedBy', 'rejectedAt', 'rejectionReason'] as const) if (typeof d[k] === 'string' && d[k]) (out as any)[k] = String(d[k]).slice(0, 2000);
  if (d.lessorAck && typeof d.lessorAck === 'object') out.lessorAck = d.lessorAck as any;
  if (d.delivery && typeof d.delivery === 'object') out.delivery = d.delivery as any;
  return out;
}
export function compareReturnPackages(previous: ReturnPackage, current: ReturnPackage) {
  const keys = new Set([...Object.keys(previous.totals || {}), ...Object.keys(current.totals || {})]);
  const totals = [...keys].map((key) => ({ key, before: (previous.totals as Record<string, unknown>)[key] ?? null, after: (current.totals as Record<string, unknown>)[key] ?? null })).filter((x) => x.before !== x.after);
  const sections = (current.sections || []).map((s) => {
    const p = (previous.sections || []).find((x) => x.kind === s.kind);
    const before = new Map((p?.items || []).map((i) => [i.id, i]));
    const after = new Map((s.items || []).map((i) => [i.id, i]));
    const changes = [...after].filter(([id, i]) => before.has(id) && before.get(id)!.state !== i.state).map(([id, i]) => ({ id, summary: i.summary, before: before.get(id)!.state, after: i.state }));
    const added = [...after.keys()].filter((id) => !before.has(id));
    const removed = [...before.keys()].filter((id) => !after.has(id));
    return { kind: s.kind, label: s.label, countBefore: p?.count ?? 0, countAfter: s.count, changes, added, removed };
  }).filter((s) => s.changes.length || s.added.length || s.removed.length || s.countBefore !== s.countAfter);
  return {
    readyBefore: previous.readiness.ready, readyAfter: current.readiness.ready,
    blockersAdded: current.readiness.blockers.filter((b) => !previous.readiness.blockers.includes(b)),
    blockersRemoved: previous.readiness.blockers.filter((b) => !current.readiness.blockers.includes(b)),
    totals, sections,
  };
}
export function returnPackagePdf(pkg: ReturnPackage): Uint8Array {
  const enc = (s: string) => { const b = new TextEncoder().encode(s); let raw = ''; for (const x of b) raw += String.fromCharCode(x); return btoa(raw); };
  const esc = (s: string) => s.replace(/[^\x20-\x7e]/g, '?').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const json = JSON.stringify(pkg, null, 2);
  const lines = ['AeroPlan - Return to Lessor Package', 'Aircraft: ' + pkg.aircraftId + '  ' + pkg.aircraftName, 'Generated: ' + pkg.generatedAt, 'Digest: ' + pkg.digest, 'Signature: ' + (pkg.signature ? pkg.signature.signer + ' at ' + pkg.signature.signedAt : 'unsigned'), 'Ready: ' + (pkg.readiness.ready ? 'yes' : 'no'), 'Blockers: ' + (pkg.readiness.blockers.join('; ') || 'none'), 'Totals: ' + JSON.stringify(pkg.totals), 'Sections: ' + pkg.sections.map((s) => s.kind + '=' + s.count).join(', '), 'Embedded JSON:', ...Array.from({ length: Math.ceil(enc(json).length / 72) }, (_, i) => enc(json).slice(i * 72, i * 72 + 72)).map((c) => 'B64:' + c), ':END'];
  const bytes = (s: string) => new TextEncoder().encode(s).length;
  const stream = ['BT', '/F1 8 Tf', '11 TL', '36 806 Td', ...lines.flatMap((line, i) => ['(' + esc(line) + ') Tj', i === lines.length - 1 ? '' : 'T*']).filter(Boolean), 'ET'].join('\n');
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>', '<< /Length ' + bytes(stream) + ' >>\nstream\n' + stream + '\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'];
  let pdf = '%PDF-1.4\n'; const offsets: number[] = [];
  objects.forEach((o, i) => { offsets.push(bytes(pdf)); pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
  const start = bytes(pdf); pdf += 'xref\n0 6\n0000000000 65535 f \n' + offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n';
  return new TextEncoder().encode(pdf);
}

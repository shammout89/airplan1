import { canonical, sha256 } from './backup-format';

export type BundleRecord = { id: string; kind: string; code?: string; state?: string; data: Record<string, unknown> };

export type BundleSection = {
  kind: string;
  label: string;
  count: number;
  items: { id: string; state: string; summary: string }[];
};

export type AirworthinessBundle = {
  format: 'AeroPlan-airworthiness-bundle-v1';
  aircraftId: string;
  aircraftName: string;
  generatedAt: string;
  sections: BundleSection[];
  digest: string;
  counts: { tasks: number; certificates: number; directives: number; compliance: number; references: number };
};

function str(v: unknown): string { return typeof v === 'string' ? v : (v == null ? '' : String(v)); }
function num(v: unknown): number | null { const n = Number(v); return Number.isFinite(n) ? n : null; }

function sectionFor(kind: string, label: string, rows: BundleRecord[], summarize: (r: BundleRecord) => string): BundleSection {
  return {
    kind,
    label,
    count: rows.length,
    items: rows.map(r => ({ id: r.id, state: r.state || str(r.data.state) || 'active', summary: summarize(r) })),
  };
}

export async function buildAirworthinessBundle(input: {
  aircraft: BundleRecord;
  tasks?: BundleRecord[];
  certificates?: BundleRecord[];
  directives?: BundleRecord[];
  compliance?: BundleRecord[];
  references?: BundleRecord[];
  generatedAt?: string;
}): Promise<AirworthinessBundle> {
  const generatedAt = input.generatedAt || new Date().toISOString();
  const a = input.aircraft;
  const ad = a.data || {};
  const tasks = (input.tasks || []).filter(r => r.data?.aircraftId === a.id);
  const certs = (input.certificates || []).filter(r => r.data?.aircraftId === a.id);
  const dirs = (input.directives || []).filter(r => true); // directives are global; compliance filters by aircraft
  const comp = (input.compliance || []).filter(r => r.data?.aircraftId === a.id);
  const refs = (input.references || []).filter(r => r.data?.entryId || true).slice(0, 50);

  const sections: BundleSection[] = [
    sectionFor('aircraft', 'Aircraft card', [a], r => `${str(ad.name)} · ${str(ad.manufacturer)} ${str(ad.model)} · FH ${num(ad.hours) ?? '—'} / FC ${num(ad.cycles) ?? '—'}`),
    sectionFor('task', 'Open maintenance tasks', tasks, r => `${str(r.data.name)} · due ${str(r.data.date)} (${num(r.data.hours) ?? '—'} FH / ${num(r.data.cycles) ?? '—'} FC) · ${str(r.state || r.data.status)}`),
    sectionFor('certificate', 'Certificates', certs, r => `${str(r.data.certificateType)} · ${str(r.data.certificateNumber)} · expires ${str(r.data.expiryDate)} · ${str(r.data.issuingAuthority)}`),
    sectionFor('ad', 'Airworthiness directives', dirs, r => `${str(r.code)} · ${str(r.data.title || r.data.code)} · ${str(r.state)}`),
    sectionFor('ad_compliance', 'AD compliance', comp, r => `directive ${str(r.data.directiveId)} · ${str(r.data.status)} · ${str(r.data.completedAt || r.data.date)}`),
  ];

  const snapshot = {
    format: 'AeroPlan-airworthiness-bundle-v1' as const,
    aircraftId: a.id,
    aircraftName: str(ad.name),
    generatedAt,
    sections,
    counts: {
      tasks: tasks.length,
      certificates: certs.length,
      directives: dirs.length,
      compliance: comp.length,
      references: refs.length,
    },
  };

  const digest = await sha256(canonical(snapshot));
  return { ...snapshot, digest };
}

export async function verifyAirworthinessBundle(bundle: AirworthinessBundle): Promise<{ valid: boolean; problems: string[] }> {
  const problems: string[] = [];
  if (bundle.format !== 'AeroPlan-airworthiness-bundle-v1') problems.push('صيغة حزمة غير معروفة');
  const { digest, ...snapshot } = bundle;
  const rec = await sha256(canonical(snapshot));
  if (rec !== digest) problems.push('بصمة الحزمة لا تطابق محتواها');
  return { valid: problems.length === 0, problems };
}

// P1-2 — revision status of controlled documents and an ATA Spec 2500-inspired
// airworthiness status report. The report is derived from the same fields the
// Documents screen shows: document state, activeVersionId, published versions.
export type DocumentRevisionStatus = 'current' | 'previous' | 'unpublished';

export function documentRevisionRows(doc: any, versions: any[]) {
  const activeId = String(doc.data?.activeVersionId || '');
  return versions
    .filter((v: any) => v.document_id === doc.id)
    .sort((a: any, b: any) => String(b.created || '').localeCompare(String(a.created || '')) || String(b.revision || '').localeCompare(String(a.revision || '')))
    .map((v: any) => ({
      id: String(v.id),
      revision: String(v.revision || ''),
      date: String(v.created || ''),
      publishedAt: v.published ? String(v.published) : null,
      digest: String(v.digest || ''),
      fileName: String(v.file_name || ''),
      size: Number(v.size || 0),
      uploadedBy: String(v.uploaded_by || ''),
      note: String(v.note || ''),
      status: (activeId === v.id ? 'current' : v.published ? 'previous' : 'unpublished') as DocumentRevisionStatus,
    }));
}

export function documentStatusRow(doc: any, versions: any[]) {
  const revisions = documentRevisionRows(doc, versions);
  const activeId = String(doc.data?.activeVersionId || '');
  const currentRevision = revisions.find((r) => r.id === activeId) || null;
  const latestRevision = revisions[0] || null;
  const state = String(doc.state || 'draft');
  const status = state === 'approved' && currentRevision ? 'current' : state === 'submitted' || state === 'reviewed' ? 'in_review' : 'draft';
  const links = Array.isArray(doc.data?.links) ? doc.data.links : [];
  return {
    id: String(doc.id),
    code: String(doc.code || ''),
    title: String(doc.data?.title || ''),
    category: String(doc.data?.category || ''),
    workflowState: state,
    status,
    currentRevision,
    latestRevision,
    historyCount: revisions.length,
    revisions,
    links: links.map((l: any) => ({ type: String(l.type || ''), id: String(l.id || '') })),
  };
}

export function documentStatusReport(documents: any[], versions: any[], generatedAt: string) {
  const rows = documents.map((d) => documentStatusRow(d, versions));
  return {
    schema: 'aeroplan.airworthiness-status.v1',
    specReference: 'ATA Spec 2500-inspired',
    generatedAt,
    summary: {
      documents: rows.length,
      current: rows.filter((r) => r.status === 'current').length,
      inReview: rows.filter((r) => r.status === 'in_review').length,
      draft: rows.filter((r) => r.status === 'draft').length,
      revisions: rows.reduce((n, r) => n + r.historyCount, 0),
    },
    documents: rows,
  };
}

export const DOCUMENT_STATUS_CSV_COLUMNS = [
  'documentCode', 'title', 'category', 'workflowState', 'status',
  'currentRevision', 'currentRevisionDate', 'currentPublishedAt',
  'latestRevision', 'latestRevisionDate', 'latestRevisionStatus',
  'currentDigest', 'currentFile', 'links', 'historyCount', 'revisionHistory',
];

export function documentStatusCsvRows(report: ReturnType<typeof documentStatusReport>) {
  return report.documents.map((doc) => ({
    documentCode: doc.code,
    title: doc.title,
    category: doc.category,
    workflowState: doc.workflowState,
    status: doc.status,
    currentRevision: doc.currentRevision?.revision || '',
    currentRevisionDate: doc.currentRevision?.date || '',
    currentPublishedAt: doc.currentRevision?.publishedAt || '',
    latestRevision: doc.latestRevision?.revision || '',
    latestRevisionDate: doc.latestRevision?.date || '',
    latestRevisionStatus: doc.latestRevision?.status || '',
    currentDigest: doc.currentRevision?.digest || '',
    currentFile: doc.currentRevision?.fileName || '',
    links: doc.links.map((l: any) => `${l.type}:${l.id}`).join(';'),
    historyCount: doc.historyCount,
    revisionHistory: doc.revisions.map((r) => `${r.revision} [${r.status}] ${r.date}`).join('; '),
  }));
}

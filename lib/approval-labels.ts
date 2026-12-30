import {controlLabels, controlLabelsEn, controlEntities} from './control-types';

// Every entity whose approval is stored in settings kind='approval'.
// 'task' is excluded because the task policy has its own endpoint.
const mainLabels: Record<string, string> = {
  program: 'برامج الصيانة',
  correction: 'طلبات التصحيح',
  execution: 'سجل التنفيذ',
  package: 'حزم العمل',
  component: 'المكونات',
  movement: 'حركات المكونات',
  document: 'الوثائق',
  material: 'المواد',
  stock_move: 'حركات المخزون',
  technical_revision: 'المراجعات الفنية',
  applicability: 'الصلاحية',
  technical_execution: 'التنفيذ الفني',
  unit_classification: 'تصنيف الوحدات',
  unit_usage: 'استخدام الوحدات',
  unit_correction: 'تصحيح الوحدات',
  unit_service: 'خدمة الوحدات',
  deferral_rule: 'قواعد التأجيل',
  deferral: 'التأجيلات',
  defect_extension: 'تمديد الأعطال',
  ad_compliance: 'امتثال التوجيهات الإلزامية',
  component_compliance: 'امتثال المكونات',
  rectification: 'التصحيح الفني',
  assembly: 'التجميعات',
  opening_status: 'الرصيد الافتتاحي',
  schedule_variation: 'تغييرات الجدول',
  component_opening: 'افتتاح المكونات',
  etl_entry: 'سجل eTL',
  acceptance: 'قبول الإصدار',
  hangar_booking: 'حجز الحظيرة',
};

const mainLabelsEn: Record<string, string> = {
  program: 'Maintenance programs',
  correction: 'Correction requests',
  execution: 'Execution record',
  package: 'Work packages',
  component: 'Components',
  movement: 'Component movements',
  document: 'Documents',
  material: 'Materials',
  stock_move: 'Stock movements',
  technical_revision: 'Technical revisions',
  applicability: 'Applicability',
  technical_execution: 'Technical execution',
  unit_classification: 'Unit classification',
  unit_usage: 'Unit usage',
  unit_correction: 'Unit correction',
  unit_service: 'Unit service',
  deferral_rule: 'Deferral rules',
  deferral: 'Deferrals',
  defect_extension: 'Defect extensions',
  ad_compliance: 'AD compliance',
  component_compliance: 'Component compliance',
  rectification: 'Technical rectification',
  assembly: 'Assemblies',
  opening_status: 'Opening balance',
  schedule_variation: 'Schedule variations',
  component_opening: 'Component opening balances',
  etl_entry: 'eTL entries',
  acceptance: 'Release acceptance',
  hangar_booking: 'Hangar booking',
};

const approvalModuleLabels: Record<string, string> = {
  ...mainLabels,
  ...controlLabels,
};

const approvalModuleLabelsEn: Record<string, string> = {
  ...mainLabelsEn,
  ...controlLabelsEn,
};

export const approvalModuleCodes: string[] = [
  ...Object.keys(mainLabels),
  ...controlEntities,
];

// Canonical persistence mapping for every module handled by the central
// approval engine. Task remains registered for storage but is deliberately
// excluded from the UI list because it has a separate policy engine.
export type ApprovalModuleStorage = {
  table: string;
  scopeColumn: 'workspace_id' | 'owner';
  proofColumn: 'etag' | 'data';
};
const extensionStorage: ApprovalModuleStorage = {
  table: 'extension_items', scopeColumn: 'workspace_id', proofColumn: 'etag',
};
export const approvalModuleStorage: Record<string, ApprovalModuleStorage> = {
  ...Object.fromEntries(controlEntities.map(code => [code, extensionStorage])),
  program: {table:'program_revisions', scopeColumn:'workspace_id', proofColumn:'etag'},
  execution: {table:'accomplishments', scopeColumn:'workspace_id', proofColumn:'etag'},
  correction: {table:'corrections', scopeColumn:'workspace_id', proofColumn:'etag'},
  package: {table:'planning_items', scopeColumn:'workspace_id', proofColumn:'etag'},
  component: {table:'planning_items', scopeColumn:'workspace_id', proofColumn:'etag'},
  movement: {table:'planning_items', scopeColumn:'workspace_id', proofColumn:'etag'},
  document: extensionStorage,
  material: extensionStorage,
  stock_move: extensionStorage,
  technical_revision: extensionStorage,
  applicability: extensionStorage,
  technical_execution: extensionStorage,
  unit_classification: extensionStorage,
  unit_usage: extensionStorage,
  unit_correction: extensionStorage,
  unit_service: extensionStorage,
  deferral_rule: extensionStorage,
  deferral: extensionStorage,
  defect_extension: extensionStorage,
  ad_compliance: extensionStorage,
  component_compliance: extensionStorage,
  rectification: extensionStorage,
  assembly: extensionStorage,
  opening_status: extensionStorage,
  schedule_variation: extensionStorage,
  component_opening: {table:'planning_items', scopeColumn:'workspace_id', proofColumn:'etag'},
  etl_entry: extensionStorage,
  redelivery_case: extensionStorage,
  acceptance: {table:'acceptance_checks', scopeColumn:'workspace_id', proofColumn:'data'},
  hangar_booking: extensionStorage,
  task: {table:'records', scopeColumn:'owner', proofColumn:'data'},
};

export function approvalModuleLabel(code: string, lang: 'ar' | 'en' = 'ar'): string {
  if (lang === 'en') return approvalModuleLabelsEn[code] || approvalModuleLabels[code] || code;
  return approvalModuleLabels[code] || code;
}

export function updateApprovalApprovers(prior: any, approvers: string[], entity: string) {
  const source = prior && typeof prior === 'object' ? prior : {};
  return {
    ...source,
    reviewerRoles: Array.isArray(source.reviewerRoles) && source.reviewerRoles.length ? source.reviewerRoles : ['admin','reviewer'],
    approverRoles: Array.isArray(source.approverRoles) && source.approverRoles.length ? source.approverRoles : ['admin','approver'],
    requireDocument: entity === 'document' ? false : source.requireDocument === true,
    approvers: [...approvers],
    mode: source.mode === 'two_person' ? 'two_person' : 'three_person',
  };
}

export const approvalEntityLabel = approvalModuleLabel;

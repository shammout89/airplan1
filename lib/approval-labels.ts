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

export function approvalModuleLabel(code: string, lang: 'ar' | 'en' = 'ar'): string {
  if (lang === 'en') return approvalModuleLabelsEn[code] || approvalModuleLabels[code] || code;
  return approvalModuleLabels[code] || code;
}

export const approvalEntityLabel = approvalModuleLabel;

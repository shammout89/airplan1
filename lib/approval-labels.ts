import {controlLabels, controlEntities} from './control-types';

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
  rectification: 'التصحيح الفني',
  assembly: 'التجميعات',
  opening_status: 'الرصيد الافتتاحي',
  schedule_variation: 'تغييرات الجدول',
};

export const approvalModuleLabels: Record<string, string> = {
  ...mainLabels,
  ...controlLabels,
};

export const approvalModuleCodes: string[] = [
  ...Object.keys(mainLabels),
  ...controlEntities,
];

export function approvalModuleLabel(code: string): string {
  return approvalModuleLabels[code] || code;
}

export function approvalEntityLabel(entity: string): string {
  return approvalModuleLabels[entity] || entity;
}

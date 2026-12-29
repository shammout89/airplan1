export const controlLabels:Record<string,string>={integration_contract:'عقد واجهة مصدر',integration_acceptance:'اختبار ومراجعة واجهة',reliability_action:'إجراء تصحيحي للاعتمادية',reliability_review:'مراجعة فاعلية',report_snapshot:'تقرير مجمد معتمد',access_grant:'صلاحيات عملية مخصصة لعضو',authorization:'تراخيص وتفويضات العاملين',calibration:'معايرة أداة',stock_lot:'دفعة وشهادة مواد',lot_issue:'صرف دفعة متتبعة',work_template:'قالب بطاقة عمل',work_card:'بطاقة عمل منفذة',engineering_change:'ضرر / إصلاح / تعديل / رقم قطعة',storage_plan:'برنامج تخزين وحفظ',return_to_service:'عودة موثقة للخدمة',compliance_mapping:'ربط متطلب بإجراء ودليل',sector_plan:'خطة قطاعات مستقبلية',program_transition:'خطة انتقال برنامج الصيانة',unit_task:'مهمة وحدة',unit_execution:'تنفيذ مهمة وحدة',unit_execution_correction:'تصحيح تنفيذ مهمة وحدة',unit_variation_revocation:'سحب تصريح استحقاق وحدة',unit_variation:'تصريح استحقاق وحدة',lease_contract:'عقد إيجار طائرة واحتياطي الصيانة',damage_finding:'بلاغ ضرر ميداني مقيم مقابل SRM',repair_order:'أمر إصلاح خارجي',repair_receipt:'استلام وحدة من الإصلاح',component_pool:'مجمع مكونات دوارة',pool_loan:'إعارة مكون من مجمع',lease_settlement:'تسوية احتياطي الصيانة مع كشف المؤجر',lease_invoice:'فاتورة إيجار طائرة (فوترة وتحصيل)',component_reserve:'احتياطي صيانة مكون (محرك / APU / tren الهبوط)',redelivery_settlement:'تسوية إرجاع طائرة (تعويض/خصومات/اعتمادات)',  redelivery_case:'حالة إرجاع طائرة (دورة حياة كاملة)',
  contract_amendment:'تعديل عقد إيجار (نسخ وإصدارات)',
  contractual_condition:'شرط تعاقدي لعقد إيجار (مصفوفة شروط)'};
export const controlEntities=Object.keys(controlLabels);

export const controlEditPermissions:Record<string,string>={integration_contract:'configure',integration_acceptance:'configure',reliability_action:'manage_technical',reliability_review:'manage_technical',report_snapshot:'edit_planning',access_grant:'manage_members',authorization:"manage_members",calibration:"manage_inventory",stock_lot:"manage_inventory",lot_issue:"manage_inventory",work_template:"manage_technical",work_card:"record_execution",engineering_change:"manage_technical",storage_plan:"manage_technical",return_to_service:"manage_technical",compliance_mapping:"manage_technical",program_transition:"edit_program",unit_execution_correction:"record_execution",unit_execution:"record_execution",lease_contract:"manage_technical",damage_finding:"manage_technical",repair_order:"manage_technical",repair_receipt:"manage_technical",component_pool:"manage_inventory",pool_loan:"manage_inventory",lease_settlement:"manage_technical",lease_invoice:"manage_technical",component_reserve:"manage_technical",redelivery_settlement:"manage_technical",redelivery_case:"manage_technical",
  contract_amendment:"manage_technical",
  contractual_condition:"manage_technical"};


export const controlLabelsEn: Record<string,string> = {
  integration_contract: 'Source interface contract',
  integration_acceptance: 'Interface test and review',
  reliability_action: 'Reliability corrective action',
  reliability_review: 'Effectiveness review',
  report_snapshot: 'Approved frozen report',
  access_grant: 'Member-specific operational permission',
  authorization: 'Staff licenses and authorizations',
  calibration: 'Tool calibration',
  stock_lot: 'Material batch and certificate',
  lot_issue: 'Tracked batch issue',
  work_template: 'Work card template',
  work_card: 'Executed work card',
  engineering_change: 'Damage / repair / modification / part number',
  storage_plan: 'Storage and preservation program',
  return_to_service: 'Documented return to service',
  compliance_mapping: 'Requirement to action and evidence link',
  sector_plan: 'Future sector plan',
  program_transition: 'Maintenance program transition plan',
  unit_task: 'Unit task',
  unit_execution: 'Unit task execution',
  unit_execution_correction: 'Unit task execution correction',
  unit_variation_revocation: 'Unit entitlement revocation',
  unit_variation: 'Unit entitlement',
  lease_contract: 'Aircraft lease and maintenance reserve',
  damage_finding: 'Field damage report assessed against SRM',
  repair_order: 'External repair order',
  repair_receipt: 'Repair unit receipt',
  component_pool: 'Rotable component pool',
  pool_loan: 'Pool component loan',
  lease_settlement: 'Maintenance reserve settlement with lessor',
  lease_invoice: 'Aircraft lease invoice (billing and collection)',
  component_reserve: 'Component maintenance reserve (engine / APU / landing gear)',
  redelivery_settlement: 'Aircraft redelivery settlement (compensation / deductions / credits)',
  redelivery_case: 'Aircraft redelivery case (full lifecycle)',
  contract_amendment: 'Aircraft lease contract amendment (versions)',
  contractual_condition: 'Contractual condition (redelivery matrix)',
};

export function controlLabel(code: string, lang: 'ar' | 'en' = 'ar'): string {
  if (lang === 'en') return controlLabelsEn[code] || controlLabels[code] || code;
  return controlLabels[code] || code;
}

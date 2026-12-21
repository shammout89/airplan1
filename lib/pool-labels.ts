// Pure label and option tables shared by the server validators, the read model
// and the client form. No imports: this module must stay dependency-free.
export const currencies: Record<string, string> = {USD: 'دولار أمريكي',EUR: 'يورو',JOD: 'دينار أردني',SAR: 'ريال سعودي',AED: 'درهم إماراتي',GBP: 'جنيه إسترليني'};
export const repairOrderReasons: Record<string, string> = {scheduled: 'صيانة مجدولة',unscheduled: 'عطل غير مجدول',warranty: 'إصلاح ضمان',exchange: 'تبديل وحدة',modification: 'تعديل فني'};
export const repairOutcomes: Record<string, string> = {serviceable: 'صالح للخدمة',unserviceable: 'غير صالح للخدمة',scrapped: 'مشطوب'};
export const componentConditions: Record<string, string> = {serviceable: 'صالح للخدمة',unserviceable: 'غير صالح للخدمة',repairable: 'قابل للإصلاح',scrapped: 'مشطوب'};
export const repairOrderStateLabels: Record<string, string> = {at_vendor: 'لدى الورشة',due_soon: 'عودة قريبة',overdue: 'متأخر',received: 'مستلم',unknown: 'بلا تاريخ عودة',pending: 'بانتظار الاعتماد'};
export const poolTypes: Record<string, string> = {rotable: 'مجمع وحدات دوارة',lease_pool: 'مجمع تأجير وحدات',exchange_pool: 'مجمع تبديل وحدات'};
export const loanDirections: Record<string, string> = {borrowed: 'مستعارة من المجمع',loaned_out: 'معارة إلى طرف خارجي'};
export const poolStateLabels: Record<string, string> = {approved: 'معتمد',draft: 'مسودة',submitted: 'مرسل',reviewed: 'مراجع',superseded: 'ملغى'};
export const loanStateLabels: Record<string, string> = {out: 'خارج المجمع',due_soon: 'إرجاع قريب',overdue: 'متأخر الإرجاع',returned: 'أُعيدت'};
export const maxRepairScope = 2000;

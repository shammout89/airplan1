// رموز سبب التصحيح — توافق مفهوم Adjustment Reason Code في أنظمة CAMO العالمية (AMOS/TRAX).
// تُخزَّن داخل حقل data في جدول corrections بوصفها خاصية reasonCode، دون تغيير مخطط قاعدة البيانات.
export const correctionReasonCodes:Record<string,string>={
 data_entry:'خطأ إدخال بيانات',
 reading_error:'خطأ قراءة عداد / مؤشر',
 maintenance_effect:'أثر صيانة أو عمرة',
 audit_finding:'نتيجة تدقيق داخلي أو جهة رقابية',
 system_migration:'تسوية ترحيل من نظام سابق',
 other:'أخرى — تُوضَّح تفصيلًا في السبب'
};
export function reasonCodeLabel(code:any):string{return correctionReasonCodes[code]||'غير محدد'}
export function isValidReasonCode(v:any):boolean{return typeof v==='string'&&Object.prototype.hasOwnProperty.call(correctionReasonCodes,v)}

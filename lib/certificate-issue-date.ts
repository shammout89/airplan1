// تحقق مشترك من حقول التاريخ ومدة الصلاحية في شهادة الطائرة
// (يُستخدم في الخادم والواجهة والاختبارات).
// التواريخ تقبل فقط تاريخًا ميلاديًا حقيقيًا بصيغة YYYY-MM-DD وسنة بين 1900 و2100،
// فلا تمرّ سنة غير صحيحة مثل 202666 أو 202333 أو 202600.

export const CERTIFICATE_ISSUE_YEAR_MIN=1900;
export const CERTIFICATE_ISSUE_YEAR_MAX=2100;

function certificateDateFieldError(value:unknown,label:string,required:boolean):string{
 const text=typeof value==='string'?value.trim():'';
 if(!text)return required?`${label} مطلوب`:'';
 const parts=/^(\d+)-(\d{2})-(\d{2})$/.exec(text);
 if(!parts)return`${label} غير صالح`;
 const year=Number(parts[1]),month=Number(parts[2]),day=Number(parts[3]);
 if(parts[1].length!==4||year<CERTIFICATE_ISSUE_YEAR_MIN||year>CERTIFICATE_ISSUE_YEAR_MAX)return`سنة ${label} يجب أن تكون بين 1900 و2100`;
 const check=new Date(Date.UTC(year,month-1,day));
 if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return`${label} غير صالح`;
 return'';
}

export function certificateIssueDateError(value:unknown):string{
 return certificateDateFieldError(value,'تاريخ الإصدار',true);
}

// تاريخ الانتهاء اختياري لبعض الأنواع (التحقق من إلزاميته حسب النوع في مكان آخر)،
// لكن إذا أُدخل فيجب أن يكون تاريخًا صحيحًا وسنته ضمن النطاق.
export function certificateExpiryDateError(value:unknown):string{
 return certificateDateFieldError(value,'تاريخ الانتهاء',false);
}

export function certificateEffectiveDateError(value:unknown):string{
 return certificateDateFieldError(value,'تاريخ السريان',true);
}

export function certificateValidityMonthsError(value:unknown):string{
 const text=typeof value==='number'?String(value):(typeof value==='string'?value.trim():'');
 if(!text)return'مدة الصلاحية مطلوبة';
 const months=Number(text);
 if(!/^\d+$/.test(text)||!Number.isInteger(months)||months<=0||months>120)return'مدة الصلاحية يجب أن تكون عددًا صحيحًا أكبر من 0 وحتى 120';
 return'';
}

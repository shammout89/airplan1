// تحقق مشترك من تاريخ إصدار شهادة الطائرة (يُستخدم في الخادم والواجهة والاختبارات).
// يقبل فقط تاريخًا ميلاديًا حقيقيًا بصيغة YYYY-MM-DD وسنة بين 1900 و2100،
// فلا تمرّ سنة غير صحيحة مثل 202666.

export const CERTIFICATE_ISSUE_YEAR_MIN=1900;
export const CERTIFICATE_ISSUE_YEAR_MAX=2100;

export function certificateIssueDateError(value:unknown):string{
 const text=typeof value==='string'?value.trim():'';
 if(!text)return'تاريخ الإصدار مطلوب';
 const parts=/^(\d+)-(\d{2})-(\d{2})$/.exec(text);
 if(!parts)return'تاريخ الإصدار غير صالح';
 const year=Number(parts[1]),month=Number(parts[2]),day=Number(parts[3]);
 if(parts[1].length!==4||year<CERTIFICATE_ISSUE_YEAR_MIN||year>CERTIFICATE_ISSUE_YEAR_MAX)return'سنة تاريخ الإصدار يجب أن تكون بين 1900 و2100';
 const check=new Date(Date.UTC(year,month-1,day));
 if(check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==day)return'تاريخ الإصدار غير صالح';
 return'';
}

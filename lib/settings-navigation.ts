import {referencePermissions} from './aircraft-reference-types';
export const settingsSections=[
 {id:'company',title:'بيانات الشركة وبدء الاستخدام',description:'تعريف الشركة وخطوات تجهيز الفريق والأسطول وبرامج الصيانة والتحقق من التشغيل.',permissions:[],ownerOnly:true},
 {id:'policy',title:'سياسة الاعتماد',description:'مسارا اعتماد التخطيط حسب نوع التغيير، مع حفظ سياسة كل طلب وسجل القرارات.',permissions:['configure','review','approve']},
 {id:'catalog',title:'البيانات الأساسية للطائرات',description:'الشركات المصنّعة وعائلات الطراز والطرازات الدقيقة وبلدان التسجيل والجهات الرقابية وقواعد الصيانة.',permissions:referencePermissions},
 // 0.60.1 — «المطارات» و«الجهات المصدرة للتوجيهات» انتقلت إلى داخل «تهيئة النظام»
 // (مصفوفة topics في Configuration.tsx) بدل قسمين مستقلين في صالة الإعدادات.
 {id:'ingest',title:'استقبال OOOI',description:'رموز استقبال آمنة من بوابات ACARS وقمرة القيادة، ونطاق الرسائل المقبولة.',permissions:['configure']},
 {id:'field',title:'تهيئة النظام',description:'الحقول والنماذج وسياسات المراجعة والتنبيهات والتقارير والمطارات والجهات المصدرة للتوجيهات ومصادر منشورات AD.',permissions:['configure']},
 {id:'team',title:'المستخدمون والصلاحيات',description:'إنشاء المستخدمين وإدارة حساباتهم وأدوارهم وحالة وصولهم والتفويضات.',permissions:['manage_members']},
 {id:'audit',title:'سجل التغييرات',description:'مراجعة الإضافات والتعديلات والجهة التي نفذتها.',permissions:['audit']},
 {id:'recovery',title:'النسخ والاستعادة',description:'النسخ والتحقق والتعافي وإدارة نافذة الصيانة.',permissions:[],ownerOnly:true}
];
export function permittedSettings(session:{isOwner?:boolean;permissions?:string[]}|null){return settingsSections.filter(s=>s.ownerOnly?session?.isOwner===true:s.permissions.some(p=>session?.permissions?.includes(p)))}
export function settingsVisible(session:{isOwner?:boolean;permissions?:string[];authProvider?:string}|null){return permittedSettings(session).length>0}
// Tab order within sections follows the aviation maintenance lifecycle.
export const dailyNavigation=['dashboard','aircraft','usage','ad_directives','aircraft_certificates','leasing','return_package','redelivery_cases','repairpools','program','task','forecast','fleetplan','packages','resources','components','powerunits','execution','defects','etl','fieldwork','corrections','acceptance','documents','technical','inventory','insights','reliability','notifications','webhooks'];
export function mainNavigation(session:{isOwner?:boolean;permissions?:string[];authProvider?:string}|null){return [...dailyNavigation,...(session?.isOwner&&session?.authProvider==='local'?['services']:[]),...(session?.permissions?.includes('import_data')?['imports']:[]),...(settingsVisible(session)?['settings']:[])]}

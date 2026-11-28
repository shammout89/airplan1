import {referencePermissions} from './aircraft-reference-types';
export const settingsSections=[
 {id:'company',title:'بيانات الشركة وبدء الاستخدام',description:'تعريف الشركة وخطوات تجهيز الفريق والأسطول وبرامج الصيانة والتحقق من التشغيل.',permissions:[],ownerOnly:true},
 {id:'policy',title:'سياسة الاعتماد',description:'مسارا اعتماد التخطيط حسب نوع التغيير، مع حفظ سياسة كل طلب وسجل القرارات.',permissions:['configure','review','approve']},
 {id:'catalog',title:'البيانات الأساسية للطائرات',description:'الشركات المصنّعة وعائلات الطراز والطرازات الدقيقة وبلدان التسجيل والجهات الرقابية.',permissions:referencePermissions},
 {id:'airports',title:'المطارات',description:'قائمة المطارات المستخدمة في ترحيل الرحلات (ICAO/IATA).',permissions:['configure']},
 {id:'directive_authorities',title:'الجهات المصدرة للتوجيهات',description:'قائمة الجهات المصدرة المعتمدة للتوجيهات الإلزامية (FAA/EASA/GACA…)، تظهر مباشرة في نموذج التوجيه.',permissions:['configure']},
 {id:'ingest',title:'استقبال OOOI',description:'رموز استقبال آمنة من بوابات ACARS وقمرة القيادة، ونطاق الرسائل المقبولة.',permissions:['configure']},
 {id:'field',title:'تهيئة النظام',description:'الحقول والنماذج وسياسات المراجعة والتنبيهات والتقارير.',permissions:['configure']},
 {id:'team',title:'المستخدمون والصلاحيات',description:'إنشاء المستخدمين وإدارة حساباتهم وأدوارهم وحالة وصولهم والتفويضات.',permissions:['manage_members']},
 {id:'audit',title:'سجل التغييرات',description:'مراجعة الإضافات والتعديلات والجهة التي نفذتها.',permissions:['audit']},
 {id:'recovery',title:'النسخ والاستعادة',description:'النسخ والتحقق والتعافي وإدارة نافذة الصيانة.',permissions:[],ownerOnly:true}
];
export function permittedSettings(session:any){return settingsSections.filter(s=>s.ownerOnly?session?.isOwner===true:s.permissions.some(p=>session?.permissions?.includes(p)))}
export function settingsVisible(session:any){return permittedSettings(session).length>0}
// Tab order within sections follows the aviation maintenance lifecycle.
export const dailyNavigation=['dashboard','aircraft','usage','ad_directives','aircraft_certificates','leasing','repairpools','program','task','forecast','fleetplan','packages','resources','components','powerunits','execution','defects','fieldwork','corrections','acceptance','documents','technical','inventory','insights','reliability','notifications'];
export function mainNavigation(session:any){return [...dailyNavigation,...(session?.isOwner&&session?.authProvider==='local'?['services']:[]),...(session?.permissions?.includes('import_data')?['imports']:[]),...(settingsVisible(session)?['settings']:[])]}

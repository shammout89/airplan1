import type { ElementType } from 'react';
// Recommendation 5.1: shared constants extracted from page.tsx to reduce its size.
// These are imported by page.tsx, TaskTable, GlobalSearch, and other components that need
// the navigation labels, icons, or task status labels.

import {Plane,LayoutDashboard,ClipboardList,Settings2,History,Plus,Search,ArrowUpLeft,X,Check,SlidersHorizontal,Download,Activity,ChevronDown,ChevronLeft,UserCheck,PackagePlus,TrendingUp,Layers,Boxes,PackageCheck,PlaneTakeoff,FilePenLine,ClipboardCheck,BookOpen,CheckCircle2,ShieldCheck,FileBadge} from 'lucide-react';

export const labels:Record<string,string>={settings:'الإعدادات',services:'التكاملات ومراقبة التشغيل',notifications:'المتابعة والبريد',reliability:'الاعتمادية والاتجاهات',powerunits:'المحركات وAPU',defects:'الأعطال والمؤجلات',etl:'السجل التقني الإلكتروني (eTL)',technical:'المتطلبات الفنية',documents:'مكتبة الوثائق',inventory:'المخزون والمواد',imports:'الاستيراد والتبادل',insights:'التنبيهات والتقارير',recovery:'النسخ والاستعادة',dashboard:'نظرة عامة',aircraft:'الأسطول',task:'خطة الصيانة',field:'تهيئة النظام',audit:'سجل التغييرات',team:'المستخدمون والصلاحيات',program:'برنامج الصيانة',execution:'سجل التنفيذ',usage:'الرحلات والاستخدام',corrections:'التصحيحات المعتمدة',acceptance:'اختبارات القبول',forecast:'توقع الاستحقاقات',packages:'حزم العمل',resources:'موارد الصيانة',components:'المكونات والعمر',ad_directives:'التوجيهات الإلزامية',aircraft_certificates:'شهادات الطائرة',leasing:'عقود الإيجار واحتياطي الصيانة',return_package:'حزمة الإرجاع للمؤجّر',redelivery_cases:'إدارة انتقال الطائرات',repairpools:'أوامر الإصلاح ومجمعات المكونات',fieldwork:'العمل الميداني والأضرار',fleetplan:'محاكاة الأسطول والصحة'};

export const navigationIcons:Record<string,ElementType>={dashboard:LayoutDashboard,aircraft:Plane,usage:PlaneTakeoff,task:ClipboardList,program:BookOpen,forecast:TrendingUp,packages:Layers,resources:PackageCheck,components:Boxes,powerunits:Boxes,defects:ClipboardCheck,etl:ClipboardCheck,execution:CheckCircle2,corrections:FilePenLine,acceptance:ClipboardCheck,documents:BookOpen,technical:ClipboardCheck,inventory:Boxes,insights:Activity,reliability:Activity,notifications:Activity,services:Activity,imports:Download,settings:Settings2,ad_directives:ShieldCheck,aircraft_certificates:FileBadge,leasing:FileBadge,return_package:ShieldCheck,redelivery_cases:PackageCheck,repairpools:Boxes,fieldwork:ClipboardCheck,fleetplan:TrendingUp};

export const states:Record<string,string>={overdue:'مستحق / متجاوز',soon:'قريب الاستحقاق',ok:'ضمن الحدود',closed:'مغلق',withdrawn:'مسحوب بخطة انتقال',unknown:'غير محدد'};

// Re-export the icons that page.tsx uses in its own JSX, so page.tsx can import them
// from one place instead of importing from lucide-react separately.
export {Plane,LayoutDashboard,ClipboardList,Settings2,History,Plus,Search,ArrowUpLeft,X,Check,SlidersHorizontal,Download,Activity,ChevronDown,ChevronLeft,UserCheck,PackagePlus,TrendingUp,Layers,Boxes,PackageCheck,PlaneTakeoff,FilePenLine,ClipboardCheck,BookOpen,CheckCircle2};

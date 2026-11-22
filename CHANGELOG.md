# سجل التغييرات — AeroPlan

جميع التغييرات الجوهرية موثّقة في هذا الملف. التنسيق مستند إلى [Keep a Changelog](https://keepachangelog.com/ar/).

---

## [0.17.0] — 2026-11-21

إعادة هيكلة واجهة المستخدم وتبسيط الإجراءات وتحسين البنية البرمجية. 14 توصية من تقرير UI/UX منفّذة بالكامل.

### مُضاف

#### واجهة المستخدم
- **تبويبات نافذة الاعتماد** (توصية 4): نافذة `TaskApprovalDialog` مقسّمة على 4 تبويبات — القرار / التغييرات / الأدلة / السجل — مع عدّادات على كل تبويب. المعتمد يرى نصف المحتوى عند الفتح.
- **أيقونة قفل للحقول المقفلة** (توصية 8): حقول `readOnly` في نموذج الطائرة تعرض أيقونة قفل + tooltip مع سبب القفل، خلفية مميزة، ومؤشر `not-allowed`.
- **جدول مهام مضغوط** (توصية 9): `TaskTable` مستقل جديد — 4 أعمدة بدل 6، صفوف قابلة للتوسيع، تفاصيل ثانوية في شبكة 3 أعمدة.
- **إجراءات سريعة** (توصية 10): زر إجراء واحد بارز (الخطوة التالية المتوقعة) + قائمة منسدلة "إجراءات" للباقي، بدل 5 أزرار في كل صف.
- **دمج الأقسام** (توصية 1): القائمة الجانبية مختصرة من 27 شاشة إلى 8 أقسام مع تبويبات داخلية في منطقة المحتوى.
- **توجيه URL** (توصية 2): حالة التنقّل تُزامن مع رابط المتصفح — روابط قابلة للمشاركة، إشارات مرجعية، زر رجوع يعمل.
- **نموذج مهمة Wizard** (توصية 6): `TaskFormWizard` بثلاث خطوات — الهوية ← الحدود ← التفاصيل — مع شريط تقدّم وأزرار السابق/التالي.
- **تعديل ميداني** (توصية 7): النقر المزدوج على اسم المهمة أو الملاحظة الإدارية لتحريرها inline دون فتح النموذج الكامل.

#### الإجراءات والمنطق
- **مسار اعتماد ثنائي افتراضي** (توصية 3): `defaultTaskPolicy.routineMode` تغيّر من `three_person` إلى `two_person`. المهام الإدارية (الملاحظة الإدارية فقط) تتطلب معتمد مستقل واحد بدل 3 أشخاص. المسار الفني يبقى ثلاثياً.
- **اعتماد جماعي** (توصية 5): API جديد `POST /api/workflow/bulk` لتنفيذ نفس الانتقال على عدة مهام دفعة واحدة، مع نتائج لكل مهمة.

#### البنية البرمجية
- **تقسيم page.tsx** (توصية 5.1): استخراج `shared-constants.ts` و`ExecutionList.tsx` و`AircraftGrid.tsx` من `page.tsx` (تقليل 4.3KB).
- **طبقة بيانات** (توصية 5.2): `app/data-cache.ts` مع caching وrequest deduplication وpattern-based invalidation.
- **متجر Zustand** (توصية 5.3): `lib/nav-store.ts` للحالة المشتركة (الجلسة والتنقّل)، مع مزامنة من `page.tsx`.
- **أنواع TypeScript** (توصية 5.4): `lib/types.ts` بـ interfaces لكل الكيانات الأساسية (Aircraft, Task, Program, Execution, Assignment, Session).

### مُعدّل

- `lib/task-approval.ts`:
  - `defaultTaskPolicy`: `routineMode` → `'two_person'`، `combinedAcknowledged` → `true`، `procedureReference` → قيمة صالحة.
  - `normalizeTaskPolicy`: `procedureReference` مطلوب فقط لمسار `two_person` (ليس للثلاثي) — يحافظ على التوافق مع السياسات القديمة.
  - `validateTaskApproval`: legacy normalization فقط عند `w.legacy===true` (ليس `settingId==='default'`).
- `lib/task-approval-store.ts`: `currentTaskPolicy` تستخدم `legacy=false` دائماً (تحترم قيم الـ default).
- `app/components/TaskApprovalPolicy.tsx`: نص "السياسة الافتراضية" مُحدّث ليعكس المسار الجديد.
- `app/page.tsx`: استبدال inline `taskTable` بمكوّن `TaskTable` مستقل، استبدال نموذج المهمة المسطح بـ `TaskFormWizard`، إضافة `navSection()` و`inlineEdit()` و`bulkWorkflow()` و`computeBulkAction()`، مزامنة Zustand store.
- `app/globals.css`: إضافة CSS للتبويبات والأقفال والجدول المضغوط والـ Wizard والتعديل الميداني.

### مُصلح

- `tests/task-approval-policy.integration.mjs`: تحديث حالة اختبار كانت تفترض `procedureReference` فارغ في الـ default.
- `tests/task-approval-ui.integration.mjs`: تحديث فحوصات النص التي انتقلت من `page.tsx` إلى ملفات منفصلة (`lib/nav-url.ts`، `app/components/TaskFormWizard.tsx`).

### التوافق

- المهام الموجودة تحتفظ بسياستها المحفوظة عند الإنشاء (snapshot).
- المهام التاريخية (`legacy=true`) تبقى على مسار `three_person`.
- السياسات المحفوظة سابقاً بـ `routineMode='three_person'` و`procedureReference=''` تمر التحقق لأن `three_person` لا يتطلب `procedureReference`.

---

## [0.16.0] — 2026-11-16

- شاشة «بيانات الشركة وبدء الاستخدام» للمالك.
- تصحيح وصف تصدير البيانات المحملة في الواجهة.
- الإبقاء على مزايا 0.15.0 وقواعد حساب الاستحقاقات والحسابات والمصادقة والاعتماد القائمة.

---

## [0.15.0]

- سياسة اعتماد التخطيط (Task Approval Policy) مع مسارَين: ثلاثي وثنائي.
- بصمات محتوى SHA-256 وأثر قرارات كامل.
- متطلبات فنية منظّمة وربط الإجراءات بالأدلة.

---

## [0.13.0]

- دورة حياة المهمة (4 مراحل): إعداد ← اعتماد تخطيط ← تسجيل تنفيذ ← اعتماد تنفيذ.
- صندوق وارد الإجراءات (Action Inbox).
- قائمة جانبية مجمّعة (5 مجموعات).
- بحث سريع (Ctrl+K).

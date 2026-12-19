# P0-3 — MEL والأعطال المؤجّلة وجاهزية الطائرة

**التاريخ:** 2026-12-19
**المرجع:** `docs/AMOS_GAP_PLAN_AR.md` — البند P0-3.

## ما أُضيف

- **قائمة MEL (`mel_categories`)**: نوع إعدادات جديد (`code=list`) في `lib/settings.ts` مع `lib/mel.ts`.
  لكل بند: `code`، `category` (A/B/C/D)، `deferralDays` أو `deferralHours` (واحد على الأقل)،
  `dispatchCondition` إلزامي، `description` اختياري، `active`. لا حذف لبنود سابقة — التعطيل فقط.
  يُحرَّر من شاشة الإعدادات ← «فئات MEL» ويُخزَّن بنسخ إصدارات وتدقيق مثل بقية الإعدادات.
- **حقول العطل**: `melRef`، `melCategory`، `deferralDays`، `deferralHours`، `dueAt` (ISO UTC اختياري)،
  `dispatchCondition` في `normalizeDefect` و`lib/defects.ts`. الحقول اختيارية ولا تكسر السجلات القديمة.
- **جاهزية الطائرة** (`melReadiness` في `lib/mel.ts`): تُحسب من الأعطال المفتوحة وسجلات التأجيل المعتمدة دون أي تخزين جديد:
  - `airworthy`: لا أعطال مفتوحة.
  - `deferred`: كل الأعطال المفتوحة تحت تأجيل معتمد ضمن الحدود.
  - `grounded`: أي عطل حالته ضمن `defectBlockStatuses` (`open` / `overdue` / `unknown` / `needs_review`):
    عطل لم يُعالج أو يُؤجَّل، أو تأجيل متجاوز المهلة، أو هوية/عدادات تحتاج مراجعة.
  - الجاهزية ومنع الرحلات (`aircraftDefectWarnings`) يستخدمان القائمة نفسها `defectBlockStatuses`،
    فالعطل غير المعالج يمنع الرحلة ويُظهر الطائرة غير جاهزة حتى لو كان حقله الإرشادي `dueAt` مستقبليًا.
- **GET `/api/defects`**: يضيف `readiness` (لكل طائرة ضمن النطاق: الحالة، عدّادات، أقرب استحقاق، عناصر الأعطال)
  و`melCategories`. لا تغيير على `defects` أو `items` القائمة.
- **منع تجاوز المهلة دون إجراء موثق**:
  - التأجيل المعتمد المنتهي يظهر `overdue` في `defectOverview` وفي الجاهزية.
  - `normalizeDefect` يرفض طلب تمديد لمؤجل بلغ حده (كما كان).
  - ترحيل الرحلات يستخدم `aircraftDefectWarnings` القائم فيمنع الرحلات غير الموثقة.
  - حقول `dueAt` و`deferralDays`/`deferralHours` على العطل للمرجعية والعرض فقط؛ المهلة الملزمة هي ساعة التأجيل المعتمدة.
- **الواجهة**:
  - `app/components/Defects.tsx`: زر «قائمة MEL والجاهزية» يعرض حالة كل طائرة وعناصر MEL، وحقول MEL في نموذج بلاغ العطل، وقائمة بنود MEL.
  - `app/components/MelReadinessCard.tsx`: بطاقة في لوحة القيادة تجلب `/api/defects` وتعرض أعداد الصالح/المؤجل/غير الجاهز وكل طائرة مع `role="status"`.
  - `app/components/Configuration.tsx`: محرر «فئات MEL».
  - `lib/i18n-phrases.ts`: مفاتيح `pmel*` بالإنجليزية.

## القيود

- اختبار تكامل ببيانات اصطناعية فقط (`tests/mel.integration.mjs`).
- لم تُفحص الشاشات بصريًا في المتصفح.
- المهلة الملزمة للطيران هي ساعة التأجيل المعتمدة؛ `dueAt` على العطل حقل إرشادي للعرض لا يمنح إيفادًا ولا يمنع منعًا مستقلاً.
- قبول الشركة الحقيقية/التشغيلي واعتماد دليل MEL الرسمي يبقى معلقًا، و`finalClosure=false`.

# P0-2 — تكوين الطائرات وشجرة التركيب

**التاريخ:** 2026-12-18
**المسار:** `GET/POST /api/aircraft-configuration` والشاشة `app/components/AircraftConfiguration.tsx` داخل تبويب الأسطول.

## القراءة والتصدير (GET)

- `GET /api/aircraft-configuration` يعيد لكل طائرة ضمن نطاق المستخدم:
  - `tree`: شجرة التركيب (الجذر على الطائرة، والمكوّنات داخل التجميعات أبناء للأب).
  - لكل عقدة: `position` (موضع ATA)، `ata`، `category`، `condition`، `installationStatus` (`installed` / `removed`)، `installDate`، `removalDate`، حدود LLP، العمر المحسوب (`life`)، و`btbStatus` (`confirmed` / `gap` / `unknown`).
  - `uninstalled`: المكوّنات المعتمدة غير المركّبة مع تاريخ آخر تركيب وآخر إزالة وآخر طائرة.
- الاستعلام: `aircraftId` (اختياري، يُقيَّد بنطاق الطائرات)، `format=json|csv` (CSV بترميز UTF-8 مع BOM وترويسة أعمدة ثابتة `CONFIGURATION_COLUMNS`).
- لا حسابات جديدة: العمر يُحسب من `resolvedComponentLife` والحالة من `componentBtbStatus` القائمتين.

## التغيير (POST)

- `POST /api/aircraft-configuration` يُنشئ **طلب حركة مكوّن (مسودة)** عبر نفس تحقق `validatePlanning(c,'movement',…)` وصلاحية `edit_planning` و`manage_components` ونطاق الطائرات.
- الإجراءات: `install`، `remove`، `transfer`، `condition`؛ يمنع التركيب لمكوّن مركّب مسبقًا (على الطائرة نفسها أو غيرها) ويمنع إشغال موضع ATA.
- الاعتماد يبقى في `/api/planning` (إرسال ← مراجعة ← اعتماد) وهو الذي يحدّث `installation` والعدادات؛ لا مسار كتابة موازٍ.

## الواجهة

- `AircraftConfiguration` داخل تبويب الأسطول (`tab === 'aircraft'`) في `app/page.tsx`.
- اختيار طائرة أو كل الطائرات، جدول شجرة مع مسافة هرمية، أعمدة الموضع/ATA وتاريخ التركيب والعمر والحدود وBTB، وقسم غير المركّبة، وأزرار تحديث وتصدير CSV/JSON، ومنطقة حالة `role="status"` للأخطاء والرسائل.

## الاختبار والتحقق

- `tests/aircraft-configuration.integration.mjs`: تركيب عبر POST ثم اعتماد عبر planning ← ظهور المكوّن في الشجرة وCSV؛ محاولة تركيب على طائرة ثانية وهي مركّبة تُرفض ولا تضيف حركة؛ الإزالة تُخرجه من الشجرة وتظهره في غير المركّبة بتاريخ التركيب والإزالة؛ بعد الإزالة يُركّب على الطائرة الثانية؛ فلترة الطائرة وCSV؛ 404 لطائرة غير موجودة؛ منع viewer من الكتابة.

## الحدود

- بيانات اختبار اصطناعية؛ لم تُفحص الشاشة بصريًا في المتصفح ولا عبر NVDA في هذه الجولة.
- لا قراءة لشجرة التجميعات من مجموعات منفصلة غير `planning_items` (تُقرأ التجميعات الحالية فقط).
- `finalClosure` يبقى false.

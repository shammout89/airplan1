# P1-3 — تكلفة العمل لكل مهمة وحزمة عمل

## ما أُنجز

- **حقل `cost` اختياري** على المهام (`records` kind `task`) وحزم العمل (`planning_items` kind `package`)، بنية:
  `{currency, laborHours, laborRate, materialCost, componentId}`.
  - `currency`: رمز من 3 أحرف (افتراضي `USD`).
  - `laborHours`، `laborRate`، `materialCost`: غير سالبة.
  - `componentId`: اختياري؛ مرجع مكوّن واحد لتكلفة المواد.
- **`lib/work-cost.ts`**:
  - `normalizeWorkCost(raw, label)` يتحقق ويُطبِّع التكلفة (عملة، أرقام، مرجع مكوّن).
  - `workCostReport(db, scope, generatedAt)` يبني تقرير التكلفة من المهام المعتمدة وحزم العمل المعتمدة/المبدوة/المكتملة، ويحسب:
    - تكلفة العمل = `laborHours × laborRate`.
    - تكلفة المواد تُحتسب только إذا كان `componentId` يشير إلى مكوّن موجود ومعتمد ومركب على طائرة (بما في ذلك التجميعات عبر `componentAircraftId`).
    - إذا كان المكوّن غير موجود/غير معتمد/غير مركّب، تُستبعد تكلفة المواد ويُذكر في `excludedComponents`.
    - إجمالي التكلفة = تكلفة العمل + المواد المحتسبة.
  - `workCostInsight(report)` يجهّز صفوفًا وأعمدة `WORK_COST_COLUMNS` للواجهة.
  - `totals` مجمّعة لكل عملة (لأن التحويل بين العملات غير مدعوم).
  - `summary` (المجاميع المسطّحة) تُملأ فقط عندما توجد عملة واحدة.
- **`lib/record-write.ts`**: تحقق/تطبيع `data.cost` للمهمة (`validate` بعد حدود المهمة).
- **`lib/planning-context.ts`**: تحقق/تطبيع `raw.cost` لحزمة العمل (`data.cost`).
- **`app/api/insights/route.ts`**: تقرير مدمج `?report=work-cost` (JSON أو CSV) مع `AeroPlan-work-cost.csv`، معالجة خاصة قبل البحث في التقارير المحفوظة.
- **`app/components/Planning.tsx`**: حقول التكلفة في نموذج حزمة العمل.
- **`app/components/TaskFormWizard.tsx`**: حقول التكلفة (العملة، ساعات، سعر، مواد، مكوّن) في الخطوة 3.
- **`app/page.tsx`**: تمرير `components` إلى `TaskFormWizard`.
- **`app/components/Insights.tsx`**: زر «تكلفة العمل» (`view('work-cost')`) وإشعار إجمالي `ins.workCostTotal` عند وجود `summary.totalCost`.
- **`lib/i18n-phrases.ts`**: مفاتيح `cost.*` و`ins.workCost` و`ins.workCostTotal` بالإنجليزية.

## قواعد الاعتماد (approved-only)

- المهام: `reviewState='approved'` وليست `withdrawn`.
- حزم العمل: حالة `approved` أو `started` أو `completed`.
- التكاليف غير المعتمدة تُحتسب في `summary.ignoredUnapproved` فقط ولا تدخل الإجمالي.

## الاختبارات المنفذة

- `bun tests/work-cost.integration.mjs` — 48 فحصًا، exit 0: مهمّة معتمدة بمكوّن مركّب، مهمّة معتمدة بمكوّن غير مركّب (استبعاد مواد)، مهمّة مسودة، حزمة عمل معتمدة/مسودة، رفض تكاليف غير صالحة (400)، تقرير JSON/CSV مطابق.
- `bun tests/planning.test.mjs` — 89 فحصًا، exit 0.
- `bun tests/ux-planning-security.integration.mjs` — 24 فحصًا، exit 0.
- `bun x tsc --noEmit` — exit 0.
- `bun tests/i18n-english.test.mjs` — 4211 سلسلة، 0 فشل.
- `bun run build` — Build complete.
- فحص ألوان hex في الملفات المعدّلة (UI/lib): لا مخالفات.

## القيود

- اختبار تكامل ببيانات اصطناعية فقط؛ لم تُفحص شاشات التكلفة بصريًا في المتصفح.
- التكلفة تقديرية وليست قيدًا محاسبيًا؛ لا تحويل بين العملات.
- ربط تكلفة المواد بمكوّن واحد فقط (`componentId`).
- التغييرات غير ملتزمة وغير مرفوعة بعد.
- قبول الشركة الحقيقية/التشغيلي يبقى معلقًا، و`finalClosure=false`.

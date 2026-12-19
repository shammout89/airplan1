# P1-5 — حجز التوقف (Hangar/Check planning)

## ما أُنجز

- **`lib/hangar-planning.ts`**: `normalizeHangarBooking` (aircraftId, title, checkType, start/end ISO, notes)، `hangarOverlap`، `hangarTatHours`، `findHangarConflict`.
- **`app/api/hangar-planning/route.ts`**: GET (حجوزات + طائرات، فلترة aircraftId، نطاق الطائرات)، POST create (conflict → 400) و cancel (edit_planning).
- **`app/components/HangarPlanning.tsx`**: نموذج إنشاء حجز، جدول/خط زمني مرتب بالبداية، إلغاء، TAT.
- **`app/page.tsx`**: تركيب `HangarPlanning` في تبويب الأسطول.
- **`lib/i18n-phrases.ts`**: مفاتيح `hp.*` الإنجليزية.
- **`tests/hangar-planning.integration.mjs`**: 14 فحصًا (إنشاء، تعارض → رفض، غير متداخل → قبول، ظهور على الخط الزمني، إلغاء).

## الاختبارات المنفذة

- `bun tests/hangar-planning.integration.mjs` — 14 فحصًا، exit 0.
- `bun x tsc --noEmit` — exit 0.
- `bun tests/i18n-english.test.mjs` — 4231 سلسلة، 0 فشل.
- `bun run build` — Build complete.

## القيود

- بيانات اختبار اصطناعية فقط؛ لم تُفحص شاشة HangarPlanning بصريًا في المتصفح.
- تقدير TAT بسيط (end-start) دون أخذ قدرة الورش/الموارد.
- التغييرات غير ملتزمة وغير مرفوعة؛ `finalClosure=false`.
- قبول الشركة الحقيقية/التشغيلي يبقى معلقًا.

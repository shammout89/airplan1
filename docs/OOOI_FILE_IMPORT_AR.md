# P0-1 — استيراد OOOI من ملف CSV و TAH/TAC ومصدر الرحلة

**التاريخ:** 2026-12-18
**المسار:** نفس `POST /api/ingest/oooi` برمز استقبال OOOI (`Authorization: Bearer aero_…`).

## ملف CSV

- الترويسة: `Content-Type: text/csv` وجسم CSV (UTF-8، BOM مسموح).
- الأعمدة المطلوبة: `registration, flightNumber, from, to, out, off, on, in`.
- أعمدة اختيارية: `cycles, reference, externalId, sectorKey, notes, tah, tac, confirmOpening, openingAsOf`.
- كل صف قطاع مكتمل: غياب أي وقت من الأوقات الأربعة يرفض الملف كله برقم الصف.
- تكرار الصف داخل الملف أو تكرار `externalId` يرفض الملف.
- الحد 1–200 صف، ونفس حد الحجم والتوقيع والرمز ودفتر الاستقبال للعقد الكنسي.
- إعادة إرسال الملف نفسه بعد الترحيل تُرجع `duplicate` بلا رحلة ثانية (`integration_event` هو الحارس).

## TAH/TAC

- حقلا اختياريان: `tah` (إجمالي ساعات الطائرة بعد القطاع) و`tac` (إجمالي دورات الطائرة بعد القطاع).
- يُخزَّنان في سجل الرحلة، ويُتحقق منهما في `postActualFlight` مقابل الرصيد المحسوب بعد الرحلة:
  - فرق `tah` أكبر من 0.01 ساعة → الرسالة تفشل (`failed`) ولا تتحرك العدادات.
  - اختلاف `tac` عن الدورات المحسوبة → فشل بنفس الأسلوب.
- عدادات المحركات/APU المركّبة تُحدَّث تلقائيًا من القطاع كما في الترحيل القائم.

## مصدر الرحلة

- رحلة OOOI تُسجَّل بـ`source = "ACARS"` و`evidenceRef = externalId`، و`approvalStatus = "auto"`.
- يظهر المصدر ومرجع الإثبات في سجل الرحلة وفي تفاصيل الرحلة.

## التحقق

- `tests/oooi-file-import.integration.mjs` (39 فحصًا): استيراد CSV كامل وتحديث العدادات، مصدر الرحلة، التكرار الآمن، رفض الناقص/العمود الناقص/الصفوف المكررة، ورفض TAH/TAC غير المطابق دون انزلاق العدادات.
- `tests/oooi.test.mjs` (54 فحصًا): قبول TAH/TAC في العقد وحمل `source`/`evidenceRef`.
- الاختبارات القائمة: `oooi-ingest` 56، `acars-oooi-connection` 27، `oooi-partial` 49، `operations.test` 43، `acars.integration` 15.
- `bun x tsc --noEmit` = 0؛ `bun tests/i18n-english.test.mjs` = 4125/0؛ `bun run build` = Build complete.

## حدود

- بيانات اختبار اصطناعية؛ لا اتصال فعلي ببوابة ACARS/SFTP في هذه الجولة.
- لا قراءة مباشرة من SFTP؛ الملف يُرسل بـPOST من مهمة cron/وسيط.
- عدادات المحركات/APU المرسلة كقيم صريحة غير مدعومة بعد؛ تُشتق تلقائيًا من القطاع.
- `finalClosure` يبقى false.

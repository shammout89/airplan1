# P2 #15 — الرموز التصميمية (Design tokens) 0.52.0

**التاريخ:** 26 نوفمبر 2026 · **الحالة:** نُفِّذ على الجانب البرمجي؛ **التحقق البصري غير منفَّذ** (لا متصفح).

## المشكلة المقاسة

قبل العمل: **54** لوناً سداسياً (hex) مكتوباً حرفياً في ثمانية ملفات TypeScript/TSX، و**716** لوناً في `app/globals.css` بـ**389** قيمة مميزة. كل قيمة في المكوّنات كانت مكرّرة يدوياً، فأي تعديل لون يتطلب بحثاً واستبدالاً في عدة ملفات بلا مصدر واحد.

## ما نُفِّذ

1. **`lib/design-tokens.ts`** — 17 رمزاً دلالياً بقيم **مطابقة حرفياً** لما كان مكتوباً، لذا لا يتغيّر أي لون معروض:
   `muted`, `danger`, `warning`, `success`, `neutral`, `info`, `body`, `hint`, `brand`, `brandText`, `warningText`, `warningSurface`, `warningBorder`, `divider`، و`print` (`ink`, `rule`, `head`) لتقرير الطباعة المستقل. مع نوعي `ColorToken` و`PrintColorToken`.
2. **استبدال كل الـ54 موضعاً**: `AircraftCertificates` (17)، `AirworthinessDirectives` (13)، `AssemblyWizard` (11)، `PowerUnits` (6)، `AircraftGrid` (2)، `Planning` (1)، `Reliability` (1: `stroke` في مخطط الاعتمادية)، و`app/api/frozen-reports/route.ts` (3 ألوان تقرير الطباعة).
3. **بوابة `scripts/design-tokens.mjs`** (`npm run check:tokens`):
   - **صفر** hex خام في `app/**` و`lib/**` (‎.ts/.tsx) خارج `lib/design-tokens.ts` → تفشل برسالة `file:line`.
   - رموز فريدة ≥ 14 وقيم سداسية من ستة أرقام.
   - `app/globals.css`: عدد المواضع لا يزيد عن **716**، وعدد القيم المميزة = **389**، و**بصمة SHA-256 لمجموعة القيم** (`a122ab1c…`) مثبتة في `scripts/design-tokens-baseline.json` — أي لون جديد أو محذوف يغيّر البصمة ويفشل حتى يُحدَّث الملف بقرار صريح.
4. **`tests/design-tokens.test.mjs`** (8 فحوص) مسجّل في `selfhost/test.mjs`، لذا يعمل داخل `npm run test:coverage`؛ و**`npm run check:tokens`** أُضيف إلى CI بعد `check:consistency`.

## خطأ حقيقي كشفته البوابة

الاستبدال الأول في `app/api/frozen-reports/route.ts` وضع `${COLORS.print.ink}` داخل نص **مفرد التنصيص**، فصار HTML الطباعة يحتوي حرفياً `${COLORS.print.ink}` بدل اللون — أي تدهور فعلي في تقرير مُجمَّد. كشفه تحذير eslint (`COLORS is defined but never used`) بعد أن نجحت اختبارات التقارير، فأُعيد كتابة المواضع الثلاثة بربط نصي (`'+COLORS.print.ink+'`)، والآن التحقق: `eslint` = 0 تحذيرات جديدة، `tsc` = 0، واختبارات التقارير 56 ناجحة.

## الأدلة المنفَّذة

| الأمر | النتيجة |
| --- | --- |
| `npm run check:tokens` | نجح — 17 رمزاً، 0 hex خام، 8 ملفات تستوردها، CSS مجمّد 716/389 |
| اختبار الفشل | ملف مؤقت فيه `'#123456'` → فشل: `lib/__hex-probe.ts:1 uses the raw colour #123456` (exit 1)، ثم حُذف ونجح |
| `node tests/design-tokens.test.mjs` | 8 فحوص |
| `npx tsc --noEmit` | 0 |
| `npm run lint:gate` | 3247/194 (لا زيادة) |
| `npm run build:docker` | نجح — بصمة `a09c82d4…` (376 ملفاً) |
| `npm run test:coverage` | **نجح**: 0 فشل، 281 فحص HTTP، التغطية 75.09% |
| `npm run coverage:gate` | نجح |
| `certificates` / `airworthiness-directives` / `assemblies` / `reporting` / `reliability-statistics` | 181 / 31 / 108 / 56 / 17 — كلها ناجحة (هي المكوّنات التي تغيّرت) |

## الحدود (بصراحة)

- **لا تحقق بصري**: لم يُفتح متصفح، ولم تُقارن لقطات قبل/بعد. القيم متطابقة نصياً، لكن أثر التنسيق الفعلي (تباين، ثيم فاتح/داكن إن وُجد) غير مُثبت.
- **CSS لم يُحوَّل إلى متغيرات**: 716 موضعاً و389 قيمة في ملف واحد لا يمكن تحويلها بأمان بلا مراجعة بصرية. البوابة تُجمّد الوضع بدل إصلاحه؛ التقليل التدريجي ممكن لاحقاً (يُخفَّض السقف مع كل دفعة).
- الألوان في `globals.css` لا تشترك تقنياً مع `lib/design-tokens.ts` (لا يمكن لملف CSS استيراد ثوابت TypeScript بلا خطوة توليد)؛ لذلك الجانبان محكومان بقاعدتين منفصلتين وموثّقتين.
- لا فحص على Windows أو Docker image؛ لم تُشغَّل `AEROPLAN_HTTP_DOCKER=1`.

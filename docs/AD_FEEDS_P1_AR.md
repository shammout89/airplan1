# P1-1 — استيراد منشورات الصلاحية الجوية (AD/SB) وتصدير المصفوفة

## ما أُنجز

- **استيراد حزمة CSV** في `lib/ad-publications.ts` عبر `parseAdPublicationCsv`:
  - يعيد استخدام `parseCSV` من `lib/excel-reader.ts` (دعم الاقتباس وCRLF وBOM).
  - حد أقصى: 50 منشورًا و1 ميجابايت للملف.
  - ترويسة إلزامية: `authority`, `directiveNumber`, `issueDate`, `subject`, `complianceMethod`, `sourceReference`، مع أسماء بديلة شائعة (`agency`, `issuedBy`, `number`, `adNumber`, `type`, `models`, `model`).
  - عمود غير معروف أو مكرر أو صف لا يطابق عدد الأعمدة يُرفض برسالة واضحة.
  - `directiveType`: `AD` → `ad`، `SB` → `sb_mandatory` (Service Bulletins منفصلة عن AD).
  - `applicableModels` مفصولة بـ `;` أو `|`؛ `msnFrom`/`msnTo` رقمان عند صلاحيتهما.
- **مسارات API** في `app/api/airworthiness-directives/publications/route.ts`:
  - `csv-preview`: يتحقق من كل صف، يبني مرشّحي الانطباق عبر `matchAdPublication` (`adEffectivity`)، يكشف الأرقام المكررة المخزنة، ولا يكتب شيئًا.
  - `csv-import`: يدرج الصفوف الصالحة عبر `importAdPublications`، يتخطى الأرقام المكررة دون استبدال، ويعيد `imported`/`skipped`/`failed`.
  - الصلاحية: `manage_technical` عبر `requirePermission`، وفحص Origin وwrite gate كما في بقية المسارات.
- **تصدير مصفوفة CSV** في `app/api/airworthiness-directives/compliance/route.ts`:
  - `GET /api/airworthiness-directives/compliance?format=csv` يعيد CSV بـ UTF-8 BOM عبر `adMatrixCsv` القائم (مع `?lang=en` للتسميات الإنجليزية)، وتبقى الاستجابة JSON بدون `format`.
- **الواجهة** في `app/components/AirworthinessDirectives.tsx`:
  - حقل CSV داخل حوار الاستيراد مع زرّي «مراجعة CSV» و«إدراج CSV»، وجدول ملخص للصفوف (جديد/مكرر/خطأ مع أعداد الانطباق).
  - رابط «تصدير المصفوفة CSV» في شريط الأدوات.
  - مفاتيح `adCsv.*` الإنجليزية في `lib/i18n-phrases.ts`.

## الاختبارات المنفذة

- `bun tests/ad-publications-csv.integration.mjs` — 47 فحصًا، exit 0: معاينة CSV لصفوف AD وSB مع مرشّحي الانطباق (منطبق/غير منطبق/MSN غير مسجل)، تخطي المكرر عند الإعادة دون تغيير العدد، صف غير صالح، ترويسة ناقصة، حد 50 صفًا، صلاحية 403، وتصدير مصفوفة CSV.
- `bun tests/ad-publications.integration.mjs` — 12 فحصًا، exit 0 (JSON الحالي دون تغيير).
- `bun tests/ad-publications.test.mjs` — 17 فحصًا، exit 0.
- `bun x tsc --noEmit` — exit 0.
- `bun tests/i18n-english.test.mjs` — 4198 سلسلة، 0 فشل.
- `bun run build` — نجح.

## القيود

- اختبار التكامل ببيانات اصطناعية فقط؛ لم تُفحص شاشة CSV بصريًا في المتصفح.
- الترويسة العربية في `adMatrixCsv` تبقى عربية؛ `lang=en` يغيّر التسميات المشتقة فقط.
- استيراد CSV لا يستبدل رقمًا قائمًا ولا ينشئ إصدارًا جديدًا تلقائيًا؛ ربط الإصدارات يبقى من شاشة التوجيهات.
- قبول الشركة الحقيقية/التشغيلي يبقى معلقًا، و`finalClosure=false`.

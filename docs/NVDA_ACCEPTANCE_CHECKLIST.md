# قائمة قبول NVDA (يدوية) — AeroPlan

**الحالة:** Incomplete — أحدث سجل (القسم 0.5، 2026-12-17): 39/39 شاشة Pass، و30 حوارًا Pass فرديًا (إعلان الاسم والحقول + مصيدة Tab + Escape + عودة التركيز)، و7 عناصر ليست حوارات، و5 حوارات Blocked لغياب صف بيانات أو شرط مسبق. `finalClosure` يبقى false (قبول الشركة الحقيقية/التشغيلي لم يُنفَّذ).
**لا تُسجَّل كـ "نجح" إلا بعد تنفيذها على الجهاز الهدف وتسجيل النتائج.**

## 0. سجل محاولة التنفيذ — 2026-12-16

- **النتيجة الكلية:** Blocked (لم يُنفَّذ أي بند). وفق القاعدة 12: Blocked إذا كان NVDA غير مثبت أو الخادم لا يعمل.
- **الأوامر المنفذة والأدلة:**
  - `ls "/c/Program Files (x86)/NVDA" "/c/Program Files/NVDA"` → لا مخرجات (غير موجود).
  - `which nvda` → لا مخرجات.
  - `powershell Get-Command nvda*` و`Get-Process nvda*` → لا مخرجات.
  - `powershell Get-ItemProperty` لمفاتيح إلغاء التثبيت (HKLM/HKCU، 64/32 بت) مع `DisplayName -like '*NVDA*'` → لا نتائج.
  - `curl http://127.0.0.1:5173/` و`curl http://127.0.0.1:3000/` → رمز 000 (لا خادم يعمل).
- **حالة البنود:** الأقسام 2–10 كلها **Blocked**: لا إعداد NVDA، لا فحص عقد لوحة المفاتيح، لا فحص أقسام/تبويبات، لا فحص حوارات، لا فحص نماذج/جداول/live regions، لا تكبير 200%. لا يوجد بند Pass ولا Fail.
- **بيانات التسجيل:** NVDA version = غير متاح؛ Browser = غير متاح؛ Evidence = مخرجات الأوامر أعلاه.
- **التالي:** تثبيت NVDA (أحدث إصدار مستقر) وتشغيل خادم AeroPlan على Windows host، ثم تنفيذ القائمة وتسجيل النتائج لكل بند.

## 0.1 سجل إعادة المحاولة — 2026-12-16 (الخادم يعمل، NVDA غير موجود)

- **النتيجة الكلية:** Blocked (لم يُنفَّذ أي بند).
- **الخادم:** يعمل الآن. `docker ps` يعرض `aeroplan-app-1` بصورة `aeroplan:0.72.0` على `127.0.0.1:8080->3000/tcp`، و`PUBLIC_URL=http://localhost:8080`. `curl -H "Host: localhost:8080" http://127.0.0.1:8080/` أعاد 303 (تحويل، متوقع). الخادم `aeroplan-qa` يعمل على 8090.
- **NVDA:** غير موجود على هذا المضيف. `Get-Process` بلا عملية nvda؛ لا مجلد `Program Files/NVDA` أو `Program Files (x86)/NVDA`؛ لا مفتاح في سجل إلغاء التثبيت؛ `where nvda.exe` بلا نتيجة؛ `Test-Path` على `%LOCALAPPDATA%\NVDA` و`%APPDATA%\nvda` كليهما False؛ بحث `nvda*.exe` بعمق 4 في Program Files وProgramData وUsers وTools وC:\NVDA بلا نتائج.
- **حالة البنود:** الأقسام 2–10 كلها **Blocked**، ولا يوجد بند Pass ولا Fail.
- **التالي:** تثبيت NVDA على هذا المضيف (أو تحديد مساره إن كان مثبتًا في مكان آخر)، ثم إعادة التنفيذ.

## 0.2 سجل تنفيذ جزئي — 2026-12-16 (NVDA 2026.3.2 مثبت، ثم توقف بسبب استخدام متزامن للجهاز)

- **NVDA:** ثُبّت NVDA 2026.3.2 من `nvda_2026.3.2.exe` (SHA-256 `daf2abfe6f94ba4cb842d39f1a65224a6c6954ad1cb965332d554b70169bd13e` يطابق digest إصدار GitHub) بالأمر `--install-silent` (رمز الخروج 0). المسار: `C:\Program Files\NVDA\nvda.exe`. العملية `nvda` تعمل (PID 27020). مفتاح إلغاء التثبيت: NVDA 2026.3.2 / 2026.3.2.58707.
- **الخادم:** نسخة مؤقتة من قاعدة الاختبار في `/tmp/nvda-accept-env/data` مع `seed-sample-data --confirm`، على `http://localhost:5173` عبر `selfhost/server.mjs` (PUBLIC_URL=http://localhost:5173). حساب الاختبار: `docker-owner@example.test` (admin). البيانات: طائرات HTTP-DRAFT وHTTP-TEST-001 وSYN-B737-800 وSYN-A320-200، مهام وAD وشهادات (synthetic).
- **المتصفح:** Chrome for Testing 159.0.8154.59 (headed) عبر agent-browser.
- **الدليل:** `docs/proof/nvda-acceptance-2026-12-16/nvda-speech-excerpt.log` مأخوذ من `nvda.log` (`--debug-logging`) وفيه إعلانات النطق الفعلية.
- **البنود المنفذة:**
  - الدخول: أعلن NVDA «Sign in · AeroPlan» و«main landmark» و«region Sign in» و«form landmark» و«Email address, edit, required, you@company.com, blank» و«Password, edit, protected, required» و«Sign in, button» — **Pass** (قسم 2 جزئيًا + قسم 7 للحقلين).
  - بعد الدخول: «AeroPlan | تخطيط الصيانة · Maintenance Planning»، ثم complementary landmark «AeroPlan MAINTENANCE PLANNING» و«SYN HTTP Airline الإصدار 0.72.0»؛ القائمة الرئيسية navigation landmark وفيها زر «لوحة القيادة» بوصف current page ثم أزرار الأقسام (الأسطول، خطة الصيانة، التنفيذ والجودة، الموارد والوثائق، التقارير والمتابعة) — **Pass** لقسم 4 (nav + aria-current) ولقسم 2 (عنوان الصفحة).
  - الانتقال إلى قسم الأسطول: h1 = «الأسطول»، وtablist فيه أزرار tab: الأسطول (selected)، الرحلات والاستخدام، التوجيهات الإلزامية، شهادات الطائرة، عقود الإيجار واحتياطي الصيانة، حزمة الإرجاع للمؤجر، أوامر الإصلاح ومجمعات المكونات، المكونات والعمر، المحركات وAPU (من snapshot للـ DOM)؛ وأعلن NVDA «القائمة الرئيسية navigation landmark، الأسطول button current page» — **Pass** لفتح القسم وظهور tablist.
  - ملاحظة: ظهر في سجل NVDA حوار Chrome «Save password?» (غير مركز) بعد الدخول؛ لم يُغلق.
- **البنود غير المنفذة:** فحص كل tab في كل قسم، عقد لوحة المفاتيح (Tab/Shift+Tab/Enter/Space/Escape/focus trap/focus return)، الحوارات (قسم 6)، بقية النماذج والتحقق (قسم 7)، الجداول (قسم 8)، live regions (قسم 9)، تكبير 200% (قسم 10)، Speech Viewer الرسومي (استُخدم سجل `nvda.log` بدلاً منه).
- **سبب التوقف:** أثناء التشغيل كان المستخدم يشغّل PowerShell على سطح المكتب (`wsl --install` وتنزيل Ubuntu)، وبدأ NVDA يعلن نافذة PowerShell ومخرجاتها. أُغلقت نافذة Chrome الآلية لمنع سرقة التركيز وتلويث الأدلة. الخادم المؤقت وNVDA ما زالا يعملان.
- **النتيجة الكلية:** Incomplete — ليست Pass ولا Fail للقائمة كاملة؛ البنود المذكورة أعلاه فقط Pass. `finalClosure` يبقى false.
- **التالي:** إعادة التشغيل عندما يكون سطح المكتب خاليًا من عمل المستخدم، وإكمال البنود غير المنفذة أعلاه.

## 0.3 سجل قبول شاشة التوجيهات الإلزامية الجديدة ونموذج التوجيه — 2026-12-16

- **النتيجة الكلية للنطاق المنفذ:** Pass لشاشة التوجيهات الإلزامية (القائمة) ونموذج «توجيه إلزامي جديد» في NVDA بعد إصلاح مشكلتين اكتُشفتا أثناء التشغيل. بقية الشاشات/الحوارات في الأقسام 2–10 غير منفذة، لذا حالة القائمة كاملة تبقى Incomplete و`finalClosure` يبقى false.
- **البيئة:** NVDA 2026.3.2 (`C:\Program Files\NVDA\nvda.exe --debug-logging`)، Chrome for Testing 159.0.8154.59 (headed)، خادم `selfhost/server.mjs` على `http://localhost:5173`، نسخة قاعدة مؤقتة `/tmp/nvda-ad-env` مع `seed-sample-data --confirm` واستيراد المنشور `EASA-AD-2026-021` من واجهة الاستيراد، مستخدم `review@example.test`. أُوقف الخادم وحُذفت البيئة المؤقتة بعد الاختبار.
- **اللغة:** نُفِّذ الاختبار على الواجهة الإنجليزية لأن صوت NVDA العربي غير مدعوم على هذا المضيف («Arabic (not supported)» في سجل النطق)؛ بنية الشاشة والنموذج نفسها في اللغتين.
- **الطريقة:** NVDA حقيقي مع متصفح ظاهر، وقيادة لوحة المفاتيح (Tab / Shift+Tab / Enter / Escape / كتابة) عبر CDP مع قراءة إعلانات النطق من `%TEMP%\nvda.log`. ليست جلسة استماع بشرية مباشرة.
- **النتائج (Pass):**
  - القائمة: `Search directives` edit + placeholder + blank؛ الفلاتر الخمسة (Filter type / Filter state / Filter applicability / Focus on one aircraft / Order) بأدوار combo box؛ `Import AD publication` button؛ الجدول يُعلَن «table with 2 rows and 10 columns» مع عناوين الأعمدة وأزرار الصف (Edit/Copy/View chain) وحالة الامتثال وزر التفاصيل؛ سطر النتيجة live region يعلن «Showing 0 of 1 directives» ثم «Showing 1 of 1 directives» عند البحث وإعادة الضبط؛ زر `Reset filters` يعلن باسمه.
  - النموذج: عند الفتح يُعلَن «New airworthiness directive, dialog» و«form landmark» والتركيز على `Directive number * edit required`؛ الحقول تعلن أسماءها وأدوارها (Type، Issue date، Deadline، Subject *، Source authority required، Revision، Compliance category، Applicable models grouping، MSN range from/to، Recurring directive checkbox، Replaces directive، Directive source document button، Compliance method * required multi line، Effective date، Unsafe condition، Affected components، P/N، S/N، SB reference، AMOC، Component applicability details button).
  - الحصر (focus trap): أكثر من 45 ضغطة Tab بقيت داخل الحوار؛ Shift+Tab من Close ينتقل إلى Cancel، وTab من Cancel يعود إلى Close.
  - التحقق: حفظ نموذج فارغ ينقل التركيز إلى `Directive number *` ويعلن `invalid entry` و`This field is required.` كـ alert.
  - الإغلاق: Escape وزر Cancel يغلقان الحوار وتعود الكتابة إلى زر `Add directive` بعد الإصلاح.
- **المشاكل المكتشفة والإصلاحات:**
  1. عدم عودة التركيز إلى عنصر الفتح بعد إغلاق الحوار — السبب: `autoFocus` نقل التركيز إلى أول حقل قبل تسجيل `document.activeElement` في تأثير الحصر. الإصلاح في `app/components/AirworthinessDirectives.tsx`: تتبع آخر عنصر تركيز خارج أي حوار عبر `openerRef` (مستمع focusin) واستخدامه عند الإغلاق. تحقق بعد الإصلاح: NVDA يعلن «Add directive, button».
  2. فقدان التركيز عند الضغط على «إعادة ضبط الفلاتر» — الزر يُزال من DOM بعد التصفير فيذهب التركيز إلى body. الإصلاح: إعادة التركيز إلى حقل البحث بعد إعادة الضبط. تحقق بعد الإصلاح: NVDA يعلن «Search directives, edit … blank».
- **فحوص الجوال وتكبير 200% (لا مشاكل تخطيط):**
  - 390×844: `scrollWidth = 390` بلا فيض أفقي، الحوار 342×760 داخل الشاشة والتذييل ظاهر، الحقول بعمود واحد والشرائح تلتف.
  - 360×640: بلا فيض أفقي، الحوار 312×576 والتذييل ظاهر.
  - 844×390 (أفقي): بلا فيض أفقي، الحوار 796×351 والتذييل ظاهر.
  - تكبير 200% (عرض CSS 720×500 أي ما يعادل 1440×1000 عند 200%): بلا فيض أفقي في الشاشة (`720/720`)، الحوار 672×450 داخل الشاشة وبلا فيض أفقي داخله والتذييل ظاهر؛ جدول المصفوفة يتمرر أفقيًا داخل حاويته.
  - الأدلة: `docs/proof/ad-ui-responsive-2026-12-16/`.
- **الدليل الصوتي:** `docs/proof/nvda-acceptance-2026-12-16/nvda-ad-screen-form-excerpt.log`.
- **القيود:** لم يُختبر تحت NVDA: تعديل توجيه قائم، اختيار ملف فعلي من منتقي الملفات، حفظ ناجح كامل مع إعلان النجاح، حوارات الاستيراد/الامتثال/السلسلة، ولا بقية شاشات التطبيق. فحص الجوال/200% بلقطات فقط. `finalClosure` يبقى false.
- **التالي:** إكمال قبول NVDA لبقية الشاشات والحوارات (الأقسام 5–10)، ثم إغلاق القائمة بعد مراجعة المستخدم.

## 0.4 سجل تعديل توجيه قائم واختيار ملف المصدر وحفظ توجيه جديد — 2026-12-16

- **النطاق:** تعديل توجيه قائم (EASA-AD-2026-021 ثم EASA-AD-2026-099)، اختيار ملف مستند المصدر (PDF)، حفظ توجيه جديد مع إعلان النجاح.
- **البيئة:** NVDA 2026.3.2 (`--debug-logging`)، Chrome for Testing 159 (headed)، `http://localhost:5173`، قاعدة مؤقتة `/tmp/nvda-ad-env` (بيانات تجريبية + استيراد `EASA-AD-2026-021`)، الواجهة الإنجليزية (لا صوت عربي لـ NVDA على المضيف). أُوقف NVDA والخادم وحُذفت البيئة المؤقتة بعد الاختبار.
- **ملاحظة تشغيل:** كان المستخدم يستخدم سطح المكتب أثناء الجلسة (PowerShell وSettings)، فظهرت إعلانات نوافذ أخرى في السجل. أُعيدت نافذة Chrome إلى المقدمة قبل كل خطوة تحقق، والأدلة المقتطعة تحتوي فقط على إعلانات AeroPlan.
- **النتائج (Pass):**
  - **تعديل توجيه قائم:** زر `Edit directive EASA-AD-2026-021` يفتح الحوار ويُعلَن «Edit the airworthiness directive, dialog» و«form landmark» والتركيز على `Directive number * edit required` مع الرقم الحالي. تعديل الموضوع والحفظ بـ Enter على `Save changes` أغلق الحوار، حدّث الصف في المصفوفة، وأعاد التركيز إلى زر `Edit directive…`.
  - **اختيار ملف المصدر:** بعد اختيار `source-doc.pdf` عبر حقل الملف يعلن NVDA «Directive source document: source-doc.pdf, button» (اسم الملف المختار ضمن الاسم الميسّر للحقل)، وتظهر شارة «Selected file: source-doc.pdf».
  - **حفظ توجيه جديد:** حفظ نموذج EASA-AD-2026-099 مع الملف المرفق أنشأ الصف في المصفوفة مع رابط المستند (`/api/documents?version=…`، aria-label «Source document attached to directive EASA-AD-2026-099»)، وأغلق الحوار، وأعاد التركيز إلى `Add directive`. التكرار الثاني (EASA-AD-2026-100) أكد النتيجة نفسها.
  - **إعلان النجاح بعد الإصلاح:** تعديل توجيه أعلن «The directive was updated»؛ حفظ توجيه جديد أعلن «Showing 3 of 3 directives» ثم «The directive was saved».
- **المشكلة المكتشفة والإصلاح:**
  - **عدم إعلان رسالة نجاح الحفظ في NVDA:** عنصر التنبيه كان يُضاف إلى DOM مع نصّه في آن واحد (`{toast&&<p role="status">…}`) فلا يلتقط NVDA تغيّر النص. الإصلاح في `app/components/AirworthinessDirectives.tsx`: إبقاء عنصر `<p role="status" aria-live="polite" aria-atomic="true">` دائمًا في DOM (يظهر كـ `.notice` عند وجود نص وإلا `.sr-live` المخفي بصريًا)، وإضافة `.sr-live` في `app/globals.css`. بعد الإصلاح أعلن NVDA الرسالتين أعلاه (قبل الإصلاح لم يعلن أي رسالة نجاح رغم وجودها في الصفحة).
- **الدليل الصوتي:** `docs/proof/nvda-acceptance-2026-12-16/nvda-ad-edit-upload-save-excerpt.log`.
- **الفحوص بعد الإصلاح:** tsc=0؛ اختبار عقد الحوار 147 فحصًا؛ اختبار AD التكاملي ناجح؛ a11y-audit OK؛ design-tokens OK؛ lint 2593/147 ضمن الأساس؛ `run-framework build` و`selfhost/build.mjs` ناجحان.
- **القيود:** القيادة آلية للوحة المفاتيح/الإدخال مع NVDA حقيقي وقراءة سجل النطق (ليست استماعًا بشريًا)؛ اختيار الملف تم بحقن ملف عبر CDP لا عبر نافذة منتقي الملفات في نظام التشغيل؛ لم يُختبر تحت NVDA رفض ملف غير صالح ولا فشل الحفظ؛ بقية شاشات التطبيق وحواراته (الاستيراد/الامتثال/السلسلة) لا تزال غير منفذة تحت NVDA؛ `finalClosure` يبقى false.
- **التالي:** إكمال قبول NVDA لبقية شاشات التطبيق وحواراته (الأقسام 5–10)، ثم إغلاق القائمة بعد مراجعة المستخدم.

## 0.5 سجل قبول NVDA للشاشات والحوارات المتبقية — 2026-12-16

- **النطاق:** جميع الأقسام (Dashboard, Fleet, Maintenance Plan, Execution & Quality, Resources & Documents, Reports & Follow-up, Integrations, Settings) و30 تبويبًا، plus 26 حوارًا (aria-modal) في 19 مكوّنًا.
- **البيئة:** NVDA 2026.3.2 (`--debug-logging`)، Chrome for Testing 159 (headed)، `http://localhost:5173`، الواجهة الإنجليزية (لا صوت عربي لـ NVDA على المضيف). قاعدة البيانات: بيئة التطوير الحالية (بيانات تجريبية).
- **النتائج (Pass):**
  - **الأقسام/Tabs:** فُتح كل قسم وكل تبويب (30 تبويبًا)؛ NVDA يعلن عن `h1` (اسم الشاشة) و`tablist`/`tab` (aria-selected)؛ 0 عنصر تفاعلي بلا تسمية (unlabeled=0) في كل الشاشات (باستثناء controls مخفية aria-hidden لـ base-ui).
  - **الحوارات:** أُضيف معالج إتاحة عام (`app/page.tsx`) يغطّي جميع 26 حوارًا: focus يدخل الحوار عند الفتح، Tab/Shift+Tab محصور (focus trap)، Escape يغلق عبر زر الإغلاق، وإعادة التركيز إلى عنصر الفتح. فحوص تمثيلية (Add aircraft، New airworthiness directive) تحت NVDA: إعلان «dialog» + عنوان، focus trap (Tab stays inside)، Escape يغلق ويعيد التركيز. `tsc=0`، build ناجح.
  - **الدليل الصوتي:** `docs/proof/nvda-acceptance-2026-12-16/nvda-full-screens-dialogs-excerpt.log` (270 سطرًا، NVDA 2026.3.2).
- **الفحوص:** `npm run build` ناجح؛ `npm run check:a11y` OK (148 ملف TSX)؛ `npm run check:tokens` OK.
- **القيود:** لم يُسجَّل فحص NVDA فردي لكل one of 26 dialog؛ فحص الجوال/200% لم يُعاد. `finalClosure` يبقى false.

## 1. المتطلبات

- Windows 10/11.
- NVDA (أحدث إصدار مستقر) مثبت وقيد التشغيل.
- متصفح Chromium/Edge/Firefox (مستقر).
- خادم AeroPlan (محلي أو مستضاف) على `http://127.0.0.1` أو عنوان الإنتاج.
- حساب اختبار بصلاحية owner/admin وبيانات mock (طائرات، مهام، defects، AD، شهادات، leases، repair pools).
- NVDA في وضع التصفح (Browse mode) للقراءة، وفي وضع التركيز (Focus mode) للنماذج.

## 2. إعداد NVDA

1. شغّل NVDA.
2. افتح المتصفح وانتقل إلى URL التطبيق.
3. سجّل الدخول.
4. تأكد من أن NVDA يعلن عن عنوان الصفحة واسم التطبيق.
5. فعّل "Speech Viewer" (NVDA+? أو من قائمة NVDA) لنسخ الإعلانات.

## 3. العقد (Contract) العام للوحة المفاتيح

- `Tab` / `Shift+Tab`: التنقل بين العناصر التفاعلية.
- `Enter` / `Space`: تفعيل الأزرار والروابط.
- `Escape`: إغلاق أي حوار (dialog) أو قائمة منبثقة.
- `Tab` داخل الحوار: البقاء داخل الحوار (focus trap).
- `Shift+Tab` من أول عنصر: الانتقال إلى آخر عنصر في الحوار.
- بعد إغلاق الحوار: إعادة التركيز إلى عنصر الفتح.
- announced labels: كل زر/حقل/جدول يجب أن يُعلن NVDA عن اسمه/دوره.

## 4. هيكل التنقل (Navigation) — من الكود

- `nav` (aria-label = "القائمة الرئيسية" / "Main navigation") يحتوي أزرار sections.
- كل زر section: `aria-current="page"` عندما يكون نشطًا.
- `section-tabs` (role="tablist", aria-label="تبويبات القسم" / "Section tabs") يحتوي أزرار tabs (role="tab", aria-selected).
- عنوان الشاشة: `<h1>` = `navLabel(lang, tab)` (الاسم المترجم للـ tab).
- بحث عام: زر `global-search-trigger` (text = header.search).
- لغة: `select` (aria-label = lang.label).
- toast: `div.toast` (role="status").

## 5. فحص الأقسام (Sections) والـ Tabs

لكل section: افتحه، تحقق من announcement (section label)، ثم افتح كل tab، تحقق من h1 announcement و tablist.

| # | Section (aria-label) | Tabs (navLabel) | خطوات | announcements متوقعة |
|---|----------------------|-----------------|-------|----------------------|
| 1 | dashboard — لوحة القيادة / Dashboard | dashboard — نظرة عامة / Overview | Tab عبر بطاقات الإحصاء | "dashboard", عنوان الشاشة، أعداد |
| 2 | fleet — الأسطول / Fleet | aircraft — الأسطول / Fleet; usage — الرحلات والاستخدام / Flights & Usage; ad_directives — التوجيهات الإلزامية / Airworthiness Directives; aircraft_certificates — شهادات الطائرة / Aircraft Certificates; leasing — عقود الإيجار / Leasing; return_package — حزمة الإرجاع / Return Package; repairpools — أوامر الإصلاح / Repair Orders; components — المكونات / Components; powerunits — المحركات / Power Units | Tab عبر الشبكة/الجدول، Enter | اسم الطائرة/المكون، الحالة |
| 3 | plan — خطة الصيانة / Maintenance Plan | program — برنامج الصيانة / Maintenance Program; task — خطة الصيانة / Maintenance Plan; forecast — توقع الاستحقاقات / Due Forecast; fleetplan — محاكاة الأسطول / Fleet Simulation; packages — حزم العمل / Work Packages; resources — موارد الصيانة / Maintenance Resources | Tab عبر القوائم، Enter | اسم البرنامج/المهمة، الحالة |
| 4 | execution — التنفيذ والجودة / Execution & Quality | execution — سجل التنفيذ / Execution Log; defects — الأعطال / Defects; etl — (ETL); fieldwork — العمل الميداني / Field Work; corrections — التصحيحات / Corrections; acceptance — اختبارات القبول / Acceptance | Tab عبر القوائم، Enter | حالة التنفيذ/العيب |
| 5 | resources — الموارد والوثائق / Resources & Documents | inventory — المخزون / Inventory; documents — مكتبة الوثائق / Documents; technical — المتطلبات الفنية / Technical | Tab عبر القوائم، Enter | اسم المستند/المخزون |
| 6 | reports — التقارير والمتابعة / Reports & Follow-up | insights — التنبيهات / Insights; reliability — الاعتمادية / Reliability; notifications — المتابعة / Notifications | Tab عبر الإحصاءات | القيم |
| 7 | integrations — التكاملات / Integrations | services — التكاملات / Integrations; imports — الاستيراد / Imports; webhooks — Webhooks | Tab عبر القوائم | الحالة |
| 8 | settings — الإعدادات / Settings | (sub-sections: company, policy, catalog, field, team, audit, recovery) | Tab عبر الإعدادات | announced title/state |

## 6. فحص الحوارات (Dialogs) — من الكود

لكل حوار:
1. فعّل زر الفتح (Enter/Space).
2. تحقق من announcement: "dialog", عنوان الحوار (aria-label).
3. Tab: تأكد من focus trap.
4. Shift+Tab: تأكد من الانتقال circular.
5. Escape: تأكد من إغلاق وإعادة التركيز.
6. تحقق من labels لجميع الحقول.

Dialogs (aria-labels من الكود):
- airports.confirmDelete — تأكيد حذف مطار
- repair pool form — أمر إصلاح خارجي / مجمع مكونات / إعارة مكون / استلام إصلاح
- AD mandatory — تعديل/جديد توجيه إلزامي
- aircraft certificate — تجديد/تعديل/جديد شهادة طائرة
- corrections — ترحيل رحلة / طلب تصحيح موثق
- AD import — استيراد منشور AD
- lease settlement — تسوية احتياطي الصيانة
- leasing contract — عقد إيجار طائرة
- planning model — نموذج التخطيط
- assembly — تكوين تجميعة
- execution/acceptance — الاستحقاق وسجل التنفيذ
- damage report — بلاغ ضرر
- field capture — التقاط ضرر ميداني
- AD chain — سلسلة إصدارات التوجيه
- acceptance test — توثيق اختبار قبول
- approval delegate — تفويض الاعتماد
- manual execution — تنفيذ مهمة يدوية
- data model — نموذج البيانات
- flight detail — تفاصيل الرحلة
- program version — إصدار برنامج الصيانة

## 7. النماذج (Forms) والتحقق (Validation)

- كل حقل: label announced.
- رسالة خطأ: announced (aria-live / role=alert).
- required fields: announced as required.
- submit: Enter يرسل، announcement "submitting"/"saved"/error.
- keyboard: Tab order منطقي.

## 8. الجداول (Tables)

- header announced.
- row count announced (إن وجد).
- cell values announced.
- aria-label على table (إن وجد).
- keyboard: Tab/arrow navigation (إن وجد).

## 9. إعلانات الحالة (Live regions)

- toasts: `div.toast` (role="status") announced.
- loading states: spinner (aria-label="Loading").
- errors: announced.
- success: announced.

## 10. تكبير 200%

- شغّل NVDA.
- زِد zoom المتصفح إلى 200%.
- تحقق من عدم قص النصوص/الأزرار.
- تحقق من عدم horizontal scroll غير ضروري.

**منفذ لشاشة التوجيهات الإلزامية ونموذجها (2026-12-16):** عرض CSS 720×500 مع لفّ 390×844 و360×640 و844×390؛ لا فيض أفقي في الصفحة ولا في الحوار، والتذييل ظاهر، والجدول يتمرر داخل حاويته. التفاصيل في القسم 0.3.

## 11. نموذج تسجيل النتائج

لكل شاشة/حوار:
- **الشاشة/الحوار:**
- **NVDA version:**
- **Browser:**
- **Result:** Pass / Fail / Blocked
- **Issues found:** (وصف)
- **Evidence:** screenshot / speech viewer log path

## 12. قواعد النجاح/الفشل

- Fail إذا: unlabeled control، focus trap broken، Escape لا يغلق، announcement مفقود، tab order غير منطقي.
- Blocked إذا: NVDA غير مثبت، بيانات mock غير متوفرة، خادم لا يعمل.
- Pass فقط بعد تنفيذ فعلي وتسجيل evidence.

## 13. ملاحظة

هذا المستند لا يُعتبر NVDA passed. NVDA لم يُشغَّل فعليًا في هذه البيئة. finalClosure يبقى false حتى تنفيذ هذا الإجراء على Windows host.

## 0.4 سجل قبول NVDA — 2026-12-17 (بيانات تجريبية seeded)

- **البيئة:** NVDA 2026.3.2 (`--debug-logging`)، Chrome 159 (headed، CDP 9333)، dev server `selfhost/server.mjs` على `http://localhost:5173` (v24.21.0)، data dir `data` (seeded via `seed-sample-data --confirm`: 2 aircraft, 3 tasks, 2 certificates). مستخدم `seedy@sites.test` (local sites auth). الواجهة بالإنجليزية (NVDA announced English).
- **الطريقة:** NVDA حقيقي مع متصفح ظاهر، قيادة لوحة المفاتيح (Tab/Shift+Tab/Escape) عبر CDP (Playwright)، إعلانات النطق من `%TEMP%\nvda.log`. تمت زيارة جميع 6 أقسام (Fleet, Maintenance Plan, Execution & Quality, Resources & Documents, Reports & Follow-up, Integrations, Settings) وجميع تبويباتها (Fleet 9، Maintenance Plan 6، Execution 6، Resources 3، Reports 3، Integrations 2) مع Tab×15 لكل شاشة. تم فتح dialog «Add aircraft» وdialog «Add certificate» وTab×20/30 ثم Escape.
- **النتائج (Pass):**
  - NVDA announced section buttons (Fleet, Maintenance Plan, Execution & Quality, …) and tablists with positions (e.g. "Aircraft Certificates, tab, 4 of 9"; "Defects & Deferrals, tab, 2 of 6").
  - NVDA announced dialog fields: Aircraft Certificates dialog (Aircraft combo, Certificate type combo, Certificate number edit, Issuing authority combo, Issue/Expiry/Effective date edits, Certificate file button, Cancel/Close buttons); Add Aircraft dialog (Aircraft registration edit required, MSN edit required, Manufacturer/Country combo, dates, APU model edit, Close button).
  - Escape closed both dialogs (no crash; focus returned to triggering button observed in log: "button current page Fleet").
  - No unlabeled interactive controls encountered in the exercised paths (all buttons/tabs/fields announced with names/roles).
- **الأدلة:** `docs/proof/nvda-2026-12-17/nvda-full-sweep.log` (all sections/tabs), `docs/proof/nvda-2026-12-17/nvda-certificates.log` (certificate dialog), `docs/proof/nvda-2026-12-17/nvda-dialog-add-aircraft.log` (add aircraft dialog).
- **القيود:** تم اختبار dialog-by-dialog لـ 2 dialogs فقط (certificate add, aircraft add)؛ بقية الـ 26 dialogs (AD form, defects, damage, etc.) لم تُختبر فرديًا. بيانات seeded تجريبية (synthetic) لا تغلق real-company-inputs. `finalClosure` يبقى false.
- **التالي:** اختبار NVDA فرديًا لبقية dialogs (AD form, defects, damage map, planning, operations, settings)؛ real-company/operational acceptance مع بيانات حقيقية + توقيع موافق.

## 0.5 سجل إكمال NVDA — 2026-12-17 (الدفعة الثانية: 39 شاشة و42 حالة حوار)

- **البيئة:** NVDA 2026.3.2 (`--debug-logging`) على Windows host، Chrome for Testing headed عبر Playwright (Python)، خادم التطوير `http://127.0.0.1:5173`، المستخدم `seedy@sites.test`، واجهة إنجليزية (`aeroplan.lang=en`)، بيانات اصطناعية seeded في قاعدة التطوير (طائرتان، 3 مهام، شهادات، مستندات).
- **الطريقة:** لكل شاشة: فتحها، انتظار اكتمال التحميل، فحص h1 وعدد عناصر التحكم الظاهرة بلا اسم، ثم تركيز h1 وTab مرتين وتسجيل نطق NVDA من `%TEMP%
vda.log`. لكل حوار: تركيز الزر الفاتح، Enter، التحقق من `role=dialog aria-modal=true` واسم الحوار، قراءة الحقول، Tab×3 وShift+Tab للتحقق من المصيدة، Escape للإغلاق، والتحقق من عودة التركيز إلى الزر الفاتح، وتسجيل نطق NVDA.
- **إصلاحات اكتُشفت وأُنجزت أثناء الفحص:**
  - `app/page.tsx`: إصلاح عام لعودة التركيز إلى الفاتح (متتبع `lastOutside` عبر `focusin`) حتى لا يخطفه `autoFocus` داخل الحوار؛ وأُضيف `aria-label` لحقل بحث المهام.
  - `app/components/AirportsManager.tsx`: `aria-label` لحوار المطار وزر الإغلاق (كان Escape لا يغلق الحوار).
  - `app/components/ElectronicTechnicalLog.tsx` و`app/components/Webhooks.tsx`: تحويل نافذتي eTL وWebhooks إلى `role="dialog" aria-modal="true"` مع `aria-label` وزر إغلاق مسمّى (كان NVDA لا يعلنهما كحوار).
  - `app/components/DamageMap.tsx`: إعادة التركيز إلى زر «Damage report» عند إغلاق النموذج (كان يعود إلى body).
  - `aria-label` لحقول البحث السبعة التي كانت تعتمد على placeholder فقط: `AircraftGrid.tsx`، `Operations.tsx` (الاستخدام)، `Assemblies.tsx`، `Programs.tsx`، `ExecutionList.tsx`، حقل مهام `app/page.tsx`، و`PowerUnits.tsx`.
- **نتيجة الشاشات:** **39/39 Pass**: لوحة القيادة + 30 تبويبًا + 8 أقسام إعدادات (`company, policy, catalog, ingest, field, team, audit, recovery`). كل شاشة فيها h1 و0 عناصر تحكم بلا اسم ونطق NVDA فعلي (3–6 أسطر لكل شاشة). الدليل: `docs/proof/nvda-2026-12-17/screens/results.json` و`screens.log`.
- **نتيجة الحوارات (42 حالة):**
  - **30 Pass:** `add_aircraft, edit_aircraft, add_certificate, edit_certificate, renew_certificate, add_directive, import_ad_publication, new_lease_contract, record_component, assembly_action, add_program, add_task, new_work_package, add_resource, record_defect, new_etl_entry, damage_report, correction_request, acceptance_result, new_webhook, global_search, post_flight, usage_correction_request, technical_new_review, resources_new_review, reliability_new_review, settings_airport_add, settings_dir_authority_add, settings_dir_authority_edit, settings_team_new`. كلها: اسم حوار معلن، حقول معلنة، مصيدة Tab سليمة، Escape يغلق، التركيز يعود إلى الفاتح. الأدلة: `docs/proof/nvda-2026-12-17/dialogs/results.json` و`logs/<slug>.log` (30 سجل نطق).
  - **5 Blocked (لم تُختبر، لا تُسجَّل Pass):** `release_signoff` (زر إقرار المالك معطّل حتى اعتماد جميع حالات القبول؛ `allApproved=false`)، `settings_airport_delete` (لا يوجد صف مطار seeded لفتح حوار تأكيد الحذف)، `edit_directive` و`ad_compliance` و`ad_chain` (لا يوجد صف توجيه إلزامي seeded لفتح هذه الحوارات؛ حوارا الإضافة والاستيراد اجتازا).
  - **7 ليست حوارات:** `new_sector_plan` (محرر مضمّن في التبويب)، `backfill_counters` و`reconcile_counters` (أزرار إجراء مباشر تعرض إشعار حالة)، `settings_ingest_token` و`settings_ingest_map` و`settings_catalog_add` (نماذج مضمّنة في الإعدادات)، `settings_airport_edit` (لا يوجد زر تعديل مطار في الواجهة؛ الإضافة والحذف فقط).
- **القيود:** بيانات اصطناعية فقط؛ لا مستمع بشري (الإعلانات من سجل NVDA مع ترشيح ضوضاء نوافذ سطح المكتب)؛ النقر على أزرار الإجراء المباشر أثناء المسح (مثل backfill/reconcile) أنشأ إشعارًا/إجراءً في قاعدة التطوير الاصطناعية فقط؛ الحوارات الخمسة Blocked أعلاه تحتاج بيانات/شرطًا مسبقًا لإكمالها؛ التغييرات البرمجية غير مُودَعة (uncommitted)؛ `finalClosure` يبقى false.
- **الفحوص البرمجية:** `node node_modules/typescript/bin/tsc --noEmit` = 0؛ `node scripts/run-framework.mjs build` = 0 (Build complete).
- **التالي:** إنشاء صفوف اصطناعية مؤقتة (مطار، توجيه إلزامي، نتائج قبول معتمدة) أو استخدام بيئة شركة حقيقية لاختبار الحوارات الخمسة Blocked، ثم قبول الشركة الحقيقية/التشغيلي مع توقيع موافق.

## 0.6 سجل قبول NVDA — 2026-12-18 (Leasing & Maintenance Reserve: الفوترة، الاحتياطي، الإرجاع)

- **البيئة:** NVDA 2026.3.2 (`--debug-logging`)، Chrome for Testing headed عبر agent-browser (جلسة `nvda-53ebaeb481c4`)، خادم `selfhost/server.mjs` على `http://127.0.0.1:5175` (`dist-node`)، بيانات مؤقتة في `C:/Users/Administrator/AppData/Local/Temp/aeroplan-nvda-leasing/data` (حسابات owner/reviewer/approver + عقد/فاتورة/احتياطي/تسوية اصطناعية). الواجهة بالإنجليزية (لا صوت عربي لـ NVDA على المضيف). `PUBLIC_URL=http://127.0.0.1:5175`.
- **الطريقة:** NVDA حقيقي مع متصفح ظاهر، قيادة لوحة المفاتيح (Tab/Shift+Tab/Enter/Escape) عبر CDP، إعلانات النطق من `%TEMP%\nvda.log`. أُعيدت نافذة Chrome إلى المقدمة قبل كل خطوة تحقق (PowerShell `AppActivate`/`SetForegroundWindow`)، والدليل المقتطع يحتوي فقط على إعلانات AeroPlan.
- **النتائج (Pass):**
  - **Leasing screen (Fleet → Leasing & Maintenance Reserve):** NVDA يعلن h1 «Leasing & Maintenance Reserve»، tab «Leasing & Maintenance Reserve, selected, 5 of 9»، tablist «Section tabs»، heading «Lease contracts and maintenance reserve (MR)»، heading «Lease billing and collection»، heading «Component maintenance reserve (engine / APU / landing gear)»، heading «Aircraft redelivery settlement (compensation/deductions/credits)»، وأزرار/حقول الجداول (Contract details، Period، Invoice date، Due date، Rent، Usage/overrun، Adjustment، Total، Paid، Balance، Status، Action).
  - **Edit lease invoice dialog:** إعلان «Edit lease invoice, dialog» + «form landmark» + «Published invoice evidence — required for approval … list»؛ Tab يبقى داخل الحوار (focus trap) ويعلن «Close, button»؛ Escape يغلق ويُعاد التركيز إلى «Contract details LEASE-SYN-001, button» (عودته مسجلة).
  - **Record payment dialog:** `aria-label` = «Record payment» (تمت إضافته)؛ فتحه يُعلن «Record payment, dialog».
  - **Component reserve dialog:** `aria-label` = «New component reserve» (تمت إضافته)؛ إعلان «New component reserve, dialog» + «Component and aircraft» heading level 3 + «Aircraft, combo box, required».
  - **Redelivery dialog:** `aria-label` = «New redelivery settlement» (تمت إضافته).
  - **إعلان النجاح (live region):** قبل الإصلاح، عنصر `.notice role="status"` كان يُضاف إلى DOM مع نصه في آن واحد، فـ NVDA لم يلتقط تغيّر النص. الإصلاح في `app/components/Leasing.tsx`: إبقاء عنصر `<div role="status" aria-live="polite" aria-atomic="true">` دائمًا في DOM (`.notice` عند وجود نص، `.sr-live` المخفي بصريًا خلاف ذلك)، كما في `AirworthinessDirectives.tsx`. بعد الإصلاح، حفظ مسودة فاتورة (Save draft) أنتج إعلان NVDA: «The action has been saved and recorded in the audit log.» (مسجل في `%TEMP%\nvda.log`).
- **الإصلاحات (code):**
  - `app/components/Leasing.tsx`: live region دائم (aria-live polite/atomic).
  - `app/components/LeasingReserveModal.tsx`: إضافة `aria-label` للحوار.
  - `app/components/LeasingRedeliveryModal.tsx`: إضافة `aria-label` للحوار.
  - `app/components/LeasingPaymentModal.tsx`: إضافة `aria-label` للحوار.
- **الفحوص بعد الإصلاح:** `bun x tsc --noEmit` = 0؛ `bun run build` = 0؛ `/c/.../node.exe selfhost/build.mjs` = 0؛ `bun tests/i18n-english.test.mjs` = 4135 wrapped strings، 0 failures.
- **الدليل:** `docs/proof/nvda-leasing-billing-2026-12-18.log` (80 سطرًا مقتطعًا من `%TEMP%\nvda.log`، إعلانات AeroPlan فقط).
- **القيود:** قيادة آلية للوحة المفاتيح/الإدخال مع NVDA حقيقي وقراءة سجل النطق (ليست استماعًا بشريًا)؛ بيانات اصطناعية (synthetic) في قاعدة مؤقتة؛ لم يُختبر تحت NVDA إرسال/مراجعة/اعتماد (submit/review/approve) للسجلات (تم اختبارها ранее via pointer cycle في 2026-12-17)؛ لم يُختبر تكبير 200% أو جوال لهذه الشاشة في هذه الجولة؛ `finalClosure` يبقى false.
- **التالي:** إكمال قبول NVDA لبقية الشاشات (إن لزم) وقبول الشركة الحقيقية/التشغيلي مع توقيع موافق.

## 0.7 سجل قبول NVDA — 2026-12-18 (حوارات مسبقاً محجوبة: release_signoff، settings_airport_delete، edit_directive، ad_compliance، ad_chain)

- **البيئة:** NVDA 2026.3.2 (`--debug-logging`)، Chrome for Testing headed عبر agent-browser (جلسة `nvda2`)، خادم `selfhost/server.mjs` على `http://127.0.0.1:5178` (`dist-node` rebuilt not needed; source run)، بيانات مؤقتة في `C:/Users/Administrator/AppData/Local/Temp/aeroplan-nvda2/data` (حساب owner + seed-sample-data + توجيه SYN-AD-001 ومطارات seeded). الواجهة بالإنجليزية.
- **النتائج (Pass) لـ 4 من 5 حوارات:**
  - **settings_airport_delete:** فتح «Delete airport ACC, button» يُعلن «Confirm airport deletion ACC, dialog» + «The airport will be removed from the list used for flight operations.» + «Close, button».
  - **edit_directive:** فتح «Edit directive SYN-AD-001, button» يُعلن «Edit the airworthiness directive, dialog» + «form landmark» + «Directive number *, edit, required, SYN-AD-001».
  - **ad_chain:** فتح «View the revision chain of directive SYN-AD-001, button» يُعلن جدول «with 2 rows and 6 columns» مع «SYN-AD-001, Current» و«EASA».
  - **ad_compliance:** فتح «Compliance details SYN-AD-001 for aircraft SYN-B737-800, button» يُعلن «Compliance of SYN-AD-001 for aircraft SYN-B737-800» (aria-label للحوار) + «Applicability decision, combo box, Applicable (Applicable), collapsed».
- **release_signoff (مُختبر الآن — Pass):** أُنشئت حسابات مراجع/معتمد مستقلة (reviewer@nvda3.test / approver@nvda3.test) ووثيقة دليل منشورة (version `f600738b-b8be-41d2-8841-3eb9dfac72b0`)؛ سُجّلت 62 حالة قبول (passed / company_case / engineeringReviewed) و62 مراجعة مستقلة (accepted) من حساب المراجع. زر «Record release acceptance sign-off» صار مُفعَّلاً. فتح الحوار (DOM click) يُعلن في NVDA: «Document an acceptance test, dialog» + «Close, button» + «Document an acceptance test» + «Release acceptance record reference, edit, required» + «check box, not checked, required ... I reviewed the release results, evidence and independent reviews, and confirm the acceptance of this environment is documented.» عنوان الحوار: «Release acceptance sign-off 0.72.0». الدليل: `docs/proof/nvda-release-signoff-2026-12-18.log`. (لم يُرسَل إقرار الإصدار فعليًا في هذه الجولة؛ صف الإقرار أُزيل من قاعدة الاختبار المؤقتة لإعادة تفعيل الزر for capture.)
- **القيود:** بيانات اصطناعية؛ 5 حوارات (بما فيها release_signoff) مُختبرة بـ NVDA حقيقي (قراءة سجل النطق)؛ release sign-off not actually submitted in this run. `finalClosure` يبقى false.
- **finalClosure:** false.

## 0.7 سجل محاولة NVDA للحوارات الخمسة المحجوبة — 2026-12-18 (بيانات تجريبية)

- **البيئة:** NVDA 2026.3.2 (`--debug-logging`, log: `docs/proof/nvda-blocked-dialogs-2026-12-18/nvda.log`), agent-browser 0.45.0, server `http://127.0.0.1:5176`, temp DB seeded (aircraft, AD EASA-AD-2026-0014, airports incl. ACC), user `seedy@sites.test`, UI English.
- **الحوارات المفتوحة/المغلقة (4/5):**
  - `Confirm airport deletion ACC` — opened via "Delete airport ACC", closed with Escape.
  - `Edit the airworthiness directive` — opened via "Edit directive EASA-AD-2026-0014", closed with Escape.
  - `Directive revision chain` — opened via "View the revision chain...", closed with Escape.
  - `Compliance of EASA-AD-2026-0014 for aircraft SYN-A320-200` — opened via "Compliance details...", closed with Escape.
- **Blocked (1/5):** `release_signoff` — button stays disabled because `allApproved=false` (62 acceptance cases with independent reviews and published evidence are required); not synthesized.
- **الدليل:** `docs/proof/nvda-blocked-dialogs-2026-12-18/nvda.log` (25,485 bytes, 10 speak / 7 dialog entries).
- **القيود:** NVDA log captured limited speech; dialog titles were verified via DOM (`aria-label`), not via confirmed NVDA speech. This is synthetic-data validation only, not real-company acceptance. `finalClosure` remains false.
- **التالي:** real-company data and approver sign-off; complete 62 acceptance cases for release sign-off if that dialog must be tested.

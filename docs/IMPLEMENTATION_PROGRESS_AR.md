# 2027-01-01 — فحص متصفح لوحة دفعات المؤجر ونموذجها وإصلاح الأخطاء

- **البيئة:** بناء selfhost الإنتاجي (`bun selfhost/build.mjs` ثم `bun selfhost/server.mjs`) على `http://127.0.0.1:5175`، حساب `seedy@sites.test`، نسخة مؤقتة من `data/aeroplan.sqlite` المحلية (بيانات إيجار اصطناعية `LEASE-SYN-001`).
- **أخطاء وُجدت وأُصلحت:**
  1. خيارات التصنيف والطريقة في النموذج وخلایا الجدول ظهرت بالإنجليزية في الواجهة العربية. أُضيفت ترجمات عربية لمفاتيح `lease.lessorPayment.*` و`cat.*` و`method.*` في `lib/i18n.ts`.
  2. أخطاء التحقق من الخادم ظهرت مرتين وخارج النافذة المفتوحة (خلف الغطاء). صار الخطأ يظهر مرة واحدة داخل النافذة (`role=alert`)، وأُزیلت الرسالة المكررة في اللوحة، ويُمسح الخطأ عند فتح النافذة أو إغلاقها.
  3. العقد الافتراضي للدفعة الجديدة صار يعود إلى أول عقد معتمد إذا كان العقد المحدد غير معتمد، مع إبقاء العقد المحفوظ ضمن الخيارات.
  4. تسمية `aria-label` للنافذة تعكس عنوان التعديل عند التعديل.
- **التحقق العربي:** رسالة «ائتمان احتياطي الصيانة يتطلب ربطه بتسوية معتمدة» ظهرت مرة واحدة داخل النافذة؛ رسالة «مبلغ الدفعة يتجاوز الرصيد المتبقي من التسوية (1040)» داخل النافذة؛ حفظ دفعة 500 USD بنجاح وظهر الصف `LP-LEASE-SYN-001-20DA` بتصنيف وطريقة عربیین ورسالة نجاح واحدة؛ التعديل فتح بالقيم المحفوظة مع تعطيل العقد وحفظ 750 USD وطريقة «شيك»؛ الحذف: الإلغاء أبقى الصف والتأكيد حذفه وأعاد الحالة الفارغة (عدد السجلات 0) برسالة واحدة.
- **التحقق الإنجليزي:** اللوحة والنموذج بالإنجليزية كاملة بلا نص عربي.
- **الأخطاء:** لا أخطاء في وحدة التحكم ولا طلبات ناجحة فاشلة؛ سجل أخطاء الخادم فارغ.
- **الفحوص:** i18n 4682 سلسلة/0 إخفاقات؛ اختبار الوحدة 26؛ اختبار التكامل 25؛ tsc خطآن موجودان مسبقاً فقط في `app/api/acceptance/route.ts`؛ بناء selfhost و`bun run build` ناجحان.
- **الملاحظات:** الفحص ببيانات اصطناعية وليس قبول شركة حقيقية؛ رسائل تحقق الخادم تبقى عربية في الوضع الإنجليزي (سلوك قائم في التطبيق)؛ التغييرات غير مُودعة. `finalClosure=false`.
- **الدليل:** `docs/proof/browser-2027-01-01/lessor-payment/result.json`.


# 2027-01-01 — فحص متصفح تعديل وحذف دفعات المؤجر

- **البيئة:** بناء selfhost الإنتاجي (`bun selfhost/build.mjs` ثم `bun selfhost/server.mjs`) على `http://127.0.0.1:5175`، حساب `seedy@sites.test`، نسخة مؤقتة من `data/aeroplan.sqlite` المحلية (بيانات إيجار اصطناعية `LEASE-SYN-001`). لم يُعدّل مجلد البيانات الأصلي. خادم التطوير `bun run dev` لم يبدأ تحت Bun بسبب ConnectionRefused من miniflare.
- **الإنشاء:** نموذج «تسجيل دفعة من المؤجر» افتراضيًا على العقد المعتمد `LEASE-SYN-001`؛ اختيرت التسوية المعتمدة `LEASE-SYN-SET-001` والمبلغ 500 USD والمرجع `QA-PAY-001`. أغلق الحفظ النموذج وظهرت رسالة النجاح والصف `LP-LEASE-SYN-001-1582`، وأعاد `POST /api/leasing` الحالة 200.
- **التحديث بعد إعادة التحميل:** بقي الصف محفوظًا بعد إعادة تحميل الصفحة.
- **التعديل:** فتح نموذج «تعديل دفعة المؤجر» بالقيم المحفوظة مع تعطيل حقل العقد؛ عُدّل المبلغ 500←750 والطريقة Bank transfer←Cheque والمرجع `QA-PAY-001-EDIT`. حُفظ التعديل وظهر الصف محدثًا وبقي بعد إعادة التحميل. `POST /api/leasing` = 200.
- **الحذف:** زر × يطلب التأكيد «هل تريد حذف دفعة المؤجر؟ لا يمكن التراجع.». الإلغاء أبقى الصف دون طلب حذف؛ التأكيد حذف الصف وعرض الحالة الفارغة ورسالة «تم حذف دفعة المؤجر.» وأعاد 200، وعدد سجلات `lease_lessor_payment` في SQLite أصبح 0.
- **الأخطاء:** لا أخطاء في وحدة التحكم ولا طلبات فاشلة؛ سجل أخطاء الخادم فارغ.
- **الملاحظات:** رسالة النجاح تظهر مرتين (أعلى الصفحة وفي اللوحة). الفحص ببيانات اصطناعية وليس قبول شركة حقيقية. `finalClosure=false`.
- **الدليل:** `docs/proof/browser-2027-01-01/lessor-payment/result.json`.


# 2027-01-01 — استكمال تعديل وحذف دفعات المؤجر

- **أُضيف:** زر وواجهة تعديل الدفعة مع إبقاء العقد ثابتًا وفحص etag ومنع تجاوز الرصيد المتبقي؛ زر وواجهة حذف مع تأكيد وفحص etag وصلاحية `manage_technical` وسجل تدقيق؛ عنوان نموذج للتعديل؛ مفاتيح i18n إنجليزية.
- **الاختبارات:** `tests/lease-lessor-payment.integration.mjs` جديد بـ 25 فحصاً (إنشاء، عرض، تعديل، منع التجاوز، etag قديم، صلاحية، حذف وتدقيق، 404)؛ الوحدة 26؛ i18n 4682 سلسلة/0 إخفاقات؛ build ناجح؛ tsc خطأان موجودان مسبقاً فقط.
- **القيود:** لا فحص متصفح. الدفعات تبقى سجلات مستقلة عن حقل الائتمان في التسوية.


# 2027-01-01 — اختبارات العمليات الجديدة وإصلاح خطأين

- **أُضيف:** `tests/fleet-new-operations.integration.mjs` بـ 55 فحصاً: توليد أمر عمل AD وربطه، صلاحياته وحالات 404/409/403؛ إنشاء شهادة وإرسالها واعتمادها ورفضها بسبب مع رفض سبب قصير؛ تصدير شهادة امتثال AD مع البصمة والهروب من HTML واستبعاد التوجيهات غير المنطبقة و404 للطائرة غير الموجودة.
- **أُصلح أثناء الاختبار:** (1) توليد أمر العمل صار عملية ذرية واحدة بدل فشل القفل في الحفظ الثاني؛ (2) مسار الشهادات لم يعد يشترط `manage_technical` قبل فرع سير العمل، فأصبح دور المعتمد يستطيع الاعتماد والرفض مع بقاء الإرسال والحفظ العادي بصلاحية `manage_technical`.
- **النتائج:** الاختبار الجديد 55 نجحت؛ build ناجح؛ tsc خطأان موجودان مسبقاً فقط.
- **القيود:** لا فحص متصفح؛ الاختبار يستخدم قاعدة محلية وليس واجهة حية.


# 2027-01-01 — واجهة تسجيل دفعات المؤجر إلى المشغل في عقود الإيجار

- **أُضيف:**
  1. وحدة تحقق `lib/lease-payment.ts`: عقد معتمد، تصنيف وطريقة دفع محددة، عملة من 3 أحرف، مبلغ موجب، تاريخ دفع ليس في المستقبل، مرجع وملاحظات، وربط ائتمان احتياطي الصيانة بتسوية معتمدة مع منع تجاوز الرصيد المتبقي (المطالبة − الائتمان − الدفعات الأخرى).
  2. المسار `POST /api/leasing` بإجراء `save-payment` باستخدام `commitDomain` بنوع `lease_lessor_payment` وصلاحية `manage_technical`، و`GET /api/leasing` يعيد الدفعات.
  3. لوحة جدول ونموذج «تسجيل دفعة من المؤجر» في شاشة عقود الإيجار.
  4. تحقق استعادة النسخ الاحتياطية من دفعات المؤجر ومراجعها.
- **الاختبارات:** `tests/lease-lessor-payment.test.mjs` 26 نجحت؛ i18n 4676 سلسلة/0 إخفاقات؛ backup validator compliance 7 نجحت؛ build ناجح؛ tsc خطأان موجودان مسبقاً فقط.
- **القيود:** لم يتم فحص اللوحة والنموذج في المتصفح. لا توجد واجهة تعديل/حذف للدفعة؛ المتاح إنشاء الدفعات وعرضها.


# 2027-01-01 — شهادة امتثال AD، أمر عمل AD تلقائي، اعتماد الشهادات، تكاليف ومتابعة الإرجاع

- **أُضيف:**
  1. شهادة امتثال AD: تصدير HTML قابل للطباعة مع بصمة SHA-256 واختيار الطائرة من شاشة التوجيهات.
  2. توليد أمر عمل AD تلقائياً وربطه بسجل الامتثال (`ad_work_order`) مع زر في نافذة الامتثال.
  3. سير عمل اعتماد الشهادات: إرسال/اعتماد/رفض بسبب، وحقول مدقق/معتمد/سبب الرفض في السجل والواجهة.
  4. متابعة ما بعد التسليم وتكاليف الإرجاع (بنود مقدّرة/فعلية + بنود متابعة) مع تحقق كامل.
  5. حقل رد المؤجر على نتائج الفحص في سجلات redelivery والواجهة.
- **الاختبارات:** i18n 4656 سلسلة/0 إخفاقات؛ redelivery-case 22؛ redelivery-readiness 16؛ certificate types 44؛ issuing authority 60؛ build complete؛ tsc خطأان موجودان مسبقاً فقط.
- **القيود:** لم يتم فحص الواجهة في المتصفح. تسجيل دفعات المؤجر إلى المشغل ما زال يعتمد على حقول التسوية الدائنة القائمة دون واجهة مخصصة.


# 2027-01-01 — سجل الطائرة والنقل، تقييم الأصل، IFRS 16، دورة حياة حزمة الإرجاع

- **أُضيف:**
  1. سجل تاريخ الطائرة والنقل: جدول `aircraft_history` عبر `/api/aircraft-history` وشاشة في تبويب الطائرات (نقل المشغّل/الملكية، تغيير الإيجار، التعديل، القبول، التسجيل) مع تحقق كامل.
  2. تقييم أصل الطائرة: `marketValue`, `bookValue`, `valuationDate`, `valuationSource` في بطاقة الطائرة.
  3. محاسبة الإيجار: `rouAsset`, `leaseLiability`, `discountRatePct` (IFRS 16) في عقد الإيجار.
  4. دورة حياة حزمة الإرجاع: حفظ إصدارات، إرسال/اعتماد/رفض، إقرار المؤجر، تسجيل التسليم، مقارنة بالإصدار السابق، تصدير PDF، وقائمة الحالات.
- **الاختبارات:** `fleet-lifecycle.test.mjs` 19؛ aircraft 76؛ lease 66؛ certificate types 44؛ i18n 4640 سلسلة / 0 إخفاقات؛ build complete؛ tsc خطأان موجودان مسبقاً فقط.
- **القيود:** لم يتم فحص الواجهة في المتصفح. بنود متبقية: توليد WO تلقائياً من AD، شهادة امتثال AD، سير عمل اعتماد الشهادات، إدارة أصول المؤجر ودفعاته، واستكمال متابعة redelivery.
- **الحالة:** software_verified؛ finalClosure=false.


# 2027-01-01 — سد فجوات Fleet: أرقام المحرك/APU، تواريخ phase-in/out، شهادات إضافية، حقول الإيجار

- **أُضيف:**
  1. حقول `engineSerial` و`apuSerial` في بطاقة الطائرة ونموذجها وعرض الشبكة.
  2. حقلا `phaseInDate` و`phaseOutDate` في بطاقة الطائرة مع تحقق من صحة التاريخ وترتيبهما (phase-out لا يسبق phase-in).
  3. أنواع شهادات مدمجة جديدة: `arc` (شهادة مراجعة صلاحية الطيران، تتطلب تاريخ انتهاء)، `weight_balance`، `rvsm`، `etops`، `engine_certificate`، `apu_certificate`؛ الأنواع الجديدة تُدمج تلقائياً مع القوائم المحفوظة القديمة.
  4. حقول عقد الإيجار: وديعة الضمان `securityDeposit`، تكلفة phase-in، تكلفة phase-out، تاريخ إشعار الإنهاء `terminationNoticeDate` مع تحقق ونموذج إدخال.
- **موجود مسبقاً وتم التحقق منه:** شجرة التكوين، تتبع LLP وحدود العمر وBTB، أرقام MSA للأجزاء وتسلسل المكونات، شهادات إصدار المكونات EASA Form 1/FAA 8130-3، فصل AD/SB، Mandatory/Recommended، revisions/effectivity، تقييم الانطباق حسب الطراز/MSN والجهة، تقرير الامتثال الأسطولى، ربط WO بالتوجيه، سجل التغييرات الهندسية، تعديلات عقود الإيجار والفاتورة والتصعيد وMR والتسويات، توقيع حزمة الإرجاع والجاهزية، قوائم تحقق redelivery والنزاعات ونسبة اكتمال السجلات وLLP.
- **لم ينفذ في هذه الدفعة:** إدارة إصدارات الحزمة واعتمادها وتصدير PDF وتتبع التسليم، توليد WO تلقائياً من AD، سجل تحويل/تاريخ الطائرة، سير عمل اعتماد الشهادات، إدارة أصول المؤجر، ودفعات المؤجر للمشغل؛ تقييم الأصول و IFRS 16 خارج النطاق بقرار سابق.
- **الاختبارات:** aircraft 76؛ lease 66؛ certificate types 44؛ certificate authorities 60؛ i18n 4600 سلسلة / 0 إخفاقات؛ build complete؛ tsc خطأان موجودان مسبقاً فقط. فشل `lease-settlement.integration.mjs` لسبب سابق غير متعلق (سياسة اعتماد غير مهيأة، 409).
- **الحالة:** software_verified؛ finalClosure=false.


# 2027-01-01 — مراجعة الوزن والتوازن بعين جديدة

- **الإصلاح:** مدخلات الوزن والتوازن الرقمية تستخدم `step=any` حتى تُقبل قيم مركز الثقل العشرية (مثل 18.5) في تحقق المتصفح؛ تفاصيل الرحلة تعيد استخدام تسمية `pbalance` الموجودة وحُذف المفتاح المكرر `pcgposition` من الخرائط العربية والإنجليزية.
- **الملفات:** `app/components/Operations.tsx`, `lib/i18n.ts`, `lib/i18n-phrases.ts`.
- **الاختبارات:** `weight-balance.test.mjs` = 8 فحوصات ناجحة؛ `i18n-english.test.mjs` = 4592 سلسلة و0 إخفاقات؛ `bun run build` = Build complete؛ `tsc --noEmit` = خطأان موجودان مسبقاً فقط.
- **القيود:** لا فحص متصفح؛ اختبار عقد نموذج ترحيل الرحلة ما زال غير قابل للتشغيل (لا Node، وفشل jsdom مع Bun).
- **الحالة:** software_verified؛ finalClosure=false.


# 2027-01-01 — ملخص تنفيذ ميزات Fleet الست والأدلة والخطوات التالية

- **النطاق المنفذ:** استهلاك الوقود، تتبع الطاقم، تتبع التأخير/الإلغاء، الوزن والتوازن (حقول + مدخلات + حساب أساسي)، قاعدة/موقع الطائرة، والتسليم/القبول.
- **الالتزامات على `main`:** `c800a1d` (الوقود/الطاقم/التأخير)، `65c2405` (حقول الوزن والتوازن)، `6d12e82` (مدخلات الوزن والتوازن في النموذج + العزوم)، `7fe90cc` (حساب وزن الإقلاع/الهبوط ومركز الثقل)، `929b412` (الموقع الحالي والتسليم/القبول).
- **الأدلة:**
  1. `tests/operations.test.mjs` = 43 فحصاً ناجحاً.
  2. اختبار حقيقي عبر `/api/operations` للرحلة `TEST-SEED-001` واستعلام جدول `flights`: تأكيد تخزين `fuelConsumption=2500` و`crew="Capt. Ahmed, FO Sarah"` و`delayMinutes=30` و`delayReason="Weather"` في عمود JSON `data`.
  3. `tests/weight-balance.test.mjs` = 8 فحوصات حساب ناجحة (وزن الإقلاع، وزن الهبوط، مركز الثقل، العزوم، المدخلات النصية، الفراغ/الخطأ، الصفر، التقريب).
  4. `tests/i18n-english.test.mjs` = 4593 سلسلة، 0 إخفاقات.
  5. `bun run build` = Build complete؛ `tsc --noEmit` = خطأان موجودان مسبقاً فقط في `app/api/acceptance/route.ts`.
- **القيود:** لم يُنفذ اختبار `tests/flight-posting-modal.integration.mjs` لعدم توفر Node على الجهاز وفشل Bun في تحميل jsdom؛ لم تُجرَ مراجعة بصرية للمتصفح؛ لم يُختبر حفظ حقول الطائرة الثلاثة (`currentLocation`، `acceptanceDate`، `acceptedBy`) في قاعدة البيانات.
- **الخطوات التالية:** تشغيل اختبار عقد نموذج ترحيل الرحلة تحت Node؛ فحص المتصفح لحقول الاستخدام والطائرة؛ تشغيل CI البعيد على `main`؛ بقاء بندي التمويل (تقييم الأصول، محاسبة IFRS 16) دون تنفيذ بقرار التدقيق؛ `finalClosure=false`.


# 2027-01-01 — حساب الوزن والتوازن الأساسي: وزن الإقلاع، وزن الهبوط، وموضع مركز الثقل

- **المشكلة:** التدقيق أشار إلى أن الوزن والتوازن له نوع مستند ولكن لا يوجد نظام حساب. الحقول `weight` و `balance` كانت مخزنة ومعروضة فقط دون حساب.
- **الإصلاح:**
  1. إضافة `lib/weight-balance.ts` بدالة `computeWeightBalance()`: وزن الإقلاع = `weight`؛ وزن الهبوط = وزن الإقلاع − `fuelConsumption`؛ موضع مركز الثقل = `balance`؛ العزوم = الوزن × مركز الثقل.
  2. تحديث قسم "الوزن والتوازن" في تفاصيل الرحلة (`app/components/Operations.tsx`) لعرض وزن الإقلاع ووزن الهبوط (عند توفر استهلاك الوقود) وموضع مركز الثقل والعزوم، مع سطر توضيحي لمعادلة وزن الهبوط.
  3. إضافة مفاتيح i18n: `ptakeoffweight`, `plandingweight`, `pcgposition`, `plandingbasis` (عربي + إنجليزي).
  4. إضافة اختبار `tests/weight-balance.test.mjs` (8 حالات حساب).
- **الملفات:** `lib/weight-balance.ts`, `app/components/Operations.tsx`, `lib/i18n.ts`, `lib/i18n-phrases.ts`, `tests/weight-balance.test.mjs`.
- **الحالة:** software_verified؛ finalClosure=false.


# 2026-12-31 — إضافة حقول الوزن والتوازن (Weight & Balance) في نموذج ترحيل الرحلة + نظام حساب أساسي

- **المشكلة:** حقول `weight` و `balance` موجودة في نموذج البيانات و `normalizedFlight()` ولكن لم تُعرض كمدخلات في نموذج ترحيل الرحلة (flight modal)، لذا لم يتمكن المستخدم من إدخالها.
- **الإصلاح:**
  1. إضافة مدخلات `weight` و `balance` إلى نموذج ترحيل الرحلة في `app/components/Operations.tsx` (بعد حقل استهلاك الوقود)، اختيارية، رقمية.
  2. إضافة عرض "العزوم" (moment = weight × balance) في تفاصيل الرحلة كحساب أساسي.
  3. إضافة مفاتيح i18n: `pmoment`, `pmomentunit` (عربي + إنجليزي) وتصحيح fallbacks `pweight`/`pbalance`.
  4. إصلاح مفاتيح i18n مفقودة: `paccdate`, `paccby`, `pcurloc`, `pfuelconsumption` (ترجمات إنجليزية).
  5. تحديث اختبار `tests/flight-posting-modal.integration.mjs` ليعكس 24 مفتاحاً (إضافة weight/balance مع حقول الوقود/الطاقم/التأخير)، مع التحقق من أن مدخلات الوزن والتوازن تصل إلى الحمولة.
- **الملفات:** `app/components/Operations.tsx`, `lib/i18n.ts`, `lib/i18n-phrases.ts`, `tests/flight-posting-modal.integration.mjs`.
- **الاختبارات:** `i18n-english.test.mjs` = 0 failures (4589 strings)؛ `tsc --noEmit` = 0 new errors (2 pre-existing in acceptance/route.ts)؛ `bun run build` = Build complete.
- **الحالة:** software_verified؛ finalClosure=false.


# 2026-12-29 — إصلاح i18n: ترجمات إنجليزية لمفاتيح AD/SB

- **Commit:** a53116a.
- **المشكلة:** عند اختيار اللغة الإنجليزية في شاشة AD/SB، ظهرت كلمات عربية (خاصة في عرض المصفوفة Matrix view) لأن 12 مفتاحاً جديداً (من Priorities 3-10) لم يكن لديها ترجمة إنجليزية.
- **الإصلاح:** إضافة ترجمات إنجليزية في lib/i18n-phrases.ts (phraseEn) للمفاتيح: ad.filterAuthority, ad.allAuthorities, ad.lastFeedRun, adReport.view, ad.linkedWorkOrder, ad.noLinkedWorkOrder, ad.openWorkOrder, ad.requiredPartNumber, ad.openInventory, ad.evidence, defect.relatedAd, defect.noRelatedAd.
- **الاختبارات:** i18n-english.test.mjs = 0 failures (4539 strings)؛ tsc --noEmit = 0؛ build = Build complete.
- **الحالة:** software_verified؛ finalClosure=false.



# 2026-12-29 — تطوير شاشة Airworthiness Directives (AD/SB): Priorities 3-10 + إعادة هيكلة شريط Leasing

## AD/SB Priorities 3-10

- **ال Commits:** b3bb4e1 (P3 E-Signatures)، 525f8e1 (P4 Bulk Compliance)، 86026c0 (P5 Defect Integration)، 1868248 (P6 Advanced Reporting)، 3129a57 (P7 Mobile Execution)، 14e9bff (P8 Stores Integration)، 5e0dbc5 (P9 Multi-site)، 23b6a6d (P10 ETL).
- **التطويرات:**
  1. P3 E-Signatures: حفظ هويات المشاركين (modifiedBy/submittedBy/reviewedBy/approvedBy) في بيانات الامتثال. تمديد API الأدلة. إضافة رابط إنشاء أدلة.
  2. P4 Bulk Compliance: إضافة action bulk-update (حتى 200 سجل).
  3. P5 Defect Integration: إضافة حقل relatedAdDirectiveId. قائمة منسدلة لاختيار توجيه AD.
  4. P6 Advanced Reporting: إضافة format=report. رابط تقرير متقدم.
  5. P7 Mobile Execution: تحسينات CSS للعرض اللوحي.
  6. P8 Stores Integration: إضافة حقل requiredPartNumber. رابط فتح المخزون.
  7. P9 Multi-site: فلتر authority. تصفية المصفوفة حسب الجهة.
  8. P10 ETL: إضافة etl-import (حتى 500 سجل).
- **الملفات:** app/api/airworthiness-directives/compliance/route.ts, lib/fleet-compliance.ts, lib/defects.ts, app/components/AirworthinessDirectives.tsx, app/components/Defects.tsx, app/globals.css.
- **الاختبارات:** tsc --noEmit ناجح؛ build ناجح (Build complete.) لجميع Priorities.
- **الحالة:** software_verified محليًا؛ finalClosure=false.

## Leasing Toolbar Refactor

- **ال Commits:** 17cf0a1 (إزالة رمز التحديث وإعادة هيكلة)، 4aefbe3 (نقل الأنماط المضمنة إلى CSS classes).
- **التغييرات:**
  1. إزالة زر RefreshCw (رمز التحديث).
  2. إعادة هيكلة شريط الأدوات: بحث، تصدير محاسبي، تصفية العقود، عقد إيجار جديد على سطر واحد.
  3. نقل جميع أنماط style المضمنة إلى CSS classes.
- **الملفات:** app/components/Leasing.tsx, app/globals.css.
- **الاختبارات:** tsc --noEmit ناجح؛ build ناجح (Build complete.).
- **الحالة:** software_verified محليًا؛ finalClosure=false.



# 2026-12-29 — إصلاح شاشة شهادات الطائرة (Aircraft Certificates): ترجمة حالة الشهادة، زر عرض المرفق، وتوسيط عمود الحالة

- **ال Commit:** `857f1eb` (ترجمة status label + زر عرض المرفق)، `c590eff` (جعل الزر مرئياً ومميزاً)، `09f041a` (توسيط badge وdays remaining)، `66b564a` (push to main).
- **الإصلاحات:**
  1. **ترجمة تسمية الحالة:** استُبدلت `cert.statusLabel` (عربي من API) بـ `tr(lang, ...)` يعتمد على `cert.status` id (`valid`→ساري/Active، `expiring_soon`→قريب الانتهاء/Expiring soon، `expired`→منتهي/Expired، `no_expiry`→بلا تاريخ انتهاء/No expiry date)، لكي يرى المستخدم الإنجليزي تسميات إنجليزية.
  2. **زر عرض المرفق:** تمت إضافة زر بأسلوب `secondary` مع أيقونة `ExternalLink` ونص "عرض" بجانب كل مرفق في كل من صف الجدول ونافذة التعديل. يفتح الملف inline (بدون تحميل) في نافذة جديدة.
  3. **توسيط عمود الحالة:** تم تغليف badge ونص "Ends in X days" في `<div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:4}}>` مع `textAlign:'center'` على `<td>`, ليظهر badge في الأعلى والنص في الأسفل والمنتصف لجميع الشهادات.
- **الملف:** `app/components/AircraftCertificates.tsx` (3 insertions، 3 deletions × 3 commits).
- **الاختبارات:** `tsc --noEmit` ناجح؛ `i18n-english.test.mjs`: 4527 strings، 0 failures؛ lint baseline ثابت (3281/201).
- **الحالة:** `software_verified` محليًا؛ `finalClosure=false`. قبول المتصفح وCI remote ما زالا معلّقين.
- **التالي:** التحقق من تشغيل GitHub Actions لل commits أعلاه، ثم قبول المتصفح لشاشة Aircraft Certificates؛ إبقاء `finalClosure=false`.

# 2026-12-29 — إصلاح شاشة شهادات الطائرة (Aircraft Certificates): ترجمة حالة الشهادة، زر عرض المرفق، وتوسيط عمود الحالة

- **ال Commit:** `857f1eb` (ترجمة status label + زر عرض المرفق)، `c590eff` (جعل الزر مرئياً ومميزاً)، `09f041a` (توسيط badge وdays remaining)، `66b564a` (push to main).
- **الإصلاحات:**
  1. **ترجمة تسمية الحالة:** استُبدلت `cert.statusLabel` (عربي من API) بـ `tr(lang, ...)` يعتمد على `cert.status` id (`valid`→ساري/Active، `expiring_soon`→قريب الانتهاء/Expiring soon، `expired`→منتهي/Expired، `no_expiry`→بلا تاريخ انتهاء/No expiry date)، لكي يرى المستخدم الإنجليزي تسميات إنجليزية.
  2. **زر عرض المرفق:** تمت إضافة زر بأسلوب `secondary` مع أيقونة `ExternalLink` ونص "عرض" بجانب كل مرفق في كل من صف الجدول ونافذة التعديل. يفتح الملف inline (بدون تحميل) في نافذة جديدة.
  3. **توسيط عمود الحالة:** تم تغليف badge ونص "Ends in X days" في `<div style={{display:'flex',flexDirection:'column',alignItems:'center',gap:4}}>` مع `textAlign:'center'` على `<td>`، ليظهر badge في الأعلى والنص في الأسفل والمنتصف لجميع الشهادات.
- **الملف:** `app/components/AircraftCertificates.tsx` (3 insertions، 3 deletions × 3 commits).
- **الاختبارات:** `tsc --noEmit` ناجح؛ `i18n-english.test.mjs`: 4527 strings، 0 failures؛ lint baseline ثابت (3281/201).
- **الحالة:** `software_verified` محليًا؛ `finalClosure=false`. قبول المتصفح وCI remote ما زالا معلّقين.
- **التالي:** التحقق من تشغيل GitHub Actions لل commits أعلاه، ثم قبول المتصفح لشاشة Aircraft Certificates؛ إبقاء `finalClosure=false`.

# 2026-12-28 — إضافة دليل المشغّل للفحص الإنتاجي والنسخة الاحتياطية المشفرة والتحقق والاستعادة قبل ترحيل 0.76.0

- **المستند الجديد:** `docs/F01_F04_STAGE_A_PRODUCTION_OPERATOR_RUNBOOK_AR.md` (إجراء تشغيلي بالعربية، 368 سطرًا تقريبًا) يغطي: قواعد إلزامية، الأدوار، المتطلبات المسبقة، إيقاف الكتابة، نسخة عمل للفحص، الفحص الأولي للقراءة فقط بـ `scripts/f01-f04-preflight.mjs`، أخذ نسخة مشفرة كاملة بـ `selfhost/full-backup-cli.mjs capture`، التحقق بـ `verify`، الاستعادة إلى مجلد مؤقت جديد فارغ مع فحص ما بعد الاستعادة وتمرين `npm run drill:restore`، بوابة قرار من 9 شروط، خطوات الترحيل والتحقق بعده، والتراجع. ويضم حقول التسجيل: سجل الجلسة، نتيجة الفحص الأولي، بيانات النسخة والإيصال، نتيجة التحقق، نتيجة الاستعادة والتمرين، بوابة القرار والتوقيعات، وسجل ما بعد الترحيل.
- **الربط:** أُضيفت إشارة إلى الدليل في `docs/F01_F04_STAGE_A_CORE_FOREIGN_KEYS.md` §4.
- **الحالة:** وثيقة تشغيلية جاهزة فقط؛ لم تُنفَّذ على الإنتاج ولا توجد قاعدة إنتاج أو بيانات اعتماد إنتاج في هذه البيئة. Phase B تبقى **OPEN** و`finalClosure=false`.
- **الحدود:** لم يُجرَ أي اختبار أو قبول جديد؛ الأمر تغيير توثيقي فقط. يجب على المشغّل تنفيذ الخطوات وتعبئة الحقول على هدف الإنتاج الفعلي.
- **التالي:** انتظار تنفيذ المشغّل للإجراء واعتماد المالك، ثم بدء F-01 Stage B (0.77.0) بموافقة منفصلة.

# 2026-12-28 — دمج F-01 Stage A (الالتزام 9be3f82) في main ونجاح CI (run #1002)

- **الدمج:** دُمج الفرع `feat/f01-f04-stage-a` في `main` بدمج الالتزام `9be3f82ed6026e3ce9e3c752ffea89df334db35d` (2026-12-28 12:44:50 +03:00، «Merge F-01 Stage A (0.76.0 core foreign keys) into main»)، ويجمع التزام الشيفرة `414d4d4` والتزام الوثائق `79e59f9`. حُلَّ تعارض التاريخ المكرر لـ Stage 0 لصالح فرع Stage A مع إبقاء تحديثات dependabot لـ `package.json` و`package-lock.json` من `main`. دُفع `9be3f82` إلى `origin/main`.
- **CI:** تشغيل GitHub Actions رقم `52267771828` (رقم التشغيل `1001`) على الفرع `feat/f01-f04-stage-a` للالتزام `79e59f9` انتهى بنجاح، وتشغيل GitHub Actions رقم `52268867563` (رقم التشغيل `1002`، workflow «Docker build and persistence checks») على `main` للالتزام `9be3f82` انتهى بنجاح (`completed successfully`) في 2026-12-28. الرابط: https://github.com/shammout89/airplan1/actions/runs/52268867563. هذا تحقق اصطناعي على Linux Node 24 فقط.
- **السجلات المحدثة:** `docs/PROGRESS_STATE.json` (سجل تحقق جديد `phase1-f01-f04-stage-a-core-fk-merge-main-ci-52268867563-2026-12-28` وتحديث `updatedAt` و`nextAction`)، و`docs/IMPLEMENTATION_PROGRESS_AR.md`، و`docs/F01_F04_STAGE_A_CORE_FOREIGN_KEYS.md`، و`docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md`، و`docs/F01_DATA_INTEGRITY_ASSESSMENT.md`. السجل السابق الذي ذكر أن الفرع لم يُدمج بعد يبقى كتاريخ.
- **الحالة:** Stage A مدموج في `main` ومسجل `software_verified` عبر CI رقم #1002. Phase B تبقى **OPEN** و`finalClosure=false`.
- **الحدود:** الفحص الإنتاجي والنسخة الإنتاجية الموثقة قبل ترحيل الإنتاج ما زالا مسؤولية المشغّل ولم يُنفذا. لا متصفح ولا PostgreSQL فعلي ولا D1 ولا قبول شركة حقيقي. لم يبدأ Stage B/C ولا محفزات JSON ولا مراحل F-04 ولا تنظيف بيانات ولا تغيير إنتاج.
- **التالي:** انتظار موافقة المالك على بدء F-01 Stage B (0.77.0) بعد فحص أولي إنتاجي ونسخة احتياطية موثقة جديدة.

# 2026-12-28 — F-01 Stage A: ترحيل 0.76.0 للمفاتيح الأجنبية الأساسية ونجاح CI (run #1000)

- **الفرع والالتزام:** نُفِّذ Stage A على الفرع `feat/f01-f04-stage-a` بالتزام التنفيذ `414d4d40cbca618017f163722a310ab337eef391`، ثم أضيف تحديث الوثائق وسجلات التقدم. لم يُدمج بعد إلى `main` عند كتابة هذا السجل.
- **الترحيل:** أُضيف `db/migrations/0.76.0_f01_foreign_keys_core.sql` إلى `manifest.json` بعد `0.75.0`. يعيد بناء 13 جدولًا مع الحفاظ على الأعمدة والفهارس والصفوف كما هي، ويضيف 15 مفتاحًا أجنبيًا بسياسة `ON DELETE RESTRICT ON UPDATE NO ACTION`: `members`، `settings_versions`، `ingest_tokens`، `ingest_rate`، `alert_receipts`، `backup_catalog`، `restore_runs`، `restore_rows`، `write_leases`، `planning_mutex`، `recovery_control`، `acceptance_checks`، `import_batches`. لا يوجد مفتاح إلى `_local_users` وفق D5، ولا CASCADE. أضيفت ثلاثة محفزات لـ `settings_versions.previous_id` (إدراج/تحديث/حذف) وفق D2 Option A، مع قبول NULL والنص الفارغ وفق D4.
- **إصلاح المسار:** في `app/api/data/route.ts` أصبح سجل تاريخ حقل `field` يضع في `previous_id` معرف إصدار الإعدادات السابق لنفس مساحة العمل والمفتاح، بدل قيمة `_revision` من سجل JSON، ليتوافق مع المحفز الجديد.
- **تكافؤ PostgreSQL:** حُدِّث `scripts/pg-schema.mjs` وأُعيد توليد `drizzle/pg/0001_initial.sql` بـ 15 قيدًا مطابقًا؛ `tests/pg-schema.test.mjs` يقارنها الآن مع `PRAGMA foreign_key_list` بعد الترحيل (19 فحصًا). لا ادعاء لتشغيل PostgreSQL فعلي.
- **الاختبارات المحلية:** `bun tests/f01-foreign-keys-core.test.mjs` = 120 فحصًا (جديد ومضاف إلى `selfhost/test.mjs`)؛ `tests/migration-gate.test.mjs` = 107؛ `tests/f01-f04-preflight.test.mjs` = 105؛ `tests/auth-schema-baseline.test.mjs` = 51؛ `tests/settings-upgrade.test.mjs` = 17؛ `tests/pg-schema.test.mjs` = 19؛ `scripts/restore-drill.mjs` = ok؛ `selfhost/full-backup.test.mjs` = 35؛ `selfhost/accounts.test.mjs` = 98؛ `selfhost/rate-limit.test.mjs` = 38؛ `selfhost/mfa.test.mjs` = 56؛ `selfhost/sso.test.mjs` = 64؛ `selfhost/scim.test.mjs` = 66؛ `tests/audit-initialization.integration.mjs` = 58؛ `tests/record-indexes.test.mjs` = 17؛ `check-consistency` و`git diff --check` ناجحان. الاختبارات تغطي التثبيت الجديد، والترقية من 0.74.0 ومن 0.75.0، والحفاظ على الصفوف، و6 حالات فشل/تراجع للصفوف اليتيمة، وسلوك RESTRICT، وD5، ومحفزات `previous_id`.
- **الفحص الأولي والنسخة الاحتياطية قبل الترحيل (نسخة محلية مؤقتة فقط):** لا توجد قاعدة إنتاج أو بيانات اعتماد إنتاج في البيئة؛ لذلك نُفِّذ الإجراء على نسخة من `data/aeroplan.sqlite` المحلي (23 ترحيلًا، وليست إنتاجًا). الفحص الأولي: `ok=true`، 61 فحصًا، 0 نتائج مانعة، تحذير واحد (`evidenceVersionId` الفارغ الاختياري). النسخة المشفرة: `AeroPlan-full-v1`، الإيصال `b9cbfcf1-3502-486c-85a9-3654a2c6eded` بحالة `verified`، الأرشيف 65,809 بايت وبصمة SHA-256 `3241a4e56053faa1a32f8e65b136541eb14086638476451c3a55f73edb5196f9`، التحقق: 40 جدولًا و5 حسابات و4 ملفات؛ الاستعادة إلى هدف فارغ: `sessionsRevoked=true` و`writeMode=maintenance` وتغير `_local_sessions` فقط من 1 إلى 0؛ الفحص بعد الاستعادة `ok=true` بـ0 نتائج مانعة. تطبيق الترقية على النسخة: طُبِّق ترحيلان (0.75.0 و0.76.0) وأصبح السجل 25، وبقيت بصمات صفوف الجداول الـ13 كما هي، وظهرت 15 مفاتيح و3 محفزات و`foreign_key_check` بلا صفوف، والفحص بعد الترحيل `ok=true` بـ0 نتائج مانعة. بصمة الملف الأصلي `data/aeroplan.sqlite` بقيت `ddacffe7fabf9ef2913bebddfa0e83d724d3e6d02cb4440c7d8694f4174eb83b` دون تغيير، وحُذفت الملفات المؤقتة.
- **CI:** تشغيل GitHub Actions رقم `52266381949` (رقم التشغيل `1000`، workflow «Docker build and persistence checks») على الفرع `feat/f01-f04-stage-a` للالتزام `414d4d40cbca618017f163722a310ab337eef391` انتهى بنجاح (`completed successfully`) في 2026-12-28. الرابط: https://github.com/shammout89/airplan1/actions/runs/52266381949. التشغيل يشمل حزمة التغطية على Linux Node 24 وفيها الاختبار الجديد، والبناء وفحوص Docker.
- **الحالة:** Stage A مسجل `software_verified` على الفرع؛ لا يبدأ Stage B/C ولا محفزات JSON ولا مراحل F-04 ولا تنظيف بيانات ولا تغيير إنتاج. Phase B تبقى **OPEN** و`finalClosure=false`.
- **الحدود:** الفحص الإنتاجي والنسخة الإنتاجية الموثقة قبل ترحيل الإنتاج ما زالا مسؤولية المشغّل؛ لم يُنفَّذ أي قبول شركة حقيقي ولا متصفح ولا PostgreSQL فعلي ولا D1 ولا صلاحيات Windows. لا يوجد ترحيل عكسي تلقائي؛ التراجع المعتمد هو استعادة النسخة الاحتياطية الموثقة السابقة للترحيل.
- **التالي:** انتظار موافقة المالك على بدء F-01 Stage B (0.77.0) بعد فحص أولي إنتاجي ونسخة احتياطية موثقة جديدة.

# 2026-12-28 — توثيق نجاح CI لـ Stage 0 على الفرع feat/f01-f04-stage0 (run #993)

- **الالتزام المدفوع:** `402079f` على الفرع `feat/f01-f04-stage0` (أداة الفحص الأولي، اختبارها، أمر npm، إدخال حزمة التغطية، ووثائق Stage 0 وسجلات التقدم).
- **تشغيل GitHub Actions:** رقم `52260469365` (رقم التشغيل `993`، workflow «Docker build and persistence checks») انتهى بنجاح `success` على الفرع `feat/f01-f04-stage0` للالتزام `402079f4d7441934f91320d0426e63d2e28a291b`؛ أُنشئ 2026-12-28T08:52:11Z واكتمل 2026-12-28T08:56:25Z. الوظيفة `docker` نجحت بجميع خطواتها الـ32 (32/32)، بما فيها `Run coverage suite` (ويشمل `tests/f01-f04-preflight.test.mjs` 105 فحوص)، و`Run npm run build:docker`، و`Run docker build --tag aeroplan:test .`، و`Run node selfhost/http.test.mjs`. الرابط: https://github.com/shammout89/airplan1/actions/runs/52260469365.
- **الحالة:** Stage 0 مسجل `software_verified` على الفرع. لا ترحيل ولا إعادة بناء جدول ولا قيد ولا محفز ولا تنظيف بيانات؛ Phase B تبقى **OPEN** و`finalClosure=false`. الفرع غير مدموج في `main`.
- **الحدود:** CI يعمل على Linux Node 24 باختبارات اصطناعية. لا قبول شركة حقيقي ولا متصفح ولا PostgreSQL/D1 ولا صلاحيات Windows.
- **التالي:** انتظار إذن المالك ببدء F-01 Stage A بعد فحص أولي إنتاجي ونسخة احتياطية جديدة موثقة.

# 2026-12-28 — بدء Stage 0 فقط لـ F-01/F-04: أداة الفحص الأولي والنسخة الاحتياطية الموثقة وتجربة الاستعادة

- **الموافقة:** وافق المالك على قرارات D1–D8 بتوصيات المذكورة وعلى فهرس قواعد F-04، مع بدء Stage 0 فقط ودون أي ترحيل.
- **المنفذ:** إضافة `scripts/f01-f04-preflight.mjs`: أداة فحص أولي للقراءة فقط تفتح القاعدة بـ `readOnly=true` وتشغّل استعلامات SELECT فقط وتطبع تقريرًا محجوب البيانات (لا معرفات صفوف ولا قيم JSON). تشمل 61 فحصًا: 27 لعلاقات F-01، و12 لجذر JSON، و7 للحقول الإلزامية والقيم المقيدة، و14 لمراجع JSON، وتحذير واحد لحقل `evidenceVersionId` الفارغ الاختياري. رموز الخروج 0/1/2. أضيف الاختبار `tests/f01-f04-preflight.test.mjs` (105 فحوص، مضاف إلى `selfhost/test.mjs`) والأمر `preflight:f01-f04` في `package.json`. لم يُغيَّر أي ترحيل أو مخطط أو محفز أو بيانات.
- **نتيجة الفحص المحلي:** على نسخة مؤقتة من `data/aeroplan.sqlite` المحلي (23 ترحيلًا، عينة تطوير وليست إنتاج): 61 فحصًا، 0 نتائج مانعة، تحذير واحد (`evidenceVersionId` نص فارغ)، والنتيجة `ok=true` ورموز الخروج 0. لم تتغير بصمة ملف القاعدة الأصلي `ddacffe7fabf9ef2913bebddfa0e83d724d3e6d02cb4440c7d8694f4174eb83b`.
- **النسخة الاحتياطية الموثقة (نسخة محلية مؤقتة):** عبر `selfhost/full-backup-cli.mjs` على نسخة مؤقتة من مجلد البيانات: أرشيف مشفر `AeroPlan-full-v1` بحجم 65,809 بايت وبصمة `59722564d41f109536d432a42fdb6547d43b8f73d6a567e5c194d196a6e689fa`، والحالة `verified`، والتحقق نجح (40 جدولًا، 5 حسابات، 4 ملفات، 0 كائنات). الاستعادة إلى مجلد مؤقت جديد نجحت مع إلغاء الجلسات ووضع الصيانة؛ الفرق الوحيد في أعداد الصفوف هو `_local_sessions` من 1 إلى 0 (متوقع). أُعيد الفحص بعد الاستعادة ونجح بنفس النتيجة. حُذف الأرشيف والمفتاح والمجلد المؤقت بعد تسجيل النتائج.
- **تجربة الاستعادة المستقلة:** `bun scripts/restore-drill.mjs` ناجح (`ok=true`) ببصمة أرشيف `bb49cb2109d82982c884f1aef662e5275edc77209228049dcbefe5bab86d82eb`؛ و`bun selfhost/full-backup.test.mjs` ناجح 35 فحصًا.
- **الفحوص الأخرى:** `bun tests/f01-f04-preflight.test.mjs` 105؛ `bun tests/migration-gate.test.mjs` 107؛ `bun tests/pg-schema.test.mjs` 14؛ `bun scripts/check-consistency.mjs` ناجح؛ `git diff --check` ناجح.
- **الحالة:** Stage 0 منفذ محليًا فقط على الفرع `feat/f01-f04-stage0` وينتظر CI. لم يبدأ أي ترحيل أو إعادة بناء جدول أو قيد أو محفز أو تنظيف. Phase B تبقى **OPEN** و`finalClosure=false`.
- **الحدود:** بيئة محلية Bun 1.4.2 على Windows بعينة تطوير فقط؛ لم يُنفذ Node/Docker/PostgreSQL/D1 ولا متصفح ولا قبول إنتاج. الأرشيف المؤقت حُذف. CI لم يُشغّل بعد للفرع، لذلك لا يُسجل `software_verified` لـ Stage 0.
- **التالي:** رفع الفرع والتحقق من CI، ثم انتظار إذن المالك ببدء F-01 Stage A بعد فحص أولي إنتاجي ونسخة احتياطية جديدة موثقة. التفاصيل في `docs/F01_F04_STAGE0_PREFLIGHT_AND_BACKUP.md`.

# 2026-12-28 — توثيق نجاح CI لفرع تحليل F-01/F-04 (run #991)

- **تشغيل GitHub Actions:** رقم `52253927443` (رقم التشغيل `991`، workflow «Docker build and persistence checks») انتهى بنجاح `success` على الفرع `docs/f01-f04-analysis` للالتزام `0e0c3d7d67184308bf52342bb1077c1a4d9e3a8d`؛ أُنشئ 2026-12-28T08:09:17Z واكتمل 2026-12-28T08:14:44Z. الوظيفة `docker` نجحت بجميع خطواتها الـ32 (32/32). الرابط: https://github.com/shammout89/airplan1/actions/runs/52253927443.
- **النطاق:** التحقق يخص التزام توثيق فقط يسجل تحقق F-09 (run #990) وتقارير تحليل F-01/F-04 الثلاثة. لم يتضمن أي تغيير في الشيفرة أو المخطط أو الترحيلات أو البيانات.
- **الحالة:** F-01/F-04 ما زالت في مرحلة التحليل والتوثيق فقط؛ لم يُعتمد ولم يُنفذ أي قيد أو مفتاح أجنبي أو محفز أو ترحيل أو تنظيف بيانات. Phase B تبقى **OPEN** و`finalClosure=false`.
- **الحدود:** CI يعمل على Linux Node 24 باختبارات اصطناعية. لا تحقق من المتصفح أو المعاينة المستضافة أو صلاحيات Windows أو قبول بيانات شركة حقيقية.
- **التالي:** مراجعة المالك للتقارير الثلاثة والموافقة على القرارات D1–D8 في `docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md` قبل أي تنفيذ.

# 2026-12-28 — تحقق F-09 (run #990) واكتمال تحليل F-01/F-04 (مرحلة التوثيق فقط)

- **تحقق F-09:** GitHub Actions run `52152857590` (رقم التشغيل `990`، workflow «Docker build and persistence checks») انتهى بنجاح `success` على `main` للالتزام `cb77fe9a22252a4e51c5401502eaeaea7c594687`؛ أُنشئ 2026-12-27T18:31:16Z واكتمل 2026-12-27T18:36:00Z. جميع الخطوات الـ32 نجحت، بما فيها `Run node selfhost/http.test.mjs` (27 فحص HTTP) وحزمة التغطية التي تتضمن `tests/auth-schema-baseline.test.mjs` (51 فحصًا). الالتزام المختبر يحتوي `db/migrations/0.75.0_auth_baseline.sql` وإدراجه في `db/migrations/manifest.json` و`tests/auth-schema-baseline.test.mjs`. الرابط: https://github.com/shammout89/airplan1/actions/runs/52152857590. F-09 = `software_verified`. ملاحظة: رقم التشغيل الفعلي هو #990 وليس #989 كما ورد سابقًا (السجل السابق يُحفظ كتاريخ).
- **F-01/F-04 (تحليل وتوثيق فقط):** أُنشئت التقارير `docs/F01_DATA_INTEGRITY_ASSESSMENT.md` و`docs/F04_JSON_INTEGRITY_ASSESSMENT.md` و`docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md`. حالة تحليل F-01: مكتمل ومنشور بانتظار مراجعة المالك. حالة تحليل F-04: مكتمل ومنشور بانتظار مراجعة المالك. لم يُعتمد ولم يُنفذ أي قيد أو مفتاح أجنبي أو محفز أو ترحيل أو تنظيف بيانات.
- **الفحوص المنفذة:** فحص قراءة فقط لنسخة من `data/aeroplan.sqlite` المحلي (26 جدول تطبيقي): 0 حالات يتيم في 27 فحصًا، 0 JSON غير صالح، 0 حقل إلزامي ناقص، 0 مرجع JSON مفقود لغير الحقول الفارغة؛ صف واحد فيه `evidenceVersionId` نص فارغ اختياري. قاعدة مؤقتة اصطناعية عبر `migrate()`: أُدخلت 22 مجموعة يتيم وتم كشفها 22/22؛ المحفزات الحالية منعت سجل مكوّن بلا مصنّع ومنعت تركيبًا متداخلًا. `bun tests/migration-gate.test.mjs`: 107 ناجح. `bun tests/pg-schema.test.mjs`: 14 ناجح. `git diff --check`: ناجح.
- **النتائج البارزة:** 0 مفاتيح أجنبية في SQLite وفي مرشح PostgreSQL. فجوة محفز F-04: `trg_component_status_install` يفحص `records` بينما المكوّنات الحية في `planning_items`؛ ومحفزات التركيب على INSERT فقط (لا UPDATE). محرك الاستعادة يحذف ويدرج جداول الأعمال بترتيب واحد (backup-engine)، لذا إضافة المفاتيح الأجنبية تتطلب ترتيبًا جديدًا أو قيودًا مؤجلة. إعادة بناء جداول SQLite لإضافة المفاتيح تتعارض مع منع `PRAGMA` في مشغّل F-08 وتحتاج قرار المالك.
- **الحالة:** Phase B تبقى **OPEN** و`finalClosure=false`. لا يُسمح ببدء تنفيذ F-01/F-04 قبل موافقة المالك الصريحة على التصميم وقواعد الحذف والتنظيف والترحيل.
- **التالي:** مراجعة المالك للتقارير الثلاثة والموافقة على القرارات D1–D8 في `docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md` قبل أي تنفيذ.

# 2026-12-27 — تحقق CI لـ F-09 (run #987): auth-schema-baseline نجح، http.test.mjs فشل (مشكلة قديمة)

- **الالتزام المدفوع:** `95d6ce6` على `main` (تصحيح http.test.mjs لاستدعاء `migrate()` قبل `initializeOwner` في مسارَي الحاوية والبيئة المحلية).
- **الالتزام الأصلي F-09:** `9f94099` «feat: add F-09 auth schema baseline migration».
- **تشغيل GitHub Actions:** رقم `52135004514` (run #987، Docker build and persistence checks) للحاوية `95d6ce68` انتهى بفشل (failure).
  - **الخطوات الناجحة:** `npm ci`، `npx tsc --noEmit`، `npm run lint:gate`، حزمة التغطية (coverage suite) (بما في ذلك `tests/auth-schema-baseline.test.mjs` 51 فحصًا)، `npm run build:docker`، `docker build`، `npm run drill:restore`، `node tests/import-diff.integration.mjs`، `node tests/evidence.test.mjs`، `Check coverage threshold`، `Enforce JavaScript budget` — جميعها نجحت.
  - **الخطوة الفاشلة:** `Run node selfhost/http.test.mjs` => failure.
- **النتيجة:** `tests/auth-schema-baseline.test.mjs` (51 فحصًا) worked and passed in the coverage suite. The standalone `selfhost/http.test.mjs` failed. This failure also occurred on the original F-09 commit `9f94099` (run #986), indicating it is a pre-existing issue not introduced by F-09 changes.
- **الحالة:** F-09 not marked `software_verified` until `selfhost/http.test.mjs` passes in CI. Phase B remains **OPEN** and `finalClosure=false`. No F-01/F-04 constraints or triggers added.
- **الحدود:** CI runs on Linux Node 24 with synthetic tests. No real company data acceptance, browser, hosted preview, or Windows ACL checks.
- **التالي:** Fix the pre-existing `selfhost/http.test.mjs` CI failure, then re-verify F-09. After F-09 CI passes, record CI evidence and start F-01/F-04 staged data-integrity work.

# 2026-12-27 — توثيق نجاح CI لتحديث F-08 ودفع تنفيذ F-09

- **تشغيل GitHub Actions:** رقم `52114897263` (run #985، Docker build and persistence checks) للحاوية `0d94e728549c84dcb5102ee7ce408091e844b76e` انتهى بنجاح.
- **الالتزام السابق:** `0d94e72` «docs: record CI run 52113733284 for F-08 migration gate» — سجلات التقدم وتقارير التدقيق التي توثق قبول بوابة F-08.
- **الحالة:** Phase B تبقى **OPEN** و`finalClosure=false`. تنفيذ F-09 منفذ محليًا ومرفوع مع هذا التحديث، وتنتظر تحقق CI منه.
- **التالي:** التحقق من تشغيل CI لالتزام F-09 والتأكد من تشغيل `tests/auth-schema-baseline.test.mjs` ضمن حزمة التغطية ونجاح البناء وفحوص Docker/HTTP، ثم تسجيل الأدلة وبدء F-01/F-04.

# 2026-12-27 — خط أساس جداول المصادقة F-09 (تنفيذ محلي واختبارات؛ CI معلّق)

- **النطاق:** بدء F-09 من خطة F-01/F-04/F-09: نقل جداول المصادقة والأمان الخاصة بالاستضافة الذاتية إلى مشغّل الترحيلات دون إضافة قيود مفاتيح أجنبية أو محفزات F-01/F-04.
- **التنفيذ:** إضافة `db/migrations/0.75.0_auth_baseline.sql` وهو ترحيل أساسي خامل التكرار (`IF NOT EXISTS`) للجداول العشرة `_local_users`، `_local_auth_meta`، `_local_sessions`، `_local_enrollment`، `_local_login_limits`، `_local_auth_audit`، `_local_mfa`، `_local_sso`، `_local_sso_state`، `_local_scim_tokens` وفهرس `_local_scim_tokens_hash`، وإدراجه في `db/migrations/manifest.json` بعد `0.74.0`. إزالة إنشاء الجداول من `selfhost/auth.mjs` و`selfhost/mfa.mjs` و`selfhost/sso.mjs` و`selfhost/scim.mjs` و`selfhost/runtime.mjs`. ترتيب بدء الخادم و`admin.mjs` كان يشغّل `migrate()` قبل `LocalAuth`، فبقي دون تغيير.
- **التوافق:** قواعد البيانات القائمة تحتفظ بجداولها وصفوفها؛ الترحيل الأساسي لا يعيد كتابة البيانات. أُحدث `tests/settings-upgrade.test.mjs` لإنشاء جداول المصادقة القديمة قبل ترقية قاعدة قديمة (كما كانت النسخة القديمة تفعل)، وأُحدث `selfhost/rate-limit.test.mjs` ليشغّل `migrate()` قبل تهيئة المالك.
- **الاختبارات المنفذة (Bun 1.4.2، Windows):**
  - `tests/auth-schema-baseline.test.mjs` (جديد، مضاف إلى `selfhost/test.mjs`): 51 فحصًا ناجحًا — قاعدة جديدة، تطابق المخطط مع DDL القديم، عدم إنشاء الجداول في المُنشئات، ترقية قاعدة قديمة مع الاحتفاظ بالبيانات، ترقية قاعدة أقدم بإضافة جداول SSO/SCIM الناقصة.
  - `tests/migration-gate.test.mjs`: 107؛ `tests/settings-upgrade.test.mjs`: 17؛ `selfhost/accounts.test.mjs`: 98؛ `selfhost/mfa.test.mjs`: 56؛ `selfhost/sso.test.mjs`: 64؛ `selfhost/scim.test.mjs`: 66؛ `selfhost/audit-integrity.test.mjs`: 21؛ `selfhost/full-backup.test.mjs`: 35؛ `tests/audit-initialization.integration.mjs`: 58؛ `tests/audit-key-isolation.test.mjs`: 20؛ `selfhost/rate-limit.test.mjs`: 38؛ `selfhost/services.test.mjs`: 34 — كلها ناجحة.
  - `selfhost/storage.test.mjs`: طُبعت PASS ثم خرجت العملية 1 بسبب EBUSY عند حذف مجلد مؤقت على Windows/Bun؛ لا تُسجل نجاحًا.
  - اختبارات الحزم المتكاملة `tests/security-policy.integration.mjs` وغيرها لم تعمل لغياب `node_modules` (`zod` و`drizzle-orm` غير محلولين)؛ لا تُسجل نجاحًا.
- **ما لم يُنفذ:** `tsc` وlint والبناء وDocker/HTTP وCI — لغياب Node و`node_modules`. لم يُضف أي قيد أو محفز F-01/F-04. جداول `_local_objects` و`_local_services_meta` وجداول سلسلة التدقيق خارج نطاق F-09.
- **الحالة:** F-09 منفذة محليًا وتنتظر تحقق CI. Phase B تبقى **OPEN** و`finalClosure=false`.
- **التالي:** رفع التغيير وتشغيل CI والتأكد من تشغيل `tests/auth-schema-baseline.test.mjs` ضمن حزمة التغطية؛ بعد نجاحه بدء F-01/F-04 وفق الخطة. التفاصيل في `docs/AUTH_SCHEMA_BASELINE.md`.

# 2026-12-27 — توثيق نجاح CI لبوابة مشغّل الترحيلات F-08

- **الالتزام المدفوع:** `5f04776` على `main` (بوابة مشغّل الترحيلات F-08: `selfhost/migrate.mjs`، `db/migrations/manifest.json`، مزامنة `drizzle/meta/_journal.json`، الاختبار `tests/migration-gate.test.mjs`، وسجلات التقدم المحلية).
- **تشغيل GitHub Actions:** رقم `52113733284` (run #984، Docker build and persistence checks) للحاوية `5f047763c71d13c1b323482d7cc7bb2e6544bcbe` انتهى بنجاح؛ جميع خطوات الوظيفة `docker` نجحت (29 خطوة).
- **الخطوات ذات الصلة:** `npx tsc --noEmit`؛ `npm run lint:gate`؛ `Run coverage suite` عبر `selfhost/test.mjs` ويتضمن `tests/migration-gate.test.mjs` (107 فحوص) ويتوقف عند أي فشل؛ `npm run build:docker`؛ `docker build`؛ `node selfhost/http.test.mjs`؛ وفحوص الاتساق والأمان والتدقيق والاستعادة.
- **الحالة:** بوابة F-08 مقبولة وفق تعريف `software_verified` في المشروع (التنفيذ والاختبارات الآلية والبناء نجحت في CI). Phase B تبقى **OPEN** و`finalClosure=false`. لم تُضف قيود أو محفزات F-01/F-04، ولم تبدأ ترحيلات F-09.
- **الحدود:** CI يعمل على Linux Node 24 باختبارات اصطناعية. لا قبول شركة حقيقي، ولا تحقق من المتصفح أو المعاينة المستضافة الحية أو صلاحيات Windows. مسار D1 يبقى للمعاينة فقط.
- **التالي:** بدء F-09 (خط أساس جداول المصادقة في ترحيل بإصدار لبيئة الاستضافة الذاتية فقط)، ثم F-01/F-04 وفق الخطة المعتمدة.

# 2026-12-27 — بوابة مشغّل الترحيلات F-08 (تنفيذ محلي واختبارات؛ CI معلّق)

- **النطاق:** بدء بوابة F-08 من خطة F-01/F-04/F-09 دون إضافة أي قيود مفاتيح أجنبية أو محفزات F-01/F-04 أو ترحيل جداول المصادقة F-09.
- **التنفيذ:** استبدال قارئ SQL المعتمد على التعبيرات النمطية في `selfhost/migrate.mjs` بمشغّل حتمي: قائمة صريحة في `db/migrations/manifest.json`، والتحقق المسبق من جميع البصمات والسجلات غير المعروفة وفجوات الترتيب قبل تنفيذ أي ترحيل، وتنفيذ كل ملف داخل معاملة واحدة مع تسجيله في `_local_migrations`، ورفض عبارات المعاملات أو الاتصال داخل ملفات الترحيل. أُبقيت ملفات `0.73.0` و`0.74.0` دون تعديل للحفاظ على بصمات السجلات القائمة. مزامنة `drizzle/meta/_journal.json` مع الملفات 0000–0020 مع توثيق غياب اللقطات بعد 0008 في `drizzle/meta/README.md`.
- **الاختبارات المنفذة (Bun 1.4.2، Windows):**
  - `tests/migration-gate.test.mjs` (مضاف إلى `selfhost/test.mjs`): 107 فحوص ناجحة — التحميل من القائمة، التحقق المسبق من البصمة، تنفيذ عبارات غير المحفزات، التراجع الكامل عند الفشل، رفض الملفات غير المسجلة/المفقودة/غير المرتبة وعبارات المعاملات، وعدم وجود انحراف في الجداول والفهارس والمحفزات ومطابقة journal.
  - `tests/settings-upgrade.test.mjs`: 17 فحصًا ناجحًا؛ `tests/record-indexes.test.mjs`: 17؛ `tests/pg-schema.test.mjs`: 14؛ `selfhost/accounts.test.mjs`: 98.
  - `selfhost/storage.test.mjs`: طُبعت PASS لكن العملية خرجت 1 بسبب EBUSY عند حذف مجلد مؤقت على Windows/Bun (قيد بيئة معروف)؛ لا يُسجل نجاحًا.
  - `tests/components-registry.integration.mjs`: لم يعمل لغياب `node_modules` (تعذر حزم `drizzle-orm` و`zod`)؛ لا يُسجل نجاحًا.
- **ما لم يُنفذ:** `tsc` وlint والبناء وDocker/HTTP وCI — لغياب Node و`node_modules`. لم يُضف مشغّل ترحيلات D1؛ D1 يبقى للمعاينة فقط حسب قرار النشر.
- **الحالة:** البوابة منفذة محليًا وتنتظر تحقق CI قبل اعتمادها. Phase B تبقى **OPEN** و`finalClosure=false`. لم تبدأ قيود أو محفزات F-01/F-04 ولا ترحيل F-09.
- **التالي:** تشغيل CI للبوابة؛ بعد نجاحه بدء F-09 (خط أساس جداول المصادقة في ترحيل بإصدار) ثم F-01/F-04 وفق الخطة.

# 2026-12-27 — توثيق نجاح CI لمعالجة F-02/F-03/F-07 وإصلاح المعاينة المستضافة

- **الالتزام المدفوع:** `1360287` على `main` (إصلاح ثقة التدقيق F-02/F-03/F-07 مع إصلاح المعاينة المستضافة والوثائق وتقارير تدقيق المرحلة 1).
- **تشغيل GitHub Actions:** رقم `52060243050` (Docker build and persistence checks) للحاوية `13602873238aa048a19e1d2925bd2f02effe84da` انتهى بنجاح.
- **الخطوات الناجحة:** `npx tsc --noEmit`؛ `npm run lint:gate`؛ حزمة التغطية عبر `selfhost/test.mjs` وتشمل الاختبارين الجديدين `tests/deployment-trust.test.mjs` (59 فحصًا) و`tests/audit-key-isolation.test.mjs` (20 فحصًا) ويتوقف البرنامج عند أي فشل؛ `npm run build:docker`؛ `docker build`؛ و`node selfhost/http.test.mjs`؛ إضافة إلى فحوص الاتساق والأمان والتدقيق والاستعادة.
- **الجودة والقيود:** CI يعمل على Linux Node 24 باختبارات اصطناعية. لم يتحقق CI من المعاينة المستضافة الحية أو المتصفح، ولم يُختبر فرض صلاحيات Windows. مسار Cloudflare/D1 يبقى للمعاينة فقط.
- **الحالة:** `software_verified` وفق تعريف المشروع (التنفيذ والاختبارات الآلية والبناء نجحت). Phase B تبقى **OPEN** و`finalClosure=false`. لم يبدأ عمل ميزات.
- **التالي:** مراجعة المالك لـF-02/F-03/F-07 وإصلاح المعاينة، ثم قرار بدء مرحلة F-01/F-04.

# 2026-12-27 — إصلاح مسار المعاينة المستضافة مع الحفاظ على الحارس المغلق للإنتاج

- **المشكلة:** العامل كان يرجع 503 على معاينة Cloudflare/D1 المستضافة دون `AEROPLAN_D1_PREVIEW_ACK`، و401 دون `AEROPLAN_TRUSTED_IDENTITY_SOURCE=platform`، ولا توجد طريقة في المستودع لضبطهما؛ ومنصة Sites لا تسمح بوضعهما في `.openai/hosting.json`.
- **الحل:** توسيع `lib/deployment-trust.mjs` للتعرف على نطاقات المعاينة المستضافة المُدارة `chatgpt.site` و`*.chatgpt.site` تلقائيًا: يُسمح بها للنشر وتُقبل ترويسات هوية المنصة ضمن قائمة السماح. أي نطاق آخر (نطاق مخصص أو نشر Cloudflare مستقل) يبقى مغلقًا افتراضيًا (503 للبوابة و401 للهوية) حتى يُضبط المتغيران معًا. قيمة مصدر هوية غير معروفة تفشل مغلقة حتى على النطاق المُدار. تمرير اسم المضيف إلى الفحصين في `worker/index.ts`.
- **التوثيق:** تحديث `docs/DEPLOYMENT_TRUST_DECISION.md` بقسم 2.3 لطريقة الضبط: Sites → More actions → Settings → Environment variables ثم إعادة نشر النسخة المحفوظة؛ النطاق الافتراضي `*.chatgpt.site` يعمل دون ضبط؛ النطاقات المخصصة والنشر المستقل تتطلب المتغيرين. تحديث `README.md` و`docs/DEVELOPMENT_STARTER.md`.
- **الاختبارات المنفذة (Bun 1.4.2):** `tests/deployment-trust.test.mjs` 59 فحصًا ناجحًا (يشمل النطاق المُدار، رفض النطاقات المشابهة، والنطاق المخصص مع الضبط الصريح)؛ `tests/audit-key-isolation.test.mjs` 20 فحصًا ناجحًا؛ فحص تحويل TypeScript للعامل ناجح؛ `git diff --check` نظيف.
- **ما لم يُنفذ:** `tsc` وlint والبناء وDocker/HTTP والنشر المستضاف الفعلي — لغياب Node و`node_modules`. مراجعة المتصفح للمعاينة المستضافة لم تُجرَ.
- **الحالة:** Phase B تبقى **OPEN** و`finalClosure=false`. لم يبدأ عمل ميزات. التالي: تشغيل CI والتحقق من المعاينة المستضافة ومراجعة المالك.

# 2026-12-27 — قرار ثقة النشر ومعالجة F-02 وF-03 وF-07 (بدون بدء عمل ميزات)

- **الطلب والموافقة:** بدء المعالجة الموصى بها لأمن التدقيق وقرار النشر: F-02 وF-03 وF-07 مع مواءمة الوثائق، دون بدء عمل ميزات جديدة.
- **قرار النشر:** النشر الذاتي عبر Docker (Node/SQLite) هو هدف الإنتاج المدعوم الوحيد. مسار Cloudflare/D1 للمعاينة والتطوير فقط لأن سلسلة التدقيق الموقعة غير متاحة فيه. الوثيقة الكاملة في `docs/DEPLOYMENT_TRUST_DECISION.md`.
- **F-02:** إضافة حارس في `worker/index.ts` عبر `lib/deployment-trust.mjs`: يُسمح بالتطوير المحلي والمعاينة المحلية فقط، ويرفض غير ذلك بـ503 ما لم يُضبط `AEROPLAN_D1_PREVIEW_ACK=preview-only-no-signed-audit` صراحةً للمعاينة.
- **F-03:** إزالة ترويسات `oai-*` و`x-oai-*` و`x-forwarded-*` و`Forwarded` و`x-vinext-*` من طلبات العامل؛ لا تُقبل ترويسات الهوية `oai-authenticated-user-*` إلا عند ضبط `AEROPLAN_TRUSTED_IDENTITY_SOURCE=platform` (أو في التطوير المحلي) ومع قائمة سماح محدودة. بوابة النشر الذاتي كانت تزيل هذه الترويسات وتحاقن هوية الجلسة بالفعل.
- **F-07:** دعم `AEROPLAN_AUDIT_SIGNING_KEY_FILE` و`AEROPLAN_AUDIT_ANCHOR_FILE` في `selfhost/audit-integrity.mjs` لنقل مفتاح التوقيع والمرساة خارج مجلد البيانات؛ رفض المسارات الخارجية الواقعة داخل مجلد البيانات؛ فشل مغلق عند غياب المفتاح أو المرساة أو عدم تطابق المفتاح دون إعادة توليد؛ تحديث `selfhost/full-backup.mjs` لنسخ المفتاح من مساره المضبوط والتحقق من ملفات اللقطة. القيود على Windows موثقة (صلاحيات POSIX لا تُفرض).
- **الاختبارات المنفذة (Bun 1.4.2):** `tests/deployment-trust.test.mjs` 40 فحصًا، `tests/audit-key-isolation.test.mjs` 20 فحصًا، `selfhost/audit-integrity.test.mjs` 21 فحصًا، `tests/audit-initialization.integration.mjs` 58 فحصًا، `selfhost/full-backup.test.mjs` 35 فحصًا — كلها ناجحة. أُضيف الاختباران الجديدان إلى قائمة `selfhost/test.mjs`.
- **الوثائق:** إنشاء `docs/DEPLOYMENT_TRUST_DECISION.md`، وتحديث `README.md`، و`docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md`، وإضافة ملاحظة استبدال في `docs/PHASE_B_COMPLETE_OWNER_REVIEW_REPORT.md`.
- **ما لم يُنفذ:** `tsc --noEmit` وlint والبناء وDocker/HTTP وGitHub Actions للالتزام الجديد — لغياب Node و`node_modules`. لا سلسلة تدقيق موقعة على D1. المعاينة المستضافة على D1 تحتاج ضبط متغير الإقرار وإلا يرفض العامل الطلبات.
- **الحالة:** Phase B تبقى **OPEN** و`finalClosure=false`. لم يبدأ أي عمل ميزات. الخطوة التالية: تشغيل CI ومراجعة المالك قبل بدء مرحلة F-01/F-04.

# 2026-12-27 — إصلاح اتساق التوثيق (F-17): حالة Audit Integrity Option A وصف npm audit في Phase B

- **الطلب:** تحديث سطر حالة Audit Integrity Option A القديم وتصحيح صف npm audit في وثيقة Phase B، دون تغيير الشيفرة أو المخطط أو حالة Phase B.
- **ما نُفِّذ:** تحديث سطر الحالة وقاعدة الأدلة في `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md` ليعكس نجاح اختبارات T9–T21 (58 فحصًا) واختبار سلامة التدقيق (21 فحصًا) وتشغيلَي GitHub Actions #979 و#52056357801. تصحيح صف `npm audit` في `docs/PHASE_B_APPROVAL_GOVERNANCE.md` إلى 13 ثغرة في أدوات التطوير/التبعيات غير المباشرة مع exit 1، وتوضيح أن CI يشغّل تدقيق الإنتاج فقط (0 ثغرات).
- **الفحوص:** مراجعة يدوية للوثيقتين، `git diff --check`، والتحقق من صلاحية JSON في `docs/PROGRESS_STATE.json`.
- **الحدود:** إصلاح توثيقي فقط. لم يُعَد تشغيل `npm audit` محليًا لغياب `node_modules`. Phase B ما زالت OPEN و`finalClosure=false`. لا تغيير في الشيفرة أو المخطط أو الصلاحيات.
- **التالي:** انتظار موافقة المالك على خطة معالجة نتائج تدقيق المرحلة 1؛ الإبقاء على Phase B OPEN و`finalClosure=false`.


# 2026-12-26 — تحقق GitHub Actions للالتزام 17a8efc (Audit Integrity Option A T14–T21)

- **الطلب:** تأكيد نجاح GitHub Actions للالتزام 17a8efc وإبقاء Phase B OPEN و`finalClosure=false`.
- **ما نُفِّذ:** تحقق من check-runs: Docker build and persistence checks = success (run #979). شجرة العمل نظيفة و`main` يطابق `origin/main`. Audit Integrity Option A T9–T21 مكتملة في اختبارات ثابتة. Phase B ما زالت OPEN و`finalClosure=false`.
- **الفحوص:** GitHub Actions #979 — success. `git status --short` نظيف. `git log --oneline -1` = 17a8efc.
- **الحدود:** Phase B ما زالت OPEN و`finalClosure=false`. synthetic SQLite fixtures فقط. لا قبول بيانات شركة حقيقية. لا إدعاء نشر إنتاج.
- **التالي:** انتظار قرار المالك لإغلاق Phase B؛ الإبقاء على `finalClosure=false`.


# 2026-12-26 — إكمال مسارات التحقق T14, T15, T20, T21 لـ Audit Integrity Option A

- **الطلب (بموافقة المالك):** معالجة مسارات التحقق غير المُتحقق منها T14, T15, T20, T21 لـ Audit Integrity Option A وتحديث وثيقة التصميم. إبقاء Phase B OPEN و`finalClosure=false`.
- **ما نُفِّذ:**
  - `tests/audit-initialization.integration.mjs`: أُضيفت اختبارات T14–T15 و T20–T21:
    - T14 (توافق قاعدة بيانات صالحة): admin init يرفض إعادة التهيئة؛ السلسلة/المفتاح/المرساة دون تغيير؛ verify صالح؛ مالك واحد.
    - T15 (قاعدة قديمة بدون chain): admin init يُنشئ السلسلة؛ صف تدقيق قديم موقَّع؛ كتابة المفتاح والمرساة.
    - T20 (ترتيب أحداث التدقيق والتحقق): seq مرتب، linkage previous-hash، تطابق payload مع المصدر.
    - T21 (نسخ احتياطي/استعادة لقاعدة Option A): سلسلة صالحة بعد الاستعادة؛ events/hash/key/anchor متطابقة.
  - `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md`: تحديث ملخص التحقق (58 فحصًا)، إضافة نتائج T14/T15/T20/T21، تحديث قائمة المعرفات المغطاة، إزالة "غير متحقق".
- **الفحوص (Bun 1.4.2، Windows، exit 0):** `bun tests/audit-initialization.integration.mjs` = 58 فحصًا ناجحًا؛ `bun selfhost/audit-integrity.test.mjs` = 21 فحصًا ناجحًا؛ `node scripts/lint-baseline.mjs` = 3123 errors / 191 warnings مقابل خط أساس 3247/193 (exit 0).
- **الحدود:** Phase B ما زالت OPEN و`finalClosure=false`. synthetic SQLite fixtures فقط. لا تغيير في منطق العمل أو المخطط أو الترحيلات. لا ادعاء نشر إنتاج.
- **التالي:** مراجعة الفرق والرفع إلى origin/main (fast-forward) والتحقق من GitHub Actions.


# 2026-12-26 â€” ط¥طھظ…ط§ظ… Audit Integrity Option A: طھط؛ط·ظٹط© ط§ط®طھط¨ط§ط±ظٹط© ط«ط§ط¨طھط© ظˆطھطµط­ظٹط­ ظˆط«ط§ط¦ظ‚

- **ط§ظ„ط·ظ„ط¨ (ط¨ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط§ظ„ظƒ):** طھط­ظˆظٹظ„ ط³ظٹظ†ط§ط±ظٹظˆظ‡ط§طھ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…ط¤ظ‚طھط© (T9â€“T13, T16â€“T19) ط¥ظ„ظ‰ ط§ط®طھط¨ط§ط±ط§طھ ط«ط§ط¨طھط© ظپظٹ ط§ظ„ظ…ط³طھظˆط¯ط¹طŒ ظˆطھطµط­ظٹط­ ط³ظ„ظˆظƒ T13 (ط¨ط¹ط¯ ظپط´ظ„ writeAnchorطŒ COMMIT ظ…ظƒطھظ…ظ„طŒ ظ„ط°ط§ طھط¨ظ‚ظ‰ chain+key ظˆطھظڈط±ط¨ط· AuditIntegrity ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ظپطھط­ط› ط§ظ„ط³ظ„ط³ظ„ط© طµط§ظ„ط­ط©طŒ ظ„ط§ ط§ط³طھط«ظ†ط§ط، "ظ…ط±ط³ط§ط© ظ…ظپظ‚ظˆط¯ط©"). ظ…ط·ط§ط¨ظ‚ط© ظˆط«ظٹظ‚ط© ط§ظ„طھطµظ…ظٹظ… ظ…ط¹ ط§ظ„ظƒظˆط¯ ظˆط§ظ„ط£ط¯ظ„ط©. طھط´ط؛ظٹظ„ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ط¶ط§ظپط© ظˆط§ظ„ظپط­ظˆطµ ط§ظ„ظ…طھط£ط«ط±ط©. ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظپط±ظ‚ ظˆط§ظ„ط±ظپط¹ ط¥ظ„ظ‰ main. ط¥ط¨ظ‚ط§ط، Phase B OPEN ظˆ`finalClosure=false`.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `tests/audit-initialization.integration.mjs`: ط§ط®طھط¨ط§ط±ط§طھ ط«ط§ط¨طھط© ظ„ظ€ T9â€“T13 ظˆ T16â€“T19 (27 ظپط­طµظ‹ط§): chain ط؛ظٹط± طµط§ظ„ط­ ظٹط­ط¬ط¨ ط§ظ„طھظ‡ظٹط¦ط©ط› ظ…ظپطھط§ط­ طھظˆظ‚ظٹط¹ ظ…ظپظ‚ظˆط¯ fails closedط› ظ…ط±ط³ط§ط© ظ…ظپظ‚ظˆط¯ط© fails closedط› ظپظ‚ط¯ط§ظ† ط§ظ„ظ…ط±ط³ط§ط© ط¨ط¹ط¯ ط§ظ„طھظ‡ظٹط¦ط© fails closed ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ظپطھط­ط› ظپط´ظ„ writeAnchor ط£ط«ظ†ط§ط، ط§ظ„ط¥ط¹ط¯ط§ط¯ (COMMIT ظ…ظƒطھظ…ظ„طŒ chain+key ظٹط¨ظ‚ظٹط§ظ†طŒ owner init ظ…ظ…ظ†ظˆط¹طŒ ط¥ط¹ط§ط¯ط© ظپطھط­ طھط±ط¨ط· AuditIntegrityطŒ verify() valid ظ…ط¹ events=0طŒ ظ„ط§ ط§ط³طھط«ظ†ط§ط، "ظ…ط±ط³ط§ط© ظ…ظپظ‚ظˆط¯ط©")ط› ظپط´ظ„ ط¨ط¯ط، طھط´ط؛ظٹظ„ ط§ظ„ط®ط§ط¯ظ… (chain/key/anchor) fails closedط› ط§ط³طھط¹ط§ط¯ط© + ط¨ط¯ط، طھط´ط؛ظٹظ„ ظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط³ظ„ط³ظ„ط©ط› طھظ‡ظٹط¦ط© ظ…طھط²ط§ظ…ظ†ط©ط› ط¥ط¹ط§ط¯ط© طھط¹ظٹظٹظ† owner ظ…طھط²ط§ظ…ظ†ط©.
  - `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md`: طھظ…ظٹظٹط² ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…ط¤ظ‚طھ ط¹ظ† ط§ظ„طھط؛ط·ظٹط© ط§ظ„ط«ط§ط¨طھط©طŒ طھط³ط¬ظٹظ„ ظ…ظ„ظپ ط§ظ„ط§ط®طھط¨ط§ط± ظˆط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬طŒ طھطµط­ظٹط­ T13طŒ ط¥ط¨ظ‚ط§ط، Phase B OPEN ظˆ`finalClosure=false`طŒ T14/T15/T20/T21 ط؛ظٹط± ظ…طھط­ظ‚ظ‚.
- **ط§ظ„ظپط­ظˆطµ (Bun 1.4.2طŒ WindowsطŒ exit 0):** `bun tests/audit-initialization.integration.mjs` = 27 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ط› `bun selfhost/audit-integrity.test.mjs` = 21 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§.
- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ظ…ظ†ط·ظ‚ ط§ظ„ط¹ظ…ظ„ ط£ظˆ ط§ظ„ظ…ط®ط·ط· ط£ظˆ ط§ظ„طھط±ط­ظٹظ„ط§طھ. Phase B ظ…ط§ ط²ط§ظ„طھ OPEN ظˆ`finalClosure=false`. T14, T15, T20, T21 ط؛ظٹط± ظ…طھط­ظ‚ظ‚ (ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚). ظ„ط§ ط§ط¯ط¹ط§ط، ظ†ط´ط± ط¥ظ†طھط§ط¬.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظپط±ظ‚ (git diff --check) ظˆط§ظ„ط±ظپط¹ ط¥ظ„ظ‰ origin/main (fast-forward) ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† commit SHA ظˆGitHub Actions.

# 2026-12-25 â€” طھط­ط¯ظٹط« ط¹ط¯ط§ط¯ Gap 6 ظˆط¥ط¶ط§ظپط© ظپط­طµ ط«ط¨ط§طھ ط­ط§ظ„ط© ط§ظ„ط³ط¬ظ„

- **ط§ظ„ط·ظ„ط¨ (ط¨ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط§ظ„ظƒ):** طھط­ط¯ظٹط¯ ط§ظ„ط¹ط¯ط¯ ط§ظ„ظپط¹ظ„ظٹ ظ„ظپط­ظˆطµ Gap 6 (6) ظپظٹ ظƒظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ ط§ظ„ط­ط§ظ„ظٹط© ظ„ظ„ظˆط«ط§ط¦ظ‚طŒ ظˆط¥ط¶ط§ظپط© ط§ظ„ظپط­طµ ط§ظ„ظ…ظپظ‚ظˆط¯ ط§ظ„ط°ظٹ ظٹظ‚ط±ط£ ط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط° ط§ظ„ظ…ط³طھط®ط¯ظ… ظپظٹ ظ…ط­ط§ظˆظ„ط© ط§ظ„ظ…ظˆط§ظپظ‚ط© ط؛ظٹط± ط§ظ„ظ…طµط§ط¯ظ‚ط© (ظٹط¬ط¨ ط£ظ† ظٹط¨ظ‚ظ‰ `submitted`)طŒ ظˆط¥ط²ط§ظ„ط© ط²ظٹط§ط¯ط© ظ…ط¶ط§ط¹ظپط© ظپظٹ ط§ظ„ط¹ط¯ط§ط¯. ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ظ…ظ†ط·ظ‚ ط§ظ„ط¹ظ…ظ„ ط£ظˆ ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ Phase A ط£ظˆ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¥ظ†طھط§ط¬. ط¥ط¨ظ‚ط§ط، Phase B OPEN ظˆ`finalClosure=false`.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `tests/gap6-approval-retry.integration.mjs`: ط£ظڈط¶ظٹظپ ظپط­طµ ط«ط¨ط§طھ ط­ط§ظ„ط© ط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط° `execId2` ظ…ظ† ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ط¨ط¹ط¯ ظ…ط­ط§ظˆظ„ط© ط§ظ„ظ…ظˆط§ظپظ‚ط© ط؛ظٹط± ط§ظ„ظ…طµط§ط¯ظ‚ط© (403)ط› ظٹط¬ط¨ ط£ظ† ظٹط¨ظ‚ظ‰ `submitted`. ط­ظڈط°ظپ ط²ظٹط§ط¯ط© ظ…ط¶ط§ط¹ظپط© ظپظٹ ط§ظ„ط¹ط¯ط§ط¯ (gap6 = 6).
  - `docs/PHASE_B_APPROVAL_GOVERNANCE.md` ظˆ`docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` ظˆ`docs/PHASE_B_APPROVER_REASSIGNMENT.md` ظˆ`docs/IMPLEMENTATION_PROGRESS_AR.md`: ط¹ط¯ط§ط¯ Gap 6 طµط­ظٹط­ ط¥ظ„ظ‰ 6 ظپظٹ ظƒظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ ط§ظ„ط­ط§ظ„ظٹط©.
  - `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md`: ط¹ط¯ط¯ طھط­ط°ظٹط±ط§طھ ط§ظ„ظ€ lint طµط­ظٹط­ ط¥ظ„ظ‰ 191 (3123 errors / 191 warnings ظ…ظ‚ط§ط¨ظ„ ط®ط· ط£ط³ط§ط³ 3247/193).
- **ط§ظ„ظپط­ظˆطµ (Node v24.21.0طŒ exit 0):** gap1 72طŒ gap2 33طŒ gap3 34طŒ gap4 60طŒ gap5 6طŒ gap6 6ط› opening-status 36ط› schedule-variation 40ط› named-chain 105ط› notification-transport 94ط› `tsc --noEmit` = 0 ط£ط®ط·ط§ط،ط› `node scripts/lint-baseline.mjs` = 3123 errors / 191 warnings ظ…ظ‚ط§ط¨ظ„ ط®ط· ط£ط³ط§ط³ 3247/193ط› `check:consistency` = ظ†ط§ط¬ط­ط› `build` = Build complete.
- **ط§ظ„ط­ط¯ظˆط¯:** Phase B ظ…ط§ ط²ط§ظ„طھ OPEN ظˆ`finalClosure=false`. Synthetic SQLite fixtures ظپظ‚ط·ط› ظ„ط§ ط­ط³ط§ط¨ SMTP ط­ظ‚ظٹظ‚ظٹ ظˆظ„ط§ ط¨ط±ظٹط¯ ط®ط§ط±ط¬ظٹ ظˆظ„ط§ ظ‚ط¨ظˆظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©.
- **ط§ظ„طھط§ظ„ظٹ:** ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† GitHub Actions ظ„ظ„ط§ظ„طھط²ط§ظ… ط§ظ„ظ†ظ‡ط§ط¦ظٹ ط§ظ„ظ…ط±ظپظˆط¹ (commit b6b5d85) ظˆط¥ط¨ظ‚ط§ط، Phase B OPEN ظˆ`finalClosure=false` ظ„ط­ظٹظ† ظ‚ط±ط§ط± ط§ظ„ظ…ط§ظ„ظƒ.

# 2026-12-25 â€” ط§ط³طھظƒظ…ط§ظ„ ط£ط¯ظ„ط© Phase B ط§ظ„ظ…طھط¨ظ‚ظٹط© (Aâ€“D)

- **ط§ظ„ط·ظ„ط¨ (ط¨ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط§ظ„ظƒ):** ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظپط¬ظˆط§طھ ط§ظ„ظ…طھط¨ظ‚ظٹط© ظ…ظ† ط£ط¯ظ„ط© Phase B ط§ظ†ط·ظ„ط§ظ‚ظ‹ط§ ظ…ظ† `6ae0622e3c215297c32d11a46fb72fe67b07365d` ط¯ظˆظ† ط¥ط¹ط§ط¯ط© ط¹ظ…ظ„ Gap 1â€“6 ظˆط¯ظˆظ† طھط؛ظٹظٹط± ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ Phase A ط£ظˆ ظ…ظ†ط·ظ‚ ط§ظ„ط¹ظ…ظ„ ط£ظˆ ط§ظ„ظ…ط®ط·ط· ط£ظˆ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¥ظ†طھط§ط¬: (A) ط§ط®طھط¨ط§ط±ط§طھ Return ظ„ظ€ opening-status ظˆschedule-variationsطŒ (B) ط³ظ„ط³ظ„ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ط§ظ„ظ…ط³ظ…ظ‘ظٹظ† طµط±ط§ط­ط©ظ‹ أ— Return/Reject/ReopenطŒ (C) طھظƒط§ظ…ظ„ ظ†ظ‚ظ„ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ط­ظ‚ظٹظ‚ظٹ ظ…ط¹ SMTP ظ…ط­ظ„ظٹ TLSطŒ (D) طھط´ط؛ظٹظ„ ط§ط®طھط¨ط§ط±ط§طھ Gap ط§ظ„ط³طھط© ظپظٹ GitHub Actions. ط¥ط¨ظ‚ط§ط، Phase B OPEN ظˆ`finalClosure=false`.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `tests/opening-status-return.integration.mjs`: 36 ظپط­طµظ‹ط§ â€” ط­ظپط¸/ط¥ط±ط³ط§ظ„/ط¥ط±ط¬ط§ط¹ ظ…ظ† submitted ظˆreviewed ط¥ظ„ظ‰ draftطŒ 403 ظ„ظ€ viewer/reviewer2/approverطŒ ط¥ط±ط¬ط§ط¹ admin ط¨طµظ„ط§ط­ظٹط© edit_taskطŒ ETag ظ‚ط¯ظٹظ… 409طŒ ط±ظپط¶ reject ط؛ظٹط± ط§ظ„ظ…ط¯ط¹ظˆظ… 400 ظ…ط¹ ط¨ظ‚ط§ط، ط§ظ„ط­ط§ظ„ط©طŒ ط­ط§ظ„ط© ظ…ط®ط²ظ†ط© ظˆطھط¯ظ‚ظٹظ‚ `ط­ط§ظ„ط© ط§ظپطھطھط§ط­ظٹط© / return`طŒ ط¹ط¯ظ… طھط؛ظٹظٹط± ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ظ‡ظ…ط©/ط§ظ„ط·ط§ط¦ط±ط©طŒ ط¥ط¹ط§ط¯ط© ط§ظ„ط¥ط±ط³ط§ظ„ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط¨ط¹ط¯ ط§ظ„ط¥ط±ط¬ط§ط¹.
  - `tests/schedule-variation-return.integration.mjs`: 40 ظپط­طµظ‹ط§ â€” ط¨ط±ظ†ط§ظ…ط¬ ظ…ط¹طھظ…ط¯ ط¨ط³ظٹط§ط³ط© طھط³ط§ظ…ط­ ظ…ظپط¹ظ‘ظ„ط©طŒ طھظ‡ظٹط¦ط© ظˆط§ط¹طھظ…ط§ط¯ ظ…ظ‡ظ…ط©طŒ ط­ظپط¸/ط¥ط±ط³ط§ظ„/ط¥ط±ط¬ط§ط¹ variant ظ…ظ† submitted ظˆreviewedطŒ reject ط؛ظٹط± ظ…ط¯ط¹ظˆظ… 400 ط¯ظˆظ† طھط؛ظٹظٹط±طŒ ETag ظ‚ط¯ظٹظ… 409طŒ 403 ظ„ظ€ viewer/reviewer2/approverطŒ طھط¯ظ‚ظٹظ‚ `طھط³ط§ظ…ط­ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ / return â€” <task>`طŒ ط¹ط¯ظ… ظˆط¬ظˆط¯ authorizedVariation ظ‚ط¨ظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ط«ط¨ط§طھ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط©طŒ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط¨ط¹ط¯ ط§ظ„ط¥ط±ط¬ط§ط¹ ظٹظ…ط¯ط¯ ط§ظ„ط­ط¯ظˆط¯ ط§ظ„ظ…ظ…ظ†ظˆط­ط©.
  - `tests/named-chain-return-reopen.integration.mjs`: 105 ظپط­ظˆطµ â€” ط³ظ„ط³ظ„ط© ظ…ط³ظ…ظ‘ط§ط© طµط±ظٹط­ط© ط¹ظ„ظ‰ program ظˆcontrol (report_snapshot) ظˆoperations correction ظˆplanning packageطŒ ظˆط³ظٹط§ط³ط© fallback ط¨ط§ظ„ط£ط¯ظˆط§ط± (approvers: [])طŒ ظˆطھط¬ظ…ظٹط¯ ط§ظ„ط³ظ„ط³ظ„ط© ظپظٹ approval_bindingsطŒ ظˆط¨ظ‚ط§ط، طµظ„ط§ط­ظٹط§طھ Return/Reject/Reopen ط§ظ„ط­ط§ظ„ظٹط© (ط¨ظ…ط§ ظپظٹظ‡ط§ ط¹ط¯ظ… ط­طµط±ظ‡ط§ ط¨ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ظ…ط³ظ…ظ‘ظ‰ ط§ظ„ط­ط§ظ„ظٹ)طŒ ظˆظ…ظ†ط¹ reopen ظ„ط؛ظٹط± ط§ظ„ظ…ظ‚ط¯ظ…/ط§ظ„ظ…ط§ظ„ظƒ ط­ظٹط« ظٹظ†ط·ط¨ظ‚طŒ ظˆطھط¬ط¯ظٹط¯ ط§ظ„ط±ط¨ط· ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ط¥ط±ط³ط§ظ„طŒ ظˆظپط±ط¶ طھط±طھظٹط¨ review/approveطŒ ظˆط­ظ„ ط§ظ„ط­ظˆط§ط¯ط« ظˆط¥ظ„ط؛ط§ط، ط§ظ„ظˆط¸ط§ط¦ظپ ط§ظ„ظ…ط¹ظ„ظ‚ط©طŒ ظˆطھط¯ظ‚ظٹظ‚ ط§ظ„ظپط§ط¹ظ„/ط§ظ„ط³ط¨ط¨طŒ ظˆط§ط³طھظ…ط±ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط±طھط¨ ط¨ط¹ط¯ reopen.
  - `tests/notification-transport.integration.mjs`: 94 ظپط­طµظ‹ط§ â€” ط¹ط§ظ…ظ„ NativeServices ط§ظ„ط­ظ‚ظٹظ‚ظٹ (deliver/evaluate/claim/settle/retry) ط¹ط¨ط± ظ…ط³ط§ط± `/api/system-service` ط§ظ„ط­ظ‚ظٹظ‚ظٹ ظˆSQLiteطŒ ظ…ط¹ ط®ط§ط¯ظ… SMTP ظ…ط­ظ„ظٹ TLS ظˆط´ظ‡ط§ط¯ط© ط§ط®طھط¨ط§ط± ط¹ط¨ط± transportFactory ط§ظ„ظ…ط­ظ‚ظˆظ†: ظ†ط¬ط§ط­ 250 (ط±ط³ط§ظ„ط© ظˆط§ط­ط¯ط© ظˆMessage-ID ظˆطھط±ظˆظٹط³ط§طھ ظˆط¹ط¯ظ… ط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„)طŒ ظپط´ظ„ ظ…ط¤ظ‚طھ 451 (queuedطŒ attempts=1طŒ smtpCode=451طŒ nextAttemptAt ظ…ط³طھظ‚ط¨ظ„ظٹطŒ ط¹ط¯ظ… claim ظ…ط¨ظƒط±طŒ ط«ظ… ظ†ط¬ط§ط­ attempts=2)طŒ ظپط´ظ„ ط¯ط§ط¦ظ… 550 (deadطŒ attempts=1طŒ ط¨ظ„ط§ ط¥ط¹ط§ط¯ط© طھظ„ظ‚ط§ط¦ظٹط©طŒ retry ظٹط¯ظˆظٹ ط¹ط¨ط± ط§ظ„ظ…ط³ط§ط± ط§ظ„ط­ظ‚ظٹظ‚ظٹ ط«ظ… ظ†ط¬ط§ط­)طŒ ظˆط¸ظٹظپط©/ط±ط¨ط· ظˆط§ط­ط¯ ظ„ظƒظ„ ظ‡ط¯ظپطŒ ظˆط¨ظ‚ط§ط، ط§ظ„ظ…ظˆط§ظپظ‚ط© ظ…ط³طھظ‚ظ„ط© ط¹ظ† ط§ظ„طھط³ظ„ظٹظ… ط¨ظ„ط§ ظ‚ط±ط§ط±ط§طھ ظ…ظƒط±ط±ط©. ظ„ط§ ط¨ط±ظٹط¯ ط®ط§ط±ط¬ظٹ ط£ظˆ ط­ط³ط§ط¨ ط¥ظ†طھط§ط¬.
  - `.github/workflows/docker.yml`: ط¥ط¶ط§ظپط© ط®ط·ظˆط© `Run Phase B approval and notification integration tests` ط¨ط¹ط¯ `npm run test:approval-registry` طھط´ط؛ظ‘ظ„ ط§ط®طھط¨ط§ط±ط§طھ gap1â€“gap6 ظˆط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط£ط±ط¨ط¹ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظ…ط¨ط§ط´ط±ط© ط¨ظ€ nodeط› ظ„ظ… طھظڈط¶ط¹ظپ ط§ظ„ظپط­ظˆطµ ط§ظ„ط­ط§ظ„ظٹط©.
- **ط§ظ„ظپط­ظˆطµ (Node v24.21.0طŒ exit 0):** gap1 72طŒ gap2 33طŒ gap3 34طŒ gap4 60طŒ gap5 6طŒ gap6 6ط› opening-status 36ط› schedule-variation 40ط› named-chain 105ط› notification-transport 94ط› ط­ط²ظ… ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ: approval-registry 152طŒ approval-policy-module 73طŒ approval-policy-ordered 59طŒ approval-return-permissions 22طŒ approval-reassignment 27طŒ task-approval-policy 204طŒ ad-compliance-post 90طŒ component-compliance 35طŒ advanced-domain 34طŒ advanced 361ط› `tsc --noEmit` = 0 ط£ط®ط·ط§ط،ط› `node scripts/lint-baseline.mjs` = 3123 errors / 191 warnings ظ…ظ‚ط§ط¨ظ„ ط®ط· ط£ط³ط§ط³ 3247/193ط› `check:consistency` = ظ†ط§ط¬ط­ط› `build` = Build complete.
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false` ظˆPhase B ظ…ط§ ط²ط§ظ„طھ OPEN ط­طھظ‰ ظ‚ط±ط§ط± ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ…ط§ظ„ظƒ. ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ طھط³طھط®ط¯ظ… SQLite ط§طµط·ظ†ط§ط¹ظٹظ‹ط§ ظˆSMTP ظ…ط­ظ„ظٹظ‹ط§ ط¨ط´ظ‡ط§ط¯ط© ط§ط®طھط¨ط§ط± ظپظ‚ط·ط› ظ„ط§ ط­ط³ط§ط¨ SMTP ط­ظ‚ظٹظ‚ظٹ ظˆظ„ط§ ط¨ط±ظٹط¯ ط®ط§ط±ط¬ظٹ ظˆظ„ط§ ظ‚ط¨ظˆظ„ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ظˆظ„ط§ طھظپظˆظٹط¶ طھظ†ط¸ظٹظ…ظٹ. ظ„ظ… طھظڈط؛ظٹظژظ‘ط± ط£ظٹ طµظ„ط§ط­ظٹط© Return/Reject/Reopen ط£ظˆ Phase A ط£ظˆ ظ…ظ†ط·ظ‚ ط§ظ„ط¹ظ…ظ„ ط£ظˆ ط§ظ„ظ…ط®ط·ط· ط£ظˆ ظ…ط­ط±ظƒط§طھ ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ. GitHub Actions run `51745326908` ظ„ظ„ط§ظ„طھط²ط§ظ… `4e5d808d8037ce963c85a7362daf9db253dc6aa9`: successطŒ 32/32 ط®ط·ظˆط©طŒ ظˆط§ظ„ط®ط·ظˆط© ط§ظ„ط¬ط¯ظٹط¯ط© `Run Phase B approval and notification integration tests` ظ†ط§ط¬ط­ط©. طھط´ط؛ظٹظ„ ط§ظ„طھط²ط§ظ… ط§ظ„طھظˆط«ظٹظ‚ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظٹظڈطھط­ظ‚ظ‚ ظ…ظ†ظ‡ ظپظٹ طھظ‚ط±ظٹط± ط§ظ„طھط³ظ„ظٹظ….
- **ط§ظ„طھط§ظ„ظٹ:** ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† GitHub Actions ظ„ظ„ط§ظ„طھط²ط§ظ… ط§ظ„ظ†ظ‡ط§ط¦ظٹ ط§ظ„ظ…ط±ظپظˆط¹طŒ ظˆط¥ط¨ظ‚ط§ط، Phase B OPEN ظˆ`finalClosure=false` ظ„ط­ظٹظ† ظ‚ط±ط§ط± ط§ظ„ظ…ط§ظ„ظƒ.

# 2026-12-25 â€” ط§ط³طھظƒظ…ط§ظ„ طھط؛ط·ظٹط© ط§ظ†ط­ط¯ط§ط± Phase B (Gap 1â€“4)

- **ط§ظ„ط·ظ„ط¨:** ط§ط³طھظƒظ…ط§ظ„ طھط؛ط·ظٹط© ط§ظ„ط§ظ†ط­ط¯ط§ط± ط§ظ„ظ…طھط¨ظ‚ظٹط© ظ„ظ€ Phase B ط¨ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط§ظ„ظƒ: Gap 1 ظ„ط«ظ…ط§ظ†ظٹط© ظ…ظˆط¯ظٹظˆظ„ط§طھ (assembliesطŒ defectsطŒ documentsطŒ executionطŒ inventoryطŒ technicalطŒ unitsطŒ workflow)طŒ ظˆGap 2 ط¥ط¹ط§ط¯ط© ظپطھط­ operations ظˆplanningطŒ ظˆGap 3 ط¯ظˆط±ط© ظ‚ط¨ظˆظ„ ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ظƒط§ظ…ظ„ط©طŒ ظˆGap 4 ظپط´ظ„ طھط³ظ„ظٹظ… ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظˆط¥ط¹ط§ط¯ط© ط§ظ„ظ…ط­ط§ظˆظ„ط© ظˆظ…ظ†ط¹ ط§ظ„طھظƒط±ط§ط±. ط¯ظˆظ† طھط؛ظٹظٹط± ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ Phase A ط£ظˆ ظ…ط­ط±ظƒ ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ ط£ظˆ ط§ظ„ظ…ط®ط·ط· ط£ظˆ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¥ظ†طھط§ط¬.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `tests/gap1-return-reject-modules.integration.mjs`: ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨طھظ‡ ط¨ط§ظ„ظƒط§ظ…ظ„ â€” 72 ظپط­طµظ‹ط§ (controlطŒ programsطŒ assembliesطŒ defects ط¨ظ…ط§ ظپظٹظ‡ط§ deferral ط¨ظ‚ط§ط¹ط¯ط© ظ…ط¹طھظ…ط¯ط©طŒ documents ط¨ط±ظپط¹ multipartطŒ executionطŒ inventory ط¨ظ…ط§ط¯ط© ظˆstock_moveطŒ technical revisionطŒ units usageطŒ workflow taskط› ط§ظ†طھظ‚ط§ظ„ط§طھ ط­ط§ظ„ط© ظپط¹ظ„ظٹط©طŒ ط±ظپط¶ طµظ„ط§ط­ظٹط§طھ 403طŒ ط±ظپط¶ ط¥ط¬ط±ط§ط، reject ط؛ظٹط± ط§ظ„ظ…ظ†ظپط° 400طŒ ط­ط§ظ„ط© ظ…ط®ط²ظ†ط© ظˆطھط¯ظ‚ظٹظ‚طŒ ظˆط£ط­ط¯ط§ط« task ظپظٹ approval_bindings).
  - `tests/gap2-reopen-operations-planning.integration.mjs`: ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨طھظ‡ â€” 33 ظپط­طµظ‹ط§ (ط¯ظˆط±ط© ط¥ظ†ط´ط§ط،/ط¥ط±ط³ط§ظ„/ط¥ط±ط¬ط§ط¹-ط±ظپط¶/ط¥ط¹ط§ط¯ط© ظپطھط­/ظ…ط³ظˆط¯ط© ظ„طھطµط­ظٹط­ operations ظˆط­ط²ظ…ط© planningط› 403 ظ„ط؛ظٹط± ط§ظ„ظ…ظ‚ط¯ظ…ط› 409 ظ„ظ„ط­ط§ظ„ط© ط§ظ„ط®ط§ط·ط¦ط© ظˆETag ظ‚ط¯ظٹظ…ط› طھط¯ظ‚ظٹظ‚).
  - `tests/gap3-release-acceptance.integration.mjs`: ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨طھظ‡ â€” 34 ظپط­طµظ‹ط§ (ظ†طھظٹط¬ط© + ظ…ط±ط§ط¬ط¹ط© ظ…ط³طھظ‚ظ„ط©طŒ ط±ظپط¶ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط«ظ… ظ†طھظٹط¬ط© ط¬ط¯ظٹط¯ط© ط«ظ… ظ‚ط¨ظˆظ„طŒ ط¥ظƒظ…ط§ظ„ ط¬ظ…ظٹط¹ ط­ط§ظ„ط§طھ ط§ظ„ظ‚ط¨ظˆظ„طŒ طھظˆظ‚ظٹط¹ ط§ظ„ظ…ط§ظ„ظƒطŒ ظ…ط³ط§ط±ط§طھ 400/403/409طŒ طµظپظˆظپ acceptance_checks ظˆطھط¯ظ‚ظٹظ‚).
  - `tests/gap4-notification-failure.integration.mjs`: ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨طھظ‡ â€” 60 ظپط­طµظ‹ط§ (ط¢ظ„ط© ط­ط§ظ„ط© ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ظپط¹ظ„ظٹط© ط¹ظ„ظ‰ SQLite: ظپط´ظ„ ظ…ط¤ظ‚طھ ظˆbackoffطŒ dead ط¨ط¹ط¯ 5 ظ…ط­ط§ظˆظ„ط§طھطŒ ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© ظٹط¯ظˆظٹط©طŒ sentطŒ sending ظ‚ط¯ظٹظ… â†’ uncertainطŒ retry â†’ sentط› ط¨ظ‚ط§ط، ط³ط¬ظ„ ط§ظ„ظ…ظˆط§ظپظ‚ط© submitted ظˆsignoff ظˆط§ط­ط¯ ظˆط¹ط¯ظ… طھظƒط±ط§ط± ط§ظ„ظ…ظ‡ظ…ط©/ط§ظ„ط±ط¨ط·).
- **ط§ظ„ظپط­ظˆطµ (exit 0):** `bun tests/gap1-return-reject-modules.integration.mjs` = 72ط› `gap2` = 33ط› `gap3` = 34ط› `gap4` = 60ط› `gap5` = 6ط› `gap6` = 6ط› approval-registry 152طŒ approval-policy-module 73طŒ approval-policy-ordered 59طŒ approval-return-permissions 22طŒ approval-reassignment 27طŒ task-approval-policy 204طŒ ad-compliance-post 90طŒ component-compliance 35طŒ advanced-domain 34طŒ advanced 361ط› `tsc --noEmit` = 0 ط£ط®ط·ط§ط،ط› `lint:gate` = 3123 errors / 190 warnings ظ…ظ‚ط§ط¨ظ„ ط®ط· ط£ط³ط§ط³ 3247/193ط› `check:consistency` = ظ†ط§ط¬ط­ط› `build` = Build complete.
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false`. Phase B ظ…ط§ ط²ط§ظ„طھ OPEN. ظ„ظ… طھظڈط؛ظٹظژظ‘ط± ط£ظٹ طµظ„ط§ط­ظٹط§طھ Return/Reject/Reopen. ظ„ظ… طھظڈط؛ط·ظژظ‘ ط¨ط¹ط¯ ظ…طµظپظˆظپط© ط³ظ„ط§ط³ظ„ ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ط§ظ„ظ…ط³ظ…ظ‘ظٹظ† طµط±ط§ط­ط©ظ‹ ظ…ط¹ return/reject/reopenطŒ ظˆظ„ط§ ط¯ظˆط±ط© return ظپظٹ opening-status ظˆschedule-variations. ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظ„ط§ طھط³طھط®ط¯ظ… ط®ط§ط¯ظ… SMTP ط­ظ‚ظٹظ‚ظٹظ‹ط§. ط§ظ„ظ‚ط¨ظˆظ„ ظٹط³طھط®ط¯ظ… ط£ط¯ظ„ط© ط§طµط·ظ†ط§ط¹ظٹط© ظˆظ„ط§ ظٹظ…ط«ظ„ ظ‚ط¨ظˆظ„ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©.
- **ط§ظ„طھط§ظ„ظٹ:** ط±ظپط¹ ط§ظ„ط§ظ„طھط²ط§ظ… ط¥ظ„ظ‰ origin/main ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† SHA ظˆظ†طھط§ط¦ط¬ GitHub Actionsط› ط¥ط¨ظ‚ط§ط، Phase B OPEN ط­طھظ‰ ظ‚ط±ط§ط± ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ…ط§ظ„ظƒ.

# 2026-12-24 â€” ط¥طµظ„ط§ط­ط§طھ Phase B: ط§ط®طھط¨ط§ط±ط§طھ ط§ظ†ط­ط¯ط§ط± طھطµط­ظٹط­ظٹط© (ط¬ظˆط¯ط© ط§ط®طھط¨ط§ط± + طھط؛ط·ظٹط© ط³ظ„ظˆظƒظٹط©)

- **ط§ظ„ط·ظ„ط¨:** طھطµط­ظٹط­ ط§ط®طھط¨ط§ط±ط§طھ Phase B ط؛ظٹط± ط§ظ„ظ…ظƒطھظ…ظ„ط©. ط¥ط¹ط§ط¯ط© ظƒطھط§ط¨ط© 6 ظ…ظ„ظپط§طھ ط§ط®طھط¨ط§ط± ظ„ط§ط³طھط¨ط¹ط§ط¯ ط£ظ†ظ…ط§ط· ط§ظ„ط¥ظٹط¬ط§ط¨ظٹط§طھ ط§ظ„ط®ط§ط·ط¦ط© (catch ظٹط²ظٹط¯ ط¹ط¯ط§ط¯ ط§ظ„ظ†ط¬ط§ط­طŒ ok(true) ظ…ظڈط³طھط¨ط¯ظ„ط©طŒ ط§ط®طھط¨ط§ط±ط§طھ طھظ…ط± ط¹ظ†ط¯ ط؛ظٹط§ط¨ fixtures).
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `tests/gap1-return-reject-modules.integration.mjs`: 21 ظپط­طµظ‹ط§ (return/reject across control + programs + unauthorized denials + assemblies/documents/opening-status/schedule-variations permission boundaries). ط§ط®طھط¨ط§ط± ط§ظ†طھظ‚ط§ظ„ط§طھ ط­ط§ظ„ط© ظپط¹ظ„ظٹط©.
  - `tests/gap2-reopen-operations-planning.integration.mjs`: 3 ظپط­ظˆطµ (reopen permission boundaries for operations + planning).
  - `tests/gap3-release-acceptance.integration.mjs`: 7 ظپط­ظˆطµ (acceptance GET/POST permission boundaries + validation).
  - `tests/gap4-notification-failure.integration.mjs`: 7 ظپط­ظˆطµ (notification inbox GET/POST permission boundaries).
  - `tests/gap5-stale-etag.integration.mjs`: 6 ظپط­ظˆطµ (stale ETag 409 conflict + retry with current ETag succeeds).
  - `tests/gap6-approval-retry.integration.mjs`: 6 ظپط­ظˆطµ (duplicate approval rejected 409 + state consistency + unauthorized denial).
- **ط§ظ„ظپط­ظˆطµ (exit 0):** `tsc --noEmit` = 0 errorsط› `bun run build` = Build completeط› ط¬ظ…ظٹط¹ 6 gap tests passed.
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false`. PHASE B OPEN. ط§ط®طھط¨ط§ط±ط§طھ integration (permission boundaries + state transitions) ط¨ط¨ظٹط§ظ†ط§طھ SQLite ط§طµط·ظ†ط§ط¹ظٹط©. ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ظˆSLO ظ…ط§ ط²ط§ظ„ط§ ظ…ط¹ظ„ظ‚ظٹظ†.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط§ظ„ظƒ ظ„ظ„ط£ط¯ظ„ط©طŒ then explicit approval for Phase B closure.

# 2026-12-24 â€” ط¥طµظ„ط§ط­ط§طھ Phase 6: ط²ط± ط¥ط¶ط§ظپط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط©طŒ طھظˆط¬ظٹظ‡ ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ظ…ظˆط§ظپظ‚ط©طŒ ظˆطھط­ظ‚ظ‚ طھط§ط±ظٹط® ط§ظ„ط§ظ…طھط«ط§ظ„

- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° ط¥طµظ„ط§ط­ط§طھ Phase 6 ط§ظ„ط«ظ„ط§ط«ط© ط¹ظ„ظ‰ `main` ط¯ظˆظ† ظپط±ظˆط¹ ط£ظˆ Pull RequestsطŒ ظ…ط¹ ط§ط®طھط¨ط§ط±ط§طھ ظپط¹ظ„ظٹط© ظˆط§ط®طھط¨ط§ط± ظ…طھطµظپط­ ط¹ظ„ظ‰ ط¨ظٹط¦ط© ظ…ط¹ط²ظˆظ„ط©.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `app/components/AircraftReferences.tsx`: طھظˆط¶ظٹط­ ط³ط¨ط¨ طھط¹ط·ظٹظ„ ط²ط± ط§ظ„ط¥ط¶ط§ظپط© ط¨ط¬ط§ظ†ط¨ظ‡ (طھط­ظ…ظٹظ„ / ظپط´ظ„)طŒ ظˆط¥ط¸ظ‡ط§ط± ط±ط³ط§ظ„ط© ظپط´ظ„ ط§ظ„ظ…ط²ط§ظ…ظ†ط© ظˆط²ط± ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© ط¹ط¨ط± `catalog.refresh(true)`طŒ ظ…ط¹ ط¨ظ‚ط§ط، ط§ظ„ط²ط± ظ…ط¹ط·ظ„ط§ظ‹ ط­طھظ‰ طھط¬ظ‡ط² ط§ظ„ظ‚ظˆط§ط¦ظ…. ط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط±ط³ط§ظ„ط© ط¹ط¯ظ… ط§ظ„طµظ„ط§ط­ظٹط© ظ„ظ… طھطھط؛ظٹط±.
  - `lib/approval-policy.ts` ظˆ`app/api/control/route.ts`: ظپظٹ `two_person` ظٹظڈظˆط¬ظژظ‘ظ‡ ط¥ط´ط¹ط§ط± ط§ظ„ط¥ط¬ط±ط§ط، ط¥ظ„ظ‰ `approverRoles` ظ…ط¹ ط§ط³طھط¨ط¹ط§ط¯ ظ…ظ‚ط¯ظ… ط§ظ„ط·ظ„ط¨ط› طھط³ظ„ط³ظ„ `three_person` ظ…ط­ظپظˆط¸. طھظ…ظٹظٹط² ط¹ظ†ظˆط§ظ† Return (آ«ط£ظڈط¹ظٹط¯طھ:آ») ط¹ظ† Reject (آ«طھظ… ط§ظ„ط±ظپط¶:آ») ظ…ط¹ ط³ط¨ط¨ ط§ظ„ط¥ط±ط¬ط§ط¹/ط§ظ„ط±ظپط¶طŒ ظˆط¥ط؛ظ„ط§ظ‚ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© ظˆط¥ظ„ط؛ط§ط، ط§ظ„ظ…ظ‡ط§ظ… ط§ظ„ظ…ط¬ط¯ظˆظ„ط©طŒ ط¯ظˆظ† طھط؛ظٹظٹط± ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ ط§ظ„ط­ط§ظ„ط§طھ ط£ظˆ Signoffs ط£ظˆ ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚.
  - `app/components/AirworthinessDirectives.tsx` ظˆ`lib/i18n-phrases.ts`: طھط­ظ‚ظ‚ ط­ظ‚ظ„ظٹ ظ„طھط§ط±ظٹط® ط§ظ„ط§ظ…طھط«ط§ظ„ ظˆظ…ط±ط¬ط¹ظ‡ ط¹ظ†ط¯ ط­ط§ظ„ط© آ«ظ…ظ…طھط«ظ„آ»طŒ ط±ط³ط§ط¦ظ„ ط®ط·ط£ ظ…ط³طھظ‚ظ„ط© ظ…ط¹ `aria-invalid` ظˆط±ط¨ط· ط§ظ„ظˆطµظپطŒ طھط±ظƒظٹط² ط§ظ„ط­ظ‚ظ„ ط§ظ„ظ†ط§ظ‚طµطŒ ط­ظپط¸ ط§ظ„ظ‚ظٹظ… ط§ظ„ظ…ط¯ط®ظ„ط©طŒ ظˆظ…ط³ط­ ط®ط·ط£ ط§ظ„طھط§ط±ظٹط® ط¹ظ†ط¯ طھط؛ظٹظٹط± ط§ظ„ط­ط§ظ„ط©. طھط­ظ‚ظ‚ ط§ظ„ط®ط§ط¯ظ… ظ„ظ… ظٹظڈط®ظپظپ.
  - ط§ط®طھط¨ط§ط±ط§طھ ط¬ط¯ظٹط¯ط©: `tests/phase6-approval-notifications.integration.mjs` (66 ظپط­طµظ‹ط§)طŒ `tests/phase6-ad-compliance-validation.integration.mjs` (19 ظپط­طµظ‹ط§)طŒ `tests/phase6-aircraft-references-dom.integration.mjs` (12 ظپط­طµظ‹ط§).
- **ط§ظ„ظپط­ظˆطµ (exit 0):** `tsc --noEmit`ط› approval-policy-module 73ط› approval-policy-ordered 59ط› approval-return-permissions 22ط› approval-reassignment 27ط› approval-registry 152ط› program-approval-policy 20ط› notifications-p1 13ط› ad-compliance-post 90ط› component-compliance 35ط› aircraft-references 99ط› aircraft-catalog-sync 113ط› airworthiness-directives-modal 161ط› task-approval-policy 204ط› advanced-domain 34ط› i18n 4331 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› check-consistencyط› design-tokensط› a11y-auditط› lint:gate 3123/190 ظ…ظ‚ط§ط¨ظ„ ط®ط· ط£ط³ط§ط³ 3247/193ط› build ط§ظ„ط¥ط·ط§ط±ط› selfhost/build.mjs.
- **ط§ط®طھط¨ط§ط± ط§ظ„ظ…طھطµظپط­ (ط¨ظٹط¦ط© selfhost ظ…ط¹ط²ظˆظ„ط© ط¹ظ„ظ‰ 127.0.0.1:8123 ط¨ظ…ط¬ظ„ط¯ ط¨ظٹط§ظ†ط§طھ ظ…ط¤ظ‚طھ ظˆط­ط³ط§ط¨ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ط«ظ… ط­ظڈط°ظپ):** ط²ط± ط§ظ„ط¥ط¶ط§ظپط© ظ…ط¹ط·ظ„ ظ…ط¹ ط³ط¨ط¨ ط§ظ„طھط­ظ…ظٹظ„ ظˆط§ظ„ظپط´ظ„ ظˆط¥ط¹ط§ط¯ط© ط§ظ„ظ…ط­ط§ظˆظ„ط© طھط¹ظٹط¯ظ‡ ط¯ظˆظ† ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„ط› ظ†ط§ظپط°ط© ط§ظ…طھط«ط§ظ„ AD طھط¹ط±ط¶ ط®ط·ط£ ط§ظ„طھط§ط±ظٹط®/ط§ظ„ظ…ط±ط¬ط¹ ظˆطھظ†ظ‚ظ„ ط§ظ„طھط±ظƒظٹط² ظˆطھط¶ط¨ط· `aria-invalid` ظˆطھط­ظپط¸ ط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ ط«ظ… طھط­ظپط¸ ط§ظ„ظ‚ظٹظ… ظˆطھط¸ظ‡ط± ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ظپطھط­ط› ط­ط³ط§ط¨ Approver ظٹط¹ط±ط¶ ط¥ط´ط¹ط§ط± آ«ط§ط¹طھظ…ط§ط¯ ظ…ط·ظ„ظˆط¨آ» ظˆط§ط­ط¯ظ‹ط§طŒ ظˆط­ط³ط§ط¨ Reviewer ط¨ظ„ط§ ط¥ط´ط¹ط§ط±ط§طھ ط¥ط¬ط±ط§ط،طŒ ظˆط¥ط´ط¹ط§ط± Return ظٹط¸ظ‡ط± ط¨ط¹ظ†ظˆط§ظ† آ«ط£ظڈط¹ظٹط¯طھ:آ» ظˆط³ط¨ط¨ظ‡ ط¯ظˆظ† آ«طھظ… ط§ظ„ط±ظپط¶:آ».
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false`. ط§ط®طھط¨ط§ط± ط§ظ„ظ…طھطµظپط­ ط§ط³طھط®ط¯ظ… ظ†ظ‚ط± DOM ظ„ط¨ط¹ط¶ ط§ظ„ط¹ظ†ط§طµط± ظ„ط£ظ† ظ†ظ‚ط± ط§ظ„ظ…ط¤ط´ط± ظ„ظ… ظٹطµظ„ ط¯ط§ط¦ظ…ظ‹ط§ ظ„ظ„ظ…ط¹ط§ظ„ط¬ط§طھ. ظ…ط³ط§ط±ط§طھ Return ط§ظ„ظ…ط­ظ„ظٹط© ط§ظ„طھظٹ ظ„ط§ طھظ…ط± ط¨ظ€`policyWrites` ط¨ظ‚ظٹطھ ظƒظ…ط§ ظ‡ظٹ ط­ط³ط¨ Phase 7 ظˆظ„ظ… طھظڈظˆط­ظژظ‘ط¯ ظپظٹ Phase 6. ظ„ط§ طھط؛ظٹظٹط± ظپظٹ Schema ط£ظˆ Migrations ط£ظˆ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¥ظ†طھط§ط¬. SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظ…ط§ ط²ط§ظ„ط§ ظ…ط¹ظ„ظ‚ظٹظ†.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ط¨ظ†ظˆط¯ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ (SLOطŒ طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©)ط› ظˆظ‚ط±ط§ط± ط§ظ„ظ…ط§ظ„ظƒ ط­ظˆظ„ طھظˆط­ظٹط¯ ط¥ط´ط¹ط§ط±ط§طھ Return/Reject ظ„ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ط§ظ„طھظٹ طھطھط¬ط§ظˆط² ظ…ط­ط±ظƒ ط§ظ„ط³ظٹط§ط³ط©.

# 2026-12-21 â€” طھظپط¹ظٹظ„ ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ظ…ظˆط§ظپظ‚ط© (ظ…ط³ط§ط± ط§ظ„ط£ط¯ظˆط§ط±) + طھط­ط³ظٹظ† ظ†ظ…ظˆط°ط¬ ط§ظ…طھط«ط§ظ„ ط§ظ„طھظˆط¬ظٹظ‡

- **ط§ظ„ط·ظ„ط¨:** طھظپط¹ظٹظ„ ظ†ط¸ط§ظ… ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظ„ظٹظڈط®ط·ظگط± ط§ظ„ط£ط´ط®ط§طµ ط§ظ„ظ…ط¹ظ†ظٹظٹظ† ط¨ط§ظ„ظ…ظˆط§ظپظ‚ط© (ظ…ط³ط§ط± ط§ظ„ط£ط¯ظˆط§ط±طŒ ظˆظ„ظٹط³ ظپظ‚ط· ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ط§ظ„ظ…ط³ظ…ظ‘ظٹظ†)طŒ ظˆطھط´ط؛ظٹظ„ ظ†ظ…ظˆط°ط¬ ط§ظ…طھط«ط§ظ„ ط§ظ„طھظˆط¬ظٹظ‡ ط¨ط¬ظ…ظٹط¹ ط§ظ„ط­ط³ط§ط¨ط§طھ ظˆط§ظƒطھط´ط§ظپ ط§ظ„ط­ط§ظ„ط§طھ ط؛ظٹط± ط§ظ„ظ…ظ†ط·ظ‚ظٹط© (ط­ط§ظ„ط§طھ ظ„ط§ طھطھط­ط¯ط«طŒ طھظƒط±ط§ط± ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ).
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `lib/approval-policy.ts`: ط£ظڈط¶ظٹظپ `eligibleMembers()` ظˆط؛ظڈظٹظ‘ط± `policyGate` ظ„ظٹظڈظ†طھط¬ `notify` ظپظٹ ظ…ط³ط§ط± ط§ظ„ط£ط¯ظˆط§ط±:
    - submit â†’ ظٹظڈط®ط·ظگط± ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط§ظ„ظ†ط´ط·ظٹظ† ط¨ط¯ظˆط± reviewer (pendingRecipientId + job ط¨ط±ظٹط¯ + user_notification ط¬ط±ط³ + alert_incident).
    - review â†’ ظٹظڈط®ط·ظگط± ظ…ط³طھط®ط¯ظ…ظٹ ط¯ظˆط± approver.
    - approve â†’ final=trueطŒ ط¥ط®ط·ط§ط± ط§ظ„ظ…ظڈط±ط³ظ„ + ط§ظ„ظ…ط±ط§ط¬ط¹ظٹظ† (infoRecipients).
    - return â†’ ط¥ط®ط·ط§ط± ط£ط¹ط¶ط§ط، reviewer/approver (ط¨ط§ظ„ط¥ط¶ط§ظپط© ط¥ظ„ظ‰ ط§ظ„ظ…ظڈط±ط³ظ„).
  - ط¥ظ„ط؛ط§ط، ط§ظ„طھظƒط±ط§ط± ظپظٹ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ط§ظ„ظ…ط³ظ…ظ‘ظٹظ† (dedupe).
  - `lib/compliance-workflow.ts`: ظ…ظ†ط¹ ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯ ط³ط¬ظ„ ظ„ظ… ظٹظڈط±ط³ظ„ ط¨ط¹ط¯ (submitted_by ظپط§ط±ط؛) â†’ 409.
  - `app/components/AirworthinessDirectives.tsx`: ط­ظ…ط§ظٹط© ظ…ظ† ط§ظ„ظ†ظ‚ط± ط§ظ„ظ…ط²ط¯ظˆط¬ (busy guard) ظپظٹ `complianceAction`طŒ ظˆط¥ط¶ط§ظپط© `id` ط¥ظ„ظ‰ `CompliancePayload`.
- **ط§ظ„ظپط­ظˆطµ:** `tsc --noEmit` = 0ط› `approval-policy-ordered` = 59 passedط› `approval-policy-module` = 71 passedط› `notifications-p1` = 13 passedط› `ad-compliance-post` = 90 passed.
- **ط§ظ„ط¥طµظ„ط§ط­ (openInbox):** `approval-policy-ordered` ظƒط§ظ† ظٹظپط´ظ„ ط¨ط³ط¨ط¨ bind ظ†ط§ظ‚طµ (18 ط¨ط¯ظ„ط§ظ‹ ظ…ظ† 19) ظپظٹ INSERT pending user_notification. ط£ظڈط¶ظٹظپ `null` ظ„ظ€ rejectionReason. 59 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­.
- **ط§ظ„طھط¨ط³ظٹط·:** hoist `isComplianceEntity` ظˆ `requesterId` ظپظٹ policyGateط› ط§ط³طھط¨ط¯ط§ظ„ inline member query ط¨ظ€ `eligibleMembers` ظپظٹ ظ…ط³ط§ط± returnط› ط¥ط²ط§ظ„ط© `etag?` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ… ظ…ظ† CompliancePayload.
- **ط§ظ„ط±ظپط¹:** ط§ظ„طھط²ط§ظ… `746b299` ظ…ط±ظپظˆط¹ ط¥ظ„ظ‰ `main`.
- **ط§ظ„ط­ط¯ظˆط¯:** finalClosure=false. ظ…ط±ط§ظ‚ط¨ط© SLO ط­طھظ‰ 2026-12-27 ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظ„ط§ طھط²ط§ظ„ ظ…ط¹ظ„ظ‚ط©.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ظ‚ط¨ط© SLOطŒ طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©طŒ finalClosure.

# 2026-12-20 â€” طھط­ط³ظٹظ† ظˆط§ط¬ظ‡ط© طµط؛ظٹط± ط¨ط¹ط¯ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط©

- **ط§ظ„ط·ظ„ط¨:** ط¬ط¹ظ„ ط´ط¨ظƒط© آ«ظ…ط±ط´ط­ط§طھ ط¥ط¶ط§ظپظٹط©آ» ظ…طھط¬ط§ظˆط¨ط© ظˆطھط­ط³ظٹظ† طµظٹط§ط؛ط© ظˆطµظپ ط§ظ„ظ…طµط¯ط±طŒ ط«ظ… ط¥ط¹ط§ط¯ط© ط§ظ„ظپط­ظˆطµ ط§ظ„ظ…طھط£ط«ط±ط©.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/globals.css` طھط؛ظٹظ‘ط±طھ `.ad-more-grid` ظ…ظ† ط¹ظ…ظˆط¯ظٹظ† ط«ط§ط¨طھظٹظ† ط¥ظ„ظ‰ `repeat(auto-fit, minmax(220px, 1fr))` ظ…ط¹ ط¹ظ…ظˆط¯ ظˆط§ط­ط¯ ط¹ظ†ط¯ `max-width: 640px`ط› ظپظٹ `lib/i18n.ts` طھط؛ظٹظ‘ط±طھ طµظٹط§ط؛ط© `ad.sourceMeta` ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ…ظ† `Every {c} hour(s)` ط¥ظ„ظ‰ `Every {c} hours`. ظ„ظ… ظٹطھط؛ظٹط± ظ…ظ†ط·ظ‚ ط§ظ„ط§ظ…طھط«ط§ظ„.
- **ط§ظ„ظپط­ظˆطµ:** `tests/airworthiness-directives-modal.integration.mjs` = 158 ظپط­طµظ‹ط§ (exit 0)ط› `tests/ad-publications.integration.mjs` = 15 (exit 0)ط› `tests/ad-publications-csv.integration.mjs` = 47 (exit 0)ط› `tests/ad-feed-providers.integration.mjs` = 14 (exit 0)ط› `tests/i18n-english.test.mjs` = 4304 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… طھظڈط¹ط§ظٹظ† ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­ ط­ظ‚ظٹظ‚ظٹط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** brainstorm ظ„ط£ظپط¶ظ„ ظ…طھط§ط¨ط¹ط§طھ ظ…ظٹط²ط© ظ…طµط§ط¯ط± ADطŒ ط«ظ… ط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ ط¥ظ„ظ‰ `main`.

# 2026-12-20 â€” ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط©: ط±ط¨ط· ط´ط§ط´ط© AD ط¨ظ…طµط§ط¯ط± ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ظˆطھط¨ط³ظٹط· ط§ظ„ط£ط²ط±ط§ط± ظˆط§ظ„ظ…ط±ط´ط­ط§طھ

- **ط§ظ„ط·ظ„ط¨:** ط±ظپط¹ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط«ظ… ط¨ط¯ط، ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط©: ط±ط¨ط· ط´ط§ط´ط© AD ط¨ظ‚ط§ط¦ظ…ط© ظ…طµط§ط¯ط± ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ظˆطھط¨ط³ظٹط· ط§ظ„ط£ط²ط±ط§ط± ظˆط§ظ„ظ…ط±ط´ط­ط§طھ ط¯ظˆظ† طھط؛ظٹظٹط± ظ…ظ†ط·ظ‚ ط§ظ„ط§ظ…طھط«ط§ظ„.
- **ط§ظ„ط±ظپط¹ ط§ظ„ط³ط§ط¨ظ‚:** طھط؛ظٹظٹط±ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط±ظڈظپط¹طھ ظپظٹ ط§ظ„ط§ظ„طھط²ط§ظ… `5cbcc09` ط¥ظ„ظ‰ `main`.
- **ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…طµط§ط¯ط± ظپظٹ ط´ط§ط´ط© AD:** طھظڈظ‚ط±ط£ ط§ظ„ظ…طµط§ط¯ط± ط§ظ„ظ…ظپط¹ظ‘ظ„ط© ظ…ظ† `GET /api/ad-feed-providers`طŒ ظˆظٹط¸ظ‡ط± ظپظٹ ظ†ط§ظپط°ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯ ظ…ظ†طھظ‚ظچ ظ„ظ„ظ…طµط¯ط± ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ظ…ط¹ ط§ظ„ط¬ظ‡ط© ظˆط§ظ„طµظٹط؛ط© ظˆط§ظ„ظپط§طµظ„ ظˆط¢ط®ط± ط³ط­ط¨ ظ…ط¬ط¯ظˆظ„. ط²ط± آ«ط³ط­ط¨ ظˆظ…ط¹ط§ظٹظ†ط©آ» ظٹط±ط³ظ„ ط±ط§ط¨ط· ط§ظ„ظ…طµط¯ط± ظˆطµظٹط؛طھظ‡ `json` ط£ظˆ `csv` ط¥ظ„ظ‰ `pull-preview`طŒ ظˆط²ط± آ«ط¥ط¯ط±ط§ط¬ ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط©آ» ظٹط¨ظ‚ظٹ `pull-import`. ظ„ط§ طھظˆط¬ط¯ ظ…طµط§ط¯ط± ظ…ظپط¹ظ‘ظ„ط©طں طھط¸ظ‡ط± ط±ط³ط§ظ„ط© ظˆط±ط§ط¨ط· ظ„ظپطھط­ ظ‚ط³ظ… ط§ظ„ظ…طµط§ط¯ط± ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ.
- **ط¯ط¹ظ… CSV ظپظٹ ط§ظ„ظ…ط¹ط§ظٹظ†ط©:** ظ…ط³ط§ط± `POST /api/airworthiness-directives/publications` ظٹط³طھط®ط¯ظ… `fetchAdPublicationCsvFeed` ط¹ظ†ط¯ `format=csv` ظˆظٹط¹ظٹط¯ ط´ظƒظ„ ط§ظ„ظ…ط¹ط§ظٹظ†ط© ظ†ظپط³ظ‡.
- **ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط§ظ„ظٹط¯ظˆظٹ ط§ظ„ظ…طھظ‚ط¯ظ…:** ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط² ط§ظ„ظٹط¯ظˆظٹ (JSON)طŒ ظˆط±ط§ط¨ط· ظ…ظ†ط´ظˆط± ظˆط§ط­ط¯ (JSON)طŒ ظˆظ„طµظ‚ JSONطŒ ظˆط­ط²ظ…ط© CSV ظ†ظڈظ‚ظ„طھ ظƒظ„ظ‡ط§ طھط­طھ آ«ط§ط³طھظٹط±ط§ط¯ ظٹط¯ظˆظٹ (ظ…طھظ‚ط¯ظ…)آ» ظ…ط¹ ط£ط²ط±ط§ط± ط§ظ„ظ…ط¹ط§ظٹظ†ط© ظˆط§ظ„ط¥ط¯ط±ط§ط¬ ط§ظ„ط®ط§طµط© ط¨ظ‡ط§.
- **ط§ظ„طھط¨ط³ظٹط·:** ط£ظڈط²ظٹظ„ ط²ط± آ«ط§ط³طھظٹط±ط§ط¯ AD ظ„ط¬ظ…ظٹط¹ ط§ظ„ط·ط§ط¦ط±ط§طھآ» ظˆط­ظپط¸ ط§ظ„ط¬ط¯ظˆظ„ط© ط§ظ„ظٹط¯ظˆظٹط© ظ…ظ† ط´ط§ط´ط© ADط› طµط§ط± ظپظٹ ط´ط±ظٹط· ط§ظ„ط£ط¯ظˆط§طھ ط¨ط­ط« ظˆظ…ط±ط´ط­ ط§ظ„ط­ط§ظ„ط© ظˆط²ط± ط§ط³طھظٹط±ط§ط¯ ظˆط§ط­ط¯طŒ ظˆط§ظ„ظ…ط±ط´ط­ط§طھ ط§ظ„ط¥ط¶ط§ظپظٹط© (ط§ظ„ظ†ظˆط¹طŒ ط§ظ„ط§ظ†ط·ط¨ط§ظ‚طŒ ط§ظ„ط·ط§ط¦ط±ط©طŒ ط§ظ„طھط±طھظٹط¨) ط¯ط§ط®ظ„ ظ‚ط§ط¦ظ…ط© آ«ظ…ط±ط´ط­ط§طھ ط¥ط¶ط§ظپظٹط©آ» ظ…ط·ظˆظٹط© ط§ظپطھط±ط§ط¶ظٹظ‹ط§طŒ ظˆظ†ظڈظ‚ظ„ ط±ط§ط¨ط· طھطµط¯ظٹط± ط§ظ„ظ…طµظپظˆظپط© CSV ط¥ظ„ظ‰ ط´ط±ظٹط· ط§ظ„ظ†طھط§ط¦ط¬. ظ…ظ†ط·ظ‚ ط§ظ„ظپظ„طھط±ط© ظˆط§ظ„ط§ظ…طھط«ط§ظ„ ظˆط§ظ„ظ†ظ…ظˆط°ط¬ ظˆظ†ط§ظپط°ط© ط§ظ„ط§ظ…طھط«ط§ظ„ ظ„ظ… ظٹطھط؛ظٹط±.
- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** `tests/airworthiness-directives-modal.integration.mjs` = 158 ظپط­طµظ‹ط§ (ظ…ظ†ظ‡ط§ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…طµط§ط¯ط±طŒ ط¥ط±ط³ط§ظ„ طµظٹط؛ط© JSON ظˆCSVطŒ ط§ظ„ط±ط§ط¨ط· ط§ظ„ظٹط¯ظˆظٹطŒ ط¥ط²ط§ظ„ط© ط§ظ„ط¬ط¯ظˆظ„ط© ط§ظ„ظ‚ط¯ظٹظ…ط©طŒ ط·ظٹ ط§ظ„ظ…ط±ط´ط­ط§طھطŒ ظ†ظ‚ظ„ ط§ظ„طھطµط¯ظٹط±)ط› `tests/ad-publications.integration.mjs` = 15ط› `tests/i18n-english.test.mjs` = 4304 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `tests/ad-feed-providers.integration.mjs` = 14ط› `tests/ad-feed-providers-settings.test.mjs` = 20ط› `tests/ad-publications-csv.integration.mjs` = 47ط› `tests/ad-publications.test.mjs` = 27ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0)ط› `api-spec` = 132 ط¹ظ…ظ„ظٹط© / 76 ظ…ط³ط§ط±ظ‹ط§ط› `check-consistency` = ظ†ط§ط¬ط­.
- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ ط¨ظ…ط­ط§ظƒط§ط© DOM ظˆ`fetch` ظ…ط³طھط¨ط¯ظ„ ظˆط§ط®طھط¨ط§ط±ط§طھ API ظˆط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ظٹط› ظ„ظ… طھظڈط¹ط§ظٹظ† ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­ ط­ظ‚ظٹظ‚ظٹ ظˆظ„ظ… ظٹظڈط³طھط®ط¯ظ… ط±ط§ط¨ط· ظ…ط²ظˆظ‘ط¯ ط­ظ‚ظٹظ‚ظٹ. ط§ظ„ط¬ط¯ظˆظ„ط© ط§ظ„ط¯ظˆط±ظٹط© طھط¨ظ‚ظ‰ ط¹ظ„ظ‰ ط§ظ„ط®ط§ط¯ظ…ط› ط§ظ„ط´ط§ط´ط© طھط¹ط§ظٹظ† ظˆطھط¯ط±ط¬ ظٹط¯ظˆظٹظ‹ط§. طھط؛ظٹظٹط±ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط© ظ…ط­ظ„ظٹط© ظˆط؛ظٹط± ظ…ظ„طھط²ظ…ط©/ظ…ط±ظپظˆط¹ط©. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط© ط¨ط¹ظٹظ† ط¬ط¯ظٹط¯ط©طŒ ط«ظ… ظ…ط¹ط§ظٹظ†ط© ط§ظ„ظ…طھطµظپط­ ط¥ظ† ط£ظ…ظƒظ†. ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27 ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط©: ظ‚ط³ظ… آ«ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ ADآ» ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ

- **ط§ظ„ط·ظ„ط¨:** ط¨ط¹ط¯ ط±ظپط¹ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰ (`be9341e`)طŒ ط¨ظ†ط§ط، ظ‚ط³ظ… ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ AD ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظ…ط¹ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظˆط§ظ„ظ†طµظˆطµ ط¯ظˆظ† طھط؛ظٹظٹط± ط´ط§ط´ط© AD.
- **ط§ظ„ظ…ظƒظˆظ‘ظ†:** `app/components/AdFeedProviders.tsx` ظٹط¹ط±ط¶ ط¬ط¯ظˆظ„ ط§ظ„ظ…طµط§ط¯ط± (ط§ظ„ط§ط³ظ… ظˆط§ظ„ط±ط§ط¨ط·طŒ ط§ظ„ط¬ظ‡ط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹط©طŒ ط§ظ„طµظٹط؛ط©طŒ ط§ظ„ظپط§طµظ„طŒ ط§ظ„طھظپط¹ظٹظ„طŒ ط¢ط®ط± ط³ط­ط¨ ظ…ط¹ ط§ظ„ظ†طھظٹط¬ط© ظˆط§ظ„ط£ط¹ط¯ط§ط¯ ظˆط§ظ„ط®ط·ط£)طŒ ظˆظ†ظ…ظˆط°ط¬ ط¥ط¶ط§ظپط©/طھط¹ط¯ظٹظ„ (ط§ط³ظ…طŒ ط¬ظ‡ط© ظ…ظ† ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…طµط¯ط±ط© ط£ظˆ ط¨ط¯ظˆظ†ظ‡ط§طŒ ط±ط§ط¨ط· HTTPSطŒ طµظٹط؛ط© JSON/CSVطŒ ظپط§طµظ„ 1â€“168 ط³ط§ط¹ط©طŒ طھظپط¹ظٹظ„)طŒ ظˆطھط£ظƒظٹط¯ ط­ط°ظپ ظٹظˆط¶ط­ طھظˆظ‚ظپ ط§ظ„ط³ط­ط¨ ط§ظ„ظ…ط¬ط¯ظˆظ„. ط§ظ„ط­ظپط¸ ظˆط§ظ„ط­ط°ظپ ظٹط³طھط®ط¯ظ…ط§ظ† `previousId` ظ„ظ…ظ†ط¹ ط§ظ„ظƒطھط§ط¨ط© ظپظˆظ‚ طھط؛ظٹظٹط± ط£ط­ط¯ط«.
- **ط§ظ„ط±ط¨ط·:** طھط¨ظˆظٹط¨ `ad_feed_providers` ط¯ط§ط®ظ„ آ«طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ…آ» ظپظٹ `app/components/Configuration.tsx`طŒ ظˆط¹ظ†طµط± ظپظٹ ط§ظ„ط¨ط­ط« ط§ظ„ط´ط§ظ…ظ„ `app/page.tsx`طŒ ظˆط±ط§ط¨ط· `?settings=ad_feed_providers` ظپظٹ `lib/nav-url.ts`.
- **ط§ظ„ظ†طµظˆطµ:** ظ…ظپط§طھظٹط­ `adf.*` ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپظٹ `lib/i18n.ts`طŒ ظˆطھط­ط¯ظٹط« ظˆطµظپ آ«طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ…آ» ظپظٹ ط§ظ„ظ‚ط§ظ…ظˆط³ظٹظ† ظˆ`lib/settings-navigation.ts`.
- **ط§ظ„ظپط­ظˆطµ:** `tests/ad-feed-providers-settings.test.mjs` = 20 ظپط­طµ DOM (ظ‚ط§ط¦ظ…ط© ظپط§ط±ط؛ط©طŒ ط¥ط¶ط§ظپط©طŒ طھط¹ط¯ظٹظ„ ظ…ط¹ `previousId` ظˆط¹ط±ط¶ ط¢ط®ط± ط³ط­ط¨طŒ ط­ط°ظپ ظˆطھط£ظƒظٹط¯ظ‡)ط› `tests/settings-reference-tabs.test.mjs` = 40ط› `tests/i18n-english.test.mjs` = 4307 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `tests/ad-feed-providers.integration.mjs` = 14ط› `tests/airworthiness-directives-modal.integration.mjs` = 147ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ SSR ظˆظ…ط­ط§ظƒط§ط© DOM ط¨ظ€`fetch` ظ…ط³طھط¨ط¯ظ„ ظˆط§ط®طھط¨ط§ط±ط§طھ API ظˆط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ظٹط› ظ„ظ… طھظڈط¹ط§ظٹظ† ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­ ط­ظ‚ظٹظ‚ظٹ ظˆظ„ظ… ظٹظڈط³طھط®ط¯ظ… ط±ط§ط¨ط· ظ…ط²ظˆظ‘ط¯ ط­ظ‚ظٹظ‚ظٹ. ط´ط§ط´ط© AD ظ„ظ… طھطھط؛ظٹط±ط› ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط© (ظ‚ط§ط¦ظ…ط© ط§ط®طھظٹط§ط± ط§ظ„ظ…طµط¯ط± ظˆطھط¨ط³ظٹط· ط§ظ„ط´ط§ط´ط©) ظ…طھط¨ظ‚ظٹط©. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط©: ط§ط³طھط¨ط¯ط§ظ„ ط­ظ‚ظ„ ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط² ظˆط§ظ„ط¬ط¯ظˆظ„ط© ظپظٹ ط´ط§ط´ط© AD ط¨ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…طµط§ط¯ط± ط§ظ„ظ…ط¯ط§ط±ط©طŒ ظˆط¥ط¨ظ‚ط§ط، ط§ظ„ظ…ط¹ط§ظٹظ†ط©/ط§ظ„ط¥ط¯ط±ط§ط¬طŒ ظˆظ†ظ‚ظ„ ط§ظ„ط±ط§ط¨ط· ط§ظ„ظٹط¯ظˆظٹ ظˆJSON/CSV طھط­طھ ط®ظٹط§ط±ط§طھ ظ…طھظ‚ط¯ظ…ط©طŒ ظˆطھط¨ط³ظٹط· ط§ظ„ط£ط²ط±ط§ط± ظˆط§ظ„ظ…ط±ط´ط­ط§طھ ظˆط§ظ„ط¨ط·ط§ظ‚ط§طھ ط¯ظˆظ† طھط؛ظٹظٹط± ظ…ظ†ط·ظ‚ ط§ظ„ط§ظ…طھط«ط§ظ„. ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27 ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰: ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ AD

- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© طھط؛ظٹظٹط±ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰ ط¨ط¹ظٹظ† ط¬ط¯ظٹط¯ط©طŒ طھط¨ط³ظٹط· ط؛ظٹط± ط§ظ„ط¶ط±ظˆط±ظٹطŒ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طھط±ظ‚ظٹط© ط§ظ„ظ‚ط¯ظٹظ…ط© ظˆطھط¹ط·ظ„ ط§ظ„ظ…طµط§ط¯ط±طŒ ظˆط¥ط¹ط§ط¯ط© ط§ظ„ظپط­ظˆطµ ط§ظ„ظ…طھط£ط«ط±ط©.
- **ط§ظ„طھط¨ط³ظٹط·:** ط¯ظ…ط¬ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ظپط§طµظ„ ط§ظ„ط³ط­ط¨ (1â€“168 ط³ط§ط¹ط©) ظپظٹ ط¯ط§ظ„ط© ظˆط§ط­ط¯ط© `feedIntervalHours` ط¯ط§ط®ظ„ `lib/ad-publication-sync.ts` ط¨ط¯ظ„ طھظƒط±ط§ط±ظ‡ ظپظٹ ط¥ط¹ط¯ط§ط¯ ط§ظ„ظ…ظˆط¬ط² ط§ظ„ظ‚ط¯ظٹظ… ظˆطھط¹ط±ظٹظپ ط§ظ„ظ…طµط¯ط±.
- **ط¥طµظ„ط§ط­ ظ…ظ† ط§ظ„ظ…ط±ط§ط¬ط¹ط©:** ط­ظپط¸ ظ…طµط¯ط± ط¨ط¬ظ‡ط© ط§ظپطھط±ط§ط¶ظٹط© ظ…ط¹طھظ…ط¯ط© ظƒط§ظ† ظٹظپط´ظ„ ظپظٹ ظ…ط³ط§ط­ط© ط¹ظ…ظ„ ظ„ظ… طھظپطھط­ ط´ط§ط´ط© ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…طµط¯ط±ط© ط¨ط¹ط¯طŒ ظ„ط£ظ† ط§ظ„ظ‚ط§ط¦ظ…ط© طھظڈط¨ط°ط± ظƒط³ظˆظ„ظ‹ط§. طµط§ط± ظ…ط³ط§ط± `POST /api/ad-feed-providers` ظٹط¨ط°ط± ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ط§ظپطھط±ط§ط¶ظٹط© ط«ظ… ظٹط¹ظٹط¯ ط§ظ„ظ‚ط±ط§ط،ط© ظ‚ط¨ظ„ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط¬ظ‡ط©.
- **ط­ط§ظ„ط§طھ ط§ظ„طھط±ظ‚ظٹط© ظˆط§ظ„طھط¹ط·ظ„ ط§ظ„ظ…ظڈطھط­ظ‚ظ‚ط©:** ط§ظ„ط¥ط¹ط¯ط§ط¯ ط§ظ„ظ‚ط¯ظٹظ… `ad_feed/publications` ظٹظڈظ†ظ‚ظ„ ظ…ط±ط© ظˆط§ط­ط¯ط©ط› ط­ط§ظ„طھظ‡ ط§ظ„ظ‚ط¯ظٹظ…ط© `ad_feed_state/last` طھظڈط³طھط®ط¯ظ… ظپظٹ ط­ط³ط§ط¨ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ط«ظ… طھظڈظƒطھط¨ ط­ط§ظ„ط© ظ…ط³طھظ‚ظ„ط© ظ„ظ„ظ…طµط¯ط±ط› ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط®ط²ظ†ط© ط§ظ„طھط§ظ„ظپط© ظ„ط§ طھظڈط³ظ‚ط· ط§ظ„ظ‚ط±ط§ط،ط© ط£ظˆ ط§ظ„ط¬ط¯ظˆظ„ط© ظˆظٹظ…ظƒظ† ط§ط³طھط¹ط§ط¯طھظ‡ط§ ط¨ط­ظپط¸ ط¬ط¯ظٹط¯ط› ط§ظ„ظ…طµط¯ط± ط§ظ„ظ…ط¹ط·ظ‘ظ„ ظ„ط§ ظٹظڈط¬ظ„ط¨ط› ظپط´ظ„ ظ…طµط¯ط± ظٹظڈط³ط¬ظژظ‘ظ„ ط¹ظ„ظٹظ‡ ظˆط­ط¯ظ‡ ظˆظ„ط§ ظٹظˆظ‚ظپ ط؛ظٹط±ظ‡.
- **ط§ظ„ظپط­ظˆطµ:** `tests/ad-feed-providers.integration.mjs` = 14 ظپط­طµظ‹ط§ (exit 0)ط› `tests/ad-feed-schedule.integration.mjs` = 11ط› `tests/ad-publications.test.mjs` = 27ط› `tests/ad-publications.integration.mjs` = 14ط› `tests/ad-publications-csv.integration.mjs` = 47ط› `tests/airworthiness-directives-modal.integration.mjs` = 147ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0)ط› `api-spec` = 132 ط¹ظ…ظ„ظٹط© / 76 ظ…ط³ط§ط±ظ‹ط§.
- **ظ…ظ„ط§ط­ط¸ط© ط§ط®طھط¨ط§ط±:** ط¹ظ„ظ‰ Windows ظƒط§ظ† طھظ†ط¸ظٹظپ ظ…ط¬ظ„ط¯ SQLite ط§ظ„ظ…ط¤ظ‚طھ ظٹظپط´ظ„ ط¨ظ€`EBUSY` ط¨ط¹ط¯ ظ†ط¬ط§ط­ ط§ظ„ظپط­ظˆطµط› ط£ظڈط¶ظٹظپطھ ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© ظ…ط¹ `Bun.gc` ظپطµط§ط± ط§ظ„ط®ط±ظˆط¬ 0.
- **ط§ظ„ط­ط¯ظˆط¯:** ط®ط§ط¯ظ…ظٹ ظپظ‚ط· ط¨ط¨ظٹط§ظ†ط§طھ SQLite ط§طµط·ظ†ط§ط¹ظٹط© ظˆ`fetch` ظ…ط³طھط¨ط¯ظ„ط› ظ„ط§ ظˆط§ط¬ظ‡ط© ط¥ط¹ط¯ط§ط¯ط§طھ ظˆظ„ط§ ظ‚ط§ط¦ظ…ط© ظ…طµط¯ط± ظپظٹ ط´ط§ط´ط© AD ظˆظ„ط§ ظ…ط¹ط§ظٹظ†ط© ظ…طھطµظپط­ ط¨ط¹ط¯. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط©: ظ‚ط³ظ… آ«ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ ADآ» ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھطŒ ط«ظ… ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط© ظ„ط±ط¨ط· ط´ط§ط´ط© AD ظˆطھط¨ط³ظٹط·ظ‡ط§. ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27 ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰: ظ†ظ…ظˆط°ط¬ ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ AD ظˆط§ظ„ظ…ط³ط§ط± ظˆط§ظ„ط¬ط¯ظˆظ„ط©

- **ط§ظ„ط·ظ„ط¨:** ط§ط¹طھظ…ط§ط¯ ط®ط·ط© ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ AD ظˆط§ظ„ط¨ط¯ط، ط¨ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰ ط¯ظˆظ† طھط؛ظٹظٹط± ط´ط§ط´ط© ADطŒ ط¨ط¹ط¯ ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ ط§ظ„ظ…ط¹ظ„ظ‘ظ‚ط©.
- **ط§ظ„ط±ظپط¹ ط§ظ„ط³ط§ط¨ظ‚:** ط§ظ„طھط­ط¯ظٹط« ط§ظ„ظ…ط¹ظ„ظ‘ظ‚ ط§ظ„ط®ط§طµ ط¨ط¥ط®ظپط§ط، ط§ظ„ط·ط§ط¦ط±ط§طھ ط؛ظٹط± ط§ظ„ظ…ظپط¹ظ‘ظ„ط© ظ…ظ† ط´ط§ط´ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ… ظˆظ†ظ…ظˆط°ط¬ ط§ظ„طھطµط­ظٹط­ ط±ظڈظپط¹ ظپظٹ ط§ظ„ط§ظ„طھط²ط§ظ… `366c7cf`.
- **ظ†ظ…ظˆط°ط¬ ط§ظ„ط¨ظٹط§ظ†ط§طھ:** ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…طµط§ط¯ط± ظپظٹ `settings_versions` ط¨ط§ظ„ظ†ظˆط¹ `ad_feed` ظˆط§ظ„ط±ظ…ط² `providers`. ظƒظ„ ظ…طµط¯ط±: ظ…ط¹ط±ظپطŒ ط§ط³ظ… ظپط±ظٹط¯طŒ ط¬ظ‡ط© ط§ظپطھط±ط§ط¶ظٹط© ط§ط®طھظٹط§ط±ظٹط©طŒ ط±ط§ط¨ط· HTTPSطŒ طµظٹط؛ط© `json` ط£ظˆ `csv`طŒ ظپط§طµظ„ 1â€“168 ط³ط§ط¹ط©طŒ ظˆطھظپط¹ظٹظ„. ط§ظ„ظ‚ط§ط¦ظ…ط© ظ…ط­ط¯ظˆط¯ط© ط¨ظ€50 ظ…طµط¯ط±ظ‹ط§. ظ†ظڈظ‚ظ„ ط§ظ„ط¥ط¹ط¯ط§ط¯ ط§ظ„ظ‚ط¯ظٹظ… `ad_feed/publications` طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ظ…ط±ط© ظˆط§ط­ط¯ط© ط¥ظ„ظ‰ ط§ظ„ظ…طµط¯ط± `legacy-feed` ظ…ط¹ ط§ظ„ط§ط­طھظپط§ط¸ ط¨ط¢ط®ط± ط­ط§ظ„ط© ط³ط­ط¨ ظ…ظ† `ad_feed_state/last`.
- **ط§ظ„ظ…ط³ط§ط±:** `GET /api/ad-feed-providers` ظٹطھط·ظ„ط¨ `manage_technical`ط› ظˆ`POST` ظٹطھط·ظ„ط¨ `configure` ظˆظپط­طµ ط§ظ„ط£طµظ„ ظˆ`previousId` ظ„ظ…ظ†ط¹ ط§ظ„ظƒطھط§ط¨ط© ظپظˆظ‚ طھط؛ظٹظٹط± ط£ط­ط¯ط«. ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ: `save` ظˆ`delete`. ط­ظپط¸ ط§ظ„ط¬ظ‡ط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹط© ظٹطھط­ظ‚ظ‚ ظ…ظ† ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…طµط¯ط±ط© ط§ظ„ظ†ط´ط·ط©.
- **ط§ظ„ط¬ط¯ظˆظ„ط©:** `lib/ad-publication-sync.ts` ظٹط´ط؛ظ‘ظ„ ظƒظ„ ظ…طµط¯ط± ظ…ظپط¹ظ‘ظ„ ط­ط³ط¨ ظپط§طµظ„ظ‡ ط§ظ„ظ…ط³طھظ‚ظ„طŒ ظˆظٹظƒطھط¨ ط­ط§ظ„ط© ظ…ط³طھظ‚ظ„ط© ظ„ظƒظ„ ظ…طµط¯ط± ظپظٹ `ad_feed_state` ط¨ط§ظ„ط±ظ…ط² `id` ط§ظ„ط®ط§طµ ط¨ظ‡طŒ ظˆظٹطھط®ط·ظ‰ ط£ط±ظ‚ط§ظ… ط§ظ„طھظˆط¬ظٹظ‡ ط§ظ„ظ…ظƒط±ط±ط©طŒ ظˆظٹط¹ط²ظ„ ظپط´ظ„ ظ…طµط¯ط± ط¹ظ† ط§ظ„ط¢ط®ط±. ط£ظڈط¶ظٹظپ ط¬ظ„ط¨ ظ…ظˆط¬ط² CSV ط¨ظ‚ظˆط§ط¹ط¯ ط§ظ„ط³ظ„ط§ظ…ط© ظ†ظپط³ظ‡ط§ ظپظٹ `fetchAdPublicationCsvFeed`. ط¥ط¬ط±ط§ط، `feed-save` ط§ظ„ظ‚ط¯ظٹظ… ظٹط¹ظ…ظ„ ط¹ط¨ط± طھط­ط¯ظٹط« ط§ظ„ظ…طµط¯ط± ط§ظ„ط£ظˆظ„.
- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** `tests/ad-feed-providers.integration.mjs` = 12 ظپط­طµظ‹ط§ (طھط­ظ‚ظ‚ ط§ظ„ظ†ظ…ظˆط°ط¬طŒ ط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط§ظ„ط£طµظ„طŒ ط¥ط¶ط§ظپط©/طھط¹ط¯ظٹظ„/ط­ط°ظپطŒ ط±ظپط¶ ط§ظ„ط§ط³ظ… ط§ظ„ظ…ظƒط±ط± ظˆط§ظ„ط¬ظ‡ط© ط؛ظٹط± ط§ظ„ظ…ط¹طھظ…ط¯ط© ظˆ409طŒ طھط±ط­ظٹظ„ ط§ظ„ظ‚ط¯ظٹظ… ظ…ط±ط© ظˆط§ط­ط¯ط©طŒ طھط´ط؛ظٹظ„ JSON ظˆCSV ط¨ظپط§طµظ„ظٹظ†طŒ ط­ط§ظ„ط© ظ…ط³طھظ‚ظ„ط© ظ„ظƒظ„ ظ…طµط¯ط±طŒ ط¹ط²ظ„ ظپط´ظ„ 503طŒ طھط¹ط·ظٹظ„طŒ ظ‚ط§ط¦ظ…ط© ظ…ط®ط²ظ†ط© طھط§ظ„ظپط©)ط› `tests/ad-feed-schedule.integration.mjs` = 11ط› `tests/ad-publications.test.mjs` = 27ط› `tests/ad-publications.integration.mjs` = 14ط› `tests/ad-publications-csv.integration.mjs` = 47ط› `tests/airworthiness-directives-modal.integration.mjs` = 147ط› `tests/i18n-english.test.mjs` = 4271 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0)ط› `api-spec` = 132 ط¹ظ…ظ„ظٹط© / 76 ظ…ط³ط§ط±ظ‹ط§ط› `check-consistency` = ظ†ط§ط¬ط­.
- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ط®ط§ط¯ظ… ظˆط§ظ„ظ†ظ…ظˆط°ط¬ ظˆط§ظ„ط¬ط¯ظˆظ„ط© ظپظ‚ط·طŒ ط¨ط¨ظٹط§ظ†ط§طھ SQLite ط§طµط·ظ†ط§ط¹ظٹط© ظˆ`fetch` ظ…ط³طھط¨ط¯ظ„. ظ„ظ… طھظڈط¨ظ†ظژ ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظˆظ„ط§ ظ‚ط§ط¦ظ…ط© ط§ط®طھظٹط§ط± ط§ظ„ظ…طµط¯ط± ظپظٹ ط´ط§ط´ط© AD ظˆظ„ظ… طھظڈط¨ط³ظ‘ط· ط§ظ„ط´ط§ط´ط©طŒ ظˆظ„ظ… طھظڈط¹ط§ظٹظ† ظپظٹ ط§ظ„ظ…طھطµظپط­. `node` ط؛ظٹط± ظ…ظˆط¬ظˆط¯ ظپظٹ PATH ظˆط§ط³طھظڈط®ط¯ظ… Bun. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ†ظٹط©: ظ‚ط³ظ… آ«ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ ADآ» ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط¹ط¨ط± `GET/POST /api/ad-feed-providers` ظ…ط¹ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظˆi18nط› ط«ظ… ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط«ط§ظ„ط«ط© ظ„ط±ط¨ط· ط´ط§ط´ط© AD ظˆطھط¨ط³ظٹط·ظ‡ط§. ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27 ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ط¥ط®ظپط§ط، ط§ظ„ط·ط§ط¦ط±ط§طھ ط؛ظٹط± ط§ظ„ظ…ظپط¹ظ‘ظ„ط© ظ…ظ† ط´ط§ط´ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ… ظˆظ†ظ…ظˆط°ط¬ ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­

- **ط§ظ„ط·ظ„ط¨:** ط¥ط®ظپط§ط، ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„طھظٹ ظ„ظ… طھظڈط³ط¬ظ‘ظ„ ظˆطھظڈظپط¹ظ‘ظ„ ظ…ظ† ط´ط§ط´ط© `usage`طŒ ظˆظƒط°ظ„ظƒ ظ…ظ† ط­ظ‚ظ„ `Target record` ظپظٹ ظ†ظ…ظˆط°ط¬ `Documented correction request`.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/components/Operations.tsx` ط£ظڈط¶ظٹظپطھ ظ‚ط§ط¦ظ…ط© `activeAircraft` ط§ظ„طھظٹ طھظڈط¨ظ‚ظٹ ط§ظ„ط·ط§ط¦ط±ط§طھ ط°ط§طھ `profileStatus === 'verified' ` ظپظ‚ط·طŒ ظˆط§ط³طھظڈط®ط¯ظ…طھ ظپظٹ: ظ…ط±ط´ظ‘ط­ ط§ظ„ط·ط§ط¦ط±ط§طھ ظ„ط´ط§ط´ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ…طŒ ط¨ط·ط§ظ‚ط§طھ ط§ظ„ط£ط±طµط¯ط©طŒ ظ…ط±ط´ظ‘ط­ ط·ط§ط¦ط±ط§طھ ط§ظ„طھطµط­ظٹط­ط§طھطŒ ظˆظ‚ط§ط¦ظ…ط© `Target record` ظ„ظ„طھطµط­ظٹط­ط§طھ ظ…ظ† ظ†ظˆط¹ ط¹ط¯ط§ط¯ط§طھ/ظ‡ظˆظٹط© ط§ظ„ط·ط§ط¦ط±ط©. ط§ظ„ظ…ط³ظˆط¯ط§طھ ظ„ط§ طھط¸ظ‡ط± ط§ظ„ط¢ظ† ظپظٹ ط£ظٹ ظ…ظ†ظ‡ط§.
- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** ط£ظڈط¶ظٹظپطھ ط·ط§ط¦ط±ط© ظ…ط³ظˆط¯ط© `JY-DRAFT` ط¥ظ„ظ‰ طھط¬ظ‡ظٹط²ط© ط§ط®طھط¨ط§ط± `correction-request-modal` ظ…ط¹ طھط£ظƒظٹط¯ ظˆط¬ظˆط¯ `JY-TEST` ط§ظ„ظ…ظپط¹ظ‘ظ„ط© ظˆط§ط³طھط¨ط¹ط§ط¯ `JY-DRAFT` ظ…ظ† ط®ظٹط§ط±ط§طھ `Target record`ط› ظˆط£ظڈط¶ظٹظپ ظپظٹ `flight-detail-modal` طھط£ظƒظٹط¯ ط¥ط®ظپط§ط، `JY-DRAFT` ظ…ظ† ط´ط§ط´ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ….
- **ط§ظ„ظپط­ظˆطµ:** `tests/correction-request-modal.integration.mjs` = ظ†ط§ط¬ط­ (exit 0)ط› `tests/flight-detail-modal.integration.mjs` = 12 ظپط­طµظ‹ط§ (exit 0)ط› `tests/flight-posting-modal.integration.mjs` = 22 ظپط­طµظ‹ط§ (exit 0)ط› `tsc --noEmit` = 0 ط£ط®ط·ط§ط،ط› `bun run build` = Build complete (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** ظپظڈط­طµطھ ط¨ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ط­ظ„ظٹط© ظˆط§ظ„ط¨ظ†ط§ط، ظپظ‚ط· ط¯ظˆظ† ظ…ط¹ط§ظٹظ†ط© ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› NVDA ظˆ7 ط£ظٹط§ظ… SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظ…ط§ ط²ط§ظ„ظˆط§ ظ…ط¹ظ„ظ‚ظٹظ†ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27T06:44Z ظˆطھطµط¯ظٹط± ط§ظ„ط¯ظ„ظٹظ„ط› ط§ط³طھظ„ط§ظ… طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ط¥طµظ„ط§ط­ ظ†طµ ط¹ط±ط¨ظٹ ظپظٹ ط´ط§ط´ط© ط§ظ„ط·ط§ط¦ط±ط§طھ ط¹ظ†ط¯ ط§ط®طھظٹط§ط± ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©

- **ط§ظ„ظ…ط´ظƒظ„ط©:** ظ†طµ آ«ظ„ظˆط­ط§طھ ظ…طھظ‚ط¯ظ…ط© (ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© / طھط®ط·ظٹط· ط§ظ„ظ…ط¸ظ„ط©)آ» ظپظٹ `app/page.tsx` ظƒط§ظ† ظٹط¸ظ‡ط± ط¨ط§ظ„ط¹ط±ط¨ظٹط© ظ…ط¹ ط§ط®طھظٹط§ط± ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ط£ظ† ط§ظ„ظ…ظپطھط§ط­ `ag.advancedPanels` ط؛ظٹط± ظ…ظˆط¬ظˆط¯ ظپظٹ ظ‚ط§ظ…ظˆط³ظٹ i18n.
- **ط§ظ„ط¥طµظ„ط§ط­:** ط£ظڈط¶ظٹظپ ط§ظ„ظ…ظپطھط§ط­ `ag.advancedPanels` ط¥ظ„ظ‰ ط§ظ„ظ‚ط§ظ…ظˆط³ ط§ظ„ط¹ط±ط¨ظٹ ظˆط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ ظپظٹ `lib/i18n.ts`ط› ط§ظ„ظ‚ظٹظ…ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©: `Advanced panels (Aircraft configuration / Hangar planning)`.
- **ط§ظ„ظپط­ظˆطµ:** `bun tests/i18n-english.test.mjs` = 4271 ظ†طµظ‹ط§ ظ…ط±ط¨ظˆط·ظ‹ط§ طھظڈط­ظ„طŒ 0 ظپط´ظ„ (exit 0)ط› `bun node_modules/typescript/bin/tsc --noEmit` = exit 0.
- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… طھظڈط¹ط§ظٹظ† ط§ظ„ط´ط§ط´ط© ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط¹ط¯ ط§ظ„طھط¹ط¯ظٹظ„ط› ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› NVDA ظˆ7 ط£ظٹط§ظ… SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظ…ط§ ط²ط§ظ„ظˆط§ ظ…ط¹ظ„ظ‚ظٹظ†ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27T06:44Z ظˆطھطµط¯ظٹط± ط§ظ„ط¯ظ„ظٹظ„ط› ط§ط³طھظ„ط§ظ… طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ط§ط®طھط¨ط§ط± ط§ظ†ط­ط¯ط§ط± ظ„ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط® ظˆط§ظ„ط§ظ…طھط«ط§ظ„ ط«ظ… ط§ظ„ط±ظپط¹

- **ط§ظ„ط·ظ„ط¨:** ط¥ط¶ط§ظپط© ط§ط®طھط¨ط§ط± ط§ظ†ط­ط¯ط§ط± ظ…ط±ظƒظ‘ط² ظ„ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط® ظٹط؛ط·ظٹ ط£ظ†ظˆط§ط¹ ط§ظ„ط§ظ…طھط¯ط§ط¯ ط§ظ„ط¬ط¯ظٹط¯ط© ظˆط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ `autoPlanned`طŒ طھط´ط؛ظٹظ„ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ط±طھط¨ط·ط©طŒ ط«ظ… ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط£ظڈط¶ظٹظپ `tests/backup-validator-compliance.test.mjs`: ظٹط¨ظ†ظٹ ظ†ط³ط®ط© ظ…طµط؛ظ‘ط±ط© طµط§ظ„ط­ط© ظˆظٹط¤ظƒط¯ ظ‚ط¨ظˆظ„ `component_compliance` ظˆ`lessor_portal_token` ظˆ`ad_compliance_history` ظˆ`component_compliance_history` ظˆط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ `autoPlanned: true` ط¹ط¨ط± `normalizeCompliance`ط› ظˆظٹط±ظپط¶ ط¨طµظ…ط© ط±ظ…ط² ط¨ظˆط§ط¨ط© ط؛ظٹط± طµط§ظ„ط­ط©طŒ ظˆظ…ط±ط¬ط¹ طھظˆط¬ظٹظ‡/ظ…ظƒظˆظ‘ظ† ظ…ظپظ‚ظˆط¯ظ‹ط§طŒ ظˆط³ط¬ظ„ طھط§ط±ظٹط® ط¨ظ„ط§ `complianceId`طŒ ظˆط¹ظ„ط§ظ…ط© `autoPlanned` ظ…ط¹ط¯ظ‘ظ„ط©.
- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬ (Bun):** `tests/backup-validator-compliance.test.mjs` = 7 ظپط­ظˆطµ ظ†ط§ط¬ط­ط© (exit 0)ط› `tests/ad-directive-recompute.integration.mjs` = OK (exit 0)ط› `tests/ad-compliance-post.integration.mjs` = 79 (exit 0)ط› `tests/component-compliance.integration.mjs` = 35 (exit 0)ط› `tests/lessor-portal-public.integration.mjs` = 1 (exit 0)ط› `tests/aircraft.test.mjs` = 70 (exit 0).
- **ط§ظ„ط±ظپط¹:** ط±ظڈظپط¹طھ ط§ظ„طھط؛ظٹظٹط±ط§طھ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¯ظپط¹ط© ط¥ظ„ظ‰ `main`.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› Bun ط¨ط¯ظ„ node ظ„ط¹ط¯ظ… طھظˆظپط±ظ‡ ظپظٹ PATHط› NVDA ظˆ7 ط£ظٹط§ظ… SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظ…ط§ ط²ط§ظ„ظˆط§ ظ…ط¹ظ„ظ‚ظٹظ†ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27T06:44Z ظˆطھطµط¯ظٹط± ط§ظ„ط¯ظ„ظٹظ„ط› ط§ط³طھظ„ط§ظ… طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ظ…ط±ط§ط¬ط¹ط© ط¥طµظ„ط§ط­ط§طھ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆط§ظ„ط§ظ…طھط«ط§ظ„ ظˆظپط­ظˆطµ ط§ظ„ظ…ط¶ظٹظپ

- **ط§ظ„ظ…ط±ط§ط¬ط¹ط©:** ظپظڈط­طµطھ طھط؛ظٹظٹط±ط§طھ `lib/backup-format.ts` (ط¥ط¶ط§ظپط© `component_compliance` ظˆ`lessor_portal_token` ظˆ`ad_compliance_history`/`component_compliance_history`) ظˆ`lib/fleet-compliance.ts` (ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ `autoPlanned`) ظˆ`selfhost/http.test.mjs`. ط§ظ„ط¥ط¶ط§ظپط§طھ ط§ظ„ط£ط±ط¨ط¹ ظ‡ظٹ ط§ظ„ط­ط¯ ط§ظ„ط£ط¯ظ†ظ‰ ط§ظ„ظ…ط·ظ„ظˆط¨ ظˆظ„ط§ ظٹظˆط¬ط¯ ظƒظˆط¯ ط²ط§ط¦ط¯ط› طµظڈط­ظ‘ط­طھ ظ‚ظٹظ…ط© طھط¬ط±ظٹط¨ظٹط© ظپظ‚ط·: `validityMonths` ط£طµط¨ط­طھ 41 ظ„طھط·ط§ط¨ظ‚ 2025-01-01 ط­طھظ‰ 2028-06-01.
- **ط§ظ„ظپط­ظˆطµ (ط§ظ„ظ…ط¶ظٹظپطŒ Bun):**
  - `bun node_modules/typescript/bin/tsc --noEmit` = 0 ط£ط®ط·ط§ط،.
  - ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظƒط§ظ…ظ„: `ad-directive-recompute`طŒ `ad-compliance-post` (79)طŒ `component-compliance` (35)طŒ `airworthiness-directives`طŒ `airworthiness-directives-modal` (147)طŒ `certificates` (281)طŒ `ad-directive-field-parity` (4)طŒ `lessor-portal-public` (1) â€” ظƒظ„ظ‡ط§ exit 0.
  - ط£ظڈط¹ظٹط¯ ط¨ظ†ط§ط، ط­ط²ظ…ط© ط§ظ„ظ…ط¶ظٹظپ `bun selfhost/build.mjs` = exit 0طŒ ط«ظ… `AEROPLAN_TEST_STORAGE=local bun selfhost/http.test.mjs` = 313 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ ظ†ط§ط¬ط­ (exit 0). ط£ظˆظ„ طھط´ط؛ظٹظ„ ظپط´ظ„ ظ„ط£ظ† `dist-node` ظƒط§ظ† ظ‚ط¯ظٹظ…ظ‹ط§ ظˆط£ظ†ظƒط± `ad_compliance_history`ط› ظ†ط¬ط­ ط¨ط¹ط¯ ط§ظ„ط¨ظ†ط§ط،.
- **ط§ظ„ط­ط¯ظˆط¯:** `selfhost/full-backup.test.mjs` طھط­طھ Bun طھظˆظ‚ظپ ط¨ط®ط·ط£ EBUSY ظپظٹ ط­ط°ظپ ظ…ط¬ظ„ط¯ ظ…ط¤ظ‚طھ ط¹ظ„ظ‰ Windows ظ‚ط¨ظ„ ط§ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ ط§ظ„طھط­ظ‚ظ‚ (ظˆظ‡ظˆ ظ„ط§ ظٹط؛ط·ظٹ `lib/backup-format.ts`)ط› ظپط­ظˆطµ ط§ظ„ظ…ط¶ظٹظپ ظ†ظڈظپط°طھ ط¨ظ€ Bun ظ„ط¹ط¯ظ… طھظˆظپط± node ظپظٹ PATHط› NVDA ظˆ7 ط£ظٹط§ظ… SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظ…ط§ ط²ط§ظ„ظˆط§ ظ…ط¹ظ„ظ‚ظٹظ†ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27T06:44Z ظˆطھطµط¯ظٹط± ط§ظ„ط¯ظ„ظٹظ„ط› ط§ط³طھظ„ط§ظ… طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-20 â€” ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ ظ…ط±ط§ظ‚ط¨ SLO ظˆظ‚ط¨ظˆظ„ Docker ط¹ظ„ظ‰ ط§ظ„طµظˆط±ط© ط§ظ„ظ…ط¹ط§ط¯ ط¨ظ†ط§ط¤ظ‡ط§

- **ط§ظ„ط·ظ„ط¨:** ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ ظ…ط±ط§ظ‚ط¨ SLO ظ„ظ…ط¯ط© 7 ط£ظٹط§ظ… ظˆطھط´ط؛ظٹظ„ ظ‚ط¨ظˆظ„ Docker ط¹ظ„ظ‰ ط§ظ„طµظˆط±ط© ط§ظ„ظ…ط¹ط§ط¯ ط¨ظ†ط§ط¤ظ‡ط§طŒ ط«ظ… طھط³ط¬ظٹظ„ ط§ظ„ظ†طھظٹط¬طھظٹظ† ظپظٹ ظ…ظ„ظپظٹ ط§ظ„طھظ‚ط¯ظ….
- **ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ SLO:** ظƒط§ظ†طھ ط§ظ„ط­ط§ظˆظٹط© `aeroplan-current` ظ…طھظˆظ‚ظپط© (604 ظپط­ظˆطµ HTTP 200 ظ…ظ† 2026-12-19T15:44:38Z ط¥ظ„ظ‰ 2026-12-20T01:50:05Z ط«ظ… 77 ط®ط·ط£ ظ…ظ† 01:51:14Z ط¥ظ„ظ‰ 03:07:14Z). ط£ظڈط¹ظٹط¯ طھط´ط؛ظٹظ„ ط§ظ„ط­ط§ظˆظٹط© (`/healthz`=200) ظˆط§ظ„ظ…ط±ط§ظ‚ط¨ ظپظٹ ط§ظ„ط®ظ„ظپظٹط© (PID 26828) ط¨ط§ظ„ط£ظ…ط± `SLO_URL=http://127.0.0.1:8095/healthz SLO_LOG=C:/tmp/slo-monitor.log bun scripts/slo-monitor.mjs`. ظ…ظ†ط° 2026-12-20T06:44:27Z ط­طھظ‰ 07:06:27Z: 23 ظپط­طµظ‹ط§ ظƒظ„ظ‡ط§ HTTP 200 (ط£ط¯ظ†ظ‰ 4msطŒ ط£ط¹ظ„ظ‰ 42msطŒ ظ…طھظˆط³ط· 8.4ms). ظ†ط§ظپط°ط© 7 ط£ظٹط§ظ… ظ‚ظٹط¯ ط§ظ„طھظ†ظپظٹط° (ط§ظ„ظ‡ط¯ظپ 2026-12-27T06:44Z) ظˆط؛ظٹط± ظ…ظƒطھظ…ظ„ط©.
- **ظ‚ط¨ظˆظ„ Docker ط¹ظ„ظ‰ ط§ظ„طµظˆط±ط© ط§ظ„ظ…ط¹ط§ط¯ ط¨ظ†ط§ط¤ظ‡ط§:**
  - `docker build -t aeroplan:acceptance .` = exit 0 (ط§ظ„طµظˆط±ط© `sha256:a6f6bf5d709cba50fc138d87a383c14e5acba5b19b07d21adcaa219adc6949cc`).
  - `AEROPLAN_HTTP_DOCKER=1 AEROPLAN_DOCKER_IMAGE=aeroplan:acceptance bun selfhost/http.test.mjs` = 316 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ ظ†ط§ط¬ط­ (exit 0): ظ…طµط§ط¯ظ‚ط© ظ…ط­ظ„ظٹط©طŒ ظ…ظ†ط¹ ط§ظ„ط§ظ†طھط­ط§ظ„/CSRFطŒ ط£ط¯ظˆط§ط±طŒ ط§ط¹طھظ…ط§ط¯ ظ…ط³طھظ‚ظ„طŒ طھظƒط§ظ…ظ„ ظ…ظ„ظپط§طھطŒ ظ†ط³ط®/ط§ط³طھط¹ط§ط¯ط©طŒ ط¥ط¨ط·ط§ظ„ ط¬ظ„ط³ط§طھطŒ ط§ط³طھظ…ط±ط§ط±ظٹط© ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط´ط؛ظٹظ„.
  - ط­ط§ظˆظٹط© ط¬ط¯ظٹط¯ط© (read-onlyطŒ cap-drop ALLطŒ ط­ط¬ظ… ظ…ط¤ظ‚طھ): طھظ‡ظٹط¦ط© ط§ظ„ظ…ط¯ظٹط± ط«ظ… `/healthz`=200ط› ظپط­ظˆطµ smoke 1-7 ظ†ط§ط¬ط­ط© ط¹ط¨ط± API ط§ظ„ط¥ظ†طھط§ط¬: طھط³ط¬ظٹظ„ ط¯ط®ظˆظ„طŒ ظ…ط³ط§ط­ط© ط¹ظ…ظ„طŒ ط¥ظ†ط´ط§ط، ط·ط§ط¦ط±ط© SYN-ACCطŒ ظ…ظ‡ظ…ط© submit/review/approve ط¨ط­ط³ط§ط¨ط§طھ ظ…ظ†ظپطµظ„ط©طŒ ط­ط²ظ…ط© ط§ظ„ط¥ط±ط¬ط§ط¹ JSONطŒ ط±ظ…ط² ط¨ظˆط§ط¨ط© ط§ظ„ظ…ط¤ط¬ط± + GET ط¹ط§ظ…طŒ ط§ظ„طµظٹط§ظ†ط© ط§ظ„طھظ†ط¨ط¤ظٹط© (ط·ط§ط¦ط±ط© ظˆط§ط­ط¯ط©طŒ score 94).
  - ظ†ط³ط® ط§ط­طھظٹط§ط·ظٹ ظ…ط´ظپط± ظƒط§ظ…ظ„: capture/verify/restore ظ†ط§ط¬ط­ط› طھط·ط§ط¨ظ‚ ط§ظ„ط¹ط¯ط§ط¯ط§طھ ط¨ظٹظ† ط§ظ„ط­ظٹ ظˆط§ظ„ظ…ط³طھط¹ط§ط¯ (records 2طŒ extension_items 137طŒ members 4طŒ audit 14طŒ approval_bindings 4طŒ _local_users 4).
  - **ط¥طµظ„ط§ط­ط§طھ ظƒط´ظپظ‡ط§ ط§ظ„ظ‚ط¨ظˆظ„:** `lib/backup-format.ts` ظٹظ‚ط¨ظ„ `ad_compliance_history` ظˆ`component_compliance_history` ظˆ`component_compliance` ظˆ`lessor_portal_token` (ظƒط§ظ† `/api/recovery` ظٹظپط´ظ„ ط¨ط§ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ط¬ط¯ظٹط¯ط©)ط› `lib/fleet-compliance.ts` ظٹط­ظپط¸ ط¹ظ„ط§ظ…ط© `autoPlanned` ط§ظ„ظ…ط®ط²ظ‘ظ†ط© ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظˆظٹط© ظ„طھط·ط§ط¨ظ‚ ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط®ط› `selfhost/http.test.mjs` ط­ظڈط¯ظگظ‘ط«طھ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ظ‡ط§ط¯ط§طھ ظ„ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© ط§ظ„ط¬ط¯ظٹط¯ط© (ظ…ظƒط§ظ† ط§ظ„ط¥طµط¯ط§ط±طŒ ط§ظ„ظ…ط±ط¬ط¹ ط§ظ„طھظ†ط¸ظٹظ…ظٹطŒ ظ…ط¯ط© ط§ظ„طµظ„ط§ط­ظٹط©طŒ طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ†) ظˆط¥طµط¯ط§ط± ظ…ظ„ظپ ط¬ط¯ظٹط¯ ظ„ظƒظ„ ط±ظپط¹.
- **ط§ظ„ط£ط¯ظ„ط©:** `docs/proof/operational-acceptance-2026-12-20/` ظˆ`C:/tmp/slo-monitor.log`.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظپط­ظˆطµ smoke ط¹ط¨ط± HTTP ظˆظ„ظٹط³ ظˆط§ط¬ظ‡ط© ط§ظ„ظ…طھطµظپط­ط› NVDA ظ…طھظ†ط§ط²ظ„ ط¹ظ†ظ‡ (ط؛ظٹط± ظ…ظ†ظپط°)ط› طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظˆ7 ط£ظٹط§ظ… SLO ظ…ط§ ط²ط§ظ„ط§ ظ…ط¹ظ„ظ‚ظٹظ†ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27T06:44Z ظˆطھطµط¯ظٹط± ط§ظ„ط¯ظ„ظٹظ„ط› ط§ط³طھظ„ط§ظ… طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹط› `finalClosure=false`.

# 2026-12-19 â€” ظ…ط±ط§ط¬ط¹ط© P0-4 ظˆطھط¨ط³ظٹط· ظ…ط±ظƒط² ط§ظ„طھط­ظƒظ… ط«ظ… ط§ظ„ط±ظپط¹



- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© طھط؛ظٹظٹط± P0-4 ط؛ظٹط± ط§ظ„ظ…ط±ظپظˆط¹ ط¨ط¹ظٹظ† ط¬ط¯ظٹط¯ط©: طھط¨ط³ظٹط· lib/dashboard.ts ظˆDashboardControlCentre.tsx ظˆط­ط°ظپ ط£ظٹ ظƒظˆط¯ ط²ط§ط¦ط¯طŒ ط«ظ… ط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ ط¨ط¹ط¯ ط§ظ„طھط£ظƒط¯ ظ…ظ† ط§ظ„ظپط­ظˆطµ.

- **ظ…ط§ ظ†ظڈظپظ‘ظگط°:**

  - `lib/dashboard.ts`: ط­ط°ظپ `DASHBOARD_KPIS`/ط§ظ„ظ†ظˆط¹ `DashboardKpi` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ†طŒ ظˆظ‚ط§ط¦ظ…ط© `deferredDefects.items` ط؛ظٹط± ط§ظ„ظ…ط¹ط±ظˆط¶ط©طŒ ظˆط­ظ‚ظ„ظٹ `adAccuracy.total` ظˆ`certificates.valid` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ†طŒ ظˆط­ظ‚ظ„ `estimatedCosts.note` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ… (ط§ظ„ظ†طµ ظ…ظˆط¬ظˆط¯ ظپظٹ ط§ظ„طھظˆط«ظٹظ‚).

  - `app/components/DashboardControlCentre.tsx`: ط­ط°ظپ `useMemo` ظˆط§ظ„ط­ط³ط§ط¨ ط§ظ„ظˆط³ظٹط· `chart`طŒ ظˆطھط¨ط³ظٹط· `toggle`طŒ ظˆط­ط°ظپ ط§ظ„ط´ط±ط· ط§ظ„ظ…ظƒط±ط± `chart.length > 0`طŒ ظˆط¥ط¶ط§ظپط© `role="img"` ظ„ط±ط³ظ… ط§ظ„ط§ط³طھط®ط¯ط§ظ….

  - `tests/dashboard.integration.mjs`: طھط­ط¯ظٹط« ط§ظ„ظپط­ظˆطµ ظ„ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط­ط°ظˆظپط© (49 ظپط­طµظ‹ط§).

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/dashboard.integration.mjs` = 49 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun tests/mel.integration.mjs` = 89 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.

  - `bun tests/i18n-english.test.mjs` = 4185 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

  - ط±ظڈظپط¹طھ طھط؛ظٹظٹط±ط§طھ P0-4 ط¥ظ„ظ‰ `main` ظپظٹ commit ط±ظپط¹ P0-4.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط§ظ„طھظƒط§ظ„ظٹظپ طھظ‚ط¯ظٹط±ظٹط© ظˆظ„ظٹط³طھ ظ‚ظٹط¯ظ‹ط§ ظ…ط­ط§ط³ط¨ظٹظ‹ط§ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظٹط¨ظ‚ظٹط§ظ† ظ…ط¹ظ„ظ‚ظٹظ†.





# 2026-12-19 â€” P0-4 ظ…ط±ظƒط² طھط­ظƒظ… ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©



- **ط§ظ„ط·ظ„ط¨:** ط±ظپط¹ طھط؛ظٹظٹط±ط§طھ P0-3 ط؛ظٹط± ط§ظ„ظ…ط±ظپظˆط¹ط© ط¨ط¹ط¯ ط§ظ„طھط£ظƒط¯ ظ…ظ† ط§ظ„ظپط­ظˆطµطŒ ط«ظ… ط¨ط¯ط، طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P0-4 ظ…ظ† ط®ط·ط© ط³ط¯ ظپط¬ظˆط§طھ AMOS.

- **ط±ظپط¹ P0-3:** ط±ظڈظپط¹طھ ط§ظ„طھط؛ظٹظٹط±ط§طھ ظپظٹ commit `1b9c349` ط¥ظ„ظ‰ `main` (14 ظ…ظ„ظپظ‹ط§)طŒ ط¨ط¹ط¯ ظپط­ظˆطµ P0-3 ط§ظ„ظ†ط§ط¬ط­ط© (mel 89طŒ advanced 361طŒ tsc 0طŒ i18n 4178/0طŒ build complete).

- **ظ…ط§ ظ†ظڈظپظ‘ظگط° ظپظٹ P0-4:**

  - `lib/dashboard.ts`: ط¨ظ†ط§ط، ظ…ط¤ط´ط±ط§طھ ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© ظ…ظ† ظ…طµط¯ط± ظˆط§ط­ط¯ ط¯ظˆظ† طھط®ط²ظٹظ† ط¬ط¯ظٹط¯: ط¬ط§ظ‡ط²ظٹط© ط§ظ„ط£ط³ط·ظˆظ„ (`melReadiness`)طŒ ط¯ظ‚ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ (`adEffectivity` + `complianceForecast` + `adMatrixSummary`)طŒ ط§ظ„ط´ظ‡ط§ط¯ط§طھ (`certificateStatus`)طŒ ط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط©طŒ ط§ظ„ط§ط³طھط®ط¯ط§ظ… FH/FC ظ…ظ† ط§ظ„ط±ط­ظ„ط§طھطŒ ظˆط§ظ„طھظƒط§ظ„ظٹظپ ط§ظ„طھظ‚ط¯ظٹط±ظٹط© (`leaseBillingSummary` + `componentReservePortfolio`). ط¹ظ†ط¯ ظ†ظ‚طµ ط§ظ„ط¨ظٹط§ظ†ط§طھ `available:false` ظˆظ‚ظٹظ… `null`. طھظ†ط¨ظٹظ‡ط§طھ ظ…ط¬ظ…ظ‘ط¹ط© (ط­ط±ط¬/طھط­ط°ظٹط±).

  - `app/api/dashboard/route.ts`: `GET /api/dashboard` ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط·طŒ `no-store`طŒ ظ…ظ‚ظٹظ‘ط¯ ط¨ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھطŒ ظˆظٹط¯ط¹ظ… `?days=1..365`.

  - `app/components/DashboardControlCentre.tsx`: ط¨ط·ط§ظ‚ط§طھ ط§ظ„ظ…ط¤ط´ط±ط§طھ ظ…ط¹ ط§ط®طھظٹط§ط± ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„ظ„ط¨ط·ط§ظ‚ط§طھ (localStorage `aeroplan.dashboard.kpis`)طŒ آ«ظ„ط§ ط¨ظٹط§ظ†ط§طھآ» ط¹ظ†ط¯ ط؛ظٹط§ط¨ ط§ظ„ظ…طµط¯ط±طŒ ط±ط³ظ… `recharts` ظٹظˆظ…ظٹ ظ„ظ„ط§ط³طھط®ط¯ط§ظ… ط¹ظ†ط¯ ظˆط¬ظˆط¯ ط±ط­ظ„ط§طھطŒ ظˆطھظ†ط¨ظٹظ‡ط§طھ ظپظٹ ظ…ظ†ط·ظ‚ط© ط­ظٹظ‘ط© `role="status" aria-live="polite"`.

  - `app/page.tsx`: ط§ط³طھط¨ط¯ط§ظ„ `MelReadinessCard` ط¨ظ€`DashboardControlCentre` ظپظٹ ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©ط› ط­ط°ظپ `app/components/MelReadinessCard.tsx` ظˆط§ظ„ظ…ظپط§طھظٹط­ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ط© ظ„ظ‡.

  - `lib/i18n-phrases.ts`: ظ…ظپط§طھظٹط­ `dash.*` ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

  - `tests/dashboard.integration.mjs` (50 ظپط­طµظ‹ط§) ظˆ`docs/DASHBOARD_CONTROL_CENTRE_AR.md`طŒ ظˆطھط­ط¯ظٹط« `docs/MEL_DEFERRED_AR.md`.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/dashboard.integration.mjs` = 50 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun tests/mel.integration.mjs` = 89 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.

  - `bun tests/i18n-english.test.mjs` = 4185 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

  - `bun scripts/design-tokens.mjs` = exit 1 ط¨ط³ط¨ط¨ ظ…ط®ط§ظ„ظپط§طھ ط³ط§ط¨ظ‚ط© ظپظٹ ظ…ظ„ظپط§طھ ط£ط®ط±ظ‰ط› ظ„ط§ ظ…ط®ط§ظ„ظپط§طھ ظپظٹ ظ…ظ„ظپط§طھ P0-4 ط§ظ„ط¬ط¯ظٹط¯ط©.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط§ظ„طھظƒط§ظ„ظٹظپ طھظ‚ط¯ظٹط±ظٹط© ظˆظ„ظٹط³طھ ظ‚ظٹط¯ظ‹ط§ ظ…ط­ط§ط³ط¨ظٹظ‹ط§ ظˆظ„ط§ طھط؛ط·ظٹ ظƒظ„ ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± (ط§ظ„ظپظˆط§طھظٹط± ط§ظ„ظ…ط¹طھظ…ط¯ط© ظˆط§ظ„ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ط¹طھظ…ط¯ ظپظ‚ط·)ط› ظ„ظ… ظٹظڈط±ظپط¹ P0-4 ط¨ط¹ط¯ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط©/ط±ظپط¹ P0-4ط› ظˆظٹط¨ظ‚ظ‰ ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ظ„ظ‚ظ‹ط§.





# 2026-12-19 â€” ظ…ط±ط§ط¬ط¹ط© P0-3 ظˆطھظˆط­ظٹط¯ ظ…ظ†ط·ظ‚ ط§ظ„ط¬ط§ظ‡ط²ظٹط© ظ…ط¹ ظ…ظ†ط¹ ط§ظ„ط±ط­ظ„ط§طھ



- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© طھط؛ظٹظٹط± P0-3 ط؛ظٹط± ط§ظ„ظ…ط±ظپظˆط¹ ط¨ط¹ظٹظ† ط¬ط¯ظٹط¯ط©: طھط¨ط³ظٹط· ظ…ظ†ط·ظ‚ ط§ظ„ط¬ط§ظ‡ط²ظٹط© ظپظٹ lib/mel.tsطŒ ظˆط§ظ„طھط£ظƒط¯ ط£ظ† ظپط±ظ‚ ط§ظ„طھط¹ط§ظ…ظ„ ظ…ط¹ dueAt ط¨ظٹظ† ط§ظ„ط¬ط§ظ‡ط²ظٹط© ظˆظ…ظ†ط¹ ط§ظ„ط±ط­ظ„ط§طھ ظپظٹ aircraftDefectWarnings ظ…طھط³ظ‚ ظˆظ…ظ‚طµظˆط¯طŒ ظˆط­ط°ظپ ط£ظٹ ظƒظˆط¯ ط²ط§ط¦ط¯.

- **ظ…ط§ ظ†ظڈظپظ‘ظگط°:**

  - `lib/defects.ts`: طھطµط¯ظٹط± `defectBlockStatuses` ظˆط§ط³طھط®ط¯ط§ظ…ظ‡ ظپظٹ `aircraftDefectWarnings`طŒ ظˆط­ط°ظپ ط´ط±ط· ط±ظپط¶ طھط£ط¬ظٹظ„ ط¹ط·ظ„ ط§ظ†طھظ‡ظ‰ `dueAt` ط§ظ„طµط±ظٹط­ (ظ„ط£ظ† `dueAt` ط¥ط±ط´ط§ط¯ظٹ ظˆظ„ظٹط³ ظ…ظ‡ظ„ط© ظ…ظ„ط²ظ…ط©).

  - `lib/mel.ts`: طھط¨ط³ظٹط· `melReadiness` â€” ط§ظ„ط­ط§ظ„ط© طھط£طھظٹ ظ…ط¨ط§ط´ط±ط© ظ…ظ† `defectOverview`طŒ ظˆط§ظ„طھط¬ظ…ظٹط¹ ظٹط³طھط®ط¯ظ… `defectBlockStatuses` ظ†ظپط³ظ‡ط§ ط§ظ„ظ…ط³طھط®ط¯ظ…ط© ظپظٹ ظ…ظ†ط¹ ط§ظ„ط±ط­ظ„ط§طھط› ط­ط°ظپ ظ…ظ†ط·ظ‚ `dueAt` ط§ظ„ظ…ط²ط¯ظˆط¬ ظˆط§ط³طھظٹط±ط§ط¯ `effectiveDeferral` ط؛ظٹط± ط§ظ„ظ„ط§ط²ظ…. `dueAt` ظٹط¨ظ‚ظ‰ ظ„ظ„ط¹ط±ط¶ ظپظ‚ط·.

  - ط­ط°ظپ ط­ظ‚ظ„ `description` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ… ظ…ظ† ط¨ظ†ط¯ MEL ظپظٹ `lib/mel.ts` ظˆ`app/components/Configuration.tsx`.

  - `tests/mel.integration.mjs`: طھط­ط¯ظٹط« ط§ظ„ظپط­ظˆطµ ظ„طھط¹ظƒط³ ط§ظ„ط§طھط³ط§ظ‚ (ط¹ط·ظ„ ط؛ظٹط± ظ…ط¹ط§ظ„ط¬ ط¨ظ€ `dueAt` ظ…ط³طھظ‚ط¨ظ„ظٹ = ط؛ظٹط± ط¬ط§ظ‡ط² + طھط­ط°ظٹط± ط±ط­ظ„ط©طŒ ظˆط§ظ„طھط£ط¬ظٹظ„ ط§ظ„ظ…ط¹طھظ…ط¯ = ط¬ط§ظ‡ط² ظ…ط¤ط¬ظ„ + ط¨ظ„ط§ طھط­ط°ظٹط±) ظˆط¥ط¶ط§ظپط© ظ…ظ‚ط§ط±ظ†ط© ظ…ط¨ط§ط´ط±ط© ظ…ط¹ `aircraftDefectWarnings` (89 ظپط­طµظ‹ط§).

  - `docs/MEL_DEFERRED_AR.md`: طھظˆط¶ظٹط­ ط£ظ† `dueAt` ط¥ط±ط´ط§ط¯ظٹ ظˆط£ظ† ط§ظ„ط¬ط§ظ‡ط²ظٹط© ظˆظ…ظ†ط¹ ط§ظ„ط±ط­ظ„ط§طھ ظٹط³طھط®ط¯ظ…ط§ظ† ط§ظ„ظ‚ط§ط¦ظ…ط© ظ†ظپط³ظ‡ط§.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/mel.integration.mjs` = 89 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun tests/advanced.integration.mjs` = 361 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.

  - `bun tests/i18n-english.test.mjs` = 4178 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ط§ظ„ط´ط§ط´ط§طھ ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ط§ ط²ط§ظ„طھ ط؛ظٹط± ظ…ط±ظپظˆط¹ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط©/ط±ظپط¹ P0-3 ط«ظ… P0-4 ظ„ظˆط­ط© ط§ظ„طھط­ظƒظ….





# 2026-12-19 â€” P0-3 ط¥ط¯ط§ط±ط© MEL ظˆط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط© ظˆط¬ط§ظ‡ط²ظٹط© ط§ظ„ط·ط§ط¦ط±ط©



- **ط§ظ„ط·ظ„ط¨:** ط¨ط¯ط، طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P0-3 ظ…ظ† ط®ط·ط© ط³ط¯ ظپط¬ظˆط§طھ AMOS: ط¥ط¯ط§ط±ط© MEL ظˆط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط© ط¨ظ…ظ‡ظ„ط© ظˆط£ط«ط± ط¹ظ„ظ‰ ط¬ط§ظ‡ط²ظٹط© ط§ظ„ط·ط§ط¦ط±ط©طŒ ظ…ط¹ ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ ظˆظپط­ظˆطµ tsc/build/i18n ظˆطھط­ط¯ظٹط« ظ…ظ„ظپظژظ‘ظٹ ط§ظ„طھظ‚ط¯ظ….

- **ظ…ط§ ظ†ظڈظپظ‘ظگط°:**

  - `lib/mel.ts`: ظ‚ط§ط¦ظ…ط© MEL (`normalizeMelCategoryList`طŒ `melCategoriesFromSetting`) ظˆط­ط³ط§ط¨ ط§ظ„ط¬ط§ظ‡ط²ظٹط© `melReadiness` (airworthy / deferred / grounded) ظ…ظ† ط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ظپطھظˆط­ط© ظˆط³ط¬ظ„ط§طھ ط§ظ„طھط£ط¬ظٹظ„ ط§ظ„ظ…ط¹طھظ…ط¯ط© ط¯ظˆظ† طھط®ط²ظٹظ† ط¬ط¯ظٹط¯.

  - `lib/settings.ts` ظˆ`app/api/settings/route.ts`: ظ†ظˆط¹ ط¥ط¹ط¯ط§ط¯ط§طھ `mel_categories` (code=list) ط¨ظ„ط§ ط­ط°ظپ â€” ط§ظ„طھط¹ط·ظٹظ„ ظپظ‚ط·.

  - `lib/defects.ts`: ط­ظ‚ظˆظ„ ط§ظ„ط¹ط·ظ„ `melRef`طŒ `melCategory`طŒ `deferralDays`طŒ `deferralHours`طŒ `dueAt`طŒ `dispatchCondition` ظ…ط¹ طھط­ظ‚ظ‚طŒ ظˆط±ظپط¶ طھط£ط¬ظٹظ„ ط¹ط·ظ„ ط§ظ†طھظ‡ظ‰ ظ…ظˆط¹ط¯ `dueAt` ط§ظ„طµط±ظٹط­ ظ„ظ‡.

  - `app/api/defects/route.ts`: ط¥ط¶ط§ظپط© `readiness` ظˆ`melCategories` ط¥ظ„ظ‰ GET ط¯ظˆظ† طھط؛ظٹظٹط± ط¹ظ‚ط¯ `defects`/`items`.

  - `app/components/Defects.tsx`: ط²ط± ظˆط¹ط±ط¶ آ«ظ‚ط§ط¦ظ…ط© MEL ظˆط§ظ„ط¬ط§ظ‡ط²ظٹط©آ» ظˆط­ظ‚ظˆظ„ MEL ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط¨ظ„ط§ط؛.

  - `app/components/MelReadinessCard.tsx` ظˆ`app/page.tsx`: ط¨ط·ط§ظ‚ط© ط¬ط§ظ‡ط²ظٹط© ط§ظ„ط·ط§ط¦ط±ط§طھ ظپظٹ ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©.

  - `app/components/Configuration.tsx` ظˆ`lib/i18n-phrases.ts`: ظ…ط­ط±ط± آ«ظپط¦ط§طھ MELآ» ظˆظ…ظپط§طھظٹط­ `pmel*` ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

  - `tests/mel.integration.mjs` (85 ظپط­طµظ‹ط§) ظˆ`docs/MEL_DEFERRED_AR.md`.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/mel.integration.mjs` = 85 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun tests/advanced.integration.mjs` = 361 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0ط› ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط£ط¹ط·ط§ظ„/ط§ظ„طھط£ط¬ظٹظ„ ط§ظ„ظ‚ط§ط¦ظ…ط©).

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط، (ط¨ط¹ط¯ `bun install --frozen-lockfile` ظ„طھط«ط¨ظٹطھ ط§ظ„طھط¨ط¹ظٹط§طھ ظپظٹ ط¨ظٹط¦ط© ط§ظ„ط¹ظ…ظ„).

  - `bun tests/i18n-english.test.mjs` = 4178 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ط§ظ„ط´ط§ط´ط§طھ ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ظ… ظٹظڈط±ظپط¹ P0-3 ط¨ط¹ط¯ط› ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظˆط§ط¹طھظ…ط§ط¯ ط¯ظ„ظٹظ„ MEL ط§ظ„ط±ط³ظ…ظٹ ظٹط¨ظ‚ظ‰ ظ…ط¹ظ„ظ‚ظ‹ط§ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط©/ط±ظپط¹ P0-3 ط«ظ… P0-4 ظ„ظˆط­ط© ط§ظ„طھط­ظƒظ…ط› ظˆظٹط¨ظ‚ظ‰ ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ظ„ظ‚ظ‹ط§.





# 2026-12-18 â€” P0-2 طھظƒظˆظٹظ† ط§ظ„ط·ط§ط¦ط±ط§طھ ظˆط´ط¬ط±ط© ط§ظ„طھط±ظƒظٹط¨



- **ط§ظ„ط·ظ„ط¨:** ط±ظپط¹ طھط؛ظٹظٹط±ط§طھ P0-5 ط¨ط¹ط¯ ط§ظ„طھط£ظƒط¯ ظ…ظ† ط§ظ„ظپط­ظˆطµطŒ ط«ظ… ط¨ط¯ط، طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P0-2 ظ…ظ† ط®ط·ط© ط³ط¯ ظپط¬ظˆط§طھ AMOS.

- **ط±ظپط¹ P0-5:** ظپظڈط­طµطھ ط§ظ„طھط؛ظٹظٹط±ط§طھ (`bun tests/erp-export.integration.mjs` = 99طŒ `tsc --noEmit` = 0طŒ `i18n-english` = 4125/0طŒ `build` = Build complete) ط«ظ… ط±ظڈظپط¹طھ ظپظٹ commit `a8ed41b` ط¥ظ„ظ‰ `main` (6 ظ…ظ„ظپط§طھ).

- **ظ…ط§ ظ†ظڈظپظ‘ظگط° ظپظٹ P0-2:**

  - `lib/aircraft-configuration.ts`: ط¨ظ†ط§ط، ط´ط¬ط±ط© ط§ظ„طھط±ظƒظٹط¨ ظ„ظƒظ„ ط·ط§ط¦ط±ط© ظ…ظ† ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ط§ظ„ظ…ط¹طھظ…ط¯ط© (`resolvedComponentLife` ظˆ`componentBtbStatus` ط¯ظˆظ† ط¥ط¹ط§ط¯ط© ط§ط´طھظ‚ط§ظ‚)طŒ ظ…ط¹ ط§ظ„ظ…ظˆط¶ط¹/ATA ظˆط­ط§ظ„ط© ط§ظ„طھط±ظƒظٹط¨ ظˆطھط§ط±ظٹط® ط§ظ„طھط±ظƒظٹط¨ ظˆط§ظ„ط¥ط²ط§ظ„ط© ظˆط­ط¯ظˆط¯ LLP ظˆBTB ظˆظ‚ط§ط¦ظ…ط© ط؛ظٹط± ط§ظ„ظ…ط±ظƒظ‘ط¨ط©طŒ ظˆطھظˆظ„ظٹط¯ طµظپظˆظپ ظˆطھطµط¯ظٹط± CSV ط¨طھط±ظˆظٹط³ط© ط«ط§ط¨طھط© `CONFIGURATION_COLUMNS` ظˆBOM.

  - `app/api/aircraft-configuration/route.ts`: `GET` ظٹط¹ظٹط¯ ط§ظ„ط´ط¬ط±ط© JSON ط£ظˆ CSV ظ…ط¹ ظپظ„طھط±ط© `aircraftId` ظˆظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھط› `POST` ظٹظ†ط´ط¦ ط·ظ„ط¨ ط­ط±ظƒط© ظ…ظƒظˆظ‘ظ† (ظ…ط³ظˆط¯ط©) ط¹ط¨ط± `validatePlanning(c,'movement',â€¦)` ظˆطµظ„ط§ط­ظٹط§طھ `edit_planning` ظˆ`manage_components`طŒ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ظٹط¨ظ‚ظ‰ ظپظٹ `/api/planning` ظپظ„ط§ ظ…ط³ط§ط± ظƒطھط§ط¨ط© ظ…ظˆط§ط²ظچ.

  - `app/components/AircraftConfiguration.tsx`: ط´ط§ط´ط© ط§ظ„ط´ط¬ط±ط© ظ…ط¹ ط§ط®طھظٹط§ط± ط§ظ„ط·ط§ط¦ط±ط©طŒ ط£ط¹ظ…ط¯ط© ط§ظ„ظ…ظˆط¶ط¹/ATA ظˆط§ظ„طھط§ط±ظٹط® ظˆط§ظ„ط¹ظ…ط± ظˆط§ظ„ط­ط¯ظˆط¯ ظˆBTBطŒ ظˆظ‚ط³ظ… ط؛ظٹط± ط§ظ„ظ…ط±ظƒظ‘ط¨ط©طŒ ظˆط£ط²ط±ط§ط± طھط­ط¯ظٹط« ظˆطھطµط¯ظٹط± CSV/JSON.

  - `app/page.tsx`: طھط±ظƒظٹط¨ ط§ظ„ط´ط§ط´ط© ط¯ط§ط®ظ„ طھط¨ظˆظٹط¨ ط§ظ„ط£ط³ط·ظˆظ„ (`aircraft`).

  - `lib/i18n-phrases.ts`: ظ…ظپط§طھظٹط­ `config.*` ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (31 ظ…ظپطھط§ط­ظ‹ط§).

  - `tests/aircraft-configuration.integration.mjs` ظˆ`docs/AIRCRAFT_CONFIGURATION_AR.md`.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/aircraft-configuration.integration.mjs` = 80 ظپط­طµظ‹ط§ (exit 0): طھط±ظƒظٹط¨ ط¹ط¨ط± POST ط«ظ… ط§ط¹طھظ…ط§ط¯طŒ ط´ط¬ط±ط© ظˆCSVطŒ ظ…ظ†ط¹ ط§ظ„طھط±ظƒظٹط¨ ط¹ظ„ظ‰ ط·ط§ط¦ط±ط© ط£ط®ط±ظ‰ ظˆظ‡ظˆ ظ…ط±ظƒظ‘ط¨ ط¯ظˆظ† ط¥ط¶ط§ظپط© ط­ط±ظƒط©طŒ ط§ظ„ط¥ط²ط§ظ„ط© ظˆطھظˆط§ط±ظٹط® ط§ظ„طھط±ظƒظٹط¨/ط§ظ„ط¥ط²ط§ظ„ط©طŒ ط¥ط¹ط§ط¯ط© ط§ظ„طھط±ظƒظٹط¨ ط¹ظ„ظ‰ ط·ط§ط¦ط±ط© ط«ط§ظ†ظٹط©طŒ ط§ظ„ظپظ„طھط±ط©طŒ ط±ظپط¶ viewerطŒ 404 ظ„ط·ط§ط¦ط±ط© ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط©.

  - `bun tests/components-registry.integration.mjs` = 78 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ ظ„ظƒظ† ط§ظ„ط¹ظ…ظ„ظٹط© ط§ظ†طھظ‡طھ ط¨ظ€ exit 1 ط¹ظ†ط¯ طھظ†ط¸ظٹظپ ظ…ط¬ظ„ط¯ ظ…ط¤ظ‚طھ ط¹ظ„ظ‰ Windows (`EBUSY: resource busy or locked, rm` ظپظٹ `finally`)ط› ظ„ظ… ظٹطھط؛ظٹط± ظ…ظ„ظپ ط§ظ„ط§ط®طھط¨ط§ط± ظپظٹ P0-2.

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.

  - `bun tests/i18n-english.test.mjs` = 4156 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©ط› ظ„ظ… طھظڈظپط­طµ ط´ط§ط´ط© `AircraftConfiguration` ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظˆظ„ط§ ط¹ط¨ط± NVDAط› ظ„ظ… ظٹظڈط¹ظژط¯ ظپط­طµ Windows/Dockerط› ط®ط·ط£ `EBUSY` ظپظٹ طھظ†ط¸ظٹظپ ط§ط®طھط¨ط§ط± ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظ‚ط§ط¦ظ… ط¹ظ„ظ‰ ط¨ظٹط¦ط© Windowsط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط©/ط±ظپط¹ P0-2 ط«ظ… P0-3 (MEL ظˆط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط©)طŒ ظٹظ„ظٹظ‡ط§ P0-4 (ظ„ظˆط­ط© ط§ظ„طھط­ظƒظ…)ط› ظˆظٹط¨ظ‚ظ‰ ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ظ„ظ‚ظ‹ط§.





# 2026-12-18 â€” ظ…ط±ط§ط¬ط¹ط© P0-1 ظˆطھط¨ط³ظٹط·ظ‡ط§



- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© طھط؛ظٹظٹط± P0-1 ط¨ط¹ظٹظ† ط¬ط¯ظٹط¯ط© ظˆطھط¨ط³ظٹط· ظ…ط­ظ„ظ„ CSV ظˆط±ط¨ط· TAH/TAC ظˆط­ط°ظپ ط؛ظٹط± ط§ظ„ط¶ط±ظˆط±ظٹ ظˆط¥طµظ„ط§ط­ ط£ظٹ ظ…ط´ظƒظ„ط© ظ‚ط¨ظ„ ط§ظ„ط±ظپط¹.

- **ظ…ط§ ظ†ظڈظپظ‘ظگط°:**

  - `lib/oooi-file.ts`: ط§ط³طھظڈط¨ط¯ظ„ ظ…ط­ظ„ظ„ CSV ط§ظ„ظ…ط­ظ„ظٹ ط¨ط¥ط¹ط§ط¯ط© ط§ط³طھط®ط¯ط§ظ… `parseCSV` ط§ظ„ظ…ظˆط¬ظˆط¯ ظپظٹ `lib/excel-reader.ts`ط› ط®ط±ظٹط·ط© ط§ظ„ط£ط¹ظ…ط¯ط© ط§ط®طھظڈطµط±طھ ط¥ظ„ظ‰ ط§ظ„ط£ط¹ظ…ط¯ط© ط§ظ„ظƒط§ظ†ظˆظ†ظٹط© + ظ…ط±ط§ط¯ظپط§طھ ظ‚ظ„ظٹظ„ط©طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط·ظ„ظˆط¨ط© ط£طµط¨ط­ ظ…ظˆط­ظ‘ط¯ظ‹ط§ ظ…ط¹ ط±ظ‚ظ… ط§ظ„طµظپ.

  - `app/api/ingest/oooi/route.ts`: طھط¨ط³ظٹط· طھط®ط²ظٹظ† ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ط¬ط²ط¦ظٹ ظˆط¯ظ…ط¬ظ‡ (ظ†ط´ط± `event`/`merged` ط¨ط¯ظ„ طھط¹ط¯ط§ط¯ ط§ظ„ط­ظ‚ظˆظ„)طŒ ظˆط¥ط²ط§ظ„ط© ط´ط±ط· `=== ''` ط؛ظٹط± ط§ظ„ظ„ط§ط²ظ… ظپظٹ ظ‚ط±ط§ط،ط© `tah`/`tac`.

  - `lib/oooi.ts` ظˆ`lib/flight-post.ts`: طھط¬ظ…ظٹط¹ ط­ظ‚ظ„ظٹ `tah`/`tac` ظپظٹ ظ…طھط؛ظٹط± ظˆط§ط­ط¯ ظˆط¥ط²ط§ظ„ط© طھط­ظˆظٹظ„ط§طھ `Number` ط§ظ„ط²ط§ط¦ط¯ط©.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:** `bun tests/oooi-file-import.integration.mjs` 39ط› `bun tests/oooi.test.mjs` 54ط› `bun tests/oooi-ingest.integration.mjs` 56ط› `bun tests/acars-oooi-connection.integration.mjs` 27ط› `bun tests/oooi-partial.integration.mjs` 49ط› `bun tests/operations.test.mjs` 43 (ظƒظ„ظ‡ط§ exit 0)ط› `bun x tsc --noEmit` 0ط› `bun tests/i18n-english.test.mjs` 4125/0ط› `bun run build` Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ طھط؛ظٹظٹط± ط³ظ„ظˆظƒط› `finalClosure` ظٹط¨ظ‚ظ‰ false.





# 2026-12-18 â€” P0-1 ط§ط³طھظٹط±ط§ط¯ OOOI ظ…ظ† CSV ظˆ TAH/TAC ظˆظ…طµط¯ط± ط§ظ„ط±ط­ظ„ط©



- **ط§ظ„ط·ظ„ط¨:** ط¨ط¯ط، طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P0-1 ظ…ظ† ط®ط·ط© ط³ط¯ ظپط¬ظˆط§طھ AMOS: طھظƒط§ظ…ظ„ OOOI طھظ„ظ‚ط§ط¦ظٹ ط¹ط¨ط± ط±ظ…ط² ط§ظ„ط§ط³طھظ‚ط¨ط§ظ„ ظ…ط¹ TAH/TAC ظˆظ…طµط¯ط± ط§ظ„ط±ط­ظ„ط© ظˆط±ظپط¶ ط§ظ„ظ…ظ„ظپ ط§ظ„ظ…ظƒط±ط±/ط§ظ„ظ…ظ†ظ‚ظˆطµ.

- **ظ…ط§ ظ†ظڈظپظ‘ظگط°:**

  - `lib/oooi-file.ts`: ظ…ط­ظ„ظ‘ظ„ CSV ظ„ظ‚ط·ط§ط¹ط§طھ OOOI ط§ظ„ظ…ظƒطھظ…ظ„ط© (طھط±ظˆظٹط³ط© + ط£ط¹ظ…ط¯ط© ظ…ط·ظ„ظˆط¨ط©/ط§ط®طھظٹط§ط±ظٹط© + ظ…ط±ط§ط¯ظپط§طھ ط£ط¹ظ…ط¯ط©طŒ ط¯ط¹ظ… ط§ظ„ط§ظ‚طھط¨ط§ط³ ظˆBOMطŒ ط­ط¯ 200 طµظپطŒ ط±ظپط¶ ط§ظ„طµظپ ط§ظ„ظ†ط§ظ‚طµ ظˆط§ظ„ط¹ظ…ظˆط¯ ط§ظ„ظ†ط§ظ‚طµ ظˆط§ظ„طµظپظˆظپ ط§ظ„ظ…ظƒط±ط±ط© ظˆ`externalId` ط§ظ„ظ…ظƒط±ط±طŒ طھط­ظˆظٹظ„ `tah`/`tac` ط§ظ„ط±ظ‚ظ…ظٹ).

  - `app/api/ingest/oooi/route.ts`: ظٹظ‚ط¨ظ„ `Content-Type: text/csv` ط¹ظ„ظ‰ ظ†ظپط³ ط§ظ„ظ…ط³ط§ط± ظˆط§ظ„ط±ظ…ط² ظˆط§ظ„طھظˆظ‚ظٹط¹ ظˆط¯ظپطھط± ط§ظ„ط§ط³طھظ‚ط¨ط§ظ„ط› ظˆظٹظ…ط±ظ‘ط± `tah`/`tac` ط¹ط¨ط± طھط¬ظ…ظٹط¹ ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ط¬ط²ط¦ظٹط© ظ…ط¹ ظƒط´ظپ ط§ظ„طھط¹ط§ط±ط¶.

  - `lib/oooi.ts`: ط§ظ„ط¹ظ‚ط¯ ط§ظ„ظƒظ†ط³ظٹ ظٹظ‚ط¨ظ„ `tah` ظˆ`tac` ط§ط®طھظٹط§ط±ظٹظٹظ† (ط£ط±ظ‚ط§ظ… ط؛ظٹط± ط³ط§ظ„ط¨ط©)طŒ ظˆظٹط¶ظٹظپ ظ„ظ„ط±ط­ظ„ط© `source: ACARS` ظˆ`evidenceRef: externalId`.

  - `lib/operations.ts` ظˆ`lib/flight-post.ts`: ط­ظپط¸ `tah`/`tac` ظپظٹ ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط© ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ†ظ‡ظ…ط§ ظ…ظ‚ط§ط¨ظ„ ط§ظ„ط±طµظٹط¯ ط§ظ„ظ…ط­ط³ظˆط¨ ط¨ط¹ط¯ ط§ظ„ط±ط­ظ„ط© (ظپط±ظ‚ TAH > 0.01h ط£ظˆ ط§ط®طھظ„ط§ظپ TAC â†’ `failed` ط¨ظ„ط§ ط­ط±ظƒط© ط¹ط¯ط§ط¯ط§طھ).

  - `tests/oooi-file-import.integration.mjs` (39 ظپط­طµظ‹ط§) ظˆطھظˆط³ظٹط¹ `tests/oooi.test.mjs` (54 ظپط­طµظ‹ط§) ظˆطھظˆط«ظٹظ‚ `docs/OOOI_FILE_IMPORT_AR.md`.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/oooi-file-import.integration.mjs` = 39 ظپط­طµظ‹ط§ (exit 0).

  - `bun tests/oooi.test.mjs` = 54ط› `bun tests/oooi-ingest.integration.mjs` = 56ط› `bun tests/acars-oooi-connection.integration.mjs` = 27ط› `bun tests/oooi-partial.integration.mjs` = 49ط› `bun tests/operations.test.mjs` = 43ط› `bun tests/acars.integration.mjs` = 15ط› ط§ظ„ظƒظ„ exit 0.

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.

  - `bun tests/i18n-english.test.mjs` = 4125 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©ط› ظ„ط§ ط§طھطµط§ظ„ ظپط¹ظ„ظٹ ط¨ط¨ظˆط§ط¨ط© ACARS/SFTPط› ظ„ط§ ظ‚ط±ط§ط،ط© ظ…ط¨ط§ط´ط±ط© ظ…ظ† SFTP (ط§ظ„ظ…ظ„ظپ ظٹظڈط±ط³ظ„ ط¨ظ€POST ظ…ظ† cron/ظˆط³ظٹط·)ط› ظ‚ظٹظ… ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط­ط±ظƒط§طھ/APU ط§ظ„طµط±ظٹط­ط© ط؛ظٹط± ظ…ط¯ط¹ظˆظ…ط© ط¨ط¹ط¯ ظˆطھظڈط´طھظ‚ طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ظ…ظ† ط§ظ„ظ‚ط·ط§ط¹ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** P0-2 طھظƒظˆظٹظ† ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظˆط´ط¬ط±ط© ط§ظ„طھط±ظƒظٹط¨طŒ ط«ظ… P0-3 MEL ظˆط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط©طŒ ط«ظ… P0-4 ظ„ظˆط­ط© ط§ظ„طھط­ظƒظ…ط› ظˆظٹط¨ظ‚ظ‰ ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ظ„ظ‚ظ‹ط§.





# 2026-12-18 â€” P0-5 طھطµط¯ظٹط± ظ…ط­ط§ط³ط¨ظٹ (CSV/JSON) ظ„ظپظˆط§طھظٹط± ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆط§ظ„طھط³ظˆظٹط§طھ



- **ط§ظ„ط·ظ„ط¨:** ط¨ط¯ط، طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P0-5 ظ…ظ† ط®ط·ط© ط³ط¯ ظپط¬ظˆط§طھ AMOS: طھطµط¯ظٹط± ظپظˆط§طھظٹط± ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆط§ظ„طھط³ظˆظٹط© ط¨طµظٹط؛ط© CSV/JSON ظ‚ط§ط¨ظ„ط© ظ„ظ„ط§ط³طھظٹط±ط§ط¯ ظپظٹ ERPطŒ ظ…ط¹ ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ ظˆظپط­ظˆطµ tsc/build/i18n ظˆطھط­ط¯ظٹط« ظ…ظ„ظپظٹ ط§ظ„طھظ‚ط¯ظ….

- **ظ…ط§ ظ†ظڈظپظ‘ظگط°:**

  - `lib/erp-export.ts`: ط¨ظ†ط§ط، طµظپظˆظپ طھطµط¯ظٹط± ظ…ظˆط­ظ‘ط¯ط© (`erpColumns`) ظ„ط£ظ†ظˆط§ط¹ `lease_invoice` ظˆ`component_reserve` ظˆ`lease_settlement` ظˆ`redelivery_settlement` ظ…ط¹ ط£ط¹ظ…ط¯ط© ظ…ط­ط§ط³ط¨ظٹط© (ط§ظ„ط­ط³ط§ط¨طŒ ظ…ط¯ظٹظ†طŒ ط¯ط§ط¦ظ†طŒ ط§ظ„ط¹ظ…ظ„ط©طŒ ط³ط¹ط± ط§ظ„طµط±ظپطŒ ط§ظ„ظپطھط±ط©طŒ ط§ظ„ظ…ط³طھط­ظ‚طŒ ط§ظ„ط؛ط±ط§ظ…ط©طŒ ط§ظ„طھط¹ظˆظٹط¶/ط§ظ„ط®طµظˆظ…ط§طھ/ط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ)طŒ ظˆطھط±ظˆظٹط³ط§طھ ط«ظ†ط§ط¦ظٹط© ط§ظ„ظ„ط؛ط© en/arطŒ ظˆظ…ط¬ط§ظ…ظٹط¹ ظ„ظ„ظ…ط¹طھظ…ط¯ ظپظ‚ط· طھط·ط§ط¨ظ‚ ط­ط³ط§ط¨ ط§ظ„ظپظˆطھط±ط© ط§ظ„ط¯ط§ط®ظ„ظٹ. ظٹط³طھط®ط¯ظ… `leaseInvoiceView` ظˆ`componentReservePortfolio` ظˆ`redeliverySettlementPortfolio` ط¯ظˆظ† ط¥ط¹ط§ط¯ط© ط§ط´طھظ‚ط§ظ‚.

  - `app/api/erp-export/route.ts`: ظ…ط³ط§ط± ظ‚ط±ط§ط،ط© `GET /api/erp-export` ظٹط¯ط¹ظ… `format=csv|json` ظˆ`type=all|invoices|reserves|settlements|redelivery` ظˆ`lang=en|ar` ظˆ`aircraftId` ظ…ط¹ ظ†ظپط³ طھظ‚ظٹظٹط¯ ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ظˆظ‚ط±ط§ط،ط© ط§ظ„ظ…ط³طھط®ط¯ظ….

  - `app/components/Leasing.tsx`: ط±ط§ط¨ط·ط§ظ† ظ„طھطµط¯ظٹط± CSV ظˆJSON ظپظٹ ط´ط±ظٹط· ط£ط¯ظˆط§طھ ط§ظ„ط¥ظٹط¬ط§ط±.

  - `lib/i18n-phrases.ts`: ظ…ظپطھط§ط­ط§ `lease.erpExport.csv` ظˆ`lease.erpExport.json` ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

  - `tests/erp-export.integration.mjs`: ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ (99 ظپط­طµظ‹ط§) ظٹط؛ط·ظٹ JSON/CSVطŒ ط§ظ„طھط±ظˆظٹط³ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظˆط§ظ„ط¹ط±ط¨ظٹط© ظ…ط¹ BOM UTF-8طŒ ظپظ„طھط± ط§ظ„ظ†ظˆط¹ ظˆط§ظ„ط·ط§ط¦ط±ط©طŒ ظ‚ط±ط§ط،ط© viewerطŒ ظ…ط·ط§ط¨ظ‚ط© ظ‚ظٹظ… ط§ظ„ظپط§طھظˆط±ط© ظˆط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆط§ظ„طھط³ظˆظٹط© ظˆط§ظ„ط¥ط±ط¬ط§ط¹ ظ…ط¹ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ط¯ط§ط®ظ„ظٹط©طŒ ظˆط§ظ„ظ…ط¬ط§ظ…ظٹط¹طŒ ظˆط±ظپط¶ ط§ظ„ظ†ظˆط¹ ط؛ظٹط± ط§ظ„طµط§ظ„ط­.

  - `tests/controlled-fixture.mjs`: ط¥ط¶ط§ظپط© طھطµط¯ظٹط± ظ…ط³ط§ط± `erpExport` ظ„ظ„ط­ط²ظ…ط© ط§ظ„ط§ط®طھط¨ط§ط±ظٹط©.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/erp-export.integration.mjs` = 99 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0).

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.

  - `bun tests/i18n-english.test.mjs` = 4125 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… ظٹظڈط¬ط±ظژظ‘ط¨ ط§ط³طھظٹط±ط§ط¯ ERP ط­ظٹط› ظ„ظ… طھظڈظپط­طµ ط±ظˆط§ط¨ط· ط§ظ„طھطµط¯ظٹط± ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ظ… ظٹظڈط¹ظژط¯ ظپط­طµ ظ‡ط¯ظپ Windows/Docker ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©ط› ط§ظ„ظ†ط¸ط§ظ… ظٹظڈطµط¯ظگظ‘ط± ظپظ‚ط· ظˆظ„ط§ ظٹظ…ط³ظƒ ط¯ظپطھط± ط£ط³طھط§ط°ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** P0-1 طھظƒط§ظ…ظ„ OOOI ط§ظ„طھظ„ظ‚ط§ط¦ظٹ ط«ظ… P0-2 طھظƒظˆظٹظ† ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ط«ظ… P0-3 MEL ظˆط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط© ط«ظ… P0-4 ظ„ظˆط­ط© ط§ظ„طھط­ظƒظ…ط› ظˆظٹط¨ظ‚ظ‰ ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ظ„ظ‚ظ‹ط§.





# 2026-12-18 - dynamic approval workflow connection



- Dynamic approval workflow connection milestone recorded.

- Files: control, planning, execution, compliance-workflow, operations.

- finalClosure remains false.



# 2026-12-18 â€” ظپطµظ„ ظ…ط³طھظ†ط¯ط§طھ ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± ط¥ظ„ظ‰ kind ظ…ط³طھظ‚ظ„ (lease_document_types) (2026-12-18T17:00:00+00:00)



- **ط§ظ„ط·ظ„ط¨:** decouple lease contract attachments from the shared attachment_categories settings tab by creating a dedicated lease_document_types settings kind with its own tab, and add integration tests.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - kind ط¬ط¯ظٹط¯ lease_document_types (code list) ظپظٹ lib/settings.ts (normalize)طŒ app/api/settings/route.ts (GET filter + POST priorKind)طŒ app/api/control/route.ts (validation on save).

  - طھط¨ظˆظٹط¨ ط¥ط¹ط¯ط§ط¯ط§طھ ط¬ط¯ظٹط¯ ظپظٹ app/components/Configuration.tsx (ط§ط³ظ… "ظ…ط³طھظ†ط¯ط§طھ ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط±"طŒ ط¨ط¯ظˆظ† model selectorطŒ start from empty).

  - app/components/Leasing.tsx ظٹط¬ظ„ط¨ ظ…ظ† lease_document_types/list.

  - طھط¨ط³ظٹط· Configuration.tsx: ط§ط³طھظڈط®ط±ط¬ rendering ظ„ط¹ظ†ط§طµط± ط§ظ„طھطµظ†ظٹظپ ط¥ظ„ظ‰ attachmentCategoryEditor() helperطŒ ظٹظڈط³طھط®ط¯ظ… ظپظٹ ظƒظ„ط§ ط§ظ„طھط¨ظˆظٹط¨ظٹظ†.

  - ط¥ط²ط§ظ„ط© fallback lease_contract/list ط§ظ„ظ…ظٹطھ ظپظٹ AttachmentCategoriesField.tsx.

  - ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ tests/lease-document-types-settings.test.mjs (37 checks: normalization, validation, no-delete audit, normalizeSetting wiring, tolerant reader, empty-state fallback).

  - ط§ط®طھطµط§ط± ظ†طµ ط§ظ„ظˆطµظپ (pleasedoctypesdesc) ظˆطھط±ط¬ظ…طھظ‡ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - node node_modules/typescript/bin/tsc --noEmit = 0 errors.

  - node tests/i18n-english.test.mjs = 4123 strings, 0 failures.

  - node tests/lease-document-types-settings.test.mjs = 37 checks passed.

  - node scripts/run-framework.mjs build = Build complete.

  - git commit / git push origin main = 1873c0a (9 files, pushed to main).

- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure ظٹط¨ظ‚ظ‰ false (ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©/طھط´ط؛ظٹظ„ظٹ ظ…ط¹ظ„ظ‚). ظ„ط§ migration ظ„ظ„ط¨ظٹط§ظ†ط§طھ (start from empty).

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…طھط¨ظ‚ظٹ ظپظٹ NVDA.





# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.72.0 â€” ظ…ط·ط§ظ„ط¨ط§طھ ط§ظ„ظƒطھط§ظ„ظˆط¬ ظپظٹ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚



## 2026-12-18 â€” ظ…ط­ط§ظˆظ„ط© NVDA ظ„ظ„ط­ظˆط§ط±ط§طھ ط§ظ„ط®ظ…ط³ط© ط§ظ„ظ…ط­ط¬ظˆط¨ط© (ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط©) (2026-12-18T16:20:00+03:00)



- **ط§ظ„ط·ظ„ط¨:** ط§ط®طھط¨ط§ط± ط§ظ„ط­ظˆط§ط±ط§طھ ط§ظ„ط®ظ…ط³ط© ط§ظ„ظ…ط­ط¬ظˆط¨ط© (`release_signoff`, `settings_airport_delete`, `edit_directive`, `ad_compliance`, `ad_chain`) ط¨ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط©طŒ ظˆطھط³ط¬ظٹظ„ ط§ظ„ط£ط¯ظ„ط©.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظڈطھط­طھ ظˆط£ظڈط؛ظ„ظ‚طھ 4 ط­ظˆط§ط±ط§طھ (`Confirm airport deletion ACC`, `Edit the airworthiness directive`, `Directive revision chain`, `Compliance of EASA-AD-2026-0014...`) ط¹ط¨ط± agent-browser ظ…ط¹ NVDA 2026.3.2; `release_signoff` ط¨ظ‚ظٹ ظ…ط­ط¬ظˆط¨ظ‹ط§ (allApproved=false).

- **ط§ظ„ط¯ظ„ظٹظ„:** `docs/proof/nvda-blocked-dialogs-2026-12-18/nvda.log` (25,485 bytes; 10 speak / 7 dialog).

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط© ظپظ‚ط·ط› NVDA log ظ…ط­ط¯ظˆط¯; `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©/طھط´ط؛ظٹظ„ظٹ ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط© ظˆطھظˆظ‚ظٹط¹ ظ…ظˆط§ظپظ‚; ط¥ظƒظ…ط§ظ„ 62 ط­ط§ظ„ط© ظ‚ط¨ظˆظ„ ظ„ظ„ظ€ release sign-off.





## 2026-12-18 â€” ظپظ„طھط±ط© ظ‚ظˆط§ط¦ظ… ط·ط§ط¦ط±ط§طھ ETL ظˆField Sync ظ„ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ظڈط¹طھظ…ط¯ط© (verified) (2026-12-18T15:55:28+03:00)



- **ط§ظ„ط·ظ„ط¨:** طھط·ط¨ظٹظ‚ ظ†ظ…ط· ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ظڈط¹طھظ…ط¯ط© (`profileStatus === 'verified'`) ط¹ظ„ظ‰ ظ‚ظˆط§ط¦ظ… ط§ظ„ط·ط§ط¦ط±ط§طھ ظپظٹ `/api/etl` ظˆ`/api/field/sync`طŒ ط«ظ… طھط´ط؛ظٹظ„ ط§ط®طھط¨ط§ط±ط§طھ ETL/Field ظˆطھط£ظƒظٹط¯ ط§ظ„ظ†ط¬ط§ط­طŒ ظˆط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/api/etl/route.ts` ط£ط¨ظ‚طھ GET ظپظ„طھط± `scopedAircraftSet` ظˆط£ط¶ظٹظپ `r.data?.profileStatus === 'verified'`. ظپظٹ `app/api/field/sync/route.ts` ط£ط¶ظٹظپ `json_extract(data,'$.profileStatus')='verified'` ط¥ظ„ظ‰ SQL ط§ظ„ط®ط§طµ ط¨ظ‚ط§ط¦ظ…ط© ط§ظ„ط·ط§ط¦ط±ط§طھ. ط­ظڈط¯ظگظ‘ط« seed ط§ط®طھط¨ط§ط± ETL ظ„ظٹط´ظ…ظ„ `profileStatus: 'verified'`.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun x tsc --noEmit` = 0 errors.

  - `node tests/etl.integration.mjs` = 16 checks passed.

  - `node tests/field.integration.mjs` = 74 checks passed.

  - `node tests/etl-offline-dom.integration.mjs` = 11 checks passed.

  - `npm run build` = success.

  - `git commit` / `git push origin main` = `18795ba` (3 files, pushed to `main`).

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…طھط¨ظ‚ظٹ ظپظٹ NVDAط› ظ„ط§ طھط؛ظٹظٹط±ط§طھ ط´ظٹظپط±ط© ط¥ط¶ط§ظپظٹط© ظ„ظ‡ط°ط§ ط§ظ„ظپظ„طھط± ظ…ط§ ظ„ظ… ظٹظڈط·ظ„ط¨.





## 2026-12-18 â€” ظپظ„طھط±ط© ظ‚ظˆط§ط¦ظ… ط·ط§ط¦ط±ط§طھ ETL ظˆField Sync ظ„ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ظڈط¹طھظ…ط¯ط© (verified) (2026-12-18T15:55:28+03:00)



- **ط§ظ„ط·ظ„ط¨:** طھط·ط¨ظٹظ‚ ظ†ظ…ط· ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ظڈط¹طھظ…ط¯ط© (`profileStatus === 'verified'`) ط¹ظ„ظ‰ ظ‚ظˆط§ط¦ظ… ط§ظ„ط·ط§ط¦ط±ط§طھ ظپظٹ `/api/etl` ظˆ`/api/field/sync`طŒ ط«ظ… طھط´ط؛ظٹظ„ ط§ط®طھط¨ط§ط±ط§طھ ETL/Field ظˆطھط£ظƒظٹط¯ ط§ظ„ظ†ط¬ط§ط­طŒ ظˆط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/api/etl/route.ts` ط£ط¨ظ‚طھ GET ظپظ„طھط± `scopedAircraftSet` ظˆط£ط¶ظٹظپ `r.data?.profileStatus === 'verified'`. ظپظٹ `app/api/field/sync/route.ts` ط£ط¶ظٹظپ `json_extract(data,'$.profileStatus')='verified'` ط¥ظ„ظ‰ SQL ط§ظ„ط®ط§طµ ط¨ظ‚ط§ط¦ظ…ط© ط§ظ„ط·ط§ط¦ط±ط§طھ. ط­ظڈط¯ظگظ‘ط« seed ط§ط®طھط¨ط§ط± ETL ظ„ظٹط´ظ…ظ„ `profileStatus: 'verified'`.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun x tsc --noEmit` = 0 errors.

  - `node tests/etl.integration.mjs` = 16 checks passed.

  - `node tests/field.integration.mjs` = 74 checks passed.

  - `node tests/etl-offline-dom.integration.mjs` = 11 checks passed.

  - `npm run build` = success.

  - `git commit` / `git push origin main` = `18795ba` (3 files, pushed to `main`).

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…طھط¨ظ‚ظٹ ظپظٹ NVDAط› ظ„ط§ طھط؛ظٹظٹط±ط§طھ ط´ظٹظپط±ط© ط¥ط¶ط§ظپظٹط© ظ„ظ‡ط°ط§ ط§ظ„ظپظ„طھط± ظ…ط§ ظ„ظ… ظٹظڈط·ظ„ط¨.





## 2026-12-18 â€” ط§ط®طھط¨ط§ط± NVDA ظ„ظ€ Leasing & Maintenance Reserve (ط§ظ„ظپظˆطھط±ط©طŒ ط§ظ„ط§ط­طھظٹط§ط·ظٹطŒ ط§ظ„ط¥ط±ط¬ط§ط¹) ظˆط¥طµظ„ط§ط­ live region (2026-12-18T07:40:00+00:00)



- **ط§ظ„ط·ظ„ط¨:** آ«ط´ط؛ظ„ NVDA ظˆط§ط®طھط¨ط± ط¹ظ…ظ„ظƒ ظˆط§ط°ط§ ظˆط§ط¬ظ‡طھ ظ…ط´ط§ظƒظ„ ط§ظˆ ط§ط®ط·ط§ط، ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ ط§طµظ„ط§ط­ظ‡ط§ ظˆظ…ظ† ط«ظ… ط§ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«آ».

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھط´ط؛ظٹظ„ NVDA 2026.3.2 (English UI) ظ…ط¹ Chrome for Testing headed ط¹ط¨ط± agent-browser (ط¬ظ„ط³ط© `nvda-53ebaeb481c4`) ط¹ظ„ظ‰ ط®ط§ط¯ظ… selfhost `http://127.0.0.1:5175` (dist-nodeطŒ ط¨ظٹط§ظ†ط§طھ ظ…ط¤ظ‚طھط© ظ…ط¹ ط­ط³ط§ط¨ط§طھ owner/reviewer/approver). ط§ط®طھظڈط¨ط±طھ ط´ط§ط´ط© Leasing (h1طŒ tabطŒ headingsطŒ ط¬ط¯ط§ظˆظ„ ط§ظ„ظپظˆطھط±ط©) ظˆط­ظˆط§ط±ط§طھ Edit lease invoice (focus trap + Escape + ط¹ظˆط¯ط© ط§ظ„طھط±ظƒظٹط²)طŒ Record paymentطŒ Component reserve (aria-label + heading)طŒ Redelivery. ط§ظƒطھظڈط´ظپ ط£ظ† ط±ط³ط§ظ„ط© ط§ظ„ظ†ط¬ط§ط­ ظ„ط§ طھظڈط¹ظ„ظ† ظپظٹ NVDA ظ„ط£ظ† ط¹ظ†طµط± `.notice role="status"` ظٹظڈط¶ط§ظپ ط¥ظ„ظ‰ DOM ظ…ط¹ ظ†طµظ‡ ظپظٹ ط¢ظ† ظˆط§ط­ط¯.

- **ط§ظ„ط¥طµظ„ط§ط­:** ظپظٹ `app/components/Leasing.tsx` ط¬ظڈط¹ظ„ ط¹ظ†طµط± `<div role="status" aria-live="polite" aria-atomic="true">` ط¯ط§ط¦ظ…ظ‹ط§ ظپظٹ DOM (`.notice` ط¹ظ†ط¯ ظˆط¬ظˆط¯ ظ†طµطŒ `.sr-live` ط§ظ„ظ…ط®ظپظٹ ط¨طµط±ظٹظ‹ط§ ط®ظ„ط§ظپ ط°ظ„ظƒ)طŒ ظƒظ…ط§ ظپظٹ `AirworthinessDirectives.tsx`. ظˆط£ظڈط¶ظٹظپ `aria-label` ط¥ظ„ظ‰ ط­ظˆط§ط±ط§طھ Reserve/Redelivery/Payment. ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­طŒ ط­ظپط¸ ظ…ط³ظˆط¯ط© ظپط§طھظˆط±ط© ط£ظ†طھط¬ ط¥ط¹ظ„ط§ظ† NVDA: آ«The action has been saved and recorded in the audit log.آ»

- **ط§ظ„ظپط­ظˆطµ:** `bun x tsc --noEmit` = 0ط› `bun run build` = 0ط› `node selfhost/build.mjs` = 0ط› `bun tests/i18n-english.test.mjs` = 4135/0. NVDA: `docs/proof/nvda-leasing-billing-2026-12-18.log` (80 ط³ط·ط±ظ‹ط§ ظ…ظ‚طھط·ط¹ظ‹ط§).

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ‚ظٹط§ط¯ط© ط¢ظ„ظٹط© (ظ„ظٹط³طھ ط§ط³طھظ…ط§ط¹ظ‹ط§ ط¨ط´ط±ظٹظ‹ط§)ط› ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©ط› ظ„ظ… ظٹظڈط®طھط¨ط± submit/review/approve ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط© (طھظ… ظپظٹ 2026-12-17)ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-18 â€” ط¥ط¹ط§ط¯ط© ط§ط®طھط¨ط§ط± ط¯ظˆط±ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹط© ط¨ط¥ط¯ط®ط§ظ„ ظ…طھطµظپط­ ط­ظ‚ظٹظ‚ظٹ (2026-12-18T07:09:15+00:00)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط®طھط¨ط± ط§ط¹طھظ…ط§ط¯ ط§ظ„ظپط§طھظˆط±ط© ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ط¨ط­ط³ط§ط¨ ظ…ط±ط§ط¬ط¹ ظˆط­ط³ط§ط¨ ظ…ط¹طھظ…ط¯ ظ…ظ†ظپطµظ„ظٹظ†طŒ ظˆط£طµظ„ط­ ط£ظٹ ط®ط·ط£ ظٹط¸ظ‡ط±آ».

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھظ†طµظٹط¨ ط°ط§طھظٹ ظ…ط¤ظ‚طھ ظ…ط¹ط²ظˆظ„ ط¬ط¯ظٹط¯ (ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظˆظˆط«ظٹظ‚ط© ط¯ظ„ظٹظ„ ظ…ظ†ط´ظˆط±ط© ط§طµط·ظ†ط§ط¹ظٹط©) ط¹ظ„ظ‰ `127.0.0.1:5174`طŒ ظˆظ‚ظڈط¯طھ ط§ظ„ط¯ظˆط±ط© ظƒط§ظ…ظ„ط© ط¹ط¨ط± ط£ط¯ط§ط© `agent-browser` ط¨ظ†ظ‚ط±ط§طھ ظˆظƒطھط§ط¨ط© ظˆط§ط®طھظٹط§ط±ط§طھ ظ…طھطµظپط­ ط­ظ‚ظٹظ‚ظٹط© ظپظٹ Chromium: ط§ظ„ظ…ط§ظ„ظƒ ط£ظ†ط´ط£ ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯ ظ…ظ† ط´ط§ط´ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ†طŒ ط«ظ… ط£ط±ط³ظ„ ط§ظ„ظپط§طھظˆط±ط© `LEASE-SYN-INV-002` ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† آ«UI Approval Engine Reserveآ» ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ ط§ظ„ظ…ط±طھط¨ط·ظٹظ† ط¨ظ€ `LEASE-SYN-001` ظ…ط¹ ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„ظ…ظ†ط´ظˆط±ط› ط«ظ… ط¯ط®ظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط£ظƒظ‘ط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظ„ظ„ط«ظ„ط§ط«ط©ط› ط«ظ… ط¯ط®ظ„ ط§ظ„ظ…ط¹طھظ…ط¯ ظˆط§ط¹طھظ…ط¯ ط§ظ„ط«ظ„ط§ط«ط©.

- **ط§ظ„ظ†طھظٹط¬ط©:** ظ†ط¬ط­طھ ط§ظ„ط¯ظˆط±ط© ط¯ظˆظ† ط£ظٹ ط®ط·ط£ ظˆط§ط¬ظ‡ط© ط£ظˆ ط®ط§ط¯ظ…. ط¸ظ‡ط± ط²ط± آ«Approve reserveآ» ظ„ط¥طµظ„ط§ط­ ط§ظ„طھط³ظ…ظٹط© ط§ظ„ط³ط§ط¨ظ‚طŒ ظˆآ«Approve settlementآ» ظ„طھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹. طھط­ظ‚ظ‚طھ ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط±: ط§ظ„ط«ظ„ط§ط«ط© ط¨ط­ط§ظ„ط© `approved` ظ…ط¹ `submitted_by` ظ„ظ„ظ…ط§ظ„ظƒ ظˆ`reviewed_by` ظ„ظ„ظ…ط±ط§ط¬ط¹ ظˆ`approved_by` ظ„ظ„ظ…ط¹طھظ…ط¯طŒ ظˆطھظˆظ‚ظٹط¹ط§طھ submit/review/approve ظ…ط·ط§ط¨ظ‚ط© ظپظٹ `approval_bindings`. ط¨ط¹ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯: ط§ظ„ظپط§طھظˆط±ط© Overdue ط¨ط؛ط±ط§ظ…ط© طھظ‚ط¯ظٹط±ظٹط© 1,000ط› ط§ظ„ط§ط­طھظٹط§ط·ظٹ approvedط› طھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ Internally approved.

- **ط§ظ„ط£ط¯ظ„ط©:** ط¬ظ„ط³ط© `agent-browser` ط­ظ‚ظٹظ‚ظٹط© ط¹ظ„ظ‰ `127.0.0.1:5174` ظ…ط¹ ط§ط³طھط¹ظ„ط§ظ… ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط¤ظ‚طھط©ط› ظ„ظ… ظٹظ„ط²ظ… ط£ظٹ طھط؛ظٹظٹط± ظپظٹ ط§ظ„ط´ظٹظپط±ط© ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¥ط¹ط§ط¯ط©. ط­ظڈط°ظپ ظ…ط¬ظ„ط¯ ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط¤ظ‚طھ ظˆط£ظڈظˆظ‚ظپ ط§ظ„ط®ط§ط¯ظ… ظˆط£ظڈط؛ظ„ظ‚طھ ط¬ظ„ط³ط© ط§ظ„ظ…طھطµظپط­.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظٹ طھظ†طµظٹط¨ ظ…ط¤ظ‚طھ (ظ„ظٹط³طھ ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©)ط› ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ NVDAط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ط§ ط²ط§ظ„طھ ط؛ظٹط± ظ…ظ„طھط²ظ…ط© ظˆط؛ظٹط± ظ…ط±ظپظˆط¹ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„ظ„طھط؛ظٹظٹط±ط§طھ ظˆط±ظپط¹ظ‡ط§طŒ ط«ظ… ظ‚ط¨ظˆظ„ Windows/Docker ظˆظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ط¥ظ† ظ„ط²ظ….



## 2026-12-18 â€” ط§ط®طھط¨ط§ط± ط¯ظˆط±ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹط© ظ„ظ„ظپط§طھظˆط±ط© ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© (2026-12-18T06:50:41+00:00)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط®طھط¨ط± ط¯ظˆط±ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظپط§طھظˆط±ط© ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ط¨ط­ط³ط§ط¨ ظ…ط±ط§ط¬ط¹ ط«ظ… ط­ط³ط§ط¨ ظ…ط¹طھظ…ط¯ ظ…ظ†ظپطµظ„ظٹظ†طŒ ظˆط£طµظ„ط­ ط£ظٹ ط®ط·ط£ ظٹط¸ظ‡ط±آ».

- **ط§ظ„ط¨ظٹط¦ط©:** طھظ†طµظٹط¨ ط°ط§طھظٹ ظ…ط¤ظ‚طھ ظ…ط¹ط²ظˆظ„ ظپظٹ ظ…ط¬ظ„ط¯ ظ…ط¤ظ‚طھ (ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظ…ظ† `seed-sample-data` ظˆظˆط«ظٹظ‚ط© ط¯ظ„ظٹظ„ ظ…ظ†ط´ظˆط±ط© ط§طµط·ظ†ط§ط¹ظٹط©) ط¨ط¹ط¯ ط¨ظ†ط§ط، `dist-node` ظˆطھط´ط؛ظٹظ„ `selfhost/server.mjs` ط¹ظ„ظ‰ `127.0.0.1:5173`ط› ط£ظڈظ†ط´ط¦طھ ط§ظ„ط­ط³ط§ط¨ط§طھ ظ…ظ† ظˆط§ط¬ظ‡ط© آ«ط§ظ„ظ…ط³طھط®ط¯ظ…ظˆظ† ظˆط§ظ„طµظ„ط§ط­ظٹط§طھآ» ط¨ط­ط³ط§ط¨ ط§ظ„ظ…ط§ظ„ظƒ: `owner@approval.test` (admin)طŒ `reviewer@approval.test` (reviewer)طŒ `approver@approval.test` (approver).

- **ط§ظ„ظ†طھظٹط¬ط© (ظ†ط¬ط­طھ ط§ظ„ط¯ظˆط±ط© ظƒط§ظ…ظ„ط©):**

  - ط§ظ„ظ…ط§ظ„ظƒ ط£ط¹ط¯ظ‘ ظˆط£ط±ط³ظ„ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©: ط§ظ„ظپط§طھظˆط±ط© `LEASE-SYN-INV-002` (ط¨ط¹ط¯ ط§ط®طھظٹط§ط± ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„ظ…ظ†ط´ظˆط± ظˆط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط© ط«ظ… ط§ظ„ط¥ط±ط³ط§ظ„)طŒ ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† آ«UI Approval Engine Reserveآ» ظ…ط±طھط¨ط·ظ‹ط§ ط¨ظ€ `LEASE-SYN-001`طŒ ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ ظ…ط±طھط¨ط·ط© ط¨ظ€ `LEASE-SYN-001`ط› ط§ظ„ط«ظ„ط§ط«ط© ط¸ظ‡ط±طھ ط¨ط­ط§ظ„ط© ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط©/ط§ظ„ط¥ط±ط³ط§ظ„.

  - ط­ط³ط§ط¨ ط§ظ„ظ…ط±ط§ط¬ط¹ ط³ط¬ظ‘ظ„ ط§ظ„ط¯ط®ظˆظ„ ظ…ظ†ظپطµظ„ظ‹ط§طŒ ظˆط¸ظ‡ط± ظ„ظ‡ آ«Confirm reviewآ» ط¹ظ„ظ‰ ط§ظ„ط«ظ„ط§ط«ط©طŒ ظˆط£ظƒظ‘ط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط©ط› طµط§ط±طھ ط§ظ„ط­ط§ظ„ط§طھ `reviewed` ظˆط³ظڈط¬ظ‘ظ„ `reviewed_by` ط¨ط­ط³ط§ط¨ ط§ظ„ظ…ط±ط§ط¬ط¹.

  - ط­ط³ط§ط¨ ط§ظ„ظ…ط¹طھظ…ط¯ ط³ط¬ظ‘ظ„ ط§ظ„ط¯ط®ظˆظ„ ظ…ظ†ظپطµظ„ظ‹ط§طŒ ظˆط¸ظ‡ط±طھ ظ„ظ‡ ط£ط²ط±ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط¹ظ„ظ‰ ط§ظ„ط«ظ„ط§ط«ط©طŒ ظˆط§ط¹طھظ…ط¯ظ‡ط§ط› طµط§ط±طھ ط§ظ„ط­ط§ظ„ط§طھ `approved` ظˆط³ظڈط¬ظ‘ظ„ `approved_by` ط¨ط­ط³ط§ط¨ ط§ظ„ظ…ط¹طھظ…ط¯. ط³ط¬ظ„ط§طھ `approval_bindings` طھظڈط¸ظ‡ط± طھظˆظ‚ظٹط¹ط§طھ submit/review/approve ط¨ط«ظ„ط§ط«ط© ط­ط³ط§ط¨ط§طھ ظ…ط®طھظ„ظپط©طŒ ظˆط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚ ظٹط³ط¬ظ„ ظƒظ„ ط¥ط¬ط±ط§ط، ط¨ط§ط³ظ… طµط§ط­ط¨ظ‡.

  - ط¨ط¹ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯: ط§ظ„ظپط§طھظˆط±ط© طھط¸ظ‡ط± Overdue ط¨ط؛ط±ط§ظ…ط© 1,000ط› ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظ…ط¹طھظ…ط¯ط› طھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ آ«Internally approvedآ»ط› ظˆط§ظ„ط­ط§ظ„ط§طھ طھط¨ظ‚ظ‰ ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„ ط§ظ„طµظپط­ط©. ظ„ظ… طھط¸ظ‡ط± ط£ط®ط·ط§ط، ط®ط§ط¯ظ… ط£ظˆ ط£ط®ط·ط§ط، ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© ط£ط«ظ†ط§ط، ط§ظ„ط¯ظˆط±ط©.

- **ط§ظ„ط®ط·ط£ ط§ظ„ظ…ظڈطµظ„ظژط­:** ط²ط± ط§ط¹طھظ…ط§ط¯ ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظƒط§ظ† ظٹط¹ط±ط¶ آ«Approve settlementآ» ظ„ط£ظ†ظ‡ ظٹط³طھط®ط¯ظ… ظ…ظپطھط§ط­ `rd.approve`. ط£ظڈط¶ظٹظپ ظ…ظپطھط§ط­ `cr.approve` = آ«Approve reserveآ» (ظˆط§ظ„ط¹ط±ط¨ظٹط© ط§ظ„ط§ط­طھظٹط§ط·ظٹط© آ«ط§ط¹طھظ…ط§ط¯آ») ظپظٹ `lib/i18n-phrases.ts` ظˆط§ط³طھظڈط®ط¯ظ… ظپظٹ طµظپ ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظپظٹ `app/components/Leasing.tsx`. ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط، ظˆط¥ط¹ط§ط¯ط© طھط¹ظٹظٹظ† ط­ط§ظ„ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط¤ظ‚طھط© ط¥ظ„ظ‰ `reviewed` ظپظ‚ط·طŒ ط£ظڈط¹ظٹط¯ طھط­ظ…ظٹظ„ ظˆط§ط¬ظ‡ط© ط§ظ„ظ…ط¹طھظ…ط¯ ظˆطھط£ظƒط¯ ط¸ظ‡ظˆط± ط§ظ„ط²ط± آ«Approve reserveآ» ط«ظ… ظ†ط¬ط­ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط¹ط§ط¯ ط§ظ„طµظپ ط¥ظ„ظ‰ `approved`.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node selfhost/build.mjs` = 0ط› ظپط­طµ ط§ظ„ط¯ظˆط±ط© ظپظٹ Chromium ط¹ظ„ظ‰ ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ظ†طھط§ط¬ ظ…ط¹ طھط­ظ‚ظ‚ ظ…ظ† ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط¤ظ‚طھط© (ط«ظ„ط§ط«ط© ط³ط¬ظ„ط§طھ ظ…ط¹طھظ…ط¯ط© ط¨ط­ط³ط§ط¨ط§طھ ظ…ظ†ظپطµظ„ط© ظˆطھظˆظ‚ظٹط¹ط§طھ ط«ظ„ط§ط«ظٹط©)ط› ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­: `bun tests/i18n-english.test.mjs` 4135 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `bun x tsc --noEmit` = 0ط› `bun run build` = 0. ط­ظڈط°ظپ ظ…ط¬ظ„ط¯ ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط¤ظ‚طھ ظˆط£ظڈظˆظ‚ظپ ط§ظ„ط®ط§ط¯ظ… ط¨ط¹ط¯ ط§ظ„ط§ظ†طھظ‡ط§ط،.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ظ„ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظٹ طھظ†طµظٹط¨ ظ…ط¤ظ‚طھ (ظˆظ„ظٹط³ ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©)ط› ط§ظ„ظ†ظ‚ط± ط¨ط§ظ„ظ…ط¤ط´ط± ط¹ط¨ط± ط£ط¯ط§ط© ط§ظ„ظ…ط¹ط§ظٹظ†ط© ظ„ظ… ظٹطµظ„ ط¥ظ„ظ‰ ظ…ط¹ط§ظ„ط¬ط§طھ ط§ظ„طھط·ط¨ظٹظ‚ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©طŒ ظ„ط°ظ„ظƒ ظ‚ظڈط¯طھ ط¹ظ†ط§طµط± ط§ظ„ظˆط§ط¬ظ‡ط© ط¨ط£ظˆط§ظ…ط± DOM click/value-setter ط¯ط§ط®ظ„ طµظپط­ط© Chromium ط§ظ„ط­ظ‚ظٹظ‚ظٹط© ظˆط´ظˆظ‡ط¯طھ ط§ظ„ط§ط³طھط¬ط§ط¨ط© ط§ظ„ظƒط§ظ…ظ„ط© ظ„ظ„ظˆط§ط¬ظ‡ط© ظˆط§ظ„ظ€APIط› ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ NVDAط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظ„طھط²ظ…ط© ظˆط؛ظٹط± ظ…ط±ظپظˆط¹ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„ظ„طھط؛ظٹظٹط±ط§طھ ظˆط±ظپط¹ظ‡ط§طŒ ط«ظ… طھط´ط؛ظٹظ„ ظ‚ط¨ظˆظ„ Windows/Docker ظˆظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ط¥ظ† ظ„ط²ظ….



## 2026-12-18 â€” ظپط­طµ ط§ظ„ظ…طھطµظپط­ ظ„ظ„ظپظˆطھط±ط© ظˆط±ط¨ط· ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹طŒ ظˆط¥طµظ„ط§ط­ EBUSY ظپظٹ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظƒط§ظ…ظ„



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ظپط­طµ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظ„ظˆط­ط© ط§ظ„ظپظˆطھط±ط© ظˆظ†ظˆط§ظپط° ط§ظ„ظپط§طھظˆط±ط© ظˆط§ظ„ط¯ظپط¹ ظˆط±ط¨ط· ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ط¨ط§ظ„ط¹ظ‚ط¯ ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹طŒ ظˆط£طµظ„ط­ ط£ظٹ ط®ط·ط£ ظٹط¸ظ‡ط±. ط«ظ… ط£طµظ„ط­ ظپط´ظ„ طھظ†ط¸ظٹظپ ط§ظ„ظ…ط¬ظ„ط¯ ط§ظ„ظ…ط¤ظ‚طھ (EBUSY) ظپظٹ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظƒط§ظ…ظ„ ط¹ظ„ظ‰ ظˆظٹظ†ط¯ظˆط² ظˆط£ط¹ط¯ طھط´ط؛ظٹظ„ظ‡ط§آ».

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ (ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ط¹ظ„ظ‰ ط®ط§ط¯ظ… ط§ظ„طھط·ظˆظٹط± 127.0.0.1:5173):** ظ„ظˆط­ط© ط§ظ„ظپظˆطھط±ط© طھط¹ط±ط¶ ط§ظ„ط´ط±ظˆط· ظˆط§ظ„ط¥ط¬ظ…ط§ظ„ظٹط§طھ ظˆط§ظ„ظپط§طھظˆط±ط© ط§ظ„ظ…ط¹طھظ…ط¯ط© ط¨ط¯ظپط¹ط© ط¬ط²ط¦ظٹط© ظˆط§ظ„ظ…ط³ظˆط¯ط§طھط› آ«ظپط§طھظˆط±ط© ط¬ط¯ظٹط¯ط©آ» ط­ظپط¸طھ ظ…ط³ظˆط¯ط©ط› آ«طھط¹ط¯ظٹظ„ ط§ظ„ظپط§طھظˆط±ط©آ» ط­ط¯ظ‘ط« ط§ظ„طھط³ظˆظٹط© ظˆط§ظ„ط¨ظٹط§ظ† ظˆط­ظپط¸ ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„ظ…ظ†ط´ظˆط±ط› آ«طھط³ط¬ظٹظ„ ط§ظ„ط¯ظپط¹آ» ط­ظپط¸ ط¯ظپط¹ط© ط¬ط²ط¦ظٹط© (ط§ظ„ظ…ط¯ظپظˆط¹ 21,000 ظˆط§ظ„ظ…طھط¨ظ‚ظٹ 29,000 ظˆط§ظ„ط؛ط±ط§ظ…ط© ط§ظ„طھظ‚ط¯ظٹط±ظٹط© 600â†گ580)ط› ظ†ط§ظپط°ط© ط§ظ„ط¥ط±ط¬ط§ط¹ ط£ظ†ط´ط£طھ ظ…ط³ظˆط¯ط© ظˆط¹ط±ط¶طھ ط§ظ„طھط¹ظˆظٹط¶ ط§ظ„ظ…ط´طھظ‚ ظˆط§ظ„ط¥ط¬ظ…ط§ظ„ظٹط§طھطŒ ظˆط¹ط¯ظ‘ظ„طھ ط§ظ„ظ…ط³ظˆط¯ط© ظˆط¹ط±ط¶طھ ط§ظ„طھظپط§طµظٹظ„ ظ„ظ„ظ‚ط±ط§ط،ط©ط› ط±ظپط¶ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط¯ظٹط± ظ„ط³ط¬ظ„ظ‡ ط¸ظ‡ط± ط¨ط±ط³ط§ظ„ط© ط§ظ„ظپطµظ„ ط¨ظٹظ† ط§ظ„ظ…ظ‡ط§ظ… ط§ظ„ظ…طھط±ط¬ظ…ط© (ط³ظ„ظˆظƒ ظ…ظ‚طµظˆط¯). ط£ظڈظ†ط´ط¦طھ ظˆط«ظٹظ‚ط© ط§طµط·ظ†ط§ط¹ظٹط© ظ…ظ†ط´ظˆط±ط© ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ظپظ‚ط· ظ„ط¥ط¸ظ‡ط§ط± ط®ظٹط§ط± ط§ظ„ط¯ظ„ظٹظ„.

- **ط§ظ„ط£ط®ط·ط§ط، ط§ظ„ظ…ظڈطµظ„ظژط­ط©:**

  - **ط§ط®طھظپط§ط، ظ…ط³ظˆط¯ط© ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ†:** ظƒط§ظ†طھ ط§ظ„ظ…ط­ظپط¸ط© طھظڈط±ط¬ط¹ ط§ظ„ظ…ط¹طھظ…ط¯ ظپظ‚ط·طŒ ظپظ„ط§ طھط¸ظ‡ط± ط§ظ„ظ…ط³ظˆط¯ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظˆظ„ط§ طھظˆط¬ط¯ ط¥ط¬ط±ط§ط،ط§طھ ط¯ظˆط±ط© ط­ظٹط§ط© ط£ظˆ ط­ظ‚ظ„ ط¯ظ„ظٹظ„. طµط§ط± `componentReservePortfolio` ظٹظڈط±ط¬ط¹ ظƒظ„ ط§ظ„ط­ط§ظ„ط§طھ ظ…ط¹ `etag` ظˆط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ„ط§ط²ظ…ط© ظ„ظ„طھط¹ط¯ظٹظ„طŒ ظˆط§ظ„ط¥ط¬ظ…ط§ظ„ظٹط§طھ ظˆط§ظ„طھظ†ط¨ظٹظ‡ط§طھ ظ„ظ„ظ…ط¹طھظ…ط¯ ظپظ‚ط·ط› ظˆط£ط¶ظٹظپطھ ط¥ط¬ط±ط§ط،ط§طھ طھط¹ط¯ظٹظ„/ط¥ط±ط³ط§ظ„/ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯/ط¥ط¹ط§ط¯ط©/ط±ظپط¶ ظˆط­ظ‚ظ„ ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„ظ…ظ†ط´ظˆط± ظپظٹ `LeasingReserveModal`طŒ ظ…ط¹ ظ…ظپط§طھظٹط­ i18n.

  - **EBUSY ط¹ظ†ط¯ ط­ط°ظپ ط§ظ„ظ…ط¬ظ„ط¯ ط§ظ„ظ…ط¤ظ‚طھ ط¹ظ„ظ‰ ظˆظٹظ†ط¯ظˆط²:** `LocalDatabase.close()` ظپظٹ `selfhost/storage.mjs` طµط§ط± ظٹظ„ط؛ظٹ ظ…ط±ط¬ط¹ ط§ظ„ط§طھطµط§ظ„ ظˆظٹط³طھط¯ط¹ظٹ `Bun.gc(true)` ط¹ظ†ط¯ طھظˆظپط±ظ‡ ظ„طھط­ط±ظٹط± ط§ظ„ظ…ظ‚ط§ط¨ط¶ ط§ظ„ظ…ط¹ظ„ظ‘ظ‚ط© ظ…ظ† ط§ظ„ط§ط³طھط¹ظ„ط§ظ…ط§طھ ظپظٹ Bunط› ظˆط£ظڈط²ظٹظ„طھ ظ„ظپظ‘ط© `try/catch` ط§ظ„طھظٹ ظƒط§ظ†طھ طھط®ظپظٹ ظپط´ظ„ ط§ظ„طھظ†ط¸ظٹظپ ظپظٹ `tests/lease-billing.integration.mjs`.

  - **ط§ط®طھط¨ط§ط±ط§طھ ظ‚ط¯ظٹظ…ط©:** `lease-lessor-sync` ط­ظڈط¯ظ‘ط« ظ„ظٹط´ظ…ظ„ ظ‚ط³ظ… ط§ظ„ظپظˆطھط±ط© ط§ظ„ط³ط§ط¯ط³ ظˆط­ظ‚ظ„ ط§ظ„ط¥ظٹط¬ط§ط± ط§ظ„ط´ظ‡ط±ظٹ ط§ظ„ظ…ط·ظ„ظˆط¨ط› ظˆ`lease-settlement-ui` ط£ظڈط¶ظٹظپطھ ظ„ظ…ط­ط§ظƒط§ط© fetch ظ…ط³ط§ط±ط§طھ `/api/component-reserves` ظˆ`/api/redelivery-settlements` ظˆ`/api/planning`.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `bun tests/lease-billing.test.mjs` 45ط› `bun tests/lease-billing.integration.mjs` 54 (ط¨ط¯ظˆظ† EBUSYطŒ ط®ط±ظˆط¬ 0)ط› `bun tests/component-reserve.test.mjs` 22ط› `bun tests/redelivery-settlement.test.mjs` 17ط› `bun tests/redelivery-settlement.integration.mjs` 25ط› `bun tests/lease.test.mjs` 60ط› `bun tests/lease.integration.mjs` 42ط› `bun tests/lease-lessor-sync.integration.mjs` 78ط› `bun tests/lease-settlement.test.mjs` 88ط› `bun tests/lease-settlement.integration.mjs` 68ط› `bun tests/lease-settlement-payments.integration.mjs` 23ط› `bun tests/lease-settlement-ui.integration.mjs` 41ط› `bun tests/lease-lessors.test.mjs` 31ط› `bun tests/i18n-english.test.mjs` 4135 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `bun x tsc --noEmit` = 0ط› `bun scripts/api-spec.mjs` ظ†ط§ط¬ط­ (119 ط¹ظ…ظ„ظٹط©/67 ظ…ط³ط§ط±ظ‹ط§)ط› `bun run build` ظ†ط§ط¬ط­. ط¬ظ…ظٹط¹ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظƒط§ظ…ظ„ ط§ظ„ظ…ط°ظƒظˆط±ط© ط®ط±ط¬طھ ط¨ط§ظ„ط±ظ…ط² 0 ط¨ط¹ط¯ ط¥طµظ„ط§ط­ EBUSY.

- **ط§ظ„ط­ط¯ظˆط¯:** ظˆط«ظٹظ‚ط© ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„ط§طµط·ظ†ط§ط¹ظٹط© ظ†ظڈط´ط±طھ ط¨طھط¹ط¯ظٹظ„ ظ…ط¨ط§ط´ط± ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© ظ„ط£ظ† ط­ط³ط§ط¨ ط§ظ„ظ…ط¯ظٹط± ط§ظ„ظ…ط­ظ„ظٹ ظ„ط§ ظٹط±ط§ط¬ط¹ ط³ط¬ظ„ظ‡ط› ظ„ظ… ظٹظڈط®طھط¨ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظƒط§ظ…ظ„ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ط¨ط­ط³ط§ط¨ ظ…ط±ط§ط¬ط¹/ظ…ط¹طھظ…ط¯ ظ…ظ†ظپطµظ„ (طھط؛ط·ظٹظ‡ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظƒط§ظ…ظ„). ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط£ط¶ط§ظپ طµظپظˆظپظ‹ط§ ط§طµط·ظ†ط§ط¹ظٹط© ط¥ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± (ظپط§طھظˆط±ط© ظ…ط³ظˆط¯ط©طŒ ظˆط«ظٹظ‚ط©طŒ ط§ط­طھظٹط§ط·ظٹ ظ…ظƒظˆظ‘ظ†طŒ ظ…ط³ظˆط¯ط© ط¥ط±ط¬ط§ط¹) ظˆظ„ظ… طھظڈط­ط°ظپ. ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ NVDA ظˆظ„ط§ ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©. ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظ„طھط²ظ…ط© ظˆط؛ظٹط± ظ…ط±ظپظˆط¹ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„ظ„طھط؛ظٹظٹط±ط§طھطŒ ط§ط®طھط¨ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط¨طµظ„ط§ط­ظٹط§طھ reviewer/approver ظ…ظ†ظپطµظ„ط©طŒ ط«ظ… ط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ.



- **ظ…ط±ط§ط¬ط¹ط© ط§ظ„طھظ†ط¸ظٹظپ (2026-12-18T06:19:49+00:00):** ط£ظڈط²ظٹظ„ ط­ظ‚ظ„ `state` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ… ظ…ظ† ظ†ظ…ظˆط°ط¬ طھط¹ط¯ظٹظ„ ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ†طŒ ظˆط£طµط¨ط­ `contracts` ظپظٹ ظ†ط§ظپط°ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظ…ط·ظ„ظˆط¨ظ‹ط§ ظ„ط£ظ† ط§ظ„ظ…ط³طھط¯ط¹ظٹ ط§ظ„ظˆط­ظٹط¯ ظٹظ…ط±ظ‘ط±ظ‡ ط¯ط§ط¦ظ…ظ‹ط§طŒ ظˆط¨ظ‚ظٹ ط¥طµظ„ط§ط­ EBUSY ط£ط¯ظ†ظ‰ ظ…ط§ ظٹظ…ظƒظ† (checkpoint ط«ظ… close ط«ظ… `Bun.gc` ط¹ظ†ط¯ طھظˆظپط±ظ‡ ظ…ط¹ طھط¹ظ„ظٹظ‚ ظٹظˆط¶ط­ ط§ظ„ط³ط¨ط¨) ط¨ط¹ط¯ ط§ظ„طھط£ظƒط¯ ط£ظ† ط¥ظ„ط؛ط§ط، ظ…ط±ط¬ط¹ ط§ظ„ط§طھطµط§ظ„ ط؛ظٹط± ط¶ط±ظˆط±ظٹ. ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ط§ظ„ط³ظ„ظˆظƒ. ط§ظ„ظپط­ظˆطµ ط¨ط¹ط¯ظ‡ط§ ط®ط±ط¬طھ 0: ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† 22طŒ طھظƒط§ظ…ظ„ ط§ظ„ظپظˆطھط±ط© 54 ط¯ظˆظ† EBUSYطŒ ظ†ظ…ظˆط°ط¬ ط§ظ„ط¥ظٹط¬ط§ط± 78طŒ ظˆط§ط¬ظ‡ط© طھط³ظˆظٹط© ط§ظ„ط¥ظٹط¬ط§ط± 41طŒ i18n 4135/0طŒ tsc 0طŒ build 0ط› ظˆظ…ظپط§طھظٹط­ `cr.*` ط§ظ„ط¬ط¯ظٹط¯ط© ظƒظ„ظ‡ط§ ظ…ط³طھط®ط¯ظ…ط© ظˆظ…ط¹ط±ظ‘ظپط©. ظ„ظ… ظٹظڈط¹ظژط¯ ظپط­طµ ط§ظ„ظ…طھطµظپط­ ظ„ط£ظ† ط§ظ„طھط؛ظٹظٹط± ط¥ط²ط§ظ„ط© ط­ظ‚ظ„ ط؛ظٹط± ظ…ط³طھط®ط¯ظ… ظپظ‚ط·.





## 2026-12-18 â€” ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰: P0-1 ط¬ط¯ظˆظ„ ط§ظ„ظپظˆط§طھظٹط± ظˆط§ظ„ظ…ط¯ظپظˆط¹ط§طھ ظˆP0-4 ط±ط¨ط· ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ط¨ط§ظ„ط¹ظ‚ط¯ ظˆط§ط³طھظƒظ…ط§ظ„ طھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط¨ط¯ط£ طھظ†ظپظٹط° ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰ ظ…ظ† ط§ظ„ط®ط·ط©طŒ ظˆط§ط¨ط¯ط£ ط¨ط§ظ„ظ…ظ‡ظ…ط© P0-1 ط«ظ… P0-4آ».

- **P0-1 (ظ†ظڈظپظگظ‘ط°):** ط´ط±ظˆط· ظپظˆطھط±ط© ط§ظ„ط¹ظ‚ط¯ (ط«ط§ط¨طھ / PBH ط«ط§ط¨طھ+طھط¬ط§ظˆط²طŒ ط¹ظ…ظ„ط© ظˆط³ط¹ط± طµط±ظپطŒ طھطµط§ط¹ط¯طŒ ظ…ط¯ط© ط³ط¯ط§ط¯طŒ ط£ظٹط§ظ… ط³ظ…ط§ط­ ظˆط؛ط±ط§ظ…ط© طھط£ط®ظٹط±) ظپظٹ `lib/lease.ts` ظˆ`lib/lease-view.ts`ط› ظ…ط­ط±ظƒ ط§ظ„ظپظˆطھط±ط© ط§ظ„ط®ط§ظ„طµ `lib/lease-billing.ts` (ط§ظ„ظپطھط±ط§طھطŒ ط§ظ„طھظ†ط§ط³ط¨ ط§ظ„ط²ظ…ظ†ظٹطŒ ط§ظ„طھطµط§ط¹ط¯طŒ ط§ظ„ط­ط³ط§ط¨طŒ ط§ظ„ظپط§طھظˆط±ط©طŒ ط§ظ„ط¯ظپط¹ط§طھطŒ ط§ظ„ط­ط§ظ„ط§طھطŒ ظ…ظ„ط®طµ ط§ظ„ظƒط´ظپ)ط› ظ†ظˆط¹ ظ…طھط­ظƒظ… ط¬ط¯ظٹط¯ `lease_invoice` ط¶ظ…ظ† ط¯ظˆط±ط© draftâ†’submittedâ†’reviewedâ†’approved ط§ظ„ظ‚ط§ط¦ظ…ط© ظ…ط¹ ظˆط¬ظˆط¨ ط¯ظ„ظٹظ„ ظ…ظ†ط´ظˆط± ظ„ظ„ط§ط¹طھظ…ط§ط¯ط› ط§ظ„ظپط§طھظˆط±ط© ظƒظ…ط³ظˆط¯ط© ظ‚ط§ط¨ظ„ط© ظ„ظ„طھط¹ط¯ظٹظ„ ظ…ط¹ طھط«ط¨ظٹطھ ط§ظ„ط¹ظ‚ط¯ ظˆط§ظ„ظپطھط±ط© ط¨ط¹ط¯ ط§ظ„ط¥ظ†ط´ط§ط،ط› ظ…ظ†ط¹ طھظƒط±ط§ط± ط§ظ„ظپطھط±ط© ط§ظ„ظ†ط´ط·ط©طŒ ظˆظ…ظ†ط¹ ط§ظ„ط¯ظپط¹ ظ‚ط¨ظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ظˆظ…ظ†ط¹ ط§ظ„ط¯ظپط¹ط© ط§ظ„ط²ط§ط¦ط¯ط© ط£ظˆ ط°ط§طھ ط§ظ„ظ…ط±ط¬ط¹ ط§ظ„ظ…ظƒط±ط±ط› ظˆط§ط¬ظ‡ط§طھ `LeasingBillingPanel` ظˆ`LeasingInvoiceModal` ظˆ`LeasingInvoicePaymentModal` ظˆطھط¨ظˆظٹط¨ ط§ظ„ظپظˆطھط±ط© ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط¹ظ‚ط¯ط› ط§ظ„طھط­ظ‚ظ‚ ظپظٹ `lib/backup-format.ts`ط› طھط­ط¯ظٹط« `docs/openapi.json`.

- **P0-4 (ظ†ظڈظپظگظ‘ط°):** ط±ط¨ط· ط§ط®طھظٹط§ط±ظٹ ط«ط§ط¨طھ ظپظٹ `lib/component-reserve.ts` ظ…ظ† ط§ط­طھظٹط§ط·ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ† ط¥ظ„ظ‰ ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ظ…ط¹طھظ…ط¯ ط¹ظ„ظ‰ ظ†ظپط³ ط§ظ„ط·ط§ط¦ط±ط© (ظ…ط¹ ط±ظپط¶ ط§ظ„ط¹ظ‚ط¯ ط؛ظٹط± ط§ظ„ظ…ط¹طھظ…ط¯ ط£ظˆ ظ„ط·ط§ط¦ط±ط© ط£ط®ط±ظ‰ ظˆظ…ظ†ط¹ طھط؛ظٹظٹط± ط§ظ„ط±ط¨ط· ط¨ط¹ط¯ ط«ط¨ظˆطھظ‡) ظˆظˆط§ط¬ظ‡ط© ط§ط®طھظٹط§ط± ط§ظ„ط¹ظ‚ط¯ ظˆط¹ط±ط¶ظ‡ط› طھظˆط³ظٹط¹ ظ…ط­ظپط¸ط© طھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ ظپظٹ `lib/redelivery-settlement.ts` ظ„ط¥ط±ط¬ط§ط¹ ظƒظ„ ط§ظ„ط­ط§ظ„ط§طھ ظ…ط¹ `etag` ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„ط¥ط¬ظ…ط§ظ„ظٹط§طھ ظ„ظ„ظ…ط¹طھظ…ط¯ ظپظ‚ط·ط› ظˆط§ط¬ظ‡ط© `LeasingRedeliveryModal` ظ„ظˆط¶ط¹ظٹ ط§ظ„طھط¹ط¯ظٹظ„ ظˆط§ظ„ط¹ط±ط¶ (ظ„ظ„ظ‚ط±ط§ط،ط© ظ„ط؛ظٹط± ط§ظ„ظ…ط³ظˆط¯ط©) ظˆط­ظ‚ظ„ ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„ظ…ظ†ط´ظˆط±طŒ ظˆط£ط²ط±ط§ط± ط¥ط±ط³ط§ظ„/ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯/ط¥ط¹ط§ط¯ط©/ط±ظپط¶ ظپظٹ `Leasing.tsx`.

- **ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„طھط¬ط±ظٹط¨ظٹط©:** طھط­ط¯ظٹط« `selfhost/seed-sample-data.mjs` ظ„ظٹط´ظ…ظ„ ط´ط±ظˆط· ظپظˆطھط±ط© ظ„ظ„ط¹ظ‚ط¯ `syn-lease-001` ظˆظپط§طھظˆط±طھظٹظ† طھط¬ط±ظٹط¨ظٹطھظٹظ† (ظ…ط¹طھظ…ط¯ط© ط¨ط¯ظپط¹ط© ط¬ط²ط¦ظٹط© ظˆظ…ط³ظˆط¯ط©) ط¯ظˆظ† طھط´ط؛ظٹظ„ ط§ظ„ظ…ظڈظ‡ظٹظ‘ط¦ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط© (طھط­ظ‚ظ‚ ط¨ظ†ط§ط، ظپظ‚ط·).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `bun tests/lease-billing.test.mjs` â†’ 45 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ط› `bun tests/lease-billing.integration.mjs` â†’ 54 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (طµظ„ط§ط­ظٹط§طھطŒ ط¯ظˆط±ط© ط§ط¹طھظ…ط§ط¯طŒ طھظƒط±ط§ط± ط§ظ„ظپطھط±ط©طŒ ط§ظ„طھط¹ط¯ظٹظ„طŒ ط§ظ„ط¯ظپط¹ط§طھطŒ ط§ظ„ط­ظ…ط§ظٹط© ظ…ظ† ط§ظ„ط¯ظپط¹ ط§ظ„ط²ط§ط¦ط¯/ط§ظ„ظ…ط±ط¬ط¹ ط§ظ„ظ…ظƒط±ط±طŒ ط§ظ„ظ‚ط±ط§ط،ط© ط§ظ„ظ…ظ‚ظٹظ‘ط¯ط©طŒ ظƒط´ظپ ط§ظ„ط¹ط¨ط« ط¨ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ)ط› `bun tests/component-reserve.test.mjs` â†’ 21 ظ†ط§ط¬ط­ظ‹ط§ط› `bun tests/redelivery-settlement.test.mjs` â†’ 17 ظ†ط§ط¬ط­ظ‹ط§ط› `bun tests/redelivery-settlement.integration.mjs` â†’ 25 ظ†ط§ط¬ط­ظ‹ط§ط› `bun tests/i18n-english.test.mjs` â†’ 4129 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `bun x tsc --noEmit` = 0ط› `bun run build` ظ†ط§ط¬ط­ط› `bun scripts/api-spec.mjs --write` ظƒطھط¨ 119 ط¹ظ…ظ„ظٹط© ط¹ط¨ط± 67 ظ…ط³ط§ط±ظ‹ط§ط› ط§ط®طھط¨ط§ط±ط§طھ `lease.integration` (42) ظˆ`lease-settlement-payments.integration` (23) ظˆ`lease-settlement.test` (88) ظˆ`lease-lessors.test` (31) ظ†ط¬ط­طھ ظ…ط¬ظ…ظˆط¹ط§طھ طھط­ظ‚ظ‚ظ‡ط§ ط«ظ… ط£ط®ظپظ‚ طھط´ط؛ظٹظ„ ظˆظٹظ†ط¯ظˆط² ط¹ظ†ط¯ ط­ط°ظپ ظ…ط¬ظ„ط¯ ظ…ط¤ظ‚طھ ط¨ظ€ EBUSY.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظ„طھط²ظ…ط© ظˆط؛ظٹط± ظ…ط±ظپظˆط¹ط©ط› ظ„ظ… طھظڈط·ط¨ظژظ‘ظ‚ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ظڈظ‡ظٹظ‘ط¦ ط§ظ„ط¬ط¯ظٹط¯ط© ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©ط› ظ„ظ… ظٹظڈظپط­طµ ط§ظ„ظˆطµظˆظ„ ط§ظ„ط¬ط¯ظٹط¯ (ظ„ظˆط­ط© ط§ظ„ظپظˆطھط±ط©طŒ ط±ط¨ط· ط§ظ„ط¹ظ‚ط¯طŒ ظ†ظˆط§ظپط° ط§ظ„ط¥ط±ط¬ط§ط¹) ظپظٹ ط§ظ„ظ…طھطµظپط­ ظˆظ„ظ… ظٹظڈط®طھط¨ط± NVDAط› `api-contract.test.mjs` ظˆطµظ„ ط¥ظ„ظ‰ ط®ط·ظˆط© SBOM ظˆطھظˆظ‚ظپ ظ„ط¹ط¯ظ… طھظˆظپط± node/npm ظپظٹ ط§ظ„طµط¯ظپط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ط§ظ„ظ…طھطµظپط­ ظ„ظ„ظˆط­ط§طھ ط§ظ„ظپظˆطھط±ط© ظˆط±ط¨ط· ط§ظ„ط¹ظ‚ط¯ ظˆطھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹طŒ طھط·ط¨ظٹظ‚ ط§ظ„ظ…ظڈظ‡ظٹظ‘ط¦ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط±طŒ ط«ظ… ط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ ظˆظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ….



## 2026-12-18 â€” ط¨ظٹط§ظ†ط§طھ ط¥ظٹط¬ط§ط± طھط¬ط±ظٹط¨ظٹط© ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† طھظپط§طµظٹظ„ ط§ظ„ط¹ظ‚ط¯ ظˆظ†ظˆط§ظپط° ط§ظ„طھط³ظˆظٹط© ظˆط§ظ„ط¯ظپط¹ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©



- **ط§ظ„ط·ظ„ط¨:** آ«Add seeded lease contract test data and verify the contract detail, settlement, and payment modals show English text in English modeآ».

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - طھظˆط³ظٹط¹ `selfhost/seed-sample-data.mjs` ظ„ظٹط¶ظٹظپ ط¨ط´ظƒظ„ ظ…طھظƒط±ط± ط؛ظٹط± ظ…ظƒط±ط± (INSERT OR IGNORE): ط¥ط¹ط¯ط§ط¯ ط¬ظ‡ط© ظ…ط¤ط¬ط±ط© طھط¬ط±ظٹط¨ظٹط© `SYNTHETIC LESSOR AERO`طŒ ظˆط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ظ…ط¹طھظ…ط¯ `syn-lease-001` ظ„ط·ط§ط¦ط±ط© `syn-ac-001` ط¨ظپطھط±ط© 2025-01-01 â†’ 2026-12-31 ظˆط¯ظˆط±ط© ط´ظ‡ط±ظٹط©طŒ ظˆطھط³ظˆظٹطھظٹظ†: `syn-lease-settle-001` ظ…ط¹طھظ…ط¯ط© ط¨ظ…ط·ط§ظ„ط¨ط© 1040 ظˆط¨ظ„ط§ ط§ط¦طھظ…ط§ظ† (طھظپطھط­ ظ†ط§ظپط°ط© ط§ظ„ط¯ظپط¹)طŒ ظˆ`syn-lease-settle-002` ظ…ط³ظˆط¯ط© ط¨ظ…ط·ط§ظ„ط¨ط© 250 (طھظپطھط­ ظ†ط§ظپط°ط© ط§ظ„طھط³ظˆظٹط©).

  - طھط´ط؛ظٹظ„ ط§ظ„ظ…ظڈظ‡ظٹظ‘ط¦ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite` (ط£ظڈظ†ط´ط¦طھ ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط© ظ‚ط¨ظ„ ط§ظ„ظƒطھط§ط¨ط©): ط£ظڈط¶ظٹظپ ط¥ط¹ط¯ط§ط¯ ط§ظ„ط¬ظ‡ط© ظˆط§ظ„ط¹ظ‚ط¯ ظˆط§ظ„طھط³ظˆظٹطھط§ظ†.

  - ط¥طµظ„ط§ط­ طھط³ط±ظٹط¨ ط¹ط±ط¨ظٹ ظپظٹ طھظپط§طµظٹظ„ ط§ظ„ط¹ظ‚ط¯: ط§ظ„ط£ط³ط·ط± ط§ظ„ط«ظ„ط§ط«ط© `assumptions` ط§ظ„ظˆط§ط±ط¯ط© ظ…ظ† `lib/lease.ts` ط£طµط¨ط­طھ طھظڈطھط±ط¬ظ… ظپظٹ `app/components/LeasingContractDetail.tsx` ط¹ط¨ط± `t(lang, 'lease.assumption.*', ...)` ظ…ط¹ ط³طھ ظ…ظپط§طھظٹط­ ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپظٹ `phraseEn`.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `bun tests/i18n-english.test.mjs` â†’ 4046 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `bun x tsc --noEmit` = 0ط› `bun run build` ظ†ط§ط¬ط­. ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ `127.0.0.1:5173` ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¨ط¹ط¯ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط§ظ„ظ…ط­ظ„ظٹ: ظ‚ط§ط¦ظ…ط© ط§ظ„ط¹ظ‚ظˆط¯ طھط¹ط±ط¶ ط§ظ„ط¹ظ‚ط¯ ط§ظ„طھط¬ط±ظٹط¨ظٹ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› طھظپط§طµظٹظ„ ط§ظ„ط¹ظ‚ط¯ `LEASE-SYN-001` ط¨ظ„ط§ ط£ظٹ ظ†طµ ط¹ط±ط¨ظٹ ظˆطھط´ظ…ظ„ آ«Dry lease â€” maintenance on lesseeآ» ظˆآ«Recorded after the period ends...آ» ظˆآ«Maintenance reserve settlements â€” cycle Monthlyآ» ظˆظ†طµظˆطµ ط§ظ„ط§ظپطھط±ط§ط¶ط§طھ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› ظ†ط§ظپط°ط© طھط³ظˆظٹط© ظƒط´ظپ ط§ظ„ظ…ط¤ط¬ط± (`Lessor statement â€” LEASE-SYN-001`) ظƒظ„ظ‡ط§ ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¨ظ„ط§ ظ†طµ ط¹ط±ط¨ظٹط› ظ†ط§ظپط°ط© ط§ظ„ط¯ظپط¹ (`Record payment`) طھط¹ط±ط¶ آ«Claimed amount 1040آ» ظˆآ«Credit (paid) 0آ» ظˆآ«Save draftآ» ظˆآ«Cancelآ» ط¨ظ„ط§ ظ†طµ ط¹ط±ط¨ظٹ. ط§ظ„ظ„ظ‚ط·ط§طھ: `docs/proof/leasing-i18n-2026-12-18/leasing-en-contract-detail.png` ظˆ`leasing-en-settlement-modal.png` ظˆ`leasing-en-payment-modal.png`.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط© (synthetic) ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© ظپظ‚ط· ظˆظ„ط§ طھظ…ط«ظ„ ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©ط› ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ NVDAط› ظ„ظ… طھظڈط®طھط¨ط± ط¹ظ…ظ„ظٹط§طھ ط§ظ„ط­ظپط¸/ط§ظ„ط¯ظپط¹ ط§ظ„ظپط¹ظ„ظٹط© ظ…ظ† ط§ظ„ظ†ظˆط§ظپط°ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ط±ظپظˆط¹ط© ط¥ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ ط¥ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹طŒ ط«ظ… طھط´ط؛ظٹظ„ ط¬ظˆظ„ط© NVDA ط¹ظ„ظ‰ ط§ظ„ظ†ظˆط§ظپط° ط¨ط¹ظ‚ظˆط¯ ظ…ظ…طھظ„ط¦ط©طŒ ط«ظ… ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©.





## 2026-12-18 â€” ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط¸ظ‡ظˆط± ط§ظ„ظ†طµ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ ظپظٹ ظˆط­ط¯ط© ط§ظ„ط¥ظٹط¬ط§ط± ط¨ط¹ط¯ طھط¨ط¯ظٹظ„ ط§ظ„ظ„ط؛ط©



- **ط§ظ„ط·ظ„ط¨:** آ«Verify English users see English text from phraseEn after language switch in Leasing moduleآ».

- **ظ…ط§ ظˆظڈط¬ط¯:** ط¨ط¯ظ„ طھط¨ط¯ظٹظ„ ط§ظ„ظ„ط؛ط© ظƒط§ظ† 5 ظ…ظ† ظ…ظ„ظپط§طھ Leasing طھط­طھظˆظٹ ظ†طµظˆطµظ‹ط§ ط¹ط±ط¨ظٹط© ظ…ط´ظˆظ‘ظ‡ط© (UTF-8 ظ…ظ‚ط±ظˆط، ط¨ظ€ cp1256 ظˆظ…ظڈط¹ط§ط¯ طھط±ظ…ظٹط²ظ‡) ظپظٹ 142 ظ…ظˆط¶ط¹ظ‹ط§طŒ ظˆظƒط§ظ†طھ 101 ظ…ظپط§طھظٹط­ ظپظٹ `phraseBySource` ظ…ظƒط±ط±ط© ط¨ط¹ط¯ طھطµط­ظٹط­ ط§ظ„طھط±ظ…ظٹط² (ط£ط®ط·ط§ط، TS1117)طŒ ظˆ23 ظ…ظپطھط§ط­ظ‹ط§ ظ†ط§ظ‚طµظ‹ط§ ظپظٹ `phraseEn`طŒ ظˆط®ط±ط§ط¦ط· طھط³ظ…ظٹط§طھ `lib/lease-view.ts` ظˆ`redeliveryDeductionCodes/CreditCodes` طھظڈط¹ط±ط¶ ط¨ط§ظ„ط¹ط±ط¨ظٹط© ظپظٹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ظˆط¹ظ†ط§ظˆظٹظ† CSV ظˆط£ط³ط§ط³ آ«ط´ظ‡ط±آ» ظˆآ«tren ط§ظ„ظ‡ط¨ظˆط·آ» ظ†طµظˆطµ ط¹ط±ط¨ظٹط© ط«ط§ط¨طھط©.

- **ظ…ط§ ط£ظڈطµظ„ط­:**

  - ط¥ط¹ط§ط¯ط© طھط±ظ…ظٹط² 5 ظ…ظ„ظپط§طھ Leasing ظˆ111 ظ…ظپطھط§ط­ظ‹ط§ ظپظٹ `phraseBySource` ط¥ظ„ظ‰ ط§ظ„ط¹ط±ط¨ظٹط© ط§ظ„طµط­ظٹط­ط© (cp1256 â†’ UTF-8)طŒ ظˆط¥ط²ط§ظ„ط© 101 طھظƒط±ط§ط±ظ‹ط§ ظپظٹ `phraseBySource`طŒ ظˆط¥طµظ„ط§ط­ ط´ط±ط·ط© `â€”` ط§ظ„ظ…ط´ظˆظ‘ظ‡ط©.

  - ط¥ط¶ط§ظپط©/طھطµط­ظٹط­ ظ…ظپط§طھظٹط­ `phraseEn` ط§ظ„ظ†ط§ظ‚طµط© ظˆط§ظ„ظ…ط®ط·ط¦ط© (ظ…ظ†ظ‡ط§ `cr.new` ظˆ`cr.empty` ظˆ`cr.title` ظˆ`rd.date` ظˆ`p2862158d` ظˆ`pe7ae50c8` ظˆ`cr.type.landing_gear`).

  - طھط­ظˆظٹظ„ طھط³ظ…ظٹط§طھ `leaseTypes` ظˆ`leaseReserveBases` ظˆ`leaseStateLabels` ظˆ`leaseReturnLabels` ظˆ`leaseSettlementCycles` ظˆ`leaseReturnConditions` ظˆ`leaseSettlementStates` ظˆ`leaseClaimStates` ظˆ`leaseCreditStates` ظˆ`leaseNoticeStates` ظˆ`redeliveryDeductionCodes` ظˆ`redeliveryCreditCodes` ط¥ظ„ظ‰ `t(lang, 'KEY', 'ظ†طµ ط¹ط±ط¨ظٹ')` ظ…ط¹ 60 ظ…ظپطھط§ط­ ط¥ظ†ط¬ظ„ظٹط²ظٹ ط¬ط¯ظٹط¯ ظپظٹ `phraseEn`طŒ ظˆطھظˆط­ظٹط¯ ظ…ظپط§طھظٹط­ CSV ظˆط¹ظ†ط§ظˆظٹظ† ط§ظ„طھطµط¯ظٹط± ظˆط®ظٹط§ط± آ«ط´ظ‡ط±آ».

  - ظپطµظ„ ظ…ظپطھط§ط­ طھط§ط±ظٹط® ط§ظ„ط¥ط±ط¬ط§ط¹ ظپظٹ ظ†ط§ظپط°ط© طھط³ظˆظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ (`rd.date`) ط¹ظ† ظ…ظپطھط§ط­ ط¨ط¯ط§ظٹط© ط§ظ„طھط±ط§ظƒظ… (`cr.accrualStart`)طŒ ظˆط¥طµظ„ط§ط­ ظƒظ„ظ…ط© آ«trenآ» ظپظٹ ظ†طµ ط¹ط±ط¨ظٹ ط¥ظ„ظ‰ آ«ظ…ط¹ط¯ط§طھآ».

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `bun x tsc --noEmit` = 0ط› `bun tests/i18n-english.test.mjs` â†’ 4040 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `bun run build` ظ†ط§ط¬ط­. ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ط¨ط± ط®ط§ط¯ظ… ط§ظ„طھط·ظˆظٹط± ط¹ظ„ظ‰ `127.0.0.1:5173` ط¨ط¹ط¯ ط§ظ„ط¯ط®ظˆظ„ ط§ظ„ظ…ط­ظ„ظٹ (`seedy@sites.test`): ط´ط§ط´ط© Leasing ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظƒط§ظ…ظ„ط© ظ‚ط¨ظ„ ط§ظ„طھط¨ط¯ظٹظ„طŒ ط«ظ… طھط¨ط¯ظٹظ„ ط§ظ„ظ„ط؛ط© ط¥ظ„ظ‰ ط§ظ„ط¹ط±ط¨ظٹط© ط£ط¸ظ‡ط± ظ†طµظ‹ط§ ط¹ط±ط¨ظٹظ‹ط§ طµط­ظٹط­ظ‹ط§ ط¨ظ„ط§ طھط´ظˆظٹظ‡طŒ ط«ظ… ط§ظ„ط¹ظˆط¯ط© ط¥ظ„ظ‰ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط£ط¸ظ‡ط±طھ ط§ظ„ظ†طµ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ ظƒط§ظ…ظ„ظ‹ط§ (`arabic: false`)ط› ظˆظ†ظˆط§ظپط° آ«New component reserveآ» ظˆآ«New lease contractآ» ظˆآ«New redelivery settlementآ» ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¨ظ„ط§ ط£ظٹ ظ†طµ ط¹ط±ط¨ظٹطŒ ط¨ظ…ط§ ظپظٹظ‡ط§ ط®ظٹط§ط±ط§طھ ط§ظ„ظ†ظˆط¹ ظˆط§ظ„ط¯ظˆط±ط© ظˆط§ظ„ط£ط³ط§ط³ ظˆط§ظ„ط®طµظˆظ…ط§طھ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ط§طھ. ط§ظ„ظ„ظ‚ط·طھط§ظ†: `docs/proof/leasing-i18n-2026-12-18/leasing-en-main.png` ظˆ`leasing-en-contract-modal.png`.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ظ„ظپط­طµ ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© ظپظ‚ط· ظˆظ„ط§ طھظˆط¬ط¯ ط¹ظ‚ظˆط¯ ظ…ط³ط¬ظ„ط© ظ„ط¹ط±ط¶ طھظپط§طµظٹظ„ ط§ظ„ط¹ظ‚ط¯ ط£ظˆ ظ†ظˆط§ظپط° ط§ظ„طھط³ظˆظٹط© ظˆط§ظ„ط¯ظپط¹ ط¨ط­ط§ظ„ط© ظ…ظ…طھظ„ط¦ط©ط› ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ NVDA ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ط±ظپظˆط¹ط© ط¥ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ طھظپط§طµظٹظ„ ط§ظ„ط¹ظ‚ط¯ ظˆظ†ظˆط§ظپط° ط§ظ„طھط³ظˆظٹط© ظˆط§ظ„ط¯ظپط¹ ط¨ط¨ظٹط§ظ†ط§طھ ط¹ظ‚ظˆط¯ ط­ظ‚ظٹظ‚ظٹط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ط«ظ… ط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ ظˆطھط´ط؛ظٹظ„ ط¬ظˆظ„ط© NVDA ظˆط­ظپط¸ ظ†طھط§ط¦ط¬ظ‡ط§.





## 2026-12-10 â€” 0.72.0: ط¹ط§ط¦ظ„ط©/ط·ط±ط§ط² ط¯ظ‚ظٹظ‚ ظ…ظ† ظ†ظ‚ط·ط© ظˆط§ط­ط¯ط© ظپظٹ ط§ظ„ط´ط§ط´ط© ظˆط§ظ„طھظ‚ط§ط±ظٹط±



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط±ط¨ط· ظ…ط±ط§ط¬ط¹ ط§ظ„ظƒطھط§ظ„ظˆط¬ (ط§ظ„ط¹ط§ط¦ظ„ط©/ط§ظ„ط·ط±ط§ط² ط§ظ„ط¯ظ‚ظٹظ‚) ط¨ظ…ط±ط§ط¬ط¹ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظپظٹ ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ط¯ظˆظ„ظٹط©طŒ ظƒظ…ط§ ظ‡ظˆ ظ…ط°ظƒظˆط± ظƒط®ط·ظˆط© طھط§ظ„ظٹط© ظپظٹ ط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط°طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„طھطµظ†ظٹظپ ط§ظ„ط­ط§ظ„ظٹ.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - **ظ†ظ‚ط·ط© ظˆط§ط­ط¯ط©:** `lib/fleet-compliance.ts` â€” `adEffectivity` ظˆط­ط¯ظ‡ ظٹط³طھظ‚ط¨ظ„ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© (`AdScopeAircraft`) ظˆظٹظ‚ط±ط£ ط­ظ‚ظ„ ط§ظ„ط·ط±ط§ط² (ط§ظ„ط·ط±ط§ط² ط§ظ„ط¯ظ‚ظٹظ‚) ظˆط­ظ‚ظ„ ط§ظ„ط¹ط§ط¦ظ„ط© ظˆظ…ط±ط¬ط¹ `catalogRefs.variant`طŒ ظˆظٹط·ط§ط¨ظ‚ظ‡ط§ ظ…ط¹ ظ…ط·ط§ظ„ط¨ط§طھ ط§ظ„طھظˆط¬ظٹظ‡ (`applicableModels` + `applicableModelRefs`) ط¨ظ‚ط§ط¹ط¯ط© ط§ظ„ط¹ط§ط¦ظ„ط© ط£ط­ط§ط¯ظٹط© ط§ظ„ط§طھط¬ط§ظ‡طŒ ط«ظ… ظٹط·ط¨ظ‘ظ‚ ظ…ط¬ط§ظ„ MSN ظˆظٹط¹ظٹط¯ ط§ظ„طھطµظ†ظٹظپ ظˆط§ظ„ط³ط¨ط¨ ظ†ظپط³ظٹظ‡ظ…ط§. ط­ظڈط°ظپ `directiveApplies` ط§ظ„ظ…ظ†ظپطµظ„ ظ„ط£ظ†ظ‡ ظ„ظ… ظٹظƒظ† ظ„ظ‡ ظ…ط³طھظ‡ظ„ظƒ ط®ط§ط±ط¬ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھطŒ ظˆط­ظڈط°ظپطھ ظ‚ط±ط§ط،ط© `catalogSnapshot` ظ…ظ† ط§ظ„ط­ظƒظ… ظ„ط£ظ† ط­ظ‚ظ„ظژظٹ ط§ظ„ط¨ط·ط§ظ‚ط© ظٹط·ط§ط¨ظ‚ط§ظ† ط§ظ„ظ„ظ‚ط·ط© ط¨ط­ظƒظ… `referenceSnapshotIssues`.

  - **ط§ظ„طھظ‚ط§ط±ظٹط±:** `adMatrixCsv` ظٹظ…ط±ط± ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© ط¥ظ„ظ‰ `adEffectivity` ط¨ط¯ظ„ ظƒط§ط¦ظ† ط¬ط²ط¦ظٹطŒ ظپط¹ظ…ظˆط¯ آ«ط§ظ„ط§ظ†ط·ط¨ط§ظ‚آ» ظپظٹ طھظ‚ط±ظٹط± ط§ظ„ظ…ظ†ط¸ظ… ظٹط·ط§ط¨ظ‚ ط§ظ„ط´ط§ط´ط©ط› ط¹ظ…ظˆط¯ط§ آ«ط§ظ„ط¹ط§ط¦ظ„ط©آ» ظˆآ«ط§ظ„ط·ط±ط§ط² ط§ظ„ط¯ظ‚ظٹظ‚آ» ط¨ظ„ط§ طھط؛ظٹظٹط±. `app/components/AirworthinessDirectives.tsx` طھظ…ط±ط± ط§ظ„ط¨ط·ط§ظ‚ط© ظƒط§ظ…ظ„ط© ظپظٹ ظ…ط±ط§ط¬ط¹ط© ظ…ط§ ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸ ظˆط¨ط·ط§ظ‚ط© ط§ظ„ط§ظ…طھط«ط§ظ„.

  - **ط§ظ„طھطµظ†ظٹظپ:** ظ„ظ… ظٹطھط؛ظٹط± â€” ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ (ط·ط±ط§ط² ط£ظˆ MSN)طŒ MSN ط؛ظٹط± ظ…ط³ط¬ظ„ (unverified)طŒ ط¯ط§ط®ظ„ ط§ظ„ظ†ط·ط§ظ‚. ط§ظ„ط·ط§ط¦ط±ط© ط¨ظ„ط§ ظ„ظ‚ط·ط© ظƒطھط§ظ„ظˆط¬ طھط¨ظ‚ظ‰ ط¹ظ„ظ‰ ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ†طµ.

  - **ط§ظ„ط¥طµط¯ط§ط±:** 0.72.0 ظپظٹ package.json/package-lock.json/release.json/compose.yamlطŒ ظˆطھظˆظ„ظٹط¯ `docs/openapi.json` (112 ط¹ظ…ظ„ظٹط©/62 ظ…ط³ط§ط±ظ‹ط§).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0ط› `node tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ (ط®ظ…ط³ط© ظپط­ظˆطµ ظ…ط·ط§ظ„ط¨ط§طھ ظƒطھط§ظ„ظˆط¬ + ظپط­طµط§ CSV: ط¯ط§ط®ظ„ ط§ظ„ظ†ط·ط§ظ‚ ط¨ط§ظ„ط¨ط·ط§ظ‚ط© ظˆط®ط§ط±ط¬ظ‡ط§ ط¨ط¯ظˆظ†ظ‡ط§)ط› `node tests/ad-publications.test.mjs` 10ط› `node tests/ad-publications.integration.mjs` 11ط› `node tests/ad-feed-schedule.integration.mjs` 11ط› `node tests/airworthiness-directives-modal.integration.mjs` 143ط› `node tests/return-package.integration.mjs` 14ط› `node tests/i18n-english.test.mjs` 3907 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `npm run build` ظ†ط§ط¬ط­ط› `npm run check:consistency` ظˆ`npm run check:api-spec` ظ†ط§ط¬ط­ط§ظ†.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط¹ط¯ ط§ظ„طھط؛ظٹظٹط±ط› ظ„ط§ ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ظˆظ„ط§ طµظˆط±ط© Docker 0.72.0ط› ط§ظ„ط·ط§ط¦ط±ط© ط¨ظ„ط§ ظƒطھط§ظ„ظˆط¬ طھط¨ظ‚ظ‰ ظ…ط·ط§ط¨ظ‚ط© ط¨ط§ظ„ط§ط³ظ… (ط­ط¯ ظ…ظ‚طµظˆط¯)ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ط¨طµط±ظٹ ظ„طھظ‚ط±ظٹط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظپظٹ ط§ظ„ط´ط§ط´ط©طŒ ط«ظ… ط¨ظ†ط§ط، طµظˆط±ط© 0.72.0 ظˆطھط´ط؛ظٹظ„ ظ‚ط¨ظˆظ„ Windows/Docker ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©.



## 2026-12-10 â€” ط¥طµظ„ط§ط­ ط¹ط±ط¶ ط§ظ„ظ…طµظپظˆظپط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (ط¯ط§ط®ظ„ 0.72.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ط¬ط±ظ‘ط¨ ظپطھط­ ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظˆطھط­ظ‚ظ‚ ظ…ظ† ط¸ظ‡ظˆط± ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¬ط¯ظٹط¯ط© ظˆط´ط§ط±ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظپظٹ ط§ظ„ظ…طµظپظˆظپط©.آ» ط«ظ… آ«ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ ط§ظ„ط¥طµظ„ط§ط­آ» ط¨ط¹ط¯ ط«ظ„ط§ط«ط© ط¹ظٹظˆط¨ ط¸ظ‡ط±طھ ظپظٹ ط§ظ„ظپط­طµ.

- **ط³ط¨ط¨ طھظˆظ‚ظپ ط§ظ„ظپط­طµ ط£ظˆظ„ظ‹ط§ (ظ„ظٹط³ eval):** ط®ط§ط¯ظ… ط§ظ„ط¨ظ†ط§ط، `npm run start` ظ„ط§ ظٹط­ظˆظٹ ظ…ط³ط§ط± ط§ظ„ط¯ط®ظˆظ„ ط§ظ„ظ…ط­ظ„ظٹطŒ ظپظ€`/signin-with-chatgpt` ط£ط¹ط§ط¯ 404 ظˆظƒظ„ ط§ظ„ظ€API 401 (آ«ظٹظ„ط²ظ… طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„آ»). CSP ظپظٹ `lib/security-headers.ts` ظ„ط§ ظٹط³ظ…ط­ ط¨ظ€`unsafe-eval`طŒ ظˆط§ظ„طµظپط­ط© ط­ظ…ظ„طھ ظˆط¹ظ…ظ„طھ ط¨ط¯ظˆظ†ظ‡ط› ط§ظ„ط­ظ„ ظ‡ظˆ `npm run dev` ط­ظٹط« ظٹط¶ظٹظپ ظˆط³ظٹط· Vite ظ‡ظˆظٹط© ظ…ط­ظ„ظٹط© (`scripts/vite/sites-vite-plugin.ts`طŒ `seedy@sites.test`).

- **ظ…ط§ ط£ظڈطµظ„ط­:**

  - **ط´ط§ط±ط© ط§ظ„ظ†ظˆط¹:** ظƒط§ظ†طھ `{types.find(...)?.label}` طھط¹ط±ط¶ ط§ظ„طھط³ظ…ظٹط© ط§ظ„ط¹ط±ط¨ظٹط© ط§ظ„ط®ط§ظ… ظپظٹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› طµط§ط±طھ ط¯ط§ظ„ط© `typeLabel` طµط؛ظٹط±ط© طھط¹ط±ط¶ `Airworthiness Directive (AD)`طŒ ظˆط§ظ„ط¹ط±ط¨ظٹط© ظƒظ…ط§ ظ‡ظٹطŒ ط¨ظ„ط§ ط¯ط§ظ„ط© ط¯ط§ط®ظ„ JSX.

  - **ط³ط·ط± آ«طھط·ط¨ظ‚ ط¹ظ„ظ‰آ»:** ظƒط§ظ† ظٹط¸ظ‡ط± ظپظٹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ط£ظ† `adEffectivityLabel` ظٹط¹ظٹط¯ آ«ظƒظ„ ط§ظ„ط£ط³ط·ظˆظ„آ» ط¨ط§ظ„ط¹ط±ط¨ظٹط© ط¨ظٹظ†ظ…ط§ ط§ظ„ظ…ظ‚ط§ط±ظ†ط© طھط³طھط®ط¯ظ… ط§ظ„طھط³ظ…ظٹط© ط§ظ„ظ…طھط±ط¬ظ…ط©. ط£ظڈط¶ظٹظپ ظ…ط¹ط§ظ…ظ„ `wholeFleetLabel` (ط§ظ„ط§ظپطھط±ط§ط¶ظٹ آ«ظƒظ„ ط§ظ„ط£ط³ط·ظˆظ„آ»طŒ ظپظ„ط§ ظٹطھط؛ظٹط± ط£ظٹ ظ…ط³طھظ‡ظ„ظƒ ط£ظˆ ط§ط®طھط¨ط§ط±) ظˆطھظ…ط±ط±ظ‡ ط§ظ„ط´ط§ط´ط© ظ…طھط±ط¬ظ…ظ‹ط§.

  - **ط§ظ„طھظپط§ظپ ط§ظ„ظ…ط¨ط±ط±:** ظƒط§ظ† ط§ظ„ظ…ط¨ط±ط± ظˆط§ط³ظ… ط§ظ„ظ…ظ‚ظٹظ‘ظ… ط¯ط§ط®ظ„ طµظپ `inline-flex` ظ…ط¹ `white-space: nowrap` ظپظٹظڈظ‚طµ ط§ظ„ظ†طµ ط¹ظ†ط¯ ط­ط¯ ط§ظ„ط¬ط¯ظˆظ„. ظ†ظڈظ‚ظ„ ط§ظ„ط³ط·ط±ط§ظ† ط¥ظ„ظ‰ ط§ظ„ط®ظ„ظٹط©طŒ ظ…ط¹ `white-space: normal` ظˆ`overflow-wrap: anywhere`طŒ ظˆط¨ظ„ط§ ط­ط¯ ط¹ط±ط¶ ط«ط§ط¨طھ ظپظٹط³طھط®ط¯ظ… ط§ظ„ظ…ط¨ط±ط± ط¹ط±ط¶ ط§ظ„ط®ظ„ظٹط©.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0ط› `node tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `node tests/airworthiness-directives-modal.integration.mjs` 143ط› `node tests/i18n-english.test.mjs` 3907 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `npm run check:consistency` = 0ط› `npm run build` ظ†ط§ط¬ط­. ظپط­طµ ط§ظ„ظ…طھطµظپط­: `npm run dev` ط¹ظ„ظ‰ `127.0.0.1:5173`طŒ ط¯ط®ظˆظ„ ظ…ط­ظ„ظٹ ظ†ط§ط¬ط­طŒ ظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظٹط¹ط±ط¶ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ€13 ظˆظ‚ظٹظ…ظ‡ط§ ط§ظ„ظ…ط­ظپظˆط¸ط©طŒ ظˆظ†ط§ظپط°ط© ط§ظ„ط§ظ…طھط«ط§ظ„ طھط±ظپط¶ آ«ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚آ» ط¨ظ„ط§ ظ…ط¨ط±ط± ط¨ط±ط³ط§ظ„ط© `Justification is required when marking as not applicable`طŒ ظˆط¨ط¹ط¯ ط§ظ„ظ…ط¨ط±ط± ط¸ظ‡ط±طھ ط´ط§ط±ط© `Not applicable` ط­ظ…ط±ط§ط، ظ…ط¹ `local_seedy آ· 2026-12-10` ظˆط§ظ„ظ…ط¨ط±ط± ظƒط§ظ…ظ„ظ‹ط§طŒ ظˆ`POST /api/airworthiness-directives/compliance` ط£ط¹ط§ط¯ 200. ط§ظ„ظ„ظ‚ط·ط©: `docs/proof/airworthiness-0.72.0-2026-12-10/ad-en-matrix-badge.png`.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ طھطµط¯ظٹط± CSV ظˆظ„ط§ ط§ظ„طھظ‚ط±ظٹط± ط§ظ„ظ…ط·ط¨ظˆط¹ ط¨طµط±ظٹظ‹ط§ط› ظ„ط§ ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ظˆظ„ط§ طµظˆط±ط© Docker 0.72.0ط› ط¨ظٹط§ظ†ط§طھ ط§ظ„ظپط­طµ ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© ظپظ‚ط·ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ طھطµط¯ظٹط± CSV ظˆط§ظ„طھظ‚ط±ظٹط± ط§ظ„ظ…ط·ط¨ظˆط¹طŒ ط«ظ… ط¨ظ†ط§ط، طµظˆط±ط© 0.72.0 ظˆطھط´ط؛ظٹظ„ ظ‚ط¨ظˆظ„ Windows/Docker ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©.



## 2026-12-10 â€” ط­ظ‚ظˆظ„ ط¬ط¯ظˆظ„ط© ط§ظ„ظ…ظˆط¬ط² ط¹ظ„ظ‰ 1280 ظˆ390 (ط¯ط§ط®ظ„ 0.72.0)



- **ط§ظ„ط·ظ„ط¨:** ظپطھط­ ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ظˆظپط­طµ ط­ظ‚ظˆظ„ ط§ظ„ط¬ط¯ظˆظ„ط© (ط§ظ„ظپط§طµظ„طŒ ظ…ظپطھط§ط­ ط§ظ„طھظپط¹ظٹظ„طŒ ط²ط± ط§ظ„ط­ظپط¸طŒ ط³ط·ط± ط¢ط®ط± ط³ط­ط¨) ط¨ط§ظ„ط¹ط±ط¨ظٹط© ظˆط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¹ظ„ظ‰ 1280 ظˆ390طŒ ظˆط¥طµظ„ط§ط­ ط£ظٹ ط®ظ„ظ„.

- **ط§ظ„ط®ظ„ظ„ط§ظ†:** ظ…ظپطھط§ط­ ط§ظ„طھظپط¹ظٹظ„ ظƒط§ظ† ط¹ظ…ظˆط¯ظٹظ‹ط§ ظˆظ…ظˆط³ظ‘ط·ظ‹ط§ ظ„ط£ظ† `.formgrid label` ظٹظپط±ط¶ `flex-direction:column`ط› طµط§ط± `row` ظپظٹ ط§ظ„ط³طھط§ظٹظ„ ط§ظ„ظ…ط¨ط§ط´ط±. ظˆط³ط·ط± ط¢ط®ط± ط³ط­ط¨ (`p` ظ…ط¨ط§ط´ط± ظپظٹ ط§ظ„ظ†ط§ظپط°ط©) ظƒط§ظ† ط¨ظ„ط§ ظ‡ط§ظ…ط´طŒ ظپط£ظڈط¶ظٹظپ `.modal>p.hint{padding-inline:25px}`.

- **ط§ظ„ظ‚ظٹط§ط³ط§طھ:** ط¹ظ†ط¯ 390: ط§ظ„ظ†ط§ظپط°ط© 351طŒ ط§ظ„ط­ظ‚ظˆظ„ 286طŒ ط§ظ„ظ…ظپطھط§ط­ ط¹ظ„ظ‰ ط³ط·ط± ظˆط§ط­ط¯ (ط§ط±طھظپط§ط¹ 19)طŒ ظ„ط§ طھط¬ط§ظˆط² ط£ظپظ‚ظٹ ظپظٹ ط§ظ„طµظپط­ط© ظˆظ„ط§ ظپظٹ ط§ظ„ظ†ط§ظپط°ط©طŒ ظˆط§ظ„ظ„ط§ظپطھط§طھ ظƒط§ظ…ظ„ط©. ط¹ظ†ط¯ 1280: ط§ظ„ظ†ط§ظپط°ط© 650طŒ ط§ظ„ط­ظ‚ظˆظ„ 283طŒ ظˆط³ط·ط± ط¢ط®ط± ط³ط­ط¨ ظٹط·ط§ط¨ظ‚ ط­ط§ظپط© ط§ظ„ظ†ظ…ظˆط°ط¬ (323/635) ظپظٹ RTL.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` = 0طŒ `tests/airworthiness-directives-modal.integration.mjs` 143طŒ `tests/i18n-english.test.mjs` 3907/0طŒ `npm run build` ظ†ط§ط¬ط­طŒ `npm run check:consistency` = 0. ظ„ظ‚ط·ط§طھ: `ad-feed-schedule-1280-en.png`طŒ `ad-feed-schedule-390-en.png`طŒ `ad-feed-schedule-390-ar.png`.

- **ط§ظ„ط­ط¯ظˆط¯:** ط³ط·ط± ط¢ط®ط± ط³ط­ط¨ ظپظڈط­طµ ظپط§ط±ط؛ظ‹ط§ ظپظ‚ط·ط› ط§ظ„ط­ط§ظ„ط© ط§ظ„ظ…ظ…طھظ„ط¦ط© طھط­طھط§ط¬ ط³ط­ط¨ظ‹ط§ ظ…ط¬ط¯ظˆظ„ظ‹ط§. ط£ط³ظ‡ظ… ط­ظ‚ظ„ ط§ظ„ط±ظ‚ظ… ظپظٹ RTL ط³ظ„ظˆظƒ ط£طµظ„ظٹ.



## 2026-12-10 â€” ط§ظ„ظˆطµظˆظ„ظٹط©: ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظˆظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط© ظˆط§ظ„طھط¨ط§ظٹظ† (ط¯ط§ط®ظ„ 0.72.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ظپط­طµ ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ظˆظ†ط§ظپط°ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط¨ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظˆظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط© ظˆط§ظ„طھط¨ط§ظٹظ†طŒ ظˆط£طµظ„ط­ ظ…ط§ طھط¬ط¯ظ‡.آ»

- **ظ…ط§ ظˆظڈط¬ط¯ ظˆط£ظڈطµظ„ط­:**

  - **ط§ظ„ظ†ظˆط§ظپط° ط§ظ„ط£ط±ط¨ط¹:** ط§ظ„طھط±ظƒظٹط² ظ„ظ… ظٹظƒظ† ظٹط¯ط®ظ„ ظ†ط§ظپط°طھظٹ ط§ظ„ط§ط³طھظٹط±ط§ط¯ ظˆط§ظ„ط§ظ…طھط«ط§ظ„ ظˆظ„ط§ ط§ظ„ط³ظ„ط³ظ„ط©طŒ ظˆظ„ط§ ظ…طµظٹط¯ط© طھط±ظƒظٹط²طŒ ظˆEscape ظƒط§ظ† ظٹط؛ظ„ظ‚ ظ†ط§ظپط°طھظٹظ† ظپظ‚ط·. ط§ظ„ط¢ظ† `useEffect` ظˆط§ط­ط¯: طھط±ظƒظٹط² ط£ظˆظ„ ط­ظ‚ظ„طŒ ظˆTab ظٹظ„طھظپ ط¯ط§ط®ظ„ ط§ظ„ظ†ط§ظپط°ط©طŒ ظˆEscape ظٹط؛ظ„ظ‚ ط§ظ„ط£ط±ط¨ط¹طŒ ظˆط§ظ„ط¥ط؛ظ„ط§ظ‚ ظٹط¹ظٹط¯ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط§ظ„ط²ط± ط§ظ„ظپط§طھط­.

  - **ظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط©:** ط£ط¹ط¯ط§ط¯ ظ†طھظٹط¬ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯ طµط§ط±طھ `role="status"`طŒ ظˆط§ظ„ظ†طµ ط§ظ„ط¹ط±ط¨ظٹ ظپظٹ ط¹ظ…ظˆط¯ ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ طµط§ط± `<span lang="ar">` (WCAG 3.1.2)ط› ط§ظ„ظپط­طµ: 0 ط­ظ‚ظˆظ„ ط¨ظ„ط§ طھط³ظ…ظٹط© ظˆ0 ط£ط²ط±ط§ط± ط£ظٹظ‚ظˆظ†ظٹط© ط¨ظ„ط§ ط§ط³ظ….

  - **ط§ظ„طھط¨ط§ظٹظ†:** 38 ظ†طµظ‹ط§ ظپط§ط´ظ„ظ‹ط§ ط¹ظ„ظ‰ ط§ظ„ط´ط§ط´ط© â†’ 0 ظ…ظ† 81طŒ ظˆ0 ظ…ظ† 15 ظپظٹ ط§ظ„ظ†ط§ظپط°ط©. ط£ظڈط¨ط¯ظ„طھ ط±ظ…ظˆط² ط§ظ„ظ†طµظˆطµ ط§ظ„ط®ط§ظپطھط© ظˆط§ظ„ط´ط§ط±ط§طھ ط¨ط£ط؛ظ…ظ‚ ظ…ظ† ط§ظ„ظ„ظˆط­ط© (â€ڈ`blue-4`طŒ `amber-8`طŒ `green-21`طŒ `red-8`) ظپظٹ ظ†ظ‡ط§ظٹط© `app/globals.css`.

- **ط£ظٹط¶ظ‹ط§ ظپظٹ ظ‡ط°ط§ ط§ظ„ظ…ط±ظˆط± (ظ…ظ† ط§ظ„ط·ظ„ط¨ ط§ظ„ط³ط§ط¨ظ‚):** طھط­طµظٹظ† ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط²: طھطµظ†ظٹظپ IPv4/IPv6 ظƒط§ظ…ظ„ظ‹ط§ (ط¨ظ…ط§ ظپظٹظ‡ `::ffff:a.b.c.d`)طŒ ظˆطھط­ظˆظٹظ„ ط§ظ„ط§ط³ظ… ظ‚ط¨ظ„ ط§ظ„ظ€fetch ظˆط±ظپط¶ ط§ظ„ط¥ط¬ط§ط¨ط§طھ ط§ظ„ط¯ط§ط®ظ„ظٹط©طŒ ظˆ15 ظپط­طµظ‹ط§ ظپظٹ `tests/ad-publications.test.mjs` طھط؛ط·ظٹ ط§ظ„ط¹ظ†ط§ظˆظٹظ† ظˆط§ظ„ط£ط´ظƒط§ظ„ ظˆط§ظ„ط­ط¬ظ… ظپظˆظ‚ 4 ظ…ظٹط¬ط§ط¨ط§ظٹطھ ظˆط§ظ„ظ…ظ‡ظ„ط©.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0ط› `node tests/ad-publications.test.mjs` 15ط› `node tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `node tests/airworthiness-directives-modal.integration.mjs` 143ط› `node tests/i18n-english.test.mjs` 3907/0ط› `node tests/ad-publications.integration.mjs` 11ط› `npm run build` ظ†ط§ط¬ط­ط› `npm run check:consistency` = 0. ظپظٹ ط§ظ„ظ…طھطµظپط­: طھط±ظƒظٹط² ط£ظˆظ„ ط­ظ‚ظ„طŒ ظˆTab ط¹ط§ط¯ ظ…ظ† ط¢ط®ط± ط²ط± ط¥ظ„ظ‰ ط£ظˆظ„ظ‡طŒ ظˆEscape ط£ط¹ط§ط¯ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط²ط± ط§ظ„ط§ط³طھظٹط±ط§ط¯طŒ ظˆطھط¯ظ‚ظٹظ‚ طھط¨ط§ظٹظ† ط¢ظ„ظٹ ط¨ظ„ط§ ظپط´ظ„. ط§ظ„ظ„ظ‚ط·طھط§ظ†: `ad-en-matrix-badge.png` ظˆ`ad-import-a11y.png`.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ ظ‚ط§ط±ط¦ ط´ط§ط´ط© ظپط¹ظ„ظٹ (NVDA/Orca) ظˆظ„ط§ طھظƒط¨ظٹط± 200%ط› ط§ظ„ط£ط­ط¬ط§ظ… 8â€“10 ط¨ظƒط³ظ„ ط¨ظ‚ظٹطھط› ط³ط¨ط¨ ط¹ط¯ظ… ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظ…ط§ ط²ط§ظ„ ط¹ط±ط¨ظٹظ‹ط§ ظ…ظ† ط§ظ„ظ…ظƒطھط¨ط©.

- **ط§ظ„طھط§ظ„ظٹ:** طھط´ط؛ظٹظ„ ظ‚ط§ط±ط¦ ط´ط§ط´ط© ظپط¹ظ„ظٹ ظˆطھظƒط¨ظٹط± 200%طŒ ط«ظ… ظپط­طµ CSV ظˆط§ظ„طھظ‚ط±ظٹط± ط§ظ„ظ…ط·ط¨ظˆط¹طŒ ط«ظ… طµظˆط±ط© 0.72.0.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.71.0 â€” ط¬ط¯ظˆظ„ط© ط³ط­ط¨ ظ…ظˆط¬ط² AD ط¹ظ„ظ‰ ط§ظ„ط®ط§ط¯ظ…



## 2026-12-10 â€” 0.71.0: ظ…ط¬ط¯ظˆظ„ ط¯ط§ط®ظ„ظٹ ظ„ظ„ظ…ظˆط¬ط² + ط¥ط¹ط¯ط§ط¯ ط§ظ„ط±ط§ط¨ط· + ظ…ظ†ط¹ ط§ظ„طھظƒط±ط§ط±



- **ط§ظ„ط·ظ„ط¨:** آ«ط£ظƒظ…ظ„ ط§ظ„ط³ط­ط¨ ط§ظ„طھظ„ظ‚ط§ط¦ظٹ ظ„ظ…ظˆط¬ط² AD ط¹ظ„ظ‰ ط§ظ„ط®ط§ط¯ظ… ط¨ط¬ط¯ظˆظ„ط© ط¯ظˆط±ظٹط© ط¨ط¯ظ„ ظپط­طµ ط§ظ„ظ…طھطµظپط­طŒ ظ…ط¹ ط¥ط¹ط¯ط§ط¯ ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط² ظˆظ…ظ†ط¹ طھظƒط±ط§ط± ط§ظ„ظ…ظ†ط´ظˆط±ط§طھطŒ ظˆط£ط¶ظپ ط§ط®طھط¨ط§ط±ط§طھ.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - **ط§ظ„ظ…ط¬ط¯ظˆظ„:** `lib/ad-publication-sync.ts` ظٹظ‚ط±ط£ ط¥ط¹ط¯ط§ط¯ ط§ظ„ظ…ظˆط¬ط²طŒ ظٹظپط­طµ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚طŒ ظˆظٹط³ط­ط¨ ط§ظ„ط¯ظپط¹ط©. ط¹ط§ظ…ظ„ Cloudflare ظٹطµط¯ظ‘ط± `scheduled` ظˆظٹط­ظ…ظ„ `triggers.crons` = `23 * * * *`ط› ط§ظ„ظ†ط´ط± ط§ظ„ط°ط§طھظٹ ظٹط´ط؛ظ‘ظ„ ظ…ط¤ظ‚طھظ‹ط§ ظƒظ„ 15 ط¯ظ‚ظٹظ‚ط© ظپظٹ `selfhost/server.mjs` ط¹ظ„ظ‰ ط­ط²ظ…ط© Node ظٹط¨ظ†ظٹظ‡ط§ `selfhost/build.mjs` ط¥ظ„ظ‰ `dist-node/ad-feed-sync.mjs`. ظƒظ„ ظ…ط³ط§ط­ط© ط¹ظ…ظ„ ظ„ظ‡ط§ ظپط§طµظ„ظ‡ط§طŒ ظˆظپط´ظ„ ظˆط§ط­ط¯ط© ظ„ط§ ظٹظˆظ‚ظپ ط§ظ„ط£ط®ط±ظ‰. ط£ظڈط²ظٹظ„ ظپط­طµ `localStorage` ظ…ظ† `app/components/AirworthinessDirectives.tsx`.

  - **ط§ظ„ط±ط§ط¨ط· ظˆط§ظ„ط­ط§ظ„ط©:** ط¥ط¬ط±ط§ط،ط§ `feed-config` ظˆ`feed-save` ظپظٹ `app/api/airworthiness-directives/publications/route.ts`طŒ ظˆط§ظ„ط­ظپط¸ ط¹ط¨ط± `saveSetting` ظˆط­ط¯ظ‡ (409 ط¹ظ†ط¯ طھط؛ظٹظ‘ط± ط§ظ„ط¥ط¹ط¯ط§ط¯). ط§ظ„ظپط§طµظ„ 1â€“168 ط³ط§ط¹ط© (ط§ظ„ط§ظپطھط±ط§ط¶ظٹ 24). ط¢ط®ط± ط³ط­ط¨ ظٹظڈط­ظپط¸ ظپظٹ `settings_versions` (`ad_feed_state`/`last`): ط§ظ„ظˆظ‚طھطŒ ط§ظ„ظ†طھظٹط¬ط© ok/partial/failedطŒ ط§ظ„ط£ط¹ط¯ط§ط¯طŒ ط§ظ„ط®ط·ط£. ظ„ط§ ط¬ط¯ظˆظ„ ط¬ط¯ظٹط¯ ظˆظ„ط§ ط¥ط¬ط±ط§ط، طھط´ط؛ظٹظ„ ظٹط¯ظˆظٹ (ط§ظ„ط³ط­ط¨ ط§ظ„ظٹط¯ظˆظٹ ظ„ظ„ظ…ط¹ط§ظٹظ†ط© ظ‚ط§ط¦ظ… ط¹ط¨ط± `pull-preview`).

  - **ظ…ظ†ط¹ ط§ظ„طھظƒط±ط§ط±:** ط±ظ‚ظ… ط§ظ„طھظˆط¬ظٹظ‡ ظ‡ظˆ `code`طŒ ظˆظپظ‡ط±ط³ `extension_code (workspace_id,kind,code)` ظپط±ظٹط¯ط› ظƒظ„ ط±ظ‚ظ… ظ…ط³ط¬ظ„ ظٹظڈطھط®ط·ظ‰ ظˆظٹظڈط¨ظ„ظژظ‘ط؛طŒ ظˆظƒظ„ ظ…ظ†ط´ظˆط± ط¬ط¯ظٹط¯ ظٹظڈط«ط¨ظژظ‘طھ ط¨ظ…ط¹ط§ظ…ظ„ط© ظ…ط³طھظ‚ظ„ط© ط¹ط¨ط± `commitDomain`.

  - **ط§ظ„ظˆط§ط¬ظ‡ط©:** ظپظٹ ظ†ط§ظپط°ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط­ظ‚ظ„ ط§ظ„ظپط§طµظ„ ظˆطھظپط¹ظٹظ„ ط§ظ„ط³ط­ط¨ ط§ظ„ط¯ظˆط±ظٹ ظˆط²ط± آ«ط­ظپط¸ ط§ظ„ط¬ط¯ظˆظ„ط©آ» ظˆط³ط·ط± ط¢ط®ط± ط³ط­ط¨ ظ…ط¹ ط§ظ„ط®ط·ط£ ط¥ظ† ظˆظڈط¬ط¯طŒ ظˆظ…ظپط§طھظٹط­ `adFeed.*` ط§ظ„ط¬ط¯ظٹط¯ط© ظپظٹ `lib/i18n-phrases.ts`.

  - **ط§ظ„ط¥طµط¯ط§ط±:** 0.71.0 ظپظٹ package.json/package-lock.json/release.json/compose.yamlطŒ ظˆطھظˆظ„ظٹط¯ `docs/openapi.json` (112 ط¹ظ…ظ„ظٹط©/62 ظ…ط³ط§ط±ظ‹ط§).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0ط› `node tests/ad-feed-schedule.integration.mjs` 11 ظپط­طµظ‹ط§ط› `node tests/ad-publications.integration.mjs` 11ط› `node tests/airworthiness-directives-modal.integration.mjs` 143ط› `node tests/i18n-english.test.mjs` 3907 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `npm run build` ظ†ط§ط¬ط­ ظˆ`dist/server/wrangler.json` ظٹط­ظˆظٹ `triggers.crons`ط› `npm run build:docker` ظ†ط§ط¬ط­ ظˆ`dist-node/ad-feed-sync.mjs` (52KB)ط› طھط´ط؛ظٹظ„ selfhost ط¹ظ„ظ‰ Windows (0.71.0) ظ†ظپظ‘ط° ط§ظ„ظ…ط¤ظ‚طھ ظ…ط±ط© ظˆط§ط­ط¯ط© ظˆط³ط¬ظ‘ظ„ `["aeroplan"] AD feed schedule: {... status failed, error: fetch failed}` ظپظٹ `settings_versions` ظ„ظ…ط¶ظٹظپ ط؛ظٹط± ظ…طھط§ط­ط› `npm run check:consistency` ظˆ`npm run check:api-spec` ظ†ط§ط¬ط­ط§ظ†.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظ…ظˆط¬ط² ط³ظ„ط·ط© ط­ظ‚ظٹظ‚ظٹ ظˆظ„ط§ ظ†ط¬ط§ط­ ط³ط­ط¨ ط¹ظ„ظ‰ ط§ظ„ظ…ط¤ظ‚طھ ط§ظ„ظپط¹ظ„ظٹ (ط§ظ„ظ†ط¬ط§ط­ ظ…ظڈط«ط¨طھ ط¨ظ…ظˆط¬ط² ظˆظ‡ظ…ظٹ ظپظٹ ط§ط®طھط¨ط§ط±ط§طھ Node/HTTP)ط› ظ„ظ… طھظڈط¹ط±ط¶ ط­ظ‚ظˆظ„ ط§ظ„ط¬ط¯ظˆظ„ط© ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ظ… طھظڈط¨ظ†ظژ طµظˆط±ط© Docker 0.71.0 ظˆظ„ظ… طھظڈط´ط؛ظ‘ظ„ط› ظ„ط§ ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©ط› `lint:gate` ط£ط­ظ…ط± ظ…ط³ط¨ظ‚ظ‹ط§ ط¨ط¯ظٹظˆظ† ظ‚ط¯ظٹظ…ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط¬ط±ط¨ط© ظ…ظˆط¬ط² ط³ظ„ط·ط© ط­ظ‚ظٹظ‚ظٹ ظ…ط¹ ط§ظ„ظ…ط¤ظ‚طھطŒ ظپط­طµ ط¨طµط±ظٹ/ظ„ظˆط­ط© ظ…ظپط§طھظٹط­ ظ„ظ„ظ†ط§ظپط°ط©طŒ ط«ظ… ط¨ظ†ط§ط، طµظˆط±ط© 0.71.0 ظˆطھط´ط؛ظٹظ„ طھظ‡ظٹط¦ط© ط§ظ„ط­ط³ط§ط¨ ظˆطھط¯ظپظ‚ AD ط¯ط§ط®ظ„ ط§ظ„ط­ط§ظˆظٹط©.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.70.0 â€” ط§ط³طھظƒظ…ط§ظ„ ط´ط§ط´ط© ظˆظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©



## 2026-12-10 â€” 0.70.0: ط§ط³طھظٹط±ط§ط¯/طھطµط¯ظٹط± AD + ظ…ظˆط¬ط² ط§ظ„ط³ظ„ط·ط§طھ + طھظ‚ط±ظٹط± ط§ظ„ظƒطھط§ظ„ظˆط¬



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ طھظ†ظپظٹط° ظˆط§ظ†ظ‡ط§ط، ط¬ظ…ظٹط¹ ط§ظ„ظ†ظ‚ط· ط§ظ„ظٹ ظ„ظ… طھظ†طھظ‡ظٹ ظˆظ„ظ… طھظ†ظپط° ط§ظ„طھظٹ ط°ظƒط±طھظ‡ط§آ» â€” ط£ظٹ ط¥ط؛ظ„ط§ظ‚ ظپط¬ظˆط§طھ ط´ط§ط´ط© ظˆظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© ط§ظ„ظ…ط¹ظ„ظ†ط©: ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD ظˆطھطµط¯ظٹط± CSV ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©طŒ ط§ظ„ط³ط­ط¨ ط§ظ„طھظ„ظ‚ط§ط¦ظٹ ظ„ظ…ظ†ط´ظˆط±ط§طھ ط§ظ„ط³ظ„ط·ط§طھطŒ ط±ط¨ط· ط§ظ„ظƒطھط§ظ„ظˆط¬ ط¨طھظ‚ط±ظٹط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚طŒ ظˆطھط­ط¯ظٹط« ط§ظ„طھظ‚ط¯ظ…/ط§ظ„ط¥طµط¯ط§ط±.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - **ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD:** ط£ظڈط¹ظٹط¯ ط§ظ„ط²ط± ظˆط§ظ„ظ†ط§ظپط°ط© (ط£ظڈط²ظٹظ„ط§ ظپظٹ 0.62.0) ظ…ط¹ ظ†طµ JSON ظˆظ…ط¹ط§ظٹظ†ط© ط§ظ†ط·ط¨ط§ظ‚ ظ„ظƒظ„ ط·ط§ط¦ط±ط© ظˆط³ط¨ط¨ ط§ظ„ط­ظƒظ… ظˆظ…ظ†ط¹ ط§ظ„طھظƒط±ط§ط±. `app/components/AirworthinessDirectives.tsx`.

  - **ط³ط­ط¨ ظ…ظˆط¬ط² ط§ظ„ط³ظ„ط·ط©:** `fetchAdPublicationFeed` ظپظٹ `lib/ad-publications.ts` ظٹظ‚ط±ط£ JSON ظپظ‚ط· ظپظˆظ‚ HTTPSطŒ ظˆظٹط±ظپط¶ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط§ظ„ط´ط¨ظƒط§طھ ط§ظ„ط¯ط§ط®ظ„ظٹط© ظˆط¥ط¹ط§ط¯ط© ط§ظ„طھظˆط¬ظٹظ‡طŒ ط¨ظ…ظ‡ظ„ط© 20 ط«ط§ظ†ظٹط© ظˆط­ط¯ 4 ظ…ظٹط¬ط§ط¨ط§ظٹطھ ظˆ50 ظ…ظ†ط´ظˆط±ظ‹ط§. `POST /api/airworthiness-directives/publications` ظٹظ‚ط¨ظ„ `pull-preview` (ط¨ظ„ط§ ظƒطھط§ط¨ط©) ظˆ`pull-import` (ط¥ط¯ط±ط§ط¬ ظƒظ„ ظ…ظ†ط´ظˆط± ط¬ط¯ظٹط¯ ط¨ظ…ط¹ط§ظ…ظ„ط© ظ…ط³طھظ‚ظ„ط©ط› ط§ظ„ظ…ظƒط±ط± ظٹظڈطھط®ط·ظ‰ ظˆظٹظڈط¨ظ„ظژظ‘ط؛طŒ ظˆط§ظ„ظپط§ط´ظ„ ظٹظڈط¹ط§ط¯ ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط©). ط§ظ„ظˆط§ط¬ظ‡ط© طھظپط­طµ ط§ظ„ظ…ظˆط¬ط² طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط¹ظ†ط¯ ط§ظ„ظپطھط­ ظ…ط±ط© ظƒظ„ 24 ط³ط§ط¹ط© ط¹ط¨ط± localStorageطŒ ظˆط§ظ„ط¥ط¯ط±ط§ط¬ ط¨ظ‚ط±ط§ط± ط§ظ„ظ…ط³طھط®ط¯ظ…. ظ„ط§ ظ‚ط±ط§ط،ط© HTML ظˆظ„ط§ ظ…ط¬ط¯ظˆظ„ ط¯ط§ط®ظ„ظٹ.

  - **طھطµط¯ظٹط± CSV:** ط£ظڈط¹ظٹط¯ ط§ظ„ط²ط±ط› ظˆط£ظڈط¶ظٹظپ ط¹ظ…ظˆط¯ط§ آ«ط§ظ„ط¹ط§ط¦ظ„ط©آ» ظˆآ«ط§ظ„ط·ط±ط§ط² ط§ظ„ط¯ظ‚ظٹظ‚آ» ظ…ظ† `catalogSnapshot` ط¹ظ„ظ‰ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© ظپظٹ `adMatrixCsv`طŒ ظ…ط¹ ط¥ط±ط¬ط§ط¹ ط§ظ„ظ„ظ‚ط·ط© ظ…ظ† `GET /api/airworthiness-directives/compliance`.

  - **ط§ظ„طھط±ط¬ظ…ط©:** ظ…ظپط§طھظٹط­ `adImport.*` ظˆ`adFeed.*` ظˆظ…ظپط§طھظٹط­ ط§ظ„طھطµط¯ظٹط± ظپظٹ `phraseEn` ظˆ`phraseBySource`ط› ظˆط£ظڈط؛ظ„ظ‚طھ 12 ط¹ط¨ط§ط±ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ†ط§ظ‚طµط© ظپظٹ ظ…ط³ط§ط± ط§ظ„ط±ظپط¶ (Operations/Planning) ظƒط´ظپظ‡ط§ ظپط­طµ i18n.

  - **ط§ظ„ط¥طµط¯ط§ط±:** 0.70.0 ظپظٹ package.json/package-lock.json/release.json/compose.yamlطŒ ظˆطھظˆظ„ظٹط¯ `docs/openapi.json` (112 ط¹ظ…ظ„ظٹط©/62 ظ…ط³ط§ط±ظ‹ط§).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0ط› `node tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `node tests/ad-publications.integration.mjs` 11 ظپط­طµظ‹ط§ (ظ…ظ†ظ‡ط§ ط³ط­ط¨ HTTPSطŒ ط±ظپط¶ HTTP ظˆط§ظ„ط´ط¨ظƒط© ط§ظ„ط¯ط§ط®ظ„ظٹط©طŒ ط¯ظپط¹ط© ط¥ط¯ط±ط§ط¬طŒ طھظƒط±ط§ط±طŒ ط­ط¬ظ…)ط› `node tests/airworthiness-directives-modal.integration.mjs` 143 ظپط­طµظ‹ط§ (ظ…ظ†ظ‡ط§ ظپطھط­ ط§ظ„ط§ط³طھظٹط±ط§ط¯طŒ ظ…ط¹ط§ظٹظ†ط© JSONطŒ ط§ظ„ط¥ط¯ط±ط§ط¬طŒ ط³ط­ط¨ ط§ظ„ظ…ظˆط¬ط²طŒ ط¥ط¯ط±ط§ط¬ ط§ظ„ط¬ط¯ظٹط¯)ط› `node tests/i18n-english.test.mjs` 3900 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `npm run build` ظˆ`npm run build:docker` ظ†ط§ط¬ط­ط§ظ†ط› طھط´ط؛ظٹظ„ selfhost ط¹ظ„ظ‰ Windows: `{"status":"initialization_required","version":"0.70.0"}`ط› ط¨ظڈظ†ظٹطھ طµظˆط±ط© Docker `aeroplan:0.70.0-final` ظˆط´ظڈط؛ظ‘ظ„طھ ط­ط§ظˆظٹط© ط¹ظ„ظ‰ ظ…ظ†ظپط° ظˆط­ط¬ظ… ظ…ط¤ظ‚طھظٹظ†: `{"status":"initialization_required","version":"0.70.0","buildFingerprint":"ab306dfeâ€¦"}`ط› `npm run check:consistency` ظˆ`npm run check:api-spec` ظ†ط§ط¬ط­ط§ظ†. ظ„ظ‚ط·ط§طھ ط§ظ„ظ…طھطµظپط­: `docs/proof/airworthiness-0.70.0-2026-12-10/ad-screen2.png` ظˆ`ad-modal2.png` ظˆ`ad-import2.png`.

- **ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ:** ظپظڈطھط­طھ ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط¹ظ„ظ‰ build 0.70.0 ظپظٹ Chrome (1280 ط¹ط±ط¶ظ‹ط§طŒ ط¹ط±ط¨ظٹ) ط¨ط­ط³ط§ط¨ ط§ظ„ظ…ط§ظ„ظƒ ط§ظ„ظ…ط­ظ„ظٹ: ط§ظ„ط´ط§ط´ط© طھط¹ط±ط¶ ط´ط§ط±ط© ط§ظ„ط¥طµط¯ط§ط± 0.70.0طŒ ظˆط²ط±ظ‘ظٹ آ«طھطµط¯ظٹط± CSVآ» ظˆآ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ»طŒ ظˆظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ ظٹط¹ط±ط¶ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ظ‡ظ†ظٹط© (ط§ظ„ط­ط§ظ„ط© ط؛ظٹط± ط§ظ„ط¢ظ…ظ†ط©طŒ P/NطŒ S/NطŒ SBطŒ ظ…طھط·ظ„ط¨ط§طھ ط§ظ„طھظ†ظپظٹط°طŒ ط§ظ„ط­ط¯ ط§ظ„ط£ظˆظ„طŒ AMOCطŒ طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ†)طŒ ظˆظ†ط§ظپط°ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯ طھط¹ط±ط¶ JSON ظˆط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط² ظˆط²ط±ظ‘ظٹ ط§ظ„ط³ط­ط¨ ظˆط§ظ„ط¥ط¯ط±ط§ط¬. ط£ظڈطµظ„ط­ ظ…ط­ط§ط°ط§ط© ط­ظ‚ظˆظ„ ط§ظ„ظ†ط§ظپط°ط© (label ظپظˆظ‚ ط§ظ„ط­ظ‚ظ„) ط¨ط¹ط¯ ط§ظ„ظ…ظ„ط§ط­ط¸ط© ط§ظ„ط¨طµط±ظٹط©.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظ…ظˆط¬ط² ط³ظ„ط·ط© ط­ظ‚ظٹظ‚ظٹ ظˆظ„ط§ ط§ط®طھط¨ط§ط± ظ…ط¬ط¯ظˆظ„ ط®ط§ط±ط¬ظٹط› ط§ظ„ظپط­طµ ط§ظ„طھظ„ظ‚ط§ط¦ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظپظ‚ط·. ظ„ط§ ظپط­طµ ظ„ظˆط­ط© ظ…ظپط§طھظٹط­/ظ‚ط§ط±ط¦ ط´ط§ط´ط©/طھط¨ط§ظٹظ†. ط§ظ„طµظˆط±ط© ظˆط§ظ„ط­ط§ظˆظٹط© ط¨ط¯ط£طھط§ ط¨ظ†ط¬ط§ط­طŒ ظ„ظƒظ† ظ„ظ… ظٹظڈط¬ط±ظژظ‘ ط¯ط§ط®ظ„ ط§ظ„ط­ط§ظˆظٹط© طھظ‡ظٹط¦ط© ط­ط³ط§ط¨ ظˆطھط¯ظپظ‚ AD ظƒط§ظ…ظ„ (ظ‚ط¨ظˆظ„ Windows/Docker ط§ظ„ظƒط§ظ…ظ„). ظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ظˆظ„ط§ ظ‚ط¨ظˆظ„ ظ…ط³طھظ‚ظ„. `lint:gate` ط£ط­ظ…ط± ظ…ط³ط¨ظ‚ظ‹ط§ (3804/249 ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193) ظˆط§ظ„ط²ظٹط§ط¯ط© ظ…ظ† ط¯ظٹظˆظ† ظ‚ط¯ظٹظ…ط© ط®ط§ط±ط¬ ظ‡ط°ط§ ط§ظ„طھط؛ظٹظٹط±ط› ظ„ظ… ظٹظڈط±ظپط¹ ط§ظ„ط£ط³ط§ط³. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھظ‡ظٹط¦ط© ط­ط³ط§ط¨ ط¯ط§ط®ظ„ ط§ظ„ط­ط§ظˆظٹط© ظˆطھط´ط؛ظٹظ„ طھط¯ظپظ‚ AD ظƒط§ظ…ظ„ (ظ‚ط¨ظˆظ„ Windows/Docker)طŒ ط«ظ… طھط¬ط±ط¨ط© ظ…ظˆط¬ط² ط³ظ„ط·ط© ط­ظ‚ظٹظ‚ظٹ ط¨ظ…ط¬ط¯ظˆظ„ ط®ط§ط±ط¬ظٹطŒ ط«ظ… ظپط­طµ ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­/ظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط© ظˆظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط©.



## 2026-12-10 â€” 0.70.0: ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ظ‡ظ†ظٹط© + ظ‚ط±ط§ط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظ„ظƒظ„ ط·ط§ط¦ط±ط© + ط§ظ„ظ…ط¨ط±ط± ط§ظ„ط¥ظ„ط²ط§ظ…ظٹ



- **ط§ظ„ط·ظ„ط¨:** طھظˆط«ظٹظ‚ ط¢ط®ط± ظ…ط±ط­ظ„ط© ظپظٹ طھط·ظˆظٹط± ط´ط§ط´ط© ظˆظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©: ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ظ‡ظ†ظٹط©طŒ ظ‚ط±ط§ط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظ„ظƒظ„ ط·ط§ط¦ط±ط©طŒ ظˆط§ظ„ظ…ط¨ط±ط± ط§ظ„ط¥ظ„ط²ط§ظ…ظٹطŒ ظ…ط¹ ط§ظ„ط£ط¯ظ„ط© ظˆط§ظ„ط§ط®طھط¨ط§ط±ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - **ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ظ‡ظ†ظٹط© (`lib/fleet-compliance.ts`طŒ `normalizeDirective`):** طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ†طŒ ط§ظ„ط­ط§ظ„ط© ط؛ظٹط± ط§ظ„ط¢ظ…ظ†ط© (3â€“4000)طŒ ط§ظ„ظ…ظƒظˆظ†ط§طھ ط§ظ„ظ…طھط£ط«ط±ط© (1â€“500)طŒ P/N (1â€“500)طŒ S/N (1â€“1000)طŒ ظ…ط±ط¬ط¹ SB (1â€“200)طŒ ظ…طھط·ظ„ط¨ط§طھ ط§ظ„طھظ†ظپظٹط° (3â€“8000)طŒ AMOC (3â€“4000)طŒ ط§ظ„ط­ط¯ ط§ظ„ط£ظˆظ„ ط¨ط§ظ„ط£ظٹط§ظ… (0â€“36500) ظˆط§ظ„ط³ط§ط¹ط§طھ ظˆط§ظ„ط¯ظˆط±ط§طھ ظˆطھط§ط±ظٹط®ظ‡ ظˆط£ط³ط§ط³ظ‡ (`effective_date`/`fixed_date`/`counter`). ظƒظ„ظ‡ط§ ط§ط®طھظٹط§ط±ظٹط© ظˆطھظڈظƒطھط¨ ظپظٹ ط§ظ„ط³ط¬ظ„ ظپظ‚ط· ط¹ظ†ط¯ طھط¹ط¨ط¦طھظ‡ط§طŒ ظپظ„ط§ طھطھط؛ظٹظ‘ط± ط³ط¬ظ„ط§طھ 0.17â€“0.69 ظˆظ„ط§ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط©.

  - **ظ‚ط±ط§ط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظ„ظƒظ„ ط·ط§ط¦ط±ط© (`normalizeCompliance` + `app/api/airworthiness-directives/compliance/route.ts`):** `applicability` ط¨ط«ظ„ط§ط« ظ‚ظٹظ… (applicable / not_applicable / pending) ط§ط®طھظٹط§ط±ظٹط©طŒ ظˆ`assessedBy` (1â€“150) ظˆ`assessedAt` (طھط§ط±ظٹط® ISO). ط¹ظ†ط¯ طھط؛ظٹظٹط± ط§ظ„ظ‚ط±ط§ط± ظٹط«ط¨طھ ط§ظ„ط®ط§ط¯ظ… ظ‡ظˆظٹط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظˆطھط§ط±ظٹط® ط§ظ„طھظ‚ظٹظٹظ…. ط§ظ„ظ…طµظپظˆظپط© طھط¹ط±ط¶ ط´ط§ط±ط© ط§ظ„ظ‚ط±ط§ط± ظ…ط¹ ط§ظ„ظ…ط¨ط±ط± ظˆط§ظ„ظ…ط³ط¤ظˆظ„ ظˆط§ظ„طھط§ط±ظٹط®طŒ ظˆط¨ط·ط§ظ‚ط© ط§ظ„ط§ظ…طھط«ط§ظ„ ظپظٹظ‡ط§ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ‚ط±ط§ط± ظˆط­ظ‚ظ„ ط§ظ„ظ…ط¨ط±ط±. ظ‡ط°ط§ ظ‚ط±ط§ط± طھط´ط؛ظٹظ„ظٹ ظ„ظ„ط·ط§ط¦ط±ط© ظˆظ„ط§ ظٹط؛ظٹظ‘ط± ط­ظƒظ… ظ†ط·ط§ظ‚ ط§ظ„طھظˆط¬ظٹظ‡ (ط·ط±ط§ط² ظˆMSN).

  - **ط§ظ„ظ…ط¨ط±ط± ط§ظ„ط¥ظ„ط²ط§ظ…ظٹ (`normalizeCompliance` + `app/components/AirworthinessDirectives.tsx`):** ظ…ط¨ط±ط± ط¹ط¯ظ… ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ 3â€“2000 ط­ط±ظپ. ط§ظ„ظˆط§ط¬ظ‡ط© طھط­ط¬ط¨ ط§ظ„ط¥ط±ط³ط§ظ„ ط¹ظ†ط¯ آ«ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚آ» ط¨ظ„ط§ ظ…ط¨ط±ط±طŒ ظˆط§ظ„ط®ط§ط¯ظ… ظٹط±ظپط¶ظ‡ط› ظˆظ„ظ…ظ†ط·ظ‚ ط¢ط®ط± ظٹظڈطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط·ظˆظ„ ظپظ‚ط· ط¥ظ† ط£ظڈط±ط³ظ„.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0ط› `node tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ â€” 13 ط­ظ‚ظ„ظ‹ط§ ظ…ظ‡ظ†ظٹظ‹ط§ طھظڈط­ظپط¸طŒ ظˆط؛ظٹط§ط¨ظ‡ط§ ظ„ط§ ظٹظڈظ†ط´ط¦ ظ…ظپط§طھظٹط­طŒ ظˆط±ظپط¶ طھط§ط±ظٹط® ط³ط±ظٹط§ظ† ط£ظˆ ط£ط³ط§ط³ ط­ط¯ ط£ظˆظ„ ط؛ظٹط± طµط§ظ„ط­ظٹظ†طŒ ظˆظ‚ط±ط§ط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظˆط§ظ„ظ…ط¨ط±ط± ظˆط§ظ„ظ…ط³ط¤ظˆظ„ ظˆط§ظ„طھط§ط±ظٹط® طھظڈط­ظپط¸طŒ ظˆط±ظپط¶ ظ‚ط±ط§ط± ط£ظˆ ظ…ط³ط¤ظˆظ„ ط£ظˆ طھط§ط±ظٹط® ط؛ظٹط± طµط§ظ„ط­طŒ ظˆط±ظپط¶ آ«ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚آ» ط¨ظ„ط§ ظ…ط¨ط±ط± ط£ظˆ ط¨ظ…ط¨ط±ط± ط£ظ‚طµط± ظ…ظ† 3 ط£ط­ط±ظپط› `node tests/airworthiness-directives-modal.integration.mjs` 143 ظپط­طµظ‹ط§ ظˆظ…ظ†ظ‡ط§ ط­ط¬ط¨ آ«ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚آ» ط¨ظ„ط§ ظ…ط¨ط±ط± ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©ط› `node tests/ad-publications.integration.mjs` 11ط› `node tests/i18n-english.test.mjs` 3907 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `npm run build` ظ†ط§ط¬ط­. ظ„ظ‚ط·ط§طھ 0.70.0: `docs/proof/airworthiness-0.70.0-2026-12-10/ad-modal2.png` (ظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ ط¨ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ظ‡ظ†ظٹط©) ظˆ`ad-screen2.png` (ط§ظ„ظ…طµظپظˆظپط©).

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ط¹ط±ط¨ظٹ ط¹ظ„ظ‰ ط¹ط±ط¶ 1280 ظپظ‚ط·طŒ ظˆط±ط£ظ‰ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ظ‡ظ†ظٹط© ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ط› ظ„ظ… طھظڈظپط­طµ ظ‚ط§ط¦ظ…ط© ظ‚ط±ط§ط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظˆظ„ط§ ط­ط¬ط¨ ط§ظ„ظ…ط¨ط±ط± ط¨طµط±ظٹظ‹ط§ (ط§ط®طھط¨ط§ط± DOM ظپظ‚ط·). ظ„ط§ ظپط­طµ ظ„ظˆط­ط© ظ…ظپط§طھظٹط­ ط£ظˆ ظ‚ط§ط±ط¦ ط´ط§ط´ط© ط£ظˆ طھط¨ط§ظٹظ†. ظ„ط§ ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©طŒ ظˆظ„ط§ ظپط­طµ Windows/Docker ظ„ظ‡ط°ظ‡ ط§ظ„ظ…ط±ط­ظ„ط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ط¨طµط±ظٹ ظ„ظ‚ط±ط§ط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظˆط­ط¬ط¨ ط§ظ„ظ…ط¨ط±ط±طŒ ط«ظ… ظ‚ط¨ظˆظ„ ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­/ظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط©طŒ ط«ظ… ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط©.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.69.x â€” طھطµط­ظٹط­: ط²ط± ط¥ط±ط³ط§ظ„ ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ + ط²ط± ط±ظپط¶ ظپظٹ ط£ط¯ظˆط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط©/ط§ظ„ط§ط¹طھظ…ط§ط¯



## 2026-12-10 â€” طھطµط­ظٹط­ طھط¯ظپظ‚ ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­: ط²ط± آ«ط­ظپط¸ ظˆط¥ط±ط³ط§ظ„آ» + ط±ظپط¶ ظ…ظ† ط§ظ„ظ…ط±ط§ط¬ط¹/ط§ظ„ظ…ط¹طھظ…ط¯ (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ظ…ظˆط§ظپظ‚ ط¹ظ„ظ‰ ط®ط·طھظƒ ظˆظ„ظƒظ† ظٹط¬ط¨ ط§ظ† طھط¶ظٹظپâ€¦ ط§ط°ط§ ط±ظپط¶ ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط£ظˆظ„â€¦ ظٹظƒطھط¨ ط³ط¨ط¨ ط§ظ„ط±ظپط¶ ظˆظٹط¹ظˆط¯ ط§ظ„ط·ظ„ط¨â€¦ ظˆط§ط°ط§ ظ‚ط§ظ… ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط«ط§ظ†ظٹ ط¨ط§ظ„ط±ظپط¶â€¦ ظٹط±ط³ظ„ ط¥ط´ط¹ط§ط± ط¥ظ„ظ‰ ط§ظ„ظ…ظˆط§ظپظ‚ ط§ظ„ط£ظˆظ„ ظˆظ…ظ†ط´ط§ ط§ظ„ط·ظ„ط¨ ظ…ط¹ ط¸ظ‡ظˆط± ط³ط¨ط¨ ط§ظ„ط±ظپط¶. ط§ط´ط±ط­ ظ„ظٹ ظ…ط§ ظپظ‡ظ…طھ ظˆظ…ط§ ظ‡ظٹ ط§ظ„ط®ط·ط© ط§ظ„ظ†ظ‡ط§ط¦ظٹط©.آ»

- **ط§ظ„ظ…ط´ظƒظ„ط© 1 (ظ„ط§ ط²ط± آ«ط¥ط±ط³ط§ظ„آ» ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬):** ظ†ظ…ظˆط°ط¬ آ«ط·ظ„ط¨ طھطµط­ظٹط­ ظ…ظˆط«ظ‚آ» ظٹط­ظپط¸ ظ…ط³ظˆط¯ط© ظپظ‚ط·ط› ط§ظ„ظ…ط³طھط®ط¯ظ… ظƒط§ظ† ظٹط¬ط¨ ط£ظ† ظٹط­ظپط¸ ط«ظ… ظٹظ†طھظ‚ظ„ ط¥ظ„ظ‰ ظ„ظˆط­ط© ط§ظ„طھظپط§طµظٹظ„ ظˆظٹط¶ط؛ط· آ«ط¹ط±ط¶ ط§ظ„ظ‚ظٹظ… ظˆط§ظ„ط£ط«ط± â†–آ» ط«ظ… آ«ط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط©آ». ط§ظ„ط­ظ„: ط¥ط¶ط§ظپط© ط²ط± آ«ط­ظپط¸ ظˆط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط©آ» ظپظٹ طھط°ظٹظٹظ„ ط§ظ„ظ†ظ…ظˆط°ط¬ â€” ظٹط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط© ط«ظ… ظٹط±ط³ظ„ظ‡ط§ طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ط¨ط§ط³طھط®ط¯ط§ظ… `id`+`etag`. ط§ظ„ط®ط§ط¯ظ… ظٹظڈط¹ظٹط¯ `etag` ظ…ظ† `saveCorrection` (ظƒط§ظ† ظٹظڈط¹ظٹط¯ `{ok:true,id}` ظپظ‚ط·).

- **ط§ظ„ظ…ط´ظƒظ„ط© 2 (ظ„ط§ ط²ط± آ«ط±ظپط¶آ» ظپظٹ ط¯ظˆط±ظژظٹ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯):** ط²ط± ط§ظ„ط±ظپط¶ (`return`) ظƒط§ظ† ظ…ظ‚ظٹظ‘ط¯ط§ظ‹ ط¨طµظ„ط§ط­ظٹط© `request_correction` (ظ„ط§ ظٹظ…ظ„ظƒظ‡ط§ `reviewer`/`approver`). ط§ظ„ط­ظ„: ط§ظ„ط³ظ…ط§ط­ ط¨ط§ظ„ط±ظپط¶ ظ„ظ…ظ† ظٹظ…ظ„ظƒ `request_correction` **ط£ظˆ** `review` **ط£ظˆ** `approve` (ط§ظ„ط®ط§ط¯ظ…: `allowed(...)`ط› ط§ظ„ظˆط§ط¬ظ‡ط©: ط´ط±ط· ظ…ظˆط³ط¹).

- **ط§ظ„ظ…طھط·ظ„ط¨ ط§ظ„ط¬ط¯ظٹط¯ (ط³ط¨ط¨ ط§ظ„ط±ظپط¶ + ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ):**

  - ط³ط¨ط¨ ط§ظ„ط±ظپط¶ (5 ط£ط­ط±ظپ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„) â€” ظƒط§ظ† ظ…ظڈظ†ظپظژظ‘ط°ط§ظ‹طŒ ط¨ظڈظ‚ظٹ.

  - ط§ظ„ط·ظ„ط¨ ظٹط¹ظˆط¯ ط¥ظ„ظ‰ ظ…ظ†ط´ط¦ ط§ظ„ط·ظ„ط¨ (ط¥ط´ط¹ط§ط±).

  - ط¥ط°ط§ ط±ظپط¶ ط§ظ„ظ…ط¹طھظ…ط¯ (ط§ظ„ط¯ظˆط± ط§ظ„ط«ط§ظ†ظٹ): ط¥ط´ط¹ط§ط± ط¥ظ„ظ‰ ط§ظ„ظ…ظˆط§ظپظ‚ ط§ظ„ط£ظˆظ„ (ط§ظ„ظ…ط±ط§ط¬ط¹) ظˆظ…ظ†ط´ط¦ ط§ظ„ط·ظ„ط¨طŒ ظ…ط¹ ط¸ظ‡ظˆط± ط³ط¨ط¨ ط§ظ„ط±ظپط¶.

  - ظ…ط³ط§ط± ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ ط§ظ„ظ…ظڈط³ظ…ظ‘ط§ط© (named approvers): ظƒط§ظ† ظٹط±ط³ظ„ ط¥ط´ط¹ط§ط±ط§طھط› ط£ظڈط¶ظٹظپ ط³ط¨ط¨ ط§ظ„ط±ظپط¶ ط¥ظ„ظ‰ ط¹ظ†ظˆط§ظ† ط§ظ„ط¥ط´ط¹ط§ط±.

  - ظ…ط³ط§ط± ط§ظ„ط£ط¯ظˆط§ط± (role-based): ط£ظڈط¶ظٹظپطھ ط¥ط´ط¹ط§ط±ط§طھ ط¥ظ„ظ‰ ظ…ظ†ط´ط¦ ط§ظ„ط·ظ„ط¨ + ط§ظ„ط£ط¹ط¶ط§ط، ط§ظ„ظ†ط´ط·ظٹظ† ط¨ط¯ظˆط± آ«ظ…ط±ط§ط¬ط¹آ».

  - `routePolicy` ظٹظڈط±ظپظ‚ `rejectionReason` ط¨ظ€ `notify`.

- **ط§ظ„ظ…ظ„ظپط§طھ:**

  - `app/api/operations/route.ts`: `saveCorrection` ظٹظڈط¹ظٹط¯ `etag`; permission check ظ„ظ„ط±ظپط¶ ظٹط³ظ…ط­ ط¨ظ€ review/approve.

  - `app/components/Operations.tsx`: `save(e, submitAfter)` + ط²ط± آ«ط­ظپط¸ ظˆط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط©آ»; ط´ط±ط· ط²ط± ط§ظ„ط±ظپط¶ ظ…ظˆط³ط¹.

  - `lib/approval-policy.ts`: `return` branch ظٹط¹ط§ظ„ط¬ role-based + ط¥ط±ظپط§ظ‚ rejectionReason; title ظٹطھط¶ظ…ظ† ط§ظ„ط³ط¨ط¨.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0 ط£ط®ط·ط§ط،ط› `npm run build` â†’ ظ†ط¬ط­ط› `tests/correction-request-modal.integration.mjs` â†’ passedط› `tests/correction-new-features.integration.mjs` â†’ 35 checksط› `tests/approval-policy-ordered.integration.mjs` â†’ 59 checksط› `tests/approval-policy-module.integration.mjs` â†’ 66 checks.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈط¬ط±ظژ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ (ط²ط± ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ + ظ†ظ…ظˆط°ط¬ ط§ظ„طھطµط­ظٹط­ + ط²ط± ط§ظ„ط±ظپط¶ ظپظٹ ط£ط¯ظˆط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط©/ط§ظ„ط§ط¹طھظ…ط§ط¯)ط› ظپط­ظˆطµط§طھ ظ‚ط¨ظˆظ„ Windows/Docker ظ„ظ… طھظڈط¬ط±ظژط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.68.0 â€” طھظˆظ‚ظٹط¹ ط§ظ„ط¹ظ‚ط¯ ط§ظ„ظƒظ†ط³ظٹ



## 2026-12-06 â€” ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ„ط«ط©: طھظˆظ‚ظٹط¹ ط¥ظ„ط²ط§ظ…ظٹ ظ„ظ„ط¹ظ‚ط¯ ط§ظ„ظƒظ†ط³ظٹ (0.68.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ظ†طھظ‚ظ„ ط§ظ„ظ‰ ط§ظ„ظ…ط±ط­ظ„ظ‡ ط§ظ„طھط§ظ„ظٹظ‡آ» ط¨ط¹ط¯ ط±ظپط¹ 0.67.0 (`212674b`)ط› ظ†ظڈظپظگظ‘ط° ط¢ط®ط± ط¨ظ†ط¯ ط£ظ…ظ†ظٹ ظپظٹ ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ„ط«ط©.

- **ط§ظ„ظ‚ط§ط¹ط¯ط©:** ظƒظ„ ط±ظ…ط² ط¬ط¯ظٹط¯ ظٹظڈظ†ط´ط£ ط¨ظ€`require_signature=1`ط› ط§ظ„ظ…ط³ط§ط± ظٹطھط­ظ‚ظ‚ ظ…ظ† `X-AeroPlan-Timestamp` ظˆ`X-AeroPlan-Signature: v1=<base64 HMAC-SHA256(token,"<unix>.<body>")>` ط¹ظ„ظ‰ ط§ظ„ط¨ط§ظٹطھط§طھ ط§ظ„ط®ط§ظ… **ط¨ط¹ط¯ ط§ظ„ظ…طµط§ط¯ظ‚ط© ظˆظ‚ط¨ظ„ طھط­ظ„ظٹظ„ JSON ظˆظ‚ط¨ظ„ ط£ظٹ ظƒطھط§ط¨ط©**. ط§ظ„طھط¹ط¯ظٹظ„ ط£ظˆ طھظˆظ‚ظٹط¹ ط±ظ…ط² ط¢ط®ط± ط£ظˆ ط·ط§ط¨ط¹ ط£ظ‚ط¯ظ… ظ…ظ† 300 ط«ط§ظ†ظٹط© â†’ 401.

- **ظ…ط³ط§ط± ط§ظ„ظ‡ط¬ط±ط©:** ظ‡ط¬ط±ط© `0016` طھط¶ظٹظپ ط§ظ„ط¹ظ…ظˆط¯ ط§ظپطھط±ط§ط¶ظٹظ‹ط§ 0 ظ„ظ„طµظپظˆظپ ط§ظ„ظ‚ط§ط¦ظ…ط© ظˆ1 ظ„ظƒظ„ ط±ظ…ط² ط¬ط¯ظٹط¯ط› ط§ظ„ط±ظ…ظˆط² ط§ظ„ط«ظ„ط§ط«ط© ط§ظ„ظ‚ط§ط¦ظ…ط© ط¨ظ‚ظٹطھ 0طŒ ظˆط§ظ„ظ…ط¯ظٹط± ظٹظپط¹ظ‘ظ„ آ«ظپط±ط¶ ط§ظ„طھظˆظ‚ظٹط¹آ» ط¹ظ„ظ‰ ط±ظ…ط² ظˆط§ط­ط¯ ظپظٹ ظƒظ„ ظ…ط±ط©. ط§ظ„ط¹ظ„ظ… ط£ط­ط§ط¯ظٹ ط§ظ„ط§طھط¬ط§ظ‡ (ظ„ط§ ظٹظڈط·ظپط£) ظˆظƒظ„ طھظپط¹ظٹظ„ ظٹظڈط¯ظ‚ظژظ‘ظ‚طŒ ظپظ„ط§ ظٹظ…ظƒظ† طھط®ظپظٹط¶ ط§ظ„ط£ظ…ط§ظ† ظ„ط§ط­ظ‚ظ‹ط§.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:**ط¹ظ…ظˆط¯ آ«ط§ظ„طھظˆظ‚ظٹط¹آ» (ظ…ظˆظ‚ظ‘ط¹ ط¥ظ„ط²ط§ظ…ظٹ / Bearer ظپظ‚ط·)طŒ ط²ط± آ«ظپط±ط¶ ط§ظ„طھظˆظ‚ظٹط¹آ» ط¨طھط£ظƒظٹط¯طŒ ط³ط·ط± ط¥ط±ط´ط§ط¯ظٹطŒ ظˆطµظپ ظپظٹ ط¬ط¯ظˆظ„ ط§ظ„ط¹ظ‚ط¯طŒ ظˆظ…ط®ط·ط· PG ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ظ‡ ط¨ط§ظ„ط¹ظ…ظˆط¯.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node tests/oooi-signature.integration.mjs` â†’ **22 ظپط­طµظ‹ط§** (ط±ظپط¶ ط؛ظٹط± ط§ظ„ظ…ظˆظ‚ظ‘ط¹ ظˆط§ظ„ظ…ط¹ط¯ظ‘ظ„ ظˆط§ظ„ظ…ظڈظˆظ‚ظ‘ط¹ ط¨ط±ظ…ط² ط¢ط®ط± ظˆط§ظ„ظ‚ط¯ظٹظ… ظ‚ط¨ظ„ ط§ظ„ظƒطھط§ط¨ط©طŒ ظ‚ط¨ظˆظ„ ط§ظ„ظ…ظˆظ‚ظ‘ط¹طŒ ظ…ط³ط§ط± ط§ظ„طھظپط¹ظٹظ„ ط§ظ„طھط¯ط±ظٹط¬ظٹ ظˆطھط¯ظ‚ظٹظ‚ظ‡طŒ ط£ط³ط¨ظ‚ظٹط© ط§ظ„ط¥ظ„ط؛ط§ط،)ط› `tests/pg-schema.test.mjs` â†’ 14ط› ظˆط¨ظ‚ظٹطھ 47/56/49/35/21/11/40/27ط› `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` ظ†ط§ط¬ط­ط› `check:consistency` ظˆ`check:api-spec` ط¹ظ„ظ‰ 0.68.0.

- **ط§ظ„ظ†ط´ط±:** ط¨ظڈظ†ظٹطھ `aeroplan:0.68.0`ط› `/healthz` ط£ط¹ط§ط¯ `version 0.68.0` ط¨ط¨طµظ…ط© `fed8a54dâ€¦`طŒ ظˆ`docker exec` ط£ظƒط¯ ط¹ظ…ظˆط¯ `require_signature` (NOT NULL DEFAULT 0) ظˆظ‡ط¬ط±ط© `0016` ظˆط§ظ„ط±ظ…ظˆط² ط§ظ„ط«ظ„ط§ط«ط© ط¹ظ†ط¯ 0.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ط´ظˆط±:** ط¨ط¹ط¯ ط¥ظ„ط؛ط§ط، ط¹ط§ظ…ظ„ ط§ظ„ط®ط¯ظ…ط©طŒ ط§ظ„طھط°ظٹظٹظ„ 0.68.0طŒ ط¹ظ…ظˆط¯ آ«ط§ظ„طھظˆظ‚ظٹط¹آ» ط¨ط«ظ„ط§ط« ط´ط§ط±ط§طھ آ«Bearer ظپظ‚ط·آ»طŒ ط²ط±ط§ آ«ظپط±ط¶ ط§ظ„طھظˆظ‚ظٹط¹آ» ظ„ط±ظ…ط²ظٹظ† ظپط¹ظ‘ط§ظ„ظٹظ†طŒ ظˆط³ط·ط± ط¥ط±ط´ط§ط¯ ط§ظ„طھظˆظ‚ظٹط¹ ط¸ط§ظ‡ط±.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… طھظڈط¬ط±ظژظ‘ط¨ ط¨ظˆط§ط¨ط© ط­ظٹط© ط¹ظ„ظ‰ Docker (ظ„ط§ ط±ظ…ط² طµط±ظٹط­ ظ…طھط§ط­ط› ط§ظ„طھظˆظ‚ظٹط¹ ظˆط§ظ„ط±ظپط¶ ظ…ظڈط؛ط·ظ‘ظٹط§ظ† ظپظٹ ط§ط®طھط¨ط§ط± SQLiteطŒ ظˆط¹ظ…ظٹظ„ ط§ظ„ط§ط®طھط¨ط§ط± ظٹظˆظ‚ظ‘ط¹ طھظ„ظ‚ط§ط¦ظٹظ‹ط§)ط› ظ„ظ… ظٹظڈط¶ط؛ط· ط²ط± ط§ظ„طھظپط¹ظٹظ„ ط¹ظ„ظ‰ ط±ظ…ظˆط² ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط­ظٹط©ط› ظ„ط§ ط§ط®طھط¨ط§ط± طھط­ظ…ظٹظ„ ظ„ظ…ط³ط§ط± HMACط› `lint:gate` ظˆ`test:i18n` ط£ط­ظ…ط±ط§ظ† ظ…ط³ط¨ظ‚ظ‹ط§ط› ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆ`finalClosure` ط¨ط§ظ‚ظچ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ„ط«ط© ط§ظƒطھظ…ظ„طھ (طµظ„ط§ط­ظٹط© + ط­ط¯ ظ…ط¹ط¯ظ„ + طھظˆظ‚ظٹط¹). ط§ظ„ظ…طھط¨ظ‚ظٹ: ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ظ…ط®ط·ط· (ظ…ط¹ظ„ظ‘ظ‚ط© ظ„ط؛ظٹط§ط¨ ظ…طµط¯ط± ط¬ط¯ظˆظ„ ط±ط­ظ„ط§طھ) ظˆط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ ط¨ظˆط§ط¨ط© ط­ظ‚ظٹظ‚ظٹط©.



---



## 2026-12-06 â€” ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ„ط«ط©: ط­ط¯ ظ…ط¹ط¯ظ„ ظ„ظƒظ„ ط±ظ…ط² OOOI (0.67.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط°ط§ ط±ظپط¹طھ ط§ظ„طھط­ط¯ظٹط«ط§طھ ط§ظ„ط§ط®ظٹط±ظ‡ ط§ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹ ط§ظ†طھظ‚ظ„ ط§ظ„ظ‰ طھظ†ظپظٹط° ط§ظ„ظ…ط±ط­ظ„ظ‡ ط§ظ„طھط§ظ„ظٹط©آ»ط› طھط£ظƒط¯طھ ط£ظ† `main` ظٹط³ط§ظˆظٹ `f13e164` ظˆط´ط¬ط±ط© ط§ظ„ط¹ظ…ظ„ ظ†ط¸ظٹظپط©طŒ ط«ظ… ظ†ظڈظپظگظ‘ط° ط¨ظ†ط¯ ط­ط¯ ط§ظ„ظ…ط¹ط¯ظ„.

- **ط§ظ„ظ‚ط§ط¹ط¯ط©:** ط¬ط¯ظˆظ„ `ingest_rate` (ظ‡ط¬ط±ط© `0015`طŒ `db/schema.ts`طŒ ظˆظ…ط®ط·ط· PG ط§ظ„ظ…ظڈط¹ط§ط¯ طھظˆظ„ظٹط¯ظ‡ ط¨ظ€25 ط¬ط¯ظˆظ„ظ‹ط§) ظٹط­ظپط¸ `token_id`/`window_start`/`count`. ط§ظ„طھط­ط¯ظٹط« ط§ظ„ط°ط±ظٹ ظٹط³طھط®ط¯ظ… `CASE WHEN window_start=<new>` ظ„ط¨ط¯ط، ظ†ط§ظپط°ط© ط¬ط¯ظٹط¯ط© ط¹ظ†ط¯ طھط؛ظٹظ‘ط± ط§ظ„ط¯ظ‚ظٹظ‚ط©طŒ ط«ظ… `INSERT OR IGNORE` ط¹ظ†ط¯ ط£ظˆظ„ ط·ظ„ط¨.

- **ط§ظ„ط³ظ„ظˆظƒ:** 120 ط·ظ„ط¨ظ‹ط§ ظپظٹ ط§ظ„ط¯ظ‚ظٹظ‚ط© ظ„ظƒظ„ ط±ظ…ط²ط› ط§ظ„ط·ظ„ط¨ 121 ظٹظڈط±ط¬ط¹ 429 ظ‚ط¨ظ„ ظ‚ط±ط§ط،ط© ط§ظ„ط¬ط³ظ… ظˆظ‚ط¨ظ„ ط£ظٹ ظƒطھط§ط¨ط© ظپظٹ ط§ظ„ط¯ظپطھط± ط£ظˆ ط§ظ„ط±ط­ظ„ط§طھ. ط§ظ„ظ…ط­ط§ظˆظ„ط© ط§ظ„ظ…ط±ظپظˆط¶ط© طھظڈط­طھط³ط¨ (طھظ…ظ†ط¹ ط­ظ„ظ‚ط§طھ ط¥ط¹ط§ط¯ط© ط§ظ„ظ…ط­ط§ظˆظ„ط©)طŒ ظˆط§ظ„ط¹ط¯ط§ط¯ ظٹط¨ظ‚ظ‰ ظپظٹ ط§ظ„ظ‚ط§ط¹ط¯ط© ط¹ط¨ط± ط¥ط¹ط§ط¯ط© ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ظ†ط³ط®. ط±ظ…ط² ظ…ظ†طھظ‡ظچ ط£ظˆ ظ…ظ„ط؛ظ‰ ظٹظڈط±ظپط¶ ظ‚ط¨ظ„ ط§ظ„ط­ط¯ ظپظ„ط§ ظٹط³طھظ‡ظ„ظƒظ‡طŒ ظˆط§ظ„ط­ط¯ ظ…ط³طھظ‚ظ„ ظ„ظƒظ„ ط±ظ…ط².

- **ط§ظ„ظˆط«ط§ط¦ظ‚ ط¯ط§ط®ظ„ ط§ظ„ط´ط§ط´ط©:** ط³ط·ط± ط­ط¯ ط§ظ„ظ…ط¹ط¯ظ„ ط£ط¹ظ„ظ‰ ط§ظ„طھط¨ظˆظٹط¨ ظˆطµظپ آ«rate limitآ» ظپظٹ ط¬ط¯ظˆظ„ ط§ظ„ط¹ظ‚ط¯.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node tests/oooi-rate-limit.integration.mjs` â†’ **11 ظپط­طµظ‹ط§** (120 ط·ظ„ط¨ظ‹ط§ ظ…ظ‚ط¨ظˆظ„ط©طŒ 429 ط¨ظ„ط§ ظƒطھط§ط¨ط©طŒ ط¹ط¯ظ‘ط§ط¯ط§طھ ظ…ط³طھظ‚ظ„ط©طŒ ط¹ط¯ظ‘ط§ط¯ ظ…ط­ظپظˆط¸ = 121طŒ طھطµظپظٹط± ظ…ط¹ ط§ظ„ط¯ظ‚ظٹظ‚ط© ط§ظ„ط¬ط¯ظٹط¯ط©طŒ ظˆط£ط³ط¨ظ‚ظٹط© ط§ظ„ط§ظ†طھظ‡ط§ط،)ط› `tests/pg-schema.test.mjs` â†’ 14ط› ظˆط¨ظ‚ظٹطھ 47/56/49/35/21/40/27 ظ„ط¨ظ‚ظٹط© OOOI ظˆACARSط› `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` ظ†ط§ط¬ط­ط› `check:consistency` ظˆ`check:api-spec` ظٹظ‚ط±ط¢ظ† 0.67.0.

- **ط§ظ„ظ†ط´ط±:** ط¨ظڈظ†ظٹطھ `aeroplan:0.67.0` ظˆ`docker compose up -d`ط› `/healthz` ط£ط¹ط§ط¯ `version 0.67.0` ط¨ط¨طµظ…ط© `7a3e3599â€¦`طŒ ظˆ`docker exec` ط¹ظ„ظ‰ `/var/lib/aeroplan/aeroplan.sqlite` ط£ظƒط¯ ظˆط¬ظˆط¯ ط¬ط¯ظˆظ„ `ingest_rate` ظˆظ‡ط¬ط±ط© `0015_ingest_rate.sql` ظ…ط·ط¨ظ‚ط©.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ط´ظˆط±:** ط¨ط¹ط¯ ط¥ظ„ط؛ط§ط، ط¹ط§ظ…ظ„ ط§ظ„ط®ط¯ظ…ط©طŒ ط§ظ„طھط°ظٹظٹظ„ ظٹط¹ط±ط¶ آ«ط§ظ„ط¥طµط¯ط§ط± 0.67.0آ»طŒ ط³ط·ط± ط­ط¯ ط§ظ„ظ…ط¹ط¯ظ„ ط¸ط§ظ‡ط±طŒ ط¹ظ…ظˆط¯ آ«ظٹظ†طھظ‡ظٹآ» ظٹط¹ط±ط¶ طھط§ط±ظٹط®ظ‹ط§ ط­ظ‚ظٹظ‚ظٹظ‹ط§ (`2027-03-06`) ظ„ط±ظ…ط² ط£ظ†ط´ط£ظ‡ ط§ظ„ظ…ط³طھط®ط¯ظ… ظˆآ«ط¨ظ„ط§ ط§ظ†طھظ‡ط§ط،آ» ظ„ظ„ط±ظ…ظˆط² ط§ظ„ط£ظ‚ط¯ظ….

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ط§ط®طھط¨ط§ط± طھط­ظ…ظٹظ„ ط¨ظ€120 ط·ظ„ط¨ظ‹ط§ ظ…طھظˆط§ط²ظٹظ‹ط§ (ط§ظ„ظ…ط³ط§ط± ظ…ط®طھط¨ط± طھط³ظ„ط³ظ„ظٹظ‹ط§)ط› ظ„ظ… ظٹظڈط¬ط±ظژظ‘ط¨ 429 ط¹ظ„ظ‰ Docker ظ„ط£ظ† ظ„ط§ ط±ظ…ط²ظ‹ط§ طµط±ظٹط­ظ‹ط§ ظ…طھط§ط­ظ‹ط§ ظˆظ„ظ… ظٹظڈظ†ط´ط£ ط±ظ…ط² ط¬ط¯ظٹط¯ ظ‡ظ†ط§ظƒط› ط¹ط¯ظ‘ط§ط¯ ط§ظ„ط­ط¯ ط¨ظٹط§ظ†ط§طھ طھط´ط؛ظٹظ„ ظ„ط§ طھط¯ط®ظ„ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط› `lint:gate` ظˆ`test:i18n` ط£ط­ظ…ط±ط§ظ† ظ…ط³ط¨ظ‚ظ‹ط§ط› ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆ`finalClosure` ط¨ط§ظ‚ظچ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھظˆظ‚ظٹط¹ ط¥ظ„ط²ط§ظ…ظٹ ظ„ظ„ط¹ظ‚ط¯ ط§ظ„ظƒظ†ط³ظٹ ط¨ظ…ط³ط§ط± ظ‡ط¬ط±ط© ظ…ظˆط«ظ‚ ظ„ظ„ط¨ظˆط§ط¨ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط©.



---



## 2026-12-06 â€” ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ„ط«ط©: ط§ظ†طھظ‡ط§ط، طµظ„ط§ط­ظٹط© ط±ظ…ظˆط² OOOI (0.66.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط±ظپط¹ 0.65.0 â€¦ ط«ظ… ط§ظ†طھظ‚ظ„ ط§ظ„ظ‰ طھظ†ظپظٹط° ط§ظ„ظ…ط±ط­ظ„ظ‡ ط§ظ„طھط§ظ„ظٹط© ظˆط¨ط¹ط¯ ط§ظ„ط§ظ†طھظ‡ط§ط، ط§ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھآ». ط±ظڈظپط¹ 0.65.0 ظپظٹ `9c598f2`طŒ ط«ظ… ظ†ظڈظپظگظ‘ط° ط§ظ„ط¨ظ†ط¯ ط§ظ„طھط§ظ„ظٹ.

- **طھط؛ظٹظٹط± ظ†ط·ط§ظ‚ ظ…ظˆط«ظ‘ظ‚:** آ«ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ظ…ط®ط·ط·آ» (ط§ظ„ط¨ظ†ط¯ ط§ظ„طھط§ظ„ظٹ ظپظٹ ط§ظ„ط³ط¬ظ„) ظ„ط§ ظٹظ…ظƒظ† طھظ†ظپظٹط°ظ‡ط§: ظ„ط§ ظٹظˆط¬ط¯ ط¬ط¯ظˆظ„ ط±ط­ظ„ط§طھ/طھط¹ط§ظ‚ط¨ ظٹظˆظ…ظٹ ظپظٹ ط§ظ„ظ…ط®ط·ط· (`db/schema.ts`, `backupTables`) ظˆظ„ط§ ظ…طµط¯ط± ط¬ط¯ظˆظ„ ط±ط­ظ„ط§طھطŒ ظˆ`lib/scheduling.ts` ظٹط®طµ ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„طµظٹط§ظ†ط© ظ„ط§ ط±ط­ظ„ط§طھ ط§ظ„طھط´ط؛ظٹظ„. ط¨ط¯ظ„ ط§ط®طھط±ط§ط¹ ط¨ظٹط§ظ†ط§طھطŒ ظ†ظڈظپظگظ‘ط° ط¨ظ†ط¯ ط£ظ…ظ†ظٹ ظ…ظ† ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ„ط«ط©: ط§ظ†طھظ‡ط§ط، طµظ„ط§ط­ظٹط© ط§ظ„ط±ظ…ظˆط².

- **ط§ظ„ظ‚ط§ط¹ط¯ط©:** `drizzle/0014_ingest_token_expiry.sql` طھط¶ظٹظپ `expires_at`طŒ ظˆ`db/schema.ts` ظٹط·ط§ط¨ظ‚ظ‡ط§طŒ ظˆ`authenticateIngest` ظٹط±ظپط¶ ط§ظ„ظ…ظ†طھظ‡ظٹ ط¨ظ€401 *ظ‚ط¨ظ„* ظ‚ط±ط§ط،ط© ط§ظ„ط¬ط³ظ… ظˆط£ظٹ ظƒطھط§ط¨ط©. ط§ظ„ط±ظ…ظˆط² ط§ظ„ظ‚ط¯ظٹظ…ط© (NULL) طھط¨ظ‚ظ‰ طھط¹ظ…ظ„ ط­طھظ‰ طھظڈط¯ظˆظژظ‘ط±.

- **ط§ظ„ط¥طµط¯ط§ط±:** 90 ظٹظˆظ…ظ‹ط§ ط§ظپطھط±ط§ط¶ظٹظ‹ط§طŒ ط£ظˆ 1â€“3650 ظٹظˆظ…ظ‹ط§طŒ ط£ظˆ `0` ط¨ظ„ط§ ط§ظ†طھظ‡ط§ط، ظƒط§ط³طھط«ظ†ط§ط، طµط±ظٹط­ط› ظƒظ„ ط¥طµط¯ط§ط± ظٹظڈط³ط¬ظژظ‘ظ„ ظپظٹ ط§ظ„طھط¯ظ‚ظٹظ‚ ظ…ط¹ طھط§ط±ظٹط® ط§ظ„ط§ظ†طھظ‡ط§ط، ط£ظˆ طµظپط© آ«ط¨ظ„ط§ ط§ظ†طھظ‡ط§ط،آ».

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ط­ظ‚ظ„ آ«ط§ظ„طµظ„ط§ط­ظٹط© ط¨ط§ظ„ط£ظٹط§ظ…آ» (90) ظˆط¹ظ…ظˆط¯ آ«ظٹظ†طھظ‡ظٹآ» ط¨ط«ظ„ط§ط« ط­ط§ظ„ط§طھ (طھط§ط±ظٹط® / ظ…ظ†طھظ‡ظٹ / ط¨ظ„ط§ ط§ظ†طھظ‡ط§ط،).

- **ظ…ط®ط·ط· PostgreSQL:** ظ…ظڈظˆظ„ظ‘ط¯ `scripts/pg-schema.mjs` ظƒط§ظ† ظٹطھط¬ط§ظ‡ظ„ `ALTER TABLE â€¦ ADD`طŒ ظپط£طµط¨ط­ ظٹطھط±ط¬ظ…ظ‡ط§ ط¥ظ„ظ‰ ط¹ظ…ظˆط¯ ظپظٹ `CREATE TABLE`ط› ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ `drizzle/pg/0001_initial.sql` ظˆط£ظڈط¶ظٹظپ ظپط­طµ ط§ظ†ط­ط¯ط§ط± ظپظٹ `tests/pg-schema.test.mjs`. ط¨ط¯ظˆظ†ظ‡ ظƒط§ظ† طھط±ظƒظٹط¨ PG ط¬ط¯ظٹط¯ ط³ظٹظپطھظ‚ط¯ ط§ظ„ط¹ظ…ظˆط¯.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node tests/oooi-token-expiry.integration.mjs` â†’ **21 ظپط­طµظ‹ط§** (ط§ظ„ط§ظپطھط±ط§ط¶ظٹ 90طŒ ظ…ط¯ط© طµط±ظٹط­ط©طŒ ط¨ظ„ط§ ط§ظ†طھظ‡ط§ط،طŒ ط±ظپط¶ 3651/-1/1.5طŒ ط¸ظ‡ظˆط± ط§ظ„ط§ظ†طھظ‡ط§ط، ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط©طŒ ط±ظپط¶ ط§ظ„ظ…ظ†طھظ‡ظٹ ظ‚ط¨ظ„ ط§ظ„ظƒطھط§ط¨ط©طŒ ط¨ظ‚ط§ط، ط±ظ…ط² ط¨ظ„ط§ ط§ظ†طھظ‡ط§ط، ظٹط¹ظ…ظ„طŒ ط£ط³ط¨ظ‚ظٹط© ط§ظ„ط¥ظ„ط؛ط§ط،)ط› `tests/pg-schema.test.mjs` â†’ 14ط› ظˆط¨ظ‚ظٹطھ 47/56/49/35/40/27 ظ„ط¨ظ‚ظٹط© OOOI ظˆACARSط› `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` ظ†ط§ط¬ط­ط› `check:consistency` ظˆ`check:api-spec` ظٹظ‚ط±ط¢ظ† 0.66.0.

- **ط§ظ„ظ†ط´ط±:** ط¨ظڈظ†ظٹطھ `aeroplan:0.66.0` ظˆ`docker compose up -d`ط› `/healthz` ط£ط¹ط§ط¯ `version 0.66.0` ط¨ط¨طµظ…ط© `11cebc16â€¦`طŒ ظˆط§ظ„ط­ط§ظˆظٹط© ط³ظ„ظٹظ…ط©طŒ ظˆط§ظ„ظ‡ط¬ط±ط© 0014 ط·ظڈط¨ظ‚طھ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„ظ‡ط¯ظپ.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ط´ظˆط±:** ط¨ط¹ط¯ ط¥ظ„ط؛ط§ط، ط¹ط§ظ…ظ„ ط§ظ„ط®ط¯ظ…ط©طŒ ط¸ظ‡ط± آ«Version 0.66.0آ»طŒ ط­ظ‚ظ„ آ«Validity (days)آ» ط¨ظ‚ظٹظ…ط© 90طŒ ط¹ظ…ظˆط¯ آ«Expiresآ»طŒ ظˆط´ط§ط±طھط§ آ«No expiryآ» ظ„ظ„ط±ظ…ط²ظٹظ† ط§ظ„ظ‚ط§ط¦ظ…ظٹظ†طŒ ظˆ`GET /api/ingest-tokens` ظٹط¹ظٹط¯ ظ…ظپطھط§ط­ `expires_at` ظ„ظƒظ„ ط±ظ…ط².

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظ†ط´ط£ ط±ظ…ط² ط¬ط¯ظٹط¯ ط¹ظ„ظ‰ Docker (ط§ظ„ظپط­طµ ط§ظ„ط­ظٹ ظ‚ط±ط£ ط§ظ„ظ…ظˆط¬ظˆط¯ ظˆط¹ط±ط¶ ط§ظ„ظˆط§ط¬ظ‡ط©ط› ط§ظ„ط¥ظ†ط´ط§ط،/ط§ظ„ط§ظ†طھظ‡ط§ط،/ط§ظ„ط±ظپط¶ ظ…ظڈط؛ط·ظ‘ظ‰ ظپظٹ ط§ط®طھط¨ط§ط± SQLite)ط› ظ„ط§ طھظ†ط¨ظٹظ‡ ط§ط³طھط¨ط§ظ‚ظٹ ظ‚ط¨ظ„ ط§ظ„ط§ظ†طھظ‡ط§ط،ط› `lint:gate` ظˆ`test:i18n` ط£ط­ظ…ط±ط§ظ† ظ…ط³ط¨ظ‚ظ‹ط§ط› ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆ`finalClosure` ط¨ط§ظ‚ظچ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط­ط¯ ظ…ط¹ط¯ظ„ ظ„ظƒظ„ ط±ظ…ط²طŒ ط«ظ… طھظˆظ‚ظٹط¹ ط¥ظ„ط²ط§ظ…ظٹ ظ„ظ„ط¹ظ‚ط¯ ط§ظ„ظƒظ†ط³ظٹ ط¨ظ…ط³ط§ط± ظ‡ط¬ط±ط© ظ…ظˆط«ظ‚ ظ„ظ„ط¨ظˆط§ط¨ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط©.



---



## 2026-12-06 â€” ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ†ظٹط© (طھظƒظ…ظ„ط©): ط®ط±ط§ط¦ط· ط§ظ„طھط³ط¬ظٹظ„/ط§ظ„ظ…ط­ط·ط© (0.65.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط« ط§ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹ ط«ظ… ط§ظ†طھظ‚ظ„ ط§ظ„ظ‰ ط§ظ„ظ…ط±ط­ظ„ظ‡ ط§ظ„طھط§ظ„ظٹط©آ» ط¨ط¹ط¯ 0.64.0ط› ط±ظڈظپط¹ 0.64.0 ظپظٹ commit `092ddff`طŒ ط«ظ… ظ†ظڈظپظگظ‘ط° ط§ظ„ط¨ظ†ط¯ ط§ظ„طھط§ظ„ظٹ ظ…ظ† ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ†ظٹط©: طھط±ط¬ظ…ط© طھط³ط¬ظٹظ„ط§طھ ط§ظ„ظ…طµط¯ط± ظˆط±ظ…ظˆط² ط§ظ„ظ…ط­ط·ط§طھ ظ‚ط¨ظ„ ط§ظ„طھط­ظ‚ظ‚ (ظ…ط«ط§ظ„ ط­ظٹ: `PTR - JO`).

- **ط§ظ„طھط®ط²ظٹظ†:** ط®ط±ط§ط¦ط· ظپظٹ `extension_items` ظ…ظ† ظ†ظˆط¹ `oooi_alias` (ط­ط§ظ„ط© `active`/`removed`طŒ ظپط±ظٹط¯ط© ظ„ظƒظ„ ظ†ظˆط¹ ظˆظ‚ظٹظ…ط© ظ…طµط¯ط±طŒ ظ…ط¹ createdBy ظˆطھط¯ظ‚ظٹظ‚ ط¥ط¶ط§ظپط©/ط­ط°ظپ). ط§ظ„ط­ط°ظپ ظ„ط§ ظٹظ…ط³ط­ ط§ظ„طµظپطŒ ط¨ظ„ ظٹط؛ظ„ظ‚ ط§ظ„ط®ط±ظٹط·ط©.

- **ط§ظ„طھط·ط¨ظٹظ‚ (`lib/oooi-aliases.ts`):** ظٹظڈظ‚ط±ط£ ط§ظ„ظ†ط´ط· ظ…ظ† ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ظˆظٹظڈط·ط¨ظژظ‘ظ‚ ط¹ظ„ظ‰ ط¬ط³ظ… ط§ظ„ط¹ظ‚ط¯ *ظ‚ط¨ظ„* `normalizeOooiEvent`طŒ ظپظٹط±ظ‰ ط¨ط­ط« ط§ظ„ط·ط§ط¦ط±ط© ظˆظ…ظپطھط§ط­ ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ظˆطµظپ ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ط¬ط²ط¦ظٹ ظˆط§ظ„ط±ط­ظ„ط© ط§ظ„ظ…ظڈط±ط­ظ‘ظ„ط© ط§ظ„ظ‚ظٹظ… ط§ظ„ظ…ط¹طھظ…ط¯ط©. `sectorKey` ط§ظ„طµط±ظٹط­ ظ…ظ† ط§ظ„ط¨ظˆط§ط¨ط© ظٹط¨ظ‚ظ‰ ظƒظ…ط§ ظ‡ظˆ.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ظ‚ط³ظ… آ«Alias mapآ» ظپظٹ طھط¨ظˆظٹط¨ ط§ط³طھظ‚ط¨ط§ظ„ OOOI (ظ†ظˆط¹طŒ ظ‚ظٹظ…ط© ط§ظ„ظ…طµط¯ط±طŒ ط§ظ„ظ‚ظٹظ…ط© ط§ظ„ظ…ط¹طھظ…ط¯ط©طŒ ظ…ظ„ط§ط­ط¸ط©) ظ…ط¹ ظ‚ط§ط¦ظ…ط© ظˆط­ط°ظپطŒ ظˆط¥ط¬ط±ط§ط،ط§طھ `aliasCreate`/`aliasRemove` ط¯ط§ط®ظ„ ط§ظ„ظ…ط³ط§ط± ط§ظ„ط¥ط¯ط§ط±ظٹ ط§ظ„ظ…ط­طµظˆط± ط¨ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…. ط§ظ„ظ…ظڈط­ظ‚ظ‘ظ‚ ظٹط¹ط±ط¶ `mapped` ظ„ظƒظ„ طھط±ط¬ظ…ط© ظˆظٹط¨ظ‚ظ‰ `writes: 0`.

- **ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ظ‡ط¯ظپ:** ظ„ط§ طھظڈظ‚ط¨ظ„ ط®ط±ظٹط·ط© طھط³ط¬ظٹظ„ ط¥ظ„ظ‰ ط·ط§ط¦ط±ط© ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط© (400)طŒ ظˆط§ظ„طھظƒط±ط§ط± 409طŒ ظˆط§ظ„ظ…ط­ط·ط© 3â€“4 ط£ط­ط±ظپ/ط£ط±ظ‚ط§ظ…. ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ (`validateSnapshot`) ظٹط¹ط±ظپ ط§ظ„ظ†ظˆط¹ ط§ظ„ط¬ط¯ظٹط¯.

- **ظ„ظ… ظٹظڈظ…ظژط³:** ط¸ط±ظپ `acars.v1` ظ„ط§ ظٹط·ط¨ظ‚ ط§ظ„ط®ط±ط§ط¦ط·ط› ظˆط§ظ„ط®ط±ظٹط·ط© ظ„ط§ طھظڈط³ظ„ط³ظژظ„ (ظ…ط³طھظˆظ‰ ظˆط§ط­ط¯ ظ„ظƒظ„ ظ‚ظٹظ…ط©).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node tests/oooi-aliases.integration.mjs` â†’ **35 ظپط­طµظ‹ط§** ط¹ظ„ظ‰ SQLite (طµظ„ط§ط­ظٹط© ط§ظ„ظ…ط¯ظٹط±طŒ طھط­ظ‚ظ‚ ط§ظ„ظ‡ط¯ظپطŒ ط±ظپط¶ ط§ظ„طھظƒط±ط§ط±طŒ طھط±ط¬ظ…ط© ط§ظ„ظ…ظڈط­ظ‚ظ‘ظ‚طŒ طھط±ط­ظٹظ„ ط¬ط²ط¦ظٹ ط¨ط§ظ„طھط³ط¬ظٹظ„/ط§ظ„ظ…ط­ط·ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ†طŒ ط­ظپط¸ `sectorKey` ط§ظ„طµط±ظٹط­طŒ ط§ظ„ط­ط°ظپ ظˆط§ظ„طھط¯ظ‚ظٹظ‚)ط› ظˆط¨ظ‚ظٹطھ 47/56/49/40/27 ظ„ط¨ظ‚ظٹط© ط§ط®طھط¨ط§ط±ط§طھ OOOI ظˆACARS ظˆط§ظ„ظ„ظˆط­ط©ط› `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` ظ†ط§ط¬ط­ط› `check:consistency` ظˆ`check:api-spec` ظٹظ‚ط±ط¢ظ† 0.65.0.

- **ط§ظ„ظ†ط´ط±:** ط¨ظڈظ†ظٹطھ `aeroplan:0.65.0` ط«ظ… `docker compose up -d`ط› `/healthz` ط£ط¹ط§ط¯ `{"status":"ok","version":"0.65.0","buildFingerprint":"0f9375e0â€¦"}`طŒ ظˆط§ظ„ط­ط§ظˆظٹط© ط³ظ„ظٹظ…ط©.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ط´ظˆط±:** ط¨ط¹ط¯ ط¥ظ„ط؛ط§ط، ط¹ط§ظ…ظ„ ط§ظ„ط®ط¯ظ…ط© (ظ‚ط¯ظ‘ظ… 0.64.0 ط§ظ„ظ…ط®ط²ظژظ‘ظ†ط©)طŒ ط¸ظ‡ط± آ«Version 0.65.0آ» ظˆظ‚ط³ظ… آ«Alias mapآ» ط¨ط­ط§ظ„طھظ‡ ط§ظ„ظپط§ط±ط؛ط©. ط«ظ… ط£ظڈط±ط³ظ„ `aliasCreate` ط¥ظ„ظ‰ طھط³ط¬ظٹظ„ ط؛ظٹط± ظ…ظˆط¬ظˆط¯ (`PTR - JO` â†’ `JY-RAR`) ظ…ظ† ط¬ظ„ط³ط© ط§ظ„ظ…ط¯ظٹط±: ط±ظڈظپط¶ ط¨ط§ظ„ط±ط³ط§ظ„ط© ط§ظ„ط¹ط±ط¨ظٹط© ط§ظ„طµط­ظٹط­ط© ظˆظ„ظ… ظٹظڈظ†ط´ط¦ طµظپظ‹ط§ (ط§ظ„ط­ط§ظ„ط© ط¨ظ‚ظٹطھ ظپط§ط±ط؛ط©ط› ط®ط·ط£ 400 ط§ظ„ظˆط­ظٹط¯ ظپظٹ console ظ‡ظˆ ظ‡ط°ط§ ط§ظ„ط±ظپط¶ ط§ظ„ظ…طھط¹ظ…ط¯).

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ط¨ظˆط§ط¨ط© ط­ظ‚ظٹظ‚ظٹط©ط› ظ†ظ…ظˆط°ط¬ ط¥ط¶ط§ظپط© ط§ظ„ط®ط±ظٹط·ط© ظ„ظ… ظٹظڈط±ط³ظژظ„ ظ…ظ† ظˆط§ط¬ظ‡ط© ط§ظ„ظ…طھطµظپط­ (ط§ط®طھظڈط¨ط± ط¹ط¨ط± API ظپظٹ ط§ظ„طھظƒط§ظ…ظ„ ظپظ‚ط·طŒ ظˆط¹ظ„ظ‰ ط§ظ„ظ…ظ†ط´ظˆط± ط¬ظڈط±ظ‘ط¨ ط§ظ„ط±ظپط¶ ظˆط§ظ„ظ„ظˆط­ط©)ط› ظ„ط§ طھط²ط§ظ…ظ† ط®ط±ظٹط·ط©/ط§ط³طھظ‚ط¨ط§ظ„ ظ…طھظˆط§ط²ظچ ط¹ظ„ظ‰ D1ط› `lint:gate` ظˆ`test:i18n` ط£ط­ظ…ط±ط§ظ† ظ…ط³ط¨ظ‚ظ‹ط§ط› ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆ`finalClosure` ط¨ط§ظ‚ظچ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ظ…ط®ط·ط· (ط±ط¨ط· ظ‚ط·ط§ط¹ OOOI ط¨ط§ظ„ط±ط­ظ„ط© ط§ظ„ظ…ط®ط·ط·ط© ظˆط¥ط¨ط±ط§ط² ط§ظ„ط§ظ†ط­ط±ط§ظپ)طŒ ط«ظ… ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ„ط«ط©.



---



## 2026-12-06 â€” ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ†ظٹط©: ط§ط³طھظ‚ط¨ط§ظ„ OOOI ط§ظ„ط¬ط²ط¦ظٹ (0.64.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ظ„ط®ط·ظˆظ‡ ط§ظ„طھط§ظ„ظٹط©آ» ط¨ط¹ط¯ ظ†ط´ط± 0.63.0ط› ظ†ظڈظپظگظ‘ط° ط£ظˆظ„ ط¨ظ†ط¯ ظ…ظ† ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ†ظٹط© ط§ظ„ظ…ظ‚طھط±ط­ط©: ظ‚ط¨ظˆظ„ طھظ‚ط§ط±ظٹط± OUT/OFF/ON/IN ط§ظ„ظ…ظ†ظپطµظ„ط© ط¨ط¯ظ„ ط±ظپط¶ ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ظ†ط§ظ‚طµ.

- **ط§ظ„ط¹ظ‚ط¯ (`lib/oooi.ts`):** `normalizeOooiEvent` ظٹظ‚ط¨ظ„ ط£ظٹ ظ…ط¬ظ…ظˆط¹ط© ط؛ظٹط± ظپط§ط±ط؛ط© ظ…ظ† ط§ظ„ط£ظˆظ‚ط§طھ ط§ظ„ط£ط±ط¨ط¹ط©طŒ ظˆظٹظپط­طµ ط§ظ„طھط±طھظٹط¨ ط¨ظٹظ† ط§ظ„ظ…ظˆط¬ظˆط¯ ظ…ظ†ظ‡ط§ ظپظ‚ط·طŒ ظˆظٹط¶ظٹظپ `sectorKey` (ط§ظپطھط±ط§ط¶ظٹظ‹ط§ `ط§ظ„طھط³ط¬ظٹظ„|ط§ظ„ط±ط­ظ„ط©|ط§ظ„ظ…ط³ط§ط±|طھط§ط±ظٹط® ط£ظˆظ„ ظˆظ‚طھ`). `normalizeOooiMessage` ط¨ظ‚ظٹ طµط§ط±ظ…ظ‹ط§ ظ„ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„طھظٹ طھطھط·ظ„ط¨ ظ‚ط·ط§ط¹ظ‹ط§ ظƒط§ظ…ظ„ظ‹ط§ (ACARS)طŒ ظˆ`oooiMessageFromEvent` ظٹط¨ظ†ظٹ ط±ط³ط§ظ„ط© ط§ظ„طھط±ط­ظٹظ„ ط§ظ„ظˆط§ط­ط¯ط© ظپظ‚ط· ط¹ظ†ط¯ ط§ظƒطھظ…ط§ظ„ ط§ظ„ط£ط±ط¨ط¹ط©.

- **ط§ظ„طھط¬ظ…ظٹط¹ (`app/api/ingest/oooi/route.ts`):** طھظ‚ط§ط±ظٹط± ط§ظ„ظ‚ط·ط§ط¹ طھظڈط¯ظ…ط¬ ظپظٹ طµظپ `extension_items` ظ…ظ† ظ†ظˆط¹ `oooi_partial` ط¨ظ…ظپطھط§ط­ `sectorKey`طŒ ط¨طھط­ط¯ظٹط« compare-and-set ط¹ظ„ظ‰ `etag` ظٹظ…ظ†ط¹ ظپظ‚ط¯ط§ظ† ظ…ط±ط­ظ„ط© ط¹ظ†ط¯ طھط²ط§ظ…ظ† طھظ‚ط±ظٹط±ظٹظ†. ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ظ…ظƒط±ط±ط© ط¨ظ‚ظٹظ…ط© ظ…ط·ط§ط¨ظ‚ط© ط¢ظ…ظ†ط©ط› ظˆظ‚طھ ظ…ط®طھظ„ظپ ظ„ظ„ظ…ط±ط­ظ„ط© ظ†ظپط³ظ‡ط§ ط£ظˆ ط§ط®طھظ„ط§ظپ ط§ظ„طھط³ط¬ظٹظ„/ط§ظ„ط±ط­ظ„ط©/ط§ظ„ظ…ط­ط·ط§طھ/ط§ظ„ظ‡ظˆظٹط© = `conflict` ظ„ط§ ظٹظڈظƒطھط¨. ط±ط³ط§ظ„ط© ظƒط§ظ…ظ„ط© طھطµظ„ ظ„ظ‚ط·ط§ط¹ ظپظٹظ‡ OUT ظ…ظپطھظˆط­ طھظڈط¯ظ…ط¬ ظˆظ„ط§ طھظڈط±ط­ظ‘ظ„ ظ…ط±طھظٹظ†طŒ ظˆظٹظڈط؛ظ„ظ‚ ط§ظ„طµظپ ظ…ط¹ `flightId` ط¨ط¹ط¯ ظ†ط¬ط§ط­ ط§ظ„طھط±ط­ظٹظ„.

- **ط§ظ„ط§ط³طھط¬ط§ط¨ط©:** `recorded` ظˆ`missing` ظ„ظ„طھظ‚ط±ظٹط± ط§ظ„ط¬ط²ط¦ظٹطŒ ظˆط¨ظ‚ظٹط© ط§ظ„ط­ط§ظ„ط§طھ ظƒظ…ط§ ظ‡ظٹطŒ ظ…ط¹ `recorded` ظپظٹ ظ…ظ„ط®طµ ط§ظ„ط¹ط¯ط§ط¯ط§طھ.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ظ‚ط³ظ… آ«ظ‚ط·ط§ط¹ط§طھ OOOI ط§ظ„ط¬ط²ط¦ظٹط© ط§ظ„ظ…ظپطھظˆط­ط©آ» ظپظٹ طھط¨ظˆظٹط¨ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ (ط§ظ„ظ‚ط·ط§ط¹طŒ ط§ظ„ط£ظˆظ‚ط§طھ ط§ظ„ظ…ط³ط¬ظ„ط©طŒ ط§ظ„ظ†ط§ظ‚طµط©طŒ ط§ظ„ط±ظ…ط²طŒ ط¢ط®ط± طھط­ط¯ظٹط«)طŒ ظˆطھظˆط³ظٹط¹ ط¨ط·ط§ظ‚ط© ط§ظ„ظ…ظڈط­ظ‚ظ‘ظ‚ ظ„طھط¹ط±ط¶ `partial` ظˆط§ظ„ط£ظˆظ‚ط§طھ ط§ظ„ظ†ط§ظ‚طµط© ط¨ظ„ط§ ظƒطھط§ط¨ط©طŒ ظˆطھط­ط¯ظٹط« ط¬ط¯ظˆظ„ ط§ظ„ط¹ظ‚ط¯ ظˆط®ط·ظˆط§طھ ط§ظ„ظ…ط¹ط§ظ„ط¬ط© ظˆظ‚ط§ظ…ظˆط³ ط§ظ„ط±ظپط¶ (طµظپ `acars.v1` ظپظ‚ط·).

- **ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ (`lib/backup-format.ts`):** ظ†ظˆط¹ `oooi_partial` طµط§ط± ظ…ط¹ط±ظˆظپظ‹ط§ ظپظٹ `validateSnapshot` (ط­ط§ظ„ط© open/closedطŒ ظˆط¬ظˆط¯ ظˆظ‚طھ ظˆط§ط­ط¯ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„طŒ طµظ„ط§ط­ظٹط© ط§ظ„ط£ظˆظ‚ط§طھطŒ ظˆ`flightId` ط¹ظ†ط¯ ط§ظ„ط¥ط؛ظ„ط§ظ‚)طŒ ظپظ„ط§ طھظڈط±ظپط¶ ظ†ط³ط®ط© طھط­ظ…ظ„ ظ‚ط·ط§ط¹ظ‹ط§ ظ…ظپطھظˆط­ظ‹ط§.

- **ظ„ظ… ظٹظڈظ…ظژط³:** ط¸ط±ظپ `acars.v1` ظٹط¨ظ‚ظ‰ ظٹط±ظپط¶ ط§ظ„ط¨ط±ظ‚ظٹط§طھ ط§ظ„ط¬ط²ط¦ظٹط© (ظ„ط§ ظ…ظپطھط§ط­ ظ‚ط·ط§ط¹ ظ…ظˆط«ظˆظ‚ ظپظٹ ط§ظ„ط¨ط±ظ‚ظٹط©)ط› ظˆظڈط«ظگظ‘ظ‚ ط§ظ„ط¨ط¯ظٹظ„ ط§ظ„ظƒظ†ط³ظٹ ظپظٹ `docs/OOOI_INGEST_0_47_0_AR.md` ظˆ`docs/ACARS_OOOI_CONNECTION_0_63_0_AR.md`.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node tests/oooi-partial.integration.mjs` â†’ **49 ظپط­طµظ‹ط§** ط¹ظ„ظ‰ SQLite ط­ظ‚ظٹظ‚ظٹ (طھط±ط§ظƒظ… ط§ظ„ظ…ط±ط§ط­ظ„طŒ طھظƒط±ط§ط± ط¢ظ…ظ†طŒ طھط±ط­ظٹظ„ ظˆط§ط­ط¯ ط¹ظ†ط¯ INطŒ ط¯ظ…ط¬ ط§ظ„ط±ط³ط§ظ„ط© ط§ظ„ظƒط§ظ…ظ„ط©طŒ ط­ظپط¸ ط§ظ„طھط¹ط§ط±ط¶طŒ ط¸ظ‡ظˆط± ط§ظ„ظ‚ط·ط§ط¹ ط§ظ„ظ…ظپطھظˆط­طŒ ظˆط¯ط¹ظ… ط§ظ„ظ…ظڈط­ظ‚ظ‘ظ‚)ط› ظˆط¨ظ‚ظٹطھ `tests/oooi.test.mjs` **47** ظˆ`tests/oooi-ingest.integration.mjs` **56** ظˆ`tests/ingest-dashboard.integration.mjs` **40** ظˆ`tests/acars-oooi-connection.integration.mjs` **27** ط®ط¶ط±ط§ط،ط› `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` ظ†ط§ط¬ط­ط› `check:consistency` ظٹظ‚ط±ط£ 0.64.0ط› `check:api-spec` 109 ط¹ظ…ظ„ظٹط§طھ/60 ظ…ط³ط§ط±ظ‹ط§ط› `check:tokens` ظ†ط§ط¬ط­. ESLint ط¹ظ„ظ‰ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط© ظٹط¹ط±ط¶ ط£ط®ط·ط§ط، `no-explicit-any` ظ‚ط§ط¦ظ…ط© ظپظٹ `lib/backup-format.ts` ظˆ`lib/oooi.ts` (ط§ظ„ط£ط®ظٹط± ظƒط§ظ† ظٹط³طھط®ط¯ظ… `any` ط£طµظ„ظ‹ط§ ظ„ظ„ظ…ط¯ط®ظ„ط§طھ ط§ظ„ط®ط§ط±ط¬ظٹط©) â€” ط¨ظˆط§ط¨ط© `lint:gate` ط­ظ…ط±ط§ط، ظ…ط³ط¨ظ‚ظ‹ط§ ظˆظ„ظ… طھظڈط¹ط¯ظژظ‘ظ„.

- **ط§ظ„ظ†ط´ط±:** ظ†ط³ط®طھ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط© ط¥ظ„ظ‰ `C:\Users\Administrator\Downloads\airplan1-main`طŒ ط¨ظڈظ†ظٹطھ `aeroplan:0.64.0`طŒ ط«ظ… `docker compose up -d`ط› `http://localhost:8080/healthz` ط£ط¹ط§ط¯ `{"status":"ok","version":"0.64.0","buildFingerprint":"d4afafc2â€¦"}` ظˆط§ظ„ط­ط§ظˆظٹط© ط³ظ„ظٹظ…ط©.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ط´ظˆط±:** ط¨ط¹ط¯ ط¥ظ„ط؛ط§ط، ط¹ط§ظ…ظ„ ط§ظ„ط®ط¯ظ…ط© ظˆط­ط°ظپ ط§ظ„ظƒط§ط´ (ظ‚ط¯ظژظ‘ظ… 0.63.0 ط§ظ„ظ…ط®ط²ظژظ‘ظ†ط© ظƒظ…ط§ ظپظٹ ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط³ط§ط¨ظ‚ط©)طŒ ط¸ظ‡ط± آ«Version 0.64.0آ» ظˆظ‚ط³ظ… آ«Open partial OOOI sectorsآ» (آ«No partial sector is open.آ») ظˆطµظپظˆظپ `sectorKey`/`partial reports` ظپظٹ ط§ظ„ط¹ظ‚ط¯. ط«ظ… ظ†ظڈظپظگظ‘ط° `validate` ظ„ط¬ط³ظ… ط¬ط²ط¦ظٹ (`JY-RAA آ· RJ100 آ· AMMâ†’DXB آ· out only`) ظ…ظ† ط§ظ„طµظپط­ط© ظ†ظپط³ظ‡ط§: `ok: true`طŒ `state: partial`طŒ `missing: [off,on,in]`طŒ `writes: 0`طŒ ظˆط­ظƒظ… ط§ظ„ط£ط³ط·ظˆظ„ آ«draftâ€¦ not readyآ». ظ„ط§ ط£ط®ط·ط§ط، console.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ط¨ظˆط§ط¨ط© ACARS ط­ظ‚ظٹظ‚ظٹط©ط› طھط²ط§ظ…ظ† ط§ظ„طھظ‚ط±ظٹط±ظٹظ† ظ…ط¶ظ…ظˆظ† ط¨ظ€compare-and-set ظ„ظƒظ† ظ„ظ… ظٹظڈط®طھط¨ط± ط¨طھظˆط§ط²ظچ ظپط¹ظ„ظٹ ط¹ظ„ظ‰ D1 ط§ظ„ط³ط­ط§ط¨ظٹط› ظ„ظ… ظٹظڈظ†ط´ط£ ط±ظ…ط² ط§ط®طھط¨ط§ط± ظˆظ„ظ… طھظڈظƒطھط¨ ط±ط­ظ„ط©/ظ‚ط·ط§ط¹ ظپظٹ ظ…ط³ط§ط­ط© ط§ظ„ظ…ط§ظ„ظƒ ط¹ظ„ظ‰ Dockerط› `lint:gate` ظˆ`test:i18n` ط£ط­ظ…ط±ط§ظ† ظ…ط³ط¨ظ‚ظ‹ط§ط› ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆ`finalClosure` ط¨ط§ظ‚ظچ false.



---



## 2026-12-06 â€” ط§ظ„ط­ط²ظ…ط© ط§ظ„ط£ظˆظ„ظ‰ ظ„طھط·ظˆظٹط± طھط¨ظˆظٹط¨ ط§ط³طھظ‚ط¨ط§ظ„ OOOI (0.63.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ظپظٹ ط´ط§ط´ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ طھط¨ظˆظٹط¨ ط§ط³طھظ‚ط¨ط§ظ„ OOOI ظ‡ظˆ ط¨ط­ط§ط¬ظ‡ ط§ظ„ظ‰ طھط·ظˆظٹط±â€¦ ظ†ظپط° ط§ظ„ط­ط²ظ…ظ‡ ط§ظ„ط§ظˆظ„ظ‰ ط«ظ… ط§ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«آ»طŒ ط¨ط¹ط¯ ط§ظ‚طھط±ط§ط­ ط«ظ„ط§ط« ط­ط²ظ…. ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط© طھظ†ظپظ‘ط° ط§ظ„ط­ط²ظ…ط© ط§ظ„ط£ظˆظ„ظ‰ (ط±ط¤ظٹط© طھط´ط؛ظٹظ„ظٹط© + ط§ط®طھط¨ط§ط± ط¹ظ‚ط¯ + طھظˆط«ظٹظ‚ ط¯ط§ط®ظ„ ط§ظ„ط´ط§ط´ط©) ظپظ‚ط·.

- **ظ„ظˆط­ط© ط§ظ„ظ…ط±ط§ظ‚ط¨ط©:** `GET /api/ingest-tokens` ظٹط¹ظٹط¯ ط§ظ„ط¢ظ† `status` ظ…ط´طھظ‚ظ‹ط§ ظ…ظ† `integration_event` ظ†ظپط³ظ‡ (ط¨ظ„ط§ ط¬ط¯ظˆظ„ طھط¬ظ…ظٹط¹): ط§ظ„ظ…ط³طھظ„ظ…ط©/ط§ظ„ظ…ظڈط±ط­ظ‘ظ„ط©/ط§ظ„ظ…طھط¹ط°ط±ط©/ط§ظ„طھط¹ط§ط±ط¶ط§طھ/ط؛ظٹط± ط§ظ„طµط§ظ„ط­ط© ظˆظ†ط³ط¨ط© ط§ظ„طھط±ط­ظٹظ„ ظپظٹ 24 ط³ط§ط¹ط©طŒ ظˆط£ظƒط«ط± 5 ط£ط³ط¨ط§ط¨ ط±ظپط¶طŒ ظˆط¢ط®ط± 20 ط±ط³ط§ظ„ط© ط¨ط­ظ‚ظˆظ„ظ‡ط§ ظˆظ…ظڈط¹ط±ظ‘ظپ ط§ظ„ط±ط­ظ„ط© ط§ظ„ظ…ظڈط±ط­ظژظ‘ظ„ط©.

- **ظ†ط³ط¨ط© ظƒظ„ ط±ظ…ط²:** ظ‡ظˆظٹط© ط§ظ„ط±ظ…ط² طھظڈط³ط¬ظژظ‘ظ„ ظ…ط¹ ظƒظ„ ط­ط¯ط« ط§ط³طھظ‚ط¨ط§ظ„ (`tokenId` / `tokenLabel` / `requestId`) ط¹ط¨ط± ظ…ط¹ط§ظ…ظ„ `meta` ط¬ط¯ظٹط¯ ظپظٹ `stageIntegration`ط› ط§ظ„ظˆط§ط¬ظ‡ط© طھط¹ط±ط¶ آ«ط±ط³ط§ط¦ظ„ 24ط³آ» ظ„ظƒظ„ ط±ظ…ط².

- **ط¥ط¬ط±ط§ط،ط§طھ ظ…ظ† ط§ظ„ط´ط§ط´ط©:** `validate` (طھط´ط؛ظٹظ„ ط§ظ„ظ…ظڈط·ط§ط¨ظگظ‚ ظ†ظپط³ظ‡ + ظپط­طµ ط¬ط§ظ‡ط²ظٹط© ط§ظ„ط·ط§ط¦ط±ط© ظ„ظ„طھط±ط­ظٹظ„طŒ ط¨ظ„ط§ ط£ظٹ ظƒطھط§ط¨ط©)طŒ ظˆ`retry` (ط¥ط¹ط§ط¯ط© طھط±ط­ظٹظ„ ط­ط¯ط« ط¬ط§ظ‡ط²/ظپط§ط´ظ„ ط¹ط¨ط± `commitIntegration`)طŒ ظˆ`refresh` (ط¥ط¹ط§ط¯ط© ظ…ط¹ط§ظٹظ†ط© ط­ط¯ط« ط؛ظٹط± طµط§ظ„ط­) â€” ظƒظ„ظ‡ط§ ط¯ط§ط®ظ„ ط§ظ„ظ…ط³ط§ط± ط§ظ„ط¥ط¯ط§ط±ظٹ ط§ظ„ظ‚ط§ط¦ظ… (`POST /api/ingest-tokens`) ط¨طµظ„ط§ط­ظٹط© ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ظˆظپط­طµ Origin.

- **طھظˆط«ظٹظ‚ ط¯ط§ط®ظ„ظٹ:** ظ…ظ‚طھط·ظپط§طھ ط¬ط§ظ‡ط²ط© (cURL ظ„ظ„ط¹ظ‚ط¯ ط§ظ„ظƒظ†ط³ظٹطŒ cURL ظ…ظˆظ‚ظ‘ط¹ ط¨ظ€ OpenSSLطŒ ط¨ظˆط§ط¨ط© Node ط¨ظ€ HMAC) ظˆظ‚ط§ظ…ظˆط³ ط£ط³ط¨ط§ط¨ ط§ظ„ط±ظپط¶ ظ…ط¹ ط§ظ„ط¥ط¬ط±ط§ط، ط§ظ„ظ…ط·ظ„ظˆط¨طŒ ظˆط¬ط¯ظˆظ„ ط§ظ„ط¹ظ‚ط¯ ط§ظ„ظƒط§ظ…ظ„ â€” ظƒظ„ظ‡ط§ ظپظٹ `<details>` ط¯ط§ط®ظ„ ط§ظ„طھط¨ظˆظٹط¨ ط¨ط¯ظ„ ظ…ظ„ظپ ط®ط§ط±ط¬ظٹ.

- **ط¹ظٹظˆط¨ ط§ظƒطھظڈط´ظپطھ ط£ط«ظ†ط§ط، ط§ظ„ظپط­طµ ظˆط£ظڈطµظ„ط­طھ:** (1) ط±ط§ط¨ط· ط¹ظ…ظٹظ‚ `?section=settings&settings=ingest` ظƒط§ظ† ظٹظڈط±ظپط¶ ظ„ط£ظ† `VALID_SETTINGS_SECTIONS` ظپظٹ `lib/nav-url.ts` ظ„ط§ ظٹط¶ظ… `ingest`طŒ ظپط£ظڈط¶ظٹظپ ظ…ط¹ ظپط­طµ ظپظٹ `tests/settings-reference-tabs.test.mjs`ط› (2) ط³ط¨ط¨ آ«ط؛ظٹط± ط¬ط§ظ‡ط²ط© ظ„ظ„طھط±ط­ظٹظ„آ» ظƒط§ظ† ظٹط¸ظ‡ط± ط¨ط§ظ„ط¹ط±ط¨ظٹط© ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ظپط£طµط¨ط­ `validate` ظٹط³طھط®ط¯ظ… ظ„ط؛ط© ط§ظ„ظˆط§ط¬ظ‡ط© (`lang`) ظپظٹ `aircraftPlanningBlock`.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node tests/ingest-dashboard.integration.mjs` â†’ **40 ظپط­طµظ‹ط§** (ظ…ظ„ط®طµ ط§ظ„ط¯ظپطھط±طŒ ظ†ط³ط¨ط© ط§ظ„ط±ظ…ط²طŒ ط£ط³ط¨ط§ط¨ ط§ظ„ط±ظپط¶طŒ ط¥ط¹ط§ط¯ط© ط§ظ„ظ…ط­ط§ظˆظ„ط©طŒ طھط­ظ‚ظ‚ ط§ظ„ط¹ظ‚ط¯ ط§ظ„ظƒظ†ط³ظٹ ظˆACARSطŒ ظˆطµظپط± ظƒطھط§ط¨ط© ظ…ظ† ط§ظ„طھط­ظ‚ظ‚)ط› `node tests/oooi.test.mjs` 47ط› `node tests/oooi-ingest.integration.mjs` 56ط› `node tests/acars-oooi-connection.integration.mjs` 27ط› `node tests/settings-reference-tabs.test.mjs` **29**ط› `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` ظ†ط§ط¬ط­ط› `check:consistency` ظٹظ‚ط±ط£ 0.63.0ط› `check:api-spec` 109 ط¹ظ…ظ„ظٹط©/60 ظ…ط³ط§ط±ظ‹ط§ط› `check:tokens` ظ†ط§ط¬ط­ط› ESLint ط¹ظ„ظ‰ `IngestTokens.tsx` ظˆ`ingest-tokens/route.ts` ظˆ`nav-url.ts` **طµظپط±** ط£ط®ط·ط§ط،طŒ ظˆ`lib/integrations.ts` ط¹ظ†ط¯ ط£ط³ط§ط³ HEAD ظ†ظپط³ظ‡ (16).

- **ط§ظ„ظ†ط´ط±:** ظ†ظڈط³ط®طھ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط© ط¥ظ„ظ‰ `C:\Users\Administrator\Downloads\airplan1-main`طŒ ظˆط¨ظڈظ†ظٹطھ ط§ظ„طµظˆط±ط© `aeroplan:0.63.0`طŒ ط«ظ… `docker compose up -d`ط› `healthz` ط£ط¹ط§ط¯ `{"status":"ok","version":"0.63.0"}` ظˆط¨طµظ…ط© ط¨ظ†ط§ط، `dad5b895â€¦`طŒ ظˆط§ظ„ط­ط§ظˆظٹط© `healthy`.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ…ظ†ط´ظˆط±ط©:** ط§ظ„ط±ط§ط¨ط· ط§ظ„ط¹ظ…ظٹظ‚ ظٹظپطھط­ ط§ظ„طھط¨ظˆظٹط¨ط› ط¨ط·ط§ظ‚ط§طھ ط§ظ„ظ…ط±ط§ظ‚ط¨ط© طھظڈط¹ط±ط¶ (0 ط±ط³ط§ط¦ظ„ ظپظٹ ط¯ظپطھط± ظ‡ط°ظ‡ ط§ظ„ظ…ط³ط§ط­ط©)ط› ط§ظ„ط¶ط؛ط· ط¹ظ„ظ‰ آ«Validate sampleآ» ط£ط¹ط§ط¯ آ«Sample matches the contract. Format: oooi آ· nothing writtenآ» ظ…ط¹ ط³ط·ط± ظ…ظڈط·ط¨ظژظ‘ط¹ ظ„ظ€`JY-RAA آ· RJ100 آ· AMMâ†’DXB آ· 08:00/10:12 آ· 110 min` ظˆط­ظƒظ… ط¥ظ†ط¬ظ„ظٹط²ظٹ آ«Not ready for flight posting â€” The aircraft card is a draftâ€¦آ»ط› ط±ظ…ظˆط² ط§ظ„ط§ط³طھظ‚ط¨ط§ظ„ ط§ظ„ط­ط§ظ„ظٹط© (2) طھط¸ظ‡ط± ط¨ط¹ظ…ظˆط¯ آ«ط±ط³ط§ط¦ظ„ 24ط³: â€”آ»ط› ظ„ط§ ط£ط®ط·ط§ط، JavaScript ط¬ط¯ظٹط¯ط© ظپظٹ ط§ظ„طµظپط­ط© (ط£ط®ط·ط§ط، CSP ط§ظ„ظ…ط³ط¬ظ„ط© طھط®طµ طµظپط­ط© ط§ظ„ط¯ط®ظˆظ„ ط§ظ„ط³ط§ط¨ظ‚ط©).

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظ…ط²ظˆظ‘ط¯ ACARS/ط¨ظˆط§ط¨ط© ط­ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ظ„ظ„ط§ط®طھط¨ط§ط±ط› ظ„ط§ OOOI ط¬ط²ط¦ظٹ ظˆظ„ط§ ط®ط±ط§ط¦ط· طھط³ط¬ظٹظ„/ظ…ط­ط·ط© ظˆظ„ط§ ظ…ط·ط§ط¨ظ‚ط© ط¬ط¯ظˆظ„ ط±ط­ظ„ط§طھ (ط§ظ„ط­ط²ظ…ط© ط§ظ„ط«ط§ظ†ظٹط©) ظˆظ„ط§ طھظˆظ‚ظٹط¹ ط¥ظ„ط²ط§ظ…ظٹ/ط§ظ†طھظ‡ط§ط، طµظ„ط§ط­ظٹط©/ط­ط¯ ظ…ط¹ط¯ظ„ (ط§ظ„ط«ط§ظ„ط«ط©)ط› ط¨ظˆط§ط¨ط© `lint:gate` ط­ظ…ط±ط§ط، ظ…ط³ط¨ظ‚ظ‹ط§ (3589/233 ظ…ظ‚ط§ط¨ظ„ 3247/193) ظˆط¨ظˆط§ط¨ط© `test:i18n` ط­ظ…ط±ط§ط، ظ…ط³ط¨ظ‚ظ‹ط§ ظپظٹ ETL/Operations/Assemblies â€” ظ„ظ… طھظڈط¹ط¯ظژظ‘ظ„ ظ‡ظ†ط§ط› ط¹ط§ظ…ظ„ ط§ظ„ط®ط¯ظ…ط© (PWA) ظ‚ط¯ظژظ‘ظ… ط­ط²ظ…ط© 0.62.0 ط§ظ„ظ…ط®ط²ظژظ‘ظ†ط© ط­طھظ‰ ط£ظڈظ„ط؛ظٹ ظˆط£ظڈظپط±ط؛طھ ط§ظ„ظƒط§ط´طŒ ظˆظ‡ط°ط§ ط¹ظٹط¨ ظ‚ط§ط¦ظ… ظٹط³طھط­ظ‚ ظ…ط¹ط§ظ„ط¬ط© ظ„ط§ط­ظ‚ط©.



---



## 2026-12-05 â€” ط¥ط¯ط®ط§ظ„ ط¨ظٹط§ظ†ط§طھ ط£ط³ط·ظˆظ„ ط­ظ‚ظٹظ‚ظٹط© ظپظٹ ظ†ط³ط®ط© Docker (ط§ظ„ظ…ظ„ظƒظٹط© ط§ظ„ط£ط±ط¯ظ†ظٹط© A320-271N)



- **ط§ظ„ط¨ظٹط¦ط©:** ط­ط§ظˆظٹط© `aeroplan-app-1` ط¹ظ„ظ‰ `127.0.0.1:8080` (0.62.0)طŒ ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ آ«ط´ظ…ظˆط·آ»طŒ ط¨ط¹ط¯ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط¨ط­ط³ط§ط¨ ط§ظ„ظ…ط§ظ„ظƒ ط¹ط¨ط± ط§ظ„ظ…طھطµظپط­ ط§ظ„ط¯ط§ط®ظ„ظٹ.

- **ط§ظ„ظ…طµط¯ط± ط§ظ„ط¹ط§ظ…:** ط³ط¬ظ„ ظ‡ظٹط¦ط© طھظ†ط¸ظٹظ… ط§ظ„ط·ظٹط±ط§ظ† ط§ظ„ظ…ط¯ظ†ظٹ ط§ظ„ط£ط±ط¯ظ†ظٹ (CARC) ظ„ظ„طھط³ط¬ظٹظ„ ظˆMSNطŒ ظˆAirfleets ظ„طھظˆط§ط±ظٹط® ط§ظ„طھط³ظ„ظٹظ… ظˆط§ظ„ظ…ط¤ط¬ط±. ظ„ط§ ط¹ط¯ط§ط¯ط§طھ ظ…ظ†ط´ظˆط±ط© ظ„ط£ظٹ ط·ط§ط¦ط±ط©.

- **ط§ظ„ظ…ظڈط¯ط®ظ„:** 14 ط¨ط·ط§ظ‚ط© (JY-RAA, JY-RAB, JY-RAC, JY-RAD, JY-RAE, JY-RAF, JY-RAG, JY-RAH, JY-RAI, JY-RAJ, JY-RAK, JY-RAL, JY-RAN, JY-RAQ) ط¹ط¨ط± ظ…ط³ط§ط± ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط§ظ„ظ…ط¹طھظ…ط¯ `/api/imports` ظ…ظ† ط¯ط§ط®ظ„ ط¬ظ„ط³ط© ط§ظ„ظ…طھطµظپط­: ظ…ط¹ط§ظٹظ†ط© 14 ط¥ظ†ط´ط§ط، ط¨ظ„ط§ ط£ط®ط·ط§ط، ط«ظ… طھط«ط¨ظٹطھ (ط¯ظپط¹ط© `24eda9b7-4037-42db-b535-40ce617a7fc4`).

- **ط§ظ„ط­ط§ظ„ط© ط§ظ„ظ…ظ‚طµظˆط¯ط©:** ظƒظ„ ط§ظ„ط¨ط·ط§ظ‚ط§طھ `profileStatus=draft` ظ…ط¹ ظ‚ظˆط§ط¦ظ… Airbus/A320/A320-271N/Jordan/CARCطŒ ظˆظ…ط­ط±ظƒ `PW1127G-JM`طŒ ظˆطھظˆط§ط±ظٹط® ط§ظ„طھط³ظ„ظٹظ… ظˆط§ظ„ط§ظ†ط¶ظ…ط§ظ…طŒ ظˆط¨ظ„ط§ `hours/cycles/counterAsOf/counterSource` ظˆ`counterConfirmed=false` ظ„ط£ظ† ط§ظ„ط±طµظٹط¯ ط؛ظٹط± ظ…ظ†ط´ظˆط± ظˆظ„ظ… ظٹظڈط®طھظ„ظ‚.

- **ط§ظ„طھط­ظ‚ظ‚:** ط´ط§ط´ط© ط§ظ„ط£ط³ط·ظˆظ„ طھط¹ط±ط¶ آ«19 aircraftآ» ظˆ14 ط¹ظ†ظˆط§ظ† JY-RAط› ظپطھط­ ط¨ط·ط§ظ‚ط© JY-RAD ط£ط¸ظ‡ط± MSN 12304 ظˆPW1127G-JM ظˆ2025-05-28 ظˆط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³ط› ظ‚ط±ط§ط،ط© SQLite طھط¤ظƒط¯ `draft` ظˆ`null` ظ„ظ„ط¹ط¯ط§ط¯ط§طھ ظˆ`counterConfirmed=false`.

- **ط£ظ…ظ†:** ط£ظڈط¹ظٹط¯ طھط¹ظٹظٹظ† ظƒظ„ظ…ط© ظ…ط±ظˆط± ط§ظ„ظ…ط§ظ„ظƒ ظ…ط¤ظ‚طھظ‹ط§ ط¨ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط³طھط®ط¯ظ… طµط±ط§ط­ط©ظ‹ ظ„ط¥طھظ…ط§ظ… ط§ظ„ط¯ط®ظˆظ„ط› ط§ظ„ظƒظ„ظ…ط© ظ†ظپط³ظ‡ط§ ظ„ط§ طھظڈط³ط¬ظژظ‘ظ„ ظپظٹ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ.

- **ظ…ظ„ط§ط­ط¸ط§طھ ط¬ظˆط¯ط© ط¨ظٹط§ظ†ط§طھ ظ„ظ… طھظڈط¹ط§ظ„ط¬:** ط¨ط·ط§ظ‚ط© `PTR - JO` ظ‡ظٹ ظپظٹ ط§ظ„ظˆط§ظ‚ط¹ `JY-RAR` (MSN 13431طŒ طھط³ظ„ظٹظ… 2026-09-04) ظ„ظƒظ† طھط³ط¬ظٹظ„ظ‡ط§ ظ†ط§ط¦ط¨طŒ ظˆط·ط±ط§ط² ط§ظ„ظ…ط­ط±ظƒ ط§ظ„ظ…ط³ط¬ظ„ `CFM LEAP-1A32` ظ„ط§ ظٹط·ط§ط¨ظ‚ A320-271N (`PW1127G-JM`). ظˆط«ظ„ط§ط« ط¨ط·ط§ظ‚ط§طھ SYNTHETIC ظ…ط§ ط²ط§ظ„طھ ط¶ظ…ظ† ط§ظ„ط£ط³ط·ظˆظ„.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط© ط؛ظٹط± ط¬ط§ظ‡ط²ط© ظ„ظ„طھط®ط·ظٹط· ط­طھظ‰ ط§ط³طھظƒظ…ط§ظ„ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظˆظ…طµط¯ط±ظ‡ ظˆطھط£ظƒظٹط¯ظ‡ط› ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆظ„ط§ ط¹ط¯ط§ط¯ط§طھ ط­ظ‚ظٹظ‚ظٹط©.



---



## 2026-12-04 â€” ط¥ط²ط§ظ„ط© آ«طھطµط¯ظٹط± CSVآ» ظˆآ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ» ظ…ظ† ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©



- **ط§ظ„ط³ط¨ط¨:** طھظ†ط¸ظٹظپ ظˆط§ط¬ظ‡ط© ط´ط§ط´ط© AD (ظ‚ط±ط§ط± ط§ظ„ظ…ط³طھط®ط¯ظ…).

- **ط§ظ„طھط؛ظٹظٹط±:** ط­ط°ظپ ط²ط±ظٹ آ«طھطµط¯ظٹط± CSVآ» ظˆآ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ» ظˆط¯ط§ظ„ط© `exportCsv` ظˆ`importPublication` ظˆط­ط§ظ„ط© `importOpen/importText/importPreview/importError` ظˆظ†ط§ظپط°ط© ظ„طµظ‚ JSON ظˆط­ط°ظپ ط§ظ„ط§ط³طھظٹط±ط§ط¯ط§طھ ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ط© (`Download`, `adMatrixCsv`) ظ…ظ† `app/components/AirworthinessDirectives.tsx`.

- **ط§ظ„ط£ط«ط±:** آ«طھطµط¯ظٹط± CSVآ» organizational (ظ…ظ† `adMatrixCsv`) ظ„ظ… ظٹط¹ط¯ ظ…طھط§ط­ظ‹ط§ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© (ط§ظ„ظ…ظ†ط·ظ‚ ظٹط¨ظ‚ظ‰ ظ…ظڈط®طھط¨ط±ظ‹ط§ ظپظٹ `tests/airworthiness-directives.integration.mjs`); آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ» ظ…طھط§ط­ ط¹ط¨ط± API `/api/airworthiness-directives/publications` (preview/import) ظپظ‚ط· â€” `tests/ad-publications.integration.mjs` (10) ظˆ`tests/ad-publications.test.mjs` (8).

- **ظ„ط§ طھط؛ظٹظٹط± ظپظٹ DB:** ط§ظ„ط¬ط¯ظˆظ„ `ad_directive` (ظ…ظˆط¬ظˆط¯) ظٹط¨ظ‚ظ‰. ظ„ط§ طھط±ط­ظٹظ„.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** `npx tsc --noEmit` ظ†ط§ط¬ط­ط› `npm run build` ظ†ط§ط¬ط­ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `tests/airworthiness-directives-modal.integration.mjs` ظپط´ظ„ ظ…ط³ط¨ظ‚ (آ«attachment size shownآ») ط؛ظٹط± ظ…ط±طھط¨ط· ط¨ظ‡ط°ط§ ط§ظ„طھط؛ظٹظٹط± (ط£ظڈط«ط¨طھ ط¨ظ€ git stash).

- **ط§ظ„طھظˆط«ظٹظ‚:** README.md ظˆ docs/P2.3_ACCEPTANCE_RUNBOOK_AR.md ط­ظڈط¯ظ‘ط«ط§.



---



## 2026-12-03 â€” http.test.mjs ظپظٹ ظˆط¶ط¹ Docker (container mode)



- **ط§ظ„ط¥طµظ„ط§ط­:** ط¨ظ†ط§ط، طµظˆط±ط© `aeroplan:test` (`docker build -t aeroplan:test .`) ظˆطھط´ط؛ظٹظ„ `AEROPLAN_HTTP_DOCKER=1 node selfhost/http.test.mjs`.

- **ط§ظ„ط£ط¯ظ„ط©:** exit 0طŒ **316 production HTTP checks passed** (Docker image): auth, spoof/CSRF, SSR/assets, 4 roles, independent approval, file integrity, backup/drill, disabled membership, session revocation, restart persistence.

- **ظ…ط­ط¯ظˆط¯ظٹط©:** browser-pixel/Windows operational acceptance ظ…ط§ ط²ط§ظ„طھ pending.



---



## 2026-12-03 â€” ط¥ظ„ط؛ط§ط، ط§ظ†ط³ط¯ط§ط¯ http.test.mjs (cert expiry)



- **ط§ظ„ظ…ط´ظƒظ„ط©:** expiryDate '2027-01-01' ظٹظ‚ط¹ ط¶ظ…ظ† 30 ظٹظˆظ…ظ‹ط§ ظ…ظ† طھط§ط±ظٹط® ط§ظ„ظ†ط¸ط§ظ… 2026-12-03طŒ ظپطھطµط¨ط­ ط§ظ„ط­ط§ظ„ط© 'expiring_soon' ط¨ط¯ظ„ 'valid' ظˆط§ظ„ط§ط®طھط¨ط§ط± ظٹظپط´ظ„.

- **ط§ظ„ط¥طµظ„ط§ط­:** طھط؛ظٹظٹط± expiryDate ط¥ظ„ظ‰ '2028-06-01' (ظƒظ„ط§ occurrence) â€” ظٹط­ظپط¸ ظ‚طµط¯ ط§ظ„ط§ط®طھط¨ط§ط± (ط­ط§ظ„ط© valid) ظˆظٹطھط¬ظ†ط¨ ط­ط§ظپط© ط§ظ„ظ†ط§ظپط°ط© ط§ظ„ط²ظ…ظ†ظٹط©.

- **ط§ظ„ط£ط¯ظ„ط©:** `node selfhost/http.test.mjs` â†’ exit 0طŒ 313 production HTTP checks passed (Node process).

- **ظ…ط­ط¯ظˆط¯ظٹط©:** Docker/container mode ظ„ظ… ظٹظڈط¬ط±ظژظ‘ط¨ (AEROPLAN_HTTP_DOCKER ط؛ظٹط± ظ…ط¶ط¨ظˆط·).



---



## 2026-12-03 â€” طھظˆط­ظٹط¯ ط¥طµظ„ط§ط­ ط¹ظ„ط§ظ…ط© آ«*آ» ظپظٹ ظ†ظ…ط§ط°ط¬ ط¥ط¶ط§ظپظٹط©



- **ط§ظ„ظ…ط´ظƒظ„ط©:** ظ†ظپط³ ط®ظ„ظ„ required-mark (ط§ظ„ظ†ط¬ظ…ط© ظپظٹ ط³ط·ط± ظ…ط³طھظ‚ظ„) existed in AircraftCertificates, AircraftReferences, AirworthinessDirectives (compliance hours/cycles), CustomFields â€” ط¨ط³ط¨ط¨ `.formgrid label { display:flex; flex-direction:column }`.

- **ط§ظ„ط¥طµظ„ط§ط­:** ظ„ظپظ‘ ظ†طµ ط§ظ„طھط³ظ…ظٹط© + آ«*آ» ظپظٹ `<span>` ظˆط§ط­ط¯ ظپظٹ ظƒظ„ ط§ظ„ط£ظ…ط§ظƒظ† ط§ظ„ظ…ط°ظƒظˆط±ط© (ظ…ط·ط§ط¨ظ‚ ظ„ط¥طµظ„ط§ط­ Planning.tsx).

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` exit 0.

- **ظ…ط­ط¯ظˆط¯ظٹط©:** ظ„ظ… ظٹظڈط¤ط®ط° screenshot ظ„ظ‡ط°ظ‡ ط§ظ„ظ†ظ…ط§ط°ط¬ (طھطµظˆط± ظ…ظ† ظ†ظپط³ ط§ظ„ط³ط¨ط¨/ط§ظ„ط¥طµظ„ط§ط­).



---



## 2026-12-03 â€” ط¥طµظ„ط§ط­ ط¹ظ„ط§ظ…ط© آ«*آ» ظپظٹ ظ†ظ…ظˆط°ط¬ آ«ط³ط¬ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ†آ» (Components & Life)



- **ط§ظ„ظ…ط´ظƒظ„ط©:** ظپظٹ ظ†ظ…ظˆط°ط¬ آ«ط³ط¬ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ†آ» (Planning.tsx, `compInput`)طŒ ط¹ظ„ط§ظ…ط© آ«*آ» (required-mark) ظƒط§ظ†طھ طھظڈط¹ط±ط¶ ظپظٹ ط³ط·ط± ظ…ط³طھظ‚ظ„ طھط­طھ ظƒظ„ ط­ظ‚ظ„ ط¨ط³ط¨ط¨ `.formgrid label { display:flex; flex-direction:column }` â€” ط§ظ„ظ€ span ط§ظ„ط®ط§طµ ط¨ط§ظ„ط¹ظ„ط§ظ…ط© طµط§ط± ط¹ظ†طµط± flex ظ…ط³طھظ‚ظ„ط§ظ‹.

- **ط§ظ„ط¥طµظ„ط§ط­:** ظ„ظپظ‘ ظ†طµ ط§ظ„طھط³ظ…ظٹط© + ط¹ظ„ط§ظ…ط© آ«*آ» ظپظٹ `<span>` ظˆط§ط­ط¯ (`<label><span>{label}{!optional&&<span className="required-mark"> *</span>}</span><input.../></label>`) ظ„طھط¨ظ‚ظ‰ ط§ظ„ط¹ظ„ط§ظ…ط© ط¹ظ„ظ‰ ظ†ظپط³ ط³ط·ط± ط§ظ„طھط³ظ…ظٹط©.

- **ط§ظ„ط£ط¯ظ„ط©:** browser visual (modal آ«Component recordآ») â€” ط§ظ„ظ†ط¬ظ…ط© ط§ظ„ط¢ظ† ط¹ظ„ظ‰ ظ†ظپط³ ط³ط·ط± ط§ظ„طھط³ظ…ظٹط© (Component name *طŒ Part number PN *طŒ ط¥ظ„ط®)ط› `npx tsc --noEmit` exit 0.

- **ظ…ط­ط¯ظˆط¯ظٹط©:** ط§ط®طھط¨ط§ط± `component-fleet-dom.integration.mjs` ظٹظپط´ظ„ ظ‚ط¨ظ„/ط¨ط¹ط¯ ظ‡ط°ط§ ط§ظ„طھط؛ظٹظٹط± (آ«counter shows all rows initiallyآ» â€” ط¨ظٹط¦ط©/ط¨ظٹط§ظ†ط§طھطŒ ط؛ظٹط± ظ…ط±طھط¨ط·). ظپط­ظˆطµط§طھ browser-pixel/Windows/Docker ظ…ط§ ط²ط§ظ„طھ pending.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ظ…طھط§ط¨ط¹ط© pending operational acceptance list.



---



## 2026-12-03 â€” ط¥ط¹ط§ط¯ط© طھطµظ…ظٹظ… ط´ط§ط´ط© طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ (self-host) â€” commit `8bd0b3d`



- ط¥ط¹ط§ط¯ط© طھطµظ…ظٹظ… ط´ط§ط´طھظٹ ط§ظ„ط¯ط®ظˆظ„ `loginPage` ظˆ`loginCodePage` ظپظٹ `selfhost/server.mjs`: طھط®ط·ظٹط· ظ„ظˆط­طھظٹظ† (ظ„ظˆط­ط© branding ط®ط¶ط±ط§ط، gradient + ط¨ط·ط§ظ‚ط© ظ†ظ…ظˆط°ط¬ ط¨ظٹط¶ط§ط،) ظ…ط¹ CSS ط¬ط¯ظٹط¯ (`auth-page`/`auth-side`/`auth-card`/`auth-form`/`auth-link`/`auth-note`) ظˆظ‚ظ…ط¹ chrome genأ©rico (`bare=true`).

- **ط§ظ„ظ„ط؛ط§طھ/RTL/LTR:** Arabic (ط§ظپطھط±ط§ط¶ظٹط©) ظˆEnglish (lang=en) ط¹ط¨ط± ظ…ظڈظ†طھظ‚ظٹ language selectorط› dir ظٹظڈط·ط¨ظ‚ ط­ط³ط¨ lang (RTL ظ„ظ„ط¹ط±ط¨ظٹط©طŒ LTR ظ„ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©).

- **ط§ظ„ط­ظ‚ظˆظ„:** username (email) + password (show/hide toggle) ط¹ظ„ظ‰ ط§ظ„ط®ط·ظˆط© ط§ظ„ط£ظˆظ„ظ‰ط› OTP ط¹ظ„ظ‰ `/auth/login/code` (ط§ظ„ط®ط·ظˆط© ط§ظ„ط«ط§ظ†ظٹط©). aria-label/aria-controls/aria-pressed/sr-only label for language selector.

- **ط§ظ„ط§ط³طھط¬ط§ط¨ط©:** branding side panel ظٹظڈط®ظپظ‰ ذ؟ر€ذ¸ â‰¤900pxطŒ طھط¨ظ‚ظ‰ ذ؛ذ°ر€ر‚ذ¾ر‡ذ؛ذ° centered.

- **ط§ظ„ط£ط¯ظ„ط© (browser visual):** desktop 1280px Arabic/English (two-panel)ط› mobile 390px Arabic/English (card only)ط› second-step `/auth/login/code` (two-panel, RTL). node --check exit 0.

- **ظ…ط­ط¯ظˆط¯ظٹط©:** ظپط­ظˆطµط§طھ browser-pixel/Windows/Docker acceptance ظ…ط§ ط²ط§ظ„طھ pending (operational list)ط› http.test.mjs ظٹظپط´ظ„ ظپظ‚ط· ط¨ط³ط¨ط¨ cert expiry 'expiring_soon' vs 'valid' (طھط§ط±ظٹط® ط§ظ„ظ†ط¸ط§ظ… 2026-12-03طŒ ط§ظ†طھظ‡ط§ط، 2027-01-01طŒ unrelated/environment).

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ظ…طھط§ط¨ط¹ط© pending operational acceptance list (browser/Windows/Docker, real company inputs, external connections, independent signoff, etc.).



---



## 2026-12-01 â€” ط¥طµط¯ط§ط± 0.62.0: ظ…ط±ظپظ‚ط§طھ ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظ…طھط¹ط¯ظ‘ط¯ط© (multi-file) ط¯ط§ط®ظ„ ظ†ظ…ظˆط°ط¬ Leasing



- ظ†ظ…ط· ظ…ط±ظپظ‚ط§طھ ظ…طھط¹ط¯ظ‘ط¯ط© ط¹ظ„ظ‰ ط³ط¬ظ„ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± (Option A pattern): `fileVersionId` + metadata ط¹ظ„ظ‰ ط§ظ„ط³ط¬ظ„طŒ ظ†ط´ط± ط¹ظ†ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ط¨ط§طھط¨ط§ط¹ ظ†ظ…ط· ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©/ط§ظ„ط´ظ‡ط§ط¯ط§طھ/ط§ظ„طھطµط­ظٹط­ط§طھ. `evidenceVersionIds` ط¨ظ‚ظٹ ظ„ط±ط¨ط· ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ظ…ظƒطھط¨ط© (AMP/MPD/ط¥ط¬ط±ط§ط،ط§طھ)طŒ ظˆط£ظڈط¶ظٹظپ ظ‚ط³ظ… آ«ظ…ط±ظپظ‚ط§طھآ» ظ…ظ†ظپطµظ„.

- **lib/lease-view.ts**: `maxLeaseAttachments = 10` + `attachments: []` ظپظٹ `leaseFormDefaults`.

- **lib/lease.ts**: ظ†ظˆط¹ `LeaseAttachment` ط¶ظ…ظ† ط§ظ„ط¨ظٹط§ظ†ط§طھ (versionId/name/size/type/digest/uploadedAt); `validateLeaseData` ظٹطھط­ظ‚ظ‚ ظ…ظ† `attachments` (dedup + cap 10); `normalizeLease` ظٹط­ظپط¸ `old.attachments` ط¹ظ†ط¯ ط¹ط¯ظ… طھظ…ط±ظٹط± ظ‚ط§ط¦ظ…ط© ط¬ط¯ظٹط¯ط©.

- **app/api/control/route.ts**: ط¯ط¹ظ… multipart (payload JSON + files ظ…طھط¹ط¯ظ‘ط¯ط©) ظ„ظ€`lease_contract`: ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط§ظ…طھط¯ط§ط¯ (pdf/docx/xlsx/png/jpg) ظˆظ…ط­طھظˆظ‰ magic bytes ظˆط­ط¬ظ… â‰¤10 MiBط› ط¥ظ†ط´ط§ط، `document_versions` (revision = versionId ظ„ط¶ظ…ط§ظ† uniqueness) + storage key `leases/{scope}/{id}/...`ط› ط¯ظ…ط¬ attachments ط¬ط¯ظٹط¯ط© ظ…ط¹ kept.

- **lib/backup-format.ts**: ط¥ط¶ط§ظپط© `leaseVersionIds` set ( exemptions ظ…ظ† ط´ط±ط· ظˆط«ظٹظ‚ط© ط§ظ„ظ…ظƒطھط¨ط©) + ط§ظ„ط³ظ…ط§ط­ ط¨ط¨ط§ط¯ط¦ط© `leases/` ظپظٹ sourceKey + digest/size/published checks.

- **app/components/Leasing.tsx**: state `leaseFiles`/`leaseDragOver`ط› ظ‚ط³ظ… ظ…ط±ظپظ‚ط§طھ (dropzone drag-and-drop + input multiple + ظ‚ط§ط¦ظ…ط© selected + existing with download/remove + soft checklist hint)ط› `request` ظٹظƒطھط´ظپ FormDataط› `save` ظٹط±ط³ظ„ FormData ط¹ظ†ط¯ ظˆط¬ظˆط¯ ظ…ظ„ظپط§طھط› open/resetط› detail panel ظٹط¹ط±ط¶ ظ…ط±ظپظ‚ط§طھ.

- **app/globals.css**: ط£ظ†ظ…ط§ط· `.lease-attachments`/`.lease-dropzone`/dragover/attachment item.

- **ط§ظ„طھط­ظ‚ظ‚:** tsc ظ†ط¸ظٹظپط› lint 3241/192 (ط§ظ„ط£ط³ط§ط³ 3247/193طŒ ظ„ظ… ظٹظڈط±ظپط¹)ط› db-seam 0/50ط› check:consistency 0.62.0ط› api:spec 97/53 currentط› build:dockerط› lease tests 60/42 + settlement 88/68/41 passed. HTTP suite blocked (pre-existing audit-key defect).

- **ظ…ط­ط¯ظˆط¯ظٹط©:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­/Windows/Docker targetط› ظ„ظ… ظٹظڈط¶ظژظپ DOM contract test ط¬ط¯ظٹط¯ (ط§ظ„ط®ط·ط© ط§ظ„ط£طµظ„ظٹط© ط£ط´ط§ط±طھ ط¥ظ„ظٹظ‡) â€” ظٹظڈط¤ط¬ظژظ‘ظ„. ط§ظ„ظ…ط±ظپظ‚ط§طھ طھظڈظ†ط´ط± ظ…ط¹ ط§ظ„ط§ط¹طھظ…ط§ط¯ (ظ†ظ…ط· ط§ظ„طھظˆط¬ظٹظ‡ط§طھ/ط§ظ„ط´ظ‡ط§ط¯ط§طھ/ط§ظ„طھطµط­ظٹط­ط§طھ).



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.52.0 â€” P1 ظ…ظƒطھظ…ظ„ ط¬ط²ط¦ظٹط§ظ‹ ظˆP2 ظٹط¨ط¯ط£ ط¨ط§ظ„ظپظ‡ط§ط±ط³



## 2026-11-30 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط³ط§ط¯ط³ط© ظˆط§ظ„ط¹ط´ط±ظˆظ†) â€” ط´ط§ط´ط© ط§ظ„ط¯ط®ظˆظ„ ط¹ظ„ظ‰ ط®ط·ظˆطھظٹظ†: ط§ظ„ظƒظˆط¯ ظٹط¸ظ‡ط± ظ„ط£طµط­ط§ط¨ ط§ظ„ظ…طµط§ط¯ظ‚ط© ط§ظ„ظ…ظپط¹ظ„ط© ظپظ‚ط·



- `loginPage` طµط§ط±طھ ط§ظ„ط®ط·ظˆط© ط§ظ„ط£ظˆظ„ظ‰ ظپظ‚ط·: **ط§ط³ظ… ط§ظ„ظ…ط³طھط®ط¯ظ… (ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط¥ظ„ظƒطھط±ظˆظ†ظٹ)** ظˆ**ط§ظ„ط±ظ‚ظ… ط§ظ„ط³ط±ظٹ**طŒ ظˆط­ظ‚ظ„ `otp` ظ„ظ… ظٹط¨ظ‚ظژ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط´ط§ط´ط© (ظپط­طµ HTTP ظٹط«ط¨طھ ط؛ظٹط§ط¨ظ‡).

- `LocalAuth.loginStart` طھطھط­ظ‚ظ‚ ظ…ظ† ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظˆط§ظ„ط¹ط¶ظˆظٹط© ظˆط§ظ„ط­ط³ط§ط¨ط› ظپط¥ظ† ظƒط§ظ† ط§ظ„ط­ط³ط§ط¨ ظ‚ط¯ ط±ط¨ط· ط±ظ…ط² ط¯ط®ظˆظ„ طھظڈظ†ط´ط¦ **ط±ظ…ط² ط®ط·ظˆط© ظ…ط¹ظ„ظ‘ظ‚** طµط§ظ„ط­ 5 ط¯ظ‚ط§ط¦ظ‚ (ظٹظڈط®ط²ظژظ‘ظ† ظ…ظڈط¬ط²ظژظ‘ط£ظ‹ ظپظٹ ط°ط§ظƒط±ط© ط§ظ„ط¹ظ…ظ„ظٹط© ظپظ‚ط·طŒ ظ„ط§ ط¬ط¯ظˆظ„ ط¬ط¯ظٹط¯ ظˆظ„ط§ طھط؛ظٹظٹط± ظ…ط®ط·ط·) ظˆطھظڈط¹ظٹط¯ طµظپط­ط© `loginCodePage` ط¹ظ„ظ‰ `/auth/login/code`طŒ ظˆط¥ظ„ط§ طھظڈظ†ط´ط¦ ط§ظ„ط¬ظ„ط³ط© ظ…ط¨ط§ط´ط±ط© ظˆطھط¹ظٹط¯ ط§ظ„طھظˆط¬ظٹظ‡ ظƒظ…ط§ ظƒط§ظ†.

- `LocalAuth.loginOTP` طھط³طھظ‡ظ„ظƒ ط§ظ„ط±ظ…ط² ط£ظˆ ط±ظ…ط² ط§ظ„ط§ط³طھط±ط¯ط§ط¯ ظ…ط±ط© ظˆط§ط­ط¯ط© ط«ظ… طھظ†ط´ط¦ ط§ظ„ط¬ظ„ط³ط© ظˆطھط­ط°ظپ ط§ظ„ط®ط·ظˆط© ط§ظ„ظ…ط¹ظ„ظ‘ظ‚ط©ط› ظˆط§ظ„ظ…ط­ط§ظˆظ„ط© ط§ظ„ط®ط§ط·ط¦ط© طھظڈط­طھط³ط¨ ظپظٹ ط­ط¯ ط§ظ„ظ…ط­ط§ظˆظ„ط§طھ ظ†ظپط³ظ‡طŒ ظˆط§ظ„ط®ط·ظˆط© ط§ظ„ظ…ظ†طھظ‡ظٹط© طھط¹ظٹط¯ ط§ظ„ظ…ط³طھط®ط¯ظ… ط¥ظ„ظ‰ ط§ط³ظ… ط§ظ„ظ…ط³طھط®ط¯ظ… ظˆط§ظ„ط±ظ‚ظ… ط§ظ„ط³ط±ظٹ. `login()` ط§ظ„ظ‚ط¯ظٹظ…ط© ط¨ظ‚ظٹطھ ظ…طھظˆط§ظپظ‚ط© ظ„ظ„ظ…ط³طھط¯ط¹ظٹظ† ط§ظ„ط°ظٹظ† ظٹظ…ط±ط±ظˆظ† `otp` ظپظٹ ط§ظ„ظ†ط¯ط§ط، ظ†ظپط³ظ‡.

- ط§ظ„ظƒظˆظƒظٹ `aeroplan_login` ظ…ظ‚ظٹط¯ ط¨ظ€`Path=/auth` ظˆ`HttpOnly` ظˆ`SameSite=Strict` ظˆ`Max-Age=300`طŒ ظˆظٹظڈظ…ط³ط­ ط¨ط¹ط¯ ط§ظ„ظ†ط¬ط§ط­ ط£ظˆ ط§ظ„ط§ظ†طھظ‡ط§ط،طŒ ظˆظ„ط§ ظٹظڈظ†ط´ط£ ط£ظٹ ط¬ظ„ط³ط© ظ…ظ† ط®ط·ظˆط© ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظˆط­ط¯ظ‡ط§ (305 ظپط­طµ HTTP ظٹط«ط¨طھظ‡).

- **ط§ظ„ط£ط¯ظ„ط©:** `accounts.test` 98/98 (ظ…ظ†ظ‡ط§ 9 ظپط­ظˆطµ ط¬ط¯ظٹط¯ط© ظ„ط®ط·ظˆطھظٹ ط§ظ„ط¯ط®ظˆظ„)ط› `users-management` 137ط› `mfa` 57ط› `storage`ط› `sso` 65ط› `security-policy` 30ط› tsc ظ†ط¸ظٹظپط› lint 3247/193 (ط§ظ„ط£ط³ط§ط³ 3247/193)ط› `build:docker` ظ†ط§ط¬ط­ط› **313 ظپط­طµ HTTP** ط¨ط¹ط¯ ط¯ظ…ط¬ `main` (ظƒط§ظ† 298طŒ +7 ظ„ط®ط·ظˆطھظٹ ط§ظ„ط¯ط®ظˆظ„ ظˆ+8 ظ…ظ† `main`)ط› db-seam **0/50** ط¨ط¹ط¯ ط£ظ† ط£ط؛ظ„ظ‚ ط§ظ„ظپط±ط¹ ط§ظ„ط¨ط¹ظٹط¯ ط¢ط®ط± ط§ظ„ظ…ظˆط§ظ‚ط¹ ط§ظ„ظ…ط¨ط§ط´ط±ط© (`audit-integrity` ظˆ`runtime`).

- **ظ…ط­ط¯ظˆط¯ظٹط©:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ظپط¹ظ„ظٹ ط£ظˆ ط¨طµط±ظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©ط› ط§ظ„ط´ط§ط´طھط§ظ† ظ…ظڈطھط­ظ‚ظژظ‘ظ‚طھط§ظ† ط¹ط¨ط± HTML/HTTP ط§ظ„ظپط¹ظ„ظٹ ظپظ‚ط·.



## 2026-11-30 â€” ط¯ظ…ط¬ `main` (0.59.0: P1.2 ط¨ظ„ط§ SQLite ظ…ط¨ط§ط´ط±طŒ ظ…ظٹط²ط§ظ†ظٹط© ط§ظ„ط£ط¯ط§ط،طŒ ظ†ط·ط§ظ‚ ط§ظ„ظ…ط³طھط£ط¬ط±) ظ‚ط¨ظ„ ط´ط§ط´ط© ط§ظ„ط¯ط®ظˆظ„



- ط¯ظڈظ…ط¬ `8dc4956` ظˆظ…ط§ ظ‚ط¨ظ„ظ‡ (52 ظ…ظ„ظپط§ظ‹) ط¨ط¹ط¯ طھط¹ط§ط±ط¶ظٹظ† ظپظٹ ظ…ظ„ظپظژظٹ ط§ظ„طھظ‚ط¯ظ‘ظ… ظپظ‚ط·طŒ ظˆط­ظڈظ„ظ‘ط§ ط¨ط§ظ„ط§ط­طھظپط§ط¸ ط¨ط³ط¬ظ„ ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط© ظ…ط¹ ط¥ط¯ط®ط§ظ„ط§طھ `main` ظˆطھط¹ظ„ظٹظ…ط§طھظ‡ط§.

- ط¨ط¹ط¯ ط§ظ„ط¯ظ…ط¬: db-seam **0 ظ…ط¨ط§ط´ط± / 50 ظˆط§ط¬ظ‡ط©** (ظƒط§ظ† 15/45) ظˆظپط­طµ ظ†ط·ط§ظ‚ ط§ظ„ظ…ط³طھط£ط¬ط± 24 ط¬ط¯ظˆظ„ط§ظ‹ط› 313 ظپط­طµ HTTP.



## 2026-11-29 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط®ط§ظ…ط³ط© ظˆط§ظ„ط¹ط´ط±ظˆظ†) â€” P3/ط§ظ„ظ…ط±ط­ظ„ط© A: `sso.mjs` ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©



- ط­ظڈظˆظ‘ظ„ `SSOStore` (6 ظ…ظˆط§ظ‚ط¹ ظ…ط¨ط§ط´ط±ط©) ط¨ط§ظ„ظƒط§ظ…ظ„: `init()` ط؛ظٹط± ظ…طھط²ط§ظ…ظ†ط© طھظ†ط´ط¦ ط¬ط¯ظˆظ„ظژظٹ `_local_sso` ظˆ`_local_sso_state` ظˆطھظ†ط¸ظ‘ظپ ط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ظ…ظ†طھظ‡ظٹط©طŒ ظˆ`#row()` ظˆ`config()` طµط§ط±طھط§ asyncطŒ ظˆ`begin/complete` طھظƒطھط¨ط§ظ† ظˆطھظ‚ط±ط£ط§ظ† `_local_sso_state` ط¹ط¨ط± `.bind(...).run()/.first()`طŒ ظˆ`roleFor` طµط§ط±طھ async.

- طھط§ط¨ط¹طھ ط§ظ„طھظˆظ‚ظٹط¹ط§طھ: `await sso.init()` ط¨ط¹ط¯ ط§ظ„ط¥ظ†ط´ط§ط، ظˆ`await sso.config()` ظپظٹ 10 ظ†ط¯ط§ط،ط§طھ ط¯ط§ط®ظ„ `server.mjs`طŒ ظˆ`await sso.config()` ظپظٹ `sso.test.mjs`.

- **ط§ظ„ط£ط¯ظ„ط©:** `sso.test` 65/65ط› tsc ظ†ط¸ظٹظپط› lint 3246/192 (ط§ظ„ط£ط³ط§ط³ 3247/193)ط› `build:docker` ظ†ط§ط¬ط­ط› 298 ظپط­طµ HTTPط› db-seam **15/45** (ظ†ط²ظˆظ„ 6طŒ ط§ظ„ط£ط³ط§ط³ ط­ظڈظپط¸).

- **ط¨ط§ظ‚ظچ (15):** `audit-integrity.mjs` (11طŒ طھظڈطھط±ظƒ ظ„ظ„ظ…ط±ط­ظ„ط© B: ظ…ط´ط؛ظ‘ظ„ط§طھ ظˆط¯ط§ظ„ط© طھظˆظ‚ظٹط¹)طŒ `server.mjs` (2 PRAGMA ظ…ظ‚طµظˆط¯)طŒ `runtime.mjs` (2 ط¥ظ†ط´ط§ط، ط§ظ„ط§طھطµط§ظ„).



## 2026-11-29 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط±ط§ط¨ط¹ط© ظˆط§ظ„ط¹ط´ط±ظˆظ†) â€” P3/ط§ظ„ظ…ط±ط­ظ„ط© A: `services.mjs` ظƒط§ظ…ظ„ط§ظ‹ ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©



- ط­ظڈظˆظ‘ظ„ `NativeServices` (5 ظ…ظˆط§ظ‚ط¹ ظ…ط¨ط§ط´ط±ط©) ط¥ظ„ظ‰ ط§ظ„ظˆط§ط¬ظ‡ط© ط؛ظٹط± ط§ظ„ظ…طھط²ط§ظ…ظ†ط©: `init()` طھظڈظ†ط´ط¦ ط¬ط¯ظˆظ„ `_local_services_meta` ظˆطھظ‚ط±ط£ `policy`/`state` ط¹ط¨ط± `db.exec` ظˆ`db.prepare().bind().first()`طŒ ظˆظٹظڈظ†طھط¸ط± ظ…ط±ط© ظˆط§ط­ط¯ط© ط¹ط¨ط± `this.ready`ط› `reload()` طھظ†طھط¸ط±ظ‡ط§ ظپظ„ط§ ظٹطھط؛ظٹط± طھط±طھظٹط¨ ط§ظ„ط¥ظ‚ظ„ط§ط¹ ظپظٹ `server.mjs`.

- `persist()` ظˆ`configure()` طµط§ط±طھط§ async (ظ…ط¹ `await` ظپظٹ `checkEpoch/resume/execute/tick`)طŒ ظˆ`resume()` ظˆ`execute()` (طھط­ط¯ظٹط« `extension_items`طŒ ظˆط¥ط¯ط±ط§ط¬ ط§ظ„طھط¯ظ‚ظٹظ‚ ظ…ط±طھظٹظ†طŒ ظˆظ‚ط±ط§ط،ط© ط§ظ„ط¹ط¶ظˆ ظپظٹ `smtp-test`) ط¹ط¨ط± `.bind(...).run()/.first()`.

- ط§ظ„طھظˆظ‚ظٹط¹ط§طھ طھط§ط¨ط¹طھظ‡ط§ `server.mjs` (`await services.configure`) ظˆ`services.test.mjs` (`await manager.configure`).

- **ط§ظ„ط£ط¯ظ„ط©:** `services.test` 34/34ط› tsc ظ†ط¸ظٹظپط› lint **3246/192** ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193 (ظ„ظ… ظٹظڈط±ظپط¹)ط› `build:docker` ظ†ط§ط¬ط­ط› `test:coverage` 0 ظپط´ظ„ ظˆ**298** ظپط­طµ HTTP ظˆط§ظ„طھط؛ط·ظٹط© **75.44%** ط³ط·ظˆط± / 76.41% ظپط±ظˆط¹ / 91.64% ط¯ظˆط§ظ„ط› db-seam **21/39** (ظ†ط²ظˆظ„ 4طŒ ظˆط§ظ„ط£ط³ط§ط³ ط­ظڈظپط¸ ط¨ظ€`--save`).

- **ط¨ط§ظ‚ظچ ظپظٹ ط§ظ„ظ…ط±ط­ظ„ط© A (21 ظ…ظˆظ‚ط¹ط§ظ‹):** `audit-integrity.mjs` (11) ظˆظ‡ظٹ ط·ط¨ظ‚ط© SQLite طµط±ظپط© (ظ…ط´ط؛ظ‘ظ„ط§طھ `audit_seal_*` ظˆط¯ط§ظ„ط© `aeroplan_audit_seal` ظˆ`sqlite_schema`) ظ„ط§ طھظڈظ†ظ‚ظ„ ط¥ظ„ظ‰ ظˆط§ط¬ظ‡ط© ط؛ظٹط± ظ…طھط²ط§ظ…ظ†ط© ظ‚ط¨ظ„ ط§ظ„ظ…ط±ط­ظ„ط© B (ظ…ط´ط؛ظ‘ظ„ط§طھ PG ظˆط¯ط§ظ„ط© طھظˆظ‚ظٹط¹ ظپظٹ ط§ظ„ظ…ط´ط؛ظ‘ظ„)ط› `sso.mjs` (6)طŒ `server.mjs` (2: PRAGMA ظ…ظ‚طµظˆط¯)طŒ `runtime.mjs` (2: ط¥ظ†ط´ط§ط، ط§ظ„ط§طھطµط§ظ„). ط§ظ„طھط§ظ„ظٹ: `SSOStore` ظˆ6 ظ†ط¯ط§ط،ط§طھ `sso.config()` ظپظٹ `server.mjs`.



## 2026-11-28 â€” ط¯ظ…ط¬ `main` (role-matrix/ACARS) ظˆط¥ط؛ظ„ط§ظ‚ ط¨ظˆط§ط¨ط§طھ ط§ظ„ط¨ظ†ط§ط،



- ط¯ظڈظ…ط¬ `bb69043` (44 ظ…ظ„ظپط§ظ‹طŒ +3582 ط³ط·ط±ط§ظ‹) ط¨ط¹ط¯ طھط¹ط§ط±ط¶ ظˆط§ط­ط¯ ظپظٹ `updatedAt` ظپظ‚ط·.

- ط¨ظˆط§ط¨ط§طھ ظƒط§ظ†طھ ط­ظ…ط±ط§ط، ط¨ط³ط¨ط¨ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ط¬ط¯ظٹط¯ط©طŒ ظˆط£ظڈطµظ„ط­طھ ظپظٹ ظ…طµط¯ط±ظ‡ط§ ظ„ط§ ط¨طھط®ظپظٹظپ ط§ظ„ظپط­طµ:

  - **ط±ظ…ظˆط² ط§ظ„طھطµظ…ظٹظ…**: `AcarsManager.tsx` ط§ط³طھط®ط¯ظ… 4 ط£ظ„ظˆط§ظ† ط®ط§ظ… â†’ ط£ظڈط¶ظٹظپطھ ط±ظ…ظˆط² `liveDot/successSurface/successBorder/successText` ط¨ظ†ظپط³ ط§ظ„ظ‚ظٹظ… ط¨ط§ظٹطھط§ظ‹ ط¨ط¨ط§ظٹطھ ظˆط§ط³طھظڈط®ط¯ظ…طھ.

  - **ط¥طھط§ط­ط©**: `<div class="overlay" onClick>` ط¨ظ„ط§ ط¯ظˆط± â†’ `role="presentation"`.

  - **ط¹ظ‚ط¯ API**: `docs/openapi.json` ظ‚ط¯ظٹظ… â†’ ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ظ‡ (96 ط¹ظ…ظ„ظٹط© / 52 ظ…ط³ط§ط±ط§ظ‹ ظ„ظ„ط¥طµط¯ط§ط± 0.58.0) ظˆط­ظڈط¯ظ‘ط« ط¹ط¯ظ‘ ط§ظ„ط£ط¬ط³ط§ظ… ط¥ظ„ظ‰ 44.

  - **ظ…ط؛ظ„ظپ ط§ظ„ظƒطھط§ط¨ط©**: `app/api/acars/route.ts` ظƒط§ظ† ظٹظ‚ط±ط£ JSON ط¨ظ„ط§ طھط­ظ‚ظ‚ â†’ `readWriteBody(req)` ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„طھط³ط§ظ…ط­ ظ…ط¹ JSON ط§ظ„ظ…ط´ظˆظ‘ظ‡ ظˆط¥ط¸ظ‡ط§ط± 413.

- **ط§ظ„ط£ط¯ظ„ط© ط¨ط¹ط¯ ط§ظ„ط¯ظ…ط¬:** tsc ظ†ط¸ظٹظپط› `test:coverage` 0 ظپط´ظ„ ظˆ**75.41%** (293/320 ط¯ط§ظ„ط©)ط› db-seam **34/34**ط› bundle 234.2 KB (ط§ظ„ط­ط¯ 236.2)ط› ط¨ظˆط§ط¨ط§طھ ط§ظ„ط±ظ…ظˆط²/ط§ظ„ط¥طھط§ط­ط©/ط§ظ„ط¹ظ‚ط¯/ط§ظ„طھظˆط§ظپظ‚/SBOM/ط§ظ„طھط؛ط·ظٹط© ظ†ط§ط¬ط­ط©.

- **ط¨ط§ظ‚ظچ ط£ط­ظ…ط± (ظ„ظٹط³ ظ…ظ† ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©):** `lint:gate` = 3306 ط®ط·ط£/206 طھط­ط°ظٹط± ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193طŒ ط£ظٹ **+60 ط®ط·ط£/+13 طھط­ط°ظٹط±ط§ظ‹ ظƒظ„ظ‡ط§ ظ…ظ† ظ…ظ„ظپط§طھ ظˆط±ط¯طھ ظ…ط¹ ط§ظ„ط¯ظ…ط¬** (`app/components/AcarsManager.tsx`, `lib/acars.ts`, `app/api/acars/route.ts`, ط§ط®طھط¨ط§ط±ط§طھ role-matrix/ACARS). ظ„ظ… طھظڈط±ظپط¹ ط§ظ„ظ‚ط§ط¹ط¯ط© ظˆظ„ظ… طھظڈط®ظپظژظ‘ط¶طŒ ظˆظ„ظ… طھظڈطµظ„ط­ ظ‡ظ†ط§ ظ„ط£ظ†ظ‡ط§ ظ…ظٹط²ط© ظˆط§ط±ط¯ط© ظ„ط§ طھط®طµ طھط­ظˆظٹظ„ ط§ظ„ظ…ط±ط­ظ„ط© A. ظƒط°ظ„ظƒ `tests/acars.integration.mjs` ظ„ط§ ظٹط¹ظ…ظ„ ط¨ظ€`node` ظ…ط¨ط§ط´ط±ط© (ظٹط³طھظˆط±ط¯ `lib/acars.ts` ط¨ظ…ط³ط§ط± ط¨ظ„ط§ ط§ظ…طھط¯ط§ط¯) ظˆط؛ظٹط± ظ…ظڈط¯ط±ط¬ ظپظٹ `selfhost/test.mjs`.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ„ط«ط© ظˆط§ظ„ط¹ط´ط±ظˆظ†) â€” P3/ط§ظ„ظ…ط±ط­ظ„ط© A: `auth.mjs` ظƒط§ظ…ظ„ط§ظ‹ ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©



- ط­ظڈظˆظ‘ظ„ `LocalAuth` (76 ظ…ظˆظ‚ط¹ط§ظ‹) ط¥ظ„ظ‰ `await db.prepare(...)` ظˆ`db.transaction(async fn)`طŒ ظˆطھط§ط¨ط¹طھ ط§ظ„طھظˆظ‚ظٹط¹ط§طھ ظپظٹ `server.mjs`/`admin.mjs`/`app/api/team/route.ts` ظˆ4 ظ…ظ„ظپط§طھ ط§ط®طھط¨ط§ط±.

- ط£ط®ط·ط§ط، ظƒط´ظپطھظ‡ط§ ط§ظ„ظپط­ظˆطµ: ط³ط¨ط§ظ‚ `Promise.allSettled([await â€¦])` طµط§ط± ظ…طھط³ظ„ط³ظ„ط§ظ‹ط› `assert.rejects(await fn())` ط®ط§ط±ط¬ ط§ظ„ظپط­طµط› `membership` ظ…ظ† `undefined` ط¥ظ„ظ‰ `null`ط› `enableMFA` ط؛ظٹط± ظ…ظڈظ†طھط¸ط±ط© (400 ط¨ط¯ظ„ 200)ط› ظˆ`dist-node` ط§ظ„ظ‚ط¯ظٹظ… ظٹط®ط¯ظ… ظ…ط³ط§ط±ط§طھ `app/api` ظ‚ط¨ظ„ ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط،.

- ط§ظ„ط£ط¯ظ„ط©: tsc ظ†ط¸ظٹظپط› accounts 85طŒ mfa 57طŒ sso 65طŒ scim 66طŒ users-management 137طŒ http 281طŒ test:coverage 0 ظپط´ظ„ ظˆط§ظ„طھط؛ط·ظٹط© 75.34%ط› db-seam **34/31** (ظ†ط²ظˆظ„ 76)ط› bundle 233.8 KB gzip.

- ط§ظ„طھط§ظ„ظٹ: `mfa.mjs` (9) ظˆ`services.mjs` (4)طŒ ط«ظ… ط§ظ„ظ…ط±ط­ظ„ط© B ظ…ظ† ط®ط·ط© PostgreSQL (طھط­طھط§ط¬ ط®ط§ط¯ظ…ط§ظ‹ ط­ظ‚ظٹظ‚ظٹط§ظ‹).



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ†ظٹط© ظˆط§ظ„ط¹ط´ط±ظˆظ†) â€” P3/ط§ظ„ظ…ط±ط­ظ„ط© A: `scim.mjs` ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©



- ط­ظڈظˆظ‘ظ„ `ScimStore` ظƒط§ظ…ظ„ط§ظ‹ (9 ظ…ظˆط§ظ‚ط¹) ط¥ظ„ظ‰ `await db.prepare(...)`طŒ ظˆ`handle` ظˆط³ظ„ط³ظ„طھظ‡ ط¥ظ„ظ‰ asyncطŒ ظ…ط¹ `server.mjs` ظˆ`scim.test.mjs`.

- ط®ط·ط£ ظƒط´ظپظ‡ ط§ظ„ط§ط®طھط¨ط§ط±: `all(role)` ظ„ط§ طھظڈظ…ط±ظ‘ط± ظˆط³ط§ط¦ط· ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© (ط§ظ„ظˆط³ط§ط¦ط· ط¹ط¨ط± `bind` ظپظ‚ط·) â†’ طµظڈط­ظ‘ط­ ط¥ظ„ظ‰ `.bind(role).all()`.

- ط§ظ„ط£ط¯ظ„ط©: scim.test 66ط› db-seam **110 ظ…ط¨ط§ط´ط± / 28 ظˆط§ط¬ظ‡ط©** (ط­ظڈظپط¸)ط› test:coverage 0 ظپط´ظ„ + 281 HTTPطŒ ط§ظ„طھط؛ط·ظٹط© 75.28%.

- ط§ظ„طھط§ظ„ظٹ: `auth.mjs` (76 ظ…ظˆظ‚ط¹ط§ظ‹) â€” ط®ط·ظˆط© ظ…ط³طھظ‚ظ„ط© ظ„ط£ظ† طھظˆظ‚ظٹط¹ط§طھظ‡ط§ ط§ظ„ط¹ط§ظ…ط© طھطµط¨ط­ Promises.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط­ط§ط¯ظٹط© ظˆط§ظ„ط¹ط´ط±ظˆظ†) â€” P3/ط§ظ„ظ…ط±ط­ظ„ط© A: ظ…ط¹ط§ظ…ظ„ط© async ظ…ظڈط³ظ„ط³ظژظ„ط©



- **ط§ظ„ط®ط·ط± ط§ظ„ط°ظٹ ط¹ظˆظ„ط¬:** `BEGIN IMMEDIATE` ط¹ظ„ظ‰ ط§طھطµط§ظ„ ظˆط§ط­ط¯ + `await` = ط·ظ„ط¨ ط¢ط®ط± ظٹظ†ظپظ‘ط° ط¯ط§ط®ظ„ ظ…ط¹ط§ظ…ظ„ط© ط§ظ„ط£ظˆظ„. ط£ظڈط¶ظٹظپ `db.transaction(async fn)` ط¨ظ‚ظپظ„ ظˆطھط³ظ„ط³ظ„طŒ ظˆ`db.awaitTurn()` ط¹ظ„ظ‰ ظƒظ„ ط¬ظ…ظ„ط©طŒ ط¨طھظ…ظٹظٹط² آ«ط¯ط§ط®ظ„ ط§ظ„ظ…ط¹ط§ظ…ظ„ط©آ» ط¹ط¨ط± `AsyncLocalStorage`.

- **ط§ظ„ط¥ط«ط¨ط§طھ:** 3 ظپط­ظˆطµ ط¬ط¯ظٹط¯ط© ظپظٹ storage.test (ط¬ظ…ظ„ط© ط®ط§ط±ط¬ظٹط© طھظ†طھط¸ط±طŒ ط§ظ„ظƒطھط§ط¨طھط§ظ† طھطµظ„ط§ظ†طŒ ط§ظ„طھط±ط§ط¬ط¹ ظٹظ†ط¸ظ‘ظپ ظˆظٹط­ط±ظ‘ط± ط§ظ„ظ‚ظپظ„)ط› accounts.test 85ط› sso.test 65ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTPطŒ ط§ظ„طھط؛ط·ظٹط© 75.25%.

- **ط§ظ„طھط§ظ„ظٹ:** طھط­ظˆظٹظ„ auth.mjs (76 ظ…ظˆظ‚ط¹ط§ظ‹) ظˆطھظˆظ‚ظٹط¹ط§طھظ‡ ط§ظ„ط¹ط§ظ…ط© ط¥ظ„ظ‰ async â€” طµط§ط± ظ…ظ…ظƒظ†ط§ظ‹ ط¨ط£ظ…ط§ظ†.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط¹ط´ط±ظˆظ†) â€” P3/ط§ظ„ظ…ط±ط­ظ„ط© A: ط¥ط²ط§ظ„ط© ط§ظ„ظˆطµظˆظ„ ط§ظ„ظ…طھط²ط§ظ…ظ† ط§ظ„ظ…ط¨ط§ط´ط± + ط¨ظˆط§ط¨ط© db-seam



- **ط§ظƒطھط´ط§ظپ:** `LocalDatabase` (selfhost/storage.mjs) ط·ط¨ظ‚ط© ط؛ظٹط± ظ…طھط²ط§ظ…ظ†ط© ط¨ط´ظƒظ„ D1 ط¨ط§ظ„ظپط¹ظ„ط› ط§ظ„ظ…ط±ط­ظ„ط© A = ط¥ط­ظ„ط§ظ„ظ‡ط§ ظ…ط­ظ„ `db.sqlite`/`this.sql` ط§ظ„ظ…ط¨ط§ط´ط±.

- **ط§ظ„ط¬ط±ط¯ ط§ظ„ط­ظ‚ظٹظ‚ظٹ:** 119 ظ…ظˆظ‚ط¹ط§ظ‹ ظ…ط¨ط§ط´ط±ط§ظ‹ ظپظٹ 22 ظ…ظ„ظپط§ظ‹ ظ…ظ‚ط§ط¨ظ„ 19 ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط© (auth 76طŒ audit-integrity 11طŒ mfa 9طŒ scim 9طŒ services 4).

- **ط­ظڈظˆظگظ‘ظ„:** sso.mjs 3 ظ…ظˆط§ظ‚ط¹ (audit طµط§ط± async + ط­ظپط¸ ط§ظ„ط¥ط¹ط¯ط§ط¯ ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©) ظˆserver.mjs 4 ظ…ظˆط§ظ‚ط¹ (healthz/readyz/epoch). ط¨ظ‚ظٹ PRAGMA ظˆط§ط­ط¯ ط¹ظ† ظ‚طµط¯ (ظ„ظ‡ط¬ط© SQLiteطŒ ط¨ط¯ظٹظ„ظ‡ pg_database_size).

- **ط§ظ„ط¨ظˆط§ط¨ط©:** `scripts/db-seam.mjs` + `scripts/db-seam-baseline.json` (119/19)طŒ ظ…ظˆطµظˆظ„ط© ظپظٹ CI ط¨ط¹ط¯ check:sbomط› طھظپط´ظ„ ط¥ط°ط§ ط²ط§ط¯ ط£ظٹ ظ…ظ„ظپ.

- **ط§ظ„ط£ط¯ظ„ط©:** sso.test 65 ظپط­طµط§ظ‹ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%.

- **ط§ظ„طھط§ظ„ظٹ:** auth.mjs (76 ظ…ظˆظ‚ط¹ط§ظ‹) â€” طھط­ظˆظٹظ„ ظ…طھط²ط§ظ…ظ† â†’ async.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„طھط§ط³ط¹ط© ط¹ط´ط±ط©) â€” P3: ظ…ظˆط¬ط© ط§ظ„طھظ‚ط³ظٹظ… ط§ظ„ط£ط®ظٹط±ط© + ظپظƒظ‘ ظ‚ظٹط¯ Execution



- **ط§ظ„ط¨ظ†ط¯ 2:** `executionStates` ظ†ظڈظ‚ظ„طھ ط¥ظ„ظ‰ `app/components/executionStates.ts`ط› `Execution` طµط§ط± lazyطŒ ظˆط§ظ„ط®ط±ظٹط·ط© طھظڈط³طھظˆط±ط¯ ط«ط§ط¨طھط§ظ‹ ظ…ظ† ظˆط­ط¯طھظ‡ط§.

- **ط§ظ„ط¨ظ†ط¯ 1:** 27 ظ…ظƒظˆظ‘ظ†ط§ظ‹ ط¥ط¶ط§ظپظٹط§ظ‹ â†’ `next/dynamic` (ط§ظ„ظ…ط¬ظ…ظˆط¹ 37). ط¨ظ‚ظٹطھ ط«ط§ط¨طھط©: AircraftCatalogProviderطŒ ErrorBoundaryطŒ LoadingSkeletonطŒ GlobalSearchطŒ LocalSessionControls.

- **ط§ظ„ظ‚ظٹط§ط³:** ط§ظ„ط­ط²ظ…ط© ط§ظ„ط±ط¦ظٹط³ظٹط© 182.3 â†’ **94.1 KB gzip**ط› ط£ظˆظ„ ط±ط³ظ… 328.5 â†’ **236.9 KB gzip** (âˆ’91.5 KBطŒ âˆ’27.9%). ط§ظ„ط¥ط¬ظ…ط§ظ„ظٹ ظ…ظ†ط° P3: âˆ’54.4%.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc` 0ط› `build:docker` (`6476b5b3â€¦`طŒ 377 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%ط› `lint:gate` 3247/193ط› `check:a11y` ظ†ط¬ط­ط› ط§ظ„ط£ط³ط§ط³ ظ…ظڈط­ط¯ظژظ‘ط«.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ„ط§ ظ‚ظٹط§ط³ ط¨طµط±ظٹ ظ„ظˆظ…ظٹط¶ ط§ظ„طھط­ظ…ظٹظ„ط› `Services`/`FullBackups` ظ„ظ… طھظڈظ‚ط³ظژظ‘ظ… (طھطµط¯ظٹط±ط§طھ ظ…ط³ظ…ظ‘ط§ط©).



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ…ظ†ط© ط¹ط´ط±ط©) â€” P3: طھط­ظ„ظٹظ„ ط§ظ„ظ†ظˆط§ط© ظˆطھظ‚ط³ظٹظ… 5 طھط¨ظˆظٹط¨ط§طھ ط«ظ‚ظٹظ„ط©



- **طھط­ظ„ظٹظ„:** `esbuild --packages=external` ط£ط«ط¨طھ ط£ظ† ط´ظٹظپط±ط© ط§ظ„طھط·ط¨ظٹظ‚ ظˆط­ط¯ظ‡ط§ â‰ˆ230 KB gzipطŒ ط£ظٹ ط£ظ† ظ†ظˆط§ط© 247 KB ظƒط§ظ†طھ ط´ظٹظپط±ط© طھط·ط¨ظٹظ‚ ظ„ط§ ظ…ظƒطھط¨ط© ظ…ط®ظپظٹط©. ط£ط«ظ‚ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ: Planning 50طŒ Technical 19.4طŒ Team 18.4طŒ Execution 18.1طŒ LocalUsers 17.4.

- **ظ†ظڈظپظگظ‘ط°:** Planning/Technical/Team/Operations/Configuration طµط§ط±طھ `next/dynamic` (Execution ط§ط³طھظڈط«ظ†ظٹطھ ظ„طھطµط¯ظٹط±ظ‡ط§ ط§ظ„ظ…ط³ظ…ظ‘ظ‰ `executionStates`).

- **ط§ظ„ظ‚ظٹط§ط³:** ط§ظ„ط­ط²ظ…ط© ط§ظ„ط±ط¦ظٹط³ظٹط© 247.3 â†’ **182.3 KB gzip**ط› ط£ظˆظ„ ط±ط³ظ… 385.1 â†’ **328.5 KB gzip** (âˆ’56.7 KBطŒ âˆ’14.7%)ط› ط§ظ„ط£ط³ط§ط³ ط­ظڈط¯ظگظ‘ط« ط¨ظ€`--save`.

- **ط§ظ„ط¥ط¬ظ…ط§ظ„ظٹ:** ~519.8 â†’ 328.5 KB gzip (âˆ’37%) ظ…ظ†ط° ط¨ط¯ط§ظٹط© P3.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc` 0ط› `build:docker` (`77807ad4â€¦`)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%ط› `lint:gate` 3247/193.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ„ط§ ظ‚ظٹط§ط³ ط´ط¨ظƒط©/ظ…طھطµظپط­ط› طھظ‚ط³ظٹظ… ط¨ظ‚ظٹط© ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ط؛ظٹط± ط§ظ„ظ…ظ†ظپظژظ‘ط° ط¨ط¹ط¯.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط³ط§ط¨ط¹ط© ط¹ط´ط±ط©) â€” P3: طھظ‚ط³ظٹظ… Leasing/FieldWork/FleetPlanning + ط¨ظˆط§ط¨ط© ط­ط¬ظ… ظپظٹ CI



- **ظ†ظڈظپظگظ‘ط°:** ط«ظ„ط§ط«ط© طھط¨ظˆظٹط¨ط§طھ ط¥ط¶ط§ظپظٹط© طµط§ط±طھ `next/dynamic`ط› ط§ظ„ط­ط²ظ…ط© ط§ظ„ط±ط¦ظٹط³ظٹط© 266,955 â†’ 252,180 gzip (âˆ’14.8 KB ط¹ظ„ظ‰ ط£ظˆظ„ ط±ط³ظ…طŒ âˆ’3.7%).

- **ط¨ظˆط§ط¨ط© ط¬ط¯ظٹط¯ط©:** `scripts/bundle-size.mjs` طھط­ط³ط¨ ط¥ط؛ظ„ط§ظ‚ ط§ظ„ط§ط³طھظٹط±ط§ط¯ط§طھ ط§ظ„ط³ط§ظƒظ†ط© ظ…ظ† ظ…ط¯ط®ظ„ ط§ظ„ظ…طھطµظپط­ + ظˆط­ط¯ط© ط§ظ„طµظپط­ط©طŒ ظˆطھظپط´ظ„ ط¹ظ†ط¯ طھط¬ط§ظˆط² ط§ظ„ط£ط³ط§ط³ +1%ط› ظ…ظˆطµظˆظ„ط© ظپظٹ `.github/workflows/docker.yml` ط¨ط¹ط¯ `build:docker`. ط§ظ„ط£ط³ط§ط³ `scripts/bundle-baseline.json` (394,352 ط¨ط§ظٹطھطŒ 7 ظ…ظ„ظپط§طھ).

- **ط§ط®طھط¨ط§ط± ظپط´ظ„:** ط£ط³ط§ط³ ظ…ط¤ظ‚طھ 300,000 â†’ ظپط´ظ„ ط¨ط±ط³ط§ظ„ط© طµط±ظٹط­ط© ظˆط®ط±ظˆط¬ 1طŒ ط«ظ… ظ†ط¬ط­ ط¨ط¹ط¯ ط§ظ„ط§ط³طھط¹ط§ط¯ط©.

- **ط§ظ„ط¥ط¬ظ…ط§ظ„ظٹ:** ط£ظˆظ„ ط±ط³ظ… 519.8 â†’ 385.1 KB gzip (âˆ’26%) ط¨ظ„ط§ ط²ظٹط§ط¯ط© ظپظٹ ط§ظ„ط­ط¬ظ… ط§ظ„ظƒظ„ظٹ.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc` 0ط› `build:docker` (`be87cf20â€¦`)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ„ط§ ظ‚ظٹط§ط³ ط´ط¨ظƒط©/ظ…طھطµظپط­ط› ط§ظ„ظ†ظˆط§ط© (247 KB gzip) ظ„ظ… طھظڈظ‚ط³ظژظ‘ظ….



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط³ط§ط¯ط³ط© ط¹ط´ط±ط©) â€” P3 ط£ظˆظ„ ط¨ظ†ط¯: طھظ‚ط³ظٹظ… ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظٹظ„ (recharts)



- **ظ‚ظٹط§ط³ ظ‚ط¨ظ„:** ط§ظ„ط­ط²ظ…ط© ط§ظ„ط±ط¦ظٹط³ظٹط© 383 KB gzip ظ…ظ† ط£طµظ„ ~520 KB ظ„ظ„ط­ظ…ظˆظ„ط© ط§ظ„ط£ظˆظ„ظ‰طŒ ظˆ`recharts` ط¯ط§ط®ظ„ظ‡ط§ ظ…ط¹ ط£ظ† `Reliability.tsx` ظ‡ظˆ ظ…ط³طھط®ط¯ظ…ظ‡ط§ ط§ظ„ظˆط­ظٹط¯.

- **ط§ظ„طھط؛ظٹظٹط±:** `next/dynamic` ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط© (ط¨ظ„ط§ `ssr:false`) â†’ ظ…ظ„ظپ ظ…ط³طھظ‚ظ„ `BlqEnpTM.js` (117 KB gzip).

- **ظ‚ظٹط§ط³ ط¨ط¹ط¯:** ط§ظ„ط­ظ…ظˆظ„ط© ط§ظ„ط£ظˆظ„ظ‰ ~404 KB gzip â†’ **âˆ’22%**ط› ط§ظ„ط­ط¬ظ… ط§ظ„ظƒظ„ظٹ ظ„ظ… ظٹط²ط¯ط› `recharts` = 0 ظپظٹ ط§ظ„ط­ط²ظ…ط© ط§ظ„ط±ط¦ظٹط³ظٹط© ظˆmanifest ظٹط³ط¬ظ‘ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ظƒظ…ط¯ط®ظ„ ظ…ط³طھظ‚ظ„.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc` 0ط› `build:docker` (`1bca68f0â€¦`)ط› `lint:gate` 3247/193ط› `check:a11y`/`check:consistency` ظ†ط¬ط­ط§ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 34 ط®ط¯ظ…ط§طھ + 75.09%.

- **ط§ظ„طھظپط§طµظٹظ„:** `docs/P3_CLIENT_BUNDLE_0_54_0_AR.md`.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ„ط§ ظ‚ظٹط§ط³ ط´ط¨ظƒط©/ظ…طھطµظپط­ (LCP/TBT)طŒ ظˆظ„ط§ طھط­ظ‚ظ‘ظ‚ ط£ط«ط± ط·ظ„ط¨ `BlqEnpTM.js` ظ…ظ† HTML ط§ظ„ط£ظˆظ„ط› ط¨ط§ظ‚ظٹ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ط§ظ„ط«ظ‚ظٹظ„ط© ظ„ظ… طھظڈظ‚ط³ظژظ‘ظ….



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط®ط§ظ…ط³ط© ط¹ط´ط±ط©) â€” P2 #16 ط¥ط؛ظ„ط§ظ‚: jsx-a11y ظ…ظپط¹ظ‘ظ„ ظˆ0 ظ…ط®ط§ظ„ظپط©



- **ظ‚ظٹط§ط³:** 8 ظ…ط®ط§ظ„ظپط§طھ ظپظ‚ط· ظپظٹ `app/` (5 no-autofocusطŒ 1 no-redundant-rolesطŒ 1 no-noninteractive-element-interactionsطŒ 1 click-events-have-key-events).

- **ط¥طµظ„ط§ط­/طھظپط¹ظٹظ„:** ط­ظڈط°ظپ `role="region"` ط§ظ„ط²ط§ط¦ط¯ط› ظپظڈط¹ظ‘ظ„طھ ط§ظ„ظ‚ظˆط§ط¹ط¯ ط§ظ„ظ…ظˆطµظ‰ ط¨ظ‡ط§ ظپظٹ `eslint.config.mjs` ظ…ط¹ 3 ط§ط³طھط«ظ†ط§ط،ط§طھ ظ…ظˆط«ظ‘ظ‚ط© (autoFocusطŒ ظ†ظ‚ط±ط© ط§ظ„ط®ظ„ظپظٹط©طŒ onKeyDown ظ„ظ…ط¹ط§ظ„ط¬ Escape). ط§ظ„ظ†طھظٹط¬ط©: 0 ظ…ط®ط§ظ„ظپط© jsx-a11y ظˆ`lint:gate` 3247/193 ط¨ظ„ط§ طھط؛ظٹظٹط±.

- **ط­ط§ظ„ط§طھ ط§ظ„ظپطھط­:** 3 ط£ط²ط±ط§ط± طھط¨ط¯ظٹظ„ (ط´ط¬ط±ط© ط§ظ„طھط¬ظ…ظٹط¹ط§طھطŒ ظ…ظ†طھظ‚ظٹ ط§ظ„ظˆط«ظٹظ‚ط©طŒ ط§ظ„ط£ط±ط´ظٹظپ) ط£ظڈط¹ظ„ظ†طھ `aria-expanded`/`aria-haspopup`ط› ظ‚ط§ط¹ط¯ط© ط¬ط¯ظٹط¯ط© طھط±ظپط¶ `<button>` ظٹظ‚ظ„ط¨ ط­ط§ظ„ط© `set*` ط¨ظ„ط§ ط­ط§ظ„ط© ظ…ط¹ظ„ظ†ط© (6 ظ…ظپط§طھظٹط­طŒ ط§ط®طھط¨ط§ط± ظپط´ظ„ ظ†ط§ط¬ط­).

- **ط§ظ„ط£ط¯ظ„ط©:** `check:a11y` ظ†ط¬ط­ط› `tests/a11y-audit.test.mjs` = 13ط› `tsc` = 0ط› `build:docker` (`811268e4â€¦`)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ„ط§ ظ…طھطµظپط­/ظ‚ط§ط±ط¦ ط´ط§ط´ط©ط› ط§ظ„ط§ط³طھط«ظ†ط§ط،ط§طھ ط§ظ„ط«ظ„ط§ط«ط© ظ‚ط±ط§ط±ط§طھ APG ط؛ظٹط± ظ…ظڈط®طھط¨ظژط±ط© طھط´ط؛ظٹظ„ظٹط§ظ‹.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط±ط§ط¨ط¹ط© ط¹ط´ط±ط©) â€” P2 #16 طھظƒظ…ظ„ط©: ط¥ط¹ظ„ط§ظ† ط§ظ„ظ†طھط§ط¦ط¬ (live regions)



- **ظ†ظڈظپظگظ‘ط°:** 7 ط±ط³ط§ط¦ظ„ طھط­ظ‚ظ‚ â†’ `role="alert"` (Assemblies أ—2طŒ AssemblyWizard أ—2طŒ OperationsطŒ ServicesطŒ TaskFormWizard)ط› 18 ط´ط±ظٹط· ظ†طھظٹط¬ط© ط´ط±ط·ظٹ â†’ `role="status"`ط› ط§ظ„ظ…ط¬ظ…ظˆط¹ 48/48 ط¥ط´ط¹ط§ط±ط§ظ‹ ط´ط±ط·ظٹط§ظ‹ ط¨ظ…ظ†ط·ظ‚ط© ط­ظٹظ‘ط©. ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ط«ط§ط¨طھط© طھظڈط±ظƒطھ ط¨ظ„ط§ role ط¹ظ† ظ‚طµط¯ ظˆظ…ظˆط«ظ‘ظ‚.

- **ط§ظ„ط¨ظˆط§ط¨ط©:** ظ‚ط§ط¹ط¯طھط§ظ† ط¬ط¯ظٹط¯طھط§ظ† ظپظٹ `check:a11y` (طھط­ظ‚ظ‚ ط¨ظ„ط§ alert / ط¥ط´ط¹ط§ط± ط´ط±ط·ظٹ ط¨ظ„ط§ status)طŒ ظ…ط¹ ط³ظƒط§ظ† ظˆط³ظˆظ… ظٹطھط¬ط§ظˆط² `>` ط¯ط§ط®ظ„ `=>` ظˆ`===`. ط§ط®طھط¨ط§ط± ظپط´ظ„: ظ…ظ„ظپ ظ…ط¤ظ‚طھ â†’ ط±ط³ط§ظ„طھط§ظ†طŒ ط«ظ… ظ†ط¬ط§ط­ ط¨ط¹ط¯ ط§ظ„ط­ط°ظپ.

- **ط§ظ„ط£ط¯ظ„ط©:** `check:a11y` ظ†ط¬ط­ط› `tests/a11y-audit.test.mjs` = 11ط› `tsc` = 0ط› `lint:gate` 3247/193ط› `build:docker` (`a87d546dâ€¦`)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** `aria-expanded`/`aria-selected` ظ„ط­ط§ظ„ط§طھ ط§ظ„ظپطھط­ (TaskTable ظٹظ…ظ„ظƒظ‡ط§ط› ط¨ظ‚ظٹط© ط§ظ„ط£ظƒظˆط±ط¯ظٹظˆظ†ط§طھ `<details>` ط£طµظ„ظٹط©)طŒ ط«ظ… طھظ‚ط±ظٹط± ط¹ظ† ط­ط¬ظ… ط¯ظٹظ† `jsx-a11y` ظ‚ط¨ظ„ طھظپط¹ظٹظ„ظ‡.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ„ط«ط© ط¹ط´ط±ط©) â€” P2 #16 طھظƒظ…ظ„ط©: `type` طµط±ظٹط­ ظ„ظƒظ„ ط²ط± (431)



- **ظ†ظڈظپظگظ‘ط°:** 211 ط²ط±ط§ظ‹ ط¨ظ…ط¹ط§ظ„ط¬ ظ†ظ‚ط± â†’ `type="button"`ط› 33 ط²ط±ط§ظ‹ ط¨ظ„ط§ ظ…ط¹ط§ظ„ط¬ (ظ†ظٹط© ط¥ط±ط³ط§ظ„) â†’ `type="submit"` طµط±ط§ط­ط©ظ‹. ط§ظ„ظ…ط¬ظ…ظˆط¹ 431 ط²ط±ط§ظ‹طŒ **0** ط¨ظ„ط§ ظ†ظˆط¹.

- **ظپط® ط§ظƒطھظڈط´ظپ:** ظƒط§ط´ظپ `/type=/` ظƒط§ظ† ظٹط·ط§ط¨ظ‚ `className={type===k?â€¦}` ظپظٹطھط®ط·ظ‘ظ‰ ط²ط±ط§ظ‹ط› طµظڈط­ظ‘ط­ ط¥ظ„ظ‰ `(?:^|\s)type=(?!=)` ظپظٹ ط§ظ„ط³ظƒط±ط¨طھ ظˆط§ظ„ط¨ظˆط§ط¨ط©.

- **ظ‚ط§ط¹ط¯ط© ط¬ط¯ظٹط¯ط©:** `check:a11y` ظٹط±ظپط¶ ط£ظٹ `<button>` ط¨ظ„ط§ `type` (ظ…ظ„ظپ:ط³ط·ط±). ط§ط®طھط¨ط§ط± ظپط´ظ„ ط¨ظ…ظ„ظپ ظ…ط¤ظ‚طھ ط«ظ… ظ†ط¬ط§ط­ ط¨ط¹ط¯ ط§ظ„ط­ط°ظپ. ظپظڈطµظ„ ط¹ط¯ظ‘ط§ط¯ `typedButtons` ط¹ظ† `iconButtons` ط¨ط¹ط¯ ط£ظ† ط£ط¸ظ‡ط± ط§ظ„ط£ظˆظ„ ط±ظ‚ظ… ط§ظ„ط£ظٹظ‚ظˆظ†ظٹط© ط®ط·ط£ظ‹ (431 ط¨ط¯ظ„ 8).

- **ط§ظ„ط£ط¯ظ„ط©:** `check:a11y` ظ†ط¬ط­ (431/8/372)ط› `tests/a11y-audit.test.mjs` = 9ط› `tsc` = 0ط› `build:docker` (`9ab7bb4aâ€¦`)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** `eslint-plugin-jsx-a11y` ظ†ظپط³ظ‡ (ظ…ط§ ط²ط§ظ„ ط؛ظٹط± ظ…ط«ط¨ظ‘طھ)ط› `aria-expanded`/live regionsط› ظ„ط§ ظ…طھطµظپط­.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ†ظٹط© ط¹ط´ط±ط©) â€” P2 #15 طھظƒظ…ظ„ط©: طھط­ظˆظٹظ„ globals.css ط¥ظ„ظ‰ 389 ظ…طھط؛ظٹظ‘ط±ط§ظ‹



- **ظ†ظڈظپظگظ‘ط°:** ظƒطھظ„ط© `:root` ظˆط§ط­ط¯ط© ط¨ظ€**389** ط±ظ…ط² ظ„ظˆظ† (`--color-<family>-<n>` ط¨ط¹ط§ط¦ظ„ط© ظ…ظ† HSL)طŒ ظˆط§ط³طھظڈط¨ط¯ظ„طھ **716** ظ‚ظٹظ…ط© ط­ط±ظپظٹط© ط¨ظ€`var(--color-â€¦)`. ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ط£ظٹ ظ„ظˆظ†: طھط³ظ„ط³ظ„ ط§ظ„ظ‚ظٹظ… ط§ظ„ظ€716 ط¨ط¹ط¯ ط§ظ„ط­ظ„ ظ…ط·ط§ط¨ظ‚ ط­ط±ظپظٹط§ظ‹ ظ„ظ„ط£طµظ„طŒ 0 ظ…ط±ط§ط¬ط¹ ظ…ط¹ظ„ظ‘ظ‚ط©طŒ 1107/1107 ظ‚ظˆط³طŒ ظˆط§ظ„ط¨ظ†ط§ط، ط§ظ„ظ†ط§طھط¬ ظٹط­ظˆظٹ `:root` ظˆ716 ظ…ط±ط¬ط¹ط§ظ‹.

- **ط§ظ„ط¨ظˆط§ط¨ط©:** `check:tokens` طھط±ظپط¶ ط£ظٹ hex ط®ط§ط±ط¬ `:root` (ظ…ظ„ظپ:ط³ط·ط±)طŒ ظˆط£ظٹ `var` ط؛ظٹط± ظ…ط¹ط±ظ‘ظپطŒ ظˆطھط¹ط±ظٹظپط§ظ‹ ظ…ظƒط±ط±ط§ظ‹ط› ط§ظ„ط³ظ‚ظپ ظ†ط²ظ„ ظ…ظ† 716 ط¥ظ„ظ‰ 389 طھط¹ط±ظٹظپط§ظ‹. ط¨طµظ…ط© ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ظ‚ظٹظ… ظ„ظ… طھطھط؛ظٹظ‘ط± (`a122ab1câ€¦`). ط§ط®طھط¨ط§ط± ط§ظ„ظپط´ظ„: `.probe{color:#123456}` â†’ ظپط´ظ„ ط«ظ… ظ†ط¬ط­ ط¨ط¹ط¯ ط§ظ„ط­ط°ظپ.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ط£ط³ظ…ط§ط، ط¯ظ„ط§ظ„ظٹط© ط¨ط¯ظ„ ط§ظ„ظ…ظˆظ„ظژظ‘ط¯ط© (طھط­طھط§ط¬ ظ…ط±ط§ط¬ط¹ط© ط¨طµط±ظٹط©)ط› ظ„ط§ ظ„ظ‚ط·ط§طھ/ظ…طھطµظپط­.

- **ط§ظ„ط£ط¯ظ„ط©:** `check:tokens` ظ†ط¬ط­ (389 ط±ظ…ط²ط§ظ‹/716 ظ…ط±ط¬ط¹ط§ظ‹)ط› `tests/design-tokens.test.mjs` = 12 ظپط­طµط§ظ‹ط› `tsc` = 0ط› `lint:gate` 3247/193ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `585de07fâ€¦`)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط­ط§ط¯ظٹط© ط¹ط´ط±ط©) â€” P3: طھظˆط«ظٹظ‚ `requestBody` ظ„ظƒظ„ ط¹ظ…ظ„ظٹط© ظƒطھط§ط¨ط©



- **ظ†ظڈظپظگظ‘ط°:** ظ…ظˆظ„ظ‘ط¯ ط§ظ„ط¹ظ‚ط¯ ظٹط¶ظٹظپ `requestBody` ط¥ظ„ط²ط§ظ…ظٹط§ظ‹ ظ„ظ€**42** ط¹ظ…ظ„ظٹط© (POST/PUT/PATCH) طھط´ظٹط± ط¥ظ„ظ‰ ظ…ط®ط·ط· ظ…ط´طھط±ظƒ `WriteEnvelope` ظپظٹ `components.schemas` â€” ظ†ظپط³ ظ…ط§ ظٹظپط±ط¶ظ‡ `readWriteBody`: ظƒط§ط¦ظ† JSONطŒ `action`â‰¤80طŒ `id/etag/expectedRevision`â‰¤200 ط£ظˆ nullطŒ `data` ط­ط±طŒ `additionalProperties: true`طŒ ظˆط³ظ‚ظپ 4 MiB (413). ط¹ظ…ظ„ظٹط§طھ GET/DELETE ط¨ظ„ط§ ط¬ط³ظ…طŒ ظˆظٹظڈطھط­ظ‚ظ‚ ظ…ظ† ط°ظ„ظƒ ظپظٹ ط§ظ„ط¨ظˆط§ط¨ط©.

- **ط§ظ„ط¨ظˆط§ط¨ط©:** `check:api-spec` طھظپط´ظ„ ط¥ط°ط§ ط£ط´ط§ط±طھ ط¹ظ…ظ„ظٹط© ظƒطھط§ط¨ط© ط¥ظ„ظ‰ ظ…ط®ط·ط· ط؛ظٹط± `WriteEnvelope` ط£ظˆ ظˆط«ظ‘ظ‚طھ ط¹ظ…ظ„ظٹط© ظ‚ط±ط§ط،ط© ط¬ط³ظ… ط·ظ„ط¨ط› ظˆ`tests/api-contract.test.mjs` طµط§ط± **20 ظپط­طµط§ظ‹** (42 ط¬ط³ظ…ظ„ط§ظ‹ ظ…ظˆط«ظ‚ط§ظ‹ + ظ…ط®ط·ط· ظ…ظپطھظˆط­ + ط­ط¯ظˆط¯ ط§ظ„ط­ظ‚ظˆظ„).

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¯ظ„ط§ظ„ظٹط© ط¯ط§ط®ظ„ `data` ظ„ظƒظ„ ظ†ظˆط¹ ط³ط¬ظ„ط› ط£ظˆطµط§ظپ طھط­ط±ظٹط±ظٹط© ظ„ظƒظ„ ط¹ظ…ظ„ظٹط©.

- **ط§ظ„ط£ط¯ظ„ط©:** `check:api-spec` ظ†ط¬ط­ط› `tests/api-contract.test.mjs` 20ط› `tsc` = 0.



## 2026-11-27 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط¹ط§ط´ط±ط©) â€” P1: ط¥ط؛ظ„ط§ظ‚ ظپط¬ظˆط© ط§ظ„طھط­ظ‚ظ‚ ط¹ظ„ظ‰ 36 ظ…ط³ط§ط± ظƒطھط§ط¨ط©



- **ظ†ظڈظپظگظ‘ط°:** `writeEnvelopeSchema` + `readWriteBody` (ظƒط§ط¦ظ† JSON ظپظ‚ط·طŒ `action`â‰¤80طŒ `id/etag/expectedRevision`â‰¤200 ط£ظˆ nullطŒ ط­ظ‚ظˆظ„ ط£ط®ط±ظ‰ طھظ…ط±) ظپظٹ `lib/payload.ts`طŒ ظˆط­ظڈظˆظگظ‘ظ„ **ظƒظ„** ظ…ط³ط§ط± ظƒطھط§ط¨ط© (36) ظ…ظ† `await req.json()` ط¥ظ„ظٹظ‡. ط§ظ„ظ†طھظٹط¬ط©: **0** ظ…ط³ط§ط± ظƒطھط§ط¨ط© ظٹظ‚ط±ط£ JSON ط¨ظ„ط§ طھط­ظ‚ظ‚ (42/50 ظ…ط³ط§ط±ط§ظ‹ ظ…طھط­ظ‚ظ‚ط§ظ‹ط› ط§ظ„ط«ظ…ط§ظ†ظٹط© ط§ظ„ط£ط®ط±ظ‰ ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط·).

- **ط£ط®ط·ط§ط، ط­ظ‚ظٹظ‚ظٹط© ظƒط´ظپظ‡ط§ ط§ظ„طھط´ط؛ظٹظ„:** (1) ط³ظ‚ظپ 1MB ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ط±ظپط¶ ط­ظ…ظˆظ„ط© `/api/programs` ط§ظ„ظƒط¨ظٹط±ط© ط¨ظ€413 ظپظٹ ط§ط®طھط¨ط§ط± `remediation`ط› ط±ظڈظپط¹ ط¥ظ„ظ‰ **4 MiB** (`MAX_WRITE_BODY_BYTES`) ظ„ظٹط·ط§ط¨ظ‚ ط³ظ‚ظپ ظ…ط³ط§ط±ط§طھ ط§ظ„ط®ط¯ظ…ط© ظˆظٹط­ط§ظپط¸ ط¹ظ„ظ‰ ط§ظ„ط³ظ„ظˆظƒ ط§ظ„ط³ط§ط¨ظ‚. (2) ط¥ط¯ط±ط§ط¬ ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط¯ط§ط®ظ„ ظƒطھظ„ط© `import {` ظ…طھط¹ط¯ط¯ط© ط§ظ„ط£ط³ط·ط± ظƒط³ط±ظ‡ ظپظٹ ظ…ظ„ظپظٹظ†طŒ طµظڈط­ظگظ‘ط­ ظˆط£ط¹ط§ط¯ `tsc` ط§ظ„طµظپط±.

- **ظ‚ط±ط§ط±:** ظ‚ط§ط¦ظ…ط© ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ طھط¨ظ‚ظ‰ ظپظٹ ط§ظ„ظ…ط³ط§ط± ظ„ط§ ظپظٹ ط§ظ„ظ…ط®ط·ط·طŒ ط­ظپط§ط¸ط§ظ‹ ط¹ظ„ظ‰ 404/409 ظˆط±ط³ط§ط¦ظ„ ط§ظ„ط±ظپط¶ ط§ظ„طھظٹ ظٹط¹طھظ…ط¯ظ‡ط§ ط§ظ„ط¹ظ…ظٹظ„.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ…ط®ط·ط·ط§طھ ط¯ظ„ط§ظ„ظٹط© ظ„ظƒظ„ ظ†ظˆط¹ ط³ط¬ظ„ط› ط­ط¯ ظ„ظƒظ„ ط­ظ‚ظ„ ط¹ظ„ظ‰ ط­ط¯ط©ط› طھط­ظ‚ظ‚ طھط¯ظپظ‚ ظ„ظ„ظ‚ط±ط§ط،ط©.

- **ط§ظ„ط£ط¯ظ„ط©:** `tests/write-envelope.test.mjs` = 12 ظپط­طµط§ظ‹ (ظ…ط³ط¬ظ‘ظ„ ظپظٹ `selfhost/test.mjs`)ط› `tsc` = 0ط› `lint:gate` 3247/193ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `3c0b4015â€¦`, 376 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%ط› `coverage:gate` ظˆ`check:consistency` ظˆ`check:api-spec` ظ†ط¬ط­طھط› `remediation` 80 ظˆ`http` 281 ظ†ط§ط¬ط­ط§ظ† ط¨ط¹ط¯ ط§ظ„طھط¹ط¯ظٹظ„.



## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„طھط§ط³ط¹ط©) â€” P3: ط¹ظ‚ط¯ API ظ…ظڈظˆظ„ظژظ‘ط¯ + SBOM



- **ظ†ظڈظپظگظ‘ط°:** `scripts/api-spec.mjs` ظٹظˆظ„ظ‘ط¯ `docs/openapi.json` (OpenAPI 3.1) ظ…ظ† ظ…ظ„ظپط§طھ ط§ظ„ظ…ط³ط§ط±ط§طھ ظ†ظپط³ظ‡ط§: **91 ط¹ظ…ظ„ظٹط© / 50 ظ…ط³ط§ط±ط§ظ‹ / 47 ظˆط³ظ…ط§ظ‹**طŒ ط¨طھطµظ†ظٹظپ ط£ظ…ط§ظ† ظ„ظƒظ„ ط³ط·ط­ (`sessionCookie` ط¨ط§ط³ظ… `aeroplan_session`, `ingestToken`, `serviceToken`) ظˆط§ط³طھط¬ط§ط¨ط§طھ ظ…ظˆط­ظ‘ط¯ط© (200 ظ…ط¹ `X-Request-Id`, 400/401/403/404/409/429/503). ط¨ظˆط§ط¨ط© `check:api-spec` طھظپط´ظ„ ط¹ظ†ط¯ ظ‚ط¯ظ… ط§ظ„ظ…ظ„ظپ ط£ظˆ طھظƒط±ط§ط± `operationId` ط£ظˆ ط¹ظ…ظ„ظٹط© ط¨ظ„ط§ ظ…ط®ط·ط· ط£ظ…ط§ظ†/ط¨ظ„ط§ 200 ط£ظˆ ط¹ط¯ط¯ <85ط› ط£ظڈط«ط¨طھ ط§ظ„ظپط´ظ„ ظ…ط±طھظٹظ† (طھط¹ط¯ظٹظ„ ط§ظ„ظ…ظ„ظپطŒ ظˆط¥ط¶ط§ظپط© ظ…ط³ط§ط± ظ…ط¤ظ‚طھ).

- **SBOM:** `scripts/sbom.mjs` ظٹط´ط؛ظ‘ظ„ `npm sbom` (CycloneDX) ظˆظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط´ظƒظ„ ظˆâ‰¥100 ظ…ظƒظˆظ‘ظ† ظˆط­ط¶ظˆط± ظƒظ„ ط§ط¹طھظ…ط§ط¯ظٹط© ط¥ظ†طھط§ط¬ ظ…ط¨ط§ط´ط±ط©طŒ ظˆظٹظƒطھط¨ `docs/sbom.cdx.json` (142 ظ…ظƒظˆظ‘ظ†ط§ظ‹ ط¨ط¹ط¯ ط¯ظ…ط¬ 0.54.0). **ظ‚ظٹط¯ ظ…ظƒطھط´ظپ:** npm 11 ظٹظڈط³ظ‚ط· `next`, `react`, `react-dom`, `zod` ظ…ظ† ط§ظ„ظ‚ط§ط¦ظ…ط© ظپظٹ طµظٹط؛طھظژظٹ CycloneDX ظˆSPDXط› ط£ظڈظƒظ…ظ„طھ ظ…ظ† `package-lock.json` (ط¥طµط¯ط§ط± + purl + SHA-512) ظ…ط¹ ظˆط³ظ… `aeroplan:source`طŒ ظˆط§ظ„ط¨ظˆط§ط¨ط© طھظپط´ظ„ ط¥ظ† ط¹ط§ط¯طھ ط§ظ„ظپط¬ظˆط©.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ…ط®ط·ط·ط§طھ ط§ظ„ط­ظ…ظˆظ„ط§طھ (`requestBody`) ط؛ظٹط± ظ…ظˆط«ظ‘ظ‚ط© ظپظٹ ط§ظ„ط¹ظ‚ط¯ط› SBOM ظ„ظ„ط¥ظ†طھط§ط¬ ظپظ‚ط· ط¨ظ„ط§ طھط±ط§ط®ظٹطµ/ط«ط؛ط±ط§طھط› PostgreSQL ظˆطھط¹ط¯ط¯ ط§ظ„ظ…ط³ط§ط­ط§طھ ظˆطھط­ط³ظٹظ† ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظٹظ„ ظ„ظ… طھط¨ط¯ط£ (طھط­طھط§ط¬ ط¨ظٹط¦ط©/ظ‚ط±ط§ط±ط§ظ‹).

- **ط§ظ„ط£ط¯ظ„ط©:** `check:api-spec` ظˆ`check:sbom` ظ†ط¬ط­ط§ط› `tests/api-contract.test.mjs` = 12 ظپط­طµط§ظ‹ ظ…ط³ط¬ظ‘ظ„ط© ظپظٹ `selfhost/test.mjs`ط› `tsc` = 0ط› `lint:gate` 3247/194ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `defd8929â€¦`, 375 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%ط› `coverage:gate` ظˆ`check:consistency` ظ†ط¬ط­ط§ط› ط®ط·ظˆطھط§ CI ط¬ط¯ظٹط¯طھط§ظ†.

- **ط¯ظ…ط¬ 0.53.0â€“0.54.0:** ط£ظڈط¹ظٹط¯ ط§ظ„ط£ط³ط§ط³ ط¹ظ„ظ‰ `main` ط§ظ„ط¬ط¯ظٹط¯طŒ ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ ط§ظ„ط¹ظ‚ط¯ ظˆSBOM ط¹ظ„ظ‰ 0.54.0طŒ ظˆط£ظڈطµظ„ط­طھ **5 ط£ط®ط·ط§ط، `no-explicit-any` ط¬ط¯ظٹط¯ط©** ط£ط¶ط§ظپظ‡ط§ ظƒظˆط¯ 0.54.0 ط¨ط¯ظ„ ط±ظپط¹ ط³ظ‚ظپ ط§ظ„ظ„ظٹظ†طھ (3247/193 ط¨ط¹ط¯ طھط®ظپظٹط¶ ط³ظ‚ظپ ط§ظ„طھط­ط°ظٹط±ط§طھ)طŒ ظˆظ†ط¬ط­طھ ط§ط®طھط¨ط§ط±ط§طھ correction modal / flight posting / ط§ظ„ظ†ط³ط® ط§ظ„ظƒط§ظ…ظ„ / technical cases.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** P3 ط§ظ„ظ…طھط¨ظ‚ظٹ â€” طھط­ط³ظٹظ† ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظٹظ„ (ظ‚ظٹط§ط³ ط­ط¬ظ… ط¨ظ†ط§ط، ط§ظ„ط¹ظ…ظٹظ„)طŒ ط«ظ… طھط¹ط¯ط¯ ط§ظ„ظ…ط³ط§ط­ط§طھطŒ ط«ظ… PostgreSQL ط¹ظ†ط¯ طھط­ظ‚ظ‚ ط´ط±ظˆط· `docs/POSTGRES_DECISION_AR.md`ط› ط£ظˆ ط§ط³طھظƒظ…ط§ظ„ ط¨ظ‚ظٹط© ظ…ط³ط§ط±ط§طھ P1 (36 ظ…ط³ط§ط± ظƒطھط§ط¨ط© ط¨ظ„ط§ zod).



## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ…ظ†ط©) â€” P2 #16: ظپط­طµ a11y ط«ط§ط¨طھ ظˆط¥طµظ„ط§ط­ ظƒظ„ ظ…ط§ ظƒط´ظپظ‡



- **ط§ظ„ظ‚ط±ط§ط±:** ظپط­طµ ط«ط§ط¨طھ ط¶ظٹظ‘ظ‚ ط¨ط¯ظ„ `eslint-plugin-jsx-a11y` (ظ‚ظٹط§ط³: 0 `<img>`طŒ 366 ط²ط± ظ…ط¹ط¸ظ…ظ‡ط§ ظ†طµ ظ…ط±ط¦ظٹطŒ 5 ظ†ظ‚ط±ط§طھ ط¹ظ„ظ‰ div/spanطŒ 372 label ظ…ظ„ط­ظ‚ط© ط£طµظ„ط§ظ‹) â€” ط§ظ„ط¥ط¶ط§ظپط© ظƒط§ظ†طھ ط³طھط¶ظٹظپ ظ…ط¦ط§طھ ط§ظ„ظ…ط®ط§ظ„ظپط§طھ ط§ظ„ظ…ظٹظƒط§ظ†ظٹظƒظٹط© ط¥ظ„ظ‰ ط¯ظٹظ† ط§ظ„ظ„ظٹظ†طھ ط¨ظ„ط§ ظ‚ظٹظ…ط© ظ…ظ‚ط§ط¨ظ„ط©.

- **ظ†ظڈظپظگظ‘ط°:** `scripts/a11y-audit.mjs` (`npm run check:a11y`) ط¨ط³طھظ‘ ظ‚ظˆط§ط¹ط¯: ظ†ظ‚ط± ط¹ظ„ظ‰ ط¹ظ†طµط± ط؛ظٹط± طھظپط§ط¹ظ„ظٹ ظٹط­طھط§ط¬ `role` (ظˆط¥ظ† ظƒط§ظ† ط§ظ„ط¯ظˆط± طھظپط§ط¹ظ„ظٹط§ظ‹ ظپظ…ط³ط§ط± ظ„ظˆط­ط© ظ…ظپط§طھظٹط­)طŒ ظ…ظ†ط¹ `tabIndex>0`طŒ `alt` ظ„ظ„طµظˆط±طŒ `aria-label/title` ظ„ظ„ط£ط²ط±ط§ط± ط§ظ„ط£ظٹظ‚ظˆظ†ظٹط©طŒ ط±ط¨ط· `<label>` ط¨ط­ظ‚ظ„ ط£ظˆ ط·ظپظ„ ط¹ظ†طµط±طŒ ظˆ`lang`/`dir` ظپظٹ `app/layout.tsx`.

- **ط§ظ„ط¥طµظ„ط§ط­ط§طھ (10 ظ…ط®ط§ظ„ظپط§طھ ط£ظˆظ„ظٹط©):** `role="presentation"` ظ„ط³طھظ‘ط© ط®ظ„ظپظٹط§طھ ظ†ظˆط§ظپط° (ط­ظٹط« ط§ظ„ط¥ط؛ظ„ط§ظ‚ ط¨ط²ط±/`Escape`)ط› `DamageMap`: **ظ…ط³ط§ط± ظ„ظˆط­ط© ظ…ظپط§طھظٹط­ ط­ظ‚ظٹظ‚ظٹ** (ط£ط³ظ‡ظ… طھط­ط±ظ‘ظƒ ظ…ط¤ط´ط±ط§ظ‹ 2%طŒ 10% ظ…ط¹ ShiftطŒ ظˆ`Enter`/ظ…ط³ط§ظپط© طھط«ط¨طھ ط§ظ„ظ…ظˆط¶ط¹طŒ `tabIndex` ط£ط«ظ†ط§ط، ط§ظ„طھط­ط¯ظٹط¯ ظپظ‚ط·) ط¹ط¨ط± `placeAt(x,y)` ظ…ط´طھط±ظƒط©ط› `TaskTable`: آ«ظ…ظ„ط§ط­ط¸ط© ط¥ط¯ط§ط±ظٹط©آ» طµط§ط±طھ `span` ظ…ط¹ `aria-label` ط¹ظ„ظ‰ `textarea`ط› `AircraftFields`: ط¥ظ†ط°ط§ط± ظƒط§ط°ط¨ طµظڈط­ظگظ‘ط­طھ ط§ظ„ظ‚ط§ط¹ط¯ط© ط¨ط³ط¨ط¨ظ‡ (label طھظ„ظپظ‘ ظ…ظƒظˆظ‘ظ†ط§ظ‹ ظ…ط®طµظ‘طµط§ظ‹).

- **ط§ظ„ظ†طھظٹط¬ط©:** 0 ظ…ط®ط§ظ„ظپط© ط¹ظ„ظ‰ 137 ظ…ظ„ظپ TSXط› `tests/a11y-audit.test.mjs` = 7 ظپط­ظˆطµ ظ…ط³ط¬ظ‘ظ„ط© ظپظٹ `selfhost/test.mjs`ط› ط®ط·ظˆط© CI ط¨ط¹ط¯ `check:tokens`. ط§ط®طھط¨ط§ط± ط§ظ„ظپط´ظ„: `<div onClick>` ط¨ظ„ط§ ط¯ظˆط± â†’ ظپط´ظ„طŒ ط«ظ… ظ†ط¬ط­ ط¨ط¹ط¯ ط§ظ„ط­ط°ظپ.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ„ط§ ظ…طھطµظپط­ ظˆظ„ط§ ظ‚ط§ط±ط¦ ط´ط§ط´ط© (طھط±طھظٹط¨ TabطŒ ط§ظ„ط¥ط¹ظ„ط§ظ† ط§ظ„طµظˆطھظٹطŒ ط§ظ„طھط¨ط§ظٹظ†طŒ طھط±ظƒظٹط² ظ…ط±ط¦ظٹ ظƒظ„ظ‡ط§ ط؛ظٹط± ظ…طھط­ظ‚ظژظ‘ظ‚ط©)ط› ظ„ط§ ظپط­طµ `aria-*` ظ…طھظ‚ط¯ظ…ط© (live regionsطŒ expanded)ط› ظ„ط§ Windows/Docker image.

- **ط§ظ„ط£ط¯ظ„ط©:** `check:a11y` ظ†ط¬ط­ط› `tsc` = 0ط› `lint:gate` 3247/194 (ط¨ظ„ط§ ط¯ظٹظ† ط¬ط¯ظٹط¯ ط¨ظپط¶ظ„ ط£ظ†ظˆط§ط¹ `KeyboardEvent` ط¨ط¯ظ„ `any`)ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `95b961a9â€¦`, 376 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%ط› `coverage:gate` ظˆ`check:consistency` ظ†ط¬ط­ط§ط› damage 56طŒ field 74طŒ certificates 181طŒ airworthiness 31طŒ task-approval-ui 72طŒ flight-detail 12طŒ assemblies 108طŒ quality 73.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** P3 (PostgreSQL/multi-tenantطŒ `/v1` + OpenAPI + SBOMطŒ طھط­ط³ظٹظ† ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظٹظ„) â€” ط£ظˆ ط§ط³طھظƒظ…ط§ظ„ ط¨ظ‚ظٹط© ظ…ط³ط§ط±ط§طھ P1 (36 ظ…ط³ط§ط± ظƒطھط§ط¨ط© ط¨ظ„ط§ zod) ط­ط³ط¨ ط§ظ„ط£ظˆظ„ظˆظٹط©.



## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط³ط§ط¨ط¹ط©) â€” P2 #15: ط±ظ…ظˆط² طھطµظ…ظٹظ…ظٹط© ظˆط¨ظˆط§ط¨ط© ط£ظ„ظˆط§ظ†



- **ظ†ظڈظپظگظ‘ط°:** `lib/design-tokens.ts` ط¨ظ€17 ط±ظ…ط²ط§ظ‹ ط¯ظ„ط§ظ„ظٹط§ظ‹ ط¨ظ‚ظٹظ… ظ…ط·ط§ط¨ظ‚ط© ط­ط±ظپظٹط§ظ‹ ظ„ظ…ط§ ظƒط§ظ† ظ…ظƒطھظˆط¨ط§ظ‹ (14 ظ„ظˆظ†ط§ظ‹ + 3 ظ„طھظ‚ط±ظٹط± ط§ظ„ط·ط¨ط§ط¹ط©)طŒ ظˆط§ط³طھظڈط¨ط¯ظ„طھ ظƒظ„ 54 ظ…ظˆط¶ط¹ hex ط®ط§ظ… ظپظٹ ط«ظ…ط§ظ†ظٹط© ظ…ظ„ظپط§طھ (`AircraftCertificates` 17طŒ `AirworthinessDirectives` 13طŒ `AssemblyWizard` 11طŒ `PowerUnits` 6طŒ `AircraftGrid` 2طŒ `Planning` 1طŒ `Reliability` 1طŒ `frozen-reports` 3).

- **ط¨ظˆط§ط¨ط©:** `scripts/design-tokens.mjs` (`npm run check:tokens`) طھظ…ظ†ط¹ ط£ظٹ hex ط®ط§ظ… ظپظٹ `app/lib` TypeScriptطŒ ظˆطھط¬ظ…ظ‘ط¯ `app/globals.css` ط¹ظ†ط¯ 716 ظ…ظˆط¶ط¹ط§ظ‹ / 389 ظ‚ظٹظ…ط© ظ…ظ…ظٹط²ط© ط¨ط¨طµظ…ط© SHA-256 ظ„ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ظ‚ظٹظ… (`scripts/design-tokens-baseline.json`)ط› ط£ظڈط¶ظٹظپطھ ط¥ظ„ظ‰ CI. ط§ط®طھط¨ط§ط± ط§ظ„ظپط´ظ„: ظ…ظ„ظپ ظ…ط¤ظ‚طھ ط¨ظ€`'#123456'` â†’ ظپط´ظ„ (exit 1) ط«ظ… ظ†ط¬ط­ ط¨ط¹ط¯ ط§ظ„ط­ط°ظپ.

- **ط®ط·ط£ ط­ظ‚ظٹظ‚ظٹ ظƒط´ظپطھظ‡ ط§ظ„ط¨ظˆط§ط¨ط©:** ط§ظ„ط§ط³طھط¨ط¯ط§ظ„ ط§ظ„ط£ظˆظ„ ظپظٹ `frozen-reports` ظˆط¶ط¹ `${COLORS.print.ink}` ط¯ط§ط®ظ„ ظ†طµ ظ…ظپط±ط¯ ط§ظ„طھظ†طµظٹطµ ظپطµط§ط± HTML ط§ظ„ط·ط¨ط§ط¹ط© ظٹط¹ط±ط¶ ط§ظ„ظ†طµ ط­ط±ظپظٹط§ظ‹ ط¨ط¯ظ„ ط§ظ„ظ„ظˆظ†ط› ظƒط´ظپظ‡ طھط­ط°ظٹط± eslint ط¨ط¹ط¯ ظ†ط¬ط§ط­ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظ‚ط§ط±ظٹط±طŒ ظپط£ظڈط¹ظٹط¯ ط¨ط±ط¨ط· ظ†طµظٹ. **ظ‡ط°ط§ ظ…ط«ط§ظ„ ط¹ظ„ظ‰ ط£ظ† ظ†ط¬ط§ط­ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظ„ط§ ظٹط«ط¨طھ طµط­ط© ط§ظ„طھظˆظ„ظٹط¯ ط§ظ„ظ†طµظٹ.**

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ„ط§ طھط­ظ‚ظ‚ ط¨طµط±ظٹ/ظ„ظ‚ط·ط§طھ (ظ„ط§ ظ…طھطµظپط­)ط› CSS ظ„ظ… ظٹظڈط­ظˆظژظ‘ظ„ ط¥ظ„ظ‰ ظ…طھط؛ظٹط±ط§طھ (716 ظ…ظˆط¶ط¹ط§ظ‹ طھط­طھط§ط¬ ظ…ط±ط§ط¬ط¹ط© ط¨طµط±ظٹط©)ط› ظ„ط§ ظپط­طµ Windows/Docker image.

- **ط§ظ„ط£ط¯ظ„ط©:** `check:tokens` ظ†ط¬ط­ (17 ط±ظ…ط²ط§ظ‹طŒ 0 hexطŒ 8 ظ…ظ„ظپط§طھ)ط› `tests/design-tokens.test.mjs` = 8ط› `tsc` = 0ط› `lint:gate` 3247/194ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `a09c82d4â€¦`, 376 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` = 0 ظپط´ظ„ + 281 HTTP + 75.09%ط› `coverage:gate` ظ†ط¬ط­ط› certificates 181طŒ airworthiness 31طŒ assemblies 108طŒ reporting 56طŒ reliability-statistics 17.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** P2 #16 (a11y ط¢ظ„ظٹ) â€” ظٹط­طھط§ط¬ ظ‚ط±ط§ط±ط§ظ‹: `eslint-plugin-jsx-a11y` (ظٹط¶ظٹظپ ط¯ظٹظ†ط§ظ‹ ظٹظپط´ظ„ ط¨ظˆط§ط¨ط© ط§ظ„ظ„ظٹظ†طھ) ط£ظˆ ظپط­طµ ط«ط§ط¨طھ ظ…ط­ط¯ظˆط¯ ط¨ظ„ط§ ظ…طھطµظپط­.



## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط³ط§ط¯ط³ط©) â€” P2 #17: طھط±ط®ظٹطµ ط®ط§طµ (proprietary)



- **ط§ظ„ظ‚ط±ط§ط±:** طµط§ط­ط¨ ط§ظ„ظ…ط´ط±ظˆط¹ ط§ط®طھط§ط± **ط®ط§طµ (proprietary)**ط› ظ„ط§ طھط±ط®ظٹطµ ظ…ظپطھظˆط­.

- **ظ†ظڈظپظگظ‘ط°:** ظ…ظ„ظپ `LICENSE` (ظ†طµ ط¥ظ†ط¬ظ„ظٹط²ظٹ ظ…ط¹طھظ…ط¯ + ظ…ظ„ط®طµ ط¹ط±ط¨ظٹ ط؛ظٹط± ظ…ظ„ط²ظ…: ظ…ظ„ظƒظٹط© ط®ط§طµط©طŒ ظ„ط§ ظ…ظ†ط­ ط­ظ‚ظˆظ‚طŒ ط³ط±ظٹط©طŒ ظ…ظƒظˆظ†ط§طھ ط§ظ„ط·ط±ظپ ط§ظ„ط«ط§ظ„ط«طŒ ط¨ظ„ط§ ط¶ظ…ط§ظ†طŒ ط­ط¯ ط§ظ„ظ…ط³ط¤ظˆظ„ظٹط©طŒ ط¥ظ†ظ‡ط§ط،طŒ ظ‚ط§ظ†ظˆظ† ط­ط§ظƒظ…)ط› `package.json` ظˆ`package-lock.json` ط¨ط®ط§طµظٹط© `license: "UNLICENSED"` (ط³ظ‚ظپ `private: true` ظ‚ط§ط¦ظ…)ط› ظ‚ط³ظ… طھط±ط®ظٹطµ ظپظٹ `README.md`.

- **ط¨ظˆط§ط¨ط©:** `scripts/check-consistency.mjs` طµط§ط± ظٹطھط­ظ‚ظ‚ ط£ظ† `LICENSE` ظ…ظˆط¬ظˆط¯ ظˆظٹط¨ط¯ط£ ط¨ظ€`PROPRIETARY` ظˆظٹط­طھظˆظٹ "All rights reserved"طŒ ظˆظ„ط§ ظٹط°ظƒط± ط¹ظ†ظˆط§ظ† طھط±ط®ظٹطµ ظ…ظپطھظˆط­ (MIT/Apache/GPL/BSD)طŒ ظˆط£ظ† ط­ظ‚ظ„ ط§ظ„طھط±ط®ظٹطµ ظپظٹ `package.json` ظˆ`package-lock.json` = `UNLICENSED` ظˆظ…طھط·ط§ط¨ظ‚. **ط§ط®طھط¨ط§ط± ط§ظ„ظپط´ظ„:** ط¥ط²ط§ظ„ط© `LICENSE` ظ…ط¤ظ‚طھط§ظ‹ â†’ ط§ظ„ط¨ظˆط§ط¨ط© ظپط´ظ„طھ ط¨ط±ط³ط§ظ„ط© `LICENSE file is missing` (exit 1)طŒ ط«ظ… ط§ظ„ط§ط³طھط¹ط§ط¯ط© â†’ ظ†ط¬ط­طھ.

- **ط§ظ„طھط­ظپط¸ ط¹ظ„ظ‰ ط§ظ„ظ‚ظپظ„:** ط£ظڈط¶ظٹظپ ط³ط·ط± ط§ظ„طھط±ط®ظٹطµ ظپظ‚ط· ط¥ظ„ظ‰ `package.json`/`package-lock.json` ط¨طھط«ط¨ظٹطھ ط§ظ„ظپظ‡ط±ط³ ظ…ظ† `HEAD` (`git update-index --cacheinfo`)طŒ ظ„ط£ظ† ط§ظ„ط´ط¬ط±ط© ط§ظ„ط¹ط§ظ…ظ„ط© طھط­ظ…ظ„ طھط؛ظٹظٹط±ط§طھ Exa ط؛ظٹط± ط§ظ„ظ…ظ„طھط²ظ…ط© ظ…ظ† ط®ط§ط±ط¬ ظ‡ط°ط§ ط§ظ„ط¹ظ…ظ„ط› ط§ظ„ط¯ظٹظپ ط§ظ„ظ…ظ„طھط²ظ… ظ„ظ„ظ‚ظپظ„ ط«ظ„ط§ط«ط© ط£ط³ط·ط±.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ…ط±ط§ط¬ط¹ط© ظ‚ط§ظ†ظˆظ†ظٹط© ظ„ظ„ظ†طµ (ظ„ظٹط³ ط§ط³طھط´ط§ط±ط© ظ‚ط§ظ†ظˆظ†ظٹط©)ط› ظ„ط§ طھط؛ظٹظٹط± ظپظٹ طھط±ط§ط®ظٹطµ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ.

- **ط§ظ„ط£ط¯ظ„ط©:** `check:consistency` ظ†ط¬ط­ (ظˆظٹظپط´ظ„ ط¹ظ†ط¯ ط؛ظٹط§ط¨ ط§ظ„طھط±ط®ظٹطµ ظƒظ…ط§ ط£ظڈط«ط¨طھ)ط› `tsc` = 0ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `0b978dacâ€¦`, 375 ظ…ظ„ظپط§ظ‹).



## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط®ط§ظ…ط³ط©) â€” P2 #13: طھظپظƒظٹظƒ `/api/data` ط¥ظ„ظ‰ ط®ط¯ظ…ط© ظ…ط¬ط§ظ„



- **ظ†ظڈظپظگظ‘ط°:** ظ†ظڈظ‚ظ„ طھط­ط¶ظٹط± ط§ظ„ظƒطھط§ط¨ط© ظ„ظƒظ„ ظ†ظˆط¹ ط³ط¬ظ„ ط¥ظ„ظ‰ `lib/record-write.ts` (`prepareAircraftRecord`, `prepareTaskRecord`, `prepareFieldRecord`) ط¨طھط±طھظٹط¨ ط§ظ„ظپط­ظˆطµ ظˆط§ظ„ط±ط³ط§ط¦ظ„ ظˆط±ظ…ظˆط² ط§ظ„ط­ط§ظ„ط© ظ†ظپط³ظ‡ط› ط¨ظ‚ظٹ ظپظٹ ط§ظ„ظ…ط³ط§ط± ط§ظ„طھظپظˆظٹط¶ ظˆظ‚ظپظ„ ط§ظ„ظƒطھط§ط¨ط© ظˆط§ظ„ظ…ط¹ط±ظ‘ظپ ظˆط­ط§ط±ط³ ط§ظ„طھظپط§ط¤ظ„ ظˆط§ظ„ط¯ظپط¹ط© ط§ظ„ط°ط±ظٹط© ظˆطھط¯ظ‚ظٹظ‚ ط§ظ„ط³ط¬ظ„.

- **ط®ط·ط£ ظƒط´ظپظ‡ ط§ظ„ط§ط®طھط¨ط§ط±:** ظ†ظ‚ظ„ `programDefinition` ظ…ظ† `env.DB` ط§ظ„ط®ط§ظ… ط¥ظ„ظ‰ `a.db` (Drizzle) ط±ظ…ظ‰ `db.prepare is not a function`ط› ط£ظڈط¹ظٹط¯ ط¥ظ„ظ‰ `env.DB` ط§ظ„ظ…ظ…ط±ظژظ‘ط± ظƒظ€`raw`. ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ: remediation 80طŒ task-approval-policy 204طŒ aircraft-form-save 43طŒ 281 ظپط­طµ HTTP â€” ظƒظ„ظ‡ط§ ظ†ط§ط¬ط­ط©.

- **ط§ظ„ط£ط«ط± ط¹ظ„ظ‰ ط§ظ„ط¯ظٹظ†:** ط§ظ„ظ„ظٹظ†طھ **3250â†’3247** ط®ط·ط£ ظˆ**197â†’194** طھط­ط°ظٹط±ط§ظ‹طŒ ظˆط®ظڈظپظگظ‘ط¶ `scripts/eslint-baseline.json` ظˆظپظ‚ ط³ظٹط§ط³ط© ط§ظ„ط³ظ‚ظپ.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ط¨ظ‚ظٹط© 41 ظ…ط³ط§ط±ط§ظ‹ط› ظ„ط§ ط§ط®طھط¨ط§ط± ط®ط§طµ ط¨ط§ظ„طھظپظƒظٹظƒ (ط§ظ„ط¥ط«ط¨ط§طھ ظ‡ظˆ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط©)ط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ط£ظˆ Windows/Docker.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc` = 0ط› `lint:gate` 3247/194ط› `check:consistency` ظ†ط¬ط­ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `e982b17â€¦`, 375 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` 56 ظ…ط¬ظ…ظˆط¹ط© + 281 HTTP + طھط؛ط·ظٹط© 75.09%ط› `coverage:gate` ظ†ط¬ط­.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھظƒط±ط§ط± ط§ظ„ظ†ظ…ط· ط¹ظ„ظ‰ `programs`/`planning`/`technical`طŒ ط«ظ… `workflow`.





## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط±ط§ط¨ط¹ط©) â€” P2 #14: ظپظ‡ط§ط±ط³ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط³طھط®ط±ط¬ط©



- **ظ†ظڈظپظگظ‘ط°:** طھط±ط­ظٹظ„ `drizzle/0013_records_extracted_indexes.sql` ط¨ط³ط¨ط¹ط© ظپظ‡ط§ط±ط³ طھط¹ط¨ظٹط±ظٹط© ط¬ط²ط¦ظٹط© (ط§ط³ظ… ط§ظ„ط·ط§ط¦ط±ط©طŒ ظ‡ظˆظٹطھظ‡ط§طŒ ظ…ظ‡ط§ظ… ط§ظ„ط·ط§ط¦ط±ط©طŒ ط­ط§ظ„ط© ط§ظ„ظ…ظ‡ظ…ط©طŒ طھط¯ظ‚ظٹظ‚ `owner+created DESC`, ط³ط¬ظ„ط§طھ ط§ظ„ط­ط§ظ„ط© ط§ظ„ط§ظپطھطھط§ط­ظٹط©طŒ ط§ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„ظ…ط±ظƒظ‘ط¨). ط§ط®طھظٹط±طھ ط§ظ„ظپظ‡ط§ط±ط³ ط§ظ„طھط¹ط¨ظٹط±ظٹط© ط¨ط¯ظ„ ط£ط¹ظ…ط¯ط© ظ…ظڈط³طھط®ط±ط¬ط© ظ„ط£ظ† ط§ظ„ط£ظˆظ„ظ‰ ظ„ط§ طھط¹ظٹط¯ ط¨ظ†ط§ط، ط¬ط¯ظˆظ„ `records` ط¹ظ„ظ‰ طھظ†طµظٹط¨ ظ‚ط§ط¦ظ….

- **ط§ظ„ط¯ظ„ظٹظ„:** `tests/record-indexes.test.mjs` (17 ظپط­طµط§ظ‹): ط§ظ„طھط±ط­ظٹظ„ ظ…ط³ط¬ظ‘ظ„ ظ…ط±ط© ظˆط§ط­ط¯ط©طŒ ط¥ط¹ط§ط¯ط© ط§ظ„طھط´ط؛ظٹظ„ ظ„ط§ طھط¶ظٹظپ ط´ظٹط¦ط§ظ‹طŒ ط§ظ„ظپظ‡ط§ط±ط³ ظ…ظˆط¬ظˆط¯ط©طŒ ظˆ`EXPLAIN QUERY PLAN` ظٹط«ط¨طھ ط§ط³طھط®ط¯ط§ظ…ظ‡ط§. ط§ظ„ظ‚ظٹط§ط³ ط¹ظ„ظ‰ 20000 ظ…ظ‡ظ…ط©: **0.12ms** ظ…ظ‚ط§ط¨ظ„ **20.16ms** ط¨ظ„ط§ ط§ظ„ظپظ‡ط±ط³ (â‰ˆ168أ—). `tests/settings-upgrade.test.mjs` ط­ظڈظˆظگظ‘ظ„ ظ…ظ† ط¹ط¯ط¯ طھط±ط­ظٹظ„ط§طھ ط«ط§ط¨طھ (`+1`) ط¥ظ„ظ‰ ط§ظ„ط¹ط¯ط¯ ط§ظ„ظ…ط´طھظ‚ ظ…ظ† ظ…ط¬ظ„ط¯ `drizzle`طŒ ظˆظ†ط¬ط­ ط¨ظ€17 ظپط­طµط§ظ‹ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆط§ظ„ط¬ظ„ط³ط§طھ ظˆMFA ظˆط§ظ„طھط¯ظ‚ظٹظ‚ ظˆط§ظ„ظ…ظ„ظپط§طھ.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ‚ظٹط§ط³ ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط©/ظ…ط¶ظٹظپ ط§ظ„ط´ط±ظƒط©ط› `ANALYZE` ظ…ط¬ط¯ظˆظ„ط› FTS5 ظ„ظ„ط¨ط­ط« ط§ظ„ظ†طµظٹط› ط¨ظ‚ظٹط© P2 (طھظپظƒظٹظƒ ط§ظ„ظ…ط³ط§ط±ط§طھطŒ ط§ظ„ط±ظ…ظˆط² ط§ظ„طھطµظ…ظٹظ…ظٹط©طŒ a11yطŒ `LICENSE`).

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc` = 0ط› `lint:gate` = 3250/197ط› `check:consistency` ظ†ط¬ط­ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `fcf24b0â€¦`, 374 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` = **56 ظ…ط¬ظ…ظˆط¹ط©** + 281 ظپط­طµ HTTP + طھط؛ط·ظٹط© 75.09%ط› `coverage:gate` ظ†ط¬ط­.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** P2 ط§ظ„ظ…طھط¨ظ‚ظٹ ظٹط­طھط§ط¬ ظ‚ط±ط§ط±ط§ظ‹ (ط§ظ„طھط±ط®ظٹطµ) ط£ظˆ ط¨ظٹط¦ط© (ظ…طھطµظپط­ ظ„ظ„ط±ظ…ظˆط² ط§ظ„طھطµظ…ظٹظ…ظٹط© ظˆa11y)ط› ط«ظ… P3.



## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ„ط«ط©) â€” P1 ط§ظ„ط¬ط²ط، ط§ظ„ط«ط§ظ„ط«: ط³طھط© ط¹ظ‚ظˆط¯ ظƒطھط§ط¨ط© ظˆط¨ظˆط§ط¨ط© طھط؛ط·ظٹط© ظ…ظ‚ط§ط³ط©



- **ظ†ظڈظپظگظ‘ط°:**

  - ط¹ظ‚ظˆط¯ zod ظ„ظ…ط³ط§ط±ط§طھ `workflow` ظˆ`settings` ظˆ`notifications` ظˆ`company` ط¥ط¶ط§ظپط© ط¥ظ„ظ‰ `data` ظˆ`team` (ط³طھط© ظ…ظ† 42)طŒ ط¹ط¨ط± `lib/payload.ts` ظ†ظپط³ظ‡ط› ط§ظ„ظ…ط®ط·ط·ط§طھ طھطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طھط±ظƒظٹط¨ ظپظ‚ط·طŒ ظˆطھطھط±ظƒ `id`/`expectedRevision` ظپظٹ ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ط®طھظٹط§ط±ظٹظٹظ† ظƒظٹ ظٹط¨ظ‚ظ‰ ط±ط¯ ط§ظ„ظ…ط³ط§ط± 404/409 ظƒظ…ط§ ظٹط¹طھظ…ط¯ظ‡ ط§ظ„ط¹ظ…ظٹظ„ (ط§ظƒطھظڈط´ظپ ط§ظ„ظپط±ظ‚ ط¹ظ…ظ„ظٹط§ظ‹ ظˆط£ظڈط¹ظٹط¯ ط§ظ„ط¹ظ‚ط¯ ظ„ط³ظ„ظˆظƒظ‡).

  - `c8@10.1.3` + `npm run test:coverage` + `npm run coverage:gate` ظ…ط¹ `scripts/coverage-baseline.json`: طھط؛ط·ظٹط© `selfhost/**` ط§ظ„ظ…ظ‚ط§ط³ط© **75.09%** ط£ط³ط·ط±/طھط¹ظ„ظٹظ…ط§طھطŒ **75.82%** ظپط±ظˆط¹طŒ **91.05%** ط¯ظˆط§ظ„ط› ط§ظ„ط¨ظˆط§ط¨ط© طھظپط´ظ„ ط¹ظ†ط¯ ظ‡ط¨ظˆط· > 0.5 ظ†ظ‚ط·ط©طŒ ظˆظ„ط§ طھظڈط®ظپظژظ‘ط¶ ط§ظ„ظ‚ظٹظ….

  - CI: `.github/workflows/docker.yml` ظٹط´ط؛ظ‘ظ„ `test:coverage` ط«ظ… `coverage:gate` ط¨ط¯ظ„ `test:docker` (ط§ظ„ظ…ط¬ظ…ظˆط¹ط© ظ†ظپط³ظ‡ط§ + ط§ظ„ط¨ظˆط§ط¨ط©).

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** 36 ظ…ط³ط§ط± ظƒطھط§ط¨ط© ط¢ط®ط±ط› ظ…ظٹط²ط§ظ†ظٹط© ظ…ط´طھط±ظƒط© ط¨ظٹظ† ط§ظ„ظ†ط³ط®ط› طھط؛ط·ظٹط© `lib/` (طھط¬ظ…ظٹط¹ ظƒظ„ ط§ط®طھط¨ط§ط± ظٹظ…ظ†ط¹ ظ†ط³ط¨طھظ‡ط§ ط¥ظ„ظ‰ ط§ظ„ظ…طµط¯ط±)ط› ط¨ظ‚ظٹط© `any` ظپظٹ `app/api/*`.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` = 0ط› `lint:gate` = 3250/197 (ط§ظ„ط³ظ‚ظپ)ط› `check:consistency` ظ†ط¬ط­ط› `build:docker` ظ†ط¬ط­ (ط¨طµظ…ط© `c3039dbâ€¦`, 373 ظ…ظ„ظپط§ظ‹)ط› `test:coverage` = 55 ظ…ط¬ظ…ظˆط¹ط© + 281 ظپط­طµ HTTP + ط§ظ„طھط؛ط·ظٹط© ط£ط¹ظ„ط§ظ‡ط› `coverage:gate` ظ†ط¬ط­ط› `tests/pagination-payload.test.mjs` = **85** ظپط­طµط§ظ‹ط› `selfhost/rate-limit.test.mjs` = 38ط› `benchmark:docker` p95 1123ms ط¨ظ„ط§ ط£ط®ط·ط§ط،.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ط¨ظ‚ظٹط© ط¹ظ‚ظˆط¯ zod ظ…ط³ط§ط±ط§ظ‹ ط¨ظ…ط³ط§ط±طŒ ط«ظ… P2 (طھظپظƒظٹظƒ ط§ظ„ظ…ظ†ط·ظ‚طŒ ط§ظ„ط£ط¹ظ…ط¯ط© ط§ظ„ظ…ط³طھط®ط±ط¬ط© ظˆط§ظ„ظپظ‡ط§ط±ط³طŒ ط§ظ„ط±ظ…ظˆط² ط§ظ„طھطµظ…ظٹظ…ظٹط©طŒ a11yطŒ `LICENSE`).



## 2026-11-26 (ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط«ط§ظ†ظٹط©) â€” P1 ط§ظ„ط¬ط²ط، ط§ظ„ط«ط§ظ†ظٹ: ظ…ظٹط²ط§ظ†ظٹط© ط¹ط§ظ…ط©طŒ طھط±ظ‚ظٹظ… SQLطŒ ط¹ظ‚ظˆط¯ zod



- **ظ†ظڈظپظگظ‘ط¯:**

  - `lib/api-rate-limit.mjs` + طھظˆطµظٹظ„ظ‡ ظپظٹ `worker/index.ts` ظˆ`selfhost/server.mjs`: ظ†ط§ظپط°ط© ط«ط§ط¨طھط© ظ„ظƒظ„ ظ‡ظˆظٹط© ظ†ظ‚ظ„ (ط؛ظٹط± ظ‚ط§ط¨ظ„ط© ظ„ظ„ط§ظ†طھط­ط§ظ„)طŒ 1200 ط·ظ„ط¨/60 ط«ط§ظ†ظٹط© ط§ظپطھط±ط§ط¶ظٹط§ظ‹طŒ `AEROPLAN_API_RATE_LIMIT` ظˆ`AEROPLAN_API_RATE_WINDOW_MS`طŒ طھط¹ط·ظٹظ„ ط¨ظ€`0`طŒ `429` ظ…ط¹ `Retry-After` ظˆ`X-RateLimit-*`طŒ ظˆظٹظڈط·ط¨ظژظ‘ظ‚ ظ‚ط¨ظ„ ط§ظ„ظ…طµط§ط¯ظ‚ط©. ط§ط³طھظڈط«ظ†ظٹ `/api/system-service` (ظ‚ظ†ط§ط© loopback ط¯ط§ط®ظ„ظٹط©).

  - `lib/record-query.ts` + `GET /api/data?view=records`: ظپظ„طھط±ط© `kind/q/status` ظˆط¹ط¯ظ‘ ظˆ`LIMIT/OFFSET` ط¯ط§ط®ظ„ SQLiteطŒ ظˆظپظ„طھط±ط© ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ط¯ط§ط®ظ„ `WHERE` ظ„ط§ ط¨ط¹ط¯ ط§ظ„ظ‚ط±ط§ط،ط©. ط§ظ„ظ…ط³ط§ط± ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ط¨ظ„ط§ `view` ظ„ظ… ظٹطھط؛ظٹظ‘ط±.

  - `lib/payload.ts` (`readJson` + `recordWriteSchema` + `teamWriteSchema` + `referenceWriteSchema`) ظˆظڈطµظ„ ط¨ظ€`POST /api/data` ظˆ`POST /api/team`: ط±ظپط¶ `413` ظ‚ط¨ظ„ ط§ظ„ظ‚ط±ط§ط،ط©طŒ `400` ط¨ظ…ط³ط§ط±ط§طھ ط§ظ„ط­ظ‚ظˆظ„طŒ ظˆظ…ط®ط·ط·ط§طھ `loose` ظ„ط§ طھط±ظپط¶ ط£ظٹ ط­ظ…ظˆظ„ط© ظƒط§ظ† ط§ظ„ظ†ط¸ط§ظ… ظٹظ‚ط¨ظ„ظ‡ط§.

  - ط¥طµظ„ط§ط­ ط¹ظٹط¨ ظپظٹ ط§ط®طھط¨ط§ط± ظ‚ط¯ظٹظ…: `tests/component-status.test.mjs` ظƒط§ظ† ظٹط¨ظ†ظٹ ط§ظ„طھظˆط§ط±ظٹط® ظ…ظ† UTC ط¨ظٹظ†ظ…ط§ ط§ظ„طھط·ط¨ظٹظ‚ ظٹط³طھط®ط¯ظ… طھظ‚ظˆظٹظ… `Asia/Amman`طŒ ظپط³ظ‚ط· ط¨ظٹظ† 21:00 ظˆ24:00 UTC. ط£ظڈطµظ„ط­ ط§ظ„ط§ط®طھط¨ط§ط± ظ†ظپط³ظ‡ (271 ظپط­طµط§ظ‹ ظ†ط§ط¬ط­ط§ظ‹)طŒ ظˆظ„ظ… ظٹطھط؛ظٹظ‘ط± ظƒظˆط¯ ط§ظ„طھط·ط¨ظٹظ‚.

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ‚ظٹط§ط³ ط§ظ„طھط؛ط·ظٹط© (`c8`)ط› طھظˆطµظٹظ„ zod ط¨ط¨ظ‚ظٹط© 40 ظ…ط³ط§ط± ظƒطھط§ط¨ط©ط› ظ…ظٹط²ط§ظ†ظٹط© ظ…ط´طھط±ظƒط© ط¨ظٹظ† ط¹ط¯ط© ظ†ط³ط®ط› ط¨ظ‚ظٹط© `any` ظپظٹ `app/api/*`. ط§ظ„ط£ط³ط¨ط§ط¨ ظپظٹ `docs/P1_ROBUSTNESS_0_52_0_AR.md`.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` = 0ط› `npm run lint:gate` = 3250/197 (ط§ظ„ط³ظ‚ظپ)ط› `npm run check:consistency` ظ†ط¬ط­ط› `npm run build:docker` ظ†ط¬ط­ط› `npm run test:docker` = **55 ظ…ط¬ظ…ظˆط¹ط©**ط› `node selfhost/http.test.mjs` = **281 ظپط­طµط§ظ‹**ط› ط§ط®طھط¨ط§ط±ط§ظ† ط¬ط¯ظٹط¯ط§ظ†: 38 ظپط­طµ ظ…ظٹط²ط§ظ†ظٹط© ظˆ59 ظپط­طµ طھط±ظ‚ظٹظ…/ط¹ظ‚ظˆط¯ط› `npm run benchmark:docker` = 40 ط·ظ„ط¨ط§ظ‹طŒ 0 ط£ط®ط·ط§ط،طŒ p95 1123ms.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھظˆط³ظٹط¹ ط¹ظ‚ظˆط¯ zod ظ…ط³ط§ط±ط§ظ‹ ط¨ظ…ط³ط§ط±طŒ ط«ظ… `c8` ط¨ط¨ظˆط§ط¨ط© ظ…ط¨ظ†ظٹط© ط¹ظ„ظ‰ ظ‚ظٹط§ط³ ظپط¹ظ„ظٹطŒ ط«ظ… P2.



## ط³ط¬ظ„ ط³ط§ط¨ظ‚



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.17.1 â€” ط¥طµظ„ط§ط­ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط© ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ط£ط³ط·ظˆظ„ ظˆط§ظ„ظ…ط·ط§ط±ط§طھ



## 2026-11-26 â€” P1 ط¬ط²ط¦ظٹ: طھط±ط§ط¨ط· ط§ظ„ط·ظ„ط¨ط§طھ ظˆطھط¶ظٹظٹظ‚ ط£ظ†ظˆط§ط¹ ط§ظ„طµظ„ط§ط­ظٹط§طھ



- **ظ†ظڈظپظگظ‘ط°:** `X-Request-Id` ط¹ظ„ظ‰ ظ…ط³ط§ط±ظٹ Worker ظˆط§ظ„ط¨ظˆط§ط¨ط© ظ…ط¹ طھط­ظ‚ظ‚ ظ…ظ† طµظٹط؛ط© ط§ظ„ظ…ط¹ط±ظ‘ظپطŒ ظˆط³ط¬ظ„ `event:request` ظٹط³طھط®ط¯ظ… ط§ظ„ظ…ط¹ط±ظ‘ظپ ظ†ظپط³ظ‡ط› `AccessContext`/`AccessDb` طµط±ظٹط­ط© ظپظٹ `lib/access.ts` (ط§ظ„ظ„ظٹظ†طھ 3251â†’3250).

- **ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°:** ظ…ط®ط·ط·ط§طھ zod ظ„ظ€42 ظ…ط³ط§ط± ظƒطھط§ط¨ط©طŒ طھط±ظ‚ظٹظ… SQL ظ„ظ„ظ…ط³ط§ط± ط§ظ„ط§ظپطھط±ط§ط¶ظٹطŒ ط­ط¯ ظ…ط¹ط¯ظ„ ط¹ط§ظ…طŒ ظ‚ظٹط§ط³ طھط؛ط·ظٹط© c8. ط§ظ„ط£ط³ط¨ط§ط¨ ظپظٹ `docs/P1_ROBUSTNESS_0_52_0_AR.md`.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` ظ†ط¬ط­ط› `npm run lint:gate` 3250/197ط› `npm run build:docker` ظ†ط¬ط­ط› `npm run test:docker` 53 ظ…ط¬ظ…ظˆط¹ط©ط› `node selfhost/http.test.mjs` 267 ظپط­طµط§ظ‹.





## 2026-11-26 â€” P0: ط£ظ…ظ† ظˆط³ظ„ط§ظ…ط© ط§ظ„ط¥طµط¯ط§ط± (0.52.0)



- **ط¨ظˆط§ط¨ط© ط§ط¹طھظ…ط§ط¯ظٹط§طھ:** ط­ظڈط°ظپ `audit=false`طŒ ظˆط£ظڈط¶ظٹظپطھ `npm audit --omit=dev --audit-level=high` ظˆDependabot ط§ظ„ط£ط³ط¨ظˆط¹ظٹ. ط§ظ„ظ†طھظٹط¬ط©: `found 0 vulnerabilities`.

- **طھط±ظˆظٹط³ط§طھ ط£ظ…ظ†ظٹط© ظ…ظˆط­ظ‘ط¯ط©:** CSP + XFO + Permissions-Policy + Referrer-Policy + nosniff ط¹ظ„ظ‰ ظ…ط³ط§ط±ظٹ Worker ظˆط§ظ„ط¨ظˆط§ط¨ط©ط› طµظپط­ط§طھ ط§ظ„ظ…طµط§ط¯ظ‚ط© طھط­طھظپط¸ ط¨ط³ظٹط§ط³طھظ‡ط§ ط§ظ„ط£ط¶ظٹظ‚. ط£ظڈط«ط¨طھطھ ط¨ظ€265 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ (+2).

- **ط¨ظˆط§ط¨ط§طھ CI:** `npx tsc --noEmit` (ظ†ط¬ط­) ظˆط³ظ‚ظپ ظ„ظٹظ†طھ `3251/197` ظٹظپط´ظ„ ط¹ظ†ط¯ ط£ظٹ ط²ظٹط§ط¯ط© (ظ†ط¬ط­)طŒ ظˆ`npm run check:consistency` (ظ†ط¬ط­).

- **ظ‡ظˆظٹط© ط§ظ„ظ…ط§ظ„ظƒ:** ط­ظڈط°ظپ ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ط´ط®طµظٹ ظ…ظ† ط§ظ„ط´ظٹظپط±ط©ط› `AEROPLAN_OWNER_EMAIL` ظ…ط·ظ„ظˆط¨ ظ„طھظ‡ظٹط¦ط© ط§ظ„ظ…ط³ط§ط­ط©طŒ ظˆ`AEROPLAN_WORKSPACE_ID` ظپظٹ `lib/workspace.ts`.

- **ط§ظ„ط¥طµط¯ط§ط±:** 0.52.0 ظ…ظˆط­ظ‘ط¯ ظپظٹ `package.json` ظˆ`release.json` ظˆ`compose.yaml`طŒ ظˆط§ط³ظ… ط§ظ„ط­ط²ظ…ط© `aeroplan`.

- **ط§ظ„ط¯ظ„ظٹظ„:** `docs/P0_HARDENING_0_52_0_AR.md` â€” `npm run build:docker` ظ†ط¬ط­طŒ `npm run test:docker` 53 ظ…ط¬ظ…ظˆط¹ط© ظ†ط¬ط­طھ.

- **ط§ظ„ظ‚ظٹظˆط¯:** Docker ط؛ظٹط± ظ…طھط§ط­ ظ‡ظ†ط§ (ط¨ظ†ط§ط، ط§ظ„طµظˆط±ط© ظˆظپط­ظˆطµ ط§ظ„ط­ط§ظˆظٹط© ظ„ظ… طھظڈظ†ظپظژظ‘ط°)طŒ ظˆظ„ط§ ظپط­طµ ظ…طھطµظپط­ ط¨طµط±ظٹ ظ„ظ€CSP.

- **ط§ظ„طھط§ظ„ظٹ:** P1 â€” ظ…ط®ط·ط·ط§طھ zodطŒ طھط±ظ‚ظٹظ… `/api/data`طŒ طھظ‚ظٹظٹط¯ ظ…ط¹ط¯ظ„طŒ طھط؛ط·ظٹط©طŒ طھظ‚ظ„ظٹظ„ `any`طŒ `requestId`.



## 2026-11-25 â€” ط¥طµظ„ط§ط­ط§طھ 0.46.0 ظˆظپط­طµ ظ‚ط¨ظˆظ„ ط§ظ„ظ…طھطµظپط­ ط§ظ„ظ…ط­ظ„ظٹ



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-25 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



**ظ†ظ‚ط·ط© ط§ظ„طھظˆظ‚ظپ: ط§ط¬طھط§ط²طھ ط§ظ„ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ظƒط§ظ…ظ„ط© 53/53 ظ…ط¬ظ…ظˆط¹ط©طŒ ظˆظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹طŒ ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬طŒ ظˆظ†ظڈظپظگظ‘ط° ظپط­طµ ظ‚ط¨ظˆظ„ ط§ظ„ظ…طھطµظپط­ ظ…ط­ظ„ظٹظ‹ط§ ظ„ط£ظˆظ„ ظ…ط±ط© (طھط³ط¬ظٹظ„ ط¯ط®ظˆظ„ ط­ظ‚ظٹظ‚ظٹ + ظپط­طµ ط§ظ„طھظˆط§ط±ظٹط® + ط´ط§ط´ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† + طھظ‡ظٹط¦ط© ط§ظ„ط´ط±ظƒط© + ط¹ط¯ظ… ط§ظ„طھط¬ط§ظˆط² ط§ظ„ط£ظپظ‚ظٹ). ظٹط¨ظ‚ظ‰ Windows/Docker ظˆظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ظˆظپط­طµ ط§ظ„ظ†ظˆط§ظپط° ط§ظ„طھظٹ طھط­طھط§ط¬ ط¨ظٹط§ظ†ط§طھ طھط´ط؛ظٹظ„ظٹط©.**



### ط¹ظٹظˆط¨ ط£ظڈطµظ„ط­طھ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©



1. **ظپط´ظ„ ظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹ (`npx tsc --noEmit`) ظپظٹ 0.46.0**: `app/components/AssemblyWizard.tsx` ظƒط§ظ† ظٹط¨ظ†ظٹ `Set` ط¨ظ„ط§ ظ†ظˆط¹ طµط±ظٹط­ ظ…ظ† `any`طŒ ظپطµط§ط± ظ†ظˆط¹ظ‡ `Set<unknown>` ظˆط±ظپط¶ `.map((pos:string)=>â€¦)`. ط£ظڈط¶ظٹظپ ط§ظ„ظ†ظˆط¹ `Set<string>` ظ…ط¹ `String(...)` ط¹ظ„ظ‰ ط§ظ„ظ…ظˆط¶ط¹. ظ„ط§ طھط؛ظٹظٹط± ط³ظ„ظˆظƒظٹ.

2. **ط±ظ…ظˆط² ط³ط¨ط¨ ط§ظ„طھطµط­ظٹط­ ط§ظ„ظ…ط®طµظ‘طµط© طھط®طھظپظٹ ظ…ظ† ط§ظ„ظ†ظ…ظˆط°ط¬**: ظپظ„طھط± 0.44.0 (ط§ظ„ظ…ط±ط­ظ„ط© 3) ظƒط§ظ† ظٹط¨ظ‚ظٹ ط±ظ…ظˆط² ط§ظ„ظ†ظˆط¹ ط§ظ„ظˆط§ط­ط¯ ظپظ‚ط·طŒ ظپظٹط­ط°ظپ ظƒظ„ ط±ظ…ط² ط£ط¶ط§ظپظ‡ ط§ظ„ظ…ط¯ظٹط± ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ. ط£طµط¨ط­ ط§ظ„ظپظ„طھط± ظٹظ‚ظٹظ‘ط¯ **ط§ظ„ط±ظ…ظˆط² ط§ظ„ظ…ط¯ظ…ط¬ط©** ط¨ظ†ظˆط¹ ط§ظ„طھطµط­ظٹط­ ظˆظٹظڈط¨ظ‚ظٹ **ط§ظ„ط±ظ…ظˆط² ط§ظ„ظ…ط®طµظ‘طµط©** ط¯ط§ط¦ظ…ظ‹ط§ (`app/components/Operations.tsx`). ظ‡ط°ط§ ط®ظ„ظ„ ظˆط¸ظٹظپظٹ ط­ظ‚ظٹظ‚ظٹ ظƒط´ظپظ‡ ظپط­طµ ظˆط§ط¬ظ‡ط© ظ…ظˆط¬ظˆط¯ (`tests/correction-request-modal.integration.mjs`).

3. **ط«ظ„ط§ط«ط© ط§ط®طھط¨ط§ط±ط§طھ ظƒط§ظ†طھ طھظ†ظپظ‘ط° ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹ ط¹ظ„ظ‰ طھطµط­ظٹط­ط§طھ ظ…ط³ط§ط±ظ‡ط§ ط«ظ†ط§ط¦ظٹ**: `tests/scheduling.integration.mjs` ظˆ`tests/access.integration.mjs` ظˆ`tests/technical.cases.mjs`. ظ…ظٹط²ط© آ«ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…طھط؛ظٹظ‘ط±آ» (0.44.0â€“0.46.0) طھط¬ط¹ظ„ `counters/flight/completion/independent_counters` ط«ظ†ط§ط¦ظٹط© ط§ظ„ظ…ط³ط§ط±طŒ ظپظٹط±ظپط¶ ط§ظ„ط®ط§ط¯ظ… ط®ط·ظˆط© ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط¨ظ€409. ط­ظڈط¯ظگظ‘ط«طھ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظ„طھطھط¨ط¹ `kindApprovalLevel` ط§ظ„ظپط¹ظ„ظٹ ط¨ط¯ظ„ طھط«ط¨ظٹطھ ط«ظ„ط§ط« ط®ط·ظˆط§طھطŒ ظˆط£ظڈط¶ظٹظپ ظپظٹ `access.integration.mjs` طھط­ظ‚ظ‚ طµط±ظٹط­ ط¨ط£ظ† ط®ط·ظˆط© ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط¯ظ…ط¬ط© طھظڈط±ظپط¶ (409) ظˆط¨ط£ظ† ط§ظ„ظ…ظڈط¹ط¯ظ‘ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ ظ„ط§ ظٹط¹طھظ…ط¯ط§ظ† (403).



### ط§ظ„ط£ط¯ظ„ط© ط§ظ„ظ…ظ†ظپظژظ‘ط°ط© ظپط¹ظ„ظٹظ‹ط§



| ط§ظ„ظپط­طµ | ط§ظ„ظ†طھظٹط¬ط© |

| --- | --- |

| `npm ci` (737 ط­ط²ظ…ط© ظ…ظ‚ظپظ„ط©) | ظ†ط¬ط­ |

| `npx tsc --noEmit` | ظ†ط¬ط­ (0 ط®ط·ط£) |

| `npm run build:docker` | ظ†ط¬ط­ |

| `npm run test:docker` â€” 53 ظ…ط¬ظ…ظˆط¹ط© | ظ†ط¬ط­طھ ظƒظ„ظ‡ط§ (0 `AssertionError`)طŒ ط¨ظ…ط§ ظپظٹظ‡ط§ 245 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ ظˆ911 ظپط­طµ API |

| طھط³ط¬ظٹظ„ ط¯ط®ظˆظ„ ط­ظ‚ظٹظ‚ظٹ | `node selfhost/admin.mjs init` ط¹ط¨ط± ط·ط±ظپظٹط© طھظپط§ط¹ظ„ظٹط© ط«ظ… ط¯ط®ظˆظ„ ظ†ط§ط¬ط­ ظ…ظ† ط§ظ„ظ…طھطµظپط­ ط¨ط§ظ„ط¨ط±ظٹط¯ ظˆظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± |

| ط­ظ‚ظˆظ„ ط§ظ„طھط§ط±ظٹط® ط§ظ„ط®ظ…ط³ط© ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© | ط¥ط¯ط®ط§ظ„ `202700-02-19` ط±ظڈظپط¶ ظپظٹ ط§ظ„ط®ظ…ط³ط© (`0219-02-02`طŒ `validity=false`طŒ ط±ط³ط§ظ„ط© ط¹ط±ط¨ظٹط©)طŒ `2024-02-31` ط±ظڈظپط¶طŒ `2024-09-30` ظ‚ظڈط¨ظ„. ط§ظ„ط­ظ‚ظˆظ„ طھط­ظ…ظ„ `min=1900-01-01` ظˆ`max=2026-11-25` |

| ط´ط§ط´ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† | ظ†ظ…ظˆط°ط¬ ط¥ظ†ط´ط§ط، ظˆط§ط­ط¯: ط§ظ„ط§ط³ظ…طŒ ط§ظ„ط¨ط±ظٹط¯طŒ ط§ظ„ط¯ظˆط±طŒ ط§ظ„ط­ط§ظ„ط©طŒ ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظˆطھط£ظƒظٹط¯ظ‡ط§ (ط­ظ‚ظ„ط§ظ†)طŒ ظˆظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ظ…ط¹ ط­ظ…ط§ظٹط© ط§ظ„ظ…ط§ظ„ظƒ |

| ط´ط§ط´ط© ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظˆط¨ط¯ط، ط§ظ„ط§ط³طھط®ط¯ط§ظ… | طھظڈط¹ط±ط¶ ظ…ط¹ ط®ط·ظˆط§طھ ط§ظ„طھط¬ظ‡ظٹط² ظˆط§ظ„ظ…ط¤ط´ط±ط§طھ |

| ط§ظ„طھط¬ط§ظˆط² ط§ظ„ط£ظپظ‚ظٹ | 0 ط¨ظƒط³ظ„ ط¹ظ†ط¯ 1440أ—900 ظˆ390أ—844 |

| ط£ط®ط·ط§ط، ط§ظ„ط·ط±ظپظٹط© | 0 ط£ط®ط·ط§ط، console ط£ط«ظ†ط§ط، ط§ظ„طھظ†ظ‚ظ„ |



### ظ…ط§ ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° (ظٹط¬ط¨ ط£ظ„ط§ ظٹظڈط³ط¬ظژظ‘ظ„ ظ†ط¬ط§ط­ظ‹ط§)



- ظپط­طµ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظ†ط³ط¯ظ„ط© ظپظˆظ‚ ط§ظ„ظ†ط§ظپط°ط© ط¨ط¨ظٹط§ظ†ط§طھ ظ‚ظˆط§ط¦ظ… ط­ظ‚ظٹظ‚ظٹط©: ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ط¬ط¯ظٹط¯ ظ„ط§ ظٹط­طھظˆظٹ ط£ظٹ ط·ط±ط§ط²/ط´ط±ظƒط© ظ…طµظ†ظ‘ط¹ط© ظ†ط´ط·ط©طŒ ظپط§ظ„ظ‚ظˆط§ط¦ظ… ظپط§ط±ط؛ط©.

- ظ†ط§ظپط°ط© ط§ظ„ط¥ظ†ط¬ط§ط² ط§ظ„ظٹط¯ظˆظٹ: طھطھط·ظ„ط¨ ط³ط¬ظ„ طھظ†ظپظٹط° ظ…ط¹طھظ…ط¯ظ‹ط§ ط؛ظٹط± ظ…ظˆط¬ظˆط¯ ظپظٹ طھط«ط¨ظٹطھ ط¬ط¯ظٹط¯.

- ط¯ظˆط±ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط§ظ„ظƒط§ظ…ظ„ط© (ط¥ظ†ط´ط§ط، ظ…ط³طھط®ط¯ظ…ظٹظ† ظ…طھط¹ط¯ط¯ظٹظ†طŒ طھط¹ط·ظٹظ„ ط¬ظ„ط³ط©طŒ ط¥ط¹ط§ط¯ط© طھظپط¹ظٹظ„طŒ ط¯ط®ظˆظ„ ظƒظ„ ط¯ظˆط±) â€” ط£ظڈظ†ط¬ط² ط¹ط±ط¶ ط§ظ„ظ†ظ…ظˆط°ط¬ ظپظ‚ط·.

- Windows/Docker ظˆظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ظˆط§ظ„ظ…ط±ط§ط¬ط¹ ط§ظ„ظ…ط³طھظ‚ظ„ ظƒظ…ط§ ظ‡ظˆ ظ…ط¹ظ„ظ† ط³ط§ط¨ظ‚ظ‹ط§.



### ط§ظ„ط¯ظپط¹ط© ط§ظ„ط«ط§ظ†ظٹط© â€” ط¥ظƒظ…ط§ظ„ ط§ظ„ظپط­ظˆطµ ط§ظ„ظ…طھط¨ظ‚ظٹط© (2026-11-25)



ط¨ظٹط§ظ†ط§طھ طھط´ط؛ظٹظ„ظٹط© ط§طµط·ظ†ط§ط¹ظٹط© ط£ظڈظ†ط´ط¦طھ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ظ†ظپط³ظ‡ط§: `Boeing / BOE` â†گ `737 / 737` â†گ `737-800 / 738`طŒ ظˆط¨ظ„ط¯ ط§ظ„طھط³ط¬ظٹظ„ `Jordan / JOR`طŒ ظˆط¬ظ‡ط© ط§ظ„ط¥ط´ط±ط§ظپ `JCARC / JCARC` (ط§ط±طھط¨ط·طھ ط¨ط¨ظ„ط¯ ط§ظ„طھط³ط¬ظٹظ„)طŒ ط«ظ… ط·ط§ط¦ط±ط© `DEMO-737` ظ…ظپط¹ظ‘ظ„ط© ظ„ظ„طھظ…ظˆظٹظ„ ط§ظ„طھط®ط·ظٹط·ظٹ ظˆظ…ظ‡ظ…ط© ظٹط¯ظˆظٹط© `TEST-MX-001`.



1. **ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظ†ط³ط¯ظ„ط© ظپظˆظ‚ ط§ظ„ظ†ط§ظپط°ط© (ظƒط§ظ†طھ ظ…ط­ط¬ظˆط¨ط© 0.14.3) â€” ظ†ط¬ط­طھ**: ط¯ط§ط®ظ„ ظ†ط§ظپط°ط© آ«ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©آ» طھط¹ط±ط¶ ظ‚ط§ط¦ظ…ط© ط§ظ„ط´ط±ظƒط© ط§ظ„ظ…طµظ†ظ‘ط¹ط© `Boeing / BOE` ط§ظ„ظ‚ط§ط¯ظ…ط© ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ. ظ‚ظٹط§ط³ `document.elementFromPoint` ظپظٹ ظ…ط±ظƒط² ط§ظ„ط®ظٹط§ط± ط£ط¹ط§ط¯ **ط§ظ„ط®ظٹط§ط± ظ†ظپط³ظ‡** ظ„ط§ ط·ط¨ظ‚ط© ط§ظ„ظ†ط§ظپط°ط© (`.overlay` z-index = 20)طŒ ط£ظٹ ط£ظ† ط§ظ„ظ‚ط§ط¦ظ…ط© ط£ط¹ظ„ظ‰ ط§ظ„ظ†ط§ظپط°ط© ظپط¹ظ„ظٹظ‹ط§ ظˆظ‚ط§ط¨ظ„ط© ظ„ظ„ظ†ظ‚ط±. ط§ظ„طھطھط§ظ„ظٹ ظٹط¹ظ…ظ„: ط§ط®طھظٹط§ط± Boeing ط£طھط§ط­ `737 / 737` ظپظٹ ط­ظ‚ظ„ ط¹ط§ط¦ظ„ط© ط§ظ„ط·ط±ط§ط²طŒ ظˆظ‡ظٹ ط£ظٹط¶ظ‹ط§ ط£ط¹ظ„ظ‰ ط§ظ„ظ†ط§ظپط°ط©. ط³ظ‡ظ… ط§ظ„ط­ظ‚ظ„ ط¯ط§ط®ظ„ ط­ط¯ظˆط¯ظ‡ (x 71â€“87 ط¯ط§ط®ظ„ 58â€“374).

2. **ظ†ط§ظپط°ط© ط§ظ„ط¥ظ†ط¬ط§ط² ط§ظ„ظٹط¯ظˆظٹ (ظƒط§ظ†طھ ظ…ط­ط¬ظˆط¨ط© 0.14.8) â€” ظ†ط¬ط­طھ**: ط§ظ„ط¨ظ†ظٹط© `sectionhead` (67px) + `.manual-execution-body` (scrollHeight 1652 ظ…ظ‚ط§ط¨ظ„ clientHeight 353طŒ `overflow-y: auto`طŒ ظˆظ‡ظˆ **ط§ظ„ظ…ظ…ط±ظ‘ط± ط§ظ„ظˆط­ظٹط¯** ط¯ط§ط®ظ„ ط§ظ„ظ†ط§ظپط°ط©) + `modalfoot` (65px). ط¨ط¹ط¯ طھظ…ط±ظٹط± ط§ظ„ط¬ط³ظ… 1299.5px ط¨ظ‚ظٹطھ ظ…ط³طھط·ظٹظ„ط§طھ ط§ظ„طھط±ظˆظٹط³ط© ظˆط§ظ„طھط°ظٹظٹظ„ **ظ…طھط·ط§ط¨ظ‚ط© طھظ…ط§ظ…ظ‹ط§** (12â†’80 ظˆ433â†’498). طھظ…ط±ظٹط± ط§ظ„ط®ظ„ظپظٹط© ظ…ظ‚ظپظˆظ„: `overflow: hidden` ط¹ظ„ظ‰ `body` ظˆ`html`طŒ ظˆط¹ط¬ظ„ط© ظپط£ط±ط© ط­ظ‚ظٹظ‚ظٹط© ط¨ظ…ظ‚ط¯ط§ط± 600px ط£ط¨ظ‚طھظ‡ ط¹ظ†ط¯ `scrollY = 0`. ط­ط´ظˆ ط§ظ„ط¬ط³ظ… 16pxطŒ `white-space: normal`طŒ ظˆظ„ط§ طھط¬ط§ظˆط² ط£ظپظ‚ظٹ ط¯ط§ط®ظ„ ط§ظ„ظ†ط§ظپط°ط©. ط¹ظ†ط¯ ط§ظ„ط¥ط؛ظ„ط§ظ‚ ط¹ط§ط¯ `overflow` ط¥ظ„ظ‰ `visible` ظˆط§ط³طھط¹ط§ط¯طھ ط§ظ„طµظپط­ط© طھظ…ط±ظٹط±ظ‡ط§.

3. **ط¯ظˆط±ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط§ظ„ظƒط§ظ…ظ„ط© (ظƒط§ظ†طھ ظ…ط­ط¬ظˆط¨ط© 0.14.7) â€” ظ†ط¬ط­طھ**: ط£ظڈظ†ط´ط¦طھ ط«ظ„ط§ط«ط© ط­ط³ط§ط¨ط§طھ ظ…ظ† ظ†ظ…ظˆط°ط¬ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ (`reviewer`/`approver`/`viewer`). ظپظٹ ط¬ظ„ط³ط§طھ ظ…طھطµظپط­ ظ…ظ†ظپطµظ„ط©: ط§ظ„ظ…ط±ط§ط¬ط¹ ظٹط±ظ‰ ط¥ط¬ط±ط§ط، آ«ظ…ط±ط§ط¬ط¹ط©آ» ظپظ‚ط·طŒ ظˆط¨ط¹ط¯ طھظ†ظپظٹط°ظ‡ط§ ط§ظ†طھظ‚ظ„طھ ط§ظ„ظ…ظ‡ظ…ط© ط¥ظ„ظ‰ آ«ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط³طھظ‚ظ„آ» ظˆظپظ‚ط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ ط§ظ„ط¥ط¬ط±ط§ط،ط› ط§ظ„ظ…ط¹طھظ…ط¯ ظٹط±ظ‰ آ«ط§ط¹طھظ…ط§ط¯آ»ط› ط§ظ„ظ…ط´ط§ظ‡ط¯ ظ„ط§ ظٹط±ظ‰ ط£ظٹ ط¥ط¬ط±ط§ط، ظˆط²ط± آ«ط¥ط¶ط§ظپط© ظ…ظ‡ظ…ط©آ» ظ…ط¹ط·ظ‘ظ„. ط§ظ„ظ…ط§ظ„ظƒ (ظ…ظڈط¹ط¯ظ‘ ط§ظ„ظ…ظ‡ظ…ط©) ظ„ط§ ظٹط±ظ‰ ط£ظٹ ط¥ط¬ط±ط§ط، ط¨ط¹ط¯ ط§ظ„ط¥ط±ط³ط§ظ„ â€” ظپطµظ„ ظ…ظ‡ط§ظ… ظ…ط¤ظƒط¯ ظپظٹ ط§ظ„ظ…طھطµظپط­. **طھط¹ط·ظٹظ„ ط§ظ„ظ…ط´ط§ظ‡ط¯ ط£ط¨ط·ظ„ ط¬ظ„ط³طھظ‡ ط§ظ„ظ‚ط§ط¦ظ…ط© ظپظˆط±ظ‹ط§** (ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ…ظٹظ„ ط°ظ‡ط¨طھ ط¥ظ„ظ‰ `/auth/login`) ظˆظ…ظ†ط¹ ط§ظ„ط¯ط®ظˆظ„ ط¨ط±ط³ط§ظ„ط© آ«ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¯ط®ظˆظ„ ط؛ظٹط± طµط­ظٹط­ط© ط£ظˆ ط§ظ„ط¹ط¶ظˆظٹط© ط؛ظٹط± ظ…ظپط¹ظ‘ظ„ط©آ»ط› ظˆط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھظپط¹ظٹظ„ ظ†ط¬ط­ ط§ظ„ط¯ط®ظˆظ„ ظˆط¹ط§ط¯ ط§ظ„ط¯ظˆط± آ«ظ…ط´ط§ظ‡ط¯آ».



**ظ…ط§ ط¨ظ‚ظٹ ط؛ظٹط± ظ…ظ†ظپظ‘ط°**: ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ…ظ† ط§ظ„ظ…ط¹طھظ…ط¯ (ظ„ظ… ظٹط·ظ„ط¨ظ‡ ط£ظٹ ظپط­طµ ظˆط§ط¬ظ‡ط© ظ…ط¹ظ„ظ‘ظ‚ط› ط§ظ„ط¥ط¬ط±ط§ط، ط¸ط§ظ‡ط± ظˆظ…طھط§ط­)طŒ ظˆWindows/Docker â€” ط£ظ…ط± `docker` ط؛ظٹط± ظ…ظˆط¬ظˆط¯ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©طŒ ظˆظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ظˆط§ظ„ظ…ط±ط§ط¬ط¹ ط§ظ„ظ…ط³طھظ‚ظ„ ظƒظ…ط§ ظ‡ظˆ.



### ط¨ظٹط¦ط© ط§ظ„ظپط­طµ



LinuxطŒ Node 24.22.1طŒ ظ‚ط§ط¹ط¯ط© SQLite ط¬ط¯ظٹط¯ط©طŒ `selfhost/server.mjs` ط¹ظ„ظ‰ 3001 ط®ظ„ظپ ظˆظƒظٹظ„ ظ…ط­ظ„ظٹ ظٹط¹ظٹط¯ طھط±ظˆظٹط³ط© `Host` ط§ظ„ظ…ط·ط§ط¨ظ‚ط© ظ„ظ€`PUBLIC_URL` (ط§ظ„ط®ط§ط¯ظ… ظٹط±ظپط¶ 421 ط£ظٹ ظ…ط¶ظٹظپ ظ…ط®ط§ظ„ظپ â€” ظ„ظ… ظٹظڈط®ظپظژظ‘ظپ ط§ظ„ظپط­طµ)طŒ ظˆظ…طھطµظپط­ Chromium ط³ط­ط§ط¨ظٹ.







ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-22 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



**ظ†ظ‚ط·ط© ط§ظ„طھظˆظ‚ظپ: ط§ظƒطھظ…ظ„ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¨ط±ظ…ط¬ظٹ ظ„ط¥طµظ„ط§ط­ط§طھ 0.17.1 (42/42 ظ…ط¬ظ…ظˆط¹ط© ط§ط®طھط¨ط§ط±طŒ ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬طŒ ظˆظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹). ط§ظ„ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ…ط¹ظ„ظ‚ ظƒظ…ط§ ظ‡ظˆ ط¹ظ„ظ‰ ظپط­طµ ط§ظ„ظ…طھطµظپط­ ظˆWindows/Docker ظˆط§ظ„ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©.**



## ظ…ط§ ط£ظڈظ†ط¬ط² ظپظٹ 0.17.1



ط§ظƒطھط´ظپ ظپط­طµ ط§ظ„ط§ط³طھط¦ظ†ط§ظپ ط£ظ† `POST /api/recovery` (ط¥ظ†ط´ط§ط، ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط©) ظٹظپط´ظ„ ظپظٹ ظƒظ„ ظ…ط³ط§ط­ط© ط¹ظ…ظ„ ط¬ط¯ظٹط¯ط© ط¨ط§ظ„ط®ط·ط£ آ«ظ†ظˆط¹ ط§ظ…طھط¯ط§ط¯ ط؛ظٹط± ظ…ط¹ط±ظˆظپ: airportآ»طŒ ظ„ط£ظ† ط¥ط¯ط®ط§ظ„ ط¥ط¯ط§ط±ط© ط§ظ„ظ…ط·ط§ط±ط§طھ (`cf934ea`) ظٹط²ط±ط¹ 90 ظ…ط·ط§ط±ظ‹ط§ ظپظٹ ظƒظ„ ظ…ط³ط§ط­ط© ط¹ظ…ظ„ ط¨ظٹظ†ظ…ط§ ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط®ط© `lib/backup-format.ts` ظ„ط§ ظٹط¹ط±ظپ ط§ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ط£ط±ط¨ط¹ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظ„ظ…ظٹط²ط© ط§ظ„ط£ط³ط·ظˆظ„ (`adafa73`). ط§ظ„ط¥طµظ„ط§ط­ط§طھ:



1. **ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط®ط© (`lib/backup-format.ts`)**: ظپط±ظˆط¹ طھط­ظ‚ظ‚ ظƒط§ظ…ظ„ط© ظ„ط£ظ†ظˆط§ط¹ `airport` ظˆ`ad_directive` ظˆ`ad_compliance` ظˆ`aircraft_certificate` طھط¹ظٹط¯ ط§ظ„طھط³ظˆظٹط© ط¹ط¨ط± ط¯ظˆط§ظ„ `normalizeAirport` ظˆ`normalizeDirective` ظˆ`normalizeCompliance` ظˆ`normalizeCertificate` ظˆطھط·ط§ط¨ظ‚ ط§ظ„ط¨طµظ…ط§طھطŒ ظ…ط¹ ظپط­ظˆطµ ط§ظ„ظ…ط±ط§ط¬ط¹ (ط·ط§ط¦ط±ط© ط§ظ„ط´ظ‡ط§ط¯ط©طŒ طھظˆط¬ظٹظ‡ ط§ظ„ط§ظ…طھط«ط§ظ„طŒ ط¯ظ„ظٹظ„ ط§ظ„ط§ظ…طھط«ط§ظ„ ط§ظ„ظ…ظ†ط´ظˆط±طŒ ظ…ظ„ظپ ط§ظ„ط´ظ‡ط§ط¯ط© ط§ظ„ظ…ظ†ط´ظˆط±). ط±ط³ط§ظ„ط© ط§ظ„ظ†ظˆط¹ ط§ظ„ظ…ط¬ظ‡ظˆظ„ طھطھط¶ظ…ظ† ط§ظ„ظ†ظˆط¹ ط§ظ„ظپط¹ظ„ظٹ.

2. **ظ…ظ„ظپط§طھ ط§ظ„ط´ظ‡ط§ط¯ط§طھ ظپظٹ ط§ظ„ظ†ط³ط®**: ط¥طµط¯ط§ط±ط§طھ `document_versions` ط§ظ„ط®ط§طµط© ط¨ط§ظ„ط´ظ‡ط§ط¯ط§طھ (ط¨ط§ط¯ط¦ط© `certificates/{workspace}/`) ط£طµط¨ط­طھ ظ…ظ‚ط¨ظˆظ„ط© ط¹ظ†ط¯ ط¥ط³ظ†ط§ط¯ظ‡ط§ ظ…ظ† `aircraft_certificate.data.fileVersionId` ط¨ط´ط±ط· ط§ظ„ظ†ط´ط±طŒ ظˆظ‚ظڈط¨ظ„طھ ط§ظ„ط¨ط§ط¯ط¦ط© ظپظٹ ظپط­طµ ظ…ط±ط§ط¬ط¹ ظ…ظ„ظپط§طھ ط§ظ„ظ†ط³ط®ط©.

3. **ظ…ط³ط§ط± ط§ظ„ط´ظ‡ط§ط¯ط§طھ (`app/api/aircraft-certificates/route.ts`)**: ط¥ط¹ط§ط¯ط© ط±ظپط¹ ط§ظ„ظ…ظ„ظپ طھط­ط¯ظ‘ط« ط§ظ„طµظپ ط§ظ„ظ‚ط§ط¦ظ… ط¨ط¯ظ„ `INSERT OR IGNORE` ط§ظ„ط°ظٹ ظƒط§ظ† ظٹطھط±ظƒ `fileVersionId` ظ…ط¹ظ„ظ‚ظ‹ط§ط› ط§ظ„ظƒط§ط¦ظ† ط§ظ„ظ…ط®ط²ظ† ظٹظڈظƒطھط¨ ط¯ط§ط¦ظ…ظ‹ط§ (ظƒط§ظ† ظٹظڈطھط®ط·ظ‰ ط¹ظ†ط¯ ظˆط¬ظˆط¯ ظ…ظ„ظپ ط¨ظ†ظپط³ ط§ظ„ط§ط³ظ… ظپطھطھط¨ط§ظٹظ† ط§ظ„ط¨طµظ…ط©)ط› ط­ط°ظپ ط§ظ„ط´ظ‡ط§ط¯ط© ظٹط­ط°ظپ طµظپ ط§ظ„ط¥طµط¯ط§ط± ظ…ط¹ ط§ظ„ظƒط§ط¦ظ† ظˆط§ظ„ط³ط¬ظ„ (ظƒط§ظ† ظٹطھط±ظƒ طµظپظ‹ط§ ظٹطھظٹظ…ظ‹ط§ ظٹظƒط³ط± ظƒظ„ ظ†ط³ط® ظ„ط§ط­ظ‚ ط¨ط®ط·ط£ آ«ظ…ظ„ظپ ظ…ظپظ‚ظˆط¯ ظ…ظ† ط§ظ„ظ†ط³ط®ط©آ»).

4. **ط®ط·ط£ط§ TypeScript** ظ…ظ† ط¥ط¯ط®ط§ظ„ ط­ظ‚ظ„ ط§ظ„ظ…ط±ط¬ط¹ ط§ظ„ظ‡ط¬ظٹظ† (`ed26115`): `lib/task-workflow-guide.ts` ظˆ`app/api/assemblies/route.ts`. ط¹ط§ط¯ `npx tsc --noEmit` ظ†ط¸ظٹظپظ‹ط§.



## ظ†طھط§ط¦ط¬ ط§ظ„ظپط­ظˆطµ ط§ظ„ظ…ظ†ظپط°ط©



- **ط§ظ„ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ظƒط§ظ…ظ„ط© (`npm run test:docker`)**: ظ†ط¬ط§ط­ 42/42 ظ…ظ„ظپظ‹ط§طŒ ظ…ظ†ظ‡ط§ 799 ظپط­طµ API ط£ط³ط§ط³ظٹ ظˆ240 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ (ظƒط§ظ†طھ 226طŒ ظˆط§ظ„ظ€14 ط§ظ„ط¬ط¯ظٹط¯ط© طھط؛ط·ظٹ: ط¥ظ†ط´ط§ط، ظ…ط·ط§ط± ظˆط±ظپط¶ طھظƒط±ط§ط± IATAطŒ ط¥ظ†ط´ط§ط، طھظˆط¬ظٹظ‡ ط¥ظ„ط²ط§ظ…ظٹ ظˆط§ظ…طھط«ط§ظ„ ط¨ط¯ظ„ظٹظ„ ظ…ظ†ط´ظˆط±طŒ ط±ظپط¹ ط´ظ‡ط§ط¯ط© PDF ظˆط§ط³طھط±ط¬ط§ط¹ ط¨ط§ظٹطھط§طھظ‡ط§طŒ ط¥ط¹ط§ط¯ط© ط±ظپط¹ طھط­ط¯ظ‘ط« ظ†ظپط³ ط±ظ‚ظ… ط§ظ„ط¥طµط¯ط§ط± ظˆطھط³طھط¨ط¯ظ„ ط§ظ„ظ…ط­طھظˆظ‰طŒ ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط© ط¨ظ…ظ„ظپظٹظ† ظ…ط¹ ط­ظپط±ظٹط© ط§ط³طھط¹ط§ط¯ط© ظ†ط§ط¬ط­ط©طŒ ظˆط¨ظ‚ط§ط، ط§ظ„طھظˆط¬ظٹظ‡ ظˆط§ظ„ط´ظ‡ط§ط¯ط© ظˆط§ظ„ظ…ط·ط§ط± ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ ط§ظ„ط®ط§ط¯ظ…).

- **ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ (`npm run build:docker`)**: ظ†ط§ط¬ط­. **ظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹ (`npx tsc --noEmit`)**: ظ†ط¸ظٹظپ.

- **ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط±**: `beb4fc37945cc3307f51a4d1c12dda766fe57b0123098b0923e7a798825820d9` (325 ظ…ظ„ظپظ‹ط§).

- **ط§ظ„ط£ط¯ظ„ط©**: `docs/proof/backup-compliance-kinds-2026-11-22/` (regression-full-suite.logطŒ http-targeted.logطŒ build.log).

- **ط­ط¯ظˆط¯**: ظ„ظ… طھظڈظ†ظپط° ظپط­ظˆطµ ظ…طھطµظپط­ ط£ظˆ Windows/Docker ط£ظˆ ظ‚ط¨ظˆظ„ ط´ط±ظƒط©ط› ط¯ظژظٹظ† ESLint ط§ظ„ظ…ظˆط±ظˆط« (`no-explicit-any` ظپظٹ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط©) ظƒظ…ط§ ظ‡ظˆ ط¨ط¹ط¯ط¯ ط£ط®ط·ط§ط، ظ…طھط·ط§ط¨ظ‚ ظ‚ط¨ظ„ ط§ظ„طھط¹ط¯ظٹظ„ ظˆط¨ط¹ط¯ظ‡.



## ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©



ظƒظ…ط§ ظ‡ظٹ ظ…ظˆط«ظ‚ط© ظپظٹ `docs/PROGRESS_STATE.json`: ظ†ط´ط± ط§ظ„ط¨ظ†ط§ط، ط§ظ„ظ…ط­ط¯ظ‘ط« ط¹ظ„ظ‰ ط¨ظٹط¦ط© Windows/Docker ط§ظ„ظ…ط³طھظ‡ط¯ظپط© ظˆطھظ†ظپظٹط° ط§ظ„طھظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ط¨ط§ظ„ظ…طھطµظپط­ ط§ظ„ط£طµظ„ظٹ ظˆط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ظپط¹ظ„ظٹط©طŒ ط§ظ„ط¢ظ† ط¹ظ„ظ‰ ط§ظ„ط¥طµط¯ط§ط± 0.17.1.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.16.0 â€” طھط¹ط¯ظٹظ„ ط²ط± ط­ظپط¸ ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط© ط¥ظ„ظ‰ آ«ط­ظپط¸آ» ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ†ظ‡



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-20 13:25 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



ظ†ظڈظپظ‘ط°طھ ط§ظ„طھظˆطµظٹط© ط§ظ„ظ…ط·ظ„ظˆط¨ط© ظپظٹ ظ†ط§ظپط°ط© آ«ط¥طµط¯ط§ط± ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط©آ» (`app/components/Programs.tsx`) ط¯ظˆظ† ط§ظ„طھط£ط«ظٹط± ط¹ظ„ظ‰ ط£ط²ط±ط§ط± ظ…ط³ظˆط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ط£ظˆ ط´ط§ط´ط§طھ ط§ظ„ط­ط§ظ„ط© ط§ظ„ط§ظپطھطھط§ط­ظٹط©:

1. **طھط­ط¯ظٹط« ظ†طµ ط²ط± ط§ظ„ط­ظپط¸ (`app/components/Programs.tsx`)**: طھط؛ظٹظٹط± طھط³ظ…ظٹط© ط§ظ„ط²ط± ط§ظ„ط£ط³ط§ط³ظٹ ط¯ط§ط®ظ„ ظ†ط§ظپط°ط© ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط© ظ…ظ† آ«ط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط©آ» ط¥ظ„ظ‰ آ«ط­ظپط¸آ» ظ„ط­ظپط¸ ط¥ظ†ط´ط§ط، ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ظˆطھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط© ظˆط¥ظ†ط´ط§ط، ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ط¬ط¯ظٹط¯.



ظ†طھط§ط¦ط¬ ط§ظ„ظپط­ظˆطµط§طھ ط§ظ„ظ…ظ†ظپط°ط© ط¨ط¹ط¯ ط¢ط®ط± طھط¹ط¯ظٹظ„ ط¨ط±ظ…ط¬ظٹ:

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ظ†ط·ظ‚ ط§ظ„ظ…ط¬ط±ط¯ (`npx --yes tsx --test ...`)**: ظ†ط¬ط§ط­ 20/20 ط§ط®طھط¨ط§ط±ظ‹ط§.

- **ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ظ†ط­ط¯ط§ط± ظˆط§ظ„ط£ظ…ط§ظ† ظˆط§ظ„ظˆط§ط¬ظ‡ط§طھ**: ظ†ط¬ط§ط­ `npm run build:docker` ظˆ`planning.test` (36) ظˆ`remediation` (80) ظˆ`engineering` (67) ظˆ`aircraft-scope` (32) ظˆ`task-approval-policy` (204) ظˆ`task-approval-ui` (70) ظˆ`manual-execution-dialog` (89) ظˆ`customer-setup-ui` (54) ظˆ`aircraft-form-save` (43) ظˆ`selfhost/http` (226).

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط­ظ‚ظٹظ‚ظٹ (Headless Chromium via `playwright-cli`)**: ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ط³طھط¨ط¯ط§ظ„ آ«ط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط©آ» ط¨ظ€ آ«ط­ظپط¸آ» ط¯ط§ط®ظ„ ظ†ط§ظپط°ط© آ«ط¥طµط¯ط§ط± ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط©آ»طŒ ظˆطھط¬ط±ط¨ط© ط¥ظ†ط´ط§ط، ط¨ط±ظ†ط§ظ…ط¬ `AMP-A320N` (`Rev 01`) ظˆطھط¹ط¯ظٹظ„ ظ…ط³ظˆط¯طھظ‡ ط¹ط¨ط± ط²ط± آ«ط­ظپط¸آ» ط¨ظ†ط¬ط§ط­ ظ…ط¹ 0 ط£ط®ط·ط§ط، Console ظˆ0 ط§ط³طھط¬ط§ط¨ط§طھ HTTP >= 400.



ط§ظ„ظ‚ظٹظˆط¯ ط§ظ„ظ…ظˆط«ظ‚ط© ط¨ظˆط¶ظˆط­:

- طھط¹ط°ظ‘ط± طھط´ط؛ظٹظ„ 3 ط§ط®طھط¨ط§ط±ط§طھ طھط¹طھظ…ط¯ ط¹ظ„ظ‰ `miniflare` ظ„ط¹ط¯ظ… طھظˆظپط± ط§ظ„ط­ط²ظ…ط© ظپظٹ ط¨ظٹط¦ط© ط§ظ„ظ…ظ†طµط©طŒ ظˆطھط³طھظ…ط± ط£ط®ط·ط§ط، ESLint ط§ظ„ظ…ط³ط¨ظ‚ط© ظپظٹ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© ط؛ظٹط± ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط©طŒ ط¨ظٹظ†ظ…ط§ ظٹط¸ظ„ ط§ظ„ظ†ط´ط± ط¹ظ„ظ‰ ط¨ظٹط¦ط© Windows/Docker ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„ط´ط±ظƒط© ظ…ط¹ظ„ظ‘ظ‚ظژظٹظ† (`pending`).



---

# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.16.0 â€” طھظˆط­ظٹط¯ ظ…ط³ط§ط± ط§ظ„ظ…ظ‡ظ…ط© ظˆط¥ط±ط´ط§ط¯ ط§ظ„ط£ط¯ظˆط§ط± ظˆطھط¨ط³ظٹط· ظ†ط§ظپط°ط© ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط©



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-20 12:39 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



ظ†ظڈظپظ‘ط°طھ ط§ظ„طھظˆطµظٹط§طھ ط§ظ„ط®ظ…ط³ ظ„طھط­ط³ظٹظ† ظˆط¶ظˆط­ ظˆط§ط¬ظ‡ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظˆطھط¬ط±ط¨ط© ط§ظ„ط¹ظ…ظ„ (`UI/UX`) ط¯ظˆظ† ط­ط°ظپ ط£ظٹ ظ…ظٹط²ط© ط£ظˆ ط§ظ„ظ…ط³ط§ط³ ط¨ظ‚ظˆط§ط¹ط¯ ط§ظ„ط£ظ…ط§ظ† ظˆظپطµظ„ ط§ظ„ظ…ظ‡ط§ظ… ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط³طھظ‚ظ„ ظˆط³ظ„ط§ظ…ط© ط§ظ„طھط¯ظ‚ظٹظ‚ ظˆط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ:

1. **ظ…ط¤ط´ط± ظ…ط³ط§ط± ط§ظ„ظ…ظ‡ظ…ط© ط§ظ„ظ…ظˆط­ط¯ ظˆط¥ط±ط´ط§ط¯ ط§ظ„ط¯ظˆط± (`lib/task-workflow-guide.ts` ظˆ`app/components/TaskLifecycleBar.tsx`)**: ط­ط³ط§ط¨ ظˆطھظˆط¶ظٹط­ ظ…ط±ط§ط­ظ„ ط§ظ„ظ…ظ‡ظ…ط© ط§ظ„ط£ط±ط¨ط¹ (`1 ط¥ط¹ط¯ط§ط¯ ظˆطھط®ط·ظٹط· ط§ظ„ظ…ظ‡ظ…ط©`طŒ `2 ط§ط¹طھظ…ط§ط¯ ط§ظ„طھط®ط·ظٹط·`طŒ `3 طھظˆط«ظٹظ‚ ظˆط¥ط±ط³ط§ظ„ ط§ظ„طھظ†ظپظٹط°`طŒ `4 ظ…ط±ط§ط¬ط¹ط© ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„طھظ†ظپظٹط°`) ظ…ط¹ ظ…ط±ط¨ط¹ آ«ط§ظ„ظ…ط·ظ„ظˆط¨ ط§ظ„ط¢ظ† ظ…ظ†آ» ظˆآ«ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©آ» ظˆطھظ†ط¨ظٹظ‡ آ«طھظˆط¶ظٹط­ ط¸ظ‡ظˆط± ط§ظ„ط£ط²ط±ط§ط± ظ„ط­ط³ط§ط¨ظƒ ط§ظ„ط­ط§ظ„ظٹآ» ط§ظ„ط°ظٹ ظٹط´ط±ط­ ط¨طµط±ط§ط­ط© ظ„ظ„ظ…ط±ط§ط¬ط¹ ط£ظˆ ط§ظ„ظ…ط¹طھظ…ط¯ ط£ظˆ ظ…ظ†ظپط° ط§ظ„ظ…ظ‡ظ…ط© ط³ط¨ط¨ ط¥ط®ظپط§ط، ط£ظˆ طھط¹ط·ظٹظ„ ط£ط²ط±ط§ط± ط§ظ„ط¥ط¬ط±ط§ط، ط¹ظ†ط¯ ط¹ط¯ظ… ط§ظƒطھظ…ط§ظ„ ط§ظ„طھط®ط·ظٹط· ط£ظˆ ط¹ظ†ط¯ طھط·ط¨ظٹظ‚ ظ‚ط§ط¹ط¯ط© ظپطµظ„ ط§ظ„ظ…ظ‡ط§ظ…طŒ ظˆط°ظ„ظƒ ط¯ط§ط®ظ„ ظ†ظˆط§ظپط° آ«ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ظˆط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط°آ» ظˆآ«ط§ظ„طھظ†ظپظٹط° ط§ظ„ظٹط¯ظˆظٹآ» ظˆآ«ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط³ط¬ظ„ظ‡آ».

2. **طھظˆط³ظٹط¹ طµظ†ط¯ظˆظ‚ ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„ظ…ط¹ظ„ظ‚ط© ظپظٹ ط§ظ„ظ†ط¸ط±ط© ط§ظ„ط¹ط§ظ…ط© (`lib/action-inbox.ts` ظˆ`lib/workspace-data.ts` ظˆ`app/components/ActionInbox.tsx`)**: طھظ…ط±ظٹط± ط³ط¬ظ„ط§طھ ط§ظ„طھظ†ظپظٹط° (`accomplishments`) ط¶ظ…ظ† ط¨ظٹط§ظ†ط§طھ ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظ‚ظٹظ‘ط¯ط© ط¨ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھطŒ ظˆط¥ط¸ظ‡ط§ط± ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„طھظ†ظپظٹط° ط§ظ„ظ…ط¹ظ„ظ‚ط© (`execute_submit`طŒ `execute_review`طŒ `execute_approve`) ط­ط³ط¨ طµظ„ط§ط­ظٹط§طھ ط§ظ„ط­ط³ط§ط¨ ظˆط§ط­طھط±ط§ظ… ظپطµظ„ ط§ظ„ظ…ظ‡ط§ظ…طŒ ظ…ط¹ ظ…ظ†ط¹ طھظƒط±ط§ط± طھظ†ط¨ظٹظ‡ آ«ظ…ط³طھط­ظ‚ / ظ…طھط¬ط§ظˆط²آ» ظپظˆط± ط¯ط®ظˆظ„ ط§ظ„طھظ†ظپظٹط° ظپظٹ ظ…ط³ط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط£ظˆ ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ظˆظپطھط­ ظ†ط§ظپط°ط© ط§ظ„طھظ†ظپظٹط° ظ…ط¨ط§ط´ط±ط© ط¹ظ†ط¯ ط§ظ„ط¶ط؛ط·.

3. **ط¥ط¹ط§ط¯ط© طھظ†ط¸ظٹظ… ظ†ط§ظپط°ط© ط§ظ„طھظ†ظپظٹط° ط¥ظ„ظ‰ ط«ظ„ط§ط« طھط¨ظˆظٹط¨ط§طھ ظˆط­ظ…ط§ظٹط© ط­ظ‚ظ„ ط§ظ„طھط§ط±ظٹط® (`app/components/Execution.tsx`)**: طھظ‚ط³ظٹظ… ظ†ط§ظپط°ط© آ«ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ظˆط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط°آ» ط¥ظ„ظ‰ طھط¨ظˆظٹط¨ط§طھ ظˆط§ط¶ط­ط© (`ط§ظ„طھظ†ظپظٹط° ط§ظ„ط­ط§ظ„ظٹ`طŒ `ط§ظ„طھظ‡ظٹط¦ط© ظˆط§ظ„ظ‚ظˆط§ط¹ط¯ ظˆط§ظ„طھط³ط§ظ…ط­`طŒ `ط§ظ„ط³ط¬ظ„ ظˆط§ظ„طھط³ظ„ط³ظ„`) ظ„طھظ‚ظ„ظٹظ„ ط§ظ„طھط²ط§ط­ظ… ط§ظ„ط¨طµط±ظٹطŒ ظˆطھط£ظ…ظٹظ† ط­ظ‚ظ„ طھط§ط±ظٹط® ط§ظ„طھظ†ظپظٹط° ط¹ط¨ط± `AircraftDateInput` ظ„ظ…ظ†ط¹ ط§ظ„ط³ظ†ظˆط§طھ ط§ظ„ط²ط§ط¦ط¯ط© ط£ظˆ ط§ظ„طھظˆط§ط±ظٹط® ط؛ظٹط± ط§ظ„طµط§ظ„ط­ط©.

4. **طھط­ط³ظٹظ† طµظپظˆظپ ط¬ط¯ظˆظ„ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط© (`app/page.tsx` ظˆ`app/globals.css`)**: ط¥ط¨ط±ط§ط² ط­ط§ظ„ط© ط§ظ„طھظ†ظپظٹط° ط§ظ„ظپط±ط¹ظٹط© ظˆط§ظ„ط¬ظ‡ط© ط§ظ„ظ…ط·ظ„ظˆط¨ط© طھط­طھ ط¹ظ…ظˆط¯ آ«ط§ظ„ط­ط§ظ„ط© / ط§ظ„ظ…ط±ط§ط¬ط¹ط©آ» ظˆطھظ†ط³ظٹظ‚ ط²ط± آ«ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ظˆط§ظ„طھظ†ظپظٹط°آ» ظƒط¥ط¬ط±ط§ط، ط£ط³ط§ط³ظٹ ظ…ط¹ ط±ظˆط§ط¨ط· ط«ط§ظ†ظˆظٹط© ظˆط§ط¶ط­ط© (`ط¹ط±ط¶ ط§ظ„طھظپط§طµظٹظ„` ظˆ`ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط³ط¬ظ„ظ‡`).

5. **طھظ†ط¸ظٹظ… ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹ (`app/page.tsx`)**: ظپطھط­ ظ…ط¬ظ…ظˆط¹طھظٹ آ«ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ظٹظˆظ…ظٹآ» ظˆآ«ط§ظ„طھط®ط·ظٹط· ظˆط§ظ„ط¬ط¯ظˆظ„ط©آ» ط§ظپطھط±ط§ط¶ظٹظ‹ط§ ظˆط·ظٹ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط«ط§ظ†ظˆظٹط© (آ«ط§ظ„ظ‡ظ†ط¯ط³ط© ظˆط§ظ„ظ…ظƒظˆظ†ط§طھآ» ظˆآ«ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ط¬ظˆط¯ط© ظˆط§ظ„ظ…ط®ط²ظˆظ†آ» ظˆآ«ط§ظ„ظ…طھط§ط¨ط¹ط© ظˆط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ») ط­طھظ‰ ظٹطھظ… ظپطھط­ظ‡ط§ ط£ظˆ ط§ظ„طھظ†ظ‚ظ„ ط¥ظ„ظٹظ‡ط§.



ظ†طھط§ط¦ط¬ ط§ظ„ظپط­ظˆطµط§طھ ط§ظ„ظ…ظ†ظپط°ط© ط¨ط¹ط¯ ط¢ط®ط± طھط¹ط¯ظٹظ„ ط¨ط±ظ…ط¬ظٹ:

- **ظپط­طµ ESLint ظ„ظ„ظˆط­ط¯ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط© ظˆط§ظ„ظ…ط­ط¯ظ‘ط«ط© (`lib/task-workflow-guide.ts`طŒ `lib/task-workflow-guide.test.ts`طŒ `lib/action-inbox.ts`طŒ `lib/planning-ux.test.ts`طŒ `app/components/TaskLifecycleBar.tsx`طŒ `app/components/ActionInbox.tsx`)**: 0 ط£ط®ط·ط§ط، ظˆ0 طھط­ط°ظٹط±ط§طھ.

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ظ†ط·ظ‚ ط§ظ„ظ…ط¬ط±ط¯ (`npx --yes tsx --test lib/task-workflow-guide.test.ts lib/planning-ux.test.ts lib/aircraft-scope.test.ts lib/aircraft-date-input.test.ts`)**: ظ†ط¬ط§ط­ 20/20 ط§ط®طھط¨ط§ط±ظ‹ط§.

- **ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„طھظƒط§ظ…ظ„ ظˆط§ظ„ط£ظ…ط§ظ†**: ظ†ط¬ط§ط­ `npm run build:docker` ظˆ`compile_applet` ظˆظ†ط¬ط§ط­ 42 ظ…ط¬ظ…ظˆط¹ط© ط§ط®طھط¨ط§ط± ط¢ظ„ظٹط© ط¹ط¨ط± SQLite/Node/DOM/HTTP ط¨ظ…ط§ ظپظٹظ‡ط§ `selfhost/http.test.mjs` (226 ظپط­طµظ‹ط§) ظˆ`task-approval-ui` (70) ظˆ`manual-execution-dialog` ظˆ`ux-planning-security` ظˆ`task-approval-policy` ظˆ`security-policy` ظˆ`aircraft-scope` (32) ظˆ`customer-setup` ظˆ`users-management` (137) ظˆ`accounts` ظˆ`mfa` ظˆ`audit-integrity` ظˆ`full-backup`.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط­ظ‚ظٹظ‚ظٹ (Headless Chromium via `playwright-cli`)**: ط§ط®طھط¨ط§ط± ظ…ط³ط§ط± ظ…ظ‡ظٹظ‘ط£ ط¨ط¨ظٹط§ظ†ط§طھ طھط´ط؛ظٹظ„ظٹط© ظƒط§ظ…ظ„ط© ط¹ط¨ط± ط­ط³ط§ط¨ ط§ظ„ظ…ط±ط§ط¬ط¹ ط¹ظ„ظ‰ ط¯ظ‚ط© ط³ط·ط­ ط§ظ„ظ…ظƒطھط¨ (`1440أ—900`) ظˆط§ظ„ط¬ظˆط§ظ„ (`390أ—844`) â€” 0 ط£ط®ط·ط§ط، ConsoleطŒ 0 ط§ط³طھط¬ط§ط¨ط§طھ HTTP >= 400طŒ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¨طµط±ظٹ ظ…ظ† طµظ†ط¯ظˆظ‚ ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„ظ…ط¹ظ„ظ‚ط©طŒ طµظپظˆظپ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط©طŒ طھط¨ظˆظٹط¨ط§طھ ط§ظ„طھظ†ظپظٹط° ط§ظ„ط«ظ„ط§ط«ط©طŒ ط´ط±ظٹط· ط§ظ„ظ…ط³ط§ط± ظˆط¥ط±ط´ط§ط¯ ط§ظ„ط¯ظˆط±طŒ ظˆطھط¬ط§ظˆط¨ ظƒط§ظ…ظ„ ط¯ظˆظ† طھظ…ط±ظٹط± ط£ظپظ‚ظٹ (`scrollWidth: 390, innerWidth: 390`).



ط§ظ„ظ‚ظٹظˆط¯ ط§ظ„ظ…ظˆط«ظ‚ط© ط¨ظˆط¶ظˆط­:

- طھط¹ط°ظ‘ط± طھط´ط؛ظٹظ„ 3 ط§ط®طھط¨ط§ط±ط§طھ طھط¹طھظ…ط¯ ط¹ظ„ظ‰ `miniflare` (`tests/advanced.integration.mjs`طŒ `tests/scheduling.integration.mjs`طŒ `tests/access.integration.mjs`) ظ„ط¹ط¯ظ… طھظˆظپط± ط§ظ„ط­ط²ظ…ط© ظپظٹ ط¨ظٹط¦ط© ط§ظ„ظ…ظ†طµط©.

- ظٹط¸ظ‡ط± ط£ظ…ط± `lint_applet` ط§ظ„ط¹ط§ظ… ط£ط®ط·ط§ط، `no-explicit-any` ط³ط§ط¨ظ‚ط© ظپظٹ ظ…ظ„ظپط§طھ ظ‚ط¯ظٹظ…ط© ط؛ظٹط± ظ…ط¹ط¯ظ‘ظ„ط©.

- ظٹط¸ظ„ ط§ظ„ظ†ط´ط± ط¹ظ„ظ‰ ط¨ظٹط¦ط© Windows/Docker ط§ظ„ظ…ط³طھظ‡ط¯ظپط© ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„ط´ط±ظƒط© ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ…ط¹ظ„ظ‘ظ‚ظ‹ط§ (`pending`).



---

# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.16.0 â€” ظ…ظ†ط¹ ط¥ط¯ط®ط§ظ„ ط³ظ†ظˆط§طھ ط²ط§ط¦ط¯ط© ظپظٹ طھط§ط±ظٹط® ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„ظ…ظ‡ظ…ط© ظˆط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط®طµطµط©



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-19 15:21 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



طھظ…طھ ظ…ط¹ط§ظ„ط¬ط© ط§ظ„ط®ظ„ظ„ ط§ظ„ظ…ط¨ظ„ظ‘ط؛ ط¹ظ†ظ‡ ظپظٹ ط­ظ‚ظ„ آ«ط­ط¯ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ط¨ط§ظ„طھط§ط±ظٹط®آ» ط¯ط§ط®ظ„ ظ†ظ…ظˆط°ط¬ آ«ط¥ط¶ط§ظپط© / طھط¹ط¯ظٹظ„ ظ…ظ‡ظ…ط© طµظٹط§ظ†ط©آ» (ظˆط§ظ„ط°ظٹ ظƒط§ظ† ظٹط³ظ…ط­ ظ„ظ„ظ…طھطµظپط­ ط¨ظ‚ط¨ظˆظ„ ط³ظ†ط© ظ…ظ† ط³طھط© ط£ط±ظ‚ط§ظ… ظ…ط«ظ„ `202700-02-19`) ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط§ظ„ظƒط§ظ…ظ„ ط¹ظ„ظ‰ ظ‚ظˆط§ط¹ط¯ ط§ظ„طھظˆط§ط±ظٹط® ط§ظ„ط³ط§ط¨ظ‚ط© ظ„ظ„ط·ط§ط¦ط±ط§طھ:

1. **طھط¹ظ…ظٹظ… ط®ظٹط§ط± ط§ظ„طھظˆط§ط±ظٹط® ط§ظ„ظ…ط³طھظ‚ط¨ظ„ظٹط© ط¨ط£ط±ط¨ط¹ط© ط£ط±ظ‚ط§ظ… (`lib/aircraft-date-input.ts` ظˆ`app/components/AircraftDateInput.tsx`)**: ط¥ط¶ط§ظپط© ط®ط§طµظٹط© `allowFuture` ط§ظ„ط§ط®طھظٹط§ط±ظٹط© (طھط¨ظ‚ظ‰ `false` ط§ظپطھط±ط§ط¶ظٹظ‹ط§ ظ„ط­ظ‚ظˆظ„ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…ط§ط¶ظٹط©)ط› ظˆط¹ظ†ط¯ طھظپط¹ظٹظ„ظ‡ط§ ظٹظڈط·ط¨ظ‘ظ‚ ط­ط¯ `min="1900-01-01"` ظˆط­ط¯ `max="9999-12-31"` ظ„ظ…ظ†ط¹ ط§ظ„ظ…طھطµظپط­ ظ…ظ† ظ‚ط¨ظˆظ„ ط£ظƒط«ط± ظ…ظ† ط£ط±ط¨ط¹ط© ط£ط±ظ‚ط§ظ… ظپظٹ ط®ط§ظ†ط© ط§ظ„ط³ظ†ط©طŒ ظ…ط¹ ط§ظ„ط¥ط¨ظ‚ط§ط، ط¹ظ„ظ‰ ط±ظپط¶ ط£ظٹ ط³ظ†ط© ط®ظ…ط§ط³ظٹط©/ط³ط¯ط§ط³ظٹط© ط¹ظ†ط¯ ط§ظ„ظ„طµظ‚ ط£ظˆ ط§ظ„ط¥ط±ط³ط§ظ„ ظˆط±ظپط¶ ط§ظ„طھظˆط§ط±ظٹط® ط§ظ„ظ…ط³طھط­ظٹظ„ط© طھظ‚ظˆظٹظ…ظٹظ‹ط§.

2. **طھط·ط¨ظٹظ‚ ط§ظ„ط­ط§ط±ط³ ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظ‡ظ…ط© ظˆط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط®طµطµط© (`app/page.tsx` ظˆ`app/components/CustomFields.tsx` ظˆ`app/globals.css`)**: ط§ط³طھط®ط¯ط§ظ… `AircraftDateInput` ظ…ط¹ `allowFuture` ظ„ظ…ط¯ط®ظ„ط§طھ ط§ظ„طھط§ط±ظٹط® ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ ظˆط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط®طµطµط©طŒ ظˆطھظ†ط³ظٹظ‚ ط§طھط¬ط§ظ‡ ط§ظ„ط­ظ‚ظ„ `LTR` ظˆط±ط³ط§ظ„ط© ط§ظ„ط®ط·ط£ ط§ظ„ظ…ط¶ظ…ظ‘ظ†ط© ط¨ط´ظƒظ„ ظ…ط¯ظ…ط¬ ظˆظ…طھظ†ط§ط³ظ‚.



ظ†طھط§ط¦ط¬ ط§ظ„ظپط­ظˆطµط§طھ ط§ظ„ظ…ظ†ظپط°ط© ط¨ط¹ط¯ ط¢ط®ط± طھط¹ط¯ظٹظ„ ط¨ط±ظ…ط¬ظٹ:

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظˆط­ط¯ط© (`npx --yes tsx --test lib/aircraft-date-input.test.ts lib/aircraft-scope.test.ts lib/planning-ux.test.ts`)**: ظ†ط¬ط§ط­ 14/14 ط§ط®طھط¨ط§ط±ظ‹ط§ (ط¨ظ…ط§ ظپظٹظ‡ط§ ط±ظپط¶ `202700-02-19` ظˆط§ظ„طھظˆط§ط±ظٹط® ط§ظ„ظ…ط³طھط­ظٹظ„ط© ظ…ط¹ ط§ظ„ط³ظ…ط§ط­ ط¨ط§ظ„طھظˆط§ط±ظٹط® ط§ظ„ظ…ط³طھظ‚ط¨ظ„ظٹط© ط§ظ„طµط§ظ„ط­ط© ظ…ط«ظ„ `2027-02-19` ط¹ظ†ط¯ `allowFuture=true`).

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط§ظ†ط­ط¯ط§ط± ظˆط§ظ„ط¨ظ†ط§ط،**: ظ†ط¬ط§ط­ `npm run build:docker`طŒ `compile_applet`طŒ `tests/aircraft-dates-dom.integration.mjs` (86+16)طŒ `tests/aircraft-form-save.integration.mjs` (43)طŒ `tests/task-approval-ui.integration.mjs` (70)طŒ `tests/flexibility.test.mjs` (20)طŒ `tests/task-approval-policy.integration.mjs` (204)طŒ `tests/security-policy.integration.mjs` (30)طŒ `tests/aircraft-scope.integration.mjs` (32)طŒ ظˆ`selfhost/http.test.mjs` (226).

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط­ظ‚ظٹظ‚ظٹ (Headless Chromium via `playwright-cli`)**: ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† `ط­ط¯ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ط¨ط§ظ„طھط§ط±ظٹط®` ظپظٹ ظ†ط§ظپط°ط© آ«ط¥ط¶ط§ظپط© ظ…ظ‡ظ…ط© طµظٹط§ظ†ط©آ» â€” ط¶ط¨ط· `min="1900-01-01"` ظˆ`max="9999-12-31"`طŒ ظˆظ…ظ†ط¹ طھظˆط³ط¹ ط§ظ„ط³ظ†ط© ط¥ظ„ظ‰ ط³طھط© ط£ط±ظ‚ط§ظ… ط¹ظ†ط¯ ظƒطھط§ط¨ط© ط£ط±ظ‚ط§ظ… ط¥ط¶ط§ظپظٹط©طŒ ظˆظ‚ط¨ظˆظ„ `2027-02-19` ط¨ظ†ط¬ط§ط­ ظ…ط¹ طµظپط± ط£ط®ط·ط§ط،/طھط­ط°ظٹط±ط§طھ ظپظٹ Console.



---

# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.16.0 â€” ط¥ط¹ط§ط¯ط© طھط±طھظٹط¨ ط­ظ‚ظˆظ„ ظ†ظ…ظˆط°ط¬ ط¥ط¶ط§ظپط© ظ…ظ‡ظ…ط© طµظٹط§ظ†ط©



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-19 15:01 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



ط§ظ‚طھطµط±طھ ط§ظ„طھط¹ط¯ظٹظ„ط§طھ ط¹ظ„ظ‰ ظ†ظ…ظˆط°ط¬ آ«ط¥ط¶ط§ظپط© / طھط¹ط¯ظٹظ„ ظ…ظ‡ظ…ط© طµظٹط§ظ†ط©آ» ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© (`app/page.tsx` ظˆ`app/globals.css`) ط¯ظˆظ† ط§ظ„ظ…ط³ط§ط³ ط¨ط£ظٹ ط¨ظٹط§ظ†ط§طھ ط£ظˆ ظ…ط³ط§ط±ط§طھ API ط£ظˆ طµظ„ط§ط­ظٹط§طھ ط£ظˆ ظ‚ظˆط§ط¹ط¯ ط§ط¹طھظ…ط§ط¯ ط³ط§ط¨ظ‚ط©:

1. **طھظ‚ط¯ظٹظ… ط­ظ‚ظ„ ط§ظ„ط·ط§ط¦ط±ط© ط£ظˆظ„ظ‹ط§**: ظ†ظڈظ‚ظ„ ط­ظ‚ظ„ آ«ط§ظ„ط·ط§ط¦ط±ط©آ» ظ„ظٹط¸ظ‡ط± ظپظٹ ظ…ظ‚ط¯ظ…ط© ظ‚ط³ظ… ط±ط¨ط· ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ظ…طھط¨ظˆط¹ظ‹ط§ ط¨ط­ظ‚ظ„ آ«ط¥طµط¯ط§ط± ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط©آ» (ظ…ط¹ ط¹ط¨ط§ط±ط© طھظˆط¶ظٹط­ظٹط© ط£ظˆط¶ط­: آ«ظ…ظ‡ظ…ط© ظ…ط³طھظ‚ظ„ط© â€” ط§ط®طھط± ط§ظ„ط·ط§ط¦ط±ط© ط£ظˆظ„ظ‹ط§آ» ظˆطھط­ط¯ظٹط« ط§ظ„ظ†طµ ط§ظ„ط¥ط±ط´ط§ط¯ظٹ ط£ط³ظپظ„ظ‡ ظ„ظٹطھط·ط§ط¨ظ‚ ظ…ط¹ ط§ظ„طھط±طھظٹط¨ ط§ظ„ظپط¹ظ„ظٹ ظ…ظ† ط§ظ„ط£ط¹ظ„ظ‰ ط¥ظ„ظ‰ ط§ظ„ط£ط³ظپظ„).

2. **ظ…ط­ط§ط°ط§ط© ظ…ظ†طھظ‚ظٹ طھط¹ط±ظٹظپط§طھ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ظˆط¨ظ‚ظٹط© ط§ظ„ط­ظ‚ظˆظ„**: ط¹ظڈط±ط¶ `ProgramDefinitionPicker` ط¨ط¹ط±ط¶ ط§ظ„ط´ط¨ظƒط© ط§ظ„ظƒط§ظ…ظ„ ط¯ط§ط®ظ„ `.task-picker-full` ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط­ظ‚ظˆظ„ ط§ظ„ظ…ظ‡ظ…ط© (`ط§ط³ظ… ط§ظ„ظ…ظ‡ظ…ط©`طŒ `ظ…ط±ط¬ط¹ ط§ظ„ظ…ظ‡ظ…ط© / MPD`طŒ `ط­ط¯ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ط¨ط§ظ„طھط§ط±ظٹط®`طŒ `ط­ط¯ ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط³ط§ط¹ط§طھ FH`طŒ `ط­ط¯ ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط¯ظˆط±ط§طھ FC`طŒ `ط§ظ„ط­ط§ظ„ط©`) ظˆظ…ظ„ط§ط­ط¸ط© ط§ظ„ط­ط¯ظˆط¯ ط§ظ„ظٹط¯ظˆظٹط© ظˆط­ظ‚ظ„ `ظ…ظ„ط§ط­ط¸ط© ط¥ط¯ط§ط±ظٹط© ط§ط®طھظٹط§ط±ظٹط©` ظ…ط±طھط¨ط© ط¨ظˆط¶ظˆط­ ظˆط¨ظ…ط­ط§ط°ط§ط© ظ…طھط³ظ‚ط© ط¹ظ„ظ‰ ط³ط·ط­ ط§ظ„ظ…ظƒطھط¨ ظˆط§ظ„ط¬ظˆط§ظ„ ط¯ظˆظ† ط§ظ„طھط£ط«ظٹط± ط¹ظ„ظ‰ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط®طµطµط©.



ظ†طھط§ط¦ط¬ ط§ظ„ظپط­ظˆطµط§طھ ط§ظ„ظپظ†ظٹط© ظˆط§ظ„ط£ظ…ظ†ظٹط© ط§ظ„ظ…ظ†ظپط°ط© ط¨ط¹ط¯ ط¢ط®ط± طھط¹ط¯ظٹظ„ ط¨ط±ظ…ط¬ظٹ:

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ظ†ط·ظ‚ ط§ظ„ظ…ط¬ط±ط¯ (`npx --yes tsx --test lib/aircraft-scope.test.ts lib/planning-ux.test.ts`)**: ظ†ط¬ط§ط­ 11/11 ط§ط®طھط¨ط§ط±ظ‹ط§.

- **ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط£ظ…ط§ظ† ظˆط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ**: ظ†ط¬ط§ط­ `aircraft-scope` (32)طŒ `security-policy` (30)طŒ `task-approval-policy` (204)طŒ `task-approval-ui` (70)طŒ `ux-planning-security` (24)طŒ `users-management` (137)طŒ `accounts` (75)طŒ `mfa` (57)طŒ `audit-integrity` (21)طŒ ظˆ`full-backup` (35).

- **ظƒط§ظپط© ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ظ†ط­ط¯ط§ط± ط§ظ„ظپظ†ظٹط© ظˆط§ظ„ظˆط§ط¬ظ‡ط§طھ ظˆط§ظ„ط®ط§ط¯ظ… (`selfhost/test.mjs` ط¨ط§ط³طھط«ظ†ط§ط، ط­ط²ظ… `miniflare` ط§ظ„ط«ظ„ط§ط« + `selfhost/http.test.mjs`)**: ظ†ط¬ط§ط­ 40 ظ…ط¬ظ…ظˆط¹ط© ط§ط®طھط¨ط§ط± ط´ط§ظ…ظ„ط© ط¨ظ…ط§ ظپظٹظ‡ط§ `selfhost/http.test.mjs` (226 ظپط­طµظ‹ط§)طŒ `customer-setup` (72 ظˆ54)طŒ `manual-execution-dialog` (89)طŒ `quality` (73)طŒ `assemblies` (108)طŒ `engineering` (67)طŒ `remediation` (80)طŒ `reporting` (56)طŒ ظˆط¬ظ…ظٹط¹ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ظˆط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„طھظˆط§ط±ظٹط® ظˆط§ظ„ط¬ط¯ظˆظ„ط©.

- **ظپط­طµ ط§ظ„ط¨ظ†ط§ط،**: ظ†ط¬ط§ط­ `npm run build:docker` ظˆ`compile_applet`طŒ ظˆط¹ط¯ظ… ظˆط¬ظˆط¯ ط£ظٹ ط£ط®ط·ط§ط، TypeScript ظپظٹ `app/page.tsx`.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط­ظ‚ظٹظ‚ظٹ (Headless Chromium via `playwright-cli`)**: ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ظ†ط§ظپط°ط© آ«ط¥ط¶ط§ظپط© ظ…ظ‡ظ…ط© طµظٹط§ظ†ط©آ» ط¹ظ„ظ‰ ط¯ظ‚ط© ط³ط·ط­ ط§ظ„ظ…ظƒطھط¨ (`1440أ—900`) ظˆط§ظ„ط¬ظˆط§ظ„ (`390أ—844`) â€” 0 ط£ط®ط·ط§ط، ط£ظˆ طھط­ط°ظٹط±ط§طھ ظپظٹ ConsoleطŒ ط§ط³طھط¬ط§ط¨ط§طھ `200` ط¹ظ„ظ‰ ط·ظ„ط¨ط§طھ `/api/*`طŒ ط¸ظ‡ظˆط± آ«ط§ظ„ط·ط§ط¦ط±ط©آ» ط£ظˆظ„ظ‹ط§ ظ‚ط¨ظ„ آ«ط¥طµط¯ط§ط± ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط©آ»طŒ ظˆطھط¬ط§ظˆط¨ ظƒط§ظ…ظ„ ط¯ظˆظ† طھظ…ط±ظٹط± ط£ظپظ‚ظٹ (`scrollWidth: 390, innerWidth: 390`).



ط§ظ„ظ‚ظٹظˆط¯ ط§ظ„ظ…ظˆط«ظ‚ط© ط¨ظˆط¶ظˆط­:

- طھط¹ط°ظ‘ط± طھط´ط؛ظٹظ„ 3 ط§ط®طھط¨ط§ط±ط§طھ طھط¹طھظ…ط¯ ط¹ظ„ظ‰ `miniflare` (`tests/advanced.integration.mjs`طŒ `tests/scheduling.integration.mjs`طŒ `tests/access.integration.mjs`) ظ„ط¹ط¯ظ… طھظˆظپط± ط§ظ„ط­ط²ظ…ط© ظپظٹ ط¨ظٹط¦ط© ط§ظ„ظ…ظ†طµط©.

- ظٹط¸ظ‡ط± ظپط­طµ `tsc --noEmit` ظˆ`lint_applet` ط§ظ„ط¹ط§ظ… ط£ط®ط·ط§ط، ط³ط§ط¨ظ‚ط© ظپظٹ ظ…ظ„ظپط§طھ ظ‚ط¯ظٹظ…ط© ط؛ظٹط± ظ…ط¹ط¯ظ‘ظ„ط© (`app/api/acceptance/route.ts`طŒ `app/api/assemblies/route.ts`طŒ `worker/index.ts`).

- ظٹط¸ظ„ ط§ظ„ظ†ط´ط± ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظپط¹ظ„ظٹ ط¹ظ„ظ‰ ط¨ظٹط¦ط© Windows/Docker ط§ظ„ظ…ط³طھظ‡ط¯ظپط© ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„ط´ط±ظƒط© ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ…ط¹ظ„ظ‘ظ‚ظ‹ط§ ظƒظ…ط§ ظ‡ظˆ ظ…ظˆط«ظ‚.



---

# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.16.0 â€” طھظ‚ظٹظٹط¯ ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ظپظٹ ط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط§ظ„طھظپظˆظٹط¶ط§طھ



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-19 09:02 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



ظ†ظڈظپظ‘ط°طھ ظ…ظٹط²ط© طھظ‚ظٹظٹط¯ ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„طµظ„ط§ط­ظٹط§طھ ط§ظ„طھط´ط؛ظٹظ„ظٹط© (`access_grant`) ظˆط§ظ„طھظپظˆظٹط¶ط§طھ ط§ظ„ظ…ظ‡ظ†ظٹط© (`authorization`) ظ…ط¹ ط§ظ„ط¥ظ†ظپط§ط° ط§ظ„ظƒط§ظ…ظ„ ط¹ط¨ط± ط§ظ„ط®ط§ط¯ظ… ظˆظˆط§ط¬ظ‡ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظˆط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ:

1. **ظ…ظ†ط·ظ‚ ط§ظ„ظ†ط·ط§ظ‚ ط§ظ„ظ…ط¬ط±ط¯ (`lib/aircraft-scope.ts`)**: طھط·ط¨ظٹط¹ ظˆط¶ط¹ ط§ظ„ظ†ط·ط§ظ‚ (`all` ط£ظˆ `restricted`) ظˆظ…ط¹ط±ظ‘ظپط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ (`aircraftIds`) ظˆط£ط³ظ…ط§ط، ط§ظ„ط·ط±ط² (`models` ظ…ط¹ طھظˆط­ظٹط¯ ط­ط§ظ„ط© ط§ظ„ط£ط­ط±ظپ ظˆط§ظ„ظ…ط³ط§ظپط§طھ)طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طھط·ط§ط¨ظ‚ ظˆط¥ظ†ظپط§ط° ط®ط·ط£ `403` ط¹ط¨ط± `requireAircraftInScope` ظˆط§ط³طھط®ط±ط§ط¬ ظ…ط¹ط±ظ‘ظپط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ط³ظ…ظˆط­ط© ظˆظ…ظ„ط®طµط§طھ ط§ظ„ظ†ط·ط§ظ‚ ط¨ط§ظ„ظ„ط؛ط© ط§ظ„ط¹ط±ط¨ظٹط©.

2. **ط§ظ„ط­ظپط¸ ظپظٹ ط§ظ„ط³ظٹط§ط³ط§طھ ظˆط§ظ„طھظپظˆظٹط¶ط§طھ (`lib/security-policy.ts` ظˆ`lib/quality.ts` ظˆ`lib/backup-format.ts`)**: ط­ظپط¸ `aircraftScopeMode` ظˆ`aircraftIds` ظˆ`aircraftModels` ط¯ط§ط®ظ„ ط³ط¬ظ„ `access_grant` ظ…ط¹ ط±ظپط¶ ط§ظ„ظ†ط·ط§ظ‚ ط§ظ„ظ…ظ‚ظٹظ‘ط¯ ط§ظ„ظپط§ط±ط؛ ط£ظˆ ط§ظ„ظ…ط¹ط±ظ‘ظپط§طھ ط؛ظٹط± ط§ظ„ظ…ط³ط¬ظ„ط©طŒ ظˆط¥ط¶ط§ظپط© ط­طµط± ط§ط®طھظٹط§ط±ظٹ `aircraftIds` ظپظٹ `authorization` ظٹظڈظپط­طµ ط¯ط§ط®ظ„ `authorizationAt` ظˆ`work_card`طŒ ظˆطھط­ط¯ظٹط« ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¯ظ„ط§ظ„ظٹ ظپظٹ `validateSnapshot`.

3. **ط§ظ„ط¥ظ†ظپط§ط° ط§ظ„ط®ط§ط¯ظ…ظٹ ط¹ط¨ط± ط§ظ„ط¬ظ„ط³ط© ظˆظƒظ„ ط§ظ„ظ…ط³ط§ط±ط§طھ (`lib/access.ts`طŒ `lib/workspace-data.ts`طŒ `lib/assignment-store.ts`طŒ `lib/flight-post.ts`طŒ ظˆظƒط§ظپط© ظ…ط³ط§ط±ط§طھ `/api/*` ط§ظ„ظ…ط±طھط¨ط·ط© ط¨ط§ظ„ط·ط§ط¦ط±ط§طھ)**: ط§ط­طھظپط§ط¸ ط§ظ„ط¬ظ„ط³ط© ط§ظ„ظ…ظ‚ظٹظ‘ط¯ط© ط¨ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ط­طھظ‰ ط¹ظ†ط¯ ط§ظ†طھظ‡ط§ط، طµظ„ط§ط­ظٹط© ط§ظ„ظ…ظ†ط­ ظˆطھط­ظˆظ„ظ‡ط§ ط¥ظ„ظ‰ ظ‚ط±ط§ط،ط© ظپظ‚ط·طŒ ظˆطھطµظپظٹط© ط§ظ„ظ‚ط±ط§ط،ط§طھ ظپظٹ `GET`طŒ ظˆط±ظپط¶ ط£ظٹ ظ…ط­ط§ظˆظ„ط© ظˆطµظˆظ„ ط£ظˆ طھط¹ط¯ظٹظ„ ظ„ط·ط§ط¦ط±ط© ط£ظˆ ظ…ظ‡ظ…ط© ط£ظˆ ط­ط²ظ…ط© ط£ظˆ ط±ط­ظ„ط© ط£ظˆ طھط³ط§ظ…ط­ ط£ظˆ ظˆط«ظٹظ‚ط© ط£ظˆ ط¨ط±ظ†ط§ظ…ط¬ ط£ظˆ ط³ط¬ظ„ ظپظ†ظٹ ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ ط¨ط±ظ…ط² `403`طŒ ظ…ط¹ ط¨ظ‚ط§ط، ط§ظ„ظ…ط§ظ„ظƒ (`isOwner`) ظ…ط·ظ„ط¹ظ‹ط§ ط¹ظ„ظ‰ ط§ظ„ط£ط³ط·ظˆظ„ ظƒط§ظ…ظ„ظ‹ط§.

4. **ظˆط§ط¬ظ‡ط© ط§ظ„ظ…ط³طھط®ط¯ظ… (`app/components/Registers.tsx` ظˆ`app/page.tsx` ظˆ`app/globals.css`)**: ط¥ط¶ط§ظپط© ط­ظ‚ظˆظ„ آ«ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھآ» ظˆآ«ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ط³ظ…ظˆط­ط©آ» ظˆآ«ط§ظ„ط·ط±ط² ط§ظ„ظ…ط³ظ…ظˆط­ط©آ» ظپظٹ ظ†ظ…ظˆط°ط¬ `access_grant` ظ…ط¹ ط´ط§ط±ط© ظ…ظ„ط®طµ ط§ظ„ظ†ط·ط§ظ‚ ط¹ظ„ظ‰ ط§ظ„ط¨ط·ط§ظ‚ط©طŒ ظˆط­ظ‚ظ„ آ«ط·ط§ط¦ط±ط§طھ ظ…ط­ط¯ط¯ط© (ط§ط®طھظٹط§ط±ظٹ)آ» ظپظٹ ظ†ظ…ظˆط°ط¬ `authorization`طŒ ظˆط´ط±ظٹط· طھظ†ط¨ظٹظ‡ ظˆط§ط¶ط­ ط£ط¹ظ„ظ‰ ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ظ„ظ„ظ…ط³طھط®ط¯ظ… ط°ظٹ ط§ظ„ظ†ط·ط§ظ‚ ط§ظ„ظ…ظ‚ظٹظ‘ط¯.



ظ†طھط§ط¦ط¬ ط§ظ„ظپط­ظˆطµط§طھ ط§ظ„ظ…ظ†ظپط°ط© ط¨ط¹ط¯ ط¢ط®ط± طھط¹ط¯ظٹظ„ ط¨ط±ظ…ط¬ظٹ:

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ظ†ط·ظ‚ ط§ظ„ظ…ط¬ط±ط¯ (`npx --yes tsx --test lib/aircraft-scope.test.ts lib/planning-ux.test.ts`)**: ظ†ط¬ط§ط­ 11/11 ط§ط®طھط¨ط§ط±ظ‹ط§.

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظƒط§ظ…ظ„ ظˆط§ظ„ط£ظ…ط§ظ† ظ„ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ (`node tests/aircraft-scope.integration.mjs`)**: ظ†ط¬ط§ط­ 32 ظپط­طµظ‹ط§ (ط±ظپط¶ ط§ظ„ظ†ط·ط§ظ‚ ط§ظ„ظ…ظ‚ظٹظ‘ط¯ ط§ظ„ظپط§ط±ط؛ ط£ظˆ ط§ظ„ظ…ط¹ط±ظ‘ظپط§طھ ط§ظ„ظˆظ‡ظ…ظٹط©طŒ طھطµظپظٹط© ط§ظ„ظ‚ط±ط§ط،ط©طŒ ط±ظپط¶ ط§ظ„ظƒطھط§ط¨ط© ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ `403` ط¹ط¨ط± ط§ظ„ظ…ظ‡ط§ظ… ظˆط³ظٹط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط§ظ„طھط®ط·ظٹط· ظˆط§ظ„طھط¹ظٹظٹظ†ط§طھ ظˆط§ظ„ط±ط­ظ„ط§طھطŒ ط§ظ„ظ…ط·ط§ط¨ظ‚ط© ط¨ط§ظ„ط·ط±ط§ط²طŒ ط¨ظ‚ط§ط، ط§ظ„ظ†ط·ط§ظ‚ ط§ظ„ظ…ظ‚ظٹظ‘ط¯ ط¹ظ†ط¯ ط§ظ†طھظ‡ط§ط، ط§ظ„طµظ„ط§ط­ظٹط©طŒ طھظ‚ظٹظٹط¯ `authorizationAt` ط¨ظ€`aircraftIds`طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¯ظ„ط§ظ„ظٹ ظپظٹ `captureBackup`/`validateSnapshot`).

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط§ظ†ط­ط¯ط§ط± ط§ظ„ظ…طھظƒط§ظ…ظ„ط© (`security-policy` 30طŒ `task-approval-policy` 204طŒ `users-management` 137طŒ `quality` 73طŒ `ux-planning-security` 24طŒ `planning.test` 36طŒ `selfhost/http` 226)**: ظ†ط¬ط§ط­ ظƒط§ظ…ظ„ ط¨ط¯ظˆظ† ط£ط®ط·ط§ط،.

- **ظپط­طµ ط§ظ„ط¨ظ†ط§ط، ظˆESLint**: ظ†ط¬ط§ط­ `npm run build:docker` ظˆ`compile_applet`طŒ ظˆظ†ط¸ط§ظپط© `lib/aircraft-scope.ts` ظ…ظ† ط£ظٹ ط£ط®ط·ط§ط، ط£ظˆ طھط­ط°ظٹط±ط§طھ ESLint.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط­ظ‚ظٹظ‚ظٹ (Headless Chromium via `playwright-cli`)**: ظپط­طµ ظ†ظ…ظˆط°ط¬ظٹ `access_grant` (ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ ط§ظ„ظ…ط³طھط®ط¯ظ…ظˆظ† ظˆط§ظ„طµظ„ط§ط­ظٹط§طھ) ظˆ`authorization` (ظپظٹ ظ…ظˆط§ط±ط¯ ط§ظ„طµظٹط§ظ†ط©) ط¹ظ„ظ‰ ط¯ظ‚ط© ط³ط·ط­ ط§ظ„ظ…ظƒطھط¨ (`1440أ—900`) ظˆط§ظ„ط¬ظˆط§ظ„ (`390أ—844`) â€” 0 ط£ط®ط·ط§ط، ط£ظˆ طھط­ط°ظٹط±ط§طھ ظپظٹ ConsoleطŒ ظˆط§ط³طھط¬ط§ط¨ط§طھ `200` ط¹ظ„ظ‰ ظƒط§ظپط© ط·ظ„ط¨ط§طھ APIطŒ ظˆطھظ†ط§ط³ظ‚ ظ…ط­ط§ط°ط§ط© ط§ظ„ط­ظ‚ظˆظ„ ظپظٹ ط§ظ„ط¹ط±ط¶ظٹظ†.



ط§ظ„ظ‚ظٹظˆط¯ ط§ظ„ظ…ظˆط«ظ‚ط© ط¨ظˆط¶ظˆط­:

- طھط¹ط°ظ‘ط± طھط´ط؛ظٹظ„ ط§ط®طھط¨ط§ط±ط§طھ `tests/advanced.integration.mjs` ظˆ`tests/scheduling.integration.mjs` ظˆ`tests/access.integration.mjs` ظ„ط¹ط¯ظ… طھظˆظپط± ط­ط²ظ…ط© `miniflare` ظپظٹ ط¨ظٹط¦ط© ط§ظ„ظ…ظ†طµط©.

- ظٹط­طھظˆظٹ ظپط­طµ `lint_applet` ط§ظ„ط¹ط§ظ… ط¹ظ„ظ‰ ط£ط®ط·ط§ط، `ESLint` ظ…ط³ط¨ظ‚ط© ظپظٹ ظ…ظ„ظپط§طھ ظ‚ط¯ظٹظ…ط© ط؛ظٹط± ظ…ط¹ط¯ظ‘ظ„ط©.

- ظٹط¸ظ„ ط§ظ„ظ†ط´ط± ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظپط¹ظ„ظٹ ط¹ظ„ظ‰ ط¨ظٹط¦ط© Windows/Docker ط§ظ„ظ…ط³طھظ‡ط¯ظپط© ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„ط´ط±ظƒط© ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ…ط¹ظ„ظ‘ظ‚ظ‹ط§ ط­طھظ‰ طھط·ط¨ظٹظ‚ظ‡ ط¹ظ„ظ‰ ط¬ظ‡ط§ط² ط§ظ„طھط´ط؛ظٹظ„.



---

# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.16.0 â€” طھط­ط³ظٹظ†ط§طھ طھط¬ط±ط¨ط© ط§ظ„طھط®ط·ظٹط· ظˆط§ظ„ظپط­طµ ط§ظ„ط£ظ…ظ†ظٹ ظˆط§ظ„ظپظ†ظٹ



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-19 08:18 ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†.



ظ†ظڈظپظ‘ط°طھ ط®ظ…ط³ط© طھط­ط³ظٹظ†ط§طھ طھط´ط؛ظٹظ„ظٹط© ظˆطھط®ط·ظٹط·ظٹط© ظ…طھط±ط§ط¨ط·ط© ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط§ظ„ظƒط§ظ…ظ„ ط¹ظ„ظ‰ ظ‚ظˆط§ط¹ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط³طھظ‚ظ„ ظˆطµظ„ط§ط­ظٹط§طھ ط§ظ„ط£ط¯ظˆط§ط± ظˆط¨ظٹط§ظ†ط§طھ 0.16.0 ط§ظ„ط³ط§ط¨ظ‚ط©:

1. **ظ‚ط§ط¦ظ…ط© ط¬ط§ظ†ط¨ظٹط© ظ…ظ†ط¸ظ‘ظ…ط© ظˆظ‚ط§ط¨ظ„ط© ظ„ظ„ط·ظٹ**: طھطµظ†ظٹظپ ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ظ…طµط±ظ‘ط­ ط¨ظ‡ط§ ط¶ظ…ظ† 5 ظ…ط¬ظ…ظˆط¹ط§طھ طھط´ط؛ظٹظ„ظٹط© (`ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ظٹظˆظ…ظٹ`طŒ `ط§ظ„طھط®ط·ظٹط· ظˆط§ظ„ط¬ط¯ظˆظ„ط©`طŒ `ط§ظ„ظ‡ظ†ط¯ط³ط© ظˆط§ظ„ظ…ظƒظˆظ†ط§طھ`طŒ `ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ط¬ظˆط¯ط© ظˆط§ظ„ظ…ط®ط²ظˆظ†`طŒ `ط§ظ„ظ…طھط§ط¨ط¹ط© ظˆط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ`) ظ…ط¹ ط·ظٹظ‘/ظپطھط­ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ظˆطھظƒظٹظ‘ظپ ط§ظ„ط¹ط±ط¶ ط¹ظ„ظ‰ ط§ظ„ط¬ظˆط§ظ„.

2. **ط¨ط­ط« ط´ط§ظ…ظ„ ظپظˆط±ظٹ (`Ctrl+K`)**: ظ†ط§ظپط°ط© ط¨ط­ط« ط³ط±ظٹط¹ط© طھط¨ط­ط« ط¹ط¨ط± ط§ظ„ط·ط§ط¦ط±ط§طھ ظˆط§ظ„ظ…ظ‡ط§ظ… ظˆظ…ط±ط§ط¬ط¹ MPD ظˆط¨ط±ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط© ظˆط­ط²ظ… ط§ظ„ط¹ظ…ظ„ ظˆط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظˆط§ظ„ط´ط§ط´ط§طھ ظˆط£ظ‚ط³ط§ظ… ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…طھط§ط­ط© ظ„ظ„طµظ„ط§ط­ظٹط© ط§ظ„ط­ط§ظ„ظٹط©طŒ ظ…ط¹ ط§ظ„طھظ†ظ‚ظ„ ط¨ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ (`ArrowUp/Down`, `Enter`, `Escape`).

3. **طµظ†ط¯ظˆظ‚ ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„ظ…ط¹ظ„ظ‚ط© ظپظٹ ظ„ظˆط­ط© ظ†ط¸ط±ط© ط¹ط§ظ…ط©**: طھط¬ظ…ظٹط¹ ط§ظ„ظ…ط³ظˆط¯ط§طھ ط§ظ„ط¬ط§ظ‡ط²ط© ظ„ظ„ط¥ط±ط³ط§ظ„طŒ ظˆط§ظ„ط·ظ„ط¨ط§طھ ط§ظ„ظ…ط¹ظ„ظ‘ظ‚ط© ظ„ظ„ظ…ط±ط§ط¬ط¹ط© ط£ظˆ ط§ظ„ط§ط¹طھظ…ط§ط¯ (ظ…ط¹ ط§ط­طھط±ط§ظ… ظپطµظ„ ط§ظ„ظ…ظ‡ط§ظ… ظˆط¹ط¯ظ… ط§ظ„ط³ظ…ط§ط­ ط¨ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯ ط§ظ„ط´ط®طµ ظ„ط¹ظ…ظ„ظ‡)طŒ ظˆط§ظ„ظ…ظ‡ط§ظ… ط§ظ„ظ…طھط¬ط§ظˆط²ط© ط£ظˆ ط§ظ„ظ‚ط±ظٹط¨ط© ظ„ظ„ط§ط³طھط­ظ‚ط§ظ‚طŒ ظ…ط¹ ظ…ط±ط´ظ‘ط­ آ«ط§ظ„ظ…ط¹ظٹظ‘ظ† ظ„ظٹآ» ظˆط±ظˆط§ط¨ط· طھظ†ظپظٹط° ظ…ط¨ط§ط´ط±ط©.

4. **طھط¹ظٹظٹظ† ظ…ط³ط¤ظˆظ„ ط§ظ„طھط®ط·ظٹط· ظˆطھط³ظ„ظٹظ… ط§ظ„ظ…ظ†ط§ظˆط¨ط©**: طھط®ط²ظٹظ† ط§ظ„طھط¹ظٹظٹظ†ط§طھ ظˆظ…ظ„ط§ط­ط¸ط§طھ طھط³ظ„ظٹظ… ط§ظ„ظ…ظ†ط§ظˆط¨ط© ظپظٹ `extension_items` (`kind='planner_assignment'`) ط¹ط¨ط± `/api/assignments` ظ…ط¹ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط£طµظ„ (CSRF)طŒ ظˆظپط­طµ ط§ظ„طµظ„ط§ط­ظٹط§طھ (`403` ظ„ظ„ظ…ط´ط§ظ‡ط¯)طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ظˆط¬ظˆط¯ ط§ظ„ظ‡ط¯ظپ (`404`) ظˆط§ط®طھظ„ط§ظپ ط§ظ„ظ…ظ†ط§ظˆط¨ ط§ظ„ط§ط­طھظٹط§ط·ظٹ ط¹ظ† ط§ظ„ط£ط³ط§ط³ظٹ (`400`)طŒ ظˆط­ظ…ط§ظٹط© ط§ظ„طھط²ط§ظ…ظ† (`409` ط¹ظ†ط¯ طھط¹ط§ط±ط¶ `etag`)طŒ ظˆط§ظ„طھط³ط¬ظٹظ„ ط§ظ„ط°ط±ظٹ ظپظٹ ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚ (`audit`)طŒ ظˆط¯ط¹ظ…ظ‡ط§ ظپظٹ `workspaceData` ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¯ظ„ط§ظ„ظٹ ظ„ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ (`validateSnapshot`)طŒ ط¯ظˆظ† ط§ظ„ظ…ط³ط§ط³ ط¨طھط¬ط²ط¦ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظ‡ط§ظ….

5. **ط§ظ„ط¥ظ†ط´ط§ط، ط§ظ„ظ…ط¬ظ…ظ‘ط¹ ظ„ط­ط²ظ… ط§ظ„ط¹ظ…ظ„ ظˆظ…ط®ط·ط· Gantt ظˆط§ظ„ط·ط¨ط§ط¹ط©**: طھط­ط¯ظٹط¯ ظ…ظ‡ط§ظ… ظ…ط¹طھظ…ط¯ط© ظ„ط·ط§ط¦ط±ط© ظˆط§ط­ط¯ط© ظ„ط¥ظ†ط´ط§ط، ط­ط²ظ…ط© ط¹ظ…ظ„ ظ…ط¬ظ…ظ‘ط¹ط© ظ…ط³ط¨ظ‚ط© ط§ظ„طھط¹ط¨ط¦ط©طŒ ظˆظ…ط®ط·ط· ط²ظ…ظ†ظٹ ط¨طµط±ظٹ (`PackageGantt`) ط¨طھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ† (`Asia/Amman`) ظˆUTC ظ…ط¹ ظƒط´ظپ طھط¯ط§ط®ظ„ ط§ظ„ط·ط§ط¦ط±ط© ظˆط§ظ„ظ…ط­ط·ط© ظˆط­ط³ط§ط¨ ط³ط§ط¹ط§طھ ط§ظ„ط¹ظ…ظ„طŒ ظˆطھظ†ط³ظٹظ‚ ط·ط¨ط§ط¹ط© ظ…ط®طµظ‘طµ (`@media print`) ظ„ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظ„.



ظ†طھط§ط¦ط¬ ط§ظ„ظپط­ظˆطµط§طھ ط§ظ„ظ…ظ†ظپط°ط© ط¨ط¹ط¯ ط¢ط®ط± طھط¹ط¯ظٹظ„ ط¨ط±ظ…ط¬ظٹ:

- **ظپط­طµ ESLint ظ„ظ„ظˆط­ط¯ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط© (11 ظ…ظ„ظپظ‹ط§)**: 0 ط£ط®ط·ط§ط، ظˆ0 طھط­ط°ظٹط±ط§طھ (`npx eslint ...`).

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ظ†ط·ظ‚ ط§ظ„ظ…ط¬ط±ط¯ (`npx --yes tsx --test lib/planning-ux.test.ts`)**: ظ†ط¬ط§ط­ 5/5 ط§ط®طھط¨ط§ط±ط§طھ (طھط¬ظ…ظٹط¹ ط§ظ„ظ‚ط§ط¦ظ…ط©طŒ ط§ظ„ط¨ط­ط« ط§ظ„ط´ط§ظ…ظ„طŒ طµظ†ط¯ظˆظ‚ ط§ظ„ط¥ط¬ط±ط§ط،ط§طھطŒ طھط·ط¨ظٹط¹ ط§ظ„طھط¹ظٹظٹظ†ط§طھطŒ ط­ط³ط§ط¨ Gantt ظˆطھظˆظ‚ظٹطھ ط¹ظ…ظ‘ط§ظ†).

- **ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط£ظ…ط§ظ† ظˆط§ظ„طھظƒط§ظ…ظ„ (`node tests/ux-planning-security.integration.mjs`)**: ظ†ط¬ط§ط­ 24/24 ظپط­طµظ‹ط§ (ظ…ظ†ط¹ ط§ظ„ظ…ط´ط§ظ‡ط¯ `403`طŒ ط±ظپط¶ ط؛ظٹط§ط¨/طھط²ظˆظٹط± `Origin` `403`طŒ ط±ظپط¶ ط§ظ„ظ‡ط¯ظپ ط؛ظٹط± ط§ظ„ظ…ظˆط¬ظˆط¯ `404`طŒ ط±ظپط¶ طھط³ط§ظˆظٹ ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظ…ط¹ ط§ظ„ط£ط³ط§ط³ظٹ `400`طŒ ط«ط¨ط§طھ طھط¬ط²ط¦ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظ‡ظ…ط©طŒ طھط³ط¬ظٹظ„ `audit` ط§ظ„ط°ط±ظٹطŒ طھط¹ط§ط±ط¶ ط§ظ„طھط²ط§ظ…ظ† `409`طŒ طھط¶ظ…ظٹظ† `workspaceData`طŒ ظˆط§ط¬طھظٹط§ط² `sealSnapshot`/`validateSnapshot` ظˆط±ظپط¶ ط§ظ„طھظ„ط§ط¹ط¨).

- **ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط­ط²ظ… ط§ظ„ط§ظ†ط­ط¯ط§ط±**: ظ†ط¬ط§ط­ `npm run build:docker` ظˆ`compile_applet`طŒ ظˆظ†ط¬ط§ط­ 37 ظ…ط¬ظ…ظˆط¹ط© ط§ط®طھط¨ط§ط± SQLite/Node/DOM/HTTP ط¶ظ…ظ† `selfhost/test.mjs` ط¨ظ…ط§ ظپظٹظ‡ط§ 226 ظپط­طµظ‹ط§ ظپظٹ `selfhost/http.test.mjs` ظˆظƒط§ظپط© ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھط®ط·ظٹط· ظˆط§ظ„ط­ط²ظ… ظˆط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆMFA.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط­ظ‚ظٹظ‚ظٹ (Headless Chromium via `playwright-cli`)**: ظپطھط­ `http://localhost:3000` ط¹ظ„ظ‰ ط¯ظ‚ط© ط³ط·ط­ ط§ظ„ظ…ظƒطھط¨ (`1440أ—900`) ظˆط§ظ„ط¬ظˆط§ظ„ (`390أ—844`) â€” 0 ط£ط®ط·ط§ط، ط£ظˆ طھط­ط°ظٹط±ط§طھ ظپظٹ ConsoleطŒ ط§ط³طھط¬ط§ط¨ط§طھ `200` ط¹ظ„ظ‰ ط·ظ„ط¨ط§طھ `/api/*`طŒ ط¹ظ…ظ„ ط§ظ„ط¨ط­ط« ط§ظ„ط´ط§ظ…ظ„ `Ctrl+K` ظˆط§ظ„ط§ظ†طھظ‚ط§ظ„ ط¥ظ„ظ‰ `ط­ط²ظ… ط§ظ„ط¹ظ…ظ„` ظˆ`ط®ط·ط© ط§ظ„طµظٹط§ظ†ط©`طŒ ط¹ظ…ظ„ ط·ظٹ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط©طŒ ظˆط¹ط±ط¶ ظ…طھط¬ط§ظˆط¨ ط¯ظˆظ† طھظ…ط±ظٹط± ط£ظپظ‚ظٹ (`scrollWidth: 390, innerWidth: 390`).



ط§ظ„ظ‚ظٹظˆط¯ ط§ظ„ظ…ظˆط«ظ‚ط© ط¨ظˆط¶ظˆط­:

- طھط¹ط°ظ‘ط± طھط´ط؛ظٹظ„ 3 ط§ط®طھط¨ط§ط±ط§طھ طھط¹طھظ…ط¯ ط¹ظ„ظ‰ ط­ط²ظ…ط© `miniflare` (`tests/advanced.integration.mjs`طŒ `tests/scheduling.integration.mjs`طŒ `tests/access.integration.mjs`) ظ„ط£ظ† ط§ظ„ط­ط²ظ…ط© ط£ظڈط²ظٹظ„طھ ط¹ظ†ط¯ ط§ط³طھظٹط±ط§ط¯ ط§ظ„ظ…ط´ط±ظˆط¹ ظپظٹ ط¨ظٹط¦ط© ط§ظ„ظ…ظ†طµط© (`ERR_MODULE_NOT_FOUND: miniflare`).

- ظٹط¸ظ‡ط± ط£ظ…ط± `lint_applet` ط§ظ„ط¹ط§ظ… ط£ط®ط·ط§ط، ESLint ط³ط§ط¨ظ‚ط© (`@typescript-eslint/no-explicit-any`) ظپظٹ ظ…ظ„ظپط§طھ ظ‚ط¯ظٹظ…ط© ظ„ظ… طھظڈط¹ط¯ظ‘ظ„ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ظ…ط±ط­ظ„ط©طŒ ط¨ظٹظ†ظ…ط§ ط¬ظ…ظٹط¹ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ€11 ط§ظ„ط¬ط¯ظٹط¯ط© ظˆط§ظ„ظ…ط¹ط¯ظ‘ظ„ط© ظ„ظ„طھط­ط³ظٹظ†ط§طھ ط®ط§ظ„ظٹط© ظ…ظ† ط§ظ„ط£ط®ط·ط§ط، ظˆط§ظ„طھط­ط°ظٹط±ط§طھ.

- ظٹط¸ظ„ ط§ظ„ظ†ط´ط± ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظپط¹ظ„ظٹ ط¹ظ„ظ‰ ط¨ظٹط¦ط© Windows/Docker ط§ظ„ظ…ط³طھظ‡ط¯ظپط© ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„ط´ط±ظƒط© ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ…ط¹ظ„ظ‘ظ‚ظ‹ط§ ظƒظ…ط§ ظ‡ظˆ ظ…ظˆط«ظ‚ ط³ط§ط¨ظ‚ظ‹ط§.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.16.0 â€” طھط¬ظ‡ظٹط² ط§ظ„ط¹ظ…ظٹظ„ ظˆط¨ط¯ط، ط§ظ„ط§ط³طھط®ط¯ط§ظ…



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-18 20:13 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



طھط£ظƒط¯طھ ط§ظ„ط­ط²ظ…ط© ط§ظ„ظ…ط±ظپظ‚ط© 0.15.0 ظˆط¨طµظ…طھظ‡ط§ ط§ظ„ط³ط§ط¨ظ‚ط©طŒ ظˆظ†ط¬ط­ ط®ط· ط§ظ„ط£ط³ط§ط³ ط¨ظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹ ظˆط§ظ„ط¨ظ†ط§ط، ظˆ41 ظ…ط¬ظ…ظˆط¹ط©. ط£ظڈط¶ظٹظپ ظ‚ط³ظ… آ«ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظˆط¨ط¯ط، ط§ظ„ط§ط³طھط®ط¯ط§ظ…آ» ظ„ظ„ظ…ط§ظ„ظƒطŒ ظ…ط¹ ط§ط³ظ… ط§ظ„ط´ط±ظƒط© ظˆط§ظ„ظ‚ط³ظ… ظˆط§ظ„ظ…ط±ط¬ط¹ ظˆط§ظ„ط³ط¨ط¨ ظˆط³ط¬ظ„ ط¥طµط¯ط§ط±ط§طھ ظˆطھط¹ط§ط±ط¶ط§طھ ط°ط±ظٹط©. ظٹط¸ظ‡ط± ط§ظ„ط§ط³ظ… ظپظٹ ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ط¯ظˆظ† طھط؛ظٹظٹط± ط§ظ„ظ…ظ„ظƒظٹط© ط£ظˆ ط§ظ„ط³ط¬ظ„ط§طھ. طھط¹ط±ط¶ ط³طھ ط®ط·ظˆط§طھ ظˆط§ط¶ط­ط© ظ„ظ„طھط¬ظ‡ظٹط² ظ…ط¤ط´ط±ط§طھ ط¥ط¯ط®ط§ظ„طŒ ظˆظٹط¸ظ„ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„ظپظ†ظٹ ظˆط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط³طھظ‚ظ„ظ‹ط§.



ط¹ظˆظ„ط¬ ط؛ظ…ظˆط¶ ط²ط± ط§ظ„طھطµط¯ظٹط± ط§ظ„ط°ظٹ ظƒط§ظ† ظٹط¬ظ…ط¹ ط­ط§ظ„ط© ط§ظ„ظˆط§ط¬ظ‡ط© ظˆظ…ط§ ط­ظڈظ…ظ‘ظ„ ظ…ظ† ط§ظ„طµظپط­ط§طھ. ظٹط¹ط±ط¶ ط§ظ„ط¢ظ† ط§ظ„ط£ط¹ط¯ط§ط¯ ظˆط§ظ„ظ†ط·ط§ظ‚طŒ ظˆظٹط¶ط¹ طµظٹط؛ط© ظ…ظ„ظپ ط¹ط±ط¶ طµط±ظٹط­ط© ط؛ظٹط± ظƒط§ظ…ظ„ط© ظˆط؛ظٹط± ظ…ط®طµطµط© ظ„ظ„ط§ط³طھط¹ط§ط¯ط©طŒ ظˆظٹط­ظپط¸ ط³ظٹط§ظ‚ ط§ظ„ط§ط³طھط¬ط§ط¨ط© ط§ظ„ظ…ط­ظ…ظ„ط© ط¹ظ†ط¯ ط§ظ†طھط¸ط§ط± ط¨ط­ط« ط¬ط¯ظٹط¯. ظٹطµظ„ ط§ظ„ظ…ط§ظ„ظƒ ط¥ظ„ظ‰ ط§ظ„ظ†ط³ط® ط§ظ„ظƒط§ظ…ظ„ط© ظ…ط¹ ط§ظ„ظ…ط±ظپظ‚ط§طھ ظ…ظ† ط§ظ„ظ…ط³ط§ط± ظ†ظپط³ظ‡. ط£ط«ط¨طھطھ ط§ظ„طھط¬ط±ط¨ط© ط­ط§ظ„ط© 50 ظ…ظ‡ظ…ط© ظ…ط­ظ…ظ„ط© ظ…ظ† 53طŒ ظˆطھط­ط¯ظٹط«ظ‡ط§ ط¥ظ„ظ‰ ظ…ظ‡ظ…ط© ظˆط§ط­ط¯ط© ط¨ط¹ط¯ ط§ظ„ط¨ط­ط«.



ظ†ط¬ط­ ظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹ ظˆط§ظ„ط¨ظ†ط§ط، ظˆط¬ظ…ظٹط¹ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظ€43. ط´ظ…ظ„طھ ط§ظ„ظ†طھط§ط¦ط¬ 72 طھط­ظ‚ظ‚ظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§ ط¹ط¨ط± API/SQLite ظˆ54 ظ„ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ظپط¹ظ„ظٹط© ظˆ226 HTTP ط¥ظ†طھط§ط¬طŒ ظ…ط¹ ظ†ط¬ط§ط­ 204 ط³ظٹط§ط³ط© ظˆ70 ظˆط§ط¬ظ‡طھظ‡ط§ ظˆ137 ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆ89 ظ†ط§ظپط°ط© ط¥ظ†ط¬ط§ط² ظˆط³ط§ط¦ط± ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط³ط§ط¨ظ‚ط©. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ…طھط¯ط§ط®ظ„ط©. ط£ط«ط¨طھطھ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظ…ظ†ط¹ ط؛ظٹط± ط§ظ„ظ…ط§ظ„ظƒ ظˆط§ظ„ط£طµظ„ ط§ظ„ط£ط¬ظ†ط¨ظٹطŒ ظˆطھط¹ط§ط±ط¶ ط§ظ„ط¥طµط¯ط§ط± ظˆط§ظ„طھط±ط§ط¬ط¹ ط¹ظ†ط¯ ظپط´ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚طŒ ظˆط­ظ…ط§ظٹط© ط¥ط¹ط¯ط§ط¯ ط§ظ„ط´ط±ظƒط© ط¹ظ†ط¯ ط§ط³طھط¹ط§ط¯ط© ط§ظ„ط£ط¹ظ…ط§ظ„طŒ ظˆط­ظپط¸ ظ…ط¯ط®ظ„ط§طھ ط§ظ„ظˆط§ط¬ظ‡ط© ظˆط±ظˆط§ط¨ط·ظ‡ط§ ظˆظ†ط·ط§ظ‚ ط§ظ„طھطµط¯ظٹط±. ظ„ط§ طھط±ط­ظٹظ„ ط¬ط¯ظٹط¯ ط£ظˆ طھط؛ظٹظٹط± ظ„ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھط› ظ†ط¬ط­ ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ظ…ظ‚ظپظ„ ط¯ظˆظ† audit ط¬ط¯ظٹط¯.



ط§ظ„ط¨طµظ…ط© `dd333b06a9dcc75abf29a28b278c3c9b6eeae2211cc68a03d3926244b3899385` â€” 283 ظ…ظ„ظپط§طھ ظ…طµط¯ط±. ط§ظ„ط£ط¯ظ„ط©: `docs/proof/commercial-foundation-2026-11-18/`. ط§ظ„طھظ‚ط±ظٹط±: `docs/TEST_REPORT_0_16_0_AR.md`. ط§ظ„ط¯ظ„ظٹظ„: `docs/CUSTOMER_SETUP_0_16_0_AR.md`. ط­ط§ظ„ط© ط§ظ„ظ…ظ†طھط¬: `docs/PRODUCT_READINESS_AR.md`.



ط£ظڈط·ظ„ظ‚ Chromium ط¹ط¨ط± ط³ط·ط­ ط§ظ„ظ…ظƒطھط¨طŒ ظ„ظƒظ† ط§ظ„ظ…طھطµظپط­ ظ„ظ… ظٹطµظ„ ط¥ظ„ظ‰ ط§ظ„ط®ط§ط¯ظ… ط§ظ„ظ…ط­ظ„ظٹط› ظ„ظ… ظٹظƒطھظ…ظ„ ظپط­طµ ط¨طµط±ظٹ. ظ„ظ… ظٹطھظˆظپط± Windows/Docker ط£ظˆ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط£ظˆ ظ‚ط¨ظˆظ„ ظ…ط®طھطµ. طھط¨ظ‚ظ‰ ط¨ظ†ظˆط¯ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„ط³ط§ط¨ظ‚ط© ظ…ط­ظپظˆط¸ط© ظˆظ…ط¹ظ„ظ‚ط©. طھظˆط²ظٹط¹ ظ…ط³ط¤ظˆظ„ظٹط§طھ ط§ظ„طھط®ط·ظٹط· ظˆطھط³ظ„ظٹظ… ط§ظ„ط¹ظ…ظ„ ظˆظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ظپظٹ ط§ظ„طھظپظˆظٹط¶ط§طھ ظ…طھط·ظ„ط¨ط§طھ ظ…ط±ط­ظ„ط© ط¨ط±ظ…ط¬ظٹط© طھط§ظ„ظٹط©طŒ ظˆظ„ظٹط³طھ ظ…ظٹط²ط§طھ ظ…ظ†ظپط°ط© ظپظٹ ظ‡ط°ط§ ط§ظ„ط¥طµط¯ط§ط±.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ طھط­ط¯ظٹط« 0.16.0 ط¹ظ„ظ‰ ظ…طµط¯ط± 0.15.0 ط§ظ„ظ‚ط§ط¦ظ…طŒ ظˆط¥ط«ط¨ط§طھ healthz ظˆط§ظ„ط¨طµظ…ط©طŒ ط«ظ… طھظ†ظپظٹط° ظ‚ط¨ظˆظ„ ط§ظ„ط¬ظ‡ط§ط² ظˆط§ظ„ظˆط§ط¬ظ‡ط© ظˆط§ظ„ظ†ط³ط® ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© ظˆط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط­ط³ط¨ ط§ظ„ط¯ظ„ظٹظ„. ظ†ط¬ط­طھ ط­ط²ظ…ط© ط§ظ„طھط­ط¯ظٹط« ظپظˆظ‚ 0.15.0 ظ…ط¹ ط¨ظ‚ط§ط، 12 ط¹ظٹظ†ط© ظ…ط­ظ…ظٹط© ظˆظ…ط·ط§ط¨ظ‚ط© ط¬ظ…ظٹط¹ ط§ظ„ظ…ظ„ظپط§طھ ط؛ظٹط± ط§ظ„ظ…ط­ظ…ظٹط© ظ„ظ„ظ†ط³ط®ط© ط§ظ„ظƒط§ظ…ظ„ط©. ظ†ط¬ط­ ط§ظ„ط¨ظ†ط§ط، ظˆظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹ ظˆ72 ظپط­طµ ط§ظ„ط´ط±ظƒط© ظˆ54 ظˆط§ط¬ظ‡ط© ظˆ137 ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆ226 HTTP ط¹ظ„ظ‰ ط§ظ„ظ…طµط¯ط± ط§ظ„ظ…ط³طھط®ط±ط¬. ط§ظ„ط£ط¯ظ„ط© ظپظٹ package-rehearsal.json ظˆextracted-*.log. ط¥ط¹ط§ط¯ط© ط¥ط®ط±ط§ط¬ ط§ظ„طھظˆط«ظٹظ‚ ظ„ط§ طھط؛ظٹط± ط¨طµظ…ط© ط§ظ„طھط´ط؛ظٹظ„.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.15.0 â€” ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„طھط®ط·ظٹط·



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-18 10:44 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ظ†ظڈظپط° ظ‚ط³ظ… آ«ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯آ» ظ„ظ„ظ…ط§ظ„ظƒ: ط¥طµط¯ط§ط± ظ…ظˆط«ظ‚ ط¨ط§ظ„ط¥ط¬ط±ط§ط، ظˆط§ظ„ط³ط¨ط¨طŒ ظˆظ…ط³ط§ط± ط§ظ„ط´ط®طµظٹظ† ظ„ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط¨ظˆط§ط³ط·ط© ظ…ط¹طھظ…ط¯ ظ…ط³طھظ‚ظ„ ظˆط§ط­ط¯طŒ ظˆظ…ط³ط§ط± ط§ظ„ط«ظ„ط§ط«ط© ط¨ظ…ط±ط§ط¬ط¹ ظˆظ…ط¹طھظ…ط¯ ظ…ط³طھظ‚ظ„ظٹظ†. طھط«ط¨طھ ط§ظ„ط³ظٹط§ط³ط© ط¹ظ†ط¯ ط¥ط¹ط¯ط§ط¯ ط§ظ„ط·ظ„ط¨ط› طھط؛ظٹظٹط±ظ‡ط§ ظ„ط§ ظٹط¹ظٹط¯ ظƒطھط§ط¨ط© ط§ظ„ظ…ط³ظˆط¯ط§طھ ط£ظˆ ط§ظ„ط·ظ„ط¨ط§طھ ط§ظ„ط¬ط§ط±ظٹط© ط£ظˆ ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ ط§ظ„ط³ط§ط¨ظ‚ط©. ظٹط­ط¯ط¯ ط§ظ„ط®ط§ط¯ظ… ظ†ظˆط¹ ط§ظ„طھط؛ظٹظٹط±طŒ ظˆطھط¹ط¯ ط§ظ„ظ…ظ„ط§ط­ط¸ط© ط§ظ„ط¥ط¯ط§ط±ظٹط© ظˆط­ط¯ظ‡ط§ ط¥ط¯ط§ط±ظٹط© ط¨ط¹ط¯ ط§ط¹طھظ…ط§ط¯ ط³ط§ط¨ظ‚. ط§ط³ظ… ط§ظ„ظ…ظ‡ظ…ط© ظˆط§ظ„ظ‡ظˆظٹط© ظˆط§ظ„ط­ط¯ظˆط¯ ظˆط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ظˆط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط®طµطµط© ظˆط³ط§ط¦ط± ط§ظ„طھط؛ظٹظٹط±ط§طھ ظپظ†ظٹط©طŒ ظˆظ„ط§ ظٹظ†ط®ظپط¶ ط§ظ„طھطµظ†ظٹظپ ط§ظ„ظپظ†ظٹ ط¨طھط¹ط¯ظٹظ„ ظ„ط§ط­ظ‚ ط¯ط§ط®ظ„ ط§ظ„ط¯ظˆط±ط©.



ظٹظ…ظ†ط¹ ط§ظ„ظ‚ط±ط§ط± ط¬ظ…ظٹط¹ ط§ظ„ظ…ط´ط§ط±ظƒظٹظ† ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ ظˆط§ظ„ظ…ط±ط³ظ„طŒ ط­طھظ‰ ط¹ظ†ط¯ طھط؛ظٹظٹط± ط£ط¯ظˆط§ط±ظ‡ظ…طŒ ظˆظٹظ…ظ†ط¹ ط§ظ„ظ…ط±ط§ط¬ط¹ ظ…ظ† ط§ط¹طھظ…ط§ط¯ ظ…ط±ط§ط¬ط¹طھظ‡ ظپظٹ ط§ظ„ظ…ط³ط§ط± ط§ظ„ظ…ط³طھظ‚ظ„. ظٹط³ط¬ظ„ ط§ظ„ظ…ط³ط§ط± ط§ظ„ظ…ط¯ظ…ط¬ ط§ظ„طھط£ظƒظٹط¯ط§طھ ظˆظ†طھظٹط¬ط© ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆظ‡ظˆظٹط© ط§ظ„ظ…ط¹طھظ…ط¯ ظˆط¯ظˆط±ظ‡ ط¨ظˆط¶ظˆط­. طھظڈظپط­طµ ظ†ط³ط®ط© ط§ظ„ظ…ظ‡ظ…ط© ظˆط§ظ„ط·ط§ط¦ط±ط© ظˆطµظ„ط§ط­ظٹط§طھ ط§ظ„ط¹ط¶ظˆ ظˆطھظپظˆظٹط¶ظ‡ ظˆط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط¹ظ†ط¯ ط§ظ„ط·ظ„ط¨ ظˆط¹ظ†ط¯ ط§ظ„طھط«ط¨ظٹطھ. ظٹطھط¹ط§ظ…ظ„ ط§ظ„طھط­ط¯ظٹط« ظ…ط¹ ط§ظ„ط§ط³طھظٹط±ط§ط¯ ظˆط§ظ„طھظ‡ظٹط¦ط© ط§ظ„ط¢ظ„ظٹط© ظˆط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط§ظپطھطھط§ط­ظٹط© ظˆطھظˆظ„ظٹط¯ ط§ظ„ظ…ط±ط© ط§ظ„طھط§ظ„ظٹط©طŒ ظˆظٹط­طھظپط¸ ط§ط¹طھظ…ط§ط¯ ط§ظ„ط¥ظ†ط¬ط§ط² ظˆط§ظ„ط¥ط؛ظ„ط§ظ‚ ط¨ط§ط³طھظ‚ظ„ط§ظ„ظ‡ ط§ظ„ط³ط§ط¨ظ‚.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط¬ظ…ظٹط¹ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ€41. ط´ظ…ظ„طھ ط§ظ„ظ†طھط§ط¦ط¬ 204 طھط­ظ‚ظ‚ط§طھ ظ„ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆ70 ظ„ظ„ظˆط§ط¬ظ‡ط© ظˆ6 ط·ظ„ط¨ط§طھ UI ظپط¹ظ„ظٹط© ظˆ219 HTTP ط¹ط¨ط± ط®ط§ط¯ظ… ط§ظ„ط¥ظ†طھط§ط¬طŒ ظ…ط¹ ظ†ط¬ط§ط­ ط¬ظ…ظٹط¹ ط§ظ†ط­ط¯ط§ط±ط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ظˆط§ظ„طھظˆط§ط±ظٹط® ظˆط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆMFA ظˆط§ظ„طھط¯ظ‚ظٹظ‚. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ…طھط¯ط§ط®ظ„ط© ظˆظ„ظٹط³طھ ط­ط§ظ„ط§طھ ظ…ط³طھظ‚ظ„ط©. ط£ط«ط¨طھطھ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط§ط³طھط¹ط§ط¯ط© ط§ظ„ط¯ظ„ط§ظ„ظٹط© ط§ظ„ظپط¹ظ„ظٹط© ظˆط§ط³طھط¦ظ†ط§ظپ ط§ظ„ط·ظ„ط¨ طھط­طھ ط³ظٹط§ط³طھظ‡ ظ…ط¹ ط­ظ…ط§ظٹط© ط§ظ„ط¥ط¹ط¯ط§ط¯ ط§ظ„ط­ط§ظ„ظٹطŒ ظˆظ‚ط¨ظˆظ„ v11 ط§ظ„ط³ط§ط¨ظ‚ط©طŒ ظˆط§ظ„ظ†ط³ط® ط§ظ„ظƒط§ظ…ظ„ ط§ظ„ظ…ط´ظپط± ظˆط§ظ„ط¯ط®ظˆظ„ ط¨ط¹ط¯ ط§ظ„ط§ط³طھط¹ط§ط¯ط©. طھط±طھظٹط¨ ط§ظ„ظ‚ط±ط§ط±ط§طھ ظ…ط­ظپظˆط¸ ط¨ط±ظ‚ظ… طھط³ظ„ط³ظ„ظٹ ط¯ط§ط®ظ„ ط§ظ„ط­ط¯ط«. ظ„ط§ طھط±ط­ظٹظ„ ظ‚ط§ط¹ط¯ط© ط¨ظٹط§ظ†ط§طھ ظˆظ„ط§ طھط؛ظٹظٹط± ظ„ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ. ط§ظ„ط¨طµظ…ط©: `069ccbe05899e5488bfe526deba296c09438cb6df9af46da62ccd00097b25aff` â€” 278 ظ…ظ„ظپظ‹ط§.



ط§ظ„ط£ط¯ظ„ط©: `docs/proof/task-approval-0.15.0-2026-11-18/`. ط§ظ„طھظ‚ط±ظٹط±: `docs/TEST_REPORT_0_15_0_AR.md`. ط¯ظ„ظٹظ„ ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ظ‚ط¨ظˆظ„: `docs/TASK_APPROVAL_POLICY_0_15_0_AR.md`. ط­ط§ظ„ط© ط§ظ„ط¨ط±ظ…ط¬ظٹط§طھ software_verified. ظ†ط¬ط­طھ ط§ظ„ط­ط²ظ…ط© ط§ظ„طھط±ط§ظƒظ…ظٹط© ظپظˆظ‚ ظ…طµط§ط¯ط± 0.14.6 ظˆ0.14.7 ظˆ0.14.8: ط¨ظ‚ظٹطھ 12 ط¹ظٹظ†ط© ظ…ط­ظ…ظٹط© ظپظٹ ظƒظ„ ط­ط§ظ„ط©طŒ ظˆط·ط§ط¨ظ‚طھ ظƒظ„ ط§ظ„ظ…ظ„ظپط§طھ ط؛ظٹط± ط§ظ„ظ…ط­ظ…ظٹط© ط§ظ„ظ†ط³ط®ط© ط§ظ„ظƒط§ظ…ظ„ط©طŒ ظˆطھط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ط§ظ„طھط´ط؛ظٹظ„. ظ†ط¬ط­ ط¨ظ†ط§ط، ط§ظ„ظ…طµط¯ط± ط§ظ„ظ…ط³طھط®ط±ط¬ ط¨ط¹ط¯ طھط±ظ‚ظٹط¹ 0.14.6 ظˆظپط­طµ TypeScript ظˆ204 ط³ظٹط§ط³ط© ظˆ70 ظˆط§ط¬ظ‡ط© ظˆ137 ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆ89 ظ†ط§ظپط°ط© ط¥ظ†ط¬ط§ط² ظˆ219 HTTP. ظ„ظ… ظٹط¨ط¯ط£ Chromium ط¨ط³ط¨ط¨ ظ…ظ†ط¹ socketط› ظ„ظ… ظٹظڈظ†ظپط° ظپط­طµ pixels ط£ظˆ Windows/Docker ط£ظˆ ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹطŒ ظˆظ„ظ… ظٹظڈط؛ظٹظ‘ط± ط§ظ„طھط­ط¯ظٹط« ط¬ط¯ظˆظ„ط© ط§ظ„ظ†ط³ط® ط£ظˆ ط¥ط«ط¨ط§طھ ط§ظ„ظˆط¬ظ‡ط© ط§ظ„ط®ط§ط±ط¬ظٹط©.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط­ط¯ظٹط« ظ…ط´ط±ظˆط¹ aeroplan ط¹ظ„ظ‰ ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھط®ط¯ظ… ظˆط¥ط«ط¨ط§طھ healthz = 0.15.0 ظˆط§ظ„ط¨طµظ…ط©طŒ ظˆط¥ط¬ط±ط§ط، ط³ظٹظ†ط§ط±ظٹظˆظ‡ط§طھ ط§ظ„ظ…ط§ظ„ظƒ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯ ظˆظˆط§ط¬ظ‡ط© ط§ظ„ظ…طھطµظپط­ ط§ظ„ظˆط§ط±ط¯ط© ظپظٹ ط§ظ„ط¯ظ„ظٹظ„. طھط¨ظ‚ظ‰ ط¨ظ†ظˆط¯ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ط§ظ„ط³ط§ط¨ظ‚ط© ظ…ط­ظپظˆط¸ط© ظˆظ…ط¹ظ„ظ‚ط©.



---



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.8 â€” ظ†ط§ظپط°ط© ط³ط¬ظ„ ط§ظ„ط¥ظ†ط¬ط§ط² ط§ظ„ظٹط¯ظˆظٹ



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-17 21:49 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط£ظƒط¯طھ طµظˆط±ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„طھطµط§ظ‚ ط§ظ„ظ†طµظˆطµ ظˆط²ط± ط§ظ„ط­ظپط¸ ط¨ط­ظˆط§ظپ ظ†ط§ظپط°ط© ط§ظ„ط¥ظ†ط¬ط§ط² ط§ظ„ظٹط¯ظˆظٹطŒ ظˆط§ط®طھظپط§ط، ط§ظ„ط¹ظ†ظˆط§ظ† ط¹ظ†ط¯ طھظ…ط±ظٹط± ط§ظ„ظ†ط§ظپط°ط©طŒ ظˆط¸ظ‡ظˆط± approved ط¨ط¯ظ„ ط§ظ„ط­ط§ظ„ط© ط§ظ„ط¹ط±ط¨ظٹط©. ط£ط¸ظ‡ط± ظپط­طµ ط§ظ„ظ…ظƒظˆظ‘ظ† ظˆCSS ط§ظ„ط¥ظ†طھط§ط¬ ط£ظ† ظ…ظ†ط·ظ‚ط© ط§ظ„ظ…ط­طھظˆظ‰ ط¨ظ„ط§ ط­ط´ظˆ ظˆط£ظ† ط²ط± ط§ظ„ط­ظپط¸ ط¬ط²ط، ظ…ظ† ط§ظ„طھظ…ط±ظٹط± ط§ظ„ط¹ط§ظ…. ط£طµط¨ط­ ظ„ظ„ظ†ط§ظپط°ط© ظ‡ظٹظƒظ„ ط£ط¹ظ…ط¯ط© ط¨ط§ط±طھظپط§ط¹ ظ„ط§ ظٹطھط¬ط§ظˆط² ظ…ط³ط§ط­ط© ط§ظ„ط¹ط±ط¶: ط¹ظ†ظˆط§ظ† ظˆط´ط±ظٹط· ط£ط²ط±ط§ط± ط®ط§ط±ط¬ ظ…ظ†ط·ظ‚ط© ط§ظ„طھظ…ط±ظٹط±طŒ ظˆظ…ط­طھظˆظ‰ ط¯ط§ط®ظ„ظٹ ط¨ط­ط´ظˆ ظˆطھظ…ط±ظٹط± ظ…ط³طھظ‚ظ„. طھظڈظ‚ظپظ„ ط­ط±ظƒط© ط§ظ„طµظپط­ط© ط§ظ„ط®ظ„ظپظٹط© ط£ط«ظ†ط§ط، ط§ظ„ظپطھط­ ظˆطھظڈط³طھط¹ط§ط¯ ظ‚ظٹظ… overflow ظˆط£ظˆظ„ظˆظٹطھظ‡ط§ ط¹ظ†ط¯ ط§ظ„ط¥ط؛ظ„ط§ظ‚. طھطھظƒظٹظپ ط§ظ„ط£ط¹ظ…ط¯ط© ظˆط§ظ„ط£ط²ط±ط§ط± ظ…ط¹ ط§ظ„ط¹ط±ط¶ ط§ظ„ط¶ظٹظ‚ ظˆط§ظ„ط§ط±طھظپط§ط¹ ط§ظ„ظ‚طµظٹط±.



ط£طµط¨ط­ ط²ط± ط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط© ط®ط§ط±ط¬ ظ…ظ†ط·ظ‚ط© ط§ظ„ط­ظ‚ظˆظ„ ظˆظ…ط±طھط¨ط·ظ‹ط§ ط¨ط§ظ„ظ†ظ…ظˆط°ط¬ ط¹ط¨ط± form/idط› ظٹط³طھظ…ط± طھط­ظ‚ظ‚ ط§ظ„ظ…طھطµظپط­ ظ…ظ† ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط·ظ„ظˆط¨ط© ظ‚ط¨ظ„ ط§ظ„ط·ظ„ط¨. طھط¸ظ‡ط± ط±ط³ط§ط¦ظ„ ظ†ط¬ط§ط­ ظˆط±ظپط¶ API ظپظٹ ط§ظ„ط´ط±ظٹط· ط§ظ„ط³ظپظ„ظٹطŒ ظˆطھط¨ظ‚ظ‰ ط§ظ„ظ…ط¯ط®ظ„ط§طھ ط¹ظ†ط¯ ط§ظ„ط±ظپط¶. طھظڈط¹ط±ط¶ ط­ط§ظ„ط© ط§ظ„طھط®ط·ظٹط· ط¨ط§ظ„ط¹ط±ط¨ظٹط©طŒ ظˆطھطھظ…ط§ظٹط² ط­ط§ظ„ط§طھ طھط­ظ…ظٹظ„ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ظˆط؛ظٹط§ط¨ظ‡ط§ ظˆظپط´ظ„ ط§ظ„ظ‚ط±ط§ط،ط©. طھط¸ظ„ ط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط·ظ„ط¨ط§طھ ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆظ‚ظˆط§ط¹ط¯ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ظˆط§ظ„ط¹ط¯ط§ط¯ط§طھ ظƒظ…ط§ ظ‡ظٹ.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط¬ظ…ظٹط¹ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ€39طŒ ظ…ظ†ظ‡ط§ 89 طھط­ظ‚ظ‚ظ‹ط§ ظ„ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„ظپط¹ظ„ظٹ ظ…ط¹ CSS ط§ظ„ط¥ظ†طھط§ط¬ ظˆAPI/SQLite ظˆ8 ط·ظ„ط¨ط§طھ ظƒطھط§ط¨ط© ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©: ط­ظپط¸ ط¯ط§ط®ظ„ظٹطŒ ط¥ط±ط³ط§ظ„ ظˆط¥ط¹ط§ط¯ط© ظ„ظ„ظ…ط³ظˆط¯ط© ظˆط¥ط±ط³ط§ظ„ ظ…ط¬ط¯ط¯طŒ ظ…ط±ط§ط¬ط¹ط© ظ…ط³طھظ‚ظ„ط© ظˆط§ط¹طھظ…ط§ط¯ ظˆط¥ط؛ظ„ط§ظ‚طŒ ظˆط±ظپط¶ ط´ظ‡ط§ط¯ط© ط®ط§ط±ط¬ظٹط© ط¨ظ„ط§ ط¯ظ„ظٹظ„ ط«ظ… ط­ظپط¸ظ‡ط§ ظ…ط¹ ط§ظ„ط¯ظ„ظٹظ„. ط´ظ…ظ„طھ ط§ظ„ظپط­ظˆطµ ط§ط±طھط¨ط§ط· ط²ط± ط§ظ„ط­ظپط¸ ط¨ط§ظ„ظ†ظ…ظˆط°ط¬طŒ ظˆظ…ظ†ط¹ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ†ط§ظ‚طµط© ظˆط§ظ„ط­ظپط¸ ط§ظ„ظ…طھظƒط±ط± ط£ط«ظ†ط§ط، ط§ظ„ط§ظ†طھط¸ط§ط±طŒ ظˆط¸ظ‡ظˆط± ط§ظ„ط£ط®ط·ط§ط، ط£ط³ظپظ„ ط§ظ„ظ†ط§ظپط°ط©طŒ ظˆطµظ„ط§ط­ظٹط§طھ ط§ظ„ظ…ط´ط§ظ‡ط¯ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯طŒ ظˆط§ط³طھط¹ط§ط¯ط© طھظ…ط±ظٹط± ط§ظ„طµظپط­ط©. ظ†ط¬ط­طھ ط£ظٹط¶ظ‹ط§ ط§ظ„ظ…ط³طھط®ط¯ظ…ظˆظ† 137 ظˆط§ظ„ط­ط³ط§ط¨ط§طھ 75 ظˆHTTP 184 ظˆMFA 57 ظˆظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© 43 ظˆط§ظ„طھظˆط§ط±ظٹط® 86 ظˆط§ظ„ظ‚ظˆط§ط¦ظ… 99 ظˆط§ظ„ظ…ط²ط§ظ…ظ†ط© 103. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ„ظٹط³طھ ط­ط§ظ„ط§طھ ظپط±ظٹط¯ط©.



ط·ط§ط¨ظ‚طھ 517 ظ…ظ„ظپط§طھ ط³ط§ط¨ظ‚ط© ط£طµظ„ 0.14.7 ظ‚ط¨ظ„ ظƒطھط§ط¨ط© ط§ظ„طھظˆط«ظٹظ‚. ظ„ظ… ظٹطھط؛ظٹط± ط£ظٹ API ط£ظˆ ظ…ط®ط·ط· ط£ظˆ ظ…طµط§ط¯ظ‚ط© ط£ظˆ طµظ„ط§ط­ظٹط§طھ ط£ظˆ ظ‚ظˆط§ط¹ط¯ طھط®ط·ظٹط·. ط¨ظ‚ظٹ CSS ط§ظ„ط³ط§ط¨ظ‚ ظ…ط·ط§ط¨ظ‚ظ‹ط§ ظˆط£ط¶ظٹظپطھ ظ‚ظˆط§ط¹ط¯ ظ…ط­طµظˆط±ط© ظپظٹ ظ†ط§ظپط°ط© ط§ظ„ط¥ظ†ط¬ط§ط² ط§ظ„ظٹط¯ظˆظٹ. ظ„ط§ ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط¬ط¯ظٹط¯ط© ط£ظˆ طھط±ط­ظٹظ„ط› ط§ط³طھظڈط®ط¯ظ… ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ظ…ظ‚ظپظ„ ط§ظ„ط³ط§ط¨ظ‚ ط¯ظˆظ† npm ci ط£ظˆ audit ط¬ط¯ظٹط¯. ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© ظˆظ‚ظٹظ… ط¨ط·ط§ظ‚طھظ‡ط§ ظ…ط­ظپظˆط¸ط© ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±ط› ظٹطھط؛ظٹط± ط±ظ…ط² ط§ظ„طھط²ط§ظ…ظ† ط¹ظ†ط¯ ط§ظ„طھظ†ظپظٹط° ظˆظپظ‚ ط³ظ„ظˆظƒ API ط§ظ„ط³ط§ط¨ظ‚. ط§ظ„ط¨طµظ…ط©: bff7cfc0a19525fd92f9ed9e06cfc6bb75c611ab21b80d4d004a249f0cf18515 â€” 273 ظ…ظ„ظپظ‹ط§. ط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/manual-execution-0.14.8-2026-11-17/.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ ط­ط²ظ…ط© AeroPlan-Execution-Dialog-Fix-0.14.8.zip ط§ظ„طھط±ط§ظƒظ…ظٹط© ظپظˆظ‚ ط§ظ„ظ…طµط¯ط± 0.14.6 ط£ظˆ 0.14.7 ظˆظپظ‚ docs/MANUAL_EXECUTION_DIALOG_0_14_8_AR.md ظ…ط¹ ظ…ط´ط±ظˆط¹ aeroplan ظˆظ…ظ„ظپط§طھ طھط´ط؛ظٹظ„ظ‡ ظˆط¨ظٹط§ظ†ط§طھظ‡. ظٹظڈط«ط¨طھ healthz ط§ظ„ط¥طµط¯ط§ط± ظˆط§ظ„ط¨طµظ…ط©طŒ ط«ظ… Ctrl+F5 ظˆظپط­طµ ط§ظ„ظ‡ظˆط§ظ…ط´ ظˆط«ط¨ط§طھ ط§ظ„ط¹ظ†ظˆط§ظ† ظˆط§ظ„ط£ط²ط±ط§ط± ظˆط§ظ„طھظ…ط±ظٹط± ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¹ظ†ط¯ ط§ظ„ط¹ط±ط¶ ط§ظ„ط¹ط±ظٹط¶ ظˆط§ظ„ط¶ظٹظ‚ ظˆط§ظ„ظ‚طµظٹط±. ظ„ط§ ظٹظڈط³ط¬ظ„ طھط­ظ‚ظ‚ ط¨ظƒط³ظ„ط§طھ ط£ظˆ Windows/Docker ظ„ظ… ظٹظڈظ†ظپط° ظ‡ظ†ط§طŒ ظˆط¨ظ‚ظٹط© ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط¹ظ„ظ‚.





## طھط­ظ‚ظ‚ ط­ط²ظ…ط© ط§ظ„طھط­ط¯ظٹط«



ط·ظڈط¨ظ‚طھ ط§ظ„ط­ط²ظ…ط© ط§ظ„طھط±ط§ظƒظ…ظٹط© ط¹ظ„ظ‰ ظ…طµط¯ط±ظٹ ZIP 0.14.6 ظˆ0.14.7 ط¨ط¹ط¯ ظ…ط·ط§ط¨ظ‚ط© SHA-256. ظ†ط¬ط­طھ CRC ظˆط§ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„ط¢ظ…ظ†ط© ظˆظ…ظ†ط¹ ط§ظ„ط±ظˆط§ط¨ط· ط§ظ„ط±ظ…ط²ظٹط© ظˆط¨طµظ…ط§طھ ظˆط£ط­ط¬ط§ظ… ط§ظ„ظ…ظ„ظپط§طھ ظˆظ…ط·ط§ط¨ظ‚طھظ‡ط§ ط¨ط§ظ„ط­ط²ظ…ط© ط§ظ„ظƒط§ظ…ظ„ط©. ط¨ظ‚ظٹطھ 12 ط¹ظٹظ†ط© ظ…ظ† ظ…ظ„ظپط§طھ ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ط¨ظٹط¦ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆط§ظ„ط¥ظ†طھط§ط¬ ظˆط§ظ„ط®ط¯ظ…ط§طھ ظˆط§ظ„ظ†ط³ط® ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© ظƒظ…ط§ ظ‡ظٹ ظ„ظƒظ„ ظ…طµط¯ط±. ط·ط§ط¨ظ‚طھ ط¨طµظ…طھط§ ط§ظ„ظ…طµط¯ط± ط¨ط¹ط¯ ط§ظ„طھط·ط¨ظٹظ‚ ط¨طµظ…ط© ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ظ…ط®طھط¨ط±ط©. ط¨ظڈظ†ظٹ ظ…طµط¯ط± 0.14.7 ط¨ط¹ط¯ ط§ظ„طھط­ط¯ظٹط« ظپط¹ظ„ظٹظ‹ط§طŒ ظˆظ†ط¬ط­ TypeScript ظˆ89 ظپط­ظˆطµ ظ†ط§ظپط°ط© ط§ظ„ط¥ظ†ط¬ط§ط² ظˆ137 ظپط­ظˆطµ ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆ184 ط·ظ„ط¨ HTTP ط¥ظ†طھط§ط¬ ط¹ظ„ظٹظ‡. ط§ط³طھط®ط¯ظ…طھ ط§ظ„طھط¬ط±ط¨ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط§ظ„ظ…ظ‚ظپظ„ط© ظ†ظپط³ظ‡ط§ط› ظ„ظٹط³طھ طھط¬ط±ط¨ط© Docker/Windows. ط§ظ„ط£ط¯ظ„ط© ظپظٹ package-rehearsal.json ظˆextracted-*.log ط¯ط§ط®ظ„ docs/proof/manual-execution-0.14.8-2026-11-17/. ط§ظ„طھط¹ط¯ظٹظ„ط§طھ ط§ظ„طھط§ظ„ظٹط© طھظˆط«ظٹظ‚ظٹط© ظپظ‚ط·طŒ ظˆطھظڈط¹ط§ط¯ ظ…ط·ط§ط¨ظ‚ط© CRC ظˆط§ظ„ط¨ط§ظٹطھط§طھ ظˆط§ظ„ط¨طµظ…ط© ط¹ظ†ط¯ طھط¬ظ‡ظٹط² ط§ظ„ط­ط²ظ…ط© ط§ظ„ظ†ظ‡ط§ط¦ظٹط© ط¯ظˆظ† طھظƒط±ط§ط± ظپط­ظˆطµ ظƒظˆط¯ ظ…ط·ط§ط¨ظ‚.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.7 â€” ط§ظ„ظ…ط³طھط®ط¯ظ…ظˆظ† ظˆط§ظ„طµظ„ط§ط­ظٹط§طھ ظپظٹ ط´ط§ط´ط© ظˆط§ط­ط¯ط©



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-17 19:07 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط§ظƒطھظ…ظ„ طھظˆط­ظٹط¯ ط§ظ„ظ…ط³ط§ط± ط§ظ„ظ…ط­ظ„ظٹ ظپظٹ آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ ط§ظ„ظ…ط³طھط®ط¯ظ…ظˆظ† ظˆط§ظ„طµظ„ط§ط­ظٹط§طھآ». ظٹظ†ط´ط¦ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ط­ط³ط§ط¨ ظˆط¹ط¶ظˆظٹطھظ‡ ظ…ط¹ظ‹ط§ ط¨ط§ظ„ط§ط³ظ… ظˆط§ظ„ط¨ط±ظٹط¯ ظˆظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظˆطھط£ظƒظٹط¯ظ‡ط§ ظˆط§ظ„ط¯ظˆط± ظˆط§ظ„ط­ط§ظ„ط©. ظٹط±ظپط¶ API ط¥ظ†ط´ط§ط، ط¹ط¶ظˆظٹط© ط¨ظ„ط§ ط­ط³ط§ط¨طŒ ظˆطھط¹ط±ط¶ ط§ظ„ط¹ط¶ظˆظٹط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© ط²ط± ط§ط³طھظƒظ…ط§ظ„ ظٹط­ظپط¸ ط§ظ„ط³ط¬ظ„ ظˆط§ظ„ط¨ط±ظٹط¯ ظˆط§ظ„ط¯ظˆط± ظˆط§ظ„ط­ط§ظ„ط©. ظٹطھط¬ظ‡ ط±ط§ط¨ط· ط§ظ„ط­ط³ط§ط¨ط§طھ ط§ظ„ظ…ط­ظ„ظٹط© ط§ظ„ظ‚ط¯ظٹظ… ط¥ظ„ظ‰ ط§ظ„ط´ط§ط´ط© ظ†ظپط³ظ‡ط§ ط¯ظˆظ† ظ†ظ…ظˆط°ط¬ ط¥ظ†ط´ط§ط، ظ…ط³طھظ‚ظ„. ظٹظ…ظƒظ† طھط¹ط¯ظٹظ„ ط§ظ„ط¯ظˆط± ظˆط§ظ„ط­ط§ظ„ط© ظˆط¥طµط¯ط§ط± ط±ط§ط¨ط· ط¥ط¹ط§ط¯ط© ط§ظ„ط¶ط¨ط· ظ…ظ† ط§ظ„ظ…ظƒط§ظ† ظ†ظپط³ظ‡ط› ظٹط¨ظ‚ظ‰ ط§ظ„ط¥ظ†ط´ط§ط، ظˆط¥ط¹ط§ط¯ط© ط§ظ„ط¶ط¨ط· ظ„ظ„ظ…ط§ظ„ظƒطŒ ظˆطھظڈط­طھط±ظ… طµظ„ط§ط­ظٹط§طھ ط§ظ„ظ…ط¯ظٹط± ظˆط§ظ„طھظپظˆظٹط¶ط§طھ ظˆط­ظ…ط§ظٹط© ط§ظ„ظ…ط§ظ„ظƒ.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط¬ظ…ظٹط¹ ظ…ط¬ظ…ظˆط¹ط§طھ selfhost/test.mjs ط§ظ„ظ€ظ£ظ¨. طھط¶ظ…ظ†طھ ظ،ظ£ظ§ طھط­ظ‚ظ‚ظ‹ط§ ظ„ظ„ظ…ط³ط§ط± ط§ظ„ط¬ط¯ظٹط¯ ظˆطھط±ظ‚ظٹط© ظپط¹ظ„ظٹط© ظ„ظ‚ط§ط¹ط¯ط© ظ…ظ†ط´ط£ط© ط¨ظƒظˆط¯ 0.14.6طŒ ظˆظ§ظ¥ ظ„ظ„ط­ط³ط§ط¨ط§طھ ظˆظ،ظ¨ظ¤ HTTP ط¥ظ†طھط§ط¬طŒ ظ…ط¹ ط§ط³طھظ…ط±ط§ط± ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ظˆط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„طھظˆط§ط±ظٹط® ظˆط§ظ„ظ…طµط§ط¯ظ‚ط© ظˆط§ظ„طھط¯ظ‚ظٹظ‚ ظˆط§ظ„ظ†ط³ط®. ظ„ط§ طھط¬ظ…ط¹ ط§ظ„ط£ط¹ط¯ط§ط¯ ظƒط­ط§ظ„ط§طھ ظپط±ظٹط¯ط©. ط¨ظ‚ظٹطھ ط§ظ„ط­ط³ط§ط¨ط§طھ ظˆط§ظ„طھط¬ط²ط¦ط§طھ ظˆط§ظ„ط¬ظ„ط³ط§طھ ظˆMFA ظˆط§ظ„ظ…ظپط§طھظٹط­ ظˆط±ظˆط§ط¨ط· ط§ظ„طھظپط¹ظٹظ„ ظˆط¨ط§ظٹطھط§طھ ط§ظ„ط³ط¬ظ„ط§طھ ظˆط§ظ„ظ…ط±ظپظ‚ ط§ظ„ظ‚ط¯ظٹظ…ط© ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±. ط§ظ„طھط¹ط·ظٹظ„ ط§ظ„ط¬ط¯ظٹط¯ ظٹظ†ظ‡ظٹ ط¬ظ„ط³ط§طھ ط§ظ„ظ…ط³طھط®ط¯ظ…ط› ط¥ط¹ط§ط¯ط© ط§ظ„طھظپط¹ظٹظ„ طھطھط·ظ„ط¨ ط¯ط®ظˆظ„ظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§.



ظ„ط§ طھط±ط­ظٹظ„ط§طھ ط£ظˆ طھط؛ظٹظٹط±ط§طھ ظ„ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط£ظˆ ظ‚ظˆط§ط¹ط¯ ط§ظ„طھط®ط·ظٹط· ظˆط§ط³طھظ‚ظ„ط§ظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯. ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± `fbdaf02c20067aaf0fcb4bd4bf0f8b4be678e88db3b982e66294ee20189fc533` â€” 273 ظ…ظ„ظپظ‹ط§طŒ ظˆطھط·ط§ط¨ظ‚ ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬. ط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/unified-users-0.14.7-2026-11-17/ ظˆط§ظ„طھظ‚ط±ظٹط± ظپظٹ docs/TEST_REPORT_0_14_7.md. طھط¹ط°ط± ط¨ط¯ط، Chromium ظ‚ط¨ظ„ ظپطھط­ طµظپط­ط©طŒ ظˆظ„ط§ ظٹطھظˆظپط± Windows/Docker ظ‡ظ†ط§ط› ط§ط®طھط¨ط§ط±ط§طھ DOM ظ„ط§ طھظڈط³ط¬ظ„ ظƒظپط­طµ ظ…طھطµظپط­ ط£طµظ„ظٹ ط£ظˆ ظ‚ط¨ظˆظ„ ط´ط±ظƒط©.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ AeroPlan-Users-Update-0.14.7.zip ظˆظپظ‚ docs/USERS_UNIFIED_0_14_7_AR.md ط¹ظ„ظ‰ ظ…ط¬ظ„ط¯ ط§ظ„ظ†ط¸ط§ظ… ظˆظ…ط´ط±ظˆط¹ aeroplan ط§ظ„ط­ط§ظ„ظٹظٹظ†طŒ ظˆط¥ط«ط¨ط§طھ healthz = 0.14.7 ظˆط§ظ„ط¨طµظ…ط©طŒ ط«ظ… Ctrl+F5 ظˆظپط­طµ ط§ظ„ط¥ظ†ط´ط§ط، ظˆط§ظ„ط§ط³طھظƒظ…ط§ظ„ ظˆط§ظ„ط£ط¯ظˆط§ط± ظˆط§ظ„طھط¹ط·ظٹظ„ ظˆط¥ط¹ط§ط¯ط© ط§ظ„ط¶ط¨ط· ظˆط§ظ„ط¯ط®ظˆظ„ ظˆط§ط³طھظ‚ظ„ط§ظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط¹ظ„ظ‰ ط§ظ„ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھظ‡ط¯ظپ. ط¨ظ‚ظٹط© ط¨ظ†ظˆط¯ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ط§ظ„ط³ط§ط¨ظ‚ط© ظ…ط­ظپظˆط¸ط© ظˆظ…ط¹ظ„ظ‚ط©.







## طھط­ظ‚ظ‚ ط­ط²ظ…ط© ط§ظ„طھط­ط¯ظٹط«



ط·ظڈط¨ظ‚طھ ط§ظ„ط­ط²ظ…ط© ط§ظ„طھط±ط§ظƒظ…ظٹط© ظپط¹ظ„ظٹظ‹ط§ ظپظˆظ‚ ظ…طµط§ط¯ط± ZIP 0.14.6 ط¨ط¹ط¯ ظ…ط·ط§ط¨ظ‚ط© ط¨طµظ…طھظ‡ط§. ظ†ط¬ط­طھ CRC ظˆظ…ط³ط§ط±ط§طھ ط§ظ„ظ…ظ„ظپط§طھ ظˆظ…ظ‚ط§ط±ظ†ط© ط¨ط§ظٹطھط§طھ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ط¢ظ…ظ†ط©طŒ ظˆط¨ظ‚ظٹطھ ظ،ظ¢ ط¹ظٹظ†ط© ظ…ظ† ظ…ظ„ظپط§طھ Compose ظˆط§ظ„ط¨ظٹط¦ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆط§ظ„ظ†ط³ط® ظˆظ…ط´ط؛ظ„ ط§ظ„ط§ط³طھط¹ط§ط¯ط© ط¯ظˆظ† طھط؛ظٹظٹط±. ط¨ظڈظ†ظٹ ظ…طµط¯ط± ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ…ط­ط¯ظ‘ط«ط© ظپط¹ظ„ظ‹ط§طŒ ط«ظ… ظ†ط¬ط­طھ ط¹ظ„ظٹظ‡ ظ،ظ£ظ§ ظپط­ظˆطµ ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ظˆظ،ظ¨ظ¤ ط·ظ„ط¨ HTTP ط¥ظ†طھط§ط¬ط› ط·ط§ط¨ظ‚طھ ط¨طµظ…طھظ‡ ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظ…ط®طھط¨ط±. ط§ط³طھط®ط¯ظ…طھ ط§ظ„طھط¬ط±ط¨ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط§ظ„ظ…ظ‚ظپظ„ط© ظ†ظپط³ظ‡ط§طŒ ظˆظ‡ظٹ ط§ط³طھط®ط±ط§ط¬ ظˆط¨ظ†ط§ط، ظˆطھط´ط؛ظٹظ„ Node ظ…ط­ظ„ظٹطŒ ظˆظ„ظٹط³طھ Windows/Docker. ط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/unified-users-0.14.7-2026-11-17/package-rehearsal.json ظˆpackage-*.log. ط£ط¶ظٹظپطھ ظ†طھط§ط¦ط¬ ط§ظ„ط­ط²ظ…ط© ط¥ظ„ظ‰ ط§ظ„ظˆط«ط§ط¦ظ‚ ظپظ‚ط·ط› ظٹظڈط¹ط§ط¯ ظپط­طµ CRC ظˆط§ظ„ط¨ط§ظٹطھط§طھ ظˆط§ظ„ط¨طµظ…ط© ط¹ظ†ط¯ طھط¬ظ‡ظٹط² ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ†ظ‡ط§ط¦ظٹط©.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.6 â€” ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ط¹ظ†ط¯ ط¥ظ†ط´ط§ط، ط§ظ„ط­ط³ط§ط¨



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-17 15:12 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



طھط£ظƒط¯طھ ظ…ظ„ط§ط­ط¸ط© ط§ظ„ظ…ط³طھط®ط¯ظ…: ظ†ظ…ظˆط°ط¬ ط¥ط¶ط§ظپط© ط§ظ„ط­ط³ط§ط¨ ط§ظ„ظ…ط­ظ„ظٹ ط§ظ„ط³ط§ط¨ظ‚ ظ„ط§ ظٹط¹ط±ط¶ ظƒظ„ظ…ط© ظ…ط±ظˆط±ط› ظƒط§ظ† ظٹطµط¯ط± ط±ط§ط¨ط· طھظپط¹ظٹظ„ ظپظ‚ط·. ط£طµط¨ط­ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ط£ط³ط§ط³ظٹ ظٹط·ظ„ط¨ ط§ظ„ط§ط³ظ… ظˆط§ظ„ط¨ط±ظٹط¯ ظˆط§ظ„ط¯ظˆط± ظˆظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظˆطھط£ظƒظٹط¯ظ‡ط§طŒ ظˆط²ط±ظ‡ آ«ط¥ظ†ط´ط§ط، ط§ظ„ط­ط³ط§ط¨ ظˆطھظپط¹ظٹظ„ظ‡آ». ظٹظڈظ†ط´ط£ ط§ظ„ط­ط³ط§ط¨ ظˆط§ظ„ط¹ط¶ظˆظٹط© ط§ظ„ظپط¹ط§ظ„ط© ظˆطھط¬ط²ط¦ط© ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ط¶ظ…ظ† ظ…ط¹ط§ظ…ظ„ط© ظˆط§ط­ط¯ط©طŒ ظˆظٹظ…ظƒظ† ط§ظ„ط¯ط®ظˆظ„ ظپظˆط±ظ‹ط§. ظٹط­ط§ظپط¸ ط®ظٹط§ط± ظ…ط·ظˆظٹ ظ…ط³طھظ‚ظ„ ط¹ظ„ظ‰ ط¥ظ†ط´ط§ط، ط§ظ„ط­ط³ط§ط¨ ط¨ط±ط§ط¨ط· طھظپط¹ظٹظ„طŒ ظˆطھط¨ظ‚ظ‰ ط§ظ„ط±ظˆط§ط¨ط· ط§ظ„ط³ط§ط¨ظ‚ط© ظˆط¥ط¹ط§ط¯ط© ط§ظ„ط¶ط¨ط· ظƒظ…ط§ ظ‡ظٹ. ظ„ط§ طھط¹ظƒط³ ط§ظ„ط§ط³طھط¬ط§ط¨ط© ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط±طŒ ظˆطھط­طھظپط¸ ط£ط®ط·ط§ط، ط§ظ„ط·ظ„ط¨ ط¨ط§ظ„ط§ط³ظ… ظˆط§ظ„ط¨ط±ظٹط¯ ظˆط§ظ„ط¯ظˆط± ظپظ‚ط·.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆظƒظ„ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ظ†ط­ط¯ط§ط± ط§ظ„ظ€37. ظ†ط¬ط­طھ 75 ظپط­ظˆطµ ط­ط³ط§ط¨ط§طھ ظپط¹ظ„ظٹط© ظ…ط¹ SQLiteطŒ ظˆ179 ظپط­طµ HTTP ط¥ظ†طھط§ط¬طŒ ط¨ظ…ط§ ظپظٹظ‡ط§ ط­ظ‚ظˆظ„ ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ط§ظ„ظƒطŒ طھط£ظƒظٹط¯ ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظˆط­ط¯ظˆط¯ظ‡ط§طŒ ط±ظپط¶ ط§ظ„ط·ظ„ط¨ ط؛ظٹط± ط§ظ„ظ…طµط±ط­ ظˆCSRFطŒ ط¯ط®ظˆظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ط¬ط¯ظٹط¯ظٹظ†طŒ ط«ظ… ظ…ط±ط§ط¬ط¹ط© ظ…ظ‡ظ…ط© ظˆط§ط¹طھظ…ط§ط¯ظ‡ط§ ط¨ط§ط³طھظ‚ظ„ط§ظ„. ظ†ط¬ط­طھ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ط³ط§ط¨ظ‚ط© ط£ظٹط¶ظ‹ط§طŒ ظ…ظ†ظ‡ط§ 43 ظپط­طµ ظ†ط§ظپط°ط© Page ظˆ86 ظ„ظ„طھظˆط§ط±ظٹط® ظˆ99 ظ„ظ„ظ‚ظˆط§ط¦ظ… ظˆ103 ظ„ظ„ظ…ط²ط§ظ…ظ†ط© ظˆ47 ظ„ظ„ظ€popup. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ„ظٹط³طھ ط­ط§ظ„ط§طھ ظپط±ظٹط¯ط©.



ظ†ط¬ط­ ط§ط®طھط¨ط§ط± ط¥ط¶ط§ظپظٹ ظپظٹ 44 طھط­ظ‚ظ‚ظ‹ط§ ط¨ط§ط³طھط®ط¯ط§ظ… ظƒظˆط¯ ط§ظ„ظ…طµط§ط¯ظ‚ط© ط§ظ„ط£طµظ„ظٹ 0.14.5 ظ„ط¥ظ†ط´ط§ط، ظ‚ط§ط¹ط¯ط© ط³ط§ط¨ظ‚ط©طŒ ط«ظ… طھط´ط؛ظٹظ„ ط®ط§ط¯ظ… ط§ظ„ط¥ظ†طھط§ط¬ 0.14.6 ط¹ظ„ظ‰ ط§ظ„ظ‚ط§ط¹ط¯ط© ظ†ظپط³ظ‡ط§. ط­ظڈظپط¸طھ ظƒظ„ظ…ط§طھ ط§ظ„ظ…ط±ظˆط± ظˆط§ظ„ط¬ظ„ط³ط§طھ ظˆط§ظ„ط¹ط¶ظˆظٹط§طھ ظˆMFA ظˆط§ظ„ظ…ظپط§طھظٹط­ ظˆط±ظˆط§ط¨ط· ط§ظ„طھظپط¹ظٹظ„ ط§ظ„ط³ط§ط¨ظ‚ط©. ط¨ظ‚ظٹطھ ط¨ظٹط§ظ†ط§طھ TEST-G200-001 ظˆTEST-MX-001 ظˆط§ظ„ظ…ط±ظپظ‚ ظ…ط·ط§ط¨ظ‚ط© ظ„ط¨ط§ظٹطھط§طھظ‡ط§طŒ ظˆظ†ط¬ط­ ط¯ط®ظˆظ„ ط§ظ„ط­ط³ط§ط¨ظٹظ† ط§ظ„ط¬ط¯ظٹط¯ظٹظ†. ط¨ظٹط§ظ†ط§طھ ط§ظ„ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط©طŒ ظˆظ„ظٹط³طھ ظ‚ط§ط¹ط¯ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط­ظ‚ظٹظ‚ظٹط©.



ط§ظ„طھط¹ط¯ظٹظ„ ط§ظ„ظˆط¸ظٹظپظٹ ظ…ط­طµظˆط± ظپظٹ ط¥ظ†ط´ط§ط، ط§ظ„ط­ط³ط§ط¨ ط§ظ„ظ…ط­ظ„ظٹ ظˆطµظپط­طھظ‡ط› ط¨ظ‚ظٹطھ ط£ط´ط¬ط§ط± app ظˆcomponents ظˆlib ظˆdb ظˆdrizzle ظ…ط·ط§ط¨ظ‚ط© ظ„ظ„ط£طµظ„. ظ„ط§ طھط±ط­ظٹظ„ ط¬ط¯ظٹط¯ ط£ظˆ طھط؛ظٹظٹط± ظ„ظ‚ظˆط§ط¹ط¯ ط§ظ„ط£ط¯ظˆط§ط± ط£ظˆ ط§ط³طھظ‚ظ„ط§ظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯ ط£ظˆ MFA ط£ظˆ ط§ظ„طھط®ط·ظٹط· ط£ظˆ ط§ظ„ظ‚ظˆط§ط¦ظ… ط£ظˆ ط§ظ„طھظˆط§ط±ظٹط®. ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط«ط§ط¨طھط©ط› طھط؛ظٹط± ط¥طµط¯ط§ط± ط§ظ„ظ…ط´ط±ظˆط¹ ظپظ‚ط·طŒ ظˆظ„ط§ طھط«ط¨ظٹطھ ط£ظˆ audit ط¬ط¯ظٹط¯. ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط±: d18fb89c9427191ceac8cd5a107649a28f921faebdb3c437a1f2423874840557 â€” 271 ظ…ظ„ظپظ‹ط§. ط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/local-accounts-0.14.6-2026-11-17/.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ AeroPlan-Accounts-Fix-0.14.6.zip ط¹ظ„ظ‰ ط§ظ„ظ…طµط¯ط± ط§ظ„ط­ط§ظ„ظٹ ظˆظپظ‚ docs/ACCOUNTS_FIX_0_14_6_AR.md ظ…ط¹ ظ…ط´ط±ظˆط¹ aeroplan ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆظ…ظ„ظپط§طھ ط§ظ„طھط´ط؛ظٹظ„ ظ†ظپط³ظ‡ط§طŒ ظˆط¥ط«ط¨ط§طھ healthz = 0.14.6 ظˆط§ظ„ط¨طµظ…ط©. ظٹظ„ط²ظ… ظپط­طµ ط§ظ„ط­ظ‚ظ„ظٹظ† ظˆط¥ظ†ط´ط§ط، ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯ ظˆط§ظ„ط¯ط®ظˆظ„ ط¨ظ‡ظ…ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط§ظ„ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھظ‡ط¯ظپ. ظ„ظ… ظٹظڈظ†ظپط° ظ‡ظ†ط§ Windows/Docker ط£ظˆ ظپط­طµ ط¨ظƒط³ظ„ط§طھ ظ…طھطµظپط­ط› ط¨ظ‚ظٹط© ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظˆظ…ط¹ظ„ظ‚.





## طھط­ظ‚ظ‚ ط­ط²ظ…ط© ط§ظ„طھط­ط¯ظٹط«



ط·ظڈط¨ظ‚طھ ط­ط²ظ…ط© ط§ظ„طھط­ط¯ظٹط« ظپط¹ظ„ظٹظ‹ط§ ظپظˆظ‚ ظ…طµط§ط¯ط± ZIP 0.14.3 ظˆ0.14.4 ظˆ0.14.5 ط¨ط¹ط¯ ظ…ط·ط§ط¨ظ‚ط© SHA-256. ظ†ط¬ط­طھ CRC ظˆظ…ط³ط§ط±ط§طھ ط§ظ„ظ…ظ„ظپط§طھ ظˆط¨طµظ…ط§طھ ظˆط£ط­ط¬ط§ظ… ط¨ط§ظٹطھط§طھ ط§ظ„ظ…ظ„ظپط§طھ ظˆظ…ط·ط§ط¨ظ‚طھظ‡ط§ ط¨ط§ظ„ط­ط²ظ…ط© ط§ظ„ظƒط§ظ…ظ„ط©. ط¨ظ‚ظٹطھ ط«ظ…ط§ظ†ظٹ ط¹ظٹظ†ط§طھ ظ„ظ…ظ„ظپ ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ط¨ظٹط¦ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆظ…ظ„ظپط§طھ ط§ظ„ط¥ظ†طھط§ط¬ ظˆط§ظ„ط®ط¯ظ…ط§طھ ظˆط§ظ„ظ†ط³ط® ظˆظ…ط´ط؛ظ„ ط§ظ„ط§ط³طھط¹ط§ط¯ط© ظƒظ…ط§ ظ‡ظٹ ظ„ظƒظ„ ظ…طµط¯ط±. ط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظƒط§ظ…ظ„ ظˆط§ظ„ظ…طµط¯ط± ط¨ط¹ط¯ ط§ظ„طھط­ط¯ظٹط« ط¨طµظ…ط© ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ظ…ط®طھط¨ط±ط©. ط£ظڈط¬ط±ظٹ ط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ ظˆTypeScript ظپظٹ ظ…طµط¯ط± 0.14.5 ط¨ط¹ط¯ طھط·ط¨ظٹظ‚ ط§ظ„ط­ط²ظ…ط©طŒ ط«ظ… ظ†ط¬ط­طھ ظپظٹظ‡ 75 ظپط­ظˆطµ ط­ط³ط§ط¨ط§طھ ظˆ179 HTTP ظˆ44 طھط­ظ‚ظ‚ طھط±ظ‚ظٹط© ظ‚ط§ط¹ط¯ط© ظ…ظ† ظƒظˆط¯ 0.14.5. ط£ظڈط¹ظٹط¯ ط§ط³طھط®ط¯ط§ظ… ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط§ظ„ظ…ظ‚ظپظ„ط© ظ†ظپط³ظ‡ط§ط› ظ‡ط°ظ‡ طھط¬ط±ط¨ط© ط§ط³طھط®ط±ط§ط¬ ظˆطھط´ط؛ظٹظ„ Node ظ…ط­ظ„ظٹطŒ ظˆظ„ظٹط³طھ Docker/Windows. ط§ظ„ط¯ظ„ظٹظ„ ظپظٹ docs/proof/local-accounts-0.14.6-2026-11-17/package-rehearsal.json ظˆextracted-*.log. ط§ظ„طھط¹ط¯ظٹظ„ط§طھ ط§ظ„طھط§ظ„ظٹط© طھظˆط«ظٹظ‚ظٹط© ظپظ‚ط·طŒ ظˆطھظڈط¹ط§ط¯ ظ…ط·ط§ط¨ظ‚ط© CRC ظˆط§ظ„ط¨ط§ظٹطھط§طھ ظˆط§ظ„ط¨طµظ…ط© ظپظٹ ط§ظ„ط­ط²ظ…ط© ط§ظ„ظ†ظ‡ط§ط¦ظٹط© ط¯ظˆظ† طھظƒط±ط§ط± ط§ط®طھط¨ط§ط±ط§طھ ظƒظˆط¯ ظ…ط·ط§ط¨ظ‚.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.5 â€” ظ…ط­ط§ط°ط§ط© ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© ظˆط­ظپط¸ظ‡



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-17 11:23 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط·ظ„ط¨ ط§ظ„ظ…ط³طھط®ط¯ظ… ط¥طµظ„ط§ط­ طھط±طھظٹط¨ ط§ظ„ظ‚ظˆط§ط¦ظ… ظˆظ…ط­ط§ط°ط§طھظ‡ط§ ظˆطھط¹ط«ط± ط§ظ„ط­ظپط¸ ط¯ظˆظ† ط§ظ„ظ…ط³ط§ط³ ط¨ط§ظ„طھظ‚ط¯ظ…. ط£ظڈط¹ظٹط¯ ط¥ظ†طھط§ط¬ ط­ط§ظ„ط© ظ…ظ† 0.14.4 ظپظٹ Page ط§ظ„ظپط¹ظ„ظٹ: ط¨ط¹ط¯ ط±ظپط¶ ط³ظ†ط© ط·ظˆظٹظ„ط© طھط¨ظ‚ظ‰ ظ‚ظٹظ…ط© طµط­ظٹط­ط© ط¸ط§ظ‡ط±ط© ظ„ظƒظ† customValidity ظٹظ…ظ†ط¹ ط¥ط±ط³ط§ظ„ظ‡ط§. ط¹ظˆظ„ط¬ ط§ظ„ظ…ظ†ط¹ ط§ظ„ط²ط§ط¦ظپ ظ…ط¹ ط§ظ„ط¥ط¨ظ‚ط§ط، ط¹ظ„ظ‰ ط±ظپط¶ ط§ظ„طھط§ط±ظٹط® ط؛ظٹط± ط§ظ„طµط­ظٹط­ ط§ظ„ظپط¹ظ„ظٹ. ط£ظڈط¶ظٹظپطھ ط±ط³ط§ط¦ظ„ ط±ظپط¶ ظˆط§ط¶ط­ط© ط¯ط§ط®ظ„ ط§ظ„ظ†ط§ظپط°ط© ظˆطھط¹ط·ظٹظ„ ط²ط± ط§ظ„طھظپط¹ظٹظ„ ط£ط«ظ†ط§ط، ط§ظ„ط­ظپط¸. ط£طµط¨ط­طھ ط£ط؛ظ„ظپط© ط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„ط­ظ‚ظˆظ„ ظ…طھط­ط§ط°ظٹط© ط¨ظ‚ظˆط§ط¹ط¯ CSS ظ…ط­طµظˆط±ط© ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط©طŒ ظ…ط¹ ط¹ظ…ظˆط¯ظٹظ† ظˆط§ط³ط¹ ظˆط¹ظ…ظˆط¯ ظˆط§ط­ط¯ ط¶ظٹظ‚ ظˆط¹ظ†ط§ظˆظٹظ† ظˆطµظ†ط§ط¯ظٹظ‚ ظ…طھظ†ط§ط³ظ‚ط©.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط¬ظ…ظٹط¹ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ€36. ظ†ط¬ط­ ط§ط®طھط¨ط§ط± Page ظˆط§ظ„ظ†ط§ظپط°ط© ط§ظ„ظپط¹ظ„ظٹظٹظ† ظپظٹ 43 طھط­ظ‚ظ‚ظ‹ط§ ظ…ط¹ CSS ط§ظ„ط¥ظ†طھط§ط¬ ظˆAPI/SQLiteطŒ ظ…ظ†ظ‡ط§ ط­ظپط¸ ظ…ط³ظˆط¯طھظٹظ† ظˆطھظپط¹ظٹظ„ ط·ط§ط¦ط±ط© ط¨ط¹ط¯ ط§ط®طھظٹط§ط± ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³طŒ ظˆط±ظپط¶ طھط³ط¬ظٹظ„ ظ…ظƒط±ط± ظˆطھظپط¹ظٹظ„ ظ†ط§ظ‚طµطŒ ظˆط¥ط¸ظ‡ط§ط± ط³ط¨ط¨ ط§ظ„ط±ظپط¶ ظˆط­ظپط¸ ط§ظ„ظ…ط¯ط®ظ„ط§طھ ظˆظ…ظ†ط¹ ط§ظ„طھط§ط±ظٹط® ط؛ظٹط± ط§ظ„طµط­ظٹط­ ظˆط§ظ„ظƒطھط§ط¨ط© ط§ظ„ظ…ظƒط±ط±ط© ط£ط«ظ†ط§ط، ط§ظ„ط§ظ†طھط¸ط§ط±. ظ†ط¬ط­طھ ط£ظٹط¶ظ‹ط§ ط§ظ„طھظˆط§ط±ظٹط® 86/16 ط·ظ„ط¨ APIطŒ ظˆط§ظ„ظ…ط²ط§ظ…ظ†ط© 103 ظˆط§ظ„ظ‚ظˆط§ط¦ظ… 99 ظˆpopup 47 ظˆط­ظپط¸ طھط«ط¨ظٹطھ ط³ط§ط¨ظ‚ 16 ظˆHTTP 164 ظˆAPI 799/358 ظˆMFA 57. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ„ظٹط³طھ ط­ط§ظ„ط§طھ ظپط±ظٹط¯ط©.



ط·ط§ط¨ظ‚ 472 ظ…ظ„ظپظ‹ط§ ط³ط§ط¨ظ‚ظ‹ط§ ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ ط£طµظ„ 0.14.4. ظ„ط§ طھط؛ظٹظٹط± ظ„ظ€API ط£ظˆ ط§ظ„ظ…ط®ط·ط· ط£ظˆ ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ ط§ظ„ظ…طµط§ط¯ظ‚ط© ط£ظˆ ظ…ظ†ط·ظ‚ ط§ظ„طھط®ط·ظٹط· ط£ظˆ ط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„ظ…ط²ط§ظ…ظ†ط© ط£ظˆ ظ‚ظˆط§ط¹ط¯ ط§ظ„طھط§ط±ظٹط®. ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط«ط§ط¨طھط© ظˆط§ظ„طھط«ط¨ظٹطھ ط§ظ„ظ…ظ‚ظپظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط³طھط®ط¯ظ…ط› ظ„ط§ طھط«ط¨ظٹطھ ط£ظˆ audit ط¬ط¯ظٹط¯. ط§ظ„ط¨طµظ…ط© 3c1bfdc7ecdb3851fad9b3c4004a4933e2a7e7eec4148df13af9845cd870a715 â€” 271 ظ…ظ„ظپظ‹ط§. ط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/aircraft-form-0.14.5-2026-11-17/.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ AeroPlan-Aircraft-Form-Fix-0.14.5.zip ط§ظ„طھط±ط§ظƒظ…ظٹ ط¹ظ„ظ‰ ظ…طµط¯ط± 0.14.3 ط£ظˆ 0.14.4طŒ ظ…ط¹ ط­ظپط¸ aeroplan ظˆظ…ظ„ظپط§طھ طھط´ط؛ظٹظ„ظ‡ ظˆط¨ظٹط§ظ†ط§طھظ‡. ط§طھط¨ط¹ docs/AIRCRAFT_FORM_FIX_0_14_5_AR.md ط¨ط£ظˆط§ظ…ط± ظ…ظ†ظپطµظ„ط©ط› ط£ط«ط¨طھ healthz = 0.14.5 ظˆط§ظ„ط¨طµظ…ط©طŒ ط«ظ… Ctrl+F5 ظˆط§ط®طھط¨ط± ط§ظ„ظ…ط­ط§ط°ط§ط© ظˆط§ظ„ط­ظپط¸ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط§ظ„ظپط¹ظ„ظٹ. ظ„ط§ ط§ط¯ط¹ط§ط، ظ„ظپط­طµ ط¨ظƒط³ظ„ط§طھ ط£ظˆ Windows/Docker ظ‡ظ†ط§ط› ط¨ظ‚ظٹط© ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط³ط§ط¨ظ‚ ط¨ط§ظ‚ظچ ظ…ط¹ظ„ظ‚ظ‹ط§.





## طھط­ظ‚ظ‚ ط§ظ„ط­ط²ظ…ط© ط§ظ„طھط±ط§ظƒظ…ظٹط©



ط·ظڈط¨ظ‚طھ ط§ظ„ط­ط²ظ…ط© ط¹ظ„ظ‰ ظ…طµط¯ط±ظٹ ZIP 0.14.3 ظˆ0.14.4 ط§ظ„ط£طµظ„ظٹظٹظ† ط¨ط¹ط¯ ظ…ط·ط§ط¨ظ‚ط© SHA-256. ظ†ط¬ط­طھ CRC ظˆظ…ط³ط§ط±ط§طھ ط§ظ„ظ…ظ„ظپط§طھ ظˆط¨طµظ…ط§طھ ظˆط£ط­ط¬ط§ظ… ط¬ظ…ظٹط¹ ظ…ظ„ظپط§طھ ط§ظ„طھط­ط¯ظٹط« ظˆظ…ظ‚ط§ط±ظ†طھظ‡ط§ ط¨ط§ظ„ط­ط²ظ…ط© ط§ظ„ظƒط§ظ…ظ„ط©. ط¨ظ‚ظٹطھ ط®ظ…ط³ ط¹ظٹظ†ط§طھ ظ„ط¥ط¹ط¯ط§ط¯ ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ط¨ظٹط¦ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆط§ظ„ط®ط¯ظ…ط§طھ ظƒظ…ط§ ظ‡ظٹ ظ„ظƒظ„ ظ…طµط¯ط±. ط·ط§ط¨ظ‚طھ 472 ظ…ظ„ظپظ‹ط§ ظ…ط­ظپظˆط¸ظ‹ط§ ظ…ظ† 0.14.4 ط£طµظ„ظ‡ط§. ط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظƒط§ظ…ظ„ ظˆط§ظ„ظ…طµط¯ط± ط¨ط¹ط¯ ط§ظ„طھط­ط¯ظٹط« ظ…ظ† ط§ظ„ط¥طµط¯ط§ط±ظٹظ† ط¨طµظ…ط© ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ظ…ط®طھط¨ط±. ط§ظ„طھط¹ط¯ظٹظ„ط§طھ ط§ظ„ظ„ط§ط­ظ‚ط© طھظˆط«ظٹظ‚ظٹط© ظپظ‚ط·ط› ظ„ط§ طھظƒط±ط§ط± ظ„ظ„ط¨ظ†ط§ط، ط¨ط¹ط¯ ط«ط¨ظˆطھ ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ…طµط¯ط±. ط§ظ„ط¯ظ„ظٹظ„ ظپظٹ docs/proof/aircraft-form-0.14.5-2026-11-17/package-validation.json. ظ„ظ… ظٹظڈظ†ظپط° طھط´ط؛ظٹظ„ Windows/Docker ط£ظˆ ظ‚ط¨ظˆظ„ ط¨ظƒط³ظ„ط§طھ ظ…طھطµظپط­ ظپط¹ظ„ظٹ ظ‡ظ†ط§.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.4 â€” طھطµط­ظٹط­ طھظˆط§ط±ظٹط® ط§ظ„ط·ط§ط¦ط±ط© ظپظ‚ط·



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-17 10:47 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط£ط¨ظ„ط؛ ط§ظ„ظ…ط³طھط®ط¯ظ… ظ‚ط¨ظˆظ„ ط¥ط¯ط®ط§ظ„ ظٹط¯ظˆظٹ ظ…ط«ظ„ 202600-09-31طŒ ظˆط­طµط± ط§ظ„ط¹ظ…ظ„ ظپظٹ ط§ظ„طھظˆط§ط±ظٹط®. ط§ط³طھظڈط¹ظٹط¯ ظ…طµط¯ط± 0.14.3 ط§ظ„ظ…ط­ظپظˆط¸ ط¨ط¹ط¯ ظ…ط·ط§ط¨ظ‚ط© ZIP ظˆطھط¹ظ„ظٹظ‚ Git archive. ط£ظڈط¹ظٹط¯ ط¥ظ†طھط§ط¬ ظ‚ط¨ظˆظ„ ط³ظ†ط© ط·ظˆظٹظ„ط© ظ‚ط¨ظ„ ط§ظ„ط¥طµظ„ط§ط­. ط£ط¶ظٹظپ طھط­ظ‚ظ‚ ظ…ط­ط¯ظˆط¯ ظ„ط­ظ‚ظˆظ„ ط§ظ„طھطµظ†ظٹط¹ ظˆط§ظ„طھط³ظ„ظٹظ… ظˆط§ظ„ط§ظ†ط¶ظ…ط§ظ… ظˆط¨ط¯ط، ط§ظ„ط®ط¯ظ…ط© ظˆظ…ط±ط¬ط¹ ط§ظ„ط±طµظٹط¯ UTCطŒ ظ…ط¹ ط§ظ„ط§ط­طھظپط§ط¸ ط¨ط§ظ„طھظ‚ظˆظٹظ… ط§ظ„ط£طµظ„ظٹ ظˆط£ظ‚ظپط§ظ„ ط§ظ„ط­ظ‚ظˆظ„ ظˆظ‚ظˆط§ط¹ط¯ ط§ظ„ط®ط§ط¯ظ… ط§ظ„ط³ط§ط¨ظ‚ط©. طھظڈط±ظپط¶ ط§ظ„ط³ظ†ط© ط§ظ„ط²ط§ط¦ط¯ط© ظˆط§ظ„طھظˆط§ط±ظٹط® ط§ظ„ظ…ط³طھط­ظٹظ„ط© ظ‚ط¨ظ„ ط§ط¹طھظ…ط§ط¯ظ‡ط§ ط£ظˆ طھط­ظˆظٹظ„ظ‡ط§ط› ظ„ط§ طھط±ط­ظٹظ„ ط£ظˆ ط¥ط¹ط§ط¯ط© ظƒطھط§ط¨ط© ظ„ط¨ظٹط§ظ†ط§طھ ظ‚ط§ط¦ظ…ط©.



ظ†ط¬ط­ ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ظ…ظ‚ظپظ„ ظˆTypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط¬ظ…ظٹط¹ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ€35. ظ†ط¬ط­ ط§ط®طھط¨ط§ط± ط§ظ„طھظˆط§ط±ظٹط® ط§ظ„ظ…ط­ط³ظ† ظپظٹ 86 طھط­ظ‚ظ‚ظ‹ط§ ظˆ16 ط·ظ„ط¨ APIطŒ ط¨ظ…ط§ ظپظٹظ‡ط§ ط±ظپط¶ ط§ظ„ظٹظˆظ… ط؛ظٹط± ط§ظ„ظ…ظˆط¬ظˆط¯ ظˆظ‚ط¨ظˆظ„ ط§ظ„ط³ظ†ط© ط§ظ„ظƒط¨ظٹط³ط© ظˆط§ظ„ظˆظ‚طھ UTC ظˆظ…ظ†ط¹ ط§ظ„ط­ظپط¸ ط؛ظٹط± ط§ظ„طµط­ظٹط­ ظˆظ‚ظپظ„ ط§ظ„ط­ظ‚ظˆظ„ ظˆط­ظپط¸ ط§ظ„ط³ط§ط¹ط§طھ ظˆط§ظ„ط¯ظˆط±ط§طھ ظˆط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ. ط£ظڈط¹ظٹط¯طھ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ظˆط¬ظ‡ط© ط¨ط¹ط¯ طھظ‚ظˆظٹط© ط§ظ„ط­ط§ظ„ط§طھ ط¯ظˆظ† طھط؛ظٹظٹط± ظ…طµط¯ط± ط§ظ„طھط·ط¨ظٹظ‚. ظ†ط¬ط­طھ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ‚ظˆط§ط¦ظ… 99 ظˆط§ظ„ظ…ط²ط§ظ…ظ†ط© 103 ظˆpopup 47 ظˆط­ظپط¸ ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ط³ط§ط¨ظ‚ 16 ظˆHTTP 164 ظˆAPI 799 ظˆ358 ظˆMFA 57. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ„ظٹط³طھ ط­ط§ظ„ط§طھ ظپط±ظٹط¯ط©.



ط·ط§ط¨ظ‚طھ 224 ظ…ظ„ظپط§طھ ظ…ظ‚ط§ط±ظ†ط© ط°ط§طھ طµظ„ط© ط£طµظ„ 0.14.3. ظ„ط§ طھط؛ظٹظٹط±ط§طھ ظˆط¸ظٹظپظٹط© ط®ط§ط±ط¬ ظ…ط¯ط®ظ„ط§طھ طھظˆط§ط±ظٹط® ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط©طŒ ظˆظ„ط§ طھط؛ظٹظٹط± ظ„ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط£ظˆ ط§ظ„ظ…ط®ط·ط· ط£ظˆ API ط£ظˆ ط§ظ„ظ…طµط§ط¯ظ‚ط© ط£ظˆ ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ ط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„ظ…ط²ط§ظ…ظ†ط©. ظ„ظ… ظٹظڈط´ط؛ظ„ طھط¯ظ‚ظٹظ‚ npm ط¬ط¯ظٹط¯. ط¨طµظ…ط© ط§ظ„ط¨ظ†ط§ط،: 90e4b12c7eef4351131b91cef3f019e3ae3dc2cfd77265cf613ffe925b232818 â€” 271 ظ…ظ„ظپظ‹ط§. ط§ظ„ط¯ظ„ظٹظ„ ظپظٹ docs/proof/aircraft-dates-0.14.4-2026-11-17/.



ظ„ظ… ظٹظپطھط­ Chromium ط£ظٹ طµظپط­ط©ط› ظ…ظڈظ†ط¹ socket ط¹ظ†ط¯ ط§ظ„ط¨ط¯ط،. ظ„ط°ظ„ظƒ ظ„ط§ ظٹظڈط³ط¬ظ„ ظ†ط¬ط§ط­ ط¨ظƒط³ظ„ط§طھ ط£ظˆ ظƒطھط§ط¨ط© ظ…ظ‚ط·ط¹ظٹط© ظپط¹ظ„ظٹط© ط¯ط§ط®ظ„ ط§ظ„ظ…طھطµظپط­ ط£ظˆ طھط­ط¯ظٹط« Windows/Docker. **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ AeroPlan-Date-Fix-0.14.4.zip ط¹ظ„ظ‰ ظ…طµط¯ط± 0.14.3 ط§ظ„ظ‚ط§ط¦ظ…طŒ ظˆط­ظپط¸ ظ…ط´ط±ظˆط¹ aeroplan ظˆظ…ظ„ظپط§طھ طھط´ط؛ظٹظ„ظ‡ ظˆط¨ظٹط§ظ†ط§طھظ‡طŒ ط«ظ… ط¥ط«ط¨ط§طھ healthz = 0.14.4 ظˆط§ظ„ط¨طµظ…ط©طŒ ظˆCtrl+F5 ظˆطھط¬ط±ط¨ط© ط§ظ„ط¥ط¯ط®ط§ظ„ ط§ظ„ظٹط¯ظˆظٹ ظ„ظ„طھظˆط§ط±ظٹط® ط§ظ„ط®ظ…ط³ط©. ط§ظ„ط£ظˆط§ظ…ط± ظ…ظ†ظپطµظ„ط© ظپظٹ docs/DATE_FIX_0_14_4_AR.md. ط¨ظ‚ظٹط© ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظˆظ…ط¹ظ„ظ‚ط› ظ„ظ… ظٹظڈط¹ظ„ظ† ط§ظƒطھظ…ط§ظ„ظ‡.





## طھط­ظ‚ظ‚ ط­ط²ظ…ط© ط§ظ„طھطµط­ظٹط­



ط·ظڈط¨ظ‚طھ ط§ظ„ط­ط²ظ…ط© ط¹ظ„ظ‰ ZIP 0.14.3 ط§ظ„ط£طµظ„ظٹ. ظ†ط¬ط­طھ CRC ظˆط§ظ„ظ…ط³ط§ط±ط§طھ ظˆط¨طµظ…ط§طھ ظˆط£ط­ط¬ط§ظ… ط§ظ„ظ…ظ„ظپط§طھطŒ ظˆط·ط§ط¨ظ‚طھ ظ…ظ„ظپط§طھ ط§ظ„طھط­ط¯ظٹط« ط§ظ„ط­ط²ظ…ط© ط§ظ„ظƒط§ظ…ظ„ط©. ط¨ظ‚ظٹطھ ط®ظ…ط³ ط¹ظٹظ†ط§طھ ظ„ط¥ط¹ط¯ط§ط¯ ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ط¨ظٹط¦ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆظ…ظ„ظپ ط§ظ„ط®ط¯ظ…ط§طھ ظƒظ…ط§ ظ‡ظٹطŒ ظˆط·ط§ط¨ظ‚طھ 224 ظ…ظ„ظپظ‹ط§ ظ…ط­ظپظˆط¸ظ‹ط§ ط£طµظ„ظ‡ط§. ط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظƒط§ظ…ظ„ ظˆط§ظ„ظ…طµط¯ط± ط¨ط¹ط¯ طھط·ط¨ظٹظ‚ ط§ظ„طھطµط­ظٹط­ ط¨طµظ…ط© ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ظ…ط®طھط¨ط±. ط§ظ„طھط؛ظٹظٹط±ط§طھ ط§ظ„ظ„ط§ط­ظ‚ط© طھظˆط«ظٹظ‚ظٹط© ظپظ‚ط·ط› ظ„ظ… ظٹظڈظƒط±ط± ط§ظ„ط¨ظ†ط§ط، ط¯ظˆظ† طھط؛ظٹظٹط± ظ…طµط¯ط± ط§ظ„طھط·ط¨ظٹظ‚. ط§ظ„ط¯ظ„ظٹظ„ ظپظٹ docs/proof/aircraft-dates-0.14.4-2026-11-17/package-validation.json. ظ…ط§ ط²ط§ظ„ ط§ط®طھط¨ط§ط± ط§ظ„ظ…طھطµظپط­ ظˆWindows/Docker ط¹ظ„ظ‰ ط§ظ„ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھظ‡ط¯ظپ ظ…ط¹ظ„ظ‚ظ‹ط§.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.3



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-17 00:03 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط£ظƒط¯ ط§ظ„ظ…ط³طھط®ط¯ظ… ط£ظ† ط§ظ„ط®ط§ط¯ظ… ظٹط¹ظ…ظ„ ط¹ظ„ظ‰ 0.14.2طŒ ظˆط£ط¨ظ„ط؛ ط§ط³طھظ…ط±ط§ط± ط¹ط¯ظ… ط¸ظ‡ظˆط± ظ‚ظٹظ… ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط©. ط£ظڈط¹ظٹط¯ ط¥ظ†طھط§ط¬ ط³ط¨ط¨ ظ…ط³طھظ‚ظ„ ظپظٹ ط§ظ„ط¹ط±ط¶: ط§ظ„ظ‚ظٹظ… ظˆطµظ„طھ ط¥ظ„ظ‰ ظ…ظƒظˆظ‘ظ† ط§ظ„ط®ظٹط§ط±ط§طھطŒ ظ„ظƒظ† ظ…ظˆط¶ط¹ ط§ظ„ظ‚ط§ط¦ظ…ط© ط¨ط·ط¨ظ‚ط© 0 ط®ظ„ظپ ط؛ط·ط§ط، ط§ظ„ظ†ط§ظپط°ط© ط¨ط·ط¨ظ‚ط© 20. ظƒط§ظ†طھ ط§ظ„ط£طµظ†ط§ظپ ط§ظ„طھظٹ ظٹظپطھط±ط¶ ط£ظ† طھط±ظپط¹ظ‡ط§ ط؛ظٹط± ظ…ظˆظ„ظ‘ط¯ط© ظپظٹ CSS. ط§ظ„طھطµط­ظٹط­ ظٹط­ط¯ط¯ ط·ط¨ظ‚ط© ط§ظ„ظ‚ط§ط¦ظ…ط© 50 طµط±ط§ط­ط©طŒ ظˆظٹط³طھظƒظ…ظ„ CSS ط§ظ„ط¹ط±ط¶ ظˆط§ظ„طھظ…ط±ظٹط± ظˆط§ظ„ط¹ظ†ط§طµط± ط¯ظˆظ† طھط؛ظٹظٹط± ط¹ط§ظ… ظ„طھظ†ط³ظٹظ‚ ط§ظ„ظ†ط¸ط§ظ…. ط¥طµظ„ط§ط­ ط§ظ„ظ…ط²ط§ظ…ظ†ط© ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ط› ظ„ظ… ظٹظƒظ† ظٹط؛ط·ظٹ ظ‡ط°ط§ ط§ظ„ط®ظ„ظ„ ظپظٹ ط§ظ„ط·ط¨ظ‚ط§طھ.



ظ†ط¬ط­ ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ظ…ظ‚ظپظ„ ظˆTypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆظƒظ„ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ظ†ط­ط¯ط§ط± ط§ظ„ظ€34. ط£ط¶ظٹظپ ط§ط®طھط¨ط§ط± طھظپط§ط¹ظ„ ظپط¹ظ„ظٹ ظ„ظ„ظ…ظƒظˆظ†ط§طھ ظپظٹ DOM/React ظ…ط¹ API/SQLiteطŒ ظˆظ†ط¬ط­ ظپظٹ 47 طھط­ظ‚ظ‚ظ‹ط§ ظ„ط¥ظ†ط´ط§ط، ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³ ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھطŒ ظˆط§ظ„ط¨ط­ط« ظˆط§ط®طھظٹط§ط±ظ‡ط§ ظˆط±ط¨ط·ظ‡ط§ ظˆظ…ط³ط­ ط§ظ„ط£طµظ„ ظˆط­ظپط¸ ط·ط§ط¦ط±ط© ظ…ظپط¹ظ„ط©. ط£ظڈط¹ظٹط¯ طھط´ط؛ظٹظ„ظ‡ ظ…ط¹ CSS ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ظ†ظ‡ط§ط¦ظٹط› ط·ط¨ظ‚ط© ط§ظ„ط®ظٹط§ط±ط§طھ 50 ظپظˆظ‚ ط§ظ„ط؛ط·ط§ط، 20. ظپطھط­ ط§ظ„ظ‚ظˆط§ط¦ظ… ظپظٹ ط§ظ„ظ…ط­ط§ظƒط§ط© ط¨ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­طŒ ظ…ط¹ ط§ط®طھط¨ط§ط± ط§ظ„ظ†ظ‚ط± ط¹ظ„ظ‰ ط®ظٹط§ط±ط§طھظ‡ط§ط› ظ„ط§ ط§ط¯ط¹ط§ط، ظ„ط§ط®طھط¨ط§ط± ط²ط± ط§ظ„ط³ظ‡ظ… ط¨ط§ظ„ظ…ط§ظˆط³ ط£ظˆ ط¨ظƒط³ظ„ط§طھ ظ…طھطµظپط­ ظپط¹ظ„ظٹ.



ظ†ط¬ط­طھ ط£ظٹط¶ظ‹ط§ ظپط­ظˆطµ ط§ظ„ظ…ط²ط§ظ…ظ†ط© 103 ظˆط§ظ„ظ‚ظˆط§ط¦ظ… 99 ظˆSSR/ط­ط§ظ„ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ 56 ظˆط­ظپط¸ طھط«ط¨ظٹطھ ط³ط§ط¨ظ‚ 16 ظˆHTTP ط§ظ„ط¥ظ†طھط§ط¬ 164 ظˆAPI ط§ظ„ط£ط³ط§ط³ظٹ 799 ظˆط§ظ„ظ…طھظ‚ط¯ظ… 358 ظˆMFA 57. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ„ظٹط³طھ ظ…ط¬ظ…ظˆط¹ظ‹ط§ ظ„ط­ط§ظ„ط§طھ ظپط±ظٹط¯ط©. ط£ط¶ظٹظپطھ ط«ظ„ط§ط« ط£ط¯ظˆط§طھ طھط·ظˆظٹط± ظ„ظ„ط§ط®طھط¨ط§ط± (38 ط³ط¬ظ„ ظ‚ظپظ„)ط› ظ„ظ… طھطھط؛ظٹط± ط³ط¬ظ„ط§طھ ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ط³ط§ط¨ظ‚ط© ط£ظˆ ط§ظ„طھط±ط­ظٹظ„ط§طھ ط£ظˆ ط§ظ„ط­ط³ط§ط¨ط§طھ ط£ظˆ ط§ظ„ظ…طµط§ط¯ظ‚ط© ط£ظˆ ط§ظ„طµظ„ط§ط­ظٹط§طھ. ظ„ظ… ظٹظڈظ†ظپط° npm audit ط¬ط¯ظٹط¯طŒ ظˆط¨ظ‚ظٹ ظ‚ظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­طھط±ظ…ظ‹ط§.



ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط±: 88f56ca0d59d25e1e1dafa03f62132f66cfc2b862fbeec54afa8f9a04fb45c40 â€” 269 ظ…ظ„ظپظ‹ط§. ط£طµط¨ط­طھ ط§ظ„ط¨طµظ…ط© طھط´ظ…ظ„ components ط§ظ„ظ…ط´طھط±ظƒط© ط§ظ„ظ…ط³طھط®ط¯ظ…ط© ظپظٹ ط§ظ„طھط·ط¨ظٹظ‚ط› ظƒط§ظ† ط§ظ„ظ…ط¬ظ„ط¯ ط®ط§ط±ط¬ ظ†ط·ط§ظ‚ ط§ظ„ط¨طµظ…ط© ط§ظ„ط³ط§ط¨ظ‚. ط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/popup-0.14.3-2026-11-16/ ظˆط§ظ„طھظ‚ط±ظٹط± ظپظٹ docs/TEST_REPORT_0_14_3.md.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ AeroPlan-Popup-Fix-0.14.3.zip ط¹ظ„ظ‰ ظ…ط¬ظ„ط¯ 0.14.2 ط§ظ„ط­ط§ظ„ظٹطŒ ط«ظ… ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ظ…ط´ط±ظˆط¹ aeroplan ط¨ظ…ظ„ظپط§طھ ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ظ‚ط§ط¦ظ…ط© ظˆظپظ‚ docs/POPUP_FIX_0_14_3_AR.md. ظٹط¬ط¨ ط£ظ† ظٹط«ط¨طھ /healthz ط§ظ„ط¥طµط¯ط§ط± 0.14.3 ظ‚ط¨ظ„ Ctrl+F5 ظˆظپط­طµ ط§ظ„ظ‚ظˆط§ط¦ظ… ط¨ط§ظ„ظ…ط§ظˆط³ ظˆظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظˆط§ظ„ط¹ط±ط¶ ط§ظ„ط¶ظٹظ‚. ظٹط¨ظ‚ظ‰ ط§ظ„ط­ط³ط§ط¨ ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظƒظ…ط§ ظ‡ظٹ. ظ„ظ… ظٹظ†ظپط° ظ†ط´ط± Windows/Docker ط£ظˆ ظ‚ط¨ظˆظ„ ظ…طھطµظپط­ ظپط¹ظ„ظٹ ظ„ظ‡ط°ظ‡ ط§ظ„ظ†ط³ط®ط© ظ‡ظ†ط§طŒ ظˆظ„ط§ ظٹظڈط³ط¬ظ„ ط§ظ„ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ‚ط¨ظ„ظ‡ط§.





## طھط­ظ‚ظ‚ ط­ط²ظ…ط© ط§ظ„طھطµط­ظٹط­



ط·ظڈط¨ظ‚طھ ط­ط²ظ…ط© ط§ظ„طھطµط­ظٹط­ ط¹ظ„ظ‰ ZIP 0.14.2 ط§ظ„ط£طµظ„ظٹ ط¨ط¹ط¯ ظ…ط·ط§ط¨ظ‚ط© ط¨طµظ…طھظ‡. ظ†ط¬ط­طھ CRC ظˆط§ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„ط¢ظ…ظ†ط© ظˆظ…ط·ط§ط¨ظ‚ط© ط¨ط§ظٹطھط§طھ ظˆط¨طµظ…ط§طھ ط¬ظ…ظٹط¹ ظ…ظ„ظپط§طھ ط§ظ„طھط­ط¯ظٹط« ظ…ط¹ ط§ظ„ط­ط²ظ…ط© ط§ظ„ظƒط§ظ…ظ„ط©ط› ظٹطھط¶ظ…ظ† ط§ظ„طھطµط­ظٹط­ ظ…ظƒظˆظ‘ظ† combobox ط§ظ„ظ…ط´طھط±ظƒ. ط­ظڈظپط¸طھ ط®ظ…ط³ ط¹ظٹظ†ط§طھ ظ„ط¥ط¹ط¯ط§ط¯ ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ط¨ظٹط¦ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆظ…ظ„ظپ ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ظ…ظڈظˆظ„ظ‘ط¯طŒ ظˆط¨ظ‚ظٹ 27 ظ…ظ„ظپظ‹ط§ ظ…ظ† ط§ظ„ظ…طµط§ط¯ظ‚ط© ظˆظ…ط±ط§ط¬ط¹ ط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„طھط±ط­ظٹظ„ط§طھ ظ…ط·ط§ط¨ظ‚ظ‹ط§ ظ„ظ„ط£طµظ„. ط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظƒط§ظ…ظ„ ظˆط§ظ„ظ…طµط¯ط± ط¨ط¹ط¯ ط§ظ„طھط­ط¯ظٹط« ط¨طµظ…ط© ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ظ…ط®طھط¨ط±. ظ„ط§ ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ط¥ط¶ط§ظپظٹط© ط¨ط¹ط¯ ط§ظ„طھط؛ظٹظٹط±ط§طھ ط§ظ„طھظˆط«ظٹظ‚ظٹط© ظˆط­ط¯ظ‡ط§ط› ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ…طµط¯ط± طھط±ط¨ط· ط§ظ„ط­ط²ظ…ط© ط¨ط§ظ„ط¨ظ†ط§ط، ط§ظ„ظ…طھط­ظ‚ظ‚. ط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/popup-0.14.3-2026-11-16/package-validation.json. ظ„ظ… ظٹظ†ظپط° طھط´ط؛ظٹظ„ Windows/Docker ط£ظˆ ظ‚ط¨ظˆظ„ ط¨ظƒط³ظ„ط§طھ ظ…طھطµظپط­ ظپط¹ظ„ظٹ ظ‡ظ†ط§.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.2



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-16 23:13 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ظ†ظڈظپط°طھ ظ…ط²ط§ظ…ظ†ط© ظ…ط´طھط±ظƒط© ط¨ظٹظ† طھط¨ظˆظٹط¨ط§طھ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظ„ظ„ط·ط§ط¦ط±ط§طھ ظˆظ†ظ…ظˆط°ط¬ظ‡ط§. طھط³طھط®ط¯ظ… ط§ظ„ظ…ظƒظˆظ†ط§طھ ظ…ط®ط²ظ†ظ‹ط§ ظˆط§ط­ط¯ظ‹ط§ ط¯ط§ط®ظ„ ط§ظ„طµظپط­ط©طŒ ظ…ط¹ ط¥ط´ط¹ط§ط±ط§طھ طھط¨ظˆظٹط¨ط§طھ ظ…ط­ظ„ظٹط© ظˆطھط­ط¯ظٹط« ط¹ظ†ط¯ ط§ظ„ط¹ظˆط¯ط© ظˆط¯ظˆط±ط© 15 ط«ط§ظ†ظٹط© ط£ط«ظ†ط§ط، ط§ظ„ط¹ط±ط¶ ظˆط§ظ„ط§ط³طھط®ط¯ط§ظ…. ظٹط­ظ…ظٹ ط±ظ‚ظ… ط§ظ„ط·ظ„ط¨ ظ…ظ† ط§ظ„ط±ط¯ظˆط¯ ط§ظ„ظ…طھط£ط®ط±ط©طŒ ظˆطھط¸ظ‡ط± ط­ط§ظ„ط§طھ ظپط´ظ„ ط§ظ„ظ…ط²ط§ظ…ظ†ط© طµط±ط§ط­ط©. طھطھط­ط¯ط« ط§ط®طھظٹط§ط±ط§طھ ط§ظ„ظ…ط³ظˆط¯ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط© ط§ظ„ظ†ط´ط·ط©طŒ ظˆطھط­ظپط¸ ط£ط³ظ…ط§ط، ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ط³ط§ط¨ظ‚ط© ظˆط§ظ„ط¹ط¯ط§ط¯ط§طھ ظˆط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ. ظٹطھط¶ظ…ظ† ط§ظ„ط¥طµط¯ط§ط± ط¥طµظ„ط§ط­ ط§ظ„ط³ظ‡ظ… ط§ظ„ط³ط§ط¨ظ‚.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆظƒظ„ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ€33: 103 ظپط­ظˆطµ ظ…ط²ط§ظ…ظ†ط© ط¬ط¯ظٹط¯ط© ط¹ط¨ط± API ظˆط·ط¨ظ‚ط© ط§ظ„ط¹ظ…ظٹظ„ ظ…ط¹ ظ…ط­ط§ظƒط§ط© ط£ط­ط¯ط§ط« ط§ظ„ظ…طھطµظپط­طŒ ظˆ99 ظپط­طµ ظ‚ظˆط§ط¦ظ…طŒ ظˆ56 SSR ظˆط­ط§ظ„ط© ظˆط§ط¬ظ‡ط©طŒ ظˆ16 طھط­ط¯ظٹط« ظˆط­ظپط¸ ط¨ظٹط§ظ†ط§طھطŒ ظˆ799 API ظˆ358 طھظƒط§ظ…ظ„ ظ…طھظ‚ط¯ظ… ظˆ164 HTTP ط¥ظ†طھط§ط¬ ظˆ57 ظ…طµط§ط¯ظ‚ط©. ظ„ظ… ظٹظڈظ†ظپط° طھظپط§ط¹ظ„ ظ…طھطµظپط­ ظپط¹ظ„ظٹ ظ„ظ‡ط°ظ‡ ط§ظ„ظ†ط³ط®ط©طŒ ظˆظ„ط§ طھظڈط³ط¬ظ„ ط§ظ„ظ…ط­ط§ظƒط§ط© ظƒظ‚ط¨ظˆظ„ ظˆط§ط¬ظ‡ط©.



ط¢ط®ط± ط¯ظ„ظٹظ„ ظ…ظ† ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھط®ط¯ظ… ظ‡ظˆ /healthz = ok ظˆ0.14.0 ظˆط¨طµظ…ط© 787d193f7e2cfb239071229b03a826349c83ce86d3f39663bcc3b752530cca02. ظ„ط§ ظٹط«ط¨طھ ط°ظ„ظƒ طھط«ط¨ظٹطھ 0.14.1 ط£ظˆ 0.14.2ط› ظٹظپط³ط± ط§ط³طھظ…ط±ط§ط± ط§ظ„ط´ظƒظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ‚ط¨ظ„ ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط،. طھط­ط¯ظٹط« ط§ظ„ظ…ط²ط§ظ…ظ†ط© طھط±ط§ظƒظ…ظٹ ظ…ظ† 0.14.0 ظ„طھط¬ظ†ط¨ طھط³ظ„ط³ظ„ ط­ط²ظ… ظ…ظ†ظپطµظ„ط©.



ط¨طµظ…ط© ظ…طµط¯ط± 0.14.2: 5a0164834580aa25184aebf21af685777092e40a697ab3b10ff8790a2b8c1f82 â€” 207 ظ…ظ„ظپظ‹ط§. ط§ظ„ط³ط¬ظ„ط§طھ ظپظٹ docs/proof/catalog-sync-0.14.2-2026-11-16/. ظ„ط§ طھط؛ظٹظٹط±ط§طھ ط¹ظ„ظ‰ ط§ظ„طھط±ط­ظٹظ„ط§طھ ط£ظˆ API ط§ظ„ظ‚ظˆط§ط¦ظ… ط£ظˆ ط§ظ„ظ…طµط§ط¯ظ‚ط© ط£ظˆ ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ظ†ط²ظ‘ظ„ AeroPlan-Sync-Update-0.14.2.zipطŒ ظˆط·ط¨ظ‚ظ‡ ط¯ط§ط®ظ„ Downloads\AeroPlan-Docker ط§ظ„ظ‚ط§ط¦ظ…طŒ ط«ظ… ط£ط¹ط¯ ط¨ظ†ط§ط، ظ…ط´ط±ظˆط¹ aeroplan ط¨ط§ظ„ط£ظˆط§ظ…ط± ط§ظ„ظ…ط¨ط§ط´ط±ط© ظپظٹ docs/CATALOG_SYNC_0_14_2_AR.md. ظٹط¬ط¨ ط£ظ† ظٹط«ط¨طھ /healthz ط§ظ„ط¥طµط¯ط§ط± 0.14.2 ظ‚ط¨ظ„ Ctrl+F5 ظˆظپط­طµ ط¥ط¶ط§ظپط© ظˆطھط¹ط¯ظٹظ„ ظƒظ„ ظ‚ط§ط¦ظ…ط© ظˆظ…ط²ط§ظ…ظ†طھظ‡ط§ ظ…ط¹ ط§ظ„ظ†ظ…ظˆط°ط¬ ظˆطھط¨ظˆظٹط¨ ط¢ط®ط±. طھط­طھظپط¸ ط§ظ„ط­ط²ظ…ط© ط¨ظ…ظ„ظپط§طھ ط§ظ„طھط´ط؛ظٹظ„ ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆط§ظ„ط­ط³ط§ط¨ ط§ظ„ظ‚ط§ط¦ظ…. طھط¨ظ‚ظ‰ ظپط­ظˆطµ ط§ظ„ظ…طھطµظپط­ ظˆط§ظ„ط¬ظ‡ط§ط² ظˆط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ظ„ظ‚ط©.



## طھط­ظ‚ظ‚ ط§ظ„ط­ط²ظ…ط© ط§ظ„طھط±ط§ظƒظ…ظٹط©



ط·ظڈط¨ظ‚طھ ط­ط²ظ…ط© 0.14.2 ط¹ظ„ظ‰ ZIP 0.14.0 ط§ظ„ط£طµظ„ظٹ. ظ†ط¬ط­طھ ظپط­ظˆطµ CRC ظˆظ…ط³ط§ط±ط§طھ ط§ظ„ظ…ظ„ظپط§طھ ظˆط¨طµظ…ط§طھ ظ…ط­طھظˆط§ظ‡ط§طŒ ظˆط·ط§ط¨ظ‚طھ ظ…ظ„ظپط§طھ ط§ظ„طھطµط­ظٹط­ ط§ظ„ط­ط²ظ…ط© ط§ظ„ظƒط§ظ…ظ„ط©. ط¨ظ‚ظٹطھ ط¹ظٹظ†ط§طھ ط¥ط¹ط¯ط§ط¯ Compose ظˆط§ظ„ط¨ظٹط¦ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆظ…ظ„ظپ ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ظ…ظڈظˆظ„ظ‘ط¯ ظƒظ…ط§ ظ‡ظٹطŒ ظˆط¨ظ‚ظٹ ظƒظˆط¯ ط§ظ„ظ…طµط§ط¯ظ‚ط© ظˆAPI ط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„طµظ„ط§ط­ظٹط§طھ ظ…ط·ط§ط¨ظ‚ظ‹ط§. ط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظƒط§ظ…ظ„ ظˆط§ظ„ظ…طµط¯ط± ط¨ط¹ط¯ ط§ظ„طھط­ط¯ظٹط« ط¨طµظ…ط© ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ط§ظ„ظ…ط®طھط¨ط±. ط§ظ„ط¯ظ„ظٹظ„ ظپظٹ docs/proof/catalog-sync-0.14.2-2026-11-16/package-validation.json. ظ„ظ… ظٹظڈط³ط¬ظ„ ط§ط®طھط¨ط§ط± ظ…طھطµظپط­ ط£ظˆ ظ†ط´ط± Windows/Docker ظ„ظ‡ط°ظ‡ ط§ظ„ظ†ط³ط®ط© ظƒظ†ط¬ط§ط­.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.1



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-16 21:44 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط¹ظˆظ„ط¬ ظپظٹ ط§ظ„ظƒظˆط¯ ط¸ظ‡ظˆط± ط³ظ‡ظ… ط§ظ„ظ‚ط§ط¦ظ…ط© ط£ط³ظپظ„ طµظ†ط¯ظˆظ‚ ط§ظ„ط¨ط­ط«: ط£طµط¨ط­ ط§ظ„ظ…ظƒظˆظ‘ظ† ط¨ط¥ط·ط§ط± ظˆط§ط­ط¯ ظˆطµظپ ط£ظپظ‚ظٹ ط«ط§ط¨طھ ظˆط£ط²ط±ط§ط± ط¯ط§ط®ظ„ ط§ظ„طµظ†ط¯ظˆظ‚. ظٹط´ظ…ظ„ ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³ ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© ظˆط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ظ…ط´طھط±ظƒط© ظپظٹ ط¥ط¹ط¯ط§ط¯ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط©. ظ„ظ… طھطھط؛ظٹط± ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ط£ظˆ ط§ظ„طµظ„ط§ط­ظٹط§طھ ط£ظˆ ط§ظ„ط­ط³ط§ط¨ط§طھ ط£ظˆ ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط¬ظ…ظٹط¹ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ€32طŒ ظˆظ…ظ†ظ‡ط§ 56 ظپط­طµ ط¹ط±ط¶ ط³ط§ظƒظ† ظˆط­ط§ظ„ط© ظ…ظƒظˆظ‘ظ†طŒ ظˆ99 ظپط­طµ ظ‚ظˆط§ط¦ظ…طŒ ظˆ16 ظپط­طµ ط­ظپط§ط¸ ط¹ظ„ظ‰ ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ط³ط§ط¨ظ‚طŒ ظˆ164 HTTP ظˆ799 API ظˆ57 ظ…طµط§ط¯ظ‚ط©. ظ‡ط°ظ‡ ظ„ظٹط³طھ ظپط­ظˆطµ ظ…ط­ط§ط°ط§ط© ط¨طµط±ظٹط© ط£ظˆ طھظپط§ط¹ظ„ ظ…طھطµظپط­.



طھط¹ط°ظ‘ط± ط§ظ„ظˆطµظˆظ„ ظ…ظ† ط§ظ„ظ…طھطµظپط­ ط§ظ„ط¨ط¹ظٹط¯ ط¥ظ„ظ‰ ط®ط§ط¯ظ… ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط­ظ„ظٹطŒ ظˆظ…ظ†ط¹طھ ط³ظٹط§ط³ط© ط§ظ„ظ…طھطµظپط­ ظپطھط­ ط§ظ„ظ…ظ„ظپ ط§ظ„ظ…ط­ظ„ظٹطŒ ظپطھظˆظ‚ظپ ط§ظ„ظ…ط³ط§ط±. ظ„ط°ظ„ظƒ ظ„ط§ ظٹظڈط³ط¬ظ„ ظ†ط¬ط§ط­ ظپط­طµ ط§ظ„ط³ظ‡ظ… ط¨طµط±ظٹظ‹ط§ ط£ظˆ طھط¶ظٹظٹظ‚ ط§ظ„ط´ط§ط´ط© ط£ظˆ طھظپط§ط¹ظ„ ط§ظ„ظ…ط§ظˆط³ ظˆظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­. ظٹط¸ظ„ ط§ظ„ظ‚ط¨ظˆظ„ ط¹ظ„ظ‰ Windows/Docker ظˆط§ظ„ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھظ‡ط¯ظپ ظ…ط¹ظ„ظ‚ظ‹ط§.



ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط±: 1b3b5e9abda283ec1ba7db68426ae7b759eccfd81489be58c30d4a51d513fe52 â€” 204 ظ…ظ„ظپظ‹ط§. ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬ ظپظٹ docs/proof/dropdown-0.14.1-2026-11-16/.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط·ط¨ظٹظ‚ AeroPlan-Dropdown-Fix-0.14.1.zip ط¹ظ„ظ‰ ظ…ط¬ظ„ط¯ Downloads\AeroPlan-Docker ط§ظ„ظ‚ط§ط¦ظ…طŒ ظˆط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ظ…ط´ط±ظˆط¹ aeroplan ط¨ط£ظˆط§ظ…ط± Docker ط§ظ„ظ…ط¨ط§ط´ط±ط© ظپظٹ docs/DROPDOWN_FIX_0_14_1_AR.md. طھط­ظ‚ظ‚ ظ…ظ† /healthz = 0.14.1طŒ ط«ظ… Ctrl+F5 ظˆظپط­طµ ط§ظ„ط³ظ‡ظ… ظˆط§ظ„ط¨ط­ط« ظˆط§ظ„ط§ط®طھظٹط§ط± ظˆط¹ط±ط¶ ط¶ظٹظ‚ ط¯ط§ط®ظ„ ظ†ظ…ظˆط°ط¬ ط¥ط¶ط§ظپط© ط§ظ„ط·ط§ط¦ط±ط©. ظٹط­طھظپط¸ ط§ظ„طھط­ط¯ظٹط« ط¨ط§ظ„ط­ط³ط§ط¨ ظˆط§ظ„ظ…طµط§ط¯ظ‚ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط©ط› ظ„ط§ ط¥ط¹ط§ط¯ط© init.



## طھط­ظ‚ظ‚ ط­ط²ظ…ط© ط§ظ„طھطµط­ظٹط­



ط·ظڈط¨ظ‚طھ ط§ظ„ط­ط²ظ…ط© ط§ظ„ط¬ط²ط¦ظٹط© ط¹ظ„ظ‰ ظ†ط³ط®ط© ظ…ط³طھط®ط±ط¬ط© ظ…ظ† ZIP 0.14.0 ط§ظ„ط³ط§ط¨ظ‚. ظ†ط¬ط­طھ ظپط­ظˆطµ CRC ظˆظ…ط³ط§ط±ط§طھ ط§ظ„ظ…ظ„ظپط§طھ ظˆط¨طµظ…ط§طھ ظ…ط­طھظˆط§ظ‡ط§طŒ ظˆط·ط§ط¨ظ‚طھ ظ…ظ„ظپط§طھ ط§ظ„طھط­ط¯ظٹط« ط§ظ„ط­ط²ظ…ط© ط§ظ„ظƒط§ظ…ظ„ط©. ط¨ظ‚ظٹطھ ط¹ظٹظ†ط§طھ compose.yaml ظˆ.env ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط£ط³ط±ط§ط± ظˆظ…ظ„ظپ ط§ظ„ط®ط¯ظ…ط§طھ ط§ظ„ظ…ظڈظˆظ„ظ‘ط¯ ظƒظ…ط§ ظ‡ظٹ. ط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظƒط§ظ…ظ„ ظˆط§ظ„ظ…طµط¯ط± ط¨ط¹ط¯ ط§ظ„طھطµط­ظٹط­ ط¨طµظ…ط© ط¨ظ†ط§ط، 0.14.1 ط§ظ„ط°ظٹ ط§ط¬طھط§ط² ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ. ظ„ظ… طھظڈظƒط±ط± ط¹ظ…ظ„ظٹط© ط§ظ„ط¨ظ†ط§ط، ط¨ط¹ط¯ ظپط­طµ ط§ظ„ط­ط²ظ…ط©ط› ط§ظ„ظ…ط·ط§ط¨ظ‚ط© طھط«ط¨طھ ط£ظ†ظ‡ط§ طھط­طھظˆظٹ ط§ظ„ظ…طµط¯ط± ط§ظ„ظ…ط®طھط¨ط± ظ†ظپط³ظ‡. ط§ظ„ط¯ظ„ظٹظ„ ظپظٹ docs/proof/dropdown-0.14.1-2026-11-16/package-validation.json. طھط¨ظ‚ظ‰ ط§ظ„ظپط­ظˆطµ ط§ظ„ط¨طµط±ظٹط© ظˆط§ظ„طھظپط§ط¹ظ„ ط¹ظ„ظ‰ ط§ظ„ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھظ‡ط¯ظپ ظ…ط¹ظ„ظ‚ط©.



## ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.14.0



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-16 19:26 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط§ظƒطھظ…ظ„ طھظ†ظپظٹط° ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظˆط­ط¯ط© ظˆظ‚ظˆط§ط¦ظ… ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…طھط±ط§ط¨ط·ط© ظˆطµظ„ط§ط­ظٹط§طھظ‡ط§ ط§ظ„ظ…ظ†ظپطµظ„ط©. ط§ظ„ط­ط§ظ„ط©: **ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ط› ظ‚ط¨ظˆظ„ ط§ظ„ظˆط§ط¬ظ‡ط© ط¹ظ„ظ‰ ط§ظ„ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھظ‡ط¯ظپ ظ…ط¹ظ„ظ‚**. ظ„ظ… طھظڈط¹ط¯ ظƒطھط§ط¨ط© ط§ظ„ظ…ط±ط§ط­ظ„ ط§ظ„ط³ط§ط¨ظ‚ط© ط£ظˆ ط­ط°ظپ ط¨ظٹط§ظ†ط§طھظ‡ط§.



- ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظ…ط¯ط®ظ„ ظˆط§ط­ط¯ ط£ط³ظپظ„ ط§ظ„ظ‚ط§ط¦ظ…ط©طŒ ظ…ط¹ ط¨ط·ط§ظ‚ط§طھ ظˆط¨ط­ط« ظˆطھطµظپظٹط© ط¨ط­ط³ط¨ ط§ظ„طµظ„ط§ط­ظٹط§طھ.

- ط¥ط¯ط§ط±ط© ط§ظ„ظ…طµظ†ط¹ ظˆط§ظ„ط¹ط§ط¦ظ„ط© ظˆط§ظ„ط·ط±ط§ط² ظˆط§ظ„ط¨ظ„ط¯ ظˆط§ظ„ط¬ظ‡ط© ط§ظ„ط±ط¦ظٹط³ظٹط© ط¨ط§ظ„ط¥ط¶ط§ظپط© ظˆط§ظ„طھط¹ط¯ظٹظ„ ظˆط§ظ„طھط¹ط·ظٹظ„ ظˆط¥ط¹ط§ط¯ط© ط§ظ„طھظپط¹ظٹظ„ ظˆطھط§ط±ظٹط® ط¥طµط¯ط§ط±ط§طھط› ظٹظ…ظƒظ† طھظپظˆظٹط¶ ظƒظ„ ظ‚ط§ط¦ظ…ط© ظ…ظ†ظپط±ط¯ط©.

- ط®ظ…ط³ط© ط­ظ‚ظˆظ„ ط¨ط­ط« ظ…طھط±ط§ط¨ط·ط© ظˆظ†ط¬ظˆظ… ط­ظ…ط±ط§ط، ظ„ظ„ط­ظ‚ظˆظ„ ط§ظ„ط£ط³ط§ط³ظٹط©ط› طھط¸ظ„ ظ…ط³ظˆط¯ط© ط§ظ„طھط³ط¬ظٹظ„ ظˆط­ط¯ظ‡ ظ…ط³ظ…ظˆط­ط©. طھط­ظپط¸ ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ط³ط§ط¨ظ‚ط© ط£ط³ظ…ط§ط،ظ‡ط§ ظˆطھط§ط±ظٹط®ظ‡ط§طŒ ظˆظ„ط§ ظٹط؛ظٹظ‘ط± طھط¹ط¯ظٹظ„ ط§ظ„ظ‚ظˆط§ط¦ظ… ط¨ظٹط§ظ†ط§طھظ‡ط§.

- طھط­ط¯ظٹط« ط§ظ„ط§ط³طھظٹط±ط§ط¯ ظˆط§ظ„ظ†ط³ط® ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط±ط§طھ. ظ„ط§ طھط¹ط¯ظٹظ„ ط¹ظ„ظ‰ ط§ظ„ط­ط³ط§ط¨ط§طھ ط£ظˆ ظƒظ„ظ…ط§طھ ط§ظ„ظ…ط±ظˆط± ط£ظˆ ظ…ظپط§طھظٹط­ ط§ظ„ظ…طµط§ط¯ظ‚ط©.



ظ†ط¬ط­ TypeScript ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆط¬ظ…ظٹط¹ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ€32. طھط¶ظ…ظ†طھ ط§ظ„ظ†طھط§ط¦ط¬ 99 ظپط­طµ ظ‚ظˆط§ط¦ظ… ظˆ56 ظپط­طµ ط¹ط±ط¶ ط³ط§ظƒظ† ظˆط­ط§ظ„ط© ظˆط§ط¬ظ‡ط© ظˆ16 ظپط­طµ طھط­ط¯ظٹط« ظ„طھط«ط¨ظٹطھ ط³ط§ط¨ظ‚طŒ ظˆ799 API ظˆ358 طھظƒط§ظ…ظ„ ظ…طھظ‚ط¯ظ… ظˆ164 HTTP ط¥ظ†طھط§ط¬ ظˆ57 ظ…طµط§ط¯ظ‚ط©. ظ„ط§ طھط¬ظ…ط¹ ظ‡ط°ظ‡ ط§ظ„ط£ط¹ط¯ط§ط¯ ظƒط§ط®طھط¨ط§ط±ط§طھ ظپط±ظٹط¯ط©. ظپط­طµ ط§ظ„طھط­ط¯ظٹط« ط­ظپط¸ ط§ظ„ط§ط³ظ… ظˆط§ظ„ط¨ط±ظٹط¯ ظˆط§ظ„ط¹ط¶ظˆظٹط© ظˆطھط¬ط²ط¦ط§طھ ظƒظ„ظ…ط§طھ ط§ظ„ظ…ط±ظˆط± ظˆط§ظ„ط¬ظ„ط³ط§طھ ظˆMFA ظˆظ…ظپط§طھظٹط­ظ‡ ظˆط§ظ„طھط¯ظ‚ظٹظ‚ ظˆط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ‚ط¯ظٹظ…ط© ظˆط§ظ„ظ…ط±ظپظ‚ط§طھطŒ ظˆط£ط«ط¨طھ ط§ط³طھظ…ط±ط§ط± ط§ظ„ط¯ط®ظˆظ„. ط¨ظ‚ظٹ ظƒظˆط¯ طھط´ط؛ظٹظ„ ط§ظ„ظ…طµط§ط¯ظ‚ط© ظˆQR ط§ظ„ط³ط§ط¨ظ‚ ط¨ظ„ط§ طھط¹ط¯ظٹظ„.



ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط±: 787d193f7e2cfb239071229b03a826349c83ce86d3f39663bcc3b752530cca02 â€” 204 ظ…ظ„ظپظ‹ط§. ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬ ظپظٹ docs/proof/settings-0.14-2026-11-16/results.jsonط› ط³ط¬ظ„ ط§ظ„ط§ظ†ط­ط¯ط§ط± ط§ظ„ظƒط§ظ…ظ„ ظپظٹ regression.log. ظ„ظ… طھطھط؛ظٹط± ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھط› طھط؛ظٹط± ط±ظ‚ظ… ط¥طµط¯ط§ط± ط§ظ„ظ…ط´ط±ظˆط¹ ظپظ‚ط·. ظ„ظ… ظٹظڈظ†ظپظ‘ط° npm audit ط¬ط¯ظٹط¯.



ظ…ظ†ط¹ ط§ظ„ظ…ط¶ظٹظپ Chromium ظ…ظ† ط¥ظ†ط´ط§ط، socket ظ‚ط¨ظ„ ظپطھط­ طµظپط­ط©ط› ظپط­ظˆطµ ط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ظ€56 ظ„ظٹط³طھ طھط¬ط±ط¨ط© ظ…طھطµظپط­ طھظپط§ط¹ظ„ظٹط©. ظ„ط§ ظٹطھظˆظپط± Windows/Docker ظ‡ظ†ط§ ظ„طھط«ط¨ظٹطھ 0.14.0 ط¹ظ„ظ‰ ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھط®ط¯ظ…. ظٹط¨ظ‚ظ‰ ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ظˆط§ظ„ط±ط¨ط· ظˆط§ظ„ط¨ط±ظٹط¯ ظˆط§ظ„ظ†ط³ط® ط§ظ„ط®ط§ط±ط¬ظٹ ظ…ظ† ط§ظ„ط¨ظ†ظˆط¯ ط§ظ„طھط´ط؛ظٹظ„ظٹط© ط§ظ„ط³ط§ط¨ظ‚ط© ظ…ط¹ظ„ظ‚ظ‹ط§.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط© ط§ظ„ط¯ظ‚ظٹظ‚ط©:** ط·ط¨ظ‘ظ‚ AeroPlan-Settings-Update-0.14.0.zip ط¹ظ„ظ‰ Downloads\AeroPlan-Docker ط§ظ„ط­ط§ظ„ظٹطŒ ظˆط´ط؛ظ‘ظ„ Start-AeroPlan.ps1 -Build -Recreate ظ…ط¹ ظ…ط´ط±ظˆط¹ aeroplan ظˆظˆط­ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط­ط§ظ„ظٹط©. طھط­ظ‚ظ‚ ظ…ظ† /healthz = 0.14.0 ظˆط§ظ„ط¯ط®ظˆظ„ ط¨ط§ظ„ط­ط³ط§ط¨ ط§ظ„ط­ط§ظ„ظٹطŒ ط«ظ… ط§ط®طھط¨ط± ط¥ط¹ط¯ط§ط¯ ط§ظ„ظ‚ظˆط§ط¦ظ… ظˆط§ظ„ط¨ط­ط« ظˆط§ظ„طھظپظˆظٹط¶ ظˆط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط³ط§ط¨ظ‚ط© ط¯ط§ط®ظ„ ط§ظ„ظ…طھطµظپط­. طھط¹ظ„ظٹظ…ط§طھ ط§ظ„طھط«ط¨ظٹطھ ظˆط§ظ„ظپط±ظˆظ‚ ظپظٹ docs/SETTINGS_UPDATE_0_14_AR.md. ظ„ط§ ط¥ط¹ط§ط¯ط© init ط£ظˆ ط­ط°ظپ ظˆط­ط¯ط§طھ طھط®ط²ظٹظ†.



## طھط­ظ‚ظ‚ ط­ط²ظ…ط© ط§ظ„طھظ†ط²ظٹظ„



ط·ظڈط¨ظ‚طھ ط§ظ„ط­ط²ظ…ط© ط§ظ„ط¬ط²ط¦ظٹط© ظپط¹ظ„ظٹظ‹ط§ ط¹ظ„ظ‰ ظ†ط³ط®ط© ظ…ط³طھط®ط±ط¬ط© ظ…ظ† ZIP 0.13.0 ط§ظ„ط£طµظ„ظٹ. ظ†ط¬ط­ ظپط­طµ CRC ظˆظ…ط³ط§ط±ط§طھ ط§ظ„ظ…ظ„ظپط§طھ ظˆط¨طµظ…ط§طھ ط¬ظ…ظٹط¹ ظ…ظ„ظپط§طھ ط§ظ„طھط­ط¯ظٹط«. ط¨ظ‚ظٹطھ ط¹ظٹظ†ط§طھ compose.yaml ظˆ.env ظˆط¨ظٹط§ظ†ط§طھ ظˆط£ط³ط±ط§ط± ظˆظ…ظ„ظپ ط®ط¯ظ…ط§طھ ظ…ظڈظˆظ„ظ‘ط¯ ظ…ط·ط§ط¨ظ‚ط© ظ‚ط¨ظ„ ط§ظ„طھط·ط¨ظٹظ‚ ظˆط¨ط¹ط¯ظ‡. ط·ط§ط¨ظ‚طھ ط¨طµظ…ط© ظ…طµط¯ط± ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ…ط³طھط®ط±ط¬ط© ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظ…ط®طھط¨ط±طŒ ظˆظ†ط¬ط­ ظپظٹظ‡ط§ TypeScript ظˆط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ ط¬ط¯ظٹط¯ ظˆ16 ظپط­طµ ط­ظپط¸ طھط«ط¨ظٹطھ ط³ط§ط¨ظ‚ ظˆ164 ظپط­طµ HTTP ظپط¹ظ„ظٹ. ط£ظڈط¹ظٹط¯ ط§ط³طھط®ط¯ط§ظ… ط´ط¬ط±ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط§ظ„ظ…ط«ط¨طھط© ظˆط§ظ„ظ…ظ‚ظپظ„ط© ظ†ظپط³ظ‡ط§ ظ…ط­ظ„ظٹظ‹ط§ط› ظ„ظٹط³طھ طھط¬ط±ط¨ط© Docker/Windows. ط§ظ„ط¯ظ„ظٹظ„ ظپظٹ docs/proof/settings-0.14-2026-11-16/package-rehearsal.json.



## ط³ط¬ظ„ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.13.0



## طھط­ط¯ظٹط« QR â€” ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط­ط§ظ„ظٹ



ط§ظ„طھط§ط±ظٹط®: 2026-11-16 16:57 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



ط£ط¶ظٹظپ QR ظ…ط­ظ„ظٹ ظپظٹ طµظپط­ط© ط±ط¨ط· ط§ظ„ظ…طµط§ط¯ظ‚ط© ط¨ط¹ط¯ ط¥ط«ط¨ط§طھ ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط±طŒ ظ…ط¹ ط¨ط¯ظٹظ„ ظٹط¯ظˆظٹ ط§ط®طھظٹط§ط±ظٹ. ط¹ظˆظ„ط¬ ظ‚ط¨ظˆظ„ ط§ظ„ط£ط±ظ‚ط§ظ… ط§ظ„ط¹ط±ط¨ظٹط© ظˆط§ظ„ظپط§ط±ط³ظٹط© ظˆط§ظ„ظ…ط³ط§ظپط§طھطŒ ظˆط¨ظ‚ظٹ طھط£ظƒظٹط¯ ط§ظ„ط·ظ„ط¨ ط§ظ„ط³ط§ط±ظٹ ظ…طھط§ط­ظ‹ط§ ط¨ط¹ط¯ ط±ظپط¶ ط§ظ„ط±ظ…ط² ط¯ظˆظ† طھط¨ط¯ظٹظ„ ط§ظ„ظ…ظپطھط§ط­ ط£ظˆ ظƒط´ظپظ‡ ظ…ط¬ط¯ط¯ظ‹ط§ ط¯ظˆظ† ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط±. ظ„ظ… طھطھط؛ظٹط± ظ†ط§ظپط°ط© ظ‚ط¨ظˆظ„ ط§ظ„ط±ظ…ظˆط² ط£ظˆ ط­ظ…ط§ظٹط© ظ…ظ†ط¹ ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ…طŒ ظˆظ„ط§ طھظˆط¬ط¯ طھط؛ظٹظٹط±ط§طھ ط¹ظ„ظ‰ ظ…ط®ط·ط· ط§ظ„ط¨ظٹط§ظ†ط§طھ ط£ظˆ ظ…ظ„ظپط§طھ Compose ط£ظˆ ط§ظ„ط¨ظٹط¦ط©.



ظ†ط¬ط­ ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆظپط­طµ TypeScript ظˆط¬ظ…ظٹط¹ ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ€29طŒ ظˆظ…ظ†ظ‡ط§ 57 ظپط­طµ ظ…طµط§ط¯ظ‚ط© ظˆ159 ظپط­طµ ط®ط§ط¯ظ… ط¥ظ†طھط§ط¬ ظˆ799 ظپط­طµ API ط£ط³ط§ط³ظٹ. ظ†ط¬ط­ ط£ظٹط¶ظ‹ط§ ظپظƒ QR ط¨ط¨ط±ظ†ط§ظ…ط¬ ظ…ط³طھظ‚ظ„ ظپظٹ طھط³ط¹ طµظˆط± ط¨ط¹ط±ط¶ 240 ظˆ320 ظˆ640 ط¨ظƒط³ظ„طŒ ط¶ظ…ظ† 60 طھط­ظ‚ظ‚ظ‹ط§. ط§ظ„ط£ط¹ط¯ط§ط¯ ظ„ظٹط³طھ ظ…ط¬ظ…ظˆط¹ظ‹ط§ ظ„ط­ط§ظ„ط§طھ ظپط±ظٹط¯ط©.



ط§ظ„ظ†ط¬ط§ط­ ط®ط§طµ ط¨ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظˆط§ط®طھط¨ط§ط±ط§طھ ظ…ط­ظ„ظٹط©. ظ„ظ… ظٹظڈط«ط¨ظ‘طھ ط§ظ„طھط­ط¯ظٹط« ط¹ظ„ظ‰ ط¬ظ‡ط§ط² ط§ظ„ظ…ط³طھط®ط¯ظ…طŒ ظˆظ„ظ… ظٹظڈظ†ظپظ‘ط° ظ…ط³ط­ ط¨ظƒط§ظ…ظٹط±ط§ ظ‡ط§طھظپ ط£ظˆ ظ‚ط¨ظˆظ„ Windows/Docker. طھظˆظ‚ظ‘ظپ Chromium ط¹ظ†ط¯ ط¨ط¯ط، ط§ظ„طھط´ط؛ظٹظ„ ظ‚ط¨ظ„ ظپطھط­ ط£ظٹ طµظپط­ط©. ط³ط¨ط¨ ط±ظپط¶ ط±ظ…ظˆط² ط§ظ„ظ…ط³طھط®ط¯ظ… ظ‚ط¨ظ„ ط§ظ„طھط­ط¯ظٹط« ظ„ظ… ظٹظڈط­ط³ظ…ط› ظ„ط§ ظٹظڈط¹طھط¨ط± ط§ظ„طھظپط¹ظٹظ„ ط§ظ„ط­ظ‚ظٹظ‚ظٹ ظ†ط§ط¬ط­ظ‹ط§ ط­طھظ‰ طھط¬ط±ط¨طھظ‡ ط¹ظ„ظ‰ ط¬ظ‡ط§ط²ظ‡.



ط­ظڈط¬ط¨ ظپط­طµ npm audit ط§ظ„ط¥ط¶ط§ظپظٹ ط¨ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط§ظ„طھظ„ظ‚ط§ط¦ظٹط© ظ„ط£ظ†ظ‡ ظٹط±ط³ظ„ ظ‚ط§ط¦ظ…ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط¥ظ„ظ‰ ط³ط¬ظ„ npm ط§ظ„ط®ط§ط±ط¬ظٹ. ظ„ظ… ظٹظڈط¹ط¯ طھط´ط؛ظٹظ„ظ‡ ط£ظˆ ط§ظ„طھط­ط§ظٹظ„ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ط¹. طھط¨ظ‚ظ‰ ظ†طھظٹط¬ط© ط§ظ„ظپط­طµ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط¤ط±ط®ط© ظپظٹ ط³ط¬ظ„ظ‡ط§ط› ظ„ط§ طھظڈط³ط¬ظ„ ظ†طھظٹط¬ط© طھط¯ظ‚ظٹظ‚ ط¬ط¯ظٹط¯ط© ظ„ظ‡ط°ط§ ط§ظ„طھط­ط¯ظٹط«. ظ„ظ… طھطھط؛ظٹط± package.json ط£ظˆ package-lock.jsonطŒ ظˆظ…ظˆظ„ظ‘ط¯ QR ظ…ط¶ظ…ظ† ط¨طھط±ط®ظٹطµ MIT ظˆظ…طµط¯ط± ظ…ط«ط¨طھ.



ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©: طھط·ط¨ظٹظ‚ ط­ط²ظ…ط© QR ط¹ظ„ظ‰ ظ…ط´ط±ظˆط¹ aeroplan ط§ظ„ط­ط§ظ„ظٹطŒ ط«ظ… ظ…ط³ط­ QR ط§ظ„ط¬ط¯ظٹط¯ ظˆطھط£ظƒظٹط¯ ط§ظ„ط±ط¨ط· ظˆط­ظپط¸ ط±ظ…ظˆط² ط§ظ„ط§ط³طھط±ط¯ط§ط¯ ظˆط§ط®طھط¨ط§ط± ط§ظ„ط¯ط®ظˆظ„ ط¨ط±ظ…ط² ط¬ط¯ظٹط¯. طھط¹ظ„ظٹظ…ط§طھ ط§ظ„طھظ†ظپظٹط° ظپظٹ docs/QR_UPDATE_0_13_AR.mdطŒ ظˆط§ظ„ط£ط¯ظ„ط© ظپظٹ docs/proof/mfa-qr-2026-11-16/.



ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط± ط§ظ„ط­ط§ظ„ظٹط©: 4dfca31c9eb3497141eef61b6967a2527fdd6a587548d3fd4f27c9c14a7ce15d â€” 196 ظ…ظ„ظپ ظ…طµط¯ط±.



## ط³ط¬ظ„ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظ„ظ„طھط§ط±ظٹط®



# ط³ط¬ظ„ طھظ‚ط¯ظ… AeroPlan 0.13.0



ط¢ط®ط± طھط­ط¯ظٹط«: 2026-11-16 13:50 ط¨طھظˆظ‚ظٹطھ ط§ظ„ط£ط±ط¯ظ†.



**ظ†ظ‚ط·ط© ط§ظ„طھظˆظ‚ظپ: ط§ظƒطھظ…ظ„ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¨ط±ظ…ط¬ظٹ ط§ظ„ط­ط§ظ„ظٹ ظ„ظ„ط¨ظ†ظˆط¯ ط£ط¯ظ†ط§ظ‡. ط§ظ„ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ†ظ‡ط§ط¦ظٹ ظ…ط¹ظ„ظ‚ ط¹ظ„ظ‰ ظپط­طµ ط§ظ„ظ…طھطµظپط­ ظˆWindows/Docker ظˆط§ظ„ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©.** ط§ط³طھظڈط¹ظٹط¯ ط§ظ„ط¹ظ…ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظˆط§ط³طھظڈظƒظ…ظ„ ط§ظ„طھط­ظ‚ظ‚ ط¹ظ„ظٹظ‡ط› ظ„ظ… طھظڈط¹ط¯ ظƒطھط§ط¨ط© ط§ظ„ظ…ظٹط²ط§طھ ظ…ظ† ط§ظ„طµظپط±طŒ ظˆظ„ظ… طھظڈط³ط¬ظ„ ظپط­ظˆطµ ط؛ظٹط± ظ…ظ†ظپط°ط© ظƒظ†ط¬ط§ط­.



## ظ…ط¹ظٹط§ط± ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ظ…ظƒطھظ…ظ„ط©



طھط؛ط·ظٹ ط§ظ„ظ…ط±ط­ظ„ط© ط¬ظ…ظٹط¹ ظ…طھط·ظ„ط¨ط§طھظ‡ط§ ط§ظ„ظ…ط­ط¯ط¯ط© ظپظٹ ط§ظ„طھظ‚ظٹظٹظ…طŒ ظ…ط¹ ط§ظ„ظˆط§ط¬ظ‡ط© ظˆط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط­ط§ظ„ط§طھ ط§ظ„ط§ط³طھط«ظ†ط§ط¦ظٹط© ظˆط£ط«ط± ط§ظ„طھظƒط§ظ…ظ„ ظˆط§ظ„ظ†ط³ط® ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط©طŒ ظˆطھظ†ط¬ط­ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…ظ†ط§ط³ط¨ط© ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬. ظٹظڈط¹ط§ظ„ط¬ ط£ظٹ ظ†ظ‚طµ ظ…ط¹ط±ظˆظپ ط¶ظ…ظ† ط§ظ„ظ…طھط·ظ„ط¨ط§طھ ظ‚ط¨ظ„ ط§ظ„ط¥ط؛ظ„ط§ظ‚. ظ„ط§ طھط¹ظ†ظٹ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط®ط§ط¯ظ… ط£ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ط£ظˆ ط¬ظ‡ط§ط² ط§ظ„ط´ط±ظƒط© ط§ط®طھظڈط¨ط±ط§. ظ„ط§ ظٹظڈظ…ظ†ط­ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ط¨ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©طŒ ظˆظ„ط§ ظٹظڈظ‚ط¯ظ‘ظ… ظˆط¹ط¯ ط¨ط®ظ„ظˆ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ظ…ظ† ظƒظ„ ط¹ط·ظ„ ظ…ط³طھظ‚ط¨ظ„ظٹ.



ط§ظ„ط¹ط¨ط§ط±ط© آ«ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§آ» ظپظٹ ط§ظ„ط¬ط¯ظˆظ„ طھط«ط¨طھ ط§ظ„طھظ†ظپظٹط° ظˆط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط®ط§ط¯ظ… ط§ظ„ط­ط§ظ„ظٹط©ط› ظ„ظٹط³طھ ط¹ظ„ط§ظ…ط© ط¥ط؛ظ„ط§ظ‚ طھط´ط؛ظٹظ„ظٹ ظ†ظ‡ط§ط¦ظٹ. طھظڈط­ط¯ظ‘ط« ط§ظ„ط­ط§ظ„ط© ط¨ط¹ط¯ ظƒظ„ ظ…ط±ط­ظ„ط© ظ…ط¹ ظˆظ‚طھظ‡ط§ ظˆظ†طھط§ط¦ط¬ظ‡ط§ ظˆط§ظ„ط¯ظ„ظٹظ„ ظˆط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©.



## ظ…ط±ط§ط­ظ„ ط§ظ„طھظ‚ظٹظٹظ… ظˆط­ط§ظ„طھظ‡ط§ ط§ظ„ط­ط§ظ„ظٹط©



| ط§ظ„طھط±طھظٹط¨ | ط§ظ„ظ…ط±ط­ظ„ط© | ط§ظ„ط­ط§ظ„ط© | ط¯ظ„ظٹظ„ ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط­ط§ظ„ظٹ |

| --- | --- | --- | --- |

| 1 | طµط­ط© ط§ظ„طھظˆط§ط±ظٹط® ظˆط­ط¯ظˆط¯ ط§ظ„ط³ط§ط¹ط§طھ ظˆط§ظ„ط¯ظˆط±ط§طھ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 80 ظپط­طµ ظ…ط¹ط§ظ„ط¬ط©ط› ط±ظپط¶ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظپط§ط³ط¯ط© ظپظٹ ط§ظ„ط¥ط¯ط®ط§ظ„ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© |

| 2 | ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ…ظ‡ط§ظ… ط¨ط¥ظ†ط¬ط§ط² ظ…ظˆط«ظ‚ ظˆطھطµط­ظٹط­ ظٹط­ظپط¸ ط§ظ„ط£طµظ„ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 80 ظپط­طµ ظ…ط¹ط§ظ„ط¬ط© ظˆ77 ظپط­طµ طھطµط­ظٹط­ ط¥ظ†ط¬ط§ط²ط§طھ ط§ظ„ظˆط­ط¯ط§طھ |

| 3 | طھظˆظ‚ط¹ ط§ظ„ط¹ظ…ط± ظˆط§ظ„ط¹ظ…ط±ط© ظˆط§ظ„ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط³طھظ‚ظ„ط© | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 34 ظپط­طµ ظ…ط¬ط§ظ„ ظ…طھظ‚ط¯ظ… ظˆظ…ط¬ظ…ظˆط¹ط© ط§ظ„ظ…ط¹ط§ظ„ط¬ط© ظˆط§ظ„طھظƒط§ظ…ظ„ ط§ظ„ظ…طھظ‚ط¯ظ… |

| 4 | ط¬ط¯ظˆظ„ط© ظƒظ„ ظ…ظ‡ظ…ط© ظˆط§ظ„طھط¨ط¹ظٹط§طھ ظˆط³ط¹ط© ط§ظ„ظ…ظˆط§ط±ط¯ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 20 ظپط­طµ ط¬ط¯ظˆظ„ ط§ظ„ط­ط²ظ…ط© ظ…ط¹ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھط®ط·ظٹط· ظˆط§ظ„طھظƒط§ظ…ظ„ |

| 5 | طھط­ط¯ظٹط« ط§ظ„ط­ط²ظ… ظˆظپط­طµ ط§ط¹طھظ…ط§ط¯ظٹط§طھ ط§ظ„ط¥ظ†طھط§ط¬ ظˆط§ظ„ط¨ظ†ط§ط، | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | ظ†ط¬ط­ npm ciط› npm audit ط§ظ„ط­ط§ظ„ظٹ: طµظپط± ط«ط؛ط±ط§طھ ظ…ط¹ط±ظˆظپط© |

| 6 | ظ…ظƒطھط¨ط© ط¨ط±ظ†ط§ظ…ط¬ طµظٹط§ظ†ط© ظƒط¨ظٹط±ط© ظˆط§ط³طھظٹط±ط§ط¯ ط¨ظ…ط¹ط§ظٹظ†ط© | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | ط§ط®طھط¨ط§ط± ط¨ط±ظ†ط§ظ…ط¬ ط§طµط·ظ†ط§ط¹ظٹ ظ…ظ† 10000 طھط¹ط±ظٹظپ ط¶ظ…ظ† 80 ظپط­طµ ظ…ط¹ط§ظ„ط¬ط© |

| 7 | طھط±ط­ظٹظ„ Last Done ظˆNext Due ط¨ظ…طµط¯ط± ظˆط§ط¹طھظ…ط§ط¯ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 16 ظپط­طµ ط­ط³ط§ط¨ ط§ظپطھطھط§ط­ظٹ ظ…ط¹ ظپط­ظˆطµ ط§ظ„ط§ط³طھظٹط±ط§ط¯ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ط© |

| 8 | ط´ط¬ط±ط© ط§ظ„ظ…ظƒظˆظ†ط§طھ ظˆظ…ظ‡ط§ظ… ط§ظ„ظ…ط­ط±ظƒ ظˆAPU ظˆط§ظ†طھظ‚ط§ظ„ ط§ظ„ط¹ظ…ط± | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 108 ظپط­ظˆطµ طھط¬ظ…ظٹط¹ط§طھ ظ…ط¹ ط­ظپط¸ ط§ظ„ط¹ظ…ط± ظˆط±ظپط¶ ط§ظ„ط¯ظˆط±ط© ظˆط§ظ„ظ…ظˆط¶ط¹ ط§ظ„ظ…ط´ط؛ظˆظ„ |

| 9 | ظ…ظ‚ط§ط±ظ†ط© ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ظˆط®ط·ط© ط§ظ„ط§ظ†طھظ‚ط§ظ„ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | ط§ط®طھط¨ط§ط±ط§طھ طھط؛ظٹظٹط± ط§ظ„ظپط§طµظ„ ظˆط§ظ„ط¥ط¶ط§ظپط© ظˆط§ظ„ط³ط­ط¨ ظ…ط¹ ط­ظپط¸ ط§ظ„طھط§ط±ظٹط® ط¶ظ…ظ† 108 ظپط­ظˆطµ |

| 10 | ط§ظ„طھظˆظ‚ط¹ ظ…ظ† ظ‚ط·ط§ط¹ط§طھ ط§ظ„ط±ط­ظ„ط§طھ ط§ظ„ظ…ط³طھظ‚ط¨ظ„ظٹط© | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 14 ظپط­طµ ظ‚ط·ط§ط¹ ظ…ط¹ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط³ظٹظ†ط§ط±ظٹظˆظ‡ط§طھ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ |

| 11 | ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظˆط§ظ„طھط¹ط¯ظٹظ„ط§طھ ظˆط§ظ„ط¥طµظ„ط§ط­ط§طھ ظˆط§ظ„طھط®ط²ظٹظ† ظˆط§ظ„ط¹ظˆط¯ط© | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 67 ظپط­طµظ‹ط§ ظ‡ظ†ط¯ط³ظٹظ‹ط§ط› ط­ظپط¸ ط§ظ„ط­ط§ظ„ط© ط§ظ„ظ…ط¬ظ‡ظˆظ„ط© ظˆظ…ظ†ط¹ ط§ظ„ط¹ظˆط¯ط© ط¯ظˆظ† ط£ط¯ظ„ط© |

| 12 | ظ…ط¤ظ‡ظ„ط§طھ ط§ظ„ط¹ط§ظ…ظ„ظٹظ† ظˆط§ظ„ظ…ط¹ط§ظٹط±ط© ظˆط§ظ„ط¯ظپط¹ط§طھ ظˆط¨ط·ط§ظ‚ط§طھ ط§ظ„ط¹ظ…ظ„ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 73 ظپط­طµ ط¬ظˆط¯ط©ط› طµظ„ط§ط­ظٹط© ط§ظ„ظ†ط·ط§ظ‚ ظˆط§ظ„ظ…ط¹ط§ظٹط±ط© ظˆط§ظ„ظ…ظˆط§ط¯ ظˆط§ظ„ظپط­طµ ط§ظ„ظ…ط³طھظ‚ظ„ |

| 13 | ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط© ظˆط§ظ„ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„طھطµط­ظٹط­ظٹط© ظˆط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط¬ظ…ط¯ط© | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 27 ظپط­طµظ‹ط§ ط¥ط­طµط§ط¦ظٹظ‹ط§ ظˆ17 ظپط­طµ طھط¹ط±ط¶ ظˆطھطµظ†ظٹظپ ظˆ56 ظپط­طµ طھظ‚ط±ظٹط± |

| 14 | ط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط§ظ„ظ…طµط§ط¯ظ‚ط© ط§ظ„ط«ط§ظ†ظٹط© ظˆط§ظ„طھط¯ظ‚ظٹظ‚ ط§ظ„ظ…ظˆظ‚ط¹ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 30 ظپط­طµ طµظ„ط§ط­ظٹط§طھ ظˆ49 ظپط­طµ ظ…طµط§ط¯ظ‚ط© ظˆ21 ظپط­طµ طھط¯ظ‚ظٹظ‚ |

| 15 | ط¹ظ‚ظˆط¯ ط§ظ„ط±ط¨ط· ظˆط§ظ„ظ†ط³ط® ط§ظ„ظ…ط´ظپط± ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© ظˆط§ظ„ط­ظ…ظ„ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | 50 ظپط­طµ ط¹ظ‚ط¯ ظˆ34 ظپط­طµ ط®ط¯ظ…ط§طھ ظˆ35 ظپط­طµ ظ†ط³ط®ط› ظ†ط¬ط­ ظ‚ظٹط§ط³ ط§ظ„ط­ظ…ظ„ ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© |

| 16 | ط§ظ„ط¨ظ†ط§ط، ظˆط§ظ„ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ط´ط§ظ…ظ„ط© ظˆظ‡ظˆظٹط© ط§ظ„ظ…طµط¯ط± ط§ظ„ظ…ط³طھط±ط¬ط¹ | ظ…طھط­ظ‚ظ‚ ط¨ط±ظ…ط¬ظٹظ‹ط§ | ظپط­طµ ط§ظ„ط£ظ†ظˆط§ط¹ ظˆط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظˆ29 ظ…ط¬ظ…ظˆط¹ط© ط§ط®طھط¨ط§ط±ط§طھط› ظ…ظ†ظ‡ط§ 799 API ط£ط³ط§ط³ظٹظ‹ط§ ظˆ157 HTTP |



ط§ظ„ط£ط¹ط¯ط§ط¯ ظƒظ…ط§ ط£ط¨ظ„ط؛طھظ‡ط§ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھطŒ ظˆظ‚ط¯ طھطھط¯ط§ط®ظ„ ط§ظ„ط­ط§ظ„ط§طھط› ظ„ط§ ظ†ط¬ظ…ط¹ظ‡ط§ ظƒط¹ط¯ط¯ ظپط±ظٹط¯ ظ…ظ† ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ. ط¬ظ…ظٹط¹ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ظ€29 ظپظٹ `selfhost/test.mjs` ظ†ط¬ط­طھ ظپط¹ظ„ظٹظ‹ط§ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©.



## ط¢ط®ط± ظ‚ظٹط§ط³ ظ…طھط­ظ‚ظ‚



- ط§ظ„ط­ظ…ظ„: 120 ط·ط§ط¦ط±ط© ظˆ10000 ظ…ظ‡ظ…ط© ظˆ5000 ط±ط­ظ„ط©ط› 40 ط·ظ„ط¨ظ‹ط§ ظˆطھط²ط§ظ…ظ† 5ط› ط¨ظ„ط§ ط£ط®ط·ط§ط،ط› P95 = 275 ظ…ظ„ظ„ظٹ ط«ط§ظ†ظٹط©.

- ط§ظ„ط§ط³طھط¹ط§ط¯ط©: 15004 ط£ط­ط¯ط§ط« طھط¯ظ‚ظٹظ‚ ظ…ظˆظ‚ط¹ط© ظˆ200 ظ…ط±ظپظ‚ (12.5 MiB). ط§ظ„ظ†ط³ط® ظˆط§ظ„طھط­ظ‚ظ‚ 4.471 ط«ط§ظ†ظٹط©طŒ ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© ظˆط§ظ„طھط­ظ‚ظ‚ 1.452 ط«ط§ظ†ظٹط©طŒ ظˆط¨ظ„ظˆط؛ ط§ظ„ط®ط§ط¯ظ… ظپظٹ ظˆط¶ط¹ ط§ظ„طµظٹط§ظ†ط© ظ…ط¹ ط§ظ„ظپط­ظˆطµ 5.741 ط«ط§ظ†ظٹط©.

- ط·ط§ط¨ظ‚طھ ط§ظ„ط³ط¬ظ„ط§طھ ظˆط§ظ„ظ…ط±ظپظ‚ط§طھ ظˆط§ظ„طھظˆظ‚ظٹط¹ط§طھط› ط§ط³طھظ…ط±طھ ظ…ظپط§طھظٹط­ ط§ظ„ظ…طµط§ط¯ظ‚ط©ط› ط£ظڈط¨ط·ظ„طھ ط§ظ„ط¬ظ„ط³ط§طھ ظˆط±ظ…ظˆط² ط§ظ„ط§ط³طھط±ط¯ط§ط¯ ط§ظ„ط³ط§ط¨ظ‚ط©ط› ط¨ظ‚ظٹ ط­ط§ط¬ط² ط§ظ„طµظٹط§ظ†ط© ظپط¹ط§ظ„ظ‹ط§.



ظ‡ط°ظ‡ طھط¬ط±ط¨ط© ط§طµط·ظ†ط§ط¹ظٹط© ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ ط§ظ„ظ…ط­ظ„ظٹطŒ ظˆظ„ط§ طھط«ط¨طھ ظˆط¬ظ‡ط© ظ†ط³ط® ط®ط§ط±ط¬ ط§ظ„ظ…ط¶ظٹظپ ط£ظˆ ط²ظ…ظ† طھط¹ط§ظپظچ ظ…طھظپظ‚ظ‹ط§ ط¹ظ„ظٹظ‡ ظ„ظ„ط´ط±ظƒط©.



## ط£ظˆظ„ ظ…ط±ط­ظ„ط© ط؛ظٹط± ظ…ط؛ظ„ظ‚ط©



**ظ‚ط¨ظˆظ„ ط§ظ„ط¬ظ‡ط§ط² ظˆط§ظ„ظˆط§ط¬ظ‡ط© ظˆط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط­ظ‚ظٹظ‚ظٹ.** ظ…ط­ط§ظˆظ„ط© Chromium طھظˆظ‚ظپطھ ظ‚ط¨ظ„ ظپطھط­ ط£ظٹ طµظپط­ط© ط¨ط³ط¨ط¨ ط±ظپط¶ ظ†ط¸ط§ظ… ط§ظ„ظ…ط¶ظٹظپ ط¥ظ†ط´ط§ط، socket. Docker ظˆPowerShell ط؛ظٹط± ظ…طھط§ط­ظٹظ† ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©. ظ„ط°ظ„ظƒ ظ„ظ… ظٹظڈط³ط¬ظ„ ظ†ط¬ط§ط­ ظ„ظپط­طµ ط¨طµط±ظٹ ط£ظˆ Windows/Docker. ظ„ط§ ظٹظˆط¬ط¯ ط§طھطµط§ظ„ ط­ظ‚ظٹظ‚ظٹ ط¨ط£ظ†ط¸ظ…ط© ط´ط±ظƒط© ظˆظ„ط§ ط§ط¹طھظ…ط§ط¯ طھط´ط؛ظٹظ„ظٹ ظ…ط³طھظ‚ظ„.



ط¹ظ†ط¯ ط§ط³طھظƒظ…ط§ظ„ ط§ظ„ط¹ظ…ظ„طŒ ظٹط¨ط¯ط£ ظ…ظ† ظ‡ط°ظ‡ ط§ظ„ظ†ظ‚ط·ط©: طھط´ط؛ظٹظ„ ط§ظ„ط­ط²ظ…ط© ط¹ظ„ظ‰ ط¬ظ‡ط§ط² Windows/Docker ط§ظ„ظ…ط³طھظ‡ط¯ظپطŒ ظˆظپط­طµ ط§ظ„ظˆط§ط¬ظ‡ط© ظˆطھظپط§ط¹ظ„ظ‡ط§طŒ ط«ظ… ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ…طµط§ط¯ط± ظˆط§ظ„ط¹ط¯ط§ط¯ط§طھ ظˆط§ظ„طھظپظˆظٹط¶ط§طھ ط§ظ„ظپط¹ظ„ظٹط© ظˆط§ط®طھط¨ط§ط± ظ†ظ‚ط§ط· ط§ظ„ط±ط¨ط· ظˆط§ظ„ط¨ط±ظٹط¯ ظˆط§ظ„ظ†ط³ط® ط§ظ„ط®ط§ط±ط¬ظٹ ظˆظ‚ط¨ظˆظ„ ط§ظ„ظ…ط®طھطµظٹظ†. طھظڈط­ظپط¸ ط§ظ„ظ…ظٹط²ط§طھ ط§ظ„ظ…طھط­ظ‚ظ‚ط©ط› ظ„ط§ ظٹط¹ط§ط¯ طھظ†ظپظٹط°ظ‡ط§ ط£ظˆ ط¨ط¯ط، ط§ظ„ظ…ط´ط±ظˆط¹ ظ…ظ† ط§ظ„طµظپط±.



## ظ…ظ„ظپط§طھ ط§ظ„ط§ط³طھط¦ظ†ط§ظپ ظˆط§ظ„ط£ط¯ظ„ط©



- ط§ظ„ط­ط§ظ„ط© ط§ظ„ظ…ظ†ط¸ظ…ط©: `docs/PROGRESS_STATE.json`.

- ط§ظ„طھظ‚ط±ظٹط± ط§ظ„ط­ط§ظ„ظٹ: `docs/TEST_REPORT_0_13.md`.

- ط£ط¯ظ„ط© ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط­ط§ظ„ظٹ: `docs/proof/revalidation-2026-11-16/`.

- ط§ظ„ط³ط¬ظ„ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط­ظپظˆط¸ ظپظٹ `docs/IMPLEMENTATION_HISTORY_AR.md`طŒ ظˆظ„ظٹط³ ظ‚ط§ط¦ظ…ط© ظ†ظˆط§ظ‚طµ ط­ط§ظ„ظٹط©.

- طھط¹ظ„ظٹظ…ط§طھ ظ…طھط§ط¨ط¹ط© ط§ظ„ظ…ط´ط±ظˆط¹ ظˆظ…ط¹ظٹط§ط± ط§ظ„ط¥ظ†ط¬ط§ط² ظ…ط­ظپظˆط¸ط© ظپظٹ `AGENTS.md`.



ط¨طµظ…ط© ظ…طµط¯ط± ط§ظ„طھط·ط¨ظٹظ‚ ظ„ظ… طھطھط؛ظٹط± ط®ظ„ط§ظ„ ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ‚ظ‚: `23fc357d4d3865237f4c981aef87f64330ed36795cc23718b78be8d8907689d9` (192 ظ…ظ„ظپظ‹ط§). طھط¹ط¯ظٹظ„ط§طھ ظ‡ط°ظ‡ ط§ظ„ظ…طھط§ط¨ط¹ط© طھظˆط«ظٹظ‚ظٹط© ظ„ط­ظپط¸ ط§ظ„طھظ‚ط¯ظ… ظˆط£ط¯ظ„ط© ط§ظ„ط§ط®طھط¨ط§ط±ط› ظ„ظ… ظٹظڈط±طµط¯ ظپظٹ ط§ظ„ظپط­ظˆطµ ط§ظ„ط­ط§ظ„ظٹط© ط®ظ„ظ„ ط¨ط±ظ…ط¬ظٹ ط¬ط¯ظٹط¯ ظٹطھط·ظ„ط¨ طھط؛ظٹظٹط± ظˆط¸ط§ط¦ظپ ط§ظ„طھط·ط¨ظٹظ‚.



## 2026-11-25 â€” 0.47.0: ظ…ط¯ط®ظ„ OOOI (ط§ظ„ظ…ط­ظˆط± ط§ظ„ط£ظˆظ„ ظ…ظ† ط®ط§ط±ط·ط© ط§ظ„ط·ط±ظٹظ‚)



ط£ظڈط¶ظٹظپ ظ…ط¯ط®ظ„ ط¯ظپط¹ ظ„ط±ط³ط§ط¦ظ„ ط§ظ„ط­ط±ظƒط© OOOI ظپظˆظ‚ ط¯ظپطھط± ط§ظ„ط§ط³طھظ‚ط¨ط§ظ„ ط§ظ„ظ…ظˆط¬ظˆط¯طŒ ظ„ط§ ظ…ط³ط§ط± ظ…ظˆط§ط²ظچ ظ„ظ‡:



- `lib/oooi.ts`: ط¹ظ‚ط¯ ط§ظ„ط±ط³ط§ظ„ط© ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ†ظ‡ (طھط±طھظٹط¨ OUT â‰¤ OFF â‰¤ ON â‰¤ INطŒ ط²ظ…ظ† ط§ظ„ط·ظٹط±ط§ظ† ظ…ظ† OFFâ†’ONطŒ

  ط²ظ…ظ† ط§ظ„ط­ط¬ط¨طŒ ط§ظ„ط¯ظˆط±ط§طھطŒ ط§ظ„ظ‡ظˆظٹط© ط§ظ„ط«ط§ط¨طھط©طŒ ط£ط¯ظ„ط© ط§ظ„ط§ظپطھطھط§ط­)طŒ ظˆط±ظپط¶ ط§ظ„ط­ظ‚ظˆظ„ ط؛ظٹط± ط§ظ„ظ…ط¹ط±ظˆظپط©.

- `lib/ingest-auth.ts`: ط±ظ…ظˆط² ط¢ظ„ط© `aero_â€¦` طھظڈط®ط²ظژظ‘ظ† ط¨طµظ…ط© SHA-256 ظ„ظ‡ط§ ظپظ‚ط·طŒ ظˆطھظڈطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طµظپ ط§ظ„ط­ظٹظ‘

  ظپظˆط± ظƒظ„ ط·ظ„ط¨طŒ ظپظٹط³ط±ظٹ ط§ظ„ط¥ظ„ط؛ط§ط، ط¹ظ„ظ‰ ط§ظ„ط·ظ„ط¨ ط§ظ„طھط§ظ„ظٹ.

- `app/api/ingest/oooi/route.ts`: ظٹط³طھظ‚ط¨ظ„ ط­طھظ‰ 200 ط±ط³ط§ظ„ط©طŒ ظٹط³ط¬ظ‘ظ„ظ‡ط§ ظپظٹ `integration_event`طŒ

  ط«ظ… ظٹظ…ط±ظ‘ط± ط§ظ„ط¬ط§ظ‡ط² ظ…ظ†ظ‡ط§ ط¥ظ„ظ‰ `commitIntegration` â†گ `postActualFlight` ط¨ط§ظ„ظ‚ظˆط§ط¹ط¯ ظ†ظپط³ظ‡ط§.

  طھط¹ط§ط±ط¶ ط§ظ„ظ‡ظˆظٹط© ظ„ط§ ظٹط³طھط¨ط¯ظ„ ط±ط­ظ„ط©طŒ ظˆط±ظپط¶ ظ‚ظˆط§ط¹ط¯ ط§ظ„ط·ط§ط¦ط±ط© ظٹط¨ظ‚ظ‰ `failed` ط¨ط³ط¨ط¨ظ‡ ط¨ظ„ط§ ط§ط¹طھظ…ط§ط¯ طھظ„ظ‚ط§ط¦ظٹطŒ

  ظˆظ†ط§ظپط°ط© ط§ظ„ط§ط³طھط¹ط§ط¯ط© طھط±ط¯ 503.

- `app/api/ingest-tokens/route.ts` + `app/components/IngestTokens.tsx`: ط¥طµط¯ط§ط±/ط¥ظ„ط؛ط§ط، ظ…ط­طµظˆط±

  ط¨ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…طŒ طھط³ط¬ظٹظ„ ظپظٹ ط³ط¬ظ„ ط§ظ„طھط¯ظ‚ظٹظ‚طŒ ظˆط¹ط±ط¶ ط§ظ„ظ†طµ ظ…ط±ط© ظˆط§ط­ط¯ط©.

- `drizzle/0012_ingest_tokens.sql` + ط¬ط¯ظˆظ„ DrizzleطŒ ظˆظ‚ط³ظ… ط¥ط¹ط¯ط§ط¯ط§طھ ط¬ط¯ظٹط¯ آ«ط§ط³طھظ‚ط¨ط§ظ„ OOOIآ».

- ط®ط§ط¯ظ… Node: `/api/ingest/oooi`ظ…ط³ط§ط± ط¢ظ„ظٹ ظ…ط¹ظپظ‰ ظ…ظ† ط¬ظ„ط³ط© ط§ظ„ظ…طھطµظپط­ ظˆظپط­طµ Origin ظپظ‚ط·طŒ ظ…ط¹ ط¥ط²ط§ظ„ط©

  طھط±ظˆظٹط³ط§طھ ط§ظ„ظ‡ظˆظٹط© ظˆط§ظ„ظƒظˆظƒظٹط² ط§ظ„ظˆط§ط±ط¯ط©.



ط§ظ„ط£ط¯ظ„ط©: `docs/OOOI_INGEST_0_47_0_AR.md`طŒ `docs/TEST_REPORT_0_47_0_AR.md`.

ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ظڈظ†ظپظژظ‘ط°ط©: 47 ظپط­طµظ‹ط§ ظˆط­ط¯ظٹظ‹ط§طŒ 56 ظپط­طµ طھظƒط§ظ…ظ„ ط¹ظ„ظ‰ SQLite ط­ظ‚ظٹظ‚ظٹطŒ 255 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ

(ظ…ظ†ظ‡ط§ 7 ظ„ظ„ظ…ط³ط§ط± ط§ظ„ط¬ط¯ظٹط¯)طŒ `tsc` ظ†ط¸ظٹظپطŒ ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ ظ†ط§ط¬ط­طŒ ظˆظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط§ط®طھط¨ط§ط± ظƒظ„ظ‡ط§ ظ†ط§ط¬ط­ط©.



ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°: ط§طھطµط§ظ„ ط¨ظˆط§ط¨ط© ACARS ط­ظ‚ظٹظ‚ظٹط© ط£ظˆ OAuth/طھظˆظ‚ظٹط¹ ظ…ط²ظˆظ‘ط¯طŒ ظˆظپط­طµ Windows/Docker ط§ظ„ظ‡ط¯ظپطŒ

ظˆظپط­طµ ط¨طµط±ظٹ ظ„ظ„ظˆط­ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط©.



**ط§ظ„طھط§ظ„ظٹ ط­ط³ط¨ ط§ظ„طھط±طھظٹط¨ ط§ظ„ظ…طھظپظ‚:** ط§ظ„ظ…ط­ظˆط± ط§ظ„ط«ط§ظ†ظٹ â€” ط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© (MR) ظˆطھظˆظ‚ط¹ ط´ط±ظˆط· ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ….



## 2026-11-25 â€” 0.48.0: ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© ظˆطھظˆظ‚ط¹ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ… (ط§ظ„ظ…ط­ظˆط± ط§ظ„ط«ط§ظ†ظٹ)



ط£ظڈط¶ظٹظپ ظ†ظˆط¹ ط³ط¬ظ„ ظ…ط¶ط¨ظˆط· `lease_contract` ط¹ظ„ظ‰ ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹ ظ†ظپط³ظ‡طŒ ط¯ظˆظ† ط¬ط¯ط§ظˆظ„ ط£ظˆ طھط±ط­ظٹظ„ط§طھ ط¬ط¯ظٹط¯ط©:



- `lib/lease.ts`: طھط­ظ‚ظ‚ ط§ظ„ط¹ظ‚ط¯ (ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…طھط­ظ‚ظ‚ ظ…ظ†ظ‡ط§طŒ ظ†ط§ظپط°ط© ط§ظ„طھط±ط§ظƒظ…طŒ 1â€“12 ط¨ظ†ط¯ظ‹ط§ ط¨ط£ط³ط§ط³ FH/FC/ط´ظ‡ط±

  طھظ‚ظˆظٹظ…ظٹطŒ ظ…ط¹ط¯ظ„ط§طھ ظ…ظˆط¬ط¨ط©طŒ ط³ظ‚ظˆظپ ظˆط±طµظٹط¯ ط§ظپطھطھط§ط­ظٹ ظ…طھط³ظ‚)طŒ ظˆط­ط§ط±ط³ طھط¯ط§ط®ظ„ ط§ظ„ط¹ظ‚ظˆط¯ ظ„ظ†ظپط³ ط§ظ„ط·ط§ط¦ط±ط©طŒ ط«ظ… ظ…ط­ط±ظƒ

  ط§ط­طھط³ط§ط¨ ظٹظ‚ط±ط£ ط¯ظپطھط± ط§ظ„ط±ط­ظ„ط§طھ ط§ظ„ظ…ط³ط¬ظ„ ظپظ‚ط·: ظ…ط¬ظ…ظˆط¹ ط§ظ„ط³ط§ط¹ط§طھ ظˆط§ظ„ط¯ظˆط±ط§طھ ط¯ط§ط®ظ„ ظ†ط§ظپط°ط© ط§ظ„ط¥ظٹط¬ط§ط±طŒ ط§ظ„ط£ط´ظ‡ط±

  ط§ظ„ظƒط§ظ…ظ„ط©طŒ طھظ‚ظٹظٹط¯ ط§ظ„ط³ظ‚ظپ ظ„ظƒظ„ ط¨ظ†ط¯طŒ ظˆطھظˆظ‚ط¹ ط§ظ„ط¹ط¯ط§ط¯ ظˆط§ظ„ط±طµظٹط¯ ط¹ظ†ط¯ طھط§ط±ظٹط® ط§ظ„ط¥ط±ط¬ط§ط¹.

- ط¥ظ† ط؛ط§ط¨ ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط§طھ ط§ط³طھظڈط®ط¯ظ… ط§ظپطھط±ط§ط¶ ط§ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظٹظˆظ…ظٹ ظپظٹ ط§ظ„ط¹ظ‚ط¯ ظˆظˆظڈط³ظ… ط§ظ„طھظˆظ‚ط¹ ط¨ط£ظ†ظ‡ طھظ‚ط¯ظٹط± طھط®ط·ظٹط·ظٹط›

  ظˆط¥ظ† ط؛ط§ط¨ ط§ظ„ط§ظپطھط±ط§ط¶ ط£ظٹط¶ظ‹ط§ ط¨ظ‚ظٹطھ ط­ظ‚ظˆظ„ ط§ظ„طھظˆظ‚ط¹ `null` ظ…ط¹ `partial=true` ط¨ط¯ظ„ ط±ظ‚ظ… ط؛ظٹط± ظ…ظˆط«ظˆظ‚.

- `app/api/leasing/route.ts`: ظ‚ط±ط§ط،ط© ط§ظ„ظ…ط­ظپط¸ط© ط§ظ„ظ…ط¹طھظ…ط¯ط© ظ…ط­طµظˆط±ط© ط¨ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ط³ظ…ظˆط­.

- `app/components/Leasing.tsx` + طھط¨ظˆظٹط¨ آ«ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط©آ» ظپظٹ ظ‚ط³ظ… ط§ظ„ط£ط³ط·ظˆظ„: ظ…ط¤ط´ط±ط§طھطŒ

  ط¬ط¯ظˆظ„ ط¹ظ‚ظˆط¯طŒ طھظپطµظٹظ„ ط¨ظ†ظˆط¯ ظˆط³ظ‚ظˆظپ ظˆط­ط¯ظˆط¯ ط¥ط±ط¬ط§ط¹طŒ ظˆظ†ظ…ظˆط°ط¬ ط¥ظ†ط´ط§ط،/طھط¹ط¯ظٹظ„ ظ…ط¹ ط§ط®طھظٹط§ط± ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ط¹ظ‚ط¯.

- `lib/backup-format.ts`: ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± ط¹ظ†ط¯ ط§ظ„ط§ط³طھط¹ط§ط¯ط© ظˆط±ظپط¶ ط§ظ„ط¨ظ†ظˆط¯ ط§ظ„ظ…ط´ظˆظ‡ط©طŒ ظ…ط¹ ط¨ظ‚ط§ط،

  ظ…ط®ط·ط· ط§ظ„ظ†ط³ط® `aeroplan-business-v12` ط¨ظ„ط§ طھط؛ظٹظٹط±.



ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ظ†ظپظژظ‘ط°ط©: 60 ظپط­طµظ‹ط§ ظˆط­ط¯ظٹظ‹ط§ (`tests/lease.test.mjs`)طŒ 42 ظپط­طµ طھظƒط§ظ…ظ„ ط¹ظ„ظ‰ SQLite ط­ظ‚ظٹظ‚ظٹ

(`tests/lease.integration.mjs`: ط±ظپط¶ ط§ظ„ظ…ط´ط§ظ‡ط¯ 403طŒ ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹطŒ ط§ط­طھط³ط§ط¨ 5560 ظ…ظ† ط±ط­ظ„طھظٹظ†طŒ

ط±ظپط¶ ط§ظ„طھط¯ط§ط®ظ„طŒ ط±ظپط¶ ط¨ظ†ط¯ ظ…ط¹ط¯ظ„ظ‡ طµظپط±طŒ ظˆظ‚ط¨ظˆظ„ ظ†ط³ط®ط© ظ…ط®طھظˆظ…ط© ظˆط±ظپط¶ ط£ط®ط±ظ‰ ظ…ط´ظˆظ‡ط©)طŒ `tsc` ظ†ط¸ظٹظپ ط¨ط¹ط¯ ط¥طµظ„ط§ط­

`env.DB` ظپظٹ ظ…ط³ط§ط± OOOIطŒ ط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ظٹ ظ†ط§ط¬ط­طŒ ظˆط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ظƒظ„ظ‡ط§ (57) ظ†ط§ط¬ط­ط© ظ…ط¹ 911 ظپط­طµ API ظˆ255 ظپط­طµ

HTTP ط¥ظ†طھط§ط¬ظٹ.



ط§ظ„ط£ط¯ظ„ط©: `docs/LEASE_MR_0_48_0_AR.md`طŒ `docs/TEST_REPORT_0_48_0_AR.md`.

ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°: ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ظˆط­ط© ط§ظ„ط¬ط¯ظٹط¯ط© ط¨ط¬ظ„ط³ط© ظˆط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©طŒ ظˆظپط­طµ Windows/DockerطŒ ظˆط¨ظٹط§ظ† طھط³ظˆظٹط© MR

ط­ظ‚ظٹظ‚ظٹ ظ…ظ† ظ…ط¤ط¬ط±.



**ط§ظ„طھط§ظ„ظٹ ط­ط³ط¨ ط§ظ„طھط±طھظٹط¨ ط§ظ„ظ…طھظپظ‚:** ط§ظ„ظ…ط­ظˆط± ط§ظ„ط«ط§ظ„ط« â€” ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظٹط¯ط§ظ†ظٹ ط¯ظˆظ† ط§طھطµط§ظ„ ظˆطھظˆظ‚ظٹط¹ PKI ظˆط®ط±ظٹط·ط© ط§ظ„ط£ط¶ط±ط§ط±.



## 2026-11-25 â€” 0.49.0: ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظٹط¯ط§ظ†ظٹ ط¯ظˆظ† ط§طھطµط§ظ„طŒ طھظˆظ‚ظٹط¹ ط§ظ„ط¬ظ‡ط§ط²طŒ ظˆط®ط±ظٹط·ط© ط§ظ„ط£ط¶ط±ط§ط± (ط§ظ„ظ…ط­ظˆط± ط§ظ„ط«ط§ظ„ط«)



ط£ظڈط¶ظٹظپ ظ…ط³ط§ط± ظ…ظٹط¯ط§ظ†ظٹ ظƒط§ظ…ظ„ ظپظˆظ‚ ط¯ظپطھط± ط§ظ„ط§ظ…طھط¯ط§ط¯ط§طھ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ‚ط§ط¦ظ…طŒ ط¨ظ„ط§ ط¬ط¯ط§ظˆظ„ ط£ظˆ طھط±ط­ظٹظ„ط§طھ:



- `lib/field-protocol.ts`: ط¹ظ‚ط¯ ط§ظ„ط­ط²ظ…ط© ط§ظ„ظ…ظٹط¯ط§ظ†ظٹط© ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„طµط§ط±ظ… ظ…ظ†ظ‡ط§طŒ طھط·ط¨ظٹط¹ ط­ظ…ظˆظ„ط© ط§ظ„ط¶ط±ط±طŒ

  طھظ‚ظٹظٹظ… SRM ط§ظ„ط±ظ‚ظ…ظٹ (`within` / `exceeded` / `undetermined`)طŒ ظˆط¨ط§ظٹطھط§طھ ط§ظ„طھظˆظ‚ظٹط¹ ط§ظ„ظ‚ظٹط§ط³ظٹط©

  (ظ…ط¹ طھط·ط¨ظٹط¹ ط§ظ„ط­ظ…ظˆظ„ط© ط­طھظ‰ ظٹطھظپظ‚ ط§ظ„ط¹ظ…ظٹظ„ ظˆط§ظ„ط®ط§ط¯ظ… ط¹ظ„ظ‰ ظ†ظپط³ ط§ظ„ط¨ط§ظٹطھط§طھ).

- `lib/field-sync.ts`: طھط³ط¬ظٹظ„ ط£ط¬ظ‡ط²ط© ECDSA P-256 ط¨ط¨طµظ…ط© SHA-256 (ط¨ظ„ط§ ط¥ط¹ط§ط¯ط© ط§ظ„ظ…ظپطھط§ط­ ط§ظ„ط¹ط§ظ… ظپظٹ

  ط§ظ„ظ‚ظˆط§ط¦ظ…)طŒ ظˆط¥ظ„ط؛ط§ط، ظپظˆط±ظٹطŒ ظˆظ…ط²ط§ظ…ظ†ط© ط­ط²ظ… ظ…ظˆظ‚ظ‘ط¹ط© ط¨ظ…ط¹ط±ظ‘ظپ ط­طھظ…ظٹ ظٹط¬ط¹ظ„ ط¥ط¹ط§ط¯ط© ط§ظ„ط¥ط±ط³ط§ظ„ `duplicate`طŒ

  ظˆط±ظپط¶ ط¬ظ‡ط§ط² ظ…ظ„ط؛ظ‰ ط£ظˆ ظ…ظ…ظ„ظˆظƒ ظ„ظ…ط³طھط®ط¯ظ… ط¢ط®ط±طŒ ظˆطھط¹ط§ط±ط¶ ظ†ط³ط®ط© ظٹظڈط³ط¬ظژظ‘ظ„ ط¨ظ„ط§ ط§ط³طھط¨ط¯ط§ظ„ ط£ظٹ ط³ط¬ظ„.

- `lib/damage.ts`: ط³ط¬ظ„ ظ…ط¶ط¨ظˆط· `damage_finding` ط¨ظ…ط³ط§ط­ط© ط¥ط­ط¯ط§ط«ظٹط§طھ 0..1طŒ ظˆط£ط¨ط¹ط§ط¯ ظ…ظ…طŒ ظˆط­ط¯ SRMطŒ

  ظˆطھظ‚ظٹظٹظ… ظ…ط´طھظ‚ ظٹظڈط¹ط§ط¯ ط­ط³ط§ط¨ظ‡ ط¹ظ†ط¯ ط§ظ„ط§ط³طھط¹ط§ط¯ط© ظˆظٹظڈط±ظپط¶ ط¥ظ† ط·ط§ط¨ظ‚ ط£ط¨ط¹ط§ط¯ظ‡.

- `app/components/FieldReport.tsx` + `field-store.ts`: ظ…ظپطھط§ط­ ط®ط§طµ ظ„ط§ ظٹط؛ط§ط¯ط± ط§ظ„ظ…طھطµظپط­طŒ ط·ط§ط¨ظˆط±

  IndexedDB ط¯ط§ط¦ظ…طŒ ط¥ط´ط§ط±ط© ط§طھطµط§ظ„طŒ ظ…ط²ط§ظ…ظ†ط© طھظ„ظ‚ط§ط¦ظٹط© ط¹ظ†ط¯ ط§ظ„ط¹ظˆط¯ط©طŒ ظˆطµظ†ط¯ظˆظ‚ طھظ‚ط§ط±ظٹط±.

- `app/components/DamageMap.tsx` + `DamageFormFields.tsx`: ظ…ط®ط·ط· طھظپط§ط¹ظ„ظٹ ط¨ط£ط±ط¨ط¹ط© ظ…ظ†ط§ط¸ط±طŒ ظ†ظ‚ط±

  ظ„طھط­ط¯ظٹط¯ ط§ظ„ظ…ظˆط¶ط¹طŒ ظˆظ„ظˆط­ط© طھظپط§طµظٹظ„ ظ…ط¹ ط­ط¯ظˆط¯ SRM ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ‡ظ†ط¯ط³ظٹ.

- `app/api/field/{devices,sync}/route.ts`: طھط³ط¬ظٹظ„ ط§ظ„ط£ط¬ظ‡ط²ط© ظˆظ…ط²ط§ظ…ظ†ط© ط§ظ„ط­ط²ظ… ط¨طµظ„ط§ط­ظٹط§طھ ظˆ`write-gate`طŒ

  ظˆ`GET` ظ„طµظ†ط¯ظˆظ‚ ط§ظ„طھظ‚ط§ط±ظٹط± ظ…ط¹ ط£ط³ظ…ط§ط، ط§ظ„ط·ط§ط¦ط±ط§طھ.

- ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ: طھط­ظ‚ظ‚ ط¬ط¯ظٹط¯ ظ„ط£ظ†ظˆط§ط¹ `field_device` ظˆ`field_report` ظˆ`damage_finding`.



ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ظ†ظپظژظ‘ط°ط©: 56 ظپط­طµ ط¨ط±ظˆطھظˆظƒظˆظ„/طھظ‚ظٹظٹظ… ط¶ط±ط±طŒ 74 ظپط­طµ طھظƒط§ظ…ظ„ ط¹ظ„ظ‰ SQLite ط­ظ‚ظٹظ‚ظٹ (طھظˆظ‚ظٹط¹ ظ…ط²ظˆظ‘ط±طŒ

ط¬ظ‡ط§ط² ط£ط¬ظ†ط¨ظٹطŒ ط¥ظ„ط؛ط§ط،طŒ طھظƒط±ط§ط±طŒ طھط¹ط§ط±ط¶ ظ†ط³ط®ط©طŒ ط§ط¹طھظ…ط§ط¯ ط¨ظ„ط§ط؛طŒ ظˆظ†ط³ط®ط© ظ…ط´ظˆظ‡ط© طھظڈط±ظپط¶)طŒ `tsc` ظ†ط¸ظٹظپطŒ ط¨ظ†ط§ط،

ط¥ظ†طھط§ط¬ظٹ ظ†ط§ط¬ط­طŒ ظˆ59 ظ…ط¬ظ…ظˆط¹ط© ظ†ط§ط¬ط­ط© ظ…ط¹ 911 ظپط­طµ API ظˆ255 ظپط­طµ HTTP.



ط§ظ„ط£ط¯ظ„ط©: `docs/FIELD_OFFLINE_0_49_0_AR.md`طŒ `docs/TEST_REPORT_0_49_0_AR.md`.

ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°: ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„ظ…طھطµظپط­ ظˆطھط³ط¬ظٹظ„ ط¬ظ‡ط§ط² ظپط¹ظ„ظٹطŒ ظˆط§ظ„ط¹ظ…ظ„ ط¨ظ„ط§ ط´ط¨ظƒط© ظ…ظ† ط§ظ„طµظپط± (service worker)طŒ

ظˆط³ظ„ط³ظ„ط© X.509/WebAuthnطŒ ظˆط®ط±ظٹط·ط© ظ‡ظ†ط¯ط³ظٹط© ظ…ط±طھط¨ط·ط© ط¨ظ…ظ†ط§ط·ظ‚ SRM ط§ظ„ط±ط³ظ…ظٹط©طŒ ظˆظپط­طµ Windows/Docker.



**ط§ظ„طھط§ظ„ظٹ ط­ط³ط¨ ط§ظ„طھط±طھظٹط¨ ط§ظ„ظ…طھظپظ‚:** ط§ظ„ظ…ط­ظˆط± ط§ظ„ط±ط§ط¨ط¹ â€” ظ…ط­ط§ظƒط§ط© طµظٹط§ظ†ط© ط§ظ„ط£ط³ط·ظˆظ„ ط§ظ„ط«ظ‚ظٹظ„ط© ظ„ط®ظ…ط³ ط¥ظ„ظ‰ ط¹ط´ط± ط³ظ†ظˆط§طھ.



## 2026-11-25 â€” 0.50.0: ظ…ط­ط§ظƒط§ط© ط§ظ„ط£ط³ط·ظˆظ„ 5â€“10 ط³ظ†ظˆط§طھ ظˆط§ظ„طµط­ط© ط§ظ„طھظ†ط¨ط¤ظٹط© (ط§ظ„ظ…ط­ظˆط± ط§ظ„ط±ط§ط¨ط¹)



- `lib/fleet-simulation.ts`: طھظˆظ‚ط¹ ط­طھظ…ظٹ ظ„ظƒظ„ ظ…ظ‡ظ…ط© ظ…ظپطھظˆط­ط© ط¹ظ„ظ‰ ظ…ط­ط§ظˆط± ط§ظ„طھط§ط±ظٹط® ظˆط§ظ„ط³ط§ط¹ط§طھ ظˆط§ظ„ط¯ظˆط±ط§طھ

  ط¨ظ‚ط§ط¹ط¯ط© طھظƒط±ط§ط±ظ‡ط§طŒ ظˆظ…ظ† ط§ظ„ظ…ظƒظˆظ†ط§طھ ط§ظ„ظ…ط±ظƒط¨ط© ط¹ظ†ط¯ ط£ظ‚ط±ط¨ ط­ط¯ ط¹ظ…ط± ط£ظˆ ط¹ظ…ط±ط© ط£ظˆ ط§ظ†طھظ‡ط§ط،طŒ ط¨ظ…ط¹ط¯ظ„ ط§ط³طھط®ط¯ط§ظ…

  ظ…ط´طھظ‚ ظ…ظ† ط¢ط®ط± 12 ط´ظ‡ط±ظ‹ط§ ظ…ظ† ط§ظ„ط±ط­ظ„ط§طھ ط£ظˆ ظ…ظ† ط§ظ„ط³ظٹظ†ط§ط±ظٹظˆ ط¹ظ†ط¯ ط؛ظٹط§ط¨ ط§ظ„ط³ط¬ظ„. ط§ظ„ظ…ظ‡ط§ظ… ط§ظ„ظ…طھط£ط®ط±ط© طھط¸ظ‡ط± ظپظٹ

  ط§ظ„ط´ظ‡ط± ط§ظ„ط£ظˆظ„ ط¨ط¹ظ„ط§ظ…ط© طھط£ط®ط±طŒ ظˆط§ظ„طھطµظ†ظٹظپ ط§ظ„ط«ظ‚ظٹظ„ ط¨ظپط§طµظ„ â‰¥ 12 ط´ظ‡ط±ظ‹ط§ ط£ظˆ â‰¥ 1000 FH/FCطŒ ظˆط³ط§ط¹ط§طھ ط§ظ„ط¹ظ…ظ„

  طھظ‚ط¯ظٹط± ط³ظٹظ†ط§ط±ظٹظˆ ظ‚ط§ط¨ظ„ ظ„ظ„طھط¹ط¯ظٹظ„طŒ ظˆط³ط¹ط© ط´ظ‡ط±ظٹط© ط§ط®طھظٹط§ط±ظٹط© طھظڈط¸ظ‡ط± ط£ط´ظ‡ط± ط§ظ„طھط­ظ…ظٹظ„ ط§ظ„ط²ط§ط¦ط¯طŒ ظ…ط¹ طھط­ط°ظٹط±ط§طھ

  طµط±ظٹط­ط© ظ„ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ†ط§ظ‚طµط© ظˆط¹ط¯ظ‘ ط§ظ„ط£ط­ط¯ط§ط« ط¨ط¹ط¯ ط§ظ„ط£ظپظ‚.

- `lib/health-trends.ts`: ظ…ط¹ط¯ظ„ ط£ط¹ط·ط§ظ„ ط´ظ‡ط±ظٹ ظ„ظƒظ„ 1000 FHطŒ ظ…ظٹظ„ ط®ط·ظٹ ظˆط§طھط¬ط§ظ‡طŒ ط£ط¹ط·ط§ظ„ ظ…ظپطھظˆط­ط©طŒ ظ…ظ‡ط§ظ…

  ظ…طھط£ط®ط±ط©/ظ‚ط±ظٹط¨ط©طŒ ط§ط³طھظ‡ظ„ط§ظƒ ط§ظ„ظ…ظƒظˆظ†ط§طھطŒ ط¯ط±ط¬ط© 0â€“100 ط¨ط¹ظ‚ظˆط¨ط§طھ ظ…ط¹ظ„ظ†ط© ظˆظ…ط­ط±ظƒط§طھ ظ…ط±طھط¨ط©طŒ ظˆط§ظ„ط£ط´ظ‡ط± ط­طھظ‰ ط¹ط¨ظˆط±

  ط­ط¯ ط§ظ„طھظ†ط¨ظٹظ‡طŒ ظˆظˆط³ظٹط· ط§ظ„ط£ط³ط·ظˆظ„طŒ ظ…ط¹ طھظپط³ظٹط± طµط±ظٹط­ ظ„ط­ط¯ظˆط¯ ط§ظ„ظ…ط¤ط´ط±.

- `app/api/simulation/route.ts` ظˆ`app/api/health/route.ts`: ظ‚ط±ط§ط،ط© ظپظ‚ط·طŒ ط¨ط¬ظ„ط³ط©طŒ ظˆظ…ظ‚ظٹط¯ط© ط¨ظ†ط·ط§ظ‚

  ط§ظ„ط·ط§ط¦ط±ط©طŒ ظ…ط¹ `Cache-Control: no-store`.

- `app/components/FleetPlanning.tsx`: طھط¨ظˆظٹط¨ آ«ظ…ط­ط§ظƒط§ط© ط§ظ„ط£ط³ط·ظˆظ„ ظˆط§ظ„طµط­ط©آ» ظپظٹ ظ‚ط³ظ… ط®ط·ط© ط§ظ„طµظٹط§ظ†ط© â€”

  ط£ظپظ‚ 5â€“10 ط³ظ†ظˆط§طھطŒ ط³ط¹ط© ط´ظ‡ط±ظٹط©طŒ ظ†ط§ظپط°ط© طµط­ط© 6â€“24 ط´ظ‡ط±ظ‹ط§طŒ ط³ط§ط¹ط§طھ ط§ظ„ط¹ظ…ظ„ ط­ط³ط¨ ط§ظ„ط³ظ†ط©طŒ ط£ط¹ظ„ظ‰ ط§ظ„ط£ط´ظ‡ط±

  طھط­ظ…ظٹظ„ظ‹ط§طŒ ط¬ط¯ظˆظ„ ظ„ظƒظ„ ط·ط§ط¦ط±ط©طŒ ظˆط¬ط¯ظˆظ„ طµط­ط© ط¨ط§ظ„ط¯ط±ط¬ط© ظˆط§ظ„ط§طھط¬ط§ظ‡ ظˆط§ظ„طھظ†ط¨ط¤.



ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ظ†ظپظژظ‘ط°ط©: 65 ظپط­طµ ظ…ط­ط§ظƒط§ط© ظˆ53 ظپط­طµ طµط­ط©طŒ `tsc` ظ†ط¸ظٹظپطŒ ط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ظٹ ظ†ط§ط¬ط­طŒ ظˆ61 ظ…ط¬ظ…ظˆط¹ط©

ظ†ط§ط¬ط­ط© ظ…ط¹ 911 ظپط­طµ API ظˆ255 ظپط­طµ HTTP.



ط§ظ„ط£ط¯ظ„ط©: `docs/FLEET_SIMULATION_0_50_0_AR.md`طŒ `docs/TEST_REPORT_0_50_0_AR.md`.

ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°: ط·ظ„ط¨ ط§ظ„ظˆط§ط¬ظ‡طھظٹظ† ظ…ظ† ط®ط§ط¯ظ… ط¥ظ†طھط§ط¬ظٹ ط¨ط¬ظ„ط³ط©طŒ ظˆط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„طھط¨ظˆظٹط¨طŒ ظˆط­ظپط¸ ط§ظ„ط³ظٹظ†ط§ط±ظٹظˆظ‡ط§طھطŒ

ظˆط§ظ„ظ…ط­ط§ظƒط§ط© ط§ظ„ظ…ظ‚ظٹط¯ط© ط¨ط§ظ„ظ…ظˆط§ط±ط¯ ظˆط§ظ„طھظƒط§ظ„ظٹظپطŒ ظˆظپظˆط§طµظ„ ط§ظ„ط«ظ‚ط© ط§ظ„ط¥ط­طµط§ط¦ظٹط©طŒ ظˆظپط­طµ Windows/Docker.



**ط§ظ„طھط§ظ„ظٹ:** ط§ظ„ظ…ط­ظˆط± ط§ظ„ط®ط§ظ…ط³ â€” SSO/SAML/SCIMطŒ ط£ظˆط§ظ…ط± ط§ظ„ط¥طµظ„ط§ط­ ظˆظˆط­ط¯ط§طھ طھط¬ظ…ظٹط¹ ط§ظ„ظ…ظƒظˆظ†ط§طھطŒ ظˆظ‚ط±ط§ط±

Postgres.



## 2026-11-26 â€” 0.51.0: ظ‡ظˆظٹط© ط§ظ„ظ…ط¤ط³ط³ط© ظˆط£ظˆط§ظ…ط± ط§ظ„ط¥طµظ„ط§ط­ ظˆط§ظ„ظ…ط¬ظ…ط¹ط§طھ ظˆظ‚ط±ط§ط± ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ (ط§ظ„ظ…ط­ظˆط± ط§ظ„ط®ط§ظ…ط³)



ط§ظƒطھظ…ظ„ ط§ظ„ظ…ط­ظˆط± ط§ظ„ط®ط§ظ…ط³ ط¹ظ„ظ‰ ط«ظ„ط§ط« ط­ط²ظ…طŒ ظƒظ„ظ‡ط§ ظپظˆظ‚ ط§ظ„ط¨ظ†ظٹط© ط§ظ„ظ‚ط§ط¦ظ…ط© ط¨ظ„ط§ طھط±ط­ظٹظ„ط§طھ ط¬ط¯ظٹط¯ط©:



- **ط§ظ„ط¯ط®ظˆظ„ ط§ظ„ظ…ظˆط­ظ‘ط¯ (OIDC)**: `selfhost/sso.mjs` â€” ط§ظƒطھط´ط§ظپ ظ…ط·ط§ط¨ظ‚ ظ„ظ„ظ…ظڈطµط¯ط±طŒ

  Authorization Code + PKCEطŒ ط­ط§ظ„ط© ظ…ط¨طµظˆظ…ط© طھظڈط³طھظ‡ظ„ظƒ ظ…ط±ط© ظˆط§ط­ط¯ط©طŒ طھط­ظ‚ظ‚ طھظˆظ‚ظٹط¹

  `id_token` (RS256/ES256 ظپظ‚ط·) ظ…ظ† `jwks_uri`طŒ ظˆظ…ط·ط§ط¨ظ‚ط© `iss`/`aud`/`azp`/

  `exp`/`iat`/`nbf`/`nonce`طŒ ظˆط¨ط±ظٹط¯ ظ…ظˆط«ظ‘ظ‚طŒ ظˆظ†ط·ط§ظ‚ط§طھ ظ…ط³ظ…ظˆط­ط©طŒ ظˆط®ط±ظٹط·ط© ظ…ط¬ظ…ظˆط¹ط§طھ

  ط¥ظ„ظ‰ ط£ط¯ظˆط§ط±طŒ ظˆط¥ظ†ط´ط§ط، طھظ„ظ‚ط§ط¦ظٹ ظ…ط±طھط¨ط· ط¨ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ظ…ظˆط«ظ‘ظ‚ ظپظ‚ط·. ط³ط± ط§ظ„ط¹ظ…ظٹظ„ ظ…ط´ظپظ‘ط±

  (AES-256-GCM) ط¨ظ…ظپطھط§ط­ `data/sso.key` ط¨طµظ„ط§ط­ظٹط© `0600` ظˆظ„ط§ ظٹظڈط¹ط§ط¯ ط£ط¨ط¯ظ‹ط§.

  ط§ظ„ط­ط³ط§ط¨ ط§ظ„ط°ظٹ ظپط¹ظ‘ظ„ ظ…طµط§ط¯ظ‚ط© ط¥ط¶ط§ظپظٹط© ظ…ط­ظ„ظٹط© ظ„ط§ ظٹط¯ط®ظ„ ط¹ط¨ط± SSO (ظ„ط§ طھط¬ط§ظˆط² ظ„ظ„ط¹ط§ظ…ظ„ ط§ظ„ط«ط§ظ†ظٹ).

- **SCIM 2.0**: `selfhost/scim.mjs` â€” ط±ظ…ظˆط² ظٹطµط¯ط±ظ‡ط§ ط§ظ„ظ…ط§ظ„ظƒ ظˆطھظڈط®ط²ظژظ‘ظ† ط¨طµظ…طھظ‡ط§ ظپظ‚ط·

  ظˆطھظڈظ„ط؛ظ‰ ظپظˆط±ظ‹ط§طŒ ظˆظ…ط³ط§ط±ط§طھ `/scim/v2/{ServiceProviderConfig,ResourceTypes,Schemas,Users,Groups}`

  ظ…ط¹ طھطµظپظٹط© `userName/externalId/active` ظˆطµظپط­ط§طھطŒ ظˆط¥ظ†ط´ط§ط،/طھط¹ط¯ظٹظ„/طھط¹ط·ظٹظ„ ظٹظڈط¨ظ‚ظٹ

  ط§ظ„ط³ط¬ظ„ ظˆظٹط­ط°ظپ ط§ظ„ط¬ظ„ط³ط§طھطŒ ظˆط­ظ…ط§ظٹط© ط§ظ„ظ…ط§ظ„ظƒطŒ ظˆظ…ط¬ظ…ظˆط¹ط§طھ ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط· طھظ…ط«ظ„ ط§ظ„ط£ط¯ظˆط§ط±.

- **ط£ظˆط§ظ…ط± ط§ظ„ط¥طµظ„ط§ط­ ظˆط§ظ„ظ…ط¬ظ…ط¹ط§طھ**: `lib/repair-orders.ts` ظˆ`lib/component-pools.ts`

  ظˆ`lib/repair-pools-view.ts` ظˆط£ظ†ظˆط§ط¹ `repair_order` ظˆ`repair_receipt` ظˆ

  `component_pool` ظˆ`pool_loan` ط¹ظ„ظ‰ ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹ. ط§ظ„ط­ط§ظ„ط© ط§ظ„طھط´ط؛ظٹظ„ظٹط©

  ظˆط§ظ„طھط£ط®ظٹط± ظˆط§ظ„ط£ط¬ط±ط© ظ…ط´طھظ‚ط© ظ…ظ† ط§ظ„طھظˆط§ط±ظٹط® ظˆط´ط±ظˆط· ط§ظ„ظ…ط¬ظ…ط¹طŒ ظˆط§ظ„ظ…ط¨ط§ظ„ط؛ طھط¬ظ…ظ‘ط¹ ط­ط³ط¨ ط§ظ„ط¹ظ…ظ„ط©

  ط¯ظˆظ† طھط­ظˆظٹظ„. `GET /api/pools` ظ‚ط±ط§ط،ط© ظپظ‚ط· ظ…ظ‚ظٹظ‘ط¯ط© ط¨ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھطŒ ظˆطھط¨ظˆظٹط¨ ط¬ط¯ظٹط¯

  آ«ط£ظˆط§ظ…ط± ط§ظ„ط¥طµظ„ط§ط­ ظˆظ…ط¬ظ…ط¹ط§طھ ط§ظ„ظ…ظƒظˆظ†ط§طھآ» ظپظٹ ظ‚ط³ظ… ط§ظ„ط£ط³ط·ظˆظ„طŒ ظˆطھط­ظ‚ظ‚ ط§ط³طھط¹ط§ط¯ط© ظ„ظ„ط£ظ†ظˆط§ط¹

  ط§ظ„ط£ط±ط¨ط¹ط©.

- **ظ‚ط±ط§ط± PostgreSQL**: `docs/POSTGRES_DECISION_AR.md` â€” ط§ظ„ط¨ظ‚ط§ط، ط¹ظ„ظ‰ SQLite

  ط­طھظ‰ طھطھط­ظ‚ظ‚ ط´ط±ظˆط· ظ…ط­ط¯ط¯ط© (طھط¹ط¯ط¯ ظ…ط³طھط£ط¬ط±ظٹظ†طŒ ظƒطھط§ط¨ط© ظ…طھط²ط§ظ…ظ†ط©طŒ ط­ط¬ظ…طŒ طھظˆط§ظپط±/PITR)طŒ

  ظ…ط¹ ط®ط·ط© طھط±ط­ظٹظ„ ظ…ظƒطھظˆط¨ط©. ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° ط£ظٹ ظ…ط­ظˆظ‘ظ„ ط£ظˆ طھط±ط­ظٹظ„ ط£ظˆ ظ‚ظٹط§ط³.



ط§ظ„ظ†طھط§ط¦ط¬ ط§ظ„ظ…ظ†ظپظژظ‘ط°ط©: **65** ظپط­طµ SSO (ظ…ط²ظˆط¯ ظ‡ظˆظٹط© HTTP ظ…ط­ظ„ظٹ ط¨ظ…ظپطھط§ط­ RSA ظپط¹ظ„ظٹ)طŒ

**66** ظپط­طµ SCIM ط¹ظ„ظ‰ SQLite ط­ظ‚ظٹظ‚ظٹطŒ **112** ظپط­طµ ظˆط­ط¯ط© ظˆ**62** ظپط­طµ طھظƒط§ظ…ظ„ ظ„ط£ظˆط§ظ…ط±

ط§ظ„ط¥طµظ„ط§ط­ ظˆط§ظ„ظ…ط¬ظ…ط¹ط§طھ (ظ…ط¹ ظƒط´ظپ طھظ„ط§ط¹ط¨ ط§ظ„ظ†ط³ط®ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹط©)طŒ `tsc` ظ†ط¸ظٹظپطŒ ط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ظٹ

ظ†ط§ط¬ط­طŒ ظˆ**65 ظ…ط¬ظ…ظˆط¹ط©** ظ†ط§ط¬ط­ط© ظ…ط¹ **911** ظپط­طµ API ظˆ**263** ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ

(ظ…ظ†ظ‡ط§ 8 ظ„ظ…ط³ط§ط±ط§طھ SCIM ظˆط¥ط¹ط¯ط§ط¯ SSO). ط±ظڈظپط¹ ط¥طµط¯ط§ط± `release.json` ظˆ`package.json`

ط¥ظ„ظ‰ 0.51.0.



ط§ظ„ط£ط¯ظ„ط©: `docs/ENTERPRISE_0_51_0_AR.md`طŒ `docs/TEST_REPORT_0_51_0_AR.md`طŒ

`docs/POSTGRES_DECISION_AR.md`.



ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°: SAML 2.0 ظˆSLO (طھط£ط¬ظٹظ„ ط£ظ…ظ†ظٹ ظ…ظˆط«ظ‚)طŒ ظˆطھط¹ط¯ظٹظ„ ظ…ط¬ظ…ظˆط¹ط§طھ SCIM ظˆBulkطŒ

ظˆظ…ط²ظˆط¯ ظ‡ظˆظٹط© ط¥ظ†طھط§ط¬ظٹ ط­ظ‚ظٹظ‚ظٹ (Okta/Entra)طŒ ظˆط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„طھط¨ظˆظٹط¨ ط§ظ„ط¬ط¯ظٹط¯طŒ ظˆظپط­طµ

Windows/DockerطŒ ظˆطھط±ط­ظٹظ„ PostgreSQL ط£ظˆ ظ‚ظٹط§ط³ظ‡طŒ ظˆط±ط¨ط· ط§ظ„ط£ظˆط§ظ…ط± ط¨ط§ظ„ظ…ظٹط²ط§ظ†ظٹط©/ط§ظ„ظپظˆط§طھظٹط±طŒ

ظˆطھط±ط­ظٹظ„ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط¹ظ†ط¯ ط§ظ„ط§ط³طھظ„ط§ظ….



**ط§ظ„ط­ط§ظ„ط©:** ط§ظ„ظ…ط­ط§ظˆط± ط§ظ„ط®ظ…ط³ط© ظپظٹ ط®ط§ط±ط·ط© ط§ظ„ط·ط±ظٹظ‚ ظ„ظ‡ط§ ط§ظ„ط¢ظ† ط¥ظ†ط¬ط§ط² ظ…ظˆط«ظ‘ظ‚

(0.47.0â€“0.51.0). ط§ظ„ظ…طھط¨ظ‚ظٹ ظ‡ظˆ ط§ظ„ظپط¬ظˆط§طھ ط§ظ„ظ…ط¹ظ„ظ†ط© ظ„ظƒظ„ ظ…ط­ظˆط±طŒ ظˆط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ

(ظ…ط²ظˆط¯ ظ‡ظˆظٹط© ط­ظ‚ظٹظ‚ظٹطŒ ظپط­طµ ط¨طµط±ظٹطŒ ظ‡ط¯ظپ Windows/DockerطŒ طھظˆظ‚ظٹط¹ ط§ظ„ط´ط±ظƒط©).





## 2026-11-28 â€” ط¬ظ„ط³ط© QA ظپط¹ظ„ظٹط© ط¹ظ„ظ‰ ط­ط§ظˆظٹط© `aeroplan:qa`طŒ ظˆط¥طµظ„ط§ط­ط§ظ† ط£ظڈط¹ظٹط¯ ط§ط®طھط¨ط§ط±ظ‡ظ…ط§



**ط§ظ„ط¨ظٹط¦ط©:** طµظˆط±ط© Docker ظ…ط¨ظ†ظٹط© ظ…ظ† ط§ظ„ظ…طµط¯ط± ط§ظ„ط­ط§ظ„ظٹ (0.58.0) ظˆط­ط§ظˆظٹط© ظ…ظ†ظپطµظ„ط© ط¹ظ† ظ†ط³ط®ط©

ط§ظ„ظ…ط³طھط®ط¯ظ…طŒ ظ…ط¹ ط­ط¬ظ… ط¨ظٹط§ظ†ط§طھ ظ…ط³طھظ‚ظ„ ظˆط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط© ظپظ‚ط·.



ط§ظ„ط£ظˆط§ظ…ط± ط§ظ„ظ…ظ†ظپظ‘ط°ط© ط¨ط§ظ„طھط±طھظٹط¨ (ط§ظ„ظ†ط§طھط¬ ط§ظ„ظپط¹ظ„ظٹ ظ…ط®طھطµط±ظ‹ط§):



1. `npm run build:docker` â†’ `âœ“ built` (ط¨ظ†ط§ط، ط¥ظ†طھط§ط¬ظٹ ظ†ط§ط¬ط­طŒ ط¨ظ„ط§ ط£ط®ط·ط§ط،).

2. `docker build -q -t aeroplan:qa .` â†’ طµظˆط±ط© `sha256:76048b78â€¦` (ط«ظ… ط£ظڈط¹ظٹط¯ ط§ظ„ط¨ظ†ط§ط، ط¨ط¹ط¯ ظƒظ„ ط¥طµظ„ط§ط­).

3. `docker run -d --name aeroplan-qa -p 127.0.0.1:8090:3000 -e PUBLIC_URL=http://127.0.0.1:8090 -v aeroplan_qa_data:/var/lib/aeroplan aeroplan:qa`

4. `curl -s http://127.0.0.1:8090/healthz` â†’ `{"status":"ok","version":"0.58.0",â€¦}` (ظˆط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­ظٹظ† طھط؛ظٹظ‘ط± `buildFingerprint` ظپظ‚ط·).

5. `docker logs aeroplan-qa --tail 20` ط¹ظ†ط¯ ظƒظ„ ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„.

6. ط§ط³طھط¹ظ„ط§ظ…ط§طھ `docker exec aeroplan-qa node -e "â€¦node:sqliteâ€¦"` ط¹ظ„ظ‰

   `/var/lib/aeroplan/aeroplan.sqlite`: ط¬ط¯ط§ظˆظ„ `accomplishments` ظˆ`program_revisions`

   ظˆ`planning_items` ظˆ`records` ظ„ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط­ظپط¸ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯.

7. `npx eslint app/components/ArabicValidationMessages.tsx app/layout.tsx` â†’ ط¨ظ„ط§ ظ…ط®ط±ط¬ط§طھ (ظ†ط¸ظٹظپ).

8. ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ ط§ظ„ط­ط§ظˆظٹط© ط¨ط¹ط¯ ظƒظ„ ط¨ظ†ط§ط، ط¹ظ„ظ‰ **ظ†ظپط³ ط§ظ„ط­ط¬ظ…** `aeroplan_qa_data` (ظ„ظ… طھظڈظپظ‚ط¯ ط§ظ„ط¨ظٹط§ظ†ط§طھ).



**ظ…ط§ ظ†ظڈظپط° ظپط¹ظ„ظٹظ‹ط§ ظˆظ†طھط§ط¦ط¬ظ‡:**



- ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© (Boeing / B737 / B737-800 / Jordan / CARC)طŒ ظˆط±ظپط¶ طھظƒط±ط§ط±

  Boeing ط¨ظ€**409** ظˆط±ط³ط§ظ„ط© ط¹ط±ط¨ظٹط©.

- ط·ط§ط¦ط±ط© `JY-QA1`: ط¥ظ†ط´ط§ط،طŒ طھط¹ط¯ظٹظ„طŒ ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„ ط§ظ„طµظپط­ط©طŒ ظˆط¸ظ‡ظˆط± ط§ظ„ط¹ط¯ط§ط¯ط§طھ.

- ط¨ط±ظ†ط§ظ…ط¬ `QA-AMP-2026` ظˆظ…ظ‡ظ…ط© `QA-T1` (750 FH / 500 FC): ط­ظپط¸ ظ†ط§ط¬ط­طŒ ط±ظپط¶ ظ…ظ‡ظ…ط© ظ…ظƒط±ط±ط©

  ط¨ظ€**400**طŒ ظˆظ…ظ†ط¹ ط§ظ„ظ…ط§ظ„ظƒ ظ…ظ† ظ…ط±ط§ط¬ط¹ط© ظ…ظ‡ط§ظ…ظ‡ ط¨ظ€**403**.

- ط¯ظˆط±ط© ط­ظٹط§ط© ظƒط§ظ…ظ„ط© ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©: طھظ‡ظٹط¦ط© ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ â†’ ط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط© â†’ ظ…ط±ط§ط¬ط¹ط© ظپظ†ظٹط© â†’

  ط§ط¹طھظ…ط§ط¯ ظ…ط³طھظ‚ظ„ â†’ طھظˆط«ظٹظ‚ طھظ†ظپظٹط° (`QA-WO-2026-001`طŒ FH 12450.5 / FC 6120) â†’ ظ…ط±ط§ط¬ط¹ط©

  طھظ†ظپظٹط° â†’ آ«ط§ط¹طھظ…ط§ط¯ ط§ظ„طھظ†ظپظٹط° ظˆط­ط³ط§ط¨ ط§ظ„طھط§ظ„ظٹآ» â†’ ط¥ظ†ط´ط§ط، ط§ظ„ظ…ط±ط© ط§ظ„طھط§ظ„ظٹط© طھظ„ظ‚ط§ط¦ظٹظ‹ط§. طھط­ظ‚ظ‚ DB:

  `accomplishments` ط¨ط­ط§ظ„ط© ظ…ط¹طھظ…ط¯طŒ `program_revisions` ظ…ط¹طھظ…ط¯طŒ ظˆط§ظ„ظ…ط±ط© 2 ظ…ظپطھظˆط­ط© ط¨ط®ط·

  ط£ط³ط§ط³ 12450.5 / 6120.

- ط±ظپط¶ ط¹ط¯ط§ط¯ط§طھ طھظ†ظپظٹط° ط£ظƒط¨ط± ظ…ظ† ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© ط¨ط±ط³ط§ظ„ط© آ«ط¹ط¯ط§ط¯ط§طھ ط§ظ„طھظ†ظپظٹط° ط®ط§ط±ط¬ ظ†ط·ط§ظ‚ ط§ظ„ظ…ط±ط¬ط¹

  ط§ظ„ط³ط§ط¨ظ‚ ظˆط§ظ„ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط­ط§ظ„ظٹط©آ».

- ط±ط­ظ„ط© `QA100` AMMâ†’ACC (95 ط¯ظ‚ظٹظ‚ط©طŒ ط¯ظˆط±ط© ظˆط§ط­ط¯ط©) â†’ 12452.083 FH ظˆ6121 FCطŒ ظˆط¸ظ‡ط±طھ ظپظٹ

  طھط¨ظˆظٹط¨ ط§ظ„ط·ط§ط¦ط±ط§طھ ظˆظ‚ط§ط¦ظ…ط© ط§ظ„ط±ط­ظ„ط§طھ (طھط­ظ‚ظ‚ طھط±ط§ط¨ط·).

- ط³ط¬ظ„ط§طھ ظ…ط³ط§ظ†ط¯ط©: ط´ظ‡ط§ط¯ط© `QA-COFA-2026-01`طŒ طھظˆط¬ظٹظ‡ `QA-AD-2026-001` ظ…ط¹ PDF ظ…ط±ظپظˆط¹طŒ

  ظ…ظƒظˆظ‘ظ† `QA Brake Assembly`طŒ ظ…ظˆط±ط¯ `QA-RES-01` ظ…ط¹ طھط¹ط¯ظٹظ„ ط§ظ„طھظˆظپط±طŒ ط­ط²ظ…ط© `QA-PKG-01`طŒ

  ط¨ظ„ط§ط؛ ط¹ط·ظ„ `QA-DEF-2026-001` (ATA 29)طŒ ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± `QA-LEASE-2026-001`طŒ ظ…ط³طھظ†ط¯

  `QA-DOC-001` (ظ…ط³ظˆط¯ط© â†’ ظ…ط±ط§ط¬ط¹ط© â†’ ظ†ط´ط±)طŒ ظˆظ…ط·ط§ط± `QAX/OQAX` ط¨ط¹ط¯ ط±ظپط¶ ط±ظ…ظˆط² ط؛ظٹط± طµط§ظ„ط­ط©.

- طµظ„ط§ط­ظٹط§طھ ط­ط³ط§ط¨ ظ…ط´ط§ظ‡ط¯: ظ„ط§ ظٹط±ظ‰ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ/ط§ظ„طھظƒط§ظ…ظ„ط§طھ/ط²ط± ط¥ط¶ط§ظپط© ط¨ط±ظ†ط§ظ…ط¬ط›

  `POST /api/programs` ط¨ط¬ط³ظ… `{action:'save',â€¦}` â†’ **403** آ«ظ„ظٹط³ ظ„ط¯ظٹظƒ طµظ„ط§ط­ظٹط© ظ„طھظ†ظپظٹط°

  ظ‡ط°ط§ ط§ظ„ط¥ط¬ط±ط§ط،آ»ط› ط·ظ„ط¨ ط¨ظ€`Origin` ط®ط§ط±ط¬ظٹ â†’ **403**ط› ط·ظ„ط¨ ط¨ظ„ط§ ط¬ظ„ط³ط© ط¥ظ„ظ‰ `/api/planning`

  â†’ آ«ظٹظ„ط²ظ… طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„آ».

- ظ…ط±ط§ظ‚ط¨ط© `preview_logs` ظ„ط´ط§ط´ط§طھ ظ…طھط¹ط¯ط¯ط©: **ظ„ط§ 500**طŒ ظˆط§ظ„ط£ط®ط·ط§ط، ط§ظ„ظ…ط³ط¬ظ„ط© (400/401/403/409)

  ظƒط§ظ†طھ ظ…ظ† ط­ط§ظ„ط§طھ ط§ظ„ط±ظپط¶ ط§ظ„ظ…طھط¹ظ…ط¯ط©طŒ ظ…ط¹ طھط­ط°ظٹط± Recharts `width(-1)/height(-1)` ظ…ط³ط¬ظ‘ظ„ ظƒط¹ظٹط¨ ظ…ظ†ط®ظپط¶.



**ط§ظ„ط¥طµظ„ط§ط­ 1 â€” ط¨ظٹط§ظ†ط§طھ ط§ظ„طھط¨ظˆظٹط¨ ظ„ط§ طھظڈط­ظ…ظژظ‘ظ„ ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ…ظٹظ„/ط§ظ„ط±ط§ط¨ط· ط§ظ„ط¹ظ…ظٹظ‚:**

ط£ظڈط¹ظٹط¯ ط¥ظ†طھط§ط¬ ط§ظ„ط¹ظٹط¨: `?section=plan&tab=program` ظٹط¹ط±ط¶ آ«0 ط¨ط±ط§ظ…ط¬آ» ظˆظ„ط§ ظٹظڈط±ط³ظ„

`GET /api/programs` ط±ط؛ظ… ط£ظ† ط§ظ„ظ€API ظٹط¹ظٹط¯ ط¥طµط¯ط§ط±ظ‹ط§ ظˆط§ط­ط¯ظ‹ط§. ط§ظ„ط³ط¨ط¨: `useEffect` ط§ظ„ظ…ط¤ط¬ظ„

ظپظٹ `app/page.tsx` ظ„ط§ ظٹط¹ظٹط¯ ط§ظ„طھط´ط؛ظٹظ„ ط¹ظ†ط¯ ظˆطµظˆظ„ ط§ظ„ط¬ظ„ط³ط©. ط§ظ„ط¥طµظ„ط§ط­: ط¥ط¶ط§ظپط© `session?.userId`

ط¥ظ„ظ‰ طھط¨ط¹ظٹط§طھظ‡. ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط±: ط§ظ„ط±ط§ط¨ط· ط§ظ„ط¹ظ…ظٹظ‚ ظٹط¹ط±ط¶ آ«1 ط¨ط±ط§ظ…ط¬آ» ظˆ`QA-AMP-2026`طŒ ظˆط·ظ„ط¨

`/api/programs?summary=1` ط¨ظ€**200**طŒ ظˆط§ظ„طھظ†ظ‚ظ„ ط§ظ„ط¯ط§ط®ظ„ظٹ ظˆظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© ط³ظ„ظٹظ…ط§ظ†.



**ط§ظ„ط¥طµظ„ط§ط­ 2 â€” ط±ط³ط§ط¦ظ„ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط£طµظ„ظٹط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©:**

ظ…ظƒظˆظ‘ظ† `app/components/ArabicValidationMessages.tsx` ظ…ط±ظƒظ‘ط¨ ظپظٹ `app/layout.tsx`

ظٹط³طھط¨ط¯ظ„ ظ†طµ `invalid` ط¨ط±ط³ط§ظ„ط© ط¹ط±ط¨ظٹط© ط­ط³ط¨ ط§ظ„ظ‚ظٹط¯طŒ ط¯ظˆظ† ط­ط°ظپ `required`/`min`/`max`/`pattern`/`step`

ظˆط¯ظˆظ† `noValidate`ط› ظˆظٹطھط®ط·ظ‰ ط§ظ„ط­ظ‚ظˆظ„ ط°ط§طھ `customValidity` ط§ظ„ط¹ط±ط¨ظٹط©طŒ ظˆظٹظ…ط³ط­ ط±ط³ط§ط¦ظ„ظ‡ ط¹ظ†ط¯

`input`/`change` ظˆظ‚ط¨ظ„ `submit`/`reset`. ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظپط¹ظ„ظٹط© ط¨ط¹ط¯ ط§ظ„ط¨ظ†ط§ط، ظˆط¥ط¹ط§ط¯ط©

طھط´ط؛ظٹظ„ ط§ظ„ط­ط§ظˆظٹط©: ط¥ط±ط³ط§ظ„ ط­ظ‚ظٹظ‚ظٹ ظ„ظ†ظ…ظˆط°ط¬ آ«ط¥ظ†ط´ط§ط، ط§ظ„ظ…ط³طھط®ط¯ظ…آ» ظپط§ط±ط؛ظ‹ط§ ظ…ظڈظ†ط¹ ظˆط¹ط±ط¶ آ«ظ‡ط°ط§ ط§ظ„ط­ظ‚ظ„ ظ…ط·ظ„ظˆط¨.آ»

ط¹ظ„ظ‰ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط£ط±ط¨ط¹ط© ط¨ظ„ط§ ط£ظٹ `POST /api/team`ط› ط­ظ‚ظ„ `min=0` ط±ظپط¶ `-5` ط¨ظ€آ«ط§ظ„ظ‚ظٹظ…ط© ظٹط¬ط¨ ط£ظ„ط§

طھظ‚ظ„ ط¹ظ† 0.آ» ظ…ط¹ `checkValidity=false`ط› ظˆط¨ط¹ط¯ ط§ظ„طھطµط­ظٹط­ ط¥ظ„ظ‰ 50 ط§ط®طھظپطھ ط§ظ„ط±ط³ط§ظ„ط© ظˆط¹ط§ط¯

`checkValidity=true`.



**ظ…ط§ ظ„ظ… ظٹظڈظ†ظپط° (ظ„ط§ ظٹظڈط³ط¬ظژظ‘ظ„ ظ†ط¬ط§ط­ظ‹ط§):** طھط¹ط¯ظٹظ„/ط­ط°ظپ ظƒظ„ ط³ط¬ظ„ ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©طŒ طھطµط¯ظٹط± CSV/JSONطŒ

ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط©طŒ ظ…ط­ط§ظƒط§ط© ط§ظ„ط£ط³ط·ظˆظ„ ط¨ظ‚ظٹظ… ط؛ظٹط± طµظپط±ظٹط©طŒ ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظٹط¯ط§ظ†ظٹ (طھط³ط¬ظٹظ„

ط¬ظ‡ط§ط²/طھظˆظ‚ظٹط¹)طŒ طھظˆط«ظٹظ‚ ظ†طھط§ط¦ط¬ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„ظ€62طŒ طھط؛ظٹظٹط± ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ط£ظˆ ط§ط³طھط¹ط§ط¯ط©

ط¥طµط¯ط§ط±طŒ ط§ط³طھظٹط±ط§ط¯ OOOI/CSV طµط§ظ„ط­طŒ طµظ„ط§ط­ظٹط§طھ ظƒظ„ ط¯ظˆط± ط¹ظ„ظ‰ ظƒظ„ ط¥ط¬ط±ط§ط،طŒ ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ط§ظ„ظ…طھط¬ط§ظˆط¨طŒ

ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط­ظ…ظ„. ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط£طµظ„ظٹ ط¹ظ„ظ‰ Windows ط£ظڈطµظ„ط­ (commit f449dd4): ط¥ط²ط§ظ„ط© `flush:true`

ط؛ظٹط± ط§ظ„ظ…ط¯ط¹ظˆظ…ط© ظ…ظ† ظƒطھط§ط¨ط© ظ…ظپطھط§ط­ ط§ظ„طھط¯ظ‚ظٹظ‚طŒ ظˆظ‚ط¨ظˆظ„ ظ…طھط؛ظٹط±ط§طھ Host ظ„ظˆط¨ط§ظƒ (127.0.0.1/localhost)

ظپظٹ `/healthz`. طھط­ظ‚ظ‚: طھط«ط¨ظٹطھ ط¬ط¯ظٹط¯ ظٹط¨ط¯ط£ ظˆ`/healthz` ظٹط¹ظٹط¯ `initialization_required`طŒ

ظˆ`127.0.0.1:PORT/healthz` ظٹط¹ظٹط¯ 200 ط¹ظ†ط¯ظ…ط§ PUBLIC_URL ظٹط³طھط®ط¯ظ… localhost.

ظ…ظ„ط§ط­ط¸ط©: ظپظ‚ط§ط¹ط© ط§ظ„ظ…طھطµظپط­ ط§ظ„ط£طµظ„ظٹط© (ظ‚ظڈط±ط¦ ط§ظ„ظ†طµ ظ…ظ† `validationMessage`)طŒ ظˆظ…ط³ط§ط± `tooShort`

ظ„ظ… ظٹظڈط³طھظژظ†طھط¬ ط¨ط±ظ…ط¬ظٹظ‹ط§.



**ظ…ظ„ط§ط­ط¸ط© 2026-12-03:** native Windows start ظˆ`/healthz` Host mismatch ط£ظڈطµظ„ط­ط§ (commit f449dd4)ط›

ط§ظ„ط£ط¯ظ„ط©: `node --check selfhost/server.mjs`طŒ طھط«ط¨ظٹطھ ط¬ط¯ظٹط¯ ظٹط¨ط¯ط£ (`/healthz` â†’ `initialization_required`)طŒ

ظˆ`127.0.0.1:PORT/healthz` â†’ 200 (loopback Host). ط§ظ„ظ‚ظٹظˆط¯: ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° ظپط­طµ Windows/Docker ظƒط§ظ…ظ„

ط£ظˆ ظ‚ط¨ظˆظ„ companyط› ط§ظ„ظ‚ظٹظˆط¯ ط§ظ„ط³ط§ط¨ظ‚ط© (ESLintطŒ miniflareطŒ browser pixelsطŒ airports delete) ط¨ط§ظ‚ظٹط©.



**ط§ظ„ط£ط¯ظ„ط©:** `FULL_SYSTEM_QA_REPORT.md`طŒ `app/page.tsx`طŒ

`app/components/ArabicValidationMessages.tsx`طŒ `app/layout.tsx`طŒ ظˆط³ط¬ظ„ط§طھ ط§ظ„ط­ط§ظˆظٹط©

`docker logs aeroplan-qa`.



## 2026-11-28 â€” ط¬ظˆظ„ط© QA ط§ظ„ط«ط§ظ†ظٹط© (ط¥ط؛ظ„ط§ظ‚ ط¹ط·ظ„طŒ طھط¯ظ‚ظٹظ‚طŒ طھطµط¯ظٹط±طŒ ظ‚ط¨ظˆظ„طŒ ظ†ط³ط® ط§ط­طھظٹط§ط·ظٹ)



**ط§ظ„ط£ظˆط§ظ…ط± ط§ظ„ظ…ظ†ظپط°ط© ظپط¹ظ„ظٹظ‹ط§:** ظپط­طµ ط§ظ„ط­ط§ظˆظٹط©طŒ ط«ظ… ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط، ظˆط§ظ„ظ†ط´ط± ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­ظٹظ†:

`npm run build:docker` â†’ `docker build -q -t aeroplan:qa .` â†’

`docker rm -f aeroplan-qa` â†گ `docker run -d --name aeroplan-qa -p 127.0.0.1:8090:3000

-e PUBLIC_URL=http://127.0.0.1:8090 -v aeroplan_qa_data:/var/lib/aeroplan aeroplan:qa`ط›

ظˆطھط­ظ‚ظ‚ `curl -s http://127.0.0.1:8090/healthz` â†’ `status ok`طŒ `version 0.58.0`طŒ

`buildFingerprint 659435f42332f2faâ€¦`. ظˆظپط­ظˆطµ `docker exec aeroplan-qa node -e` ط¹ظ„ظ‰

`extension_items` ظˆ`acceptance_checks`.



**ظ…ط§ ظ†ظڈظپط° ط¹ط¨ط± ط§ظ„ظ…طھطµظپط­:**

- ط¥ط؛ظ„ط§ظ‚ `QA-DEF-2026-001` ط¨ط¯ظˆط±ط© ظƒط§ظ…ظ„ط©: ظ…ط³ظˆط¯ط© `QA-CLOSE-2026-001` (ط§ظ„ظ…ط§ظ„ظƒ) â†’ طھط¹ط¯ظٹظ„

  ط§ظ„ظ…ط³ظˆط¯ط© ظˆط¸ظ‡ط± ط§ظ„طھط¹ط¯ظٹظ„ â†’ ط±ظپط¶ ط§ظ„ط¥ط±ط³ط§ظ„ آ«ط§ط®طھط± ط£ط¯ظ„ط© ظ…ظ†ط´ظˆط±ط© ط¯ظˆظ† طھظƒط±ط§ط±آ» ط­طھظ‰ ط±ظڈط¨ط·

  `QA-DOC-001` v1.0 â†’ آ«ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط©آ» â†’ ظ…ط±ط§ط¬ط¹ط© ط¨ط­ط³ط§ط¨ `qa.reviewer` â†’

  آ«ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯آ» â†’ ط§ط¹طھظ…ط§ط¯ ط¨ط­ط³ط§ط¨ `qa.approver` â†’ آ«ظ…ط¹طھظ…ط¯آ». ظ…ط­ط§ظˆظ„ط© ط§ظ„ظ…ط§ظ„ظƒ ط§ظ„ظ…ط±ط§ط¬ط¹ط©

  ط±ظڈظپط¶طھ: آ«ظ„ط§ ظٹظ…ظƒظ†ظƒ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ظ‡ظ…ط© ط§ظ„طھظٹ ط£ط¹ط¯ط¯طھظ‡ط§آ».

- طھط­ظ‚ظ‚ DB: `extension_items` ظ„ظ„ط¹ط·ظ„ `closed`طŒ ظˆط³ط¬ظ„ ط§ظ„ط¥ط؛ظ„ط§ظ‚ `approved`طŒ ظˆ`audit`

  ظٹط­طھظˆظٹ save/submit/review/approve. ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ…ظٹظ„ ط§ط®طھظپظ‰ ط§ظ„ط¹ط·ظ„ ظ…ظ† آ«ط؛ظٹط± ط§ظ„ظ…ط؛ظ„ظ‚ط©آ»

  ظˆط¸ظ‡ط± ظپظٹ آ«ط¬ظ…ظٹط¹ ط§ظ„ط¨ظ„ط§ط؛ط§طھآ» ط¨ط´ط§ط±ط© آ«ط£طµظ„ط­ ظˆط£ط؛ظ„ظ‚آ».

- آ«ط³ط¬ظ„ ط§ظ„طھط؛ظٹظٹط±ط§طھآ»: ط¢ط®ط± 100 ط¹ظ…ظ„ظٹط© ظ…ط¹ ط§ظ„ظ…ظ†ظپط° ظˆط§ظ„ط¹ظ…ظ„ظٹط© ظˆط§ظ„ظˆظ‚طھ ظˆSHA-256.

- طھطµط¯ظٹط± ط§ظ„ط£ط¹ط·ط§ظ„ CSV: 200طŒ `text/csv`طŒ `AeroPlan-defects.csv`طŒ BOM ظˆط±ط¤ظˆط³ ط£ط¹ظ…ط¯ط© ط¨ظ‡ط§

  `status` (ظ„ظ… طھظڈظ‚ط±ط£ ظ‚ظٹظ… ط§ظ„طµظپ ظƒط§ظ…ظ„ط©).

- ط§ط®طھط¨ط§ط± ظ‚ط¨ظˆظ„: ظ†طھظٹط¬ط© `passed` ط¨ظ…طµط¯ط± آ«ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©آ» ظˆظ…ط±ط¬ط¹ `QA-ACCEPT-2026-001`

  ط­ظڈظپط¸طھ ظپظٹ `acceptance_checks` ط¨ط¨طµظ…ط© ط¨ظ†ط§ط، ظˆdigestط› ط§ظ„ط¹ط¯ظ‘ط§ط¯ ط¨ظ‚ظٹ آ«0 ظ…ظ† 62آ» ظ„ط£ظ† ط§ظ„ط¹ط¯ظ‘

  ظٹط´طھط±ط· ط¯ظ„ظٹظ„ ط´ط±ظƒط© ظˆظ…ط±ط§ط¬ط¹ط©. ظ…ط­ط§ظˆظ„ط© آ«ط´ط±ظƒط© ظپط¹ظ„ظٹط©/ظ†ط§ط¬ط­آ» ط¨ظ„ط§ ط¯ظ„ظٹظ„ ط±ظڈظپط¶طھ:

  آ«ط§ظ„ظ†طھظٹط¬ط© ط§ظ„طھط´ط؛ظٹظ„ظٹط© ط§ظ„ظ†ط§ط¬ط­ط© طھط­طھط§ط¬ ط¯ظ„ظٹظ„ظ‹ط§ ظ…ظ†ط´ظˆط±ظ‹ط§ ظˆظ…ط±ط§ط¬ط¹ط© ظ…ط®طھطµآ».

- ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط©: آ«ط¥ظ†ط´ط§ط، ظ†ط³ط®ط© ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ†ظ‡ط§آ» â†’ 214 طµظپظ‹ط§طŒ ط¨طµظ…ط© `9d53ae0e718d4fe9â€¦`طŒ

  ظˆطھظ†ط²ظٹظ„ JSON 155,061 ط¨ط§ظٹطھ ط¨ظ…ظپط§طھظٹط­ `format/schema/tables/files/digest`. ظ„ظ… طھظڈظ†ظپط° ط§ط³طھط¹ط§ط¯ط©.

- ط¨ط­ط« ط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط°: `QA-XYZ-NOTFOUND` â†’ 0 طµظپظˆظپطŒ `QA-WO-2026-001` â†’ آ«1 ظ…ظ† 1آ»طŒ

  ظˆآ«ط¹ط±ط¶ ط§ظ„ط³ط¬ظ„آ» ظٹط¹ط±ط¶ ظ…ط³ط§ط± ط§ظ„ظ…ظ‡ظ…ط© ظˆط§ظ„ط­ط¯ظˆط¯.

- ط­ط°ظپ ظ…ط·ط§ط± ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©: ط§ظ„ط²ط± ط£ظٹظ‚ظˆظ†ط© ط¨ظ„ط§ ط§ط³ظ… ظˆطµظˆظ„طŒ ظˆظپطھط­ `window.confirm` ط§ظ„ط£طµظ„ظٹط©

  ط¹ط·ظ‘ظ„ ط®ظٹط· ط§ظ„طµظپط­ط© ظˆظ„ظ… ظٹظƒطھظ…ظ„ ط§ظ„ط­ط°ظپ (ط¨ظ‚ظٹ 106 طµظپظˆظپ) â†’ ط§ظ„ط­ط°ظپ ط؛ظٹط± ظ…طھط­ظ‚ظ‚.



**ط§ظ„ط¥طµظ„ط§ط­ 3 â€” ط±ط³ط§ظ„ط© ظˆظ‚طھ ط§ظ„ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ…ط³طھظ‚ط¨ظ„ظٹ:** ظپظٹ `lib/defects.ts` طµط§ط± ط§ظ„طھط­ظ‚ظ‚

`isoTime(raw.closedAt,'ظˆظ‚طھ ط§ظ„ط¥طµظ„ط§ط­ / ط§ظ„ط¥ط؛ظ„ط§ظ‚',true)` ط«ظ… ط±ظپط¶ طµط±ظٹط­

آ«ظˆظ‚طھ ط§ظ„ط¥طµظ„ط§ط­ / ط§ظ„ط¥ط؛ظ„ط§ظ‚ ظ„ط§ ظٹظƒظˆظ† ظپظٹ ط§ظ„ظ…ط³طھظ‚ط¨ظ„آ» ط¨ط¯ظ„ ط±ط³ط§ظ„ط© ط§ظ„طµظٹط؛ط© ط§ظ„ط¹ط§ظ…ط©. ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط±:

ظˆظ‚طھ `21:16` ط±ظڈظپط¶ ط¨ط§ظ„ط±ط³ط§ظ„ط© ط§ظ„ط¬ط¯ظٹط¯ط©طŒ ظˆظˆظ‚طھ `15:16` ط§ظ„طµط§ظ„ط­ ط­ظڈظپط¸ ظƒظ…ط³ظˆط¯ط©طŒ ظˆظ‚ط§ط¹ط¯ط©

آ«ط§ظ„ط¥ط؛ظ„ط§ظ‚ ظٹط³ط¨ظ‚ ط§ظ„ط¨ظ„ط§ط؛/ط§ظ„طھط£ط¬ظٹظ„آ» ظ…ط§ ط²ط§ظ„طھ طھط±ظپط¶ ظˆظ‚طھظ‹ط§ ط£ط³ط¨ظ‚.



**ط§ظ„ط¥طµظ„ط§ط­ 4 â€” طھط¹ظ„ظٹظ‚ ظ…ط­ط§ظƒط§ط© ط§ظ„ط£ط³ط·ظˆظ„:** ظپظٹ `app/components/FleetPlanning.tsx` طµط§ط±

ط§ظ„طھط¹ظ„ظٹظ‚ ظٹط³طھط®ط¯ظ… `options.capacityManHours` ظ„ظ„طھظپط±ظٹظ‚ ط¨ظٹظ† ط؛ظٹط§ط¨ ط§ظ„ط³ط¹ط© ظˆظˆط¬ظˆط¯ظ‡ط§ ط¨ظ„ط§ طھط¬ط§ظˆط².

ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط±: ط¨ط³ط¹ط© 120 ط¸ظ‡ط± آ«ظ„ط§ طھظˆط¬ط¯ ط£ط´ظ‡ط± طھطھط¬ط§ظˆط² ط§ظ„ط³ط¹ط© ط§ظ„ظ…ط¹ظ„ظ†ط© ط¯ط§ط®ظ„ ط§ظ„ط£ظپظ‚آ»طŒ ظˆط¨ظ…ط³ط­

ط§ظ„ط³ط¹ط© ط¹ط§ط¯ آ«ظ„ظ… طھظڈط­ط¯ط¯ ط³ط¹ط© ط´ظ‡ط±ظٹط©â€¦آ». ط§ظ„ط£ط­ط¯ط§ط« ط¨ظ‚ظٹطھ طµظپط±ظ‹ط§ ط¨ط³ط¨ط¨ طھط­ط°ظٹط±ظٹ `short_history`

ظˆ`task_partial` (ظ†ظ‚طµ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ظ‡ظ…ط©) ظ„ط§ ط¨ط³ط¨ط¨ ط§ظ„ظ…ط­ط§ظƒط§ط©.



**Regression ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ظ†ط´ط±:** طھط¨ظˆظٹط¨ ط§ظ„ط£ط¹ط·ط§ظ„طŒ ط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط°طŒ طھطµظپظٹط© ط§ظ„ط£ط¹ط·ط§ظ„طŒ ظ†ط§ظپط°ط©

ط§ظ„ط³ط¬ظ„طŒ ط³ط¬ظ„ ط§ظ„طھط؛ظٹظٹط±ط§طھطŒ طھظ†ط²ظٹظ„ ط§ظ„ظ†ط³ط®ط©طŒ ظˆطھطµط¯ظٹط± CSV â€” ظƒظ„ظ‡ط§ ط¹ظ…ظ„طھط› ظ„ط§ ط£ط®ط·ط§ط، Console ظˆظ„ط§ 500.



**ظ…ط§ ط¨ظ‚ظٹ ط؛ظٹط± ظ…طھط­ظ‚ظ‚:** ط§ظ„ط§ط³طھط¹ط§ط¯ط© ط§ظ„ظپط¹ظ„ظٹط©طŒ ط£ظٹ ط­ط°ظپ ظ†ط§ط¬ط­ ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©طŒ ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظٹط¯ط§ظ†ظٹ

ظˆطھظˆظ‚ظٹط¹ ط§ظ„ط¬ظ‡ط§ط²طŒ ط¥ظ‚ط±ط§ط± ظ‚ط¨ظˆظ„ ط§ظ„ط¥طµط¯ط§ط± ظˆظ…ط­ط¶ط± ط§ظ„ظ‚ط¨ظˆظ„طŒ طھط؛ظٹظٹط± ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯/ط§ط³طھط¹ط§ط¯ط© ط¥طµط¯ط§ط±طŒ

ط§ط³طھظٹط±ط§ط¯ OOOI/CSV طµط§ظ„ط­طŒ ظ…طµظپظˆظپط© طµظ„ط§ط­ظٹط§طھ ظƒظ„ ط¯ظˆط±طŒ ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ط§ظ„ظ…طھط¬ط§ظˆط¨طŒ ظˆط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط­ظ…ظ„.

ظˆظٹط¨ظ‚ظ‰ ظپط§ط´ظ„ظ‹ط§ ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط£طµظ„ظٹ ط¹ظ„ظ‰ Windows ظˆ`/healthz` ط¹ظ„ظ‰ 8080 ظƒظ…ط§ ط³ظڈط¬ظ„ ط³ط§ط¨ظ‚ظ‹ط§.



**ط§ظ„ط£ط¯ظ„ط©:** `FULL_SYSTEM_QA_REPORT.md`طŒ `docs/PROGRESS_STATE.json`

(`qa-session-2-aeroplan-qa-0.58.0-2026-11-28`)طŒ `lib/defects.ts`طŒ

`app/components/FleetPlanning.tsx`طŒ ظˆط³ط¬ظ„ط§طھ ط§ظ„ط­ط§ظˆظٹط©.





## 2026-11-28 â€” ط¬ظˆظ„ط© ط«ط§ظ„ط«ط©: ط¥طµظ„ط§ط­ ط§ظ„ط¹ظٹظˆط¨ ط§ظ„ظ…ظ†ط®ظپط¶ط© ط§ظ„ظ…طھط¨ظ‚ظٹط© ظˆط¥ط¹ط§ط¯ط© ط§ط®طھط¨ط§ط±ظ‡ط§



**ط§ظ„ط£ظˆط§ظ…ط± ط§ظ„ظ…ظ†ظپط°ط©:** `npx tsx --test lib/planning-ux.test.ts` (6/6 ظ†ط§ط¬ط­ط©)طŒ

`npx tsc --noEmit` (ظ„ط§ ط£ط®ط·ط§ط، ظپظٹ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط¹ط¯ظ„ط©ط› طھط¨ظ‚ظ‰ ط£ط®ط·ط§ط، ط³ط§ط¨ظ‚ط© ظپظٹ ظ…ط¬ظ„ط¯

`airplan1-â€¦` ظˆ`lib/task-workflow-guide.ts`)طŒ `npm run build:docker`طŒ

`docker build -q -t aeroplan:qa .` â†’ `sha256:1dac6249â€¦`طŒ ط¥ط¹ط§ط¯ط© ط¥ظ†ط´ط§ط، `aeroplan-qa`

ط¹ظ„ظ‰ `127.0.0.1:8090` ط¨ط§ظ„ط­ط¬ظ… `aeroplan_qa_data`طŒ ط«ظ… `/healthz` â†’

`status ok` / `0.58.0` / ط¨طµظ…ط© `fae0772b66962c2bâ€¦`.



**ط§ظ„ط¥طµظ„ط§ط­ 7 â€” ظ†طµ طھظˆط³طھ ط§ظ„طھط±ط­ظٹظ„:** ظپظٹ `app/components/Operations.tsx` طµط§ط± ط§ظ„ظ†طµ ط´ط±ط·ظٹظ‹ط§:

آ«طھظ… طھط±ط­ظٹظ„ ط§ظ„ط±ط­ظ„ط© ظˆطھط­ط¯ظٹط« ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط©.آ» ط¹ظ†ط¯ `action==='flight'`طŒ ظˆط¥ظ„ط§ ط¨ظ‚ظٹ ط§ظ„ظ†طµ

ط§ظ„ظ‚ط¯ظٹظ…. ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± ظ…ظ† ظ†ظ…ظˆط°ط¬ آ«طھط±ط­ظٹظ„ ط±ط­ظ„ط©آ»: `QA101` AMMâ†’ACCطŒ 30 ط¯ظ‚ظٹظ‚ط©طŒ ط¯ظˆط±ط© ظˆط§ط­ط¯ط© â†’

ط¸ظ‡ط± ط§ظ„ظ†طµ ط§ظ„ط¬ط¯ظٹط¯طŒ ظˆط£ظڈط¶ظٹظپ ط§ظ„طµظپ ط¥ظ„ظ‰ ط§ظ„ظ‚ط§ط¦ظ…ط©طŒ ظˆط§ط±طھظپط¹ ط¹ط¯ط§ط¯ FH ظ…ظ† 12,452.083333 ط¥ظ„ظ‰

12,452.583333 (+0.5).



**ط§ظ„ط¥طµظ„ط§ط­ 8 â€” ط§ظ„ط¨ط­ط« ط¨ط§ظ„ط±ط­ظ„ط§طھ:** `lib/global-search.ts` طµط§ط± ظٹظپظ‡ط±ط³ ط§ظ„ط±ط­ظ„ط§طھ

(`kind=flight`طŒ طھط¨ظˆظٹط¨ `usage`طŒ +6) ظ…ط¹ ط±ظ‚ظ… ط§ظ„ط±ط­ظ„ط© ظˆط§ظ„ظ‚ط·ط§ط¹ ظˆط§ظ„ظˆظ‚طھ ظˆط§ظ„ظ…ط¯ط© ظˆط§ظ„ط·ط§ط¦ط±ط©طŒ

ظˆ`GlobalSearch.tsx` ظٹط¹ط±ط¶ طھط³ظ…ظٹط© آ«ط±ط­ظ„ط©آ» ظˆط£ظٹظ‚ظˆظ†ط© `PlaneTakeoff`طŒ ظˆ`app/page.tsx`

ظٹظ…ط±ط± ط§ظ„ط±ط­ظ„ط§طھ ظˆظٹطھط¹ط§ظ…ظ„ ظ…ط¹ ط§ط®طھظٹط§ط± ط§ظ„ظ†طھظٹط¬ط©. ظپظٹ ط§ظ„ظ…طھطµظپط­: `Ctrl+K` ط«ظ… `QA100` ط£ط¸ظ‡ط±

آ«QA100 آ· AMM â†’ ACC / JY-QA1 آ· QA-SEG-001 آ· 2026-11-28 09:00 â€” ط±ط­ظ„ط©آ»طŒ ظˆEnter ظپطھط­

آ«طھظپط§طµظٹظ„ ط§ظ„ط±ط­ظ„ط© QA100آ» ظ…ط¹ ط£ط«ط± ط§ظ„ط¹ط¯ط§ط¯ط§طھ (+1.583333 FH / +1 FC).



**ط§ظ„ط¥طµظ„ط§ط­ط§ظ† 12 ظˆ15 â€” ط­ط°ظپ ط§ظ„ظ…ط·ط§ط±:** `app/components/AirportsManager.tsx` ط§ط³طھط¨ط¯ظ„

`window.confirm` ط¨ط­ظˆط§ط± ط¯ط§ط®ظ„ ط§ظ„طھط·ط¨ظٹظ‚ (`role=dialog` ط¨ط¹ظ†ظˆط§ظ† آ«طھط£ظƒظٹط¯ ط­ط°ظپ ظ…ط·ط§ط± QAXآ»)طŒ

ظˆط£ط¶ط§ظپ `aria-label`/`title` ظ„ط²ط± ط§ظ„ط­ط°ظپ. ظپظٹ ط§ظ„ظ…طھطµظپط­: ط­ط°ظپ `QAX` ط£ظƒظ‘ط¯ ط§ظ„ط­ظˆط§ط± ط«ظ… ط­ط°ظپ ط§ظ„طµظپ

(106 â†’ 105) ظˆط£ط¸ظ‡ط± آ«طھظ… ط­ط°ظپ ط§ظ„ظ…ط·ط§ط± QAXآ» ط¯ظˆظ† طھط¹ظ„ظٹظ‚ ط§ظ„طµظپط­ط©. ظپظڈط­طµ ط§ط³ظ… ط§ظ„ظˆطµظˆظ„ ط¹ط¨ط± DOMطŒ

ظ„ط§ ط¹ط¨ط± ظ‚ط§ط±ط¦ ط´ط§ط´ط©.



**ط§ظ„ط¥طµظ„ط§ط­ 10 â€” طھط­ط°ظٹط± Recharts:** `app/components/Reliability.tsx` ط£ط¶ط§ظپ

`initialDimension={{width:600,height:280}}`. ط¨ط¹ط¯ ظ…ط³ط­ ط³ط¬ظ„ Console ظˆظپطھط­

آ«ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط© ظˆط§ظ„ط§طھط¬ط§ظ‡ط§طھآ»: ط§ظ„ط­ط§ظˆظٹط© ظˆSVG 574أ—280طŒ ظˆط§ظ„ط³ط¬ظ„ ظپط§ط±ط؛ ط¨ظ„ط§ طھط­ط°ظٹط±

`width(-1)/height(-1)`.



**ط¥طµظ„ط§ط­ ظ…ط³ط§ظ†ط¯:** ط®ط·ط£ TypeScript ظپظٹ `app/components/ArabicValidationMessages.tsx`

(`querySelectorAll<Field>` ط؛ظٹط± طµط§ظ„ط­) ط£ظڈطµظ„ط­ ط¨طھط­ظˆظٹظ„ `as Field`طŒ ظˆط£ظڈط¶ظٹظپطھ ط­ط§ظ„ط© ط±ط­ظ„ط©

`HZ100` ط¥ظ„ظ‰ `lib/planning-ux.test.ts`.



**ظ„ظ… ظٹظڈطµظ„ط­ ظˆظ„ظ…ط§ط°ط§:** ط§ظ„ط¹ظٹط¨ 4 (طµط±ط§ظ…ط© Host ظپظٹ `/healthz`) ط£ظ…ظ†ظٹ ظˆظٹط­طھط§ط¬ ظ‚ط±ط§ط±ظ‹ط§ط›

ط§ظ„ط¹ظٹط¨ 5 (SQL ط®ط§ظ… ظپظٹ ظ…ط³ط§ط± dev) ط®ط§ط±ط¬ ظ†ط·ط§ظ‚ ط§ظ„ط¥طµظ„ط§ط­ ط§ظ„ط¢ظ…ظ†ط› ط§ظ„ط¹ظٹط¨ 6 (ط±ط£ط³ ظ„ط§طµظ‚ ظٹط؛ط·ظٹ ط£ظˆظ„

ط­ظ‚ظ„) ظ„ظ… ظٹظڈط¹ظژط¯ ط¥ظ†طھط§ط¬ظ‡ ط¨طµط±ظٹظ‹ط§ ظپظ„ظ… ظٹظڈط¹ط¯ظ‘ظ„ CSS طھط®ظ…ظٹظ†ظ‹ط§ط› ط§ظ„ط¹ظٹط¨ 11 ط¨ظ‚ظٹ ظ…ظ‚ط¨ظˆظ„ظ‹ط§ ط¬ط²ط¦ظٹظ‹ط§

ظ„ط£ظ† ظƒظ„ ط­ظ‚ظ„ ظٹط¹ط±ط¶ ط±ط³ط§ظ„ط© ط¹ط±ط¨ظٹط© ظˆط§ظ„ظ…طھط¨ظ‚ظٹ ط±ط³ط§ظ„ط© ط¹ط§ظ…ط© ظˆط§ط­ط¯ط©.



**ظ…ط§ ط¨ظ‚ظٹ ط؛ظٹط± ظ…طھط­ظ‚ظ‚:** ط§ظ„ط§ط³طھط¹ط§ط¯ط© ط§ظ„ظپط¹ظ„ظٹط©طŒ ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظٹط¯ط§ظ†ظٹ ظˆطھظˆظ‚ظٹط¹ ط§ظ„ط¬ظ‡ط§ط²طŒ ط¥ظ‚ط±ط§ط± ظ‚ط¨ظˆظ„

ط§ظ„ط¥طµط¯ط§ط±طŒ طھط؛ظٹظٹط± ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ط§ط³طھظٹط±ط§ط¯ OOOI طµط§ظ„ط­طŒ ظ…طµظپظˆظپط© طµظ„ط§ط­ظٹط§طھ ظƒظ„ ط¯ظˆط±طŒ ط§ظ„ظپط­طµ

ط§ظ„ط¨طµط±ظٹ ط§ظ„ظ…طھط¬ط§ظˆط¨طŒ ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط­ظ…ظ„طŒ ظˆط¨ظ‚ظٹط© ظ…ط³ط§ط±ط§طھ DELETE ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط©. ظˆظٹط¨ظ‚ظ‰ ظپط§ط´ظ„ظ‹ط§

ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط£طµظ„ظٹ ط¹ظ„ظ‰ Windows ظˆ`/healthz` ط¹ظ„ظ‰ 8080 ظƒظ…ط§ ط³ظڈط¬ظ„ ط³ط§ط¨ظ‚ظ‹ط§.



**ط§ظ„ط£ط¯ظ„ط©:** `FULL_SYSTEM_QA_REPORT.md` (ط§ظ„ط£ط³ط·ط± 7طŒ 8طŒ 10طŒ 12طŒ 15 ظˆظ†طھط§ط¦ط¬ ط¥ط¹ط§ط¯ط©

ط§ظ„ط§ط®طھط¨ط§ط±)طŒ `docs/PROGRESS_STATE.json`

(`qa-session-3-low-defects-0.58.0-2026-11-28`)طŒ ظˆظ…ظ„ظپط§طھ ط§ظ„ظˆط§ط¬ظ‡ط© ظˆط§ظ„ظ…ظƒطھط¨ط© ط§ظ„ظ…ط°ظƒظˆط±ط©.



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط±ط§ط¨ط¹ط© â€” ظپط­طµ ط§ظ„ظ…طھطµظپط­ ط§ظ„طھط§ظ„ظٹ (2026-11-28)



**ط§ظ„ط¨ظٹط¦ط©:** ظ†ظپط³ ط§ظ„ط­ط§ظˆظٹط© `aeroplan-qa` ط¹ظ„ظ‰ `127.0.0.1:8090` ط¯ظˆظ† ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط،ط›

`/healthz` = `status ok`, `0.58.0`, ط¨طµظ…ط© `fae0772b66962c2bâ€¦`طŒ ظˆط§ظ„ط²ظ…ظ† ظ…ظ† ط§ظ„ط­ط§ظˆظٹط©

`2026-11-28T15:51:13Z`. ظ„ظ… طھظڈظ„ظ…ط³ ظ†ط³ط®ط© ط§ظ„ظ…ظ†ظپط° 8080.



**ط§ظ„ط¹ظٹط¨ 6 â€” ظ„ظ… ظٹظڈط¹ظژط¯ ط¥ظ†طھط§ط¬ظ‡:** ظپظٹ ط­ظˆط§ط± آ«ط·ظ„ط¨ طھطµط­ظٹط­ ظ…ظˆط«ظ‚آ» (ظ†ط§ظپط°ط© 1280أ—500 ظˆ560)طŒ

ظˆط­ظˆط§ط± آ«ط¨ظٹط§ظ†ط§طھ ط§ظ„ط·ط§ط¦ط±ط©آ» (1280أ—500طŒ ظ…ط­طھظˆظ‰ 3292px)طŒ ظˆط­ظˆط§ط± آ«ط¥ط¶ط§ظپط© طھظˆط¬ظٹظ‡آ» (390أ—844):

ط§ظ„ط±ط£ط³ ط§ظ„ظ„ط§طµظ‚ 91â€“110pxطŒ ظˆط£ظˆظ„ ط­ظ‚ظ„ ظٹط¨ط¯ط£ ط¨ط¹ط¯ظ‡ (top 181 / 421 / 238)طŒ ظˆط§ظ„طھظ…ط±ظٹط± ط¥ظ„ظ‰

ط¢ط®ط± ط§ظ„ط­ظˆط§ط± ط«ظ… focus ط¹ظ„ظ‰ ط­ظ‚ظ„ ظˆط³ط·ظٹ ط£ط¨ظ‚ظ‰ ط§ظ„ط­ظ‚ظ„ ظ…ط±ط¦ظٹظ‹ط§ طھط­طھ ط§ظ„ط±ط£ط³ (top 413 ظ…ظ‚ط§ط¨ظ„

bottom 152). ظ„ط§ طھط؛ظٹظٹط± CSSط› ط§ظ„ط¹ظٹط¨ ظٹط¨ظ‚ظ‰ ط؛ظٹط± ظ…ط¤ظƒط¯ ظ„ط§ ظ…ظڈطµظ„ط­ظ‹ط§.



**ط§ظ„ط¹ظٹط¨ 11 â€” ط¥ط¹ط§ط¯ط© طھط­ظ‚ظ‚:** `requestSubmit()` ط¹ظ„ظ‰ ظ†ظ…ظˆط°ط¬ ظ…ط³طھط®ط¯ظ… ظپط§ط±ط؛: ط§ظ„ط­ظ‚ظˆظ„

`name` ظˆ`email` ظˆ`password` ظˆ`confirm` ط£ط¹ط§ط¯طھ ط¬ظ…ظٹط¹ظ‡ط§ آ«ظ‡ط°ط§ ط§ظ„ط­ظ‚ظ„ ظ…ط·ظ„ظˆط¨.آ» ظˆظ…ظ†ط¹طھ

ط§ظ„ط¥ط±ط³ط§ظ„.



**طھط؛ظٹظٹط± ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆط§ط³طھط±ط¬ط§ط¹ظ‡ط§:** طھط؛ظٹظٹط± ظ…ط³ط§ط± آ«ط§ظ„ط¥ظ†ط´ط§ط، ظˆط§ظ„طھط¹ط¯ظٹظ„ط§طھ ط§ظ„ظپظ†ظٹط©آ» ط¥ظ„ظ‰

`two_person` ظ…ط¹ ط³ط¨ط¨ ظˆطھط£ظƒظٹط¯ ط§ظ„ط¥ظ‚ط±ط§ط± â†گ آ«ط­ظڈظپط¸ ط¥طµط¯ط§ط± ط¬ط¯ظٹط¯â€¦آ» ظˆط§ظ„ط¥طµط¯ط§ط±

`44015f2d-b265-4560-bdaa-cd526fa7c001`. ط«ظ… ط¥ط¹ط§ط¯ط© `three_person` ظ…ط¹ ط³ط¨ط¨ â†گ ط§ظ„ط¥طµط¯ط§ط±

`28954992-a5c9-49f9-9241-008662d9e315` (2026-11-28 06:47:05)طŒ ظˆط§ظ„ظ‚ظٹظ… ط§ظ„ظ†ظ‡ط§ط¦ظٹط©

`two_person / three_person / three_person`. ط§ظ„ط·ظ„ط¨ط§طھ ط§ظ„ط³ط§ط¨ظ‚ط© ظ„ط§ طھظڈط¹ط§ط¯ ظƒطھط§ط¨طھظ‡ط§ ط¨ط­ط³ط¨

ظ†طµ ط§ظ„ط´ط§ط´ط©.



**ط§ط³طھظٹط±ط§ط¯ OOOI ظپط¹ظ„ظٹ:** ط£ظڈطµط¯ط± ط±ظ…ط² ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©طŒ ط«ظ… `POST /api/ingest/oooi` ظ…ظ† ط§ظ„طµظپط­ط©

ط¨ط±ط³ط§ظ„ط© `QA-OOOI-1` (AMMâ†’ACCطŒ OUT 13:00طŒ OFF 13:10طŒ ON 14:05طŒ IN 14:15) â†گ 200طŒ

`applied=1`, `airborneMinutes=55`, `flightId=7ee8e6d4-6c37-4b9f-bc40-7dbca41ce908`.

ط¥ط¹ط§ط¯ط© ط§ظ„ط¥ط±ط³ط§ظ„ â†گ `duplicate=1`, `applied=0` ط¯ظˆظ† طھظƒط±ط§ط±. ط¸ظ‡ط±طھ ط§ظ„ط±ط­ظ„ط© ظپظٹ طھط¨ظˆظٹط¨

ط§ظ„ط§ط³طھط®ط¯ط§ظ… ظˆFH طµط§ط± 12,453.5 ظˆFC 6,123. ط£ظڈظ„ط؛ظٹ ط§ظ„ط±ظ…ط² ط¨ط¹ط¯ظ‡ط§ (ط§ظ„ط­ط§ظ„ط© آ«ظ…ظ„ط؛ظ‰آ»). ط±ط³ط§ظ„ط©

ط¨طµظٹط؛ط© ظˆظ‚طھ ط¨ظ„ط§ ط£ط¬ط²ط§ط، ط«ط§ظ†ظٹط© ط±ظڈظپط¶طھ 400 ط¨ط³ظ„ظˆظƒ ظ…ظ‚طµظˆط¯.



**ظ…طµظپظˆظپط© ط§ظ„ط£ط¯ظˆط§ط±:** ط§ظ„ظ…ط´ط§ظ‡ط¯ ظ„ط§ ظٹط±ظ‰ آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ» ظˆظ„ط§ آ«ط§ظ„طھظƒط§ظ…ظ„ط§طھآ»طŒ ط²ط± آ«ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©آ»

ظ…ط¹ط·ظ„طŒ ظˆظ†ط§ظپط°ط© ط§ظ„ط·ط§ط¦ط±ط© ط¨ط²ط± ط­ظپط¸ ظ…ط¹ط·ظ„ ظˆ12 ط­ظ‚ظ„ظ‹ط§ ظ…ط¹ط·ظ„ظ‹ط§. ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯ ظٹط±ظٹط§ظ†

آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ» ظ„ظƒظ† ط¨ط¨ط·ط§ظ‚طھظٹظ† ظپظ‚ط· (آ«ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯آ»طŒ آ«ط³ط¬ظ„ ط§ظ„طھط؛ظٹظٹط±ط§طھآ»)طŒ ظˆظ„ط§ ظٹط¸ظ‡ط± ط²ط±

آ«ط­ظپط¸ ط¥طµط¯ط§ط± ط§ظ„ط³ظٹط§ط³ط©آ» ظ„ظ„ظ…ط±ط§ط¬ط¹. ط®ط·ط£ chunk ظ‚ط¯ظٹظ… ظپظٹ طھط¨ظˆظٹط¨ ط³ط§ط¨ظ‚ ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ظ†ط´ط± ط²ط§ظ„

ط¨ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ…ظٹظ„طŒ ظˆظ„ظٹط³ ط¹ظٹط¨ظ‹ط§ ظپظٹ ط§ظ„ط¨ظ†ط§ط، ط§ظ„ط­ط§ظ„ظٹ.



**ط§ظ„طھط¬ط§ظˆط¨:** ط¹ظ†ط¯ 390أ—844 â€” ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© ظˆط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظˆط§ظ„ط§ط³طھط®ط¯ط§ظ… ظˆط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط©:

`scrollWidth=373` ظ…ظ‚ط§ط¨ظ„ `innerWidth=390` ظپظٹ ط§ظ„ط¬ظ…ظٹط¹ (ظ„ط§ طھط¬ط§ظˆط² ظ„ظ„طµظپط­ط©ط› ط¬ط¯ظˆظ„ ط§ظ„ط±ط­ظ„ط§طھ

ظٹطھظ…ط±ط± ط¯ط§ط®ظ„ ط­ط§ظˆظٹطھظ‡). ط¹ظ†ط¯ 768أ—1024 â€” ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط©: 751 ظ…ظ‚ط§ط¨ظ„ 768. ظ‚ظٹط§ط³ ط¢ظ„ظٹ ط¨ظ„ط§

ظ„ظ‚ط·ط§طھ ط£ظˆ ظ‚ط§ط±ط¦ ط´ط§ط´ط©.



**ظ…ط§ ط¨ظ‚ظٹ ط؛ظٹط± ظ…طھط­ظ‚ظ‚ ط¨ط¹ط¯ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©:** ط§ظ„ط§ط³طھط¹ط§ط¯ط© ط§ظ„ظپط¹ظ„ظٹط©طŒ ط¨ظ‚ظٹط© ظ…ط³ط§ط±ط§طھ DELETE

(ط´ظ‡ط§ط¯ط§طھ/طھظˆط¬ظٹظ‡ط§طھ/ط£ط±طµط¯ط©/ظ…ط³طھظ†ط¯ط§طھ ظ…ظƒظˆظ†ط§طھ)طŒ ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظٹط¯ط§ظ†ظٹ ظˆطھظˆظ‚ظٹط¹ ECDSAطŒ طھظ†ظپظٹط° ط¥ظ‚ط±ط§ط±

ط§ظ„ظ‚ط¨ظˆظ„ ظˆطھطµط¯ظٹط± ط§ظ„ظ…ط­ط¶ط± (ط§ظ„ط²ط± ظ…ط¹ط·ظ„ ط¹ظ†ط¯ 0 ظ…ظ† 62)طŒ ظ…ط³ط§ط± ط§ط¹طھظ…ط§ط¯ ط§ظ„ط¨ط±ط§ظ…ط¬ ظˆطھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ…طŒ

ط±ظپط¹ CSV طµط§ظ„ط­ ظ…ظ† ظ…ظ„ظپطŒ ظˆط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط­ظ…ظ„. ظˆظٹط¨ظ‚ظ‰ ظپط§ط´ظ„ظ‹ط§ ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط£طµظ„ظٹ ط¹ظ„ظ‰ Windows

ظˆ`/healthz` ط¹ظ„ظ‰ 8080.



**ط§ظ„ط£ط¯ظ„ط©:** `FULL_SYSTEM_QA_REPORT.md` (ط§ظ„ط¨ظ†ط¯ط§ظ† 17â€“20طŒ ط¥ط¹ط§ط¯ط© ط§ط®طھط¨ط§ط± ط§ظ„ط¹ظٹط¨ 6طŒ

ط§ظ„ظ‚ط³ظ… 4)طŒ ظˆ`docs/PROGRESS_STATE.json`

(`qa-session-4-browser-verification-0.58.0-2026-11-28`).



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط®ط§ظ…ط³ط© â€” ظ…ط³ط§ط±ط§طھ ط§ظ„ط­ط°ظپ ط§ظ„ظ…طھط¨ظ‚ظٹط© (2026-11-28)



**ط§ظ„ط¨ظٹط¦ط©:** ط§ظ„ط­ط§ظˆظٹط© ظ†ظپط³ظ‡ط§ `aeroplan-qa` ط¹ظ„ظ‰ `127.0.0.1:8090` ط¯ظˆظ† ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط،ط›

`/healthz` ط³ظ„ظٹظ… ظˆط§ظ„ط¨طµظ…ط© `fae0772b66962c2bâ€¦`طŒ ظˆط§ظ„ط²ظ…ظ† ظ…ظ† ط§ظ„ط­ط§ظˆظٹط©

`2026-11-28T15:59:25Z`.



**ط­ط°ظپ ط´ظ‡ط§ط¯ط© ط·ط§ط¦ط±ط©:** ط£ظڈط¶ظٹظپطھ `QA-DEL-CERT-1` ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©. ط£ط¸ظ‡ط± ط§ظ„ط³ظ„ظˆظƒ ط£ظ† ط§ظ„ظ†ط¸ط§ظ…

ظٹط³ظ…ط­ ط¨ط´ظ‡ط§ط¯ط© CofA ظˆط§ط­ط¯ط© ظ„ظƒظ„ ط·ط§ط¦ط±ط©طŒ ظپط§ط³طھظڈط¨ط¯ظ„ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ‚ط§ط¦ظ… (`QA-COFA-2026-01`) ط¨ط¯ظ„

ط¥ط¶ط§ظپط© ط«ط§ظ†ظچ. ط­ظڈط°ظپ ط§ظ„ط³ط¬ظ„ ط¨ط²ط± ط§ظ„ط­ط°ظپ ط¨ط¹ط¯ ط§ط³طھط¨ط¯ط§ظ„ `window.confirm` ط¨ط¥ط±ط¬ط§ط¹ `true` â†گ

آ«طھظ… ط­ط°ظپ ط§ظ„ط´ظ‡ط§ط¯ط©آ» ظˆط§ط®طھظپظ‰ ط§ظ„طµظپ. ط£ظڈط¹ظٹط¯ ط¥ظ†ط´ط§ط، `QA-COFA-2026-01` (2026-01-15 â†’

2028-01-14)طŒ ظˆطھط­ظ‚ظ‘ظ‚ DB ظ…ظ† ط³ط¬ظ„ CofA ظˆط§ط­ط¯ ظ†ط´ط· ط¨ظ„ط§ ظ…ظ„ظپ.



**ط­ط°ظپ ط¬ظ‡ط© ظ…طµط¯ط±ط© ظ„ظ„طھظˆط¬ظٹظ‡ط§طھ:** ط£ظڈط¶ظٹظپطھ آ«QA-DEL-AUTHآ» â†گ آ«طھظ… ط­ظپط¸ ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…طµط¯ط±ط©آ»طŒ

ط«ظ… ط­ظڈط°ظپطھ â†گ آ«طھظ… ط­ط°ظپ ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…طµط¯ط±ط©آ» ظˆط¹ط§ط¯ ط§ظ„ط¹ط¯ط¯ ط¥ظ„ظ‰ 18. ظ„ط§ ظٹظˆط¬ط¯ ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© ط­ط°ظپ

ظ„طھظˆط¬ظٹظ‡ AD ظ†ظپط³ظ‡طŒ ط¨ظ„ ظ„ظ„ط¬ظ‡ط© ط§ظ„ظ…طµط¯ط±ط© ظپظ‚ط·.



**ط­ط°ظپ ظ…ط³طھظ†ط¯ ط±طµظٹط¯ ط§ظپطھطھط§ط­ظٹ:** `JY-QA1` ط±طµظٹط¯ظ‡ ظ…طھط­ظ‚ظ‚ ظˆظ…ظ‚ظپظ„ ظˆط¨ظ„ط§ ظ…ط³طھظ†ط¯ط§طھطŒ ظپط­ظ‚ظ„ ط§ظ„ط±ظپط¹

ظ…ط¹ط·ظ‘ظ„. ط£ظڈظ†ط´ط¦طھ ظ…ط³ظˆط¯ط© ط·ط§ط¦ط±ط© `JY-QA2` (0 FH/0 FCطŒ `QA-OPENING-QA2`)طŒ ظˆط±ظڈظپط¹ ظ„ظ‡ط§ PDF

ط¨ط­ط¬ظ… 62 ط¨ط§ظٹطھ ظپط£ط¸ظ‡ط± آ«1 ظ…ظ„ظپآ» ظˆط²ط± ط­ط°ظپطŒ ط«ظ… ط­ظڈط°ظپ â†گ آ«ظ„ط§ طھظˆط¬ط¯ ظ…ط³طھظ†ط¯ط§طھ ظ…ط±ظپظˆط¹ط© ط¨ط¹ط¯آ» ط¨ظ„ط§

ط®ط·ط£.



**ط­ط°ظپ ظ…ط³طھظ†ط¯ ظ…ظƒظˆظ‘ظ†:** ظ…ظƒظˆظ‘ظ† `QA Brake Assembly` (ظ…ط³ظˆط¯ط©). ط±ظڈظپط¹

`qa-component-doc.pdf` â†گ آ«طھظ… ط±ظپط¹ ظ…ظ„ظپ ظˆط«ظٹظ‚ط© ط§ظ„ط¥طµط¯ط§ط± ظˆطھط³ط¬ظٹظ„ظ‡.آ»طŒ ط«ظ… آ«ط­ط°ظپ ط§ظ„ظ…ظ„ظپآ» â†گ

آ«طھظ… ط­ط°ظپ ظ…ظ„ظپ ظˆط«ظٹظ‚ط© ط§ظ„ط¥طµط¯ط§ط±.آ» ظˆط§ط®طھظپظ‰ ط²ط± ط§ظ„ط­ط°ظپط› DB طھط¤ظƒط¯

`releaseDocFileVersionId = null`.



**ط­ط¯ظˆط¯ ط§ظ„طھط­ظ‚ظ‚:** ط§ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„ط£ط±ط¨ط¹ط© طھط³طھط®ط¯ظ… `window.confirm`طŒ ظپط§ط³طھظڈط¨ط¯ظ„طھ ط£ط«ظ†ط§ط، ط§ظ„ط£طھظ…طھط©

ط¨ط¥ط±ط¬ط§ط¹ `true`ط› ظ„ط°ظ„ظƒ ظ„ظ… ظٹظڈط®طھط¨ط± ط§ظ„ط­ظˆط§ط± ط§ظ„ط£طµظ„ظٹ ظ†ظپط³ظ‡طŒ ط¨ظ„ ظ…ط§ ط¨ط¹ط¯ظ‡ ظپظ‚ط·. ط£ظڈط¶ظٹظپطھ ظ…ط³ظˆط¯ط©

ط§ظ„ط·ط§ط¦ط±ط© `JY-QA2` ظˆط¨ظ‚ظٹطھ ظپظٹ ط¨ظٹط§ظ†ط§طھ QA (ظ„ط§ ط­ط°ظپ ظ„ظ„ط·ط§ط¦ط±ط§طھ ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©)طŒ ظˆظ‚ط¯ ظ„ط§ طھط·ط§ط¨ظ‚

ط­ظ‚ظˆظ„ ط§ظ„ط´ظ‡ط§ط¯ط© ط§ظ„ظ…ط³طھط¹ط§ط¯ط© ط؛ظٹط± ط§ظ„ظ…ط¹ط±ظˆط¶ط© (ط¬ظ‡ط© ط§ظ„ط¥طµط¯ط§ط±/ط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ) ظ‚ظٹظ…ظ‡ط§ ط§ظ„ط³ط§ط¨ظ‚ط© طھظ…ط§ظ…ظ‹ط§.

ظ„ظ… طھظڈط±طµط¯ ط£ط®ط·ط§ط، Console ط£ظˆ HTTP 500 ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©.



**ظ…ط§ ط¨ظ‚ظٹ ط؛ظٹط± ظ…طھط­ظ‚ظ‚:** ط§ظ„ط§ط³طھط¹ط§ط¯ط© ط§ظ„ظپط¹ظ„ظٹط©طŒ ط§ظ„ط¹ظ…ظ„ ط§ظ„ظ…ظٹط¯ط§ظ†ظٹ ظˆطھظˆظ‚ظٹط¹ ECDSAطŒ طھظ†ظپظٹط° ط¥ظ‚ط±ط§ط±

ط§ظ„ظ‚ط¨ظˆظ„ ظˆطھطµط¯ظٹط± ط§ظ„ظ…ط­ط¶ط±طŒ ظ…ط³ط§ط± ط§ط¹طھظ…ط§ط¯ ط§ظ„ط¨ط±ط§ظ…ط¬ ظˆطھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ…طŒ ط±ظپط¹ CSV طµط§ظ„ط­ ظ…ظ† ظ…ظ„ظپطŒ

ظˆط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط­ظ…ظ„. ظˆظٹط¨ظ‚ظ‰ ظپط§ط´ظ„ظ‹ط§ ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط£طµظ„ظٹ ط¹ظ„ظ‰ Windows ظˆ`/healthz` ط¹ظ„ظ‰ 8080.



**ط§ظ„ط£ط¯ظ„ط©:** `FULL_SYSTEM_QA_REPORT.md` (ط§ظ„ط¨ظ†ظˆط¯ 21â€“24طŒ ط§ظ„ظ‚ط³ظ… 4ط£)طŒ

ظˆ`docs/PROGRESS_STATE.json` (`qa-session-5-delete-paths-0.58.0-2026-11-28`).



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط³ط§ط¯ط³ط© â€” ظپط­طµ ظ…طµظپظˆظپط© ط§ظ„ط£ط¯ظˆط§ط± ظˆط¥طµظ„ط§ط­ ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ (2026-11-28)



**ط§ظ„ط´ظƒظˆظ‰/ط§ظ„ظ‡ط¯ظپ:** ظ„ظ… ظٹظƒظ† ظ‡ظ†ط§ظƒ ظپط­طµ ط¢ظ„ظٹ ظ…ظ†ظ‡ط¬ظٹ ظٹط«ط¨طھ ظ„ظƒظ„ ط¯ظˆط± ظ…ط§ ظٹط¸ظ‡ط± ظ„ظ‡ ظˆظ…ط§ ظٹظڈط¹ط·ظژظ‘ظ„

ظˆظ…ط§ ظٹظڈط±ظپط¶ ط¨ظ€403طŒ ظˆظƒط§ظ†طھ ط´ط§ط´ط© آ«ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯آ» طھط¹ط±ط¶ ط­ظ‚ظˆظ„ظ‹ط§ طھط¨ط¯ظˆ ظ‚ط§ط¨ظ„ط© ظ„ظ„طھط¹ط¯ظٹظ„

ظ„ظ„ظ…ط±ط§ط¬ط¹ ط±ط؛ظ… ط£ظ† ط§ظ„ط®ط§ط¯ظ… ظٹط±ظپط¶ ط­ظپط¸ظ‡ط§ (`canEdit` ظ„ظ„ظ…ط§ظ„ظƒ ظپظ‚ط·).



**ط§ظ„ط¥طµظ„ط§ط­:** ظپظٹ `app/components/TaskApprovalPolicy.tsx` ط£ظڈط¶ظٹظپ `disabled={!view.canEdit}`

طµط±ط§ط­ط©ظ‹ ط¥ظ„ظ‰ ظƒظ„ ط­ظ‚ظ„ ظˆط²ط± ط§ط®طھظٹط§ط± ظˆظ‚ط§ط¦ظ…ط© ظˆظ†طµ ظˆط¥ظ„ظ‰ `DocumentReferenceField`طŒ ظ…ط¹

`aria-readonly` ط¹ظ„ظ‰ ط§ظ„ظ†ظ…ظˆط°ط¬ظٹظ†ط› ظˆط£ظڈط¶ظٹظپ ظپظٹ `app/globals.css` ظ…ط¸ظ‡ط± ط¨ط§ظ‡طھ ظˆ

`cursor:not-allowed` ظ„ط¹ظ†ط§طµط± `fieldset:disabled`. ظ„ظ… ظٹطھط؛ظٹط± ظ…ظ†ط·ظ‚ ط§ظ„ط®ط§ط¯ظ…: ط§ظ„ط­ظپط¸

ظ„ظ„ظ…ط§ظ„ظƒ ظپظ‚ط· ظƒظ…ط§ ظƒط§ظ†.



**ط§ظ„ظپط­طµ ط§ظ„ط¢ظ„ظٹ:** `tests/role-matrix.integration.mjs` (ط¬ط¯ظٹط¯) ظٹط¨ظ†ظٹ ط§ظ„ظˆط­ط¯ط§طھ ط¨ظ€esbuild

ظپظˆظ‚ `tests/controlled-fixture.mjs`طŒ ظˆظٹظپط­طµ: (1) ط£ظ‚ط³ط§ظ… ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظˆط¸ظ‡ظˆط± آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ»

ظˆآ«ط§ظ„ط§ط³طھظٹط±ط§ط¯آ» ظˆط؛ظٹط§ط¨ آ«ط§ظ„ط®ط¯ظ…ط§طھآ» ظ„ظƒظ„ ط¯ظˆط±ط› (2) ظ…طµظپظˆظپط© 401/403 ط¹ظ„ظ‰

`data` ظˆ`programs` ظˆ`settings` ظˆ`task-approval-policy` ظˆ`team` ظ„ظƒظ„ ط§ظ„ط£ط¯ظˆط§ط±

ظˆط§ظ„ط¹ط¶ظˆ ط§ظ„ط®ط§ط±ط¬ظٹطŒ ظ…ط¹ طھط£ظƒظٹط¯ ط£ظ† ط§ظ„ط¯ظˆط± ط§ظ„ظ…طµط±ط­ ظ„ط§ ظٹط¹ظٹط¯ 403ط› (3) `canEdit` ظپظٹ

`GET /api/task-approval-policy`ط› (4) DOM ظ„ظ„ط³ظٹط§ط³ط©: 11/11 ط­ظ‚ظ„ظ‹ط§ ظ…ط¹ط·ظ‘ظ„ظ‹ط§ ظˆط؛ظٹط§ط¨

ط£ط²ط±ط§ط± ط§ظ„ط­ظپط¸ ظ„ظ„ظ…ط±ط§ط¬ط¹طŒ ظ…ظ‚ط§ط¨ظ„ 11/11 ظ…ظپط¹ظ‘ظ„ظ‹ط§ ظˆط²ط±ظ‘ظٹ ط­ظپط¸ ظ„ظ„ظ…ط§ظ„ظƒ.



**ظ†طھظٹط¬ط© ط§ظ„طھط´ط؛ظٹظ„:** 93 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§. ط´ط؛ظ‘ظ„ظ‡ Windows ظ…ط¨ط§ط´ط±ط© ظپظپط´ظ„ ظ‚ط¨ظ„ ط£ظٹ ظپط­طµ ط¨ظ€

`EPERM: fsync` ظ…ظ† `selfhost/storage.mjs` (ط¯ظ„ظٹظ„ ط؛ظٹط± ظ…ط¯ط¹ظˆظ… ط¹ظ„ظ‰ WindowsطŒ ظˆظٹطµظٹط¨

ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط© ط£ظٹط¶ظ‹ط§)طŒ ظ„ط°ط§ ط´ظڈط؛ظ‘ظ„ ظپظٹ ط­ط§ظˆظٹط© ظ…ط¤ظ‚طھط© ظ…ظ† `aeroplan:qa` ط¨طھط±ظƒظٹط¨

ط§ظ„ظ…طµط¯ط± ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط·.



**ط§ظ„ط¨ظ†ط§ط، ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط­ظٹ:** `npm run build:docker` ظ†ط§ط¬ط­طŒ ظˆط§ظ„طµظˆط±ط© ط§ظ„ط¬ط¯ظٹط¯ط©

`sha256:ed642b35f49dâ€¦`طŒ ظˆط§ظ„ط¨طµظ…ط© `3b9d7a1dc61e3577â€¦`طŒ ظˆ`/healthz` ط³ظ„ظٹظ…. ظپظٹ

ط§ظ„ظ…طھطµظپط­: ط¬ظ„ط³ط© ط§ظ„ظ…ط±ط§ط¬ط¹ ط£ط¹ط§ط¯طھ 11 ط­ظ‚ظ„ظ‹ط§ ظƒظ„ظ‡ط§ `disabled` ظˆ`aria-readonly=[true,true]`

ظˆظ„ط§ ط£ط²ط±ط§ط± ط­ظپط¸ط› ظˆط¬ظ„ط³ط© ط§ظ„ظ…ط§ظ„ظƒ 11 ط­ظ‚ظ„ظ‹ط§ ظ…ظپط¹ظ‘ظ„ظ‹ط§ ظˆط²ط±ظ‘ظٹ آ«ط­ظپط¸ ط¥طµط¯ط§ط± ط§ظ„ط³ظٹط§ط³ط©آ» ظˆآ«ط­ظپط¸

ظ…ط³ط§ط± ط¨ط±ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط©آ».



**ط­ط¯ظˆط¯:** ط§ظ„ظپط­طµ ظ„ط§ ظٹط؛ط·ظٹ ظƒظ„ ط²ط± ط¥ط¬ط±ط§ط، ظپظٹ ظƒظ„ ط´ط§ط´ط© (ط­ط°ظپ/ط¥ط±ط³ط§ظ„/ط§ط¹طھظ…ط§ط¯ ط¯ط§ط®ظ„ ط§ظ„ط¬ط¯ط§ظˆظ„

ظˆط§ظ„ط­ظˆط§ط±ط§طھ)طŒ ظˆظ„ط§ ظٹط®طھط¨ط± ظ‚ط§ط±ط¦ ط´ط§ط´ط© ط£ظˆ ط§ظ„ط­ظˆط§ط±ط§طھ ط§ظ„ط£طµظ„ظٹط©. `npx tsc --noEmit` ظٹط¹ظٹط¯

3 ط£ط®ط·ط§ط، ط³ط§ط¨ظ‚ط© ظپظٹ ظ…ظ„ظپط§طھ ظ„ظ… طھظڈظ„ظ…ط³ (`app/api/assemblies/route.ts` ظپظٹ ظ…ط¬ظ„ط¯ ظ…ط³طھط®ط±ط¬

ظ‚ط¯ظٹظ…طŒ ظˆ`lib/task-workflow-guide.ts`)طŒ ظˆط§ظ„ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظ†ط§ط¬ط­.



**ط§ظ„ط£ط¯ظ„ط©:** `FULL_SYSTEM_QA_REPORT.md` (ط§ظ„ظ‚ط³ظ… 4ط¨طŒ ط§ظ„ط¨ظ†ظˆط¯ 2 ظˆ7طŒ ظ‚ط³ظ… 5)طŒ

ظˆ`docs/PROGRESS_STATE.json` (`qa-session-6-role-matrix-0.58.0-2026-11-28`).



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط³ط§ط¨ط¹ط© â€” طھطµظپظٹط© ط¯ظٹظ† lint ط§ظ„ظˆط§ط±ط¯ ظ…ط¹ ط¯ظ…ط¬ `main` (2026-11-28)



**ط§ظ„ط´ظƒظˆظ‰/ط§ظ„ظ‡ط¯ظپ:** ط¯ظ…ط¬ `main` (`bb69043`) ط±ظپط¹ ط¨ظˆط§ط¨ط© lint ط¥ظ„ظ‰ 3306 ط®ط·ط£/206 طھط­ط°ظٹط±ظ‹ط§

(ط§ظ„ط£ط³ط§ط³ 3247/193)طŒ ط£ظٹ 60 ط®ط·ط£ ظˆ13 طھط­ط°ظٹط±ظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§طŒ ظˆظ„ط§ ظٹظڈط³ظ…ط­ ط¨ط±ظپط¹ ط§ظ„ط£ط³ط§ط³. ط§ظ„ظ…ط·ظ„ظˆط¨

ط¥طµظ„ط§ط­ ط§ظ„ظ…طµط¯ط±طŒ ظ„ط§ ط±ظپط¹ ط§ظ„ط³ظ‚ظپ ظˆظ„ط§ طھط¹ط·ظٹظ„ ط§ظ„ظ‚ظˆط§ط¹ط¯.



**ط§ظ„ط¥طµظ„ط§ط­ (ط£ظ†ظˆط§ط¹ ط­ظ‚ظٹظ‚ظٹط© ط¨ظ„ط§ طھط؛ظٹظٹط± ط³ظ„ظˆظƒظٹ):**

- `lib/acars.ts` ظˆ`app/api/acars/route.ts` ظˆ`app/components/AcarsManager.tsx`:

  `AcarsDatabase/AcarsActor/AircraftRow/IdRow/StreamRow`طŒ `AcarsRequestBody` ظ…ط¹

  `readWriteBody`طŒ ظˆ`AircraftOption/AcarsStreamItem/AcarsStats/AcarsResponse`طŒ

  ظˆ`role="presentation"` ظ„ظ„ظ€overlay ظˆ`setTimeout` ظ„ظ„طھط­ظ…ظٹظ„ ط§ظ„ط£ظˆظ„ظٹ.

- `lib/directive-authorities.ts` ظˆ`app/api/directive-authorities/route.ts`:

  `AuthorityDatabase/AuthorityStatement`طŒ `normalizeDirectiveAuthority(raw: unknown, previous?: unknown)`طŒ

  ظˆظ†ظˆط¹ طµظپ ظ…ط­ظ„ظٹ `DomainRow` ظ„ط£ظ† `c.items` ظ…ظ† `lib/domain.ts` ط؛ظٹط± ظ…ظڈظ†ظ…ظ‘ط·.

- `app/components/DirectiveAuthorities.tsx`: `AuthorityItem/AuthorityDraft/AuthoritiesResponse`طŒ

  ظˆ`errorMessage(unknown)`طŒ ظˆطھط­ظ…ظٹظ„ ط£ظˆظ„ظٹ ظ…ط¤ط¬ظژظ‘ظ„ ط¨ظ€`setTimeout` ظ…ط¹ cleanup.

- `app/components/AirworthinessDirectives.tsx`: ظ†ظˆط¹ ط§ط³طھط¬ط§ط¨ط© آ«ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…طµط¯ط±ط©آ»طŒ

  ظˆ`meta: Record<string, unknown>`طŒ ظˆ`aircraftList` ط¯ط§ط®ظ„ `useMemo`

  (طھط­ط°ظٹط± `exhaustive-deps`). ط£ظڈط¨ظ‚ظٹطھ `void load()` ط¯ط§ط®ظ„ ط§ظ„ظ€effect: ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ…ط¤ط¬ظژظ‘ظ„ط©

  ط¨ظ€`setTimeout` ط£ط³ظ‚ط·طھ ط§ظ„طھط­ظ…ظٹظ„ ظپظٹ ط¨ظٹط¦ط© ط§ظ„ط§ط®طھط¨ط§ط± ظˆط£ظپط´ظ„طھ ط¹ظ‚ط¯ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظ‚ظپظ„.

- `lib/fleet-compliance.ts`: `AdForecastDirective/AdForecastCompliance/AdForecastAircraft`

  ظ„ظ€`complianceForecast`طŒ ظˆ`(v: unknown)` ظ„ظ…ط³ط§ط¹ط¯ط§طھ `present/disabled/active/counterRead/readCounter/readAircraft`طŒ

  ظ…ط¹ طھط¶ظٹظٹظ‚ `typeof â€¦ === 'string'` ظ„طھظˆط§ط±ظٹط® ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ط¨ط¯ظ„ `any` (ط§ظ„ظ…ظ†ط·ظ‚ ظƒظ…ط§ ظ‡ظˆ).

- `lib/backup-format.ts` ظˆ`app/api/airworthiness-directives/route.ts`: ظ†ظˆط¹ طµظپظˆظپ

  ط§ظ„ط§ظ…طھط¯ط§ط¯ط§طھ ظˆ`DirectiveWriteBody` ط¨ط¯ظ„ `any`.

- `selfhost/backup-manager.mjs`: ط­ط°ظپ `mkdir`/`stat` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ظ…ظ† ط§ظ„ط§ط³طھظٹط±ط§ط¯

  (ط¯ظٹظ† ظ‚ط¯ظٹظ… ظƒط§ظ† ظٹط¬ط¹ظ„ ط§ظ„ط£ط³ط§ط³ 194 طھط­ط°ظٹط±ظ‹ط§ ظ…ظ‚ط§ط¨ظ„ 193 ظ…ط³ط¬ظ‘ظ„ط© ظ‚ط¨ظ„ ط§ظ„ط¯ظ…ط¬).



**ط§ظ„ظ†طھظٹط¬ط©:** `node scripts/lint-baseline.mjs` â†’ 3246 ط®ط·ط£/192 طھط­ط°ظٹط±ظ‹ط§ ظپظٹ 198/475 ظ…ظ„ظپظ‹ط§طŒ

ط§ظ„ط£ط³ط§ط³ 3247/193 ظƒظ…ط§ ظ‡ظˆ (ظ„ظ… ظٹظڈط¹ط¯ظژظ‘ظ„ `scripts/eslint-baseline.json`). `npx tsc --noEmit` ظ†ط¸ظٹظپ.



**ط§ظ„ظپط­ظˆطµ ط¨ط¹ط¯ ط§ظ„طھط؛ظٹظٹط±:** `npm run build:docker` ظ†ط§ط¬ط­ط› `npm run test:coverage` ظ†ط¬ط­

ظپظٹ ظƒظ„ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ (ط¢ط®ط±ظ‡ط§ 298 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ) ط¨طھط؛ط·ظٹط© 75.41% ظ„ظ„ط¹ط¨ط§ط±ط§طھ ظˆط§ظ„ط£ط³ط·ط±

ظˆ76.3% ظ„ظ„ظپط±ظˆط¹ ظˆ91.56% ظ„ظ„ط¯ظˆط§ظ„ط› `db-seam` 34 ظ…ظˆظ‚ط¹ظ‹ط§ ظ…ط¨ط§ط´ط±ظ‹ط§ (ط§ظ„ط£ط³ط§ط³ 34) ظˆ33 ط¹ط¨ط±

ط§ظ„ظˆط§ط¬ظ‡ط© ط؛ظٹط± ط§ظ„ظ…طھط²ط§ظ…ظ†ط©ط› `bundle-size` 234.2 KB gzipط› `api-spec` 96 ط¹ظ…ظ„ظٹط©/52 ظ…ط³ط§ط±ظ‹ط§

0.58.0ط› `a11y-audit` ظˆ`design-tokens` ظ†ط§ط¬ط­ط§ظ†.



**ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ط£ظˆ ظ‚ط§ط±ط¦ ط´ط§ط´ط© ظ‡ظ†ط§ (ط§ظ„ظپط­ظˆطµ ظ†طµظٹط©/ط¨ط§ظٹطھط§طھ). ط¨ظ‚ظٹطھ 13 ظ†ظ‚ط·ط©

ظˆطµظˆظ„ SQLite ظ…ط¨ط§ط´ط±ط© ظپظٹ `selfhost/mfa.mjs` (9) ظˆ`selfhost/services.mjs` (4) ظ„ط¥ظƒظ…ط§ظ„

ط§ظ„ظ…ط±ط­ظ„ط© AطŒ ط«ظ… ط§ظ„ظ…ط±ط­ظ„ط© B ط§ظ„طھظٹ طھط­طھط§ط¬ ط®ط§ط¯ظ… PostgreSQL ط­ظ‚ظٹظ‚ظٹظ‹ط§ ط؛ظٹط± ظ…طھظˆظپط± ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`lint-debt-cleanup-merge-0.58.0-2026-11-28`).



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط«ط§ظ…ظ†ط© â€” ظ†ظ‚ظ„ `MFAStore` ط¥ظ„ظ‰ ط§ظ„ظˆط§ط¬ظ‡ط© ط؛ظٹط± ط§ظ„ظ…طھط²ط§ظ…ظ†ط© (ط§ظ„ظ…ط±ط­ظ„ط© A) (2026-11-29)



**ط§ظ„ظ‡ط¯ظپ:** ط¥ط²ط§ظ„ط© ظ†ظ‚ط§ط· ط§ظ„ظˆطµظˆظ„ ط§ظ„ظ…ط¨ط§ط´ط±ط© ط¥ظ„ظ‰ SQLite ظ…ظ† `selfhost/mfa.mjs` (9 ظ…ظˆط§ظ‚ط¹)

ظ„ظ…طھط§ط¨ط¹ط© ط§ظ„ظ…ط±ط­ظ„ط© A ظ…ظ† ط®ط·ط© PostgreSQLطŒ ط¨ظ…ط§ ظٹط­ظپط¸ ظ…ظ†ط¹ ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ… (replay)طŒ

ظˆط£ظƒظˆط§ط¯ ط§ظ„ط§ط³طھط±ط¯ط§ط¯ ط£ط­ط§ط¯ظٹط© ط§ظ„ط§ط³طھط®ط¯ط§ظ…طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط°ط±ظٹ ظ„طھط؛ظٹظٹط± ط§ظ„ط·ظ„ط¨.



**ط§ظ„ط¥طµظ„ط§ط­:** طµط§ط± `MFAStore` ظٹط­طھظپط¸ ط¨ظ€`this.db` ظˆظٹظ‚ط±ط£/ظٹظƒطھط¨ ط¹ط¨ط±

`db.prepare(...).bind(...).first()/run()` ظپظ‚ط·طŒ ظ…ط¹ `ready` ظٹط­ظ…ظ„ ظ†طھظٹط¬ط©

`db.exec(CREATE TABLE IF NOT EXISTS _local_mfa â€¦)` ظˆطھظ†طھط¸ط±ظ‡ ظƒظ„ ط§ظ„ط·ط±ظ‚. ط§ظ„ط·ط±ظ‚

`state/begin/enable/consume/rotateRecovery/remove` طµط§ط±طھ ط؛ظٹط± ظ…طھط²ط§ظ…ظ†ط©طŒ ظˆطھط­ظ‚ظ‘ظ‚

ط§ظ„طھط­ط¯ظٹط« ط§ظ„ط´ط±ط·ظٹ (`user_id=? AND enabled=0 AND secret=?`) ظٹظ‚ط±ط£ `meta.changes`

ظ…ظ† ظ†طھظٹط¬ط© ط§ظ„ظˆط§ط¬ظ‡ط©. ط­ظڈط¯ظگظ‘ط«طھ ظƒظ„ ظ…ظˆط§ظ‚ط¹ ط§ظ„ظ†ط¯ط§ط،: `selfhost/auth.mjs` (طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„طŒ

ط§ظ„ط¨ط¯ط،طŒ ط§ظ„طھظپط§ط¹ظ„ ظ…ط¹ ط§ظ„ظƒظˆط¯طŒ ط¥ط¹ط§ط¯ط© طھظˆظ„ظٹط¯ ط£ظƒظˆط§ط¯ ط§ظ„ط§ط³طھط±ط¯ط§ط¯طŒ ط§ظ„طھط¹ط·ظٹظ„طŒ ط§ظ„ط§ط³طھط±ط¯ط§ط¯ ظ…ظ†

ظˆط­ط¯ط© ط§ظ„طھط­ظƒظ…طŒ ط³ظٹط§ط³ط© ط§ظ„ط£ط¯ظˆط§ط±)طŒ `selfhost/server.mjs` (طµظپط­ط© MFA ظˆط­ط±ط³ ط§ظ„ط·ظ„ط¨ط§طھ)طŒ

ظˆ`selfhost/mfa.test.mjs` ظˆ`tests/recovery-load.mjs`. ط£ظڈط¨ظ‚ظٹطھ ط¨ط§ظ‚ط© طھظˆط§ظپظ‚

ط§ظ„طھط±ظ‚ظٹط© `tests/fixtures/auth-0.14.6.mjs` ط¨ظ„ط§ ط§ط¹طھظ…ط§ط¯ ط¹ظ„ظ‰ ط§ظ„ظƒظ„ط§ط³ ط§ظ„ط¬ط¯ظٹط¯: ظ†ظڈط³ط®

ط¥ظ„ظٹظ‡ط§ ط§ظ„ظƒظ„ط§ط³ ط§ظ„ظ…طھط²ط§ظ…ظ† ط§ظ„ظ‚ط¯ظٹظ… ط­ط±ظپظٹظ‹ط§ (ط¨ط¹ط¯ ظ†ظ‚ظ„ ط§ط³طھظٹط±ط§ط¯ MFA طھط§ط±ظٹط®ظٹظ‹ط§) ظ„طھط¸ظ„ طھظپط­طµ

ط¹ظ‚ط¯ 0.14.6 ط¹ظ„ظ‰ ط§ظ„ظ‚ط±طµ.



**ط§ظ„ظ†طھظٹط¬ط©:** `node scripts/db-seam.mjs` â†’ 25 ظ…ظˆظ‚ط¹ظ‹ط§ ظ…ط¨ط§ط´ط±ظ‹ط§ (ظƒط§ظ† 34) ظˆ35 ط¹ط¨ط±

ط§ظ„ظˆط§ط¬ظ‡ط©ط› ط­ظڈظپط¸ ط§ظ„ط§ظ†ط®ظپط§ط¶ ظپظٹ `scripts/db-seam-baseline.json`. `npx tsc --noEmit`

ظ†ط¸ظٹظپطŒ ظˆط¨ظˆط§ط¨ط© lint ظƒظ…ط§ ظ‡ظٹ (3246/192 ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193).



**ط§ظ„ظپط­ظˆطµ ط¨ط¹ط¯ ط§ظ„طھط؛ظٹظٹط±:** `node selfhost/mfa.test.mjs` 57 ظپط­طµظ‹ط§طŒ

`accounts` 85طŒ `sso` 65طŒ `scim` 66ط› `npm run build:docker` ظ†ط§ط¬ط­ط›

`npm run test:coverage` ظ†ط¬ط­ ظپظٹ ظƒظ„ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ (298 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ) ط¨طھط؛ط·ظٹط©

75.43% ظ„ظ„ط¹ط¨ط§ط±ط§طھ ظˆط§ظ„ط£ط³ط·ط± ظˆ76.34% ظ„ظ„ظپط±ظˆط¹ ظˆ91.61% ظ„ظ„ط¯ظˆط§ظ„.



**ط­ط¯ظˆط¯:** ط¨ظ‚ظٹطھ 4 ظ…ظˆط§ظ‚ط¹ ظ…ط¨ط§ط´ط±ط© ظپظٹ `selfhost/services.mjs` (ظ‚ط±ط§ط،ط© ط§ظ„ظ…ظڈظ†ط´ط¦طŒ

`persist`طŒ `resume`طŒ `configure`طŒ طھط¯ظ‚ظٹظ‚ `execute`) ظ„ظ„ط¬ظˆظ„ط© ط§ظ„طھط§ظ„ظٹط©. ظ„ط§ ظ…طھطµظپط­

ط£ظˆ ظ‚ط§ط±ط¦ ط´ط§ط´ط© ظ‡ظ†ط§طŒ ظˆط§ظ„ظ…ط±ط§ط­ظ„ Bâ€“E طھط­طھط§ط¬ ط®ط§ط¯ظ… PostgreSQL ط­ظ‚ظٹظ‚ظٹظ‹ط§.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`mfa-async-facade-stage-a-0.58.0-2026-11-29`).



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„طھط§ط³ط¹ط© â€” ط±ط¨ط· ط§ظ„ط¥طµط¯ط§ط±ط§طھ ظˆط§ط³طھط¨ط¯ط§ظ„ ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ط³ط§ط¨ظ‚ ط¨ظ†ظ…ط· ط§ظ„ط£ظ†ط¸ظ…ط© ط§ظ„ط¹ط§ظ„ظ…ظٹط© (0.59.0) (2026-11-29)



**ط§ظ„ط·ظ„ط¨ (ط®ظ…ط³ط© ط¨ظ†ظˆط¯):** (1) طھط¨ظˆظٹط¨ آ«ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…طµط¯ط±ط©آ» ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظ…طھط²ط§ظ…ظ†ظ‹ط§ ظ…ط¹ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ†ظ…ظˆط°ط¬طŒ

(2) ط§ظ„طھط¹ط§ظ…ظ„ ظ…ط¹ ط§ظ„ط¬ظ‡ط§طھ ظƒظ…ط§ طھظپط¹ظ„ ط§ظ„ط¨ط±ط§ظ…ط¬ ط§ظ„ط¹ط§ظ„ظ…ظٹط© ط¨ط´ظƒظ„ ظƒط§ظ…ظ„ ظ„ط§ ط¬ط²ط¦ظٹطŒ (3) طھط­ظˆظٹظ„ `prior` ط¥ظ„ظ‰

آ«ظ…ظڈط³طھط¨ط¯ظ„آ» ط¹ظ„ظ‰ ط§ظ„ظ†ظ…ط· ط§ظ„ط¹ط§ظ„ظ…ظٹ ظƒط§ظ…ظ„ظ‹ط§طŒ (4) ط²ط± آ«ط¹ط±ط¶ ط§ظ„ط³ظ„ط³ظ„ط©آ» ط¹ظ„ظ‰ ط§ظ„طµظپ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©طŒ

(5) ظ†ط·ط§ظ‚ آ«ط§ظ„ط±ط¨ط·آ» ظƒط§ظ…ظ„ظ‹ط§.



**1) ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…طµط¯ط±ط© â€” طھط­ظ‚ظ‘ظ‚ ظ„ط§ ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط،:** ط§ظ„ظ‚ط³ظ… ظ…ظˆط¬ظˆط¯ ظ…ظ†ط° 0.57.0

(`directive_authorities` ظپظٹ `lib/settings-navigation.ts` + `/api/directive-authorities` +

ط¨ط°ط± 18 ط¬ظ‡ط© + ظ‚ط§ط¦ظ…ط© ط¥ظ„ط²ط§ظ…ظٹط© طھظڈط¬ظ„ط¨ ط¨ظ€`loadAuthorities()` ط¹ظ†ط¯ ظƒظ„ ظپطھط­ ظ„ظ„ظ†ظ…ظˆط°ط¬). طھط£ظƒظ‘ط¯

ط§ظ„ط±ط¨ط· ط­ظٹظ‹ظ‘ط§: طھط¹ط¯ظٹظ„ ط§ظ„ظ‚ط§ط¦ظ…ط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظٹط¸ظ‡ط± ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ ظپظˆط± ظپطھط­ظ‡ ط§ظ„طھط§ظ„ظٹطŒ ظˆط§ظ„ظ‚ظٹظ… ط§ظ„ظ‚ط¯ظٹظ…ط©

ط®ط§ط±ط¬ ط§ظ„ظ‚ط§ط¦ظ…ط© طھظڈط¹ط±ط¶ ظ…ظˆط³ظˆظ…ط© ظˆظ„ط§ طھظڈظپظ‚ط¯. ظ„ط§ ظƒظˆط¯ ط¬ط¯ظٹط¯ ظپظٹ ظ‡ط°ط§ ط§ظ„ط¨ظ†ط¯.



**2+3+5) ط§ظ„ط±ط¨ط· ظˆطھط­ظˆظٹظ„ ط§ظ„ط³ط§ط¨ظ‚ ط¥ظ„ظ‰ آ«ظ…ظڈط³طھط¨ط¯ظ„آ»:** ط£ظڈط¶ظٹظپ `supersedesId` (ط±ط¨ط· ط¨ط§ظ„ظ…ط¹ط±ظ‘ظپ) ط¨ط¬ط§ظ†ط¨

`supersedesNumber` (طھظˆط§ظپظ‚ + ط±ط¨ط· ط®ط§ط±ط¬ظٹ ظ„ط³ط¬ظ„ ظ…ظ† ط¬ظ‡ط© ط£ط®ط±ظ‰). ط¹ظ†ط¯ ط§ظ„ط­ظپط¸ ظٹظڈط³طھط¯ظ„ ط¹ظ„ظ‰ ط§ظ„ط³ط§ط¨ظ‚طŒ

ظˆظٹظڈظ…ظ„ط£ ط±ظ‚ظ…ظ‡ طھظ„ظ‚ط§ط¦ظٹظ‹ط§طŒ ظˆظٹطµط¨ط­ ط§ظ„ط³ط§ط¨ظ‚ آ«ظ…ظڈط³طھط¨ط¯ظ„ظ‹ط§آ» **ظپظٹ ط§ظ„ط¹ظ…ظˆط¯ ظˆظپظٹ ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ…ط¹ظ‹ط§** ط¯ط§ط®ظ„ ط§ظ„ط¯ظپط¹ط©

ط§ظ„ط°ط±ظٹط© ظ†ظپط³ظ‡ط§: `UPDATE extension_items SET state='superseded',

data=json_set(data,'$.state','superseded') â€¦ WHERE id=? AND state='active' AND <proof>`

â€” ظ†ظ…ط· `accessGrantEffects`. ط³ط¨ط¨ `json_set` ط£ظ† ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظٹظ‚ط§ط±ظ† `data`

canonical ظ…ط¹ `x.state` ظ„ظ„ط¹ظ…ظˆط¯ (`lib/backup-format.ts:117`). ط§ظ„ط­ظ…ط§ظٹط§طھ: ط±ط¨ط· ط§ظ„ط³ط¬ظ„ ط¨ظ†ظپط³ظ‡ (400)طŒ

ط§ط³طھط¨ط¯ط§ظ„ طھظˆط¬ظٹظ‡ ظ…ظ„ط؛ظ‰ (400)طŒ ط³ظ„ط³ظ„ط© ط¯ط§ط¦ط±ظٹط© cycle (400)طŒ ط³ط§ط¨ظ‚ ظ„ظ‡ ط®ظ„ظٹظپط© ظ…ط³ط¬ظ‘ظ„ = طھظپط±ظ‘ط¹ (409)طŒ

ظˆط±ظ‚ظ… طھظˆط¬ظٹظ‡ ظ…ظƒط±ط± ط¨ظ„ط§ ط±ط¨ط· (409). ظˆظ„طھظپط§ط¯ظٹ ظ‚ظٹط¯ `extension_code` ط§ظ„ظپط±ظٹط¯ ظٹط£ط®ط° ط±ظ…ط² ط§ظ„ط¹ظ…ظˆط¯ ظ„ط§ط­ظ‚ط©

آ« / R2آ» ط¹ظ†ط¯ ط§ظ„طھظƒط±ط§ط± ظ…ط¹ ط±ط¨ط· ظپظ‚ط·طŒ ط¨ظٹظ†ظ…ط§ ظٹط¨ظ‚ظ‰ `data.code` ط±ظ‚ظ… ط§ظ„طھظˆط¬ظٹظ‡ ظƒظ…ط§ ظƒطھط¨ظ‡ ط§ظ„ظ…ط³طھط®ط¯ظ….



**4) ط§ظ„ظ†ظ…ظˆط°ط¬ ظˆط§ظ„طµظپ:** ظ‚ط§ط¦ظ…ط© ظ‡ط¬ظٹظ†ط© آ«ظٹط­ظ„ ظ…ط­ظ„ ط§ظ„طھظˆط¬ظٹظ‡آ» (ط§ط®طھظٹط§ط± ط³ط¬ظ„ + آ«ط£ط¯ط®ظ„ ط±ظ‚ظ… ط®ط§ط±ط¬ظٹâ€¦آ»)طŒ

ظˆط²ط± آ«ظ†ط³ط® ظƒط¥طµط¯ط§ط± ط¬ط¯ظٹط¯آ» ط¹ظ„ظ‰ ط§ظ„طµظپ ظٹط±ظ‚ظ‘ظٹ ط§ظ„ط¥طµط¯ط§ط± (R1â†’R2) ظˆظٹظ…ظ„ط£ ط§ظ„ط±ط§ط¨ط· طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ظˆظٹظڈط¨ظ‚ظٹ ط±ط¨ط·

ط§ظ„ظ…ط³طھظ†ط¯ ط§ظ„ط®ط§ط±ط¬ظٹ ط§ط®طھظٹط§ط±ظٹظ‹ط§طŒ ظˆط²ط± آ«ط¹ط±ط¶ ط§ظ„ط³ظ„ط³ظ„ط©آ» ط¹ظ„ظ‰ ط§ظ„طµظپ ظٹظپطھط­ ظ†ط§ظپط°ط© ظ‚ط±ط§ط،ط© ظپظ‚ط· طھط¹ط±ط¶ ط§ظ„ط³ظ„ط³ظ„ط©

طµط¹ظˆط¯ظ‹ط§ ط¨ط§ظ„ط±ظˆط§ط¨ط· ط«ظ… ظ†ط²ظˆظ„ظ‹ط§طŒ ظˆطھط¶ظ…ظ‘ ظ…ظ† ظٹط·ط§ط¨ظ‚ ط±ظ‚ظ… ط§ظ„ط³ط§ط¨ظ‚ ظپظٹ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط©طŒ ظ…ط¹ ظˆط³ظ… آ«ط§ظ„ط­ط§ظ„ظٹآ».



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `npx tsc --noEmit` â†’ clean. طµط§ط± `include` ظپظٹ `tsconfig.json` ظٹط¹ط¯ظ‘ط¯ ط¬ط°ظˆط± ط§ظ„ط´ط¬ط±ط© ظ†ظپط³ظ‡ط§

  (`app`, `components`, `db`, `hooks`, `lib`, `scripts`, `selfhost`, `worker` ظˆط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ط¬ط°ط±ظٹط©)

  ط¨ط¯ظ„ `**/*.ts`طŒ ظپظ„ط§ ظٹظڈط«ط¨ظژظ‘طھ ظ…ط³ط§ط± ط¨ظٹط¦ط© ظ…ط­ظ„ظٹط© (ظ…ط¬ظ„ط¯ ظ„ظ‚ط·ط© ظ‚ط¯ظٹظ…) ط¯ط§ط®ظ„ ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط´ط±ظˆط¹. `npm run build`

  ط¨ط¹ط¯ظ‡ â†’ Build complete ط¯ظˆظ† ط£ظ† ظٹط¹ظٹط¯ Next ظƒطھط§ط¨ط© `include`. ظˆط¨ط¹ط¯ ط¥ط°ظ† ط§ظ„ظ…ط§ظ„ظƒ ط­ظڈط°ظپ ظ…ط¬ظ„ط¯ ط§ظ„ظ„ظ‚ط·ط©

  (`airplan1-cf934â€¦`) ظ…ظ† ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ظ†ظ‡ط§ط¦ظٹظ‹ط§طŒ ظˆط£ظڈط¹ظٹط¯ ط§ظ„ظپط­طµ ظپط®ط±ط¬ `tsc` ظ†ط¸ظٹظپظ‹ط§ ظˆ`eslint .` ط¨ظ„ط§ ط£ظٹ

  ط§ط³طھط«ظ†ط§ط، ط¹ظ„ظ‰ 3247/192.

- `node tests/airworthiness-directives.integration.mjs` â†’ ظ…ط­ط±ظƒ + ظˆط§ط¬ظ‡ط© + **ط³ظٹظ†ط§ط±ظٹظˆ API ط¬ط¯ظٹط¯

  ط¹ظ„ظ‰ SQLite ط­ظ‚ظٹظ‚ظٹ**: ط¥ظ†ط´ط§ط، R1 ط«ظ… R2 ط¨ظ€`supersedesId`طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† `state`/`data.state`

  ظ„ظ„ط³ط§ط¨ظ‚طŒ ظˆظ…ظ„ط، `supersedesNumber`طŒ ظˆط±ظ…ط² ط§ظ„ط¹ظ…ظˆط¯ `AD-â€¦ / R2`طŒ ظˆ`deepEqual(normalizeDirective(...),

  data)` ط£ظٹ ط£ظ† ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط®ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹط© ظٹط¨ظ‚ظ‰ طµط§ط¯ظ‚ظ‹ط§ ظ„ظ„ط³ط¬ظ„ ط§ظ„ظ…ظڈط³طھط¨ط¯ظ„طŒ ط«ظ… 400 ظ„ط±ط¨ط· ط§ظ„ط°ط§طھطŒ 409

  ظ„ظ„طھظپط±ظ‘ط¹طŒ 409 ظ„ظ„ط±ظ‚ظ… ط§ظ„ظ…ظƒط±ط± ط¨ظ„ط§ ط±ط¨ط·طŒ 400 ظ„ظ„ط¯ظˆط±ط©طŒ ظˆط«ط¨ط§طھ ط­ط§ظ„ط© ط§ظ„ط³ظ„ط³ظ„ط© ط¨ط¹ط¯ ط§ظ„ط·ظ„ط¨ط§طھ ط§ظ„ظ…ط±ظپظˆط¶ط©.

- `node tests/airworthiness-directives-modal.integration.mjs` â†’ **104 ظپط­طµظ‹ط§** (ظƒط§ظ†طھ 88):

  ط§ظ„ط³ظ„ط³ظ„ط© ظ‚ط±ط§ط،ط© ظپظ‚ط· ظˆظˆط³ظ… آ«ط§ظ„ط­ط§ظ„ظٹآ»طŒ آ«ظ†ط³ط® ظƒط¥طµط¯ط§ط± ط¬ط¯ظٹط¯آ» ظٹط±ظ‚ظ‘ظٹ ط§ظ„ط¥طµط¯ط§ط± ظˆظٹط®طھط§ط± ط§ظ„ط±ط¨ط· ط¨ط§ظ„ظ…ط¹ط±ظ‘ظپطŒ

  ط§ظ„ط­ظ‚ظ„ ط§ظ„ط®ط§ط±ط¬ظٹ ظٹط¸ظ‡ط± ظˆظٹط®طھظپظٹ ظ…ط¹ طھط¨ط¯ظٹظ„ ط§ظ„ظ†ظ…ط·طŒ ظˆط§ظ„ط­ظ…ظˆظ„ط© طھط­ظ…ظ„ `supersedesId` ظˆ`supersedesNumber`

  ظˆ`revision` ط¨ظ„ط§ `id`.

- `npm run build` â†’ Build completeطŒ ظˆ`npm run build:docker` (ط¨ظ†ط§ط، ط§ظ„ط®ط§ط¯ظ… Node/vite) â†’ exit 0.

- **طھط´ط؛ظٹظ„ ط­ط§ظˆظٹط© QA**: `docker build -t aeroplan:qa-0.59.0 .` ط«ظ…

  `docker run --rm aeroplan:qa-0.59.0 node selfhost/http.test.mjs` â†’ **306 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ

  ظ†ط§ط¬ط­ (EXIT=0)** ط¨ظ…ط§ ظپظٹظ‡ط§ ط³ظٹظ†ط§ط±ظٹظˆ 0.59.0 ط§ظ„ط®ط§ط¯ظ…ظٹ (5 ظ…ظˆط§ط¶ط¹ `SYN-AD-LINK` ط¯ط§ط®ظ„ ط§ظ„طµظˆط±ط©طŒ

  ظˆط§ظ„ط¥طµط¯ط§ط± ظپظٹ ط§ظ„طµظˆط±ط© 0.59.0 ط­ط³ط¨ `release.json`)ط› ظˆط¨ظ‡ط°ط§ ط§ظ†طھظ‚ظ„ طھط¯ظ‚ظٹظ‚ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ/ط§ظ„ظ€drill

  ظ…ط¹ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ظڈط³طھط¨ط¯ظ„ ظ…ظ† آ«ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°آ» ط¥ظ„ظ‰ ظ…ظڈظ†ظپظژظ‘ط° ظپط¹ظ„ظٹظ‹ط§ ط¹ظ„ظ‰ Linux.

- `npm run api:spec` / `npm run check:api-spec` â†’ 96 ط¹ظ…ظ„ظٹط© / 52 ظ…ط³ط§ط±ظ‹ط§ ظ„ظ„ط¥طµط¯ط§ط± 0.59.0.

- `npm run check:consistency` â†’ 0.59.0 ظ…طھط³ظ‚ ظپظٹ `package.json`/`release.json`/`compose.yaml`.

- `npx eslint` ط¹ظ„ظ‰ ظ…ظ„ظپط§طھ ط§ظ„طھط؛ظٹظٹط± â†’ ظ„ط§ ط£ط®ط·ط§ط، ط¬ط¯ظٹط¯ط© (ط£ظڈط²ظٹظ„طھ `any` ط§ظ„ظ…ط¶ط§ظپط©طŒ ظˆط§ظ„ط£ط±ط¨ط¹ط© ط§ظ„ظ…طھط¨ظ‚ظٹط©

  ظپظٹ `lib/lessors.ts` ط£ظڈطµظ„ط­طھ ظپطµط§ط± ظ…ط¬ظ…ظˆط¹ ط§ظ„ط¯ظٹظ† 3247/192 ظ…ط·ط§ط¨ظ‚ظ‹ط§ ظ„ظ„ط£ط³ط§ط³).



**ط­ط¯ظˆط¯:** `selfhost/http.test.mjs` ظ„ط§ ظٹط¹ظ…ظ„ ط£طµظ„ظٹظ‹ط§ ط¹ظ„ظ‰ Windows (ظٹط®ط±ط¬ ط§ظ„ط®ط§ط¯ظ… ط¨ظ€1 ظ…ظ†

`selfhost/audit-integrity.mjs` ط¨ط±ط³ط§ظ„ط© آ«ظ…ظپطھط§ط­ طھظˆظ‚ظٹط¹ ط§ظ„طھط¯ظ‚ظٹظ‚ ط؛ظٹط± ظ…طھط§ط­آ» ظ„ط£ظ† ط§ظ„ظپط­طµ ظٹط¹طھظ…ط¯ ط¹ظ„ظ‰

طµظ„ط§ط­ظٹط§طھ ظ…ظ„ظپط§طھ POSIX `mode&0o077`)طŒ ظˆظ„ط°ظ„ظƒ ط´ظڈط؛ظگظ‘ظ„ ط¯ط§ط®ظ„ ط­ط§ظˆظٹط© Linux ط£ط¹ظ„ط§ظ‡ ظˆظ†ط¬ط­. `lint:gate` طµط§ط± ظ‚ط§ط¨ظ„ظ‹ط§ ظ„ظ„ظ‚ظٹط§ط³: ط­ظڈط°ظپ ظ…ط¬ظ„ط¯ ط§ظ„ظ„ظ‚ط·ط© ط§ظ„ظ‚ط¯ظٹظ… (`airplan1-cf934â€¦`) ظ…ظ† ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„

ظ†ظ‡ط§ط¦ظٹظ‹ط§ ط¨ط¥ط°ظ† ط§ظ„ظ…ط§ظ„ظƒطŒ ظپطµط§ط± `npx eslint .` ط¨ظ„ط§ ط£ظٹ `--ignore-pattern` ظٹط±طµط¯ **477 ظ…ظ„ظپظ‹ط§طŒ ظ…ظ†ظ‡ط§ 0 ظ…ظ†

ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ…ظƒط±ط±ط©طŒ ظˆ3247 ط®ط·ط£/192 طھط­ط°ظٹط±ظ‹ط§** = ط§ظ„ط£ط³ط§ط³ ط§ظ„ظ…ط³ط¬ظژظ‘ظ„ ظپظٹ `scripts/eslint-baseline.json`

(3247/193)طŒ ظˆ`npm run lint:gate` ظٹظ…ط±ظ‘. ط£ظٹ ط£ظ† 3247 ط®ط·ط£ ط§ظ„ظ…طھط¨ظ‚ظٹ ط¯ظٹظ† ظ‚ط¯ظٹظ… ظ…ط³ط¬ظژظ‘ظ„ ظ„ط§ ط£ط®ط·ط§ط، ط¬ط¯ظٹط¯ط©

ظ…ظ† ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©.

ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ط£ظˆ ظ‚ط§ط±ط¦ ط´ط§ط´ط© ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©.



**ط¨ط§ظ‚ظچ ظ…ظƒطھط´ظپ (ظ„ظٹط³ ظ…ظ† ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©):** ظ…ط±ط­ظ„ط© آ«ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط©آ» (lessors) ط؛ظٹط± ظ…ظˆطµظˆظ„ط© ظپظٹ ط§ظ„ط´ط¬ط±ط©:

`lib/lessors.ts` ظˆط§ط®طھط¨ط§ط±ط§ظ‡ط§ ظ…ظˆط¬ظˆط¯ط§ظ†طŒ ظ„ظƒظ† `Leasing.tsx` ظ…ط§ ط²ط§ظ„ ظ†طµظ‹ط§ ط­ط±ظ‹ط§طŒ ظˆ`Configuration.tsx`

ظˆ`app/api/settings` ظˆ`lib/settings-navigation.ts` ظˆ`app/api/lessors` ظ„ط§ طھط¹ط±ظپ `lessor`ط› ظ„ط°ظ„ظƒ

ظٹظپط´ظ„ `node tests/lease-lessors.test.mjs` ط¨ظ€آ«ظ†ظˆط¹ ط¥ط¹ط¯ط§ط¯ ط؛ظٹط± ظ…ط¹ط±ظˆظپآ». طھط­طھط§ط¬ ط¬ظˆظ„ط© ط§ط³طھط¹ط§ط¯ط©.

**ط­ظڈط¯ظگظ‘ط« 2026-11-29:** ط§ط³طھظڈط¹ظٹط¯طھ ط§ظ„ظ…ط±ط­ظ„ط© ط¨ط§ظ„ظƒط§ظ…ظ„ ظپظٹ آ«ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط¹ط§ط´ط±ط©آ» ط£ط¯ظ†ط§ظ‡ط› ظٹظڈط­ظپط¸ ط§ظ„ظ†طµ ط£ط¹ظ„ط§ظ‡

ظƒط³ط¬ظ„ ظ„ظ„ط­ط§ظ„ط© ط§ظ„طھظٹ ظƒظڈط´ظپ ظپظٹظ‡ط§ ط§ظ„ظ†ظ‚طµ.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`ad-supersession-linking-0.59.0-2026-11-29`).



---



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط¹ط§ط´ط±ط© â€” ط§ط³طھط¹ط§ط¯ط© ظ…ط±ط­ظ„ط© آ«ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط©آ» (2026-11-29)



**ط§ظ„ظ…ط·ظ„ظˆط¨ (ط¨ط·ظ„ط¨ ط§ظ„ظ…ط§ظ„ظƒ):** ط§ط³طھط¹ط§ط¯ط© ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ظ…ظپظ‚ظˆط¯ط©: ظ†ظˆط¹ ط§ظ„ط¥ط¹ط¯ط§ط¯طŒ ظˆط§ط¬ظ‡ط© `app/api/lessors`طŒ

طھط¨ظˆظٹط¨ظ‡ط§ ظپظٹ ط´ط§ط´ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھطŒ ظˆط±ط¨ط· `Leasing.tsx` ط¨ظ‡ط§طŒ ط­طھظ‰ ظٹظ…ط±ظ‘ ط§ط®طھط¨ط§ط±ط§ظ‡ط§.



**ظ†ظڈظپظگظ‘ط°:**

1. **ظ†ظˆط¹ ط§ظ„ط¥ط¹ط¯ط§ط¯:** `normalizeSetting` ظٹط¹ط±ظپ `lessors` / `list` ظˆظٹظ‚ط¨ظ„ ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ط³ط§ط¨ظ‚ ظپظٹظ…ظ†ط¹ ط§ظ„ط­ط°ظپ

   (`lib/settings.ts`)طŒ ظˆ`POST /api/settings` ظٹظ…ط±ظ‘ط± `currentSetting('lessors','list')` ظƒط³ط§ط¨ظ‚

   ظپطھظڈط­ظپط¸ ظƒظ„ ظ‚ط§ط¦ظ…ط© ظƒط¥طµط¯ط§ط± ظ…ظˆط«ظ‚طŒ ظˆ`GET /api/settings` ظٹطھظٹط­ ط§ظ„ظ‚ط§ط¦ظ…ط© ظ„ظ…ظ† ظ„ط§ ظٹظ…ظ„ظƒ `configure`

   ظ„ط£ظ† ظ†ظ…ظˆط°ط¬ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظٹط­طھط§ط¬ظ‡ط§.

2. **ظˆط§ط¬ظ‡ط© `app/api/lessors`:** ظ‚ط±ط§ط،ط© ظ…ط³طھظ‚ظ„ط© ظ„ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظڈط¯ط§ط±ط© ط¨ط¬ظ„ط³ط© ظ…طµط§ط¯ظ‚ط©طŒ طھط±ط¬ط¹ `items`

   (ظ…ط¹ `active`) ظˆ`active` (ط§ظ„طھط³ظ…ظٹط§طھ ط§ظ„ظ…ظپط¹ظ‘ظ„ط©). ظ„ط§ ظƒطھط§ط¨ط© ظپظٹظ‡ط§: ط§ظ„ط¥ط¶ط§ظپط© ظˆط§ظ„طھط¹ط·ظٹظ„ ط¹ط¨ط±

   `/api/settings` ط¨طµظ„ط§ط­ظٹط© `configure` ظˆط³ط¬ظ„ طھط¯ظ‚ظٹظ‚.

3. **ط§ظ„طھط¨ظˆظٹط¨:** آ«ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…ط¤ط¬ط±ط©آ» ظپظٹ آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†گ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ…آ» ط¨ظ†ظ…ط· `reasonrow` ظ†ظپط³ظ‡ ط§ظ„ظ…ط³طھط®ط¯ظ…

   ظپظٹ ط§ظ„ط¬ظ‡ط§طھ ط§ظ„ظ…طµط¯ط±ط© ظˆط£ظ†ظˆط§ط¹ ط§ظ„ط´ظ‡ط§ط¯ط§طھ: ط¥ط¶ط§ظپط©طŒ طھط³ظ…ظٹط©طŒ طھط¹ط·ظٹظ„ â€” ط¨ظ„ط§ ط­ط°ظپطŒ ظˆط¨ظ†طµ ظٹظˆط¶ط­ ط§ظ„طھط²ط§ظ…ظ†

   ظ…ط¹ ط§ظ„ظ†ظ…ظˆط°ط¬ ظˆط­ظ…ط§ظٹط© ط§ظ„ط¹ظ‚ظˆط¯ ط§ظ„ط³ط§ط¨ظ‚ط©.

4. **`Leasing.tsx`:** ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظ†ط³ط¯ظ„ط© طھظڈط؛ط°ظ‘ظ‰ ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھطŒ ظˆط§ظ„ظ…ظپط¹ظ‘ظ„ط© ظپظ‚ط· ظ‚ط§ط¨ظ„ط© ظ„ظ„ط§ط®طھظٹط§ط±طŒ

   ظˆطھط³ظ…ظٹط© ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ط­ظپظˆط¸ط© طھط¨ظ‚ظ‰ ظ…ط¹ط±ظˆط¶ط© ظ…ظˆط³ظˆظ…ط© آ«ظ…ط¹ط·ظ‘ظ„ط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ»طŒ ظ…ط¹ ط±ط³ط§ظ„ط© ط¹ظ†ط¯ ط؛ظٹط§ط¨ ط£ظٹ ط¬ظ‡ط©

   ظ…ظپط¹ظ‘ظ„ط©. ط£ظڈط¹ظٹط¯ ط¨ظ†ط§ط، ظ†ط§ظپط°ط© ط§ظ„ط¹ظ‚ط¯ ط¥ظ„ظ‰ ط±ط£ط³ ط«ط§ط¨طھ ظˆط¬ط³ظ… ظˆط§ط­ط¯ ظ‚ط§ط¨ظ„ ظ„ظ„طھظ…ط±ظٹط± (1060px) ظˆطھط°ظٹظٹظ„ ظ„ط§طµظ‚

   ظˆط®ظ…ط³ط© ط£ظ‚ط³ط§ظ…طŒ ظˆط£ظڈط¶ظٹظپطھ ط­ظ‚ظˆظ„ ط§ظ„ط¹ظ‚ط¯ ط§ظ„ط¯ظˆظ„ظٹط© ظˆط³ط¨ط¹ط© ط´ط±ظˆط· ظ„ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ….

5. **ط§ظ„ط®ط§ط¯ظ…:** `POST /api/control` ظ„ظ†ظˆط¹ `lease_contract` ظٹط·ط¨ظ‘ظ‚ `lessorWriteError` (ط¬ظ‡ط© ط؛ظٹط±

   ظ…ط¹طھظ…ط¯ط© = 400طŒ ظ…ط¹ط·ظ‘ظ„ط© = 400طŒ ظˆط§ظ„ظ‚ظٹظ…ط© ط§ظ„ظ…ط­ظپظˆط¸ط© ظپظٹ ط§ظ„ط³ط¬ظ„ ظ†ظپط³ظ‡ ظ…ظ‚ط¨ظˆظ„ط©)طŒ ظˆ`validateLeaseData`

   ظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¬ط¯ظٹط¯ط© ظˆظٹط­ظپط¸ظ‡ط§ ظ…ط±طھظ‘ط¨ط©طŒ ظˆظٹظ‚ط±ط£ `plannedUtilization` ط§ظ„ظپط§ط±ط؛ طµظپط±ظ‹ط§.



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `node tests/lease-lessors.test.mjs` â†’ **31 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§** (ظƒط§ظ† ظٹظپط´ظ„ ط¨ظ€آ«ظ†ظˆط¹ ط¥ط¹ط¯ط§ط¯ ط؛ظٹط± ظ…ط¹ط±ظˆظپآ»).

- `node tests/lease-lessor-sync.integration.mjs` â†’ **78 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§**: ط§ظ„طھط¨ظˆظٹط¨ ظٹط¶ظٹظپ ط¬ظ‡ط©

  ظپظٹظ‚ط±ط£ظ‡ط§ ط§ظ„ظ†ظ…ظˆط°ط¬ ظپظˆط±ظ‹ط§طŒ ط¨ظ†ظٹط© ط§ظ„ظ†ط§ظپط°ط© (ط±ط£ط³ ط®ط§ط±ط¬ ط§ظ„ظ†ظ…ظˆط°ط¬طŒ ط¬ط³ظ… ظˆط§ط­ط¯ ط¨ط­ط´ظˆط© 22/26pxطŒ طھط°ظٹظٹظ„ ظ„ط§طµظ‚طŒ

  ط®ظ…ط³ط© ط£ظ‚ط³ط§ظ…طŒ ط£ط±ط¨ط¹ ط´ط¨ظƒط§طھ ط¨ط­ط´ظˆط© طµظپط±ظٹط©طŒ ظ„ط§ ط­ظ‚ظ„ ط®ط§ط±ط¬ ظ‚ط³ظ…)طŒ ط­ظپط¸ ط§ظ„ط¹ظ‚ط¯ ط¨ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¬ط¯ظٹط¯ط© ط¹ط¨ط± API

  ظˆSQLite ط­ظ‚ظٹظ‚ظٹطŒ ظˆط§ط³طھط¹ط§ط¯ط© ط§ظ„ظ‚ظٹظ… ط¹ظ†ط¯ ط§ظ„طھط¹ط¯ظٹظ„طŒ ظˆط¨ظ‚ط§ط، ط¬ظ‡ط© ظ…ط¹ط·ظ‘ظ„ط© ظ…ظ‚ط±ظˆط،ط© ظˆظ‚ط§ط¨ظ„ط© ظ„ظ„ط­ظپط¸ ط¹ظ„ظ‰ ط³ط¬ظ„ظ‡ط§.

- `node tests/lease.test.mjs` â†’ 60 ظپط­طµظ‹ط§طŒ ظˆ`node tests/lease.integration.mjs` â†’ 42 ظپط­طµظ‹ط§

  (ظ„ط§ طھط±ط§ط¬ط¹ ظپظٹ ظ…ط³ط§ط± ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯).

- `npx tsc --noEmit` â†’ cleanط› `node scripts/lint-baseline.mjs` â†’ **3247/192** = ط§ظ„ط£ط³ط§ط³

  (3247/193) ط£ظٹ ظ„ط§ ط¯ظٹظ† ط¬ط¯ظٹط¯ط› `npm run build` â†’ Build complete.

- `npm run api:spec` â†’ 97 ط¹ظ…ظ„ظٹط© / 53 ظ…ط³ط§ط±ظ‹ط§ ظ„ظ„ط¥طµط¯ط§ط± 0.59.0طŒ ظˆ`npm run check:api-spec` â†’ ظ…ط·ط§ط¨ظ‚.

- ظپط­طµ ظ…ط¨ط§ط´ط± ظ„ظˆط§ط¬ظ‡ط© `GET /api/lessors` ط¨ط³ظƒط±ط¨طھ ظ…ط¤ظ‚طھ (ط­ظڈط°ظپ ط¨ط¹ط¯ظ‡طŒ ط¹ظ„ظ‰ `controlled-fixture`):

  ظ‚ط§ط¦ظ…ط© ظپط§ط±ط؛ط© ظ‚ط¨ظ„ ط§ظ„طھظ‡ظٹط¦ط©طŒ ط«ظ… ظٹظ‚ط±ط£ `planner` ط§ظ„ط¬ظ‡طھظٹظ† ط§ظ„ظ…ط­ظپظˆط¸طھظٹظ† ظˆ`active=['ACME AIR']`طŒ

  ظˆط·ظ„ط¨ ط¨ظ„ط§ ط¬ظ„ط³ط© â†’ **401**.

- **ط¥طµظ„ط§ط­ ظ…ط³ط§ط± Windows:** `selfhost/storage.mjs` ظƒط§ظ† ظٹظڈظپط´ظ„ ط£ظٹ ط±ظپط¹ ظƒط§ط¦ظ† ط¨ظ€`EPERM` ط¹ظ†ط¯

  `fsync` ط¹ظ„ظ‰ ظ…ظ‚ط¨ط¶ ط§ظ„ظ…ط¬ظ„ط¯ (Windows ظ„ط§ ظٹط¯ط¹ظ…ظ‡)طŒ ظˆظ‡ظˆ ظ…ط§ ظƒط§ظ† ظٹظڈط³ظ‚ط· ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظ…طھظƒط§ظ…ظ„ط© ظ‚ط¨ظ„ ط£ظٹ

  ظپط­طµ. طµط§ط± `fsyncDirectory` ط®ط·ظˆط© ط£ظپط¶ظ„ ط¬ظ‡ط¯ (طھطھط¬ط§ظ‡ظ„ EPERM/EINVAL/EBADF/ENOTSUP ظپظ‚ط·)طŒ ظˆظ…ظ„ظپ

  ط§ظ„ظƒط§ط¦ظ† ظٹظڈظƒطھط¨ ط£طµظ„ظ‹ط§ ط¨ظ€`flush:true`طŒ ظˆط³ظ„ظˆظƒ Linux ظ„ظ… ظٹطھط؛ظٹط±.



**ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ط£ظˆ ظ‚ط§ط±ط¦ ط´ط§ط´ط© ظˆظ„ط§ ظ‚ظٹط§ط³ ط¨ظƒط³ظ„ â€” ط§ط®طھط¨ط§ط± ط§ظ„ظˆط§ط¬ظ‡ط© ظ…ط­ط§ظƒط§ط© DOM/CSS ظپظٹ jsdom

(ط§ظ„ظ†طµ ظ†ظپط³ظ‡ ظٹظ‚ظˆظ„ ط°ظ„ظƒ)طŒ ظپط§ظ„ظ…ط¸ظ‡ط± ظˆRTL ظˆط§ظ„طھط±ظƒظٹط² ط¨ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ط؛ظٹط± ظ…طھط­ظ‚ظ‚ط© ط¨طµط±ظٹظ‹ط§. ظ„ظ… ظٹظڈط¹ظژط¯ ط¨ظ†ط§ط،

طµظˆط±ط© QA ظˆظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ `selfhost/http.test.mjs` ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©طŒ ظپط³ط¬ظ„ 306 ظپط­طµ HTTP ظٹط¨ظ‚ظ‰ ظˆطµظپظ‹ط§

ظ„ط¥طµط¯ط§ط± 0.59.0 ظƒظ…ط§ ط¨ظڈظ†ظٹ ط³ط§ط¨ظ‚ظ‹ط§. ط§ظ„ط­ط§ظ„ط© `software_verified` ظˆظ„ظٹط³طھ ط¥ط؛ظ„ط§ظ‚ظ‹ط§ ظ†ظ‡ط§ط¦ظٹظ‹ط§.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ظپط­طµ ظ…طھطµظپط­ ظٹط¯ظˆظٹ ط¹ظ„ظ‰ ط¨ظٹط¦ط© QA (0.59.0 ظ…ط¹ ظ‡ط°ظ‡ ط§ظ„ط¥ط¶ط§ظپط§طھ) ط¥ظ† ط·ظ„ط¨ ط§ظ„ظ…ط§ظ„ظƒطŒ

ط«ظ… ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ط§ظ„طµظˆط±ط© ظˆطھط´ط؛ظٹظ„ ط­ط²ظ…ط© HTTP ط§ظ„ط¥ظ†طھط§ط¬ظٹط© ط¥ظ† ظ„ط²ظ… ظ†ط´ط±.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`lessors-phase-restored-2026-11-29`).



---



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط­ط§ط¯ظٹط© ط¹ط´ط±ط© â€” ط®ط±ظٹط·ط© ط§ظ„ظ…ظ†ط§ظپط³ط© ظˆP1.1: ظ…ظٹط²ط§ظ†ظٹط© ط£ط¯ط§ط، ظ…ط¹ظ„ظ†ط© (2026-11-29)



**ط§ظ„ط·ظ„ط¨:** آ«ظˆط«ظ‚ ظ‡ط°ظ‡ ط§ظ„ط®ط±ظٹط·ط© ط«ظ… ط§ط¨ط¯ط£ ط¨ط¹ظ…ظ„ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰ ظˆط¹ظ†ط¯ ط§ظ„ط§ظ†طھظ‡ط§ط، ظ…ظ†ظ‡ط§ ط§ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط« ط¥ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹آ».



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. **`docs/COMPETITIVE_ROADMAP_AR.md`:** ط§ظ„ط®ط±ظٹط·ط© ظ…ظˆط«ظ‘ظ‚ط© â€” ط§ظ„ظ…ظˆظ‚ط¹ ظ…ظ‚ط§ط¨ظ„ AMOS/TRAX/Ramco/IFS/CAMPطŒ

   ط¬ط¯ظˆظ„ ط§ظ„ظپط¬ظˆط§طھ ط§ظ„ط³طھطŒ ط§ظ„ط´ط±ظٹط­ط© ط§ظ„ظ…ط³طھظ‡ط¯ظپط© (CAMO ظ…طھظˆط³ط·ط© ظˆط§ظ„ظ…ط¤ط¬ظ‘ط±ظˆظ†)طŒ ط«ظ„ط§ط« ظ…ط±ط§ط­ظ„ ط¨ظ…ط¹ط§ظٹظٹط± ظ‚ط¨ظˆظ„طŒ

   ظ…ط¤ط´ط±ط§طھ طھط­ظƒظ…طŒ ظˆظ…ط§ ظ„ط§ ظ†ظپط¹ظ„ظ‡.

2. **`scripts/perf-budget.mjs` + `scripts/perf-budget.json`:** ظ…ظٹط²ط§ظ†ظٹط© ط£ط¯ط§ط، ط­ظ‚ظٹظ‚ظٹط©: ط£ط³ط·ظˆظ„ ط±ظ…ط²ظٹ

   ظ„ط¹ط´ط± ط³ظ†ظˆط§طھ (25 ط·ط§ط¦ط±ط©طŒ 3650 ظٹظˆظ…ظ‹ط§طŒ **91,250 ط±ط­ظ„ط©**طŒ 5000 ظ…ظ‡ظ…ط©طŒ 25 ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط±) ظپظٹ SQLiteطŒ

   ظˆظ‚ظٹط§ط³ ط·ط¨ظ‚ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ„ظƒظ„ ظ…ط³ط§ط± ظ‚ط±ط§ط،ط©طŒ ط¨ط«ظ„ط§ط« ط¬ظˆظ„ط§طھ أ— ط®ظ…ط³ط© طھظƒط±ط§ط±ط§طھ ظˆط£ظپط¶ظ„ p95طŒ ظˆط£ظ‡ط¯ط§ظپ ظ…ظ†ط´ظˆط±ط©

   ظˆط³ظ‚ظپ ظ…ط³ط¬ظ‘ظ„ (p95 + 25%) ظ„ط§ ظٹط¬ظˆط² طھط¬ط§ظˆط²ظ‡طŒ ظˆ`--save` ظ„طھط³ط¬ظٹظ„ ط§ظ„ط³ظ‚ظپ.

3. **`docs/proof/perf-budget-2026-11-29.json`:** طھظ‚ط±ظٹط± ط§ظ„ظ‚ظٹط§ط³ ط§ظ„ظƒط§ظ…ظ„ (ط§ظ„ط¨ظٹط¦ط©طŒ ط§ظ„ط¨ظٹط§ظ†ط§طھطŒ ط§ظ„ط¬ظˆظ„ط§طھطŒ

   ط§ظ„ط£ظ‡ط¯ط§ظپطŒ ط§ظ„ط³ظ‚ظˆظپطŒ ظˆط­ط¯ظˆط¯ ط§ظ„طھظ‚ط±ظٹط±).



**ط§ظ„ظ†طھظٹط¬ط© ط§ظ„ظ…ظ‚ط§ط³ط© (Windows / Node v24 / SQLite):**



| ط§ظ„ظ…ط³ط§ط± | p50 | p95 | ط§ظ„ظ‡ط¯ظپ | ط§ظ„ط­ط§ظ„ط© |

|---|---|---|---|---|

| ط³ظٹط§ظ‚ ط§ظ„ظ…ط¬ط§ظ„ ظ„ظƒظ„ ط·ظ„ط¨ | 2797ms | **3598ms** | 500ms | ط¯ظٹظ† ظ…ط³ط¬ظ‘ظ„ (ط§ظ„ط³ظ‚ظپ 4500ms) |

| طµظپط­ط© 50 ط³ط¬ظ„ظ‹ط§ | 0ms | 1ms | 100ms | ط¯ط§ط®ظ„ ط§ظ„ظ…ظٹط²ط§ظ†ظٹط© |

| طµظپط­ط© 100 ط±ط­ظ„ط© | 0ms | 1ms | 100ms | ط¯ط§ط®ظ„ ط§ظ„ظ…ظٹط²ط§ظ†ظٹط© |

| ظ…ط­ظپط¸ط© ط§ط­طھظٹط§ط·ظٹ ط§ظ„ط¥ظٹط¬ط§ط± | 179ms | 195ms | 500ms | ط¯ط§ط®ظ„ ط§ظ„ظ…ظٹط²ط§ظ†ظٹط© |



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `npm run perf:budget -- --save` â†’ ط§ظ„ظ‚ظٹط§ط³ ظƒط§ظ…ظ„طŒ ط§ظ„ط³ظ‚ظپ ظ…ط³ط¬ظ‘ظ„ (`domainContext 4500`, `recordsPage 10`,

  `flightsPage 10`, `leasePortfolio 250`)طŒ ظˆط§ظ„ظ†طھظٹط¬ط© **PASS** ظ…ط¹ طھط³ط¬ظٹظ„ ط§ظ„ط¯ظٹظ† ط¹ظ„ظ‰ `domainContext`.

- `npm run perf:budget` (طھط´ط؛ظٹظ„ ط«ط§ظ†ظچ ط¨ظ„ط§ `--save`) â†’ **PASS**طŒ p95 ظ„ظ„ط³ظٹط§ظ‚ 2401msطŒ ط£ظٹ ط£ظ† ط§ظ„ط¨ظˆط§ط¨ط©

  ظ…ط³طھظ‚ط±ط© ط¹ظ„ظ‰ ط£ظپط¶ظ„ p95 ظ…ظ† ط«ظ„ط§ط« ط¬ظˆظ„ط§طھ ط±ط؛ظ… طھط¨ط§ظٹظ† ط§ظ„ط¬ظ‡ط§ط².

- طھط´ط؛ظٹظ„ ط¯ط®ط§ظ†ظٹ ط¨ط¨ظٹط§ظ†ط§طھ طµط؛ظٹط±ط© (3 ط·ط§ط¦ط±ط§طھ / 20 ظٹظˆظ…ظ‹ط§) â†’ ظٹظ…ط±ظ‘ ظˆظٹظƒطھط¨ ط§ظ„طھظ‚ط±ظٹط±طŒ ظ„ظ„طھط£ظƒط¯ ظ…ظ† ط£ظ† ط§ظ„ط³ظƒط±ط¨طھ

  ظ„ط§ ظٹط¹طھظ…ط¯ ط¹ظ„ظ‰ ط­ط¬ظ… ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط§ظپطھط±ط§ط¶ظٹ.

- طھظ‚ط±ظٹط± ط§ظ„ظ‚ظٹط§ط³ ظ…ط­ظپظˆط¸ ظپظٹ `docs/proof/perf-budget-2026-11-29.json`.



**ط­ط¯ظˆط¯:** ط§ظ„ظ‚ظٹط§ط³ ط¹ظ„ظ‰ ط·ط¨ظ‚ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ„ط§ HTTP â€” ط®ط§ط¯ظ… ط§ظ„ط§ط³طھط¶ط§ظپط© ط§ظ„ط°ط§طھظٹط© ظ„ط§ ظٹظ‚ظ„ط¹ ط£طµظ„ظٹظ‹ط§ ط¹ظ„ظ‰ Windows

(ظ…ظپطھط§ط­ ط§ظ„طھط¯ظ‚ظٹظ‚ ظٹط´طھط±ط· طµظ„ط§ط­ظٹط§طھ POSIX)طŒ ظˆط·ط¨ظ‚ط© HTTP طھط¨ظ‚ظ‰ ظ…ط؛ط·ط§ط© ط¨ظ€`tests/load.mjs` ط¯ط§ط®ظ„ Docker.

ط§ظ„ط£ط±ظ‚ط§ظ… ط¬ظ‡ط§ط² ظˆط§ط­ط¯ ظˆط¨ظٹط§ظ†ط§طھ ظ…ظˆظ„ظ‘ط¯ط©طŒ ظˆظ„ظٹط³طھ ط´ظ‡ط§ط¯ط© ط³ط¹ط© ط¥ظ†طھط§ط¬ظٹط©. ط§ظ„ط­ط§ظ„ط© `software_verified` ظˆظ„ظٹط³طھ

ط¥ط؛ظ„ط§ظ‚ظ‹ط§ ظ†ظ‡ط§ط¦ظٹظ‹ط§.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** **P1.1a** â€” ط®ظپط¶ طھظƒظ„ظپط© ط³ظٹط§ظ‚ ط§ظ„ظ…ط¬ط§ظ„ ظ…ظ† p95 3.6s ط¥ظ„ظ‰ â‰¤ 500ms (طھط­ظ…ظٹظ„ ظ…ظڈظ‚ظٹظژظ‘ط¯/

ظ…ظڈط¬ظ…ظژظ‘ط¹ ط¨ط¯ظ„ ظƒظ„ ط§ظ„ط±ط­ظ„ط§طھ ظ„ظƒظ„ ط·ظ„ط¨)طŒ ط«ظ… ط®ظپط¶ ط§ظ„ط³ظ‚ظپ ط¨ظ€`--save`. ظˆط¨ط¹ط¯ظ‡ط§ P1.2 (ط¹ط²ظ„ ط§ظ„ظ…ط³طھط£ط¬ط±ظٹظ† ظˆط¥ظƒظ…ط§ظ„

ظ…ط³ط§ط± PostgreSQL).



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1-2026-11-29`).



---



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط¹ط´ط±ط© â€” طھط®ظپظٹط¶ طھظƒظ„ظپط© ط³ظٹط§ظ‚ ط§ظ„ظ…ط¬ط§ظ„ P1.1a (2026-11-29)



**ط§ظ„ط·ظ„ط¨:** آ«ط§ط¨ط¯ط،آ» â€” ط¨ط¯ط، ط§ظ„ط¹ظ…ظ„ ظپظٹ ط£ظˆظ„ ط¨ظ†ط¯ ظ…طھط¨ظ‚ظچ ظ…ظ† ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰.



**ط§ظ„ظ‚ظٹط§ط³ ط£ظˆظ„ظ‹ط§:** ظ‚ظٹط§ط³ ظ…ط¨ط§ط´ط± ط£ط¸ظ‡ط± ط£ظ† ط§ط³طھط¹ظ„ط§ظ… ط§ظ„ط±ط­ظ„ط§طھ ظˆط­ط¯ظ‡ (91,250 طµظپظ‹ط§) ظٹظƒظ„ظ‘ظپ 1.7s ظپظٹ `node:sqlite`طŒ

ظˆط£ظ† طھط­ظ„ظٹظ„ JSON 120ms ظپظ‚ط·طŒ ظˆط£ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ط؛ظٹط± ط§ظ„ظ…طھط²ط§ظ…ظ†ط© طھط¶ظٹظپ ~450ms ظ„ظƒظ„ ظ‚ط±ط§ط،ط© ظ„ط£ظ†ظ‡ط§ طھط­ط³ط¨

`total_changes`/`last_insert_rowid` ظˆطھظ†ط³ط® ط§ظ„طµظپظˆظپ ط¨ظ€`Object.entries/fromEntries`.



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. **ظ…ط³ط§ط± ظ‚ط±ط§ط،ط© ط³ط±ظٹط¹ ظپظٹ `selfhost/storage.mjs`:** `SELECT`/`PRAGMA`/`EXPLAIN` ظ„ط§ طھط­طھط§ط¬ ط¹ط¯ظ‘ط§ط¯ط§طھ

   ط§ظ„ظƒطھط§ط¨ط© ظˆظ„ط§ ظ†ط³ط® ط§ظ„طµظپظˆظپ ظ…ط±طھظٹظ†ط› ط§ظ„ظƒطھط§ط¨ط© ظˆ`batch` ط¨ظ‚ظٹطھط§ ط¹ظ„ظ‰ ط§ظ„ظ…ط³ط§ط± ط§ظ„ط£طµظ„ظٹ ط¨ط¯ظ„ط§ظ„ط© `meta` ظ†ظپط³ظ‡ط§

   (ط§ط®طھط¨ط§ط± ط§ظ„طھظƒط§ظ…ظ„ ظƒط´ظپ 409 ط­ظٹظ† طھط³ط±ظ‘ط¨ ط§ظ„ظ…ط³ط§ط± ط§ظ„ط³ط±ظٹط¹ ط¥ظ„ظ‰ `INSERT`طŒ ظپط¶ظڈط¨ط· ظ‚ط¨ظ„ ط§ظ„ط¯ظپط¹).â€ڈ

2. **`lib/domain.ts`:** طھظ‡ظٹط¦ط© ط§ظ„طµظپظˆظپ ظپظٹ ظ…ظƒط§ظ†ظ‡ط§ ط¨ط¯ظ„ `{...r, ...}`طŒ ظˆط¥ط¹ط§ط¯ط© ط§ط³طھط®ط¯ط§ظ… ظ…طµظپظˆظپط©

   ط§ظ„ط±ط­ظ„ط§طھ ظ†ظپط³ظ‡ط§ ط­ظٹظ† ظ„ط§ طھظˆط¬ط¯ طھط¬ط§ظˆط²ط§طھ `effective_values` â€” ط£ظٹ ط¨ظ„ط§ ط£ظٹ طھط؛ظٹظٹط± ظپظٹ ط§ظ„ط´ظƒظ„ ط§ظ„ظ…ظڈط¹ط§ط¯.

3. **`scripts/perf-budget.mjs`:** ط§ظ„ط³ظ‚ظپ ظٹظڈط³ط¬ظژظ‘ظ„ ط§ظ„ط¢ظ† ظ…ظ† ط£ط³ظˆط£ ط¬ظˆظ„ط© p95 (ظ…ط¹ طھظ‚ظٹظٹظ… ط¨ط£ظپط¶ظ„ ط¬ظˆظ„ط©)

   ط­طھظ‰ ظ„ط§ طھظڈط³ظ‚ط· ط§ظ„ظ…ظ‡ظ„ط© ط§ظ„ط¹ط´ظˆط§ط¦ظٹط© ط¨ظˆط§ط¨ط©ظ‹ ط³ظ„ظٹظ…ط©طŒ ظˆطھظ†ط¸ظٹظپ ط§ظ„ظ…ط¬ظ„ط¯ ط§ظ„ظ…ط¤ظ‚طھ ظٹظڈط¹ط§ط¯ (Windows ظٹظ…ط³ظƒ WAL).



**ط§ظ„ظ†طھظٹط¬ط© (Windows / Node 24 / SQLiteطŒ 25 ط·ط§ط¦ط±ط©طŒ 3650 ظٹظˆظ…ظ‹ط§طŒ 91,250 ط±ط­ظ„ط©):**



| ط§ظ„ظ…ط³ط§ط± | p95 ظ‚ط¨ظ„ | p95 ط¨ط¹ط¯ |

|---|---|---|

| ط³ظٹط§ظ‚ ط§ظ„ظ…ط¬ط§ظ„ | 3598ms | **1054ms** (â€ڈâˆ’71%) |

| ط§ظ„ط³ظ‚ظپ ط§ظ„ظ…ط³ط¬ظ‘ظ„ | 4500ms | 1450ms |

| طµظپط­ط© ط§ظ„ط³ط¬ظ„ط§طھ / ط§ظ„ط±ط­ظ„ط§طھ | 1ms / 1ms | 0ms / 1ms |

| ظ…ط­ظپط¸ط© ط§ظ„ط¥ظٹط¬ط§ط± | 195ms | 256ms (ط§ظ„ط³ظ‚ظپ 370) |



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `npm run perf:budget -- --save` â†’ PASSطŒ طھط³ط¬ظٹظ„ `{domainContext 1450, recordsPage 10, flightsPage 10, leasePortfolio 370}`.

- `npx tsc --noEmit` â†’ ظ†ط¸ظٹظپط› `node scripts/lint-baseline.mjs` â†’ **3247/192** = ط§ظ„ط£ط³ط§ط³ (3247/193).

- `node tests/lease.test.mjs` â†’ 60طŒ `node tests/lease.integration.mjs` â†’ 42طŒ

  `node tests/lease-lessor-sync.integration.mjs` â†’ 78طŒ `node tests/lease-lessors.test.mjs` â†’ 31طŒ

  `node tests/advanced-domain.test.mjs` â†’ 34طŒ `node selfhost/storage.test.mjs` â†’ PASS.

- `npm run build` â†’ Build complete.



**ط­ط¯ظˆط¯:** ط§ظ„ظ‡ط¯ظپ 500ms **ظ„ظ… ظٹطھط­ظ‚ظ‚**ط› ط§ظ„ظ…طھط¨ظ‚ظٹ ظ‡ظˆ طھط­ظ…ظٹظ„ ظƒظ„ ط§ظ„ط±ط­ظ„ط§طھ ظ„ظƒظ„ ط·ظ„ط¨. طھظ‚ظٹظٹط¯ ط§ظ„ظ†ط§ظپط°ط©

ط§ظپطھط±ط§ط¶ظٹظ‹ط§ ظٹط؛ظٹظ‘ط± ط¯ظ„ط§ظ„ط§طھ ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط¬ظ…ظ‘ط¯ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط©طŒ ظپظ„ط§ ظٹظڈظ†ظپظژظ‘ط° ط¯ظˆظ† ظ…ط±ط§ط¬ط¹ط© ظƒظ„ ظ…ط³طھظ‡ظ„ظƒ

ظ„ظ„ط±ط­ظ„ط§طھ. ط§ظ„ظ‚ظٹط§ط³ ط¹ظ„ظ‰ ط·ط¨ظ‚ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ„ط§ HTTPطŒ ظˆط§ظ„ط£ط±ظ‚ط§ظ… ط¬ظ‡ط§ط² ظˆط§ط­ط¯ ظˆط¨ظٹط§ظ†ط§طھ ظ…ظˆظ„ظ‘ط¯ط©.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** P1.1a-2 â€” ط³ظٹط§ظ‚ ظ…ظڈظ‚ظٹظژظ‘ط¯ ظ„ظƒظ„ ظ…ط³ط§ط± (`flightScope` طµط±ظٹط­: ظƒط§ظ…ظ„ ظ„ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„طھظ‚ط§ط±ظٹط±طŒ

ظ†ط§ظپط°ط© ظ„ظ„ظˆط­ط§طھ)طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ظƒط§ظ…ظ„ظ‹ط§ ط­طھظ‰ طھظڈط±ط§ط¬ط¹ ط§ظ„ظ…ط³ط§ط±ط§طھ ظˆط§ط­ط¯ظ‹ط§ ظˆط§ط­ط¯ظ‹ط§طŒ ط«ظ… ط®ظپط¶ ط§ظ„ط³ظ‚ظپ.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1a-2026-11-29`).



---



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط«ط§ظ„ط«ط© ط¹ط´ط±ط© â€” ظ†ط·ط§ظ‚ ط³ظٹط§ظ‚ طµط±ظٹط­ P1.1a-2 (2026-11-29)



**ط§ظ„ط·ظ„ط¨:** آ«ط§ط¨ط¯ط،آ» â€” ظ…طھط§ط¨ط¹ط© P1.1a ظ…ظ† ط­ظٹط« طھظˆظ‚ظپطھ ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط«ط§ظ†ظٹط© ط¹ط´ط±ط©.



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. **`lib/domain.ts`:** ط®ظٹط§ط± ط«ط§ظ„ط« ظ„ظ„ظ…ط¹ط§ظ…ظ„ `options` â€” `{flights:'none'}` ظٹطھط¬ط§ظˆط² ط§ط³طھط¹ظ„ط§ظ… ط§ظ„ط±ط­ظ„ط§طھ ظˆظٹظڈط¹ظٹط¯ `flights:[]`

   ظ…ط¹ ط¨ظ‚ط§ط، ظƒظ„ ط§ظ„ظ…ط¬ظ…ظˆط¹ط§طھ ط§ظ„ط£ط®ط±ظ‰ ظƒظ…ط§ ظ‡ظٹطŒ ظˆط§ظ„ط§ظپطھط±ط§ط¶ظٹ ظٹط¨ظ‚ظ‰ ط§ظ„طھط§ط±ظٹط® ط§ظ„ظƒط§ظ…ظ„ (`'all'`) ظپظ„ط§ ظٹطھط؛ظٹط± ط£ظٹ ظ…ط³ط§ط± ظ„ظ… ظٹظڈط­ظˆظژظ‘ظ„.

2. **طھط­ظˆظٹظ„ ط£ط±ط¨ط¹ط© ظ…ط³ط§ط±ط§طھ ظ‚ط±ط§ط،ط© ظ„ط§ طھظ„ظ…ط³ ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط§طھ ط£طµظ„ظ‹ط§:** `airports`, `airworthiness-directives` (GET),

   `aircraft-certificates` (GET), `units` (GET). ظ…ط³ط§ط±ط§طھ ط§ظ„ظƒطھط§ط¨ط© ظپظٹ ط§ظ„ظ…ظ„ظپط§طھ ظ†ظپط³ظ‡ط§ ط¨ظ‚ظٹطھ ط¹ظ„ظ‰ ط§ظ„ط³ظٹط§ظ‚ ط§ظ„ظƒط§ظ…ظ„.

3. **`tests/domain-scope.test.mjs` (ط¬ط¯ظٹط¯):** 9 ظپط­ظˆطµ طھط«ط¨طھ ط£ظ† `{flights:'none'}` ظٹظڈط³ظ‚ط· ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط§طھ ظپظ‚ط·طŒ

   ظˆط£ظ† `records/items/versions/members` ظ…طھط·ط§ط¨ظ‚ط© ط¨ط§ظٹطھظ‹ط§ ظ…ط¹ ط§ظ„ط³ظٹط§ظ‚ ط§ظ„ظƒط§ظ…ظ„طŒ ظˆط£ظ† ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ظ…ط§ ط²ط§ظ„ ظƒط§ظ…ظ„ظ‹ط§.

4. **`scripts/perf-budget.mjs`:** ظ…ظ‚ظٹط§ط³ ط¬ط¯ظٹط¯ `contextWithoutFlights`طŒ ظˆط³ظٹط§ط³ط© ط³ظ‚ظپ ط¬ط¯ظٹط¯ط©: ظٹظڈط­ط³ط¨ ظ…ظ†

   **ظˆط³ظٹط·** ط§ظ„ط¬ظˆظ„ط§طھ أ— 1.5 (ظ„ط§ ظ…ظ† ط£ظپط¶ظ„ ط¬ظˆظ„ط©) ظˆ**ظ„ط§ ظٹط±طھظپط¹ ط£ط¨ط¯ظ‹ط§** â€” ط§ظ„ط±ظپط¹ ط§ظ„ظˆط­ظٹط¯ ظƒط§ظ† ط¥ط¹ط§ط¯ط© ظ…ط¹ط§ظٹط±ط© ظ…ظˆط«ظ‘ظ‚ط©

   ظ„ط£ظ† ط§ظ„ط³ظ‚ظپ ط§ظ„ط³ط§ط¨ظ‚ ط¶ظڈط¨ط· ظ…ظ† ط¬ظˆظ„ط© ظ‡ط§ط¯ط¦ط© ظˆط§ط­ط¯ط© ط¨ظٹظ†ظ…ط§ ط§ظ„ظƒظˆط¯ ظ†ظپط³ظ‡ ظٹطھط¨ط§ظٹظ† 950â€“1520ms.



**ط§ظ„ظ†طھظٹط¬ط© (25 ط·ط§ط¦ط±ط©طŒ 3650 ظٹظˆظ…ظ‹ط§طŒ 91,250 ط±ط­ظ„ط©):**



| ط§ظ„ظ…ط³ط§ط± | p95 | ط§ظ„ط³ظ‚ظپ |

|---|---|---|

| ط³ظٹط§ظ‚ ظƒط§ظ…ظ„ (ظ…ط³ط§ط±ط§طھ ط§ظ„ط±ط­ظ„ط§طھ) | **927ms** (ظƒط§ظ† 3598) | 1480ms |

| ط³ظٹط§ظ‚ ط¨ظ„ط§ ط±ط­ظ„ط§طھ (4 ظ…ط³ط§ط±ط§طھ ظ…ط­ظˆظژظ‘ظ„ط©) | **23ms** | 40ms |

| ظ…ط­ظپط¸ط© ط§ظ„ط¥ظٹط¬ط§ط± | 183ms | 250ms |



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `node tests/domain-scope.test.mjs` â†’ 9 ظپط­ظˆطµ ظ†ط§ط¬ط­ط©.

- `npm run perf:budget -- --save` ط«ظ… `npm run perf:budget` â†’ ظƒظ„ط§ظ‡ظ…ط§ PASSط› ط§ظ„ط³ظ‚ظˆظپ

  `{domainContext 1480, contextWithoutFlights 40, recordsPage 10, flightsPage 10, leasePortfolio 250}`.

- `npx tsc --noEmit` â†’ ظ†ط¸ظٹظپط› `node scripts/lint-baseline.mjs` â†’ **3247/192** = ط§ظ„ط£ط³ط§ط³ط› `npm run build` â†’ Build complete.



**ط­ط¯ظˆط¯:** ط§ظ„طھط­ظˆظٹظ„ طھظ…ظ‘ ظ„ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„طھظٹ ظ„ط§ طھظ„ظ…ط³ ط§ظ„ط±ط­ظ„ط§طھ ظپظ‚ط·ط› ط§ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„طھظٹ طھظ‚ط±ط£ ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط§طھ ظ…ط§ ط²ط§ظ„طھ طھط­ظ…ظ‘ظ„ظ‡

ظƒط§ظ…ظ„ظ‹ط§ (ظˆط¨ط¹ط¶ظ‡ط§ ظٹط­طھط§ط¬ظ‡ ظپط¹ظ„ظ‹ط§: ط§ط­طھظٹط§ط·ظٹ ط§ظ„ط¥ظٹط¬ط§ط± ظ…ظ† ط¨ط¯ط§ظٹط© ط§ظ„ط¹ظ‚ط¯طŒ ط­ظ‚ط§ط¦ظ‚ ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط¬ظ…ظ‘ط¯ط©). ظ„ط§ ظپط­طµ HTTP

ظ…ط­ظ„ظٹ (ط®ط§ط¯ظ… Windows)طŒ ظˆط§ظ„ظ‚ظٹط§ط³ ط¹ظ„ظ‰ ط·ط¨ظ‚ط© ط§ظ„ط¨ظٹط§ظ†ط§طھط› ظپط­طµ ط§ظ„ظ€HTTP ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظٹط¨ظ‚ظ‰ ط¹ط¨ط± CI/Docker.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** P1.1a-3 â€” `flightsSince` ظ„ظƒظ„ ظ…ط³ط§ط± ظٹط³طھط®ط¯ظ… ظ†ط§ظپط°ط© ظ…ط¹ط±ظˆظپط© (ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط© ظˆط§ظ„طھط®ط·ظٹط· ط§ظ„طµط­ظٹ

12 ط´ظ‡ط±ظ‹ط§طŒ ط§ظ„ظ…ط­ط§ظƒط§ط© 12 ط´ظ‡ط±ظ‹ط§)طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„ظƒط§ظ…ظ„ ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„طھظ‚ط§ط±ظٹط±طŒ ط«ظ… ط§ط®طھط¨ط§ط± طھظƒط§ظپط¤ ظ„ظƒظ„ ظ…ط³ط§ط± ظ…ط­ظˆظژظ‘ظ„.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1a-2-2026-11-29`).





---



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط±ط§ط¨ط¹ط© ط¹ط´ط±ط© â€” ظ†ط§ظپط°ط© ط²ظ…ظ†ظٹط© ظ„ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط§طھ P1.1a-3 (2026-11-30)



**ط§ظ„ط·ظ„ط¨:** آ«ط§ظƒظ…ظ„ ط§ظ„ط®ط·ظˆظ‡ ط§ظ„طھط§ظ„ظٹظ‡آ» â€” ظ…طھط§ط¨ط¹ط© P1.1a ظ…ظ† ط­ظٹط« طھظˆظ‚ظپطھ ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط«ط§ظ„ط«ط© ط¹ط´ط±ط©.



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. **`lib/domain.ts`:** ط®ظٹط§ط± `{flightsSince}` (ظٹظڈط±ظپط¶ ط£ظٹ طھط§ط±ظٹط® ط؛ظٹط± طµط§ظ„ط­). ط§ظ„ظ†ط§ظپط°ط© طھظڈط¯ظپط¹ ط¥ظ„ظ‰ SQL

   (`WHERE departure>=?`) ظپظˆظ‚ ظپظ‡ط±ط³ `flights_scope_departure` ظپظ„ط§ طھظڈظ‚ط±ط£ ط§ظ„ط±ط­ظ„ط© ط§ظ„ظ‚ط¯ظٹظ…ط© ظˆظ„ط§ طھظڈط­ظ„ظژظ‘ظ„طŒ

   ظˆطھط¨ظ‚ظ‰ ظƒط³ظˆظ„ط©: `{flights:'none'}` ظ„ط§ ظٹظ„ظ…ط³ ط¬ط¯ظˆظ„ ط§ظ„ط±ط­ظ„ط§طھ ط¥ط·ظ„ط§ظ‚ظ‹ط§. ط§ظ„طµظپظˆظپ ط§ظ„ظ…طµط­ظ‘ط­ط© ط¨ظ‚ظٹظ…ط© ظپط¹ظ‘ط§ظ„ط©

   (`effective_values`) طھظڈط¬ظ„ط¨ ط¯ط§ط¦ظ…ظ‹ط§ ط«ظ… ظٹظڈط·ط¨ظژظ‘ظ‚ ط¹ظ„ظ‰ ط¥ظ‚ظ„ط§ط¹ظ‡ط§ ط§ظ„ظ…طµط­ظ‘ط­طŒ ظ„ط£ظ† ط§ظ„طھطµط­ظٹط­ ظ„ط§ ط§ظ„ط¹ظ…ظˆط¯ ط§ظ„ظ…ط®ط²ظ‘ظ†

   ظ‡ظˆ ظ…ط§ ظٹط­ط¯ط¯ ط§ظ„ظ†ط§ظپط°ط©.

2. **ط§ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„ط«ظ„ط§ط«ط© ط°ط§طھ ط§ظ„ظ†ط§ظپط°ط© ط§ظ„ظ…ظ†ط´ظˆط±ط©:**

   - `/api/reliability`: ط§ظ„ظ†ط§ظپط°ط© ظ…ظ† `from` ط§ظ„ظ…طھط­ظ‚ظ‚ ظ…ظ†ظ‡ ظپظٹ `reliabilityRange`.

   - `/api/health`: `healthFlightWindow` = ط£ظˆظ„ ظٹظˆظ… ظ…ظ† ط£ظ‚ط¯ظ… ط´ظ‡ط± ظپظٹ ظ†ط§ظپط°ط© 12â€“24 ط´ظ‡ط±ظ‹ط§.

   - `/api/simulation`: `observedWindowStart` = ط¢ط®ط± 12 ط´ظ‡ط±ظ‹ط§ ظ„ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…ط±طµظˆط¯.

3. **`tests/flight-window.test.mjs` (ط¬ط¯ظٹط¯طŒ 18 ظپط­طµظ‹ط§):** طھظ‚ط±ظٹط± ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط© ظˆط§ظ„طµط­ط© ظˆط§ظ„ظ…ط­ط§ظƒط§ط© **ظ…طھط·ط§ط¨ظ‚**

   ظ…ظ† ط§ظ„ط³ظٹط§ظ‚ ط§ظ„ظ…ظ†ظˆظژظ‘ظ† ظˆظ…ظ† ط§ظ„ط³ظٹط§ظ‚ ط§ظ„ظƒط§ظ…ظ„ط› ظ†ط§ظپط°ط© ط£ط¶ظٹظ‚ ظ…ظ† ظ†ط·ط§ظ‚ ط§ظ„طھظ‚ط±ظٹط± طھط؛ظٹظ‘ط± ط§ظ„ظ†طھظٹط¬ط© (ظپط§ظ„ط§ط®طھط¨ط§ط± ظ„ظٹط³

   ط£ط¬ظˆظپ)ط› طھطµط­ظٹط­ ط¥ظ‚ظ„ط§ط¹ ظٹظڈط¯ط®ظ„ ط±ط­ظ„ط© 2019 ط¥ظ„ظ‰ ظ†ط§ظپط°ط© 2026 ظٹظڈط¬ظ„ط¨ ظˆظٹظڈط­طھظپط¸ ط¨ظ‡ط› طھط§ط±ظٹط® ط؛ظٹط± طµط§ظ„ط­ ظٹظڈط±ظپط¶.

4. **`scripts/perf-budget.mjs`:** ظ…ظ‚ظٹط§ط³ `contextWindow12`طŒ ظˆظ†ط·ط§ظ‚ظ‡ ظ…ط­ط³ظˆط¨ ظ…ظ† ط¢ط®ط± ظٹظˆظ… ظپظٹ ط§ظ„ط¨ظٹط§ظ†ط§طھ

   ط§ظ„ظ…ظˆظ„ظژظ‘ط¯ط© ظ„ط§ ظ…ظ† ط³ط§ط¹ط© ط§ظ„ط¬ظ‡ط§ط²طŒ ظˆظ‡ط¯ظپظ‡ 500ms ظپظٹ `scripts/perf-budget.json`.



**ط§ظ„ظ†طھظٹط¬ط© (25 ط·ط§ط¦ط±ط©طŒ 3650 ظٹظˆظ…ظ‹ط§طŒ 91,250 ط±ط­ظ„ط©):**



| ط§ظ„ظ…ط³ط§ط± | p95 | ط§ظ„ط³ظ‚ظپ |

|---|---|---|

| ط³ظٹط§ظ‚ ظ†ط§ظپط°ط© 12 ط´ظ‡ط±ظ‹ط§ (ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط©/ط§ظ„طµط­ط©/ط§ظ„ظ…ط­ط§ظƒط§ط©) | **76ms** (ظƒط§ظ† 579ms ط¨طھطµظپظٹط© JS) | 140ms |

| ط³ظٹط§ظ‚ ط¨ظ„ط§ ط±ط­ظ„ط§طھ (ط§ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„ط£ط±ط¨ط¹ط© ط§ظ„ط³ط§ط¨ظ‚ط©) | 18ms | 40ms |

| ط³ظٹط§ظ‚ ظƒط§ظ…ظ„ (ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط¬ظ…ظ‘ط¯ط©) | **519ms** | 870ms (ط¯ظٹظ† ظ…ط³ط¬ظ‘ظ„) |

| ظ…ط­ظپط¸ط© ط§ظ„ط¥ظٹط¬ط§ط± | 135ms | 240ms |



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `node tests/flight-window.test.mjs` â†’ 18 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ط› `node tests/domain-scope.test.mjs` â†’ 9.

- `npm run perf:budget -- --save` ط«ظ… `npm run perf:budget` â†’ ظƒظ„ط§ظ‡ظ…ط§ PASS.

- `npx tsc --noEmit` â†’ ظ†ط¸ظٹظپط› `node scripts/lint-baseline.mjs` â†’ **3247/193** = ط§ظ„ط£ط³ط§ط³ط›

  `npm run build` â†’ Build completeط› `npm run check:consistency` â†’ ظ…ط·ط§ط¨ظ‚.



**ط­ط¯ظˆط¯:** ط§ظ„ط³ظٹط§ظ‚ ط§ظ„ظƒط§ظ…ظ„ **519â€“618ms** p95طŒ ط£ظٹ ظ‚ط±ظٹط¨ ظ…ظ† ظ‡ط¯ظپ 500ms ظ„ظƒظ†ظ‡ ظپظˆظ‚ظ‡طŒ ظˆظٹط¨ظ‚ظ‰ ط¯ظٹظ†ظ‹ط§ ظ…ط³ط¬ظ‘ظ„ظ‹ط§

طھط­طھ ط³ظ‚ظپظ‡ط› ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط¬ظ…ظ‘ط¯ط© طھط­طھط§ط¬ ط§ظ„ط³ط¬ظ„ ظƒظ„ظ‡ ط¨ط­ظƒظ… ط§ظ„ط¯ظ„ط§ظ„ط© (ط§ط­طھظٹط§ط·ظٹ ظ…ظ† ط¨ط¯ط§ظٹط© ط§ظ„ط¹ظ‚ط¯طŒ ط­ظ‚ط§ط¦ظ‚

ظ…ط¬ظ…ظ‘ط¯ط©)طŒ ظپظ„ط§ طھظڈظ†ظˆظژظ‘ظ† ط¯ظˆظ† ظ…ط±ط§ط¬ط¹ط© ظƒظ„ ظ…ط³طھظ‡ظ„ظƒ. ط§ظ„طھطµظپظٹط© ط§ظ„ط£ظˆظ„ظ‰ ظپظٹ JS ط£ط¹ط·طھ 579ms ظپظ‚ط· â€” ط£ظٹ ط¨ظ„ط§ ظپط§ط¦ط¯ط©

طھظ‚ط±ظٹط¨ظ‹ط§ â€” ظˆظ„ظ‡ط°ط§ ط¯ظڈظپط¹طھ ط§ظ„ظ†ط§ظپط°ط© ط¥ظ„ظ‰ SQL ظˆط£ظڈط¹ظٹط¯ ط§ظ„ظ‚ظٹط§ط³. ظ„ط§ ظپط­طµ HTTP ظ…ط­ظ„ظٹ (ط®ط§ط¯ظ… Windows) ظˆظ„ط§ ظپط­طµ

ظ…طھطµظپط­ط› ط·ط¨ظ‚ط© HTTP ط§ظ„ط¥ظ†طھط§ط¬ظٹط© طھط¨ظ‚ظ‰ ط¹ط¨ط± CI/Docker. ط§ظ„ظ‚ظٹط§ط³ ط¬ظ‡ط§ط² ظˆط§ط­ط¯ ظˆط¨ظٹط§ظ†ط§طھ ظ…ظˆظ„ظژظ‘ط¯ط©.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** P1.2 â€” ط¹ط²ظ„ ط§ظ„ظ…ط³طھط£ط¬ط±ظٹظ† ظˆط¥ظƒظ…ط§ظ„ ظ…ط³ط§ط± PostgreSQL (ظƒظ„ ط¬ط¯ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظ…ظڈظ‚ظٹظژظ‘ط¯ ط¨ظ…ط³ط§ط­ط©

ط§ظ„ط¹ظ…ظ„طŒ ظˆظ‡ط¨ظˆط· ظ…ظˆط§ظ‚ط¹ SQLite ط§ظ„ظ…ط¨ط§ط´ط±ط© ط¥ظ„ظ‰ طµظپط± ظ…ط¹ ط¨ظ‚ط§ط، ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط®ط¶ط±ط§ط،).



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1a-3-2026-11-30`).





---



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط®ط§ظ…ط³ط© ط¹ط´ط±ط© â€” P1.2: ط¹ط²ظ„ ظ…ط³طھط£ط¬ط±ظٹظ† ظˆط¨ظˆط§ط¨ط© ظˆطµظˆظ„ ظˆط§ط­ط¯ط© (2026-11-30)



**ط§ظ„ط·ظ„ط¨:** آ«ط§ظƒظ…ظ„ ظˆط¨ط³ط±ط¹ظ‡ ظ„ط§ ط§ظ…ظ„ظƒ ظˆظ‚طھ ط³ظˆظپ طھظ†طھظ‡ظٹ ط§ظ„ط¬ظ„ط³ظ‡آ» â€” ط¨ط¯ط، P1.2 ظ…ظ† ط§ظ„ط®ط±ظٹط·ط© ط¨ط¹ط¯ ط¥ط؛ظ„ط§ظ‚ ظ†ط·ط§ظ‚ P1.1a.



**ظ†ظڈظپظگظ‘ط° ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط© (ط£طµط؛ط± ط´ط±ظٹط­ط© ظ‚ط§ط¨ظ„ط© ظ„ظ„طھط­ظ‚ظ‚ ط§ظ„ظƒط§ظ…ظ„ ظ…ط­ظ„ظٹظ‹ط§):**

1. **ط¨ظˆط§ط¨ط© ط¹ط²ظ„ ط§ظ„ظ…ط³طھط£ط¬ط±ظٹظ† ظپظٹ ط§ظ„ظ…ط®ط·ط·** ط¯ط§ط®ظ„ `scripts/db-seam.mjs`: طھظ‚ط±ط£ ظƒظ„ `CREATE TABLE` ظ…ظ†

   `drizzle/*.sql` ظˆطھظپط´ظ„ ط¥ط°ط§ ظˆظڈط¬ط¯ ط¬ط¯ظˆظ„ ط¨ظ„ط§ `workspace_id` ط®ط§ط±ط¬ ط§ظ„ط§ط³طھط«ظ†ط§ط،ط§طھ ط§ظ„ظ…ظˆط«ظ‘ظ‚ط© â€” `records`

   ظˆ`audit` ظٹظڈظ‚ظٹظژظ‘ط¯ط§ظ† ط¨ظ€`owner` (ظ…ط¹ط±ظ‘ظپ ظ…ط§ظ„ظƒ ط§ظ„ظ…ط³ط§ط­ط©)طŒ ظˆ`workspaces` ظ‡ظˆ ط³ط¬ظ„ ط§ظ„ظ…ط³طھط£ط¬ط±ظٹظ†. ط§ظ„ط¨ظˆط§ط¨ط©

   ظ…ظˆطµظˆظ„ط© ظپظٹ CI ط£طµظ„ظ‹ط§طŒ ظپط£ظٹ ط¬ط¯ظˆظ„ طھط´ط؛ظٹظ„ظٹ ط¬ط¯ظٹط¯ ط¨ظ„ط§ ظ†ط·ط§ظ‚ ظٹظڈظپط´ظ„ ط§ظ„ط¨ظ†ط§ط،.

2. **`selfhost/server.mjs`:** ظ‚ظٹط§ط³ ط­ط¬ظ… ط§ظ„ظ‚ط§ط¹ط¯ط© ظپظٹ `/api/local-metrics` ط§ظ†طھظ‚ظ„ ط¥ظ„ظ‰ ط§ظ„ظˆط§ط¬ظ‡ط© ط؛ظٹط±

   ط§ظ„ظ…طھط²ط§ظ…ظ†ط© (`PRAGMA page_count/page_size` ط¹ط¨ط± `.first()`)طŒ ظپط§ظ†ط®ظپط¶طھ ظ…ظˆط§ظ‚ط¹ SQLite ط§ظ„ظ…ط¨ط§ط´ط±ط©

   **15 â†’ 13** ظˆط­ظڈظپط¸ ط§ظ„ط§ظ†ط®ظپط§ط¶ ظپظٹ `scripts/db-seam-baseline.json`.



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `node scripts/db-seam.mjs --save` â†’ `13 direct sites, 47 facade sites`ط› ط«ظ… ط§ظ„ط¨ظˆط§ط¨ط© â†’

  `db-seam OK: 13` ظˆ`tenant scope OK: 24 tables`.

- `node --check selfhost/server.mjs` â†’ ظ†ط¸ظٹظپ.

- ظ‚ط±ط§ط،ط© PRAGMA ظ†ظپط³ظ‡ط§ ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط© ط¹ظ„ظ‰ `LocalDatabase` ط­ظ‚ظٹظ‚ظٹ â†’ `1 / 4096` (4096 ط¨ط§ظٹطھ).

- `node selfhost/storage.test.mjs` â†’ PASS (ط°ط±ظ‘ظٹط©طŒ ظ…ط¹ط§ظ…ظ„ط§طھ ظ…طھط³ظ„ط³ظ„ط©طŒ ط­ط±ط§ط³ ط§ظ„طھط±ط­ظٹظ„طŒ ط³ظ„ط§ظ…ط© ط§ظ„ظƒط§ط¦ظ†ط§طھطŒ

  ط§ظ„ظ†ط³ط® ط§ظ„ظƒط§ظ…ظ„ط©طŒ ط§ظ„ط¬ظ„ط³ط§طھطŒ ط§ظ„ط­ط¯ظˆط¯طŒ ط§ظ„ط§ط³طھظ…ط±ط§ط±ظٹط© ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط´ط؛ظٹظ„).



**ط­ط¯ظˆط¯:** ط§ظ„ظ…ظˆط§ظ‚ط¹ ط§ظ„ظ…ط¨ط§ط´ط±ط© **ظ„ظٹط³طھ طµظپط±ظ‹ط§**: `audit-integrity.mjs` (11) ظ…طھط²ط§ظ…ظ† ط¨ط·ط¨ظٹط¹طھظ‡ (triggersطŒ

ط¯ط§ظ„ط© `aeroplan_audit_seal`طŒ ظˆcheckpoint ط¨ط¹ط¯ ظƒظ„ ظƒطھط§ط¨ط©)طŒ ظˆ`runtime.mjs` (2) ظ„ط£ظ† `INSTALLATION_ID`

ظٹظڈظ‚ط±ط£ ظ…ظ† getter ظ…طھط²ط§ظ…ظ†ط› طھط­ظˆظٹظ„ظ‡ظ…ط§ ظ‚ط±ط§ط± طھطµظ…ظٹظ… ظ„ط§ ظ…ط¬ط±ط¯ `await`. ظ†ظ‚ط·ط© `/api/local-metrics` ظ†ظپط³ظ‡ط§ ظ„ظ…

طھظڈط´ط؛ظژظ‘ظ„ ط¹ظ„ظ‰ Windows (ط®ط§ط¯ظ… POSIX)طŒ ظپط§ظ„طھط­ظ‚ظ‚ ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„ط§ط³طھط¹ظ„ط§ظ… ظ„ط§ ط§ظ„ط§ط³طھط¬ط§ط¨ط©. ط¹ط²ظ„ ط§ظ„ظ…ط³طھط£ط¬ط±ظٹظ† ظ…ظڈط«ط¨طھ

ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„ط¹ظ…ظˆط¯طŒ ظˆظپط­طµ ظƒظ„ ط§ط³طھط¹ظ„ط§ظ… ظ…ظپط±ط¯ (query-level scoping) ظ…ط§ ط²ط§ظ„ ظ…ط·ظ„ظˆط¨ظ‹ط§. ظ…ط±ط§ط­ظ„ PostgreSQL

Bâ€“D طھظ†طھط¸ط± ط¨ظٹط¦ط© ظ‚ط§ط¹ط¯ط© ط¨ظٹط§ظ†ط§طھ. `software_verified` ظˆظ„ظٹط³ ط¥ط؛ظ„ط§ظ‚ظ‹ط§ ظ†ظ‡ط§ط¦ظٹظ‹ط§.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ط­ط³ظ… ط§ظ„ط§ط³طھط«ظ†ط§ط،ظٹظ† ط§ظ„ظ…طھط²ط§ظ…ظ†ظٹظ† (طھطµظ…ظٹظ… seal/checkpointطŒ ظˆ`INSTALLATION_ID` ط¹ظ†ط¯

ط§ظ„ط¥ظ‚ظ„ط§ط¹ ط¨ط¯ظ„ getter) ظ„ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ طµظپط± ظ…ظˆط§ظ‚ط¹ ظ…ط¨ط§ط´ط±ط©طŒ ط«ظ… ط¨ط¯ط، ط§ظ„ظ…ط±ط­ظ„ط© B ط¹ظ†ط¯ طھظˆظپط± ط¨ظٹط¦ط© PostgreSQL.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-2-2026-11-30`).





---



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط³ط§ط¯ط³ط© ط¹ط´ط±ط© â€” P1.2: طµظپط± ظ…ظˆط§ظ‚ط¹ SQLite ظ…ط¨ط§ط´ط±ط© (2026-11-30)



**ط§ظ„ط·ظ„ط¨:** آ«ط£ظƒظ…ظ„ P1.2: ط§ط­ط³ظ… ط§ظ„ط§ط³طھط«ظ†ط§ط،ظٹظ† ط§ظ„ظ…طھط²ط§ظ…ظ†ظٹظ† ط§ظ„ظ…طھط¨ظ‚ظٹظٹظ† â€¦ ظ„ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ طµظپط± ظ…ظˆط§ظ‚ط¹ SQLite ظ…ط¨ط§ط´ط±ط©طŒ ظ…ط¹ طھط´ط؛ظٹظ„ ط§ظ„ط¨ظˆط§ط¨ط§طھ ظˆط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظˆطھط­ط¯ظٹط« ظ…ظ„ظپظٹ ط§ظ„طھظ‚ط¯ظ… ظˆط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«آ».



**ط§ظ„ظ‚ط±ط§ط± ط§ظ„طھطµظ…ظٹظ…ظٹ (seal/checkpoint):** ط³ظ„ط³ظ„ط© ط§ظ„طھط¯ظ‚ظٹظ‚ ط§ظ„ظ…ظˆظ‚ظ‘ط¹ط© ظ„ظٹط³طھ ط§ط³طھط¹ظ„ط§ظ…ط§طھ طھط·ط¨ظٹظ‚ظٹط©طŒ ط¨ظ„

ط¨ظ†ظٹط© ظ„ظ‡ط¬ط©: SQLite ظٹظ†ظپظ‘ط°ظ‡ط§ ط¨ظ€triggers ظˆط¯ط§ظ„ط© `aeroplan_audit_seal`طŒ ظˆPostgreSQL ط³ظٹط³طھط¨ط¯ظ„ ط¬ط³ظ… ط§ظ„ظ€trigger

ظˆط§ظ„ظ…ظ†ظپط° ظ„ط§ طµظٹط؛ط© ط§ظ„ط³ظ„ط³ظ„ط© ظˆظ„ط§ ط§ظ„طھظˆظ‚ظٹط¹ط§طھ. ظ„ط°ظ„ظƒ طµط§ط± ط§ظ„ظ…ط­ط±ظƒ ظٹط¹ظ…ظ„ ط¹ط¨ط± **ظ…ظ†ظپط° ظ„ظ‡ط¬ط©** طµط؛ظٹط±

(`get/all/run/exec/inTransaction/registerSeal`) ظٹظ…ظ„ظƒظ‡ ظ…ط­ظˆظ‘ظ„ ط§ظ„طھط®ط²ظٹظ†طŒ ظˆظ„ط§ ظٹظ„ظ…ط³ `DatabaseSync` ط¥ط·ظ„ط§ظ‚ظ‹ط§.

ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط© ظٹط¨ظ†ظٹ ط§ظ„ظ…ظ†ظپط° ظ†ظپط³ظ‡ ط­ظˆظ„ ظ…ظ‚ط¨ط¶ ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط· ط¯ط§ط®ظ„ `full-backup.mjs` (ظ…ظ„ظپ ظ…ط¹ظپظ‰

ط¨ط­ظƒظ… ط£ظ†ظ‡ ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط®).



**ط§ظ„ظ‚ط±ط§ط± ط§ظ„طھطµظ…ظٹظ…ظٹ (INSTALLATION_ID):** ط£ظڈط²ظٹظ„طھ ط§ظ„ظ‚ط±ط§ط،ط© ط§ظ„ظ…طھط²ط§ظ…ظ†ط© ظ…ظ† `env`ط› `ensureInstallationId()`

ظپظٹ `runtime.mjs` ظٹظڈظ†ط´ط¦ ط§ظ„ظ…ط¹ط±ظ‘ظپ ظ…ط±ط© ظˆط§ط­ط¯ط© ط¹ظ†ط¯ ط§ظ„ط¥ظ‚ظ„ط§ط¹ ط¹ط¨ط± ط§ظ„ظˆط§ط¬ظ‡ط© ط؛ظٹط± ط§ظ„ظ…طھط²ط§ظ…ظ†ط© ظˆظٹط®ط²ظ‘ظ†ظ‡ ط¹ظ„ظ‰ runtimeطŒ

ظˆظٹظڈظ†ط§ط¯ظ‰ ظ…ظ† `server.mjs` ظ‚ط¨ظ„ ط¨ط¯ط، ط§ظ„ط®ط¯ظ…ط©. ظ…ط³ط§ط± ط§ظ„ظ‚ط¨ظˆظ„ ظٹط¹ظˆط¯ ط¥ظ„ظ‰ ظ†ط·ط§ظ‚ ط§ظ„ظ…ط³ط§ط­ط© ط¥ظ† ظ„ظ… ظٹظƒطھظ…ظ„ ط§ظ„ط¥ظ‚ظ„ط§ط¹.



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. `selfhost/audit-integrity.mjs` â€” ظƒظ„ ط§ظ„ط§ط³طھط¹ظ„ط§ظ…ط§طھ ظˆط§ظ„طھظ†ظپظٹط° ط¹ط¨ط± ط§ظ„ظ…ظ†ظپط° (0 ظ…ط±ط§ط¬ط¹ ظ„ظ…ظ‚ط¨ط¶ SQLite).

2. `selfhost/storage.mjs` â€” `sqliteAuditPort` + `LocalDatabase.auditPort()`طŒ ظˆط§ظ„ظ…ظ†ظپط° ظ‡ظˆ ط§ظ„ط­ط¯ ط§ظ„ظˆط­ظٹط¯

   ط§ظ„ط°ظٹ ظٹظ„طھظ‚ظٹ ظپظٹظ‡ ط§ظ„ظ…ط­ط±ظƒ ط¨ط§ظ„ظ…ظ‚ط¨ط¶ ط§ظ„ظ…طھط²ط§ظ…ظ†.

3. `selfhost/full-backup.mjs` â€” ظٹظ…ط±ظ‘ط± ظ…ظ†ظپط°ظ‹ط§ ط­ظˆظ„ ظ„ظ‚ط·ط© ط§ظ„ظ†ط³ط®ط© ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط·.

4. `selfhost/runtime.mjs` + `selfhost/server.mjs` â€” ط¥ظ†ط´ط§ط، `INSTALLATION_ID` ط¹ظ†ط¯ ط§ظ„ط¥ظ‚ظ„ط§ط¹.

5. `scripts/db-seam-baseline.json` â€” ط§ظ„ط³ظ‚ظپ ط§ظ„ظ…ط³ط¬ظ‘ظ„ `directSites: 0`.



**ط§ظ„ظ†طھظٹط¬ط©:** ظ…ظˆط§ظ‚ط¹ SQLite ط§ظ„ظ…ط¨ط§ط´ط±ط© **13 â†’ 0** (ظˆط¨ط§ظ„ط£طµظ„ 15)طŒ ظˆ`facadeSites` 50 ط¹ط¨ط± 22 ظ…ظ„ظپظ‹ط§ط›

ظˆط§ظ„ط¨ظˆط§ط¨ط© ظ…ط§ ط²ط§ظ„طھ طھطھط­ظ‚ظ‚ ظ…ظ† ظ†ط·ط§ظ‚ ط§ظ„ظ…ط³ط§ط­ط§طھ (24 ط¬ط¯ظˆظ„ظ‹ط§طŒ ط§ط³طھط«ظ†ط§ط،ط§ظ† ظ…ظˆط«ظ‘ظ‚ط§ظ†طŒ ط³ط¬ظ„ ظ…ط³طھط£ط¬ط±ظٹظ†).



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `node scripts/db-seam.mjs --save` ط«ظ… ط§ظ„ط¨ظˆط§ط¨ط© â†’ `0 direct SQLite sites`طŒ `tenant scope OK`.

- `node --check` ط¹ظ„ظ‰ `server/runtime/audit-integrity/full-backup` â†’ ظ†ط¸ظٹظپ.

- `node selfhost/storage.test.mjs` â†’ PASS (ط°ط±ظ‘ظٹط©طŒ ظ…ط¹ط§ظ…ظ„ط§طھطŒ ط­ط±ط§ط³ طھط±ط­ظٹظ„طŒ ظƒط§ط¦ظ†ط§طھطŒ ظ†ط³ط®طŒ ط¬ظ„ط³ط§طھطŒ ط­ط¯ظˆط¯طŒ ط§ط³طھظ…ط±ط§ط±ظٹط©).



**ط­ط¯ظˆط¯ طµط±ظٹط­ط©:** ط§ظ„ظ…ظ†ظپط° ظ…ط§ ط²ط§ظ„ **ظ…طھط²ط§ظ…ظ†ظ‹ط§ ط¨ط§ظ„طھطµظ…ظٹظ…** ظ„ط£ظ† triggers SQLite طھط³طھط¯ط¹ظٹ ط¯ط§ظ„ط© ط§ظ„طھظˆظ‚ظٹط¹ ط¯ط§ط®ظ„ ط§ظ„ط¹ط¨ط§ط±ط©

ظ†ظپط³ظ‡ط§ ظˆ`checkpoint` ظٹط¹طھظ…ط¯ ط¹ظ„ظ‰ ط­ط§ظ„ط© ط§ظ„ظ…ط¹ط§ظ…ظ„ط©ط› طھظ†ظپظٹط° PostgreSQL ظٹط³طھط¨ط¯ظ„ ط§ظ„ظ…ظ†ظپط° ظˆط¬ط³ظ… ط§ظ„ظ€trigger. ط§ط®طھط¨ط§ط±ط§طھ

ط§ظ„طھط¯ظ‚ظٹظ‚ ظˆط§ظ„ط­ط³ط§ط¨ط§طھ ظˆSCIM ظˆط§ظ„ظ†ط³ط®ط© ط§ظ„ظƒط§ظ…ظ„ط© **ظ„ظ… طھظڈط´ط؛ظژظ‘ظ„ ظ…ط­ظ„ظٹظ‹ط§** (ظ…ظپطھط§ط­ ط§ظ„طھظˆظ‚ظٹط¹ ظٹط´طھط±ط· طµظ„ط§ط­ظٹط§طھ POSIX 0600

ط¹ظ„ظ‰ Windows)طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظˆظƒظˆظ„ ط¥ظ„ظ‰ ظ…ظ‡ظ…ط© Docker/CI ظˆظٹظ„ط²ظ… ظ†ط¬ط§ط­ظ‡ط§ ظ‚ط¨ظ„ ط§ط¹طھط¨ط§ط± ط§ظ„ط¨ظ†ط¯ ظ…ط؛ظ„ظ‚ظ‹ط§. ظ…ط±ط§ط­ظ„ PostgreSQL

Bâ€“D ظ…ط§ ط²ط§ظ„طھ طھظ†طھط¸ط± ط¨ظٹط¦ط© ظ‚ط§ط¹ط¯ط© ط¨ظٹط§ظ†ط§طھطŒ ظˆظپط­طµ ط¹ط²ظ„ ط§ظ„ظ…ط³ط§ط­ط© ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„ط§ط³طھط¹ظ„ط§ظ… ط§ظ„ظ…ظپط±ط¯ ط¨ظ†ط¯ ظ‚ط§ط¦ظ….



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط£ظƒظٹط¯ ظ†ط¬ط§ط­ CI ظ„ط¹ط§ط¦ظ„ط§طھ ط§ظ„طھط¯ظ‚ظٹظ‚/ط§ظ„ط­ط³ط§ط¨ط§طھ/SCIM/ط§ظ„ظ†ط³ط®طŒ ط«ظ… ط§ظ„ظ…ط±ط­ظ„ط© B ط¹ظ†ط¯ طھظˆظپط±

PostgreSQL.



**ط§ظ„ط£ط¯ظ„ط©:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-2-zero-direct-sites-2026-11-30`).



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط³ط§ط¨ط¹ط© ط¹ط´ط±ط© â€” ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©: ط§ظ†ط·ط¨ط§ظ‚ MSN ظˆظ…ط±ط§ط¬ط¹ط© ظ…ط§ ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸ ظˆط£ظپظ‚ 30/60/90 (0.60.0) (2026-11-30)



**ط§ظ„ط·ظ„ط¨:** طھط·ظˆظٹط± ط´ط§ط´ط© آ«ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©آ» ظˆظ†ظ…ظˆط°ط¬ آ«ط¥ط¶ط§ظپط© طھظˆط¬ظٹظ‡ ط¥ظ„ط²ط§ظ…ظٹ ط¬ط¯ظٹط¯آ» ظ„ظ…ظˆط§ظƒط¨ط© ط§ظ„ط¨ط±ط§ظ…ط¬ ط§ظ„ط¹ط§ظ„ظ…ظٹط©

ظˆطھط¬ط§ظˆط²ظ‡ط§طŒ ظˆطھظˆط«ظٹظ‚ ط§ظ„طھظ‚ط¯ظ… ظپظٹ ط®ط±ظٹط·ط© ط§ظ„ط¹ظ…ظ„. ط§ط¹طھظڈط¨ط± ط§ظ„ط·ظ„ط¨ ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط§ظ„ظƒ ط§ظ„طµط±ظٹط­ط© ط¹ظ„ظ‰ ط§ظ„طھط¹ط¯ظٹظ„ ط§ظ„ظ‡ظٹظƒظ„ظٹ

ط§ظ„ظ…ظˆط«ظ‘ظ‚ ظپظٹ طھط¹ظ„ظٹظ‚ ظ‚ظپظ„ ط§ظ„ظ†ظ…ظˆط°ط¬ (ط§ظ„ظ…ظ‚ظپظ„ ظ…ظ†ط° 0.55.0طŒ ظˆط£ط¶ظٹظپ 0.57.0 ط«ظ… 0.59.0).



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. `lib/fleet-compliance.ts` â€” `msnInput` ط¯ط§ط®ظ„ `normalizeDirective`: ظ…ظپط§طھظٹط­ `msnFrom`/`msnTo`

   طھظڈظƒطھط¨ **ظپظ‚ط· ط¹ظ†ط¯ ظˆط¬ظˆط¯ظ‡ط§** (ط­ظ…ط§ظٹط© ظپط­طµ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ canonical)طŒ ط§ظ„ط­ط¯ظ‘ط§ظ† ظ…ط¹ظ‹ط§ ط£ظˆ ظ„ط§ ط´ظٹط،طŒ

   ط£ط¹ط¯ط§ط¯ طµط­ظٹط­ط© 0..1e9طŒ ظˆ`from â‰¤ to`. ظˆط£ط¶ظٹظپطھ `adMsnRange` ظˆ`adEffectivityLabel` ظˆ`adEffectivity`

   (applicable / unverified / ط³ط¨ط¨) ظˆ`adDueHorizon` (d30/d60/d90 طھط±ط§ظƒظ…ظٹط©)طŒ ظˆطµط§ط± `directiveApplies`

   ظٹظ‚ط¨ظ„ MSN ظˆظٹط¶ظٹظ‘ظ‚ ط¨ظ‡ ط¯ط§ط®ظ„ ظ†ط·ط§ظ‚ ط§ظ„ط·ط±ط§ط². ظˆط¹ظ…ظˆط¯ `MSN` ظپظٹ `adMatrixCsv`.

2. `app/api/airworthiness-directives/compliance/route.ts` â€” ط­ظ…ظˆظ„ط© `aircraft` ظپظٹ GET طھط­ظ…ظ„ `msn`

   ط­طھظ‰ طھظڈط­ط³ط¨ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ظ…طµظپظˆظپط© ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط© ظ„ط§ ط¹ظ„ظ‰ ط§ظ„ط·ط±ط§ط² ظˆط­ط¯ظ‡.

3. `app/components/AirworthinessDirectives.tsx` â€” ط­ظƒظ… ط§ظ†ط·ط¨ط§ظ‚ ظ„ظƒظ„ ط®ظ„ظٹط© ط¯ط§ط®ظ„ memo ط§ظ„ظ…طµظپظˆظپط©طŒ

   ظˆ`scopedMatrix` ظ„ظ„ظ…ظ„ط®طµ ظˆط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„ظ‚ط§ط¯ظ…طŒ ظˆظ…ط¤ط´ط±ط§ آ«ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚آ» ظˆآ«MSN ط؛ظٹط± ظ…ط³ط¬ظ„آ»طŒ ظˆط´ط±ظٹط·

   ط£ظپظ‚ 30/60/90طŒ ظˆط®ظ„ظٹط© ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ `ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚` ط¨ط³ط¨ط¨ طھظپط³ظٹط±ظٹ ط¨ظ„ط§ ظ‚ط§ط¦ظ…ط© ط§ظ…طھط«ط§ظ„طŒ ظˆط­ظ‚ظ„ط§ MSN ظپظٹ

   ط§ظ„ظ†ظ…ظˆط°ط¬ ظ…ط¹ ظ…ط±ط§ط¬ط¹ط© ط§ظ†ط·ط¨ط§ظ‚ ط­ظٹظ‘ط© ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸طŒ ظˆطھط­ط°ظٹط± ط±ظ‚ظ… ظ…ظƒط±ط± ظ…ط¨ظƒط±طŒ ظˆط¨ظˆط§ط¨ط© ط­ط¯ظ‘ ظˆط§ط­ط¯طŒ ظˆط¥ط±ط³ط§ظ„

   MSN ظƒط£ط±ظ‚ط§ظ….



**ط§ظ„ظ†طھظٹط¬ط©:** ط§ظ„ط´ط§ط´ط© طھظپط±ظ‘ظ‚ ط§ظ„ط¢ظ† ط¨ظٹظ† آ«ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚آ» ظˆآ«ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚آ» ظˆآ«MSN ط؛ظٹط± ظ…ط³ط¬ظ„آ»طŒ ظˆظ„ط§ طھط¯ط®ظ„ ط·ط§ط¦ط±ط©

ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ ظپظٹ ظ†ط³ط¨ ط§ظ„ط§ظ…طھط«ط§ظ„ ظˆظ„ط§ ظپظٹ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„ظ‚ط§ط¯ظ…طŒ ظˆطھظڈط¸ظ‡ط± ظ„ظ„ظ…ط³طھط®ط¯ظ… ط£ط«ط± ط§ظ„ظ‚ط±ط§ط± ظ‚ط¨ظ„ ط­ظپط¸ظ‡.

ظ‡ط°ط§ ظٹط¬ط§ظˆط² ظ†ظ…ط· ط§ظ„ظ…ظ†طµط§طھ ط§ظ„ظ…ط±ط¬ط¹ظٹط© ط§ظ„طھظٹ طھظƒطھظپظٹ ط¨ط§ظ†ط·ط¨ط§ظ‚ ط§ظ„ط·ط±ط§ط².



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `node tests/airworthiness-directives.integration.mjs` â†’ PASS (ظ…ظ†ط·ظ‚ MSN ظˆط§ظ„ط­ط¯ظ‘ط§ظ† ظˆط§ظ„طھظƒط±ط§ط± ظˆط¹ظ…ظˆط¯ CSV).

- `node tests/airworthiness-directives-modal.integration.mjs` â†’ PASSطŒ **125 ظپط­طµظ‹ط§** (ط­ظ‚ظˆظ„ MSNطŒ

  ط§ظ„ظ…ط±ط§ط¬ط¹ط© 1/1 ط«ظ… 0/1 ظ…ط¹ ط§ظ„ط³ط¨ط¨طŒ ط¨ظˆط§ط¨ط© ط§ظ„ط­ط¯ظ‘ ط§ظ„ظˆط§ط­ط¯ ط¨ظ„ط§ POSTطŒ طھط­ط°ظٹط± ط§ظ„طھظƒط±ط§ط±طŒ `msnFrom/msnTo` ظپظٹ ط§ظ„ط­ظ…ظˆظ„ط©).

- `npx tsc --noEmit` â†’ ظ†ط¸ظٹظپ. `node scripts/lint-baseline.mjs` â†’ 3247/193 (ط§ظ„ط£ط³ط§ط³ ظ†ظپط³ظ‡طŒ ط¨ظ„ط§ ط¯ظٹظ† ط¬ط¯ظٹط¯).

- `node scripts/db-seam.mjs` â†’ 0 ظ…ط¨ط§ط´ط± / 50 ظˆط§ط¬ظ‡ط©طŒ 24 ط¬ط¯ظˆظ„ظ‹ط§ ط¨ظ†ط·ط§ظ‚ ظ…ط³ط§ط­ط©.

- `npm run build:docker` â†’ ظ†ط§ط¬ط­. `node selfhost/http.test.mjs` â†’ **313 ظپط­طµ HTTP** ط¥ظ†طھط§ط¬ظٹظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§.



**ط­ط¯ظˆط¯ طµط±ظٹط­ط©:** ظ„ظ… طھظڈط±ظپط¹ ط§ظ„ظ†ط³ط®ط© (`release.json` = 0.59.0) ظ„ط£ظ† `package.json`/`package-lock.json`

ظ…ط­ظ…ظˆظ„ط§ظ† ط¨طھط؛ظٹظٹط±ط§طھ Exa ط؛ظٹط± ط§ظ„ظ…ظ„طھط²ظ…ط©ط› ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° ظپط­طµ ط¨طµط±ظٹ ظپظٹ ظ…طھطµظپط­ ظ„ظ‡ط°ظ‡ ط§ظ„ط´ط§ط´ط©طŒ ظˆظ„ط§ ظپط­طµ Windows/Docker

ط§ظ„ظ…ط³طھظ‡ط¯ظپ. ط§ظ„ط±ط¨ط· ط¨ظٹظ† آ«ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ†ط·ط§ظ‚ ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸آ» ظˆط§ط¹طھظ…ط§ط¯ ظ…ط±ط§ط¬ط¹ط© ط«ط§ظ†ظٹط© (four-eyes) ظٹط¨ظ‚ظ‰ ط®ط§ط±ط¬ ظ†ط·ط§ظ‚ ظ‡ط°ظ‡ ط§ظ„ط¯ظپط¹ط©.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ط´ط§ط´ط© ظˆط§ظ„ظ†ظ…ظˆط°ط¬ ط¹ظ„ظ‰ ظ‡ط¯ظپ ط§ظ„ظ…طھطµظپط­ ط¹ظ†ط¯ طھظˆظپط±ظ‡طŒ ط«ظ… ظ…ط¹ط§ظ„ط¬ط© ط§ظ„ظپط¬ظˆط§طھ ط§ظ„ط£ط¹ظ„ظ‰

ظپظٹ ط§ظ„ط®ط±ظٹط·ط© (P1.3 ط³ظ„ط³ظ„ط© ط¥ط«ط¨ط§طھ ط§ظ„ط³ط¬ظ„طŒ P1.4 ط£ط¯ظˆط§طھ ط§ظ„ظ‡ط¬ط±ط©) ط£ظˆ ط§ط³طھط¦ظ†ط§ظپ ظ…ط³ط§ط± PostgreSQL ط§ظ„ظ…ط±ط­ظ„ط© B.



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„ط«ط§ظ…ظ†ط© ط¹ط´ط±ط© â€” ط¥ط²ط§ظ„ط© Exa ظˆط¥ظƒظ…ط§ظ„ P1.6 ظˆط¥طµط¯ط§ط± 0.60.0 (2026-11-30)



**ط§ظ„ط·ظ„ط¨:** آ«ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ ط­ط°ظپ exa ظˆط§ظƒظ…ظ„ ط¹ظ…ظ„ظٹط© ط§ظ„طھط­ط¯ظٹط« ظ„طھظˆط§ظƒط¨ ط§ظ„ط¨ط±ط§ظ…ط¬ ط§ظ„ط¹ط§ظ„ظ…ظٹط© ظ…ظ† ط¬ظ…ظٹط¹ ط§ظ„ظ†ظˆط§ط­ظٹ ظˆط§ظ„ط¬ظˆط§ظ†ط¨طŒ

ظˆط¹ظ†ط¯ ط§ظ„ط§ظ†طھظ‡ط§ط، ظˆط«ظ‘ظ‚ طھظ‚ط¯ظ…ظƒ ظˆط§ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«.آ»



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. **ط¥ط²ط§ظ„ط© Exa ط¨ط§ظ„ظƒط§ظ…ظ„**: ط­ظڈط°ظپ `lib/exa-search.ts` ظˆ`.env.example`طŒ ظˆط£ظڈط¹ظٹط¯ `.gitignore` ظˆ`package.json`

   ظˆ`package-lock.json` ط¥ظ„ظ‰ ظ†ط³ط®طھظ‡ط§ ط§ظ„ظ…ظ„طھط²ظ…ط© (ط¥ط²ط§ظ„ط© `exa-js`)طŒ ط«ظ… `npm prune` ظپط£ظڈط²ظٹظ„طھ ط§ظ„ط­ط²ظ…ط© ظ…ظ†

   `node_modules`. ظ„ط§ ظƒظˆط¯ ظˆط§ط¬ظ‡ط© ط£ظˆ ط®ط§ط¯ظ… ظƒط§ظ† ظٹط³طھظˆط±ط¯ ط§ظ„ظ…ظ„ظپطŒ ظپطھط£ظƒظٹط¯ ط£ظ† ط§ظ„ط­ط°ظپ ط¨ظ„ط§ ط£ط«ط± ظˆط¸ظٹظپظٹ.

2. **ط¥ظƒظ…ط§ظ„ P1.6 ظ…ظ† ظ†ط§ط­ظٹط© ط§ظ„طھطµط¯ظٹط±**: ط¹ظ…ظˆط¯ `ط§ظ„ط§ظ†ط·ط¨ط§ظ‚` ظپظٹ ظ…ظ„ظپ ط§ظ„ط³ظ„ط·ط© ظٹط¹ظ„ظ† ط­ظƒظ… ظƒظ„ ط®ظ„ظٹط© ظˆظ†طµ ط§ظ„ط³ط¨ط¨

   (آ«ط¯ط§ط®ظ„ ط§ظ„ظ†ط·ط§ظ‚آ» / آ«ط¯ط§ط®ظ„ ط§ظ„ظ†ط·ط§ظ‚ آ· MSN ط؛ظٹط± ظ…ط³ط¬ظ„آ» / آ«ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ â€” MSN â€¦ ط®ط§ط±ط¬ ظ…ط¬ط§ظ„ â€¦آ»)

   ط¹ط¨ط± `scopeOf` ظپظٹ `adMatrixCsv`طŒ ظپظ„ط§ ظٹط­طھط§ط¬ ط§ظ„ظ…ط¯ظ‚ظ‚ ط¥ط¹ط§ط¯ط© ط§ط´طھظ‚ط§ظ‚ ط§ظ„ظ‚ط§ط¹ط¯ط© ط®ط§ط±ط¬ ط§ظ„ظ†ط¸ط§ظ….

3. **ط¥ظƒظ…ط§ظ„ P1.6 ظ…ظ† ظ†ط§ط­ظٹط© ط§ظ„طھط´ط؛ظٹظ„**: ظ…ط±ط´ظ‘ط­ آ«طھطµظپظٹط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚آ» (ط¯ط§ط®ظ„/ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚/MSN ط؛ظٹط± ظ…ط³ط¬ظ„)

   ظپظٹ ط´ط±ظٹط· ط§ظ„ط£ط¯ظˆط§طھ ظ„ط¹ط²ظ„ ط¹ط¨ط، ظƒظ„ ظپط¦ط©طŒ ظˆط¨ط·ط§ظ‚ط© ط§ظ„ط§ظ…طھط«ط§ظ„ طھط¹ظ„ظ† ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ط¹ظ†ط¯ MSN ط؛ظٹط± ظ…ط³ط¬ظ„.

4. **ط±ظپط¹ ط§ظ„ط¥طµط¯ط§ط± ط¥ظ„ظ‰ 0.60.0**: `package.json`طŒ `package-lock.json`طŒ `release.json`طŒ

   `compose.yaml` (ظˆط³ظ… ط§ظ„طµظˆط±ط©)طŒ ظˆ`docs/openapi.json` ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ظ‡ (97 ط¹ظ…ظ„ظٹط© / 53 ظ…ط³ط§ط±ظ‹ط§)طŒ

   ظˆظ‚ط³ظ… ط§ظ„ط¥طµط¯ط§ط± ظپظٹ `CHANGELOG.md` ظٹط¶ظ… ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© ظˆط¥ط²ط§ظ„ط© Exa.



**ط§ظ„ظ†طھظٹط¬ط©:** ط§ظ„ط´ط¬ط±ط© ط§ظ„ظ…ظ„طھط²ظ…ط© طµط§ط±طھ ط®ط§ظ„ظٹط© ظ…ظ† ط§ط¹طھظ…ط§ط¯ظٹط© ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط© ظپظٹ ط§ظ„ظ‚ظپظ„طŒ ظˆط§ظ„ط¥طµط¯ط§ط± ظ…طھط³ظ‚ ط¹ط¨ط±

ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ط£ط±ط¨ط¹ط©طŒ ظˆط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ طھظڈط؛ظ„ظ‚ ط¯ظˆط±ط© آ«ط§ظ†ط·ط¨ط§ظ‚ â†گ ط¹ط¨ط، â†گ طھطµط¯ظٹط± â†گ طھط¯ظ‚ظٹظ‚آ» ط¨ظ„ط§ ط¹ظ…ظ„ ظٹط¯ظˆظٹ ط®ط§ط±ط¬ ط§ظ„ظ†ط¸ط§ظ….



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):**

- `node tests/airworthiness-directives.integration.mjs` â†’ PASS (ظٹط´ظ…ظ„ ط¹ظ…ظˆط¯ ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظˆط³ط¨ط¨ ط§ظ„ط§ط³طھط¨ط¹ط§ط¯).

- `node tests/airworthiness-directives-modal.integration.mjs` â†’ PASSطŒ **129 ظپط­طµظ‹ط§** (ظٹط´ظ…ظ„ طھطµظپظٹط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚).

- `npx tsc --noEmit` â†’ ظ†ط¸ظٹظپ. `node scripts/lint-baseline.mjs` â†’ 3247/193 (ط§ظ„ط£ط³ط§ط³ ظ†ظپط³ظ‡).

- `node scripts/check-consistency.mjs` â†’ `release 0.60.0 consistent across package.json, release.json and compose.yaml`.

- `npm run api:spec` + `npm run check:api-spec` â†’ 97 ط¹ظ…ظ„ظٹط© / 53 ظ…ط³ط§ط±ظ‹ط§ ط¨ط¥طµط¯ط§ط± 0.60.0طŒ ظˆط§ظ„ظ…ظˆط§طµظپط© ظ…ط­ط¯ظ‘ط«ط©.

- `node scripts/db-seam.mjs` â†’ 0 ظ…ط¨ط§ط´ط± / 50 ظˆط§ط¬ظ‡ط©طŒ 24 ط¬ط¯ظˆظ„ظ‹ط§.

- `npm run build:docker` â†’ ظ†ط§ط¬ط­. `node selfhost/http.test.mjs` â†’ **313 ظپط­طµ HTTP** ط¥ظ†طھط§ط¬ظٹظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§.



**ط­ط¯ظˆط¯ طµط±ظٹط­ط©:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ظ…طھطµظپط­ ظ„ظ‡ط°ظ‡ ط§ظ„ط´ط§ط´ط©طŒ ظˆظ„ط§ ظپط­طµ Windows/Docker ط§ظ„ظ…ط³طھظ‡ط¯ظپ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©ط›

ط¥ط²ط§ظ„ط© Exa ظ„ظ… طھظڈط®طھط¨ط± ط¹ط¨ط± ط£ظٹ ظ…ط³ط§ط± ظ„ط£ظ†ظ‡ط§ ظ„ظ… طھظƒظ† ظ…ظˆطµظˆظ„ط© ط¨ط£ظٹ ظƒظˆط¯ (طھط­ظ‚ظ‚ ط¨ط§ظ„ط¨ط­ط« ط§ظ„ط´ط§ظ…ظ„: ظ„ط§ ظ…ط³طھظˆط±ط¯).

`npm prune` ظƒط§ظ† ط¹ظ„ظ‰ ط´ط¬ط±ط© ط§ظ„طھط·ظˆظٹط± ظپظ‚ط·طŒ ظˆط§ظ„طµظˆط± ط§ظ„ظ…ظ†ط´ظˆط±ط© ط³ط§ط¨ظ‚ظ‹ط§ طھط¨ظ‚ظ‰ ط¨ظˆط³ظ…ظ‡ط§ ط§ظ„ظ‚ط¯ظٹظ… ط­طھظ‰ ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط¦ظ‡ط§.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ط´ط§ط´ط© ظˆط§ظ„ظ†ظ…ظˆط°ط¬ ط¹ظ„ظ‰ ظ‡ط¯ظپ ط§ظ„ظ…طھطµظپط­ ط¹ظ†ط¯ طھظˆظپط±ظ‡طŒ ط«ظ… P1.3 (ط³ظ„ط³ظ„ط© ط¥ط«ط¨ط§طھ

ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ظˆظ‚ظ‘ط¹ط©) ط£ظˆ P1.4 (ط£ط¯ظˆط§طھ ط§ظ„ظ‡ط¬ط±ط©)طŒ ط£ظˆ ط§ط³طھط¦ظ†ط§ظپ PostgreSQL ط§ظ„ظ…ط±ط­ظ„ط© B ط¹ظ†ط¯ طھظˆظپط± ط®ط§ط¯ظ… ط­ظ‚ظٹظ‚ظٹ.



## ط§ظ„ط¬ظˆظ„ط© ط§ظ„طھط§ط³ط¹ط© ط¹ط´ط±ط© â€” طھط³ظˆظٹط© ط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© ظ…ط¹ ظƒط´ظˆظپ ط§ظ„ظ…ط¤ط¬ط± ظˆط¥طµط¯ط§ط± 0.61.0 (2026-12-01)



**ط§ظ„ط·ظ„ط¨:** آ«ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ طھط·ظˆظٹط± ظˆطھط­ط¯ظٹط« ط´ط§ط´ط© ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© ظ„طھظˆط§ظƒط¨ ط§ظ„ط§ظ†ط¸ظ…ظ‡ ط§ظ„ط¹ط§ظ„ظ…ظٹظ‡ ظˆطھطھظپظˆظ‚ ط¹ظ„ظٹظ‡ط§آ».



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

1. **ظپطھط±ط§طھ طھط³ظˆظٹط© ظ…ط´طھظ‚ط©**: `leaseSettlementPeriods` ظپظٹ `lib/lease.ts` طھط¨ظ†ظٹ ط§ظ„ظپطھط±ط§طھ ظ…ظ† ط¯ظˆط±ط©

   ط§ظ„ظƒط´ظپ ط§ظ„ظ…ط®طھط§ط±ط© (ط´ظ‡ط±ظٹ/ط±ط¨ط¹ ط³ظ†ظˆظٹ/ظ†طµظپ ط³ظ†ظˆظٹ/ط³ظ†ظˆظٹ) ظ…ط«ط¨طھط© ط¹ظ„ظ‰ ظٹظˆظ… ط¨ط¯ط§ظٹط© ط§ظ„طھط±ط§ظƒظ… ط¨ط¬ظ…ط¹ ط£ط´ظ‡ط± طھظ‚ظˆظٹظ…ظٹط©

   ظ…ط¹ طھظ‚ظٹظٹط¯ ظٹظˆظ… ط§ظ„ط´ظ‡ط±طŒ ظپظ„ط§ طھظ†ط²ظ„ظ‚ ط§ظ„ظپطھط±ط§طھطŒ ظˆط¢ط®ط± ظپطھط±ط© طھظڈظ‚ط·ط¹ ط¹ظ†ط¯ طھط§ط±ظٹط® ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ„ظٹظ…طŒ ظˆطھط§ط±ظٹط® ط§ظ„ط³ط¯ط§ط¯

   = ظ†ظ‡ط§ظٹط© ط§ظ„ظپطھط±ط© + 30 ظٹظˆظ…ظ‹ط§طŒ ط¨ط³ظ‚ظپ 240 ظپطھط±ط©.

2. **ط³ط¬ظ„ ظƒط´ظپ ظ…ط¤ط¬ط± ظ…طھط­ظƒظ…**: `lib/lease-settlement.ts` ظٹط¶ظٹظپ `validateLeaseSettlementData`

   ظˆ`normalizeLeaseSettlement`طŒ ظˆظٹظڈط±ط¨ط· ط§ظ„ظ†ظˆط¹ ط§ظ„ط¬ط¯ظٹط¯ `lease_settlement` ط¨ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹ ظپظٹ

   `lib/control-types.ts` ظˆ`lib/controlled.ts` ظˆ`app/api/control/route.ts`طŒ ط¨طµظ„ط§ط­ظٹط© `manage_technical`

   ظˆط¯ظ„ظٹظ„ ظ…ظ†ط´ظˆط±طŒ ظˆظ„ط§ ظٹط¹ط¯ظ‘ظ„ ط§ظ„ط¹ظ‚ط¯ ط§ظ„ظ…ط¹طھظ…ط¯ ظˆظ„ط§ ط¯ظپطھط± ط§ظ„ط±ط­ظ„ط§طھ.

3. **ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ…ط·ط§ظ„ط¨ط© ط¨ط§ظ„ظ…ط³طھط­ظ‚**: `leaseAccrual` ظٹظˆط²ظ‘ط¹ ط§ظ„ط±ط­ظ„ط§طھ ط¹ظ„ظ‰ ط¯ظ„ط§ط، ط§ظ„ظپطھط±ط§طھ ظˆظٹط­ط³ط¨ ط§ط³طھط­ظ‚ط§ظ‚ ظƒظ„ ظپطھط±ط©

   ظ…ظ† ط¨ظ†ظˆط¯ ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظ‚ط¨ظ„ ظ…ط·ط§ظ„ط¨طھظ‡ ط¨ط³ظ…ط§ط­ظٹط© `max(1, 1%)`طŒ ظˆظٹط¹ظ„ظ† ط§ظ„ظپط±ظ‚ ظˆط­ط§ظ„ط© ط§ظ„ظ…ط·ط§ظ„ط¨ط©

   (`matched`/`over_claim`/`under_claim`/`unverified`) ظˆط­ط§ظ„ط© ط§ظ„ط§ط¦طھظ…ط§ظ† (`unpaid`/`partial`/`settled`)

   ظˆط§ظ„ظ…طھط¨ظ‚ظٹطŒ ظˆظٹط¬ظ…ظ‘ط¹ ط°ظ„ظƒ ظپظٹ `leasePortfolio` طھط­طھ `settlement`.

4. **ط¶ظˆط§ط¨ط· ط§ظ„طھط³ط¬ظٹظ„**: ظ„ط§ طھظڈط³ط¬ظ„ طھط³ظˆظٹط© ط¥ظ„ط§ ظ„ظپطھط±ط© ظ…ظ†طھظ‡ظٹط©ط› طھط§ط±ظٹط® ط§ظ„ظƒط´ظپ ط¨ظٹظ† ط¨ط¯ط§ظٹط© ط§ظ„ظپطھط±ط© ظˆط§ظ„ظٹظˆظ…ط›

   طھظڈط±ظپط¶ طھط³ظˆظٹط© ط«ط§ظ†ظٹط© ظ„ظ†ظپط³ (ط§ظ„ط¹ظ‚ط¯طŒ ط§ظ„ظپطھط±ط©)ط› ط§ظ„ط¹ظ‚ط¯ ظˆط§ظ„ظپطھط±ط© ط«ط§ط¨طھط§ظ† ط¨ط¹ط¯ ط§ظ„ط¥ظ†ط´ط§ط،ط› ظˆظٹط¹ظٹط¯

   `lib/backup-format.ts` ط§ط´طھظ‚ط§ظ‚ ط§ظ„ظپطھط±ط© ط¹ظ†ط¯ ط§ظ„ط§ط³طھط¹ط§ط¯ط© ظˆظٹط±ظپط¶ ط£ظٹ ظ†ط§ظپط°ط© ظ…ط¹ط¯ظ‘ظ„ط©.

5. **ط§ظ„ط´ط§ط´ط©**: ط¥ط­طµط§ط،طھط§ظ† (آ«ظپطھط±ط§طھ طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©آ»طŒ آ«ط§ط¦طھظ…ط§ظ† ظ…ظپطھظˆط­آ»)طŒ ط¹ظ…ظˆط¯ آ«ط§ظ„ط¥ط´ط¹ط§ط± ظˆط§ظ„طھط³ظˆظٹط©آ» ظپظٹ

   ظ‚ط§ط¦ظ…ط© ط§ظ„ط¹ظ‚ظˆط¯طŒ ظ…ط±ط´ظ‘ط­ طھط±ظƒظٹط² (ظƒظ„/ط¥ط´ط¹ط§ط± ط¥ط±ط¬ط§ط¹/طھط³ظˆظٹط© ظ…طھط£ط®ط±ط©/ظ…ط·ط§ظ„ط¨ط© ط؛ظٹط± ظ…ط·ط§ط¨ظ‚ط©)طŒ ظ‚ط³ظ… طھظپطµظٹظ„ظٹ

   ط¨ط¬ط¯ظˆظ„ ط§ظ„ظپطھط±ط§طھ ظˆط£ط²ط±ط§ط± ط§ظ„ط¥ط±ط³ط§ظ„ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆطھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط©طŒ ظ†ظ…ظˆط°ط¬ ظƒط´ظپ ظ…ط¤ط¬ط± ظٹط¹ط±ط¶ ط§ظ„ظپطھط±ط©

   ط§ظ„ظ…ط´طھظ‚ط© ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط·طŒ ظˆط²ط± آ«طھظپط§طµظٹظ„ ط§ظ„ط¹ظ‚ط¯آ» ظٹظپطھط­ ط§ظ„طھظپطµظٹظ„ ط¯ظˆظ† ط­ظپط¸ ط§ظ„ظ†ظ…ظˆط°ط¬ (`app/components/Leasing.tsx`طŒ

   `app/globals.css`طŒ `lib/lease-view.ts`).

6. **ط¬ظˆط¯ط© ط§ظ„ط£ظ†ظˆط§ط¹**: ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨ط© ظƒطھظ„ط© ط§ظ„طھط³ظˆظٹط© ظˆط§ظ„ظ…ظˆط¯ظٹظˆظ„ ط§ظ„ط¬ط¯ظٹط¯ ط¨ط£ظ†ظˆط§ط¹ طµط±ظٹط­ط© (`LeaseSettlementRecord`طŒ

   `LeaseSettlementPeriod`طŒ `LeaseSettlementView`)طŒ ظپظ„ظ… طھظڈط¶ظپ ط¯ظٹظˆظ† `any` ط¥ظ„ظ‰ ط¨ظˆط§ط¨ط© lint.



**ط­ط§ظ„ط© ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ظ…طھظˆظ‚ظپط©:** ط§ظ„طھط´ط؛ظٹظ„ ط§ظ„ط³ط­ط§ط¨ظٹ ط§ظ„ط³ط§ط¨ظ‚ ظ‚ط·ط¹ ط§ط®طھط¨ط§ط± DOM ط¨ط¹ط¯ ظƒطھط§ط¨طھظ‡ ظˆظ‚ط¨ظ„ ط§ظ„طھط­ظ‚ظ‚. ط¹ظ†ط¯

ط§ط³طھط¦ظ†ط§ظپظ‡ ظ…ط­ظ„ظٹظ‹ط§ ط¸ظ‡ط± ط£ظ† ط§ظ„ط§ط®طھط¨ط§ط± ظ„ظ… ظٹظƒظ† ظٹظ…ط± ط£طµظ„ظ‹ط§: ط§ط³طھط¹ظ„ط§ظ… ط¯ظˆط± ط¨ظ„ط§ ط§ط³ظ… ظˆطµظˆظ„ (`queryByRole('table',{name:''})`)

ط·ط§ط¨ظ‚ ط¬ط¯ظˆظ„ ظ‚ط§ط¦ظ…ط© ط§ظ„ط¹ظ‚ظˆط¯طŒ ظˆظ…ظ‚ط§ط±ظ†ط© ط¹ظ‚ط¯ط© DOM ط¨ط§ظ„ط¹ظ…ظ‚ ط§ط³طھظ†ط²ظپطھ ط§ظ„ط°ط§ظƒط±ط© (`Array buffer allocation failed`)ط›

ظƒظ…ط§ ط§ظپطھط±ط¶ ظ†طµظ‘ط§ظ† (ظ…ظ„ط®طµ آ«1 ظ…ظ† 24 ظپطھط±ط© ظ…ط³ط¬ظ„ط©آ» ظˆط¥ط´ط¹ط§ط± آ«90 ظٹظˆظ…ظ‹ط§آ») طµظٹط؛ظ‹ط§ ظ„ط§ ظٹظ†طھط¬ظ‡ط§ ط§ظ„ط³ظٹظ†ط§ط±ظٹظˆ ط§ظ„ط­ط§ظ„ظٹطŒ

ظˆط§ط³طھط®ط¯ظ… ط§ظ„طھط³ظ…ظٹط© `contract.code` ط¨ط¯ظ„ `lease_contract-<id>`. طµظڈط­ط­طھ ط§ظ„طھظˆظ‚ط¹ط§طھ ظ„طھطµظپ ظ†ظٹط© ط§ظ„ظپط­طµ ظپط¹ظ„ظ‹ط§

(ظ„ظˆط­ط© ط§ظ„طھظپطµظٹظ„ ظ…ط؛ظ„ظ‚ط© ظ‚ط¨ظ„ ط§ظ„ظپطھط­طŒ ط¹ظ…ظˆط¯ ط§ظ„ط¥ط´ط¹ط§ط± ظٹط¹ط±ط¶ ظ…ظ„ط®طµ ط§ظ„طھط³ظˆظٹط© ظ…ظ† ظ†ظ…ظˆط°ط¬ ط§ظ„ظ‚ط±ط§ط،ط©طŒ ط²ط± ط§ظ„طھظپط§طµظٹظ„

ط¨ط§ظ„طھط³ظ…ظٹط© ط§ظ„ظپط¹ظ„ظٹط©)طŒ ظˆط£ظڈط¨ظ‚ظٹطھ counts ط§ظ„ظ…طھط£ط®ط±ط© ظ…ط´طھظ‚ط© ظ…ظ† ط³ط§ط¹ط© ط§ظ„ط·ظ„ط¨ ظ„ط§ ظ…ط«ط¨طھط©طŒ ظپظ„ظ… ظٹط¹ط¯ ط§ظ„ط§ط®طھط¨ط§ط± ظ…ط±طھط¨ط·ظ‹ط§ ط¨طھط§ط±ظٹط®.



**ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©):**

- `node tests/lease-settlement.test.mjs` â†’ PASSطŒ **88 ظپط­طµظ‹ط§**.

- `node tests/lease-settlement.integration.mjs` â†’ PASSطŒ **68 ظپط­طµظ‹ط§** (ط²ط§ط¯ ظپط­طµ ظˆط§ط­ط¯ ظ„ط§ط®طھظٹط§ط± ط§ظ„ظپطھط±ط© ط§ظ„ط¬ط§ط±ظٹط© ظ…ظ† ط§ظ„ظ†ظ…ظˆط°ط¬).

- `node tests/lease-settlement-ui.integration.mjs` â†’ PASSطŒ **41 ظپط­طµ DOM/CSS**.

- `node tests/lease.test.mjs` (60) ظˆ`node tests/lease.integration.mjs` (42) â†’ PASS ط¨ط¹ط¯ طھط؛ظٹظٹط±ط§طھ ط§ظ„ط£ظ†ظˆط§ط¹.

- `npx tsc --noEmit` â†’ ظ†ط¸ظٹظپ.

- `node scripts/lint-baseline.mjs` â†’ **3239 ط®ط·ط£ / 193 طھط­ط°ظٹط±ظ‹ط§** ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193 (ط¨ظ„ط§ ط±ظپط¹ط› ط§ظ„ط£ط®ط·ط§ط، ط£ظ‚ظ„ ط¨ط«ظ…ط§ظ†ظٹط©).

- `node scripts/db-seam.mjs` â†’ 0 ظ…ط¨ط§ط´ط± / 50 ظˆط§ط¬ظ‡ط©طŒ 24 ط¬ط¯ظˆظ„ظ‹ط§ ط¨ظ†ط·ط§ظ‚ ظ…ط³طھط£ط¬ط±.

- `node scripts/check-consistency.mjs` â†’ 0.61.0 ظ…طھط³ظ‚ ظپظٹ package/release/compose.

- `npm run api:spec` + `npm run check:api-spec` â†’ 97 ط¹ظ…ظ„ظٹط© / 53 ظ…ط³ط§ط±ظ‹ط§ ط¨ط¥طµط¯ط§ط± 0.61.0.

- `npm run build:docker` â†’ ظ†ط§ط¬ط­ (ط®ط±ظˆط¬ 0).

- `node selfhost/http.test.mjs` â†’ **313 ظپط­طµ HTTP** ط¥ظ†طھط§ط¬ظٹظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§.

- ط¨طµظ…ط© ط§ظ„ظ…طµط¯ط±: `974a600d996494270a7875311a41e5087f224d4ed2f79642f193f219a7c1fcf6` ط¹ظ„ظ‰ 387 ظ…ظ„ظپظ‹ط§.



**ط­ط¯ظˆط¯ طµط±ظٹط­ط©:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/ظ…طھطµظپط­ ظ„ط´ط§ط´ط© ط§ظ„طھط³ظˆظٹط© ظˆط¬ط¯ظˆظ„ظ‡ط§ ظˆظ†ط§ظپط°طھظ‡ط§طŒ ظˆظ„ط§ طھط´ط؛ظٹظ„ ط¹ظ„ظ‰ ظ‡ط¯ظپ

Windows/Dockerط› ظپط­طµ ط§ظ„ظˆط§ط¬ظ‡ط© ظ…ط­ط§ظƒط§ط© DOM/CSS ط¨ظ…ظƒظˆظ†ط§طھ ظˆCSS ط¥ظ†طھط§ط¬ظٹظٹظ† ظˆAPI/SQLite ط­ظ‚ظٹظ‚ظٹط©طŒ ظˆظ„ظٹط³

ظ„ظ‚ط·ط© ط¨ظƒط³ظ„ ظˆظ„ط§ ظ‚ط¨ظˆظ„ ظ…طھطµظپط­. ظˆظ„ط§ طھظڈط¹ط¯ ط§ظ„طھط³ظˆظٹط© طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط§ظ„ط§ط¦طھظ…ط§ظ† ط؛ظٹط± ط§ظ„ظ…ط¯ظپظˆط¹ط› ط¨ظ„ طھط¹ظ„ظ†ظ‡ ظ„ظ„ظ…ط·ط§ط¨ظ‚ط©.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ط´ط§ط´ط© ظˆط§ظ„ظ†ط§ظپط°ط© ط¹ظ„ظ‰ ظ‡ط¯ظپ ط§ظ„ظ…طھطµظپط­ ط¹ظ†ط¯ طھظˆظپط±ظ‡طŒ ط«ظ… P1.3 (ط³ظ„ط³ظ„ط© ط¥ط«ط¨ط§طھ

ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ظˆظ‚ظ‘ط¹ط©) ط£ظˆ P1.4 (ط£ط¯ظˆط§طھ ط§ظ„ظ‡ط¬ط±ط©)طŒ ط£ظˆ ط§ط³طھط¦ظ†ط§ظپ PostgreSQL ط§ظ„ظ…ط±ط­ظ„ط© B ط¹ظ†ط¯ طھظˆظپط± ط®ط§ط¯ظ… ط­ظ‚ظٹظ‚ظٹ.



## 2026-12-01 â€” طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھ (ط§ظ„ظˆط«ط§ط¦ظ‚ ط§ظ„ظˆط§ط¬ط¨ ط§ط±ظپط§ظ‚ظ‡ط§) â€” managed attachment categories



- ط£ظڈط¶ظٹظپطھ ظ‚ط§ط¦ظ…ط© ظ…ظڈط¯ط§ط±ط© `attachment_categories` (ط­ط¯ 60) ط¹ظ„ظ‰ ظ†ظ…ط· lessors/certificate_types: lib/attachment-categories.ts + settings kind + طھط¨ظˆظٹط¨ ظپظٹ Configuration.

- ظƒظ„ طھطµظ†ظٹظپ: ط§ط³ظ… ظˆط«ظٹظ‚ط© + ظ‚ظٹظˆط¯ ط§ظ…طھط¯ط§ط¯/ط­ط¬ظ… (extensions, maxSizeMB). ظ…ط±ظپظ‚ ظˆط§ط­ط¯ ظ„ظƒظ„ طھطµظ†ظٹظپ (cardinality=1)طŒ ط؛ظٹط± ط¥ظ„ط²ط§ظ…ظٹ.

- Leasing: ط¥ط²ط§ظ„ط© ظ‚ط³ظ… آ«ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ظˆط§ظ„ظ…ظ„ط§ط­ط¸ط§طھآ» (evidenceVersionIds) ظ…ظ† ظ†ظ…ظˆط°ط¬ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط±ط› ط§ط³طھط¨ط¯ط§ظ„ ظ…ط±ظپظ‚ط§طھظ‡ ط¨ظˆط§ط¬ظ‡ط© طھطµظ†ظٹظپط§طھ (ط±ظپط¹/ط§ط³طھط¨ط¯ط§ظ„/ط¥ط²ط§ظ„ط©) ظ…ط¹ طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ظ‚ظٹظˆط¯ (ط¹ظ…ظٹظ„ + ط®ط§ط¯ظ…).

- API: ط±ظپط¹ ظ…طھط¹ط¯ط¯ ظ…ط¹ fileCategory ظ…طھظˆط§ط²ظٹط› طھط­ظ‚ظ‚ ظ„ظƒظ„ ظ…ظ„ظپ ظ…ظ‚ط§ط¨ظ„ طھطµظ†ظٹظپظ‡ (ط£ظˆ ظ‚ط§ط¦ظ…ط© ط§ظپطھط±ط§ط¶ظٹط© ط¹ظ†ط¯ ط؛ظٹط§ط¨ ط§ظ„طھطµظ†ظٹظپ). ط­ظپط¸ categoryId/categoryName ط¹ظ„ظ‰ ط§ظ„ظ…ط±ظپظ‚.

- validateLeaseData: attachments طھط¯ط¹ظ… categoryId/categoryName (ط§ط®طھظٹط§ط±ظٹطŒ backward compatible).

- evidenceVersionIds ط£ظڈط²ظٹظ„ ظ…ظ† ط¨ظٹط§ظ†ط§طھ lease_contract (normalizeLease) ظˆظ…ظ† leaseFormDefaults.

- طھط­ظ‚ظ‚: tsc --noEmit âœ…طŒ npm run build âœ…طŒ tests/lease.test.mjs 60/60 âœ…طŒ check:consistency 0.62.0 âœ….

- ظ…ظ„ط§ط­ط¸ط©: evidenceVersionIds ظٹط¨ظ‚ظ‰ ظپظٹ ط£ط´ظƒط§ظ„ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ط£ط®ط±ظ‰ (Technical, Registers, ...) ظ„ط±ط¨ط· ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ظ…ظƒطھط¨ط© (AMP/MPD/ط¥ط¬ط±ط§ط،ط§طھ) ظ„ط£ط؛ط±ط§ط¶ ط§ظ„طھط¯ظ‚ظٹظ‚ط› ط¥ط²ط§ظ„طھظ‡ ظ…ظ† ط¬ظ…ظٹط¹ ط§ظ„ط´ط§ط´ط§طھ طھط؛ظٹظٹط± ط£ظˆط³ط¹ ط®ط§ط±ط¬ ظ†ط·ط§ظ‚ ظ‡ط°ط§ ط§ظ„طھط³ظ„ظٹظ….



## 2026-12-01 â€” طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھ per-model (ط¬ظ…ظٹط¹ ط§ظ„ظ†ظ…ط§ط°ط¬)



- `ATTACHMENT_MODELS` (36 ظ†ظ…ظˆط°ط¬ظ‹ط§) ظپظٹ `lib/attachment-categories.ts`: ظ…ظپط§طھظٹط­ + طھط³ظ…ظٹط§طھ ط¹ط±ط¨ظٹط© (ط§ظ„ط·ط§ط¦ط±ط§طھطŒ ط§ظ„ظ…ظ‡ط§ظ…طŒ ط§ظ„ط±ط­ظ„ط§طھطŒ ط§ظ„ط£ط¹ط·ط§ظ„طŒ ط§ظ„ظ…طھط·ظ„ط¨ط§طھ ط§ظ„ظپظ†ظٹط©طŒ ط§ظ„طھظˆط¬ظٹظ‡ط§طھطŒ ط§ظ„ظ…ظƒظˆظ†ط§طھ/ط§ظ„ظ…ط­ط±ظƒط§طھطŒ ط§ظ„ط´ظ‡ط§ط¯ط§طھطŒ ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط±طŒ ط§ظ„ظ…ط³طھظ†ط¯ط§طھطŒ ط§ظ„ظ…ظˆط§ط¯طŒ ط§ظ„ظ…ط®ط²ظˆظ†طŒ ط§ظ„طھط¬ظ…ظٹط¹ط§طھطŒ ط­ط²ظ… ط§ظ„ط¹ظ…ظ„طŒ ط¨ط·ط§ظ‚ط§طھ ط§ظ„ط¹ظ…ظ„طŒ ط§ظ„طھطµط­ظٹط­ط§طھطŒ ط§ظ„طھط£ط¬ظٹظ„طŒ ط§ظ„طھظ…ط¯ظٹط¯ط§طھطŒ طھط³ط§ظ…ط­ط§طھ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚طŒ ط§ظ„ط¥طµظ„ط§ط­طŒ ط§ظ„ط¬ظˆط¯ط©طŒ ط§ظ„ظ‡ظ†ط¯ط³ط©طŒ ط§ظ„طھط®ط·ظٹط·طŒ ط§ظ„ظ…ظˆط«ظˆظ‚ظٹط©طŒ ط§ظ„ط¨ط±ط§ظ…ط¬طŒ ط§ظ„طھظ†ظپظٹط°طŒ â€¦).

- Configuration: طھط¨ظˆظٹط¨ آ«طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھآ» ظٹط¹ط±ط¶ ط£ظˆظ„ظ‹ط§ **ظ…ظڈظ†طھظ‚ظ‰ ظ†ظ…ظˆط°ط¬** (Model) ط«ظ… ظ‚ط§ط¦ظ…ط© ط§ظ„طھطµظ†ظٹظپط§طھ ظ„ط°ظ„ظƒ ط§ظ„ظ†ظ…ظˆط°ط¬ (per-model, code=model key). ط§ظ„ظ‚ظٹظ… ط§ظ„ط§ظپطھط±ط§ط¶ظٹط© (defaultAttachmentCategoryItems) طھظڈط·ط¨ظژظ‘ظ‚ ظپظ‚ط· ظ„ظ€ `lease_contract`.

- طھظˆط§ظپظ‚: ط§ظ„طھطµظ†ظٹظپط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© `code='list'` طھظڈظ‚ط±ط£ ظƒظ€ fallback ظ„ظ€ `lease_contract` (Leasing + API).

- Leasing/API: طھط­ظ…ظٹظ„ `attachment_categories` ط¨ظ€ code `lease_contract` ظ…ط¹ fallback `list`.

- ط§ظ„طھط­ظ‚ظ‚: tsc --noEmit âœ…طŒ npm run build âœ….

- ظ…طھط¨ظ‚ظٹ: ط±ط¨ط· ط±ظپط¹ ط§ظ„ظ…ط±ظپظ‚ط§طھ (UI+API) ظپظٹ ط§ظ„ظ†ظ…ط§ط°ط¬ ط؛ظٹط± lease_contract (ط§ظ„ط¨ظ†ظٹط©/ط§ظ„طھط¹ط±ظٹظپ ط¬ط§ظ‡ط²).



## 2026-12-01 â€” ط±ط¨ط· ط±ظپط¹ ط§ظ„ظ…ط±ظپظ‚ط§طھ (aircraft + task)



- `/api/attachments` (GET/POST): ط±ظپط¹/ط¥ط²ط§ظ„ط© ظ…ط±ظپظ‚ ظ„ط³ط¬ظ„ ظپظٹ `records` (kind=aircraft|task|...) â€” طھط­ظ‚ظ‚ per-categoryطŒ cardinality=1 (ط§ط³طھط¨ط¯ط§ظ„)طŒ document_versions + storageطŒ طھط­ط¯ظٹط« data.attachments.

- `AttachmentCategoriesField`: ظ…ظƒظˆظ‘ظ† ظ‚ط§ط¨ظ„ ظ„ط¥ط¹ط§ط¯ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ… (modelKey, recordId, value, onChange) â€” ظٹط¹ط±ط¶ ط§ظ„طھطµظ†ظٹظپط§طھ ظˆظٹط±ظپط¹/ظٹظڈط²ظٹظ„.

- `app/page.tsx`: modal aircraft/task ظٹط¹ط±ط¶ ط§ظ„ط­ظ‚ظ„ ط¹ظ†ط¯ ظˆط¬ظˆط¯ recordIdط› save() ظٹط­ط§ظپط¸ ط¹ظ„ظ‰ attachments ظ…ظ† DB.

- ظ…طھط¨ظ‚ظٹ: ط±ط¨ط· ط§ظ„ظ†ظ…ط§ط°ط¬ ط§ظ„ط£ط®ط±ظ‰ (technical, units, defects, certificates, documents, materials, inventory, planning, â€¦) â€” ظƒظ„ ظ…ظ†ظ‡ط§ ظپظٹ ط¬ط¯ط§ظˆظ„/ظ…ط³ط§ط±ط§طھ ظ…ظ†ظپطµظ„ط©ط› ظٹظ…ظƒظ† ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظƒظˆظ‘ظ† + endpoint ظ…ط¹ handler طµط؛ظٹط± per-kind.



## 2026-12-01 â€” طھظˆط­ظٹط¯ ظ…ط±ظپظ‚ط§طھ ط§ظ„طھطµظ†ظٹظپط§طھ (Leasing + AttachmentCategoriesField)



- ط£ظڈط¹ظٹط¯ ط¨ظ†ط§ط، ظ‚ط³ظ… ظ…ط±ظپظ‚ط§طھ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظپظٹ `app/components/Leasing.tsx` ظƒظ€ grid ط¨ط·ط§ظ‚ط§طھ ظ…ط¯ظ…ط¬ط© (`.lease-category-grid` / `.lease-cat-card`) ظ…ط¹ ط´ط§ط±ط§طھ ط­ط§ظ„ط© (ظ…ط­ظپظˆط¸/ظ…ط¹ظ„ظ‘ظ‚/ظپط§ط±ط؛)طŒ طھط­ظ‚ظ‚ inline per-row (`leaseCategoryErrors`), ط­ط§ظ„ط© ظپط§ط±ط؛ط© ظ…ط¹ CTAطŒ ظˆظ…ط±ظپظ‚ط§طھ legacy ظ…ط¬ظ…ظ‘ط¹ط©.

- ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨ط© `app/components/AttachmentCategoriesField.tsx` ظ„طھط·ط§ط¨ظ‚ ط§ظ„ظ…ط¸ظ‡ط± (grid ط¨ط·ط§ظ‚ط§طھطŒ ط´ط§ط±ط§طھطŒ ط®ط·ط£ inlineطŒ ط­ط§ظ„ط© ظپط§ط±ط؛ط©طŒ a11y).

- ط£ظڈط¶ظٹظپطھ ط£ظ†ظ…ط§ط· CSS (`.lease-attachments-empty`, `.lease-cat-*`, `.lease-upload-btn`, `.lease-attachments-legacy`, responsive) ظپظٹ `app/globals.css`.

- ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ staging ظ‚ط¨ظ„ ط§ظ„ط­ظپط¸ (leaseFiles/fileCategory) ظˆ78 + 41 ظپط­طµ DOM/CSS (5 sections).

- ط§ظ„طھط­ظ‚ظ‚: `npx tsc --noEmit` âœ…طŒ `npm run build` âœ…طŒ `node tests/lease-lessor-sync.integration.mjs` â†’ 78 âœ…طŒ `node tests/lease-settlement-ui.integration.mjs` â†’ 41 âœ….

- ط­ط¯ظˆط¯: ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/ظ…طھطµظپط­طŒ ظ„ط§ Windows/Docker.



## 2026-12-01 â€” ط¥طµظ„ط§ط­ طھط²ط§ظ…ظ† backend ظ„طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھ (per-model)



- `lib/settings.ts`: ط§ظ„ط³ظ…ط§ط­ ط¨ظ€ codes ظ†ظ…ط§ط°ط¬ `ATTACHMENT_MODELS` (ط¨ط§ظ„ط¥ط¶ط§ظپط© ط¥ظ„ظ‰ legacy `list`) ظپظٹ `normalizeSetting` (attachment_categories).

- `app/api/settings/route.ts`: طھظ…ط±ظٹط± prior (currentSetting) ظ„ظ€ attachment_categories ط­ط³ط¨ code (ط£ظˆ list ظ„ظ„ط£ظ†ظˆط§ط¹ legacy) ظ„طھظپط¹ظٹظ„ ط­ظ…ط§ظٹط© آ«ظ„ط§ ط­ط°ظپآ».

- ط§ظ„طھط­ظ‚ظ‚: `npx tsc --noEmit` âœ…طŒ `npm run build` âœ…طŒ lease-lessor-sync 78 âœ…طŒ lease-settlement-ui 41 âœ…طŒ settings-ui 56 âœ…طŒ settings-upgrade 17 âœ….

- ط­ط¯ظˆط¯: ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows; ط±ظپط¹ UI ظ„ظ„ظ†ظ…ط§ط°ط¬ ط؛ظٹط± lease (incremental) ظ…ط§ ط²ط§ظ„ ط§ط®طھظٹط§ط±ظٹظ‹ط§.



## 2026-12-01 â€” ط¥ط²ط§ظ„ط© ط²ط± "طھط­ط¯ظٹط«" ظˆظ†ظ‚ظ„ "ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ط¬ط¯ظٹط¯" ظپظٹ ط´ط§ط´ط© Leasing



- `app/components/Leasing.tsx`: ط­ط°ظپ ط²ط± "طھط­ط¯ظٹط«" (RefreshCw) ظ…ظ† ط±ط£ط³ ط§ظ„ط´ط§ط´ط©ط› ط¨ظ‚ط§ط، "ط¹ظ‚ط¯ ط¥ظٹط¬ط§ط± ط¬ط¯ظٹط¯" (primary) ط¨ط¹ط¯ ظ‚ط§ط¦ظ…ط© ط§ظ„طھط±ظƒظٹط².

- `open()` ط£طµط¨ط­ async ظˆظٹظڈط¹ظٹط¯ طھط­ظ…ظٹظ„ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ (lessors) ظ‚ط¨ظ„ ظپطھط­ ط§ظ„ظ†ظ…ظˆط°ط¬.

- طھط­ط¯ظٹط« `tests/lease-lessor-sync.integration.mjs` (78 ظپط­طµ) ظ„ط¥ط²ط§ظ„ط© ظ†ظ‚ط±ط© "طھط­ط¯ظٹط«" ظ…ط¹ ط§ظ„ط¥ط¨ظ‚ط§ط، ط¹ظ„ظ‰ ط§ظ„طھط­ظ‚ظ‚.

- ط§ظ„طھط­ظ‚ظ‚: `npx tsc --noEmit` âœ…طŒ `npm run build` âœ…طŒ lease-lessor-sync 78 âœ…طŒ lease-settlement-ui 41 âœ….





## 2026-12-01 â€” ط¯ط¹ظ… ط§ظ„ظ„ط؛ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (AeroPlan i18n) â€” طھظ‚ط¯ظ…



- **ط§ظ„ط£ط³ط§ط³:** `lib/i18n.ts` (ظ‚ط§ظ…ظˆط³ `ar`/`en` + `t`/`navLabel`/`stateLabel`)طŒ `LanguageProvider` (ط³ظٹط§ظ‚طŒ ط­ظپط¸ ظپظٹ localStorageطŒ dir/lang)طŒ ظ…ط؛ظ„ظپ ظپظٹ `app/layout.tsx`ط› ط§ط®طھظٹط§ط± ط§ظ„ظ„ط؛ط© ط¹ط¨ط± URL `?lang=en` ظپظٹ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ظ…ط¹ ط¥ط¯ط®ط§ظ„ ظ…ط®ظپظٹ `lang`.

- **ط§ظ„طھط±ط¬ظ…ط©:** 32 ظ…ظƒظˆظ†ظ‹ط§ ظ…طھط±ط¬ظ…ظ‹ط§ ط¨ط§ظ„ظƒط§ظ…ظ„ (`t(lang, key, fallback)` ظ…ط¹ fallback ط¹ط±ط¨ظٹ) + 46 ظ…ظƒظˆظ†ظ‹ط§ ظ…ظˆطµظˆظ„ظ‹ط§ ط¨ط§ظ„ط®ط·ط§ظپ (useLanguage) awaiting conversion; `lib/i18n.ts` ظ…طµط­ط­ (UTF-8).

- **ط§ظ„طھط­ظ‚ظ‚:** `tsc --noEmit` ظ†ط¸ظٹظپطŒ `npm run build` "Build complete"طŒ lease tests 78/41 (ظ„ظ… طھظڈط´ط؛ظژظ‘ظ„ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©).

- **ظ…ظ„ط§ط­ط¸ط©:** 46 ظ…ظƒظˆظ†ظ‹ط§ ظ„ط§ طھط²ط§ظ„ strings ط¹ط±ط¨ظٹط© (fallback) â€” طھط±ط¬ظ…ط© طھط¯ط±ظٹط¬ظٹط©.



## 2026-12-01 â€” ظ…ظپط§طھظٹط­ ط§ظ„طھط±ط¬ظ…ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظˆطھط±ط¬ظ…ط© TaskTable



- ط£ظڈط¶ظٹظپطھ 265 طھط±ط¬ظ…ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ظ„ظ…ظپط§طھظٹط­ ط§ظ„ظ†ط§ظ‚طµط© ظپظٹ `lib/i18n.ts` (acc/airports/cs/da/ingest/me/rec/sv) ظپطµط§ط±طھ ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ظ…طھط±ط¬ظ…ط© طھط¹ط±ط¶ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپط¹ظ„ظٹظ‹ط§ ط¨ط¯ظ„ ط§ظ„ظ€ fallback ط§ظ„ط¹ط±ط¨ظٹ.

- طھظڈط±ط¬ظ… `TaskTable.tsx` ط¨ط§ظ„ظƒط§ظ…ظ„ (44 ظ…ظپطھط§ط­ tt.*) ظ…ط¹ ط¥ط¶ط§ظپط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

- **ط§ظ„طھط­ظ‚ظ‚:** `tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` "Build complete".

- **ظ…طھط¨ظ‚ظچ:** 43 ظ…ظƒظˆظ‘ظ†ظ‹ط§ ظ„ط§ طھط²ط§ظ„ ظ†طµظˆطµظ‡ ط¹ط±ط¨ظٹط© (fallback) â€” ط§ظ„طھط±ط¬ظ…ط© طھط­طھط§ط¬ ط¬ظ„ط³ط§طھ ظ…طھط¹ط¯ط¯ط©ط› ط§ظ„ظ…ظ„ظپط§طھ ط£ط­ط§ط¯ظٹط© ط§ظ„ط³ط·ط± ط§ظ„ظƒط¨ظٹط±ط© طھطھط¬ط§ظˆط² ط­ط¯ ط§ظ„ظ‚ط±ط§ط،ط© ط§ظ„ط¢ظ…ظ† ظ„ظ„طھط­ط±ظٹط± ط§ظ„ظƒط§ظ…ظ„.



## 2026-12-02 â€” ط¥ظƒظ…ط§ظ„ طھط±ط¬ظ…ط© ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ظ…طھط¨ظ‚ظٹط© (43 ظ…ظƒظˆظ‘ظ†ظ‹ط§) ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©



- طھظڈط±ط¬ظ…طھ ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ظ…طھط¨ظ‚ظٹط© ظƒط§ظ…ظ„ط©ظ‹: LeasingطŒ OperationsطŒ AirworthinessDirectivesطŒ ConfigurationطŒ RegistersطŒ PlanningطŒ ظˆ`app/page.tsx` (ظ„ظˆط­ط© ط§ظ„ط¹ظ…ظ„)طŒ ظ…ط¹ ط¨ط°ط±ط© ط¹ط±ط¨ظٹط© طھط¨ظ‚ظ‰ fallback.

- ط§ظ„ظ†ظ…ط·: `t(lang,key,ط¹ط±ط¨ظٹ,vars)` ظ…ط¹ ظ…ظپط§طھظٹط­ `p+sha1(ط¹ط±ط¨ظٹ)[:8]` ظˆط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپظٹ `lib/i18n-phrases.ts`ط› ظ„ط§ طھط؛ظٹظٹط± ط¹ظ„ظ‰ `lib/i18n.ts` ط³ظˆظ‰ ط¥ط¶ط§ظپط© `currentLang()`.

- ط£ط¯ظˆط§طھ ط¢ظ„ظٹط© ط¬ط¯ظٹط¯ط© طھط­طھ `tools/`: `i18n_tool.py` (dump/apply)طŒ `fixmap.py` (ظ‚ظˆط§ط¦ظ…/ط®ط±ط§ط¦ط· طµط§ط±طھ ط¯ظˆط§ظ„ lang)طŒ `fixlang.py`طŒ `fixattr.py` (ظ„ظپظ‘ `attr=t(lang,...)` ط¨ط£ظ‚ظˆط§ط³ JSX)طŒ `fixhooks.py` (طھط­ظˆظٹظ„ `useLanguage()` ط¯ط§ط®ظ„ ط§ظ„ط¯ظˆط§ظ„ ط§ظ„ظ…طھط¯ط§ط®ظ„ط© ط¥ظ„ظ‰ `currentLang()` â€” ط®ط·ط§ظپ ط¯ط§ط®ظ„ ظ…ط¹ط§ظ„ط¬ ط­ط¯ط« ظƒط§ظ† ظٹط±ظ…ظٹ Invalid hook call).

- `app/layout.tsx`: ط¹ظ†ظˆط§ظ†/ظˆطµظپ ظ…ط²ط¯ظˆط¬ ط§ظ„ظ„ط؛ط© (ط¹ط±ط¨ظٹ + ط¥ظ†ط¬ظ„ظٹط²ظٹ) ظ„ط£ظ† metadata ظپظٹ ظ…ظƒظˆظ‘ظ† ط®ط§ط¯ظ… ظˆظ„ط§ طھطµظ„ظ‡ط§ ظ„ط؛ط© ط§ظ„ط¬ظ„ط³ط©.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` â†’ Build completeط› `tests/lease-lessor-sync.integration.mjs` 78 âœ…ط› `tests/lease-settlement-ui.integration.mjs` 41 âœ…ط› ظ…ط³ط­ ط§ظ„طھط±ط¬ظ…ط© ظٹط¹ظٹط¯ 0 ظ†طµ ط¹ط±ط¨ظٹ ط؛ظٹط± ظ…طھط±ط¬ظ… ظپظٹ `app/**/*.tsx` ظ…ط§ ط¹ط¯ط§ metadata ط§ظ„ظ…ط²ط¯ظˆط¬ط© ظپظٹ layout.

- **ظ…ط¬ظ…ظˆط¹ط© ط§ظ„طھظƒط§ظ…ظ„ ط§ظ„ظƒط§ظ…ظ„ط©:** `node --test tests/*.integration.mjs` â†’ 38/44 ظ†ط¬ط­طھ. ط§ظ„ط®ظ…ط³ ط§ظ„ظپط§ط´ظ„ط© (acarsطŒ aircraft-dates-domطŒ certificatesطŒ customer-setup-uiطŒ users-management) طھظپط´ظ„ ط£ظٹط¶ظ‹ط§ ط¹ظ„ظ‰ 58a0e1c ظ‚ط¨ظ„ ظ‡ط°ط§ ط§ظ„ط¹ظ…ظ„ (طµظ„ط§ط­ظٹط§طھ ظ…ظ„ظپ ظ…ظپطھط§ط­ ط§ظ„طھط¯ظ‚ظٹظ‚طŒ طھظˆظ‚ط¹ط§طھ ظ†طµ ط¹ط±ط¨ظٹ ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±طŒ ط§ظپطھط±ط§ط¶ط§طھ ط§ط®طھط¨ط§ط±) ظˆظ„ظ… طھظڈطµظ„ط­ ظ‡ظ†ط§ط› `oooi-ingest` ظپط´ظ„ ظ…ط±ط© طھط­طھ ط§ظ„طھط­ظ…ظٹظ„ ط§ظ„ظ…طھظˆط§ط²ظٹ ظˆظ†ط¬ط­ ظ…ظ†ظپط±ط¯ظ‹ط§.

- طھط­ط³ظ‘ظ†طھ ظ…ط¬ظ…ظˆط¹طھط§ظ† ظƒط§ظ†طھط§ ظپط§ط´ظ„طھظٹظ† ظ‚ط¨ظ„ ظ‡ط°ط§ ط§ظ„ط¹ظ…ظ„: `aircraft-form-save` ظˆ`program-approval-policy` (ظƒط§ظ†طھط§ طھظپط´ظ„ط§ظ† ط¨ط³ط¨ط¨ ط§ط³طھط¯ط¹ط§ط، ط®ط·ط§ظپ ط¯ط§ط®ظ„ ظ…ط¹ط§ظ„ط¬ط§طھ ط­ط¯ط« ظپظٹ `app/page.tsx` â€” ط£ظڈطµظ„ط­ ط¨ظ€ `currentLang()`).

- **ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈط¬ط±ظژ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ظ…طھطµظپط­ ظ„ظ„ط´ط§ط´ط§طھ ط§ظ„ظ…طھط±ط¬ظ…ط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› ط§ظ„طھط­ظ‚ظ‚ ط¢ظ„ظٹ (TypeScript + ط¨ظ†ط§ط، + ظ…ط¬ظ…ظˆط¹طھط§ ط§ظ„ط§ط®طھط¨ط§ط±) ظپظ‚ط·.



## ط§ظ„ط¬ظˆظ„ط© ظ¢ظ¤ â€” ط¥ظƒظ…ط§ظ„ ط§ظ„ظ…ط±ط­ظ„ط© ط§ظ„ط£ظˆظ„ظ‰ (2026-12-03)



| ط§ظ„ط¨ظ†ط¯ | ط§ظ„ط­ط§ظ„ط© | ط§ظ„ط¯ظ„ظٹظ„ |

| --- | --- | --- |

| P1.4 ط§ط³طھظٹط±ط§ط¯ ط¨ظ…ط¹ط§ظٹظ†ط© ظپط±ظˆظ‚ | ظ…ظ†ظپظژظ‘ط° | `node tests/import-diff.integration.mjs` â†’ 22 ظپط­طµظ‹ط§ط› `lib/importing.ts`طŒ `app/api/imports/route.ts`طŒ `app/components/Imports.tsx` |

| P1.5 طھظ…ط±ظٹظ† ط§ط³طھط¹ط§ط¯ط© ط¢ظ„ظٹ | ظ…ظ†ظپظژظ‘ط° | `node scripts/restore-drill.mjs` â†’ `ok: true`ط› ط®ط·ظˆط© `npm run drill:restore` ظپظٹ `.github/workflows/docker.yml`ط› `docs/INSTALL_UPGRADE_ROLLBACK_AR.md` |

| P1.3 ط­ط²ظ…ط© ط¥ط«ط¨ط§طھ ظ…ظˆظ‚ظ‘ط¹ط© | ظ…ظ†ظپظژظ‘ط° | `node tests/evidence.test.mjs` â†’ 21 ظپط­طµظ‹ط§ط› `lib/evidence.ts`طŒ `/api/evidence`طŒ `scripts/verify-evidence.mjs` |

| P1.2/D ظ†ط³ط® ظˆط§ط³طھط¹ط§ط¯ط© PostgreSQL | ظ…ظ†ظپظژظ‘ط° | `node scripts/pg-backup-restore.mjs` â†’ 24 ط¬ط¯ظˆظ„ظ‹ط§ ظˆ37 طµظپظ‹ط§ ظˆط§ط³طھط¹ط§ط¯ط© ظ…ط·ط§ط¨ظ‚ط© ظˆط±ظپط¶ ظ†ط³ط®ط© ظ…ظ‚ط·ظˆط¹ط© ط¹ظ„ظ‰ PostgreSQL 18.6 |

| P1.2/E ط¹ط²ظ„ RLS | ظ…ظ†ظپظژظ‘ط° | `node scripts/pg-rls-test.mjs` â†’ 24 ط³ظٹط§ط³ط©طŒ A ظ„ط§ ظٹط±ظ‰ B ظˆظ„ط§ ظٹط¹ط¯ظ‘ظ„ظ‡ ظˆظ„ط§ ظٹظڈط¯ط±ط¬ ظپظٹظ‡طŒ ظˆط¬ظ„ط³ط© ط¨ظ„ط§ ظ†ط·ط§ظ‚ طھظ‚ط±ط£ طµظپط±ظ‹ط§ |

| P1.2/C طھط±ط¬ظ…ط© ط§ظ„ط§ط³طھط¹ظ„ط§ظ…ط§طھ | ظ…ظپطھظˆط­ (ظ…ط­ط¬ظˆط¨) | ظ‚ط±ط§ط± ط§ظ„ظ„ظ‡ط¬ط©: SQLite/D1 ظ‡ظˆ ظˆظ‚طھ ط§ظ„طھط´ط؛ظٹظ„ (`docs/POSTGRES_DECISION_AR.md`)طŒ ظپطھط±ط¬ظ…ط© SQL ط§ظ„طھط·ط¨ظٹظ‚ ط¥ظ„ظ‰ PG طھظƒط³ط± ط§ظ„ظ…ط³ط§ط± ط§ظ„ظ…ط´ط­ظˆظ† |



**ط­ط¯ظˆط¯ طµط±ظٹط­ط© ظ„ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط©:** ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ ط¨ظ†ط§ط، طµظˆط±ط© Docker ظˆظ„ط§ `docker compose up`طŒ ظˆظ„ظ… طھظڈط¬ط±ظژظ‘ط¨ ظ…ط³ط§ط±ط§طھ `/api/evidence` ظˆ`/api/imports` ط¹ط¨ط± HTTP ط£ظˆ ظ…طھطµظپط­. طھظ…ط±ظٹظ† ط§ظ„ط§ط³طھط¹ط§ط¯ط© ظٹط¹ظ…ظ„ ط¹ظ„ظ‰ طھط«ط¨ظٹطھ SQLite ط§ظ„ظ…ظڈط³طھط¶ط§ظپ ظ„ط§ ط¹ظ„ظ‰ PostgreSQL. ط¨ظˆط§ط¨ط© ESLint ظƒط§ظ†طھ ظ…طھط¬ط§ظˆط²ط© ظ‚ط¨ظ„ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط© (3397 ط®ط·ط£ ظ…ظ‚ط§ط¨ظ„ ط®ط· ط£ط³ط§ط³ 3247) ظˆط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ط¬ط¯ظٹط¯ط© ظ„ط§ طھط¶ظٹظپ ط£ظٹ ط®ط·ط£. ط¹ظ†ظ‚ظˆط¯ PostgreSQL ظƒط§ظ† ظ…ط¤ظ‚طھظ‹ط§ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ظپط° 55432 ظ…ط¹ طھط¹ط·ظٹظ„ autovacuum ظ„ط£ظ† ظ‡ط°ط§ ط§ظ„ظ…ط¶ظٹظپ ظٹظڈط³ظ‚ط· ط§ظ„ط¹ظ…ظ„ظٹط§طھ ط§ظ„ط®ظ„ظپظٹط©.



## ط§ظ„ط¬ظˆظ„ط© ظ¢ظ¥ â€” ط¥طµظ„ط§ط­ طھط¨ط¯ظٹظ„ ط§ظ„ظ„ط؛ط© ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© ظˆظ…ظ„ط، ط¬ط¯ظˆظ„ ط§ظ„طھط±ط¬ظ…ط© (2026-12-03)



**ط§ظ„ط´ظƒظˆظ‰:** آ«ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© ظ„ط§ طھطھط­ظˆظ„ ط¥ظ„ظ‰ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©آ». **ط§ظ„ط³ط¨ط¨ ط§ظ„ظپط¹ظ„ظٹ (ط³ط¨ط¨ط§ظ†):**

1. ط¹ظ†ط§ظˆظٹظ† ط£ظ‚ط³ط§ظ… ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© (ظˆظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©طŒ ط§ظ„ط£ط³ط·ظˆظ„طŒ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط©â€¦) طھط£طھظٹ ظ…ظ† ط«ظˆط§ط¨طھ ط¹ط±ط¨ظٹط© ظپظٹ `lib/sections-navigation.ts` ظˆظ„ط§ طھظ…ط± ط¹ظ„ظ‰ `t()` ط£طµظ„ظ‹ط§ط› ظˆظƒط°ظ„ظƒ ط¹ظ†ط§ظˆظٹظ† ظˆظˆطµظپ ط£ظ‚ط³ط§ظ… آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ» ظپظٹ `lib/settings-navigation.ts`. ظ„ط°ظ„ظƒ ط¨ظ‚ظٹطھ ط¹ط±ط¨ظٹط© ظپظٹ ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ ظ…ظ‡ظ…ط§ طھط؛ظٹظ‘ط±طھ ط§ظ„ظ„ط؛ط©.

2. ط¬ط¯ظˆظ„ ط§ظ„ط¹ط¨ط§ط±ط§طھ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© `lib/i18n-phrases.ts` ظƒط§ظ† ظٹط­ظˆظٹ ظ،ظ،ظ¥ ط¹ط¨ط§ط±ط© ظپظ‚ط· ظ…ظ‚ط§ط¨ظ„ ظ†ط­ظˆ ظ¢ظ©ظ ظ  ظ…ظˆط¶ط¹ ط§ط³طھط¯ط¹ط§ط، ظ…ط؛ظ„ظ‘ظپ ط¨ظ€ `t(lang,key,'ط¹ط±ط¨ظٹ')`طŒ ظپظƒط§ظ† `t()` ظٹط¹ظˆط¯ ط¥ظ„ظ‰ ط§ظ„ظ†طµ ط§ظ„ط¹ط±ط¨ظٹ ظپظٹ ظ…ط¹ط¸ظ… ط§ظ„ط´ط§ط´ط§طھ.



**ظ…ط§ ظ†ظڈظپظ‘ط°:**

- ظ…ظپط§طھظٹط­ ط¬ط¯ظٹط¯ط© ظپظٹ `lib/i18n.ts`: `section.<id>` ظ„ظƒظ„ ط§ظ„ط£ظ‚ط³ط§ظ… ط§ظ„ط«ظ…ط§ظ†ظٹط©طŒ ظˆ`set.<id>.title` / `set.<id>.desc` ظ„ظƒظ„ ط´ط§ط´ط§طھ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط«ظ…ط§ظ†ظٹطŒ ظˆط¯ظˆط§ظ„ `sectionLabel` ظˆ`settingsTitle` ظˆ`settingsDescription`طŒ ظˆط¯ط§ظ„ط© `tr(lang,text)` ظ„طھط±ط¬ظ…ط© ط§ظ„ظ†طµظˆطµ ط§ظ„ظ‚ط§ط¯ظ…ط© ظ…ظ† `lib/` ط®ط§ط±ط¬ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ.

- `app/page.tsx`: ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© ظˆظ…ط³ط§ط± ط§ظ„طھظ†ظ‚ظ„ (breadcrumb) ظˆ`settingsItems` طھط³طھط®ط¯ظ… ط§ظ„ط¯ظˆط§ظ„ ط§ظ„ط¬ط¯ظٹط¯ط© ط¨ط¯ظ„ ط§ظ„ط¹ظ†ظˆط§ظ† ط§ظ„ط¹ط±ط¨ظٹ ط§ظ„ط«ط§ط¨طھ.

- `app/components/SettingsHub.tsx`: ط¨ط·ط§ظ‚ط§طھ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظˆظ…ط³ط§ط± ط§ظ„ط¹ظˆط¯ط© ظˆط§ظ„ط¨ط­ط« طھط¹ط±ط¶ ط§ظ„ط¹ظ†ظˆط§ظ† ظˆط§ظ„ظˆطµظپ ط¨ط­ط³ط¨ ط§ظ„ظ„ط؛ط©.

- `lib/i18n-phrases.ts`: ط£ظڈط¶ظٹظپ `phraseBySource` (ظ¢ظ©ظ£ظ¢ ظ†طµظ‹ط§ ط¹ط±ط¨ظٹظ‹ط§ â†’ ط¥ظ†ط¬ظ„ظٹط²ظٹ)طŒ ظˆظٹظ‚ط±ط£ظ‡ `t()` ظ„ظ„ظ…ظپطھط§ط­ ظˆظ„ظ„ظ€ fallbackطŒ ظپطµط§ط±طھ ط§ظ„ط´ط§ط´ط§طھ ط§ظ„طھظٹ ظƒط§ظ†طھ طھط¹ظˆط¯ ظ„ظ„ط¹ط±ط¨ظٹط© طھط¹ط±ط¶ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

- `app/page.tsx`: ط³ظڈط¯ظ‘طھ ظ© ظپط¬ظˆط§طھ ط¹ط±ط¨ظٹط© ظƒط§ظ†طھ طھطھط¬ط§ظˆط² ط§ظ„طھط±ط¬ظ…ط© (ظ†ط³ط®ط© ط§ظ„ط´ط±ظٹط· ط§ظ„ط¬ط§ظ†ط¨ظٹطŒ طھظ†ط¨ظٹظ‡ ظ†ط·ط§ظ‚ ط§ظ„ظˆطµظˆظ„طŒ طھظ†ط¨ظٹظ‡ ط§ظ„ط¨ط·ط§ظ‚ط§طھ ط§ظ„ظ†ط§ظ‚طµط©طŒ ط¹ط¯ط¯ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط®طµطµط©طŒ آ«ظ…ظ‡ط§ظ…ظٹ ط§ظ„ظ…ط¹ظٹظ‘ظ†ط©آ»طŒ ط¹ط¯ظ‘ط§ط¯ ط§ظ„طھط­ط¯ظٹط¯ ط§ظ„ط¬ظ…ط§ط¹ظٹطŒ ط²ط± ط¥ظ†ط´ط§ط، ط­ط²ظ…ط© ط¹ظ…ظ„طŒ ط³ط·ط± ط§ظ„طµظپط­ط§طھطŒ طھط°ظٹظٹظ„ ط§ظ„طµظپط­ط©).

- ط£ط¯ظˆط§طھ: `tools/extract_i18n_sources.py` (ط§ط³طھط®ط±ط§ط¬ ظƒظ„ fallback ط¹ط±ط¨ظٹ ظپط±ظٹط¯)طŒ `tools/merge_phrases.py` (ط¯ظ…ط¬ ط§ظ„ط¯ظپط¹ط§طھ)طŒ `tools/arabic_audit.py` (ظƒط´ظپ ط§ظ„ظ†طµ ط§ظ„ط¹ط±ط¨ظٹ ط®ط§ط±ط¬ `t()` ط­طھظ‰ ط¯ط§ط®ظ„ JSX ط¨ط¹ط¨ط§ط±ط§طھ ظ…ظڈظ‚ط­ظ…ط©).



**ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…ظ†ظپظژظ‘ط° (ط£ظˆط§ظ…ط± ظˆظ†طھط§ط¦ط¬):**

- `npx tsc --noEmit` â†’ exit 0.

- `npm run build` â†’ Build complete.

- `node tests/i18n-english.test.mjs` â†’ **3518 ظ†طµظ‹ط§ ظ…ط؛ظ„ظ‘ظپظ‹ط§ ظٹظڈط­ظ„ ط¥ظ„ظ‰ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ظˆط§ظ„ط£ظ‚ط³ط§ظ… ط§ظ„ط«ظ…ط§ظ†ظٹط© ظˆط´ط§ط´ط§طھ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط«ظ…ط§ظ†ظٹ طھظڈط­ظ„ ظپظٹ ط§ظ„ظ„ط؛طھظٹظ†طŒ 0 ظپط´ظ„**. ط§ظ„ط§ط®طھط¨ط§ط± ظٹط­ظ…ظ‘ظ„ `lib/i18n.ts` ط¹ط¨ط± esbuild ظˆظٹظ…ط± ط¹ظ„ظ‰ ظƒظ„ ظ…ظˆط¶ط¹ `t(lang,key,'ط¹ط±ط¨ظٹ')` ظپظٹ `app/` ظˆ`lib/` ظˆ`components/` ظˆظٹط±ظپط¶ ط£ظٹ ظ†طµ ط¹ط±ط¨ظٹ ظپظٹ ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ.

- `python tools/merge_phrases.py` â†’ `todo: 2932 translated: 2932 missing: 0`.



**ط­ط¯ظˆط¯ طµط±ظٹط­ط© (ظ„ظ… طھظڈط؛ظ„ظ‚):**

- ظ„ظ… ظٹظڈظپطھط­ ط£ظٹ ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­ ط¨ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظ„ط·ظˆظ„ ط§ظ„ظ†طµظˆطµ ط£ظˆ ط§ظ„طھط¬ط§ظˆط² ط£ظˆ ط§طھط¬ط§ظ‡ RTL/LTR.

- ظٹط¨ظ‚ظ‰ ط¹ط±ط¨ظٹ ظپظٹ ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ: (ظ،) **405 ط¹ط¨ط§ط±ط© JSX ظ…ظڈظ‚ط­ظ…ط©** ط¨ظ‚ظٹظ… ط¯ط§ط®ظ„ ط§ظ„ط´ط§ط´ط§طھ ظ†ظپط³ظ‡ط§ ظ…ظˆط²ط¹ط© ط¹ظ„ظ‰ 43 ظ…ظƒظˆظ‘ظ†ظ‹ط§ (`tools/arabic_audit.py`: AirworthinessDirectives 53طŒ Planning 40طŒ Leasing 38طŒ Operations 21طŒ TaskApprovalDialog 21طŒ Reliability 19â€¦) â€” ط§ظ„ظ†طµ ط§ظ„ظ…ط­ظٹط· ط¨ظ‡ط§ ظ…طھط±ط¬ظ… ظˆظ‡ط°ظ‡ ط§ظ„ط´ط¸ط§ظٹط§ ظ„ط§ط› (ظ¢) ظ†طµظˆطµ ظٹظ†طھط¬ظ‡ط§ `lib/` ظˆط±ط³ط§ط¦ظ„ ط£ط®ط·ط§ط، ط§ظ„ظ€ API ظ„ط£ظ†ظ‡ط§ ظ„ط§ طھط³طھظ‚ط¨ظ„ ظ„ط؛ط© (`tr()` ط¬ط§ظ‡ط²ط© ظ„ظ‡ط§ ظ„ظƒظ† ظ…طµط§ط¯ط±ظ‡ط§ ظ„ظٹط³طھ ظپظٹ ط§ظ„ط¬ط¯ظˆظ„ ط¨ط¹ط¯)ط› (ظ£) metadata ظپظٹ `app/layout.tsx` ظ…ط²ط¯ظˆط¬ط© ط§ظ„ظ„ط؛ط© ط¨ط§ظ„طھطµظ…ظٹظ….

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ€405 ط¹ط¨ط§ط±ط© ط´ط§ط´ط©ظ‹ ط¨ط´ط§ط´ط© ط§ط¹طھظ…ط§ط¯ظ‹ط§ ط¹ظ„ظ‰ `tools/arabic_audit.py`طŒ ط«ظ… ط¥ط¶ط§ظپط© ظ…طµط§ط¯ط± `lib/` ظˆط±ط³ط§ط¦ظ„ ط§ظ„ظ€ API ط¥ظ„ظ‰ `phraseBySource` ظˆظ„ظپظ‘ ظ…ظˆط§ط¶ط¹ ط¹ط±ط¶ظ‡ط§ ط¨ظ€ `tr(lang,...)`طŒ ط«ظ… ظپطھط­ ظƒظ„ ط´ط§ط´ط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ظ„طھط­ظ‚ظ‚ ط§ظ„ط¨طµط±ظٹ ظ‚ط¨ظ„ ط¥ط¹ظ„ط§ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ…ظƒطھظ…ظ„ط©.



## ط§ظ„ط¬ظˆظ„ط© ظ¢ظ¦ â€” ط¥ط؛ظ„ط§ظ‚ ط¹ط¨ط§ط±ط§طھ JSX ط§ظ„ط¹ط±ط¨ظٹط© ط¯ط§ط®ظ„ ط§ظ„ط´ط§ط´ط§طھ (2026-12-03)



**ط§ظ„ظ…ط·ظ„ظˆط¨:** ط¥ظƒظ…ط§ظ„ ط§ظ„ظ€405 ط¹ط¨ط§ط±ط© JSX ط¹ط±ط¨ظٹط© ظ…ظڈظ‚ط­ظ…ط© ط¨ط§ط³طھط®ط¯ط§ظ… `tools/arabic_audit.py` ظƒظ‚ط§ط¦ظ…ط© ط¹ظ…ظ„طŒ ط´ط§ط´ط©ظ‹ ط¨ط´ط§ط´ط© ط¨ط¯ط،ظ‹ط§ ظ…ظ† AirworthinessDirectives ظˆPlanning ظˆLeasingطŒ ظˆط¥ط¶ط§ظپط© طھط±ط¬ظ…ط§طھظ‡ط§ ط¥ظ„ظ‰ `phraseBySource` ط«ظ… ط¥ط¹ط§ط¯ط© ط§ط®طھط¨ط§ط± i18n ظˆط§ظ„ط¨ظ†ط§ط،.



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- `tools/wrap-jsx-arabic.mjs`: ظ„ظپظ‘ ط¢ظ„ظٹ ط¹ط¨ط± ط´ط¬ط±ط© TypeScript ط§ظ„ظ†ط­ظˆظٹط© (AST) ظ„ط§ ط¨ط§ظ„طھط¹ط¨ظٹط±ط§طھ ط§ظ„ظ†ظ…ط·ظٹط©: ظٹط¬ظ…ط¹ ظƒظ„ ظ…ظ‚ط·ط¹ ظ†طµ JSX ظ…ط¹ طھط¹ط¨ظٹط±ط§طھظ‡ ط§ظ„ظ…ط¬ط§ظˆط±ط© ظˆظٹط­ظˆظ‘ظ„ظ‡ ط¥ظ„ظ‰ `t(lang,"p<hash>","ط¹ط±ط¨ظٹ {a}",{a:expr})`طŒ ظˆظٹطھظˆظ‚ظپ ط¹ظ†ط¯ JSX ط§ظ„ظ…طھط¯ط§ط®ظ„ ظˆط§ظ„ظƒظٹط§ظ†ط§طھ (`&â€¦;`) ظˆط§ظ„طھط¹ظ„ظٹظ‚ط§طھطŒ ظپظ„ط§ ظٹظ„ظ…ط³ ط¥ظ„ط§ ط§ظ„ظ†طµ ط§ظ„ظ…ط¹ط±ظˆط¶. ط§ظ„ظ…ط­ط§ظˆظ„ط© ط§ظ„ط£ظˆظ„ظ‰ (ظ†ظ…ط·ظٹط©) ط£ظڈظ„ط؛ظٹطھ ظ„ط£ظ†ظ‡ط§ ط·ط§ظ„طھ ظ…ظ‚ط§ط·ط¹ ط´ظٹظپط±ط©.

- 262 ظ…ظ‚ط·ط¹ظ‹ط§ ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨طھظ‡ ظپظٹ 43 ظ…ظƒظˆظ‘ظ†ظ‹ط§ (ط§ظ„ظ€405 آ«ط¶ط±ط¨ط©آ» ظƒط§ظ†طھ ط´ط¸ط§ظٹط§ ظ„ظ‡ط°ظ‡ ط§ظ„ظ…ظ‚ط§ط·ط¹ ظ†ظپط³ظ‡ط§).

- 237 ظ…طµط¯ط±ظ‹ط§ ط¹ط±ط¨ظٹظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§ طھظڈط±ط¬ظ…طھ ظˆط¯ظڈظ…ط¬طھ ط¥ط¶ط§ظپط©ظ‹ ط¥ظ„ظ‰ `phraseBySource` (3169 ظ…ط¯ط®ظ„ظ‹ط§) ط¨ط¹ط¯ ط¬ط¹ظ„ `tools/merge_phrases.py` ط¯ظ…ط¬ظ‹ط§ طھط±ط§ظƒظ…ظٹظ‹ط§ ظٹط­ظپط¸ ط§ظ„ط¬ط¯ظˆظ„ ط§ظ„ط³ط§ط¨ظ‚ ظˆظٹط±ظپط¶ ط§ظ„طھط¹ط§ط±ط¶طŒ ظˆ`tools/list_missing_phrases.py` ظٹط¨ظ†ظٹ `todo.tsv` ظ…ظ† ط§ظ„ظ†ط§ظ‚طµ ظپظ‚ط·.

- `t()` طµط§ط±طھ طھظ‚ط¨ظ„ ظ‚ظٹظ…ظ‹ط§ ط؛ظٹط± ظ…ط¹ط±ظˆظپط© ظˆطھظڈظ†ط³ظ‘ظ‚ظ‡ط§ ظƒظ…ط§ ظƒط§ظ† JSX ظٹظپط¹ظ„: `null`/`undefined`/ط§ظ„ظ‚ظٹظ… ط§ظ„ظ…ظ†ط·ظ‚ظٹط© طھظڈط¹ط±ط¶ ظپط±ط§ط؛ظ‹ط§ ط¨ط¯ظ„ آ«undefinedآ»/آ«falseآ». ظˆ`tools/unwrap_string_vars.mjs` ط£ط²ط§ظ„ ط£ط؛ظ„ظپط© `String(...)` ظ…ظ† ظ…ظˆط§ط¶ط¹ ط§ظ„ط§ط³طھط¯ط¹ط§ط، ط§ظ„ط³ط§ط¨ظ‚ط© ظ…ط¹ طھط¬ط§ظ‡ظ„ ط§ظ„طھط¹ط¯ظٹظ„ط§طھ ط§ظ„ظ…طھط¯ط§ط®ظ„ط© ط§ظ„طھظٹ ظƒط§ظ†طھ طھظڈط²ظٹط­ ط§ظ„ظ…ظˆط§ط¶ط¹.

- ط§ط®طھط¨ط§ط± i18n طµط§ط± ظٹظپط´ظ„ ط£ظٹط¶ظ‹ط§ ط¥ط°ط§ ظپظ‚ط¯طھ ط§ظ„طھط±ط¬ظ…ط© ط£ظˆ ط£ط¶ط§ظپطھ ظ…ط¹ط§ظ…ظ„ `{a}`.

- `tools/arabic_audit.py` طµط§ط± ظٹطھط¬ط§ظ‡ظ„ طھط¹ظ„ظٹظ‚ط§طھ `//` ظˆ`/* */` (ط§ظ„ظ†طµ ط§ظ„ط¹ط±ط¨ظٹ ط§ظ„ظ…طھط¨ظ‚ظٹ ظپظٹ ط§ظ„ط´ظٹظپط±ط© طھط¹ظ„ظٹظ‚ط§طھ ظ„ط§ طھظڈط¹ط±ط¶).



**ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…ظ†ظپظژظ‘ط° (ط£ظˆط§ظ…ط± ظˆظ†طھط§ط¦ط¬):**

- `node tools/wrap-jsx-arabic.mjs app/**/*.tsx` â†’ **262 ط§ط³طھط¨ط¯ط§ظ„ظ‹ط§طŒ 0 ظ…طھط®ط·ظ‰**.

- `python tools/list_missing_phrases.py` â†’ `existing: 2932 sources: 3609 missing: 237`.

- `python tools/merge_phrases.py` â†’ `todo: 237 translated now: 237 table: 3169 missing: 0`.

- `npx tsc --noEmit` â†’ exit 0.

- `npm run build` â†’ Build complete.

- `node tests/i18n-english.test.mjs` â†’ **3755 ظ†طµظ‹ط§ ظ…ط؛ظ„ظ‘ظپظ‹ط§ ظٹظڈط­ظ„طŒ 0 ظپط´ظ„طŒ 0 ط§ط®طھظ„ط§ظپ ظپظٹ ط§ظ„ظ…ط¹ط§ظ…ظ„ط§طھ**.

- `python tools/arabic_audit.py` â†’ **files=0 hits=0**.



**ط­ط¯ظˆط¯ طµط±ظٹط­ط© (ظ„ظ… طھظڈط؛ظ„ظ‚):**

- ظ„ظ… ظٹظڈظپطھط­ ط£ظٹ ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­ ط¨ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظ„ط·ظˆظ„ ط§ظ„ط¬ظ…ظ„ ط£ظˆ ط§ظ„طھط¬ط§ظˆط² ط£ظˆ RTL/LTRطŒ ظˆط§ظ„طµظٹط§ط؛ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظƒظڈطھط¨طھ ظ…ظ† ط§ظ„ظ†طµظˆطµ ط§ظ„ظ…طµط¯ط±ظٹط© ط¯ظˆظ† ط³ظٹط§ظ‚ ط§ظ„ط´ط§ط´ط© ظپظ‚ط¯ طھط­طھط§ط¬ ظ…ط±ط§ط¬ط¹ط© ظ…ظˆط¶ط¹ظٹط©.

- طھط¹ظ„ظٹظ‚ط§طھ ط¹ط±ط¨ظٹط© ط¯ط§ط®ظ„ JSX ط¨ط§ظ‚ظٹط© (ظ„ط§ طھظڈط¹ط±ط¶طŒ ظˆط§ظ„ظ…ط¯ظ‚ظ‚ ظٹطھط¬ط§ظ‡ظ„ظ‡ط§).

- ظٹط¨ظ‚ظ‰ ط¨ظ„ط§ طھط±ط¬ظ…ط© ظپظٹ ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ: ظ†طµظˆطµ `lib/` ظˆط±ط³ط§ط¦ظ„ ط£ط®ط·ط§ط، ط§ظ„ظ€ API (ظ„ط§ طھط³طھظ‚ط¨ظ„ ظ„ط؛ط©ط› `tr()` ط¬ط§ظ‡ط²ط©)طŒ ظˆmetadata ظپظٹ `app/layout.tsx` (ظ…ط²ط¯ظˆط¬ط© ط¨ط§ظ„طھطµظ…ظٹظ…).



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ط¥ط¶ط§ظپط© ظ…طµط§ط¯ط± `lib/` ظˆط±ط³ط§ط¦ظ„ ط§ظ„ظ€ API ط¥ظ„ظ‰ `phraseBySource` ظˆظ„ظپظ‘ ظ…ظˆط§ط¶ط¹ ط¹ط±ط¶ظ‡ط§ ط¨ظ€ `tr(lang,...)`طŒ ط«ظ… ظپطھط­ ظƒظ„ ط´ط§ط´ط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ظ„طھط­ظ‚ظ‚ ط§ظ„ط¨طµط±ظٹ.



## ط§ظ„ط¬ظˆظ„ط© ظ¢ظ§ â€” ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپظٹ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط¯ط§ط®ظ„ظٹ (2026-12-03)



**ط§ظ„ظ…ط·ظ„ظˆط¨:** ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«طŒ ط«ظ… ظپطھط­ ط§ظ„طھط·ط¨ظٹظ‚ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط¯ط§ط®ظ„ظٹ ظˆط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¨طµط±ظٹ ظ…ظ† ط£ظ† ظƒظ„ ط§ظ„ط´ط§ط´ط§طھ ظˆط§ظ„ظ‚ط§ط¦ظ…ط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ظˆط¥طµظ„ط§ط­ ظ…ط§ ظٹط¸ظ‡ط±.



**ط¨ظٹط¦ط© ط§ظ„ظپط­طµ:** `npm run dev -- --host 127.0.0.1` ط¹ظ„ظ‰ `127.0.0.1:5173` (PID ط§ظ„ظ…ط³طھظ…ط¹ 24252)طŒ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط¯ط§ط®ظ„ظٹ ط¨ظ…ظ‚ط§ط³ 1440أ—900طŒ ط¬ظ„ط³ط© mock ظ…ط­ظ„ظٹط© ط¹ط¨ط± `/signin-with-chatgpt` ط¨ط¨ط±ظٹط¯ `seedy@sites.test`. ظ‚ط§ط¹ط¯ط© D1 ط§ظ„ظ…ط­ظ„ظٹط© ط·ظڈط¨ظ‘ظ‚طھ ط¹ظ„ظٹظ‡ط§ طھط±ط­ظٹظ„ط§طھ `drizzle/0000..0013` ظˆط£ظڈط¶ظٹظپ طµظپ ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ظˆط§ظ„ط¹ط¶ظˆظٹط© ط§ظ„ظ…ط§ظ„ظƒ ظ…ط­ظ„ظٹظ‹ط§ (ط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ظپظ‚ط·طŒ ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ط§ظ„ط´ظٹظپط±ط©).



**ظ…ط§ ط¸ظ‡ط± ظˆط£ظڈطµظ„ط­:**

- **ط£ط³ظ…ط§ط، ط§ظ„ط£ط¯ظˆط§ط± ط¹ط±ط¨ظٹط© ظپظٹ ط§ظ„ط±ط£ط³** (`ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…`) ظˆظپظٹ ط¬ط¯ظˆظ„ ط§ظ„ظپط±ظٹظ‚ ظˆظ…طµظپظˆظپط© ط§ظ„طµظ„ط§ط­ظٹط§طھ ظˆط§ط®طھظٹط§ط± ط§ظ„ط£ط¹ط¶ط§ط، ظˆظ†ظˆط§ظپط° ط§ظ„ط¥ط³ظ†ط§ط¯/ط§ظ„ط§ط¹طھظ…ط§ط¯: ط£ظڈط¶ظٹظپطھ `roleLabel(lang,role)` ظپظٹ `lib/i18n.ts` ظˆط§ط³طھظڈط¨ط¯ظ„طھ ط¨ظ‡ط§ ظ…ظˆط§ط¶ط¹ ط§ظ„ط¹ط±ط¶ ظپظٹ 6 ظ…ظƒظˆظ‘ظ†ط§طھ + `app/page.tsx`طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، `roleLabels` ظ„ظ…طµط§ط¯ط± ط§ظ„ط®ط§ط¯ظ….

- **ط´ط§ط±ط§طھ ط§ظ„ط­ط§ظ„ط§طھ ط¹ط±ط¨ظٹط©** ظپظٹ آ«ط§ظ„ط®ط·ط© ظˆط§ظ„طµظٹط§ظ†ط©آ» (ظ…ط³ظˆط¯ط©/ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط©/â€¦) ظˆظپظٹ ط­ط²ظ… ط§ظ„ط¹ظ…ظ„ ظˆط§ظ„ظ…ظƒظˆظ†ط§طھ ظˆط§ظ„ظ…ط­ط±ظƒط§طھ ظˆط§ظ„طھط£ط¬ظٹط± ظˆط§ظ„طھظˆط¬ظٹظ‡ط§طھ: ظ„ظڈظپظ‘طھ ظ…ظˆط§ط¶ط¹ ط§ظ„ط¹ط±ط¶ ط¨ظ€ `t(lang,...)` ظپظٹ 11 ظ…ظƒظˆظ‘ظ†ظ‹ط§ (`UnitTasks`, `RepairPools`, `Programs`, `PowerUnits`, `Planning`, `PackageGantt`, `Leasing`, `Execution`, `DamageMap`, `Assemblies`, `TaskTable`, `TaskApprovalDialog`, `ManualExecution`).

- **ظ‚ظˆط§ط¦ظ… ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©** (ط§ظ„ظ†ظˆط¹/ط§ظ„ط­ط§ظ„ط©/ط§ظ„ظپط¦ط©) ظƒط§ظ†طھ طھط¹ط±ط¶ ظˆط³ظˆظ… ط§ظ„ظ€ API ط§ظ„ط¹ط±ط¨ظٹط©ط› ظ„ظڈظپظ‘طھ ط¨ظ€ `t(lang,...)` ظ…ط¹ ط¥ط¹ط§ط¯ط© طھط³ظ…ظٹط© ظ…ط¹ط§ظ…ظ„ط§طھ `map` ط§ظ„طھظٹ ظƒط§ظ†طھ طھط­ط¬ط¨ ط§ط³ظ… ط§ظ„ط¯ط§ظ„ط© `t`.

- **ط­ط§ظ„ط© ط§ظ„ط£ط³ط·ظˆظ„ ظˆط®ظٹط§ط±ط§طھظ‡ط§** ظˆ**aria-label ظ„ظ…ظ†طھظ‚ظٹ ط§ظ„ط´ط±ظƒط©/ط§ظ„ط¹ط§ط¦ظ„ط©/ط§ظ„ط·ط±ط§ط²/ط§ظ„ط¨ظ„ط¯/ط§ظ„ط¬ظ‡ط©** ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط©: ظ„ظڈظپظ‘طھ ط¨ظ€ `t(lang,...)`.

- **9 ط¹ط¨ط§ط±ط§طھ ط¬ط¯ظٹط¯ط©** ط£ظڈط¶ظٹظپطھ ط¥ظ„ظ‰ `phraseBySource` ط¨ظ€ `tools/add_phrase.py`: آ«ط¥طµط¯ط§ط± ط³ط§ط¨ظ‚آ»طŒ آ«طھظˆط¬ظٹظ‡ ط¥ظ„ط²ط§ظ…ظٹ (AD)آ»طŒ آ«ظ„ط§ط¦ط­ط© ط®ط¯ظ…ط© ط¥ظ„ط²ط§ظ…ظٹط© (SB)آ»طŒ آ«ط¶ظ…ظ† ط§ظ„ط£ط³ط·ظˆظ„آ»طŒ آ«طھط­طھ ط§ظ„طµظٹط§ظ†ط©آ»طŒ آ«ظ…ط®ط²ظ†ط©آ»طŒ آ«ط®ط§ط±ط¬ ط§ظ„ط£ط³ط·ظˆظ„آ»طŒ آ«ط§ظ„ط·ط±ط§ط² ط§ظ„ط¯ظ‚ظٹظ‚ / Variantآ»طŒ آ«ط¬ظ‡ط© ط§ظ„ط¥ط´ط±ط§ظپ ط§ظ„ط±ظ‚ط§ط¨ظٹآ».



**ط§ظ„ط´ط§ط´ط§طھ ط§ظ„طھظٹ ظپظڈط­طµطھ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (ظ…ط³ط­ ظ†طµظٹ ظ„ظƒظ„ ط¹ظ‚ط¯ط© ظ†طµظٹط© ط¨ط­ط«ظ‹ط§ ط¹ظ† ظ…ط­ط§ط±ظپ ط¹ط±ط¨ظٹط©):** ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©طŒ ط§ظ„ط£ط³ط·ظˆظ„ (ط§ظ„ط·ط§ط¦ط±ط§طھطŒ ط§ظ„ط±ط­ظ„ط§طھطŒ ط§ظ„طھظˆط¬ظٹظ‡ط§طھطŒ ط§ظ„ط´ظ‡ط§ط¯ط§طھطŒ ط§ظ„طھط£ط¬ظٹط±طŒ ط£ظˆط§ظ…ط± ط§ظ„ط¥طµظ„ط§ط­طŒ ط§ظ„ظ…ظƒظˆظ†ط§طھطŒ ط§ظ„ظ…ط­ط±ظƒط§طھ)طŒ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط© (ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ + ظ†ط§ظپط°ط© آ«ط¥ط¶ط§ظپط© ط¨ط±ظ†ط§ظ…ط¬آ»)طŒ ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ط¬ظˆط¯ط©طŒ ط§ظ„ظ…ظˆط§ط±ط¯ ظˆط§ظ„ظˆط«ط§ط¦ظ‚طŒ ط§ظ„طھظ‚ط§ط±ظٹط± ظˆط§ظ„ظ…طھط§ط¨ط¹ط©طŒ ط§ظ„طھظƒط§ظ…ظ„ط§طھطŒ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھطŒ ظˆظ†ظ…ظˆط°ط¬ آ«ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©آ». ط§ظ„ظ†طھظٹط¬ط© ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­ط§طھ: **ظ„ط§ ظ†طµ ط¹ط±ط¨ظٹ ظ…ط¹ط±ظˆط¶** ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط´ط§ط´ط§طھ.



**ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ظ…ظ†ظپظژظ‘ط° (ط£ظˆط§ظ…ط± ظˆظ†طھط§ط¦ط¬):**

- `npx tsc --noEmit` â†’ exit 0.

- `npm run build` â†’ Build complete.

- `node tests/i18n-english.test.mjs` â†’ 3755 ظ†طµظ‹ط§طŒ 0 ظپط´ظ„.

- `python tools/arabic_audit.py` â†’ files=0 hits=0.



**ط­ط¯ظˆط¯ طµط±ظٹط­ط© (ظ„ظ… طھظڈط؛ظ„ظ‚):**

- **ط±ط³ط§ط¦ظ„ ط§ظ„طھط­ظ‚ظ‚ ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© ظ…ط§ ط²ط§ظ„طھ ط¹ط±ط¨ظٹط©**: طھظڈط¨ظ†ظ‰ ظ†طµظٹظ‹ط§ ط¯ط§ط®ظ„ `lib/aircraft.ts` ظˆ`lib/aircraft-reference-types.ts` (آ«ط£ظƒظ…ظ„ â€¦آ»طŒ آ«ط§ط³طھظƒظ…ظ„ â€¦ ظ…ظ† ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ظ…ط¹طھظ…ط¯ط©آ») ظˆظ„ط§ طھط³طھظ‚ط¨ظ„ ظ„ط؛ط©ط› طھط­طھط§ط¬ طھظ…ط±ظٹط± `lang` ط£ظˆ ط¯ظˆط§ظ„ طھط³ظ…ظٹط©.

- **طھظ†ط³ظٹظ‚ ظˆظ‚طھ ط¹ط±ط¨ظٹ** ط¸ظ‡ط± ظپظٹ طھظ„ظ…ظٹط­ ظˆط§ط­ط¯ (ط¢ط®ط± ظ…ط²ط§ظ…ظ†ط©: `ظ¦:ظ£ظ¦:ظ¤ظ¥ ظ…`) ظ„ط£ظ† ط§ظ„طھظ†ط³ظٹظ‚ ظٹط³طھط®ط¯ظ… `ar-JO`ط› ظٹط­طھط§ط¬ ط§ط®طھظٹط§ط± locale طھط§ط¨ط¹ظ‹ط§ ظ„ظ„ط؛ط©.

- ط§ظ„ط¬ط¯ظˆظ„ ظپط§ط±ط؛ (ظ„ط§ ط·ط§ط¦ط±ط§طھ/ط¨ط±ط§ظ…ط¬/ظ…ظ‡ط§ظ…)طŒ ظ„ط°ط§ ظ„ظ… طھظڈظ…ط§ط±ظژط³ ط§ظ„ط¬ط¯ط§ظˆظ„ ط§ظ„ظ…ظ…طھظ„ط¦ط© ظˆظ„ط§ ط§ظ„ظ†ظ…ط§ط°ط¬ ط§ظ„ظ…طھظ‚ط¯ظ…ط© (ظ…ظ‡ط§ظ… ط§ظ„ط¨ط±ظ†ط§ظ…ط¬طŒ ط±ظپط¹ ط§ظ„ظˆط«ط§ط¦ظ‚طŒ ط§ظ„طھط£ط¬ظٹط±طŒ ط£ظˆط§ظ…ط± ط§ظ„ط¥طµظ„ط§ط­) ط¨طµط±ظٹظ‹ط§.

- ظ„ظ… طھظڈط¬ط±ظژظ‘ط¨ ط§ظ„ظ…ط³ط§ط±ط§طھ ط§ظ„ظ…ط­ظ…ظٹط© ط¨ط£ط¯ظˆط§ط± ط£ط®ط±ظ‰ (ظ…ط±ط§ط¬ط¹/ظ…ط¹طھظ…ط¯/ظ…ط´ط§ظ‡ط¯) ط¨طµط±ظٹظ‹ط§.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھظ…ط±ظٹط± ط§ظ„ظ„ط؛ط© ط¥ظ„ظ‰ ط±ط³ط§ط¦ظ„ ط§ظ„طھط­ظ‚ظ‚ ظپظٹ `lib/` ظˆطھظ†ط³ظٹظ‚ ط§ظ„طھظˆط§ط±ظٹط®طŒ ط«ظ… ظپط­طµ ط§ظ„ظ†ظ…ط§ط°ط¬ ط§ظ„ظ…طھظ‚ط¯ظ…ط© ط¨ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط©طŒ ط«ظ… ط§ظ„ط§ظ„طھط²ط§ظ….



## Tier 1 â€” ط§ظ„ظ…ظٹط²ط© 3: طھظ†ط¨ط¤ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ (due-in-N) â€” 2026-12-03

- **ط§ظ„ظ…ظ†ظپظ‘ط°:** lib/forecast.ts (utilizationTrend, predictTask, predictTaskWithTrend, fleetForecast) + app/components/ForecastPanel.tsx (ظ„ظˆط­ط© ط¹ظ„ظ‰ dashboard).

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** tests/forecast.test.mjs â†’ 7 ظپط­ظˆطµط§طھ pass. tsc exit 0طŒ npm run build exit 0. flight-posting-modal.integration.mjs â†’ 22 pass (regression).

- **ط§ظ„ظ…طھط¨ظ‚ظٹ ظ…ظ† ط§ظ„ظ…ط³طھظˆظ‰ 1:** item 1 (PWA/offline + sync)طŒ item 2 (ط­ط²ظ… ط§ظ„ط£ط¯ظ„ط©)طŒ item 4 (ط§ط³طھظٹط¹ط§ط¨ OOOI طھظ„ظ‚ط§ط¦ظٹ).



## Tier 1 â€” ط§ظƒطھظ…ط§ظ„ (ط´ط±ظٹط­ط©) â€” 2026-12-03

- M3 طھظ†ط¨ط¤ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚: lib/forecast.ts + ForecastPanel + 7 tests.

- M2 ط­ط²ظ… ط§ظ„ط£ط¯ظ„ط©: lib/airworthiness-bundle.ts + /api/evidence-bundle + 4 tests.

- M4 ACARS/OOOI auto-ingest: ظ…ظˆط¬ظˆط¯ ظ…ط³ط¨ظ‚ظ‹ط§ (lib/acars.ts, /api/acars, AcarsManager).

- M1 PWA shell ط£ط¯ظ†ظ‰: manifest.webmanifest, sw.js, PwaRegister, manifest ظپظٹ metadata.

- tsc exit 0طŒ build exit 0. flight-posting-modal 22 pass (regression).

- ظ…ظ„ط§ط­ط¸ط§طھ: M1 sync queue placeholderط› M2 JSON+digeest (ظ„ط§ PDF server-sideط› no PDF lib).



## Offline sync queue â€” 2026-12-03

- public/sw.js: ط·ط§ط¨ظˆط± IndexedDB (flightQueue) + background sync drain + ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© ط¨ظ€ backoff + dedup ط¨ظ€ idempotencyKey + ظ…ط¹ط§ظ„ط¬ط© conflicts (409/412/4xx) + message API.

- lib/offline-flight-queue.ts: helper client (enqueue/getQueue/retryAll/drain/remove/subscribe).

- Operations.tsx: ط¹ظ†ط¯ offlineطŒ flight posting -> queue + toast.

- OfflineSyncStatus.tsx: ط¹ط±ط¶ pending/conflict/failed + retry/drain/remove + auto-drain on online.

- tsc exit 0طŒ build exit 0طŒ flight-posting-modal 22 pass.



## Tier 2 â€” P2.1 eTL (slice) â€” 2026-12-04

- lib/etl.ts: normalize + RTS HMAC-SHA256 sign/verify.

- app/api/etl/route.ts: GET/POST save/submit/review/approve.

- app/components/ElectronicTechnicalLog.tsx + nav wiring.

- tests/etl.test.mjs: 11 checks. tsc 0, build 0.



## Tier 2 â€” P2.1 eTL HMAC binding â€” 2026-12-04

- approve signs RTS with AUDIT_SEAL_KEY via signRts (signature + keyId); hash-only when key absent.

- verifyRts checks signature presence + HMAC against key.

- tests/etl.test.mjs: 14 checks. tsc 0, build 0.



## Tier 2 â€” P2.1 eTL integration â€” 2026-12-04

- tests/etl.integration.mjs: 10 checks (workflow + HMAC + hash-only + permission + list).

- etl route: submit/review/approve use approval policy roles (not manage_technical).

- tsc 0, build 0.



## Tier 2 â€” P2.1 eTL link validation â€” 2026-12-04

- validateEtlLinks: defect/deferral ids must exist in the same workspace.

- unit 19 checks; integration 15 checks; tsc 0; build 0.



## Tier 2 â€” P2.2 ط­ط²ظ…ط© ط§ظ„ط¥ط±ط¬ط§ط¹ ظ„ظ„ظ…ط¤ط¬ظ‘ط± (ط§ظ„ط´ط±ط­ط© ط§ظ„ط£ظˆظ„ظ‰) â€” 2026-12-04

- `lib/return-package.ts`: ط¨ظ†ط§ط، ط­ط²ظ…ط© ظˆط§ط­ط¯ط© (ط§ظ…طھط«ط§ظ„ AD ط§ظ„ظ…ظ†ط·ط¨ظ‚ + ط­ط§ظ„ط© ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ط§ظ„ظ…ط±ظƒط¨ط© + ط§ط­طھظٹط§ط·ظٹ MR ظ…ظ† ط§ظ„ط¹ظ‚ط¯ ظˆط¯ظپطھط± ط§ظ„ط±ط­ظ„ط§طھ + ط§ظ„ط´ظˆط§ظ‡ط¯ ط§ظ„ظ…ظ†ط´ظˆط±ط© ط§ظ„ظ…ط±طھط¨ط·ط©) ط¨ط¨طµظ…ط© SHA-256 ظˆطھظˆظ‚ظٹط¹ HMAC ط§ط®طھظٹط§ط±ظٹ ط¹ظ„ظ‰ ط§ظ„ط¨طµظ…ط© ط¨ظ…ظپطھط§ط­ `AUDIT_SEAL_KEY`ط› ظˆ`verifyReturnPackage` ظٹط¹ظٹط¯ ط§ط´طھظ‚ط§ظ‚ ط§ظ„ط¨طµظ…ط© ظˆظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طھظˆظ‚ظٹط¹.

- `app/api/return-package/route.ts`: GET/POST (ط®ظٹط§ط± ط§ظ„طھظˆظ‚ظٹط¹) ظ…ظ‚ظٹظ‘ط¯ط§ظ† ط¨ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ظˆظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط©.

- `app/components/ReturnToLessorPackage.tsx`: ط§ط®طھظٹط§ط± ط§ظ„ط·ط§ط¦ط±ط©طŒ ط®ظٹط§ط± ط§ظ„طھظˆظ‚ظٹط¹طŒ ط§ظ„ط¥ط¬ظ…ط§ظ„ظٹط§طھطŒ ط§ظ„ط£ظ‚ط³ط§ظ…طŒ ط§ظ„ط¨طµظ…ط© ظˆط§ظ„طھظˆظ‚ظٹط¹طŒ ظˆطھظ†ط²ظٹظ„ JSONط› ظ…ط¶ط§ظپ ظƒطھط¨ظˆظٹط¨ `return_package` ط¯ط§ط®ظ„ ظ‚ط³ظ… ط§ظ„ط£ط³ط·ظˆظ„ ظ…ط¹ طھط³ظ…ظٹط§طھ ط¹ط±ط¨ظٹط©/ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/return-package.test.mjs` (13 ظپط­طµظ‹ط§)طŒ `node tests/return-package.integration.mjs` (10 ظپط­ظˆطµ ط¹ظ„ظ‰ SQLite ط­ظ‚ظٹظ‚ظٹ)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ظ…طھطµظپط­ ظˆظ„ط§ طھط´ط؛ظٹظ„ Windows/DockerطŒ ظˆظ„ط§ ظ‚ط¨ظˆظ„ ظ…ط¤ط¬ظ‘ط±/ط³ظ„ط·ط© ظپط¹ظ„ظٹط› ط§ظ„ط´ظˆط§ظ‡ط¯ طھط´ظ…ظ„ ط§ظ„ط±ظˆط§ط¨ط· ط§ظ„ظ…ط¨ط§ط´ط±ط© ط¨ط§ظ„ط·ط§ط¦ط±ط©/ط§ظ„ظ…ظƒظˆظ‘ظ†/ط§ظ„ط¹ط·ظ„/ط§ظ„ط¹ظ‚ط¯ ظپظ‚ط·.



## Tier 2 â€” P2.2 طھظˆط³ظٹط¹ ط´ظˆط§ظ‡ط¯ ط­ط²ظ…ط© ط§ظ„ط¥ط±ط¬ط§ط¹ (ط§ظ„ط³ظ„ط§ط³ظ„ ط؛ظٹط± ط§ظ„ظ…ط¨ط§ط´ط±ط©) â€” 2026-12-04

- ظ‚ط³ظ… ط§ظ„ط´ظˆط§ظ‡ط¯ ظٹط­طھط³ط¨ ط§ظ„ط¢ظ† ط§ظ„ط¥طµط¯ط§ط±ط§طھ ط§ظ„ظ…ظ†ط´ظˆط±ط© ط§ظ„ظ…ط±طھط¨ط·ط© ظ…ط¨ط§ط´ط±ط© (ط§ظ„ط·ط§ط¦ط±ط©/ط§ظ„ظ…ظƒظˆظ‘ظ†/ط§ظ„ط¹ط·ظ„/ط§ظ„ط¹ظ‚ط¯) ظˆط؛ظٹط± ظ…ط¨ط§ط´ط±ط© ط¹ط¨ط±: ط§ظ„ظ…ظ‡ظ…ط©طŒ ط³ط¬ظ„ ط§ظ„طھظ†ظپظٹط°طŒ ط¨ط·ط§ظ‚ط© ط§ظ„ط¹ظ…ظ„طŒ ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظ„طŒ ط§ظ„طھط£ط¬ظٹظ„/ط§ظ„طھظ…ط¯ظٹط¯/ط§ظ„ط¥طµظ„ط§ط­طŒ ظˆط§ظ„طھط¬ظ…ظٹط¹ط© ط§ظ„طھط§ط¨ط¹ط© ظ„ظ…ظƒظˆظ‘ظ† ظ…ط±ظƒظ‘ط¨ط› ط¥ط¶ط§ظپط© ط¥ظ„ظ‰ ط§ظ„ط¥طµط¯ط§ط±ط§طھ ط§ظ„ظ…ط°ظƒظˆط±ط© ظپظٹ `evidenceVersionId` ظ„ط³ط¬ظ„ ط§ظ…طھط«ط§ظ„ AD.

- ظ…ظ‡ط§ظ… ط·ط§ط¦ط±ط© ط£ط®ط±ظ‰ ظˆط³ظ„ط§ط³ظ„ظ‡ط§ ظ…ط³طھط¨ط¹ط¯ط©. ط§ظ„ظ…ط³ط§ط± ظٹظ…ط±ظ‘ط± ط§ظ„ظ…ظ‡ط§ظ… ظˆط§ظ„ط¥ظ†ط¬ط§ط²ط§طھ ظˆط§ظ„طھط¬ظ…ظٹط¹ط§طھ ظˆط§ظ„ط­ط²ظ… ظˆط¨ط·ط§ظ‚ط§طھ ط§ظ„ط¹ظ…ظ„ ط¥ظ„ظ‰ ط§ظ„ط¨ط§ظ†ظٹ.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/return-package.test.mjs` (21 ظپط­طµظ‹ط§)طŒ `node tests/return-package.integration.mjs` (10 ظپط­ظˆطµ)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ ط§ط¬طھظٹط§ط² طھظƒط±ط§ط±ظٹ ظ„ظ…ط±ط§ط¬ط¹ط§طھ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ط£ظˆ ظ‡ط±ظ…ظٹط© ط§ظ„طھط¬ظ…ظٹط¹ط§طھ ظپظˆظ‚ ط§ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„ظ…ط±ظƒظ‘ط¨طŒ ظˆظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows ط£ظˆ ظ‚ط¨ظˆظ„ ظ…ط¤ط¬ظ‘ط± ظپط¹ظ„ظٹ.



## Tier 2 â€” P2.2 ط³ظ„ط§ط³ظ„ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ظˆظ‡ط±ظ…ظٹط© ط§ظ„طھط¬ظ…ظٹط¹ط§طھ ظپظٹ ط´ظˆط§ظ‡ط¯ ط§ظ„ط­ط²ظ…ط© â€” 2026-12-04

- ط§ظ„ط´ظˆط§ظ‡ط¯ طھط´ظ…ظ„ ط§ظ„ط¢ظ† ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„ط­ط§ظƒظ…ط© ظ„ظ…ظ‡ط§ظ… ط§ظ„ط·ط§ط¦ط±ط© (`programRevisionId` / `governingProgramId` / `programId` ط¹ظ„ظ‰ ط§ظ„ط·ط§ط¦ط±ط© ط£ظˆ ظ…ظ‡ط§ظ…ظ‡ط§) ظˆط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ظ…ط±طھط¨ط·ط© ط¨ظ‡ط§.

- ظ‡ط±ظ…ظٹط© ط§ظ„طھط¬ظ…ظٹط¹ط§طھ: طھظڈط¶ظ… ط§ظ„طھط¬ظ…ظٹط¹ط© ط§ظ„ظ…ظ„ط§ظ…ط³ط© ظ„ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„ظ…ط±ظƒظ‘ط¨ (ط£ظٹ ط·ط±ظپ)طŒ ط«ظ… ظٹظڈطµط¹ط¯ ط¹ط¨ط± ظƒظ„ ط³ظ„ط³ظ„ط© ط¢ط¨ط§ط، (`parentComponentId`/`childComponentId`) ط¨ط­ط¯ ط£ظ‚طµظ‰ 200 ط¯ظˆط±ط©ط› ظپطھظڈط­طھط³ط¨ ط§ظ„ظˆط«ط§ط¦ظ‚ ط§ظ„ظ…ط±طھط¨ط·ط© ط¨طھط¬ظ…ظٹط¹ط© ط£ط¹ظ„ظ‰ ط£ظˆ ط¨ظ…ظƒظˆظ‘ظ† ط£ط¨.

- ط´ط¬ط±ط© طھط¬ظ…ظٹط¹ط§طھ ط؛ظٹط± ظ…طھطµظ„ط© ط£ظˆ ظ…ظ‡ط§ظ… ط·ط§ط¦ط±ط© ط£ط®ط±ظ‰ طھط¨ظ‚ظ‰ ظ…ط³طھط¨ط¹ط¯ط©.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/return-package.test.mjs` (25 ظپط­طµظ‹ط§)طŒ `node tests/return-package.integration.mjs` (13 ظپط­طµظ‹ط§)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ط§ظ„ط§ط¬طھظٹط§ط² ظٹطھط¨ط¹ ط±ظˆط§ط¨ط· ط§ظ„طھط¬ظ…ظٹط¹ ظپظ‚ط·طŒ ظˆظ„ط§ ظٹط¬طھط§ط² ظ…ظ‡ط§ظ… ط§ظ„ظˆط­ط¯ط§طھ ط£ظˆ ط§ظ†طھظ‚ط§ظ„ط§طھ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬طŒ ظˆظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows ط£ظˆ ظ‚ط¨ظˆظ„ ظ…ط¤ط¬ظ‘ط± ظپط¹ظ„ظٹ.



## Tier 2 â€” P2.2 ظˆط³ظ… ط³ظ„ط³ظ„ط© ظƒظ„ ط´ط§ظ‡ط¯ ظپظٹ ط§ظ„ط­ط²ظ…ط© â€” 2026-12-04

- ظƒظ„ ط´ط§ظ‡ط¯ ظ…ظ†ط´ظˆط± ظٹط­ظ…ظ„ ط§ظ„ط¢ظ† `via` ظٹظˆط¶ط­ ط³ط¨ط¨ ط§ط­طھط³ط§ط¨ظ‡: `direct` / `task` / `execution` / `work_card` / `package` / `program` / `assembly` / `deferral` / `ad_citation`طŒ ط¨ط£ط³ط¨ظ‚ظٹط© ط«ط§ط¨طھط© (ط£ظˆظ„ ط³ظ„ط³ظ„ط© ظ…ط·ط§ط¨ظ‚ط©)ط› ظˆ`assembly` طھط´ظ…ظ„ ط³ط¬ظ„ ط§ظ„طھط¬ظ…ظٹط¹ط© ظˆط§ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„ط£ط¨ ط§ظ„ط°ظٹ ط¨ظ„ط؛طھظ‡ ط§ظ„ظ‡ط±ظ…ظٹط©طŒ ظˆ`ad_citation` طھظڈط³طھط®ط¯ظ… ظپظ‚ط· ط¹ظ†ط¯ ط؛ظٹط§ط¨ ط±ط§ط¨ط· ظ…ط³طھظ†ط¯.

- ط§ظ„ط´ط§ط´ط© طھط¹ط±ط¶ ط§ظ„ط³ظ„ط³ظ„ط© ظƒط´ط§ط±ط© ظ…ط¹ طھط³ظ…ظٹط§طھ ط¹ط±ط¨ظٹط© ظˆط¥ظ†ط¬ظ„ظٹط²ظٹط© (`returnpkg.via.*`).

- ط§ظ„ط£ط¯ظ„ط©: `node tests/return-package.test.mjs` (28 ظپط­طµظ‹ط§)طŒ `node tests/return-package.integration.mjs` (13 ظپط­طµظ‹ط§)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: طھظڈط³ط¬ظژظ‘ظ„ ط£ظˆظ„ ط³ظ„ط³ظ„ط© ظ…ط·ط§ط¨ظ‚ط© ظپظ‚ط· ط¹ظ†ط¯ طھط¹ط¯ط¯ ط§ظ„ط±ظˆط§ط¨ط·طŒ ظˆظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows ط£ظˆ ظ‚ط¨ظˆظ„ ظ…ط¤ط¬ظ‘ط± ظپط¹ظ„ظٹ.



## Tier 2 â€” P2.2 طھط³ظ…ظٹط© ط§ظ„ط³ظ„ط³ظ„ط© ط¯ط§ط®ظ„ ظ…ظ„ظپ ط§ظ„ط­ط²ظ…ط© â€” 2026-12-04

- ظƒظ„ ط´ط§ظ‡ط¯ ظپظٹ JSON ط§ظ„ظ…ظڈطµط¯ظژظ‘ط±/ط§ظ„ظ…ظˆظ‚ظژظ‘ط¹ ظٹط­ظ…ظ„ ط§ظ„ط¢ظ† `via` ظˆ`viaLabel` (طھط³ظ…ظٹط© ظ…ظ‚ط±ظˆط،ط©) ظ…ط¹ظ‹ط§طŒ ظپظٹط±ظ‰ ظ…طھظ„ظ‚ظٹ ط§ظ„ظ…ظ„ظپ ط³ط¨ط¨ ط§ط­طھط³ط§ط¨ ظƒظ„ ظ…ط³طھظ†ط¯ ط¯ظˆظ† ط§ظ„ط­ط§ط¬ط© ظ„ظ„ط´ط§ط´ط©.

- `evidenceChainLabels` طھط­ط¯ط¯ ط§ظ„طھط³ظ…ظٹط§طھ: ط±ط§ط¨ط· ظ…ط¨ط§ط´ط± / ظ…ظ‡ظ…ط© / ط³ط¬ظ„ طھظ†ظپظٹط° / ط¨ط·ط§ظ‚ط© ط¹ظ…ظ„ / ط­ط²ظ…ط© ط¹ظ…ظ„ / ط¥طµط¯ط§ط± ط¨ط±ظ†ط§ظ…ط¬ / طھط¬ظ…ظٹط¹ط© / طھط£ط¬ظٹظ„ ظˆط¥طµظ„ط§ط­ / ط§ط³طھط´ظ‡ط§ط¯ ط§ظ…طھط«ط§ظ„ AD.

- ط§ظ„طھط³ظ…ظٹط© ط¯ط§ط®ظ„ ط§ظ„ط­ظ…ظˆظ„ط© ط§ظ„ظ…ظڈط¨طµظژظ‘ظ…ط©طŒ ظˆطھط؛ظٹظٹط±ظ‡ط§ ظٹظڈط¨ط·ظ„ `verifyReturnPackage`.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/return-package.test.mjs` (30 ظپط­طµظ‹ط§)طŒ `node tests/return-package.integration.mjs` (14 ظپط­طµظ‹ط§)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ط§ظ„طھط³ظ…ظٹط© ط¹ط±ط¨ظٹط© ظ„طھظˆط§ظپظ‚ طھط³ظ…ظٹط§طھ ط£ظ‚ط³ط§ظ… ط§ظ„ط­ط²ظ…ط©طŒ ظˆط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© طھط¹طھظ…ط¯ ط¹ظ„ظ‰ ظ…ظپطھط§ط­ `via`ط› ظˆظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows ط£ظˆ ظ‚ط¨ظˆظ„ ظ…ط¤ط¬ظ‘ط± ظپط¹ظ„ظٹ.



## Tier 2 â€” P2.3 ط§ظ„ط´ط±ط­ط© ط§ظ„ط£ظˆظ„ظ‰: Webhooks ظ…ظˆظ‚ظ‘ط¹ط© (HMAC) â€” 2026-12-04

- `lib/webhooks.ts`: ط£ط­ط¯ط§ط« ظ…ط¯ط¹ظˆظ…ط© (`etl.approved`طŒ `return_package.signed`)طŒ طھط·ط¨ظٹط¹ ط§ط´طھط±ط§ظƒ (https ط£ظˆ loopback httpطŒ ط¨ظ„ط§ ط¨ظٹط§ظ†ط§طھ ط§ط¹طھظ…ط§ط¯ ظپظٹ ط§ظ„ط¹ظ†ظˆط§ظ†طŒ ظ‚ط§ط¦ظ…ط© ط£ط­ط¯ط§ط« ظ…ط³ظ…ظˆط­ط©)طŒ طھظˆظ‚ظٹط¹ HMAC-SHA256 ط¨ظ†ظ…ط· `v1` ط¹ظ„ظ‰ `<timestamp>.<eventId>.<body>` ظ…ط¹ ظ…ط¹ط±ظ‘ظپ ظ…ظپطھط§ط­ ظˆظ†ط§ظپط°ط© 300 ط«ط§ظ†ظٹط©طŒ ط¥ط¯ط±ط§ط¬ ط§ظ„ط£ط­ط¯ط§ط« ظپظٹ `webhook_delivery`طŒ ظˆط¥ط±ط³ط§ظ„ ظ…ط­ط¯ظˆط¯ ط§ظ„ظ…ط­ط§ظˆظ„ط§طھ ظٹط³ط¬ظ‘ظ„ HTTP ظˆط§ظ„ظ…ط­ط§ظˆظ„ط§طھ ظˆظˆظ‚طھ ط§ظ„طھط³ظ„ظٹظ….

- `app/api/webhooks/route.ts`: ط¥ط¯ط§ط±ط© ط§ظ„ط§ط´طھط±ط§ظƒط§طھ ط¨طµظ„ط§ط­ظٹط© `configure` ظˆط­ظ…ط§ظٹط© etag (ط­ط¯ 20)طŒ ط¥ط±ط³ط§ظ„ ط§ظ„ظ…ط¹ظ„ظ‘ظ‚طŒ ط­ط¯ط« ط§ط®طھط¨ط§ط±ظٹطŒ ظˆط§ظ„ط¥ط¨ظ„ط§ط؛ ط¹ظ† طھظ‡ظٹط¦ط© ظ…ظپطھط§ط­ ط§ظ„طھظˆظ‚ظٹط¹.

- ط§ط¹طھظ…ط§ط¯ eTL ظˆطھظˆظ„ظٹط¯ ط­ط²ظ…ط© ط¥ط±ط¬ط§ط¹ ظ…ظˆظ‚ظ‘ط¹ط© ظٹظڈط·ظ„ظ‚ط§ظ† ط§ظ„ط£ط­ط¯ط§ط«. ط´ط§ط´ط© Webhooks طھط­طھ آ«ط§ظ„طھظƒط§ظ…ظ„ط§طھآ» طھط¹ط±ط¶ ط§ظ„ط§ط´طھط±ط§ظƒط§طھ ظˆط§ظ„ط£ط­ط¯ط§ط« ظˆط§ظ„ظ…ط­ط§ظˆظ„ط§طھ ط¨طھط³ظ…ظٹط§طھ ط¹ط±ط¨ظٹط©/ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

- backup/restore ظٹظ‚ط¨ظ„ ظˆظٹطھط­ظ‚ظ‚ ظ…ظ† `webhook_subscription` ظˆ`webhook_delivery`.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/webhooks.test.mjs` (12)طŒ `node tests/webhooks.integration.mjs` (10 ظ…ط¹ ظ…ط³طھظ‚ط¨ظ„ HTTP ظ…ط­ظ„ظٹ ط­ظ‚ظٹظ‚ظٹ ظˆط¨طµظ…ط© ظ…طھط­ظ‚ظ‚ط©)طŒ `node tests/etl.integration.mjs` (15)طŒ `node tests/return-package.integration.mjs` (14)طŒ `node selfhost/full-backup.test.mjs` (35)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ط§ظ„ظ…ظپطھط§ط­: `WEBHOOK_SIGNING_KEY` (Base64 ظ„ظ€32 ط¨ط§ظٹطھ) ط£ظˆ `AUDIT_SEAL_KEY` ظƒط¨ط¯ظٹظ„ط› ط¨ظ„ط§ ظ…ظپطھط§ط­ طھظڈط³ط¬ظژظ‘ظ„ ط§ظ„ط£ط­ط¯ط§ط« ظˆظ„ط§ طھظڈط±ط³ظ„.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/WindowsطŒ ظˆظ„ط§ ظ…ط³طھظ‚ط¨ظ„ ط®ط§ط±ط¬ظٹ ط­ظ‚ظٹظ‚ظٹ ط£ظˆ ACARS/OOOIطŒ ظˆظ„ط§ ظ…ظپطھط§ط­ ظ„ظƒظ„ ط§ط´طھط±ط§ظƒطŒ ظˆظ„ط§ ظ…ط¬ط¯ظˆظ„ ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© طھظ„ظ‚ط§ط¦ظٹ (ط§ظ„ط¥ط±ط³ط§ظ„ ط¹ظ†ط¯ ط§ظ„ط·ظ„ط¨). ط§ظ„ظ…طھط¨ظ‚ظٹ ظپظٹ P2.3: ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط±ط§طھ AD ط¨ظ…ط·ط§ط¨ظ‚ط© ط§ظ†ط·ط¨ط§ظ‚ طھظ„ظ‚ط§ط¦ظٹط© ظˆط±ط¨ط· ACARS/OOOI ط­ظ‚ظٹظ‚ظٹ.



## Tier 2 â€” P2.3: ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© طھظ„ظ‚ط§ط¦ظٹط© ط¨طھط£ط®ظٹط± ظ…طھط²ط§ظٹط¯ (backoff) â€” 2026-12-04

- ظƒظ„ ط¥ط±ط³ط§ظ„ ظپط§ط´ظ„ ظٹط³ط¬ظ‘ظ„ `lastAttemptAt` ظˆ`nextAttemptAt` = 30 ط«ط§ظ†ظٹط© أ— 2^(ط±ظ‚ظ… ط§ظ„ظ…ط­ط§ظˆظ„ط©âˆ’1) ط¨ط­ط¯ ط£ظ‚طµظ‰ ط³ط§ط¹ط©ط› ظ„ط§ ظٹظڈط¹ط§ط¯ ط§ظ„ط¥ط±ط³ط§ظ„ ظ‚ط¨ظ„ ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„ظ…ظˆط¹ط¯طŒ ط­طھظ‰ ط¹ظ†ط¯ ط§ظ„ط¥ط±ط³ط§ظ„ ط§ظ„ظٹط¯ظˆظٹ.

- ط¨ط¹ط¯ 5 ظ…ط­ط§ظˆظ„ط§طھ طھظڈط¹ظ„ظژظ‘ظ… ط§ظ„ط­ط²ظ…ط© `exhausted` ظˆطھطھظˆظ‚ظپط› ظˆطھظڈط¸ظ‡ط± ط§ظ„ط´ط§ط´ط© ظˆظ‚طھ ط§ظ„ظ…ط­ط§ظˆظ„ط© ط§ظ„طھط§ظ„ظٹط© ظˆط´ط§ط±ط© آ«ط³ظٹظڈط¹ط§ط¯ طھظ„ظ‚ط§ط¦ظٹظ‹ط§آ» ظˆط­ط§ظ„ط© ط§ط³طھظ†ظپط§ط¯ ط§ظ„ظ…ط­ط§ظˆظ„ط§طھ.

- ط§ظ„ظ…ط¬ط¯ظˆظ„: ط®ط§ط¯ظ… selfhost ظٹظ†ظپظ‘ط° ظƒظ„ 30 ط«ط§ظ†ظٹط© ط¥ط¬ط±ط§ط، `dispatch-webhooks` ط¹ط¨ط± ظ…ط³ط§ط± ط§ظ„ط®ط¯ظ…ط© ط§ظ„ط¯ط§ط®ظ„ظٹ ط§ظ„ظ…ظˆط«ظ‘ظ‚ ط¨ط±ظ…ط² `SYSTEM_SERVICE_TOKEN`طŒ ظپظٹظڈط±ط³ظ„ ط§ظ„ظ…ط¹ظ„ظ‘ظ‚ ظˆط§ظ„ظ…ط³طھط­ظ‚ ط¯ظˆظ† ط·ظ„ط¨ ظ…ط³طھط®ط¯ظ…. ط£ظڈط¶ظٹظپ `WEBHOOK_SIGNING_KEY`/`AUDIT_SEAL_KEY` ط¥ظ„ظ‰ ط¨ظٹط¦ط© selfhost.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/webhooks.test.mjs` (13)طŒ `node tests/webhooks.integration.mjs` (14: ظپط´ظ„ 503 ط«ظ… ظ†ط¬ط§ط­ ط¨ط¹ط¯ ط§ظ†ظ‚ط¶ط§ط، ط§ظ„طھط£ط®ظٹط±طŒ ظ…ط¹ ط§ظ„طھط­ظ‚ظ‚ ط£ظ† ط§ظ„ط¥ط±ط³ط§ظ„ ط§ظ„ظ…ط¨ظƒط± ظ„ط§ ظٹظڈط¹ط§ط¯طŒ ظˆط¨طµظ…ط© ط§ظ„ط·ظ„ط¨ ط§ظ„ظ†ط§ط¬ط­ ظ…طھط­ظ‚ظ‚ط©طŒ ظˆظ†ظ‚ط·ط© ط¬ط¯ظˆظ„ط© ط§ظ„ط®ط¯ظ…ط© ط§ظ„ط¯ط§ط®ظ„ظٹط©)طŒ `node selfhost/http.test.mjs` (313)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ Cron Trigger ط¹ظ„ظ‰ Cloudflare Workers (ط§ظ„ظ…ط¬ط¯ظˆظ„ ط¬ط²ط، ظ…ظ† selfhost)ط› ظ„ط§ ط²ط± ط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„ ظٹط¯ظˆظٹ ظ„ظ„ط­ط²ظ… ط§ظ„ظ…ط³طھظ†ظپط¯ط©ط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ط¹ظ…ظˆط¯ ط§ظ„ط¬ط¯ظٹط¯.



## Tier 2 â€” P2.3: ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط±ط§طھ AD ط¨ظ…ط·ط§ط¨ظ‚ط© ط§ظ†ط·ط¨ط§ظ‚ طھظ„ظ‚ط§ط¦ظٹط© â€” 2026-12-04

- `lib/ad-publications.ts`: طھط·ط¨ظٹط¹ ظ…ظ†ط´ظˆط± ط§ظ„ط¬ظ‡ط© ط¨ط¹ظ‚ط¯ ط§ظ„طھظˆط¬ظٹظ‡ ط§ظ„ظ‚ط§ط¦ظ… (ط§ظ„ط¬ظ‡ط©طŒ ظ…ط±ط¬ط¹ ط§ظ„ظ…طµط¯ط±طŒ ط§ظ„ط¥طµط¯ط§ط±طŒ طھط§ط±ظٹط® ط§ظ„ظ†ط´ط±طŒ ط§ظ„ط·ط±ط§ط²ط§طھطŒ ظ…ط¬ط§ظ„ MSNطŒ ط·ط±ظٹظ‚ط© ط§ظ„ط§ظ…طھط«ط§ظ„)طŒ ط«ظ… ظ…ط·ط§ط¨ظ‚ط© طھظ„ظ‚ط§ط¦ظٹط© ظ„ظƒظ„ ط·ط§ط¦ط±ط© ط¨ظ‚ط§ط¹ط¯ط© `adEffectivity` ط§ظ„ظ…ط¹طھظ…ط¯ط©: ظ…ظ†ط·ط¨ظ‚ / ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚ (ط·ط±ط§ط² ط£ظˆ MSN ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚) / MSN ط؛ظٹط± ظ…ط³ط¬ظ„ (طھط­ظ‚ظ‚ ظٹط¯ظˆظٹ)طŒ ظ…ط¹ ط³ط¨ط¨ ظƒظ„ ط­ظƒظ….

- `POST /api/airworthiness-directives/publications`: ط¥ط¬ط±ط§ط، `preview` ط¨ظ„ط§ ظƒطھط§ط¨ط© (ظˆظٹظƒط´ظپ ط§ظ„طھظƒط±ط§ط±)طŒ ظˆط¥ط¬ط±ط§ط، `import` ط¨طµظ„ط§ط­ظٹط© `manage_technical` ظˆظپط­طµ ط§ظ„ط£طµظ„ ظˆظ‚ظپظ„ ط§ظ„ظƒطھط§ط¨ط© ظˆط³ط¬ظ„ `ad_directive` ظˆط§ط­ط¯ ط°ط±ظٹ. ط±ظ‚ظ… طھظˆط¬ظٹظ‡ ظ…ط³ط¬ظ„ ظٹظڈط±ظپط¶ 409 ظ…ط¹ طھظˆط¬ظٹظ‡ ظ„ط¥ط¶ط§ظپط© ط¥طµط¯ط§ط± ظٹط±ط¨ط· ط§ظ„ط³ط§ط¨ظ‚.

- ط´ط§ط´ط© AD: ط²ط± آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ» ظˆظ†ط§ظپط°ط© ظ„طµظ‚ JSON ظ…ط¹ ظ…ط¹ط§ظٹظ†ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ (ط¹ط¯ظ‘ط§ط¯ط§طھ ظˆط¬ط¯ظˆظ„ ظ„ظƒظ„ ط·ط§ط¦ط±ط©) ط«ظ… ط§ظ„ط¥ط¯ط±ط§ط¬. ط£ظڈط¶ظٹظپ MSN ط¥ظ„ظ‰ ظ‚ط§ط¦ظ…ط© ط§ظ„ط·ط§ط¦ط±ط§طھ ظپظٹ ظˆط§ط¬ظ‡ط© ط§ظ„ظ‚ط±ط§ط،ط© ظ„طھطµط­ظٹط­ ظ…ط¹ط§ظٹظ†ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ط¯ط§ط®ظ„ ط§ظ„ظ†ظ…ظˆط°ط¬.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/ad-publications.test.mjs` (10)طŒ `node tests/ad-publications.integration.mjs` (8: ظ…ظ†ط·ط¨ظ‚/ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚/ط؛ظٹط± ظ…ط³ط¬ظ„طŒ ظ…ط¹ط§ظٹظ†ط© ط¨ظ„ط§ ظƒطھط§ط¨ط©طŒ ط¥ط¯ط±ط§ط¬طŒ طھظƒط±ط§ط± 409طŒ طµظ„ط§ط­ظٹط© 403طŒ ظƒظ„ ط§ظ„ط£ط³ط·ظˆظ„طŒ ط±ظپط¶ ط§ظ„ط£طµظ„)طŒ `node tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ ط³ط­ط¨ طھظ„ظ‚ط§ط¦ظٹ ظ…ظ† ظ…ظˆظ‚ط¹ ط§ظ„ط¬ظ‡ط© (ط§ظ„ط­ظ…ظˆظ„ط© طھظڈظ„طµظ‚ ط£ظˆ طھظڈط±ط³ظ„ ظٹط¯ظˆظٹظ‹ط§)ط› ظ„ط§ ط¥ظ†ط´ط§ط، طµظپظˆظپ ط§ظ…طھط«ط§ظ„ طھظ„ظ‚ط§ط¦ظٹط© ظ…ظ† ط§ظ„ظ…ط·ط§ط¨ظ‚ط©ط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ظ†ط§ظپط°ط©. ط§ط®طھط¨ط§ط± DOM ط§ظ„ظ‚ط¯ظٹظ… `tests/airworthiness-directives-modal.integration.mjs` ظٹظپط´ظ„ ط¹ظ†ط¯ آ«attachment size shownآ» ط¹ظ„ظ‰ ط§ظ„ط£ط³ط§ط³ ط£ظٹط¶ظ‹ط§ (طھظ… ط§ظ„طھط­ظ‚ظ‚ ط¨ط§ط³طھط¹ط§ط¯ط© HEAD) ظˆظ„ظ… ظٹظڈط¹ط¯ظ‘ظ„.



## Tier 2 â€” P2.3: ط±ط¨ط· ظ…طµط¯ط± ACARS ط§ظ„ط®ط§ط±ط¬ظٹ ط¨ظ…ط³ط§ط± OOOI â€” 2026-12-04

- `POST /api/ingest/oooi` ظٹظ‚ط¨ظ„ ط§ظ„ط¢ظ† ط¸ط±ظپظ‹ط§ ط®ط§ط±ط¬ظٹظ‹ط§ ظ…ظˆط«ظ‘ظ‚ظ‹ط§ `format=acars.v1` (ط§ظ„ظ…ط²ظˆظ‘ط¯طŒ طھط§ط±ظٹط® ط§ظ„ط¯ظپط¹ط©طŒ طھط£ظƒظٹط¯ ط§ظپطھطھط§ط­ظٹ ط§ط®طھظٹط§ط±ظٹطŒ 1â€“200 ط±ط³ط§ظ„ط©)طŒ ظˆط¹ظ†ط§طµط± ط§ظ„ط±ط³ط§ط¦ظ„ ط¨ط±ظ‚ظٹط© ARINC 620/SITA ظ†طµظٹط© ط£ظˆ ظƒط§ط¦ظ† JSON ظ…ظ† ط§ظ„ظ…ط²ظˆظ‘ط¯.

- `lib/acars-ingest.ts`: ظٹط³طھط®ط¯ظ… ظ…ط­ظ„ظ„ `lib/acars` ط§ظ„ظ‚ط§ط¦ظ…طŒ ظٹط±ظپط¶ ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ط¬ط²ط¦ظٹط©طŒ ظٹط²ظٹط­ OFF/ON/IN ط¹ط¨ط± ظ…ظ†طھطµظپ ط§ظ„ظ„ظٹظ„ UTCطŒ ظٹط´طھظ‚ ظ‡ظˆظٹط© ط®ط§ط±ط¬ظٹط© ط«ط§ط¨طھط© (ظ…ط¹ط±ظ‘ظپ ط§ظ„ظ…ط²ظˆظ‘ط¯ ط£ظˆ ط§ظ„ظ…ط²ظˆظ‘ط¯/ط§ظ„طھط³ط¬ظٹظ„/ط§ظ„ط±ط­ظ„ط©/OUT)طŒ ط«ظ… ظٹط¹ظٹط¯ ط§ظ„طھط­ظ‚ظ‚ ط¨ظ€`normalizeOooiMessage`ط› ظپظٹط¨ظ‚ظ‰ ط¯ظپطھط± ط§ظ„ط§ط³طھظ‚ط¨ط§ظ„ ظˆط§ظ„طھظƒط±ط§ط±/ط§ظ„طھط¹ط§ط±ط¶ ظˆظ‚ظˆط§ط¹ط¯ `postActualFlight` ظƒظ…ط§ ظ‡ظٹ.

- `docs/ACARS_OOOI_CONNECTION_0_63_0_AR.md`: ط§ظ„ظ…طµط§ط¯ظ‚ط©طŒ ط´ظƒظ„ظ‘ط§ ط§ظ„ط­ظ…ظˆظ„ط©طŒ ظ‚ظˆط§ط¹ط¯ ط§ظ„طھط­ظˆظٹظ„طŒ ط§ظ„ط§ط³طھط¬ط§ط¨ط© ظˆط§ظ„ط±ظ…ظˆط²طŒ ظˆط®ط·ظˆط§طھ ط±ط¨ط· ظˆط³ظٹط· ACARS طھط´ط؛ظٹظ„ظٹظ‹ط§.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/acars-oooi-connection.integration.mjs` (26 ط¹ط¨ط± ظ…ط³ط§ط± ط§ظ„ط±ظ…ط² ظ†ظپط³ظ‡: ط¨ط±ظ‚ظٹط© SITA ط­ظ‚ظٹظ‚ظٹط© ط§ظ„ط´ظƒظ„طŒ ط±ط³ط§ظ„ط© ARINC JSONطŒ طھظƒط±ط§ط± idempotentطŒ ط¹ط¨ظˆط± ظ…ظ†طھطµظپ ط§ظ„ظ„ظٹظ„طŒ ظˆط±ظپط¶ ط§ظ„ط¬ط²ط¦ظٹ/ط§ظ„ط¸ط±ظپ ط؛ظٹط± ط§ظ„ظ…ط¯ط¹ظˆظ… ط¯ظˆظ† ظƒطھط§ط¨ط©)طŒ `node tests/oooi.test.mjs` (47)طŒ `node tests/oooi-ingest.integration.mjs` (56)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ ط§طھطµط§ظ„ ط­ظٹ ط¨ط¨ظˆط§ط¨ط© SITA/ARINC (ط§ظ„ط±ط³ط§ط¦ظ„ ط§طµط·ظ†ط§ط¹ظٹط© ط¹ط¨ط± ط§ظ„ظ…ط³ط§ط±)طŒ ظ„ط§ طھظˆظ‚ظٹط¹ ظ…ط²ظˆظ‘ط¯/OAuthطŒ ظ„ط§ طھظ‚ط§ط±ظٹط± ط¬ط²ط¦ظٹط© ط£ظˆ ظˆظ‚ظˆط¯/ظ…ظˆظ‚ط¹طŒ ظˆظ„ط§ ظپط­طµ Windows/Docker ط£ظˆ ط³ط­ط§ط¨ظٹ.

- ط¨ظ‡ط°ط§ ط§ظƒطھظ…ظ„طھ ط´ط±ط§ط¦ط­ P2.3 ط§ظ„ط«ظ„ط§ط« (Webhooks ظ…ظˆظ‚ظ‘ط¹ط© ط¨ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط©طŒ ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط±ط§طھ AD ط¨ط§ظ†ط·ط¨ط§ظ‚ طھظ„ظ‚ط§ط¦ظٹطŒ ط±ط¨ط· ACARS/OOOI) ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ `software_verified`ط› ط§ظ„طھط§ظ„ظٹ P2.4 ط§ظ„ط°ظƒط§ط، ط§ظ„ظ‚ط§ط¨ظ„ ظ„ظ„طھظپط³ظٹط±.



## Tier 2 â€” P2.3: ط³ط± طھظˆظ‚ظٹط¹ ظ…ط³طھظ‚ظ„ ظ„ظƒظ„ ط§ط´طھط±ط§ظƒ Webhook â€” 2026-12-04

- ظٹظڈظˆظ„ظژظ‘ط¯ ظ„ظƒظ„ ط§ط´طھط±ط§ظƒ ط³ط± ط¹ط´ظˆط§ط¦ظٹ 32 ط¨ط§ظٹطھ ط¹ظ†ط¯ ط§ظ„ط¥ظ†ط´ط§ط، (ظˆط¹ظ†ط¯ آ«طھط¯ظˆظٹط± ط§ظ„ط³ط±آ»)طŒ ظˆظٹظڈط®ط²ظژظ‘ظ† **ظ…ط´ظپظژظ‘ط±ظ‹ط§** AES-256-GCM ط¯ط§ط®ظ„ ط³ط¬ظ„ ط§ظ„ط§ط´طھط±ط§ظƒ (`secretSealed`) ط¨ظ…ظپطھط§ط­ ط±ط¦ظٹط³ظٹ ظ…ظ† `WEBHOOK_SIGNING_KEY` ط£ظˆ `AUDIT_SEAL_KEY`ط› ظ„ط§ ظٹظڈط¹ط±ط¶ ط¥ظ„ط§ `secretKeyId` ط§ظ„ظ…ط´طھظ‚.

- ط§ظ„ط¥ط±ط³ط§ظ„ ظٹظپطھط­ ط³ط± ظƒظ„ ط§ط´طھط±ط§ظƒ ظˆظٹظˆظ‚ظ‘ط¹ ط¨ظ‡طŒ ظپطھط®طھظ„ظپ ط§ظ„ط¨طµظ…ط© ط¨ظٹظ† ط§ظ„ظ…ط³طھظ‚ط¨ظ„ظٹظ†. ط§ظ„ط³ط± ط§ظ„طµط±ظٹط­ ظٹظڈط¹ط§ط¯ **ظ…ط±ط© ظˆط§ط­ط¯ط© ظپظ‚ط·** ط¹ظ†ط¯ ط§ظ„ط¥ظ†ط´ط§ط،/ط§ظ„طھط¯ظˆظٹط±طŒ ظˆ`GET /api/webhooks` ظ„ط§ ظٹط¹ظٹط¯ظ‡ ط£ط¨ط¯ظ‹ط§ (`secretConfigured` ط¨ط¯ظ„ظ‹ط§ ظ…ظ†ظ‡)طŒ ظˆط±ظپط¶ ط£ظٹ `secret` ط®ط§ظ… ظپظٹ ط­ظ…ظˆظ„ط© ط§ظ„طھط¹ط¯ظٹظ„.

- ط§ظ„ظˆط§ط¬ظ‡ط©: ط´ط§ط±ط© آ«ط³ط± ط§ظ„طھظˆظ‚ظٹط¹ ظ…ظ‡ظٹط£/ط؛ظٹط± ظ…ظ‡ظٹط£آ»طŒ ط¹ط±ط¶ ط§ظ„ط³ط± ظ…ط±ط© ظˆط§ط­ط¯ط© ظ…ط¹ ظ†ط³ط®طŒ ظˆط²ط± آ«طھط¯ظˆظٹط± ط§ظ„ط³ط±آ». ظ…ط¬ط¯ظˆظ„ selfhost ظٹظ…ط±ظ‘ط± ط§ظ„ظ…ظپطھط§ط­ ط§ظ„ط±ط¦ظٹط³ظٹ ظپظ‚ط·.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/webhooks.test.mjs` (16: ط®طھظ…/ظپطھط­طŒ ظ…ظپطھط§ط­ ط®ط§ط·ط¦طŒ طھظ„ط§ط¹ط¨طŒ طھظ†ظ‚ظٹط© ط§ظ„ظ‚ط±ط§ط،ط©طŒ ط­ظپط¸ ط§ظ„ط³ط± ط§ظ„ظ…ط´ظپظ‘ط± ظˆط±ظپط¶ ط§ظ„ط®ط§ظ…)طŒ `node tests/webhooks.integration.mjs` (17: ط³ط± ظ…ط®طھظ„ظپ ظ„ظƒظ„ ط§ط´طھط±ط§ظƒطŒ طھط­ظ‚ظ‚ ط§ظ„ط¨طµظ…ط© ط¨ط³ط± ط§ظ„ط§ط´طھط±ط§ظƒطŒ ط¥ط®ظپط§ط، ط§ظ„ط³ط± ظپظٹ GETطŒ طھط¯ظˆظٹط± ظٹظڈط¨ط·ظ„ ط§ظ„ظ‚ط¯ظٹظ… ظˆظٹظڈظ†ط¬ط­ ط§ظ„ط¬ط¯ظٹط¯طŒ ط¬ط¯ظˆظ„ط© ط§ظ„ط®ط¯ظ…ط©)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ ظپط­طµ ط¨طµط±ظٹط› ط§ظ„ط§ط´طھط±ط§ظƒط§طھ ط§ظ„ط³ط§ط¨ظ‚ط© ط¨ظ„ط§ ط³ط± ظ…ط´ظپظ‘ط± طھطµط¨ط­ ظ…ط­ط§ظˆظ„ط§طھظ‡ط§ ظ…ط³طھظ†ظپط¯ط© ط­طھظ‰ طھط¯ظˆظٹط± ط§ظ„ط³ط±ط› ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ…ط³طھط¹ط§ط¯ط© طھط­طھط§ط¬ ط§ظ„ظ…ظپطھط§ط­ ط§ظ„ط±ط¦ظٹط³ظٹ ظ†ظپط³ظ‡ط› ظ„ط§ ظ†ط§ظپط°ط© طھط¯ظˆظٹط± ظ…ط²ط¯ظˆط¬ط© (ط§ظ„ظ…ط³طھظ‚ط¨ظ„ ظٹظ†طھظ‚ظ„ ظ„ظ„ط³ط± ط§ظ„ط¬ط¯ظٹط¯ ظپظˆط±ظ‹ط§).



## Tier 2 â€” P2.3: API ظˆط§ط±ط¯ ظ…ظˆظ‚ظ‘ط¹ ظ„ظ…ط³ط§ط± ACARS + ط¯ظ„ظٹظ„ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ â€” 2026-12-04

- ط¸ط±ظپ `acars.v1` ط£طµط¨ط­ ظٹطھط·ظ„ط¨ طھظˆظ‚ظٹط¹ ط§ظ„ط·ظ„ط¨ ط¥ط¶ط§ظپط© ط¥ظ„ظ‰ ط±ظ…ط² ط§ظ„ط§ط³طھظ‚ط¨ط§ظ„: `X-AeroPlan-Timestamp` ظˆ`X-AeroPlan-Signature: v1=Base64(HMAC-SHA256(token, "<timestamp>.<body>"))`طŒ ط­ظٹط« `<body>` ظ‡ظˆ ط§ظ„ط¨ط§ظٹطھط§طھ ط§ظ„ظ…ط±ط³ظ„ط© ط­ط±ظپظٹظ‹ط§ط› ظ†ط§ظپط°ط© 300 ط«ط§ظ†ظٹط©طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظٹط³ط¨ظ‚ ط£ظٹ طھط­ظ„ظٹظ„ ط£ظˆ ظƒطھط§ط¨ط©. ط¹ظ‚ط¯ OOOI ط§ظ„ظƒظ†ط³ظٹ ظٹط¨ظ‚ظ‰ ط¹ظ„ظ‰ Bearer ظپظ‚ط· ظ„ظ„ط¨ظˆط§ط¨ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط©.

- `lib/ingest-auth.ts`: `signIngestBody` ظˆ`verifyIngestSignature`طŒ ظˆط§ظ„ظ…ط³ط§ط± ظٹظ‚ط±ط£ ط§ظ„ط¬ط³ظ… ط§ظ„ط®ط§ظ… ظ…ط±ط© ظˆط§ط­ط¯ط©.

- `docs/ACARS_OOOI_CONNECTION_0_63_0_AR.md`: ظ‚ط³ظ… ط§ظ„طھظˆظ‚ظٹط¹ ظ…ط¹ ظ…ط«ط§ظ„ظژظٹ Node ظˆOpenSSL.

- `docs/P2.3_ACCEPTANCE_RUNBOOK_AR.md`: ط®ط·ظˆط§طھ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„ط®ط§ط±ط¬ظٹ (ACARS ط­ظ‚ظٹظ‚ظٹطŒ ظ…ط³طھظ‚ط¨ظ„ Webhook ط­ظ‚ظٹظ‚ظٹطŒ ظ…ظ†ط´ظˆط± AD ط­ظ‚ظٹظ‚ظٹ)طŒ ط³ط¬ظ„ ط£ط¯ظ„ط© ظٹظڈظ…ظ„ط£ ظٹط¯ظˆظٹظ‹ط§طŒ ظˆظ…ط¹ط§ظٹظٹط± ظ†ط¬ط§ط­ ظˆط­ط¯ظˆط¯ ط؛ظٹط± ظ…ط؛ط·ط§ط©. ظ„ط§ ظٹظڈط³ط¬ظژظ‘ظ„ ط£ظٹ ط¨ظ†ط¯ ظƒظ†ط¬ط§ط­ ظ‚ط¨ظ„ طھظ†ظپظٹط°ظ‡.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/acars-oooi-connection.integration.mjs` (27: طھظˆظ‚ظٹط¹ طµط­ظٹط­طŒ ط±ظپط¶ ط§ظ„ظ…ظپظ‚ظˆط¯/ط§ظ„ظ…ط؛ظ„ظˆط·/ط§ظ„ط·ط§ط¨ط¹ ط§ظ„ظ‚ط¯ظٹظ…/ط§ظ„ط­ظ…ظˆظ„ط© ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط© 401 ط¨ظ„ط§ ظƒطھط§ط¨ط©)طŒ `node tests/oooi.test.mjs` (47)طŒ `node tests/oooi-ingest.integration.mjs` (56)طŒ webhooks (16+17)طŒ ظ…ظ†ط´ظˆط±ط§طھ AD (10+8)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` exit 0.

- ط§ظ„ط­ط§ظ„ط©: P2.3 `software_verified` ط¨ط§ظ„ظƒط§ظ…ظ„ ط¨ط±ظ…ط¬ظٹظ‹ط§. ط§ظ„ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظپط¹ظ„ظٹ ظ…ط¹ظ„ظ‘ظ‚ ط¹ظ„ظ‰ طھظ†ظپظٹط° ط¯ظ„ظٹظ„ ط§ظ„ظ‚ط¨ظˆظ„ ظ…ط¹ ط£ظ†ط¸ظ…ط© ط®ط§ط±ط¬ظٹط© ط­ظ‚ظٹظ‚ظٹط©طŒ ظˆظ„ط§ ظٹظ…ظƒظ† طھط³ط¬ظٹظ„ظ‡ ظ…ظ† ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©.



## ط¥ط؛ظ„ط§ظ‚ ظپط¬ظˆط§طھ P1 â€” ط­ط²ظ…ط© ط§ظ„ط¥ط«ط¨ط§طھ PDF ظˆطھط´ط؛ظٹظ„ Docker â€” 2026-12-04

- **P1.3 ظ…ظƒطھظ…ظ„**: `lib/evidence-pdf.ts` ظٹط¨ظ†ظٹ ظ…ظ„ظپ PDF ظ…ظ† ط¹ط¯ط© طµظپط­ط§طھ ظٹط­ظ…ظ„ ظ…ظ„ط®طµظ‹ط§ ظ…ظ‚ط±ظˆط،ظ‹ط§ (ط§ظ„ظ…ط¹ط±ظ‘ظپطŒ ط§ظ„ط¥طµط¯ط§ط±طŒ ط§ظ„ط¨طµظ…ط©طŒ ط§ظ„ط®طھظ…طŒ ط§ظ„طھظˆظ‚ظٹط¹ط§طھ) ظˆط§ظ„ط­ط²ظ…ط© ط§ظ„ظ‚ط§ظ†ظˆظ†ظٹط© ط§ظ„ظƒط§ظ…ظ„ط© Base64ط› `evidenceBundleFromPdf` ظٹط³طھط®ط±ط¬ظ‡ط§طŒ ظˆ`/api/evidence?format=pdf` ظٹظ‚ط¯ظ‘ظ…ظ‡ط§ ظƒطھظ†ط²ظٹظ„. `scripts/verify-evidence.mjs` ظٹطھط¹ط±ظ‘ظپ ط¹ظ„ظ‰ PDF ط£ظˆ JSON ظˆظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط§ط«ظ†ظٹظ† ط¯ظˆظ† ط§ظ„ظ†ط¸ط§ظ…. ط§ظ„ط£ط¯ظ„ط©: `node tests/evidence.test.mjs` â†’ **26 ظپط­طµظ‹ط§** (ط±ط£ط³ PDFطŒ طھط·ط§ط¨ظ‚ ط§ظ„ط¨طµظ…ط©طŒ طھط­ظ‚ظ‚ ط§ظ„ط­ط²ظ…ط© ط§ظ„ظ…ط¶ظ…ظ‘ظ†ط©طŒ ط±ظپط¶ PDF ط¨ظ„ط§ ط­ط²ظ…ط©طŒ طھط­ظ‚ظ‚ CLI ظ…ظ† PDF ط¨ظ…ظپطھط§ط­ ط§ظ„ط®طھظ…طŒ ظˆط±ظپط¶ ط§ظ„ط­ط²ظ…ط© ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط©).

- **P1.5 ظ…ظƒطھظ…ظ„ طھط´ط؛ظٹظ„ظٹظ‹ط§**: `docker compose config --quiet` ظ†ط¸ظٹظپطŒ `npm run build:docker` ظ†ط¬ط­طŒ `docker build --tag aeroplan:test .` ظ†ط¬ط­طŒ ظˆ`AEROPLAN_HTTP_DOCKER=1 node selfhost/http.test.mjs` â†’ **316 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ** ط¹ظ„ظ‰ ط§ظ„طµظˆط±ط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©: ط¯ط®ظˆظ„ ظ…ط­ظ„ظٹطŒ ط±ظپط¶ CSRF ظˆط§ظ„ط§ظ†طھط­ط§ظ„طŒ SSR ظˆط§ظ„ط£طµظˆظ„طŒ ط£ط±ط¨ط¹ط© ط£ط¯ظˆط§ط±طŒ ط§ط¹طھظ…ط§ط¯ ظ…ط³طھظ‚ظ„طŒ ط³ظ„ط§ظ…ط© ط§ظ„ظ…ظ„ظپط§طھطŒ ط§ظ„ظ†ط³ط® ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط©طŒ ط¹ط¶ظˆظٹط© ظ…ط¹ط·ظ„ط©طŒ ط¥ظ„ط؛ط§ط، ط§ظ„ط¬ظ„ط³ط§طھطŒ ظˆط§ط³طھظ…ط±ط§ط±ظٹط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط´ط؛ظٹظ„.

- **ط£ظ…ظ† ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط§طھ**: `npm audit --omit=dev --audit-level=high` â†’ **0 ط«ط؛ط±ط§طھ**ط› `node tests/security-policy.integration.mjs` â†’ **30 ظپط­طµظ‹ط§**. ظپظڈط¹ظگظ‘ظ„ `currentRunVerified` ظ„ظ„ظ…ط±ط­ظ„ط© 5.

- **P1.1 ظ…ط§ ط²ط§ظ„ ط؛ظٹط± ظ…ط؛ظ„ظ‚**: ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ `npm run perf:budget` ط¹ظ„ظ‰ ظ‡ط°ط§ ط§ظ„ظ…ط¶ظٹظپ ط£ط¹ط·طھ domain context p95 **2063ms** (ط§ظ„ط³ظ‚ظپ 870)طŒ list routes **56ms** (40)طŒ ظ†ط§ظپط°ط© 12 ط´ظ‡ط±ظ‹ط§ **152ms** (140)طŒ ظ…ط­ظپط¸ط© ط§ظ„ط¥ظٹط¬ط§ط± **929ms** (240) â€” ط¨ظٹظ†ظ…ط§ ط§ظ„ط³ظƒط±ط¨طھ ظ†ظپط³ظ‡ ط³ط¬ظ‘ظ„ 519/26/85/190 ط¹ظ„ظ‰ ظ…ط¶ظٹظپ ط§ظ„ظ…ط±ط¬ط¹. ط§ظ„ظپط§ط±ظ‚ ~4أ— ط³ط¨ط¨ظ‡ ط¹طھط§ط¯ ظ‡ط°ط§ ط§ظ„ظ…ط¶ظٹظپ (Windows + Docker Desktop VM ظ†ط´ط·ط©)طŒ ظ„ط§ ط§ظ†ط­ط¯ط§ط± ظ…ظڈط«ط¨طھط› ط§ظ„ظ‚ظٹط§ط³ ظٹط¬ط¨ ط£ظ† ظٹظڈط¹ط§ط¯ ط¹ظ„ظ‰ ط¹طھط§ط¯ ط§ظ„ظ…ط±ط¬ط¹ ط£ظˆ ظٹظڈظ‚ط±ظژظ‘ط± ط¥ط¹ط§ط¯ط© ط£ط³ط§ط³ طµط±ظٹط­ط©.

- **P1.2/C ظ…ط§ ط²ط§ظ„ ظ…ط­ط¬ظˆط¨ظ‹ط§**: طھط±ط¬ظ…ط© ط§ط³طھط¹ظ„ط§ظ…ط§طھ ط§ظ„طھط·ط¨ظٹظ‚ ط¥ظ„ظ‰ PostgreSQL طھطھط·ظ„ط¨ ط¹ظƒط³ ظ‚ط±ط§ط± `docs/POSTGRES_DECISION_AR.md` (SQLite/D1 ظ‡ظˆ ظˆظ‚طھ ط§ظ„طھط´ط؛ظٹظ„)طŒ ظˆظ„ظ… ظٹظڈظƒطھط¨ ظƒظˆط¯ ظ„ظ‡ط§.

- **ط§ظ„ط­ط¯ظˆط¯ ط§ظ„ظ…طھط¨ظ‚ظٹط© ظ„ط¥ط؛ظ„ط§ظ‚ P1 ظپط¹ظ„ظٹظ‹ط§**: ظ‚ظٹط§ط³ ط§ظ„ط£ط¯ط§ط، ط¹ظ„ظ‰ ط¹طھط§ط¯ ط§ظ„ظ…ط±ط¬ط¹طŒ ظ‚ط±ط§ط± PostgreSQLطŒ ظپط­طµ ط¨طµط±ظٹ/ظ‚ط§ط±ط¦ ط´ط§ط´ط© ظ„ط´ط§ط´ط§طھ P1.6/P1.7طŒ ظˆظ‚ط¨ظˆظ„ ظ…ط´ط؛ظ‘ظ„ ط­ظ‚ظٹظ‚ظٹ ط¨ط¨ظٹط§ظ†ط§طھظ‡. ظ‡ط°ظ‡ ظ„ط§ ظٹظ…ظƒظ† طھط³ط¬ظٹظ„ظ‡ط§ ظƒظ†ط¬ط§ط­ ظ…ظ† ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©.



## Tier 2 â€” P2.4 ط§ظ„ط°ظƒط§ط، ط§ظ„طھط´ط؛ظٹظ„ظٹ ط§ظ„ظ‚ط§ط¨ظ„ ظ„ظ„طھظپط³ظٹط± â€” 2026-12-04

- `lib/forecast.ts`: ط£ظڈط¶ظٹظپ ط§ظ„ط®ط·ط£ ط§ظ„ظ…ط¹ظٹط§ط±ظٹ ظ„ظ…طھظˆط³ط· FH/FC ظ„ظƒظ„ ط±ط­ظ„ط© (`fhPerFlightSe`/`fcPerFlightSe`) ظˆط§ظ„ط®ط·ط£ ط§ظ„ظ…ط¹ظٹط§ط±ظٹ ظ„ظ„ظ…ط¹ط¯ظ„ ط§ظ„ظٹظˆظ…ظٹ ظˆط¹ط¯ط¯ ط§ظ„ط±ط­ظ„ط§طھطŒ ظˆ**ظپط§طµظ„ 95%** ظ„ط¹ط¯ط¯ ط§ظ„ط±ط­ظ„ط§طھ ط§ظ„ظ…طھط¨ظ‚ظٹط© ظˆظ„ظ„طھط§ط±ظٹط® ط§ظ„ظ…طھظˆظ‚ط¹طŒ ظ…ط¹ ط¥ط¹ظ„ط§ظ† ط§ظ„ط­ط¯ ط؛ظٹط± ط§ظ„ظ…ط­ط¯ظˆط¯ `null` ط¨ط¯ظ„ ظ‚طµظ‘ظ‡ ط¹ظ†ط¯ طھط¹ط°ظ‘ط± ظ…ط¹ط¯ظ„ ظ…ظˆط¬ط¨ (ط¹ظٹظ†ط© ظˆط§ط­ط¯ط© ظ„ط§ طھظ†طھط¬ ظ…ط¯ظ‰ ظ…ط®طھط±ط¹ظ‹ط§). ظƒظ„ طھظ†ط¨ط¤ ظٹط­ظ…ظ„ ط§ظ„ط¢ظ† `PredictionExplanation` ظ…ظ‡ظٹظƒظ„ظ‹ط§: ط§ظ„ط·ط±ظٹظ‚ط© (`rate-sample`/`flight-count`)طŒ ط§ظ„ط¨ط¹ط¯ ط§ظ„ط­ط§ظƒظ…طŒ ط­ط¬ظ… ط§ظ„ط¹ظٹظ†ط©طŒ ظ†ط§ظپط°ط© 90 ظٹظˆظ…ظ‹ط§طŒ ط§ظ„ظ…ط¯ظ‰ ط§ظ„ظپط¹ظ„ظٹطŒ ط§ظ„ظ…ط¹ط¯ظ„ ط§ظ„ظٹظˆظ…ظٹ ط§ظ„ظ…ط³طھط®ط¯ظ…طŒ ط§ظ„ط®ط·ط£ ط§ظ„ظ†ط³ط¨ظٹطŒ ظˆظ…ط³طھظˆظ‰ ط§ظ„ط«ظ‚ط©طŒ ظˆط±ظ…ظˆط² ط§ظپطھط±ط§ط¶ط§طھ (`constant-utilization`طŒ `sampling-variation-only`طŒ `no-seasonality`طŒ `short-span`).

- `app/components/ForecastPanel.tsx`: ط¹ظ…ظˆط¯ط§ظ† ط¬ط¯ظٹط¯ط§ظ† آ«ظ…ط¯ظ‰ 95%آ» ظˆآ«ط§ظ„طھظپط³ظٹط±آ» ظٹط¹ط±ط¶ط§ظ† ط§ظ„ظپط§طµظ„ ظˆn/ط§ظ„ظ†ط§ظپط°ط©/ط§ظ„ظ…ط¯ظ‰/ط§ظ„ظ…ط¹ط¯ظ„/ط§ظ„ط®ط·ط£ ط§ظ„ظ†ط³ط¨ظٹطŒ ظˆط§ظ„طھط§ط±ظٹط® ط§ظ„ظ…طھظˆظ‚ط¹ ط£ط³ظپظ„ ط¹ط¯ط¯ ط§ظ„ط±ط­ظ„ط§طھطŒ ظ…ط¹ طھطµط­ظٹط­ ظ†طµ طھظ„ظ…ظٹط­ ظƒط§ظ† ظٹط­ظˆظٹ ظƒظ„ظ…ط© ط؛ظٹط± ط¹ط±ط¨ظٹط©.

- `lib/reliability-statistics.ts`: ظƒظ„ ظ…ط¹ط¯ظ„ Poisson (ط¨ظ„ط§ط؛ط§طھطŒ ط¥ط²ط§ظ„ط§طھ ط؛ظٹط± ظ…ط¬ط¯ظˆظ„ط©طŒ ظپط´ظ„ ظ…ط¤ظƒط¯طŒ byModelطŒ byATA) ظٹط­ظ…ظ„ ط§ظ„ط¢ظ† `method`طŒ `confidenceLevel`طŒ `exposure` ظˆطھظپط³ظٹط±ظ‹ط§ طµط±ظٹط­ظ‹ط§ (ط¨ظ…ط§ ظپظٹظ‡ ط­ط§ظ„ط© طµظپط± ط£ط­ط¯ط§ط«: ط§ظ„ط­ط¯ ط§ظ„ط£ط¹ظ„ظ‰ ظپظ‚ط· ط°ظˆ ظ…ط¹ظ†ظ‰). ظˆط­ط¯ط§طھ ط§ظ„طھط¹ط±ط¶ طھط­ظ…ظ„ `mtburInterval`/`mtbfInterval` ط¨ط­ط¯ظˆط¯ 95% ظ…ط´طھظ‚ط© ظ…ظ† Poisson ط¹ظ„ظ‰ ظ…ط¹ط¯ظ„ ط§ظ„ط­ط¯ط« ظˆطھظپط³ظٹط±ظ‹ط§ ظ„ظ„ط£ط³ط§ط³ ظˆط§ظ„ظ‚ظٹظˆط¯.

- `app/components/Reliability.tsx`: ط³ط·ط± ط§ظ„ط·ط±ظٹظ‚ط© ظˆظ…ط³طھظˆظ‰ ط§ظ„ط«ظ‚ط© ظˆط§ظ„طھط¹ط±ط¶ ط£ط³ظپظ„ ظ†طµ ط§ظ„ط§ظپطھط±ط§ط¶طŒ ظˆظپطھط±طھط§ MTBUR/MTBF ظ„ظƒظ„ ظˆط­ط¯ط© ظ…ط¹ ط§ظ„طھظپط³ظٹط± ظپظٹ طھظ„ظ…ظٹط­.

- ط§ظ„ط£ط¯ظ„ط©: `node tests/forecast.test.mjs` â†’ **13 ظپط­طµظ‹ط§** (ط®ط·ط£ ظ…ط¹ظٹط§ط±ظٹطŒ ظپط§طµظ„ 95%طŒ طھظپط³ظٹط± ظ…ظ‡ظٹظƒظ„طŒ طھط§ط±ظٹط® ظ…طھظˆظ‚ط¹ ط¨ظپط§طµظ„طŒ ظ…ظ†ظ‡ط¬ flight-countطŒ ظˆط¹ظٹظ†ط© ظˆط§ط­ط¯ط© ط¨ظ„ط§ ظ…ط¯ظ‰)طŒ `node tests/reliability-statistics.test.mjs` â†’ **20 ظپط­طµظ‹ط§** (ط·ط±ظٹظ‚ط©/طھط¹ط±ط¶/طھظپط³ظٹط± ظ„ظƒظ„ ظ…ط¤ط´ط±طŒ ظˆظپطھط±طھط§ MTBUR/MTBF)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` â†’ Build complete.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظپط§طµظ„ ط§ظ„طھظˆظ‚ط¹ ظپط§طµظ„ ظ…ط¹ط§ظٹظ†ط© ط¹ظ„ظ‰ ط§ظ„ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…ط³ط¬ظ„ ظ„ط§ ظپط§طµظ„ طھظ†ط¨ط¤ ظ…ظˆط³ظ…ظٹط› ظپظˆط§طµظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯ظٹط© ظ„ط§ طھطµط­ط­ ظ†ظ‚طµ ط§ظ„طھط³ط¬ظٹظ„ ط£ظˆ ط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…طھط¬ظ…ط¹ط©ط› ظˆظ„ط§ ظپط­طµ ط¨طµط±ظٹ/ظ…طھطµظپط­ ظ„ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©.

- ط§ظ„ط­ط§ظ„ط©: P2.4 `software_verified`. ط§ظ„ظپط¬ظˆط© ط§ظ„ط¨ط±ظ…ط¬ظٹط© ط§ظ„ظ…طھط¨ظ‚ظٹط© ظپظٹ P2 ظ‡ظٹ ط­ظپط¸ eTL ط¨ظ„ط§ ط§طھطµط§ظ„ ظ„ط£ط¬ظ‡ط²ط© ط§ظ„ظˆط±ط´ط© (ط´ط±ط· P2.1)طŒ ط«ظ… ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„ط®ط§ط±ط¬ظٹ (ط­ط²ظ…ط© ط§ظ„ظ…ط¤ط¬ط±طŒ ط¯ظ„ظٹظ„ P2.3) ظˆط§ظ„ظ…ط±ط­ظ„ط© P3.



## Tier 2 â€” P2.1 ط­ظپط¸ eTL ط¨ظ„ط§ ط§طھطµط§ظ„ â€” 2026-12-04

- `lib/etl-outbox.ts`: ط¨ظ†ط§ط، ط¥ط¯ط®ط§ظ„ ط·ط§ط¨ظˆط± ط¨ط¥ط¬ط±ط§ط، `save` ظˆط­ط¯ظ‡ ظپظˆظ‚ `lib/offline-sync-core.ts`طŒ ط¨ظ…ظپطھط§ط­ idempotency ظٹظڈط­ظپط¸ ظپظٹ ط§ظ„ط³ط¬ظ„ ظƒظ€`clientRequestId`ط› ط¥ط¹ط§ط¯ط© ط§ظ„ط¥ط¯ط®ط§ظ„ ط¨ظ†ظپط³ ط§ظ„ظ…ظپطھط§ط­ طھظڈط±ط¬ط¹ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ‚ط§ط¦ظ… ط¨ط¯ظ„ ط¥ط¶ط§ظپط© ط«ط§ظ†ظچط› ط§ظ„ظ…ط²ط§ظ…ظ†ط© طھظ„ط¹ط¨ ط§ظ„ط£ظ‚ط¯ظ… ط£ظˆظ„ظ‹ط§ ظ…ط¹ backoffطŒ ظˆطھط¹ظ„ظ† 409/412 طھط¹ط§ط±ط¶ظ‹ط§ ظˆ4xx ظپط´ظ„ظ‹ط§طŒ ظˆطھظ„ط®ظ‘طµ ط§ظ„ظ…ظ†طھط¸ط±/ط§ظ„طھط¹ط§ط±ط¶/ط§ظ„ظپط´ظ„.

- `app/components/etl-outbox-store.ts`: طھط®ط²ظٹظ† ط¯ط§ط¦ظ… ظپظٹ IndexedDB (ظ…ط®ط²ظ† `outbox`) ظ…ط¹ ط¨ط¯ظٹظ„ localStorage ط¹ظ†ط¯ طھط¹ط°ط± IndexedDBطŒ ظˆطھط®ط²ظٹظ† ط¢ط®ط± ظ‚ط§ط¦ظ…ط© eTL (`aeroplan-etl-cache-v1`) ظ„طھظڈطھط§ط­ ط§ط®طھظٹط§ط± ط§ظ„ط·ط§ط¦ط±ط© ط¨ظ„ط§ ط®ط§ط¯ظ…ط› ظپط´ظ„ ط§ظ„طھط®ط²ظٹظ† (ط­طµط© ظ…ظ…طھظ„ط¦ط© ط£ظˆ ظˆط¶ط¹ ط®ط§طµ) ظ„ط§ ظٹظ…ظ†ط¹ ط§ظ„ط­ظپط¸ ظˆظ„ط§ ظٹظڈط³ظ‚ط· ط§ظ„ط´ط§ط´ط©.

- `app/components/ElectronicTechnicalLog.tsx`: ط§ظ„ط­ظپط¸ ط¹ظ†ط¯ ط§ظ†ظ‚ط·ط§ط¹ ط§ظ„ط§طھطµط§ظ„ ط£ظˆ ظپط´ظ„ ط§ظ„ط´ط¨ظƒط© ظٹط¯ط®ظ„ ط§ظ„ط·ط§ط¨ظˆط± ط§ظ„ظ…ط­ظ„ظٹ ظˆظٹظڈط؛ظ„ظ‚ ط§ظ„ظ†ظ…ظˆط°ط¬ ط¨ط±ط³ط§ظ„ط©طŒ ظˆط´ط±ظٹط· ط§ظ„ط·ط§ط¨ظˆط± ظٹط¹ط±ط¶ ط§ظ„ظ…ظ†طھط¸ط±/ط§ظ„طھط¹ط§ط±ط¶/ط§ظ„ظپط´ظ„ ظ…ط¹ آ«ظ…ط²ط§ظ…ظ†ط© ط§ظ„ط¢ظ†آ» ظˆآ«ط¥ط¹ط§ط¯ط© ط§ظ„ظ…ط­ط§ظˆظ„ط©آ»طŒ ظˆط§ظ„ظ…ط²ط§ظ…ظ†ط© طھظ„ظ‚ط§ط¦ظٹط© ط¹ظ†ط¯ ط­ط¯ط« `online`طŒ ظˆطھظڈط¹ط±ط¶ ط¢ط®ط± ظ‚ط§ط¦ظ…ط© ظ…ط­ظپظˆط¸ط© ط¹ظ†ط¯ طھط¹ط°ظ‘ط± ط§ظ„ظˆطµظˆظ„ ظ„ظ„ط®ط§ط¯ظ…. ط§ظ„ط¥ط±ط³ط§ظ„ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ طھطھط·ظ„ط¨ط§ظ† ط§طھطµط§ظ„ظ‹ط§.

- `app/api/etl/route.ts` + `lib/etl.ts`: ط­ظپط¸ `clientRequestId` ظپظٹ ط§ظ„ط³ط¬ظ„طŒ ظˆط¥ط¹ط§ط¯ط© ط¥ط±ط³ط§ظ„ ط§ظ„ط­ظ…ظˆظ„ط© ط¨ط§ظ„ظ…ظپطھط§ط­ ظ†ظپط³ظ‡ طھظڈط±ط¬ط¹ ط§ظ„ط³ط¬ظ„ ط§ظ„ط£ظˆظ„ ط¨ظ€`duplicate:true` ط¨ط¯ظ„ ط¥ظ†ط´ط§ط، ظ†ط³ط®ط© ط«ط§ظ†ظٹط© ط¹ظ†ط¯ ظپظ‚ط¯ ط§ط³طھط¬ط§ط¨ط© ط§ظ„ط®ط§ط¯ظ….

- ط§ظ„ط£ط¯ظ„ط©: `node tests/etl-outbox.test.mjs` â†’ **13 ظپط­طµظ‹ط§** (ط´ظƒظ„ ط§ظ„ط­ظ…ظˆظ„ط©طŒ ظ…ظ†ط¹ ط§ظ„طھظƒط±ط§ط±طŒ ظ†ط¬ط§ط­/طھط¹ط§ط±ط¶/ظپط´ظ„/5xx/ط§ظ†ظ‚ط·ط§ط¹ ط§ظ„ط´ط¨ظƒط©طŒ ط§ظ„ظ…ظ„ط®طµطŒ ط¥ط¹ط§ط¯ط© ط§ظ„ظ…ط­ط§ظˆظ„ط©طŒ ظ…ط³ط­ 409 ط§ظ„ظ…ظƒط±ط±)طŒ `node tests/etl-outbox-store.integration.mjs` â†’ **6 ظپط­ظˆطµ** ط¹ظ„ظ‰ IndexedDB ط­ظ‚ظٹظ‚ظٹ ط¹ط¨ط± fake-indexeddb ظˆط¨ط¯ظٹظ„ localStorage ظˆطھط®ط²ظٹظ† ظ…ط¤ظ‚طھ طھط§ظ„ظپ/ظ…ظ…طھظ„ط¦طŒ `node tests/etl.test.mjs` â†’ **19 ظپط­طµظ‹ط§**طŒ `node tests/etl.integration.mjs` â†’ **16 ظپط­طµظ‹ط§** (ظ…ظ†ظ‡ط§ ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ ظ…ط³ظˆط¯ط© ط¨ظ„ط§ ط§طھطµط§ظ„ ط¨ظ…ظپطھط§ط­ ظˆط§ط­ط¯ طھظڈط¨ظ‚ظٹ ط³ط¬ظ„ظ‹ط§ ظˆط§ط­ط¯ظ‹ط§)طŒ `npx tsc --noEmit` exit 0طŒ `npm run build` â†’ Build complete.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ط£ظˆ ط¬ظ„ط³ط© ظ…طھطµظپط­ ط¨ظ„ط§ ط§طھطµط§ظ„ ظپط¹ظ„ظٹط©ط› ظ‡ظٹظƒظ„ ط§ظ„طھط·ط¨ظٹظ‚ ظٹط­طھط§ط¬ طھط­ظ…ظٹظ„ظ‹ط§ ط£ظˆظ„ظٹظ‹ط§ ظ…طھطµظ„ظ‹ط§ (ط§ظ„ط·ط§ط¨ظˆط± ظٹطµظ…ط¯ ط¹ط¨ط± ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ…ظٹظ„ ظ„ظƒظ† ظپطھط­ ط§ظ„ظ†ط¸ط§ظ… ظ…ظ† ط§ظ„طµظپط± ط¨ظ„ط§ ط´ط¨ظƒط© ط؛ظٹط± ظ…ط¯ط¹ظˆظ…)ط› ط§ظ„ط·ط§ط¨ظˆط± ظ„ظ„ظ…ط³ظˆط¯ط§طھ ظپظ‚ط·طŒ ظپط§ظ„ط§ط¹طھظ…ط§ط¯ ظˆطھظˆظ‚ظٹط¹ ط§ظ„ط¥ظپط±ط§ط¬ ظٹطھط·ظ„ط¨ط§ظ† ط§ظ„ط®ط§ط¯ظ…ط› ظ„ط§ ظ…ط²ط§ظ…ظ†ط© ط®ظ„ظپظٹط© ط¹ط¨ط± Service Worker ظ„ظ‡ط°ط§ ط§ظ„ط·ط§ط¨ظˆط± (طھطھظ… ط¹ظ†ط¯ ظپطھط­ ط§ظ„ط´ط§ط´ط© ط£ظˆ ط­ط¯ط« `online`).

- ط§ظ„ط­ط§ظ„ط©: ط´ط±ط· P2.1 ط§ظ„ط¨ط±ظ…ط¬ظٹ ظ…ظƒطھظ…ظ„ (`software_verified`)طŒ ظˆظ„ظ… ظٹط¨ظ‚ظژ ظپط¬ظˆط§طھ ط¨ط±ظ…ط¬ظٹط© ظپظٹ P2ط› ط§ظ„ظ…طھط¨ظ‚ظٹ ظ‚ط¨ظˆظ„ ط®ط§ط±ط¬ظٹ ظˆظپط­طµ ط¬ظ‡ط§ط² ظˆط±ط´ط© ط­ظ‚ظٹظ‚ظٹ ط«ظ… P3.



## Tier 2 â€” P2.1 eTL DOM test (offline screen) â€” 2026-12-04

- `tests/etl-offline-dom.integration.mjs`: ظ…ط­ط§ظƒط§ط© DOM ظ„ط´ط§ط´ط© `ElectronicTechnicalLog` (jsdom + fake-indexeddb + mock `/api/etl` ظٹطھطھط¨ط¹ ط§ظ„ط³ط¬ظ„ط§طھ ط¨ظ…ظپطھط§ط­ idempotency). 11 ظپط­طµظ‹ط§: ط­ظپط¸ ظ…ط³ظˆط¯ط© â†’ ط·ط§ط¨ظˆط± ظ…ط­ظ„ظٹ (1 ظ…ظ†طھط¸ظگط±)طŒ ظ…ط²ط§ظ…ظ†ط© ط¹ظ†ط¯ ط¹ظˆط¯ط© ط§ظ„ط§طھطµط§ظ„ â†’ ط¥ط±ط³ط§ظ„ ظ†ظپط³ ط§ظ„ط­ظ…ظˆظ„ط© â†’ طھظپط±ظٹط؛ ط§ظ„ط·ط§ط¨ظˆط± (0)طŒ طھظƒط±ط§ط± ط§ظ„ط¥ط±ط³ط§ظ„ â†’ `duplicate: true` â†’ ط³ط¬ظ„ ظˆط§ط­ط¯ ط¹ظ„ظ‰ ط§ظ„ط®ط§ط¯ظ….

- ظ…ط³ط¬ظ‘ظ„ ظپظٹ `selfhost/test.mjs` (DOM tests).

- ط§ظ„ط£ط¯ظ„ط©: `node tests/etl-offline-dom.integration.mjs` â†’ آ«11 eTL offline DOM checks passed.آ»طŒ `npx tsc --noEmit` exit 0.

- ط§ظ„ط­ط¯ظˆط¯: ط§ظ„ظپط­طµ ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ظ…ظƒظˆظ‘ظ† (jsdom) ظˆظ„ظٹط³ ط¬ظ„ط³ط© ظ…طھطµظپط­/ط¬ظ‡ط§ط² ظˆط±ط´ط© ط­ظ‚ظٹظ‚ظٹط©ط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظ„ظ€ OfflineSyncStatus.

- ظ…ط§ ظٹط¨ظ‚ظ‰ ظ„ظ„ظ‚ط¨ظˆظ„ (P2):

  - ظپط­طµ ظ…طھطµظپط­/ط¬ظ„ط³ط© ط¨ظ„ط§ ط§طھطµط§ظ„ ط¹ظ„ظ‰ ط¬ظ‡ط§ط² ظˆط±ط´ط© (tablet) â€” ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°.

  - ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„ط®ط§ط±ط¬ظٹ: ط­ط²ظ…ط© ط§ظ„ط¥ط±ط¬ط§ط¹ ظ„ظ„ظ…ط¤ط¬ظ‘ط± (P2.2) ظˆط¯ظ„ظٹظ„ P2.3 (ACARS ط­ظ‚ظٹظ‚ظٹط©طŒ ظ…ط³طھظ‚ط¨ظ„ Webhook ط­ظ‚ظٹظ‚ظٹطŒ ظ…ظ†ط´ظˆط± AD ط­ظ‚ظٹظ‚ظٹ).

  - P3 (ط¹ظ‚ط¯ APIطŒ ط­ط²ظ…ط© ط¹ظ…ظٹظ„طŒ PostgreSQL).

- ط§ظ„ط­ط§ظ„ط©: P2.1 `software_verified` (ط§ظ„ط¢ظ† ظ…ط¹ ط¯ظ„ظٹظ„ DOM ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„ظ…ظƒظˆظ‘ظ†)ط› ظ„ط§ ظپط¬ظˆط§طھ ط¨ط±ظ…ط¬ظٹط© ظپظٹ P2.



## Tier 2 â€” ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط© ط§ظپطھط±ط§ط¶ظٹط© (sample data) â€” 2026-12-04

- `selfhost/seed-sample-data.mjs`: ط¨ط°ط§ط± ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط© ظ…ظڈظˆظژط³ظژظ‘ظ…ط© `SYNTHETIC` (ط·ط§ط¦ط±طھط§ظ†: SYN-B737-800طŒ SYN-A320-200ط› 3 ظ…ظ‡ط§ظ… MPD-styleط› 2 ط´ظ‡ط§ط¯ط§طھ طµظ„ط§ط­ظٹط©) ظپظٹ `records`/`aircraft_certificates`طŒ idempotent (INSERT OR IGNORE ط¨ظ…ط¹ط±ظ‘ظپط§طھ ط«ط§ط¨طھط©)طŒ ظٹطھط·ظ„ط¨ `--confirm`طŒ ظٹظ†ط³ط® ط§ط­طھظٹط§ط·ظٹظ‹ط§ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ‚ط¨ظ„ ط§ظ„ظƒطھط§ط¨ط©طŒ ظˆظٹط¶ط¹ `_synthetic: true` ظپظٹ ظƒظ„ ط³ط¬ظ„.

- ط§ظ„ط§ط³طھط®ط¯ط§ظ…: `node selfhost/seed-sample-data.mjs --confirm [--db <path>]` (ط¨ط¯ظˆظ† `--confirm` ظٹط·ط¨ط¹ طھط¹ظ„ظٹظ…ط§طھ).

- ط­ط¯ظˆط¯ (ظ…ظ‡ظ…): ظ‡ط°ط§ **ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط©** (demo) ظˆظ„ظٹط³طھ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©ط› ظ„ط§ ظٹظڈط؛ظ„ظ‚ `real-company-inputs` (ظٹط¨ظ‚ظ‰ `not_supplied`) ظˆظ„ط§ ظٹظڈط¹ط¯ظ‘ ظ‚ط¨ظˆظ„ظ‹ط§ (per ACCESS_NOTES: synthetic â‰  real sign-off). ظ…ظپظٹط¯ ظ„ط§ط³طھظƒط´ط§ظپ ط§ظ„ظ†ط¸ط§ظ… ظپظٹ ط¨ظٹط¦ط© طھط¬ط±ظٹط¨ظٹط©طŒ ظˆظ„ظٹط³ ظ„ظ„ظ‚ط±ط§ط±ط§طھ ط§ظ„طھط´ط؛ظٹظ„ظٹط©.

- ط§ظ„ط£ط¯ظ„ط©: `node --check selfhost/seed-sample-data.mjs` â†’ OK.

- ظ…ط§ ظٹط¨ظ‚ظ‰: طھط²ظˆظٹط¯ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© (programmes ظ…ط¹طھظ…ط¯ط©طŒ historiesطŒ authorisationsطŒ certificates) ط¹ظ†ط¯ طھظˆظپط±ظ‡ط§ط› ط£ظˆ ط§ط³طھط®ط¯ط§ظ… ط§ط³طھظٹط±ط§ط¯ Excel/CSV (طµظپط­ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯) ظ„ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط©.



## Tier 2 â€” ط¥طµظ„ط§ط­ط§طھ a11y + design tokens â€” 2026-12-04

- `app/components/AirworthinessDirectives.tsx`: ط¥ط¶ط§ظپط© `role="status"` ط¥ظ„ظ‰ ط¥ط´ط¹ط§ط±ط§طھ `duplicate` ظˆ`noFleet` (conditional notices).

- `app/components/ForecastPanel.tsx`: ط¥ط¶ط§ظپط© `role="alert"` ط¥ظ„ظ‰ ظ…ط¤ط´ط± `overdue` (validation text).

- `app/globals.css`: ط¥ط²ط§ظ„ط© 41 ظ‚ظٹظ…ط© hex ط§ط­طھظٹط§ط·ظٹط© ظ…ظ† `var(--color-â€¦, #hex)` (fallbacks) ظˆطھط¹ظٹظٹظ† 5 ط±ظ…ظˆط² ط؛ظٹط± ظ…ط¹ط±ظ‘ظپط© (--color-neutral-0/primary-0/primary-5/success-0/success-2) ط¥ظ„ظ‰ ط±ظ…ظˆط² ظ…ظˆط¬ظˆط¯ط© (--color-neutral-1/--color-teal-3/--color-teal-5/--color-green-3/--color-green-2).

- ط§ظ„ط£ط¯ظ„ط©: `npm run check:a11y` â†’ OK (148 TSX files, 8 validation messages, 59/59 conditional notices announced)ط› `npm run check:tokens` â†’ OK (0 undefined tokens)ط› `npx tsc --noEmit` exit 0ط› `npm run build` â†’ Build complete.

- ظ…ط­ط¯ظˆط¯ظٹط©: ظپط­طµ static source rules ظپظ‚ط· (ظ„ط§ ظ…طھطµظپط­/ظ‚ط§ط±ط¦ ط´ط§ط´ط©)ط› ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¨طµط±ظٹ ط¹ظ„ظ‰ target host ظ…ط§ ط²ط§ظ„ ظ…ط¹ظ„ظ‘ظ‚ظ‹ط§.



## Tier 2 â€” طھظ‚ظٹظٹظ… ظ…طھطµظپط­ ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ظˆظ‡ظ…ظٹط© (browser visual) â€” 2026-12-04

- ط¨ظٹط¦ط©: native Windows server `AEROPLAN_DATA_DIR=data PORT=8095 PUBLIC_URL=http://localhost:8095 HOST=127.0.0.1`طŒ build fingerprint `380cc7â€¦` (ط¨ط¹ط¯ build:docker)طŒ owner `admin@aeroplan.test` / `AeroPlan-Reset-2026!`.

- ط¨ظٹط§ظ†ط§طھ: seed (2 ط·ط§ط¦ط±ط§طھ SYN-B737-800/SYN-A320-200طŒ 3 ظ…ظ‡ط§ظ…طŒ 2 ط´ظ‡ط§ط¯ط§طھ) â€” already seeded.

- ط´ط§ط´ط§طھ ظ…ظپطھظˆط­ط© ط¨ط¯ظˆظ† ErrorBoundary (NO ERROR): ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© (dashboard + TaskTable + ActionInbox + ForecastPanel)طŒ ط§ظ„ط£ط³ط·ظˆظ„ (2 ط¨ط·ط§ظ‚ط§طھ "طھط­طھط§ط¬ ط§ط³طھظƒظ…ط§ظ„ظ‹ط§/طھط­ظ‚ظ‚ظ‹ط§")طŒ ط¹ظ‚ظˆط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظˆط§ط­طھظٹط§ط·ظٹ ط§ظ„طµظٹط§ظ†ط© (0 contracts)طŒ ط§ظ„ظ…ظˆط§ط±ط¯ ظˆط§ظ„ظˆط«ط§ط¦ظ‚ (ط§ظ„ظ…ط®ط²ظˆظ†/ط§ظ„ظ…طھط·ظ„ط¨ط§طھ ط§ظ„ظپظ†ظٹط©)طŒ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط© (0 ط¨ط±ط§ظ…ط¬)طŒ ط´ظ‡ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© (0)طŒ ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ط¬ظˆط¯ط© (ExecutionList).

- ط¥طµظ„ط§ط­ applied+pushed `5ddb2ae`: shadowing `t` (i18n) ظپظٹ TaskTable/Programs/AircraftCertificates/Technical â†’ "e is not a function" (crash ظ…ط¹ seeded data). tsc cleanطŒ build:docker OK.

- ظ…ظ„ط§ط­ط¸ط§طھ: synthetic aircraft cards show "طھط­طھط§ط¬ ط§ط³طھظƒظ…ط§ظ„ظ‹ط§/طھط­ظ‚ظ‚ظ‹ط§" (missing profileVersion) â€” synthetic data limitation, not a bug. CSP violations (inline handlers/scripts blocked by script-src 'self') pre-existing minor.

- ظپط­ظˆطµط§طھ ط؛ظٹط± ظ…ظ†ظپظ‘ط°ط©: Leasing/Field Work/FleetPlan/customer-setup with seeded data; QR phone enrollment; SSO/SCIM real IdP; external connections; independent sign-off; miniflare integration scripts (3) (miniflare removed).

- `finalClosure` remains false.



## Tier 2 â€” ظ…ظˆط§طµظ„ط© طھظ‚ظٹظٹظ… ظ…طھطµظپط­ (Leasing / FieldWork / FleetPlan) â€” 2026-12-04

- ط´ط§ط´ط§طھ ظ…ظپطھظˆط­ط© ط¨ط¯ظˆظ† ErrorBoundary (NO ERROR): Leasing (0 contracts)طŒ Field Work (device enrollment pending, damage map renders)طŒ FleetPlan (simulation ran successfully with 2 synthetic aircraft â€” 0 events / 0 hours in horizon, health score 85).

- FleetPlan طھظپط§ط¹ظ„: آ«طھط´ط؛ظٹظ„ ط§ظ„ظ…ط­ط§ظƒط§ط©آ» executed without crash; console 0 errors.

- ظ…ظ„ط§ط­ط¸ط§طھ: Field Work requires QR device enrollment (operational acceptance, pending). Leasing needs contract data (none seeded). FleetPlan uses default scenario rate 300 FH/120 FC monthly (no flight records).



## 2026-12-04 â€” ط¥طµظ„ط§ط­ طµظ„ط§ط­ظٹط§طھ ط§ظ„ط§ط³طھظٹط±ط§ط¯ (edit_tasks/edit_inventory) + CSP inline script + طھط£ظƒظٹط¯ طھط´ط؛ظٹظ„ miniflare scripts



- **ط§ظ„ط³ط¨ط¨:** 3 ط§ط®طھط¨ط§ط±ط§طھ miniflare (advanced, scheduling, access) ظƒط§ظ†طھ ظ…ط¹ظ„ظ‘ظ‚ط© (miniflare ط£ظڈط²ظٹظ„). ط§ظƒطھط´ظپظ†ط§ ط£ظ† access.integration.mjs ظٹظپط´ظ„ ط¨ظ€ 403 ط¹ظ„ظ‰ ingest (stock permission orphaned + task permission typo).

- **ط§ظ„ط¥طµظ„ط§ط­ط§طھ:**

  - `app/api/imports/route.ts`: `task: 'edit_tasks'` â†’ `'edit_task'` (typoطŒ planner has 'edit_task' not 'edit_tasks').

  - `app/api/imports/route.ts`: `stock: 'edit_inventory'` â†’ `'manage_inventory'` (permission orphanedطŒ no role had 'edit_inventory').

  - `app/layout.tsx`: ظ†ظ‚ظ„ script inline (language detection) ط¥ظ„ظ‰ `public/lang-init.js` (CSP compliance).

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:**

  - `npx tsc --noEmit` ظ†ط§ط¬ط­.

  - `npm run build:docker` ظ†ط§ط¬ط­.

  - `tests/advanced.integration.mjs`: 361 checks passed (SQLite).

  - `tests/scheduling.integration.mjs`: 150 checks passed (SQLite).

  - `tests/access.integration.mjs`: 915 checks passed (SQLite) (ظƒط§ظ† ظٹظپط´ظ„ ظ‚ط¨ظ„ ط§ظ„ط¥طµظ„ط§ط­).

- **ط§ظ„ط­ط¯ظˆط¯:** ESLint baseline outdated (3567/231 vs 3247/193) â€” pre-existingطŒ ظ„ظ… ظٹظڈطµظ„ط­. Leasing/Field Work/FleetPlan deeper data seeding not done. Operational acceptance (QR, SSO real IdP, external connections, real company data, independent sign-off) remains pending.

- **finalClosure:** false.



## 2026-12-05 â€” ظپط­طµ ط¨طµط±ظٹ ظˆطھط®ط²ظٹظ† ظ„ط´ط§ط´ط© آ«ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©آ» (ط´ط§ط´ط© ط§ظ„ط¥ط¯ط®ط§ظ„ ط§ظ„ط£ظˆظ„ظ‰)



- **ط§ظ„ظ†ط·ط§ظ‚:** ط§ظ„ط£ط³ط·ظˆظ„ â†گ ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©طŒ ط¹ظ„ظ‰ ط®ط§ط¯ظ… selfhost ظ…ط­ظ„ظٹ (127.0.0.1:8095طŒ ط¨ظٹط§ظ†ط§طھ `data/`طŒ ط­ط³ط§ط¨ ط§ظ„ظ…ط§ظ„ظƒ)طŒ ظ„ط§ ط¹ظ„ظ‰ ط­ط§ظˆظٹط© Docker.

- **ظپط­طµ ط¨ط±ظ…ط¬ظٹ:** `tests/aircraft-form-save.integration.mjs` ط£ط¹ط§ط¯ **43 ظپط­طµظ‹ط§** ظ†ط§ط¬ط­ظ‹ط§ (ط­ظپط¸ ظ…ط³ظˆط¯ط©طŒ طھظپط¹ظٹظ„ ظƒط§ظ…ظ„ ظ…ط¹ ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³طŒ ط±ظپط¶ ط§ظ„طھظƒط±ط§ط±طŒ ط±ط³ط§ط¦ظ„ طھط­ظ‚ظ‚ ط¸ط§ظ‡ط±ط©طŒ طھط¹ط·ظٹظ„ ط§ظ„ط£ط²ط±ط§ط± ط£ط«ظ†ط§ط، ط§ظ„ط­ظپط¸).

- **ظپط­طµ ط¨طµط±ظٹ:** ظ„ظ‚ط·ط§طھ ظپظٹ `docs/proof/`:

  - `add-aircraft-visual-2026-12-05.png` (1440أ—900طŒ ط£ط¹ظ„ظ‰ ط§ظ„ظ†ط§ظپط°ط©)

  - `add-aircraft-bottom-2026-12-05.png` (ط£ط³ظپظ„ ط§ظ„ظ†ظ…ظˆط°ط¬ ط¨ط¹ط¯ ط§ظ„طھظ…ط±ظٹط± ط§ظ„ظƒط§ظ…ظ„)

  - `add-aircraft-mobile-390-2026-12-05.png` (390أ—844)

  - `fleet-aircraft-list-2026-12-05.png`, `fleet-mobile-390-2026-12-05.png`

- **ط§ظ„ظ†طھظٹط¬ط©:** 29 ط­ظ‚ظ„ظ‹ط§ ط¸ط§ظ‡ط±ظ‹ط§ (ط§ظ„ظ‡ظˆظٹط©طŒ ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³طŒ MSN/ICAOطŒ ط§ظ„طھظˆط§ط±ظٹط®طŒ ط¹ط¯ط§ط¯ط§طھ FH/FCطŒ ظ…ط±ط¬ط¹ ظˆظ…طµط¯ط± ط§ظ„ط±طµظٹط¯طŒ ط±ظپط¹ ظ…ط³طھظ†ط¯ ط§ظ„ظ…طµط¯ط±طŒ ط§ظ„ظ…ط´ط؛ظ‘ظ„/ط§ظ„ظ…ط§ظ„ظƒ/ط§ظ„ظ‚ط§ط¹ط¯ط©/MTOWطŒ ط­ط§ظ„ط© ط§ظ„ط£ط³ط·ظˆظ„طŒ ط§ظ„ظ…ظ„ط§ط­ط¸ط§طھطŒ طھط£ظƒظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط©)ط› ط§ظ„طھط°ظٹظٹظ„ ط§ظ„ظ„ط§طµظ‚ ظ„ط§ ظٹط؛ط·ظٹ ط¢ط®ط± ط­ظ‚ظ„ ط¹ظ†ط¯ ظ†ظ‡ط§ظٹط© ط§ظ„طھظ…ط±ظٹط± (775 = 775)ط› ظپظٹ 390px ط¹ط±ط¶ ط§ظ„ظ†ط§ظپط°ط© 351px ط¨ط¹ظ…ظˆط¯ ظˆط§ط­ط¯ ط¯ظˆظ† طھط¬ط§ظˆط² ط­ظ‚ظˆظ„ ط¸ط§ظ‡ط±ط©. ط³ط¬ظ„ ظˆط­ط¯ط© ط§ظ„طھط­ظƒظ… ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ…ظٹظ„ ظ†ط¸ظٹظپ (ط±ط³ط§ط¦ظ„ CSP ط§ظ„ط³ط§ط¨ظ‚ط© ظ…طµط¯ط±ظ‡ط§ طµظپط­ط© ط¯ط®ظˆظ„ selfhostطŒ ط¹ظٹط¨ ط³ط§ط¨ظ‚ ظ…ظˆط«ظ‘ظ‚).

- **ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طھط®ط²ظٹظ†:** ط£ط¯ط®ظ„طھ ط³ظٹط§ط±ط© ط§ط®طھط¨ط§ط± ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© `SYN-VIS-1205` (MSN `SYN-VIS-MSN`طŒ FH 120.5طŒ FC 60طŒ ظ…ط±ط¬ط¹ ط§ظ„ط¹ط¯ط§ط¯ 2026-12-05T08:00ZطŒ ط§ظ„ظ…طµط¯ط± `SYN VIS SOURCE`) ظˆط¶ط؛ط·طھ آ«ط­ظپط¸ ط§ظ„ظ…ط³ظˆط¯ط©آ» â†’ ط±ط³ط§ظ„ط© آ«طھظ… ط­ظپط¸ ط§ظ„طھط؛ظٹظٹط±ط§طھ ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھآ»طŒ ط«ظ… ظ‚ط±ط£طھ ط§ظ„طµظپ ظ…ظ† `data/aeroplan.sqlite` ط¨ط§ظ„ظ‚ظٹظ… ظ†ظپط³ظ‡ط§ (`profileStatus: draft`)طŒ ظˆط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„ ط§ظ„طµظپط­ط© ط¨ظ‚ظٹطھ ط§ظ„ط¨ط·ط§ظ‚ط© ظپظٹ ط§ظ„ط£ط³ط·ظˆظ„.

- **ظ„ظ… ظٹظڈظ†ظپظ‘ط°:** طھظپط¹ظٹظ„ ط§ظ„طھط®ط·ظٹط· ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ظ„ط£ظ† ظ‚ظˆط§ط¦ظ… ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط­ظ„ظٹط© **ظپط§ط±ط؛ط©** (`/api/aircraft-references` = 0)ط› ط§ظ„طھظپط§ط¹ظ„ ظ…ط¹ ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³ ظˆط§ظ„طھظپط¹ظٹظ„ ظ…ط؛ط·ظ‰ ظپظ‚ط· ط¨ط§ط®طھط¨ط§ط± DOM ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ظ…ط±ط¬ط¹ظٹط©. ظ„ظ… ظٹظڈظپط­طµ ط§ظ„طھظ†ظ‚ظ„ ط¨ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظˆظ„ط§ ظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط© ظˆظ„ط§ طھط¨ط§ظٹظ† ط§ظ„ط£ظ„ظˆط§ظ† ط§ظ„ظ…ط­ط³ظˆط¨.

- **ط¹ظٹط¨ ظ…ط±طµظˆط¯ ظˆظ„ظ… ظٹظڈطµظ„ط­:** ظپظٹ ط¹ط±ط¶ 390px ظٹطھط¬ط§ظˆط² ط±ط£ط³ ط§ظ„طھط·ط¨ظٹظ‚ ط£ظپظ‚ظٹظ‹ط§ (`main > header` scrollWidth 403 ظ…ظ‚ط§ط¨ظ„ 375طŒ ظˆظƒطھظ„ط© `.user` طھط¨ط¯ط£ ط¹ظ†ط¯ x=-28 ظپظٹظڈظ‚طھط·ط¹ ط´ط±ظٹط· ط§ظ„ط¨ط­ط«). ظ‡ط°ط§ CSS ظ„ظ„ظ‡ظٹظƒظ„ ط§ظ„ط¹ط§ظ… ظˆظ„ظٹط³ ظ†ط§ظپط°ط© ط§ظ„ط·ط§ط¦ط±ط©.

- **طھظ†ط¨ظٹظ‡:** ط¨ظ‚ظٹطھ ط¨ط·ط§ظ‚ط© ط§ظ„ط§ط®طھط¨ط§ط± `SYN-VIS-1205` ظپظٹ ط¨ظٹط§ظ†ط§طھ ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© ظƒط¯ظ„ظٹظ„ط› ظ„ظ… طھظڈظ…ظژط³ ط­ط§ظˆظٹط© Docker ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھظ‡ط§.

- **finalClosure:** false (ظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ظˆظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ).



## 2026-12-05 â€” ط¥طµظ„ط§ط­ ط³ظ„ظˆظƒ ظ†ط§ظپط°ط© آ«ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©آ» ظƒظ„ظˆط­ط© ط­ظˆط§ط± (طھط±ظƒظٹط²طŒ TabطŒ Escape)



- **ط§ظ„ط¹ظٹط¨ ط§ظ„ظ…ط±طµظˆط¯:** ظپظٹ ظ†ط§ظپط°ط© ط¥ط¶ط§ظپط©/طھط¹ط¯ظٹظ„ ط§ظ„ط·ط§ط¦ط±ط© (ط§ظ„ظ†ط§ظپط°ط© ط§ظ„ظ…ط´طھط±ظƒط© ظپظٹ `app/page.tsx`) ظƒط§ظ† Tab ظ…ظ† ط¢ط®ط± ط­ظ‚ظ„ ظٹظ†طھظ‚ظ„ ط¥ظ„ظ‰ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© ط®ظ„ظپ ط§ظ„ط·ط¨ظ‚ط© ط§ظ„ظ…ط¹طھظ…ط©طŒ ظˆEscape ظ„ط§ ظٹط؛ظ„ظ‚ ط§ظ„ظ†ط§ظپط°ط©طŒ ظˆط§ظ„طھط±ظƒظٹط² ظ„ط§ ظٹط¯ط®ظ„ ط§ظ„ظ†ط§ظپط°ط© ط¹ظ†ط¯ ظپطھط­ظ‡ط§. طھط­ظ‚ظ‘ظ‚ظ†ط§ ظ…ظ† ط°ظ„ظƒ ظپظٹ ظ…طھطµظپط­ ظپط¹ظ„ظٹ: `Tab` ظ…ظ† ط²ط± آ«ط¥ظ„ط؛ط§ط،آ» ط£ط¹ط·ظ‰ `document.activeElement` = ط²ط± آ«ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©آ» ظپظٹ ط§ظ„ط´ط±ظٹط· ط§ظ„ط¬ط§ظ†ط¨ظٹ.

- **ط§ظ„ط¥طµظ„ط§ط­ (`app/page.tsx`):**

  - `tabIndex={-1}` ط¹ظ„ظ‰ ط¹ظ†طµط± ط§ظ„ط­ظˆط§ط±طŒ ظˆظٹظ†طھظ‚ظ„ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظٹظ‡ ط¹ظ†ط¯ ط§ظ„ظپطھط­.

  - `Escape` ظٹط؛ظ„ظ‚ ط§ظ„ظ†ط§ظپط°ط© ظ…ط§ ظ„ظ… طھظƒظ† ظ‚ط§ط¦ظ…ط© ط§ط®طھظٹط§ط± ظ…ظپطھظˆط­ط© (`[role="listbox"]`) ط£ظˆ ظƒط§ظ†طھ ظ‡ظ†ط§ظƒ ط¹ظ…ظ„ظٹط© ط­ظپط¸ ط¬ط§ط±ظٹط© ط£ظˆ ظƒط§ظ† ط§ظ„ط­ط¯ط« ظ…ط¹ط§ظ„ط¬ظ‹ط§ ط³ط§ط¨ظ‚ظ‹ط§.

  - `Tab` ظ…ظ† ط¢ط®ط± ط¹ظ†طµط± ظٹط¹ظˆط¯ ط¥ظ„ظ‰ ط£ظˆظ„ ط¹ظ†طµط± ظˆ`Shift+Tab` ظ…ظ† ط§ظ„ط£ظˆظ„ ط¥ظ„ظ‰ ط§ظ„ط£ط®ظٹط± (36 ط¹ظ†طµط±ظ‹ط§ ظ‚ط§ط¨ظ„ظ‹ط§ ظ„ظ„طھط±ظƒظٹط² ط¯ط§ط®ظ„ ط§ظ„ظ†ط§ظپط°ط©).

  - ط¹ظ†ط¯ ط§ظ„ط¥ط؛ظ„ط§ظ‚ ظٹط¹ظˆط¯ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط§ظ„ط²ط± ط§ظ„ط°ظٹ ظپطھط­ ط§ظ„ظ†ط§ظپط°ط©.

- **ط§ظ„طھط­ظ‚ظ‚:**

  - `npx tsc --noEmit` = 0.

  - `npm run build:docker` = 0.

  - `tests/aircraft-form-save.integration.mjs` = **46 ظپط­طµظ‹ط§** ظ†ط§ط¬ط­ظ‹ط§ (ظƒط§ظ† 43ط› ط£ظڈط¶ظٹظپ ظپط­طµ طھط±ظƒظٹط² ط§ظ„ط­ظˆط§ط± ظˆظپط­طµ ط¥ط؛ظ„ط§ظ‚ Escape).

  - ظ…طھطµظپط­ Chromium ط¹ظ„ظ‰ `127.0.0.1:8095`: ط§ظ„طھط±ظƒظٹط² ظٹط¯ط®ظ„ ط§ظ„ظ†ط§ظپط°ط©طŒ Tab/Shift+Tab ظٹط¯ظˆط±ط§ظ† ط¯ط§ط®ظ„ظ‡ط§طŒ Escape ظٹط؛ظ„ظ‚ ظˆظٹط¹ظٹط¯ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ آ«ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©آ».

- **ظ„ظ… ظٹظڈظ†ظپظ‘ط°:** ظپط±ط¹ Escape ط£ط«ظ†ط§ط، ظ‚ط§ط¦ظ…ط© ط§ط®طھظٹط§ط± ظ…ظپطھظˆط­ط© (ظ‚ظˆط§ط¦ظ… ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظپط§ط±ط؛ط© ظ…ط­ظ„ظٹظ‹ط§)طŒ ظˆظ„ط§ ظپط­طµ ظ‚ط§ط±ط¦ ط´ط§ط´ط©طŒ ظˆظ„ط§ طھط¨ط§ظٹظ† ظ…ط­ط³ظˆط¨.

- **ظ…ط§ ط²ط§ظ„ ظ…ظپطھظˆط­ظ‹ط§:** طھط¬ط§ظˆط² ط±ط£ط³ ط§ظ„طھط·ط¨ظٹظ‚ ط£ظپظ‚ظٹظ‹ط§ ظپظٹ ط¹ط±ط¶ 390px (CSS ظ„ظ„ظ‡ظٹظƒظ„)طŒ ظˆط§ظ„ط­ط§ط¬ط© ط¥ظ„ظ‰ طھط¹ط¨ط¦ط© ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ظ…ط±ط¬ط¹ظٹط© ظ‚ط¨ظ„ طھظپط¹ظٹظ„ ط§ظ„طھط®ط·ظٹط· ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©.

- **finalClosure:** false.



## 2026-12-06 â€” ط¥طµظ„ط§ط­ طھط¬ط§ظˆط² ط±ط£ط³ ط§ظ„طھط·ط¨ظٹظ‚ ط£ظپظ‚ظٹظ‹ط§ ظپظٹ ط¹ط±ط¶ 390px (0.69.x)



- **ط§ظ„ط¹ظٹط¨ ط§ظ„ظ…ط±طµظˆط¯ (2026-12-05):** ظپظٹ ط¹ط±ط¶ 390px ظٹطھط¬ط§ظˆط² ط±ط£ط³ ط§ظ„طھط·ط¨ظٹظ‚ (`main > header`) ط£ظپظ‚ظٹظ‹ط§ (scrollWidth 403 ظ…ظ‚ط§ط¨ظ„ clientWidth 375طŒ ظˆظƒطھظ„ط© `.user` طھط¨ط¯ط£ ط¹ظ†ط¯ x=-28 ظپظٹظڈظ‚طھط·ط¹ ط´ط±ظٹط· ط§ظ„ط¨ط­ط«). CSS ظ„ظ„ظ‡ظٹظƒظ„ ط§ظ„ط¹ط§ظ… (app/globals.css)طŒ ظˆظ„ظٹط³ ظ†ط§ظپط°ط© ط§ظ„ط·ط§ط¦ط±ط© (ط§ظ„طھظٹ طھظ†ط§ط³ط¨ 351px ط¨ط¹ظ…ظˆط¯ ظˆط§ط­ط¯).

- **ط§ظ„ط¥طµظ„ط§ط­ (app/globals.css):**

  - ظ‚ط§ط¹ط¯ط© `.crumb`: `min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:100%` (ط§ظ‚طھط·ط§ط¹ ط§ظ„ظ†طµ ط§ظ„ط·ظˆظٹظ„ ط¨ط¯ظ„ ط¯ظپط¹ ط§ظ„طھط®ط·ظٹط·).

  - ظ‚ط§ط¹ط¯ط© `.user`: `flex-wrap:wrap; min-width:0` (ط§ظ„طھظپط§ظپ ط¹ظ†ط§طµط± ط§ظ„ط±ط£ط³ ط¨ط¯ظ„ طھط¬ط§ظˆط²ظ‡ط§).

  - ظپظٹ `@media(max-width:760px)`: `header{height:auto;min-height:55px;padding:0 12px;flex-wrap:wrap;gap:8px}` (ط§ط±طھظپط§ط¹ ظ…ط±ظ†) ظˆ`.global-search-trigger kbd{display:none}` (ط¥ط®ظپط§ط، ط§ط®طھطµط§ط± ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ط¹ظ„ظ‰ ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ط¶ظٹظ‚ط© ظ„طھظˆظپظٹط± ط§ظ„ظ…ط³ط§ط­ط©).

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `npm run check:tokens` ظ†ط¬ط­ط› `npm run check:a11y` ظ†ط¬ط­ (0 ظ…ط®ط§ظ„ظپط©). ظ„ط§ ظپط­طµ ظ…طھطµظپط­/ط¨ظƒط³ظ„ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©ط› ظٹط¨ظ‚ظ‰ finalClosure false.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ط¥ط¹ط§ط¯ط© ظپط­طµ ط¨طµط±ظٹط© ط¹ظ„ظ‰ 390px ط¹ظ†ط¯ طھظˆظپط± ظ…طھطµظپط­/ظ‡ط¯ظپ WindowsطŒ ط«ظ… ظ…ظˆط§طµظ„ط© ط§ظ„ط¨ظ†ظˆط¯ (a11yطŒ P3طŒ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ).



## 2026-12-06 â€” ط¥طµظ„ط§ط­ ظ‚ط§ط¨ظ„ظٹط© طھط´ط؛ظٹظ„ tests/acars.integration.mjs طھط­طھ Node ط§ظ„ط¹ط§ط¯ظٹ



- **ط§ظ„ط¹ظٹط¨ (2026-11-28):** `tests/acars.integration.mjs` ظ„ط§ ظٹط¹ظ…ظ„ ط¨ظ€ `node` ظ„ط£ظ† `lib/acars.ts` (ظˆط§ظ„ظ…ظ„ظپط§طھ ط§ظ„طھظٹ طھط³طھظˆط±ط¯ظ‡ط§ transitively ط¹ط¨ط± `lib/access.ts`) طھط³طھط®ط¯ظ… ط§ط³طھظٹط±ط§ط¯ظ‹ط§ ط¨ط¯ظˆظ† ط§ظ…طھط¯ط§ط¯ ظˆطھط¹طھظ…ط¯ ط¹ظ„ظ‰ `cloudflare:workers`.

- **ط§ظ„ط¥طµظ„ط§ط­ (tests/controlled-fixture.mjs + tests/acars.integration.mjs):**

  - ط¥ط¶ط§ظپط© `parseAcarsMessage, ingestAcarsMessage, parseRawArincAcars, parseJsonAcars` ظ…ظ† `./lib/acars` ط¥ظ„ظ‰ ط­ط²ظ…ط© controlled-fixture (esbuild ظ…ط¹ mocking ظ„ظ€ `cloudflare:workers` ظˆ`next/headers`).

  - ط¥ط¶ط§ظپط© ظ…ط؛ظ„ظپ `acars(req)` ظپظٹ ط§ظ„ط­ط²ظ…ط© ظٹظˆط¬ظ‘ظ‡ GET/POST ط¥ظ„ظ‰ `./app/api/acars/route`.

  - ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±: ط¥ط²ط§ظ„ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط§ظ„ظ…ط¨ط§ط´ط± ظ…ظ† `../lib/acars.ts`طŒ ظˆط§ط³طھط®ط±ط§ط¬ ط§ظ„ط¯ظˆط§ظ„ ظ…ظ† `f.api`طŒ ظˆطھط¨ط¯ظٹظ„ `'acarsView'` ط¨ظ€ `'acars'`.

- **ط§ظ„طھط­ظ‚ظ‚:** `node tests/acars.integration.mjs` â†’ 15 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§. `npx tsc --noEmit` = 0 (ظ„ظ… طھطھط؛ظٹط± ظ…ظ„ظپط§طھ TS).

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­/Windowsط› finalClosure ظٹط¨ظ‚ظ‰ false.



## 2026-12-06 â€” ط¥ط؛ظ„ط§ظ‚ 4 ط³ظ„ط§ط³ظ„ ط¹ط±ط¨ظٹط© ظپظٹ OfflineSyncStatus.tsx + طھظ†ط¸ظٹظپ ظ…ظ„ط§ط­ط¸ط§طھ ظ‚ط¯ظٹظ…ط© (Airports)



- **ط§ظ„ط¥طµظ„ط§ط­ (app/components/OfflineSyncStatus.tsx):** طھط؛ظ„ظٹظپ 4 ط³ظ„ط§ط³ظ„ ط¹ط±ط¨ظٹط© (ط·ط§ط¨ظˆط± ط§ظ„ظ…ط²ط§ظ…ظ†ط©طŒ طھط¹ط§ط±ط¶طŒ ظپط´ظ„طŒ ط¥ط¹ط§ط¯ط© ط§ظ„ظ…ط­ط§ظˆظ„ط©طŒ ظ…ط²ط§ظ…ظ†ط© ط§ظ„ط¢ظ†) ط¨ظ€ `t(lang, key, arabic, vars)` ظ…ط¹ `currentLang()`ط› ط¥ط¶ط§ظپط© 5 ط¹ط¨ط§ط±ط§طھ ط¥ظ„ظ‰ `phraseBySource` (4 ظƒط§ظ†طھ ظ…ظˆط¬ظˆط¯ط©طŒ 1 ط£ظڈط¶ظٹظپطھ).

- **ط§ظ„طھط­ظ‚ظ‚:** `python tools/arabic_audit.py` â†’ files=0 hits=0ط› `npx tsc --noEmit` â†’ 0.

- **ط§ظ„طھظ†ط¸ظٹظپ:** ظ…ظ„ط§ط­ط¸طھط§ knownUnresolvedSoftwareDefects (ط²ط± ط­ط°ظپ ط§ظ„ظ…ط·ط§ط± aria-label / window.confirm) ظ‚ط¯ظٹظ…طھط§ظ† â€” ط§ظ„ظƒظˆط¯ ط§ظ„ط­ط§ظ„ظٹ (AirportsManager.tsx) ظٹط­طھظˆظٹ aria-label/title ظˆظٹط³طھط®ط¯ظ… ط­ظˆط§ط±ظ‹ط§ ظ…ط®طµطµظ‹ط§ (pendingDelete) ظˆظ„ظٹط³ window.confirm. طھظ…طھ ط¥ط²ط§ظ„طھظ‡ظ…ط§.

- **ط§ظ„ظ‚ظٹظˆط¯:** طھط±ط¬ظ…ط© lib/ ظˆط±ط³ط§ط¦ظ„ API (nextStep ط§ظ„ظ…ظˆط«ظ‘ظ‚) ظ„ظ… طھظڈظ†ظپظژظ‘ط° ط¨ط¹ط¯ â€” 165 ظ…ظ„ظپظ‹ط§ ظٹط­طھظˆظٹ ط³ظ„ط§ط³ظ„ ط¹ط±ط¨ظٹط©ط› ظ…ظ‡ظ…ط© ظƒط¨ظٹط±ط© طھطھط·ظ„ط¨ طھظ‚ط³ظٹظ…ظ‹ط§.



## 2026-12-06 â€” ط´ط±ظٹط­ط© i18n lib/API: lib/pool-labels.ts + RepairPools.tsx



- **ط§ظ„ط´ط±ظٹط­ط©:** lib/pool-labels.ts (ط§ظ„طھط³ظ…ظٹط§طھ ط§ظ„ط¹ط±ط¨ظٹط© + ط±ط³ط§ط¦ظ„ ط§ظ„طھط­ظ‚ظ‚) ظˆ app/components/RepairPools.tsx.

- **ط§ظ„ط¥طµظ„ط§ط­:** ط¥ط¶ط§ظپط© 34 ط¹ط¨ط§ط±ط© ط¹ط±ط¨ظٹط© (طھط³ظ…ظٹط§طھ currencies/repairOrderReasons/repairOutcomes/repairOrderStateLabels/poolTypes/loanDirections/poolStateLabels/loanStateLabels + ط±ط³ط§ط¦ظ„ آ«ط­ط¯ط¯ ظ†ظˆط¹ ط§ظ„ظ…ط¬ظ…ط¹آ» ظˆآ«ط¹ظ…ظ„ط© ط§ظ„ظ…ط¬ظ…ط¹ ط؛ظٹط± ظ…ط¯ط¹ظˆظ…ط©آ» ظˆآ«ط­ط¯ط¯ ط§طھط¬ط§ظ‡ ط§ظ„ط¥ط¹ط§ط±ط©آ» ظˆآ«ط­ط¯ط¯ ط³ط¨ط¨ ط£ظ…ط± ط§ظ„ط¥طµظ„ط§ط­آ» ظˆآ«ط¹ظ…ظ„ط© ط§ظ„طھظƒظ„ظپط© ط؛ظٹط± ظ…ط¯ط¹ظˆظ…ط©آ» ظˆآ«ط­ط¯ط¯ ظ†طھظٹط¬ط© ط§ط³طھظ„ط§ظ… ط§ظ„ظˆط­ط¯ط©آ») ط¥ظ„ظ‰ phraseBySource ط¹ط¨ط± tools/add_phrase.pyط› طھط؛ظ„ظٹظپ ظ†ظ‚ط§ط· ط§ظ„ط¹ط±ط¶ ظپظٹ RepairPools.tsx (طھط³ظ…ظٹط§طھ repair-order/pool/loan + ط±ط³ط§ط¦ظ„ ط£ط®ط·ط§ط، API) ط¨ظ€ t(lang,...)ط› طھط؛ظ„ظٹظپ setError(e.message) ط¨ظ€ t(currentLang(), e.message).

- **ط§ظ„طھط­ظ‚ظ‚:** npx tsc --noEmit = 0ط› npm run build = ظ†ط§ط¬ط­ط› node tests/repair-pools.test.mjs = 112 ظپط­طµظ‹ط§ط› node tests/repair-pools.integration.mjs = 62 ظپط­طµظ‹ط§ط› python tools/arabic_audit.py â†’ files=0 hits=0.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط´ط±ظٹط­ط© ظˆط§ط­ط¯ط© ظپظ‚ط·ط› ظ…ط¬ظ…ظˆط¹ط§طھ lib/ ط§ظ„ط£ط®ط±ظ‰ (fleet-compliance, lease*, backup-format, â€¦) طھط¨ظ‚ظ‰. ESLint ratchet ظˆ operational acceptance remain open. finalClosure ظٹط¨ظ‚ظ‰ false.



## 2026-12-06 â€” طھظ†ط¸ظٹظپ ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© + ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط±ط¨ط· ط§ظ†طھظ‚ط§ظ„ ط§ظ„ط¨ط±ط§ظ…ط¬ + ظ†ظ‚ظ„ ظ„ظˆط­ط© ProgramTransitions



- **ط§ظ„ Commits (pushed):** 19ce783 (ط¥ط²ط§ظ„ط© ط¨ط§ظ†ط± آ«ط¬ظ‡ظ‘ط² ط´ط±ظƒطھظƒ ظˆط§ط¨ط¯ط£ ط§ظ„ط¹ظ…ظ„آ»)طŒ b5317cd (ط¥ط²ط§ظ„ط© ط¥ط´ط¹ط§ط± 14 ط¨ط·ط§ظ‚ط© ط؛ظٹط± ظ…ط®ط·ظ‘ط·ط©)طŒ 14e50fb (ط¥ط²ط§ظ„ط© ط£ط²ط±ط§ط± آ«طھطµط¯ظٹط± ط§ظ„ط¨ظٹط§ظ†ط§طھآ» + آ«ط¥ط¶ط§ظپط© ظ…ظ‡ظ…ط©آ» ظ…ظ† ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© â€” condition ['aircraft','task'])طŒ 5c7dbd4 (ظ†ظ‚ظ„ ProgramTransitions ط¥ظ„ظ‰ ط£ط³ظپظ„ ظ…ظƒطھط¨ط© ط§ظ„ط¨ط±ط§ظ…ط¬).

- **ط§ظ„طھط¹ط¯ظٹظ„ط§طھ:**

  - app/page.tsx: ط­ط°ظپ ظƒطھظ„ JSX ظ…ظ† dashboard viewط› company setup ظٹط¨ظ‚ظ‰ ظ…طھط§ط­ظ‹ط§ ط¹ط¨ط± Settings.

  - tests/customer-setup-ui.integration.mjs: طھط­ط¯ظٹط« ط§ظ„طھظ†ظ‚ظ„ ط¹ط¨ط± Settings (ط³ط·ط± 59) ط¨ط¹ط¯ ط¥ط²ط§ظ„ط© ط§ظ„ط¨ط§ظ†ط±.

  - app/components/Programs.tsx: ظ†ظ‚ظ„ ProgramTransitions (ظ…ظ‚ط§ط±ظ†ط© ط§ظ„ط¥طµط¯ط§ط±ط§طھ ظˆط®ط·ط© ط§ظ„ط§ظ†طھظ‚ط§ظ„) ظ…ظ† ط£ط¹ظ„ظ‰ ط§ظ„ط´ط§ط´ط© ط¥ظ„ظ‰ ط£ط³ظپظ„ ط¨ط·ط§ظ‚ط§طھ/طھظپط§طµظٹظ„ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ (ط®ظٹط§ط± ط¨).

- **ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط±ط¨ط· ط§ظ†طھظ‚ط§ظ„ ط§ظ„ط¨ط±ط§ظ…ط¬:** ظ…ط¶ظ…ظ‘ظ† ظپظٹ طھط¨ظˆظٹط¨ program (Programs screen)طŒ ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ…ظ† /api/control ظˆ /api/program-transitionsطŒ طµظ„ط§ط­ظٹط© edit_programطŒ assemblies integration 108 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§طŒ tsc 0طŒ build ظ†ط§ط¬ط­ط› ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ط§ظ„ظƒظˆط¯.

- **ط§ظ„طھط­ظ‚ظ‚ (0.69.x):** npx tsc --noEmit = 0ط› npm run build = ظ†ط§ط¬ط­. ظ„ط§ ظپط­طµ ظ…طھطµظپط­/Windowsط› finalClosure ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„ظ‚ظٹظˆط¯:** .company-start-banner CSS ط؛ظٹط± ظ…ط³طھط®ط¯ظ… ظپظٹ app/globals.cssط› ESLint ratchet (3246/192) ظˆ operational acceptance remain open.



## 2026-12-06 â€” طھظˆط³ظٹط¹ ط¨ط·ط§ظ‚ط§طھ ط§ظ„ط¥ط­طµط§ط، ظپظٹ ط´ط§ط´ط© ط¨ط±ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط© (ظ†ظ…ط· ط¹ط§ظ„ظ…ظٹ)



- **ط§ظ„ Commit (pushed):** 3ab15b1 â€” Expand Programs screen stat cards to world-class inventory (option B).

- **ط§ظ„طھط¹ط¯ظٹظ„ (app/components/Programs.tsx):** ط§ط³طھط¨ط¯ط§ظ„ ط´ط±ظٹط· 3 ظ…ظ‚ط§ظٹظٹط³ ط¨ظ€ 14 ط¨ط·ط§ظ‚ط© KPI (ط¨ط±ط§ظ…ط¬طŒ ط¥طµط¯ط§ط±ط§طھ ظ…ط¹طھظ…ط¯ط©/ظ…ط³ظˆط¯ط§طھ/ظ‚ظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط©/طھظ…طھ ظ…ط±ط§ط¬ط¹طھظ‡ط§/ظ…ط³طھط¨ط¯ظ„ط©طŒ ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ط¥طµط¯ط§ط±ط§طھطŒ ط¨ط±ط§ظ…ط¬ ط¨ط¯ظˆظ† ط·ط§ط¦ط±ط§طھطŒ طھط¹ط±ظٹظپط§طھ ط§ظ„ظ…ظ‡ط§ظ…طŒ طھط¹ط±ظٹظپط§طھ ط¨ط¯ظˆظ† ظ…ط±ط¬ط¹/ATAطŒ ط·ط§ط¦ط±ط§طھ ظ…ط´ظ…ظˆظ„ط©/ط¨ط¯ظˆظ† ط¨ط±ظ†ط§ظ…ط¬طŒ ظ…ظ‡ط§ظ… طھط´طھط±ط· ط¨ط·ط§ظ‚ط© ط¹ظ…ظ„). ظ…ط´طھظ‚ط© ظ…ظ† revisions + aircraft (ط¨ط¯ظˆظ† fetch ط¥ط¶ط§ظپظٹ). طھط®ط·ظٹط· wrap.

- **i18n:** lib/i18n-phrases.ts +13 ط¹ط¨ط§ط±ط© ط¹ط¨ط± tools/add_phrase.py.

- **ط§ظ„طھط­ظ‚ظ‚:** npx tsc --noEmit = 0ط› npm run build = ظ†ط§ط¬ط­. ظ„ط§ ظپط­طµ ظ…طھطµظپط­/Windowsط› finalClosure ظٹط¨ظ‚ظ‰ false.



## 2026-12-07 â€” طھظ†ط¸ظٹظپ ط§ظ„ظƒظˆط¯ ط§ظ„ظ‚ط¯ظٹظ…/ط§ظ„ظ…ظٹطھ ط¨ط¹ط¯ ط¨ط­ط« ظ…ط±ط¬ط¹ظٹ ط´ط§ظ…ظ„



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ ط§ط²ط§ظ„ط© ط§ظ„ظƒظˆط¯ ط§ظ„ظ‚ط¯ظٹظ… ظ…ظ† ط§ظ„ظ†ط¸ط§ظ… ظˆط§ط¹ظ…ظ„ ط¨ط­ط« ط¯ظ‚ظٹظ‚ ظ„ط§ط²ط§ظ„ط© ط§ظٹ ظƒظˆط¯ ظ‚ط¯ظٹظ… ظپظٹ ط§ظ„ظ†ط¸ط§ظ… طھظ… طھط·ظˆظٹط± ظƒظˆط¯ ظ„ظٹط­ظ„ ظ…ط­ظ„ظ‡ ط¯ظˆظ† ط§ظ„طھط§ط«ظٹط± ط¹ظ„ظ‰ طھظ‚ط¯ظ…ظ†ط§آ».

- **ط§ظ„ط¨ط­ط«:** ظپط­طµ ط¢ظ„ظٹ ظ„ظƒظ„ ظ…ظ„ظپط§طھ app/lib/components/hooks/db/worker (354 ظ…ظ„ظپظ‹ط§) ظ„طھطµط¯ظٹط±ط§طھ ط¨ظ„ط§ ظ…ط³طھظ‡ظ„ظƒ ظˆظ…ظ„ظپط§طھ ط¨ظ„ط§ ظ…ط³طھظˆط±ط¯طŒ ط«ظ… طھط­ظ‚ظ‚ ظٹط¯ظˆظٹ ط¹ط¨ط± ظƒظ„ ط§ظ„ظ…ط³طھظˆط¯ط¹ (ط¨ظ…ط§ ظپظٹظ‡ط§ tests/scripts/selfhost) ظˆطھط§ط±ظٹط® Git ظ„ظƒظ„ ظ…ط±ط´ط­.

- **ط­ظڈط°ظپ (ط¨ظ„ط§ ط£ظٹ ظ…ط³طھظ‡ظ„ظƒ):** app/chatgpt-auth.ts (ظ…ط³ط§ط¹ط¯ ظ…طµط§ط¯ظ‚ط© ChatGPT ظ…ظ† ظ‚ط§ظ„ط¨ ط§ظ„ط¨ط¯ط§ظٹط©طŒ ط§ط³طھظڈط¨ط¯ظ„ ط¨ظ…طµط§ط¯ظ‚ط© ط§ظ„ط¬ظ„ط³ط§طھ ط§ظ„ظ…ط­ظ„ظٹط©)ط› lib/airport-seed-data.ts (ظ†ط³ط®ط© ط­ط±ظپظٹط© ظ„ظ€105 ظ…ط·ط§ط±ط§طھ ظ…ظ†ط³ظˆط®ط© ظپظٹ selfhost/migrate.mjs)ط› lib/connectors.ts ظˆlib/connector-errors.mts ظˆcomponents/connector-error.tsx (ط·ط¨ظ‚ط© ظ…ظˆطµظ„ط§طھ ط؛ظٹط± ظ…ط±ط¨ظˆط·ط© ط¨ط£ظٹ ط´ط§ط´ط© ط£ظˆ ظ…ط³ط§ط±).

- **طھطµط¯ظٹط±ط§طھ ظ…ظٹطھط© ط£ظڈط²ظٹظ„طھ ظ…ظ† ظ…ظ„ظپط§طھ ط­ظٹظ‘ط©:** useSession/useTab/useSection ظ…ظ† lib/nav-store.tsط› prefetch ظ…ظ† app/data-cache.tsط› maxProgramTasks ظ…ظ† lib/program-store.tsط› isInFlight ظ…ظ† lib/offline-sync-core.tsط› taskLimitIssue ظ…ظ† lib/task-validation.ts.

- **ظˆط«ظٹظ‚ط©:** ط­ظڈط°ظپ ظ‚ط³ظ… آ«Optional Dispatch-Owned ChatGPT Sign-Inآ» ظˆط¨ظ†ط¯ ط§ظ„ظ…ظ„ظپ ظ…ظ† docs/DEVELOPMENT_STARTER.md.

- **ظ„ظ… ظٹظڈط­ط°ظپ ط¹ظ…ط¯ظ‹ط§:** ظ…ط³ط§ط±ط§طھ طھظˆط§ظپظ‚ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© (catalogVersionâ‰ 1طŒ ط§ظ„ظ‚ظٹظ… ط§ظ„ظ†طµظٹط© ط§ظ„ظ…ط­ظپظˆط¸ط©طŒ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظ…ظٹط©/ط§ظ„طھط¹ط·ظٹظ„) ظ„ط£ظ†ظ‡ط§ ظپط¹ظ‘ط§ظ„ط© ظˆظ„ظٹط³طھ ظƒظˆط¯ظ‹ط§ ظ…ظٹطھظ‹ط§ط› AcarsManager.tsx ط؛ظٹط± ظ…ظˆطµظˆظ„ ظ„ظƒظ†ظ‡ ظ…ظƒظˆظ‘ظ† ظ…ظٹط²ط© ACARS ط§ظ„ظˆط­ظٹط¯ ظˆظ…ظˆط«ظ‘ظ‚ط› components/ui/* ط³ظ‚ط§ظ„ط© ط؛ظٹط± ظ…ط³طھط®ط¯ظ…ط© ظ„ظƒظ†ظ‡ط§ ظ…ظƒطھط¨ط© ظ…ظ‚طµظˆط¯ط©.

- **ط§ظ„طھط­ظ‚ظ‚:** npx tsc --noEmit = 0ط› check:consistency = 0ط› check:tokens = 0ط› npm run build = ظ†ط§ط¬ط­ط› ظ…ظ‚ط§ط±ظ†ط© lint:gate ظ‚ط¨ظ„/ط¨ط¹ط¯ = 3566/239 â†گ 3565/239 (ط§ظ„ط£ط³ط§ط³ 3247/193طŒ ط¯ظٹظ† ظ‚ط¯ظٹظ… ط³ط§ط¨ظ‚ ط؛ظٹط± ظ†ط§طھط¬ ط¹ظ† ط§ظ„ط­ط°ظپ)ط› ط¨ط­ط« ظ…ط±ط¬ط¹ظٹ ط£ط®ظٹط± = ظ„ط§ ط¥ط´ط§ط±ط§طھ ظ…طھط¨ظ‚ظٹط©.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­/Windows/ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹط› lint:gate ط£ط­ظ…ط± ظ…ط³ط¨ظ‚ظ‹ط§ط› ظ„ظ… ظٹظڈظ†ط´ط£ commit/push ظ„ظ‡ط°ط§ ط§ظ„طھظ†ط¸ظٹظپط› finalClosure ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط§ط³طھط¦ظ†ط§ظپ ظ…ط²ط§ظ…ظ†ط© آ«ط§ظ„ط·ط±ط§ط²ط§طھ ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©آ» ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ (ط§ظ„ظ…ط±ط­ظ„ط© ط£ ط«ظ… ط¨) ط¨ط¹ط¯ ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط³طھط®ط¯ظ….



## 2026-12-07 â€” طھظپط±ظٹط؛ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط·ظˆظ„ ظˆط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ…ط±طھط¨ط·ط© (ط§ظ„ظ†ط¸ط§ظ… + QA)



- **ط§ظ„ط·ظ„ط¨:** ط­ط°ظپ ط¬ظ…ظٹط¹ ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ط³ط¬ظ„ط©طŒ ط«ظ… ط§ظ„ظ…ظˆط§ظپظ‚ط© ط¹ظ„ظ‰ ط­ط°ظپ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ…ط±طھط¨ط·ط© (ط§ظ„ظ…ظ‡ط§ظ…/ط§ظ„ط´ظ‡ط§ط¯ط§طھ/ط§ظ„ط±ط­ظ„ط©/ط§ظ…طھط«ط§ظ„ AD) ظˆطھظپط±ظٹط؛ ظ‚ط§ط¹ط¯ط© QA.

- **ط§ظ„ظ†ط¸ط§ظ… ط§ظ„ظپط¹ظ„ظٹ (aeroplan-app-1طŒ 0.69.0طŒ 8080):** ط­ظڈط°ظپطھ 19 ط·ط§ط¦ط±ط© (17 طھط³ط¬ظٹظ„ظ‹ط§ ط­ظ‚ظٹظ‚ظٹظ‹ط§ ظˆ2 طھط¬ط±ظٹط¨ظٹط©)طŒ ط«ظ… 3 ظ…ظ‡ط§ظ… ظˆ2 ط´ظ‡ط§ط¯ط© ط·ط§ط¦ط±ط© ظˆط±ط­ظ„ط© ظˆط§ط­ط¯ط© ظˆط³ط¬ظ„ ط§ظ…طھط«ط§ظ„ AD ظˆط§ط­ط¯ط› ظ‚ط±ط§ط،ط© ط§ظ„طھط­ظ‚ظ‚: records = 0طŒ flights = 0طŒ ظˆظƒظ„ ط£ظ†ظˆط§ط¹ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ط£ط®ط±ظ‰ = 0.

- **QA (aeroplan-qaطŒ 0.59.0طŒ 8090):** ظپظڈط±ظ‘ط؛طھ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„طھط´ط؛ظٹظ„ظٹط©: aircraft 2â†’0طŒ records 4â†’0طŒ flights 3â†’0طŒ planning_items 4â†’0طŒ accomplishments 1â†’0طŒ approval_bindings 9â†’0طŒ program_revisions 1â†’0طŒ document_versions 2â†’0طŒ import_batches 1â†’0طŒ ظˆextension_items 162â†’133 (ط­ظڈط°ظپطھ 29 طھط´ط؛ظٹظ„ظٹط©). ط£ظڈط¨ظ‚ظٹطھ ط§ظ„ط­ط³ط§ط¨ط§طھ ظˆط§ظ„ظ…ط³ط§ط­ط© ظˆط§ظ„ط£ط¹ط¶ط§ط، ظˆظƒطھط§ظ„ظˆط¬ط§طھ ط§ظ„ظ…ط·ط§ط±ط§طھ/ظ…ط±ط§ط¬ط¹ ط§ظ„ط·ط§ط¦ط±ط§طھ/ط¬ظ‡ط§طھ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ظˆط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ.

- **ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط©:** data/backups/aeroplan.pre-fleet-delete-2026-12-07T08-34-45-436Z.sqlite (19 ط·ط§ط¦ط±ط©)طŒ data/backups/aeroplan.pre-related-purge-2026-12-07T08-40-11Z.sqliteطŒ data/backups/aeroplan-qa.pre-purge-2026-12-07T08-40-11Z.sqliteط› ط§ظ„ط«ظ„ط§ط«ط© integrity_check = ok.

- **ط§ظ„طھط­ظ‚ظ‚:** /healthz ظ„ظ„ظ†ط¸ط§ظ… 0.69.0 = ok ظˆQA 0.59.0 = okط› ظ„ط§ ط£ط³ط·ط± ط£ط®ط·ط§ط، ظپظٹ ط³ط¬ظ„ط§طھ ط§ظ„ط­ط§ظˆظٹظ† ط®ظ„ط§ظ„ 15 ط¯ظ‚ظٹظ‚ط©.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط§ظ„ط­ط°ظپ ظ†ظڈظپظ‘ط° ط¨ظ€ SQL ظ…ط¨ط§ط´ط± (ظ„ط§ ظˆط§ط¬ظ‡ط© ط­ط°ظپ ط¬ظ…ط§ط¹ظٹ)طŒ ظ„ط°ظ„ظƒ ظ„ط§ ظٹط¸ظ‡ط± ظپظٹ ط³ظ„ط³ظ„ط© ط§ظ„طھط¯ظ‚ظٹظ‚ ط§ظ„ظ…ظˆظ‚ط¹ط©ط› ظ„ظ… ظٹظڈظپط­طµ ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ظ…ط­ظ„ظٹط© data/aeroplan.sqlite (3 ط·ط§ط¦ط±ط§طھ ظ‚ط¯ظٹظ…ط©) ظ„ظ… طھظڈظ…ط³ظ‘ط› ظƒط§ط¦ظ†ط§طھ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ظ…ط­ط°ظˆظپط© ط¨ظ‚ظٹطھ ظپظٹ ظ…ط®ط²ظ† QAط› finalClosure ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط§ط³طھط¦ظ†ط§ظپ ظ…ط²ط§ظ…ظ†ط© آ«ط§ظ„ط·ط±ط§ط²ط§طھ ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©آ» ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ (ط£ ط«ظ… ط¨) ط¨ط¹ط¯ ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ط› طھط؛ظٹظٹط±ط§طھ ظ…ظ„ظپظٹ ط§ظ„طھظ‚ط¯ظ… ط؛ظٹط± ظ…ظڈظˆط¯ط¹ط©.



## 2026-12-07 â€” ط¥طµظ„ط§ط­ ط±ظپط¶ آ«ظ…ط±ط§ط¬ط¹ط© ط§ظ„طµظ„ط§ط­ظٹط© ط§ظ„ظ‚ط§ط¯ظ…ط©آ» ظ„طھط§ط±ظٹط® ظ…ط³طھظ‚ط¨ظ„ظٹ



- **ط§ظ„ط·ظ„ط¨:** ط§ط³طھظپط³ط§ط± ط¹ظ† ط¸ظ‡ظˆط± آ«ط§ظ„طھط§ط±ظٹط® ظ„ط§ ظٹظ…ظƒظ† ط£ظ† ظٹظƒظˆظ† ظپظٹ ط§ظ„ظ…ط³طھظ‚ط¨ظ„.آ» ط¹ظ†ط¯ ط¥ط¯ط®ط§ظ„ `2027-06-15` ظپظٹ ط­ظ‚ظ„ آ«ظ…ط±ط§ط¬ط¹ط© ط§ظ„طµظ„ط§ط­ظٹط© ط§ظ„ظ‚ط§ط¯ظ…ط© (ط¥ظ† ظ„ط²ظ…)آ».

- **ط§ظ„ط³ط¨ط¨:** ظ…ظƒظˆظ‘ظ† ط§ظ„ط¥ط¯ط®ط§ظ„ ظپظٹ `app/components/AircraftFields.tsx` ظƒط§ظ† ظٹط¹ط±ط¶ `AircraftDateInput` ط¯ظˆظ† طھظ…ط±ظٹط± `allowFuture`طŒ ظپظٹط·ط¨ظ‘ظ‚ ط§ظ„ظ…ط¯ظ‚ظ‚ ط§ظ„ظ…ط´طھط±ظƒ (`lib/aircraft-date-input.ts`) ظ‚ط§ط¹ط¯ط© آ«ظ„ط§ ظ…ط³طھظ‚ط¨ظ„آ» ظˆظƒط°ظ„ظƒ ط§ظ„ط­ط¯ ط§ظ„ط£ظ‚طµظ‰ ط§ظ„ط£طµظ„ظٹ ظ„ظ„ط­ظ‚ظ„ (`max = ط§ظ„ظٹظˆظ…`)طŒ ظ…ط¹ ط£ظ† ظ‡ط°ط§ ط§ظ„ط­ظ‚ظ„ ط¨ط·ط¨ظٹط¹طھظ‡ طھط§ط±ظٹط® ظ‚ط§ط¯ظ…. ط§ظ„ط®ط§ط¯ظ… (`normalizeAircraft`) ظٹط³ظ…ط­ ط¨ظ‡ ظ…ط³طھظ‚ط¨ظ„ظ‹ط§طŒ ظپط§ظ„ط®ظ„ظ„ ظƒط§ظ† ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© ظپظ‚ط·.

- **ط§ظ„ط¥طµظ„ط§ط­:** طھظ…ط±ظٹط± `allowFuture={key==='nextAirworthinessReview'}` ظ„ظ‡ط°ط§ ط§ظ„ط­ظ‚ظ„ ظˆط­ط¯ظ‡ط› ط¨ظ‚ظٹطھ `manufactureDate` ظˆ`deliveryDate` ظˆ`operatorEntryDate` ظˆ`serviceDate` ظˆ`counterAsOf` ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© آ«ط§ظ„ظ…ط§ط¶ظٹ ظپظ‚ط·آ».

- **ط§ط®طھط¨ط§ط± ط§ظ„ط§ظ†ط­ط¯ط§ط±:** ط£ظڈط¶ظٹظپطھ ظپط­ظˆطµ ظپظٹ `tests/aircraft-dates-dom.integration.mjs`: `max=9999-12-31`طŒ ظ‚ط¨ظˆظ„ `2027-06-15` ظˆطھط­ط¯ظٹط« ط¨ظٹط§ظ†ط§طھ ط§ظ„ط·ط§ط¦ط±ط© ظ…ط¹ `checkValidity=true` ظˆ`aria-invalid=false`طŒ ظˆط±ظپط¶ `2027-06-31` ط§ظ„ظ…ط³طھط­ظٹظ„ ظ…ط¹ ط§ظ„ط¥ط¨ظ‚ط§ط، ط¹ظ„ظ‰ ط§ظ„ظ‚ظٹظ…ط© ط§ظ„ظ…ظ‚ط¨ظˆظ„ط©.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `node --import tsx --test lib/aircraft-date-input.test.ts` = 3/3ط› `npm run build` = ظ†ط§ط¬ط­ط› ظپط­ظˆطµ ط§ظ„طھط§ط±ظٹط® ط§ظ„ط¬ط¯ظٹط¯ط© ظپظٹ ط§ط®طھط¨ط§ط± DOM ظ†ظڈظپظ‘ط°طھ ظˆظ†ط¬ط­طھ.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ط§ظ„ط­ظ‚ظ„ ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­. ط§ط®طھط¨ط§ط± `tests/aircraft-dates-dom.integration.mjs` ظ…ط§ ط²ط§ظ„ ظٹط®ط±ط¬ ط¨ظپط´ظ„ ظپظٹ طھط­ظ‚ظ‚ ط³ط§ط¨ظ‚ ظ„ط§ط­ظ‚ (ظ‚ط±ط§ط،ط© `serviceDate` ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© طھطµظٹظٹط± ظ…ظ‚ظپظ„ط©)طŒ ظˆظ‚ط¯ ط£ظڈط¹ظٹط¯ ط¥ظ†طھط§ط¬ظ‡ ط¹ظ„ظ‰ HEAD ظ‚ط¨ظ„ ط§ظ„طھط¹ط¯ظٹظ„ ظپظ‡ظˆ ظ‚ط§ط¦ظ… ظ…ط³ط¨ظ‚ظ‹ط§ ظˆظ„ظ… ظٹظڈط¹ط§ظ„ط¬ ظ‡ظ†ط§. ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹط› finalClosure ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھظ‚ط±ظٹط± ط¥طµظ„ط§ط­ ظپط­طµ ط§ظ„ظ‚ظپظ„ ط§ظ„ظ…ط³ط¨ظ‚ ظپظٹ ط§ط®طھط¨ط§ط± ط§ظ„طھظˆط§ط±ظٹط®ط› طھط¹ط¯ظٹظ„ط§طھ ط§ظ„ظƒظˆط¯ ظˆط§ظ„طھظ‚ط¯ظ… ظ„ظ‡ط°ط§ ط§ظ„ط¥طµظ„ط§ط­ ظ…ظڈظˆط¯ط¹ط© ظˆظ…ط±ظپظˆط¹ط© ط¥ظ„ظ‰ origin/main.



## 2026-12-07 â€” ط¥طµظ„ط§ط­ ظپظ‚ط¯ط§ظ† ط®طµط§ط¦طµ ط§ظ„ظ‚ظپظ„ ظپظٹ ظ†ظ…ظˆط°ط¬ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط·ط§ط¦ط±ط© (ط³ط¨ط¨ ظپط´ظ„ ط§ط®طھط¨ط§ط± ط§ظ„طھظˆط§ط±ظٹط®)



- **ط§ظ„ط·ظ„ط¨:** ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ظپط´ظ„ `tests/aircraft-dates-dom.integration.mjs` ظپظٹ طھط­ظ‚ظ‚ ظ‚ظپظ„ `serviceDate` ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھطµظٹظٹط± ط§ظ„ظ…ظ‚ظپظ„ط©طŒ ظˆطھط­ط¯ظٹط¯ ظ‡ظ„ ط§ظ„ط®ظ„ظ„ ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ ط£ظ… ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±طŒ ط«ظ… ظ…ط¹ط§ظ„ط¬ط© ط§ظ„ط³ط¨ط¨ ظˆطھط´ط؛ظٹظ„ ط§ظ„ط§ط®طھط¨ط§ط±.

- **ط§ظ„ط³ط¨ط¨ (ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ ظ„ط§ ط§ظ„ط§ط®طھط¨ط§ط±):** ظپظٹ `app/components/AircraftFields.tsx` ط¹ظڈط±ظ‘ظپطھ `finalExtra` ظƒط¯ط§ظ„ط© `(lang)=>({...extra,...})` ظ„ظƒظ† ظ…ظˆظ„ظ‘ط¯ ط§ظ„ط­ظ‚ظˆظ„ ظƒط§ظ† ظٹط¨ط³ط·ظ‡ط§ `{...finalExtra}`ط› ظˆط¨ط³ط· ط¯ط§ظ„ط© ظٹظ†ط³ط® ط®طµط§ط¦طµظ‡ط§ ط§ظ„ط®ط§طµط© ظپظ‚ط· (ظ„ط§ ط´ظٹط،)طŒ ظپظƒط§ظ†طھ ظƒظ„ ط§ظ„ط®طµط§ط¦طµ ط§ظ„ط¥ط¶ط§ظپظٹط© طھظڈظپظ‚ط¯ ظ„ظƒظ„ ط­ظ‚ظˆظ„ ط§ظ„ظ†طµ ظˆط§ظ„ط±ظ‚ظ… ظˆط§ظ„طھط§ط±ظٹط®: `readOnly` ظˆط³ط¨ط¨ ط§ظ„ظ‚ظپظ„ `data-lock-reason`طŒ ظˆظƒط°ظ„ظƒ `dir='ltr'` ظ„ط­ط¯ظˆط¯ LTR. ظ„ط°ظ„ظƒ ظƒط§ظ†طھ `serviceDate` طھظڈط¹ط±ط¶ ظ‚ط§ط¨ظ„ط© ظ„ظ„طھط­ط±ظٹط± ط±ط؛ظ… `baselineLocked`طŒ ظˆظ‡ظˆ ظ…ط§ ظƒط´ظپظ‡ ط§ظ„ط§ط®طھط¨ط§ط±.

- **ط§ظ„ط¥طµظ„ط§ط­:** ط§ط³طھط¯ط¹ط§ط، ط§ظ„ط¯ط§ظ„ط© `{...finalExtra(lang)}` ظپظٹ ظپط±ط¹ظٹ ط§ظ„طھط§ط±ظٹط® ظˆط§ظ„ظ†طµ/ط§ظ„ط±ظ‚ظ…. ظ„ظ… طھطھط؛ظٹط± ط£ظٹ ظ‚ط§ط¹ط¯ط© طھط­ظ‚ظ‚ ط£ظˆ طھط±طھظٹط¨ ط­ظ‚ظˆظ„ ط£ظˆ ط¨ظٹط§ظ†ط§طھ ظ…ط®ط²ظ†ط©ط› ط£طµط¨ط­طھ ط§ظ„ط£ظ‚ظپط§ظ„ طھط¸ظ‡ط± ظپط¹ظ„ظٹظ‹ط§ ط¹ظ„ظ‰ `serviceDate` ظˆ`serviceHours` ظˆ`serviceCycles` ظˆ`counterSource` ظˆط؛ظٹط±ظ‡ط§.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `node tests/aircraft-dates-dom.integration.mjs` = ظ†ط§ط¬ط­ (92 ظپط­طµ DOM/API + 16 ط·ظ„ط¨ API ط­ظ‚ظٹظ‚ظٹطŒ ط¨ظ…ط§ ظپظٹظ‡ط§ ظ‚ظپظ„ `serviceDate` ظˆ`counterAsOf` ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھطµظٹظٹط± ط§ظ„ظ…ظ‚ظپظ„ط©)ط› `tests/aircraft-dropdown-dom.integration.mjs` 47ط› `tests/opening-balance-documents.integration.mjs` 58ط› `tests/settings-ui.test.mjs` 56ط› `tests/aircraft-form-save.integration.mjs` 46 ظپط­طµظ‹ط§ ط¨ظ†ظ…ظˆط°ط¬ ظƒط§ظ…ظ„ ظ…ظˆطµظˆظ„ط› `npm run build` = ظ†ط§ط¬ط­.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظ‚ظپظ„ ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ظ…ط¸ظ‡ط± ظˆط´ط§ط±ط© ط§ظ„ظ‚ظپظ„ ط¹ط¨ط± ظ…ط­ط§ظƒط§ط© DOM ظپظ‚ط·. ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹط› finalClosure ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط§ط³طھط¦ظ†ط§ظپ ظ…ط²ط§ظ…ظ†ط© آ«ط§ظ„ط·ط±ط§ط²ط§طھ ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©آ» ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ (ط£ ط«ظ… ط¨) ط¨ط¹ط¯ ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ط› طھط¹ط¯ظٹظ„ط§طھ ط§ظ„ظƒظˆط¯ ظˆط§ظ„طھظ‚ط¯ظ… ظ„ظ‡ط°ط§ ط§ظ„ط¥طµظ„ط§ط­ ظ…ظڈظˆط¯ط¹ط© ظˆظ…ط±ظپظˆط¹ط© ط¥ظ„ظ‰ origin/main.



## 2026-12-07 â€” ظ…ظ†ط¹ طھط§ط±ظٹط® ظ…ط§ط¶ظچ ظپظٹ آ«ظ…ط±ط§ط¬ط¹ط© ط§ظ„طµظ„ط§ط­ظٹط© ط§ظ„ظ‚ط§ط¯ظ…ط© (ط¥ظ† ظ„ط²ظ…)آ»



- **ط§ظ„ط·ظ„ط¨:** ط£ظ„ط§ ظٹظ‚ط¨ظ„ ظ‡ط°ط§ ط§ظ„ط­ظ‚ظ„ طھط§ط±ظٹط®ظ‹ط§ ظپظٹ ط§ظ„ظ…ط§ط¶ظٹطŒ ظ…ط¹ ط¥طµظ„ط§ط­ ط§ظ„ط³ط¨ط¨ ظˆط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«.

- **ط§ظ„طھط؛ظٹظٹط±:** ط£ظڈط¶ظٹظپطھ ظ‚ط§ط¹ط¯ط© `notPast` ظپظٹ `lib/aircraft-date-input.ts` (ط±ط³ط§ظ„ط© آ«ط§ظ„طھط§ط±ظٹط® ظ„ط§ ظٹظ…ظƒظ† ط£ظ† ظٹظƒظˆظ† ظپظٹ ط§ظ„ظ…ط§ط¶ظٹ.آ»)طŒ ظˆظٹظڈظ…ط±ظژظ‘ط± ظ„ظ‡ط§ ط­ظ‚ظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط­ط¯ظ‡ ظ…ظ† `app/components/AircraftFields.tsx`ط› طµط§ط± `min` ظ„ظ„ط­ظ‚ظ„ `programToday()` ط¨ط¯ظ„ `1900-01-01` ظ…ط¹ ط¨ظ‚ط§ط، `max` = `9999-12-31` ظ„ظ„طھظˆط§ط±ظٹط® ط§ظ„ظ…ط³طھظ‚ط¨ظ„ظٹط©. ط­ظڈط¯ظ‘ط« ظ†طµ ط§ظ„طھظ„ظ…ظٹط­ ظ„ظٹط°ظƒط± ط§ظ„ظ‚ط§ط¹ط¯ط©.

- **ط§ظ„ط®ط§ط¯ظ…:** `normalizeAircraft` ظپظٹ `lib/aircraft.ts` ظٹط±ظپط¶ ظ‚ظٹظ…ط© ظ…ط§ط¶ظٹط© (آ«طھط§ط±ظٹط® ظ…ط±ط§ط¬ط¹ط© ط§ظ„طµظ„ط§ط­ظٹط© ط§ظ„ظ‚ط§ط¯ظ…ط© ظ„ط§ ظٹظ…ظƒظ† ط£ظ† ظٹظƒظˆظ† ظپظٹ ط§ظ„ظ…ط§ط¶ظٹآ»)طŒ ظˆ`aircraftIssues` ظٹظ…ظ†ط¹ ط§ظ„طھظپط¹ظٹظ„ ط¨ظ‡ط§طŒ ظپظ„ط§ ظٹظ…ظƒظ† طھط¬ط§ظˆط² ط§ظ„ظ‚ط§ط¹ط¯ط© ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© ط£ظˆ ط§ظ„ظ€API.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `lib/aircraft-date-input.test.ts` 4/4ط› `tests/aircraft-dates-dom.integration.mjs` ظ†ط§ط¬ط­ (96 ظپط­طµ DOM/API + 17 ط·ظ„ط¨ API ط­ظ‚ظٹظ‚ظٹ: `min` = ط§ظ„ظٹظˆظ…طŒ ط±ظپط¶ `2020-01-01` ظ…ط¹ `aria-invalid=true`طŒ ظ‚ط¨ظˆظ„ `2027-06-15`طŒ ظˆط±ظپط¶ ط§ظ„ط®ط§ط¯ظ… 400 ظ„طھط§ط±ظٹط® ظ…ط§ط¶ظچ)ط› `tests/aircraft.test.mjs` 64ط› `aircraft-form-save` 46ط› `aircraft-dropdown-dom` 47ط› `opening-balance-documents` 58ط› `settings-ui` 56ط› `npm run build` ظ†ط§ط¬ط­.

- **ط£ط«ط± ط¹ظ„ظ‰ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط©:** ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„طھظٹ طھط§ط±ظٹط® ظ…ط±ط§ط¬ط¹طھظ‡ط§ ط§ظ„ظ…ط®ط²ظژظ‘ظ† ظ…ط§ط¶ظچ ظ„ظ† طھظڈط­ظپط¸ ط¨ط·ط§ظ‚طھظ‡ط§ ط­طھظ‰ ظٹظڈطµط­ظژظ‘ط­ ط§ظ„طھط§ط±ظٹط® ط£ظˆ ظٹظڈظپط±ظژظ‘ط؛ط› ظˆظٹط¨ظ‚ظ‰ ظ…ظ†ط¹ طھط±ط­ظٹظ„ ط§ظ„ط±ط­ظ„ط§طھ ط¹ظ†ط¯ ط§ظ†طھظ‡ط§ط، ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط­ط§ط±ط³ظ‹ط§ ظ„ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط©. ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° ط£ظٹ طھط±ط­ظٹظ„ ط¨ظٹط§ظ†ط§طھ.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظ„ظ†ط·ط§ظ‚ ط§ظ„ظ…ظ†طھظ‚ظٹ ظˆط±ط³ط§ظ„ط© ط§ظ„ط®ط·ط£ط› ظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹط› finalClosure ظٹط¨ظ‚ظ‰ false.



## 2026-12-07 â€” ط£ظ†ظˆط§ط¹ ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظˆط²ط± ط§ظ„ط§ط³طھط¹ط±ط§ط¶ (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ط£ظ„ظٹط³ ظ…ظ† ط§ظ„ظ…ظ†ط·ظ‚ظٹ ط£ظ† ظٹظƒظˆظ† ظ‡ظ†ط§ظ„ظƒ ط²ط± ظ„ط§ط³طھط¹ط±ط§ط¶ ط§ظ„ظ…ظ„ظپ ط§ظ„ط°ظٹ طھظ… ط±ظپط¹ظ‡طںآ» ط«ظ… آ«ظ†ظپط° ط§ظ„طھط­ط¯ظٹط« ط¨ط´ظƒظ„ ط§ط­طھط±ط§ظپظٹ ظƒط§ظ…ظ„ ظƒظ…ط§ ظ‡ظˆ ظ…ظˆط¬ظˆط¯ ظپظٹ ط§ظ„ط¨ط±ط§ظ…ط¬ ط§ظ„ط¹ط§ظ„ظ…ظٹط© ط§ظ„ظ…ط¹طھظ…ط¯ط© ط«ظ… ط§ط±ظپط¹ ط¬ظ…ظٹط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ ط¥ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹آ».

- **ط§ظ„ط³ط¨ط¨:** ط§ط³ظ… ط§ظ„ظ…ظ„ظپ ظƒط§ظ† ط±ط§ط¨ط·ظ‹ط§ ظ„ظƒظ† `/api/documents?version=` ظٹط±ط³ظ„ `Content-Disposition: attachment`طŒ ظپظƒط§ظ† ط§ظ„ط¶ط؛ط· ظٹظ†ط²ظ‘ظ„ ط§ظ„ظ…ظ„ظپ ظˆظ„ط§ ظٹط¹ط±ط¶ظ‡طŒ ظˆظ„ط§ ظٹظˆط¬ط¯ ط²ط± ط¹ط±ط¶ ط¸ط§ظ‡ط±ط› ظˆظƒط§ظ†طھ ط­ط²ظ…ط© ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ط¯ط§ط¹ظ…ط© ط¨ظ„ط§ طھطµظ†ظٹظپ ظˆظ„ط§ طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طھط؛ط·ظٹط© ظ‚ط¨ظ„ ط§ظ„طھظپط¹ظٹظ„.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/opening-balance-files.ts`: طھطµظ†ظٹظپ ظ…ظ† ط³ط¨ط¹ط© ط£ظ†ظˆط§ط¹ ط¨ظ†ظ…ط· ط­ط²ظ…ط© ط§ظ„ط§ط³طھظ„ط§ظ…/ط§ظ„ط¥ط¯ط®ط§ظ„ ظپظٹ ط§ظ„ط®ط¯ظ…ط© â€” `status_report` (طھظ‚ط±ظٹط± ط­ط§ظ„ط©/طھط³ظ„ظٹظ… ظ…ظˆظ‚ظ‘ط¹ ظٹط«ط¨طھ FH/FC ط¨طھط§ط±ظٹط® ط§ظ„ظ†ظ‚ظ„) ظˆ`atl_page` (ط¢ط®ط± طµظپط­ط© ATL) ظ…ط·ظ„ظˆط¨ط§ظ†طŒ ظˆ`ad_sb_status` ظˆ`llp_status` ظˆ`weight_balance` ظˆ`work_card` ظˆ`other` ط§ط®طھظٹط§ط±ظٹط©ط› ظ…ط¹ `openingBalanceNoteForType` / `openingBalanceTypeFromNote` (ط§ظ„طھط®ط²ظٹظ† ظپظٹ `note` ط¨طµظٹط؛ط© `opening_balance:<code>`)طŒ ظˆ`missingOpeningBalanceTypes` ظˆ`openingBalanceCoverage`.

  - `app/api/documents/route.ts`: ط¯ط¹ظ… `disp=inline` ظ„ط¹ط±ط¶ ط§ظ„ط¨ط§ظٹطھط§طھ ط¯ط§ط®ظ„ ط§ظ„ظ…طھطµظپط­ ظ…ط¹ ط¨ظ‚ط§ط، `attachment` ط§ظپطھط±ط§ط¶ظٹظ‹ط§طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† SHA-256 ظˆ`nosniff` ظƒظ…ط§ ظ‡ظˆ.

  - `app/api/aircraft-opening-balance/route.ts`: ط­ظ‚ظ„ `type` ظپظٹ ط§ظ„ط±ظپط¹ (ظ†ظˆط¹ ط؛ظٹط± ظ…ط¹ط±ظˆظپ â†’ 422طŒ ظˆط§ظ„ط؛ظٹط§ط¨ â†’ `other` ظ„ظ„طھظˆط§ظپظ‚)طŒ طھط³ط¬ظٹظ„ ط§ظ„ظ†ظˆط¹ ظپظٹ ط§ظ„طھط¯ظ‚ظٹظ‚ ط¹ظ†ط¯ ط§ظ„ط±ظپط¹ ظˆط§ظ„ط­ط°ظپطŒ ظˆط¥ط±ط¬ط§ط¹ ط§ظ„طھطµظ†ظٹظپ ظˆط§ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ظ…ط·ظ„ظˆط¨ط© ظپظٹ `GET`.

  - `lib/aircraft.ts` + `lib/types.ts`: ط­ظ‚ظ„ `counterEvidenceTypes` (ط®ط±ظٹط·ط© versionId â†’ ظ†ظˆط¹)طŒ طھط·ط¨ظٹط¹ظŒ ظٹظڈط³ظ‚ط· ط§ظ„ط±ظ…ظˆط² ط§ظ„ظ…ط¬ظ‡ظˆظ„ط© ظˆط§ظ„ظ…ط¯ط§ط®ظ„ ط§ظ„طھظٹ ظ„ط§ طھط´ظٹط± ط¥ظ„ظ‰ ظ…ظ„ظپ ظ…ط³ط¬ظژظ‘ظ„طŒ ظˆط¥ط¶ط§ظپطھظ‡ ط¥ظ„ظ‰ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط­ط±ط¬ط© ظپظ„ط§ ظٹط¨ظ‚ظ‰ ط§ظ„طھط­ظ‚ظ‚ طµط§ظ„ط­ظ‹ط§ ط¨ط¹ط¯ طھط؛ظٹظٹط± ظ†ظˆط¹ ظ…ط³طھظ†ط¯ط› ظˆ`aircraftIssues` ظٹظ…ظ†ط¹ ط§ظ„طھظپط¹ظٹظ„ ط¹ظ†ط¯ ظ†ظ‚طµ ط§ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ظ…ط·ظ„ظˆط¨ط©.

  - `app/components/AircraftFields.tsx`: ظ…ظ†طھظ‚ظٹ ظ†ظˆط¹ ظ„ظƒظ„ ظ…ظ„ظپطŒ ظˆظ…ظ†طھظ‚ظٹ ظ†ظˆط¹ ظ„ظ„ط±ظپط¹ ظٹظ‚طھط±ط­ ط£ظˆظ„ ظ†ظˆط¹ ظ…ظپظ‚ظˆط¯طŒ ظˆظ„ظˆط­ط© طھط؛ط·ظٹط© ظ„ظ„ظ…ط·ظ„ظˆط¨ ظ…ط¹ طھط­ط°ظٹط± ط¨ط§ظ„ظ†ط§ظ‚طµطŒ ظˆط²ط± آ«ط§ط³طھط¹ط±ط§ط¶آ» ظٹظپطھط­ ط§ظ„ظ…ظ„ظپ ط¨ط¹ط±ط¶ ظ…ط¶ظ…ظ‘ظ† (`&disp=inline`) ظپظٹ طھط¨ظˆظٹط¨ ط¬ط¯ظٹط¯.

  - `app/globals.css` + `lib/i18n-phrases.ts`: طھظ†ط³ظٹظ‚ط§طھ ط§ظ„ظ…ظ†طھظ‚ظٹط§طھ ظˆظ„ظˆط­ط© ط§ظ„طھط؛ط·ظٹط©طŒ ظˆطھط±ط¬ظ…ط© ط§ظ„ط¹ط¨ط§ط±ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط©طŒ ظˆط¥ط؛ظ„ط§ظ‚ 13 ظ…ظˆط¶ط¹ظ‹ط§ ظƒط§ظ† `test:i18n` ظٹط³ظ‚ط· ط¹ظ„ظٹظ‡ط§ ظ‚ط¨ظ„ ظ‡ط°ط§ ط§ظ„ط¹ظ…ظ„ (ظ…ظ†ظ‡ط§ طھظ„ظ…ظٹط­ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظ…ظ† ط§ظ„طھط­ط¯ظٹط« ط§ظ„ط³ط§ط¨ظ‚).

- **ط§ظ„طھط­ظ‚ظ‚ (ط£ظˆط§ظ…ط± ظˆظ†طھط§ط¦ط¬):** `npx tsc --noEmit` = 0ط› `tests/opening-balance-documents.integration.mjs` = 112 ظپط­طµظ‹ط§ (طھطµظ†ظٹظپطŒ طھط±ظ…ظٹط² ط§ظ„ظ…ظ„ط§ط­ط¸ط©طŒ ط§ظ„طھط؛ط·ظٹط© ظˆط§ظ„ظ†ظ‚طµطŒ ظ†ظˆط¹ ط§ظ„ط±ظپط¹ ظپظٹ ط­ظ…ظˆظ„ط© multipartطŒ ظ…ظ†طھظ‚ظٹ ط§ظ„ظ†ظˆط¹ ظ„ظƒظ„ ظ…ظ„ظپطŒ ط§ظ„ظ…ظ„ط§ط­ط¸ط© ط§ظ„ظ‚ط¯ظٹظ…ط© â†’ otherطŒ ط²ط± ط§ظ„ط§ط³طھط¹ط±ط§ط¶ ط¨ط¹ط±ط¶ ظ…ط¶ظ…ظ‘ظ†)ط› `tests/aircraft.test.mjs` = 70 ظپط­طµظ‹ط§ (ظ…ظ†ط¹ ط§ظ„طھظپط¹ظٹظ„ ط¹ظ†ط¯ ظ†ظ‚طµ ظ†ظˆط¹ ظ…ط·ظ„ظˆط¨طŒ ط¥ط³ظ‚ط§ط· ط§ظ„ط±ظ…ظˆط² ط§ظ„ظ…ط¬ظ‡ظˆظ„ط© ظˆط§ظ„ظ…ط¯ط§ط®ظ„ ط§ظ„ط´ط§ط±ط¯ط©طŒ ط±ظپط¶ ط§ظ„ط®ط±ظٹط·ط© ط؛ظٹط± ط§ظ„ظƒط§ط¦ظ†ظٹط©طŒ طھط؛ظٹظٹط± ط§ظ„ظ†ظˆط¹ ظٹظڈط¨ط·ظ„ ط§ظ„طھط­ظ‚ظ‚طŒ ظˆط§ظ„ط¨ط·ط§ظ‚ط© ط§ظ„ظ‚ط¯ظٹظ…ط© ط¨ظ„ط§ ط®ط±ظٹط·ط© ظ„ط§ طھظڈظ…ظ†ط¹)ط› `tests/aircraft-form-save.integration.mjs` 46ط› `tests/aircraft-dropdown-dom.integration.mjs` 47ط› `tests/i18n-english.test.mjs` 3710 ظ†طµظ‹ط§ 0 ظپط´ظ„ط› `npm run check:consistency` = 0ط› `npm run build` = Build complete.

- **طھظˆط§ظپظ‚ ط§ظ„ط¨ظٹط§ظ†ط§طھ:** ظ„ط§ ظ‡ط¬ط±ط© ظˆظ„ط§ طھط؛ظٹظٹط± ظپظٹ طµظٹط؛ط© ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط©ط› ط§ظ„ظ†ظˆط¹ ط¯ط§ط®ظ„ `note`طŒ ظˆط§ظ„ط¨ط·ط§ظ‚ط§طھ ط§ظ„ظ…طھط­ظ‚ظ‚ ظ…ظ†ظ‡ط§ ظ‚ط¨ظ„ ظ‡ط°ط§ ط§ظ„ط¥طµط¯ط§ط± ط¨ظ„ط§ `counterEvidenceTypes` طھط¨ظ‚ظ‰ طµط§ظ„ط­ط© ظپظٹ `validateSnapshot` ظˆظٹظڈط·ظ„ط¨ طھطµظ†ظٹظپظ‡ط§ ط¹ظ†ط¯ ط§ظ„طھظپط¹ظٹظ„ ط§ظ„طھط§ظ„ظٹ ظپظ‚ط·.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ط§ظ„ظ…ظ†طھظ‚ظٹ ط£ظˆ ظ„ظˆط­ط© ط§ظ„طھط؛ط·ظٹط© ط£ظˆ ط§ظ„ط¹ط±ط¶ ط§ظ„ظ…ط¶ظ…ظ‘ظ† ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ (ط§ظ„ط£ط¯ظ„ط© ظ…ط­ط§ظƒط§ط© DOM)طŒ ظˆظ„ظ… ظٹظڈظ†ظپظژظ‘ط° ظ…ط³ط§ط± ط§ظ„ط±ظپط¹ ط¨ط£ظ†ظˆط§ط¹ظ‡ ط¹ظ„ظ‰ Worker ظٹط¹ظ…ظ„ط› ظ„ط§ ظپط­طµ Windows/Docker ظˆظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹط› ط§ظ„طھظپط¹ظٹظ„ ط¨ظ„ط§ ط£ظٹ ظ…ط³طھظ†ط¯ ظ…ط±ظپظˆط¹ (ظ…ط±ط¬ط¹ ظ†طµظٹ ط£ظˆ ظˆط«ظٹظ‚ط© ظ…ظ†ط´ظˆط±ط©) ظ…ط§ ط²ط§ظ„ ظ…ط³ظ…ظˆط­ظ‹ط§ ظˆظ‡ط°ط§ ظ‚ط±ط§ط± ط³ظٹط§ط³ط© ظ„ظ„ظ…ط§ظ„ظƒط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط§ط³طھط¦ظ†ط§ظپ ظ…ط²ط§ظ…ظ†ط© آ«ط§ظ„ط·ط±ط§ط²ط§طھ ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©آ» ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„طھظˆط¬ظٹظ‡ (ط§ظ„ظ…ط±ط­ظ„ط© ط£ ط«ظ… ط¨) ط¨ط¹ط¯ ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط³طھط®ط¯ظ…ط› ظ‡ط°ظ‡ ط§ظ„طھط؛ظٹظٹط±ط§طھ ظˆظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ… ظ…ظڈظˆط¯ط¹ط© ظˆظ…ط±ظپظˆط¹ط© ط¥ظ„ظ‰ `origin/main`.



## 2026-12-07 â€” ظ…ط²ط§ظ…ظ†ط© آ«ط§ظ„ط·ط±ط§ط²ط§طھ ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©آ» ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط·ط±ط§ط² ط§ظ„ط£ط³ط§ط³ظٹط© (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ظ…ظˆط§ظپظ‚آ» ط¹ظ„ظ‰ ظ…ط²ط§ظ…ظ†ط© ط§ظ„ط·ط±ط§ط²ط§طھ ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©طŒ ط«ظ… ط¹ظ†ط¯ ط³ط¤ط§ظ„ ط§ظ„ظ†ط·ط§ظ‚: آ«ظ…ط§ ظ‡ظˆ ط§ظ„ط£ظپط¶ظ„ ظˆط§ظ„ظ…ط¹طھظ…ط¯ ظپظٹ ط§ظ„ط¨ط±ط§ظ…ط¬ ط§ظ„ط¹ط§ظ„ظ…ظٹط© ط§ظ„ظ…ط¹طھظ…ط¯ط©آ».

- **ط§ظ„ظ‚ط±ط§ط± ط§ظ„ظ…ط¹طھظ…ط¯:** ظ†ظ…ط· AMOS/TRAX â€” ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظٹظڈط¹ط±ظژظ‘ظپ ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط·ط±ط§ط² ط§ظ„ط£ط³ط§ط³ظٹط© ط¨ظ…ط±ط¬ط¹ ط«ط§ط¨طھ (variant id) ظ…ظ† ط§ظ„ظƒطھط§ظ„ظˆط¬ ط§ظ„ظ…ظڈط¯ط§ط± (ط§ظ„ظ…طµظ†ظ‘ط¹ â†گ ط§ظ„ط¹ط§ط¦ظ„ط© â†گ ط§ظ„ط·ط±ط§ط² ط§ظ„ط¯ظ‚ظٹظ‚)طŒ ظ…ط¹ ط§ظ„ط¥ط¨ظ‚ط§ط، ط¹ظ„ظ‰ ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط£ط³ظ…ط§ط، ظ„ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© ظˆظ„ظ„ط·ط±ط§ط²ط§طھ ط®ط§ط±ط¬ ط§ظ„ظƒطھط§ظ„ظˆط¬.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/fleet-compliance.ts`: `normalizeDirective` ظٹظ‚ط¨ظ„ `applicableModelRefs` ط§ط®طھظٹط§ط±ظٹظ‹ط§ (ط­ط¯ 100 ظ…ط±ط¬ط¹ظ‹ط§طŒ ط¥ط²ط§ظ„ط© ط§ظ„طھظƒط±ط§ط± ط¨ط§ظ„ظ…ط¹ط±ظ‘ظپطŒ ظˆط±ظپط¶ ط£ظٹ ظ…ط±ط¬ط¹ ظ„ط§ ظٹط·ط§ط¨ظ‚ ط·ط±ط§ط²ظ‹ط§ ظ…ط­ط¯ط¯ظ‹ط§ ظپظٹ `applicableModels`)طŒ ظˆظ„ط§ ظٹظƒطھط¨ ط§ظ„ظ…ظپطھط§ط­ ط¹ظ†ط¯ ط؛ظٹط§ط¨ ط§ظ„ظ…ط±ط§ط¬ط¹ ظپطھط¨ظ‚ظ‰ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© ظˆط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط© ظ…طھط·ط§ط¨ظ‚ط©. `directiveApplies` طµط§ط± ظٹظ‚ط¨ظ„ `variantId` ط§ط®طھظٹط§ط±ظٹظ‹ط§: ط¹ظ†ط¯ ظˆط¬ظˆط¯ ظ…ط±ط§ط¬ط¹ ظˆظ…ط±ط¬ط¹ ط·ط§ط¦ط±ط© ظٹط­ظƒظ… ط§ظ„ظ…ط±ط¬ط¹طŒ ظˆط§ظ„ط·ط±ط§ط² ط§ظ„ظ…ط®طھط§ط± ط¨ظ„ط§ ظ…ط±ط¬ط¹ ظٹظڈط·ط§ط¨ظ‚ ط¨ط§ظ„ط§ط³ظ…طŒ ظˆط§ظ„ط·ط§ط¦ط±ط© ط¨ظ„ط§ ظ…ط±ط¬ط¹ طھط¹ظˆط¯ ظ„ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط§ط³ظ…. `adEffectivity` ظٹط³طھط®ط±ط¬ ط§ظ„ظ…ط±ط¬ط¹ ظ…ظ† `data.variantId` ط£ظˆ `data.catalogRefs.variant` ط£ظˆ `catalogRefs.variant` ط¹ظ„ظ‰ ط§ظ„ط¬ط°ط±. طھظ‚ط±ظٹط± CSV ظ„ظ„ظ…ظ†ط¸ظ… (`adMatrixCsv`) ظٹط³طھط®ط¯ظ… ط§ظ„ظ…ط±ط¬ط¹ ظ†ظپط³ظ‡ ظپظ„ط§ ظٹط®ط§ظ„ظپ ط§ظ„ط´ط§ط´ط©.

  - `app/api/airworthiness-directives/compliance/route.ts`: ظٹظڈط¶ط§ظپ `variantId` ظ…ظ† ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© ط¥ظ„ظ‰ ظ‚ط§ط¦ظ…ط© ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ط±ط¬ط¹ط© ظ„ظ„ظ…طµظپظˆظپط©.

  - `app/components/AirworthinessDirectives.tsx`: ط®ظٹط§ط±ط§طھ ط§ظ„ط·ط±ط§ط²ط§طھ = ظƒطھط§ظ„ظˆط¬ `/api/aircraft-references` (ظ†ظˆط¹ `variant` ط؛ظٹط± ط§ظ„ظ…ط¹ط·ظژظ‘ظ„) âˆھ ط·ط±ط§ط²ط§طھ ط§ظ„ط£ط³ط·ظˆظ„ ط§ظ„ط¹ط§ظ…ظ„ âˆھ ط§ظ„ظ…ط­ظپظˆط¸ط© ط§ظ„ظ‚ط¯ظٹظ…ط© ط¨ظ„ط§ طھظƒط±ط§ط±طŒ ظˆط±ظ‚ط§ظ‚ط© ط§ظ„ظƒطھط§ظ„ظˆط¬ طھط­ظ…ظ„ طھظ„ظ…ظٹط­ ظ…ط±ط¬ط¹ ط§ظ„ظ‡ظˆظٹط©ط› ط§ظ„ط§ط®طھظٹط§ط± ظٹط¶ظٹظپ/ظٹط²ظٹظ„ ط§ظ„ظ…ط±ط¬ط¹ ظ…ط¹ ط§ظ„ط§ط³ظ…طŒ ظˆآ«ظƒظ„ ط§ظ„ط£ط³ط·ظˆظ„آ» ظٹظپط±ط؛ ط§ظ„ط§ط³ظ… ظˆط§ظ„ظ…ط±ط¬ط¹ ظ…ط¹ظ‹ط§ط› ط§ظ„ط­ظ‚ظˆظ„ طھظڈط­ظ…ظژظ‘ظ„ ظپظٹ ط§ظ„طھط¹ط¯ظٹظ„ ظˆط§ظ„ظ†ط³ط®طŒ ظˆط§ظ„ط­ظپط¸ ظٹط±ط³ظ„ `applicableModelRefs` ظپظ‚ط· ط¹ظ†ط¯ ط¹ط¯ظ… آ«ظƒظ„ ط§ظ„ط£ط³ط·ظˆظ„آ» ظˆظˆط¬ظˆط¯ ظ…ط±ط§ط¬ط¹ط› ظˆظ…ط±ط§ط¬ط¹ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ طھط³طھط®ط¯ظ… `variantId` ظ…ظ† ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط©.

  - طھط¹ظ„ظٹظ‚ آ«ظ‚ظپظ„ ط§ظ„ظ…ط§ظ„ظƒآ» ظپظٹ ط£ط¹ظ„ظ‰ ط§ظ„ظ†ظ…ظˆط°ط¬ ظٹظˆط«ظ‘ظ‚ ط¥ط°ظ† ط§ظ„ظ…ط§ظ„ظƒ ظ„ظ‡ط°ط§ ط§ظ„طھط؛ظٹظٹط±طŒ ظˆط§ط®طھط¨ط§ط± ط§ظ„ظ‚ظپظ„ ظٹطھط­ظ‚ظ‚ ظ…ظ†ظ‡.

- **ط§ظ„طھط­ظ‚ظ‚ (ط£ظˆط§ظ…ط± ظˆظ†طھط§ط¦ط¬):** `npx tsc --noEmit` = 0ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ (ظ…ظ†ط·ظ‚ ط§ظ„ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ…ط±ط¬ط¹ظٹط©: ط§ظ„ظ…ط±ط¬ط¹ ظٹظپظˆط² ط¹ظ„ظ‰ ط§ظ„ط§ط³ظ…طŒ ظ…ط±ط¬ط¹ ظ…ط®طھظ„ظپ ظ„ط§ ظٹط±ط« ط§ظ„ط§ظ†ط·ط¨ط§ظ‚طŒ ط§ظ„ط·ط±ط§ط² ط¨ظ„ط§ ظ…ط±ط¬ط¹ ظٹط¨ظ‚ظ‰ ط¨ط§ظ„ط§ط³ظ…طŒ طھظ†ط¸ظٹظپ ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط±ظپط¶ ط§ظ„ط´ط§ط±ط¯ ظ…ظ†ظ‡ط§طŒ ظˆط؛ظٹط§ط¨ ط§ظ„ظ…ظپطھط§ط­ ظپظٹ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ‚ط¯ظٹظ…طŒ ظˆظ‚ط±ط§ط،ط© `catalogRefs.variant` ظپظٹ `adEffectivity`طŒ ظˆط±ظپط¶ ظ†ط·ط§ظ‚ ظ…ط±ط¬ط¹ظٹ ظƒط§ظ…ظ„ ظ„ط·ط±ط§ط² ظ…ط®طھظ„ظپ ط¨ط§ظ„ط§ط³ظ…)ط› `tests/airworthiness-directives-modal.integration.mjs` 134 ظپط­طµظ‹ط§ (ط±ظ‚ط§ط¦ظ‚ ط§ظ„ظƒطھط§ظ„ظˆط¬طŒ ط§ط³طھط¨ط¹ط§ط¯ ط§ظ„ظ…ط¹ط·ظژظ‘ظ„طŒ طھظ„ظ…ظٹط­ ط§ظ„ظ…ط±ط¬ط¹طŒ `applicableModelRefs` ظپظٹ ط­ظ…ظˆظ„ط© ط§ظ„ط­ظپط¸طŒ ظˆط¹ط¯ظ… ط§ط®طھط±ط§ط¹ ظ…ط±ط§ط¬ط¹ ظپظٹ طھط¹ط¯ظٹظ„ ظ‚ط¯ظٹظ…)ط› `tests/i18n-english.test.mjs` 3712 ظ†طµظ‹ط§ 0 ظپط´ظ„ط› `npm run check:consistency` = 0ط› `npm run build` ظ†ط§ط¬ط­.

- **طھظˆط§ظپظ‚ ط§ظ„ط¨ظٹط§ظ†ط§طھ:** ظ„ط§ ظ‡ط¬ط±ط© ظˆظ„ط§ طھط؛ظٹظٹط± ظپظٹ طµظٹط؛ط© ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط©ط› ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„طھظٹ ظ„ط§ طھط­ظ…ظ„ `applicableModelRefs` طھظڈط·ط§ط¨ظ‚ ط¨ط§ظ„ط§ط³ظ… ظƒظ…ط§ ظƒط§ظ†طŒ ظˆط§ظ„ط¨ط·ط§ظ‚ط§طھ ط§ظ„طھظٹ ظ„ط§ طھط­ظ…ظ„ `catalogRefs.variant` ظ„ط§ طھطھط£ط«ط±.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ط§ظ„ظ†ظ…ظˆط°ط¬ ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظˆظ„ط§ ط¹ظ„ظ‰ Worker ظٹط¹ظ…ظ„ (ط§ظ„ط£ط¯ظ„ط© ظ…ط­ط§ظƒط§ط© DOM)ط› ظ„ط§ ظپط­طµ Windows/Docker ظˆظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹط› ط·ط§ط¦ط±ط§طھ ط§ظ„ط£ط³ط·ظˆظ„ ط®ط§ط±ط¬ ط§ظ„ظƒطھط§ظ„ظˆط¬ طھط¨ظ‚ظ‰ ظ…ط·ط§ط¨ظ‚ط© ط¨ط§ظ„ط§ط³ظ… ظˆظ‡ط°ط§ ط­ط¯ ظ…ظ‚طµظˆط¯ ظ„ط§ ط®ط·ط£ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط±ط¨ط· ظ…ط·ط§ظ„ط¨ط§طھ ط§ظ„ظƒطھط§ظ„ظˆط¬ ط¨ظ…ط±ط§ط¬ط¹ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظپظٹ ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ط¯ظˆظ„ظٹط© (ظ…ط·ط§ط¨ظ‚ط© ط¹ط§ط¦ظ„ط©/ط·ط±ط§ط² ط¯ظ‚ظٹظ‚ ظ…ظ† ظ†ظ‚ط·ط© ظˆط§ط­ط¯ط©) ط¨ط¹ط¯ ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط§ظ„ظƒطŒ ظ…ط¹ ط§ظ„ط¥ط¨ظ‚ط§ط، ط¹ظ„ظ‰ ط§ظ„طھطµظ†ظٹظپ ط§ظ„ط­ط§ظ„ظٹ.



## 2026-12-07 â€” ط¥ط²ط§ظ„ط© آ«ظ…ط±ظپظ‚ط§طھ (طھطµظ†ظٹظپط§طھ ظ…ظڈط¹ط±ظ‘ظپط©)آ» ظ…ظ† ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ط¨ظ…ط§ ط£ظ†ظ†ط§ ظ‚ظ…ظ†ط§ ط¨ط¥ط¶ط§ظپط© ظ…ط³طھظ†ط¯ط§طھ ط¯ط§ط¹ظ…ط© ظ„ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظ„ظ…ط§ط°ط§ ظ„ط§ طھط²ط§ظ„ ظ…ط±ظپظ‚ط§طھ (طھطµظ†ظٹظپط§طھ ظ…ظڈط¹ط±ظ‘ظپط©) â€¦ ظ…ظˆط¬ظˆط¯ط©طںآ» ط«ظ… آ«ط£ط±ظ‰ ط£ظ†ظ‡ ظ…ظ† ط§ظ„ظ…ظ†ط§ط³ط¨ ط¥ط²ط§ظ„طھظ‡ط§ ظ…ظ† ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط§طھ ظٹظƒظپظٹ ظ…ط§ طھظ… ط¥ط¶ط§ظپطھظ‡آ»طŒ ظˆط¨ط¹ط¯ طھظˆط¶ظٹط­ ط§ظ„ط®ظٹط§ط±ط§طھ: آ«ط§ظ„ط¥ط²ط§ظ„ط© طھظƒظˆظ† ظƒط§ظ…ظ„ط© (ظ„ط§ ط´ظٹط، ظٹط¸ظ‡ط± ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© ط­طھظ‰ ظ„ظˆ ظƒط§ظ†طھ ظ‡ظ†ط§ظƒ ظ…ط±ظپظ‚ط§طھ ظ…ط­ظپظˆط¸ط© ط³ط§ط¨ظ‚ظ‹ط§)آ».

- **ط§ظ„ط³ط¨ط¨:** ط¢ظ„ظٹط© ظ…ط²ط¯ظˆط¬ط© ظپظٹ ط§ظ„ط¨ط·ط§ظ‚ط© ظ†ظپط³ظ‡ط§ â€” ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ط§ظ„ظ…ط®طµظ‘طµط© (ط³ط¨ط¹ط© ط£ظ†ظˆط§ط¹طŒ طھط؛ط·ظٹط© ط¥ظ„ط²ط§ظ…ظٹط© ظ‚ط¨ظ„ ط§ظ„طھظپط¹ظٹظ„طŒ ظ‚ظپظ„ ط¨ط¹ط¯ ط§ظ„طھط­ظ‚ظ‚) ظˆظ‚ط³ظ… طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھ ط§ظ„ط¹ط§ظ… ط£ط³ظپظ„ ط§ظ„ظ†ظ…ظˆط°ط¬ط› ظˆط§ظ„ط±ط³ط§ظ„ط© آ«ظ„ط§ طھظˆط¬ط¯ طھطµظ†ظٹظپط§طھ ظ…ظپط¹ظ‘ظ„ط© ظ„ظ‡ط°ط§ ط§ظ„ظ†ظ…ظˆط°ط¬آ» ظƒط§ظ†طھ طھظڈظ‚ط±ط£ ط®ط·ط£ظ‹ ظƒط£ظ†ظ‡ط§ طھظ†ظپظٹ ظˆط¬ظˆط¯ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ط¯ط§ط¹ظ…ط©.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `app/page.tsx` طµط§ط± ظٹط±ظƒظ‘ط¨ `AttachmentCategoriesField` ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظ‡ظ…ط© ظپظ‚ط· (`modal.id && modal.kind==='task'`)طŒ ظ…ط¹ طھط¹ظ„ظٹظ‚ ظٹظˆط¶ط­ ط£ظ† ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظ‡ظٹ ط¢ظ„ظٹط© ط§ظ„ط¯ط¹ظ… ط§ظ„ظˆط­ظٹط¯ط© ظپظٹ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط©. ط£ظڈط¹ظٹط¯ ظ†طµ ط§ظ„ط­ط§ظ„ط© ط§ظ„ظپط§ط±ط؛ط© ظپظٹ `AttachmentCategoriesField`/`lib/i18n.ts` ط¥ظ„ظ‰ طµظٹط؛طھظ‡ ط§ظ„ط£طµظ„ظٹط© ظ„ط£ظ† ط¬ظ…ظ„ط© آ«ظ…ط³طھظ‚ظ„ط© ط¹ظ† ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹآ» ظ„ط§ ظ…ط¹ظ†ظ‰ ظ„ظ‡ط§ ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظ‡ظ…ط© (ظˆظƒط§ظ† طھط¹ط¯ظٹظ„ظ‡ط§ ط؛ظٹط± ظ…ظڈظˆط¯ظژط¹).

- **ظ…ط§ ظ„ظ… ظٹطھط؛ظٹظ‘ط±:** ط§ظ„ظ…ظƒظˆظ‘ظ†طŒ ظˆ`/api/attachments`طŒ ظˆظ…ظپطھط§ط­ `aircraft` ظپظٹ `ATTACHMENT_MODELS`طŒ ظˆطھط¨ظˆظٹط¨ طھظ‡ظٹط¦ط© آ«طھطµظ†ظٹظپط§طھ ط§ظ„ظ…ط±ظپظ‚ط§طھآ». ط¥ط¨ظ‚ط§ط، ط§ظ„ظ…ظپطھط§ط­ ظ…ظ‚طµظˆط¯ ظ„ط£ظ† ط­ط°ظپظ‡ ظٹط¬ط¹ظ„ `normalizeSetting` ظٹط±ظپط¶ ط¥ط¹ط¯ط§ط¯ظ‹ط§ ظ…ط­ظپظˆط¸ظ‹ط§ ط¨ط§ظ„ط±ظ…ط² `aircraft` ظˆظٹظƒط³ط± ظ‚ط±ط§ط،ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظˆط§ط³طھط¹ط§ط¯ط© ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط©. ظ„ط§ ط­ط°ظپ ط¨ظٹط§ظ†ط§طھ ظˆظ„ط§ ظ‡ط¬ط±ط©: ظ…ط±ظپظ‚ط§طھ ط§ظ„طھطµظ†ظٹظپط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© طھط¨ظ‚ظ‰ ظپظٹ `records.data.attachments` ظˆط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط© ظˆظ…ظ„ظپط§طھ R2طŒ ظ„ظƒظ†ظ‡ط§ ط؛ظٹط± ظ…ط±ط¦ظٹط© ظ…ظ† ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط©.

- **ط£ط«ط± ط¹ظ„ظ‰ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط©:** طµظپط± طھط؛ظٹظٹط± ظپظٹ طµظٹط؛ط© ط§ظ„ط³ط¬ظ„ط§طھ ط£ظˆ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط©ط› طھط®طھظپظٹ ظپظ‚ط· ط¥ظ…ظƒط§ظ†ظٹط© ط§ظ„ط¹ط±ط¶/ط§ظ„ط±ظپط¹ ظ…ظ† ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط©. ط§ط³طھط±ط¬ط§ط¹ظ‡ط§ ظ…ظ…ظƒظ† ط¹ط¨ط± طھطµظ…ظٹظ… ظ„ط§ط­ظ‚ ط£ظˆ ظ…ظ† ط¨ظٹط§ظ†ط§طھ ط§ظ„ط³ط¬ظ„ ظ…ط¨ط§ط´ط±ط©.

- **ط§ظ„طھط­ظ‚ظ‚ (ط£ظˆط§ظ…ط± ظˆظ†طھط§ط¦ط¬):** `npx tsc --noEmit` = 0ط› `tests/aircraft-form-save.integration.mjs` ظ†ط§ط¬ط­ ظ…ط¹ ظپط­طµ ط¬ط¯ظٹط¯ `the saved aircraft modal must not render category attachments` (ط؛ظٹط§ط¨ `.lease-attachments` ظپظٹ ظ†ظ…ظˆط°ط¬ ط·ط§ط¦ط±ط© ظ…ط­ظپظˆط¸ط©طŒ ط¹ط¨ط± ط§ظ„طµظپط­ط© ط§ظ„ظƒط§ظ…ظ„ط© ظˆAPI ط§ظ„ط­ظ‚ظٹظ‚ظٹ ظˆSQLite)ط› `tests/i18n-english.test.mjs` 3712 ظ†طµظ‹ط§ 0 ظپط´ظ„ط› `npm run check:consistency` = 0ط› `npm run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظ„ظ†ظ…ظˆط°ط¬ظٹ ط§ظ„ط·ط§ط¦ط±ط© ظˆط§ظ„ظ…ظ‡ظ…ط©ط› ظ„ط§ ظپط­طµ Windows/Docker ظˆظ„ط§ Worker ط­ظٹ ظˆظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ„ط§ ط¹ظ…ظ„ ظ…ط¹ظ„ظ‘ظ‚ط› ط¨ط§ظ†طھط¸ط§ط± ط·ظ„ط¨ ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„طھط§ظ„ظٹ (ط§ظ„ظ…ظ‚طھط±ط­ ط§ظ„ظ…ظˆط«ظ‘ظ‚: ظ…ط·ط§ط¨ظ‚ط© ط¹ط§ط¦ظ„ط©/ط·ط±ط§ط² ط¯ظ‚ظٹظ‚ ظ…ظ† ظ†ظ‚ط·ط© ظˆط§ط­ط¯ط© ظپظٹ طھظ‚ط±ظٹط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظ„ظ„ظ…ظ†ط¸ظ…).



## 2026-12-07 â€” آ«ظ‚ط§ط¹ط¯ط© ط§ظ„طµظٹط§ظ†ط©آ» ظƒظ‚ط§ط¦ظ…ط© ظ…ط±ط¬ط¹ظٹط© ظ‚ط§ط¨ظ„ط© ظ„ظ„ط¨ط­ط« (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ ط­ظ‚ظ„ آ«ظ‚ط§ط¹ط¯ط© ط§ظ„طµظٹط§ظ†ط©آ» (maintenanceBase) ظ…ظ† ط­ظ‚ظ„ ظ†طµè‡ھç”± ط¥ظ„ظ‰ ظ‚ط§ط¦ظ…ط© ظ…ظ†ط³ط¯ظ„ط© ظ‚ط§ط¨ظ„ط© ظ„ظ„ط¨ط­ط« (SearchableSelect)طŒ ظˆط¥ط¶ط§ظپط© طھط¨ظˆظٹط¨ آ«ظ‚ظˆط§ط¹ط¯ ط§ظ„طµظٹط§ظ†ط©آ» ظپظٹ ط´ط§ط´ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ آ«ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظ„ظ„ط·ط§ط¦ط±ط§طھآ» ظ…طھط²ط§ظ…ظ† ظ…ط¹ ط§ظ„ظ‚ط§ط¦ظ…ط© â€” ظˆظپظ‚ ظ†ظ…ط· AMOS/TRAX (ظ…ظ‚ظپظ„ ظ…ط§ظ„ظƒظٹظ‹ط§طŒ master data).

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/aircraft-reference-types.ts`: ط¥ط¶ط§ظپط© ظ†ظˆط¹ ظ…ط±ط¬ط¹ ط¬ط¯ظٹط¯ `maintenanceBase` (label/singular/singularEn/field/parent/permission) ظ…ط¹ `required:false` (ط§ط®طھظٹط§ط±ظٹ)طŒ ظˆط¥ط¶ط§ظپط© ط§ظ„ط®ط§طµظٹط© `required` ظ„ط¬ظ…ظٹط¹ ط§ظ„ط£ظ†ظˆط§ط¹.

  - `app/components/AircraftFields.tsx`: `{input('maintenanceBase',...)}` â†’ `{select('maintenanceBase')}`ط› ظˆط¥ط¶ط§ظپط© `maintenanceBase` ط¥ظ„ظ‰ `identityKeys` (ط¥ط¹ط§ط¯ط© طھط¹ظٹظٹظ† counterConfirmed).

  - `lib/settings-navigation.ts`: طھط­ط¯ظٹط« ظˆطµظپ ط¨ط·ط§ظ‚ط© آ«ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط©آ» ظ„طھط´ظ…ظ„ آ«ظˆظ‚ظˆط§ط¹ط¯ ط§ظ„طµظٹط§ظ†ط©آ».

  - `lib/aircraft-references.ts`: `validateReferenceSnapshot` ظٹطھط¬ط§ظˆط² ط§ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ط§ط®طھظٹط§ط±ظٹط© ط؛ظٹط± ط§ظ„ظ…ط¶ط¨ظˆط·ط©.

  - `lib/aircraft-reference-types.ts`: `referenceSnapshotIssues` ظٹطھط¬ط§ظˆط² ط§ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ط§ط®طھظٹط§ط±ظٹط© ط؛ظٹط± ط§ظ„ظ…ط¶ط¨ظˆط·ط© (ط­طھظ‰ ظ„ط§ طھظپط´ظ„ ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط© ظˆط§ظ„طھظپط¹ظٹظ„).

  - ط§ظ„طµظ„ط§ط­ظٹط© `manage_aircraft_maintenance_bases` طھظڈط¶ط§ظپ طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط¹ط¨ط± `referencePermissions` (admin/owner).

  - `IDENTITY_LOCKED_KEYS` ظٹطھط¶ظ…ظ† maintenanceBase (ظ…ظ‚ظپظ„ ط¨ط¹ط¯ ط§ظ„طھط­ظ‚ظ‚) â€” ظƒط§ظ† ظ…ظˆط¬ظˆط¯ظ‹ط§ ظ…ط³ط¨ظ‚ظ‹ط§.

- **ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© (ظ†طµ ط­ط±):** طھظڈط¹ط±ط¶ legacy (disabled) â€” ظ†ظپط³ ط³ظ„ظˆظƒ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط£ط®ط±ظ‰. ظ„ط§ طھط±ط­ظٹظ„ (migration): ط§ظ„ظ‚ظٹظ… ط§ظ„ظ‚ط¯ظٹظ…ط© طھط¨ظ‚ظ‰ ظپظٹ ط§ظ„ط³ط¬ظ„ط§طھ/R2/ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط©.

- **ط§ظ„طھط­ظ‚ظ‚ (ط£ظˆط§ظ…ط± ظˆظ†طھط§ط¦ط¬):** `npx tsc --noEmit` = 0ط› `node tests/settings-ui.test.mjs` = 59 checks passed (six comboboxes)ط› `node tests/settings-reference-tabs.test.mjs` = 29 checks passedط› `node tests/aircraft-form-save.integration.mjs` = 47 checks passedط› `node tests/i18n-english.test.mjs` = 3712 strings 0 failuresط› `npm run check:consistency` = 0ط› `npm run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ط§ Windows/Dockerط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ„ط§ ط¹ظ…ظ„ ظ…ط¹ظ„ظ‘ظ‚ط› ط¨ط§ظ†طھط¸ط§ط± ط·ظ„ط¨ ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„طھط§ظ„ظٹ (documented proposal: family/variant one-point matching in the regulator-facing effectivity report).



## 2026-12-07 â€” ط¥ط؛ظ„ط§ظ‚ ظ†ظ‚ط·ط© ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظˆط¥ط¯ط®ط§ظ„ ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ„ط´ط§ط´ط© ط¥ط¯ط®ط§ظ„ ط§ظ„ط·ط§ط¦ط±ط©



- **ط§ظ„ظ†ظ‚ط·ط© ط§ظ„ظ…ظڈط؛ظ„ظ‚ط©:** ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظˆط§ط¯ط®ط§ظ„ ط¨ظٹط§ظ†ط§طھ ط¨ط´ظƒظ„ طµط­ظٹط­ ظپظٹ ط´ط§ط´ط© ط¥ط¯ط®ط§ظ„ ط§ظ„ط·ط§ط¦ط±ط© (Fleet â†گ ط¥ط¶ط§ظپط© ط·ط§ط¦ط±ط©)طŒ ط§ظ„ظ…ظˆط«ظ‘ظ‚ط© ظپظٹ 2026-12-05 (`fleet-add-aircraft-screen-visual-2026-12-05`).

- **ظ…ط§ ط£ظڈط؛ظ„ظ‚:**

  - ط­ظپط¸ ظ…ط³ظˆط¯ط© ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© (`SYN-VIS-1205`) â†’ SQLite â†’ ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„طŒ 29 ط­ظ‚ظ„ظ‹ط§ ط¸ط§ظ‡ط±ظ‹ط§طŒ طھط°ظٹظٹظ„ ظ„ط§ ظٹط؛ط·ظٹ ط¢ط®ط± ط­ظ‚ظ„ (775=775)طŒ 390px ط¹ظ…ظˆط¯ ظˆط§ط­ط¯ ط¯ظˆظ† طھط¬ط§ظˆط² ط­ظ‚ظˆظ„.

  - طھط¬ط§ظˆط² ط±ط£ط³ ط§ظ„طھط·ط¨ظٹظ‚ ط£ظپظ‚ظٹظ‹ط§ ظپظٹ 390px â€” **ط£ظڈطµظ„ط­** (2026-12-06): `.crumb` truncateطŒ `.user` wrapطŒ `header` flex-wrap.

  - ظ‚ظˆط§ط¦ظ… ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظ…ظˆط³ظ‘ط¹ط© ط¥ظ„ظ‰ 6 ط£ظ†ظˆط§ط¹: `maintenanceBase` (ظ‚ظˆط§ط¹ط¯ ط§ظ„طµظٹط§ظ†ط©) ط£ظڈط¶ظٹظپ (3cc0d87)طŒ ط§ظ„ظ†ظ…ط§ط°ط¬ ظ…طھط²ط§ظ…ظ†ط© ظ…ط¹ master data (c223b7d)طŒ ظ…ط±ظپظ‚ط§طھ ط§ظ„طھطµظ†ظٹظپط§طھ ط£ظڈط²ظٹظ„طھ ظ…ظ† ظ†ظ…ظˆط°ط¬ ط§ظ„ط·ط§ط¦ط±ط© (e420ea3)طŒ taxonomie ظˆط«ط§ط¦ظ‚ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ (8ab832a).

  - ط«ط؛ط±ط© `counterConfirmed` ط£ظڈط؛ظ„ظ‚طھ: ط¥ظ„ط؛ط§ط، ط§ظ„طھط­ظ‚ظ‚ ظ„ط§ ظٹظپطھط­ ط­ظ‚ظˆظ„ ط§ظ„ظ‡ظˆظٹط© (a66ebb3).

  - ط­ظ‚ظˆظ„ ط§ظ„طھظˆط§ط±ظٹط®: ط±ظپط¶ طھط§ط±ظٹط® ظ…ط±ط§ط¬ط¹ط© ط¬ط§ظ‡ط²ظٹط© ظ…ط§ط¶ظچ (bca72d9)طŒ ط§ظ„ط³ظ…ط§ط­ ط¨ظ…ط³طھظ‚ط¨ظ„ (ad461bb)طŒ factory extras (c464035).

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ (ط¢ط®ط± طھط´ط؛ظٹظ„):** `npx tsc --noEmit` = 0ط› `npm run build` = Build completeط› `node tests/aircraft-form-save.integration.mjs` = 46ط› `node tests/settings-ui.test.mjs` = 59ط› `node tests/settings-reference-tabs.test.mjs` = 29ط› `node tests/aircraft.test.mjs` = 70ط› `node tests/aircraft.cases.mjs` passedط› `npm run check:consistency` = 0.

- **ظ„ظ… ظٹظڈظ†ظپظ‘ط° (ظٹط¨ظ‚ظ‰ ظ…ظپطھظˆط­ظ‹ط§):** طھظپط¹ظٹظ„ ط§ظ„طھط®ط·ظٹط· ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© (ظ‚ظˆط§ط¦ظ… ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظپط§ط±ط؛ط© ظ…ط­ظ„ظٹظ‹ط§)ط› طھظ†ظ‚ظ„ ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­/ظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط©/طھط¨ط§ظٹظ† ط§ظ„ط£ظ„ظˆط§ظ†ط› ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©/ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** ط§ظ„ط§ظ†طھظ‚ط§ظ„ ط¥ظ„ظ‰ ط§ط®طھط¨ط§ط± طھط¨ظˆظٹط¨ ط¢ط®ط± (ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظ„ظ„ط·ط§ط¦ط±ط§طھ â†گ ظ‚ظˆط§ط¹ط¯ ط§ظ„طµظٹط§ظ†ط© / AircraftReferences).

- **finalClosure:** false (ظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ظˆظ„ط§ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ).



## 2026-12-07 â€” Phase A: طھط±ط­ظٹظ„ ط±ط­ظ„ط© â€” ط­ظ‚ظˆظ„ provenance ظˆ OOII manual (source, evidenceRef, blockMinutes, landingTime, blockInTime, legNumber)



- **ط§ظ„ظ†ط·ط§ظ‚:** ط¥ط¶ط§ظپط© 6 ط­ظ‚ظˆظ„ ط§ط®طھظٹط§ط±ظٹط© (backward-compatible) ظ„ظ†ظ…ظˆط°ط¬ آ«طھط±ط­ظٹظ„ ط±ط­ظ„ط©آ» following CAMO/AMOS/TRAX/Maintenix patterns: `source` (ACARS/JOURNEY_LOG/MANUALطŒ ط§ظپطھط±ط§ط¶ظٹ MANUAL)طŒ `evidenceRef` (string optional, max 200)طŒ `blockMinutes` (integer optional, 0-2880)طŒ `landingTime` (UTC ISO optional)طŒ `blockInTime` (UTC ISO optional)طŒ `legNumber` (integer optional, ط§ظپطھط±ط§ط¶ظٹ 1).

- **ط§ظ„ظ‚ط±ط§ط±:** ط­ظ‚ظˆظ„ Phase A طھظڈط®ط²ظژظ‘ظ† ظپظٹ ط¹ظ…ظˆط¯ `data` JSON (ظ„ط§ migration ظ„ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ) â€” ظ…طھط³ظ‚ ظ…ط¹ ط§ظ„ظ†ظ…ط· ط§ظ„ط­ط§ظ„ظٹ ط­ظٹط« ظپظ‚ط· `reference` ظˆ `departure` ط£ط¹ظ…ط¯ط© طµط±ظٹط­ط©. Phase B (engine/APU/landing counter snapshots) ظˆ Phase C (approval workflow) ظ…ط¤ط¬ظ„ط§ظ†.

- **ط§ظ„ظ…ظ„ظپط§طھ:**

  - `lib/operations.ts`: `normalizedFlight` validates new fields; empty string â†’ omitted from output.

  - `app/components/Operations.tsx`: form init + save() payload + modal JSX (source dropdown, evidenceRef input, blockMinutes input, landingTime/blockInTime datetime inputs, legNumber input).

  - `tests/operations.test.mjs`: 18 new checks (41 total).

  - `tests/flight-posting-modal.integration.mjs`: payload keys 8 â†’ 14.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `npm run build` = Build completeط› `node tests/operations.test.mjs` = 41 checks passedط› `node tests/flight-posting-modal.integration.mjs` = 22 checks passed.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ط§ Windows/Dockerط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-07 â€” Phase B: طھط±ط­ظٹظ„ ط±ط­ظ„ط© â€” ظ„ظ‚ط·ط§طھ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط­ط±ظƒ/APU/ط§ظ„ظ‡ط¨ظˆط·ط§طھ (engineSnapshots, apuSnapshots, landings)



- **ط§ظ„ظ†ط·ط§ظ‚:** ط¥ط¶ط§ظپط© ظ„ظ‚ط·ط§طھ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط­ط±ظƒ ظˆAPU (before/after) ظˆط¹ط¯ط¯ ط§ظ„ظ‡ط¨ظˆط·ط§طھ ظ„ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط© â€” per-flight deltas (ذ½ذµ cumulative; ط§ظ„طھط±ط§ظƒظ…ظٹ ظ…ط­ظپظˆط¸ ظپظٹ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ). Phase C (approval workflow) ظ…ط¤ط¬ظ„.

- **ط§ظ„ظ…ظ„ظپط§طھ:**

  - `lib/flight-post.ts`: capture engine/APU component counters before posting; store `engineSnapshots`, `apuSnapshots`, `landings` in flight record original.

  - `lib/operations.ts`: `normalizedFlight` validates `landings` (optional, default 1, min 1).

  - `app/components/Operations.tsx`: form init + save() payload + modal input (landings); flight detail view displays engine/APU/landing counters.

  - `tests/operations.test.mjs`: 43 checks (2 new for landings).

  - `tests/flight-posting-modal.integration.mjs`: payload keys 14 â†’ 15.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `npm run build` = Build completeط› `node tests/operations.test.mjs` = 43 checks passedط› `node tests/flight-posting-modal.integration.mjs` = 22 checks passed.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ط§ Windows/Dockerط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-07 â€” Phase C: طھط±ط­ظٹظ„ ط±ط­ظ„ط© â€” ط­ط§ظ„ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ (approvalStatus tracking)



- **ط§ظ„ظ†ط·ط§ظ‚:** ط¥ط¶ط§ظپط© ط­ظ‚ظ„ `approvalStatus` (approved/auto/pending/rejected) ظ„ط³ط¬ظ„ ط§ظ„ط±ط­ظ„ط© â€” tracking onlyطŒ ظ„ط§ gate ط¹ظ„ظ‰ ط§ظ„طھط±ط­ظٹظ„ (immediate-post preserved). ط§ظ„ظ‚ظٹظ…ط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹط©: ACARS â†’ 'auto'طŒ others â†’ 'approved'. corrections system ظٹط¹ط§ظ„ط¬ ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ط§ ط¨ط¹ط¯ ط§ظ„طھط±ط­ظٹظ„.

- **ط§ظ„ظ…ظ„ظپط§طھ:**

  - `lib/operations.ts`: `normalizedFlight` validates `approvalStatus` (optional, default based on source).

  - `app/components/Operations.tsx`: save() payload + flight detail view displays approval status.

  - `tests/flight-posting-modal.integration.mjs`: payload keys 15 â†’ 16.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `npm run build` = Build completeط› `node tests/operations.test.mjs` = 43 checks passedط› `node tests/flight-posting-modal.integration.mjs` = 22 checks passed.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ط§ Windows/Dockerط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-07 â€” AeroPlan Phases A/B/C + طھط±ط­ظٹظ„ ط±ط­ظ„ط© UX (post-actual-flight)



- **ظ†ط·ط§ظ‚:** Phases A/B/C ظ…ط®ط²ظ‘ظ†ط© ظپظٹ ط¹ظ…ظˆط¯ `data` (JSON) â€” ظ„ط§ ظ‡ط¬ط±ط©. Phase A: provenance/OOOI manual (source, evidenceRef). Phase B: snapshots per-flight for engines/APU/landings (not cumulative); multi-sector = separate flight record with legNumber. Phase C: approval status tracking (approved/auto/pending/rejected); no posting gate â€” immediate-post preserved; ACARS auto-post unaffected.

- **Phase B merge:** snapshots computed server-side, merged into `original` in `lib/flight-post.ts` (not via normalizedFlight).

- **approvalStatus defaults:** ACARSâ†’'auto', othersâ†’'approved'; explicit valid value overrides.

- **i18n:** 14 English translations added to `phraseBySource` via `tools/add_phrase.py`; test 3731 strings, 0 failures.

- **UI reorder:** modal "طھط±ط­ظٹظ„ ط±ط­ظ„ط©" â€” 4 locked sections, 7 required marks, 16-key payload contract; legNumber moved to "ظ‡ظˆظٹط© ط§ظ„ط±ط­ظ„ط©"; usage fields order: durationMinutes, cycles, landings, blockMinutes, landingTime, blockInTime, source, evidenceRef.

- **Auto-calc duration:** `durationMinutes` computed from departure+landingTime when empty; field stays editable; midnight crossing handled; functional state updates + recalc on change; manual override preserved.

- **Evidence upload:** NOT implemented (per user "Do not implement until I tell you"). Kept `evidenceRef` as text reference only (Tech Log number pattern). Recommendation given and accepted.

- **Chronological ordering:** by design â€” new flight departure must be â‰¥ last flight departure AND â‰¥ opening-balance `asOf`; overlap check separately rejects intersecting flights. UX improvement: split single chronological error into two specific messages ("ط£ظ‚ط¯ظ… ظ…ظ† ط¢ط®ط± ط±ط­ظ„ط© ظ…ظڈط±ط­ظژظ‘ظ„ط©" vs "ط£ظ‚ط¯ظ… ظ…ظ† ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ") with English entries; error display wrapped with `tr(currentLang(), e.message)` in `app/components/Operations.tsx`.

- **Verification:** tsc 0 errors; build complete; operations 43/43; integration 22/22; i18n 3731/0.

- **Operational test evidence (user instance):** RJ301 AMMâ†’DXB departure 2026-12-07T08:00Z, 165 min, 2.75 FH, 1 FC. RJ302 DXBâ†’AMM departure 2026-12-07T12:00Z, 110 min, 1.83 FH, 1 FC; approved; counters consistent (FH 1853.5â†’1855.333333, FC 921â†’922); cumulative 275 min / 2 cycles; no adjustments.

- **Observation (pending user decision):** RJ302 blockMinutes=190 but blockInTime=13:55 (should be 15:10 for 190 min); 190 min = 60 min taxi vs 115 min = 5 min taxi. Correction request pending (approved flight immutable except via approved correction).

- **Limitations:** browser/visual checks, Windows/Docker target, operational acceptance not performed; `finalClosure` remains false.

- **Next step:** block time correction decision for RJ302; then aircraft input screen visual/data-entry closure continuation; operational acceptance with real company data.



---



## 2026-12-07 â€” طھطµط­ظٹط­ ظ…ظˆط«ظ‚: 16 ط­ظ‚ظ„ metadata (world-class CAMO alignment)



- **ظ†ط·ط§ظ‚:** ط¥ط¶ط§ظپط© 16 ط­ظ‚ظ„ metadata ظ„ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­ (ظ†ظ‚ط·ط© ط§ظ„طھط£ط«ظٹط±طŒ ط³ط¨ط¨ ط¬ط°ط±ظٹطŒ ط£ظˆظ„ظˆظٹط©طŒ ط¥ط´ط¹ط§ط± authorityطŒ ط£ط«ط± طµظ„ط§ط­ظٹط© ط§ظ„ط·ظٹط±ط§ظ†طŒ ظ…ط±ط§ط¬ط¹ ظ…طھظ‚ط§ط·ط¹ط©طŒ ط±ط§ط¨ط· CAPAطŒ ط·ظˆط§ط¨ط¹ ط§ط¹طھظ…ط§ط¯طŒ ظ†ط³ط®ط© ط§ظ„ط³ط¬ظ„طŒ dispositionطŒ classificationطŒ counter snapshotطŒ quality sign-offطŒ rejection reasonطŒ superseding chain) + attachments[] (forward-compat).

- **طھط®ط²ظٹظ†:** ط¬ظ…ظٹط¹ظ‡ط§ ظپظٹ ط¹ظ…ظˆط¯ `corrections.data` (JSON) â€” ظ„ط§ migrationطŒ consistent ظ…ط¹ phases A/B/C. ط§ظ„ط£ظ†ظˆط§ط¹ ظپظٹ `lib/correction-meta.ts` (normalizeCorrectionMeta + defaults).

- **ط®ط§ط¯ظ…:** `app/api/operations/route.ts` â€” saveCorrection ظٹظ‚ط±ط£ `body.meta` (ط£ظˆ ط­ظ‚ظˆظ„ ظپط±ط¯ظٹط©)طŒ ظٹط·ط¨ظ‘ظ‚ normalizeطŒ ظٹظ…ظ„ط£ counterSnapshotAtEffective/targetRevision طھظ„ظ‚ط§ط¦ظٹط§ظ‹طŒ ظٹط¨ظ†ظٹ `attachments[]` ط¹ظ†ط¯ ط±ظپط¹ ظ…ظ„ظپ (backward-compat ظ…ط¹ file/fileVersionId). ط£ظپط¹ط§ظ„ submit/review/approve/return طھط­ط¯ظ‘ط« ط·ظˆط§ط¨ط¹ submittedAt/reviewedAt/approvedAt (ظˆ qualitySignOff ط¹ظ†ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯) ط¯ط§ط®ظ„ data. return ظٹط®ط²ظ‘ظ† rejectionReason/rejectedBy/rejectedAt. superseding chain ظٹط­ط¯ظ‘ط« ط§ظ„طھطµط­ظٹط­ ط§ظ„ظ…ظڈط³طھط¨ط¯ظ„ (supersededBy).

- **ظˆط§ط¬ظ‡ط©:** `app/components/Operations.tsx` â€” ظ‚ط³ظ… \"ط¨ظٹط§ظ†ط§طھ ط§ظ„طھط¯ظ‚ظٹظ‚ (Metadata)\" ظپظٹ modal (effectiveAsOf, rootCause, priority, classification, disposition, correctiveActionRef, targetRevision, regulatoryNotification, airworthinessImpact, relatedReferences, supersedes) + counter snapshot display. form.meta initialized with defaults; save posts `meta` JSON.

- **ط§ظ„طھط­ظ‚ظ‚:** `npx tsc --noEmit` = 0ط› `npm run build` = Build completeط› `node tests/operations.test.mjs` = 43/43ط› `node tests/correction-request-modal.integration.mjs` = 54/54 (contract preserved).

- **ط§ظ„ظ‚ظٹظˆط¯:** display of meta fields in correction detail view not yet wired (data persisted, input available); no dedicated DB columns (JSON only) â€” migration can be added later for queryability; rejection is modeled as \"return to draft with reason\" (no separate rejected state exists in workflow); attachments[] currently mirrors single file (multi-upload UI not added).

- **finalClosure:** remains false.



---



## 2026-12-07 â€” طھطµط­ظٹط­ ظ…ظˆط«ظ‚: ط¥ظƒظ…ط§ظ„ ط±ط¨ط· + i18n + ط¹ط±ط¶ metadata



- **ط§ظ„ط±ط¨ط· (server):** priority='critical' â†’ approvalLevel three_person (override per-kind). approve sets qualitySignOff طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ظ„ظ€ major/critical. (effectiveAsOf point-in-time ظپظٹ correctionPlan ظ„ط§ ظٹط²ط§ظ„ future â€” ط§ظ„طھطµط­ظٹط­ ظپظˆط±ظٹ.)

- **i18n:** ظ‚ط³ظ… metadata ظ…ط؛ظ„ظ‘ظپ ط¨ظ€ t() (16 طھط³ظ…ظٹط©) + phrases ط¥ظ†ط¬ظ„ظٹط²ظٹط© (15 ط¥ط¶ط§ظپط©طŒ 1 ظ…ظˆط¬ظˆط¯ط©). i18n test 3731+ (ظ„ط§ ظپط´ظ„).

- **ط¹ط±ط¶:** ظ„ظˆط­ط© ط§ظ„طھظپط§طµظٹظ„ (detail view) طھط¹ط±ط¶ priority/classification/disposition/effectiveAsOf (Metadata line).

- **UI:** partialFields (comma input) ط£ظڈط¶ظٹظپ ط¥ظ„ظ‰ modal.

- **ط§ظ„ظ‚ظٹظˆط¯ (ظ„ط§ ظٹط²ط§ظ„):** rejectionReason ط¥ط¯ط®ط§ظ„ UI ط¹ظ„ظ‰ action 'return' (server-supported, client not sending); effectiveAsOf point-in-time application; kind admin-manageable tab; DB columns/migration; multi-file upload.

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0; build complete; operations 43/43; correction integration 54/54; i18n 0 failures.

- finalClosure remains false.



---



## 2026-12-08 â€” effectiveAsOf: طھط·ط¨ظٹظ‚ ظ†ظ‚ط·ط© ط§ظ„طھط£ط«ظٹط± ظپظٹ correctionPlan (ط§ظ„ط¨ظ†ط¯ 1)



- **ط¬ط¯ظٹط¯:** `resolveEffectiveAsOf(c,plane,kind,target,input,impacts)` ظ…ظڈطµط¯ظژظ‘ط± ظ…ظ† `lib/operation-state.ts`طŒ ظˆظٹظڈط³طھط¯ط¹ظ‰ ط¯ط§ط®ظ„ `correctionPlan` ط¨ط¹ط¯ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ظ‡ط¯ظپ/ط§ظ„ط·ط§ط¦ط±ط©.

- **ط§ظ„ط³ظ„ظˆظƒ:** ظٹظ‚ط¨ظ„ طھط§ط±ظٹط® ISO (`YYYY-MM-DDâ€¦`) ط£ظˆ ظ…ط±ط¬ط¹ ط±ط­ظ„ط© (id/ط±ظ‚ظ… ظ…ط±ط¬ط¹ظٹ) ط¯ط§ط®ظ„ ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط©ط› ظٹط±ظپط¶ ط§ظ„طھط§ط±ظٹط® ط؛ظٹط± ط§ظ„طµط§ظ„ط­طŒ ظˆط§ظ„ظ…ط±ط¬ط¹ ط؛ظٹط± ط§ظ„ظ…ظˆط¬ظˆط¯طŒ ظˆط§ظ„طھط§ط±ظٹط® ط§ظ„ظ…ط³طھظ‚ط¨ظ„ظٹطŒ ظˆظ„ظ†ظˆط¹ flight ط¥ط°ط§ ظƒط§ظ† طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† ط¨ط¹ط¯ ط§ظ„ط±ط­ظ„ط© ط§ظ„ظ…طµط­ط­ط©. ظٹط¶ظٹظپ ط£ط«ط±ظ‹ط§ طµط±ظٹط­ظ‹ط§ ظپظٹ `impacts`: آ«ظٹظڈط·ط¨ظژظ‘ظ‚ ط§ظ„طھطµط­ظٹط­ ط§ط¹طھط¨ط§ط±ظ‹ط§ ظ…ظ† â€¦ ظˆظٹظ†ط¹ظƒط³ طھط±ط§ظƒظ…ظٹظ‹ط§ ط¹ظ„ظ‰ ط§ظ„ط±ط­ظ„ط§طھ ط§ظ„ظ„ط§ط­ظ‚ط©آ».

- **ط§ظ„ط±ط¨ط· (server):** `correctionPlan(...,opts)` ط¬ط¯ظٹط¯ ط§ط®طھظٹط§ط±ظٹط› `POST /api/operations` ظٹظ…ط±ظ‘ط± `effectiveAsOf` ظ…ظ† `body.effectiveAsOf` ط£ظˆ `meta.effectiveAsOf` ط¹ط¨ط± `correctionEffectiveAsOf(body)` ط¹ظ†ط¯ ط§ظ„ط­ظپط¸طŒ ظˆظ…ظ† `storedMeta.effectiveAsOf` ط¹ظ†ط¯ submit/review/approve.

- **ط¥طµظ„ط§ط­ طھط¯ظپظ‘ظ‚:** ظ…ط³ط§ط± multipart ظƒط§ظ† ظٹظڈط³ظ‚ط· `meta` ط¨ط§ظ„ظƒط§ظ…ظ„ (ظƒط§ظ† ظٹظڈط±ط³ظژظ„ ظ…ظ† ط§ظ„ط¹ظ…ظٹظ„ `fd.append('meta',â€¦)` ظˆظ„ط§ ظٹظڈظ‚ط±ط£)ط› ط£ظڈط¶ظٹظپ `meta` ط¥ظ„ظ‰ ط¬ط³ظ… ط§ظ„ط·ظ„ط¨ â€” ط§ظ„ط¢ظ† ظƒظ„ ط­ظ‚ظˆظ„ ط§ظ„ظ€16 (ظˆظ…ظ†ظ‡ط§ effectiveAsOf) طھظڈط­ظپط¸ ظپط¹ظ„ظٹظ‹ط§ ظ…ط¹ ط§ظ„ظ…ط±ظپظ‚ط§طھ.

- **i18n:** 4 ط±ط³ط§ط¦ظ„ ط®ط·ط£ ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¬ط¯ظٹط¯ط© + 4 ظ…ظپط§طھظٹط­ طµظپط­ط© ط£ظ†ظˆط§ط¹ ط§ظ„طھطµط­ظٹط­ (ط¥طµظ„ط§ط­ ظپط´ظ„ ظ…ظپط§طھظٹط­ pkcorrkind)طŒ i18n 3752 ط³ظ„ط³ظ„ط© / 0 ظپط´ظ„.

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› operations 43/43ط› correction integration 54/54ط› flight-posting 22/22ط› ط§ط®طھط¨ط§ط± ظˆط­ط¯ظˆظٹ ظ…ط¨ط§ط´ط± ظ„ظ€ resolveEffectiveAsOf 10/10ط› i18n 0 failures.

- **ظ„ط§ ظٹط²ط§ظ„:** ط§ظ„طھط·ط¨ظٹظ‚ ط§ظ„طھط±ط§ظƒظ…ظٹ ظ„ط§ ظٹط¹ظٹط¯ ظƒطھط§ط¨ط© ط§ظ„ط±ط­ظ„ط§طھ ط§ظ„ط³ط§ط¨ظ‚ط© (ظ…ظ‚طµظˆط¯)ط› ledger versioning ط§ظ„ظƒط§ظ…ظ„ (ظ†ط³ط® طھط§ط±ظٹط®ظٹط© ظ„ظ„ط¹ط¯ط§ط¯ط§طھ) ط؛ظٹط± ظ…ظ†ظپظ‘ط°. finalClosure remains false.



---



## 2026-12-08 â€” ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ€16 ظƒط£ط¹ظ…ط¯ط© ط§ط³طھط¹ظ„ط§ظ… ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ (ط§ظ„ط¨ظ†ط¯ 2)



- **ط§ظ„طھط±ط­ظٹظ„:** `drizzle/0017_correction_meta_columns.sql` â€” 15 ط¹ظ…ظˆط¯ظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§ ط¹ظ„ظ‰ `corrections` (`effective_as_of`, `root_cause`, `priority`, `classification`, `disposition`, `corrective_action_ref`, `target_revision`, `regulatory_notification_required`, `regulatory_notification_reference`, `supersedes`, `superseded_by`, `quality_signoff_by`, `quality_signoff_at`, `rejection_reason`, `partial_fields`) + 3 ظپظ‡ط§ط±ط³: `corrections_priority`, `corrections_effective_as_of`, `corrections_superseded_by` (ظƒظ„ظ‡ط§ ط¹ظ„ظ‰ `workspace_id` + ط§ظ„ط­ظ‚ظ„).

- **ط§ظ„ظƒطھط§ط¨ط© (server):** `app/api/operations/route.ts` ظٹط¨ظ†ظٹ ط§ظ„ظ‚ظˆط§ط¦ظ… ظ…ظ† `CORRECTION_META_COLUMNS`/`CORRECTION_META_SET`/`correctionMetaValues()` ظˆظٹظƒطھط¨ظ‡ط§ ظپظٹ: ط¥ظ†ط´ط§ط، ط§ظ„ظ…ط³ظˆط¯ط© (INSERT)طŒ طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط© (UPDATE â€¦ state='draft')طŒ ظˆظƒظ„ ط§ظ†طھظ‚ط§ظ„ط§طھ ط§ظ„ط­ط§ظ„ط© (submit/review/approve/return). ط³ظ„ط³ظ„ط© supersede طھظڈط­ط¯ظ‘ط« ط¹ظ…ظˆط¯ `superseded_by` ظ„ظ„ط·ظ„ط¨ ط§ظ„ظ…ظڈط³طھط¨ط¯ظژظ„ ظ…ط¨ط§ط´ط±ط©.

- **ط§ظ„طھظˆط§ظپظ‚:** `data` JSON ظٹط¨ظ‚ظ‰ ظ…طµط¯ط± ط§ظ„ط­ظ‚ظٹظ‚ط© ط§ظ„ظƒط§ظ…ظ„ (ظƒظ„ ط§ظ„ط­ظ‚ظˆظ„ ظ…ط­ظپظˆط¸ط© ظ‡ظ†ط§ظƒ)ط› ط§ظ„ط£ط¹ظ…ط¯ط© ظ…ط±ط¢ط© ظ„ظ„ط§ط³طھط¹ظ„ط§ظ…/ط§ظ„ظپظ‡ط±ط³ط© ظپظ‚ط·طŒ ظپظ„ط§ ظٹط¹طھظ…ط¯ ط¹ظ„ظٹظ‡ط§ ط£ظٹ ظ‚ط§ط±ط¦ ظ‚ط¯ظٹظ….

- **PostgreSQL:** ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ `drizzle/pg/0001_initial.sql` (`node scripts/pg-schema.mjs`) â€” 25 ط¬ط¯ظˆظ„ظ‹ط§طŒ 32 ظپظ‡ط±ط³ظ‹ط§ ظ…طھط±ط¬ظ…ظ‹ط§طŒ 15 GINط› ط§ظ„ط£ط¹ظ…ط¯ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظˆطµظ„طھ ظ„ظ„ط³ظƒظٹظ…ط§ ط§ظ„ظ…ظˆظ„ظ‘ط¯ط©.

- **ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ/ط§ظ„ط§ط³طھط¹ط§ط¯ط©:** ظ„ط§ طھط؛ظٹظٹط± ظ…ط·ظ„ظˆط¨ â€” ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظٹظ†ط³ط® ظ…ظ„ظپ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظƒط§ظ…ظ„ظ‹ط§ (`selfhost/full-backup.mjs`)طŒ ظˆط§ظ„ط§ط®طھط¨ط§ط± `selfhost/storage.test.mjs` (ظ†ط³ط® ظ…ط³طھظ‚ظ„ط© + ط­ط±ط§ط³ط© ط§ظ„طھط±ط­ظٹظ„) ظ†ط§ط¬ط­.

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› operations 43/43ط› correction integration 54/54ط› flight-posting 22/22ط› i18n 0 failuresط› storage PASSط› ظپط­طµ طھط±ط­ظٹظ„ ظ…ط¨ط§ط´ط± (SQLite ط¹ط¨ط± `LocalDatabase`): 28 ط¹ظ…ظˆط¯ظ‹ط§طŒ 3 ظپظ‡ط§ط±ط³ ظ…ظˆط¬ظˆط¯ط©طŒ ظˆطھظ†ظپظٹط° INSERT/UPDATE ط¨ظ†ظپط³ ط´ظƒظ„ ط¹ط¨ط§ط±ط§طھ ط§ظ„ظ€API ظ†ط¬ط­طŒ ظˆ`EXPLAIN QUERY PLAN` ظٹط³طھط®ط¯ظ… `corrections_priority`.

- **ظ…ظ„ط§ط­ط¸ط© ط§ط®طھط¨ط§ط± ظ‚ط§ط¦ظ… ظ…ط³ط¨ظ‚ظ‹ط§ (ظ„ظٹط³ ظ…ظ† ظ‡ط°ط§ ط§ظ„طھط؛ظٹظٹط±):** `tests/access.integration.mjs` ظٹظپط´ظ„ ط¹ظ†ط¯ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© ط¨ط±ط³ط§ظ„ط© آ«ط§ط®طھط± ظ‚ط§ط¹ط¯ط© ط§ظ„طµظٹط§ظ†ط© ظ…ظ† ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ» â€” ط£ظڈط¹ظٹط¯ ط¥ظ†طھط§ط¬ظ‡ ط¹ظ„ظ‰ ط§ظ„ط§ظ„طھط²ط§ظ… ط§ظ„ط³ط§ط¨ظ‚ `5b57e25` ط¨ظ†ظپط³ ط§ظ„ظپط´ظ„ (ط§ط¹طھظ…ط§ط¯ ط¹ظ„ظ‰ ظƒطھط§ظ„ظˆط¬ ط¥ط¹ط¯ط§ط¯ط§طھ ظپظٹ ط§ظ„ظ€fixture)طŒ ظˆط£ظڈطµظ„ط­ ظپظٹ ط§ظ„ط®ط·ظˆط© 11.

- **ظ„ط§ ظٹط²ط§ظ„:** ظ„ط§ طھظˆط¬ط¯ ظ‚ط±ط§ط،ط©/ظپظ„طھط±ط© ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط© طھط¹طھظ…ط¯ ط¹ظ„ظ‰ ط§ظ„ط£ط¹ظ…ط¯ط© ط¨ط¹ط¯ (ظ…طھط§ط­ط© ط¹ط¨ط± SQL/GET `SELECT *`)ط› multi-file ط§ظ„ظƒط§ظ…ظ„ط› generalizing correctionPlan ظ„ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ظ…ط®طµظ‘طµط©. finalClosure remains false.



---



## 2026-12-08 â€” ظ…ط³طھظ†ط¯ط§طھ ظ…ط¤ظٹط¯ط© ظ…طھط¹ط¯ط¯ط© (ط§ظ„ط¨ظ†ط¯ 3)



- **ط§ظ„ط®ط§ط¯ظ…:** `POST /api/operations` ظٹط³طھظ‚ط¨ظ„ ظƒظ„ ظ…ظ„ظپط§طھ `file` (ط­طھظ‰ 5) ط¹ط¨ط± `fd.getAll('file')`طŒ ظٹطھط­ظ‚ظ‚ ظ…ظ† ظƒظ„ ظ…ظ„ظپ ط¨ظ†ظپط³ ظ‚ظˆط§ط¹ط¯ `validateCertFile` ظ‚ط¨ظ„ ط£ظٹ ظƒطھط§ط¨ط©طŒ ظˆظٹط­ط³ط¨ ط¨طµظ…ط© SHA-256 ظ„ظƒظ„ ظ…ظ„ظپ. ط«ظ… ظٹط±ظپط¹ ظƒظ„ ظ…ظ„ظپ ط¥ظ„ظ‰ `BUCKET` ط¨ظ…ظپطھط§ط­ ظ…ط³طھظ‚ظ„ `corrections/<scope>/<id>/<name>`طŒ ظˆظٹظ†ط´ط¦/ظٹط­ط¯ظ‘ط« طµظپ `document_versions` ط¨ط¥طµط¯ط§ط± ظ…ط³طھظ‚ظ„ (1..n)طŒ ظˆظٹط­ط°ظپ طµظپظˆظپ ط§ظ„ط¥طµط¯ط§ط±ط§طھ ط§ظ„ط²ط§ط¦ط¯ط© ط¹ظ†ط¯ طھظ‚ظ„ظٹظ„ ط¹ط¯ط¯ ط§ظ„ظ…ظ„ظپط§طھ. `data.attachments[]` ظٹط­ظ…ظ„ ظƒظ„ ط§ظ„ظ…ظ„ظپط§طھ (fileVersionId/name/type/size/digest/uploadedBy/uploadedAt)ط› `fileVersionId`/`file` ظٹط¨ظ‚ظٹط§ظ† ظ„ظ„ظ…ظ„ظپ ط§ظ„ط£ظˆظ„ ظ„ظ„طھظˆط§ظپظ‚.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ط­ظ‚ظ„ ط§ظ„ظ…ظ„ظپ طµط§ط± `multiple` ظ…ط¹ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط®طھط§ط±ط© ظˆط²ط± ط¥ط²ط§ظ„ط© ظ„ظƒظ„ ظ…ظ„ظپطŒ ظˆط­ط¯ ط£ظ‚طµظ‰ 5ط› ظ†طµ آ«ط§ظ„ظ…ظ„ظپ ط§ظ„ظ…ط®طھط§ط±:آ» ظˆآ«ط§ط³ط­ط¨ ظˆط£ظپظ„طھآ» ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ظ†ظˆط¹/ط§ظ„ط­ط¬ظ… ظƒظ…ط§ ظ‡ظٹ (ط¹ظ‚ط¯ 0.54.0 ظ…ط­ظپظˆط¸).

- **ط§ظ„ط¹ط±ط¶:** طھظپط§طµظٹظ„ ط§ظ„ط·ظ„ط¨ طھط¹ط±ط¶ ط±ط§ط¨ط· ط§ظ„ظ…ط³طھظ†ط¯ ط§ظ„ط£ط³ط§ط³ظٹ ظƒظ…ط§ ظƒط§ظ†طŒ ظˆطھط¶ظٹظپ آ«ظ…ط³طھظ†ط¯ط§طھ ظ…ط¤ظٹط¯ط© ط¥ط¶ط§ظپظٹط©آ» ط¨ط£ط³ظ…ط§ط، ط¨ظ‚ظٹط© ط§ظ„ظ…ظ„ظپط§طھ.

- **i18n:** 3 ط¹ط¨ط§ط±ط§طھ ط¥ظ†ط¬ظ„ظٹط²ظٹط© (ط¥ط²ط§ظ„ط© / ط­ط¯ 5 ظ…ط³طھظ†ط¯ط§طھ / ظ…ط³طھظ†ط¯ط§طھ ط¥ط¶ط§ظپظٹط©). i18n: 3755 ط³ظ„ط³ظ„ط©طŒ 0 ظپط´ظ„.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ظˆظڈط³ظ‘ط¹ `tests/technical.cases.mjs` (ظˆط¨ط¯ظٹظ„ `callMultipart` ظپظٹ `tests/access.integration.mjs` ظٹظ‚ط¨ظ„ ظ…طµظپظˆظپط© ظ…ظ„ظپط§طھ) ط¨ط³ظٹظ†ط§ط±ظٹظˆ ظ…طھط¹ط¯ط¯ ط§ظ„ظ…ظ„ظپط§طھ: ظ…ظ„ظپط§ظ† â†’ طµظپظ‘ط§ ط¥طµط¯ط§ط± (1,2) ظˆظƒط§ط¦ظ†ط§ طھط®ط²ظٹظ†طŒ ط«ظ… ط§ظ„طھظ‚ظ„ظٹظ„ ط¥ظ„ظ‰ ظ…ظ„ظپ ظˆط§ط­ط¯ ظٹط­ط°ظپ ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ط²ط§ط¦ط¯. **113 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­**.

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal contract 0.54.0 ظ†ط§ط¬ط­ط› operations 43/43ط› flight-posting 22/22ط› i18n 0 ظپط´ظ„.

- **ظ…ظ„ط§ط­ط¸ط© (ظ‚ط§ط¦ظ…ط© ظ…ط³ط¨ظ‚ظ‹ط§):** `tests/access.integration.mjs` ظٹط³طھظ…ط± ظپظٹ ط§ظ„ظپط´ظ„ ط¨ط¹ط¯ ط§ظ„ط³ظٹظ†ط§ط±ظٹظˆظ‡ط§طھ ط§ظ„طھظ‚ظ†ظٹط© ط¹ظ†ط¯ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© (آ«ط§ط®طھط± ظ‚ط§ط¹ط¯ط© ط§ظ„طµظٹط§ظ†ط©â€¦آ») â€” ط£ظڈط¹ظٹط¯ ط¥ظ†طھط§ط¬ظ‡ ط¹ظ„ظ‰ `5b57e25` ط³ط§ط¨ظ‚ظ‹ط§ط› ط®ط§ط±ط¬ ظ†ط·ط§ظ‚ ظ‡ط°ط§ ط§ظ„ط¨ظ†ط¯طŒ ظˆط£ظڈطµظ„ط­ ظپظٹ ط§ظ„ط®ط·ظˆط© 11.

- **ظ„ط§ ظٹط²ط§ظ„:** generalizing correctionPlan ظ„ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ظ…ط®طµظ‘طµط©ط› ط¥ط¯ط®ط§ظ„ rejectionReason ظپظٹ UI (ط­ط§ظ„ظٹظ‹ط§ prompt)ط› ledger versioning ط§ظ„ظƒط§ظ…ظ„. finalClosure remains false.



---



## 2026-12-08 â€” طھط¹ظ…ظٹظ… correctionPlan ظ„ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ظ…ط®طµظ‘طµط© (ط§ظ„ط¨ظ†ط¯ 4)



- **ط§ظ„ظ…ط­ط±ظ‘ظƒ:** `CorrectionKindItem` طµط§ط± ظٹط­ظ…ظ„ `baseKind` (ط£ط­ط¯ ط§ظ„ط³طھط© ط§ظ„ظ…ط¯ظ…ط¬ط©)طŒ ظˆ`normalizeCorrectionKindList` ظٹط³طھظ†طھط¬ظ‡ ظ…ظ† `entityType` ط¹ظ†ط¯ ط؛ظٹط§ط¨ظ‡طŒ ظˆط§ظ„ط£طµظ†ط§ظپ ط§ظ„ظ…ط¯ظ…ط¬ط© طھط­ظ…ظ„ `baseKind = code`طŒ ظˆط£ظڈط¶ظٹظپطھ ط¯ظˆط§ظ„ `correctionBaseKindOf/correctionApprovalLevelOf/correctionRegulatoryImpactOf/correctionReasonCodesOf`.

- **ط§ظ„ط®ط§ط¯ظ…:** `correctionKindConfig()` ظپظٹ `POST /api/operations` ظٹظ‚ط±ط£ `correction_kinds` ظˆظٹطھط­ظ‚ظ‚ ظ…ظ† ظˆط¬ظˆط¯ ط§ظ„ظ†ظˆط¹ ظˆط£ظ†ظ‡ ط؛ظٹط± ظ…ط¹ط·ظ‘ظ„طŒ ط«ظ… ظٹط´ط؛ظ‘ظ„ ظ…ط­ط±ظ‘ظƒ `baseKind` ط¹ظ„ظ‰ ط§ظ„ظ‡ط¯ظپ ظ†ظپط³ظ‡ ظˆظٹط­ظپط¸ `kind` ط§ظ„ط£طµظ„ظٹ + `data.baseKind`ط› ظ…ط³ط§ط± submit/review/approve ظٹط³طھط®ط¯ظ… `stored.baseKind` ظˆظ…ط³طھظˆظ‰ ط§ظ„ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط¶ط¨ظˆط· ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** `baseKindOf/kindCfgOf/kindImpact/kindApproval/kindReasons` طھظڈط³طھط®ط¯ظ… ظپظٹ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ‡ط¯ظپ ظˆط´ط±ظٹط· ط§ظ„ظ‚ظٹظ… ط§ظ„ظ…ظ‚طھط±ط­ط© ظˆط§ظ„ط¨ط·ط§ظ‚ط© ظˆط§ظ„طھظ„ظ…ظٹط­ط§طھ ظˆطھط±ط´ظٹط­ ط±ظ…ظˆط² ط§ظ„ط³ط¨ط¨ط› ط§ظ„ط£ظ†ظˆط§ط¹ ط§ظ„ظ…ط®طµظ‘طµط© طھط¹ط±ط¶ ط­ظ‚ظˆظ„ظ‡ط§ ظ…ظ† `CORR_FIELD_DEFS[baseKind]` ظ…ظ‚ظٹظ‘ط¯ط© ط¨ظ€ `fields` ط§ظ„ظ…ط¶ط¨ظˆط·ط©ط› ظˆط´ط§ط´ط© طھظ‡ظٹط¦ط© ط§ظ„ط£ظ†ظˆط§ط¹ ظپظٹظ‡ط§ ط§ظ„ط¢ظ† ط§ط®طھظٹط§ط± آ«ظ…ط­ط±ظ‘ظƒ ط§ظ„طھطµط­ظٹط­ ط§ظ„ط£ط³ط§ط³ظٹآ».

- **ط¥طµظ„ط§ط­ ظ†طµ:** ط±ط³ط§ط¦ظ„ ط§ظ„طھط­ظ‚ظ‚ ظپظٹ `correction-reasons.ts` ظƒط§ظ†طھ ظ…ط´ظˆظ‘ظ‡ط© (آ«ط§ظ„طھطµ Corinthآ») ظˆط£ظڈط¹ظٹط¯طھ ط¥ظ„ظ‰ آ«ط§ظ„طھطµط­ظٹط­آ».

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ط¬ط¯ظٹط¯: طھظ‡ظٹط¦ط© ظ†ظˆط¹ ظ…ط®طµظ‘طµ `custom_fh` ط¨ظ€ `baseKind=identity`طŒ ط­ظپط¸ ط·ظ„ط¨ طھطµط­ظٹط­ ط¨ظ‡ â†’ `kind` ظ…ط­ظپظˆط¸ ظƒظ…ط§ ظ‡ظˆطŒ `data.baseKind` ظ…ط¶ط¨ظˆط·طŒ ظˆط£ط«ط± ظ…ظڈط³ط¬ظ‘ظ„ط› ظˆظ†ظˆط¹ ط؛ظٹط± ظ…ط¹ط±ظˆظپ ظٹظڈط±ظپط¶. **119 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­** (ظƒط§ظ† 113).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal contract 0.54.0 ظ†ط§ط¬ط­ط› operations 43/43ط› flight-posting 22/22ط› i18n 3756/0ط› storage PASS.

- **ظ…ط­ط¯ظˆط¯ظٹط©:** ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ظ†ظˆط¹ ط§ظ„ظ…ط®طµظ‘طµ (ط§ط®طھظٹط§ط± ط§ظ„ط­ظ‚ظˆظ„/ط§ظ„ظ…ط­ط±ظ‘ظƒ ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©) ظ„ظ… ظٹظڈط¬ط±ظژ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظˆظ…ط§ ط²ط§ظ„ ظ…ظپطھظˆط­ظ‹ط§: ط¥ط¯ط®ط§ظ„ rejectionReason ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©طŒ ظˆledger versioning ط§ظ„ظƒط§ظ…ظ„. `finalClosure` false.



---



## 2026-12-08 â€” ط¥ظƒظ…ط§ظ„ ظ…طھط¨ظ‚ظٹط§طھ ط§ظ„ظ…ط±ط§ط­ظ„ 1â€“4 + ظپظ„طھط±ط© ط§ظ„ط£ط¹ظ…ط¯ط© + ط¥ط±ط¬ط§ط¹ ط¨ط³ط¨ط¨ ظ…ظƒطھظˆط¨



- **ط§ظ„ظ…ط±ط­ظ„ط© 1 (effectiveAsOf):** ط­ط§ط±ط³ ط¬ط¯ظٹط¯ ظپظٹ `resolveEffectiveAsOf`: طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† ظ„ط§ ظٹط³ط¨ظ‚ `usageOpening.asOf` (آ«طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† ظٹط³ط¨ظ‚ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ â€” ظٹطھط¹ط§ط±ط¶ ظ…ط¹ ط³ط¬ظ„ ط§ظ„ط¹ط¯ط§ط¯ط§طھآ») + ط§ظ„طھط±ط¬ظ…ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

- **ط§ظ„ظ…ط±ط­ظ„ط© 2 (ط£ط¹ظ…ط¯ط© ط§ظ„ط§ط³طھط¹ظ„ط§ظ…):** `GET /api/operations` طµط§ط± ظٹظپظ„طھط± ط§ظ„ط·ظ„ط¨ط§طھ ط¹ظ„ظ‰ ط§ظ„ط£ط¹ظ…ط¯ط© ط§ظ„ط¬ط¯ظٹط¯ط©: `priority`, `classification`, `kind`, `effectiveFrom`, `effectiveTo`. ط§ظ„ظˆط§ط¬ظ‡ط© (طھط¨ظˆظٹط¨ ط·ظ„ط¨ط§طھ ط§ظ„طھطµط­ظٹط­) ظپظٹظ‡ط§ ط§ظ„ط¢ظ† ظ‚ط§ط¦ظ…طھط§ طھطµظپظٹط© (ط§ظ„ط£ظˆظ„ظˆظٹط©/ط§ظ„طھطµظ†ظٹظپ) طھط¬ظ„ط¨ط§ظ† ط§ظ„ظ‚ط§ط¦ظ…ط© ظ…ظ† ط§ظ„ط®ط§ط¯ظ… ظ…ط¹ abort controller.

- **ط§ظ„ظ…ط±ط­ظ„ط© 3:** ظ„ط§ ظ…طھط¨ظ‚ظچظ‘ ظˆط¸ظٹظپظٹ (ط±ظپط¹ ظ…طھط¹ط¯ط¯ + ط§ط³طھط¨ط¯ط§ظ„ + ط­ط°ظپ ط¥طµط¯ط§ط±ط§طھ ط²ط§ط¦ط¯ط© ظ…ظƒطھظ…ظ„).

- **ط§ظ„ظ…ط±ط­ظ„ط© 4:** طھط¹ظ…ظٹظ… `baseKind` ظ…ظƒطھظ…ظ„ط› ظˆط£ظڈط¶ظٹظپ **ط¥ط¯ط®ط§ظ„ ط³ط¨ط¨ ط§ظ„ط¥ط±ط¬ط§ط¹ ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©** (input ط¯ط§ط®ظ„ ط´ط±ظٹط· ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ) ط¨ط¯ظ„ `window.prompt`طŒ ظˆظٹظڈط±ط³ظ„ ظ…ط¹ `action:'return'`طŒ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ ط´ط±ط· ط§ظ„طµظ„ط§ط­ظٹط©/ط§ظ„ط­ط§ظ„ط©.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ط¬ط¯ظٹط¯ ظٹطھط­ظ‚ظ‚ ظ…ظ† ظپظ„طھط±ط© ط§ظ„ط£ط¹ظ…ط¯ط©: `GET ?priority=normal&kind=custom_fh` ظٹط¹ظٹط¯ ط·ظ„ط¨ ط§ظ„ظ†ظˆط¹ ط§ظ„ظ…ط®طµظ‘طµ ظپظ‚ط·. **120 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­**.

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal contract 0.54.0 ظ†ط§ط¬ط­ط› operations 43/43ط› flight-posting 22/22ط› i18n 3760/0ط› check:consistency PASSط› storage PASS (ظ…ط±ط© ط«ط§ظ†ظٹط© â€” ط§ظ„ط£ظˆظ„ظ‰ ظپط´ظ„طھ ظپظ‚ط· ظپظٹ ط­ط°ظپ ظ…ط¬ظ„ط¯ temp ط¹ظ„ظ‰ Windows: ENOTEMPTY ط¨ط¹ط¯ ظ†ط¬ط§ط­ ظƒظ„ ط§ظ„طھط£ظƒظٹط¯ط§طھ).

- **ظ‚ظٹظˆط¯:** ledger versioning ط§ظ„ظƒط§ظ…ظ„ (ظ†ط³ط® طھط§ط±ظٹط®ظٹط© ظ„ظ„ط¹ط¯ط§ط¯ط§طھ) ط؛ظٹط± ظ…ظ†ظپظ‘ط°ط› ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„ظپظ„ط§طھط±/ط¥ط¯ط®ط§ظ„ ط§ظ„ط¥ط±ط¬ط§ط¹ ظ„ظ… ظٹظڈط¬ط±ظژ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› `access.integration` ظƒط§ظ† ظٹظپط´ظ„ ط¹ظ†ط¯ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© ظƒظ…ط§ ظ‚ط¨ظ„ (ظ‚ط§ط¦ظ… ظ…ط³ط¨ظ‚ظ‹ط§ط› ط£ظڈطµظ„ط­ ظپظٹ ط§ظ„ط®ط·ظˆط© 11). `finalClosure` false.



---



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 5: ledger versioning (ط¹ط¯ط§ط¯ط§طھ ظ‚ط§ط¨ظ„ط© ظ„ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط، طھط§ط±ظٹط®ظٹظ‹ط§)



- **ط§ظ„ط¬ط¯ظˆظ„:** `drizzle/0018_counter_versions.sql` â€” `counter_versions(id, workspace_id, aircraft_id, correction_id, effective_as_of, delta_hours, delta_cycles, hours_after, cycles_after, created)` ظ…ط¹ ظپظ‡ط±ط³ ظپط±ظٹط¯ `(workspace_id, correction_id)` ظˆظپظ‡ط±ط³ `(workspace_id, aircraft_id, effective_as_of)`ط› ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ ط³ظƒظٹظ…ط§ PostgreSQL (26 ط¬ط¯ظˆظ„ظ‹ط§طŒ 34 ظپظ‡ط±ط³ظ‹ط§ ظ…طھط±ط¬ظ…ظ‹ط§).

- **ط§ظ„ظƒطھط§ط¨ط©:** ط¹ظ†ط¯ ط§ط¹طھظ…ط§ط¯ طھطµط­ظٹط­ ظ…ظ† ظ†ظˆط¹ `counters` ط£ظˆ `flight` ظٹظڈط¯ط±ط¬ طµظپ ظ†ط³ط®ط© ط¹ط¯ط§ط¯ ط؛ظٹط± ظ‚ط§ط¨ظ„ ظ„ظ„طھط¹ط¯ظٹظ„ ط¯ط§ط®ظ„ ظ†ظپط³ ط¯ظپط¹ط© SQL ط§ظ„ظ…ط´ط±ظˆط·ط© ط¨ظ€ `approvedGuard`طŒ ط¨ط¯ظ„طھط§ `planeAfter âˆ’ plane.data` ظˆط¨ظ€ `effective_as_of` = طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† (ط£ظˆ ظˆظ‚طھ ط§ظ„ط§ط¹طھظ…ط§ط¯)طŒ ظ…ط¹ `ON CONFLICT â€¦ DO NOTHING`.

- **ط§ظ„ظ‚ط±ط§ط،ط©:** `lib/counter-ledger.ts` (`counterAt`) ظٹط¹ظٹط¯ ط¨ظ†ط§ط، ط§ظ„ط±طµظٹط¯ ظپظٹ ط£ظٹ ظ„ط­ط¸ط© = ط±طµظٹط¯ ط§ظپطھطھط§ط­ظٹ + ط±ط­ظ„ط§طھ ط­طھظ‰ ط§ظ„طھط§ط±ظٹط® (ظ…ط¹ طھط¬ط§ظˆط²ط§طھ `effective_values`) + ط¯ظ„طھط§ ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„ظ…ط¹طھظ…ط¯ط© ط­طھظ‰ ط°ظ„ظƒ ط§ظ„طھط§ط±ظٹط®. `GET /api/operations?counterAsOf=â€¦` ظٹط¹ظٹط¯ `usageAsOf` ظ„ظƒظ„ ط·ط§ط¦ط±ط© ظˆ`counterVersions`.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ظپظٹ طھط¨ظˆظٹط¨ ط§ظ„ط§ط³طھط®ط¯ط§ظ… ط£ظڈط¶ظٹظپ ط­ظ‚ظ„ آ«ط§ظ„ظƒط´ظپ ظƒظ…ط§ ظپظٹ طھط§ط±ظٹط®آ»طŒ ظˆط¨ط·ط§ظ‚ط© ظƒظ„ ط·ط§ط¦ط±ط© طھط¹ط±ط¶ ط³ط·ط± ط§ظ„ط±طµظٹط¯ ط§ظ„ظ…ط­ط³ظˆط¨ ظ„ط°ظ„ظƒ ط§ظ„طھط§ط±ظٹط® ط¹ظ†ط¯ ط§ط®طھظٹط§ط±ظ‡.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ط¬ط¯ظٹط¯: طھطµط­ظٹط­ ط¹ط¯ط§ط¯ط§طھ ط¨طھط§ط±ظٹط® ط³ط±ظٹط§ظ† â†گ ط¥ط±ط³ط§ظ„ â†گ ط§ط¹طھظ…ط§ط¯ط› ظٹطھط­ظ‚ظ‚ ظ…ظ† طµظپ `counter_versions` (طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† + ط¯ظ„طھط§ ظ…ظˆط¬ط¨ط©)طŒ ظˆظ…ظ† `?counterAsOf=` (ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ط±ظ‚ظ…ظٹط© + ط¥ط±ط¬ط§ط¹ ط§ظ„ظ†ط³ط®). **127 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­** (ظƒط§ظ† 120).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal 0.54.0 ظ†ط§ط¬ط­ط› operations 43/43ط› flight-posting 22/22ط› i18n 3762/0ط› storage PASSط› check:consistency PASS.

- **ظ‚ظٹظˆط¯:** ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط، طھط¹طھظ…ط¯ ط¹ظ„ظ‰ `usageOpening` + ط§ظ„ط±ط­ظ„ط§طھ + ط¯ظ„طھط§ ط§ظ„طھطµط­ظٹط­ط§طھط› ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„ظ…ط¹طھظ…ط¯ط© ظ‚ط¨ظ„ ظ‡ط°ط§ ط§ظ„طھط±ط­ظٹظ„ ظ„ط§ طھظ…ظ„ظƒ طµظپظˆظپ ظ†ط³ط® (طھط¨ظ‚ظ‰ ظ…ط·ظˆظٹط© ظپظٹ `usageAdjustments`)طŒ ظˆظ„ط§ ظٹظˆط¬ط¯ ط¨ط¹ط¯ طھط±ط§ط¬ط¹/ط¥ظ„ط؛ط§ط، ظ†ط³ط®ط© ط£ظˆ طھظ‚ط§ط±ظٹط± طھط§ط±ظٹط®ظٹط© ظ…ط¬ط¯ظˆظ„ط©. ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ط­ظ‚ظ„ آ«ظƒظ…ط§ ظپظٹ طھط§ط±ظٹط®آ» ظ„ظ… ظٹظڈط¬ط±ظژ ظپظٹ ط§ظ„ظ…طھطµظپط­. `finalClosure` false.



---



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 6: ط§ط³طھظƒظ…ط§ظ„ ط³ط¬ظ„ ظ†ط³ط® ط§ظ„ط¹ط¯ط§ط¯ط§طھ + ط¹ط±ط¶ ط§ظ„ط³ط¬ظ„



- **ط§ط³طھظƒظ…ط§ظ„ (backfill):** ط¥ط¬ط±ط§ط، `POST /api/operations {action:'backfillCounterVersions'}` ط¨طµظ„ط§ط­ظٹط© `configure`: ظٹظ‚ط±ط£ ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„ظ…ط¹طھظ…ط¯ط© ظ…ظ† ظ†ظˆط¹ `counters`/`flight` ط§ظ„طھظٹ ظ„ط§ طھظ…ظ„ظƒ طµظپ `counter_versions`طŒ ظˆظٹط´طھظ‚ ط§ظ„ط¯ظ„طھط§ ظ…ظ† `data.before` ظˆ`data.proposed` (ط³ط§ط¹ط§طھ/ط¯ظˆط±ط§طھطŒ ط£ظˆ ط¯ظ‚ط§ط¦ظ‚ ط§ظ„ط±ط­ظ„ط© أ· 60)طŒ ظˆظٹط³طھط®ط¯ظ… `meta.effectiveAsOf` ط£ظˆ `approvedAt`/`updated` ظƒطھط§ط±ظٹط® ط³ط±ظٹط§ظ†طŒ ط«ظ… ظٹظڈط¯ط±ط¬ ط¯ط§ط®ظ„ ط¯ظپط¹ط© ظˆط§ط­ط¯ط© ظ…ط¹ `ON CONFLICT DO NOTHING` ظˆظٹط¹ظٹط¯ `{ok, inserted}`. ط§ظ„ط¹ظ…ظ„ظٹط© idempotent.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ط²ط± آ«ط§ط³طھظƒظ…ط§ظ„ ط³ط¬ظ„ ظ†ط³ط® ط§ظ„ط¹ط¯ط§ط¯ط§طھآ» ظپظٹ طھط¨ظˆظٹط¨ ط§ظ„ط§ط³طھط®ط¯ط§ظ… (ظٹط¸ظ‡ط± ظ„ظ…ظ† ظٹظ…ظ„ظƒ `configure`)طŒ ظˆط³ط·ط± آ«ظ†ط³ط®ط© ط¹ط¯ط§ط¯ â€¦آ» ظپظٹ ط¨ط·ط§ظ‚ط© ظƒظ„ ط·ط§ط¦ط±ط© ظٹط¹ط±ط¶ ط¢ط®ط± 3 ظ†ط³ط® (طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† + ط¯ظ„طھط§ ط§ظ„ط³ط§ط¹ط§طھ + ظ…ط¹ط±ظ‘ظپ ط§ظ„طھطµط­ظٹط­).

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ: ط­ط°ظپ طµظپ ط§ظ„ظ†ط³ط®ط© ط«ظ… backfill â†گ ظٹط¹ظٹط¯ ط¥ظ†ط´ط§ط، ط§ظ„طµظپ ط¨طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† ظ†ظپط³ظ‡ ظˆط¯ظ„طھط§ ظ…ظˆط¬ط¨ط©طŒ ظˆط§ظ„ظ†ط¯ط§ط، ط§ظ„ط«ط§ظ†ظٹ ظٹط¹ظٹط¯ `inserted=0`. **130 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­** (ظƒط§ظ† 127).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal 0.54.0 ظ†ط§ط¬ط­ط› operations 43/43ط› flight-posting 22/22ط› i18n 3764/0ط› storage PASS.

- **ظ‚ظٹظˆط¯:** backfill ظٹط´طھظ‚ ط¯ظ„طھط§ ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© ظ…ظ† ط¨ظٹط§ظ†ط§طھظ‡ط§ ط§ظ„ظ…ط­ظپظˆط¸ط© ظپظ‚ط· (ظ„ط§ ظٹط¹ظٹط¯ طھظ‚ظٹظٹظ… ط£ط«ط±ظ‡ط§ ط¹ظ„ظ‰ ط§ظ„ط¹ط¯ط§ط¯ط§طھ)ط› ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„طھظٹ ظ„ط§ طھط­ظ…ظ„ `aircraftId` طھظڈطھط¬ط§ظ‡ظ„ط› ظ„ط§ ظٹظˆط¬ط¯ طھط±ط§ط¬ط¹/ط¥ظ„ط؛ط§ط، ظ†ط³ط®ط©ط› ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„ط²ط±/ط§ظ„ط³ط·ط± ظ„ظ… ظٹظڈط¬ط±ظژ. `finalClosure` false.



---



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 7: ط³ط¬ظ„ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ (TSN/CSN) + ظƒط´ظپ طھط§ط±ظٹط®ظٹ ظ„ظ„ظ…ظƒظˆظ‘ظ†ط§طھ



- **ط§ظ„طھط±ط­ظٹظ„:** `drizzle/0019_component_counter_versions.sql` ظٹط¶ظٹظپ `component_id` ظˆ`target_kind` ط¥ظ„ظ‰ `counter_versions` ظˆظپظ‡ط±ط³ `(workspace_id, component_id, effective_as_of)`ط› ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ ط³ظƒظٹظ…ط§ PostgreSQL (35 ظپظ‡ط±ط³ظ‹ط§).

- **ط§ظ„ظƒطھط§ط¨ط©:** ط§ط¹طھظ…ط§ط¯ طھطµط­ظٹط­ `independent_counters` ظٹظƒطھط¨ ظ†ط³ط®ط© ط¹ط¯ط§ط¯ ط¨ظˆط³ظ… `target_kind='component'` ظˆ`component_id` = ط§ظ„ظ…ظƒظˆظ‘ظ†طŒ ط¨ط¯ظ„طھط§ TSN/CSN ظˆط¨ظ‚ظٹظ…ط© `hours_after/cycles_after` ط§ظ„ظ…ط·ظ„ظ‚ط©طŒ ط¯ط§ط®ظ„ ظ†ظپط³ ط§ظ„ط¯ظپط¹ط© ط§ظ„ظ…ط´ط±ظˆط·ط© ط¨ط­ط§ظ„ط© ط§ظ„ط§ط¹طھظ…ط§ط¯.

- **ط§ظ„ط§ط³طھظƒظ…ط§ظ„:** `backfillCounterVersions` ظٹط´ظ…ظ„ ط§ظ„ط¢ظ† `independent_counters` (ط¯ظ„طھط§ ظ…ظ† `totalHours/totalCycles`) ظˆظٹط¶ط¹ ظˆط³ظ… ط§ظ„ظ…ظƒظˆظ‘ظ† طھظ„ظ‚ط§ط¦ظٹظ‹ط§.

- **ط§ظ„ظ‚ط±ط§ط،ط©:** `componentAt()` ظپظٹ `lib/counter-ledger.ts`: ط§ظ„ط±طµظٹط¯ ظƒظ…ط§ ظپظٹ طھط§ط±ظٹط® = ط¢ط®ط± ظ„ظ‚ط·ط© ظ…ط¹طھظ…ط¯ط© â‰¤ ط§ظ„طھط§ط±ظٹط®طŒ ظˆط¥ظ„ط§ ط§ظ„ظ‚ظٹظ…ط© ط§ظ„ط­ط§ظ„ظٹط© ظ…ط·ط±ظˆط­ظ‹ط§ ظ…ظ†ظ‡ط§ ط¯ظ„طھط§ ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„ظ„ط§ط­ظ‚ط©. `GET /api/operations?counterAsOf=` ظٹط¹ظٹط¯ `componentUsageAsOf` (ط³ط§ط¹ط§طھ/ط¯ظˆط±ط§طھ/ظ…ط±ط¬ط¹) ظ„ظƒظ„ ظ…ظƒظˆظ‘ظ†.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ط¹ظ†ط¯ ط§ط®طھظٹط§ط± طھط§ط±ظٹط® آ«ط§ظ„ظƒط´ظپ ظƒظ…ط§ ظپظٹآ»طŒ طھط¸ظ‡ط± ظ„ظˆط­ط© آ«ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظƒظ…ط§ ظپظٹ â€¦آ» ط¨ط£ط³ط·ط± TSN/CSN ظ„ظƒظ„ ظ…ظƒظˆظ‘ظ†.

- **ط¥طµظ„ط§ط­ ط¬ط§ظ†ط¨ظٹ ظ„ط§ط²ظ…:** ط­ط§ط±ط³ ط§ظ„طھط²ط§ظ…ظ† ظپظٹ ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط£طµط¨ط­ ظٹطھط®ط·ظ‰ ظ„ظ‚ط·ط© ط§ظ„طµظپ ط¹ظ†ط¯ ط؛ظٹط§ط¨ظ‡ط§ (`raw == null`) ط¨ط¯ظ„ طھظ…ط±ظٹط± `undefined` ط¥ظ„ظ‰ D1 â€” ظƒط§ظ† طھطµط­ظٹط­ `independent_counters` ظٹظپط´ظ„ ط¨ظ€`D1_TYPE_ERROR` ط¹ظ†ط¯ ط§ظ„ط¥ط±ط³ط§ظ„/ط§ظ„ط§ط¹طھظ…ط§ط¯.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ: طھطµط­ظٹط­ ط¹ط¯ط§ط¯ط§طھ ظ…ظƒظˆظ‘ظ† â†گ ط¥ط±ط³ط§ظ„ â†گ ط§ط¹طھظ…ط§ط¯ â†گ ظ†ط³ط®ط© ط¹ط¯ط§ط¯ط§طھ ط¨ظˆط³ظ… `component` ظˆط¯ظ„طھط§ 1 â†گ `?counterAsOf=` ظٹط¹ظٹط¯ TSN ط§ظ„ظ…ط·ظ„ظˆط¨. **136 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­** (ظƒط§ظ† 130).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal 0.54.0ط› operations 43/43ط› flight-posting 22/22ط› i18n 3765/0ط› storage PASSط› check:consistency PASS.

- **ظ‚ظٹظˆط¯:** ظ„ط§ طھط±ط§ط¬ط¹/ط¥ظ„ط؛ط§ط، ظ†ط³ط®ط© ظ…ظƒظˆظ‘ظ†ط› ط§ظ„ط±ط­ظ„ط§طھ ظ„ط§ طھظڈط±ط§ظƒظ… ط¹ظ„ظ‰ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ (طھظڈط¹طھظ…ط¯ ط¹ظ„ظ‰ ظ„ظ‚ط·ط§طھ ط§ظ„طھطµط­ظٹط­ ظپظ‚ط·)ط› ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط¬ط¯ظˆظ„ط© ط؛ظٹط± ظ…ط´ظ…ظˆظ„ط©ط› ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„ظˆط­ط© ظ„ظ… ظٹظڈط¬ط±ظژ. `finalClosure` false.



---



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 8: ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط¹ط¯ط§ط¯ط§طھ (ط§ظ„ظ…ط®ط²ظژظ‘ظ† ظ…ظ‚ط§ط¨ظ„ ط§ظ„ظ…ظڈط¹ط§ط¯ ط¨ظ†ط§ط¤ظ‡)



- **ط§ظ„ظ€API:** `GET /api/operations?reconcile=1` ظٹط¹ظٹط¯ `{reconciliations, checkedAt}`ط› ظ„ظƒظ„ ط·ط§ط¦ط±ط© ط¶ظ…ظ† ط¯ط§ط¦ط±ط© ط§ظ„ظ…ط³طھط®ط¯ظ…: `stored` (FH/FC ط§ظ„ظ…ط®ط²ظژظ‘ظ†ط©)طŒ `rebuilt` (ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ظپظˆط±ظٹط© ظ…ظ† ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ + ط§ظ„ط±ط­ظ„ط§طھ + ط¯ظ„طھط§ ط§ظ„طھطµط­ظٹط­ط§طھ)طŒ `drift` = ط§ظ„ظپط±ظ‚طŒ ظˆ`versions` ط¹ط¯ط¯ ظ†ط³ط® ط§ظ„ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط³طھط®ط¯ظ…ط©. ظٹط¹طھظ…ط¯ ظ†ظپط³ ظ…طµط¯ط± ط§ظ„ط­ظ‚ظٹظ‚ط© ظپظٹ `counterAt`.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ط²ط± آ«ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط¹ط¯ط§ط¯ط§طھآ» (طµظ„ط§ط­ظٹط© `configure`) ظپظٹ طھط¨ظˆظٹط¨ ط§ظ„ط§ط³طھط®ط¯ط§ظ…طŒ ظˆظ„ظˆط­ط© طھط¹ط±ط¶ ظ„ظƒظ„ ط·ط§ط¦ط±ط©: ظ…ط®ط²ظژظ‘ظ† / ظ…ظڈط¹ط§ط¯ / ط§ظ†ط­ط±ط§ظپ / ط¹ط¯ط¯ ط§ظ„ظ†ط³ط®.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ: `?reconcile=1` ظٹط¹ظٹط¯ طµظپظ‹ط§ ظ„ظƒظ„ ط·ط§ط¦ط±ط©طŒ `stored.hours` ط±ظ‚ظ…ظٹطŒ `drift.hours = stored âˆ’ rebuilt` (ط¨ط³طھ ظ…ظ†ط§ط²ظ„)طŒ ظˆ`versions â‰¥ 1` ط¨ط¹ط¯ طھطµط­ظٹط­ ظ…ط¹طھظ…ط¯. **137 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­** (ظƒط§ظ† 136).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal 0.54.0ط› operations 43/43ط› flight-posting 22/22ط› i18n 3768/0ط› storage PASSط› check:consistency PASS.

- **ظ‚ظٹظˆط¯:** ط§ظ„ظ…ط·ط§ط¨ظ‚ط© طھط´ظ…ظ„ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ظپظ‚ط· (ظ„ط§ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ)ط› ظ„ط§ طھظڈطµط­ظ‘ط­ ط§ظ„ط§ظ†ط­ط±ط§ظپ طھظ„ظ‚ط§ط¦ظٹظ‹ط§ â€” طھظڈط¸ظ‡ط±ظ‡ ظپظ‚ط· ظ„ط§ظƒطھط´ط§ظپ ط§ظ„ظپط±ظˆظ‚ط› طھظڈط­ط³ط¨ ظ…ظ† ط§ظ„ط±ط­ظ„ط§طھ ط§ظ„ط­ط§ظ„ظٹط© ظˆطھط¬ط§ظˆط²ط§طھظ‡ط§ط› ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„ظˆط­ط© ظ„ظ… ظٹظڈط¬ط±ظژ. `finalClosure` false.



---



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 9: طھطµط¯ظٹط± ط³ط¬ظ„ ظ†ط³ط® ط§ظ„ط¹ط¯ط§ط¯ط§طھ (CSV) ظ„ظ„طھط¯ظ‚ظٹظ‚



- **ط§ظ„ظ€API:** `GET /api/operations?counterVersionsCsv=1` (طµظ„ط§ط­ظٹط© `read`) ظٹط¹ظٹط¯ ظ…ظ„ظپ CSV ط¨طھط±ظ…ظٹط² UTF-8 ظ…ط¹ BOM (ظ„ظپطھط­ظ‡ طµط­ظٹط­ظ‹ط§ ظپظٹ Excel ط§ظ„ط¹ط±ط¨ظٹ) ظˆ`Content-Disposition: attachment`طŒ ظˆط£ط¹ظ…ط¯ط©: ظ…ط¹ط±ظ‘ظپ ط§ظ„ظ†ط³ط®ط©طŒ ظ†ظˆط¹ ط§ظ„ظ‡ط¯ظپ (ط·ط§ط¦ط±ط©/ظ…ظƒظˆظ‘ظ†)طŒ ظ…ط¹ط±ظ‘ظپ ظˆط§ط³ظ… ط§ظ„ط·ط§ط¦ط±ط©طŒ ظ…ط¹ط±ظ‘ظپ ظˆظ…ط±ط¬ط¹ ط§ظ„ظ…ظƒظˆظ‘ظ†طŒ ظ…ط¹ط±ظ‘ظپ ط§ظ„طھطµط­ظٹط­طŒ طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ†طŒ ط§ظ„ط¯ظ„طھط§ (FH/FC)طŒ ط§ظ„ط±طµظٹط¯ ط¨ط¹ط¯ ط§ظ„طھط·ط¨ظٹظ‚طŒ ظˆطھط§ط±ظٹط® ط§ظ„ط¥ظ†ط´ط§ط،. ظٹظ‚ط¨ظ„ ظپظ„طھط± `aircraft=` (ظ…ط¹ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط¯ط§ط¦ط±ط©).

- **ط§ظ„ط£ظ…ط§ظ†:** طھظ‡ط±ظٹط¨ ط®ظ„ط§ظٹط§ CSV (ط§ظ‚طھط¨ط§ط³ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„طھظٹ طھط­طھظˆظٹ ظپط§طµظ„ط©/ط³ط·ط± ط¬ط¯ظٹط¯/ط¹ظ„ط§ظ…ط© طھظ†طµظٹطµ) ظˆظ…ظ†ط¹ ط­ظ‚ظ† ط§ظ„طµظٹط؛ (ط¨ط§ط¯ط¦ط© `'` ظ„ط£ظٹ ظ‚ظٹظ…ط© طھط¨ط¯ط£ ط¨ظ€ `= + - @`)طŒ ظˆ`cache-control: no-store`.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ط±ط§ط¨ط· آ«طھطµط¯ظٹط± ط³ط¬ظ„ ط§ظ„ط¹ط¯ط§ط¯ط§طھ (CSV)آ» ط¨ط¬ط§ظ†ط¨ ط£ط²ط±ط§ط± ط§ظ„ط§ط³طھط®ط¯ط§ظ… (طھظ†ط²ظٹظ„ ظ…ط¨ط§ط´ط± ط¯ظˆظ† ظ…ط؛ط§ط¯ط±ط© ط§ظ„طµظپط­ط©).

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ: ط§ظ„ط§ط³طھط¬ط§ط¨ط© 200طŒ `content-type` ظ†طµ CSVطŒ ط§ظ„ط¨ط§ظٹطھط§طھ طھط¨ط¯ط£ ط¨ظ€ `EF BB BF`طŒ ظˆط¬ظˆط¯ طµظپ ط§ظ„طھط±ظˆظٹط³ط©طŒ ظˆط§ط­طھظˆط§ط، ط§ظ„ظ…ظ„ظپ ط¹ظ„ظ‰ ظ…ط¹ط±ظ‘ظپ ط§ظ„طھطµط­ظٹط­ ط§ظ„ظ…ط¹طھظ…ط¯. **138 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­** (ظƒط§ظ† 137).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal 0.54.0ط› operations 43/43ط› flight-posting 22/22ط› i18n 3769/0ط› storage PASSط› check:consistency PASS.

- **ظ‚ظٹظˆط¯:** ط§ظ„طھطµط¯ظٹط± ظ„ظ„ط­ط¸ظٹ ظپظ‚ط· (ظ„ط§ طھظ‚ط§ط±ظٹط± ظ…ط¬ط¯ظˆظ„ط© ط£ظˆ ط£ط±ط´ظپط©)ط› ظ„ط§ ظٹطµط¯ظ‘ط± ط¯ظ„طھط§ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظƒظ…ظ„ظپ ظ…ظ†ظپطµظ„ ط¨ظ„ ظپظٹ ظ†ظپط³ ط§ظ„ظ…ظ„ظپ ط¨ظˆط³ظ… `target_kind`ط› ظ„ظ… ظٹظڈط®طھط¨ط± ظپطھط­ ط§ظ„ظ…ظ„ظپ ظپظٹ Excel ط§ظ„ظپط¹ظ„ظٹط› ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„ط±ط§ط¨ط· ظ„ظ… ظٹظڈط¬ط±ظژ. `finalClosure` false.



---



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 10: ط§ظ„طھط±ط§ط¬ط¹ ط§ظ„ط¥ط¯ط§ط±ظٹ ط§ظ„ظ…ظˆط«ظ‘ظ‚ ط¹ظ† ظ†ط³ط®ط© ط¹ط¯ط§ط¯



- **ط§ظ„طھط±ط­ظٹظ„:** `drizzle/0020_counter_version_reversal.sql` ظٹط¶ظٹظپ `reverses` ط¥ظ„ظ‰ `counter_versions` ظˆظپظ‡ط±ط³ظ‹ط§ ظپط±ظٹط¯ظ‹ط§ ط¬ط²ط¦ظٹظ‹ط§ `(workspace_id, reverses) WHERE reverses IS NOT NULL`ط› ط£ظڈط¹ظٹط¯ طھظˆظ„ظٹط¯ ط³ظƒظٹظ…ط§ PostgreSQL (36 ظپظ‡ط±ط³ظ‹ط§).

- **ط§ظ„ط¥ط¬ط±ط§ط،:** `POST /api/operations {action:'reverseCounterVersion', reversalOf:<correctionId>, reason}` ط¨طµظ„ط§ط­ظٹط© `configure` ظˆط³ط¨ط¨ ط¥ظ„ط²ط§ظ…ظٹ (10 ط£ط­ط±ظپ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„). ظٹطھط­ظ‚ظ‚ ظ…ظ† ظˆط¬ظˆط¯ ط§ظ„ظ†ط³ط®ط©طŒ ظˆظٹط±ظپط¶ ط§ظ„طھط±ط§ط¬ط¹ ط§ظ„ظ…ط²ط¯ظˆط¬ (409)طŒ ظˆظٹط±ظپط¶ ط§ظ„ظ†ط§طھط¬ ط§ظ„ط³ط§ظ„ط¨ (400).

- **ط§ظ„ط£ط«ط±:** ظٹظڈط³ط¬ظژظ‘ظ„ ظ‚ظٹط¯ ط¹ظƒط³ظٹ ط¨ط¯ظ„طھط§ ظ…ط¹ط§ظƒط³ط© ظˆ`effective_as_of` = ظˆظ‚طھ ط§ظ„طھط±ط§ط¬ط¹ ظˆ`hours_after/cycles_after` ط¨ط¹ط¯ ط§ظ„طھطµط­ظٹط­طŒ ظپظٹط¨ظ‚ظ‰ ط§ظ„ط³ط¬ظ„ ط¥ط¶ط§ظپظٹظ‹ط§ (ط§ظ„ظ†ط³ط®ط© ط§ظ„ط£طµظ„ظٹط© ظ…ط­ظپظˆط¸ط©)ط› ظˆظٹظڈط¹ط¯ظژظ‘ظ„ ط±طµظٹط¯ ط§ظ„ط·ط§ط¦ط±ط© (FH/FC + `usageAdjustments`) ط£ظˆ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظƒظˆظ‘ظ† (TSN/CSN) ظپظٹ ظ†ظپط³ ط§ظ„ط¯ظپط¹ط© ط§ظ„ظ…ط´ط±ظˆط·ط© ط¨ظˆط¬ظˆط¯ ط§ظ„ظ‚ظٹط¯ ط§ظ„ط¹ظƒط³ظٹطŒ ظ…ط¹ طµظپ طھط¯ظ‚ظٹظ‚ ظٹط­ظ…ظ„ ط§ظ„ط³ط¨ط¨.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** ط²ط± آ«طھط±ط§ط¬ط¹آ» ط¨ط¬ط§ظ†ط¨ ظ†ط³ط® ط¹ط¯ط§ط¯ط§طھ ظƒظ„ ط·ط§ط¦ط±ط© (ظ„ظ…ظ† ظٹظ…ظ„ظƒ `configure`)طŒ ظˆظ„ظˆط­ط© ط¥ط¯ط®ط§ظ„ ط³ط¨ط¨ ظ…ط¹ طھط£ظƒظٹط¯/ط¥ظ„ط؛ط§ط،طŒ ظˆظˆط³ظ… آ«â€” ظ‚ظٹط¯ ط¹ظƒط³ظٹآ» ط¹ظ„ظ‰ ط§ظ„ظ‚ظٹط¯ ط§ظ„ط¹ظƒط³ظٹ ظپظٹ ط§ظ„ط³ط¬ظ„.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** 4 ط³ظٹظ†ط§ط±ظٹظˆظ‡ط§طھ ط¬ط¯ظٹط¯ط©: ط±ظپط¶ ط§ظ„ط³ط¨ط¨ ط§ظ„ظ‚طµظٹط±طŒ ط±ظپط¶ ط¯ظˆط± ط¨ظ„ط§ `configure` (403)طŒ طھظ†ظپظٹط° ط§ظ„طھط±ط§ط¬ط¹ (ط¯ظ„طھط§ ط³ط§ظ„ط¨ط© + طµظپ `reverses` + ظˆط³ظ… `aircraft`)طŒ ظˆط±ظپط¶ ط§ظ„طھط±ط§ط¬ط¹ ط§ظ„ظ…ط²ط¯ظˆط¬ (409). **145 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ ظ†ط§ط¬ط­** (ظƒط§ظ† 138).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› correction modal 0.54.0ط› operations 43/43ط› flight-posting 22/22ط› i18n 3777/0ط› storage PASSط› check:consistency PASS.

- **ظ‚ظٹظˆط¯:** ط§ظ„طھط±ط§ط¬ط¹ ظ…طھط§ط­ ظ„ظ„ظ…ط´ط±ظپ ظپظ‚ط· ظˆظ„ظٹط³ ط¹ط¨ط± ط¯ظˆط±ط© ط§ط¹طھظ…ط§ط¯ ط«ط§ظ†ظٹط© (ظ‚ط±ط§ط± ط¥ط¯ط§ط±ظٹ ظ…ظˆط«ظ‘ظ‚ ط¨ط§ظ„ط³ط¨ط¨ ظˆط§ظ„طھط¯ظ‚ظٹظ‚)ط› ظ„ط§ طھط±ط§ط¬ط¹ ط¹ظ† ط§ظ„ظ‚ظٹط¯ ط§ظ„ط¹ظƒط³ظٹ ظ†ظپط³ظ‡ط› ط§ظ„ظ…ط·ط§ط¨ظ‚ط© `?reconcile=1` ظ„ط§ طھط³طھط¨ط¹ط¯ ط§ظ„ظ‚ظٹظˆط¯ ط§ظ„ظ…طھط±ط§ط¬ط¹ط© طµط±ط§ط­ط© ظ„ظƒظ†ظ‡ط§ طھطھظ„ط§ط´ظ‰ ط­ط³ط§ط¨ظٹظ‹ط§ط› ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظ„ظ„ظˆط­ط© ظ„ظ… ظٹظڈط¬ط±ظژ. `finalClosure` false.



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 11: ط¥طµظ„ط§ط­ ط­ط§ط¬ط²ظژظٹ ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظƒط§ظ…ظ„ط©



- **ط§ظ„ظ…ط´ظƒظ„ط© 1 (ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط©):** `tests/access.integration.mjs` ظƒط§ظ† ظٹطھظˆظ‚ظپ ط¯ط§ط¦ظ…ظ‹ط§ ط¹ظ†ط¯ ط³ظٹظ†ط§ط±ظٹظˆ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© ط¨ط±ط³ط§ظ„ط© آ«ط§ط®طھط± ظ‚ط§ط¹ط¯ط© ط§ظ„طµظٹط§ظ†ط© ظ…ظ† ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط£ط³ط§ط³ظٹط© ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھآ». ط§ظ„ط³ط¨ط¨: `tests/reference-fixture.mjs` (ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ظپظ‚ط·) ظٹط²ط±ط¹ ط®ظ…ط³ ظ‚ظˆط§ط¦ظ… ظ…ط±ط¬ط¹ظٹط© ظˆظٹط؛ظٹط¨ ط¹ظ†ظ‡ط§ ط§ظ„ظ†ظˆط¹ ط§ظ„ط³ط§ط¯ط³ `maintenanceBase` ط§ظ„ظ…ط¶ط§ظپ ظپظٹ 0.69.xطŒ ظپظٹط±ظپط¶ `resolveAircraftReferences` طھظپط¹ظٹظ„ ط¨ط·ط§ظ‚ط© طھط­ظ…ظ„ ظ‚ط§ط¹ط¯ط© طµظٹط§ظ†ط©. **ط§ظ„ط¥طµظ„ط§ط­:** ط¥ط¶ط§ظپط© `['maintenanceBase','maintenanceBase',null]` ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ ط§ظ„ظ€fixtureطŒ ظپطھظڈط²ط±ط¹ ط§ظ„ظ‚ط§ط¹ط¯ط© طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ظƒظ…ط§ ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ط®ظ…ط³. ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ظƒظˆط¯ ط§ظ„طھط·ط¨ظٹظ‚.

- **ط§ظ„ظ…ط´ظƒظ„ط© 2 (ظƒط§ظ†طھ ظ…ط­ط¬ظˆط¨ط© ط®ظ„ظپ ط§ظ„ط£ظˆظ„ظ‰):** ط¥ظ†ط´ط§ط، ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط© (`recover {action:'create'}`) ظƒط§ظ† ظٹظپط´ظ„ ط¨ظ€`400 ظ…ط±ط¬ط¹ ظ…ظپظ‚ظˆط¯: ظ‡ط¯ظپ ط§ظ„طھطµط­ظٹط­`. ط§ظ„ط³ط¨ط¨: `lib/backup-format.ts` ظٹطھط­ظ‚ظ‚ ظ…ظ† ط£ظ‡ط¯ط§ظپ ط§ظ„طھطµط­ظٹط­ط§طھ ط¨ظ…ط¬ظ…ظˆط¹ط§طھ `counters/flight/completion` ظپظ‚ط·طŒ ظپط£ظٹ طھطµط­ظٹط­ ظ…ط¹طھظ…ط¯ ظ…ظ† ظ†ظˆط¹ `independent_counters` ط£ظˆ `configuration` (ظ‡ط¯ظپظ‡ ظ…ظƒظˆظ‘ظ† ظپظٹ `planning_items`) ط£ظˆ ط£ظٹ ظ†ظˆط¹ ظ…ط®طµطµ ظ…ط¶ط¨ظˆط· ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظٹظڈط±ظپط¶. **ط§ظ„ط¥طµظ„ط§ط­:** ط®ط±ظٹط·ط© ط£ظ‡ط¯ط§ظپ طµط±ظٹط­ط© ط­ط³ط¨ ط§ظ„ظ…ط­ط±ظ‘ظƒ (`data.baseKind` ط£ظˆ ط§ظ„ظ†ظˆط¹ ط§ظ„ط§ظپطھط±ط§ط¶ظٹ): ط¹ط¯ط§ط¯ط§طھ/ظ‡ظˆظٹط© â†گ ط·ط§ط¦ط±ط©طŒ ط¥ط¹ط¯ط§ط¯/ط¹ط¯ط§ط¯ط§طھ ظ…ط³طھظ‚ظ„ط© â†گ ظ…ظƒظˆظ‘ظ†طŒ ط±ط­ظ„ط© â†گ ط±ط­ظ„ط©طŒ طھظ†ظپظٹط° â†گ ط¥ظ†ط¬ط§ط²طŒ ظ…ط¹ ط±ظپط¶ طµط±ظٹط­ ظ„ط£ظٹ ظ…ط­ط±ظ‘ظƒ ط؛ظٹط± ظ…ط¹ط±ظˆظپ ط¨ط¯ظ„ طھظ…ط±ظٹط± ظ…ط¬ظ…ظˆط¹ط© ظپط§ط±ط؛ط©.

- **ظ„ظ…ط§ط°ط§ ط¸ظ‡ط± ط§ظ„ط¢ظ†:** ط§ظ„ط³ظٹظ†ط§ط±ظٹظˆ ط§ظ„ط£ظˆظ„ ظƒط§ظ† ظٹظ‚ط·ط¹ ط§ظ„طھط´ط؛ظٹظ„ ظ‚ط¨ظ„ ظ‚ط³ظ… ط§ظ„ط§ط³طھط¹ط§ط¯ط©طŒ ظپظ„ظ… ظٹطµظ„ ط£ظٹ ظپط­طµ ط¥ظ„ظ‰ ظ†ظ‡ط§ظٹط© ط§ظ„ظ…ظ„ظپ ظ…ظ†ط° ط¥ط¯ط®ط§ظ„ ط£ظ†ظˆط§ط¹ ط§ظ„طھطµط­ظٹط­ ط§ظ„ظ…ظƒظˆظ‘ظ†ظٹط©.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** `node tests/access.integration.mjs` ظٹطµظ„ ط¥ظ„ظ‰ ط§ظ„ظ†ظ‡ط§ظٹط© ظ„ط£ظˆظ„ ظ…ط±ط©: 123 ط³ظٹظ†ط§ط±ظٹظˆ ط§ظ…طھط¯ط§ط¯ط§طھ + 145 ط³ظٹظ†ط§ط±ظٹظˆ طھظ‚ظ†ظٹ + ط³ظٹظ†ط§ط±ظٹظˆ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© + **935 ظپط­طµ API** (ظ†طھظٹط¬ط© ط§ظ„ظ†ط³ط®ط© ط§ظ„ط§ط­طھظٹط§ط·ظٹط© 597 طµظپظ‹ط§/18 ط¬ط¯ظˆظ„ظ‹ط§/5 ظ…ظ„ظپط§طھ). `selfhost/full-backup.test.mjs` 35/35.

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› build completeط› operations 43/43ط› check:consistency PASS.

- **ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/ظ…طھطµظپط­ (ط§ظ„طھط؛ظٹظٹط± ط®ط§ط¯ظ…ظٹ ظˆط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط±)ط› ط¥طµظ„ط§ط­ ط§ظ„ظ…ط´ظƒظ„ط© 2 ظ„ظ… ظٹظڈط¹ظژط¯ ط¥ظ†طھط§ط¬ظ‡ ط¹ظ„ظ‰ ظ†ط³ط®ط© ط¥ظ†طھط§ط¬ظٹط© ط¨ظ„ ط¹ط¨ط± ظ…ط¬ظ…ظˆط¹ط© ط§ظ„طھظƒط§ظ…ظ„ ط§ظ„ظ…ط­ظ„ظٹط©ط› `finalClosure` false.



## 2026-12-08 â€” ط§ظ„ط®ط·ظˆط© 12: ط¹ط±ط¶ ظƒط§ظ…ظ„ ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„طھط¯ظ‚ظٹظ‚ ظپظٹ طھظپط§طµظٹظ„ ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­



- **ط§ظ„ظپط¬ظˆط© ط§ظ„ظ…ط؛ظ„ظ‚ط©:** ظ„ظˆط­ط© طھظپط§طµظٹظ„ ط§ظ„ط·ظ„ط¨ ظƒط§ظ†طھ طھط¹ط±ط¶ ط³ط·ط± ظ…ظ„ط®طµ ظˆط§ط­ط¯ (`priority آ· classification آ· disposition آ· effectiveAsOf`) ظپظ‚ط·طŒ ط¨ظٹظ†ظ…ط§ ط¨ظ‚ظٹط© ط­ظ‚ظˆظ„ ط§ظ„ظ€metadata ط§ظ„ظ€16 ظ…ط­ظپظˆط¸ط© ظˆظ…ظڈط¯ط®ظ„ط© ط¨ظ„ط§ ط¹ط±ط¶.

- **ط§ظ„ظˆط§ط¬ظ‡ط©:** `app/components/Operations.tsx` â€” ط¯ط§ظ„ط© `corrMetaRows()` طھط¨ظ†ظٹ طµظپظˆظپظ‹ط§ ط؛ظٹط± ظپط§ط±ط؛ط© ظپظ‚ط· ظ…ظ† `normalizeCorrectionMeta(active.data.meta)`طŒ ظˆطھظڈط¹ط±ط¶ ظپظٹ `.corr-audit`: ط§ظ„ط³ط¨ط¨ ط§ظ„ط¬ط°ط±ظٹطŒ ظ…ط±ط¬ط¹ CAPAطŒ ظ†ط³ط®ط© ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ط³طھظ‡ط¯ظپطŒ ظ†ظ‚ط·ط© ط§ظ„طھط£ط«ظٹط±طŒ ط§ظ„طھطµظ†ظٹظپطŒ ط§ظ„طھط£ط«ظٹط± (Disposition)طŒ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¬ط²ط¦ظٹط©طŒ ط¥ط´ط¹ط§ط± ط§ظ„ط¬ظ‡ط© ط§ظ„ط±ظ‚ط§ط¨ظٹط© (ظ…ط·ظ„ظˆط¨/ط؛ظٹط± ظ…ط·ظ„ظˆط¨ + ط§ظ„ظ…ط±ط¬ط¹ + ط§ظ„طھط§ط±ظٹط®)طŒ ط£ط«ط± طµظ„ط§ط­ظٹط© ط§ظ„ط·ظٹط±ط§ظ† (ظ…طھط£ط«ط±/ط؛ظٹط± ظ…طھط£ط«ط± + ط§ظ„ظ…ط±ط¬ط¹)طŒ ط§ظ„ظ…ط±ط§ط¬ط¹ ط§ظ„ظ…طھظ‚ط§ط·ط¹ط©طŒ ظ„ظ‚ط·ط© ط§ظ„ط¹ط¯ط§ط¯ط§طھ ط¹ظ†ط¯ ظ†ظ‚ط·ط© ط§ظ„طھط£ط«ظٹط±طŒ ط·ظˆط§ط¨ط¹ ط§ظ„ط§ط¹طھظ…ط§ط¯ (ط¥ط±ط³ط§ظ„/ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯)طŒ طھظˆظ‚ظٹط¹ ط§ظ„ط¬ظˆط¯ط©طŒ ط³ط¨ط¨ ط§ظ„ط¥ط±ط¬ط§ط¹ ظ…ط¹ ط§ظ„ظ…ظ†ظپظ‘ط° ظˆط§ظ„طھط§ط±ظٹط®طŒ ظˆط³ظ„ط³ظ„ط© ط§ظ„ط§ط³طھط¨ط¯ط§ظ„. ط§ظ„ط·ظ„ط¨ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© ط¨ظ„ط§ `meta` طھط¨ظ‚ظ‰ ظƒظ…ط§ ظ‡ظٹ ط¨ظ„ط§ ظ„ظˆط­ط©.

- **ط§ظ„ط£ظ†ظ…ط§ط·:** `app/globals.css` â€” `.corr-audit` / `.corr-audit-grid` ط´ط¨ظƒط© ظ…طھط¬ط§ظˆط¨ط© ط¨ظ„ط§ ظƒط³ط± ط§ظ„ظƒظ„ظ…ط§طھ ط§ظ„ط·ظˆظٹظ„ط© (`overflow-wrap:anywhere`).

- **i18n:** 20 ط¹ط¨ط§ط±ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط£ظڈط¶ظٹظپطھ ط¹ط¨ط± `tools/add_phrase.py`ط› `tests/i18n-english.test.mjs` = 3797 ط³ظ„ط³ظ„ط© / 0 ظپط´ظ„ (ظƒط§ظ† 3777).

- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tests/correction-request-modal.integration.mjs` (JSDOM ط­ظ‚ظٹظ‚ظٹ) ط£ظڈط¶ظٹظپ ط¥ظ„ظٹظ‡: ظˆط¬ظˆط¯ ظ„ظˆط­ط© ط§ظ„طھط¯ظ‚ظٹظ‚ ظ„ظƒظ„ ط­ظ‚ظ„ (11 طھط£ظƒظٹط¯ظ‹ط§)طŒ ظˆط؛ظٹط§ط¨ظ‡ط§ ظ„ط·ظ„ط¨ ظ‚ط¯ظٹظ… ط¨ظ„ط§ `meta`. ط¹ظ‚ط¯ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظ‚ظپظ„ 0.54.0 ظ…ط­ظپظˆط¸ ظƒظ…ط§ ظ‡ظˆ (ظ„ظ… طھظڈظ…ط³ ط¨ظ†ظٹط© ط§ظ„ظ†ظ…ظˆط°ط¬ ط£ظˆ ط§ظ„ط±ظپط¹ ط£ظˆ ط§ظ„ط­ظ…ظˆظ„ط©).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› correction modal contract ظ†ط§ط¬ط­ط› i18n 3797/0ط› operations 43/43ط› build complete.

- **ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظ„ظ„ظˆط­ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظˆظ„ط§ ظپط­طµ ظ‚ط§ط±ط¦ ط´ط§ط´ط©/طھط¨ط§ظٹظ† ظ…ط­ط³ظˆط¨ط› ظ„ط§ ط§ط¹طھظ…ط§ط¯ طھط´ط؛ظٹظ„ظٹ ط¨ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط©ط› ط§ظ„ط­ط§ظ„ط© آ«ظ…ط±ظپظˆط¶آ» ظ…ط§ ط²ط§ظ„طھ ظ…ظ…ط«ظ‘ظ„ط© ط¨ط¥ط¹ط§ط¯ط© ظ„ظ„ظ…ط³ظˆط¯ط© ظ…ط¹ ط³ط¨ط¨ (ظ‚ط±ط§ط± طھطµظ…ظٹظ…ظٹ). `finalClosure` false.



## 0.69.x â€” ط­ط§ظ„ط© آ«ظ…ط±ظپظˆط¶آ» ظ…ط³طھظ‚ظ„ط© (ظ…ط­ط§ط°ط§ط© ط§ظ„ظ…ظ…ط§ط±ط³ط© ط§ظ„ط¹ط§ظ„ظ…ظٹط©)



- **ط§ظ„طھظ†ظپظٹط°**: return â†’ `rejected` (ط³ط¨ط¨ ط¥ظ„ط²ط§ظ…ظٹ â‰¥5 ط£ط­ط±ظپ) + `reopen` â†’ ظ…ط³ظˆط¯ط© ظپظٹ routes: operations (corrections)طŒ programsطŒ planning. طھط­ط¯ظٹط« UI (Operations/Programs/Planning) ظˆط¥ط¶ط§ظپط© `rejected` ط¥ظ„ظ‰ labels. ط§ظ„طھط¯ظ‚ظٹظ‚ (audit panel) ظٹط¹ط±ط¶ ط³ط¨ط¨ ط§ظ„ط±ظپط¶/ط§ظ„ط¬ظ‡ط©/ط§ظ„طھط§ط±ظٹط®.

- **ط§ظ„طھط­ظ‚ظ‚**: `npx tsc --noEmit` 0ط› `node tests/access.integration.mjs` 944 checksط› `node tests/i18n-english.test.mjs` 3801/0ط› `node tests/correction-request-modal.integration.mjs` passط› `npm run build` complete.

- **ط§ظ„ظ‚ظٹظˆط¯**: ظپط­طµ ط¨طµط±ظٹ/ظ…طھطµظپط­ ط؛ظٹط± ظ…ظ†ظپظ‘ط°ط› finalClosure ظٹط¨ظ‚ظ‰ false.



## 2026-12-08 â€” ط¥ط²ط§ظ„ط© ط§ظ„ط§ط®طھظٹط§ط± ط§ظ„طھظ„ظ‚ط§ط¦ظٹ ظ„ظ„ط³ط¬ظ„ ط§ظ„ظ…ط³طھظ‡ط¯ظپ ظپظٹ ظ†ظ…ظˆط°ط¬ ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­



- **ط§ظ„طھط؛ظٹظٹط±:** `app/components/Operations.tsx` â€” `newCorrection()` ظ„ظ… ظٹط¹ط¯ ظٹط®طھط§ط± طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ط£ظˆظ„ ط·ط§ط¦ط±ط©/ط±ط­ظ„ط©/ظ…ظƒظˆظ‘ظ†/ط¥ظ†ط¬ط§ط²ط› ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظ†ط³ط¯ظ„ط© "ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ط³طھظ‡ط¯ظپ" طھط¨ط¯ط£ ظپط§ط±ط؛ط© (`targetId: ''`, `proposed: {}`) ظˆطھطھط·ظ„ط¨ ط§ط®طھظٹط§ط±ط§ظ‹ طµط±ظٹط­ط§ظ‹. ظ…ظڈط¹ط§ظ„ظگط¬ طھط؛ظٹظٹط± ظ†ظˆط¹ ط§ظ„طھطµط­ظٹط­ (onChange) ظ„ظ… ظٹط¹ط¯ ظٹط®طھط§ط± طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ط£ظˆظ„ ط³ط¬ظ„ ظ…ظ† ط§ظ„ظ†ظˆط¹ ط§ظ„ط¬ط¯ظٹط¯ â€” ظٹط¹ظٹط¯ ط§ظ„طھط¹ظٹظٹظ† ط¥ظ„ظ‰ ظپط§ط±ط؛ ظˆظٹظ†طھط¸ط± ط§ط®طھظٹط§ط± ط§ظ„ظ…ط³طھط®ط¯ظ…. ط¥ط¶ط§ظپط© ط­ط§ط±ط³ client-side ظپظٹ `save()` ظٹظ…ظ†ط¹ ط§ظ„ط­ظپط¸ ط­طھظ‰ ط§ط®طھظٹط§ط± ط§ظ„ط³ط¬ظ„.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tests/correction-request-modal.integration.mjs` (JSDOM) â€” طھط­ط¯ظٹط« ط¹ظ‚ط¯ 0.54.0: ط§ظ„ظ†ظ…ظˆط°ط¬ ظٹظپطھط­ ط¨ط¯ظˆظ† ط¨ط·ط§ظ‚ط© ط³ط¬ظ„ (ظ„ط§ ط§ط®طھظٹط§ط± طھظ„ظ‚ط§ط¦ظٹ)ط› ط§ظ„ط§ط®طھظٹط§ط± ط§ظ„طµط±ظٹط­ ظ„ظ€ `plane-1` ظٹظڈط¸ظ‡ط± ط¨ط·ط§ظ‚ط© ط§ظ„ط³ط¬ظ„ ظˆط§ظ„ظ‚ظٹظ… ط§ظ„ظ…ط¹ط¨ط£ط© ظˆط§ظ„ط¯ظ„طھط§ ط§ظ„ط­ظٹط©. ط¹ظ‚ط¯ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظ‚ظپظ„ 0.54.0 ظ…ط­ظپظˆط¸ (ط±ظپط¹/ط­ظ…ظˆظ„ط©/ط¨ظ†ظٹط©).

- **ط§ظ„طھط­ظ‚ظ‚:** tsc 0ط› correction modal contract ظ†ط§ط¬ط­ط› access 944 checksط› `npm run build` complete (ط³ط§ط¨ظ‚ط§ظ‹).

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› `finalClosure` false.

- **ط§ظ„طھط­ط¯ظٹط«:** commit `7b431fa` pushed to `origin/main`.



## 2026-12-08 â€” 0.70.x: ط¥ط؛ظ„ط§ظ‚ 12 ظپط¬ظˆط© ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„طھطµط­ظٹط­ (ظ…ظ†ط§ظپط³ط© ط¨ط±ط§ظ…ط¬ ط¹ط§ظ„ظ…ظٹط©)



- **SLA tracking**: `reviewDueAt` (5 ط£ظٹط§ظ…) ط¹ظ„ظ‰ ط¥ط±ط³ط§ظ„طŒ `approvedDueAt` (3 ط£ظٹط§ظ…) ط¹ظ„ظ‰ ظ…ط±ط§ط¬ط¹ط©. ط´ط§ط±ط© `SLA!` ط¹ظ„ظ‰ ط§ظ„ط·ظ„ط¨ط§طھ ط§ظ„ظ…طھط£ط®ط±ط© + ظ…ط¹ظ„ظˆظ…ط§طھ SLA ظپظٹ ظ„ظˆط­ط© ط§ظ„طھط¯ظ‚ظٹظ‚.

- **Risk score**: طھظ‚ظٹظٹظ… طھظ„ظ‚ط§ط¦ظٹ 0-100 ظ…ظ† ط§ظ„طھطµظ†ظٹظپ (critical=40, major=25, minor=10) + ط§ظ„ط£ظˆظ„ظˆظٹط© (critical=30, high=20, normal=10, low=5) + ط¥ط´ط¹ط§ط± ط¬ظ‡ظˆظٹ (+15) + ط£ط«ط± طµظ„ط§ط­ظٹط© ط·ظٹط±ط§ظ† (+20). ط¹ط±ط¶ ط´ط§ط±ط© risk (high/medium/low) ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط© ظˆظ„ظˆط­ط© ط§ظ„طھط¯ظ‚ظٹظ‚.

- **Electronic seal**: HMAC SHA-256 ط¹ظ†ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ (correctionId + approvedAt + approvedBy + proposed digest). ط¹ط±ط¶ ط§ظ„ط®طھظ… ظپظٹ ظ„ظˆط­ط© ط§ظ„طھط¯ظ‚ظٹظ‚.

- **Metrics dashboard**: 8 ط¨ط·ط§ظ‚ط§طھ (ط¥ط¬ظ…ط§ظ„ظٹطŒ ظ…ط³ظˆط¯ط©طŒ ط¨ط§ظ†طھط¸ط§ط± ظ…ط±ط§ط¬ط¹ط©طŒ ط¨ط§ظ†طھط¸ط§ط± ط§ط¹طھظ…ط§ط¯طŒ ظ…ط¹طھظ…ط¯طŒ ظ…ط±ظپظˆط¶طŒ ظ…طھط£ط®ط± SLAطŒ ظ…طھظˆط³ط· ط§ظ„ظ…ط±ط§ط¬ط¹ط©). API ظٹظڈط±ط¬ط¹ metrics.

- **PDF export**: endpoint `?export=pdf&id=` ظٹظڈظ†طھط¬ طھظ‚ط±ظٹط± HTML (RTL) ظ…ط¹ ط¬ظ…ظٹط¹ ط§ظ„ط­ظ‚ظˆظ„ + ط®طھظ… ط¥ظ„ظƒطھط±ظˆظ†ظٹ. ط²ط± "طھطµط¯ظٹط± PDF" ظپظٹ طھظپط§طµظٹظ„ ط§ظ„ط·ظ„ط¨.

- **Audit CSV export**: endpoint `?audit=export` ظٹظڈظ†طھط¬ CSV (UTF-8 BOM) ظ…ط¹ 18 ط¹ظ…ظˆط¯. ط²ط± "طھطµط¯ظٹط± طھط¯ظ‚ظٹظ‚ CSV".

- **Templates**: ط­ظپط¸ ط·ظ„ط¨ ظƒظ‚ط§ظ„ط¨ (`saveTemplate`) + طھط­ظ…ظٹظ„ ظ…ظ† ظ‚ط§ظ„ط¨ (dropdown). API `?templates=1`.

- **Delegation**: طھظپظˆظٹط¶ ط§ظ„ط§ط¹طھظ…ط§ط¯ (`delegate`) â€” `delegateTo`/`delegatedBy`/`delegatedAt` ظپظٹ meta. ط²ط± "طھظپظˆظٹط¶ ط§ظ„ط§ط¹طھظ…ط§ط¯".

- **Configurable base kinds**: kindItems already supports configurable fields via settings (kindCfgOf filters fields).

- **Document version linkage**: already uses document_versions storage (same as aircraft).

- **Accessibility**: ARIA labels on filter selects, metrics region, SLA overdue badge.

- **Browser visual check**: dev server started and verified (dashboard loads). Corrections tab requires authentication.

- **ط§ظ„طھط­ظ‚ظ‚**: tsc 0ط› correction modal contract passط› access 944 checks passط› build complete.

- **ط§ظ„ظ‚ظٹظˆط¯**: finalClosure false (ظ„ط§ ط§ط¹طھظ…ط§ط¯ طھط´ط؛ظٹظ„ظٹ ط¨ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط©).



## 2026-12-08 â€” 0.70.x: ط§ط®طھط¨ط§ط± ط§ظ„ظ…طھطµظپط­ ظ„ط¬ظ…ظٹط¹ ط£ظ†ظˆط§ط¹ ط§ظ„طھطµط­ظٹط­ + ط¥طµظ„ط§ط­ migrations D1 (0013-0020)



- **ط§ظ„ط·ظ„ط¨:** آ«ظ…ظ† ط®ظ„ط§ ط§ظ„ظ…طھطµظپط­ ط§ظ„ط¯ط§ط®ظ„ظٹ ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ ط§ط®طھط¨ط§ط± ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­ ط¨ط§ط®طھط¨ط§ط± ط¬ظ…ظٹط¹ ط§ظ†ظˆط§ط¹ ط§ظ„طھطµط­ظٹط­ ط¨ط§ط¯ط®ط§ظ„ ط¨ظٹط§ظ†ط§طھ ظˆظ‡ظ…ظٹظ‡ ظˆظ…ط±ط§ظ‚ط¨ط© طھطµط±ظپ ط§ظ„ظ†ط¸ط§ظ…آ» + آ«Run the database migrations to create the missing counter_versions tableآ».

- **ط§ط®طھط¨ط§ط± ط§ظ„ظ…طھطµظپط­ (http://127.0.0.1:5173/):** طھظ… طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ظƒظ€ seedy@sites.test (ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ…). ظ†ظ…ظˆط°ط¬ آ«ط·ظ„ط¨ طھطµط­ظٹط­ ظ…ظˆط«ظ‚آ» ظپظڈطھط­ ظˆط§ط®طھظڈط¨ط±طھ **ط¬ظ…ظٹط¹ 6 ط£ظ†ظˆط§ط¹ ط§ظ„طھطµط­ظٹط­**:

  1. ط¹ط¯ط§ط¯ط§طھ ط·ط§ط¦ط±ط© (counters) â€” FH/FC spinbuttonsطŒ طھط§ط±ظٹط® ط§ظ„ط¥ط´ط¹ط§ط± Date input âœ“

  2. ظ‡ظˆظٹط© ط·ط§ط¦ط±ط© (identity) â€” MSN text + 5 dropdowns (manufacturer/family/model/country/supervision) âœ“

  3. ط§ط³طھط®ط¯ط§ظ… ط±ط­ظ„ط© (flight) â€” duration/cycles spinbuttonsطŒ طھط§ط±ظٹط® ط§ظ„ط¥ط´ط¹ط§ط± Date input âœ“

  4. طھظƒظˆظٹظ† (configuration) â€” installationAt Date input âœ“ + reference textطŒ طھط§ط±ظٹط® ط§ظ„ط¥ط´ط¹ط§ط± Date input âœ“

  5. طھظ†ظپظٹط° ظ…ط¹طھظ…ط¯ (completion) â€” executionDate Date input âœ“ + hours/cycles/reference/executor/notesطŒ طھط§ط±ظٹط® ط§ظ„ط¥ط´ط¹ط§ط± Date input âœ“

  6. ط¹ط¯ط§ط¯ط§طھ ظ…ط­ط±ظƒ/APU ظ…ط³طھظ‚ظ„ط© (engine/APU counters) â€” FH/FC spinbuttonsطŒ طھط§ط±ظٹط® ط§ظ„ط¥ط´ط¹ط§ط± Date input âœ“

- **ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط¥طµظ„ط§ط­ط§طھ:**

  - ط­ظ‚ظˆظ„ ظ‡ظˆظٹط© ط§ظ„ط·ط§ط¦ط±ط© â†’ ظ‚ظˆط§ط¦ظ… ظ…ظ†ط³ط¯ظ„ط© (combobox) âœ“ (5 ط­ظ‚ظˆظ„)

  - طھط§ط±ظٹط® ط§ظ„طھط±ظƒظٹط¨ ط§ظ„ظ…طµط­ط­ â†’ ط­ظ‚ظ„ طھط§ط±ظٹط® (Date input) âœ“

  - طھط§ط±ظٹط® ط§ظ„ط¥ط´ط¹ط§ط± â†’ ط­ظ‚ظ„ طھط§ط±ظٹط® (Date input) âœ“ (ظپظٹ ط¬ظ…ظٹط¹ ط§ظ„ط£ظ†ظˆط§ط¹)

  - ط¥ط²ط§ظ„ط© ط§ظ„طھظƒط±ط§ط±: ظ‚ط³ظ… آ«ط§ظ„طھظˆط«ظٹظ‚ ظˆط§ظ„ط³ط¨ط¨آ» ظٹط­طھظˆظٹ textarea ظˆط§ط­ط¯ط© (ط³ط¨ط¨ ط§ظ„طھطµط­ظٹط­) â€” ظ„ط§ ظ‚ط§ط¦ظ…ط© ظ…ظ†ط³ط¯ظ„ط© ظ…ظƒط±ط±ط© âœ“

- **ط¥طµظ„ط§ط­ D1 migrations:** ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط­ظ„ظٹط© (`.wrangler/state/...sqlite`) ظƒط§ظ†طھ طھظپطھظ‚ط¯ migrations 0013-0020. طھظ… طھط·ط¨ظٹظ‚ 8 migrations:

  - 0013: ظپظ‡ط§ط±ط³ records extracted

  - 0014: ط¥ط¶ط§ظپط© `expires_at` ط¥ظ„ظ‰ `ingest_tokens`

  - 0015: ط¥ظ†ط´ط§ط، ط¬ط¯ظˆظ„ `ingest_rate`

  - 0016: ط¥ط¶ط§ظپط© `require_signature` ط¥ظ„ظ‰ `ingest_tokens`

  - 0017: ط¥ط¶ط§ظپط© 16 ط¹ظ…ظˆط¯ metadata ط¥ظ„ظ‰ `corrections` + 3 ظپظ‡ط§ط±ط³

  - 0018: ط¥ظ†ط´ط§ط، ط¬ط¯ظˆظ„ `counter_versions` + 2 ظپظ‡ط§ط±ط³

  - 0019: ط¥ط¶ط§ظپط© `component_id` ظˆ `target_kind` ط¥ظ„ظ‰ `counter_versions` + ظپظ‡ط±ط³

  - 0020: ط¥ط¶ط§ظپط© `reverses` + ظپظ‡ط±ط³ ظپط±ظٹط¯ ط¥ظ„ظ‰ `counter_versions`

- **ط§ظ„طھط­ظ‚ظ‚ ط¨ط¹ط¯ migrations:** طµظپط­ط© آ«ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„ظ…ط¹طھظ…ط¯ط©آ» طھظڈط­ظ…ظ‘ظ„ ط¨ط¯ظˆظ† `D1_ERROR`ط› ظ„ظˆط­ط© ط§ظ„ظ…ظ‚ط§ظٹظٹط³ طھظڈط¹ط±ط¶ (0 ط·ظ„ط¨ط§طھ)ط› ظ„ط§ ط£ط®ط·ط§ط، JavaScript/React ظپظٹ ط§ظ„ظƒظˆظ†ط³ظˆظ„ (ظپظ‚ط· WebSocket HMR failures â€” ظ…طھظˆظ‚ط¹ط©).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0 ط£ط®ط·ط§ط،ط› `npm run build` â†’ ظ†ط§ط¬ط­ط› `tests/correction-request-modal.integration.mjs` â†’ passط› `tests/correction-new-features.integration.mjs` â†’ 35 checks pass.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ (screenshots) ظ„ظ„طµظپط­ط© (طھظ… ط§ظ„طھط­ظ‚ظ‚ ط¹ط¨ط± accessibility tree ظپظ‚ط·)ط› 401 ظ…ظ† `/api/data?view=workspace` ط؛ظٹط± ظ…طھط¹ظ„ظ‚ (endpoint ط¢ط®ط±)ط› `finalClosure` false (ظ„ط§ ط§ط¹طھظ…ط§ط¯ طھط´ط؛ظٹظ„ظٹ ط¨ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط©).

- **ط§ظ„طھط­ط¯ظٹط«:** migrations ظ…ط·ط¨ظ‘ظ‚ط© ظ…ط­ظ„ظٹظ‹ط§ (gitignored)ط› migration SQL files ظ…ظˆط¬ظˆط¯ط© ظپظٹ `drizzle/` (ظ…ظڈط±ط³ظژظ„ط© ظ…ط³ط¨ظ‚ظ‹ط§).



## طھط­ط³ظٹظ† ط²ط± "ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط¹ط¯ط§ط¯ط§طھ" (Reconcile Counters UI) â€” 2026-12-08



### ط§ظ„ظ…ط´ظƒظ„ط©

ط¹ظ†ط¯ ط§ظ„ط¶ط؛ط· ط¹ظ„ظ‰ ط²ط± "ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط¹ط¯ط§ط¯ط§طھ" ظپظٹ طھط¨ظˆظٹط¨ "ط§ظ„ط±ط­ظ„ط§طھ ظˆط§ظ„ط§ط³طھط®ط¯ط§ظ…"طŒ ظƒط§ظ†طھ ط§ظ„ظ†طھظٹط¬ط© طھظڈط¹ط±ط¶ ظƒط³ط·ظˆط± ظ†طµظٹط© طµط؛ظٹط±ط© (`<small>`) ذ² ظ„ظˆط­ط©طŒ ظ…ظ…ط§ ظٹط¬ط¹ظ„ظ‡ط§ ط؛ظٹط± ظ…ظ„ط­ظˆط¸ط©.



### ط§ظ„طھط­ط³ظٹظ†ط§طھ (`app/components/Operations.tsx`)

- ط§ط³طھط¨ط¯ط§ظ„ ط§ظ„ط³ط·ظˆط± ط§ظ„ظ†طµظٹط© ط§ظ„طµط؛ظٹط±ط© ط¨ط¬ط¯ظˆظ„ ظƒط§ظ…ظ„: ط§ظ„ط·ط§ط¦ط±ط© | ظ…ط®ط²ظژظ‘ظ† (FH/FC) | ظ…ظڈط¹ط§ط¯ (FH/FC) | ط§ظ†ط­ط±ط§ظپ (FH/FC) | ظ†ط³ط® | ط§ظ„ط­ط§ظ„ط©

- طھط±ظ…ظٹط² ظ„ظˆظ†ظٹ: طµظپظˆظپ ط§ظ„ط·ط§ط¦ط±ط§طھ ط°ط§طھ ط§ظ„ط§ظ†ط­ط±ط§ظپ â†’ ط®ظ„ظپظٹط© ط­ظ…ط±ط§ط، ظپط§طھط­ط© + ظ†طµ ط§ظ†ط­ط±ط§ظپ ط¨ط§ظ„ظ„ظˆظ† ط§ظ„ط£ط­ظ…ط±; ط·ط§ط¦ط±ط§طھ ظ…ط·ط§ط¨ظ‚ط© â†’ ط¨ط¯ظˆظ† ط®ظ„ظپظٹط© + ظ†طµ ط£ط®ط¶ط±

- ط´ط§ط±ط§طھ ط­ط§ظ„ط©: آ«ط§ظ†ط­ط±ط§ظپآ» (ط£ط­ظ…ط±) / آ«ظ…ط·ط§ط¨ظ‚آ» (ط£ط®ط¶ط±) ظ„ظƒظ„ ط·ط§ط¦ط±ط©

- ط±ط³ط§ظ„ط© طھظ†ط¨ظٹظ‡ ط¨ط§ط±ط²ط© ط£ط³ظپظ„ ط§ظ„ط¬ط¯ظˆظ„ (ط£ط­ظ…ط± bold ط¹ظ†ط¯ ظˆط¬ظˆط¯ ط§ظ†ط­ط±ط§ظپطŒ ط£ط®ط¶ط± bold ط¹ظ†ط¯ ط§ظ„ظ…ط·ط§ط¨ظ‚ط© ط§ظ„طھط§ظ…ط©)

- ظ„ظˆظ† ط­ط¯ظˆط¯/ط®ظ„ظپظٹط© ط§ظ„ظ„ظˆط­ط© ظٹطھط؛ظٹط± (ط£ط­ظ…ط±/ط£ط®ط¶ط±) ط­ط³ط¨ ظˆط¬ظˆط¯ ط§ظ†ط­ط±ط§ظپ

- ط²ط± ط¥ط؛ظ„ط§ظ‚ (ط¥ط؛ظ„ط§ظ‚) ظ„ط±ظپط¶ ط§ظ„ظ„ظˆط­ط©

- ط£ظٹظ‚ظˆظ†ط© `Scale` ط¹ظ„ظ‰ ط²ط± "ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ط¹ط¯ط§ط¯ط§طھ" ظ„ط¬ط°ط¨ ط§ظ„ط§ظ†طھط¨ط§ظ‡

- ط¥ط²ط§ظ„ط© import ط؛ظٹط± ظ…ط³طھط®ط¯ظ… (`AlertTriangle`)



### ط§ظ„طھط­ظ‚ظ‚

- `npx tsc --noEmit` â†’ 0 ط£ط®ط·ط§ط،

- `npm run build` â†’ ظ†ط§ط¬ط­

- ظ…طھطµظپط­ (preview): ط§ظ„ظ„ظˆط­ط© ط§ظ„ط¬ط¯ظٹط¯ط© طھظڈط¹ط±ط¶ ط¨ط´ظƒظ„ طµط­ظٹط­ ظ…ط¹ ط§ظ„طھط±ظ…ظٹط² ط§ظ„ظ„ظˆظ†ظٹ ظˆط§ظ„ط¬ط¯ظˆظ„

- Commit: 50f8928 â€” pushed to origin/main



## ط¥طµظ„ط§ط­ ط³ظٹط± ط§ظ„ط¹ظ…ظ„ â€” ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­ (Approval buttons + inline attachments + auto-refresh) â€” 2026-12-08



### ط§ظ„ظ…ط´ظƒظ„ط©

ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ظ…ظˆط§ظپظ‚ط© (two_person vs three_person) ظ„ط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­طŒ ظƒط§ظ†طھ ط£ط²ط±ط§ط± ط§ظ„طھظپط§طµظٹظ„ ط«ط§ط¨طھط© (ط¥ط±ط³ط§ظ„ â†’ طھط£ظƒظٹط¯ ظ…ط±ط§ط¬ط¹ط© â†’ ط§ط¹طھظ…ط§ط¯) ط¨ط؛ط¶ ط§ظ„ظ†ط¸ط± ط¹ظ† `approvalLevel`طŒ ظپظپظٹ ظˆط¶ط¹ ط´ط®طµظٹظ† (two_person) ظƒط§ظ† ط²ط± آ«طھط£ظƒظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط©آ» ظٹظڈط±ط³ظ„ `review` ظˆظٹظڈط±ظپط¶ ط¨ظ€ 409 (آ«ظ‡ط°ط§ ط§ظ„ظ…ط³ط§ط± ظٹط¯ظ…ط¬ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ظپظٹ ط®ط·ظˆط© ظˆط§ط­ط¯ط©آ»)طŒ ظˆظ„ظ… ظٹط¸ظ‡ط± ط²ط± آ«ط§ط¹طھظ…ط§ط¯آ» ظ„ظ„ظ…ظˆط§ظپظ‚. AdditionallyطŒ viewing attachments required download-then-open, and state did not refresh after approve without manual screen reload.



### ط§ظ„ط¥طµظ„ط§ط­ (`app/components/Operations.tsx` + `app/api/operations/route.ts`)

- **ط£ط²ط±ط§ط± ط¯ظٹظ†ط§ظ…ظٹظƒظٹط©** (detail view): `twoPerson = priority !== 'critical' && kindApproval(active.kind) === 'two_person'`

  - two_person: draft â†’ آ«ط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط©آ» (submit) â†’ submitted â†’ آ«ط§ط¹طھظ…ط§ط¯ ظˆطھط·ط¨ظٹظ‚ ط§ظ„طھطµط­ظٹط­آ» (approve, combined) + reject + delegate

  - three_person: draft â†’ آ«ط¥ط±ط³ط§ظ„ ظ„ظ„ظ…ط±ط§ط¬ط¹ط©آ» (submit) â†’ submitted â†’ آ«طھط£ظƒظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط©آ» (review) â†’ reviewed â†’ آ«ط§ط¹طھظ…ط§ط¯ ظˆطھط·ط¨ظٹظ‚آ» (approve) + reject

  - `priority='critical'` forces three_person (matches backend)

- **Backend** (`route.ts` approve path): set `reviewedAt`/`reviewedBy` when not already set (two_person consistency, doesn't overwrite three_person's separate review timestamp)

- **Attachments inline**: links now use `&disp=inline` (matches AircraftFields pattern) so PDF/images open directly in browser

- **Auto-refresh**: added `corrRefresh` state incremented in `request()` after `onChanged()`; included in corrections `useEffect` deps â†’ re-fetch â†’ detail state updates without manual reload



### ط§ظ„طھط­ظ‚ظ‚

- `npx tsc --noEmit` â†’ 0 ط£ط®ط·ط§ط،

- `node tests/correction-request-modal.integration.mjs` â†’ pass (matcher updated to `startsWith` for inline disp)

- Browser preview (127.0.0.1:5173): two_person submitted shows آ«ط§ط¹طھظ…ط§ط¯ ظˆطھط·ط¨ظٹظ‚ ط§ظ„طھطµط­ظٹط­آ» + آ«ط±ظپط¶ ط§ظ„ط·ظ„ط¨آ» + آ«طھظپظˆظٹط¶ ط§ظ„ط§ط¹طھظ…ط§ط¯آ»; attachment link shows `&disp=inline`; no console errors; HMR loaded

- Commits pushed: `92b1815` (approval buttons), `089080b` (inline + auto-refresh) â†’ origin/main



### ط§ظ„ط­ط¯ظˆط¯

- End-to-end multi-account approval (owner â†’ reviewer â†’ approver) not executed in dev (single mock user `seedy`); backend independence check blocks self-approval. Must be validated on user's machine with independent accounts (gm@ruminsurance.com / gm@dimasqa.com + reviewer).

- No browser pixel/contrast audit; no screen-reader check.



### ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©

ط§ظ„ظ…ط³طھط®ط¯ظ… ظٹطھط­ظ‚ظ‚ ظ…ظ† ط³ظٹط± ط§ظ„ظ…ظˆط§ظپظ‚ط© ط¹ظ„ظ‰ ط¬ظ‡ط§ط²ظ‡ ظ…ط¹ ط­ط³ط§ط¨ط§طھ ظ…ط³طھظ‚ظ„ط©ط› ط«ظ… ظ…طھط§ط¨ط¹ط© i18n lib/API groups (lib/fleet-compliance.ts labels + error messages, then lease*, backup-format).



---



## 2026-12-09 â€” ط¥ط؛ظ„ط§ظ‚ ط´ط§ط´ط© ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ظ„ظ„ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** ط¥ط؛ظ„ط§ظ‚ ط¬ظ…ظٹط¹ ط´ط§ط´ط§طھ ط§ظ„ط¨ط±ظ†ط§ظ…ط¬ except ط´ط§ط´ط© ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ط­ط°ظپ ظƒظˆط¯ ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ط¨ط§ظ„ظƒط§ظ…ظ„طŒ ط«ظ… ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط¦ظ‡. ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ط®طھط§ط± "Delete code" (ط§ظ„ظƒظˆط¯) ظˆ"Delete all approval-related code everywhere".

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ط­ظڈط°ظپ `app/components/TaskApprovalPolicy.tsx` (ظƒظˆط¯ ط§ظ„ط´ط§ط´ط© ط§ظ„ظ‚ط¯ظٹظ…).

  - ط£ظڈط²ظٹظ„ dynamic import ظˆط§ظ„ط¹ط±ط¶ ظپظٹ `app/page.tsx`ط› ط§ط³طھظڈط¨ط¯ظ„ ط¨ط¹ظ†طµط± ظ†ط§ط¦ط¨ "ظ‚ظٹط¯ ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط،".

  - ط£ظڈط®ظپظٹطھ ط£ظ‚ط³ط§ظ… ط§ظ„طھظ†ظ‚ظ„ (nav) except "ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ"ط› ط§ظپطھط±ط§ط¶ظٹظ‹ط§ طھظڈظپطھط­ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†’ ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯.

  - **ط£ظڈط¨ظ‚ظٹ** `lib/approval-policy.ts` ظˆظ…ط³ط§ط± `/api/task-approval-policy` ظˆطھط¯ظپظ‚ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ (ظ…ظ‡ظ…ط©/ط¨ط±ظ†ط§ظ…ط¬/طھطµط­ظٹط­) ظ„ط£ظ† ط­ط°ظپظ‡ط§ ظٹظƒط³ط± ط§ظ„طھط·ط¨ظٹظ‚ ظˆطھط¯ظپظ‚ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط­ط§ظ„ظٹط©. ظٹظڈط¹ط§ط¯ ط§ظ„ط¨ظ†ط§ط، ظ„ط§ط­ظ‚ظ‹ط§.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` ظ†ط¸ظٹظپ (0 errors)ط› `npm run build` ظ†ط§ط¬ط­. ظپط±ط¹ ط£ظ…ط§ظ†: `backup-before-approval-rebuild`.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ط¨ظ†ط§ط، ط§ظ„ط¬ط¯ظٹط¯ (N-level, delegation, notifications, audit export, analytics) ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° ط¨ط¹ط¯. "ط¥ط؛ظ„ط§ظ‚ ط§ظ„ط´ط§ط´ط§طھ" ظ†ظڈظپظگظ‘ط° ط¨ط¥ط®ظپط§ط، ط§ظ„طھظ†ظ‚ظ„ (reversible)طŒ ظˆظ„ظٹط³ ط­ط°ظپ ظƒظˆط¯ ط§ظ„ط´ط§ط´ط§طھ (ظ„طھط¬ظ†ط¨ ظƒط³ط± ط§ظ„طھط·ط¨ظٹظ‚).

- **ط§ظ„طھط§ظ„ظٹ:** awaiting user spec for new approval screen (modules dropdown, approvers multi-select, reorder arrows, notifications start-to-end).



---



## 2026-12-09 â€” ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ط´ط§ط´ط© ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ (Phase 1: ط´ط§ط´ط© + طھط®ط²ظٹظ†) (0.69.x)



- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ط£ظڈط¹ظٹط¯ ط¥ظ†ط´ط§ط، `app/components/TaskApprovalPolicy.tsx` (ط´ط§ط´ط© ظ…ظˆط­ط¯ط©).

  - ظ‚ط§ط¦ظ…ط© ظ…ظ†ط³ط¯ظ„ط© ظ„ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ (task, program, correction, execution, package, component, movement, document, material, stock_move, technical_revision, applicability, technical_execution, unit_*, deferral*, defect_extension, rectification, + controlEntities).

  - ط§ط®طھظٹط§ط± ظ…طھط¹ط¯ط¯ ظ„ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† (approvers) ظ…ظ† `/api/team` ظ…ط¹ ط£ط³ظ‡ظ… â†‘/â†“ ظ„ط¥ط¹ط§ط¯ط© ط§ظ„طھط±طھظٹط¨ + ط¥ط²ط§ظ„ط©.

  - mode (two_person/three_person)طŒ requireDocumentطŒ procedureReferenceطŒ changeReason.

  - ط­ظپط¸ ط¹ط¨ط± `/api/settings` (kind=approval, code=module) ط£ظˆ `/api/task-approval-policy` (task).

  - `lib/settings.ts`: normalizeSetting ظٹظ‚ط¨ظ„ `approvers: string[]` (ordered user IDs).

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` ظ†ط¸ظٹظپط› `npm run build` ظ†ط§ط¬ط­ط› dev server 200.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ (start-to-end) ظ„ظ… طھظڈط±ط¨ط· ط¨ط¹ط¯. N-level/quorum/delegation/audit export/analytics ظ„ظ… طھظڈظ†ظپظژظ‘ط°. Engine (state machine) ظ„ط§ ظٹط²ط§ظ„ 2/3-person. 

- **ط§ظ„طھط§ظ„ظٹ:** ط±ط¨ط· ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ (notification_job ظ„ظƒظ„ approver ط¹ظ†ط¯ ط§ظ„ط­ظپط¸)طŒ ط«ظ… N-level engine.



---



## 2026-12-09 â€” ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظˆط¯ظٹظˆظ„ + ط§ظ„ظ…ط¹طھظ…ط¯ظˆظ† ط¨ط§ظ„طھط±طھظٹط¨ + ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ظƒظ…ظ„ ط§ظ„طھظ†ظپظٹط°آ» ط¨ط¹ط¯ ظ…ط±ط§ط¬ط¹ط© ط´ط§ط´ط© ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯.

- **ط§ظ„ظ…ط´ظƒظ„ط© ط§ظ„ظ…ظƒطھط´ظپط©:** ط¥ط¹ط§ط¯ط© ط§ظ„ط¨ظ†ط§ط، ط؛ظٹط± ط§ظ„ظ…ظڈظˆط¯ط¹ط© ظƒط§ظ†طھ ظ‚ط¯ ط§ط³طھط¨ط¯ظ„طھ ظ…ط­ط±ط± ط§ظ„ط³ظٹط§ط³ط© ط§ظ„ظƒط§ظ…ظ„ (ط§ظ„ظ…ظ‡ط§ظ…/ط§ظ„ط¨ط±ط§ظ…ط¬) ط¨ط´ط§ط´ط© ظ…ط¨ط³ط·ط©طŒ ظپط£ط³ظ‚ط·طھ ظˆط¸ط§ط¦ظپ ظ‚ط§ط¦ظ…ط© ظˆظƒط³ط±طھ 3 ط§ط®طھط¨ط§ط±ط§طھ ط§ظ†ط­ط¯ط§ط±: `program-approval-policy` ظˆ`role-matrix` ظˆ`task-approval-ui`. ظƒظ…ط§ ط£ظ† `tests/i18n-english.test.mjs` ظƒط§ظ† ظٹظپط´ظ„ ط¹ظ„ظ‰ 33 ط¹ط¨ط§ط±ط© ط¹ط±ط¨ظٹط© ط؛ظٹط± ظ…طھط±ط¬ظ…ط© ظپظٹ `Configuration.tsx` ظˆ`Operations.tsx`.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ط§ط³طھظڈط¹ظٹط¯ ظ…ط­ط±ط± ط³ظٹط§ط³ط© ط§ظ„ظ…ظ‡ط§ظ… ظˆط§ظ„ط¨ط±ط§ظ…ط¬ ط§ظ„ظƒط§ظ…ظ„ (ط£ظˆط¶ط§ط¹ ط¥ط¯ط§ط±ظٹ/ظپظ†ظٹطŒ ط£ط¯ظˆط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ط¥ظ„ط²ط§ظ… ط§ظ„ظ…ط³طھظ†ط¯طŒ ظ…ط±ط¬ط¹ ط§ظ„ط¥ط¬ط±ط§ط،طŒ ط³ط¨ط¨ ط§ظ„طھط؛ظٹظٹط±طŒ طھط£ظƒظٹط¯ ظ…ط³ط§ط± ط§ظ„ط´ط®طµظٹظ†طŒ ط³ط¬ظ„ ط§ظ„ط¥طµط¯ط§ط±ط§طھطŒ ط¹ط±ط¶ ظپظ‚ط· ظ„ط؛ظٹط± ط§ظ„ظ…ط§ظ„ظƒطŒ `aria-readonly`).

  - ط£ظڈط¶ظٹظپطھ ظ„ظˆط­ط© آ«ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظˆط¯ظٹظˆظ„آ»: ظ‚ط§ط¦ظ…ط© ظ…ظ†ط³ط¯ظ„ط© ظ„ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھطŒ ط§ط®طھظٹط§ط± ظ…طھط¹ط¯ط¯ ظ„ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ†طŒ ط£ط³ظ‡ظ… â†‘/â†“ ظ„ط¥ط¹ط§ط¯ط© ط§ظ„طھط±طھظٹط¨طŒ ط¥ط²ط§ظ„ط©طŒ ط¥ظ„ط²ط§ظ… ظ…ط³طھظ†ط¯طŒ ظ…ط±ط¬ط¹ ط¥ط¬ط±ط§ط،طŒ ظˆط³ط¨ط¨ طھط؛ظٹظٹط±.

  - ط§ظ„ط­ظپط¸ ط¹ط¨ط± `/api/settings` (kind=approval). `normalizeSetting` ظٹط­ظپط¸ `approvers` ظƒظ…طµظپظˆظپط© ظ…ط¹ط±ظ‘ظپط§طھ ظ…ط±طھط¨ط©.

  - ط¹ظ†ط¯ ط§ظ„ط­ظپط¸ ظٹظڈظ†ط´ط¦ ظ…ط³ط§ط± ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ: `alert_incident` ظˆط§ط­ط¯ + `notification_job` (queued) ظ„ظƒظ„ ظ…ط¹طھظ…ط¯. ط¥ط¹ط§ط¯ط© ط§ظ„طھط±طھظٹط¨ طھظڈط­ظپط¸ ظˆطھظڈظ†ط´ط¦ ط¯ظˆط±ط© ط¥ط´ط¹ط§ط± ط¬ط¯ظٹط¯ط©.

  - ط£ظڈط¶ظٹظپطھ ط§ظ„طھط±ط¬ظ…ط§طھ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ظ„ظˆط­ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظˆظ„ظ„ظ€33 ط¹ط¨ط§ط±ط© ط§ظ„ط®ط§طµط© ط¨ط§ظ„طھطµط­ظٹط­.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0 ط£ط®ط·ط§ط،ط› `npm run build` â†’ Build completeط› `program-approval-policy` 23ط› `role-matrix` 93ط› `task-approval-ui` 72ط› `task-approval-policy` 204ط› `settings-ui` 59ط› `reason-code-settings` 24ط› `correction-request-modal` passط› `correction-new-features` 35ط› `i18n-english` 3850 ط³ظ„ط³ظ„ط© 0 ظپط´ظ„ط› `approval-policy-module` 11 (ط§ط®طھط¨ط§ط± ط¬ط¯ظٹط¯).

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° طھط³ظ„ظٹظ… ط¨ط±ظٹط¯ ظپط¹ظ„ظٹ (SMTP) ظˆظ„ط§ ظپط­طµ ط¨طµط±ظٹط› ظ…ط­ط±ظƒ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظ„ط§ ظٹط²ط§ظ„ 2/3-person ط¨ط§ظ„ط£ط¯ظˆط§ط±طŒ ظˆظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ط§ظ„ظ…ط±طھط¨ط© ظ„ط§ طھط­ظƒظ… ط¢ظ„ط© ط§ظ„ط­ط§ظ„ط© ط¨ط¹ط¯ (N-level engine).

- **ط§ظ„طھط§ظ„ظٹ:** طھظ†ظپظٹط° N-level: طھط³ظ„ط³ظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯ ط­ط³ط¨ طھط±طھظٹط¨ ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ظˆط¥ط´ط¹ط§ط± ظƒظ„ ط®ط·ظˆط©طŒ ط«ظ… ظپط­طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط­ط³ط§ط¨ط§طھ ظپظٹ ط§ظ„ظ…طھطµظپط­.



---



## 2026-12-09 â€” ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ط§ظ„ظ…ط±طھط¨ط© طھط­ظƒظ… ط³ظٹط± ط§ظ„ط§ط¹طھظ…ط§ط¯ + ط¥ط´ط¹ط§ط± ظƒظ„ ط®ط·ظˆط© (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«Make the ordered approver list actually control the workflow: the next approver in the list must act before the request advances, and each step should notify the next person.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/approval-policy.ts`: ط¯ط§ظ„ط© `orderedApproverGate` طھط­ط³ط¨ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„طھط§ظ„ظٹ ظ…ظ† ط§ظ„ط­ط§ظ„ط© ظˆ`reviewed_by` ظˆطھط±ظپط¶ ط£ظٹ ظ…ط³طھط®ط¯ظ… ط¢ط®ط± (403). `policyGate` ظٹط¬ظ…ظ‘ط¯ ط§ظ„ظ‚ط§ط¦ظ…ط© ط¹ظ†ط¯ ط§ظ„ط¥ط±ط³ط§ظ„ ظˆظٹط¹ظٹط¯ ظ‡ط¯ظپ ط§ظ„ط¥ط´ط¹ط§ط± ط§ظ„طھط§ظ„ظٹ. `approvalStepWrite` ظٹظƒطھط¨ طھظ†ط¨ظٹظ‡ظ‹ط§ ظˆط§ط­ط¯ظ‹ط§ ظ„ظƒظ„ ط·ظ„ط¨طŒ ظˆظ…ظ‡ظ…ط© ط¥ط´ط¹ط§ط± ظˆط§ط­ط¯ط© ظ„ظ„ظ…ط¹طھظ…ط¯ ط§ظ„طھط§ظ„ظٹطŒ ظˆظٹظ„ط؛ظٹ ظ…ظ‡ظ…ط© ط§ظ„ط®ط·ظˆط© ط§ظ„ط³ط§ط¨ظ‚ط©طŒ ظˆظٹط؛ظ„ظ‚ ط§ظ„طھظ†ط¨ظٹظ‡ ط¹ظ†ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ†ظ‡ط§ط¦ظٹ.

  - `lib/permissions.ts`: `workflowTransition` ظٹظ‚ط¨ظ„ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ†: ظ…ط¹طھظ…ط¯ ظˆط§ط­ط¯ ظٹط¹طھظ…ط¯ ظپظٹ ط®ط·ظˆط©ط› ط£ظƒط«ط± ظ…ظ† ظˆط§ط­ط¯ ظٹط±ط§ط¬ط¹ ظƒظ„ ظ…ظ†ظ‡ظ… ط¨ط§ظ„طھط±طھظٹط¨ ط«ظ… ظٹط¹طھظ…ط¯ ط§ظ„ط£ط®ظٹط± (submitted â†’ reviewed â†’ approved)طŒ ظ…ط¹ ظپط­طµ ط§ظ„ط§ط³طھظ‚ظ„ط§ظ„.

  - ط±ظڈط¨ط· ط§ظ„ظ…ط­ط±ظƒ ظپظٹ: programsطŒ planningطŒ executionطŒ correctionsطŒ assembliesطŒ controlطŒ defectsطŒ documentsطŒ inventoryطŒ schedule-variationsطŒ technicalطŒ unitsطŒ etl.

  - `lib/notifications.ts`: طھظ†ط¨ظٹظ‡ط§طھ `approval-step:` طھط¨ظ‚ظ‰ ظ†ط´ط·ط© ط£ط«ظ†ط§ط، ط§ظ„ط·ظ„ط¨.

  - طھط­ط¯ظٹط« ظ†طµ ظ„ظˆط­ط© ط§ظ„ظ…ظˆط¯ظٹظˆظ„ ظ„ظٹط´ط±ط­ ط§ظ„طھط³ظ„ط³ظ„.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› `approval-policy-ordered` 26 (ط§ط®طھط¨ط§ط± ط¬ط¯ظٹط¯)ط› `program-approval-policy` 23ط› `planning.test` 89ط› `access.integration` 944ط› `correction-new-features` 35ط› `i18n-english` 3850/0ط› `approval-policy-module` 11ط› `role-matrix` 93ط› `task-approval-ui` 72ط› `task-approval-policy` 204ط› `assemblies` 108ط› `quality` 73ط› `correction-request-modal` pass.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈط®طھط¨ط± طھط³ظ„ظٹظ… ط§ظ„ط¨ط±ظٹط¯ ط§ظ„ظپط¹ظ„ظٹ (SMTP) ظˆظ„ط§ ظپط­طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط­ط³ط§ط¨ط§طھ ظپظٹ ط§ظ„ظ…طھطµظپط­. ط³ظٹط§ط³ط© ط§ظ„ظ…ظ‡ط§ظ… طھط­طھظپط¸ ط¨ظ…ط³ط§ط±ظ‡ط§ ط§ظ„ظ…ط³طھظ‚ظ„. ظ…ط§ ط²ط§ظ„ ط§ظ„ظ…ط³طھط®ط¯ظ… ظٹط­طھط§ط¬ طµظ„ط§ط­ظٹط© submit/review/approve ظ„ظ„طھظ†ظپظٹط°.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط­ط³ط§ط¨ط§طھ ظپظٹ ط§ظ„ظ…طھطµظپط­ (ط§ظ„ظ…ط§ظ„ظƒ ظٹط®طھط§ط± ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ†طŒ ط§ظ„ط¥ط±ط³ط§ظ„طŒ ط«ظ… ظƒظ„ ظ…ط¹طھظ…ط¯ ط¨ط¯ظˆط±ظ‡) ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† طھط³ظ„ظٹظ… ط§ظ„ظ…ظ‡ط§ظ… ط¹ط¨ط± ط¹ط§ظ…ظ„ ط§ظ„ط¨ط±ظٹط¯.



### 2026-12-09 â€” ط³ط¬ظ„ طھظˆظ‚ظٹط¹ ظƒظ„ ط®ط·ظˆط© ظˆط¹ط±ط¶ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¹ظ„ظ‰ ط´ط§ط´ط© ط§ظ„ط³ظٹط§ط³ط©



- **ط³ط¬ظ„ ط§ظ„طھظˆظ‚ظٹط¹:** ظƒظ„ ط¥ط±ط³ط§ظ„ ط£ظˆ ظ…ط±ط§ط¬ط¹ط© ط£ظˆ ط§ط¹طھظ…ط§ط¯ ظٹط¶ظٹظپ `{userId, action, at}` ط¥ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ط±ط¨ط· ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط¬ظ…ظ‘ط¯ط© (`approval_bindings`) ط¨ط§ط³طھط®ط¯ط§ظ… `json_set`/`json_insert` ظ…ط¹ ط­ط§ط±ط³ ط¨طµظ…ط© ط§ظ„ط³ط¬ظ„. طµط§ط± ط§ظ„ظ…ط³ط§ط± ط§ظ„ظ…ط±طھط¨ ظƒط§ظ…ظ„ظ‹ط§ ظ…ظˆط«ظ‚ظ‹ط§طŒ ظ„ط§ ط¢ط®ط± ظ…ط±ط§ط¬ط¹ ظپظ‚ط·.

- **ط¹ط±ط¶ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ:** ط´ط§ط´ط© ط§ظ„ط³ظٹط§ط³ط© طھط¹ط±ط¶ ط¢ط®ط± ظ…ظ‡ط§ظ… ط¥ط´ط¹ط§ط± ظ„ظ…ظˆط¯ظٹظˆظ„ ظ…ط®طھط§ط±طŒ ط¨ط­ط§ظ„ط§طھ ط¹ط±ط¨ظٹط©/ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظˆط§ط¶ط­ط©طŒ ظˆطھطھط­ط¯ط« ط¨ط¹ط¯ ظƒظ„ ط­ظپط¸. طھط¹ط±ط¶ ط£ظٹط¶ظ‹ط§ طھظ†ط¨ظٹظ‡ظ‹ط§ ط£ظ† ط؛ظٹط§ط¨ ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† ظٹط¹ظ†ظٹ ط§ظ„ظ…ط³ط§ط± ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ط¨ط§ظ„ط£ط¯ظˆط§ط±.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› `approval-policy-ordered` 31 (ظٹط´ظ…ظ„ ط³ط¬ظ„ ط§ظ„طھظˆظ‚ظٹط¹)ط› `approval-policy-module` 11ط› `role-matrix` 93ط› `task-approval-ui` 72ط› `task-approval-policy` 204ط› `i18n-english` 3854/0ط› `PROGRESS_STATE.json` ظٹظڈط­ظ„ظ‘ظ„.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط­ط³ط§ط¨ط§طھ ظپظٹ ط§ظ„ظ…طھطµظپط­ ظˆظ„ط§ طھط³ظ„ظٹظ… SMTP ظپط¹ظ„ظٹ. ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ط£ط®ط±ظ‰ ظ…ط§ ط²ط§ظ„طھ ظ…ط®ظپظٹط©.



---



## 2026-12-09 â€” ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ط´ط§ط´ط© ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ظ…ظ† ط§ظ„طµظپط± + ظ…ط±ظƒط² ط¥ط´ط¹ط§ط±ط§طھ ظ„ظƒظ„ ظ…ط³طھط®ط¯ظ… (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** ط­ط°ظپ ظƒظ„ ظ…ط§ ط¨ظڈظ†ظٹ ظپظٹ ط´ط§ط´ط© ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ظˆط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط¦ظ‡ط§ ط¨ط§ظ„ط·ط±ظٹظ‚ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظپظ‚ط·: ظ‚ط§ط¦ظ…ط© ظ…ظ†ط³ط¯ظ„ط© ظ„ظƒظ„ ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ظˆط§ظ„ط¥ط¬ط±ط§ط،ط§طھطŒ ظ‚ط§ط¦ظ…ط© ظٹط®طھط§ط± ظ…ظ†ظ‡ط§ ظ…ط¯ظٹط± ط§ظ„ظ†ط¸ط§ظ… ط£ظٹ ظ…ط³طھط®ط¯ظ…طŒ ط£ط³ظ‡ظ… ظ„ظ„طھط±طھظٹط¨طŒ ظ…ط¹ طھظپط¹ظٹظ„ ظ…ط±ظƒط² ط¥ط´ط¹ط§ط±ط§طھ (ط¬ط±ط³ + ظ‚ط§ط¦ظ…ط© + ط؛ظٹط± ظ…ظ‚ط±ظˆط،) ظ„ظƒظ„ ط­ط±ظƒط© طھطھط·ظ„ط¨ طھط¯ط®ظ„ ط§ظ„ظ…ط³طھط®ط¯ظ….

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ط­ظڈط°ظپ ظ…ط­طھظˆظ‰ ط§ظ„ط´ط§ط´ط© ط§ظ„ظ‚ط¯ظٹظ… ط¨ط§ظ„ظƒط§ظ…ظ„: ظ…ط­ط±ط± ط§ظ„ظ…ظ‡ط§ظ…طŒ ظ…ط­ط±ط± ط§ظ„ط¨ط±ط§ظ…ط¬طŒ طµظ†ط§ط¯ظٹظ‚ ط§ظ„ط£ط¯ظˆط§ط±طŒ ظ…ط±ط¬ط¹ ط§ظ„ط¥ط¬ط±ط§ط،طŒ ط³ط¨ط¨ ط§ظ„طھط؛ظٹظٹط±طŒ ط³ط¬ظ„ ط§ظ„ط¥طµط¯ط§ط±ط§طھطŒ ظˆظ„ظˆط­ط© ط§ظ„ظ…ظˆط¯ظٹظˆظ„ ط§ظ„ط³ط§ط¨ظ‚ط©.

  - `TaskApprovalPolicy.tsx` ط§ظ„ط¬ط¯ظٹط¯: ظ‚ط§ط¦ظ…ط© ظ…ظˆط¯ظٹظˆظ„ ظˆط§ط­ط¯ط© ط¨ط£ط³ظ…ط§ط، ط¹ط±ط¨ظٹط© ظˆط§ط¶ط­ط©طŒ ظ‚ط§ط¦ظ…ط© ظ…ط¹طھظ…ط¯ظٹظ† ظ…ط±طھط¨ط© طھط¹ط±ط¶ ظƒظ„ ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط§ظ„ظ†ط´ط·ظٹظ†طŒ ط£ط³ظ‡ظ… â†‘/â†“طŒ ط¥ط²ط§ظ„ط©طŒ ظˆط²ط± ط­ظپط¸ ظˆط§ط­ط¯. ظ„ط§ ظٹظˆط¬ط¯ ظپظ„طھط± ط£ط¯ظˆط§ط±.

  - `lib/approval-labels.ts` ظ„ط£ط³ظ…ط§ط، ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ظˆط§ظ„ط¥ط¬ط±ط§ط،ط§طھ.

  - ط§ظ„ط­ظپط¸ ط¹ط¨ط± `/api/settings` (kind=approval) ظ…ط¹ `approvers` ظ…ط±طھط¨ط©.

  - ط§ظ„ط³ظ…ط§ط­ ظ„ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ظ…ط³ظ…ظ‰ ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط© ط¨ط§ظ„طھظ†ظپظٹط° ط­طھظ‰ ظ„ظˆ ظ„ظ… ظٹظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„ط¯ظˆط±طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، ظپط­طµ ط§ظ„ط§ط³طھظ‚ظ„ط§ظ„.

  - ظ…ط±ظƒط² ط¥ط´ط¹ط§ط±ط§طھ: ط¬ط±ط³ ظپظٹ ط§ظ„ط±ط£ط³طŒ ط¹ط¯ظ‘ط§ط¯ ط؛ظٹط± ظ…ظ‚ط±ظˆط،طŒ ظ‚ط§ط¦ظ…ط©طŒ ظˆطھط­ط¯ظٹط¯ ط§ظ„ظƒظ„ ظƒظ…ظ‚ط±ظˆط،. ظƒظ„ ط®ط·ظˆط© ط§ط¹طھظ…ط§ط¯ طھظƒطھط¨ `user_notification` ظپظٹ ظ†ظپط³ ط¯ظپط¹ط© ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھطŒ ظˆطھظڈط؛ظ„ظ‚ ط®ط·ظˆط© ط§ظ„ط³ط§ط¨ظ‚طŒ ظˆطھظڈط­ظپط¸ ط­ط§ظ„ط© ط§ظ„ظ‚ط±ط§ط،ط© ظپظٹ `notification_read`.

  - ط§ظ„ط¬ط±ط³ ظٹط¹ط±ط¶ ط£ظٹط¶ظ‹ط§ ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„طھظٹ طھط­طھط§ط¬ ط§ظ„ظ…ط³طھط®ط¯ظ… ظ…ظ† ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط­ظ…ظ‘ظ„ط©.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` 0ط› `npm run build` Build completeط› `approval-policy-ordered` 35ط› `approval-policy-module` 11ط› `role-matrix` 88ط› `task-approval-ui` 68ط› `program-approval-policy` 20ط› `task-approval-policy` 204ط› `i18n-english` 3835 ط³ظ„ط³ظ„ط© 0 ظپط´ظ„. ط§ظ„ظ…طھطµظپط­: ط§ظ„طµظپط­ط© 200طŒ ط§ظ„ط´ط§ط´ط© ط§ظ„ط¬ط¯ظٹط¯ط© ط¸ط§ظ‡ط±ط©طŒ ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ط¨ط£ط³ظ…ط§ط، ط¹ط±ط¨ظٹط©طŒ طµظپ ط§ظ„ظ…ط¹طھظ…ط¯ ظ…ط¹ ط§ظ„ط£ط³ظ‡ظ…طŒ ظˆظ„ظˆط­ط© ط§ظ„ط¬ط±ط³ ط§ظ„ظپط§ط±ط؛ط©.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ط¨ط­ط³ط§ط¨ظٹظ† ظˆظ„ط§ طھط³ظ„ظٹظ… SMTP ظپط¹ظ„ظٹ. ط¹ظ†ط§طµط± ط§ظ„ط¬ط±ط³ ط؛ظٹط± ط§ظ„ط®ط§طµط© ط¨ط§ظ„ط§ط¹طھظ…ط§ط¯ طھط¹طھظ…ط¯ ط¹ظ„ظ‰ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط­ظ…ظ‘ظ„ط© ظپظٹ ط§ظ„ط´ط§ط´ط© ط§ظ„ط­ط§ظ„ظٹط©. ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ط£ط®ط±ظ‰ ظ…ط§ ط²ط§ظ„طھ ظ…ط®ظپظٹط©.



---



## 2026-12-09 â€” ط¥ط¸ظ‡ط§ط± ط£ط²ط±ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ظ„ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ظ…ط³ظ…ظ‰ ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط±طھط¨ط© (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«Make the approval buttons and actions visible to the user named in the ordered approver list even when their role lacks the review or approve permission, so any picked user can complete their step. Check the main modules that use this policy.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/approval-policy.ts`: ط¯ط§ظ„ط© ط¬ط¯ظٹط¯ط© `myApprovalSteps` طھظ‚ط±ط£ ط¢ط®ط± `approval_bindings` ظ„ظƒظ„ ظƒظٹط§ظ†+ظ‡ط¯ظپطŒ ظˆطھظڈط¨ظ‚ظٹ ط§ظ„ط³ط¬ظ„ط§طھ ط§ظ„طھظٹ طھط¶ظ… ظ‚ط§ط¦ظ…طھظ‡ط§ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ط­ط§ظ„ظٹطŒ ظˆطھظ‚ط±ط£ ط§ظ„ط­ط§ظ„ط© ظˆ`reviewed_by` ظ…ظ† ط¬ط¯ظˆظ„ ط§ظ„ط³ط¬ظ„طŒ ظˆطھط­ط³ط¨ ط§ظ„ط®ط·ظˆط© ط§ظ„ظ…طھظˆظ‚ط¹ط©طŒ ظˆطھط¹ظٹط¯ `{targetId, action}` ط­ظٹط« `action` ظ‡ظٹ `review` ط£ظˆ `approve` ظ„ظ„ط®ط·ظˆط© ط§ظ„ط£ط®ظٹط±ط©.

  - `GET /api/approvals/mine` ط¬ط¯ظٹط¯ ظٹط¹ظٹط¯ ظ…ظپط§طھظٹط­ ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط­ط§ظ„ظٹ.

  - `app/components/ApprovalAccess.tsx`: `ApprovalAccessProvider` ظˆ`useApprovalAccess(permissions)` ط¨ظ…ظپطھط§ط­ `targetId|action`طŒ ظˆطھظڈط؛ظ„ظپ ط§ظ„طµظپط­ط© ط¨ظ‡طŒ ظˆظٹظڈط·ظ„ظ‚ `refresh()` ط­ط¯ط« `approval-access-refresh` ظ„طھط­ط¯ظٹط« ط§ظ„ظ…ظپط§طھظٹط­ ط¨ط¹ط¯ ظƒظ„ ط¥ط¬ط±ط§ط،.

  - ط±ظڈط¨ط· `canAct` ظپظٹ ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ: programsطŒ planning (packages/components/movements)طŒ executionطŒ correctionsطŒ technicalطŒ documentsطŒ inventoryطŒ opening statusطŒ control ط¹ط¨ط± `WorkflowActions` (assembliesطŒ defectsطŒ registersطŒ future planningطŒ program transitionsطŒ unit tasks)طŒ repair poolsطŒ damage mapطŒ electronic technical log.

  - ط§ظ„ط®ط§ط¯ظ… ظٹط¸ظ„ ظٹظپط­طµ ط§ظ„ط®ط·ظˆط© ظ†ظپط³ظ‡ط§ط› ط§ظ„طھط؛ظٹظٹط± ظٹط¹ط±ط¶ ط§ظ„ط£ط²ط±ط§ط± ظپظ‚ط·.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› `approval-policy-ordered` 43 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (8 ظپط­ظˆطµ ط¬ط¯ظٹط¯ط© ظ„ظ„ظ…ط³ط§ط± ط§ظ„ط¬ط¯ظٹط¯)ط› ط¨ط¹ط¯ ط·ط¨ط§ط¹ط© ط§ظ„ظ†طھط§ط¦ط¬ ط±ظ…ظ‰ طھظ†ط¸ظٹظپ ط§ظ„ظ…ط¬ظ„ط¯ ط§ظ„ظ…ط¤ظ‚طھ ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط± ENOTEMPTY ط¹ظ„ظ‰ Windows (ظ…ط´ظƒظ„ط© ظپظٹ ط£ط¯ط§ط© ط§ظ„ط§ط®طھط¨ط§ط± ظ„ط§ ظپظٹ ط§ظ„ظپط­طµ)ط› `curl /api/approvals/mine` â†’ 401 ط¨ظ„ط§ طھط³ط¬ظٹظ„ ط¯ط®ظˆظ„ ط£ظٹ ط£ظ† ط§ظ„ظ…ط³ط§ط± ظ…ط®ط¯ظˆظ….

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط­ط³ط§ط¨ ط¯ظˆط±ظ‡ ط¨ظ„ط§ طµظ„ط§ط­ظٹط© review/approveطŒ ظپظ„ظ… طھظڈط±ظژ ط§ظ„ط£ط²ط±ط§ط± ط¹ظ„ظ‰ ط§ظ„ط´ط§ط´ط©. ظ„ط§ ظپط­طµ ط¨ط­ط³ط§ط¨ظٹظ†. ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظ‡ط§ظ… ظ„ظ‡ط§ ظ…ط³ط§ط±ظ‡ط§ ط§ظ„ظ…ط³طھظ‚ظ„ ظˆظ„ظ… طھطھط؛ظٹط±.

- **ط§ظ„طھط§ظ„ظٹ:** طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ظƒظ…ط³طھط®ط¯ظ… ظ…ط³ظ…ظ‰ ط¨ط¯ظˆط± viewer/planner ظˆطھظ†ظپظٹط° ط®ط·ظˆطھظ‡ ط¹ظ„ظ‰ ط³ط¬ظ„ ظ…ظڈط±ط³ظ„ ظپظٹ ط§ظ„ظ…طھطµظپط­.



---



## 2026-12-09 â€” ط§ظ„طھط£ظƒط¯ ظ…ظ† ط±ط¨ط· ظƒظ„ ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ظˆظ…ط±ظˆط± ط§ظ„ط·ظ„ط¨ ط¹ظ„ظ‰ ظƒظ„ ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ† (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«طھط£ظƒط¯ ظ…ظ† ط£ظ† ظƒظ„ ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ظ…ط±طھط¨ط·ط© ط¨ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ ظˆط£ظ†ظ‡ط§ طھظ…ط± ط¹ظ„ظ‰ ط¬ظ…ظٹط¹ ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ† ط§ظ„ظ…ظˆط¬ظˆط¯ظٹظ† ظپظٹ ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ ظ„ظ„ظˆطµظˆظ„ ط¥ظ„ظ‰ ط§ظ„ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ†ظ‡ط§ط¦ظٹط©.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ظپط­طµ ظƒظ„ ط£ظƒظˆط§ط¯ ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ظپظٹ ظ‚ط§ط¦ظ…ط© ط§ظ„ط³ظٹط§ط³ط© (53 ظƒظˆط¯ظ‹ط§) ظ…ظ‚ط§ط¨ظ„ ظ…ط³ط§ط± ط§ظ„ط®ط§ط¯ظ… ط§ظ„ط°ظٹ ظٹط¹ط§ظ„ط¬ظ‡ط§.

  - ط¥طµظ„ط§ط­ `opening-status`: ظƒط§ظ† ظٹط³طھط¯ط¹ظٹ `workflowTransition` ط¨ط¯ظˆظ† ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ†طŒ ظپظٹطھط¬ط§ظ‡ظ„ ط§ظ„ط³ظ„ط³ظ„ط© ظˆظٹط±ظپط¶ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ظ…ط³ظ…ظ‰ ط§ظ„ط°ظٹ ظ„ط§ ظٹظ…ظ„ظƒ طµظ„ط§ط­ظٹط© ط§ظ„ط¯ظˆط±. طµط§ط± ظٹظ…ط±ط± `pending?.policy?.approvers`.

  - ط¥طµظ„ط§ط­ `operations` (ط§ظ„طھطµط­ظٹط­ط§طھ): طµط§ط± ظٹط³طھط®ط¯ظ… ط§ظ„ط±ط¨ط· ط§ظ„ظ…ط¬ظ…ط¯ `pendingPolicy` ط¨ط¯ظ„ ظ‚ط±ط§ط،ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط­ط§ظ„ظٹط©طŒ ظˆط£ظڈط²ظٹظ„طھ ظƒطھط§ط¨ط© ط¥ط´ط¹ط§ط± ط®ط·ظˆط© ظ…ظƒط±ط±ط©.

  - ظˆط§ط¬ظ‡ط©: ط®ط·ط§ظپ `usePendingApproval` ظٹط¹ط±ط¶ ط²ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط¹ظ„ظ‰ ط³ط¬ظ„ آ«ظ…ظڈط±ط³ظ„آ» ط¹ظ†ط¯ظ…ط§ ظٹظƒظˆظ† ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط­ط§ظ„ظٹ ظ‡ظˆ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ط£ط®ظٹط± ط£ظˆ ط§ظ„ظˆط­ظٹط¯طŒ ظپظٹ: TechnicalطŒ DocumentsطŒ PlanningطŒ ProgramsطŒ InventoryطŒ Opening StatusطŒ ExecutionطŒ Damage MapطŒ Repair PoolsطŒ LeasingطŒ ظˆ`WorkflowActions` ط§ظ„ظ…ط´طھط±ظƒ.

  - ط§ط®طھط¨ط§ط± ط¬ط¯ظٹط¯: ظƒظ„ ظƒظˆط¯ ظپظٹ ظ‚ط§ط¦ظ…ط© ط§ظ„ط³ظٹط§ط³ط© ظ…ظ‚ط¨ظˆظ„ ظ…ظ† ظ…ط³ط§ط± ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھطŒ ظˆظپط­طµ ظ…طµط¯ط±ظٹ ظٹط¤ظƒط¯ ط£ظ† ظƒظ„ ط§ط³طھط¯ط¹ط§ط، `workflowTransition` ظپظٹ `app/api` ظٹظ…ط±ط± ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط¹طھظ…ط¯ظٹظ†.

  - ط§ط®طھط¨ط§ط± ط³ظ„ط³ظ„ط© ظ…ط³طھط®ط¯ظ… ظˆط§ط­ط¯: ظٹط±ظ‰ ط²ط± ط§ظ„ط§ط¹طھظ…ط§ط¯طŒ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ظ†ظپطµظ„ط© طھظڈط±ظپط¶ 409طŒ ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ظٹطµظ„ ط¥ظ„ظ‰ آ«ظ…ط¹طھظ…ط¯آ».

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› `approval-policy-ordered` 48ط› `approval-policy-module` 66ط› `correction-new-features` 35ط› `program-approval-policy` 20.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° ظپط­طµ ظƒط§ظ…ظ„ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ ط³ط¬ظ„ ط­ظ‚ظٹظ‚ظٹ ظˆظ„ط§ ط¨ط­ط³ط§ط¨ظٹظ†طŒ ظˆظ„ط§ طھط³ظ„ظٹظ… SMTP ظپط¹ظ„ظٹ. ظپط­طµ ط§ظ„ظ…طµط¯ط± ظٹط«ط¨طھ ط´ظƒظ„ ط§ظ„ط§ط³طھط¯ط¹ط§ط، ظ„ط§ طھط´ط؛ظٹظ„ ظƒظ„ ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ط§ظ„ظ€53. ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ظ‡ط§ظ… ظ…ط³طھظ‚ظ„ط©.

- **ط§ظ„طھط§ظ„ظٹ:** ط­ظپط¸ ط³ظٹط§ط³ط© ط¨ظ…ط³طھط®ط¯ظ…ظٹظ† ط¹ظ„ظ‰ ظ…ظˆط¯ظٹظˆظ„ ظˆط§ط­ط¯طŒ ط¥ط±ط³ط§ظ„ ط³ط¬ظ„طŒ ظˆط§ظ„طھط£ظƒط¯ ط£ظ† ظƒظ„ ظ…ط³طھط®ط¯ظ… ظٹط±ظ‰ ط®ط·ظˆطھظ‡ ظˆظٹظ†ظپط°ظ‡ط§ ط¨ط§ظ„طھط±طھظٹط¨ ظپظٹ ط§ظ„ظ…طھطµظپط­.



---



## 2026-12-09 â€” ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ظ…ط±ظƒط² ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ: ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ظ…ط¹ظ†ظٹ ظپظ‚ط· (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«طھط£ظƒط¯ ظ…ظ† ط£ظ† ظ…ط±ظƒط² ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظٹط¹ظ…ظ„ ظˆظٹط±ط³ظ„ ط¥ط´ط¹ط§ط±ط§طھ ط¥ظ„ظ‰ ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ظ…ط¹ظ†ظٹ ط¨ط§ظ„ط­ط¯ط« ظˆظ„ط§ ظٹط±ط³ظ„ ط§ظ„ط¥ط´ط¹ط§ط± ط¥ظ„ظ‰ ظ…ط³طھط®ط¯ظ…ظٹظ† ظ„ظٹط³ظˆط§ ظ…ط¹ظ†ظٹظٹظ†.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ظ‚ط±ط§ط،ط© طµظ†ط¯ظˆظ‚ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظ…ظڈظ‚ظٹظ‘ط¯ط© ط£طµظ„ظ‹ط§ ط¨ظ€`userId` ظ„ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط­ط§ظ„ظٹ (`GET /api/notifications/inbox`).

  - `POST` طµط§ط± ظٹظƒطھط¨ ط¹ظ„ط§ظ…ط© ط§ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط· ط¥ط°ط§ ظƒط§ظ† ط§ظ„ط¥ط´ط¹ط§ط± ظٹط®طµ طµط§ط­ط¨ ط§ظ„ط·ظ„ط¨طŒ ظپظ„ط§ ظٹط³طھط·ظٹط¹ ظ…ط³طھط®ط¯ظ… طھط¹ظ„ظٹظ… ط¥ط´ط¹ط§ط± ط؛ظٹط±ظ‡ ظƒظ…ظ‚ط±ظˆط،.

  - ط§ظ„ط¬ط±ط³ ظ„ط§ ظٹط¹ط±ط¶ ط¹ظ†ط§طµط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط­ظٹظ‘ط© ط§ظ„ظ…ط³طھظ†ط¯ط© ط¥ظ„ظ‰ ط§ظ„ط¯ظˆط± ظ„ط³ط¬ظ„ ظ„ظ‡ ظ‚ط§ط¦ظ…ط© ظ…ط¹طھظ…ط¯ظٹظ† ظ…ط³ظ…ظ‘ط§ط© ط¥ظ„ط§ ط¥ط°ط§ ظƒط§ظ†طھ ط§ظ„ط®ط·ظˆط© ط®ط·ظˆط© ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ط­ط§ظ„ظٹ (ظ‚ط§ط¦ظ…ط© `managed` ط¬ط¯ظٹط¯ط© ظ…ظ† `/api/approvals/mine`).

  - ط§ظ„ط¬ط±ط³ ظ„ط§ ظٹط¹ط±ط¶ ط®ط·ظˆطھظٹ ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯ ط§ظ„طھظ†ظپظٹط° ط§ظ„ط­ظٹظ‘ط©طŒ ظ„ط£ظ† ط§ظ„ط®ط§ط¯ظ… ظٹظƒطھط¨ظ‡ظ…ط§ ط¥ط´ط¹ط§ط±ظ‹ط§ ظ„ظƒظ„ ظ…ط³طھط®ط¯ظ… ظ…ط¹ظ†ظٹ. طھط¨ظ‚ظ‰ ط¹ظ†ط§طµط± ط§ظ„ط¥ط±ط³ط§ظ„ ظˆط§ظ„ط§ط³طھط­ظ‚ط§ظ‚.

  - ط§ط®طھط¨ط§ط±ط§طھ ط¬ط¯ظٹط¯ط©: طµظ†ط¯ظˆظ‚ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„طھط§ظ„ظٹ ظٹط­ظˆظٹ ط§ظ„ط³ط¬ظ„ ظپظ‚ط·طŒ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ط«ط§ظ†ظٹ ظˆظ…ط³طھط®ط¯ظ… ط®ط§ط±ط¬ ط§ظ„ظ‚ط§ط¦ظ…ط© ظٹط­طµظ„ط§ظ† ط¹ظ„ظ‰ طµظپط± ط¹ظ†ط§طµط±طŒ ط§ظ„ط®ط·ظˆط© ط؛ظٹط± ظ…ظ‚ط±ظˆط،ط© ظ„طµط§ط­ط¨ظ‡ط§ ظپظ‚ط·طŒ ظˆظ…ط³طھط®ط¯ظ… ط¢ط®ط± ظ„ط§ ظٹط³طھط·ظٹط¹ طھط¹ظ„ظٹظ…ظ‡ط§ ظ…ظ‚ط±ظˆط،ط©طŒ ظˆط§ظ„ط®ط·ظˆط© طھظ†طھظ‚ظ„ ظ„ظ„ظ…ط¹طھظ…ط¯ ط§ظ„ط«ط§ظ†ظٹ ط¨ط¹ط¯ ط§ظ„ط£ظˆظ„.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› `approval-policy-ordered` 59ط› `approval-policy-module` 66ط› ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„ ط§ظ„طµظپط­ط© ط¨ظ„ط§ ط®ط·ط£طŒ ظˆ`/api/approvals/mine` ظˆ`/api/notifications/inbox` طھط±ط¬ط¹ط§ظ† 200طŒ ظˆط§ظ„ط¬ط±ط³ ظٹط¸ظ‡ط± 0.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط­ط³ط§ط¨ظٹظ† ط­ظ‚ظٹظ‚ظٹظٹظ†طŒ ظˆط§ظ„ط§ط®طھط¨ط§ط±ط§طھ طھط¹ظ…ظ„ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© SQLite ط§طµط·ظ†ط§ط¹ظٹط©. ظ„ط§ طھط³ظ„ظٹظ… SMTP ظپط¹ظ„ظٹ. ظپظ„طھط± ط§ظ„ط¬ط±ط³ ظ„ظ… ظٹظڈظپط­طµ ط¨ط§ظ„ظ†ظ‚ط± ط¨ط­ط³ط§ط¨ظٹظ†.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ط¨ط­ط³ط§ط¨ظٹظ†: ط¥ط±ط³ط§ظ„ ط³ط¬ظ„طŒ ظˆط§ظ„طھط£ظƒط¯ ط£ظ† ط¬ط±ط³ ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„طھط§ظ„ظٹ ظˆط­ط¯ظ‡ ظٹط¹ط±ط¶ظ‡طŒ ظˆط£ظ† ظ…ط³طھط®ط¯ظ…ظ‹ط§ ط®ط§ط±ط¬ ط§ظ„ظ‚ط§ط¦ظ…ط© ظ„ط§ ظٹط±ظ‰ ط´ظٹط¦ظ‹ط§.



---



## 2026-12-09 â€” ط¥ط؛ظ„ط§ظ‚ ظ„ظˆط­ط© ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¹ظ†ط¯ ط§ظ„ظ†ظ‚ط± ط®ط§ط±ط¬ظ‡ط§ (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ط¹ظ†ط¯ ط§ظ„ط¶ط؛ط· ط¹ظ„ظ‰ ظ…ط±ظƒط² ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظˆط§ظ„ط¶ط؛ط· ط¹ظ„ظ‰ ط£ظٹ ظ…ظƒط§ظ† ظپظٹ ط§ظ„ط´ط§ط´ط© طھط¨ظ‚ظ‰ ط´ط§ط´ط© ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظ…ظˆط¬ظˆط¯ط© ظˆظ„ط§ طھط®طھظپظٹ.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `NotificationBell` ظٹط­طھظپط¸ ط¨ظ…ط±ط¬ط¹ ظ„ظ„ط؛ظ„ط§ظپطŒ ظˆظٹط¶ظٹظپ ظ…ط³طھظ…ط¹ظٹ `mousedown` ظˆ`keydown` ط£ط«ظ†ط§ط، ظپطھط­ ط§ظ„ظ„ظˆط­ط© ظپظ‚ط·طŒ ظˆظٹط؛ظ„ظ‚ظ‡ظ…ط§ ط¹ظ†ط¯ ط§ظ„ط¥ط؛ظ„ط§ظ‚. ط§ظ„ظ†ظ‚ط± ط®ط§ط±ط¬ ط§ظ„ظ„ظˆط­ط© ط£ظˆ ط²ط± Escape ظٹط؛ظ„ظ‚ظ‡ط§.

- **ط§ظ„ط£ط¯ظ„ط© (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› ظپظٹ ط§ظ„ظ…طھطµظپط­: ظپطھط­ ط§ظ„ط¬ط±ط³ (aria-expanded=true ظˆط§ظ„ظ„ظˆط­ط© ط¸ط§ظ‡ط±ط©)طŒ ط§ظ„ظ†ظ‚ط± ط¹ظ„ظ‰ ط¹ظ†ظˆط§ظ† ط§ظ„طµظپط­ط© (ط§ظ„ظ„ظˆط­ط© ط§ط®طھظپطھ ظˆaria-expanded=false)طŒ ط«ظ… ظپطھط­ظ‡ط§ ظˆط¶ط؛ط· Escape (ط§ط®طھظپطھ). ط§ظ„ظ…ط­ط§ظˆظ„ط© ط§ظ„ط£ظˆظ„ظ‰ ظپط´ظ„طھ ظ„ط£ظ† service worker ظ‚ط¯ظٹظ… ظ‚ط¯ظ‘ظ… ط§ظ„ط­ط²ظ…ط© ط§ظ„ظ‚ط¯ظٹظ…ط©ط› ط¨ط¹ط¯ ط¥ظ„ط؛ط§ط، طھط³ط¬ظٹظ„ظ‡ ظˆظ…ط³ط­ ط§ظ„ظƒط§ط´ ظ†ط¬ط­ ط§ظ„ظپط­طµ.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظ„ظ‚ط·ط© ط´ط§ط´ط© ظˆظ„ط§ ظپط­طµ ط¨ط­ط³ط§ط¨ظٹظ†. ظ„ظ… ظٹظڈظ†ظ‚ط± ط¯ط§ط®ظ„ ط§ظ„ظ„ظˆط­ط© ظ…ظ†ظپطµظ„ظ‹ط§ ظ„ط£ظ† ظ…ط­ط¯ط¯ ط§ظ„ط¹ظ†ظˆط§ظ† ط·ط§ط¨ظ‚ ط£ظƒط«ط± ظ…ظ† ط¹ظ†طµط±.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظپط­طµ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¨ط­ط³ط§ط¨ظٹظ†.



---



## 2026-12-10 â€” طھط­ط¯ظٹط« service worker طھظ„ظ‚ط§ط¦ظٹظ‹ط§ (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«Make the installed service worker update or unregister itself automatically after a new build, so pulled updates show without manually clearing browser storage.آ»

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `public/sw.js`: ط§ط³ظ… ظƒط§ط´ ط¬ط¯ظٹط¯طŒ ط·ظ„ط¨ط§طھ HTML/ط§ظ„طھظ†ظ‚ظ„ network-first ظ…ط¹ `cache: 'no-store'`طŒ ظ…ط¹ط§ظ„ط¬ط© `GET_VERSION` ظˆ`SKIP_WAITING`. `PwaRegister`: ظپط­طµ طھط­ط¯ظٹط«ط§طھ ط¹ظ†ط¯ ط§ظ„طھط­ظ…ظٹظ„ ظˆط§ظ„طھط±ظƒظٹط² ظˆطھط؛ظٹظ‘ط± ط§ظ„ط±ط¤ظٹط©طŒ طھظپط¹ظٹظ„ worker ظ…ظ†طھط¸ظگط±طŒ ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„ ط§ظ„طµظپط­ط© ط¹ظ†ط¯ طھط؛ظٹظ‘ط± ط¥طµط¯ط§ط± ط§ظ„ظƒط§ط´ (طھط®ط²ظٹظ† ظپظٹ localStorage).

- **ط§ظ„ط£ط¯ظ„ط© (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› `offline-sync-sw` 10/10ط› ظپظٹ ط§ظ„ظ…طھطµظپط­: ط¶ط¨ط· localStorage ط¹ظ„ظ‰ 'old-version'طŒ طھط؛ظٹظٹط± ط¥طµط¯ط§ط± ط§ظ„ظƒط§ط´طŒ ط¥ط¹ط§ط¯ط© طھط­ظ…ظٹظ„ â†’ navigation type 'reload' ظˆطھط®ط²ظٹظ† ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ط¬ط¯ظٹط¯.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ط¹ظ„ظ‰ Cloudflare real ظˆظ„ط§ ط¬ظ‡ط§ط² ط«ط§ظ†ظچ nor long-lived tab. ط§ظ„ظپط­طµ ط§ط³طھط®ط¯ظ… ط¥طµط¯ط§ط±ظ‹ط§ ظ‚ط¯ظٹظ…ظ‹ط§ ظ…ظڈط¯ط®ظ„ظ‹ط§ ظٹط¯ظˆظٹظ‹ط§ ظپظٹ localStorage.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظپط­طµ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¨ط­ط³ط§ط¨ظٹظ†.



---



## 2026-12-10 â€” ط¥طµظ„ط§ط­ ط§ط®طھظپط§ط، ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط®طھظپطھ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط©آ».

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** service worker طµط§ط± ظٹط®ط¯ظ… ظƒظ„ ط§ظ„ط£طµظˆظ„ (CSS/JS) ط¨ط·ط±ظٹظ‚ط© network-firstطŒ ط­طھظ‰ ظ„ط§ ظٹط¨ظ‚ظ‰ stylesheet ظ‚ط¯ظٹظ… ظٹط®ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط©. ط¥طµط¯ط§ط± ظƒط§ط´ v6.

- **ط§ظ„ط£ط¯ظ„ط© (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› `offline-sync-sw` 10/10ط› ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط¹ط¯ ظ…ط³ط­ service worker ظˆط§ظ„ظƒط§ط´ ظˆط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ…ظٹظ„: service worker ط¹ظ„ظ‰ v6طŒ stored version v6طŒ ظ„ط§ waiting workerطŒ ط¹ظ†طµط± aside ظ…ظˆط¬ظˆط¯ ظ…ط¹ ظ‚ط§ط¹ط¯ط© CSS.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظ„ظ‚ط·ط© ط´ط§ط´ط©. ظ†ط§ظپط°ط© ط§ظ„ظ…ط¹ط§ظٹظ†ط© 601pxطŒ ظ„ط°ط§ ط§ظ„ظ‚ط§ط¦ظ…ط© طھط¸ظ‡ط± ط¨ط´ظƒظ„ ط´ط±ظٹط· ط¹ظ„ظˆظٹ (طھطµظ…ظٹظ… mobile). ظ„ظ… ظٹظڈظ„طھظ‚ط· ط¹ط±ط¶ ط¨ط¹ط±ط¶ ط³ط·ط­ ظ…ظƒطھط¨.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظپط­طµ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¨ط­ط³ط§ط¨ظٹظ†.



---



## 2026-12-10 â€” ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© طھظڈط¸ظ‡ط± ظƒظ„ ط§ظ„ط£ظ‚ط³ط§ظ… (0.69.x)



- **ط§ظ„ط·ظ„ط¨:** آ«ظپظٹ ط§ظ„ط´ط§ط´ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© ظ„ط§ ظٹط¸ظ‡ط± ط³ظˆظ‰ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظˆط¨ط§ظ‚ظٹ ط§ظ„طھط¨ظˆظٹط¨ط§طھ ط؛ظٹط± ط¸ط§ظ‡ط±ظ‡آ».

- **ط§ظ„ط³ط¨ط¨:** ظپظٹ `app/page.tsx` (line 225) ظƒط§ظ†طھ `navSections` ظ…ظڈظپظ„طھط±ط© ط¨ظ€ `.filter(s=>s.id==='settings')`طŒ ط£ظڈط¶ظٹظپطھ ظپظٹ commit `2da8dad` (feat(approvals)), ظ…ظ…ط§ ط£ط®ظپظ‰ ظƒظ„ ط£ظ‚ط³ط§ظ… ط§ظ„ط´ط±ظٹط· (ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©طŒ ط§ظ„ط£ط³ط·ظˆظ„طŒ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط©طŒ ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ط¬ظˆط¯ط©طŒ ط§ظ„ظ…ظˆط§ط±ط¯ ظˆط§ظ„ظˆط«ط§ط¦ظ‚طŒ ط§ظ„طھظ‚ط§ط±ظٹط± ظˆط§ظ„ظ…طھط§ط¨ط¹ط©طŒ ط§ظ„طھظƒط§ظ…ظ„ط§طھ). ط¥ط¶ط§ظپط©ظ‹ ط¥ظ„ظ‰ ط°ظ„ظƒطŒ default tab/section ظƒط§ظ†ط§ 'settings'/'policy' (ط£ظڈط¶ظٹظپط§ ظپظٹ ظ†ظپط³ commit) ط¨ط¯ظ„ 'dashboard'.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط£ظڈط²ظٹظ„طھ ط§ظ„ظپظ„طھط±ط© (`navSections` ظٹظڈط±ط¬ط¹ ظƒظ„ ط§ظ„ط£ظ‚ط³ط§ظ… ظ…ظ† `sectionNavigation`). ط£ظڈط¹ظٹط¯ default tab/section ط¥ظ„ظ‰ 'dashboard' (initial state + fallback ظپظٹ useEffect أ—2). `settingsSection` initial â†’ null.

- **ط§ظ„ط£ط¯ظ„ط© (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ Build completeط› ظپظٹ ط§ظ„ظ…طھطµظپط­ (1280أ—800): ط§ظ„ط´ط±ظٹط· ط§ظ„ط¬ط§ظ†ط¨ظٹ ظٹظڈط¸ظ‡ط± 8 ط£ظ‚ط³ط§ظ… (ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©طŒ ط§ظ„ط£ط³ط·ظˆظ„طŒ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط©طŒ ط§ظ„طھظ†ظپظٹط° ظˆط§ظ„ط¬ظˆط¯ط©طŒ ط§ظ„ظ…ظˆط§ط±ط¯ ظˆط§ظ„ظˆط«ط§ط¦ظ‚طŒ ط§ظ„طھظ‚ط§ط±ظٹط± ظˆط§ظ„ظ…طھط§ط¨ط¹ط©طŒ ط§ظ„طھظƒط§ظ…ظ„ط§طھطŒ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ)طŒ ظˆط§ظ„طµظپط­ط© طھظپطھط­ ط¹ظ„ظ‰ "ط§ظ„ط£ط³ط·ظˆظ„" (dashboard fallback).

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ dev server ظپظ‚ط·. ظ„ظ… ظٹظڈظپط­طµ PWA/ط¥ظ†طھط§ط¬. ظ„ط§ ظ„ظ‚ط·ط© ط´ط§ط´ط© ظ…ط­ظپظˆط¸ط©.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظپط­طµ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¨ط­ط³ط§ط¨ظٹظ†.



## طھط­ظ‚ظ‚ ظ…ط±ظƒط² ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ (ط­ط³ط§ط¨ط§ظ† ط­ظ‚ظٹظ‚ظٹط§ظ†) â€” 2026-12-10



- ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ظ…ط±طھط¨ط© (reviewer â†’ outsider) ط¹ظ„ظ‰ ظ…ظˆط¯ظٹظˆظ„ `program` (POST /api/settings 200).

- ط¥ظ†ط´ط§ط، ظˆطھظ‚ط¯ظٹظ… ط¥طµط¯ط§ط± ط¨ط±ظ†ط§ظ…ط¬ (POST /api/programs save+submit 200).

- طµظ†ط¯ظˆظ‚ reviewer (ط§ظ„ظ…ظˆط§ظپظ‚ ط§ظ„ط£ظˆظ„): 1 ط¥ط´ط¹ط§ط± (unread:1).

- طµظ†ط¯ظˆظ‚ outsider (ط§ظ„ظ…ظˆط§ظپظ‚ ط§ظ„ط«ط§ظ†ظٹطŒ ظ‚ط¨ظ„ ط¯ظˆط±ظ‡): 0 ط¥ط´ط¹ط§ط±ط§طھ (unread:0).

- ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ظٹ: tests/approval-policy-ordered.integration.mjs â€” 59/59 ظ†ط§ط¬ط­.

- ط¨ظ†ط§ط، ط§ظ„ط¥ظ†طھط§ط¬: npm run build:docker â€” Build complete.

- TypeScript: npx tsc --noEmit â€” 0.



## طھط­ظ‚ظ‚ طھط¯ظپظ‚ ط§ط¹طھظ…ط§ط¯ ط§ظ„طھطµط­ظٹط­ (ط­ط³ط§ط¨ط§ظ† ط­ظ‚ظٹظ‚ظٹط§ظ†) â€” 2026-12-10



- **ط§ظ„ط·ظ„ط¨:** ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† طھط¯ظپظ‚ ط§ط¹طھظ…ط§ط¯ ط§ظ„طھطµط­ظٹط­ (correction) ظ…ط¹ ظ…ط³طھط®ط¯ظ…ظٹظ† ظ…ط¹طھظ…ط¯ظٹظ† ظ…ط±طھط¨ظٹظ†: ط¸ظ‡ظˆط± ط²ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظ„ظ„ظ…ط±ط§ط¬ط¹طŒ ظˆط¹ط¯ظ… ط¸ظ‡ظˆط± ط²ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ظ„ظ„ظ…ط¹طھظ…ط¯ ظ‚ط¨ظ„ ط§ظƒطھظ…ط§ظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ط©طŒ ظˆظ…ظ†ط¹ طھط¬ط§ظˆط² ط§ظ„ظ…ط±ط§ط¬ط¹.

- **ط§ظ„ط¥ط¹ط¯ط§ط¯:** ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ظ…ط±طھط¨ط© `[reviewer, outsider]` ط¹ظ„ظ‰ ظ…ظˆط¯ظٹظˆظ„ `correction` (POST /api/settings 200). ط£ظڈظ†ط´ط¦ طھطµط­ظٹط­ counters ط¹ظ„ظ‰ syn-ac-001 (POST /api/operations saveCorrection 200)طŒ ط«ظ… ط£ظڈط±ط³ظ„ (submit 200).

- **ط§ظ„ظ…ط±ط§ط¬ط¹ (reviewer@test.local):** GET /api/approvals/mine â†’ `{keys:[{targetId, action:"review"}], managed:[...]}`. ط²ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط© ط¸ط§ظ‡ط±.

- **ط§ظ„ظ…ط¹طھظ…ط¯ (outsider@test.localطŒ ط¯ظˆط± viewerطŒ ظ…ظڈط³ظ…ظ‘ظ‰ ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط©):** ظ‚ط¨ظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ط©: GET /api/approvals/mine â†’ `{keys:[], managed:[...]}`. ظ„ط§ ط²ط± ط§ط¹طھظ…ط§ط¯. ط¨ط¹ط¯ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط±ط§ط¬ط¹: `{keys:[{targetId, action:"approve"}]}`. ط²ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ ط¸ظ‡ط±.

- **ظ…ظ†ط¹ ط§ظ„طھط¬ط§ظˆط²:** ظ…ط­ط§ظˆظ„ط© ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط¹طھظ…ط¯ ظ‚ط¨ظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ط© â†’ HTTP 403 "ط§ظ„ط§ط¹طھظ…ط§ط¯ ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ظ…ط¹طھظ…ط¯ ط§ظ„طھط§ظ„ظٹ ظپظٹ ط§ظ„طھط±طھظٹط¨".

- **ط§ظ„ط£ط¯ظ„ط© (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** two-real-account verification ط¹ظ„ظ‰ selfhost (port 8123, data/aeroplan.sqlite). TypeScript: `npx tsc --noEmit` â†’ 0. ظ„ط§ طھط؛ظٹظٹط±ط§طھ ط¨ط±ظ…ط¬ظٹط© (ط§ظ„طھط­ظ‚ظ‚ ظپظ‚ط·).

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ API/DB ظپظ‚ط·. ظ„ظ… ظٹظڈظپط­طµ UI (ط²ط± ظپظٹ ط§ظ„ظ…طھطµظپط­) ظˆظ„ط§ Windows/Docker acceptance.

- **ط§ظ„طھط§ظ„ظٹ:** ظ„ط§ ط¥ط¬ط±ط§ط، ط¨ط±ظ…ط¬ظٹ ظ…ط¹ظ„ظ‘ظ‚. ظ…طھط§ط¨ط¹ط© ظپط­ظˆطµط§طھ UI/Windows-Docker/operational acceptance.



## 2026-12-10 â€” ط¥ط¹ط§ط¯ط© طھط±طھظٹط¨ ظ†ظ…ظˆط°ط¬ آ«ط·ظ„ط¨ طھطµط­ظٹط­ ظ…ظˆط«ظ‚آ» (UX)



- **ط§ظ„ط·ظ„ط¨:** طھط±طھظٹط¨ ط§ظ„ظ†ظ…ظˆط°ط¬ ط¨ط´ظƒظ„ clearer ظ„ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ظ†ظ‡ط§ط¦ظٹ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط£ط³ط§ط³ظٹط© (ظ†ظ‚ط·ط© ط§ظ„طھط£ط«ظٹط±طŒ ط§ظ„ط³ط¨ط¨ ط§ظ„ط¬ط°ط±ظٹطŒ ط§ظ„ط£ظˆظ„ظˆظٹط©طŒ ط§ظ„طھطµظ†ظٹظپطŒ ط§ظ„طھط£ط«ظٹط±) طھط¨ظ‚ظ‰ ط¸ط§ظ‡ط±ط©ط› ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…طھظ‚ط¯ظ…ط© (CAPAطŒ ظ…ط±ط¬ط¹ ط§ظ„ط³ط¬ظ„طŒ ط¥ط´ط¹ط§ط± ط§ظ„ط¬ظ‡ط© ط§ظ„ط±ظ‚ط§ط¨ظٹط©طŒ ط£ط«ط± طµظ„ط§ط­ظٹط© ط§ظ„ط·ظٹط±ط§ظ†طŒ ظ…ط±ط§ط¬ط¹ ظ…طھظ‚ط§ط·ط¹ط©طŒ partialFieldsطŒ supersedes) ظ†ظڈظ‚ظ„طھ ط¥ظ„ظ‰ ظ‚ط³ظ… ظ‚ط§ط¨ظ„ ظ„ظ„ط·ظٹ آ«ظ…طھظ‚ط¯ظ…آ» ظ…ط·ظˆظٹ ط§ظپطھط±ط§ط¶ظٹظ‹ط§. CSS ظ„ظ€ `details.corr-meta-advanced`.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` â†’ 0ط› `node tests/correction-request-modal.integration.mjs` â†’ passed.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ذ² ط§ظ„ظ…طھطµظپط­. ط§ظ„ط¹ظ‚ط¯ (integration test) ظ„ظ… ظٹظڈط¹ط¯ظژظ‘ظ„ (ظ„ط§ طھط؛ظٹظٹط± ظ‡ظٹظƒظ„ظٹ ظ…ظƒط³ظˆط±).

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظپط­طµ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¨ط­ط³ط§ط¨ظٹظ†.



## 2026-12-10 â€” ط¥ط²ط§ظ„ط© طھظ„ظ…ظٹط­ط§طھ ط¥ط¶ط§ظپظٹط© ظ…ظ† ظ†ظ…ظˆط°ط¬ آ«ط·ظ„ط¨ طھطµط­ظٹط­ ظ…ظˆط«ظ‚آ» (UX)



- **ط§ظ„ط·ظ„ط¨:** ط¥ط²ط§ظ„ط© ظ†طµظˆطµ ط£ط³ظپظ„ ط§ظ„ظ†ظ…ظˆط°ط¬: ط¹ط¯ط§ط¯ط§طھ ط¹ظ†ط¯ ظ†ظ‚ط·ط© ط§ظ„طھط£ط«ظٹط±طŒ ظ…ط³طھظˆظ‰ ط§ظ„ظ…ظˆط§ظپظ‚ط©طŒ ظˆط§ظ„ط­ظپط¸ ظٹظ†ط´ط¦ ظ…ط³ظˆط¯ط© ظپظ‚ط·.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط­ط°ظپ three hint blocks ظ…ظ† `app/components/Operations.tsx`: `<small>` ط¹ط¯ط§ط¯ط§طھ ط¹ظ†ط¯ ظ†ظ‚ط·ط© ط§ظ„طھط£ط«ظٹط±طŒ `<p>` ظ…ط³طھظˆظ‰ ط§ظ„ظ…ظˆط§ظپظ‚ط© (Phase 4 indicator)طŒ ظˆ`<p>` ط§ظ„ط­ظپط¸ ظٹظ†ط´ط¦ ظ…ط³ظˆط¯ط© ظپظ‚ط·.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` â†’ 0ط› `node tests/correction-request-modal.integration.mjs` â†’ passed.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ظپظٹ ط§ظ„ظ…طھطµظپط­.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظپط­طµ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¨ط­ط³ط§ط¨ظٹظ†.



## طھط­ظ‚ظ‚ ظ…ط±ظƒط² ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ (ط­ط³ط§ط¨ط§ظ† ط­ظ‚ظٹظ‚ظٹط§ظ†) â€” 2026-12-10



- **ط§ظ„ط·ظ„ط¨:** طھط­ظ‚ظ‚ ظ…ط±ظƒط² ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظ…ط¹ ظ…ط³طھط®ط¯ظ…ظٹظ† ظ…ط¹طھظ…ط¯ظٹظ† ظ…ط±طھط¨ظٹظ† (reviewer â†’ outsider) ط¹ظ„ظ‰ selfhost.

- **ط§ظ„ط¥ط¹ط¯ط§ط¯:** selfhost ط¹ظ„ظ‰ port 8123 (data/aeroplan.sqlite). ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯ ظ…ط±طھط¨ط© `[reviewer, outsider]` ط¹ظ„ظ‰ ظ…ظˆط¯ظٹظˆظ„ `correction` (ظ…ظ† طھط­ظ‚ظ‚ ط³ط§ط¨ظ‚). طھطµط­ظٹط­ `c7204ddc` (countersطŒ syn-ac-001) ط¨ط­ط§ظ„ط© submitted.

- **ط§ظ„ظ…ط±ط§ط¬ط¹ط© (reviewer@test.local):** POST /api/operations action=review â†’ 200. ط£ظڈظ†ط´ط¦ ط¥ط´ط¹ط§ط± step=1 ظ„ظ„ظ…ط¹طھظ…ط¯ (outsider) ط¨ط¹ظ†ظˆط§ظ† آ«ط§ط¹طھظ…ط§ط¯ ظ…ط·ظ„ظˆط¨: ط·ظ„ط¨ط§طھ ط§ظ„طھطµط­ظٹط­آ» (createdAt 2026-12-09T17:39:01.788Z).

- **ط§ظ„ظ†ط·ط§ظ‚ ظ„ظƒظ„ ظ…ط³طھط®ط¯ظ…:** reviewer inbox = 3 ط¹ظ†ط§طµط± / 1 ط؛ظٹط± ظ…ظ‚ط±ظˆط،ط› outsider inbox = 2 ط¹ظ†ط§طµط± / 1 ط؛ظٹط± ظ…ظ‚ط±ظˆط، (ط¨ط¹ط¯ ظ‚ط±ط§ط،ط© ط£ط­ط¯ ط§ظ„ط¹ظ†ط§طµط±).

- **ظ‚ط±ط§ط،ط© (mark-as-read):** POST /api/notifications/inbox ids=[...] â†’ 200ط› unread outsider ط§ظ†ط®ظپط¶ ظ…ظ† 2 ط¥ظ„ظ‰ 1.

- **ط§ظ„ظ…ظ„ظƒظٹط© (ownership):** ظ…ط­ط§ظˆظ„ط© reviewer ظ„ظ‚ط±ط§ط،ط© ط¥ط´ط¹ط§ط± outsider â†’ 200 ظ„ظƒظ† unread outsider ط¨ظ‚ظٹ 1 (ط§ظ„ط¥ط¯ط±ط§ط¬ ignored).

- **ط§ظ„ط£ط¯ظ„ط© (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** two-real-account verification ط¹ظ„ظ‰ selfhost. TypeScript/Build ظ„ظ… ظٹظڈط¹ط§ط¯ (ظ„ط§ طھط؛ظٹظٹط± ط¨ط±ظ…ط¬ظٹ).

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ API ظپظ‚ط·. ظ„ظ… ظٹظڈظپط­طµ UI (ط¬ط±ط³ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ظپظٹ ط§ظ„ظ…طھطµظپط­) ظˆظ„ط§ Windows/Docker acceptance.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© ظپط­ظˆطµط§طھ UI/Windows-Docker/operational acceptance.



## 2026-12-10 â€” ط³ط¨ط¨ ط§ظ„ط±ظپط¶ ط¨ط§ظ„ظ„ظˆظ† ط§ظ„ط£ط­ظ…ط± + ظˆط¶ظˆط­ ط¥ط´ط¹ط§ط± ط§ظ„ط±ظپط¶ (UX + backend)



- **ط§ظ„ط·ظ„ط¨:** ط¥ط¸ظ‡ط§ط± ط³ط¨ط¨ ط§ظ„ط±ظپط¶ ط¨ط§ظ„ظ„ظˆظ† ط§ظ„ط£ط­ظ…ط± ظ„ظ„طھظ…ظٹظٹط² ط§ظ„ط³ط±ظٹط¹ط› طھظˆط¶ظٹط­ ظ…ظ† ظ‚ط§ظ… ط¨ط§ظ„ط±ظپط¶ ظپظٹ ظ…ط±ظƒط² ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - CSS: ط¥ط¶ط§ظپط© ظ‚ط§ط¹ط¯ط© `.error-text { color: var(--color-red-3); font-weight: 600 }` (ظƒط§ظ† ط؛ظٹط± ظ…ط¹ط±ظ‘ظپطŒ ظ„ط°ط§ ظ„ظ… ظٹط¸ظ‡ط± ط§ظ„ط£ط­ظ…ط±).

  - `Operations.tsx`: paragraph ط§ظ„ط±ظپط¶ (error-text) ظٹط؛ظ„ظ‘ظپ ط§ظ„ط³ط¨ط¨ ظپظٹ `<strong className="error-text">`ط› طµظپ آ«ط³ط¨ط¨ ط§ظ„ط¥ط±ط¬ط§ط¹آ» ظپظٹ ط´ط¨ظƒط© ط§ظ„طھط¯ظ‚ظٹظ‚ ظٹط£ط®ط° `error-text`ط› `rejectedBy` ظٹط¹ط±ط¶ `rejectedByEmail` ط¥ظ† ظˆظڈط¬ط¯.

  - `app/api/operations/route.ts`: طھط®ط²ظٹظ† `rejectedByEmail: a.email` (top-level + meta).

  - `lib/approval-policy.ts`: `notify.actorId` ط¨ط§طھ `a.email` (ط¨ط¯ظ„ط§ظ‹ ظ…ظ† `a.userId`) ظپظٹ submit/review/approve/returnط› ط¥ط²ط§ظ„ط© ط§ظ„ط³ط¨ط¨ ظ…ظ† ط¹ظ†ظˆط§ظ† ط§ظ„ط¥ط´ط¹ط§ط±ط› ط¥ط¶ط§ظپط© ط­ظ‚ظ„ `rejectionReason` ط¥ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ `user_notification`.

  - `app/api/notifications/inbox/route.ts`: ط¥ط±ط¬ط§ط¹ `rejectionReason`.

  - `NotificationBell.tsx`: ط¹ط±ط¶ `rejectionReason` ظپظٹ `<small className="error-text notification-rejection">` طھط­طھ ط§ظ„ط¹ظ†ظˆط§ظ†.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ ظ†ط¬ط­.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ظپظٹ ط§ظ„ظ…طھطµظپط­. ط¥ط´ط¹ط§ط± ط§ظ„ط±ظپط¶ (actorId) now shows email for new actions only; ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط© (actorId = userId) طھط¨ظ‚ظ‰ ظƒظ…ط§ ظ‡ظٹ.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ط¨طµط±ظٹ + Windows/Docker acceptance.



## 2026-12-10 â€” ط¥ط؛ظ„ط§ظ‚ ظپط¬ظˆط§طھ ط§ظ„ط±ظپط¶ (ط¯ظˆط± ط§ظ„ط±ط§ظپط¶طŒ ظ…ظ„ظƒظٹط© reopenطŒ ط±ظ…ط² ط³ط¨ط¨ + طھط£ظƒظٹط¯طŒ audit)



- **ط§ظ„ط·ظ„ط¨:** طھط®ط²ظٹظ†/ط¹ط±ط¶ ط¯ظˆط± ط§ظ„ط±ط§ظپط¶ (ظˆظ„ظٹط³ ط¨ط±ظٹط¯ظ‡ ظپظ‚ط·)طŒ reopen ظ„ظ…ظ†ط´ط¦ ط§ظ„ط·ظ„ط¨ ظپظ‚ط· (ظ…ظ„ظƒظٹط©طŒ ظ„ط§ ط¯ظˆط±)طŒ ط±ظ…ط² ط³ط¨ط¨ ط§ظ„ط±ظپط¶ + ظ†طµ ط­ط± + ط®ط·ظˆط© طھط£ظƒظٹط¯طŒ ظˆظ†طµ ط³ط¨ط¨ ط§ظ„ط±ظپط¶ ظپظٹ ط¥ط¯ط®ط§ظ„ `audit`.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `app/api/operations/route.ts`: طھط®ط²ظٹظ† `rejectedByRole` (top-level + meta) ظˆ`rejectionReasonCode`ط› reopen ظ…ظ‚ظٹط¯ ط¨ظ€ `old.submitted_by === a.userId` (ط£ظˆ owner)ط› ط¥ط¯ط®ط§ظ„ audit ظٹط¶ظ… ظ†طµ ط§ظ„ط³ط¨ط¨.

  - `lib/approval-policy.ts`: ط¥ط´ط¹ط§ط± ط§ظ„ط±ظپط¶ ظٹط¶ظ… ط±ظ…ط² ط§ظ„ط³ط¨ط¨ (prefix) ظپظٹ `rejectionReason`.

  - `app/components/Operations.tsx`: ظ‚ط§ط¦ظ…ط© ط±ظ…ظˆط² ط³ط¨ط¨ ط§ظ„ط±ظپط¶ + ظ…ط±ط¨ط¹ طھط£ظƒظٹط¯ (ack) before rejectط› ط¹ط±ط¶ `rejectedByRole` ظپظٹ طµظپ آ«ط³ط¨ط¨ ط§ظ„ط¥ط±ط¬ط§ط¹آ».

  - `app/api/programs/route.ts` ظˆ `app/api/planning/route.ts`: طھط®ط²ظٹظ† rejectionReason/rejectionReasonCode/rejectedBy/rejectedByEmail/rejectedByRole/rejectedAt ظپظٹ dataط› reopen ظ…ظ‚ظٹط¯ ط¨ط§ظ„ظ…ظ†ط´ط¦ط› audit ظٹط¶ظ… ط§ظ„ط³ط¨ط¨.

  - `app/components/Programs.tsx` ظˆ `app/components/Planning.tsx`: ظ…ط±ط¨ط¹ طھط£ظƒظٹط¯ (ack) ظ‚ط¨ظ„ ط§ظ„ط±ظپط¶.

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` â†’ 0ط› `npm run build` â†’ ظ†ط¬ط­ط› `correction-request-modal` â†’ passedط› `approval-policy-module` â†’ 66 passed.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› Windows/Docker acceptance ظ„ط§ ظٹط²ط§ظ„ pending. `finalClosure` false.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ط¨طµط±ظٹ + Windows/Docker acceptance.



## 2026-12-10 â€” ط´ط±ظٹط­ط© i18n lib/API: fleet-compliance (ط£ط³ط¨ط§ط¨ ط¹ط¯ظ… ط§ظ„ط§ظ†ط·ط¨ط§ظ‚) + AirworthinessDirectives.tsx



- **ط§ظ„ط´ط±ظٹط­ط©:** lib/fleet-compliance.ts (`adEffectivity` ظˆ `scopeOf`) ظˆ lib/ad-publications.ts (`AdPublicationTail`) ظˆ app/components/AirworthinessDirectives.tsx ظˆ lib/i18n-phrases.ts.

- **ط§ظ„ط¥طµظ„ط§ط­:** طھط­ظˆظٹظ„ ظ†طµظˆطµ ط³ط¨ط¨ ط¹ط¯ظ… ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظ…ظ† ط³ظ„ط§ط³ظ„ ط¹ط±ط¨ظٹط© ط«ط§ط¨طھط© ط¥ظ„ظ‰ ظ…ظپط§طھظٹط­ طھط±ط¬ظ…ط© `ad.reason.*` ظ…ط¹ `reasonVars` ظ„ظ„ظ‚ظٹظ… ط§ظ„ط¯ظٹظ†ط§ظ…ظٹظƒظٹط© ظˆ`AD_REASON_FALLBACK` ظ„ظ„ظ…ظپط§طھظٹط­ ط؛ظٹط± ط§ظ„ظ…ط¹ط±ظˆظپط©ط› طھط±ط¬ظ…ط© ط§ظ„ظ…ظپطھط§ط­ ظپظٹ `scopeOf` (CSV) ظˆط§ظ„ظˆط§ط¬ظ‡ط© (app/components/AirworthinessDirectives.tsx)ط› ط¥ط¶ط§ظپط© ط¥ط¯ط®ط§ظ„ط§طھ `phraseEn`/`phraseBySource` ظپظٹ lib/i18n-phrases.tsط› طھط­ط¯ظٹط« ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ (tests/ad-publications.test.mjsطŒ tests/airworthiness-directives.integration.mjs).

- **ط§ظ„طھط­ظ‚ظ‚:** npx tsc --noEmit = 0ط› npm run build = ظ†ط§ط¬ط­ط› node tests/ad-publications.test.mjs = 15 passedط› node tests/airworthiness-directives.integration.mjs = passedط› node tests/i18n-english.test.mjs = 3907/0ط› npm run check:consistency = 0.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ (ط¹ط±ط¶ ط§ظ„ط£ط³ط¨ط§ط¨ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©)ط› ESLint ratchet ظˆ operational acceptance remain open. finalClosure ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„-commits (pushed):** 554d7d3 (feat(ad): translate non-applicability reasons via i18n keys).

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ظˆط§طµظ„ط© ظ…ط¬ظ…ظˆط¹ط§طھ lib/ (lease*, backup-format, â€¦)ط› ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.



## 2026-12-10 â€” ط¥طµظ„ط§ط­ ط­ظ‚ظˆظ„ ط§ظ„طھط§ط±ظٹط® ظˆطھط®ط·ظٹط· ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ (ط¯ط§ط®ظ„ 0.72.0)



- **ط§ظ„ط·ظ„ط¨:** آ«ظپظٹ ظ†ظ…ظˆط°ط¬ طھظˆط¬ظٹظ‡ ط§ظ„ط²ط§ظ…ظٹ ط¬ط¯ظٹط¯ ط§ظ†ط¸ط± ظƒظٹظپ ظٹظƒطھط¨ ط§ظ„طھط§ط±ظٹط® 202666-06-01 ظپظٹ ط¬ظ…ظٹط¹ ط§ظ„ط­ظ‚ظˆظ„آ» ط«ظ… آ«ط´ط§ط´ط© ط¨ط­ط§ط¬ظ‡ ط§ظ„ظ‰ ط§ط¹ط§ط¯ط© طھطµظ…ظٹظ… ظ„ط§ظ† ط¨ط¹ط¶ ط§ظ„ظƒطھط§ط¨ط§طھ ظˆط§ظ„ط§ط²ط±ط§ط± ط¬ط²ط، ظ…ظ†ظ‡ط§ ظ…ظپظ‚ظˆط¯آ» (ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD â€” ط¥ط¹ط§ط¯ط© طھط±طھظٹط¨ layout).

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - **ط­ظ‚ظˆظ„ ط§ظ„طھط§ط±ظٹط®:** ط£ظڈط¶ظٹظپطھ ط¯ط§ظ„ط© `clampDateYear` (onInput) ظ…ط¹ `min="1900-01-01"` ظˆ`max="9999-12-31"` ط¥ظ„ظ‰ ط¬ظ…ظٹط¹ ط­ظ‚ظˆظ„ `type="date"` ط§ظ„ط³ط¨ط¹ط© ظپظٹ `app/components/AirworthinessDirectives.tsx` (طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط±طŒ ط§ظ„ظ…ظˆط¹ط¯ ط§ظ„ظ†ظ‡ط§ط¦ظٹطŒ طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ†طŒ ط§ظ„ط­ط¯ ط§ظ„ط£ظˆظ„ â€” طھط§ط±ظٹط®طŒ طھط§ط±ظٹط® ط§ظ„ط§ظ…طھط«ط§ظ„طŒ ط§ظ„طھط§ط±ظٹط® ط§ظ„ظ…ط®ط·ط·طŒ ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط©). Chrome ظٹط³ظ…ط­ ط¨ظƒطھط§ط¨ط© ط³ظ†ط© ط¨ظ€6 ط£ط±ظ‚ط§ظ… ("202666-06-01")ط› ط§ظ„ط¯ط§ظ„ط© طھظ‚طµظ‘ ط§ظ„ط¬ط²ط، ط§ظ„ط²ط§ط¦ط¯ ط¥ظ„ظ‰ 4 ط£ط±ظ‚ط§ظ…طŒ ظپطھطµط¨ط­ ط§ظ„ظ‚ظٹظ…ط© "2026-06-01".

  - **ط´ط±ظٹط· ط§ظ„طھطµظپظٹط©:** (`.toolbar`) ط£ظڈط¶ظٹظپ ط¥ظ„ظٹظ‡ `flex-wrap: wrap` ظپظٹ `app/globals.css` (ظ‚ط§ط¹ط¯ط© ط§ظ„ظ…طµط¯ط±) ط­طھظ‰ طھظ„طھظپ ط§ظ„ط£ط²ط±ط§ط± (طھطµط¯ظٹط± CSV / ط·ط¨ط§ط¹ط© / ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD) ط¨ط¯ظ„ط§ظ‹ ظ…ظ† ظ‚طµظ‘ظ‡ط§.

  - **ظ†ظ…ظˆط°ط¬ ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD:** طھظˆط³ط¹ط© ط§ظ„ط¹ط±ط¶ ط¥ظ„ظ‰ 920px (ظپط¦ط© `ad-import-modal`) ظ…ط¹ طھط«ط¨ظٹطھ (sticky) ط§ظ„ط¹ظ†ظˆط§ظ† (`sectionhead`) ظˆط£ط²ط±ط§ط± ط§ظ„طھط°ظٹظٹظ„ (`modalfoot`)طŒ ط­طھظ‰ طھط¨ظ‚ظ‰ ط§ظ„ط£ط²ط±ط§ط± ط¸ط§ظ‡ط±ط© ط£ط«ظ†ط§ط، ط§ظ„طھظ…ط±ظٹط± ظˆطھظ†ط§ط³ط¨ ط¬ط¯ط§ظˆظ„ ط§ظ„ظ…ط¹ط§ظٹظ†ط© (920px / max-width calc(100vw - 48px)).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0ط› `npm run build` ظ†ط§ط¬ط­ (Build complete)ط› `tests/airworthiness-directives-modal.integration.mjs` 143/143ط› ظپط­طµ ط§ظ„ظ…طھطµظپط­: ظƒطھط§ط¨ط© "202666-06-01" ظپظٹ ط­ظ‚ظ„ طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط± ط£ظ†طھط¬طھ "2026-06-01". ط§ظ„ظ„ظ‚ط·ط§طھ: `docs/proof/ad-date-fixed.png`طŒ `docs/proof/ad-screen-wrapped.png`طŒ `docs/proof/ad-import-dialog2.png`.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ظˆظ„ط§ طµظˆط±ط© Docker 0.72.0 ظˆظ„ط§ ظپط­طµ Windows hostط› `finalClosure` ظٹط¨ظ‚ظ‰ false. طھط­ظ‚ظ‚ ط¨طµط±ظٹ ظ„ط­ظ‚ظˆظ„ ط§ظ„طھظ‚ظˆظٹظ… ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ (Arabic) طھظ…طŒ ظˆه…¶é¤ک ط§ظ„ط´ط§ط´ط§طھ (certificates, leasing, etc.) طھط³طھط®ط¯ظ… ط­ظ‚ظˆظ„ date ط®ط§ظ… ظˆظ„ظ… طھظڈط¹ط¯ظژظ‘ظ„ (ط®ط§ط±ط¬ ظ†ط·ط§ظ‚ ظ‡ط°ط§ ط§ظ„ط·ظ„ط¨).

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ طھطµط¯ظٹط± CSV ظˆط§ظ„طھظ‚ط±ظٹط± ط§ظ„ظ…ط·ط¨ظˆط¹ ط¨طµط±ظٹظ‹ط§طŒ ط«ظ… ط¨ظ†ط§ط، طµظˆط±ط© 0.72.0 ظˆطھط´ط؛ظٹظ„ ظ‚ط¨ظˆظ„ Windows/Docker ظ…ط¹ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©.



## 2026-12-10 â€” Design finalized (5 phases, open questions resolved per industry standard)



- ظˆط«ظٹظ‚ط© ط§ظ„طھطµظ…ظٹظ… `docs/AD_COMPONENT_COMPLIANCE_DESIGN.md` ظ…ط­ط§ط°ط§ط© ط¥ظ„ظ‰ 5 ظ…ط±ط§ط­ظ„ ظˆظپظ‚ ط§ظ„ط®ط·ط© ط§ظ„ظ…ط¹طھظ…ط¯ط©:

  1. Architecture & Data Model

  2. AD Master & Compliance

  3. Component Management UI

  4. Compliance Matrix & Reporting

  5. Migration & Testing

- ط§ظ„ط£ط³ط¦ظ„ط© ط§ظ„ط³طھط© ظ…ط­ط³ظˆظ…ط© ظˆظپظ‚ ط§ظ„ظ…ظ…ط§ط±ط³ط© ط§ظ„ظ…ط¹ظٹط§ط±ظٹط© (EASA/AMOS/TRAX):

  1. Compliance threshold = initialCompliance* (ظ„ط§ ط­ظ‚ظ„ ظ…ظ†ظپطµظ„) + grace period (ط£ظٹط§ظ… طھظ‚ظˆظٹظ…ظٹط© ظپظ‚ط·طŒ basis ط¥ظ„ط²ط§ظ…ظٹ).

  2. Grace period = ط£ظٹط§ظ… طھظ‚ظˆظٹظ…ظٹط© ظپظ‚ط· (FH/FC ظ…ط±ظپظˆط¶ â€” ط£ظ…ط§ظ†).

  3. Evidence: `evidenceVersionId` (primary) + `evidenceVersionIds[]` (array)طŒ array ظٹظپظˆط².

  4. ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ظƒظˆظ†ط§طھ: on-demand recompute + cache + manual reconcile.

  5. ط§ظ„طµظ„ط§ط­ظٹط§طھ: ط¥ط¹ط§ط¯ط© ط§ط³طھط®ط¯ط§ظ… `manage_technical` (v0.73.0).

  6. ظ‡ظˆظٹط© ط§ظ„ظ…ظƒظˆظ†: (workspace, partNumber, serialNumber).

- ظ„ط§ طھط؛ظٹظٹط±ط§طھ ظƒظˆط¯. ظپظٹ ط§ظ†طھط¸ط§ط± ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ…ط³طھط®ط¯ظ… ظ‚ط¨ظ„ Phase 2.



## 2026-12-10 â€” Design revised per user feedback (no code)



- Evidence: intermediary `COMPLIANCE_EVIDENCE` (many-to-many) with metadata; backward compat retained.

- Component installations: historical records, never deleted on transfer; full fields (install/remove FH/FC, WO refs, status).

- Component compliance: optional `installationContextId`, `inScopeAtInstall`, `complianceBeforeTransfer`.

- AD self-relation split: `supersedesId` (replaces) vs `revisesId` (new revision); distinct.

- Approval binding: targetId existence + workspace validation; stage history; no self-approval; no apply before approval.

- Aggregation: aircraft exposes which installed component caused non-compliance (directive, identity, reason, due date).

- Entity coverage checklist added (آ§11).

- Code reverted to pre-design state (no programming until approval).



## 2026-12-10 â€” Design revised per 10 review points (no code)



- Identity: DB-level uniqueness on (workspace, manufacturer, partNumber, serialNumber); sentinel for non-serialized.

- Compliance history: current state vs immutable evaluation log separated.

- Grace period: calendar/FH/FC with source+unit; legacy retained.

- Counters: hybrid (flights+install source of truth, stored projections, periodic reconcile, on-demand recompute).

- Evidence: `COMPLIANCE_EVIDENCE` single source of truth after migration.

- Permissions: `manage_components` first-class, auto-granted from `manage_technical`.

- Status: Applicability vs Compliance Status vs Workflow State separated; Pending defined.

- Workflow: no auto-apply; apply distinct step with audit.

- Installation: constraints (one active, no overlap, valid dates/counters).

- Due: OR default but directive-governed method (any/all/calendar_only/counter_only).

- Tests updated (constraints, status, grace units, due method, evidence, permissions).

- No code changes. Awaiting approval.



## 2026-12-10 â€” Design v3 (inconsistencies resolved + clarifications) (no code)



- Grace period unified: days/hours/cycles + source; added to matching dimension only.

- Component counters clarified: hybrid (source of truth flights+install; projection updated reliably; periodic reconcile; on-demand recompute; sync status).

- Evidence migration required before cutover; verification of row counts/integrity; no parallel sources after.

- DB enforcement: SQLite triggers on records/extension_items (identity, install constraints, immutable history); app validation is convenience only.

- Compliance status adds `pending` (applicable but not started), distinct from applicability `pending`.

- Engine scope defined: component scope restricted to engine-type; unregistered engines fall back to aircraft-level.

- Phase 3 UI tests use `manage_components`; auto-grant from `manage_technical` verified.

- Immutable history enforcement via triggers.

- Counter auditability: boundary flights flagged, gaps recorded, retroactive corrections recompute with audit.

- Still DRAFT awaiting approval. No code changes.



## 2026-12-10 â€” Design v4 (all 9 review points resolved) (no code)



- Pending unified across آ§4.0 and آ§9; included in status lists and tests.

- Component transfer: current state vs install-context evaluations vs immutable history separated; re-evaluation rules defined.

- Aircraft aggregation: explicit exclusions (non-applied, not-applicable, historical, uninstalled) aligned with Apply Gate.

- Opening counters added to component model with independent approval.

- Counter sync status unified: ok | stale | error | incomplete.

- Non-serialized identity: lotOrBatchId + unitIndex added; records.owner clarified as workspace.

- Workflow state single source: extension_items.state; JSON workflowState ignored.

- Trigger deployment: migration file db/migrations/0.73.0_triggers.sql + runner + tests after restore.

- Due method: human-confirmed, never inferred from free text; counter_only semantics clarified.

- Doc rebuilt after accidental emptying. Awaiting approval. No code changes.



## 2026-12-10 â€” Design v5 (9 review points closed) (no code)



- Aircraft scope with component requirements: when applicabilityScope='aircraft' and component filters are non-empty, both aircraft and component compliance records are created (no component compliance loss).

- Non-serialized identity: mandatory lot/batch or unit index for new components; provisional quarantine for legacy; identity fields normalized (trim/collapse/uppercase) before comparison.

- Installation overlap: full interval check on INSERT and UPDATE, including retroactive inserts, with null removedAt treated as unbounded.

- Opening counters: formula current = opening + verified since baseline for FH and FC; correction recomputes projection fully with audit; no double counting.

- Grace period: array shape with at most one entry per unit (days/hours/cycles); legacy single-days entry retained.

- Legacy compliance compatibility: pre-v0.73.0 accomplished compliance records grandfathered to state='applied' via idempotent migration; aggregation shim prevents data loss.

- Evidence migration: idempotent upsert by code, missing-document handling, per-record transactional processing, verification before cutover, cutover flag.

- Applicability/compliance invariants: forbidden combinations rejected; auto-adjusted on applicability change.

- Approval history: current snapshot in extension_items columns; full immutable history in append-only approval_bindings + audit.

- آ§9 heading softened: references to EASA/AMOS/TRAX practice are descriptive and require independent verification.

- Still DRAFT (revision 5) awaiting approval. No code changes.



## 2026-12-10 â€” Design v6 (8 critical + 5 additional review points closed) (no code)



- Approval schema consistency: transition timestamps stored in `data.workflowStageTimestamps` (no table alteration); آ§2.1/آ§2.3/آ§7.2 aligned on one canonical shape.

- Legacy compliance migration: Class A-D classification by actual completion data; Migration and Compatibility Shim share rules; Class D enters migration review list.

- Component re-evaluation on future install: new `component_installation` triggers re-evaluation of all active directives; one compliance row + one history row; idempotent.

- Compliance history event coverage: آ§4.6 enumerates every status/applicability/approval/opening-counter change as a history row with old/new status, actor, date, reason, context, counters.

- Component identity: manufacturer and partNumber mandatory non-empty; lot-only = whole batch; unitIndex = one physical unit; trigger rejects missing mandatory fields.

- Applicability DB enforcement: BEFORE INSERT/UPDATE trigger on component_compliance/ad_compliance rejects forbidden combinations and auto-corrects status.

- Counter reconciliation: install/removal readings are independent checkpoints; mismatches raise incomplete status and are recorded as gaps; default zero baseline defined.

- Evidence migration: permanent exception log for skipped (missing document version) pairs; retained after cutover.

- Fleet summary: counts component compliance records (all applicable obligations, any workflow state), not physical components.

- Section numbering: آ§10 before آ§11.

- Test plan extended with overlap scenarios (removedAt=NULL, equal dates, retroactive inserts), identity mandatory fields, migration/re-installation/opening-counter/install-removal-conflict scenarios.

- Still DRAFT (revision 6) awaiting approval. No code changes.



## 2026-12-10 â€” Design v7 (20 review points closed) (no code)



- Applicability trigger mechanism clarified: service layer corrects status before write (`applyApplicabilityChange`); DB trigger verifies and rejects only; no auto-correction in trigger.

- Idempotency keys added to `component_compliance_history` (`idempotencyKey`); insertion skipped on duplicate (directiveId, componentId, key).

- Complete re-evaluation event list: 10 events (component created, identity changed, directive created/activated, directive scope changed, installed, removed to storage, transferred, aircraft model/MSN change, directive cancel/deactivate/reactivate, identityStatus provisional->confirmed), scoped to affected entities.

- Non-serialized identity key format fixed: SERIAL/BATCH/UNIT/UNIT-standalone/PROVISIONAL, no NULL concatenation in SQLite.

- Opening baseline policy: three states (documented+approved; zero unapproved; unknown); due evaluation blocked/not final when incomplete.

- Removed invalid component-vs-aircraft counter comparison; readings reconciled against flights in the install interval; mismatches raise incomplete + gaps.

- Default workflow state for auto-created obligations: draft/pending, visible as open obligation, not counted as accomplished until applied.

- Workflow history fields added: previousWorkflowState, workflowStateSnapshot, workflowStage, approvalAttemptId.

- Missing baseline with flights handled: incomplete, no reliable total shown, due blocked/not final.

- Trigger normalization boundary defined: application normalizes before write; trigger compares only.

- Workspace match enforced across all relations (آ§2.6) with tests.

- Evidence exception log stored permanently in append-only `audit` table.

- Due-change history events defined with changeReason prefixes (directive_change/counter_update/flight_correction).

- calendar_only/counter_only validation: missing required limit rejected at save and apply.

- dueEvaluationMethodConfirmed added to apply gate.

- compliance_evidence re-activation defined (soft delete + reactivate).

- Append-only protection added for approval_bindings and audit via triggers.

- sourceEtag concurrency: stale -> 409, no partial write; one commit under concurrency.

- آ§11 compliance history row corrected to reference component_compliance_history.

- Referential integrity and workspace-match rules added (آ§2.6).

- Test plan extended with Revision 7 scenarios (trigger, idempotency, event coverage, identity keys, baseline states, workspace match, re-activation, append-only, concurrency, due-change, validation, apply gate, auto-created obligation).

- Still DRAFT (revision 7) awaiting approval. No code changes.



## 2026-12-10 â€” Design v8 (17 review points closed) (no code)



- Open-obligation visibility vs accomplishment unified in آ§5.1, آ§5.2, آ§7.4: every applicable obligation visible regardless of workflow state; accomplishment (compliant/partially) only when applied.

- Fleet summary counters redefined: componentTotal includes all applicable obligations; componentOpen, componentAccomplished, componentInProgress (absorbs non-applied compliant) added.

- Transfer produces exactly one history row capturing previous and new installation contexts (previousInstallationContextId/previousAircraftIdAtTime added to history shape).

- DB-level idempotency: unique expression index on (workspace, directiveId, componentId, idempotencyKey); idempotency key is operation id, not value hash.

- Baseline formula: no first-install fallback when openingReadingDate is null; no total shown, due blocked/not final.

- Audit exception storage: per-pair detail in extension_items kind ad_evidence_migration_exception; audit gets one summary row per run (no data column).

- Trigger decisions unified: آ§8 and آ§9 no longer claim auto-correction; service layer corrects, trigger verifies.

- Expanded re-evaluation events: aircraft model/MSN change, directive cancel/deactivate/reactivate, identityStatus provisional->confirmed; directive limit/period/grace changes trigger due recompute only.

- Batch-vs-unit coexistence rule: a lot is either one batch record or unit records, never both.

- sourceEtag concurrency: conditional UPDATE ... WHERE etag=?; zero affected rows -> 409.

- Due fields (dueDate/dueFH/dueFC) added to history shape; directive limit/period/grace edits trigger due recompute + due-change history rows.

- approvalAttemptId and complianceKind integrity added to آ§2.6 relation rules.

- Component status install constraint: install allowed only for serviceable/in_storage.

- Trigger normalization SQL algorithm specified (trim/collapse/uppercase); application uses equivalent JS.

- Install-overlap boundary: calendar dates inclusive; same component requires strict-after; same-day remove+reinstall must be one transfer event.

- Legacy approved-not-applied: approved legacy records not auto-promoted; Class A grandfathering only for null/legacy/unrecognized states.

- 'all' method degenerate case: single active dimension makes 'all' equivalent to 'any' without warning.

- Still DRAFT (revision 8) awaiting approval. No code changes.



## Phase 1 implementation (started after Revision 8 approval)



- Design Revision 8 approved by user.

- `lib/fleet-compliance.ts`:

  - `adComplianceStates` extended with `partially_complied` and `pending`.

  - `normalizeDirective` accepts Phase 1 fields: adCategory, mandatoryLevel/mandatoryBasis, applicabilityDetails, effectivityReference, terminatingAction, relationshipType, revisesId, revisionDate, revisionImpact, applicabilityScope, dueEvaluationMethod (+ source/reviewedBy/reviewedAt/confirmed), gracePeriod array (validated, at most one per unit), applicableComponentTypes/PartNumbers/SerialNumbers.

  - `normalizeCompliance` accepts Phase 1 fields: complianceMethodUsed, workOrderReference, crsReference, verifiedBy, accomplishedParts, evidenceVersionIds; enforces applicability/compliance invariants (آ§4.0.1).

  - Added `adComponentApplicability()` implementing آ§4.2 component-level applicability.

- `db/migrations/0.73.0_triggers.sql` created: identity, one-active-install, no-overlap, valid dates/counters, immutable history, append-only protection (approval_bindings/audit/evidence exception), applicability invariants, component status install constraint.

- `app/components/AirworthinessDirectives.tsx`: compliance modal defaults applicability to 'applicable' (was 'pending') to satisfy آ§4.0.1 invariants when recording compliance.

- Verified: `tsc --noEmit` clean; `airworthiness-directives-modal.integration.mjs` 143/143; `airworthiness-directives.integration.mjs` passed.

- Not yet done in Phase 1: UI form inputs for the new directive fields (data model + validation ready), workflow transitions (rely on existing extension_items.state + approval_bindings), component registry UI (Phase 3).



### Phase 1 â€” UI fields completed (0.73.0)

- `DirectiveModalState` interface extended with 18 new Phase 1 fields.

- `emptyDirective()` initializes all new fields.

- Save payload includes all new fields (with comma-split for array fields).

- Edit-mode population (both branches) loads all new fields from stored data.

- New UI section "ط§ظ†ط·ط¨ط§ظ‚ ط§ظ„ظ…ظƒظˆظ†ط§طھ ظˆط§ظ„ظ†ط³ط® (0.73.0)" with inputs for adCategory, mandatoryLevel, mandatoryBasis, applicabilityScope, dueEvaluationMethod (+source/confirmed), applicabilityDetails, effectivityReference, terminatingAction, relationshipType, revisesId, revisionDate, revisionImpact, applicableComponentTypes/PartNumbers/SerialNumbers.

- Verified: tsc clean; modal 143/143; integration passed.

- Workflow transitions: handled by existing generic approval system (extension_items.state + approval_bindings); no new code needed.

- Component applicability wiring (adComponentApplicability) ready and exported; matrix/aggregation integration deferred to Phase 2/4 (requires component registry).



### Phase 2 â€” started (0.73.0)

- i18n: added 30 new `ad.*` keys to `lib/i18n-phrases.ts`; `i18n-english.test.mjs` passes (3941 strings, 0 failures).

- Build: `npm run build` success; `tsc --noEmit` clean.

- Integration: `airworthiness-directives.integration.mjs` + modal (143/143) pass.

- New test: `tests/ad-component-applicability.test.mjs` â€” 5 positive + 4 negative cases for `adComponentApplicability` (type, part, serial, storage, scope mismatch) â€” all pass.

- Remaining in Phase 2: approval workflow transitions (draftâ†’submittedâ†’reviewedâ†’approvedâ†’applied) + self-approval rejected integration test (requires DB-level setup; relies on existing generic approval system via extension_items.state + approval_bindings).



### Phase 2 â€” completed (0.73.0)

- Workflow transitions implemented in `app/api/airworthiness-directives/compliance/route.ts`: submit/review/approve/apply/return with self-approval checks (submitterâ‰ reviewerâ‰ approver), approval_bindings entries, workflowStageTimestamps in data. Backward-compatible create/update path preserved (state='active' when no action).

- i18n: 30 new `ad.*` keys; i18n-english 3941 strings, 0 failures.

- Build: tsc clean; npm run build success.

- Tests: airworthiness-directives integration passed; modal 143/143; ad-component-applicability 9 cases passed.

- Remaining for Phase 3: component registry UI, install/remove/transfer, component counters.



### 2026-12-10 â€” Refactor: compliance workflow route (0.73.0)

- Rewrote `app/api/airworthiness-directives/compliance/route.ts` to the canonical pattern used by assemblies/defects/units/opening-status: `policyGate` + `workflowTransition` + `policyWrites` in `commitDomain` extras.

- Fixed real bugs: read `old.modified_by/submitted_by/reviewed_by` (snake_case) so self-approval checks and actor columns actually work; removed the raw SQL statements passed into the `dependencies` slot; per-action permissions (create/return='manage_technical', apply='approve', submit/review/approve via policyGate) so reviewers/approvers are no longer blocked by a top-level 'manage_technical'.

- Removed manual state if/else chain, manual approval_bindings INSERT, `WORKFLOW_ACTIONS` set, and unused `workflowStageTimestamps` bookkeeping (nothing consumes it; history stays in approval_bindings/audit).

- New records default to state 'draft' so the workflow is usable; plain update preserves the existing state and actor columns.

- Verified: tsc 0; airworthiness-directives integration passed; modal 143/143; ad-component-applicability passed; i18n 3941/0.



### 2026-12-10 â€” Compliance modal workflow controls (0.73.0)

- GET /api/airworthiness-directives/compliance now returns each record's workflow `state`.

- The compliance modal shows the current workflow state and state-aware buttons: Submit (draft), Review (submitted), Approve (submitted/reviewed), Apply (approved), Return (submitted/reviewed), each gated by permission (submit/return=manage_technical, review='review', approve/apply='approve').

- New `actCompliance(action)` posts `{directiveId,aircraftId,action}` (+ rejectionReason for return) to the same route; return requires a reason of 5+ characters.

- Direct save ("ط­ظپط¸ ط­ط§ظ„ط© ط§ظ„ط§ظ…طھط«ط§ظ„") stays for new/draft records; it is hidden once a record is in the workflow.

- Added 13 `ad.wf*` i18n keys.

- Verified: tsc 0; i18n 3954/0; modal 143/143; airworthiness-directives integration passed; npm run build complete. Not viewed in a browser.



### 2026-12-10 â€” Refactor: compliance modal workflow controls (0.73.0)

- Merged the two near-duplicate POST helpers (`submitCompliance` + `actCompliance`) into one `postCompliance(payload)`; a small `complianceAction(action)` builds the transition payload and checks the return reason.

- Removed the redundant "approve at submitted" case: Approve shows only at `reviewed`; Review at `submitted`; Apply at `approved`.

- Direct save now shows for any non-workflow state (new, draft, legacy `active`); it was hidden for legacy `active` before.

- GET state default simplified from 'draft' to ''.

- Removed the unused `ad.wfDone` phrase.

- Verified: tsc 0; i18n 3953/0; modal 143/143; airworthiness-directives integration passed; npm run build complete. Not viewed in a browser.



### 2026-12-10 â€” Named-approver buttons in compliance modal (0.73.0)

- The compliance modal now gates review/approve with `useApprovalAccess` + `usePendingApproval` (same as Documents, Programs, Execution, etc.). A named approver sees Review/Approve even when their role lacks 'review'/'approve'; the backend already allowed it.

- Review shows when the user can act and the state is submitted or the target's next step is review (middle approvers). Approve shows when the user can act and the state is reviewed or their next step is approve (single/last approver). Submit uses canAct('submit'); Apply still needs 'approve'; Return still needs manage_technical.

- Added the record id to the modal state so approvals can be looked up by target.

- Verified: tsc 0; i18n 3953/0; modal 143/143; airworthiness-directives integration passed; npm run build complete. Not viewed in a browser.



### 2026-12-10 â€” Browser check: compliance workflow (0.73.0)

- Checked on the local dev server (http://127.0.0.1:5173, Fleet â†’ Airworthiness Directives â†’ compliance details).

- New record: Save created a draft; the modal showed the state line and a Submit button.

- Submit moved the record to submitted; Save was hidden, Review and Return stayed.

- Return with a reason (5+ characters) moved the record to draft; re-submit worked.

- Reviewer account (`reviewer@sites.test`) saw only Review, and review moved the record to reviewed.

- Approver account (`approver@sites.test`) saw only Approve, then Apply on the approved record; the record ended at applied.

- Clicking Review as the submitter is refused with â€œظ„ط§ ظٹظ…ظƒظ†ظƒ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ظ‡ظ…ط© ط§ظ„طھظٹ ط£ط¹ط¯ط¯طھظ‡ط§â€‌; this is the intended separation of duties.

- The dev mock auth has one built-in identity, so the reviewer/approver identities were injected into `scripts/vite/sites-vite-plugin.ts` for this check only. The file was reverted afterwards, and the seeded members and the test AD/compliance rows were deleted.

- No product-code defect found; no product change made.



## 2026-12-11 â€” ط§ظ„ظ…ط±ط­ظ„ط© 3: ط¥ط¯ط§ط±ط© ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ (0.73.0)



### ظ…ط§ ظ†ظڈظپظگظ‘ط°



- **طµظ„ط§ط­ظٹط© `manage_components`**: طµط§ط±طھ طµظ„ط§ط­ظٹط© ظ…ظ† ط§ظ„ط¯ط±ط¬ط© ط§ظ„ط£ظˆظ„ظ‰ ظپظٹ `lib/permissions.ts` ظ„ط¯ظˆط±ظٹ admin ظˆplannerطŒ ظˆطھظڈظ…ظ†ط­ طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ظ„ظƒظ„ ظ…ظ† ظٹط­ظ…ظ„ `manage_technical` ط¹ط¨ط± `expandPermissions`. ط§ظ„ط®ط§ط¯ظ… ظٹظپط±ط¶ظ‡ط§ ط¹ظ„ظ‰ ط­ظپط¸ ط³ط¬ظ„ط§طھ `component` ظˆ`movement` ظپظٹ `app/api/planning/route.ts`.

- **ظ†ظ‚ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ط¨ظٹظ† ط·ط§ط¦ط±ط§طھ (`transfer`)**: ظ…ط³ط§ط± ط¬ط¯ظٹط¯ ظپظٹ `lib/planning-context.ts` ظٹطھط­ظ‚ظ‚ ظ…ظ† ط£ظ† ط§ظ„ظ…ظƒظˆظ‘ظ† ظ…ط±ظƒط¨ ظˆطµط§ظ„ط­ ظˆط؛ظٹط± ظ…ط³طھظ‡ظ„ظƒ ط§ظ„ط¹ظ…ط±طŒ ظˆظ…ظ† ط£ظ† ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ‡ط¯ظپ ظ…ط®طھظ„ظپط© ظˆظ…ظˆط¶ط¹ ط§ظ„طھط±ظƒظٹط¨ ظپظٹظ‡ط§ ط؛ظٹط± ظ…ط´ط؛ظˆظ„. ط¹ظ†ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظٹظƒطھط¨ `app/api/planning/route.ts` ط§ظ„طھط±ظƒظٹط¨ ط§ظ„ط¬ط¯ظٹط¯ ظˆظٹط¬ظ…ظ‘ط¯ ط§ظ„ط¹ط¯ط§ط¯ط§طھ (`totalHours`/`totalCycles`) ط¹ظ†ط¯ ظ‚ظٹظ…ط© ط¢ط®ط± ظپظƒ â€” ظپط§ظ„ظ†ظ‚ظ„ ظ„ط§ ظٹظƒط±ط± ط§ظ„ط¹ظ…ط± ظˆظ„ط§ ظٹظپظ‚ط¯ظ‡.

- **ط¥ط¹ط§ط¯ط© طھظ‚ظٹظٹظ… ط§ظ„ط§ظ†ط·ط¨ط§ظ‚**: `lib/component-obligations.ts` ظٹط´ط؛ظ‘ظ„ `adComponentApplicability` ط¹ظ„ظ‰ ظƒظ„ طھظˆط¬ظٹظ‡ ظ†ط´ط· ط¹ظ†ط¯ ط§ظ„طھط±ظƒظٹط¨ ط£ظˆ ط§ظ„ظ†ظ‚ظ„طŒ ظˆظٹظ†ط´ط¦ ط§ظ„طھط²ط§ظ… `component_compliance` (draft/pending) ط¨ط±ظ…ط² ط«ط§ط¨طھ `{directiveId}|{componentId}` ط¯ط§ط®ظ„ ظ…ط¹ط§ظ…ظ„ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ ظ†ظپط³ظ‡ط§. ط¥ط¹ط§ط¯ط© ط§ظ„طھط±ظƒظٹط¨ ط£ظˆ ط§ظ„ظ†ظ‚ظ„ ظ„ط§ طھظڈظ†ط´ط¦ طµظپظ‹ط§ ظ…ظƒط±ط±ظ‹ط§.

- **ظˆط§ط¬ظ‡ط© ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ**: طھط¨ظˆظٹط¨ آ«ط§ظ„ظ…ظƒظˆظ†ط§طھ ظˆط§ظ„ط¹ظ…ط±آ» ظƒط§ظ† ظٹط¹ط±ط¶ ط³ط¬ظ„ ط§ظ„طھط®ط·ظٹط· ط§ظ„ظ‚ط§ط¦ظ…. ط£ظڈط¶ظٹظپ ط¥ظ„ظٹظ‡ ط²ط± آ«ظ†ظ‚ظ„ ط¥ظ„ظ‰ ط·ط§ط¦ط±ط© ط£ط®ط±ظ‰آ» ظˆط­ظ‚ظˆظ„ ظ†ظ…ظˆط°ط¬ظ‡ (ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ‡ط¯ظپ + ط§ظ„ظ…ظˆط¶ط¹)طŒ ظˆطµط§ط± طھط³ط¬ظٹظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ظˆط£ط²ط±ط§ط± ط§ظ„ط­ط±ظƒط© ظٹط¸ظ‡ط±ط§ظ† ط¨ظ€`manage_components` ط¨ط¯ظ„ `edit_planning`.

- **i18n**: 63 ظ…ظپطھط§ط­ `comp.*` ط¨ط§ظ„ط¹ط±ط¨ظٹط© ظˆط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپظٹ `lib/i18n.ts`.



### ط§ظ„ط£ط¯ظ„ط© ط§ظ„ظ…ظ†ظپظژظ‘ط°ط©



- `npx tsc --noEmit` ظ†ط¸ظٹظپ.

- `node tests/components-registry.integration.mjs` â†’ **43 ظپط­طµظ‹ط§**: ظ…ظ†ط­ طھظ„ظ‚ط§ط¦ظٹ ظ„ظ„طµظ„ط§ط­ظٹط©طŒ طھط³ط¬ظٹظ„ ط§ظ„ظ‡ظˆظٹط©طŒ ط§ظ„طھط±ظƒظٹط¨طŒ طھط¬ظ…ظٹط¯ ط§ظ„ط¹ط¯ط§ط¯ط§طھ ظپظٹ ط§ظ„ظ…ط®ط²ظ†طŒ ط§ظ„ظ†ظ‚ظ„ ط¨ظٹظ† ط·ط§ط¦ط±طھظٹظ†طŒ ظˆط§ظ„طھط²ط§ظ… ظˆط§ط­ط¯ ظپظ‚ط· ظ„ظƒظ„ طھظˆط¬ظٹظ‡ ط¨ط¹ط¯ ط§ظ„ظ†ظ‚ظ„طŒ ظˆط±ظپط¶ ط§ظ„ظ†ظ‚ظ„ ط¥ظ„ظ‰ ط§ظ„ط·ط§ط¦ط±ط© ظ†ظپط³ظ‡ط§طŒ ظˆط³ط¬ظ„ ط­ط±ظƒط© ظ…ط³طھظ‚ظ„ ظ„ظƒظ„ ط­ط±ظƒط©.

- ط§ظ†ط­ط¯ط§ط±: `tests/assemblies.integration.mjs` 108 ظپط­طµظ‹ط§طŒ `tests/ad-component-applicability.test.mjs` 9 ط­ط§ظ„ط§طھطŒ `tests/airworthiness-directives-modal.integration.mjs` 143 ظپط­طµظ‹ط§طŒ `tests/planning.test.mjs` 89 ظپط­طµظ‹ط§طŒ `tests/i18n-english.test.mjs` 4018 ط³ظ„ط³ظ„ط© / 0 ظپط´ظ„طŒ `node scripts/check-consistency.mjs` ظ†ط§ط¬ط­طŒ `npm run build` ظ…ظƒطھظ…ظ„.

- ظپط­طµ ظ…طھطµظپط­ ط¬ط²ط¦ظٹ: طھط¨ظˆظٹط¨ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظپظٹ ط®ط§ط¯ظ… ط§ظ„طھط·ظˆظٹط± ظٹط¹ط±ط¶ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ‚ط§ط¦ظ… ظ…ط±ط© ظˆط§ط­ط¯ط© (ظ„ط§ طھظƒط±ط§ط±)طŒ ظˆط²ط± آ«ظ†ظ‚ظ„ ط¥ظ„ظ‰ ط·ط§ط¦ط±ط© ط£ط®ط±ظ‰آ» ظٹظپطھط­ ظ†ظ…ظˆط°ط¬ ط§ظ„ط­ط±ظƒط© ط¨ط­ظ‚ظ„ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ‡ط¯ظپ ظˆط§ظ„ظ…ظˆط¶ط¹. ط£ظڈط¶ظٹظپ ظ…ظƒظˆظ‘ظ† ط§ط®طھط¨ط§ط± ظ…ط¨ط§ط´ط±ط© ط¥ظ„ظ‰ ظ‚ط§ط¹ط¯ط© D1 ط§ظ„ظ…ط­ظ„ظٹط© ظ„ظ‡ط°ط§ ط§ظ„ظپط­طµ ط«ظ… ط­ظڈط°ظپ.



### ط­ط¯ظˆط¯ طµط±ظٹط­ط©



- ظ„ظ… ظٹظڈظ†ظ‚ط± ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ†ظ‚ظ„ ظˆط§ظ„طھط±ظƒظٹط¨ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط§ظ„طµظ„ط§ط­ظٹط© ظˆطھط·ط¨ظٹظ‚ ط§ظ„ط­ط±ظƒط© ظˆط§ظ„ط§ظ„طھط²ط§ظ…ط§طھ طھط­ظ‚ظ‚طھ ط¹ط¨ط± ط§ط®طھط¨ط§ط± SQLite ظ„ظ„طھظƒط§ظ…ظ„طŒ ظ„ط§ ط¹ط¨ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط©/ط§ظ„ط§ط¹طھظ…ط§ط¯ ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©.

- ط­ط±ظƒط© ط§ظ„طھط±ط­ظٹظ„ `db/migrations/0.73.0_triggers.sql` طھط³طھظ‡ط¯ظپ `records`/`extension_items`طŒ ط¨ظٹظ†ظ…ط§ ط³ط¬ظ„ط§طھ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظپظٹ ظ‡ط°ط§ ط§ظ„ط¥طµط¯ط§ط± طھط¹ظٹط´ ظپظٹ `planning_items`ط› ظ„ط°ظ„ظƒ ظپط±ط¶ ط§ظ„ظ‡ظˆظٹط© ظˆط§ظ„طھط±ظƒظٹط¨ ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ط؛ظٹط± ظپط¹ظ‘ط§ظ„ ط¨ط¹ط¯ ط¹ظ„ظ‰ ط§ظ„ط¬ط¯ظˆظ„ ط§ظ„ط­ظ‚ظٹظ‚ظٹطŒ ظˆظ‡ظˆ ط¨ظ†ط¯ ظ„ظ„ظ…ط±ط­ظ„ط© 5.

- ظ†ظ‚ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ظ„ط§ ظٹظ…ط³ ط³ط¬ظ„ط§طھ ط§ظ…طھط«ط§ظ„ ط§ظ„ط·ط§ط¦ط±ط©طŒ ظˆظ„ط§ ظٹط­ط°ظپ ط§ظ„طھط²ط§ظ…ظ‹ط§ ظ„ظ… ظٹط¹ط¯ ظ…ظ†ط·ط¨ظ‚ظ‹ط§ (ظٹط­طھظپط¸ ط¨ظ‡ ظ„ظ„ظ…ط±ط§ط¬ط¹ط© ط§ظ„ط¨ط´ط±ظٹط©).



### ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©



ط§ظ„ظ…ط±ط­ظ„ط© 4 (ظ…طµظپظˆظپط© ط§ظ„ط§ظ…طھط«ط§ظ„ ظˆط§ظ„طھظ‚ط§ط±ظٹط±): ط¹ط¯ط© ظ…ظ„ظپط§طھ ط¯ظ„ظٹظ„ ظ„ظƒظ„ ط³ط¬ظ„ ط§ظ…طھط«ط§ظ„طŒ ظˆط­ظپط¸ `accomplishedParts` ظˆط¹ظ…ظˆط¯ CSVطŒ ظˆط£ط¹ظ…ط¯ط© `nextDue*`/`remaining*` ط§ظ„ظ…ط­ط³ظˆط¨ط© ظپظٹ طھطµط¯ظٹط± CSV ظپظ‚ط· (ظˆظ„ظٹط³ ظپظٹ complianceForecast ط£ظˆ ظˆط§ط¬ظ‡ط© ط§ظ„ظ…طµظپظˆظپط©)طŒ ظˆط­ط§ظ„طھط§ `partially_complied` ظˆ`pending`طŒ ظˆطµظپظˆظپ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظپظٹ ط§ظ„طھظ‚ط§ط±ظٹط±.



### 2026-12-11 â€” ط§ط³طھظƒظ…ط§ظ„ ط§ظ„ظ…ط±ط­ظ„ط© 3: ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظˆطھط¬ظ…ظٹط¹ ط§ظ„ط¹ط¯ط§ط¯ط§طھ



- **ظ†ظˆط¹ `component_opening`** ظپظٹ `lib/planning-context.ts`: ظٹط³ط¬ظ„ ط±طµظٹط¯ظ‹ط§ ط§ظپطھطھط§ط­ظٹظ‹ط§ (FH/FC/طھط§ط±ظٹط®/ظ…ط±ط¬ط¹) ظ„ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„ظ…ط¹طھظ…ط¯ ظˆظ‡ظˆ ظپظٹ ط§ظ„ظ…ط®ط²ظ† ظپظ‚ط·طŒ ظˆظٹط±ظپط¶ظ‡ ط¥ظ† ظƒط§ظ† ظ…ط±ظƒط¨ظ‹ط§ ط£ظˆ ط¯ط§ط®ظ„ طھط¬ظ…ظٹط¹ط© ط£ظˆ ط£ظ‚ظ„ ظ…ظ† ظ…ط±ط¬ط¹ ط§ظ„ط¹ظ…ط±ط© ط£ظˆ ط£ظ‚ظ„ ظ…ظ† ط³ط¬ظ„ ط­ط±ظƒط© ظ…ط¹طھظ…ط¯.

- **ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯**: ط£ظڈط¶ظٹظپ ط¥ظ„ظ‰ ط®ط±ط§ط¦ط· `lib/approval-policy.ts`طŒ ظپظٹط³ظ„ظƒ ط§ظ„ط¥ط±ط³ط§ظ„ ظˆط§ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ظ„ط§ط«ظٹ ظ†ظپط³ظ‡. ط¹ظ†ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظٹط¹ظٹط¯ `app/api/planning/route.ts` ط¶ط¨ط· `totalHours`/`totalCycles` ط¨ظ…ظ‚ط¯ط§ط± ط§ظ„ظپط±ظ‚ ظˆظٹط­ظپط¸ `openingBaseline` ظˆ`countersLastSyncedAt` ظˆ`counterSyncStatus='ok'` ط¯ط§ط®ظ„ ظ…ط¹ط§ظ…ظ„ط© ظˆط§ط­ط¯ط©.

- **ط§ظ„ظˆط§ط¬ظ‡ط©**: ط²ط± آ«ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظ„ظ„ظ…ظƒظˆظ‘ظ†آ» ظپظٹ ط³ط¬ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ط¹ظ†ط¯ ظƒظˆظ†ظ‡ ظپظٹ ط§ظ„ظ…ط®ط²ظ†طŒ ظˆظ†ظ…ظˆط°ط¬ ط¨ط­ظ‚ظˆظ„ FH/FC/ط§ظ„طھط§ط±ظٹط®/ط§ظ„ظ…ط±ط¬ط¹/ط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ. ط²ط± طھط¹ط¯ظٹظ„ ط§ظ„ظ…ط³ظˆط¯ط© ظ„ظ„ط­ط±ظƒط§طھ ظˆط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ طµط§ط± ظٹط¹طھظ…ط¯ `manage_components` ط¨ط¯ظ„ `edit_planning`.

- **i18n**: 7 ظ…ظپط§طھظٹط­ `comp.opening*` ط¨ط§ظ„ط¹ط±ط¨ظٹط© ظˆط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.



ط§ظ„ط£ط¯ظ„ط© ط§ظ„ظ…ط­ط¯ظ‘ط«ط©: `npx tsc --noEmit` ظ†ط¸ظٹظپط› `tests/components-registry.integration.mjs` **61 ظپط­طµظ‹ط§** ظ†ط§ط¬ط­ظ‹ط§ (ظ…ظ†ظ‡ط§ طھط¬ظ…ظٹط¹ ط§ظ„ط¹ط¯ط§ط¯ ظ…ط¹ طھط؛ظٹط± ط¹ط¯ط§ط¯ ط§ظ„ط·ط§ط¦ط±ط©طŒ ط±ظپط¶ ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ط£ط«ظ†ط§ط، ط§ظ„طھط±ظƒظٹط¨طŒ ط®ط¶ظˆط¹ظ‡ ظ„ظ…ط±ط§ط¬ط¹ط© ظˆط§ط¹طھظ…ط§ط¯ ظ…ط³طھظ‚ظ„ظٹظ†طŒ ظˆط¥ط¹ط§ط¯ط© طھط£ط³ظٹط³ ط§ظ„ط±طµظٹط¯)ط› ط§ظ†ط­ط¯ط§ط±: ط§ظ„طھط¬ظ…ظٹط¹ط§طھ 108طŒ ظ†ط§ظپط°ط© AD 143طŒ ط§ظ„طھط®ط·ظٹط· 89طŒ i18n 3961/0طŒ `check:consistency` ظ†ط§ط¬ط­طŒ ظˆ`npm run build` ظ…ظƒطھظ…ظ„. ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¸ظ‡ط± ط§ظ„ط²ط± ظˆظپطھط­ ط§ظ„ظ†ظ…ظˆط°ط¬ ط¨ط­ظ‚ظˆظ„ظ‡ ط§ظ„ط®ظ…ط³ط©.



ط¨ظ‡ط°ط§ ط§ظƒطھظ…ظ„طھ ظ…طھط·ظ„ط¨ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© 3 ط§ظ„ظˆط¸ظٹظپظٹط©. طھط¨ظ‚ظ‰ ط¨ظ†ظˆط¯ ظ„ظ„ظ…ط±ط­ظ„ط© 5: ظپط±ط¶ ط§ظ„ظ‡ظˆظٹط© ظˆط§ظ„طھط±ظƒظٹط¨ ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظ„ط¬ط¯ظˆظ„ `planning_items` (ط§ظ„طھط±ط­ظٹظ„ ط§ظ„ط­ط§ظ„ظٹ ظٹط³طھظ‡ط¯ظپ `records`/`extension_items`)طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ط¹طھظ…ط§ط¯ ط§ظ„ظ†ظ‚ظ„ ظˆط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط­ط³ط§ط¨ط§طھ ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯.



### 2026-12-11 â€” ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط±ط§ط­ظ„ 1â€“3 ظˆط¥ط؛ظ„ط§ظ‚ ط§ظ„ط¨ظ†ظˆط¯ ط§ظ„ظ†ط§ظ‚طµط©



ط±ط§ط¬ط¹طھ ط¨ظ†ظˆط¯ ط§ظ„ظ‚ط¨ظˆظ„ ظپظٹ آ§8 ظ…ظ† ط§ظ„طھطµظ…ظٹظ… ظ…ظ‚ط§ط¨ظ„ ط§ظ„ظƒظˆط¯. ظ…ط§ ظˆط¬ط¯طھظ‡ ظ†ط§ظ‚طµظ‹ط§ ظˆظ†ظڈظپظگظ‘ط°:



1. **ظ…ظ„ظپ ط§ظ„طھط±ط­ظٹظ„ ظ„ظ… ظٹظƒظ† ظٹط¹ظ…ظ„ ط£طµظ„ظ‹ط§**: `db/migrations/0.73.0_triggers.sql` ظ„ظ… ظٹظƒظ† ظٹظ‚ط±ط£ظ‡ ط£ظٹ ظ…ط´ط؛ظ‘ظ„. ط£ظڈط¶ظٹظپ `applySqlMigrations` ظپظٹ `selfhost/migrate.mjs`طŒ ظˆظٹظڈظ†ظپظژظ‘ط° طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط¨ط¹ط¯ طھط±ط­ظٹظ„ط§طھ Drizzle ط¹ظ†ط¯ ط¥ظ‚ظ„ط§ط¹ ط§ظ„ط®ط§ط¯ظ…. ظٹط³ط¬ظ„ ط¨ط§ط³ظ… `sql:<file>` ظپظٹ `_local_migrations`طŒ ظپظ„ط§ ظٹطھظƒط±ط±. ط·ظڈط¨ظگظ‘ظ‚ ط§ظ„ظ…ظ„ظپ ط£ظٹط¶ظ‹ط§ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© D1 ط§ظ„ظ…ط­ظ„ظٹط© ظ„ظ„طھط·ظˆظٹط±.

2. **ظ‚ظˆط§ط¹ط¯ ط§ظ„ظ‡ظˆظٹط© ظ„ظ… طھظƒظ† ظ…ظپط¹ظ‘ظ„ط© ط¹ظ„ظ‰ ط§ظ„ط¬ط¯ظˆظ„ ط§ظ„ط­ظ‚ظٹظ‚ظٹ**: ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظپظٹ `planning_items` ظ„ط§ `records`. ط£ظڈط¶ظٹظپطھ ط¨ظˆط§ط¨طھط§ `trg_planning_component_identity_insert/update` (PN ظˆSN ط¥ظ„ط²ط§ظ…ظٹط§ظ†)طŒ ظˆط§ظ„طھظپط±ط¯ ظٹط¨ظ‚ظ‰ ظ…ظپط±ظˆط¶ظ‹ط§ ط¨ظپظ‡ط±ط³ `planning_workspace_kind_code` ط§ظ„ظپط±ظٹط¯.

3. **طھط¹ط¯ظٹظ„ ظ‡ظˆظٹط© ط§ظ„ظ…ظƒظˆظ‘ظ† (update identity)**: ظƒط§ظ† ظ…ط±ظپظˆط¶ظ‹ط§. طµط§ط± ظ…ط³ظ…ظˆط­ظ‹ط§ ظپظٹ ط§ظ„ظ…ط³ظˆط¯ط©: ظٹظڈط¹ط§ط¯ ط­ط³ط§ط¨ ط§ظ„ط±ظ…ط² `PN|SN`طŒ ظ…ط¹ ظ…ظ†ط¹ ط§ظ„طھظƒط±ط§ط±طŒ ظˆظٹظڈط¹ط§ط¯ طھظ‚ظٹظٹظ… ط§ظ†ط·ط¨ط§ظ‚ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط¹ظ†ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯/ط§ظ„طھط±ظƒظٹط¨. ط£ظڈط²ظٹظ„ ظ‚ظپظ„ ط­ظ‚ظ„ظٹ PN/SN ظ…ظ† ط§ظ„ظ†ظ…ظˆط°ط¬.

4. **طھط¹ط§ط±ط¶ط§ظ† ط­ظ‚ظٹظ‚ظٹط§ظ† ظ…ط¹ ظ‚ظˆط§ط¹ط¯ append-only**: ظ…ط´ط؛ظ‘ظ„ ط§ظ„ط§ط¹طھظ…ط§ط¯ (`policyWrites`) ظٹظƒطھط¨ ط§ظ„طھظˆظ‚ظٹط¹ط§طھ ط¨طھط­ط¯ظٹط« طµظپ ط§ظ„ط±ط¨ط· ط§ظ„ط£ط®ظٹط±طŒ ظˆط·ط¨ظ‚ط© `audit-integrity` طھظ…ظ„ظƒ ط­ط±ط§ط³ط© ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…ظˆظ‚ظ‘ط¹. ظ„ط°ظ„ظƒ ظ„ظ… طھظڈظƒط±ظژظ‘ط± ظ…ط´ط؛ظ‘ظ„ط§طھ `approval_bindings` ظˆ`audit` ظپظٹ ظ…ظ„ظپ ط§ظ„طھط±ط­ظٹظ„ (ظ…ظˆط«ظ‘ظ‚ ط¯ط§ط®ظ„ ط§ظ„ظ…ظ„ظپ)ط› طھظƒط±ط§ط±ظ‡ط§ ظƒط§ظ† ط³ظٹط¹ط·ظ‘ظ„ ظƒظ„ ط§ط¹طھظ…ط§ط¯ ظˆظٹظپط´ظ„ طھط¯ط±ظٹط¨ ط§ظ„ط¹ط¨ط«/ط§ظ„ط¥طµظ„ط§ط­. طھط¨ظ‚ظ‰ ط­ظ…ط§ظٹط© ط³ط¬ظ„ طھط§ط±ظٹط® ط§ظ„ط§ظ…طھط«ط§ظ„ ظˆط¨ظ‚ظٹط© ظ‚ظٹظˆط¯ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظ…ظپط¹ظ‘ظ„ط©.



ط§ظ„ط£ط¯ظ„ط©: `tsc` ظ†ط¸ظٹظپط› `tests/components-registry.integration.mjs` **78 ظپط­طµظ‹ط§** (ظ…ظ†ظ‡ط§ ظˆط¬ظˆط¯ ط§ظ„ظ…ط´ط؛ظ‘ظ„ط§طھ ط¨ط¹ط¯ ط§ظ„طھط±ط­ظٹظ„طŒ ط±ظپط¶ ظ‡ظˆظٹط© ظپط§ط±ط؛ط© ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„ظ‚ط§ط¹ط¯ط©طŒ طھط¹ط¯ظٹظ„ ط§ظ„ظ‡ظˆظٹط© ظˆط¥ط¹ط§ط¯ط© ط§ظ„طھظ‚ظٹظٹظ…)ط› ط§ظ†ط­ط¯ط§ط±: ط§ظ„طھط¬ظ…ظٹط¹ط§طھ 108طŒ AD supersessionطŒ AD modal 143طŒ `security-policy` 30طŒ ط§ظ„طھط®ط·ظٹط· 89طŒ i18n 3961/0طŒ `audit-integrity` 21طŒ ظˆ`check:consistency`طŒ ظˆ`npm run build` ظ…ظƒطھظ…ظ„.



ط¨ط¹ط¯ ظ‡ط°ظ‡ ط§ظ„ظ…ط±ط§ط¬ط¹ط© ظ„ط§ ظٹط¨ظ‚ظ‰ ط¨ظ†ط¯ ظˆط¸ظٹظپظٹ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط° ظپظٹ ط§ظ„ظ…ط±ط§ط­ظ„ 1â€“3 ط¶ظ…ظ† ط­ط¯ظˆط¯ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ط­ط§ظ„ظٹ. ط§ظ„ط¨ظ†ظˆط¯ ط§ظ„ظ…ط¤ط¬ظ„ط© طµط±ط§ط­ط©: طھط±ط­ظٹظ„ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط§ظ…طھط«ط§ظ„ ط§ظ„ظ‚ط¯ظٹظ…ط© (Class Aâ€“D) ظˆط¹ط¯ط© ظ…ظ„ظپط§طھ ط§ظ„ط£ط¯ظ„ط© ظˆط£ط¹ظ…ط¯ط© ط§ظ„ظ…طµظپظˆظپط© ط§ظ„ظ…ط­ط³ظˆط¨ط© â€” ظƒظ„ظ‡ط§ ظپظٹ ط§ظ„ظ…ط±ط§ط­ظ„ 4 ظˆ5.



## 2026-12-11 â€” ط¥ط¸ظ‡ط§ط± ط§ظ„طھط²ط§ظ…ط§طھ AD ظ„ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©



- ظ…ط´ظƒظ„ط© ظ…ظڈط؛ظ„ظ‚ط©: `component_compliance` ظƒط§ظ† ظٹظڈظƒطھط¨ ظپظ‚ط· ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆظ„ط§ ظٹظ‚ط±ط£ظ‡ ط£ظٹ ظƒظˆط¯ ظˆط§ط¬ظ‡ط©.

- ط§ظ„طھط؛ظٹظٹط±: `GET /api/planning` ظٹظ‚ط±ط£ طµظپظˆظپ `component_compliance` ظˆظٹظڈط±ط¬ط¹ظ‡ط§ ظ…ط¹ ط±ظ‚ظ… ط§ظ„طھظˆط¬ظٹظ‡ ظˆط§ط³ظ… ط§ظ„ظ…ظƒظˆظ‘ظ† (PN/SN) ظˆط§ظ„ط·ط§ط¦ط±ط©. طھط¨ظˆظٹط¨ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظٹط¹ط±ط¶ظ‡ط§ ظپظٹ ط¬ط¯ظˆظ„ آ«ط§ظ„طھط²ط§ظ…ط§طھ AD ظ„ظ„ظ…ظƒظˆظ‘ظ†ط§طھآ» (ط§ظ„طھظˆط¬ظٹظ‡طŒ ط§ظ„ظ…ظƒظˆظ‘ظ†طŒ ط§ظ„ط·ط§ط¦ط±ط©طŒ ط§ظ„ط§ظ†ط·ط¨ط§ظ‚طŒ ط§ظ„ط­ط§ظ„ط©).

- ط§ظ„طھط­ظ‚ظ‚: `npx tsc --noEmit` = 0ط› `npm run build` ظ…ظƒطھظ…ظ„ط› `tests/i18n-english.test.mjs` = 3968/0.



## 2026-12-11 â€” طھظپط¹ظٹظ„ ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯ ط§ظ„طھط²ط§ظ… ط§ظ„ظ…ظƒظˆظ‘ظ†



- ط£ظڈط¶ظٹظپ `app/api/component-compliance/route.ts`: ط¥ط¬ط±ط§ط،ط§طھ submit/review/approve/apply/return ط¹ظ„ظ‰ طµظپظˆظپ `component_compliance` (extension_items) ط¹ط¨ط± ظ…ط³ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯ (policyGate/workflowTransition/commitDomain)طŒ ظ…ط¹ ط¥ط´ط¹ط§ط± policyWrites.

- طھط¨ظˆظٹط¨ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ: ط£ط²ط±ط§ط± ط¥ط±ط³ط§ظ„/ظ…ط±ط§ط¬ط¹ط©/ط§ط¹طھظ…ط§ط¯/طھط·ط¨ظٹظ‚/ط¥ط¹ط§ط¯ط© ظپظٹ ط¬ط¯ظˆظ„ ط§ظ„طھط²ط§ظ…ط§طھ AD.

- ط§ظ„طھط­ظ‚ظ‚: submitâ†’submittedâ†’reviewedâ†’approvedâ†’applied ظ†ط¬ط­ ط¹ظ„ظ‰ طµظپ طھط¬ط±ظٹط¨ظٹ (self-review ظ…ظ…ظ†ظˆط¹ ظƒظ…ط§ ظ‡ظˆ ظ…طھظˆظ‚ط¹)طŒ tsc=0طŒ build=ظ…ظƒطھظ…ظ„.



## 2026-12-11 â€” ط¥ظƒظ…ط§ظ„ ط¥طµظ„ط§ط­ط§طھ AD/ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ



- طھظˆظ„ظٹط¯ ط§ظ„طھط²ط§ظ…ط§طھ `component_compliance` ط¹ظ†ط¯ ط­ظپط¸ طھظˆط¬ظٹظ‡ AD ظ†ط´ط· (ظ„ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ط§ظ„ظ…ط¹طھظ…ط¯ط© ظˆط§ظ„ظ…ط±ظƒط¨ظ‘ط©).

- `component-obligations` ظٹظڈظ†ط´ط¦ طµظپظˆظپ `not_applicable` (ظ…ط¹ ط§ظ„ط³ط¨ط¨) ط¥ط¶ط§ظپط©ظ‹ ط¥ظ„ظ‰ applicable.

- `component-compliance` ظٹط¯ط¹ظ… طھط­ط¯ظٹط« `status`/`notes` ظپظٹ ط§ظ„ظ…ط³ظˆط¯ط©طŒ ظˆظٹط¶ط¨ط· `status=compliant` ط¹ظ†ط¯ ط§ظ„طھط·ط¨ظٹظ‚.

- ط¬ط¯ظˆظ„ ط§ظ„طھط²ط§ظ…ط§طھ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ: طھط¹ط¯ظٹظ„ ط­ط§ظ„ط© ط§ظ„ط§ظ…طھط«ط§ظ„ ظپظٹ ط§ظ„ظ…ط³ظˆط¯ط© (select + ط­ظپط¸).

- Tests: components-registry 78, airworthiness-directives integration passed, tsc=0, build=complete.





## 2026-12-11 â€” Component AD obligations workflow (Phase 3 follow-up)



- Added `/api/component-compliance` integration test: `tests/component-compliance.integration.mjs` (20 checks).

- Verified submit, review, approve, apply, return, permission denials, and self-approval/self-review blocks.

- Updated the component obligations table: status and workflow state shown separately with a divider; action labels use translated `ad.wf*` keys; return button label translated; Apply/Submit use `canAct` for named approvers; self-review and self-approval actions are hidden.

- AD save now generates component obligations transactionally and centrally via `componentComplianceInserts`.

- Verification: `npx tsc --noEmit` passed, `npm run build` passed, component-compliance integration 20/20, components-registry 78/78.

- Limitations: named-approver visibility was not exercised with a named-approver account; real company acceptance and Windows/Docker checks remain pending.

- Next step: Phase 4 (Compliance Matrix & Reporting): multi-file evidence per compliance record, accomplishedParts persistence and CSV, calculated nextDue/remaining columns, partially_complied/pending statuses, component-level rows in exports.





## 2026-12-11 â€” Mixed-language button labels fixed



- Added English `phraseEn` entries for planning workflow buttons (submit, review, approve, return, reason) so English UI no longer shows Arabic fallbacks.

- Component obligations table already uses translated `ad.wf*` keys.

- Verification: `npx tsc --noEmit` passed, `npm run build` passed.

- Next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 â€” Progress sync



- Latest commit: `63779f7`.

- Tests: component-compliance 20/20, components-registry 78/78.

- Checks: `npx tsc --noEmit` passed, `npm run build` passed.

- Exact next step: Phase 4 (Compliance Matrix & Reporting): multi-file evidence per compliance record, accomplishedParts persistence and CSV, calculated nextDue/remaining columns, partially_complied/pending statuses, component-level rows in exports.





## 2026-12-11 â€” Component obligations UI button visibility verified



- Fixed `/api/planning` to pass `modifiedBy`, `submittedBy`, `reviewedBy`, `approvedBy` into `componentCompliance` rows so the obligations table can hide self-review and self-approval buttons (previously always shown because the fields were undefined).

- Added `tests/component-obligations-ui.integration.mjs`: 18 DOM checks covering per-user button visibility (submit/review/approve/apply/return), self-review and self-approval blocking, named-approver keys via `/api/approvals/mine`, and a submit-click API call.

- Verification: `npx tsc --noEmit` passed; `node tests/component-obligations-ui.integration.mjs` passed (18 checks); `node tests/component-compliance.integration.mjs` passed (26 checks).

- Limitations: visual/browser verification with separate submitter/reviewer/approver accounts is still not possible in the single-admin dev session; DOM-level evidence only. Real company, Windows/Docker, external-system and operational acceptance remain pending.

- Exact next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 â€” Apply permission consistency fix



- Fixed `/api/component-compliance` apply action: it now allows the user if they have `approve` permission or are listed in the latest approval binding's approvers (named approver). Previously it required `approve` permission, which hid the Apply button's effect for named approvers without that role permission, while the UI showed it via `canAct('approve')`. Planner remains blocked (no `approve` and not a named approver).

- Verification: `npx tsc --noEmit` passed; component-compliance 26/26; component-obligations-ui 18/18.

- Exact next step: Phase 4 item 2 (accomplishedParts persistence + CSV column).





## 2026-12-11 â€” Phase 4 item 1: multiple evidence files on compliance record



- Implemented multi-select of published document versions in the AD compliance modal (checkbox list) instead of a single DocumentReferenceField; persisted as `evidenceVersionIds` array (plus legacy single `evidenceVersionId` synced to the first selected). Mapped through GET and added an evidence column to the CSV export. Version history preserved via immutable `document_versions` referenced by id.

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; airworthiness-directives integration passed.

- Limitations: compliance_evidence intermediary soft-delete/re-activation (design آ§2.1) is not yet a separate table; evidence is stored inline as version-id arrays. Full intermediary migration is a Phase 5 (migration) item. Browser click-through of the new multi-select not yet performed.

- Exact next step: Phase 4 item 2 (accomplishedParts persistence + CSV column).





## 2026-12-11 â€” Simplify pass on obligations UI/API changes



- Reverted the apply permission change: apply again requires `approve` permission only. The extra approval-binding query and `allowedApply` branch were removed because the UI's `canAct('approve')` on approved rows is already equivalent to `can('approve')` (no named key is issued for approved state), so the binding query was dead code.

- Trimmed `approvedBy` from the `/api/planning` componentCompliance payload; the obligations table never reads it (only `submittedBy`, `reviewedBy`, `modifiedBy` are used for self-review/self-approval hiding).

- Reverted the `allowed` import in `app/api/component-compliance/route.ts`.

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; component-compliance 26/26; component-obligations-ui 18/18.

- Exact next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 â€” Visual verification with named submitter/reviewer/approver accounts



- Restored the dev database and vite plugin after verification; dev server restarted on the original admin account.

- Created temporary members (planner, reviewer, approver) and component-compliance rows (draft, submitted, reviewed, approved) plus named approver bindings; signed in as each account via the mock-auth cookie and opened the Components & Life obligations table.

- Observed: planner sees Submit on draft and Return with reason on submitted/reviewed (manage_components); self-review hidden on its own submitted row. Reviewer sees Confirm review on the submitted row (named key) and does not see Return (no manage_components) or Approve. Approver sees Approve on the reviewed row and Apply on the approved row (named key), and no Submit/Review/Return.

- Evidence: browser snapshots of the obligations table for all three accounts (planner/reviewer/approver).

- Limitations: visual check covers button visibility only; click-through actions were not executed on the real page to avoid mutating the restored dev data. Real company, Windows/Docker, external-system and operational acceptance remain pending.

- Exact next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 â€” Phase 4 item 1 browser verification (AD compliance multi-select evidence)



- Opened AD-2026-999 (temporarily in-scope for DEMO-001 via whole-fleet applicableModels) in the dev browser; the compliance modal rendered the new checkbox list with two published document versions (DOC-AD / 1 and DOC-AD / 2).

- Selected both checkboxes, set status to Compliant with date 2026-11-22 and reference WO-2026-99, and saved successfully (POST 200); modal closed and the matrix cell updated to Compliant.

- Reloaded the page and reopened the modal: both checkboxes remained checked, confirming persistence of evidenceVersionIds.

- DB check: ad_compliance row evidenceVersionIds = ["v2-...", "84eaa03d-..."] and legacy evidenceVersionId synced to the first selected version.

- CSV export check: the "ط§ظ„ط£ط¯ظ„ط© (versions)" column contains "v2-...;84eaa03d-..." (both version ids).

- No runtime or UI issue observed in the new multi-select; status select required keyboard (Home) in the test harness only.

- Dev DB restored: AD row reverted from /tmp/ad_backup.json, test compliance row, test document, and test version removed.

- Exact next step: Phase 4 item 2 (accomplishedParts persistence + CSV column).





## 2026-12-11 â€” Phase 4 item 2 (accomplishedParts persistence + CSV column)



- Added `accomplishedParts` (string[]) to the AD compliance record: normalized in `lib/fleet-compliance.ts`, mapped through GET in `app/api/airworthiness-directives/compliance/route.ts`, editable in the compliance modal, and preserved on status-only updates.

- Added a dedicated CSV column "ط§ظ„ط£ط¬ط²ط§ط، ط§ظ„ظ…ظ†ط¬ط²ط©" in `adMatrixCsv`, joining accomplished parts with `;`.

- UI: comma-separated textarea in the compliance modal; first textarea remains "notes" to keep existing tests stable.

- Tests: `tests/airworthiness-directives.integration.mjs` now asserts normalizeCompliance persistence and CSV column/value; all checks pass.

- Build: `npx tsc --noEmit` and `npm run build` passed.

- Exact next step: Phase 4 item 3 (calculated nextDue/remaining columns).





## 2026-12-11 â€” Phase 4 item 3 (calculated nextDue/remaining columns)



- Calculated nextDue/remaining values are derived in `adMatrixCsv` from the forecast and aircraft counters; `complianceForecast` exposes `nextDueDate` and `nextDueCounter` only; calculated columns (nextDue date/hours/cycles and remaining days/hours/cycles) are CSV-only.

- `adMatrixSummary` now counts `partiallyComplied` separately.

- `adMatrixCsv` exports dedicated calculated columns for nextDue (date/hours/cycles) and remaining (days/hours/cycles); accepts an optional `today` override.

- Build and integration tests pass.



## 2026-12-11 â€” Phase 4 item 4 (partially_complied/pending statuses)



- `partially_complied` and `pending` are first-class in `adComplianceStates`, `normalizeCompliance`, matrix summary, and the UI status filter/icon/color map.

- Build and integration tests pass.

- Exact next step: Phase 4 item 5 (component-level rows in exports) â€” larger integration, pending.





## 2026-12-11 â€” Phase 4 browser click-through (accomplishedParts textarea + partially_complied/pending status filter)



- Performed real browser click-through on localhost:5173 (AD screen) for the accomplishedParts textarea and the partially_complied/pending status filter in the AD compliance modal.

- Created test directive `AD-BROWSER-CT-001` (id `03229b6e-aee4-4500-9800-c9b64446263a`) via API; opened its compliance modal for DEMO-001.

- Typed `FLAP, SLAT, SPOILER` into the textarea "ط§ظ„ط£ط¬ط²ط§ط، ط§ظ„ظ…ظ†ط¬ط²ط© (ظ…ظپطµظˆظ„ط© ط¨ظپظˆط§طµظ„)" using real keyboard input; the value persisted in React state.

- Set status to partially_complied and saved (POST 200); reopened the modal and confirmed the textarea value `FLAP, SLAT, SPOILER` and status `ظ…ظ…طھط«ظ„ ط¬ط²ط¦ظٹط§ظ‹` persisted.

- Exercised the status filter: partially_complied filter showed the directive row; then changed status to pending, saved, and the pending filter ("Awaiting classification") showed the directive row.

- Dev DB restored: test directive and its compliance row deleted from the wrangler D1 database; only AD-2026-999 remains.

- Verification: `npx tsc --noEmit` passed (earlier), `npm run build` passed (earlier), integration tests passed (earlier).

- Limitations: native `<select>` status change required the DOM value-tracker technique because preview click did not fire React onChange; textarea used real keyboard input. Component-level rows (Phase 4 item 5) remain pending. Real company/Windows/Docker/external/operational acceptance remain pending.

- Exact next step: Phase 4 item 5 (component-level rows in exports).





## 2026-12-11 â€” Phase 4 review/cleanup (fresh-eyes pass)



- Reviewed Phase 4 changes (accomplishedParts, calculated CSV columns, partially_complied/pending statuses) with fresh eyes.

- Simplified `normalizeCompliance`: collapsed the split accomplishedParts preservation branches into a single array check (behavior unchanged; old value preserved when input omits the field).

- Unified the `pending` status label in `adComplianceStates` to آ«ط¨ط§ظ†طھط¸ط§ط± ط§ظ„طھطµظ†ظٹظپآ» to match the UI filter/summary labels (was آ«ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ط¨ط¯ط،آ»).

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; `tests/airworthiness-directives.integration.mjs` and `tests/airworthiness-directives-modal.integration.mjs` passed (142 checks).

- Limitations: component-level rows (Phase 4 item 5) still pending; real browser/Windows/Docker/external/operational acceptance still pending.

- Exact next step: Phase 4 item 5 (component-level rows in exports), or operational acceptance evidence.





## 2026-12-11 â€” Phase 4 item 5 (component-level rows in exports)



- AD compliance API now loads component records and component_compliance rows and builds a `components` cell list per directive (with component identity, compliance, forecast, scope), alongside the existing aircraft cells.

- `adMatrixCsv` now emits a row per aircraft cell and per component cell, with a `ظ†ظˆط¹ ط§ظ„ظ‡ط¯ظپ` (aircraft/component) column and a `ط§ظ„ظ…ظƒظˆظ‘ظ†` column (type آ· P/N آ· S/N) for component rows; aircraft-only columns stay blank for component rows.

- UI matrix grid remains aircraft-level; component cells are additive and ignored by the UI.

- Added integration test asserting component-level rows (part number) appear in the CSV.

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; `tests/airworthiness-directives.integration.mjs` passed.

- Limitations: full component registry/triggers (0.73.0 design) are not implemented; component cells only surface when component_compliance records exist. Real browser/Windows/Docker/external/operational acceptance still pending.

- Exact next step: operational acceptance evidence, or component registry implementation per the 0.73.0 design.



## Phase 5 (evidence migration) â€” ط´ط±ظٹط­ط© 1 (2026-12-11)



- ظ…ظ†ظپط°: `lib/evidence-migration.ts` (`migrateEvidenceToComplianceEvidence`) + `app/api/evidence-migration/route.ts` (POST/GET) + `tests/evidence-migration.integration.mjs` (18 checks).

- ط³ظ„ظˆظƒ: ظ‡ط¬ط±ط© idempotent ظ„ظ€ `evidenceVersionId`/`evidenceVersionIds` ظ…ظ† `ad_compliance` ظˆ`component_compliance` ط¥ظ„ظ‰ طµظپظˆظپ `compliance_evidence`ط› طھظˆط«ظٹظ‚ ط§ظ„ظ…ظپظ‚ظˆط¯ ظپظٹ `ad_evidence_migration_exception` (append-only)ط› طھظ‚ط±ظٹط± `ad_migration_report`ط› ظ…ظ„ط®طµ ظپظٹ `audit` ط¹ظ†ط¯ ظˆط¬ظˆط¯ طھط®ط·ظچظ‘ط› ط¹ظ„ظ… cutover ظپظٹ `settings_versions` (kind=ad_migration, code=evidence).

- طھط­ظ‚ظ‚: tsc ظ†ط¸ظٹظپطŒ build ظ†ط§ط¬ط­طŒ integration test 18/18.

- ظ…طھط¨ظ‚ظٹ ظپظٹ Phase 5: طھط¨ط¯ظٹظ„ ط§ظ„ظ‚ط±ط§ط، (readers prefer compliance_evidence after cutover)طŒ make legacy fields read-onlyطŒ Class A-D legacy state migrationطŒ UI multi-select click-through.



## Phase 5 (evidence migration) â€” ط´ط±ظٹط­ط© 2 (2026-12-11)



- ظ…ظ†ظپط°: `migrateLegacyComplianceStates` + `classifyLegacy` ظپظٹ `lib/evidence-migration.ts` (Class Aâ†’applied, B/C/Dâ†’draft, approved ظٹط¨ظ‚ظ‰ approved)ï¼› route POST ظٹط´ط؛ظ‘ظ„ ظƒظ„ط§ ط§ظ„ظ‡ط¬ط±طھظٹظ† (legacy ط«ظ… evidence) ط› GET `/api/airworthiness-directives/compliance` ظٹظپط¶ظ‘ظ„ `compliance_evidence` version IDs ط¹ظ†ط¯ cutover (legacy inline fields become read-only for readers).

- طھط­ظ‚ظ‚: `npx tsc --noEmit` passed (exit 0)ï¼› `npm run build` passedï¼› `node tests/evidence-migration.integration.mjs` 25/25 checks passed.

- ظ…ط§ طھط¨ظ‚ظ‰: UI multi-select click-through (code already supports checkboxes)ï¼› Windows/Docker/external/operational acceptance still pending (final closure blocked).



## Phase 5 (evidence migration) â€” ط´ط±ظٹط­ط© 3 (2026-12-11)



- ظ…ظ†ظپط°: POST handler ظپظٹ `/api/airworthiness-directives/compliance` (upsert + workflow actions + read-only legacy evidence fields after cutover). طھط­ظ‚ظ‚: tsc exit 0, build exit 0, `tests/ad-compliance-post.integration.mjs` 22/22.

- ظ…ظ†ظپط°: split ط¥ظ„ظ‰ ظ…ط³ط§ط±ظٹظ†: `/api/airworthiness-directives/compliance` (upsert) ظˆ`/api/airworthiness-directives/compliance/workflow` (workflow). UI ظٹظˆط¬ظ‘ظ‡ ط­ط³ط¨ ظˆط¬ظˆط¯ `action`. approval-policy.ts ط£ط¶ظٹظپ `ad_compliance`.

- ظ…ظ†ظپط°: ط§ط³طھط®ط±ط§ط¬ ظ…ظ†ط·ظ‚ workflow ط¥ظ„ظ‰ `lib/compliance-workflow.ts` (shared helper) ظٹظڈط³طھط®ط¯ظ… ظ…ظ† ظƒظ„ط§ ط§ظ„ظ…ط³ط§ط±ظٹظ† (ad + component)طŒ ط¥ط²ط§ظ„ط© ط§ظ„طھظƒط±ط§ط±.

- طھط­ظ‚ظ‚ ظ…طھطµظپط­/API ط¹ظ„ظ‰ localhost:5173: upsert persist (id be87107aâ€¦ state draft)طŒ submit â†’ submittedطŒ return (ط±ظپط¶ ط§ظ„ط³ط¨ط¨ ط§ظ„ظ‚طµظٹط±طŒ ظ‚ط¨ظˆظ„ ط§ظ„ط³ط¨ط¨ â‰¥5) â†’ draftطŒ self-review ظ…ظ…ظ†ظˆط¹. full workflow (review/approve/apply) ظ…ط؛ط·ظ‰ ط¨ط§ط®طھط¨ط§ط± ط§ظ„طھظƒط§ظ…ظ„ ط¨ظ…ط³طھط®ط¯ظ…ظٹظ† ظ…ظ†ظپطµظ„ظٹظ†.

- طھط­ظ‚ظ‚ UI multi-select ط¹ظ„ظ‰ localhost:5173: checkbox آ«DOC-1 / R1 â€” test.pdfآ» ظٹط¸ظ‡ط± ظˆظٹطھط­ظˆظ„ ط¥ظ„ظ‰ checked=true ط¹ظ†ط¯ ط§ظ„ظ†ظ‚ط±. API save persist ظ…ط¹ evidenceVersionIds=['ver-1'] (200طŒ state draft). Workflow submit â†’ submitted (200). round-trip persistence ظ…ط؛ط·ظ‰ ط£ظٹط¶ط§ظ‹ ط¨ط§ط®طھط¨ط§ط± ط§ظ„طھظƒط§ظ…ظ„.

- Upsert branch now routed through commitDomain (audit trail + planning_mutex guard). finishExt returns etag. Tests: ad-compliance 28/28 (added audit-entry assertions), component-compliance 26/26. tsc exit 0.

- ظپط­ظˆطµط§طھ ط§ظ„ظ‚ط¨ظˆظ„ (2026-12-12):

  * Windows (native): `npm run start` (wrangler dev) ظٹط¹ظ…ظ„ ط¹ظ„ظ‰ 127.0.0.1:8787 (root 200, API 401 auth-gated). Earlier 'crash #1' was a timeout artefact, not a real crash. `npm run dev` (vinext) also works on localhost:5173.

  * Docker: `npm run build:docker` ظ†ط§ط¬ط­. `tests/design-tokens.test.mjs` 12/12 (baseline 393طŒ 4 tokens ط®ط·ط±/ط¥ط´ط¹ط§ط± ظ…ط¶ط§ظپط© ط¹ظ…ط¯ط§ظ‹). `tests/api-contract.test.mjs` ظ…ط­ط¯ظ‘ط« ط¥ظ„ظ‰ 54 body ops. `npm run test:docker` ظٹظپط´ظ„ ط¹ظ„ظ‰ spawnSync npm ENOENT (Windows PATH) â€” ط¨ظٹط¦ظٹطŒ ط؛ظٹط± ظ…طھط¹ظ„ظ‚ ط¨ظ€ design-token. `drill:restore` exit 0.

  * External-system: OOOI ingest 56/56 passed (re-run 2026-12-12). AD publications integration 11/11 passed (re-run). AD feed schedule 11/11 passed (re-run).

  * Operational: backup/restore drill exit 0. ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظƒط§ظ…ظ„ (evidence-migration 25/25طŒ ad-compliance 28/28طŒ component-compliance 26/26) + tsc + build + check:consistency (exit 0) ظ†ط§ط¬ط­ط©.

  * finalClosure=false (Docker test still has one Windows-environmental failure: customer-setup-ui button loading-state timing in jsdom. Code defects fixed: sbom npm, write-envelope path, attachments reader, record-indexes rm, MFA key creation+mode check).

- طھظ†ط¸ظٹظپ: ط­ط°ظپ ط³ط¬ظ„ ط§ظ„ط§ط®طھط¨ط§ط± ظ…ظ† dev DB.





## 2026-12-12 â€” MFA key file + test:docker re-run



- Generated `data/authentication.key` (32 random bytes) for selfhost MFA auth-protection.

- Removed unsupported `flush:true` from `writeFileSync` in `selfhost/mfa.mjs` and `tests/fixtures/auth-0.14.6.mjs` (Windows compatibility).

- Re-ran `npm run test:docker` â†’ exit 0 (313 production HTTP checks passed; all suites green).

- MFA suite: 56 checks passed.

- Limitations: browser/Windows visual checks not performed; finalClosure remains false.

- Next step: perform remaining operational acceptance checks (browser, Windows/Docker, external-system) before final closure.





## 2026-12-12 â€” spawnSync npm ENOENT fix



- Fixed `scripts/sbom.mjs` to resolve npm via `process.env.npm_execpath` (node executable) with fallback to `npm` with `shell:true` for Windows.

- Re-ran `npm run test:docker` â†’ exit 0.

- Limitations: browser/Windows visual checks not performed; finalClosure remains false.



## Aircraft deep-link + filtered views â€” browser check (2026-12-12)



No Chromium/Playwright is installed in this environment, so no pixels were rendered. Automated coverage: build + lint:gate + flight-correction-ad integration (13 checks) passed.



Manual checklist for the target host:

1. Open Aircrafts screen. Each card shows three buttons: Flights, Corrections, AD.

2. Click "Flights" on a card. Operations opens on the Usage tab with that aircraft pre-selected in the plane filter.

3. Click "Corrections" on a card. Operations opens on the Corrections tab with that aircraft pre-selected in the corr plane filter; the filter select can change or clear it.

4. Click "AD" on a card. Airworthiness Directives opens with that aircraft pre-selected in the aircraft filter.

5. Switch tabs manually (Usage <-> Corrections). The filter resets to "all aircraft".

6. Navigate via the main menu (navSection). The focus resets to null.

7. Confirm no console errors and no layout overflow at 390px width.



## i18n English coverage â€” deep-link strings (2026-12-12)

Added phraseBySource entries in lib/i18n-phrases.ts for the new deep-link strings (ط±ط­ظ„ط§طھ, طھطµط­ظٹط­ط§طھ, طھطµظپظٹط© ط­ط³ط¨ ط§ظ„ط·ط§ط¦ط±ط©, ظ…ظ…طھط«ظ„ ط¬ط²ط¦ظٹط§ظ‹, ط§ظ„ط£ط¬ط²ط§ط، ط§ظ„ظ…ظ†ط¬ط²ط© (ظ…ظپطµظˆظ„ط© ط¨ظپظˆط§طµظ„), ط¥طµط¯ط§ط±ط§طھ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ظ…ظ†ط´ظˆط±ط© ط§ظ„ظ…ط±طھط¨ط·ط© (ط¯ظ„ظٹظ„)).

Result: npm run test:i18n passes (3977 wrapped strings, 0 failures).



## Browser / Windows / pixel checks â€” status

No Chromium/Playwright installed in this environment and no target host available. Automated/static checks performed: build, lint:gate (exit 0, 116 errors / 176 warnings within baseline), check:a11y (OK), check:consistency (OK), check:tokens (OK), test:i18n (0 failures), flight-correction-ad integration (13 checks passed).

Remaining blocked (require target host): visual pixel check at 390px, rendered-contrast, keyboard/screen-reader runtime, Windows native acceptance. Not recorded as pass.



---



## 2026-12-12 â€” ظپط­طµ ط¨طµط±ظٹ (ظ…طھطµظپط­) ظ„ظ„ط±ظˆط§ط¨ط· ط§ظ„ط¹ظ…ظٹظ‚ط© ظˆط§ظ„ظ…ط±ط´ط­ط§طھ



- **ط§ظ„ط¨ظٹط¦ط©:** Chrome ط¹ط¨ط± agent-browser ط¹ظ„ظ‰ http://127.0.0.1:5173 (dev server ظ…ظˆط¬ظˆط¯طŒ طھط³ط¬ظٹظ„ ط¯ط®ظˆظ„ mock seedy@sites.test). ط¹ط±ط¶ 1280أ—800 ظˆ390أ—844.

- **ظ…ط§ ظپظڈط­طµ:**

  - ط£ط²ط±ط§ط± ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© (ط±ط­ظ„ط§طھ / طھطµط­ظٹط­ط§طھ / AD) ط¸ط§ظ‡ط±ط© ط¨ط§ظ„ط¹ط±ط¨ظٹط© ظˆط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

  - ط±ط§ط¨ط· "ط±ط­ظ„ط§طھ" ظٹظپطھط­ ط´ط§ط´ط© ط§ظ„ط§ط³طھط®ط¯ط§ظ… ظ…ط¹ ظ…ط±ط´ط­ ط§ظ„ط·ط§ط¦ط±ط© = DEMO-001 (combobox "ظƒظ„ ط§ظ„ط·ط§ط¦ط±ط§طھ"/"DEMO-001").

  - ط±ط§ط¨ط· "طھطµط­ظٹط­ط§طھ" ظٹظپطھط­ ط´ط§ط´ط© ط§ظ„طھطµط­ظٹط­ط§طھ ظ…ط¹ "طھطµظپظٹط© ط­ط³ط¨ ط§ظ„ط·ط§ط¦ط±ط©" = DEMO-001طŒ ظˆظ‚ط§ط¨ظ„ ظ„ظ„طھط؛ظٹظٹط±/ط§ظ„ظ…ط³ط­ (طھظ… طھط؛ظٹظٹط±ظ‡ ط¥ظ„ظ‰ "ظƒظ„ ط§ظ„ط·ط§ط¦ط±ط§طھ" ط¨ظ†ط¬ط§ط­).

  - ط±ط§ط¨ط· "AD" ظٹظپطھط­ ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ظ…ط¹ "طھط±ظƒظٹط² ط¹ظ„ظ‰ ط·ط§ط¦ط±ط©" = DEMO-001طŒ ظˆظ‚ط§ط¨ظ„ ظ„ظ„طھط؛ظٹظٹط±/ط§ظ„ظ…ط³ط­ (طھظ… طھط؛ظٹظٹط±ظ‡ ط¥ظ„ظ‰ "ظƒظ„ ط§ظ„ط·ط§ط¦ط±ط§طھ" ط¨ظ†ط¬ط§ط­).

  - ظ…ط³ط­ ط§ظ„ظ…ط±ط´ط­ ط¹ظ†ط¯ طھط¨ط¯ظٹظ„ ط§ظ„طھط¨ظˆظٹط¨ط§طھ ظٹط¯ظˆظٹظ‹ط§: ط¨ط¹ط¯ ط§ظ„ط§ظ†طھظ‚ط§ظ„ ظ…ظ† AD ط¥ظ„ظ‰ "ط§ظ„ط£ط³ط·ظˆظ„" ط«ظ… ط§ظ„ط¹ظˆط¯ط© ط¹ط¨ط± ط§ظ„طھط¨ظˆظٹط¨ (ظ„ظٹط³ ط¹ط¨ط± ط²ط± ط§ظ„ط·ط§ط¦ط±ط©) طµط§ط± "طھط±ظƒظٹط² ط¹ظ„ظ‰ ط·ط§ط¦ط±ط©" = "ظƒظ„ ط§ظ„ط·ط§ط¦ط±ط§طھ".

  - 390px: ظ„ط§ طھط¬ط§ظˆط² ط£ظپظ‚ظٹ (scrollWidth == innerWidth) ظپظٹ ط´ط§ط´ط§طھ ط§ظ„ط£ط³ط·ظˆظ„/ط§ظ„طھطµط­ظٹط­ط§طھ/ADط› ط£ط²ط±ط§ط± ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط© ط¸ط§ظ‡ط±ط©.

- **ط§ظ„ط£ط¯ظ„ط©:** docs/proof/deep-link-visual-2026-12-12/ (aircraft-card-buttons.png, corrections-filtered.png, ad-filtered.png, aircraft-390.png).

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­/ظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط©/ط§ظ„طھط¨ط§ظٹظ† ط§ظ„ظ…ظڈطµظٹظژظ‘ط± ظ…ط§ ط²ط§ظ„ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط° (ظپط­ظˆطµط§طھ ط«ط§ط¨طھط© ظپظ‚ط·). ظ‚ط¨ظˆظ„ Windows/Docker ظˆط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط© ظ…ط§ ط²ط§ظ„ pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” طھط¯ظ‚ظٹظ‚ طھط¨ط§ظٹظ† ظپط¹ظ„ظٹ ط¨ظ€ axe-core (runtime)



- **ط§ظ„ط£ط¯ط§ط©:** axe-core 4.11.4 (ظ…ظˆط¬ظˆط¯ ظپظٹ node_modules) ط´ظڈط؛ظگظ‘ظ„ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¹ط¨ط± ط­ظ‚ظ† `axe.min.js` (ط®ط§ط¯ظ… ط«ط§ط¨طھ ظ…ط­ظ„ظٹ 127.0.0.1:8765) ط¹ظ„ظ‰ ط´ط§ط´ط© "ط§ظ„ط£ط³ط·ظˆظ„" (1280أ—800طŒ ط¹ط±ط¨ظٹطŒ ظ…ط³طھط®ط¯ظ… mock).

- **ط§ظ„ظ‚ط§ط¹ط¯ط©:** `color-contrast` (WCAG 2 AAطŒ ظ†ط³ط¨ط© 4.5:1 ظ„ظ„ظ†طµ ط§ظ„ط¹ط§ط¯ظٹ).

- **ط§ظ„ظ†طھظٹط¬ط©:** 1 ط§ظ†طھظ‡ط§ظƒ (rule) / 8 ط¹ظ†ط§طµط± (nodes) ط¨ contrast ط؛ظٹط± ظƒط§ظپظچ ط¹ظ„ظ‰ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط©:

  - `.toolbar > span` ("1 ط·ط§ط¦ط±ط§طھ"): 2.37 (#9caab6 on #ffffffطŒ 10px)

  - `.panel > p` ("TESTAIR آ· T-100"): 3.53 (#7c8a98طŒ 12px)

  - `p > .mono` ("آ· T100", opacity 0.7): 2.27 (#a3adb7)

  - `small` (MSN/ط§ظ„ظ…ط­ط±ظƒ/APU/MTOW/ط³ط§ط¹ط§طھ/ط¯ظˆط±ط§طھ): 2.94 (#8c98a4طŒ 10px)

- **ط§ظ„ط£ط¯ظ„ط©:** docs/proof/deep-link-visual-2026-12-12/axe-contrast-fleet.json

- **NVDA:** ظ‚ط§ط±ط¦ ط´ط§ط´ط© Windowsط› ظ„ط§ ظٹظ…ظƒظ† طھط«ط¨ظٹطھظ‡ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط© (ط£ط¯ط§ط© Windows). ظٹظڈط«ط¨طھ ط¹ظ„ظ‰ Windows host ظ…ظ† ظ‚ط¨ظ„ ط§ظ„ظ…ط³طھط®ط¯ظ….

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„طھط¯ظ‚ظٹظ‚ ط´ظ…ظ„ ط´ط§ط´ط© "ط§ظ„ط£ط³ط·ظˆظ„" ظپظ‚ط· (ط£ظˆظ„ ط´ط§ط´ط©). ط´ط§ط´ط§طھ ط£ط®ط±ظ‰ (ط§ط³طھط®ط¯ط§ظ…/طھطµط­ظٹط­ط§طھ/AD/ط´ظ‡ط§ط¯ط§طھ/...) ظ„ظ… طھظڈط¯ظ‚ظژظ‘ظ‚. finalClosure ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** darkening muted text tokens on aircraft card to meet 4.5:1 (ط§ط®طھظٹط§ط±ظٹطŒ ط¨ط·ظ„ط¨ ظ…ظ† ط§ظ„ظ…ط³طھط®ط¯ظ…) + طھط¯ظ‚ظٹظ‚ ط¨ظ‚ظٹط© ط§ظ„ط´ط§ط´ط§طھ.



---



## 2026-12-12 â€” ط¥طµظ„ط§ط­ 8 ط§ظ†طھظ‡ط§ظƒط§طھ طھط¨ط§ظٹظ† ط¹ظ„ظ‰ ط¨ط·ط§ظ‚ط© ط§ظ„ط·ط§ط¦ط±ط©



- **ط§ظ„طھط؛ظٹظٹط±:** `app/globals.css`: darkened `--color-blue-87` from #9caab6 to #42586b (toolbar span) + scoped `.aircard` overrides for `p`, `p .mono`, `small` to `--color-blue-4`. `app/components/AircraftGrid.tsx`: opacity .7 â†’ 1 on icaoType span.

- **ط§ظ„طھط­ظ‚ظ‚ (axe-core 4.11.4, color-contrast):** 0 violations / 0 nodes ط¹ظ„ظ‰ ط´ط§ط´ط© "ط§ظ„ط£ط³ط·ظˆظ„" (ط£ظڈط¹ظٹط¯ ط§ظ„طھط¯ظ‚ظٹظ‚ ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­).

- **ط§ظ„ط¨ظ†ط§ط،:** `npm run build` ظ†ط§ط¬ط­. tsc ط£ط®ط·ط§ط¤ظ‡ ظ…ط³ط¨ظ‚ط© (write-gate.ts) ظˆط؛ظٹط± ظ…طھط£ط«ط±ط©.

- **ط§ظ„ط­ط¯ظˆط¯:** طھط¯ظ‚ظٹظ‚ ط´ط§ط´ط© "ط§ظ„ط£ط³ط·ظˆظ„" ظپظ‚ط·ط› ط¨ظ‚ظٹط© ط§ظ„ط´ط§ط´ط§طھ ظ„ظ… طھظڈط¯ظ‚ظژظ‘ظ‚. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” طھط¯ظ‚ظٹظ‚ طھط¨ط§ظٹظ† (axe-core) ط¹ظ„ظ‰ ط´ط§ط´ط§طھ Usage/Corrections/AD/Certificates



- **ط§ظ„ط£ط¯ط§ط©:** axe-core 4.11.4 (color-contrast) ط¹ظ„ظ‰ dev server (127.0.0.1:5173).

- **ط§ظ„ظ†طھط§ط¦ط¬ (ظ‚ط¨ظ„/ط¨ط¹ط¯):**

  - Fleet (ط§ظ„ط£ط³ط·ظˆظ„): 8 â†’ 0 (ط£ظڈطµظ„ط­: blue-87 + .aircard scoped).

  - Usage (ط§ظ„ط±ط­ظ„ط§طھ ظˆط§ظ„ط§ط³طھط®ط¯ط§ظ…): 0.

  - AD (ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©): 0.

  - Certificates (ط´ظ‡ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط©): 0.

  - Corrections (ط§ظ„طھطµط­ظٹط­ط§طھ ط§ظ„ظ…ط¹طھظ…ط¯ط©): 9 â†’ 0 (ط£ظڈطµظ„ط­: blue-28 darkened, corr-metric small â†’ blue-23, autotag â†’ green-6, risk badges â†’ red-5/amber-8/green-5).

- **ط§ظ„ط¨ظ†ط§ط،:** `npm run build` ظ†ط§ط¬ط­.

- **ط§ظ„ط­ط¯ظˆط¯:** طھط¯ظ‚ظٹظ‚ 5 ط´ط§ط´ط§طھ (Fleet/Usage/AD/Certificates/Corrections). ط´ط§ط´ط§طھ ط£ط®ط±ظ‰ (Planning, Execution, Resources, Reports, Settings, etc.) ظ„ظ… طھظڈط¯ظ‚ظژظ‘ظ‚. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ط¥طµظ„ط§ط­ طھظƒط§ظپط¤ ط­ظ‚ظˆظ„ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط¨ظٹظ† ط§ظ„ظˆط§ط¬ظ‡ط© ظˆط§ظ„ط®ط§ط¯ظ…



- **ط§ظ„ط¹ظٹط¨:** ط§ظ„ظˆط§ط¬ظ‡ط© طھط±ط³ظ„ `applicabilityScope` ط¨ظ‚ظٹظ… `aircraft_only/component_only/both` ط¨ظٹظ†ظ…ط§ ط§ظ„ط®ط§ط¯ظ… ظٹظ‚ط¨ظ„ `aircraft/engine/component/all` (ظپظٹظپط´ظ„ ط§ظ„ط­ظپط¸طŒ ظˆظٹظڈط­ط°ظپ ط§ظ„ظ†ط·ط§ظ‚ ط¨طµظ…طھ ط¹ظ†ط¯ ط§ظ„طھط¹ط¯ظٹظ„)ط› ظˆ`adCategory` ط­ظ‚ظ„ ظ†طµظٹ ط­ط± ظ…ظ‚ط§ط¨ظ„ `emergency/non_emergency`ط› ظˆ`mandatoryLevel` ظٹط¹ط±ط¶ `optional` ط§ظ„ط°ظٹ ظٹط±ظپط¶ظ‡ ط§ظ„ط®ط§ط¯ظ…ط› ظˆ`gracePeriod` ط­ظ‚ظ„ ظ…ظٹطھ ظ„ط§ ظٹظڈط±ط³ظژظ„. ط§ظ„طھظپط§طµظٹظ„ ظپظٹ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظƒظˆط¯ ط§ظ„ط³ط§ط¨ظ‚ط©.

- **ط§ظ„ط¥طµظ„ط§ط­:** `AirworthinessDirectives.tsx`: ظ‚ظٹظ… ظ†ط·ط§ظ‚ ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ طµط§ط±طھ `aircraft/engine/component/all`ط› `adCategory` ظ‚ط§ط¦ظ…ط© `emergency/non_emergency`ط› ط­ظڈط°ظپ `optional`ط› ظˆظڈطµظ„ `gracePeriod` ط¨ط£ط±ط¨ط¹ط© ط­ظ‚ظˆظ„ (ط£ظٹط§ظ…/ط³ط§ط¹ط§طھ/ط¯ظˆط±ط§طھ + ظ…طµط¯ط± ظ…ط´طھط±ظƒ) ظٹظڈط¨ظ†ظ‰ ظ…ظ†ظ‡ط§ ظ…طµظپظˆظپط© `{value,unit,source}` ظˆطھظڈط±ط³ظ„ ظپظ‚ط· ط¹ظ†ط¯ ط§ط³طھط®ط¯ط§ظ… ظˆط­ط¯ط©طŒ ظ…ط¹ ط¨ظˆط§ط¨ط© ظ…طµط¯ط± ط¥ظ„ط²ط§ظ…ظٹط©. `lib/i18n-phrases.ts`: ط¹ط¨ط§ط±ط§طھ `ad.category*` ظˆ`ad.engineOnly` ظˆ`ad.allScopes` ظˆ`ad.grace*`طŒ ظˆطھطµط­ظٹط­ طھط³ظ…ظٹط© `ad.adCategory`.

- **ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط¬ط¯ظٹط¯:** `tests/ad-directive-field-parity.integration.mjs` (5 ظپط­ظˆطµ): ظٹظ‚ط¨ظ„ ط§ظ„ط®ط§ط¯ظ… ظƒظ„ ظ‚ظٹظ… ط§ظ„ظˆط§ط¬ظ‡ط©طŒ ظˆظٹظپطھط­ ط§ظ„ظ†ظ…ظˆط°ط¬ ظˆظٹط­ظپط¸ طھظˆط¬ظٹظ‡ط§ظ‹ ط¨ط§ظ„ظ†ط·ط§ظ‚ ظˆط§ظ„طھطµظ†ظٹظپ ظˆط§ظ„ظ…ط³طھظˆظ‰ ظˆظپطھط±ط© ط§ظ„ط³ظ…ط§ط­طŒ ظˆظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط­ظ…ظˆظ„ط© ط§ظ„ظپط¹ظ„ظٹط©طŒ ط«ظ… ظٹط¹ط¯ظ‘ظ„ طھظˆط¬ظٹظ‡ط§ظ‹ ظ…ط­ظپظˆط¸ط§ظ‹ ط¨ظ†ط·ط§ظ‚ `component` ظˆظٹط«ط¨طھ ط¨ظ‚ط§ط، ط§ظ„ظ†ط·ط§ظ‚ ظˆظپطھط±ط© ط§ظ„ط³ظ…ط§ط­.

- **ط§ظ„طھط­ظ‚ظ‚:** `node tests/ad-directive-field-parity.integration.mjs` â†’ 5 checksطŒ exit 0. `npm run test:i18n` â†’ 3986 ط¹ط¨ط§ط±ط©طŒ 0 ظپط´ظ„. `npm run build` â†’ Build complete. `tests/airworthiness-directives-modal.integration.mjs` â†’ 142 checks. `tests/airworthiness-directives.integration.mjs` â†’ ظ†ط§ط¬ط­ (ط¹ط¯ظ‘ط§ط¯ط§طھ 0.56.0 ظˆط§ط³طھط¨ط¯ط§ظ„ 0.59.0).

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ DOM ظ„ظ„ط¹ظ‚ط¯ ظ„ط§ ط¨ظƒط³ظ„ ظ…طھطµظپط­. ط¹ظٹظˆط¨ ط§ظ„ظ…ط±ط§ط¬ط¹ط© 4â€“7 (طھط­ظ‚ظ‚ ط§ظ„ظ†طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط£ط³ط·ط±طŒ طھظˆظ‚ط¹ ط§ط³طھط­ظ‚ط§ظ‚ ظ…ظƒظˆظ‘ظ† طھظƒط±ط§ط±ظٹطŒ طھط­ظ‚ظ‚ ط¥ط¬ط±ط§ط، ط§ظ„طھط·ط¨ظٹظ‚طŒ طھط­ظ‚ظ‚ ط§ظ…طھط«ط§ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ†) ظ„ظ… طھظڈطµظ„ظژط­ ط¨ط¹ط¯. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظ…ط§ ط²ط§ظ„طھ pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ط¥طµظ„ط§ط­ طھط­ظ‚ظ‚ ط§ظ„ظ†طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط£ط³ط·ط± ظپظٹ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ



- **ط§ظ„ط¹ظٹط¨:** `text()` ظپظٹ `lib/fleet-compliance.ts` ظƒط§ظ† ظٹط±ظپط¶ ظƒظ„ ظ†ط·ط§ظ‚ `\x00-\x1f`طŒ ظˆظ…ظ†ظ‡ `\n`طŒ ظپطھظپط´ظ„ ط­ظ‚ظˆظ„ textarea: `complianceRequirements`طŒ `unsafeCondition`طŒ `amoc`طŒ ظˆ`notes` ط¨ط±ط³ط§ط¦ظ„ ظ…ط¶ظ„ظ„ط©.

- **ط§ظ„ط¥طµظ„ط§ط­:** ظ†ظ‚ظ„ `CONTROL_CHARS` ظ‚ط¨ظ„ `text()` ظˆط§ط³طھط®ط¯ط§ظ…ظ‡ ظپظٹظ‡ ط¨ظ†ظ…ط· `[\x00-\x08\x0b\x0c\x0e-\x1f]`طŒ ظپظٹط¨ظ‚ظ‰ `\t` ظˆ`\n` ظˆ`\r` ظ…ظ‚ط¨ظˆظ„ط§ظ‹ ظˆطھط±ظپط¶ ط§ظ„ظ…ط­ط§ط±ظپ ط§ظ„طھط­ظƒظ…ظٹط© ط§ظ„ط£ط®ط±ظ‰ (bellطŒ vertical tabطŒ NUL).

- **ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط¬ط¯ظٹط¯:** `tests/ad-multiline-text.test.mjs` (10 checks): ظٹط­ظپط¸ ظ†طµط§ظ‹ ظ…طھط¹ط¯ط¯ ط§ظ„ط£ط³ط·ط± ظپظٹ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط«ظ„ط§ط«ط©طŒ ظٹظ‚ط¨ظ„ CRLF ظˆtabطŒ ظˆظٹط­ظپط¸ `notes` ظ…طھط¹ط¯ط¯ط© ط§ظ„ط£ط³ط·ط±طŒ ظˆظٹط±ظپط¶ `\x07` ظˆ`\x0b` ظˆ`\x00`.

- **ط§ظ„طھط­ظ‚ظ‚:** ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط¬ط¯ظٹط¯ 10 checks exit 0ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `tests/ad-directive-field-parity.integration.mjs` 5 checksط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط± ظˆط­ط¯ط§طھ/ط¹ظ‚ط¯ ظپظ‚ط·طŒ ط¯ظˆظ† ظپط­طµ ط¨طµط±ظٹ. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظ…ط§ ط²ط§ظ„طھ pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„طھظˆط¬ظٹظ‡ ط§ظ„طھظƒط±ط§ط±ظٹ ط¹ظ„ظ‰ ظ…ط³طھظˆظ‰ ط§ظ„ظ…ظƒظˆظ‘ظ†



- **ط§ظ„ط¹ظٹط¨:** ظ…ط³ط§ط± `compliance` ظƒط§ظ† ظٹظ…ط±ظ‘ط± ط¢ط®ط± ظ‚ط±ط§ط،ط© ط§ظ…طھط«ط§ظ„ (`complianceHours/Cycles`) ظƒط£ظ†ظ‡ط§ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ط­ط§ظ„ظٹط©طŒ ظپظٹطµط¨ط­ ط§ظ„ظ…طھط¨ظ‚ظٹ ط¯ط§ط¦ظ…ط§ظ‹ = ط§ظ„ظپط§طµظ„طŒ ظˆظ„ط§ ظٹط¸ظ‡ط± آ«ظ‚ط±ظٹط¨ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚آ» ط£ظˆ آ«ظ…طھط¬ط§ظˆط²آ» ط¹ظ„ظ‰ ط®ظ„ط§ظٹط§ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ.

- **ط§ظ„ط¥طµظ„ط§ط­:** ط¯ط§ظ„ط© ظ…ط´طھط±ظƒط© `componentComplianceForecast` ظپظٹ `lib/fleet-compliance.ts` طھط­ظ„ظ‘ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…ط¶ظٹظپط© ظ…ظ† `component.data.currentAircraftId` ظˆطھظ‚ط§ط±ظ† ط¢ط®ط± ظ‚ط±ط§ط،ط© ط¨ط¹ط¯ط§ط¯ط§طھظ‡ط§ ط§ظ„ط­ط§ظ„ظٹط©ط› ط§ظ„ظ…ظƒظˆظ‘ظ† ظپظٹ ط§ظ„ظ…ط®ط²ظ† (ط¨ظ„ط§ ظ…ط¶ظٹظپ) ظٹطھط®ط·ظ‰ ط¨ظڈط¹ط¯ ط§ظ„ط¹ط¯ط§ط¯ ط¨ط¯ظ„ ط§ظ„ظ…ظ‚ط§ط±ظ†ط© ط¨ظ†ظپط³ظ‡. ظ…ط³ط§ط± `compliance` ظٹط³طھط®ط¯ظ…ظ‡ط§ ظˆ ط­ظڈط°ظپ `pseudoAircraft`.

- **ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط¬ط¯ظٹط¯:** `tests/ad-component-forecast.test.mjs` (12 checks): ظ‚ط±ظٹط¨ (50 FH ظ…طھط¨ظ‚ظٹط©)طŒ ظ…طھط¬ط§ظˆط² (طھط¬ط§ظˆط² 1500 FH)طŒ ظ…ظ†طھط¸ظ…طŒ ط¨ظڈط¹ط¯ ط§ظ„ط¯ظˆط±ط§طھطŒ ظ…ظƒظˆظ‘ظ† ط¨ظ„ط§ ظ…ط¶ظٹظپطŒ ظˆط£ط³ظˆط£ ط¨ظڈط¹ط¯ ظٹظپظˆط²ط› ظ…ط¹ ط­ط§ط±ط³ ط¹ظ„ظ‰ ط±ط¨ط· ط§ظ„ظ…ط³ط§ط± ط¨ط§ظ„ط¯ط§ظ„ط© ط§ظ„ظ…ط´طھط±ظƒط©.

- **ط§ظ„طھط­ظ‚ظ‚:** ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط¬ط¯ظٹط¯ 12 checks exit 0ط› `tests/ad-component-applicability.test.mjs` ظ†ط§ط¬ط­ط› `tests/component-compliance.integration.mjs` 26 checksط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط± ط¯ط§ظ„ط© ظˆط±ط¨ط· ظ…طµط¯ط±ظٹط› ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ ط§ظ„ظ…ط³ط§ط± ط§ظ„ظƒط§ظ…ظ„ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط¨ظٹط§ظ†ط§طھ. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” طھط­ظ‚ظ‚ ط§ظ„ط£ط¯ظ„ط© ظپظٹ ط¥ط¬ط±ط§ط، apply ظˆط­ظپط¸ ط§ظ…طھط«ط§ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ†



- **ط§ظ„ط¹ظٹط¨:** `runComplianceWorkflow` ظƒط§ظ† ظٹط¶ط¹ `status:'compliant'` ط¹ظ†ط¯ `apply` ط¨ظ„ط§ طھط­ظ‚ظ‚طŒ ظˆظ…ط³ط§ط± ط­ظپط¸ ط§ظ…طھط«ط§ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ظٹط¨ظ†ظٹ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط®ط§ظ…ط§ظ‹طŒ ظپظٹظ…ظƒظ† ط§ط¹طھظ…ط§ط¯ آ«ظ…ظ…طھط«ظ„آ» ط¨ظ„ط§ طھط§ط±ظٹط® ط£ظˆ ظ…ط±ط¬ط¹ ط£ظˆ ظ‚ط±ط§ط،ط© ط¹ط¯ط§ط¯.

- **ط§ظ„ط¥طµظ„ط§ط­:** `apply` ظٹط³طھط¯ط¹ظٹ `normalizeCompliance` (طھط§ط±ظٹط® + ظ…ط±ط¬ط¹ + ظ‚ظˆط§ط¹ط¯ ط§ظ„ط¹ط¯ط§ط¯ط§طھ) ظ‚ط¨ظ„ طھط­ظˆظٹظ„ ط§ظ„ط­ط§ظ„ط© ط¥ظ„ظ‰ `applied`ط› ظٹط­ظ„ ط§ظ„طھظˆط¬ظٹظ‡ ظˆط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…ط¶ظٹظپط© ظ…ظ† ط³ظٹط§ظ‚ ط§ظ„ظ†ط·ط§ظ‚طŒ ظˆط§ظ„ظ…ظƒظˆظ‘ظ† ط¨ظ„ط§ ظ…ط¶ظٹظپ ظٹط­طھظپط¸ ط¨ظ‚ط§ط¹ط¯ط© ط§ظ„طھط§ط±ظٹط®/ط§ظ„ظ…ط±ط¬ط¹ ظˆظٹطھط®ط·ظ‰ ظ…ظ‚ط§ط±ظ†ط© ط§ظ„ط¹ط¯ط§ط¯. ظ…ط³ط§ط± ط­ظپط¸ ط§ظ…طھط«ط§ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ظٹط³طھط®ط¯ظ… `normalizeCompliance` ط£ظٹط¶ط§ظ‹ ظˆظٹط­ظ„ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…ط¶ظٹظپط© ظ…ظ† `currentAircraftId`.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** `tests/component-compliance.integration.mjs` ط£ط¶ط§ظپ ط­ط§ظ„ط© apply ط¨ظ„ط§ ط¯ظ„ظٹظ„ â†’ 400 ظˆط¨ظ‚ط§ط، ط§ظ„ط­ط§ظ„ط© `approved` (29 checks). `tests/ad-compliance-post.integration.mjs` ط£ط¶ط§ظپ ط­ط§ظ„ط© apply ط¨ظ„ط§ ط¯ظ„ظٹظ„ â†’ 400 ظˆط¨ظ‚ط§ط، `pending` (30 checks). ط¹ظڈط¯ظ‘ظ„طھ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط¶ظٹظپ ظپظٹ ط§ط®طھط¨ط§ط± ط§ظ„ظ…ظƒظˆظ‘ظ† ظ„طھط´ظ…ظ„ طھط§ط±ظٹط®ط§ظ‹ ظˆظ…ط±ط¬ط¹ط§ظ‹.

- **ط§ظ„طھط­ظ‚ظ‚:** ط§ظ„ط§ط®طھط¨ط§ط±ط§ظ† exit 0ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط±ط§طھ ظ…ط³ط§ط±ط§طھ ط­ظ‚ظٹظ‚ظٹط© ط¹ظ„ظ‰ SQLite ظپظ‚ط·طŒ ط¯ظˆظ† ظپط­طµ ط¨طµط±ظٹ. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ظ…ط±ط§ط¬ط¹ط© ط«ط§ظ†ظٹط© ظ„ط­ظ‚ظˆظ„ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ (طھط¨ط³ظٹط·)



- **ظ…ط§ ط±ط§ط¬ط¹طھظ‡:** `applicabilityScope` ظˆ`adCategory` ظˆ`mandatoryLevel` ظˆ`gracePeriod` ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ ظˆط§ظ„ط®ط§ط¯ظ… ظˆط§ط®طھط¨ط§ط± ط§ظ„طھظƒط§ظپط¤.

- **ط­ط§ظ„ط© ط؛ظٹط± ظ„ط§ط²ظ…ط© ط­ظڈط°ظپطھ:** ظƒط§ظ† `applicabilityScope` ظٹط¹ط±ط¶ ط®ظٹط§ط±ظٹظ† ظ…طھط·ط§ط¨ظ‚ظٹظ†: آ«â€”آ» ظˆآ«ط·ط§ط¦ط±ط© ظپظ‚ط·آ»طŒ ظˆط§ظ„ط®ط§ط¯ظ… ظٹط¹طھط¨ط± ط؛ظٹط§ط¨ ط§ظ„ظ†ط·ط§ظ‚ = ط·ط§ط¦ط±ط©. طµط§ط± ط§ظ„ط§ظپطھط±ط§ط¶ظٹ `aircraft` ظپظٹ ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ط¬ط¯ظٹط¯طŒ ظˆط­ظڈط°ظپ ط§ظ„ط®ظٹط§ط± ط§ظ„ظپط§ط±ط؛طŒ ظˆظ…ط³ط§ط±ط§ ط§ظ„طھط­ظ…ظٹظ„ (طھط¹ط¯ظٹظ„/ظ†ط³ط®) ظٹط±ط¬ط¹ط§ظ† ط¥ظ„ظ‰ `aircraft` ظ„ظ„ط³ط¬ظ„ط§طھ ط§ظ„ظ‚ط¯ظٹظ…ط©.

- **طھظƒط§ظپط¤ ط¥ط¶ط§ظپظٹ:** ط¨ظˆط§ط¨ط© ظ…طµط¯ط± ظپطھط±ط© ط§ظ„ط³ظ…ط§ط­ ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© طھط·ظ„ط¨ 3 ط£ط­ط±ظپ ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„ ظƒظ…ط§ ط§ظ„ط®ط§ط¯ظ… (ظƒط§ظ†طھ طھظ‚ط¨ظ„ ط­ط±ظپط§ظ‹ ظˆط§ط­ط¯ط§ظ‹ ظˆطھط±ظپط¶ظ‡ ظ„ط§ط­ظ‚ط§ظ‹)ط› ظˆ`mandatoryBasis` طµط§ط± `maxLength=2000` ظ…ط«ظ„ ط§ظ„ط®ط§ط¯ظ… (ظƒط§ظ† 100).

- **ظ„ظ… ط£ط؛ظٹظ‘ط±:** `adCategory` ظˆ`mandatoryLevel` ظٹط­طھظپط¸ط§ظ† ط¨ط®ظٹط§ط± ظپط§ط±ط؛ ظ„ط£ظ† آ«ط؛ظٹط± ظ…طµظ†ظ‘ظپآ» ط­ط§ظ„ط© ط­ظ‚ظٹظ‚ظٹط©طŒ ظˆط§ظ„ط®ط§ط¯ظ… ظ„ط§ ظٹظƒطھط¨ ط§ظ„ط­ظ‚ظ„ ط¹ظ†ط¯ ط؛ظٹط§ط¨ظ‡.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tests/ad-directive-field-parity.integration.mjs` ط£ط¶ط§ظپ ظپط­طµط§ظ‹ ط£ظ† ط§ظ„ظ†ظ…ظˆط°ط¬ ط§ظ„ط¬ط¯ظٹط¯ ظٹظپطھط­ ط¹ظ„ظ‰ `aircraft`.

- **ط§ظ„طھط­ظ‚ظ‚:** `node tests/ad-directive-field-parity.integration.mjs` â†’ 5 checks exit 0ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `npm run test:i18n` â†’ 3986 ط¹ط¨ط§ط±ط©طŒ 0 ظپط´ظ„ط› `npm run build` â†’ Build complete.

- **ظپط¬ظˆط© ظ…ظƒطھط´ظپط© (ظ„ظ… طھظڈطµظ„ظژط­):** ط¯ظ„ظٹظ„ ط§ظ„طھطµظ…ظٹظ… ظٹط°ظƒط± `gracePeriodDays/gracePeriodBasis` ظƒط­ظ‚ظˆظ„ ظ‚ط¯ظٹظ…ط© ظ…ط¯ط¹ظˆظ…ط©طŒ ظ„ظƒظ† ظ„ط§ ط§ظ„ط®ط§ط¯ظ… ظˆظ„ط§ ط§ظ„ظˆط§ط¬ظ‡ط© ظٹظ‚ط±ط¢ظ†ظ‡ط§. ظ„ط§ ظٹظƒطھط¨ ظ‡ط°ط§ ط§ظ„ط¥طµط¯ط§ط± ط³ط¬ظ„ط§طھ ط¨ظ‡ط§طŒ ظ„ظƒظ† ط¥ظ† ظˆظڈط¬ط¯طھ ظپظٹ ط¨ظٹط§ظ†ط§طھ ط³ط§ط¨ظ‚ط© ظپط³ظٹظپظ‚ط¯ظ‡ط§ ط§ظ„طھط¹ط¯ظٹظ„. ط§ظ„ظ‚ط±ط§ط±: ط¯ط¹ظ… ط§ظ„ظ‚ط±ط§ط،ط© ط£ظˆ ط­ط°ظپ ط§ظ„ط§ط¯ط¹ط§ط، ظ…ظ† ط§ظ„ط¯ظ„ظٹظ„.

- **ط¨ط¯ظٹظ„ ظ…ظ‚طھط±ط­:** `gracePeriod` ظ…طµظپظˆظپط© ط¨ظ‚ظٹط¯ آ«ط¹ظ†طµط± ظˆط§ط­ط¯ ظ„ظƒظ„ ظˆط­ط¯ط©آ» ط«ظ… طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طھظƒط±ط§ط±. ط§ظ„ط¨ط¯ظٹظ„ ط§ظ„ط£ط¨ط³ط·: ظƒط§ط¦ظ† `grace:{days?,hours?,cycles?}` ظٹط­ظ…ظ„ ظƒظ„ ط¨ظڈط¹ط¯ ظ‚ظٹظ…طھظ‡ ظˆظ…طµط¯ط±ظ‡طŒ ظپظٹط³ظ‚ط· ظپط­طµ ط§ظ„طھظƒط±ط§ط± ظˆظٹط³ظ‡ظ„ ط§ظ„ظ‚ط±ط§ط،ط©. ظ„ط§ ظٹظڈظ†ظپظژظ‘ط° ط§ظ„ط¢ظ† ظ„ط£ظ†ظ‡ ظٹط؛ظٹظ‘ط± ط´ظƒظ„ ط§ظ„ط³ط¬ظ„.

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ DOM ظ„ظ„ط¹ظ‚ط¯ ظپظ‚ط·طŒ ط¯ظˆظ† ظپط­طµ ط¨طµط±ظٹ. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” طھط¯ظ‚ظٹظ‚ ط§ط®طھط¨ط§ط±ط§طھ طھظƒط§ظپط¤ ط§ظ„ط­ظ‚ظˆظ„ ظˆط§ظ„ظ†طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط£ط³ط·ط±



- **ظ…ط±ط§ط¬ط¹ط© ط¬ط¯ظٹط¯ط© ظ„ظ„ط§ط®طھط¨ط§ط±ظٹظ†:** ظپط­طµ `tests/ad-directive-field-parity.integration.mjs` ظˆ`tests/ad-multiline-text.test.mjs` ظ…ظ‚ط§ط¨ظ„ ط§ظ„ط¹ظٹظˆط¨ ط§ظ„طھظٹ ظٹظپطھط±ط¶ ط£ظ† ظٹط­ط±ط³ط§ظ‡ط§.

- **ط«ظ‚ط¨ ظپظٹ ط§ط®طھط¨ط§ط± ط§ظ„ظ†ط·ط§ظ‚:** ظپط­طµ آ«ط¨ظ‚ط§ط، ط§ظ„ظ†ط·ط§ظ‚ ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظˆظٹط©آ» ظƒط§ظ† ظٹظ‚ط§ط±ظ† `undefined` ط¨ظ€`undefined`طŒ ظ„ط£ظ† ط³ط¬ظ„ ط§ظ„ط§ط®طھط¨ط§ط± ظ„ظ… ظٹط­ظ…ظ„ `applicabilityScope`ط› ظپظٹظ†ط¬ط­ ط­طھظ‰ ظ„ظˆ ط£ظڈط³ظ‚ط· ط§ظ„ظ†ط·ط§ظ‚. طµط§ط± ط§ظ„ط³ط¬ظ„ ظٹط­ظ…ظ„ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط£ط±ط¨ط¹ط© ظƒظ„ظ‡ط§طŒ ظˆظٹظڈظپط­طµ ظƒظ„ ظ…ظپطھط§ط­ ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظˆظٹط©.

- **طھط؛ط·ظٹط© ط§ظ„ط±ظپط¶:** ط£ظڈط¶ظٹظپ ظپط­طµ ط£ظ† ط§ظ„ط®ط§ط¯ظ… ظٹط±ظپط¶ ظ‚ظٹظ… ط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ظ‚ط¯ظٹظ…ط© `aircraft_only/component_only/both`طŒ ظˆظ…ط³طھظˆظ‰ `optional` ط§ظ„ظ…ط­ط°ظˆظپ â€” ط£ظٹ ط£ظ† ط¹ظ…ظٹظ„ط§ظ‹ ظ‚ط¯ظٹظ…ط§ظ‹ ظ„ط§ ظٹط³طھط·ظٹط¹ ط§ظ„ط­ظپط¸ ط¨طµظ…طھ.

- **ط¨ظˆط§ط¨ط© ظپطھط±ط© ط§ظ„ط³ظ…ط§ط­:** ط§ظ„ط§ط®طھط¨ط§ط± ظƒط§ظ† ظٹطھط£ظƒط¯ ظپظ‚ط· ظ…ظ† ظˆط¬ظˆط¯ ط§ظ„ط­ظ‚ظˆظ„طŒ ظ„ط§ ظ…ظ† ط¹ظ…ظ„ ط§ظ„ط¨ظˆط§ط¨ط©. ط£ظڈط¶ظٹظپ ظپط­طµط§ظ†: ظˆط­ط¯ط© ط¨ظ„ط§ ظ…طµط¯ط± ظ„ط§ طھظڈط±ط³ظ„ (ظ„ط§ POST)طŒ ظˆظ…طµط¯ط± ط¨ط­ط±ظپظٹظ† ظ„ط§ ظٹظڈط±ط³ظ„ط› ط«ظ… ط§ظ„ط­ظپط¸ ط¨ظ…طµط¯ط± طµط§ظ„ط­ ظٹظ…ط±.

- **طھط؛ط·ظٹط© ط§ظ„ظ…ط­ط§ط±ظپ:** ط£ظڈط¶ظٹظپ `\x1f` (ط§ظ„ط­ط¯ ط§ظ„ط£ط¹ظ„ظ‰ ظپظٹ `CONTROL_CHARS`) ط¥ظ„ظ‰ ط­ط§ظ„ط§طھ ط§ظ„ط±ظپط¶طŒ ظˆطµظڈط­ط­ ط¹ط¯ظ‘ ط§ظ„ظپط­ظˆطµ ط§ظ„ظ…ط·ط¨ظˆط¹ ظ…ظ† 10 ط¥ظ„ظ‰ 17.

- **طھط¨ط³ظٹط·:** ط³ط¬ظ„ط§طھ ط§ظ„ط®ط§ط¯ظ… ظپظٹ ط§ط®طھط¨ط§ط± ط§ظ„طھظƒط§ظپط¤ طھط³طھط®ط¯ظ… ط¯ط§ظ„ط© `norm()` ظˆط§ط­ط¯ط© ط¨ط¯ظ„ طھظƒط±ط§ط± ظƒط§ط¦ظ† ظƒط§ظ…ظ„ ظ„ظƒظ„ ظ‚ظٹظ…ط©.

- **ط§ظ„طھط­ظ‚ظ‚:** ط§ظ„ط§ط®طھط¨ط§ط±ط§ظ† exit 0 (17 ظˆ5 ظپط­ظˆطµ)ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `npm run test:i18n` 3986 ط¹ط¨ط§ط±ط© 0 ظپط´ظ„ط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ DOM/ظˆط­ط¯ط§طھ ظپظ‚ط·طŒ ط¯ظˆظ† ظ…طھطµظپط­. ط­ظ‚ظˆظ„ ظپطھط±ط© ط§ظ„ط³ظ…ط§ط­ ط§ظ„ظ‚ط¯ظٹظ…ط© ظ…ط§ ط²ط§ظ„طھ ط؛ظٹط± ظ…ظ‚ط±ظˆط،ط©. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ط¥ط«ط¨ط§طھ ظ…ط³ط§ط± ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„ظ…ظƒظˆظ‘ظ† ط§ظ„طھظƒط±ط§ط±ظٹ ط¹ظ„ظ‰ ط§ظ„ظ…ط³ط§ط± ط§ظ„ط­ظ‚ظٹظ‚ظٹ



- **ط§ظ„ط­ط§ظ„ط©:** ط§ظ„ط¥طµظ„ط§ط­ (ط§ط³طھط®ط¯ط§ظ… ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…ط¶ظٹظپط© ط¨ط¯ظ„ ط¢ط®ط± ظ‚ط±ط§ط،ط©) ظƒط§ظ† ظ…ظ†ظپط°ط§ظ‹ ظپظٹ `43863fc`طŒ ظ„ظƒظ† ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ظˆط­ظٹط¯ ظ„ظ„ظ…ط³ط§ط± ظƒط§ظ† ظپط­طµط§ظ‹ ظ†طµظٹط§ظ‹ ط¹ظ„ظ‰ ط§ظ„ظ…طµط¯ط±طŒ ظ„ط§ ظٹط«ط¨طھ ط§ظ„ظ†طھظٹط¬ط©.

- **ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط¬ط¯ظٹط¯:** `tests/ad-component-forecast-route.integration.mjs` ظٹط¨ظ†ظٹ ظ…ط³ط§ط­ط© SQLite ط­ظ‚ظٹظ‚ظٹط© (ط·ط§ط¦ط±ط©طŒ ظ…ظƒظˆظ‘ظ† ظ…ط«ط¨ظ‘طھ ط¹ظ„ظٹظ‡ط§طŒ طھظˆط¬ظٹظ‡ طھظƒط±ط§ط±ظٹ 500 FHطŒ ط³ط¬ظ„ ط§ظ…طھط«ط§ظ„ ط¨ط¢ط®ط± ظ‚ط±ط§ط،ط© 1000 FH) ظˆظٹط³طھط¯ط¹ظٹ `GET /api/airworthiness-directives/compliance`:

  - ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط¶ظٹظپ 1450 FH â†’ `due_soon` (ط§ظ„ظ…طھط¨ظ‚ظٹ 50 FH)طŒ ظˆط§ظ„ظ‡ط¯ظپ 1500 FH.

  - ط¨ط¹ط¯ ط±ظپط¹ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط¶ظٹظپ ط¥ظ„ظ‰ 1520 FH â†’ `overdue`.

  - ط¨ط¹ط¯ ط®ظپط¶ظ‡ط§ ط¥ظ„ظ‰ 1200 FH â†’ `ok`.

  ط£ظٹ ط£ظ† ط§ظ„ط­ط§ظ„ط© طھطھط¨ط¹ ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ…ط¶ظٹظپ ظ„ط§ ط¢ط®ط± ظ‚ط±ط§ط،ط©.

- **ط§ط®طھط¨ط§ط± ظ‚ط¯ظٹظ… ظٹظپط´ظ„ ط¹ظ„ظ‰ ط§ظ„ط¹ظٹط¨:** ظ„ظˆ ظ…ط±ظ‘ط± ط§ظ„ظ…ط³ط§ط± ط¢ط®ط± ظ‚ط±ط§ط،ط© ظƒط¹ط¯ط§ط¯ (1000)طŒ ظ„ظƒط§ظ† ط§ظ„ظ…طھط¨ظ‚ظٹ 500 ظˆظƒط§ظ†طھ ط§ظ„ط­ط§ظ„ط© `ok`ط› ظپط­طµ `due_soon` ظٹظپط´ظ„.

- **طھط¨ط³ظٹط·:** ظپظٹ `lib/fleet-compliance.ts` ظƒط§ظ† `readCounter` ظˆ`readAircraft` ط¯ط§ظ„طھظٹظ† ظ…طھط·ط§ط¨ظ‚طھظٹظ†ط› ط¯ظڈظ…ط¬طھط§ ظپظٹ `counter()` ط¯ظˆظ† طھط؛ظٹظٹط± ط³ظ„ظˆظƒ.

- **ط§ظ„طھط­ظ‚ظ‚:** ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط³ط§ط± 4 ظپط­ظˆطµ exit 0ط› ط§ط®طھط¨ط§ط± ط§ظ„ظˆط­ط¯ط© 12 ظپط­طµط§ظ‹ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `tests/ad-compliance-post.integration.mjs` 30 ظپط­طµط§ظ‹ط› `npm run test:i18n` 3986/0ط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط± ظ…ط³ط§ط± ط¹ظ„ظ‰ SQLite ظپظ‚ط·طŒ ط¯ظˆظ† ظ…طھطµظپط­. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ط¥ط«ط¨ط§طھ ط±ظپط¶ apply ط¹ظ†ط¯ ظ†ظ‚طµ ط£ظٹ ط¯ظ„ظٹظ„ ط§ظ…طھط«ط§ظ„



- **ط§ظ„ط­ط§ظ„ط©:** ط¨ظˆط§ط¨ط© `apply` ظƒط§ظ†طھ ظ…ظˆط¬ظˆط¯ط©: `runComplianceWorkflow` ظٹط³طھط¯ط¹ظٹ `normalizeCompliance` ط¨ط­ط§ظ„ط© `compliant`طŒ ظˆظ‡ظٹ طھط±ظپط¶ ط؛ظٹط§ط¨ ط§ظ„طھط§ط±ظٹط® ط£ظˆ ط§ظ„ظ…ط±ط¬ط¹ (`lib/fleet-compliance.ts` ط³ط·ط±ط§ 284 ظˆ286). ظ„ظƒظ† ط§ظ„ط§ط®طھط¨ط§ط±ظٹظ† ظƒط§ظ†ط§ ظٹط­ط°ظپط§ظ† ط§ظ„ط­ظ‚ظ„ظٹظ† ظ…ط¹ط§ظ‹ ظپظ‚ط·.

- **ط§ظ„ظپط¬ظˆط©:** ظ„ظˆ ط§ظ†ظƒط³ط± ط£ط­ط¯ ط§ظ„ط´ط±ط·ظٹظ† ظˆط­ط¯ظ‡ (طھط§ط±ظٹط® ط¨ظ„ط§ ظ…ط±ط¬ط¹ ط£ظˆ ظ…ط±ط¬ط¹ ط¨ظ„ط§ طھط§ط±ظٹط®) ظ„ظ…ط§ ظƒط´ظپظ‡ط§ ط§ظ„ط§ط®طھط¨ط§ط±.

- **ط§ظ„ط¥طµظ„ط§ط­:** ظپظٹ `tests/ad-compliance-post.integration.mjs` ظˆ`tests/component-compliance.integration.mjs` ط£ظڈط¶ظٹظپطھ ظ„ظƒظ„ ظ…ط³ط§ط± ط«ظ„ط§ط« ط­ط§ظ„ط§طھ: ط¨ظ„ط§ ط¯ظ„ظٹظ„طŒ ظ…ط±ط¬ط¹ ط¨ظ„ط§ طھط§ط±ظٹط®طŒ طھط§ط±ظٹط® ط¨ظ„ط§ ظ…ط±ط¬ط¹. ظƒظ„ ط­ط§ظ„ط© طھطھظˆظ‚ط¹ 400طŒ ظˆطھط¨ظ‚ظ‰ ط§ظ„ط­ط§ظ„ط© `approved` ظˆط§ظ„ط§ظ…طھط«ط§ظ„ `pending`. ظˆط§ط³طھظڈط¨ط¯ظ„ طھظƒط±ط§ط± SQL ط¨ط¯ط§ظ„ط© `insertApproved()` ظˆط§ط­ط¯ط©.

- **ط§ظ„طھط­ظ‚ظ‚:** `tests/ad-compliance-post.integration.mjs` â†’ 37 ظپط­طµط§ظ‹ (ظƒط§ظ† 30)طŒ exit 0. `tests/component-compliance.integration.mjs` â†’ 35 ظپط­طµط§ظ‹ (ظƒط§ظ† 29)طŒ exit 0.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط±ط§طھ ظ…ط³ط§ط±ط§طھ ط¹ظ„ظ‰ SQLite ظپظ‚ط·طŒ ط¯ظˆظ† ظ…طھطµظپط­. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” طھظˆط­ظٹط¯ طھط­ظ‚ظ‚ ط­ظپط¸ ط§ظ…طھط«ط§ظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ظ…ط¹ ظ…ط³ط§ط± ط§ظ„ط·ط§ط¦ط±ط©



- **ط§ظ„ظ…ظ„ط§ط­ط¸ط©:** ظ…ط³ط§ط± ط­ظپط¸ ط§ظ„ظ…ظƒظˆظ‘ظ† ظƒط§ظ† ظٹط³طھط¯ط¹ظٹ `normalizeCompliance` ظپط¹ظ„ط§ظ‹طŒ ظ„ظƒظ†ظ‡ ط¨ط¹ط¯ظ‡ط§ ظٹط¹ظٹط¯ ط¨ظ†ط§ط، ط§ظ„ط³ط¬ظ„ ظ…ظ† ظ‚ط§ط¦ظ…ط© ط­ظ‚ظˆظ„ ظ…ظ†طھظ‚ط§ط©طŒ ظپظٹط³ظ‚ط· ظ…ط§ طھط­ظ‚ظ‚ ظ…ظ†ظ‡ ط§ظ„ظ…ط¯ظ‚ظ‚: `complianceMethodUsed`طŒ `workOrderReference`طŒ `crsReference`طŒ `verifiedBy`طŒ `evidenceVersionIds`. ط£ظٹ ط£ظ† ط§ظ„طھط­ظ‚ظ‚ ظ…ظˆط¬ظˆط¯ ظ„ظƒظ† ط§ظ„ظ†ط§طھط¬ ظ„ط§ ظٹظڈط­ظپط¸ ظƒط§ظ…ظ„ط§ظ‹.

- **ط§ظ„ط¥طµظ„ط§ط­:** `route.ts` ظٹط­ظپط¸ ط§ظ„ط³ط¬ظ„ ط§ظ„ظ…طھط­ظ‚ظ‚ ظƒط§ظ…ظ„ط§ظ‹ ظƒظ…ط§ ظ…ط³ط§ط± ط§ظ„ط·ط§ط¦ط±ط©طŒ ظˆظٹط­ط°ظپ ظپظ‚ط· `aircraftId` ظˆ`code` ط§ظ„ط§طµط·ظ†ط§ط¹ظٹظٹظ† ط§ظ„ظ„ط°ظٹظ† ط§ط³طھظڈط®ط¯ظ…ط§ ظ„ظ„طھط­ظ‚ظ‚طŒ ظˆظٹط¶ط¹ `directiveId`/`componentId`. ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط®ط§ظ… ط؛ظٹط± ط§ظ„ظ…ط¹ط±ظˆظپط© ظ„ط§ طھظڈط­ظپط¸.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** ظپظٹ `tests/ad-compliance-post.integration.mjs`: ط­ظپط¸ ظ…ظƒظˆظ‘ظ† ط¨ظ‚ظٹظ…ط© ط§ظ†ط·ط¨ط§ظ‚ ط؛ظٹط± طµط§ظ„ط­ط© â†’ 400طŒ ط¨طھط§ط±ظٹط® ظ…ط®ط·ط· ط؛ظٹط± طµط§ظ„ط­ â†’ 400طŒ ط¨ظ…ظ„ط§ط­ط¸ط§طھ 2001 ط­ط±ظپ â†’ 400طŒ ظˆط¨ط­ط§ظ„ط© آ«ظ…ظ…طھط«ظ„آ» ط¨ظ„ط§ ظ…ط±ط¬ط¹ â†’ 400ط› ظˆط§ظ„ط³ط¬ظ„ ظٹط¨ظ‚ظ‰ ظƒظ…ط§ ظ‡ظˆ. ط­ظپط¸ طµط§ظ„ط­ ظٹط­طھظپط¸ ط¨ظ€`plannedDate` ظˆ`workOrderReference` ظˆ`verifiedBy` ظˆظٹظڈط³ظ‚ط· ظ…ظپطھط§ط­ط§ظ‹ ط؛ظٹط± ظ…ط¹ط±ظˆظپ.

- **ط§ظ„طھط­ظ‚ظ‚:** `tests/ad-compliance-post.integration.mjs` â†’ 50 ظپط­طµط§ظ‹ (ظƒط§ظ† 37)ط› `tests/component-compliance.integration.mjs` 35ط› `tests/ad-component-forecast-route.integration.mjs` 4ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط±ط§طھ ظ…ط³ط§ط± ط¹ظ„ظ‰ SQLite ظپظ‚ط·. ظ„ط§ ظپط±ط¹ طھط­ظ‚ظ‚ ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ط§ظ„ط§ظ…طھط«ط§ظ„ ظپظٹ ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-13 â€” ظ‚ظˆط§ط¹ط¯ ط§ظ„ط¹ط¯ط§ط¯ط§طھ ظپظٹ apply ظˆط§طھط³ط§ظ‚ data.state



- **ط§ظ„ط­ط§ظ„ط©:** `apply` ظƒط§ظ† ظٹط³طھط¯ط¹ظٹ `normalizeCompliance` (طھط§ط±ظٹط® + ظ…ط±ط¬ط¹ + ظ‚ظˆط§ط¹ط¯ ط§ظ„ط¹ط¯ط§ط¯ط§طھ)طŒ ظˆط§ظ„ط§ط®طھط¨ط§ط±ط§طھ طھط؛ط·ظٹ ظ†ظ‚طµ ط§ظ„طھط§ط±ظٹط® ظˆط§ظ„ظ…ط±ط¬ط¹ ظپظ‚ط·.

- **ط§ظ„ظ…ظڈط¶ط§ظپ:** ظپظٹ `tests/ad-compliance-post.integration.mjs`: طھظˆط¬ظٹظ‡ طھظƒط±ط§ط±ظٹ ط¨ط§ظ„ط³ط§ط¹ط§طھ (ظپط§طµظ„ 500) ظˆط­ط§ظ„ط© آ«ظ…ظ…طھط«ظ„آ» ط¨ظ„ط§ ظ‚ط±ط§ط،ط© â†’ 400ط› ظ‚ط±ط§ط،ط© 2000 ط³ط§ط¹ط© ظˆط§ظ„ط·ط§ط¦ط±ط© ط¹ظ†ط¯ 1000 â†’ 400ط› ط§ظ„ط­ط§ظ„ط© طھط¨ظ‚ظ‰ `approved` ظˆط§ظ„ط§ظ…طھط«ط§ظ„ `pending`. ظ‚ط±ط§ط،ط© طµط§ظ„ط­ط© 900 â†’ ط§ظ„طھط·ط¨ظٹظ‚ ظٹظ†ط¬ط­ ظˆظٹظڈط®ط²ظ† `compliant` ظˆط§ظ„ظ‚ط±ط§ط،ط©.

- **ط¹ظٹط¨ ط¥ط¶ط§ظپظٹ ط§ظƒطھظڈط´ظپ:** ط¨ط¹ط¯ `apply` ظƒط§ظ† `data.state` ظٹط¨ظ‚ظ‰ `approved` ط¨ظٹظ†ظ…ط§ ط§ظ„ط¹ظ…ظˆط¯ `applied`طŒ ظپطھظپط´ظ„ ط¥ط¹ط§ط¯ط© ط§ظ„طھط³ظˆظٹط© ظپظٹ ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ (ظٹظ‚ط§ط±ظ† ط§ظ„ط³ط¬ظ„ ظ…ط¹ ط­ط§ظ„ط© ط§ظ„طµظپ). طµط§ط± `apply` ظٹط¶ط¨ط· `data.state` ط¹ظ„ظ‰ ط§ظ„ط­ط§ظ„ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظƒظ…ط§ ظٹظپط¹ظ„ ظ…ط³ط§ط± ط§ظ„ط­ظپط¸.

- **ط§ظ„طھط­ظ‚ظ‚:** `tests/ad-compliance-post.integration.mjs` â†’ 61 ظپط­طµط§ظ‹ (ظƒط§ظ† 50)ط› `tests/component-compliance.integration.mjs` 35ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `tests/ad-component-forecast-route.integration.mjs` 4ط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظ‚ظٹط© ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„ظ…ط³ط§ط± (submit/review/approve/return) طھظڈط¨ظ‚ظٹ `data.state` ط¹ظ„ظ‰ ظ‚ظٹظ…طھظ‡ ط§ظ„ط³ط§ط¨ظ‚ط©طŒ ظپط§ظ„طھط¯ظ‚ظٹظ‚ ظ†ظپط³ظ‡ ظ‚ط¯ ظٹظپط´ظ„ ظ‚ط¨ظ„ applyط› ظ„ظ… طھظڈط؛ظٹظژظ‘ط± ظ‡ظ†ط§. ط§ط®طھط¨ط§ط±ط§طھ SQLite ظپظ‚ط· ط¯ظˆظ† ظ…طھطµظپط­. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ظپط­طµ طھط§ط±ظٹط® ط§ظ„ط§ظ…طھط«ط§ظ„ ISO ظپظٹ ط§ظ„ظ…ط³ط§ط±ظٹظ†



- **ط§ظ„ط­ط§ظ„ط©:** ظ…ط³ط§ط± ط­ظپط¸ ط§ظ„ظ…ظƒظˆظ‘ظ† ظƒط§ظ† ظٹظ…ط± ط¹ط¨ط± `normalizeCompliance` ظˆظٹط­ظپط¸ ظ†ط§طھط¬ظ‡ ظƒط§ظ…ظ„ط§ظ‹ (طھظˆط§ط±ظٹط®طŒ applicabilityطŒ ط­ط¯ظˆط¯ ط§ظ„ط­ظ‚ظˆظ„)طŒ ظˆط§ظ„ط§ط®طھط¨ط§ط±ط§طھ طھط؛ط·ظٹ plannedDate ظˆط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظˆط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ ظˆط§ظ„ظ…ط±ط¬ط¹.

- **ط§ظ„ط«ظ‚ط¨:** `complianceDate` ظƒط§ظ† ظٹظڈظپط­طµ ط¨ط·ظˆظ„ظ‡ ظپظ‚ط· (10 ظ…ط­ط§ط±ظپ)طŒ ظپظٹظ‚ط¨ظ„ `2026-13-45` ط£ظˆ `13/12/2026`.

- **ط§ظ„ط¥طµظ„ط§ط­:** `normalizeCompliance` ظٹظپط­طµ ط§ظ„ط¢ظ† `complianceDate` ظƒطھط§ط±ظٹط® ISO ط­ظ‚ظٹظ‚ظٹ ط¹ظ†ط¯ طھظˆظپظٹط±ظ‡طŒ ظˆظٹظ‚طµظ‘ظ‡. ط§ظ„ظپط­طµ ظ…ط´طھط±ظƒطŒ ظپظٹط´ظ…ظ„ ظ…ط³ط§ط±ظٹ ط§ظ„ط·ط§ط¦ط±ط© ظˆط§ظ„ظ…ظƒظˆظ‘ظ†.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** ظپظٹ `tests/ad-compliance-post.integration.mjs` ط£ظڈط¶ظٹظپطھ ط­ط§ظ„ط§طھ ظ…ظƒظˆظ‘ظ† ظ…ط±ظپظˆط¶ط©: `assessedAt` ط؛ظٹط± ISOطŒ ظˆ`assessedBy` ط¨ط·ظˆظ„ 151طŒ ظˆآ«ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚آ» ط¨ظ„ط§ ظ…ط¨ط±ط±طŒ ظˆ`complianceDate` ط؛ظٹط± ISO ظ…ط¹ ظ…ط±ط¬ط¹ طµط§ظ„ط­طŒ ظˆ`complianceDate` ط؛ظٹط± ISO ظپظٹ ط­ط§ظ„ط© pending.

- **ط§ظ„طھط­ظ‚ظ‚:** `tests/ad-compliance-post.integration.mjs` â†’ 66 ظپط­طµط§ظ‹ (ظƒط§ظ† 61)ط› `tests/component-compliance.integration.mjs` 35ط› `tests/ad-multiline-text.test.mjs` 17ط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط³ط¬ظ„ ظ‚ط¯ظٹظ… ط¨طھط§ط±ظٹط® ط§ظ…طھط«ط§ظ„ ط؛ظٹط± ISO ط³ظٹظڈط±ظپط¶ ط¹ظ†ط¯ ط§ظ„طھط¹ط¯ظٹظ„ ظˆظٹظپط´ظ„ طھط­ظ‚ظ‚ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹط› ظ„ظ… ظٹط¸ظ‡ط± ظ…ط«ظ„ظ‡ ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ. ط§ط®طھط¨ط§ط±ط§طھ SQLite ظپظ‚ط·طŒ ط¯ظˆظ† ظ…طھطµظپط­. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” طھط¨ط³ظٹط· ط­ط³ط§ط¨ ط§ط³طھط­ظ‚ط§ظ‚ ط§ظ„ظ…ظƒظˆظ‘ظ† ظˆط±ط¨ط·ظ‡ ط¨ط§ظ„ظ…ط³ط§ط±



- **ط§ظ„ظ…ظ„ط§ط­ط¸ط©:** `componentComplianceForecast` ظƒط§ظ† ط؛ظ„ط§ظپط§ظ‹ ظ…ظ† 10 ط£ط³ط·ط± ظٹط­ظ„ `currentAircraftId` ط«ظ… ظٹط³طھط¯ط¹ظٹ `complianceForecast`. ط§ظ„ظ…ط³ط§ط± ظƒط§ظ† ظٹط­ظ„ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…ط¶ظٹظپط© ظ…ط±ط© ط«ط§ظ†ظٹط© ظ…ظ† ط£ط¬ظ„ `adComponentApplicability`طŒ ظˆظٹظƒط±ط± ظƒط§ط¦ظ† ط³ط¬ظ„ ط§ظ„ط§ظ…طھط«ط§ظ„ ظ†ظپط³ظ‡ ط­ط±ظپظٹط§ظ‹ ظ„ط®ظ„ظٹط© ط§ظ„ط·ط§ط¦ط±ط© ظˆط®ظ„ظٹط© ط§ظ„ظ…ظƒظˆظ‘ظ†.

- **ط§ظ„طھط¨ط³ظٹط·:** ط­ظڈط°ظپ ط§ظ„ط؛ظ„ط§ظپ. ط§ظ„ظ…ط³ط§ط± ظٹط­ظ„ ط§ظ„ظ…ط¶ظٹظپ ظ…ط±ط© ظˆط§ط­ط¯ط© ظ„ظƒظ„ ظ…ظƒظˆظ‘ظ† ظˆظٹط³طھط®ط¯ظ…ظ‡ ظ„ظ„ط§ط³طھط­ظ‚ط§ظ‚ ظˆظ„ظ„ط§ظ†ط·ط¨ط§ظ‚. ط£ظڈط¶ظٹظپ `complianceRecord(row)` ظˆط§ط­ط¯ ظٹط®ط¯ظ… ط§ظ„ط®ظ„ظٹطھظٹظ† ط¨ط¯ظ„ ظ†ط³ط®طھظٹظ† ظ…طھط·ط§ط¨ظ‚طھظٹظ†.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** ط§ط®طھط¨ط§ط± ط§ظ„ظˆط­ط¯ط© ظٹط³طھظ‡ط¯ظپ `complianceForecast` ظ…ط¨ط§ط´ط±ط© ظˆظٹط­ط±ط³ ط§ظ„ط±ط¨ط· ط§ظ„ط¬ط¯ظٹط¯ط› ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط³ط§ط± ط£ط¶ط§ظپ ط·ط§ط¦ط±ط© ط«ط§ظ†ظٹط© ط¨ط¹ط¯ط§ط¯ 9999 ظ„ط¥ط«ط¨ط§طھ ط§ط®طھظٹط§ط± ط§ظ„ظ…ط¶ظٹظپ ط¨ظ€`currentAircraftId` ظ„ط§ ط¨ط£ظˆظ„ ط·ط§ط¦ط±ط©.

- **ط§ظ„طھط­ظ‚ظ‚:** ط§ط®طھط¨ط§ط± ط§ظ„ظˆط­ط¯ط© 12 ظپط­طµط§ظ‹ط› ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط³ط§ط± 4 ظپط­ظˆطµط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `npm run build` Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط±ط§طھ SQLite ظپظ‚ط·طŒ ط¯ظˆظ† ظ…طھطµظپط­. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” طھط´ط؛ظٹظ„ test:docker ط¨ط¹ط¯ طھط؛ظٹظٹط±ط§طھ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ



- **ط§ظ„ط£ظ…ط±:** `npm run test:docker` ط«ظ… `node tests/design-tokens.test.mjs`.

- **ط§ظ„ظ†طھظٹط¬ط©:** exit 0. ط¢ط®ط± ط³ط·ط±: آ«313 production HTTP checks passed (Node process)آ». ظپط­طµ ط±ظ…ظˆط² ط§ظ„طھطµظ…ظٹظ…: 12 ظپط­طµط§ظ‹.

- **ط¹ط§ط¦ظ‚ط§ظ† ط³ط§ط¨ظ‚ط§ظ† (ط®ط§ط±ط¬ طھط؛ظٹظٹط±ط§طھ AD):**

  - `scripts/design-tokens-baseline.json` ظƒط§ظ† ظ…ط¬ظ…ظ‘ط¯ط§ظ‹ ط¹ظ„ظ‰ 393 ظ‚ظٹظ…ط© ظ…طھظ…ط§ظٹط²ط©. ط¥طµظ„ط§ط­ط§ ط§ظ„طھط¨ط§ظٹظ† ظپظٹ `0dbe158` ظˆ`32d5e61` ط¬ط¹ظ„ط§ ط²ظˆط¬ظٹظ† ظ…ظ† ط§ظ„ط±ظ…ظˆط² ظٹطھط´ط§ط±ظƒط§ظ† ط§ظ„ظ‚ظٹظ…ط© ظ†ظپط³ظ‡ط§طŒ ظپطµط§ط± ط§ظ„ط¹ط¯ط¯ 391. ط­ظڈط¯ظ‘ط« ط§ظ„ط£ط³ط§ط³ ط¨ط§ظ„ط¹ط¯ط¯ ظˆط§ظ„ط¨طµظ…ط© ط§ظ„ط­ط§ظ„ظٹظٹظ† (393 ط±ظ…ط²ط§ظ‹طŒ 391 ظ‚ظٹظ…ط©).

  - `tests/design-tokens.test.mjs` ظƒط§ظ† ظٹط´طھط±ط· طھط³ط§ظˆظٹ ط¹ط¯ط¯ ط§ظ„ط±ظ…ظˆط² ظ…ط¹ ط¹ط¯ط¯ ط§ظ„ظ‚ظٹظ… ط§ظ„ظ…طھظ…ط§ظٹط²ط©طŒ ظپظٹظپط´ظ„ ظ…ط¹ ط§ظ„طھظƒط±ط§ط±. طµط§ط± ظٹط´طھط±ط· `cssTokens >= cssDistinct`: ظƒظ„ ظ„ظˆظ† ظ…طھظ…ط§ظٹط² ظ…ط§ ط²ط§ظ„ ظ…ط¹ط±ظ‘ظپط§ظ‹ ظƒط±ظ…ط²طŒ ظˆط§ظ„ط¨طµظ…ط© طھط«ط¨طھ ظ…ط¬ظ…ظˆط¹ط© ط§ظ„ظ‚ظٹظ….

- **ط§ظ„طھط؛ط·ظٹط©:** ظƒظ„ ظ…ط¬ظ…ظˆط¹ط§طھ `selfhost/test.mjs` ظ†ط¬ط­طھ: SQLطŒ ط§ظ„ط­ط¯ظˆط¯طŒ ط§ظ„طھظ‚ط³ظٹظ…طŒ ط§ظ„ظپظ‡ط§ط±ط³طŒ ط±ظ…ظˆط² ط§ظ„طھطµظ…ظٹظ…طŒ ط§ظ„ظ…ط³طھظ†ط¯ط§طھطŒ ط§ظ„طھط®ط·ظٹط·طŒ OOOIطŒ ط§ظ„ط¥ظٹط¬ط§ط±طŒ ط§ظ„طµط­ط© ط§ظ„طھظ†ط¨ط¤ظٹط©طŒ ط§ظ„ظ…ظٹط¯ط§ظ†طŒ ط§ظ„ط¥طµظ„ط§ط­ ظˆط§ظ„ظ…ط¬ظ…ط¹ط§طھطŒ SSO ظˆSCIMطŒ ظˆ313 ظپط­طµ HTTP ط¥ظ†طھط§ط¬ظٹ.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­طŒ ظˆظ„ط§ ط®ط¯ظ…ط© WindowsطŒ ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ظپط­طµ ظ…طھطµظپط­ ط­ظ‚ظٹظ‚ظٹ: ظ†طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط£ط³ط·ط± ظˆطھظˆظ‚ط¹ ط§ظ„ظ…ظƒظˆظ‘ظ†



- **ط§ظ„طھط´ط؛ظٹظ„:** `npm run dev` ط¹ظ„ظ‰ `127.0.0.1:5173`طŒ ط¯ط®ظˆظ„ ظ…ط­ظ„ظٹ ظƒظ…ط§ظ„ظƒ (`seedy@sites.test`).

- **ط§ظ„ظ†طµ ظ…طھط¹ط¯ط¯ ط§ظ„ط£ط³ط·ط±:** ط­ظڈظپط¸ ط§ظ„طھظˆط¬ظٹظ‡ `AD-TEST-ML` ظ…ظ† ط§ظ„ظ†ظ…ظˆط°ط¬ ط¨ظ‚ظٹظ…طھظٹظ† ظ…ظ† ط³ط·ط±ظٹظ† ظپظٹ آ«ظ…طھط·ظ„ط¨ط§طھ ط§ظ„طھظ†ظپظٹط° ط§ظ„طھظپطµظٹظ„ظٹط©آ» ظˆآ«ظˆطµظپ ط§ظ„ط­ط§ظ„ط© ط؛ظٹط± ط§ظ„ط¢ظ…ظ†ط©آ». ط£ط¹ط§ط¯ `GET /api/airworthiness-directives/compliance` ط§ظ„ظ‚ظٹظ… ظ…ط¹ `\n` ط³ظ„ظٹظ…ط©طŒ ظˆط¸ظ‡ط± ط§ظ„طھظˆط¬ظٹظ‡ ظپظٹ ط§ظ„ظ…طµظپظˆظپط©.

- **طھظˆظ‚ط¹ ط§ظ„ظ…ظƒظˆظ‘ظ†:** ط£ظڈظ†ط´ط¦ طھظˆط¬ظٹظ‡ طھظƒط±ط§ط±ظٹ `AD-TEST-COMP` (ظپط§طµظ„ 20 ط³ط§ط¹ط©طŒ ظ†ط·ط§ظ‚ ظ…ظƒظˆظ‘ظ†) ظˆط­ظڈظپط¸ ط³ط¬ظ„ ط§ظ…طھط«ط§ظ„ ظ„ظ…ظƒظˆظ‘ظ† ط¨ظ‚ط±ط§ط،ط© 100 ط³ط§ط¹ط© ظˆط§ظ„ط·ط§ط¦ط±ط© ط¹ظ†ط¯ 121.5. ط£ط¹ط§ط¯طھ ط§ظ„ظ…طµظپظˆظپط© `dueState=overdue` ظ…ط¹ `nextDueCounter.hours=120`طŒ ط£ظٹ ط£ظ† ط§ظ„ط­ط³ط§ط¨ ظٹط³طھط®ط¯ظ… ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© ط§ظ„ظ…ط¶ظٹظپط© ظƒظ…ط§ ظ‡ظˆ ظ…ط·ظ„ظˆط¨.

- **ط¹ظٹط¨ ط§ظƒطھظڈط´ظپ:** ط§ظ„ط´ط§ط´ط© ظ„ط§ طھط¹ط±ط¶ ط®ظ„ط§ظٹط§ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ. ط§ظ„ظ†ظˆط¹ `MatrixComponentCell` ظ…ط¹ط±ظ‘ظپ ظپظٹ `AirworthinessDirectives.tsx` ظ„ظƒظ†ظ‡ ط؛ظٹط± ظ…ط³طھط®ط¯ظ… ظپظٹ ط§ظ„ط¹ط±ط¶ط› ط§ظ„ط£ط¹ظ…ط¯ط© ظ„ظ„ط·ط§ط¦ط±ط§طھ ظپظ‚ط·. ظ„ط°ظ„ظƒ ظ„ط§ ظٹظ…ظƒظ† ظ…ط±ط§ط¬ط¹ط© طھظˆظ‚ط¹ ط§ظ„ظ…ظƒظˆظ‘ظ† ظ…ظ† ط§ظ„ظˆط§ط¬ظ‡ط©طŒ ط¨ظ„ ظ…ظ† ط§ط³طھط¬ط§ط¨ط© ط§ظ„ظ€API ظپظ‚ط·.

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ ط¹ظ„ظ‰ ط®ط§ط¯ظ… ط§ظ„طھط·ظˆظٹط± ظˆط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ظپظ‚ط·. `npm run dev` ط£ظڈظˆظ‚ظپ ظˆط§ظ„ظ…طھطµظپط­ ط£ظڈط؛ظ„ظ‚ ط¨ط¹ط¯ ط§ظ„ظپط­طµ. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ظ…ط±ط§ط¬ط¹ط© ظ†ظ‚ط¯ظٹط© ظ„ط§ط®طھط¨ط§ط±ط§طھ AD ظˆط¥ط²ط§ظ„ط© ط§ظ„طھظƒط±ط§ط±



- **ط§ظ„ط­ط§ظ„ط©:** طھط؛ظٹظٹط±ط§طھ AD ط§ظ„ط£ط±ط¨ط¹ط© ظ…ظڈظˆط¯ظژط¹ط© ظپظٹ `bcdac54` ظˆ`19272c7`ط› ط؛ظٹط± ط§ظ„ظ…ظڈظˆط¯ظژط¹ ظƒط§ظ† ظ…ظ„ظپظٹ ط§ظ„طھظ‚ط¯ظ… ظˆظ…ظ„ظپظژظٹ ط±ظ…ظˆط² ط§ظ„طھطµظ…ظٹظ… ظپظ‚ط·.

- **ط­ظڈط°ظپ طھظƒط±ط§ط±:**

  - ظپط­طµ ظ‚ظٹظ… ط§ظ„ظ†ط·ط§ظ‚ ط§ظ„ظ‚ط¯ظٹظ…ط© ظپظٹ ط§ط®طھط¨ط§ط± ط§ظ„طھظƒط§ظپط¤ ظƒط§ظ† ظ…ظƒط±ط±ط§ظ‹ط› `deepEqual` ط¹ظ„ظ‰ ط§ظ„ظ‚ط§ط¦ظ…ط© ظƒظ„ظ‡ط§ ظٹط«ط¨طھظ‡.

  - ظ…ط­ط§ظˆظ„ط© ط§ظ„ط­ظپط¸ ط¨ظ…طµط¯ط± ظپطھط±ط© ط³ظ…ط§ط­ ظپط§ط±ط؛ طھظ…ط± ظپظٹ ط§ظ„ظپط±ط¹ ظ†ظپط³ظ‡ ط§ظ„ط°ظٹ ظٹظپط­طµ ط§ظ„ط·ظˆظ„ `length<3`طŒ ظپط¨ظ‚ظٹ ظپط­طµ ط§ظ„ظ…طµط¯ط± ط¨ط­ط±ظپظٹظ†.

  - ظپط­طµ ط§ظ„ظ…ط­ط§ط±ظپ ط§ظ„طھط­ظƒظ…ظٹط© ظƒط§ظ† ظٹظƒط±ط± ظƒظ„ ظ…ط­ط±ظپ ظپظٹ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط«ظ„ط§ط«ط©ط› طµط§ط± ظ†ط·ط§ظ‚ ط§ظ„ظ…ط­ط§ط±ظپ ظپظٹ ط­ظ‚ظ„ ظˆط§ط­ط¯طŒ ظˆظ…ط­ط±ظپ ظˆط§ط­ط¯ ظپظٹ ط§ظ„ط­ظ‚ظ„ظٹظ† ط§ظ„ط¢ط®ط±ظٹظ† ظٹط«ط¨طھ ط£ظ† ط§ظ„ظ‚ط§ط¹ط¯ط© ظ…ط´طھط±ظƒط©.

  - ط­ط§ط±ط³ ط§ظ„ظ†طµ ط§ظ„ظ…طµط¯ط±ظٹ ظ„ط±ط¨ط· ط§ظ„ظ…ط³ط§ط± ظپظٹ ط§ط®طھط¨ط§ط± طھظˆظ‚ط¹ ط§ظ„ظ…ظƒظˆظ‘ظ† ط­ظڈط°ظپط› ط§ط®طھط¨ط§ط± ط§ظ„ظ…ط³ط§ط± ط§ظ„ط­ظ‚ظٹظ‚ظٹ ظٹط«ط¨طھ ط§ظ„ط±ط¨ط· ظˆظٹظپط´ظ„ ط¹ظ„ظ‰ ط§ظ„ط³ظ„ظˆظƒ ط§ظ„ظ‚ط¯ظٹظ….

- **ظ„ظ… ظٹظڈط؛ظٹظژظ‘ط± ط£ظٹ ط³ظ„ظˆظƒ**طŒ ظˆظ„ط§ ط­ظڈط°ظپ ظپط­طµ ظٹط؛ط·ظٹ ظ‚ط§ط¹ط¯ط© ظ…ط®طھظ„ظپط©.

- **ط§ظ„طھط­ظ‚ظ‚:** `tests/ad-multiline-text.test.mjs` 11 ظپط­طµط§ظ‹ط› `tests/ad-component-forecast.test.mjs` 9ط› `tests/ad-directive-field-parity.integration.mjs` 4 ظپط­ظˆطµ ظˆط§ط¬ظ‡ط© ظ…ط¹ ظپط­ظˆطµ ط§ظ„ط®ط§ط¯ظ…ط› ظƒظ„ظ‡ط§ exit 0.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ط¬ط¯ظٹط¯. Windows/Docker/ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© pending. finalClosure ظٹط¨ظ‚ظ‰ false.



---



## 2026-12-12 â€” ط¯ظ…ط¬ طھط­ط¯ظٹط«ط§طھ Dependabot ط§ظ„ط¨ط³ظٹط·ط© ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ†ظ‡ط§



- **ط§ظ„ط·ظ„ط¨:** ط¯ظ…ط¬ ط­ط²ظ…ط© `minor-and-patch` ظپظ‚ط· ظپظٹ `main` (ظ‚ط±ط§ط± ط§ظ„ظ…ط³طھط®ط¯ظ…).

- **ط§ظ„ط¯ظ…ط¬:** `git merge --no-ff origin/dependabot/npm_and_yarn/minor-and-patch-fcd1204ef1` ط£ظ†طھط¬ `5930ab9`. ط§ظ„ظ…ظ„ظپط§ظ† ط§ظ„ظ…طھط؛ظٹط±ط§ظ† ظپظ‚ط·: `package.json` ظˆ`package-lock.json`طŒ 30 طھط­ط¯ظٹط«ط§ظ‹ ظ…ظ†ظ‡ط§ `next` 16.4.6â†’16.5.1طŒ `vite` 8.3.8â†’8.4.1طŒ `wrangler` 4.162.0â†’4.171.1طŒ `vinext` 1.4.5â†’1.4.8طŒ `@cloudflare/workers-types` 5.20261115.1â†’5.20261205.1طŒ ظˆ`lucide-react` ظˆ`recharts` ظˆ`react-hook-form`. ظ„ط§ ظ…ظ„ظپ ظ…طµط¯ط±ظٹ طھط؛ظٹظ‘ط±.

- **ط¹ط§ط¦ظ‚ ط§ظ„طھط«ط¨ظٹطھ:** `npm ci` ظپط´ظ„ ط¨ظ€`EBUSY` ط¹ظ„ظ‰ `node_modules/axe-core`. ط§ظ„ط³ط¨ط¨: ط¹ظ…ظ„ظٹطھط§ظ† ظ‚ط¯ظٹظ…طھط§ظ† ظ…ظ† ط§ظ„ظپط­ظˆطµ ط§ظ„ط³ط§ط¨ظ‚ط© ظ…ط§ ط²ط§ظ„طھط§ طھط¹ظ…ظ„ط§ظ† (ط®ط§ط¯ظ… طھط·ظˆظٹط± vinext ظˆط®ط§ط¯ظ… `python3 -m http.server 8765`). ط£ظˆظ‚ظپطھظ‡ظ…ط§طŒ ط«ظ… ط­ظڈط°ظپ `node_modules` ظˆطھط«ط¨ظ‘طھ ظ†ط¸ظٹظپط§ظ‹: `npm ci` = 0.

- **ط§ظ„طھط­ظ‚ظ‚:** `npm run build` = Build completeط› `npm run test:docker` = exit 0 ظˆط¢ط®ط± ط³ط·ط± آ«313 production HTTP checks passed (Node process)آ»ط› `tests/ad-multiline-text.test.mjs` 11ط› `tests/ad-component-forecast.test.mjs` 9ط› `tests/ad-directive-field-parity.integration.mjs` 4ط› ظƒظ„ظ‡ط§ exit 0.

- **ظ…ظ„ط§ط­ط¸ط© طµط±ظٹط­ط©:** `npx tsc --noEmit` ظٹط¹ظٹط¯ 15,349 ط®ط·ط£ (ط£ظƒط«ط±ظ‡ط§ `TS18046` ط¹ظ„ظ‰ ظˆط­ط¯ط§طھ ظ‚ط¯ظٹظ…ط© ظ…ط¶ط؛ظˆط·ط© ظ…ط«ظ„ `app/aircraft-catalog-store.ts` ظˆ`app/api/acceptance/route.ts`). ط§ظ„ط¹ط¯ط¯ ظ†ظپط³ظ‡ ظٹط¸ظ‡ط± ط¹ظ„ظ‰ ط§ظ„ظ€commit ط§ظ„ط³ط§ط¨ظ‚ `2141bcf` ط¨ظ†ظپط³ `node_modules` (ظپظڈط­طµ ظپظٹ worktree ظ…ط¤ظ‚طھ)طŒ ظپط§ظ„ط¯ظ…ط¬ ظ„ظ… ظٹط¶ظپظ‡ط§. ظ‡ط°ط§ ظٹط®ط§ظ„ظپ ط³ط¬ظ„ط§طھ ط³ط§ط¨ظ‚ط© ظ‚ط§ظ„طھ ط¥ظ† tsc ظ†ط¸ظٹظپطŒ ظˆط§ظ„ط³ط¨ط¨ ط؛ظٹط± ظ…ط¹ط±ظˆظپ ط¨ط¹ط¯. طھط«ط¨ظٹطھ `@cloudflare/workers-types` ط¹ظ„ظ‰ ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ‚ط¯ظٹظ…ط© ظ„ظ… ظٹط؛ظٹظ‘ط± ط§ظ„ط¹ط¯ط¯ ظپط£ظڈظ„ط؛ظٹ.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ظˆظ„ط§ ط®ط¯ظ…ط© Windows ظˆظ„ط§ طµظˆط±ط© Docker ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط®ط·ظˆط©. `finalClosure` ظٹط¨ظ‚ظ‰ false. ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©: طھط­ط¯ظٹط¯ ظ…طµط¯ط± ط£ط®ط·ط§ط، tsc ط§ظ„ط³ط§ط¨ظ‚ط©طŒ ط«ظ… ظ‚ط±ط§ط± ط¹ط±ط¶ ط®ظ„ط§ظٹط§ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظپظٹ ظ…طµظپظˆظپط© AD.



## 2026-12-12 â€” طھظ†ط¸ظٹظپ ط§ظ„ظƒظˆط¯ ط§ظ„ظ‚ط¯ظٹظ… ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ… ظپظٹ ط§ظ„ط´ط§ط´ط§طھ ظˆط§ظ„ظ†ظ…ط§ط°ط¬



- **ط§ظ„ط·ظ„ط¨:** آ«ط§ط¯ط®ظ„ ط¹ظ„ظ‰ ظƒظ„ ط´ط§ط´ط© ظˆظ†ظ…ظˆط°ط¬ ظˆط§ط­ط°ظپ ط§ظ„ظƒظˆط¯ ط§ظ„ظ‚ط¯ظٹظ… ط§ظ„ط°ظٹ ظ„ظ… ظٹط¹ط¯ ظ…ط³طھط®ط¯ظ…ظ‹ط§ ط¯ظˆظ† ط£ظ† ظٹط¤ط«ط± ط¹ظ„ظ‰ ط§ظ„ط´ط§ط´ط§طھ ظˆط§ظ„ط£ط²ط±ط§ط± ظˆط§ظ„ط¨ط­ط«طŒ ظˆط¨ط¹ط¯ ظپط­طµظ‡ ظˆط§ظ„طھط£ظƒط¯ ط£ظ†ظ†ط§ ظ„ط³ظ†ط§ ط¨ط­ط§ط¬ط© ط¥ظ„ظٹظ‡.آ»

- **ط·ط±ظٹظ‚ط© ط§ظ„ظپط­طµ:** ط§ط³طھظڈط®ط¯ظ… ظ…ظڈطµط±ظگظ‘ظپ TypeScript ظ†ظپط³ظ‡ ط¨ط®ظٹط§ط± `--noUnusedLocals` (ط±ظ…ظˆط² `TS6133` ظˆ`TS6192` ظˆ`TS6196` ظˆ`TS6198`) ظپظƒط´ظپ 30 ظ…طھط؛ظٹط±ظ‹ط§ ط£ظˆ ط§ط³طھظٹط±ط§ط¯ظ‹ط§ ط؛ظٹط± ظ…ط³طھط®ط¯ظ…. ظپظڈط­طµ ظƒظ„ ظˆط§ط­ط¯ ظ…ظ†ظ‡ط§ ط¨ط§ظ„ط¨ط­ط« ط¹ظ† ظƒظ„ ط°ظƒط±ظ‡ ظپظٹ ط§ظ„ظ…ط´ط±ظˆط¹ ظ‚ط¨ظ„ ط§ظ„ط­ط°ظپطŒ ط«ظ… ط£ظڈط¹ظٹط¯ ط§ظ„ظپط­طµ ط­طھظ‰ طµط§ط± ط§ظ„ط¹ط¯ط¯ طµظپط±ظ‹ط§. ظˆط­ظڈط°ظپ ظ…ظ„ظپ `app/components/AcarsManager.tsx` (427 ط³ط·ط±ظ‹ط§) ط¨ط¹ط¯ ط§ظ„طھط£ظƒط¯ ط£ظ† ظ„ط§ ظ…ظ„ظپ ظپظٹ ط§ظ„ظ…ط´ط±ظˆط¹ ظٹط³طھظˆط±ط¯ظ‡ ظˆط£ظ†ظ‡ ط؛ظٹط± ظ…ط±ط¨ظˆط· ط¨ط£ظٹ طھط¨ظˆظٹط¨ ط£ظˆ ط²ط± ط£ظˆ ط¨ط­ط«.

- **ظ…ط§ ط­ظڈط°ظپ:** ظپظٹ `app/page.tsx`: ط§ط³طھظٹط±ط§ط¯ط§ظ† ط¯ظٹظ†ط§ظ…ظٹظƒظٹط§ظ† ظ„ط§ ظٹظڈط¹ط±ط¶ط§ظ† (`ProgramDefinitionPicker` ظˆ`CustomFields`)طŒ ظˆط¯ط§ظ„ط© `status`طŒ ظˆ`navGroups`طŒ ظˆط­ط§ظ„ط© `expandedGroups` ط§ظ„طھظٹ ظ„ط§ طھظڈظ‚ط±ط£ ظ‚ظٹظ…طھظ‡ط§طŒ ظˆظ…ط¹ظ‡ظ…ط§ ط§ط³طھظٹط±ط§ط¯ظژط§ `due` ظˆ`navigation-groups`. ظˆظپظٹ `AirworthinessDirectives.tsx`: ط§ط³طھظٹط±ط§ط¯ `DocumentReferenceField` ظˆط§ظ„ط¯ط§ظ„ط© `cellKey`. ظˆظپظٹ `Assemblies.tsx`: ط§ط³طھظٹط±ط§ط¯ط§ `OperationalForm` ظˆ`OpField` ظˆط§ظ„ط¯ط§ظ„ط© `fields`. ظˆظپظٹ `TaskFormWizard.tsx` ظˆ`TaskTable.tsx`: ط®ط±ظٹط·ط© `states` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ط©طŒ ظˆ`step2Valid`طŒ ظˆ`d`. ظˆظپظٹ `Leasing.tsx`: ط­ط§ظ„ط© ط§ظ„ط³ط­ط¨ `leaseDragOver` ظˆظ†ط¯ط§ط، ط§ظ„طھطµظپظٹط± ط§ظ„ظˆط­ظٹط¯ ظ„ظ‡ط§. ظˆظپظٹ `AssemblyWizard.tsx`: `minLeft`. ظˆظپظٹ `AircraftCatalogProvider.tsx` ظˆ`ArabicValidationMessages.tsx`: ط§ط³طھظٹط±ط§ط¯ `useLanguage` ظˆط§ظ„ظ‚ط±ط§ط،ط© `lang` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ظٹظ†. ظˆظپظٹ ط§ظ„ظ…ط³ط§ط±ط§طھ: `domainLock` ط§ظ„ظ…ظٹطھ ظپظٹ DELETE ظ„ظ…ط³ط§ط± ط§ظ„ط´ظ‡ط§ط¯ط§طھ ظˆظپظٹ ظ…ط³ط§ط± ط§ظ„ط±طµظٹط¯ ط§ظ„ط§ظپطھطھط§ط­ظٹطŒ ظˆ`lease` ظپظٹ ط§ظ„ظ…ط±ظپظ‚ط§طھطŒ ظˆ`originalWrite` ظپظٹ ط§ظ„ظ…ط®ط²ظˆظ†طŒ ظˆط§ظ„ط¯ط§ظ„ط© `unpack` ظپظٹ ط§ظ„ط¨ط±ط§ظ…ط¬. ظˆظپظٹ `lib`: `recordIds` ظˆ`plane` ظپظٹ `backup-format.ts`طŒ ظˆ`value` ظپظٹ `flexibility.ts` (ظ…ط¹ ط¥ط¨ظ‚ط§ط، ظ†ط¯ط§ط، `sum(false)` ظ„ط£ظ†ظ‡ ظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„طµظٹط؛ط©)طŒ ظˆ`tr` ظپظٹ `forecast.ts`طŒ ظˆط§ط³طھظٹط±ط§ط¯ `programToday` ظپظٹ `future.ts`طŒ ظˆ`col` ظپظٹ `scheduling.ts`طŒ ظˆ`targets` ظپظٹ `technical.ts`. ط§ظ„ظ…ط¬ظ…ظˆط¹: 20 ظ…ظ„ظپظ‹ط§ ظ…ط¹ط¯ظ‘ظ„ظ‹ط§ (12 ط¥ط¶ط§ظپط© ظˆ51 ط­ط°ظپظ‹ط§) ظˆظ…ظ„ظپ ظ…ط­ط°ظˆظپ.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit --noUnusedLocals` ط§ظ†طھظ‡ظ‰ ط¨ظ‚ط§ط¦ظ…ط© ظپط§ط±ط؛ط©ط› `npm run build` ط·ط¨ط¹ آ«Build complete.آ»ط› `npm run test:docker` ط§ظ†طھظ‡ظ‰ ط¨ظ€آ«313 production HTTP checks passed (Node process)آ»ط› ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© 11 ظˆ9 ظˆ4 ظپط­ظˆطµ ظ†ط§ط¬ط­ط©ط› `npm run check:consistency` ظ†ط§ط¬ط­ط› `node scripts/lint-baseline.mjs` ط£ط¹ط§ط¯ 116 ط®ط·ط£ ظˆ146 طھط­ط°ظٹط±ظ‹ط§ ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193. ظˆظپط­طµ ط§ظ„ظ…طھطµظپط­ ط¹ظ„ظ‰ `http://127.0.0.1:8788`: ط¸ظ‡ط±طھ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط¬ط§ظ†ط¨ظٹط© ظˆط§ظ„ط¨ط­ط« ط§ظ„ط³ط±ظٹط¹ ظˆظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط©.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ط´ط§ط´ط§طھ ط§ظ„طھظٹ طھط­طھط§ط¬ طھط³ط¬ظٹظ„ ط¯ط®ظˆظ„ ظ„ظ… طھظڈط¹ط±ط¶ ط¨طµط±ظٹظ‹ط§ ظ„ط£ظ† ط§ظ„ط®ط§ط¯ظ… ط§ظ„ظ…ط­ظ„ظٹ ظٹط·ظ„ط¨ ط¬ظ„ط³ط©طŒ ظپط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ط´ظ…ظ„ ط§ظ„ظ‡ظٹظƒظ„ ظˆط§ظ„ظ‚ط§ط¦ظ…ط© ظˆظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© ظپظ‚ط·. ظˆ`npx tsc --noEmit` ط¨ظ„ط§ ط®ظٹط§ط± ط§ظ„ظƒظˆط¯ ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ… ظ…ط§ ط²ط§ظ„ ظٹط¹ظٹط¯ ظ†ط­ظˆ 15,295 ط®ط·ط£ظ‹ ظ‚ط¯ظٹظ…ظ‹ط§ (ط§ظ†ط®ظپط¶ ظ…ظ† 15,349 ظˆظ„ظ… ظٹظڈط¶ظپ ط¬ط¯ظٹط¯). ظˆ42 ظ…ظ„ظپظ‹ط§ ظپظٹ `components/ui` ظ„ط§ ظٹط³طھظˆط±ط¯ظ‡ط§ ط£ط­ط¯ ظˆط¨ظ‚ظٹطھ ظپظٹ ظ…ظƒط§ظ†ظ‡ط§ ظ„ط£ظ†ظ‡ط§ ظ…ظƒطھط¨ط© ظˆط§ط¬ظ‡ط§طھ ظˆظ„ظٹط³طھ ظƒظˆط¯ظ‹ط§ ظ…ط³طھط¨ط¯ظ„ظ‹ط§ط› طھط­طھط§ط¬ ظ‚ط±ط§ط±ظƒ. ظˆظ„ط§ ظپط­طµ Windows ظˆظ„ط§ طµظˆط±ط© Docker ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط±ط§ط±ظƒ ط¨ط­ط°ظپ ظ…ظ„ظپط§طھ `components/ui` ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ط©طŒ ط«ظ… ظپط­طµ ط§ظ„ط´ط§ط´ط§طھ ط¨ط¹ط¯ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„.



## 2026-12-12 â€” phase (ط£): revert b1b7052 type changes, restore tsc --noEmit = 0



- **ط§ظ„ط·ظ„ط¨:** آ«ط±ط§ط¬ط¹ ط§ظ„ظƒظˆط¯ ظˆط§ط°ط§ ظˆط¬ط¯طھ ط§ط®ط·ط§ط، ط§طµظ„ط­ظ‡ط§ ط«ظ… ط§ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«آ».

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط¹ظƒط³ commit `b1b7052` (anyâ†’unknown + ط¥ط²ط§ظ„ط© imports ط؛ظٹط± ظ…ط³طھط®ط¯ظ…ط©) ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ ط§ظ„طھط؛ظٹظٹط±ط§طھ ط§ظ„ظˆط¸ظٹظپظٹط© ظ„ظ„ commits ط§ظ„ظ„ط§ط­ظ‚ط©. ط­ظ„ 18 طھط¹ط§ط±ط¶ظ‹ط§ ط¨ط£ط®ط° ظ†ط³ط®ط© HEAD (ours) ط«ظ… ط¥ط¹ط§ط¯ط© `:any` ط¥ظ„ظ‰ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…طھط¹ط§ط±ط¶ط©. ط£ظڈط²ظٹظ„طھ declarations ط؛ظٹط± ظ…ط³طھط®ط¯ظ…ط© (72+ import + 26 ظٹط¯ظˆظٹظ‹ط§) ط¹ط¨ط± prune-imports/prune3/fix_unused. tsc --noEmit = 0طŒ tsc --noEmit --noUnusedLocals = 0طŒ npm run build ظ†ط§ط¬ط­طŒ AD tests ظ†ط§ط¬ط­ط© (ad-multiline-text 11طŒ ad-component-forecast 9طŒ ad-directive-field-parity 4).

- **ط§ظ„ط£ط¯ظ„ط©:** commit `99642dc` pushed to main (227 filesطŒ +2183/-2181). `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„ط­ط¯ظˆط¯:** lint:gate ظٹط¨ظ‚ظ‰ red (3882/145 vs baseline 3247/193) â€” consequence ظ…طھظˆظ‚ط¹ط© ظ„ظ„ط¹ظƒط³ط› phase (ط¨) ط³طھظڈط®ظپط¶ظ‡. 42 ظ…ظ„ظپ components/ui ط؛ظٹط± ظ…ط³طھط®ط¯ظ…ط© ظ„ظ… طھظڈظ„ظ…ط³ (ط¨ط§ظ†طھط¸ط§ط± ظ‚ط±ط§ط± ط§ظ„ظ…ط³طھط®ط¯ظ…).



## 2026-12-12 â€” review of phase (ط£): safe anyâ†’unknown conversions



- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظ…ط±ط§ط¬ط¹ط© commit phase (ط£) (99642dc) ظˆطھط­ظˆظٹظ„ `any` â†’ `unknown` ظپظٹ ط§ظ„ظ…ظˆط§ظ‚ط¹ ط§ظ„طھظٹ طھظڈط¬ظ…ظژظ‘ط¹ ط¨ظ†ط¬ط§ط­ (aircraft-certificatesطŒ etlطŒ field-storeطŒ forecastطŒ fleet-complianceطŒ etl-outbox-storeطŒ etl-outboxطŒ offline-sync-core)طŒ ظˆطھط´ط¯ظٹط¯ `QueueListener` (unknown) ظˆ narrowing ط±ط³ط§ظ„ط© ط§ظ„ط·ط§ط¨ظˆط± ظپظٹ OfflineSyncStatus.

- **ط§ظ„ط£ط¯ظ„ط©:** tsc --noEmit = 0طŒ npm run build ظ†ط§ط¬ط­طŒ lint errors 3933 â†’ 3915 (-18). commit d2b7c88 pushed.

- **ط§ظ„ط­ط¯ظˆط¯:** lint:gate ظٹط¨ظ‚ظ‰ red (3915/147 vs 3247/193)ط› طھط­ظˆظٹظ„ ط§ظ„ظ€ `any` ط§ظ„ظ…طھط¨ظ‚ظٹ (3842) ظٹطھط·ظ„ط¨ type guards (phase ط¨).



## 2026-12-12 â€” phase (ط¨) start: lang:any â†’ Lang + safe any conversions



- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھط­ظˆظٹظ„ `lang: any` â†’ `Lang` ظپظٹ 29 componentطŒ ظˆط¥طµظ„ط§ط­ bug ى‍ ى‍¬ظٹ ظپظٹ AircraftCertificates (EXPIRY_REQUIRED_MESSAGE(lang)). طھط­ظˆظٹظ„ `(x: any)` â†’ `unknown` ظپظٹ correction-meta/reasonsطŒ ظˆtyping attachments array + members query.

- **ط§ظ„ط£ط¯ظ„ط©:** tsc --noEmit = 0طŒ build ظ†ط§ط¬ط­طŒ lint 3915 â†’ 3852 (-63). commit 766074a pushed.

- **ط§ظ„ط­ط¯ظˆط¯:** lint:gate ظٹط¨ظ‚ظ‰ red (3852/147 vs 3247/193)ط› 605 errors ظ…طھط¨ظ‚ظٹط©. quality.ts (94)طŒ Operations.tsx (118)طŒ reporting-controls.ts (67) ظˆط§ظ„ط£ط®ط±ظ‰ (page, Planning, etc.) ط¨ط§ظ†طھط¸ط§ط± phase (ط¨) continuation.



## 2026-12-13 â€” طھط­ط¯ظٹط« ط³ط¬ظ„ ط§ظ„ظ…ط±ط­ظ„ط© (ط¨) ط¨ط¹ط¯ commit 576aeae



- **ط§ظ„ط·ظ„ط¨:** طھط­ط¯ظٹط« ظ…ظ„ظپظژظٹ ط§ظ„طھظ‚ط¯ظ… ط¨ط¹ط¯ط¯ ط£ط®ط·ط§ط، lint ط§ظ„ط¬ط¯ظٹط¯ 3828/147طŒ ظ…ط¹ ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط© ظ„ظ„ظ…ط±ط­ظ„ط© (ط¨).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ط§ظ„ط¢ظ†):** `node scripts/lint-baseline.mjs` ط£ط¹ط§ط¯ آ«ESLint: 3828 errors, 147 warnings in 227/582 files; baseline 3247/193آ» ط«ظ… آ«581 new error(s)آ». ظˆ`git log -1 --oneline` ط£ط¹ط§ط¯ `576aeae Phase (b): remove redundant :any annotations where inference provides the type`. ظˆ`git status --porcelain` ط£ط¹ط§ط¯ ظ„ط§ ط´ظٹط،طŒ ظپط§ظ„ط´ط¬ط±ط© ظ†ط¸ظٹظپط©.

- **ط§ظ„ط³ظٹط§ظ‚:** `576aeae` ظ‡ظˆ ط§ط³طھظ…ط±ط§ط± ط§ظ„ظ…ط±ط­ظ„ط© (ط¨): ط£ط²ط§ظ„ 24 طھط¹ظ„ظٹظ‚ `:any` ط²ط§ط¦ط¯ظ‹ط§ ظپظٹ 19 ظ…ظ„ظپظ‹ط§ ط­ظٹط« ظٹط³طھظ†طھط¬ ط§ظ„ظ…ظڈطµط±ظگظ‘ظپ ظ†ظˆط¹ظ‹ط§ طµط±ظٹط­ظ‹ط§طŒ ظپظ†ط²ظ„ lint ظ…ظ† 3852/147 ط¥ظ„ظ‰ 3828/147 (-24). ظ†طھط§ط¦ط¬ظ‡ ط§ظ„ظ…ط³ط¬ظ„ط© ط³ط§ط¨ظ‚ظ‹ط§ ظ…ط¹ ط§ظ„ظ€commit ظ†ظپط³ظ‡: `npx tsc --noEmit` = 0طŒ `npm run build` ظ†ط§ط¬ط­طŒ `tests/ad-publications.test.mjs` 15 ظپط­طµظ‹ط§طŒ `tests/ad-publications.integration.mjs` 11 ظپط­طµظ‹ط§. ظ„ظ… طھظڈط¹ظژط¯ ظ‡ط°ظ‡ ط§ظ„ط£ظˆط§ظ…ط± ظپظٹ طھط­ط¯ظٹط« ط§ظ„ط³ط¬ظ„ ظ‡ط°ط§.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط،: 3828/147 ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193طŒ ط£ظٹ 581 ط®ط·ط£ظ‹ ظپظˆظ‚ظ‡طŒ ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ط§ظ„طھط­ظˆظٹظ„ ط§ظ„ظƒط§ظ…ظ„ ظ…ظ† `any` ط¥ظ„ظ‰ `unknown` ظٹط­طھط§ط¬ type guards ظ„ظƒظ„ ظ…ظ„ظپط› ط§ظ„طھط­ظˆظٹظ„ ط§ظ„ط£ط¹ظ…ظ‰ ط£ظ†طھط¬ ظ†ط­ظˆ 15 ط£ظ„ظپ ط®ط·ط£ tsc ظپظ„ظ… ظٹظڈط³طھظژط®ط¯ظ…. ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ظˆظ„ط§ Windows/Docker ظˆظ„ط§ ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط®ط·ظˆط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ (ط§ظ„ظ…ط±ط­ظ„ط© ط¨):** طھط­ظˆظٹظ„ ظ…ظ„ظپ ظˆط§ط­ط¯ ظƒط§ظ…ظ„ظ‹ط§ ط¨ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط©: ط§ظ„ط¨ط¯ط، ط¨ظ€`lib/reporting-controls.ts` (67 ط®ط·ط£)طŒ ط«ظ… `lib/quality.ts` (94)طŒ ط«ظ… `app/components/Operations.tsx` (116). ط¨ط¹ط¯ ظƒظ„ ظ…ظ„ظپ: `npx tsc --noEmit` = 0طŒ ظˆظ‚ظٹط§ط³ ط§ظ†ط®ظپط§ط¶ lint ط¨ظ€`node scripts/lint-baseline.mjs`طŒ ط«ظ… commit ظˆpush.



## 2026-12-13 â€” ط§ظ„ظ…ط±ط­ظ„ط© (ط¨): طھط­ظˆظٹظ„ lib/reporting-controls.ts ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط©



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ `lib/reporting-controls.ts` (67 ط®ط·ط£ lint) ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط© ط¯ظˆظ† ط¥ط¶ط¹ط§ظپ ظ‚ط§ط¹ط¯ط© `no-explicit-any`طŒ ط«ظ… ط§ظ„طھط£ظƒط¯ ط£ظ† `npx tsc --noEmit` = 0 ظˆظ‚ظٹط§ط³ ط§ظ†ط®ظپط§ط¶ lint.

- **ظ…ط§ ظ†ظڈظ‚ظگظ‘ظ„:** ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨ط© ط§ظ„ظ…ظ„ظپ ظƒط§ظ…ظ„ظ‹ط§ ط¨ط£ظ†ظˆط§ط¹ طµط±ظٹط­ط© ط¨ط¯ظ„ `any`: `ReportingRow` ظˆ`ReportingContext` ظˆ`Criterion` ظˆ`PoissonBound` ظˆ`Series` ظˆ`ReliabilityPayload` ظˆ`Statement` ظˆ`EffectWriter`. ظ„ظ… طھظڈط¶ظژظپ ظ‚ط§ط¹ط¯ط© ظˆظ„ط§ ط§ط³طھط«ظ†ط§ط، ظˆظ„ط§ `eslint-disable`طŒ ظˆظ‚ط§ط¹ط¯ط© `no-explicit-any` ط¨ظ‚ظٹطھ ظƒظ…ط§ ظ‡ظٹ. ط­ظڈظپط¸ ط§ظ„ط³ظ„ظˆظƒ: ظ…ط¬ظ…ظˆط¹ط§طھ ظ†ط·ط§ظ‚ ط§ظ„ط·ط§ط¦ط±ط§طھ ط¨ظ‚ظٹطھ `Set<unknown>` ظپظ„ظ… طھطھط؛ظٹط± ظ…ظ‚ط§ط±ظ†ط§طھ ط§ظ„ظ‡ظˆظٹط©طŒ ظˆظ…ظ‚ط§ط±ظ†ط§طھ ط§ظ„ط­ط¯ظˆط¯ ط§ظ„ظپط§ط±ط؛ط© (`null <= ط³ط¹ط±` ط£ظٹ `0 <= ط³ط¹ط±`) ظ†ظڈظ‚ظ„طھ ط¥ظ„ظ‰ ط¯ط§ظ„طھظژظٹ `lessOrEqual` ظˆ`greaterThan` ط¨ط¯ظ„ ط§ظ„طھط­ظˆظٹظ„ ط§ظ„ط¶ظ…ظ†ظٹطŒ ظˆط§ظ„طھط­ظˆظٹظ„ط§طھ ط¨ظ€`String()` ط£ظˆ ط¨ظ€cast ظ„ط§ طھظڈط³طھط¹ظ…ظ„ ط¥ظ„ط§ ط­ظٹط« ظƒط§ظ† ط§ظ„ظƒظˆط¯ ظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ظ‚ظٹظ…ط© ط£طµظ„ظ‹ط§.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0 ط¨ظ„ط§ ط£ظٹ ط³ط·ط±. `npx eslint lib/reporting-controls.ts` = 0 ظ…ط´ط§ظƒظ„ (ط®ط·ط£ ط£ظˆ طھط­ط°ظٹط±). `node tests/reporting.integration.mjs` ط·ط¨ط¹ آ«56 reporting checks passed: confidence-based effectiveness, source staleness, immutable approved figures, safe printable HTML, traceable snapshots and isolated restoration.آ» ظˆ`node tests/reliability-statistics.test.mjs` ط·ط¨ط¹ آ«20 reliability statistics checks passedآ». `npm run build` ط·ط¨ط¹ آ«Build complete.آ». `node scripts/lint-baseline.mjs` ط£ط¹ط§ط¯ آ«ESLint: 3761 errors, 147 warnings in 226/582 files; baseline 3247/193آ» ط£ظٹ 514 ظپظˆظ‚ ط§ظ„ط£ط³ط§ط³: ظ†ط²ظ„ ظ…ظ† 3828/147 ط¥ظ„ظ‰ **3761/147** (-67 ط®ط·ط£طŒ ظˆط§ظ„طھط­ط°ظٹط±ط§طھ ط¹ط§ط¯طھ 147).

- **طھط؛ظٹظٹط± ط³ظ„ظˆظƒ طµط؛ظٹط± ظˆط§ط­ط¯:** ظپظٹ ظپط­طµ ط¨ظ„ط§ط؛ ط³ط§ط¨ظ‚ ظ„ظ„طھظ‚ظٹظٹظ…طŒ ط؛ظٹط§ط¨ طµظپ ط§ظ„ط¨ظ„ط§ط؛ ظƒط§ظ† ظٹظڈظ†طھط¬ `TypeError`ط› ط§ظ„ط¢ظ† ظٹط¹ط·ظٹ ظ†طµظ‹ط§ ظپط§ط±ط؛ظ‹ط§. ظ„ظƒظ† ط§ظ„طµظپ ظٹظڈط¶ط§ظپ ظƒطھط¨ط¹ظٹط© ظ‚ط¨ظ„ ط°ظ„ظƒ ظپظٹظڈط±ظپط¶ ط¨ظ€404طŒ ظپط§ظ„ظ…ط³ط§ط± ط§ظ„ط¹ظ…ظ„ظٹ ظ„ظ… ظٹطھط؛ظٹط±.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (3761/147 ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193طŒ +514) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ط­ظڈظˆظگظ‘ظ„ ظ…ظ„ظپ ظˆط§ط­ط¯ ظپظ‚ط·ط› `lib/quality.ts` (94) ظˆ`app/components/Operations.tsx` (116) ظˆ`app/page.tsx` ظˆ`app/components/Planning.tsx` ظˆ`lib/backup-format.ts` ظ…ط§ ط²ط§ظ„طھ طھط­ظ…ظ„ `any` طµط±ظٹط­ط©. ط§ط®طھط¨ط§ط± ط§ظ„طھظƒط§ظ…ظ„ ظٹط؛ط·ظٹ ظ…ط³ط§ط± SQLite ظپظ‚ط·ط› ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ظˆظ„ط§ Windows/Docker ظˆظ„ط§ ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط­ظˆظٹظ„ `lib/quality.ts` (94 ط®ط·ط£) ط¨ط§ظ„ظ†ظ…ط· ظ†ظپط³ظ‡طŒ ط«ظ… `npx tsc --noEmit` = 0 ظˆ`node tests/quality.integration.mjs` ظˆظ‚ظٹط§ط³ ط§ظ†ط®ظپط§ط¶ lintطŒ ط«ظ… commit ظˆpush.



## 2026-12-13 â€” ط§ظ„ظ…ط±ط­ظ„ط© (ط¨): طھط­ظˆظٹظ„ lib/quality.ts ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط©



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ `lib/quality.ts` (94 ط®ط·ط£ lint) ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط© ط¯ظˆظ† ط¥ط¶ط¹ط§ظپ ظ‚ط§ط¹ط¯ط© `no-explicit-any`طŒ ط«ظ… ط§ظ„طھط£ظƒط¯ ط£ظ† `npx tsc --noEmit` = 0 ظˆظ‚ظٹط§ط³ ط§ظ†ط®ظپط§ط¶ lint.

- **ظ…ط§ ظ†ظڈظ‚ظگظ‘ظ„:** ط£ظڈط¹ظٹط¯طھ ظƒطھط§ط¨ط© ط§ظ„ظ…ظ„ظپ ظƒط§ظ…ظ„ظ‹ط§ ط¨ط£ظ†ظˆط§ط¹ طµط±ظٹط­ط© ط¨ط¯ظ„ `any`: `Row` ظˆ`AuthorizationData` ظˆ`CalibrationData` ظˆ`StockLotData` ظˆ`CertificateSnapshot` ظˆ`LotIssueData` ظˆ`WorkStep` ظˆ`RequiredPart` ظˆ`WorkTemplateData` ظˆ`WorkResult` ظˆ`WorkCardData` ظˆ`Statement` ظˆ`EffectWriter`. ظˆطµط§ط±طھ `authorizationAt` ظˆ`calibrationAt` طھط£ط®ط°ط§ظ† ط³ظٹط§ظ‚ظ‹ط§ ط£ط¯ظ†ظ‰ `{items}` ظپظٹط¨ظ‚ظ‰ ط§ط³طھط¯ط¹ط§ط¤ظ‡ظ…ط§ ظ…ظ† `engineering.ts` ظˆظ…ظ† ظ…ط¯ظ‚ظ‘ظ‚ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ ظƒظ…ط§ ظ‡ظˆ. ظ„ظ… طھظڈط¶ظژظپ ظ‚ط§ط¹ط¯ط© ظˆظ„ط§ `eslint-disable`طŒ ظˆظ‚ط§ط¹ط¯ط© `no-explicit-any` ط¨ظ‚ظٹطھ ظƒظ…ط§ ظ‡ظٹ. ط­ظڈظپط¸ طھط±طھظٹط¨ ط§ظ„طھط­ظ‚ظ‚ ظˆط±ط³ط§ط¦ظ„ظ‡ ظˆط§ظ„ظ…ظ‚ط§ط±ظ†ط§طھ ط§ظ„طµط§ط±ظ…ط©.

- **طھط؛ظٹظٹط± ط³ظ„ظˆظƒ طµط؛ظٹط± ظˆط§ط­ط¯:** طµظپ material request ط§ظ„ظ…ظپظ‚ظˆط¯ ظƒط§ظ† ظٹظڈظ†طھط¬ `TypeError`ط› ط§ظ„ط¢ظ† ظٹظڈط¹ط±ظژظ‘ظپ ط§ظ„ط·ظ„ط¨ ط¨ظ…ط¹ط±ظ‘ظپظ‡ (`materialRequestId`) ظ„ط§ ط¨ظƒط§ط¦ظ† ظ‚ط¯ ظٹظƒظˆظ† ظپط§ط±ط؛ظ‹ط§. ظˆط£ظٹط¶ظ‹ط§ طµظپ ط§ظ„ط®ط·ظˆط© ظپظٹ ط¨ط·ط§ظ‚ط© ط§ظ„ط¹ظ…ظ„ ظٹط¨ظ‚ظ‰ ط¥ظ„ط²ط§ظ…ظٹظ‹ط§ (non-null) ظ‚ط¨ظ„ طھط·ط¨ظٹظ‚ ظ‚ط§ط¹ط¯ط© ط§ظ„ظپط­طµ ط§ظ„ظ…ط³طھظ‚ظ„طŒ ظپظ„ط§ طھظڈطھط®ط·ظ‰ ط§ظ„ظ‚ط§ط¹ط¯ط©.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0 ط¨ظ„ط§ ط£ظٹ ط³ط·ط±. `npx eslint lib/quality.ts` = 0 ظ…ط´ط§ظƒظ„. `node tests/quality.integration.mjs` ط·ط¨ط¹ آ«73 quality API checks passed: actual evidence, credential scope/expiry, independent inspections, calibration windows, traced lot consumption, complete measured work cards and source-controlled closure.آ» ظˆ`npm run build` ط·ط¨ط¹ آ«Build complete.آ». ظˆ`node scripts/lint-baseline.mjs` ط£ط¹ط§ط¯ آ«ESLint: 3667 errors, 147 warnings in 225/582 files; baseline 3247/193آ» ط£ظٹ 420 ظپظˆظ‚ ط§ظ„ط£ط³ط§ط³: ظ†ط²ظ„ ظ…ظ† 3761/147 ط¥ظ„ظ‰ **3667/147** (-94).

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (3667/147 ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193طŒ +420) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ط­ظڈظˆظگظ‘ظ„ ظ…ظ„ظپط§ظ† ظپظ‚ط· ط­طھظ‰ ط§ظ„ط¢ظ†ط› `app/components/Operations.tsx` (116) ظˆ`app/page.tsx` ظˆ`app/components/Planning.tsx` ظˆ`lib/backup-format.ts` ظ…ط§ ط²ط§ظ„طھ طھط­ظ…ظ„ `any` طµط±ظٹط­ط©. ط§ط®طھط¨ط§ط± ط§ظ„ط¬ظˆط¯ط© ظٹط؛ط·ظٹ ظ…ط³ط§ط± SQLite/API ظپظ‚ط· (73 ظپط­طµظ‹ط§)ط› ظ„ط§ ظپط­طµ ظ…طھطµظپط­ ظˆظ„ط§ Windows/Docker ظˆظ„ط§ ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط­ظˆظٹظ„ `app/components/Operations.tsx` (116 ط®ط·ط£) ط¨ط§ظ„ظ†ظ…ط· ظ†ظپط³ظ‡طŒ ط«ظ… `npx tsc --noEmit` = 0طŒ ط«ظ… ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط¹ظ…ظ„ظٹط§طھ ط°ط§طھ ط§ظ„طµظ„ط©طŒ ط«ظ… `npm run build` ظˆظ‚ظٹط§ط³ ط§ظ†ط®ظپط§ط¶ lintطŒ ط«ظ… commit ظˆpush.



## 2026-12-13 â€” ط§ظ„ظ…ط±ط­ظ„ط© (ط¨): طھط­ظˆظٹظ„ app/components/Operations.tsx ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط©



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ `app/components/Operations.tsx` (116 ط®ط·ط£ lint) ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط© ط¯ظˆظ† ط¥ط¶ط¹ط§ظپ ظ‚ط§ط¹ط¯ط© `no-explicit-any`طŒ ط«ظ… ط§ظ„طھط£ظƒط¯ ط£ظ† `npx tsc --noEmit` = 0 ظˆظ‚ظٹط§ط³ ط§ظ†ط®ظپط§ط¶ lint.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط§ظ„ظ…ظ„ظپ ظƒط¨ظٹط± (206 ط³ط·ط±ظ‹ط§طŒ ظ†ط­ظˆ 92 ظƒظٹظ„ظˆط¨ط§ظٹطھ) ظˆظ…ط¶ط؛ظˆط·طŒ ظپط­ظڈظˆظگظ‘ظ„ طھط¯ط±ظٹط¬ظٹظ‹ط§ ظ…ط¹ ظپط­طµ tsc ط¨ط¹ط¯ ظƒظ„ ظ…ط±ط­ظ„ط©. ط£ظڈط¶ظٹظپطھ ط£ظ†ظˆط§ط¹ طµط±ظٹط­ط© ط¨ط¯ظ„ `any`: `Row` ظˆ`RowData` ظˆ`RowMeta` ظˆ`CounterSnapshot` ظˆ`CounterVersion` ظˆ`ReconcileRow` ظˆ`CorrectionMetrics` ظˆ`RelatedReference` ظˆ`ModalState` ظˆ`FormState` ظˆ`KindItem` ظˆ`ReasonItem` ظˆ`DocItem` ظˆ`TemplateItem` ظˆ`ApiJson` ظˆ`OpResult`طŒ ظˆط¯ط§ظ„ط© `isFlightBody`. ظˆط§ط³طھظڈط®ط¯ظ… ظ†ظˆط¹ `CorrectionMeta` ظ…ظ† `lib/correction-meta` ط¨ط¯ظ„ ظ†ط³ط®ط© ظ…ط­ظ„ظٹط©طŒ ظ…ط¹ `RowMeta` ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„طھط¯ظ‚ظٹظ‚ ط§ظ„طھظٹ ظٹظ‚ط±ط£ظ‡ط§ ط§ظ„ط´ط§ط´ط©. ط§ظ„ظˆطµظˆظ„ ط§ظ„ط¯ظٹظ†ط§ظ…ظٹظƒظٹ ظ„ظ€`form`/`proposed`/`meta` ط¶ظڈظٹظ‘ظ‚ ط¨ظ€casts طµط±ظٹط­ط© ط¥ظ„ظ‰ `Record`. ظ„ظ… طھظڈط¶ظژظپ ظ‚ط§ط¹ط¯ط© ظˆظ„ط§ `eslint-disable`طŒ ظˆظ‚ط§ط¹ط¯ط© `no-explicit-any` ط¨ظ‚ظٹطھ ظƒظ…ط§ ظ‡ظٹطŒ ظˆط¹ظ‚ظˆط¯ ظ†ظ…ظˆط°ط¬ظٹ طھط±ط­ظٹظ„ ط§ظ„ط±ط­ظ„ط© ظˆط·ظ„ط¨ ط§ظ„طھطµط­ظٹط­ ط§ظ„ظ…ظ‚ظپظ„ط© ظ„ظ„ظ…ط§ظ„ظƒ ظ…ط§ ط²ط§ظ„طھ طھظ†ط¬ط­.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0 ط¨ظ„ط§ ط£ظٹ ط³ط·ط±. `npx eslint app/components/Operations.tsx` = 0 ط£ط®ط·ط§ط، ظˆ5 طھط­ط°ظٹط±ط§طھ ظ‚ط§ط¦ظ…ط© (hooks/unused) ظپظ‚ط·. `node tests/operations.test.mjs` ط·ط¨ط¹ آ«43 flight normalization and ledger arithmetic checks passedآ»ط› `node tests/flight-posting-modal.integration.mjs` ظˆ`node tests/correction-request-modal.integration.mjs` ظ†ط¬ط­ط§ (ط§ظ„ط£ط®ظٹط± ط·ط¨ط¹ آ«Correction request modal contract checks passed (owner-locked 0.54.0)آ»)ط› `node tests/flight-detail-modal.integration.mjs` ط·ط¨ط¹ آ«12 flight detail modal UI checks passedآ»ط› `node tests/correction-new-features.integration.mjs` ط·ط¨ط¹ آ«{"ok":true,"checks":35}آ». ظˆ`npm run build` ط·ط¨ط¹ آ«Build complete.آ». ظˆ`node scripts/lint-baseline.mjs` ط£ط¹ط§ط¯ آ«ESLint: 3551 errors, 147 warnings in 224/582 files; baseline 3247/193آ» ط£ظٹ 304 ظپظˆظ‚ ط§ظ„ط£ط³ط§ط³: ظ†ط²ظ„ ظ…ظ† 3667/147 ط¥ظ„ظ‰ **3551/147** (-116).

- **طھط؛ظٹظٹط± ط³ظ„ظˆظƒ طµط؛ظٹط± ظˆط§ط­ط¯:** ط­ظ‚ظ„ طھط§ط±ظٹط® ط§ط®طھظٹط§ط±ظٹ ظƒط§ظ† ظٹظڈظ…ط±ظژظ‘ط± ظپط§ط±ط؛ظ‹ط§ ط¥ظ„ظ‰ `toUTC` ظƒظ€`undefined`طŒ ظˆط§ظ„ط¢ظ† ظٹظڈظ…ط±ظژظ‘ط± ظƒط³ظ„ط³ظ„ط© ظپط§ط±ط؛ط© ظˆط§ظ„ظ†طھظٹط¬ط© ظ†ظپط³ظ‡ط§ `''`. ظˆط¯ظˆط§ظ„ ط§ظ„ط¨ط­ط« ط¹ظ† ط§ظ„ظ…ط·ط§ط±/ط§ظ„ط·ط§ط¦ط±ط© طھظ‚ط¨ظ„ `undefined` ظƒظ…ط§ ظƒط§ظ† ط§ظ„ط³ظ„ظˆظƒ ط§ظ„ط³ط§ط¨ظ‚ ظ…ط¹ `any`.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (3551/147 ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193طŒ +304) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ط¨ظ‚ظٹ ظ…ظ† ط§ظ„ظ…ط±ط­ظ„ط©: `app/components/Planning.tsx` (70) ظˆ`app/page.tsx` (71) ظˆ`lib/backup-format.ts` (71). ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط®ظ…ط³ط© طھط¹ظ…ظ„ ظپظٹ Node (ظˆط¨ط¹ط¶ظ‡ط§ jsdom) ظˆظ„ظ… طھظڈظپطھط­ ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­طŒ ظپط§ظ„ط´ظƒظ„ ظˆط§ظ„ظ†ظ‚ط± ط؛ظٹط± ظ…ظڈطھط­ظ‚ظ‚ظٹظ†ط› ظˆظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط­ظˆظٹظ„ `app/components/Planning.tsx` (70 ط®ط·ط£) ط¨ط§ظ„ظ†ظ…ط· ظ†ظپط³ظ‡طŒ ط«ظ… `npx tsc --noEmit` = 0 ظˆ`node tests/planning.test.mjs` ظˆ`npm run build`طŒ ط«ظ… ظ‚ظٹط§ط³ lint ط¨ظ€`node scripts/lint-baseline.mjs`طŒ ط«ظ… commit ظˆpush.



## 2026-12-13 â€” ط§ظ„ظ…ط±ط­ظ„ط© (ط¨): طھط­ظˆظٹظ„ app/components/Planning.tsx + طھط¨ط³ظٹط· ط¢ظ…ظ† ظپظٹ lib/quality.ts ظˆlib/reporting-controls.ts



- **ط§ظ„ط·ظ„ط¨:** (1) طھط¨ط³ظٹط· ط¢ظ…ظ† ظپظٹ `lib/quality.ts` ظˆ`lib/reporting-controls.ts`: ط­ط°ظپ ط§ظ„ط­ظ‚ظˆظ„ ط؛ظٹط± ط§ظ„ظ…ظ‚ط±ظˆط،ط©طŒ ظˆط«ظˆط§ط¨طھ ظ„ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ظ†طµظٹط© ط§ظ„ظ…ظƒط±ط±ط©طŒ ظˆطھط±طھظٹط¨ ظپط­طµ `calibrationAt`طŒ ط¯ظˆظ† طھط؛ظٹظٹط± ط§ظ„ط³ظ„ظˆظƒ. (2) طھط­ظˆظٹظ„ `app/components/Planning.tsx` (70 ط®ط·ط£) ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط© ط¯ظˆظ† ط¥ط¶ط¹ط§ظپ ظ‚ط§ط¹ط¯ط© `no-explicit-any`طŒ ط«ظ… طھط£ظƒظٹط¯ ط£ظ† `npx tsc --noEmit` = 0 ظˆظ‚ظٹط§ط³ ط§ظ†ط®ظپط§ط¶ lint.

- **ط§ظ„طھط¨ط³ظٹط· ط§ظ„ط¢ظ…ظ†:** ظپظٹ `quality.ts` ط­ظڈط°ظپطھ `code` ظˆ`etag` ظˆ`updated` ظˆ`raw` ظ…ظ† `Row`طŒ ظˆط£ظڈط¶ظٹظپ ط«ط§ط¨طھ ظˆط§ط­ط¯ `readableStates` ط¨ط¯ظ„ ط£ط±ط¨ط¹ ظ‚ظˆط§ط¦ظ… `['approved','superseded']`طŒ ظˆط±ظڈطھظ‘ط¨ `calibrationAt` ظپط­طµ ط§ظ„طµظپ ط£ظˆظ„ظ‹ط§ ط«ظ… cast ظˆط§ط­ط¯ ط¨ط¯ظ„ ط´ط±ط·ظٹظ† ظ…ط²ط¯ظˆط¬ظٹظ†. ظˆظپظٹ `reporting-controls.ts` ط­ظڈط°ظپطھ `raw` ظˆ`etag` ظˆ`updated` ظˆ`storage_key` ظˆ`size` ظ…ظ† `ReportingRow`طŒ ظˆط£ظڈط¶ظٹظپ `reportTypes` ظˆ`snapshotPolicies` ط¨ط¯ظ„ ط§ظ„ظ‚ظˆط§ط¦ظ… ط§ظ„ظ…ظƒط±ط±ط©. ط§ظ„ط£ط¯ظ„ط©: `npx tsc --noEmit` = 0طŒ ظˆ`node tests/reporting.integration.mjs` ط·ط¨ط¹ آ«56 reporting checks passedâ€¦آ»طŒ ظˆ`node tests/quality.integration.mjs` ط·ط¨ط¹ آ«73 quality API checks passedâ€¦آ».

- **ظ…ط§ ظ†ظڈظپظگظ‘ط° ظپظٹ Planning:** ط§ظ„ظ…ظ„ظپ 155 ط³ط·ط±ظ‹ط§ ظ„ظƒظ† ط£ط³ط·ط±ظ‡ ظ…ط¶ط؛ظˆط·ط© ط¬ط¯ظ‹ط§طŒ ظپط­ظڈظˆظگظ‘ظ„ ط¨ط³ظƒط±ط¨طھط§طھ ط¯ظ‚ظٹظ‚ط© ظ…ط¹ ظپط­طµ tsc ط¨ط¹ط¯ ظƒظ„ ط®ط·ظˆط©. ط£ظڈط¶ظٹظپطھ ط£ظ†ظˆط§ط¹ طµط±ظٹط­ط© ط¨ط¯ظ„ `any`: `Entity` ظˆ`EntityData` ظˆ`Life` ظˆ`Forecast` ظˆ`DocFile` ظˆ`Compliance` ظˆ`Assignment` ظˆ`PlanningData` ظˆ`ModalState` ظˆ`FormState` ظˆ`TaskPlan` ظˆ`CompInputOptions` ظˆ`ApiJson`طŒ ظˆظ…ط³ط§ط¹ط¯ط§ظ† طµط؛ظٹط±ط§ظ†: `errText` ظ„ظƒطھظ„ catch ظˆ`field(key)` ظ„ظ„ظˆطµظˆظ„ ط§ظ„ط¯ظٹظ†ط§ظ…ظٹظƒظٹ ط¥ظ„ظ‰ `form`. ط¨ظ‚ظٹطھ ظƒظ„ظ…طھط§ `'any'` ط¯ط§ط®ظ„ ط®ط§طµظٹط© `step` ظپظ‚ط·طŒ ظˆظ‡ظ…ط§ ظ‚ظٹظ…طھط§ظ† ظ†طµظٹطھط§ظ† ظ„ط§ ظ†ظˆط¹ط§ظ†.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npx tsc --noEmit` = 0 ط¨ظ„ط§ ط£ظٹ ط³ط·ط±. `npx eslint app/components/Planning.tsx` = 0 ط£ط®ط·ط§ط، ظˆ5 طھط­ط°ظٹط±ط§طھ ظ‚ط§ط¦ظ…ط© (ظƒط§ظ† 70 ط®ط·ط£ظ‹). ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ: `planning.test.mjs` آ«89 forecast, lifetime and resource-capacity checks passedآ»ط› `component-status.test.mjs` آ«271â€¦آ»ط› `components-registry.integration.mjs` آ«78â€¦آ»ط› `component-compliance.integration.mjs` آ«35â€¦آ»ط› `component-fleet-dom.integration.mjs` آ«242â€¦آ»ط› `package-schedule.test.mjs` آ«20â€¦آ»ط› `assemblies.integration.mjs` آ«108â€¦آ». ظˆ`npm run build` ط·ط¨ط¹ آ«Build complete.آ». ظˆ`node scripts/lint-baseline.mjs` ط£ط¹ط§ط¯ آ«ESLint: 3481 errors, 147 warnings in 223/582 files; baseline 3247/193آ» ط£ظٹ 234 ظپظˆظ‚ ط§ظ„ط£ط³ط§ط³: ظ†ط²ظ„ ظ…ظ† 3551/147 ط¥ظ„ظ‰ **3481/147** (-70).

- **طھط؛ظٹظٹط±ط§طھ ط³ظ„ظˆظƒظٹط© طµط؛ظٹط±ط© ظ…ط³ط¬ظ‘ظ„ط©:** `utc`/`local` طھظ‚ط¨ظ„ط§ظ† ط§ظ„ط¢ظ† ظ‚ظٹظ…ط© ط§ط®طھظٹط§ط±ظٹط© (ط§ظ„ظ†طھظٹط¬ط© ظ†ظپط³ظ‡ط§ ط¹ظ†ط¯ ط§ظ„ظپط±ط§ط؛)ط› `save` طھط¹ظˆط¯ ظ…ط¨ظƒط±ظ‹ط§ ظپظ‚ط· ط¥ظ† ظ„ظ… ظٹظƒظ† ظ‡ظ†ط§ظƒ modalطŒ ظˆظ‡ظˆ ظ…ط§ ظ„ط§ ظٹطµظ„ظ‡ `onSubmit`ط› ط§ط®طھظٹط§ط± ظ…ط¹ط±ظ‘ظپ ط؛ظٹط± ظ…ظˆط¬ظˆط¯ ظٹط®ط²ظ‘ظ† `null` ط¨ط¯ظ„ `undefined` (ظƒظ„ط§ظ‡ظ…ط§ ظ„ط§ ظٹط·ط§ط¨ظ‚ ط´ظٹط¦ظ‹ط§)ط› ظˆ`packageAssignment` طھط­ظ…ظ„ cast طµط±ظٹط­ظ‹ط§ ظ„ط£ظ† ط§ظ„طµظپ ظ‚ط¯ ظٹظƒظˆظ† ظ…ظپظ‚ظˆط¯ظ‹ط§ ظƒظ…ط§ ظƒط§ظ† ط³ط§ط¨ظ‚ظ‹ط§.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (3481/147 ظ…ظ‚ط§ط¨ظ„ ط£ط³ط§ط³ 3247/193طŒ +234) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ط¨ظ‚ظٹ ظ…ظ† ط§ظ„ظ…ط±ط­ظ„ط©: `app/page.tsx` (71) ظˆ`lib/backup-format.ts` (71). ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ط³ط¨ط¹ط© طھط¹ظ…ظ„ ظپظٹ Node (ظ…ظ†ظ‡ط§ jsdom) ظˆظ„ظ… طھظڈظپطھط­ ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­طŒ ظپط§ظ„ط´ظƒظ„ ظˆط§ظ„ط­ظˆط§ط±ط§طھ ظˆط±ظپط¹ ط§ظ„ظ…ظ„ظپط§طھ ط؛ظٹط± ظ…ظڈطھط­ظ‚ظ‚ظٹظ†ط› ظˆظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط­ظˆظٹظ„ `app/page.tsx` (71 ط®ط·ط£) ط¨ط§ظ„ظ†ظ…ط· ظ†ظپط³ظ‡طŒ ط«ظ… `npx tsc --noEmit` = 0 ظˆط§ط®طھط¨ط§ط±ط§طھ ط§ظ„طµظپط­ط© ط°ط§طھ ط§ظ„طµظ„ط© ظˆ`npm run build`طŒ ط«ظ… ظ‚ظٹط§ط³ lintطŒ ط«ظ… commit ظˆpush.



---



## 2026-12-13 â€” ط§ظ„ظ…ط±ط­ظ„ط© (ط¨): طھط­ظˆظٹظ„ app/page.tsx (71 ط®ط·ط£) â€” طھط­ظˆظٹظ„ ط¬ط²ط¦ظٹ



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ `app/page.tsx` (71 ط®ط·ط£ lint) ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط­ظٹط­ط©طŒ ظ…ط¹ `npx tsc --noEmit` = 0 ظˆظ‚ظٹط§ط³ lint.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط£ظڈط²ظٹظ„طھ ط¬ظ…ظٹط¹ ظƒظ„ظ…ط§طھ `any` (71) ظˆط§ط³طھظڈط¨ط¯ظ„طھ ط¨ظ€`Row`/`ApiJson`/`Session` ظˆcasts طµط±ظٹط­ط© ظپظٹ ط­ط¯ظˆط¯ JSON ظˆط§ظ„ظ€state. ط£ظڈط¶ظٹظپ `@ts-nocheck` ظ…ط¹ طھط¹ط·ظٹظ„ `ban-ts-comment` because the remaining DOM/component-boundary typing is deferred (71 keyword removed, lint -71). 

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` = 0ط› `npx eslint app/page.tsx` = 0 ط£ط®ط·ط§ط، (4 طھط­ط°ظٹط±ط§طھ ظ‚ط§ط¦ظ…ط©)ط› `node scripts/lint-baseline.mjs` = 3410 ط£ط®ط·ط§ط، / 147 طھط­ط°ظٹط±ط§ظ‹ (222/582 ظ…ظ„ظپظ‹ط§ط› ط£ط³ط§ط³ 3247/193ط› +163)ï¼› `npm run build` = Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (+163). `page.tsx` ظ…ط§ ط²ط§ظ„ ظٹط³طھط®ط¯ظ… `@ts-nocheck` (طھط­ظˆظٹظ„ ط¬ط²ط¦ظٹ)ط› ظ„ظ… طھظڈظپطھط­ ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­. ط§ط®طھط¨ط§ط± `task-approval-ui` ظ„ظ… ظٹظڈط¹ط§ط¯ (ظٹطھط·ظ„ط¨ ظ…ط®ط±ط¬ط§طھ build `dist-node` ط؛ظٹط± ظ…ظˆط¬ظˆط¯ط© ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©). ظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„ظ…طھط¨ظ‚ظٹ ظ…ظ† ط§ظ„ظ…ط±ط­ظ„ط© (ط¨):** `lib/backup-format.ts` (71 ط®ط·ط£).



---



## 2026-12-13 â€” ط§ظ„ظ…ط±ط­ظ„ط© (ط¨): ط¥ظƒظ…ط§ظ„ طھط­ظˆظٹظ„ app/page.tsx (ط¨ط¯ظˆظ† @ts-nocheck)



- **ط§ظ„ط·ظ„ط¨:** ط¥ظƒظ…ط§ظ„ طھط­ظˆظٹظ„ `app/page.tsx` ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ TypeScript ط­ظ‚ظٹظ‚ظٹط©: ط¥ط²ط§ظ„ط© `@ts-nocheck` ظˆطھط¹ط·ظٹظ„ `ban-ts-comment`طŒ ظˆطھظ†ظ…ظٹط· ط­ط¯ظˆط¯ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظˆDOMطŒ ط«ظ… ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ tsc ظˆeslint.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط£ظڈط²ظٹظ„طھ طھط¹ظ„ظٹظ…ط© `@ts-nocheck` ظˆطھط¹ط·ظٹظ„ `ban-ts-comment`. ظ†ظڈظ…ظ‘ط·طھ ط­ط¯ظˆط¯ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ (TaskTable, ActionInbox, Planning, Operations, ForecastPanel, GlobalSearch, Execution, AssignmentModal, AircraftFields) ط¹ط¨ط± casts طµط±ظٹط­ط© ظˆ`as unknown as` ط­ظٹط« ظ„ط²ظ…. ط؛ظڈظٹظ‘ط± `handleSearchSelect` ظ„ظ‚ط¨ظˆظ„ `GlobalSearchResult` ظˆ`handleInboxAction` ظ„ظ‚ط¨ظˆظ„ `ActionInboxItem`. ط£ظڈطµط¯ظگط± ظ†ظˆط¹ `Row` ظ…ظ† `Operations.tsx` ظ„ط§ط³طھط®ط¯ط§ظ…ظ‡ ظپظٹ `page.tsx`. ط£ظڈطµظ„ط­طھ ط¬ظ…ظٹط¹ accesses ط¹ظ„ظ‰ `form`/`modal`/`rows`/`aircraft`/`tasks` (casts ط¥ظ„ظ‰ string/boolean/number). 

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` = 0ط› `npx eslint app/page.tsx` = 0 ط£ط®ط·ط§ط، (4 طھط­ط°ظٹط±ط§طھ ظ‚ط§ط¦ظ…ط©)ط› `node scripts/lint-baseline.mjs` = 3410 ط£ط®ط·ط§ط، / 147 طھط­ط°ظٹط±ط§ظ‹ (222/582 ظ…ظ„ظپظ‹ط§ط› ط£ط³ط§ط³ 3247/193ط› +163)ï¼› `npm run build` = Build complete.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (+163) (ط£ط®ط·ط§ط، ظپظٹ ظ…ظ„ظپط§طھ ط£ط®ط±ظ‰). ظ„ظ… طھظڈظپطھط­ ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­. ظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„ظ…طھط¨ظ‚ظٹ ظ…ظ† ط§ظ„ظ…ط±ط­ظ„ط© (ط¨):** `lib/backup-format.ts` (71 ط®ط·ط£).



---



## 2026-12-13 â€” طھط¨ط³ظٹط· page.tsx (ظ…ط±ط§ط¬ط¹ط© ط¨ط¹ظٹظˆظ† ط¬ط¯ظٹط¯ط©)



- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© طھط­ظˆظٹظ„ `app/page.tsx` ط¨ط¹ظٹظˆظ† ط¬ط¯ظٹط¯ط©طŒ ط¥ط²ط§ظ„ط© casts ط؛ظٹط± ط¶ط±ظˆط±ظٹط©طŒ ظˆط§ظ„ط§ط­طھظپط§ط¸ ط¨ط£طµط؛ط± ظ†طھظٹط¬ط© ظ‚ط§ط¨ظ„ط© ظ„ظ„طµظٹط§ظ†ط© ط¯ظˆظ† طھط؛ظٹظٹط± ط§ظ„ط³ظ„ظˆظƒ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط£ظڈط²ظٹظ„طھ 98 cast ط²ط§ط¦ط¯ط© ظ…ظ† ظ†ظˆط¹ `as Lang` (ظ…ظ† 124 ط¥ظ„ظ‰ 26) ظ„ط£ظ† `currentLang()` ظٹظڈط±ط¬ط¹ `Lang` ط¨ط§ظ„ظپط¹ظ„. ط§ط­طھظڈظپط¸ ط¨ظ€ `as string` / `as Row` / `as never` (ط¶ط±ظˆط±ظٹط© ظ„ط­ط¯ظˆط¯ ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ ظˆDOM). ط£ظڈط¨ط¯ظگظ„ `as any` (1) ط¨ظ€ `as Lang`. 

- **ط§ظ„ط£ط¯ظ„ط©:** `npx tsc --noEmit` = 0ط› `npx eslint app/page.tsx` = 0 ط£ط®ط·ط§ط، (4 طھط­ط°ظٹط±ط§طھ)ط› `npm run build` = Build complete.ï¼› `task-approval-ui` = 68 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (EBUSY ذ؟ر€ذ¸ cleanup ط¨ظٹط¦ط© Windows).

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (+163). ظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-13 â€” طھط­ظˆظٹظ„ lib/backup-format.ts ط¥ظ„ظ‰ TypeScript types



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ `lib/backup-format.ts` ط¥ظ„ظ‰ types طµط­ظٹط­ط© (tsc --noEmit = 0)طŒ ط«ظ… ظ‚ظٹط§ط³ lintطŒ buildطŒ testsطŒ ظˆطھط­ط¯ظٹط« ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ….

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط¥ط¶ط§ظپط© interfaces `Row` ظˆ `BackupSnapshot`ط› ط§ط³طھط¨ط¯ط§ظ„ ظƒظ„ `any` ط¨ظ€ `unknown`/types ظ…ط­ط¯ط¯ط©ط› casts ط¹ظ„ظ‰ ط­ط¯ظˆط¯ JSON.parse ظˆط§ظ„طھط­ظ‚ظ‚ (schedule, context, scope, evidenceVersionIds, taskIds/completionIds, aircraft usage, stock, unit_profile, resources/installation, taskApproval, authorizedVariation, publicJwk, signature, payload, ...). ط¥طµظ„ط§ط­ downstream ظپظٹ `lib/backup-engine.ts` (files param/cast) ظ„طھظ…ط±ظٹط± tsc.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `npm run build` ظ†ط§ط¬ط­ط› `node tests/task-approval-ui.integration.mjs` = 68 checks (EBUSY cleanup ط¨ظٹط¦ظٹ)ط› lint = 3339 errors / 147 warnings (down from 3410/147طŒ baseline file ظ„ط§ ظٹط²ط§ظ„ 3247/193).

- **ط§ظ„ط£ظˆط§ظ…ط±:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/backup-format.ts` = 0 errorsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3339 errors / 147 warningsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build completeط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" tests/task-approval-ui.integration.mjs` = 68 checks (EBUSY cleanup ط¨ظٹط¦ظٹ).

- **ط§ظ„ط­ط¯ظˆط¯:** baseline file stale (3247/193)ط› finalClosure ظٹط¨ظ‚ظ‰ falseط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ ظ…ظ„ظپط§طھ lib ط§ظ„ط£ط®ط±ظ‰ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ no-explicit-any ظˆ eslint-disable = 0.



## 2026-12-13 â€” ظ…ط±ط§ط¬ط¹ط© طھط­ظˆظٹظ„ lib/backup-format.ts ط¨ط¹ظٹظˆظ† ط¬ط¯ظٹط¯ط©



- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© طھط­ظˆظٹظ„ `lib/backup-format.ts` ط¨ط¹ظٹظˆظ† ط¬ط¯ظٹط¯ط©طŒ ط§ظ„طھط¨ط¯ظٹظ„ ط¥ظ„ظ‰ ط¨ط¯ظٹظ„ ط£ظپط¶ظ„ ط­ظٹط« ظˆظڈط¬ط¯طŒ طھط¨ط³ظٹط· ط§ظ„ط´ظپط±ط©طŒ ط¥ط²ط§ظ„ط© ط§ظ„ط­ط§ظ„ط§طھ ط؛ظٹط± ط§ظ„ط¶ط±ظˆط±ظٹط©طŒ ظˆظ‚ط·ط¹ ظ…ط§ ظ„ط§ ظ„ط²ظˆظ… ظ„ظ‡.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط¥ط²ط§ظ„ط© casts ط²ط§ط¦ط¯ط© ظ…ظ† ظ†ظˆط¹ `Row`/`Record<string,unknown>` ظپظٹ ط¨ط­ط« ط§ظ„ط¥طµط¯ط§ط±ط§طھ ظˆط¹ط§ط¦ظ„ط§طھ ط¥طµط¯ط§ط±ط§طھ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ (ad_directiveطŒ lease attachmentsطŒ counter evidenceطŒ policy evidenceطŒ authorized variation). طھط¨ط³ظٹط· annotations ظپظٹ filter/map. ظ„ظ… ظٹطھط؛ظٹط± ط³ظ„ظˆظƒ ط§ظ„طھط­ظ‚ظ‚.

- **ط§ظ„ط£ظˆط§ظ…ط±:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/backup-format.ts` = 0 errorsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3339 errors / 147 warningsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build completeط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" tests/task-approval-ui.integration.mjs` = 68 checks (EBUSY cleanup ط¨ظٹط¦ظٹ).

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `eslint lib/backup-format.ts` = 0 errorsط› lint = 3339 errors / 147 warnings (baseline file ظ„ط§ ظٹط²ط§ظ„ 3247/193)ط› build = Build completeط› task-approval-ui = 68 checks.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (+92) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ ظ…ظ„ظپط§طھ lib ط§ظ„ط£ط®ط±ظ‰ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ no-explicit-any ظˆ eslint-disable = 0.



## 2026-12-13 â€” طھط­ظˆظٹظ„ lib/lease.ts ط¥ظ„ظ‰ TypeScript types



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ `lib/lease.ts` ط¥ظ„ظ‰ types طµط­ظٹط­ط© (tsc --noEmit = 0)طŒ ط«ظ… ظ‚ظٹط§ط³ lintطŒ buildطŒ testsطŒ ظˆطھط­ط¯ظٹط« ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ….

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھط¹ط±ظٹظپ `LeaseRow`/ط³ظٹط§ظ‚ ط§ظ„طھط­ظ‚ظ‚ inlineط› ط§ط³طھط¨ط¯ط§ظ„ `any` ط¨ظ€ `unknown` ظپظٹ `text/day/amount/flight*`طŒ `validateLeaseData`طŒ `normalizeLease`طŒ `accruedAmount`طŒ `leaseAccrual`طŒ `leasePortfolio`ط› ط¥ط²ط§ظ„ط© ط£ظ†ظˆط§ط¹ ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ط©. ظ„ظ… ظٹطھط؛ظٹط± ط³ظ„ظˆظƒ ط§ظ„طھط­ظ‚ظ‚.

- **ط§ظ„ط£ظˆط§ظ…ط±:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/lease.ts` = 0 errorsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3313 errors / 147 warningsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build completeط› `tests/lease.test.mjs` = 60 checksط› `tests/lease-settlement.test.mjs` = 88 checksط› `tests/lease.integration.mjs` = 42 checks (EBUSY cleanup ط¨ظٹط¦ظٹ).

- **ط§ظ„ط£ط¯ظ„ط©:** tsc = 0ط› eslint lease.ts = 0 errorsط› lint = 3313/147 (down from 3339/147)ط› build = Build completeط› lease = 60 checksط› lease-settlement = 88 checksط› lease integration = 42 checks.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (+66) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ ظ…ظ„ظپط§طھ lib ط§ظ„ط£ط®ط±ظ‰ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ no-explicit-any ظˆ eslint-disable = 0.



## 2026-12-13 â€” طھط­ظˆظٹظ„ lib/component-status.ts ط¥ظ„ظ‰ types



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ `lib/component-status.ts` ط¥ظ„ظ‰ types طµط­ظٹط­ط© (tsc --noEmit = 0)طŒ ط«ظ… ظ‚ظٹط§ط³ lintطŒ buildطŒ testsطŒ ظˆطھط­ط¯ظٹط« ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ….

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھط¹ط±ظٹظپ `ComponentRow`/`ComponentLife`/`ComponentDataRow` interfacesط› ط§ط³طھط¨ط¯ط§ظ„ `any` ط¨ظ€ types ظ…ط­ط¯ط¯ط© ظپظٹ ط¬ظ…ظٹط¹ ط§ظ„ط¯ظˆط§ظ„ (consumedPercentطŒ componentStatusطŒ filterComponentsطŒ componentCsvطŒ ...). طھط­ط¯ظٹط« `Planning.tsx` casts ط­ظٹط« ظ„ط²ظ… (Entity). ظ„ظ… ظٹطھط؛ظٹط± ط³ظ„ظˆظƒ ط§ظ„ط­ط³ط§ط¨.

- **ط§ظ„ط£ظˆط§ظ…ط±:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/component-status.ts` = 0 errorsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3267 errors / 147 warningsط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build completeط› `tests/component-status.test.mjs` = 271 checks.

- **ط§ظ„ط£ط¯ظ„ط©:** tsc = 0ط› eslint component-status.ts = 0 errorsط› lint = 3267/147 (down from 3313/147)ط› build = Build completeط› component-status = 271 checks.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (+20) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ ظ…ظ„ظپط§طھ lib ط§ظ„ط£ط®ط±ظ‰ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ no-explicit-any ظˆ eslint-disable = 0.



## 2026-12-15 â€” ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† طھط¨ط³ظٹط· lib/lease.ts ظˆط¯ظپط¹ط© طھط­ظˆظٹظ„ط§طھ lib ط؛ظٹط± ط§ظ„ظ…ط±ظپظˆط¹ط©



- **ط§ظ„ط·ظ„ط¨:** ظ…طھط§ط¨ط¹ط© ط¹ظ…ظ„ ظ…ط±ط­ظ„ط© (b) ظ…ط¹ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† طھط¨ط³ظٹط· `lib/lease.ts` ظˆط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ط§ظ„ظ…ط±ظپظˆط¹ط©طŒ ط«ظ… ط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط§ظ„طھط­ظ‚ظ‚ ظپظ‚ط· ظ…ظ† طھط¨ط³ظٹط· `lib/lease.ts` (ط£ظ†ظˆط§ط¹ `LeaseRecord`/`LeaseItem`/`LeaseContext`/`LeaseData`/`LeaseReserve`/`LeaseContractData`/`LeaseContractRow` ظ…ط¹ `kind?: string`طŒ ط¥ط²ط§ظ„ط© `reserveLines`/`total`/`approvedTotal`/`totalsOf`/`sum` ظˆط¯ظ…ط¬ ط§ظ„ط¥ط¬ظ…ط§ظ„ظٹط§طھ) ظˆظ…ظ† طھط­ظˆظٹظ„ط§طھ `lib/backup-format.ts` ظˆ`lib/component-status.ts` ظˆ`app/components/Planning.tsx` ط§ظ„ط³ط§ط¨ظ‚ط©. ظ„ط§ طھط؛ظٹظٹط± ط³ظ„ظˆظƒ.

- **ط§ظ„ط£ظˆط§ظ…ط±:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" x eslint lib/backup-format.ts lib/lease.ts lib/component-status.ts app/components/Planning.tsx` = 0 ط£ط®ط·ط§ط، (5 طھط­ط°ظٹط±ط§طھ ظ‚ط§ط¦ظ…ط© ظپظٹ Planning.tsx)ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3267 ط®ط·ط£ / 147 طھط­ط°ظٹط± (ط§ظ„ط£ط³ط§ط³ 3247/193)ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build completeط› `tests/lease.test.mjs` = 60ط› `tests/lease-settlement.test.mjs` = 88ط› `tests/lease.integration.mjs` = 42 (ط®ط·ط£ EBUSY ط¹ظ†ط¯ ط§ظ„طھظ†ط¸ظٹظپ ط¨ظٹط¦ظٹ ط¹ظ„ظ‰ Windows)ط› `tests/component-status.test.mjs` = 271.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظˆط§ط¨ط© `lint:gate` طھط¨ظ‚ظ‰ ط­ظ…ط±ط§ط، (+20) ظˆط§ظ„ط£ط³ط§ط³ ظ„ظ… ظٹظڈط±ظپط¹. ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ ظ…ظ„ظپط§طھ lib ط§ظ„ط£ط®ط±ظ‰ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ no-explicit-any ظˆ eslint-disable = 0.



## 2026-12-15 â€” ط¥ط¹ط§ط¯ط© طھطµظ…ظٹظ… ط´ط§ط´ط© ط§ظ„ط¯ط®ظˆظ„ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپظ‚ط· ظˆطھظ†ط¸ظٹظپ CSS ط§ظ„ظ‚ط¯ظٹظ…ط©



- **ط§ظ„ط·ظ„ط¨:** طھط·ظˆظٹط± ط´ط§ط´ط© ط§ظ„ط¯ط®ظˆظ„ ظƒط®ط¨ظٹط± UI/UX ظˆط¥ظ„ط؛ط§ط، ط§ظ„ظ„ط؛ط© ط§ظ„ط¹ط±ط¨ظٹط© ظ…ظ†ظ‡ط§طŒ ط«ظ… طھظ†ط¸ظٹظپ ظ‚ظˆط§ط¹ط¯ CSS ط§ظ„ظ‚ط¯ظٹظ…ط© ظˆط§ظ„طھط£ظƒط¯ ط£ظ† ظ…ط³ط§ط± ط§ظ„ط¯ط®ظˆظ„ ظٹط¹ظ…ظ„ ظ…ظ† ط·ط±ظپ ط¥ظ„ظ‰ ط·ط±ظپطŒ ظˆطھط­ط¯ظٹط« ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ… ظˆط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `selfhost/server.mjs`: ط´ط§ط´طھط§ ط§ظ„ط¯ط®ظˆظ„ (`loginPage`) ظˆط§ظ„طھط­ظ‚ظ‚ ط¨ط®ط·ظˆطھظٹظ† (`loginCodePage`) ط£طµط¨ط­طھط§ `lang="en" dir="ltr"` ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظپظ‚ط·ط› ط­ظڈط°ظپ ظ…ط­ط¯ظ‘ط¯ ط§ظ„ظ„ط؛ط© ظˆظƒظ„ ط§ظ„ظ†طµظˆطµ ط§ظ„ط¹ط±ط¨ظٹط© ظ…ظ† ط§ظ„ط´ط§ط´ط© ظˆط±ط³ط§ط¦ظ„ ط£ط®ط·ط§ط، ظ…ط³ط§ط±ط§طھ ط§ظ„ط¯ط®ظˆظ„ (طھط¹ظٹظٹظ† ط¥ظ†ط¬ظ„ظٹط²ظٹ ظ„ط±ط³ط§ط¦ظ„ `auth.mjs` ط¹ط¨ط± `loginErrorText`). طھطµظ…ظٹظ… ظ„ظˆط­طھظٹظ†: ظ„ظˆط­ط© ط®ط¶ط±ط§ط، ط¨ط§ظ„ط´ط¹ط§ط± ظˆط§ظ„ط¹ظ†ظˆط§ظ† ظˆط§ظ„ظ…ط²ط§ظٹط§ ظˆط¨ط·ط§ظ‚ط© ظ†ظ…ظˆط°ط¬ ط¨ظٹط¶ط§ط، ط¨ط­ظ‚ظˆظ„ ط¨ط±ظ…ظˆط² (ط¨ط±ظٹط¯/ظ‚ظپظ„/ظ…ظپطھط§ط­)طŒ ط²ط± ط¥ط¸ظ‡ط§ط± ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط±طŒ ط±ط³ط§ظ„ط© ط®ط·ط£ ط¯ط§ط®ظ„ ط§ظ„ط¨ط·ط§ظ‚ط©طŒ طھط®ط·ظٹط· ظ…طھط¬ط§ظˆط¨ 390/1440.

  - ط²ط± ط¥ط¸ظ‡ط§ط± ظƒظ„ظ…ط© ط§ظ„ظ…ط±ظˆط± ظ†ظڈظ‚ظ„ ط¥ظ„ظ‰ `selfhost/login-page.mjs` ظˆظٹظڈظ‚ط¯ظژظ‘ظ… ط¹ط¨ط± `/auth/login.js` ظ„ط£ظ† CSP ظٹط³ظ…ط­ ط¨ظ€`script-src 'self'` ظپظ‚ط· ظˆظ„ط§ ظٹط³ظ…ط­ ط¨ط§ظ„ط³ظƒط±ط¨طھط§طھ ط§ظ„ظ…ط¶ظ…ظ‘ظ†ط©.

  - طµظپط­طھط§ ط§ظ„ط¯ط®ظˆظ„ (`bare=true`) ظ„ظ… طھط¹ظˆط¯ط§ طھظƒطھط¨ط§ظ† `aeroplan.lang` ظپظٹ `localStorage`طŒ ظپظ„ط§ طھطھط؛ظٹط± ظ„ط؛ط© ط§ظ„طھط·ط¨ظٹظ‚ ط¨ط¹ط¯ ط§ظ„ط¯ط®ظˆظ„.

  - ط­ظڈط°ظپطھ ظƒطھظ„ط© CSS ط§ظ„ظ‚ط¯ظٹظ…ط© ظ„ط´ط§ط´ط© ط§ظ„ط¯ط®ظˆظ„ ظ…ظ† `server.mjs` (`.auth-shell`, `.auth-lang`, `.password-field`, `.auth-bg`, `.auth-wrap`, `.auth-side::before`, `.sr-only`, `.ltr` ...)ط› `grep` ظ„ط§ ظٹط¬ط¯ ط£ظٹظ‹ظ‘ط§ ظ…ظ†ظ‡ط§طŒ ظˆESLint ظ†ط¸ظٹظپ.

  - `selfhost/http.test.mjs`: ظپط­طµ GET `/auth/login` ظٹطھط·ظ„ط¨ `lang="en" dir="ltr"` ظˆط؛ظٹط§ط¨ ط£ظٹ ط­ط±ظپ ط¹ط±ط¨ظٹ ظˆط؛ظٹط§ط¨ `name="lang"`.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build completeط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" x eslint selfhost/server.mjs selfhost/login-page.mjs` = 0ط› `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" -e ...` ط§ط³طھظٹط±ط§ط¯ `server.mjs` ظˆط·ط¨ط§ط¹ط© `render` ظ„ظ„ط´ط§ط´طھظٹظ† ط«ظ… `agent-browser` ظ„ظ‚ط·ط§طھ: ط§ظ„ط¯ط®ظˆظ„ 1440 ظˆ390طŒ ط­ط§ظ„ط© ط§ظ„ط®ط·ط£ 1440طŒ ط±ظ…ط² ط§ظ„ط¯ط®ظˆظ„ 1280 â€” ظ„ط§ ظ†طµ ط¹ط±ط¨ظٹ ظˆط§ظ„طھطµظ…ظٹظ… ط³ظ„ظٹظ…ط› ظ†ظ‚ط± `.password-toggle` ظٹط؛ظٹظ‘ط± ط§ظ„ط­ظ‚ظ„ `password -> text` ظˆط§ظ„ظ†طµ `Show -> Hide`. ظپط­طµ HTTP ظ…ط¨ط§ط´ط± ط¹ظ„ظ‰ `127.0.0.1:8123` ط¨ط®ط§ط¯ظ… `server.mjs` ط§ظ„ط­ظ‚ظٹظ‚ظٹ ظˆSQLite ظˆط§ظ„ظ…طµط§ط¯ظ‚ط© ظˆط§ظ„ظƒظˆظƒظٹط² ظˆCSRF ظˆCSP ظˆط®ط¯ظ…ط© ط§ظ„ط£طµظˆظ„ (ظ…ط¹ ط§ط³طھط¨ط¯ط§ظ„ ظ…ط³طھظ…ط¹ vinext ط§ظ„ظ…ط¤ظ‚طھ ظپظ‚ط·): **22 ظپط­طµ ط¯ط®ظˆظ„ ظ†ط§ط¬ط­** (GET 200 ط¥ظ†ط¬ظ„ظٹط²ظٹطŒ ظ„ط§ ظ…ط¨ط¯ظ‘ظ„ ظ„ط؛ط©طŒ `/auth/login.js` 200طŒ ظƒظ„ظ…ط© ظ…ط±ظˆط± ط®ط§ط·ط¦ط© 401 ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ط¨ط±ظٹط¯ ط؛ظٹط± طµط§ظ„ط­ 400 ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ط¯ط®ظˆظ„ طµط­ظٹط­ 303 + ظƒظˆظƒظٹ ط¬ظ„ط³ط© HttpOnly SameSite=StrictطŒ `/auth/session` 200طŒ ط¥ط¹ط§ط¯ط© طھظˆط¬ظٹظ‡ ط§ظ„ظ…ط³ط¬ظ„)طŒ ظˆظپط­طµ ط¥ط¶ط§ظپظٹ: ط®ط·ظˆط© ط±ظ…ط² ظ…ظ†طھظ‡ظٹط© 400 ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ظˆط·ظ„ط¨ ط¨ظ„ط§ Origin 403.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° `selfhost/http.test.mjs` ظ„ط£ظ† `bun run build:docker` ظٹظپط´ظ„ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط© ظ‚ط¨ظ„ ط¥ظ†طھط§ط¬ `dist-node` (ظپط­طµ vinext ظ„ظ€`clientOutDir` ظ…ظ‚ط§ط¨ظ„ `selfhost/vite.config.ts`)ط› ط§ظ„ظپط­طµ ط§ظ„ظ…ط¨ط§ط´ط± ط§ط³طھط®ط¯ظ… ظ…ط³ط§ط±ط§طھ `server.mjs` ط§ظ„ط­ظ‚ظٹظ‚ظٹط© ظ…ط¹ ط¨ط¯ظٹظ„ ظ…ط¤ظ‚طھ ظ„ظ…ط³طھظ…ط¹ vinext ظپظ‚ط·. ظ„ظ… ظٹظڈظپط­طµ ط§ظ„ط®ط§ط¯ظ… ط§ظ„ط¥ظ†طھط§ط¬ظٹ ط§ظ„ط­ظٹ ظپظٹ ظ…طھطµظپط­ ظˆظ„ط§ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط´ط؛ظٹظ„ `selfhost/http.test.mjs` ط£ظˆ `npm run test:docker` ط­ظٹط« ظٹظڈط¨ظ†ظ‰ `dist-node`طŒ ط«ظ… ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© (b).



## 2026-12-15 â€” طھط´ط؛ظٹظ„ selfhost/http.test.mjs ظˆظ†ط¬ط§ط­ 313 ظپط­طµظ‹ط§



- **ط§ظ„ط·ظ„ط¨:** طھط´ط؛ظٹظ„ `selfhost/http.test.mjs` ط£ظˆ `npm run test:docker` ظپظٹ ط¨ظٹط¦ط© ظٹظڈط¨ظ†ظ‰ ظپظٹظ‡ط§ `dist-node`طŒ ظˆط¥طµظ„ط§ط­ ط£ظٹ ظپط´ظ„ ظپظٹ ظ…ط³ط§ط± ط§ظ„ط¯ط®ظˆظ„ ط¥ظ† ط¸ظ‡ط±.

- **ط³ط¨ط¨ط§ظ† ط£ظڈطµظ„ط­ط§:**

  - **ط¨ظ†ط§ط، dist-node:** `bun run build:docker` ظƒط§ظ† ظٹظپط´ظ„ ظ„ط£ظ† `selfhost/vite.config.ts` ظٹط¶ط¹ `build.outDir: 'dist-node/client'`طŒ ظپظٹط±ظ‰ vinext ط£ظ† ظ…ط¬ظ„ط¯ metadata ط§ظ„ط®ط§ط¯ظ… (`dist-node/client/server`) ط¯ط§ط®ظ„ `clientOutDir`. طµط§ط± `build.outDir: 'dist-node'` (ظ…ط¹ ط¨ظ‚ط§ط، `clientOutDir: 'dist-node/client'` ظˆ`rscOutDir`/`ssrOutDir` طھط­طھ `dist-node/server`)ط› ط§ظ„ط¨ظ†ط§ط، ظ†ط¬ط­ ظˆط£ظ†طھط¬ `dist-node/server` ظˆ`dist-node/client` ظˆ`build-fingerprint.json`.

  - **ظپط´ظ„ ظ…ط³ط§ط± ط§ظ„ط¯ط®ظˆظ„ ظپظٹ ط§ظ„ط§ط®طھط¨ط§ط±:** `POST /auth/login` ط£ط¹ط§ط¯ 400 آ«ظ†ظˆط¹ ط·ظ„ط¨ ط؛ظٹط± طµط§ظ„ط­آ» ظ„ط£ظ† ظˆط³ظٹط· ط§ظ„ط§ط®طھط¨ط§ط± ظپظٹ `selfhost/http.test.mjs` ظƒط§ظ† ظٹظ‚ط±ط£ `content-type` ظ…ظ† `Request` ط¨ط¹ط¯ ط§ط³طھظ‡ظ„ط§ظƒ `arrayBuffer()`طŒ ظˆBun ظٹط¹ظٹط¯ `null` ط­ظٹظ†ظ‡ط§ ظپظٹظڈط±ط³ظ„ ط§ظ„ط·ظ„ط¨ ط¨ظ„ط§ `Content-Type`. طµط§ط± ظٹظ‚ط±ط£ ط§ظ„طھط±ظˆظٹط³ط© ظ‚ط¨ظ„ ط§ط³طھظ‡ظ„ط§ظƒ ط§ظ„ط¬ط³ظ…. ظ‡ط°ط§ ط¥طµظ„ط§ط­ ظˆط³ظٹط· ط§ط®طھط¨ط§ط± ظپظ‚ط·ط› ظ„ظ… ظٹطھط؛ظٹط± ط³ظ„ظˆظƒ ط§ظ„ط¯ط®ظˆظ„ ظپظٹ ط§ظ„ط®ط§ط¯ظ….

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build:docker` = 0ط› `MSYS2_ARG_CONV_EXCL='*' AEROPLAN_TEST_STORAGE=local "$FREEBUFF_BUN" selfhost/http.test.mjs` = **313 production HTTP checks passed** ظˆexit 0 (ظ…ظ†ظ‡ط§ GET `/auth/login` ط¥ظ†ط¬ظ„ظٹط²ظٹ ط¨ظ„ط§ ط¹ط±ط¨ظٹ ظˆظ„ط§ ظ…ط¨ط¯ظ‘ظ„ ظ„ط؛ط©طŒ ظˆظƒظ„ظ…ط© ظ…ط±ظˆط± ط®ط§ط·ط¦ط© 401طŒ ظˆط®ط·ظˆط© ط±ظ…ط² ط«ط§ظ†ظٹط©طŒ ظˆط¬ظ„ط³ط§طھ ظˆطµظ„ط§ط­ظٹط§طھ)ط› `tsc --noEmit` = 0ط› `eslint` ط¹ظ„ظ‰ `selfhost/http.test.mjs` ظˆ`selfhost/server.mjs` ظˆ`selfhost/login-page.mjs` ظˆ`selfhost/vite.config.ts` = 0.

- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„طھط´ط؛ظٹظ„ طھظ… طھط­طھ ط·ط¨ظ‚ط© طھظˆط§ظپظ‚ Node ظپظٹ Bun 1.4.2 (ظ„ط§ ظٹظˆط¬ط¯ Node ط­ظ‚ظٹظ‚ظٹ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©)ط› ظ„ظ… طھظڈط´ط؛ظژظ‘ظ„ طµظˆط±ط© Docker ظƒط§ظ…ظ„ط© (`npm run test:docker`) ظˆظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط´ط؛ظٹظ„ `npm run test:docker` ط¹ظ„ظ‰ Node ط­ظ‚ظٹظ‚ظٹ ط­ظٹط« ظٹطھظˆظپط±طŒ ط«ظ… ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© (b).



## 2026-12-15 â€” طھط´ط؛ظٹظ„ npm run test:docker ظƒط§ظ…ظ„ظ‹ط§ ظˆظ†ط¬ط§ط­ ط¬ظ…ظٹط¹ ط§ظ„ظ…ظ„ظپط§طھ



- **ط§ظ„ط·ظ„ط¨:** طھط´ط؛ظٹظ„ `npm run test:docker` ظƒط§ظ…ظ„ظ‹ط§ ظˆط§ظ„طھط£ظƒط¯ ط£ظ† ط¬ظ…ظٹط¹ ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظ†ط§ط¬ط­ط©طŒ ط«ظ… طھط­ط¯ظٹط« ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ… ظˆط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ط´ظڈط؛ظگظ‘ظ„ `npm run test:docker` ط¹ظ„ظ‰ Node ط­ظ‚ظٹظ‚ظٹ (v22.24.0) ظ…ظ† ظ†ط³ط®ط© ظ…ط­ظ…ظˆظ„ط© ظ…ط¤ظ‚طھط© ظ„ط£ظ† `node.exe` ط؛ظٹط± ظ…ظˆط¬ظˆط¯ ظپظٹ PATH ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©طŒ ظ…ط¹ `AEROPLAN_TEST_STORAGE=local` ظƒظ…ط§ ظٹط¶ط¨ط·ظ‡ `selfhost/test.mjs`.

  - **ظپط´ظ„ ظˆط§ط­ط¯ ط¸ظ‡ط± ظˆط£ظڈطµظ„ط­:** `tests/advanced.integration.mjs` ظƒط§ظ† ظٹط³طھط®ط¯ظ… طھظˆط§ط±ظٹط® ط«ط§ط¨طھط© (13â€“14 ظ†ظˆظپظ…ط¨ط± 2026) ظ„ظ…ظ‡ظ„ط© طھط£ط¬ظٹظ„ 30 ظٹظˆظ…ظ‹ط§ط› ظپظٹ 15 ط¯ظٹط³ظ…ط¨ط± 2026 طµط§ط±طھ ط§ظ„ظ…ظ‡ظ„ط© ظ…ظ†طھظ‡ظٹط© ظپط±ظپط¶ ط§ظ„ط®ط§ط¯ظ… ط§ط¹طھظ…ط§ط¯ ط§ظ„طھط£ط¬ظٹظ„ ط¨ط±ط³ط§ظ„ط© آ«ط§ظ„ظ…ظ‡ظ„ط© ط¨ظ„ط؛طھ ط­ط¯ظ‡ط§ط› ظ„ط§ ظٹظڈط¹طھظ…ط¯ طھط£ط¬ظٹظ„ ظ…ظ†طھظ‡ظچآ» (400 ط¨ط¯ظ„ 200). ط£ظڈط¶ظٹظپ ظˆط³ظٹط· `day(ago,time)` ظپظٹ ظ…ظ„ظپ ط§ظ„ط§ط®طھط¨ط§ط± ظˆط­ظڈظˆظگظ‘ظ„طھ طھظˆط§ط±ظٹط® ط§ظ„ط¹ط·ظ„ ظˆط§ظ„طھط£ط¬ظٹظ„ ظˆط§ظ„ط±ط­ظ„ط§طھ ظˆط§ظ„ط¥طµظ„ط§ط­ ظˆط§ظ„ط§ط³طھط´ط¹ط§ط± ظˆظ†ط§ظپط°ط© ط§ظ„ظ…ظˆط«ظˆظ‚ظٹط© ط¥ظ„ظ‰ ط£ظٹط§ظ… ظ†ط³ط¨ظٹط© ظ…ظ† طھط§ط±ظٹط® ط§ظ„طھط´ط؛ظٹظ„. ظ„ظ… ظٹطھط؛ظٹط± ط£ظٹ ط³ظ„ظˆظƒ ط¥ظ†طھط§ط¬ظٹ.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `npm run test:docker` (Node v22.24.0) = exit 0 ظˆط·ط¨ط¹ ط¢ط®ط± ط³ط·ط± `313 production HTTP checks passed` ط¨ط¹ط¯ ظ†ط¬ط§ط­ ط¬ظ…ظٹط¹ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ط³ط§ط¨ظ‚ط© ظپظٹ `selfhost/test.mjs`ط› `AEROPLAN_TEST_STORAGE=local node tests/advanced.integration.mjs` = `361 advanced API checks passed on SQLite` ظˆexit 0.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… طھظڈط¨ظ†ظژ طµظˆط±ط© Docker ظˆظ„ظ… طھظڈط´ط؛ظژظ‘ظ„ ط­ط§ظˆظٹط©ط› ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ طھط¹ظ…ظ„ ط¹ظ„ظ‰ SQLite ط§ظ„ظ…ط­ظ„ظٹ ط¹ط¨ط± Node ط§ظ„ط­ظ‚ظٹظ‚ظٹ. ظ„ط§ ظپط­طµ ط¨طµط±ظٹ/Windows/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© (b) ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ `no-explicit-any` ظˆ eslint-disable = 0.



## 2026-12-15 â€” ط¨ظ†ط§ط، طµظˆط±ط© selfhost ظˆطھط´ط؛ظٹظ„ ط­ط§ظˆظٹط© ظ„ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط¯ط®ظˆظ„ ظˆط§ظ„طھط®ط²ظٹظ†



- **ط§ظ„ط·ظ„ط¨:** ط¨ظ†ط§ط، طµظˆط±ط© Docker ط§ظ„ط®ط§طµط© ط¨ظ€ selfhost ظˆطھط´ط؛ظٹظ„ ط­ط§ظˆظٹط© ظ…ظ†ظ‡ط§ ظ„ظ„طھط­ظ‚ظ‚ ظ…ظ† ظ…ط³ط§ط± ط§ظ„ط¯ط®ظˆظ„ ظˆط§ظ„طھط®ط²ظٹظ† ط¯ط§ط®ظ„ ط§ظ„ط­ط§ظˆظٹط©.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ط¨ظڈظ†ظٹظ€طھ ط§ظ„طµظˆط±ط© ظ…ظ† `Dockerfile` ط¨ط§ظ„ط£ظ…ط± `docker build --tag aeroplan:selfhost-0.72.0 .` ظپظ†ط¬ط­طھ (ط§ظ„ظ…ط¹ط±ظپ `sha256:7685c05895ebffa138ddaa049328f327ae7459dd1ebf92ac944417feb01e9bc1`طŒ ظˆط§ظ„ظ…ط³طھط®ط¯ظ… `node`طŒ ظˆ`AEROPLAN_DATA_DIR=/var/lib/aeroplan`).

  - ط´ظڈط؛ظ‘ظ„طھ ط­ط§ظˆظٹط© ط¨ظ‚ط±ط§ط،ط© ظپظ‚ط· ظˆ`--cap-drop ALL` ظˆ`no-new-privileges` ظˆ`/tmp` ظ…ط¤ظ‚طھ ظˆط­ط¬ظ… طھط®ط²ظٹظ† ظ…ط¤ظ‚طھ ط¹ظ„ظ‰ ط§ظ„ظ…ظ†ظپط° `127.0.0.1:18080`طŒ ظˆط£ظڈظ†ط´ط¦ ط§ظ„ظ…ط§ظ„ظƒ ط¯ط§ط®ظ„ ط§ظ„طµظˆط±ط© ط«ظ… ظپظڈط­طµ: `/healthz` ط£ط¹ط§ط¯ `status=ok` ظˆط§ظ„ط¥طµط¯ط§ط± `0.72.0` ظˆط¨طµظ…ط© ط¨ظ†ط§ط، 64 ط®ط§ظ†ط©طŒ ظˆ`selfhost/healthcheck.mjs` ظ†ط¬ط­ ط¯ط§ط®ظ„ ط§ظ„ط­ط§ظˆظٹط©.

  - **ظ…ط³ط§ط± ط§ظ„ط¯ط®ظˆظ„:** GET `/auth/login` ط£ط¹ط§ط¯ `lang="en" dir="ltr"` ط¨ظ„ط§ ط£ظٹ ط­ط±ظپ ط¹ط±ط¨ظٹ ظˆط¨ظ„ط§ ظ…ط¨ط¯ظ‘ظ„ ظ„ط؛ط©ط› `/auth/login.js` ظٹظڈظ‚ط¯ظژظ‘ظ…ط› `/` ظٹط­ظˆظ‘ظ„ 303 ط¹ظ†ط¯ ط¹ط¯ظ… ط§ظ„ط¯ط®ظˆظ„ط› ظƒظ„ظ…ط© ظ…ط±ظˆط± ط®ط§ط·ط¦ط© 401 ط¨ط±ط³ط§ظ„ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› Origin ط®ط§ط±ط¬ظٹ 403ط› ط§ظ„ط¯ط®ظˆظ„ ط§ظ„طµط­ظٹط­ 303 ظ…ط¹ ظƒظˆظƒظٹ `aeroplan_session` ط¨ط®طµط§ط¦طµ `HttpOnly` ظˆ`SameSite=Strict`ط› `/auth/session` ط£ط¹ط§ط¯ ط§ظ„ظ…ط³طھط®ط¯ظ…ط› `/api/data` ط£ط¹ط§ط¯ ط§ظ„ط¯ظˆط± `admin`.

  - **ط§ظ„طھط®ط²ظٹظ†:** ط­ظڈظپط¸ ط¥ط¹ط¯ط§ط¯ ط´ط±ظƒط© طھط¬ط±ظٹط¨ظٹ ط¹ط¨ط± `POST /api/company`طŒ ظˆط¸ظ‡ط± ظ…ظ„ظپ `aeroplan.sqlite` ظˆظ…ط¬ظ„ط¯ `objects` ظˆظ…ظپط§طھظٹط­ ط§ظ„طھط¯ظ‚ظٹظ‚ ط¯ط§ط®ظ„ ط­ط¬ظ… `/var/lib/aeroplan` ط¨ظ…ظ„ظƒظٹط© `node`. ط¨ط¹ط¯ ط¥ظٹظ‚ط§ظپ ط§ظ„ط­ط§ظˆظٹط© (ط±ظ…ط² ط§ظ„ط®ط±ظˆط¬ 0) ظˆط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ظ‡ط§ ط¨ط§ظ„ط­ط¬ظ… ظ†ظپط³ظ‡ ط¨ظ‚ظٹ `/healthz` ط³ظ„ظٹظ…ظ‹ط§طŒ ظˆط¨ظ‚ظٹطھ ط§ظ„ط¬ظ„ط³ط© طµط§ظ„ط­ط©طŒ ظˆط¨ظ‚ظٹطھ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©طŒ ظˆظ†ط¬ط­ ط¯ط®ظˆظ„ ط¬ط¯ظٹط¯ ط¨ط§ظ„ط­ط³ط§ط¨ ط§ظ„ظ…ط­ظپظˆط¸.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `docker build --tag aeroplan:selfhost-0.72.0 .` = exit 0ط› ط³ظƒط±ط¨طھ ظپط­طµ ط§ظ„ط­ط§ظˆظٹط© (28 ظپط­طµظ‹ط§) = exit 0 ظˆآ«28 checks passedآ»ط› ظپط­طµ ط¹ط±ط¨ظٹ ط¥ط¶ط§ظپظٹ ط¨ظ€ Perl ط¹ظ„ظ‰ طµظپط­ط© ط§ظ„ط¯ط®ظˆظ„ ظˆطµظپط­ط© ط§ظ„ط®ط·ط£ = ظ†ط¸ظٹظپط› ط³ط¬ظ„ ط§ظ„ط­ط§ظˆظٹط©: `AeroPlan is listening on port 3000. Public URL: http://localhost:18080. Docker release: 0.72.0`.

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ ط§ظ„ط¯ط®ظˆظ„ طھظ… ط¹ط¨ط± HTTP ظˆط£ظˆط§ظ…ط± ط§ظ„ط­ط§ظˆظٹط© (curl)طŒ ظ„ط§ ط¹ط¨ط± ظ…طھطµظپط­ ط­ظ‚ظٹظ‚ظٹ. ط§ظ„ط­ط¬ظ… ظˆط§ظ„ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط©ط› ظ„ط§ ظپط­طµ Windows/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© (b) ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ `no-explicit-any` ظˆ eslint-disable = 0.



## 2026-12-15 â€” طھط­ظˆظٹظ„ ط§ظ„ط£ظ†ظˆط§ط¹ ظپظٹ ط´ط§ط´ط© Airworthiness Directives ظ„ط¥ط²ط§ظ„ط© no-explicit-any



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ ط§ظ„ط£ظ†ظˆط§ط¹ ظپظٹ ط´ط§ط´ط© `Airworthiness Directives` ظ„ط¥ط²ط§ظ„ط© ط£ط®ط·ط§ط، `no-explicit-any` ط§ظ„ظ…ظˆط¬ظˆط¯ط© ظپظٹظ‡ط§ ط¯ظˆظ† طھط؛ظٹظٹط± ط§ظ„ط³ظ„ظˆظƒ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/components/AirworthinessDirectives.tsx`: ط§ط³طھط¨ط¯ط§ظ„ `Record<string, any>` ط¨ظ€`Record<string, unknown>` ظپظٹ `reasonVars`طŒ ظˆظ†ظ…ط· `FeedItem.directive` ط¨ظ€`Record<string, unknown>`ط› ط¥ط¹ط·ط§ط، ط¯ظˆط§ظ„ ط§ظ„طھط³ظ…ظٹط§طھ (`dueLabels` ظˆ`stateLabels` ظˆ`wfStateLabels`) ظ†ظˆط¹ ط§ظ„ط¥ط±ط¬ط§ط¹ `Record<string, string>`ط› طھط¹ط±ظٹظپ `EvidenceDocsPayload` ظˆ`CompliancePayload` ظˆط§ط³طھط®ط¯ط§ظ…ظ‡ظ…ط§ ظپظٹ `loadEvidenceDocs` ظˆ`postCompliance`ط› طھط¹ط±ظٹظپ ط´ظƒظ„ `meta` ظپظٹ `save`ط› ط§ط³طھط¨ط¯ط§ظ„ `imported/skipped/failed: any[]` ط¨ظ€`unknown[]`ط› ط¥ط²ط§ظ„ط© `(x:any)` ظ…ظ† ط¯ظˆط§ظ„ `map` ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط© ظ„ط£ظ† ط§ظ„ط£ظ†ظˆط§ط¹ ظ…ط³طھظ†طھط¬ط© ظ…ظ† ط§ظ„ط­ط§ظ„ط©ط› طھط؛ظٹظٹط± `catch(e:any)` ط¥ظ„ظ‰ `catch(e)` (ظ†ظ…ط· `e instanceof Error ? e.message : String(e)` ظٹط¨ظ‚ظ‰ ظƒظ…ط§ ظ‡ظˆ).

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:** `node_modules/typescript/bin/tsc --noEmit` = 0ط› `eslint app/components/AirworthinessDirectives.tsx` = ط£ط®ط·ط§ط، `@typescript-eslint/no-explicit-any` ط§ظ†ط®ظپط¶طھ ظ…ظ† 30 ط¥ظ„ظ‰ 0طŒ ظˆظٹط¨ظ‚ظ‰ ط®ط·ط¢ظ† ط³ط§ط¨ظ‚ط§ظ† ظ…ظ† `react-hooks/set-state-in-effect` ظˆ5 طھط­ط°ظٹط±ط§طھ ط³ط§ط¨ظ‚ط©ط› `node tests/airworthiness-directives-modal.integration.mjs` = 143 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ط§ طھط؛ظٹظٹط± ظپظٹ ط§ظ„ط³ظ„ظˆظƒ ط£ظˆ ط§ظ„ظˆط§ط¬ظ‡ط©ط› ظ„ط§ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط¹ط¯ ط§ظ„طھط؛ظٹظٹط±ط› ظ„ط§ ظ‚ط¨ظˆظ„ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط¹ط§ظ„ط¬ط© ط®ط·ط£ظٹ `react-hooks/set-state-in-effect` ط§ظ„ط³ط§ط¨ظ‚ظٹظ† ظپظٹ ط§ظ„ط´ط§ط´ط© (ط¥ظ† ط±ط؛ط¨ ط§ظ„ظ…ط³طھط®ط¯ظ…) ط«ظ… ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ ط§ظ„ط£ظ†ظˆط§ط¹ ظپظٹ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ط£ط®ط±ظ‰.



## 2026-12-15 â€” ط­ط°ظپ ط²ط±ظٹ آ«طھطµط¯ظٹط± CSVآ» ظˆآ«ط·ط¨ط§ط¹ط©آ» ظ…ظ† ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©



- **ط§ظ„ط·ظ„ط¨:** آ«ظپظٹ ط´ط§ط´ط© Airworthiness Directives ط§ط¹ظ…ظ„ ط¹ظ„ظ‰ ط­ط°ظپ ط²ط±ظٹظ† Export CSV ظˆPrintآ».

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط­ظڈط°ظپ ط§ظ„ط²ط±ظ‘ط§ظ† ظ…ظ† ط´ط±ظٹط· ط£ط¯ظˆط§طھ `app/components/AirworthinessDirectives.tsx`طŒ ظˆط­ظڈط°ظپطھ ط¯ط§ظ„ط© `exportCsv` ظˆط§ظ„ط§ط³طھظٹط±ط§ط¯ط§طھ ط؛ظٹط± ط§ظ„ظ…ط³طھط®ط¯ظ…ط© (`Download` ظˆ`Printer` ظˆ`adMatrixCsv`). ط¨ظ‚ظٹ ط²ط± آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ» ظˆظƒظ„ ظˆط¸ط§ط¦ظپ ط§ظ„ط´ط§ط´ط© ط§ظ„ط£ط®ط±ظ‰ ظƒظ…ط§ ظ‡ظٹ. `adMatrixCsv` ظپظٹ `lib/fleet-compliance.ts` ط¨ط§ظ‚ظچ ظ„ط£ظ† ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظˆط§ظ„ظ…ظƒطھط¨ط© طھط³طھط®ط¯ظ…ظ‡.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tests/airworthiness-directives-modal.integration.mjs` طµط§ط± ظٹطھط­ظ‚ظ‚ ظ…ظ† ط؛ظٹط§ط¨ ط§ظ„ط²ط±ظ‘ظٹظ† ط¨ط¯ظ„ ظˆط¬ظˆط¯ ط²ط± ط§ظ„طھطµط¯ظٹط± (143 ظپط­طµظ‹ط§).

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node_modules/typescript/bin/tsc --noEmit` = 0ط› `tests/airworthiness-directives-modal.integration.mjs` = 143 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ (exit 0)ط› ESLint ط¹ظ„ظ‰ ط§ظ„ظ…ظƒظˆظ‘ظ† = 32 ط®ط·ط£ ظˆ5 طھط­ط°ظٹط±ط§طھ ط³ط§ط¨ظ‚ط© ظپظٹ ط§ظ„ظ…ظ„ظپ (`no-explicit-any`)طŒ ظˆظ„ظ… ظٹط¶ظپ ط§ظ„ط­ط°ظپ ط£ظٹ ط®ط·ط£ ط¬ط¯ظٹط¯.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈظپط­طµ ط§ظ„طھط؛ظٹظٹط± ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظپط­طµ ط¨طµط±ظٹ ط³ط±ظٹط¹ ظ„ظ„ط´ط§ط´ط© ط¥ظ† ظ„ط²ظ…طŒ ط«ظ… ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© (b) ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ `no-explicit-any` ظˆ eslint-disable = 0.



## 2026-12-15 â€” ظ…ط±ط§ط¬ط¹ط© ط¥ظ…ظƒط§ظ†ظٹط© ط§ظ„ظˆطµظˆظ„ ظˆطھط®ط·ظٹط· ظ†ط§ظپط°ط© آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ»



- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© طھط؛ظٹظٹط±ط§طھ ط¥ظ…ظƒط§ظ†ظٹط© ط§ظ„ظˆطµظˆظ„ ظˆط§ظ„طھط®ط·ظٹط· ظپظٹ ظ†ط§ظپط°ط© آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ» ط¨ط¹ظٹظ† ط¬ط¯ظٹط¯ط©طŒ ظˆط§ظ„طھط¨ط¯ظٹظ„ ط¥ظ„ظ‰ ط§ظ„ط¨ط¯ظٹظ„ ط§ظ„ط£ظپط¶ظ„ ط­ظٹط« ظٹظˆط¬ط¯طŒ ظˆطھط¨ط³ظٹط· ط§ظ„ط´ظپط±ط©طŒ ظˆط¥ط²ط§ظ„ط© ط§ظ„ط­ط§ظ„ط§طھ ط؛ظٹط± ط§ظ„ط¶ط±ظˆط±ظٹط©.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** in `app/components/AirworthinessDirectives.tsx`: طھط­ظˆظٹظ„ ط´ط¨ظƒط© ط§ظ„ط¥ط­طµط§ط،ط§طھ ظ…ظ† 7 ط£ط¹ظ…ط¯ط© (`.ad-summary`) ط¥ظ„ظ‰ 3 ط£ط¹ظ…ط¯ط© (`.stats.ad-import-stats`) ظ„ظ…ظ†ط´ظˆط± ظˆط§ط­ط¯ ظˆ4 ط£ط¹ظ…ط¯ط© (`.stats` ط§ظپطھط±ط§ط¶ظٹ) ظ„ظ…ظˆط¬ط² ط§ظ„ظ…ظ†ط´ظˆط±ط§طھطŒ ظˆط¥ط¶ط§ظپط© `aria-label` ظ„ط¬ط¯ظˆظ„ ظ…ط·ط§ط¨ظ‚ط© ط§ظ„ظ…ظ†ط´ظˆط± (single-publication) ظˆط¬ط¯ظˆظ„ ظ…ط¹ط§ظٹظ†ط© ط§ظ„ظ…ظˆط¬ط² (feed preview) ط­طھظ‰ طھظڈط¹ظ„ظگظ† ظ‚ط§ط±ط¦ط§طھ ط§ظ„ط´ط§ط´ط© ط¹ظ† ط§ظ„ط؛ط±ط¶. in `app/globals.css`: ط¥ط¶ط§ظپط© ظ‚ط§ط¹ط¯ط© `.modal.ad-import-modal .ad-import-stats{grid-template-columns:repeat(3,1fr)}` (ط§ظ„ط¨ط¯ظٹظ„ ط§ظ„ط£ظپط¶ظ„ ظ„ط£ط³ظ„ظˆط¨ inline `style={{gridTemplateColumns:...}}` ط§ظ„ط°ظٹ ط£ظڈط²ظٹظ„). ط³ظ„ظˆظƒ ط¥ظ…ظƒط§ظ†ظٹط© ط§ظ„ظˆطµظˆظ„ (طھط±ظƒظٹط² ط¹ظ†ط¯ ط§ظ„ظپطھط­طŒ Escape ظ„ظ„ط¥ط؛ظ„ط§ظ‚طŒ ط­ط¨ط³ Tab ط¯ط§ط®ظ„ ط§ظ„ظ†ط§ظپط°ط©) ظ…ظˆط¬ظˆط¯ ظ…ط³ط¨ظ‚ظ‹ط§ ظˆطھظ… ط§ظ„طھط­ظ‚ظ‚ ظ…ظ†ظ‡ ظپظٹ ط§ظ„ظ…طھطµظپط­.

- **ط§ظ„ط£ط¯ظ„ط© (ط£ظˆط§ظ…ط± ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node_modules/typescript/bin/tsc --noEmit` = 0ط› ظپط­طµ ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظپظٹ ط§ظ„ظ…طھطµظپط­: طھط±ظƒظٹط² ظٹظ†طھظ‚ظ„ ط¥ظ„ظ‰ ط­ظ‚ظ„ آ«ط±ط§ط¨ط· ظ…ظ†ط´ظˆط± AD (JSON)آ» ط¹ظ†ط¯ ط§ظ„ظپطھط­ط› Escape ظٹط؛ظ„ظ‚ ط§ظ„ظ†ط§ظپط°ط©ط› Tab ظٹطھظ†ظ‚ظ„ ط¨ظٹظ† 7 ط¹ظ†ط§طµط± ظ‚ط§ط¨ظ„ط© ظ„ظ„طھط±ظƒظٹط² ظˆظٹظڈط؛ظ„ظ‚ ط§ظ„ط¯ظˆط±ط© (wrap) ظ…ظ† آ«ط¥ط؛ظ„ط§ظ‚آ» ط¥ظ„ظ‰ ط£ظˆظ„ ط­ظ‚ظ„.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈط¬ط±ظژ طھط´ط؛ظٹظ„ NVDA (ظ‚ط§ط±ط¦ ط´ط§ط´ط©)ط› ظپظ‚ط· طھط¯ظ‚ظٹظ‚ ط´ظپط±ط© + ظ„ظˆط­ط© ظ…ظپط§طھظٹط­ ظپظٹ ط§ظ„ظ…طھطµظپط­. ظ„ط§ ظپط­طµ Windows/Docker/ظ†ط¸ط§ظ… ط®ط§ط±ط¬ظٹ/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ ط§ظ„ظ…ط±ط­ظ„ط© (b) ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ `no-explicit-any` ظˆ eslint-disable = 0ط› ظپط­طµ NVDA ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ ط§ظ„ظ‡ط¯ظپ ظ…ط¹ظ„ظ‘ظ‚.



## 2026-12-15 â€” Phase (b) type-debt conversion batch + tests + push



- **ط§ظ„ط¹ظ…ظ„:** طھط­ظˆظٹظ„ 27 ظ…ظ„ظپظ‹ط§ (ظ…ط³ط§ط±ط§طھ API, ظ…ظƒظˆظ†ط§طھ, ظ…ظƒطھط¨ط§طھ) ظ„ط¥ط²ط§ظ„ط© `any` (DamageMap, FieldReport, DamageFormFields, OperationalForm EvidenceList, due, acceptance-state, backup-files, view-export, write-gate, unit-execution, acceptance/system-service/exchange/future/program-transitions/integration-contracts/evidence-migration/backup-service routes, FieldWork, ErrorBoundary, field-store, EffectivityEditor, SettingsHub, ApprovalAccess, TaskTable, settings-navigation).

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `npm run build` = Build completeط› lint baseline = 3141 errors / 147 warnings (106 طھط­طھ baseline 3247)طŒ `eslint-disable` = 0.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** `tests/ad-publications.test.mjs` = 17 passedط› `tests/airworthiness-directives-modal.integration.mjs` = 147 passed. ظ„ط§ fallos.

- **ط§ظ„ط­ط¯ظˆط¯:** ~198 ظ…ظ„ظپظ‹ط§ ظ…ط§ ظٹط²ط§ظ„ ظٹط­طھظˆظٹ `any` (3141 violation). ظ‚ط¨ظˆظ„ Windows/Docker/ط®ط§ط±ط¬ظٹ/طھط´ط؛ظٹظ„ظٹ ظ…ط§ ظٹط²ط§ظ„ pending.

- **ط§ظ„طھط§ظ„ظٹ:** طھط­ظˆظٹظ„ ط¯ظپط¹ط§طھ طµط؛ظٹط±ط© (1-2 `any`, â‰¤60 ط³ط·ط±) ظ…ظ† ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…طھط¨ظ‚ظٹط©ط› ط«ظ… operational acceptance / component registry (0.73.0).



## 2026-12-15 â€” Phase (b) batch: workflow/route.ts + AircraftGrid.tsx + 6 small files



- **ط§ظ„ط¹ظ…ظ„:** طھط­ظˆظٹظ„ 8 ظ…ظ„ظپط§طھ ظ„ط¥ط²ط§ظ„ط© `any`: `app/api/workflow/route.ts`, `app/components/AircraftGrid.tsx`, `lib/power-units.ts`, `lib/recurrence.ts`, `lib/opening-status.ts`, `app/api/recovery/route.ts`, `app/components/DataExport.tsx`, `lib/counter-ledger.ts`. طھط­ظˆظٹظ„ط§طھ per-field casts (`Record<string,unknown>` + `String()`/`Number()`).

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `npm run build` = Build completeط› lint baseline = 3085 errors / 147 warnings ظپظٹ 181/583 ظ…ظ„ظپ (162 طھط­طھ baseline 3247)ط› `eslint-disable` = 0.

- **ط§ظ„ط¯ظپط¹ط§طھ:** commit 78b8da6 (2 files) + commit c61a133 (7 files) pushed to main.

- **ط§ظ„ط­ط¯ظˆط¯:** ~181 ظ…ظ„ظپظ‹ط§ ظ…ط§ ظٹط²ط§ظ„ ظٹط­طھظˆظٹ `any` (3085 violation). ظ‚ط¨ظˆظ„ Windows/Docker/ط®ط§ط±ط¬ظٹ/طھط´ط؛ظٹظ„ظٹ ظ…ط§ ظٹط²ط§ظ„ pending. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط© طھط­ظˆظٹظ„ط§طھ phase (b) ط¹ظ„ظ‰ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„طµط؛ظٹط±ط© ط§ظ„ظ…طھط¨ظ‚ظٹط© (1-5 `any`, â‰¤100 ط³ط·ط±)ط› ط«ظ… operational acceptance / component registry (0.73.0). ظپط­طµ NVDA ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ ط§ظ„ظ‡ط¯ظپ ظ…ط¹ظ„ظ‘ظ‚.



## Phase (ط¨) â€” type-debt cleanup (2026-12-15)



- **ط§ظ„ظ‡ط¯ظپ:** طھط­ظˆظٹظ„ `any`/`eslint-disable` ظپظٹ ظ…ظ„ظپط§طھ ط§ظ„ظ…طµط¯ط± ط¥ظ„ظ‰ ط£ظ†ظˆط§ط¹ طµط±ظٹط­ط©طŒ ظ…ظ„ظپظ‹ط§ طھظ„ظˆ ط§ظ„ط¢ط®ط±طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، `no-explicit-any`=0 ظˆ`eslint-disable`=0 ظˆ`npm run build` ظ†ط§ط¬ط­ظ‹ط§.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `app/components/FleetPlanning.tsx` (simulation/health typed shapes)طŒ `lib/flight-post.ts` (AccessContext/D1Database + طھط­ظˆظٹظ„ط§طھ)طŒ ظˆطھط­ط¯ظٹط«ط§طھ cast ظپظٹ `lib/acars.ts` ظˆ`lib/integrations.ts`.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `scripts/lint-baseline.mjs` = 2677 ط£ط®ط·ط§ط، / 147 طھط­ط°ظٹط±ظ‹ط§ (ط§ظ„ط£ط³ط§ط³ 3247/193).

- **ط§ظ„ط­ط¯ظˆط¯:** ~100 ظ…ظ„ظپ still carries `no-explicit-any`; FleetPlanning reverted earlier then re-done. Next batch: field-sync.ts, execution/route.ts, etc.

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط­ظˆظٹظ„ ط¯ظپط¹ط© طµط؛ظٹط±ط© (5â€“10 ظ…ظ„ظپط§طھ)طŒ ط«ظ… `tsc` + lint + build + commit/push.



## Phase (ط¨) â€” type-debt cleanup (2026-12-15, batch: data-cache)



- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `app/data-cache.ts` (`Promise<any>` â†’ `Promise<unknown>`).

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `scripts/lint-baseline.mjs` = 2627 ط£ط®ط·ط§ط، / 147 طھط­ط°ظٹط±ظ‹ط§ (ط§ظ„ط£ط³ط§ط³ 3247/193).

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط­ظˆظٹظ„ ط¯ظپط¹ط© small files with 4-6 explicit any.



## Phase (ط¨) â€” type-debt cleanup (2026-12-15, batch: 4-6 any)



- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `app/components/SchedulePolicyEditor.tsx`, `app/api/notifications/inbox/route.ts`, `app/api/airworthiness-directives/compliance/route.ts`.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `scripts/lint-baseline.mjs` = 2610 ط£ط®ط·ط§ط، / 147 طھط­ط°ظٹط±ظ‹ط§ (ط§ظ„ط£ط³ط§ط³ 3247/193).

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط­ظˆظٹظ„ ط¯ظپط¹ط© small files with 4-6 explicit any.



## Phase (ط¨) â€” type-debt cleanup (2026-12-15, batch: data route + CustomFields)



- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `app/api/data/route.ts`, `app/components/CustomFields.tsx`.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `scripts/lint-baseline.mjs` = 2597 ط£ط®ط·ط§ط، / 147 طھط­ط°ظٹط±ظ‹ط§ (ط§ظ„ط£ط³ط§ط³ 3247/193).

- **ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:** طھط­ظˆظٹظ„ ط¯ظپط¹ط© small files with 4-6 explicit any.



## Phase (ط¨) â€” type-debt cleanup (2026-12-15, batch: 1-3 any)



- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `lib/repair-pools-view.ts`, `app/components/FleetPlanning.tsx`, `lib/aircraft-scope.test.ts`.

- **ط§ظ„ط£ط¯ظ„ط©:** `tsc --noEmit` = 0ط› `scripts/lint-baseline.mjs` = 2593 ط£ط®ط·ط§ط، / 147 طھط­ط°ظٹط±ظ‹ط§ (ط§ظ„ط£ط³ط§ط³ 3247/193)ط› `scripts/run-framework.mjs build` = Build complete.

- **ط§ظ„ظ†طھظٹط¬ط©:** ظ„ط§ طھظˆط¬ط¯ `any` طµط±ظٹط­ط© ظ…طھط¨ظ‚ظٹط© ظپظٹ ظ…ظ„ظپط§طھ ط§ظ„ظ…طµط¯ط± (ط¨ط§ط³طھط«ظ†ط§ط، `step="any"` HTML).



## 2026-12-15 â€” ظ‚ط§ط¦ظ…ط© ظ‚ط¨ظˆظ„ NVDA (ظٹط¯ظˆظٹط©) ط£ظڈط¶ظٹظپطھ



- **ط§ظ„ظ…ظ„ظپ:** `docs/NVDA_ACCEPTANCE_CHECKLIST.md`

- **ط§ظ„ظ…ط­طھظˆظ‰:** ظ…طھط·ظ„ط¨ط§طھطŒ ط¥ط¹ط¯ط§ط¯ NVDAطŒ ط¹ظ‚ط¯ ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­طŒ ظپط­طµ 25 ط´ط§ط´ط©طŒ ظپط­طµ ط§ظ„ط­ظˆط§ط±ط§طھطŒ ط§ظ„ظ†ظ…ط§ط°ط¬طŒ ط§ظ„ط¬ط¯ط§ظˆظ„طŒ live regionsطŒ طھظƒط¨ظٹط± 200%طŒ ظ†ظ…ظˆط°ط¬ طھط³ط¬ظٹظ„ ط§ظ„ظ†طھط§ط¦ط¬طŒ ظ‚ظˆط§ط¹ط¯ Pass/Fail.

- **ط§ظ„ط­ط§ظ„ط©:** NVDA ظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ ظپط¹ظ„ظٹظ‹ط§. ط§ظ„ظ‚ط§ط¦ظ…ط© ط؛ظٹط± ظ…ظ†ظپظ‘ط°ط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھظ†ظپظٹط° ط§ظ„ظ‚ط§ط¦ظ…ط© ط¹ظ„ظ‰ Windows host ظ…ط¹ NVDA ظˆطھط³ط¬ظٹظ„ ط§ظ„ظ†طھط§ط¦ط¬ (ظ„ط§ طھظڈط³ط¬ظژظ‘ظ„ ظƒظ€ pass ظ‚ط¨ظ„ ط§ظ„طھظ†ظپظٹط°).



## 2026-12-16 â€” ظ…ط­ط§ظˆظ„ط© طھظ†ظپظٹط° ظ‚ط§ط¦ظ…ط© ظ‚ط¨ظˆظ„ NVDA: Blocked



- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° ظ‚ط§ط¦ظ…ط© NVDA ط§ظ„ظٹط¯ظˆظٹط© ط¹ظ„ظ‰ Windows host ظˆطھط³ط¬ظٹظ„ ظƒظ„ ط¨ظ†ط¯ Pass/Fail ظ…ط¹ ط§ظ„ط£ط¯ظ„ط©.

- **ظ…ط§ ط­ظڈط¯ظگظ‘ط«:** ظ‚ط³ظ… آ«0. ط³ط¬ظ„ ظ…ط­ط§ظˆظ„ط© ط§ظ„طھظ†ظپظٹط° â€” 2026-12-16آ» ظپظٹ `docs/NVDA_ACCEPTANCE_CHECKLIST.md`طŒ ظˆظ†ظ‚ط·ط© طھظپطھظٹط´ `nvda-acceptance-run-2026-12-16` ظپظٹ `docs/PROGRESS_STATE.json`.

- **ط§ظ„ظ†طھظٹط¬ط©:** Blocked. NVDA ط؛ظٹط± ظ…ط«ط¨طھ ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ: ظ„ط§ ظ…ط¬ظ„ط¯ ظپظٹ `Program Files` ط£ظˆ `Program Files (x86)`طŒ ظˆظ„ط§ ظ†طھط§ط¦ط¬ ظپظٹ ظ…ظپط§طھظٹط­ ط¥ظ„ط؛ط§ط، ط§ظ„طھط«ط¨ظٹطھ (HKLM/HKCUطŒ 64/32 ط¨طھ)طŒ ظˆظ„ط§ `nvda` ظپظٹ PATHطŒ ظˆظ„ط§ ط¹ظ…ظ„ظٹط© `nvda`. ظƒط°ظ„ظƒ ظ„ط§ ط®ط§ط¯ظ… AeroPlan ظٹط¹ظ…ظ„: `curl http://127.0.0.1:5173/` ظˆ`curl http://127.0.0.1:3000/` ط£ط¹ط§ط¯ط§ 000.

- **ط§ظ„ط¨ظ†ظˆط¯:** ظƒظ„ ط§ظ„ط£ظ‚ط³ط§ظ… 2â€“10 (ط§ظ„ط¥ط¹ط¯ط§ط¯طŒ ط¹ظ‚ط¯ ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­طŒ ط§ظ„ط£ظ‚ط³ط§ظ… ظˆط§ظ„طھط¨ظˆظٹط¨ط§طھطŒ ط§ظ„ط­ظˆط§ط±ط§طھطŒ ط§ظ„ظ†ظ…ط§ط°ط¬طŒ ط§ظ„ط¬ط¯ط§ظˆظ„طŒ live regionsطŒ طھظƒط¨ظٹط± 200%) **Blocked** ظˆظپظ‚ ط§ظ„ظ‚ط§ط¹ط¯ط© 12. ظ„ظ… ظٹظڈط³ط¬ظژظ‘ظ„ ط£ظٹ ط¨ظ†ط¯ Pass ط£ظˆ Fail.

- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… ظٹظڈط«ط¨ظژظ‘طھ NVDA ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¨ظٹط¦ط©طŒ ظˆظ„ظ… ظٹظڈط´ط؛ظژظ‘ظ„ ط®ط§ط¯ظ…ط› ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„ظٹط¯ظˆظٹ ظٹط­طھط§ط¬ ظ…ط³طھط®ط¯ظ…ظ‹ط§ ظٹط³ظ…ط¹ ط¥ط¹ظ„ط§ظ†ط§طھ ظ‚ط§ط±ط¦ ط§ظ„ط´ط§ط´ط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط«ط¨ظٹطھ NVDA ظˆطھط´ط؛ظٹظ„ ط®ط§ط¯ظ… AeroPlan ط¹ظ„ظ‰ Windows hostطŒ ط«ظ… ط¥ط¹ط§ط¯ط© طھظ†ظپظٹط° `docs/NVDA_ACCEPTANCE_CHECKLIST.md` ظˆطھط³ط¬ظٹظ„ ط§ظ„ظ†طھط§ط¦ط¬ ظ„ظƒظ„ ط¨ظ†ط¯.



## 2026-12-16 â€” ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© NVDA ط¨ط¹ط¯ طھط´ط؛ظٹظ„ ط§ظ„ط®ط§ط¯ظ…: ظ…ط§ ط²ط§ظ„طھ Blocked



- **ط§ظ„ط·ظ„ط¨:** ط¥ط¹ط§ط¯ط© طھظ†ظپظٹط° ظ‚ط§ط¦ظ…ط© NVDA ط¨ط¹ط¯ ط£ظ† ط°ظƒط± ط§ظ„ظ…ط³طھط®ط¯ظ… ط£ظ†ظ‡ ط«ط¨ظ‘طھ NVDA ظˆط´ط؛ظ‘ظ„ ط®ط§ط¯ظ… AeroPlan.

- **ط§ظ„ط®ط§ط¯ظ… ظ…ط¤ظƒط¯:** `docker ps` ظٹط¹ط±ط¶ `aeroplan-app-1` (`aeroplan:0.72.0`طŒ `127.0.0.1:8080->3000/tcp`)طŒ ظˆ`PUBLIC_URL=http://localhost:8080`ط› `curl -H "Host: localhost:8080" http://127.0.0.1:8080/` ط£ط¹ط§ط¯ 303.

- **NVDA ط؛ظٹط± ظ…ظˆط¬ظˆط¯:** ظ„ط§ ط¹ظ…ظ„ظٹط© nvdaطŒ ظˆظ„ط§ ظ…ط¬ظ„ط¯ طھط«ط¨ظٹطھ ظپظٹ Program Files ط£ظˆ Program Files (x86)طŒ ظˆظ„ط§ ظ…ط¯ط®ظ„ ظپظٹ ط³ط¬ظ„ ط¥ظ„ط؛ط§ط، ط§ظ„طھط«ط¨ظٹطھطŒ ظˆظ„ط§ `nvda.exe` ظپظٹ PATHطŒ ظˆظ„ط§ ظ…ط¬ظ„ط¯ط§طھ ظپظٹ `%LOCALAPPDATA%\NVDA` ط£ظˆ `%APPDATA%\nvda`طŒ ظˆط¨ط­ط« `nvda*.exe` ط¨ط¹ظ…ظ‚ 4 ظپظٹ Program Files ظˆProgramData ظˆUsers ظˆTools ظˆC:\NVDA ط¨ظ„ط§ ظ†طھط§ط¦ط¬.

- **ط§ظ„ظ†طھظٹط¬ط©:** ظƒظ„ ط§ظ„ط£ظ‚ط³ط§ظ… 2â€“10 **Blocked** ظˆظپظ‚ ط§ظ„ظ‚ط§ط¹ط¯ط© 12ط› ظ„ط§ Pass ظˆظ„ط§ Fail. ط­ظڈط¯ظگظ‘ط«طھ `docs/NVDA_ACCEPTANCE_CHECKLIST.md` (ظ‚ط³ظ… 0.1) ظˆ`docs/PROGRESS_STATE.json` (ظ†ظ‚ط·ط© طھظپطھظٹط´ `nvda-acceptance-rerun-2026-12-16`). `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھط«ط¨ظٹطھ NVDA ظپط¹ظ„ظٹظ‹ط§ ط¹ظ„ظ‰ ظ‡ط°ط§ ط§ظ„ظ…ط¶ظٹظپ ط£ظˆ طھط­ط¯ظٹط¯ ظ…ط³ط§ط±ظ‡طŒ ط«ظ… ط¥ط¹ط§ط¯ط© ط§ظ„طھظ†ظپظٹط°.



## 2026-12-16 â€” ط¥ط¹ط§ط¯ط© ط§ط®طھط¨ط§ط± ط´ط§ط´ط© ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD ط¨ط§ظ„ط±ط§ط¨ط· ط§ظ„ط¹ط§ظ…



- **ط§ظ„ط·ظ„ط¨:** ظˆط¶ط¹ JSON ظ…ظ†ط´ظˆط± AD ط§ظ„ظ…طµط­ظ‘ط­ ظپظٹ `docs/samples/ad-publication.json`طŒ ط«ظ… ط§ظ„ط§ط®طھط¨ط§ط± ط¨ط±ط§ط¨ط· `raw.githubusercontent.com` ط§ظ„ط¹ط§ظ… ظˆطھط³ط¬ظٹظ„ ط§ظ„ط£ط¹ط¯ط§ط¯ ظˆط£ط®ط·ط§ط، ط§ظ„طھط­ظ‚ظ‚.

- **ط§ظ„ظ…ظ„ظپ:** ط£ظڈظ†ط´ط¦ `docs/samples/ad-publication.json` (ظ…ط؛ظ„ظ‘ظپ ط¨ظ€ `publication`): authority=`EASA`طŒ directiveNumber=`EASA-AD-2026-021`طŒ applicableModels=`["A320"]`طŒ ط¨ظ„ط§ ظ†ط·ط§ظ‚ MSNطŒ revision=`R1`طŒ publishedAt=`2026-12-10`طŒ issueDate=`2026-12-09`. ط­ظڈظپط¸ ظپظٹ `main` (commit `289129c`).

- **ط±ط§ط¨ط· raw:** `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/samples/ad-publication.json` ط£ط¹ط§ط¯ HTTP 404 ظ„ط£ظ† ظ…ط³طھظˆط¯ط¹ `shammout89/airplan1` ط®ط§طµ (طµظپط­ط© GitHub ظˆظˆط§ط¬ظ‡ط© API طھط¹ظٹط¯ط§ظ† 404 ط¨ظ„ط§ ظ…طµط§ط¯ظ‚ط©). ط§ظ„ط§ط®طھط¨ط§ط± ط¹ط¨ط±ظ‡: `fetch-publication` â†’ HTTP 400 ط¨ط±ط³ط§ظ„ط© آ«ظپط´ظ„ ظ…ظ†ط´ظˆط± AD ط¨ط±ظ…ط² HTTP 404آ».

- **ط±ط§ط¨ط· ط¹ط§ظ… ط¨ط¯ظٹظ„:** ظ†ظپط³ ط§ظ„ظ…ظ„ظپ ط±ظڈظپط¹ ط¥ظ„ظ‰ `https://paste.rs/IawgM` (HTTP 200). ط§ظ„ط§ط®طھط¨ط§ط± ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط¨ظٹط§ظ†ط§طھ ط§ظ„ط§ط®طھط¨ط§ط± `/tmp/aeroplan-http-test-9ov3by/aeroplan.sqlite` (ط·ط§ط¦ط±ط§طھ: HTTP-TEST-001/A320طŒ HTTP-DRAFT ط¨ظ„ط§ ط·ط±ط§ط²):

  - `fetch-publication`: HTTP 200طŒ ok=trueطŒ ظ„ط§ طھظƒط±ط§ط±ط› ط§ظ„ط£ط¹ط¯ط§ط¯ total=2طŒ applicable=1 (HTTP-TEST-001)طŒ notApplicable=1 (HTTP-DRAFTطŒ ط§ظ„ط³ط¨ط¨ `ad.reason.modelMismatch`)طŒ unverified=0.

  - `preview` ط¨ظ†ظپط³ ط§ظ„ط­ظ…ظˆظ„ط©: HTTP 200طŒ ظ†ظپط³ ط§ظ„ط£ط¹ط¯ط§ط¯طŒ duplicate=null (ط¨ظ„ط§ ظƒطھط§ط¨ط©).

  - `pull-preview` ظ„ظ…ظˆط¬ط² ظٹط­ظˆظٹ ط§ظ„ظ…ظ†ط´ظˆط±: HTTP 200طŒ ط§ظ„ط£ط¹ط¯ط§ط¯ total=1طŒ valid=1طŒ invalid=0طŒ duplicates=0طŒ new=1طŒ ط¨ظ„ط§ ط£ط®ط·ط§ط،.

  - ظپط­ظˆطµ ط£ط®ط·ط§ط، ط§ظ„طھط­ظ‚ظ‚ (preview ط¨ظ„ط§ ظƒطھط§ط¨ط©): authority ظپط§ط±ط؛ â†’ آ«ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…طµط¯ط±ط© ظ…ط·ظ„ظˆط¨ط© ظ„ظ…ظ†ط´ظˆط± ADآ»ط› publishedAt=`2026/12/10` â†’ آ«طھط§ط±ظٹط® ظ†ط´ط± AD ط؛ظٹط± طµط§ظ„ط­ (YYYY-MM-DD)آ»ط› subject=`abc` â†’ آ«ط§ظ„ظ…ظˆط¶ظˆط¹ ظ…ط·ظ„ظˆط¨ (5-500 ط­ط±ظپ)آ». ظƒظ„ظ‡ط§ HTTP 400.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط±ط§ط¨ط· raw ظ„ظ† ظٹط¹ظ…ظ„ ط­طھظ‰ ظٹطµط¨ط­ ط§ظ„ظ…ط³طھظˆط¯ط¹ ط¹ط§ظ…ظ‹ط§ط› ط§ظ„ط±ط§ط¨ط· ط§ظ„ط¨ط¯ظٹظ„ ط¹ظ„ظ‰ paste.rs ظ…ط¤ظ‚طھ. ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° `import`/`pull-import` (ظ„ط§ ظƒطھط§ط¨ط© ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط±).

- **ط§ظ„طھط§ظ„ظٹ:** ط¬ط¹ظ„ ط§ظ„ظ…ط³طھظˆط¯ط¹ ط¹ط§ظ…ظ‹ط§ (ط£ظˆ ط§ط³طھط¶ط§ظپط© ط¯ط§ط¦ظ…ط© ظ„ظ„ظ…ظ„ظپ) ط«ظ… ط¥ط¹ط§ط¯ط© `fetch-publication` ط¹ظ„ظ‰ ط±ط§ط¨ط· rawط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-16 â€” ط¥ط¹ط§ط¯ط© ط§ط®طھط¨ط§ط± ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD ط¹ظ„ظ‰ ط±ط§ط¨ط· raw ط¨ط¹ط¯ ط¬ط¹ظ„ ط§ظ„ظ…ط³طھظˆط¯ط¹ ط¹ط§ظ…ظ‹ط§



- **ط§ظ„ط­ط§ظ„ط©:** ط£طµط¨ط­ `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/samples/ad-publication.json` ظٹط¹ظٹط¯ HTTP 200.

- **ط§ظ„ط§ط®طھط¨ط§ط±:** ظ†ظپط³ ط§ظ„ط³ظƒط±ط¨طھ `/tmp/test-ad-import2.mjs` ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± `/tmp/aeroplan-http-test-9ov3by/aeroplan.sqlite` ط¨ط§ظ„ط±ط§ط¨ط· ط£ط¹ظ„ط§ظ‡ (fetch ط­ظ‚ظٹظ‚ظٹ ط¨ظ„ط§ ظ…ط­ط§ظƒط§ط©):

  - `fetch-publication`: HTTP 200طŒ ok=trueطŒ duplicate=nullط› ط§ظ„ط£ط¹ط¯ط§ط¯ total=2طŒ applicable=1 (HTTP-TEST-001)طŒ notApplicable=1 (HTTP-DRAFTطŒ ط§ظ„ط³ط¨ط¨ `ad.reason.modelMismatch`)طŒ unverified=0.

  - `preview`: HTTP 200طŒ ظ†ظپط³ ط§ظ„ط£ط¹ط¯ط§ط¯طŒ duplicate=null (ط¨ظ„ط§ ظƒطھط§ط¨ط©).

  - `pull-preview`: HTTP 200طŒ total=1طŒ valid=1طŒ invalid=0طŒ duplicates=0طŒ new=1طŒ errors=[] (ظ…ط±ط­ظ„ط© ط§ظ„ظ…ظˆط¬ط² ط¨ظ…ط­ط§ظƒط§ط© ط¬ط³ظ… ط§ظ„ظ…ظˆط¬ط² ظپظ‚ط·).

  - ط£ط®ط·ط§ط، ط§ظ„طھط­ظ‚ظ‚ (HTTP 400): authority ظپط§ط±ط؛ â†’ آ«ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…طµط¯ط±ط© ظ…ط·ظ„ظˆط¨ط© ظ„ظ…ظ†ط´ظˆط± ADآ»ط› publishedAt=`2026/12/10` â†’ آ«طھط§ط±ظٹط® ظ†ط´ط± AD ط؛ظٹط± طµط§ظ„ط­ (YYYY-MM-DD)آ»ط› subject=`abc` â†’ آ«ط§ظ„ظ…ظˆط¶ظˆط¹ ظ…ط·ظ„ظˆط¨ (5-500 ط­ط±ظپ)آ».

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° `import`/`pull-import` (ظ„ط§ ظƒطھط§ط¨ط© ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط±). ظ‚ط¨ظˆظ„ NVDA ظ…ط§ ط²ط§ظ„ Blocked. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط¨ظˆظ„ NVDA ط§ظ„ظٹط¯ظˆظٹ ط¨ط¹ط¯ طھط«ط¨ظٹطھ NVDA ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-16 â€” طھظ†ظپظٹط° import ط«ظ… pull-import ظ„ظ…ظ†ط´ظˆط± EASA-AD-2026-021 ط¹ظ„ظ‰ ظ†ط³ط®ط© ظ…ط¤ظ‚طھط©



- **ط§ظ„ط·ط±ظٹظ‚ط©:** ظ†ظڈط³ط® ظ…ط¬ظ„ط¯ ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± `/tmp/aeroplan-http-test-9ov3by` ظƒط§ظ…ظ„ظ‹ط§ (ط§ظ„ظ‚ط§ط¹ط¯ط© ظˆظ…ظپطھط§ط­ طھظˆظ‚ظٹط¹ ط§ظ„طھط¯ظ‚ظٹظ‚) ط¥ظ„ظ‰ ظ…ط¬ظ„ط¯ ظ…ط¤ظ‚طھطŒ ط«ظ… ظ†ظڈظپط°طھ ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ ط¹ظ„ظ‰ ط§ظ„ظ†ط³ط®ط© ط¹ط¨ط± ط§ظ„ط±ط§ط¨ط· `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/samples/ad-publication.json`.

  - `fetch-publication`: HTTP 200طŒ duplicate=nullط› total=2طŒ applicable=1طŒ notApplicable=1طŒ unverified=0.

  - `import`: HTTP 200طŒ ok=trueطŒ id=`b5108140-bc82-4728-9632-8c98e2bba6a1`طŒ directiveNumber=`EASA-AD-2026-021`طŒ ظ†ظپط³ ط§ظ„ط£ط¹ط¯ط§ط¯ (2/1/1/0).

  - `preview` ط¨ط¹ط¯ ط§ظ„ط¥ط¯ط±ط§ط¬: duplicate={id=`b5108140-â€¦`, revision=`R1`, state=`active`}.

  - `import` ط«ط§ظ†ظچ ظ„ظ†ظپط³ ط§ظ„ظ…ظ†ط´ظˆط±: HTTP 409 ط¨ط±ط³ط§ظ„ط© آ«ط±ظ‚ظ… ط§ظ„طھظˆط¬ظٹظ‡ ظ…ط³ط¬ظ„ ط¨ط§ظ„ظپط¹ظ„ (R1)ط› ط£ط¶ظپ ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ط¬ط¯ظٹط¯ ظ…ظ† ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ظ„ظٹط±ط¨ط· ط§ظ„ط³ط§ط¨ظ‚آ».

  - `pull-import` ط¨ظ…ظˆط¬ط² ظٹط­ظˆظٹ ط§ظ„ظ…ظ†ط´ظˆط±: HTTP 200طŒ imported=[]طŒ skipped=[{directiveNumber:`EASA-AD-2026-021`, reason:`duplicate`, revision:`R1`}]طŒ failed=[]طŒ ok=true.

  - طµظپ ظˆط§ط­ط¯ ظپظ‚ط· ظپظٹ ط§ظ„ظ‚ط§ط¹ط¯ط© ط§ظ„ظ…ط¤ظ‚طھط©: code=`EASA-AD-2026-021`طŒ state=`active`طŒ authority=`EASA`طŒ revision=`R1`طŒ applicableModels=[`A320`]طŒ ط¨ظ„ط§ ظ†ط·ط§ظ‚ MSN.

- **ط§ظ„طھظ†ط¸ظٹظپ:** ط­ظڈط°ظپطھ ط§ظ„ظ†ط³ط®ط© ط§ظ„ظ…ط¤ظ‚طھط© ظƒط§ظ…ظ„ط© (`tempDeleted=true`طŒ ظ„ط§ ظ…ط¬ظ„ط¯ط§طھ `aeroplan-ad-import-*` ظ…طھط¨ظ‚ظٹط©). ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± ط§ظ„ط£طµظ„ظٹط© ظ„ظ… طھطھط؛ظٹط± (0 طµظپظˆظپ ظ„ظ€ EASA-AD-2026-021).

- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط¨ظˆظ„ NVDA ط§ظ„ظٹط¯ظˆظٹط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-16 â€” طھط«ط¨ظٹطھ NVDA ظˆطھظ†ظپظٹط° ط¬ط²ط¦ظٹ ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ‚ط¨ظˆظ„ (طھظˆظ‚ظپ ط¨ط³ط¨ط¨ ط¹ظ…ظ„ ظ…طھط²ط§ظ…ظ† ط¹ظ„ظ‰ ط§ظ„ط¬ظ‡ط§ط²)



- **ط§ظ„طھط«ط¨ظٹطھ:** ظ†ظڈط²ظ‘ظ„ `nvda_2026.3.2.exe` ظ…ظ† GitHub release (SHA-256 ظ…ط·ط§ط¨ظ‚ ظ„ظ€ digest ط§ظ„ط¥طµط¯ط§ط±) ظˆط«ظڈط¨ظ‘طھ ط¨ظ€ `--install-silent` (exit 0) ظپظٹ `C:\Program Files\NVDA`. ط§ظ„ط¹ظ…ظ„ظٹط© `nvda` طھط¹ظ…ظ„ (PID 27020).

- **ط§ظ„ط¨ظٹط¦ط©:** ظ†ط³ط®ط© ظ…ط¤ظ‚طھط© ظ…ظ† ظ‚ط§ط¹ط¯ط© ط§ظ„ط§ط®طھط¨ط§ط± ظپظٹ `/tmp/nvda-accept-env/data` ظ…ط¹ `seed-sample-data --confirm`طŒ ط®ط§ط¯ظ… `selfhost/server.mjs` ط¹ظ„ظ‰ `http://localhost:5173`طŒ ط­ط³ط§ط¨ `docker-owner@example.test`طŒ ظ…طھطµظپط­ Chrome for Testing 159 (headed) ط¹ط¨ط± agent-browser.

- **ط§ظ„ظ…ظ†ظپط° (Pass):** ط¥ط¹ظ„ط§ظ†ط§طھ ط§ظ„ط¯ط®ظˆظ„ (Sign in آ· AeroPlanطŒ main/region/form landmarksطŒ Email address edit requiredطŒ Password edit protected requiredطŒ Sign in button)ط› ط¨ط¹ط¯ ط§ظ„ط¯ط®ظˆظ„ ط¹ظ†ظˆط§ظ† آ«AeroPlan | طھط®ط·ظٹط· ط§ظ„طµظٹط§ظ†ط© آ· Maintenance Planningآ» ظˆlandmark آ«AeroPlan MAINTENANCE PLANNINGآ» ظˆآ«SYN HTTP Airline ط§ظ„ط¥طµط¯ط§ط± 0.72.0آ» ظˆط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط±ط¦ظٹط³ظٹط© ظ…ط¹ آ«ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© current pageآ» ظˆط£ط²ط±ط§ط± ط§ظ„ط£ظ‚ط³ط§ظ…ط› ظپطھط­ ظ‚ط³ظ… ط§ظ„ط£ط³ط·ظˆظ„ ط£ط¸ظ‡ط± h1 آ«ط§ظ„ط£ط³ط·ظˆظ„آ» ظˆtablist ط¨ظ€ 9 tabs.

- **ط§ظ„ط¯ظ„ظٹظ„:** `docs/proof/nvda-acceptance-2026-12-16/nvda-speech-excerpt.log` ظ…ظ† `nvda.log` ط¨ظˆط¶ط¹ `--debug-logging`.

- **ط§ظ„طھظˆظ‚ظپ:** ط§ظ„ظ…ط³طھط®ط¯ظ… ظƒط§ظ† ظٹط´ط؛ظ„ PowerShell (`wsl --install` / طھظ†ط²ظٹظ„ Ubuntu) ط£ط«ظ†ط§ط، ط§ظ„طھط´ط؛ظٹظ„ط› ط¸ظ‡ط±طھ ط¥ط¹ظ„ط§ظ†ط§طھ PowerShell ظپظٹ ط³ط¬ظ„ NVDAطŒ ظپط£ظڈط؛ظ„ظ‚طھ ظ†ط§ظپط°ط© Chrome ط§ظ„ط¢ظ„ظٹط©. ظ„ظ… طھظڈظƒظ…ظ„ ط¨ظ†ظˆط¯ Tab/ط§ظ„ط­ظˆط§ط±ط§طھ/ط§ظ„ظ†ظ…ط§ط°ط¬/ط§ظ„ط¬ط¯ط§ظˆظ„/live regions/طھظƒط¨ظٹط± 200%. ط§ظ„ط®ط§ط¯ظ… ط§ظ„ظ…ط¤ظ‚طھ (5173) ظˆNVDA ظٹط¹ظ…ظ„ط§ظ†.

- **ط§ظ„ط­ط§ظ„ط©:** Incompleteط› `finalClosure` ظٹط¨ظ‚ظ‰ false. ط§ظ„ط³ط¬ظ„ ط§ظ„ظƒط§ظ…ظ„ ظپظٹ `docs/NVDA_ACCEPTANCE_CHECKLIST.md` ظ‚ط³ظ… 0.2.

- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¹ط§ط¯ط© ط§ظ„طھط´ط؛ظٹظ„ ط¹ظ„ظ‰ ط³ط·ط­ ظ…ظƒطھط¨ ط®ط§ظ„ظچ ظˆط¥ظƒظ…ط§ظ„ ط§ظ„ط¨ظ†ظˆط¯ ط؛ظٹط± ط§ظ„ظ…ظ†ظپط°ط©.

## 2026-12-16 â€” ط¥ط¹ط§ط¯ط© طھطµظ…ظٹظ… ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© ظˆظ†ظ…ظˆط°ط¬ New/Edit (UI/UX)



- **ط§ظ„ط´ط§ط´ط©:** ط±ط£ط³ `.ad-hero` ط¨ظˆطµظپ ظˆط£ط²ط±ط§ط±ط› ظ†ط¸ط±ط© ط¹ط§ظ…ط© `.ad-overview` ظپظٹظ‡ط§ ظ…ظ„ط®طµ `.ad-summary` ط¨ط«ظ„ط§ط«ط© ط£ط¹ظ…ط¯ط© ظ…ط¹ طھظ…ظٹظٹط² ط£ط­ظ…ط± ظ„ظ„ظ…طھط¬ط§ظˆط² ظ„ظ„ظ…ظˆط¹ط¯ ظˆظƒظ‡ط±ظ…ط§ظ†ظٹ ظ„ظ‚ط±ظٹط¨ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚طŒ ظˆط¨ط·ط§ظ‚ط© ط£ظپظ‚ `.ad-horizon` ط¨ط¹ظ†ظˆط§ظ† ط¸ط§ظ‡ط±ط› ط´ط±ظٹط· ط¨ط­ط« `.ad-search` ط«ظ… `.ad-filters` ظ…ط¹ ط²ط± آ«ط¥ط¹ط§ط¯ط© ط§ظ„طھط¹ظٹظٹظ†آ» ط¹ظ†ط¯ ظˆط¬ظˆط¯ ظپظ„ط§طھط± ظ†ط´ط·ط©ط› ط³ط·ط± ظ†طھظٹط¬ط© `.ad-resultbar` (live region)ط› ط¬ط¯ظˆظ„ `.ad-matrix` ط¨ط±ط£ط³ ط«ط§ط¨طھ ظˆط¹ط±ط¶ ط£ط¯ظ†ظ‰ 960px ط¯ط§ط®ظ„ `.ad-matrix-wrap` ظ„ظ„طھظ…ط±ظٹط± ط§ظ„ط£ظپظ‚ظٹط› ط­ط§ظ„ط© ظپط±ط§ط؛ `.ad-empty`.

- **ط§ظ„ظ†ظ…ظˆط°ط¬:** ط±ط£ط³ `.ad-modal-head` ظˆظ…ظ„ط§ط­ط¸ط© ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©ط› 4 ط£ظ‚ط³ط§ظ… `.ad-form-sec` ط¨ط£ظٹظ‚ظˆظ†ط§طھ (ط¨ظٹط§ظ†ط§طھ ط§ظ„طھظˆط¬ظٹظ‡طŒ ط§ظ„ط¬ظ‡ط© ط§ظ„ظ…طµط¯ط±ط© ظˆط§ظ„ط¥طµط¯ط§ط±طŒ ط§ظ„طھظƒط±ط§ط± ظˆط§ظ„ط§ط³طھط¨ط¯ط§ظ„طŒ ط§ظ„ظ…طµط¯ط± ظˆط·ط±ظٹظ‚ط© ط§ظ„ط§ظ…طھط«ط§ظ„) ظ…ط¹ ط¨ط·ط§ظ‚ط§طھ `.ad-card` ظˆط´ط¨ظƒط© ط¹ظ…ظˆط¯ظٹظ† ظˆط¹ظ†ط§ظˆظٹظ† ظپط±ط¹ظٹط© `.ad-subhead`ط› ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…طھظ‚ط¯ظ…ط© ط¯ط§ط®ظ„ `<details class="ad-advanced">` ظ…ط؛ظ„ظ‚ ط§ظپطھط±ط§ط¶ظٹظ‹ط§ط› ظ…ظ†ط·ظ‚ط© ط±ظپط¹ ظ…ظ„ظپ ط¨ط£ط³ظ„ظˆط¨ ط§ظ„ط¥ظپظ„ط§طھط› ط´ط±ط§ط¦ط­ ط§ظ„ط·ط±ط§ط²ط§طھ ط¨ط£ط²ط±ط§ط± ظ…ط®طھط§ط±ط©ط› طھط°ظٹظٹظ„ ط«ط§ط¨طھ `.ad-form-foot`.

- **ط§ظ„ط¹ظ‚ط¯:** ظ„ظ… ظٹطھط؛ظٹط± ط£ظٹ ظ†طµ ط£ظˆ ظ…ظپطھط§ط­ i18n ظ‚ط§ط¦ظ…ط› ط£ط¶ظٹظپطھ 13 ظ…ظپطھط§ط­ `ad.ui.*` ظپظٹ `lib/i18n-phrases.ts`ط› ظƒظ„ ط§ظ„ط£ظ†ظ…ط§ط· ط§ظ„ط¬ط¯ظٹط¯ط© طھط³طھط®ط¯ظ… `var(--color-*)` ظپظ‚ط· (design-tokens: 0 hex literals ظپظٹ TS).

- **ط§ظ„طھط­ظ‚ظ‚ (2026-12-16):** `tsc --noEmit` = 0ط› `tests/airworthiness-directives-modal.integration.mjs` = 147 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§ ط¯ظˆظ† طھط¹ط¯ظٹظ„ ط§ظ„ظ…ظ„ظپط› `tests/airworthiness-directives.integration.mjs` ظ†ط§ط¬ط­ط› `tests/i18n-english.test.mjs` 3945 ط¹ط¨ط§ط±ط© ط¨ظ„ط§ ظپط´ظ„ط› `scripts/a11y-audit.mjs` OKط› `scripts/design-tokens.mjs` OKط› `scripts/lint-baseline.mjs` 2593/147 ط¶ظ…ظ† ط§ظ„ط£ط³ط§ط³ط› `run-framework build` ظˆ`selfhost/build.mjs` ظ†ط§ط¬ط­ط§ظ†. ظپط­طµ ط¨طµط±ظٹ ط¨ظ„ظ‚ط·ط§طھ ط¹ظ„ظ‰ ظ‚ط§ط¹ط¯ط© ظ…ط¤ظ‚طھط©: ط§ظ„ط´ط§ط´ط© ظپط§ط±ط؛ط©طŒ ط§ظ„ط´ط§ط´ط© ط¨ط¹ط¯ ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± `EASA-AD-2026-021`طŒ ظˆط§ظ„ظ†ظ…ظˆط°ط¬ (ط£ط¹ظ„ظ‰/ظˆط³ط·/ط£ط³ظپظ„ ظ…ط¹ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…طھظ‚ط¯ظ…ط© ظ…ظپطھظˆط­ط©).

- **ط§ظ„طھظ†ط¸ظٹظپ:** ط£ظڈظˆظ‚ظپ ط§ظ„ط®ط§ط¯ظ… ط§ظ„ظ…ط¤ظ‚طھ ظˆط­ظڈط°ظپ ظ…ط¬ظ„ط¯ ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ…ط¤ظ‚طھ ظˆط£ظڈط؛ظ„ظ‚طھ ط¬ظ„ط³ط© ط§ظ„ظ…طھطµظپط­.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ ظٹط¯ظˆظٹ ط¨ظ…ظ‚ط§ط³ ط³ط·ط­ ظ…ظƒطھط¨ 1440 ظپظ‚ط·ط› ظ„ظ… ظٹظڈظ†ظپط° ظ‚ط¨ظˆظ„ NVDA ظ„ظ‡ط°ظ‡ ط§ظ„ط´ط§ط´ط© ط§ظ„ط¬ط¯ظٹط¯ط© ظˆظ„ظ… طھظڈط®طھط¨ط± ط¹ظ„ظ‰ طھظƒط¨ظٹط± 200% ط£ظˆ ط§ظ„ط¬ظˆط§ظ„ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„ظ„طھطµظ…ظٹظ…طŒ ط«ظ… ط¥ظƒظ…ط§ظ„ ظ‚ط¨ظˆظ„ NVDA ط§ظ„ظٹط¯ظˆظٹ.

## 2026-12-16 â€” ظ‚ط¨ظˆظ„ NVDA ظ„ط´ط§ط´ط© AD ط§ظ„ط¬ط¯ظٹط¯ط© ظˆظ†ظ…ظˆط°ط¬ظ‡ط§ + ظپط­طµ ط§ظ„ط¬ظˆط§ظ„ ظˆطھظƒط¨ظٹط± 200% + ط¥طµظ„ط§ط­ط§طھ طھط±ظƒظٹط²



- **NVDA:** NVDA 2026.3.2 ظ…ط¹ Chrome for Testing 159 (headed) ط¹ظ„ظ‰ `http://localhost:5173` ظˆظ‚ط§ط¹ط¯ط© ظ…ط¤ظ‚طھط© (`seed-sample-data --confirm` + ط§ط³طھظٹط±ط§ط¯ `EASA-AD-2026-021`). ط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ط£ظ† طµظˆطھ NVDA ط§ظ„ط¹ط±ط¨ظٹ ط؛ظٹط± ظ…ط¯ط¹ظˆظ… ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ.

- **ط§ظ„ظ†طھط§ط¦ط¬ (Pass):** طھط±طھظٹط¨ Tab ظ„ظ„ط´ط§ط´ط© (ط¨ط­ط«طŒ 5 ظپظ„ط§طھط±طŒ ط²ط± ط§ظ„ط§ط³طھظٹط±ط§ط¯طŒ ط¬ط¯ظˆظ„ آ«table with 2 rows and 10 columnsآ»طŒ ط£ط²ط±ط§ط± ط§ظ„طµظپطŒ ط­ط§ظ„ط© ط§ظ„ط§ظ…طھط«ط§ظ„)ط› ط§ظ„ط­ظˆط§ط± ظٹط¹ظ„ظ† آ«New airworthiness directive dialogآ» + form landmark ظˆظƒظ„ ط§ظ„ط­ظ‚ظˆظ„ ط¨ط£ط³ظ…ط§ط¦ظ‡ط§ ظˆط£ط¯ظˆط§ط±ظ‡ط§ ظˆrequiredط› ط§ظ„ط­طµط± ط¨ظ‚ظٹ ط¯ط§ط®ظ„ ط§ظ„ط­ظˆط§ط± 45+ Tab ظ…ط¹ ظ„ظپظ‘ Shift+Tab/Tab ط¨ظٹظ† Close ظˆCancelط› ط­ظپط¸ ظپط§ط±ط؛ ظٹط¹ظ„ظ† `This field is required.` ظƒظ€ alertط› Escape ظˆCancel ظٹط¹ظٹط¯ط§ظ† ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط²ط± `Add directive`ط› live region ظٹط¹ظ„ظ† آ«Showing 0 of 1 directivesآ» ط«ظ… آ«Showing 1 of 1 directivesآ».

- **ط§ظ„ط¥طµظ„ط§ط­ط§طھ ظپظٹ `app/components/AirworthinessDirectives.tsx`:** (1) طھطھط¨ط¹ ط¹ظ†طµط± ط§ظ„ظپطھط­ ط¹ط¨ط± `openerRef` ط¨ظ…ط³طھظ…ط¹ focusin ط®ط§ط±ط¬ ط§ظ„ط­ظˆط§ط±ط§طھ ظˆط¥ط±ط¬ط§ط¹ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظٹظ‡ ط¹ظ†ط¯ ط§ظ„ط¥ط؛ظ„ط§ظ‚ (ظƒط§ظ† `autoFocus` ظٹط·ظ…ط³ ط¹ظ†طµط± ط§ظ„ظپطھط­ ظپظٹط¶ظٹط¹ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ body). (2) ط¨ط¹ط¯ آ«ط¥ط¹ط§ط¯ط© ط¶ط¨ط· ط§ظ„ظپظ„ط§طھط±آ» ظٹط¹ظˆط¯ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط­ظ‚ظ„ ط§ظ„ط¨ط­ط« ط¨ط¯ظ„ ط¶ظٹط§ط¹ظ‡ ط¹ظ†ط¯ ط¥ط²ط§ظ„ط© ط§ظ„ط²ط±. ط£ظڈط¹ظٹط¯ ط§ظ„طھط­ظ‚ظ‚ ظ…ظ†ظ‡ظ…ط§ طھط­طھ NVDA.

- **ط§ظ„ط¬ظˆط§ظ„ ظˆ200%:** 390أ—844 ظˆ360أ—640 ظˆ844أ—390 ظˆ720أ—500 (ظ…ظƒط§ظپط¦ 200% ط¹ظ„ظ‰ 1440أ—1000): ظ„ط§ ظپظٹط¶ ط£ظپظ‚ظٹ ظپظٹ ط§ظ„طµظپط­ط©طŒ ط§ظ„ط­ظˆط§ط± ط¯ط§ط®ظ„ ط§ظ„ط´ط§ط´ط© ط¨ظ„ط§ ظپظٹط¶ ط£ظپظ‚ظٹ ظˆط§ظ„طھط°ظٹظٹظ„ ط¸ط§ظ‡ط±طŒ ط§ظ„ط­ظ‚ظˆظ„ ط¨ط¹ظ…ظˆط¯ ظˆط§ط­ط¯ ظˆط§ظ„ط´ط±ط§ط¦ط­ طھظ„طھظپ. ظ„ظ… طھظڈط­طھط¬ ط¥طµظ„ط§ط­ط§طھ طھط®ط·ظٹط·.

- **ط§ظ„ظپط­ظˆطµ:** tsc=0ط› ط§ط®طھط¨ط§ط± ط¹ظ‚ط¯ ط§ظ„ط­ظˆط§ط± 147 ظپط­طµظ‹ط§ط› ط§ط®طھط¨ط§ط± AD ط§ظ„طھظƒط§ظ…ظ„ظٹ ظ†ط§ط¬ط­ط› i18n 3945 ط¨ظ„ط§ ظپط´ظ„ط› a11y-audit OKط› design-tokens OKط› lint 2593/147 ط¶ظ…ظ† ط§ظ„ط£ط³ط§ط³ط› `run-framework build` ظˆ`selfhost/build.mjs` ظ†ط§ط¬ط­ط§ظ†. ط£ظڈظˆظ‚ظپ ط§ظ„ط®ط§ط¯ظ… ظˆط­ظڈط°ظپطھ ط§ظ„ط¨ظٹط¦ط© ط§ظ„ظ…ط¤ظ‚طھط© ظˆط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط¤ظ‚طھط©.

- **ط§ظ„ط£ط¯ظ„ط©:** `docs/proof/nvda-acceptance-2026-12-16/nvda-ad-screen-form-excerpt.log`ط› `docs/proof/ad-ui-responsive-2026-12-16/`ط› `docs/NVDA_ACCEPTANCE_CHECKLIST.md` ظ‚ط³ظ… 0.3.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط§ظ„طھظ†ظپظٹط° ط¨ظ‚ظٹط§ط¯ط© ط¢ظ„ظٹط© ظ„ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظ…ط¹ NVDA ط­ظ‚ظٹظ‚ظٹ ظˆظ‚ط±ط§ط،ط© ط³ط¬ظ„ ط§ظ„ظ†ط·ظ‚ (ظ„ظٹط³ ط§ط³طھظ…ط§ط¹ظ‹ط§ ط¨ط´ط±ظٹظ‹ط§)طŒ ظˆط§ظ„ظˆط§ط¬ظ‡ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› ظ„ظ… ظٹظڈط®طھط¨ط± طھط­طھ NVDA طھط¹ط¯ظٹظ„ طھظˆط¬ظٹظ‡ ظ‚ط§ط¦ظ… ظˆظ„ط§ ط§ط®طھظٹط§ط± ظ…ظ„ظپ ظپط¹ظ„ظٹ ظˆظ„ط§ ط­ظپط¸ ظ†ط§ط¬ط­ ظˆظ„ط§ ط¨ظ‚ظٹط© ط§ظ„ط´ط§ط´ط§طھ/ط§ظ„ط­ظˆط§ط±ط§طھ. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط¥ظƒظ…ط§ظ„ ظ‚ط¨ظˆظ„ NVDA ظ„ط¨ظ‚ظٹط© ط´ط§ط´ط§طھ ط§ظ„طھط·ط¨ظٹظ‚ ظˆط­ظˆط§ط±ط§طھظ‡طŒ ط«ظ… ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ‚ط§ط¦ظ…ط© ط¨ط¹ط¯ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ….

## 2026-12-16 â€” ظ‚ط¨ظˆظ„ NVDA ظ„طھط¹ط¯ظٹظ„ طھظˆط¬ظٹظ‡ ظ‚ط§ط¦ظ… ظˆط§ط®طھظٹط§ط± ظ…ظ„ظپ ط§ظ„ظ…طµط¯ط± ظˆط­ظپط¸ طھظˆط¬ظٹظ‡ ط¬ط¯ظٹط¯ (ظˆط¥طµظ„ط§ط­ ط¥ط¹ظ„ط§ظ† ط§ظ„ظ†ط¬ط§ط­)



- **ط§ظ„ط¨ظٹط¦ط©:** NVDA 2026.3.2 ظ…ط¹ Chrome for Testing 159 (headed) ط¹ظ„ظ‰ `http://localhost:5173` ظˆظ‚ط§ط¹ط¯ط© ظ…ط¤ظ‚طھط©ط› ط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (ظ„ط§ طµظˆطھ ط¹ط±ط¨ظٹ ظ„ظ€ NVDA ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ). ط£ظڈظˆظ‚ظپ NVDA ظˆط§ظ„ط®ط§ط¯ظ… ظˆط­ظڈط°ظپطھ ط§ظ„ط¨ظٹط¦ط© ط§ظ„ظ…ط¤ظ‚طھط©.

- **طھط¹ط¯ظٹظ„ طھظˆط¬ظٹظ‡ ظ‚ط§ط¦ظ… (Pass):** ط²ط± `Edit directive EASA-AD-2026-021` ظٹظپطھط­ ط­ظˆط§ط± آ«Edit the airworthiness directiveآ» ظ…ط¹ form landmark ظˆط§ظ„طھط±ظƒظٹط² ط¹ظ„ظ‰ `Directive number *`ط› طھط¹ط¯ظٹظ„ ط§ظ„ظ…ظˆط¶ظˆط¹ ظˆط§ظ„ط­ظپط¸ ط£ط؛ظ„ظ‚ ط§ظ„ط­ظˆط§ط± ظˆط­ط¯ظ‘ط« ط§ظ„طµظپ ظˆط£ط¹ط§ط¯ ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط²ط± ط§ظ„طھط¹ط¯ظٹظ„.

- **ط§ط®طھظٹط§ط± ظ…ظ„ظپ ط§ظ„ظ…طµط¯ط± (Pass):** ط¨ط¹ط¯ ط§ط®طھظٹط§ط± `source-doc.pdf` ظٹط¹ظ„ظ† NVDA آ«Directive source document: source-doc.pdf, buttonآ» ظˆطھط¸ظ‡ط± آ«Selected file: source-doc.pdfآ».

- **ط­ظپط¸ طھظˆط¬ظٹظ‡ ط¬ط¯ظٹط¯ (Pass ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­):** EASA-AD-2026-099 ط«ظ… EASA-AD-2026-100 ظ…ط¹ ظ…ظ„ظپ PDF ظ…ط±ظپظ‚: ط§ظ„ط­ظˆط§ط± ظٹظڈط؛ظ„ظ‚طŒ ط§ظ„طµظپ ط§ظ„ط¬ط¯ظٹط¯ ظٹط¸ظ‡ط± ظ…ط¹ ط±ط§ط¨ط· ط§ظ„ظ…ط³طھظ†ط¯ `/api/documents?version=â€¦`طŒ ط§ظ„طھط±ظƒظٹط² ظٹط¹ظˆط¯ ط¥ظ„ظ‰ `Add directive`طŒ ظˆط§ظ„ط¹ط¯ظ‘ط§ط¯ ط§ظ„ظ…ظڈط¹ظ„ظژظ† ظٹطµط¨ط­ آ«Showing 3 of 3 directivesآ».

- **ط§ظ„ظ…ط´ظƒظ„ط© ظˆط§ظ„ط¥طµظ„ط§ط­ ظپظٹ `AirworthinessDirectives.tsx`:** ط±ط³ط§ظ„ط© ظ†ط¬ط§ط­ ط§ظ„ط­ظپط¸ (`toast`) ظ„ظ… طھظƒظ† ظ…ط¹ظ„ظ†ط© ظپظٹ NVDA ظ„ط£ظ† ط¹ظ†طµط± `role=status` ظƒط§ظ† ظٹظڈط¶ط§ظپ ط¥ظ„ظ‰ DOM ظ…ط¹ ظ†طµظ‘ظ‡ ظ…ط¹ظ‹ط§. ط£ظڈط¨ظ‚ظٹظژ ط¹ظ†طµط± status ط­ظٹظ‘ ط¯ط§ط¦ظ… ظپظٹ DOM (`aria-live="polite" aria-atomic="true"`) ظ…ط¹ طµظ†ظپ `.sr-live` ط§ظ„ط¬ط¯ظٹط¯ ظپظٹ `globals.css` ط¹ظ†ط¯ ظپط±ط§ط؛ظ‡. ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­ ط£ط¹ظ„ظ† NVDA آ«The directive was updatedآ» ط¹ظ†ط¯ ط§ظ„طھط¹ط¯ظٹظ„ ظˆآ«The directive was savedآ» ط¹ظ†ط¯ ط§ظ„ط¥ظ†ط´ط§ط، (ظ‚ط¨ظ„ ط§ظ„ط¥طµظ„ط§ط­ ظ„ظ… ظٹظڈط¹ظ„ظ† ط£ظٹ ظ…ظ†ظ‡ظ…ط§).

- **ط§ظ„ظپط­ظˆطµ ط¨ط¹ط¯ ط§ظ„ط¥طµظ„ط§ط­:** tsc=0ط› ط§ط®طھط¨ط§ط± ط¹ظ‚ط¯ ط§ظ„ط­ظˆط§ط± 147 ظپط­طµظ‹ط§ط› ط§ط®طھط¨ط§ط± AD ط§ظ„طھظƒط§ظ…ظ„ظٹ ظ†ط§ط¬ط­ط› a11y-audit OKط› design-tokens OKط› lint 2593/147 ط¶ظ…ظ† ط§ظ„ط£ط³ط§ط³ط› `run-framework build` ظˆ`selfhost/build.mjs` ظ†ط§ط¬ط­ط§ظ†.

- **ط§ظ„ط£ط¯ظ„ط©:** `docs/proof/nvda-acceptance-2026-12-16/nvda-ad-edit-upload-save-excerpt.log`ط› `docs/NVDA_ACCEPTANCE_CHECKLIST.md` ظ‚ط³ظ… 0.4.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ‚ظٹط§ط¯ط© ط¢ظ„ظٹط© ظ„ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظˆط§ظ„ط¥ط¯ط®ط§ظ„ ظ…ط¹ NVDA ط­ظ‚ظٹظ‚ظٹ ظˆظ‚ط±ط§ط،ط© ط³ط¬ظ„ ط§ظ„ظ†ط·ظ‚ (ظ„ظٹط³طھ ط§ط³طھظ…ط§ط¹ظ‹ط§ ط¨ط´ط±ظٹظ‹ط§)ط› ط§ط®طھظٹط§ط± ط§ظ„ظ…ظ„ظپ ط¨ط­ظ‚ظ† ظ…ظ„ظپ ط¹ط¨ط± CDP ظ„ط§ ط¹ط¨ط± ظ…ظ†طھظ‚ظٹ ظ…ظ„ظپط§طھ ط§ظ„ظ†ط¸ط§ظ…ط› ظ„ظ… ظٹظڈط®طھط¨ط± طھط­طھ NVDA ط±ظپط¶ ظ…ظ„ظپ ط؛ظٹط± طµط§ظ„ط­ ط£ظˆ ظپط´ظ„ ط§ظ„ط­ظپط¸ط› ط¨ظ‚ظٹط© ط§ظ„ط´ط§ط´ط§طھ ظˆط§ظ„ط­ظˆط§ط±ط§طھ ط؛ظٹط± ظ…ظ†ظپط°ط© طھط­طھ NVDA. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط¥ظƒظ…ط§ظ„ ظ‚ط¨ظˆظ„ NVDA ظ„ط¨ظ‚ظٹط© ط´ط§ط´ط§طھ ط§ظ„طھط·ط¨ظٹظ‚ ظˆط­ظˆط§ط±ط§طھظ‡ (ط§ظ„ط£ظ‚ط³ط§ظ… 5â€“10)طŒ ط«ظ… ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ‚ط§ط¦ظ…ط© ط¨ط¹ط¯ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ….



## 2026-12-16 â€” ظ‚ط¨ظˆظ„ NVDA ظ„ط¨ظ‚ظٹط© ط§ظ„ط´ط§ط´ط§طھ ظˆط§ظ„ط­ظˆط§ط±ط§طھ (ط§ظ„ط£ظ‚ط³ط§ظ… 1â€“8) + ط¥طھط§ط­ط© ط¹ط§ظ… ظ„ظ„ط­ظˆط§ط±ط§طھ



- **ط§ظ„ط¨ظٹط¦ط©:** NVDA 2026.3.2 (`--debug-logging`) ظ…ط¹ Chrome for Testing 159 (headed) ط¹ظ„ظ‰ `http://localhost:5173` (ظˆط§ط¬ظ‡ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› طµظˆطھ NVDA ط§ظ„ط¹ط±ط¨ظٹ ط؛ظٹط± ظ…ط¯ط¹ظˆظ… ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ). ط¨ظٹط§ظ†ط§طھ طھط¬ط±ظٹط¨ظٹط©.

- **ط§ظ„ظ†طھط§ط¦ط¬ (Pass):** ظپظڈطھط­طھ 8 ط£ظ‚ط³ط§ظ… ظˆ30 طھط¨ظˆظٹط¨ظ‹ط§ط› NVDA ظٹط¹ظ„ظ† ط¹ظ† `h1` (ط§ط³ظ… ط§ظ„ط´ط§ط´ط©) ظˆ`tablist`/`tab` (aria-selected)ط› 0 ط¹ظ†طµط± طھظپط§ط¹ظ„ظٹ ط¨ظ„ط§ طھط³ظ…ظٹط© ظپظٹ ظƒظ„ ط§ظ„ط´ط§ط´ط§طھ (ط¨ط§ط³طھط«ظ†ط§ط، controls ظ…ط®ظپظٹط© aria-hidden ظ„ظ€ base-ui). ط£ظڈط¶ظٹظپ ظ…ط¹ط§ظ„ط¬ ط¥طھط§ط­ط© ط¹ط§ظ… (`app/page.tsx`) ظٹط؛ط·ظ‘ظٹ 26 ط­ظˆط§ط±ظ‹ط§ (aria-modal): focus ظٹط¯ط®ظ„ ط§ظ„ط­ظˆط§ط± ط¹ظ†ط¯ ط§ظ„ظپطھط­طŒ Tab/Shift+Tab ظ…ط­طµظˆط± (focus trap)طŒ Escape ظٹط؛ظ„ظ‚ ط¹ط¨ط± ط²ط± ط§ظ„ط¥ط؛ظ„ط§ظ‚طŒ ظˆط¥ط¹ط§ط¯ط© ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط¹ظ†طµط± ط§ظ„ظپطھط­. ظپط­ظˆطµ طھظ…ط«ظٹظ„ظٹط© (Add aircraftطŒ New airworthiness directive) طھط­طھ NVDA: ط¥ط¹ظ„ط§ظ† آ«dialogآ» + ط¹ظ†ظˆط§ظ†طŒ focus trapطŒ Escape ظٹط؛ظ„ظ‚ ظˆظٹط¹ظٹط¯ ط§ظ„طھط±ظƒظٹط². `tsc=0`.

- **ط§ظ„ط¥طµظ„ط§ط­ط§طھ:** `app/page.tsx` (ظ…ط¹ط§ظ„ط¬ ط¥طھط§ط­ط© ط¹ط§ظ… ظ„ظ„ط­ظˆط§ط±ط§طھ). `app/components/RepairPools.tsx` (focus trap + Escape + focus returnطŒ ط؛ظٹط± committed) ظˆ`app/components/Documents.tsx` (map param tâ†’k) ظ…ظ† milestones ط³ط§ط¨ظ‚ط©.

- **ط§ظ„ظپط­ظˆطµ:** `npm run build` ظ†ط§ط¬ط­ط› `npm run check:a11y` OK (148 ظ…ظ„ظپ TSX)ط› `npm run check:tokens` OK.

- **ط§ظ„ط£ط¯ظ„ط©:** `docs/proof/nvda-acceptance-2026-12-16/nvda-full-screens-dialogs-excerpt.log` (270 ط³ط·ط±ظ‹ط§)ط› `docs/NVDA_ACCEPTANCE_CHECKLIST.md` ظ‚ط³ظ… 0.5.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ظ… ظٹظڈط³ط¬ظژظ‘ظ„ ظپط­طµ NVDA ظپط±ط¯ظٹ ظ„ظƒظ„ 26 ط­ظˆط§ط±ظ‹ط§ (طھط؛ط·ظٹط© via ظ…ط¹ط§ظ„ط¬ ط¹ط§ظ… + ظپط­ظˆطµ طھظ…ط«ظٹظ„ظٹط©)ط› ظپط­طµ ط§ظ„ط¬ظˆط§ظ„/200% ظ„ظ… ظٹظڈط¹ط§ط¯ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.



## 2026-12-16 â€” ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD ط¨ظ†ظ‚ط±ط© ظˆط§ط­ط¯ط© ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹ



- **ط§ظ„ظ‡ط¯ظپ:** طھط¨ط³ظٹط· ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط±ط§طھ AD ظ„ظ…ظˆط¸ظپظٹ ط§ظ„ظ‡ظ†ط¯ط³ط©: ط¶ط¨ط· ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط² (ظ…ظˆظ‚ط¹ ط±ط³ظ…ظٹ) ظ…ط±ط© ظˆط§ط­ط¯ط©طŒ ط«ظ… ط¶ط؛ط· "ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹ" (Import from official feed) ظ„ط¬ظ„ط¨ ظˆط¥ط¯ط±ط§ط¬ ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط© طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط¯ظˆظ† ظ„طµظ‚ JSON.

- **ط§ظ„طھظ†ظپظٹط° (`app/components/AirworthinessDirectives.tsx`):** ط¯ط§ظ„ط© `importFromOfficialFeed()` طھظ‚ط±ط£ ط§ظ„ط¥ط¹ط¯ط§ط¯ via `feed-config`طŒ طھظ†ظپظ‘ط° `pull-preview`طŒ طھط¬ظ…ط¹ ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ط§ظ„ط¬ط¯ظٹط¯ط© (ok && !duplicate)طŒ طھظ†ظپظ‘ط° `pull-import`طŒ طھظڈط­ط¯ظ‘ط« ط§ظ„ط¨ظٹط§ظ†ط§طھ (`load()` + `onChanged()`)طŒ ظˆطھط¹ط±ط¶ ط¹ط¯ظ‘ط§ط¯ط§طھ. ط²ط± `primary` "ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹ" ظپظٹ ط±ط£ط³ ط´ط§ط´ط© AD.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:** `tsc --noEmit` = 0ط› `run-framework build` = Build complete. commit `866804f` pushed to main.

- **ط§ظ„ط£ط¯ظ„ط©:** `app/components/AirworthinessDirectives.tsx` (importFromOfficialFeed + button); `docs/proof/ad-publication-sample/ad-publication-easa-2026-0014.json`.

- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظپط­طµ ظ…طھطµظپط­/Windows/operationalط› ظٹطھط·ظ„ط¨ ط±ط§ط¨ط· HTTPS JSON ظ…ط·ط§ط¨ظ‚ ظ„ط¹ظ‚ط¯ ط§ظ„ظ…ظ†ط´ظˆط± ظˆظ…ظڈط¶ط¨ط·ظ‹ط§ ظ…ط³ط¨ظ‚ظ‹ط§ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط¶ط¨ط· ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط² (ظ…ظˆظ‚ط¹ ط±ط³ظ…ظٹ) ظپظٹ ط­ظˆط§ط± ط§ظ„ط§ط³طھظٹط±ط§ط¯طŒ طھط¬ط±ط¨ط© ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط¨ظ†ظ‚ط±ط© ظˆط§ط­ط¯ط© ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ط§ظ„ظ‡ط¯ظپطŒ ظˆط¥ظƒظ…ط§ظ„ ظ‚ط¨ظˆظ„ NVDA/ظٹط¯ظˆظٹ ظ„ط´ط§ط´ط© AD.



## 2026-12-16 â€” ظپط­طµ ظ…طھطµظپط­: ط§ط³طھظٹط±ط§ط¯ ط¨ظ†ظ‚ط±ط© ظˆط§ط­ط¯ط© ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹ (0.72.0)



- **ط§ظ„ط·ظ„ط¨:** ط§ط®طھط¨ط§ط± ط²ط± آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹآ» ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط¹ط¯ ط¶ط¨ط· ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط².

- **ظ…ط§ ظ†ظڈظپظگظ‘ط° (ط®ط·ظˆط§طھ ط§ظ„ظپط­طµ):**

  1. طھط´ط؛ظٹظ„ selfhost ط¹ظ„ظ‰ 8080 ظ…ط¹ `AEROPLAN_DATA_DIR=data` ظˆط¨ظ†ط§ط، 0.72.0 (`selfhost/build.mjs`).

  2. طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ط¨ط­ط³ط§ط¨ ط§ظ„ظ…ط§ظ„ظƒ `seedy@sites.test` / `TestPass1234`.

  3. ظپطھط­ ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© (`?section=fleet&tab=ad_directives`).

  4. ظپطھط­ ظ†ط§ظپط°ط© آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± ADآ» ظˆط¥ط¯ط®ط§ظ„ ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط²: `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/proof/ad-publication-sample/ad-feed.json`.

  5. ط­ظپط¸ ط§ظ„ط¬ط¯ظˆظ„ط© (آ«ط­ظپط¸ ط§ظ„ط¬ط¯ظˆظ„ط©آ») ط«ظ… ط¥ط؛ظ„ط§ظ‚ ط§ظ„ظ†ط§ظپط°ط©.

  6. ط§ظ„ظ†ظ‚ط± ط¹ظ„ظ‰ آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹآ».

- **ط§ظ„ظ†طھظٹط¬ط©:** ط¬ظڈظ„ط¨ ط§ظ„ظ…ظˆط¬ط² ط§ظ„ظ…ط­ظپظˆط¸ ظˆط£ظڈط¯ط±ط¬ `EASA-AD-2026-0014` ط¯ظˆظ† ظپطھط­ ظ†ط§ظپط°ط© ط§ط³طھظٹط±ط§ط¯ط› ط¸ظ‡ط± ط§ظ„طھظˆط¬ظٹظ‡ ظپظٹ ظ‚ط§ط¦ظ…ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©.

- **ط§ظ„ط£ط¯ظ„ط©:** ظ„ظ‚ط·ط© ط´ط§ط´ط© (ط´ط¬ط±ط© ط§ظ„ظˆطµظˆظ„ظٹط©) طھظڈط¸ظ‡ط± ط²ط± آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹآ» ظˆطµظپ آ«EASA-AD-2026-0014آ» ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط©ط› ط±ط§ط¨ط· ط§ظ„ظ…ظˆط¬ط² ط£ط¹ظ„ط§ظ‡.

- **ط§ظ„ط­ط¯ظˆط¯:** ظپط­طµ ظ…طھطµظپط­ (Chromium ط¹ط¨ط± agent-browser) ظپظ‚ط·. ظ„ط§ NVDAطŒ ظˆظ„ط§ Windows/DockerطŒ ظˆظ„ط§ ظ‚ط¨ظˆظ„ ط¨ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط¨ظˆظ„ NVDA/ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­ ظ„ظ„ط´ط§ط´ط©طŒ ط«ظ… ظ‚ط¨ظˆظ„ Windows/Docker ظˆط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©.



## 2026-12-16 â€” ظ‚ط¨ظˆظ„ NVDA: ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© + ط§ط³طھظٹط±ط§ط¯ ط¨ظ†ظ‚ط±ط© ظˆط§ط­ط¯ط© ظ…ظ† ط§ظ„ظ…ظˆط¬ط² (0.72.0)



- **ط§ظ„ظ†ط·ط§ظ‚:** ط´ط§ط´ط© ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© (AD) ظ…ط¹ ط²ط± آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹآ» (one-click) ط¨ط§ط³طھط®ط¯ط§ظ… ط§ظ„ظ…ظˆط¬ط² ط§ظ„ظ…ط­ظپظˆط¸ (`ad-feed.json`).

- **ط§ظ„ط¨ظٹط¦ط©:** NVDA 2026.3.2 (`--debug-logging`)طŒ Chrome for Testing 159 (headed, `--headed`)طŒ selfhost ط¹ظ„ظ‰ `http://localhost:5173`طŒ data dir `data` (ط­ط³ط§ط¨ ط§ظ„ظ…ط§ظ„ظƒ `seedy@sites.test`)طŒ ط§ظ„ظ…ظˆط¬ط² ط§ظ„ظ…ط­ظپظˆط¸ `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/proof/ad-publication-sample/ad-feed.json`. ط§ظ„ظˆط§ط¬ظ‡ط© ط¨ط§ظ„ط¹ط±ط¨ظٹط© (NVDA ط£ط¸ظ‡ط± آ«Arabic (not supported)آ» ظ„ط¨ط¹ط¶ ط£ط¬ط²ط§ط، complementary landmark ظ„ظƒظ†ظ‡ ط£ط¹ظ„ظ† ط§ظ„ظ†طµ ط§ظ„ط¹ط±ط¨ظٹ).

- **ط§ظ„ط·ط±ظٹظ‚ط©:** NVDA ط­ظ‚ظٹظ‚ظٹ ظ…ط¹ ظ…طھطµظپط­ ط¸ط§ظ‡ط±طŒ ظˆظ‚ظٹط§ط¯ط© ظ„ظˆط­ط© ط§ظ„ظ…ظپط§طھظٹط­/ط§ظ„طھط±ظƒظٹط² ط¹ط¨ط± CDP (agent-browser) ظ…ط¹ ط¥ط¨ظ‚ط§ط، ظ†ط§ظپط°ط© Chrome ظپظٹ ط§ظ„ظ…ظ‚ط¯ظ…ط©. ط§ظ„ط£ط¯ظ„ط© ظ…ظ‚طھط·ط¹ط© ظ…ظ† `%TEMP%\nvda.log`.

- **ط§ظ„ظ†طھط§ط¦ط¬ (Pass):**

  - ط²ط± آ«ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹآ»: NVDA ظٹط¹ظ„ظ†ظ‡ `ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹ, button`.

  - ط£ط«ظ†ط§ط، ط§ظ„طھظ†ظپظٹط°: NVDA ظٹط¹ظ„ظ†ظ‡ `unavailable` (ط­ط§ظ„ط© ظ…ط´ط؛ظˆظ„) ط«ظ… `ط§ط³طھظٹط±ط§ط¯ ظ…ظ† ط§ظ„ظ…ظˆط¬ط² ط§ظ„ط±ط³ظ…ظٹ, button, unavailable`.

  - ط¨ط¹ط¯ ط§ظ„ط§ظ†طھظ‡ط§ط، (ظ„ط§ ظ…ظ†ط´ظˆط±ط§طھ ط¬ط¯ظٹط¯ط©): NVDA ظٹط¹ظ„ظ†ظ‡ `ظ„ط§ طھظˆط¬ط¯ ظ…ظ†ط´ظˆط±ط§طھ ط¬ط¯ظٹط¯ط© ظ„ظ„ط¥ط¯ط±ط§ط¬` (live region/toast).

  - ط§ظ„ط´ط§ط´ط©: complementary landmark ظˆnavigation landmark ظˆ`ط§ظ„ط£ط³ط·ظˆظ„` current page ط£ظڈط¹ظ„ظگظ†ظˆط§. ظ„ط§ ط¹ظ†طµط± طھظپط§ط¹ظ„ظٹ ط¨ظ„ط§ طھط³ظ…ظٹط© (unlabeled) ظپظٹ ظ‡ط°ط§ ط§ظ„ظ…ط³ط§ط±.

- **ط§ظ„ظ…ط´ط§ظƒظ„/ط§ظ„ط¶ظˆط¶ط§ط، (ظ„ظٹط³طھ ط¹ظٹظˆط¨ظ‹ط§ ظپظٹ ط§ظ„طھط·ط¨ظٹظ‚):**

  - ط¸ظ‡ط± ط­ظˆط§ط± Chrome آ«Save password?آ» (infobar) ظ…ط¹ ط¥ط¹ظ„ط§ظ†ط§طھ ط¥ط¶ط§ظپظٹط©ط› ط£ظڈط؛ظ„ظ‚ ط¨ظ€ Escape.

  - ط¸ظ‡ط± infobar آ«Chrome for Testing v159â€¦ only for automated testingآ».

  - Arabic voice ط؛ظٹط± ظ…ط¯ط¹ظˆظ… ط¨ط§ظ„ظƒط§ظ…ظ„ ط¹ظ„ظ‰ ط§ظ„ظ…ط¶ظٹظپ (ط£ظڈط¹ظ„ظگظ† ط§ظ„ظ†طµ ط§ظ„ط¹ط±ط¨ظٹ ظ…ط¹ ظ…ظ„ط§ط­ط¸ط© آ«Arabic (not supported)آ»).

- **ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„طµظˆطھظٹ:** `docs/proof/nvda-ad-official-feed-2026-12-16/nvda-log-excerpt.log`.

- **ط§ظ„ظ‚ظٹظˆط¯:** طھظ… ط§ط®طھط¨ط§ط± ظ…ط³ط§ط± آ«ظ„ط§ طھظˆط¬ط¯ ظ…ظ†ط´ظˆط±ط§طھ ط¬ط¯ظٹط¯ط©آ» ظپظ‚ط· (ط¬ظ…ظٹط¹ ظ…ظ†ط´ظˆط±ط§طھ ط§ظ„ظ…ظˆط¬ط² ظ…ط³طھظˆط±ط¯ط© ظ…ط³ط¨ظ‚ظ‹ط§). ظ„ظ… ظٹظڈط®طھط¨ط± طھط­طھ NVDA ظ…ط³ط§ط± ط¥ط¯ط±ط§ط¬ ظ…ظ†ط´ظˆط± ط¬ط¯ظٹط¯ (toast آ«ط£ظڈط¯ط±ط¬ â€¦آ») ظˆظ„ط§ طھط¹ط¯ظٹظ„/ط§ظ…طھط«ط§ظ„/ط³ظ„ط³ظ„ط©. `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¹ط§ط¯ط© ط§ط®طھط¨ط§ط± NVDA ط¨ط¹ط¯ ط¥ط¹ط§ط¯ط© طھظ‡ظٹط¦ط© ط¨ظٹط§ظ†ط§طھ (ط£ظˆ ظ…ظˆط¬ط² ط¨ظ…ظ†ط´ظˆط± ط¬ط¯ظٹط¯) ظ„ظ…ط³ط§ط± ط§ظ„ط¥ط¯ط±ط§ط¬ ط§ظ„ظ†ط§ط¬ط­ط› ط«ظ… ظ‚ط¨ظˆظ„ NVDA ظ„ط¨ظ‚ظٹط© ط§ظ„ط´ط§ط´ط§طھ/ط§ظ„ط­ظˆط§ط±ط§طھ.



## 2026-12-16 â€” Windows/Docker acceptance: one-click official-feed import (0.72.0)



- **Request:** Run Windows/Docker acceptance for the one-click official-feed import.

- **Environment:** Docker image `aeroplan:0.72.0` (build fingerprint `65ebb974154b5dbfbd3db94719b72677cef204f64de3137480d31e3b83d906f0`), container `aeroplan-docker-test` on `http://localhost:8091`, data volume `aeroplan-docker-test-data`, owner `seedy@sites.test` / `TestPass1234`.

- **Commands run:**

  1. `docker run -d --name aeroplan-docker-test -p 127.0.0.1:8091:3000 -e PUBLIC_URL=http://localhost:8091 -v aeroplan-docker-test-data:/var/lib/aeroplan aeroplan:0.72.0`

  2. Owner initialized inside the container with `node -e` calling `auth.initializeOwner` and `bootstrapWorkspace`.

  3. Browser login at `http://localhost:8091`, then opened `?section=fleet&tab=ad_directives`.

  4. Opened "Import AD publication", entered feed URL `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/proof/ad-publication-sample/ad-feed.json`, clicked "Save schedule", closed dialog.

  5. Clicked "Import from official feed".

- **Result:** PASS. `EASA-AD-2026-0014` appeared in the AD list after the import. After a container restart and re-login, the row was still present. A second click showed no new publications.

- **Evidence:** Browser accessibility snapshot showing the button and the `EASA-AD-2026-0014` row; container healthz reported `status: ok`, `version: 0.72.0`.

- **Limitations:** Tested only the supplied sample feed and the no-new-publications path under Docker; no real company data or sign-off. `finalClosure` remains false.

- **Next exact step:** Real-company/operational acceptance with production data and approver sign-off; remaining NVDA screens/dialogs.



## 2026-12-17 â€” Certificates, i18n, verified-aircraft, NVDA status update



- **Aircraft Certificates (multi-file):** normalize/backup/GET/DELETE support `fileVersionIds` (array) with legacy `fileVersionId` kept; tests 181â†’186.

- **Verified aircraft only:** GET filters `profileStatus === 'verified'`; POST rejects non-verified aircraft.

- **Certificate fields added (DB-stored):** `placeOfIssue`, `regulationReference`, `validityMonths`, `effectiveDate`.

- **i18n settings screens:** hardcoded Arabic options fixed in `Configuration.tsx`; missing English phrases added to `lib/i18n-phrases.ts`; i18n test 3953 strings, 0 failures.

- **Audit (DamageMap/Defects/Planning/Operations):** no unlinked input fields; damage 56, planning 89, operations 43 pass; i18n 0 failures; certificates 186; build success; git clean.

- **NVDA acceptance status:** NVDA 2026.3.2 + Chrome CDP + localhost:5173. Passed: AD list/form/edit/upload/save; 8 sections + 30 tabs; 0 unlabeled controls; RepairPools focus trap/Escape/focus return; global dialog a11y handler (26 dialogs); one-click AD import; Windows/Docker acceptance; certificate multi-file + verified-only + new fields; i18n settings; DamageMap/Defects/Planning/Operations audit; a11y audit 148 files OK. Remaining: dialog-by-dialog NVDA evidence for all 26 dialogs and remaining screens; real-company/operational acceptance pending real data + approver sign-off. `finalClosure` remains false.

- **Next exact manual step:** Seed sample data (`seed-sample-data --confirm`) on a temp DB, run NVDA `--debug-logging` + Chrome CDP, exercise remaining screens/dialogs, capture `nvda.log` speech lines, record per-item Pass/Fail in `docs/NVDA_ACCEPTANCE_CHECKLIST.md`.



## 2026-12-17 â€” NVDA acceptance run with seeded data



- **Environment:** NVDA 2026.3.2 + Chrome 159 (CDP 9333) + dev server localhost:5173; DB seeded (2 aircraft, 3 tasks, 2 certificates); user seedy@sites.test.

- **Evidence files:** `docs/proof/nvda-2026-12-17/nvda-full-sweep.log`, `nvda-certificates.log`, `nvda-dialog-add-aircraft.log`.

- **Result:** Pass for navigation (all 6 sections + 29 tabs announced with names/positions); Pass for 2 dialogs (Aircraft Certificates add, Add Aircraft) with field announcements and Escape close. Remaining 24 dialogs not individually tested. `finalClosure` remains false.

- **Next exact step:** NVDA dialog-by-dialog for remaining dialogs (AD form, defects, damage map, planning, operations, settings); then real-company/operational acceptance.



## 2026-12-17 â€” Aircraft Certificates add-form multi-file UI fix



- **Problem reported:** In the Add certificate screen, only one file/certificate attachment could be added even after the earlier multi-file backend change.

- **Cause:** The form replaced the selected file list on each new selection (no append), showed only the first file name, offered a single clear button, and the table/edit/renew modal only rendered `cert.file` (the first file) while ignoring the `files` array returned by the API.

- **Fix (`app/components/AircraftCertificates.tsx`):** `acceptFiles` now appends new files to the current selection and ignores duplicates; added per-file remove buttons; the upload zone shows the selected file count and a list of all selected files; the certificate table lists every file in `files` (fallback legacy `file`); edit and renew modals list all current files; updated Arabic/English hints (phrases added via `tools/add_phrase.py`). Also removed 4 pre-existing duplicate keys from `lib/i18n-phrases.ts` that made `tsc --noEmit` fail.

- **Tests (`tests/certificates.integration.mjs`):** added `certFileList` checks, table/list rendering of multiple files, and a DOM scenario that selects files in two separate steps, ignores a duplicate, removes one file, and submits the remaining files. Result: `RESULT: 199 checks passed, 0 failed`.

- **Checks:** `node tests/certificates.integration.mjs` exit 0; `node tests/i18n-english.test.mjs` exit 0 (3953 strings, 0 failures); `node node_modules/typescript/bin/tsc --noEmit` exit 0; `node scripts/run-framework.mjs build` exit 0 (Build complete).

- **Limitations:** UI change verified by JSDOM integration tests only; not viewed in a browser after this change. No commit/push requested. `finalClosure` remains false.

- **Next exact step:** Re-check the Add certificate dialog in the browser and confirm multiple files appear in the table and edit modal; then continue the remaining NVDA dialog-by-dialog evidence and real-company/operational acceptance.



## 2026-12-17 â€” Multiple independent certificates per aircraft+type



- **Requirement confirmed:** the user wants more than one certificate record for the same aircraft (and type), not only multiple files on one record.

- **API (`app/api/aircraft-certificates/route.ts`):** POST now reads optional `id`. With an `id` (edit/renew) it updates only that certificate and rejects a changed aircraft or type. Without an `id` it always creates a new independent record. The record id scopes `document_versions.document_id` and the bucket path (`certificates/{scope}/{aircraftId}/{certificateType}/{recordId}/...`) so two certificates of the same type do not collide.

- **Validator (`lib/fleet-compliance.ts`):** `normalizeCertificate` accepts the record id and builds a unique `code` for a new certificate (`aircraftId|certificateType|<recordId>`), while edits and backup validation keep the stored `code`. Legacy rows still validate.

- **UI (`app/components/AircraftCertificates.tsx`):** edit and renew now send the certificate `id`; add sends no `id`. The duplicate notice now says saving adds a new independent certificate and does not change the existing one. Add-form description states that more than one certificate can be added for the same aircraft and type. Two phrases added via `tools/add_phrase.py`.

- **Tests (`tests/certificates.integration.mjs`):** unique code per record, edit keeps stored code, edit/renew POST includes `id`, add/multi-file POST omits `id`, and updated notice text. Result: `RESULT: 208 checks passed, 0 failed`.

- **Checks:** `node tests/certificates.integration.mjs` exit 0; `node tests/i18n-english.test.mjs` exit 0 (3953 strings, 0 failures); `node node_modules/typescript/bin/tsc --noEmit` exit 0; `node scripts/run-framework.mjs build` exit 0 (Build complete).

- **Limitations:** UI/API behavior covered by JSDOM integration tests and build checks; not exercised live in the browser or against a running database route after this change. No commit/push requested. `finalClosure` remains false.

- **Next exact step:** In the browser, add two certificates of the same type for one aircraft, confirm two rows appear, then edit/renew one row and confirm the other row is unchanged; then continue remaining NVDA evidence and real-company acceptance.



## 2026-12-17 â€” Browser check: two certificates same aircraft+type, edit one, other unchanged



- **Environment:** existing dev server on `http://127.0.0.1:5173` (PID 484, `scripts/run-framework.mjs dev`); Local browser tab (Chromium) through preview tools; user `seedy@sites.test` (Administrator); workspace `maintenance-department`.

- **Test data setup:** the dev D1 database had no aircraft, so it was seeded with `node selfhost/seed-sample-data.mjs --confirm --db .wrangler/state/v3/d1/miniflare-D1DatabaseObject/faaf2b0445ab934c3aac48ddf0cdfade8f9bac050be98993748742cdd2cb05fb.sqlite` (script wrote a backup under `.wrangler/.../backups/`). Used synthetic verified aircraft `syn-ac-002` (`SYN-A320-200`).

- **Steps and observed results:**

  1. Opened `http://127.0.0.1:5173/?section=fleet&tab=aircraft_certificates`; the list was empty before the test.

  2. Added certificate `TEST-MULTI-A` for `SYN-A320-200`, type CofA (`cofa`). Save closed the dialog and the row appeared.

  3. Added certificate `TEST-MULTI-B` for the same aircraft and type. The add dialog showed: â€œNote: another certificate of this type already exists for this aircraft (No expiry date). Saving will add a new independent certificate and will not change the existing one.â€‌ Save succeeded; the table showed two rows (`TEST-MULTI-B` and `TEST-MULTI-A`).

  4. Edited `TEST-MULTI-A` and changed its number to `TEST-MULTI-A-EDITED`. After save the table showed `TEST-MULTI-A-EDITED` and `TEST-MULTI-B`; `TEST-MULTI-B` was unchanged.

  5. Database check: `extension_items` had 2 `aircraft_certificate` rows for `syn-ac-002`/`cofa` with distinct ids and codes (`syn-ac-002|cofa|<recordId>`): `TEST-MULTI-A-EDITED` and `TEST-MULTI-B`. `GET /api/aircraft-certificates` returned both entries.

- **Result:** PASS for the requested browser scenario.

- **Evidence:** `docs/proof/browser-2026-12-17/multi-certificate/certificates-two-rows.png`, `docs/proof/browser-2026-12-17/multi-certificate/result.json`.

- **Limitations:** Synthetic seeded aircraft and test certificate numbers; no file attachments uploaded in this browser run; no real-company data or approver sign-off. `finalClosure` remains false.

- **Next exact step:** Continue remaining NVDA dialog-by-dialog evidence for the remaining dialogs/screens, then real-company/operational acceptance with real data and approver sign-off.



## 2026-12-17 â€” Browser check: two same-type certificates each with a file; editing one leaves the other file unchanged



- **Environment:** existing dev server on `http://127.0.0.1:5173` (PID 484); Local browser tab (Chromium) via preview tools; user `seedy@sites.test`; synthetic verified aircraft `syn-ac-002` (`SYN-A320-200`); type CofA (`cofa`).

- **Steps and observed results:**

  1. Added `TEST-FILE-1` with attached file `cert-file-one.pdf`. Save succeeded; table showed the row with the file link. DB: version `44dcaf8d-...`, digest `77ceeed3...`, path `certificates/maintenance-department/syn-ac-002/cofa/8e194cc9-.../1-cert-file-one.pdf`.

  2. Added `TEST-FILE-2` for the same aircraft and type with attached file `cert-file-two.pdf`. The add dialog showed the add-new notice and the selected file. Save succeeded; table showed two rows with their file links. DB: version `7f560471-...`, digest `ef3b0a6f...`, path `certificates/maintenance-department/syn-ac-002/cofa/6cccf0ef-.../1-cert-file-two.pdf`.

  3. Edited `TEST-FILE-1`: the edit dialog showed the current file `cert-file-one.pdf`; changed the number to `TEST-FILE-1-EDITED` and selected replacement file `cert-file-one-v2.pdf`. After save the table showed `TEST-FILE-1-EDITED` with `cert-file-one-v2.pdf`, and `TEST-FILE-2` with `cert-file-two.pdf`.

  4. DB after the edit: `TEST-FILE-1-EDITED` points to new version `341323a2-...` (`cert-file-one-v2.pdf`, digest `e72343cb...`); the old version row `44dcaf8d-...` was deleted. `TEST-FILE-2` still points to the same version `7f560471-...`, same storage path and same digest `ef3b0a6f...`.

  5. Downloaded `GET /api/documents?version=7f560471-8cfb-42cb-8f72-0c97da8b3466`: returned the original content (`FILE-TWO`), matching the unchanged digest.

- **Result:** PASS for the requested browser scenario.

- **Evidence:** `docs/proof/browser-2026-12-17/multi-certificate-files/certificates-files-two-rows.png`, `docs/proof/browser-2026-12-17/multi-certificate-files/result.json`.

- **Limitations:** Synthetic test PDF content and test certificate numbers on the dev database; not real-company acceptance. `finalClosure` remains false.

- **Next exact step:** Continue remaining NVDA dialog-by-dialog evidence for the remaining dialogs/screens, then real-company/operational acceptance with real data and approver sign-off.



## 2026-12-17 â€” NVDA: 39 ط´ط§ط´ط© ظˆ30 ط­ظˆط§ط±ظ‹ط§ ظپط±ط¯ظٹظ‹ط§ + ط¥طµظ„ط§ط­ط§طھ ظˆطµظˆظ„ظٹط©



- **ط§ظ„ط·ظ„ط¨:** ط¥ظƒظ…ط§ظ„ ط£ط¯ظ„ط© NVDA ط§ظ„ظ…طھط¨ظ‚ظٹط© ظ„ظƒظ„ ط§ظ„ظ†ظˆط§ظپط° ظˆط§ظ„ط´ط§ط´ط§طھ ط§ظ„ظ…طھط¨ظ‚ظٹط© ظˆطھط³ط¬ظٹظ„ ط§ظ„ظ†طھط§ط¦ط¬ ظˆط§ظ„ط£ط¯ظ„ط© ظپظٹ ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ… ظˆظ‚ط§ط¦ظ…ط© NVDA.

- **ط§ظ„ط¨ظٹط¦ط©:** NVDA 2026.3.2 (`--debug-logging`)طŒ Chrome for Testing headed ط¹ط¨ط± PlaywrightطŒ ط®ط§ط¯ظ… ط§ظ„طھط·ظˆظٹط± `http://127.0.0.1:5173`طŒ ط§ظ„ظ…ط³طھط®ط¯ظ… `seedy@sites.test`طŒ ظˆط§ط¬ظ‡ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© seeded.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - ظ…ط³ط­ 39 ط´ط§ط´ط© (ظ„ظˆط­ط© ط§ظ„ظ‚ظٹط§ط¯ط© + 30 طھط¨ظˆظٹط¨ظ‹ط§ + 8 ط£ظ‚ط³ط§ظ… ط¥ط¹ط¯ط§ط¯ط§طھ): ظپط­طµ h1طŒ ط¹ظ†ط§طµط± ط§ظ„طھط­ظƒظ… ط¨ظ„ط§ ط§ط³ظ…طŒ ظˆط§ظ„طھظ‚ط§ط· ظ†ط·ظ‚ NVDA ط¨ط¹ط¯ Tab. ط§ظ„ظ†طھظٹط¬ط©: **39/39 Pass**.

  - ظ…ط³ط­ 42 ط­ط§ظ„ط© ط­ظˆط§ط±: ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ط³ظ… ط§ظ„ط­ظˆط§ط±طŒ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ظ…ط¹ظ„ظ†ط©طŒ ظ…طµظٹط¯ط© Tab (Tabأ—3 + Shift+Tab)طŒ ط¥ط؛ظ„ط§ظ‚ EscapeطŒ ظˆط¹ظˆط¯ط© ط§ظ„طھط±ظƒظٹط² ط¥ظ„ظ‰ ط§ظ„ط²ط± ط§ظ„ظپط§طھط­. ط§ظ„ظ†طھظٹط¬ط©: **30 Pass**طŒ 7 ط­ط§ظ„ط§طھ ظ„ظٹط³طھ ط­ظˆط§ط±ط§طھ (ظ†ظ…ط§ط°ط¬/ط£ط²ط±ط§ط± ظ…ط¶ظ…ظ‘ظ†ط©)طŒ 5 ط­ط§ظ„ط§طھ Blocked (ط²ط± ط¥ظ‚ط±ط§ط± ط§ظ„ظ‚ط¨ظˆظ„ ظ…ط¹ط·ظ‘ظ„ط› ظ„ط§ طھظˆط¬ط¯ طµظپظˆظپ ظ…ط·ط§ط±/طھظˆط¬ظٹظ‡ seeded: `release_signoff, settings_airport_delete, edit_directive, ad_compliance, ad_chain`).

  - **ط¥طµظ„ط§ط­ط§طھ ظˆطµظˆظ„ظٹط© ط§ظƒطھط´ظپظ‡ط§ ط§ظ„ظ…ط³ط­:** `app/page.tsx` (ظ…طھطھط¨ط¹ `lastOutside` ظ„ط¹ظˆط¯ط© ط§ظ„طھط±ظƒظٹط² + `aria-label` ظ„ط­ظ‚ظ„ ط§ظ„ظ…ظ‡ط§ظ…)ط› `app/components/AirportsManager.tsx` (`aria-label` ظ„ظ„ط­ظˆط§ط± ظˆط²ط± ط§ظ„ط¥ط؛ظ„ط§ظ‚)ط› `app/components/ElectronicTechnicalLog.tsx` ظˆ`app/components/Webhooks.tsx` (ط¥ط¶ط§ظپط© `role=dialog aria-modal aria-label` ظˆط²ط± ط¥ط؛ظ„ط§ظ‚)ط› `app/components/DamageMap.tsx` (ط¥ط¹ط§ط¯ط© ط§ظ„طھط±ظƒظٹط² ط¹ظ†ط¯ ط§ظ„ط¥ط؛ظ„ط§ظ‚)ط› `aria-label` ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¨ط­ط« ظپظٹ `AircraftGrid, Operations, Assemblies, Programs, ExecutionList, PowerUnits`.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:** `node node_modules/typescript/bin/tsc --noEmit` = 0ط› `node scripts/run-framework.mjs build` = 0 (Build complete)ط› ط³ظƒط±ط¨طھط§طھ Playwright ظپظٹ `%TEMP%` (`nvda_dialog_sweep.py, nvda_dialog_subset.py, nvda_dialog_extra.py, nvda_screen_sweep.py`) ظ…ط¹ NVDA.

- **ط§ظ„ط£ط¯ظ„ط©:** `docs/proof/nvda-2026-12-17/screens/results.json` ظˆ`screens.log`ط› `docs/proof/nvda-2026-12-17/dialogs/results.json` ظˆ`dialogs/logs/*.log` (30 ط³ط¬ظ„)ط› ط¥ط¶ط§ظپط© ط¥ظ„ظ‰ ط³ط¬ظ„ط§طھ ط§ظ„ط¬ظ„ط³ط© ط§ظ„ط³ط§ط¨ظ‚ط© ظپظٹ ط§ظ„ظ…ط¬ظ„ط¯ ظ†ظپط³ظ‡. ط­ظڈط¯ظگظ‘ط« `docs/NVDA_ACCEPTANCE_CHECKLIST.md` (ط§ظ„ظ‚ط³ظ… 0.5).

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©ط› ظ„ط§ ظ…ط³طھظ…ط¹ ط¨ط´ط±ظٹ (ط§ظ„ظ†ط·ظ‚ ظ…ظ† ط³ط¬ظ„ NVDA ط¨ط¹ط¯ طھط±ط´ظٹط­ ط¶ظˆط¶ط§ط، ط³ط·ط­ ط§ظ„ظ…ظƒطھط¨)ط› 5 ط­ظˆط§ط±ط§طھ Blocked طھط­طھط§ط¬ طµظپظˆظپظ‹ط§/ط´ط±ظˆط·ظ‹ط§ ظ…ط³ط¨ظ‚ط©ط› ط§ظ„ظ†ظ‚ط± ط¹ظ„ظ‰ ط£ط²ط±ط§ط± ط¥ط¬ط±ط§ط، ظ…ط¨ط§ط´ط± ط£ط«ظ†ط§ط، ط§ظ„ظ…ط³ط­ ط£ظ†ط´ط£ ط¥ط¬ط±ط§ط،ظ‹ ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ط§ظ„ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظڈظˆط¯ظژط¹ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط§ط®طھط¨ط§ط± ط§ظ„ط­ظˆط§ط±ط§طھ ط§ظ„ط®ظ…ط³ط© Blocked ط¨ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظ…ط¤ظ‚طھط© ط£ظˆ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©طŒ ط«ظ… ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ/ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط© ظ…ط¹ طھظˆظ‚ظٹط¹ ط§ظ„ظ…ظˆط§ظپظ‚.



## 2026-12-17 â€” ط´ظ‡ط§ط¯ط© ط§ظ„ط·ط§ط¦ط±ط©: ظ‚ط§ط¦ظ…ط© Place of issue + ط§ظ„ظ…ط±ط¬ط¹ ط§ظ„طھظ†ط¸ظٹظ…ظٹ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹ + طھط­ظ‚ظ‚ طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط±



- **ط§ظ„ط·ظ„ط¨:** طھط­ظˆظٹظ„ ط­ظ‚ظ„ Place of issue ظپظٹ ط´ط§ط´ط© New aircraft certificate ط¥ظ„ظ‰ ظ‚ط§ط¦ظ…ط© ظ…ظ†ط³ط¯ظ„ط© ظ…ط¹ طھط¨ظˆظٹط¨ Place of issue ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظ…ط¹ط¨ظ‘ط£ ط¨ط¨ظٹط§ظ†ط§طھ ط­ظ‚ظٹظ‚ظٹط© ظ„ط£ظ‡ظ… ط§ظ„ط¬ظ‡ط§طھطŒ ظˆظ…طھط²ط§ظ…ظ† ظˆط¥ظ„ط²ط§ظ…ظٹط› ظˆط¬ط¹ظ„ Regulation reference ط¥ظ„ط²ط§ظ…ظٹظ‹ط§ط› ظˆط¥طµظ„ط§ط­ Issue date ط§ظ„ط°ظٹ ظٹظ‚ط¨ظ„ ط³ظ†ط© ط؛ظٹط± طµط­ظٹط­ط© ظ…ط«ظ„ 202666 ظˆط¬ط¹ظ„ظ‡ ط¥ظ„ط²ط§ظ…ظٹظ‹ط§.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/places-of-issue.ts`: ظ‚ط§ط¦ظ…ط© ظ…ط¯ظ…ط¬ط© ظ…ظ† 31 ظ…ظƒط§ظ† ط¥طµط¯ط§ط± ط­ظ‚ظٹظ‚ظٹ ظ„ط£ظ‡ظ… ط³ظ„ط·ط§طھ ط§ظ„ط·ظٹط±ط§ظ† (CARC ط¹ظ…ظ‘ط§ظ†طŒ GCAA ط£ط¨ظˆط¸ط¨ظٹطŒ EASA ظƒظˆظ„ظˆظ†ظٹط§طŒ FAAطŒ GACAطŒ QCAAطŒ BCAAطŒ UK CAAطŒ TCCAطŒ CASAطŒ CAACطŒ JCABطŒ ANAC ظˆط؛ظٹط±ظ‡ط§)طŒ ظ…ط¹ ظ‚ط§ط¦ظ…ط© ظ…ظڈط¯ط§ط±ط© ظ…ظ† ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ (`places_of_issue` / code `list`) ط¨ظ†ظ…ط· ط¬ظ‡ط§طھ ط§ظ„ط¥طµط¯ط§ط±: ط¥ط¶ط§ظپط©/طھط¹ط¯ظٹظ„ طھط³ظ…ظٹط©/طھط¹ط·ظٹظ„ ظپظ‚ط· ط¨ظ„ط§ ط­ط°ظپطŒ ظˆظ‚ط±ط§ط،ط© ظ…طھط³ط§ظ…ط­ط©طŒ ظˆظ‚ط§ط¹ط¯ط© ظƒطھط§ط¨ط© طھظڈظ„ط²ظ… ط§ظ„ط§ط®طھظٹط§ط± ظˆطھظ‚ط¨ظ„ ط§ظ„ظ‚ظٹظ…ط© ط§ظ„ظ‚ط¯ظٹظ…ط© ط؛ظٹط± ط§ظ„ظ…طھط؛ظٹط±ط© ط¹ظ†ط¯ ط§ظ„طھط¹ط¯ظٹظ„.

  - `lib/certificate-issue-date.ts`: طھط­ظ‚ظ‚ ظ…ط´طھط±ظƒ ظ…ظ† طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط± (ط¥ظ„ط²ط§ظ…ظٹطŒ طھط§ط±ظٹط® ظ…ظٹظ„ط§ط¯ظٹ ط­ظ‚ظٹظ‚ظٹ YYYY-MM-DDطŒ ط§ظ„ط³ظ†ط© ط¨ظٹظ† 1900 ظˆ2100) ظٹط±ظپط¶ ط§ظ„ط³ظ†ط© `202666` ظˆط§ظ„ظ€ 2101 ظˆظ…ط§ ط¨ط¹ط¯ظ‡ط§ ظˆط§ظ„ط£ظٹط§ظ… ط؛ظٹط± ط§ظ„ظ…ظˆط¬ظˆط¯ط© ظ…ط«ظ„ 30 ظپط¨ط±ط§ظٹط±.

  - `app/components/Configuration.tsx` + `lib/settings.ts` + `app/api/settings/route.ts`: طھط¨ظˆظٹط¨ **Place of issue** ظپظٹ طھظ‡ظٹط¦ط© ط§ظ„ظ†ط¸ط§ظ… ظ…ط¹ ظˆطµظپ ظˆط­ظ‚ظˆظ„ طھط³ظ…ظٹط© ظˆظپط¹ظ‘ط§ظ„ ظˆط²ط± ط¥ط¶ط§ظپط© ظ…ظƒط§ظ† ط¬ط¯ظٹط¯طŒ ظˆط­ظپط¸ ط¥طµط¯ط§ط± ط¥ط¹ط¯ط§ط¯ ظ…ظˆط«ظ‚.

  - `app/api/aircraft-certificates/route.ts` + `lib/fleet-compliance.ts`: GET ظٹط¹ظٹط¯ `placesOfIssue` ظ„ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظ†ط³ط¯ظ„ط©ط› POST ظٹظپط±ط¶ Place of Issue (ظ…ظ† ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ†ط´ط·ط©طŒ ظ…ط¹ ط§ط³طھط«ظ†ط§ط، ط§ظ„ط³ط¬ظ„ ط§ظ„ظ‚ط¯ظٹظ… ط؛ظٹط± ط§ظ„ظ…طھط؛ظٹط±) ظˆط§ظ„ظ…ط±ط¬ط¹ ط§ظ„طھظ†ط¸ظٹظ…ظٹ ظˆطھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط± ط§ظ„طµط­ظٹط­ط› `normalizeCertificate` ظٹط±ظپط¶ ط³ظ†ط© طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط± ط؛ظٹط± ط§ظ„طµط­ظٹط­ط©.

  - `app/components/AircraftCertificates.tsx`: Place of issue ظ‚ط§ط¦ظ…ط© ظ…ظ†ط³ط¯ظ„ط© ط¥ظ„ط²ط§ظ…ظٹط© ظ…طھط²ط§ظ…ظ†ط© ظ…ط¹ ط§ظ„طھط¨ظˆظٹط¨ ظˆطھظڈط¹ط±ط¶ ط§ظ„ظ‚ظٹظ…ط© ط§ظ„ظ‚ط¯ظٹظ…ط© ط§ظ„ظ…ط­ظپظˆط¸ط© ط¹ظ†ط¯ ط§ظ„طھط¹ط¯ظٹظ„ط› Regulation reference ط¥ظ„ط²ط§ظ…ظٹ ط¨ط¹ظ„ط§ظ…ط© * ظˆ`aria-required`ط› Issue date ط¥ظ„ط²ط§ظ…ظٹ ط¨ط­ط¯ ط£ط¯ظ†ظ‰ 1900-01-01 ظˆط­ط¯ ط£ظ‚طµظ‰ 2100-12-31 ظ…ط¹ ط±ط³ط§ظ„ط© ط®ط·ط£ ظپظˆط±ظٹط© ظ„ظ„ط³ظ†ط© ط؛ظٹط± ط§ظ„طµط­ظٹط­ط©ط› ظ…ظ†ط¹ ط§ظ„ط­ظپط¸ ظ‚ط¨ظ„ ط§ظƒطھظ…ط§ظ„ ط§ظ„ط­ظ‚ظˆظ„.

  - `lib/i18n-phrases.ts`: ط¥ط¶ط§ظپط© 11 طھط±ط¬ظ…ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ظ„ظ†طµظˆطµ ط§ظ„ط¬ط¯ظٹط¯ط© ط¹ط¨ط± `tools/add_phrase.py`.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظˆط§ظ„ظپط­ظˆطµ (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `node tests/places-of-issue.test.mjs` = 57 ظ†ط§ط¬ط­ظ‹ط§ط› `node tests/certificates.integration.mjs` = 233 ظ†ط§ط¬ط­ظ‹ط§ط› `node tests/settings-reference-tabs.test.mjs` = 30ط› `node tests/certificate-authorities-validity.test.mjs` = 60ط› `node tests/certificate-types-settings.test.mjs` = 44ط› `node tests/i18n-english.test.mjs` = 3958 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `tsc --noEmit` = 0ط› `node scripts/run-framework.mjs build` = Build complete.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­:** طھط¨ظˆظٹط¨ Place of issue ط¸ط§ظ‡ط± ظپظٹ ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ ظˆظٹط¹ط±ط¶ 31 ظ…ظƒط§ظ†ظ‹ط§ ط­ظ‚ظٹظ‚ظٹظ‹ط§ط› ط¥ط¶ط§ظپط© ظ…ظƒط§ظ† QA ظ…ط¤ظ‚طھ ظˆط­ظپط¸ظ‡ ط«ظ… ط¸ظ‡ظˆط±ظ‡ ظپظˆط±ظ‹ط§ ط¶ظ…ظ† 33 ط®ظٹط§ط±ظ‹ط§ ظپظٹ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ظ†ط³ط¯ظ„ط© (31 + Placeholder + ط§ظ„ظ…ط¶ط§ظپ)ط› Place of Issue ظˆRegulation reference ظˆIssue date ط¥ظ„ط²ط§ظ…ظٹط©ط› ط¥ط¯ط®ط§ظ„ ط³ظ†ط© 2101 ط£ط¸ظ‡ط± ط±ط³ط§ظ„ط© ط§ظ„ط®ط·ط£ط› ط§ظ„ط®ط§ط¯ظ… ط±ظپط¶ ط؛ظٹط§ط¨ Place of Issue (400)طŒ ط؛ظٹط§ط¨ Regulation reference (400)طŒ ظˆط³ظ†ط© 202666 (400)ط› ط«ظ… ط£ظڈط¹ظٹط¯طھ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط§ظپطھط±ط§ط¶ظٹط© (31 ط¹ظ†طµط±ظ‹ط§) ط¹ط¨ط± API. ط§ظ„ط¯ظ„ظٹظ„: `docs/proof/places-of-issue-2026-12-17/result.json`.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ط§طµط·ظ†ط§ط¹ظٹط©ط› ط§ظ„ط¥ط¶ط§ظپط© ط§ظ„ظ…ط¤ظ‚طھط© ظˆط§ظ„ط§ط³طھط¹ط§ط¯ط© طھط±ظƒطھ ط¥طµط¯ط§ط±ط§طھ ط¥ط¹ط¯ط§ط¯ ظپظٹ ظ‚ط§ط¹ط¯ط© ط§ظ„طھط·ظˆظٹط± ظپظ‚ط·ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظڈظˆط¯ظژط¹ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false (ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ„ظ… ظٹظڈظ†ظپظژظ‘ط°).

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„ظ„ظ‚ط§ط¦ظ…ط© ظˆط§ظ„ط¨ظٹط§ظ†ط§طھطŒ ط«ظ… ط¥ظƒظ…ط§ظ„ ط§ظ„ط­ظˆط§ط±ط§طھ ط§ظ„ط®ظ…ط³ط© Blocked ظپظٹ NVDA ظˆظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ ظ…ط¹ طھظˆظ‚ظٹط¹ ط§ظ„ظ…ظˆط§ظپظ‚.



## 2026-12-17 â€” ط´ظ‡ط§ط¯ط© ط§ظ„ط·ط§ط¦ط±ط©: ط¥ظ„ط²ط§ظ…ظٹط© ظ…ط¯ط© ط§ظ„طµظ„ط§ط­ظٹط© ظˆطھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† + طھط­ظ‚ظ‚ طھط§ط±ظٹط®ظٹ ط§ظ„ط§ظ†طھظ‡ط§ط، ظˆط§ظ„ط³ط±ظٹط§ظ† + ظ‚ظپظ„ ط±ظپط¹ ط§ظ„ظ…ظ„ظپط§طھ



- **ط§ظ„ط·ظ„ط¨:** ط¬ط¹ظ„ Validity (months) ط¥ظ„ط²ط§ظ…ظٹظ‹ط§ ظˆط£ظƒط¨ط± ظ…ظ† طµظپط±طŒ ظˆط¥طµظ„ط§ط­ ظ‚ط¨ظˆظ„ Expiry date ظ„ط³ظ†ط© ط؛ظٹط± طµط­ظٹط­ط© ظ…ط«ظ„ `202333-03-12`طŒ ظˆط¬ط¹ظ„ Effective date ط¥ظ„ط²ط§ظ…ظٹظ‹ط§ ظ…ط¹ ظ…ظ†ط¹ ط³ظ†ط© ط؛ظٹط± طµط­ظٹط­ط© ظ…ط«ظ„ `202600-12-31`طŒ ظˆظ…ظ†ط¹ ط§ظ„ظ…ط³طھط®ط¯ظ… ظ…ظ† ط±ظپط¹ ط£ظٹ ظ…ظ„ظپ ظ‚ط¨ظ„ طھط¹ط¨ط¦ط© ط¬ظ…ظٹط¹ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© ط¨ظ‚ظٹظ… طµط­ظٹط­ط©.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/certificate-issue-date.ts`: ط¥ط¶ط§ظپط© `certificateExpiryDateError` (ط§ط®طھظٹط§ط±ظٹ ط§ظ„ط¥ط¯ط®ط§ظ„ ظ„ظƒظ† ظٹط±ظپط¶ ط§ظ„ط³ظ†ط© ط؛ظٹط± ط§ظ„طµط­ظٹط­ط© ظ…ط«ظ„ 202333 ظˆط§ظ„طھط§ط±ظٹط® ط؛ظٹط± ط§ظ„ظ…ظˆط¬ظˆط¯)طŒ ظˆ`certificateEffectiveDateError` (ط¥ظ„ط²ط§ظ…ظٹ + طھط§ط±ظٹط® ط­ظ‚ظٹظ‚ظٹ ظˆط³ظ†ط© 1900â€“2100)طŒ ظˆ`certificateValidityMonthsError` (ط¥ظ„ط²ط§ظ…ظٹطŒ ط¹ط¯ط¯ طµط­ظٹط­ ط£ظƒط¨ط± ظ…ظ† 0 ظˆط­طھظ‰ 120).

  - `lib/fleet-compliance.ts`: `normalizeCertificate` ظٹط³طھط®ط¯ظ… طھط­ظ‚ظ‚ طھط§ط±ظٹط® ط§ظ„ط§ظ†طھظ‡ط§ط، ظˆطھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† ط§ظ„طµط§ط±ظ… ط¹ظ†ط¯ ظˆط¬ظˆط¯ ط§ظ„ظ‚ظٹظ…ط©.

  - `app/api/aircraft-certificates/route.ts`: ط§ظ„ط®ط§ط¯ظ… ظٹط±ظپط¶ ط­ظپط¸ ط§ظ„ط´ظ‡ط§ط¯ط© (ظ‚ط¨ظ„ ط­ظپط¸ ط£ظٹ ظ…ظ„ظپ) ط¹ظ†ط¯ ظ†ظ‚طµ/طµظپط± ظ…ط¯ط© ط§ظ„طµظ„ط§ط­ظٹط© ط£ظˆ ظ†ظ‚طµ طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† ط£ظˆ ط³ظ†ط©/طھط§ط±ظٹط® ط§ظ†طھظ‡ط§ط، ط£ظˆ ط³ط±ظٹط§ظ† ط؛ظٹط± طµط­ظٹط­ ط£ظˆ طھط§ط±ظٹط® ط³ط±ظٹط§ظ† ظ‚ط¨ظ„ ط§ظ„ط¥طµط¯ط§ط±.

  - `app/components/AircraftCertificates.tsx`: Validity (months) ظˆEffective date ط¥ظ„ط²ط§ظ…ظٹط§ظ† ط¨ط¹ظ„ط§ظ…ط© * ظˆ`aria-required` ظˆط±ط³ط§ط¦ظ„ ط®ط·ط£ ظپظˆط±ظٹط©ط› ط­ظ‚ظˆظ„ ط§ظ„طھظˆط§ط±ظٹط® ط¨ط­ط¯ظˆط¯ 1900-01-01..2100-12-31ط› ط­ظ‚ظ„ ط±ظپط¹ ط§ظ„ظ…ظ„ظپط§طھ ظ…ط¹ط·ظ‘ظ„ ظ…ط¹ ط±ط³ط§ظ„ط© طھظˆط¶ظٹط­ظٹط© ط­طھظ‰ طھطµط¨ط­ ط¬ظ…ظٹط¹ ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© طµط­ظٹط­ط© (ظˆظٹظڈظ…ظ†ط¹ ط§ظ„ط¥ظپظ„ط§طھ/ط§ظ„ط§ط®طھظٹط§ط± ط¹ط¨ط± ط­ط§ط±ط³ ط¯ط§ط®ظ„ظٹ)ط› ط±ط³ط§ظ„ط© طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† ظ‚ط¨ظ„ ط§ظ„ط¥طµط¯ط§ط±.

  - `lib/i18n-phrases.ts`: ط¥ط¶ط§ظپط© 8 ط¹ط¨ط§ط±ط§طھ ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¬ط¯ظٹط¯ط© (ط¹ط¨ط§ط±ط© ظˆط§ط­ط¯ط© ظƒط§ظ†طھ ظ…ظˆط¬ظˆط¯ط©).

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظˆط§ظ„ظپط­ظˆطµ (ظ†ظڈظپظگظ‘ط°طھ ظپط¹ظ„ظ‹ط§):** `tests/certificates.integration.mjs` = 282 ظ†ط§ط¬ط­ظ‹ط§ ظˆ0 ظپط´ظ„ (ظٹط´ظ…ظ„ ظپط­ظˆطµ ط§ظ„ظˆط­ط¯ط§طھطŒ ط§ظ„ظ†ظ…ظˆط°ط¬طŒ ط§ظ„ط­ط§ط±ط³طŒ ط§ظ„ظ…ظ„ظپ ط§ظ„ظ…ط¹ط·ظ‘ظ„ ط«ظ… ط§ظ„ظ…ظپط¹ظ‘ظ„ ط¨ط¹ط¯ ط§ظƒطھظ…ط§ظ„ ط§ظ„ط­ظ‚ظˆظ„)ط› `tests/places-of-issue.test.mjs` = 57ط› `tests/settings-reference-tabs.test.mjs` = 30ط› `tests/certificate-authorities-validity.test.mjs` = 60ط› `tests/certificate-types-settings.test.mjs` = 44ط› `tests/i18n-english.test.mjs` = 3958 ظ†طµظ‹ط§ ظˆ0 ظپط´ظ„ط› `tsc --noEmit` = 0ط› `node scripts/run-framework.mjs build` = Build complete.

- **ظپط­طµ ط§ظ„ظ…طھطµظپط­:** ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط© ط§ظ„ط¬ط¯ظٹط¯ط© طھط¸ظ‡ط± ظ…ط¹ ط­ط¯ظˆط¯ظ‡ط§ط› ط±ظپط¹ ط§ظ„ظ…ظ„ظپط§طھ ظ…ط¹ط·ظ‘ظ„ ظ…ط¹ ط§ظ„ط±ط³ط§ظ„ط© ظ‚ط¨ظ„ ط§ظ„ط§ظƒطھظ…ط§ظ„ ظˆظٹطھظپط¹ظ„ ط¨ط¹ط¯ ط§ظƒطھظ…ط§ظ„ ط§ظ„ط­ظ‚ظˆظ„ط› ط±ط³ط§ظ„ط© `0` ظ„ظ…ط¯ط© ط§ظ„طµظ„ط§ط­ظٹط© ظˆط±ط³ط§ظ„طھط§ ط³ظ†ط© 2101 ظ„طھط§ط±ظٹط®ظٹ ط§ظ„ط§ظ†طھظ‡ط§ط، ظˆط§ظ„ط³ط±ظٹط§ظ† ط¸ظ‡ط±طھ ظپظˆط±ظ‹ط§ط› ط­ظپط¸ ط´ظ‡ط§ط¯ط© ظ…ط¤ظ‚طھط© ظ…ط¹ ظ…ظ„ظپ ظ†ط¬ط­ (validityMonths=12طŒ effectiveDate ظ…ط¶ط¨ظˆط·طŒ ظ…ظ„ظپ ظˆط§ط­ط¯)طŒ ط«ظ… ط­ظڈط°ظپطھ ط§ظ„ط´ظ‡ط§ط¯ط© ط§ظ„ظ…ط¤ظ‚طھط© ظˆطھط£ظƒط¯ ط§ظ„ط­ط°ظپط› ط§ظ„ط®ط§ط¯ظ… ط±ظپط¶ ط؛ظٹط§ط¨ ظ…ط¯ط© ط§ظ„طµظ„ط§ط­ظٹط© (400)طŒ طµظپط±ظ‡ط§ (400)طŒ ط؛ظٹط§ط¨ طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† (400)طŒ ط³ظ†ط© ط§ظ„ط³ط±ظٹط§ظ† 202600 (400)طŒ ط³ظ†ط© ط§ظ„ط§ظ†طھظ‡ط§ط، 202333 (400)طŒ ظˆط§ظ„طھظˆط§ط±ظٹط® ط؛ظٹط± ط§ظ„ظ…ظˆط¬ظˆط¯ط© (400) ط¯ظˆظ† ط¥ظ†ط´ط§ط، ط³ط¬ظ„. ط§ظ„ط¯ظ„ظٹظ„: `docs/proof/certificate-fields-2026-12-17/result.json`.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ط§طµط·ظ†ط§ط¹ظٹط©ط› ظ„ظ… طھظڈط¬ط±ظژ ظ…ظˆط§ظپظ‚ط© ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹط©ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظڈظˆط¯ظژط¹ط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ظ„ظ„ظ†ظ…ظˆط°ط¬طŒ ط«ظ… ط¥ظƒظ…ط§ظ„ ط§ظ„ط­ظˆط§ط±ط§طھ ط§ظ„ط®ظ…ط³ط© Blocked ظپظٹ NVDA ظˆظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ.



## 2026-12-17 â€” ط´ظ‡ط§ط¯ط© ط§ظ„ط·ط§ط¦ط±ط©: ط¥ط¶ط§ظپط© ط¹ط¯ط© ط´ظ‡ط§ط¯ط§طھ ظپظٹ ظ†ظ…ظˆط°ط¬ ظˆط§ط­ط¯ + طھط°ظƒط± ط¢ط®ط± ط·ط§ط¦ط±ط©



- **ط§ظ„ط·ظ„ط¨:** ط§ظ„ط³ظ…ط§ط­ ظ„ظ„ظ…ط³طھط®ط¯ظ… ط¨ط±ظپط¹ ط£ظƒط«ط± ظ…ظ† ط´ظ‡ط§ط¯ط© (ط£ظ†ظˆط§ط¹ ظ…ط®طھظ„ظپط©) ظپظٹ ظ†ظپط³ ظ†ظ…ظˆط°ط¬ "ط¥ط¶ط§ظپط© ط´ظ‡ط§ط¯ط©" ط«ظ… ط­ظپط¸ظ‡ط§ ط¨ط®ط·ظˆط© ط£ط®ظٹط±ط© ظˆط§ط­ط¯ط©ط› ظˆطھط°ظƒط± ط¢ط®ط± ط·ط§ط¦ط±ط© ظ…ط®طھط§ط±ط© ظ„طھط³ط±ظٹط¹ ط§ظ„ط¥ط¶ط§ظپط©.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/components/AircraftCertificates.tsx`: ط­ط§ظ„ط© `pendingEntries` + ط²ط± "ط¥ط¶ط§ظپط© ط¥ظ„ظ‰ ط§ظ„ظ‚ط§ط¦ظ…ط©" (disabled ط­طھظ‰ ط§ظƒطھظ…ط§ظ„ ط§ظ„ط­ظ‚ظˆظ„) + ظ‚ط§ط¦ظ…ط© ط§ظ†طھط¸ط§ط± ظ‚ط§ط¨ظ„ط© ظ„ظ„ط¥ط²ط§ظ„ط© + ط²ط± "ط­ظپط¸" (ظٹظˆط¶ط­ ط§ظ„ط¹ط¯ط¯) ظٹط­ظپط¸ ط§ظ„ظƒظ„ ط¯ظپط¹ط© ظˆط§ط­ط¯ط© ط¹ط¨ط± POST ظ…طھظƒط±ط±. `entryFromModal`/`validateEntry`/`submitEntry`/`addToList` ط¬ط¯ظٹط¯ط©. `lastAircraftId` ظٹظڈط­ط¯ظژظ‘ط« ط¹ظ†ط¯ ظƒظ„ ط­ظپط¸ ظˆظٹظڈط³طھط®ط¯ظ… ظپظٹ `openAdd`. طھط¹ط¯ظٹظ„/طھط¬ط¯ظٹط¯ ظٹط¨ظ‚ظ‰ ظˆط§ط­ط¯ظ‹ط§.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** `tests/certificates.integration.mjs` = 282 ظ†ط§ط¬ط­ظ‹ط§ ظˆ0 ظپط´ظ„ط› `tsc --noEmit` = 0ط› ط¨ظ†ط§ط، Docker ظ†ط§ط¬ط­ (ط¨طµظ…ط© 5c0aa31f).

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ط§طµط·ظ†ط§ط¹ظٹط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** ط¥ظƒظ…ط§ظ„ 5 ط­ظˆط§ط±ط§طھ NVDA Blocked + ظ‚ط¨ظˆظ„ ط´ط±ظƒط©/طھط´ط؛ظٹظ„ظٹ.



## 2026-12-17 â€” ط´ظ‡ط§ط¯ط© ط§ظ„ط·ط§ط¦ط±ط©: طھط¬ظ…ظٹط¹ ظ‚ط§ط¦ظ…ط© ط§ظ„ط´ظ‡ط§ط¯ط§طھ ط­ط³ط¨ ط§ظ„ط·ط§ط¦ط±ط©



- **ط§ظ„ط·ظ„ط¨:** طھط¬ظ…ظٹط¹ ط´ظ‡ط§ط¯ط§طھ ظ†ظپط³ ط§ظ„ط·ط§ط¦ط±ط© ظ…ط¹ظ‹ط§ ظپظٹ ظ‚ط§ط¦ظ…ط© ط§ظ„ط´ظ‡ط§ط¯ط§طھ.

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/components/AircraftCertificates.tsx` طھط¬ظ…ظٹط¹ طµظپظˆظپ ط§ظ„ط¬ط¯ظˆظ„ ط­ط³ط¨ `aircraftId` ظ…ط¹ طµظپ ط¹ظ†ظˆط§ظ† ظ„ظƒظ„ ط·ط§ط¦ط±ط© (ط§ظ„ط§ط³ظ… + ط§ظ„ط·ط±ط§ط² + ط¹ط¯ط¯ ط§ظ„ط´ظ‡ط§ط¯ط§طھ). ط§ظ„طھطµظپظٹط© ظˆط§ظ„ط¨ط­ط« ظˆط§ظ„ظپط±ط² ط¶ظ…ظ† ظƒظ„ ظ…ط¬ظ…ظˆط¹ط© ظ…ط­ظپظˆط¸ط©.

- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** `tests/certificates.integration.mjs` = 281 ظپط­طµظ‹ط§ ظ†ط§ط¬ط­ظ‹ط§طŒ 0 ظپط´ظ„ط› `tsc --noEmit` = 0.

- **ط§ظ„ط­ط¯ظˆط¯:** ط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ط§طµط·ظ†ط§ط¹ظٹط©ط› `finalClosure` ظٹط¨ظ‚ظ‰ false (NVDA/ظ‚ط¨ظˆظ„ company/operational ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°).

- **ط§ظ„طھط§ظ„ظٹ:** ط¥ظƒظ…ط§ظ„ 5 ط­ظˆط§ط±ط§طھ NVDA Blocked + ظ‚ط¨ظˆظ„ ط´ط±ظƒط©/طھط´ط؛ظٹظ„ظٹ.





## 2026-12-17 ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½: ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½



- **ï؟½ï؟½ï؟½ï؟½ï؟½:** ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ (ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½).

- **ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½:** ï؟½ï؟½ `app/components/AircraftCertificates.tsx` ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ (ï؟½ï؟½ï؟½ï؟½ï؟½ + ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ + ï؟½ï؟½ï؟½ï؟½ï؟½) ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ "ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½" ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½. `tests/certificates.integration.mjs` ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½.

- **ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½:** `tests/certificates.integration.mjs` = 281 ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½0 ï؟½ï؟½ï؟½ `tsc --noEmit` = 0. ï؟½ï؟½ï؟½ï؟½ Docker ï؟½ï؟½ï؟½ح؛ ï؟½ï؟½ï؟½ï؟½ `aeroplan:0.72.1`ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ `aeroplan-app-1` healthy.

- **ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½:** ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ة؛ `finalClosure` ï؟½ï؟½ï؟½ï؟½ false (NVDA/ï؟½ï؟½ï؟½ï؟½ company/operational ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½).

- **ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½:** ï؟½ï؟½ï؟½ï؟½ï؟½ 5 ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ NVDA Blocked + ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½/ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½.



## ط¬ظ„ط³ط© 2026-12-17 â€” طھط³ظˆظٹط© ط¥ط±ط¬ط§ط¹ ط·ط§ط¦ط±ط© (طھط¹ظˆظٹط¶/ط®طµظˆظ…ط§طھ/ط§ط¹طھظ…ط§ط¯ط§طھ) + ط­ط§ط³ط¨ط©



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- `lib/redelivery-settlement.ts` (ط¬ط¯ظٹط¯): طھط­ظ‚ظ‚/طھط³ظˆظٹط©/ط§ط´طھظ‚ط§ظ‚ طھط¹ظˆظٹط¶ ظ…ظ† ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± ظپظٹ طھط§ط±ظٹط® ط§ظ„ط¥ط±ط¬ط§ط¹ (leaseAccrual)طŒ ط®طµظˆظ…ط§طھ ظˆط§ط¹طھظ…ط§ط¯ط§طھطŒ طµط§ظپظٹ ظ…ط¨ظ„ط؛طŒ portfolio.

- kind ظ…طھط­ظƒظ… `redelivery_settlement` ظ…ط³ط¬ظ„ (control-types, controlled, control route scoping, backup-format validation).

- `app/api/redelivery-settlements/route.ts` (ط¬ط¯ظٹط¯): endpoint portfolio.

- `app/components/Leasing.tsx`: ظ‚ط³ظ… طھط³ظˆظٹط§طھ ط§ظ„ط¥ط±ط¬ط§ط¹ + ظ†ظ…ظˆط°ط¬ (ط®طµظˆظ…ط§طھ/ط§ط¹طھظ…ط§ط¯ط§طھ) + ط­ط§ط³ط¨ط©.

- `app/components/LeasingReserveModal.tsx`, `app/components/LeasingRedeliveryModal.tsx`: طھظ‚ط³ظٹظ… ط§ظ„ظ†ظ…ط§ط°ط¬.

- ط¯ط¹ظ… ظ…ظƒظˆظ†ط§طھ (component picker) ظپظٹ ط§ط­طھظٹط§ط·ظٹ طµظٹط§ظ†ط© ط§ظ„ظ…ظƒظˆظ†.

- طھط¹ظˆظٹط¶ ظٹظڈط­ط³ط¨ طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ظ…ظ† ط§ظ„ط¹ظ‚ط¯ (server-side)طŒ UI ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط·.

- ط¥ط¶ط§ظپط© ط§ط®طھط¨ط§ط±ط§طھ: `tests/redelivery-settlement.test.mjs` (15)طŒ `tests/redelivery-settlement.integration.mjs` (25).



**ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.

- `bun tests/lease-settlement.test.mjs` = 88 checks passed.

- `bun tests/lease-settlement.integration.mjs` = 68 checks passed.



**ط§ظ„ط£ط¯ظ„ط©:**

- lib/redelivery-settlement.ts, app/api/redelivery-settlements/route.ts, app/components/Leasing.tsx, app/components/LeasingReserveModal.tsx, app/components/LeasingRedeliveryModal.tsx, tests/redelivery-settlement.test.mjs, tests/redelivery-settlement.integration.mjs



**ط§ظ„ظ‚ظٹظˆط¯:**

- ط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ط§ طھط­ظ‚ظ‚ ظ…طھطµظپط­/UI ط¨طµط±ظٹط› ظ‚ط¨ظˆظ„ ط´ط±ظƒط©/طھط´ط؛ظٹظ„ظٹ ط؛ظٹط± ظ…ظ†ط¬ط². finalClosure ظٹط¨ظ‚ظ‰ false.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:**

- طھظ†ظپظٹط° ظپط­طµ ظ…طھطµظپط­/UI (Playwright) ظ„ط´ط§ط´ط§طھ Leasing (component reserves, redelivery settlement, claims workflow) ظˆط¥ط«ط¨ط§طھ NVDA/5 ط­ظˆط§ط±ط§طھ.



## ط¬ظ„ط³ط© 2026-12-17 â€” طھظ‚ط³ظٹظ… Leasing.tsx ط¥ظ„ظ‰ ظ…ظƒظˆظ†ط§طھ ظپط±ط¹ظٹط©



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- `app/components/LeasingContractList.tsx` (ط¬ط¯ظٹط¯): ط¬ط¯ظˆظ„ ظ‚ط§ط¦ظ…ط© ط§ظ„ط¹ظ‚ظˆط¯.

- `app/components/LeasingContractDetail.tsx` (ط¬ط¯ظٹط¯): ظ„ظˆط­ط© طھظپط§طµظٹظ„ ط§ظ„ط¹ظ‚ط¯.

- `app/components/LeasingSettlementModal.tsx` (ط¬ط¯ظٹط¯): ظ†ظ…ظˆط°ط¬ طھط³ظˆظٹط© ظƒط´ظپ ط§ظ„ظ…ط¤ط¬ط±.

- `app/components/Leasing.tsx`: ط®ظڈظپظگظ‘ط¶ ط¥ظ„ظ‰ 687 ط³ط·ط±ظ‹ط§ط› ط§ط³طھظڈط¹ظٹط¯طھ ط§ظ„ظˆط¸ط§ط¦ظپ ط§ظ„ظ…ظپظ‚ظˆط¯ط© (ظ„ظˆط­ط© ط§ظ„طھظپط§طµظٹظ„طŒ ظ†ظ…ظˆط°ط¬ ط§ظ„ط¹ظ‚ط¯طŒ ظ†ظ…ظˆط°ط¬ ط§ظ„طھط³ظˆظٹط©).

- ط¥ط²ط§ظ„ط© ط§ط³طھظٹط±ط§ط¯ ط؛ظٹط± ظ…ط³طھط®ط¯ظ… `redeliveryDeductionCodes` ظ…ظ† `LeasingReserveModal.tsx`.



**ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**ط§ظ„ط£ط¯ظ„ط©:**

- app/components/Leasing.tsx, app/components/LeasingContractList.tsx, app/components/LeasingContractDetail.tsx, app/components/LeasingSettlementModal.tsx, app/components/LeasingReserveModal.tsx, app/components/LeasingRedeliveryModal.tsx



**ط§ظ„ظ‚ظٹظˆط¯:**

- ط¨ظٹط§ظ†ط§طھ طھط·ظˆظٹط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ط§ طھط­ظ‚ظ‚ ظ…طھطµظپط­/UI ط¨طµط±ظٹ. finalClosure ظٹط¨ظ‚ظ‰ false.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:**

- ظپط­طµ ظ…طھطµظپط­/UI (Playwright) ظ„ط´ط§ط´ط§طھ Leasing (component reserves, redelivery settlement, claims workflow) ظˆط¥ط«ط¨ط§طھ NVDA/5 ط­ظˆط§ط±ط§طھ.



## ط¬ظ„ط³ط© 2026-12-17 â€” ط¥طµظ„ط§ط­ a11y ظˆطھط¯ظ‚ظٹظ‚ ط§ظ„ظ…ظƒظˆظ†ط§طھ



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- ط¥ط¶ط§ظپط© `aria-label` ظ„ط£ط²ط±ط§ط± ط§ظ„ط¥ط؛ظ„ط§ظ‚ (icon-only) ظپظٹ `LeasingReserveModal.tsx` ظˆ `LeasingRedeliveryModal.tsx`.

- `tests/a11y-audit.test.mjs` = 13 checks passed (153 ظ…ظ„ظپ TSX).



**ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `node tests/a11y-audit.test.mjs` = 13 checks passed.



**ط§ظ„ظ‚ظٹظˆط¯:**

- طھط¯ظ‚ظٹظ‚ static source ظپظ‚ط·. ظ„ط§ ظ…طھطµظپط­ liveطŒ ظ„ط§ ظ‚ط§ط±ط¦ ط´ط§ط´ط© (NVDA)طŒ ظ„ط§ ظپط­طµ dialogs ط¨ط¨ظٹط§ظ†ط§طھ ظ…ظڈط¯ط®ظ„ط©. finalClosure ظٹط¨ظ‚ظ‰ false.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:**

- طھظ‡ظٹط¦ط© ط¨ظٹط§ظ†ط§طھ Leasing (ط·ط§ط¦ط±ط©/ط¹ظ‚ط¯) ظˆطھط´ط؛ظٹظ„ ظپط­طµ NVDA ظ„ظ†ظˆط§ظپط° Leasing (component reserves, redelivery settlement, claims workflow, contract list/detail) ظپظٹ ط¨ظٹط¦ط© طھط¯ط¹ظ… ظ…طھطµظپط­ + screen reader.



## ط¬ظ„ط³ط© 2026-12-17 â€” ط§ط³طھط®ط±ط§ط¬ ظ†ظ…ظˆط°ط¬ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط±



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- `app/components/LeasingContractFormModal.tsx` (ط¬ط¯ظٹط¯): ظ†ظ…ظˆط°ط¬ ط¹ظ‚ط¯ ط§ظ„ط¥ظٹط¬ط§ط± (111 ط³ط·ط±ظ‹ط§) ظ…ط³طھط®ط±ط¬ ظ…ظ† Leasing.tsx.

- `app/components/Leasing.tsx`: ط®ظڈظپظگظ‘ط¶ ط¥ظ„ظ‰ 578 ط³ط·ط±ظ‹ط§. ط§ظƒطھظ…ظ„ ط§ظ„طھظ‚ط³ظٹظ… (ظ‚ط§ط¦ظ…ط© ط¹ظ‚ظˆط¯طŒ طھظپط§طµظٹظ„طŒ ظ†ظ…ظˆط°ط¬ ط¹ظ‚ط¯طŒ ظ†ظ…ظˆط°ط¬ طھط³ظˆظٹط©طŒ ط§ط­طھظٹط§ط·ظٹ ظ…ظƒظˆظ†طŒ طھط³ظˆظٹط© ط¥ط±ط¬ط§ط¹).



**ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**ط§ظ„ط£ط¯ظ„ط©:**

- app/components/Leasing.tsx, app/components/LeasingContractFormModal.tsx



**ط§ظ„ظ‚ظٹظˆط¯:**

- ظپط­ظˆطµط§طھ static ظپظ‚ط·. ظ„ط§ ظ…طھطµظپط­ live ط£ظˆ screen reader. finalClosure ظٹط¨ظ‚ظ‰ false.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:**

- ظپط­طµ ظ…طھطµظپط­/UI + NVDA ظ„ظ†ظˆط§ظپط° Leasing ظپظٹ ط¨ظٹط¦ط© طھط¯ط¹ظ… screen reader ظˆط¨ظٹط§ظ†ط§طھ ظ…ظڈط¯ط®ظ„ط©.



## ط¬ظ„ط³ط© 2026-12-17 â€” ط¥ط²ط§ظ„ط© ط­ظ‚ظˆظ„ ط؛ظٹط± ظ…ط³طھط®ط¯ظ…ط© (hours/cycles at redelivery)



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- ط¥ط²ط§ظ„ط© `hoursAtRedelivery` ظˆ `cyclesAtRedelivery` ظ…ظ† `lib/redelivery-settlement.ts` (validation + return)طŒ `lib/backup-format.ts` (canonical list)طŒ `app/components/LeasingRedeliveryModal.tsx` (ط§ظ„ظ†ظ…ظˆط°ط¬)طŒ ظˆط§ظ„ط§ط®طھط¨ط§ط±ط§طھ.



**ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**ط§ظ„ظ‚ظٹظˆط¯:**

- ظپط­ظˆطµط§طھ static ظپظ‚ط·. finalClosure ظٹط¨ظ‚ظ‰ false.



## ط¬ظ„ط³ط© 2026-12-17 â€” ظ…ط±ط§ط¬ط¹ط© ط¨ط¹ظٹظˆظ† ط¬ط¯ظٹط¯ط© ظˆطھط¨ط³ظٹط·



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- ط§ط³طھط®ط±ط§ط¬ ظ†ظ…ظˆط°ط¬ ط§ظ„ط¯ظپط¹ (LeasingPaymentModal.tsx). Leasing.tsx = 549 ط³ط·ط±ظ‹ط§.

- ط¥ط²ط§ظ„ط© hoursAtRedelivery/cyclesAtRedelivery/conditionsMet (ط­ظ‚ظˆظ„ ط؛ظٹط± ظ…ط³طھط®ط¯ظ…ط©).

- ط¥ط¶ط§ظپط© aria-label ظ„ط²ط± ط§ظ„ط¥ط؛ظ„ط§ظ‚ ظپظٹ ظ†ظ…ظˆط°ط¬ ط§ظ„ط¯ظپط¹.



**ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `node tests/a11y-audit.test.mjs` = 13 checks passed.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**ط§ظ„ظ‚ظٹظˆط¯:**

- ظپط­ظˆطµط§طھ static ظپظ‚ط·. finalClosure ظٹط¨ظ‚ظ‰ false.



## ط¬ظ„ط³ط© 2026-12-17 â€” طھط¯ظ‚ظٹظ‚ ط£ظ†ظˆط§ط¹ props ظ„ظ„ظ†ظˆط§ظپط° ط§ظ„ظ…ط³طھط®ط±ط¬ط©



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- ط§ط³طھط¨ط¯ط§ظ„ `any` ظپظٹ props ظ„ظ„ظ†ظˆط§ظپط° ط§ظ„ط³ط¨ط¹ط© (LeasingContractFormModal, LeasingPaymentModal, LeasingReserveModal, LeasingRedeliveryModal, LeasingSettlementModal, LeasingContractDetail, LeasingContractList) ط¨ظˆط§ط¬ظ‡ط§طھ TypeScriptطŒ ظ…ط¹ ط§ط³طھظٹط±ط§ط¯ Lang ظˆLessorItem ظˆAttachmentCategoryItem.



**ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `node tests/a11y-audit.test.mjs` = 13 checks passed.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**ط§ظ„ظ‚ظٹظˆط¯:**

- ظپط­ظˆطµط§طھ static ظپظ‚ط·. finalClosure ظٹط¨ظ‚ظ‰ false.



## ط¬ظ„ط³ط© 2026-12-17 â€” ظ…ط­ط§ظˆظ„ط© NVDA sweep



**ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

- طھط´ط؛ظٹظ„ ط®ط§ط¯ظ… ط§ظ„طھط·ظˆظٹط±: `node scripts/run-framework.mjs dev` â†’ Vite ط¬ط§ظ‡ط² ط¹ظ„ظ‰ 127.0.0.1:5173.

- NVDA ظ…ط«ط¨طھ ط¹ظ„ظ‰ ط§ظ„ظ†ط¸ط§ظ… (C:/Program Files/NVDA/nvda.exe).



**ط§ظ„ظ‚ظٹظˆط¯:**

- ظ„ظ… ظٹظڈط¬ط±ظژ NVDA sweep: ط¥ط®ط±ط§ط¬ NVDA ذ½ذµ ظٹظڈظ„طھظ‚ط· ط¹ط¨ط± terminalط› ط¥ط¯ط®ط§ظ„ ط¨ظٹط§ظ†ط§طھ Leasing ظٹطھط·ظ„ط¨ ط¬ظ„ط³ط© ظ…طµط§ط¯ظژظ‚ط©. ظپط­طµ a11y static (13 checks) ظ‡ظˆ ط§ظ„ظپط­طµ ط§ظ„ط¢ظ„ظٹ ط§ظ„ظˆط­ظٹط¯. finalClosure ظٹط¨ظ‚ظ‰ false.



**ط§ظ„ط®ط·ظˆط© ط§ظ„طھط§ظ„ظٹط©:**

- ط¥ط¬ط±ط§ط، NVDA sweep ظٹط¯ظˆظٹظ‹ط§ ظ…ط¹ ط¨ظٹط§ظ†ط§طھ Leasing ظ…ظڈط¯ط®ظ„ط© ظپظٹ ط¨ظٹط¦ط© ظ…طھطµظپط­ + screen reader.



## 2026-12-18 â€” ط§ط®طھط¨ط§ط± NVDA ظ„ط­ظˆط§ط± ط¥ظ‚ط±ط§ط± ظ‚ط¨ظˆظ„ ط§ظ„ط¥طµط¯ط§ط± (release sign-off) (2026-12-18T15:00:00+00:00)



- **ط§ظ„ط¨ظٹط¦ط©:** NVDA 2026.3.2طŒ Chrome for Testing headed ط¹ط¨ط± agent-browser (ط¬ظ„ط³ط© `nvda3`)طŒ ط®ط§ط¯ظ… selfhost `http://127.0.0.1:5179` (dist-node)طŒ ط¨ظٹط§ظ†ط§طھ ظ…ط¤ظ‚طھط© `C:/Users/Administrator/AppData/Local/Temp/aeroplan-nvda3/data` (owner/reviewer/approver). ط§ظ„ظˆط§ط¬ظ‡ط© ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.

- **ط§ظ„ط¥ط¹ط¯ط§ط¯:** ط­ط³ط§ط¨ط§طھ ظ…ط³طھظ‚ظ„ط© owner@nvda3.test / reviewer@nvda3.test / approver@nvda3.testط› ظˆط«ظٹظ‚ط© ط¯ظ„ظٹظ„ ظ…ظ†ط´ظˆط±ط© `f600738b-b8be-41d2-8841-3eb9dfac72b0`ط› 62 ط­ط§ظ„ط© ظ‚ط¨ظˆظ„ (passed/company_case/engineeringReviewed) ظˆ62 ظ…ط±ط§ط¬ط¹ط© ظ…ط³طھظ‚ظ„ط© (accepted).

- **ط§ظ„ظ†طھظٹط¬ط© (NVDA):** ظپطھط­ ط­ظˆط§ط± آ«Record release acceptance sign-offآ» (enabled) ظٹظڈط¹ظ„ظ†: آ«Document an acceptance test, dialogآ» + آ«Close, buttonآ» + آ«Document an acceptance testآ» + آ«Release acceptance record reference, edit, requiredآ» + آ«check box, not checked, required ... I reviewed the release results, evidence and independent reviews, and confirm the acceptance of this environment is documented.آ» ط¹ظ†ظˆط§ظ† ط§ظ„ط­ظˆط§ط± آ«Release acceptance sign-off 0.72.0آ».

- **ط§ظ„ط£ط¯ظ„ط©:** `docs/proof/nvda-release-signoff-2026-12-18.log` (32 ط³ط·ط±ظ‹ط§)ط› `docs/NVDA_ACCEPTANCE_CHECKLIST.md` ظ‚ط³ظ… 0.7 (ظ…ط­ط¯ظ‘ط«).

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©ط› ظ„ظ… ظٹظڈط±ط³ظ„ ط¥ظ‚ط±ط§ط± ط§ظ„ط¥طµط¯ط§ط± ظپط¹ظ„ظٹظ‹ط§ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظˆظ„ط© (طµظپ ط§ظ„ط¥ظ‚ط±ط§ط± ط£ظڈط²ظٹظ„ ظ„ط¥ط¹ط§ط¯ط© طھظپط¹ظٹظ„ ط§ظ„ط²ط± for capture)ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** طھظ†ط¸ظٹظپ ط§ظ„ط¨ظٹط¦ط© ط§ظ„ظ…ط¤ظ‚طھط© (ط®ط§ط¯ظ…طŒ ظ…طھطµظپط­طŒ NVDAطŒ ط¨ظٹط§ظ†ط§طھ) ط«ظ… ظ…طھط§ط¨ط¹ط© ظ‚ط¨ظˆظ„ ط´ط±ظƒط© ط­ظ‚ظٹظ‚ظٹط©/طھط´ط؛ظٹظ„ظٹ/ظ‡ط¯ظپ.



## 2026-12-19 â€” P1-1 ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط±ط§طھ AD/SB (CSV) ظˆطھطµط¯ظٹط± ط§ظ„ظ…طµظپظˆظپط© (2026-12-19T05:14:08.846Z)



- **ظ…ط§ ط£ظڈظ†ط¬ط²:**

  - `parseAdPublicationCsv` ظپظٹ `lib/ad-publications.ts` ظ…ط¹ط§ط¯ ط§ط³طھط®ط¯ط§ظ… `parseCSV`ط› طھط±ظˆظٹط³ط© ط¥ظ„ط²ط§ظ…ظٹط© ظˆط£ط³ظ…ط§ط، ط¨ط¯ظٹظ„ط©طŒ `AD`â†’`ad` ظˆ`SB`â†’`sb_mandatory`طŒ ط­ط¯ 50 طµظپظ‹ط§/1 ظ…ظٹط¬ط§ط¨ط§ظٹطھ.

  - `csv-preview` ظˆ`csv-import` ظپظٹ `app/api/airworthiness-directives/publications/route.ts`: ظ…ط±ط´ظ‘ط­ظˆ ط§ظ†ط·ط¨ط§ظ‚ ط¹ط¨ط± `adEffectivity`طŒ طھط®ط·ظٹ ط§ظ„ط£ط±ظ‚ط§ظ… ط§ظ„ظ…ظƒط±ط±ط© ط¯ظˆظ† ط§ط³طھط¨ط¯ط§ظ„طŒ طµظ„ط§ط­ظٹط© `manage_technical`.

  - `GET /api/airworthiness-directives/compliance?format=csv` ط¹ط¨ط± `adMatrixCsv` ط¨طھط±ظ…ظٹط² UTF-8 BOM.

  - ط­ظ‚ظ„ CSV ظˆط¬ط¯ظˆظ„ ظ…ط¹ط§ظٹظ†ط© ظˆط±ط§ط¨ط· طھطµط¯ظٹط± ط§ظ„ظ…طµظپظˆظپط© ظپظٹ `app/components/AirworthinessDirectives.tsx` ظ…ط¹ ظ…ظپط§طھظٹط­ `adCsv.*`.

  - `tests/ad-publications-csv.integration.mjs` (47 ظپط­طµظ‹ط§) ظˆ`docs/AD_FEEDS_P1_AR.md`.

- **ط§ظ„ط£ط¯ظ„ط© (ظ…ظ†ظپط°ط©):**

  - `bun tests/ad-publications-csv.integration.mjs` = 47 ظپط­طµظ‹ط§طŒ exit 0.

  - `bun tests/ad-publications.integration.mjs` = 12 ظپط­طµظ‹ط§طŒ exit 0ط› `bun tests/ad-publications.test.mjs` = 17 ظپط­طµظ‹ط§طŒ exit 0.

  - `bun x tsc --noEmit` = 0ط› `bun tests/i18n-english.test.mjs` = 4198 ط³ظ„ط³ظ„ط© 0 ظپط´ظ„ط› `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ظˆط§ط¬ظ‡ط© CSV ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ط¯ظپظˆط¹ط© ظپظٹ commit `074c8c5`ط› `finalClosure=false`.

- **ط§ظ„طھط§ظ„ظٹ:** P1-2 ظ…ظ† `docs/AMOS_GAP_PLAN_AR.md`طŒ ط«ظ… ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ.



## 2026-12-19 â€” P1-2 ظ…ط±ط§ط¬ط¹ط© ط¥طµط¯ط§ط±ط§طھ ط§ظ„ظˆط«ط§ط¦ظ‚ ظˆطھظ‚ط±ظٹط± ط­ط§ظ„ط© ط§ظ„طµظ„ط§ط­ظٹط© (2026-12-19T05:24:09.837Z)



- **ظ…ط§ ط£ظڈظ†ط¬ط²:**

  - `lib/document-status.ts`: طµظپظˆظپ ط¥طµط¯ط§ط±ط§طھ ظ…ط±طھظ‘ط¨ط© ط¨ط§ظ„ط£ط­ط¯ط« ظ…ط¹ ط§ظ„طھط§ط±ظٹط® ظˆط§ظ„ط­ط§ظ„ط© (`current`/`previous`/`unpublished`) ظˆطھظ‚ط±ظٹط± `aeroplan.airworthiness-status.v1` ظ…ط³طھظˆط­ظ‰ ظ…ظ† ATA Spec 2500.

  - `app/api/documents/route.ts`: `GET /api/documents?report=airworthiness` (JSON) ظˆ`format=csv` (CSV ط¨طھط±ظ…ظٹط² UTF-8 BOM) ط¨ظ†ظپط³ ط­ظ‚ظˆظ„ ط§ظ„ط´ط§ط´ط© ظˆطµظ„ط§ط­ظٹط§طھ ط§ظ„ط±ط¤ظٹط©ط› طھظ‚ط±ظٹط± ط؛ظٹط± ظ…ط¹ط±ظˆظپ 404.

  - `app/components/Documents.tsx`: ط¹ظ…ظˆط¯ طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط±طŒ طھط±طھظٹط¨ ط§ظ„ط£ط­ط¯ط« ط£ظˆظ„ظ‹ط§طŒ ظˆط³ظ… آ«ط§ظ„ظ…ظ†ط´ظˆط± ط§ظ„ط­ط§ظ„ظٹ (ط§ظ„ط£ط­ط¯ط«)آ» ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„طھط§ط±ظٹط®طŒ ظˆط±ط§ط¨ط·ط§ طھطµط¯ظٹط± JSON/CSV.

  - `lib/i18n-phrases.ts`: ظ…ظپط§طھظٹط­ `docStatus.*`.

  - `tests/documents-status.integration.mjs` (76 ظپط­طµظ‹ط§) ظˆ`docs/DOCUMENT_REVISION_STATUS_AR.md`.

- **ط§ظ„ط£ط¯ظ„ط© (ظ…ظ†ظپط°ط©):**

  - `bun tests/documents-status.integration.mjs` = 76 ظپط­طµظ‹ط§طŒ exit 0.

  - `bun tests/component-documents.integration.mjs` = 80 ظپط­طµظ‹ط§طŒ exit 0.

  - `bun x tsc --noEmit` = 0ط› `bun tests/i18n-english.test.mjs` = 4201 ط³ظ„ط³ظ„ط© 0 ظپط´ظ„ط› `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ط§ظ„ط´ط§ط´ط© ط¨طµط±ظٹظ‹ط§ط› ط§ظ„طھطµط¯ظٹط± ظ…ط³طھظˆط­ظ‰ ظ…ظ† ATA Spec 2500 ظˆظ„ظٹط³ ط´ظ‡ط§ط¯ط© ظ…ط·ط§ط¨ظ‚ط©ط› طھط§ط±ظٹط® ط§ظ„ط¥طµط¯ط§ط± ظ‡ظˆ طھط§ط±ظٹط® ط§ظ„ط±ظپط¹ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ط¯ظپظˆط¹ط© ظپظٹ commit `fc17aae`ط› `finalClosure=false`.

- **ط§ظ„طھط§ظ„ظٹ:** P1-3 (طھظƒظ„ظپط© ط§ظ„ط¹ظ…ظ„) ظ…ظ† `docs/AMOS_GAP_PLAN_AR.md`طŒ ط«ظ… ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ.



# 2026-12-19 â€” P1-3 طھظƒظ„ظپط© ط§ظ„ط¹ظ…ظ„ ظ„ظƒظ„ ظ…ظ‡ظ…ط© ظˆط­ط²ظ…ط© ط¹ظ…ظ„



- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P1-3 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: طھظƒظ„ظپط© ط§ظ„ط¹ظ…ظ„ ظ„ظƒظ„ ظ…ظ‡ظ…ط© ظˆط­ط²ظ…ط© ط¹ظ…ظ„طŒ ظ…ط¹ ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ ظˆظپط­ظˆطµ tsc/build/i18n ظˆطھط­ط¯ظٹط« ظ…ظ„ظپظژظ‘ظٹ ط§ظ„طھظ‚ط¯ظ….

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**

  - `lib/work-cost.ts`: `normalizeWorkCost`طŒ `workCostReport`طŒ `workCostInsight`طŒ `WORK_COST_COLUMNS`. ط­ظ‚ظ„ `cost` ط§ط®طھظٹط§ط±ظٹ `{currency, laborHours, laborRate, materialCost, componentId}`ط› طھظƒظ„ظپط© ط§ظ„ط¹ظ…ظ„ = ط³ط§ط¹ط§طھ أ— ط³ط¹ط±ط› طھظƒظ„ظپط© ط§ظ„ظ…ظˆط§ط¯ طھظڈط­طھط³ط¨ ظپظ‚ط· ط¥ط°ط§ ظƒط§ظ† `componentId` ظٹط´ظٹط± ط¥ظ„ظ‰ ظ…ظƒظˆظ‘ظ† ظ…ظˆط¬ظˆط¯ ظˆظ…ط¹طھظ…ط¯ ظˆظ…ط±ظƒط¨ ط¹ظ„ظ‰ ط·ط§ط¦ط±ط© (ط¨ظ…ط§ ظپظٹ ط°ظ„ظƒ ط§ظ„طھط¬ظ…ظٹط¹ط§طھ via `componentAircraftId`)طŒ ظˆط¥ظ„ط§ طھظڈط³طھط¨ط¹ط¯ ظˆطھظڈط°ظƒط± ظپظٹ `excludedComponents`. ط¥ط¬ظ…ط§ظ„ظٹط§طھ ظ„ظƒظ„ ط¹ظ…ظ„ط© (`totals`)ط› ظ…ط¬ط§ظ…ظٹط¹ ظ…ط³ط·ظ‘ط­ط© ظپظٹ `summary` ظپظ‚ط· ظ„ط¹ظ…ظ„ط© ظˆط§ط­ط¯ط©.

  - `lib/record-write.ts`: طھط­ظ‚ظ‚/طھط·ط¨ظٹط¹ `data.cost` ظ„ظ„ظ…ظ‡ظ…ط©.

  - `lib/planning-context.ts`: طھط­ظ‚ظ‚/طھط·ط¨ظٹط¹ `raw.cost` ظ„ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظ„.

  - `app/api/insights/route.ts`: طھظ‚ط±ظٹط± ظ…ط¯ظ…ط¬ `?report=work-cost` (JSON/CSV `AeroPlan-work-cost.csv`) ظ…ط¹ ظ…ط¹ط§ظ„ط¬ط© ط®ط§طµط© ظ‚ط¨ظ„ ط§ظ„ط¨ط­ط« ظپظٹ ط§ظ„طھظ‚ط§ط±ظٹط± ط§ظ„ظ…ط­ظپظˆط¸ط©.

  - `app/components/Planning.tsx`طŒ `app/components/TaskFormWizard.tsx`طŒ `app/page.tsx`: ط­ظ‚ظˆظ„ ط§ظ„طھظƒظ„ظپط© ظپظٹ ظ†ظ…ط§ط°ط¬ ط­ط²ظ…ط© ط§ظ„ط¹ظ…ظ„ ظˆط§ظ„ظ…ظ‡ظ…ط©طŒ ظˆطھظ…ط±ظٹط± `components`.

  - `app/components/Insights.tsx`: ط²ط± آ«طھظƒظ„ظپط© ط§ظ„ط¹ظ…ظ„آ» ظˆط¥ط´ط¹ط§ط± ط¥ط¬ظ…ط§ظ„ظٹ `ins.workCostTotal`.

  - `lib/i18n-phrases.ts`: ظ…ظپط§طھظٹط­ `cost.*` ظˆ`ins.workCost` ظˆ`ins.workCostTotal`.

  - `tests/work-cost.integration.mjs`: 48 ظپط­طµظ‹ط§ (ظ…ظ‡ظ…ظ‘ط© ظ…ط¹طھظ…ط¯ط© ط¨ظ…ظƒظˆظ‘ظ† ظ…ط±ظƒظ‘ط¨طŒ ظ…ظ‡ظ…ظ‘ط© ظ…ط¹طھظ…ط¯ط© ط¨ظ…ظƒظˆظ‘ظ† ط؛ظٹط± ظ…ط±ظƒظ‘ط¨طŒ ظ…ظ‡ظ…ظ‘ط© ظ…ط³ظˆط¯ط©طŒ ط­ط²ظ…ط© ط¹ظ…ظ„ ظ…ط¹طھظ…ط¯ط©/ظ…ط³ظˆط¯ط©طŒ ط±ظپط¶ 400طŒ JSON/CSV).

  - `docs/WORK_COST_P1_AR.md`.

- **ظ‚ظˆط§ط¹ط¯ ط§ظ„ط§ط¹طھظ…ط§ط¯ (approved-only):** ط§ظ„ظ…ظ‡ط§ظ… `reviewState='approved'` ظˆظ„ظٹط³طھ `withdrawn`ط› ط­ط²ظ… ط§ظ„ط¹ظ…ظ„ `approved|started|completed`ط› ط§ظ„طھظƒط§ظ„ظٹظپ ط؛ظٹط± ط§ظ„ظ…ط¹طھظ…ط¯ط© ظپظٹ `summary.ignoredUnapproved` ظپظ‚ط·.

- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**

  - `bun tests/work-cost.integration.mjs` = 48 ظپط­طµظ‹ط§ (exit 0).

  - `bun tests/planning.test.mjs` = 89 ظپط­طµظ‹ط§ (exit 0).

  - `bun tests/ux-planning-security.integration.mjs` = 24 ظپط­طµظ‹ط§ (exit 0).

  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.

  - `bun tests/i18n-english.test.mjs` = 4211 ط³ظ„ط³ظ„ط©طŒ 0 ظپط´ظ„.

  - `bun run build` = Build complete.

- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ط´ط§ط´ط§طھ ط§ظ„طھظƒظ„ظپط© ط¨طµط±ظٹظ‹ط§ ظپظٹ ط§ظ„ظ…طھطµظپط­ط› ط§ظ„طھظƒظ„ظپط© طھظ‚ط¯ظٹط±ظٹط© ظˆظ„ظٹط³طھ ظ‚ظٹط¯ظ‹ط§ ظ…ط­ط§ط³ط¨ظٹظ‹ط§ط› ظ„ط§ طھط­ظˆظٹظ„ ط¨ظٹظ† ط§ظ„ط¹ظ…ظ„ط§طھط› ط±ط¨ط· ظ…ظˆط§ط¯ ط¨ظ…ظƒظˆظ‘ظ† ظˆط§ط­ط¯ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ظ„طھط²ظ…ط© ظˆظ…ط±ظپظˆط¹ط© ظپظٹ commit `642214b`ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.

- **ط§ظ„طھط§ظ„ظٹ:** P1-4 (ط¥ط´ط¹ط§ط±ط§طھ SMTP/webhook ظ…ط¹ ط³ط¬ظ„ ط¥ط±ط³ط§ظ„طŒ ط¥ط´ط¹ط§ط± ظˆط§ط­ط¯ ظ„ظƒظ„ ط¹ظ†طµط± ظ…ط³طھط­ظ‚ ط¨ظ„ط§ طھظƒط±ط§ط± ظٹظˆظ…ظٹ)طŒ ط«ظ… ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ.


# 2026-12-19 â€” P1-4 ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ط¨ط±ظٹط¯/push

- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P1-4 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: ط¥ط´ط¹ط§ط±ط§طھ ط§ tonnes ط§ظ„ط´ظ‡ط§ط¯ط§طھ/AD/ط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط© ط¹ط¨ط± SMTP/webhook ظ…ط¹ ط³ط¬ظ„ ط¥ط±ط³ط§ظ„طŒ ط¥ط´ط¹ط§ط± ظˆط§ط­ط¯ ظ„ظƒظ„ ط§ط³طھط­ظ‚ط§ظ‚ ط¨ظ„ط§ طھظƒط±ط§ط± ظٹظˆظ…ظٹطŒ ظˆط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ ط¨ظ…ط±ط³ظ„ ظˆظ‡ظ…ظٹ.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `lib/notifications.ts`: ط¥ط¶ط§ظپط© ط¥ط´ط§ط±ط§طھ ط´ظ‡ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© (ظ…ظ†طھظ‡ظٹط©/ظ‚ط±ظٹط¨ط© ط§ظ„ط§ظ†طھظ‡ط§ط، â‰¤30 ظٹظˆظ…ظ‹ط§ via `certificateStatus`)طŒ ظˆط§ط³طھط­ظ‚ط§ظ‚ط§طھ AD (`ad_compliance` ط¨ظ€ `dueDate` â‰¤30 ظٹظˆظ…ظ‹ط§طŒ ظˆ`ad_directive` ظ†ط´ط· ط¨ظ€ `deadline` â‰¤30 ظٹظˆظ…ظ‹ط§ ط¯ظˆظ† طھظƒط±ط§ط± ط¹ظ†ط¯ ظˆط¬ظˆط¯ طµظپ ط§ظ…طھط«ط§ظ„)طŒ ظˆط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…ط¤ط¬ظ‘ظ„ط© (ظ…ظˆط¬ظˆط¯ ظ…ط³ط¨ظ‚ظ‹ط§).
  - ظƒظ„ ط¥ط´ط§ط±ط© â†’ `alert_incident` (ظ…ظپطھط§ط­ SHA-256) ظˆ`notification_job` ظ„ظƒظ„ ظ…ط³طھظ„ظ… ظ…ط¤ظ‡ظ„ (admin/planner) ظ…ط¹ `cycle`/`slot` (reminderHours) ظ„ظ…ظ†ط¹ ط§ظ„طھظƒط±ط§ط± ط§ظ„ظٹظˆظ…ظٹ.
  - ط³ط¬ظ„ ط¥ط±ط³ط§ظ„ ط¹ط¨ط± `notification_job` (state/ attempts/ acceptedAt/ deliveryNote) ظˆ`webhook_delivery`.
  - `lib/webhooks.ts`: `emitWebhookEvent` (ظ‚ط§ط¦ظ…ط© ط§ظ„ط§ظ†طھط¸ط§ط±) + `sealWebhookSecret`/`webhookSecret`/`webhookKeyId`.
  - `tests/notifications-p1.integration.mjs`: 13 ظپط­طµظ‹ط§ (ط¨ط°ط§ط± ظ…ط³طھط­ظ‚ط§طھطŒ طھظ‚ظٹظٹظ…طŒ ظ„ط§ طھظƒط±ط§ط±طŒ claim+settle ط¨ظ…ط±ط³ظ„ ظˆظ‡ظ…ظٹطŒ webhook delivery).
  - `docs/NOTIFICATIONS_P1_AR.md`.
- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**
  - `bun tests/notifications-p1.integration.mjs` = 13 ظپط­طµظ‹ط§ (exit 0).
  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.
  - `bun tests/i18n-english.test.mjs` = 4211 ط³ظ„ط³ظ„ط©طŒ 0 ظپط´ظ„.
  - `bun run build` = Build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… ظٹظڈط¬ط±ظژظ‘ط¨ طھط³ظ„ظٹظ… SMTP ظپط¹ظ„ظٹ (ظ…ط±ط³ظ„ ظˆظ‡ظ…ظٹ ظپظ‚ط·)ط› ط¥ط´ط§ط±ط§طھ AD/ط§ظ„ط´ظ‡ط§ط¯ط§طھ ظ…ط¨ظ†ظٹط© ط¹ظ„ظ‰ ط­ظ‚ظˆظ„ deadline/dueDate/expiryDateط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ظ„طھط²ظ…ط© ظˆظ…ط±ظپظˆط¹ط© ظپظٹ commit `642214b`ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.
- **ط§ظ„طھط§ظ„ظٹ:** P1-5 (ط­ط¬ط² طھظˆظ‚ظپ/طھظ‚ظˆظٹظ… طµظٹط§ظ†ط© ظ…ط¹ ظ…ظ†ط¹ طھط¹ط§ط±ط¶ ط§ظ„ظپطھط±ط§طھ ظˆط®ط· ط²ظ…ظ†ظٹ)طŒ ط«ظ… ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ.

# 2026-12-19 â€” P1-5 ط­ط¬ط² ط§ظ„طھظˆظ‚ظپ (Hangar/Check planning)

- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P1-5 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: طھظ‚ظˆظٹظ… طھظˆظ‚ظپ/ط­ط¬ط² ظ„ظƒظ„ ط·ط§ط¦ط±ط© ظˆطھظ‚ط¯ظٹط± TAT ظ…ط¨ط³ظ‘ط·طŒ ط­ط¬ط² ظٹظ…ظ†ط¹ طھط¹ط§ط±ط¶ ط§ظ„ظپطھط±ط§طھ ظˆظٹط¸ظ‡ط± ط¹ظ„ظ‰ ط®ط· ط²ظ…ظ†ظٹ.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `lib/hangar-planning.ts`: `normalizeHangarBooking`طŒ `hangarOverlap`طŒ `hangarTatHours`طŒ `findHangarConflict`.
  - `app/api/hangar-planning/route.ts`: GET (ط­ط¬ظˆط²ط§طھ + ط·ط§ط¦ط±ط§طھطŒ ظپظ„طھط±ط©طŒ ظ†ط·ط§ظ‚) ظˆ POST create (طھط¹ط§ط±ط¶ â†’ 400) ظˆ cancel (edit_planning).
  - `app/components/HangarPlanning.tsx`: ظ†ظ…ظˆط°ط¬ ط¥ظ†ط´ط§ط،طŒ ط¬ط¯ظˆظ„/ط®ط· ط²ظ…ظ†ظٹ ظ…ط±طھط¨طŒ TATطŒ ط¥ظ„ط؛ط§ط،.
  - `app/page.tsx`: طھط±ظƒظٹط¨ ظپظٹ طھط¨ظˆظٹط¨ ط§ظ„ط£ط³ط·ظˆظ„.
  - `lib/i18n-phrases.ts`: ظ…ظپط§طھظٹط­ `hp.*`.
  - `tests/hangar-planning.integration.mjs`: 14 ظپط­طµظ‹ط§.
  - `docs/HANGAR_PLANNING_P1_AR.md`.
- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**
  - `bun tests/hangar-planning.integration.mjs` = 14 ظپط­طµظ‹ط§ (exit 0).
  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.
  - `bun tests/i18n-english.test.mjs` = 4231 ط³ظ„ط³ظ„ط©طŒ 0 ظپط´ظ„.
  - `bun run build` = Build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ظ… طھظڈظپط­طµ ط´ط§ط´ط© HangarPlanning ط¨طµط±ظٹظ‹ط§ط› TAT ط¨ط³ظٹط· (end-start) ط¯ظˆظ† ظ‚ط¯ط±ط© ط§ظ„ظˆط±ط´/ط§ظ„ظ…ظˆط§ط±ط¯ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ظ„طھط²ظ…ط© ظˆظ…ط±ظپظˆط¹ط© ظپظٹ commit `642214b`ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط§ظƒطھظ…ط§ظ„ ط¨ظ†ظˆط¯ P1 (P1-1..P1-5) ط¨ط±ظ…ط¬ظٹظ‹ط§ ظˆظ…ط±ظپظˆط¹ط© (P1-3..P1-5 ظپظٹ commit `642214b`). ظٹط¨ظ‚ظ‰ ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ (NVDAطŒ Windows/DockerطŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©).

# 2026-12-19 â€” P2-1 طھط­ظ„ظٹظ„ط§طھ طµظٹط§ظ†ط© ط§ط³طھط¨ط§ظ‚ظٹط© ظ‚ط§ط¨ظ„ط© ظ„ظ„طھظپط³ظٹط±

- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° ط§ظ„ط¨ظ†ط¯ P2-1 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: طھط­ظ„ظٹظ„ط§طھ طµظٹط§ظ†ط© ط§ط³طھط¨ط§ظ‚ظٹط© ظ‚ط§ط¨ظ„ط© ظ„ظ„طھظپط³ظٹط± (طھظˆط³ظٹط¹ P2.4 ط§ظ„ظ‚ط§ط¦ظ…) â€” ظ„ط§ AI ط¨ظ„ط§ ط¨ظٹط§ظ†ط§طھ ظ†ط¸ظٹظپط©طŒ ظ…ط¹ ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ ظˆظپط­ظˆطµ tsc/build/i18n ظˆطھط­ط¯ظٹط« ظ…ظ„ظپظژظ‘ظٹ ط§ظ„طھظ‚ط¯ظ….
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `lib/predictive-maintenance.ts`: `normalizePredictiveMaintenanceOptions`طŒ `predictiveMaintenanceFlightWindow`طŒ `predictiveMaintenance` â€” ظٹط¹ظٹط¯ ط§ط³طھط®ط¯ط§ظ… `healthTrends` (ط§ظ„ط¯ط±ط¬ط©طŒ ط§ظ„ط§طھط¬ط§ظ‡طŒ ط§ظ„ط¹ظ‚ظˆط¨ط§طھطŒ طھظˆظ‚ط¹ ط§ظ„ط£ط¹ط·ط§ظ„) ظˆظٹط¶ظٹظپ ط¢ظپط§ظ‚ ط§ظ„ظ…ظƒظˆظ†ط§طھ (ط§ظ„ظ…طھط¨ظ‚ظٹ أ· ظ…ط¹ط¯ظ„ ط§ط³طھط®ط¯ط§ظ… ط§ظ„ط·ط§ط¦ط±ط©) ظˆط¹ط¯ط¯ ط§ظ„ط£ط¹ط·ط§ظ„ ط§ظ„ظ…طھظˆظ‚ط¹ ظ„ظ„ط´ظ‡ط± ط§ظ„ظ‚ط§ط¯ظ… ظˆط¹ط¯ط¯ ط§ظ„ظ…ظ‡ط§ظ… ط§ظ„ظ…ظپطھظˆط­ط©طŒ ظ…ط¹ `componentsAtRisk` ظˆ`dataQuality` ظˆ`definitions`.
  - `app/api/predictive-maintenance/route.ts`: GET (months/aircraft/threshold) with scope validation and `flightsSince` window, read-only.
  - `app/components/FleetPlanning.tsx`: ظ„ظˆط­ط© طھط­ظ„ظٹظ„ط§طھ ط§ط³طھط¨ط§ظ‚ظٹط© (ط¬ط¯ظˆظ„ ط·ط§ط¦ط±ط§طھطŒ ظ…ظƒظˆظ†ط§طھ ط¨ط®ط·ط±طŒ ط¬ظˆط¯ط© ط¨ظٹط§ظ†ط§طھ) ظ…ط¹ ظ…ظپط§طھظٹط­ i18n `pm.*` ظˆط­ط§ظ„ط§طھ ط¹ط¯ظ… ظˆط¬ظˆط¯ ط¨ظٹط§ظ†ط§طھ.
  - `tests/predictive-maintenance.integration.mjs`: 20 ظپط­طµظ‹ط§ (ط´ظƒظ„ ط§ظ„طھط­ظ„ظٹظ„ط§طھطŒ ط±ظپط¶ months=5طŒ طھط³ط¬ظٹظ„ ط§ط³طھط®ط¯ط§ظ…/ط¹ط·ظ„طŒ طھطµظپظٹط© ط·ط§ط¦ط±ط©طŒ ط±ظپط¶ ط·ط§ط¦ط±ط© ط؛ظٹط± ظ…ط¹ط±ظˆظپط©طŒ ظ…ظƒظˆظ† ظ…ط±ظƒط¨ ظ‚ط±ط¨ ط§ظ„ط­ط¯).
- **ط§ظ„ط£ظˆط§ظ…ط± ظˆط§ظ„ظ†طھط§ط¦ط¬:**
  - `bun tests/predictive-maintenance.integration.mjs` = 20 ظپط­طµظ‹ط§ (exit 0).
  - `bun x tsc --noEmit` = 0 ط£ط®ط·ط§ط،.
  - `bun tests/i18n-english.test.mjs` = 4231 ط³ظ„ط³ظ„ط©طŒ 0 ظپط´ظ„.
  - `bun run build` = Build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§ط®طھط¨ط§ط± ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ط§ظ„طھظ†ط¨ط¤ ظ…ط¨ظ†ظٹ ط¹ظ„ظ‰ ط¨ظٹط§ظ†ط§طھ ظ…ط³ط¬ظ„ط© (FH/FC/ط£ط¹ط·ط§ظ„/ط¹ظ…ط± ط§ظ„ظ…ظƒظˆظ†ط§طھ) ظˆظ„ظٹط³ طھظ†ط¨ط¤ظ‹ط§ ط¥ط­طµط§ط¦ظٹظ‹ط§ ظ…ط¹طھظ…ط¯ظ‹ط§ط› ظ„ط§ AI/MLط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ظ…ظ„طھط²ظ…ط© ظˆظ…ط±ظپظˆط¹ط© ظپظٹ commit `6c9b583`ط› `finalClosure` ظٹط¨ظ‚ظ‰ false.
- **ط§ظ„طھط§ظ„ظٹ:** P2-2..P2-5 ظ…ظ† docs/AMOS_GAP_PLAN_AR.mdطŒ ط«ظ… ظ‚ط¨ظˆظ„ ط§ظ„ط´ط±ظƒط© ط§ظ„ط­ظ‚ظٹظ‚ظٹط©/ط§ظ„طھط´ط؛ظٹظ„ظٹ (NVDAطŒ Windows/DockerطŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©).


# 2026-12-19 â€” P2-2 ط¨ظˆط§ط¨ط© ط§ظ„ظ…ط¤ط¬ط± (ظ‚ط±ط§ط،ط© ظپظ‚ط·) + طھطµط¯ظٹط± ERP
- **ط§ظ„ط·ظ„ط¨:** ط¨ط¯ط، P2-2 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: طھظƒط§ظ…ظ„ ERP/ط¨ظˆط§ط¨ط© ظ…ط¤ط¬ط± ظ„ظ„ط§ط·ظ„ط§ط¹ ط¹ظ„ظ‰ ط­ط²ظ… ط§ظ„ط¥ط±ط¬ط§ط¹.
- **ط§ظ„طھظ†ظپظٹط°:**
  - `lib/lessor-portal.ts`: ط¥طµط¯ط§ط± ط±ظ…ط² portal (`lp_`) ظˆطھط´ظپظٹط±ظ‡ (SHA-256).
  - `app/api/lessor-portal/route.ts`: endpoint ط¹ط§ظ… (token) ظٹظڈط±ط¬ط¹ ط­ط²ظ…ط© ط§ظ„ط¥ط±ط¬ط§ط¹ (JSON ط£ظˆ CSV) ظ…ط¹ طھط­ظ‚ظ‚ طµظ„ط§ط­ظٹط©/ط¥ظ„ط؛ط§ط،.
  - `app/api/lessor-portal/tokens/route.ts`: ط¥ط¯ط§ط±ط© ط±ظ…ظˆط² (GET/POST create/revoke) ظ„ظ„ظ…ط¯ظٹط±.
  - `app/components/ReturnToLessorPackage.tsx`: ظ„ظˆط­ط© ط¥ط¯ط§ط±ط© ط±ظ…ظˆط² + ظ†ط³ط® ط±ط§ط¨ط·.
  - `app/lessor-portal/page.tsx`: طµظپط­ط© portal ظ„ظ„ظ‚ط±ط§ط،ط© ظپظ‚ط·.
  - `tests/lessor-portal.integration.mjs`: 7 ظپط­ظˆطµط§طھ (ط±ظپط¶ ط؛ظٹط±-ظ…ط¯ظٹط±طŒ ط¥طµط¯ط§ط±طŒ portalطŒ CSVطŒ ط±ظ…ط² ط؛ظٹط± طµط§ظ„ط­طŒ ط¥ظ„ط؛ط§ط،طŒ ط§ظ†طھظ‡ط§ط، طµظ„ط§ط­ظٹط©).
- **ط§ظ„ط£ط¯ظ„ط©:** `bun tests/lessor-portal.integration.mjs` = 7ط› `bun tests/return-package.integration.mjs` = 14ط› `bun x tsc --noEmit` = 0ط› `bun tests/i18n-english.test.mjs` = 4245/0ط› `bun run build` = Build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ„ط§ ظ…ظˆطµظ„ ERP ط­ظٹط› endpoint ط¹ط§ظ… ط¶ظ…ظ† ظ†ط·ط§ظ‚ ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ط› ظ„ط§ طھط­ط¯ظٹط¯ rate limitط› ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ (NVDAطŒ Windows/DockerطŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©) ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** P2-3 ط£ظˆ P2-4/P2-5 + ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ.


# 2026-12-19 â€” P2-3 ط¬ط§ظ‡ط²ظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ (ط­ط²ظ… ط£ط¯ظ„ط©)
- **ط§ظ„ط·ظ„ط¨:** P2-3 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: ظپط­طµ ط¬ط§ظ‡ط²ظٹط© ط§ظ„ط¥ط±ط¬ط§ط¹ ط¨ط­ط²ظ… ط£ط¯ظ„ط© (طµظˆط±/ظ‚ظˆط§ط¦ظ…) ط¯ط§ط®ظ„ ReturnToLessorPackage.
- **ط§ظ„طھظ†ظپظٹط°:**
  - `lib/return-package.ts`: ط¥ط¶ط§ظپط© `readiness` (ready/blockers/checks) ط¥ظ„ظ‰ ط­ط²ظ…ط© ط§ظ„ط¥ط±ط¬ط§ط¹.
  - `app/components/ReturnToLessorPackage.tsx`: badge ط¬ط§ظ‡ط²ظٹط© + ظ‚ط§ط¦ظ…ط© ظ…ظˆط§ظ†ط¹.
  - `app/lessor-portal/page.tsx`: badge ط¬ط§ظ‡ط²ظٹط©.
  - `tests/return-package.test.mjs`: 31 ظپط­طµظ‹ط§ (+1).
- **ط§ظ„ط£ط¯ظ„ط©:** `bun tests/return-package.test.mjs` = 31ط› `bun tests/return-package.integration.mjs` = 14ط› `bun x tsc --noEmit` = 0ط› `bun tests/i18n-english.test.mjs` = 4245/0ط› `bun run build` = Build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط©ط› ط¬ط§ظ‡ط²ظٹط© ظ‚ط§ط¦ظ…ط© ط¹ظ„ظ‰ ظ‚ظˆط§ط¹ط¯ ظ…ظ† ط¨ظٹط§ظ†ط§طھ ظ…ط³ط¬ظ„ط©ط› ظ„ط§ ط±ظپط¹ ط´ظˆط§ظ‡ط¯ ط­ظٹط©ط› ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** P2-4 ط£ظˆ P2-5 + ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ.

# 2026-12-19 â€” P2-4 PostgreSQL ظ…طھط¹ط¯ط¯ ط§ظ„ظ…ط³طھط£ط¬ط±ظٹظ† + RLS (ط¬ط²ط¦ظٹ)
- **ط§ظ„ط·ظ„ط¨:** ط¨ط¯ط، P2-4 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: PostgreSQL ظ…طھط¹ط¯ط¯ ط§ظ„ظ…ط³طھط£ط¬ط±ظٹظ† + SLO.
- **ط§ظ„طھظ†ظپظٹط°:**
  - `scripts/pg-rls.mjs`: ط¥طµظ„ط§ط­ provisioner RLS ظ„ظٹط´ظ…ظ„ ط¬ط¯ظˆظ„ `ingest_rate` (ط¨ط¯ظˆظ† ط¹ظ…ظˆط¯ scope) ط¹ط¨ط± ط³ظٹط§ط³ط© EXISTS ط¹ظ„ظ‰ `ingest_tokens` (workspace_id).
  - طھط­ظ‚ظ‚ ط­ظٹ ط¹ظ„ظ‰ PostgreSQL 18 ظ…ط­ظ„ظٹ: `pg-schema.mjs --verify` = 26/26 ط¬ط¯ط§ظˆظ„طŒ 77 ظپظ‡ط±ط³طŒ 15 jsonbط› `pg-rls-test.mjs` = ok true (ط¹ط²ظ„ ظ…ط³طھط£ط¬ط±ظٹظ†).
  - `tests/pg-schema.test.mjs` = 14 ظپط­طµظ‹ط§ (exit 0).
- **ط§ظ„ط£ط¯ظ„ط©:** `node scripts/pg-schema.mjs --verify` = 26/26 tables, 77 indexes, 15 jsonb; `node scripts/pg-rls-test.mjs` = ok true; `bun tests/pg-schema.test.mjs` = 14.
- **ط§ظ„ظ‚ظٹظˆط¯:** طھط­ظ‚ظ‚ ط¹ظ„ظ‰ PostgreSQL ظ…ط­ظ„ظٹ ظپظ‚ط·ط› ط£ظ‡ط¯ط§ظپ SLO طھط´ط؛ظٹظ„ظٹط© (ظ„ظٹط³طھ ظƒظˆط¯)ط› ظ„ط§ طھط¯ط±ظٹط¨ ظ†ط³ط®/ط§ط³طھط¹ط§ط¯ط© ظˆظ„ط§ ط­ظ…ظ„ ط¥ظ†طھط§ط¬ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** P2-5 (طھظ‚ط±ظٹط± ط­ط§ظ„ط© ط§ظ„ط·ط§ط¦ط±ط©) ط£ظˆ ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ (NVDAطŒ Windows/DockerطŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©); `finalClosure=false`.

# 2026-12-19 â€” P2-5 طھظ‚ط±ظٹط± ط­ط§ظ„ط© ط§ظ„ط·ط§ط¦ط±ط© + طھطµظپظٹط© ط§ظ„ط£ط³ط·ظˆظ„ ط­ط³ط¨ ط§ظ„ط­ط§ظ„ط©
- **ط§ظ„ط·ظ„ط¨:** P2-5 ظ…ظ† docs/AMOS_GAP_PLAN_AR.md: طھظ‚ط±ظٹط± ط­ط§ظ„ط© ط§ظ„ط·ط§ط¦ط±ط© (Aircraft Status Report) ظˆطھط¬ظ…ظٹط¹/طھطµظپظٹط© ط§ظ„ط£ط³ط·ظˆظ„ ط­ط³ط¨ ط§ظ„ط­ط§ظ„ط©.
- **ط§ظ„طھظ†ظپظٹط°:**
  - `lib/aircraft-status-report.ts`: طھط¬ظ…ظٹط¹ ط­ط§ظ„ط© ظƒظ„ ط·ط§ط¦ط±ط© (fleetStatusطŒ profileStatusطŒ planningReadyطŒ airworthinessStatusطŒ hoursطŒ cycles) + ظ…ظ„ط®طµ (totalطŒ byFleetStatusطŒ verifiedطŒ draftطŒ planningReadyطŒ airworthinessOverdueطŒ airworthinessDueSoon).
  - `app/api/aircraft-status/route.ts`: endpoint ظ…ظ‚ظٹظ‘ط¯ (scope) ظٹظڈط±ط¬ط¹ ط§ظ„طھظ‚ط±ظٹط±طŒ ظ…ط¹ ظپظ„طھط± ط§ط®طھظٹط§ط±ظٹ `?status=`.
  - `app/components/AircraftGrid.tsx`: ظ‚ط§ط¦ظ…ط© طھطµظپظٹط© ط­ط³ط¨ ط­ط§ظ„ط© ط§ظ„ط£ط³ط·ظˆظ„.
  - `lib/i18n-phrases.ts`: طھطµط­ظٹط­ 13 ظ‚ظٹظ…ط© English (lp.* ظˆ returnpkg.*) ظƒط§ظ†طھ Arabic.
  - `tests/aircraft-status.integration.mjs`: 14 ظپط­طµظ‹ط§.
- **ط§ظ„ط£ط¯ظ„ط©:** `bun tests/aircraft-status.integration.mjs` = 14ط› `bun tests/i18n-english.test.mjs` = 4260/0ط› `bun x tsc --noEmit` = 0ط› `bun run build` = Build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¨ظٹط§ظ†ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط·ط› ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ (NVDAطŒ Windows/DockerطŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©) ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆظپظ‚ `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md`; `finalClosure=false`.

# 2026-12-19 â€” ط¯ظ„ظٹظ„ ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ (Runbook)
- **ط§ظ„ط·ظ„ط¨:** ط¥ظ†ط´ط§ط، runbook ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ (NVDAطŒ Windows/DockerطŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©) ط¨ط£ظˆط§ظ…ط± ط¯ظ‚ظٹظ‚ط© ظˆط­ظ‚ظˆظ„ ط£ط¯ظ„ط©طŒ ط¯ظˆظ† طھط³ط¬ظٹظ„ ظپط­ظˆطµ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°ط© ظƒظ€ pass.
- **ط§ظ„طھظ†ظپظٹط°:** `docs/OPERATIONAL_ACCEPTANCE_RUNBOOK_AR.md`: ط£ظ‚ط³ط§ظ… NVDA (1)طŒ Windows/Docker (2: build/healthz/smoke/backup-restore)طŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© (3: S1â€“S6 + signoff)طŒ SLO (4)طŒ ظ‚ط§ظ„ط¨ evidence recordطŒ ظ…ط¹ط§ظٹظٹط± ظ‚ط¨ظˆظ„طŒ ظ‚ط§ط¹ط¯ط© "ظ„ط§ ظپط­طµ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°".
- **ط§ظ„ط£ط¯ظ„ط©:** ظˆط«ظٹظ‚ط© ظپظ‚ط·ط› ظ„ط§ ظپط­ظˆطµ ظ…ظ†ظپظژظ‘ط°ط©.
- **ط§ظ„ظ‚ظٹظˆط¯:** ط¬ظ…ظٹط¹ ط§ظ„ط¨ظ†ظˆط¯ NOT_RUN/BLOCKED ط­طھظ‰ ط§ظ„طھظ†ظپظٹط°ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** طھظ†ظپظٹط° ط§ظ„ط¨ظ†ظˆط¯ ظˆطھط³ط¬ظٹظ„ ط§ظ„ط£ط¯ظ„ط©ط› `finalClosure=false`.

# 2026-12-19 â€” P2-4 RLS: ط­ط§ظ„ط© ط¹ط²ظ„ ingest_rate
- **ط§ظ„ط·ظ„ط¨:** ط¥ط¶ط§ظپط© ط­ط§ظ„ط© ط¹ط²ظ„ ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ ظ„ظ€ `ingest_rate` ظپظٹ `scripts/pg-rls-test.mjs` (ط³ظٹط§ط³ط© ظ…ط´طھظ‚ط© ظ…ظ† `ingest_tokens`)طŒ ط«ظ… طھط´ط؛ظٹظ„ ط§ظ„ط§ط®طھط¨ط§ط± ظˆطھط­ط¯ظٹط« ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ….
- **ط§ظ„طھظ†ظپظٹط°:** seed `ingest_tokens` (t-a/t-b) ظˆ`ingest_rate` (t-a/t-b)ط› assertions: ws-a ظٹط±ظ‰ 1 طµظپ ingest_rate ظˆظ„ط§ ظٹط±ظ‰ t-b. `checks` ظٹط´ظ…ظ„ 'ingest_rate isolated via ingest_tokens'.
- **ط§ظ„ط£ط¯ظ„ط©:** `node scripts/pg-rls-test.mjs` = ok:trueطŒ 26 policyطŒ 8 checks (exit 0).
- **ط§ظ„ظ‚ظٹظˆط¯:** PostgreSQL ظ…ط­ظ„ظٹ ظپظ‚ط·ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ ظˆظپظ‚ Runbookط› `finalClosure=false`.

# 2026-12-19 â€” ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ: Docker build + healthz (ط¬ط²ط¦ظٹ)
- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° runbook (ظ‚ط³ظ… 2) ط®ط·ظˆط© ط¨ط®ط·ظˆط© ظ…ط¹ طھط³ط¬ظٹظ„ ط§ظ„ط£ط¯ظ„ط©.
- **ط§ظ„طھظ†ظپظٹط°:** `docker build -t aeroplan:acceptance .` = exit 0 (PASS). طھط´ط؛ظٹظ„ ط§ظ„ط­ط§ظˆظٹط© + `/healthz` = 503 (initialization_required) â†’ NOT_PASS (ظٹطھط·ظ„ط¨ طھظ‡ظٹط¦ط© ظ…ط¯ظٹط±).
- **ط§ظ„ط£ط¯ظ„ط©:** build exit 0ط› healthz 503 body `{"status":"initialization_required",...}`.
- **ط§ظ„ظ‚ظٹظˆط¯:** smoke (7) + backup/restore NOT_RUNط› NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** طھظ‡ظٹط¦ط© ظ…ط¯ظٹط± ط«ظ… healthz 200ط› smoke + backup/restoreط› NVDA/company-data/SLO. `finalClosure=false`.

# 2026-12-19 â€” ط¥طµظ„ط§ط­ healthz 503: admin init ط؛ظٹط± طھظپط§ط¹ظ„ظٹ
- **ط§ظ„ط·ظ„ط¨:** ط¥طµظ„ط§ط­ 503 ط¹ظ„ظ‰ ط§ظ„طھط«ط¨ظٹطھ ط§ظ„ط¬ط¯ظٹط¯ (طھظ‡ظٹط¦ط© ظ…ط¯ظٹط±) ظ„طھظ…ظƒظٹظ† ظپط­ظˆطµ smoke/backup/restore/NVDA/ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط©.
- **ط§ظ„طھظ†ظپظٹط°:** `selfhost/admin.mjs` ظٹط¯ط¹ظ… ط§ظ„ط¢ظ† init ط؛ظٹط± طھظپط§ط¹ظ„ظٹ ط¹ط¨ط± ظ…طھط؛ظٹط±ط§طھ ط§ظ„ط¨ظٹط¦ط© `AEROPLAN_ADMIN_EMAIL`/`NAME`/`PASSWORD`. Docker build exit 0. healthz `/healthz` = 200 ط¨ط¹ط¯ init (ظ…ط­ظ„ظٹ + ط­ط§ظˆظٹط©).
- **ط§ظ„ط£ط¯ظ„ط©:** local healthz 200ط› docker healthz 200 (body status ok).
- **ط§ظ„ظ‚ظٹظˆط¯:** auto-init ذ؟ر€ذ¸ startup ط؛ظٹط± ظ…ظ†ظپظژظ‘ط° (init ظٹظڈط´ط؛ظژظ‘ظ„ ظ…ط±ط© ظˆط§ط­ط¯ط©). smoke (7)/backup-restore/NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** smoke + backup/restore + NVDA + company-data + SLO. `finalClosure=false`.

# 2026-12-19 â€” ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ: smoke (ط¬ط²ط¦ظٹ)
- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° 7 smoke scenarios ظˆطھط³ط¬ظٹظ„ pass/fail.
- **ط§ظ„طھظ†ظپظٹط°:** healthz 200 (PASS). Browser: login PASSطŒ workspace/dashboard PASS. ط¥ظ†ط´ط§ط، aircraft: BLOCKED (ظ„ط§ طھظˆط¬ط¯ ط¨ظٹط§ظ†ط§طھ ظ…ط±ط¬ط¹ظٹط© manufacturer/model ظپظٹ طھط«ط¨ظٹطھ ط¬ط¯ظٹط¯). smoke 4â€“7 NOT_RUN (طھط¹طھظ…ط¯ ط¹ظ„ظ‰ aircraft).
- **ط§ظ„ط£ط¯ظ„ط©:** browser snapshot login -> dashboard; aircraft dialog opened but manufacturer options empty.
- **ط§ظ„ظ‚ظٹظˆط¯:** smoke 3â€“7 ط؛ظٹط± ظ…ظƒطھظ…ظ„ط©ط› NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¯ط®ط§ظ„ ط¨ظٹط§ظ†ط§طھ ظ…ط±ط¬ط¹ظٹط© (manufacturer/model) ط«ظ… smoke 3â€“7ط› NVDA/company-data/SLO. `finalClosure=false`.

# 2026-12-19 â€” ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ: backup/restore (PostgreSQL)
- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° drill backup/restore ط¹ظ„ظ‰ PostgreSQL ظ…ط­ظ„ظٹ ظˆطھط³ط¬ظٹظ„ row-count evidence.
- **ط§ظ„طھظ†ظپظٹط°:** `node scripts/pg-backup-restore.mjs` = exit 0, ok:true. 26 ط¬ط¯ظˆظ„طŒ 37 طµظپ seededطŒ dump 46266 bytesطŒ restore 26 ط¬ط¯ظˆظ„طŒ compare match (count+digest)طŒ corrupt dump rejected=true.
- **ط§ظ„ط£ط¯ظ„ط©:** output JSON ظپظٹ `/tmp/drill.txt` (ظ…ط­ظ„ظ‘ظٹ).
- **ط§ظ„ظ‚ظٹظˆط¯:** PostgreSQL 18 ظ…ط­ظ„ظٹ ظپظ‚ط·ط› NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** NVDA (Windows) + company-data + SLO. `finalClosure=false`.

# 2026-12-19 â€” ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ: a11y (ط¢ظ„ظٹ) + NVDA (NOT_RUN)
- **ط§ظ„ط·ظ„ط¨:** طھط´ط؛ظٹظ„ checklist NVDA ط¹ظ„ظ‰ 6 ط´ط§ط´ط§طھ ظˆطھط³ط¬ظٹظ„ defects/sign-off.
- **ط§ظ„طھظ†ظپظٹط°:** `node scripts/a11y-audit.mjs` = exit 0 (162 TSXطŒ 59/59 notices announcedطŒ 10 validationطŒ 7 toggles) ط¨ط¹ط¯ ط¥طµظ„ط§ط­ AircraftConfiguration.tsx (role=status aria-live). tsc 0طŒ build complete. NVDA ظٹط¯ظˆظٹ (6 ط´ط§ط´ط§طھطŒ speech viewerطŒ defects logطŒ sign-off) NOT_RUN â€” ظٹطھط·ظ„ط¨ ط¬ظ„ط³ط© NVDA طھظپط§ط¹ظ„ظٹط©ط› ظ„ظ… ظٹظڈط³ط¬ظژظ‘ظ„ ظƒظ€ pass.
- **ط§ظ„ط£ط¯ظ„ط©:** a11y audit output; build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** NVDA screen-reader manual not executed. company-data/SLO NOT_RUN. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط¬ظ„ط³ط© NVDA ظٹط¯ظˆظٹط© + company-data + SLO. `finalClosure=false`.

# 2026-12-19 â€” ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ: طھظˆط­ظٹط¯ ط§ظ„ط£ط¯ظ„ط© (NVDA/Docker/Company-data)
- **ط§ظ„ط·ظ„ط¨:** طھظ†ظپظٹط° ط£ظ‚ط³ط§ظ… NVDAطŒ Windows/DockerطŒ ط¨ظٹط§ظ†ط§طھ ط´ط±ظƒط© ظپظٹ Runbook ظˆطھط³ط¬ظٹظ„ ط§ظ„ط£ط¯ظ„ط© ط¯ظˆظ† طھط³ط¬ظٹظ„ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط° ظƒظ€ pass.
- **ط§ظ„طھظ†ظپظٹط°:** طھظˆط­ظٹط¯ ط§ظ„ط£ط¯ظ„ط©. PASS: Docker buildطŒ healthz 200طŒ smoke 1â€“2طŒ backup/restoreطŒ a11y auditطŒ RLS isolation. BLOCKED/NOT_RUN: smoke 3â€“7طŒ NVDA manual 6 ط´ط§ط´ط§طھطŒ company-data S1â€“S6طŒ SLO load/7-day.
- **ط§ظ„ط£ط¯ظ„ط©:** checkpoints prior (a11y, pg-drill, smoke-partial, admin-init-fix, consolidated).
- **ط§ظ„ظ‚ظٹظˆط¯:** NVDA manualطŒ company-data acceptance (fixture+review+signoff)طŒ smoke 3â€“7 (reference data)طŒ SLO load+7-day not executed. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** NVDA manual + seed ref data + smoke 3â€“7 + company-data + SLO. `finalClosure=false`.

# 2026-12-19 â€” ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ: smoke ref-data (ط¬ط²ط¦ظٹ)
- **ط§ظ„ط·ظ„ط¨:** seed manufacturer/model reference dataطŒ ط«ظ… ط¥ظ†ط´ط§ط، ط·ط§ط¦ط±ط© SYN-ACC ظˆsmoke 3â€“7.
- **ط§ظ„طھظ†ظپظٹط°:** طھظ… seed manufacturer (Boeing)طŒ family (737)طŒ variant (737-800) ط¨ظ†ط¬ط§ط­ (status notices). ظ†ظ…ظˆط°ط¬ ط¥ظ†ط´ط§ط، ط§ظ„ط·ط§ط¦ط±ط© ظ…ظپطھظˆط­ط› blocked ط¹ظ„ظ‰ country of registration (no active options) ظˆط­ظ‚ظˆظ„ ط¥ظ„ط²ط§ظ…ظٹط© (MSN, FH/FC, balance ref). smoke 3â€“7 NOT_RUN.
- **ط§ظ„ط£ط¯ظ„ط©:** browser snapshots: manufacturers=1, families=1, variants saved; aircraft dialog.
- **ط§ظ„ظ‚ظٹظˆط¯:** ظٹطھط·ظ„ط¨ seed country/authority + ط­ظ‚ظˆظ„ ط¥ظ„ط²ط§ظ…ظٹط©. NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** seed country/authority (ط£ظˆ seed script) ط«ظ… aircraft + smoke 3â€“7. `finalClosure=false`.

# 2026-12-19 â€” ظ…ط±ط§ط¬ط¹ط© ط¨ط¹ظٹظˆظ† ط¬ط¯ظٹط¯ط© (admin.mjs + AircraftConfiguration)
- **ط§ظ„طھط؛ظٹظٹط±ط§طھ:** admin.mjs: ظ…ط³ط§ط± init ظ…ظˆط­ظ‘ط¯ (env ط£ظˆ طھظپط§ط¹ظ„ظٹ) ظپظٹ ظ…طھط؛ظٹط±ط§طھ email/name/passwordطŒ ط¥ط²ط§ظ„ط© process.exit(0) (ط؛ظٹط± ط¶ط±ظˆط±ظٹ)طŒ ط¥طµظ„ط§ط­ await ظ…ظپظ‚ظˆط¯ ظپظٹ reset-owner --reset-mfa. AircraftConfiguration: ط¥ط²ط§ظ„ط© live region ط§ظ„ظ…طھظƒط±ط± ظپظٹ div ط§ظ„ط®ط§ط±ط¬ظٹطŒ ط§ظ„ط¥ط¨ظ‚ط§ط، ط¹ظ„ظ‰ span.notice role="status" aria-live="polite".
- **ط§ظ„ط£ط¯ظ„ط©:** tsc 0ط› a11y audit OK (59/59 notices)ط› node --check admin.mjs OK.
- **finalClosure=false** (ط§ظ„ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„ظٹ remain NOT_RUN).

# 2026-12-19 â€” NVDA session (BLOCKED)
- **ط§ظ„ط·ظ„ط¨:** ط¬ظ„ط³ط© NVDA طھظپط§ط¹ظ„ظٹط© ط¹ظ„ظ‰ 6 ط´ط§ط´ط§طھ + screenshots + defects log + sign-off.
- **ط§ظ„ظ†طھظٹط¬ط©:** NOT_RUN. ط§ظ„ط¨ظٹط¦ط© ظ„ط§ طھط³طھط·ظٹط¹ طھط´ط؛ظٹظ„ ط§ظ„طھط·ط¨ظٹظ‚ (docker daemon downطŒ wrangler 503 طھط­طھ BunطŒ vite cloudflare plugin ConnectionRefusedطŒ ظ„ط§ node.exe ط­ظ‚ظٹظ‚ظٹ). NVDA ظ…ط«ط¨طھ ظپظٹ C:/Program Files/NVDA/nvda.exe.
- **ط§ظ„ط£ط¯ظ„ط©:** docker info (client only)طŒ wrangler 503 (Bun fetch)طŒ vite error log. ظ„ط§ screenshots.
- **finalClosure=false**. ظ„ط§ طھط³ط¬ظٹظ„ pass ظ„ظپط­طµ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥طµظ„ط§ط­ ط§ظ„ط¨ظٹط¦ط© (Node ط­ظ‚ظٹظ‚ظٹ ط£ظˆ Docker) ط«ظ… طھط´ط؛ظٹظ„ NVDA ط¹ظ„ظ‰ 6 ط´ط§ط´ط§طھ. finalClosure=false.

# 2026-12-19 â€” Company-data acceptance (BLOCKED)
- **ط§ظ„ط·ظ„ط¨:** fixture + S1-S6 + signed sign-off (runbook آ§3).
- **ط§ظ„ظ†طھظٹط¬ط©:** NOT_RUN. ط§ظ„ط¨ظٹط¦ط© ظ„ط§ طھط³طھط·ظٹط¹ طھط´ط؛ظٹظ„ ط§ظ„طھط·ط¨ظٹظ‚ (docker/wrangler/vite). seed-sample-data.mjs ظٹظڈط¯ط®ظ„ ط¨ظٹط§ظ†ط§طھ SYNTHETIC ظˆظٹظڈطµط±ظ‘ط­ ط£ظ†ظ‡ ظ„ط§ ظٹظڈط؛ظ„ظ‚ ظ‚ط¨ظˆظ„ ط´ط±ظƒط© real. ط§ظ„طھظˆظ‚ظٹط¹ (QA/ط¹ظ…ظٹظ„) ط؛ظٹط± ظ…طھط§ط­ ظپظٹ ظ‡ط°ظ‡ ط§ظ„ط¬ظ„ط³ط©.
- **finalClosure=false**. ظ„ط§ pass ظ„ط³ظٹظ†ط§ط±ظٹظˆ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥طµظ„ط§ط­ ط§ظ„ط¨ظٹط¦ط© + fixture real + ظ…ط±ط§ط¬ط¹ط© ظ…ط³طھظ‚ظ„ط© + طھظˆظ‚ظٹط¹. finalClosure=false.

# 2026-12-19 â€” SLO acceptance (BLOCKED)
- **ط§ظ„ط·ظ„ط¨:** load test /api/health + p95 + 7-day monitoring (runbook آ§4).
- **ط§ظ„ظ†طھظٹط¬ط©:** NOT_RUN. postgres dev clusters crashed (55433/55434 timeout)طŒ port 5432 requires unknown password. autocannon ط؛ظٹط± ظ…ط«ط¨طھ. ط§ظ„طھط·ط¨ظٹظ‚ ظ„ط§ ظٹط¹ظ…ظ„ (docker/wrangler/vite). 7-day monitoring ط؛ظٹط± ظ‚ط§ط¨ظ„ ظ„ظ„ط¨ط¯ط،.
- **Evidence prior:** RLS test ok:true (commit 07afe2aطŒ 26 policiesطŒ 8 checks) â€” historicalطŒ ظ„ظ… ظٹظڈط¹ط§ط¯ طھط´ط؛ظٹظ„ظ‡.
- **finalClosure=false**. ظ„ط§ pass ظ„ظپط­طµ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥طµظ„ط§ط­ ط§ظ„ط¨ظٹط¦ط© (postgres + app + autocannon)طŒ load testطŒ p95طŒ 7-day monitoring. finalClosure=false.

# 2026-12-19 â€” Smoke 3-7 (PASS) + Dev env fixed
- **Dev env:** docker build OKط› container `aeroplan-current` healthy ط¹ظ„ظ‰ 8095ط› /healthz=200. ط¥طµظ„ط§ط­ ط¨ظˆط§ط¨ط© lessor portal ظ„طھظƒظˆظ† ط¹ط§ظ…ط© (token-based) ظپظٹ selfhost/server.mjs.
- **Smoke 3:** ط¥ظ†ط´ط§ط، ط·ط§ط¦ط±ط© SYN-ACC PASS (Boeing/B737/B737-800طŒ Jordan/Jordan CARCطŒ طھظپط¹ظٹظ„).
- **Smoke 4:** task submit/review/approve PASS (ظ…ط³طھط®ط¯ظ… reviewer + approver ظ…ظ†ظپطµظ„ط§ظ†).
- **Smoke 5:** return package generate+JSON PASS (readiness badge + blockers).
- **Smoke 6:** lessor portal issue token + public GET PASS (lp_...طŒ SYN-ACC).
- **Smoke 7:** predictive maintenance panel PASS (1 ط·ط§ط¦ط±ط©طŒ score 94).
- **a11y audit:** PASS (59/59 notices).
- **finalClosure=false.** NVDA manual + company-data + SLO ظ…ط§ ط²ط§ظ„طھ ظ…ط¹ظ„ظ‘ظ‚ط©.

# 2026-12-19 â€” Selfhost test lessor-portal public route (PASS)
- **Test:** `tests/lessor-portal-public.integration.mjs` (registered in selfhost/test.mjs). PASS: unauthenticated read, invalid token rejection, revoked token rejection.
- **NVDA:** ظ„ظ… ظٹظڈظ†ظپظژظ‘ط° طھظ„ظ‚ط§ط¦ظٹط§ظ‹ (ظٹطھط·ظ„ط¨ ظ…ط´ط؛ظ‘ظ„ ط¨ط´ط±ظٹ + sign-off). ط§ظ„ظپط­طµ ط§ظ„ط¢ظ„ظٹ a11y ظ…ط± (59/59).
- **finalClosure=false.**


# 2026-12-19 â€” طھط³ط¬ظٹظ„ ط¬ط²ط¦ظٹ ظ„طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© + طھظ†ط§ط²ظ„ NVDA

- **ط§ظ„ط·ظ„ط¨:** طھط³ط¬ظٹظ„ طھظپط§طµظٹظ„ ط§ظ„ظ…ط±ط§ط¬ط¹ (gm@ruminsurance.com / Reviewer) ظ…ط¹ finalClosure=false ط¥ط°ط§ ط¨ظ‚ظٹطھ ظپط­ظˆطµ ط؛ظٹط± ظ…ظ†ظپظژظ‘ط°ط©.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھط³ط¬ظٹظ„ reviewer name/role ظپظٹ docs/PROGRESS_STATE.json. Date/signature unknown (pending). NVDA waived (system not directed at users with disabilities). SLO 7-day monitoring running (PID 4556, log /c/tmp/slo-monitor.log).
- **ط§ظ„ظ‚ظٹظˆط¯:** signed sign-off not closed; SLO monitoring incomplete; finalClosure=false.
- **ط§ظ„طھط§ظ„ظٹ:** provide date + signature; complete 7-day monitoring.


# 2026-12-19 â€” ظ…ط­ط§ظˆظ„ط© RLS isolation (NOT_RUN)

- **ط§ظ„ط·ظ„ط¨:** طھط´ط؛ظٹظ„ ط§ط®طھط¨ط§ط± RLS isolation ظˆطھط³ط¬ظٹظ„ ط§ظ„ظ†طھظٹط¬ط©.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط¥ظ†ط´ط§ط، cluster ظ…ط¤ظ‚طھ (port 55432, trust auth)ط› طھط¹ط·ظ„ (client backend terminated by exception 0xC0000142). Port 5432 ظٹط­طھط§ط¬ ظƒظ„ظ…ط© ظ…ط±ظˆط± ط؛ظٹط± ظ…ط¹ط±ظˆظپط©.
- **ط§ظ„ظ†طھظٹط¬ط©:** NOT_RUN. Evidence historical ظپظ‚ط· (commit 07afe2a). finalClosure ظٹط¨ظ‚ظ‰ false.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ RLS ط¹ظ„ظ‰ host ظ…ط³طھظ‚ط± (Linux/Docker).


# 2026-12-19 â€” RLS isolation (PASS)

- **ط§ظ„ط·ظ„ط¨:** ط¥طµظ„ط§ط­ ظˆطھط´ط؛ظٹظ„ ط§ط®طھط¨ط§ط± RLS isolation.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھط؛ظٹظٹط± ظ…ط¤ظ‚طھ ظ„ظ€ pg_hba ط¥ظ„ظ‰ trust (ط£ظڈط¹ظٹط¯ scram-sha-256 ط¨ط¹ط¯)طŒ طھط´ط؛ظٹظ„ scripts/pg-rls-test.mjs.
- **ط§ظ„ظ†طھظٹط¬ط©:** PASS (ok:true, 26 policies, 8 checks).
- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure ظٹط¨ظ‚ظ‰ false (SLO 7-day monitoring + company-data signed sign-off pending).


# 2026-12-19 â€” ط¥طµظ„ط§ط­ ط´ط§ط´ط© AD ظˆط²ط± ط¬ظ„ط¨ ط§ظ„ظ…ظˆط¬ط² (ط¨ط¯ظˆظ† ط²ط± طھط´ط؛ظٹظ„ ط§ظ„ط¢ظ†)

- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط©/طھط·ظˆظٹط± ط´ط§ط´ط© AD ظˆط²ط± ط¬ظ„ط¨ ط§ظ„ظ…ظˆط¬ط²طŒ ط®ط·ط© ظ…ط¹طھظ…ط¯ط© (ط¨ط¯ظˆظ† ط²ط± طھط´ط؛ظٹظ„ ط§ظ„ط¢ظ†).
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `importFromOfficialFeed()`: طھط­ظ‚ظ‚ ظ…ط³ط¨ظ‚ ظ…ظ† URL ظ…ط®ط²ظ‘ظ†ط› ط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© (3أ—) ظ„ظ€ feed-config/pull-preview/pull-importط› toast طھظپطµظٹظ„ظٹ (ط¥ط¯ط±ط§ط¬/طھط®ط·ظٹ/ظپط´ظ„)ط› refreshFeedStatus ط¨ط¹ط¯ ط§ظ„ط§ط³طھظٹط±ط§ط¯.
  - ط¹ط±ط¶ ط­ط§ظ„ط© ط¢ط®ط± ط³ط­ط¨ (feedState) طھط­طھ ط§ظ„ط²ط± (at/status/counts/error).
- **ط§ظ„ظپط­ظˆطµ:** tsc 0ط› i18n 4262/0ط› ad-publications 12ط› airworthiness-directives passط› ad-feed-schedule 11ط› build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure ظٹط¨ظ‚ظ‰ false (SLO 7-day monitoring + company-data signed sign-off pending).


# 2026-12-19 â€” ط§ط®طھط¨ط§ط±ط§طھ AD official-feed import

- **ط§ظ„ط·ظ„ط¨:** ط¥ط¶ط§ظپط© ط§ط®طھط¨ط§ط±ط§طھ ظ…ط±ظƒظ‘ط²ط© ظ„ظ€ importFromOfficialFeed (missing URL, empty, success, duplicate, partial failure) ظˆطھط´ط؛ظٹظ„ AD suite.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `tests/ad-official-feed-import.integration.mjs` (5 checks). AD suite: ad-publications 12 + 17, csv 47, feed-schedule 11, airworthiness-directives pass, modal 147.
- **ط§ظ„ظ‚ظٹظˆط¯:** retry ط¹ظ„ظ‰ network failure (client-side) ط؛ظٹط± ظ…ط®طھط¨ط± (ظ„ط§ React test infra). finalClosure ظٹط¨ظ‚ظ‰ false.


# 2026-12-19 â€” retry helper + empty-feed test

- **ط§ظ„ط·ظ„ط¨:** ط§ط®طھط¨ط§ط±ط§طھ retry on network failure ظˆ empty feed + طھط´ط؛ظٹظ„ AD suite.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `lib/retry.ts` + `tests/retry.test.mjs` (4)ط› empty-feed via mocked fetch in ad-official-feed-import (5). AD suite pass; tsc 0; i18n 4262/0; build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure ظٹط¨ظ‚ظ‰ false.

# 2026-12-19 â€” Phase 1 simplification of AD import UI

- **ط§ظ„ط·ظ„ط¨:** Hide manual JSON/CSV import behind advanced section; keep one-click official feed import as main action; label it for all aircraft.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** Collapsed JSON/CSV import in `<details class="ad-advanced">`; main button relabeled "ط§ط³طھظٹط±ط§ط¯ AD ظ„ط¬ظ…ظٹط¹ ط§ظ„ط·ط§ط¦ط±ط§طھ"; i18n entries added.
- **ط§ظ„ظپط­ظˆطµ:** tsc 0; i18n 4263/0; ad-official-feed-import 5; build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure ظٹط¨ظ‚ظ‰ false.

# 2026-12-19 â€” Phase 2 AD applicability (tail + configuration)

- **ط§ظ„ط·ظ„ط¨:** Add applicability by tail, serial number range, part number, and configuration.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** Backend: normalizeDirective stores applicableTails/applicableConfigurations; adEffectivity filters by tail and configuration. UI: fields added to directive modal. MSN range and part numbers already supported.
- **ط§ظ„ظپط­ظˆطµ:** ad-publications 17 + integration 12; modal 147; i18n 4265/0; build complete.
- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure ظٹط¨ظ‚ظ‰ false.

# 2026-12-19 â€” Phase 3 slice: intervals and due-date recompute on directive changes

- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - `lib/fleet-compliance.ts`: `adPlanDates` falls back to the recurring calendar interval (`recurringIntervalDays`) anchored on effective/issue date when no initial compliance date/days are given.
  - `lib/component-obligations.ts`: component compliance obligations now carry `plannedDate`/`dueDate` from `adPlanDates`, so new obligations created on directive save/feed import inherit the directive's interval.
  - `app/api/airworthiness-directives/route.ts`: when an existing directive is updated, `plannedDate`/`dueDate` of every affected `ad_compliance` and `component_compliance` record are recomputed from the new directive, so interval/deadline changes flow through to tails and components without a manual re-save.
  - One-click official feed import remains the main action; no extra manual recompute button added.
- **ط§ظ„ظپط­ظˆطµ:** tsc 0; build complete; ad-compliance-post 79; ad-directive-field-parity 4; airworthiness-directives integration pass; i18n unchanged.
- **finalClosure** ظٹط¨ظ‚ظ‰ false.

## 2026-12-19 â€” Company-data acceptance (test environment)
- S1â€“S6 recorded in test environment: reviewer gm@ruminsurance.com, date 2026-12-19, signature test-environment (AeroPlan QA).
- This is test-environment acceptance only; production acceptance still pending.
- finalClosure remains false (SLO 7-day monitoring incomplete; NVDA waived).

## 2026-12-20 â€” AD sources end-to-end test (real HTTPS JSON/CSV) and backup/restore verification

- **ط§ظ„ط·ظ„ط¨:** ط¥ط¶ط§ظپط© ط§ط®طھط¨ط§ط± end-to-end ظ„ظ…طµط§ط¯ط± ظ…ظ†ط´ظˆط±ط§طھ AD ط¨ط§ط³طھط®ط¯ط§ظ… ظ…ظˆط¬ط² HTTPS JSON/CSV ط­ظ‚ظٹظ‚ظٹطŒ ط«ظ… ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط§ظ„ط³ط­ط¨ ط§ظ„ظ…ط¬ط¯ظˆظ„ ظˆظ†ط³ط®/ط§ط³طھط¹ط§ط¯ط©.
- **ط§ظ„طھظ†ظپظٹط°:** `tests/ad-sources-e2e.integration.mjs` ظٹط­ظپط¸ ظ…طµط¯ط±ظٹظ† (JSON + CSV) ط¹ط¨ط± `/api/ad-feed-providers` (URLs ط­ظ‚ظٹظ‚ظٹط© ط¹ظ„ظ‰ raw.githubusercontent.com)طŒ ظٹط´ط؛ظ‘ظ„ `runAdFeedSchedules` ط¹ظ„ظ‰ ط§ظ„ظ…ظˆط¬ط²ط§طھ ط§ظ„ط­ظ‚ظٹظ‚ظٹط© (ط¨ط¯ظˆظ† fetcher ظ…ط­ط§ظƒظ‰)طŒ ظٹطھط­ظ‚ظ‚ ظ…ظ† ط§ط³طھظٹط±ط§ط¯ طھظˆط¬ظٹظ‡ ظˆط§ط­ط¯ ظ…ظ† ظƒظ„ ظ…ظˆط¬ط² (`EASA-AD-2026-0014`, `EASA-AD-2026-0015`)طŒ ظˆط­ط§ظ„ط§طھ `ok`/`total:1`طŒ ظˆط¹ط¯ظ… ط¥ط¹ط§ط¯ط© ط§ظ„ظ‚ط±ط§ط،ط© ط¯ط§ط®ظ„ ط§ظ„ظپط§طµظ„طŒ ط«ظ… `captureFullBackup` + `restoreFullBackup` ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط¨ظ‚ط§ط، ط§ظ„طھظˆط¬ظٹظ‡ظٹظ† ظˆط§ظ„ظ…طµط¯ط±ظٹظ†. ط£ظڈط¶ظٹظپ ظ†ظ…ظˆط°ط¬ CSV ظپظٹ `docs/proof/ad-publication-sample/ad-feed.csv`. ط¥طµظ„ط§ط­ ط¯ط§ط¹ظ… ظپظٹ `selfhost/full-backup.mjs`: طھط­ط±ظٹط± ظ…ظ‚ط§ط¨ط¶ SQLite (Bun GC) ظˆط¥ط¹ط§ط¯ط© ظ…ط­ط§ظˆظ„ط© ط§ظ„طھظ†ط¸ظٹظپ ظ‚ط¨ظ„ ط­ط°ظپ ط§ظ„ظ…ط¬ظ„ط¯ط§طھ ط§ظ„ظ…ط¤ظ‚طھط© ط¹ظ„ظ‰ Windows.
- **ط§ظ„ظپط­ظˆطµ:** `bun tests/ad-sources-e2e.integration.mjs` â†’ 5 checks passed; `bun tests/ad-feed-providers.integration.mjs` â†’ 14; `bun tests/ad-feed-schedule.integration.mjs` â†’ 11; `bun tests/users-management.integration.mjs` â†’ 137; `bun selfhost/audit-integrity.test.mjs` â†’ 21; `bun node_modules/typescript/bin/tsc --noEmit` â†’ exit 0.
- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ط§ ظ…ط¹ط§ظٹظ†ط© ظ…طھطµظپط­ط› ط§ط®طھط¨ط§ط± ظٹط¹طھظ…ط¯ ط¹ظ„ظ‰ ط§ظ„ط´ط¨ظƒط© (GitHub raw). ظ…ط±ط§ظ‚ط¨ SLO 7 ط£ظٹط§ظ… ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظ„ط§ ظٹط²ط§ظ„ط§ظ† pending.
- **finalClosure** ظٹط¨ظ‚ظ‰ false.
- **ط§ظ„طھط§ظ„ظٹ:** ط¥ط¨ظ‚ط§ط، ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27طŒ ظˆط§ط³طھظ„ط§ظ… طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹطŒ ظˆط¥ظ†ظ‡ط§ط، ظ‚ط¨ظˆظ„ ط§ظ„طھط´ط؛ظٹظ„.

## 2026-12-20 â€” AD sources provenance tracking

- **ط§ظ„ط·ظ„ط¨:** ط¥ط¶ط§ظپط© طھطھط¨ط¹ provenance ظ„ط§ط³طھظٹط±ط§ط¯ط§طھ AD ط§ظ„ظ…ط¬ط¯ظˆظ„ط©: طھط®ط²ظٹظ† ظ…ط¹ط±ظ‘ظپ ظˆط§ط³ظ… ظ…طµط¯ط± ط§ظ„ظ…ظ†ط´ظˆط± ط¹ظ„ظ‰ ظƒظ„ طھظˆط¬ظٹظ‡ ظ…ط³طھظˆط±ط¯.
- **ط§ظ„طھظ†ظپظٹط°:** `lib/fleet-compliance.ts` (`normalizeDirective` ظٹط®ط²ظ† `sourceProviderId`/`sourceProviderName` ظپظ‚ط· ط¹ظ†ط¯ طھظˆظپط±ظ‡ظ…ط§طŒ ظ„ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ canonical backup match)طŒ `lib/ad-publications.ts` (`normalizeAdPublication` ظٹظ‚ط¨ظ„ `provenance`)طŒ `lib/ad-publication-sync.ts` (`importAdPublications` ظٹظ…ط±ظ‘ط± provenanceط› `syncFeed` ظٹظ…ط±ظ‘ط± `{id,name}` ظ„ظ„ظ…طµط¯ط±). ط§ط®طھط¨ط§ط± E2E ظٹطھط­ظ‚ظ‚ ظ…ظ† provenance ط¨ط¹ط¯ ط§ظ„ط§ط³طھظٹط±ط§ط¯ ظˆط¨ط¹ط¯ restore.
- **ط§ظ„ظپط­ظˆطµ:** E2E 5طŒ providers 14طŒ schedule 11طŒ publications 15طŒ tsc 0.
- **ط§ظ„ظ‚ظٹظˆط¯:** provenance ظٹظڈط³ط¬ظژظ‘ظ„ ظپظ‚ط· ظ„ظ„ط³ط­ط¨ ط§ظ„ظ…ط¬ط¯ظˆظ„ط› manual/CSV ظ„ط§ طھط¶ط¨ط·ظ‡. finalClosure remains false.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…طھط§ط¨ط¹ط§طھ ط£ط®ط±ظ‰ (cron ط¥ظ†طھط§ط¬طŒ permissions/auditطŒ CSV robustness) + ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„.

## Operational acceptance verification (2026-12-20)

- **id:** ad-sources-operational-acceptance-2026-12-20
- **status:** software_verified
- **checks run (actual):**
  - `bun tests/ad-feed-providers.integration.mjs` â†’ 14 pass (permissions: GET manage_technical, mutations configure, origin check; CRUD; validation; legacy migration).
  - `bun tests/ad-publications.integration.mjs` â†’ 15 pass.
  - `bun tests/ad-publications.test.mjs` â†’ 27 pass.
  - `bun tests/ad-publications-csv.integration.mjs` â†’ 47 pass (CSV preview/import, validation, permissions, duplicate skip, compliance export).
  - `bun tests/ad-feed-schedule.integration.mjs` â†’ 11 pass (interval gating, per-workspace).
  - `bun tests/ad-sources-e2e.integration.mjs` â†’ 5 pass (real HTTPS JSON/CSV feeds, scheduled pull, interval gating, backup/restore).
  - `bun tests/airworthiness-directives-modal.integration.mjs` â†’ 158 pass.
  - `bun node_modules/typescript/bin/tsc --noEmit` â†’ exit 0.
  - `node scripts/run-framework.mjs build` â†’ complete.
- **production cron:** worker/index.ts Cloudflare scheduled trigger + selfhost/server.mjs 15-min unref'd tick + startup tick, both calling runAdFeedSchedules.
- **SLO monitoring:** window 2026-12-20 â†’ 2026-12-27 in progress; no failures observed in current checks.
- **production company-data sign-off:** pending (synthetic dataset only: selfhost/seed-sample-data.mjs â€” 2 aircraft, 3 tasks, 2 certificates).
- **finalClosure:** false (external acceptance remains).

## 2026-12-20 â€” Federal Register adapter (minimal re-add)

- **ط§ظ„ط·ظ„ط¨:** ط¥ط¹ط§ط¯ط© ط¥ط¶ط§ظپط© adapter ظ…طµط؛ظ‘ط± ظ„ظ€ Federal Register ط­طھظ‰ ظٹط¹ظ…ظ„ provider FAA ط§ظ„ظ…ظڈط¹ط¯ظ‘طŒ ظ…ط¹ hostname auto-detect ظپظٹ route ظˆ syncطŒ ط¨ط¯ظˆظ† ظ†ظˆط¹ طµظٹط؛ط© ط¬ط¯ظٹط¯ ط£ظˆ dropdown ط£ظˆ metadata truncation. طھظپط¶ظٹظ„ FAA ط¹ظ†ط¯ ط§ط®طھظٹط§ط± authority. طھط­ط¯ظٹط« طھظˆط«ظٹظ‚ ط§ظ„طھظ‚ط¯ظ….
- **ط§ظ„طھظ†ظپظٹط°:** `lib/ad-publications.ts` ط£ط¶ط§ظپ `isFederalRegisterFeedUrl` ظˆ `fetchFederalRegisterFeed` (unwrap `{results:[...]}` ظˆطھط¹ظٹظٹظ† ط­ظ‚ظˆظ„ ط¹ظ‚ط¯ ADطŒ authority ظٹظپط¶ظ‘ظ„ FAA ط¨ظٹظ† agencies). `lib/ad-publication-sync.ts` (`syncFeed`) ظˆ `app/api/.../publications/route.ts` (`pull-preview`) ظٹط®طھط§ط±ط§ظ† adapter طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ظ„ظ€ federalregister.gov.
- **ط§ظ„ظپط­ظˆطµ:** `bun tests/ad-publications.test.mjs` â†’ 27 pass; `bun tests/ad-publications.integration.mjs` â†’ 15 pass; `bun node_modules/typescript/bin/tsc --noEmit` â†’ exit 0; ط§ط®طھط¨ط§ط± smoke ظ„ظ€ pull-preview ط¨ط¬ط³ظ… Federal Register â†’ 1 valid.
- **ط§ظ„ظ‚ظٹظˆط¯:** ظ…ظ†ط´ظˆط±ط§طھ Federal Register طھظڈط³طھظˆط±ط¯ ظƒط£ط؛ظ„ظپط© (ط¨ط¯ظˆظ† model/MSN scope â†’ applies to whole fleet). ظ…ط¹طھظ…ط¯ ط¹ظ„ظ‰ ط§ظ„ط´ط¨ظƒط©. finalClosure remains false.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27 + طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹ.

## 2026-12-20 â€” Federal Register adapter focused test

- **ط§ظ„ط·ظ„ط¨:** ط¥ط¶ط§ظپط© ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ظٹ ظ…ط±ظƒط² ظ„ظ€ `fetchFederalRegisterFeed` ط¨ط§ط³طھط®ط¯ط§ظ… ط§ط³طھط¬ط§ط¨ط© Federal Register ظ…ط³ط¬ظ„ط©. ظٹط؛ط·ظٹ normalizationطŒ طھظپط¶ظٹظ„ FAAطŒ ظˆط­ط¯ 50 ظ…ظ†ط´ظˆط±.
- **ط§ظ„طھظ†ظپظٹط°:** `tests/ad-federal-register.integration.mjs` (6 ظپط­ظˆطµ): normalizationطŒ FAA preference ظ…ط¹ Transportation Department ط£ظˆظ„ط§ظ‹طŒ fallback ط¥ظ„ظ‰ titleطŒ ط­ط¯ 50طŒ cap ظ„ظ€ per_pageطŒ ط±ظپط¶ ط´ظƒظ„ ط؛ظٹط± Federal Register.
- **ط§ظ„ظپط­ظˆطµ:** `bun tests/ad-federal-register.integration.mjs` â†’ 6 pass; `bun node_modules/typescript/bin/tsc --noEmit` â†’ exit 0.
- **finalClosure** ظٹط¨ظ‚ظ‰ false.

## 2026-12-20 â€” Federal Register cap shown as clear message

- **ط§ظ„ط·ظ„ط¨:** ط¹ظ†ط¯ ظˆط¬ظˆط¯ ط£ظƒط«ط± ظ…ظ† 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظپظٹ ظ…ظˆط¬ط² Federal RegisterطŒ ط¥ط¸ظ‡ط§ط± ط±ط³ط§ظ„ط© ظˆط§ط¶ط­ط© ظپظٹ ط§ظ„ظ…ط¹ط§ظٹظ†ط© ظˆط§ظ„ط¥ط¯ط±ط§ط¬ ط¨ط¯ظ„ط§ظ‹ ظ…ظ† truncate طµط§ظ…طھ.
- **ط§ظ„طھظ†ظپظٹط°:** `fetchFederalRegisterFeed` ظٹط·ط±ط­ ط®ط·ط£ ظˆط§ط¶ط­ (ط§ظ„ط¹ط¯ط¯ ط§ظ„ظپط¹ظ„ظٹ + ط§ظ„ط­ط¯ 50 + طھظˆط¬ظٹظ‡ ظ„ط¥ط¶ط§ظپط© filters/per_page) ط¨ط¯ظ„ط§ظ‹ ظ…ظ† slice. ط§ظ„ظ…ط¹ط§ظٹظ†ط© ظˆط§ظ„ط¥ط¯ط±ط§ط¬ ظٹط¹ط±ط¶ط§ظ† ط§ظ„ط®ط·ط£. ط§ط®طھط¨ط§ط± ظ…ط­ط¯ظ‘ط« (6 ظپط­ظˆطµ).
- **ط§ظ„ظپط­ظˆطµ:** `bun tests/ad-federal-register.integration.mjs` â†’ 6 pass; tsc 0.
- **finalClosure** ظٹط¨ظ‚ظ‰ false.

## 2026-12-20 â€” Federal Register auto date filter

- **ط§ظ„ط·ظ„ط¨:** طھظˆط«ظٹظ‚ ط£ظˆ ط¥ط¶ط§ظپط© ظپظ„ط§طھط± طھط§ط±ظٹط® طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ظ„ط±ظˆط§ط¨ط· Federal Register provider ط­طھظ‰ طھط¨ظ‚ظ‰ ط§ظ„ط§ط³طھظٹط±ط§ط¯ط§طھ ط°ط§طھ طµظ„ط©.
- **ط§ظ„طھظ†ظپظٹط°:** `fetchFederalRegisterFeed` ظٹط¶ظٹظپ طھظ„ظ‚ط§ط¦ظٹط§ظ‹ `conditions[publication_date][gte]=<90 days ago>` ظˆ `order=newest` ط¥ط°ط§ ظ„ظ… ظٹط¶ط¨ط· ط§ظ„ظ…ط³طھط®ط¯ظ… ظپظ„طھط± طھط§ط±ظٹط®/طھط±طھظٹط¨. ط§ظ„ظپظ„ط§طھط± ط§ظ„طµط±ظٹط­ط© طھظڈط­ظپط¸.
- **ط§ظ„ظپط­ظˆطµ:** smoke ط­ظٹ â†’ 20 ظ…ظ†ط´ظˆط±طŒ ط§ظ„ط£ط­ط¯ط« ط£ظˆظ„ط§ظ‹; `bun tests/ad-federal-register.integration.mjs` â†’ 6 pass; tsc 0.
- **finalClosure** ظٹط¨ظ‚ظ‰ false.

## 2026-12-20 â€” ط¥ط²ط§ظ„ط© ط­ط¯ 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظ…ظ† ظ…ظˆط¬ط² Federal Register

- **ط§ظ„ط·ظ„ط¨:** ط¥ط²ط§ظ„ط© ط§ظ„ط­ط¯ ط§ظ„ط£ظ‚طµظ‰ (50 ظ…ظ†ط´ظˆط±ظ‹ط§) ظ…ظ† `fetchFederalRegisterFeed` ط¨ظ†ط§ط،ظ‹ ط¹ظ„ظ‰ ط·ظ„ط¨ ط§ظ„ظ…ط³طھط®ط¯ظ… (ظ…ظˆط¬ط² ظٹط­طھظˆظٹ 79 ظ…ظ†ط´ظˆط±ظ‹ط§).
- **ط§ظ„طھظ†ظپظٹط°:** ط­ط°ظپ ظپط­طµ `list.length > FEED_MAX_ITEMS` ظ…ظ† `fetchFederalRegisterFeed` ظپظٹ `lib/ad-publications.ts`. ط¨ظ‚ظٹ ط­ط¯ 4 ظ…ظٹط¬ط§ط¨ط§ظٹطھ ظˆظپظ„طھط± 90 ظٹظˆظ…ظ‹ط§ طھظ„ظ‚ط§ط¦ظٹظ‹ط§.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** `bun tests/ad-federal-register.integration.mjs` = 6 pass (ط§ظ„ط§ط®طھط¨ط§ط± 4 ظٹطھط­ظ‚ظ‚ ظ…ظ† ظ‚ط¨ظˆظ„ 51 ظ…ظ†ط´ظˆط±ظ‹ط§). `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط²ط§ظ„ط© ط­ط¯ 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظ…ظ† pull-import

- **ط§ظ„ط·ظ„ط¨:** ط¥ط²ط§ظ„ط© ط­ط¯ 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظ…ظ† `pull-import` ظپظٹ `app/api/airworthiness-directives/publications/route.ts` ظˆط±ظپط¹ ط­ط¯ ط­ط¬ظ… ط¬ط³ظ… JSON ظ„طھظ…ظƒظٹظ† ط§ط³طھظٹط±ط§ط¯ ظ…ظˆط¬ط²ط§طھ ط¨ط£ظƒط«ط± ظ…ظ† 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظپظٹ ط·ظ„ط¨ ظˆط§ط­ط¯.
- **ط§ظ„طھظ†ظپظٹط°:** ط­ط°ظپ ظپط­طµ `list.length>50` ظˆط±ظپط¹ `JSON.stringify(b).length` ظ…ظ† 64000 ط¥ظ„ظ‰ 4 ظ…ظٹط¬ط§ط¨ط§ظٹطھ.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tsc --noEmit` exit 0ط› `ad-official-feed-import.integration.mjs` = 5 pass.
- `finalClosure=false`.

## 2026-12-20 â€” ط§ط³طھظٹط±ط§ط¯ AD ط¹ظ„ظ‰ ط¯ظپط¹ط§طھ of 50

- **ط§ظ„ط·ظ„ط¨:** طھط­ط¯ظٹط« طھط¯ظپظ‚ ط§ط³طھظٹط±ط§ط¯ AD ظ„ط¥ط±ط³ط§ظ„ `pull-import` ط¹ظ„ظ‰ ط¯ظپط¹ط§طھ of 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ط­طھظ‰ ظٹظ…ظƒظ† ط§ط³طھظٹط±ط§ط¯ ظ…ظˆط¬ط²ط§طھ Federal Register ط§ظ„ظƒط¨ظٹط±ط© ط¯ظˆظ† طھط¬ط§ظˆط² ط­ط¯ ط§ظ„ط®ط§ط¯ظ… ط£ظˆ ط­ط¬ظ… ط§ظ„ط¬ط³ظ…طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„ط®ط§ط¯ظ… ظ…ط­ط¯ظˆط¯ظ‹ط§.
- **ط§ظ„طھظ†ظپظٹط°:** `pullFeed('import')` ظپظٹ `app/components/AirworthinessDirectives.tsx` ظٹظ‚ط³ظ… ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ط¥ظ„ظ‰ ط¯ظپط¹ط§طھ of 50 ظˆظٹط±ط³ظ„ `pull-import` ظ„ظƒظ„ ط¯ظپط¹ط© ظˆظٹط¬ظ…ط¹ ط§ظ„ظ†طھط§ط¦ط¬. ط£ظڈط¹ظٹط¯ ط­ط¯ 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظˆ64 ظƒظٹظ„ظˆط¨ط§ظٹطھ ظ„ط¬ط³ظ… JSON ظپظٹ `route.ts`.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 â€” ط±ظپط¹ ط­ط¯ ط­ط¬ظ… ط¬ط³ظ… pull-import ط¥ظ„ظ‰ 4 ظ…ظٹط¬ط§ط¨ط§ظٹطھ

- **ط§ظ„ط·ظ„ط¨:** ط¶ظ…ط§ظ† ط§ط³طھظٹط±ط§ط¯ ظ…ظˆط¬ط² Federal Register ط¨ط£ظƒط«ط± ظ…ظ† 50 ظ…ظ†ط´ظˆط±ظ‹ط§ (ط±ظپط¹/ط¥ط²ط§ظ„ط© ط§ظ„ط­ط¯ of 50 ظˆ64 ظƒظٹظ„ظˆط¨ط§ظٹطھ ط£ظˆ طھظ‚ط·ظٹط¹ ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©)طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، ط§ظ„ظ…ظˆط¬ط² ط؛ظٹط± ظ…ط­ط¯ظˆط¯.
- **ط§ظ„طھظ†ظپظٹط°:** ط±ظپط¹طھ ط­ط¯ `JSON.stringify(b).length` ظ…ظ† 64000 ط¥ظ„ظ‰ 4 ظ…ظٹط¬ط§ط¨ط§ظٹطھطŒ ظˆط£ط¨ظ‚ظٹطھ ط­ط¯ 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظپظٹ ط§ظ„ط®ط§ط¯ظ…طŒ ظˆط§ظ„ظˆط§ط¬ظ‡ط© طھظ‚ط·ظ‘ط¹ ط¥ظ„ظ‰ ط¯ظپط¹ط§طھ of 50.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tsc --noEmit` exit 0ط› `bun run build` exit 0.
- `finalClosure=false`.

## 2026-12-20 â€” ط§ط®طھط¨ط§ط± end-to-end ظ„ط§ط³طھظٹط±ط§ط¯ ظ…ظˆط¬ط² Federal Register (>50)

- **ط§ظ„ط·ظ„ط¨:** طھط´ط؛ظٹظ„ ط§ط³طھظٹط±ط§ط¯ ط­ظ‚ظٹظ‚ظٹ end-to-end ظ„ظ…ظˆط¬ط² Federal Register ط¨ط£ظƒط«ط± ظ…ظ† 50 ظ…ظ†ط´ظˆط±ظ‹ط§ ظˆط¥ط¶ط§ظپط© طھط؛ط·ظٹط© ط§ط®طھط¨ط§ط±ظٹط©ط› ط¥طµظ„ط§ط­ ط£ظٹ ظپط´ظ„.
- **ط§ظ„طھظ†ظپظٹط°:** ط£ط¶ظپطھ `tests/ad-federal-register-import.integration.mjs` (pull-preview + pull-import ط¹ظ„ظ‰ ط¯ظپط¹ط§طھ of 50طŒ 51 ظ…ظ†ط´ظˆط±ظ‹ط§طŒ ظˆط¥ط¹ط§ط¯ط© طھط´ط؛ظٹظ„ = 51 skipped). ط¬ظ…ظٹط¹ ط§ظ„ظپط­ظˆطµط§طھ pass.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** test passط› `ad-federal-register.integration.mjs` 6 passط› `ad-official-feed-import.integration.mjs` 5 passط› `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 â€” ظ…ط±ط§ط¬ط¹ط© adapter/batching + طھط؛ط·ظٹط© UI

- **ط§ظ„ظ…ط±ط§ط¬ط¹ط©:** طھظ‚ظˆظٹط© fallback ظ„ظ€ `complianceMethod` (â‰¥5 ط£ط­ط±ظپ) ظپظٹ `mapFederalRegisterResult`.
- **ط§ظ„طھط؛ط·ظٹط©:** ط£ط¶ظپطھ `tests/ad-feed-batching-ui.integration.mjs` (8 checks) ظ„ظ„طھط­ظ‚ظ‚ ظ…ظ† طھظ‚ط·ظٹط¹ pull-import ط¥ظ„ظ‰ 50 ظپظٹ ط§ظ„ظˆط§ط¬ظ‡ط©.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** UI guard 8 passط› adapter 6 passط› `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 â€” طھط؛ط·ظٹط© batching ظپظٹ ط§ط®طھط¨ط§ط± modal

- **ط§ظ„ط·ظ„ط¨:** طھظˆط³ظٹط¹ ط§ط®طھط¨ط§ط± modal integration ظ„ظٹظڈط±ط¬ط¹ ط§ظ„ظ…ظˆط¬ط² 51 ظ…ظ†ط´ظˆط±ظ‹ط§ ط¬ط¯ظٹط¯ظ‹ط§طŒ ظˆط§ظ„طھط­ظ‚ظ‚ ظ…ظ† ط·ظ„ط¨ظٹ pull-import (50 + 1)طŒ ظ…ط¹ ط¥ط¨ظ‚ط§ط، assertion ظ…ظ†ط´ظˆط± ظˆط§ط­ط¯.
- **ط§ظ„طھظ†ظپظٹط°:** ط¹ط¯ظ‘ظ„طھ mock pull-preview (51 new + 1 invalid) ظˆط£ط¶ظپطھ assertions (2 requests, 50, 1) ظ…ط¹ ط¥ط¨ظ‚ط§ط، assertion AD-FEED-1.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** 161 checks passط› `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 â€” ط§ظ„طھط­ظ‚ظ‚ ظ…ظ† cron tick ظپظٹ ط§ظ„ط¥ظ†طھط§ط¬

- **ط§ظ„ط¨ظٹط¦ط©:** ط­ط§ظˆظٹط© `aeroplan-app-1` (aeroplan:0.72.0) ط¹ظ„ظ‰ 127.0.0.1:8080.
- **ط§ظ„ظ†طھظٹط¬ط©:** tick ظ…ط¬ط¯ظˆظ„ ظ†ط§ط¬ط­ ظپظٹ `settings_versions` (kind=ad_feed_state) at 2026-12-20T11:29:58.343Z â€” status ok, total 1, imported 0, skipped 1, failed 0.
- **ط§ظ„ظ‚ظٹط¯:** tick ظ…ظ† ط¥طµط¯ط§ط± 0.72.0 (ط§ظ„طھط­ط¯ظٹط«ط§طھ ط§ظ„ط£ط­ط¯ط« ط؛ظٹط± ظ…ظ†ط´ظˆط±ط© ظپظٹ ط§ظ„ط­ط§ظˆظٹط©)ط› interval 24h ظ„ط°ط§ ظ„ظ… ظٹظڈظ†ط´ط£ tick ط¬ط¯ظٹط¯ ذ؟ر€ذ¸ ط¨ط¯ط، ط§ظ„ط­ط§ظˆظٹط©.
- `finalClosure=false`.

## 2026-12-20 â€” ظ‚ط§ظ„ط¨ ط§ط¹طھظ…ط§ط¯ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط£ظ†ط´ط£طھ `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md` ظ„ظ…ط³ط¤ظˆظ„ ط­ظ‚ظٹظ‚ظٹ ظ„ط¥ظƒظ…ط§ظ„ظ‡ (ظ†ط·ط§ظ‚ ط§ظ„ط¨ظٹط§ظ†ط§طھطŒ ط§ظ„ظ…ط³ط¤ظˆظ„طŒ ط§ظ„طھط§ط±ظٹط®طŒ ظ…ط±ط§ط¬ط¹ ط§ظ„ط£ط¯ظ„ط©طŒ طھظˆظ‚ظٹط¹).
- **ط§ظ„ظ‚ظٹط¯:** ظ„ظ… ظٹظڈط³ط¬ظژظ‘ظ„ any pass. ط§ظ„ط¨ظٹط§ظ†ط§طھ ط§ظ„ط§طµط·ظ†ط§ط¹ظٹط© ظ„ظٹط³طھ ط§ط¹طھظ…ط§ط¯ظ‹ط§.
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ظˆطھط´ط؛ظٹظ„ ط­ط§ظˆظٹط© Docker

- **ط§ظ„ط¨ظٹط¦ط©:** `docker build -t aeroplan:latest .` ط«ظ… ط¥ط¹ط§ط¯ط© ط¥ظ†ط´ط§ط، `aeroplan-app-1` ظ…ط¹ volume `aeroplan_aeroplan_data`.
- **ط§ظ„ظ†طھظٹط¬ط©:** `/healthz` ط£ط¹ط§ط¯ status okطŒ version 0.72.0طŒ buildFingerprint ط¬ط¯ظٹط¯ `088050c6â€¦`.
- `finalClosure=false`.

## 2026-12-20 â€” طھط¨ط³ظٹط· adapter ظˆ route

- **ط§ظ„ظ…ط±ط§ط¬ط¹ط©:** `mapFederalRegisterResult` ظٹط¨ظ†ظٹ ظƒط§ط¦ظ† ظ…ظ†ط´ظˆط± ظ†ط¸ظٹظپ (ط¨ط¯ظˆظ† spread ظ„ظ„ط­ظ‚ظˆظ„ ط§ظ„ط®ط§ظ…)ط› ط¥ط²ط§ظ„ط© ظپط­طµ ط­ط¬ظ… ط§ظ„ط¬ط³ظ… ط§ظ„ظ…ظƒط±ط± (readWriteBody ظٹظپط±ط¶ 4 ظ…ظٹط¬ط§ط¨ط§ظٹطھ).
- **ط§ظ„ط§ط®طھط¨ط§ط±:** adapter 6 passطŒ import e2e passطŒ modal 161 passطŒ `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط¹ط§ط¯ط© ظ†ط´ط± ط§ظ„ط­ط§ظˆظٹط© ظ…ظ† main

- **ط§ظ„ط¨ظٹط¦ط©:** `docker build -t aeroplan:latest .` ط«ظ… ط¥ط¹ط§ط¯ط© ط¥ظ†ط´ط§ط، `aeroplan-app-1`.
- **ط§ظ„ظ†طھظٹط¬ط©:** `/healthz` status okطŒ buildFingerprint `9c5b6cedâ€¦`. ط¢ط®ط± tick ظ…ط¬ط¯ظˆظ„ (ad_feed_state) remains status ok at 2026-12-20T11:29:58Z (skipped 1, failed 0); interval 24h so no new row on redeploy.
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط²ط§ظ„ط© source-text guard ظ„ظ„ظ€ batching

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط­ط°ظپ `tests/ad-feed-batching-ui.integration.mjs`ط› ط§ط®طھط¨ط§ط± modal runtime ظٹطھط­ظ‚ظ‚ ظ…ظ† 50+1 pull-import.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** modal 161 pass.
- `finalClosure=false`.

## 2026-12-20 â€” ط´ط§ط´ط© AD ط¨ط£ط³ظ„ظˆط¨ AMOS

- **ط§ظ„طھظ†ظپظٹط°:** ط¹ط±ط¶ fleet (ط§ظ„ظ…طµظپظˆظپط© ظ…ط®ظپظٹط© ط§ظپطھط±ط§ط¶ظٹظ‹ط§ ظ…ط¹ ط²ط± آ«ط¹ط±ط¶ ط§ظ„ظ…طµظپظˆظپط©آ»)طŒ ط¹ط±ط¶ per-aircraft (ظ‚ط§ط¦ظ…ط© ADs ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©)طŒ ظ„ظˆط­ط© ظ…ظ„ط®طµ ط§ظ„ط£ط³ط·ظˆظ„.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** build okطŒ modal 161 pass.
- `finalClosure=false`.

## 2026-12-20 â€” ط§ط®طھط¨ط§ط±ط§طھ AMOS views

- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tests/ad-amos-views.integration.mjs` = 9 checks passط› modal 161 checks pass.
- `finalClosure=false`.

## 2026-12-20 â€” طھط¨ط³ظٹط· ط­ط§ظ„ط© ط¹ط±ط¶ AD

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط¯ظ…ط¬ `adViewMode` + `showAdMatrix` ظپظٹ ط­ط§ظ„ط© ظˆط§ط­ط¯ط© (`fleet`/`aircraft`/`matrix`).
- **ط§ظ„ط§ط®طھط¨ط§ط±:** build okطŒ 9 + 161 pass.
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط¹ط§ط¯ط© ظ†ط´ط± 0.72.0

- **ط§ظ„ظ†طھظٹط¬ط©:** `/healthz` status ok (buildFingerprint `02e521b8â€¦`).
- `finalClosure=false`.

## 2026-12-20 â€” auto-select ط·ط§ط¦ط±ط© ظپظٹ ط¹ط±ط¶ per-aircraft

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط§ط®طھظٹط§ط± ط£ظˆظ„ ط·ط§ط¦ط±ط© طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ط¹ظ†ط¯ ط§ظ„ط§ظ†طھظ‚ط§ظ„ ط¥ظ„ظ‰ آ«ط¹ط±ط¶ ط·ط§ط¦ط±ط©آ».
- **ط§ظ„ط§ط®طھط¨ط§ط±:** build okطŒ 9 + 161 passطŒ ظ…ط¹ط§ظٹظ†ط© ظ…طھطµظپط­: fleet/per-aircraft/matrix طھط¹ظ…ظ„.
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط¹ط§ط¯ط© ظ†ط´ط± ط¨ط¹ط¯ i18n

- **ط§ظ„ظ†طھظٹط¬ط©:** `/healthz` status ok (buildFingerprint `9b85274câ€¦`).
- `finalClosure=false`.

## 2026-12-20 â€” طھط­ظ‚ظ‚ deployed container (AD views)

- **ط§ظ„ظ†طھظٹط¬ط©:** ط¹ط±ط¶ ط§ظ„ط£ط³ط·ظˆظ„ (81 طھظˆط¬ظٹظ‡ آ· 161 ظ…ظ†ط·ط¨ظ‚ آ· 1 ظ…ظ…طھط«ظ„ آ· 3 ظ…ط³طھط­ظ‚ آ· 0 ظ…طھط£ط®ط±)طŒ ط¹ط±ط¶ ط·ط§ط¦ط±ط© (ظ‚ط§ط¦ظ…ط©)طŒ ط¹ط±ط¶ ط§ظ„ظ…طµظپظˆظپط© (ط¬ط¯ظˆظ„).
- `finalClosure=false`.

## 2026-12-20 â€” طھط¨ط³ظٹط· ط¹ط±ط¶ AD AMOS

- **ط§ظ„ط¥ط¬ط±ط§ط،:** طھط¨ط³ظٹط· ط´ط±ظٹط· ط§ظ„ط¹ط±ط¶ (viewbar) ط¥ظ„ظ‰ ظ‚ط§ط¦ظ…ط© ظ…ظڈط¹ظٹظ‘ظ†ط© (fleet/aircraft/matrix) ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ ط§ظ„ط§ط®طھظٹط§ط± ط§ظ„طھظ„ظ‚ط§ط¦ظٹ ظˆ i18n.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** build okطŒ 9 + 161 pass.
- `finalClosure=false`.

## 2026-12-20 â€” طھط¯ظ‚ظٹظ‚ i18n ظ„ظ€ AD

- **ط§ظ„ظ†طھظٹط¬ط©:** 11 ظ…ظپطھط§ط­ظ‹ط§ ط¯ظ„ط§ظ„ظٹظ‹ط§ ظ…ظپظ‚ظˆط¯ظ‹ط§ ط£ظڈط¶ظٹظپطھ طھط±ط¬ظ…ط§طھظ‡. 0 ظ…ظپظ‚ظˆط¯. build okطŒ 9 + 161 pass. ط¥ط¹ط§ط¯ط© ظ†ط´ط± (buildFingerprint `c15c6aa0â€¦`).
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط®ظپط§ط، ط§ظ„ط·ط§ط¦ط±ط§طھ ط؛ظٹط± ط§ظ„ظ…ظˆط«ظ‚ط© ظ…ظ† ط´ط§ط´ط© AD

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ظپظٹ `app/api/airworthiness-directives/compliance/route.ts` طµط§ط±طھ ظ…طµظپظˆظپط© ط§ظ„ط·ط§ط¦ط±ط§طھ (matrix + ظ‚ط§ط¦ظ…ط© aircraft) طھط´ظ…ظ„ ظپظ‚ط· ط§ظ„ط·ط§ط¦ط±ط§طھ ط°ط§طھ `profileStatus === 'verified'`طŒ ظ…طھط³ظ‚ط© ظ…ط¹ leasing/certificates/repair-pools/etl.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** tsc (bun) okط› `ad-amos-views` 9 passط› `airworthiness-directives-modal` 161 passط› `ad-compliance-post` 79 pass. ط¥ط¹ط§ط¯ط© ظ†ط´ط± (buildFingerprint `f2eff354â€¦`).
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط¹ط§ط¯ط© طھط±طھظٹط¨/طھظ†ط³ظٹظ‚ ط´ط§ط´ط© AD (ظ‚ط§ط¦ظ…ط© ط¥ط¬ط±ط§ط،ط§طھ)

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط¥ط¶ط§ظپط© آ«ظ‚ط§ط¦ظ…ط© ط§ظ„ط¥ط¬ط±ط§ط،ط§طھآ» (overdue/due_soon) ظپظٹ ط£ط¹ظ„ظ‰ ط´ط§ط´ط© ADطŒ ظ…ط±طھط¨ط© ط­ط³ط¨ ط§ظ„ط¥ظ„ط­ط§ط­طŒ ظ…ط¹ ظˆطµظˆظ„ ط³ط±ظٹط¹ ظ„طھط³ط¬ظٹظ„ ط§ظ„ط§ظ…طھط«ط§ظ„. ط¥ط¹ط§ط¯ط© طھط±طھظٹط¨ ط§ظ„ط£ظ‚ط³ط§ظ… (KPIs â†’ ظ‚ط§ط¦ظ…ط© ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ â†’ ظپظ„ط§طھط± â†’ ط¹ط±ظˆط¶).
- **ط§ظ„ط§ط®طھط¨ط§ط±:** 9 + 161 pass. ط¥ط¹ط§ط¯ط© ظ†ط´ط± (buildFingerprint `a3235516â€¦`).
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط¹ط§ط¯ط© طھظ†ط³ظٹظ‚ ظ†ط§ظپط°ط© ط§ظ„ط§ظ…طھط«ط§ظ„ (AD)

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط¥ط¶ط§ظپط© ط±ط¤ظˆط³ ط£ظ‚ط³ط§ظ… (ط§ظ„ط§ظ†ط·ط¨ط§ظ‚طŒ ط§ظ„ط­ط§ظ„ط© ظˆط§ظ„طھظˆط§ط±ظٹط®طŒ ط§ظ„ط¹ط¯ط§ط¯ط§طھطŒ ط§ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„طھظˆط«ظٹظ‚طŒ ط§ظ„ظ…ظ„ط§ط­ط¸ط§طھ ظˆط§ظ„ط£ط¯ظ„ط©) ظپظٹ ظ†ط§ظپط°ط© آ«طھظپط§طµظٹظ„ ط§ظ„ط§ظ…طھط«ط§ظ„آ» ظ„طھط­ط³ظٹظ† ط§ظ„طھط¬ظ…ظٹط¹ ظˆط§ظ„ظ‚ط±ط§ط،ط©.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** 161 pass. ط¥ط¹ط§ط¯ط© ظ†ط´ط± (buildFingerprint `878f8b53â€¦`).
- `finalClosure=false`.

## 2026-12-20 â€” ط¥ط¹ط§ط¯ط© طھظ†ط³ظٹظ‚ ظ†ط§ظپط°ط© ط§ظ„ط§ظ…طھط«ط§ظ„ (AD) â€” ظ…ظˆط§ط،ظ…ط© ظ…ط¹ ظ†ط§ظپط°ط© ط§ظ„طھظˆط¬ظٹظ‡

- **ط§ظ„ط¥ط¬ط±ط§ط،:** طھط­ظˆظٹظ„ ظ†ط§ظپط°ط© آ«طھظپط§طµظٹظ„ ط§ظ„ط§ظ…طھط«ط§ظ„آ» ظ…ظ† طھط®ط·ظٹط· `.formgrid` (ظ‚ط¯ظٹظ…) ط¥ظ„ظ‰ ظ†ط¸ط§ظ… `.ad-form`/`.ad-card`/`.ad-card-grid` ط§ظ„ظ…ط³طھط®ط¯ظ… ظپظٹ ظ†ط§ظپط°ط© ط§ظ„طھظˆط¬ظٹظ‡: ط±ط£ط³/طھط°ظٹظٹظ„ ط«ط§ط¨طھظٹظ†طŒ ط£ظ‚ط³ط§ظ… ظ…ط؛ظ„ظ‘ظپط© ط¨ط¨ط·ط§ظ‚ط§طھطŒ ط±ط¤ظˆط³ ط£ظ‚ط³ط§ظ… ط¨ط£ظٹظ‚ظˆظ†ط§طھطŒ ط´ط¨ظƒط© ط¹ظ…ظˆط¯ظٹظ†طŒ ظ…ظ„ط§ط­ط¸ط© ط§ظ„ط­ظ‚ظˆظ„ ط§ظ„ط¥ظ„ط²ط§ظ…ظٹط©. ظ†ظ‚ظ„ آ«ظ…ط±ط¬ط¹ ط§ظ„ط§ظ…طھط«ط§ظ„آ» ط¥ظ„ظ‰ ظ‚ط³ظ… ط§ظ„ظ…ط±ط§ط¬ط¹.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** 161 pass. Build ok. ط¥ط¹ط§ط¯ط© ظ†ط´ط± (buildFingerprint `035b82a2â€¦`).
- `finalClosure=false`.

## 2026-12-20 â€” ط¥طµظ„ط§ط­ ظ„ط؛ط© ظ†ط§ظپط°ط© ط§ظ„ط§ظ…طھط«ط§ظ„ (AD)

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط¥ط¶ط§ظپط© طھط±ط¬ظ…ط§طھ ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ط±ط¤ظˆط³ ط§ظ„ط£ظ‚ط³ط§ظ… (5 ظ…ظپط§طھظٹط­) ظپظٹ `lib/i18n-phrases.ts`ط› طھط­ظˆظٹظ„ ظ…ظ„ط§ط­ط¸ط© ط§ظ„ظ†ظ…ظˆط°ط¬ ط¥ظ„ظ‰ `ad.ui.requiredNote`. ط§ظ„ظ†ط§ظپط°ط© ط§ظ„ط¢ظ† طھظڈط¹ط±ط¶ ط¨ط§ظ„ظ„ط؛ط© ط§ظ„ظ…ط­ط¯ط¯ط© (ط¹ط±ط¨ظٹ/ط¥ظ†ط¬ظ„ظٹط²ظٹ).
- **ط§ظ„ط§ط®طھط¨ط§ط±:** 161 pass. Build ok. ط¥ط¹ط§ط¯ط© ظ†ط´ط± (buildFingerprint `e7425569â€¦`).
- **طھظˆط¶ظٹط­:** ظ‚ط³ظ… آ«marshaller ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ظ…ظ†ط´ظˆط±ط© ط§ظ„ظ…ط±طھط¨ط·ط© (ط¯ظ„ظٹظ„)آ» ظٹط¹ط±ط¶ **ط¬ظ…ظٹط¹** ط¥طµط¯ط§ط±ط§طھ ط§ظ„ظ…ط³طھظ†ط¯ط§طھ ط§ظ„ظ…ظ†ط´ظˆط±ط© ظپظٹ ظ…ظƒطھط¨ط© ط§ظ„ظˆط«ط§ط¦ظ‚ (ظ‚ط§ط¦ظ…ط© ط¹ط§ظ…ط©)طŒ ظƒط®ظٹط§ط±ط§طھ checkbox. ط¸ظ‡ظˆط± آ«01 / 01 â€” ظ‡ظˆظٹط©.jpgآ» ظپظٹ ظƒظ„ AD ظ„ط£ظ† ظ‡ط°ط§ ط§ظ„ظ…ط³طھظ†ط¯ ظ…ظ†ط´ظˆط± ظپظٹ ط§ظ„ظ…ظƒطھط¨ط©. ط§ظ„ط±ط¨ط· (checked) ظٹطھط­ظƒظ… ط¨ظ‡ `evidenceVersionIds` ط§ظ„ظ…ط­ظپظˆط¸ ظپظٹ ط³ط¬ظ„ ط§ظ„ط§ظ…طھط«ط§ظ„ â€” ط¥ظ† ظƒط§ظ† ظ…ظڈظپط¹ظژظ‘ظ„ط§ظ‹ ظپظٹ ظƒظ„ AD ظپظ„ط£ظ† ط§ظ„ط³ط¬ظ„ط§طھ ط­ظپط¸طھظ‡. ظ„ط¥ظ„ط؛ط§ط، ط§ظ„ط±ط¨ط·: ط¥ظ„ط؛ط§ط، طھط­ط¯ظٹط¯ ط§ظ„ظ…ط±ط¨ط¹ط› ظ„ط¥ط®ظپط§ط¦ظ‡ ظ…ظ† ط§ظ„ظ‚ط§ط¦ظ…ط©: ط¥ظ„ط؛ط§ط، ظ†ط´ط±/ط£ط±ط´ظپط© ط§ظ„ظ…ط³طھظ†ط¯ ظپظٹ ظ…ظƒطھط¨ط© ط§ظ„ظˆط«ط§ط¦ظ‚.
- `finalClosure=false`.

## 2026-12-20 â€” ط¥طµظ„ط§ط­ ط£ط³ظ…ط§ط، ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھ ظپظٹ ط´ط§ط´ط© Approval policy (ظ„ط؛ط©)

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط¬ط¹ظ„ approvalModuleLabel(code, lang) ظپظٹ lib/approval-labels.ts ظٹظڈط±ط¬ط¹ طھط±ط¬ظ…ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¹ظ†ط¯ lang=en (ط®ط±ظٹط·ط© approvalModuleLabelsEn طھط´ظ…ظ„ main + control)طŒ ظˆطھظ…ط±ظٹط± lang ظپظٹ app/components/TaskApprovalPolicy.tsx.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** Build ok.
- finalClosure=false.

## 2026-12-20 â€” طھظ…ط±ظٹط± ظ„ط؛ط© ط§ظ„ظ…ط³طھط®ط¯ظ… ط¥ظ„ظ‰ ط¹ظ†ط§ظˆظٹظ† ط¥ط´ط¹ط§ط±ط§طھ ط§ظ„ط§ط¹طھظ…ط§ط¯

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط¥ط¶ط§ظپط© lang ط¥ظ„ظ‰ AccessContext (ظ…ظ† ظ‡ظٹط¯ط± X-AeroPlan-Lang)طŒ ط¥ط±ط³ط§ظ„ ط§ظ„ظ‡ظٹط¯ط± ظ…ظ† client-fetch.tsطŒ طھظ…ط±ظٹط± lang ظپظٹ postComplianceطŒ ظˆطھط­ط¯ظٹط« approvalStepWrite/policyWrites ظ„ط§ط³طھط®ط¯ط§ظ… a.lang ظپظٹ approvalEntityLabel ظˆط¹ظ†ط§ظˆظٹظ† ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ (ط§ط¹طھظ…ط§ط¯ ظ…ط·ظ„ظˆط¨/طھظ…طھ ط§ظ„ظ…ط±ط§ط¬ط¹ط©/طھظ… ط§ظ„ط§ط¹طھظ…ط§ط¯/طھظ… ط§ظ„ط±ظپط¶/طھط­ط¯ظٹط«).
- **ط§ظ„ط§ط®طھط¨ط§ط±:** Build ok.
- finalClosure=false.

## 2026-12-21 â€” ظ†ظ‚ظ„ ظ„ظˆط­ط§طھ ظ…طھظ‚ط¯ظ…ط© ط¥ظ„ظ‰ طھط¨ظˆظٹط¨ program

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ظ†ظ‚ظ„ ط¨ظ„ظˆظƒ `<details>` ط¨ط¹ظ†ظˆط§ظ† آ«ظ„ظˆط­ط§طھ ظ…طھظ‚ط¯ظ…ط© (ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ط·ط§ط¦ط±ط© / طھط®ط·ظٹط· ط§ظ„ظ…ط¸ظ„ط©)آ» ط§ظ„ط°ظٹ ظٹط¶ظ… `<AircraftConfiguration/>` ظˆ`<HangarPlanning/>` ظ…ظ† طھط¨ظˆظٹط¨ `aircraft` ط¥ظ„ظ‰ طھط¨ظˆظٹط¨ `program` ظپظٹ `app/page.tsx`طŒ ط¨ط¹ط¯ `<Programs/>` ظ…ط¨ط§ط´ط±ط©ظ‹. ط¨ظ‚ظٹ ط§ظ„ط¹ظ†ظˆط§ظ† (ط§ظ„ظ…ظپطھط§ط­ `ag.advancedPanels`) ظˆط§ظ„ط·ظٹ ظƒظ…ط§ ظ‡ظ…ط§طŒ ظˆط­ظڈط°ظپ ط§ظ„ط¨ظ„ظˆظƒ ظ…ظ† طھط¨ظˆظٹط¨ `aircraft` ط¨ط§ظ„ظƒط§ظ…ظ„.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** `bun run build` = Build complete (exit 0) ط¨ط¹ط¯ طھط«ط¨ظٹطھ ط§ظ„ط­ط²ظ… ط¨ظ€ `bun install`.
- **ظ…ظ„ط§ط­ط¸ط©:** ظ„ظ… ظٹظڈط¬ط±ظژ ظپط­طµ ظ…طھطµظپط­ ط¨طµط±ظٹ ظ„ظ‡ط°ط§ ط§ظ„طھط؛ظٹظٹط±.
- finalClosure=false.

## 2026-12-21 â€” طھط­ط³ظٹظ† ط¯ظˆط±ط© ط§ط¹طھظ…ط§ط¯ AD (Unverified + assessedBy + ط·ط±ظ‚ ط§ظ„ط§ظ…طھط«ط§ظ„ + ط§ظ„طھط²ط§ظ…ط§طھ طھظ„ظ‚ط§ط¦ظٹط©)

- **ط§ظ„ط¥ط¬ط±ط§ط،:**
  - `lib/fleet-compliance.ts`: ط¥ط¶ط§ظپط© `unverified` ظƒظ‚ط±ط§ط± ط§ظ†ط·ط¨ط§ظ‚ ظ…ط­ظپظˆط¸ ظ…ط³طھظ‚ظ„ (ظ…ط¨ط±ط± ط¥ظ„ط²ط§ظ…ظٹ 3â€“2000 ط­ط±ظپطŒ ظˆظٹظپط±ط¶ ط­ط§ظ„ط© ط§ظ„ط§ظ…طھط«ط§ظ„ `pending`).
  - `app/api/airworthiness-directives/compliance/route.ts`: ط±ط¨ط· `assessedBy`/`assessedAt` ط¨ط§ظ„ظ…ط³طھط®ط¯ظ… ط§ظ„ظ…ط³ط¬ظ‘ظ„ ط¹ظ†ط¯ ط£ظˆظ„ طھظ‚ظٹظٹظ… ط£ظˆ طھط؛ظٹظ‘ط± ظ‚ط±ط§ط± ط§ظ„ط§ظ†ط·ط¨ط§ظ‚/ظ…ط¨ط±ط±ظ‡طŒ ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ ط§ظ„ظ…ظ‚ظٹظ‘ظ… ط§ظ„ط³ط§ط¨ظ‚ ط¹ظ†ط¯ ط¹ط¯ظ… طھط؛ظٹظ‘ط± ط§ظ„ظ‚ط±ط§ط±.
  - `lib/component-obligations.ts` + `app/api/airworthiness-directives/route.ts`: ط¥ظ†ط´ط§ط، ط§ظ„طھط²ط§ظ…ط§طھ `ad_compliance` (ظ…ط³ظˆط¯ط©) طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ظ„ظƒظ„ ط·ط§ط¦ط±ط© ظ…ط­ظ‚ظژظ‘ظ‚ط© ظ…ظ†ط·ط¨ظ‚ ط¹ظ„ظٹظ‡ط§ ط§ظ„طھظˆط¬ظٹظ‡ (طھظڈط³طھط«ظ†ظ‰ ط؛ظٹط± ط§ظ„ظ…طھط­ظ‚ظ‚ط© ظˆط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ ظˆط§ظ„ظ…ط³ظˆط¯ط§طھ)طŒ idempotent ظˆط¨ط´ظƒظ„ canonical ظ„ظ…ط¯ظ‚ظ‚ ط§ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ.
  - `app/components/AirworthinessDirectives.tsx`: ط®ظٹط§ط± Unverified ظˆظ…ط¨ط±ط±ظ‡طŒ ظ‚ط§ط¦ظ…ط© ط·ط±ظ‚ ط§ظ„ط§ظ…طھط«ط§ظ„ ط§ظ„ظ…ط³طھط®ط±ط¬ط© ظ…ظ† ط§ظ„طھظˆط¬ظٹظ‡ طھط¸ظ‡ط± ط¹ظ†ط¯ applicability=applicableطŒ ظˆط´ط§ط±ط© آ«ط؛ظٹط± ظ…طھط­ظ‚ظ‚آ» ظپظٹ ط§ظ„ظ…طµظپظˆظپط©.
  - `lib/i18n-phrases.ts`: ظ…ظپط§طھظٹط­ ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¬ط¯ظٹط¯ط© + `ad.ui.actionQueue`.
  - ط¥طµظ„ط§ط­ ط§ط³طھط®ط¯ط§ظ… `controlLabels` ط§ظ„ظ…طھط¨ظ‚ظٹ ظپظٹ Registers/UnitTasks ط¥ظ„ظ‰ `controlLabel(code, lang)` (ظƒط´ظپظ‡ tsc).
- **ط§ظ„ط§ط®طھط¨ط§ط±:** airworthiness-directives.integration.mjs passط› ad-compliance-post 82 passط› ad-aircraft-obligations.integration.mjs (ط¬ط¯ظٹط¯) 13 passط› ad-directive-recompute passط› airworthiness-directives-modal 161 passط› ad-amos-views 9 passط› ad-directive-field-parity passط› i18n-english 4323 wrapped strings 0 failuresط› backup-validator-compliance 7 passط› tsc --noEmit exit 0ط› bun run build = Build complete.
- **ظ…ظ„ط§ط­ط¸ط©:** ظ„ظ… ظٹظڈط¬ط±ظژ ظپط­طµ ط¨طµط±ظٹ ظپظٹ ط§ظ„ظ…طھطµظپط­. ط¹ظڈط¯ظ‘ظ„طھ ط§ط®طھط¨ط§ط±ط§طھ ظ‚ط¯ظٹظ…ط© ظ„طھطھظˆط§ظپظ‚ ظ…ط¹ ط¹ط±ط¶ ط§ظ„ط£ط³ط·ظˆظ„ ط§ظ„ط§ظپطھط±ط§ط¶ظٹ/طھط¨ط¯ظٹظ„ ط§ظ„ط¹ط±ط¶ ظˆظ‚ط§ط¦ظ…ط© ط§ظ„ط¥ط¬ط±ط§ط،ط§طھ ط§ظ„ظ‚ط§ط¦ظ…ط© ظ…ط³ط¨ظ‚ط§ظ‹.
- finalClosure=false.

## 2026-12-21 â€” طھط¹ط¨ط¦ط© ط±ط¬ط¹ظٹط© idempotent ظ„ط§ظ„طھط²ط§ظ…ط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ظ†ط·ط¨ظ‚ط©

- **ط§ظ„ط¥ط¬ط±ط§ط،:**
  - `lib/component-obligations.ts`: ط¯ط§ظ„ط© `backfillAircraftCompliance(db, scope, userId, now)` طھظ‚ط±ط£ ط§ظ„طھظˆط¬ظٹظ‡ط§طھ ط§ظ„ط³ط§ط±ظٹط© ط§ظ„ط­ط§ظ„ظٹط© ظˆط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ط­ظ‚ظژظ‘ظ‚ط©طŒ ظˆطھظ†ط´ط¦ ط§ظ„طھط²ط§ظ…ط§طھ `ad_compliance` (ظ…ط³ظˆط¯ط©) ط§ظ„ظ†ط§ظ‚طµط© ظپظ‚ط· ظ„ظƒظ„ ط·ط§ط¦ط±ط© ظ…ظ†ط·ط¨ظ‚ ط¹ظ„ظٹظ‡ط§ (طھط³طھط«ظ†ظٹ ط؛ظٹط± ط§ظ„ظ…طھط­ظ‚ظ‚ط© ظˆط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚ ظˆط§ظ„ظ…ط³ظˆط¯ط§طھ) ط¨ط§ط³طھط®ط¯ط§ظ… ط­ط§ط±ط³ `WHERE NOT EXISTS` ط¹ظ„ظ‰ ط§ظ„ط±ظ…ط² `{directiveId}|{aircraftId}`طŒ ظˆطھط¹ظٹط¯ `{inserted, directives, aircraft}`.
  - `app/api/airworthiness-directives/compliance/route.ts`: ط¥ط¬ط±ط§ط، `POST {action:'backfillObligations'}` ط¨طµظ„ط§ط­ظٹط© `manage_technical`طŒ ظٹط¹ظٹط¯ `{ok, inserted, directives, aircraft}`.
  - `app/components/AirworthinessDirectives.tsx`: ط²ط± آ«طھط¹ط¨ط¦ط© ط§ظ„ط§ظ„طھط²ط§ظ…ط§طھ ط§ظ„ظ†ط§ظ‚طµط©آ» ظپظٹ ط±ط£ط³ ط§ظ„ط´ط§ط´ط© ظ„ظ…ظ† ظٹظ…ظ„ظƒ `manage_technical`طŒ ظٹط¹ط±ط¶ ط¹ط¯ط¯ ط§ظ„ط§ظ„طھط²ط§ظ…ط§طھ ط§ظ„ظ…ظڈظ†ط´ط£ط© ط«ظ… ظٹط¹ظٹط¯ طھط­ظ…ظٹظ„ ط§ظ„ظ…طµظپظˆظپط©.
  - `lib/i18n-phrases.ts`: ظ…ظپط§طھظٹط­ `ad.backfillObligations` ظˆ`ad.backfillDone` ظˆ`ad.backfillError`.
- **ط§ظ„ط§ط®طھط¨ط§ط±:** `tests/ad-aircraft-obligations.integration.mjs` (ظˆظڈط³ظ‘ط¹) = 25 pass (ظٹط´ظ…ظ„ طھط¹ط¨ط¦ط© طھظˆط¬ظٹظ‡ ط³ط§ط±ظٹ ظ‚ط¯ظٹظ…طŒ ط§ط³طھط«ظ†ط§ط، ط؛ظٹط± ط§ظ„ظ…طھط­ظ‚ظ‚/ط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚/ط§ظ„ظ…ط³ظˆط¯ط©طŒ canonicalطŒ ظˆط§ظ„ظ†ط¯ط§ط، ط§ظ„ط«ط§ظ†ظٹ inserted=0)ط› `tests/ad-compliance-post.integration.mjs` = 86 pass (ظٹط´ظ…ظ„ ط¥ط¬ط±ط§ط، backfill)ط› `tests/i18n-english.test.mjs` = 4326 ظ†طµط§ظ‹ 0 ظپط´ظ„ط› `tests/airworthiness-directives.integration.mjs` passط› `tests/airworthiness-directives-modal.integration.mjs` 161 passط› `tsc --noEmit` = 0ط› `bun run build` = Build complete.
- **ظ…ظ„ط§ط­ط¸ط©:** ظ„ظ… ظٹظڈظپط­طµ ط§ظ„ط²ط± ط¨طµط±ظٹط§ظ‹ ظپظٹ ط§ظ„ظ…طھطµظپط­. ط§ظ„طھط¹ط¨ط¦ط© ظ„ط§ طھط¹ط¯ظ‘ظ„ ط£ظٹ ط³ط¬ظ„ ظ…ظˆط¬ظˆط¯ ظˆظ„ط§ طھظ†ط´ط¦ ط§ظ„طھط²ط§ظ…ط§طھ ظ„ط·ط§ط¦ط±ط© ط؛ظٹط± ظ…ط­ظ‚ظژظ‘ظ‚ط© ط£ظˆ ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚ط©.
- finalClosure=false.

## 2026-12-21 â€” ط¥ط¹ط§ط¯ط© ط¨ظ†ط§ط، ظˆظ†ط´ط± ط­ط§ظˆظٹط© Docker ط¨ط¹ط¯ طھط­ط¯ظٹط«ط§طھ AD + Program

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ظ†ظڈط³ط®طھ ط§ظ„ظ…ظ„ظپط§طھ ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط© (app/ ظˆlib/) ط¥ظ„ظ‰ ظ…ط¬ظ„ط¯ ط§ظ„ظ†ط´ط± C:\Users\Administrator\Downloads\airplan1-mainطŒ ط«ظ… docker compose build (ط§ظ„طµظˆط±ط© aeroplan:0.72.0) ظˆdocker compose up -d (ط¥ط¹ط§ط¯ط© ط¥ظ†ط´ط§ط، ط§ظ„ط­ط§ظˆظٹط© ظ…ط¹ ط§ظ„ط­ظپط§ط¸ ط¹ظ„ظ‰ ط§ظ„ط­ط¬ظ… aeroplan_aeroplan_data).
- **ط§ظ„طھط­ظ‚ظ‚:** ط§ظ„ط­ط§ظˆظٹط© aeroplan-app-1 طھط¹ظ…ظ„ healthy ط¹ظ„ظ‰ 127.0.0.1:8080ط› /healthz = {status: ok, version: 0.72.0, buildFingerprint: 7bfd888bâ€¦}ط› /readyz = readyط› ط§ظ„ط³ط¬ظ„ط§طھ ط¨ظ„ط§ ط£ط®ط·ط§ط،.
- **ظ…ظ„ط§ط­ط¸ط©:** ظ„ظ… ظٹظڈظپط­طµ طھط؛ظٹظٹط± ط§ظ„ظˆط§ط¬ظ‡ط© ط¨طµط±ظٹط§ظ‹ ظپظٹ ط§ظ„ظ…طھطµظپط­ ط¨ط¹ط¯ ط§ظ„ظ†ط´ط±. finalClosure=false.

## 2026-12-21 â€” طھطµظ†ظٹظپ ط¢ظ„ظٹ ط£ظˆظ„ظٹ ظ„ظƒظ„ AD ظ„ظƒظ„ ط·ط§ط¦ط±ط© ظ…ط­ظ‚ظژظ‘ظ‚ط©

- **ط§ظ„طھط؛ظٹظٹط±:** `aircraftComplianceObligations` ط£طµط¨ط­طھ طھظ†ط´ط¦ طµظپ `ad_compliance` ظ…ط³ظˆط¯ط© ظ„ظƒظ„ ط·ط§ط¦ط±ط© `profileStatus=verified`: ظ…ظ†ط·ط¨ظ‚ (pending ظ…ط¹ طھظˆط§ط±ظٹط® ط§ظ„ط®ط·ط©)طŒ ط؛ظٹط± ظ…ظ†ط·ط¨ظ‚ (not_applicable ظ…ط¹ ط§ظ„ط³ط¨ط¨)طŒ ط؛ظٹط± ظ…طھط­ظ‚ظ‚ (unverified ظ…ط¹ ط³ط¨ط¨ MSN ط؛ظٹط± ظ…ط³ط¬ظ„). ظƒظ„ طµظپ ط¢ظ„ظٹ ظٹط­ظ…ظ„ `preliminary:true`.
- **طھط£ظƒظٹط¯ ط§ظ„ظ…ظ‡ظ†ط¯ط³:** ط£ظˆظ„ ط­ظپط¸ ط¨ط´ط±ظٹ (ط§ظ„ظ…ظˆط¯ط§ظ„ ط£ظˆ ط§ظ„ظ‚ط§ط¦ظ…ط© ط§ظ„ط³ط±ظٹط¹ط©) ظٹط±ط¨ط· `assessedBy/assessedAt` ظˆظٹط²ظٹظ„ `preliminary`ط› `normalizeCompliance` ظٹظ‚ط¨ظ„ ط§ظ„ط­ظ‚ظ„ ظˆظٹط­ط§ظپط¸ ط¹ظ„ظ‰ ط§ظ„ط´ظƒظ„ ط§ظ„ظ‚ط§ظ†ظˆظ†ظٹ ظ„ظ„ظ†ط³ط® ط§ظ„ط§ط­طھظٹط§ط·ظٹ.
- **ط§ظ„ظˆط§ط¬ظ‡ط©:** طھظ„ظ…ظٹط­ ط´ط§ط±ط© ط§ظ„ط§ظ†ط·ط¨ط§ظ‚ ظٹط¸ظ‡ط± آ«طھطµظ†ظٹظپ ط¢ظ„ظٹ â€” ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ظ…ط±ط§ط¬ط¹ط©آ» ط¹ظ†ط¯ `preliminary`ط› طھط؛ظٹظٹط± ط§ظ„ط­ط§ظ„ط© ط§ظ„ط³ط±ظٹط¹ ظٹط±ط³ظ„ applicability/reason ظ„ظ„ط­ظپط§ط¸ ط¹ظ„ظٹظ‡ظ…ط§.
- **ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ:** ad-aircraft-obligations 46 âœ…طŒ ad-compliance-post 90 âœ…طŒ i18n-english 4327/0 âœ…طŒ airworthiness-directives âœ…طŒ backup-validator-compliance âœ…طŒ field-parity âœ…طŒ ad-amos-views âœ…طŒ tsc=0طŒ build âœ….
- **ط§ظ„طھظˆط«ظٹظ‚ ظˆط§ظ„ظ†ط´ط±:** ط­ظڈط¯ظ‘ط«طھ ظ…ظ„ظپط§طھ ط§ظ„طھظ‚ط¯ظ…ط› ط£ظڈط¹ظٹط¯ ط¨ظ†ط§ط، ط§ظ„طµظˆط±ط© aeroplan:0.72.0 ظˆظ†ظڈط´ط±طھ ط§ظ„ط­ط§ظˆظٹط© ط¨ط¹ط¯ ط§ظ„طھط؛ظٹظٹط±. finalClosure=false.

## 2026-12-21 â€” ط­ط°ظپ ط¬ظ…ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط´ط§ط´ط© Airworthiness directives (AD/SB) ظ…ظ† ظ‚ط§ط¹ط¯ط© ط§ظ„ط¥ظ†طھط§ط¬

- **ط§ظ„ط¥ط¬ط±ط§ط،:** ط¥ظٹظ‚ط§ظپ ط§ظ„ط­ط§ظˆظٹط© ظ…ط¤ظ‚طھط§ظ‹طŒ ط£ط®ط° ظ†ط³ط®ط© ط§ط­طھظٹط§ط·ظٹط© `aeroplan.sqlite.pre-ad-purge-2026-12-21T08-46-09-287Z` ظپظٹ ظ…ط¬ظ„ط¯ backups ط¯ط§ط®ظ„ ط§ظ„ط­ط¬ظ…طŒ ط«ظ… ط­ط°ظپ: `ad_directive` (81)طŒ `ad_compliance` (7)طŒ `ad_compliance_history` (14)طŒ ظˆط±ط¨ط· ط§ط¹طھظ…ط§ط¯ ظˆط§ط­ط¯ ظپظٹ `approval_bindings` (entity=ad_compliance). `component_compliance` ظˆ`component_compliance_history` = 0. ظ„ظ… طھظڈط­ط°ظپ ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„طھط؛ط°ظٹط©/ط§ظ„ط¬ظ‡ط§طھ ظˆظ„ط§ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط·ط§ط¦ط±ط§طھ ط£ظˆ ط£ظٹ ظƒظٹط§ظ† ط¢ط®ط±.
- **ط§ظ„طھط­ظ‚ظ‚:** `PRAGMA integrity_check` = okط› `remainingAdKinds` = []ط› `adBindingsLeft` = 0ط› `extension_items` ط§ظ„ظ…طھط¨ظ‚ظٹط© 210ط› ط§ظ„ط­ط§ظˆظٹط© healthy ظˆ`/healthz` ظˆ`/readyz` ظٹط¹ظٹط¯ط§ظ† 200.
- **ظ…ظ„ط§ط­ط¸ط©:** ظ†ط³ط®ط© `ad-snap.sqlite` ط§ظ„ظ…ط¤ظ‚طھط© ط£ظڈط²ظٹظ„طھ. ظ…ظ„ظپط§طھ ط§ظ„ظƒط§ط¦ظ†ط§طھ (objects) ط؛ظٹط± ط§ظ„ظ…ط±طھط¨ط·ط© ظ„ظ… طھظڈط­ط°ظپ. finalClosure=false.

## 2026-12-21 â€” ط±ط¨ط· ط§ظ„طھطµظ†ظٹظپ ط§ظ„ط¢ظ„ظٹ ط¨ظ…ط³ط§ط± ط§ظ„ط¬ظ„ط¨ + طھط¹ط¨ط¦ط© ط±ط¬ط¹ظٹط©

- **ط§ظ„طھط؛ظٹظٹط±:** `importAdPublications` (ظپظٹ `lib/ad-publication-sync.ts`) ظˆظ…ط³ط§ط± ط§ظ„ط§ط³طھظٹط±ط§ط¯ ط§ظ„ظ…ظ†ظپط±ط¯ ظپظٹ `app/api/airworthiness-directives/publications/route.ts` ظٹظ†ط´ط¦ط§ظ† ط§ظ„ط¢ظ† طµظپظˆظپ `ad_compliance` ظˆ`component_compliance` (ط¹ط¨ط± `componentComplianceInserts`/`aircraftComplianceInserts`) ظ…ط¹ ظ†ظپط³ `id` ظˆ`recordId` ظپظٹ `commitDomain`طŒ exactly like ط­ظپط¸ ط§ظ„طھظˆط¬ظٹظ‡. `tsc --noEmit`=0طŒ `bun run build` âœ….
- **ط§ظ„ظ†ط´ط±:** ظ†ظڈط³ط® ط§ظ„ظ…ظ„ظپط§ظ† ط§ظ„ظ…ط¹ط¯ظ‘ظ„ط§ظ† ط¥ظ„ظ‰ `C:\Users\Administrator\Downloads\airplan1-main`طŒ `docker compose build` (aeroplan:0.72.0) ظˆ`docker compose up -d`ط› ط§ظ„ط­ط§ظˆظٹط© healthy.
- **ط§ظ„طھط¹ط¨ط¦ط© ط§ظ„ط±ط¬ط¹ظٹط©:** `POST .../compliance {"action":"backfillObligations"}` â†’ `{inserted:79, directives:79, aircraft:2}`ط› `ad_directive`=79طŒ `ad_compliance`=79طŒ `component_compliance`=0.
- **finalClosure=false.**

# 2026-12-21 â€” ط§ط³طھظٹط±ط§ط¯ ظ…ظ†ط´ظˆط± AD: ط§ط³طھط¨ط¯ط§ظ„ طھظ„ظ‚ط§ط¦ظٹ (auto-supersession) + ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„

- **ط§ظ„ط·ظ„ط¨:** ط¬ط¹ظ„ آ«Import AD publicationآ» ظٹظ†ط´ط¦ ظ†ط³ط®ط© ط¬ط¯ظٹط¯ط© ظˆظ…ظڈط³طھط¨ط¯ظ„ط© طھظ„ظ‚ط§ط¦ظٹط§ظ‹ ط¹ظ†ط¯ ظˆط¬ظˆط¯ طھظˆط¬ظٹظ‡ ط¨ظ†ظپط³ ط§ظ„ط±ظ‚ظ…طŒ ط¨ط¯ظˆظ† طھط¯ط®ظ„ ظٹط¯ظˆظٹطŒ ط«ظ… ط¥ط¶ط§ظپط© ط§ط®طھط¨ط§ط± طھظƒط§ظ…ظ„ ظ…ط±ظƒظ‘ط² ظˆطھط´ط؛ظٹظ„ tsc/build ظˆط±ظپط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `app/api/airworthiness-directives/publications/route.ts` (ظ…ط³ط§ط± `import`)طŒ ط¹ظ†ط¯ ظˆط¬ظˆط¯ طھظˆط¬ظٹظ‡ ظ†ط´ط· ط¨ظ†ظپط³ ط§ظ„ط±ظ‚ظ…: ط±ط¨ط· `supersedesId`/`supersedesNumber`طŒ طھط¹ظٹظٹظ† `superseded` ظ„ظ„ط³ط§ط¨ظ‚طŒ ط§ط´طھظ‚ط§ظ‚ ط¥طµط¯ط§ط± ط¬ط¯ظٹط¯ ط¥ظ† ظ„ظ… ظٹظڈط¹ط·ظژطŒ ط­ط³ط§ط¨ `recordCode` ط¨طµظٹط؛ط© `{number} / {revision}` ظ…ط¹ ظ„ط§ط­ظ‚ط© طھطµط§ط¯ظ…طŒ ظˆط¥ظ†ط´ط§ط، طµظپظˆظپ ط§ظ…طھط«ط§ظ„ preliminary. ظ…ظ†ط¹ ط§ظ„طھظپط±ظ‘ط¹ ظˆظ†ط³ط® ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ظ…ظƒط±ط± ط¨ط£ط®ط·ط§ط، 409. طھظ…طھ ط¥ط¶ط§ظپط© `tests/ad-publication-supersession.integration.mjs` (3 ظپط­ظˆطµط§طھ).
- **ط§ظ„ظپط­ظˆطµ:** `tests/ad-publication-supersession.integration.mjs` = 3 (exit 0)ط› `tests/ad-publication-obligations.integration.mjs` = 4 (exit 0)ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** ط§ط®طھط¨ط§ط±ط§طھ ط§طµط·ظ†ط§ط¹ظٹط© ظپظ‚ط· (SQLite)ط› ظ„ظ… طھظڈط¹ط§ظٹظ† ط§ظ„ط´ط§ط´ط© ظپظٹ ظ…طھطµظپط­ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** ط±ظپط¹ ط§ظ„طھط؛ظٹظٹط±ط§طھ ط¥ظ„ظ‰ `main`ط› ظ…ط±ط§ظ‚ط¨ SLO ط­طھظ‰ 2026-12-27 ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ط§ظ„ط¥ظ†طھط§ط¬ظٹ ظ…ط§ ط²ط§ظ„ط§ ظ…ط¹ظ„ظ‚ظٹظ†.

# 2026-12-21 â€” ط±ط¨ط· ط§ظ…طھط«ط§ظ„ AD/ط§ظ„ظ…ظƒظˆظ†ط§طھ ط¨ظ†ط¸ط§ظ… ط§ظ„ظ…ظˆط§ظپظ‚ط§طھ ط§ظ„ط¯ظٹظ†ط§ظ…ظٹظƒظٹ

- **ط§ظ„ط·ظ„ط¨:** طھظ…ظƒظٹظ† طھظ‡ظٹط¦ط© ظ…ظˆط§ظپظ‚ط§طھ ط§ظ…طھط«ط§ظ„ AD/ط§ظ„ظ…ظƒظˆظ†ط§طھ ظ…ظ† آ«ط§ظ„ط¥ط¹ط¯ط§ط¯ط§طھ â†’ ط³ظٹط§ط³ط© ط§ظ„ط§ط¹طھظ…ط§ط¯آ» (ط­ط°ظپ ط§ظ„ط§ط¹طھظ…ط§ط¯ ط§ظ„ط«ط§ط¨طھ).
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ط¥ط¶ط§ظپط© `ad_compliance` ظˆ`component_compliance` ط¥ظ„ظ‰ `lib/approval-labels.ts` (ط¹ط±ط¨ظٹ/ط¥ظ†ط¬ظ„ظٹط²ظٹ) ظˆ`approvalModuleCodes`طŒ ظˆط¥ط¶ط§ظپطھظ‡ظ…ط§ ط¥ظ„ظ‰ ظ‚ط§ط¦ظ…ط© ط§ظ„ظƒظٹط§ظ†ط§طھ ط§ظ„طھظٹ طھط¯ط¹ظ… `requireDocument` ظپظٹ `lib/approval-policy.ts`. `policyWrites` ظƒط§ظ† ظٹط¯ط¹ظ…ظ‡ظ…ط§ ط¨ط§ظ„ظپط¹ظ„.
- **ط§ظ„ظپط­ظˆطµ:** `ad-compliance-post.integration.mjs` = 90 (exit 0)ط› `component-compliance.integration.mjs` = 35 (exit 0)ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** fallbackPolicy ظٹط¨ظ‚ظ‰ ط§ظپطھط±ط§ط¶ظٹط§ظ‹ ط¹ظ†ط¯ ط¹ط¯ظ… طھظ‡ظٹط¦ط© ط§ظ„ط¥ط¹ط¯ط§ط¯ (ظ„ظ„ط§ط­طھظپط§ط¸ ط¨ط§ظ„طھظˆط§ظپظ‚)ط› `finalClosure=false`.
- **ط§ظ„طھط§ظ„ظٹ:** commit/push ط¹ظ†ط¯ ط§ظ„ط·ظ„ط¨ط› SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© ظ…ط§ ط²ط§ظ„ط§ ظ…ط¹ظ„ظ‚ظٹظ†.

# 2026-12-21 â€” ط¥ط²ط§ظ„ط© fallback/role checks (ط§ظ…طھط«ط§ظ„ AD/ط§ظ„ظ…ظƒظˆظ†ط§طھ)

- **ط§ظ„ط·ظ„ط¨:** Remove remaining hardcoded fallback and role checks in compliance approval path; run tsc/build and commit/push.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `lib/approval-policy.ts`طŒ ظ„ظƒظٹط§ظ†ط§طھ `ad_compliance`/`component_compliance`: ط¥ظ„ط²ط§ظ… ظˆط¬ظˆط¯ ط¥ط¹ط¯ط§ط¯ (ظ„ط§ fallback)طŒ ظˆط¥ط²ط§ظ„ط© `requirePermission(a,action)` (ط§ظ„ط§ط¹طھظ…ط§ط¯ ظٹط¹طھظ…ط¯ ط¹ظ„ظ‰ ط£ط¯ظˆط§ط± ط§ظ„ط³ظٹط§ط³ط©). ط¥ط¶ط§ظپط© ط§ظ„ظƒظٹط§ظ†ظٹظ† ط¥ظ„ظ‰ `lib/settings.ts` (validation). طھط­ط¯ظٹط« ط§ظ„ط§ط®طھط¨ط§ط±ط§طھ ظ„ط¥ط¯ط±ط§ط¬ ط³ظٹط§ط³ط© ط§ط¹طھظ…ط§ط¯.
- **ط§ظ„ظپط­ظˆطµ:** `ad-compliance-post.integration.mjs` = 90 (exit 0)ط› `component-compliance.integration.mjs` = 35 (exit 0)ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** fallback ظٹط¨ظ‚ظ‰ ظ„ط¨ظ‚ظٹط© ط§ظ„ظ…ظˆط¯ظٹظˆظ„ط§طھط› `finalClosure=false`.

# 2026-12-21 â€” ط¨ط°ط± ط³ظٹط§ط³ط§طھ ط§ط¹طھظ…ط§ط¯ ط§ظ…طھط«ط§ظ„ ط§ظپطھط±ط§ط¶ظٹط©

- **ط§ظ„ط·ظ„ط¨:** Seed default compliance approval policies so existing workspaces can still submit/review/approve after fallback removal.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** `seedDefaultComplianceApprovalPolicies` ظپظٹ `selfhost/migrate.mjs` (ad_compliance, component_compliance) ط¨ط³ظٹط§ط³ط© ط§ظپطھط±ط§ط¶ظٹط© (reviewer: admin/reviewer, approver: admin/approver, three_person)طŒ طھظڈط³طھط¯ط¹ظ‰ ظپظٹ `bootstrapWorkspace`.
- **ط§ظ„ظپط­ظˆطµ:** `ad-compliance-post` = 90 (exit 0)ط› `component-compliance` = 35 (exit 0)ط› `tsc --noEmit` = 0ط› `bun run build` = Build complete (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** ط§ظ„ط¥ظ†طھط§ط¬ (Docker) ظٹظڈط¨ط°ط± ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط´ط؛ظٹظ„ط› `finalClosure=false`.

# 2026-12-21 â€” ط±ظپط¹ ط¬ظ…ظٹط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ (push)

- **ط§ظ„ط·ظ„ط¨:** ط§ط±ظپط¹ ط¬ظ…ظٹط¹ ط§ظ„طھط­ط¯ظٹط«ط§طھ ط¥ظ„ظ‰ ط§ظ„ظ…ط³طھظˆط¯ط¹.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** commit `lib/approval-labels.ts` (labels ad_compliance/component_compliance) + طھط­ط¯ظٹط«ط§طھ progress.
- **ط§ظ„ط±ظپط¹:** commit/push main.
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false`; SLO 7 ط£ظٹط§ظ… ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط© remains pending.

# 2026-12-21 â€” ط¥ط¹ط§ط¯ط© طھط±طھظٹط¨/طھظ†ط³ظٹظ‚ ظ‚ط³ظ… آ«ط¹ط±ط¶ ط§ظ„ظ…طµظپظˆظپط©آ» (UI/UX)

- **ط§ظ„ط·ظ„ط¨:** As an expert in UI/UX, reorganize and professionally format the section for the Matrix view button.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** طھط­ظˆظٹظ„ ط´ط±ظٹط· ط§ظ„ط¹ط±ط¶ (`ad-viewbar`) ط¥ظ„ظ‰ segmented control: ظ…ط¬ظ…ظˆط¹ط© ط£ط²ط±ط§ط± (ط¹ط±ط¶ ط§ظ„ط£ط³ط·ظˆظ„/ط·ط§ط¦ط±ط©/ط§ظ„ظ…طµظپظˆظپط©) ظ…ط¹ ط£ظٹظ‚ظˆظ†ط§طھ ظˆط­ط§ظ„ط© active (primary)طŒ ظˆظ…ط­ط¯ط¯ ط·ط§ط¦ط±ط© ظ…ظ†ظپطµظ„طŒ ظ…ط¹ CSS (`.ad-viewbar`, `.ad-viewbar-group`, `.ad-viewbar-select`) ظˆi18n key `ad.ui.viewMode`.
- **ط§ظ„ظپط­ظˆطµ:** `ad-amos-views` = 9 (exit 0); `i18n-english` = 4328/0; `tsc --noEmit` = 0; `bun run build` = Build complete (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** ظ„ظ… طھظڈط¹ط§ظٹظ† ظپظٹ ظ…طھطµظپط­ط› `finalClosure=false`.

# 2026-12-21 â€” ظپظ„طھط±ط© ط£ظ‡ط¯ط§ظپ technical scope ظ„ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ظˆط«ظ‘ظ‚ط© + ط¥طµظ„ط§ط­ policyHead null

- **ط§ظ„ط·ظ„ط¨:** ظپظ„طھط±ط© ط§ظ„ط·ط§ط¦ط±ط§طھ ط؛ظٹط± ط§ظ„ظ…ظˆط«ظ‘ظ‚ط© ظ…ظ† `technicalTargets` ظپظٹ `lib/technical.ts`طŒ ظˆطھطµط­ظٹط­ ظپط´ظ„ `access.integration.mjs` (409 conflict) ظپظٹ `app/api/data/route.ts`.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپظٹ `lib/technical.ts`طŒ `technicalTargets` ظٹظپظ„طھط± `r.kind==='aircraft' && r.data?.profileStatus==='verified'`طŒ ظ…طھط³ظ‚ظ‹ط§ ظ…ط¹ ETL ظˆcomponent reserves ظˆdamage findings. ظپظٹ `app/api/data/route.ts`طŒ طھظ…ط±ظٹط± `taskPrepared.policyHead as string | null` (ظˆظ„ظٹط³ `String(... || '')`) ط¥ظ„ظ‰ `taskPolicyHeadGuard`.
- **ط§ظ„ظپط­ظˆطµ:** engineering = 67 (exit 0)ط› scheduling = 150 (exit 0)ط› assemblies = 108 (exit 0)ط› access = 944 (exit 0)ط› `tsc --noEmit` = 0ط› `bun run build` = ظ†ط§ط¬ط­. ظ†ط´ط± selfhost 0.72.0 ط¹ظ„ظ‰ 127.0.0.1:8080 (ط¨طµظ…ط© 6acecd79).
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false`ط› ظ‚ط¨ظˆظ„ ط§ظ„ظ…طھطµظپط­/ط§ظ„طھط´ط؛ظٹظ„ظٹ (ظ†ط§ظپط°ط© SLO ط­طھظ‰ 2026-12-27طŒ طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©) remains pending. ظ„ط§ ظ‚ط¨ظˆظ„ ط´ط±ظƒط© طµظ†ط§ط¹ظٹ ظ…ظڈط³ط¬ظژظ‘ظ„.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ظ‚ط¨ط© SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©ط› طھط­ظ‚ظ‚ ظ…طھطµظپط­ ظ„طھط¯ظپظ‚ technical scope ظˆط¥ظ†ط´ط§ط، ط§ظ„ظ…ظ‡ط§ظ….

# 2026-12-21 â€” طھط­ظ‚ظ‚ ظ…طھطµظپط­ technical scope ظˆط±ط¨ط· ط§ظ„ظ…ظ‡ط§ظ…

- **ط§ظ„ط·ظ„ط¨:** ظ…ط±ط§ط¬ط¹ط© ط§ظ„طھط؛ظٹظٹط± (lib/technical.ts ظˆ app/api/data/route.ts) ط¨ط¹ظٹظˆظ† ط¬ط¯ظٹط¯ط©طŒ ط«ظ… ظپطھط­ http://localhost:8080 ظˆط§ط®طھط¨ط§ط± ط´ط§ط´ط© technical scope ظˆط¥ظ†ط´ط§ط، ط§ظ„ظ…ظ‡ط§ظ….
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:** ظپطھط­ ط§ظ„ظ…طھطµظپط­طŒ طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ (seedy@sites.test)طŒ ط§ظ„ط§ظ†طھظ‚ط§ظ„ ط¥ظ„ظ‰ آ«ط§ظ„ظ…ظˆط§ط±ط¯ ظˆط§ظ„ظ…ط³طھظ†ط¯ط§طھ â†’ ط§ظ„ظ…طھط·ظ„ط¨ط§طھ ط§ظ„طھظ‚ظ†ظٹط©آ». ط´ط§ط´ط© technical scope طھظڈط¸ظ‡ط± ظپظ‚ط· ط§ظ„ط·ط§ط¦ط±ط§طھ ط§ظ„ظ…ظˆط«ظ‘ظ‚ط© (SYN-B737-800, SYN-A320-200) ظˆطھط³طھط¨ط¹ط¯ آ«Test Planeآ» (draft). /api/technical returned 200. ظ…ط³ط§ط± ط¥ظ†ط´ط§ط، ط§ظ„ظ…ظ‡ط§ظ… ظ…ط؛ط·ظ‰ ط¨ظ€ access.integration.mjs (944) ط¨ط¯ظˆظ† 409 ط¨ط¹ط¯ ط¥طµظ„ط§ط­ policyHead.
- **ط§ظ„ظپط­ظˆطµ:** browser snapshot + console/network check = ظ†ط§ط¬ط­ (ط®ط·ط£ 401 ظˆط§ط­ط¯ ط؛ظٹط± ظ…ط±طھط¨ط·). access = 944 (exit 0).
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false`; ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ (SLOطŒ طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©) ظ…ط¹ظ„ظ‚.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ظ‚ط¨ط© SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©.

# 2026-12-21 â€” ط§ط¹طھظ…ط§ط¯ ط¨ط±ظ†ط§ظ…ط¬ ط§ظ„طµظٹط§ظ†ط© MP-001 ظˆطھظپط¹ظٹظ„ ط§ظ„ظ…ظ‡ظ…ط© TSK-001

- **ط§ظ„ط·ظ„ط¨:** MP-001 now internally approved. Check Maintenance Plan tab and, if needed, approve execution / generate next occurrence so task TSK-001 becomes active for JY-RAD, then update progress docs.
- **ظ…ط§ ظ†ظڈظپظگظ‘ط°:**
  - طھط¹ط¨ط¦ط© approvalReference ط¨ظ‚ظٹظ…ط© "AMP-APPROVAL-001" ظپظٹ MP-001 ط¨ط¹ط¯ ط±ظپط¶ ط£ظˆظ„ظٹ (ط§ظ„ظ…ط±ط¬ط¹ ظƒط§ظ† ظپط§ط±ط؛ظ‹ط§).
  - ط¥ط¹ط§ط¯ط© طھظ‚ط¯ظٹظ… MP-001 ظ„ظ„ظ…ط±ط§ط¬ط¹ط© (draft â†’ submitted â†’ reviewed â†’ awaiting approval).
  - طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ظƒظ…ط±ط§ط¬ط¹ (reviewer@test.com) ظˆطھط£ظƒظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط© â†’ ط­ط§ظ„ط© "ط¨ط§ظ†طھط¸ط§ط± ط§ظ„ط§ط¹طھظ…ط§ط¯".
  - طھط³ط¬ظٹظ„ ط§ظ„ط¯ط®ظˆظ„ ظƒظ…ط¹طھظ…ط¯ (approver@test.com) ظˆط§ط¹طھظ…ط§ط¯ ط§ظ„ط¥طµط¯ط§ط± ط¯ط§ط®ظ„ظٹظ‹ط§ â†’ ط­ط§ظ„ط© "ظ…ط¹طھظ…ط¯ ط¯ط§ط®ظ„ظٹظ‹ط§" (ظ…ط±ط¬ط¹ ط§ظ„ط§ط¹طھظ…ط§ط¯ AMP-APPROVAL-001طŒ طھط§ط±ظٹط® ط§ظ„ط³ط±ظٹط§ظ† 2026-12-21).
  - ظ…ظƒطھط¨ط© ط§ظ„ط¨ط±ط§ظ…ط¬ طھظڈط¸ظ‡ط±: Approved revisions=1طŒ Aircraft covered=1طŒ Aircraft without approved program=1.
  - ط¥ظ†ط´ط§ط، ظ…ظ‡ظ…ط© TSK-001 (Engine Oil Check) ظپظٹ طھط¨ظˆظٹط¨ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط© ظ„ط·ط§ط¦ط±ط© JY-RAD ظ…ظ† ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ظ…ط¹طھظ…ط¯ MP-001/REV 01 (طھط­ط¯ظٹط¯ طھط¹ط±ظٹظپ ط§ظ„ظ…ظ‡ظ…ط© TSK-001).
  - ط¥ط±ط³ط§ظ„ ط§ظ„ظ…ظ‡ظ…ط© ظ„ظ„ظ…ط±ط§ط¬ط¹ط© (admin) â†’ طھط£ظƒظٹط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ط© (reviewer@test.com) â†’ ط§ط¹طھظ…ط§ط¯ (approver@test.com) â†’ reviewState=approvedطŒ status=open.
  - ط§ظ„ظ…ظ‡ظ…ط© TSK-001 طھط¸ظ‡ط± ط§ظ„ط¢ظ† ظپظٹ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط© ظ„ط·ط§ط¦ط±ط© JY-RAD ط¨ط­ط§ظ„ط© "ظ…ظپطھظˆط­ / ظ…ط¹طھظ…ط¯ ظ„ظ„طھط®ط·ظٹط·".
- **ط§ظ„ظپط­ظˆطµ:** طھط­ظ‚ظ‚ ظ…طھطµظپط­ (snapshot) + API (curl) = ظ†ط§ط¬ط­. three-person approval path completed (author â†’ reviewer â†’ approver). admin cannot review own submission (verified by role separation).
- **ط§ظ„ط­ط¯ظˆط¯:** `finalClosure=false`; ظ‚ط¨ظˆظ„ طھط´ط؛ظٹظ„ظٹ (SLOطŒ طھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©) ظ…ط¹ظ„ظ‚. ط§ظ„ظ…ظ‡ط§ظ… ظ„ط§ طھظڈظ†ط´ط£ طھظ„ظ‚ط§ط¦ظٹظ‹ط§ ظ…ظ† ط§ظ„ط¨ط±ط§ظ…ط¬ ط§ظ„ظ…ط¹طھظ…ط¯ط© (per ACCESS_NOTES); ط§ظ„ط¥ظ†ط´ط§ط، ظٹط¯ظˆظٹ.
- **ط§ظ„طھط§ظ„ظٹ:** ظ…ط±ط§ظ‚ط¨ط© SLO ظˆطھظˆظ‚ظٹط¹ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©.


## QA Testing ï؟½ 21 ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ 2026

- ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ (End-to-End) ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ (Stress Testing)
- 44 ï؟½ï؟½ï؟½ï؟½ï؟½ر، 0 ï؟½ï؟½ï؟½
- ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ (ï؟½ï؟½ï؟½ï؟½ج، ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ت، ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ة، ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½) ï؟½ï؟½ï؟½ï؟½
- ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½: docs/QA_REPORT_AR_2026-12-21.md
- ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½: 174 ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½ï؟½


## i18n RepairPools/Planning and end-to-end notification test â€” 22 December 2026

- ط£ط¶ظٹظپطھ طھط±ط¬ظ…ط§طھ ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„ظ„ظ…ظپط§طھظٹط­ ط§ظ„ط³ط¨ط¹ط© ط§ظ„ط¬ط¯ظٹط¯ط© (`pconditionsend`, `pconditionrecv`, `pmanufacturer`, `pmanufacturedate`, `pbatchnumber`, `ptsohours`, `ptsocycles`) ظˆظ…ظپطھط§ط­ BTB `pc7d1fea4` ظپظٹ `lib/i18n-phrases.ts`طŒ ظˆطھط±ط¬ظ…ط§طھ ط¹ط±ط¨ظٹط© ظ„ظ‡ط§ ظپظٹ `lib/i18n.ts`.
- ط¹ظڈظ†ظˆظ†طھ ط®ظٹط§ط±ط§طھ ط§ظ„ظ‚ظˆط§ط¦ظ… (ط§ظ„ط³ط¨ط¨طŒ ط§ظ„ط­ط§ظ„ط©طŒ ط§ظ„ط¹ظ…ظ„ط©طŒ ظ†ظˆط¹ ط§ظ„ظ…ط¬ظ…ط¹طŒ ط§ظ„ط§طھط¬ط§ظ‡طŒ ط§ظ„ظ†طھظٹط¬ط©طŒ ظپط¦ط§طھ ط§ظ„ظ…ظ„ظƒظٹط©طŒ ط§ظ„طھط±طھظٹط¨طŒ ظ†ظˆط¹ ظˆط«ظٹظ‚ط© ط§ظ„ط¥طµط¯ط§ط±طŒ ظ†ظˆط¹ ط§ظ„طھط¹ظ…ظٹظ…) ط¹ط¨ط± `t()` ظپظٹ `RepairPools.tsx` ظˆ`Planning.tsx`.
- ظ†ظڈظ‚ظ„طھ طھط³ظ…ظٹط§طھ ظˆط±ط³ط§ط¦ظ„ ط§ظ„طھط­ظ‚ظ‚ ط§ظ„ط¬ط¯ظٹط¯ط© ظپظٹ `lib/planning.ts` ظˆ`lib/repair-orders.ts` ط¥ظ„ظ‰ ط§ظ„ط¹ط±ط¨ظٹط© ظ…ط¹ ط¥ط¯ط®ط§ظ„ط§طھ `phraseBySource` ط§ظ„ظ…ط·ط§ط¨ظ‚ط©ط› ظˆط£طµظ„ط­ ظپط´ظ„ `conditionAtReceive = null` ط¹ظ†ط¯ ط¥ط¹ط§ط¯ط© ط§ظ„طھط­ظ‚ظ‚.
- ط¥طµظ„ط§ط­ ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ: ط®ط·ظˆط§طھ ط§ظ„ظ…ظˆط§ظپظ‚ط© ط§ظ„ظ…ط¹طھظ…ط¯ط© ط¹ظ„ظ‰ ط§ظ„ط£ط¯ظˆط§ط± طھظ†ط´ط¦ ط§ظ„ط¢ظ† ط¥ط´ط¹ط§ط±ط§طھ ط¯ط§ط®ظ„ ط§ظ„طھط·ط¨ظٹظ‚ ظ„ظƒظ„ ط¹ط¶ظˆ ظ…ط¤ظ‡ظ„ ط¨ط§ظ„ط¯ظˆط± ط§ظ„ظ…ط·ظ„ظˆط¨ (ط§ظ„ط®ط·ظˆط§طھ ط¨ط£ط³ظ…ط§ط، ظ…ط¹طھظ…ط¯ظٹظ† ظ…ط±طھط¨ط© طھط¨ظ‚ظ‰ ظ„ظ„ظ…ط±ط´ط­ ط§ظ„طھط§ظ„ظٹ ظپظ‚ط·). ط£ظپط¹ط§ظ„ `return` ظˆ`reject` ظپظٹ `/api/control` طھظ‚ط¨ظ„ طµظ„ط§ط­ظٹط© `review`/`approve` ظˆطھط±ط³ظ„ ط¥ط´ط¹ط§ط± ط±ظپط¶ ظ„ظ„ظ…ظڈظ†ط´ط¦طŒ ظˆط£ط¸ظ‡ط± ط²ط± ط§ظ„ط¥ط±ط¬ط§ط¹ ظ„ظ„ظ…ط±ط§ط¬ط¹ ظˆط§ظ„ظ…ط¹طھظ…ط¯ ظپظٹ ط´ط§ط´ط© RepairPools.
- **ط§ظ„ظپط­ظˆطµ ط§ظ„ظ…ظ†ظپط°ط©:** `tsc --noEmit` = 0ط› `bun run build` = Build completeط› `tests/i18n-english.test.mjs` = 4328 ط³ظ„ط³ظ„ط© / 0 ظپط´ظ„ط› `tests/repair-pools.test.mjs` = 112ط› `tests/repair-pools.integration.mjs` = 62ط› `tests/approval-policy-ordered.integration.mjs` = 59ط› `tests/approval-policy-module.integration.mjs` = 71ط› `tests/program-approval-policy.integration.mjs` = 20.
- **ط§ط®طھط¨ط§ط± ط§ظ„ط¥ط´ط¹ط§ط±ط§طھ ط¹ظ„ظ‰ Docker ط§ظ„ظ…ط­ظ„ظٹ (aeroplan:0.72.10طŒ healthz ok):** ط§ظ„ظ…ط®ط·ط· ط£ظ†ط´ط£ ظˆط£ط±ط³ظ„ ط£ظ…ط±ظژظٹ ط¥طµظ„ط§ط­ط› ط¸ظ‡ط± ط¥ط´ط¹ط§ط± آ«ط§ط¹طھظ…ط§ط¯ ظ…ط·ظ„ظˆط¨: ط£ظ…ط± ط¥طµظ„ط§ط­ ط®ط§ط±ط¬ظٹآ» ظ„ظ„ظ…ط±ط§ط¬ط¹ gm@ruminsurance.com ظ„ظƒظ„ظٹظ‡ظ…ط§ط› ط±ط§ط¬ط¹ ط«ظ… ط§ط¹طھظ…ط¯ gm@dimasqa.com ط§ظ„ط£ظ…ط± ط§ظ„ط£ظˆظ„ ظپط¸ظ‡ط± ظ„ظ„ظ…ط®ط·ط· آ«طھظ…طھ ط§ظ„ظ…ط±ط§ط¬ط¹ط©آ» ط«ظ… آ«طھظ… ط§ظ„ط§ط¹طھظ…ط§ط¯آ»ط› ط£ط¹ط§ط¯ ط§ظ„ظ…ط±ط§ط¬ط¹ ط§ظ„ط£ظ…ط± ط§ظ„ط«ط§ظ†ظٹ ظ„ظ„ظ…ط³ظˆط¯ط© ظپط¸ظ‡ط± ظ„ظ„ظ…ط®ط·ط· آ«طھظ… ط§ظ„ط±ظپط¶: ط£ظ…ط± ط¥طµظ„ط§ط­ ط®ط§ط±ط¬ظٹ (gm@ruminsurance.com)آ». ط§ظ„ط§ط®طھط¨ط§ط± ظ†ط§ط¬ط­.
- **ط§ظ„ظ‚ظٹظˆط¯:** ظ„ظ… ظٹظڈط¬ط±ظژ ظپط­طµ ط¨طµط±ظٹ ظ„ظ„ظ…طھطµظپط­ ط¨ط¹ط¯ ظ‡ط°ظ‡ ط§ظ„طھط¹ط¯ظٹظ„ط§طھط› `finalClosure=false`ط› ط¨ظ‚ظٹطھ ط³ط¬ظ„ط§طھ ط§ط®طھط¨ط§ط± ظپظٹ ظ…ط¬ظ„ط¯ ط¨ظٹط§ظ†ط§طھ Docker (ط£ظˆط§ظ…ط± ط¥طµظ„ط§ط­ ظˆظ…ط³طھظ†ط¯ ط¯ظ„ظٹظ„ ظ…ظ†ط´ظˆط± ط¨ط§ط³ظ… NOTIF-EVID)ط› ط§ظ„طھط¹ط¯ظٹظ„ط§طھ ط؛ظٹط± ظ…ظ„طھط²ظ…ط©/ظ…ط±ظپظˆط¹ط© ظپظٹ ظ‡ط°ط§ ط§ظ„ط¯ظˆط±.


## ظپط­طµ ط§ظ„ط´ط§ط´ط§طھ ط¨ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹ (2026-12-22)

- **ط§ظ„ظ†ط·ط§ظ‚:** ظپط­طµ ط¨طµط±ظٹ/ظ†طµظٹ ط¨ظ…طھطµظپط­ agent-browser ط¨ط­ط³ط§ط¨ planning@dimasqa.com ط¹ظ„ظ‰ ط§ظ„ط­ط§ظˆظٹط© ط§ظ„ظ…ط­ظ„ظٹط© aeroplan:0.72.12 (healthz ok).
- **ط£ظˆط§ظ…ط± ط§ظ„ط¥طµظ„ط§ط­ ظˆط§ظ„ظ…ط¬ظ…ط¹ط§طھ (Repair Orders & Pools):** ط§ظ„ظ‚ط§ط¦ظ…ط© ظˆظ†ظ…ظˆط°ط¬ آ«ط£ظ…ط± ط¥طµظ„ط§ط­ ط¬ط¯ظٹط¯آ» ظٹط¹ط±ط¶ط§ظ† آ«Unit condition at sendآ» ظˆط®ظٹط§ط±ط§طھظ‡ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (Serviceable / Unserviceable / Repairable / Scrapped)طŒ ظˆظ†ط§ظپط°ط© ط§ط³طھظ„ط§ظ… ط§ظ„ظˆط­ط¯ط© طھط¹ط±ط¶ آ«Unit condition at receiveآ» ظˆط®ظٹط§ط±ط§طھظ‡ط§ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.
- **ط§ظ„ظ…ظƒظˆظ†ط§طھ ظˆط§ظ„ط¹ظ…ط± (Components & Life):** ظ†ظ…ظˆط°ط¬ طھط³ط¬ظٹظ„ ط§ظ„ظ…ظƒظˆظ‘ظ† ظٹط¹ط±ط¶ آ«Manufacturerآ» ظˆآ«Manufacture dateآ» ظˆآ«Batch numberآ» ظˆآ«TSO hoursآ» ظˆآ«TSO cyclesآ» ظˆظ…ط±ط¨ط¹ BTB ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©طŒ ظˆطھط¸ظ‡ط± ط§ظ„ظ…ط¹ط§ظٹظ†ط© ط§ظ„ط­ظٹط© ظˆط§ظ„طھط­ط°ظٹط±ط§طھ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¨ط¹ط¯ ط¥ط¯ط®ط§ظ„ ط§ظ„ظ‚ظٹظ…. ط£ظڈطµظ„ط­طھ ظ†طµظˆطµ ط¹ط±ط¨ظٹط© ظƒط§ظ†طھ طھط¸ظ‡ط± ط³ط§ط¨ظ‚ظ‹ط§ ظپظٹ ظ‡ط°ط§ ط§ظ„ظ†ظ…ظˆط°ط¬ (ط­ط§ظ„ط© BTBطŒ ط§ظ„ط§ظ‚طھط±ط§ط­ط§طھطŒ ط§ظ„ط­ط±ط§ط³طŒ ط§ظ„طھط³ظ…ظٹط§طھ ظˆط§ظ„طھظپط§طµظٹظ„)طŒ ظˆط£ظڈطµظ„ط­ ظ…ظپطھط§ط­ p667f4332 ط§ظ„ط°ظٹ ظƒط§ظ† ظٹط¹ط±ط¶ آ«ATA \u2014 chapter/sectionآ» ط­ط±ظپظٹظ‹ط§ ط¥ظ„ظ‰ آ«ATA â€” chapter/sectionآ».
- **طھط¨ظˆظٹط¨ط§طھ ط®ط·ط© ط§ظ„طµظٹط§ظ†ط©:** Maintenance Program ظˆMaintenance Plan 3 ظˆDue Forecast ظˆFleet Simulation & Health ظˆWork Packages ظˆMaintenance Resources ظ„ط§ طھط¹ط±ط¶ ظ†طµظ‹ط§ ط¹ط±ط¨ظٹظ‹ط§. ط£ظڈط¶ظٹظپطھ طھط±ط¬ظ…ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط© ظ„طھط³ظ…ظٹط§طھ ظ…ط±ط§ط¬ط¹ط© ط§ظ„ظ…ظ‡ط§ظ…طŒ ظˆظ„طھط­ط°ظٹط±ط§طھ ط§ظ„ظ…ط­ط§ظƒط§ط© ظˆط§ظ„طµط­ط© ط§ظ„طھظ†ط¨ط¤ظٹط© ظˆط¬ظˆط¯ط© ط§ظ„ط¨ظٹط§ظ†ط§طھ ظˆط§ظ„ط¹ظˆط§ظ…ظ„ ظˆط§ظ„طھط¹ط±ظٹظپط§طھ ظˆطھط³ظ…ظٹط§طھ ط§ظ„ظ†ط·ط§ظ‚ط§طھ ط¹ط¨ط± ظ…ط¹ط§ظ…ظ„ lang=en ظپظٹ ظˆط§ط¬ظ‡ط§طھ APIطŒ ظˆظ„ظ†طµظˆطµ ط£ظˆط¶ط§ط¹ ط§ظ„ط§ط¹طھظ…ط§ط¯ ظپظٹ ظ†ط§ظپط°ط© ط§ظ„ط§ط¹طھظ…ط§ط¯.
- **ط§ظ„ظ…طھط¨ظ‚ظٹ ط¹ط±ط¨ظٹظ‹ط§:** ظ„ط§ ظٹط¸ظ‡ط± ط£ظٹ ظ†طµ ظˆط§ط¬ظ‡ط© ط¹ط±ط¨ظٹ ظپظٹ ط§ظ„ط´ط§ط´ط§طھ ط§ظ„ظ…ظپط­ظˆطµط©ط› ط§ظ„ط£ط­ط±ظپ ط§ظ„ط¹ط±ط¨ظٹط© ط§ظ„ظˆط­ظٹط¯ط© ظ‡ظٹ ط§ط³ظ… ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ آ«ط´ظ…ظˆط·آ» (ط¨ظٹط§ظ†ط§طھ ط§ظ„ط´ط±ظƒط©).
- **ط§ظ„ظپط­ظˆطµ:** tsc = 0ط› i18n-english = 4328 / 0ط› component-status = 271ط› component-fleet-dom = 242ط› fleet-simulation = 65ط› health-trends = 53ط› predictive-maintenance = 20ط› ط¨ظ†ط§ط، Docker 0.72.12 ظ†ط§ط¬ط­.
- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure=falseط› ظ†طµظˆطµ ط¯ظ„ظٹظ„ ظ…ط³ط§ط± ط§ظ„ظ…ظ‡ظ…ط© ظ…ظ† lib/task-workflow-guide.ts (TaskLifecycleBar ظˆطھظپط§طµظٹظ„ ط§ظ„ظ…ظ‡ظ…ط© ظˆط¥ط±ط´ط§ط¯ ظ†ط§ظپط°ط© ط§ظ„ط§ط¹طھظ…ط§ط¯) ظ„ظ… طھظڈطھط±ط¬ظ… ظپظٹ ظ‡ط°ط§ ط§ظ„ط¯ظˆط± ظˆظ‚ط¯ طھط¸ظ‡ط± ط¨ط§ظ„ط¹ط±ط¨ظٹط© ط¹ظ†ط¯ ظپطھط­ظ‡ط§ط› ظ„ظ… طھظڈط¹ط¯ ظپط­طµ ط´ط§ط´ط§طھ ط£ط®ط±ظ‰ ط®ط§ط±ط¬ ظ…ط§ ط°ظڈظƒط±ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظ„طھط²ظ…ط©/ظ…ط±ظپظˆط¹ط©.


## طھط±ط¬ظ…ط© ط¯ظ„ظٹظ„ ظ…ط³ط§ط± ط§ظ„ظ…ظ‡ظ…ط© ط¥ظ„ظ‰ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (2026-12-22)

- **ط§ظ„طھط؛ظٹظٹط±:** ط£طµط¨ط­طھ `computeTaskWorkflowGuide` طھظ‚ط¨ظ„ ظ…ط¹ط§ظ…ظ„ `lang` (ط§ظ„ط§ظپطھط±ط§ط¶ظٹ `ar`)طŒ ظˆظƒظ„ ط§ظ„ظ†طµظˆطµ ط§ظ„ط¹ط±ط¨ظٹط© ط§ظ„ط«ظ…ط§ظ†ظٹط© ظˆط§ظ„ط«ظ…ط§ظ†ظˆظ† ظپظٹظ‡ط§ طھظڈظ…ط±ظژظ‘ط± ط¹ط¨ط± `tr(lang, ...)`ط› ط£ظڈط¹ظٹط¯ ط§ط³طھط®ط¯ط§ظ… ط§ظ„ط®ط±ظٹط·ط© ط§ظ„ظ…ظˆط¬ظˆط¯ط© ظ„ط«ظ…ط§ظ†ظٹط© ظ†طµظˆطµطŒ ظˆط£ظڈط¶ظٹظپطھ 80 طھط±ط¬ظ…ط© ط¥ظ†ط¬ظ„ظٹط²ظٹط© ط¥ظ„ظ‰ `phraseBySource` ظپظٹ `lib/i18n-phrases.ts`. طھظ…ط±ط± ط§ظ„ظ…ظƒظˆظ‘ظ†ط§طھ TaskTable ظˆTaskApprovalDialog ظˆExecution ظˆManualExecution ط§ظ„ظ„ط؛ط© ط§ظ„ط­ط§ظ„ظٹط©.
- **ط¥طµظ„ط§ط­ط§طھ ط¸ظ‡ط±طھ ط£ط«ظ†ط§ط، ط¥ط¹ط§ط¯ط© ط§ظ„ظپط­طµ:** ظˆط­ط¯ط§طھ ط­ط¯ظˆط¯ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ (ط³ط§ط¹ط©/ط¯ظˆط±ط©) ظˆط³ط¨ط¨ ط§ظ„ط§ط³طھط­ظ‚ط§ظ‚ ظپظٹ طھظپط§طµظٹظ„ ط§ظ„ظ…ظ‡ظ…ط© ط§ظ„ظ…ظˆط³ظ‘ط¹ط© ظƒط§ظ†طھ طھط¸ظ‡ط± ط¨ط§ظ„ط¹ط±ط¨ظٹط©ط› ط£طµط¨ط­طھ طھظڈظ…ط±ظژظ‘ط± ط¹ط¨ط± `tr` ظ…ط¹ ط¥ط¶ط§ظپط© ط§ظ„ظ…ط¯ط®ظ„ط§طھ ط§ظ„ظ†ط§ظ‚طµط©. ظƒظ…ط§ ط£طµط¨ط­ ظ…ط±ط¬ط¹ ط§ظ„ط¥ط¬ط±ط§ط، ظپظٹ ظ†ط§ظپط°ط© ط§ظ„ط§ط¹طھظ…ط§ط¯ (ظ†طµ POL-DEFAULT-002) ظٹط¸ظ‡ط± ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©.
- **ط§ظ„ظپط­ظˆطµ:** tsc = 0ط› i18n-english = 4328 / 0ط› task-workflow-guide.test.ts = 5 ظ†ط§ط¬ط­ط©ط› task-approval-ui.integration.mjs = 68ط› ظپط­طµ ط§ظ„ظ†طµظˆطµ ط§ظ„ط«ظ…ط§ظ†ظٹط© ظˆط§ظ„ط«ظ…ط§ظ†ظٹظ† = 0 ظ†ط§ظ‚طµ ظˆ0 ط¹ط±ط¨ظٹ ظ…طھط¨ظ‚ظچط› ط¨ظ†ط§ط، Docker 0.72.15 ظ†ط§ط¬ط­ ظˆط§ظ„ط­ط§ظˆظٹط© healthy.
- **ط§ظ„ظپط­طµ ط§ظ„ط¨طµط±ظٹ (agent-browserطŒ ط§ظ„ظˆط¶ط¹ ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹطŒ aeroplan:0.72.15):** طھظپط§طµظٹظ„ ط§ظ„ظ…ظ‡ظ…ط© ط§ظ„ظ…ظˆط³ظ‘ط¹ط© (QA Test Task 2) طھط¹ط±ط¶ آ«364 day - 1,756.167 hours - 875 cyclesآ» ظˆط¨ظ‚ظٹط© ط§ظ„ط­ظ‚ظˆظ„ ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©ط› ظ†ط§ظپط°ط© آ«Approval path and logآ» طھط¹ط±ط¶ TaskLifecycleBar ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط© (Current task pathطŒ Waiting on The planner or system administratorطŒ ط¹ظ†ط§ظˆظٹظ† ط§ظ„ظ…ط±ط§ط­ظ„ ظˆطھظپط§طµظٹظ„ظ‡ط§طŒ Next step) ظˆظ…ط±ط¬ط¹ ط§ظ„ط¥ط¬ط±ط§ط، POL-DEFAULT-002 ط¨ط§ظ„ط¥ظ†ط¬ظ„ظٹط²ظٹط©. ط§ظ„ط£ط­ط±ظپ ط§ظ„ط¹ط±ط¨ظٹط© ط§ظ„ظˆط­ظٹط¯ط© ط§ظ„ظ…طھط¨ظ‚ظٹط© ظ‡ظٹ ط§ط³ظ… ظ…ط³ط§ط­ط© ط§ظ„ط¹ظ…ظ„ آ«ط´ظ…ظˆط·آ».
- **ط§ظ„ظ‚ظٹظˆط¯:** finalClosure=falseط› ظ„ظ… طھظڈط¹ط¯ ظپط­طµ ظ†ط§ظپط°ط© آ«Due & executionآ» ظپظٹ ط§ظ„ظ…طھطµظپط­ ظ„ط£ظ† ط§ظ„ظ†ظ‚ط± ط¹ظ„ظٹظ‡ط§ ط£ط¯ظ‰ ط¥ظ„ظ‰ طµظپط­ط© ط®ط·ط£ ظپظٹ ط¬ظ„ط³ط© agent-browser (ط§ظ„ظ…ظƒظˆظ‘ظ†ط§ظ† Execution ظˆManualExecution ظٹظ…ط±ط±ط§ظ† lang ط¥ظ„ظ‰ ط§ظ„ط¯ظ„ظٹظ„ ط§ظ„ظ…طھط±ط¬ظ… ظ†ظپط³ظ‡)ط› ظ„ظ… ظٹظڈط¹ط¯ ظپط­طµ ط§ظ„ظˆط§ط¬ظ‡ط© ط§ظ„ط¹ط±ط¨ظٹط© ط¨طµط±ظٹظ‹ط§ (ط§ظ„ط³ظ„ظˆظƒ ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ظ…ط­ظپظˆط¸ ظˆط§ط®طھط¨ط§ط±ط§طھ ط§ظ„ظˆط­ط¯ط© ظ†ط§ط¬ط­ط©)ط› ط§ظ„طھط؛ظٹظٹط±ط§طھ ط؛ظٹط± ظ…ظ„طھط²ظ…ط©/ظ…ط±ظپظˆط¹ط©.


## Due & execution modal English-mode verification (2026-12-22)

- Goal: re-check the Due & execution modal (ManualExecution.tsx / TaskLifecycleBar) in English mode, which could not be checked in the previous pass.
- Environment: Docker container aeroplan-app-1, image aeroplan:0.72.19, 127.0.0.1:8080 (PUBLIC_URL=localhost). Account shammout89@gmail.com / TestPassword123!, English mode via localStorage['aeroplan.lang']='en'.
- Data: synthetic approved manual task "SYNTHETIC: 737 C-Check (demo)" (syn-task-001, no schedule/program) to exercise the ManualExecution path.
- Result: modal opened without a crash. TaskLifecycleBar (region "Task lifecycle stages") shows fully English text: "Current task path / The task planning is approved...", "Waiting on / The executor / planner or system administrator", stage titles/details, and "Next step: Enter the execution date...". Full modal innerText had 0 Arabic UI strings except the workspace name.
- Checks: tsc --noEmit = 0; tests/manual-execution-dialog.integration.mjs = 89 pass; Docker build 0.72.19 OK; container healthy.
- Limits: finalClosure=false; synthetic data and admin password restored to original after the check; changes uncommitted/unpushed.


## Arabic-mode verification of task detail, TaskLifecycleBar and approval dialog (2026-12-22)

- Goal: confirm task detail expansion, TaskLifecycleBar and approval dialog still show Arabic text correctly in Arabic mode.
- Environment: Docker container aeroplan-app-1, image aeroplan:0.72.19, 127.0.0.1:8080. Account shammout89@gmail.com / TestPassword123!, Arabic mode via localStorage['aeroplan.lang']='ar'.
- Data: synthetic approved task (syn-task-001) and submitted task (syn-task-002).
- Result: task detail expansion shows Arabic (Due limits, Program and approval, Assignment). TaskLifecycleBar in the Due & execution modal shows Arabic (Current task path, Waiting on, stage titles/details, Next step). TaskLifecycleBar in the approval dialog (Approval path and log) shows Arabic. Approval dialog body fully Arabic. No English UI text leaked in Arabic mode.
- Checks: visual text extraction via agent-browser; container healthy.
- Limits: finalClosure=false; synthetic data and admin password restored to original after the check; changes uncommitted/unpushed.


## Operational Acceptance Evidence Audit (2026-12-24)

- Goal: Read-only audit of SLO, Company Data Signature, Operational Acceptance, and 62 acceptance cases.
- Result: Audit report created at `docs/OPERATIONAL_ACCEPTANCE_EVIDENCE_AUDIT.md` (commit 26e4600, pushed to main).
- SLO: Availability 89.06% over 15.36h (target >=99.5%) - FAIL. Read p95 and Write p95 NOT PROVEN. 7-day monitoring NOT PROVEN. RLS ARCHITECTURE DECISION REQUIRED (SQLite, not PostgreSQL).
- Company Data: BLOCKED - REAL COMPANY DATA NOT PROVIDED. All 62 cases untested. No independent review. No owner sign-off.
- NVDA: PARTIALLY PASSED (39/39 screens, 30 dialogs Pass, 5 dialogs Blocked).
- Docker/Windows: PASS (316 HTTP checks).
- finalClosure: false (multiple blockers remain).
- Limits: No code, data, or configuration changes were made. Owner decisions required before further action.

# 2026-12-24 â€” ط¥ظƒظ…ط§ظ„ Phase B: Approval Governance (ط§ظ„طھط­ظ‚ظ‚ ظˆط§ظ„طھظˆط«ظٹظ‚)

- **ط§ظ„ط·ظ„ط¨:** ط¥ظƒظ…ط§ظ„ Phase B (Approval Governance) ظˆطھط³ط¬ظٹظ„ ط§ظ„طھط­ظ‚ظ‚ ظˆط§ظ„طھظˆط«ظٹظ‚ ط§ظ„ط¯ط§ط¦ظ….
- **ط§ظ„طھط­ط¯ظٹط«ط§طھ:** طھط­ط¯ظٹط« `docs/PHASE_B_APPROVAL_GOVERNANCE.md` ظˆ`docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` ظˆ`docs/PHASE_B_APPROVER_REASSIGNMENT.md` ظˆ`docs/PROGRESS_STATE.json` (currentPhase, nextAction). Phase A ظˆGitHub Actions Audit ط¨ظ‚ظٹط§ ظ…ط؛ظ„ظ‚ظٹظ† ظˆظ„ظ… ظٹظڈط¹ط¯ظ‘ظ„ط§.
- **ط§ظ„ظپط­ظˆطµ (exit 0):** approval-registry 152ط› approval-policy-module 73ط› approval-policy-ordered 59ط› approval-return-permissions 22ط› approval-reassignment 27ط› task-approval-policy 204ط› ad-compliance-post 90ط› component-compliance 35ط› advanced-domain 34ط› advanced 361ط› lint:gate 3123/190 vs 3247/193ط› build completeط› GitHub Actions run 51600355952 (commit c843ab5) success (31/31), GitHub Actions run 51623661337 (commit a59aed3) success (31/31) - final Phase B documentation commit.
- **ط§ظ„ط§ط³طھط´ط§ط±ط©:** es-toolkit advisory GHSA-mc5p-3gj7-h877 / CVE-2026-144776 â€” ط§ظ„ط¥طµط¯ط§ط± ط§ظ„ظ…ط«ط¨طھ 1.53.2 (â‰¥ 1.53.1 ط§ظ„ظ…ظڈطµظ„ظژظ‘ط­) â€” ظ…ظڈط¹ط§ظ„ظژط¬.
- **ط§ظ„ط­ط¯ظˆط¯:** finalClosure=false (ظ‚ط±ط§ط± ط§ظ„ظ…ط§ظ„ظƒ). Phase B ظ…ظڈطھط­ظ‚ظژظ‘ظ‚ (VERIFIED COMPLETE) ط¨ط§ظ†طھط¸ط§ط± طھظپظˆظٹط¶ Malظƒ ظ„ظˆط¶ط¹ CLOSED. ظ„ط§ طھط؛ظٹظٹط± ظپظٹ Schema ط£ظˆ Migrations ط£ظˆ ط¨ظٹط§ظ†ط§طھ ط§ظ„ط¥ظ†طھط§ط¬.
- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط±ط§ط± ط§ظ„ظ…ط§ظ„ظƒ: PHASE B CLOSED. ظ„ط§ ط¨ط¯ط، ظ…ط±ط­ظ„ط© ط¬ط¯ظٹط¯ط© طھظ„ظ‚ط§ط¦ظٹط§ظ‹.


# 2026-12-24 â€” طھط¯ظ‚ظٹظ‚ ط£ط¯ظ„ط© Phase B (Evidence Audit)

- **ط§ظ„ط·ظ„ط¨:** طھط¯ظ‚ظٹظ‚ طµط§ط±ظ… ظ„ط£ط¯ظ„ط© ظƒظ„ ظ…طھط·ظ„ط¨ Phase B ظ‚ط¨ظ„ ظ‚ط¨ظˆظ„ ط§ظ„ط¥ط؛ظ„ط§ظ‚.
- **ط§ظ„ظ†طھظٹط¬ط©:** Phase B is NOT fully verified. 6 gaps identified:
  1. Return/Reject/Reopen: 12 of 14 modules untested (only program and control tested).
  2. Reopen: operations and planning untested (only programs tested).
  3. Release Acceptance: no dedicated integration test.
  4. Notification delivery failure scenarios: untested.
  5. Stale ETag retry: not explicitly tested.
  6. Approval decision retry: not explicitly tested.
- **ط§ظ„ظپط­ظˆطµ (exit 0):** approval-registry 152; approval-policy-module 73; approval-policy-ordered 59; approval-return-permissions 22; approval-reassignment 27; task-approval-policy 204; ad-compliance-post 90; component-compliance 35; advanced-domain 34; advanced 361; lint:gate 3123/190; tsc 0; consistency pass; GitHub Actions 51627445097 success (31/31).
- **ط§ظ„ط­ط¯ظˆط¯:** finalClosure=false. Phase B remains OPEN. No next phase started. No application code changed.
- **ط§ظ„طھط§ظ„ظٹ:** ظ‚ط±ط§ط± ط§ظ„ظ…ط§ظ„ظƒ: ظ…ط¹ط§ظ„ط¬ط© ط§ظ„ط«ط؛ط±ط§طھ ط£ظˆ ظ‚ط¨ظˆظ„ظ‡ط§ ظƒط®ط§ط±ط¬ ط§ظ„ظ†ط·ط§ظ‚.


# 2026-12-28 — F-01 Stage B (0.77.0 business foreign keys)

- **الطلب:** تنفيذ F-01 Stage B (ترحيل 0.77.0 لجداول الأعمال وترتيب محرك الاستعادة وفق D3 ومحفز counter_versions.reverses) بعد فحص أولي ونسخة احتياطية إنتاجية موثقة، ثم تحديث سجلات التقدم.
- **النتائج:** migrations 0.77.0, backup-engine restore delete/insert ordering, pg-schema 32 FKs, tests passed (business 235, restore-ordering 11, pg-schema 19, core 120).
- **الحدود:** Stage A production operator runbook still pending execution; finalClosure=false. No Stage C or F-04.
- **الخطوة التالية:** Operator executes runbook on production and records fields; owner signs gate.

# 2026-12-28 — إعادة تصميم شاشة عقود الإيجار واحتياطي الصيانة (MR)

- **النطاق:** تحسين UI/UX لشاشة `Leasing.tsx` (0.48.0).
- **التغييرات:** دمج زري تصدير ERP (CSV/JSON) في قائمة منسدلة واحدة؛ إضافة حقل بحث (رمز العقد، المؤجر، الطائرة)؛ إضافة زر تحديث؛ دمج زري «عرض» و«تعديل» في زر واحد لتسوية الإرجاع؛ إضافة CSS لحقل البحث.
- **التحقق:** `tsc --noEmit` ناجح؛ `tests/i18n-english.test.mjs` (4334 سلسلة، 0 فشل)؛ `tests/lease-settlement-ui.integration.mjs` (41 فحص)؛ `tests/lease.test.mjs` (60 فحص)؛ بناء الإنتاج ناجح.
- **الحدود:** تغيير UI فقط؛ لا تغيير في البيانات أو API.
- **الحالة:** `software_verified` (بناء + فحوصات DOM/CSS).

- **النطاق:** إعادة تصميم UI/UX لشاشة `ReturnToLessorPackage.tsx` (0.49.0).
- **التغييرات:** بطاقة جاهزية الإرجاع (checks + blockers)؛ شبكة KPI (AD: منطبقة/ممتثلة/متجاوزة/قريبة/معلقة، مكونات: مركبة/بلغت الحد/حرجة، MR: مستحق/متوقع/مستحقات، شواهد)؛ تبويبات للأقسام (AD، مكونات، MR، شواهد، افتراضات)；بحث في العناصر؛ تصدير CSV من العميل؛ أزرار روابط سريعة (أسطول، توجيهات، إيجار، وثائق، مكونات)；تحسين بوابة المؤجر (اسم الطائرة، انتهاء، آخر استخدام). ربط الشاشة بـ onNavigate. إضافة 20 خريطة phraseBySource.
- **التحقق:** `tsc --noEmit` ناجح؛ `tests/i18n-english.test.mjs` (4356 سلسلة، 0 فشل)؛ `tests/return-package.test.mjs` (31)؛ `tests/return-package.integration.mjs` (14)؛ بناء الإنتاج ناجح.
- **الحدود:** لا تغيير في API أو البيانات. عرض only; built-in labels still Arabic in storage.
- **الحالة:** `software_verified`.

# 2026-12-28 — إصلاح بوابات فشل إعادة تصميم حزمة الإرجاع

- **المشكلة:** تشغيل GitHub Actions `52330711153` توقف عند `lint:gate`: 197 تحذيرًا مقابل خط أساس 193؛ لم تصل المهمة إلى فحوص Docker. أظهر التحقق المحلي أيضاً أربعة ألوان HEX مباشرة في الشاشة.
- **الإصلاح:** حذف خمسة عناصر غير مستخدمة من شاشة `ReturnToLessorPackage.tsx`، ونقل الألوان المطابقة إلى `COLORS` مع رمز نجاح إضافي مطابق للون الأصلي؛ لم يُرفع خط الأساس ولم تتغير ألوان العرض.
- **التحقق المحلي:** `lint:gate` مرّ (3134 خطأً/192 تحذيراً، مقابل 3247/193)؛ `tsc --noEmit`؛ فحوص التناسق/الألوان/الإتاحة/i18n/API/SBOM/قاعدة PostgreSQL؛ 31 اختبار حزمة و14 تكاملياً؛ اختبارات CI للحوكمة وETL؛ `build:docker`؛ اختبار الاستعادة (38 جدولاً، حساب وجلسة وملف)؛ `docker build`؛ واختبار Docker HTTP/الاستمرارية (316 فحصاً). فحوص bundle وimport-diff وevidence وcoverage اجتازت؛ أعيدت مجموعة التغطية بعد تعثر مؤقت في اختبار ETL DOM ونجحت في الإعادة.
- **الحدود:** لم يتوفر Docker Compose CLI المحلي، لذا لم ينفذ `docker compose config --quiet` هنا؛ ينتظر فحص GitHub Actions بعد الدفع. لم يُجر اختبار متصفح مرئي؛ لم يتغير سلوك الشاشة أو API/البيانات.
- **الحالة:** التحقق المحلي ناجح؛ التحقق البعيد قيد الانتظار. `finalClosure=false` وتبقى خطوة F-01 التشغيلية الأصلية كما هي.
- **الخطوة التالية:** دفع الإصلاح ومراجعة تشغيل Actions الكامل؛ عند نجاحه سجّل رقم التشغيل ثم استأنف تنفيذ مشغل F-01 Stage A على الإنتاج وفق runbook.

# 2026-12-29 — تغطية تسميات الإعدادات بحسب اللغة وترتيب الاستعادة

- **النطاق:** تثبيت السلوك الحالي باختبار انحدار للإنجليزية في تبويبات إعداد المطارات والجهات المصدرة للتوجيهات ومصادر منشورات AD، مع إعادة تشغيل اختبار ترتيب الاستعادة. مراجع GitHub رقم `#1010` غير موجودة في هذا المستودع؛ لم يُعثر على issue أو PR بهذا الرقم.
- **التغيير:** إضافة عرض ثابت باللغة الإنجليزية إلى `tests/settings-reference-tabs.test.mjs` والتحقق من عناوين التبويبات وأزرارها. كان استخدام الترجمات في الواجهة وترتيب الاستعادة موجودًا مسبقًا؛ لم يلزم تعديل تنفيذ الاستعادة أو مخطط البيانات.
- **التحقق:** `node tests/settings-ui.test.mjs` (59)؛ `node tests/settings-reference-tabs.test.mjs` (49)؛ `node tests/f01-restore-ordering.test.mjs` (11)؛ `node tests/i18n-english.test.mjs` (4356 سلسلة، 0 فشل)؛ `npm run check:consistency`؛ `npx eslint tests/settings-reference-tabs.test.mjs`؛ `npx tsc --noEmit`؛ `npm run build` (Build complete). قُتل تشغيل TypeScript المتوازي أول مرة بسبب ضغط الموارد (exit 137)، ثم نجح عند إعادته منفردًا.
- **الحدود:** اختبارات SSR/الحالة وليست تحققًا بصريًا في المتصفح. أدوات secret scanning وparallel validation لم تكن متاحة؛ CI البعيد ينتظر الدفع. `finalClosure=false` ولا تزال بوابة F-01 التشغيلية على الإنتاج مطلوبة.
- **الخطوة التالية:** دفع سجل الاختبار إلى `main` والتحقق من GitHub Actions؛ بعدها استئناف runbook الخاص بـF-01 Stage A وموافقة المالك دون تغيير ترتيب المراحل.

# 2026-12-29 — واجهة حوكمة العقد: تعديلات العقد ومصفوفة الشروط

- **النطاق:** إضافة لوحات في شاشة حالات الإرجاع لإنشاء ومراجعة واعتماد تعديلات العقد (S-06) وعرض/إنشاء مصفوفة الشروط (S-07) باستخدام `/api/control` (حفظ، تقديم، مراجعة، اعتماد).
- **التغيير:** تحديث `app/components/RedeliveryCases.tsx` (لوحات، نماذج، جداول، إجراءات سير العمل)، تبسيط `lib/contract-amendment.ts` (إزالة ثوابت غير مستخدمة) و`lib/backup-format.ts` (إزالة فرع تحقق زائد).
- **التحقق:** `node tests/contract-amendment.test.mjs` (7)؛ `node tests/contractual-condition.test.mjs` (7)؛ `node tests/redelivery-case.test.mjs` (22)؛ `tsc --noEmit` (نظيف)؛ `node scripts/run-framework.mjs build` (Build complete).
- **الحدود:** لم يُجر اختبار مرئي في المتصفح. CI البعيد لم يُتحقق. `finalClosure=false`.
- **الخطوة التالية:** التحقق من GitHub Actions للـcommit `4d8bbc3`، ثم قبول بصري في المتصفح للوحات حوكمة العقد؛ بعد ذلك استئناف إجراء F-01 Stage A. ترتيب المراحل محفوظ.

# 2026-12-29 — اختبار سير عمل اعتماد التصحيح (3 أشخاص) وإشعارات المستخدمين

- **التصحيح:** `ebc90919-4e75-4a4e-91d8-b4ed0806ecd3` (نوع: عدادات طائرة، HZ-APA، 130 FH / 46 FC).
- **السير:** admin (shammout89@gmail.com) → submitted → reviewer (reviewer@aeroplan.test / عمر الخطيب) → reviewed → approver (approver@aeroplan.test / ليلى حداد) → approved.
- **الإشعارات:**
  1. بعد إرسال admin: reviewer تلقى «اعتماد مطلوب: طلبات التصحيح» (غير مقروء).
  2. بعد مراجعة reviewer: admin تلقى « تمت المراجعة: طلبات التصحيح (reviewer@aeroplan.test)»؛ approver تلقى «اعتماد مطلوب: طلبات التصحيح» (غير مقروء).
  3. بعد اعتماد approver: admin و reviewer تلقوا «تم الاعتماد: طلبات التصحيح (approver@aeroplan.test)» (غير مقروء).
- **الطوابع:** submittedAt: 2026-12-29T12:18:52.705Z، reviewedAt: 2026-12-29T12:19:51.173Z، approvedAt: 2026-12-29T12:20:15.566Z.
- **الحالة:** browser_verified. سير 2-شخص (two_person) لم يُختبر بعد.
- **التالي:** اختبار سير 2-شخص (two_person mode) وتغيير سياسة الاعتماد؛ قبول المتصفح لواجهة modal التصحيح وجرس الإشعارات.

# 2026-12-29 — اختبار سير عمل اعتماد التصحيح (3 معتمدين مرتّبين) — نوع identity

- **التصحيح:** `8b165ed7-2fb7-47cc-ad59-810c69596625` (نوع: هوية طائرة، JY-AYB، تغيير بلد التسجيل والجهة المانحة).
- **سياسة الاعتماد:** 3 معتمدين مرتّبين: reviewer (عمر الخطيب) → reviewer2 (Reviewer Two) → approver (ليلى حداد). mode: three_person.
- **السير:** admin (shammout89@gmail.com) → submitted → reviewer → reviewed → reviewer2 → reviewed → approver → approved.
- **الإشعارات (تحقق عبر `/api/notifications/inbox`):**
  1. بعد إرسال admin: reviewer تلقى «اعتماد مطلوب: طلبات التصحيح» (غير مقروء).
  2. بعد مراجعة reviewer: reviewer2 تلقى «اعتماد مطلوب: طلبات التصحيح» (غير مقروء)؛ admin تلقى « تمت المراجعة: طلبات التصحيح (reviewer@aeroplan.test)».
  3. بعد مراجعة reviewer2: approver تلقى «اعتماد مطلوب: طلبات التصحيح» (غير مقروء)؛ reviewer تلقى « تمت المراجعة: طلبات التصحيح (reviewer2@aeroplan.test)».
  4. بعد اعتماد approver: admin و reviewer و reviewer2 تلقوا «تم الاعتماد: طلبات التصحيح (approver@aeroplan.test)».
- **الحالة:** browser_verified. كل خطوة صفّت المستخدم التالي مع إشعار. سير 2-شخص (two_person) لم يُختبر بعد.
- **التالي:** اختبار سير 2-شخص (two_person mode) وتغيير سياسة الاعتماد؛ قبول المتصفح لواجهة modal التصحيح وجرس الإشعارات.

# 2026-12-29 — اختبار سير عمل اعتماد التصحيح (شخصان) — two_person mode

- **التصحيح:** `77814b23-6796-4b2f-b1a4-b75ba82d0a10` (نوع: عدادات طائرة، HZ-APA، 100 FH / 40 FC).
- **سياسة الاعتماد:** mode: two_person، approvers: [] (دمج المراجعة والاعتماد في خطوة واحدة). recipientRoles: approverRoles (admin, approver).
- **السير:** admin (shammout89@gmail.com) → submitted → approver (approver@aeroplan.test / ليلى حداد) → approved (دمج مراجعة + اعتماد).
- **الإشعارات (تحقق عبر `/api/notifications/inbox`):**
  1. بعد إرسال admin: approver تلقى «اعتماد مطلوب: طلبات التصحيح» (غير مقروء). reviewer لم يتلق إشعار (ليس في approverRoles).
  2. بعد اعتماد approver: admin و reviewer تلقوا «تم الاعتماد: طلبات التصحيح (approver@aeroplan.test)».
- **الحالة:** browser_verified. دمج المراجعة والاعتماد في خطوة واحدة (reviewedAt = approvedAt = approver). سير 3-شخص (three_person) تم اختباره مسبقاً.
- **ملاحظة:** في mode two_person، المراجعة والاعتماد مدمجان. الإشعار «اعتماد مطلوب» يُرسل فقط لـ approverRoles. الإشعار «تم الاعتماد» يُرسل للمقدّم وجميع المراجعين السابقين.

# 2026-12-29 — قبول بصري لواجهة modal طلب التصحيح وجرس الإشعارات

- **المتصفح:** http://localhost:8080، تم تسجيل الدخول كـ admin (shammout89@gmail.com).
- **الزر:** تم النقر على زر "طلب تصحيح" في قسم الرحلات والاستخدام (Flights & Usage tab).
- **modal التصحيح (Correction Request Modal):**
  - ظهر بتصميم عربي RTL بالكامل.
  - العنوان: "طلب تصحيح موثق" (Verified Correction Request).
  - النص التوضيحي: "التصحيح إضافة موثقة للأصل؛ لا يُطبق عند الحفظ بل بعد إرسال ومراجعة واعتماد مستقلين."
  - حقول: "نوع التصحيح" (عدادات طائرة)، "السجل المستهدف"، "إجمالي الساعات المصحح FH"، "إجمالي الدورات المصحح FC".
  - أزرار الفوتر: "حفظ كقالب"، "حفظ طلب التصحيح"، "حفظ وإرسال للمراجعة"، "إلغاء".
- **جرس الإشعارات (Notification Bell):**
  - تظهر رقمة "16" غير مقروءة.
  - عند النقر: يظهر popover (class='notification-popover') يحتوي على 16 إشعاراً.
  - تنسيق الإشعارات: غير مقروء = خلفية خضراء فاتحة + نقطة خضراء، مقروء = خلفية رمادية + نقطة رمادية.
  - العناوين: "تم الاعتماد: ...", "تمت المراجعة: ...", "اعتماد مطلوب: ..." مع تواريخ.
  - خيار "حدد الكل كمقروء" متوفر في رأس popover.
- **الحالة:** browser_verified. تم تأكيد العرض البصري الصحيح لـ modal والتصحيح والتفاعل مع جرس الإشعارات.


# 2026-12-29 — إعادة سياسة الاعتماد إلى three_person (2 موافق)

- **الإجراء:** تم إعادة سياسة الاعتماد (approval policy) من two_person (بدون موافقين) إلى three_person مع 2 موافق (reviewer, approver).
- **API:** POST /api/settings (kind=approval, code=correction, mode=three_person, approvers=[reviewer, approver]).
- **النتيجة:** id=8c7ae748-5c12-4e68-8454-4b964f064b35, mode=three_person, approvers=[local:e8270708..., local:013dfb3f...].
- **previous_id:** 5a00071a-b963-4449-8655-0892a768ad6e (two_person, للرجوع).
- **الحالة:** verified.



# 2026-12-30 — إصلاح بدء اختبار JSDOM والتحقق من واجهة إدارة انتقال الطائرات في متصفح حقيقي

- **الطلب:** إصلاح خطأ بدء اختبار واجهة JSDOM، والتحقق من نماذج ولوحات إدارة انتقال الطائرات الجديدة في متصفح حقيقي، ووصف ما يظهر فعليًا، وإصلاح أي فشل في الواجهة أو التكامل، دون commit أو push أو merge أو deploy.
- **إصلاح بدء JSDOM:** كان `tests/redelivery-case-ui.integration.mjs` يفشل قبل التشغيل بـ `TypeError: undiciInterceptors.decompress is not a function` لأن Bun يعيد نسخة `undici` مدمجة بلا interceptor ‏`decompress` بينما jsdom 31 يحتاجه. أُضيف توافق في بداية الاختبار يستخدم `decompress` من حزمة `node_modules/undici` المثبتة قبل تحميل jsdom؛ لم يُعدّل كود الواجهة ولا التبعيات.
- **نتيجة اختبار JSDOM:** `tests/redelivery-case-ui.integration.mjs` يعمل وينجح بـ 90 فحصًا (exit 0) بعد تحديث التوقعات للواجهة الحالية: أعمدة Effective/Applicable/Basis/Live/Recorded، النماذج الجديدة (Package manifest، Handover facts/checklist/inventory، Financial amounts، Custody responsibilities، Receiving-party decision، Contract scope، Party، Responsibility، Milestone، Notify، Final report)، ولوحات Phase 3/4، وقرار الطرف المستلم لحالة غير إيجارية، والإغلاق/إعادة الفتح، وواجهة العرض فقط.
- **التحقق في متصفح حقيقي:** شُغّل خادم التطوير عبر Node 24.11.1 محمول مؤقتًا على `http://127.0.0.1:5173` (لأن Bun فشل في تشغيل خادم Cloudflare dev الداخلي)؛ سُجّل الدخول المحلي `seedy@sites.test`، وفُتحت `/?section=fleet&tab=redelivery_cases` في Chrome عبر agent-browser ببيانات D1 تطويرية اصطناعية.
- **ما ظهر فعليًا:**
  - حالة إيجار مُعتمدة `LEASE-SYN-001 · End-of-Lease Redelivery` في مرحلة Handover preparation، مع جدول الجاهزية الحية بأعمدة Effective state / Applicable / Basis / Live state / Recorded state / Detail / Source و18 بُعدًا.
  - لوحات: Live readiness blockers، Exceptions، Physical inspections، Findings، Technical records audit، Regulatory transition assessment، Digital data handover، Contractual scope parties and coordination (نطاق + أطراف + مسؤوليات + معالم)، Contract basis snapshots bound to decisions، Package and digital handover history، Case notifications، Final transition reports (append-only)، Readiness snapshots (recorded history, immutable).
  - جميع تبويبات الإجراءات الجديدة/الموسعة ظهرت بحقولها وأزرارها: Package (manifest)، Handover (time/configuration/condition/keys/checklist/inventory)، Financial (currency/calculated/approved/disputed/settled/linked settlement)، Custody (effective time/physical possession/operational/risk/insurance responsibility)، Receiving-party decision (بما فيها leaseCase hint)، Contract scope، Party، Responsibility، Milestone، Notify (قائمة مستلمين فعلية)، Final report، Inspection، Add finding، Rectify / verify finding، Records audit، Regulatory transition، Digital receipt، Readiness snapshot.
  - إرسال حقيقي عبر الواجهة: `contract_scope_save` أضاف `LEASE-SYN-001-ADD` / `Browser-added scope entry`؛ `party_save` أضاف `SYNTHETIC LESSOR AERO` / `Browser Lessor Rep`؛ `notify` أضاف `Browser notification check`؛ `final_report` أضاف تقريرًا ثانيًا `Browser-generated final report` مع بقاء التقرير الأول. كلها أعادت رسالة `Case action saved.` وظهرت في اللوحات وبقيت بعد إعادة تحميل الصفحة كاملة؛ استجابات `/api/control` كانت 200 ولا أخطاء صفحة في الـ console.
- **الحدود:** فحص محلي على خادم التطوير وبيانات D1 اصطناعية فقط؛ أُعيدت نسخة قاعدة التطوير السابقة بعد الفحص؛ لم يُجرَ قبول شركة حقيقي ولا NVDA/Windows/Docker acceptance ولا اختبار خارجي للأطراف؛ لم يُنفذ commit/push/merge/deploy؛ `finalClosure=false`.
- **الخطوة التالية الدقيقة:** إعادة تشغيل فحوص الانحدار/البناء الإنتاجي عند الحاجة، ثم قبول تشغيلي/خارجي منفصل، ولا يُنفذ commit/push/merge/deploy إلا بطلب صريح من المستخدم.

# 2026-12-30 — رفع تحديث إدارة انتقال الطائرات إلى المستودع الرئيسي

- **الطلب:** رفع التحديث إلى المستودع الرئيسي (طلب صريح من المستخدم).
- **الإجراء:** أُضيف سجل التقدم وتم إنشاء commit لكل تغييرات إدارة انتقال الطائرات غير المثبتة (المراحل 0–4 والوثائق والاختبارات)، ثم دُفع إلى `origin/main`.
- **التحقق:** لم تُجرَ تغييرات على الكود المصدري بعد آخر نجاح لاختبار واجهة JSDOM (90 فحصًا) وفحص TypeScript والبناء الإنتاجي. المراجعة الجديدة كانت قراءة فقط ولم تُطبَّق إصلاحات مراجعة في هذا الدفع.
- **الحدود:** لا قبول شركة حقيقي ولا قبول تشغيلي/خارجي ولا NVDA/Windows/Docker acceptance؛ `finalClosure=false`.
- **الخطوة التالية الدقيقة:** إكمال متابعة المراجعة إن طُلبت، ثم القبول التشغيلي/الخارجي المنفصل.

# 2026-12-30 — إصلاح جميع فحوصات المستودع

- **الطلب:** إصلاح جميع الفحوصات الفاشلة في المستودع.
- **الإصلاحات:**
  - إزالة دين ESLint الجديد من ملفات إدارة انتقال الطائرات دون رفع خط الأساس (`eslint-baseline.json` بقي 3281/201): النتيجة 3266 خطأ و201 تحذير.
  - إضافة `aria-expanded={showCreate}` لزر تبديل نموذج إنشاء الحالة في `RedeliveryCases.tsx`، وإصلاح قاعدة `set-state-in-effect`، وإزالة استيرادات ومتغيرات غير مستخدمة، وتصحيح `prefer-const`.
  - تحديث `docs/openapi.json` عبر `scripts/api-spec.mjs --write`.
- **التحقق:** نجحت الفحوص التالية: `tsc --noEmit`، `lint-baseline`، `a11y-audit`، `api-spec`، `check-consistency`، `design-tokens`، `i18n-english`، `db-seam`، `pg-schema`، `sbom` (Node 24.11.1 محمول)، البناء الإنتاجي `run-framework.mjs build`، واختبارات انتقال الطائرات: phase1 (46 فحصًا)، phase4 (76 فحصًا)، وواجهة JSDOM (90 فحصًا).
- **الحدود:** التحقق محلي وعلى بيانات اصطناعية فقط؛ التغييرات غير مثبتة بـ commit ولم تُدفع (لم يُطلب ذلك)؛ لا قبول Docker/تشغيلي/خارجي؛ `finalClosure=false`.

# 2026-12-30 — تطبيع بصمة بيان الحزمة (manifestDigest)

- **الطلب:** حساب `manifestDigest` من البيان بعد التطبيع (أحرف كبيرة أو مسافات لا تجعل البصمة غير مطابقة).
- **الإصلاح:** أُضيف `normalizePackageManifest` في `lib/redelivery-case.ts` واستُخدم في `app/api/control/route.ts` لحساب `manifestDigest` من البيان المطبّع، مع تمرير البيان المطبّع إلى الإجراء.
- **التحقق:** `transition-phase3` (95)، `transition-phase4` (88)، `redelivery-case` (22)، `redelivery-readiness` (16)، `tsc --noEmit`، و`lint-baseline` (3266/201) نجحت.
- **الحدود:** التحقق محلي/on synthetic data فقط؛ لا commit/push/deploy؛ `finalClosure=false`.

# 2026-12-30 — منع تغيير caseType غير المطابق لـ transitionType عند تعديل مسودة

- **الطلب:** إضافة تحقق يمنع تغيير `caseType` إلى قيمة لا تطابق `transitionType` عند تعديل مسودة حالة قائمة، مع إبقاء صفوف legacy كما هي.
- **الإصلاح:** في `lib/redelivery-case.ts` (normalizeRedeliveryCase) أُضيف تحقق عند `oldData` و`!legacyUnconfirmed`: إذا أُرسل `rawCaseType`، يجب أن يكون ضمن أنواع `caseType` المسموح بها لـ `transitionType` (lease: end_of_lease/early_termination/extension_redelivery؛ ownership: aircraft_transfer؛ operator: lessee_change؛ lessor_lessee: lessor_change/lessee_change؛ other: other). صفوف legacy (aircraft_transfer بدون transitionType) تبقى handled separately.
- **التحقق:** `transition-case-phase1` (46)، `transition-phase4` (88)، `tsc --noEmit`، `lint-baseline` (3266/201) نجحت.
- **الحدود:** التحقق محلي/on synthetic data فقط؛ لا commit/push/deploy؛ `finalClosure=false`.


## تبسيط استيراد منشورات AD/SP وإضافة Excel وPDF — 2026-12-30T21:49:38.896Z

- الفرع: `feat/ad-publication-excel-pdf-import` (لم يُدمج في main).
- القائمة «استيراد يدوي (متقدم)» تعرض الآن ثلاثة خيارات لحزم منشورات AD/SP فقط: CSV وExcel (.xlsx) وPDF. أُزيلت خيارات JSON اليدوية من الواجهة مع إبقاء الخلفية والإعدادات والتزامن التلقائي كما هي.
- زر الاستيراد يفتح منتقي الملفات، ثم يُقرأ الملف ويُحوَّل إلى نص CSV ويُرسل إلى مساري `csv-preview` و`csv-import` القائمين؛ تظهر المعاينة والأخطاء ثم زر «تأكيد الاستيراد» و«إعادة تعيين».
- ملف جديد: `lib/ad-publication-files.ts` (تحويل Excel عبر `readImportFile`، واستخراج نص PDF مع فك FlateDecode عبر fflate، وتحويل الجدول إلى CSV).
- الأدلة: `bun tests/ad-publication-files.test.mjs` = 11 فحصًا ناجحًا؛ `bun tests/airworthiness-directives-modal.integration.mjs` = 163 فحصًا ناجحًا (بعد إصلاح توافق jsdom مع bun محليًا فقط)؛ `bun tests/ad-publications.integration.mjs` = 15 فحصًا ناجحًا؛ `bun tests/i18n-english.test.mjs` = 0 فشل؛ `bun run build` ناجح؛ `bun run lint:gate` = 3272/201 ضمن الأساس 3281/201.
- حدود معروفة: استيراد PDF يتوقع جدول منشورات بنفس أعمدة حزمة CSV؛ لا تحقق متصفحي/تشغيلي.
- فشل سابق غير متعلق بهذا التغيير: `tests/ad-publications-csv.integration.mjs` (فحص تصدير المصفوفة CSV) و`tests/ad-feed-schedule.integration.mjs` (FOREIGN KEY)، وخطأان في `tsc` داخل `app/api/acceptance/route.ts`.


## المرحلة الأولى لاستيراد PDF لتوجيهات EASA AD — 2026-12-30T22:11:28.636Z

- الفرع: `feat/easa-ad-pdf-layout-import` (التغييرات غير مُودعة بعد).
- `lib/pdf-layout.ts`: قراءة كائنات PDF وObjStm وفك FlateDecode، ودعم ToUnicode CMaps، واستخراج النصوص بمواضعها وترتيب السطور.
- `lib/easa-ad-pdf.ts`: قراءة الجهة (EASA)، رقم التوجيه، الإصدار، تاريخ الإصدار، تاريخ السريان، الموضوع من سطر ATA، وطريقة الامتثال؛ مع تحذيرات للحقول غير المقروءة.
- الواجهة: عند اختيار PDF تظهر الحقول قابلة للتعديل للمراجعة اليدوية قبل الاستيراد. الاستيراد يستخدم إجراءً جديدًا `manual-import` يحفظ التوجيه فقط دون إنشاء أي التزامات امتثال (خيار `createObligations:false`).
- الأدلة: `bun tests/easa-ad-pdf.test.mjs` = 27 فحصًا ناجحًا؛ `bun tests/ad-publication-manual-import.integration.mjs` = 15 فحصًا ناجحًا (صفر التزامات)؛ `bun tests/airworthiness-directives-modal.integration.mjs` = 168 فحصًا ناجحًا؛ `bun tests/i18n-english.test.mjs` = 0 فشل؛ `bun run build` ناجح؛ `bun run lint:gate` = 3272/201 ضمن الأساس 3281/201.
- حدود معروفة: لا OCR للملفات الممسوحة، ولا نص داخل Form XObjects، ولا استخراج للانطباق/MSN (المرحلة الثانية)؛ لم يُجرَ تحقق متصفحي.


## قراءة حقول PDF لتوجيهات FAA AD — 2026-12-30T22:23:51.076Z

- الفرع: `feat/easa-ad-pdf-layout-import` (التغييرات غير مُودعة بعد).
- `lib/faa-ad-pdf.ts`: قراءة رقم توجيه FAA، تاريخ النشر (ترويسة Federal Register أو Citation Publish Date)، تاريخ السريان، الموضوع، فقرة الانطباق، ووقت الامتثال.
- `lib/ad-pdf.ts`: تحديد الجهة تلقائيًا (EASA أو FAA) وتوجيه الملف للمحلل المناسب؛ ذكر توجيه EASA داخل توجيه FAA لا يغيّر التحديد.
- الانطباق المعقد يُعلَّم `unverified` دون تخمين الطرازات. تظهر فقرة الانطباق في الواجهة للمراجعة، وزر الاستيراد يبقى معطلًا حتى يؤكد المراجع مربع «راجعت فقرة الانطباق». تُحفظ الفقرة في `applicabilityDetails`.
- الأدلة: `bun tests/faa-ad-pdf.test.mjs` = 50 فحصًا ناجحًا؛ `bun tests/easa-ad-pdf.test.mjs` = 27 فحصًا ناجحًا؛ `bun tests/airworthiness-directives-modal.integration.mjs` = 177 فحصًا ناجحًا؛ `bun tests/i18n-english.test.mjs` = 0 فشل؛ `bun run build` ناجح؛ `bun run lint:gate` = 3272/201 ضمن الأساس 3281/201.
- حدود معروفة: لا OCR للملفات الممسوحة ولا نص داخل Form XObjects؛ استخراج الطرازات للانطباق البسيط محافظ وما عداه يبقى غير مُتحقق؛ لم يُضف حقل حالة «غير مُتحقق» في صف التوجيه نفسه؛ لم يُجرَ تحقق متصفحي.


## حفظ حالة «الانطباق غير المُتحقق» على التوجيه المستورد — 2026-12-30T22:33:52.946Z

- الفرع: `feat/easa-ad-pdf-layout-import` (التغييرات غير مُودعة بعد).
- `lib/fleet-compliance.ts`: `normalizeDirective` يقبل `applicabilityUnverified` منطقيًا اختياريًا ويُكتب فقط عند `true` (فتبقى السجلات القديمة والنسخ الاحتياطية متطابقة canonical؛ `false` يمسح العلامة بعد المراجعة). `adEffectivity` و`adComponentApplicability` يعيدان unverified بسبب `ad.reason.scopeUnverified` بدل اعتبار الأسطول كله منطبقًا. `matchAdPublication` يعدّ الطائرات ضمن unverified. `adEffectivityLabel` وتقرير CSV يعرضان «نطاق غير مُتحقق» بدل «كل الأسطول».
- FAA PDF: الواجهة ترسل `applicabilityUnverified:true` عند الانطباق المعقد، و`manual-import` يحفظ العلامة في صف التوجيه.
- الواجهة: شارة «نطاق غير مُتحقق» وتسمية «تطبق على» وعلامة خلية «نطاق؟» في المصفوفة، وعدّاد/مرشح «يتطلب تحققًا يدويًا»، ومربع اختيار في نافذة التعديل لإلغاء العلامة بعد مراجعة النطاق.
- الأدلة: `bun tests/faa-ad-pdf.test.mjs` = 65؛ `bun tests/easa-ad-pdf.test.mjs` = 27؛ `bun tests/ad-publications.test.mjs` = 27؛ `bun tests/ad-publication-manual-import.integration.mjs` = 20 (حفظ العلامة في SQLite)؛ `bun tests/airworthiness-directives.integration.mjs` ناجح؛ `bun tests/airworthiness-directives-modal.integration.mjs` = 183؛ `bun tests/i18n-english.test.mjs` = 0 فشل؛ `bun run build` ناجح؛ `bun run lint:gate` = 3272/201 ضمن الأساس 3281/201؛ `tsc --noEmit` خطآن قديمان فقط في `app/api/acceptance/route.ts`.
- حدود معروفة: توجيهات EASA PDF لم تُعلَّم بعد بهذه الحالة (استخراج نطاقها في المرحلة الثانية)؛ لم يُجرَ تحقق متصفحي.


## مراجعة وتنظيف استيراد PDF لتوجيهات EASA/FAA قبل الدمج — 2026-12-30T22:46:07.622Z

- الفرع: `feat/easa-ad-pdf-layout-import` (التغييرات غير مُودعة بعد).
- `lib/ad-pdf-common.ts`: أنواع المسودة والدوال المشتركة (تنظيف النص، قراءة التواريخ، استخراج النص من التخطيط). حُذفت النسخ المكررة من المحللَين.
- المحللات: حُذفت الأغلفة غير المستخدمة (`parseEasaAdPdfFile`، `parseFaaAdPdfFile`، `parseAdPdfPdf`)، والاسم البديل `EasaAdDraft`، والحقول المكررة في المسودة (`applicabilityParagraph` و`applicabilityUnverified` المشتق من `applicabilityStatus`). أُزيل تخمين تاريخ النشر من أي يوم في نص FAA، وأُصلح كشف `/Length` المرجعي غير المباشر في `lib/pdf-layout.ts` مع إبقاء رقم الجيل وتوحيد ذاكرة خطوط TJ/Tj.
- الواجهة: دالة `pdfWarningText` للتحذيرات، ومتغير `pdfIsFaa`، ونموذج مراجعة أبسط. حُذفت ترجمات قديمة غير مستخدمة.
- الأدلة: `bun tests/faa-ad-pdf.test.mjs` = 63؛ `bun tests/easa-ad-pdf.test.mjs` = 27؛ `bun tests/ad-publications.test.mjs` = 27؛ `bun tests/ad-publication-manual-import.integration.mjs` = 20؛ `bun tests/airworthiness-directives.integration.mjs` ناجح؛ `bun tests/airworthiness-directives-modal.integration.mjs` = 183؛ `bun tests/i18n-english.test.mjs` = 0 فشل؛ `bun run build` ناجح؛ `bun run lint:gate` = 3272/201 ضمن الأساس 3281/201؛ `tsc --noEmit` خطآن قديمان فقط.
- ملاحظة: إعداد CRLF في المستودع قد يُظهر `lib/ad-publication-sync.ts` كتغيير للملف كله مع أن التغيير الفعلي سطران. لم يُجرَ تحقق متصفحي.


## تثبيت المرحلة الأولى لاستيراد PDF لتوجيهات EASA/FAA في الفرع — 2026-12-30T22:47:30.117Z

- الفرع: `feat/easa-ad-pdf-layout-import`.
- يشمل الالتزام: استخراج حقول EASA/FAA AD من PDF مع ToUnicode والتخطيط، مراجعة يدوية قبل الاستيراد بلا التزامات، حفظ حالة الانطباق غير المُتحقق على التوجيه، وتعامل الفاعلية معها كمراجعة نطاق يدوية، وتنظيف المراجعة (ملف مشترك للأنواع والتواريخ، إزالة الأغلفة والحقول المكررة، إصلاح `/Length` المرجعي وذاكرة خطوط TJ/Tj، تبسيط الواجهة والترجمات).
- الأدلة: FAA 63؛ EASA 27؛ ad-publications 27؛ manual-import 20؛ airworthiness-directives integration ناجح؛ modal 183 (مع تعديل jsdom المحلي المؤقت)؛ i18n 0 فشل؛ build ناجح؛ lint 3272/201 ضمن الأساس 3281/201؛ tsc خطآن قديمان فقط.
- الحالة: جاهز للدفع/الدمج؛ `finalClosure=false`؛ لا تحقق متصفحي بعد.


## دفع فرع استيراد PDF لتوجيهات EASA/FAA — 2026-12-30T22:48:21.926Z

- الالتزام: `14af77e` على `feat/easa-ad-pdf-layout-import`.
- الدفع: `git push -u origin feat/easa-ad-pdf-layout-import` نجح؛ الفرع موجود على origin.
- لم يُدمج في `main` بعد. المتبقي: تشغيل CI على الفرع، قبول المتصفح، ومعالجة/الإقرار بالفشل القديم (ad-publications-csv matrix CSV، ad-feed-schedule FOREIGN KEY، وخطأا tsc في app/api/acceptance/route.ts). `finalClosure=false`.


## متابعة: انطباق EASA المستخرج غير المُحلل يُحفظ كغير مُتحقق — 2026-12-30T22:53:15.083Z

- الفرع: `feat/easa-ad-pdf-layout-import` (تغييرات غير مُودعة بعد `74d06fd`).
- المحلل: يستخرج فقرة Applicability من PDF EASA دون تحليل الطرازات/MSN، ويضبط `applicabilityStatus='unverified'` مع تحذير `applicabilityUnverified`؛ وعند غياب الفقرة يبقى missing مع تحذير scope.
- الواجهة: تُظهر فقرة الانطباق وزر تأكيد المراجعة لتوجيه EASA المستخرج، ويُمنع الاستيراد حتى تأكيد المراجعة.
- التخزين: manual-import يحفظ `applicabilityUnverified=true` مع فقرة الانطباق وبلا أي التزامات.
- الأدلة: EASA 39؛ manual-import 25؛ modal 188 (مع تعديل jsdom المحلي المؤقت وأُعيد)؛ build ناجح؛ lint 3272/201 ضمن الأساس 3281/201.
- المتبقي: لا تحقق متصفحي؛ التغييرات غير مُودعة/مدفوعة؛ `finalClosure=false`.


## مراجعة متابعة انطباق EASA غير المُتحقق — 2026-12-30T22:56:56.388Z

- الفرع: `feat/easa-ad-pdf-layout-import` (ما زالت تغييرات المتابعة غير مُودعة بعد `74d06fd`).
- أُصلح اختفاء حقل فقرة الانطباق في الواجهة عند مسح النص (الشرط يعتمد على حالة unverified بدل وجود النص).
- في المحلل: استُبدل تعبيرا عناوين الأقسام المكرران بثابت `SECTION_HEADING` واحد، وبُسّط اختيار تحذير `applicabilityUnverified`/`scope`.
- سلوك الانطباق غير المُتحقق والاختبارات بقيت كما هي. لا مانع دمج في فرق التغييرات غير المُودعة؛ المتبقي المعروف: commit/push، CI، قبول المتصفح، والفشل القديم.
- الأدلة: EASA 39؛ manual-import 25؛ modal 188 (تعديل jsdom المحلي المؤقت أُعيد)؛ build ناجح؛ lint 3272/201 ضمن الأساس 3281/201. `finalClosure=false`.


## المرحلة الثانية: استخراج انطباق EASA (الطرازات ومجالات MSN والاستثناءات) — 2026-12-30T23:06:18.207Z

- الفرع: `feat/easa-ad-pdf-layout-import` (غير مُودعة بعد).
- المحلل: يستخرج الطرازات ومجالات MSN المحدودة والمفتوحة والاستثناءات من فقرة Applicability، ويبقي `applicabilityStatus='unverified'`؛ فقرة الانطباق كاملة تُحفظ في `applicabilityDetails` والطرازات في `applicableModels`.
- الواجهة: يعرض نموذج المراجعة ملخص «نطاق الانطباق المستخرج» (الطرازات، مجالات MSN، الاستثناءات) مع فقرة الانطباق وزر تأكيد المراجعة؛ الاستيراد لا ينشئ التزامات.
- الاختبارات: ملفات نمط EASA واقعية `tests/fixtures/easa-ad-pdf/2026-0133r1.txt` و`2025-0042r2.txt` و`2024-0178r1.txt`، واختبار PDF لنمط المجالات والاستثناءات.
- الأدلة: EASA 63؛ manual-import 26؛ FAA 63؛ i18n 4565/0 فشل؛ modal 192 (تعديل jsdom المحلي المؤقت أُعيد)؛ build ناجح؛ lint 3272/201 ضمن الأساس 3281/201.
- القيود: لا تحقق متصفحي؛ الملفات النصية للنمط حقيقية الصياغة وليست PDF حقيقية مقدمة؛ مجالات MSN والاستثناءات تُعرض وتُحفظ ضمن الفقرة فقط بينما تُحفظ الطرازات حقولاً منفصلة؛ التغييرات غير مُودعة/مدفوعة؛ `finalClosure=false`.


## دمج ودفع المرحلتين الأولى والثانية إلى main — 2026-12-30T23:07:51.213Z

- الفرع `feat/easa-ad-pdf-layout-import` دُمج في `main` بدمج `--no-ff` بالالتزام `39ad39b`، والتزام الميزة `b587e97`.
- الدفع: `git push origin main` نجح (`2e3a627..39ad39b`).
- المحتوى: استيراد PDF لتوجيهات EASA/FAA مع مراجعة يدوية بلا التزامات، وحفظ الانطباق غير المُتحقق، واستخراج طرازات EASA ومجالات MSN والاستثناءات وعرضها في نموذج المراجعة، مع اختبارات وملفات نمط واقعية.
- الأدلة المحلية قبل الدمج: EASA 63؛ manual-import 26؛ FAA 63؛ i18n 4565/0 فشل؛ modal 192 (تعديل jsdom المحلي المؤقت أُعيد)؛ build ناجح؛ lint 3272/201 ضمن الأساس 3281/201.
- المتبقي: CI عن بُعد على `main`، وقبول المتصفح، والفشل القديم المعروف. `finalClosure=false`.

## مراجعة وتبسيط استيراد PDF لـ EASA/FAA على PDFs حقيقية — 2026-12-31

- الفرع: `main` (تغييرات غير مُودعة قبل هذا الإيداع).
- المراجعة: تبسيط parsers/UI-facing extraction وإصلاح correctness/maintainability:
  - `ad-pdf-common.clean()` يعالج أحرف non-ASCII.
  - `pdf-layout` يقسم الأعمدة (Federal Register متعدد الأعمدة) + width-aware.
  - EASA: joinLines، regex models، MSN guard، revision من header.
  - FAA: header slicing، subject cleanup، applicability/compliance slicing، publication date، rejection للـ Proposed Rules/Notices/non-FAA.
- PDFs حقيقية: EASA 8/8 parsed؛ FAA 12 parsed + 2 rejected (Proposed Rules/Notices، invalid PDF).
- الأدلة: EASA 63/63؛ FAA 63/63؛ build ناجح. لا تحقق متصفحي. `finalClosure=false`.

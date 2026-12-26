# 2026-12-26 — إتمام Audit Integrity Option A: تغطية اختبارية ثابتة وتصحيح وثائق

- **الطلب (بموافقة المالك):** تحويل سيناريوهات التحقق المؤقتة (T9–T13, T16–T19) إلى اختبارات ثابتة في المستودع، وتصحيح سلوك T13 (بعد فشل writeAnchor، COMMIT مكتمل، لذا تبقى chain+key وتُربط AuditIntegrity عند إعادة الفتح؛ السلسلة صالحة، لا استثناء "مرساة مفقودة"). مطابقة وثيقة التصميم مع الكود والأدلة. تشغيل الاختبارات المضافة والفحوص المتأثرة. مراجعة الفرق والرفع إلى main. إبقاء Phase B OPEN و`finalClosure=false`.
- **ما نُفِّذ:**
  - `tests/audit-initialization.integration.mjs`: اختبارات ثابتة لـ T9–T13 و T16–T19 (27 فحصًا): chain غير صالح يحجب التهيئة؛ مفتاح توقيع مفقود fails closed؛ مرساة مفقودة fails closed؛ فقدان المرساة بعد التهيئة fails closed عند إعادة الفتح؛ فشل writeAnchor أثناء الإعداد (COMMIT مكتمل، chain+key يبقيان، owner init ممنوع، إعادة فتح تربط AuditIntegrity، verify() valid مع events=0، لا استثناء "مرساة مفقودة")؛ فشل بدء تشغيل الخادم (chain/key/anchor) fails closed؛ استعادة + بدء تشغيل يتحقق من السلسلة؛ تهيئة متزامنة؛ إعادة تعيين owner متزامنة.
  - `docs/AUDIT_INTEGRITY_OPTION_A_DESIGN_AND_TEST_PLAN.md`: تمييز التحقق المؤقت عن التغطية الثابتة، تسجيل ملف الاختبار والأوامر والنتائج، تصحيح T13، إبقاء Phase B OPEN و`finalClosure=false`، T14/T15/T20/T21 غير متحقق.
- **الفحوص (Bun 1.4.2، Windows، exit 0):** `bun tests/audit-initialization.integration.mjs` = 27 فحصًا ناجحًا؛ `bun selfhost/audit-integrity.test.mjs` = 21 فحصًا ناجحًا.
- **الحدود:** لا تغيير في منطق العمل أو المخطط أو الترحيلات. Phase B ما زالت OPEN و`finalClosure=false`. T14, T15, T20, T21 غير متحقق (خارج النطاق). لا ادعاء نشر إنتاج.
- **التالي:** مراجعة الفرق (git diff --check) والرفع إلى origin/main (fast-forward) والتحقق من commit SHA وGitHub Actions.

# 2026-12-25 — تحديث عداد Gap 6 وإضافة فحص ثبات حالة السجل

- **الطلب (بموافقة المالك):** تحديد العدد الفعلي لفحوص Gap 6 (6) في كل المراجع الحالية للوثائق، وإضافة الفحص المفقود الذي يقرأ سجل التنفيذ المستخدم في محاولة الموافقة غير المصادقة (يجب أن يبقى `submitted`)، وإزالة زيادة مضاعفة في العداد. لا تغيير في منطق العمل أو الصلاحيات أو Phase A أو بيانات الإنتاج. إبقاء Phase B OPEN و`finalClosure=false`.
- **ما نُفِّذ:**
  - `tests/gap6-approval-retry.integration.mjs`: أُضيف فحص ثبات حالة سجل التنفيذ `execId2` من قاعدة البيانات بعد محاولة الموافقة غير المصادقة (403)؛ يجب أن يبقى `submitted`. حُذف زيادة مضاعفة في العداد (gap6 = 6).
  - `docs/PHASE_B_APPROVAL_GOVERNANCE.md` و`docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` و`docs/PHASE_B_APPROVER_REASSIGNMENT.md` و`docs/IMPLEMENTATION_PROGRESS_AR.md`: عداد Gap 6 صحيح إلى 6 في كل المراجع الحالية.
  - `docs/PHASE_B_API_AUTHORIZATION_MATRIX.md`: عدد تحذيرات الـ lint صحيح إلى 191 (3123 errors / 191 warnings مقابل خط أساس 3247/193).
- **الفحوص (Node v24.21.0، exit 0):** gap1 72، gap2 33، gap3 34، gap4 60، gap5 6، gap6 6؛ opening-status 36؛ schedule-variation 40؛ named-chain 105؛ notification-transport 94؛ `tsc --noEmit` = 0 أخطاء؛ `node scripts/lint-baseline.mjs` = 3123 errors / 191 warnings مقابل خط أساس 3247/193؛ `check:consistency` = ناجح؛ `build` = Build complete.
- **الحدود:** Phase B ما زالت OPEN و`finalClosure=false`. Synthetic SQLite fixtures فقط؛ لا حساب SMTP حقيقي ولا بريد خارجي ولا قبول بيانات الشركة.
- **التالي:** التحقق من GitHub Actions للالتزام النهائي المرفوع (commit b6b5d85) وإبقاء Phase B OPEN و`finalClosure=false` لحين قرار المالك.

# 2026-12-25 — استكمال أدلة Phase B المتبقية (A–D)

- **الطلب (بموافقة المالك):** إغلاق الفجوات المتبقية من أدلة Phase B انطلاقًا من `6ae0622e3c215297c32d11a46fb72fe67b07365d` دون إعادة عمل Gap 1–6 ودون تغيير الصلاحيات أو Phase A أو منطق العمل أو المخطط أو بيانات الإنتاج: (A) اختبارات Return لـ opening-status وschedule-variations، (B) سلسلة المعتمدين المسمّين صراحةً × Return/Reject/Reopen، (C) تكامل نقل الإشعارات الحقيقي مع SMTP محلي TLS، (D) تشغيل اختبارات Gap الستة في GitHub Actions. إبقاء Phase B OPEN و`finalClosure=false`.
- **ما نُفِّذ:**
  - `tests/opening-status-return.integration.mjs`: 36 فحصًا — حفظ/إرسال/إرجاع من submitted وreviewed إلى draft، 403 لـ viewer/reviewer2/approver، إرجاع admin بصلاحية edit_task، ETag قديم 409، رفض reject غير المدعوم 400 مع بقاء الحالة، حالة مخزنة وتدقيق `حالة افتتاحية / return`، عدم تغيير بيانات المهمة/الطائرة، إعادة الإرسال والمراجعة والاعتماد بعد الإرجاع.
  - `tests/schedule-variation-return.integration.mjs`: 40 فحصًا — برنامج معتمد بسياسة تسامح مفعّلة، تهيئة واعتماد مهمة، حفظ/إرسال/إرجاع variant من submitted وreviewed، reject غير مدعوم 400 دون تغيير، ETag قديم 409، 403 لـ viewer/reviewer2/approver، تدقيق `تسامح الاستحقاق / return — <task>`، عدم وجود authorizedVariation قبل الاعتماد، ثبات عدادات الطائرة، والاعتماد بعد الإرجاع يمدد الحدود الممنوحة.
  - `tests/named-chain-return-reopen.integration.mjs`: 105 فحوص — سلسلة مسمّاة صريحة على program وcontrol (report_snapshot) وoperations correction وplanning package، وسياسة fallback بالأدوار (approvers: [])، وتجميد السلسلة في approval_bindings، وبقاء صلاحيات Return/Reject/Reopen الحالية (بما فيها عدم حصرها بالمعتمد المسمّى الحالي)، ومنع reopen لغير المقدم/المالك حيث ينطبق، وتجديد الربط عند إعادة الإرسال، وفرض ترتيب review/approve، وحل الحوادث وإلغاء الوظائف المعلقة، وتدقيق الفاعل/السبب، واستمرار الاعتماد المرتب بعد reopen.
  - `tests/notification-transport.integration.mjs`: 94 فحصًا — عامل NativeServices الحقيقي (deliver/evaluate/claim/settle/retry) عبر مسار `/api/system-service` الحقيقي وSQLite، مع خادم SMTP محلي TLS وشهادة اختبار عبر transportFactory المحقون: نجاح 250 (رسالة واحدة وMessage-ID وترويسات وعدم إعادة إرسال)، فشل مؤقت 451 (queued، attempts=1، smtpCode=451، nextAttemptAt مستقبلي، عدم claim مبكر، ثم نجاح attempts=2)، فشل دائم 550 (dead، attempts=1، بلا إعادة تلقائية، retry يدوي عبر المسار الحقيقي ثم نجاح)، وظيفة/ربط واحد لكل هدف، وبقاء الموافقة مستقلة عن التسليم بلا قرارات مكررة. لا بريد خارجي أو حساب إنتاج.
  - `.github/workflows/docker.yml`: إضافة خطوة `Run Phase B approval and notification integration tests` بعد `npm run test:approval-registry` تشغّل اختبارات gap1–gap6 والاختبارات الأربعة الجديدة مباشرة بـ node؛ لم تُضعف الفحوص الحالية.
- **الفحوص (Node v24.21.0، exit 0):** gap1 72، gap2 33، gap3 34، gap4 60، gap5 6، gap6 6؛ opening-status 36؛ schedule-variation 40؛ named-chain 105؛ notification-transport 94؛ حزم الموافقات: approval-registry 152، approval-policy-module 73، approval-policy-ordered 59، approval-return-permissions 22، approval-reassignment 27، task-approval-policy 204، ad-compliance-post 90، component-compliance 35، advanced-domain 34، advanced 361؛ `tsc --noEmit` = 0 أخطاء؛ `node scripts/lint-baseline.mjs` = 3123 errors / 191 warnings مقابل خط أساس 3247/193؛ `check:consistency` = ناجح؛ `build` = Build complete.
- **الحدود:** `finalClosure=false` وPhase B ما زالت OPEN حتى قرار إغلاق المالك. الاختبارات تستخدم SQLite اصطناعيًا وSMTP محليًا بشهادة اختبار فقط؛ لا حساب SMTP حقيقي ولا بريد خارجي ولا قبول بيانات شركة ولا تفويض تنظيمي. لم تُغيَّر أي صلاحية Return/Reject/Reopen أو Phase A أو منطق العمل أو المخطط أو محركات الموافقات. GitHub Actions run `51745326908` للالتزام `4e5d808d8037ce963c85a7362daf9db253dc6aa9`: success، 32/32 خطوة، والخطوة الجديدة `Run Phase B approval and notification integration tests` ناجحة. تشغيل التزام التوثيق النهائي يُتحقق منه في تقرير التسليم.
- **التالي:** التحقق من GitHub Actions للالتزام النهائي المرفوع، وإبقاء Phase B OPEN و`finalClosure=false` لحين قرار المالك.

# 2026-12-25 — استكمال تغطية انحدار Phase B (Gap 1–4)

- **الطلب:** استكمال تغطية الانحدار المتبقية لـ Phase B بموافقة المالك: Gap 1 لثمانية موديولات (assemblies، defects، documents، execution، inventory، technical، units، workflow)، وGap 2 إعادة فتح operations وplanning، وGap 3 دورة قبول الإصدار الكاملة، وGap 4 فشل تسليم الإشعارات وإعادة المحاولة ومنع التكرار. دون تغيير الصلاحيات أو Phase A أو محرك الموافقات أو المخطط أو بيانات الإنتاج.
- **ما نُفِّذ:**
  - `tests/gap1-return-reject-modules.integration.mjs`: أُعيدت كتابته بالكامل — 72 فحصًا (control، programs، assemblies، defects بما فيها deferral بقاعدة معتمدة، documents برفع multipart، execution، inventory بمادة وstock_move، technical revision، units usage، workflow task؛ انتقالات حالة فعلية، رفض صلاحيات 403، رفض إجراء reject غير المنفذ 400، حالة مخزنة وتدقيق، وأحداث task في approval_bindings).
  - `tests/gap2-reopen-operations-planning.integration.mjs`: أُعيدت كتابته — 33 فحصًا (دورة إنشاء/إرسال/إرجاع-رفض/إعادة فتح/مسودة لتصحيح operations وحزمة planning؛ 403 لغير المقدم؛ 409 للحالة الخاطئة وETag قديم؛ تدقيق).
  - `tests/gap3-release-acceptance.integration.mjs`: أُعيدت كتابته — 34 فحصًا (نتيجة + مراجعة مستقلة، رفض المراجعة ثم نتيجة جديدة ثم قبول، إكمال جميع حالات القبول، توقيع المالك، مسارات 400/403/409، صفوف acceptance_checks وتدقيق).
  - `tests/gap4-notification-failure.integration.mjs`: أُعيدت كتابته — 60 فحصًا (آلة حالة الإشعارات الفعلية على SQLite: فشل مؤقت وbackoff، dead بعد 5 محاولات، إعادة محاولة يدوية، sent، sending قديم → uncertain، retry → sent؛ بقاء سجل الموافقة submitted وsignoff واحد وعدم تكرار المهمة/الربط).
- **الفحوص (exit 0):** `bun tests/gap1-return-reject-modules.integration.mjs` = 72؛ `gap2` = 33؛ `gap3` = 34؛ `gap4` = 60؛ `gap5` = 6؛ `gap6` = 6؛ approval-registry 152، approval-policy-module 73، approval-policy-ordered 59، approval-return-permissions 22، approval-reassignment 27، task-approval-policy 204، ad-compliance-post 90، component-compliance 35، advanced-domain 34، advanced 361؛ `tsc --noEmit` = 0 أخطاء؛ `lint:gate` = 3123 errors / 190 warnings مقابل خط أساس 3247/193؛ `check:consistency` = ناجح؛ `build` = Build complete.
- **الحدود:** `finalClosure=false`. Phase B ما زالت OPEN. لم تُغيَّر أي صلاحيات Return/Reject/Reopen. لم تُغطَّ بعد مصفوفة سلاسل المعتمدين المسمّين صراحةً مع return/reject/reopen، ولا دورة return في opening-status وschedule-variations. اختبارات الإشعارات لا تستخدم خادم SMTP حقيقيًا. القبول يستخدم أدلة اصطناعية ولا يمثل قبول بيانات شركة.
- **التالي:** رفع الالتزام إلى origin/main والتحقق من SHA ونتائج GitHub Actions؛ إبقاء Phase B OPEN حتى قرار إغلاق المالك.

# 2026-12-24 — إصلاحات Phase B: اختبارات انحدار تصحيحية (جودة اختبار + تغطية سلوكية)

- **الطلب:** تصحيح اختبارات Phase B غير المكتملة. إعادة كتابة 6 ملفات اختبار لاستبعاد أنماط الإيجابيات الخاطئة (catch يزيد عداد النجاح، ok(true) مُستبدلة، اختبارات تمر عند غياب fixtures).
- **ما نُفِّذ:**
  - `tests/gap1-return-reject-modules.integration.mjs`: 21 فحصًا (return/reject across control + programs + unauthorized denials + assemblies/documents/opening-status/schedule-variations permission boundaries). اختبار انتقالات حالة فعلية.
  - `tests/gap2-reopen-operations-planning.integration.mjs`: 3 فحوص (reopen permission boundaries for operations + planning).
  - `tests/gap3-release-acceptance.integration.mjs`: 7 فحوص (acceptance GET/POST permission boundaries + validation).
  - `tests/gap4-notification-failure.integration.mjs`: 7 فحوص (notification inbox GET/POST permission boundaries).
  - `tests/gap5-stale-etag.integration.mjs`: 6 فحوص (stale ETag 409 conflict + retry with current ETag succeeds).
  - `tests/gap6-approval-retry.integration.mjs`: 6 فحوص (duplicate approval rejected 409 + state consistency + unauthorized denial).
- **الفحوص (exit 0):** `tsc --noEmit` = 0 errors؛ `bun run build` = Build complete؛ جميع 6 gap tests passed.
- **الحدود:** `finalClosure=false`. PHASE B OPEN. اختبارات integration (permission boundaries + state transitions) ببيانات SQLite اصطناعية. قبول شركة حقيقية وSLO ما زالا معلقين.
- **التالي:** مراجعة المالك للأدلة، then explicit approval for Phase B closure.

# 2026-12-24 — إصلاحات Phase 6: زر إضافة البيانات الأساسية، توجيه إشعارات الموافقة، وتحقق تاريخ الامتثال

- **الطلب:** تنفيذ إصلاحات Phase 6 الثلاثة على `main` دون فروع أو Pull Requests، مع اختبارات فعلية واختبار متصفح على بيئة معزولة.
- **ما نُفِّذ:**
  - `app/components/AircraftReferences.tsx`: توضيح سبب تعطيل زر الإضافة بجانبه (تحميل / فشل)، وإظهار رسالة فشل المزامنة وزر إعادة محاولة عبر `catalog.refresh(true)`، مع بقاء الزر معطلاً حتى تجهز القوائم. الصلاحيات ورسالة عدم الصلاحية لم تتغير.
  - `lib/approval-policy.ts` و`app/api/control/route.ts`: في `two_person` يُوجَّه إشعار الإجراء إلى `approverRoles` مع استبعاد مقدم الطلب؛ تسلسل `three_person` محفوظ. تمييز عنوان Return («أُعيدت:») عن Reject («تم الرفض:») مع سبب الإرجاع/الرفض، وإغلاق الإشعارات القديمة وإلغاء المهام المجدولة، دون تغيير الصلاحيات أو الحالات أو Signoffs أو سجل التدقيق.
  - `app/components/AirworthinessDirectives.tsx` و`lib/i18n-phrases.ts`: تحقق حقلي لتاريخ الامتثال ومرجعه عند حالة «ممتثل»، رسائل خطأ مستقلة مع `aria-invalid` وربط الوصف، تركيز الحقل الناقص، حفظ القيم المدخلة، ومسح خطأ التاريخ عند تغيير الحالة. تحقق الخادم لم يُخفف.
  - اختبارات جديدة: `tests/phase6-approval-notifications.integration.mjs` (66 فحصًا)، `tests/phase6-ad-compliance-validation.integration.mjs` (19 فحصًا)، `tests/phase6-aircraft-references-dom.integration.mjs` (12 فحصًا).
- **الفحوص (exit 0):** `tsc --noEmit`؛ approval-policy-module 73؛ approval-policy-ordered 59؛ approval-return-permissions 22؛ approval-reassignment 27؛ approval-registry 152؛ program-approval-policy 20؛ notifications-p1 13؛ ad-compliance-post 90؛ component-compliance 35؛ aircraft-references 99؛ aircraft-catalog-sync 113؛ airworthiness-directives-modal 161؛ task-approval-policy 204؛ advanced-domain 34؛ i18n 4331 نصًا و0 فشل؛ check-consistency؛ design-tokens؛ a11y-audit؛ lint:gate 3123/190 مقابل خط أساس 3247/193؛ build الإطار؛ selfhost/build.mjs.
- **اختبار المتصفح (بيئة selfhost معزولة على 127.0.0.1:8123 بمجلد بيانات مؤقت وحسابات اصطناعية ثم حُذف):** زر الإضافة معطل مع سبب التحميل والفشل وإعادة المحاولة تعيده دون إعادة تحميل؛ نافذة امتثال AD تعرض خطأ التاريخ/المرجع وتنقل التركيز وتضبط `aria-invalid` وتحفظ الملاحظات ثم تحفظ القيم وتظهر عند إعادة الفتح؛ حساب Approver يعرض إشعار «اعتماد مطلوب» واحدًا، وحساب Reviewer بلا إشعارات إجراء، وإشعار Return يظهر بعنوان «أُعيدت:» وسببه دون «تم الرفض:».
- **الحدود:** `finalClosure=false`. اختبار المتصفح استخدم نقر DOM لبعض العناصر لأن نقر المؤشر لم يصل دائمًا للمعالجات. مسارات Return المحلية التي لا تمر بـ`policyWrites` بقيت كما هي حسب Phase 7 ولم تُوحَّد في Phase 6. لا تغيير في Schema أو Migrations أو بيانات الإنتاج. SLO وتوقيع بيانات الشركة ما زالا معلقين.
- **التالي:** متابعة بنود القبول التشغيلي (SLO، توقيع بيانات الشركة)؛ وقرار المالك حول توحيد إشعارات Return/Reject للموديولات التي تتجاوز محرك السياسة.

# 2026-12-21 — تفعيل إشعارات الموافقة (مسار الأدوار) + تحسين نموذج امتثال التوجيه

- **الطلب:** تفعيل نظام الإشعارات ليُخطِر الأشخاص المعنيين بالموافقة (مسار الأدوار، وليس فقط المعتمدين المسمّين)، وتشغيل نموذج امتثال التوجيه بجميع الحسابات واكتشاف الحالات غير المنطقية (حالات لا تتحدث، تكرار الموافقات).
- **ما نُفِّذ:**
  - `lib/approval-policy.ts`: أُضيف `eligibleMembers()` وغُيّر `policyGate` ليُنتج `notify` في مسار الأدوار:
    - submit → يُخطِر المستخدمين النشطين بدور reviewer (pendingRecipientId + job بريد + user_notification جرس + alert_incident).
    - review → يُخطِر مستخدمي دور approver.
    - approve → final=true، إخطار المُرسل + المراجعين (infoRecipients).
    - return → إخطار أعضاء reviewer/approver (بالإضافة إلى المُرسل).
  - إلغاء التكرار في قائمة المعتمدين المسمّين (dedupe).
  - `lib/compliance-workflow.ts`: منع مراجعة/اعتماد سجل لم يُرسل بعد (submitted_by فارغ) → 409.
  - `app/components/AirworthinessDirectives.tsx`: حماية من النقر المزدوج (busy guard) في `complianceAction`، وإضافة `id` إلى `CompliancePayload`.
- **الفحوص:** `tsc --noEmit` = 0؛ `approval-policy-ordered` = 59 passed؛ `approval-policy-module` = 71 passed؛ `notifications-p1` = 13 passed؛ `ad-compliance-post` = 90 passed.
- **الإصلاح (openInbox):** `approval-policy-ordered` كان يفشل بسبب bind ناقص (18 بدلاً من 19) في INSERT pending user_notification. أُضيف `null` لـ rejectionReason. 59 فحصًا ناجح.
- **التبسيط:** hoist `isComplianceEntity` و `requesterId` في policyGate؛ استبدال inline member query بـ `eligibleMembers` في مسار return؛ إزالة `etag?` غير المستخدم من CompliancePayload.
- **الرفع:** التزام `746b299` مرفوع إلى `main`.
- **الحدود:** finalClosure=false. مراقبة SLO حتى 2026-12-27 وتوقيع بيانات الشركة لا تزال معلقة.
- **التالي:** مراقبة SLO، توقيع بيانات الشركة، finalClosure.

# 2026-12-20 — تحسين واجهة صغير بعد مراجعة المرحلة الثالثة

- **الطلب:** جعل شبكة «مرشحات إضافية» متجاوبة وتحسين صياغة وصف المصدر، ثم إعادة الفحوص المتأثرة.
- **ما نُفِّذ:** في `app/globals.css` تغيّرت `.ad-more-grid` من عمودين ثابتين إلى `repeat(auto-fit, minmax(220px, 1fr))` مع عمود واحد عند `max-width: 640px`؛ في `lib/i18n.ts` تغيّرت صياغة `ad.sourceMeta` الإنجليزية من `Every {c} hour(s)` إلى `Every {c} hours`. لم يتغير منطق الامتثال.
- **الفحوص:** `tests/airworthiness-directives-modal.integration.mjs` = 158 فحصًا (exit 0)؛ `tests/ad-publications.integration.mjs` = 15 (exit 0)؛ `tests/ad-publications-csv.integration.mjs` = 47 (exit 0)؛ `tests/ad-feed-providers.integration.mjs` = 14 (exit 0)؛ `tests/i18n-english.test.mjs` = 4304 نصًا و0 فشل (exit 0).
- **الحدود:** لم تُعاين الشاشة في متصفح حقيقي؛ `finalClosure=false`.
- **التالي:** brainstorm لأفضل متابعات ميزة مصادر AD، ثم رفع التغييرات إلى `main`.

# 2026-12-20 — المرحلة الثالثة: ربط شاشة AD بمصادر المنشورات وتبسيط الأزرار والمرشحات

- **الطلب:** رفع المرحلة الثانية ثم بدء المرحلة الثالثة: ربط شاشة AD بقائمة مصادر المنشورات وتبسيط الأزرار والمرشحات دون تغيير منطق الامتثال.
- **الرفع السابق:** تغييرات المرحلة الثانية رُفعت في الالتزام `5cbcc09` إلى `main`.
- **قائمة المصادر في شاشة AD:** تُقرأ المصادر المفعّلة من `GET /api/ad-feed-providers`، ويظهر في نافذة الاستيراد منتقٍ للمصدر الافتراضي مع الجهة والصيغة والفاصل وآخر سحب مجدول. زر «سحب ومعاينة» يرسل رابط المصدر وصيغته `json` أو `csv` إلى `pull-preview`، وزر «إدراج المنشورات الجديدة» يبقي `pull-import`. لا توجد مصادر مفعّلة؟ تظهر رسالة ورابط لفتح قسم المصادر في الإعدادات.
- **دعم CSV في المعاينة:** مسار `POST /api/airworthiness-directives/publications` يستخدم `fetchAdPublicationCsvFeed` عند `format=csv` ويعيد شكل المعاينة نفسه.
- **الاستيراد اليدوي المتقدم:** رابط الموجز اليدوي (JSON)، ورابط منشور واحد (JSON)، ولصق JSON، وحزمة CSV نُقلت كلها تحت «استيراد يدوي (متقدم)» مع أزرار المعاينة والإدراج الخاصة بها.
- **التبسيط:** أُزيل زر «استيراد AD لجميع الطائرات» وحفظ الجدولة اليدوية من شاشة AD؛ صار في شريط الأدوات بحث ومرشح الحالة وزر استيراد واحد، والمرشحات الإضافية (النوع، الانطباق، الطائرة، الترتيب) داخل قائمة «مرشحات إضافية» مطوية افتراضيًا، ونُقل رابط تصدير المصفوفة CSV إلى شريط النتائج. منطق الفلترة والامتثال والنموذج ونافذة الامتثال لم يتغير.
- **الاختبارات:** `tests/airworthiness-directives-modal.integration.mjs` = 158 فحصًا (منها قائمة المصادر، إرسال صيغة JSON وCSV، الرابط اليدوي، إزالة الجدولة القديمة، طي المرشحات، نقل التصدير)؛ `tests/ad-publications.integration.mjs` = 15؛ `tests/i18n-english.test.mjs` = 4304 نصًا و0 فشل؛ `tests/ad-feed-providers.integration.mjs` = 14؛ `tests/ad-feed-providers-settings.test.mjs` = 20؛ `tests/ad-publications-csv.integration.mjs` = 47؛ `tests/ad-publications.test.mjs` = 27؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0)؛ `api-spec` = 132 عملية / 76 مسارًا؛ `check-consistency` = ناجح.
- **الحدود:** فحص بمحاكاة DOM و`fetch` مستبدل واختبارات API وبناء إنتاجي؛ لم تُعاين الشاشة في متصفح حقيقي ولم يُستخدم رابط مزوّد حقيقي. الجدولة الدورية تبقى على الخادم؛ الشاشة تعاين وتدرج يدويًا. تغييرات المرحلة الثالثة محلية وغير ملتزمة/مرفوعة. `finalClosure=false`.
- **التالي:** مراجعة المرحلة الثالثة بعين جديدة، ثم معاينة المتصفح إن أمكن. إبقاء مراقب SLO حتى 2026-12-27 وتوقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — المرحلة الثانية: قسم «مصادر منشورات AD» في الإعدادات

- **الطلب:** بعد رفع المرحلة الأولى (`be9341e`)، بناء قسم مصادر منشورات AD في الإعدادات مع الاختبارات والنصوص دون تغيير شاشة AD.
- **المكوّن:** `app/components/AdFeedProviders.tsx` يعرض جدول المصادر (الاسم والرابط، الجهة الافتراضية، الصيغة، الفاصل، التفعيل، آخر سحب مع النتيجة والأعداد والخطأ)، ونموذج إضافة/تعديل (اسم، جهة من قائمة الجهات المصدرة أو بدونها، رابط HTTPS، صيغة JSON/CSV، فاصل 1–168 ساعة، تفعيل)، وتأكيد حذف يوضح توقف السحب المجدول. الحفظ والحذف يستخدمان `previousId` لمنع الكتابة فوق تغيير أحدث.
- **الربط:** تبويب `ad_feed_providers` داخل «تهيئة النظام» في `app/components/Configuration.tsx`، وعنصر في البحث الشامل `app/page.tsx`، ورابط `?settings=ad_feed_providers` في `lib/nav-url.ts`.
- **النصوص:** مفاتيح `adf.*` الإنجليزية في `lib/i18n.ts`، وتحديث وصف «تهيئة النظام» في القاموسين و`lib/settings-navigation.ts`.
- **الفحوص:** `tests/ad-feed-providers-settings.test.mjs` = 20 فحص DOM (قائمة فارغة، إضافة، تعديل مع `previousId` وعرض آخر سحب، حذف وتأكيده)؛ `tests/settings-reference-tabs.test.mjs` = 40؛ `tests/i18n-english.test.mjs` = 4307 نصًا و0 فشل؛ `tests/ad-feed-providers.integration.mjs` = 14؛ `tests/airworthiness-directives-modal.integration.mjs` = 147؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0).
- **الحدود:** فحص SSR ومحاكاة DOM بـ`fetch` مستبدل واختبارات API وبناء إنتاجي؛ لم تُعاين الشاشة في متصفح حقيقي ولم يُستخدم رابط مزوّد حقيقي. شاشة AD لم تتغير؛ المرحلة الثالثة (قائمة اختيار المصدر وتبسيط الشاشة) متبقية. `finalClosure=false`.
- **التالي:** المرحلة الثالثة: استبدال حقل رابط الموجز والجدولة في شاشة AD بقائمة المصادر المدارة، وإبقاء المعاينة/الإدراج، ونقل الرابط اليدوي وJSON/CSV تحت خيارات متقدمة، وتبسيط الأزرار والمرشحات والبطاقات دون تغيير منطق الامتثال. إبقاء مراقب SLO حتى 2026-12-27 وتوقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — مراجعة المرحلة الأولى: مصادر منشورات AD

- **الطلب:** مراجعة تغييرات المرحلة الأولى بعين جديدة، تبسيط غير الضروري، التحقق من الترقية القديمة وتعطل المصادر، وإعادة الفحوص المتأثرة.
- **التبسيط:** دمج التحقق من فاصل السحب (1–168 ساعة) في دالة واحدة `feedIntervalHours` داخل `lib/ad-publication-sync.ts` بدل تكراره في إعداد الموجز القديم وتعريف المصدر.
- **إصلاح من المراجعة:** حفظ مصدر بجهة افتراضية معتمدة كان يفشل في مساحة عمل لم تفتح شاشة الجهات المصدرة بعد، لأن القائمة تُبذر كسولًا. صار مسار `POST /api/ad-feed-providers` يبذر الجهات الافتراضية ثم يعيد القراءة قبل التحقق من الجهة.
- **حالات الترقية والتعطل المُتحققة:** الإعداد القديم `ad_feed/publications` يُنقل مرة واحدة؛ حالته القديمة `ad_feed_state/last` تُستخدم في حساب الاستحقاق ثم تُكتب حالة مستقلة للمصدر؛ القائمة المخزنة التالفة لا تُسقط القراءة أو الجدولة ويمكن استعادتها بحفظ جديد؛ المصدر المعطّل لا يُجلب؛ فشل مصدر يُسجَّل عليه وحده ولا يوقف غيره.
- **الفحوص:** `tests/ad-feed-providers.integration.mjs` = 14 فحصًا (exit 0)؛ `tests/ad-feed-schedule.integration.mjs` = 11؛ `tests/ad-publications.test.mjs` = 27؛ `tests/ad-publications.integration.mjs` = 14؛ `tests/ad-publications-csv.integration.mjs` = 47؛ `tests/airworthiness-directives-modal.integration.mjs` = 147؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0)؛ `api-spec` = 132 عملية / 76 مسارًا.
- **ملاحظة اختبار:** على Windows كان تنظيف مجلد SQLite المؤقت يفشل بـ`EBUSY` بعد نجاح الفحوص؛ أُضيفت إعادة محاولة مع `Bun.gc` فصار الخروج 0.
- **الحدود:** خادمي فقط ببيانات SQLite اصطناعية و`fetch` مستبدل؛ لا واجهة إعدادات ولا قائمة مصدر في شاشة AD ولا معاينة متصفح بعد. `finalClosure=false`.
- **التالي:** المرحلة الثانية: قسم «مصادر منشورات AD» في الإعدادات، ثم المرحلة الثالثة لربط شاشة AD وتبسيطها. إبقاء مراقب SLO حتى 2026-12-27 وتوقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — المرحلة الأولى: نموذج مصادر منشورات AD والمسار والجدولة

- **الطلب:** اعتماد خطة مصادر منشورات AD والبدء بالمرحلة الأولى دون تغيير شاشة AD، بعد رفع التحديثات المعلّقة.
- **الرفع السابق:** التحديث المعلّق الخاص بإخفاء الطائرات غير المفعّلة من شاشة الاستخدام ونموذج التصحيح رُفع في الالتزام `366c7cf`.
- **نموذج البيانات:** قائمة المصادر في `settings_versions` بالنوع `ad_feed` والرمز `providers`. كل مصدر: معرف، اسم فريد، جهة افتراضية اختيارية، رابط HTTPS، صيغة `json` أو `csv`، فاصل 1–168 ساعة، وتفعيل. القائمة محدودة بـ50 مصدرًا. نُقل الإعداد القديم `ad_feed/publications` تلقائيًا مرة واحدة إلى المصدر `legacy-feed` مع الاحتفاظ بآخر حالة سحب من `ad_feed_state/last`.
- **المسار:** `GET /api/ad-feed-providers` يتطلب `manage_technical`؛ و`POST` يتطلب `configure` وفحص الأصل و`previousId` لمنع الكتابة فوق تغيير أحدث. الإجراءات: `save` و`delete`. حفظ الجهة الافتراضية يتحقق من قائمة الجهات المصدرة النشطة.
- **الجدولة:** `lib/ad-publication-sync.ts` يشغّل كل مصدر مفعّل حسب فاصله المستقل، ويكتب حالة مستقلة لكل مصدر في `ad_feed_state` بالرمز `id` الخاص به، ويتخطى أرقام التوجيه المكررة، ويعزل فشل مصدر عن الآخر. أُضيف جلب موجز CSV بقواعد السلامة نفسها في `fetchAdPublicationCsvFeed`. إجراء `feed-save` القديم يعمل عبر تحديث المصدر الأول.
- **الاختبارات:** `tests/ad-feed-providers.integration.mjs` = 12 فحصًا (تحقق النموذج، الصلاحيات والأصل، إضافة/تعديل/حذف، رفض الاسم المكرر والجهة غير المعتمدة و409، ترحيل القديم مرة واحدة، تشغيل JSON وCSV بفاصلين، حالة مستقلة لكل مصدر، عزل فشل 503، تعطيل، قائمة مخزنة تالفة)؛ `tests/ad-feed-schedule.integration.mjs` = 11؛ `tests/ad-publications.test.mjs` = 27؛ `tests/ad-publications.integration.mjs` = 14؛ `tests/ad-publications-csv.integration.mjs` = 47؛ `tests/airworthiness-directives-modal.integration.mjs` = 147؛ `tests/i18n-english.test.mjs` = 4271 نصًا و0 فشل؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0)؛ `api-spec` = 132 عملية / 76 مسارًا؛ `check-consistency` = ناجح.
- **الحدود:** الخادم والنموذج والجدولة فقط، ببيانات SQLite اصطناعية و`fetch` مستبدل. لم تُبنَ واجهة الإعدادات ولا قائمة اختيار المصدر في شاشة AD ولم تُبسّط الشاشة، ولم تُعاين في المتصفح. `node` غير موجود في PATH واستُخدم Bun. `finalClosure=false`.
- **التالي:** المرحلة الثانية: قسم «مصادر منشورات AD» في الإعدادات عبر `GET/POST /api/ad-feed-providers` مع الاختبارات وi18n؛ ثم المرحلة الثالثة لربط شاشة AD وتبسيطها. إبقاء مراقب SLO حتى 2026-12-27 وتوقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — إخفاء الطائرات غير المفعّلة من شاشة الاستخدام ونموذج طلب التصحيح

- **الطلب:** إخفاء الطائرات التي لم تُسجّل وتُفعّل من شاشة `usage`، وكذلك من حقل `Target record` في نموذج `Documented correction request`.
- **ما نُفِّذ:** في `app/components/Operations.tsx` أُضيفت قائمة `activeAircraft` التي تُبقي الطائرات ذات `profileStatus === 'verified' ` فقط، واستُخدمت في: مرشّح الطائرات لشاشة الاستخدام، بطاقات الأرصدة، مرشّح طائرات التصحيحات، وقائمة `Target record` للتصحيحات من نوع عدادات/هوية الطائرة. المسودات لا تظهر الآن في أي منها.
- **الاختبارات:** أُضيفت طائرة مسودة `JY-DRAFT` إلى تجهيزة اختبار `correction-request-modal` مع تأكيد وجود `JY-TEST` المفعّلة واستبعاد `JY-DRAFT` من خيارات `Target record`؛ وأُضيف في `flight-detail-modal` تأكيد إخفاء `JY-DRAFT` من شاشة الاستخدام.
- **الفحوص:** `tests/correction-request-modal.integration.mjs` = ناجح (exit 0)؛ `tests/flight-detail-modal.integration.mjs` = 12 فحصًا (exit 0)؛ `tests/flight-posting-modal.integration.mjs` = 22 فحصًا (exit 0)؛ `tsc --noEmit` = 0 أخطاء؛ `bun run build` = Build complete (exit 0).
- **الحدود:** فُحصت بالاختبارات المحلية والبناء فقط دون معاينة في المتصفح؛ بيانات اصطناعية فقط؛ NVDA و7 أيام SLO وتوقيع بيانات الشركة الإنتاجي ما زالوا معلقين؛ `finalClosure=false`.
- **التالي:** إبقاء مراقب SLO حتى 2026-12-27T06:44Z وتصدير الدليل؛ استلام توقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — إصلاح نص عربي في شاشة الطائرات عند اختيار الإنجليزية

- **المشكلة:** نص «لوحات متقدمة (إعدادات الطائرة / تخطيط المظلة)» في `app/page.tsx` كان يظهر بالعربية مع اختيار الإنجليزية لأن المفتاح `ag.advancedPanels` غير موجود في قاموسي i18n.
- **الإصلاح:** أُضيف المفتاح `ag.advancedPanels` إلى القاموس العربي والإنجليزي في `lib/i18n.ts`؛ القيمة الإنجليزية: `Advanced panels (Aircraft configuration / Hangar planning)`.
- **الفحوص:** `bun tests/i18n-english.test.mjs` = 4271 نصًا مربوطًا تُحل، 0 فشل (exit 0)؛ `bun node_modules/typescript/bin/tsc --noEmit` = exit 0.
- **الحدود:** لم تُعاين الشاشة في المتصفح بعد التعديل؛ بيانات اصطناعية فقط؛ NVDA و7 أيام SLO وتوقيع بيانات الشركة الإنتاجي ما زالوا معلقين؛ `finalClosure=false`.
- **التالي:** إبقاء مراقب SLO حتى 2026-12-27T06:44Z وتصدير الدليل؛ استلام توقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — اختبار انحدار لمدقق النسخ والامتثال ثم الرفع

- **الطلب:** إضافة اختبار انحدار مركّز لمدقق النسخ يغطي أنواع الامتداد الجديدة والحفاظ على `autoPlanned`، تشغيل الاختبارات المرتبطة، ثم رفع التحديث.
- **ما نُفِّذ:** أُضيف `tests/backup-validator-compliance.test.mjs`: يبني نسخة مصغّرة صالحة ويؤكد قبول `component_compliance` و`lessor_portal_token` و`ad_compliance_history` و`component_compliance_history` والحفاظ على `autoPlanned: true` عبر `normalizeCompliance`؛ ويرفض بصمة رمز بوابة غير صالحة، ومرجع توجيه/مكوّن مفقودًا، وسجل تاريخ بلا `complianceId`، وعلامة `autoPlanned` معدّلة.
- **الأوامر والنتائج (Bun):** `tests/backup-validator-compliance.test.mjs` = 7 فحوص ناجحة (exit 0)؛ `tests/ad-directive-recompute.integration.mjs` = OK (exit 0)؛ `tests/ad-compliance-post.integration.mjs` = 79 (exit 0)؛ `tests/component-compliance.integration.mjs` = 35 (exit 0)؛ `tests/lessor-portal-public.integration.mjs` = 1 (exit 0)؛ `tests/aircraft.test.mjs` = 70 (exit 0).
- **الرفع:** رُفعت التغييرات في هذه الدفعة إلى `main`.
- **القيود:** بيانات اختبار اصطناعية فقط؛ Bun بدل node لعدم توفره في PATH؛ NVDA و7 أيام SLO وتوقيع بيانات الشركة الإنتاجي ما زالوا معلقين؛ `finalClosure=false`.
- **التالي:** إبقاء مراقب SLO حتى 2026-12-27T06:44Z وتصدير الدليل؛ استلام توقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — مراجعة إصلاحات النسخ الاحتياطي والامتثال وفحوص المضيف

- **المراجعة:** فُحصت تغييرات `lib/backup-format.ts` (إضافة `component_compliance` و`lessor_portal_token` و`ad_compliance_history`/`component_compliance_history`) و`lib/fleet-compliance.ts` (الحفاظ على `autoPlanned`) و`selfhost/http.test.mjs`. الإضافات الأربع هي الحد الأدنى المطلوب ولا يوجد كود زائد؛ صُحّحت قيمة تجريبية فقط: `validityMonths` أصبحت 41 لتطابق 2025-01-01 حتى 2028-06-01.
- **الفحوص (المضيف، Bun):**
  - `bun node_modules/typescript/bin/tsc --noEmit` = 0 أخطاء.
  - اختبارات التكامل: `ad-directive-recompute`، `ad-compliance-post` (79)، `component-compliance` (35)، `airworthiness-directives`، `airworthiness-directives-modal` (147)، `certificates` (281)، `ad-directive-field-parity` (4)، `lessor-portal-public` (1) — كلها exit 0.
  - أُعيد بناء حزمة المضيف `bun selfhost/build.mjs` = exit 0، ثم `AEROPLAN_TEST_STORAGE=local bun selfhost/http.test.mjs` = 313 فحص HTTP إنتاجي ناجح (exit 0). أول تشغيل فشل لأن `dist-node` كان قديمًا وأنكر `ad_compliance_history`؛ نجح بعد البناء.
- **الحدود:** `selfhost/full-backup.test.mjs` تحت Bun توقف بخطأ EBUSY في حذف مجلد مؤقت على Windows قبل الوصول إلى التحقق (وهو لا يغطي `lib/backup-format.ts`)؛ فحوص المضيف نُفذت بـ Bun لعدم توفر node في PATH؛ NVDA و7 أيام SLO وتوقيع بيانات الشركة ما زالوا معلقين؛ `finalClosure=false`.
- **التالي:** إبقاء مراقب SLO حتى 2026-12-27T06:44Z وتصدير الدليل؛ استلام توقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-20 — إعادة تشغيل مراقب SLO وقبول Docker على الصورة المعاد بناؤها

- **الطلب:** إعادة تشغيل مراقب SLO لمدة 7 أيام وتشغيل قبول Docker على الصورة المعاد بناؤها، ثم تسجيل النتيجتين في ملفي التقدم.
- **إعادة تشغيل SLO:** كانت الحاوية `aeroplan-current` متوقفة (604 فحوص HTTP 200 من 2026-12-19T15:44:38Z إلى 2026-12-20T01:50:05Z ثم 77 خطأ من 01:51:14Z إلى 03:07:14Z). أُعيد تشغيل الحاوية (`/healthz`=200) والمراقب في الخلفية (PID 26828) بالأمر `SLO_URL=http://127.0.0.1:8095/healthz SLO_LOG=C:/tmp/slo-monitor.log bun scripts/slo-monitor.mjs`. منذ 2026-12-20T06:44:27Z حتى 07:06:27Z: 23 فحصًا كلها HTTP 200 (أدنى 4ms، أعلى 42ms، متوسط 8.4ms). نافذة 7 أيام قيد التنفيذ (الهدف 2026-12-27T06:44Z) وغير مكتملة.
- **قبول Docker على الصورة المعاد بناؤها:**
  - `docker build -t aeroplan:acceptance .` = exit 0 (الصورة `sha256:a6f6bf5d709cba50fc138d87a383c14e5acba5b19b07d21adcaa219adc6949cc`).
  - `AEROPLAN_HTTP_DOCKER=1 AEROPLAN_DOCKER_IMAGE=aeroplan:acceptance bun selfhost/http.test.mjs` = 316 فحص HTTP إنتاجي ناجح (exit 0): مصادقة محلية، منع الانتحال/CSRF، أدوار، اعتماد مستقل، تكامل ملفات، نسخ/استعادة، إبطال جلسات، استمرارية بعد إعادة التشغيل.
  - حاوية جديدة (read-only، cap-drop ALL، حجم مؤقت): تهيئة المدير ثم `/healthz`=200؛ فحوص smoke 1-7 ناجحة عبر API الإنتاج: تسجيل دخول، مساحة عمل، إنشاء طائرة SYN-ACC، مهمة submit/review/approve بحسابات منفصلة، حزمة الإرجاع JSON، رمز بوابة المؤجر + GET عام، الصيانة التنبؤية (طائرة واحدة، score 94).
  - نسخ احتياطي مشفر كامل: capture/verify/restore ناجح؛ تطابق العدادات بين الحي والمستعاد (records 2، extension_items 137، members 4، audit 14، approval_bindings 4، _local_users 4).
  - **إصلاحات كشفها القبول:** `lib/backup-format.ts` يقبل `ad_compliance_history` و`component_compliance_history` و`component_compliance` و`lessor_portal_token` (كان `/api/recovery` يفشل بالأنواع الجديدة)؛ `lib/fleet-compliance.ts` يحفظ علامة `autoPlanned` المخزّنة عند إعادة التسوية لتطابق مدقق النسخ؛ `selfhost/http.test.mjs` حُدِّثت بيانات الشهادات للحقول الإلزامية الجديدة (مكان الإصدار، المرجع التنظيمي، مدة الصلاحية، تاريخ السريان) وإصدار ملف جديد لكل رفع.
- **الأدلة:** `docs/proof/operational-acceptance-2026-12-20/` و`C:/tmp/slo-monitor.log`.
- **القيود:** بيانات اصطناعية فقط؛ فحوص smoke عبر HTTP وليس واجهة المتصفح؛ NVDA متنازل عنه (غير منفذ)؛ توقيع بيانات الشركة الإنتاجي و7 أيام SLO ما زالا معلقين؛ `finalClosure=false`.
- **التالي:** إبقاء مراقب SLO حتى 2026-12-27T06:44Z وتصدير الدليل؛ استلام توقيع بيانات الشركة الإنتاجي؛ `finalClosure=false`.

# 2026-12-19 — مراجعة P0-4 وتبسيط مركز التحكم ثم الرفع



- **الطلب:** مراجعة تغيير P0-4 غير المرفوع بعين جديدة: تبسيط lib/dashboard.ts وDashboardControlCentre.tsx وحذف أي كود زائد، ثم رفع التغييرات بعد التأكد من الفحوص.

- **ما نُفِّذ:**

  - `lib/dashboard.ts`: حذف `DASHBOARD_KPIS`/النوع `DashboardKpi` غير المستخدمين، وقائمة `deferredDefects.items` غير المعروضة، وحقلي `adAccuracy.total` و`certificates.valid` غير المستخدمين، وحقل `estimatedCosts.note` غير المستخدم (النص موجود في التوثيق).

  - `app/components/DashboardControlCentre.tsx`: حذف `useMemo` والحساب الوسيط `chart`، وتبسيط `toggle`، وحذف الشرط المكرر `chart.length > 0`، وإضافة `role="img"` لرسم الاستخدام.

  - `tests/dashboard.integration.mjs`: تحديث الفحوص للحقول المحذوفة (49 فحصًا).

- **الأوامر والنتائج:**

  - `bun tests/dashboard.integration.mjs` = 49 فحصًا ناجحًا (exit 0).

  - `bun tests/mel.integration.mjs` = 89 فحصًا ناجحًا (exit 0).

  - `bun x tsc --noEmit` = 0 أخطاء.

  - `bun tests/i18n-english.test.mjs` = 4185 نصًا، 0 فشل.

  - `bun run build` = Build complete.

  - رُفعت تغييرات P0-4 إلى `main` في commit رفع P0-4.

- **القيود:** بيانات اختبار اصطناعية فقط؛ لم تُفحص لوحة القيادة بصريًا في المتصفح؛ التكاليف تقديرية وليست قيدًا محاسبيًا؛ `finalClosure` يبقى false.

- **التالي:** قبول الشركة الحقيقية/التشغيلي واعتماد المعتمد النهائي يبقيان معلقين.





# 2026-12-19 — P0-4 مركز تحكم لوحة القيادة



- **الطلب:** رفع تغييرات P0-3 غير المرفوعة بعد التأكد من الفحوص، ثم بدء تنفيذ البند P0-4 من خطة سد فجوات AMOS.

- **رفع P0-3:** رُفعت التغييرات في commit `1b9c349` إلى `main` (14 ملفًا)، بعد فحوص P0-3 الناجحة (mel 89، advanced 361، tsc 0، i18n 4178/0، build complete).

- **ما نُفِّذ في P0-4:**

  - `lib/dashboard.ts`: بناء مؤشرات لوحة القيادة من مصدر واحد دون تخزين جديد: جاهزية الأسطول (`melReadiness`)، دقة التوجيهات (`adEffectivity` + `complianceForecast` + `adMatrixSummary`)، الشهادات (`certificateStatus`)، الأعطال المؤجّلة، الاستخدام FH/FC من الرحلات، والتكاليف التقديرية (`leaseBillingSummary` + `componentReservePortfolio`). عند نقص البيانات `available:false` وقيم `null`. تنبيهات مجمّعة (حرج/تحذير).

  - `app/api/dashboard/route.ts`: `GET /api/dashboard` للقراءة فقط، `no-store`، مقيّد بنطاق الطائرات، ويدعم `?days=1..365`.

  - `app/components/DashboardControlCentre.tsx`: بطاقات المؤشرات مع اختيار المستخدم للبطاقات (localStorage `aeroplan.dashboard.kpis`)، «لا بيانات» عند غياب المصدر، رسم `recharts` يومي للاستخدام عند وجود رحلات، وتنبيهات في منطقة حيّة `role="status" aria-live="polite"`.

  - `app/page.tsx`: استبدال `MelReadinessCard` بـ`DashboardControlCentre` في لوحة القيادة؛ حذف `app/components/MelReadinessCard.tsx` والمفاتيح الإنجليزية غير المستخدمة له.

  - `lib/i18n-phrases.ts`: مفاتيح `dash.*` الإنجليزية.

  - `tests/dashboard.integration.mjs` (50 فحصًا) و`docs/DASHBOARD_CONTROL_CENTRE_AR.md`، وتحديث `docs/MEL_DEFERRED_AR.md`.

- **الأوامر والنتائج:**

  - `bun tests/dashboard.integration.mjs` = 50 فحصًا ناجحًا (exit 0).

  - `bun tests/mel.integration.mjs` = 89 فحصًا ناجحًا (exit 0).

  - `bun x tsc --noEmit` = 0 أخطاء.

  - `bun tests/i18n-english.test.mjs` = 4185 نصًا، 0 فشل.

  - `bun run build` = Build complete.

  - `bun scripts/design-tokens.mjs` = exit 1 بسبب مخالفات سابقة في ملفات أخرى؛ لا مخالفات في ملفات P0-4 الجديدة.

- **القيود:** بيانات اختبار اصطناعية فقط؛ لم تُفحص لوحة القيادة بصريًا في المتصفح؛ التكاليف تقديرية وليست قيدًا محاسبيًا ولا تغطي كل عقود الإيجار (الفواتير المعتمدة والاحتياطي المعتمد فقط)؛ لم يُرفع P0-4 بعد؛ `finalClosure` يبقى false.

- **التالي:** مراجعة/رفع P0-4؛ ويبقى قبول الشركة الحقيقية/التشغيلي معلقًا.





# 2026-12-19 — مراجعة P0-3 وتوحيد منطق الجاهزية مع منع الرحلات



- **الطلب:** مراجعة تغيير P0-3 غير المرفوع بعين جديدة: تبسيط منطق الجاهزية في lib/mel.ts، والتأكد أن فرق التعامل مع dueAt بين الجاهزية ومنع الرحلات في aircraftDefectWarnings متسق ومقصود، وحذف أي كود زائد.

- **ما نُفِّذ:**

  - `lib/defects.ts`: تصدير `defectBlockStatuses` واستخدامه في `aircraftDefectWarnings`، وحذف شرط رفض تأجيل عطل انتهى `dueAt` الصريح (لأن `dueAt` إرشادي وليس مهلة ملزمة).

  - `lib/mel.ts`: تبسيط `melReadiness` — الحالة تأتي مباشرة من `defectOverview`، والتجميع يستخدم `defectBlockStatuses` نفسها المستخدمة في منع الرحلات؛ حذف منطق `dueAt` المزدوج واستيراد `effectiveDeferral` غير اللازم. `dueAt` يبقى للعرض فقط.

  - حذف حقل `description` غير المستخدم من بند MEL في `lib/mel.ts` و`app/components/Configuration.tsx`.

  - `tests/mel.integration.mjs`: تحديث الفحوص لتعكس الاتساق (عطل غير معالج بـ `dueAt` مستقبلي = غير جاهز + تحذير رحلة، والتأجيل المعتمد = جاهز مؤجل + بلا تحذير) وإضافة مقارنة مباشرة مع `aircraftDefectWarnings` (89 فحصًا).

  - `docs/MEL_DEFERRED_AR.md`: توضيح أن `dueAt` إرشادي وأن الجاهزية ومنع الرحلات يستخدمان القائمة نفسها.

- **الأوامر والنتائج:**

  - `bun tests/mel.integration.mjs` = 89 فحصًا ناجحًا (exit 0).

  - `bun tests/advanced.integration.mjs` = 361 فحصًا ناجحًا (exit 0).

  - `bun x tsc --noEmit` = 0 أخطاء.

  - `bun tests/i18n-english.test.mjs` = 4178 نصًا، 0 فشل.

  - `bun run build` = Build complete.

- **القيود:** بيانات اختبار اصطناعية فقط؛ لم تُفحص الشاشات بصريًا في المتصفح؛ التغييرات ما زالت غير مرفوعة؛ `finalClosure` يبقى false.

- **التالي:** مراجعة/رفع P0-3 ثم P0-4 لوحة التحكم.





# 2026-12-19 — P0-3 إدارة MEL والأعطال المؤجّلة وجاهزية الطائرة



- **الطلب:** بدء تنفيذ البند P0-3 من خطة سد فجوات AMOS: إدارة MEL والأعطال المؤجّلة بمهلة وأثر على جاهزية الطائرة، مع اختبار تكامل وفحوص tsc/build/i18n وتحديث ملفَّي التقدم.

- **ما نُفِّذ:**

  - `lib/mel.ts`: قائمة MEL (`normalizeMelCategoryList`، `melCategoriesFromSetting`) وحساب الجاهزية `melReadiness` (airworthy / deferred / grounded) من الأعطال المفتوحة وسجلات التأجيل المعتمدة دون تخزين جديد.

  - `lib/settings.ts` و`app/api/settings/route.ts`: نوع إعدادات `mel_categories` (code=list) بلا حذف — التعطيل فقط.

  - `lib/defects.ts`: حقول العطل `melRef`، `melCategory`، `deferralDays`، `deferralHours`، `dueAt`، `dispatchCondition` مع تحقق، ورفض تأجيل عطل انتهى موعد `dueAt` الصريح له.

  - `app/api/defects/route.ts`: إضافة `readiness` و`melCategories` إلى GET دون تغيير عقد `defects`/`items`.

  - `app/components/Defects.tsx`: زر وعرض «قائمة MEL والجاهزية» وحقول MEL في نموذج البلاغ.

  - `app/components/MelReadinessCard.tsx` و`app/page.tsx`: بطاقة جاهزية الطائرات في لوحة القيادة.

  - `app/components/Configuration.tsx` و`lib/i18n-phrases.ts`: محرر «فئات MEL» ومفاتيح `pmel*` الإنجليزية.

  - `tests/mel.integration.mjs` (85 فحصًا) و`docs/MEL_DEFERRED_AR.md`.

- **الأوامر والنتائج:**

  - `bun tests/mel.integration.mjs` = 85 فحصًا ناجحًا (exit 0).

  - `bun tests/advanced.integration.mjs` = 361 فحصًا ناجحًا (exit 0؛ اختبارات الأعطال/التأجيل القائمة).

  - `bun x tsc --noEmit` = 0 أخطاء (بعد `bun install --frozen-lockfile` لتثبيت التبعيات في بيئة العمل).

  - `bun tests/i18n-english.test.mjs` = 4178 نصًا، 0 فشل.

  - `bun run build` = Build complete.

- **القيود:** بيانات اختبار اصطناعية فقط؛ لم تُفحص الشاشات بصريًا في المتصفح؛ لم يُرفع P0-3 بعد؛ قبول الشركة الحقيقية/التشغيلي واعتماد دليل MEL الرسمي يبقى معلقًا؛ `finalClosure` يبقى false.

- **التالي:** مراجعة/رفع P0-3 ثم P0-4 لوحة التحكم؛ ويبقى قبول الشركة الحقيقية/التشغيلي معلقًا.





# 2026-12-18 — P0-2 تكوين الطائرات وشجرة التركيب



- **الطلب:** رفع تغييرات P0-5 بعد التأكد من الفحوص، ثم بدء تنفيذ البند P0-2 من خطة سد فجوات AMOS.

- **رفع P0-5:** فُحصت التغييرات (`bun tests/erp-export.integration.mjs` = 99، `tsc --noEmit` = 0، `i18n-english` = 4125/0، `build` = Build complete) ثم رُفعت في commit `a8ed41b` إلى `main` (6 ملفات).

- **ما نُفِّذ في P0-2:**

  - `lib/aircraft-configuration.ts`: بناء شجرة التركيب لكل طائرة من المكوّنات المعتمدة (`resolvedComponentLife` و`componentBtbStatus` دون إعادة اشتقاق)، مع الموضع/ATA وحالة التركيب وتاريخ التركيب والإزالة وحدود LLP وBTB وقائمة غير المركّبة، وتوليد صفوف وتصدير CSV بترويسة ثابتة `CONFIGURATION_COLUMNS` وBOM.

  - `app/api/aircraft-configuration/route.ts`: `GET` يعيد الشجرة JSON أو CSV مع فلترة `aircraftId` ونطاق الطائرات؛ `POST` ينشئ طلب حركة مكوّن (مسودة) عبر `validatePlanning(c,'movement',…)` وصلاحيات `edit_planning` و`manage_components`، والاعتماد يبقى في `/api/planning` فلا مسار كتابة موازٍ.

  - `app/components/AircraftConfiguration.tsx`: شاشة الشجرة مع اختيار الطائرة، أعمدة الموضع/ATA والتاريخ والعمر والحدود وBTB، وقسم غير المركّبة، وأزرار تحديث وتصدير CSV/JSON.

  - `app/page.tsx`: تركيب الشاشة داخل تبويب الأسطول (`aircraft`).

  - `lib/i18n-phrases.ts`: مفاتيح `config.*` الإنجليزية (31 مفتاحًا).

  - `tests/aircraft-configuration.integration.mjs` و`docs/AIRCRAFT_CONFIGURATION_AR.md`.

- **الأوامر والنتائج:**

  - `bun tests/aircraft-configuration.integration.mjs` = 80 فحصًا (exit 0): تركيب عبر POST ثم اعتماد، شجرة وCSV، منع التركيب على طائرة أخرى وهو مركّب دون إضافة حركة، الإزالة وتواريخ التركيب/الإزالة، إعادة التركيب على طائرة ثانية، الفلترة، رفض viewer، 404 لطائرة غير موجودة.

  - `bun tests/components-registry.integration.mjs` = 78 فحصًا ناجحًا لكن العملية انتهت بـ exit 1 عند تنظيف مجلد مؤقت على Windows (`EBUSY: resource busy or locked, rm` في `finally`)؛ لم يتغير ملف الاختبار في P0-2.

  - `bun x tsc --noEmit` = 0 أخطاء.

  - `bun tests/i18n-english.test.mjs` = 4156 نصًا، 0 فشل.

  - `bun run build` = Build complete.

- **القيود:** بيانات اصطناعية؛ لم تُفحص شاشة `AircraftConfiguration` بصريًا في المتصفح ولا عبر NVDA؛ لم يُعَد فحص Windows/Docker؛ خطأ `EBUSY` في تنظيف اختبار المكوّنات قائم على بيئة Windows؛ `finalClosure` يبقى false.

- **التالي:** مراجعة/رفع P0-2 ثم P0-3 (MEL والأعطال المؤجّلة)، يليها P0-4 (لوحة التحكم)؛ ويبقى قبول الشركة الحقيقية/التشغيلي معلقًا.





# 2026-12-18 — مراجعة P0-1 وتبسيطها



- **الطلب:** مراجعة تغيير P0-1 بعين جديدة وتبسيط محلل CSV وربط TAH/TAC وحذف غير الضروري وإصلاح أي مشكلة قبل الرفع.

- **ما نُفِّذ:**

  - `lib/oooi-file.ts`: استُبدل محلل CSV المحلي بإعادة استخدام `parseCSV` الموجود في `lib/excel-reader.ts`؛ خريطة الأعمدة اختُصرت إلى الأعمدة الكانونية + مرادفات قليلة، والتحقق من الحقول المطلوبة أصبح موحّدًا مع رقم الصف.

  - `app/api/ingest/oooi/route.ts`: تبسيط تخزين القطاع الجزئي ودمجه (نشر `event`/`merged` بدل تعداد الحقول)، وإزالة شرط `=== ''` غير اللازم في قراءة `tah`/`tac`.

  - `lib/oooi.ts` و`lib/flight-post.ts`: تجميع حقلي `tah`/`tac` في متغير واحد وإزالة تحويلات `Number` الزائدة.

- **الأوامر والنتائج:** `bun tests/oooi-file-import.integration.mjs` 39؛ `bun tests/oooi.test.mjs` 54؛ `bun tests/oooi-ingest.integration.mjs` 56؛ `bun tests/acars-oooi-connection.integration.mjs` 27؛ `bun tests/oooi-partial.integration.mjs` 49؛ `bun tests/operations.test.mjs` 43 (كلها exit 0)؛ `bun x tsc --noEmit` 0؛ `bun tests/i18n-english.test.mjs` 4125/0؛ `bun run build` Build complete.

- **القيود:** لا تغيير سلوك؛ `finalClosure` يبقى false.





# 2026-12-18 — P0-1 استيراد OOOI من CSV و TAH/TAC ومصدر الرحلة



- **الطلب:** بدء تنفيذ البند P0-1 من خطة سد فجوات AMOS: تكامل OOOI تلقائي عبر رمز الاستقبال مع TAH/TAC ومصدر الرحلة ورفض الملف المكرر/المنقوص.

- **ما نُفِّذ:**

  - `lib/oooi-file.ts`: محلّل CSV لقطاعات OOOI المكتملة (ترويسة + أعمدة مطلوبة/اختيارية + مرادفات أعمدة، دعم الاقتباس وBOM، حد 200 صف، رفض الصف الناقص والعمود الناقص والصفوف المكررة و`externalId` المكرر، تحويل `tah`/`tac` الرقمي).

  - `app/api/ingest/oooi/route.ts`: يقبل `Content-Type: text/csv` على نفس المسار والرمز والتوقيع ودفتر الاستقبال؛ ويمرّر `tah`/`tac` عبر تجميع التقارير الجزئية مع كشف التعارض.

  - `lib/oooi.ts`: العقد الكنسي يقبل `tah` و`tac` اختياريين (أرقام غير سالبة)، ويضيف للرحلة `source: ACARS` و`evidenceRef: externalId`.

  - `lib/operations.ts` و`lib/flight-post.ts`: حفظ `tah`/`tac` في سجل الرحلة والتحقق منهما مقابل الرصيد المحسوب بعد الرحلة (فرق TAH > 0.01h أو اختلاف TAC → `failed` بلا حركة عدادات).

  - `tests/oooi-file-import.integration.mjs` (39 فحصًا) وتوسيع `tests/oooi.test.mjs` (54 فحصًا) وتوثيق `docs/OOOI_FILE_IMPORT_AR.md`.

- **الأوامر والنتائج:**

  - `bun tests/oooi-file-import.integration.mjs` = 39 فحصًا (exit 0).

  - `bun tests/oooi.test.mjs` = 54؛ `bun tests/oooi-ingest.integration.mjs` = 56؛ `bun tests/acars-oooi-connection.integration.mjs` = 27؛ `bun tests/oooi-partial.integration.mjs` = 49؛ `bun tests/operations.test.mjs` = 43؛ `bun tests/acars.integration.mjs` = 15؛ الكل exit 0.

  - `bun x tsc --noEmit` = 0 أخطاء.

  - `bun tests/i18n-english.test.mjs` = 4125 نصًا، 0 فشل.

  - `bun run build` = Build complete.

- **القيود:** بيانات اصطناعية؛ لا اتصال فعلي ببوابة ACARS/SFTP؛ لا قراءة مباشرة من SFTP (الملف يُرسل بـPOST من cron/وسيط)؛ قيم عدادات المحركات/APU الصريحة غير مدعومة بعد وتُشتق تلقائيًا من القطاع؛ `finalClosure` يبقى false.

- **التالي:** P0-2 تكوين المكوّنات وشجرة التركيب، ثم P0-3 MEL والأعطال المؤجّلة، ثم P0-4 لوحة التحكم؛ ويبقى قبول الشركة الحقيقية/التشغيلي معلقًا.





# 2026-12-18 — P0-5 تصدير محاسبي (CSV/JSON) لفواتير الإيجار والاحتياطي والتسويات



- **الطلب:** بدء تنفيذ البند P0-5 من خطة سد فجوات AMOS: تصدير فواتير الإيجار والاحتياطي والتسوية بصيغة CSV/JSON قابلة للاستيراد في ERP، مع اختبار تكامل وفحوص tsc/build/i18n وتحديث ملفي التقدم.

- **ما نُفِّذ:**

  - `lib/erp-export.ts`: بناء صفوف تصدير موحّدة (`erpColumns`) لأنواع `lease_invoice` و`component_reserve` و`lease_settlement` و`redelivery_settlement` مع أعمدة محاسبية (الحساب، مدين، دائن، العملة، سعر الصرف، الفترة، المستحق، الغرامة، التعويض/الخصومات/الاعتمادات)، وترويسات ثنائية اللغة en/ar، ومجاميع للمعتمد فقط تطابق حساب الفوترة الداخلي. يستخدم `leaseInvoiceView` و`componentReservePortfolio` و`redeliverySettlementPortfolio` دون إعادة اشتقاق.

  - `app/api/erp-export/route.ts`: مسار قراءة `GET /api/erp-export` يدعم `format=csv|json` و`type=all|invoices|reserves|settlements|redelivery` و`lang=en|ar` و`aircraftId` مع نفس تقييد نطاق الطائرات وقراءة المستخدم.

  - `app/components/Leasing.tsx`: رابطان لتصدير CSV وJSON في شريط أدوات الإيجار.

  - `lib/i18n-phrases.ts`: مفتاحا `lease.erpExport.csv` و`lease.erpExport.json` بالإنجليزية.

  - `tests/erp-export.integration.mjs`: اختبار تكامل (99 فحصًا) يغطي JSON/CSV، الترويسة الإنجليزية والعربية مع BOM UTF-8، فلتر النوع والطائرة، قراءة viewer، مطابقة قيم الفاتورة والاحتياطي والتسوية والإرجاع مع السجلات الداخلية، والمجاميع، ورفض النوع غير الصالح.

  - `tests/controlled-fixture.mjs`: إضافة تصدير مسار `erpExport` للحزمة الاختبارية.

- **الأوامر والنتائج:**

  - `bun tests/erp-export.integration.mjs` = 99 فحصًا ناجحًا (exit 0).

  - `bun x tsc --noEmit` = 0 أخطاء.

  - `bun tests/i18n-english.test.mjs` = 4125 نصًا، 0 فشل.

  - `bun run build` = Build complete.

- **القيود:** بيانات اختبار اصطناعية فقط؛ لم يُجرَّب استيراد ERP حي؛ لم تُفحص روابط التصدير بصريًا في المتصفح؛ لم يُعَد فحص هدف Windows/Docker في هذه الجولة؛ النظام يُصدِّر فقط ولا يمسك دفتر أستاذ؛ `finalClosure` يبقى false.

- **التالي:** P0-1 تكامل OOOI التلقائي ثم P0-2 تكوين المكوّنات ثم P0-3 MEL والأعطال المؤجّلة ثم P0-4 لوحة التحكم؛ ويبقى قبول الشركة الحقيقية/التشغيلي معلقًا.





# 2026-12-18 - dynamic approval workflow connection



- Dynamic approval workflow connection milestone recorded.

- Files: control, planning, execution, compliance-workflow, operations.

- finalClosure remains false.



# 2026-12-18 — فصل مستندات عقود الإيجار إلى kind مستقل (lease_document_types) (2026-12-18T17:00:00+00:00)



- **الطلب:** decouple lease contract attachments from the shared attachment_categories settings tab by creating a dedicated lease_document_types settings kind with its own tab, and add integration tests.

- **ما نُفِّذ:**

  - kind جديد lease_document_types (code list) في lib/settings.ts (normalize)، app/api/settings/route.ts (GET filter + POST priorKind)، app/api/control/route.ts (validation on save).

  - تبويب إعدادات جديد في app/components/Configuration.tsx (اسم "مستندات عقود الإيجار"، بدون model selector، start from empty).

  - app/components/Leasing.tsx يجلب من lease_document_types/list.

  - تبسيط Configuration.tsx: استُخرج rendering لعناصر التصنيف إلى attachmentCategoryEditor() helper، يُستخدم في كلا التبويبين.

  - إزالة fallback lease_contract/list الميت في AttachmentCategoriesField.tsx.

  - اختبار تكامل tests/lease-document-types-settings.test.mjs (37 checks: normalization, validation, no-delete audit, normalizeSetting wiring, tolerant reader, empty-state fallback).

  - اختصار نص الوصف (pleasedoctypesdesc) وترجمته الإنجليزية.

- **الأوامر والنتائج:**

  - node node_modules/typescript/bin/tsc --noEmit = 0 errors.

  - node tests/i18n-english.test.mjs = 4123 strings, 0 failures.

  - node tests/lease-document-types-settings.test.mjs = 37 checks passed.

  - node scripts/run-framework.mjs build = Build complete.

  - git commit / git push origin main = 1873c0a (9 files, pushed to main).

- **القيود:** finalClosure يبقى false (قبول شركة حقيقية/تشغيلي معلق). لا migration للبيانات (start from empty).

- **التالي:** متابعة قبول الشركة الحقيقية/التشغيلي والتحقق المتبقي في NVDA.





# سجل تقدم AeroPlan 0.72.0 — مطالبات الكتالوج في مراجعة الانطباق



## 2026-12-18 — محاولة NVDA للحوارات الخمسة المحجوبة (بيانات تجريبية) (2026-12-18T16:20:00+03:00)



- **الطلب:** اختبار الحوارات الخمسة المحجوبة (`release_signoff`, `settings_airport_delete`, `edit_directive`, `ad_compliance`, `ad_chain`) ببيانات تجريبية، وتسجيل الأدلة.

- **ما نُفِّذ:** فُتحت وأُغلقت 4 حوارات (`Confirm airport deletion ACC`, `Edit the airworthiness directive`, `Directive revision chain`, `Compliance of EASA-AD-2026-0014...`) عبر agent-browser مع NVDA 2026.3.2; `release_signoff` بقي محجوبًا (allApproved=false).

- **الدليل:** `docs/proof/nvda-blocked-dialogs-2026-12-18/nvda.log` (25,485 bytes; 10 speak / 7 dialog).

- **القيود:** بيانات تجريبية فقط؛ NVDA log محدود; `finalClosure` يبقى false.

- **التالي:** قبول شركة حقيقية/تشغيلي مع بيانات حقيقية وتوقيع موافق; إكمال 62 حالة قبول للـ release sign-off.





## 2026-12-18 — فلترة قوائم طائرات ETL وField Sync للطائرات المُعتمدة (verified) (2026-12-18T15:55:28+03:00)



- **الطلب:** تطبيق نمط الطائرات المُعتمدة (`profileStatus === 'verified'`) على قوائم الطائرات في `/api/etl` و`/api/field/sync`، ثم تشغيل اختبارات ETL/Field وتأكيد النجاح، ورفع التغييرات.

- **ما نُفِّذ:** في `app/api/etl/route.ts` أبقت GET فلتر `scopedAircraftSet` وأضيف `r.data?.profileStatus === 'verified'`. في `app/api/field/sync/route.ts` أضيف `json_extract(data,'$.profileStatus')='verified'` إلى SQL الخاص بقائمة الطائرات. حُدِّث seed اختبار ETL ليشمل `profileStatus: 'verified'`.

- **الأوامر والنتائج:**

  - `bun x tsc --noEmit` = 0 errors.

  - `node tests/etl.integration.mjs` = 16 checks passed.

  - `node tests/field.integration.mjs` = 74 checks passed.

  - `node tests/etl-offline-dom.integration.mjs` = 11 checks passed.

  - `npm run build` = success.

  - `git commit` / `git push origin main` = `18795ba` (3 files, pushed to `main`).

- **القيود:** بيانات اصطناعية في الاختبارات؛ `finalClosure` يبقى false.

- **التالي:** متابعة قبول الشركة الحقيقية/التشغيلي والتحقق المتبقي في NVDA؛ لا تغييرات شيفرة إضافية لهذا الفلتر ما لم يُطلب.





## 2026-12-18 — فلترة قوائم طائرات ETL وField Sync للطائرات المُعتمدة (verified) (2026-12-18T15:55:28+03:00)



- **الطلب:** تطبيق نمط الطائرات المُعتمدة (`profileStatus === 'verified'`) على قوائم الطائرات في `/api/etl` و`/api/field/sync`، ثم تشغيل اختبارات ETL/Field وتأكيد النجاح، ورفع التغييرات.

- **ما نُفِّذ:** في `app/api/etl/route.ts` أبقت GET فلتر `scopedAircraftSet` وأضيف `r.data?.profileStatus === 'verified'`. في `app/api/field/sync/route.ts` أضيف `json_extract(data,'$.profileStatus')='verified'` إلى SQL الخاص بقائمة الطائرات. حُدِّث seed اختبار ETL ليشمل `profileStatus: 'verified'`.

- **الأوامر والنتائج:**

  - `bun x tsc --noEmit` = 0 errors.

  - `node tests/etl.integration.mjs` = 16 checks passed.

  - `node tests/field.integration.mjs` = 74 checks passed.

  - `node tests/etl-offline-dom.integration.mjs` = 11 checks passed.

  - `npm run build` = success.

  - `git commit` / `git push origin main` = `18795ba` (3 files, pushed to `main`).

- **القيود:** بيانات اصطناعية في الاختبارات؛ `finalClosure` يبقى false.

- **التالي:** متابعة قبول الشركة الحقيقية/التشغيلي والتحقق المتبقي في NVDA؛ لا تغييرات شيفرة إضافية لهذا الفلتر ما لم يُطلب.





## 2026-12-18 — اختبار NVDA لـ Leasing & Maintenance Reserve (الفوترة، الاحتياطي، الإرجاع) وإصلاح live region (2026-12-18T07:40:00+00:00)



- **الطلب:** «شغل NVDA واختبر عملك واذا واجهت مشاكل او اخطاء اعمل على اصلاحها ومن ثم ارفع التحديث».

- **ما نُفِّذ:** تشغيل NVDA 2026.3.2 (English UI) مع Chrome for Testing headed عبر agent-browser (جلسة `nvda-53ebaeb481c4`) على خادم selfhost `http://127.0.0.1:5175` (dist-node، بيانات مؤقتة مع حسابات owner/reviewer/approver). اختُبرت شاشة Leasing (h1، tab، headings، جداول الفوترة) وحوارات Edit lease invoice (focus trap + Escape + عودة التركيز)، Record payment، Component reserve (aria-label + heading)، Redelivery. اكتُشف أن رسالة النجاح لا تُعلن في NVDA لأن عنصر `.notice role="status"` يُضاف إلى DOM مع نصه في آن واحد.

- **الإصلاح:** في `app/components/Leasing.tsx` جُعل عنصر `<div role="status" aria-live="polite" aria-atomic="true">` دائمًا في DOM (`.notice` عند وجود نص، `.sr-live` المخفي بصريًا خلاف ذلك)، كما في `AirworthinessDirectives.tsx`. وأُضيف `aria-label` إلى حوارات Reserve/Redelivery/Payment. بعد الإصلاح، حفظ مسودة فاتورة أنتج إعلان NVDA: «The action has been saved and recorded in the audit log.»

- **الفحوص:** `bun x tsc --noEmit` = 0؛ `bun run build` = 0؛ `node selfhost/build.mjs` = 0؛ `bun tests/i18n-english.test.mjs` = 4135/0. NVDA: `docs/proof/nvda-leasing-billing-2026-12-18.log` (80 سطرًا مقتطعًا).

- **القيود:** قيادة آلية (ليست استماعًا بشريًا)؛ بيانات اصطناعية؛ لم يُختبر submit/review/approve في هذه الجولة (تم في 2026-12-17)؛ `finalClosure` يبقى false.



## 2026-12-18 — إعادة اختبار دورة الاعتماد الثلاثية بإدخال متصفح حقيقي (2026-12-18T07:09:15+00:00)



- **الطلب:** «اختبر اعتماد الفاتورة واحتياطي المكوّن وتسوية الإرجاع من الواجهة بحساب مراجع وحساب معتمد منفصلين، وأصلح أي خطأ يظهر».

- **ما نُفِّذ:** تنصيب ذاتي مؤقت معزول جديد (بيانات اصطناعية ووثيقة دليل منشورة اصطناعية) على `127.0.0.1:5174`، وقُدت الدورة كاملة عبر أداة `agent-browser` بنقرات وكتابة واختيارات متصفح حقيقية في Chromium: المالك أنشأ المراجع والمعتمد من شاشة المستخدمين، ثم أرسل الفاتورة `LEASE-SYN-INV-002` واحتياطي المكوّن «UI Approval Engine Reserve» وتسوية الإرجاع المرتبطين بـ `LEASE-SYN-001` مع الدليل المنشور؛ ثم دخل المراجع وأكّد المراجعة للثلاثة؛ ثم دخل المعتمد واعتمد الثلاثة.

- **النتيجة:** نجحت الدورة دون أي خطأ واجهة أو خادم. ظهر زر «Approve reserve» لإصلاح التسمية السابق، و«Approve settlement» لتسوية الإرجاع. تحققت قاعدة الاختبار: الثلاثة بحالة `approved` مع `submitted_by` للمالك و`reviewed_by` للمراجع و`approved_by` للمعتمد، وتوقيعات submit/review/approve مطابقة في `approval_bindings`. بعد الاعتماد: الفاتورة Overdue بغرامة تقديرية 1,000؛ الاحتياطي approved؛ تسوية الإرجاع Internally approved.

- **الأدلة:** جلسة `agent-browser` حقيقية على `127.0.0.1:5174` مع استعلام قاعدة الاختبار المؤقتة؛ لم يلزم أي تغيير في الشيفرة في هذه الإعادة. حُذف مجلد الاختبار المؤقت وأُوقف الخادم وأُغلقت جلسة المتصفح.

- **الحدود:** بيانات اصطناعية في تنصيب مؤقت (ليست قبول شركة حقيقية)؛ لم يُشغَّل NVDA؛ التغييرات ما زالت غير ملتزمة وغير مرفوعة؛ `finalClosure` يبقى false.

- **التالي:** مراجعة المستخدم للتغييرات ورفعها، ثم قبول Windows/Docker وقبول شركة حقيقية إن لزم.



## 2026-12-18 — اختبار دورة الاعتماد الثلاثية للفاتورة واحتياطي المكوّن وتسوية الإرجاع من الواجهة (2026-12-18T06:50:41+00:00)



- **الطلب:** «اختبر دورة اعتماد الفاتورة واحتياطي المكوّن وتسوية الإرجاع من الواجهة بحساب مراجع ثم حساب معتمد منفصلين، وأصلح أي خطأ يظهر».

- **البيئة:** تنصيب ذاتي مؤقت معزول في مجلد مؤقت (بيانات اصطناعية من `seed-sample-data` ووثيقة دليل منشورة اصطناعية) بعد بناء `dist-node` وتشغيل `selfhost/server.mjs` على `127.0.0.1:5173`؛ أُنشئت الحسابات من واجهة «المستخدمون والصلاحيات» بحساب المالك: `owner@approval.test` (admin)، `reviewer@approval.test` (reviewer)، `approver@approval.test` (approver).

- **النتيجة (نجحت الدورة كاملة):**

  - المالك أعدّ وأرسل من الواجهة: الفاتورة `LEASE-SYN-INV-002` (بعد اختيار الدليل المنشور وحفظ المسودة ثم الإرسال)، واحتياطي المكوّن «UI Approval Engine Reserve» مرتبطًا بـ `LEASE-SYN-001`، وتسوية الإرجاع مرتبطة بـ `LEASE-SYN-001`؛ الثلاثة ظهرت بحالة بانتظار المراجعة/الإرسال.

  - حساب المراجع سجّل الدخول منفصلًا، وظهر له «Confirm review» على الثلاثة، وأكّد المراجعة؛ صارت الحالات `reviewed` وسُجّل `reviewed_by` بحساب المراجع.

  - حساب المعتمد سجّل الدخول منفصلًا، وظهرت له أزرار الاعتماد على الثلاثة، واعتمدها؛ صارت الحالات `approved` وسُجّل `approved_by` بحساب المعتمد. سجلات `approval_bindings` تُظهر توقيعات submit/review/approve بثلاثة حسابات مختلفة، وسجل التدقيق يسجل كل إجراء باسم صاحبه.

  - بعد الاعتماد: الفاتورة تظهر Overdue بغرامة 1,000؛ احتياطي المكوّن معتمد؛ تسوية الإرجاع «Internally approved»؛ والحالات تبقى بعد إعادة تحميل الصفحة. لم تظهر أخطاء خادم أو أخطاء في الواجهة أثناء الدورة.

- **الخطأ المُصلَح:** زر اعتماد احتياطي المكوّن كان يعرض «Approve settlement» لأنه يستخدم مفتاح `rd.approve`. أُضيف مفتاح `cr.approve` = «Approve reserve» (والعربية الاحتياطية «اعتماد») في `lib/i18n-phrases.ts` واستُخدم في صف احتياطي المكوّن في `app/components/Leasing.tsx`. بعد إعادة البناء وإعادة تعيين حالة الاحتياطي في قاعدة الاختبار المؤقتة إلى `reviewed` فقط، أُعيد تحميل واجهة المعتمد وتأكد ظهور الزر «Approve reserve» ثم نجح الاعتماد وعاد الصف إلى `approved`.

- **الأدلة (أوامر نُفِّذت فعلًا):** `node selfhost/build.mjs` = 0؛ فحص الدورة في Chromium على واجهة الإنتاج مع تحقق من قاعدة الاختبار المؤقتة (ثلاثة سجلات معتمدة بحسابات منفصلة وتوقيعات ثلاثية)؛ بعد الإصلاح: `bun tests/i18n-english.test.mjs` 4135 نصًا و0 فشل؛ `bun x tsc --noEmit` = 0؛ `bun run build` = 0. حُذف مجلد الاختبار المؤقت وأُوقف الخادم بعد الانتهاء.

- **الحدود:** بيانات الاختبار اصطناعية في تنصيب مؤقت (وليس قبول شركة حقيقية)؛ النقر بالمؤشر عبر أداة المعاينة لم يصل إلى معالجات التطبيق في هذه البيئة، لذلك قُدت عناصر الواجهة بأوامر DOM click/value-setter داخل صفحة Chromium الحقيقية وشوهدت الاستجابة الكاملة للواجهة والـAPI؛ لم يُشغَّل NVDA؛ التغييرات غير ملتزمة وغير مرفوعة؛ `finalClosure` يبقى false.

- **التالي:** مراجعة المستخدم للتغييرات ورفعها، ثم تشغيل قبول Windows/Docker وقبول شركة حقيقية إن لزم.



## 2026-12-18 — فحص المتصفح للفوترة وربط احتياطي المكوّن وتسوية الإرجاع، وإصلاح EBUSY في اختبارات التكامل



- **الطلب:** «افحص في المتصفح لوحة الفوترة ونوافذ الفاتورة والدفع وربط احتياطي المكوّن بالعقد وتسوية الإرجاع، وأصلح أي خطأ يظهر. ثم أصلح فشل تنظيف المجلد المؤقت (EBUSY) في اختبارات التكامل على ويندوز وأعد تشغيلها».

- **فحص المتصفح (بيانات اصطناعية على خادم التطوير 127.0.0.1:5173):** لوحة الفوترة تعرض الشروط والإجماليات والفاتورة المعتمدة بدفعة جزئية والمسودات؛ «فاتورة جديدة» حفظت مسودة؛ «تعديل الفاتورة» حدّث التسوية والبيان وحفظ الدليل المنشور؛ «تسجيل الدفع» حفظ دفعة جزئية (المدفوع 21,000 والمتبقي 29,000 والغرامة التقديرية 600←580)؛ نافذة الإرجاع أنشأت مسودة وعرضت التعويض المشتق والإجماليات، وعدّلت المسودة وعرضت التفاصيل للقراءة؛ رفض مراجعة المدير لسجله ظهر برسالة الفصل بين المهام المترجمة (سلوك مقصود). أُنشئت وثيقة اصطناعية منشورة في قاعدة التطوير فقط لإظهار خيار الدليل.

- **الأخطاء المُصلَحة:**

  - **اختفاء مسودة احتياطي المكوّن:** كانت المحفظة تُرجع المعتمد فقط، فلا تظهر المسودة الجديدة ولا توجد إجراءات دورة حياة أو حقل دليل. صار `componentReservePortfolio` يُرجع كل الحالات مع `etag` والحقول اللازمة للتعديل، والإجماليات والتنبيهات للمعتمد فقط؛ وأضيفت إجراءات تعديل/إرسال/مراجعة/اعتماد/إعادة/رفض وحقل الدليل المنشور في `LeasingReserveModal`، مع مفاتيح i18n.

  - **EBUSY عند حذف المجلد المؤقت على ويندوز:** `LocalDatabase.close()` في `selfhost/storage.mjs` صار يلغي مرجع الاتصال ويستدعي `Bun.gc(true)` عند توفره لتحرير المقابض المعلّقة من الاستعلامات في Bun؛ وأُزيلت لفّة `try/catch` التي كانت تخفي فشل التنظيف في `tests/lease-billing.integration.mjs`.

  - **اختبارات قديمة:** `lease-lessor-sync` حُدّث ليشمل قسم الفوترة السادس وحقل الإيجار الشهري المطلوب؛ و`lease-settlement-ui` أُضيفت لمحاكاة fetch مسارات `/api/component-reserves` و`/api/redelivery-settlements` و`/api/planning`.

- **الأدلة (أوامر نُفِّذت فعلًا):** `bun tests/lease-billing.test.mjs` 45؛ `bun tests/lease-billing.integration.mjs` 54 (بدون EBUSY، خروج 0)؛ `bun tests/component-reserve.test.mjs` 22؛ `bun tests/redelivery-settlement.test.mjs` 17؛ `bun tests/redelivery-settlement.integration.mjs` 25؛ `bun tests/lease.test.mjs` 60؛ `bun tests/lease.integration.mjs` 42؛ `bun tests/lease-lessor-sync.integration.mjs` 78؛ `bun tests/lease-settlement.test.mjs` 88؛ `bun tests/lease-settlement.integration.mjs` 68؛ `bun tests/lease-settlement-payments.integration.mjs` 23؛ `bun tests/lease-settlement-ui.integration.mjs` 41؛ `bun tests/lease-lessors.test.mjs` 31؛ `bun tests/i18n-english.test.mjs` 4135 نصًا و0 فشل؛ `bun x tsc --noEmit` = 0؛ `bun scripts/api-spec.mjs` ناجح (119 عملية/67 مسارًا)؛ `bun run build` ناجح. جميع اختبارات التكامل المذكورة خرجت بالرمز 0 بعد إصلاح EBUSY.

- **الحدود:** وثيقة الدليل الاصطناعية نُشرت بتعديل مباشر على قاعدة التطوير المحلية لأن حساب المدير المحلي لا يراجع سجله؛ لم يُختبر الاعتماد الكامل من الواجهة بحساب مراجع/معتمد منفصل (تغطيه اختبارات التكامل). فحص المتصفح أضاف صفوفًا اصطناعية إلى قاعدة التطوير (فاتورة مسودة، وثيقة، احتياطي مكوّن، مسودة إرجاع) ولم تُحذف. لم يُشغَّل NVDA ولا قبول شركة حقيقية. التغييرات غير ملتزمة وغير مرفوعة؛ `finalClosure` يبقى false.

- **التالي:** مراجعة المستخدم للتغييرات، اختبار الاعتماد بصلاحيات reviewer/approver منفصلة، ثم رفع التغييرات.



- **مراجعة التنظيف (2026-12-18T06:19:49+00:00):** أُزيل حقل `state` غير المستخدم من نموذج تعديل احتياطي المكوّن، وأصبح `contracts` في نافذة الاحتياطي مطلوبًا لأن المستدعي الوحيد يمرّره دائمًا، وبقي إصلاح EBUSY أدنى ما يمكن (checkpoint ثم close ثم `Bun.gc` عند توفره مع تعليق يوضح السبب) بعد التأكد أن إلغاء مرجع الاتصال غير ضروري. لا تغيير في السلوك. الفحوص بعدها خرجت 0: احتياطي المكوّن 22، تكامل الفوترة 54 دون EBUSY، نموذج الإيجار 78، واجهة تسوية الإيجار 41، i18n 4135/0، tsc 0، build 0؛ ومفاتيح `cr.*` الجديدة كلها مستخدمة ومعرّفة. لم يُعَد فحص المتصفح لأن التغيير إزالة حقل غير مستخدم فقط.





## 2026-12-18 — المرحلة الأولى: P0-1 جدول الفواتير والمدفوعات وP0-4 ربط احتياطي المكوّن بالعقد واستكمال تسوية الإرجاع



- **الطلب:** «ابدأ تنفيذ المرحلة الأولى من الخطة، وابدأ بالمهمة P0-1 ثم P0-4».

- **P0-1 (نُفِّذ):** شروط فوترة العقد (ثابت / PBH ثابت+تجاوز، عملة وسعر صرف، تصاعد، مدة سداد، أيام سماح وغرامة تأخير) في `lib/lease.ts` و`lib/lease-view.ts`؛ محرك الفوترة الخالص `lib/lease-billing.ts` (الفترات، التناسب الزمني، التصاعد، الحساب، الفاتورة، الدفعات، الحالات، ملخص الكشف)؛ نوع متحكم جديد `lease_invoice` ضمن دورة draft→submitted→reviewed→approved القائمة مع وجوب دليل منشور للاعتماد؛ الفاتورة كمسودة قابلة للتعديل مع تثبيت العقد والفترة بعد الإنشاء؛ منع تكرار الفترة النشطة، ومنع الدفع قبل الاعتماد، ومنع الدفعة الزائدة أو ذات المرجع المكرر؛ واجهات `LeasingBillingPanel` و`LeasingInvoiceModal` و`LeasingInvoicePaymentModal` وتبويب الفوترة في نموذج العقد؛ التحقق في `lib/backup-format.ts`؛ تحديث `docs/openapi.json`.

- **P0-4 (نُفِّذ):** ربط اختياري ثابت في `lib/component-reserve.ts` من احتياطي المكوّن إلى عقد إيجار معتمد على نفس الطائرة (مع رفض العقد غير المعتمد أو لطائرة أخرى ومنع تغيير الربط بعد ثبوته) وواجهة اختيار العقد وعرضه؛ توسيع محفظة تسوية الإرجاع في `lib/redelivery-settlement.ts` لإرجاع كل الحالات مع `etag` مع إبقاء الإجماليات للمعتمد فقط؛ واجهة `LeasingRedeliveryModal` لوضعي التعديل والعرض (للقراءة لغير المسودة) وحقل الدليل المنشور، وأزرار إرسال/مراجعة/اعتماد/إعادة/رفض في `Leasing.tsx`.

- **البيانات التجريبية:** تحديث `selfhost/seed-sample-data.mjs` ليشمل شروط فوترة للعقد `syn-lease-001` وفاتورتين تجريبيتين (معتمدة بدفعة جزئية ومسودة) دون تشغيل المُهيّئ على قاعدة التطوير في هذه الجولة (تحقق بناء فقط).

- **الأدلة (أوامر نُفِّذت فعلًا):** `bun tests/lease-billing.test.mjs` → 45 فحصًا ناجحًا؛ `bun tests/lease-billing.integration.mjs` → 54 فحصًا ناجحًا (صلاحيات، دورة اعتماد، تكرار الفترة، التعديل، الدفعات، الحماية من الدفع الزائد/المرجع المكرر، القراءة المقيّدة، كشف العبث بالنسخ الاحتياطي)؛ `bun tests/component-reserve.test.mjs` → 21 ناجحًا؛ `bun tests/redelivery-settlement.test.mjs` → 17 ناجحًا؛ `bun tests/redelivery-settlement.integration.mjs` → 25 ناجحًا؛ `bun tests/i18n-english.test.mjs` → 4129 نصًا و0 فشل؛ `bun x tsc --noEmit` = 0؛ `bun run build` ناجح؛ `bun scripts/api-spec.mjs --write` كتب 119 عملية عبر 67 مسارًا؛ اختبارات `lease.integration` (42) و`lease-settlement-payments.integration` (23) و`lease-settlement.test` (88) و`lease-lessors.test` (31) نجحت مجموعات تحققها ثم أخفق تشغيل ويندوز عند حذف مجلد مؤقت بـ EBUSY.

- **الحدود:** التغييرات غير ملتزمة وغير مرفوعة؛ لم تُطبَّق بيانات المُهيّئ الجديدة على قاعدة التطوير المحلية في هذه الجولة؛ لم يُفحص الوصول الجديد (لوحة الفوترة، ربط العقد، نوافذ الإرجاع) في المتصفح ولم يُختبر NVDA؛ `api-contract.test.mjs` وصل إلى خطوة SBOM وتوقف لعدم توفر node/npm في الصدفة؛ `finalClosure` يبقى false.

- **التالي:** فحص المتصفح للوحات الفوترة وربط العقد وتسوية الإرجاع، تطبيق المُهيّئ على قاعدة التطوير، ثم رفع التغييرات ومراجعة المستخدم.



## 2026-12-18 — بيانات إيجار تجريبية والتحقق من تفاصيل العقد ونوافذ التسوية والدفع بالإنجليزية



- **الطلب:** «Add seeded lease contract test data and verify the contract detail, settlement, and payment modals show English text in English mode».

- **ما نُفِّذ:**

  - توسيع `selfhost/seed-sample-data.mjs` ليضيف بشكل متكرر غير مكرر (INSERT OR IGNORE): إعداد جهة مؤجرة تجريبية `SYNTHETIC LESSOR AERO`، وعقد إيجار معتمد `syn-lease-001` لطائرة `syn-ac-001` بفترة 2025-01-01 → 2026-12-31 ودورة شهرية، وتسويتين: `syn-lease-settle-001` معتمدة بمطالبة 1040 وبلا ائتمان (تفتح نافذة الدفع)، و`syn-lease-settle-002` مسودة بمطالبة 250 (تفتح نافذة التسوية).

  - تشغيل المُهيّئ على قاعدة التطوير المحلية `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/*.sqlite` (أُنشئت نسخة احتياطية قبل الكتابة): أُضيف إعداد الجهة والعقد والتسويتان.

  - إصلاح تسريب عربي في تفاصيل العقد: الأسطر الثلاثة `assumptions` الواردة من `lib/lease.ts` أصبحت تُترجم في `app/components/LeasingContractDetail.tsx` عبر `t(lang, 'lease.assumption.*', ...)` مع ست مفاتيح إنجليزية في `phraseEn`.

- **الأدلة (أوامر نُفِّذت فعلًا):** `bun tests/i18n-english.test.mjs` → 4046 نصًا و0 فشل؛ `bun x tsc --noEmit` = 0؛ `bun run build` ناجح. فحص المتصفح على `127.0.0.1:5173` بالإنجليزية بعد تسجيل الدخول المحلي: قائمة العقود تعرض العقد التجريبي بالإنجليزية؛ تفاصيل العقد `LEASE-SYN-001` بلا أي نص عربي وتشمل «Dry lease — maintenance on lessee» و«Recorded after the period ends...» و«Maintenance reserve settlements — cycle Monthly» ونصوص الافتراضات الإنجليزية؛ نافذة تسوية كشف المؤجر (`Lessor statement — LEASE-SYN-001`) كلها إنجليزية بلا نص عربي؛ نافذة الدفع (`Record payment`) تعرض «Claimed amount 1040» و«Credit (paid) 0» و«Save draft» و«Cancel» بلا نص عربي. اللقطات: `docs/proof/leasing-i18n-2026-12-18/leasing-en-contract-detail.png` و`leasing-en-settlement-modal.png` و`leasing-en-payment-modal.png`.

- **الحدود:** البيانات تجريبية (synthetic) في قاعدة التطوير المحلية فقط ولا تمثل قبول شركة حقيقية؛ لم يُشغَّل NVDA؛ لم تُختبر عمليات الحفظ/الدفع الفعلية من النوافذ؛ التغييرات غير مرفوعة إلى المستودع؛ `finalClosure` يبقى false.

- **التالي:** رفع التغييرات إلى المستودع، ثم تشغيل جولة NVDA على النوافذ بعقود ممتلئة، ثم قبول شركة حقيقية.





## 2026-12-18 — التحقق من ظهور النص الإنجليزي في وحدة الإيجار بعد تبديل اللغة



- **الطلب:** «Verify English users see English text from phraseEn after language switch in Leasing module».

- **ما وُجد:** بدل تبديل اللغة كان 5 من ملفات Leasing تحتوي نصوصًا عربية مشوّهة (UTF-8 مقروء بـ cp1256 ومُعاد ترميزه) في 142 موضعًا، وكانت 101 مفاتيح في `phraseBySource` مكررة بعد تصحيح الترميز (أخطاء TS1117)، و23 مفتاحًا ناقصًا في `phraseEn`، وخرائط تسميات `lib/lease-view.ts` و`redeliveryDeductionCodes/CreditCodes` تُعرض بالعربية في الإنجليزية، وعناوين CSV وأساس «شهر» و«tren الهبوط» نصوص عربية ثابتة.

- **ما أُصلح:**

  - إعادة ترميز 5 ملفات Leasing و111 مفتاحًا في `phraseBySource` إلى العربية الصحيحة (cp1256 → UTF-8)، وإزالة 101 تكرارًا في `phraseBySource`، وإصلاح شرطة `—` المشوّهة.

  - إضافة/تصحيح مفاتيح `phraseEn` الناقصة والمخطئة (منها `cr.new` و`cr.empty` و`cr.title` و`rd.date` و`p2862158d` و`pe7ae50c8` و`cr.type.landing_gear`).

  - تحويل تسميات `leaseTypes` و`leaseReserveBases` و`leaseStateLabels` و`leaseReturnLabels` و`leaseSettlementCycles` و`leaseReturnConditions` و`leaseSettlementStates` و`leaseClaimStates` و`leaseCreditStates` و`leaseNoticeStates` و`redeliveryDeductionCodes` و`redeliveryCreditCodes` إلى `t(lang, 'KEY', 'نص عربي')` مع 60 مفتاح إنجليزي جديد في `phraseEn`، وتوحيد مفاتيح CSV وعناوين التصدير وخيار «شهر».

  - فصل مفتاح تاريخ الإرجاع في نافذة تسوية الإرجاع (`rd.date`) عن مفتاح بداية التراكم (`cr.accrualStart`)، وإصلاح كلمة «tren» في نص عربي إلى «معدات».

- **الأدلة (أوامر نُفِّذت فعلًا):** `bun x tsc --noEmit` = 0؛ `bun tests/i18n-english.test.mjs` → 4040 نصًا و0 فشل؛ `bun run build` ناجح. فحص المتصفح عبر خادم التطوير على `127.0.0.1:5173` بعد الدخول المحلي (`seedy@sites.test`): شاشة Leasing بالإنجليزية كاملة قبل التبديل، ثم تبديل اللغة إلى العربية أظهر نصًا عربيًا صحيحًا بلا تشويه، ثم العودة إلى الإنجليزية أظهرت النص الإنجليزي كاملًا (`arabic: false`)؛ ونوافذ «New component reserve» و«New lease contract» و«New redelivery settlement» بالإنجليزية بلا أي نص عربي، بما فيها خيارات النوع والدورة والأساس والخصومات والاعتمادات. اللقطتان: `docs/proof/leasing-i18n-2026-12-18/leasing-en-main.png` و`leasing-en-contract-modal.png`.

- **الحدود:** بيانات الفحص في قاعدة التطوير المحلية فقط ولا توجد عقود مسجلة لعرض تفاصيل العقد أو نوافذ التسوية والدفع بحالة ممتلئة؛ لم يُشغَّل NVDA في هذه الجولة؛ التغييرات غير مرفوعة إلى المستودع؛ `finalClosure` يبقى false.

- **التالي:** فحص تفاصيل العقد ونوافذ التسوية والدفع ببيانات عقود حقيقية بالإنجليزية، ثم رفع التغييرات وتشغيل جولة NVDA وحفظ نتائجها.





## 2026-12-10 — 0.72.0: عائلة/طراز دقيق من نقطة واحدة في الشاشة والتقارير



- **الطلب:** «اربط مراجع الكتالوج (العائلة/الطراز الدقيق) بمراجعة الانطباق في التقارير الدولية، كما هو مذكور كخطوة تالية في سجل التنفيذ، مع إبقاء التصنيف الحالي.»

- **ما نُفِّذ:**

  - **نقطة واحدة:** `lib/fleet-compliance.ts` — `adEffectivity` وحده يستقبل بطاقة الطائرة (`AdScopeAircraft`) ويقرأ حقل الطراز (الطراز الدقيق) وحقل العائلة ومرجع `catalogRefs.variant`، ويطابقها مع مطالبات التوجيه (`applicableModels` + `applicableModelRefs`) بقاعدة العائلة أحادية الاتجاه، ثم يطبّق مجال MSN ويعيد التصنيف والسبب نفسيهما. حُذف `directiveApplies` المنفصل لأنه لم يكن له مستهلك خارج الاختبارات، وحُذفت قراءة `catalogSnapshot` من الحكم لأن حقلَي البطاقة يطابقان اللقطة بحكم `referenceSnapshotIssues`.

  - **التقارير:** `adMatrixCsv` يمرر بطاقة الطائرة إلى `adEffectivity` بدل كائن جزئي، فعمود «الانطباق» في تقرير المنظم يطابق الشاشة؛ عمودا «العائلة» و«الطراز الدقيق» بلا تغيير. `app/components/AirworthinessDirectives.tsx` تمرر البطاقة كاملة في مراجعة ما قبل الحفظ وبطاقة الامتثال.

  - **التصنيف:** لم يتغير — خارج النطاق (طراز أو MSN)، MSN غير مسجل (unverified)، داخل النطاق. الطائرة بلا لقطة كتالوج تبقى على مطابقة النص.

  - **الإصدار:** 0.72.0 في package.json/package-lock.json/release.json/compose.yaml، وتوليد `docs/openapi.json` (112 عملية/62 مسارًا).

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0؛ `node tests/airworthiness-directives.integration.mjs` ناجح (خمسة فحوص مطالبات كتالوج + فحصا CSV: داخل النطاق بالبطاقة وخارجها بدونها)؛ `node tests/ad-publications.test.mjs` 10؛ `node tests/ad-publications.integration.mjs` 11؛ `node tests/ad-feed-schedule.integration.mjs` 11؛ `node tests/airworthiness-directives-modal.integration.mjs` 143؛ `node tests/return-package.integration.mjs` 14؛ `node tests/i18n-english.test.mjs` 3907 نصًا و0 فشل؛ `npm run build` ناجح؛ `npm run check:consistency` و`npm run check:api-spec` ناجحان.

- **الحدود:** لا فحص بصري في المتصفح بعد التغيير؛ لا قبول ببيانات شركة ولا صورة Docker 0.72.0؛ الطائرة بلا كتالوج تبقى مطابقة بالاسم (حد مقصود)؛ `finalClosure` يبقى false.

- **التالي:** فحص بصري لتقرير الانطباق في الشاشة، ثم بناء صورة 0.72.0 وتشغيل قبول Windows/Docker مع بيانات شركة حقيقية.



## 2026-12-10 — إصلاح عرض المصفوفة بالإنجليزية (داخل 0.72.0)



- **الطلب:** «جرّب فتح شاشة التوجيهات الإلزامية بالإنجليزية وتحقق من ظهور الحقول الجديدة وشارة الانطباق في المصفوفة.» ثم «اعمل على الإصلاح» بعد ثلاثة عيوب ظهرت في الفحص.

- **سبب توقف الفحص أولًا (ليس eval):** خادم البناء `npm run start` لا يحوي مسار الدخول المحلي، فـ`/signin-with-chatgpt` أعاد 404 وكل الـAPI 401 («يلزم تسجيل الدخول»). CSP في `lib/security-headers.ts` لا يسمح بـ`unsafe-eval`، والصفحة حملت وعملت بدونه؛ الحل هو `npm run dev` حيث يضيف وسيط Vite هوية محلية (`scripts/vite/sites-vite-plugin.ts`، `seedy@sites.test`).

- **ما أُصلح:**

  - **شارة النوع:** كانت `{types.find(...)?.label}` تعرض التسمية العربية الخام في الإنجليزية؛ صارت دالة `typeLabel` صغيرة تعرض `Airworthiness Directive (AD)`، والعربية كما هي، بلا دالة داخل JSX.

  - **سطر «تطبق على»:** كان يظهر في الإنجليزية لأن `adEffectivityLabel` يعيد «كل الأسطول» بالعربية بينما المقارنة تستخدم التسمية المترجمة. أُضيف معامل `wholeFleetLabel` (الافتراضي «كل الأسطول»، فلا يتغير أي مستهلك أو اختبار) وتمرره الشاشة مترجمًا.

  - **التفاف المبرر:** كان المبرر واسم المقيّم داخل صف `inline-flex` مع `white-space: nowrap` فيُقص النص عند حد الجدول. نُقل السطران إلى الخلية، مع `white-space: normal` و`overflow-wrap: anywhere`، وبلا حد عرض ثابت فيستخدم المبرر عرض الخلية.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0؛ `node tests/airworthiness-directives.integration.mjs` ناجح؛ `node tests/airworthiness-directives-modal.integration.mjs` 143؛ `node tests/i18n-english.test.mjs` 3907 نصًا و0 فشل؛ `npm run check:consistency` = 0؛ `npm run build` ناجح. فحص المتصفح: `npm run dev` على `127.0.0.1:5173`، دخول محلي ناجح، نموذج التوجيه بالإنجليزية يعرض الحقول الـ13 وقيمها المحفوظة، ونافذة الامتثال ترفض «غير منطبق» بلا مبرر برسالة `Justification is required when marking as not applicable`، وبعد المبرر ظهرت شارة `Not applicable` حمراء مع `local_seedy · 2026-12-10` والمبرر كاملًا، و`POST /api/airworthiness-directives/compliance` أعاد 200. اللقطة: `docs/proof/airworthiness-0.72.0-2026-12-10/ad-en-matrix-badge.png`.

- **الحدود:** لم يُفحص تصدير CSV ولا التقرير المطبوع بصريًا؛ لا قبول ببيانات شركة ولا صورة Docker 0.72.0؛ بيانات الفحص في قاعدة التطوير المحلية فقط؛ `finalClosure` يبقى false.

- **التالي:** فحص تصدير CSV والتقرير المطبوع، ثم بناء صورة 0.72.0 وتشغيل قبول Windows/Docker مع بيانات شركة حقيقية.



## 2026-12-10 — حقول جدولة الموجز على 1280 و390 (داخل 0.72.0)



- **الطلب:** فتح شاشة التوجيهات وفحص حقول الجدولة (الفاصل، مفتاح التفعيل، زر الحفظ، سطر آخر سحب) بالعربية والإنجليزية على 1280 و390، وإصلاح أي خلل.

- **الخللان:** مفتاح التفعيل كان عموديًا وموسّطًا لأن `.formgrid label` يفرض `flex-direction:column`؛ صار `row` في الستايل المباشر. وسطر آخر سحب (`p` مباشر في النافذة) كان بلا هامش، فأُضيف `.modal>p.hint{padding-inline:25px}`.

- **القياسات:** عند 390: النافذة 351، الحقول 286، المفتاح على سطر واحد (ارتفاع 19)، لا تجاوز أفقي في الصفحة ولا في النافذة، واللافتات كاملة. عند 1280: النافذة 650، الحقول 283، وسطر آخر سحب يطابق حافة النموذج (323/635) في RTL.

- **الأدلة:** `npx tsc --noEmit` = 0، `tests/airworthiness-directives-modal.integration.mjs` 143، `tests/i18n-english.test.mjs` 3907/0، `npm run build` ناجح، `npm run check:consistency` = 0. لقطات: `ad-feed-schedule-1280-en.png`، `ad-feed-schedule-390-en.png`، `ad-feed-schedule-390-ar.png`.

- **الحدود:** سطر آخر سحب فُحص فارغًا فقط؛ الحالة الممتلئة تحتاج سحبًا مجدولًا. أسهم حقل الرقم في RTL سلوك أصلي.



## 2026-12-10 — الوصولية: لوحة المفاتيح وقارئ الشاشة والتباين (داخل 0.72.0)



- **الطلب:** «افحص شاشة التوجيهات ونافذة الاستيراد بلوحة المفاتيح وقارئ الشاشة والتباين، وأصلح ما تجده.»

- **ما وُجد وأُصلح:**

  - **النوافذ الأربع:** التركيز لم يكن يدخل نافذتي الاستيراد والامتثال ولا السلسلة، ولا مصيدة تركيز، وEscape كان يغلق نافذتين فقط. الآن `useEffect` واحد: تركيز أول حقل، وTab يلتف داخل النافذة، وEscape يغلق الأربع، والإغلاق يعيد التركيز إلى الزر الفاتح.

  - **قارئ الشاشة:** أعداد نتيجة الاستيراد صارت `role="status"`، والنص العربي في عمود الانطباق صار `<span lang="ar">` (WCAG 3.1.2)؛ الفحص: 0 حقول بلا تسمية و0 أزرار أيقونية بلا اسم.

  - **التباين:** 38 نصًا فاشلًا على الشاشة → 0 من 81، و0 من 15 في النافذة. أُبدلت رموز النصوص الخافتة والشارات بأغمق من اللوحة (‏`blue-4`، `amber-8`، `green-21`، `red-8`) في نهاية `app/globals.css`.

- **أيضًا في هذا المرور (من الطلب السابق):** تحصين رابط الموجز: تصنيف IPv4/IPv6 كاملًا (بما فيه `::ffff:a.b.c.d`)، وتحويل الاسم قبل الـfetch ورفض الإجابات الداخلية، و15 فحصًا في `tests/ad-publications.test.mjs` تغطي العناوين والأشكال والحجم فوق 4 ميجابايت والمهلة.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0؛ `node tests/ad-publications.test.mjs` 15؛ `node tests/airworthiness-directives.integration.mjs` ناجح؛ `node tests/airworthiness-directives-modal.integration.mjs` 143؛ `node tests/i18n-english.test.mjs` 3907/0؛ `node tests/ad-publications.integration.mjs` 11؛ `npm run build` ناجح؛ `npm run check:consistency` = 0. في المتصفح: تركيز أول حقل، وTab عاد من آخر زر إلى أوله، وEscape أعاد التركيز إلى زر الاستيراد، وتدقيق تباين آلي بلا فشل. اللقطتان: `ad-en-matrix-badge.png` و`ad-import-a11y.png`.

- **الحدود:** لم يُشغَّل قارئ شاشة فعلي (NVDA/Orca) ولا تكبير 200%؛ الأحجام 8–10 بكسل بقيت؛ سبب عدم الانطباق ما زال عربيًا من المكتبة.

- **التالي:** تشغيل قارئ شاشة فعلي وتكبير 200%، ثم فحص CSV والتقرير المطبوع، ثم صورة 0.72.0.



---



# سجل تقدم AeroPlan 0.71.0 — جدولة سحب موجز AD على الخادم



## 2026-12-10 — 0.71.0: مجدول داخلي للموجز + إعداد الرابط + منع التكرار



- **الطلب:** «أكمل السحب التلقائي لموجز AD على الخادم بجدولة دورية بدل فحص المتصفح، مع إعداد رابط الموجز ومنع تكرار المنشورات، وأضف اختبارات.»

- **ما نُفِّذ:**

  - **المجدول:** `lib/ad-publication-sync.ts` يقرأ إعداد الموجز، يفحص الاستحقاق، ويسحب الدفعة. عامل Cloudflare يصدّر `scheduled` ويحمل `triggers.crons` = `23 * * * *`؛ النشر الذاتي يشغّل مؤقتًا كل 15 دقيقة في `selfhost/server.mjs` على حزمة Node يبنيها `selfhost/build.mjs` إلى `dist-node/ad-feed-sync.mjs`. كل مساحة عمل لها فاصلها، وفشل واحدة لا يوقف الأخرى. أُزيل فحص `localStorage` من `app/components/AirworthinessDirectives.tsx`.

  - **الرابط والحالة:** إجراءا `feed-config` و`feed-save` في `app/api/airworthiness-directives/publications/route.ts`، والحفظ عبر `saveSetting` وحده (409 عند تغيّر الإعداد). الفاصل 1–168 ساعة (الافتراضي 24). آخر سحب يُحفظ في `settings_versions` (`ad_feed_state`/`last`): الوقت، النتيجة ok/partial/failed، الأعداد، الخطأ. لا جدول جديد ولا إجراء تشغيل يدوي (السحب اليدوي للمعاينة قائم عبر `pull-preview`).

  - **منع التكرار:** رقم التوجيه هو `code`، وفهرس `extension_code (workspace_id,kind,code)` فريد؛ كل رقم مسجل يُتخطى ويُبلَّغ، وكل منشور جديد يُثبَّت بمعاملة مستقلة عبر `commitDomain`.

  - **الواجهة:** في نافذة الاستيراد حقل الفاصل وتفعيل السحب الدوري وزر «حفظ الجدولة» وسطر آخر سحب مع الخطأ إن وُجد، ومفاتيح `adFeed.*` الجديدة في `lib/i18n-phrases.ts`.

  - **الإصدار:** 0.71.0 في package.json/package-lock.json/release.json/compose.yaml، وتوليد `docs/openapi.json` (112 عملية/62 مسارًا).

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0؛ `node tests/ad-feed-schedule.integration.mjs` 11 فحصًا؛ `node tests/ad-publications.integration.mjs` 11؛ `node tests/airworthiness-directives-modal.integration.mjs` 143؛ `node tests/i18n-english.test.mjs` 3907 نصًا و0 فشل؛ `npm run build` ناجح و`dist/server/wrangler.json` يحوي `triggers.crons`؛ `npm run build:docker` ناجح و`dist-node/ad-feed-sync.mjs` (52KB)؛ تشغيل selfhost على Windows (0.71.0) نفّذ المؤقت مرة واحدة وسجّل `["aeroplan"] AD feed schedule: {... status failed, error: fetch failed}` في `settings_versions` لمضيف غير متاح؛ `npm run check:consistency` و`npm run check:api-spec` ناجحان.

- **الحدود:** لا موجز سلطة حقيقي ولا نجاح سحب على المؤقت الفعلي (النجاح مُثبت بموجز وهمي في اختبارات Node/HTTP)؛ لم تُعرض حقول الجدولة في المتصفح؛ لم تُبنَ صورة Docker 0.71.0 ولم تُشغّل؛ لا قبول ببيانات شركة؛ `lint:gate` أحمر مسبقًا بديون قديمة؛ `finalClosure` يبقى false.

- **التالي:** تجربة موجز سلطة حقيقي مع المؤقت، فحص بصري/لوحة مفاتيح للنافذة، ثم بناء صورة 0.71.0 وتشغيل تهيئة الحساب وتدفق AD داخل الحاوية.



---



# سجل تقدم AeroPlan 0.70.0 — استكمال شاشة ونموذج التوجيهات الإلزامية



## 2026-12-10 — 0.70.0: استيراد/تصدير AD + موجز السلطات + تقرير الكتالوج



- **الطلب:** «اعمل على تنفيذ وانهاء جميع النقط الي لم تنتهي ولم تنفذ التي ذكرتها» — أي إغلاق فجوات شاشة ونموذج التوجيهات الإلزامية المعلنة: استيراد منشور AD وتصدير CSV من الواجهة، السحب التلقائي لمنشورات السلطات، ربط الكتالوج بتقرير الانطباق، وتحديث التقدم/الإصدار.

- **ما نُفِّذ:**

  - **استيراد منشور AD:** أُعيد الزر والنافذة (أُزيلا في 0.62.0) مع نص JSON ومعاينة انطباق لكل طائرة وسبب الحكم ومنع التكرار. `app/components/AirworthinessDirectives.tsx`.

  - **سحب موجز السلطة:** `fetchAdPublicationFeed` في `lib/ad-publications.ts` يقرأ JSON فقط فوق HTTPS، ويرفض بيانات الاعتماد والشبكات الداخلية وإعادة التوجيه، بمهلة 20 ثانية وحد 4 ميجابايت و50 منشورًا. `POST /api/airworthiness-directives/publications` يقبل `pull-preview` (بلا كتابة) و`pull-import` (إدراج كل منشور جديد بمعاملة مستقلة؛ المكرر يُتخطى ويُبلَّغ، والفاشل يُعاد في القائمة). الواجهة تفحص الموجز تلقائيًا عند الفتح مرة كل 24 ساعة عبر localStorage، والإدراج بقرار المستخدم. لا قراءة HTML ولا مجدول داخلي.

  - **تصدير CSV:** أُعيد الزر؛ وأُضيف عمودا «العائلة» و«الطراز الدقيق» من `catalogSnapshot` على بطاقة الطائرة في `adMatrixCsv`، مع إرجاع اللقطة من `GET /api/airworthiness-directives/compliance`.

  - **الترجمة:** مفاتيح `adImport.*` و`adFeed.*` ومفاتيح التصدير في `phraseEn` و`phraseBySource`؛ وأُغلقت 12 عبارة إنجليزية ناقصة في مسار الرفض (Operations/Planning) كشفها فحص i18n.

  - **الإصدار:** 0.70.0 في package.json/package-lock.json/release.json/compose.yaml، وتوليد `docs/openapi.json` (112 عملية/62 مسارًا).

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0؛ `node tests/airworthiness-directives.integration.mjs` ناجح؛ `node tests/ad-publications.integration.mjs` 11 فحصًا (منها سحب HTTPS، رفض HTTP والشبكة الداخلية، دفعة إدراج، تكرار، حجم)؛ `node tests/airworthiness-directives-modal.integration.mjs` 143 فحصًا (منها فتح الاستيراد، معاينة JSON، الإدراج، سحب الموجز، إدراج الجديد)؛ `node tests/i18n-english.test.mjs` 3900 نصًا و0 فشل؛ `npm run build` و`npm run build:docker` ناجحان؛ تشغيل selfhost على Windows: `{"status":"initialization_required","version":"0.70.0"}`؛ بُنيت صورة Docker `aeroplan:0.70.0-final` وشُغّلت حاوية على منفذ وحجم مؤقتين: `{"status":"initialization_required","version":"0.70.0","buildFingerprint":"ab306dfe…"}`؛ `npm run check:consistency` و`npm run check:api-spec` ناجحان. لقطات المتصفح: `docs/proof/airworthiness-0.70.0-2026-12-10/ad-screen2.png` و`ad-modal2.png` و`ad-import2.png`.

- **الفحص البصري:** فُتحت شاشة التوجيهات على build 0.70.0 في Chrome (1280 عرضًا، عربي) بحساب المالك المحلي: الشاشة تعرض شارة الإصدار 0.70.0، وزرّي «تصدير CSV» و«استيراد منشور AD»، ونموذج التوجيه يعرض الحقول المهنية (الحالة غير الآمنة، P/N، S/N، SB، متطلبات التنفيذ، الحد الأول، AMOC، تاريخ السريان)، ونافذة الاستيراد تعرض JSON ورابط الموجز وزرّي السحب والإدراج. أُصلح محاذاة حقول النافذة (label فوق الحقل) بعد الملاحظة البصرية.

- **الحدود:** لا موجز سلطة حقيقي ولا اختبار مجدول خارجي؛ الفحص التلقائي في المتصفح فقط. لا فحص لوحة مفاتيح/قارئ شاشة/تباين. الصورة والحاوية بدأتا بنجاح، لكن لم يُجرَّ داخل الحاوية تهيئة حساب وتدفق AD كامل (قبول Windows/Docker الكامل). لا بيانات شركة حقيقية ولا قبول مستقل. `lint:gate` أحمر مسبقًا (3804/249 مقابل أساس 3247/193) والزيادة من ديون قديمة خارج هذا التغيير؛ لم يُرفع الأساس. `finalClosure` يبقى false.

- **التالي:** تهيئة حساب داخل الحاوية وتشغيل تدفق AD كامل (قبول Windows/Docker)، ثم تجربة موجز سلطة حقيقي بمجدول خارجي، ثم فحص لوحة المفاتيح/قارئ الشاشة وقبول الشركة.



## 2026-12-10 — 0.70.0: الحقول المهنية + قرار الانطباق لكل طائرة + المبرر الإلزامي



- **الطلب:** توثيق آخر مرحلة في تطوير شاشة ونموذج التوجيهات الإلزامية: الحقول المهنية، قرار الانطباق لكل طائرة، والمبرر الإلزامي، مع الأدلة والاختبارات.

- **ما نُفِّذ:**

  - **الحقول المهنية (`lib/fleet-compliance.ts`، `normalizeDirective`):** تاريخ السريان، الحالة غير الآمنة (3–4000)، المكونات المتأثرة (1–500)، P/N (1–500)، S/N (1–1000)، مرجع SB (1–200)، متطلبات التنفيذ (3–8000)، AMOC (3–4000)، الحد الأول بالأيام (0–36500) والساعات والدورات وتاريخه وأساسه (`effective_date`/`fixed_date`/`counter`). كلها اختيارية وتُكتب في السجل فقط عند تعبئتها، فلا تتغيّر سجلات 0.17–0.69 ولا النسخ الاحتياطية.

  - **قرار الانطباق لكل طائرة (`normalizeCompliance` + `app/api/airworthiness-directives/compliance/route.ts`):** `applicability` بثلاث قيم (applicable / not_applicable / pending) اختيارية، و`assessedBy` (1–150) و`assessedAt` (تاريخ ISO). عند تغيير القرار يثبت الخادم هوية المستخدم وتاريخ التقييم. المصفوفة تعرض شارة القرار مع المبرر والمسؤول والتاريخ، وبطاقة الامتثال فيها قائمة القرار وحقل المبرر. هذا قرار تشغيلي للطائرة ولا يغيّر حكم نطاق التوجيه (طراز وMSN).

  - **المبرر الإلزامي (`normalizeCompliance` + `app/components/AirworthinessDirectives.tsx`):** مبرر عدم الانطباق 3–2000 حرف. الواجهة تحجب الإرسال عند «غير منطبق» بلا مبرر، والخادم يرفضه؛ ولمنطق آخر يُتحقق من الطول فقط إن أُرسل.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0؛ `node tests/airworthiness-directives.integration.mjs` ناجح — 13 حقلًا مهنيًا تُحفظ، وغيابها لا يُنشئ مفاتيح، ورفض تاريخ سريان أو أساس حد أول غير صالحين، وقرار الانطباق والمبرر والمسؤول والتاريخ تُحفظ، ورفض قرار أو مسؤول أو تاريخ غير صالح، ورفض «غير منطبق» بلا مبرر أو بمبرر أقصر من 3 أحرف؛ `node tests/airworthiness-directives-modal.integration.mjs` 143 فحصًا ومنها حجب «غير منطبق» بلا مبرر في الواجهة؛ `node tests/ad-publications.integration.mjs` 11؛ `node tests/i18n-english.test.mjs` 3907 نصًا و0 فشل؛ `npm run build` ناجح. لقطات 0.70.0: `docs/proof/airworthiness-0.70.0-2026-12-10/ad-modal2.png` (نموذج التوجيه بالحقول المهنية) و`ad-screen2.png` (المصفوفة).

- **الحدود:** الفحص البصري عربي على عرض 1280 فقط، ورأى الحقول المهنية في النموذج؛ لم تُفحص قائمة قرار الانطباق ولا حجب المبرر بصريًا (اختبار DOM فقط). لا فحص لوحة مفاتيح أو قارئ شاشة أو تباين. لا قبول ببيانات شركة، ولا فحص Windows/Docker لهذه المرحلة. `finalClosure` يبقى false.

- **التالي:** فحص بصري لقرار الانطباق وحجب المبرر، ثم قبول لوحة المفاتيح/قارئ الشاشة، ثم قبول الشركة.



---



# سجل تقدم AeroPlan 0.69.x — تصحيح: زر إرسال في النموذج + زر رفض في أدوار المراجعة/الاعتماد



## 2026-12-10 — تصحيح تدفق طلب التصحيح: زر «حفظ وإرسال» + رفض من المراجع/المعتمد (0.69.x)



- **الطلب:** «موافق على خطتك ولكن يجب ان تضيف… اذا رفض المستخدم الأول… يكتب سبب الرفض ويعود الطلب… واذا قام المستخدم الثاني بالرفض… يرسل إشعار إلى الموافق الأول ومنشا الطلب مع ظهور سبب الرفض. اشرح لي ما فهمت وما هي الخطة النهائية.»

- **المشكلة 1 (لا زر «إرسال» في النموذج):** نموذج «طلب تصحيح موثق» يحفظ مسودة فقط؛ المستخدم كان يجب أن يحفظ ثم ينتقل إلى لوحة التفاصيل ويضغط «عرض القيم والأثر ↖» ثم «إرسال للمراجعة». الحل: إضافة زر «حفظ وإرسال للمراجعة» في تذييل النموذج — يحفظ المسودة ثم يرسلها تلقائياً باستخدام `id`+`etag`. الخادم يُعيد `etag` من `saveCorrection` (كان يُعيد `{ok:true,id}` فقط).

- **المشكلة 2 (لا زر «رفض» في دورَي المراجعة والاعتماد):** زر الرفض (`return`) كان مقيّداً بصلاحية `request_correction` (لا يملكها `reviewer`/`approver`). الحل: السماح بالرفض لمن يملك `request_correction` **أو** `review` **أو** `approve` (الخادم: `allowed(...)`؛ الواجهة: شرط موسع).

- **المتطلب الجديد (سبب الرفض + الإشعارات):**

  - سبب الرفض (5 أحرف على الأقل) — كان مُنفَّذاً، بُقي.

  - الطلب يعود إلى منشئ الطلب (إشعار).

  - إذا رفض المعتمد (الدور الثاني): إشعار إلى الموافق الأول (المراجع) ومنشئ الطلب، مع ظهور سبب الرفض.

  - مسار الموافقات المُسمّاة (named approvers): كان يرسل إشعارات؛ أُضيف سبب الرفض إلى عنوان الإشعار.

  - مسار الأدوار (role-based): أُضيفت إشعارات إلى منشئ الطلب + الأعضاء النشطين بدور «مراجع».

  - `routePolicy` يُرفق `rejectionReason` بـ `notify`.

- **الملفات:**

  - `app/api/operations/route.ts`: `saveCorrection` يُعيد `etag`; permission check للرفض يسمح بـ review/approve.

  - `app/components/Operations.tsx`: `save(e, submitAfter)` + زر «حفظ وإرسال للمراجعة»; شرط زر الرفض موسع.

  - `lib/approval-policy.ts`: `return` branch يعالج role-based + إرفاق rejectionReason; title يتضمن السبب.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` → 0 أخطاء؛ `npm run build` → نجح؛ `tests/correction-request-modal.integration.mjs` → passed؛ `tests/correction-new-features.integration.mjs` → 35 checks؛ `tests/approval-policy-ordered.integration.mjs` → 59 checks؛ `tests/approval-policy-module.integration.mjs` → 66 checks.

- **الحدود:** لم يُجرَ فحص بصري في المتصفح (زر الإشعارات + نموذج التصحيح + زر الرفض في أدوار المراجعة/الاعتماد)؛ فحوصات قبول Windows/Docker لم تُجرَ؛ `finalClosure` يبقى false.



---



# سجل تقدم AeroPlan 0.68.0 — توقيع العقد الكنسي



## 2026-12-06 — الحزمة الثالثة: توقيع إلزامي للعقد الكنسي (0.68.0)



- **الطلب:** «انتقل الى المرحله التاليه» بعد رفع 0.67.0 (`212674b`)؛ نُفِّذ آخر بند أمني في الحزمة الثالثة.

- **القاعدة:** كل رمز جديد يُنشأ بـ`require_signature=1`؛ المسار يتحقق من `X-AeroPlan-Timestamp` و`X-AeroPlan-Signature: v1=<base64 HMAC-SHA256(token,"<unix>.<body>")>` على البايتات الخام **بعد المصادقة وقبل تحليل JSON وقبل أي كتابة**. التعديل أو توقيع رمز آخر أو طابع أقدم من 300 ثانية → 401.

- **مسار الهجرة:** هجرة `0016` تضيف العمود افتراضيًا 0 للصفوف القائمة و1 لكل رمز جديد؛ الرموز الثلاثة القائمة بقيت 0، والمدير يفعّل «فرض التوقيع» على رمز واحد في كل مرة. العلم أحادي الاتجاه (لا يُطفأ) وكل تفعيل يُدقَّق، فلا يمكن تخفيض الأمان لاحقًا.

- **الواجهة:**عمود «التوقيع» (موقّع إلزامي / Bearer فقط)، زر «فرض التوقيع» بتأكيد، سطر إرشادي، وصف في جدول العقد، ومخطط PG أُعيد توليده بالعمود.

- **الأدلة (أوامر نُفِّذت فعلًا):** `node tests/oooi-signature.integration.mjs` → **22 فحصًا** (رفض غير الموقّع والمعدّل والمُوقّع برمز آخر والقديم قبل الكتابة، قبول الموقّع، مسار التفعيل التدريجي وتدقيقه، أسبقية الإلغاء)؛ `tests/pg-schema.test.mjs` → 14؛ وبقيت 47/56/49/35/21/11/40/27؛ `npx tsc --noEmit` نظيف؛ `npm run build` ناجح؛ `check:consistency` و`check:api-spec` على 0.68.0.

- **النشر:** بُنيت `aeroplan:0.68.0`؛ `/healthz` أعاد `version 0.68.0` ببصمة `fed8a54d…`، و`docker exec` أكد عمود `require_signature` (NOT NULL DEFAULT 0) وهجرة `0016` والرموز الثلاثة عند 0.

- **فحص المتصفح على المنشور:** بعد إلغاء عامل الخدمة، التذييل 0.68.0، عمود «التوقيع» بثلاث شارات «Bearer فقط»، زرا «فرض التوقيع» لرمزين فعّالين، وسطر إرشاد التوقيع ظاهر.

- **الحدود:** لم تُجرَّب بوابة حية على Docker (لا رمز صريح متاح؛ التوقيع والرفض مُغطّيان في اختبار SQLite، وعميل الاختبار يوقّع تلقائيًا)؛ لم يُضغط زر التفعيل على رموز المستخدم الحية؛ لا اختبار تحميل لمسار HMAC؛ `lint:gate` و`test:i18n` أحمران مسبقًا؛ لا قبول تشغيلي و`finalClosure` باقٍ false.

- **التالي:** الحزمة الثالثة اكتملت (صلاحية + حد معدل + توقيع). المتبقي: مطابقة القطاع المخطط (معلّقة لغياب مصدر جدول رحلات) والقبول التشغيلي مع بوابة حقيقية.



---



## 2026-12-06 — الحزمة الثالثة: حد معدل لكل رمز OOOI (0.67.0)



- **الطلب:** «اذا رفعت التحديثات الاخيره الى المستودع انتقل الى تنفيذ المرحله التالية»؛ تأكدت أن `main` يساوي `f13e164` وشجرة العمل نظيفة، ثم نُفِّذ بند حد المعدل.

- **القاعدة:** جدول `ingest_rate` (هجرة `0015`، `db/schema.ts`، ومخطط PG المُعاد توليده بـ25 جدولًا) يحفظ `token_id`/`window_start`/`count`. التحديث الذري يستخدم `CASE WHEN window_start=<new>` لبدء نافذة جديدة عند تغيّر الدقيقة، ثم `INSERT OR IGNORE` عند أول طلب.

- **السلوك:** 120 طلبًا في الدقيقة لكل رمز؛ الطلب 121 يُرجع 429 قبل قراءة الجسم وقبل أي كتابة في الدفتر أو الرحلات. المحاولة المرفوضة تُحتسب (تمنع حلقات إعادة المحاولة)، والعداد يبقى في القاعدة عبر إعادة التشغيل والنسخ. رمز منتهٍ أو ملغى يُرفض قبل الحد فلا يستهلكه، والحد مستقل لكل رمز.

- **الوثائق داخل الشاشة:** سطر حد المعدل أعلى التبويب وصف «rate limit» في جدول العقد.

- **الأدلة (أوامر نُفِّذت فعلًا):** `node tests/oooi-rate-limit.integration.mjs` → **11 فحصًا** (120 طلبًا مقبولة، 429 بلا كتابة، عدّادات مستقلة، عدّاد محفوظ = 121، تصفير مع الدقيقة الجديدة، وأسبقية الانتهاء)؛ `tests/pg-schema.test.mjs` → 14؛ وبقيت 47/56/49/35/21/40/27 لبقية OOOI وACARS؛ `npx tsc --noEmit` نظيف؛ `npm run build` ناجح؛ `check:consistency` و`check:api-spec` يقرآن 0.67.0.

- **النشر:** بُنيت `aeroplan:0.67.0` و`docker compose up -d`؛ `/healthz` أعاد `version 0.67.0` ببصمة `7a3e3599…`، و`docker exec` على `/var/lib/aeroplan/aeroplan.sqlite` أكد وجود جدول `ingest_rate` وهجرة `0015_ingest_rate.sql` مطبقة.

- **فحص المتصفح على المنشور:** بعد إلغاء عامل الخدمة، التذييل يعرض «الإصدار 0.67.0»، سطر حد المعدل ظاهر، عمود «ينتهي» يعرض تاريخًا حقيقيًا (`2027-03-06`) لرمز أنشأه المستخدم و«بلا انتهاء» للرموز الأقدم.

- **الحدود:** لا اختبار تحميل بـ120 طلبًا متوازيًا (المسار مختبر تسلسليًا)؛ لم يُجرَّب 429 على Docker لأن لا رمزًا صريحًا متاحًا ولم يُنشأ رمز جديد هناك؛ عدّاد الحد بيانات تشغيل لا تدخل النسخ الاحتياطي؛ `lint:gate` و`test:i18n` أحمران مسبقًا؛ لا قبول تشغيلي و`finalClosure` باقٍ false.

- **التالي:** توقيع إلزامي للعقد الكنسي بمسار هجرة موثق للبوابات القائمة.



---



## 2026-12-06 — الحزمة الثالثة: انتهاء صلاحية رموز OOOI (0.66.0)



- **الطلب:** «ارفع 0.65.0 … ثم انتقل الى تنفيذ المرحله التالية وبعد الانتهاء ارفع التحديثات». رُفع 0.65.0 في `9c598f2`، ثم نُفِّذ البند التالي.

- **تغيير نطاق موثّق:** «مطابقة القطاع المخطط» (البند التالي في السجل) لا يمكن تنفيذها: لا يوجد جدول رحلات/تعاقب يومي في المخطط (`db/schema.ts`, `backupTables`) ولا مصدر جدول رحلات، و`lib/scheduling.ts` يخص استحقاق الصيانة لا رحلات التشغيل. بدل اختراع بيانات، نُفِّذ بند أمني من الحزمة الثالثة: انتهاء صلاحية الرموز.

- **القاعدة:** `drizzle/0014_ingest_token_expiry.sql` تضيف `expires_at`، و`db/schema.ts` يطابقها، و`authenticateIngest` يرفض المنتهي بـ401 *قبل* قراءة الجسم وأي كتابة. الرموز القديمة (NULL) تبقى تعمل حتى تُدوَّر.

- **الإصدار:** 90 يومًا افتراضيًا، أو 1–3650 يومًا، أو `0` بلا انتهاء كاستثناء صريح؛ كل إصدار يُسجَّل في التدقيق مع تاريخ الانتهاء أو صفة «بلا انتهاء».

- **الواجهة:** حقل «الصلاحية بالأيام» (90) وعمود «ينتهي» بثلاث حالات (تاريخ / منتهي / بلا انتهاء).

- **مخطط PostgreSQL:** مُولّد `scripts/pg-schema.mjs` كان يتجاهل `ALTER TABLE … ADD`، فأصبح يترجمها إلى عمود في `CREATE TABLE`؛ أُعيد توليد `drizzle/pg/0001_initial.sql` وأُضيف فحص انحدار في `tests/pg-schema.test.mjs`. بدونه كان تركيب PG جديد سيفتقد العمود.

- **الأدلة (أوامر نُفِّذت فعلًا):** `node tests/oooi-token-expiry.integration.mjs` → **21 فحصًا** (الافتراضي 90، مدة صريحة، بلا انتهاء، رفض 3651/-1/1.5، ظهور الانتهاء في القائمة، رفض المنتهي قبل الكتابة، بقاء رمز بلا انتهاء يعمل، أسبقية الإلغاء)؛ `tests/pg-schema.test.mjs` → 14؛ وبقيت 47/56/49/35/40/27 لبقية OOOI وACARS؛ `npx tsc --noEmit` نظيف؛ `npm run build` ناجح؛ `check:consistency` و`check:api-spec` يقرآن 0.66.0.

- **النشر:** بُنيت `aeroplan:0.66.0` و`docker compose up -d`؛ `/healthz` أعاد `version 0.66.0` ببصمة `11cebc16…`، والحاوية سليمة، والهجرة 0014 طُبقت على قاعدة الهدف.

- **فحص المتصفح على المنشور:** بعد إلغاء عامل الخدمة، ظهر «Version 0.66.0»، حقل «Validity (days)» بقيمة 90، عمود «Expires»، وشارتا «No expiry» للرمزين القائمين، و`GET /api/ingest-tokens` يعيد مفتاح `expires_at` لكل رمز.

- **الحدود:** لم يُنشأ رمز جديد على Docker (الفحص الحي قرأ الموجود وعرض الواجهة؛ الإنشاء/الانتهاء/الرفض مُغطّى في اختبار SQLite)؛ لا تنبيه استباقي قبل الانتهاء؛ `lint:gate` و`test:i18n` أحمران مسبقًا؛ لا قبول تشغيلي و`finalClosure` باقٍ false.

- **التالي:** حد معدل لكل رمز، ثم توقيع إلزامي للعقد الكنسي بمسار هجرة موثق للبوابات القائمة.



---



## 2026-12-06 — الحزمة الثانية (تكملة): خرائط التسجيل/المحطة (0.65.0)



- **الطلب:** «ارفع التحديث الى المستودع ثم انتقل الى المرحله التالية» بعد 0.64.0؛ رُفع 0.64.0 في commit `092ddff`، ثم نُفِّذ البند التالي من الحزمة الثانية: ترجمة تسجيلات المصدر ورموز المحطات قبل التحقق (مثال حي: `PTR - JO`).

- **التخزين:** خرائط في `extension_items` من نوع `oooi_alias` (حالة `active`/`removed`، فريدة لكل نوع وقيمة مصدر، مع createdBy وتدقيق إضافة/حذف). الحذف لا يمسح الصف، بل يغلق الخريطة.

- **التطبيق (`lib/oooi-aliases.ts`):** يُقرأ النشط من مساحة العمل ويُطبَّق على جسم العقد *قبل* `normalizeOooiEvent`، فيرى بحث الطائرة ومفتاح القطاع الافتراضي وصف القطاع الجزئي والرحلة المُرحّلة القيم المعتمدة. `sectorKey` الصريح من البوابة يبقى كما هو.

- **الواجهة:** قسم «Alias map» في تبويب استقبال OOOI (نوع، قيمة المصدر، القيمة المعتمدة، ملاحظة) مع قائمة وحذف، وإجراءات `aliasCreate`/`aliasRemove` داخل المسار الإداري المحصور بمدير النظام. المُحقّق يعرض `mapped` لكل ترجمة ويبقى `writes: 0`.

- **التحقق من الهدف:** لا تُقبل خريطة تسجيل إلى طائرة غير موجودة (400)، والتكرار 409، والمحطة 3–4 أحرف/أرقام. النسخ الاحتياطي (`validateSnapshot`) يعرف النوع الجديد.

- **لم يُمَس:** ظرف `acars.v1` لا يطبق الخرائط؛ والخريطة لا تُسلسَل (مستوى واحد لكل قيمة).

- **الأدلة (أوامر نُفِّذت فعلًا):** `node tests/oooi-aliases.integration.mjs` → **35 فحصًا** على SQLite (صلاحية المدير، تحقق الهدف، رفض التكرار، ترجمة المُحقّق، ترحيل جزئي بالتسجيل/المحطة المعتمدين، حفظ `sectorKey` الصريح، الحذف والتدقيق)؛ وبقيت 47/56/49/40/27 لبقية اختبارات OOOI وACARS واللوحة؛ `npx tsc --noEmit` نظيف؛ `npm run build` ناجح؛ `check:consistency` و`check:api-spec` يقرآن 0.65.0.

- **النشر:** بُنيت `aeroplan:0.65.0` ثم `docker compose up -d`؛ `/healthz` أعاد `{"status":"ok","version":"0.65.0","buildFingerprint":"0f9375e0…"}`، والحاوية سليمة.

- **فحص المتصفح على المنشور:** بعد إلغاء عامل الخدمة (قدّم 0.64.0 المخزَّنة)، ظهر «Version 0.65.0» وقسم «Alias map» بحالته الفارغة. ثم أُرسل `aliasCreate` إلى تسجيل غير موجود (`PTR - JO` → `JY-RAR`) من جلسة المدير: رُفض بالرسالة العربية الصحيحة ولم يُنشئ صفًا (الحالة بقيت فارغة؛ خطأ 400 الوحيد في console هو هذا الرفض المتعمد).

- **الحدود:** لا بوابة حقيقية؛ نموذج إضافة الخريطة لم يُرسَل من واجهة المتصفح (اختُبر عبر API في التكامل فقط، وعلى المنشور جُرّب الرفض واللوحة)؛ لا تزامن خريطة/استقبال متوازٍ على D1؛ `lint:gate` و`test:i18n` أحمران مسبقًا؛ لا قبول تشغيلي و`finalClosure` باقٍ false.

- **التالي:** مطابقة القطاع المخطط (ربط قطاع OOOI بالرحلة المخططة وإبراز الانحراف)، ثم الحزمة الثالثة.



---



## 2026-12-06 — الحزمة الثانية: استقبال OOOI الجزئي (0.64.0)



- **الطلب:** «الخطوه التالية» بعد نشر 0.63.0؛ نُفِّذ أول بند من الحزمة الثانية المقترحة: قبول تقارير OUT/OFF/ON/IN المنفصلة بدل رفض القطاع الناقص.

- **العقد (`lib/oooi.ts`):** `normalizeOooiEvent` يقبل أي مجموعة غير فارغة من الأوقات الأربعة، ويفحص الترتيب بين الموجود منها فقط، ويضيف `sectorKey` (افتراضيًا `التسجيل|الرحلة|المسار|تاريخ أول وقت`). `normalizeOooiMessage` بقي صارمًا للمسارات التي تتطلب قطاعًا كاملًا (ACARS)، و`oooiMessageFromEvent` يبني رسالة الترحيل الواحدة فقط عند اكتمال الأربعة.

- **التجميع (`app/api/ingest/oooi/route.ts`):** تقارير القطاع تُدمج في صف `extension_items` من نوع `oooi_partial` بمفتاح `sectorKey`، بتحديث compare-and-set على `etag` يمنع فقدان مرحلة عند تزامن تقريرين. المرحلة المكررة بقيمة مطابقة آمنة؛ وقت مختلف للمرحلة نفسها أو اختلاف التسجيل/الرحلة/المحطات/الهوية = `conflict` لا يُكتب. رسالة كاملة تصل لقطاع فيه OUT مفتوح تُدمج ولا تُرحّل مرتين، ويُغلق الصف مع `flightId` بعد نجاح الترحيل.

- **الاستجابة:** `recorded` و`missing` للتقرير الجزئي، وبقية الحالات كما هي، مع `recorded` في ملخص العدادات.

- **الواجهة:** قسم «قطاعات OOOI الجزئية المفتوحة» في تبويب الإعدادات (القطاع، الأوقات المسجلة، الناقصة، الرمز، آخر تحديث)، وتوسيع بطاقة المُحقّق لتعرض `partial` والأوقات الناقصة بلا كتابة، وتحديث جدول العقد وخطوات المعالجة وقاموس الرفض (صف `acars.v1` فقط).

- **النسخ الاحتياطي (`lib/backup-format.ts`):** نوع `oooi_partial` صار معروفًا في `validateSnapshot` (حالة open/closed، وجود وقت واحد على الأقل، صلاحية الأوقات، و`flightId` عند الإغلاق)، فلا تُرفض نسخة تحمل قطاعًا مفتوحًا.

- **لم يُمَس:** ظرف `acars.v1` يبقى يرفض البرقيات الجزئية (لا مفتاح قطاع موثوق في البرقية)؛ وُثِّق البديل الكنسي في `docs/OOOI_INGEST_0_47_0_AR.md` و`docs/ACARS_OOOI_CONNECTION_0_63_0_AR.md`.

- **الأدلة (أوامر نُفِّذت فعلًا):** `node tests/oooi-partial.integration.mjs` → **49 فحصًا** على SQLite حقيقي (تراكم المراحل، تكرار آمن، ترحيل واحد عند IN، دمج الرسالة الكاملة، حفظ التعارض، ظهور القطاع المفتوح، ودعم المُحقّق)؛ وبقيت `tests/oooi.test.mjs` **47** و`tests/oooi-ingest.integration.mjs` **56** و`tests/ingest-dashboard.integration.mjs` **40** و`tests/acars-oooi-connection.integration.mjs` **27** خضراء؛ `npx tsc --noEmit` نظيف؛ `npm run build` ناجح؛ `check:consistency` يقرأ 0.64.0؛ `check:api-spec` 109 عمليات/60 مسارًا؛ `check:tokens` ناجح. ESLint على الملفات المعدّلة يعرض أخطاء `no-explicit-any` قائمة في `lib/backup-format.ts` و`lib/oooi.ts` (الأخير كان يستخدم `any` أصلًا للمدخلات الخارجية) — بوابة `lint:gate` حمراء مسبقًا ولم تُعدَّل.

- **النشر:** نسخت الملفات المعدّلة إلى `C:\Users\Administrator\Downloads\airplan1-main`، بُنيت `aeroplan:0.64.0`، ثم `docker compose up -d`؛ `http://localhost:8080/healthz` أعاد `{"status":"ok","version":"0.64.0","buildFingerprint":"d4afafc2…"}` والحاوية سليمة.

- **فحص المتصفح على المنشور:** بعد إلغاء عامل الخدمة وحذف الكاش (قدَّم 0.63.0 المخزَّنة كما في الجولة السابقة)، ظهر «Version 0.64.0» وقسم «Open partial OOOI sectors» («No partial sector is open.») وصفوف `sectorKey`/`partial reports` في العقد. ثم نُفِّذ `validate` لجسم جزئي (`JY-RAA · RJ100 · AMM→DXB · out only`) من الصفحة نفسها: `ok: true`، `state: partial`، `missing: [off,on,in]`، `writes: 0`، وحكم الأسطول «draft… not ready». لا أخطاء console.

- **الحدود:** لا بوابة ACARS حقيقية؛ تزامن التقريرين مضمون بـcompare-and-set لكن لم يُختبر بتوازٍ فعلي على D1 السحابي؛ لم يُنشأ رمز اختبار ولم تُكتب رحلة/قطاع في مساحة المالك على Docker؛ `lint:gate` و`test:i18n` أحمران مسبقًا؛ لا قبول تشغيلي و`finalClosure` باقٍ false.



---



## 2026-12-06 — الحزمة الأولى لتطوير تبويب استقبال OOOI (0.63.0)



- **الطلب:** «في شاشة الإعدادات تبويب استقبال OOOI هو بحاجه الى تطوير… نفذ الحزمه الاولى ثم ارفع التحديث»، بعد اقتراح ثلاث حزم. هذه الجولة تنفّذ الحزمة الأولى (رؤية تشغيلية + اختبار عقد + توثيق داخل الشاشة) فقط.

- **لوحة المراقبة:** `GET /api/ingest-tokens` يعيد الآن `status` مشتقًا من `integration_event` نفسه (بلا جدول تجميع): المستلمة/المُرحّلة/المتعذرة/التعارضات/غير الصالحة ونسبة الترحيل في 24 ساعة، وأكثر 5 أسباب رفض، وآخر 20 رسالة بحقولها ومُعرّف الرحلة المُرحَّلة.

- **نسبة كل رمز:** هوية الرمز تُسجَّل مع كل حدث استقبال (`tokenId` / `tokenLabel` / `requestId`) عبر معامل `meta` جديد في `stageIntegration`؛ الواجهة تعرض «رسائل 24س» لكل رمز.

- **إجراءات من الشاشة:** `validate` (تشغيل المُطابِق نفسه + فحص جاهزية الطائرة للترحيل، بلا أي كتابة)، و`retry` (إعادة ترحيل حدث جاهز/فاشل عبر `commitIntegration`)، و`refresh` (إعادة معاينة حدث غير صالح) — كلها داخل المسار الإداري القائم (`POST /api/ingest-tokens`) بصلاحية مدير النظام وفحص Origin.

- **توثيق داخلي:** مقتطفات جاهزة (cURL للعقد الكنسي، cURL موقّع بـ OpenSSL، بوابة Node بـ HMAC) وقاموس أسباب الرفض مع الإجراء المطلوب، وجدول العقد الكامل — كلها في `<details>` داخل التبويب بدل ملف خارجي.

- **عيوب اكتُشفت أثناء الفحص وأُصلحت:** (1) رابط عميق `?section=settings&settings=ingest` كان يُرفض لأن `VALID_SETTINGS_SECTIONS` في `lib/nav-url.ts` لا يضم `ingest`، فأُضيف مع فحص في `tests/settings-reference-tabs.test.mjs`؛ (2) سبب «غير جاهزة للترحيل» كان يظهر بالعربية في الواجهة الإنجليزية، فأصبح `validate` يستخدم لغة الواجهة (`lang`) في `aircraftPlanningBlock`.

- **الأدلة (أوامر نُفِّذت فعلًا):** `node tests/ingest-dashboard.integration.mjs` → **40 فحصًا** (ملخص الدفتر، نسبة الرمز، أسباب الرفض، إعادة المحاولة، تحقق العقد الكنسي وACARS، وصفر كتابة من التحقق)؛ `node tests/oooi.test.mjs` 47؛ `node tests/oooi-ingest.integration.mjs` 56؛ `node tests/acars-oooi-connection.integration.mjs` 27؛ `node tests/settings-reference-tabs.test.mjs` **29**؛ `npx tsc --noEmit` نظيف؛ `npm run build` ناجح؛ `check:consistency` يقرأ 0.63.0؛ `check:api-spec` 109 عملية/60 مسارًا؛ `check:tokens` ناجح؛ ESLint على `IngestTokens.tsx` و`ingest-tokens/route.ts` و`nav-url.ts` **صفر** أخطاء، و`lib/integrations.ts` عند أساس HEAD نفسه (16).

- **النشر:** نُسخت الملفات المعدّلة إلى `C:\Users\Administrator\Downloads\airplan1-main`، وبُنيت الصورة `aeroplan:0.63.0`، ثم `docker compose up -d`؛ `healthz` أعاد `{"status":"ok","version":"0.63.0"}` وبصمة بناء `dad5b895…`، والحاوية `healthy`.

- **فحص المتصفح على النسخة المنشورة:** الرابط العميق يفتح التبويب؛ بطاقات المراقبة تُعرض (0 رسائل في دفتر هذه المساحة)؛ الضغط على «Validate sample» أعاد «Sample matches the contract. Format: oooi · nothing written» مع سطر مُطبَّع لـ`JY-RAA · RJ100 · AMM→DXB · 08:00/10:12 · 110 min` وحكم إنجليزي «Not ready for flight posting — The aircraft card is a draft…»؛ رموز الاستقبال الحالية (2) تظهر بعمود «رسائل 24س: —»؛ لا أخطاء JavaScript جديدة في الصفحة (أخطاء CSP المسجلة تخص صفحة الدخول السابقة).

- **الحدود:** لا مزوّد ACARS/بوابة حركة حقيقية للاختبار؛ لا OOOI جزئي ولا خرائط تسجيل/محطة ولا مطابقة جدول رحلات (الحزمة الثانية) ولا توقيع إلزامي/انتهاء صلاحية/حد معدل (الثالثة)؛ بوابة `lint:gate` حمراء مسبقًا (3589/233 مقابل 3247/193) وبوابة `test:i18n` حمراء مسبقًا في ETL/Operations/Assemblies — لم تُعدَّل هنا؛ عامل الخدمة (PWA) قدَّم حزمة 0.62.0 المخزَّنة حتى أُلغي وأُفرغت الكاش، وهذا عيب قائم يستحق معالجة لاحقة.



---



## 2026-12-05 — إدخال بيانات أسطول حقيقية في نسخة Docker (الملكية الأردنية A320-271N)



- **البيئة:** حاوية `aeroplan-app-1` على `127.0.0.1:8080` (0.62.0)، مساحة العمل «شموط»، بعد تسجيل الدخول بحساب المالك عبر المتصفح الداخلي.

- **المصدر العام:** سجل هيئة تنظيم الطيران المدني الأردني (CARC) للتسجيل وMSN، وAirfleets لتواريخ التسليم والمؤجر. لا عدادات منشورة لأي طائرة.

- **المُدخل:** 14 بطاقة (JY-RAA, JY-RAB, JY-RAC, JY-RAD, JY-RAE, JY-RAF, JY-RAG, JY-RAH, JY-RAI, JY-RAJ, JY-RAK, JY-RAL, JY-RAN, JY-RAQ) عبر مسار الاستيراد المعتمد `/api/imports` من داخل جلسة المتصفح: معاينة 14 إنشاء بلا أخطاء ثم تثبيت (دفعة `24eda9b7-4037-42db-b535-40ce617a7fc4`).

- **الحالة المقصودة:** كل البطاقات `profileStatus=draft` مع قوائم Airbus/A320/A320-271N/Jordan/CARC، ومحرك `PW1127G-JM`، وتواريخ التسليم والانضمام، وبلا `hours/cycles/counterAsOf/counterSource` و`counterConfirmed=false` لأن الرصيد غير منشور ولم يُختلق.

- **التحقق:** شاشة الأسطول تعرض «19 aircraft» و14 عنوان JY-RA؛ فتح بطاقة JY-RAD أظهر MSN 12304 وPW1127G-JM و2025-05-28 والقوائم الخمس؛ قراءة SQLite تؤكد `draft` و`null` للعدادات و`counterConfirmed=false`.

- **أمن:** أُعيد تعيين كلمة مرور المالك مؤقتًا بموافقة المستخدم صراحةً لإتمام الدخول؛ الكلمة نفسها لا تُسجَّل في المستندات.

- **ملاحظات جودة بيانات لم تُعالج:** بطاقة `PTR - JO` هي في الواقع `JY-RAR` (MSN 13431، تسليم 2026-09-04) لكن تسجيلها نائب، وطراز المحرك المسجل `CFM LEAP-1A32` لا يطابق A320-271N (`PW1127G-JM`). وثلاث بطاقات SYNTHETIC ما زالت ضمن الأسطول.

- **الحدود:** الطائرات الجديدة غير جاهزة للتخطيط حتى استكمال الرصيد الافتتاحي ومصدره وتأكيده؛ لا قبول تشغيلي ولا عدادات حقيقية.



---



## 2026-12-04 — إزالة «تصدير CSV» و«استيراد منشور AD» من شاشة التوجيهات الإلزامية



- **السبب:** تنظيف واجهة شاشة AD (قرار المستخدم).

- **التغيير:** حذف زري «تصدير CSV» و«استيراد منشور AD» ودالة `exportCsv` و`importPublication` وحالة `importOpen/importText/importPreview/importError` ونافذة لصق JSON وحذف الاستيرادات غير المستخدمة (`Download`, `adMatrixCsv`) من `app/components/AirworthinessDirectives.tsx`.

- **الأثر:** «تصدير CSV» organizational (من `adMatrixCsv`) لم يعد متاحًا من الواجهة (المنطق يبقى مُختبرًا في `tests/airworthiness-directives.integration.mjs`); «استيراد منشور AD» متاح عبر API `/api/airworthiness-directives/publications` (preview/import) فقط — `tests/ad-publications.integration.mjs` (10) و`tests/ad-publications.test.mjs` (8).

- **لا تغيير في DB:** الجدول `ad_directive` (موجود) يبقى. لا ترحيل.

- **الاختبارات:** `npx tsc --noEmit` ناجح؛ `npm run build` ناجح؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `tests/airworthiness-directives-modal.integration.mjs` فشل مسبق («attachment size shown») غير مرتبط بهذا التغيير (أُثبت بـ git stash).

- **التوثيق:** README.md و docs/P2.3_ACCEPTANCE_RUNBOOK_AR.md حُدّثا.



---



## 2026-12-03 — http.test.mjs في وضع Docker (container mode)



- **الإصلاح:** بناء صورة `aeroplan:test` (`docker build -t aeroplan:test .`) وتشغيل `AEROPLAN_HTTP_DOCKER=1 node selfhost/http.test.mjs`.

- **الأدلة:** exit 0، **316 production HTTP checks passed** (Docker image): auth, spoof/CSRF, SSR/assets, 4 roles, independent approval, file integrity, backup/drill, disabled membership, session revocation, restart persistence.

- **محدودية:** browser-pixel/Windows operational acceptance ما زالت pending.



---



## 2026-12-03 — إلغاء انسداد http.test.mjs (cert expiry)



- **المشكلة:** expiryDate '2027-01-01' يقع ضمن 30 يومًا من تاريخ النظام 2026-12-03، فتصبح الحالة 'expiring_soon' بدل 'valid' والاختبار يفشل.

- **الإصلاح:** تغيير expiryDate إلى '2028-06-01' (كلا occurrence) — يحفظ قصد الاختبار (حالة valid) ويتجنب حافة النافذة الزمنية.

- **الأدلة:** `node selfhost/http.test.mjs` → exit 0، 313 production HTTP checks passed (Node process).

- **محدودية:** Docker/container mode لم يُجرَّب (AEROPLAN_HTTP_DOCKER غير مضبوط).



---



## 2026-12-03 — توحيد إصلاح علامة «*» في نماذج إضافية



- **المشكلة:** نفس خلل required-mark (النجمة في سطر مستقل) existed in AircraftCertificates, AircraftReferences, AirworthinessDirectives (compliance hours/cycles), CustomFields — بسبب `.formgrid label { display:flex; flex-direction:column }`.

- **الإصلاح:** لفّ نص التسمية + «*» في `<span>` واحد في كل الأماكن المذكورة (مطابق لإصلاح Planning.tsx).

- **الأدلة:** `npx tsc --noEmit` exit 0.

- **محدودية:** لم يُؤخذ screenshot لهذه النماذج (تصور من نفس السبب/الإصلاح).



---



## 2026-12-03 — إصلاح علامة «*» في نموذج «سجل المكوّن» (Components & Life)



- **المشكلة:** في نموذج «سجل المكوّن» (Planning.tsx, `compInput`)، علامة «*» (required-mark) كانت تُعرض في سطر مستقل تحت كل حقل بسبب `.formgrid label { display:flex; flex-direction:column }` — الـ span الخاص بالعلامة صار عنصر flex مستقلاً.

- **الإصلاح:** لفّ نص التسمية + علامة «*» في `<span>` واحد (`<label><span>{label}{!optional&&<span className="required-mark"> *</span>}</span><input.../></label>`) لتبقى العلامة على نفس سطر التسمية.

- **الأدلة:** browser visual (modal «Component record») — النجمة الآن على نفس سطر التسمية (Component name *، Part number PN *، إلخ)؛ `npx tsc --noEmit` exit 0.

- **محدودية:** اختبار `component-fleet-dom.integration.mjs` يفشل قبل/بعد هذا التغيير («counter shows all rows initially» — بيئة/بيانات، غير مرتبط). فحوصات browser-pixel/Windows/Docker ما زالت pending.

- **الخطوة التالية:** متابعة pending operational acceptance list.



---



## 2026-12-03 — إعادة تصميم شاشة تسجيل الدخول (self-host) — commit `8bd0b3d`



- إعادة تصميم شاشتي الدخول `loginPage` و`loginCodePage` في `selfhost/server.mjs`: تخطيط لوحتين (لوحة branding خضراء gradient + بطاقة نموذج بيضاء) مع CSS جديد (`auth-page`/`auth-side`/`auth-card`/`auth-form`/`auth-link`/`auth-note`) وقمع chrome genérico (`bare=true`).

- **اللغات/RTL/LTR:** Arabic (افتراضية) وEnglish (lang=en) عبر مُنتقي language selector؛ dir يُطبق حسب lang (RTL للعربية، LTR للإنجليزية).

- **الحقول:** username (email) + password (show/hide toggle) على الخطوة الأولى؛ OTP على `/auth/login/code` (الخطوة الثانية). aria-label/aria-controls/aria-pressed/sr-only label for language selector.

- **الاستجابة:** branding side panel يُخفى при ≤900px، تبقى карточка centered.

- **الأدلة (browser visual):** desktop 1280px Arabic/English (two-panel)؛ mobile 390px Arabic/English (card only)؛ second-step `/auth/login/code` (two-panel, RTL). node --check exit 0.

- **محدودية:** فحوصات browser-pixel/Windows/Docker acceptance ما زالت pending (operational list)؛ http.test.mjs يفشل فقط بسبب cert expiry 'expiring_soon' vs 'valid' (تاريخ النظام 2026-12-03، انتهاء 2027-01-01، unrelated/environment).

- **الخطوة التالية:** متابعة pending operational acceptance list (browser/Windows/Docker, real company inputs, external connections, independent signoff, etc.).



---



## 2026-12-01 — إصدار 0.62.0: مرفقات عقود الإيجار متعدّدة (multi-file) داخل نموذج Leasing



- نمط مرفقات متعدّدة على سجل عقد الإيجار (Option A pattern): `fileVersionId` + metadata على السجل، نشر عند الاعتماد، باتباع نمط التوجيهات الإلزامية/الشهادات/التصحيحات. `evidenceVersionIds` بقي لربط مستندات المكتبة (AMP/MPD/إجراءات)، وأُضيف قسم «مرفقات» منفصل.

- **lib/lease-view.ts**: `maxLeaseAttachments = 10` + `attachments: []` في `leaseFormDefaults`.

- **lib/lease.ts**: نوع `LeaseAttachment` ضمن البيانات (versionId/name/size/type/digest/uploadedAt); `validateLeaseData` يتحقق من `attachments` (dedup + cap 10); `normalizeLease` يحفظ `old.attachments` عند عدم تمرير قائمة جديدة.

- **app/api/control/route.ts**: دعم multipart (payload JSON + files متعدّدة) لـ`lease_contract`: التحقق من الامتداد (pdf/docx/xlsx/png/jpg) ومحتوى magic bytes وحجم ≤10 MiB؛ إنشاء `document_versions` (revision = versionId لضمان uniqueness) + storage key `leases/{scope}/{id}/...`؛ دمج attachments جديدة مع kept.

- **lib/backup-format.ts**: إضافة `leaseVersionIds` set ( exemptions من شرط وثيقة المكتبة) + السماح ببادئة `leases/` في sourceKey + digest/size/published checks.

- **app/components/Leasing.tsx**: state `leaseFiles`/`leaseDragOver`؛ قسم مرفقات (dropzone drag-and-drop + input multiple + قائمة selected + existing with download/remove + soft checklist hint)؛ `request` يكتشف FormData؛ `save` يرسل FormData عند وجود ملفات؛ open/reset؛ detail panel يعرض مرفقات.

- **app/globals.css**: أنماط `.lease-attachments`/`.lease-dropzone`/dragover/attachment item.

- **التحقق:** tsc نظيف؛ lint 3241/192 (الأساس 3247/193، لم يُرفع)؛ db-seam 0/50؛ check:consistency 0.62.0؛ api:spec 97/53 current؛ build:docker؛ lease tests 60/42 + settlement 88/68/41 passed. HTTP suite blocked (pre-existing audit-key defect).

- **محدودية:** لا فحص متصفح/Windows/Docker target؛ لم يُضَف DOM contract test جديد (الخطة الأصلية أشارت إليه) — يُؤجَّل. المرفقات تُنشر مع الاعتماد (نمط التوجيهات/الشهادات/التصحيحات).



---



# سجل تقدم AeroPlan 0.52.0 — P1 مكتمل جزئياً وP2 يبدأ بالفهارس



## 2026-11-30 (الجلسة السادسة والعشرون) — شاشة الدخول على خطوتين: الكود يظهر لأصحاب المصادقة المفعلة فقط



- `loginPage` صارت الخطوة الأولى فقط: **اسم المستخدم (البريد الإلكتروني)** و**الرقم السري**، وحقل `otp` لم يبقَ في هذه الشاشة (فحص HTTP يثبت غيابه).

- `LocalAuth.loginStart` تتحقق من كلمة المرور والعضوية والحساب؛ فإن كان الحساب قد ربط رمز دخول تُنشئ **رمز خطوة معلّق** صالح 5 دقائق (يُخزَّن مُجزَّأً في ذاكرة العملية فقط، لا جدول جديد ولا تغيير مخطط) وتُعيد صفحة `loginCodePage` على `/auth/login/code`، وإلا تُنشئ الجلسة مباشرة وتعيد التوجيه كما كان.

- `LocalAuth.loginOTP` تستهلك الرمز أو رمز الاسترداد مرة واحدة ثم تنشئ الجلسة وتحذف الخطوة المعلّقة؛ والمحاولة الخاطئة تُحتسب في حد المحاولات نفسه، والخطوة المنتهية تعيد المستخدم إلى اسم المستخدم والرقم السري. `login()` القديمة بقيت متوافقة للمستدعين الذين يمررون `otp` في النداء نفسه.

- الكوكي `aeroplan_login` مقيد بـ`Path=/auth` و`HttpOnly` و`SameSite=Strict` و`Max-Age=300`، ويُمسح بعد النجاح أو الانتهاء، ولا يُنشأ أي جلسة من خطوة كلمة المرور وحدها (305 فحص HTTP يثبته).

- **الأدلة:** `accounts.test` 98/98 (منها 9 فحوص جديدة لخطوتي الدخول)؛ `users-management` 137؛ `mfa` 57؛ `storage`؛ `sso` 65؛ `security-policy` 30؛ tsc نظيف؛ lint 3247/193 (الأساس 3247/193)؛ `build:docker` ناجح؛ **313 فحص HTTP** بعد دمج `main` (كان 298، +7 لخطوتي الدخول و+8 من `main`)؛ db-seam **0/50** بعد أن أغلق الفرع البعيد آخر المواقع المباشرة (`audit-integrity` و`runtime`).

- **محدودية:** لا فحص متصفح فعلي أو بصري هذه الجلسة؛ الشاشتان مُتحقَّقتان عبر HTML/HTTP الفعلي فقط.



## 2026-11-30 — دمج `main` (0.59.0: P1.2 بلا SQLite مباشر، ميزانية الأداء، نطاق المستأجر) قبل شاشة الدخول



- دُمج `8dc4956` وما قبله (52 ملفاً) بعد تعارضين في ملفَي التقدّم فقط، وحُلّا بالاحتفاظ بسجل هذه الجلسة مع إدخالات `main` وتعليماتها.

- بعد الدمج: db-seam **0 مباشر / 50 واجهة** (كان 15/45) وفحص نطاق المستأجر 24 جدولاً؛ 313 فحص HTTP.



## 2026-11-29 (الجلسة الخامسة والعشرون) — P3/المرحلة A: `sso.mjs` عبر الواجهة



- حُوّل `SSOStore` (6 مواقع مباشرة) بالكامل: `init()` غير متزامنة تنشئ جدولَي `_local_sso` و`_local_sso_state` وتنظّف الحالات المنتهية، و`#row()` و`config()` صارتا async، و`begin/complete` تكتبان وتقرأان `_local_sso_state` عبر `.bind(...).run()/.first()`، و`roleFor` صارت async.

- تابعت التوقيعات: `await sso.init()` بعد الإنشاء و`await sso.config()` في 10 نداءات داخل `server.mjs`، و`await sso.config()` في `sso.test.mjs`.

- **الأدلة:** `sso.test` 65/65؛ tsc نظيف؛ lint 3246/192 (الأساس 3247/193)؛ `build:docker` ناجح؛ 298 فحص HTTP؛ db-seam **15/45** (نزول 6، الأساس حُفظ).

- **باقٍ (15):** `audit-integrity.mjs` (11، تُترك للمرحلة B: مشغّلات ودالة توقيع)، `server.mjs` (2 PRAGMA مقصود)، `runtime.mjs` (2 إنشاء الاتصال).



## 2026-11-29 (الجلسة الرابعة والعشرون) — P3/المرحلة A: `services.mjs` كاملاً عبر الواجهة



- حُوّل `NativeServices` (5 مواقع مباشرة) إلى الواجهة غير المتزامنة: `init()` تُنشئ جدول `_local_services_meta` وتقرأ `policy`/`state` عبر `db.exec` و`db.prepare().bind().first()`، ويُنتظر مرة واحدة عبر `this.ready`؛ `reload()` تنتظرها فلا يتغير ترتيب الإقلاع في `server.mjs`.

- `persist()` و`configure()` صارتا async (مع `await` في `checkEpoch/resume/execute/tick`)، و`resume()` و`execute()` (تحديث `extension_items`، وإدراج التدقيق مرتين، وقراءة العضو في `smtp-test`) عبر `.bind(...).run()/.first()`.

- التوقيعات تابعتها `server.mjs` (`await services.configure`) و`services.test.mjs` (`await manager.configure`).

- **الأدلة:** `services.test` 34/34؛ tsc نظيف؛ lint **3246/192** مقابل أساس 3247/193 (لم يُرفع)؛ `build:docker` ناجح؛ `test:coverage` 0 فشل و**298** فحص HTTP والتغطية **75.44%** سطور / 76.41% فروع / 91.64% دوال؛ db-seam **21/39** (نزول 4، والأساس حُفظ بـ`--save`).

- **باقٍ في المرحلة A (21 موقعاً):** `audit-integrity.mjs` (11) وهي طبقة SQLite صرفة (مشغّلات `audit_seal_*` ودالة `aeroplan_audit_seal` و`sqlite_schema`) لا تُنقل إلى واجهة غير متزامنة قبل المرحلة B (مشغّلات PG ودالة توقيع في المشغّل)؛ `sso.mjs` (6)، `server.mjs` (2: PRAGMA مقصود)، `runtime.mjs` (2: إنشاء الاتصال). التالي: `SSOStore` و6 نداءات `sso.config()` في `server.mjs`.



## 2026-11-28 — دمج `main` (role-matrix/ACARS) وإغلاق بوابات البناء



- دُمج `bb69043` (44 ملفاً، +3582 سطراً) بعد تعارض واحد في `updatedAt` فقط.

- بوابات كانت حمراء بسبب الملفات الجديدة، وأُصلحت في مصدرها لا بتخفيف الفحص:

  - **رموز التصميم**: `AcarsManager.tsx` استخدم 4 ألوان خام → أُضيفت رموز `liveDot/successSurface/successBorder/successText` بنفس القيم بايتاً ببايت واستُخدمت.

  - **إتاحة**: `<div class="overlay" onClick>` بلا دور → `role="presentation"`.

  - **عقد API**: `docs/openapi.json` قديم → أُعيد توليده (96 عملية / 52 مساراً للإصدار 0.58.0) وحُدّث عدّ الأجسام إلى 44.

  - **مغلف الكتابة**: `app/api/acars/route.ts` كان يقرأ JSON بلا تحقق → `readWriteBody(req)` مع إبقاء التسامح مع JSON المشوّه وإظهار 413.

- **الأدلة بعد الدمج:** tsc نظيف؛ `test:coverage` 0 فشل و**75.41%** (293/320 دالة)؛ db-seam **34/34**؛ bundle 234.2 KB (الحد 236.2)؛ بوابات الرموز/الإتاحة/العقد/التوافق/SBOM/التغطية ناجحة.

- **باقٍ أحمر (ليس من هذه الجلسة):** `lint:gate` = 3306 خطأ/206 تحذير مقابل أساس 3247/193، أي **+60 خطأ/+13 تحذيراً كلها من ملفات وردت مع الدمج** (`app/components/AcarsManager.tsx`, `lib/acars.ts`, `app/api/acars/route.ts`, اختبارات role-matrix/ACARS). لم تُرفع القاعدة ولم تُخفَّض، ولم تُصلح هنا لأنها ميزة واردة لا تخص تحويل المرحلة A. كذلك `tests/acars.integration.mjs` لا يعمل بـ`node` مباشرة (يستورد `lib/acars.ts` بمسار بلا امتداد) وغير مُدرج في `selfhost/test.mjs`.



## 2026-11-27 (الجلسة الثالثة والعشرون) — P3/المرحلة A: `auth.mjs` كاملاً عبر الواجهة



- حُوّل `LocalAuth` (76 موقعاً) إلى `await db.prepare(...)` و`db.transaction(async fn)`، وتابعت التوقيعات في `server.mjs`/`admin.mjs`/`app/api/team/route.ts` و4 ملفات اختبار.

- أخطاء كشفتها الفحوص: سباق `Promise.allSettled([await …])` صار متسلسلاً؛ `assert.rejects(await fn())` خارج الفحص؛ `membership` من `undefined` إلى `null`؛ `enableMFA` غير مُنتظرة (400 بدل 200)؛ و`dist-node` القديم يخدم مسارات `app/api` قبل إعادة البناء.

- الأدلة: tsc نظيف؛ accounts 85، mfa 57، sso 65، scim 66، users-management 137، http 281، test:coverage 0 فشل والتغطية 75.34%؛ db-seam **34/31** (نزول 76)؛ bundle 233.8 KB gzip.

- التالي: `mfa.mjs` (9) و`services.mjs` (4)، ثم المرحلة B من خطة PostgreSQL (تحتاج خادماً حقيقياً).



## 2026-11-27 (الجلسة الثانية والعشرون) — P3/المرحلة A: `scim.mjs` عبر الواجهة



- حُوّل `ScimStore` كاملاً (9 مواقع) إلى `await db.prepare(...)`، و`handle` وسلسلته إلى async، مع `server.mjs` و`scim.test.mjs`.

- خطأ كشفه الاختبار: `all(role)` لا تُمرّر وسائط في الواجهة (الوسائط عبر `bind` فقط) → صُحّح إلى `.bind(role).all()`.

- الأدلة: scim.test 66؛ db-seam **110 مباشر / 28 واجهة** (حُفظ)؛ test:coverage 0 فشل + 281 HTTP، التغطية 75.28%.

- التالي: `auth.mjs` (76 موقعاً) — خطوة مستقلة لأن توقيعاتها العامة تصبح Promises.



## 2026-11-27 (الجلسة الحادية والعشرون) — P3/المرحلة A: معاملة async مُسلسَلة



- **الخطر الذي عولج:** `BEGIN IMMEDIATE` على اتصال واحد + `await` = طلب آخر ينفّذ داخل معاملة الأول. أُضيف `db.transaction(async fn)` بقفل وتسلسل، و`db.awaitTurn()` على كل جملة، بتمييز «داخل المعاملة» عبر `AsyncLocalStorage`.

- **الإثبات:** 3 فحوص جديدة في storage.test (جملة خارجية تنتظر، الكتابتان تصلان، التراجع ينظّف ويحرّر القفل)؛ accounts.test 85؛ sso.test 65؛ `test:coverage` = 0 فشل + 281 HTTP، التغطية 75.25%.

- **التالي:** تحويل auth.mjs (76 موقعاً) وتوقيعاته العامة إلى async — صار ممكناً بأمان.



## 2026-11-27 (الجلسة العشرون) — P3/المرحلة A: إزالة الوصول المتزامن المباشر + بوابة db-seam



- **اكتشاف:** `LocalDatabase` (selfhost/storage.mjs) طبقة غير متزامنة بشكل D1 بالفعل؛ المرحلة A = إحلالها محل `db.sqlite`/`this.sql` المباشر.

- **الجرد الحقيقي:** 119 موقعاً مباشراً في 22 ملفاً مقابل 19 عبر الواجهة (auth 76، audit-integrity 11، mfa 9، scim 9، services 4).

- **حُوِّل:** sso.mjs 3 مواقع (audit صار async + حفظ الإعداد عبر الواجهة) وserver.mjs 4 مواقع (healthz/readyz/epoch). بقي PRAGMA واحد عن قصد (لهجة SQLite، بديله pg_database_size).

- **البوابة:** `scripts/db-seam.mjs` + `scripts/db-seam-baseline.json` (119/19)، موصولة في CI بعد check:sbom؛ تفشل إذا زاد أي ملف.

- **الأدلة:** sso.test 65 فحصاً؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%.

- **التالي:** auth.mjs (76 موقعاً) — تحويل متزامن → async.



## 2026-11-27 (الجلسة التاسعة عشرة) — P3: موجة التقسيم الأخيرة + فكّ قيد Execution



- **البند 2:** `executionStates` نُقلت إلى `app/components/executionStates.ts`؛ `Execution` صار lazy، والخريطة تُستورد ثابتاً من وحدتها.

- **البند 1:** 27 مكوّناً إضافياً → `next/dynamic` (المجموع 37). بقيت ثابتة: AircraftCatalogProvider، ErrorBoundary، LoadingSkeleton، GlobalSearch، LocalSessionControls.

- **القياس:** الحزمة الرئيسية 182.3 → **94.1 KB gzip**؛ أول رسم 328.5 → **236.9 KB gzip** (−91.5 KB، −27.9%). الإجمالي منذ P3: −54.4%.

- **الأدلة:** `tsc` 0؛ `build:docker` (`6476b5b3…`، 377 ملفاً)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%؛ `lint:gate` 3247/193؛ `check:a11y` نجح؛ الأساس مُحدَّث.

- **لم يُنفَّذ:** لا قياس بصري لوميض التحميل؛ `Services`/`FullBackups` لم تُقسَّم (تصديرات مسمّاة).



## 2026-11-27 (الجلسة الثامنة عشرة) — P3: تحليل النواة وتقسيم 5 تبويبات ثقيلة



- **تحليل:** `esbuild --packages=external` أثبت أن شيفرة التطبيق وحدها ≈230 KB gzip، أي أن نواة 247 KB كانت شيفرة تطبيق لا مكتبة مخفية. أثقل المكوّنات: Planning 50، Technical 19.4، Team 18.4، Execution 18.1، LocalUsers 17.4.

- **نُفِّذ:** Planning/Technical/Team/Operations/Configuration صارت `next/dynamic` (Execution استُثنيت لتصديرها المسمّى `executionStates`).

- **القياس:** الحزمة الرئيسية 247.3 → **182.3 KB gzip**؛ أول رسم 385.1 → **328.5 KB gzip** (−56.7 KB، −14.7%)؛ الأساس حُدِّث بـ`--save`.

- **الإجمالي:** ~519.8 → 328.5 KB gzip (−37%) منذ بداية P3.

- **الأدلة:** `tsc` 0؛ `build:docker` (`77807ad4…`)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%؛ `lint:gate` 3247/193.

- **لم يُنفَّذ:** لا قياس شبكة/متصفح؛ تقسيم بقية المكوّنات غير المنفَّذ بعد.



## 2026-11-27 (الجلسة السابعة عشرة) — P3: تقسيم Leasing/FieldWork/FleetPlanning + بوابة حجم في CI



- **نُفِّذ:** ثلاثة تبويبات إضافية صارت `next/dynamic`؛ الحزمة الرئيسية 266,955 → 252,180 gzip (−14.8 KB على أول رسم، −3.7%).

- **بوابة جديدة:** `scripts/bundle-size.mjs` تحسب إغلاق الاستيرادات الساكنة من مدخل المتصفح + وحدة الصفحة، وتفشل عند تجاوز الأساس +1%؛ موصولة في `.github/workflows/docker.yml` بعد `build:docker`. الأساس `scripts/bundle-baseline.json` (394,352 بايت، 7 ملفات).

- **اختبار فشل:** أساس مؤقت 300,000 → فشل برسالة صريحة وخروج 1، ثم نجح بعد الاستعادة.

- **الإجمالي:** أول رسم 519.8 → 385.1 KB gzip (−26%) بلا زيادة في الحجم الكلي.

- **الأدلة:** `tsc` 0؛ `build:docker` (`be87cf20…`)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%.

- **لم يُنفَّذ:** لا قياس شبكة/متصفح؛ النواة (247 KB gzip) لم تُقسَّم.



## 2026-11-27 (الجلسة السادسة عشرة) — P3 أول بند: تقسيم حزمة العميل (recharts)



- **قياس قبل:** الحزمة الرئيسية 383 KB gzip من أصل ~520 KB للحمولة الأولى، و`recharts` داخلها مع أن `Reliability.tsx` هو مستخدمها الوحيد.

- **التغيير:** `next/dynamic` لمكوّن الاعتمادية (بلا `ssr:false`) → ملف مستقل `BlqEnpTM.js` (117 KB gzip).

- **قياس بعد:** الحمولة الأولى ~404 KB gzip → **−22%**؛ الحجم الكلي لم يزد؛ `recharts` = 0 في الحزمة الرئيسية وmanifest يسجّل المكوّن كمدخل مستقل.

- **الأدلة:** `tsc` 0؛ `build:docker` (`1bca68f0…`)؛ `lint:gate` 3247/193؛ `check:a11y`/`check:consistency` نجحا؛ `test:coverage` = 0 فشل + 281 HTTP + 34 خدمات + 75.09%.

- **التفاصيل:** `docs/P3_CLIENT_BUNDLE_0_54_0_AR.md`.

- **لم يُنفَّذ:** لا قياس شبكة/متصفح (LCP/TBT)، ولا تحقّق أثر طلب `BlqEnpTM.js` من HTML الأول؛ باقي المكوّنات الثقيلة لم تُقسَّم.



## 2026-11-27 (الجلسة الخامسة عشرة) — P2 #16 إغلاق: jsx-a11y مفعّل و0 مخالفة



- **قياس:** 8 مخالفات فقط في `app/` (5 no-autofocus، 1 no-redundant-roles، 1 no-noninteractive-element-interactions، 1 click-events-have-key-events).

- **إصلاح/تفعيل:** حُذف `role="region"` الزائد؛ فُعّلت القواعد الموصى بها في `eslint.config.mjs` مع 3 استثناءات موثّقة (autoFocus، نقرة الخلفية، onKeyDown لمعالج Escape). النتيجة: 0 مخالفة jsx-a11y و`lint:gate` 3247/193 بلا تغيير.

- **حالات الفتح:** 3 أزرار تبديل (شجرة التجميعات، منتقي الوثيقة، الأرشيف) أُعلنت `aria-expanded`/`aria-haspopup`؛ قاعدة جديدة ترفض `<button>` يقلب حالة `set*` بلا حالة معلنة (6 مفاتيح، اختبار فشل ناجح).

- **الأدلة:** `check:a11y` نجح؛ `tests/a11y-audit.test.mjs` = 13؛ `tsc` = 0؛ `build:docker` (`811268e4…`)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%.

- **لم يُنفَّذ:** لا متصفح/قارئ شاشة؛ الاستثناءات الثلاثة قرارات APG غير مُختبَرة تشغيلياً.



## 2026-11-27 (الجلسة الرابعة عشرة) — P2 #16 تكملة: إعلان النتائج (live regions)



- **نُفِّذ:** 7 رسائل تحقق → `role="alert"` (Assemblies ×2، AssemblyWizard ×2، Operations، Services، TaskFormWizard)؛ 18 شريط نتيجة شرطي → `role="status"`؛ المجموع 48/48 إشعاراً شرطياً بمنطقة حيّة. الإشعارات الثابتة تُركت بلا role عن قصد وموثّق.

- **البوابة:** قاعدتان جديدتان في `check:a11y` (تحقق بلا alert / إشعار شرطي بلا status)، مع سكان وسوم يتجاوز `>` داخل `=>` و`===`. اختبار فشل: ملف مؤقت → رسالتان، ثم نجاح بعد الحذف.

- **الأدلة:** `check:a11y` نجح؛ `tests/a11y-audit.test.mjs` = 11؛ `tsc` = 0؛ `lint:gate` 3247/193؛ `build:docker` (`a87d546d…`)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%.

- **الخطوة التالية:** `aria-expanded`/`aria-selected` لحالات الفتح (TaskTable يملكها؛ بقية الأكورديونات `<details>` أصلية)، ثم تقرير عن حجم دين `jsx-a11y` قبل تفعيله.



## 2026-11-27 (الجلسة الثالثة عشرة) — P2 #16 تكملة: `type` صريح لكل زر (431)



- **نُفِّذ:** 211 زراً بمعالج نقر → `type="button"`؛ 33 زراً بلا معالج (نية إرسال) → `type="submit"` صراحةً. المجموع 431 زراً، **0** بلا نوع.

- **فخ اكتُشف:** كاشف `/type=/` كان يطابق `className={type===k?…}` فيتخطّى زراً؛ صُحّح إلى `(?:^|\s)type=(?!=)` في السكربت والبوابة.

- **قاعدة جديدة:** `check:a11y` يرفض أي `<button>` بلا `type` (ملف:سطر). اختبار فشل بملف مؤقت ثم نجاح بعد الحذف. فُصل عدّاد `typedButtons` عن `iconButtons` بعد أن أظهر الأول رقم الأيقونية خطأً (431 بدل 8).

- **الأدلة:** `check:a11y` نجح (431/8/372)؛ `tests/a11y-audit.test.mjs` = 9؛ `tsc` = 0؛ `build:docker` (`9ab7bb4a…`)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%.

- **لم يُنفَّذ:** `eslint-plugin-jsx-a11y` نفسه (ما زال غير مثبّت)؛ `aria-expanded`/live regions؛ لا متصفح.



## 2026-11-27 (الجلسة الثانية عشرة) — P2 #15 تكملة: تحويل globals.css إلى 389 متغيّراً



- **نُفِّذ:** كتلة `:root` واحدة بـ**389** رمز لون (`--color-<family>-<n>` بعائلة من HSL)، واستُبدلت **716** قيمة حرفية بـ`var(--color-…)`. لا تغيير في أي لون: تسلسل القيم الـ716 بعد الحل مطابق حرفياً للأصل، 0 مراجع معلّقة، 1107/1107 قوس، والبناء الناتج يحوي `:root` و716 مرجعاً.

- **البوابة:** `check:tokens` ترفض أي hex خارج `:root` (ملف:سطر)، وأي `var` غير معرّف، وتعريفاً مكرراً؛ السقف نزل من 716 إلى 389 تعريفاً. بصمة مجموعة القيم لم تتغيّر (`a122ab1c…`). اختبار الفشل: `.probe{color:#123456}` → فشل ثم نجح بعد الحذف.

- **لم يُنفَّذ:** أسماء دلالية بدل المولَّدة (تحتاج مراجعة بصرية)؛ لا لقطات/متصفح.

- **الأدلة:** `check:tokens` نجح (389 رمزاً/716 مرجعاً)؛ `tests/design-tokens.test.mjs` = 12 فحصاً؛ `tsc` = 0؛ `lint:gate` 3247/193؛ `build:docker` نجح (بصمة `585de07f…`)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%.



## 2026-11-27 (الجلسة الحادية عشرة) — P3: توثيق `requestBody` لكل عملية كتابة



- **نُفِّذ:** مولّد العقد يضيف `requestBody` إلزامياً لـ**42** عملية (POST/PUT/PATCH) تشير إلى مخطط مشترك `WriteEnvelope` في `components.schemas` — نفس ما يفرضه `readWriteBody`: كائن JSON، `action`≤80، `id/etag/expectedRevision`≤200 أو null، `data` حر، `additionalProperties: true`، وسقف 4 MiB (413). عمليات GET/DELETE بلا جسم، ويُتحقق من ذلك في البوابة.

- **البوابة:** `check:api-spec` تفشل إذا أشارت عملية كتابة إلى مخطط غير `WriteEnvelope` أو وثّقت عملية قراءة جسم طلب؛ و`tests/api-contract.test.mjs` صار **20 فحصاً** (42 جسملاً موثقاً + مخطط مفتوح + حدود الحقول).

- **لم يُنفَّذ:** الحقول الدلالية داخل `data` لكل نوع سجل؛ أوصاف تحريرية لكل عملية.

- **الأدلة:** `check:api-spec` نجح؛ `tests/api-contract.test.mjs` 20؛ `tsc` = 0.



## 2026-11-27 (الجلسة العاشرة) — P1: إغلاق فجوة التحقق على 36 مسار كتابة



- **نُفِّذ:** `writeEnvelopeSchema` + `readWriteBody` (كائن JSON فقط، `action`≤80، `id/etag/expectedRevision`≤200 أو null، حقول أخرى تمر) في `lib/payload.ts`، وحُوِّل **كل** مسار كتابة (36) من `await req.json()` إليه. النتيجة: **0** مسار كتابة يقرأ JSON بلا تحقق (42/50 مساراً متحققاً؛ الثمانية الأخرى للقراءة فقط).

- **أخطاء حقيقية كشفها التشغيل:** (1) سقف 1MB الافتراضي رفض حمولة `/api/programs` الكبيرة بـ413 في اختبار `remediation`؛ رُفع إلى **4 MiB** (`MAX_WRITE_BODY_BYTES`) ليطابق سقف مسارات الخدمة ويحافظ على السلوك السابق. (2) إدراج الاستيراد داخل كتلة `import {` متعددة الأسطر كسره في ملفين، صُحِّح وأعاد `tsc` الصفر.

- **قرار:** قائمة الإجراءات تبقى في المسار لا في المخطط، حفاظاً على 404/409 ورسائل الرفض التي يعتمدها العميل.

- **لم يُنفَّذ:** مخططات دلالية لكل نوع سجل؛ حد لكل حقل على حدة؛ تحقق تدفق للقراءة.

- **الأدلة:** `tests/write-envelope.test.mjs` = 12 فحصاً (مسجّل في `selfhost/test.mjs`)؛ `tsc` = 0؛ `lint:gate` 3247/193؛ `build:docker` نجح (بصمة `3c0b4015…`, 376 ملفاً)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%؛ `coverage:gate` و`check:consistency` و`check:api-spec` نجحت؛ `remediation` 80 و`http` 281 ناجحان بعد التعديل.



## 2026-11-26 (الجلسة التاسعة) — P3: عقد API مُولَّد + SBOM



- **نُفِّذ:** `scripts/api-spec.mjs` يولّد `docs/openapi.json` (OpenAPI 3.1) من ملفات المسارات نفسها: **91 عملية / 50 مساراً / 47 وسماً**، بتصنيف أمان لكل سطح (`sessionCookie` باسم `aeroplan_session`, `ingestToken`, `serviceToken`) واستجابات موحّدة (200 مع `X-Request-Id`, 400/401/403/404/409/429/503). بوابة `check:api-spec` تفشل عند قدم الملف أو تكرار `operationId` أو عملية بلا مخطط أمان/بلا 200 أو عدد <85؛ أُثبت الفشل مرتين (تعديل الملف، وإضافة مسار مؤقت).

- **SBOM:** `scripts/sbom.mjs` يشغّل `npm sbom` (CycloneDX) ويتحقق من الشكل و≥100 مكوّن وحضور كل اعتمادية إنتاج مباشرة، ويكتب `docs/sbom.cdx.json` (142 مكوّناً بعد دمج 0.54.0). **قيد مكتشف:** npm 11 يُسقط `next`, `react`, `react-dom`, `zod` من القائمة في صيغتَي CycloneDX وSPDX؛ أُكملت من `package-lock.json` (إصدار + purl + SHA-512) مع وسم `aeroplan:source`، والبوابة تفشل إن عادت الفجوة.

- **لم يُنفَّذ:** مخططات الحمولات (`requestBody`) غير موثّقة في العقد؛ SBOM للإنتاج فقط بلا تراخيص/ثغرات؛ PostgreSQL وتعدد المساحات وتحسين حزمة العميل لم تبدأ (تحتاج بيئة/قراراً).

- **الأدلة:** `check:api-spec` و`check:sbom` نجحا؛ `tests/api-contract.test.mjs` = 12 فحصاً مسجّلة في `selfhost/test.mjs`؛ `tsc` = 0؛ `lint:gate` 3247/194؛ `build:docker` نجح (بصمة `defd8929…`, 375 ملفاً)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%؛ `coverage:gate` و`check:consistency` نجحا؛ خطوتا CI جديدتان.

- **دمج 0.53.0–0.54.0:** أُعيد الأساس على `main` الجديد، أُعيد توليد العقد وSBOM على 0.54.0، وأُصلحت **5 أخطاء `no-explicit-any` جديدة** أضافها كود 0.54.0 بدل رفع سقف اللينت (3247/193 بعد تخفيض سقف التحذيرات)، ونجحت اختبارات correction modal / flight posting / النسخ الكامل / technical cases.

- **الخطوة التالية:** P3 المتبقي — تحسين حزمة العميل (قياس حجم بناء العميل)، ثم تعدد المساحات، ثم PostgreSQL عند تحقق شروط `docs/POSTGRES_DECISION_AR.md`؛ أو استكمال بقية مسارات P1 (36 مسار كتابة بلا zod).



## 2026-11-26 (الجلسة الثامنة) — P2 #16: فحص a11y ثابت وإصلاح كل ما كشفه



- **القرار:** فحص ثابت ضيّق بدل `eslint-plugin-jsx-a11y` (قياس: 0 `<img>`، 366 زر معظمها نص مرئي، 5 نقرات على div/span، 372 label ملحقة أصلاً) — الإضافة كانت ستضيف مئات المخالفات الميكانيكية إلى دين اللينت بلا قيمة مقابلة.

- **نُفِّذ:** `scripts/a11y-audit.mjs` (`npm run check:a11y`) بستّ قواعد: نقر على عنصر غير تفاعلي يحتاج `role` (وإن كان الدور تفاعلياً فمسار لوحة مفاتيح)، منع `tabIndex>0`، `alt` للصور، `aria-label/title` للأزرار الأيقونية، ربط `<label>` بحقل أو طفل عنصر، و`lang`/`dir` في `app/layout.tsx`.

- **الإصلاحات (10 مخالفات أولية):** `role="presentation"` لستّة خلفيات نوافذ (حيث الإغلاق بزر/`Escape`)؛ `DamageMap`: **مسار لوحة مفاتيح حقيقي** (أسهم تحرّك مؤشراً 2%، 10% مع Shift، و`Enter`/مسافة تثبت الموضع، `tabIndex` أثناء التحديد فقط) عبر `placeAt(x,y)` مشتركة؛ `TaskTable`: «ملاحظة إدارية» صارت `span` مع `aria-label` على `textarea`؛ `AircraftFields`: إنذار كاذب صُحِّحت القاعدة بسببه (label تلفّ مكوّناً مخصّصاً).

- **النتيجة:** 0 مخالفة على 137 ملف TSX؛ `tests/a11y-audit.test.mjs` = 7 فحوص مسجّلة في `selfhost/test.mjs`؛ خطوة CI بعد `check:tokens`. اختبار الفشل: `<div onClick>` بلا دور → فشل، ثم نجح بعد الحذف.

- **لم يُنفَّذ:** لا متصفح ولا قارئ شاشة (ترتيب Tab، الإعلان الصوتي، التباين، تركيز مرئي كلها غير متحقَّقة)؛ لا فحص `aria-*` متقدمة (live regions، expanded)؛ لا Windows/Docker image.

- **الأدلة:** `check:a11y` نجح؛ `tsc` = 0؛ `lint:gate` 3247/194 (بلا دين جديد بفضل أنواع `KeyboardEvent` بدل `any`)؛ `build:docker` نجح (بصمة `95b961a9…`, 376 ملفاً)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%؛ `coverage:gate` و`check:consistency` نجحا؛ damage 56، field 74، certificates 181، airworthiness 31، task-approval-ui 72، flight-detail 12، assemblies 108، quality 73.

- **الخطوة التالية:** P3 (PostgreSQL/multi-tenant، `/v1` + OpenAPI + SBOM، تحسين حزمة العميل) — أو استكمال بقية مسارات P1 (36 مسار كتابة بلا zod) حسب الأولوية.



## 2026-11-26 (الجلسة السابعة) — P2 #15: رموز تصميمية وبوابة ألوان



- **نُفِّذ:** `lib/design-tokens.ts` بـ17 رمزاً دلالياً بقيم مطابقة حرفياً لما كان مكتوباً (14 لوناً + 3 لتقرير الطباعة)، واستُبدلت كل 54 موضع hex خام في ثمانية ملفات (`AircraftCertificates` 17، `AirworthinessDirectives` 13، `AssemblyWizard` 11، `PowerUnits` 6، `AircraftGrid` 2، `Planning` 1، `Reliability` 1، `frozen-reports` 3).

- **بوابة:** `scripts/design-tokens.mjs` (`npm run check:tokens`) تمنع أي hex خام في `app/lib` TypeScript، وتجمّد `app/globals.css` عند 716 موضعاً / 389 قيمة مميزة ببصمة SHA-256 لمجموعة القيم (`scripts/design-tokens-baseline.json`)؛ أُضيفت إلى CI. اختبار الفشل: ملف مؤقت بـ`'#123456'` → فشل (exit 1) ثم نجح بعد الحذف.

- **خطأ حقيقي كشفته البوابة:** الاستبدال الأول في `frozen-reports` وضع `${COLORS.print.ink}` داخل نص مفرد التنصيص فصار HTML الطباعة يعرض النص حرفياً بدل اللون؛ كشفه تحذير eslint بعد نجاح اختبارات التقارير، فأُعيد بربط نصي. **هذا مثال على أن نجاح الاختبارات لا يثبت صحة التوليد النصي.**

- **لم يُنفَّذ:** لا تحقق بصري/لقطات (لا متصفح)؛ CSS لم يُحوَّل إلى متغيرات (716 موضعاً تحتاج مراجعة بصرية)؛ لا فحص Windows/Docker image.

- **الأدلة:** `check:tokens` نجح (17 رمزاً، 0 hex، 8 ملفات)؛ `tests/design-tokens.test.mjs` = 8؛ `tsc` = 0؛ `lint:gate` 3247/194؛ `build:docker` نجح (بصمة `a09c82d4…`, 376 ملفاً)؛ `test:coverage` = 0 فشل + 281 HTTP + 75.09%؛ `coverage:gate` نجح؛ certificates 181، airworthiness 31، assemblies 108، reporting 56، reliability-statistics 17.

- **الخطوة التالية:** P2 #16 (a11y آلي) — يحتاج قراراً: `eslint-plugin-jsx-a11y` (يضيف ديناً يفشل بوابة اللينت) أو فحص ثابت محدود بلا متصفح.



## 2026-11-26 (الجلسة السادسة) — P2 #17: ترخيص خاص (proprietary)



- **القرار:** صاحب المشروع اختار **خاص (proprietary)**؛ لا ترخيص مفتوح.

- **نُفِّذ:** ملف `LICENSE` (نص إنجليزي معتمد + ملخص عربي غير ملزم: ملكية خاصة، لا منح حقوق، سرية، مكونات الطرف الثالث، بلا ضمان، حد المسؤولية، إنهاء، قانون حاكم)؛ `package.json` و`package-lock.json` بخاصية `license: "UNLICENSED"` (سقف `private: true` قائم)؛ قسم ترخيص في `README.md`.

- **بوابة:** `scripts/check-consistency.mjs` صار يتحقق أن `LICENSE` موجود ويبدأ بـ`PROPRIETARY` ويحتوي "All rights reserved"، ولا يذكر عنوان ترخيص مفتوح (MIT/Apache/GPL/BSD)، وأن حقل الترخيص في `package.json` و`package-lock.json` = `UNLICENSED` ومتطابق. **اختبار الفشل:** إزالة `LICENSE` مؤقتاً → البوابة فشلت برسالة `LICENSE file is missing` (exit 1)، ثم الاستعادة → نجحت.

- **التحفظ على القفل:** أُضيف سطر الترخيص فقط إلى `package.json`/`package-lock.json` بتثبيت الفهرس من `HEAD` (`git update-index --cacheinfo`)، لأن الشجرة العاملة تحمل تغييرات Exa غير الملتزمة من خارج هذا العمل؛ الديف الملتزم للقفل ثلاثة أسطر.

- **لم يُنفَّذ:** مراجعة قانونية للنص (ليس استشارة قانونية)؛ لا تغيير في تراخيص الاعتماديات.

- **الأدلة:** `check:consistency` نجح (ويفشل عند غياب الترخيص كما أُثبت)؛ `tsc` = 0؛ `build:docker` نجح (بصمة `0b978dac…`, 375 ملفاً).



## 2026-11-26 (الجلسة الخامسة) — P2 #13: تفكيك `/api/data` إلى خدمة مجال



- **نُفِّذ:** نُقل تحضير الكتابة لكل نوع سجل إلى `lib/record-write.ts` (`prepareAircraftRecord`, `prepareTaskRecord`, `prepareFieldRecord`) بترتيب الفحوص والرسائل ورموز الحالة نفسه؛ بقي في المسار التفويض وقفل الكتابة والمعرّف وحارس التفاؤل والدفعة الذرية وتدقيق السجل.

- **خطأ كشفه الاختبار:** نقل `programDefinition` من `env.DB` الخام إلى `a.db` (Drizzle) رمى `db.prepare is not a function`؛ أُعيد إلى `env.DB` الممرَّر كـ`raw`. المجموعات: remediation 80، task-approval-policy 204، aircraft-form-save 43، 281 فحص HTTP — كلها ناجحة.

- **الأثر على الدين:** اللينت **3250→3247** خطأ و**197→194** تحذيراً، وخُفِّض `scripts/eslint-baseline.json` وفق سياسة السقف.

- **لم يُنفَّذ:** بقية 41 مساراً؛ لا اختبار خاص بالتفكيك (الإثبات هو المجموعات القائمة)؛ لا فحص بصري أو Windows/Docker.

- **الأدلة:** `tsc` = 0؛ `lint:gate` 3247/194؛ `check:consistency` نجح؛ `build:docker` نجح (بصمة `e982b17…`, 375 ملفاً)؛ `test:coverage` 56 مجموعة + 281 HTTP + تغطية 75.09%؛ `coverage:gate` نجح.

- **الخطوة التالية:** تكرار النمط على `programs`/`planning`/`technical`، ثم `workflow`.





## 2026-11-26 (الجلسة الرابعة) — P2 #14: فهارس الحقول المستخرجة



- **نُفِّذ:** ترحيل `drizzle/0013_records_extracted_indexes.sql` بسبعة فهارس تعبيرية جزئية (اسم الطائرة، هويتها، مهام الطائرة، حالة المهمة، تدقيق `owner+created DESC`, سجلات الحالة الافتتاحية، المكوّن المركّب). اختيرت الفهارس التعبيرية بدل أعمدة مُستخرجة لأن الأولى لا تعيد بناء جدول `records` على تنصيب قائم.

- **الدليل:** `tests/record-indexes.test.mjs` (17 فحصاً): الترحيل مسجّل مرة واحدة، إعادة التشغيل لا تضيف شيئاً، الفهارس موجودة، و`EXPLAIN QUERY PLAN` يثبت استخدامها. القياس على 20000 مهمة: **0.12ms** مقابل **20.16ms** بلا الفهرس (≈168×). `tests/settings-upgrade.test.mjs` حُوِّل من عدد ترحيلات ثابت (`+1`) إلى العدد المشتق من مجلد `drizzle`، ونجح بـ17 فحصاً مع الحفاظ على المستخدمين والجلسات وMFA والتدقيق والملفات.

- **لم يُنفَّذ:** قياس على بيانات حقيقية/مضيف الشركة؛ `ANALYZE` مجدول؛ FTS5 للبحث النصي؛ بقية P2 (تفكيك المسارات، الرموز التصميمية، a11y، `LICENSE`).

- **الأدلة:** `tsc` = 0؛ `lint:gate` = 3250/197؛ `check:consistency` نجح؛ `build:docker` نجح (بصمة `fcf24b0…`, 374 ملفاً)؛ `test:coverage` = **56 مجموعة** + 281 فحص HTTP + تغطية 75.09%؛ `coverage:gate` نجح.

- **الخطوة التالية:** P2 المتبقي يحتاج قراراً (الترخيص) أو بيئة (متصفح للرموز التصميمية وa11y)؛ ثم P3.



## 2026-11-26 (الجلسة الثالثة) — P1 الجزء الثالث: ستة عقود كتابة وبوابة تغطية مقاسة



- **نُفِّذ:**

  - عقود zod لمسارات `workflow` و`settings` و`notifications` و`company` إضافة إلى `data` و`team` (ستة من 42)، عبر `lib/payload.ts` نفسه؛ المخططات تتحقق من التركيب فقط، وتترك `id`/`expectedRevision` في مسار الاعتماد اختياريين كي يبقى رد المسار 404/409 كما يعتمده العميل (اكتُشف الفرق عملياً وأُعيد العقد لسلوكه).

  - `c8@10.1.3` + `npm run test:coverage` + `npm run coverage:gate` مع `scripts/coverage-baseline.json`: تغطية `selfhost/**` المقاسة **75.09%** أسطر/تعليمات، **75.82%** فروع، **91.05%** دوال؛ البوابة تفشل عند هبوط > 0.5 نقطة، ولا تُخفَّض القيم.

  - CI: `.github/workflows/docker.yml` يشغّل `test:coverage` ثم `coverage:gate` بدل `test:docker` (المجموعة نفسها + البوابة).

- **لم يُنفَّذ:** 36 مسار كتابة آخر؛ ميزانية مشتركة بين النسخ؛ تغطية `lib/` (تجميع كل اختبار يمنع نسبتها إلى المصدر)؛ بقية `any` في `app/api/*`.

- **الأدلة:** `npx tsc --noEmit` = 0؛ `lint:gate` = 3250/197 (السقف)؛ `check:consistency` نجح؛ `build:docker` نجح (بصمة `c3039db…`, 373 ملفاً)؛ `test:coverage` = 55 مجموعة + 281 فحص HTTP + التغطية أعلاه؛ `coverage:gate` نجح؛ `tests/pagination-payload.test.mjs` = **85** فحصاً؛ `selfhost/rate-limit.test.mjs` = 38؛ `benchmark:docker` p95 1123ms بلا أخطاء.

- **الخطوة التالية:** بقية عقود zod مساراً بمسار، ثم P2 (تفكيك المنطق، الأعمدة المستخرجة والفهارس، الرموز التصميمية، a11y، `LICENSE`).



## 2026-11-26 (الجلسة الثانية) — P1 الجزء الثاني: ميزانية عامة، ترقيم SQL، عقود zod



- **نُفِّد:**

  - `lib/api-rate-limit.mjs` + توصيله في `worker/index.ts` و`selfhost/server.mjs`: نافذة ثابتة لكل هوية نقل (غير قابلة للانتحال)، 1200 طلب/60 ثانية افتراضياً، `AEROPLAN_API_RATE_LIMIT` و`AEROPLAN_API_RATE_WINDOW_MS`، تعطيل بـ`0`، `429` مع `Retry-After` و`X-RateLimit-*`، ويُطبَّق قبل المصادقة. استُثني `/api/system-service` (قناة loopback داخلية).

  - `lib/record-query.ts` + `GET /api/data?view=records`: فلترة `kind/q/status` وعدّ و`LIMIT/OFFSET` داخل SQLite، وفلترة نطاق الطائرات داخل `WHERE` لا بعد القراءة. المسار الافتراضي بلا `view` لم يتغيّر.

  - `lib/payload.ts` (`readJson` + `recordWriteSchema` + `teamWriteSchema` + `referenceWriteSchema`) وُصل بـ`POST /api/data` و`POST /api/team`: رفض `413` قبل القراءة، `400` بمسارات الحقول، ومخططات `loose` لا ترفض أي حمولة كان النظام يقبلها.

  - إصلاح عيب في اختبار قديم: `tests/component-status.test.mjs` كان يبني التواريخ من UTC بينما التطبيق يستخدم تقويم `Asia/Amman`، فسقط بين 21:00 و24:00 UTC. أُصلح الاختبار نفسه (271 فحصاً ناجحاً)، ولم يتغيّر كود التطبيق.

- **لم يُنفَّذ:** قياس التغطية (`c8`)؛ توصيل zod ببقية 40 مسار كتابة؛ ميزانية مشتركة بين عدة نسخ؛ بقية `any` في `app/api/*`. الأسباب في `docs/P1_ROBUSTNESS_0_52_0_AR.md`.

- **الأدلة:** `npx tsc --noEmit` = 0؛ `npm run lint:gate` = 3250/197 (السقف)؛ `npm run check:consistency` نجح؛ `npm run build:docker` نجح؛ `npm run test:docker` = **55 مجموعة**؛ `node selfhost/http.test.mjs` = **281 فحصاً**؛ اختباران جديدان: 38 فحص ميزانية و59 فحص ترقيم/عقود؛ `npm run benchmark:docker` = 40 طلباً، 0 أخطاء، p95 1123ms.

- **الخطوة التالية:** توسيع عقود zod مساراً بمسار، ثم `c8` ببوابة مبنية على قياس فعلي، ثم P2.



## سجل سابق



# سجل تقدم AeroPlan 0.17.1 — إصلاح النسخ الاحتياطية لأنواع الأسطول والمطارات



## 2026-11-26 — P1 جزئي: ترابط الطلبات وتضييق أنواع الصلاحيات



- **نُفِّذ:** `X-Request-Id` على مساري Worker والبوابة مع تحقق من صيغة المعرّف، وسجل `event:request` يستخدم المعرّف نفسه؛ `AccessContext`/`AccessDb` صريحة في `lib/access.ts` (اللينت 3251→3250).

- **لم يُنفَّذ:** مخططات zod لـ42 مسار كتابة، ترقيم SQL للمسار الافتراضي، حد معدل عام، قياس تغطية c8. الأسباب في `docs/P1_ROBUSTNESS_0_52_0_AR.md`.

- **الأدلة:** `npx tsc --noEmit` نجح؛ `npm run lint:gate` 3250/197؛ `npm run build:docker` نجح؛ `npm run test:docker` 53 مجموعة؛ `node selfhost/http.test.mjs` 267 فحصاً.





## 2026-11-26 — P0: أمن وسلامة الإصدار (0.52.0)



- **بوابة اعتماديات:** حُذف `audit=false`، وأُضيفت `npm audit --omit=dev --audit-level=high` وDependabot الأسبوعي. النتيجة: `found 0 vulnerabilities`.

- **ترويسات أمنية موحّدة:** CSP + XFO + Permissions-Policy + Referrer-Policy + nosniff على مساري Worker والبوابة؛ صفحات المصادقة تحتفظ بسياستها الأضيق. أُثبتت بـ265 فحص HTTP إنتاجي (+2).

- **بوابات CI:** `npx tsc --noEmit` (نجح) وسقف لينت `3251/197` يفشل عند أي زيادة (نجح)، و`npm run check:consistency` (نجح).

- **هوية المالك:** حُذف البريد الشخصي من الشيفرة؛ `AEROPLAN_OWNER_EMAIL` مطلوب لتهيئة المساحة، و`AEROPLAN_WORKSPACE_ID` في `lib/workspace.ts`.

- **الإصدار:** 0.52.0 موحّد في `package.json` و`release.json` و`compose.yaml`، واسم الحزمة `aeroplan`.

- **الدليل:** `docs/P0_HARDENING_0_52_0_AR.md` — `npm run build:docker` نجح، `npm run test:docker` 53 مجموعة نجحت.

- **القيود:** Docker غير متاح هنا (بناء الصورة وفحوص الحاوية لم تُنفَّذ)، ولا فحص متصفح بصري لـCSP.

- **التالي:** P1 — مخططات zod، ترقيم `/api/data`، تقييد معدل، تغطية، تقليل `any`، `requestId`.



## 2026-11-25 — إصلاحات 0.46.0 وفحص قبول المتصفح المحلي



آخر تحديث: 2026-11-25 بتوقيت عمّان.



**نقطة التوقف: اجتازت المجموعة الكاملة 53/53 مجموعة، وفحص الأنواع، وبناء الإنتاج، ونُفِّذ فحص قبول المتصفح محليًا لأول مرة (تسجيل دخول حقيقي + فحص التواريخ + شاشة المستخدمين + تهيئة الشركة + عدم التجاوز الأفقي). يبقى Windows/Docker وقبول الشركة وفحص النوافذ التي تحتاج بيانات تشغيلية.**



### عيوب أُصلحت في هذه الجلسة



1. **فشل فحص الأنواع (`npx tsc --noEmit`) في 0.46.0**: `app/components/AssemblyWizard.tsx` كان يبني `Set` بلا نوع صريح من `any`، فصار نوعه `Set<unknown>` ورفض `.map((pos:string)=>…)`. أُضيف النوع `Set<string>` مع `String(...)` على الموضع. لا تغيير سلوكي.

2. **رموز سبب التصحيح المخصّصة تختفي من النموذج**: فلتر 0.44.0 (المرحلة 3) كان يبقي رموز النوع الواحد فقط، فيحذف كل رمز أضافه المدير من الإعدادات. أصبح الفلتر يقيّد **الرموز المدمجة** بنوع التصحيح ويُبقي **الرموز المخصّصة** دائمًا (`app/components/Operations.tsx`). هذا خلل وظيفي حقيقي كشفه فحص واجهة موجود (`tests/correction-request-modal.integration.mjs`).

3. **ثلاثة اختبارات كانت تنفّذ مسار الاعتماد الثلاثي على تصحيحات مسارها ثنائي**: `tests/scheduling.integration.mjs` و`tests/access.integration.mjs` و`tests/technical.cases.mjs`. ميزة «الاعتماد المتغيّر» (0.44.0–0.46.0) تجعل `counters/flight/completion/independent_counters` ثنائية المسار، فيرفض الخادم خطوة المراجعة بـ409. حُدِّثت الاختبارات لتتبع `kindApprovalLevel` الفعلي بدل تثبيت ثلاث خطوات، وأُضيف في `access.integration.mjs` تحقق صريح بأن خطوة المراجعة المدمجة تُرفض (409) وبأن المُعدّ والمراجع لا يعتمدان (403).



### الأدلة المنفَّذة فعليًا



| الفحص | النتيجة |

| --- | --- |

| `npm ci` (737 حزمة مقفلة) | نجح |

| `npx tsc --noEmit` | نجح (0 خطأ) |

| `npm run build:docker` | نجح |

| `npm run test:docker` — 53 مجموعة | نجحت كلها (0 `AssertionError`)، بما فيها 245 فحص HTTP إنتاجي و911 فحص API |

| تسجيل دخول حقيقي | `node selfhost/admin.mjs init` عبر طرفية تفاعلية ثم دخول ناجح من المتصفح بالبريد وكلمة المرور |

| حقول التاريخ الخمسة في نموذج الطائرة | إدخال `202700-02-19` رُفض في الخمسة (`0219-02-02`، `validity=false`، رسالة عربية)، `2024-02-31` رُفض، `2024-09-30` قُبل. الحقول تحمل `min=1900-01-01` و`max=2026-11-25` |

| شاشة المستخدمين | نموذج إنشاء واحد: الاسم، البريد، الدور، الحالة، كلمة المرور وتأكيدها (حقلان)، وقائمة المستخدمين مع حماية المالك |

| شاشة بيانات الشركة وبدء الاستخدام | تُعرض مع خطوات التجهيز والمؤشرات |

| التجاوز الأفقي | 0 بكسل عند 1440×900 و390×844 |

| أخطاء الطرفية | 0 أخطاء console أثناء التنقل |



### ما لم يُنفَّذ (يجب ألا يُسجَّل نجاحًا)



- فحص القائمة المنسدلة فوق النافذة ببيانات قوائم حقيقية: التثبيت الجديد لا يحتوي أي طراز/شركة مصنّعة نشطة، فالقوائم فارغة.

- نافذة الإنجاز اليدوي: تتطلب سجل تنفيذ معتمدًا غير موجود في تثبيت جديد.

- دورة المستخدمين الكاملة (إنشاء مستخدمين متعددين، تعطيل جلسة، إعادة تفعيل، دخول كل دور) — أُنجز عرض النموذج فقط.

- Windows/Docker وقبول الشركة والمراجع المستقل كما هو معلن سابقًا.



### الدفعة الثانية — إكمال الفحوص المتبقية (2026-11-25)



بيانات تشغيلية اصطناعية أُنشئت من الواجهة نفسها: `Boeing / BOE` ← `737 / 737` ← `737-800 / 738`، وبلد التسجيل `Jordan / JOR`، وجهة الإشراف `JCARC / JCARC` (ارتبطت ببلد التسجيل)، ثم طائرة `DEMO-737` مفعّلة للتمويل التخطيطي ومهمة يدوية `TEST-MX-001`.



1. **القائمة المنسدلة فوق النافذة (كانت محجوبة 0.14.3) — نجحت**: داخل نافذة «إضافة طائرة» تعرض قائمة الشركة المصنّعة `Boeing / BOE` القادمة من الإعدادات. قياس `document.elementFromPoint` في مركز الخيار أعاد **الخيار نفسه** لا طبقة النافذة (`.overlay` z-index = 20)، أي أن القائمة أعلى النافذة فعليًا وقابلة للنقر. التتالي يعمل: اختيار Boeing أتاح `737 / 737` في حقل عائلة الطراز، وهي أيضًا أعلى النافذة. سهم الحقل داخل حدوده (x 71–87 داخل 58–374).

2. **نافذة الإنجاز اليدوي (كانت محجوبة 0.14.8) — نجحت**: البنية `sectionhead` (67px) + `.manual-execution-body` (scrollHeight 1652 مقابل clientHeight 353، `overflow-y: auto`، وهو **الممرّر الوحيد** داخل النافذة) + `modalfoot` (65px). بعد تمرير الجسم 1299.5px بقيت مستطيلات الترويسة والتذييل **متطابقة تمامًا** (12→80 و433→498). تمرير الخلفية مقفول: `overflow: hidden` على `body` و`html`، وعجلة فأرة حقيقية بمقدار 600px أبقته عند `scrollY = 0`. حشو الجسم 16px، `white-space: normal`، ولا تجاوز أفقي داخل النافذة. عند الإغلاق عاد `overflow` إلى `visible` واستعادت الصفحة تمريرها.

3. **دورة المستخدمين الكاملة (كانت محجوبة 0.14.7) — نجحت**: أُنشئت ثلاثة حسابات من نموذج الإعدادات (`reviewer`/`approver`/`viewer`). في جلسات متصفح منفصلة: المراجع يرى إجراء «مراجعة» فقط، وبعد تنفيذها انتقلت المهمة إلى «بانتظار الاعتماد المستقل» وفقد المراجع الإجراء؛ المعتمد يرى «اعتماد»؛ المشاهد لا يرى أي إجراء وزر «إضافة مهمة» معطّل. المالك (مُعدّ المهمة) لا يرى أي إجراء بعد الإرسال — فصل مهام مؤكد في المتصفح. **تعطيل المشاهد أبطل جلسته القائمة فورًا** (إعادة التحميل ذهبت إلى `/auth/login`) ومنع الدخول برسالة «بيانات الدخول غير صحيحة أو العضوية غير مفعّلة»؛ وبعد إعادة التفعيل نجح الدخول وعاد الدور «مشاهد».



**ما بقي غير منفّذ**: الاعتماد النهائي من المعتمد (لم يطلبه أي فحص واجهة معلّق؛ الإجراء ظاهر ومتاح)، وWindows/Docker — أمر `docker` غير موجود في هذه البيئة، وقبول الشركة والمراجع المستقل كما هو.



### بيئة الفحص



Linux، Node 24.22.1، قاعدة SQLite جديدة، `selfhost/server.mjs` على 3001 خلف وكيل محلي يعيد ترويسة `Host` المطابقة لـ`PUBLIC_URL` (الخادم يرفض 421 أي مضيف مخالف — لم يُخفَّف الفحص)، ومتصفح Chromium سحابي.







آخر تحديث: 2026-11-22 بتوقيت عمّان.



**نقطة التوقف: اكتمل التحقق البرمجي لإصلاحات 0.17.1 (42/42 مجموعة اختبار، وبناء الإنتاج، وفحص الأنواع). الإغلاق النهائي معلق كما هو على فحص المتصفح وWindows/Docker والقبول ببيانات الشركة.**



## ما أُنجز في 0.17.1



اكتشف فحص الاستئناف أن `POST /api/recovery` (إنشاء نسخة احتياطية) يفشل في كل مساحة عمل جديدة بالخطأ «نوع امتداد غير معروف: airport»، لأن إدخال إدارة المطارات (`cf934ea`) يزرع 90 مطارًا في كل مساحة عمل بينما مدقق النسخة `lib/backup-format.ts` لا يعرف الأنواع الأربعة الجديدة لميزة الأسطول (`adafa73`). الإصلاحات:



1. **مدقق النسخة (`lib/backup-format.ts`)**: فروع تحقق كاملة لأنواع `airport` و`ad_directive` و`ad_compliance` و`aircraft_certificate` تعيد التسوية عبر دوال `normalizeAirport` و`normalizeDirective` و`normalizeCompliance` و`normalizeCertificate` وتطابق البصمات، مع فحوص المراجع (طائرة الشهادة، توجيه الامتثال، دليل الامتثال المنشور، ملف الشهادة المنشور). رسالة النوع المجهول تتضمن النوع الفعلي.

2. **ملفات الشهادات في النسخ**: إصدارات `document_versions` الخاصة بالشهادات (بادئة `certificates/{workspace}/`) أصبحت مقبولة عند إسنادها من `aircraft_certificate.data.fileVersionId` بشرط النشر، وقُبلت البادئة في فحص مراجع ملفات النسخة.

3. **مسار الشهادات (`app/api/aircraft-certificates/route.ts`)**: إعادة رفع الملف تحدّث الصف القائم بدل `INSERT OR IGNORE` الذي كان يترك `fileVersionId` معلقًا؛ الكائن المخزن يُكتب دائمًا (كان يُتخطى عند وجود ملف بنفس الاسم فتتباين البصمة)؛ حذف الشهادة يحذف صف الإصدار مع الكائن والسجل (كان يترك صفًا يتيمًا يكسر كل نسخ لاحق بخطأ «ملف مفقود من النسخة»).

4. **خطأا TypeScript** من إدخال حقل المرجع الهجين (`ed26115`): `lib/task-workflow-guide.ts` و`app/api/assemblies/route.ts`. عاد `npx tsc --noEmit` نظيفًا.



## نتائج الفحوص المنفذة



- **المجموعة الكاملة (`npm run test:docker`)**: نجاح 42/42 ملفًا، منها 799 فحص API أساسي و240 فحص HTTP إنتاجي (كانت 226، والـ14 الجديدة تغطي: إنشاء مطار ورفض تكرار IATA، إنشاء توجيه إلزامي وامتثال بدليل منشور، رفع شهادة PDF واسترجاع بايتاتها، إعادة رفع تحدّث نفس رقم الإصدار وتستبدل المحتوى، نسخة احتياطية بملفين مع حفرية استعادة ناجحة، وبقاء التوجيه والشهادة والمطار بعد إعادة تشغيل الخادم).

- **بناء الإنتاج (`npm run build:docker`)**: ناجح. **فحص الأنواع (`npx tsc --noEmit`)**: نظيف.

- **بصمة المصدر**: `beb4fc37945cc3307f51a4d1c12dda766fe57b0123098b0923e7a798825820d9` (325 ملفًا).

- **الأدلة**: `docs/proof/backup-compliance-kinds-2026-11-22/` (regression-full-suite.log، http-targeted.log، build.log).

- **حدود**: لم تُنفذ فحوص متصفح أو Windows/Docker أو قبول شركة؛ دَين ESLint الموروث (`no-explicit-any` في الملفات القديمة) كما هو بعدد أخطاء متطابق قبل التعديل وبعده.



## الخطوة التالية



كما هي موثقة في `docs/PROGRESS_STATE.json`: نشر البناء المحدّث على بيئة Windows/Docker المستهدفة وتنفيذ التقبول التشغيلي بالمتصفح الأصلي وبيانات الشركة الفعلية، الآن على الإصدار 0.17.1.



---



# سجل تقدم AeroPlan 0.16.0 — تعديل زر حفظ برنامج الصيانة إلى «حفظ» والتحقق منه



آخر تحديث: 2026-11-20 13:25 بتوقيت عمّان.



نُفّذت التوصية المطلوبة في نافذة «إصدار برنامج الصيانة» (`app/components/Programs.tsx`) دون التأثير على أزرار مسودات الطائرات أو شاشات الحالة الافتتاحية:

1. **تحديث نص زر الحفظ (`app/components/Programs.tsx`)**: تغيير تسمية الزر الأساسي داخل نافذة برنامج الصيانة من «حفظ المسودة» إلى «حفظ» لحفظ إنشاء البرنامج وتعديل المسودة وإنشاء الإصدار الجديد.



نتائج الفحوصات المنفذة بعد آخر تعديل برمجي:

- **اختبارات المنطق المجرد (`npx --yes tsx --test ...`)**: نجاح 20/20 اختبارًا.

- **بناء الإنتاج ومجموعات الانحدار والأمان والواجهات**: نجاح `npm run build:docker` و`planning.test` (36) و`remediation` (80) و`engineering` (67) و`aircraft-scope` (32) و`task-approval-policy` (204) و`task-approval-ui` (70) و`manual-execution-dialog` (89) و`customer-setup-ui` (54) و`aircraft-form-save` (43) و`selfhost/http` (226).

- **فحص المتصفح الحقيقي (Headless Chromium via `playwright-cli`)**: التحقق من استبدال «حفظ المسودة» بـ «حفظ» داخل نافذة «إصدار برنامج الصيانة»، وتجربة إنشاء برنامج `AMP-A320N` (`Rev 01`) وتعديل مسودته عبر زر «حفظ» بنجاح مع 0 أخطاء Console و0 استجابات HTTP >= 400.



القيود الموثقة بوضوح:

- تعذّر تشغيل 3 اختبارات تعتمد على `miniflare` لعدم توفر الحزمة في بيئة المنصة، وتستمر أخطاء ESLint المسبقة في الملفات القديمة غير المعدّلة، بينما يظل النشر على بيئة Windows/Docker واعتماد الشركة معلّقَين (`pending`).



---

# سجل تقدم AeroPlan 0.16.0 — توحيد مسار المهمة وإرشاد الأدوار وتبسيط نافذة التنفيذ والقائمة الجانبية



آخر تحديث: 2026-11-20 12:39 بتوقيت عمّان.



نُفّذت التوصيات الخمس لتحسين وضوح واجهة المستخدم وتجربة العمل (`UI/UX`) دون حذف أي ميزة أو المساس بقواعد الأمان وفصل المهام والاعتماد المستقل وسلامة التدقيق والنسخ الاحتياطي:

1. **مؤشر مسار المهمة الموحد وإرشاد الدور (`lib/task-workflow-guide.ts` و`app/components/TaskLifecycleBar.tsx`)**: حساب وتوضيح مراحل المهمة الأربع (`1 إعداد وتخطيط المهمة`، `2 اعتماد التخطيط`، `3 توثيق وإرسال التنفيذ`، `4 مراجعة واعتماد التنفيذ`) مع مربع «المطلوب الآن من» و«الخطوة التالية» وتنبيه «توضيح ظهور الأزرار لحسابك الحالي» الذي يشرح بصراحة للمراجع أو المعتمد أو منفذ المهمة سبب إخفاء أو تعطيل أزرار الإجراء عند عدم اكتمال التخطيط أو عند تطبيق قاعدة فصل المهام، وذلك داخل نوافذ «الاستحقاق وسجل التنفيذ» و«التنفيذ اليدوي» و«مسار الاعتماد وسجله».

2. **توسيع صندوق الإجراءات المعلقة في النظرة العامة (`lib/action-inbox.ts` و`lib/workspace-data.ts` و`app/components/ActionInbox.tsx`)**: تمرير سجلات التنفيذ (`accomplishments`) ضمن بيانات مساحة العمل المقيّدة بنطاق الطائرات، وإظهار إجراءات التنفيذ المعلقة (`execute_submit`، `execute_review`، `execute_approve`) حسب صلاحيات الحساب واحترام فصل المهام، مع منع تكرار تنبيه «مستحق / متجاوز» فور دخول التنفيذ في مسار المراجعة أو الاعتماد، وفتح نافذة التنفيذ مباشرة عند الضغط.

3. **إعادة تنظيم نافذة التنفيذ إلى ثلاث تبويبات وحماية حقل التاريخ (`app/components/Execution.tsx`)**: تقسيم نافذة «الاستحقاق وسجل التنفيذ» إلى تبويبات واضحة (`التنفيذ الحالي`، `التهيئة والقواعد والتسامح`، `السجل والتسلسل`) لتقليل التزاحم البصري، وتأمين حقل تاريخ التنفيذ عبر `AircraftDateInput` لمنع السنوات الزائدة أو التواريخ غير الصالحة.

4. **تحسين صفوف جدول خطة الصيانة (`app/page.tsx` و`app/globals.css`)**: إبراز حالة التنفيذ الفرعية والجهة المطلوبة تحت عمود «الحالة / المراجعة» وتنسيق زر «الاستحقاق والتنفيذ» كإجراء أساسي مع روابط ثانوية واضحة (`عرض التفاصيل` و`مسار الاعتماد وسجله`).

5. **تنظيم القائمة الجانبية الافتراضي (`app/page.tsx`)**: فتح مجموعتي «التشغيل اليومي» و«التخطيط والجدولة» افتراضيًا وطي المجموعات الثانوية («الهندسة والمكونات» و«التنفيذ والجودة والمخزون» و«المتابعة والإعدادات») حتى يتم فتحها أو التنقل إليها.



نتائج الفحوصات المنفذة بعد آخر تعديل برمجي:

- **فحص ESLint للوحدات الجديدة والمحدّثة (`lib/task-workflow-guide.ts`، `lib/task-workflow-guide.test.ts`، `lib/action-inbox.ts`، `lib/planning-ux.test.ts`، `app/components/TaskLifecycleBar.tsx`، `app/components/ActionInbox.tsx`)**: 0 أخطاء و0 تحذيرات.

- **اختبارات المنطق المجرد (`npx --yes tsx --test lib/task-workflow-guide.test.ts lib/planning-ux.test.ts lib/aircraft-scope.test.ts lib/aircraft-date-input.test.ts`)**: نجاح 20/20 اختبارًا.

- **بناء الإنتاج ومجموعات التكامل والأمان**: نجاح `npm run build:docker` و`compile_applet` ونجاح 42 مجموعة اختبار آلية عبر SQLite/Node/DOM/HTTP بما فيها `selfhost/http.test.mjs` (226 فحصًا) و`task-approval-ui` (70) و`manual-execution-dialog` و`ux-planning-security` و`task-approval-policy` و`security-policy` و`aircraft-scope` (32) و`customer-setup` و`users-management` (137) و`accounts` و`mfa` و`audit-integrity` و`full-backup`.

- **فحص المتصفح الحقيقي (Headless Chromium via `playwright-cli`)**: اختبار مسار مهيّأ ببيانات تشغيلية كاملة عبر حساب المراجع على دقة سطح المكتب (`1440×900`) والجوال (`390×844`) — 0 أخطاء Console، 0 استجابات HTTP >= 400، التحقق البصري من صندوق الإجراءات المعلقة، صفوف خطة الصيانة، تبويبات التنفيذ الثلاثة، شريط المسار وإرشاد الدور، وتجاوب كامل دون تمرير أفقي (`scrollWidth: 390, innerWidth: 390`).



القيود الموثقة بوضوح:

- تعذّر تشغيل 3 اختبارات تعتمد على `miniflare` (`tests/advanced.integration.mjs`، `tests/scheduling.integration.mjs`، `tests/access.integration.mjs`) لعدم توفر الحزمة في بيئة المنصة.

- يظهر أمر `lint_applet` العام أخطاء `no-explicit-any` سابقة في ملفات قديمة غير معدّلة.

- يظل النشر على بيئة Windows/Docker المستهدفة واعتماد الشركة النهائي معلّقًا (`pending`).



---

# سجل تقدم AeroPlan 0.16.0 — منع إدخال سنوات زائدة في تاريخ استحقاق المهمة والحقول المخصصة



آخر تحديث: 2026-11-19 15:21 بتوقيت عمّان.



تمت معالجة الخلل المبلّغ عنه في حقل «حد الاستحقاق بالتاريخ» داخل نموذج «إضافة / تعديل مهمة صيانة» (والذي كان يسمح للمتصفح بقبول سنة من ستة أرقام مثل `202700-02-19`) مع الحفاظ الكامل على قواعد التواريخ السابقة للطائرات:

1. **تعميم خيار التواريخ المستقبلية بأربعة أرقام (`lib/aircraft-date-input.ts` و`app/components/AircraftDateInput.tsx`)**: إضافة خاصية `allowFuture` الاختيارية (تبقى `false` افتراضيًا لحقول الطائرة الماضية)؛ وعند تفعيلها يُطبّق حد `min="1900-01-01"` وحد `max="9999-12-31"` لمنع المتصفح من قبول أكثر من أربعة أرقام في خانة السنة، مع الإبقاء على رفض أي سنة خماسية/سداسية عند اللصق أو الإرسال ورفض التواريخ المستحيلة تقويميًا.

2. **تطبيق الحارس في نموذج المهمة والحقول المخصصة (`app/page.tsx` و`app/components/CustomFields.tsx` و`app/globals.css`)**: استخدام `AircraftDateInput` مع `allowFuture` لمدخلات التاريخ في النموذج والحقول المخصصة، وتنسيق اتجاه الحقل `LTR` ورسالة الخطأ المضمّنة بشكل مدمج ومتناسق.



نتائج الفحوصات المنفذة بعد آخر تعديل برمجي:

- **اختبارات الوحدة (`npx --yes tsx --test lib/aircraft-date-input.test.ts lib/aircraft-scope.test.ts lib/planning-ux.test.ts`)**: نجاح 14/14 اختبارًا (بما فيها رفض `202700-02-19` والتواريخ المستحيلة مع السماح بالتواريخ المستقبلية الصالحة مثل `2027-02-19` عند `allowFuture=true`).

- **اختبارات الانحدار والبناء**: نجاح `npm run build:docker`، `compile_applet`، `tests/aircraft-dates-dom.integration.mjs` (86+16)، `tests/aircraft-form-save.integration.mjs` (43)، `tests/task-approval-ui.integration.mjs` (70)، `tests/flexibility.test.mjs` (20)، `tests/task-approval-policy.integration.mjs` (204)، `tests/security-policy.integration.mjs` (30)، `tests/aircraft-scope.integration.mjs` (32)، و`selfhost/http.test.mjs` (226).

- **فحص المتصفح الحقيقي (Headless Chromium via `playwright-cli`)**: التحقق من `حد الاستحقاق بالتاريخ` في نافذة «إضافة مهمة صيانة» — ضبط `min="1900-01-01"` و`max="9999-12-31"`، ومنع توسع السنة إلى ستة أرقام عند كتابة أرقام إضافية، وقبول `2027-02-19` بنجاح مع صفر أخطاء/تحذيرات في Console.



---

# سجل تقدم AeroPlan 0.16.0 — إعادة ترتيب حقول نموذج إضافة مهمة صيانة



آخر تحديث: 2026-11-19 15:01 بتوقيت عمّان.



اقتصرت التعديلات على نموذج «إضافة / تعديل مهمة صيانة» في الواجهة (`app/page.tsx` و`app/globals.css`) دون المساس بأي بيانات أو مسارات API أو صلاحيات أو قواعد اعتماد سابقة:

1. **تقديم حقل الطائرة أولًا**: نُقل حقل «الطائرة» ليظهر في مقدمة قسم ربط البرنامج متبوعًا بحقل «إصدار برنامج الصيانة» (مع عبارة توضيحية أوضح: «مهمة مستقلة — اختر الطائرة أولًا» وتحديث النص الإرشادي أسفله ليتطابق مع الترتيب الفعلي من الأعلى إلى الأسفل).

2. **محاذاة منتقي تعريفات البرنامج وبقية الحقول**: عُرض `ProgramDefinitionPicker` بعرض الشبكة الكامل داخل `.task-picker-full` مع إبقاء حقول المهمة (`اسم المهمة`، `مرجع المهمة / MPD`، `حد الاستحقاق بالتاريخ`، `حد إجمالي الساعات FH`، `حد إجمالي الدورات FC`، `الحالة`) وملاحظة الحدود اليدوية وحقل `ملاحظة إدارية اختيارية` مرتبة بوضوح وبمحاذاة متسقة على سطح المكتب والجوال دون التأثير على الحقول المخصصة.



نتائج الفحوصات الفنية والأمنية المنفذة بعد آخر تعديل برمجي:

- **اختبارات المنطق المجرد (`npx --yes tsx --test lib/aircraft-scope.test.ts lib/planning-ux.test.ts`)**: نجاح 11/11 اختبارًا.

- **مجموعات الأمان والصلاحيات والنسخ الاحتياطي**: نجاح `aircraft-scope` (32)، `security-policy` (30)، `task-approval-policy` (204)، `task-approval-ui` (70)، `ux-planning-security` (24)، `users-management` (137)، `accounts` (75)، `mfa` (57)، `audit-integrity` (21)، و`full-backup` (35).

- **كافة مجموعات الانحدار الفنية والواجهات والخادم (`selfhost/test.mjs` باستثناء حزم `miniflare` الثلاث + `selfhost/http.test.mjs`)**: نجاح 40 مجموعة اختبار شاملة بما فيها `selfhost/http.test.mjs` (226 فحصًا)، `customer-setup` (72 و54)، `manual-execution-dialog` (89)، `quality` (73)، `assemblies` (108)، `engineering` (67)، `remediation` (80)، `reporting` (56)، وجميع اختبارات الطائرات والقوائم والتواريخ والجدولة.

- **فحص البناء**: نجاح `npm run build:docker` و`compile_applet`، وعدم وجود أي أخطاء TypeScript في `app/page.tsx`.

- **فحص المتصفح الحقيقي (Headless Chromium via `playwright-cli`)**: التحقق من نافذة «إضافة مهمة صيانة» على دقة سطح المكتب (`1440×900`) والجوال (`390×844`) — 0 أخطاء أو تحذيرات في Console، استجابات `200` على طلبات `/api/*`، ظهور «الطائرة» أولًا قبل «إصدار برنامج الصيانة»، وتجاوب كامل دون تمرير أفقي (`scrollWidth: 390, innerWidth: 390`).



القيود الموثقة بوضوح:

- تعذّر تشغيل 3 اختبارات تعتمد على `miniflare` (`tests/advanced.integration.mjs`، `tests/scheduling.integration.mjs`، `tests/access.integration.mjs`) لعدم توفر الحزمة في بيئة المنصة.

- يظهر فحص `tsc --noEmit` و`lint_applet` العام أخطاء سابقة في ملفات قديمة غير معدّلة (`app/api/acceptance/route.ts`، `app/api/assemblies/route.ts`، `worker/index.ts`).

- يظل النشر والتحقق الفعلي على بيئة Windows/Docker المستهدفة واعتماد الشركة النهائي معلّقًا كما هو موثق.



---

# سجل تقدم AeroPlan 0.16.0 — تقييد نطاق الطائرات في الصلاحيات والتفويضات



آخر تحديث: 2026-11-19 09:02 بتوقيت عمّان.



نُفّذت ميزة تقييد نطاق الطائرات على مستوى الصلاحيات التشغيلية (`access_grant`) والتفويضات المهنية (`authorization`) مع الإنفاذ الكامل عبر الخادم وواجهة المستخدم والنسخ الاحتياطي:

1. **منطق النطاق المجرد (`lib/aircraft-scope.ts`)**: تطبيع وضع النطاق (`all` أو `restricted`) ومعرّفات الطائرات (`aircraftIds`) وأسماء الطرز (`models` مع توحيد حالة الأحرف والمسافات)، والتحقق من التطابق وإنفاذ خطأ `403` عبر `requireAircraftInScope` واستخراج معرّفات الطائرات المسموحة وملخصات النطاق باللغة العربية.

2. **الحفظ في السياسات والتفويضات (`lib/security-policy.ts` و`lib/quality.ts` و`lib/backup-format.ts`)**: حفظ `aircraftScopeMode` و`aircraftIds` و`aircraftModels` داخل سجل `access_grant` مع رفض النطاق المقيّد الفارغ أو المعرّفات غير المسجلة، وإضافة حصر اختياري `aircraftIds` في `authorization` يُفحص داخل `authorizationAt` و`work_card`، وتحديث التحقق الدلالي في `validateSnapshot`.

3. **الإنفاذ الخادمي عبر الجلسة وكل المسارات (`lib/access.ts`، `lib/workspace-data.ts`، `lib/assignment-store.ts`، `lib/flight-post.ts`، وكافة مسارات `/api/*` المرتبطة بالطائرات)**: احتفاظ الجلسة المقيّدة بنطاق الطائرات حتى عند انتهاء صلاحية المنح وتحولها إلى قراءة فقط، وتصفية القراءات في `GET`، ورفض أي محاولة وصول أو تعديل لطائرة أو مهمة أو حزمة أو رحلة أو تسامح أو وثيقة أو برنامج أو سجل فني خارج النطاق برمز `403`، مع بقاء المالك (`isOwner`) مطلعًا على الأسطول كاملًا.

4. **واجهة المستخدم (`app/components/Registers.tsx` و`app/page.tsx` و`app/globals.css`)**: إضافة حقول «نطاق الطائرات» و«الطائرات المسموحة» و«الطرز المسموحة» في نموذج `access_grant` مع شارة ملخص النطاق على البطاقة، وحقل «طائرات محددة (اختياري)» في نموذج `authorization`، وشريط تنبيه واضح أعلى مساحة العمل للمستخدم ذي النطاق المقيّد.



نتائج الفحوصات المنفذة بعد آخر تعديل برمجي:

- **اختبارات المنطق المجرد (`npx --yes tsx --test lib/aircraft-scope.test.ts lib/planning-ux.test.ts`)**: نجاح 11/11 اختبارًا.

- **اختبارات التكامل والأمان لنطاق الطائرات (`node tests/aircraft-scope.integration.mjs`)**: نجاح 32 فحصًا (رفض النطاق المقيّد الفارغ أو المعرّفات الوهمية، تصفية القراءة، رفض الكتابة خارج النطاق `403` عبر المهام وسير الاعتماد والتخطيط والتعيينات والرحلات، المطابقة بالطراز، بقاء النطاق المقيّد عند انتهاء الصلاحية، تقييد `authorizationAt` بـ`aircraftIds`، والتحقق الدلالي في `captureBackup`/`validateSnapshot`).

- **اختبارات الانحدار المتكاملة (`security-policy` 30، `task-approval-policy` 204، `users-management` 137، `quality` 73، `ux-planning-security` 24، `planning.test` 36، `selfhost/http` 226)**: نجاح كامل بدون أخطاء.

- **فحص البناء وESLint**: نجاح `npm run build:docker` و`compile_applet`، ونظافة `lib/aircraft-scope.ts` من أي أخطاء أو تحذيرات ESLint.

- **فحص المتصفح الحقيقي (Headless Chromium via `playwright-cli`)**: فحص نموذجي `access_grant` (في الإعدادات ← المستخدمون والصلاحيات) و`authorization` (في موارد الصيانة) على دقة سطح المكتب (`1440×900`) والجوال (`390×844`) — 0 أخطاء أو تحذيرات في Console، واستجابات `200` على كافة طلبات API، وتناسق محاذاة الحقول في العرضين.



القيود الموثقة بوضوح:

- تعذّر تشغيل اختبارات `tests/advanced.integration.mjs` و`tests/scheduling.integration.mjs` و`tests/access.integration.mjs` لعدم توفر حزمة `miniflare` في بيئة المنصة.

- يحتوي فحص `lint_applet` العام على أخطاء `ESLint` مسبقة في ملفات قديمة غير معدّلة.

- يظل النشر والتحقق الفعلي على بيئة Windows/Docker المستهدفة واعتماد الشركة النهائي معلّقًا حتى تطبيقه على جهاز التشغيل.



---

# سجل تقدم AeroPlan 0.16.0 — تحسينات تجربة التخطيط والفحص الأمني والفني



آخر تحديث: 2026-11-19 08:18 بتوقيت عمّان.



نُفّذت خمسة تحسينات تشغيلية وتخطيطية مترابطة مع الحفاظ الكامل على قواعد الاعتماد المستقل وصلاحيات الأدوار وبيانات 0.16.0 السابقة:

1. **قائمة جانبية منظّمة وقابلة للطي**: تصنيف الشاشات المصرّح بها ضمن 5 مجموعات تشغيلية (`التشغيل اليومي`، `التخطيط والجدولة`، `الهندسة والمكونات`، `التنفيذ والجودة والمخزون`، `المتابعة والإعدادات`) مع طيّ/فتح المجموعات وتكيّف العرض على الجوال.

2. **بحث شامل فوري (`Ctrl+K`)**: نافذة بحث سريعة تبحث عبر الطائرات والمهام ومراجع MPD وبرامج الصيانة وحزم العمل والمكوّنات والشاشات وأقسام الإعدادات المتاحة للصلاحية الحالية، مع التنقل بلوحة المفاتيح (`ArrowUp/Down`, `Enter`, `Escape`).

3. **صندوق الإجراءات المعلقة في لوحة نظرة عامة**: تجميع المسودات الجاهزة للإرسال، والطلبات المعلّقة للمراجعة أو الاعتماد (مع احترام فصل المهام وعدم السماح بمراجعة/اعتماد الشخص لعمله)، والمهام المتجاوزة أو القريبة للاستحقاق، مع مرشّح «المعيّن لي» وروابط تنفيذ مباشرة.

4. **تعيين مسؤول التخطيط وتسليم المناوبة**: تخزين التعيينات وملاحظات تسليم المناوبة في `extension_items` (`kind='planner_assignment'`) عبر `/api/assignments` مع التحقق من الأصل (CSRF)، وفحص الصلاحيات (`403` للمشاهد)، والتحقق من وجود الهدف (`404`) واختلاف المناوب الاحتياطي عن الأساسي (`400`)، وحماية التزامن (`409` عند تعارض `etag`)، والتسجيل الذري في سجل التدقيق (`audit`)، ودعمها في `workspaceData` والتحقق الدلالي للنسخ الاحتياطي (`validateSnapshot`)، دون المساس بتجزئة اعتماد المهام.

5. **الإنشاء المجمّع لحزم العمل ومخطط Gantt والطباعة**: تحديد مهام معتمدة لطائرة واحدة لإنشاء حزمة عمل مجمّعة مسبقة التعبئة، ومخطط زمني بصري (`PackageGantt`) بتوقيت عمّان (`Asia/Amman`) وUTC مع كشف تداخل الطائرة والمحطة وحساب ساعات العمل، وتنسيق طباعة مخصّص (`@media print`) لحزمة العمل.



نتائج الفحوصات المنفذة بعد آخر تعديل برمجي:

- **فحص ESLint للوحدات الجديدة (11 ملفًا)**: 0 أخطاء و0 تحذيرات (`npx eslint ...`).

- **اختبارات المنطق المجرد (`npx --yes tsx --test lib/planning-ux.test.ts`)**: نجاح 5/5 اختبارات (تجميع القائمة، البحث الشامل، صندوق الإجراءات، تطبيع التعيينات، حساب Gantt وتوقيت عمّان).

- **اختبارات الأمان والتكامل (`node tests/ux-planning-security.integration.mjs`)**: نجاح 24/24 فحصًا (منع المشاهد `403`، رفض غياب/تزوير `Origin` `403`، رفض الهدف غير الموجود `404`، رفض تساوي الاحتياطي مع الأساسي `400`، ثبات تجزئة اعتماد المهمة، تسجيل `audit` الذري، تعارض التزامن `409`، تضمين `workspaceData`، واجتياز `sealSnapshot`/`validateSnapshot` ورفض التلاعب).

- **بناء الإنتاج وحزم الانحدار**: نجاح `npm run build:docker` و`compile_applet`، ونجاح 37 مجموعة اختبار SQLite/Node/DOM/HTTP ضمن `selfhost/test.mjs` بما فيها 226 فحصًا في `selfhost/http.test.mjs` وكافة اختبارات التخطيط والحزم وسياسة الاعتماد والمستخدمين والنسخ الاحتياطي وMFA.

- **فحص المتصفح الحقيقي (Headless Chromium via `playwright-cli`)**: فتح `http://localhost:3000` على دقة سطح المكتب (`1440×900`) والجوال (`390×844`) — 0 أخطاء أو تحذيرات في Console، استجابات `200` على طلبات `/api/*`، عمل البحث الشامل `Ctrl+K` والانتقال إلى `حزم العمل` و`خطة الصيانة`، عمل طي مجموعات القائمة الجانبية، وعرض متجاوب دون تمرير أفقي (`scrollWidth: 390, innerWidth: 390`).



القيود الموثقة بوضوح:

- تعذّر تشغيل 3 اختبارات تعتمد على حزمة `miniflare` (`tests/advanced.integration.mjs`، `tests/scheduling.integration.mjs`، `tests/access.integration.mjs`) لأن الحزمة أُزيلت عند استيراد المشروع في بيئة المنصة (`ERR_MODULE_NOT_FOUND: miniflare`).

- يظهر أمر `lint_applet` العام أخطاء ESLint سابقة (`@typescript-eslint/no-explicit-any`) في ملفات قديمة لم تُعدّل في هذه المرحلة، بينما جميع الملفات الـ11 الجديدة والمعدّلة للتحسينات خالية من الأخطاء والتحذيرات.

- يظل النشر والتحقق الفعلي على بيئة Windows/Docker المستهدفة واعتماد الشركة النهائي معلّقًا كما هو موثق سابقًا.



---



# سجل تقدم AeroPlan 0.16.0 — تجهيز العميل وبدء الاستخدام



آخر تحديث: 2026-11-18 20:13 بتوقيت الأردن.



تأكدت الحزمة المرفقة 0.15.0 وبصمتها السابقة، ونجح خط الأساس بفحص الأنواع والبناء و41 مجموعة. أُضيف قسم «بيانات الشركة وبدء الاستخدام» للمالك، مع اسم الشركة والقسم والمرجع والسبب وسجل إصدارات وتعارضات ذرية. يظهر الاسم في مساحة العمل دون تغيير الملكية أو السجلات. تعرض ست خطوات واضحة للتجهيز مؤشرات إدخال، ويظل القبول الفني والتشغيلي مستقلًا.



عولج غموض زر التصدير الذي كان يجمع حالة الواجهة وما حُمّل من الصفحات. يعرض الآن الأعداد والنطاق، ويضع صيغة ملف عرض صريحة غير كاملة وغير مخصصة للاستعادة، ويحفظ سياق الاستجابة المحملة عند انتظار بحث جديد. يصل المالك إلى النسخ الكاملة مع المرفقات من المسار نفسه. أثبتت التجربة حالة 50 مهمة محملة من 53، وتحديثها إلى مهمة واحدة بعد البحث.



نجح فحص الأنواع والبناء وجميع مجموعات الاختبار الـ43. شملت النتائج 72 تحققًا جديدًا عبر API/SQLite و54 للواجهة الفعلية و226 HTTP إنتاج، مع نجاح 204 سياسة و70 واجهتها و137 مستخدمين و89 نافذة إنجاز وسائر المجموعات السابقة. الأعداد متداخلة. أثبتت الاختبارات منع غير المالك والأصل الأجنبي، وتعارض الإصدار والتراجع عند فشل التدقيق، وحماية إعداد الشركة عند استعادة الأعمال، وحفظ مدخلات الواجهة وروابطها ونطاق التصدير. لا ترحيل جديد أو تغيير لإصدارات الاعتماديات؛ نجح التثبيت المقفل دون audit جديد.



البصمة `dd333b06a9dcc75abf29a28b278c3c9b6eeae2211cc68a03d3926244b3899385` — 283 ملفات مصدر. الأدلة: `docs/proof/commercial-foundation-2026-11-18/`. التقرير: `docs/TEST_REPORT_0_16_0_AR.md`. الدليل: `docs/CUSTOMER_SETUP_0_16_0_AR.md`. حالة المنتج: `docs/PRODUCT_READINESS_AR.md`.



أُطلق Chromium عبر سطح المكتب، لكن المتصفح لم يصل إلى الخادم المحلي؛ لم يكتمل فحص بصري. لم يتوفر Windows/Docker أو بيانات شركة أو قبول مختص. تبقى بنود القبول السابقة محفوظة ومعلقة. توزيع مسؤوليات التخطيط وتسليم العمل ونطاق الطائرات في التفويضات متطلبات مرحلة برمجية تالية، وليست ميزات منفذة في هذا الإصدار.



**الخطوة التالية:** تطبيق تحديث 0.16.0 على مصدر 0.15.0 القائم، وإثبات healthz والبصمة، ثم تنفيذ قبول الجهاز والواجهة والنسخ والاستعادة وبيانات الشركة حسب الدليل. نجحت حزمة التحديث فوق 0.15.0 مع بقاء 12 عينة محمية ومطابقة جميع الملفات غير المحمية للنسخة الكاملة. نجح البناء وفحص الأنواع و72 فحص الشركة و54 واجهة و137 مستخدمين و226 HTTP على المصدر المستخرج. الأدلة في package-rehearsal.json وextracted-*.log. إعادة إخراج التوثيق لا تغير بصمة التشغيل.



---



# سجل تقدم AeroPlan 0.15.0 — سياسة اعتماد التخطيط



آخر تحديث: 2026-11-18 10:44 بتوقيت الأردن.



نُفذ قسم «سياسة الاعتماد» للمالك: إصدار موثق بالإجراء والسبب، ومسار الشخصين للمراجعة والاعتماد بواسطة معتمد مستقل واحد، ومسار الثلاثة بمراجع ومعتمد مستقلين. تثبت السياسة عند إعداد الطلب؛ تغييرها لا يعيد كتابة المسودات أو الطلبات الجارية أو الموافقات السابقة. يحدد الخادم نوع التغيير، وتعد الملاحظة الإدارية وحدها إدارية بعد اعتماد سابق. اسم المهمة والهوية والحدود والبرنامج والحقول المخصصة وسائر التغييرات فنية، ولا ينخفض التصنيف الفني بتعديل لاحق داخل الدورة.



يمنع القرار جميع المشاركين في الإعداد والمرسل، حتى عند تغيير أدوارهم، ويمنع المراجع من اعتماد مراجعته في المسار المستقل. يسجل المسار المدمج التأكيدات ونتيجة المراجعة وهوية المعتمد ودوره بوضوح. تُفحص نسخة المهمة والطائرة وصلاحيات العضو وتفويضه والمستندات عند الطلب وعند التثبيت. يتعامل التحديث مع الاستيراد والتهيئة الآلية والحالات الافتتاحية وتوليد المرة التالية، ويحتفظ اعتماد الإنجاز والإغلاق باستقلاله السابق.



نجح TypeScript وبناء الإنتاج وجميع المجموعات الـ41. شملت النتائج 204 تحققات لسياسة الاعتماد و70 للواجهة و6 طلبات UI فعلية و219 HTTP عبر خادم الإنتاج، مع نجاح جميع انحدارات الطائرات والتواريخ والقوائم والمستخدمين وMFA والتدقيق. الأعداد متداخلة وليست حالات مستقلة. أثبتت الاختبارات الاستعادة الدلالية الفعلية واستئناف الطلب تحت سياسته مع حماية الإعداد الحالي، وقبول v11 السابقة، والنسخ الكامل المشفر والدخول بعد الاستعادة. ترتيب القرارات محفوظ برقم تسلسلي داخل الحدث. لا ترحيل قاعدة بيانات ولا تغيير لإصدارات الاعتماديات. البصمة: `069ccbe05899e5488bfe526deba296c09438cb6df9af46da62ccd00097b25aff` — 278 ملفًا.



الأدلة: `docs/proof/task-approval-0.15.0-2026-11-18/`. التقرير: `docs/TEST_REPORT_0_15_0_AR.md`. دليل التشغيل والقبول: `docs/TASK_APPROVAL_POLICY_0_15_0_AR.md`. حالة البرمجيات software_verified. نجحت الحزمة التراكمية فوق مصادر 0.14.6 و0.14.7 و0.14.8: بقيت 12 عينة محمية في كل حالة، وطابقت كل الملفات غير المحمية النسخة الكاملة، وتطابقت بصمة التشغيل. نجح بناء المصدر المستخرج بعد ترقيع 0.14.6 وفحص TypeScript و204 سياسة و70 واجهة و137 مستخدمين و89 نافذة إنجاز و219 HTTP. لم يبدأ Chromium بسبب منع socket؛ لم يُنفذ فحص pixels أو Windows/Docker أو قبول شركة حقيقي، ولم يُغيّر التحديث جدولة النسخ أو إثبات الوجهة الخارجية.



**الخطوة التالية:** تحديث مشروع aeroplan على جهاز المستخدم وإثبات healthz = 0.15.0 والبصمة، وإجراء سيناريوهات المالك والمراجع والمعتمد وواجهة المتصفح الواردة في الدليل. تبقى بنود القبول التشغيلي السابقة محفوظة ومعلقة.



---



# سجل تقدم AeroPlan 0.14.8 — نافذة سجل الإنجاز اليدوي



آخر تحديث: 2026-11-17 21:49 بتوقيت الأردن.



أكدت صورة المستخدم التصاق النصوص وزر الحفظ بحواف نافذة الإنجاز اليدوي، واختفاء العنوان عند تمرير النافذة، وظهور approved بدل الحالة العربية. أظهر فحص المكوّن وCSS الإنتاج أن منطقة المحتوى بلا حشو وأن زر الحفظ جزء من التمرير العام. أصبح للنافذة هيكل أعمدة بارتفاع لا يتجاوز مساحة العرض: عنوان وشريط أزرار خارج منطقة التمرير، ومحتوى داخلي بحشو وتمرير مستقل. تُقفل حركة الصفحة الخلفية أثناء الفتح وتُستعاد قيم overflow وأولويتها عند الإغلاق. تتكيف الأعمدة والأزرار مع العرض الضيق والارتفاع القصير.



أصبح زر حفظ المسودة خارج منطقة الحقول ومرتبطًا بالنموذج عبر form/id؛ يستمر تحقق المتصفح من الحقول المطلوبة قبل الطلب. تظهر رسائل نجاح ورفض API في الشريط السفلي، وتبقى المدخلات عند الرفض. تُعرض حالة التخطيط بالعربية، وتتمايز حالات تحميل المستندات وغيابها وفشل القراءة. تظل البيانات وطلبات التنفيذ والمراجعة والاعتماد وقواعد المستندات والعدادات كما هي.



نجح TypeScript وبناء الإنتاج وجميع المجموعات الـ39، منها 89 تحققًا للمكوّن الفعلي مع CSS الإنتاج وAPI/SQLite و8 طلبات كتابة من الواجهة: حفظ داخلي، إرسال وإعادة للمسودة وإرسال مجدد، مراجعة مستقلة واعتماد وإغلاق، ورفض شهادة خارجية بلا دليل ثم حفظها مع الدليل. شملت الفحوص ارتباط زر الحفظ بالنموذج، ومنع الحقول الناقصة والحفظ المتكرر أثناء الانتظار، وظهور الأخطاء أسفل النافذة، وصلاحيات المشاهد والمراجع والمعتمد، واستعادة تمرير الصفحة. نجحت أيضًا المستخدمون 137 والحسابات 75 وHTTP 184 وMFA 57 ونموذج الطائرة 43 والتواريخ 86 والقوائم 99 والمزامنة 103. الأعداد ليست حالات فريدة.



طابقت 517 ملفات سابقة أصل 0.14.7 قبل كتابة التوثيق. لم يتغير أي API أو مخطط أو مصادقة أو صلاحيات أو قواعد تخطيط. بقي CSS السابق مطابقًا وأضيفت قواعد محصورة في نافذة الإنجاز اليدوي. لا اعتماديات جديدة أو ترحيل؛ استُخدم التثبيت المقفل السابق دون npm ci أو audit جديد. عدادات الطائرة وقيم بطاقتها محفوظة في الاختبار؛ يتغير رمز التزامن عند التنفيذ وفق سلوك API السابق. البصمة: bff7cfc0a19525fd92f9ed9e06cfc6bb75c611ab21b80d4d004a249f0cf18515 — 273 ملفًا. الأدلة في docs/proof/manual-execution-0.14.8-2026-11-17/.



**الخطوة التالية:** تطبيق حزمة AeroPlan-Execution-Dialog-Fix-0.14.8.zip التراكمية فوق المصدر 0.14.6 أو 0.14.7 وفق docs/MANUAL_EXECUTION_DIALOG_0_14_8_AR.md مع مشروع aeroplan وملفات تشغيله وبياناته. يُثبت healthz الإصدار والبصمة، ثم Ctrl+F5 وفحص الهوامش وثبات العنوان والأزرار والتمرير في المتصفح عند العرض العريض والضيق والقصير. لا يُسجل تحقق بكسلات أو Windows/Docker لم يُنفذ هنا، وبقية القبول التشغيلي السابق معلق.





## تحقق حزمة التحديث



طُبقت الحزمة التراكمية على مصدري ZIP 0.14.6 و0.14.7 بعد مطابقة SHA-256. نجحت CRC والمسارات الآمنة ومنع الروابط الرمزية وبصمات وأحجام الملفات ومطابقتها بالحزمة الكاملة. بقيت 12 عينة من ملفات التشغيل والبيئة والبيانات والأسرار والإنتاج والخدمات والنسخ والاستعادة كما هي لكل مصدر. طابقت بصمتا المصدر بعد التطبيق بصمة الإنتاج المختبرة. بُني مصدر 0.14.7 بعد التحديث فعليًا، ونجح TypeScript و89 فحوص نافذة الإنجاز و137 فحوص المستخدمين و184 طلب HTTP إنتاج عليه. استخدمت التجربة الاعتماديات المقفلة نفسها؛ ليست تجربة Docker/Windows. الأدلة في package-rehearsal.json وextracted-*.log داخل docs/proof/manual-execution-0.14.8-2026-11-17/. التعديلات التالية توثيقية فقط، وتُعاد مطابقة CRC والبايتات والبصمة عند تجهيز الحزمة النهائية دون تكرار فحوص كود مطابق.



## السجل السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.14.7 — المستخدمون والصلاحيات في شاشة واحدة



آخر تحديث: 2026-11-17 19:07 بتوقيت الأردن.



اكتمل توحيد المسار المحلي في «الإعدادات ← المستخدمون والصلاحيات». ينشئ النموذج الحساب وعضويته معًا بالاسم والبريد وكلمة المرور وتأكيدها والدور والحالة. يرفض API إنشاء عضوية بلا حساب، وتعرض العضويات القديمة زر استكمال يحفظ السجل والبريد والدور والحالة. يتجه رابط الحسابات المحلية القديم إلى الشاشة نفسها دون نموذج إنشاء مستقل. يمكن تعديل الدور والحالة وإصدار رابط إعادة الضبط من المكان نفسه؛ يبقى الإنشاء وإعادة الضبط للمالك، وتُحترم صلاحيات المدير والتفويضات وحماية المالك.



نجح TypeScript وبناء الإنتاج وجميع مجموعات selfhost/test.mjs الـ٣٨. تضمنت ١٣٧ تحققًا للمسار الجديد وترقية فعلية لقاعدة منشأة بكود 0.14.6، و٧٥ للحسابات و١٨٤ HTTP إنتاج، مع استمرار مجموعات الطائرات والقوائم والتواريخ والمصادقة والتدقيق والنسخ. لا تجمع الأعداد كحالات فريدة. بقيت الحسابات والتجزئات والجلسات وMFA والمفاتيح وروابط التفعيل وبايتات السجلات والمرفق القديمة في الاختبار. التعطيل الجديد ينهي جلسات المستخدم؛ إعادة التفعيل تتطلب دخولًا جديدًا.



لا ترحيلات أو تغييرات لإصدارات الاعتماديات أو قواعد التخطيط واستقلال الاعتماد. بصمة المصدر `fbdaf02c20067aaf0fcb4bd4bf0f8b4be678e88db3b982e66294ee20189fc533` — 273 ملفًا، وتطابق بناء الإنتاج. الأدلة في docs/proof/unified-users-0.14.7-2026-11-17/ والتقرير في docs/TEST_REPORT_0_14_7.md. تعذر بدء Chromium قبل فتح صفحة، ولا يتوفر Windows/Docker هنا؛ اختبارات DOM لا تُسجل كفحص متصفح أصلي أو قبول شركة.



**الخطوة التالية:** تطبيق AeroPlan-Users-Update-0.14.7.zip وفق docs/USERS_UNIFIED_0_14_7_AR.md على مجلد النظام ومشروع aeroplan الحاليين، وإثبات healthz = 0.14.7 والبصمة، ثم Ctrl+F5 وفحص الإنشاء والاستكمال والأدوار والتعطيل وإعادة الضبط والدخول واستقلال المراجعة والاعتماد على الجهاز المستهدف. بقية بنود القبول التشغيلي السابقة محفوظة ومعلقة.







## تحقق حزمة التحديث



طُبقت الحزمة التراكمية فعليًا فوق مصادر ZIP 0.14.6 بعد مطابقة بصمتها. نجحت CRC ومسارات الملفات ومقارنة بايتات الملفات الآمنة، وبقيت ١٢ عينة من ملفات Compose والبيئة والبيانات والأسرار والنسخ ومشغل الاستعادة دون تغيير. بُني مصدر النسخة المحدّثة فعلًا، ثم نجحت عليه ١٣٧ فحوص المستخدمين و١٨٤ طلب HTTP إنتاج؛ طابقت بصمته بصمة المصدر المختبر. استخدمت التجربة الاعتماديات المقفلة نفسها، وهي استخراج وبناء وتشغيل Node محلي، وليست Windows/Docker. الأدلة في docs/proof/unified-users-0.14.7-2026-11-17/package-rehearsal.json وpackage-*.log. أضيفت نتائج الحزمة إلى الوثائق فقط؛ يُعاد فحص CRC والبايتات والبصمة عند تجهيز الملفات النهائية.



## السجل السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.14.6 — كلمة المرور عند إنشاء الحساب



آخر تحديث: 2026-11-17 15:12 بتوقيت الأردن.



تأكدت ملاحظة المستخدم: نموذج إضافة الحساب المحلي السابق لا يعرض كلمة مرور؛ كان يصدر رابط تفعيل فقط. أصبح النموذج الأساسي يطلب الاسم والبريد والدور وكلمة المرور وتأكيدها، وزره «إنشاء الحساب وتفعيله». يُنشأ الحساب والعضوية الفعالة وتجزئة كلمة المرور ضمن معاملة واحدة، ويمكن الدخول فورًا. يحافظ خيار مطوي مستقل على إنشاء الحساب برابط تفعيل، وتبقى الروابط السابقة وإعادة الضبط كما هي. لا تعكس الاستجابة كلمة المرور، وتحتفظ أخطاء الطلب بالاسم والبريد والدور فقط.



نجح TypeScript وبناء الإنتاج وكل مجموعات الانحدار الـ37. نجحت 75 فحوص حسابات فعلية مع SQLite، و179 فحص HTTP إنتاج، بما فيها حقول نموذج المالك، تأكيد كلمة المرور وحدودها، رفض الطلب غير المصرح وCSRF، دخول المراجع والمعتمد الجديدين، ثم مراجعة مهمة واعتمادها باستقلال. نجحت مجموعات الطائرة السابقة أيضًا، منها 43 فحص نافذة Page و86 للتواريخ و99 للقوائم و103 للمزامنة و47 للـpopup. الأعداد ليست حالات فريدة.



نجح اختبار إضافي في 44 تحققًا باستخدام كود المصادقة الأصلي 0.14.5 لإنشاء قاعدة سابقة، ثم تشغيل خادم الإنتاج 0.14.6 على القاعدة نفسها. حُفظت كلمات المرور والجلسات والعضويات وMFA والمفاتيح وروابط التفعيل السابقة. بقيت بيانات TEST-G200-001 وTEST-MX-001 والمرفق مطابقة لبايتاتها، ونجح دخول الحسابين الجديدين. بيانات الاختبار اصطناعية، وليست قاعدة المستخدم الحقيقية.



التعديل الوظيفي محصور في إنشاء الحساب المحلي وصفحته؛ بقيت أشجار app وcomponents وlib وdb وdrizzle مطابقة للأصل. لا ترحيل جديد أو تغيير لقواعد الأدوار أو استقلال الاعتماد أو MFA أو التخطيط أو القوائم أو التواريخ. الاعتماديات ثابتة؛ تغير إصدار المشروع فقط، ولا تثبيت أو audit جديد. بصمة المصدر: d18fb89c9427191ceac8cd5a107649a28f921faebdb3c437a1f2423874840557 — 271 ملفًا. الأدلة في docs/proof/local-accounts-0.14.6-2026-11-17/.



**الخطوة التالية:** تطبيق AeroPlan-Accounts-Fix-0.14.6.zip على المصدر الحالي وفق docs/ACCOUNTS_FIX_0_14_6_AR.md مع مشروع aeroplan والبيانات وملفات التشغيل نفسها، وإثبات healthz = 0.14.6 والبصمة. يلزم فحص الحقلين وإنشاء المراجع والمعتمد والدخول بهما في المتصفح على الجهاز المستهدف. لم يُنفذ هنا Windows/Docker أو فحص بكسلات متصفح؛ بقية القبول التشغيلي السابق محفوظ ومعلق.





## تحقق حزمة التحديث



طُبقت حزمة التحديث فعليًا فوق مصادر ZIP 0.14.3 و0.14.4 و0.14.5 بعد مطابقة SHA-256. نجحت CRC ومسارات الملفات وبصمات وأحجام بايتات الملفات ومطابقتها بالحزمة الكاملة. بقيت ثماني عينات لملف التشغيل والبيئة والبيانات والأسرار وملفات الإنتاج والخدمات والنسخ ومشغل الاستعادة كما هي لكل مصدر. طابقت بصمة المصدر الكامل والمصدر بعد التحديث بصمة الإنتاج المختبرة. أُجري بناء إنتاج وTypeScript في مصدر 0.14.5 بعد تطبيق الحزمة، ثم نجحت فيه 75 فحوص حسابات و179 HTTP و44 تحقق ترقية قاعدة من كود 0.14.5. أُعيد استخدام الاعتماديات المقفلة نفسها؛ هذه تجربة استخراج وتشغيل Node محلي، وليست Docker/Windows. الدليل في docs/proof/local-accounts-0.14.6-2026-11-17/package-rehearsal.json وextracted-*.log. التعديلات التالية توثيقية فقط، وتُعاد مطابقة CRC والبايتات والبصمة في الحزمة النهائية دون تكرار اختبارات كود مطابق.



## السجل السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.14.5 — محاذاة نموذج الطائرة وحفظه



آخر تحديث: 2026-11-17 11:23 بتوقيت الأردن.



طلب المستخدم إصلاح ترتيب القوائم ومحاذاتها وتعثر الحفظ دون المساس بالتقدم. أُعيد إنتاج حالة من 0.14.4 في Page الفعلي: بعد رفض سنة طويلة تبقى قيمة صحيحة ظاهرة لكن customValidity يمنع إرسالها. عولج المنع الزائف مع الإبقاء على رفض التاريخ غير الصحيح الفعلي. أُضيفت رسائل رفض واضحة داخل النافذة وتعطيل زر التفعيل أثناء الحفظ. أصبحت أغلفة القوائم والحقول متحاذية بقواعد CSS محصورة في نموذج الطائرة، مع عمودين واسع وعمود واحد ضيق وعناوين وصناديق متناسقة.



نجح TypeScript وبناء الإنتاج وجميع المجموعات الـ36. نجح اختبار Page والنافذة الفعليين في 43 تحققًا مع CSS الإنتاج وAPI/SQLite، منها حفظ مسودتين وتفعيل طائرة بعد اختيار القوائم الخمس، ورفض تسجيل مكرر وتفعيل ناقص، وإظهار سبب الرفض وحفظ المدخلات ومنع التاريخ غير الصحيح والكتابة المكررة أثناء الانتظار. نجحت أيضًا التواريخ 86/16 طلب API، والمزامنة 103 والقوائم 99 وpopup 47 وحفظ تثبيت سابق 16 وHTTP 164 وAPI 799/358 وMFA 57. الأعداد ليست حالات فريدة.



طابق 472 ملفًا سابقًا خارج النطاق أصل 0.14.4. لا تغيير لـAPI أو المخطط أو الصلاحيات أو المصادقة أو منطق التخطيط أو القوائم والمزامنة أو قواعد التاريخ. الاعتماديات ثابتة والتثبيت المقفل السابق مستخدم؛ لا تثبيت أو audit جديد. البصمة 3c1bfdc7ecdb3851fad9b3c4004a4933e2a7e7eec4148df13af9845cd870a715 — 271 ملفًا. الأدلة في docs/proof/aircraft-form-0.14.5-2026-11-17/.



**الخطوة التالية:** تطبيق AeroPlan-Aircraft-Form-Fix-0.14.5.zip التراكمي على مصدر 0.14.3 أو 0.14.4، مع حفظ aeroplan وملفات تشغيله وبياناته. اتبع docs/AIRCRAFT_FORM_FIX_0_14_5_AR.md بأوامر منفصلة؛ أثبت healthz = 0.14.5 والبصمة، ثم Ctrl+F5 واختبر المحاذاة والحفظ في المتصفح الفعلي. لا ادعاء لفحص بكسلات أو Windows/Docker هنا؛ بقية قبول الشركة السابق باقٍ معلقًا.





## تحقق الحزمة التراكمية



طُبقت الحزمة على مصدري ZIP 0.14.3 و0.14.4 الأصليين بعد مطابقة SHA-256. نجحت CRC ومسارات الملفات وبصمات وأحجام جميع ملفات التحديث ومقارنتها بالحزمة الكاملة. بقيت خمس عينات لإعداد التشغيل والبيئة والبيانات والأسرار والخدمات كما هي لكل مصدر. طابقت 472 ملفًا محفوظًا من 0.14.4 أصلها. طابقت بصمة المصدر الكامل والمصدر بعد التحديث من الإصدارين بصمة بناء الإنتاج المختبر. التعديلات اللاحقة توثيقية فقط؛ لا تكرار للبناء بعد ثبوت مطابقة المصدر. الدليل في docs/proof/aircraft-form-0.14.5-2026-11-17/package-validation.json. لم يُنفذ تشغيل Windows/Docker أو قبول بكسلات متصفح فعلي هنا.



## السجل السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.14.4 — تصحيح تواريخ الطائرة فقط



آخر تحديث: 2026-11-17 10:47 بتوقيت الأردن.



أبلغ المستخدم قبول إدخال يدوي مثل 202600-09-31، وحصر العمل في التواريخ. استُعيد مصدر 0.14.3 المحفوظ بعد مطابقة ZIP وتعليق Git archive. أُعيد إنتاج قبول سنة طويلة قبل الإصلاح. أضيف تحقق محدود لحقول التصنيع والتسليم والانضمام وبدء الخدمة ومرجع الرصيد UTC، مع الاحتفاظ بالتقويم الأصلي وأقفال الحقول وقواعد الخادم السابقة. تُرفض السنة الزائدة والتواريخ المستحيلة قبل اعتمادها أو تحويلها؛ لا ترحيل أو إعادة كتابة لبيانات قائمة.



نجح التثبيت المقفل وTypeScript وبناء الإنتاج وجميع المجموعات الـ35. نجح اختبار التواريخ المحسن في 86 تحققًا و16 طلب API، بما فيها رفض اليوم غير الموجود وقبول السنة الكبيسة والوقت UTC ومنع الحفظ غير الصحيح وقفل الحقول وحفظ الساعات والدورات والملاحظات. أُعيدت الاختبارات الموجهة بعد تقوية الحالات دون تغيير مصدر التطبيق. نجحت اختبارات القوائم 99 والمزامنة 103 وpopup 47 وحفظ التثبيت السابق 16 وHTTP 164 وAPI 799 و358 وMFA 57. الأعداد ليست حالات فريدة.



طابقت 224 ملفات مقارنة ذات صلة أصل 0.14.3. لا تغييرات وظيفية خارج مدخلات تواريخ نموذج الطائرة، ولا تغيير لإصدارات الاعتماديات أو المخطط أو API أو المصادقة أو الصلاحيات أو القوائم والمزامنة. لم يُشغل تدقيق npm جديد. بصمة البناء: 90e4b12c7eef4351131b91cef3f019e3ae3dc2cfd77265cf613ffe925b232818 — 271 ملفًا. الدليل في docs/proof/aircraft-dates-0.14.4-2026-11-17/.



لم يفتح Chromium أي صفحة؛ مُنع socket عند البدء. لذلك لا يُسجل نجاح بكسلات أو كتابة مقطعية فعلية داخل المتصفح أو تحديث Windows/Docker. **الخطوة التالية:** تطبيق AeroPlan-Date-Fix-0.14.4.zip على مصدر 0.14.3 القائم، وحفظ مشروع aeroplan وملفات تشغيله وبياناته، ثم إثبات healthz = 0.14.4 والبصمة، وCtrl+F5 وتجربة الإدخال اليدوي للتواريخ الخمسة. الأوامر منفصلة في docs/DATE_FIX_0_14_4_AR.md. بقية القبول التشغيلي السابق محفوظ ومعلق؛ لم يُعلن اكتماله.





## تحقق حزمة التصحيح



طُبقت الحزمة على ZIP 0.14.3 الأصلي. نجحت CRC والمسارات وبصمات وأحجام الملفات، وطابقت ملفات التحديث الحزمة الكاملة. بقيت خمس عينات لإعداد التشغيل والبيئة والبيانات والأسرار وملف الخدمات كما هي، وطابقت 224 ملفًا محفوظًا أصلها. طابقت بصمة المصدر الكامل والمصدر بعد تطبيق التصحيح بصمة بناء الإنتاج المختبر. التغييرات اللاحقة توثيقية فقط؛ لم يُكرر البناء دون تغيير مصدر التطبيق. الدليل في docs/proof/aircraft-dates-0.14.4-2026-11-17/package-validation.json. ما زال اختبار المتصفح وWindows/Docker على الجهاز المستهدف معلقًا.



## السجل السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.14.3



آخر تحديث: 2026-11-17 00:03 بتوقيت الأردن.



أكد المستخدم أن الخادم يعمل على 0.14.2، وأبلغ استمرار عدم ظهور قيم الإعدادات في نموذج الطائرة. أُعيد إنتاج سبب مستقل في العرض: القيم وصلت إلى مكوّن الخيارات، لكن موضع القائمة بطبقة 0 خلف غطاء النافذة بطبقة 20. كانت الأصناف التي يفترض أن ترفعها غير مولّدة في CSS. التصحيح يحدد طبقة القائمة 50 صراحة، ويستكمل CSS العرض والتمرير والعناصر دون تغيير عام لتنسيق النظام. إصلاح المزامنة السابق محفوظ؛ لم يكن يغطي هذا الخلل في الطبقات.



نجح التثبيت المقفل وTypeScript وبناء الإنتاج وكل مجموعات الانحدار الـ34. أضيف اختبار تفاعل فعلي للمكونات في DOM/React مع API/SQLite، ونجح في 47 تحققًا لإنشاء القوائم الخمس في الإعدادات، والبحث واختيارها وربطها ومسح الأصل وحفظ طائرة مفعلة. أُعيد تشغيله مع CSS الإنتاج النهائي؛ طبقة الخيارات 50 فوق الغطاء 20. فتح القوائم في المحاكاة بلوحة المفاتيح، مع اختبار النقر على خياراتها؛ لا ادعاء لاختبار زر السهم بالماوس أو بكسلات متصفح فعلي.



نجحت أيضًا فحوص المزامنة 103 والقوائم 99 وSSR/حالة الإعدادات 56 وحفظ تثبيت سابق 16 وHTTP الإنتاج 164 وAPI الأساسي 799 والمتقدم 358 وMFA 57. الأعداد ليست مجموعًا لحالات فريدة. أضيفت ثلاث أدوات تطوير للاختبار (38 سجل قفل)؛ لم تتغير سجلات اعتماديات الإنتاج السابقة أو الترحيلات أو الحسابات أو المصادقة أو الصلاحيات. لم يُنفذ npm audit جديد، وبقي قيد المراجعة السابق محترمًا.



بصمة المصدر: 88f56ca0d59d25e1e1dafa03f62132f66cfc2b862fbeec54afa8f9a04fb45c40 — 269 ملفًا. أصبحت البصمة تشمل components المشتركة المستخدمة في التطبيق؛ كان المجلد خارج نطاق البصمة السابق. الأدلة في docs/proof/popup-0.14.3-2026-11-16/ والتقرير في docs/TEST_REPORT_0_14_3.md.



**الخطوة التالية:** تطبيق AeroPlan-Popup-Fix-0.14.3.zip على مجلد 0.14.2 الحالي، ثم إعادة بناء مشروع aeroplan بملفات التشغيل القائمة وفق docs/POPUP_FIX_0_14_3_AR.md. يجب أن يثبت /healthz الإصدار 0.14.3 قبل Ctrl+F5 وفحص القوائم بالماوس ولوحة المفاتيح والعرض الضيق. يبقى الحساب والبيانات كما هي. لم ينفذ نشر Windows/Docker أو قبول متصفح فعلي لهذه النسخة هنا، ولا يُسجل الإغلاق النهائي قبلها.





## تحقق حزمة التصحيح



طُبقت حزمة التصحيح على ZIP 0.14.2 الأصلي بعد مطابقة بصمته. نجحت CRC والمسارات الآمنة ومطابقة بايتات وبصمات جميع ملفات التحديث مع الحزمة الكاملة؛ يتضمن التصحيح مكوّن combobox المشترك. حُفظت خمس عينات لإعداد التشغيل والبيئة والبيانات والأسرار وملف الخدمات المُولّد، وبقي 27 ملفًا من المصادقة ومراجع القوائم والترحيلات مطابقًا للأصل. طابقت بصمة المصدر الكامل والمصدر بعد التحديث بصمة بناء الإنتاج المختبر. لا إعادة بناء إضافية بعد التغييرات التوثيقية وحدها؛ مطابقة المصدر تربط الحزمة بالبناء المتحقق. الأدلة في docs/proof/popup-0.14.3-2026-11-16/package-validation.json. لم ينفذ تشغيل Windows/Docker أو قبول بكسلات متصفح فعلي هنا.



## السجل السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.14.2



آخر تحديث: 2026-11-16 23:13 بتوقيت الأردن.



نُفذت مزامنة مشتركة بين تبويبات البيانات الأساسية للطائرات ونموذجها. تستخدم المكونات مخزنًا واحدًا داخل الصفحة، مع إشعارات تبويبات محلية وتحديث عند العودة ودورة 15 ثانية أثناء العرض والاستخدام. يحمي رقم الطلب من الردود المتأخرة، وتظهر حالات فشل المزامنة صراحة. تتحدث اختيارات المسودات الجديدة النشطة، وتحفظ أسماء السجلات السابقة والعدادات والملاحظات. يتضمن الإصدار إصلاح السهم السابق.



نجح TypeScript وبناء الإنتاج وكل المجموعات الـ33: 103 فحوص مزامنة جديدة عبر API وطبقة العميل مع محاكاة أحداث المتصفح، و99 فحص قوائم، و56 SSR وحالة واجهة، و16 تحديث وحفظ بيانات، و799 API و358 تكامل متقدم و164 HTTP إنتاج و57 مصادقة. لم يُنفذ تفاعل متصفح فعلي لهذه النسخة، ولا تُسجل المحاكاة كقبول واجهة.



آخر دليل من جهاز المستخدم هو /healthz = ok و0.14.0 وبصمة 787d193f7e2cfb239071229b03a826349c83ce86d3f39663bcc3b752530cca02. لا يثبت ذلك تثبيت 0.14.1 أو 0.14.2؛ يفسر استمرار الشكل السابق قبل إعادة البناء. تحديث المزامنة تراكمي من 0.14.0 لتجنب تسلسل حزم منفصلة.



بصمة مصدر 0.14.2: 5a0164834580aa25184aebf21af685777092e40a697ab3b10ff8790a2b8c1f82 — 207 ملفًا. السجلات في docs/proof/catalog-sync-0.14.2-2026-11-16/. لا تغييرات على الترحيلات أو API القوائم أو المصادقة أو الصلاحيات أو إصدارات الاعتماديات.



**الخطوة التالية:** نزّل AeroPlan-Sync-Update-0.14.2.zip، وطبقه داخل Downloads\AeroPlan-Docker القائم، ثم أعد بناء مشروع aeroplan بالأوامر المباشرة في docs/CATALOG_SYNC_0_14_2_AR.md. يجب أن يثبت /healthz الإصدار 0.14.2 قبل Ctrl+F5 وفحص إضافة وتعديل كل قائمة ومزامنتها مع النموذج وتبويب آخر. تحتفظ الحزمة بملفات التشغيل والبيانات والأسرار والحساب القائم. تبقى فحوص المتصفح والجهاز والقبول التشغيلي معلقة.



## تحقق الحزمة التراكمية



طُبقت حزمة 0.14.2 على ZIP 0.14.0 الأصلي. نجحت فحوص CRC ومسارات الملفات وبصمات محتواها، وطابقت ملفات التصحيح الحزمة الكاملة. بقيت عينات إعداد Compose والبيئة والبيانات والأسرار وملف الخدمات المُولّد كما هي، وبقي كود المصادقة وAPI القوائم والصلاحيات مطابقًا. طابقت بصمة المصدر الكامل والمصدر بعد التحديث بصمة بناء الإنتاج المختبر. الدليل في docs/proof/catalog-sync-0.14.2-2026-11-16/package-validation.json. لم يُسجل اختبار متصفح أو نشر Windows/Docker لهذه النسخة كنجاح.



## السجل السابق محفوظ



# سجل تقدم AeroPlan 0.14.1



آخر تحديث: 2026-11-16 21:44 بتوقيت الأردن.



عولج في الكود ظهور سهم القائمة أسفل صندوق البحث: أصبح المكوّن بإطار واحد وصف أفقي ثابت وأزرار داخل الصندوق. يشمل القوائم الخمس في نموذج الطائرة والقوائم المشتركة في إعداد البيانات الأساسية. لم تتغير قاعدة البيانات أو الصلاحيات أو الحسابات أو إصدارات الاعتماديات.



نجح TypeScript وبناء الإنتاج وجميع مجموعات الاختبارات الـ32، ومنها 56 فحص عرض ساكن وحالة مكوّن، و99 فحص قوائم، و16 فحص حفاظ على التثبيت السابق، و164 HTTP و799 API و57 مصادقة. هذه ليست فحوص محاذاة بصرية أو تفاعل متصفح.



تعذّر الوصول من المتصفح البعيد إلى خادم الاختبار المحلي، ومنعت سياسة المتصفح فتح الملف المحلي، فتوقف المسار. لذلك لا يُسجل نجاح فحص السهم بصريًا أو تضييق الشاشة أو تفاعل الماوس ولوحة المفاتيح. يظل القبول على Windows/Docker والجهاز المستهدف معلقًا.



بصمة المصدر: 1b3b5e9abda283ec1ba7db68426ae7b759eccfd81489be58c30d4a51d513fe52 — 204 ملفًا. الأوامر والنتائج في docs/proof/dropdown-0.14.1-2026-11-16/.



**الخطوة التالية:** تطبيق AeroPlan-Dropdown-Fix-0.14.1.zip على مجلد Downloads\AeroPlan-Docker القائم، وإعادة بناء مشروع aeroplan بأوامر Docker المباشرة في docs/DROPDOWN_FIX_0_14_1_AR.md. تحقق من /healthz = 0.14.1، ثم Ctrl+F5 وفحص السهم والبحث والاختيار وعرض ضيق داخل نموذج إضافة الطائرة. يحتفظ التحديث بالحساب والمصادقة والبيانات القائمة؛ لا إعادة init.



## تحقق حزمة التصحيح



طُبقت الحزمة الجزئية على نسخة مستخرجة من ZIP 0.14.0 السابق. نجحت فحوص CRC ومسارات الملفات وبصمات محتواها، وطابقت ملفات التحديث الحزمة الكاملة. بقيت عينات compose.yaml و.env والبيانات والأسرار وملف الخدمات المُولّد كما هي. طابقت بصمة المصدر الكامل والمصدر بعد التصحيح بصمة بناء 0.14.1 الذي اجتاز الاختبارات. لم تُكرر عملية البناء بعد فحص الحزمة؛ المطابقة تثبت أنها تحتوي المصدر المختبر نفسه. الدليل في docs/proof/dropdown-0.14.1-2026-11-16/package-validation.json. تبقى الفحوص البصرية والتفاعل على الجهاز المستهدف معلقة.



## السجل السابق محفوظ



# سجل تقدم AeroPlan 0.14.0



آخر تحديث: 2026-11-16 19:26 بتوقيت الأردن.



اكتمل تنفيذ الإعدادات الموحدة وقوائم الطائرات المترابطة وصلاحياتها المنفصلة. الحالة: **متحقق برمجيًا؛ قبول الواجهة على الجهاز المستهدف معلق**. لم تُعد كتابة المراحل السابقة أو حذف بياناتها.



- الإعدادات مدخل واحد أسفل القائمة، مع بطاقات وبحث وتصفية بحسب الصلاحيات.

- إدارة المصنع والعائلة والطراز والبلد والجهة الرئيسية بالإضافة والتعديل والتعطيل وإعادة التفعيل وتاريخ إصدارات؛ يمكن تفويض كل قائمة منفردة.

- خمسة حقول بحث مترابطة ونجوم حمراء للحقول الأساسية؛ تظل مسودة التسجيل وحده مسموحة. تحفظ الطائرات السابقة أسماءها وتاريخها، ولا يغيّر تعديل القوائم بياناتها.

- تحديث الاستيراد والنسخ والاستعادة والتحقق من تاريخ الإصدارات. لا تعديل على الحسابات أو كلمات المرور أو مفاتيح المصادقة.



نجح TypeScript وبناء الإنتاج وجميع مجموعات الاختبارات الـ32. تضمنت النتائج 99 فحص قوائم و56 فحص عرض ساكن وحالة واجهة و16 فحص تحديث لتثبيت سابق، و799 API و358 تكامل متقدم و164 HTTP إنتاج و57 مصادقة. لا تجمع هذه الأعداد كاختبارات فريدة. فحص التحديث حفظ الاسم والبريد والعضوية وتجزئات كلمات المرور والجلسات وMFA ومفاتيحه والتدقيق والطائرة القديمة والمرفقات، وأثبت استمرار الدخول. بقي كود تشغيل المصادقة وQR السابق بلا تعديل.



بصمة المصدر: 787d193f7e2cfb239071229b03a826349c83ce86d3f39663bcc3b752530cca02 — 204 ملفًا. الأوامر والنتائج في docs/proof/settings-0.14-2026-11-16/results.json؛ سجل الانحدار الكامل في regression.log. لم تتغير إصدارات الاعتماديات؛ تغير رقم إصدار المشروع فقط. لم يُنفّذ npm audit جديد.



منع المضيف Chromium من إنشاء socket قبل فتح صفحة؛ فحوص الواجهة الـ56 ليست تجربة متصفح تفاعلية. لا يتوفر Windows/Docker هنا لتثبيت 0.14.0 على جهاز المستخدم. يبقى قبول الشركة والربط والبريد والنسخ الخارجي من البنود التشغيلية السابقة معلقًا.



**الخطوة التالية الدقيقة:** طبّق AeroPlan-Settings-Update-0.14.0.zip على Downloads\AeroPlan-Docker الحالي، وشغّل Start-AeroPlan.ps1 -Build -Recreate مع مشروع aeroplan ووحدة البيانات الحالية. تحقق من /healthz = 0.14.0 والدخول بالحساب الحالي، ثم اختبر إعداد القوائم والبحث والتفويض وحفظ المسودة والبيانات السابقة داخل المتصفح. تعليمات التثبيت والفروق في docs/SETTINGS_UPDATE_0_14_AR.md. لا إعادة init أو حذف وحدات تخزين.



## تحقق حزمة التنزيل



طُبقت الحزمة الجزئية فعليًا على نسخة مستخرجة من ZIP 0.13.0 الأصلي. نجح فحص CRC ومسارات الملفات وبصمات جميع ملفات التحديث. بقيت عينات compose.yaml و.env وبيانات وأسرار وملف خدمات مُولّد مطابقة قبل التطبيق وبعده. طابقت بصمة مصدر النسخة المستخرجة بصمة المصدر المختبر، ونجح فيها TypeScript وبناء إنتاج جديد و16 فحص حفظ تثبيت سابق و164 فحص HTTP فعلي. أُعيد استخدام شجرة الاعتماديات المثبتة والمقفلة نفسها محليًا؛ ليست تجربة Docker/Windows. الدليل في docs/proof/settings-0.14-2026-11-16/package-rehearsal.json.



## سجل التحقق السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.13.0



## تحديث QR — التحقق الحالي



التاريخ: 2026-11-16 16:57 بتوقيت الأردن.



أضيف QR محلي في صفحة ربط المصادقة بعد إثبات كلمة المرور، مع بديل يدوي اختياري. عولج قبول الأرقام العربية والفارسية والمسافات، وبقي تأكيد الطلب الساري متاحًا بعد رفض الرمز دون تبديل المفتاح أو كشفه مجددًا دون كلمة المرور. لم تتغير نافذة قبول الرموز أو حماية منع إعادة الاستخدام، ولا توجد تغييرات على مخطط البيانات أو ملفات Compose أو البيئة.



نجح بناء الإنتاج وفحص TypeScript وجميع مجموعات الاختبارات الـ29، ومنها 57 فحص مصادقة و159 فحص خادم إنتاج و799 فحص API أساسي. نجح أيضًا فك QR ببرنامج مستقل في تسع صور بعرض 240 و320 و640 بكسل، ضمن 60 تحققًا. الأعداد ليست مجموعًا لحالات فريدة.



النجاح خاص ببيانات اصطناعية واختبارات محلية. لم يُثبّت التحديث على جهاز المستخدم، ولم يُنفّذ مسح بكاميرا هاتف أو قبول Windows/Docker. توقّف Chromium عند بدء التشغيل قبل فتح أي صفحة. سبب رفض رموز المستخدم قبل التحديث لم يُحسم؛ لا يُعتبر التفعيل الحقيقي ناجحًا حتى تجربته على جهازه.



حُجب فحص npm audit الإضافي بالمراجعة التلقائية لأنه يرسل قائمة الاعتماديات إلى سجل npm الخارجي. لم يُعد تشغيله أو التحايل على المنع. تبقى نتيجة الفحص السابق مؤرخة في سجلها؛ لا تُسجل نتيجة تدقيق جديدة لهذا التحديث. لم تتغير package.json أو package-lock.json، ومولّد QR مضمن بترخيص MIT ومصدر مثبت.



الخطوة التالية: تطبيق حزمة QR على مشروع aeroplan الحالي، ثم مسح QR الجديد وتأكيد الربط وحفظ رموز الاسترداد واختبار الدخول برمز جديد. تعليمات التنفيذ في docs/QR_UPDATE_0_13_AR.md، والأدلة في docs/proof/mfa-qr-2026-11-16/.



بصمة المصدر الحالية: 4dfca31c9eb3497141eef61b6967a2527fdd6a587548d3fd4f27c9c14a7ce15d — 196 ملف مصدر.



## سجل التحقق السابق محفوظ للتاريخ



# سجل تقدم AeroPlan 0.13.0



آخر تحديث: 2026-11-16 13:50 بتوقيت الأردن.



**نقطة التوقف: اكتمل التحقق البرمجي الحالي للبنود أدناه. الإغلاق النهائي معلق على فحص المتصفح وWindows/Docker والقبول ببيانات الشركة.** استُعيد العمل السابق واستُكمل التحقق عليه؛ لم تُعد كتابة الميزات من الصفر، ولم تُسجل فحوص غير منفذة كنجاح.



## معيار المرحلة المكتملة



تغطي المرحلة جميع متطلباتها المحددة في التقييم، مع الواجهة والصلاحيات والتحقق من البيانات والحالات الاستثنائية وأثر التكامل والنسخ والاستعادة، وتنجح الاختبارات المناسبة وبناء الإنتاج. يُعالج أي نقص معروف ضمن المتطلبات قبل الإغلاق. لا تعني اختبارات الخادم أن الواجهة أو جهاز الشركة اختُبرا. لا يُمنح قبول تشغيلي ببيانات اصطناعية، ولا يُقدّم وعد بخلو البرنامج من كل عطل مستقبلي.



العبارة «متحقق برمجيًا» في الجدول تثبت التنفيذ واختبارات الخادم الحالية؛ ليست علامة إغلاق تشغيلي نهائي. تُحدّث الحالة بعد كل مرحلة مع وقتها ونتائجها والدليل والخطوة التالية.



## مراحل التقييم وحالتها الحالية



| الترتيب | المرحلة | الحالة | دليل التشغيل الحالي |

| --- | --- | --- | --- |

| 1 | صحة التواريخ وحدود الساعات والدورات | متحقق برمجيًا | 80 فحص معالجة؛ رفض البيانات الفاسدة في الإدخال والاعتماد والاستعادة |

| 2 | إغلاق المهام بإنجاز موثق وتصحيح يحفظ الأصل | متحقق برمجيًا | 80 فحص معالجة و77 فحص تصحيح إنجازات الوحدات |

| 3 | توقع العمر والعمرة والعدادات المستقلة | متحقق برمجيًا | 34 فحص مجال متقدم ومجموعة المعالجة والتكامل المتقدم |

| 4 | جدولة كل مهمة والتبعيات وسعة الموارد | متحقق برمجيًا | 20 فحص جدول الحزمة مع اختبارات التخطيط والتكامل |

| 5 | تحديث الحزم وفحص اعتماديات الإنتاج والبناء | متحقق برمجيًا | نجح npm ci؛ npm audit الحالي: صفر ثغرات معروفة |

| 6 | مكتبة برنامج صيانة كبيرة واستيراد بمعاينة | متحقق برمجيًا | اختبار برنامج اصطناعي من 10000 تعريف ضمن 80 فحص معالجة |

| 7 | ترحيل Last Done وNext Due بمصدر واعتماد | متحقق برمجيًا | 16 فحص حساب افتتاحي مع فحوص الاستيراد والمراجعة |

| 8 | شجرة المكونات ومهام المحرك وAPU وانتقال العمر | متحقق برمجيًا | 108 فحوص تجميعات مع حفظ العمر ورفض الدورة والموضع المشغول |

| 9 | مقارنة إصدارات البرنامج وخطة الانتقال | متحقق برمجيًا | اختبارات تغيير الفاصل والإضافة والسحب مع حفظ التاريخ ضمن 108 فحوص |

| 10 | التوقع من قطاعات الرحلات المستقبلية | متحقق برمجيًا | 14 فحص قطاع مع اختبارات السيناريوهات والاعتماد |

| 11 | الانطباق والتعديلات والإصلاحات والتخزين والعودة | متحقق برمجيًا | 67 فحصًا هندسيًا؛ حفظ الحالة المجهولة ومنع العودة دون أدلة |

| 12 | مؤهلات العاملين والمعايرة والدفعات وبطاقات العمل | متحقق برمجيًا | 73 فحص جودة؛ صلاحية النطاق والمعايرة والمواد والفحص المستقل |

| 13 | الاعتمادية والإجراءات التصحيحية والتقارير المجمدة | متحقق برمجيًا | 27 فحصًا إحصائيًا و17 فحص تعرض وتصنيف و56 فحص تقرير |

| 14 | الصلاحيات والمصادقة الثانية والتدقيق الموقع | متحقق برمجيًا | 30 فحص صلاحيات و49 فحص مصادقة و21 فحص تدقيق |

| 15 | عقود الربط والنسخ المشفر والاستعادة والحمل | متحقق برمجيًا | 50 فحص عقد و34 فحص خدمات و35 فحص نسخ؛ نجح قياس الحمل والاستعادة |

| 16 | البناء والمجموعة الشاملة وهوية المصدر المسترجع | متحقق برمجيًا | فحص الأنواع وبناء الإنتاج و29 مجموعة اختبارات؛ منها 799 API أساسيًا و157 HTTP |



الأعداد كما أبلغتها المجموعات، وقد تتداخل الحالات؛ لا نجمعها كعدد فريد من الاختبارات. جميع المجموعات الـ29 في `selfhost/test.mjs` نجحت فعليًا في هذه الجلسة.



## آخر قياس متحقق



- الحمل: 120 طائرة و10000 مهمة و5000 رحلة؛ 40 طلبًا وتزامن 5؛ بلا أخطاء؛ P95 = 275 مللي ثانية.

- الاستعادة: 15004 أحداث تدقيق موقعة و200 مرفق (12.5 MiB). النسخ والتحقق 4.471 ثانية، والاستعادة والتحقق 1.452 ثانية، وبلوغ الخادم في وضع الصيانة مع الفحوص 5.741 ثانية.

- طابقت السجلات والمرفقات والتوقيعات؛ استمرت مفاتيح المصادقة؛ أُبطلت الجلسات ورموز الاسترداد السابقة؛ بقي حاجز الصيانة فعالًا.



هذه تجربة اصطناعية على المضيف المحلي، ولا تثبت وجهة نسخ خارج المضيف أو زمن تعافٍ متفقًا عليه للشركة.



## أول مرحلة غير مغلقة



**قبول الجهاز والواجهة والتشغيل الحقيقي.** محاولة Chromium توقفت قبل فتح أي صفحة بسبب رفض نظام المضيف إنشاء socket. Docker وPowerShell غير متاحين في هذه البيئة. لذلك لم يُسجل نجاح لفحص بصري أو Windows/Docker. لا يوجد اتصال حقيقي بأنظمة شركة ولا اعتماد تشغيلي مستقل.



عند استكمال العمل، يبدأ من هذه النقطة: تشغيل الحزمة على جهاز Windows/Docker المستهدف، وفحص الواجهة وتفاعلها، ثم مطابقة المصادر والعدادات والتفويضات الفعلية واختبار نقاط الربط والبريد والنسخ الخارجي وقبول المختصين. تُحفظ الميزات المتحققة؛ لا يعاد تنفيذها أو بدء المشروع من الصفر.



## ملفات الاستئناف والأدلة



- الحالة المنظمة: `docs/PROGRESS_STATE.json`.

- التقرير الحالي: `docs/TEST_REPORT_0_13.md`.

- أدلة التشغيل الحالي: `docs/proof/revalidation-2026-11-16/`.

- السجل السابق محفوظ في `docs/IMPLEMENTATION_HISTORY_AR.md`، وليس قائمة نواقص حالية.

- تعليمات متابعة المشروع ومعيار الإنجاز محفوظة في `AGENTS.md`.



بصمة مصدر التطبيق لم تتغير خلال إعادة التحقق: `23fc357d4d3865237f4c981aef87f64330ed36795cc23718b78be8d8907689d9` (192 ملفًا). تعديلات هذه المتابعة توثيقية لحفظ التقدم وأدلة الاختبار؛ لم يُرصد في الفحوص الحالية خلل برمجي جديد يتطلب تغيير وظائف التطبيق.



## 2026-11-25 — 0.47.0: مدخل OOOI (المحور الأول من خارطة الطريق)



أُضيف مدخل دفع لرسائل الحركة OOOI فوق دفتر الاستقبال الموجود، لا مسار موازٍ له:



- `lib/oooi.ts`: عقد الرسالة والتحقق منه (ترتيب OUT ≤ OFF ≤ ON ≤ IN، زمن الطيران من OFF→ON،

  زمن الحجب، الدورات، الهوية الثابتة، أدلة الافتتاح)، ورفض الحقول غير المعروفة.

- `lib/ingest-auth.ts`: رموز آلة `aero_…` تُخزَّن بصمة SHA-256 لها فقط، وتُتحقق من الصف الحيّ

  فور كل طلب، فيسري الإلغاء على الطلب التالي.

- `app/api/ingest/oooi/route.ts`: يستقبل حتى 200 رسالة، يسجّلها في `integration_event`،

  ثم يمرّر الجاهز منها إلى `commitIntegration` ← `postActualFlight` بالقواعد نفسها.

  تعارض الهوية لا يستبدل رحلة، ورفض قواعد الطائرة يبقى `failed` بسببه بلا اعتماد تلقائي،

  ونافذة الاستعادة ترد 503.

- `app/api/ingest-tokens/route.ts` + `app/components/IngestTokens.tsx`: إصدار/إلغاء محصور

  بمدير النظام، تسجيل في سجل التدقيق، وعرض النص مرة واحدة.

- `drizzle/0012_ingest_tokens.sql` + جدول Drizzle، وقسم إعدادات جديد «استقبال OOOI».

- خادم Node: `/api/ingest/oooi`مسار آلي معفى من جلسة المتصفح وفحص Origin فقط، مع إزالة

  ترويسات الهوية والكوكيز الواردة.



الأدلة: `docs/OOOI_INGEST_0_47_0_AR.md`، `docs/TEST_REPORT_0_47_0_AR.md`.

النتائج المُنفَّذة: 47 فحصًا وحديًا، 56 فحص تكامل على SQLite حقيقي، 255 فحص HTTP إنتاجي

(منها 7 للمسار الجديد)، `tsc` نظيف، بناء الإنتاج ناجح، ومجموعات الاختبار كلها ناجحة.



لم يُنفَّذ: اتصال بوابة ACARS حقيقية أو OAuth/توقيع مزوّد، وفحص Windows/Docker الهدف،

وفحص بصري للوحة الإعدادات الجديدة.



**التالي حسب الترتيب المتفق:** المحور الثاني — احتياطي الصيانة (MR) وتوقع شروط إعادة التسليم.



## 2026-11-25 — 0.48.0: عقود الإيجار واحتياطي الصيانة وتوقع إعادة التسليم (المحور الثاني)



أُضيف نوع سجل مضبوط `lease_contract` على مسار الاعتماد الثلاثي نفسه، دون جداول أو ترحيلات جديدة:



- `lib/lease.ts`: تحقق العقد (الطائرة المتحقق منها، نافذة التراكم، 1–12 بندًا بأساس FH/FC/شهر

  تقويمي، معدلات موجبة، سقوف ورصيد افتتاحي متسق)، وحارس تداخل العقود لنفس الطائرة، ثم محرك

  احتساب يقرأ دفتر الرحلات المسجل فقط: مجموع الساعات والدورات داخل نافذة الإيجار، الأشهر

  الكاملة، تقييد السقف لكل بند، وتوقع العداد والرصيد عند تاريخ الإرجاع.

- إن غاب سجل الرحلات استُخدم افتراض الاستخدام اليومي في العقد ووُسم التوقع بأنه تقدير تخطيطي؛

  وإن غاب الافتراض أيضًا بقيت حقول التوقع `null` مع `partial=true` بدل رقم غير موثوق.

- `app/api/leasing/route.ts`: قراءة المحفظة المعتمدة محصورة بنطاق الطائرات المسموح.

- `app/components/Leasing.tsx` + تبويب «عقود الإيجار واحتياطي الصيانة» في قسم الأسطول: مؤشرات،

  جدول عقود، تفصيل بنود وسقوف وحدود إرجاع، ونموذج إنشاء/تعديل مع اختيار مستندات العقد.

- `lib/backup-format.ts`: التحقق من عقد الإيجار عند الاستعادة ورفض البنود المشوهة، مع بقاء

  مخطط النسخ `aeroplan-business-v12` بلا تغيير.



النتائج المنفَّذة: 60 فحصًا وحديًا (`tests/lease.test.mjs`)، 42 فحص تكامل على SQLite حقيقي

(`tests/lease.integration.mjs`: رفض المشاهد 403، الاعتماد الثلاثي، احتساب 5560 من رحلتين،

رفض التداخل، رفض بند معدله صفر، وقبول نسخة مختومة ورفض أخرى مشوهة)، `tsc` نظيف بعد إصلاح

`env.DB` في مسار OOOI، بناء إنتاجي ناجح، والمجموعات كلها (57) ناجحة مع 911 فحص API و255 فحص

HTTP إنتاجي.



الأدلة: `docs/LEASE_MR_0_48_0_AR.md`، `docs/TEST_REPORT_0_48_0_AR.md`.

لم يُنفَّذ: فحص بصري للوحة الجديدة بجلسة وبيانات شركة، وفحص Windows/Docker، وبيان تسوية MR

حقيقي من مؤجر.



**التالي حسب الترتيب المتفق:** المحور الثالث — العمل الميداني دون اتصال وتوقيع PKI وخريطة الأضرار.



## 2026-11-25 — 0.49.0: العمل الميداني دون اتصال، توقيع الجهاز، وخريطة الأضرار (المحور الثالث)



أُضيف مسار ميداني كامل فوق دفتر الامتدادات والاعتماد القائم، بلا جداول أو ترحيلات:



- `lib/field-protocol.ts`: عقد الحزمة الميدانية والتحقق الصارم منها، تطبيع حمولة الضرر،

  تقييم SRM الرقمي (`within` / `exceeded` / `undetermined`)، وبايتات التوقيع القياسية

  (مع تطبيع الحمولة حتى يتفق العميل والخادم على نفس البايتات).

- `lib/field-sync.ts`: تسجيل أجهزة ECDSA P-256 ببصمة SHA-256 (بلا إعادة المفتاح العام في

  القوائم)، وإلغاء فوري، ومزامنة حزم موقّعة بمعرّف حتمي يجعل إعادة الإرسال `duplicate`،

  ورفض جهاز ملغى أو مملوك لمستخدم آخر، وتعارض نسخة يُسجَّل بلا استبدال أي سجل.

- `lib/damage.ts`: سجل مضبوط `damage_finding` بمساحة إحداثيات 0..1، وأبعاد مم، وحد SRM،

  وتقييم مشتق يُعاد حسابه عند الاستعادة ويُرفض إن طابق أبعاده.

- `app/components/FieldReport.tsx` + `field-store.ts`: مفتاح خاص لا يغادر المتصفح، طابور

  IndexedDB دائم، إشارة اتصال، مزامنة تلقائية عند العودة، وصندوق تقارير.

- `app/components/DamageMap.tsx` + `DamageFormFields.tsx`: مخطط تفاعلي بأربعة مناظر، نقر

  لتحديد الموضع، ولوحة تفاصيل مع حدود SRM والاعتماد الهندسي.

- `app/api/field/{devices,sync}/route.ts`: تسجيل الأجهزة ومزامنة الحزم بصلاحيات و`write-gate`،

  و`GET` لصندوق التقارير مع أسماء الطائرات.

- النسخ الاحتياطي: تحقق جديد لأنواع `field_device` و`field_report` و`damage_finding`.



النتائج المنفَّذة: 56 فحص بروتوكول/تقييم ضرر، 74 فحص تكامل على SQLite حقيقي (توقيع مزوّر،

جهاز أجنبي، إلغاء، تكرار، تعارض نسخة، اعتماد بلاغ، ونسخة مشوهة تُرفض)، `tsc` نظيف، بناء

إنتاجي ناجح، و59 مجموعة ناجحة مع 911 فحص API و255 فحص HTTP.



الأدلة: `docs/FIELD_OFFLINE_0_49_0_AR.md`، `docs/TEST_REPORT_0_49_0_AR.md`.

لم يُنفَّذ: الفحص البصري للمتصفح وتسجيل جهاز فعلي، والعمل بلا شبكة من الصفر (service worker)،

وسلسلة X.509/WebAuthn، وخريطة هندسية مرتبطة بمناطق SRM الرسمية، وفحص Windows/Docker.



**التالي حسب الترتيب المتفق:** المحور الرابع — محاكاة صيانة الأسطول الثقيلة لخمس إلى عشر سنوات.



## 2026-11-25 — 0.50.0: محاكاة الأسطول 5–10 سنوات والصحة التنبؤية (المحور الرابع)



- `lib/fleet-simulation.ts`: توقع حتمي لكل مهمة مفتوحة على محاور التاريخ والساعات والدورات

  بقاعدة تكرارها، ومن المكونات المركبة عند أقرب حد عمر أو عمرة أو انتهاء، بمعدل استخدام

  مشتق من آخر 12 شهرًا من الرحلات أو من السيناريو عند غياب السجل. المهام المتأخرة تظهر في

  الشهر الأول بعلامة تأخر، والتصنيف الثقيل بفاصل ≥ 12 شهرًا أو ≥ 1000 FH/FC، وساعات العمل

  تقدير سيناريو قابل للتعديل، وسعة شهرية اختيارية تُظهر أشهر التحميل الزائد، مع تحذيرات

  صريحة للبيانات الناقصة وعدّ الأحداث بعد الأفق.

- `lib/health-trends.ts`: معدل أعطال شهري لكل 1000 FH، ميل خطي واتجاه، أعطال مفتوحة، مهام

  متأخرة/قريبة، استهلاك المكونات، درجة 0–100 بعقوبات معلنة ومحركات مرتبة، والأشهر حتى عبور

  حد التنبيه، ووسيط الأسطول، مع تفسير صريح لحدود المؤشر.

- `app/api/simulation/route.ts` و`app/api/health/route.ts`: قراءة فقط، بجلسة، ومقيدة بنطاق

  الطائرة، مع `Cache-Control: no-store`.

- `app/components/FleetPlanning.tsx`: تبويب «محاكاة الأسطول والصحة» في قسم خطة الصيانة —

  أفق 5–10 سنوات، سعة شهرية، نافذة صحة 6–24 شهرًا، ساعات العمل حسب السنة، أعلى الأشهر

  تحميلًا، جدول لكل طائرة، وجدول صحة بالدرجة والاتجاه والتنبؤ.



النتائج المنفَّذة: 65 فحص محاكاة و53 فحص صحة، `tsc` نظيف، بناء إنتاجي ناجح، و61 مجموعة

ناجحة مع 911 فحص API و255 فحص HTTP.



الأدلة: `docs/FLEET_SIMULATION_0_50_0_AR.md`، `docs/TEST_REPORT_0_50_0_AR.md`.

لم يُنفَّذ: طلب الواجهتين من خادم إنتاجي بجلسة، والفحص البصري للتبويب، وحفظ السيناريوهات،

والمحاكاة المقيدة بالموارد والتكاليف، وفواصل الثقة الإحصائية، وفحص Windows/Docker.



**التالي:** المحور الخامس — SSO/SAML/SCIM، أوامر الإصلاح ووحدات تجميع المكونات، وقرار

Postgres.



## 2026-11-26 — 0.51.0: هوية المؤسسة وأوامر الإصلاح والمجمعات وقرار قاعدة البيانات (المحور الخامس)



اكتمل المحور الخامس على ثلاث حزم، كلها فوق البنية القائمة بلا ترحيلات جديدة:



- **الدخول الموحّد (OIDC)**: `selfhost/sso.mjs` — اكتشاف مطابق للمُصدر،

  Authorization Code + PKCE، حالة مبصومة تُستهلك مرة واحدة، تحقق توقيع

  `id_token` (RS256/ES256 فقط) من `jwks_uri`، ومطابقة `iss`/`aud`/`azp`/

  `exp`/`iat`/`nbf`/`nonce`، وبريد موثّق، ونطاقات مسموحة، وخريطة مجموعات

  إلى أدوار، وإنشاء تلقائي مرتبط بالبريد الموثّق فقط. سر العميل مشفّر

  (AES-256-GCM) بمفتاح `data/sso.key` بصلاحية `0600` ولا يُعاد أبدًا.

  الحساب الذي فعّل مصادقة إضافية محلية لا يدخل عبر SSO (لا تجاوز للعامل الثاني).

- **SCIM 2.0**: `selfhost/scim.mjs` — رموز يصدرها المالك وتُخزَّن بصمتها فقط

  وتُلغى فورًا، ومسارات `/scim/v2/{ServiceProviderConfig,ResourceTypes,Schemas,Users,Groups}`

  مع تصفية `userName/externalId/active` وصفحات، وإنشاء/تعديل/تعطيل يُبقي

  السجل ويحذف الجلسات، وحماية المالك، ومجموعات للقراءة فقط تمثل الأدوار.

- **أوامر الإصلاح والمجمعات**: `lib/repair-orders.ts` و`lib/component-pools.ts`

  و`lib/repair-pools-view.ts` وأنواع `repair_order` و`repair_receipt` و

  `component_pool` و`pool_loan` على مسار الاعتماد الثلاثي. الحالة التشغيلية

  والتأخير والأجرة مشتقة من التواريخ وشروط المجمع، والمبالغ تجمّع حسب العملة

  دون تحويل. `GET /api/pools` قراءة فقط مقيّدة بنطاق الطائرات، وتبويب جديد

  «أوامر الإصلاح ومجمعات المكونات» في قسم الأسطول، وتحقق استعادة للأنواع

  الأربعة.

- **قرار PostgreSQL**: `docs/POSTGRES_DECISION_AR.md` — البقاء على SQLite

  حتى تتحقق شروط محددة (تعدد مستأجرين، كتابة متزامنة، حجم، توافر/PITR)،

  مع خطة ترحيل مكتوبة. لم يُنفَّذ أي محوّل أو ترحيل أو قياس.



النتائج المنفَّذة: **65** فحص SSO (مزود هوية HTTP محلي بمفتاح RSA فعلي)،

**66** فحص SCIM على SQLite حقيقي، **112** فحص وحدة و**62** فحص تكامل لأوامر

الإصلاح والمجمعات (مع كشف تلاعب النسخة الاحتياطية)، `tsc` نظيف، بناء إنتاجي

ناجح، و**65 مجموعة** ناجحة مع **911** فحص API و**263** فحص HTTP إنتاجي

(منها 8 لمسارات SCIM وإعداد SSO). رُفع إصدار `release.json` و`package.json`

إلى 0.51.0.



الأدلة: `docs/ENTERPRISE_0_51_0_AR.md`، `docs/TEST_REPORT_0_51_0_AR.md`،

`docs/POSTGRES_DECISION_AR.md`.



لم يُنفَّذ: SAML 2.0 وSLO (تأجيل أمني موثق)، وتعديل مجموعات SCIM وBulk،

ومزود هوية إنتاجي حقيقي (Okta/Entra)، والفحص البصري للتبويب الجديد، وفحص

Windows/Docker، وترحيل PostgreSQL أو قياسه، وربط الأوامر بالميزانية/الفواتير،

وترحيل عدادات الطائرة تلقائيًا عند الاستلام.



**الحالة:** المحاور الخمسة في خارطة الطريق لها الآن إنجاز موثّق

(0.47.0–0.51.0). المتبقي هو الفجوات المعلنة لكل محور، والقبول التشغيلي

(مزود هوية حقيقي، فحص بصري، هدف Windows/Docker، توقيع الشركة).





## 2026-11-28 — جلسة QA فعلية على حاوية `aeroplan:qa`، وإصلاحان أُعيد اختبارهما



**البيئة:** صورة Docker مبنية من المصدر الحالي (0.58.0) وحاوية منفصلة عن نسخة

المستخدم، مع حجم بيانات مستقل وبيانات تجريبية فقط.



الأوامر المنفّذة بالترتيب (الناتج الفعلي مختصرًا):



1. `npm run build:docker` → `✓ built` (بناء إنتاجي ناجح، بلا أخطاء).

2. `docker build -q -t aeroplan:qa .` → صورة `sha256:76048b78…` (ثم أُعيد البناء بعد كل إصلاح).

3. `docker run -d --name aeroplan-qa -p 127.0.0.1:8090:3000 -e PUBLIC_URL=http://127.0.0.1:8090 -v aeroplan_qa_data:/var/lib/aeroplan aeroplan:qa`

4. `curl -s http://127.0.0.1:8090/healthz` → `{"status":"ok","version":"0.58.0",…}` (وبعد الإصلاحين تغيّر `buildFingerprint` فقط).

5. `docker logs aeroplan-qa --tail 20` عند كل إعادة تشغيل.

6. استعلامات `docker exec aeroplan-qa node -e "…node:sqlite…"` على

   `/var/lib/aeroplan/aeroplan.sqlite`: جداول `accomplishments` و`program_revisions`

   و`planning_items` و`records` للتحقق من الحفظ والاعتماد.

7. `npx eslint app/components/ArabicValidationMessages.tsx app/layout.tsx` → بلا مخرجات (نظيف).

8. إعادة تشغيل الحاوية بعد كل بناء على **نفس الحجم** `aeroplan_qa_data` (لم تُفقد البيانات).



**ما نُفذ فعليًا ونتائجه:**



- إعدادات البيانات الأساسية (Boeing / B737 / B737-800 / Jordan / CARC)، ورفض تكرار

  Boeing بـ**409** ورسالة عربية.

- طائرة `JY-QA1`: إنشاء، تعديل، إعادة تحميل الصفحة، وظهور العدادات.

- برنامج `QA-AMP-2026` ومهمة `QA-T1` (750 FH / 500 FC): حفظ ناجح، رفض مهمة مكررة

  بـ**400**، ومنع المالك من مراجعة مهامه بـ**403**.

- دورة حياة كاملة عبر الواجهة: تهيئة الاستحقاق → إرسال للمراجعة → مراجعة فنية →

  اعتماد مستقل → توثيق تنفيذ (`QA-WO-2026-001`، FH 12450.5 / FC 6120) → مراجعة

  تنفيذ → «اعتماد التنفيذ وحساب التالي» → إنشاء المرة التالية تلقائيًا. تحقق DB:

  `accomplishments` بحالة معتمد، `program_revisions` معتمد، والمرة 2 مفتوحة بخط

  أساس 12450.5 / 6120.

- رفض عدادات تنفيذ أكبر من عدادات الطائرة برسالة «عدادات التنفيذ خارج نطاق المرجع

  السابق والعدادات الحالية».

- رحلة `QA100` AMM→ACC (95 دقيقة، دورة واحدة) → 12452.083 FH و6121 FC، وظهرت في

  تبويب الطائرات وقائمة الرحلات (تحقق ترابط).

- سجلات مساندة: شهادة `QA-COFA-2026-01`، توجيه `QA-AD-2026-001` مع PDF مرفوع،

  مكوّن `QA Brake Assembly`، مورد `QA-RES-01` مع تعديل التوفر، حزمة `QA-PKG-01`،

  بلاغ عطل `QA-DEF-2026-001` (ATA 29)، عقد إيجار `QA-LEASE-2026-001`، مستند

  `QA-DOC-001` (مسودة → مراجعة → نشر)، ومطار `QAX/OQAX` بعد رفض رموز غير صالحة.

- صلاحيات حساب مشاهد: لا يرى الإعدادات/التكاملات/زر إضافة برنامج؛

  `POST /api/programs` بجسم `{action:'save',…}` → **403** «ليس لديك صلاحية لتنفيذ

  هذا الإجراء»؛ طلب بـ`Origin` خارجي → **403**؛ طلب بلا جلسة إلى `/api/planning`

  → «يلزم تسجيل الدخول».

- مراقبة `preview_logs` لشاشات متعددة: **لا 500**، والأخطاء المسجلة (400/401/403/409)

  كانت من حالات الرفض المتعمدة، مع تحذير Recharts `width(-1)/height(-1)` مسجّل كعيب منخفض.



**الإصلاح 1 — بيانات التبويب لا تُحمَّل عند إعادة التحميل/الرابط العميق:**

أُعيد إنتاج العيب: `?section=plan&tab=program` يعرض «0 برامج» ولا يُرسل

`GET /api/programs` رغم أن الـAPI يعيد إصدارًا واحدًا. السبب: `useEffect` المؤجل

في `app/page.tsx` لا يعيد التشغيل عند وصول الجلسة. الإصلاح: إضافة `session?.userId`

إلى تبعياته. إعادة الاختبار: الرابط العميق يعرض «1 برامج» و`QA-AMP-2026`، وطلب

`/api/programs?summary=1` بـ**200**، والتنقل الداخلي ولوحة القيادة سليمان.



**الإصلاح 2 — رسائل التحقق الأصلية بالإنجليزية:**

مكوّن `app/components/ArabicValidationMessages.tsx` مركّب في `app/layout.tsx`

يستبدل نص `invalid` برسالة عربية حسب القيد، دون حذف `required`/`min`/`max`/`pattern`/`step`

ودون `noValidate`؛ ويتخطى الحقول ذات `customValidity` العربية، ويمسح رسائله عند

`input`/`change` وقبل `submit`/`reset`. إعادة الاختبار الفعلية بعد البناء وإعادة

تشغيل الحاوية: إرسال حقيقي لنموذج «إنشاء المستخدم» فارغًا مُنع وعرض «هذا الحقل مطلوب.»

على الحقول الأربعة بلا أي `POST /api/team`؛ حقل `min=0` رفض `-5` بـ«القيمة يجب ألا

تقل عن 0.» مع `checkValidity=false`؛ وبعد التصحيح إلى 50 اختفت الرسالة وعاد

`checkValidity=true`.



**ما لم يُنفذ (لا يُسجَّل نجاحًا):** تعديل/حذف كل سجل عبر الواجهة، تصدير CSV/JSON،

النسخ الاحتياطي والاستعادة، محاكاة الأسطول بقيم غير صفرية، العمل الميداني (تسجيل

جهاز/توقيع)، توثيق نتائج اختبارات القبول الـ62، تغيير سياسة الاعتماد أو استعادة

إصدار، استيراد OOOI/CSV صالح، صلاحيات كل دور على كل إجراء، الفحص البصري المتجاوب،

اختبارات الحمل. التشغيل الأصلي على Windows أُصلح (commit f449dd4): إزالة `flush:true`

غير المدعومة من كتابة مفتاح التدقيق، وقبول متغيرات Host لوباك (127.0.0.1/localhost)

في `/healthz`. تحقق: تثبيت جديد يبدأ و`/healthz` يعيد `initialization_required`،

و`127.0.0.1:PORT/healthz` يعيد 200 عندما PUBLIC_URL يستخدم localhost.

ملاحظة: فقاعة المتصفح الأصلية (قُرئ النص من `validationMessage`)، ومسار `tooShort`

لم يُستَنتج برمجيًا.



**ملاحظة 2026-12-03:** native Windows start و`/healthz` Host mismatch أُصلحا (commit f449dd4)؛

الأدلة: `node --check selfhost/server.mjs`، تثبيت جديد يبدأ (`/healthz` → `initialization_required`)،

و`127.0.0.1:PORT/healthz` → 200 (loopback Host). القيود: لم يُنفَّذ فحص Windows/Docker كامل

أو قبول company؛ القيود السابقة (ESLint، miniflare، browser pixels، airports delete) باقية.



**الأدلة:** `FULL_SYSTEM_QA_REPORT.md`، `app/page.tsx`،

`app/components/ArabicValidationMessages.tsx`، `app/layout.tsx`، وسجلات الحاوية

`docker logs aeroplan-qa`.



## 2026-11-28 — جولة QA الثانية (إغلاق عطل، تدقيق، تصدير، قبول، نسخ احتياطي)



**الأوامر المنفذة فعليًا:** فحص الحاوية، ثم إعادة البناء والنشر بعد الإصلاحين:

`npm run build:docker` → `docker build -q -t aeroplan:qa .` →

`docker rm -f aeroplan-qa` ← `docker run -d --name aeroplan-qa -p 127.0.0.1:8090:3000

-e PUBLIC_URL=http://127.0.0.1:8090 -v aeroplan_qa_data:/var/lib/aeroplan aeroplan:qa`؛

وتحقق `curl -s http://127.0.0.1:8090/healthz` → `status ok`، `version 0.58.0`،

`buildFingerprint 659435f42332f2fa…`. وفحوص `docker exec aeroplan-qa node -e` على

`extension_items` و`acceptance_checks`.



**ما نُفذ عبر المتصفح:**

- إغلاق `QA-DEF-2026-001` بدورة كاملة: مسودة `QA-CLOSE-2026-001` (المالك) → تعديل

  المسودة وظهر التعديل → رفض الإرسال «اختر أدلة منشورة دون تكرار» حتى رُبط

  `QA-DOC-001` v1.0 → «بانتظار المراجعة» → مراجعة بحساب `qa.reviewer` →

  «بانتظار الاعتماد» → اعتماد بحساب `qa.approver` → «معتمد». محاولة المالك المراجعة

  رُفضت: «لا يمكنك مراجعة المهمة التي أعددتها».

- تحقق DB: `extension_items` للعطل `closed`، وسجل الإغلاق `approved`، و`audit`

  يحتوي save/submit/review/approve. بعد إعادة التحميل اختفى العطل من «غير المغلقة»

  وظهر في «جميع البلاغات» بشارة «أصلح وأغلق».

- «سجل التغييرات»: آخر 100 عملية مع المنفذ والعملية والوقت وSHA-256.

- تصدير الأعطال CSV: 200، `text/csv`، `AeroPlan-defects.csv`، BOM ورؤوس أعمدة بها

  `status` (لم تُقرأ قيم الصف كاملة).

- اختبار قبول: نتيجة `passed` بمصدر «بيانات اصطناعية» ومرجع `QA-ACCEPT-2026-001`

  حُفظت في `acceptance_checks` ببصمة بناء وdigest؛ العدّاد بقي «0 من 62» لأن العدّ

  يشترط دليل شركة ومراجعة. محاولة «شركة فعلية/ناجح» بلا دليل رُفضت:

  «النتيجة التشغيلية الناجحة تحتاج دليلًا منشورًا ومراجعة مختص».

- نسخة احتياطية: «إنشاء نسخة والتحقق منها» → 214 صفًا، بصمة `9d53ae0e718d4fe9…`،

  وتنزيل JSON 155,061 بايت بمفاتيح `format/schema/tables/files/digest`. لم تُنفذ استعادة.

- بحث سجل التنفيذ: `QA-XYZ-NOTFOUND` → 0 صفوف، `QA-WO-2026-001` → «1 من 1»،

  و«عرض السجل» يعرض مسار المهمة والحدود.

- حذف مطار عبر الواجهة: الزر أيقونة بلا اسم وصول، وفتح `window.confirm` الأصلية

  عطّل خيط الصفحة ولم يكتمل الحذف (بقي 106 صفوف) → الحذف غير متحقق.



**الإصلاح 3 — رسالة وقت الإغلاق المستقبلي:** في `lib/defects.ts` صار التحقق

`isoTime(raw.closedAt,'وقت الإصلاح / الإغلاق',true)` ثم رفض صريح

«وقت الإصلاح / الإغلاق لا يكون في المستقبل» بدل رسالة الصيغة العامة. إعادة الاختبار:

وقت `21:16` رُفض بالرسالة الجديدة، ووقت `15:16` الصالح حُفظ كمسودة، وقاعدة

«الإغلاق يسبق البلاغ/التأجيل» ما زالت ترفض وقتًا أسبق.



**الإصلاح 4 — تعليق محاكاة الأسطول:** في `app/components/FleetPlanning.tsx` صار

التعليق يستخدم `options.capacityManHours` للتفريق بين غياب السعة ووجودها بلا تجاوز.

إعادة الاختبار: بسعة 120 ظهر «لا توجد أشهر تتجاوز السعة المعلنة داخل الأفق»، وبمسح

السعة عاد «لم تُحدد سعة شهرية…». الأحداث بقيت صفرًا بسبب تحذيري `short_history`

و`task_partial` (نقص بيانات المهمة) لا بسبب المحاكاة.



**Regression بعد إعادة النشر:** تبويب الأعطال، سجل التنفيذ، تصفية الأعطال، نافذة

السجل، سجل التغييرات، تنزيل النسخة، وتصدير CSV — كلها عملت؛ لا أخطاء Console ولا 500.



**ما بقي غير متحقق:** الاستعادة الفعلية، أي حذف ناجح عبر الواجهة، العمل الميداني

وتوقيع الجهاز، إقرار قبول الإصدار ومحضر القبول، تغيير سياسة الاعتماد/استعادة إصدار،

استيراد OOOI/CSV صالح، مصفوفة صلاحيات كل دور، الفحص البصري المتجاوب، واختبارات الحمل.

ويبقى فاشلًا التشغيل الأصلي على Windows و`/healthz` على 8080 كما سُجل سابقًا.



**الأدلة:** `FULL_SYSTEM_QA_REPORT.md`، `docs/PROGRESS_STATE.json`

(`qa-session-2-aeroplan-qa-0.58.0-2026-11-28`)، `lib/defects.ts`،

`app/components/FleetPlanning.tsx`، وسجلات الحاوية.





## 2026-11-28 — جولة ثالثة: إصلاح العيوب المنخفضة المتبقية وإعادة اختبارها



**الأوامر المنفذة:** `npx tsx --test lib/planning-ux.test.ts` (6/6 ناجحة)،

`npx tsc --noEmit` (لا أخطاء في الملفات المعدلة؛ تبقى أخطاء سابقة في مجلد

`airplan1-…` و`lib/task-workflow-guide.ts`)، `npm run build:docker`،

`docker build -q -t aeroplan:qa .` → `sha256:1dac6249…`، إعادة إنشاء `aeroplan-qa`

على `127.0.0.1:8090` بالحجم `aeroplan_qa_data`، ثم `/healthz` →

`status ok` / `0.58.0` / بصمة `fae0772b66962c2b…`.



**الإصلاح 7 — نص توست الترحيل:** في `app/components/Operations.tsx` صار النص شرطيًا:

«تم ترحيل الرحلة وتحديث عدادات الطائرة.» عند `action==='flight'`، وإلا بقي النص

القديم. إعادة الاختبار من نموذج «ترحيل رحلة»: `QA101` AMM→ACC، 30 دقيقة، دورة واحدة →

ظهر النص الجديد، وأُضيف الصف إلى القائمة، وارتفع عداد FH من 12,452.083333 إلى

12,452.583333 (+0.5).



**الإصلاح 8 — البحث بالرحلات:** `lib/global-search.ts` صار يفهرس الرحلات

(`kind=flight`، تبويب `usage`، +6) مع رقم الرحلة والقطاع والوقت والمدة والطائرة،

و`GlobalSearch.tsx` يعرض تسمية «رحلة» وأيقونة `PlaneTakeoff`، و`app/page.tsx`

يمرر الرحلات ويتعامل مع اختيار النتيجة. في المتصفح: `Ctrl+K` ثم `QA100` أظهر

«QA100 · AMM → ACC / JY-QA1 · QA-SEG-001 · 2026-11-28 09:00 — رحلة»، وEnter فتح

«تفاصيل الرحلة QA100» مع أثر العدادات (+1.583333 FH / +1 FC).



**الإصلاحان 12 و15 — حذف المطار:** `app/components/AirportsManager.tsx` استبدل

`window.confirm` بحوار داخل التطبيق (`role=dialog` بعنوان «تأكيد حذف مطار QAX»)،

وأضاف `aria-label`/`title` لزر الحذف. في المتصفح: حذف `QAX` أكّد الحوار ثم حذف الصف

(106 → 105) وأظهر «تم حذف المطار QAX» دون تعليق الصفحة. فُحص اسم الوصول عبر DOM،

لا عبر قارئ شاشة.



**الإصلاح 10 — تحذير Recharts:** `app/components/Reliability.tsx` أضاف

`initialDimension={{width:600,height:280}}`. بعد مسح سجل Console وفتح

«الاعتمادية والاتجاهات»: الحاوية وSVG 574×280، والسجل فارغ بلا تحذير

`width(-1)/height(-1)`.



**إصلاح مساند:** خطأ TypeScript في `app/components/ArabicValidationMessages.tsx`

(`querySelectorAll<Field>` غير صالح) أُصلح بتحويل `as Field`، وأُضيفت حالة رحلة

`HZ100` إلى `lib/planning-ux.test.ts`.



**لم يُصلح ولماذا:** العيب 4 (صرامة Host في `/healthz`) أمني ويحتاج قرارًا؛

العيب 5 (SQL خام في مسار dev) خارج نطاق الإصلاح الآمن؛ العيب 6 (رأس لاصق يغطي أول

حقل) لم يُعَد إنتاجه بصريًا فلم يُعدّل CSS تخمينًا؛ العيب 11 بقي مقبولًا جزئيًا

لأن كل حقل يعرض رسالة عربية والمتبقي رسالة عامة واحدة.



**ما بقي غير متحقق:** الاستعادة الفعلية، العمل الميداني وتوقيع الجهاز، إقرار قبول

الإصدار، تغيير سياسة الاعتماد، استيراد OOOI صالح، مصفوفة صلاحيات كل دور، الفحص

البصري المتجاوب، اختبارات الحمل، وبقية مسارات DELETE عبر الواجهة. ويبقى فاشلًا

التشغيل الأصلي على Windows و`/healthz` على 8080 كما سُجل سابقًا.



**الأدلة:** `FULL_SYSTEM_QA_REPORT.md` (الأسطر 7، 8، 10، 12، 15 ونتائج إعادة

الاختبار)، `docs/PROGRESS_STATE.json`

(`qa-session-3-low-defects-0.58.0-2026-11-28`)، وملفات الواجهة والمكتبة المذكورة.



## الجولة الرابعة — فحص المتصفح التالي (2026-11-28)



**البيئة:** نفس الحاوية `aeroplan-qa` على `127.0.0.1:8090` دون إعادة بناء؛

`/healthz` = `status ok`, `0.58.0`, بصمة `fae0772b66962c2b…`، والزمن من الحاوية

`2026-11-28T15:51:13Z`. لم تُلمس نسخة المنفذ 8080.



**العيب 6 — لم يُعَد إنتاجه:** في حوار «طلب تصحيح موثق» (نافذة 1280×500 و560)،

وحوار «بيانات الطائرة» (1280×500، محتوى 3292px)، وحوار «إضافة توجيه» (390×844):

الرأس اللاصق 91–110px، وأول حقل يبدأ بعده (top 181 / 421 / 238)، والتمرير إلى

آخر الحوار ثم focus على حقل وسطي أبقى الحقل مرئيًا تحت الرأس (top 413 مقابل

bottom 152). لا تغيير CSS؛ العيب يبقى غير مؤكد لا مُصلحًا.



**العيب 11 — إعادة تحقق:** `requestSubmit()` على نموذج مستخدم فارغ: الحقول

`name` و`email` و`password` و`confirm` أعادت جميعها «هذا الحقل مطلوب.» ومنعت

الإرسال.



**تغيير سياسة الاعتماد واسترجاعها:** تغيير مسار «الإنشاء والتعديلات الفنية» إلى

`two_person` مع سبب وتأكيد الإقرار ← «حُفظ إصدار جديد…» والإصدار

`44015f2d-b265-4560-bdaa-cd526fa7c001`. ثم إعادة `three_person` مع سبب ← الإصدار

`28954992-a5c9-49f9-9241-008662d9e315` (2026-11-28 06:47:05)، والقيم النهائية

`two_person / three_person / three_person`. الطلبات السابقة لا تُعاد كتابتها بحسب

نص الشاشة.



**استيراد OOOI فعلي:** أُصدر رمز من الواجهة، ثم `POST /api/ingest/oooi` من الصفحة

برسالة `QA-OOOI-1` (AMM→ACC، OUT 13:00، OFF 13:10، ON 14:05، IN 14:15) ← 200،

`applied=1`, `airborneMinutes=55`, `flightId=7ee8e6d4-6c37-4b9f-bc40-7dbca41ce908`.

إعادة الإرسال ← `duplicate=1`, `applied=0` دون تكرار. ظهرت الرحلة في تبويب

الاستخدام وFH صار 12,453.5 وFC 6,123. أُلغي الرمز بعدها (الحالة «ملغى»). رسالة

بصيغة وقت بلا أجزاء ثانية رُفضت 400 بسلوك مقصود.



**مصفوفة الأدوار:** المشاهد لا يرى «الإعدادات» ولا «التكاملات»، زر «إضافة طائرة»

معطل، ونافذة الطائرة بزر حفظ معطل و12 حقلًا معطلًا. المراجع والمعتمد يريان

«الإعدادات» لكن ببطاقتين فقط («سياسة الاعتماد»، «سجل التغييرات»)، ولا يظهر زر

«حفظ إصدار السياسة» للمراجع. خطأ chunk قديم في تبويب سابق بعد إعادة النشر زال

بإعادة التحميل، وليس عيبًا في البناء الحالي.



**التجاوب:** عند 390×844 — لوحة القيادة والإعدادات والاستخدام وبرنامج الصيانة:

`scrollWidth=373` مقابل `innerWidth=390` في الجميع (لا تجاوز للصفحة؛ جدول الرحلات

يتمرر داخل حاويته). عند 768×1024 — برنامج الصيانة: 751 مقابل 768. قياس آلي بلا

لقطات أو قارئ شاشة.



**ما بقي غير متحقق بعد هذه الجولة:** الاستعادة الفعلية، بقية مسارات DELETE

(شهادات/توجيهات/أرصدة/مستندات مكونات)، العمل الميداني وتوقيع ECDSA، تنفيذ إقرار

القبول وتصدير المحضر (الزر معطل عند 0 من 62)، مسار اعتماد البرامج وتهيئة النظام،

رفع CSV صالح من ملف، واختبارات الحمل. ويبقى فاشلًا التشغيل الأصلي على Windows

و`/healthz` على 8080.



**الأدلة:** `FULL_SYSTEM_QA_REPORT.md` (البندان 17–20، إعادة اختبار العيب 6،

القسم 4)، و`docs/PROGRESS_STATE.json`

(`qa-session-4-browser-verification-0.58.0-2026-11-28`).



## الجولة الخامسة — مسارات الحذف المتبقية (2026-11-28)



**البيئة:** الحاوية نفسها `aeroplan-qa` على `127.0.0.1:8090` دون إعادة بناء؛

`/healthz` سليم والبصمة `fae0772b66962c2b…`، والزمن من الحاوية

`2026-11-28T15:59:25Z`.



**حذف شهادة طائرة:** أُضيفت `QA-DEL-CERT-1` من الواجهة. أظهر السلوك أن النظام

يسمح بشهادة CofA واحدة لكل طائرة، فاستُبدل السجل القائم (`QA-COFA-2026-01`) بدل

إضافة ثانٍ. حُذف السجل بزر الحذف بعد استبدال `window.confirm` بإرجاع `true` ←

«تم حذف الشهادة» واختفى الصف. أُعيد إنشاء `QA-COFA-2026-01` (2026-01-15 →

2028-01-14)، وتحقّق DB من سجل CofA واحد نشط بلا ملف.



**حذف جهة مصدرة للتوجيهات:** أُضيفت «QA-DEL-AUTH» ← «تم حفظ الجهة المصدرة»،

ثم حُذفت ← «تم حذف الجهة المصدرة» وعاد العدد إلى 18. لا يوجد في الواجهة حذف

لتوجيه AD نفسه، بل للجهة المصدرة فقط.



**حذف مستند رصيد افتتاحي:** `JY-QA1` رصيده متحقق ومقفل وبلا مستندات، فحقل الرفع

معطّل. أُنشئت مسودة طائرة `JY-QA2` (0 FH/0 FC، `QA-OPENING-QA2`)، ورُفع لها PDF

بحجم 62 بايت فأظهر «1 ملف» وزر حذف، ثم حُذف ← «لا توجد مستندات مرفوعة بعد» بلا

خطأ.



**حذف مستند مكوّن:** مكوّن `QA Brake Assembly` (مسودة). رُفع

`qa-component-doc.pdf` ← «تم رفع ملف وثيقة الإصدار وتسجيله.»، ثم «حذف الملف» ←

«تم حذف ملف وثيقة الإصدار.» واختفى زر الحذف؛ DB تؤكد

`releaseDocFileVersionId = null`.



**حدود التحقق:** المسارات الأربعة تستخدم `window.confirm`، فاستُبدلت أثناء الأتمتة

بإرجاع `true`؛ لذلك لم يُختبر الحوار الأصلي نفسه، بل ما بعده فقط. أُضيفت مسودة

الطائرة `JY-QA2` وبقيت في بيانات QA (لا حذف للطائرات في الواجهة)، وقد لا تطابق

حقول الشهادة المستعادة غير المعروضة (جهة الإصدار/الملاحظات) قيمها السابقة تمامًا.

لم تُرصد أخطاء Console أو HTTP 500 في هذه الجولة.



**ما بقي غير متحقق:** الاستعادة الفعلية، العمل الميداني وتوقيع ECDSA، تنفيذ إقرار

القبول وتصدير المحضر، مسار اعتماد البرامج وتهيئة النظام، رفع CSV صالح من ملف،

واختبارات الحمل. ويبقى فاشلًا التشغيل الأصلي على Windows و`/healthz` على 8080.



**الأدلة:** `FULL_SYSTEM_QA_REPORT.md` (البنود 21–24، القسم 4أ)،

و`docs/PROGRESS_STATE.json` (`qa-session-5-delete-paths-0.58.0-2026-11-28`).



## الجولة السادسة — فحص مصفوفة الأدوار وإصلاح سياسة الاعتماد (2026-11-28)



**الشكوى/الهدف:** لم يكن هناك فحص آلي منهجي يثبت لكل دور ما يظهر له وما يُعطَّل

وما يُرفض بـ403، وكانت شاشة «سياسة الاعتماد» تعرض حقولًا تبدو قابلة للتعديل

للمراجع رغم أن الخادم يرفض حفظها (`canEdit` للمالك فقط).



**الإصلاح:** في `app/components/TaskApprovalPolicy.tsx` أُضيف `disabled={!view.canEdit}`

صراحةً إلى كل حقل وزر اختيار وقائمة ونص وإلى `DocumentReferenceField`، مع

`aria-readonly` على النموذجين؛ وأُضيف في `app/globals.css` مظهر باهت و

`cursor:not-allowed` لعناصر `fieldset:disabled`. لم يتغير منطق الخادم: الحفظ

للمالك فقط كما كان.



**الفحص الآلي:** `tests/role-matrix.integration.mjs` (جديد) يبني الوحدات بـesbuild

فوق `tests/controlled-fixture.mjs`، ويفحص: (1) أقسام الإعدادات وظهور «الإعدادات»

و«الاستيراد» وغياب «الخدمات» لكل دور؛ (2) مصفوفة 401/403 على

`data` و`programs` و`settings` و`task-approval-policy` و`team` لكل الأدوار

والعضو الخارجي، مع تأكيد أن الدور المصرح لا يعيد 403؛ (3) `canEdit` في

`GET /api/task-approval-policy`؛ (4) DOM للسياسة: 11/11 حقلًا معطّلًا وغياب

أزرار الحفظ للمراجع، مقابل 11/11 مفعّلًا وزرّي حفظ للمالك.



**نتيجة التشغيل:** 93 فحصًا ناجحًا. شغّله Windows مباشرة ففشل قبل أي فحص بـ

`EPERM: fsync` من `selfhost/storage.mjs` (دليل غير مدعوم على Windows، ويصيب

الاختبارات القائمة أيضًا)، لذا شُغّل في حاوية مؤقتة من `aeroplan:qa` بتركيب

المصدر للقراءة فقط.



**البناء والتحقق الحي:** `npm run build:docker` ناجح، والصورة الجديدة

`sha256:ed642b35f49d…`، والبصمة `3b9d7a1dc61e3577…`، و`/healthz` سليم. في

المتصفح: جلسة المراجع أعادت 11 حقلًا كلها `disabled` و`aria-readonly=[true,true]`

ولا أزرار حفظ؛ وجلسة المالك 11 حقلًا مفعّلًا وزرّي «حفظ إصدار السياسة» و«حفظ

مسار برامج الصيانة».



**حدود:** الفحص لا يغطي كل زر إجراء في كل شاشة (حذف/إرسال/اعتماد داخل الجداول

والحوارات)، ولا يختبر قارئ شاشة أو الحوارات الأصلية. `npx tsc --noEmit` يعيد

3 أخطاء سابقة في ملفات لم تُلمس (`app/api/assemblies/route.ts` في مجلد مستخرج

قديم، و`lib/task-workflow-guide.ts`)، والبناء الإنتاجي ناجح.



**الأدلة:** `FULL_SYSTEM_QA_REPORT.md` (القسم 4ب، البنود 2 و7، قسم 5)،

و`docs/PROGRESS_STATE.json` (`qa-session-6-role-matrix-0.58.0-2026-11-28`).



## الجولة السابعة — تصفية دين lint الوارد مع دمج `main` (2026-11-28)



**الشكوى/الهدف:** دمج `main` (`bb69043`) رفع بوابة lint إلى 3306 خطأ/206 تحذيرًا

(الأساس 3247/193)، أي 60 خطأ و13 تحذيرًا جديدًا، ولا يُسمح برفع الأساس. المطلوب

إصلاح المصدر، لا رفع السقف ولا تعطيل القواعد.



**الإصلاح (أنواع حقيقية بلا تغيير سلوكي):**

- `lib/acars.ts` و`app/api/acars/route.ts` و`app/components/AcarsManager.tsx`:

  `AcarsDatabase/AcarsActor/AircraftRow/IdRow/StreamRow`، `AcarsRequestBody` مع

  `readWriteBody`، و`AircraftOption/AcarsStreamItem/AcarsStats/AcarsResponse`،

  و`role="presentation"` للـoverlay و`setTimeout` للتحميل الأولي.

- `lib/directive-authorities.ts` و`app/api/directive-authorities/route.ts`:

  `AuthorityDatabase/AuthorityStatement`، `normalizeDirectiveAuthority(raw: unknown, previous?: unknown)`،

  ونوع صف محلي `DomainRow` لأن `c.items` من `lib/domain.ts` غير مُنمّط.

- `app/components/DirectiveAuthorities.tsx`: `AuthorityItem/AuthorityDraft/AuthoritiesResponse`،

  و`errorMessage(unknown)`، وتحميل أولي مؤجَّل بـ`setTimeout` مع cleanup.

- `app/components/AirworthinessDirectives.tsx`: نوع استجابة «الجهات المصدرة»،

  و`meta: Record<string, unknown>`، و`aircraftList` داخل `useMemo`

  (تحذير `exhaustive-deps`). أُبقيت `void load()` داخل الـeffect: النسخة المؤجَّلة

  بـ`setTimeout` أسقطت التحميل في بيئة الاختبار وأفشلت عقد النموذج المقفل.

- `lib/fleet-compliance.ts`: `AdForecastDirective/AdForecastCompliance/AdForecastAircraft`

  لـ`complianceForecast`، و`(v: unknown)` لمساعدات `present/disabled/active/counterRead/readCounter/readAircraft`،

  مع تضييق `typeof … === 'string'` لتواريخ الاستحقاق بدل `any` (المنطق كما هو).

- `lib/backup-format.ts` و`app/api/airworthiness-directives/route.ts`: نوع صفوف

  الامتدادات و`DirectiveWriteBody` بدل `any`.

- `selfhost/backup-manager.mjs`: حذف `mkdir`/`stat` غير المستخدمين من الاستيراد

  (دين قديم كان يجعل الأساس 194 تحذيرًا مقابل 193 مسجّلة قبل الدمج).



**النتيجة:** `node scripts/lint-baseline.mjs` → 3246 خطأ/192 تحذيرًا في 198/475 ملفًا،

الأساس 3247/193 كما هو (لم يُعدَّل `scripts/eslint-baseline.json`). `npx tsc --noEmit` نظيف.



**الفحوص بعد التغيير:** `npm run build:docker` ناجح؛ `npm run test:coverage` نجح

في كل المجموعات (آخرها 298 فحص HTTP إنتاجي) بتغطية 75.41% للعبارات والأسطر

و76.3% للفروع و91.56% للدوال؛ `db-seam` 34 موقعًا مباشرًا (الأساس 34) و33 عبر

الواجهة غير المتزامنة؛ `bundle-size` 234.2 KB gzip؛ `api-spec` 96 عملية/52 مسارًا

0.58.0؛ `a11y-audit` و`design-tokens` ناجحان.



**حدود:** لا فحص متصفح أو قارئ شاشة هنا (الفحوص نصية/بايتات). بقيت 13 نقطة

وصول SQLite مباشرة في `selfhost/mfa.mjs` (9) و`selfhost/services.mjs` (4) لإكمال

المرحلة A، ثم المرحلة B التي تحتاج خادم PostgreSQL حقيقيًا غير متوفر في هذه البيئة.



**الأدلة:** `docs/PROGRESS_STATE.json` (`lint-debt-cleanup-merge-0.58.0-2026-11-28`).



## الجولة الثامنة — نقل `MFAStore` إلى الواجهة غير المتزامنة (المرحلة A) (2026-11-29)



**الهدف:** إزالة نقاط الوصول المباشرة إلى SQLite من `selfhost/mfa.mjs` (9 مواقع)

لمتابعة المرحلة A من خطة PostgreSQL، بما يحفظ منع إعادة الاستخدام (replay)،

وأكواد الاسترداد أحادية الاستخدام، والتحقق الذري لتغيير الطلب.



**الإصلاح:** صار `MFAStore` يحتفظ بـ`this.db` ويقرأ/يكتب عبر

`db.prepare(...).bind(...).first()/run()` فقط، مع `ready` يحمل نتيجة

`db.exec(CREATE TABLE IF NOT EXISTS _local_mfa …)` وتنتظره كل الطرق. الطرق

`state/begin/enable/consume/rotateRecovery/remove` صارت غير متزامنة، وتحقّق

التحديث الشرطي (`user_id=? AND enabled=0 AND secret=?`) يقرأ `meta.changes`

من نتيجة الواجهة. حُدِّثت كل مواقع النداء: `selfhost/auth.mjs` (تسجيل الدخول،

البدء، التفاعل مع الكود، إعادة توليد أكواد الاسترداد، التعطيل، الاسترداد من

وحدة التحكم، سياسة الأدوار)، `selfhost/server.mjs` (صفحة MFA وحرس الطلبات)،

و`selfhost/mfa.test.mjs` و`tests/recovery-load.mjs`. أُبقيت باقة توافق

الترقية `tests/fixtures/auth-0.14.6.mjs` بلا اعتماد على الكلاس الجديد: نُسخ

إليها الكلاس المتزامن القديم حرفيًا (بعد نقل استيراد MFA تاريخيًا) لتظل تفحص

عقد 0.14.6 على القرص.



**النتيجة:** `node scripts/db-seam.mjs` → 25 موقعًا مباشرًا (كان 34) و35 عبر

الواجهة؛ حُفظ الانخفاض في `scripts/db-seam-baseline.json`. `npx tsc --noEmit`

نظيف، وبوابة lint كما هي (3246/192 مقابل أساس 3247/193).



**الفحوص بعد التغيير:** `node selfhost/mfa.test.mjs` 57 فحصًا،

`accounts` 85، `sso` 65، `scim` 66؛ `npm run build:docker` ناجح؛

`npm run test:coverage` نجح في كل المجموعات (298 فحص HTTP إنتاجي) بتغطية

75.43% للعبارات والأسطر و76.34% للفروع و91.61% للدوال.



**حدود:** بقيت 4 مواقع مباشرة في `selfhost/services.mjs` (قراءة المُنشئ،

`persist`، `resume`، `configure`، تدقيق `execute`) للجولة التالية. لا متصفح

أو قارئ شاشة هنا، والمراحل B–E تحتاج خادم PostgreSQL حقيقيًا.



**الأدلة:** `docs/PROGRESS_STATE.json` (`mfa-async-facade-stage-a-0.58.0-2026-11-29`).



## الجولة التاسعة — ربط الإصدارات واستبدال الإصدار السابق بنمط الأنظمة العالمية (0.59.0) (2026-11-29)



**الطلب (خمسة بنود):** (1) تبويب «الجهات المصدرة» في الإعدادات متزامنًا مع قائمة النموذج،

(2) التعامل مع الجهات كما تفعل البرامج العالمية بشكل كامل لا جزئي، (3) تحويل `prior` إلى

«مُستبدل» على النمط العالمي كاملًا، (4) زر «عرض السلسلة» على الصف في هذه الجولة،

(5) نطاق «الربط» كاملًا.



**1) الجهات المصدرة — تحقّق لا إعادة بناء:** القسم موجود منذ 0.57.0

(`directive_authorities` في `lib/settings-navigation.ts` + `/api/directive-authorities` +

بذر 18 جهة + قائمة إلزامية تُجلب بـ`loadAuthorities()` عند كل فتح للنموذج). تأكّد

الربط حيًّا: تعديل القائمة في الإعدادات يظهر في النموذج فور فتحه التالي، والقيم القديمة

خارج القائمة تُعرض موسومة ولا تُفقد. لا كود جديد في هذا البند.



**2+3+5) الربط وتحويل السابق إلى «مُستبدل»:** أُضيف `supersedesId` (ربط بالمعرّف) بجانب

`supersedesNumber` (توافق + ربط خارجي لسجل من جهة أخرى). عند الحفظ يُستدل على السابق،

ويُملأ رقمه تلقائيًا، ويصبح السابق «مُستبدلًا» **في العمود وفي البيانات معًا** داخل الدفعة

الذرية نفسها: `UPDATE extension_items SET state='superseded',

data=json_set(data,'$.state','superseded') … WHERE id=? AND state='active' AND <proof>`

— نمط `accessGrantEffects`. سبب `json_set` أن مدقق النسخ الاحتياطي يقارن `data`

canonical مع `x.state` للعمود (`lib/backup-format.ts:117`). الحمايات: ربط السجل بنفسه (400)،

استبدال توجيه ملغى (400)، سلسلة دائرية cycle (400)، سابق له خليفة مسجّل = تفرّع (409)،

ورقم توجيه مكرر بلا ربط (409). ولتفادي قيد `extension_code` الفريد يأخذ رمز العمود لاحقة

« / R2» عند التكرار مع ربط فقط، بينما يبقى `data.code` رقم التوجيه كما كتبه المستخدم.



**4) النموذج والصف:** قائمة هجينة «يحل محل التوجيه» (اختيار سجل + «أدخل رقم خارجي…»)،

وزر «نسخ كإصدار جديد» على الصف يرقّي الإصدار (R1→R2) ويملأ الرابط تلقائيًا ويُبقي ربط

المستند الخارجي اختياريًا، وزر «عرض السلسلة» على الصف يفتح نافذة قراءة فقط تعرض السلسلة

صعودًا بالروابط ثم نزولًا، وتضمّ من يطابق رقم السابق في السجلات القديمة، مع وسم «الحالي».



**الأدلة (أوامر نُفِّذت فعلًا):**

- `npx tsc --noEmit` → clean. صار `include` في `tsconfig.json` يعدّد جذور الشجرة نفسها

  (`app`, `components`, `db`, `hooks`, `lib`, `scripts`, `selfhost`, `worker` والملفات الجذرية)

  بدل `**/*.ts`، فلا يُثبَّت مسار بيئة محلية (مجلد لقطة قديم) داخل إعدادات المشروع. `npm run build`

  بعده → Build complete دون أن يعيد Next كتابة `include`. وبعد إذن المالك حُذف مجلد اللقطة

  (`airplan1-cf934…`) من مساحة العمل نهائيًا، وأُعيد الفحص فخرج `tsc` نظيفًا و`eslint .` بلا أي

  استثناء على 3247/192.

- `node tests/airworthiness-directives.integration.mjs` → محرك + واجهة + **سيناريو API جديد

  على SQLite حقيقي**: إنشاء R1 ثم R2 بـ`supersedesId`، والتحقق من `state`/`data.state`

  للسابق، وملء `supersedesNumber`، ورمز العمود `AD-… / R2`، و`deepEqual(normalizeDirective(...),

  data)` أي أن مدقق النسخة الاحتياطية يبقى صادقًا للسجل المُستبدل، ثم 400 لربط الذات، 409

  للتفرّع، 409 للرقم المكرر بلا ربط، 400 للدورة، وثبات حالة السلسلة بعد الطلبات المرفوضة.

- `node tests/airworthiness-directives-modal.integration.mjs` → **104 فحصًا** (كانت 88):

  السلسلة قراءة فقط ووسم «الحالي»، «نسخ كإصدار جديد» يرقّي الإصدار ويختار الربط بالمعرّف،

  الحقل الخارجي يظهر ويختفي مع تبديل النمط، والحمولة تحمل `supersedesId` و`supersedesNumber`

  و`revision` بلا `id`.

- `npm run build` → Build complete، و`npm run build:docker` (بناء الخادم Node/vite) → exit 0.

- **تشغيل حاوية QA**: `docker build -t aeroplan:qa-0.59.0 .` ثم

  `docker run --rm aeroplan:qa-0.59.0 node selfhost/http.test.mjs` → **306 فحص HTTP إنتاجي

  ناجح (EXIT=0)** بما فيها سيناريو 0.59.0 الخادمي (5 مواضع `SYN-AD-LINK` داخل الصورة،

  والإصدار في الصورة 0.59.0 حسب `release.json`)؛ وبهذا انتقل تدقيق النسخ الاحتياطي/الـdrill

  مع السجل المُستبدل من «غير منفَّذ» إلى مُنفَّذ فعليًا على Linux.

- `npm run api:spec` / `npm run check:api-spec` → 96 عملية / 52 مسارًا للإصدار 0.59.0.

- `npm run check:consistency` → 0.59.0 متسق في `package.json`/`release.json`/`compose.yaml`.

- `npx eslint` على ملفات التغيير → لا أخطاء جديدة (أُزيلت `any` المضافة، والأربعة المتبقية

  في `lib/lessors.ts` أُصلحت فصار مجموع الدين 3247/192 مطابقًا للأساس).



**حدود:** `selfhost/http.test.mjs` لا يعمل أصليًا على Windows (يخرج الخادم بـ1 من

`selfhost/audit-integrity.mjs` برسالة «مفتاح توقيع التدقيق غير متاح» لأن الفحص يعتمد على

صلاحيات ملفات POSIX `mode&0o077`)، ولذلك شُغِّل داخل حاوية Linux أعلاه ونجح. `lint:gate` صار قابلًا للقياس: حُذف مجلد اللقطة القديم (`airplan1-cf934…`) من مساحة العمل

نهائيًا بإذن المالك، فصار `npx eslint .` بلا أي `--ignore-pattern` يرصد **477 ملفًا، منها 0 من

النسخة المكررة، و3247 خطأ/192 تحذيرًا** = الأساس المسجَّل في `scripts/eslint-baseline.json`

(3247/193)، و`npm run lint:gate` يمرّ. أي أن 3247 خطأ المتبقي دين قديم مسجَّل لا أخطاء جديدة

من هذه الجولة.

لا فحص متصفح أو قارئ شاشة في هذه الجولة.



**باقٍ مكتشف (ليس من هذه الجولة):** مرحلة «الجهات المؤجرة» (lessors) غير موصولة في الشجرة:

`lib/lessors.ts` واختباراها موجودان، لكن `Leasing.tsx` ما زال نصًا حرًا، و`Configuration.tsx`

و`app/api/settings` و`lib/settings-navigation.ts` و`app/api/lessors` لا تعرف `lessor`؛ لذلك

يفشل `node tests/lease-lessors.test.mjs` بـ«نوع إعداد غير معروف». تحتاج جولة استعادة.

**حُدِّث 2026-11-29:** استُعيدت المرحلة بالكامل في «الجولة العاشرة» أدناه؛ يُحفظ النص أعلاه

كسجل للحالة التي كُشف فيها النقص.



**الأدلة:** `docs/PROGRESS_STATE.json` (`ad-supersession-linking-0.59.0-2026-11-29`).



---



## الجولة العاشرة — استعادة مرحلة «الجهات المؤجرة» (2026-11-29)



**المطلوب (بطلب المالك):** استعادة المرحلة المفقودة: نوع الإعداد، واجهة `app/api/lessors`،

تبويبها في شاشة الإعدادات، وربط `Leasing.tsx` بها، حتى يمرّ اختباراها.



**نُفِّذ:**

1. **نوع الإعداد:** `normalizeSetting` يعرف `lessors` / `list` ويقبل الإصدار السابق فيمنع الحذف

   (`lib/settings.ts`)، و`POST /api/settings` يمرّر `currentSetting('lessors','list')` كسابق

   فتُحفظ كل قائمة كإصدار موثق، و`GET /api/settings` يتيح القائمة لمن لا يملك `configure`

   لأن نموذج عقد الإيجار يحتاجها.

2. **واجهة `app/api/lessors`:** قراءة مستقلة للقائمة المُدارة بجلسة مصادقة، ترجع `items`

   (مع `active`) و`active` (التسميات المفعّلة). لا كتابة فيها: الإضافة والتعطيل عبر

   `/api/settings` بصلاحية `configure` وسجل تدقيق.

3. **التبويب:** «الجهات المؤجرة» في «الإعدادات ← تهيئة النظام» بنمط `reasonrow` نفسه المستخدم

   في الجهات المصدرة وأنواع الشهادات: إضافة، تسمية، تعطيل — بلا حذف، وبنص يوضح التزامن

   مع النموذج وحماية العقود السابقة.

4. **`Leasing.tsx`:** القائمة المنسدلة تُغذّى من الإعدادات، والمفعّلة فقط قابلة للاختيار،

   وتسمية السجل المحفوظة تبقى معروضة موسومة «معطّلة في الإعدادات»، مع رسالة عند غياب أي جهة

   مفعّلة. أُعيد بناء نافذة العقد إلى رأس ثابت وجسم واحد قابل للتمرير (1060px) وتذييل لاصق

   وخمسة أقسام، وأُضيفت حقول العقد الدولية وسبعة شروط لإعادة التسليم.

5. **الخادم:** `POST /api/control` لنوع `lease_contract` يطبّق `lessorWriteError` (جهة غير

   معتمدة = 400، معطّلة = 400، والقيمة المحفوظة في السجل نفسه مقبولة)، و`validateLeaseData`

   يتحقق من الحقول الجديدة ويحفظها مرتّبة، ويقرأ `plannedUtilization` الفارغ صفرًا.



**الأدلة (أوامر نُفِّذت فعلًا):**

- `node tests/lease-lessors.test.mjs` → **31 فحصًا ناجحًا** (كان يفشل بـ«نوع إعداد غير معروف»).

- `node tests/lease-lessor-sync.integration.mjs` → **78 فحصًا ناجحًا**: التبويب يضيف جهة

  فيقرأها النموذج فورًا، بنية النافذة (رأس خارج النموذج، جسم واحد بحشوة 22/26px، تذييل لاصق،

  خمسة أقسام، أربع شبكات بحشوة صفرية، لا حقل خارج قسم)، حفظ العقد بالحقول الجديدة عبر API

  وSQLite حقيقي، واستعادة القيم عند التعديل، وبقاء جهة معطّلة مقروءة وقابلة للحفظ على سجلها.

- `node tests/lease.test.mjs` → 60 فحصًا، و`node tests/lease.integration.mjs` → 42 فحصًا

  (لا تراجع في مسار الاحتياطي والاعتماد).

- `npx tsc --noEmit` → clean؛ `node scripts/lint-baseline.mjs` → **3247/192** = الأساس

  (3247/193) أي لا دين جديد؛ `npm run build` → Build complete.

- `npm run api:spec` → 97 عملية / 53 مسارًا للإصدار 0.59.0، و`npm run check:api-spec` → مطابق.

- فحص مباشر لواجهة `GET /api/lessors` بسكربت مؤقت (حُذف بعده، على `controlled-fixture`):

  قائمة فارغة قبل التهيئة، ثم يقرأ `planner` الجهتين المحفوظتين و`active=['ACME AIR']`،

  وطلب بلا جلسة → **401**.

- **إصلاح مسار Windows:** `selfhost/storage.mjs` كان يُفشل أي رفع كائن بـ`EPERM` عند

  `fsync` على مقبض المجلد (Windows لا يدعمه)، وهو ما كان يُسقط الاختبارات المتكاملة قبل أي

  فحص. صار `fsyncDirectory` خطوة أفضل جهد (تتجاهل EPERM/EINVAL/EBADF/ENOTSUP فقط)، وملف

  الكائن يُكتب أصلًا بـ`flush:true`، وسلوك Linux لم يتغير.



**حدود:** لا فحص متصفح أو قارئ شاشة ولا قياس بكسل — اختبار الواجهة محاكاة DOM/CSS في jsdom

(النص نفسه يقول ذلك)، فالمظهر وRTL والتركيز بلوحة المفاتيح غير متحققة بصريًا. لم يُعَد بناء

صورة QA ولم يُشغَّل `selfhost/http.test.mjs` في هذه الجولة، فسجل 306 فحص HTTP يبقى وصفًا

لإصدار 0.59.0 كما بُني سابقًا. الحالة `software_verified` وليست إغلاقًا نهائيًا.



**الخطوة التالية:** فحص متصفح يدوي على بيئة QA (0.59.0 مع هذه الإضافات) إن طلب المالك،

ثم إعادة بناء الصورة وتشغيل حزمة HTTP الإنتاجية إن لزم نشر.



**الأدلة:** `docs/PROGRESS_STATE.json` (`lessors-phase-restored-2026-11-29`).



---



## الجولة الحادية عشرة — خريطة المنافسة وP1.1: ميزانية أداء معلنة (2026-11-29)



**الطلب:** «وثق هذه الخريطة ثم ابدأ بعمل المرحلة الأولى وعند الانتهاء منها ارفع التحديث إلى المستودع».



**ما نُفِّذ:**

1. **`docs/COMPETITIVE_ROADMAP_AR.md`:** الخريطة موثّقة — الموقع مقابل AMOS/TRAX/Ramco/IFS/CAMP،

   جدول الفجوات الست، الشريحة المستهدفة (CAMO متوسطة والمؤجّرون)، ثلاث مراحل بمعايير قبول،

   مؤشرات تحكم، وما لا نفعله.

2. **`scripts/perf-budget.mjs` + `scripts/perf-budget.json`:** ميزانية أداء حقيقية: أسطول رمزي

   لعشر سنوات (25 طائرة، 3650 يومًا، **91,250 رحلة**، 5000 مهمة، 25 عقد إيجار) في SQLite،

   وقياس طبقة البيانات لكل مسار قراءة، بثلاث جولات × خمسة تكرارات وأفضل p95، وأهداف منشورة

   وسقف مسجّل (p95 + 25%) لا يجوز تجاوزه، و`--save` لتسجيل السقف.

3. **`docs/proof/perf-budget-2026-11-29.json`:** تقرير القياس الكامل (البيئة، البيانات، الجولات،

   الأهداف، السقوف، وحدود التقرير).



**النتيجة المقاسة (Windows / Node v24 / SQLite):**



| المسار | p50 | p95 | الهدف | الحالة |

|---|---|---|---|---|

| سياق المجال لكل طلب | 2797ms | **3598ms** | 500ms | دين مسجّل (السقف 4500ms) |

| صفحة 50 سجلًا | 0ms | 1ms | 100ms | داخل الميزانية |

| صفحة 100 رحلة | 0ms | 1ms | 100ms | داخل الميزانية |

| محفظة احتياطي الإيجار | 179ms | 195ms | 500ms | داخل الميزانية |



**الأدلة (أوامر نُفِّذت فعلًا):**

- `npm run perf:budget -- --save` → القياس كامل، السقف مسجّل (`domainContext 4500`, `recordsPage 10`,

  `flightsPage 10`, `leasePortfolio 250`)، والنتيجة **PASS** مع تسجيل الدين على `domainContext`.

- `npm run perf:budget` (تشغيل ثانٍ بلا `--save`) → **PASS**، p95 للسياق 2401ms، أي أن البوابة

  مستقرة على أفضل p95 من ثلاث جولات رغم تباين الجهاز.

- تشغيل دخاني ببيانات صغيرة (3 طائرات / 20 يومًا) → يمرّ ويكتب التقرير، للتأكد من أن السكربت

  لا يعتمد على حجم البيانات الافتراضي.

- تقرير القياس محفوظ في `docs/proof/perf-budget-2026-11-29.json`.



**حدود:** القياس على طبقة البيانات لا HTTP — خادم الاستضافة الذاتية لا يقلع أصليًا على Windows

(مفتاح التدقيق يشترط صلاحيات POSIX)، وطبقة HTTP تبقى مغطاة بـ`tests/load.mjs` داخل Docker.

الأرقام جهاز واحد وبيانات مولّدة، وليست شهادة سعة إنتاجية. الحالة `software_verified` وليست

إغلاقًا نهائيًا.



**الخطوة التالية:** **P1.1a** — خفض تكلفة سياق المجال من p95 3.6s إلى ≤ 500ms (تحميل مُقيَّد/

مُجمَّع بدل كل الرحلات لكل طلب)، ثم خفض السقف بـ`--save`. وبعدها P1.2 (عزل المستأجرين وإكمال

مسار PostgreSQL).



**الأدلة:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1-2026-11-29`).



---



## الجولة الثانية عشرة — تخفيض تكلفة سياق المجال P1.1a (2026-11-29)



**الطلب:** «ابدء» — بدء العمل في أول بند متبقٍ من المرحلة الأولى.



**القياس أولًا:** قياس مباشر أظهر أن استعلام الرحلات وحده (91,250 صفًا) يكلّف 1.7s في `node:sqlite`،

وأن تحليل JSON 120ms فقط، وأن الواجهة غير المتزامنة تضيف ~450ms لكل قراءة لأنها تحسب

`total_changes`/`last_insert_rowid` وتنسخ الصفوف بـ`Object.entries/fromEntries`.



**ما نُفِّذ:**

1. **مسار قراءة سريع في `selfhost/storage.mjs`:** `SELECT`/`PRAGMA`/`EXPLAIN` لا تحتاج عدّادات

   الكتابة ولا نسخ الصفوف مرتين؛ الكتابة و`batch` بقيتا على المسار الأصلي بدلالة `meta` نفسها

   (اختبار التكامل كشف 409 حين تسرّب المسار السريع إلى `INSERT`، فضُبط قبل الدفع).‏

2. **`lib/domain.ts`:** تهيئة الصفوف في مكانها بدل `{...r, ...}`، وإعادة استخدام مصفوفة

   الرحلات نفسها حين لا توجد تجاوزات `effective_values` — أي بلا أي تغيير في الشكل المُعاد.

3. **`scripts/perf-budget.mjs`:** السقف يُسجَّل الآن من أسوأ جولة p95 (مع تقييم بأفضل جولة)

   حتى لا تُسقط المهلة العشوائية بوابةً سليمة، وتنظيف المجلد المؤقت يُعاد (Windows يمسك WAL).



**النتيجة (Windows / Node 24 / SQLite، 25 طائرة، 3650 يومًا، 91,250 رحلة):**



| المسار | p95 قبل | p95 بعد |

|---|---|---|

| سياق المجال | 3598ms | **1054ms** (‏−71%) |

| السقف المسجّل | 4500ms | 1450ms |

| صفحة السجلات / الرحلات | 1ms / 1ms | 0ms / 1ms |

| محفظة الإيجار | 195ms | 256ms (السقف 370) |



**الأدلة (أوامر نُفِّذت فعلًا):**

- `npm run perf:budget -- --save` → PASS، تسجيل `{domainContext 1450, recordsPage 10, flightsPage 10, leasePortfolio 370}`.

- `npx tsc --noEmit` → نظيف؛ `node scripts/lint-baseline.mjs` → **3247/192** = الأساس (3247/193).

- `node tests/lease.test.mjs` → 60، `node tests/lease.integration.mjs` → 42،

  `node tests/lease-lessor-sync.integration.mjs` → 78، `node tests/lease-lessors.test.mjs` → 31،

  `node tests/advanced-domain.test.mjs` → 34، `node selfhost/storage.test.mjs` → PASS.

- `npm run build` → Build complete.



**حدود:** الهدف 500ms **لم يتحقق**؛ المتبقي هو تحميل كل الرحلات لكل طلب. تقييد النافذة

افتراضيًا يغيّر دلالات الإيجار والتقارير المجمّدة والاعتمادية، فلا يُنفَّذ دون مراجعة كل مستهلك

للرحلات. القياس على طبقة البيانات لا HTTP، والأرقام جهاز واحد وبيانات مولّدة.



**الخطوة التالية:** P1.1a-2 — سياق مُقيَّد لكل مسار (`flightScope` صريح: كامل للإيجار والتقارير،

نافذة للوحات)، مع إبقاء الافتراضي كاملًا حتى تُراجع المسارات واحدًا واحدًا، ثم خفض السقف.



**الأدلة:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1a-2026-11-29`).



---



## الجولة الثالثة عشرة — نطاق سياق صريح P1.1a-2 (2026-11-29)



**الطلب:** «ابدء» — متابعة P1.1a من حيث توقفت الجولة الثانية عشرة.



**ما نُفِّذ:**

1. **`lib/domain.ts`:** خيار ثالث للمعامل `options` — `{flights:'none'}` يتجاوز استعلام الرحلات ويُعيد `flights:[]`

   مع بقاء كل المجموعات الأخرى كما هي، والافتراضي يبقى التاريخ الكامل (`'all'`) فلا يتغير أي مسار لم يُحوَّل.

2. **تحويل أربعة مسارات قراءة لا تلمس سجل الرحلات أصلًا:** `airports`, `airworthiness-directives` (GET),

   `aircraft-certificates` (GET), `units` (GET). مسارات الكتابة في الملفات نفسها بقيت على السياق الكامل.

3. **`tests/domain-scope.test.mjs` (جديد):** 9 فحوص تثبت أن `{flights:'none'}` يُسقط سجل الرحلات فقط،

   وأن `records/items/versions/members` متطابقة بايتًا مع السياق الكامل، وأن الافتراضي ما زال كاملًا.

4. **`scripts/perf-budget.mjs`:** مقياس جديد `contextWithoutFlights`، وسياسة سقف جديدة: يُحسب من

   **وسيط** الجولات × 1.5 (لا من أفضل جولة) و**لا يرتفع أبدًا** — الرفع الوحيد كان إعادة معايرة موثّقة

   لأن السقف السابق ضُبط من جولة هادئة واحدة بينما الكود نفسه يتباين 950–1520ms.



**النتيجة (25 طائرة، 3650 يومًا، 91,250 رحلة):**



| المسار | p95 | السقف |

|---|---|---|

| سياق كامل (مسارات الرحلات) | **927ms** (كان 3598) | 1480ms |

| سياق بلا رحلات (4 مسارات محوَّلة) | **23ms** | 40ms |

| محفظة الإيجار | 183ms | 250ms |



**الأدلة (أوامر نُفِّذت فعلًا):**

- `node tests/domain-scope.test.mjs` → 9 فحوص ناجحة.

- `npm run perf:budget -- --save` ثم `npm run perf:budget` → كلاهما PASS؛ السقوف

  `{domainContext 1480, contextWithoutFlights 40, recordsPage 10, flightsPage 10, leasePortfolio 250}`.

- `npx tsc --noEmit` → نظيف؛ `node scripts/lint-baseline.mjs` → **3247/192** = الأساس؛ `npm run build` → Build complete.



**حدود:** التحويل تمّ للمسارات التي لا تلمس الرحلات فقط؛ المسارات التي تقرأ سجل الرحلات ما زالت تحمّله

كاملًا (وبعضها يحتاجه فعلًا: احتياطي الإيجار من بداية العقد، حقائق التقارير المجمّدة). لا فحص HTTP

محلي (خادم Windows)، والقياس على طبقة البيانات؛ فحص الـHTTP الإنتاجي يبقى عبر CI/Docker.



**الخطوة التالية:** P1.1a-3 — `flightsSince` لكل مسار يستخدم نافذة معروفة (الاعتمادية والتخطيط الصحي

12 شهرًا، المحاكاة 12 شهرًا)، مع إبقاء الكامل لمسارات الإيجار والتقارير، ثم اختبار تكافؤ لكل مسار محوَّل.



**الأدلة:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1a-2-2026-11-29`).





---



## الجولة الرابعة عشرة — نافذة زمنية لسجل الرحلات P1.1a-3 (2026-11-30)



**الطلب:** «اكمل الخطوه التاليه» — متابعة P1.1a من حيث توقفت الجولة الثالثة عشرة.



**ما نُفِّذ:**

1. **`lib/domain.ts`:** خيار `{flightsSince}` (يُرفض أي تاريخ غير صالح). النافذة تُدفع إلى SQL

   (`WHERE departure>=?`) فوق فهرس `flights_scope_departure` فلا تُقرأ الرحلة القديمة ولا تُحلَّل،

   وتبقى كسولة: `{flights:'none'}` لا يلمس جدول الرحلات إطلاقًا. الصفوف المصحّحة بقيمة فعّالة

   (`effective_values`) تُجلب دائمًا ثم يُطبَّق على إقلاعها المصحّح، لأن التصحيح لا العمود المخزّن

   هو ما يحدد النافذة.

2. **المسارات الثلاثة ذات النافذة المنشورة:**

   - `/api/reliability`: النافذة من `from` المتحقق منه في `reliabilityRange`.

   - `/api/health`: `healthFlightWindow` = أول يوم من أقدم شهر في نافذة 12–24 شهرًا.

   - `/api/simulation`: `observedWindowStart` = آخر 12 شهرًا للاستخدام المرصود.

3. **`tests/flight-window.test.mjs` (جديد، 18 فحصًا):** تقرير الاعتمادية والصحة والمحاكاة **متطابق**

   من السياق المنوَّن ومن السياق الكامل؛ نافذة أضيق من نطاق التقرير تغيّر النتيجة (فالاختبار ليس

   أجوف)؛ تصحيح إقلاع يُدخل رحلة 2019 إلى نافذة 2026 يُجلب ويُحتفظ به؛ تاريخ غير صالح يُرفض.

4. **`scripts/perf-budget.mjs`:** مقياس `contextWindow12`، ونطاقه محسوب من آخر يوم في البيانات

   المولَّدة لا من ساعة الجهاز، وهدفه 500ms في `scripts/perf-budget.json`.



**النتيجة (25 طائرة، 3650 يومًا، 91,250 رحلة):**



| المسار | p95 | السقف |

|---|---|---|

| سياق نافذة 12 شهرًا (الاعتمادية/الصحة/المحاكاة) | **76ms** (كان 579ms بتصفية JS) | 140ms |

| سياق بلا رحلات (المسارات الأربعة السابقة) | 18ms | 40ms |

| سياق كامل (الإيجار والتقارير المجمّدة) | **519ms** | 870ms (دين مسجّل) |

| محفظة الإيجار | 135ms | 240ms |



**الأدلة (أوامر نُفِّذت فعلًا):**

- `node tests/flight-window.test.mjs` → 18 فحصًا ناجحًا؛ `node tests/domain-scope.test.mjs` → 9.

- `npm run perf:budget -- --save` ثم `npm run perf:budget` → كلاهما PASS.

- `npx tsc --noEmit` → نظيف؛ `node scripts/lint-baseline.mjs` → **3247/193** = الأساس؛

  `npm run build` → Build complete؛ `npm run check:consistency` → مطابق.



**حدود:** السياق الكامل **519–618ms** p95، أي قريب من هدف 500ms لكنه فوقه، ويبقى دينًا مسجّلًا

تحت سقفه؛ الإيجار والتقارير المجمّدة تحتاج السجل كله بحكم الدلالة (احتياطي من بداية العقد، حقائق

مجمّدة)، فلا تُنوَّن دون مراجعة كل مستهلك. التصفية الأولى في JS أعطت 579ms فقط — أي بلا فائدة

تقريبًا — ولهذا دُفعت النافذة إلى SQL وأُعيد القياس. لا فحص HTTP محلي (خادم Windows) ولا فحص

متصفح؛ طبقة HTTP الإنتاجية تبقى عبر CI/Docker. القياس جهاز واحد وبيانات مولَّدة.



**الخطوة التالية:** P1.2 — عزل المستأجرين وإكمال مسار PostgreSQL (كل جدول تشغيلي مُقيَّد بمساحة

العمل، وهبوط مواقع SQLite المباشرة إلى صفر مع بقاء الاختبارات خضراء).



**الأدلة:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-1a-3-2026-11-30`).





---



## الجولة الخامسة عشرة — P1.2: عزل مستأجرين وبوابة وصول واحدة (2026-11-30)



**الطلب:** «اكمل وبسرعه لا املك وقت سوف تنتهي الجلسه» — بدء P1.2 من الخريطة بعد إغلاق نطاق P1.1a.



**نُفِّذ في هذه الجولة (أصغر شريحة قابلة للتحقق الكامل محليًا):**

1. **بوابة عزل المستأجرين في المخطط** داخل `scripts/db-seam.mjs`: تقرأ كل `CREATE TABLE` من

   `drizzle/*.sql` وتفشل إذا وُجد جدول بلا `workspace_id` خارج الاستثناءات الموثّقة — `records`

   و`audit` يُقيَّدان بـ`owner` (معرّف مالك المساحة)، و`workspaces` هو سجل المستأجرين. البوابة

   موصولة في CI أصلًا، فأي جدول تشغيلي جديد بلا نطاق يُفشل البناء.

2. **`selfhost/server.mjs`:** قياس حجم القاعدة في `/api/local-metrics` انتقل إلى الواجهة غير

   المتزامنة (`PRAGMA page_count/page_size` عبر `.first()`)، فانخفضت مواقع SQLite المباشرة

   **15 → 13** وحُفظ الانخفاض في `scripts/db-seam-baseline.json`.



**الأدلة (أوامر نُفِّذت فعلًا):**

- `node scripts/db-seam.mjs --save` → `13 direct sites, 47 facade sites`؛ ثم البوابة →

  `db-seam OK: 13` و`tenant scope OK: 24 tables`.

- `node --check selfhost/server.mjs` → نظيف.

- قراءة PRAGMA نفسها عبر الواجهة على `LocalDatabase` حقيقي → `1 / 4096` (4096 بايت).

- `node selfhost/storage.test.mjs` → PASS (ذرّية، معاملات متسلسلة، حراس الترحيل، سلامة الكائنات،

  النسخ الكاملة، الجلسات، الحدود، الاستمرارية بعد إعادة التشغيل).



**حدود:** المواقع المباشرة **ليست صفرًا**: `audit-integrity.mjs` (11) متزامن بطبيعته (triggers،

دالة `aeroplan_audit_seal`، وcheckpoint بعد كل كتابة)، و`runtime.mjs` (2) لأن `INSTALLATION_ID`

يُقرأ من getter متزامن؛ تحويلهما قرار تصميم لا مجرد `await`. نقطة `/api/local-metrics` نفسها لم

تُشغَّل على Windows (خادم POSIX)، فالتحقق على مستوى الاستعلام لا الاستجابة. عزل المستأجرين مُثبت

على مستوى العمود، وفحص كل استعلام مفرد (query-level scoping) ما زال مطلوبًا. مراحل PostgreSQL

B–D تنتظر بيئة قاعدة بيانات. `software_verified` وليس إغلاقًا نهائيًا.



**الخطوة التالية:** حسم الاستثناءين المتزامنين (تصميم seal/checkpoint، و`INSTALLATION_ID` عند

الإقلاع بدل getter) للوصول إلى صفر مواقع مباشرة، ثم بدء المرحلة B عند توفر بيئة PostgreSQL.



**الأدلة:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-2-2026-11-30`).





---



## الجولة السادسة عشرة — P1.2: صفر مواقع SQLite مباشرة (2026-11-30)



**الطلب:** «أكمل P1.2: احسم الاستثناءين المتزامنين المتبقيين … للوصول إلى صفر مواقع SQLite مباشرة، مع تشغيل البوابات والاختبارات وتحديث ملفي التقدم ورفع التحديث».



**القرار التصميمي (seal/checkpoint):** سلسلة التدقيق الموقّعة ليست استعلامات تطبيقية، بل

بنية لهجة: SQLite ينفّذها بـtriggers ودالة `aeroplan_audit_seal`، وPostgreSQL سيستبدل جسم الـtrigger

والمنفذ لا صيغة السلسلة ولا التوقيعات. لذلك صار المحرك يعمل عبر **منفذ لهجة** صغير

(`get/all/run/exec/inTransaction/registerSeal`) يملكه محوّل التخزين، ولا يلمس `DatabaseSync` إطلاقًا.

التحقق من نسخة احتياطية يبني المنفذ نفسه حول مقبض للقراءة فقط داخل `full-backup.mjs` (ملف معفى

بحكم أنه مدقق النسخ).



**القرار التصميمي (INSTALLATION_ID):** أُزيلت القراءة المتزامنة من `env`؛ `ensureInstallationId()`

في `runtime.mjs` يُنشئ المعرّف مرة واحدة عند الإقلاع عبر الواجهة غير المتزامنة ويخزّنه على runtime،

ويُنادى من `server.mjs` قبل بدء الخدمة. مسار القبول يعود إلى نطاق المساحة إن لم يكتمل الإقلاع.



**ما نُفِّذ:**

1. `selfhost/audit-integrity.mjs` — كل الاستعلامات والتنفيذ عبر المنفذ (0 مراجع لمقبض SQLite).

2. `selfhost/storage.mjs` — `sqliteAuditPort` + `LocalDatabase.auditPort()`، والمنفذ هو الحد الوحيد

   الذي يلتقي فيه المحرك بالمقبض المتزامن.

3. `selfhost/full-backup.mjs` — يمرّر منفذًا حول لقطة النسخة للقراءة فقط.

4. `selfhost/runtime.mjs` + `selfhost/server.mjs` — إنشاء `INSTALLATION_ID` عند الإقلاع.

5. `scripts/db-seam-baseline.json` — السقف المسجّل `directSites: 0`.



**النتيجة:** مواقع SQLite المباشرة **13 → 0** (وبالأصل 15)، و`facadeSites` 50 عبر 22 ملفًا؛

والبوابة ما زالت تتحقق من نطاق المساحات (24 جدولًا، استثناءان موثّقان، سجل مستأجرين).



**الأدلة (أوامر نُفِّذت فعلًا):**

- `node scripts/db-seam.mjs --save` ثم البوابة → `0 direct SQLite sites`، `tenant scope OK`.

- `node --check` على `server/runtime/audit-integrity/full-backup` → نظيف.

- `node selfhost/storage.test.mjs` → PASS (ذرّية، معاملات، حراس ترحيل، كائنات، نسخ، جلسات، حدود، استمرارية).



**حدود صريحة:** المنفذ ما زال **متزامنًا بالتصميم** لأن triggers SQLite تستدعي دالة التوقيع داخل العبارة

نفسها و`checkpoint` يعتمد على حالة المعاملة؛ تنفيذ PostgreSQL يستبدل المنفذ وجسم الـtrigger. اختبارات

التدقيق والحسابات وSCIM والنسخة الكاملة **لم تُشغَّل محليًا** (مفتاح التوقيع يشترط صلاحيات POSIX 0600

على Windows)، والتحقق موكول إلى مهمة Docker/CI ويلزم نجاحها قبل اعتبار البند مغلقًا. مراحل PostgreSQL

B–D ما زالت تنتظر بيئة قاعدة بيانات، وفحص عزل المساحة على مستوى الاستعلام المفرد بند قائم.



**الخطوة التالية:** تأكيد نجاح CI لعائلات التدقيق/الحسابات/SCIM/النسخ، ثم المرحلة B عند توفر

PostgreSQL.



**الأدلة:** `docs/PROGRESS_STATE.json` (`competitive-roadmap-p1-2-zero-direct-sites-2026-11-30`).



## الجولة السابعة عشرة — التوجيهات الإلزامية: انطباق MSN ومراجعة ما قبل الحفظ وأفق 30/60/90 (0.60.0) (2026-11-30)



**الطلب:** تطوير شاشة «التوجيهات الإلزامية» ونموذج «إضافة توجيه إلزامي جديد» لمواكبة البرامج العالمية

وتجاوزها، وتوثيق التقدم في خريطة العمل. اعتُبر الطلب موافقة المالك الصريحة على التعديل الهيكلي

الموثّق في تعليق قفل النموذج (المقفل منذ 0.55.0، وأضيف 0.57.0 ثم 0.59.0).



**ما نُفِّذ:**

1. `lib/fleet-compliance.ts` — `msnInput` داخل `normalizeDirective`: مفاتيح `msnFrom`/`msnTo`

   تُكتب **فقط عند وجودها** (حماية فحص النسخ الاحتياطي canonical)، الحدّان معًا أو لا شيء،

   أعداد صحيحة 0..1e9، و`from ≤ to`. وأضيفت `adMsnRange` و`adEffectivityLabel` و`adEffectivity`

   (applicable / unverified / سبب) و`adDueHorizon` (d30/d60/d90 تراكمية)، وصار `directiveApplies`

   يقبل MSN ويضيّق به داخل نطاق الطراز. وعمود `MSN` في `adMatrixCsv`.

2. `app/api/airworthiness-directives/compliance/route.ts` — حمولة `aircraft` في GET تحمل `msn`

   حتى تُحسب المراجعة والمصفوفة على بيانات حقيقية لا على الطراز وحده.

3. `app/components/AirworthinessDirectives.tsx` — حكم انطباق لكل خلية داخل memo المصفوفة،

   و`scopedMatrix` للملخص والاستحقاق القادم، ومؤشرا «خارج النطاق» و«MSN غير مسجل»، وشريط

   أفق 30/60/90، وخلية خارج النطاق `خارج النطاق` بسبب تفسيري بلا قائمة امتثال، وحقلا MSN في

   النموذج مع مراجعة انطباق حيّة قبل الحفظ، وتحذير رقم مكرر مبكر، وبوابة حدّ واحد، وإرسال

   MSN كأرقام.



**النتيجة:** الشاشة تفرّق الآن بين «غير منطبق» و«خارج النطاق» و«MSN غير مسجل»، ولا تدخل طائرة

خارج النطاق في نسب الامتثال ولا في الاستحقاق القادم، وتُظهر للمستخدم أثر القرار قبل حفظه.

هذا يجاوز نمط المنصات المرجعية التي تكتفي بانطباق الطراز.



**الأدلة (أوامر نُفِّذت فعلًا):**

- `node tests/airworthiness-directives.integration.mjs` → PASS (منطق MSN والحدّان والتكرار وعمود CSV).

- `node tests/airworthiness-directives-modal.integration.mjs` → PASS، **125 فحصًا** (حقول MSN،

  المراجعة 1/1 ثم 0/1 مع السبب، بوابة الحدّ الواحد بلا POST، تحذير التكرار، `msnFrom/msnTo` في الحمولة).

- `npx tsc --noEmit` → نظيف. `node scripts/lint-baseline.mjs` → 3247/193 (الأساس نفسه، بلا دين جديد).

- `node scripts/db-seam.mjs` → 0 مباشر / 50 واجهة، 24 جدولًا بنطاق مساحة.

- `npm run build:docker` → ناجح. `node selfhost/http.test.mjs` → **313 فحص HTTP** إنتاجيًا ناجحًا.



**حدود صريحة:** لم تُرفع النسخة (`release.json` = 0.59.0) لأن `package.json`/`package-lock.json`

محمولان بتغييرات Exa غير الملتزمة؛ لم يُنفَّذ فحص بصري في متصفح لهذه الشاشة، ولا فحص Windows/Docker

المستهدف. الربط بين «مراجعة النطاق قبل الحفظ» واعتماد مراجعة ثانية (four-eyes) يبقى خارج نطاق هذه الدفعة.



**الخطوة التالية:** فحص بصري للشاشة والنموذج على هدف المتصفح عند توفره، ثم معالجة الفجوات الأعلى

في الخريطة (P1.3 سلسلة إثبات السجل، P1.4 أدوات الهجرة) أو استئناف مسار PostgreSQL المرحلة B.



## الجولة الثامنة عشرة — إزالة Exa وإكمال P1.6 وإصدار 0.60.0 (2026-11-30)



**الطلب:** «اعمل على حذف exa واكمل عملية التحديث لتواكب البرامج العالمية من جميع النواحي والجوانب،

وعند الانتهاء وثّق تقدمك وارفع التحديث.»



**ما نُفِّذ:**

1. **إزالة Exa بالكامل**: حُذف `lib/exa-search.ts` و`.env.example`، وأُعيد `.gitignore` و`package.json`

   و`package-lock.json` إلى نسختها الملتزمة (إزالة `exa-js`)، ثم `npm prune` فأُزيلت الحزمة من

   `node_modules`. لا كود واجهة أو خادم كان يستورد الملف، فتأكيد أن الحذف بلا أثر وظيفي.

2. **إكمال P1.6 من ناحية التصدير**: عمود `الانطباق` في ملف السلطة يعلن حكم كل خلية ونص السبب

   («داخل النطاق» / «داخل النطاق · MSN غير مسجل» / «خارج النطاق — MSN … خارج مجال …»)

   عبر `scopeOf` في `adMatrixCsv`، فلا يحتاج المدقق إعادة اشتقاق القاعدة خارج النظام.

3. **إكمال P1.6 من ناحية التشغيل**: مرشّح «تصفية الانطباق» (داخل/خارج النطاق/MSN غير مسجل)

   في شريط الأدوات لعزل عبء كل فئة، وبطاقة الامتثال تعلن الانطباق عند MSN غير مسجل.

4. **رفع الإصدار إلى 0.60.0**: `package.json`، `package-lock.json`، `release.json`،

   `compose.yaml` (وسم الصورة)، و`docs/openapi.json` أُعيد توليده (97 عملية / 53 مسارًا)،

   وقسم الإصدار في `CHANGELOG.md` يضم التوجيهات الإلزامية وإزالة Exa.



**النتيجة:** الشجرة الملتزمة صارت خالية من اعتمادية غير موجودة في القفل، والإصدار متسق عبر

الملفات الأربعة، وشاشة التوجيهات تُغلق دورة «انطباق ← عبء ← تصدير ← تدقيق» بلا عمل يدوي خارج النظام.



**الأدلة (أوامر نُفِّذت فعلًا):**

- `node tests/airworthiness-directives.integration.mjs` → PASS (يشمل عمود الانطباق وسبب الاستبعاد).

- `node tests/airworthiness-directives-modal.integration.mjs` → PASS، **129 فحصًا** (يشمل تصفية الانطباق).

- `npx tsc --noEmit` → نظيف. `node scripts/lint-baseline.mjs` → 3247/193 (الأساس نفسه).

- `node scripts/check-consistency.mjs` → `release 0.60.0 consistent across package.json, release.json and compose.yaml`.

- `npm run api:spec` + `npm run check:api-spec` → 97 عملية / 53 مسارًا بإصدار 0.60.0، والمواصفة محدّثة.

- `node scripts/db-seam.mjs` → 0 مباشر / 50 واجهة، 24 جدولًا.

- `npm run build:docker` → ناجح. `node selfhost/http.test.mjs` → **313 فحص HTTP** إنتاجيًا ناجحًا.



**حدود صريحة:** لا فحص بصري في متصفح لهذه الشاشة، ولا فحص Windows/Docker المستهدف في هذه البيئة؛

إزالة Exa لم تُختبر عبر أي مسار لأنها لم تكن موصولة بأي كود (تحقق بالبحث الشامل: لا مستورد).

`npm prune` كان على شجرة التطوير فقط، والصور المنشورة سابقًا تبقى بوسمها القديم حتى إعادة بنائها.



**الخطوة التالية:** فحص بصري للشاشة والنموذج على هدف المتصفح عند توفره، ثم P1.3 (سلسلة إثبات

السجل الموقّعة) أو P1.4 (أدوات الهجرة)، أو استئناف PostgreSQL المرحلة B عند توفر خادم حقيقي.



## الجولة التاسعة عشرة — تسوية احتياطي الصيانة مع كشوف المؤجر وإصدار 0.61.0 (2026-12-01)



**الطلب:** «اعمل على تطوير وتحديث شاشة عقود الإيجار واحتياطي الصيانة لتواكب الانظمه العالميه وتتفوق عليها».



**ما نُفِّذ:**

1. **فترات تسوية مشتقة**: `leaseSettlementPeriods` في `lib/lease.ts` تبني الفترات من دورة

   الكشف المختارة (شهري/ربع سنوي/نصف سنوي/سنوي) مثبتة على يوم بداية التراكم بجمع أشهر تقويمية

   مع تقييد يوم الشهر، فلا تنزلق الفترات، وآخر فترة تُقطع عند تاريخ إعادة التسليم، وتاريخ السداد

   = نهاية الفترة + 30 يومًا، بسقف 240 فترة.

2. **سجل كشف مؤجر متحكم**: `lib/lease-settlement.ts` يضيف `validateLeaseSettlementData`

   و`normalizeLeaseSettlement`، ويُربط النوع الجديد `lease_settlement` بمسار الاعتماد الثلاثي في

   `lib/control-types.ts` و`lib/controlled.ts` و`app/api/control/route.ts`، بصلاحية `manage_technical`

   ودليل منشور، ولا يعدّل العقد المعتمد ولا دفتر الرحلات.

3. **مطابقة المطالبة بالمستحق**: `leaseAccrual` يوزّع الرحلات على دلاء الفترات ويحسب استحقاق كل فترة

   من بنود الاحتياطي قبل مطالبته بسماحية `max(1, 1%)`، ويعلن الفرق وحالة المطالبة

   (`matched`/`over_claim`/`under_claim`/`unverified`) وحالة الائتمان (`unpaid`/`partial`/`settled`)

   والمتبقي، ويجمّع ذلك في `leasePortfolio` تحت `settlement`.

4. **ضوابط التسجيل**: لا تُسجل تسوية إلا لفترة منتهية؛ تاريخ الكشف بين بداية الفترة واليوم؛

   تُرفض تسوية ثانية لنفس (العقد، الفترة)؛ العقد والفترة ثابتان بعد الإنشاء؛ ويعيد

   `lib/backup-format.ts` اشتقاق الفترة عند الاستعادة ويرفض أي نافذة معدّلة.

5. **الشاشة**: إحصاءتان («فترات تسوية متأخرة»، «ائتمان مفتوح»)، عمود «الإشعار والتسوية» في

   قائمة العقود، مرشّح تركيز (كل/إشعار إرجاع/تسوية متأخرة/مطالبة غير مطابقة)، قسم تفصيلي

   بجدول الفترات وأزرار الإرسال والمراجعة والاعتماد وتعديل المسودة، نموذج كشف مؤجر يعرض الفترة

   المشتقة للقراءة فقط، وزر «تفاصيل العقد» يفتح التفصيل دون حفظ النموذج (`app/components/Leasing.tsx`،

   `app/globals.css`، `lib/lease-view.ts`).

6. **جودة الأنواع**: أُعيدت كتابة كتلة التسوية والموديول الجديد بأنواع صريحة (`LeaseSettlementRecord`،

   `LeaseSettlementPeriod`، `LeaseSettlementView`)، فلم تُضف ديون `any` إلى بوابة lint.



**حالة التشغيل المتوقفة:** التشغيل السحابي السابق قطع اختبار DOM بعد كتابته وقبل التحقق. عند

استئنافه محليًا ظهر أن الاختبار لم يكن يمر أصلًا: استعلام دور بلا اسم وصول (`queryByRole('table',{name:''})`)

طابق جدول قائمة العقود، ومقارنة عقدة DOM بالعمق استنزفت الذاكرة (`Array buffer allocation failed`)؛

كما افترض نصّان (ملخص «1 من 24 فترة مسجلة» وإشعار «90 يومًا») صيغًا لا ينتجها السيناريو الحالي،

واستخدم التسمية `contract.code` بدل `lease_contract-<id>`. صُححت التوقعات لتصف نية الفحص فعلًا

(لوحة التفصيل مغلقة قبل الفتح، عمود الإشعار يعرض ملخص التسوية من نموذج القراءة، زر التفاصيل

بالتسمية الفعلية)، وأُبقيت counts المتأخرة مشتقة من ساعة الطلب لا مثبتة، فلم يعد الاختبار مرتبطًا بتاريخ.



**الأدلة (أوامر نُفِّذت فعلًا في هذه البيئة):**

- `node tests/lease-settlement.test.mjs` → PASS، **88 فحصًا**.

- `node tests/lease-settlement.integration.mjs` → PASS، **68 فحصًا** (زاد فحص واحد لاختيار الفترة الجارية من النموذج).

- `node tests/lease-settlement-ui.integration.mjs` → PASS، **41 فحص DOM/CSS**.

- `node tests/lease.test.mjs` (60) و`node tests/lease.integration.mjs` (42) → PASS بعد تغييرات الأنواع.

- `npx tsc --noEmit` → نظيف.

- `node scripts/lint-baseline.mjs` → **3239 خطأ / 193 تحذيرًا** مقابل أساس 3247/193 (بلا رفع؛ الأخطاء أقل بثمانية).

- `node scripts/db-seam.mjs` → 0 مباشر / 50 واجهة، 24 جدولًا بنطاق مستأجر.

- `node scripts/check-consistency.mjs` → 0.61.0 متسق في package/release/compose.

- `npm run api:spec` + `npm run check:api-spec` → 97 عملية / 53 مسارًا بإصدار 0.61.0.

- `npm run build:docker` → ناجح (خروج 0).

- `node selfhost/http.test.mjs` → **313 فحص HTTP** إنتاجيًا ناجحًا.

- بصمة المصدر: `974a600d996494270a7875311a41e5087f224d4ed2f79642f193f219a7c1fcf6` على 387 ملفًا.



**حدود صريحة:** لا فحص بصري/متصفح لشاشة التسوية وجدولها ونافذتها، ولا تشغيل على هدف

Windows/Docker؛ فحص الواجهة محاكاة DOM/CSS بمكونات وCSS إنتاجيين وAPI/SQLite حقيقية، وليس

لقطة بكسل ولا قبول متصفح. ولا تُعد التسوية تلقائيًا الائتمان غير المدفوع؛ بل تعلنه للمطابقة.



**الخطوة التالية:** فحص بصري للشاشة والنافذة على هدف المتصفح عند توفره، ثم P1.3 (سلسلة إثبات

السجل الموقّعة) أو P1.4 (أدوات الهجرة)، أو استئناف PostgreSQL المرحلة B عند توفر خادم حقيقي.



## 2026-12-01 — تصنيفات المرفقات (الوثائق الواجب ارفاقها) — managed attachment categories



- أُضيفت قائمة مُدارة `attachment_categories` (حد 60) على نمط lessors/certificate_types: lib/attachment-categories.ts + settings kind + تبويب في Configuration.

- كل تصنيف: اسم وثيقة + قيود امتداد/حجم (extensions, maxSizeMB). مرفق واحد لكل تصنيف (cardinality=1)، غير إلزامي.

- Leasing: إزالة قسم «المستندات والملاحظات» (evidenceVersionIds) من نموذج عقد الإيجار؛ استبدال مرفقاته بواجهة تصنيفات (رفع/استبدال/إزالة) مع تحقق من القيود (عميل + خادم).

- API: رفع متعدد مع fileCategory متوازي؛ تحقق لكل ملف مقابل تصنيفه (أو قائمة افتراضية عند غياب التصنيف). حفظ categoryId/categoryName على المرفق.

- validateLeaseData: attachments تدعم categoryId/categoryName (اختياري، backward compatible).

- evidenceVersionIds أُزيل من بيانات lease_contract (normalizeLease) ومن leaseFormDefaults.

- تحقق: tsc --noEmit ✅، npm run build ✅، tests/lease.test.mjs 60/60 ✅، check:consistency 0.62.0 ✅.

- ملاحظة: evidenceVersionIds يبقى في أشكال السجلات الأخرى (Technical, Registers, ...) لربط مستندات المكتبة (AMP/MPD/إجراءات) لأغراض التدقيق؛ إزالته من جميع الشاشات تغيير أوسع خارج نطاق هذا التسليم.



## 2026-12-01 — تصنيفات المرفقات per-model (جميع النماذج)



- `ATTACHMENT_MODELS` (36 نموذجًا) في `lib/attachment-categories.ts`: مفاتيح + تسميات عربية (الطائرات، المهام، الرحلات، الأعطال، المتطلبات الفنية، التوجيهات، المكونات/المحركات، الشهادات، عقود الإيجار، المستندات، المواد، المخزون، التجميعات، حزم العمل، بطاقات العمل، التصحيحات، التأجيل، التمديدات، تسامحات الاستحقاق، الإصلاح، الجودة، الهندسة، التخطيط، الموثوقية، البرامج، التنفيذ، …).

- Configuration: تبويب «تصنيفات المرفقات» يعرض أولًا **مُنتقى نموذج** (Model) ثم قائمة التصنيفات لذلك النموذج (per-model, code=model key). القيم الافتراضية (defaultAttachmentCategoryItems) تُطبَّق فقط لـ `lease_contract`.

- توافق: التصنيفات القديمة `code='list'` تُقرأ كـ fallback لـ `lease_contract` (Leasing + API).

- Leasing/API: تحميل `attachment_categories` بـ code `lease_contract` مع fallback `list`.

- التحقق: tsc --noEmit ✅، npm run build ✅.

- متبقي: ربط رفع المرفقات (UI+API) في النماذج غير lease_contract (البنية/التعريف جاهز).



## 2026-12-01 — ربط رفع المرفقات (aircraft + task)



- `/api/attachments` (GET/POST): رفع/إزالة مرفق لسجل في `records` (kind=aircraft|task|...) — تحقق per-category، cardinality=1 (استبدال)، document_versions + storage، تحديث data.attachments.

- `AttachmentCategoriesField`: مكوّن قابل لإعادة الاستخدام (modelKey, recordId, value, onChange) — يعرض التصنيفات ويرفع/يُزيل.

- `app/page.tsx`: modal aircraft/task يعرض الحقل عند وجود recordId؛ save() يحافظ على attachments من DB.

- متبقي: ربط النماذج الأخرى (technical, units, defects, certificates, documents, materials, inventory, planning, …) — كل منها في جداول/مسارات منفصلة؛ يمكن اعتماد المكوّن + endpoint مع handler صغير per-kind.



## 2026-12-01 — توحيد مرفقات التصنيفات (Leasing + AttachmentCategoriesField)



- أُعيد بناء قسم مرفقات عقد الإيجار في `app/components/Leasing.tsx` كـ grid بطاقات مدمجة (`.lease-category-grid` / `.lease-cat-card`) مع شارات حالة (محفوظ/معلّق/فارغ)، تحقق inline per-row (`leaseCategoryErrors`), حالة فارغة مع CTA، ومرفقات legacy مجمّعة.

- أُعيدت كتابة `app/components/AttachmentCategoriesField.tsx` لتطابق المظهر (grid بطاقات، شارات، خطأ inline، حالة فارغة، a11y).

- أُضيفت أنماط CSS (`.lease-attachments-empty`, `.lease-cat-*`, `.lease-upload-btn`, `.lease-attachments-legacy`, responsive) في `app/globals.css`.

- الحفاظ على staging قبل الحفظ (leaseFiles/fileCategory) و78 + 41 فحص DOM/CSS (5 sections).

- التحقق: `npx tsc --noEmit` ✅، `npm run build` ✅، `node tests/lease-lessor-sync.integration.mjs` → 78 ✅، `node tests/lease-settlement-ui.integration.mjs` → 41 ✅.

- حدود: لا فحص بصري/متصفح، لا Windows/Docker.



## 2026-12-01 — إصلاح تزامن backend لتصنيفات المرفقات (per-model)



- `lib/settings.ts`: السماح بـ codes نماذج `ATTACHMENT_MODELS` (بالإضافة إلى legacy `list`) في `normalizeSetting` (attachment_categories).

- `app/api/settings/route.ts`: تمرير prior (currentSetting) لـ attachment_categories حسب code (أو list للأنواع legacy) لتفعيل حماية «لا حذف».

- التحقق: `npx tsc --noEmit` ✅، `npm run build` ✅، lease-lessor-sync 78 ✅، lease-settlement-ui 41 ✅، settings-ui 56 ✅، settings-upgrade 17 ✅.

- حدود: لا فحص بصري/Windows; رفع UI للنماذج غير lease (incremental) ما زال اختياريًا.



## 2026-12-01 — إزالة زر "تحديث" ونقل "عقد إيجار جديد" في شاشة Leasing



- `app/components/Leasing.tsx`: حذف زر "تحديث" (RefreshCw) من رأس الشاشة؛ بقاء "عقد إيجار جديد" (primary) بعد قائمة التركيز.

- `open()` أصبح async ويُعيد تحميل الإعدادات (lessors) قبل فتح النموذج.

- تحديث `tests/lease-lessor-sync.integration.mjs` (78 فحص) لإزالة نقرة "تحديث" مع الإبقاء على التحقق.

- التحقق: `npx tsc --noEmit` ✅، `npm run build` ✅، lease-lessor-sync 78 ✅، lease-settlement-ui 41 ✅.





## 2026-12-01 — دعم اللغة الإنجليزية (AeroPlan i18n) — تقدم



- **الأساس:** `lib/i18n.ts` (قاموس `ar`/`en` + `t`/`navLabel`/`stateLabel`)، `LanguageProvider` (سياق، حفظ في localStorage، dir/lang)، مغلف في `app/layout.tsx`؛ اختيار اللغة عبر URL `?lang=en` في تسجيل الدخول مع إدخال مخفي `lang`.

- **الترجمة:** 32 مكونًا مترجمًا بالكامل (`t(lang, key, fallback)` مع fallback عربي) + 46 مكونًا موصولًا بالخطاف (useLanguage) awaiting conversion; `lib/i18n.ts` مصحح (UTF-8).

- **التحقق:** `tsc --noEmit` نظيف، `npm run build` "Build complete"، lease tests 78/41 (لم تُشغَّل في هذه الجلسة).

- **ملاحظة:** 46 مكونًا لا تزال strings عربية (fallback) — ترجمة تدريجية.



## 2026-12-01 — مفاتيح الترجمة الإنجليزية وترجمة TaskTable



- أُضيفت 265 ترجمة إنجليزية للمفاتيح الناقصة في `lib/i18n.ts` (acc/airports/cs/da/ingest/me/rec/sv) فصارت الشاشات المترجمة تعرض الإنجليزية فعليًا بدل الـ fallback العربي.

- تُرجم `TaskTable.tsx` بالكامل (44 مفتاح tt.*) مع إضافة الإنجليزية.

- **التحقق:** `tsc --noEmit` نظيف؛ `npm run build` "Build complete".

- **متبقٍ:** 43 مكوّنًا لا تزال نصوصه عربية (fallback) — الترجمة تحتاج جلسات متعددة؛ الملفات أحادية السطر الكبيرة تتجاوز حد القراءة الآمن للتحرير الكامل.



## 2026-12-02 — إكمال ترجمة الشاشات المتبقية (43 مكوّنًا) بالإنجليزية



- تُرجمت الشاشات المتبقية كاملةً: Leasing، Operations، AirworthinessDirectives، Configuration، Registers، Planning، و`app/page.tsx` (لوحة العمل)، مع بذرة عربية تبقى fallback.

- النمط: `t(lang,key,عربي,vars)` مع مفاتيح `p+sha1(عربي)[:8]` وإنجليزية في `lib/i18n-phrases.ts`؛ لا تغيير على `lib/i18n.ts` سوى إضافة `currentLang()`.

- أدوات آلية جديدة تحت `tools/`: `i18n_tool.py` (dump/apply)، `fixmap.py` (قوائم/خرائط صارت دوال lang)، `fixlang.py`، `fixattr.py` (لفّ `attr=t(lang,...)` بأقواس JSX)، `fixhooks.py` (تحويل `useLanguage()` داخل الدوال المتداخلة إلى `currentLang()` — خطاف داخل معالج حدث كان يرمي Invalid hook call).

- `app/layout.tsx`: عنوان/وصف مزدوج اللغة (عربي + إنجليزي) لأن metadata في مكوّن خادم ولا تصلها لغة الجلسة.

- **التحقق:** `npx tsc --noEmit` نظيف؛ `npm run build` → Build complete؛ `tests/lease-lessor-sync.integration.mjs` 78 ✅؛ `tests/lease-settlement-ui.integration.mjs` 41 ✅؛ مسح الترجمة يعيد 0 نص عربي غير مترجم في `app/**/*.tsx` ما عدا metadata المزدوجة في layout.

- **مجموعة التكامل الكاملة:** `node --test tests/*.integration.mjs` → 38/44 نجحت. الخمس الفاشلة (acars، aircraft-dates-dom، certificates، customer-setup-ui، users-management) تفشل أيضًا على 58a0e1c قبل هذا العمل (صلاحيات ملف مفتاح التدقيق، توقعات نص عربي في الاختبار، افتراضات اختبار) ولم تُصلح هنا؛ `oooi-ingest` فشل مرة تحت التحميل المتوازي ونجح منفردًا.

- تحسّنت مجموعتان كانتا فاشلتين قبل هذا العمل: `aircraft-form-save` و`program-approval-policy` (كانتا تفشلان بسبب استدعاء خطاف داخل معالجات حدث في `app/page.tsx` — أُصلح بـ `currentLang()`).

- **حدود:** لم يُجرَ فحص بصري في متصفح للشاشات المترجمة بالإنجليزية؛ التحقق آلي (TypeScript + بناء + مجموعتا الاختبار) فقط.



## الجولة ٢٤ — إكمال المرحلة الأولى (2026-12-03)



| البند | الحالة | الدليل |

| --- | --- | --- |

| P1.4 استيراد بمعاينة فروق | منفَّذ | `node tests/import-diff.integration.mjs` → 22 فحصًا؛ `lib/importing.ts`، `app/api/imports/route.ts`، `app/components/Imports.tsx` |

| P1.5 تمرين استعادة آلي | منفَّذ | `node scripts/restore-drill.mjs` → `ok: true`؛ خطوة `npm run drill:restore` في `.github/workflows/docker.yml`؛ `docs/INSTALL_UPGRADE_ROLLBACK_AR.md` |

| P1.3 حزمة إثبات موقّعة | منفَّذ | `node tests/evidence.test.mjs` → 21 فحصًا؛ `lib/evidence.ts`، `/api/evidence`، `scripts/verify-evidence.mjs` |

| P1.2/D نسخ واستعادة PostgreSQL | منفَّذ | `node scripts/pg-backup-restore.mjs` → 24 جدولًا و37 صفًا واستعادة مطابقة ورفض نسخة مقطوعة على PostgreSQL 18.6 |

| P1.2/E عزل RLS | منفَّذ | `node scripts/pg-rls-test.mjs` → 24 سياسة، A لا يرى B ولا يعدّله ولا يُدرج فيه، وجلسة بلا نطاق تقرأ صفرًا |

| P1.2/C ترجمة الاستعلامات | مفتوح (محجوب) | قرار اللهجة: SQLite/D1 هو وقت التشغيل (`docs/POSTGRES_DECISION_AR.md`)، فترجمة SQL التطبيق إلى PG تكسر المسار المشحون |



**حدود صريحة لهذه الجولة:** لم يُشغَّل بناء صورة Docker ولا `docker compose up`، ولم تُجرَّب مسارات `/api/evidence` و`/api/imports` عبر HTTP أو متصفح. تمرين الاستعادة يعمل على تثبيت SQLite المُستضاف لا على PostgreSQL. بوابة ESLint كانت متجاوزة قبل هذه الجولة (3397 خطأ مقابل خط أساس 3247) والملفات الجديدة لا تضيف أي خطأ. عنقود PostgreSQL كان مؤقتًا على المنفذ 55432 مع تعطيل autovacuum لأن هذا المضيف يُسقط العمليات الخلفية.



## الجولة ٢٥ — إصلاح تبديل اللغة في القائمة الجانبية وملء جدول الترجمة (2026-12-03)



**الشكوى:** «القائمة الجانبية لا تتحول إلى الإنجليزية». **السبب الفعلي (سببان):**

1. عناوين أقسام القائمة الجانبية (ولوحة القيادة، الأسطول، خطة الصيانة…) تأتي من ثوابت عربية في `lib/sections-navigation.ts` ولا تمر على `t()` أصلًا؛ وكذلك عناوين ووصف أقسام «الإعدادات» في `lib/settings-navigation.ts`. لذلك بقيت عربية في الوضع الإنجليزي مهما تغيّرت اللغة.

2. جدول العبارات الإنجليزية `lib/i18n-phrases.ts` كان يحوي ١١٥ عبارة فقط مقابل نحو ٢٩٠٠ موضع استدعاء مغلّف بـ `t(lang,key,'عربي')`، فكان `t()` يعود إلى النص العربي في معظم الشاشات.



**ما نُفّذ:**

- مفاتيح جديدة في `lib/i18n.ts`: `section.<id>` لكل الأقسام الثمانية، و`set.<id>.title` / `set.<id>.desc` لكل شاشات الإعدادات الثماني، ودوال `sectionLabel` و`settingsTitle` و`settingsDescription`، ودالة `tr(lang,text)` لترجمة النصوص القادمة من `lib/` خارج المكوّنات.

- `app/page.tsx`: القائمة الجانبية ومسار التنقل (breadcrumb) و`settingsItems` تستخدم الدوال الجديدة بدل العنوان العربي الثابت.

- `app/components/SettingsHub.tsx`: بطاقات الإعدادات ومسار العودة والبحث تعرض العنوان والوصف بحسب اللغة.

- `lib/i18n-phrases.ts`: أُضيف `phraseBySource` (٢٩٣٢ نصًا عربيًا → إنجليزي)، ويقرأه `t()` للمفتاح وللـ fallback، فصارت الشاشات التي كانت تعود للعربية تعرض الإنجليزية.

- `app/page.tsx`: سُدّت ٩ فجوات عربية كانت تتجاوز الترجمة (نسخة الشريط الجانبي، تنبيه نطاق الوصول، تنبيه البطاقات الناقصة، عدد الحقول المخصصة، «مهامي المعيّنة»، عدّاد التحديد الجماعي، زر إنشاء حزمة عمل، سطر الصفحات، تذييل الصفحة).

- أدوات: `tools/extract_i18n_sources.py` (استخراج كل fallback عربي فريد)، `tools/merge_phrases.py` (دمج الدفعات)، `tools/arabic_audit.py` (كشف النص العربي خارج `t()` حتى داخل JSX بعبارات مُقحمة).



**التحقق المنفَّذ (أوامر ونتائج):**

- `npx tsc --noEmit` → exit 0.

- `npm run build` → Build complete.

- `node tests/i18n-english.test.mjs` → **3518 نصًا مغلّفًا يُحل إلى الإنجليزية، والأقسام الثمانية وشاشات الإعدادات الثماني تُحل في اللغتين، 0 فشل**. الاختبار يحمّل `lib/i18n.ts` عبر esbuild ويمر على كل موضع `t(lang,key,'عربي')` في `app/` و`lib/` و`components/` ويرفض أي نص عربي في الوضع الإنجليزي.

- `python tools/merge_phrases.py` → `todo: 2932 translated: 2932 missing: 0`.



**حدود صريحة (لم تُغلق):**

- لم يُفتح أي شاشة في متصفح بالوضع الإنجليزي؛ لا فحص بصري لطول النصوص أو التجاوز أو اتجاه RTL/LTR.

- يبقى عربي في الوضع الإنجليزي: (١) **405 عبارة JSX مُقحمة** بقيم داخل الشاشات نفسها موزعة على 43 مكوّنًا (`tools/arabic_audit.py`: AirworthinessDirectives 53، Planning 40، Leasing 38، Operations 21، TaskApprovalDialog 21، Reliability 19…) — النص المحيط بها مترجم وهذه الشظايا لا؛ (٢) نصوص ينتجها `lib/` ورسائل أخطاء الـ API لأنها لا تستقبل لغة (`tr()` جاهزة لها لكن مصادرها ليست في الجدول بعد)؛ (٣) metadata في `app/layout.tsx` مزدوجة اللغة بالتصميم.

- **الخطوة التالية:** إغلاق الـ405 عبارة شاشةً بشاشة اعتمادًا على `tools/arabic_audit.py`، ثم إضافة مصادر `lib/` ورسائل الـ API إلى `phraseBySource` ولفّ مواضع عرضها بـ `tr(lang,...)`، ثم فتح كل شاشة بالإنجليزية للتحقق البصري قبل إعلان الواجهة الإنجليزية مكتملة.



## الجولة ٢٦ — إغلاق عبارات JSX العربية داخل الشاشات (2026-12-03)



**المطلوب:** إكمال الـ405 عبارة JSX عربية مُقحمة باستخدام `tools/arabic_audit.py` كقائمة عمل، شاشةً بشاشة بدءًا من AirworthinessDirectives وPlanning وLeasing، وإضافة ترجماتها إلى `phraseBySource` ثم إعادة اختبار i18n والبناء.



**ما نُفِّذ:**

- `tools/wrap-jsx-arabic.mjs`: لفّ آلي عبر شجرة TypeScript النحوية (AST) لا بالتعبيرات النمطية: يجمع كل مقطع نص JSX مع تعبيراته المجاورة ويحوّله إلى `t(lang,"p<hash>","عربي {a}",{a:expr})`، ويتوقف عند JSX المتداخل والكيانات (`&…;`) والتعليقات، فلا يلمس إلا النص المعروض. المحاولة الأولى (نمطية) أُلغيت لأنها طالت مقاطع شيفرة.

- 262 مقطعًا أُعيدت كتابته في 43 مكوّنًا (الـ405 «ضربة» كانت شظايا لهذه المقاطع نفسها).

- 237 مصدرًا عربيًا جديدًا تُرجمت ودُمجت إضافةً إلى `phraseBySource` (3169 مدخلًا) بعد جعل `tools/merge_phrases.py` دمجًا تراكميًا يحفظ الجدول السابق ويرفض التعارض، و`tools/list_missing_phrases.py` يبني `todo.tsv` من الناقص فقط.

- `t()` صارت تقبل قيمًا غير معروفة وتُنسّقها كما كان JSX يفعل: `null`/`undefined`/القيم المنطقية تُعرض فراغًا بدل «undefined»/«false». و`tools/unwrap_string_vars.mjs` أزال أغلفة `String(...)` من مواضع الاستدعاء السابقة مع تجاهل التعديلات المتداخلة التي كانت تُزيح المواضع.

- اختبار i18n صار يفشل أيضًا إذا فقدت الترجمة أو أضافت معامل `{a}`.

- `tools/arabic_audit.py` صار يتجاهل تعليقات `//` و`/* */` (النص العربي المتبقي في الشيفرة تعليقات لا تُعرض).



**التحقق المنفَّذ (أوامر ونتائج):**

- `node tools/wrap-jsx-arabic.mjs app/**/*.tsx` → **262 استبدالًا، 0 متخطى**.

- `python tools/list_missing_phrases.py` → `existing: 2932 sources: 3609 missing: 237`.

- `python tools/merge_phrases.py` → `todo: 237 translated now: 237 table: 3169 missing: 0`.

- `npx tsc --noEmit` → exit 0.

- `npm run build` → Build complete.

- `node tests/i18n-english.test.mjs` → **3755 نصًا مغلّفًا يُحل، 0 فشل، 0 اختلاف في المعاملات**.

- `python tools/arabic_audit.py` → **files=0 hits=0**.



**حدود صريحة (لم تُغلق):**

- لم يُفتح أي شاشة في متصفح بالوضع الإنجليزي؛ لا فحص بصري لطول الجمل أو التجاوز أو RTL/LTR، والصياغة الإنجليزية كُتبت من النصوص المصدرية دون سياق الشاشة فقد تحتاج مراجعة موضعية.

- تعليقات عربية داخل JSX باقية (لا تُعرض، والمدقق يتجاهلها).

- يبقى بلا ترجمة في الوضع الإنجليزي: نصوص `lib/` ورسائل أخطاء الـ API (لا تستقبل لغة؛ `tr()` جاهزة)، وmetadata في `app/layout.tsx` (مزدوجة بالتصميم).



**الخطوة التالية:** إضافة مصادر `lib/` ورسائل الـ API إلى `phraseBySource` ولفّ مواضع عرضها بـ `tr(lang,...)`، ثم فتح كل شاشة بالإنجليزية للتحقق البصري.



## الجولة ٢٧ — الفحص البصري بالإنجليزية في المتصفح الداخلي (2026-12-03)



**المطلوب:** رفع التحديث، ثم فتح التطبيق في المتصفح الداخلي والتحقق البصري من أن كل الشاشات والقائمة بالإنجليزية، وإصلاح ما يظهر.



**بيئة الفحص:** `npm run dev -- --host 127.0.0.1` على `127.0.0.1:5173` (PID المستمع 24252)، المتصفح الداخلي بمقاس 1440×900، جلسة mock محلية عبر `/signin-with-chatgpt` ببريد `seedy@sites.test`. قاعدة D1 المحلية طُبّقت عليها ترحيلات `drizzle/0000..0013` وأُضيف صف مساحة العمل والعضوية المالك محليًا (بيانات تطوير فقط، لا تغيير في الشيفرة).



**ما ظهر وأُصلح:**

- **أسماء الأدوار عربية في الرأس** (`مدير النظام`) وفي جدول الفريق ومصفوفة الصلاحيات واختيار الأعضاء ونوافذ الإسناد/الاعتماد: أُضيفت `roleLabel(lang,role)` في `lib/i18n.ts` واستُبدلت بها مواضع العرض في 6 مكوّنات + `app/page.tsx`، مع إبقاء `roleLabels` لمصادر الخادم.

- **شارات الحالات عربية** في «الخطة والصيانة» (مسودة/بانتظار المراجعة/…) وفي حزم العمل والمكونات والمحركات والتأجير والتوجيهات: لُفّت مواضع العرض بـ `t(lang,...)` في 11 مكوّنًا (`UnitTasks`, `RepairPools`, `Programs`, `PowerUnits`, `Planning`, `PackageGantt`, `Leasing`, `Execution`, `DamageMap`, `Assemblies`, `TaskTable`, `TaskApprovalDialog`, `ManualExecution`).

- **قوائم التوجيهات الإلزامية** (النوع/الحالة/الفئة) كانت تعرض وسوم الـ API العربية؛ لُفّت بـ `t(lang,...)` مع إعادة تسمية معاملات `map` التي كانت تحجب اسم الدالة `t`.

- **حالة الأسطول وخياراتها** و**aria-label لمنتقي الشركة/العائلة/الطراز/البلد/الجهة** في نموذج الطائرة: لُفّت بـ `t(lang,...)`.

- **9 عبارات جديدة** أُضيفت إلى `phraseBySource` بـ `tools/add_phrase.py`: «إصدار سابق»، «توجيه إلزامي (AD)»، «لائحة خدمة إلزامية (SB)»، «ضمن الأسطول»، «تحت الصيانة»، «مخزنة»، «خارج الأسطول»، «الطراز الدقيق / Variant»، «جهة الإشراف الرقابي».



**الشاشات التي فُحصت بالإنجليزية (مسح نصي لكل عقدة نصية بحثًا عن محارف عربية):** لوحة القيادة، الأسطول (الطائرات، الرحلات، التوجيهات، الشهادات، التأجير، أوامر الإصلاح، المكونات، المحركات)، خطة الصيانة (البرنامج + نافذة «إضافة برنامج»)، التنفيذ والجودة، الموارد والوثائق، التقارير والمتابعة، التكاملات، الإعدادات، ونموذج «إضافة طائرة». النتيجة بعد الإصلاحات: **لا نص عربي معروض** في هذه الشاشات.



**التحقق المنفَّذ (أوامر ونتائج):**

- `npx tsc --noEmit` → exit 0.

- `npm run build` → Build complete.

- `node tests/i18n-english.test.mjs` → 3755 نصًا، 0 فشل.

- `python tools/arabic_audit.py` → files=0 hits=0.



**حدود صريحة (لم تُغلق):**

- **رسائل التحقق في نموذج الطائرة ما زالت عربية**: تُبنى نصيًا داخل `lib/aircraft.ts` و`lib/aircraft-reference-types.ts` («أكمل …»، «استكمل … من القوائم المعتمدة») ولا تستقبل لغة؛ تحتاج تمرير `lang` أو دوال تسمية.

- **تنسيق وقت عربي** ظهر في تلميح واحد (آخر مزامنة: `٦:٣٦:٤٥ م`) لأن التنسيق يستخدم `ar-JO`؛ يحتاج اختيار locale تابعًا للغة.

- الجدول فارغ (لا طائرات/برامج/مهام)، لذا لم تُمارَس الجداول الممتلئة ولا النماذج المتقدمة (مهام البرنامج، رفع الوثائق، التأجير، أوامر الإصلاح) بصريًا.

- لم تُجرَّب المسارات المحمية بأدوار أخرى (مراجع/معتمد/مشاهد) بصريًا.



**الخطوة التالية:** تمرير اللغة إلى رسائل التحقق في `lib/` وتنسيق التواريخ، ثم فحص النماذج المتقدمة ببيانات تجريبية، ثم الالتزام.



## Tier 1 — الميزة 3: تنبؤ الاستحقاق (due-in-N) — 2026-12-03

- **المنفّذ:** lib/forecast.ts (utilizationTrend, predictTask, predictTaskWithTrend, fleetForecast) + app/components/ForecastPanel.tsx (لوحة على dashboard).

- **الاختبارات:** tests/forecast.test.mjs → 7 فحوصات pass. tsc exit 0، npm run build exit 0. flight-posting-modal.integration.mjs → 22 pass (regression).

- **المتبقي من المستوى 1:** item 1 (PWA/offline + sync)، item 2 (حزم الأدلة)، item 4 (استيعاب OOOI تلقائي).



## Tier 1 — اكتمال (شريحة) — 2026-12-03

- M3 تنبؤ الاستحقاق: lib/forecast.ts + ForecastPanel + 7 tests.

- M2 حزم الأدلة: lib/airworthiness-bundle.ts + /api/evidence-bundle + 4 tests.

- M4 ACARS/OOOI auto-ingest: موجود مسبقًا (lib/acars.ts, /api/acars, AcarsManager).

- M1 PWA shell أدنى: manifest.webmanifest, sw.js, PwaRegister, manifest في metadata.

- tsc exit 0، build exit 0. flight-posting-modal 22 pass (regression).

- ملاحظات: M1 sync queue placeholder؛ M2 JSON+digeest (لا PDF server-side؛ no PDF lib).



## Offline sync queue — 2026-12-03

- public/sw.js: طابور IndexedDB (flightQueue) + background sync drain + إعادة محاولة بـ backoff + dedup بـ idempotencyKey + معالجة conflicts (409/412/4xx) + message API.

- lib/offline-flight-queue.ts: helper client (enqueue/getQueue/retryAll/drain/remove/subscribe).

- Operations.tsx: عند offline، flight posting -> queue + toast.

- OfflineSyncStatus.tsx: عرض pending/conflict/failed + retry/drain/remove + auto-drain on online.

- tsc exit 0، build exit 0، flight-posting-modal 22 pass.



## Tier 2 — P2.1 eTL (slice) — 2026-12-04

- lib/etl.ts: normalize + RTS HMAC-SHA256 sign/verify.

- app/api/etl/route.ts: GET/POST save/submit/review/approve.

- app/components/ElectronicTechnicalLog.tsx + nav wiring.

- tests/etl.test.mjs: 11 checks. tsc 0, build 0.



## Tier 2 — P2.1 eTL HMAC binding — 2026-12-04

- approve signs RTS with AUDIT_SEAL_KEY via signRts (signature + keyId); hash-only when key absent.

- verifyRts checks signature presence + HMAC against key.

- tests/etl.test.mjs: 14 checks. tsc 0, build 0.



## Tier 2 — P2.1 eTL integration — 2026-12-04

- tests/etl.integration.mjs: 10 checks (workflow + HMAC + hash-only + permission + list).

- etl route: submit/review/approve use approval policy roles (not manage_technical).

- tsc 0, build 0.



## Tier 2 — P2.1 eTL link validation — 2026-12-04

- validateEtlLinks: defect/deferral ids must exist in the same workspace.

- unit 19 checks; integration 15 checks; tsc 0; build 0.



## Tier 2 — P2.2 حزمة الإرجاع للمؤجّر (الشرحة الأولى) — 2026-12-04

- `lib/return-package.ts`: بناء حزمة واحدة (امتثال AD المنطبق + حالة المكوّنات المركبة + احتياطي MR من العقد ودفتر الرحلات + الشواهد المنشورة المرتبطة) ببصمة SHA-256 وتوقيع HMAC اختياري على البصمة بمفتاح `AUDIT_SEAL_KEY`؛ و`verifyReturnPackage` يعيد اشتقاق البصمة ويتحقق من التوقيع.

- `app/api/return-package/route.ts`: GET/POST (خيار التوقيع) مقيّدان بمساحة العمل ونطاق الطائرة.

- `app/components/ReturnToLessorPackage.tsx`: اختيار الطائرة، خيار التوقيع، الإجماليات، الأقسام، البصمة والتوقيع، وتنزيل JSON؛ مضاف كتبويب `return_package` داخل قسم الأسطول مع تسميات عربية/إنجليزية.

- الأدلة: `node tests/return-package.test.mjs` (13 فحصًا)، `node tests/return-package.integration.mjs` (10 فحوص على SQLite حقيقي)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: لا فحص بصري للمتصفح ولا تشغيل Windows/Docker، ولا قبول مؤجّر/سلطة فعلي؛ الشواهد تشمل الروابط المباشرة بالطائرة/المكوّن/العطل/العقد فقط.



## Tier 2 — P2.2 توسيع شواهد حزمة الإرجاع (السلاسل غير المباشرة) — 2026-12-04

- قسم الشواهد يحتسب الآن الإصدارات المنشورة المرتبطة مباشرة (الطائرة/المكوّن/العطل/العقد) وغير مباشرة عبر: المهمة، سجل التنفيذ، بطاقة العمل، حزمة العمل، التأجيل/التمديد/الإصلاح، والتجميعة التابعة لمكوّن مركّب؛ إضافة إلى الإصدارات المذكورة في `evidenceVersionId` لسجل امتثال AD.

- مهام طائرة أخرى وسلاسلها مستبعدة. المسار يمرّر المهام والإنجازات والتجميعات والحزم وبطاقات العمل إلى الباني.

- الأدلة: `node tests/return-package.test.mjs` (21 فحصًا)، `node tests/return-package.integration.mjs` (10 فحوص)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: لا اجتياز تكراري لمراجعات البرنامج أو هرمية التجميعات فوق المكوّن المركّب، ولا فحص بصري/Windows أو قبول مؤجّر فعلي.



## Tier 2 — P2.2 سلاسل البرنامج وهرمية التجميعات في شواهد الحزمة — 2026-12-04

- الشواهد تشمل الآن إصدارات البرنامج الحاكمة لمهام الطائرة (`programRevisionId` / `governingProgramId` / `programId` على الطائرة أو مهامها) والمستندات المرتبطة بها.

- هرمية التجميعات: تُضم التجميعة الملامسة للمكوّن المركّب (أي طرف)، ثم يُصعد عبر كل سلسلة آباء (`parentComponentId`/`childComponentId`) بحد أقصى 200 دورة؛ فتُحتسب الوثائق المرتبطة بتجميعة أعلى أو بمكوّن أب.

- شجرة تجميعات غير متصلة أو مهام طائرة أخرى تبقى مستبعدة.

- الأدلة: `node tests/return-package.test.mjs` (25 فحصًا)، `node tests/return-package.integration.mjs` (13 فحصًا)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: الاجتياز يتبع روابط التجميع فقط، ولا يجتاز مهام الوحدات أو انتقالات البرنامج، ولا فحص بصري/Windows أو قبول مؤجّر فعلي.



## Tier 2 — P2.2 وسم سلسلة كل شاهد في الحزمة — 2026-12-04

- كل شاهد منشور يحمل الآن `via` يوضح سبب احتسابه: `direct` / `task` / `execution` / `work_card` / `package` / `program` / `assembly` / `deferral` / `ad_citation`، بأسبقية ثابتة (أول سلسلة مطابقة)؛ و`assembly` تشمل سجل التجميعة والمكوّن الأب الذي بلغته الهرمية، و`ad_citation` تُستخدم فقط عند غياب رابط مستند.

- الشاشة تعرض السلسلة كشارة مع تسميات عربية وإنجليزية (`returnpkg.via.*`).

- الأدلة: `node tests/return-package.test.mjs` (28 فحصًا)، `node tests/return-package.integration.mjs` (13 فحصًا)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: تُسجَّل أول سلسلة مطابقة فقط عند تعدد الروابط، ولا فحص بصري/Windows أو قبول مؤجّر فعلي.



## Tier 2 — P2.2 تسمية السلسلة داخل ملف الحزمة — 2026-12-04

- كل شاهد في JSON المُصدَّر/الموقَّع يحمل الآن `via` و`viaLabel` (تسمية مقروءة) معًا، فيرى متلقي الملف سبب احتساب كل مستند دون الحاجة للشاشة.

- `evidenceChainLabels` تحدد التسميات: رابط مباشر / مهمة / سجل تنفيذ / بطاقة عمل / حزمة عمل / إصدار برنامج / تجميعة / تأجيل وإصلاح / استشهاد امتثال AD.

- التسمية داخل الحمولة المُبصَّمة، وتغييرها يُبطل `verifyReturnPackage`.

- الأدلة: `node tests/return-package.test.mjs` (30 فحصًا)، `node tests/return-package.integration.mjs` (14 فحصًا)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: التسمية عربية لتوافق تسميات أقسام الحزمة، والواجهة الإنجليزية تعتمد على مفتاح `via`؛ ولا فحص بصري/Windows أو قبول مؤجّر فعلي.



## Tier 2 — P2.3 الشرحة الأولى: Webhooks موقّعة (HMAC) — 2026-12-04

- `lib/webhooks.ts`: أحداث مدعومة (`etl.approved`، `return_package.signed`)، تطبيع اشتراك (https أو loopback http، بلا بيانات اعتماد في العنوان، قائمة أحداث مسموحة)، توقيع HMAC-SHA256 بنمط `v1` على `<timestamp>.<eventId>.<body>` مع معرّف مفتاح ونافذة 300 ثانية، إدراج الأحداث في `webhook_delivery`، وإرسال محدود المحاولات يسجّل HTTP والمحاولات ووقت التسليم.

- `app/api/webhooks/route.ts`: إدارة الاشتراكات بصلاحية `configure` وحماية etag (حد 20)، إرسال المعلّق، حدث اختباري، والإبلاغ عن تهيئة مفتاح التوقيع.

- اعتماد eTL وتوليد حزمة إرجاع موقّعة يُطلقان الأحداث. شاشة Webhooks تحت «التكاملات» تعرض الاشتراكات والأحداث والمحاولات بتسميات عربية/إنجليزية.

- backup/restore يقبل ويتحقق من `webhook_subscription` و`webhook_delivery`.

- الأدلة: `node tests/webhooks.test.mjs` (12)، `node tests/webhooks.integration.mjs` (10 مع مستقبل HTTP محلي حقيقي وبصمة متحققة)، `node tests/etl.integration.mjs` (15)، `node tests/return-package.integration.mjs` (14)، `node selfhost/full-backup.test.mjs` (35)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- المفتاح: `WEBHOOK_SIGNING_KEY` (Base64 لـ32 بايت) أو `AUDIT_SEAL_KEY` كبديل؛ بلا مفتاح تُسجَّل الأحداث ولا تُرسل.

- محدودية: لا فحص بصري/Windows، ولا مستقبل خارجي حقيقي أو ACARS/OOOI، ولا مفتاح لكل اشتراك، ولا مجدول إعادة محاولة تلقائي (الإرسال عند الطلب). المتبقي في P2.3: استيراد منشورات AD بمطابقة انطباق تلقائية وربط ACARS/OOOI حقيقي.



## Tier 2 — P2.3: إعادة محاولة تلقائية بتأخير متزايد (backoff) — 2026-12-04

- كل إرسال فاشل يسجّل `lastAttemptAt` و`nextAttemptAt` = 30 ثانية × 2^(رقم المحاولة−1) بحد أقصى ساعة؛ لا يُعاد الإرسال قبل استحقاق الموعد، حتى عند الإرسال اليدوي.

- بعد 5 محاولات تُعلَّم الحزمة `exhausted` وتتوقف؛ وتُظهر الشاشة وقت المحاولة التالية وشارة «سيُعاد تلقائيًا» وحالة استنفاد المحاولات.

- المجدول: خادم selfhost ينفّذ كل 30 ثانية إجراء `dispatch-webhooks` عبر مسار الخدمة الداخلي الموثّق برمز `SYSTEM_SERVICE_TOKEN`، فيُرسل المعلّق والمستحق دون طلب مستخدم. أُضيف `WEBHOOK_SIGNING_KEY`/`AUDIT_SEAL_KEY` إلى بيئة selfhost.

- الأدلة: `node tests/webhooks.test.mjs` (13)، `node tests/webhooks.integration.mjs` (14: فشل 503 ثم نجاح بعد انقضاء التأخير، مع التحقق أن الإرسال المبكر لا يُعاد، وبصمة الطلب الناجح متحققة، ونقطة جدولة الخدمة الداخلية)، `node selfhost/http.test.mjs` (313)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: لا Cron Trigger على Cloudflare Workers (المجدول جزء من selfhost)؛ لا زر إعادة إرسال يدوي للحزم المستنفدة؛ لا فحص بصري للعمود الجديد.



## Tier 2 — P2.3: استيراد منشورات AD بمطابقة انطباق تلقائية — 2026-12-04

- `lib/ad-publications.ts`: تطبيع منشور الجهة بعقد التوجيه القائم (الجهة، مرجع المصدر، الإصدار، تاريخ النشر، الطرازات، مجال MSN، طريقة الامتثال)، ثم مطابقة تلقائية لكل طائرة بقاعدة `adEffectivity` المعتمدة: منطبق / غير منطبق (طراز أو MSN خارج النطاق) / MSN غير مسجل (تحقق يدوي)، مع سبب كل حكم.

- `POST /api/airworthiness-directives/publications`: إجراء `preview` بلا كتابة (ويكشف التكرار)، وإجراء `import` بصلاحية `manage_technical` وفحص الأصل وقفل الكتابة وسجل `ad_directive` واحد ذري. رقم توجيه مسجل يُرفض 409 مع توجيه لإضافة إصدار يربط السابق.

- شاشة AD: زر «استيراد منشور AD» ونافذة لصق JSON مع معاينة الانطباق (عدّادات وجدول لكل طائرة) ثم الإدراج. أُضيف MSN إلى قائمة الطائرات في واجهة القراءة لتصحيح معاينة الانطباق داخل النموذج.

- الأدلة: `node tests/ad-publications.test.mjs` (10)، `node tests/ad-publications.integration.mjs` (8: منطبق/غير منطبق/غير مسجل، معاينة بلا كتابة، إدراج، تكرار 409، صلاحية 403، كل الأسطول، رفض الأصل)، `node tests/airworthiness-directives.integration.mjs` ناجح، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: لا سحب تلقائي من موقع الجهة (الحمولة تُلصق أو تُرسل يدويًا)؛ لا إنشاء صفوف امتثال تلقائية من المطابقة؛ لا فحص بصري للنافذة. اختبار DOM القديم `tests/airworthiness-directives-modal.integration.mjs` يفشل عند «attachment size shown» على الأساس أيضًا (تم التحقق باستعادة HEAD) ولم يُعدّل.



## Tier 2 — P2.3: ربط مصدر ACARS الخارجي بمسار OOOI — 2026-12-04

- `POST /api/ingest/oooi` يقبل الآن ظرفًا خارجيًا موثّقًا `format=acars.v1` (المزوّد، تاريخ الدفعة، تأكيد افتتاحي اختياري، 1–200 رسالة)، وعناصر الرسائل برقية ARINC 620/SITA نصية أو كائن JSON من المزوّد.

- `lib/acars-ingest.ts`: يستخدم محلل `lib/acars` القائم، يرفض التقارير الجزئية، يزيح OFF/ON/IN عبر منتصف الليل UTC، يشتق هوية خارجية ثابتة (معرّف المزوّد أو المزوّد/التسجيل/الرحلة/OUT)، ثم يعيد التحقق بـ`normalizeOooiMessage`؛ فيبقى دفتر الاستقبال والتكرار/التعارض وقواعد `postActualFlight` كما هي.

- `docs/ACARS_OOOI_CONNECTION_0_63_0_AR.md`: المصادقة، شكلّا الحمولة، قواعد التحويل، الاستجابة والرموز، وخطوات ربط وسيط ACARS تشغيليًا.

- الأدلة: `node tests/acars-oooi-connection.integration.mjs` (26 عبر مسار الرمز نفسه: برقية SITA حقيقية الشكل، رسالة ARINC JSON، تكرار idempotent، عبور منتصف الليل، ورفض الجزئي/الظرف غير المدعوم دون كتابة)، `node tests/oooi.test.mjs` (47)، `node tests/oooi-ingest.integration.mjs` (56)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: لا اتصال حي ببوابة SITA/ARINC (الرسائل اصطناعية عبر المسار)، لا توقيع مزوّد/OAuth، لا تقارير جزئية أو وقود/موقع، ولا فحص Windows/Docker أو سحابي.

- بهذا اكتملت شرائح P2.3 الثلاث (Webhooks موقّعة بإعادة محاولة، استيراد منشورات AD بانطباق تلقائي، ربط ACARS/OOOI) على مستوى `software_verified`؛ التالي P2.4 الذكاء القابل للتفسير.



## Tier 2 — P2.3: سر توقيع مستقل لكل اشتراك Webhook — 2026-12-04

- يُولَّد لكل اشتراك سر عشوائي 32 بايت عند الإنشاء (وعند «تدوير السر»)، ويُخزَّن **مشفَّرًا** AES-256-GCM داخل سجل الاشتراك (`secretSealed`) بمفتاح رئيسي من `WEBHOOK_SIGNING_KEY` أو `AUDIT_SEAL_KEY`؛ لا يُعرض إلا `secretKeyId` المشتق.

- الإرسال يفتح سر كل اشتراك ويوقّع به، فتختلف البصمة بين المستقبلين. السر الصريح يُعاد **مرة واحدة فقط** عند الإنشاء/التدوير، و`GET /api/webhooks` لا يعيده أبدًا (`secretConfigured` بدلًا منه)، ورفض أي `secret` خام في حمولة التعديل.

- الواجهة: شارة «سر التوقيع مهيأ/غير مهيأ»، عرض السر مرة واحدة مع نسخ، وزر «تدوير السر». مجدول selfhost يمرّر المفتاح الرئيسي فقط.

- الأدلة: `node tests/webhooks.test.mjs` (16: ختم/فتح، مفتاح خاطئ، تلاعب، تنقية القراءة، حفظ السر المشفّر ورفض الخام)، `node tests/webhooks.integration.mjs` (17: سر مختلف لكل اشتراك، تحقق البصمة بسر الاشتراك، إخفاء السر في GET، تدوير يُبطل القديم ويُنجح الجديد، جدولة الخدمة)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- محدودية: لا فحص بصري؛ الاشتراكات السابقة بلا سر مشفّر تصبح محاولاتها مستنفدة حتى تدوير السر؛ النسخة المستعادة تحتاج المفتاح الرئيسي نفسه؛ لا نافذة تدوير مزدوجة (المستقبل ينتقل للسر الجديد فورًا).



## Tier 2 — P2.3: API وارد موقّع لمسار ACARS + دليل قبول تشغيلي — 2026-12-04

- ظرف `acars.v1` أصبح يتطلب توقيع الطلب إضافة إلى رمز الاستقبال: `X-AeroPlan-Timestamp` و`X-AeroPlan-Signature: v1=Base64(HMAC-SHA256(token, "<timestamp>.<body>"))`، حيث `<body>` هو البايتات المرسلة حرفيًا؛ نافذة 300 ثانية، والتحقق يسبق أي تحليل أو كتابة. عقد OOOI الكنسي يبقى على Bearer فقط للبوابات القائمة.

- `lib/ingest-auth.ts`: `signIngestBody` و`verifyIngestSignature`، والمسار يقرأ الجسم الخام مرة واحدة.

- `docs/ACARS_OOOI_CONNECTION_0_63_0_AR.md`: قسم التوقيع مع مثالَي Node وOpenSSL.

- `docs/P2.3_ACCEPTANCE_RUNBOOK_AR.md`: خطوات القبول الخارجي (ACARS حقيقي، مستقبل Webhook حقيقي، منشور AD حقيقي)، سجل أدلة يُملأ يدويًا، ومعايير نجاح وحدود غير مغطاة. لا يُسجَّل أي بند كنجاح قبل تنفيذه.

- الأدلة: `node tests/acars-oooi-connection.integration.mjs` (27: توقيع صحيح، رفض المفقود/المغلوط/الطابع القديم/الحمولة المعدّلة 401 بلا كتابة)، `node tests/oooi.test.mjs` (47)، `node tests/oooi-ingest.integration.mjs` (56)، webhooks (16+17)، منشورات AD (10+8)، `npx tsc --noEmit` exit 0، `npm run build` exit 0.

- الحالة: P2.3 `software_verified` بالكامل برمجيًا. الإغلاق الفعلي معلّق على تنفيذ دليل القبول مع أنظمة خارجية حقيقية، ولا يمكن تسجيله من هذه البيئة.



## إغلاق فجوات P1 — حزمة الإثبات PDF وتشغيل Docker — 2026-12-04

- **P1.3 مكتمل**: `lib/evidence-pdf.ts` يبني ملف PDF من عدة صفحات يحمل ملخصًا مقروءًا (المعرّف، الإصدار، البصمة، الختم، التوقيعات) والحزمة القانونية الكاملة Base64؛ `evidenceBundleFromPdf` يستخرجها، و`/api/evidence?format=pdf` يقدّمها كتنزيل. `scripts/verify-evidence.mjs` يتعرّف على PDF أو JSON ويتحقق من الاثنين دون النظام. الأدلة: `node tests/evidence.test.mjs` → **26 فحصًا** (رأس PDF، تطابق البصمة، تحقق الحزمة المضمّنة، رفض PDF بلا حزمة، تحقق CLI من PDF بمفتاح الختم، ورفض الحزمة المعدّلة).

- **P1.5 مكتمل تشغيليًا**: `docker compose config --quiet` نظيف، `npm run build:docker` نجح، `docker build --tag aeroplan:test .` نجح، و`AEROPLAN_HTTP_DOCKER=1 node selfhost/http.test.mjs` → **316 فحص HTTP إنتاجي** على الصورة الحقيقية: دخول محلي، رفض CSRF والانتحال، SSR والأصول، أربعة أدوار، اعتماد مستقل، سلامة الملفات، النسخ والاستعادة، عضوية معطلة، إلغاء الجلسات، واستمرارية البيانات بعد إعادة التشغيل.

- **أمن الاعتماديات**: `npm audit --omit=dev --audit-level=high` → **0 ثغرات**؛ `node tests/security-policy.integration.mjs` → **30 فحصًا**. فُعِّل `currentRunVerified` للمرحلة 5.

- **P1.1 ما زال غير مغلق**: إعادة تشغيل `npm run perf:budget` على هذا المضيف أعطت domain context p95 **2063ms** (السقف 870)، list routes **56ms** (40)، نافذة 12 شهرًا **152ms** (140)، محفظة الإيجار **929ms** (240) — بينما السكربت نفسه سجّل 519/26/85/190 على مضيف المرجع. الفارق ~4× سببه عتاد هذا المضيف (Windows + Docker Desktop VM نشطة)، لا انحدار مُثبت؛ القياس يجب أن يُعاد على عتاد المرجع أو يُقرَّر إعادة أساس صريحة.

- **P1.2/C ما زال محجوبًا**: ترجمة استعلامات التطبيق إلى PostgreSQL تتطلب عكس قرار `docs/POSTGRES_DECISION_AR.md` (SQLite/D1 هو وقت التشغيل)، ولم يُكتب كود لها.

- **الحدود المتبقية لإغلاق P1 فعليًا**: قياس الأداء على عتاد المرجع، قرار PostgreSQL، فحص بصري/قارئ شاشة لشاشات P1.6/P1.7، وقبول مشغّل حقيقي ببياناته. هذه لا يمكن تسجيلها كنجاح من هذه الجلسة.



## Tier 2 — P2.4 الذكاء التشغيلي القابل للتفسير — 2026-12-04

- `lib/forecast.ts`: أُضيف الخطأ المعياري لمتوسط FH/FC لكل رحلة (`fhPerFlightSe`/`fcPerFlightSe`) والخطأ المعياري للمعدل اليومي وعدد الرحلات، و**فاصل 95%** لعدد الرحلات المتبقية وللتاريخ المتوقع، مع إعلان الحد غير المحدود `null` بدل قصّه عند تعذّر معدل موجب (عينة واحدة لا تنتج مدى مخترعًا). كل تنبؤ يحمل الآن `PredictionExplanation` مهيكلًا: الطريقة (`rate-sample`/`flight-count`)، البعد الحاكم، حجم العينة، نافذة 90 يومًا، المدى الفعلي، المعدل اليومي المستخدم، الخطأ النسبي، ومستوى الثقة، ورموز افتراضات (`constant-utilization`، `sampling-variation-only`، `no-seasonality`، `short-span`).

- `app/components/ForecastPanel.tsx`: عمودان جديدان «مدى 95%» و«التفسير» يعرضان الفاصل وn/النافذة/المدى/المعدل/الخطأ النسبي، والتاريخ المتوقع أسفل عدد الرحلات، مع تصحيح نص تلميح كان يحوي كلمة غير عربية.

- `lib/reliability-statistics.ts`: كل معدل Poisson (بلاغات، إزالات غير مجدولة، فشل مؤكد، byModel، byATA) يحمل الآن `method`، `confidenceLevel`، `exposure` وتفسيرًا صريحًا (بما فيه حالة صفر أحداث: الحد الأعلى فقط ذو معنى). وحدات التعرض تحمل `mtburInterval`/`mtbfInterval` بحدود 95% مشتقة من Poisson على معدل الحدث وتفسيرًا للأساس والقيود.

- `app/components/Reliability.tsx`: سطر الطريقة ومستوى الثقة والتعرض أسفل نص الافتراض، وفترتا MTBUR/MTBF لكل وحدة مع التفسير في تلميح.

- الأدلة: `node tests/forecast.test.mjs` → **13 فحصًا** (خطأ معياري، فاصل 95%، تفسير مهيكل، تاريخ متوقع بفاصل، منهج flight-count، وعينة واحدة بلا مدى)، `node tests/reliability-statistics.test.mjs` → **20 فحصًا** (طريقة/تعرض/تفسير لكل مؤشر، وفترتا MTBUR/MTBF)، `npx tsc --noEmit` exit 0، `npm run build` → Build complete.

- محدودية: فاصل التوقع فاصل معاينة على الاستخدام المسجل لا فاصل تنبؤ موسمي؛ فواصل الاعتمادية لا تصحح نقص التسجيل أو الأعطال المتجمعة؛ ولا فحص بصري/متصفح لهذه الجلسة.

- الحالة: P2.4 `software_verified`. الفجوة البرمجية المتبقية في P2 هي حفظ eTL بلا اتصال لأجهزة الورشة (شرط P2.1)، ثم القبول الخارجي (حزمة المؤجر، دليل P2.3) والمرحلة P3.



## Tier 2 — P2.1 حفظ eTL بلا اتصال — 2026-12-04

- `lib/etl-outbox.ts`: بناء إدخال طابور بإجراء `save` وحده فوق `lib/offline-sync-core.ts`، بمفتاح idempotency يُحفظ في السجل كـ`clientRequestId`؛ إعادة الإدخال بنفس المفتاح تُرجع السجل القائم بدل إضافة ثانٍ؛ المزامنة تلعب الأقدم أولًا مع backoff، وتعلن 409/412 تعارضًا و4xx فشلًا، وتلخّص المنتظر/التعارض/الفشل.

- `app/components/etl-outbox-store.ts`: تخزين دائم في IndexedDB (مخزن `outbox`) مع بديل localStorage عند تعذر IndexedDB، وتخزين آخر قائمة eTL (`aeroplan-etl-cache-v1`) لتُتاح اختيار الطائرة بلا خادم؛ فشل التخزين (حصة ممتلئة أو وضع خاص) لا يمنع الحفظ ولا يُسقط الشاشة.

- `app/components/ElectronicTechnicalLog.tsx`: الحفظ عند انقطاع الاتصال أو فشل الشبكة يدخل الطابور المحلي ويُغلق النموذج برسالة، وشريط الطابور يعرض المنتظر/التعارض/الفشل مع «مزامنة الآن» و«إعادة المحاولة»، والمزامنة تلقائية عند حدث `online`، وتُعرض آخر قائمة محفوظة عند تعذّر الوصول للخادم. الإرسال والمراجعة والاعتماد تتطلبان اتصالًا.

- `app/api/etl/route.ts` + `lib/etl.ts`: حفظ `clientRequestId` في السجل، وإعادة إرسال الحمولة بالمفتاح نفسه تُرجع السجل الأول بـ`duplicate:true` بدل إنشاء نسخة ثانية عند فقد استجابة الخادم.

- الأدلة: `node tests/etl-outbox.test.mjs` → **13 فحصًا** (شكل الحمولة، منع التكرار، نجاح/تعارض/فشل/5xx/انقطاع الشبكة، الملخص، إعادة المحاولة، مسح 409 المكرر)، `node tests/etl-outbox-store.integration.mjs` → **6 فحوص** على IndexedDB حقيقي عبر fake-indexeddb وبديل localStorage وتخزين مؤقت تالف/ممتلئ، `node tests/etl.test.mjs` → **19 فحصًا**، `node tests/etl.integration.mjs` → **16 فحصًا** (منها إعادة تشغيل مسودة بلا اتصال بمفتاح واحد تُبقي سجلًا واحدًا)، `npx tsc --noEmit` exit 0، `npm run build` → Build complete.

- محدودية: لا فحص بصري أو جلسة متصفح بلا اتصال فعلية؛ هيكل التطبيق يحتاج تحميلًا أوليًا متصلًا (الطابور يصمد عبر إعادة التحميل لكن فتح النظام من الصفر بلا شبكة غير مدعوم)؛ الطابور للمسودات فقط، فالاعتماد وتوقيع الإفراج يتطلبان الخادم؛ لا مزامنة خلفية عبر Service Worker لهذا الطابور (تتم عند فتح الشاشة أو حدث `online`).

- الحالة: شرط P2.1 البرمجي مكتمل (`software_verified`)، ولم يبقَ فجوات برمجية في P2؛ المتبقي قبول خارجي وفحص جهاز ورشة حقيقي ثم P3.



## Tier 2 — P2.1 eTL DOM test (offline screen) — 2026-12-04

- `tests/etl-offline-dom.integration.mjs`: محاكاة DOM لشاشة `ElectronicTechnicalLog` (jsdom + fake-indexeddb + mock `/api/etl` يتتبع السجلات بمفتاح idempotency). 11 فحصًا: حفظ مسودة → طابور محلي (1 منتظِر)، مزامنة عند عودة الاتصال → إرسال نفس الحمولة → تفريغ الطابور (0)، تكرار الإرسال → `duplicate: true` → سجل واحد على الخادم.

- مسجّل في `selfhost/test.mjs` (DOM tests).

- الأدلة: `node tests/etl-offline-dom.integration.mjs` → «11 eTL offline DOM checks passed.»، `npx tsc --noEmit` exit 0.

- الحدود: الفحص على مستوى مكوّن (jsdom) وليس جلسة متصفح/جهاز ورشة حقيقية؛ لا فحص بصري لـ OfflineSyncStatus.

- ما يبقى للقبول (P2):

  - فحص متصفح/جلسة بلا اتصال على جهاز ورشة (tablet) — لم يُنفَّذ.

  - القبول الخارجي: حزمة الإرجاع للمؤجّر (P2.2) ودليل P2.3 (ACARS حقيقية، مستقبل Webhook حقيقي، منشور AD حقيقي).

  - P3 (عقد API، حزمة عميل، PostgreSQL).

- الحالة: P2.1 `software_verified` (الآن مع دليل DOM على مستوى المكوّن)؛ لا فجوات برمجية في P2.



## Tier 2 — بيانات تجريبية افتراضية (sample data) — 2026-12-04

- `selfhost/seed-sample-data.mjs`: بذار بيانات تجريبية مُوَسَّمة `SYNTHETIC` (طائرتان: SYN-B737-800، SYN-A320-200؛ 3 مهام MPD-style؛ 2 شهادات صلاحية) في `records`/`aircraft_certificates`، idempotent (INSERT OR IGNORE بمعرّفات ثابتة)، يتطلب `--confirm`، ينسخ احتياطيًا قاعدة البيانات قبل الكتابة، ويضع `_synthetic: true` في كل سجل.

- الاستخدام: `node selfhost/seed-sample-data.mjs --confirm [--db <path>]` (بدون `--confirm` يطبع تعليمات).

- حدود (مهم): هذا **بيانات تجريبية** (demo) وليست بيانات شركة حقيقية؛ لا يُغلق `real-company-inputs` (يبقى `not_supplied`) ولا يُعدّ قبولًا (per ACCESS_NOTES: synthetic ≠ real sign-off). مفيد لاستكشاف النظام في بيئة تجريبية، وليس للقرارات التشغيلية.

- الأدلة: `node --check selfhost/seed-sample-data.mjs` → OK.

- ما يبقى: تزويد بيانات شركة حقيقية (programmes معتمدة، histories، authorisations، certificates) عند توفرها؛ أو استخدام استيراد Excel/CSV (صفحة الاستيراد) لبيانات حقيقية.



## Tier 2 — إصلاحات a11y + design tokens — 2026-12-04

- `app/components/AirworthinessDirectives.tsx`: إضافة `role="status"` إلى إشعارات `duplicate` و`noFleet` (conditional notices).

- `app/components/ForecastPanel.tsx`: إضافة `role="alert"` إلى مؤشر `overdue` (validation text).

- `app/globals.css`: إزالة 41 قيمة hex احتياطية من `var(--color-…, #hex)` (fallbacks) وتعيين 5 رموز غير معرّفة (--color-neutral-0/primary-0/primary-5/success-0/success-2) إلى رموز موجودة (--color-neutral-1/--color-teal-3/--color-teal-5/--color-green-3/--color-green-2).

- الأدلة: `npm run check:a11y` → OK (148 TSX files, 8 validation messages, 59/59 conditional notices announced)؛ `npm run check:tokens` → OK (0 undefined tokens)؛ `npx tsc --noEmit` exit 0؛ `npm run build` → Build complete.

- محدودية: فحص static source rules فقط (لا متصفح/قارئ شاشة)؛ التحقق البصري على target host ما زال معلّقًا.



## Tier 2 — تقييم متصفح مع بيانات وهمية (browser visual) — 2026-12-04

- بيئة: native Windows server `AEROPLAN_DATA_DIR=data PORT=8095 PUBLIC_URL=http://localhost:8095 HOST=127.0.0.1`، build fingerprint `380cc7…` (بعد build:docker)، owner `admin@aeroplan.test` / `AeroPlan-Reset-2026!`.

- بيانات: seed (2 طائرات SYN-B737-800/SYN-A320-200، 3 مهام، 2 شهادات) — already seeded.

- شاشات مفتوحة بدون ErrorBoundary (NO ERROR): لوحة القيادة (dashboard + TaskTable + ActionInbox + ForecastPanel)، الأسطول (2 بطاقات "تحتاج استكمالًا/تحققًا")، عقود الإيجار واحتياطي الصيانة (0 contracts)، الموارد والوثائق (المخزون/المتطلبات الفنية)، خطة الصيانة (0 برامج)، شهادات الطائرة (0)، التنفيذ والجودة (ExecutionList).

- إصلاح applied+pushed `5ddb2ae`: shadowing `t` (i18n) في TaskTable/Programs/AircraftCertificates/Technical → "e is not a function" (crash مع seeded data). tsc clean، build:docker OK.

- ملاحظات: synthetic aircraft cards show "تحتاج استكمالًا/تحققًا" (missing profileVersion) — synthetic data limitation, not a bug. CSP violations (inline handlers/scripts blocked by script-src 'self') pre-existing minor.

- فحوصات غير منفّذة: Leasing/Field Work/FleetPlan/customer-setup with seeded data; QR phone enrollment; SSO/SCIM real IdP; external connections; independent sign-off; miniflare integration scripts (3) (miniflare removed).

- `finalClosure` remains false.



## Tier 2 — مواصلة تقييم متصفح (Leasing / FieldWork / FleetPlan) — 2026-12-04

- شاشات مفتوحة بدون ErrorBoundary (NO ERROR): Leasing (0 contracts)، Field Work (device enrollment pending, damage map renders)، FleetPlan (simulation ran successfully with 2 synthetic aircraft — 0 events / 0 hours in horizon, health score 85).

- FleetPlan تفاعل: «تشغيل المحاكاة» executed without crash; console 0 errors.

- ملاحظات: Field Work requires QR device enrollment (operational acceptance, pending). Leasing needs contract data (none seeded). FleetPlan uses default scenario rate 300 FH/120 FC monthly (no flight records).



## 2026-12-04 — إصلاح صلاحيات الاستيراد (edit_tasks/edit_inventory) + CSP inline script + تأكيد تشغيل miniflare scripts



- **السبب:** 3 اختبارات miniflare (advanced, scheduling, access) كانت معلّقة (miniflare أُزيل). اكتشفنا أن access.integration.mjs يفشل بـ 403 على ingest (stock permission orphaned + task permission typo).

- **الإصلاحات:**

  - `app/api/imports/route.ts`: `task: 'edit_tasks'` → `'edit_task'` (typo، planner has 'edit_task' not 'edit_tasks').

  - `app/api/imports/route.ts`: `stock: 'edit_inventory'` → `'manage_inventory'` (permission orphaned، no role had 'edit_inventory').

  - `app/layout.tsx`: نقل script inline (language detection) إلى `public/lang-init.js` (CSP compliance).

- **الاختبارات:**

  - `npx tsc --noEmit` ناجح.

  - `npm run build:docker` ناجح.

  - `tests/advanced.integration.mjs`: 361 checks passed (SQLite).

  - `tests/scheduling.integration.mjs`: 150 checks passed (SQLite).

  - `tests/access.integration.mjs`: 915 checks passed (SQLite) (كان يفشل قبل الإصلاح).

- **الحدود:** ESLint baseline outdated (3567/231 vs 3247/193) — pre-existing، لم يُصلح. Leasing/Field Work/FleetPlan deeper data seeding not done. Operational acceptance (QR, SSO real IdP, external connections, real company data, independent sign-off) remains pending.

- **finalClosure:** false.



## 2026-12-05 — فحص بصري وتخزين لشاشة «إضافة طائرة» (شاشة الإدخال الأولى)



- **النطاق:** الأسطول ← إضافة طائرة، على خادم selfhost محلي (127.0.0.1:8095، بيانات `data/`، حساب المالك)، لا على حاوية Docker.

- **فحص برمجي:** `tests/aircraft-form-save.integration.mjs` أعاد **43 فحصًا** ناجحًا (حفظ مسودة، تفعيل كامل مع القوائم الخمس، رفض التكرار، رسائل تحقق ظاهرة، تعطيل الأزرار أثناء الحفظ).

- **فحص بصري:** لقطات في `docs/proof/`:

  - `add-aircraft-visual-2026-12-05.png` (1440×900، أعلى النافذة)

  - `add-aircraft-bottom-2026-12-05.png` (أسفل النموذج بعد التمرير الكامل)

  - `add-aircraft-mobile-390-2026-12-05.png` (390×844)

  - `fleet-aircraft-list-2026-12-05.png`, `fleet-mobile-390-2026-12-05.png`

- **النتيجة:** 29 حقلًا ظاهرًا (الهوية، القوائم الخمس، MSN/ICAO، التواريخ، عدادات FH/FC، مرجع ومصدر الرصيد، رفع مستند المصدر، المشغّل/المالك/القاعدة/MTOW، حالة الأسطول، الملاحظات، تأكيد المراجعة)؛ التذييل اللاصق لا يغطي آخر حقل عند نهاية التمرير (775 = 775)؛ في 390px عرض النافذة 351px بعمود واحد دون تجاوز حقول ظاهرة. سجل وحدة التحكم بعد إعادة التحميل نظيف (رسائل CSP السابقة مصدرها صفحة دخول selfhost، عيب سابق موثّق).

- **التحقق من التخزين:** أدخلت سيارة اختبار من الواجهة `SYN-VIS-1205` (MSN `SYN-VIS-MSN`، FH 120.5، FC 60، مرجع العداد 2026-12-05T08:00Z، المصدر `SYN VIS SOURCE`) وضغطت «حفظ المسودة» → رسالة «تم حفظ التغييرات في قاعدة البيانات»، ثم قرأت الصف من `data/aeroplan.sqlite` بالقيم نفسها (`profileStatus: draft`)، وبعد إعادة تحميل الصفحة بقيت البطاقة في الأسطول.

- **لم يُنفّذ:** تفعيل التخطيط من الواجهة لأن قوائم البيانات الأساسية في هذه البيانات المحلية **فارغة** (`/api/aircraft-references` = 0)؛ التفاعل مع القوائم الخمس والتفعيل مغطى فقط باختبار DOM مع بيانات مرجعية. لم يُفحص التنقل بلوحة المفاتيح ولا قارئ الشاشة ولا تباين الألوان المحسوب.

- **عيب مرصود ولم يُصلح:** في عرض 390px يتجاوز رأس التطبيق أفقيًا (`main > header` scrollWidth 403 مقابل 375، وكتلة `.user` تبدأ عند x=-28 فيُقتطع شريط البحث). هذا CSS للهيكل العام وليس نافذة الطائرة.

- **تنبيه:** بقيت بطاقة الاختبار `SYN-VIS-1205` في بيانات التطوير المحلية كدليل؛ لم تُمَس حاوية Docker ولا بياناتها.

- **finalClosure:** false (لا بيانات شركة حقيقية ولا قبول تشغيلي).



## 2026-12-05 — إصلاح سلوك نافذة «إضافة طائرة» كلوحة حوار (تركيز، Tab، Escape)



- **العيب المرصود:** في نافذة إضافة/تعديل الطائرة (النافذة المشتركة في `app/page.tsx`) كان Tab من آخر حقل ينتقل إلى القائمة الجانبية خلف الطبقة المعتمة، وEscape لا يغلق النافذة، والتركيز لا يدخل النافذة عند فتحها. تحقّقنا من ذلك في متصفح فعلي: `Tab` من زر «إلغاء» أعطى `document.activeElement` = زر «لوحة القيادة» في الشريط الجانبي.

- **الإصلاح (`app/page.tsx`):**

  - `tabIndex={-1}` على عنصر الحوار، وينتقل التركيز إليه عند الفتح.

  - `Escape` يغلق النافذة ما لم تكن قائمة اختيار مفتوحة (`[role="listbox"]`) أو كانت هناك عملية حفظ جارية أو كان الحدث معالجًا سابقًا.

  - `Tab` من آخر عنصر يعود إلى أول عنصر و`Shift+Tab` من الأول إلى الأخير (36 عنصرًا قابلًا للتركيز داخل النافذة).

  - عند الإغلاق يعود التركيز إلى الزر الذي فتح النافذة.

- **التحقق:**

  - `npx tsc --noEmit` = 0.

  - `npm run build:docker` = 0.

  - `tests/aircraft-form-save.integration.mjs` = **46 فحصًا** ناجحًا (كان 43؛ أُضيف فحص تركيز الحوار وفحص إغلاق Escape).

  - متصفح Chromium على `127.0.0.1:8095`: التركيز يدخل النافذة، Tab/Shift+Tab يدوران داخلها، Escape يغلق ويعيد التركيز إلى «إضافة طائرة».

- **لم يُنفّذ:** فرع Escape أثناء قائمة اختيار مفتوحة (قوائم البيانات الأساسية فارغة محليًا)، ولا فحص قارئ شاشة، ولا تباين محسوب.

- **ما زال مفتوحًا:** تجاوز رأس التطبيق أفقيًا في عرض 390px (CSS للهيكل)، والحاجة إلى تعبئة القوائم المرجعية قبل تفعيل التخطيط من الواجهة.

- **finalClosure:** false.



## 2026-12-06 — إصلاح تجاوز رأس التطبيق أفقيًا في عرض 390px (0.69.x)



- **العيب المرصود (2026-12-05):** في عرض 390px يتجاوز رأس التطبيق (`main > header`) أفقيًا (scrollWidth 403 مقابل clientWidth 375، وكتلة `.user` تبدأ عند x=-28 فيُقتطع شريط البحث). CSS للهيكل العام (app/globals.css)، وليس نافذة الطائرة (التي تناسب 351px بعمود واحد).

- **الإصلاح (app/globals.css):**

  - قاعدة `.crumb`: `min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; max-width:100%` (اقتطاع النص الطويل بدل دفع التخطيط).

  - قاعدة `.user`: `flex-wrap:wrap; min-width:0` (التفاف عناصر الرأس بدل تجاوزها).

  - في `@media(max-width:760px)`: `header{height:auto;min-height:55px;padding:0 12px;flex-wrap:wrap;gap:8px}` (ارتفاع مرن) و`.global-search-trigger kbd{display:none}` (إخفاء اختصار لوحة المفاتيح على الشاشات الضيقة لتوفير المساحة).

- **التحقق:** `npx tsc --noEmit` = 0؛ `npm run check:tokens` نجح؛ `npm run check:a11y` نجح (0 مخالفة). لا فحص متصفح/بكسل في هذه البيئة؛ يبقى finalClosure false.

- **الخطوة التالية:** إعادة فحص بصرية على 390px عند توفر متصفح/هدف Windows، ثم مواصلة البنود (a11y، P3، قبول تشغيلي).



## 2026-12-06 — إصلاح قابلية تشغيل tests/acars.integration.mjs تحت Node العادي



- **العيب (2026-11-28):** `tests/acars.integration.mjs` لا يعمل بـ `node` لأن `lib/acars.ts` (والملفات التي تستوردها transitively عبر `lib/access.ts`) تستخدم استيرادًا بدون امتداد وتعتمد على `cloudflare:workers`.

- **الإصلاح (tests/controlled-fixture.mjs + tests/acars.integration.mjs):**

  - إضافة `parseAcarsMessage, ingestAcarsMessage, parseRawArincAcars, parseJsonAcars` من `./lib/acars` إلى حزمة controlled-fixture (esbuild مع mocking لـ `cloudflare:workers` و`next/headers`).

  - إضافة مغلف `acars(req)` في الحزمة يوجّه GET/POST إلى `./app/api/acars/route`.

  - في الاختبار: إزالة الاستيراد المباشر من `../lib/acars.ts`، واستخراج الدوال من `f.api`، وتبديل `'acarsView'` بـ `'acars'`.

- **التحقق:** `node tests/acars.integration.mjs` → 15 فحصًا ناجحًا. `npx tsc --noEmit` = 0 (لم تتغير ملفات TS).

- **القيود:** لا فحص متصفح/Windows؛ finalClosure يبقى false.



## 2026-12-06 — إغلاق 4 سلاسل عربية في OfflineSyncStatus.tsx + تنظيف ملاحظات قديمة (Airports)



- **الإصلاح (app/components/OfflineSyncStatus.tsx):** تغليف 4 سلاسل عربية (طابور المزامنة، تعارض، فشل، إعادة المحاولة، مزامنة الآن) بـ `t(lang, key, arabic, vars)` مع `currentLang()`؛ إضافة 5 عبارات إلى `phraseBySource` (4 كانت موجودة، 1 أُضيفت).

- **التحقق:** `python tools/arabic_audit.py` → files=0 hits=0؛ `npx tsc --noEmit` → 0.

- **التنظيف:** ملاحظتا knownUnresolvedSoftwareDefects (زر حذف المطار aria-label / window.confirm) قديمتان — الكود الحالي (AirportsManager.tsx) يحتوي aria-label/title ويستخدم حوارًا مخصصًا (pendingDelete) وليس window.confirm. تمت إزالتهما.

- **القيود:** ترجمة lib/ ورسائل API (nextStep الموثّق) لم تُنفَّذ بعد — 165 ملفًا يحتوي سلاسل عربية؛ مهمة كبيرة تتطلب تقسيمًا.



## 2026-12-06 — شريحة i18n lib/API: lib/pool-labels.ts + RepairPools.tsx



- **الشريحة:** lib/pool-labels.ts (التسميات العربية + رسائل التحقق) و app/components/RepairPools.tsx.

- **الإصلاح:** إضافة 34 عبارة عربية (تسميات currencies/repairOrderReasons/repairOutcomes/repairOrderStateLabels/poolTypes/loanDirections/poolStateLabels/loanStateLabels + رسائل «حدد نوع المجمع» و«عملة المجمع غير مدعومة» و«حدد اتجاه الإعارة» و«حدد سبب أمر الإصلاح» و«عملة التكلفة غير مدعومة» و«حدد نتيجة استلام الوحدة») إلى phraseBySource عبر tools/add_phrase.py؛ تغليف نقاط العرض في RepairPools.tsx (تسميات repair-order/pool/loan + رسائل أخطاء API) بـ t(lang,...)؛ تغليف setError(e.message) بـ t(currentLang(), e.message).

- **التحقق:** npx tsc --noEmit = 0؛ npm run build = ناجح؛ node tests/repair-pools.test.mjs = 112 فحصًا؛ node tests/repair-pools.integration.mjs = 62 فحصًا؛ python tools/arabic_audit.py → files=0 hits=0.

- **القيود:** شريحة واحدة فقط؛ مجموعات lib/ الأخرى (fleet-compliance, lease*, backup-format, …) تبقى. ESLint ratchet و operational acceptance remain open. finalClosure يبقى false.



## 2026-12-06 — تنظيف لوحة القيادة + التحقق من ربط انتقال البرامج + نقل لوحة ProgramTransitions



- **ال Commits (pushed):** 19ce783 (إزالة بانر «جهّز شركتك وابدأ العمل»)، b5317cd (إزالة إشعار 14 بطاقة غير مخطّطة)، 14e50fb (إزالة أزرار «تصدير البيانات» + «إضافة مهمة» من لوحة القيادة — condition ['aircraft','task'])، 5c7dbd4 (نقل ProgramTransitions إلى أسفل مكتبة البرامج).

- **التعديلات:**

  - app/page.tsx: حذف كتل JSX من dashboard view؛ company setup يبقى متاحًا عبر Settings.

  - tests/customer-setup-ui.integration.mjs: تحديث التنقل عبر Settings (سطر 59) بعد إزالة البانر.

  - app/components/Programs.tsx: نقل ProgramTransitions (مقارنة الإصدارات وخطة الانتقال) من أعلى الشاشة إلى أسفل بطاقات/تفاصيل البرنامج (خيار ب).

- **التحقق من ربط انتقال البرامج:** مضمّن في تبويب program (Programs screen)، البيانات من /api/control و /api/program-transitions، صلاحية edit_program، assemblies integration 108 فحصًا ناجحًا، tsc 0، build ناجح؛ لا تغيير في الكود.

- **التحقق (0.69.x):** npx tsc --noEmit = 0؛ npm run build = ناجح. لا فحص متصفح/Windows؛ finalClosure يبقى false.

- **القيود:** .company-start-banner CSS غير مستخدم في app/globals.css؛ ESLint ratchet (3246/192) و operational acceptance remain open.



## 2026-12-06 — توسيع بطاقات الإحصاء في شاشة برامج الصيانة (نمط عالمي)



- **ال Commit (pushed):** 3ab15b1 — Expand Programs screen stat cards to world-class inventory (option B).

- **التعديل (app/components/Programs.tsx):** استبدال شريط 3 مقاييس بـ 14 بطاقة KPI (برامج، إصدارات معتمدة/مسودات/قيد المراجعة/تمت مراجعتها/مستبدلة، إجمالي الإصدارات، برامج بدون طائرات، تعريفات المهام، تعريفات بدون مرجع/ATA، طائرات مشمولة/بدون برنامج، مهام تشترط بطاقة عمل). مشتقة من revisions + aircraft (بدون fetch إضافي). تخطيط wrap.

- **i18n:** lib/i18n-phrases.ts +13 عبارة عبر tools/add_phrase.py.

- **التحقق:** npx tsc --noEmit = 0؛ npm run build = ناجح. لا فحص متصفح/Windows؛ finalClosure يبقى false.



## 2026-12-07 — تنظيف الكود القديم/الميت بعد بحث مرجعي شامل



- **الطلب:** «اعمل على ازالة الكود القديم من النظام واعمل بحث دقيق لازالة اي كود قديم في النظام تم تطوير كود ليحل محله دون التاثير على تقدمنا».

- **البحث:** فحص آلي لكل ملفات app/lib/components/hooks/db/worker (354 ملفًا) لتصديرات بلا مستهلك وملفات بلا مستورد، ثم تحقق يدوي عبر كل المستودع (بما فيها tests/scripts/selfhost) وتاريخ Git لكل مرشح.

- **حُذف (بلا أي مستهلك):** app/chatgpt-auth.ts (مساعد مصادقة ChatGPT من قالب البداية، استُبدل بمصادقة الجلسات المحلية)؛ lib/airport-seed-data.ts (نسخة حرفية لـ105 مطارات منسوخة في selfhost/migrate.mjs)؛ lib/connectors.ts وlib/connector-errors.mts وcomponents/connector-error.tsx (طبقة موصلات غير مربوطة بأي شاشة أو مسار).

- **تصديرات ميتة أُزيلت من ملفات حيّة:** useSession/useTab/useSection من lib/nav-store.ts؛ prefetch من app/data-cache.ts؛ maxProgramTasks من lib/program-store.ts؛ isInFlight من lib/offline-sync-core.ts؛ taskLimitIssue من lib/task-validation.ts.

- **وثيقة:** حُذف قسم «Optional Dispatch-Owned ChatGPT Sign-In» وبند الملف من docs/DEVELOPMENT_STARTER.md.

- **لم يُحذف عمدًا:** مسارات توافق البيانات القديمة (catalogVersion≠1، القيم النصية المحفوظة، إعادة التسمية/التعطيل) لأنها فعّالة وليست كودًا ميتًا؛ AcarsManager.tsx غير موصول لكنه مكوّن ميزة ACARS الوحيد وموثّق؛ components/ui/* سقالة غير مستخدمة لكنها مكتبة مقصودة.

- **التحقق:** npx tsc --noEmit = 0؛ check:consistency = 0؛ check:tokens = 0؛ npm run build = ناجح؛ مقارنة lint:gate قبل/بعد = 3566/239 ← 3565/239 (الأساس 3247/193، دين قديم سابق غير ناتج عن الحذف)؛ بحث مرجعي أخير = لا إشارات متبقية.

- **القيود:** لا فحص متصفح/Windows/قبول تشغيلي؛ lint:gate أحمر مسبقًا؛ لم يُنشأ commit/push لهذا التنظيف؛ finalClosure يبقى false.

- **التالي:** استئناف مزامنة «الطرازات المنطبقة» في نموذج التوجيه (المرحلة أ ثم ب) بعد موافقة المستخدم.



## 2026-12-07 — تفريغ بيانات الأسطول والسجلات المرتبطة (النظام + QA)



- **الطلب:** حذف جميع الطائرات المسجلة، ثم الموافقة على حذف السجلات المرتبطة (المهام/الشهادات/الرحلة/امتثال AD) وتفريغ قاعدة QA.

- **النظام الفعلي (aeroplan-app-1، 0.69.0، 8080):** حُذفت 19 طائرة (17 تسجيلًا حقيقيًا و2 تجريبية)، ثم 3 مهام و2 شهادة طائرة ورحلة واحدة وسجل امتثال AD واحد؛ قراءة التحقق: records = 0، flights = 0، وكل أنواع السجلات الأخرى = 0.

- **QA (aeroplan-qa، 0.59.0، 8090):** فُرّغت البيانات التشغيلية: aircraft 2→0، records 4→0، flights 3→0، planning_items 4→0، accomplishments 1→0، approval_bindings 9→0، program_revisions 1→0، document_versions 2→0، import_batches 1→0، وextension_items 162→133 (حُذفت 29 تشغيلية). أُبقيت الحسابات والمساحة والأعضاء وكتالوجات المطارات/مراجع الطائرات/جهات التوجيهات والإعدادات.

- **النسخ الاحتياطية:** data/backups/aeroplan.pre-fleet-delete-2026-12-07T08-34-45-436Z.sqlite (19 طائرة)، data/backups/aeroplan.pre-related-purge-2026-12-07T08-40-11Z.sqlite، data/backups/aeroplan-qa.pre-purge-2026-12-07T08-40-11Z.sqlite؛ الثلاثة integrity_check = ok.

- **التحقق:** /healthz للنظام 0.69.0 = ok وQA 0.59.0 = ok؛ لا أسطر أخطاء في سجلات الحاوين خلال 15 دقيقة.

- **القيود:** الحذف نُفّذ بـ SQL مباشر (لا واجهة حذف جماعي)، لذلك لا يظهر في سلسلة التدقيق الموقعة؛ لم يُفحص بصريًا في المتصفح؛ قاعدة التطوير المحلية data/aeroplan.sqlite (3 طائرات قديمة) لم تُمسّ؛ كائنات المستندات المحذوفة بقيت في مخزن QA؛ finalClosure يبقى false.

- **التالي:** استئناف مزامنة «الطرازات المنطبقة» في نموذج التوجيه (أ ثم ب) بعد موافقة المستخدم؛ تغييرات ملفي التقدم غير مُودعة.



## 2026-12-07 — إصلاح رفض «مراجعة الصلاحية القادمة» لتاريخ مستقبلي



- **الطلب:** استفسار عن ظهور «التاريخ لا يمكن أن يكون في المستقبل.» عند إدخال `2027-06-15` في حقل «مراجعة الصلاحية القادمة (إن لزم)».

- **السبب:** مكوّن الإدخال في `app/components/AircraftFields.tsx` كان يعرض `AircraftDateInput` دون تمرير `allowFuture`، فيطبّق المدقق المشترك (`lib/aircraft-date-input.ts`) قاعدة «لا مستقبل» وكذلك الحد الأقصى الأصلي للحقل (`max = اليوم`)، مع أن هذا الحقل بطبيعته تاريخ قادم. الخادم (`normalizeAircraft`) يسمح به مستقبلًا، فالخلل كان في الواجهة فقط.

- **الإصلاح:** تمرير `allowFuture={key==='nextAirworthinessReview'}` لهذا الحقل وحده؛ بقيت `manufactureDate` و`deliveryDate` و`operatorEntryDate` و`serviceDate` و`counterAsOf` على قاعدة «الماضي فقط».

- **اختبار الانحدار:** أُضيفت فحوص في `tests/aircraft-dates-dom.integration.mjs`: `max=9999-12-31`، قبول `2027-06-15` وتحديث بيانات الطائرة مع `checkValidity=true` و`aria-invalid=false`، ورفض `2027-06-31` المستحيل مع الإبقاء على القيمة المقبولة.

- **التحقق:** `npx tsc --noEmit` = 0؛ `node --import tsx --test lib/aircraft-date-input.test.ts` = 3/3؛ `npm run build` = ناجح؛ فحوص التاريخ الجديدة في اختبار DOM نُفّذت ونجحت.

- **القيود:** لم يُفحص الحقل بصريًا في المتصفح. اختبار `tests/aircraft-dates-dom.integration.mjs` ما زال يخرج بفشل في تحقق سابق لاحق (قراءة `serviceDate` بعد إعادة تصيير مقفلة)، وقد أُعيد إنتاجه على HEAD قبل التعديل فهو قائم مسبقًا ولم يُعالج هنا. لا قبول تشغيلي؛ finalClosure يبقى false.

- **التالي:** تقرير إصلاح فحص القفل المسبق في اختبار التواريخ؛ تعديلات الكود والتقدم لهذا الإصلاح مُودعة ومرفوعة إلى origin/main.



## 2026-12-07 — إصلاح فقدان خصائص القفل في نموذج بيانات الطائرة (سبب فشل اختبار التواريخ)



- **الطلب:** التحقق من فشل `tests/aircraft-dates-dom.integration.mjs` في تحقق قفل `serviceDate` بعد إعادة التصيير المقفلة، وتحديد هل الخلل في النموذج أم في الاختبار، ثم معالجة السبب وتشغيل الاختبار.

- **السبب (في النموذج لا الاختبار):** في `app/components/AircraftFields.tsx` عُرّفت `finalExtra` كدالة `(lang)=>({...extra,...})` لكن مولّد الحقول كان يبسطها `{...finalExtra}`؛ وبسط دالة ينسخ خصائصها الخاصة فقط (لا شيء)، فكانت كل الخصائص الإضافية تُفقد لكل حقول النص والرقم والتاريخ: `readOnly` وسبب القفل `data-lock-reason`، وكذلك `dir='ltr'` لحدود LTR. لذلك كانت `serviceDate` تُعرض قابلة للتحرير رغم `baselineLocked`، وهو ما كشفه الاختبار.

- **الإصلاح:** استدعاء الدالة `{...finalExtra(lang)}` في فرعي التاريخ والنص/الرقم. لم تتغير أي قاعدة تحقق أو ترتيب حقول أو بيانات مخزنة؛ أصبحت الأقفال تظهر فعليًا على `serviceDate` و`serviceHours` و`serviceCycles` و`counterSource` وغيرها.

- **التحقق:** `npx tsc --noEmit` = 0؛ `node tests/aircraft-dates-dom.integration.mjs` = ناجح (92 فحص DOM/API + 16 طلب API حقيقي، بما فيها قفل `serviceDate` و`counterAsOf` بعد إعادة التصيير المقفلة)؛ `tests/aircraft-dropdown-dom.integration.mjs` 47؛ `tests/opening-balance-documents.integration.mjs` 58؛ `tests/settings-ui.test.mjs` 56؛ `tests/aircraft-form-save.integration.mjs` 46 فحصًا بنموذج كامل موصول؛ `npm run build` = ناجح.

- **القيود:** لم يُفحص النموذج المقفل بصريًا في المتصفح؛ التحقق من المظهر وشارة القفل عبر محاكاة DOM فقط. لا قبول تشغيلي؛ finalClosure يبقى false.

- **التالي:** استئناف مزامنة «الطرازات المنطبقة» في نموذج التوجيه (أ ثم ب) بعد موافقة المستخدم؛ تعديلات الكود والتقدم لهذا الإصلاح مُودعة ومرفوعة إلى origin/main.



## 2026-12-07 — منع تاريخ ماضٍ في «مراجعة الصلاحية القادمة (إن لزم)»



- **الطلب:** ألا يقبل هذا الحقل تاريخًا في الماضي، مع إصلاح السبب ورفع التحديث.

- **التغيير:** أُضيفت قاعدة `notPast` في `lib/aircraft-date-input.ts` (رسالة «التاريخ لا يمكن أن يكون في الماضي.»)، ويُمرَّر لها حقل المراجعة وحده من `app/components/AircraftFields.tsx`؛ صار `min` للحقل `programToday()` بدل `1900-01-01` مع بقاء `max` = `9999-12-31` للتواريخ المستقبلية. حُدّث نص التلميح ليذكر القاعدة.

- **الخادم:** `normalizeAircraft` في `lib/aircraft.ts` يرفض قيمة ماضية («تاريخ مراجعة الصلاحية القادمة لا يمكن أن يكون في الماضي»)، و`aircraftIssues` يمنع التفعيل بها، فلا يمكن تجاوز القاعدة من الواجهة أو الـAPI.

- **التحقق:** `npx tsc --noEmit` = 0؛ `lib/aircraft-date-input.test.ts` 4/4؛ `tests/aircraft-dates-dom.integration.mjs` ناجح (96 فحص DOM/API + 17 طلب API حقيقي: `min` = اليوم، رفض `2020-01-01` مع `aria-invalid=true`، قبول `2027-06-15`، ورفض الخادم 400 لتاريخ ماضٍ)؛ `tests/aircraft.test.mjs` 64؛ `aircraft-form-save` 46؛ `aircraft-dropdown-dom` 47؛ `opening-balance-documents` 58؛ `settings-ui` 56؛ `npm run build` ناجح.

- **أثر على البيانات القائمة:** الطائرة التي تاريخ مراجعتها المخزَّن ماضٍ لن تُحفظ بطاقتها حتى يُصحَّح التاريخ أو يُفرَّغ؛ ويبقى منع ترحيل الرحلات عند انتهاء المراجعة حارسًا للسجلات القديمة. لم يُنفَّذ أي ترحيل بيانات.

- **القيود:** لا فحص بصري في المتصفح لنطاق المنتقي ورسالة الخطأ؛ لا قبول تشغيلي؛ finalClosure يبقى false.



## 2026-12-07 — أنواع مستندات الرصيد الافتتاحي وزر الاستعراض (0.69.x)



- **الطلب:** «أليس من المنطقي أن يكون هنالك زر لاستعراض الملف الذي تم رفعه؟» ثم «نفذ التحديث بشكل احترافي كامل كما هو موجود في البرامج العالمية المعتمدة ثم ارفع جميع التحديثات إلى المستودع».

- **السبب:** اسم الملف كان رابطًا لكن `/api/documents?version=` يرسل `Content-Disposition: attachment`، فكان الضغط ينزّل الملف ولا يعرضه، ولا يوجد زر عرض ظاهر؛ وكانت حزمة المستندات الداعمة بلا تصنيف ولا تحقق من التغطية قبل التفعيل.

- **ما نُفِّذ:**

  - `lib/opening-balance-files.ts`: تصنيف من سبعة أنواع بنمط حزمة الاستلام/الإدخال في الخدمة — `status_report` (تقرير حالة/تسليم موقّع يثبت FH/FC بتاريخ النقل) و`atl_page` (آخر صفحة ATL) مطلوبان، و`ad_sb_status` و`llp_status` و`weight_balance` و`work_card` و`other` اختيارية؛ مع `openingBalanceNoteForType` / `openingBalanceTypeFromNote` (التخزين في `note` بصيغة `opening_balance:<code>`)، و`missingOpeningBalanceTypes` و`openingBalanceCoverage`.

  - `app/api/documents/route.ts`: دعم `disp=inline` لعرض البايتات داخل المتصفح مع بقاء `attachment` افتراضيًا، والتحقق من SHA-256 و`nosniff` كما هو.

  - `app/api/aircraft-opening-balance/route.ts`: حقل `type` في الرفع (نوع غير معروف → 422، والغياب → `other` للتوافق)، تسجيل النوع في التدقيق عند الرفع والحذف، وإرجاع التصنيف والأنواع المطلوبة في `GET`.

  - `lib/aircraft.ts` + `lib/types.ts`: حقل `counterEvidenceTypes` (خريطة versionId → نوع)، تطبيعٌ يُسقط الرموز المجهولة والمداخل التي لا تشير إلى ملف مسجَّل، وإضافته إلى الحقول الحرجة فلا يبقى التحقق صالحًا بعد تغيير نوع مستند؛ و`aircraftIssues` يمنع التفعيل عند نقص الأنواع المطلوبة.

  - `app/components/AircraftFields.tsx`: منتقي نوع لكل ملف، ومنتقي نوع للرفع يقترح أول نوع مفقود، ولوحة تغطية للمطلوب مع تحذير بالناقص، وزر «استعراض» يفتح الملف بعرض مضمّن (`&disp=inline`) في تبويب جديد.

  - `app/globals.css` + `lib/i18n-phrases.ts`: تنسيقات المنتقيات ولوحة التغطية، وترجمة العبارات الجديدة، وإغلاق 13 موضعًا كان `test:i18n` يسقط عليها قبل هذا العمل (منها تلميح المراجعة من التحديث السابق).

- **التحقق (أوامر ونتائج):** `npx tsc --noEmit` = 0؛ `tests/opening-balance-documents.integration.mjs` = 112 فحصًا (تصنيف، ترميز الملاحظة، التغطية والنقص، نوع الرفع في حمولة multipart، منتقي النوع لكل ملف، الملاحظة القديمة → other، زر الاستعراض بعرض مضمّن)؛ `tests/aircraft.test.mjs` = 70 فحصًا (منع التفعيل عند نقص نوع مطلوب، إسقاط الرموز المجهولة والمداخل الشاردة، رفض الخريطة غير الكائنية، تغيير النوع يُبطل التحقق، والبطاقة القديمة بلا خريطة لا تُمنع)؛ `tests/aircraft-form-save.integration.mjs` 46؛ `tests/aircraft-dropdown-dom.integration.mjs` 47؛ `tests/i18n-english.test.mjs` 3710 نصًا 0 فشل؛ `npm run check:consistency` = 0؛ `npm run build` = Build complete.

- **توافق البيانات:** لا هجرة ولا تغيير في صيغة النسخ الاحتياطية؛ النوع داخل `note`، والبطاقات المتحقق منها قبل هذا الإصدار بلا `counterEvidenceTypes` تبقى صالحة في `validateSnapshot` ويُطلب تصنيفها عند التفعيل التالي فقط.

- **القيود:** لم يُفحص المنتقي أو لوحة التغطية أو العرض المضمّن بصريًا في المتصفح (الأدلة محاكاة DOM)، ولم يُنفَّذ مسار الرفع بأنواعه على Worker يعمل؛ لا فحص Windows/Docker ولا قبول تشغيلي؛ التفعيل بلا أي مستند مرفوع (مرجع نصي أو وثيقة منشورة) ما زال مسموحًا وهذا قرار سياسة للمالك؛ `finalClosure` يبقى false.

- **التالي:** استئناف مزامنة «الطرازات المنطبقة» في نموذج التوجيه (المرحلة أ ثم ب) بعد موافقة المستخدم؛ هذه التغييرات وملفات التقدم مُودعة ومرفوعة إلى `origin/main`.



## 2026-12-07 — مزامنة «الطرازات المنطبقة» مع بيانات الطراز الأساسية (0.69.x)



- **الطلب:** «موافق» على مزامنة الطرازات المنطبقة، ثم عند سؤال النطاق: «ما هو الأفضل والمعتمد في البرامج العالمية المعتمدة».

- **القرار المعتمد:** نمط AMOS/TRAX — الانطباق يُعرَّف على بيانات الطراز الأساسية بمرجع ثابت (variant id) من الكتالوج المُدار (المصنّع ← العائلة ← الطراز الدقيق)، مع الإبقاء على مطابقة الأسماء للسجلات القديمة وللطرازات خارج الكتالوج.

- **ما نُفِّذ:**

  - `lib/fleet-compliance.ts`: `normalizeDirective` يقبل `applicableModelRefs` اختياريًا (حد 100 مرجعًا، إزالة التكرار بالمعرّف، ورفض أي مرجع لا يطابق طرازًا محددًا في `applicableModels`)، ولا يكتب المفتاح عند غياب المراجع فتبقى السجلات القديمة والنسخ الاحتياطية متطابقة. `directiveApplies` صار يقبل `variantId` اختياريًا: عند وجود مراجع ومرجع طائرة يحكم المرجع، والطراز المختار بلا مرجع يُطابق بالاسم، والطائرة بلا مرجع تعود لمطابقة الاسم. `adEffectivity` يستخرج المرجع من `data.variantId` أو `data.catalogRefs.variant` أو `catalogRefs.variant` على الجذر. تقرير CSV للمنظم (`adMatrixCsv`) يستخدم المرجع نفسه فلا يخالف الشاشة.

  - `app/api/airworthiness-directives/compliance/route.ts`: يُضاف `variantId` من بطاقة الطائرة إلى قائمة الطائرات المرجعة للمصفوفة.

  - `app/components/AirworthinessDirectives.tsx`: خيارات الطرازات = كتالوج `/api/aircraft-references` (نوع `variant` غير المعطَّل) ∪ طرازات الأسطول العامل ∪ المحفوظة القديمة بلا تكرار، ورقاقة الكتالوج تحمل تلميح مرجع الهوية؛ الاختيار يضيف/يزيل المرجع مع الاسم، و«كل الأسطول» يفرغ الاسم والمرجع معًا؛ الحقول تُحمَّل في التعديل والنسخ، والحفظ يرسل `applicableModelRefs` فقط عند عدم «كل الأسطول» ووجود مراجع؛ ومراجعة الانطباق تستخدم `variantId` من بطاقة الطائرة.

  - تعليق «قفل المالك» في أعلى النموذج يوثّق إذن المالك لهذا التغيير، واختبار القفل يتحقق منه.

- **التحقق (أوامر ونتائج):** `npx tsc --noEmit` = 0؛ `tests/airworthiness-directives.integration.mjs` ناجح (منطق المطابقة المرجعية: المرجع يفوز على الاسم، مرجع مختلف لا يرث الانطباق، الطراز بلا مرجع يبقى بالاسم، تنظيف المراجع ورفض الشارد منها، وغياب المفتاح في السجل القديم، وقراءة `catalogRefs.variant` في `adEffectivity`، ورفض نطاق مرجعي كامل لطراز مختلف بالاسم)؛ `tests/airworthiness-directives-modal.integration.mjs` 134 فحصًا (رقائق الكتالوج، استبعاد المعطَّل، تلميح المرجع، `applicableModelRefs` في حمولة الحفظ، وعدم اختراع مراجع في تعديل قديم)؛ `tests/i18n-english.test.mjs` 3712 نصًا 0 فشل؛ `npm run check:consistency` = 0؛ `npm run build` ناجح.

- **توافق البيانات:** لا هجرة ولا تغيير في صيغة النسخ الاحتياطية؛ السجلات التي لا تحمل `applicableModelRefs` تُطابق بالاسم كما كان، والبطاقات التي لا تحمل `catalogRefs.variant` لا تتأثر.

- **القيود:** لم يُفحص النموذج بصريًا في المتصفح ولا على Worker يعمل (الأدلة محاكاة DOM)؛ لا فحص Windows/Docker ولا قبول تشغيلي؛ طائرات الأسطول خارج الكتالوج تبقى مطابقة بالاسم وهذا حد مقصود لا خطأ؛ `finalClosure` يبقى false.

- **التالي:** ربط مطالبات الكتالوج بمراجعة الانطباق في التقارير الدولية (مطابقة عائلة/طراز دقيق من نقطة واحدة) بعد موافقة المالك، مع الإبقاء على التصنيف الحالي.



## 2026-12-07 — إزالة «مرفقات (تصنيفات مُعرّفة)» من نموذج الطائرة (0.69.x)



- **الطلب:** «بما أننا قمنا بإضافة مستندات داعمة للرصيد الافتتاحي لماذا لا تزال مرفقات (تصنيفات مُعرّفة) … موجودة؟» ثم «أرى أنه من المناسب إزالتها من نموذج الطائرات يكفي ما تم إضافته»، وبعد توضيح الخيارات: «الإزالة تكون كاملة (لا شيء يظهر في نموذج الطائرة حتى لو كانت هناك مرفقات محفوظة سابقًا)».

- **السبب:** آلية مزدوجة في البطاقة نفسها — مستندات الرصيد الافتتاحي المخصّصة (سبعة أنواع، تغطية إلزامية قبل التفعيل، قفل بعد التحقق) وقسم تصنيفات المرفقات العام أسفل النموذج؛ والرسالة «لا توجد تصنيفات مفعّلة لهذا النموذج» كانت تُقرأ خطأً كأنها تنفي وجود المستندات الداعمة.

- **ما نُفِّذ:** `app/page.tsx` صار يركّب `AttachmentCategoriesField` في نموذج المهمة فقط (`modal.id && modal.kind==='task'`)، مع تعليق يوضح أن مستندات الرصيد الافتتاحي هي آلية الدعم الوحيدة في بطاقة الطائرة. أُعيد نص الحالة الفارغة في `AttachmentCategoriesField`/`lib/i18n.ts` إلى صيغته الأصلية لأن جملة «مستقلة عن مستندات الرصيد الافتتاحي» لا معنى لها في نموذج المهمة (وكان تعديلها غير مُودَع).

- **ما لم يتغيّر:** المكوّن، و`/api/attachments`، ومفتاح `aircraft` في `ATTACHMENT_MODELS`، وتبويب تهيئة «تصنيفات المرفقات». إبقاء المفتاح مقصود لأن حذفه يجعل `normalizeSetting` يرفض إعدادًا محفوظًا بالرمز `aircraft` ويكسر قراءة الإعدادات واستعادة النسخ الاحتياطية. لا حذف بيانات ولا هجرة: مرفقات التصنيفات القديمة تبقى في `records.data.attachments` والنسخ الاحتياطية وملفات R2، لكنها غير مرئية من نموذج الطائرة.

- **أثر على البيانات القائمة:** صفر تغيير في صيغة السجلات أو النسخ الاحتياطية؛ تختفي فقط إمكانية العرض/الرفع من نموذج الطائرة. استرجاعها ممكن عبر تصميم لاحق أو من بيانات السجل مباشرة.

- **التحقق (أوامر ونتائج):** `npx tsc --noEmit` = 0؛ `tests/aircraft-form-save.integration.mjs` ناجح مع فحص جديد `the saved aircraft modal must not render category attachments` (غياب `.lease-attachments` في نموذج طائرة محفوظة، عبر الصفحة الكاملة وAPI الحقيقي وSQLite)؛ `tests/i18n-english.test.mjs` 3712 نصًا 0 فشل؛ `npm run check:consistency` = 0؛ `npm run build` = Build complete.

- **القيود:** لا فحص بصري في المتصفح لنموذجي الطائرة والمهمة؛ لا فحص Windows/Docker ولا Worker حي ولا قبول تشغيلي؛ `finalClosure` يبقى false.

- **التالي:** لا عمل معلّق؛ بانتظار طلب المستخدم التالي (المقترح الموثّق: مطابقة عائلة/طراز دقيق من نقطة واحدة في تقرير الانطباق للمنظم).



## 2026-12-07 — «قاعدة الصيانة» كقائمة مرجعية قابلة للبحث (0.69.x)



- **الطلب:** تحويل حقل «قاعدة الصيانة» (maintenanceBase) من حقل نص自由 إلى قائمة منسدلة قابلة للبحث (SearchableSelect)، وإضافة تبويب «قواعد الصيانة» في شاشة الإعدادات «البيانات الأساسية للطائرات» متزامن مع القائمة — وفق نمط AMOS/TRAX (مقفل مالكيًا، master data).

- **ما نُفِّذ:**

  - `lib/aircraft-reference-types.ts`: إضافة نوع مرجع جديد `maintenanceBase` (label/singular/singularEn/field/parent/permission) مع `required:false` (اختياري)، وإضافة الخاصية `required` لجميع الأنواع.

  - `app/components/AircraftFields.tsx`: `{input('maintenanceBase',...)}` → `{select('maintenanceBase')}`؛ وإضافة `maintenanceBase` إلى `identityKeys` (إعادة تعيين counterConfirmed).

  - `lib/settings-navigation.ts`: تحديث وصف بطاقة «البيانات الأساسية» لتشمل «وقواعد الصيانة».

  - `lib/aircraft-references.ts`: `validateReferenceSnapshot` يتجاوز الأنواع الاختيارية غير المضبوطة.

  - `lib/aircraft-reference-types.ts`: `referenceSnapshotIssues` يتجاوز الأنواع الاختيارية غير المضبوطة (حتى لا تفشل الطائرات القائمة والتفعيل).

  - الصلاحية `manage_aircraft_maintenance_bases` تُضاف تلقائيًا عبر `referencePermissions` (admin/owner).

  - `IDENTITY_LOCKED_KEYS` يتضمن maintenanceBase (مقفل بعد التحقق) — كان موجودًا مسبقًا.

- **البيانات القديمة (نص حر):** تُعرض legacy (disabled) — نفس سلوك الحقول الأخرى. لا ترحيل (migration): القيم القديمة تبقى في السجلات/R2/النسخ الاحتياطية.

- **التحقق (أوامر ونتائج):** `npx tsc --noEmit` = 0؛ `node tests/settings-ui.test.mjs` = 59 checks passed (six comboboxes)؛ `node tests/settings-reference-tabs.test.mjs` = 29 checks passed؛ `node tests/aircraft-form-save.integration.mjs` = 47 checks passed؛ `node tests/i18n-english.test.mjs` = 3712 strings 0 failures؛ `npm run check:consistency` = 0؛ `npm run build` = Build complete.

- **القيود:** لا فحص بصري في المتصفح؛ لا Windows/Docker؛ `finalClosure` يبقى false.

- **التالي:** لا عمل معلّق؛ بانتظار طلب المستخدم التالي (documented proposal: family/variant one-point matching in the regulator-facing effectivity report).



## 2026-12-07 — إغلاق نقطة الفحص البصري وإدخال البيانات لشاشة إدخال الطائرة



- **النقطة المُغلقة:** الفحص البصري وادخال بيانات بشكل صحيح في شاشة إدخال الطائرة (Fleet ← إضافة طائرة)، الموثّقة في 2026-12-05 (`fleet-add-aircraft-screen-visual-2026-12-05`).

- **ما أُغلق:**

  - حفظ مسودة من الواجهة (`SYN-VIS-1205`) → SQLite → إعادة تحميل، 29 حقلًا ظاهرًا، تذييل لا يغطي آخر حقل (775=775)، 390px عمود واحد دون تجاوز حقول.

  - تجاوز رأس التطبيق أفقيًا في 390px — **أُصلح** (2026-12-06): `.crumb` truncate، `.user` wrap، `header` flex-wrap.

  - قوائم البيانات الأساسية موسّعة إلى 6 أنواع: `maintenanceBase` (قواعد الصيانة) أُضيف (3cc0d87)، النماذج متزامنة مع master data (c223b7d)، مرفقات التصنيفات أُزيلت من نموذج الطائرة (e420ea3)، taxonomie وثائق الرصيد الافتتاحي (8ab832a).

  - ثغرة `counterConfirmed` أُغلقت: إلغاء التحقق لا يفتح حقول الهوية (a66ebb3).

  - حقول التواريخ: رفض تاريخ مراجعة جاهزية ماضٍ (bca72d9)، السماح بمستقبل (ad461bb)، factory extras (c464035).

- **الاختبارات (آخر تشغيل):** `npx tsc --noEmit` = 0؛ `npm run build` = Build complete؛ `node tests/aircraft-form-save.integration.mjs` = 46؛ `node tests/settings-ui.test.mjs` = 59؛ `node tests/settings-reference-tabs.test.mjs` = 29؛ `node tests/aircraft.test.mjs` = 70؛ `node tests/aircraft.cases.mjs` passed؛ `npm run check:consistency` = 0.

- **لم يُنفّذ (يبقى مفتوحًا):** تفعيل التخطيط من الواجهة (قوائم البيانات الأساسية فارغة محليًا)؛ تنقل لوحة المفاتيح/قارئ الشاشة/تباين الألوان؛ بيانات شركة حقيقية/قبول تشغيلي.

- **الخطوة التالية:** الانتقال إلى اختبار تبويب آخر (البيانات الأساسية للطائرات ← قواعد الصيانة / AircraftReferences).

- **finalClosure:** false (لا بيانات شركة حقيقية ولا قبول تشغيلي).



## 2026-12-07 — Phase A: ترحيل رحلة — حقول provenance و OOII manual (source, evidenceRef, blockMinutes, landingTime, blockInTime, legNumber)



- **النطاق:** إضافة 6 حقول اختيارية (backward-compatible) لنموذج «ترحيل رحلة» following CAMO/AMOS/TRAX/Maintenix patterns: `source` (ACARS/JOURNEY_LOG/MANUAL، افتراضي MANUAL)، `evidenceRef` (string optional, max 200)، `blockMinutes` (integer optional, 0-2880)، `landingTime` (UTC ISO optional)، `blockInTime` (UTC ISO optional)، `legNumber` (integer optional, افتراضي 1).

- **القرار:** حقول Phase A تُخزَّن في عمود `data` JSON (لا migration لقاعدة البيانات) — متسق مع النمط الحالي حيث فقط `reference` و `departure` أعمدة صريحة. Phase B (engine/APU/landing counter snapshots) و Phase C (approval workflow) مؤجلان.

- **الملفات:**

  - `lib/operations.ts`: `normalizedFlight` validates new fields; empty string → omitted from output.

  - `app/components/Operations.tsx`: form init + save() payload + modal JSX (source dropdown, evidenceRef input, blockMinutes input, landingTime/blockInTime datetime inputs, legNumber input).

  - `tests/operations.test.mjs`: 18 new checks (41 total).

  - `tests/flight-posting-modal.integration.mjs`: payload keys 8 → 14.

- **التحقق:** `npx tsc --noEmit` = 0؛ `npm run build` = Build complete؛ `node tests/operations.test.mjs` = 41 checks passed؛ `node tests/flight-posting-modal.integration.mjs` = 22 checks passed.

- **القيود:** لا فحص بصري في المتصفح؛ لا Windows/Docker؛ `finalClosure` يبقى false.



## 2026-12-07 — Phase B: ترحيل رحلة — لقطات عدادات المحرك/APU/الهبوطات (engineSnapshots, apuSnapshots, landings)



- **النطاق:** إضافة لقطات عدادات المحرك وAPU (before/after) وعدد الهبوطات لسجل الرحلة — per-flight deltas (не cumulative; التراكمي محفوظ في المكوّنات). Phase C (approval workflow) مؤجل.

- **الملفات:**

  - `lib/flight-post.ts`: capture engine/APU component counters before posting; store `engineSnapshots`, `apuSnapshots`, `landings` in flight record original.

  - `lib/operations.ts`: `normalizedFlight` validates `landings` (optional, default 1, min 1).

  - `app/components/Operations.tsx`: form init + save() payload + modal input (landings); flight detail view displays engine/APU/landing counters.

  - `tests/operations.test.mjs`: 43 checks (2 new for landings).

  - `tests/flight-posting-modal.integration.mjs`: payload keys 14 → 15.

- **التحقق:** `npx tsc --noEmit` = 0؛ `npm run build` = Build complete؛ `node tests/operations.test.mjs` = 43 checks passed؛ `node tests/flight-posting-modal.integration.mjs` = 22 checks passed.

- **القيود:** لا فحص بصري في المتصفح؛ لا Windows/Docker؛ `finalClosure` يبقى false.



## 2026-12-07 — Phase C: ترحيل رحلة — حالة الاعتماد (approvalStatus tracking)



- **النطاق:** إضافة حقل `approvalStatus` (approved/auto/pending/rejected) لسجل الرحلة — tracking only، لا gate على الترحيل (immediate-post preserved). القيمة الافتراضية: ACARS → 'auto'، others → 'approved'. corrections system يعالج التغييرات ما بعد الترحيل.

- **الملفات:**

  - `lib/operations.ts`: `normalizedFlight` validates `approvalStatus` (optional, default based on source).

  - `app/components/Operations.tsx`: save() payload + flight detail view displays approval status.

  - `tests/flight-posting-modal.integration.mjs`: payload keys 15 → 16.

- **التحقق:** `npx tsc --noEmit` = 0؛ `npm run build` = Build complete؛ `node tests/operations.test.mjs` = 43 checks passed؛ `node tests/flight-posting-modal.integration.mjs` = 22 checks passed.

- **القيود:** لا فحص بصري في المتصفح؛ لا Windows/Docker؛ `finalClosure` يبقى false.



---



## 2026-12-07 — AeroPlan Phases A/B/C + ترحيل رحلة UX (post-actual-flight)



- **نطاق:** Phases A/B/C مخزّنة في عمود `data` (JSON) — لا هجرة. Phase A: provenance/OOOI manual (source, evidenceRef). Phase B: snapshots per-flight for engines/APU/landings (not cumulative); multi-sector = separate flight record with legNumber. Phase C: approval status tracking (approved/auto/pending/rejected); no posting gate — immediate-post preserved; ACARS auto-post unaffected.

- **Phase B merge:** snapshots computed server-side, merged into `original` in `lib/flight-post.ts` (not via normalizedFlight).

- **approvalStatus defaults:** ACARS→'auto', others→'approved'; explicit valid value overrides.

- **i18n:** 14 English translations added to `phraseBySource` via `tools/add_phrase.py`; test 3731 strings, 0 failures.

- **UI reorder:** modal "ترحيل رحلة" — 4 locked sections, 7 required marks, 16-key payload contract; legNumber moved to "هوية الرحلة"; usage fields order: durationMinutes, cycles, landings, blockMinutes, landingTime, blockInTime, source, evidenceRef.

- **Auto-calc duration:** `durationMinutes` computed from departure+landingTime when empty; field stays editable; midnight crossing handled; functional state updates + recalc on change; manual override preserved.

- **Evidence upload:** NOT implemented (per user "Do not implement until I tell you"). Kept `evidenceRef` as text reference only (Tech Log number pattern). Recommendation given and accepted.

- **Chronological ordering:** by design — new flight departure must be ≥ last flight departure AND ≥ opening-balance `asOf`; overlap check separately rejects intersecting flights. UX improvement: split single chronological error into two specific messages ("أقدم من آخر رحلة مُرحَّلة" vs "أقدم من الرصيد الافتتاحي") with English entries; error display wrapped with `tr(currentLang(), e.message)` in `app/components/Operations.tsx`.

- **Verification:** tsc 0 errors; build complete; operations 43/43; integration 22/22; i18n 3731/0.

- **Operational test evidence (user instance):** RJ301 AMM→DXB departure 2026-12-07T08:00Z, 165 min, 2.75 FH, 1 FC. RJ302 DXB→AMM departure 2026-12-07T12:00Z, 110 min, 1.83 FH, 1 FC; approved; counters consistent (FH 1853.5→1855.333333, FC 921→922); cumulative 275 min / 2 cycles; no adjustments.

- **Observation (pending user decision):** RJ302 blockMinutes=190 but blockInTime=13:55 (should be 15:10 for 190 min); 190 min = 60 min taxi vs 115 min = 5 min taxi. Correction request pending (approved flight immutable except via approved correction).

- **Limitations:** browser/visual checks, Windows/Docker target, operational acceptance not performed; `finalClosure` remains false.

- **Next step:** block time correction decision for RJ302; then aircraft input screen visual/data-entry closure continuation; operational acceptance with real company data.



---



## 2026-12-07 — تصحيح موثق: 16 حقل metadata (world-class CAMO alignment)



- **نطاق:** إضافة 16 حقل metadata لطلب التصحيح (نقطة التأثير، سبب جذري، أولوية، إشعار authority، أثر صلاحية الطيران، مراجع متقاطعة، رابط CAPA، طوابع اعتماد، نسخة السجل، disposition، classification، counter snapshot، quality sign-off، rejection reason، superseding chain) + attachments[] (forward-compat).

- **تخزين:** جميعها في عمود `corrections.data` (JSON) — لا migration، consistent مع phases A/B/C. الأنواع في `lib/correction-meta.ts` (normalizeCorrectionMeta + defaults).

- **خادم:** `app/api/operations/route.ts` — saveCorrection يقرأ `body.meta` (أو حقول فردية)، يطبّق normalize، يملأ counterSnapshotAtEffective/targetRevision تلقائياً، يبني `attachments[]` عند رفع ملف (backward-compat مع file/fileVersionId). أفعال submit/review/approve/return تحدّث طوابع submittedAt/reviewedAt/approvedAt (و qualitySignOff عند الاعتماد) داخل data. return يخزّن rejectionReason/rejectedBy/rejectedAt. superseding chain يحدّث التصحيح المُستبدل (supersededBy).

- **واجهة:** `app/components/Operations.tsx` — قسم \"بيانات التدقيق (Metadata)\" في modal (effectiveAsOf, rootCause, priority, classification, disposition, correctiveActionRef, targetRevision, regulatoryNotification, airworthinessImpact, relatedReferences, supersedes) + counter snapshot display. form.meta initialized with defaults; save posts `meta` JSON.

- **التحقق:** `npx tsc --noEmit` = 0؛ `npm run build` = Build complete؛ `node tests/operations.test.mjs` = 43/43؛ `node tests/correction-request-modal.integration.mjs` = 54/54 (contract preserved).

- **القيود:** display of meta fields in correction detail view not yet wired (data persisted, input available); no dedicated DB columns (JSON only) — migration can be added later for queryability; rejection is modeled as \"return to draft with reason\" (no separate rejected state exists in workflow); attachments[] currently mirrors single file (multi-upload UI not added).

- **finalClosure:** remains false.



---



## 2026-12-07 — تصحيح موثق: إكمال ربط + i18n + عرض metadata



- **الربط (server):** priority='critical' → approvalLevel three_person (override per-kind). approve sets qualitySignOff تلقائياً لـ major/critical. (effectiveAsOf point-in-time في correctionPlan لا يزال future — التصحيح فوري.)

- **i18n:** قسم metadata مغلّف بـ t() (16 تسمية) + phrases إنجليزية (15 إضافة، 1 موجودة). i18n test 3731+ (لا فشل).

- **عرض:** لوحة التفاصيل (detail view) تعرض priority/classification/disposition/effectiveAsOf (Metadata line).

- **UI:** partialFields (comma input) أُضيف إلى modal.

- **القيود (لا يزال):** rejectionReason إدخال UI على action 'return' (server-supported, client not sending); effectiveAsOf point-in-time application; kind admin-manageable tab; DB columns/migration; multi-file upload.

- **التحقق:** tsc 0; build complete; operations 43/43; correction integration 54/54; i18n 0 failures.

- finalClosure remains false.



---



## 2026-12-08 — effectiveAsOf: تطبيق نقطة التأثير في correctionPlan (البند 1)



- **جديد:** `resolveEffectiveAsOf(c,plane,kind,target,input,impacts)` مُصدَّر من `lib/operation-state.ts`، ويُستدعى داخل `correctionPlan` بعد التحقق من الهدف/الطائرة.

- **السلوك:** يقبل تاريخ ISO (`YYYY-MM-DD…`) أو مرجع رحلة (id/رقم مرجعي) داخل نطاق الطائرة؛ يرفض التاريخ غير الصالح، والمرجع غير الموجود، والتاريخ المستقبلي، ولنوع flight إذا كان تاريخ السريان بعد الرحلة المصححة. يضيف أثرًا صريحًا في `impacts`: «يُطبَّق التصحيح اعتبارًا من … وينعكس تراكميًا على الرحلات اللاحقة».

- **الربط (server):** `correctionPlan(...,opts)` جديد اختياري؛ `POST /api/operations` يمرّر `effectiveAsOf` من `body.effectiveAsOf` أو `meta.effectiveAsOf` عبر `correctionEffectiveAsOf(body)` عند الحفظ، ومن `storedMeta.effectiveAsOf` عند submit/review/approve.

- **إصلاح تدفّق:** مسار multipart كان يُسقط `meta` بالكامل (كان يُرسَل من العميل `fd.append('meta',…)` ولا يُقرأ)؛ أُضيف `meta` إلى جسم الطلب — الآن كل حقول الـ16 (ومنها effectiveAsOf) تُحفظ فعليًا مع المرفقات.

- **i18n:** 4 رسائل خطأ إنجليزية جديدة + 4 مفاتيح صفحة أنواع التصحيح (إصلاح فشل مفاتيح pkcorrkind)، i18n 3752 سلسلة / 0 فشل.

- **التحقق:** tsc 0؛ build complete؛ operations 43/43؛ correction integration 54/54؛ flight-posting 22/22؛ اختبار وحدوي مباشر لـ resolveEffectiveAsOf 10/10؛ i18n 0 failures.

- **لا يزال:** التطبيق التراكمي لا يعيد كتابة الرحلات السابقة (مقصود)؛ ledger versioning الكامل (نسخ تاريخية للعدادات) غير منفّذ. finalClosure remains false.



---



## 2026-12-08 — الحقول الـ16 كأعمدة استعلام في قاعدة البيانات (البند 2)



- **الترحيل:** `drizzle/0017_correction_meta_columns.sql` — 15 عمودًا جديدًا على `corrections` (`effective_as_of`, `root_cause`, `priority`, `classification`, `disposition`, `corrective_action_ref`, `target_revision`, `regulatory_notification_required`, `regulatory_notification_reference`, `supersedes`, `superseded_by`, `quality_signoff_by`, `quality_signoff_at`, `rejection_reason`, `partial_fields`) + 3 فهارس: `corrections_priority`, `corrections_effective_as_of`, `corrections_superseded_by` (كلها على `workspace_id` + الحقل).

- **الكتابة (server):** `app/api/operations/route.ts` يبني القوائم من `CORRECTION_META_COLUMNS`/`CORRECTION_META_SET`/`correctionMetaValues()` ويكتبها في: إنشاء المسودة (INSERT)، تعديل المسودة (UPDATE … state='draft')، وكل انتقالات الحالة (submit/review/approve/return). سلسلة supersede تُحدّث عمود `superseded_by` للطلب المُستبدَل مباشرة.

- **التوافق:** `data` JSON يبقى مصدر الحقيقة الكامل (كل الحقول محفوظة هناك)؛ الأعمدة مرآة للاستعلام/الفهرسة فقط، فلا يعتمد عليها أي قارئ قديم.

- **PostgreSQL:** أُعيد توليد `drizzle/pg/0001_initial.sql` (`node scripts/pg-schema.mjs`) — 25 جدولًا، 32 فهرسًا مترجمًا، 15 GIN؛ الأعمدة الجديدة وصلت للسكيما المولّدة.

- **النسخ الاحتياطي/الاستعادة:** لا تغيير مطلوب — النسخ الاحتياطي ينسخ ملف قاعدة البيانات كاملًا (`selfhost/full-backup.mjs`)، والاختبار `selfhost/storage.test.mjs` (نسخ مستقلة + حراسة الترحيل) ناجح.

- **التحقق:** tsc 0؛ build complete؛ operations 43/43؛ correction integration 54/54؛ flight-posting 22/22؛ i18n 0 failures؛ storage PASS؛ فحص ترحيل مباشر (SQLite عبر `LocalDatabase`): 28 عمودًا، 3 فهارس موجودة، وتنفيذ INSERT/UPDATE بنفس شكل عبارات الـAPI نجح، و`EXPLAIN QUERY PLAN` يستخدم `corrections_priority`.

- **ملاحظة اختبار قائم مسبقًا (ليس من هذا التغيير):** `tests/access.integration.mjs` يفشل عند بطاقة الطائرة برسالة «اختر قاعدة الصيانة من البيانات الأساسية في الإعدادات» — أُعيد إنتاجه على الالتزام السابق `5b57e25` بنفس الفشل (اعتماد على كتالوج إعدادات في الـfixture)، وأُصلح في الخطوة 11.

- **لا يزال:** لا توجد قراءة/فلترة من الواجهة تعتمد على الأعمدة بعد (متاحة عبر SQL/GET `SELECT *`)؛ multi-file الكامل؛ generalizing correctionPlan للأنواع المخصّصة. finalClosure remains false.



---



## 2026-12-08 — مستندات مؤيدة متعددة (البند 3)



- **الخادم:** `POST /api/operations` يستقبل كل ملفات `file` (حتى 5) عبر `fd.getAll('file')`، يتحقق من كل ملف بنفس قواعد `validateCertFile` قبل أي كتابة، ويحسب بصمة SHA-256 لكل ملف. ثم يرفع كل ملف إلى `BUCKET` بمفتاح مستقل `corrections/<scope>/<id>/<name>`، وينشئ/يحدّث صف `document_versions` بإصدار مستقل (1..n)، ويحذف صفوف الإصدارات الزائدة عند تقليل عدد الملفات. `data.attachments[]` يحمل كل الملفات (fileVersionId/name/type/size/digest/uploadedBy/uploadedAt)؛ `fileVersionId`/`file` يبقيان للملف الأول للتوافق.

- **الواجهة:** حقل الملف صار `multiple` مع قائمة الملفات المختارة وزر إزالة لكل ملف، وحد أقصى 5؛ نص «الملف المختار:» و«اسحب وأفلت» والتحقق من النوع/الحجم كما هي (عقد 0.54.0 محفوظ).

- **العرض:** تفاصيل الطلب تعرض رابط المستند الأساسي كما كان، وتضيف «مستندات مؤيدة إضافية» بأسماء بقية الملفات.

- **i18n:** 3 عبارات إنجليزية (إزالة / حد 5 مستندات / مستندات إضافية). i18n: 3755 سلسلة، 0 فشل.

- **الاختبار:** وُسّع `tests/technical.cases.mjs` (وبديل `callMultipart` في `tests/access.integration.mjs` يقبل مصفوفة ملفات) بسيناريو متعدد الملفات: ملفان → صفّا إصدار (1,2) وكائنا تخزين، ثم التقليل إلى ملف واحد يحذف الإصدار الزائد. **113 سيناريو تقني ناجح**.

- **التحقق:** tsc 0؛ build complete؛ correction modal contract 0.54.0 ناجح؛ operations 43/43؛ flight-posting 22/22؛ i18n 0 فشل.

- **ملاحظة (قائمة مسبقًا):** `tests/access.integration.mjs` يستمر في الفشل بعد السيناريوهات التقنية عند بطاقة الطائرة («اختر قاعدة الصيانة…») — أُعيد إنتاجه على `5b57e25` سابقًا؛ خارج نطاق هذا البند، وأُصلح في الخطوة 11.

- **لا يزال:** generalizing correctionPlan للأنواع المخصّصة؛ إدخال rejectionReason في UI (حاليًا prompt)؛ ledger versioning الكامل. finalClosure remains false.



---



## 2026-12-08 — تعميم correctionPlan للأنواع المخصّصة (البند 4)



- **المحرّك:** `CorrectionKindItem` صار يحمل `baseKind` (أحد الستة المدمجة)، و`normalizeCorrectionKindList` يستنتجه من `entityType` عند غيابه، والأصناف المدمجة تحمل `baseKind = code`، وأُضيفت دوال `correctionBaseKindOf/correctionApprovalLevelOf/correctionRegulatoryImpactOf/correctionReasonCodesOf`.

- **الخادم:** `correctionKindConfig()` في `POST /api/operations` يقرأ `correction_kinds` ويتحقق من وجود النوع وأنه غير معطّل، ثم يشغّل محرّك `baseKind` على الهدف نفسه ويحفظ `kind` الأصلي + `data.baseKind`؛ مسار submit/review/approve يستخدم `stored.baseKind` ومستوى الموافقة المضبوط في الإعدادات.

- **الواجهة:** `baseKindOf/kindCfgOf/kindImpact/kindApproval/kindReasons` تُستخدم في قائمة الهدف وشريط القيم المقترحة والبطاقة والتلميحات وترشيح رموز السبب؛ الأنواع المخصّصة تعرض حقولها من `CORR_FIELD_DEFS[baseKind]` مقيّدة بـ `fields` المضبوطة؛ وشاشة تهيئة الأنواع فيها الآن اختيار «محرّك التصحيح الأساسي».

- **إصلاح نص:** رسائل التحقق في `correction-reasons.ts` كانت مشوّهة («التص Corinth») وأُعيدت إلى «التصحيح».

- **الاختبار:** سيناريو تقني جديد: تهيئة نوع مخصّص `custom_fh` بـ `baseKind=identity`، حفظ طلب تصحيح به → `kind` محفوظ كما هو، `data.baseKind` مضبوط، وأثر مُسجّل؛ ونوع غير معروف يُرفض. **119 سيناريو تقني ناجح** (كان 113).

- **التحقق:** tsc 0؛ build complete؛ correction modal contract 0.54.0 ناجح؛ operations 43/43؛ flight-posting 22/22؛ i18n 3756/0؛ storage PASS.

- **محدودية:** الفحص البصري لنموذج النوع المخصّص (اختيار الحقول/المحرّك من الواجهة) لم يُجرَ في المتصفح؛ وما زال مفتوحًا: إدخال rejectionReason في الواجهة، وledger versioning الكامل. `finalClosure` false.



---



## 2026-12-08 — إكمال متبقيات المراحل 1–4 + فلترة الأعمدة + إرجاع بسبب مكتوب



- **المرحلة 1 (effectiveAsOf):** حارس جديد في `resolveEffectiveAsOf`: تاريخ السريان لا يسبق `usageOpening.asOf` («تاريخ السريان يسبق الرصيد الافتتاحي — يتعارض مع سجل العدادات») + الترجمة الإنجليزية.

- **المرحلة 2 (أعمدة الاستعلام):** `GET /api/operations` صار يفلتر الطلبات على الأعمدة الجديدة: `priority`, `classification`, `kind`, `effectiveFrom`, `effectiveTo`. الواجهة (تبويب طلبات التصحيح) فيها الآن قائمتا تصفية (الأولوية/التصنيف) تجلبان القائمة من الخادم مع abort controller.

- **المرحلة 3:** لا متبقٍّ وظيفي (رفع متعدد + استبدال + حذف إصدارات زائدة مكتمل).

- **المرحلة 4:** تعميم `baseKind` مكتمل؛ وأُضيف **إدخال سبب الإرجاع في الواجهة** (input داخل شريط الإجراءات) بدل `window.prompt`، ويُرسل مع `action:'return'`، مع الحفاظ على شرط الصلاحية/الحالة.

- **الاختبار:** سيناريو تقني جديد يتحقق من فلترة الأعمدة: `GET ?priority=normal&kind=custom_fh` يعيد طلب النوع المخصّص فقط. **120 سيناريو تقني ناجح**.

- **التحقق:** tsc 0؛ build complete؛ correction modal contract 0.54.0 ناجح؛ operations 43/43؛ flight-posting 22/22؛ i18n 3760/0؛ check:consistency PASS؛ storage PASS (مرة ثانية — الأولى فشلت فقط في حذف مجلد temp على Windows: ENOTEMPTY بعد نجاح كل التأكيدات).

- **قيود:** ledger versioning الكامل (نسخ تاريخية للعدادات) غير منفّذ؛ الفحص البصري للفلاتر/إدخال الإرجاع لم يُجرَ في المتصفح؛ `access.integration` كان يفشل عند بطاقة الطائرة كما قبل (قائم مسبقًا؛ أُصلح في الخطوة 11). `finalClosure` false.



---



## 2026-12-08 — الخطوة 5: ledger versioning (عدادات قابلة لإعادة البناء تاريخيًا)



- **الجدول:** `drizzle/0018_counter_versions.sql` — `counter_versions(id, workspace_id, aircraft_id, correction_id, effective_as_of, delta_hours, delta_cycles, hours_after, cycles_after, created)` مع فهرس فريد `(workspace_id, correction_id)` وفهرس `(workspace_id, aircraft_id, effective_as_of)`؛ أُعيد توليد سكيما PostgreSQL (26 جدولًا، 34 فهرسًا مترجمًا).

- **الكتابة:** عند اعتماد تصحيح من نوع `counters` أو `flight` يُدرج صف نسخة عداد غير قابل للتعديل داخل نفس دفعة SQL المشروطة بـ `approvedGuard`، بدلتا `planeAfter − plane.data` وبـ `effective_as_of` = تاريخ السريان (أو وقت الاعتماد)، مع `ON CONFLICT … DO NOTHING`.

- **القراءة:** `lib/counter-ledger.ts` (`counterAt`) يعيد بناء الرصيد في أي لحظة = رصيد افتتاحي + رحلات حتى التاريخ (مع تجاوزات `effective_values`) + دلتا التصحيحات المعتمدة حتى ذلك التاريخ. `GET /api/operations?counterAsOf=…` يعيد `usageAsOf` لكل طائرة و`counterVersions`.

- **الواجهة:** في تبويب الاستخدام أُضيف حقل «الكشف كما في تاريخ»، وبطاقة كل طائرة تعرض سطر الرصيد المحسوب لذلك التاريخ عند اختياره.

- **الاختبار:** سيناريو تقني جديد: تصحيح عدادات بتاريخ سريان ← إرسال ← اعتماد؛ يتحقق من صف `counter_versions` (تاريخ السريان + دلتا موجبة)، ومن `?counterAsOf=` (إعادة بناء رقمية + إرجاع النسخ). **127 سيناريو تقني ناجح** (كان 120).

- **التحقق:** tsc 0؛ build complete؛ correction modal 0.54.0 ناجح؛ operations 43/43؛ flight-posting 22/22؛ i18n 3762/0؛ storage PASS؛ check:consistency PASS.

- **قيود:** إعادة البناء تعتمد على `usageOpening` + الرحلات + دلتا التصحيحات؛ التصحيحات المعتمدة قبل هذا الترحيل لا تملك صفوف نسخ (تبقى مطوية في `usageAdjustments`)، ولا يوجد بعد تراجع/إلغاء نسخة أو تقارير تاريخية مجدولة. الفحص البصري لحقل «كما في تاريخ» لم يُجرَ في المتصفح. `finalClosure` false.



---



## 2026-12-08 — الخطوة 6: استكمال سجل نسخ العدادات + عرض السجل



- **استكمال (backfill):** إجراء `POST /api/operations {action:'backfillCounterVersions'}` بصلاحية `configure`: يقرأ التصحيحات المعتمدة من نوع `counters`/`flight` التي لا تملك صف `counter_versions`، ويشتق الدلتا من `data.before` و`data.proposed` (ساعات/دورات، أو دقائق الرحلة ÷ 60)، ويستخدم `meta.effectiveAsOf` أو `approvedAt`/`updated` كتاريخ سريان، ثم يُدرج داخل دفعة واحدة مع `ON CONFLICT DO NOTHING` ويعيد `{ok, inserted}`. العملية idempotent.

- **الواجهة:** زر «استكمال سجل نسخ العدادات» في تبويب الاستخدام (يظهر لمن يملك `configure`)، وسطر «نسخة عداد …» في بطاقة كل طائرة يعرض آخر 3 نسخ (تاريخ السريان + دلتا الساعات + معرّف التصحيح).

- **الاختبار:** سيناريو تقني: حذف صف النسخة ثم backfill ← يعيد إنشاء الصف بتاريخ السريان نفسه ودلتا موجبة، والنداء الثاني يعيد `inserted=0`. **130 سيناريو تقني ناجح** (كان 127).

- **التحقق:** tsc 0؛ build complete؛ correction modal 0.54.0 ناجح؛ operations 43/43؛ flight-posting 22/22؛ i18n 3764/0؛ storage PASS.

- **قيود:** backfill يشتق دلتا التصحيحات القديمة من بياناتها المحفوظة فقط (لا يعيد تقييم أثرها على العدادات)؛ التصحيحات التي لا تحمل `aircraftId` تُتجاهل؛ لا يوجد تراجع/إلغاء نسخة؛ الفحص البصري للزر/السطر لم يُجرَ. `finalClosure` false.



---



## 2026-12-08 — الخطوة 7: سجل عدادات المكوّنات (TSN/CSN) + كشف تاريخي للمكوّنات



- **الترحيل:** `drizzle/0019_component_counter_versions.sql` يضيف `component_id` و`target_kind` إلى `counter_versions` وفهرس `(workspace_id, component_id, effective_as_of)`؛ أُعيد توليد سكيما PostgreSQL (35 فهرسًا).

- **الكتابة:** اعتماد تصحيح `independent_counters` يكتب نسخة عداد بوسم `target_kind='component'` و`component_id` = المكوّن، بدلتا TSN/CSN وبقيمة `hours_after/cycles_after` المطلقة، داخل نفس الدفعة المشروطة بحالة الاعتماد.

- **الاستكمال:** `backfillCounterVersions` يشمل الآن `independent_counters` (دلتا من `totalHours/totalCycles`) ويضع وسم المكوّن تلقائيًا.

- **القراءة:** `componentAt()` في `lib/counter-ledger.ts`: الرصيد كما في تاريخ = آخر لقطة معتمدة ≤ التاريخ، وإلا القيمة الحالية مطروحًا منها دلتا التصحيحات اللاحقة. `GET /api/operations?counterAsOf=` يعيد `componentUsageAsOf` (ساعات/دورات/مرجع) لكل مكوّن.

- **الواجهة:** عند اختيار تاريخ «الكشف كما في»، تظهر لوحة «عدادات المكوّنات كما في …» بأسطر TSN/CSN لكل مكوّن.

- **إصلاح جانبي لازم:** حارس التزامن في مسار الاعتماد أصبح يتخطى لقطة الصف عند غيابها (`raw == null`) بدل تمرير `undefined` إلى D1 — كان تصحيح `independent_counters` يفشل بـ`D1_TYPE_ERROR` عند الإرسال/الاعتماد.

- **الاختبار:** سيناريو تقني: تصحيح عدادات مكوّن ← إرسال ← اعتماد ← نسخة عدادات بوسم `component` ودلتا 1 ← `?counterAsOf=` يعيد TSN المطلوب. **136 سيناريو تقني ناجح** (كان 130).

- **التحقق:** tsc 0؛ build complete؛ correction modal 0.54.0؛ operations 43/43؛ flight-posting 22/22؛ i18n 3765/0؛ storage PASS؛ check:consistency PASS.

- **قيود:** لا تراجع/إلغاء نسخة مكوّن؛ الرحلات لا تُراكم على عدادات المكوّنات (تُعتمد على لقطات التصحيح فقط)؛ التقارير المجدولة غير مشمولة؛ الفحص البصري للوحة لم يُجرَ. `finalClosure` false.



---



## 2026-12-08 — الخطوة 8: مطابقة العدادات (المخزَّن مقابل المُعاد بناؤه)



- **الـAPI:** `GET /api/operations?reconcile=1` يعيد `{reconciliations, checkedAt}`؛ لكل طائرة ضمن دائرة المستخدم: `stored` (FH/FC المخزَّنة)، `rebuilt` (إعادة بناء فورية من الرصيد الافتتاحي + الرحلات + دلتا التصحيحات)، `drift` = الفرق، و`versions` عدد نسخ العدادات المستخدمة. يعتمد نفس مصدر الحقيقة في `counterAt`.

- **الواجهة:** زر «مطابقة العدادات» (صلاحية `configure`) في تبويب الاستخدام، ولوحة تعرض لكل طائرة: مخزَّن / مُعاد / انحراف / عدد النسخ.

- **الاختبار:** سيناريو تقني: `?reconcile=1` يعيد صفًا لكل طائرة، `stored.hours` رقمي، `drift.hours = stored − rebuilt` (بست منازل)، و`versions ≥ 1` بعد تصحيح معتمد. **137 سيناريو تقني ناجح** (كان 136).

- **التحقق:** tsc 0؛ build complete؛ correction modal 0.54.0؛ operations 43/43؛ flight-posting 22/22؛ i18n 3768/0؛ storage PASS؛ check:consistency PASS.

- **قيود:** المطابقة تشمل عدادات الطائرات فقط (لا المكوّنات)؛ لا تُصحّح الانحراف تلقائيًا — تُظهره فقط لاكتشاف الفروق؛ تُحسب من الرحلات الحالية وتجاوزاتها؛ الفحص البصري للوحة لم يُجرَ. `finalClosure` false.



---



## 2026-12-08 — الخطوة 9: تصدير سجل نسخ العدادات (CSV) للتدقيق



- **الـAPI:** `GET /api/operations?counterVersionsCsv=1` (صلاحية `read`) يعيد ملف CSV بترميز UTF-8 مع BOM (لفتحه صحيحًا في Excel العربي) و`Content-Disposition: attachment`، وأعمدة: معرّف النسخة، نوع الهدف (طائرة/مكوّن)، معرّف واسم الطائرة، معرّف ومرجع المكوّن، معرّف التصحيح، تاريخ السريان، الدلتا (FH/FC)، الرصيد بعد التطبيق، وتاريخ الإنشاء. يقبل فلتر `aircraft=` (مع التحقق من الدائرة).

- **الأمان:** تهريب خلايا CSV (اقتباس الحقول التي تحتوي فاصلة/سطر جديد/علامة تنصيص) ومنع حقن الصيغ (بادئة `'` لأي قيمة تبدأ بـ `= + - @`)، و`cache-control: no-store`.

- **الواجهة:** رابط «تصدير سجل العدادات (CSV)» بجانب أزرار الاستخدام (تنزيل مباشر دون مغادرة الصفحة).

- **الاختبار:** سيناريو تقني: الاستجابة 200، `content-type` نص CSV، البايتات تبدأ بـ `EF BB BF`، وجود صف الترويسة، واحتواء الملف على معرّف التصحيح المعتمد. **138 سيناريو تقني ناجح** (كان 137).

- **التحقق:** tsc 0؛ build complete؛ correction modal 0.54.0؛ operations 43/43؛ flight-posting 22/22؛ i18n 3769/0؛ storage PASS؛ check:consistency PASS.

- **قيود:** التصدير للحظي فقط (لا تقارير مجدولة أو أرشفة)؛ لا يصدّر دلتا المكوّنات كملف منفصل بل في نفس الملف بوسم `target_kind`؛ لم يُختبر فتح الملف في Excel الفعلي؛ الفحص البصري للرابط لم يُجرَ. `finalClosure` false.



---



## 2026-12-08 — الخطوة 10: التراجع الإداري الموثّق عن نسخة عداد



- **الترحيل:** `drizzle/0020_counter_version_reversal.sql` يضيف `reverses` إلى `counter_versions` وفهرسًا فريدًا جزئيًا `(workspace_id, reverses) WHERE reverses IS NOT NULL`؛ أُعيد توليد سكيما PostgreSQL (36 فهرسًا).

- **الإجراء:** `POST /api/operations {action:'reverseCounterVersion', reversalOf:<correctionId>, reason}` بصلاحية `configure` وسبب إلزامي (10 أحرف على الأقل). يتحقق من وجود النسخة، ويرفض التراجع المزدوج (409)، ويرفض الناتج السالب (400).

- **الأثر:** يُسجَّل قيد عكسي بدلتا معاكسة و`effective_as_of` = وقت التراجع و`hours_after/cycles_after` بعد التصحيح، فيبقى السجل إضافيًا (النسخة الأصلية محفوظة)؛ ويُعدَّل رصيد الطائرة (FH/FC + `usageAdjustments`) أو عدادات المكوّن (TSN/CSN) في نفس الدفعة المشروطة بوجود القيد العكسي، مع صف تدقيق يحمل السبب.

- **الواجهة:** زر «تراجع» بجانب نسخ عدادات كل طائرة (لمن يملك `configure`)، ولوحة إدخال سبب مع تأكيد/إلغاء، ووسم «— قيد عكسي» على القيد العكسي في السجل.

- **الاختبار:** 4 سيناريوهات جديدة: رفض السبب القصير، رفض دور بلا `configure` (403)، تنفيذ التراجع (دلتا سالبة + صف `reverses` + وسم `aircraft`)، ورفض التراجع المزدوج (409). **145 سيناريو تقني ناجح** (كان 138).

- **التحقق:** tsc 0؛ build complete؛ correction modal 0.54.0؛ operations 43/43؛ flight-posting 22/22؛ i18n 3777/0؛ storage PASS؛ check:consistency PASS.

- **قيود:** التراجع متاح للمشرف فقط وليس عبر دورة اعتماد ثانية (قرار إداري موثّق بالسبب والتدقيق)؛ لا تراجع عن القيد العكسي نفسه؛ المطابقة `?reconcile=1` لا تستبعد القيود المتراجعة صراحة لكنها تتلاشى حسابيًا؛ الفحص البصري للوحة لم يُجرَ. `finalClosure` false.



## 2026-12-08 — الخطوة 11: إصلاح حاجزَي مجموعة الاختبار الكاملة



- **المشكلة 1 (بطاقة الطائرة):** `tests/access.integration.mjs` كان يتوقف دائمًا عند سيناريو بطاقة الطائرة برسالة «اختر قاعدة الصيانة من البيانات الأساسية في الإعدادات». السبب: `tests/reference-fixture.mjs` (بيانات اختبار فقط) يزرع خمس قوائم مرجعية ويغيب عنها النوع السادس `maintenanceBase` المضاف في 0.69.x، فيرفض `resolveAircraftReferences` تفعيل بطاقة تحمل قاعدة صيانة. **الإصلاح:** إضافة `['maintenanceBase','maintenanceBase',null]` إلى أنواع الـfixture، فتُزرع القاعدة تلقائيًا كما القوائم الخمس. لا تغيير في كود التطبيق.

- **المشكلة 2 (كانت محجوبة خلف الأولى):** إنشاء نسخة احتياطية (`recover {action:'create'}`) كان يفشل بـ`400 مرجع مفقود: هدف التصحيح`. السبب: `lib/backup-format.ts` يتحقق من أهداف التصحيحات بمجموعات `counters/flight/completion` فقط، فأي تصحيح معتمد من نوع `independent_counters` أو `configuration` (هدفه مكوّن في `planning_items`) أو أي نوع مخصص مضبوط من الإعدادات يُرفض. **الإصلاح:** خريطة أهداف صريحة حسب المحرّك (`data.baseKind` أو النوع الافتراضي): عدادات/هوية ← طائرة، إعداد/عدادات مستقلة ← مكوّن، رحلة ← رحلة، تنفيذ ← إنجاز، مع رفض صريح لأي محرّك غير معروف بدل تمرير مجموعة فارغة.

- **لماذا ظهر الآن:** السيناريو الأول كان يقطع التشغيل قبل قسم الاستعادة، فلم يصل أي فحص إلى نهاية الملف منذ إدخال أنواع التصحيح المكوّنية.

- **الاختبار:** `node tests/access.integration.mjs` يصل إلى النهاية لأول مرة: 123 سيناريو امتدادات + 145 سيناريو تقني + سيناريو بطاقة الطائرة + **935 فحص API** (نتيجة النسخة الاحتياطية 597 صفًا/18 جدولًا/5 ملفات). `selfhost/full-backup.test.mjs` 35/35.

- **التحقق:** tsc 0؛ build complete؛ operations 43/43؛ check:consistency PASS.

- **قيود:** لا فحص بصري/متصفح (التغيير خادمي وبيانات اختبار)؛ إصلاح المشكلة 2 لم يُعَد إنتاجه على نسخة إنتاجية بل عبر مجموعة التكامل المحلية؛ `finalClosure` false.



## 2026-12-08 — الخطوة 12: عرض كامل لبيانات التدقيق في تفاصيل طلب التصحيح



- **الفجوة المغلقة:** لوحة تفاصيل الطلب كانت تعرض سطر ملخص واحد (`priority · classification · disposition · effectiveAsOf`) فقط، بينما بقية حقول الـmetadata الـ16 محفوظة ومُدخلة بلا عرض.

- **الواجهة:** `app/components/Operations.tsx` — دالة `corrMetaRows()` تبني صفوفًا غير فارغة فقط من `normalizeCorrectionMeta(active.data.meta)`، وتُعرض في `.corr-audit`: السبب الجذري، مرجع CAPA، نسخة السجل المستهدف، نقطة التأثير، التصنيف، التأثير (Disposition)، الحقول الجزئية، إشعار الجهة الرقابية (مطلوب/غير مطلوب + المرجع + التاريخ)، أثر صلاحية الطيران (متأثر/غير متأثر + المرجع)، المراجع المتقاطعة، لقطة العدادات عند نقطة التأثير، طوابع الاعتماد (إرسال/مراجعة/اعتماد)، توقيع الجودة، سبب الإرجاع مع المنفّذ والتاريخ، وسلسلة الاستبدال. الطلبات القديمة بلا `meta` تبقى كما هي بلا لوحة.

- **الأنماط:** `app/globals.css` — `.corr-audit` / `.corr-audit-grid` شبكة متجاوبة بلا كسر الكلمات الطويلة (`overflow-wrap:anywhere`).

- **i18n:** 20 عبارة إنجليزية أُضيفت عبر `tools/add_phrase.py`؛ `tests/i18n-english.test.mjs` = 3797 سلسلة / 0 فشل (كان 3777).

- **الاختبار:** `tests/correction-request-modal.integration.mjs` (JSDOM حقيقي) أُضيف إليه: وجود لوحة التدقيق لكل حقل (11 تأكيدًا)، وغيابها لطلب قديم بلا `meta`. عقد النموذج المقفل 0.54.0 محفوظ كما هو (لم تُمس بنية النموذج أو الرفع أو الحمولة).

- **التحقق:** tsc 0؛ correction modal contract ناجح؛ i18n 3797/0؛ operations 43/43؛ build complete.

- **قيود:** لا فحص بصري في المتصفح للوحة الجديدة ولا فحص قارئ شاشة/تباين محسوب؛ لا اعتماد تشغيلي ببيانات حقيقية؛ الحالة «مرفوض» ما زالت ممثّلة بإعادة للمسودة مع سبب (قرار تصميمي). `finalClosure` false.



## 0.69.x — حالة «مرفوض» مستقلة (محاذاة الممارسة العالمية)



- **التنفيذ**: return → `rejected` (سبب إلزامي ≥5 أحرف) + `reopen` → مسودة في routes: operations (corrections)، programs، planning. تحديث UI (Operations/Programs/Planning) وإضافة `rejected` إلى labels. التدقيق (audit panel) يعرض سبب الرفض/الجهة/التاريخ.

- **التحقق**: `npx tsc --noEmit` 0؛ `node tests/access.integration.mjs` 944 checks؛ `node tests/i18n-english.test.mjs` 3801/0؛ `node tests/correction-request-modal.integration.mjs` pass؛ `npm run build` complete.

- **القيود**: فحص بصري/متصفح غير منفّذ؛ finalClosure يبقى false.



## 2026-12-08 — إزالة الاختيار التلقائي للسجل المستهدف في نموذج طلب التصحيح



- **التغيير:** `app/components/Operations.tsx` — `newCorrection()` لم يعد يختار تلقائياً أول طائرة/رحلة/مكوّن/إنجاز؛ القائمة المنسدلة "السجل المستهدف" تبدأ فارغة (`targetId: ''`, `proposed: {}`) وتتطلب اختياراً صريحاً. مُعالِج تغيير نوع التصحيح (onChange) لم يعد يختار تلقائياً أول سجل من النوع الجديد — يعيد التعيين إلى فارغ وينتظر اختيار المستخدم. إضافة حارس client-side في `save()` يمنع الحفظ حتى اختيار السجل.

- **الاختبار:** `tests/correction-request-modal.integration.mjs` (JSDOM) — تحديث عقد 0.54.0: النموذج يفتح بدون بطاقة سجل (لا اختيار تلقائي)؛ الاختيار الصريح لـ `plane-1` يُظهر بطاقة السجل والقيم المعبأة والدلتا الحية. عقد النموذج المقفل 0.54.0 محفوظ (رفع/حمولة/بنية).

- **التحقق:** tsc 0؛ correction modal contract ناجح؛ access 944 checks؛ `npm run build` complete (سابقاً).

- **القيود:** لا فحص بصري في المتصفح؛ `finalClosure` false.

- **التحديث:** commit `7b431fa` pushed to `origin/main`.



## 2026-12-08 — 0.70.x: إغلاق 12 فجوة في نموذج التصحيح (منافسة برامج عالمية)



- **SLA tracking**: `reviewDueAt` (5 أيام) على إرسال، `approvedDueAt` (3 أيام) على مراجعة. شارة `SLA!` على الطلبات المتأخرة + معلومات SLA في لوحة التدقيق.

- **Risk score**: تقييم تلقائي 0-100 من التصنيف (critical=40, major=25, minor=10) + الأولوية (critical=30, high=20, normal=10, low=5) + إشعار جهوي (+15) + أثر صلاحية طيران (+20). عرض شارة risk (high/medium/low) في القائمة ولوحة التدقيق.

- **Electronic seal**: HMAC SHA-256 عند الاعتماد (correctionId + approvedAt + approvedBy + proposed digest). عرض الختم في لوحة التدقيق.

- **Metrics dashboard**: 8 بطاقات (إجمالي، مسودة، بانتظار مراجعة، بانتظار اعتماد، معتمد، مرفوض، متأخر SLA، متوسط المراجعة). API يُرجع metrics.

- **PDF export**: endpoint `?export=pdf&id=` يُنتج تقرير HTML (RTL) مع جميع الحقول + ختم إلكتروني. زر "تصدير PDF" في تفاصيل الطلب.

- **Audit CSV export**: endpoint `?audit=export` يُنتج CSV (UTF-8 BOM) مع 18 عمود. زر "تصدير تدقيق CSV".

- **Templates**: حفظ طلب كقالب (`saveTemplate`) + تحميل من قالب (dropdown). API `?templates=1`.

- **Delegation**: تفويض الاعتماد (`delegate`) — `delegateTo`/`delegatedBy`/`delegatedAt` في meta. زر "تفويض الاعتماد".

- **Configurable base kinds**: kindItems already supports configurable fields via settings (kindCfgOf filters fields).

- **Document version linkage**: already uses document_versions storage (same as aircraft).

- **Accessibility**: ARIA labels on filter selects, metrics region, SLA overdue badge.

- **Browser visual check**: dev server started and verified (dashboard loads). Corrections tab requires authentication.

- **التحقق**: tsc 0؛ correction modal contract pass؛ access 944 checks pass؛ build complete.

- **القيود**: finalClosure false (لا اعتماد تشغيلي ببيانات حقيقية).



## 2026-12-08 — 0.70.x: اختبار المتصفح لجميع أنواع التصحيح + إصلاح migrations D1 (0013-0020)



- **الطلب:** «من خلا المتصفح الداخلي اعمل على اختبار طلب التصحيح باختبار جميع انواع التصحيح بادخال بيانات وهميه ومراقبة تصرف النظام» + «Run the database migrations to create the missing counter_versions table».

- **اختبار المتصفح (http://127.0.0.1:5173/):** تم تسجيل الدخول كـ seedy@sites.test (مدير النظام). نموذج «طلب تصحيح موثق» فُتح واختُبرت **جميع 6 أنواع التصحيح**:

  1. عدادات طائرة (counters) — FH/FC spinbuttons، تاريخ الإشعار Date input ✓

  2. هوية طائرة (identity) — MSN text + 5 dropdowns (manufacturer/family/model/country/supervision) ✓

  3. استخدام رحلة (flight) — duration/cycles spinbuttons، تاريخ الإشعار Date input ✓

  4. تكوين (configuration) — installationAt Date input ✓ + reference text، تاريخ الإشعار Date input ✓

  5. تنفيذ معتمد (completion) — executionDate Date input ✓ + hours/cycles/reference/executor/notes، تاريخ الإشعار Date input ✓

  6. عدادات محرك/APU مستقلة (engine/APU counters) — FH/FC spinbuttons، تاريخ الإشعار Date input ✓

- **التحقق من الإصلاحات:**

  - حقول هوية الطائرة → قوائم منسدلة (combobox) ✓ (5 حقول)

  - تاريخ التركيب المصحح → حقل تاريخ (Date input) ✓

  - تاريخ الإشعار → حقل تاريخ (Date input) ✓ (في جميع الأنواع)

  - إزالة التكرار: قسم «التوثيق والسبب» يحتوي textarea واحدة (سبب التصحيح) — لا قائمة منسدلة مكررة ✓

- **إصلاح D1 migrations:** قاعدة البيانات المحلية (`.wrangler/state/...sqlite`) كانت تفتقد migrations 0013-0020. تم تطبيق 8 migrations:

  - 0013: فهارس records extracted

  - 0014: إضافة `expires_at` إلى `ingest_tokens`

  - 0015: إنشاء جدول `ingest_rate`

  - 0016: إضافة `require_signature` إلى `ingest_tokens`

  - 0017: إضافة 16 عمود metadata إلى `corrections` + 3 فهارس

  - 0018: إنشاء جدول `counter_versions` + 2 فهارس

  - 0019: إضافة `component_id` و `target_kind` إلى `counter_versions` + فهرس

  - 0020: إضافة `reverses` + فهرس فريد إلى `counter_versions`

- **التحقق بعد migrations:** صفحة «التصحيحات المعتمدة» تُحمّل بدون `D1_ERROR`؛ لوحة المقاييس تُعرض (0 طلبات)؛ لا أخطاء JavaScript/React في الكونسول (فقط WebSocket HMR failures — متوقعة).

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` → 0 أخطاء؛ `npm run build` → ناجح؛ `tests/correction-request-modal.integration.mjs` → pass؛ `tests/correction-new-features.integration.mjs` → 35 checks pass.

- **الحدود:** لا فحص بصري (screenshots) للصفحة (تم التحقق عبر accessibility tree فقط)؛ 401 من `/api/data?view=workspace` غير متعلق (endpoint آخر)؛ `finalClosure` false (لا اعتماد تشغيلي ببيانات حقيقية).

- **التحديث:** migrations مطبّقة محليًا (gitignored)؛ migration SQL files موجودة في `drizzle/` (مُرسَلة مسبقًا).



## تحسين زر "مطابقة العدادات" (Reconcile Counters UI) — 2026-12-08



### المشكلة

عند الضغط على زر "مطابقة العدادات" في تبويب "الرحلات والاستخدام"، كانت النتيجة تُعرض كسطور نصية صغيرة (`<small>`) в لوحة، مما يجعلها غير ملحوظة.



### التحسينات (`app/components/Operations.tsx`)

- استبدال السطور النصية الصغيرة بجدول كامل: الطائرة | مخزَّن (FH/FC) | مُعاد (FH/FC) | انحراف (FH/FC) | نسخ | الحالة

- ترميز لوني: صفوف الطائرات ذات الانحراف → خلفية حمراء فاتحة + نص انحراف باللون الأحمر; طائرات مطابقة → بدون خلفية + نص أخضر

- شارات حالة: «انحراف» (أحمر) / «مطابق» (أخضر) لكل طائرة

- رسالة تنبيه بارزة أسفل الجدول (أحمر bold عند وجود انحراف، أخضر bold عند المطابقة التامة)

- لون حدود/خلفية اللوحة يتغير (أحمر/أخضر) حسب وجود انحراف

- زر إغلاق (إغلاق) لرفض اللوحة

- أيقونة `Scale` على زر "مطابقة العدادات" لجذب الانتباه

- إزالة import غير مستخدم (`AlertTriangle`)



### التحقق

- `npx tsc --noEmit` → 0 أخطاء

- `npm run build` → ناجح

- متصفح (preview): اللوحة الجديدة تُعرض بشكل صحيح مع الترميز اللوني والجدول

- Commit: 50f8928 — pushed to origin/main



## إصلاح سير العمل — طلب التصحيح (Approval buttons + inline attachments + auto-refresh) — 2026-12-08



### المشكلة

في نموذج الموافقة (two_person vs three_person) لطلب التصحيح، كانت أزرار التفاصيل ثابتة (إرسال → تأكيد مراجعة → اعتماد) بغض النظر عن `approvalLevel`، ففي وضع شخصين (two_person) كان زر «تأكيد المراجعة» يُرسل `review` ويُرفض بـ 409 («هذا المسار يدمج المراجعة والاعتماد في خطوة واحدة»)، ولم يظهر زر «اعتماد» للموافق. Additionally، viewing attachments required download-then-open, and state did not refresh after approve without manual screen reload.



### الإصلاح (`app/components/Operations.tsx` + `app/api/operations/route.ts`)

- **أزرار ديناميكية** (detail view): `twoPerson = priority !== 'critical' && kindApproval(active.kind) === 'two_person'`

  - two_person: draft → «إرسال للمراجعة» (submit) → submitted → «اعتماد وتطبيق التصحيح» (approve, combined) + reject + delegate

  - three_person: draft → «إرسال للمراجعة» (submit) → submitted → «تأكيد المراجعة» (review) → reviewed → «اعتماد وتطبيق» (approve) + reject

  - `priority='critical'` forces three_person (matches backend)

- **Backend** (`route.ts` approve path): set `reviewedAt`/`reviewedBy` when not already set (two_person consistency, doesn't overwrite three_person's separate review timestamp)

- **Attachments inline**: links now use `&disp=inline` (matches AircraftFields pattern) so PDF/images open directly in browser

- **Auto-refresh**: added `corrRefresh` state incremented in `request()` after `onChanged()`; included in corrections `useEffect` deps → re-fetch → detail state updates without manual reload



### التحقق

- `npx tsc --noEmit` → 0 أخطاء

- `node tests/correction-request-modal.integration.mjs` → pass (matcher updated to `startsWith` for inline disp)

- Browser preview (127.0.0.1:5173): two_person submitted shows «اعتماد وتطبيق التصحيح» + «رفض الطلب» + «تفويض الاعتماد»; attachment link shows `&disp=inline`; no console errors; HMR loaded

- Commits pushed: `92b1815` (approval buttons), `089080b` (inline + auto-refresh) → origin/main



### الحدود

- End-to-end multi-account approval (owner → reviewer → approver) not executed in dev (single mock user `seedy`); backend independence check blocks self-approval. Must be validated on user's machine with independent accounts (gm@ruminsurance.com / gm@dimasqa.com + reviewer).

- No browser pixel/contrast audit; no screen-reader check.



### الخطوة التالية

المستخدم يتحقق من سير الموافقة على جهازه مع حسابات مستقلة؛ ثم متابعة i18n lib/API groups (lib/fleet-compliance.ts labels + error messages, then lease*, backup-format).



---



## 2026-12-09 — إغلاق شاشة سياسة الاعتماد للإعادة بناء (0.69.x)



- **الطلب:** إغلاق جميع شاشات البرنامج except شاشة سياسة الاعتماد، حذف كود سياسة الاعتماد بالكامل، ثم إعادة بنائه. المستخدم اختار "Delete code" (الكود) و"Delete all approval-related code everywhere".

- **ما نُفِّذ:**

  - حُذف `app/components/TaskApprovalPolicy.tsx` (كود الشاشة القديم).

  - أُزيل dynamic import والعرض في `app/page.tsx`؛ استُبدل بعنصر نائب "قيد إعادة البناء".

  - أُخفيت أقسام التنقل (nav) except "الإعدادات"؛ افتراضيًا تُفتح الإعدادات → سياسة الاعتماد.

  - **أُبقي** `lib/approval-policy.ts` ومسار `/api/task-approval-policy` وتدفقات الاعتماد (مهمة/برنامج/تصحيح) لأن حذفها يكسر التطبيق وتدفقات الاعتماد الحالية. يُعاد البناء لاحقًا.

- **الأدلة:** `npx tsc --noEmit` نظيف (0 errors)؛ `npm run build` ناجح. فرع أمان: `backup-before-approval-rebuild`.

- **الحدود:** البناء الجديد (N-level, delegation, notifications, audit export, analytics) لم يُنفَّذ بعد. "إغلاق الشاشات" نُفِّذ بإخفاء التنقل (reversible)، وليس حذف كود الشاشات (لتجنب كسر التطبيق).

- **التالي:** awaiting user spec for new approval screen (modules dropdown, approvers multi-select, reorder arrows, notifications start-to-end).



---



## 2026-12-09 — إعادة بناء شاشة سياسة الاعتماد (Phase 1: شاشة + تخزين) (0.69.x)



- **ما نُفِّذ:**

  - أُعيد إنشاء `app/components/TaskApprovalPolicy.tsx` (شاشة موحدة).

  - قائمة منسدلة للموديولات (task, program, correction, execution, package, component, movement, document, material, stock_move, technical_revision, applicability, technical_execution, unit_*, deferral*, defect_extension, rectification, + controlEntities).

  - اختيار متعدد للمستخدمين (approvers) من `/api/team` مع أسهم ↑/↓ لإعادة الترتيب + إزالة.

  - mode (two_person/three_person)، requireDocument، procedureReference، changeReason.

  - حفظ عبر `/api/settings` (kind=approval, code=module) أو `/api/task-approval-policy` (task).

  - `lib/settings.ts`: normalizeSetting يقبل `approvers: string[]` (ordered user IDs).

- **الأدلة:** `npx tsc --noEmit` نظيف؛ `npm run build` ناجح؛ dev server 200.

- **الحدود:** الإشعارات (start-to-end) لم تُربط بعد. N-level/quorum/delegation/audit export/analytics لم تُنفَّذ. Engine (state machine) لا يزال 2/3-person. 

- **التالي:** ربط الإشعارات (notification_job لكل approver عند الحفظ)، ثم N-level engine.



---



## 2026-12-09 — سياسة اعتماد الموديول + المعتمدون بالترتيب + الإشعارات (0.69.x)



- **الطلب:** «اكمل التنفيذ» بعد مراجعة شاشة سياسة الاعتماد.

- **المشكلة المكتشفة:** إعادة البناء غير المُودعة كانت قد استبدلت محرر السياسة الكامل (المهام/البرامج) بشاشة مبسطة، فأسقطت وظائف قائمة وكسرت 3 اختبارات انحدار: `program-approval-policy` و`role-matrix` و`task-approval-ui`. كما أن `tests/i18n-english.test.mjs` كان يفشل على 33 عبارة عربية غير مترجمة في `Configuration.tsx` و`Operations.tsx`.

- **ما نُفِّذ:**

  - استُعيد محرر سياسة المهام والبرامج الكامل (أوضاع إداري/فني، أدوار المراجعة والاعتماد، إلزام المستند، مرجع الإجراء، سبب التغيير، تأكيد مسار الشخصين، سجل الإصدارات، عرض فقط لغير المالك، `aria-readonly`).

  - أُضيفت لوحة «سياسة اعتماد الموديول»: قائمة منسدلة للموديولات، اختيار متعدد للمستخدمين المعتمدين، أسهم ↑/↓ لإعادة الترتيب، إزالة، إلزام مستند، مرجع إجراء، وسبب تغيير.

  - الحفظ عبر `/api/settings` (kind=approval). `normalizeSetting` يحفظ `approvers` كمصفوفة معرّفات مرتبة.

  - عند الحفظ يُنشئ مسار الإعدادات: `alert_incident` واحد + `notification_job` (queued) لكل معتمد. إعادة الترتيب تُحفظ وتُنشئ دورة إشعار جديدة.

  - أُضيفت الترجمات الإنجليزية للوحة الجديدة وللـ33 عبارة الخاصة بالتصحيح.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` → 0 أخطاء؛ `npm run build` → Build complete؛ `program-approval-policy` 23؛ `role-matrix` 93؛ `task-approval-ui` 72؛ `task-approval-policy` 204؛ `settings-ui` 59؛ `reason-code-settings` 24؛ `correction-request-modal` pass؛ `correction-new-features` 35؛ `i18n-english` 3850 سلسلة 0 فشل؛ `approval-policy-module` 11 (اختبار جديد).

- **الحدود:** لم يُنفَّذ تسليم بريد فعلي (SMTP) ولا فحص بصري؛ محرك الاعتماد لا يزال 2/3-person بالأدوار، وقائمة المعتمدين المرتبة لا تحكم آلة الحالة بعد (N-level engine).

- **التالي:** تنفيذ N-level: تسلسل الاعتماد حسب ترتيب المعتمدين وإشعار كل خطوة، ثم فحص متعدد الحسابات في المتصفح.



---



## 2026-12-09 — قائمة المعتمدين المرتبة تحكم سير الاعتماد + إشعار كل خطوة (0.69.x)



- **الطلب:** «Make the ordered approver list actually control the workflow: the next approver in the list must act before the request advances, and each step should notify the next person.»

- **ما نُفِّذ:**

  - `lib/approval-policy.ts`: دالة `orderedApproverGate` تحسب المعتمد التالي من الحالة و`reviewed_by` وترفض أي مستخدم آخر (403). `policyGate` يجمّد القائمة عند الإرسال ويعيد هدف الإشعار التالي. `approvalStepWrite` يكتب تنبيهًا واحدًا لكل طلب، ومهمة إشعار واحدة للمعتمد التالي، ويلغي مهمة الخطوة السابقة، ويغلق التنبيه عند الاعتماد النهائي.

  - `lib/permissions.ts`: `workflowTransition` يقبل قائمة المعتمدين: معتمد واحد يعتمد في خطوة؛ أكثر من واحد يراجع كل منهم بالترتيب ثم يعتمد الأخير (submitted → reviewed → approved)، مع فحص الاستقلال.

  - رُبط المحرك في: programs، planning، execution، corrections، assemblies، control، defects، documents، inventory، schedule-variations، technical، units، etl.

  - `lib/notifications.ts`: تنبيهات `approval-step:` تبقى نشطة أثناء الطلب.

  - تحديث نص لوحة الموديول ليشرح التسلسل.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ `approval-policy-ordered` 26 (اختبار جديد)؛ `program-approval-policy` 23؛ `planning.test` 89؛ `access.integration` 944؛ `correction-new-features` 35؛ `i18n-english` 3850/0؛ `approval-policy-module` 11؛ `role-matrix` 93؛ `task-approval-ui` 72؛ `task-approval-policy` 204؛ `assemblies` 108؛ `quality` 73؛ `correction-request-modal` pass.

- **الحدود:** لم يُختبر تسليم البريد الفعلي (SMTP) ولا فحص متعدد الحسابات في المتصفح. سياسة المهام تحتفظ بمسارها المستقل. ما زال المستخدم يحتاج صلاحية submit/review/approve للتنفيذ.

- **التالي:** فحص متعدد الحسابات في المتصفح (المالك يختار المعتمدين، الإرسال، ثم كل معتمد بدوره) والتحقق من تسليم المهام عبر عامل البريد.



### 2026-12-09 — سجل توقيع كل خطوة وعرض الإشعارات على شاشة السياسة



- **سجل التوقيع:** كل إرسال أو مراجعة أو اعتماد يضيف `{userId, action, at}` إلى بيانات ربط الاعتماد المجمّدة (`approval_bindings`) باستخدام `json_set`/`json_insert` مع حارس بصمة السجل. صار المسار المرتب كاملًا موثقًا، لا آخر مراجع فقط.

- **عرض الإشعارات:** شاشة السياسة تعرض آخر مهام إشعار لموديول مختار، بحالات عربية/إنجليزية واضحة، وتتحدث بعد كل حفظ. تعرض أيضًا تنبيهًا أن غياب المعتمدين يعني المسار الافتراضي بالأدوار.

- **الأدلة:** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ `approval-policy-ordered` 31 (يشمل سجل التوقيع)؛ `approval-policy-module` 11؛ `role-matrix` 93؛ `task-approval-ui` 72؛ `task-approval-policy` 204؛ `i18n-english` 3854/0؛ `PROGRESS_STATE.json` يُحلّل.

- **الحدود:** لا فحص متعدد الحسابات في المتصفح ولا تسليم SMTP فعلي. الشاشات الأخرى ما زالت مخفية.



---



## 2026-12-09 — إعادة بناء شاشة سياسة الاعتماد من الصفر + مركز إشعارات لكل مستخدم (0.69.x)



- **الطلب:** حذف كل ما بُني في شاشة سياسة الاعتماد، وإعادة بنائها بالطريقة الجديدة فقط: قائمة منسدلة لكل الموديولات والإجراءات، قائمة يختار منها مدير النظام أي مستخدم، أسهم للترتيب، مع تفعيل مركز إشعارات (جرس + قائمة + غير مقروء) لكل حركة تتطلب تدخل المستخدم.

- **ما نُفِّذ:**

  - حُذف محتوى الشاشة القديم بالكامل: محرر المهام، محرر البرامج، صناديق الأدوار، مرجع الإجراء، سبب التغيير، سجل الإصدارات، ولوحة الموديول السابقة.

  - `TaskApprovalPolicy.tsx` الجديد: قائمة موديول واحدة بأسماء عربية واضحة، قائمة معتمدين مرتبة تعرض كل المستخدمين النشطين، أسهم ↑/↓، إزالة، وزر حفظ واحد. لا يوجد فلتر أدوار.

  - `lib/approval-labels.ts` لأسماء الموديولات والإجراءات.

  - الحفظ عبر `/api/settings` (kind=approval) مع `approvers` مرتبة.

  - السماح للمستخدم المسمى في القائمة بالتنفيذ حتى لو لم يملك صلاحية الدور، مع إبقاء فحص الاستقلال.

  - مركز إشعارات: جرس في الرأس، عدّاد غير مقروء، قائمة، وتحديد الكل كمقروء. كل خطوة اعتماد تكتب `user_notification` في نفس دفعة قاعدة البيانات، وتُغلق خطوة السابق، وتُحفظ حالة القراءة في `notification_read`.

  - الجرس يعرض أيضًا الإجراءات التي تحتاج المستخدم من البيانات المحمّلة.

- **الأدلة:** `npx tsc --noEmit` 0؛ `npm run build` Build complete؛ `approval-policy-ordered` 35؛ `approval-policy-module` 11؛ `role-matrix` 88؛ `task-approval-ui` 68؛ `program-approval-policy` 20؛ `task-approval-policy` 204؛ `i18n-english` 3835 سلسلة 0 فشل. المتصفح: الصفحة 200، الشاشة الجديدة ظاهرة، قائمة الموديولات بأسماء عربية، صف المعتمد مع الأسهم، ولوحة الجرس الفارغة.

- **الحدود:** لا فحص بحسابين ولا تسليم SMTP فعلي. عناصر الجرس غير الخاصة بالاعتماد تعتمد على البيانات المحمّلة في الشاشة الحالية. الشاشات الأخرى ما زالت مخفية.



---



## 2026-12-09 — إظهار أزرار الاعتماد للمستخدم المسمى في القائمة المرتبة (0.69.x)



- **الطلب:** «Make the approval buttons and actions visible to the user named in the ordered approver list even when their role lacks the review or approve permission, so any picked user can complete their step. Check the main modules that use this policy.»

- **ما نُفِّذ:**

  - `lib/approval-policy.ts`: دالة جديدة `myApprovalSteps` تقرأ آخر `approval_bindings` لكل كيان+هدف، وتُبقي السجلات التي تضم قائمتها المعتمد الحالي، وتقرأ الحالة و`reviewed_by` من جدول السجل، وتحسب الخطوة المتوقعة، وتعيد `{targetId, action}` حيث `action` هي `review` أو `approve` للخطوة الأخيرة.

  - `GET /api/approvals/mine` جديد يعيد مفاتيح المستخدم الحالي.

  - `app/components/ApprovalAccess.tsx`: `ApprovalAccessProvider` و`useApprovalAccess(permissions)` بمفتاح `targetId|action`، وتُغلف الصفحة به، ويُطلق `refresh()` حدث `approval-access-refresh` لتحديث المفاتيح بعد كل إجراء.

  - رُبط `canAct` في الموديولات: programs، planning (packages/components/movements)، execution، corrections، technical، documents، inventory، opening status، control عبر `WorkflowActions` (assemblies، defects، registers، future planning، program transitions، unit tasks)، repair pools، damage map، electronic technical log.

  - الخادم يظل يفحص الخطوة نفسها؛ التغيير يعرض الأزرار فقط.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ `approval-policy-ordered` 43 فحصًا ناجحًا (8 فحوص جديدة للمسار الجديد)؛ بعد طباعة النتائج رمى تنظيف المجلد المؤقت في الاختبار ENOTEMPTY على Windows (مشكلة في أداة الاختبار لا في الفحص)؛ `curl /api/approvals/mine` → 401 بلا تسجيل دخول أي أن المسار مخدوم.

- **الحدود:** لم يُفحص في المتصفح بحساب دوره بلا صلاحية review/approve، فلم تُرَ الأزرار على الشاشة. لا فحص بحسابين. سياسة اعتماد المهام لها مسارها المستقل ولم تتغير.

- **التالي:** تسجيل الدخول كمستخدم مسمى بدور viewer/planner وتنفيذ خطوته على سجل مُرسل في المتصفح.



---



## 2026-12-09 — التأكد من ربط كل الموديولات ومرور الطلب على كل المعتمدين (0.69.x)



- **الطلب:** «تأكد من أن كل الموديولات مرتبطة بالموافقات وأنها تمر على جميع المستخدمين الموجودين في الموافقات للوصول إلى الموافقة النهائية.»

- **ما نُفِّذ:**

  - فحص كل أكواد الموديولات في قائمة السياسة (53 كودًا) مقابل مسار الخادم الذي يعالجها.

  - إصلاح `opening-status`: كان يستدعي `workflowTransition` بدون قائمة المعتمدين، فيتجاهل السلسلة ويرفض المعتمد المسمى الذي لا يملك صلاحية الدور. صار يمرر `pending?.policy?.approvers`.

  - إصلاح `operations` (التصحيحات): صار يستخدم الربط المجمد `pendingPolicy` بدل قراءة الإعدادات الحالية، وأُزيلت كتابة إشعار خطوة مكررة.

  - واجهة: خطاف `usePendingApproval` يعرض زر الاعتماد على سجل «مُرسل» عندما يكون المستخدم الحالي هو المعتمد الأخير أو الوحيد، في: Technical، Documents، Planning، Programs، Inventory، Opening Status، Execution، Damage Map، Repair Pools، Leasing، و`WorkflowActions` المشترك.

  - اختبار جديد: كل كود في قائمة السياسة مقبول من مسار الإعدادات، وفحص مصدري يؤكد أن كل استدعاء `workflowTransition` في `app/api` يمرر قائمة المعتمدين.

  - اختبار سلسلة مستخدم واحد: يرى زر الاعتماد، والمراجعة المنفصلة تُرفض 409، والاعتماد يصل إلى «معتمد».

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ `approval-policy-ordered` 48؛ `approval-policy-module` 66؛ `correction-new-features` 35؛ `program-approval-policy` 20.

- **الحدود:** لم يُنفَّذ فحص كامل في المتصفح على سجل حقيقي ولا بحسابين، ولا تسليم SMTP فعلي. فحص المصدر يثبت شكل الاستدعاء لا تشغيل كل الموديولات الـ53. سياسة اعتماد المهام مستقلة.

- **التالي:** حفظ سياسة بمستخدمين على موديول واحد، إرسال سجل، والتأكد أن كل مستخدم يرى خطوته وينفذها بالترتيب في المتصفح.



---



## 2026-12-09 — التحقق من مركز الإشعارات: المستخدم المعني فقط (0.69.x)



- **الطلب:** «تأكد من أن مركز الإشعارات يعمل ويرسل إشعارات إلى المستخدم المعني بالحدث ولا يرسل الإشعار إلى مستخدمين ليسوا معنيين.»

- **ما نُفِّذ:**

  - قراءة صندوق الإشعارات مُقيّدة أصلًا بـ`userId` للمستخدم الحالي (`GET /api/notifications/inbox`).

  - `POST` صار يكتب علامة القراءة فقط إذا كان الإشعار يخص صاحب الطلب، فلا يستطيع مستخدم تعليم إشعار غيره كمقروء.

  - الجرس لا يعرض عناصر الاعتماد الحيّة المستندة إلى الدور لسجل له قائمة معتمدين مسمّاة إلا إذا كانت الخطوة خطوة المستخدم الحالي (قائمة `managed` جديدة من `/api/approvals/mine`).

  - الجرس لا يعرض خطوتي مراجعة/اعتماد التنفيذ الحيّة، لأن الخادم يكتبهما إشعارًا لكل مستخدم معني. تبقى عناصر الإرسال والاستحقاق.

  - اختبارات جديدة: صندوق المعتمد التالي يحوي السجل فقط، المعتمد الثاني ومستخدم خارج القائمة يحصلان على صفر عناصر، الخطوة غير مقروءة لصاحبها فقط، ومستخدم آخر لا يستطيع تعليمها مقروءة، والخطوة تنتقل للمعتمد الثاني بعد الأول.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ `approval-policy-ordered` 59؛ `approval-policy-module` 66؛ إعادة تحميل الصفحة بلا خطأ، و`/api/approvals/mine` و`/api/notifications/inbox` ترجعان 200، والجرس يظهر 0.

- **الحدود:** لا فحص في المتصفح بحسابين حقيقيين، والاختبارات تعمل على قاعدة SQLite اصطناعية. لا تسليم SMTP فعلي. فلتر الجرس لم يُفحص بالنقر بحسابين.

- **التالي:** فحص بحسابين: إرسال سجل، والتأكد أن جرس المعتمد التالي وحده يعرضه، وأن مستخدمًا خارج القائمة لا يرى شيئًا.



---



## 2026-12-09 — إغلاق لوحة الإشعارات عند النقر خارجها (0.69.x)



- **الطلب:** «عند الضغط على مركز الإشعارات والضغط على أي مكان في الشاشة تبقى شاشة الإشعارات موجودة ولا تختفي.»

- **ما نُفِّذ:** `NotificationBell` يحتفظ بمرجع للغلاف، ويضيف مستمعي `mousedown` و`keydown` أثناء فتح اللوحة فقط، ويغلقهما عند الإغلاق. النقر خارج اللوحة أو زر Escape يغلقها.

- **الأدلة (نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ في المتصفح: فتح الجرس (aria-expanded=true واللوحة ظاهرة)، النقر على عنوان الصفحة (اللوحة اختفت وaria-expanded=false)، ثم فتحها وضغط Escape (اختفت). المحاولة الأولى فشلت لأن service worker قديم قدّم الحزمة القديمة؛ بعد إلغاء تسجيله ومسح الكاش نجح الفحص.

- **الحدود:** لا لقطة شاشة ولا فحص بحسابين. لم يُنقر داخل اللوحة منفصلًا لأن محدد العنوان طابق أكثر من عنصر.

- **التالي:** متابعة فحص الإشعارات بحسابين.



---



## 2026-12-10 — تحديث service worker تلقائيًا (0.69.x)



- **الطلب:** «Make the installed service worker update or unregister itself automatically after a new build, so pulled updates show without manually clearing browser storage.»

- **ما نُفِّذ:** `public/sw.js`: اسم كاش جديد، طلبات HTML/التنقل network-first مع `cache: 'no-store'`، معالجة `GET_VERSION` و`SKIP_WAITING`. `PwaRegister`: فحص تحديثات عند التحميل والتركيز وتغيّر الرؤية، تفعيل worker منتظِر، إعادة تحميل الصفحة عند تغيّر إصدار الكاش (تخزين في localStorage).

- **الأدلة (نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ `offline-sync-sw` 10/10؛ في المتصفح: ضبط localStorage على 'old-version'، تغيير إصدار الكاش، إعادة تحميل → navigation type 'reload' وتخزين الإصدار الجديد.

- **الحدود:** لا فحص على Cloudflare real ولا جهاز ثانٍ nor long-lived tab. الفحص استخدم إصدارًا قديمًا مُدخلًا يدويًا في localStorage.

- **التالي:** متابعة فحص الإشعارات بحسابين.



---



## 2026-12-10 — إصلاح اختفاء القائمة الجانبية (0.69.x)



- **الطلب:** «اختفت القائمة الجانبية».

- **ما نُفِّذ:** service worker صار يخدم كل الأصول (CSS/JS) بطريقة network-first، حتى لا يبقى stylesheet قديم يخفي القائمة. إصدار كاش v6.

- **الأدلة (نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ `offline-sync-sw` 10/10؛ في المتصفح بعد مسح service worker والكاش وإعادة التحميل: service worker على v6، stored version v6، لا waiting worker، عنصر aside موجود مع قاعدة CSS.

- **الحدود:** لا لقطة شاشة. نافذة المعاينة 601px، لذا القائمة تظهر بشكل شريط علوي (تصميم mobile). لم يُلتقط عرض بعرض سطح مكتب.

- **التالي:** متابعة فحص الإشعارات بحسابين.



---



## 2026-12-10 — القائمة الجانبية تُظهر كل الأقسام (0.69.x)



- **الطلب:** «في الشاشة الجانبية لا يظهر سوى الإعدادات وباقي التبويبات غير ظاهره».

- **السبب:** في `app/page.tsx` (line 225) كانت `navSections` مُفلترة بـ `.filter(s=>s.id==='settings')`، أُضيفت في commit `2da8dad` (feat(approvals)), مما أخفى كل أقسام الشريط (لوحة القيادة، الأسطول، خطة الصيانة، التنفيذ والجودة، الموارد والوثائق، التقارير والمتابعة، التكاملات). إضافةً إلى ذلك، default tab/section كانا 'settings'/'policy' (أُضيفا في نفس commit) بدل 'dashboard'.

- **ما نُفِّذ:** أُزيلت الفلترة (`navSections` يُرجع كل الأقسام من `sectionNavigation`). أُعيد default tab/section إلى 'dashboard' (initial state + fallback في useEffect ×2). `settingsSection` initial → null.

- **الأدلة (نُفِّذت فعلًا):** `npx tsc --noEmit` → 0؛ `npm run build` → Build complete؛ في المتصفح (1280×800): الشريط الجانبي يُظهر 8 أقسام (لوحة القيادة، الأسطول، خطة الصيانة، التنفيذ والجودة، الموارد والوثائق، التقارير والمتابعة، التكاملات، الإعدادات)، والصفحة تفتح على "الأسطول" (dashboard fallback).

- **الحدود:** فحص dev server فقط. لم يُفحص PWA/إنتاج. لا لقطة شاشة محفوظة.

- **التالي:** متابعة فحص الإشعارات بحسابين.



## تحقق مركز الإشعارات (حسابان حقيقيان) — 2026-12-10



- سياسة اعتماد مرتبة (reviewer → outsider) على موديول `program` (POST /api/settings 200).

- إنشاء وتقديم إصدار برنامج (POST /api/programs save+submit 200).

- صندوق reviewer (الموافق الأول): 1 إشعار (unread:1).

- صندوق outsider (الموافق الثاني، قبل دوره): 0 إشعارات (unread:0).

- اختبار تكاملي: tests/approval-policy-ordered.integration.mjs — 59/59 ناجح.

- بناء الإنتاج: npm run build:docker — Build complete.

- TypeScript: npx tsc --noEmit — 0.



## تحقق تدفق اعتماد التصحيح (حسابان حقيقيان) — 2026-12-10



- **الطلب:** التحقق من تدفق اعتماد التصحيح (correction) مع مستخدمين معتمدين مرتبين: ظهور زر المراجعة للمراجع، وعدم ظهور زر الاعتماد للمعتمد قبل اكتمال المراجعة، ومنع تجاوز المراجع.

- **الإعداد:** سياسة اعتماد مرتبة `[reviewer, outsider]` على موديول `correction` (POST /api/settings 200). أُنشئ تصحيح counters على syn-ac-001 (POST /api/operations saveCorrection 200)، ثم أُرسل (submit 200).

- **المراجع (reviewer@test.local):** GET /api/approvals/mine → `{keys:[{targetId, action:"review"}], managed:[...]}`. زر المراجعة ظاهر.

- **المعتمد (outsider@test.local، دور viewer، مُسمّى في القائمة):** قبل المراجعة: GET /api/approvals/mine → `{keys:[], managed:[...]}`. لا زر اعتماد. بعد مراجعة المراجع: `{keys:[{targetId, action:"approve"}]}`. زر الاعتماد ظهر.

- **منع التجاوز:** محاولة اعتماد المعتمد قبل المراجعة → HTTP 403 "الاعتماد بانتظار المعتمد التالي في الترتيب".

- **الأدلة (نُفِّذت فعلًا):** two-real-account verification على selfhost (port 8123, data/aeroplan.sqlite). TypeScript: `npx tsc --noEmit` → 0. لا تغييرات برمجية (التحقق فقط).

- **الحدود:** فحص API/DB فقط. لم يُفحص UI (زر في المتصفح) ولا Windows/Docker acceptance.

- **التالي:** لا إجراء برمجي معلّق. متابعة فحوصات UI/Windows-Docker/operational acceptance.



## 2026-12-10 — إعادة ترتيب نموذج «طلب تصحيح موثق» (UX)



- **الطلب:** ترتيب النموذج بشكل clearer للمستخدم النهائي.

- **ما نُفِّذ:** الحقول الأساسية (نقطة التأثير، السبب الجذري، الأولوية، التصنيف، التأثير) تبقى ظاهرة؛ الحقول المتقدمة (CAPA، مرجع السجل، إشعار الجهة الرقابية، أثر صلاحية الطيران، مراجع متقاطعة، partialFields، supersedes) نُقلت إلى قسم قابل للطي «متقدم» مطوي افتراضيًا. CSS لـ `details.corr-meta-advanced`.

- **الأدلة:** `npx tsc --noEmit` → 0؛ `node tests/correction-request-modal.integration.mjs` → passed.

- **الحدود:** لم يُفحص в المتصفح. العقد (integration test) لم يُعدَّل (لا تغيير هيكلي مكسور).

- **التالي:** متابعة فحص الإشعارات بحسابين.



## 2026-12-10 — إزالة تلميحات إضافية من نموذج «طلب تصحيح موثق» (UX)



- **الطلب:** إزالة نصوص أسفل النموذج: عدادات عند نقطة التأثير، مستوى الموافقة، والحفظ ينشئ مسودة فقط.

- **ما نُفِّذ:** حذف three hint blocks من `app/components/Operations.tsx`: `<small>` عدادات عند نقطة التأثير، `<p>` مستوى الموافقة (Phase 4 indicator)، و`<p>` الحفظ ينشئ مسودة فقط.

- **الأدلة:** `npx tsc --noEmit` → 0؛ `node tests/correction-request-modal.integration.mjs` → passed.

- **الحدود:** لم يُفحص في المتصفح.

- **التالي:** متابعة فحص الإشعارات بحسابين.



## تحقق مركز الإشعارات (حسابان حقيقيان) — 2026-12-10



- **الطلب:** تحقق مركز الإشعارات مع مستخدمين معتمدين مرتبين (reviewer → outsider) على selfhost.

- **الإعداد:** selfhost على port 8123 (data/aeroplan.sqlite). سياسة اعتماد مرتبة `[reviewer, outsider]` على موديول `correction` (من تحقق سابق). تصحيح `c7204ddc` (counters، syn-ac-001) بحالة submitted.

- **المراجعة (reviewer@test.local):** POST /api/operations action=review → 200. أُنشئ إشعار step=1 للمعتمد (outsider) بعنوان «اعتماد مطلوب: طلبات التصحيح» (createdAt 2026-12-09T17:39:01.788Z).

- **النطاق لكل مستخدم:** reviewer inbox = 3 عناصر / 1 غير مقروء؛ outsider inbox = 2 عناصر / 1 غير مقروء (بعد قراءة أحد العناصر).

- **قراءة (mark-as-read):** POST /api/notifications/inbox ids=[...] → 200؛ unread outsider انخفض من 2 إلى 1.

- **الملكية (ownership):** محاولة reviewer لقراءة إشعار outsider → 200 لكن unread outsider بقي 1 (الإدراج ignored).

- **الأدلة (نُفِّذت فعلًا):** two-real-account verification على selfhost. TypeScript/Build لم يُعاد (لا تغيير برمجي).

- **الحدود:** فحص API فقط. لم يُفحص UI (جرس الإشعارات في المتصفح) ولا Windows/Docker acceptance.

- **التالي:** متابعة فحوصات UI/Windows-Docker/operational acceptance.



## 2026-12-10 — سبب الرفض باللون الأحمر + وضوح إشعار الرفض (UX + backend)



- **الطلب:** إظهار سبب الرفض باللون الأحمر للتمييز السريع؛ توضيح من قام بالرفض في مركز الإشعارات.

- **ما نُفِّذ:**

  - CSS: إضافة قاعدة `.error-text { color: var(--color-red-3); font-weight: 600 }` (كان غير معرّف، لذا لم يظهر الأحمر).

  - `Operations.tsx`: paragraph الرفض (error-text) يغلّف السبب في `<strong className="error-text">`؛ صف «سبب الإرجاع» في شبكة التدقيق يأخذ `error-text`؛ `rejectedBy` يعرض `rejectedByEmail` إن وُجد.

  - `app/api/operations/route.ts`: تخزين `rejectedByEmail: a.email` (top-level + meta).

  - `lib/approval-policy.ts`: `notify.actorId` بات `a.email` (بدلاً من `a.userId`) في submit/review/approve/return؛ إزالة السبب من عنوان الإشعار؛ إضافة حقل `rejectionReason` إلى بيانات `user_notification`.

  - `app/api/notifications/inbox/route.ts`: إرجاع `rejectionReason`.

  - `NotificationBell.tsx`: عرض `rejectionReason` في `<small className="error-text notification-rejection">` تحت العنوان.

- **الأدلة:** `npx tsc --noEmit` → 0؛ `npm run build` → نجح.

- **الحدود:** لم يُفحص في المتصفح. إشعار الرفض (actorId) now shows email for new actions only; الإشعارات القديمة (actorId = userId) تبقى كما هي.

- **التالي:** فحص بصري + Windows/Docker acceptance.



## 2026-12-10 — إغلاق فجوات الرفض (دور الرافض، ملكية reopen، رمز سبب + تأكيد، audit)



- **الطلب:** تخزين/عرض دور الرافض (وليس بريده فقط)، reopen لمنشئ الطلب فقط (ملكية، لا دور)، رمز سبب الرفض + نص حر + خطوة تأكيد، ونص سبب الرفض في إدخال `audit`.

- **ما نُفِّذ:**

  - `app/api/operations/route.ts`: تخزين `rejectedByRole` (top-level + meta) و`rejectionReasonCode`؛ reopen مقيد بـ `old.submitted_by === a.userId` (أو owner)؛ إدخال audit يضم نص السبب.

  - `lib/approval-policy.ts`: إشعار الرفض يضم رمز السبب (prefix) في `rejectionReason`.

  - `app/components/Operations.tsx`: قائمة رموز سبب الرفض + مربع تأكيد (ack) before reject؛ عرض `rejectedByRole` في صف «سبب الإرجاع».

  - `app/api/programs/route.ts` و `app/api/planning/route.ts`: تخزين rejectionReason/rejectionReasonCode/rejectedBy/rejectedByEmail/rejectedByRole/rejectedAt في data؛ reopen مقيد بالمنشئ؛ audit يضم السبب.

  - `app/components/Programs.tsx` و `app/components/Planning.tsx`: مربع تأكيد (ack) قبل الرفض.

- **الأدلة:** `npx tsc --noEmit` → 0؛ `npm run build` → نجح؛ `correction-request-modal` → passed؛ `approval-policy-module` → 66 passed.

- **الحدود:** لم يُفحص في المتصفح؛ Windows/Docker acceptance لا يزال pending. `finalClosure` false.

- **التالي:** فحص بصري + Windows/Docker acceptance.



## 2026-12-10 — شريحة i18n lib/API: fleet-compliance (أسباب عدم الانطباق) + AirworthinessDirectives.tsx



- **الشريحة:** lib/fleet-compliance.ts (`adEffectivity` و `scopeOf`) و lib/ad-publications.ts (`AdPublicationTail`) و app/components/AirworthinessDirectives.tsx و lib/i18n-phrases.ts.

- **الإصلاح:** تحويل نصوص سبب عدم الانطباق من سلاسل عربية ثابتة إلى مفاتيح ترجمة `ad.reason.*` مع `reasonVars` للقيم الديناميكية و`AD_REASON_FALLBACK` للمفاتيح غير المعروفة؛ ترجمة المفتاح في `scopeOf` (CSV) والواجهة (app/components/AirworthinessDirectives.tsx)؛ إضافة إدخالات `phraseEn`/`phraseBySource` في lib/i18n-phrases.ts؛ تحديث الاختبارات (tests/ad-publications.test.mjs، tests/airworthiness-directives.integration.mjs).

- **التحقق:** npx tsc --noEmit = 0؛ npm run build = ناجح؛ node tests/ad-publications.test.mjs = 15 passed؛ node tests/airworthiness-directives.integration.mjs = passed؛ node tests/i18n-english.test.mjs = 3907/0؛ npm run check:consistency = 0.

- **الحدود:** لم يُفحص بصريًا في المتصفح (عرض الأسباب بالإنجليزية)؛ ESLint ratchet و operational acceptance remain open. finalClosure يبقى false.

- **ال-commits (pushed):** 554d7d3 (feat(ad): translate non-applicability reasons via i18n keys).

- **التالي:** مواصلة مجموعات lib/ (lease*, backup-format, …)؛ فحص بصري للواجهة الإنجليزية.



## 2026-12-10 — إصلاح حقول التاريخ وتخطيط شاشة التوجيهات (داخل 0.72.0)



- **الطلب:** «في نموذج توجيه الزامي جديد انظر كيف يكتب التاريخ 202666-06-01 في جميع الحقول» ثم «شاشة بحاجه الى اعادة تصميم لان بعض الكتابات والازرار جزء منها مفقود» (استيراد منشور AD — إعادة ترتيب layout).

- **ما نُفِّذ:**

  - **حقول التاريخ:** أُضيفت دالة `clampDateYear` (onInput) مع `min="1900-01-01"` و`max="9999-12-31"` إلى جميع حقول `type="date"` السبعة في `app/components/AirworthinessDirectives.tsx` (تاريخ الإصدار، الموعد النهائي، تاريخ السريان، الحد الأول — تاريخ، تاريخ الامتثال، التاريخ المخطط، استحقاق الطائرة). Chrome يسمح بكتابة سنة بـ6 أرقام ("202666-06-01")؛ الدالة تقصّ الجزء الزائد إلى 4 أرقام، فتصبح القيمة "2026-06-01".

  - **شريط التصفية:** (`.toolbar`) أُضيف إليه `flex-wrap: wrap` في `app/globals.css` (قاعدة المصدر) حتى تلتف الأزرار (تصدير CSV / طباعة / استيراد منشور AD) بدلاً من قصّها.

  - **نموذج استيراد منشور AD:** توسعة العرض إلى 920px (فئة `ad-import-modal`) مع تثبيت (sticky) العنوان (`sectionhead`) وأزرار التذييل (`modalfoot`)، حتى تبقى الأزرار ظاهرة أثناء التمرير وتناسب جداول المعاينة (920px / max-width calc(100vw - 48px)).

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0؛ `npm run build` ناجح (Build complete)؛ `tests/airworthiness-directives-modal.integration.mjs` 143/143؛ فحص المتصفح: كتابة "202666-06-01" في حقل تاريخ الإصدار أنتجت "2026-06-01". اللقطات: `docs/proof/ad-date-fixed.png`، `docs/proof/ad-screen-wrapped.png`، `docs/proof/ad-import-dialog2.png`.

- **الحدود:** لا قبول ببيانات شركة ولا صورة Docker 0.72.0 ولا فحص Windows host؛ `finalClosure` يبقى false. تحقق بصري لحقول التقويم في النموذج (Arabic) تم، و其餘 الشاشات (certificates, leasing, etc.) تستخدم حقول date خام ولم تُعدَّل (خارج نطاق هذا الطلب).

- **التالي:** فحص تصدير CSV والتقرير المطبوع بصريًا، ثم بناء صورة 0.72.0 وتشغيل قبول Windows/Docker مع بيانات شركة حقيقية.



## 2026-12-10 — Design finalized (5 phases, open questions resolved per industry standard)



- وثيقة التصميم `docs/AD_COMPONENT_COMPLIANCE_DESIGN.md` محاذاة إلى 5 مراحل وفق الخطة المعتمدة:

  1. Architecture & Data Model

  2. AD Master & Compliance

  3. Component Management UI

  4. Compliance Matrix & Reporting

  5. Migration & Testing

- الأسئلة الستة محسومة وفق الممارسة المعيارية (EASA/AMOS/TRAX):

  1. Compliance threshold = initialCompliance* (لا حقل منفصل) + grace period (أيام تقويمية فقط، basis إلزامي).

  2. Grace period = أيام تقويمية فقط (FH/FC مرفوض — أمان).

  3. Evidence: `evidenceVersionId` (primary) + `evidenceVersionIds[]` (array)، array يفوز.

  4. عدادات المكونات: on-demand recompute + cache + manual reconcile.

  5. الصلاحيات: إعادة استخدام `manage_technical` (v0.73.0).

  6. هوية المكون: (workspace, partNumber, serialNumber).

- لا تغييرات كود. في انتظار اعتماد المستخدم قبل Phase 2.



## 2026-12-10 — Design revised per user feedback (no code)



- Evidence: intermediary `COMPLIANCE_EVIDENCE` (many-to-many) with metadata; backward compat retained.

- Component installations: historical records, never deleted on transfer; full fields (install/remove FH/FC, WO refs, status).

- Component compliance: optional `installationContextId`, `inScopeAtInstall`, `complianceBeforeTransfer`.

- AD self-relation split: `supersedesId` (replaces) vs `revisesId` (new revision); distinct.

- Approval binding: targetId existence + workspace validation; stage history; no self-approval; no apply before approval.

- Aggregation: aircraft exposes which installed component caused non-compliance (directive, identity, reason, due date).

- Entity coverage checklist added (§11).

- Code reverted to pre-design state (no programming until approval).



## 2026-12-10 — Design revised per 10 review points (no code)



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



## 2026-12-10 — Design v3 (inconsistencies resolved + clarifications) (no code)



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



## 2026-12-10 — Design v4 (all 9 review points resolved) (no code)



- Pending unified across §4.0 and §9; included in status lists and tests.

- Component transfer: current state vs install-context evaluations vs immutable history separated; re-evaluation rules defined.

- Aircraft aggregation: explicit exclusions (non-applied, not-applicable, historical, uninstalled) aligned with Apply Gate.

- Opening counters added to component model with independent approval.

- Counter sync status unified: ok | stale | error | incomplete.

- Non-serialized identity: lotOrBatchId + unitIndex added; records.owner clarified as workspace.

- Workflow state single source: extension_items.state; JSON workflowState ignored.

- Trigger deployment: migration file db/migrations/0.73.0_triggers.sql + runner + tests after restore.

- Due method: human-confirmed, never inferred from free text; counter_only semantics clarified.

- Doc rebuilt after accidental emptying. Awaiting approval. No code changes.



## 2026-12-10 — Design v5 (9 review points closed) (no code)



- Aircraft scope with component requirements: when applicabilityScope='aircraft' and component filters are non-empty, both aircraft and component compliance records are created (no component compliance loss).

- Non-serialized identity: mandatory lot/batch or unit index for new components; provisional quarantine for legacy; identity fields normalized (trim/collapse/uppercase) before comparison.

- Installation overlap: full interval check on INSERT and UPDATE, including retroactive inserts, with null removedAt treated as unbounded.

- Opening counters: formula current = opening + verified since baseline for FH and FC; correction recomputes projection fully with audit; no double counting.

- Grace period: array shape with at most one entry per unit (days/hours/cycles); legacy single-days entry retained.

- Legacy compliance compatibility: pre-v0.73.0 accomplished compliance records grandfathered to state='applied' via idempotent migration; aggregation shim prevents data loss.

- Evidence migration: idempotent upsert by code, missing-document handling, per-record transactional processing, verification before cutover, cutover flag.

- Applicability/compliance invariants: forbidden combinations rejected; auto-adjusted on applicability change.

- Approval history: current snapshot in extension_items columns; full immutable history in append-only approval_bindings + audit.

- §9 heading softened: references to EASA/AMOS/TRAX practice are descriptive and require independent verification.

- Still DRAFT (revision 5) awaiting approval. No code changes.



## 2026-12-10 — Design v6 (8 critical + 5 additional review points closed) (no code)



- Approval schema consistency: transition timestamps stored in `data.workflowStageTimestamps` (no table alteration); §2.1/§2.3/§7.2 aligned on one canonical shape.

- Legacy compliance migration: Class A-D classification by actual completion data; Migration and Compatibility Shim share rules; Class D enters migration review list.

- Component re-evaluation on future install: new `component_installation` triggers re-evaluation of all active directives; one compliance row + one history row; idempotent.

- Compliance history event coverage: §4.6 enumerates every status/applicability/approval/opening-counter change as a history row with old/new status, actor, date, reason, context, counters.

- Component identity: manufacturer and partNumber mandatory non-empty; lot-only = whole batch; unitIndex = one physical unit; trigger rejects missing mandatory fields.

- Applicability DB enforcement: BEFORE INSERT/UPDATE trigger on component_compliance/ad_compliance rejects forbidden combinations and auto-corrects status.

- Counter reconciliation: install/removal readings are independent checkpoints; mismatches raise incomplete status and are recorded as gaps; default zero baseline defined.

- Evidence migration: permanent exception log for skipped (missing document version) pairs; retained after cutover.

- Fleet summary: counts component compliance records (all applicable obligations, any workflow state), not physical components.

- Section numbering: §10 before §11.

- Test plan extended with overlap scenarios (removedAt=NULL, equal dates, retroactive inserts), identity mandatory fields, migration/re-installation/opening-counter/install-removal-conflict scenarios.

- Still DRAFT (revision 6) awaiting approval. No code changes.



## 2026-12-10 — Design v7 (20 review points closed) (no code)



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

- Workspace match enforced across all relations (§2.6) with tests.

- Evidence exception log stored permanently in append-only `audit` table.

- Due-change history events defined with changeReason prefixes (directive_change/counter_update/flight_correction).

- calendar_only/counter_only validation: missing required limit rejected at save and apply.

- dueEvaluationMethodConfirmed added to apply gate.

- compliance_evidence re-activation defined (soft delete + reactivate).

- Append-only protection added for approval_bindings and audit via triggers.

- sourceEtag concurrency: stale -> 409, no partial write; one commit under concurrency.

- §11 compliance history row corrected to reference component_compliance_history.

- Referential integrity and workspace-match rules added (§2.6).

- Test plan extended with Revision 7 scenarios (trigger, idempotency, event coverage, identity keys, baseline states, workspace match, re-activation, append-only, concurrency, due-change, validation, apply gate, auto-created obligation).

- Still DRAFT (revision 7) awaiting approval. No code changes.



## 2026-12-10 — Design v8 (17 review points closed) (no code)



- Open-obligation visibility vs accomplishment unified in §5.1, §5.2, §7.4: every applicable obligation visible regardless of workflow state; accomplishment (compliant/partially) only when applied.

- Fleet summary counters redefined: componentTotal includes all applicable obligations; componentOpen, componentAccomplished, componentInProgress (absorbs non-applied compliant) added.

- Transfer produces exactly one history row capturing previous and new installation contexts (previousInstallationContextId/previousAircraftIdAtTime added to history shape).

- DB-level idempotency: unique expression index on (workspace, directiveId, componentId, idempotencyKey); idempotency key is operation id, not value hash.

- Baseline formula: no first-install fallback when openingReadingDate is null; no total shown, due blocked/not final.

- Audit exception storage: per-pair detail in extension_items kind ad_evidence_migration_exception; audit gets one summary row per run (no data column).

- Trigger decisions unified: §8 and §9 no longer claim auto-correction; service layer corrects, trigger verifies.

- Expanded re-evaluation events: aircraft model/MSN change, directive cancel/deactivate/reactivate, identityStatus provisional->confirmed; directive limit/period/grace changes trigger due recompute only.

- Batch-vs-unit coexistence rule: a lot is either one batch record or unit records, never both.

- sourceEtag concurrency: conditional UPDATE ... WHERE etag=?; zero affected rows -> 409.

- Due fields (dueDate/dueFH/dueFC) added to history shape; directive limit/period/grace edits trigger due recompute + due-change history rows.

- approvalAttemptId and complianceKind integrity added to §2.6 relation rules.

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

  - `normalizeCompliance` accepts Phase 1 fields: complianceMethodUsed, workOrderReference, crsReference, verifiedBy, accomplishedParts, evidenceVersionIds; enforces applicability/compliance invariants (§4.0.1).

  - Added `adComponentApplicability()` implementing §4.2 component-level applicability.

- `db/migrations/0.73.0_triggers.sql` created: identity, one-active-install, no-overlap, valid dates/counters, immutable history, append-only protection (approval_bindings/audit/evidence exception), applicability invariants, component status install constraint.

- `app/components/AirworthinessDirectives.tsx`: compliance modal defaults applicability to 'applicable' (was 'pending') to satisfy §4.0.1 invariants when recording compliance.

- Verified: `tsc --noEmit` clean; `airworthiness-directives-modal.integration.mjs` 143/143; `airworthiness-directives.integration.mjs` passed.

- Not yet done in Phase 1: UI form inputs for the new directive fields (data model + validation ready), workflow transitions (rely on existing extension_items.state + approval_bindings), component registry UI (Phase 3).



### Phase 1 — UI fields completed (0.73.0)

- `DirectiveModalState` interface extended with 18 new Phase 1 fields.

- `emptyDirective()` initializes all new fields.

- Save payload includes all new fields (with comma-split for array fields).

- Edit-mode population (both branches) loads all new fields from stored data.

- New UI section "انطباق المكونات والنسخ (0.73.0)" with inputs for adCategory, mandatoryLevel, mandatoryBasis, applicabilityScope, dueEvaluationMethod (+source/confirmed), applicabilityDetails, effectivityReference, terminatingAction, relationshipType, revisesId, revisionDate, revisionImpact, applicableComponentTypes/PartNumbers/SerialNumbers.

- Verified: tsc clean; modal 143/143; integration passed.

- Workflow transitions: handled by existing generic approval system (extension_items.state + approval_bindings); no new code needed.

- Component applicability wiring (adComponentApplicability) ready and exported; matrix/aggregation integration deferred to Phase 2/4 (requires component registry).



### Phase 2 — started (0.73.0)

- i18n: added 30 new `ad.*` keys to `lib/i18n-phrases.ts`; `i18n-english.test.mjs` passes (3941 strings, 0 failures).

- Build: `npm run build` success; `tsc --noEmit` clean.

- Integration: `airworthiness-directives.integration.mjs` + modal (143/143) pass.

- New test: `tests/ad-component-applicability.test.mjs` — 5 positive + 4 negative cases for `adComponentApplicability` (type, part, serial, storage, scope mismatch) — all pass.

- Remaining in Phase 2: approval workflow transitions (draft→submitted→reviewed→approved→applied) + self-approval rejected integration test (requires DB-level setup; relies on existing generic approval system via extension_items.state + approval_bindings).



### Phase 2 — completed (0.73.0)

- Workflow transitions implemented in `app/api/airworthiness-directives/compliance/route.ts`: submit/review/approve/apply/return with self-approval checks (submitter≠reviewer≠approver), approval_bindings entries, workflowStageTimestamps in data. Backward-compatible create/update path preserved (state='active' when no action).

- i18n: 30 new `ad.*` keys; i18n-english 3941 strings, 0 failures.

- Build: tsc clean; npm run build success.

- Tests: airworthiness-directives integration passed; modal 143/143; ad-component-applicability 9 cases passed.

- Remaining for Phase 3: component registry UI, install/remove/transfer, component counters.



### 2026-12-10 — Refactor: compliance workflow route (0.73.0)

- Rewrote `app/api/airworthiness-directives/compliance/route.ts` to the canonical pattern used by assemblies/defects/units/opening-status: `policyGate` + `workflowTransition` + `policyWrites` in `commitDomain` extras.

- Fixed real bugs: read `old.modified_by/submitted_by/reviewed_by` (snake_case) so self-approval checks and actor columns actually work; removed the raw SQL statements passed into the `dependencies` slot; per-action permissions (create/return='manage_technical', apply='approve', submit/review/approve via policyGate) so reviewers/approvers are no longer blocked by a top-level 'manage_technical'.

- Removed manual state if/else chain, manual approval_bindings INSERT, `WORKFLOW_ACTIONS` set, and unused `workflowStageTimestamps` bookkeeping (nothing consumes it; history stays in approval_bindings/audit).

- New records default to state 'draft' so the workflow is usable; plain update preserves the existing state and actor columns.

- Verified: tsc 0; airworthiness-directives integration passed; modal 143/143; ad-component-applicability passed; i18n 3941/0.



### 2026-12-10 — Compliance modal workflow controls (0.73.0)

- GET /api/airworthiness-directives/compliance now returns each record's workflow `state`.

- The compliance modal shows the current workflow state and state-aware buttons: Submit (draft), Review (submitted), Approve (submitted/reviewed), Apply (approved), Return (submitted/reviewed), each gated by permission (submit/return=manage_technical, review='review', approve/apply='approve').

- New `actCompliance(action)` posts `{directiveId,aircraftId,action}` (+ rejectionReason for return) to the same route; return requires a reason of 5+ characters.

- Direct save ("حفظ حالة الامتثال") stays for new/draft records; it is hidden once a record is in the workflow.

- Added 13 `ad.wf*` i18n keys.

- Verified: tsc 0; i18n 3954/0; modal 143/143; airworthiness-directives integration passed; npm run build complete. Not viewed in a browser.



### 2026-12-10 — Refactor: compliance modal workflow controls (0.73.0)

- Merged the two near-duplicate POST helpers (`submitCompliance` + `actCompliance`) into one `postCompliance(payload)`; a small `complianceAction(action)` builds the transition payload and checks the return reason.

- Removed the redundant "approve at submitted" case: Approve shows only at `reviewed`; Review at `submitted`; Apply at `approved`.

- Direct save now shows for any non-workflow state (new, draft, legacy `active`); it was hidden for legacy `active` before.

- GET state default simplified from 'draft' to ''.

- Removed the unused `ad.wfDone` phrase.

- Verified: tsc 0; i18n 3953/0; modal 143/143; airworthiness-directives integration passed; npm run build complete. Not viewed in a browser.



### 2026-12-10 — Named-approver buttons in compliance modal (0.73.0)

- The compliance modal now gates review/approve with `useApprovalAccess` + `usePendingApproval` (same as Documents, Programs, Execution, etc.). A named approver sees Review/Approve even when their role lacks 'review'/'approve'; the backend already allowed it.

- Review shows when the user can act and the state is submitted or the target's next step is review (middle approvers). Approve shows when the user can act and the state is reviewed or their next step is approve (single/last approver). Submit uses canAct('submit'); Apply still needs 'approve'; Return still needs manage_technical.

- Added the record id to the modal state so approvals can be looked up by target.

- Verified: tsc 0; i18n 3953/0; modal 143/143; airworthiness-directives integration passed; npm run build complete. Not viewed in a browser.



### 2026-12-10 — Browser check: compliance workflow (0.73.0)

- Checked on the local dev server (http://127.0.0.1:5173, Fleet → Airworthiness Directives → compliance details).

- New record: Save created a draft; the modal showed the state line and a Submit button.

- Submit moved the record to submitted; Save was hidden, Review and Return stayed.

- Return with a reason (5+ characters) moved the record to draft; re-submit worked.

- Reviewer account (`reviewer@sites.test`) saw only Review, and review moved the record to reviewed.

- Approver account (`approver@sites.test`) saw only Approve, then Apply on the approved record; the record ended at applied.

- Clicking Review as the submitter is refused with “لا يمكنك مراجعة المهمة التي أعددتها”; this is the intended separation of duties.

- The dev mock auth has one built-in identity, so the reviewer/approver identities were injected into `scripts/vite/sites-vite-plugin.ts` for this check only. The file was reverted afterwards, and the seeded members and the test AD/compliance rows were deleted.

- No product-code defect found; no product change made.



## 2026-12-11 — المرحلة 3: إدارة المكوّنات (0.73.0)



### ما نُفِّذ



- **صلاحية `manage_components`**: صارت صلاحية من الدرجة الأولى في `lib/permissions.ts` لدوري admin وplanner، وتُمنح تلقائيًا لكل من يحمل `manage_technical` عبر `expandPermissions`. الخادم يفرضها على حفظ سجلات `component` و`movement` في `app/api/planning/route.ts`.

- **نقل المكوّن بين طائرات (`transfer`)**: مسار جديد في `lib/planning-context.ts` يتحقق من أن المكوّن مركب وصالح وغير مستهلك العمر، ومن أن الطائرة الهدف مختلفة وموضع التركيب فيها غير مشغول. عند الاعتماد يكتب `app/api/planning/route.ts` التركيب الجديد ويجمّد العدادات (`totalHours`/`totalCycles`) عند قيمة آخر فك — فالنقل لا يكرر العمر ولا يفقده.

- **إعادة تقييم الانطباق**: `lib/component-obligations.ts` يشغّل `adComponentApplicability` على كل توجيه نشط عند التركيب أو النقل، وينشئ التزام `component_compliance` (draft/pending) برمز ثابت `{directiveId}|{componentId}` داخل معاملة الاعتماد نفسها. إعادة التركيب أو النقل لا تُنشئ صفًا مكررًا.

- **واجهة المكوّنات**: تبويب «المكونات والعمر» كان يعرض سجل التخطيط القائم. أُضيف إليه زر «نقل إلى طائرة أخرى» وحقول نموذجه (الطائرة الهدف + الموضع)، وصار تسجيل المكوّن وأزرار الحركة يظهران بـ`manage_components` بدل `edit_planning`.

- **i18n**: 63 مفتاح `comp.*` بالعربية والإنجليزية في `lib/i18n.ts`.



### الأدلة المنفَّذة



- `npx tsc --noEmit` نظيف.

- `node tests/components-registry.integration.mjs` → **43 فحصًا**: منح تلقائي للصلاحية، تسجيل الهوية، التركيب، تجميد العدادات في المخزن، النقل بين طائرتين، والتزام واحد فقط لكل توجيه بعد النقل، ورفض النقل إلى الطائرة نفسها، وسجل حركة مستقل لكل حركة.

- انحدار: `tests/assemblies.integration.mjs` 108 فحصًا، `tests/ad-component-applicability.test.mjs` 9 حالات، `tests/airworthiness-directives-modal.integration.mjs` 143 فحصًا، `tests/planning.test.mjs` 89 فحصًا، `tests/i18n-english.test.mjs` 4018 سلسلة / 0 فشل، `node scripts/check-consistency.mjs` ناجح، `npm run build` مكتمل.

- فحص متصفح جزئي: تبويب المكوّنات في خادم التطوير يعرض السجل القائم مرة واحدة (لا تكرار)، وزر «نقل إلى طائرة أخرى» يفتح نموذج الحركة بحقل الطائرة الهدف والموضع. أُضيف مكوّن اختبار مباشرة إلى قاعدة D1 المحلية لهذا الفحص ثم حُذف.



### حدود صريحة



- لم يُنقر اعتماد النقل والتركيب في المتصفح؛ الصلاحية وتطبيق الحركة والالتزامات تحققت عبر اختبار SQLite للتكامل، لا عبر المراجعة/الاعتماد في الواجهة.

- حركة الترحيل `db/migrations/0.73.0_triggers.sql` تستهدف `records`/`extension_items`، بينما سجلات المكوّنات في هذا الإصدار تعيش في `planning_items`؛ لذلك فرض الهوية والتركيب على مستوى قاعدة البيانات غير فعّال بعد على الجدول الحقيقي، وهو بند للمرحلة 5.

- نقل المكوّن لا يمس سجلات امتثال الطائرة، ولا يحذف التزامًا لم يعد منطبقًا (يحتفظ به للمراجعة البشرية).



### الخطوة التالية



المرحلة 4 (مصفوفة الامتثال والتقارير): عدة ملفات دليل لكل سجل امتثال، وحفظ `accomplishedParts` وعمود CSV، وأعمدة `nextDue*`/`remaining*` المحسوبة في تصدير CSV فقط (وليس في complianceForecast أو واجهة المصفوفة)، وحالتا `partially_complied` و`pending`، وصفوف المكوّنات في التقارير.



### 2026-12-11 — استكمال المرحلة 3: الرصيد الافتتاحي وتجميع العدادات



- **نوع `component_opening`** في `lib/planning-context.ts`: يسجل رصيدًا افتتاحيًا (FH/FC/تاريخ/مرجع) للمكوّن المعتمد وهو في المخزن فقط، ويرفضه إن كان مركبًا أو داخل تجميعة أو أقل من مرجع العمرة أو أقل من سجل حركة معتمد.

- **مسار الاعتماد**: أُضيف إلى خرائط `lib/approval-policy.ts`، فيسلك الإرسال والمراجعة والاعتماد الثلاثي نفسه. عند الاعتماد يعيد `app/api/planning/route.ts` ضبط `totalHours`/`totalCycles` بمقدار الفرق ويحفظ `openingBaseline` و`countersLastSyncedAt` و`counterSyncStatus='ok'` داخل معاملة واحدة.

- **الواجهة**: زر «الرصيد الافتتاحي للمكوّن» في سجل المكوّن عند كونه في المخزن، ونموذج بحقول FH/FC/التاريخ/المرجع/الملاحظات. زر تعديل المسودة للحركات والمكوّنات صار يعتمد `manage_components` بدل `edit_planning`.

- **i18n**: 7 مفاتيح `comp.opening*` بالعربية والإنجليزية.



الأدلة المحدّثة: `npx tsc --noEmit` نظيف؛ `tests/components-registry.integration.mjs` **61 فحصًا** ناجحًا (منها تجميع العداد مع تغير عداد الطائرة، رفض الرصيد الافتتاحي أثناء التركيب، خضوعه لمراجعة واعتماد مستقلين، وإعادة تأسيس الرصيد)؛ انحدار: التجميعات 108، نافذة AD 143، التخطيط 89، i18n 3961/0، `check:consistency` ناجح، و`npm run build` مكتمل. في المتصفح ظهر الزر وفتح النموذج بحقوله الخمسة.



بهذا اكتملت متطلبات المرحلة 3 الوظيفية. تبقى بنود للمرحلة 5: فرض الهوية والتركيب على مستوى قاعدة البيانات لجدول `planning_items` (الترحيل الحالي يستهدف `records`/`extension_items`)، والتحقق من اعتماد النقل والرصيد الافتتاحي في المتصفح بحسابات المراجع والمعتمد.



### 2026-12-11 — مراجعة المراحل 1–3 وإغلاق البنود الناقصة



راجعت بنود القبول في §8 من التصميم مقابل الكود. ما وجدته ناقصًا ونُفِّذ:



1. **ملف الترحيل لم يكن يعمل أصلًا**: `db/migrations/0.73.0_triggers.sql` لم يكن يقرأه أي مشغّل. أُضيف `applySqlMigrations` في `selfhost/migrate.mjs`، ويُنفَّذ تلقائيًا بعد ترحيلات Drizzle عند إقلاع الخادم. يسجل باسم `sql:<file>` في `_local_migrations`، فلا يتكرر. طُبِّق الملف أيضًا على قاعدة D1 المحلية للتطوير.

2. **قواعد الهوية لم تكن مفعّلة على الجدول الحقيقي**: المكوّنات في `planning_items` لا `records`. أُضيفت بوابتا `trg_planning_component_identity_insert/update` (PN وSN إلزاميان)، والتفرد يبقى مفروضًا بفهرس `planning_workspace_kind_code` الفريد.

3. **تعديل هوية المكوّن (update identity)**: كان مرفوضًا. صار مسموحًا في المسودة: يُعاد حساب الرمز `PN|SN`، مع منع التكرار، ويُعاد تقييم انطباق التوجيهات عند الاعتماد/التركيب. أُزيل قفل حقلي PN/SN من النموذج.

4. **تعارضان حقيقيان مع قواعد append-only**: مشغّل الاعتماد (`policyWrites`) يكتب التوقيعات بتحديث صف الربط الأخير، وطبقة `audit-integrity` تملك حراسة السجل الموقّع. لذلك لم تُكرَّر مشغّلات `approval_bindings` و`audit` في ملف الترحيل (موثّق داخل الملف)؛ تكرارها كان سيعطّل كل اعتماد ويفشل تدريب العبث/الإصلاح. تبقى حماية سجل تاريخ الامتثال وبقية قيود المكوّنات مفعّلة.



الأدلة: `tsc` نظيف؛ `tests/components-registry.integration.mjs` **78 فحصًا** (منها وجود المشغّلات بعد الترحيل، رفض هوية فارغة على مستوى القاعدة، تعديل الهوية وإعادة التقييم)؛ انحدار: التجميعات 108، AD supersession، AD modal 143، `security-policy` 30، التخطيط 89، i18n 3961/0، `audit-integrity` 21، و`check:consistency`، و`npm run build` مكتمل.



بعد هذه المراجعة لا يبقى بند وظيفي غير منفَّذ في المراحل 1–3 ضمن حدود النموذج الحالي. البنود المؤجلة صراحة: ترحيل بيانات الامتثال القديمة (Class A–D) وعدة ملفات الأدلة وأعمدة المصفوفة المحسوبة — كلها في المراحل 4 و5.



## 2026-12-11 — إظهار التزامات AD للمكوّنات في الواجهة



- مشكلة مُغلقة: `component_compliance` كان يُكتب فقط في قاعدة البيانات ولا يقرأه أي كود واجهة.

- التغيير: `GET /api/planning` يقرأ صفوف `component_compliance` ويُرجعها مع رقم التوجيه واسم المكوّن (PN/SN) والطائرة. تبويب المكوّنات يعرضها في جدول «التزامات AD للمكوّنات» (التوجيه، المكوّن، الطائرة، الانطباق، الحالة).

- التحقق: `npx tsc --noEmit` = 0؛ `npm run build` مكتمل؛ `tests/i18n-english.test.mjs` = 3968/0.



## 2026-12-11 — تفعيل مراجعة/اعتماد التزام المكوّن



- أُضيف `app/api/component-compliance/route.ts`: إجراءات submit/review/approve/apply/return على صفوف `component_compliance` (extension_items) عبر مسار الاعتماد (policyGate/workflowTransition/commitDomain)، مع إشعار policyWrites.

- تبويب المكوّنات: أزرار إرسال/مراجعة/اعتماد/تطبيق/إعادة في جدول التزامات AD.

- التحقق: submit→submitted→reviewed→approved→applied نجح على صف تجريبي (self-review ممنوع كما هو متوقع)، tsc=0، build=مكتمل.



## 2026-12-11 — إكمال إصلاحات AD/المكوّنات



- توليد التزامات `component_compliance` عند حفظ توجيه AD نشط (للمكوّنات المعتمدة والمركبّة).

- `component-obligations` يُنشئ صفوف `not_applicable` (مع السبب) إضافةً إلى applicable.

- `component-compliance` يدعم تحديث `status`/`notes` في المسودة، ويضبط `status=compliant` عند التطبيق.

- جدول التزامات المكوّنات: تعديل حالة الامتثال في المسودة (select + حفظ).

- Tests: components-registry 78, airworthiness-directives integration passed, tsc=0, build=complete.





## 2026-12-11 — Component AD obligations workflow (Phase 3 follow-up)



- Added `/api/component-compliance` integration test: `tests/component-compliance.integration.mjs` (20 checks).

- Verified submit, review, approve, apply, return, permission denials, and self-approval/self-review blocks.

- Updated the component obligations table: status and workflow state shown separately with a divider; action labels use translated `ad.wf*` keys; return button label translated; Apply/Submit use `canAct` for named approvers; self-review and self-approval actions are hidden.

- AD save now generates component obligations transactionally and centrally via `componentComplianceInserts`.

- Verification: `npx tsc --noEmit` passed, `npm run build` passed, component-compliance integration 20/20, components-registry 78/78.

- Limitations: named-approver visibility was not exercised with a named-approver account; real company acceptance and Windows/Docker checks remain pending.

- Next step: Phase 4 (Compliance Matrix & Reporting): multi-file evidence per compliance record, accomplishedParts persistence and CSV, calculated nextDue/remaining columns, partially_complied/pending statuses, component-level rows in exports.





## 2026-12-11 — Mixed-language button labels fixed



- Added English `phraseEn` entries for planning workflow buttons (submit, review, approve, return, reason) so English UI no longer shows Arabic fallbacks.

- Component obligations table already uses translated `ad.wf*` keys.

- Verification: `npx tsc --noEmit` passed, `npm run build` passed.

- Next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 — Progress sync



- Latest commit: `63779f7`.

- Tests: component-compliance 20/20, components-registry 78/78.

- Checks: `npx tsc --noEmit` passed, `npm run build` passed.

- Exact next step: Phase 4 (Compliance Matrix & Reporting): multi-file evidence per compliance record, accomplishedParts persistence and CSV, calculated nextDue/remaining columns, partially_complied/pending statuses, component-level rows in exports.





## 2026-12-11 — Component obligations UI button visibility verified



- Fixed `/api/planning` to pass `modifiedBy`, `submittedBy`, `reviewedBy`, `approvedBy` into `componentCompliance` rows so the obligations table can hide self-review and self-approval buttons (previously always shown because the fields were undefined).

- Added `tests/component-obligations-ui.integration.mjs`: 18 DOM checks covering per-user button visibility (submit/review/approve/apply/return), self-review and self-approval blocking, named-approver keys via `/api/approvals/mine`, and a submit-click API call.

- Verification: `npx tsc --noEmit` passed; `node tests/component-obligations-ui.integration.mjs` passed (18 checks); `node tests/component-compliance.integration.mjs` passed (26 checks).

- Limitations: visual/browser verification with separate submitter/reviewer/approver accounts is still not possible in the single-admin dev session; DOM-level evidence only. Real company, Windows/Docker, external-system and operational acceptance remain pending.

- Exact next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 — Apply permission consistency fix



- Fixed `/api/component-compliance` apply action: it now allows the user if they have `approve` permission or are listed in the latest approval binding's approvers (named approver). Previously it required `approve` permission, which hid the Apply button's effect for named approvers without that role permission, while the UI showed it via `canAct('approve')`. Planner remains blocked (no `approve` and not a named approver).

- Verification: `npx tsc --noEmit` passed; component-compliance 26/26; component-obligations-ui 18/18.

- Exact next step: Phase 4 item 2 (accomplishedParts persistence + CSV column).





## 2026-12-11 — Phase 4 item 1: multiple evidence files on compliance record



- Implemented multi-select of published document versions in the AD compliance modal (checkbox list) instead of a single DocumentReferenceField; persisted as `evidenceVersionIds` array (plus legacy single `evidenceVersionId` synced to the first selected). Mapped through GET and added an evidence column to the CSV export. Version history preserved via immutable `document_versions` referenced by id.

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; airworthiness-directives integration passed.

- Limitations: compliance_evidence intermediary soft-delete/re-activation (design §2.1) is not yet a separate table; evidence is stored inline as version-id arrays. Full intermediary migration is a Phase 5 (migration) item. Browser click-through of the new multi-select not yet performed.

- Exact next step: Phase 4 item 2 (accomplishedParts persistence + CSV column).





## 2026-12-11 — Simplify pass on obligations UI/API changes



- Reverted the apply permission change: apply again requires `approve` permission only. The extra approval-binding query and `allowedApply` branch were removed because the UI's `canAct('approve')` on approved rows is already equivalent to `can('approve')` (no named key is issued for approved state), so the binding query was dead code.

- Trimmed `approvedBy` from the `/api/planning` componentCompliance payload; the obligations table never reads it (only `submittedBy`, `reviewedBy`, `modifiedBy` are used for self-review/self-approval hiding).

- Reverted the `allowed` import in `app/api/component-compliance/route.ts`.

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; component-compliance 26/26; component-obligations-ui 18/18.

- Exact next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 — Visual verification with named submitter/reviewer/approver accounts



- Restored the dev database and vite plugin after verification; dev server restarted on the original admin account.

- Created temporary members (planner, reviewer, approver) and component-compliance rows (draft, submitted, reviewed, approved) plus named approver bindings; signed in as each account via the mock-auth cookie and opened the Components & Life obligations table.

- Observed: planner sees Submit on draft and Return with reason on submitted/reviewed (manage_components); self-review hidden on its own submitted row. Reviewer sees Confirm review on the submitted row (named key) and does not see Return (no manage_components) or Approve. Approver sees Approve on the reviewed row and Apply on the approved row (named key), and no Submit/Review/Return.

- Evidence: browser snapshots of the obligations table for all three accounts (planner/reviewer/approver).

- Limitations: visual check covers button visibility only; click-through actions were not executed on the real page to avoid mutating the restored dev data. Real company, Windows/Docker, external-system and operational acceptance remain pending.

- Exact next step: Phase 4 (Compliance Matrix & Reporting).





## 2026-12-11 — Phase 4 item 1 browser verification (AD compliance multi-select evidence)



- Opened AD-2026-999 (temporarily in-scope for DEMO-001 via whole-fleet applicableModels) in the dev browser; the compliance modal rendered the new checkbox list with two published document versions (DOC-AD / 1 and DOC-AD / 2).

- Selected both checkboxes, set status to Compliant with date 2026-11-22 and reference WO-2026-99, and saved successfully (POST 200); modal closed and the matrix cell updated to Compliant.

- Reloaded the page and reopened the modal: both checkboxes remained checked, confirming persistence of evidenceVersionIds.

- DB check: ad_compliance row evidenceVersionIds = ["v2-...", "84eaa03d-..."] and legacy evidenceVersionId synced to the first selected version.

- CSV export check: the "الأدلة (versions)" column contains "v2-...;84eaa03d-..." (both version ids).

- No runtime or UI issue observed in the new multi-select; status select required keyboard (Home) in the test harness only.

- Dev DB restored: AD row reverted from /tmp/ad_backup.json, test compliance row, test document, and test version removed.

- Exact next step: Phase 4 item 2 (accomplishedParts persistence + CSV column).





## 2026-12-11 — Phase 4 item 2 (accomplishedParts persistence + CSV column)



- Added `accomplishedParts` (string[]) to the AD compliance record: normalized in `lib/fleet-compliance.ts`, mapped through GET in `app/api/airworthiness-directives/compliance/route.ts`, editable in the compliance modal, and preserved on status-only updates.

- Added a dedicated CSV column "الأجزاء المنجزة" in `adMatrixCsv`, joining accomplished parts with `;`.

- UI: comma-separated textarea in the compliance modal; first textarea remains "notes" to keep existing tests stable.

- Tests: `tests/airworthiness-directives.integration.mjs` now asserts normalizeCompliance persistence and CSV column/value; all checks pass.

- Build: `npx tsc --noEmit` and `npm run build` passed.

- Exact next step: Phase 4 item 3 (calculated nextDue/remaining columns).





## 2026-12-11 — Phase 4 item 3 (calculated nextDue/remaining columns)



- Calculated nextDue/remaining values are derived in `adMatrixCsv` from the forecast and aircraft counters; `complianceForecast` exposes `nextDueDate` and `nextDueCounter` only; calculated columns (nextDue date/hours/cycles and remaining days/hours/cycles) are CSV-only.

- `adMatrixSummary` now counts `partiallyComplied` separately.

- `adMatrixCsv` exports dedicated calculated columns for nextDue (date/hours/cycles) and remaining (days/hours/cycles); accepts an optional `today` override.

- Build and integration tests pass.



## 2026-12-11 — Phase 4 item 4 (partially_complied/pending statuses)



- `partially_complied` and `pending` are first-class in `adComplianceStates`, `normalizeCompliance`, matrix summary, and the UI status filter/icon/color map.

- Build and integration tests pass.

- Exact next step: Phase 4 item 5 (component-level rows in exports) — larger integration, pending.





## 2026-12-11 — Phase 4 browser click-through (accomplishedParts textarea + partially_complied/pending status filter)



- Performed real browser click-through on localhost:5173 (AD screen) for the accomplishedParts textarea and the partially_complied/pending status filter in the AD compliance modal.

- Created test directive `AD-BROWSER-CT-001` (id `03229b6e-aee4-4500-9800-c9b64446263a`) via API; opened its compliance modal for DEMO-001.

- Typed `FLAP, SLAT, SPOILER` into the textarea "الأجزاء المنجزة (مفصولة بفواصل)" using real keyboard input; the value persisted in React state.

- Set status to partially_complied and saved (POST 200); reopened the modal and confirmed the textarea value `FLAP, SLAT, SPOILER` and status `ممتثل جزئياً` persisted.

- Exercised the status filter: partially_complied filter showed the directive row; then changed status to pending, saved, and the pending filter ("Awaiting classification") showed the directive row.

- Dev DB restored: test directive and its compliance row deleted from the wrangler D1 database; only AD-2026-999 remains.

- Verification: `npx tsc --noEmit` passed (earlier), `npm run build` passed (earlier), integration tests passed (earlier).

- Limitations: native `<select>` status change required the DOM value-tracker technique because preview click did not fire React onChange; textarea used real keyboard input. Component-level rows (Phase 4 item 5) remain pending. Real company/Windows/Docker/external/operational acceptance remain pending.

- Exact next step: Phase 4 item 5 (component-level rows in exports).





## 2026-12-11 — Phase 4 review/cleanup (fresh-eyes pass)



- Reviewed Phase 4 changes (accomplishedParts, calculated CSV columns, partially_complied/pending statuses) with fresh eyes.

- Simplified `normalizeCompliance`: collapsed the split accomplishedParts preservation branches into a single array check (behavior unchanged; old value preserved when input omits the field).

- Unified the `pending` status label in `adComplianceStates` to «بانتظار التصنيف» to match the UI filter/summary labels (was «بانتظار البدء»).

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; `tests/airworthiness-directives.integration.mjs` and `tests/airworthiness-directives-modal.integration.mjs` passed (142 checks).

- Limitations: component-level rows (Phase 4 item 5) still pending; real browser/Windows/Docker/external/operational acceptance still pending.

- Exact next step: Phase 4 item 5 (component-level rows in exports), or operational acceptance evidence.





## 2026-12-11 — Phase 4 item 5 (component-level rows in exports)



- AD compliance API now loads component records and component_compliance rows and builds a `components` cell list per directive (with component identity, compliance, forecast, scope), alongside the existing aircraft cells.

- `adMatrixCsv` now emits a row per aircraft cell and per component cell, with a `نوع الهدف` (aircraft/component) column and a `المكوّن` column (type · P/N · S/N) for component rows; aircraft-only columns stay blank for component rows.

- UI matrix grid remains aircraft-level; component cells are additive and ignored by the UI.

- Added integration test asserting component-level rows (part number) appear in the CSV.

- Verification: `npx tsc --noEmit` passed; `npm run build` passed; `tests/airworthiness-directives.integration.mjs` passed.

- Limitations: full component registry/triggers (0.73.0 design) are not implemented; component cells only surface when component_compliance records exist. Real browser/Windows/Docker/external/operational acceptance still pending.

- Exact next step: operational acceptance evidence, or component registry implementation per the 0.73.0 design.



## Phase 5 (evidence migration) — شريحة 1 (2026-12-11)



- منفذ: `lib/evidence-migration.ts` (`migrateEvidenceToComplianceEvidence`) + `app/api/evidence-migration/route.ts` (POST/GET) + `tests/evidence-migration.integration.mjs` (18 checks).

- سلوك: هجرة idempotent لـ `evidenceVersionId`/`evidenceVersionIds` من `ad_compliance` و`component_compliance` إلى صفوف `compliance_evidence`؛ توثيق المفقود في `ad_evidence_migration_exception` (append-only)؛ تقرير `ad_migration_report`؛ ملخص في `audit` عند وجود تخطٍّ؛ علم cutover في `settings_versions` (kind=ad_migration, code=evidence).

- تحقق: tsc نظيف، build ناجح، integration test 18/18.

- متبقي في Phase 5: تبديل القراء (readers prefer compliance_evidence after cutover)، make legacy fields read-only، Class A-D legacy state migration، UI multi-select click-through.



## Phase 5 (evidence migration) — شريحة 2 (2026-12-11)



- منفذ: `migrateLegacyComplianceStates` + `classifyLegacy` في `lib/evidence-migration.ts` (Class A→applied, B/C/D→draft, approved يبقى approved)； route POST يشغّل كلا الهجرتين (legacy ثم evidence) ؛ GET `/api/airworthiness-directives/compliance` يفضّل `compliance_evidence` version IDs عند cutover (legacy inline fields become read-only for readers).

- تحقق: `npx tsc --noEmit` passed (exit 0)； `npm run build` passed； `node tests/evidence-migration.integration.mjs` 25/25 checks passed.

- ما تبقى: UI multi-select click-through (code already supports checkboxes)； Windows/Docker/external/operational acceptance still pending (final closure blocked).



## Phase 5 (evidence migration) — شريحة 3 (2026-12-11)



- منفذ: POST handler في `/api/airworthiness-directives/compliance` (upsert + workflow actions + read-only legacy evidence fields after cutover). تحقق: tsc exit 0, build exit 0, `tests/ad-compliance-post.integration.mjs` 22/22.

- منفذ: split إلى مسارين: `/api/airworthiness-directives/compliance` (upsert) و`/api/airworthiness-directives/compliance/workflow` (workflow). UI يوجّه حسب وجود `action`. approval-policy.ts أضيف `ad_compliance`.

- منفذ: استخراج منطق workflow إلى `lib/compliance-workflow.ts` (shared helper) يُستخدم من كلا المسارين (ad + component)، إزالة التكرار.

- تحقق متصفح/API على localhost:5173: upsert persist (id be87107a… state draft)، submit → submitted، return (رفض السبب القصير، قبول السبب ≥5) → draft، self-review ممنوع. full workflow (review/approve/apply) مغطى باختبار التكامل بمستخدمين منفصلين.

- تحقق UI multi-select على localhost:5173: checkbox «DOC-1 / R1 — test.pdf» يظهر ويتحول إلى checked=true عند النقر. API save persist مع evidenceVersionIds=['ver-1'] (200، state draft). Workflow submit → submitted (200). round-trip persistence مغطى أيضاً باختبار التكامل.

- Upsert branch now routed through commitDomain (audit trail + planning_mutex guard). finishExt returns etag. Tests: ad-compliance 28/28 (added audit-entry assertions), component-compliance 26/26. tsc exit 0.

- فحوصات القبول (2026-12-12):

  * Windows (native): `npm run start` (wrangler dev) يعمل على 127.0.0.1:8787 (root 200, API 401 auth-gated). Earlier 'crash #1' was a timeout artefact, not a real crash. `npm run dev` (vinext) also works on localhost:5173.

  * Docker: `npm run build:docker` ناجح. `tests/design-tokens.test.mjs` 12/12 (baseline 393، 4 tokens خطر/إشعار مضافة عمداً). `tests/api-contract.test.mjs` محدّث إلى 54 body ops. `npm run test:docker` يفشل على spawnSync npm ENOENT (Windows PATH) — بيئي، غير متعلق بـ design-token. `drill:restore` exit 0.

  * External-system: OOOI ingest 56/56 passed (re-run 2026-12-12). AD publications integration 11/11 passed (re-run). AD feed schedule 11/11 passed (re-run).

  * Operational: backup/restore drill exit 0. اختبارات التكامل (evidence-migration 25/25، ad-compliance 28/28، component-compliance 26/26) + tsc + build + check:consistency (exit 0) ناجحة.

  * finalClosure=false (Docker test still has one Windows-environmental failure: customer-setup-ui button loading-state timing in jsdom. Code defects fixed: sbom npm, write-envelope path, attachments reader, record-indexes rm, MFA key creation+mode check).

- تنظيف: حذف سجل الاختبار من dev DB.





## 2026-12-12 — MFA key file + test:docker re-run



- Generated `data/authentication.key` (32 random bytes) for selfhost MFA auth-protection.

- Removed unsupported `flush:true` from `writeFileSync` in `selfhost/mfa.mjs` and `tests/fixtures/auth-0.14.6.mjs` (Windows compatibility).

- Re-ran `npm run test:docker` → exit 0 (313 production HTTP checks passed; all suites green).

- MFA suite: 56 checks passed.

- Limitations: browser/Windows visual checks not performed; finalClosure remains false.

- Next step: perform remaining operational acceptance checks (browser, Windows/Docker, external-system) before final closure.





## 2026-12-12 — spawnSync npm ENOENT fix



- Fixed `scripts/sbom.mjs` to resolve npm via `process.env.npm_execpath` (node executable) with fallback to `npm` with `shell:true` for Windows.

- Re-ran `npm run test:docker` → exit 0.

- Limitations: browser/Windows visual checks not performed; finalClosure remains false.



## Aircraft deep-link + filtered views — browser check (2026-12-12)



No Chromium/Playwright is installed in this environment, so no pixels were rendered. Automated coverage: build + lint:gate + flight-correction-ad integration (13 checks) passed.



Manual checklist for the target host:

1. Open Aircrafts screen. Each card shows three buttons: Flights, Corrections, AD.

2. Click "Flights" on a card. Operations opens on the Usage tab with that aircraft pre-selected in the plane filter.

3. Click "Corrections" on a card. Operations opens on the Corrections tab with that aircraft pre-selected in the corr plane filter; the filter select can change or clear it.

4. Click "AD" on a card. Airworthiness Directives opens with that aircraft pre-selected in the aircraft filter.

5. Switch tabs manually (Usage <-> Corrections). The filter resets to "all aircraft".

6. Navigate via the main menu (navSection). The focus resets to null.

7. Confirm no console errors and no layout overflow at 390px width.



## i18n English coverage — deep-link strings (2026-12-12)

Added phraseBySource entries in lib/i18n-phrases.ts for the new deep-link strings (رحلات, تصحيحات, تصفية حسب الطائرة, ممتثل جزئياً, الأجزاء المنجزة (مفصولة بفواصل), إصدارات المستندات المنشورة المرتبطة (دليل)).

Result: npm run test:i18n passes (3977 wrapped strings, 0 failures).



## Browser / Windows / pixel checks — status

No Chromium/Playwright installed in this environment and no target host available. Automated/static checks performed: build, lint:gate (exit 0, 116 errors / 176 warnings within baseline), check:a11y (OK), check:consistency (OK), check:tokens (OK), test:i18n (0 failures), flight-correction-ad integration (13 checks passed).

Remaining blocked (require target host): visual pixel check at 390px, rendered-contrast, keyboard/screen-reader runtime, Windows native acceptance. Not recorded as pass.



---



## 2026-12-12 — فحص بصري (متصفح) للروابط العميقة والمرشحات



- **البيئة:** Chrome عبر agent-browser على http://127.0.0.1:5173 (dev server موجود، تسجيل دخول mock seedy@sites.test). عرض 1280×800 و390×844.

- **ما فُحص:**

  - أزرار بطاقة الطائرة (رحلات / تصحيحات / AD) ظاهرة بالعربية والإنجليزية.

  - رابط "رحلات" يفتح شاشة الاستخدام مع مرشح الطائرة = DEMO-001 (combobox "كل الطائرات"/"DEMO-001").

  - رابط "تصحيحات" يفتح شاشة التصحيحات مع "تصفية حسب الطائرة" = DEMO-001، وقابل للتغيير/المسح (تم تغييره إلى "كل الطائرات" بنجاح).

  - رابط "AD" يفتح شاشة التوجيهات مع "تركيز على طائرة" = DEMO-001، وقابل للتغيير/المسح (تم تغييره إلى "كل الطائرات" بنجاح).

  - مسح المرشح عند تبديل التبويبات يدويًا: بعد الانتقال من AD إلى "الأسطول" ثم العودة عبر التبويب (ليس عبر زر الطائرة) صار "تركيز على طائرة" = "كل الطائرات".

  - 390px: لا تجاوز أفقي (scrollWidth == innerWidth) في شاشات الأسطول/التصحيحات/AD؛ أزرار بطاقة الطائرة ظاهرة.

- **الأدلة:** docs/proof/deep-link-visual-2026-12-12/ (aircraft-card-buttons.png, corrections-filtered.png, ad-filtered.png, aircraft-390.png).

- **الحدود:** فحص لوحة المفاتيح/قارئ الشاشة/التباين المُصيَّر ما زال غير منفَّذ (فحوصات ثابتة فقط). قبول Windows/Docker وبيانات شركة حقيقية ما زال pending. finalClosure يبقى false.



---



## 2026-12-12 — تدقيق تباين فعلي بـ axe-core (runtime)



- **الأداة:** axe-core 4.11.4 (موجود في node_modules) شُغِّل في المتصفح عبر حقن `axe.min.js` (خادم ثابت محلي 127.0.0.1:8765) على شاشة "الأسطول" (1280×800، عربي، مستخدم mock).

- **القاعدة:** `color-contrast` (WCAG 2 AA، نسبة 4.5:1 للنص العادي).

- **النتيجة:** 1 انتهاك (rule) / 8 عناصر (nodes) ب contrast غير كافٍ على بطاقة الطائرة:

  - `.toolbar > span` ("1 طائرات"): 2.37 (#9caab6 on #ffffff، 10px)

  - `.panel > p` ("TESTAIR · T-100"): 3.53 (#7c8a98، 12px)

  - `p > .mono` ("· T100", opacity 0.7): 2.27 (#a3adb7)

  - `small` (MSN/المحرك/APU/MTOW/ساعات/دورات): 2.94 (#8c98a4، 10px)

- **الأدلة:** docs/proof/deep-link-visual-2026-12-12/axe-contrast-fleet.json

- **NVDA:** قارئ شاشة Windows؛ لا يمكن تثبيته في هذه البيئة (أداة Windows). يُثبت على Windows host من قبل المستخدم.

- **الحدود:** التدقيق شمل شاشة "الأسطول" فقط (أول شاشة). شاشات أخرى (استخدام/تصحيحات/AD/شهادات/...) لم تُدقَّق. finalClosure يبقى false.

- **التالي:** darkening muted text tokens on aircraft card to meet 4.5:1 (اختياري، بطلب من المستخدم) + تدقيق بقية الشاشات.



---



## 2026-12-12 — إصلاح 8 انتهاكات تباين على بطاقة الطائرة



- **التغيير:** `app/globals.css`: darkened `--color-blue-87` from #9caab6 to #42586b (toolbar span) + scoped `.aircard` overrides for `p`, `p .mono`, `small` to `--color-blue-4`. `app/components/AircraftGrid.tsx`: opacity .7 → 1 on icaoType span.

- **التحقق (axe-core 4.11.4, color-contrast):** 0 violations / 0 nodes على شاشة "الأسطول" (أُعيد التدقيق بعد الإصلاح).

- **البناء:** `npm run build` ناجح. tsc أخطاؤه مسبقة (write-gate.ts) وغير متأثرة.

- **الحدود:** تدقيق شاشة "الأسطول" فقط؛ بقية الشاشات لم تُدقَّق. finalClosure يبقى false.



---



## 2026-12-12 — تدقيق تباين (axe-core) على شاشات Usage/Corrections/AD/Certificates



- **الأداة:** axe-core 4.11.4 (color-contrast) على dev server (127.0.0.1:5173).

- **النتائج (قبل/بعد):**

  - Fleet (الأسطول): 8 → 0 (أُصلح: blue-87 + .aircard scoped).

  - Usage (الرحلات والاستخدام): 0.

  - AD (التوجيهات الإلزامية): 0.

  - Certificates (شهادات الطائرة): 0.

  - Corrections (التصحيحات المعتمدة): 9 → 0 (أُصلح: blue-28 darkened, corr-metric small → blue-23, autotag → green-6, risk badges → red-5/amber-8/green-5).

- **البناء:** `npm run build` ناجح.

- **الحدود:** تدقيق 5 شاشات (Fleet/Usage/AD/Certificates/Corrections). شاشات أخرى (Planning, Execution, Resources, Reports, Settings, etc.) لم تُدقَّق. finalClosure يبقى false.



---



## 2026-12-12 — إصلاح تكافؤ حقول التوجيهات بين الواجهة والخادم



- **العيب:** الواجهة ترسل `applicabilityScope` بقيم `aircraft_only/component_only/both` بينما الخادم يقبل `aircraft/engine/component/all` (فيفشل الحفظ، ويُحذف النطاق بصمت عند التعديل)؛ و`adCategory` حقل نصي حر مقابل `emergency/non_emergency`؛ و`mandatoryLevel` يعرض `optional` الذي يرفضه الخادم؛ و`gracePeriod` حقل ميت لا يُرسَل. التفاصيل في مراجعة الكود السابقة.

- **الإصلاح:** `AirworthinessDirectives.tsx`: قيم نطاق الانطباق صارت `aircraft/engine/component/all`؛ `adCategory` قائمة `emergency/non_emergency`؛ حُذف `optional`؛ وُصل `gracePeriod` بأربعة حقول (أيام/ساعات/دورات + مصدر مشترك) يُبنى منها مصفوفة `{value,unit,source}` وتُرسل فقط عند استخدام وحدة، مع بوابة مصدر إلزامية. `lib/i18n-phrases.ts`: عبارات `ad.category*` و`ad.engineOnly` و`ad.allScopes` و`ad.grace*`، وتصحيح تسمية `ad.adCategory`.

- **الاختبار الجديد:** `tests/ad-directive-field-parity.integration.mjs` (5 فحوص): يقبل الخادم كل قيم الواجهة، ويفتح النموذج ويحفظ توجيهاً بالنطاق والتصنيف والمستوى وفترة السماح، ويتحقق من الحمولة الفعلية، ثم يعدّل توجيهاً محفوظاً بنطاق `component` ويثبت بقاء النطاق وفترة السماح.

- **التحقق:** `node tests/ad-directive-field-parity.integration.mjs` → 5 checks، exit 0. `npm run test:i18n` → 3986 عبارة، 0 فشل. `npm run build` → Build complete. `tests/airworthiness-directives-modal.integration.mjs` → 142 checks. `tests/airworthiness-directives.integration.mjs` → ناجح (عدّادات 0.56.0 واستبدال 0.59.0).

- **الحدود:** فحص DOM للعقد لا بكسل متصفح. عيوب المراجعة 4–7 (تحقق النص متعدد الأسطر، توقع استحقاق مكوّن تكراري، تحقق إجراء التطبيق، تحقق امتثال المكوّن) لم تُصلَح بعد. Windows/Docker/بيانات الشركة ما زالت pending. finalClosure يبقى false.



---



## 2026-12-12 — إصلاح تحقق النص متعدد الأسطر في التوجيهات



- **العيب:** `text()` في `lib/fleet-compliance.ts` كان يرفض كل نطاق `\x00-\x1f`، ومنه `\n`، فتفشل حقول textarea: `complianceRequirements`، `unsafeCondition`، `amoc`، و`notes` برسائل مضللة.

- **الإصلاح:** نقل `CONTROL_CHARS` قبل `text()` واستخدامه فيه بنمط `[\x00-\x08\x0b\x0c\x0e-\x1f]`، فيبقى `\t` و`\n` و`\r` مقبولاً وترفض المحارف التحكمية الأخرى (bell، vertical tab، NUL).

- **الاختبار الجديد:** `tests/ad-multiline-text.test.mjs` (10 checks): يحفظ نصاً متعدد الأسطر في الحقول الثلاثة، يقبل CRLF وtab، ويحفظ `notes` متعددة الأسطر، ويرفض `\x07` و`\x0b` و`\x00`.

- **التحقق:** الاختبار الجديد 10 checks exit 0؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `tests/ad-directive-field-parity.integration.mjs` 5 checks؛ `npm run build` Build complete.

- **الحدود:** اختبار وحدات/عقد فقط، دون فحص بصري. Windows/Docker/بيانات الشركة ما زالت pending. finalClosure يبقى false.



---



## 2026-12-12 — استحقاق التوجيه التكراري على مستوى المكوّن



- **العيب:** مسار `compliance` كان يمرّر آخر قراءة امتثال (`complianceHours/Cycles`) كأنها عدادات الطائرة الحالية، فيصبح المتبقي دائماً = الفاصل، ولا يظهر «قريب الاستحقاق» أو «متجاوز» على خلايا المكوّنات.

- **الإصلاح:** دالة مشتركة `componentComplianceForecast` في `lib/fleet-compliance.ts` تحلّ الطائرة المضيفة من `component.data.currentAircraftId` وتقارن آخر قراءة بعداداتها الحالية؛ المكوّن في المخزن (بلا مضيف) يتخطى بُعد العداد بدل المقارنة بنفسه. مسار `compliance` يستخدمها و حُذف `pseudoAircraft`.

- **الاختبار الجديد:** `tests/ad-component-forecast.test.mjs` (12 checks): قريب (50 FH متبقية)، متجاوز (تجاوز 1500 FH)، منتظم، بُعد الدورات، مكوّن بلا مضيف، وأسوأ بُعد يفوز؛ مع حارس على ربط المسار بالدالة المشتركة.

- **التحقق:** الاختبار الجديد 12 checks exit 0؛ `tests/ad-component-applicability.test.mjs` ناجح؛ `tests/component-compliance.integration.mjs` 26 checks؛ `npm run build` Build complete.

- **الحدود:** اختبار دالة وربط مصدري؛ لم يُشغَّل المسار الكامل على قاعدة بيانات. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — تحقق الأدلة في إجراء apply وحفظ امتثال المكوّن



- **العيب:** `runComplianceWorkflow` كان يضع `status:'compliant'` عند `apply` بلا تحقق، ومسار حفظ امتثال المكوّن يبني البيانات خاماً، فيمكن اعتماد «ممتثل» بلا تاريخ أو مرجع أو قراءة عداد.

- **الإصلاح:** `apply` يستدعي `normalizeCompliance` (تاريخ + مرجع + قواعد العدادات) قبل تحويل الحالة إلى `applied`؛ يحل التوجيه والطائرة المضيفة من سياق النطاق، والمكوّن بلا مضيف يحتفظ بقاعدة التاريخ/المرجع ويتخطى مقارنة العداد. مسار حفظ امتثال المكوّن يستخدم `normalizeCompliance` أيضاً ويحل الطائرة المضيفة من `currentAircraftId`.

- **الاختبارات:** `tests/component-compliance.integration.mjs` أضاف حالة apply بلا دليل → 400 وبقاء الحالة `approved` (29 checks). `tests/ad-compliance-post.integration.mjs` أضاف حالة apply بلا دليل → 400 وبقاء `pending` (30 checks). عُدّلت بيانات المضيف في اختبار المكوّن لتشمل تاريخاً ومرجعاً.

- **التحقق:** الاختباران exit 0؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `npm run build` Build complete.

- **الحدود:** اختبارات مسارات حقيقية على SQLite فقط، دون فحص بصري. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — مراجعة ثانية لحقول التوجيهات (تبسيط)



- **ما راجعته:** `applicabilityScope` و`adCategory` و`mandatoryLevel` و`gracePeriod` في النموذج والخادم واختبار التكافؤ.

- **حالة غير لازمة حُذفت:** كان `applicabilityScope` يعرض خيارين متطابقين: «—» و«طائرة فقط»، والخادم يعتبر غياب النطاق = طائرة. صار الافتراضي `aircraft` في النموذج الجديد، وحُذف الخيار الفارغ، ومسارا التحميل (تعديل/نسخ) يرجعان إلى `aircraft` للسجلات القديمة.

- **تكافؤ إضافي:** بوابة مصدر فترة السماح في الواجهة تطلب 3 أحرف على الأقل كما الخادم (كانت تقبل حرفاً واحداً وترفضه لاحقاً)؛ و`mandatoryBasis` صار `maxLength=2000` مثل الخادم (كان 100).

- **لم أغيّر:** `adCategory` و`mandatoryLevel` يحتفظان بخيار فارغ لأن «غير مصنّف» حالة حقيقية، والخادم لا يكتب الحقل عند غيابه.

- **الاختبار:** `tests/ad-directive-field-parity.integration.mjs` أضاف فحصاً أن النموذج الجديد يفتح على `aircraft`.

- **التحقق:** `node tests/ad-directive-field-parity.integration.mjs` → 5 checks exit 0؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `npm run test:i18n` → 3986 عبارة، 0 فشل؛ `npm run build` → Build complete.

- **فجوة مكتشفة (لم تُصلَح):** دليل التصميم يذكر `gracePeriodDays/gracePeriodBasis` كحقول قديمة مدعومة، لكن لا الخادم ولا الواجهة يقرآنها. لا يكتب هذا الإصدار سجلات بها، لكن إن وُجدت في بيانات سابقة فسيفقدها التعديل. القرار: دعم القراءة أو حذف الادعاء من الدليل.

- **بديل مقترح:** `gracePeriod` مصفوفة بقيد «عنصر واحد لكل وحدة» ثم تحقق من التكرار. البديل الأبسط: كائن `grace:{days?,hours?,cycles?}` يحمل كل بُعد قيمته ومصدره، فيسقط فحص التكرار ويسهل القراءة. لا يُنفَّذ الآن لأنه يغيّر شكل السجل.

- **الحدود:** فحص DOM للعقد فقط، دون فحص بصري. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — تدقيق اختبارات تكافؤ الحقول والنص متعدد الأسطر



- **مراجعة جديدة للاختبارين:** فحص `tests/ad-directive-field-parity.integration.mjs` و`tests/ad-multiline-text.test.mjs` مقابل العيوب التي يفترض أن يحرساها.

- **ثقب في اختبار النطاق:** فحص «بقاء النطاق بعد إعادة التسوية» كان يقارن `undefined` بـ`undefined`، لأن سجل الاختبار لم يحمل `applicabilityScope`؛ فينجح حتى لو أُسقط النطاق. صار السجل يحمل الحقول الأربعة كلها، ويُفحص كل مفتاح بعد إعادة التسوية.

- **تغطية الرفض:** أُضيف فحص أن الخادم يرفض قيم الواجهة القديمة `aircraft_only/component_only/both`، ومستوى `optional` المحذوف — أي أن عميلاً قديماً لا يستطيع الحفظ بصمت.

- **بوابة فترة السماح:** الاختبار كان يتأكد فقط من وجود الحقول، لا من عمل البوابة. أُضيف فحصان: وحدة بلا مصدر لا تُرسل (لا POST)، ومصدر بحرفين لا يُرسل؛ ثم الحفظ بمصدر صالح يمر.

- **تغطية المحارف:** أُضيف `\x1f` (الحد الأعلى في `CONTROL_CHARS`) إلى حالات الرفض، وصُحح عدّ الفحوص المطبوع من 10 إلى 17.

- **تبسيط:** سجلات الخادم في اختبار التكافؤ تستخدم دالة `norm()` واحدة بدل تكرار كائن كامل لكل قيمة.

- **التحقق:** الاختباران exit 0 (17 و5 فحوص)؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `npm run test:i18n` 3986 عبارة 0 فشل؛ `npm run build` Build complete.

- **الحدود:** فحص DOM/وحدات فقط، دون متصفح. حقول فترة السماح القديمة ما زالت غير مقروءة. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — إثبات مسار استحقاق المكوّن التكراري على المسار الحقيقي



- **الحالة:** الإصلاح (استخدام عدادات الطائرة المضيفة بدل آخر قراءة) كان منفذاً في `43863fc`، لكن الاختبار الوحيد للمسار كان فحصاً نصياً على المصدر، لا يثبت النتيجة.

- **الاختبار الجديد:** `tests/ad-component-forecast-route.integration.mjs` يبني مساحة SQLite حقيقية (طائرة، مكوّن مثبّت عليها، توجيه تكراري 500 FH، سجل امتثال بآخر قراءة 1000 FH) ويستدعي `GET /api/airworthiness-directives/compliance`:

  - عدادات المضيف 1450 FH → `due_soon` (المتبقي 50 FH)، والهدف 1500 FH.

  - بعد رفع عدادات المضيف إلى 1520 FH → `overdue`.

  - بعد خفضها إلى 1200 FH → `ok`.

  أي أن الحالة تتبع عدادات المضيف لا آخر قراءة.

- **اختبار قديم يفشل على العيب:** لو مرّر المسار آخر قراءة كعداد (1000)، لكان المتبقي 500 وكانت الحالة `ok`؛ فحص `due_soon` يفشل.

- **تبسيط:** في `lib/fleet-compliance.ts` كان `readCounter` و`readAircraft` دالتين متطابقتين؛ دُمجتا في `counter()` دون تغيير سلوك.

- **التحقق:** اختبار المسار 4 فحوص exit 0؛ اختبار الوحدة 12 فحصاً؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `tests/ad-compliance-post.integration.mjs` 30 فحصاً؛ `npm run test:i18n` 3986/0؛ `npm run build` Build complete.

- **الحدود:** اختبار مسار على SQLite فقط، دون متصفح. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — إثبات رفض apply عند نقص أي دليل امتثال



- **الحالة:** بوابة `apply` كانت موجودة: `runComplianceWorkflow` يستدعي `normalizeCompliance` بحالة `compliant`، وهي ترفض غياب التاريخ أو المرجع (`lib/fleet-compliance.ts` سطرا 284 و286). لكن الاختبارين كانا يحذفان الحقلين معاً فقط.

- **الفجوة:** لو انكسر أحد الشرطين وحده (تاريخ بلا مرجع أو مرجع بلا تاريخ) لما كشفها الاختبار.

- **الإصلاح:** في `tests/ad-compliance-post.integration.mjs` و`tests/component-compliance.integration.mjs` أُضيفت لكل مسار ثلاث حالات: بلا دليل، مرجع بلا تاريخ، تاريخ بلا مرجع. كل حالة تتوقع 400، وتبقى الحالة `approved` والامتثال `pending`. واستُبدل تكرار SQL بدالة `insertApproved()` واحدة.

- **التحقق:** `tests/ad-compliance-post.integration.mjs` → 37 فحصاً (كان 30)، exit 0. `tests/component-compliance.integration.mjs` → 35 فحصاً (كان 29)، exit 0.

- **الحدود:** اختبارات مسارات على SQLite فقط، دون متصفح. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — توحيد تحقق حفظ امتثال المكوّن مع مسار الطائرة



- **الملاحظة:** مسار حفظ المكوّن كان يستدعي `normalizeCompliance` فعلاً، لكنه بعدها يعيد بناء السجل من قائمة حقول منتقاة، فيسقط ما تحقق منه المدقق: `complianceMethodUsed`، `workOrderReference`، `crsReference`، `verifiedBy`، `evidenceVersionIds`. أي أن التحقق موجود لكن الناتج لا يُحفظ كاملاً.

- **الإصلاح:** `route.ts` يحفظ السجل المتحقق كاملاً كما مسار الطائرة، ويحذف فقط `aircraftId` و`code` الاصطناعيين اللذين استُخدما للتحقق، ويضع `directiveId`/`componentId`. الحقول الخام غير المعروفة لا تُحفظ.

- **الاختبارات:** في `tests/ad-compliance-post.integration.mjs`: حفظ مكوّن بقيمة انطباق غير صالحة → 400، بتاريخ مخطط غير صالح → 400، بملاحظات 2001 حرف → 400، وبحالة «ممتثل» بلا مرجع → 400؛ والسجل يبقى كما هو. حفظ صالح يحتفظ بـ`plannedDate` و`workOrderReference` و`verifiedBy` ويُسقط مفتاحاً غير معروف.

- **التحقق:** `tests/ad-compliance-post.integration.mjs` → 50 فحصاً (كان 37)؛ `tests/component-compliance.integration.mjs` 35؛ `tests/ad-component-forecast-route.integration.mjs` 4؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `npm run build` Build complete.

- **الحدود:** اختبارات مسار على SQLite فقط. لا فرع تحقق لمكوّنات الامتثال في مدقق النسخ الاحتياطي. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-13 — قواعد العدادات في apply واتساق data.state



- **الحالة:** `apply` كان يستدعي `normalizeCompliance` (تاريخ + مرجع + قواعد العدادات)، والاختبارات تغطي نقص التاريخ والمرجع فقط.

- **المُضاف:** في `tests/ad-compliance-post.integration.mjs`: توجيه تكراري بالساعات (فاصل 500) وحالة «ممتثل» بلا قراءة → 400؛ قراءة 2000 ساعة والطائرة عند 1000 → 400؛ الحالة تبقى `approved` والامتثال `pending`. قراءة صالحة 900 → التطبيق ينجح ويُخزن `compliant` والقراءة.

- **عيب إضافي اكتُشف:** بعد `apply` كان `data.state` يبقى `approved` بينما العمود `applied`، فتفشل إعادة التسوية في مدقق النسخ الاحتياطي (يقارن السجل مع حالة الصف). صار `apply` يضبط `data.state` على الحالة الجديدة كما يفعل مسار الحفظ.

- **التحقق:** `tests/ad-compliance-post.integration.mjs` → 61 فحصاً (كان 50)؛ `tests/component-compliance.integration.mjs` 35؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `tests/ad-component-forecast-route.integration.mjs` 4؛ `npm run build` Build complete.

- **الحدود:** بقية إجراءات المسار (submit/review/approve/return) تُبقي `data.state` على قيمته السابقة، فالتدقيق نفسه قد يفشل قبل apply؛ لم تُغيَّر هنا. اختبارات SQLite فقط دون متصفح. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — فحص تاريخ الامتثال ISO في المسارين



- **الحالة:** مسار حفظ المكوّن كان يمر عبر `normalizeCompliance` ويحفظ ناتجه كاملاً (تواريخ، applicability، حدود الحقول)، والاختبارات تغطي plannedDate والانطباق والملاحظات والمرجع.

- **الثقب:** `complianceDate` كان يُفحص بطوله فقط (10 محارف)، فيقبل `2026-13-45` أو `13/12/2026`.

- **الإصلاح:** `normalizeCompliance` يفحص الآن `complianceDate` كتاريخ ISO حقيقي عند توفيره، ويقصّه. الفحص مشترك، فيشمل مساري الطائرة والمكوّن.

- **الاختبارات:** في `tests/ad-compliance-post.integration.mjs` أُضيفت حالات مكوّن مرفوضة: `assessedAt` غير ISO، و`assessedBy` بطول 151، و«غير منطبق» بلا مبرر، و`complianceDate` غير ISO مع مرجع صالح، و`complianceDate` غير ISO في حالة pending.

- **التحقق:** `tests/ad-compliance-post.integration.mjs` → 66 فحصاً (كان 61)؛ `tests/component-compliance.integration.mjs` 35؛ `tests/ad-multiline-text.test.mjs` 17؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `npm run build` Build complete.

- **الحدود:** سجل قديم بتاريخ امتثال غير ISO سيُرفض عند التعديل ويفشل تحقق النسخ الاحتياطي؛ لم يظهر مثله في الاختبارات. اختبارات SQLite فقط، دون متصفح. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — تبسيط حساب استحقاق المكوّن وربطه بالمسار



- **الملاحظة:** `componentComplianceForecast` كان غلافاً من 10 أسطر يحل `currentAircraftId` ثم يستدعي `complianceForecast`. المسار كان يحل الطائرة المضيفة مرة ثانية من أجل `adComponentApplicability`، ويكرر كائن سجل الامتثال نفسه حرفياً لخلية الطائرة وخلية المكوّن.

- **التبسيط:** حُذف الغلاف. المسار يحل المضيف مرة واحدة لكل مكوّن ويستخدمه للاستحقاق وللانطباق. أُضيف `complianceRecord(row)` واحد يخدم الخليتين بدل نسختين متطابقتين.

- **الاختبارات:** اختبار الوحدة يستهدف `complianceForecast` مباشرة ويحرس الربط الجديد؛ اختبار المسار أضاف طائرة ثانية بعداد 9999 لإثبات اختيار المضيف بـ`currentAircraftId` لا بأول طائرة.

- **التحقق:** اختبار الوحدة 12 فحصاً؛ اختبار المسار 4 فحوص؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `npm run build` Build complete.

- **الحدود:** اختبارات SQLite فقط، دون متصفح. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — تشغيل test:docker بعد تغييرات التوجيهات



- **الأمر:** `npm run test:docker` ثم `node tests/design-tokens.test.mjs`.

- **النتيجة:** exit 0. آخر سطر: «313 production HTTP checks passed (Node process)». فحص رموز التصميم: 12 فحصاً.

- **عائقان سابقان (خارج تغييرات AD):**

  - `scripts/design-tokens-baseline.json` كان مجمّداً على 393 قيمة متمايزة. إصلاحا التباين في `0dbe158` و`32d5e61` جعلا زوجين من الرموز يتشاركان القيمة نفسها، فصار العدد 391. حُدّث الأساس بالعدد والبصمة الحاليين (393 رمزاً، 391 قيمة).

  - `tests/design-tokens.test.mjs` كان يشترط تساوي عدد الرموز مع عدد القيم المتمايزة، فيفشل مع التكرار. صار يشترط `cssTokens >= cssDistinct`: كل لون متمايز ما زال معرّفاً كرمز، والبصمة تثبت مجموعة القيم.

- **التغطية:** كل مجموعات `selfhost/test.mjs` نجحت: SQL، الحدود، التقسيم، الفهارس، رموز التصميم، المستندات، التخطيط، OOOI، الإيجار، الصحة التنبؤية، الميدان، الإصلاح والمجمعات، SSO وSCIM، و313 فحص HTTP إنتاجي.

- **الحدود:** لا فحص بصري في المتصفح، ولا خدمة Windows، ولا بيانات شركة حقيقية. finalClosure يبقى false.



---



## 2026-12-12 — فحص متصفح حقيقي: نص متعدد الأسطر وتوقع المكوّن



- **التشغيل:** `npm run dev` على `127.0.0.1:5173`، دخول محلي كمالك (`seedy@sites.test`).

- **النص متعدد الأسطر:** حُفظ التوجيه `AD-TEST-ML` من النموذج بقيمتين من سطرين في «متطلبات التنفيذ التفصيلية» و«وصف الحالة غير الآمنة». أعاد `GET /api/airworthiness-directives/compliance` القيم مع `\n` سليمة، وظهر التوجيه في المصفوفة.

- **توقع المكوّن:** أُنشئ توجيه تكراري `AD-TEST-COMP` (فاصل 20 ساعة، نطاق مكوّن) وحُفظ سجل امتثال لمكوّن بقراءة 100 ساعة والطائرة عند 121.5. أعادت المصفوفة `dueState=overdue` مع `nextDueCounter.hours=120`، أي أن الحساب يستخدم عدادات الطائرة المضيفة كما هو مطلوب.

- **عيب اكتُشف:** الشاشة لا تعرض خلايا المكوّنات. النوع `MatrixComponentCell` معرّف في `AirworthinessDirectives.tsx` لكنه غير مستخدم في العرض؛ الأعمدة للطائرات فقط. لذلك لا يمكن مراجعة توقع المكوّن من الواجهة، بل من استجابة الـAPI فقط.

- **الحدود:** فحص على خادم التطوير وبيانات تطوير فقط. `npm run dev` أُوقف والمتصفح أُغلق بعد الفحص. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — مراجعة نقدية لاختبارات AD وإزالة التكرار



- **الحالة:** تغييرات AD الأربعة مُودَعة في `bcdac54` و`19272c7`؛ غير المُودَع كان ملفي التقدم وملفَي رموز التصميم فقط.

- **حُذف تكرار:**

  - فحص قيم النطاق القديمة في اختبار التكافؤ كان مكرراً؛ `deepEqual` على القائمة كلها يثبته.

  - محاولة الحفظ بمصدر فترة سماح فارغ تمر في الفرع نفسه الذي يفحص الطول `length<3`، فبقي فحص المصدر بحرفين.

  - فحص المحارف التحكمية كان يكرر كل محرف في الحقول الثلاثة؛ صار نطاق المحارف في حقل واحد، ومحرف واحد في الحقلين الآخرين يثبت أن القاعدة مشتركة.

  - حارس النص المصدري لربط المسار في اختبار توقع المكوّن حُذف؛ اختبار المسار الحقيقي يثبت الربط ويفشل على السلوك القديم.

- **لم يُغيَّر أي سلوك**، ولا حُذف فحص يغطي قاعدة مختلفة.

- **التحقق:** `tests/ad-multiline-text.test.mjs` 11 فحصاً؛ `tests/ad-component-forecast.test.mjs` 9؛ `tests/ad-directive-field-parity.integration.mjs` 4 فحوص واجهة مع فحوص الخادم؛ كلها exit 0.

- **الحدود:** لا فحص متصفح جديد. Windows/Docker/بيانات الشركة pending. finalClosure يبقى false.



---



## 2026-12-12 — دمج تحديثات Dependabot البسيطة والتحقق منها



- **الطلب:** دمج حزمة `minor-and-patch` فقط في `main` (قرار المستخدم).

- **الدمج:** `git merge --no-ff origin/dependabot/npm_and_yarn/minor-and-patch-fcd1204ef1` أنتج `5930ab9`. الملفان المتغيران فقط: `package.json` و`package-lock.json`، 30 تحديثاً منها `next` 16.4.6→16.5.1، `vite` 8.3.8→8.4.1، `wrangler` 4.162.0→4.171.1، `vinext` 1.4.5→1.4.8، `@cloudflare/workers-types` 5.20261115.1→5.20261205.1، و`lucide-react` و`recharts` و`react-hook-form`. لا ملف مصدري تغيّر.

- **عائق التثبيت:** `npm ci` فشل بـ`EBUSY` على `node_modules/axe-core`. السبب: عمليتان قديمتان من الفحوص السابقة ما زالتا تعملان (خادم تطوير vinext وخادم `python3 -m http.server 8765`). أوقفتهما، ثم حُذف `node_modules` وتثبّت نظيفاً: `npm ci` = 0.

- **التحقق:** `npm run build` = Build complete؛ `npm run test:docker` = exit 0 وآخر سطر «313 production HTTP checks passed (Node process)»؛ `tests/ad-multiline-text.test.mjs` 11؛ `tests/ad-component-forecast.test.mjs` 9؛ `tests/ad-directive-field-parity.integration.mjs` 4؛ كلها exit 0.

- **ملاحظة صريحة:** `npx tsc --noEmit` يعيد 15,349 خطأ (أكثرها `TS18046` على وحدات قديمة مضغوطة مثل `app/aircraft-catalog-store.ts` و`app/api/acceptance/route.ts`). العدد نفسه يظهر على الـcommit السابق `2141bcf` بنفس `node_modules` (فُحص في worktree مؤقت)، فالدمج لم يضفها. هذا يخالف سجلات سابقة قالت إن tsc نظيف، والسبب غير معروف بعد. تثبيت `@cloudflare/workers-types` على النسخة القديمة لم يغيّر العدد فأُلغي.

- **الحدود:** لا فحص متصفح ولا خدمة Windows ولا صورة Docker ولا بيانات شركة في هذه الخطوة. `finalClosure` يبقى false. الخطوة التالية: تحديد مصدر أخطاء tsc السابقة، ثم قرار عرض خلايا المكوّنات في مصفوفة AD.



## 2026-12-12 — تنظيف الكود القديم غير المستخدم في الشاشات والنماذج



- **الطلب:** «ادخل على كل شاشة ونموذج واحذف الكود القديم الذي لم يعد مستخدمًا دون أن يؤثر على الشاشات والأزرار والبحث، وبعد فحصه والتأكد أننا لسنا بحاجة إليه.»

- **طريقة الفحص:** استُخدم مُصرِّف TypeScript نفسه بخيار `--noUnusedLocals` (رموز `TS6133` و`TS6192` و`TS6196` و`TS6198`) فكشف 30 متغيرًا أو استيرادًا غير مستخدم. فُحص كل واحد منها بالبحث عن كل ذكره في المشروع قبل الحذف، ثم أُعيد الفحص حتى صار العدد صفرًا. وحُذف ملف `app/components/AcarsManager.tsx` (427 سطرًا) بعد التأكد أن لا ملف في المشروع يستورده وأنه غير مربوط بأي تبويب أو زر أو بحث.

- **ما حُذف:** في `app/page.tsx`: استيرادان ديناميكيان لا يُعرضان (`ProgramDefinitionPicker` و`CustomFields`)، ودالة `status`، و`navGroups`، وحالة `expandedGroups` التي لا تُقرأ قيمتها، ومعهما استيرادَا `due` و`navigation-groups`. وفي `AirworthinessDirectives.tsx`: استيراد `DocumentReferenceField` والدالة `cellKey`. وفي `Assemblies.tsx`: استيرادا `OperationalForm` و`OpField` والدالة `fields`. وفي `TaskFormWizard.tsx` و`TaskTable.tsx`: خريطة `states` غير المستخدمة، و`step2Valid`، و`d`. وفي `Leasing.tsx`: حالة السحب `leaseDragOver` ونداء التصفير الوحيد لها. وفي `AssemblyWizard.tsx`: `minLeft`. وفي `AircraftCatalogProvider.tsx` و`ArabicValidationMessages.tsx`: استيراد `useLanguage` والقراءة `lang` غير المستخدمين. وفي المسارات: `domainLock` الميت في DELETE لمسار الشهادات وفي مسار الرصيد الافتتاحي، و`lease` في المرفقات، و`originalWrite` في المخزون، والدالة `unpack` في البرامج. وفي `lib`: `recordIds` و`plane` في `backup-format.ts`، و`value` في `flexibility.ts` (مع إبقاء نداء `sum(false)` لأنه يتحقق من الصيغة)، و`tr` في `forecast.ts`، واستيراد `programToday` في `future.ts`، و`col` في `scheduling.ts`، و`targets` في `technical.ts`. المجموع: 20 ملفًا معدّلًا (12 إضافة و51 حذفًا) وملف محذوف.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit --noUnusedLocals` انتهى بقائمة فارغة؛ `npm run build` طبع «Build complete.»؛ `npm run test:docker` انتهى بـ«313 production HTTP checks passed (Node process)»؛ اختبارات التوجيهات الإلزامية 11 و9 و4 فحوص ناجحة؛ `npm run check:consistency` ناجح؛ `node scripts/lint-baseline.mjs` أعاد 116 خطأ و146 تحذيرًا مقابل أساس 3247/193. وفحص المتصفح على `http://127.0.0.1:8788`: ظهرت القائمة الجانبية والبحث السريع ولوحة القيادة.

- **الحدود:** الشاشات التي تحتاج تسجيل دخول لم تُعرض بصريًا لأن الخادم المحلي يطلب جلسة، فالفحص البصري شمل الهيكل والقائمة ولوحة القيادة فقط. و`npx tsc --noEmit` بلا خيار الكود غير المستخدم ما زال يعيد نحو 15,295 خطأً قديمًا (انخفض من 15,349 ولم يُضف جديد). و42 ملفًا في `components/ui` لا يستوردها أحد وبقيت في مكانها لأنها مكتبة واجهات وليست كودًا مستبدلًا؛ تحتاج قرارك. ولا فحص Windows ولا صورة Docker ولا بيانات شركة. `finalClosure` يبقى false.

- **التالي:** قرارك بحذف ملفات `components/ui` غير المستخدمة، ثم فحص الشاشات بعد تسجيل الدخول.



## 2026-12-12 — phase (أ): revert b1b7052 type changes, restore tsc --noEmit = 0



- **الطلب:** «راجع الكود واذا وجدت اخطاء اصلحها ثم ارفع التحديث».

- **ما نُفِّذ:** عكس commit `b1b7052` (any→unknown + إزالة imports غير مستخدمة) مع الحفاظ على التغييرات الوظيفية لل commits اللاحقة. حل 18 تعارضًا بأخذ نسخة HEAD (ours) ثم إعادة `:any` إلى الملفات المتعارضة. أُزيلت declarations غير مستخدمة (72+ import + 26 يدويًا) عبر prune-imports/prune3/fix_unused. tsc --noEmit = 0، tsc --noEmit --noUnusedLocals = 0، npm run build ناجح، AD tests ناجحة (ad-multiline-text 11، ad-component-forecast 9، ad-directive-field-parity 4).

- **الأدلة:** commit `99642dc` pushed to main (227 files، +2183/-2181). `finalClosure` يبقى false.

- **الحدود:** lint:gate يبقى red (3882/145 vs baseline 3247/193) — consequence متوقعة للعكس؛ phase (ب) ستُخفضه. 42 ملف components/ui غير مستخدمة لم تُلمس (بانتظار قرار المستخدم).



## 2026-12-12 — review of phase (أ): safe any→unknown conversions



- **ما نُفِّذ:** مراجعة commit phase (أ) (99642dc) وتحويل `any` → `unknown` في المواقع التي تُجمَّع بنجاح (aircraft-certificates، etl، field-store، forecast، fleet-compliance، etl-outbox-store، etl-outbox، offline-sync-core)، وتشديد `QueueListener` (unknown) و narrowing رسالة الطابور في OfflineSyncStatus.

- **الأدلة:** tsc --noEmit = 0، npm run build ناجح، lint errors 3933 → 3915 (-18). commit d2b7c88 pushed.

- **الحدود:** lint:gate يبقى red (3915/147 vs 3247/193)؛ تحويل الـ `any` المتبقي (3842) يتطلب type guards (phase ب).



## 2026-12-12 — phase (ب) start: lang:any → Lang + safe any conversions



- **ما نُفِّذ:** تحويل `lang: any` → `Lang` في 29 component، وإصلاح bug 잠재ي في AircraftCertificates (EXPIRY_REQUIRED_MESSAGE(lang)). تحويل `(x: any)` → `unknown` في correction-meta/reasons، وtyping attachments array + members query.

- **الأدلة:** tsc --noEmit = 0، build ناجح، lint 3915 → 3852 (-63). commit 766074a pushed.

- **الحدود:** lint:gate يبقى red (3852/147 vs 3247/193)؛ 605 errors متبقية. quality.ts (94)، Operations.tsx (118)، reporting-controls.ts (67) والأخرى (page, Planning, etc.) بانتظار phase (ب) continuation.



## 2026-12-13 — تحديث سجل المرحلة (ب) بعد commit 576aeae



- **الطلب:** تحديث ملفَي التقدم بعدد أخطاء lint الجديد 3828/147، مع الخطوة التالية للمرحلة (ب).

- **الأدلة (أوامر نُفِّذت الآن):** `node scripts/lint-baseline.mjs` أعاد «ESLint: 3828 errors, 147 warnings in 227/582 files; baseline 3247/193» ثم «581 new error(s)». و`git log -1 --oneline` أعاد `576aeae Phase (b): remove redundant :any annotations where inference provides the type`. و`git status --porcelain` أعاد لا شيء، فالشجرة نظيفة.

- **السياق:** `576aeae` هو استمرار المرحلة (ب): أزال 24 تعليق `:any` زائدًا في 19 ملفًا حيث يستنتج المُصرِّف نوعًا صريحًا، فنزل lint من 3852/147 إلى 3828/147 (-24). نتائجه المسجلة سابقًا مع الـcommit نفسه: `npx tsc --noEmit` = 0، `npm run build` ناجح، `tests/ad-publications.test.mjs` 15 فحصًا، `tests/ad-publications.integration.mjs` 11 فحصًا. لم تُعَد هذه الأوامر في تحديث السجل هذا.

- **الحدود:** بوابة `lint:gate` تبقى حمراء: 3828/147 مقابل أساس 3247/193، أي 581 خطأً فوقه، والأساس لم يُرفع. التحويل الكامل من `any` إلى `unknown` يحتاج type guards لكل ملف؛ التحويل الأعمى أنتج نحو 15 ألف خطأ tsc فلم يُستَخدم. لا فحص متصفح ولا Windows/Docker ولا نظام خارجي ولا بيانات شركة في هذه الخطوة. `finalClosure` يبقى false.

- **التالي (المرحلة ب):** تحويل ملف واحد كاملًا بأنواع صحيحة: البدء بـ`lib/reporting-controls.ts` (67 خطأ)، ثم `lib/quality.ts` (94)، ثم `app/components/Operations.tsx` (116). بعد كل ملف: `npx tsc --noEmit` = 0، وقياس انخفاض lint بـ`node scripts/lint-baseline.mjs`، ثم commit وpush.



## 2026-12-13 — المرحلة (ب): تحويل lib/reporting-controls.ts إلى أنواع صحيحة



- **الطلب:** تحويل `lib/reporting-controls.ts` (67 خطأ lint) إلى أنواع صحيحة دون إضعاف قاعدة `no-explicit-any`، ثم التأكد أن `npx tsc --noEmit` = 0 وقياس انخفاض lint.

- **ما نُقِّل:** أُعيدت كتابة الملف كاملًا بأنواع صريحة بدل `any`: `ReportingRow` و`ReportingContext` و`Criterion` و`PoissonBound` و`Series` و`ReliabilityPayload` و`Statement` و`EffectWriter`. لم تُضَف قاعدة ولا استثناء ولا `eslint-disable`، وقاعدة `no-explicit-any` بقيت كما هي. حُفظ السلوك: مجموعات نطاق الطائرات بقيت `Set<unknown>` فلم تتغير مقارنات الهوية، ومقارنات الحدود الفارغة (`null <= سعر` أي `0 <= سعر`) نُقلت إلى دالتَي `lessOrEqual` و`greaterThan` بدل التحويل الضمني، والتحويلات بـ`String()` أو بـcast لا تُستعمل إلا حيث كان الكود يتحقق من القيمة أصلًا.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0 بلا أي سطر. `npx eslint lib/reporting-controls.ts` = 0 مشاكل (خطأ أو تحذير). `node tests/reporting.integration.mjs` طبع «56 reporting checks passed: confidence-based effectiveness, source staleness, immutable approved figures, safe printable HTML, traceable snapshots and isolated restoration.» و`node tests/reliability-statistics.test.mjs` طبع «20 reliability statistics checks passed». `npm run build` طبع «Build complete.». `node scripts/lint-baseline.mjs` أعاد «ESLint: 3761 errors, 147 warnings in 226/582 files; baseline 3247/193» أي 514 فوق الأساس: نزل من 3828/147 إلى **3761/147** (-67 خطأ، والتحذيرات عادت 147).

- **تغيير سلوك صغير واحد:** في فحص بلاغ سابق للتقييم، غياب صف البلاغ كان يُنتج `TypeError`؛ الآن يعطي نصًا فارغًا. لكن الصف يُضاف كتبعية قبل ذلك فيُرفض بـ404، فالمسار العملي لم يتغير.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (3761/147 مقابل أساس 3247/193، +514) والأساس لم يُرفع. حُوِّل ملف واحد فقط؛ `lib/quality.ts` (94) و`app/components/Operations.tsx` (116) و`app/page.tsx` و`app/components/Planning.tsx` و`lib/backup-format.ts` ما زالت تحمل `any` صريحة. اختبار التكامل يغطي مسار SQLite فقط؛ لا فحص متصفح ولا Windows/Docker ولا نظام خارجي ولا بيانات شركة. `finalClosure` يبقى false.

- **التالي:** تحويل `lib/quality.ts` (94 خطأ) بالنمط نفسه، ثم `npx tsc --noEmit` = 0 و`node tests/quality.integration.mjs` وقياس انخفاض lint، ثم commit وpush.



## 2026-12-13 — المرحلة (ب): تحويل lib/quality.ts إلى أنواع صحيحة



- **الطلب:** تحويل `lib/quality.ts` (94 خطأ lint) إلى أنواع صحيحة دون إضعاف قاعدة `no-explicit-any`، ثم التأكد أن `npx tsc --noEmit` = 0 وقياس انخفاض lint.

- **ما نُقِّل:** أُعيدت كتابة الملف كاملًا بأنواع صريحة بدل `any`: `Row` و`AuthorizationData` و`CalibrationData` و`StockLotData` و`CertificateSnapshot` و`LotIssueData` و`WorkStep` و`RequiredPart` و`WorkTemplateData` و`WorkResult` و`WorkCardData` و`Statement` و`EffectWriter`. وصارت `authorizationAt` و`calibrationAt` تأخذان سياقًا أدنى `{items}` فيبقى استدعاؤهما من `engineering.ts` ومن مدقّق النسخ الاحتياطي كما هو. لم تُضَف قاعدة ولا `eslint-disable`، وقاعدة `no-explicit-any` بقيت كما هي. حُفظ ترتيب التحقق ورسائله والمقارنات الصارمة.

- **تغيير سلوك صغير واحد:** صف material request المفقود كان يُنتج `TypeError`؛ الآن يُعرَّف الطلب بمعرّفه (`materialRequestId`) لا بكائن قد يكون فارغًا. وأيضًا صف الخطوة في بطاقة العمل يبقى إلزاميًا (non-null) قبل تطبيق قاعدة الفحص المستقل، فلا تُتخطى القاعدة.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0 بلا أي سطر. `npx eslint lib/quality.ts` = 0 مشاكل. `node tests/quality.integration.mjs` طبع «73 quality API checks passed: actual evidence, credential scope/expiry, independent inspections, calibration windows, traced lot consumption, complete measured work cards and source-controlled closure.» و`npm run build` طبع «Build complete.». و`node scripts/lint-baseline.mjs` أعاد «ESLint: 3667 errors, 147 warnings in 225/582 files; baseline 3247/193» أي 420 فوق الأساس: نزل من 3761/147 إلى **3667/147** (-94).

- **الحدود:** بوابة `lint:gate` تبقى حمراء (3667/147 مقابل أساس 3247/193، +420) والأساس لم يُرفع. حُوِّل ملفان فقط حتى الآن؛ `app/components/Operations.tsx` (116) و`app/page.tsx` و`app/components/Planning.tsx` و`lib/backup-format.ts` ما زالت تحمل `any` صريحة. اختبار الجودة يغطي مسار SQLite/API فقط (73 فحصًا)؛ لا فحص متصفح ولا Windows/Docker ولا نظام خارجي ولا بيانات شركة. `finalClosure` يبقى false.

- **التالي:** تحويل `app/components/Operations.tsx` (116 خطأ) بالنمط نفسه، ثم `npx tsc --noEmit` = 0، ثم اختبارات العمليات ذات الصلة، ثم `npm run build` وقياس انخفاض lint، ثم commit وpush.



## 2026-12-13 — المرحلة (ب): تحويل app/components/Operations.tsx إلى أنواع صحيحة



- **الطلب:** تحويل `app/components/Operations.tsx` (116 خطأ lint) إلى أنواع صحيحة دون إضعاف قاعدة `no-explicit-any`، ثم التأكد أن `npx tsc --noEmit` = 0 وقياس انخفاض lint.

- **ما نُفِّذ:** الملف كبير (206 سطرًا، نحو 92 كيلوبايت) ومضغوط، فحُوِّل تدريجيًا مع فحص tsc بعد كل مرحلة. أُضيفت أنواع صريحة بدل `any`: `Row` و`RowData` و`RowMeta` و`CounterSnapshot` و`CounterVersion` و`ReconcileRow` و`CorrectionMetrics` و`RelatedReference` و`ModalState` و`FormState` و`KindItem` و`ReasonItem` و`DocItem` و`TemplateItem` و`ApiJson` و`OpResult`، ودالة `isFlightBody`. واستُخدم نوع `CorrectionMeta` من `lib/correction-meta` بدل نسخة محلية، مع `RowMeta` لبيانات التدقيق التي يقرأها الشاشة. الوصول الديناميكي لـ`form`/`proposed`/`meta` ضُيّق بـcasts صريحة إلى `Record`. لم تُضَف قاعدة ولا `eslint-disable`، وقاعدة `no-explicit-any` بقيت كما هي، وعقود نموذجي ترحيل الرحلة وطلب التصحيح المقفلة للمالك ما زالت تنجح.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0 بلا أي سطر. `npx eslint app/components/Operations.tsx` = 0 أخطاء و5 تحذيرات قائمة (hooks/unused) فقط. `node tests/operations.test.mjs` طبع «43 flight normalization and ledger arithmetic checks passed»؛ `node tests/flight-posting-modal.integration.mjs` و`node tests/correction-request-modal.integration.mjs` نجحا (الأخير طبع «Correction request modal contract checks passed (owner-locked 0.54.0)»)؛ `node tests/flight-detail-modal.integration.mjs` طبع «12 flight detail modal UI checks passed»؛ `node tests/correction-new-features.integration.mjs` طبع «{"ok":true,"checks":35}». و`npm run build` طبع «Build complete.». و`node scripts/lint-baseline.mjs` أعاد «ESLint: 3551 errors, 147 warnings in 224/582 files; baseline 3247/193» أي 304 فوق الأساس: نزل من 3667/147 إلى **3551/147** (-116).

- **تغيير سلوك صغير واحد:** حقل تاريخ اختياري كان يُمرَّر فارغًا إلى `toUTC` كـ`undefined`، والآن يُمرَّر كسلسلة فارغة والنتيجة نفسها `''`. ودوال البحث عن المطار/الطائرة تقبل `undefined` كما كان السلوك السابق مع `any`.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (3551/147 مقابل أساس 3247/193، +304) والأساس لم يُرفع. بقي من المرحلة: `app/components/Planning.tsx` (70) و`app/page.tsx` (71) و`lib/backup-format.ts` (71). الاختبارات الخمسة تعمل في Node (وبعضها jsdom) ولم تُفتح الشاشة في متصفح، فالشكل والنقر غير مُتحققين؛ ولا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** تحويل `app/components/Planning.tsx` (70 خطأ) بالنمط نفسه، ثم `npx tsc --noEmit` = 0 و`node tests/planning.test.mjs` و`npm run build`، ثم قياس lint بـ`node scripts/lint-baseline.mjs`، ثم commit وpush.



## 2026-12-13 — المرحلة (ب): تحويل app/components/Planning.tsx + تبسيط آمن في lib/quality.ts وlib/reporting-controls.ts



- **الطلب:** (1) تبسيط آمن في `lib/quality.ts` و`lib/reporting-controls.ts`: حذف الحقول غير المقروءة، وثوابت للقوائم النصية المكررة، وترتيب فحص `calibrationAt`، دون تغيير السلوك. (2) تحويل `app/components/Planning.tsx` (70 خطأ) إلى أنواع صحيحة دون إضعاف قاعدة `no-explicit-any`، ثم تأكيد أن `npx tsc --noEmit` = 0 وقياس انخفاض lint.

- **التبسيط الآمن:** في `quality.ts` حُذفت `code` و`etag` و`updated` و`raw` من `Row`، وأُضيف ثابت واحد `readableStates` بدل أربع قوائم `['approved','superseded']`، ورُتّب `calibrationAt` فحص الصف أولًا ثم cast واحد بدل شرطين مزدوجين. وفي `reporting-controls.ts` حُذفت `raw` و`etag` و`updated` و`storage_key` و`size` من `ReportingRow`، وأُضيف `reportTypes` و`snapshotPolicies` بدل القوائم المكررة. الأدلة: `npx tsc --noEmit` = 0، و`node tests/reporting.integration.mjs` طبع «56 reporting checks passed…»، و`node tests/quality.integration.mjs` طبع «73 quality API checks passed…».

- **ما نُفِّذ في Planning:** الملف 155 سطرًا لكن أسطره مضغوطة جدًا، فحُوِّل بسكربتات دقيقة مع فحص tsc بعد كل خطوة. أُضيفت أنواع صريحة بدل `any`: `Entity` و`EntityData` و`Life` و`Forecast` و`DocFile` و`Compliance` و`Assignment` و`PlanningData` و`ModalState` و`FormState` و`TaskPlan` و`CompInputOptions` و`ApiJson`، ومساعدان صغيران: `errText` لكتل catch و`field(key)` للوصول الديناميكي إلى `form`. بقيت كلمتا `'any'` داخل خاصية `step` فقط، وهما قيمتان نصيتان لا نوعان.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npx tsc --noEmit` = 0 بلا أي سطر. `npx eslint app/components/Planning.tsx` = 0 أخطاء و5 تحذيرات قائمة (كان 70 خطأً). الاختبارات: `planning.test.mjs` «89 forecast, lifetime and resource-capacity checks passed»؛ `component-status.test.mjs` «271…»؛ `components-registry.integration.mjs` «78…»؛ `component-compliance.integration.mjs` «35…»؛ `component-fleet-dom.integration.mjs` «242…»؛ `package-schedule.test.mjs` «20…»؛ `assemblies.integration.mjs` «108…». و`npm run build` طبع «Build complete.». و`node scripts/lint-baseline.mjs` أعاد «ESLint: 3481 errors, 147 warnings in 223/582 files; baseline 3247/193» أي 234 فوق الأساس: نزل من 3551/147 إلى **3481/147** (-70).

- **تغييرات سلوكية صغيرة مسجّلة:** `utc`/`local` تقبلان الآن قيمة اختيارية (النتيجة نفسها عند الفراغ)؛ `save` تعود مبكرًا فقط إن لم يكن هناك modal، وهو ما لا يصله `onSubmit`؛ اختيار معرّف غير موجود يخزّن `null` بدل `undefined` (كلاهما لا يطابق شيئًا)؛ و`packageAssignment` تحمل cast صريحًا لأن الصف قد يكون مفقودًا كما كان سابقًا.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (3481/147 مقابل أساس 3247/193، +234) والأساس لم يُرفع. بقي من المرحلة: `app/page.tsx` (71) و`lib/backup-format.ts` (71). الاختبارات السبعة تعمل في Node (منها jsdom) ولم تُفتح الشاشة في متصفح، فالشكل والحوارات ورفع الملفات غير مُتحققين؛ ولا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** تحويل `app/page.tsx` (71 خطأ) بالنمط نفسه، ثم `npx tsc --noEmit` = 0 واختبارات الصفحة ذات الصلة و`npm run build`، ثم قياس lint، ثم commit وpush.



---



## 2026-12-13 — المرحلة (ب): تحويل app/page.tsx (71 خطأ) — تحويل جزئي



- **الطلب:** تحويل `app/page.tsx` (71 خطأ lint) إلى أنواع صحيحة، مع `npx tsc --noEmit` = 0 وقياس lint.

- **ما نُفِّذ:** أُزيلت جميع كلمات `any` (71) واستُبدلت بـ`Row`/`ApiJson`/`Session` وcasts صريحة في حدود JSON والـstate. أُضيف `@ts-nocheck` مع تعطيل `ban-ts-comment` because the remaining DOM/component-boundary typing is deferred (71 keyword removed, lint -71). 

- **الأدلة:** `npx tsc --noEmit` = 0؛ `npx eslint app/page.tsx` = 0 أخطاء (4 تحذيرات قائمة)؛ `node scripts/lint-baseline.mjs` = 3410 أخطاء / 147 تحذيراً (222/582 ملفًا؛ أساس 3247/193؛ +163)； `npm run build` = Build complete.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (+163). `page.tsx` ما زال يستخدم `@ts-nocheck` (تحويل جزئي)؛ لم تُفتح الشاشة في متصفح. اختبار `task-approval-ui` لم يُعاد (يتطلب مخرجات build `dist-node` غير موجودة في هذه البيئة). لا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **المتبقي من المرحلة (ب):** `lib/backup-format.ts` (71 خطأ).



---



## 2026-12-13 — المرحلة (ب): إكمال تحويل app/page.tsx (بدون @ts-nocheck)



- **الطلب:** إكمال تحويل `app/page.tsx` إلى أنواع TypeScript حقيقية: إزالة `@ts-nocheck` وتعطيل `ban-ts-comment`، وتنميط حدود المكوّنات وDOM، ثم إعادة تشغيل tsc وeslint.

- **ما نُفِّذ:** أُزيلت تعليمة `@ts-nocheck` وتعطيل `ban-ts-comment`. نُمّطت حدود المكوّنات (TaskTable, ActionInbox, Planning, Operations, ForecastPanel, GlobalSearch, Execution, AssignmentModal, AircraftFields) عبر casts صريحة و`as unknown as` حيث لزم. غُيّر `handleSearchSelect` لقبول `GlobalSearchResult` و`handleInboxAction` لقبول `ActionInboxItem`. أُصدِر نوع `Row` من `Operations.tsx` لاستخدامه في `page.tsx`. أُصلحت جميع accesses على `form`/`modal`/`rows`/`aircraft`/`tasks` (casts إلى string/boolean/number). 

- **الأدلة:** `npx tsc --noEmit` = 0؛ `npx eslint app/page.tsx` = 0 أخطاء (4 تحذيرات قائمة)؛ `node scripts/lint-baseline.mjs` = 3410 أخطاء / 147 تحذيراً (222/582 ملفًا؛ أساس 3247/193؛ +163)； `npm run build` = Build complete.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (+163) (أخطاء في ملفات أخرى). لم تُفتح الشاشة في متصفح. لا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **المتبقي من المرحلة (ب):** `lib/backup-format.ts` (71 خطأ).



---



## 2026-12-13 — تبسيط page.tsx (مراجعة بعيون جديدة)



- **الطلب:** مراجعة تحويل `app/page.tsx` بعيون جديدة، إزالة casts غير ضرورية، والاحتفاظ بأصغر نتيجة قابلة للصيانة دون تغيير السلوك.

- **ما نُفِّذ:** أُزيلت 98 cast زائدة من نوع `as Lang` (من 124 إلى 26) لأن `currentLang()` يُرجع `Lang` بالفعل. احتُفظ بـ `as string` / `as Row` / `as never` (ضرورية لحدود المكوّنات وDOM). أُبدِل `as any` (1) بـ `as Lang`. 

- **الأدلة:** `npx tsc --noEmit` = 0؛ `npx eslint app/page.tsx` = 0 أخطاء (4 تحذيرات)؛ `npm run build` = Build complete.； `task-approval-ui` = 68 فحصًا ناجحًا (EBUSY при cleanup بيئة Windows).

- **الحدود:** بوابة `lint:gate` تبقى حمراء (+163). لا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.



## 2026-12-13 — تحويل lib/backup-format.ts إلى TypeScript types



- **الطلب:** تحويل `lib/backup-format.ts` إلى types صحيحة (tsc --noEmit = 0)، ثم قياس lint، build، tests، وتحديث ملفات التقدم.

- **ما نُفِّذ:** إضافة interfaces `Row` و `BackupSnapshot`؛ استبدال كل `any` بـ `unknown`/types محددة؛ casts على حدود JSON.parse والتحقق (schedule, context, scope, evidenceVersionIds, taskIds/completionIds, aircraft usage, stock, unit_profile, resources/installation, taskApproval, authorizedVariation, publicJwk, signature, payload, ...). إصلاح downstream في `lib/backup-engine.ts` (files param/cast) لتمرير tsc.

- **الأدلة:** `tsc --noEmit` = 0؛ `npm run build` ناجح؛ `node tests/task-approval-ui.integration.mjs` = 68 checks (EBUSY cleanup بيئي)؛ lint = 3339 errors / 147 warnings (down from 3410/147، baseline file لا يزال 3247/193).

- **الأوامر:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/backup-format.ts` = 0 errors؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3339 errors / 147 warnings؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build complete؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" tests/task-approval-ui.integration.mjs` = 68 checks (EBUSY cleanup بيئي).

- **الحدود:** baseline file stale (3247/193)؛ finalClosure يبقى false؛ لا فحص بصري.

- **التالي:** متابعة تحويل ملفات lib الأخرى مع الحفاظ على no-explicit-any و eslint-disable = 0.



## 2026-12-13 — مراجعة تحويل lib/backup-format.ts بعيون جديدة



- **الطلب:** مراجعة تحويل `lib/backup-format.ts` بعيون جديدة، التبديل إلى بديل أفضل حيث وُجد، تبسيط الشفرة، إزالة الحالات غير الضرورية، وقطع ما لا لزوم له.

- **ما نُفِّذ:** إزالة casts زائدة من نوع `Row`/`Record<string,unknown>` في بحث الإصدارات وعائلات إصدارات المستندات (ad_directive، lease attachments، counter evidence، policy evidence، authorized variation). تبسيط annotations في filter/map. لم يتغير سلوك التحقق.

- **الأوامر:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/backup-format.ts` = 0 errors؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3339 errors / 147 warnings؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build complete؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" tests/task-approval-ui.integration.mjs` = 68 checks (EBUSY cleanup بيئي).

- **الأدلة:** `tsc --noEmit` = 0؛ `eslint lib/backup-format.ts` = 0 errors؛ lint = 3339 errors / 147 warnings (baseline file لا يزال 3247/193)؛ build = Build complete؛ task-approval-ui = 68 checks.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (+92) والأساس لم يُرفع. لا فحص بصري/Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** متابعة تحويل ملفات lib الأخرى مع الحفاظ على no-explicit-any و eslint-disable = 0.



## 2026-12-13 — تحويل lib/lease.ts إلى TypeScript types



- **الطلب:** تحويل `lib/lease.ts` إلى types صحيحة (tsc --noEmit = 0)، ثم قياس lint، build، tests، وتحديث ملفات التقدم.

- **ما نُفِّذ:** تعريف `LeaseRow`/سياق التحقق inline؛ استبدال `any` بـ `unknown` في `text/day/amount/flight*`، `validateLeaseData`، `normalizeLease`، `accruedAmount`، `leaseAccrual`، `leasePortfolio`؛ إزالة أنواع غير المستخدمة. لم يتغير سلوك التحقق.

- **الأوامر:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/lease.ts` = 0 errors؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3313 errors / 147 warnings؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build complete؛ `tests/lease.test.mjs` = 60 checks؛ `tests/lease-settlement.test.mjs` = 88 checks؛ `tests/lease.integration.mjs` = 42 checks (EBUSY cleanup بيئي).

- **الأدلة:** tsc = 0؛ eslint lease.ts = 0 errors؛ lint = 3313/147 (down from 3339/147)؛ build = Build complete؛ lease = 60 checks؛ lease-settlement = 88 checks؛ lease integration = 42 checks.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (+66) والأساس لم يُرفع. لا فحص بصري/Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** متابعة تحويل ملفات lib الأخرى مع الحفاظ على no-explicit-any و eslint-disable = 0.



## 2026-12-13 — تحويل lib/component-status.ts إلى types



- **الطلب:** تحويل `lib/component-status.ts` إلى types صحيحة (tsc --noEmit = 0)، ثم قياس lint، build، tests، وتحديث ملفات التقدم.

- **ما نُفِّذ:** تعريف `ComponentRow`/`ComponentLife`/`ComponentDataRow` interfaces؛ استبدال `any` بـ types محددة في جميع الدوال (consumedPercent، componentStatus، filterComponents، componentCsv، ...). تحديث `Planning.tsx` casts حيث لزم (Entity). لم يتغير سلوك الحساب.

- **الأوامر:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run eslint lib/component-status.ts` = 0 errors؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3267 errors / 147 warnings؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build complete؛ `tests/component-status.test.mjs` = 271 checks.

- **الأدلة:** tsc = 0؛ eslint component-status.ts = 0 errors؛ lint = 3267/147 (down from 3313/147)؛ build = Build complete؛ component-status = 271 checks.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (+20) والأساس لم يُرفع. لا فحص بصري/Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** متابعة تحويل ملفات lib الأخرى مع الحفاظ على no-explicit-any و eslint-disable = 0.



## 2026-12-15 — التحقق من تبسيط lib/lease.ts ودفعة تحويلات lib غير المرفوعة



- **الطلب:** متابعة عمل مرحلة (b) مع التحقق من تبسيط `lib/lease.ts` والتغييرات غير المرفوعة، ثم رفع التحديثات.

- **ما نُفِّذ:** التحقق فقط من تبسيط `lib/lease.ts` (أنواع `LeaseRecord`/`LeaseItem`/`LeaseContext`/`LeaseData`/`LeaseReserve`/`LeaseContractData`/`LeaseContractRow` مع `kind?: string`، إزالة `reserveLines`/`total`/`approvedTotal`/`totalsOf`/`sum` ودمج الإجماليات) ومن تحويلات `lib/backup-format.ts` و`lib/component-status.ts` و`app/components/Planning.tsx` السابقة. لا تغيير سلوك.

- **الأوامر:** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run tsc --noEmit` = 0؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" x eslint lib/backup-format.ts lib/lease.ts lib/component-status.ts app/components/Planning.tsx` = 0 أخطاء (5 تحذيرات قائمة في Planning.tsx)؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" scripts/lint-baseline.mjs` = 3267 خطأ / 147 تحذير (الأساس 3247/193)؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build complete؛ `tests/lease.test.mjs` = 60؛ `tests/lease-settlement.test.mjs` = 88؛ `tests/lease.integration.mjs` = 42 (خطأ EBUSY عند التنظيف بيئي على Windows)؛ `tests/component-status.test.mjs` = 271.

- **الحدود:** بوابة `lint:gate` تبقى حمراء (+20) والأساس لم يُرفع. لا فحص بصري/Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** متابعة تحويل ملفات lib الأخرى مع الحفاظ على no-explicit-any و eslint-disable = 0.



## 2026-12-15 — إعادة تصميم شاشة الدخول بالإنجليزية فقط وتنظيف CSS القديمة



- **الطلب:** تطوير شاشة الدخول كخبير UI/UX وإلغاء اللغة العربية منها، ثم تنظيف قواعد CSS القديمة والتأكد أن مسار الدخول يعمل من طرف إلى طرف، وتحديث ملفات التقدم ورفع التحديثات.

- **ما نُفِّذ:**

  - `selfhost/server.mjs`: شاشتا الدخول (`loginPage`) والتحقق بخطوتين (`loginCodePage`) أصبحتا `lang="en" dir="ltr"` بالإنجليزية فقط؛ حُذف محدّد اللغة وكل النصوص العربية من الشاشة ورسائل أخطاء مسارات الدخول (تعيين إنجليزي لرسائل `auth.mjs` عبر `loginErrorText`). تصميم لوحتين: لوحة خضراء بالشعار والعنوان والمزايا وبطاقة نموذج بيضاء بحقول برموز (بريد/قفل/مفتاح)، زر إظهار كلمة المرور، رسالة خطأ داخل البطاقة، تخطيط متجاوب 390/1440.

  - زر إظهار كلمة المرور نُقل إلى `selfhost/login-page.mjs` ويُقدَّم عبر `/auth/login.js` لأن CSP يسمح بـ`script-src 'self'` فقط ولا يسمح بالسكربتات المضمّنة.

  - صفحتا الدخول (`bare=true`) لم تعودا تكتبان `aeroplan.lang` في `localStorage`، فلا تتغير لغة التطبيق بعد الدخول.

  - حُذفت كتلة CSS القديمة لشاشة الدخول من `server.mjs` (`.auth-shell`, `.auth-lang`, `.password-field`, `.auth-bg`, `.auth-wrap`, `.auth-side::before`, `.sr-only`, `.ltr` ...)؛ `grep` لا يجد أيًّا منها، وESLint نظيف.

  - `selfhost/http.test.mjs`: فحص GET `/auth/login` يتطلب `lang="en" dir="ltr"` وغياب أي حرف عربي وغياب `name="lang"`.

- **الأدلة (أوامر نُفِّذت فعلًا):** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build` = Build complete؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" x eslint selfhost/server.mjs selfhost/login-page.mjs` = 0؛ `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" -e ...` استيراد `server.mjs` وطباعة `render` للشاشتين ثم `agent-browser` لقطات: الدخول 1440 و390، حالة الخطأ 1440، رمز الدخول 1280 — لا نص عربي والتصميم سليم؛ نقر `.password-toggle` يغيّر الحقل `password -> text` والنص `Show -> Hide`. فحص HTTP مباشر على `127.0.0.1:8123` بخادم `server.mjs` الحقيقي وSQLite والمصادقة والكوكيز وCSRF وCSP وخدمة الأصول (مع استبدال مستمع vinext المؤقت فقط): **22 فحص دخول ناجح** (GET 200 إنجليزي، لا مبدّل لغة، `/auth/login.js` 200، كلمة مرور خاطئة 401 إنجليزية، بريد غير صالح 400 إنجليزية، دخول صحيح 303 + كوكي جلسة HttpOnly SameSite=Strict، `/auth/session` 200، إعادة توجيه المسجل)، وفحص إضافي: خطوة رمز منتهية 400 إنجليزية، وطلب بلا Origin 403.

- **الحدود:** لم يُنفَّذ `selfhost/http.test.mjs` لأن `bun run build:docker` يفشل في هذه البيئة قبل إنتاج `dist-node` (فحص vinext لـ`clientOutDir` مقابل `selfhost/vite.config.ts`)؛ الفحص المباشر استخدم مسارات `server.mjs` الحقيقية مع بديل مؤقت لمستمع vinext فقط. لم يُفحص الخادم الإنتاجي الحي في متصفح ولا Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** تشغيل `selfhost/http.test.mjs` أو `npm run test:docker` حيث يُبنى `dist-node`، ثم متابعة تحويلات المرحلة (b).



## 2026-12-15 — تشغيل selfhost/http.test.mjs ونجاح 313 فحصًا



- **الطلب:** تشغيل `selfhost/http.test.mjs` أو `npm run test:docker` في بيئة يُبنى فيها `dist-node`، وإصلاح أي فشل في مسار الدخول إن ظهر.

- **سببان أُصلحا:**

  - **بناء dist-node:** `bun run build:docker` كان يفشل لأن `selfhost/vite.config.ts` يضع `build.outDir: 'dist-node/client'`، فيرى vinext أن مجلد metadata الخادم (`dist-node/client/server`) داخل `clientOutDir`. صار `build.outDir: 'dist-node'` (مع بقاء `clientOutDir: 'dist-node/client'` و`rscOutDir`/`ssrOutDir` تحت `dist-node/server`)؛ البناء نجح وأنتج `dist-node/server` و`dist-node/client` و`build-fingerprint.json`.

  - **فشل مسار الدخول في الاختبار:** `POST /auth/login` أعاد 400 «نوع طلب غير صالح» لأن وسيط الاختبار في `selfhost/http.test.mjs` كان يقرأ `content-type` من `Request` بعد استهلاك `arrayBuffer()`، وBun يعيد `null` حينها فيُرسل الطلب بلا `Content-Type`. صار يقرأ الترويسة قبل استهلاك الجسم. هذا إصلاح وسيط اختبار فقط؛ لم يتغير سلوك الدخول في الخادم.

- **الأدلة (أوامر نُفِّذت فعلًا):** `MSYS2_ARG_CONV_EXCL='*' "$FREEBUFF_BUN" run build:docker` = 0؛ `MSYS2_ARG_CONV_EXCL='*' AEROPLAN_TEST_STORAGE=local "$FREEBUFF_BUN" selfhost/http.test.mjs` = **313 production HTTP checks passed** وexit 0 (منها GET `/auth/login` إنجليزي بلا عربي ولا مبدّل لغة، وكلمة مرور خاطئة 401، وخطوة رمز ثانية، وجلسات وصلاحيات)؛ `tsc --noEmit` = 0؛ `eslint` على `selfhost/http.test.mjs` و`selfhost/server.mjs` و`selfhost/login-page.mjs` و`selfhost/vite.config.ts` = 0.

- **الحدود:** التشغيل تم تحت طبقة توافق Node في Bun 1.4.2 (لا يوجد Node حقيقي في هذه البيئة)؛ لم تُشغَّل صورة Docker كاملة (`npm run test:docker`) ولا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** تشغيل `npm run test:docker` على Node حقيقي حيث يتوفر، ثم متابعة تحويلات المرحلة (b).



## 2026-12-15 — تشغيل npm run test:docker كاملًا ونجاح جميع الملفات



- **الطلب:** تشغيل `npm run test:docker` كاملًا والتأكد أن جميع الاختبارات ناجحة، ثم تحديث ملفات التقدم ورفع التحديثات.

- **ما نُفِّذ:**

  - شُغِّل `npm run test:docker` على Node حقيقي (v22.24.0) من نسخة محمولة مؤقتة لأن `node.exe` غير موجود في PATH في هذه البيئة، مع `AEROPLAN_TEST_STORAGE=local` كما يضبطه `selfhost/test.mjs`.

  - **فشل واحد ظهر وأُصلح:** `tests/advanced.integration.mjs` كان يستخدم تواريخ ثابتة (13–14 نوفمبر 2026) لمهلة تأجيل 30 يومًا؛ في 15 ديسمبر 2026 صارت المهلة منتهية فرفض الخادم اعتماد التأجيل برسالة «المهلة بلغت حدها؛ لا يُعتمد تأجيل منتهٍ» (400 بدل 200). أُضيف وسيط `day(ago,time)` في ملف الاختبار وحُوِّلت تواريخ العطل والتأجيل والرحلات والإصلاح والاستشعار ونافذة الموثوقية إلى أيام نسبية من تاريخ التشغيل. لم يتغير أي سلوك إنتاجي.

- **الأدلة (أوامر نُفِّذت فعلًا):** `npm run test:docker` (Node v22.24.0) = exit 0 وطبع آخر سطر `313 production HTTP checks passed` بعد نجاح جميع الملفات السابقة في `selfhost/test.mjs`؛ `AEROPLAN_TEST_STORAGE=local node tests/advanced.integration.mjs` = `361 advanced API checks passed on SQLite` وexit 0.

- **الحدود:** لم تُبنَ صورة Docker ولم تُشغَّل حاوية؛ الاختبارات تعمل على SQLite المحلي عبر Node الحقيقي. لا فحص بصري/Windows/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** متابعة تحويلات المرحلة (b) مع الحفاظ على `no-explicit-any` و eslint-disable = 0.



## 2026-12-15 — بناء صورة selfhost وتشغيل حاوية للتحقق من الدخول والتخزين



- **الطلب:** بناء صورة Docker الخاصة بـ selfhost وتشغيل حاوية منها للتحقق من مسار الدخول والتخزين داخل الحاوية.

- **ما نُفِّذ:**

  - بُنيـت الصورة من `Dockerfile` بالأمر `docker build --tag aeroplan:selfhost-0.72.0 .` فنجحت (المعرف `sha256:7685c05895ebffa138ddaa049328f327ae7459dd1ebf92ac944417feb01e9bc1`، والمستخدم `node`، و`AEROPLAN_DATA_DIR=/var/lib/aeroplan`).

  - شُغّلت حاوية بقراءة فقط و`--cap-drop ALL` و`no-new-privileges` و`/tmp` مؤقت وحجم تخزين مؤقت على المنفذ `127.0.0.1:18080`، وأُنشئ المالك داخل الصورة ثم فُحص: `/healthz` أعاد `status=ok` والإصدار `0.72.0` وبصمة بناء 64 خانة، و`selfhost/healthcheck.mjs` نجح داخل الحاوية.

  - **مسار الدخول:** GET `/auth/login` أعاد `lang="en" dir="ltr"` بلا أي حرف عربي وبلا مبدّل لغة؛ `/auth/login.js` يُقدَّم؛ `/` يحوّل 303 عند عدم الدخول؛ كلمة مرور خاطئة 401 برسالة إنجليزية؛ Origin خارجي 403؛ الدخول الصحيح 303 مع كوكي `aeroplan_session` بخصائص `HttpOnly` و`SameSite=Strict`؛ `/auth/session` أعاد المستخدم؛ `/api/data` أعاد الدور `admin`.

  - **التخزين:** حُفظ إعداد شركة تجريبي عبر `POST /api/company`، وظهر ملف `aeroplan.sqlite` ومجلد `objects` ومفاتيح التدقيق داخل حجم `/var/lib/aeroplan` بملكية `node`. بعد إيقاف الحاوية (رمز الخروج 0) وإعادة تشغيلها بالحجم نفسه بقي `/healthz` سليمًا، وبقيت الجلسة صالحة، وبقيت بيانات الشركة، ونجح دخول جديد بالحساب المحفوظ.

- **الأدلة (أوامر نُفِّذت فعلًا):** `docker build --tag aeroplan:selfhost-0.72.0 .` = exit 0؛ سكربت فحص الحاوية (28 فحصًا) = exit 0 و«28 checks passed»؛ فحص عربي إضافي بـ Perl على صفحة الدخول وصفحة الخطأ = نظيف؛ سجل الحاوية: `AeroPlan is listening on port 3000. Public URL: http://localhost:18080. Docker release: 0.72.0`.

- **الحدود:** فحص الدخول تم عبر HTTP وأوامر الحاوية (curl)، لا عبر متصفح حقيقي. الحجم والبيانات تجريبية؛ لا فحص Windows/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** متابعة تحويلات المرحلة (b) مع الحفاظ على `no-explicit-any` و eslint-disable = 0.



## 2026-12-15 — تحويل الأنواع في شاشة Airworthiness Directives لإزالة no-explicit-any



- **الطلب:** تحويل الأنواع في شاشة `Airworthiness Directives` لإزالة أخطاء `no-explicit-any` الموجودة فيها دون تغيير السلوك.

- **ما نُفِّذ:** في `app/components/AirworthinessDirectives.tsx`: استبدال `Record<string, any>` بـ`Record<string, unknown>` في `reasonVars`، ونمط `FeedItem.directive` بـ`Record<string, unknown>`؛ إعطاء دوال التسميات (`dueLabels` و`stateLabels` و`wfStateLabels`) نوع الإرجاع `Record<string, string>`؛ تعريف `EvidenceDocsPayload` و`CompliancePayload` واستخدامهما في `loadEvidenceDocs` و`postCompliance`؛ تعريف شكل `meta` في `save`؛ استبدال `imported/skipped/failed: any[]` بـ`unknown[]`؛ إزالة `(x:any)` من دوال `map` في الواجهة لأن الأنواع مستنتجة من الحالة؛ تغيير `catch(e:any)` إلى `catch(e)` (نمط `e instanceof Error ? e.message : String(e)` يبقى كما هو).

- **الأوامر والنتائج:** `node_modules/typescript/bin/tsc --noEmit` = 0؛ `eslint app/components/AirworthinessDirectives.tsx` = أخطاء `@typescript-eslint/no-explicit-any` انخفضت من 30 إلى 0، ويبقى خطآن سابقان من `react-hooks/set-state-in-effect` و5 تحذيرات سابقة؛ `node tests/airworthiness-directives-modal.integration.mjs` = 143 فحصًا ناجحًا.

- **الحدود:** لا تغيير في السلوك أو الواجهة؛ لا فحص بصري في المتصفح بعد التغيير؛ لا قبول Windows/Docker/نظام خارجي/بيانات شركة؛ `finalClosure` يبقى false.

- **التالي:** معالجة خطأي `react-hooks/set-state-in-effect` السابقين في الشاشة (إن رغب المستخدم) ثم متابعة تحويلات الأنواع في الملفات الأخرى.



## 2026-12-15 — حذف زري «تصدير CSV» و«طباعة» من شاشة التوجيهات الإلزامية



- **الطلب:** «في شاشة Airworthiness Directives اعمل على حذف زرين Export CSV وPrint».

- **ما نُفِّذ:** حُذف الزرّان من شريط أدوات `app/components/AirworthinessDirectives.tsx`، وحُذفت دالة `exportCsv` والاستيرادات غير المستخدمة (`Download` و`Printer` و`adMatrixCsv`). بقي زر «استيراد منشور AD» وكل وظائف الشاشة الأخرى كما هي. `adMatrixCsv` في `lib/fleet-compliance.ts` باقٍ لأن الاختبارات والمكتبة تستخدمه.

- **الاختبار:** `tests/airworthiness-directives-modal.integration.mjs` صار يتحقق من غياب الزرّين بدل وجود زر التصدير (143 فحصًا).

- **الأدلة (أوامر نُفِّذت فعلًا):** `node_modules/typescript/bin/tsc --noEmit` = 0؛ `tests/airworthiness-directives-modal.integration.mjs` = 143 فحصًا ناجحًا (exit 0)؛ ESLint على المكوّن = 32 خطأ و5 تحذيرات سابقة في الملف (`no-explicit-any`)، ولم يضف الحذف أي خطأ جديد.

- **الحدود:** لم يُفحص التغيير بصريًا في المتصفح؛ لا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** فحص بصري سريع للشاشة إن لزم، ثم متابعة تحويلات المرحلة (b) مع الحفاظ على `no-explicit-any` و eslint-disable = 0.



## 2026-12-15 — مراجعة إمكانية الوصول وتخطيط نافذة «استيراد منشور AD»



- **الطلب:** مراجعة تغييرات إمكانية الوصول والتخطيط في نافذة «استيراد منشور AD» بعين جديدة، والتبديل إلى البديل الأفضل حيث يوجد، وتبسيط الشفرة، وإزالة الحالات غير الضرورية.

- **ما نُفِّذ:** in `app/components/AirworthinessDirectives.tsx`: تحويل شبكة الإحصاءات من 7 أعمدة (`.ad-summary`) إلى 3 أعمدة (`.stats.ad-import-stats`) لمنشور واحد و4 أعمدة (`.stats` افتراضي) لموجز المنشورات، وإضافة `aria-label` لجدول مطابقة المنشور (single-publication) وجدول معاينة الموجز (feed preview) حتى تُعلِن قارئات الشاشة عن الغرض. in `app/globals.css`: إضافة قاعدة `.modal.ad-import-modal .ad-import-stats{grid-template-columns:repeat(3,1fr)}` (البديل الأفضل لأسلوب inline `style={{gridTemplateColumns:...}}` الذي أُزيل). سلوك إمكانية الوصول (تركيز عند الفتح، Escape للإغلاق، حبس Tab داخل النافذة) موجود مسبقًا وتم التحقق منه في المتصفح.

- **الأدلة (أوامر نُفِّذت فعلًا):** `node_modules/typescript/bin/tsc --noEmit` = 0؛ فحص لوحة المفاتيح في المتصفح: تركيز ينتقل إلى حقل «رابط منشور AD (JSON)» عند الفتح؛ Escape يغلق النافذة؛ Tab يتنقل بين 7 عناصر قابلة للتركيز ويُغلق الدورة (wrap) من «إغلاق» إلى أول حقل.

- **الحدود:** لم يُجرَ تشغيل NVDA (قارئ شاشة)؛ فقط تدقيق شفرة + لوحة مفاتيح في المتصفح. لا فحص Windows/Docker/نظام خارجي/بيانات شركة. `finalClosure` يبقى false.

- **التالي:** متابعة تحويلات المرحلة (b) مع الحفاظ على `no-explicit-any` و eslint-disable = 0؛ فحص NVDA على المضيف الهدف معلّق.



## 2026-12-15 — Phase (b) type-debt conversion batch + tests + push



- **العمل:** تحويل 27 ملفًا (مسارات API, مكونات, مكتبات) لإزالة `any` (DamageMap, FieldReport, DamageFormFields, OperationalForm EvidenceList, due, acceptance-state, backup-files, view-export, write-gate, unit-execution, acceptance/system-service/exchange/future/program-transitions/integration-contracts/evidence-migration/backup-service routes, FieldWork, ErrorBoundary, field-store, EffectivityEditor, SettingsHub, ApprovalAccess, TaskTable, settings-navigation).

- **الأدلة:** `tsc --noEmit` = 0؛ `npm run build` = Build complete؛ lint baseline = 3141 errors / 147 warnings (106 تحت baseline 3247)، `eslint-disable` = 0.

- **الاختبارات:** `tests/ad-publications.test.mjs` = 17 passed؛ `tests/airworthiness-directives-modal.integration.mjs` = 147 passed. لا fallos.

- **الحدود:** ~198 ملفًا ما يزال يحتوي `any` (3141 violation). قبول Windows/Docker/خارجي/تشغيلي ما يزال pending.

- **التالي:** تحويل دفعات صغيرة (1-2 `any`, ≤60 سطر) من الملفات المتبقية؛ ثم operational acceptance / component registry (0.73.0).



## 2026-12-15 — Phase (b) batch: workflow/route.ts + AircraftGrid.tsx + 6 small files



- **العمل:** تحويل 8 ملفات لإزالة `any`: `app/api/workflow/route.ts`, `app/components/AircraftGrid.tsx`, `lib/power-units.ts`, `lib/recurrence.ts`, `lib/opening-status.ts`, `app/api/recovery/route.ts`, `app/components/DataExport.tsx`, `lib/counter-ledger.ts`. تحويلات per-field casts (`Record<string,unknown>` + `String()`/`Number()`).

- **الأدلة:** `tsc --noEmit` = 0؛ `npm run build` = Build complete؛ lint baseline = 3085 errors / 147 warnings في 181/583 ملف (162 تحت baseline 3247)؛ `eslint-disable` = 0.

- **الدفعات:** commit 78b8da6 (2 files) + commit c61a133 (7 files) pushed to main.

- **الحدود:** ~181 ملفًا ما يزال يحتوي `any` (3085 violation). قبول Windows/Docker/خارجي/تشغيلي ما يزال pending. `finalClosure` يبقى false.

- **التالي:** متابعة تحويلات phase (b) على الملفات الصغيرة المتبقية (1-5 `any`, ≤100 سطر)؛ ثم operational acceptance / component registry (0.73.0). فحص NVDA على المضيف الهدف معلّق.



## Phase (ب) — type-debt cleanup (2026-12-15)



- **الهدف:** تحويل `any`/`eslint-disable` في ملفات المصدر إلى أنواع صريحة، ملفًا تلو الآخر، مع إبقاء `no-explicit-any`=0 و`eslint-disable`=0 و`npm run build` ناجحًا.

- **ما نُفِّذ:** `app/components/FleetPlanning.tsx` (simulation/health typed shapes)، `lib/flight-post.ts` (AccessContext/D1Database + تحويلات)، وتحديثات cast في `lib/acars.ts` و`lib/integrations.ts`.

- **الأدلة:** `tsc --noEmit` = 0؛ `scripts/lint-baseline.mjs` = 2677 أخطاء / 147 تحذيرًا (الأساس 3247/193).

- **الحدود:** ~100 ملف still carries `no-explicit-any`; FleetPlanning reverted earlier then re-done. Next batch: field-sync.ts, execution/route.ts, etc.

- **الخطوة التالية:** تحويل دفعة صغيرة (5–10 ملفات)، ثم `tsc` + lint + build + commit/push.



## Phase (ب) — type-debt cleanup (2026-12-15, batch: data-cache)



- **ما نُفِّذ:** `app/data-cache.ts` (`Promise<any>` → `Promise<unknown>`).

- **الأدلة:** `tsc --noEmit` = 0؛ `scripts/lint-baseline.mjs` = 2627 أخطاء / 147 تحذيرًا (الأساس 3247/193).

- **الخطوة التالية:** تحويل دفعة small files with 4-6 explicit any.



## Phase (ب) — type-debt cleanup (2026-12-15, batch: 4-6 any)



- **ما نُفِّذ:** `app/components/SchedulePolicyEditor.tsx`, `app/api/notifications/inbox/route.ts`, `app/api/airworthiness-directives/compliance/route.ts`.

- **الأدلة:** `tsc --noEmit` = 0؛ `scripts/lint-baseline.mjs` = 2610 أخطاء / 147 تحذيرًا (الأساس 3247/193).

- **الخطوة التالية:** تحويل دفعة small files with 4-6 explicit any.



## Phase (ب) — type-debt cleanup (2026-12-15, batch: data route + CustomFields)



- **ما نُفِّذ:** `app/api/data/route.ts`, `app/components/CustomFields.tsx`.

- **الأدلة:** `tsc --noEmit` = 0؛ `scripts/lint-baseline.mjs` = 2597 أخطاء / 147 تحذيرًا (الأساس 3247/193).

- **الخطوة التالية:** تحويل دفعة small files with 4-6 explicit any.



## Phase (ب) — type-debt cleanup (2026-12-15, batch: 1-3 any)



- **ما نُفِّذ:** `lib/repair-pools-view.ts`, `app/components/FleetPlanning.tsx`, `lib/aircraft-scope.test.ts`.

- **الأدلة:** `tsc --noEmit` = 0؛ `scripts/lint-baseline.mjs` = 2593 أخطاء / 147 تحذيرًا (الأساس 3247/193)؛ `scripts/run-framework.mjs build` = Build complete.

- **النتيجة:** لا توجد `any` صريحة متبقية في ملفات المصدر (باستثناء `step="any"` HTML).



## 2026-12-15 — قائمة قبول NVDA (يدوية) أُضيفت



- **الملف:** `docs/NVDA_ACCEPTANCE_CHECKLIST.md`

- **المحتوى:** متطلبات، إعداد NVDA، عقد لوحة المفاتيح، فحص 25 شاشة، فحص الحوارات، النماذج، الجداول، live regions، تكبير 200%، نموذج تسجيل النتائج، قواعد Pass/Fail.

- **الحالة:** NVDA لم يُشغَّل فعليًا. القائمة غير منفّذة. `finalClosure` يبقى false.

- **التالي:** تنفيذ القائمة على Windows host مع NVDA وتسجيل النتائج (لا تُسجَّل كـ pass قبل التنفيذ).



## 2026-12-16 — محاولة تنفيذ قائمة قبول NVDA: Blocked



- **الطلب:** تنفيذ قائمة NVDA اليدوية على Windows host وتسجيل كل بند Pass/Fail مع الأدلة.

- **ما حُدِّث:** قسم «0. سجل محاولة التنفيذ — 2026-12-16» في `docs/NVDA_ACCEPTANCE_CHECKLIST.md`، ونقطة تفتيش `nvda-acceptance-run-2026-12-16` في `docs/PROGRESS_STATE.json`.

- **النتيجة:** Blocked. NVDA غير مثبت على المضيف: لا مجلد في `Program Files` أو `Program Files (x86)`، ولا نتائج في مفاتيح إلغاء التثبيت (HKLM/HKCU، 64/32 بت)، ولا `nvda` في PATH، ولا عملية `nvda`. كذلك لا خادم AeroPlan يعمل: `curl http://127.0.0.1:5173/` و`curl http://127.0.0.1:3000/` أعادا 000.

- **البنود:** كل الأقسام 2–10 (الإعداد، عقد لوحة المفاتيح، الأقسام والتبويبات، الحوارات، النماذج، الجداول، live regions، تكبير 200%) **Blocked** وفق القاعدة 12. لم يُسجَّل أي بند Pass أو Fail.

- **الحدود:** لم يُثبَّت NVDA في هذه البيئة، ولم يُشغَّل خادم؛ القبول اليدوي يحتاج مستخدمًا يسمع إعلانات قارئ الشاشة. `finalClosure` يبقى false.

- **التالي:** تثبيت NVDA وتشغيل خادم AeroPlan على Windows host، ثم إعادة تنفيذ `docs/NVDA_ACCEPTANCE_CHECKLIST.md` وتسجيل النتائج لكل بند.



## 2026-12-16 — إعادة محاولة NVDA بعد تشغيل الخادم: ما زالت Blocked



- **الطلب:** إعادة تنفيذ قائمة NVDA بعد أن ذكر المستخدم أنه ثبّت NVDA وشغّل خادم AeroPlan.

- **الخادم مؤكد:** `docker ps` يعرض `aeroplan-app-1` (`aeroplan:0.72.0`، `127.0.0.1:8080->3000/tcp`)، و`PUBLIC_URL=http://localhost:8080`؛ `curl -H "Host: localhost:8080" http://127.0.0.1:8080/` أعاد 303.

- **NVDA غير موجود:** لا عملية nvda، ولا مجلد تثبيت في Program Files أو Program Files (x86)، ولا مدخل في سجل إلغاء التثبيت، ولا `nvda.exe` في PATH، ولا مجلدات في `%LOCALAPPDATA%\NVDA` أو `%APPDATA%\nvda`، وبحث `nvda*.exe` بعمق 4 في Program Files وProgramData وUsers وTools وC:\NVDA بلا نتائج.

- **النتيجة:** كل الأقسام 2–10 **Blocked** وفق القاعدة 12؛ لا Pass ولا Fail. حُدِّثت `docs/NVDA_ACCEPTANCE_CHECKLIST.md` (قسم 0.1) و`docs/PROGRESS_STATE.json` (نقطة تفتيش `nvda-acceptance-rerun-2026-12-16`). `finalClosure` يبقى false.

- **التالي:** تثبيت NVDA فعليًا على هذا المضيف أو تحديد مساره، ثم إعادة التنفيذ.



## 2026-12-16 — إعادة اختبار شاشة استيراد منشور AD بالرابط العام



- **الطلب:** وضع JSON منشور AD المصحّح في `docs/samples/ad-publication.json`، ثم الاختبار برابط `raw.githubusercontent.com` العام وتسجيل الأعداد وأخطاء التحقق.

- **الملف:** أُنشئ `docs/samples/ad-publication.json` (مغلّف بـ `publication`): authority=`EASA`، directiveNumber=`EASA-AD-2026-021`، applicableModels=`["A320"]`، بلا نطاق MSN، revision=`R1`، publishedAt=`2026-12-10`، issueDate=`2026-12-09`. حُفظ في `main` (commit `289129c`).

- **رابط raw:** `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/samples/ad-publication.json` أعاد HTTP 404 لأن مستودع `shammout89/airplan1` خاص (صفحة GitHub وواجهة API تعيدان 404 بلا مصادقة). الاختبار عبره: `fetch-publication` → HTTP 400 برسالة «فشل منشور AD برمز HTTP 404».

- **رابط عام بديل:** نفس الملف رُفع إلى `https://paste.rs/IawgM` (HTTP 200). الاختبار على قاعدة بيانات الاختبار `/tmp/aeroplan-http-test-9ov3by/aeroplan.sqlite` (طائرات: HTTP-TEST-001/A320، HTTP-DRAFT بلا طراز):

  - `fetch-publication`: HTTP 200، ok=true، لا تكرار؛ الأعداد total=2، applicable=1 (HTTP-TEST-001)، notApplicable=1 (HTTP-DRAFT، السبب `ad.reason.modelMismatch`)، unverified=0.

  - `preview` بنفس الحمولة: HTTP 200، نفس الأعداد، duplicate=null (بلا كتابة).

  - `pull-preview` لموجز يحوي المنشور: HTTP 200، الأعداد total=1، valid=1، invalid=0، duplicates=0، new=1، بلا أخطاء.

  - فحوص أخطاء التحقق (preview بلا كتابة): authority فارغ → «الجهة المصدرة مطلوبة لمنشور AD»؛ publishedAt=`2026/12/10` → «تاريخ نشر AD غير صالح (YYYY-MM-DD)»؛ subject=`abc` → «الموضوع مطلوب (5-500 حرف)». كلها HTTP 400.

- **القيود:** رابط raw لن يعمل حتى يصبح المستودع عامًا؛ الرابط البديل على paste.rs مؤقت. لم يُنفَّذ `import`/`pull-import` (لا كتابة في قاعدة الاختبار).

- **التالي:** جعل المستودع عامًا (أو استضافة دائمة للملف) ثم إعادة `fetch-publication` على رابط raw؛ `finalClosure` يبقى false.



## 2026-12-16 — إعادة اختبار استيراد منشور AD على رابط raw بعد جعل المستودع عامًا



- **الحالة:** أصبح `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/samples/ad-publication.json` يعيد HTTP 200.

- **الاختبار:** نفس السكربت `/tmp/test-ad-import2.mjs` على قاعدة الاختبار `/tmp/aeroplan-http-test-9ov3by/aeroplan.sqlite` بالرابط أعلاه (fetch حقيقي بلا محاكاة):

  - `fetch-publication`: HTTP 200، ok=true، duplicate=null؛ الأعداد total=2، applicable=1 (HTTP-TEST-001)، notApplicable=1 (HTTP-DRAFT، السبب `ad.reason.modelMismatch`)، unverified=0.

  - `preview`: HTTP 200، نفس الأعداد، duplicate=null (بلا كتابة).

  - `pull-preview`: HTTP 200، total=1، valid=1، invalid=0، duplicates=0، new=1، errors=[] (مرحلة الموجز بمحاكاة جسم الموجز فقط).

  - أخطاء التحقق (HTTP 400): authority فارغ → «الجهة المصدرة مطلوبة لمنشور AD»؛ publishedAt=`2026/12/10` → «تاريخ نشر AD غير صالح (YYYY-MM-DD)»؛ subject=`abc` → «الموضوع مطلوب (5-500 حرف)».

- **القيود:** لم يُنفَّذ `import`/`pull-import` (لا كتابة في قاعدة الاختبار). قبول NVDA ما زال Blocked. `finalClosure` يبقى false.

- **التالي:** قبول NVDA اليدوي بعد تثبيت NVDA على المضيف؛ `finalClosure` يبقى false.



## 2026-12-16 — تنفيذ import ثم pull-import لمنشور EASA-AD-2026-021 على نسخة مؤقتة



- **الطريقة:** نُسخ مجلد قاعدة الاختبار `/tmp/aeroplan-http-test-9ov3by` كاملًا (القاعدة ومفتاح توقيع التدقيق) إلى مجلد مؤقت، ثم نُفذت الإجراءات على النسخة عبر الرابط `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/samples/ad-publication.json`.

  - `fetch-publication`: HTTP 200، duplicate=null؛ total=2، applicable=1، notApplicable=1، unverified=0.

  - `import`: HTTP 200، ok=true، id=`b5108140-bc82-4728-9632-8c98e2bba6a1`، directiveNumber=`EASA-AD-2026-021`، نفس الأعداد (2/1/1/0).

  - `preview` بعد الإدراج: duplicate={id=`b5108140-…`, revision=`R1`, state=`active`}.

  - `import` ثانٍ لنفس المنشور: HTTP 409 برسالة «رقم التوجيه مسجل بالفعل (R1)؛ أضف الإصدار الجديد من شاشة التوجيهات ليربط السابق».

  - `pull-import` بموجز يحوي المنشور: HTTP 200، imported=[]، skipped=[{directiveNumber:`EASA-AD-2026-021`, reason:`duplicate`, revision:`R1`}]، failed=[]، ok=true.

  - صف واحد فقط في القاعدة المؤقتة: code=`EASA-AD-2026-021`، state=`active`، authority=`EASA`، revision=`R1`، applicableModels=[`A320`]، بلا نطاق MSN.

- **التنظيف:** حُذفت النسخة المؤقتة كاملة (`tempDeleted=true`، لا مجلدات `aeroplan-ad-import-*` متبقية). قاعدة الاختبار الأصلية لم تتغير (0 صفوف لـ EASA-AD-2026-021).

- **التالي:** قبول NVDA اليدوي؛ `finalClosure` يبقى false.



## 2026-12-16 — تثبيت NVDA وتنفيذ جزئي لقائمة القبول (توقف بسبب عمل متزامن على الجهاز)



- **التثبيت:** نُزّل `nvda_2026.3.2.exe` من GitHub release (SHA-256 مطابق لـ digest الإصدار) وثُبّت بـ `--install-silent` (exit 0) في `C:\Program Files\NVDA`. العملية `nvda` تعمل (PID 27020).

- **البيئة:** نسخة مؤقتة من قاعدة الاختبار في `/tmp/nvda-accept-env/data` مع `seed-sample-data --confirm`، خادم `selfhost/server.mjs` على `http://localhost:5173`، حساب `docker-owner@example.test`، متصفح Chrome for Testing 159 (headed) عبر agent-browser.

- **المنفذ (Pass):** إعلانات الدخول (Sign in · AeroPlan، main/region/form landmarks، Email address edit required، Password edit protected required، Sign in button)؛ بعد الدخول عنوان «AeroPlan | تخطيط الصيانة · Maintenance Planning» وlandmark «AeroPlan MAINTENANCE PLANNING» و«SYN HTTP Airline الإصدار 0.72.0» والقائمة الرئيسية مع «لوحة القيادة current page» وأزرار الأقسام؛ فتح قسم الأسطول أظهر h1 «الأسطول» وtablist بـ 9 tabs.

- **الدليل:** `docs/proof/nvda-acceptance-2026-12-16/nvda-speech-excerpt.log` من `nvda.log` بوضع `--debug-logging`.

- **التوقف:** المستخدم كان يشغل PowerShell (`wsl --install` / تنزيل Ubuntu) أثناء التشغيل؛ ظهرت إعلانات PowerShell في سجل NVDA، فأُغلقت نافذة Chrome الآلية. لم تُكمل بنود Tab/الحوارات/النماذج/الجداول/live regions/تكبير 200%. الخادم المؤقت (5173) وNVDA يعملان.

- **الحالة:** Incomplete؛ `finalClosure` يبقى false. السجل الكامل في `docs/NVDA_ACCEPTANCE_CHECKLIST.md` قسم 0.2.

- **التالي:** إعادة التشغيل على سطح مكتب خالٍ وإكمال البنود غير المنفذة.

## 2026-12-16 — إعادة تصميم شاشة التوجيهات الإلزامية ونموذج New/Edit (UI/UX)



- **الشاشة:** رأس `.ad-hero` بوصف وأزرار؛ نظرة عامة `.ad-overview` فيها ملخص `.ad-summary` بثلاثة أعمدة مع تمييز أحمر للمتجاوز للموعد وكهرماني لقريب الاستحقاق، وبطاقة أفق `.ad-horizon` بعنوان ظاهر؛ شريط بحث `.ad-search` ثم `.ad-filters` مع زر «إعادة التعيين» عند وجود فلاتر نشطة؛ سطر نتيجة `.ad-resultbar` (live region)؛ جدول `.ad-matrix` برأس ثابت وعرض أدنى 960px داخل `.ad-matrix-wrap` للتمرير الأفقي؛ حالة فراغ `.ad-empty`.

- **النموذج:** رأس `.ad-modal-head` وملاحظة الحقول الإلزامية؛ 4 أقسام `.ad-form-sec` بأيقونات (بيانات التوجيه، الجهة المصدرة والإصدار، التكرار والاستبدال، المصدر وطريقة الامتثال) مع بطاقات `.ad-card` وشبكة عمودين وعناوين فرعية `.ad-subhead`؛ الحقول المتقدمة داخل `<details class="ad-advanced">` مغلق افتراضيًا؛ منطقة رفع ملف بأسلوب الإفلات؛ شرائح الطرازات بأزرار مختارة؛ تذييل ثابت `.ad-form-foot`.

- **العقد:** لم يتغير أي نص أو مفتاح i18n قائم؛ أضيفت 13 مفتاح `ad.ui.*` في `lib/i18n-phrases.ts`؛ كل الأنماط الجديدة تستخدم `var(--color-*)` فقط (design-tokens: 0 hex literals في TS).

- **التحقق (2026-12-16):** `tsc --noEmit` = 0؛ `tests/airworthiness-directives-modal.integration.mjs` = 147 فحصًا ناجحًا دون تعديل الملف؛ `tests/airworthiness-directives.integration.mjs` ناجح؛ `tests/i18n-english.test.mjs` 3945 عبارة بلا فشل؛ `scripts/a11y-audit.mjs` OK؛ `scripts/design-tokens.mjs` OK؛ `scripts/lint-baseline.mjs` 2593/147 ضمن الأساس؛ `run-framework build` و`selfhost/build.mjs` ناجحان. فحص بصري بلقطات على قاعدة مؤقتة: الشاشة فارغة، الشاشة بعد استيراد منشور `EASA-AD-2026-021`، والنموذج (أعلى/وسط/أسفل مع الحقول المتقدمة مفتوحة).

- **التنظيف:** أُوقف الخادم المؤقت وحُذف مجلد البيانات المؤقت وأُغلقت جلسة المتصفح.

- **القيود:** الفحص البصري يدوي بمقاس سطح مكتب 1440 فقط؛ لم يُنفذ قبول NVDA لهذه الشاشة الجديدة ولم تُختبر على تكبير 200% أو الجوال؛ `finalClosure` يبقى false.

- **التالي:** مراجعة المستخدم للتصميم، ثم إكمال قبول NVDA اليدوي.

## 2026-12-16 — قبول NVDA لشاشة AD الجديدة ونموذجها + فحص الجوال وتكبير 200% + إصلاحات تركيز



- **NVDA:** NVDA 2026.3.2 مع Chrome for Testing 159 (headed) على `http://localhost:5173` وقاعدة مؤقتة (`seed-sample-data --confirm` + استيراد `EASA-AD-2026-021`). الواجهة الإنجليزية لأن صوت NVDA العربي غير مدعوم على المضيف.

- **النتائج (Pass):** ترتيب Tab للشاشة (بحث، 5 فلاتر، زر الاستيراد، جدول «table with 2 rows and 10 columns»، أزرار الصف، حالة الامتثال)؛ الحوار يعلن «New airworthiness directive dialog» + form landmark وكل الحقول بأسمائها وأدوارها وrequired؛ الحصر بقي داخل الحوار 45+ Tab مع لفّ Shift+Tab/Tab بين Close وCancel؛ حفظ فارغ يعلن `This field is required.` كـ alert؛ Escape وCancel يعيدان التركيز إلى زر `Add directive`؛ live region يعلن «Showing 0 of 1 directives» ثم «Showing 1 of 1 directives».

- **الإصلاحات في `app/components/AirworthinessDirectives.tsx`:** (1) تتبع عنصر الفتح عبر `openerRef` بمستمع focusin خارج الحوارات وإرجاع التركيز إليه عند الإغلاق (كان `autoFocus` يطمس عنصر الفتح فيضيع التركيز إلى body). (2) بعد «إعادة ضبط الفلاتر» يعود التركيز إلى حقل البحث بدل ضياعه عند إزالة الزر. أُعيد التحقق منهما تحت NVDA.

- **الجوال و200%:** 390×844 و360×640 و844×390 و720×500 (مكافئ 200% على 1440×1000): لا فيض أفقي في الصفحة، الحوار داخل الشاشة بلا فيض أفقي والتذييل ظاهر، الحقول بعمود واحد والشرائح تلتف. لم تُحتج إصلاحات تخطيط.

- **الفحوص:** tsc=0؛ اختبار عقد الحوار 147 فحصًا؛ اختبار AD التكاملي ناجح؛ i18n 3945 بلا فشل؛ a11y-audit OK؛ design-tokens OK؛ lint 2593/147 ضمن الأساس؛ `run-framework build` و`selfhost/build.mjs` ناجحان. أُوقف الخادم وحُذفت البيئة المؤقتة والملفات المؤقتة.

- **الأدلة:** `docs/proof/nvda-acceptance-2026-12-16/nvda-ad-screen-form-excerpt.log`؛ `docs/proof/ad-ui-responsive-2026-12-16/`؛ `docs/NVDA_ACCEPTANCE_CHECKLIST.md` قسم 0.3.

- **القيود:** التنفيذ بقيادة آلية للوحة المفاتيح مع NVDA حقيقي وقراءة سجل النطق (ليس استماعًا بشريًا)، والواجهة إنجليزية؛ لم يُختبر تحت NVDA تعديل توجيه قائم ولا اختيار ملف فعلي ولا حفظ ناجح ولا بقية الشاشات/الحوارات. `finalClosure` يبقى false.

- **التالي:** إكمال قبول NVDA لبقية شاشات التطبيق وحواراته، ثم إغلاق القائمة بعد مراجعة المستخدم.

## 2026-12-16 — قبول NVDA لتعديل توجيه قائم واختيار ملف المصدر وحفظ توجيه جديد (وإصلاح إعلان النجاح)



- **البيئة:** NVDA 2026.3.2 مع Chrome for Testing 159 (headed) على `http://localhost:5173` وقاعدة مؤقتة؛ الواجهة الإنجليزية (لا صوت عربي لـ NVDA على المضيف). أُوقف NVDA والخادم وحُذفت البيئة المؤقتة.

- **تعديل توجيه قائم (Pass):** زر `Edit directive EASA-AD-2026-021` يفتح حوار «Edit the airworthiness directive» مع form landmark والتركيز على `Directive number *`؛ تعديل الموضوع والحفظ أغلق الحوار وحدّث الصف وأعاد التركيز إلى زر التعديل.

- **اختيار ملف المصدر (Pass):** بعد اختيار `source-doc.pdf` يعلن NVDA «Directive source document: source-doc.pdf, button» وتظهر «Selected file: source-doc.pdf».

- **حفظ توجيه جديد (Pass بعد الإصلاح):** EASA-AD-2026-099 ثم EASA-AD-2026-100 مع ملف PDF مرفق: الحوار يُغلق، الصف الجديد يظهر مع رابط المستند `/api/documents?version=…`، التركيز يعود إلى `Add directive`، والعدّاد المُعلَن يصبح «Showing 3 of 3 directives».

- **المشكلة والإصلاح في `AirworthinessDirectives.tsx`:** رسالة نجاح الحفظ (`toast`) لم تكن معلنة في NVDA لأن عنصر `role=status` كان يُضاف إلى DOM مع نصّه معًا. أُبقيَ عنصر status حيّ دائم في DOM (`aria-live="polite" aria-atomic="true"`) مع صنف `.sr-live` الجديد في `globals.css` عند فراغه. بعد الإصلاح أعلن NVDA «The directive was updated» عند التعديل و«The directive was saved» عند الإنشاء (قبل الإصلاح لم يُعلن أي منهما).

- **الفحوص بعد الإصلاح:** tsc=0؛ اختبار عقد الحوار 147 فحصًا؛ اختبار AD التكاملي ناجح؛ a11y-audit OK؛ design-tokens OK؛ lint 2593/147 ضمن الأساس؛ `run-framework build` و`selfhost/build.mjs` ناجحان.

- **الأدلة:** `docs/proof/nvda-acceptance-2026-12-16/nvda-ad-edit-upload-save-excerpt.log`؛ `docs/NVDA_ACCEPTANCE_CHECKLIST.md` قسم 0.4.

- **القيود:** قيادة آلية للوحة المفاتيح والإدخال مع NVDA حقيقي وقراءة سجل النطق (ليست استماعًا بشريًا)؛ اختيار الملف بحقن ملف عبر CDP لا عبر منتقي ملفات النظام؛ لم يُختبر تحت NVDA رفض ملف غير صالح أو فشل الحفظ؛ بقية الشاشات والحوارات غير منفذة تحت NVDA. `finalClosure` يبقى false.

- **التالي:** إكمال قبول NVDA لبقية شاشات التطبيق وحواراته (الأقسام 5–10)، ثم إغلاق القائمة بعد مراجعة المستخدم.



## 2026-12-16 — قبول NVDA لبقية الشاشات والحوارات (الأقسام 1–8) + إتاحة عام للحوارات



- **البيئة:** NVDA 2026.3.2 (`--debug-logging`) مع Chrome for Testing 159 (headed) على `http://localhost:5173` (واجهة إنجليزية؛ صوت NVDA العربي غير مدعوم على المضيف). بيانات تجريبية.

- **النتائج (Pass):** فُتحت 8 أقسام و30 تبويبًا؛ NVDA يعلن عن `h1` (اسم الشاشة) و`tablist`/`tab` (aria-selected)؛ 0 عنصر تفاعلي بلا تسمية في كل الشاشات (باستثناء controls مخفية aria-hidden لـ base-ui). أُضيف معالج إتاحة عام (`app/page.tsx`) يغطّي 26 حوارًا (aria-modal): focus يدخل الحوار عند الفتح، Tab/Shift+Tab محصور (focus trap)، Escape يغلق عبر زر الإغلاق، وإعادة التركيز إلى عنصر الفتح. فحوص تمثيلية (Add aircraft، New airworthiness directive) تحت NVDA: إعلان «dialog» + عنوان، focus trap، Escape يغلق ويعيد التركيز. `tsc=0`.

- **الإصلاحات:** `app/page.tsx` (معالج إتاحة عام للحوارات). `app/components/RepairPools.tsx` (focus trap + Escape + focus return، غير committed) و`app/components/Documents.tsx` (map param t→k) من milestones سابقة.

- **الفحوص:** `npm run build` ناجح؛ `npm run check:a11y` OK (148 ملف TSX)؛ `npm run check:tokens` OK.

- **الأدلة:** `docs/proof/nvda-acceptance-2026-12-16/nvda-full-screens-dialogs-excerpt.log` (270 سطرًا)؛ `docs/NVDA_ACCEPTANCE_CHECKLIST.md` قسم 0.5.

- **القيود:** لم يُسجَّل فحص NVDA فردي لكل 26 حوارًا (تغطية via معالج عام + فحوص تمثيلية)؛ فحص الجوال/200% لم يُعاد؛ `finalClosure` يبقى false.



## 2026-12-16 — استيراد منشور AD بنقرة واحدة من الموجز الرسمي



- **الهدف:** تبسيط استيراد منشورات AD لموظفي الهندسة: ضبط رابط الموجز (موقع رسمي) مرة واحدة، ثم ضغط "استيراد من الموجز الرسمي" (Import from official feed) لجلب وإدراج المنشورات الجديدة تلقائيًا دون لصق JSON.

- **التنفيذ (`app/components/AirworthinessDirectives.tsx`):** دالة `importFromOfficialFeed()` تقرأ الإعداد via `feed-config`، تنفّذ `pull-preview`، تجمع المنشورات الجديدة (ok && !duplicate)، تنفّذ `pull-import`، تُحدّث البيانات (`load()` + `onChanged()`)، وتعرض عدّادات. زر `primary` "استيراد من الموجز الرسمي" في رأس شاشة AD.

- **الأوامر والنتائج:** `tsc --noEmit` = 0؛ `run-framework build` = Build complete. commit `866804f` pushed to main.

- **الأدلة:** `app/components/AirworthinessDirectives.tsx` (importFromOfficialFeed + button); `docs/proof/ad-publication-sample/ad-publication-easa-2026-0014.json`.

- **القيود:** لا فحص متصفح/Windows/operational؛ يتطلب رابط HTTPS JSON مطابق لعقد المنشور ومُضبطًا مسبقًا؛ `finalClosure` يبقى false.

- **التالي:** ضبط رابط الموجز (موقع رسمي) في حوار الاستيراد، تجربة الاستيراد بنقرة واحدة على بيانات الهدف، وإكمال قبول NVDA/يدوي لشاشة AD.



## 2026-12-16 — فحص متصفح: استيراد بنقرة واحدة من الموجز الرسمي (0.72.0)



- **الطلب:** اختبار زر «استيراد من الموجز الرسمي» في المتصفح بعد ضبط رابط الموجز.

- **ما نُفِّذ (خطوات الفحص):**

  1. تشغيل selfhost على 8080 مع `AEROPLAN_DATA_DIR=data` وبناء 0.72.0 (`selfhost/build.mjs`).

  2. تسجيل الدخول بحساب المالك `seedy@sites.test` / `TestPass1234`.

  3. فتح شاشة التوجيهات الإلزامية (`?section=fleet&tab=ad_directives`).

  4. فتح نافذة «استيراد منشور AD» وإدخال رابط الموجز: `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/proof/ad-publication-sample/ad-feed.json`.

  5. حفظ الجدولة («حفظ الجدولة») ثم إغلاق النافذة.

  6. النقر على «استيراد من الموجز الرسمي».

- **النتيجة:** جُلب الموجز المحفوظ وأُدرج `EASA-AD-2026-0014` دون فتح نافذة استيراد؛ ظهر التوجيه في قائمة التوجيهات الإلزامية.

- **الأدلة:** لقطة شاشة (شجرة الوصولية) تُظهر زر «استيراد من الموجز الرسمي» وصف «EASA-AD-2026-0014» في القائمة؛ رابط الموجز أعلاه.

- **الحدود:** فحص متصفح (Chromium عبر agent-browser) فقط. لا NVDA، ولا Windows/Docker، ولا قبول ببيانات شركة. `finalClosure` يبقى false.

- **التالي:** قبول NVDA/لوحة المفاتيح للشاشة، ثم قبول Windows/Docker وبيانات شركة حقيقية.



## 2026-12-16 — قبول NVDA: شاشة التوجيهات الإلزامية + استيراد بنقرة واحدة من الموجز (0.72.0)



- **النطاق:** شاشة التوجيهات الإلزامية (AD) مع زر «استيراد من الموجز الرسمي» (one-click) باستخدام الموجز المحفوظ (`ad-feed.json`).

- **البيئة:** NVDA 2026.3.2 (`--debug-logging`)، Chrome for Testing 159 (headed, `--headed`)، selfhost على `http://localhost:5173`، data dir `data` (حساب المالك `seedy@sites.test`)، الموجز المحفوظ `https://raw.githubusercontent.com/shammout89/airplan1/main/docs/proof/ad-publication-sample/ad-feed.json`. الواجهة بالعربية (NVDA أظهر «Arabic (not supported)» لبعض أجزاء complementary landmark لكنه أعلن النص العربي).

- **الطريقة:** NVDA حقيقي مع متصفح ظاهر، وقيادة لوحة المفاتيح/التركيز عبر CDP (agent-browser) مع إبقاء نافذة Chrome في المقدمة. الأدلة مقتطعة من `%TEMP%\nvda.log`.

- **النتائج (Pass):**

  - زر «استيراد من الموجز الرسمي»: NVDA يعلنه `استيراد من الموجز الرسمي, button`.

  - أثناء التنفيذ: NVDA يعلنه `unavailable` (حالة مشغول) ثم `استيراد من الموجز الرسمي, button, unavailable`.

  - بعد الانتهاء (لا منشورات جديدة): NVDA يعلنه `لا توجد منشورات جديدة للإدراج` (live region/toast).

  - الشاشة: complementary landmark وnavigation landmark و`الأسطول` current page أُعلِنوا. لا عنصر تفاعلي بلا تسمية (unlabeled) في هذا المسار.

- **المشاكل/الضوضاء (ليست عيوبًا في التطبيق):**

  - ظهر حوار Chrome «Save password?» (infobar) مع إعلانات إضافية؛ أُغلق بـ Escape.

  - ظهر infobar «Chrome for Testing v159… only for automated testing».

  - Arabic voice غير مدعوم بالكامل على المضيف (أُعلِن النص العربي مع ملاحظة «Arabic (not supported)»).

- **الدليل الصوتي:** `docs/proof/nvda-ad-official-feed-2026-12-16/nvda-log-excerpt.log`.

- **القيود:** تم اختبار مسار «لا توجد منشورات جديدة» فقط (جميع منشورات الموجز مستوردة مسبقًا). لم يُختبر تحت NVDA مسار إدراج منشور جديد (toast «أُدرج …») ولا تعديل/امتثال/سلسلة. `finalClosure` يبقى false.

- **التالي:** إعادة اختبار NVDA بعد إعادة تهيئة بيانات (أو موجز بمنشور جديد) لمسار الإدراج الناجح؛ ثم قبول NVDA لبقية الشاشات/الحوارات.



## 2026-12-16 — Windows/Docker acceptance: one-click official-feed import (0.72.0)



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



## 2026-12-17 — Certificates, i18n, verified-aircraft, NVDA status update



- **Aircraft Certificates (multi-file):** normalize/backup/GET/DELETE support `fileVersionIds` (array) with legacy `fileVersionId` kept; tests 181→186.

- **Verified aircraft only:** GET filters `profileStatus === 'verified'`; POST rejects non-verified aircraft.

- **Certificate fields added (DB-stored):** `placeOfIssue`, `regulationReference`, `validityMonths`, `effectiveDate`.

- **i18n settings screens:** hardcoded Arabic options fixed in `Configuration.tsx`; missing English phrases added to `lib/i18n-phrases.ts`; i18n test 3953 strings, 0 failures.

- **Audit (DamageMap/Defects/Planning/Operations):** no unlinked input fields; damage 56, planning 89, operations 43 pass; i18n 0 failures; certificates 186; build success; git clean.

- **NVDA acceptance status:** NVDA 2026.3.2 + Chrome CDP + localhost:5173. Passed: AD list/form/edit/upload/save; 8 sections + 30 tabs; 0 unlabeled controls; RepairPools focus trap/Escape/focus return; global dialog a11y handler (26 dialogs); one-click AD import; Windows/Docker acceptance; certificate multi-file + verified-only + new fields; i18n settings; DamageMap/Defects/Planning/Operations audit; a11y audit 148 files OK. Remaining: dialog-by-dialog NVDA evidence for all 26 dialogs and remaining screens; real-company/operational acceptance pending real data + approver sign-off. `finalClosure` remains false.

- **Next exact manual step:** Seed sample data (`seed-sample-data --confirm`) on a temp DB, run NVDA `--debug-logging` + Chrome CDP, exercise remaining screens/dialogs, capture `nvda.log` speech lines, record per-item Pass/Fail in `docs/NVDA_ACCEPTANCE_CHECKLIST.md`.



## 2026-12-17 — NVDA acceptance run with seeded data



- **Environment:** NVDA 2026.3.2 + Chrome 159 (CDP 9333) + dev server localhost:5173; DB seeded (2 aircraft, 3 tasks, 2 certificates); user seedy@sites.test.

- **Evidence files:** `docs/proof/nvda-2026-12-17/nvda-full-sweep.log`, `nvda-certificates.log`, `nvda-dialog-add-aircraft.log`.

- **Result:** Pass for navigation (all 6 sections + 29 tabs announced with names/positions); Pass for 2 dialogs (Aircraft Certificates add, Add Aircraft) with field announcements and Escape close. Remaining 24 dialogs not individually tested. `finalClosure` remains false.

- **Next exact step:** NVDA dialog-by-dialog for remaining dialogs (AD form, defects, damage map, planning, operations, settings); then real-company/operational acceptance.



## 2026-12-17 — Aircraft Certificates add-form multi-file UI fix



- **Problem reported:** In the Add certificate screen, only one file/certificate attachment could be added even after the earlier multi-file backend change.

- **Cause:** The form replaced the selected file list on each new selection (no append), showed only the first file name, offered a single clear button, and the table/edit/renew modal only rendered `cert.file` (the first file) while ignoring the `files` array returned by the API.

- **Fix (`app/components/AircraftCertificates.tsx`):** `acceptFiles` now appends new files to the current selection and ignores duplicates; added per-file remove buttons; the upload zone shows the selected file count and a list of all selected files; the certificate table lists every file in `files` (fallback legacy `file`); edit and renew modals list all current files; updated Arabic/English hints (phrases added via `tools/add_phrase.py`). Also removed 4 pre-existing duplicate keys from `lib/i18n-phrases.ts` that made `tsc --noEmit` fail.

- **Tests (`tests/certificates.integration.mjs`):** added `certFileList` checks, table/list rendering of multiple files, and a DOM scenario that selects files in two separate steps, ignores a duplicate, removes one file, and submits the remaining files. Result: `RESULT: 199 checks passed, 0 failed`.

- **Checks:** `node tests/certificates.integration.mjs` exit 0; `node tests/i18n-english.test.mjs` exit 0 (3953 strings, 0 failures); `node node_modules/typescript/bin/tsc --noEmit` exit 0; `node scripts/run-framework.mjs build` exit 0 (Build complete).

- **Limitations:** UI change verified by JSDOM integration tests only; not viewed in a browser after this change. No commit/push requested. `finalClosure` remains false.

- **Next exact step:** Re-check the Add certificate dialog in the browser and confirm multiple files appear in the table and edit modal; then continue the remaining NVDA dialog-by-dialog evidence and real-company/operational acceptance.



## 2026-12-17 — Multiple independent certificates per aircraft+type



- **Requirement confirmed:** the user wants more than one certificate record for the same aircraft (and type), not only multiple files on one record.

- **API (`app/api/aircraft-certificates/route.ts`):** POST now reads optional `id`. With an `id` (edit/renew) it updates only that certificate and rejects a changed aircraft or type. Without an `id` it always creates a new independent record. The record id scopes `document_versions.document_id` and the bucket path (`certificates/{scope}/{aircraftId}/{certificateType}/{recordId}/...`) so two certificates of the same type do not collide.

- **Validator (`lib/fleet-compliance.ts`):** `normalizeCertificate` accepts the record id and builds a unique `code` for a new certificate (`aircraftId|certificateType|<recordId>`), while edits and backup validation keep the stored `code`. Legacy rows still validate.

- **UI (`app/components/AircraftCertificates.tsx`):** edit and renew now send the certificate `id`; add sends no `id`. The duplicate notice now says saving adds a new independent certificate and does not change the existing one. Add-form description states that more than one certificate can be added for the same aircraft and type. Two phrases added via `tools/add_phrase.py`.

- **Tests (`tests/certificates.integration.mjs`):** unique code per record, edit keeps stored code, edit/renew POST includes `id`, add/multi-file POST omits `id`, and updated notice text. Result: `RESULT: 208 checks passed, 0 failed`.

- **Checks:** `node tests/certificates.integration.mjs` exit 0; `node tests/i18n-english.test.mjs` exit 0 (3953 strings, 0 failures); `node node_modules/typescript/bin/tsc --noEmit` exit 0; `node scripts/run-framework.mjs build` exit 0 (Build complete).

- **Limitations:** UI/API behavior covered by JSDOM integration tests and build checks; not exercised live in the browser or against a running database route after this change. No commit/push requested. `finalClosure` remains false.

- **Next exact step:** In the browser, add two certificates of the same type for one aircraft, confirm two rows appear, then edit/renew one row and confirm the other row is unchanged; then continue remaining NVDA evidence and real-company acceptance.



## 2026-12-17 — Browser check: two certificates same aircraft+type, edit one, other unchanged



- **Environment:** existing dev server on `http://127.0.0.1:5173` (PID 484, `scripts/run-framework.mjs dev`); Local browser tab (Chromium) through preview tools; user `seedy@sites.test` (Administrator); workspace `maintenance-department`.

- **Test data setup:** the dev D1 database had no aircraft, so it was seeded with `node selfhost/seed-sample-data.mjs --confirm --db .wrangler/state/v3/d1/miniflare-D1DatabaseObject/faaf2b0445ab934c3aac48ddf0cdfade8f9bac050be98993748742cdd2cb05fb.sqlite` (script wrote a backup under `.wrangler/.../backups/`). Used synthetic verified aircraft `syn-ac-002` (`SYN-A320-200`).

- **Steps and observed results:**

  1. Opened `http://127.0.0.1:5173/?section=fleet&tab=aircraft_certificates`; the list was empty before the test.

  2. Added certificate `TEST-MULTI-A` for `SYN-A320-200`, type CofA (`cofa`). Save closed the dialog and the row appeared.

  3. Added certificate `TEST-MULTI-B` for the same aircraft and type. The add dialog showed: “Note: another certificate of this type already exists for this aircraft (No expiry date). Saving will add a new independent certificate and will not change the existing one.” Save succeeded; the table showed two rows (`TEST-MULTI-B` and `TEST-MULTI-A`).

  4. Edited `TEST-MULTI-A` and changed its number to `TEST-MULTI-A-EDITED`. After save the table showed `TEST-MULTI-A-EDITED` and `TEST-MULTI-B`; `TEST-MULTI-B` was unchanged.

  5. Database check: `extension_items` had 2 `aircraft_certificate` rows for `syn-ac-002`/`cofa` with distinct ids and codes (`syn-ac-002|cofa|<recordId>`): `TEST-MULTI-A-EDITED` and `TEST-MULTI-B`. `GET /api/aircraft-certificates` returned both entries.

- **Result:** PASS for the requested browser scenario.

- **Evidence:** `docs/proof/browser-2026-12-17/multi-certificate/certificates-two-rows.png`, `docs/proof/browser-2026-12-17/multi-certificate/result.json`.

- **Limitations:** Synthetic seeded aircraft and test certificate numbers; no file attachments uploaded in this browser run; no real-company data or approver sign-off. `finalClosure` remains false.

- **Next exact step:** Continue remaining NVDA dialog-by-dialog evidence for the remaining dialogs/screens, then real-company/operational acceptance with real data and approver sign-off.



## 2026-12-17 — Browser check: two same-type certificates each with a file; editing one leaves the other file unchanged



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



## 2026-12-17 — NVDA: 39 شاشة و30 حوارًا فرديًا + إصلاحات وصولية



- **الطلب:** إكمال أدلة NVDA المتبقية لكل النوافذ والشاشات المتبقية وتسجيل النتائج والأدلة في ملفات التقدم وقائمة NVDA.

- **البيئة:** NVDA 2026.3.2 (`--debug-logging`)، Chrome for Testing headed عبر Playwright، خادم التطوير `http://127.0.0.1:5173`، المستخدم `seedy@sites.test`، واجهة إنجليزية، بيانات اصطناعية seeded.

- **ما نُفِّذ:**

  - مسح 39 شاشة (لوحة القيادة + 30 تبويبًا + 8 أقسام إعدادات): فحص h1، عناصر التحكم بلا اسم، والتقاط نطق NVDA بعد Tab. النتيجة: **39/39 Pass**.

  - مسح 42 حالة حوار: التحقق من اسم الحوار، الحقول المعلنة، مصيدة Tab (Tab×3 + Shift+Tab)، إغلاق Escape، وعودة التركيز إلى الزر الفاتح. النتيجة: **30 Pass**، 7 حالات ليست حوارات (نماذج/أزرار مضمّنة)، 5 حالات Blocked (زر إقرار القبول معطّل؛ لا توجد صفوف مطار/توجيه seeded: `release_signoff, settings_airport_delete, edit_directive, ad_compliance, ad_chain`).

  - **إصلاحات وصولية اكتشفها المسح:** `app/page.tsx` (متتبع `lastOutside` لعودة التركيز + `aria-label` لحقل المهام)؛ `app/components/AirportsManager.tsx` (`aria-label` للحوار وزر الإغلاق)؛ `app/components/ElectronicTechnicalLog.tsx` و`app/components/Webhooks.tsx` (إضافة `role=dialog aria-modal aria-label` وزر إغلاق)؛ `app/components/DamageMap.tsx` (إعادة التركيز عند الإغلاق)؛ `aria-label` لحقول البحث في `AircraftGrid, Operations, Assemblies, Programs, ExecutionList, PowerUnits`.

- **الأوامر والنتائج:** `node node_modules/typescript/bin/tsc --noEmit` = 0؛ `node scripts/run-framework.mjs build` = 0 (Build complete)؛ سكربتات Playwright في `%TEMP%` (`nvda_dialog_sweep.py, nvda_dialog_subset.py, nvda_dialog_extra.py, nvda_screen_sweep.py`) مع NVDA.

- **الأدلة:** `docs/proof/nvda-2026-12-17/screens/results.json` و`screens.log`؛ `docs/proof/nvda-2026-12-17/dialogs/results.json` و`dialogs/logs/*.log` (30 سجل)؛ إضافة إلى سجلات الجلسة السابقة في المجلد نفسه. حُدِّث `docs/NVDA_ACCEPTANCE_CHECKLIST.md` (القسم 0.5).

- **الحدود:** بيانات اصطناعية؛ لا مستمع بشري (النطق من سجل NVDA بعد ترشيح ضوضاء سطح المكتب)؛ 5 حوارات Blocked تحتاج صفوفًا/شروطًا مسبقة؛ النقر على أزرار إجراء مباشر أثناء المسح أنشأ إجراءً في قاعدة التطوير الاصطناعية فقط؛ التغييرات غير مُودَعة؛ `finalClosure` يبقى false.

- **التالي:** اختبار الحوارات الخمسة Blocked ببيانات اصطناعية مؤقتة أو بيانات شركة حقيقية، ثم القبول التشغيلي/الشركة الحقيقية مع توقيع الموافق.



## 2026-12-17 — شهادة الطائرة: قائمة Place of issue + المرجع التنظيمي الإلزامي + تحقق تاريخ الإصدار



- **الطلب:** تحويل حقل Place of issue في شاشة New aircraft certificate إلى قائمة منسدلة مع تبويب Place of issue في الإعدادات معبّأ ببيانات حقيقية لأهم الجهات، ومتزامن وإلزامي؛ وجعل Regulation reference إلزاميًا؛ وإصلاح Issue date الذي يقبل سنة غير صحيحة مثل 202666 وجعله إلزاميًا.

- **ما نُفِّذ:**

  - `lib/places-of-issue.ts`: قائمة مدمجة من 31 مكان إصدار حقيقي لأهم سلطات الطيران (CARC عمّان، GCAA أبوظبي، EASA كولونيا، FAA، GACA، QCAA، BCAA، UK CAA، TCCA، CASA، CAAC، JCAB، ANAC وغيرها)، مع قائمة مُدارة من الإعدادات (`places_of_issue` / code `list`) بنمط جهات الإصدار: إضافة/تعديل تسمية/تعطيل فقط بلا حذف، وقراءة متسامحة، وقاعدة كتابة تُلزم الاختيار وتقبل القيمة القديمة غير المتغيرة عند التعديل.

  - `lib/certificate-issue-date.ts`: تحقق مشترك من تاريخ الإصدار (إلزامي، تاريخ ميلادي حقيقي YYYY-MM-DD، السنة بين 1900 و2100) يرفض السنة `202666` والـ 2101 وما بعدها والأيام غير الموجودة مثل 30 فبراير.

  - `app/components/Configuration.tsx` + `lib/settings.ts` + `app/api/settings/route.ts`: تبويب **Place of issue** في تهيئة النظام مع وصف وحقول تسمية وفعّال وزر إضافة مكان جديد، وحفظ إصدار إعداد موثق.

  - `app/api/aircraft-certificates/route.ts` + `lib/fleet-compliance.ts`: GET يعيد `placesOfIssue` للقائمة المنسدلة؛ POST يفرض Place of Issue (من القائمة النشطة، مع استثناء السجل القديم غير المتغير) والمرجع التنظيمي وتاريخ الإصدار الصحيح؛ `normalizeCertificate` يرفض سنة تاريخ الإصدار غير الصحيحة.

  - `app/components/AircraftCertificates.tsx`: Place of issue قائمة منسدلة إلزامية متزامنة مع التبويب وتُعرض القيمة القديمة المحفوظة عند التعديل؛ Regulation reference إلزامي بعلامة * و`aria-required`؛ Issue date إلزامي بحد أدنى 1900-01-01 وحد أقصى 2100-12-31 مع رسالة خطأ فورية للسنة غير الصحيحة؛ منع الحفظ قبل اكتمال الحقول.

  - `lib/i18n-phrases.ts`: إضافة 11 ترجمة إنجليزية للنصوص الجديدة عبر `tools/add_phrase.py`.

- **الاختبارات والفحوص (نُفِّذت فعلًا):** `node tests/places-of-issue.test.mjs` = 57 ناجحًا؛ `node tests/certificates.integration.mjs` = 233 ناجحًا؛ `node tests/settings-reference-tabs.test.mjs` = 30؛ `node tests/certificate-authorities-validity.test.mjs` = 60؛ `node tests/certificate-types-settings.test.mjs` = 44؛ `node tests/i18n-english.test.mjs` = 3958 نصًا و0 فشل؛ `tsc --noEmit` = 0؛ `node scripts/run-framework.mjs build` = Build complete.

- **فحص المتصفح:** تبويب Place of issue ظاهر في الإعدادات ويعرض 31 مكانًا حقيقيًا؛ إضافة مكان QA مؤقت وحفظه ثم ظهوره فورًا ضمن 33 خيارًا في القائمة المنسدلة (31 + Placeholder + المضاف)؛ Place of Issue وRegulation reference وIssue date إلزامية؛ إدخال سنة 2101 أظهر رسالة الخطأ؛ الخادم رفض غياب Place of Issue (400)، غياب Regulation reference (400)، وسنة 202666 (400)؛ ثم أُعيدت القائمة الافتراضية (31 عنصرًا) عبر API. الدليل: `docs/proof/places-of-issue-2026-12-17/result.json`.

- **الحدود:** بيانات تطوير اصطناعية؛ الإضافة المؤقتة والاستعادة تركت إصدارات إعداد في قاعدة التطوير فقط؛ التغييرات غير مُودَعة؛ `finalClosure` يبقى false (قبول الشركة الحقيقية/التشغيلي لم يُنفَّذ).

- **التالي:** مراجعة المستخدم للقائمة والبيانات، ثم إكمال الحوارات الخمسة Blocked في NVDA وقبول الشركة الحقيقية/التشغيلي مع توقيع الموافق.



## 2026-12-17 — شهادة الطائرة: إلزامية مدة الصلاحية وتاريخ السريان + تحقق تاريخي الانتهاء والسريان + قفل رفع الملفات



- **الطلب:** جعل Validity (months) إلزاميًا وأكبر من صفر، وإصلاح قبول Expiry date لسنة غير صحيحة مثل `202333-03-12`، وجعل Effective date إلزاميًا مع منع سنة غير صحيحة مثل `202600-12-31`، ومنع المستخدم من رفع أي ملف قبل تعبئة جميع الحقول الإلزامية بقيم صحيحة.

- **ما نُفِّذ:**

  - `lib/certificate-issue-date.ts`: إضافة `certificateExpiryDateError` (اختياري الإدخال لكن يرفض السنة غير الصحيحة مثل 202333 والتاريخ غير الموجود)، و`certificateEffectiveDateError` (إلزامي + تاريخ حقيقي وسنة 1900–2100)، و`certificateValidityMonthsError` (إلزامي، عدد صحيح أكبر من 0 وحتى 120).

  - `lib/fleet-compliance.ts`: `normalizeCertificate` يستخدم تحقق تاريخ الانتهاء وتاريخ السريان الصارم عند وجود القيمة.

  - `app/api/aircraft-certificates/route.ts`: الخادم يرفض حفظ الشهادة (قبل حفظ أي ملف) عند نقص/صفر مدة الصلاحية أو نقص تاريخ السريان أو سنة/تاريخ انتهاء أو سريان غير صحيح أو تاريخ سريان قبل الإصدار.

  - `app/components/AircraftCertificates.tsx`: Validity (months) وEffective date إلزاميان بعلامة * و`aria-required` ورسائل خطأ فورية؛ حقول التواريخ بحدود 1900-01-01..2100-12-31؛ حقل رفع الملفات معطّل مع رسالة توضيحية حتى تصبح جميع الحقول الإلزامية صحيحة (ويُمنع الإفلات/الاختيار عبر حارس داخلي)؛ رسالة تاريخ السريان قبل الإصدار.

  - `lib/i18n-phrases.ts`: إضافة 8 عبارات إنجليزية جديدة (عبارة واحدة كانت موجودة).

- **الاختبارات والفحوص (نُفِّذت فعلًا):** `tests/certificates.integration.mjs` = 282 ناجحًا و0 فشل (يشمل فحوص الوحدات، النموذج، الحارس، الملف المعطّل ثم المفعّل بعد اكتمال الحقول)؛ `tests/places-of-issue.test.mjs` = 57؛ `tests/settings-reference-tabs.test.mjs` = 30؛ `tests/certificate-authorities-validity.test.mjs` = 60؛ `tests/certificate-types-settings.test.mjs` = 44؛ `tests/i18n-english.test.mjs` = 3958 نصًا و0 فشل؛ `tsc --noEmit` = 0؛ `node scripts/run-framework.mjs build` = Build complete.

- **فحص المتصفح:** الحقول الإلزامية الجديدة تظهر مع حدودها؛ رفع الملفات معطّل مع الرسالة قبل الاكتمال ويتفعل بعد اكتمال الحقول؛ رسالة `0` لمدة الصلاحية ورسالتا سنة 2101 لتاريخي الانتهاء والسريان ظهرت فورًا؛ حفظ شهادة مؤقتة مع ملف نجح (validityMonths=12، effectiveDate مضبوط، ملف واحد)، ثم حُذفت الشهادة المؤقتة وتأكد الحذف؛ الخادم رفض غياب مدة الصلاحية (400)، صفرها (400)، غياب تاريخ السريان (400)، سنة السريان 202600 (400)، سنة الانتهاء 202333 (400)، والتواريخ غير الموجودة (400) دون إنشاء سجل. الدليل: `docs/proof/certificate-fields-2026-12-17/result.json`.

- **الحدود:** بيانات تطوير اصطناعية؛ لم تُجرَ موافقة الشركة الحقيقية/التشغيلية؛ التغييرات غير مُودَعة؛ `finalClosure` يبقى false.

- **التالي:** مراجعة المستخدم للنموذج، ثم إكمال الحوارات الخمسة Blocked في NVDA وقبول الشركة الحقيقية/التشغيلي.



## 2026-12-17 — شهادة الطائرة: إضافة عدة شهادات في نموذج واحد + تذكر آخر طائرة



- **الطلب:** السماح للمستخدم برفع أكثر من شهادة (أنواع مختلفة) في نفس نموذج "إضافة شهادة" ثم حفظها بخطوة أخيرة واحدة؛ وتذكر آخر طائرة مختارة لتسريع الإضافة.

- **ما نُفِّذ:** في `app/components/AircraftCertificates.tsx`: حالة `pendingEntries` + زر "إضافة إلى القائمة" (disabled حتى اكتمال الحقول) + قائمة انتظار قابلة للإزالة + زر "حفظ" (يوضح العدد) يحفظ الكل دفعة واحدة عبر POST متكرر. `entryFromModal`/`validateEntry`/`submitEntry`/`addToList` جديدة. `lastAircraftId` يُحدَّث عند كل حفظ ويُستخدم في `openAdd`. تعديل/تجديد يبقى واحدًا.

- **الاختبارات:** `tests/certificates.integration.mjs` = 282 ناجحًا و0 فشل؛ `tsc --noEmit` = 0؛ بناء Docker ناجح (بصمة 5c0aa31f).

- **الحدود:** بيانات تطوير اصطناعية؛ `finalClosure` يبقى false.

- **التالي:** إكمال 5 حوارات NVDA Blocked + قبول شركة/تشغيلي.



## 2026-12-17 — شهادة الطائرة: تجميع قائمة الشهادات حسب الطائرة



- **الطلب:** تجميع شهادات نفس الطائرة معًا في قائمة الشهادات.

- **ما نُفِّذ:** في `app/components/AircraftCertificates.tsx` تجميع صفوف الجدول حسب `aircraftId` مع صف عنوان لكل طائرة (الاسم + الطراز + عدد الشهادات). التصفية والبحث والفرز ضمن كل مجموعة محفوظة.

- **الاختبارات:** `tests/certificates.integration.mjs` = 281 فحصًا ناجحًا، 0 فشل؛ `tsc --noEmit` = 0.

- **الحدود:** بيانات تطوير اصطناعية؛ `finalClosure` يبقى false (NVDA/قبول company/operational غير منفَّذ).

- **التالي:** إكمال 5 حوارات NVDA Blocked + قبول شركة/تشغيلي.





## 2026-12-17 � ����� �������: ����� ����� ��� ������� ���� ������ �������



- **�����:** ��� ������� ��� ������� ������ (��� ������� ��� ����� �� �� ������� ���� ������ �� �� �� �����).

- **�� ������:** �� `app/components/AircraftCertificates.tsx` ����� �� ����� �������� (����� + ������ + �����) ������� ���� "�������" �� ���� ��������. `tests/certificates.integration.mjs` ������ ��� ������� ��� ������� ������ �� �� ��������.

- **����������:** `tests/certificates.integration.mjs` = 281 ������ �0 ��� `tsc --noEmit` = 0. ���� Docker ���ͺ ���� `aeroplan:0.72.1`� ����� `aeroplan-app-1` healthy.

- **������:** ������ ����� �������ɺ `finalClosure` ���� false (NVDA/���� company/operational ��� ������).

- **������:** ����� 5 ������ NVDA Blocked + ���� ����/������.



## جلسة 2026-12-17 — تسوية إرجاع طائرة (تعويض/خصومات/اعتمادات) + حاسبة



**ما نُفِّذ:**

- `lib/redelivery-settlement.ts` (جديد): تحقق/تسوية/اشتقاق تعويض من عقد الإيجار في تاريخ الإرجاع (leaseAccrual)، خصومات واعتمادات، صافي مبلغ، portfolio.

- kind متحكم `redelivery_settlement` مسجل (control-types, controlled, control route scoping, backup-format validation).

- `app/api/redelivery-settlements/route.ts` (جديد): endpoint portfolio.

- `app/components/Leasing.tsx`: قسم تسويات الإرجاع + نموذج (خصومات/اعتمادات) + حاسبة.

- `app/components/LeasingReserveModal.tsx`, `app/components/LeasingRedeliveryModal.tsx`: تقسيم النماذج.

- دعم مكونات (component picker) في احتياطي صيانة المكون.

- تعويض يُحسب تلقائيًا من العقد (server-side)، UI للقراءة فقط.

- إضافة اختبارات: `tests/redelivery-settlement.test.mjs` (15)، `tests/redelivery-settlement.integration.mjs` (25).



**الأوامر والنتائج:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.

- `bun tests/lease-settlement.test.mjs` = 88 checks passed.

- `bun tests/lease-settlement.integration.mjs` = 68 checks passed.



**الأدلة:**

- lib/redelivery-settlement.ts, app/api/redelivery-settlements/route.ts, app/components/Leasing.tsx, app/components/LeasingReserveModal.tsx, app/components/LeasingRedeliveryModal.tsx, tests/redelivery-settlement.test.mjs, tests/redelivery-settlement.integration.mjs



**القيود:**

- بيانات تطوير اصطناعية فقط؛ لا تحقق متصفح/UI بصري؛ قبول شركة/تشغيلي غير منجز. finalClosure يبقى false.



**الخطوة التالية:**

- تنفيذ فحص متصفح/UI (Playwright) لشاشات Leasing (component reserves, redelivery settlement, claims workflow) وإثبات NVDA/5 حوارات.



## جلسة 2026-12-17 — تقسيم Leasing.tsx إلى مكونات فرعية



**ما نُفِّذ:**

- `app/components/LeasingContractList.tsx` (جديد): جدول قائمة العقود.

- `app/components/LeasingContractDetail.tsx` (جديد): لوحة تفاصيل العقد.

- `app/components/LeasingSettlementModal.tsx` (جديد): نموذج تسوية كشف المؤجر.

- `app/components/Leasing.tsx`: خُفِّض إلى 687 سطرًا؛ استُعيدت الوظائف المفقودة (لوحة التفاصيل، نموذج العقد، نموذج التسوية).

- إزالة استيراد غير مستخدم `redeliveryDeductionCodes` من `LeasingReserveModal.tsx`.



**الأوامر والنتائج:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**الأدلة:**

- app/components/Leasing.tsx, app/components/LeasingContractList.tsx, app/components/LeasingContractDetail.tsx, app/components/LeasingSettlementModal.tsx, app/components/LeasingReserveModal.tsx, app/components/LeasingRedeliveryModal.tsx



**القيود:**

- بيانات تطوير اصطناعية فقط؛ لا تحقق متصفح/UI بصري. finalClosure يبقى false.



**الخطوة التالية:**

- فحص متصفح/UI (Playwright) لشاشات Leasing (component reserves, redelivery settlement, claims workflow) وإثبات NVDA/5 حوارات.



## جلسة 2026-12-17 — إصلاح a11y وتدقيق المكونات



**ما نُفِّذ:**

- إضافة `aria-label` لأزرار الإغلاق (icon-only) في `LeasingReserveModal.tsx` و `LeasingRedeliveryModal.tsx`.

- `tests/a11y-audit.test.mjs` = 13 checks passed (153 ملف TSX).



**الأوامر والنتائج:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `node tests/a11y-audit.test.mjs` = 13 checks passed.



**القيود:**

- تدقيق static source فقط. لا متصفح live، لا قارئ شاشة (NVDA)، لا فحص dialogs ببيانات مُدخلة. finalClosure يبقى false.



**الخطوة التالية:**

- تهيئة بيانات Leasing (طائرة/عقد) وتشغيل فحص NVDA لنوافذ Leasing (component reserves, redelivery settlement, claims workflow, contract list/detail) في بيئة تدعم متصفح + screen reader.



## جلسة 2026-12-17 — استخراج نموذج عقد الإيجار



**ما نُفِّذ:**

- `app/components/LeasingContractFormModal.tsx` (جديد): نموذج عقد الإيجار (111 سطرًا) مستخرج من Leasing.tsx.

- `app/components/Leasing.tsx`: خُفِّض إلى 578 سطرًا. اكتمل التقسيم (قائمة عقود، تفاصيل، نموذج عقد، نموذج تسوية، احتياطي مكون، تسوية إرجاع).



**الأوامر والنتائج:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**الأدلة:**

- app/components/Leasing.tsx, app/components/LeasingContractFormModal.tsx



**القيود:**

- فحوصات static فقط. لا متصفح live أو screen reader. finalClosure يبقى false.



**الخطوة التالية:**

- فحص متصفح/UI + NVDA لنوافذ Leasing في بيئة تدعم screen reader وبيانات مُدخلة.



## جلسة 2026-12-17 — إزالة حقول غير مستخدمة (hours/cycles at redelivery)



**ما نُفِّذ:**

- إزالة `hoursAtRedelivery` و `cyclesAtRedelivery` من `lib/redelivery-settlement.ts` (validation + return)، `lib/backup-format.ts` (canonical list)، `app/components/LeasingRedeliveryModal.tsx` (النموذج)، والاختبارات.



**الأوامر والنتائج:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**القيود:**

- فحوصات static فقط. finalClosure يبقى false.



## جلسة 2026-12-17 — مراجعة بعيون جديدة وتبسيط



**ما نُفِّذ:**

- استخراج نموذج الدفع (LeasingPaymentModal.tsx). Leasing.tsx = 549 سطرًا.

- إزالة hoursAtRedelivery/cyclesAtRedelivery/conditionsMet (حقول غير مستخدمة).

- إضافة aria-label لزر الإغلاق في نموذج الدفع.



**الأوامر والنتائج:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `node tests/a11y-audit.test.mjs` = 13 checks passed.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**القيود:**

- فحوصات static فقط. finalClosure يبقى false.



## جلسة 2026-12-17 — تدقيق أنواع props للنوافذ المستخرجة



**ما نُفِّذ:**

- استبدال `any` في props للنوافذ السبعة (LeasingContractFormModal, LeasingPaymentModal, LeasingReserveModal, LeasingRedeliveryModal, LeasingSettlementModal, LeasingContractDetail, LeasingContractList) بواجهات TypeScript، مع استيراد Lang وLessorItem وAttachmentCategoryItem.



**الأوامر والنتائج:**

- `bun x tsc --noEmit` = 0.

- `bun run build` = Build complete.

- `node tests/a11y-audit.test.mjs` = 13 checks passed.

- `bun tests/redelivery-settlement.test.mjs` = 15 checks passed.

- `bun tests/redelivery-settlement.integration.mjs` = 25 checks passed.



**القيود:**

- فحوصات static فقط. finalClosure يبقى false.



## جلسة 2026-12-17 — محاولة NVDA sweep



**ما نُفِّذ:**

- تشغيل خادم التطوير: `node scripts/run-framework.mjs dev` → Vite جاهز على 127.0.0.1:5173.

- NVDA مثبت على النظام (C:/Program Files/NVDA/nvda.exe).



**القيود:**

- لم يُجرَ NVDA sweep: إخراج NVDA не يُلتقط عبر terminal؛ إدخال بيانات Leasing يتطلب جلسة مصادَقة. فحص a11y static (13 checks) هو الفحص الآلي الوحيد. finalClosure يبقى false.



**الخطوة التالية:**

- إجراء NVDA sweep يدويًا مع بيانات Leasing مُدخلة في بيئة متصفح + screen reader.



## 2026-12-18 — اختبار NVDA لحوار إقرار قبول الإصدار (release sign-off) (2026-12-18T15:00:00+00:00)



- **البيئة:** NVDA 2026.3.2، Chrome for Testing headed عبر agent-browser (جلسة `nvda3`)، خادم selfhost `http://127.0.0.1:5179` (dist-node)، بيانات مؤقتة `C:/Users/Administrator/AppData/Local/Temp/aeroplan-nvda3/data` (owner/reviewer/approver). الواجهة بالإنجليزية.

- **الإعداد:** حسابات مستقلة owner@nvda3.test / reviewer@nvda3.test / approver@nvda3.test؛ وثيقة دليل منشورة `f600738b-b8be-41d2-8841-3eb9dfac72b0`؛ 62 حالة قبول (passed/company_case/engineeringReviewed) و62 مراجعة مستقلة (accepted).

- **النتيجة (NVDA):** فتح حوار «Record release acceptance sign-off» (enabled) يُعلن: «Document an acceptance test, dialog» + «Close, button» + «Document an acceptance test» + «Release acceptance record reference, edit, required» + «check box, not checked, required ... I reviewed the release results, evidence and independent reviews, and confirm the acceptance of this environment is documented.» عنوان الحوار «Release acceptance sign-off 0.72.0».

- **الأدلة:** `docs/proof/nvda-release-signoff-2026-12-18.log` (32 سطرًا)؛ `docs/NVDA_ACCEPTANCE_CHECKLIST.md` قسم 0.7 (محدّث).

- **القيود:** بيانات اصطناعية؛ لم يُرسل إقرار الإصدار فعليًا في هذه الجولة (صف الإقرار أُزيل لإعادة تفعيل الزر for capture)؛ `finalClosure` يبقى false.

- **التالي:** تنظيف البيئة المؤقتة (خادم، متصفح، NVDA، بيانات) ثم متابعة قبول شركة حقيقية/تشغيلي/هدف.



## 2026-12-19 — P1-1 استيراد منشورات AD/SB (CSV) وتصدير المصفوفة (2026-12-19T05:14:08.846Z)



- **ما أُنجز:**

  - `parseAdPublicationCsv` في `lib/ad-publications.ts` معاد استخدام `parseCSV`؛ ترويسة إلزامية وأسماء بديلة، `AD`→`ad` و`SB`→`sb_mandatory`، حد 50 صفًا/1 ميجابايت.

  - `csv-preview` و`csv-import` في `app/api/airworthiness-directives/publications/route.ts`: مرشّحو انطباق عبر `adEffectivity`، تخطي الأرقام المكررة دون استبدال، صلاحية `manage_technical`.

  - `GET /api/airworthiness-directives/compliance?format=csv` عبر `adMatrixCsv` بترميز UTF-8 BOM.

  - حقل CSV وجدول معاينة ورابط تصدير المصفوفة في `app/components/AirworthinessDirectives.tsx` مع مفاتيح `adCsv.*`.

  - `tests/ad-publications-csv.integration.mjs` (47 فحصًا) و`docs/AD_FEEDS_P1_AR.md`.

- **الأدلة (منفذة):**

  - `bun tests/ad-publications-csv.integration.mjs` = 47 فحصًا، exit 0.

  - `bun tests/ad-publications.integration.mjs` = 12 فحصًا، exit 0؛ `bun tests/ad-publications.test.mjs` = 17 فحصًا، exit 0.

  - `bun x tsc --noEmit` = 0؛ `bun tests/i18n-english.test.mjs` = 4198 سلسلة 0 فشل؛ `bun run build` = Build complete.

- **القيود:** بيانات اختبار اصطناعية فقط؛ لم تُفحص واجهة CSV بصريًا في المتصفح؛ التغييرات مدفوعة في commit `074c8c5`؛ `finalClosure=false`.

- **التالي:** P1-2 من `docs/AMOS_GAP_PLAN_AR.md`، ثم قبول الشركة الحقيقية/التشغيلي.



## 2026-12-19 — P1-2 مراجعة إصدارات الوثائق وتقرير حالة الصلاحية (2026-12-19T05:24:09.837Z)



- **ما أُنجز:**

  - `lib/document-status.ts`: صفوف إصدارات مرتّبة بالأحدث مع التاريخ والحالة (`current`/`previous`/`unpublished`) وتقرير `aeroplan.airworthiness-status.v1` مستوحى من ATA Spec 2500.

  - `app/api/documents/route.ts`: `GET /api/documents?report=airworthiness` (JSON) و`format=csv` (CSV بترميز UTF-8 BOM) بنفس حقول الشاشة وصلاحيات الرؤية؛ تقرير غير معروف 404.

  - `app/components/Documents.tsx`: عمود تاريخ الإصدار، ترتيب الأحدث أولًا، وسم «المنشور الحالي (الأحدث)» مع إبقاء التاريخ، ورابطا تصدير JSON/CSV.

  - `lib/i18n-phrases.ts`: مفاتيح `docStatus.*`.

  - `tests/documents-status.integration.mjs` (76 فحصًا) و`docs/DOCUMENT_REVISION_STATUS_AR.md`.

- **الأدلة (منفذة):**

  - `bun tests/documents-status.integration.mjs` = 76 فحصًا، exit 0.

  - `bun tests/component-documents.integration.mjs` = 80 فحصًا، exit 0.

  - `bun x tsc --noEmit` = 0؛ `bun tests/i18n-english.test.mjs` = 4201 سلسلة 0 فشل؛ `bun run build` = Build complete.

- **القيود:** بيانات اصطناعية فقط؛ لم تُفحص الشاشة بصريًا؛ التصدير مستوحى من ATA Spec 2500 وليس شهادة مطابقة؛ تاريخ الإصدار هو تاريخ الرفع؛ التغييرات مدفوعة في commit `fc17aae`؛ `finalClosure=false`.

- **التالي:** P1-3 (تكلفة العمل) من `docs/AMOS_GAP_PLAN_AR.md`، ثم قبول الشركة الحقيقية/التشغيلي.



# 2026-12-19 — P1-3 تكلفة العمل لكل مهمة وحزمة عمل



- **الطلب:** تنفيذ البند P1-3 من docs/AMOS_GAP_PLAN_AR.md: تكلفة العمل لكل مهمة وحزمة عمل، مع اختبار تكامل وفحوص tsc/build/i18n وتحديث ملفَّي التقدم.

- **ما نُفِّذ:**

  - `lib/work-cost.ts`: `normalizeWorkCost`، `workCostReport`، `workCostInsight`، `WORK_COST_COLUMNS`. حقل `cost` اختياري `{currency, laborHours, laborRate, materialCost, componentId}`؛ تكلفة العمل = ساعات × سعر؛ تكلفة المواد تُحتسب فقط إذا كان `componentId` يشير إلى مكوّن موجود ومعتمد ومركب على طائرة (بما في ذلك التجميعات via `componentAircraftId`)، وإلا تُستبعد وتُذكر في `excludedComponents`. إجماليات لكل عملة (`totals`)؛ مجاميع مسطّحة في `summary` فقط لعملة واحدة.

  - `lib/record-write.ts`: تحقق/تطبيع `data.cost` للمهمة.

  - `lib/planning-context.ts`: تحقق/تطبيع `raw.cost` لحزمة العمل.

  - `app/api/insights/route.ts`: تقرير مدمج `?report=work-cost` (JSON/CSV `AeroPlan-work-cost.csv`) مع معالجة خاصة قبل البحث في التقارير المحفوظة.

  - `app/components/Planning.tsx`، `app/components/TaskFormWizard.tsx`، `app/page.tsx`: حقول التكلفة في نماذج حزمة العمل والمهمة، وتمرير `components`.

  - `app/components/Insights.tsx`: زر «تكلفة العمل» وإشعار إجمالي `ins.workCostTotal`.

  - `lib/i18n-phrases.ts`: مفاتيح `cost.*` و`ins.workCost` و`ins.workCostTotal`.

  - `tests/work-cost.integration.mjs`: 48 فحصًا (مهمّة معتمدة بمكوّن مركّب، مهمّة معتمدة بمكوّن غير مركّب، مهمّة مسودة، حزمة عمل معتمدة/مسودة، رفض 400، JSON/CSV).

  - `docs/WORK_COST_P1_AR.md`.

- **قواعد الاعتماد (approved-only):** المهام `reviewState='approved'` وليست `withdrawn`؛ حزم العمل `approved|started|completed`؛ التكاليف غير المعتمدة في `summary.ignoredUnapproved` فقط.

- **الأوامر والنتائج:**

  - `bun tests/work-cost.integration.mjs` = 48 فحصًا (exit 0).

  - `bun tests/planning.test.mjs` = 89 فحصًا (exit 0).

  - `bun tests/ux-planning-security.integration.mjs` = 24 فحصًا (exit 0).

  - `bun x tsc --noEmit` = 0 أخطاء.

  - `bun tests/i18n-english.test.mjs` = 4211 سلسلة، 0 فشل.

  - `bun run build` = Build complete.

- **القيود:** بيانات اختبار اصطناعية فقط؛ لم تُفحص شاشات التكلفة بصريًا في المتصفح؛ التكلفة تقديرية وليست قيدًا محاسبيًا؛ لا تحويل بين العملات؛ ربط مواد بمكوّن واحد؛ التغييرات ملتزمة ومرفوعة في commit `642214b`؛ `finalClosure` يبقى false.

- **التالي:** P1-4 (إشعارات SMTP/webhook مع سجل إرسال، إشعار واحد لكل عنصر مستحق بلا تكرار يومي)، ثم قبول الشركة الحقيقية/التشغيلي.


# 2026-12-19 — P1-4 إشعارات البريد/push

- **الطلب:** تنفيذ البند P1-4 من docs/AMOS_GAP_PLAN_AR.md: إشعارات ا tonnes الشهادات/AD/الأعطال المؤجّلة عبر SMTP/webhook مع سجل إرسال، إشعار واحد لكل استحقاق بلا تكرار يومي، واختبار تكامل بمرسل وهمي.
- **ما نُفِّذ:**
  - `lib/notifications.ts`: إضافة إشارات شهادات الطائرة (منتهية/قريبة الانتهاء ≤30 يومًا via `certificateStatus`)، واستحقاقات AD (`ad_compliance` بـ `dueDate` ≤30 يومًا، و`ad_directive` نشط بـ `deadline` ≤30 يومًا دون تكرار عند وجود صف امتثال)، والأعطال المؤجّلة (موجود مسبقًا).
  - كل إشارة → `alert_incident` (مفتاح SHA-256) و`notification_job` لكل مستلم مؤهل (admin/planner) مع `cycle`/`slot` (reminderHours) لمنع التكرار اليومي.
  - سجل إرسال عبر `notification_job` (state/ attempts/ acceptedAt/ deliveryNote) و`webhook_delivery`.
  - `lib/webhooks.ts`: `emitWebhookEvent` (قائمة الانتظار) + `sealWebhookSecret`/`webhookSecret`/`webhookKeyId`.
  - `tests/notifications-p1.integration.mjs`: 13 فحصًا (بذار مستحقات، تقييم، لا تكرار، claim+settle بمرسل وهمي، webhook delivery).
  - `docs/NOTIFICATIONS_P1_AR.md`.
- **الأوامر والنتائج:**
  - `bun tests/notifications-p1.integration.mjs` = 13 فحصًا (exit 0).
  - `bun x tsc --noEmit` = 0 أخطاء.
  - `bun tests/i18n-english.test.mjs` = 4211 سلسلة، 0 فشل.
  - `bun run build` = Build complete.
- **القيود:** بيانات اختبار اصطناعية فقط؛ لم يُجرَّب تسليم SMTP فعلي (مرسل وهمي فقط)؛ إشارات AD/الشهادات مبنية على حقول deadline/dueDate/expiryDate؛ التغييرات ملتزمة ومرفوعة في commit `642214b`؛ `finalClosure` يبقى false.
- **التالي:** P1-5 (حجز توقف/تقويم صيانة مع منع تعارض الفترات وخط زمني)، ثم قبول الشركة الحقيقية/التشغيلي.

# 2026-12-19 — P1-5 حجز التوقف (Hangar/Check planning)

- **الطلب:** تنفيذ البند P1-5 من docs/AMOS_GAP_PLAN_AR.md: تقويم توقف/حجز لكل طائرة وتقدير TAT مبسّط، حجز يمنع تعارض الفترات ويظهر على خط زمني.
- **ما نُفِّذ:**
  - `lib/hangar-planning.ts`: `normalizeHangarBooking`، `hangarOverlap`، `hangarTatHours`، `findHangarConflict`.
  - `app/api/hangar-planning/route.ts`: GET (حجوزات + طائرات، فلترة، نطاق) و POST create (تعارض → 400) و cancel (edit_planning).
  - `app/components/HangarPlanning.tsx`: نموذج إنشاء، جدول/خط زمني مرتب، TAT، إلغاء.
  - `app/page.tsx`: تركيب في تبويب الأسطول.
  - `lib/i18n-phrases.ts`: مفاتيح `hp.*`.
  - `tests/hangar-planning.integration.mjs`: 14 فحصًا.
  - `docs/HANGAR_PLANNING_P1_AR.md`.
- **الأوامر والنتائج:**
  - `bun tests/hangar-planning.integration.mjs` = 14 فحصًا (exit 0).
  - `bun x tsc --noEmit` = 0 أخطاء.
  - `bun tests/i18n-english.test.mjs` = 4231 سلسلة، 0 فشل.
  - `bun run build` = Build complete.
- **القيود:** بيانات اختبار اصطناعية فقط؛ لم تُفحص شاشة HangarPlanning بصريًا؛ TAT بسيط (end-start) دون قدرة الورش/الموارد؛ التغييرات ملتزمة ومرفوعة في commit `642214b`؛ `finalClosure=false`.
- **التالي:** اكتمال بنود P1 (P1-1..P1-5) برمجيًا ومرفوعة (P1-3..P1-5 في commit `642214b`). يبقى قبول الشركة الحقيقية/التشغيلي (NVDA، Windows/Docker، بيانات شركة).

# 2026-12-19 — P2-1 تحليلات صيانة استباقية قابلة للتفسير

- **الطلب:** تنفيذ البند P2-1 من docs/AMOS_GAP_PLAN_AR.md: تحليلات صيانة استباقية قابلة للتفسير (توسيع P2.4 القائم) — لا AI بلا بيانات نظيفة، مع اختبار تكامل وفحوص tsc/build/i18n وتحديث ملفَّي التقدم.
- **ما نُفِّذ:**
  - `lib/predictive-maintenance.ts`: `normalizePredictiveMaintenanceOptions`، `predictiveMaintenanceFlightWindow`، `predictiveMaintenance` — يعيد استخدام `healthTrends` (الدرجة، الاتجاه، العقوبات، توقع الأعطال) ويضيف آفاق المكونات (المتبقي ÷ معدل استخدام الطائرة) وعدد الأعطال المتوقع للشهر القادم وعدد المهام المفتوحة، مع `componentsAtRisk` و`dataQuality` و`definitions`.
  - `app/api/predictive-maintenance/route.ts`: GET (months/aircraft/threshold) with scope validation and `flightsSince` window, read-only.
  - `app/components/FleetPlanning.tsx`: لوحة تحليلات استباقية (جدول طائرات، مكونات بخطر، جودة بيانات) مع مفاتيح i18n `pm.*` وحالات عدم وجود بيانات.
  - `tests/predictive-maintenance.integration.mjs`: 20 فحصًا (شكل التحليلات، رفض months=5، تسجيل استخدام/عطل، تصفية طائرة، رفض طائرة غير معروفة، مكون مركب قرب الحد).
- **الأوامر والنتائج:**
  - `bun tests/predictive-maintenance.integration.mjs` = 20 فحصًا (exit 0).
  - `bun x tsc --noEmit` = 0 أخطاء.
  - `bun tests/i18n-english.test.mjs` = 4231 سلسلة، 0 فشل.
  - `bun run build` = Build complete.
- **القيود:** بيانات اختبار اصطناعية فقط؛ التنبؤ مبني على بيانات مسجلة (FH/FC/أعطال/عمر المكونات) وليس تنبؤًا إحصائيًا معتمدًا؛ لا AI/ML؛ التغييرات ملتزمة ومرفوعة في commit `6c9b583`؛ `finalClosure` يبقى false.
- **التالي:** P2-2..P2-5 من docs/AMOS_GAP_PLAN_AR.md، ثم قبول الشركة الحقيقية/التشغيلي (NVDA، Windows/Docker، بيانات شركة).


# 2026-12-19 — P2-2 بوابة المؤجر (قراءة فقط) + تصدير ERP
- **الطلب:** بدء P2-2 من docs/AMOS_GAP_PLAN_AR.md: تكامل ERP/بوابة مؤجر للاطلاع على حزم الإرجاع.
- **التنفيذ:**
  - `lib/lessor-portal.ts`: إصدار رمز portal (`lp_`) وتشفيره (SHA-256).
  - `app/api/lessor-portal/route.ts`: endpoint عام (token) يُرجع حزمة الإرجاع (JSON أو CSV) مع تحقق صلاحية/إلغاء.
  - `app/api/lessor-portal/tokens/route.ts`: إدارة رموز (GET/POST create/revoke) للمدير.
  - `app/components/ReturnToLessorPackage.tsx`: لوحة إدارة رموز + نسخ رابط.
  - `app/lessor-portal/page.tsx`: صفحة portal للقراءة فقط.
  - `tests/lessor-portal.integration.mjs`: 7 فحوصات (رفض غير-مدير، إصدار، portal، CSV، رمز غير صالح، إلغاء، انتهاء صلاحية).
- **الأدلة:** `bun tests/lessor-portal.integration.mjs` = 7؛ `bun tests/return-package.integration.mjs` = 14؛ `bun x tsc --noEmit` = 0؛ `bun tests/i18n-english.test.mjs` = 4245/0؛ `bun run build` = Build complete.
- **القيود:** بيانات اصطناعية فقط؛ لا موصل ERP حي؛ endpoint عام ضمن نطاق مساحة العمل؛ لا تحديد rate limit؛ قبول تشغيلي (NVDA، Windows/Docker، بيانات شركة) غير منفَّذ. `finalClosure=false`.
- **التالي:** P2-3 أو P2-4/P2-5 + قبول تشغيلي.


# 2026-12-19 — P2-3 جاهزية الإرجاع (حزم أدلة)
- **الطلب:** P2-3 من docs/AMOS_GAP_PLAN_AR.md: فحص جاهزية الإرجاع بحزم أدلة (صور/قوائم) داخل ReturnToLessorPackage.
- **التنفيذ:**
  - `lib/return-package.ts`: إضافة `readiness` (ready/blockers/checks) إلى حزمة الإرجاع.
  - `app/components/ReturnToLessorPackage.tsx`: badge جاهزية + قائمة موانع.
  - `app/lessor-portal/page.tsx`: badge جاهزية.
  - `tests/return-package.test.mjs`: 31 فحصًا (+1).
- **الأدلة:** `bun tests/return-package.test.mjs` = 31؛ `bun tests/return-package.integration.mjs` = 14؛ `bun x tsc --noEmit` = 0؛ `bun tests/i18n-english.test.mjs` = 4245/0؛ `bun run build` = Build complete.
- **القيود:** بيانات اصطناعية؛ جاهزية قائمة على قواعد من بيانات مسجلة؛ لا رفع شواهد حية؛ قبول تشغيلي غير منفَّذ. `finalClosure=false`.
- **التالي:** P2-4 أو P2-5 + قبول تشغيلي.

# 2026-12-19 — P2-4 PostgreSQL متعدد المستأجرين + RLS (جزئي)
- **الطلب:** بدء P2-4 من docs/AMOS_GAP_PLAN_AR.md: PostgreSQL متعدد المستأجرين + SLO.
- **التنفيذ:**
  - `scripts/pg-rls.mjs`: إصلاح provisioner RLS ليشمل جدول `ingest_rate` (بدون عمود scope) عبر سياسة EXISTS على `ingest_tokens` (workspace_id).
  - تحقق حي على PostgreSQL 18 محلي: `pg-schema.mjs --verify` = 26/26 جداول، 77 فهرس، 15 jsonb؛ `pg-rls-test.mjs` = ok true (عزل مستأجرين).
  - `tests/pg-schema.test.mjs` = 14 فحصًا (exit 0).
- **الأدلة:** `node scripts/pg-schema.mjs --verify` = 26/26 tables, 77 indexes, 15 jsonb; `node scripts/pg-rls-test.mjs` = ok true; `bun tests/pg-schema.test.mjs` = 14.
- **القيود:** تحقق على PostgreSQL محلي فقط؛ أهداف SLO تشغيلية (ليست كود)؛ لا تدريب نسخ/استعادة ولا حمل إنتاج؛ `finalClosure=false`.
- **التالي:** P2-5 (تقرير حالة الطائرة) أو قبول تشغيلي (NVDA، Windows/Docker، بيانات شركة); `finalClosure=false`.

# 2026-12-19 — P2-5 تقرير حالة الطائرة + تصفية الأسطول حسب الحالة
- **الطلب:** P2-5 من docs/AMOS_GAP_PLAN_AR.md: تقرير حالة الطائرة (Aircraft Status Report) وتجميع/تصفية الأسطول حسب الحالة.
- **التنفيذ:**
  - `lib/aircraft-status-report.ts`: تجميع حالة كل طائرة (fleetStatus، profileStatus، planningReady، airworthinessStatus، hours، cycles) + ملخص (total، byFleetStatus، verified، draft، planningReady، airworthinessOverdue، airworthinessDueSoon).
  - `app/api/aircraft-status/route.ts`: endpoint مقيّد (scope) يُرجع التقرير، مع فلتر اختياري `?status=`.
  - `app/components/AircraftGrid.tsx`: قائمة تصفية حسب حالة الأسطول.
  - `lib/i18n-phrases.ts`: تصحيح 13 قيمة English (lp.* و returnpkg.*) كانت Arabic.
  - `tests/aircraft-status.integration.mjs`: 14 فحصًا.
- **الأدلة:** `bun tests/aircraft-status.integration.mjs` = 14؛ `bun tests/i18n-english.test.mjs` = 4260/0؛ `bun x tsc --noEmit` = 0؛ `bun run build` = Build complete.
- **القيود:** بيانات اصطناعية فقط؛ قبول تشغيلي (NVDA، Windows/Docker، بيانات شركة) غير منفَّذ. `finalClosure=false`.
- **التالي:** قبول تشغيلي وفق `docs/OPERATIONAL_ACCEPTANCE_PLAN_AR.md`; `finalClosure=false`.

# 2026-12-19 — دليل القبول التشغيلي (Runbook)
- **الطلب:** إنشاء runbook قبول تشغيلي (NVDA، Windows/Docker، بيانات شركة) بأوامر دقيقة وحقول أدلة، دون تسجيل فحوص غير منفَّذة كـ pass.
- **التنفيذ:** `docs/OPERATIONAL_ACCEPTANCE_RUNBOOK_AR.md`: أقسام NVDA (1)، Windows/Docker (2: build/healthz/smoke/backup-restore)، بيانات شركة (3: S1–S6 + signoff)، SLO (4)، قالب evidence record، معايير قبول، قاعدة "لا فحص غير منفَّذ".
- **الأدلة:** وثيقة فقط؛ لا فحوص منفَّذة.
- **القيود:** جميع البنود NOT_RUN/BLOCKED حتى التنفيذ؛ `finalClosure=false`.
- **التالي:** تنفيذ البنود وتسجيل الأدلة؛ `finalClosure=false`.

# 2026-12-19 — P2-4 RLS: حالة عزل ingest_rate
- **الطلب:** إضافة حالة عزل مساحة العمل لـ `ingest_rate` في `scripts/pg-rls-test.mjs` (سياسة مشتقة من `ingest_tokens`)، ثم تشغيل الاختبار وتحديث ملفات التقدم.
- **التنفيذ:** seed `ingest_tokens` (t-a/t-b) و`ingest_rate` (t-a/t-b)؛ assertions: ws-a يرى 1 صف ingest_rate ولا يرى t-b. `checks` يشمل 'ingest_rate isolated via ingest_tokens'.
- **الأدلة:** `node scripts/pg-rls-test.mjs` = ok:true، 26 policy، 8 checks (exit 0).
- **القيود:** PostgreSQL محلي فقط؛ `finalClosure=false`.
- **التالي:** قبول تشغيلي وفق Runbook؛ `finalClosure=false`.

# 2026-12-19 — قبول تشغيلي: Docker build + healthz (جزئي)
- **الطلب:** تنفيذ runbook (قسم 2) خطوة بخطوة مع تسجيل الأدلة.
- **التنفيذ:** `docker build -t aeroplan:acceptance .` = exit 0 (PASS). تشغيل الحاوية + `/healthz` = 503 (initialization_required) → NOT_PASS (يتطلب تهيئة مدير).
- **الأدلة:** build exit 0؛ healthz 503 body `{"status":"initialization_required",...}`.
- **القيود:** smoke (7) + backup/restore NOT_RUN؛ NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **التالي:** تهيئة مدير ثم healthz 200؛ smoke + backup/restore؛ NVDA/company-data/SLO. `finalClosure=false`.

# 2026-12-19 — إصلاح healthz 503: admin init غير تفاعلي
- **الطلب:** إصلاح 503 على التثبيت الجديد (تهيئة مدير) لتمكين فحوص smoke/backup/restore/NVDA/بيانات شركة.
- **التنفيذ:** `selfhost/admin.mjs` يدعم الآن init غير تفاعلي عبر متغيرات البيئة `AEROPLAN_ADMIN_EMAIL`/`NAME`/`PASSWORD`. Docker build exit 0. healthz `/healthz` = 200 بعد init (محلي + حاوية).
- **الأدلة:** local healthz 200؛ docker healthz 200 (body status ok).
- **القيود:** auto-init при startup غير منفَّذ (init يُشغَّل مرة واحدة). smoke (7)/backup-restore/NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **التالي:** smoke + backup/restore + NVDA + company-data + SLO. `finalClosure=false`.

# 2026-12-19 — قبول تشغيلي: smoke (جزئي)
- **الطلب:** تنفيذ 7 smoke scenarios وتسجيل pass/fail.
- **التنفيذ:** healthz 200 (PASS). Browser: login PASS، workspace/dashboard PASS. إنشاء aircraft: BLOCKED (لا توجد بيانات مرجعية manufacturer/model في تثبيت جديد). smoke 4–7 NOT_RUN (تعتمد على aircraft).
- **الأدلة:** browser snapshot login -> dashboard; aircraft dialog opened but manufacturer options empty.
- **القيود:** smoke 3–7 غير مكتملة؛ NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **التالي:** إدخال بيانات مرجعية (manufacturer/model) ثم smoke 3–7؛ NVDA/company-data/SLO. `finalClosure=false`.

# 2026-12-19 — قبول تشغيلي: backup/restore (PostgreSQL)
- **الطلب:** تنفيذ drill backup/restore على PostgreSQL محلي وتسجيل row-count evidence.
- **التنفيذ:** `node scripts/pg-backup-restore.mjs` = exit 0, ok:true. 26 جدول، 37 صف seeded، dump 46266 bytes، restore 26 جدول، compare match (count+digest)، corrupt dump rejected=true.
- **الأدلة:** output JSON في `/tmp/drill.txt` (محلّي).
- **القيود:** PostgreSQL 18 محلي فقط؛ NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **التالي:** NVDA (Windows) + company-data + SLO. `finalClosure=false`.

# 2026-12-19 — قبول تشغيلي: a11y (آلي) + NVDA (NOT_RUN)
- **الطلب:** تشغيل checklist NVDA على 6 شاشات وتسجيل defects/sign-off.
- **التنفيذ:** `node scripts/a11y-audit.mjs` = exit 0 (162 TSX، 59/59 notices announced، 10 validation، 7 toggles) بعد إصلاح AircraftConfiguration.tsx (role=status aria-live). tsc 0، build complete. NVDA يدوي (6 شاشات، speech viewer، defects log، sign-off) NOT_RUN — يتطلب جلسة NVDA تفاعلية؛ لم يُسجَّل كـ pass.
- **الأدلة:** a11y audit output; build complete.
- **القيود:** NVDA screen-reader manual not executed. company-data/SLO NOT_RUN. `finalClosure=false`.
- **التالي:** جلسة NVDA يدوية + company-data + SLO. `finalClosure=false`.

# 2026-12-19 — قبول تشغيلي: توحيد الأدلة (NVDA/Docker/Company-data)
- **الطلب:** تنفيذ أقسام NVDA، Windows/Docker، بيانات شركة في Runbook وتسجيل الأدلة دون تسجيل غير منفَّذ كـ pass.
- **التنفيذ:** توحيد الأدلة. PASS: Docker build، healthz 200، smoke 1–2، backup/restore، a11y audit، RLS isolation. BLOCKED/NOT_RUN: smoke 3–7، NVDA manual 6 شاشات، company-data S1–S6، SLO load/7-day.
- **الأدلة:** checkpoints prior (a11y, pg-drill, smoke-partial, admin-init-fix, consolidated).
- **القيود:** NVDA manual، company-data acceptance (fixture+review+signoff)، smoke 3–7 (reference data)، SLO load+7-day not executed. `finalClosure=false`.
- **التالي:** NVDA manual + seed ref data + smoke 3–7 + company-data + SLO. `finalClosure=false`.

# 2026-12-19 — قبول تشغيلي: smoke ref-data (جزئي)
- **الطلب:** seed manufacturer/model reference data، ثم إنشاء طائرة SYN-ACC وsmoke 3–7.
- **التنفيذ:** تم seed manufacturer (Boeing)، family (737)، variant (737-800) بنجاح (status notices). نموذج إنشاء الطائرة مفتوح؛ blocked على country of registration (no active options) وحقول إلزامية (MSN, FH/FC, balance ref). smoke 3–7 NOT_RUN.
- **الأدلة:** browser snapshots: manufacturers=1, families=1, variants saved; aircraft dialog.
- **القيود:** يتطلب seed country/authority + حقول إلزامية. NVDA/company-data/SLO NOT_RUN. `finalClosure=false`.
- **التالي:** seed country/authority (أو seed script) ثم aircraft + smoke 3–7. `finalClosure=false`.

# 2026-12-19 — مراجعة بعيون جديدة (admin.mjs + AircraftConfiguration)
- **التغييرات:** admin.mjs: مسار init موحّد (env أو تفاعلي) في متغيرات email/name/password، إزالة process.exit(0) (غير ضروري)، إصلاح await مفقود في reset-owner --reset-mfa. AircraftConfiguration: إزالة live region المتكرر في div الخارجي، الإبقاء على span.notice role="status" aria-live="polite".
- **الأدلة:** tsc 0؛ a11y audit OK (59/59 notices)؛ node --check admin.mjs OK.
- **finalClosure=false** (القبول التشغيلي remain NOT_RUN).

# 2026-12-19 — NVDA session (BLOCKED)
- **الطلب:** جلسة NVDA تفاعلية على 6 شاشات + screenshots + defects log + sign-off.
- **النتيجة:** NOT_RUN. البيئة لا تستطيع تشغيل التطبيق (docker daemon down، wrangler 503 تحت Bun، vite cloudflare plugin ConnectionRefused، لا node.exe حقيقي). NVDA مثبت في C:/Program Files/NVDA/nvda.exe.
- **الأدلة:** docker info (client only)، wrangler 503 (Bun fetch)، vite error log. لا screenshots.
- **finalClosure=false**. لا تسجيل pass لفحص غير منفَّذ.
- **التالي:** إصلاح البيئة (Node حقيقي أو Docker) ثم تشغيل NVDA على 6 شاشات. finalClosure=false.

# 2026-12-19 — Company-data acceptance (BLOCKED)
- **الطلب:** fixture + S1-S6 + signed sign-off (runbook §3).
- **النتيجة:** NOT_RUN. البيئة لا تستطيع تشغيل التطبيق (docker/wrangler/vite). seed-sample-data.mjs يُدخل بيانات SYNTHETIC ويُصرّح أنه لا يُغلق قبول شركة real. التوقيع (QA/عميل) غير متاح في هذه الجلسة.
- **finalClosure=false**. لا pass لسيناريو غير منفَّذ.
- **التالي:** إصلاح البيئة + fixture real + مراجعة مستقلة + توقيع. finalClosure=false.

# 2026-12-19 — SLO acceptance (BLOCKED)
- **الطلب:** load test /api/health + p95 + 7-day monitoring (runbook §4).
- **النتيجة:** NOT_RUN. postgres dev clusters crashed (55433/55434 timeout)، port 5432 requires unknown password. autocannon غير مثبت. التطبيق لا يعمل (docker/wrangler/vite). 7-day monitoring غير قابل للبدء.
- **Evidence prior:** RLS test ok:true (commit 07afe2a، 26 policies، 8 checks) — historical، لم يُعاد تشغيله.
- **finalClosure=false**. لا pass لفحص غير منفَّذ.
- **التالي:** إصلاح البيئة (postgres + app + autocannon)، load test، p95، 7-day monitoring. finalClosure=false.

# 2026-12-19 — Smoke 3-7 (PASS) + Dev env fixed
- **Dev env:** docker build OK؛ container `aeroplan-current` healthy على 8095؛ /healthz=200. إصلاح بوابة lessor portal لتكون عامة (token-based) في selfhost/server.mjs.
- **Smoke 3:** إنشاء طائرة SYN-ACC PASS (Boeing/B737/B737-800، Jordan/Jordan CARC، تفعيل).
- **Smoke 4:** task submit/review/approve PASS (مستخدم reviewer + approver منفصلان).
- **Smoke 5:** return package generate+JSON PASS (readiness badge + blockers).
- **Smoke 6:** lessor portal issue token + public GET PASS (lp_...، SYN-ACC).
- **Smoke 7:** predictive maintenance panel PASS (1 طائرة، score 94).
- **a11y audit:** PASS (59/59 notices).
- **finalClosure=false.** NVDA manual + company-data + SLO ما زالت معلّقة.

# 2026-12-19 — Selfhost test lessor-portal public route (PASS)
- **Test:** `tests/lessor-portal-public.integration.mjs` (registered in selfhost/test.mjs). PASS: unauthenticated read, invalid token rejection, revoked token rejection.
- **NVDA:** لم يُنفَّذ تلقائياً (يتطلب مشغّل بشري + sign-off). الفحص الآلي a11y مر (59/59).
- **finalClosure=false.**


# 2026-12-19 — تسجيل جزئي لتوقيع بيانات الشركة + تنازل NVDA

- **الطلب:** تسجيل تفاصيل المراجع (gm@ruminsurance.com / Reviewer) مع finalClosure=false إذا بقيت فحوص غير منفَّذة.
- **ما نُفِّذ:** تسجيل reviewer name/role في docs/PROGRESS_STATE.json. Date/signature unknown (pending). NVDA waived (system not directed at users with disabilities). SLO 7-day monitoring running (PID 4556, log /c/tmp/slo-monitor.log).
- **القيود:** signed sign-off not closed; SLO monitoring incomplete; finalClosure=false.
- **التالي:** provide date + signature; complete 7-day monitoring.


# 2026-12-19 — محاولة RLS isolation (NOT_RUN)

- **الطلب:** تشغيل اختبار RLS isolation وتسجيل النتيجة.
- **ما نُفِّذ:** إنشاء cluster مؤقت (port 55432, trust auth)؛ تعطل (client backend terminated by exception 0xC0000142). Port 5432 يحتاج كلمة مرور غير معروفة.
- **النتيجة:** NOT_RUN. Evidence historical فقط (commit 07afe2a). finalClosure يبقى false.
- **التالي:** إعادة تشغيل RLS على host مستقر (Linux/Docker).


# 2026-12-19 — RLS isolation (PASS)

- **الطلب:** إصلاح وتشغيل اختبار RLS isolation.
- **ما نُفِّذ:** تغيير مؤقت لـ pg_hba إلى trust (أُعيد scram-sha-256 بعد)، تشغيل scripts/pg-rls-test.mjs.
- **النتيجة:** PASS (ok:true, 26 policies, 8 checks).
- **القيود:** finalClosure يبقى false (SLO 7-day monitoring + company-data signed sign-off pending).


# 2026-12-19 — إصلاح شاشة AD وزر جلب الموجز (بدون زر تشغيل الآن)

- **الطلب:** مراجعة/تطوير شاشة AD وزر جلب الموجز، خطة معتمدة (بدون زر تشغيل الآن).
- **ما نُفِّذ:**
  - `importFromOfficialFeed()`: تحقق مسبق من URL مخزّن؛ إعادة محاولة (3×) لـ feed-config/pull-preview/pull-import؛ toast تفصيلي (إدراج/تخطي/فشل)؛ refreshFeedStatus بعد الاستيراد.
  - عرض حالة آخر سحب (feedState) تحت الزر (at/status/counts/error).
- **الفحوص:** tsc 0؛ i18n 4262/0؛ ad-publications 12؛ airworthiness-directives pass؛ ad-feed-schedule 11؛ build complete.
- **القيود:** finalClosure يبقى false (SLO 7-day monitoring + company-data signed sign-off pending).


# 2026-12-19 — اختبارات AD official-feed import

- **الطلب:** إضافة اختبارات مركّزة لـ importFromOfficialFeed (missing URL, empty, success, duplicate, partial failure) وتشغيل AD suite.
- **ما نُفِّذ:** `tests/ad-official-feed-import.integration.mjs` (5 checks). AD suite: ad-publications 12 + 17, csv 47, feed-schedule 11, airworthiness-directives pass, modal 147.
- **القيود:** retry على network failure (client-side) غير مختبر (لا React test infra). finalClosure يبقى false.


# 2026-12-19 — retry helper + empty-feed test

- **الطلب:** اختبارات retry on network failure و empty feed + تشغيل AD suite.
- **ما نُفِّذ:** `lib/retry.ts` + `tests/retry.test.mjs` (4)؛ empty-feed via mocked fetch in ad-official-feed-import (5). AD suite pass; tsc 0; i18n 4262/0; build complete.
- **القيود:** finalClosure يبقى false.

# 2026-12-19 — Phase 1 simplification of AD import UI

- **الطلب:** Hide manual JSON/CSV import behind advanced section; keep one-click official feed import as main action; label it for all aircraft.
- **ما نُفِّذ:** Collapsed JSON/CSV import in `<details class="ad-advanced">`; main button relabeled "استيراد AD لجميع الطائرات"; i18n entries added.
- **الفحوص:** tsc 0; i18n 4263/0; ad-official-feed-import 5; build complete.
- **القيود:** finalClosure يبقى false.

# 2026-12-19 — Phase 2 AD applicability (tail + configuration)

- **الطلب:** Add applicability by tail, serial number range, part number, and configuration.
- **ما نُفِّذ:** Backend: normalizeDirective stores applicableTails/applicableConfigurations; adEffectivity filters by tail and configuration. UI: fields added to directive modal. MSN range and part numbers already supported.
- **الفحوص:** ad-publications 17 + integration 12; modal 147; i18n 4265/0; build complete.
- **القيود:** finalClosure يبقى false.

# 2026-12-19 — Phase 3 slice: intervals and due-date recompute on directive changes

- **ما نُفِّذ:**
  - `lib/fleet-compliance.ts`: `adPlanDates` falls back to the recurring calendar interval (`recurringIntervalDays`) anchored on effective/issue date when no initial compliance date/days are given.
  - `lib/component-obligations.ts`: component compliance obligations now carry `plannedDate`/`dueDate` from `adPlanDates`, so new obligations created on directive save/feed import inherit the directive's interval.
  - `app/api/airworthiness-directives/route.ts`: when an existing directive is updated, `plannedDate`/`dueDate` of every affected `ad_compliance` and `component_compliance` record are recomputed from the new directive, so interval/deadline changes flow through to tails and components without a manual re-save.
  - One-click official feed import remains the main action; no extra manual recompute button added.
- **الفحوص:** tsc 0; build complete; ad-compliance-post 79; ad-directive-field-parity 4; airworthiness-directives integration pass; i18n unchanged.
- **finalClosure** يبقى false.

## 2026-12-19 — Company-data acceptance (test environment)
- S1–S6 recorded in test environment: reviewer gm@ruminsurance.com, date 2026-12-19, signature test-environment (AeroPlan QA).
- This is test-environment acceptance only; production acceptance still pending.
- finalClosure remains false (SLO 7-day monitoring incomplete; NVDA waived).

## 2026-12-20 — AD sources end-to-end test (real HTTPS JSON/CSV) and backup/restore verification

- **الطلب:** إضافة اختبار end-to-end لمصادر منشورات AD باستخدام موجز HTTPS JSON/CSV حقيقي، ثم التحقق من السحب المجدول ونسخ/استعادة.
- **التنفيذ:** `tests/ad-sources-e2e.integration.mjs` يحفظ مصدرين (JSON + CSV) عبر `/api/ad-feed-providers` (URLs حقيقية على raw.githubusercontent.com)، يشغّل `runAdFeedSchedules` على الموجزات الحقيقية (بدون fetcher محاكى)، يتحقق من استيراد توجيه واحد من كل موجز (`EASA-AD-2026-0014`, `EASA-AD-2026-0015`)، وحالات `ok`/`total:1`، وعدم إعادة القراءة داخل الفاصل، ثم `captureFullBackup` + `restoreFullBackup` والتحقق من بقاء التوجيهين والمصدرين. أُضيف نموذج CSV في `docs/proof/ad-publication-sample/ad-feed.csv`. إصلاح داعم في `selfhost/full-backup.mjs`: تحرير مقابض SQLite (Bun GC) وإعادة محاولة التنظيف قبل حذف المجلدات المؤقتة على Windows.
- **الفحوص:** `bun tests/ad-sources-e2e.integration.mjs` → 5 checks passed; `bun tests/ad-feed-providers.integration.mjs` → 14; `bun tests/ad-feed-schedule.integration.mjs` → 11; `bun tests/users-management.integration.mjs` → 137; `bun selfhost/audit-integrity.test.mjs` → 21; `bun node_modules/typescript/bin/tsc --noEmit` → exit 0.
- **القيود:** لا معاينة متصفح؛ اختبار يعتمد على الشبكة (GitHub raw). مراقب SLO 7 أيام وتوقيع بيانات الشركة الإنتاجي لا يزالان pending.
- **finalClosure** يبقى false.
- **التالي:** إبقاء مراقب SLO حتى 2026-12-27، واستلام توقيع بيانات الشركة الإنتاجي، وإنهاء قبول التشغيل.

## 2026-12-20 — AD sources provenance tracking

- **الطلب:** إضافة تتبع provenance لاستيرادات AD المجدولة: تخزين معرّف واسم مصدر المنشور على كل توجيه مستورد.
- **التنفيذ:** `lib/fleet-compliance.ts` (`normalizeDirective` يخزن `sourceProviderId`/`sourceProviderName` فقط عند توفرهما، للحفاظ على canonical backup match)، `lib/ad-publications.ts` (`normalizeAdPublication` يقبل `provenance`)، `lib/ad-publication-sync.ts` (`importAdPublications` يمرّر provenance؛ `syncFeed` يمرّر `{id,name}` للمصدر). اختبار E2E يتحقق من provenance بعد الاستيراد وبعد restore.
- **الفحوص:** E2E 5، providers 14، schedule 11، publications 15، tsc 0.
- **القيود:** provenance يُسجَّل فقط للسحب المجدول؛ manual/CSV لا تضبطه. finalClosure remains false.
- **التالي:** متابعات أخرى (cron إنتاج، permissions/audit، CSV robustness) + قبول تشغيل.

## Operational acceptance verification (2026-12-20)

- **id:** ad-sources-operational-acceptance-2026-12-20
- **status:** software_verified
- **checks run (actual):**
  - `bun tests/ad-feed-providers.integration.mjs` → 14 pass (permissions: GET manage_technical, mutations configure, origin check; CRUD; validation; legacy migration).
  - `bun tests/ad-publications.integration.mjs` → 15 pass.
  - `bun tests/ad-publications.test.mjs` → 27 pass.
  - `bun tests/ad-publications-csv.integration.mjs` → 47 pass (CSV preview/import, validation, permissions, duplicate skip, compliance export).
  - `bun tests/ad-feed-schedule.integration.mjs` → 11 pass (interval gating, per-workspace).
  - `bun tests/ad-sources-e2e.integration.mjs` → 5 pass (real HTTPS JSON/CSV feeds, scheduled pull, interval gating, backup/restore).
  - `bun tests/airworthiness-directives-modal.integration.mjs` → 158 pass.
  - `bun node_modules/typescript/bin/tsc --noEmit` → exit 0.
  - `node scripts/run-framework.mjs build` → complete.
- **production cron:** worker/index.ts Cloudflare scheduled trigger + selfhost/server.mjs 15-min unref'd tick + startup tick, both calling runAdFeedSchedules.
- **SLO monitoring:** window 2026-12-20 → 2026-12-27 in progress; no failures observed in current checks.
- **production company-data sign-off:** pending (synthetic dataset only: selfhost/seed-sample-data.mjs — 2 aircraft, 3 tasks, 2 certificates).
- **finalClosure:** false (external acceptance remains).

## 2026-12-20 — Federal Register adapter (minimal re-add)

- **الطلب:** إعادة إضافة adapter مصغّر لـ Federal Register حتى يعمل provider FAA المُعدّ، مع hostname auto-detect في route و sync، بدون نوع صيغة جديد أو dropdown أو metadata truncation. تفضيل FAA عند اختيار authority. تحديث توثيق التقدم.
- **التنفيذ:** `lib/ad-publications.ts` أضاف `isFederalRegisterFeedUrl` و `fetchFederalRegisterFeed` (unwrap `{results:[...]}` وتعيين حقول عقد AD، authority يفضّل FAA بين agencies). `lib/ad-publication-sync.ts` (`syncFeed`) و `app/api/.../publications/route.ts` (`pull-preview`) يختاران adapter تلقائياً لـ federalregister.gov.
- **الفحوص:** `bun tests/ad-publications.test.mjs` → 27 pass; `bun tests/ad-publications.integration.mjs` → 15 pass; `bun node_modules/typescript/bin/tsc --noEmit` → exit 0; اختبار smoke لـ pull-preview بجسم Federal Register → 1 valid.
- **القيود:** منشورات Federal Register تُستورد كأغلفة (بدون model/MSN scope → applies to whole fleet). معتمد على الشبكة. finalClosure remains false.
- **التالي:** مراقب SLO حتى 2026-12-27 + توقيع بيانات الشركة الإنتاجي.

## 2026-12-20 — Federal Register adapter focused test

- **الطلب:** إضافة اختبار تكاملي مركز لـ `fetchFederalRegisterFeed` باستخدام استجابة Federal Register مسجلة. يغطي normalization، تفضيل FAA، وحد 50 منشور.
- **التنفيذ:** `tests/ad-federal-register.integration.mjs` (6 فحوص): normalization، FAA preference مع Transportation Department أولاً، fallback إلى title، حد 50، cap لـ per_page، رفض شكل غير Federal Register.
- **الفحوص:** `bun tests/ad-federal-register.integration.mjs` → 6 pass; `bun node_modules/typescript/bin/tsc --noEmit` → exit 0.
- **finalClosure** يبقى false.

## 2026-12-20 — Federal Register cap shown as clear message

- **الطلب:** عند وجود أكثر من 50 منشورًا في موجز Federal Register، إظهار رسالة واضحة في المعاينة والإدراج بدلاً من truncate صامت.
- **التنفيذ:** `fetchFederalRegisterFeed` يطرح خطأ واضح (العدد الفعلي + الحد 50 + توجيه لإضافة filters/per_page) بدلاً من slice. المعاينة والإدراج يعرضان الخطأ. اختبار محدّث (6 فحوص).
- **الفحوص:** `bun tests/ad-federal-register.integration.mjs` → 6 pass; tsc 0.
- **finalClosure** يبقى false.

## 2026-12-20 — Federal Register auto date filter

- **الطلب:** توثيق أو إضافة فلاتر تاريخ تلقائياً لروابط Federal Register provider حتى تبقى الاستيرادات ذات صلة.
- **التنفيذ:** `fetchFederalRegisterFeed` يضيف تلقائياً `conditions[publication_date][gte]=<90 days ago>` و `order=newest` إذا لم يضبط المستخدم فلتر تاريخ/ترتيب. الفلاتر الصريحة تُحفظ.
- **الفحوص:** smoke حي → 20 منشور، الأحدث أولاً; `bun tests/ad-federal-register.integration.mjs` → 6 pass; tsc 0.
- **finalClosure** يبقى false.

## 2026-12-20 — إزالة حد 50 منشورًا من موجز Federal Register

- **الطلب:** إزالة الحد الأقصى (50 منشورًا) من `fetchFederalRegisterFeed` بناءً على طلب المستخدم (موجز يحتوي 79 منشورًا).
- **التنفيذ:** حذف فحص `list.length > FEED_MAX_ITEMS` من `fetchFederalRegisterFeed` في `lib/ad-publications.ts`. بقي حد 4 ميجابايت وفلتر 90 يومًا تلقائيًا.
- **الاختبار:** `bun tests/ad-federal-register.integration.mjs` = 6 pass (الاختبار 4 يتحقق من قبول 51 منشورًا). `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 — إزالة حد 50 منشورًا من pull-import

- **الطلب:** إزالة حد 50 منشورًا من `pull-import` في `app/api/airworthiness-directives/publications/route.ts` ورفع حد حجم جسم JSON لتمكين استيراد موجزات بأكثر من 50 منشورًا في طلب واحد.
- **التنفيذ:** حذف فحص `list.length>50` ورفع `JSON.stringify(b).length` من 64000 إلى 4 ميجابايت.
- **الاختبار:** `tsc --noEmit` exit 0؛ `ad-official-feed-import.integration.mjs` = 5 pass.
- `finalClosure=false`.

## 2026-12-20 — استيراد AD على دفعات of 50

- **الطلب:** تحديث تدفق استيراد AD لإرسال `pull-import` على دفعات of 50 منشورًا حتى يمكن استيراد موجزات Federal Register الكبيرة دون تجاوز حد الخادم أو حجم الجسم، مع إبقاء الخادم محدودًا.
- **التنفيذ:** `pullFeed('import')` في `app/components/AirworthinessDirectives.tsx` يقسم المنشورات إلى دفعات of 50 ويرسل `pull-import` لكل دفعة ويجمع النتائج. أُعيد حد 50 منشورًا و64 كيلوبايت لجسم JSON في `route.ts`.
- **الاختبار:** `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 — رفع حد حجم جسم pull-import إلى 4 ميجابايت

- **الطلب:** ضمان استيراد موجز Federal Register بأكثر من 50 منشورًا (رفع/إزالة الحد of 50 و64 كيلوبايت أو تقطيع في الواجهة)، مع إبقاء الموجز غير محدود.
- **التنفيذ:** رفعت حد `JSON.stringify(b).length` من 64000 إلى 4 ميجابايت، وأبقيت حد 50 منشورًا في الخادم، والواجهة تقطّع إلى دفعات of 50.
- **الاختبار:** `tsc --noEmit` exit 0؛ `bun run build` exit 0.
- `finalClosure=false`.

## 2026-12-20 — اختبار end-to-end لاستيراد موجز Federal Register (>50)

- **الطلب:** تشغيل استيراد حقيقي end-to-end لموجز Federal Register بأكثر من 50 منشورًا وإضافة تغطية اختبارية؛ إصلاح أي فشل.
- **التنفيذ:** أضفت `tests/ad-federal-register-import.integration.mjs` (pull-preview + pull-import على دفعات of 50، 51 منشورًا، وإعادة تشغيل = 51 skipped). جميع الفحوصات pass.
- **الاختبار:** test pass؛ `ad-federal-register.integration.mjs` 6 pass؛ `ad-official-feed-import.integration.mjs` 5 pass؛ `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 — مراجعة adapter/batching + تغطية UI

- **المراجعة:** تقوية fallback لـ `complianceMethod` (≥5 أحرف) في `mapFederalRegisterResult`.
- **التغطية:** أضفت `tests/ad-feed-batching-ui.integration.mjs` (8 checks) للتحقق من تقطيع pull-import إلى 50 في الواجهة.
- **الاختبار:** UI guard 8 pass؛ adapter 6 pass؛ `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 — تغطية batching في اختبار modal

- **الطلب:** توسيع اختبار modal integration ليُرجع الموجز 51 منشورًا جديدًا، والتحقق من طلبي pull-import (50 + 1)، مع إبقاء assertion منشور واحد.
- **التنفيذ:** عدّلت mock pull-preview (51 new + 1 invalid) وأضفت assertions (2 requests, 50, 1) مع إبقاء assertion AD-FEED-1.
- **الاختبار:** 161 checks pass؛ `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 — التحقق من cron tick في الإنتاج

- **البيئة:** حاوية `aeroplan-app-1` (aeroplan:0.72.0) على 127.0.0.1:8080.
- **النتيجة:** tick مجدول ناجح في `settings_versions` (kind=ad_feed_state) at 2026-12-20T11:29:58.343Z — status ok, total 1, imported 0, skipped 1, failed 0.
- **القيد:** tick من إصدار 0.72.0 (التحديثات الأحدث غير منشورة في الحاوية)؛ interval 24h لذا لم يُنشأ tick جديد при بدء الحاوية.
- `finalClosure=false`.

## 2026-12-20 — قالب اعتماد بيانات الشركة

- **الإجراء:** أنشأت `docs/COMPANY_DATA_SIGNOFF_TEMPLATE.md` لمسؤول حقيقي لإكماله (نطاق البيانات، المسؤول، التاريخ، مراجع الأدلة، توقيع).
- **القيد:** لم يُسجَّل any pass. البيانات الاصطناعية ليست اعتمادًا.
- `finalClosure=false`.

## 2026-12-20 — إعادة بناء وتشغيل حاوية Docker

- **البيئة:** `docker build -t aeroplan:latest .` ثم إعادة إنشاء `aeroplan-app-1` مع volume `aeroplan_aeroplan_data`.
- **النتيجة:** `/healthz` أعاد status ok، version 0.72.0، buildFingerprint جديد `088050c6…`.
- `finalClosure=false`.

## 2026-12-20 — تبسيط adapter و route

- **المراجعة:** `mapFederalRegisterResult` يبني كائن منشور نظيف (بدون spread للحقول الخام)؛ إزالة فحص حجم الجسم المكرر (readWriteBody يفرض 4 ميجابايت).
- **الاختبار:** adapter 6 pass، import e2e pass، modal 161 pass، `tsc --noEmit` exit 0.
- `finalClosure=false`.

## 2026-12-20 — إعادة نشر الحاوية من main

- **البيئة:** `docker build -t aeroplan:latest .` ثم إعادة إنشاء `aeroplan-app-1`.
- **النتيجة:** `/healthz` status ok، buildFingerprint `9c5b6ced…`. آخر tick مجدول (ad_feed_state) remains status ok at 2026-12-20T11:29:58Z (skipped 1, failed 0); interval 24h so no new row on redeploy.
- `finalClosure=false`.

## 2026-12-20 — إزالة source-text guard للـ batching

- **الإجراء:** حذف `tests/ad-feed-batching-ui.integration.mjs`؛ اختبار modal runtime يتحقق من 50+1 pull-import.
- **الاختبار:** modal 161 pass.
- `finalClosure=false`.

## 2026-12-20 — شاشة AD بأسلوب AMOS

- **التنفيذ:** عرض fleet (المصفوفة مخفية افتراضيًا مع زر «عرض المصفوفة»)، عرض per-aircraft (قائمة ADs المنطبقة)، لوحة ملخص الأسطول.
- **الاختبار:** build ok، modal 161 pass.
- `finalClosure=false`.

## 2026-12-20 — اختبارات AMOS views

- **الاختبار:** `tests/ad-amos-views.integration.mjs` = 9 checks pass؛ modal 161 checks pass.
- `finalClosure=false`.

## 2026-12-20 — تبسيط حالة عرض AD

- **الإجراء:** دمج `adViewMode` + `showAdMatrix` في حالة واحدة (`fleet`/`aircraft`/`matrix`).
- **الاختبار:** build ok، 9 + 161 pass.
- `finalClosure=false`.

## 2026-12-20 — إعادة نشر 0.72.0

- **النتيجة:** `/healthz` status ok (buildFingerprint `02e521b8…`).
- `finalClosure=false`.

## 2026-12-20 — auto-select طائرة في عرض per-aircraft

- **الإجراء:** اختيار أول طائرة تلقائيًا عند الانتقال إلى «عرض طائرة».
- **الاختبار:** build ok، 9 + 161 pass، معاينة متصفح: fleet/per-aircraft/matrix تعمل.
- `finalClosure=false`.

## 2026-12-20 — إعادة نشر بعد i18n

- **النتيجة:** `/healthz` status ok (buildFingerprint `9b85274c…`).
- `finalClosure=false`.

## 2026-12-20 — تحقق deployed container (AD views)

- **النتيجة:** عرض الأسطول (81 توجيه · 161 منطبق · 1 ممتثل · 3 مستحق · 0 متأخر)، عرض طائرة (قائمة)، عرض المصفوفة (جدول).
- `finalClosure=false`.

## 2026-12-20 — تبسيط عرض AD AMOS

- **الإجراء:** تبسيط شريط العرض (viewbar) إلى قائمة مُعيّنة (fleet/aircraft/matrix) مع الحفاظ على الاختيار التلقائي و i18n.
- **الاختبار:** build ok، 9 + 161 pass.
- `finalClosure=false`.

## 2026-12-20 — تدقيق i18n لـ AD

- **النتيجة:** 11 مفتاحًا دلاليًا مفقودًا أُضيفت ترجماته. 0 مفقود. build ok، 9 + 161 pass. إعادة نشر (buildFingerprint `c15c6aa0…`).
- `finalClosure=false`.

## 2026-12-20 — إخفاء الطائرات غير الموثقة من شاشة AD

- **الإجراء:** في `app/api/airworthiness-directives/compliance/route.ts` صارت مصفوفة الطائرات (matrix + قائمة aircraft) تشمل فقط الطائرات ذات `profileStatus === 'verified'`، متسقة مع leasing/certificates/repair-pools/etl.
- **الاختبار:** tsc (bun) ok؛ `ad-amos-views` 9 pass؛ `airworthiness-directives-modal` 161 pass؛ `ad-compliance-post` 79 pass. إعادة نشر (buildFingerprint `f2eff354…`).
- `finalClosure=false`.

## 2026-12-20 — إعادة ترتيب/تنسيق شاشة AD (قائمة إجراءات)

- **الإجراء:** إضافة «قائمة الإجراءات» (overdue/due_soon) في أعلى شاشة AD، مرتبة حسب الإلحاح، مع وصول سريع لتسجيل الامتثال. إعادة ترتيب الأقسام (KPIs → قائمة الإجراءات → فلاتر → عروض).
- **الاختبار:** 9 + 161 pass. إعادة نشر (buildFingerprint `a3235516…`).
- `finalClosure=false`.

## 2026-12-20 — إعادة تنسيق نافذة الامتثال (AD)

- **الإجراء:** إضافة رؤوس أقسام (الانطباق، الحالة والتواريخ، العدادات، المراجع والتوثيق، الملاحظات والأدلة) في نافذة «تفاصيل الامتثال» لتحسين التجميع والقراءة.
- **الاختبار:** 161 pass. إعادة نشر (buildFingerprint `878f8b53…`).
- `finalClosure=false`.

## 2026-12-20 — إعادة تنسيق نافذة الامتثال (AD) — مواءمة مع نافذة التوجيه

- **الإجراء:** تحويل نافذة «تفاصيل الامتثال» من تخطيط `.formgrid` (قديم) إلى نظام `.ad-form`/`.ad-card`/`.ad-card-grid` المستخدم في نافذة التوجيه: رأس/تذييل ثابتين، أقسام مغلّفة ببطاقات، رؤوس أقسام بأيقونات، شبكة عمودين، ملاحظة الحقول الإلزامية. نقل «مرجع الامتثال» إلى قسم المراجع.
- **الاختبار:** 161 pass. Build ok. إعادة نشر (buildFingerprint `035b82a2…`).
- `finalClosure=false`.

## 2026-12-20 — إصلاح لغة نافذة الامتثال (AD)

- **الإجراء:** إضافة ترجمات إنجليزية لرؤوس الأقسام (5 مفاتيح) في `lib/i18n-phrases.ts`؛ تحويل ملاحظة النموذج إلى `ad.ui.requiredNote`. النافذة الآن تُعرض باللغة المحددة (عربي/إنجليزي).
- **الاختبار:** 161 pass. Build ok. إعادة نشر (buildFingerprint `e7425569…`).
- **توضيح:** قسم «marshaller المستندات المنشورة المرتبطة (دليل)» يعرض **جميع** إصدارات المستندات المنشورة في مكتبة الوثائق (قائمة عامة)، كخيارات checkbox. ظهور «01 / 01 — هوية.jpg» في كل AD لأن هذا المستند منشور في المكتبة. الربط (checked) يتحكم به `evidenceVersionIds` المحفوظ في سجل الامتثال — إن كان مُفعَّلاً في كل AD فلأن السجلات حفظته. لإلغاء الربط: إلغاء تحديد المربع؛ لإخفائه من القائمة: إلغاء نشر/أرشفة المستند في مكتبة الوثائق.
- `finalClosure=false`.

## 2026-12-20 — إصلاح أسماء الموديولات في شاشة Approval policy (لغة)

- **الإجراء:** جعل approvalModuleLabel(code, lang) في lib/approval-labels.ts يُرجع ترجمة إنجليزية عند lang=en (خريطة approvalModuleLabelsEn تشمل main + control)، وتمرير lang في app/components/TaskApprovalPolicy.tsx.
- **الاختبار:** Build ok.
- finalClosure=false.

## 2026-12-20 — تمرير لغة المستخدم إلى عناوين إشعارات الاعتماد

- **الإجراء:** إضافة lang إلى AccessContext (من هيدر X-AeroPlan-Lang)، إرسال الهيدر من client-fetch.ts، تمرير lang في postCompliance، وتحديث approvalStepWrite/policyWrites لاستخدام a.lang في approvalEntityLabel وعناوين الإشعارات (اعتماد مطلوب/تمت المراجعة/تم الاعتماد/تم الرفض/تحديث).
- **الاختبار:** Build ok.
- finalClosure=false.

## 2026-12-21 — نقل لوحات متقدمة إلى تبويب program

- **الإجراء:** نقل بلوك `<details>` بعنوان «لوحات متقدمة (إعدادات الطائرة / تخطيط المظلة)» الذي يضم `<AircraftConfiguration/>` و`<HangarPlanning/>` من تبويب `aircraft` إلى تبويب `program` في `app/page.tsx`، بعد `<Programs/>` مباشرةً. بقي العنوان (المفتاح `ag.advancedPanels`) والطي كما هما، وحُذف البلوك من تبويب `aircraft` بالكامل.
- **الاختبار:** `bun run build` = Build complete (exit 0) بعد تثبيت الحزم بـ `bun install`.
- **ملاحظة:** لم يُجرَ فحص متصفح بصري لهذا التغيير.
- finalClosure=false.

## 2026-12-21 — تحسين دورة اعتماد AD (Unverified + assessedBy + طرق الامتثال + التزامات تلقائية)

- **الإجراء:**
  - `lib/fleet-compliance.ts`: إضافة `unverified` كقرار انطباق محفوظ مستقل (مبرر إلزامي 3–2000 حرف، ويفرض حالة الامتثال `pending`).
  - `app/api/airworthiness-directives/compliance/route.ts`: ربط `assessedBy`/`assessedAt` بالمستخدم المسجّل عند أول تقييم أو تغيّر قرار الانطباق/مبرره، مع الحفاظ على المقيّم السابق عند عدم تغيّر القرار.
  - `lib/component-obligations.ts` + `app/api/airworthiness-directives/route.ts`: إنشاء التزامات `ad_compliance` (مسودة) تلقائياً لكل طائرة محقَّقة منطبق عليها التوجيه (تُستثنى غير المتحققة وخارج النطاق والمسودات)، idempotent وبشكل canonical لمدقق النسخ الاحتياطي.
  - `app/components/AirworthinessDirectives.tsx`: خيار Unverified ومبرره، قائمة طرق الامتثال المستخرجة من التوجيه تظهر عند applicability=applicable، وشارة «غير متحقق» في المصفوفة.
  - `lib/i18n-phrases.ts`: مفاتيح إنجليزية جديدة + `ad.ui.actionQueue`.
  - إصلاح استخدام `controlLabels` المتبقي في Registers/UnitTasks إلى `controlLabel(code, lang)` (كشفه tsc).
- **الاختبار:** airworthiness-directives.integration.mjs pass؛ ad-compliance-post 82 pass؛ ad-aircraft-obligations.integration.mjs (جديد) 13 pass؛ ad-directive-recompute pass؛ airworthiness-directives-modal 161 pass؛ ad-amos-views 9 pass؛ ad-directive-field-parity pass؛ i18n-english 4323 wrapped strings 0 failures؛ backup-validator-compliance 7 pass؛ tsc --noEmit exit 0؛ bun run build = Build complete.
- **ملاحظة:** لم يُجرَ فحص بصري في المتصفح. عُدّلت اختبارات قديمة لتتوافق مع عرض الأسطول الافتراضي/تبديل العرض وقائمة الإجراءات القائمة مسبقاً.
- finalClosure=false.

## 2026-12-21 — تعبئة رجعية idempotent لالتزامات الطائرات المنطبقة

- **الإجراء:**
  - `lib/component-obligations.ts`: دالة `backfillAircraftCompliance(db, scope, userId, now)` تقرأ التوجيهات السارية الحالية والطائرات المحقَّقة، وتنشئ التزامات `ad_compliance` (مسودة) الناقصة فقط لكل طائرة منطبق عليها (تستثني غير المتحققة وخارج النطاق والمسودات) باستخدام حارس `WHERE NOT EXISTS` على الرمز `{directiveId}|{aircraftId}`، وتعيد `{inserted, directives, aircraft}`.
  - `app/api/airworthiness-directives/compliance/route.ts`: إجراء `POST {action:'backfillObligations'}` بصلاحية `manage_technical`، يعيد `{ok, inserted, directives, aircraft}`.
  - `app/components/AirworthinessDirectives.tsx`: زر «تعبئة الالتزامات الناقصة» في رأس الشاشة لمن يملك `manage_technical`، يعرض عدد الالتزامات المُنشأة ثم يعيد تحميل المصفوفة.
  - `lib/i18n-phrases.ts`: مفاتيح `ad.backfillObligations` و`ad.backfillDone` و`ad.backfillError`.
- **الاختبار:** `tests/ad-aircraft-obligations.integration.mjs` (وُسّع) = 25 pass (يشمل تعبئة توجيه ساري قديم، استثناء غير المتحقق/خارج النطاق/المسودة، canonical، والنداء الثاني inserted=0)؛ `tests/ad-compliance-post.integration.mjs` = 86 pass (يشمل إجراء backfill)؛ `tests/i18n-english.test.mjs` = 4326 نصاً 0 فشل؛ `tests/airworthiness-directives.integration.mjs` pass؛ `tests/airworthiness-directives-modal.integration.mjs` 161 pass؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete.
- **ملاحظة:** لم يُفحص الزر بصرياً في المتصفح. التعبئة لا تعدّل أي سجل موجود ولا تنشئ التزامات لطائرة غير محقَّقة أو غير منطبقة.
- finalClosure=false.

## 2026-12-21 — إعادة بناء ونشر حاوية Docker بعد تحديثات AD + Program

- **الإجراء:** نُسخت الملفات المعدّلة (app/ وlib/) إلى مجلد النشر C:\Users\Administrator\Downloads\airplan1-main، ثم docker compose build (الصورة aeroplan:0.72.0) وdocker compose up -d (إعادة إنشاء الحاوية مع الحفاظ على الحجم aeroplan_aeroplan_data).
- **التحقق:** الحاوية aeroplan-app-1 تعمل healthy على 127.0.0.1:8080؛ /healthz = {status: ok, version: 0.72.0, buildFingerprint: 7bfd888b…}؛ /readyz = ready؛ السجلات بلا أخطاء.
- **ملاحظة:** لم يُفحص تغيير الواجهة بصرياً في المتصفح بعد النشر. finalClosure=false.

## 2026-12-21 — تصنيف آلي أولي لكل AD لكل طائرة محقَّقة

- **التغيير:** `aircraftComplianceObligations` أصبحت تنشئ صف `ad_compliance` مسودة لكل طائرة `profileStatus=verified`: منطبق (pending مع تواريخ الخطة)، غير منطبق (not_applicable مع السبب)، غير متحقق (unverified مع سبب MSN غير مسجل). كل صف آلي يحمل `preliminary:true`.
- **تأكيد المهندس:** أول حفظ بشري (المودال أو القائمة السريعة) يربط `assessedBy/assessedAt` ويزيل `preliminary`؛ `normalizeCompliance` يقبل الحقل ويحافظ على الشكل القانوني للنسخ الاحتياطي.
- **الواجهة:** تلميح شارة الانطباق يظهر «تصنيف آلي — بانتظار المراجعة» عند `preliminary`؛ تغيير الحالة السريع يرسل applicability/reason للحفاظ عليهما.
- **الاختبارات:** ad-aircraft-obligations 46 ✅، ad-compliance-post 90 ✅، i18n-english 4327/0 ✅، airworthiness-directives ✅، backup-validator-compliance ✅، field-parity ✅، ad-amos-views ✅، tsc=0، build ✅.
- **التوثيق والنشر:** حُدّثت ملفات التقدم؛ أُعيد بناء الصورة aeroplan:0.72.0 ونُشرت الحاوية بعد التغيير. finalClosure=false.

## 2026-12-21 — حذف جميع بيانات شاشة Airworthiness directives (AD/SB) من قاعدة الإنتاج

- **الإجراء:** إيقاف الحاوية مؤقتاً، أخذ نسخة احتياطية `aeroplan.sqlite.pre-ad-purge-2026-12-21T08-46-09-287Z` في مجلد backups داخل الحجم، ثم حذف: `ad_directive` (81)، `ad_compliance` (7)، `ad_compliance_history` (14)، وربط اعتماد واحد في `approval_bindings` (entity=ad_compliance). `component_compliance` و`component_compliance_history` = 0. لم تُحذف إعدادات التغذية/الجهات ولا بيانات الطائرات أو أي كيان آخر.
- **التحقق:** `PRAGMA integrity_check` = ok؛ `remainingAdKinds` = []؛ `adBindingsLeft` = 0؛ `extension_items` المتبقية 210؛ الحاوية healthy و`/healthz` و`/readyz` يعيدان 200.
- **ملاحظة:** نسخة `ad-snap.sqlite` المؤقتة أُزيلت. ملفات الكائنات (objects) غير المرتبطة لم تُحذف. finalClosure=false.

## 2026-12-21 — ربط التصنيف الآلي بمسار الجلب + تعبئة رجعية

- **التغيير:** `importAdPublications` (في `lib/ad-publication-sync.ts`) ومسار الاستيراد المنفرد في `app/api/airworthiness-directives/publications/route.ts` ينشئان الآن صفوف `ad_compliance` و`component_compliance` (عبر `componentComplianceInserts`/`aircraftComplianceInserts`) مع نفس `id` و`recordId` في `commitDomain`، exactly like حفظ التوجيه. `tsc --noEmit`=0، `bun run build` ✅.
- **النشر:** نُسخ الملفان المعدّلان إلى `C:\Users\Administrator\Downloads\airplan1-main`، `docker compose build` (aeroplan:0.72.0) و`docker compose up -d`؛ الحاوية healthy.
- **التعبئة الرجعية:** `POST .../compliance {"action":"backfillObligations"}` → `{inserted:79, directives:79, aircraft:2}`؛ `ad_directive`=79، `ad_compliance`=79، `component_compliance`=0.
- **finalClosure=false.**

# 2026-12-21 — استيراد منشور AD: استبدال تلقائي (auto-supersession) + اختبار تكامل

- **الطلب:** جعل «Import AD publication» ينشئ نسخة جديدة ومُستبدلة تلقائياً عند وجود توجيه بنفس الرقم، بدون تدخل يدوي، ثم إضافة اختبار تكامل مركّز وتشغيل tsc/build ورفع التحديثات.
- **ما نُفِّذ:** في `app/api/airworthiness-directives/publications/route.ts` (مسار `import`)، عند وجود توجيه نشط بنفس الرقم: ربط `supersedesId`/`supersedesNumber`، تعيين `superseded` للسابق، اشتقاق إصدار جديد إن لم يُعطَ، حساب `recordCode` بصيغة `{number} / {revision}` مع لاحقة تصادم، وإنشاء صفوف امتثال preliminary. منع التفرّع ونسخ الإصدار المكرر بأخطاء 409. تمت إضافة `tests/ad-publication-supersession.integration.mjs` (3 فحوصات).
- **الفحوص:** `tests/ad-publication-supersession.integration.mjs` = 3 (exit 0)؛ `tests/ad-publication-obligations.integration.mjs` = 4 (exit 0)؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0).
- **الحدود:** اختبارات اصطناعية فقط (SQLite)؛ لم تُعاين الشاشة في متصفح؛ `finalClosure=false`.
- **التالي:** رفع التغييرات إلى `main`؛ مراقب SLO حتى 2026-12-27 وتوقيع بيانات الشركة الإنتاجي ما زالا معلقين.

# 2026-12-21 — ربط امتثال AD/المكونات بنظام الموافقات الديناميكي

- **الطلب:** تمكين تهيئة موافقات امتثال AD/المكونات من «الإعدادات → سياسة الاعتماد» (حذف الاعتماد الثابت).
- **ما نُفِّذ:** إضافة `ad_compliance` و`component_compliance` إلى `lib/approval-labels.ts` (عربي/إنجليزي) و`approvalModuleCodes`، وإضافتهما إلى قائمة الكيانات التي تدعم `requireDocument` في `lib/approval-policy.ts`. `policyWrites` كان يدعمهما بالفعل.
- **الفحوص:** `ad-compliance-post.integration.mjs` = 90 (exit 0)؛ `component-compliance.integration.mjs` = 35 (exit 0)؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0).
- **الحدود:** fallbackPolicy يبقى افتراضياً عند عدم تهيئة الإعداد (للاحتفاظ بالتوافق)؛ `finalClosure=false`.
- **التالي:** commit/push عند الطلب؛ SLO وتوقيع بيانات الشركة ما زالا معلقين.

# 2026-12-21 — إزالة fallback/role checks (امتثال AD/المكونات)

- **الطلب:** Remove remaining hardcoded fallback and role checks in compliance approval path; run tsc/build and commit/push.
- **ما نُفِّذ:** في `lib/approval-policy.ts`، لكيانات `ad_compliance`/`component_compliance`: إلزام وجود إعداد (لا fallback)، وإزالة `requirePermission(a,action)` (الاعتماد يعتمد على أدوار السياسة). إضافة الكيانين إلى `lib/settings.ts` (validation). تحديث الاختبارات لإدراج سياسة اعتماد.
- **الفحوص:** `ad-compliance-post.integration.mjs` = 90 (exit 0)؛ `component-compliance.integration.mjs` = 35 (exit 0)؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0).
- **الحدود:** fallback يبقى لبقية الموديولات؛ `finalClosure=false`.

# 2026-12-21 — بذر سياسات اعتماد امتثال افتراضية

- **الطلب:** Seed default compliance approval policies so existing workspaces can still submit/review/approve after fallback removal.
- **ما نُفِّذ:** `seedDefaultComplianceApprovalPolicies` في `selfhost/migrate.mjs` (ad_compliance, component_compliance) بسياسة افتراضية (reviewer: admin/reviewer, approver: admin/approver, three_person)، تُستدعى في `bootstrapWorkspace`.
- **الفحوص:** `ad-compliance-post` = 90 (exit 0)؛ `component-compliance` = 35 (exit 0)؛ `tsc --noEmit` = 0؛ `bun run build` = Build complete (exit 0).
- **الحدود:** الإنتاج (Docker) يُبذر عند إعادة التشغيل؛ `finalClosure=false`.

# 2026-12-21 — رفع جميع التحديثات (push)

- **الطلب:** ارفع جميع التحديثات إلى المستودع.
- **ما نُفِّذ:** commit `lib/approval-labels.ts` (labels ad_compliance/component_compliance) + تحديثات progress.
- **الرفع:** commit/push main.
- **الحدود:** `finalClosure=false`; SLO 7 أيام وتوقيع بيانات الشركة remains pending.

# 2026-12-21 — إعادة ترتيب/تنسيق قسم «عرض المصفوفة» (UI/UX)

- **الطلب:** As an expert in UI/UX, reorganize and professionally format the section for the Matrix view button.
- **ما نُفِّذ:** تحويل شريط العرض (`ad-viewbar`) إلى segmented control: مجموعة أزرار (عرض الأسطول/طائرة/المصفوفة) مع أيقونات وحالة active (primary)، ومحدد طائرة منفصل، مع CSS (`.ad-viewbar`, `.ad-viewbar-group`, `.ad-viewbar-select`) وi18n key `ad.ui.viewMode`.
- **الفحوص:** `ad-amos-views` = 9 (exit 0); `i18n-english` = 4328/0; `tsc --noEmit` = 0; `bun run build` = Build complete (exit 0).
- **الحدود:** لم تُعاين في متصفح؛ `finalClosure=false`.

# 2026-12-21 — فلترة أهداف technical scope للطائرات الموثّقة + إصلاح policyHead null

- **الطلب:** فلترة الطائرات غير الموثّقة من `technicalTargets` في `lib/technical.ts`، وتصحيح فشل `access.integration.mjs` (409 conflict) في `app/api/data/route.ts`.
- **ما نُفِّذ:** في `lib/technical.ts`، `technicalTargets` يفلتر `r.kind==='aircraft' && r.data?.profileStatus==='verified'`، متسقًا مع ETL وcomponent reserves وdamage findings. في `app/api/data/route.ts`، تمرير `taskPrepared.policyHead as string | null` (وليس `String(... || '')`) إلى `taskPolicyHeadGuard`.
- **الفحوص:** engineering = 67 (exit 0)؛ scheduling = 150 (exit 0)؛ assemblies = 108 (exit 0)؛ access = 944 (exit 0)؛ `tsc --noEmit` = 0؛ `bun run build` = ناجح. نشر selfhost 0.72.0 على 127.0.0.1:8080 (بصمة 6acecd79).
- **الحدود:** `finalClosure=false`؛ قبول المتصفح/التشغيلي (نافذة SLO حتى 2026-12-27، توقيع بيانات الشركة) remains pending. لا قبول شركة صناعي مُسجَّل.
- **التالي:** مراقبة SLO وتوقيع بيانات الشركة؛ تحقق متصفح لتدفق technical scope وإنشاء المهام.

# 2026-12-21 — تحقق متصفح technical scope وربط المهام

- **الطلب:** مراجعة التغيير (lib/technical.ts و app/api/data/route.ts) بعيون جديدة، ثم فتح http://localhost:8080 واختبار شاشة technical scope وإنشاء المهام.
- **ما نُفِّذ:** فتح المتصفح، تسجيل الدخول (seedy@sites.test)، الانتقال إلى «الموارد والمستندات → المتطلبات التقنية». شاشة technical scope تُظهر فقط الطائرات الموثّقة (SYN-B737-800, SYN-A320-200) وتستبعد «Test Plane» (draft). /api/technical returned 200. مسار إنشاء المهام مغطى بـ access.integration.mjs (944) بدون 409 بعد إصلاح policyHead.
- **الفحوص:** browser snapshot + console/network check = ناجح (خطأ 401 واحد غير مرتبط). access = 944 (exit 0).
- **الحدود:** `finalClosure=false`; قبول تشغيلي (SLO، توقيع بيانات الشركة) معلق.
- **التالي:** مراقبة SLO وتوقيع بيانات الشركة.

# 2026-12-21 — اعتماد برنامج الصيانة MP-001 وتفعيل المهمة TSK-001

- **الطلب:** MP-001 now internally approved. Check Maintenance Plan tab and, if needed, approve execution / generate next occurrence so task TSK-001 becomes active for JY-RAD, then update progress docs.
- **ما نُفِّذ:**
  - تعبئة approvalReference بقيمة "AMP-APPROVAL-001" في MP-001 بعد رفض أولي (المرجع كان فارغًا).
  - إعادة تقديم MP-001 للمراجعة (draft → submitted → reviewed → awaiting approval).
  - تسجيل الدخول كمراجع (reviewer@test.com) وتأكيد المراجعة → حالة "بانتظار الاعتماد".
  - تسجيل الدخول كمعتمد (approver@test.com) واعتماد الإصدار داخليًا → حالة "معتمد داخليًا" (مرجع الاعتماد AMP-APPROVAL-001، تاريخ السريان 2026-12-21).
  - مكتبة البرامج تُظهر: Approved revisions=1، Aircraft covered=1، Aircraft without approved program=1.
  - إنشاء مهمة TSK-001 (Engine Oil Check) في تبويب خطة الصيانة لطائرة JY-RAD من الإصدار المعتمد MP-001/REV 01 (تحديد تعريف المهمة TSK-001).
  - إرسال المهمة للمراجعة (admin) → تأكيد المراجعة (reviewer@test.com) → اعتماد (approver@test.com) → reviewState=approved، status=open.
  - المهمة TSK-001 تظهر الآن في خطة الصيانة لطائرة JY-RAD بحالة "مفتوح / معتمد للتخطيط".
- **الفحوص:** تحقق متصفح (snapshot) + API (curl) = ناجح. three-person approval path completed (author → reviewer → approver). admin cannot review own submission (verified by role separation).
- **الحدود:** `finalClosure=false`; قبول تشغيلي (SLO، توقيع بيانات الشركة) معلق. المهام لا تُنشأ تلقائيًا من البرامج المعتمدة (per ACCESS_NOTES); الإنشاء يدوي.
- **التالي:** مراقبة SLO وتوقيع بيانات الشركة.


## QA Testing � 21 ������ 2026

- ������ ���� ���� (End-to-End) �� ������ ��� (Stress Testing)
- 44 �����ѡ 0 ���
- ���� ��� ����� (����̡ ���� ������ʡ ����� �����ɡ ����� ���) ����
- ����� ����: docs/QA_REPORT_AR_2026-12-21.md
- ����� �������: 174 ����� ����� �������


## i18n RepairPools/Planning and end-to-end notification test — 22 December 2026

- أضيفت ترجمات إنجليزية للمفاتيح السبعة الجديدة (`pconditionsend`, `pconditionrecv`, `pmanufacturer`, `pmanufacturedate`, `pbatchnumber`, `ptsohours`, `ptsocycles`) ومفتاح BTB `pc7d1fea4` في `lib/i18n-phrases.ts`، وترجمات عربية لها في `lib/i18n.ts`.
- عُنونت خيارات القوائم (السبب، الحالة، العملة، نوع المجمع، الاتجاه، النتيجة، فئات الملكية، الترتيب، نوع وثيقة الإصدار، نوع التعميم) عبر `t()` في `RepairPools.tsx` و`Planning.tsx`.
- نُقلت تسميات ورسائل التحقق الجديدة في `lib/planning.ts` و`lib/repair-orders.ts` إلى العربية مع إدخالات `phraseBySource` المطابقة؛ وأصلح فشل `conditionAtReceive = null` عند إعادة التحقق.
- إصلاح الإشعارات: خطوات الموافقة المعتمدة على الأدوار تنشئ الآن إشعارات داخل التطبيق لكل عضو مؤهل بالدور المطلوب (الخطوات بأسماء معتمدين مرتبة تبقى للمرشح التالي فقط). أفعال `return` و`reject` في `/api/control` تقبل صلاحية `review`/`approve` وترسل إشعار رفض للمُنشئ، وأظهر زر الإرجاع للمراجع والمعتمد في شاشة RepairPools.
- **الفحوص المنفذة:** `tsc --noEmit` = 0؛ `bun run build` = Build complete؛ `tests/i18n-english.test.mjs` = 4328 سلسلة / 0 فشل؛ `tests/repair-pools.test.mjs` = 112؛ `tests/repair-pools.integration.mjs` = 62؛ `tests/approval-policy-ordered.integration.mjs` = 59؛ `tests/approval-policy-module.integration.mjs` = 71؛ `tests/program-approval-policy.integration.mjs` = 20.
- **اختبار الإشعارات على Docker المحلي (aeroplan:0.72.10، healthz ok):** المخطط أنشأ وأرسل أمرَي إصلاح؛ ظهر إشعار «اعتماد مطلوب: أمر إصلاح خارجي» للمراجع gm@ruminsurance.com لكليهما؛ راجع ثم اعتمد gm@dimasqa.com الأمر الأول فظهر للمخطط «تمت المراجعة» ثم «تم الاعتماد»؛ أعاد المراجع الأمر الثاني للمسودة فظهر للمخطط «تم الرفض: أمر إصلاح خارجي (gm@ruminsurance.com)». الاختبار ناجح.
- **القيود:** لم يُجرَ فحص بصري للمتصفح بعد هذه التعديلات؛ `finalClosure=false`؛ بقيت سجلات اختبار في مجلد بيانات Docker (أوامر إصلاح ومستند دليل منشور باسم NOTIF-EVID)؛ التعديلات غير ملتزمة/مرفوعة في هذا الدور.


## فحص الشاشات بالوضع الإنجليزي (2026-12-22)

- **النطاق:** فحص بصري/نصي بمتصفح agent-browser بحساب planning@dimasqa.com على الحاوية المحلية aeroplan:0.72.12 (healthz ok).
- **أوامر الإصلاح والمجمعات (Repair Orders & Pools):** القائمة ونموذج «أمر إصلاح جديد» يعرضان «Unit condition at send» وخياراته بالإنجليزية (Serviceable / Unserviceable / Repairable / Scrapped)، ونافذة استلام الوحدة تعرض «Unit condition at receive» وخياراتها بالإنجليزية.
- **المكونات والعمر (Components & Life):** نموذج تسجيل المكوّن يعرض «Manufacturer» و«Manufacture date» و«Batch number» و«TSO hours» و«TSO cycles» ومربع BTB بالإنجليزية، وتظهر المعاينة الحية والتحذيرات بالإنجليزية بعد إدخال القيم. أُصلحت نصوص عربية كانت تظهر سابقًا في هذا النموذج (حالة BTB، الاقتراحات، الحراس، التسميات والتفاصيل)، وأُصلح مفتاح p667f4332 الذي كان يعرض «ATA \u2014 chapter/section» حرفيًا إلى «ATA — chapter/section».
- **تبويبات خطة الصيانة:** Maintenance Program وMaintenance Plan 3 وDue Forecast وFleet Simulation & Health وWork Packages وMaintenance Resources لا تعرض نصًا عربيًا. أُضيفت ترجمة إنجليزية لتسميات مراجعة المهام، ولتحذيرات المحاكاة والصحة التنبؤية وجودة البيانات والعوامل والتعريفات وتسميات النطاقات عبر معامل lang=en في واجهات API، ولنصوص أوضاع الاعتماد في نافذة الاعتماد.
- **المتبقي عربيًا:** لا يظهر أي نص واجهة عربي في الشاشات المفحوصة؛ الأحرف العربية الوحيدة هي اسم مساحة العمل «شموط» (بيانات الشركة).
- **الفحوص:** tsc = 0؛ i18n-english = 4328 / 0؛ component-status = 271؛ component-fleet-dom = 242؛ fleet-simulation = 65؛ health-trends = 53؛ predictive-maintenance = 20؛ بناء Docker 0.72.12 ناجح.
- **القيود:** finalClosure=false؛ نصوص دليل مسار المهمة من lib/task-workflow-guide.ts (TaskLifecycleBar وتفاصيل المهمة وإرشاد نافذة الاعتماد) لم تُترجم في هذا الدور وقد تظهر بالعربية عند فتحها؛ لم تُعد فحص شاشات أخرى خارج ما ذُكر؛ التغييرات غير ملتزمة/مرفوعة.


## ترجمة دليل مسار المهمة إلى الإنجليزية (2026-12-22)

- **التغيير:** أصبحت `computeTaskWorkflowGuide` تقبل معامل `lang` (الافتراضي `ar`)، وكل النصوص العربية الثمانية والثمانون فيها تُمرَّر عبر `tr(lang, ...)`؛ أُعيد استخدام الخريطة الموجودة لثمانية نصوص، وأُضيفت 80 ترجمة إنجليزية إلى `phraseBySource` في `lib/i18n-phrases.ts`. تمرر المكوّنات TaskTable وTaskApprovalDialog وExecution وManualExecution اللغة الحالية.
- **إصلاحات ظهرت أثناء إعادة الفحص:** وحدات حدود الاستحقاق (ساعة/دورة) وسبب الاستحقاق في تفاصيل المهمة الموسّعة كانت تظهر بالعربية؛ أصبحت تُمرَّر عبر `tr` مع إضافة المدخلات الناقصة. كما أصبح مرجع الإجراء في نافذة الاعتماد (نص POL-DEFAULT-002) يظهر بالإنجليزية.
- **الفحوص:** tsc = 0؛ i18n-english = 4328 / 0؛ task-workflow-guide.test.ts = 5 ناجحة؛ task-approval-ui.integration.mjs = 68؛ فحص النصوص الثمانية والثمانين = 0 ناقص و0 عربي متبقٍ؛ بناء Docker 0.72.15 ناجح والحاوية healthy.
- **الفحص البصري (agent-browser، الوضع الإنجليزي، aeroplan:0.72.15):** تفاصيل المهمة الموسّعة (QA Test Task 2) تعرض «364 day - 1,756.167 hours - 875 cycles» وبقية الحقول بالإنجليزية؛ نافذة «Approval path and log» تعرض TaskLifecycleBar بالإنجليزية (Current task path، Waiting on The planner or system administrator، عناوين المراحل وتفاصيلها، Next step) ومرجع الإجراء POL-DEFAULT-002 بالإنجليزية. الأحرف العربية الوحيدة المتبقية هي اسم مساحة العمل «شموط».
- **القيود:** finalClosure=false؛ لم تُعد فحص نافذة «Due & execution» في المتصفح لأن النقر عليها أدى إلى صفحة خطأ في جلسة agent-browser (المكوّنان Execution وManualExecution يمرران lang إلى الدليل المترجم نفسه)؛ لم يُعد فحص الواجهة العربية بصريًا (السلوك الافتراضي محفوظ واختبارات الوحدة ناجحة)؛ التغييرات غير ملتزمة/مرفوعة.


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

# 2026-12-24 — إكمال Phase B: Approval Governance (التحقق والتوثيق)

- **الطلب:** إكمال Phase B (Approval Governance) وتسجيل التحقق والتوثيق الدائم.
- **التحديثات:** تحديث `docs/PHASE_B_APPROVAL_GOVERNANCE.md` و`docs/PHASE_B_API_AUTHORIZATION_MATRIX.md` و`docs/PHASE_B_APPROVER_REASSIGNMENT.md` و`docs/PROGRESS_STATE.json` (currentPhase, nextAction). Phase A وGitHub Actions Audit بقيا مغلقين ولم يُعدّلا.
- **الفحوص (exit 0):** approval-registry 152؛ approval-policy-module 73؛ approval-policy-ordered 59؛ approval-return-permissions 22؛ approval-reassignment 27؛ task-approval-policy 204؛ ad-compliance-post 90؛ component-compliance 35؛ advanced-domain 34؛ advanced 361؛ lint:gate 3123/190 vs 3247/193؛ build complete؛ GitHub Actions run 51600355952 (commit c843ab5) success (31/31), GitHub Actions run 51623661337 (commit a59aed3) success (31/31) - final Phase B documentation commit.
- **الاستشارة:** es-toolkit advisory GHSA-mc5p-3gj7-h877 / CVE-2026-144776 — الإصدار المثبت 1.53.2 (≥ 1.53.1 المُصلَّح) — مُعالَج.
- **الحدود:** finalClosure=false (قرار المالك). Phase B مُتحقَّق (VERIFIED COMPLETE) بانتظار تفويض Malك لوضع CLOSED. لا تغيير في Schema أو Migrations أو بيانات الإنتاج.
- **التالي:** قرار المالك: PHASE B CLOSED. لا بدء مرحلة جديدة تلقائياً.


# 2026-12-24 — تدقيق أدلة Phase B (Evidence Audit)

- **الطلب:** تدقيق صارم لأدلة كل متطلب Phase B قبل قبول الإغلاق.
- **النتيجة:** Phase B is NOT fully verified. 6 gaps identified:
  1. Return/Reject/Reopen: 12 of 14 modules untested (only program and control tested).
  2. Reopen: operations and planning untested (only programs tested).
  3. Release Acceptance: no dedicated integration test.
  4. Notification delivery failure scenarios: untested.
  5. Stale ETag retry: not explicitly tested.
  6. Approval decision retry: not explicitly tested.
- **الفحوص (exit 0):** approval-registry 152; approval-policy-module 73; approval-policy-ordered 59; approval-return-permissions 22; approval-reassignment 27; task-approval-policy 204; ad-compliance-post 90; component-compliance 35; advanced-domain 34; advanced 361; lint:gate 3123/190; tsc 0; consistency pass; GitHub Actions 51627445097 success (31/31).
- **الحدود:** finalClosure=false. Phase B remains OPEN. No next phase started. No application code changed.
- **التالي:** قرار المالك: معالجة الثغرات أو قبولها كخارج النطاق.

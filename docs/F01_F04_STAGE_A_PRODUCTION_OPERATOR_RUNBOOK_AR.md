# AeroPlan — دليل المشغّل: الفحص الإنتاجي والنسخة الاحتياطية المشفرة والتحقق والاستعادة قبل ترحيل 0.76.0 (F-01 Stage A)

| الحقل | القيمة |
|---|---|
| الغرض | إجراء تشغيلي موحد لتنفيذ الفحص الإنتاجي والنسخة الاحتياطية المشفرة والتحقق والاستعادة **قبل** تطبيق `db/migrations/0.76.0_f01_foreign_keys_core.sql` على الإنتاج، مع الحقول المطلوبة للتسجيل |
| النطاق | F-01 Stage A فقط (13 إعادة بناء جدول، 15 مفتاحًا أجنبيًا `ON DELETE RESTRICT ON UPDATE NO ACTION`، 3 محفزات `settings_versions.previous_id`). لا يشمل Stage B/C ولا محفزات JSON ولا مراحل F-04 |
| المرجع | `docs/F01_F04_STAGE_A_CORE_FOREIGN_KEYS.md`، `docs/F01_F04_STAGE0_PREFLIGHT_AND_BACKUP.md`، `docs/F01_F04_STAGED_IMPLEMENTATION_PLAN.md`، `docs/INSTALL_UPGRADE_ROLLBACK_AR.md` |
| إصدار الشيفرة | الالتزام المدمج في `main`: `9be3f82ed6026e3ce9e3c752ffea89df334db35d` (التنفيذ `414d4d40cbca618017f163722a310ab337eef391`) |
| حالة الوثيقة | جاهزة للاستخدام. **لم يُنفَّذ هذا الإجراء على الإنتاج** في بيئة التطوير هذه (لا توجد قاعدة إنتاج ولا بيانات اعتماد إنتاج) |
| Phase B / `finalClosure` | **OPEN** / `false` |
| الهدف الإنتاجي المدعوم | Self-host Docker، Node 24، SQLite. D1 للمعاينة فقط، وPostgreSQL مرشح تكافؤ مخطط فقط |

> **قاعدة أساسية:** لا يبدأ ترحيل 0.76.0 على الإنتاج قبل استكمال جميع حقول التسجيل في الأقسام 4 و6، وموافقة المالك/المشغّل في بوابة القسم 7.

## 1. قواعد إلزامية

1. لا تنفّذ الاستعادة إلى مجلد بيانات الإنتاج أبدًا. الاستعادة للتحقق تُنفَّذ في مجلد جديد فارغ مؤقت فقط.
2. لا تبدأ الترحيل عند وجود أي نتيجة مانعة في الفحص الأولي، إلا بموافقة مالك مكتوبة لكل فئة (waiver).
3. احتفظ بالنسخة الاحتياطية السابقة للترحيل دون تعديل، وضع مفتاح التشفير في موقع مستقل عن الأرشيف وعن الخادم.
4. لا تطبع قيمة المفتاح ولا كلمات المرور ولا معرّفات صفوف البيانات في السجلات أو المحادثات.
5. نفّذ الفحص الأولي على **نسخة** من قاعدة الإنتاج، والأداة تفتح القاعدة للقراءة فقط.
6. إذا فشلت أي خطوة، توقف وسجّل النتيجة في حقول القسم 6 ولا تتابع إلى الترحيل.
7. لا يوجد ترحيل عكسي تلقائي لـ 0.76.0. التراجع المعتمد هو استعادة النسخة المشفرة الموثقة السابقة للترحيل.

## 2. الأدوار

| الدور | المسؤولية |
|---|---|
| المالك (Owner) | يصرّح ببدء نافذة الصيانة، ويعتمد نتيجة الفحص الأولي (أو الإعفاء المكتوب)، ويوقّع بوابة المتابعة |
| المشغّل (Operator) | ينفّذ الخطوات على خادم الإنتاج، ويملأ حقول التسجيل، ويحفظ الأرشيف والإيصال خارج المشروع |
| المراجع (Reviewer، اختياري لكن موصى به) | يراجع بصمة الأرشيف والإيصال ونتيجة الفحص والاستعادة قبل التوقيع |

## 3. المتطلبات المسبقة

| # | المتطلب | محقَّق؟ | ملاحظة |
|---|---|---|---|
| 1 | موافقة المالك على بدء ترحيل 0.76.0 في الإنتاج بتاريخ/وقت محددين | ☐ | |
| 2 | نافذة صيانة معلنة، أو إذن بإيقاف الكتابة | ☐ | |
| 3 | شجرة شيفرة/صورة إنتاج على الالتزام `9be3f82` (أو لاحق يحتوي 0.76.0) وNode 24 متاح لأوامر `scripts/` | ☐ | |
| 4 | وصول إلى خادم Docker الإنتاجي وحجم بياناته (`aeroplan_aeroplan_data` افتراضيًا؛ أكّد الاسم بـ `docker volume ls`) | ☐ | |
| 5 | وجهة خارجية (قرص/تخزين خارج المشروع) للنسخة الاحتياطية بمساحة كافية | ☐ | |
| 6 | مفتاح تشفير النسخ الإنتاجي الحالي، أو مفتاح جديد يُنشأ ويُحفظ في موقع مستقل آمن | ☐ | لا تنسخ المفتاح مع الأرشيف |
| 7 | مجلد عمل مؤقت خارج مجلد بيانات الإنتاج (`/secure/work`) | ☐ | يُحذف بعد التسجيل |
| 8 | التأكد من عدم وجود كتابة جارية (طلبات كتابة/مهام/نسخ آلي) | ☐ | |

## 4. الخطوات التشغيلية

### الخطوة 0 — افتح سجل الجلسة

املأ الجدول **A** في القسم 6 قبل أي أمر: التاريخ/الوقت (UTC)، المشغّل، المالك، المضيف، الالتزام/الصورة، مسار مجلد البيانات، واسم وحدة التخزين.

### الخطوة 1 — أوقف الكتابة

```bash
docker compose stop app
docker compose ps
```

- تأكد أن الحاوية `app` متوقفة قبل نسخ القاعدة أو أخذ النسخة الاحتياطية.
- سجّل وقت الإيقاف في الجدول **A**.
- إن كانت هناك كتابة من عملية خارج الحاوية، أوقفها أيضًا.

### الخطوة 2 — أنشئ نسخة عمل للفحص الأولي واحسب بصمة قاعدة الإنتاج

انسخ مجلد البيانات كاملًا (القاعدة والملفات والكائنات) إلى مجلد عمل مؤقت **خارج** الإنتاج:

```bash
mkdir -p /secure/work
docker run --rm \
  -v aeroplan_aeroplan_data:/source:ro \
  -v /secure/work:/work \
  alpine:3.20 sh -c 'rm -rf /work/data-copy && cp -a /source /work/data-copy'
```

احسب بصمة ملف قاعدة الإنتاج وبصمة القاعدة المنسوخة:

```bash
docker run --rm -v aeroplan_aeroplan_data:/source:ro alpine:3.20 \
  sha256sum /source/aeroplan.sqlite
sha256sum /secure/work/data-copy/aeroplan.sqlite
```

- يجب أن تتطابق البصمتان. سجّلهما في الجدول **A** (`dbSha256`).
- إن اختلفتا، توقف وأعد النسخ بعد التأكد من توقف كل الكتابة.

### الخطوة 3 — نفّذ الفحص الأولي للقراءة فقط على النسخة

من شجرة شيفرة تحتوي `scripts/f01-f04-preflight.mjs` (Node 24):

```bash
node scripts/f01-f04-preflight.mjs \
  --db /secure/work/data-copy/aeroplan.sqlite \
  --json > /secure/work/preflight-before.json
echo "exit=$?"
```

سجّل في الجدول **B**:

| الحقل | المصدر في التقرير |
|---|---|
| `ok` | أعلى التقرير (`true`/`false`) |
| `exitCode` | رمز الخروج: 0 لا نتائج مانعة، 1 توجد نتائج مانعة، 2 خطأ استخدام/تشغيل |
| `checksTotal` / `passed` / `failed` | ملخص الفحص (61 فحصًا متوقعًا) |
| `blockingFindingsRows` / `blockingClasses` | الفحوص المانعة وعدد صفوفها ومعرّفات الفحوص (مثل `settings_previous`) |
| `warnings` | التحذيرات غير المانعة (مثل `evidenceVersionId` الفارغ الاختياري) |
| `migrationsRecorded` | عدد الترحيلات المسجلة في القاعدة (للمقارنة بعد الترحيل) |
| `reportSha256` | `sha256sum /secure/work/preflight-before.json` |
| `executedAt` / `executedBy` | وقت التنفيذ ومنفّذه |

**بوابة القرار:** إذا كان `exitCode=1` أو توجد نتائج مانعة، **توقف**. لا يُسمح بالمتابعة إلا بإعفاء مكتوب من المالك لكل فئة (سجّله في الجدول **F** مع التاريخ والتوقيع). التقرير محجوب البيانات؛ لا ترفق إلا التقرير نفسه.

### الخطوة 4 — خذ النسخة الاحتياطية المشفرة الكاملة

- إن لم يكن هناك مفتاح نسخ إنتاجي معتمد، أنشئ مفتاحًا جديدًا على المضيف خارج المشروع (لا يُطبع):

```bash
node selfhost/full-backup-cli.mjs init-key --key-file /secure/keys/aeroplan-0-76-0-backup.key
```

  انسخ المفتاح إلى مخزن أسرار مستقل آمن وتحقق من نسخته الاحتياطية. فقدانه يجعل الاستعادة مستحيلة.

- خذ النسخة من الحاوية المتوقفة إلى وجهة خارجية (بدّل المسارات والمفتاح حسب بيئتك):

```bash
docker compose run --rm --no-deps \
  -v /secure/external-backups:/backup \
  -v /secure/keys:/run/keys:ro \
  app node selfhost/full-backup-cli.mjs capture \
    --destination /backup \
    --key-file /run/keys/aeroplan-0-76-0-backup.key \
  | tee /secure/work/backup-receipt.json
```

- الناتج JSON هو إيصال `AeroPlan-backup-receipt-v1` ويُحفظ ملف `*.apbackup.json` بجانب الأرشيف. تحقق أن `status` = `verified`.
- انقل/أكّد وجود الأرشيف والإيصال في الوجهة الخارجية، واحسب بصمة مستقلة:

```bash
sha256sum /secure/external-backups/<archive>.apbackup
```

- يجب أن تطابق بصمة SHA-256 قيمة `archiveSha256` في الإيصال.
- تحقق مجددًا أن بصمة قاعدة الإنتاج لم تتغير بعد أخذ النسخة (`dbSha256` في الجدول **A**). إن تغيّرت، توقف واعتبر النسخة غير صالحة.
- اجعل الأرشيف السابق للترحيل للقراءة فقط، ولا تحذفه أو تعدّله. سجّل الجدول **C**.

### الخطوة 5 — تحقق من الأرشيف

```bash
docker compose run --rm --no-deps \
  -v /secure/external-backups:/backup:ro \
  -v /secure/keys:/run/keys:ro \
  app node selfhost/full-backup-cli.mjs verify \
    --archive /backup/<archive>.apbackup \
    --key-file /run/keys/aeroplan-0-76-0-backup.key \
  | tee /secure/work/backup-verify.json
```

سجّل في الجدول **D**: `database` (يجب `ok`)، `files`، `objects`، `accounts`، `release`، `createdAt`، `archiveSha256` (يجب أن يطابق الإيصال)، وعدد صفوف الجداول (`tableCounts`) إن ظهر. أي اختلاف أو خطأ = توقف.

### الخطوة 6 — استعد إلى هدف مؤقت جديد فارغ وتحقّق

> الاستعادة ترفض هدفًا غير فارغ، وتُبقي وضع الصيانة مفعّلًا وتلغي الجلسات. لا تنفّذها على بيانات الإنتاج.

```bash
rm -rf /secure/work/restored
docker compose run --rm --no-deps \
  -v /secure/external-backups:/backup:ro \
  -v /secure/keys:/run/keys:ro \
  -v /secure/work:/restore \
  app node selfhost/full-backup-cli.mjs restore \
    --archive /backup/<archive>.apbackup \
    --key-file /run/keys/aeroplan-0-76-0-backup.key \
    --target /restore/restored \
  | tee /secure/work/restore-result.json
```

سجّل في الجدول **E**: `target`، `sessionsRevoked` (المتوقع `true`)، `enrollmentRevoked` (المتوقع `true`)، `writeMode` (المتوقع `maintenance`)، `automatedBackupEnabled` (المتوقع `false`)، `accounts`، `files`، `objects`، `archiveSha256`، ثم:

1. شغّل الفحص الأولي على القاعدة المستعادة وقارن النتيجة بنتيجة الخطوة 3:

```bash
node scripts/f01-f04-preflight.mjs \
  --db /secure/work/restored/aeroplan.sqlite \
  --json > /secure/work/preflight-restored.json
echo "exit=$?"
```

   المتوقع: نفس `ok` ونفس الفحوص المانعة والتحذيرات. سجّل `restoredPreflightOk` و`restoredBlockingClassCount`.

2. قارن أعداد الصفوف بين النسخة والقاعدة المستعادة. المتوقع تطابق كل الجداول باستثناء `_local_sessions` (تصبح 0) وجداول إلغاء التسجيل/الجلسات المرتبطة، وربما `_local_mfa` (حذف الصفوف غير المفعّلة) وفق سلوك الاستعادة. أي فرق آخر = توقف.
3. شغّل تمرين الاستعادة الآلي على بيانات اصطناعية (من شجرة الشيفرة، Node 24):

```bash
npm run drill:restore | tee /secure/work/restore-drill.json
```

   المتوقع `"ok": true`. سجّل `drillOk` و`drillArchiveSha256`.
4. بعد تسجيل النتائج، احذف `/secure/work/restored` والمجلدات المؤقتة، مع إبقاء الأرشيف والإيصال والمفتاح في مواقعهم المعتمدة.

### الخطوة 7 — بوابة القرار قبل الترحيل

لا تنتقل إلى الخطوة 8 إلا إذا كانت جميع الإجابات «نعم» (املأ الجدول **F**):

| # | الشرط | نعم/لا |
|---|---|---|
| 1 | الحاوية متوقفة ولا توجد كتابة على قاعدة الإنتاج | ☐ |
| 2 | الفحص الأولي على نسخة الإنتاج: `ok=true` و0 نتائج مانعة (أو إعفاء مكتوب موقّع لكل فئة) | ☐ |
| 3 | النسخة الاحتياطية المشفرة `status=verified` ومخزنة خارجيًا ومعها إيصالها | ☐ |
| 4 | بصمة `archiveSha256` المستقلة تطابق الإيصال ونتيجة `verify` | ☐ |
| 5 | الاستعادة إلى هدف فارغ نجحت مع `sessionsRevoked=true` و`writeMode=maintenance` | ☐ |
| 6 | الفحص بعد الاستعادة مطابق للفحص قبل الترحيل بلا نتائج مانعة | ☐ |
| 7 | تمرين `npm run drill:restore` ناجح (`ok=true`) | ☐ |
| 8 | بصمة قاعدة الإنتاج لم تتغير منذ النسخ | ☐ |
| 9 | المالك/المشغّل وقّعا بوابة المتابعة | ☐ |

### الخطوة 8 — طبّق الترحيل 0.76.0 على الإنتاج (بعد البوابة فقط)

1. انشر الشيفرة/الصورة التي تحتوي `0.76.0_f01_foreign_keys_core.sql` (على `main` عند `9be3f82` أو لاحق) وفق `docs/INSTALL_UPGRADE_ROLLBACK_AR.md`.
2. عند تشغيل الخادم ينفّذ `selfhost/migrate.mjs` الترحيلات المعلّقة في معاملة واحدة لكل ترحيل. سجّل وقت التشغيل (`appliedAt`) وعدد الترحيلات المطبقة من سجل الحاوية.
3. تحقق من:
   - `curl -fsS http://127.0.0.1:8080/healthz` يعيد نجاحًا؛
   - سجل `_local_migrations` يحتوي `sql:0.76.0_f01_foreign_keys_core.sql` وعدد الترحيلات زاد بالمقدار المتوقع؛
   - على **نسخة** جديدة من قاعدة ما بعد الترحيل: `PRAGMA foreign_key_check;` يعيد 0 صفوف، والفحص الأولي `ok=true` بلا نتائج مانعة، وتوجد 15 مفاتيح و3 محفزات؛
   - أعِد تشغيل الكتابة/الخدمة حسب إجراء الصيانة؛
   - أنشئ نسخة احتياطية مشفرة جديدة بعد الترحيل واحفظها منفصلة عن نسخة ما قبل الترحيل.
4. سجّل الجدول **G**.

### الخطوة 9 — التراجع عند الحاجة

- لا يوجد ترحيل عكسي تلقائي لـ 0.76.0.
- عند فشل الترحيل أو ظهور خلل مانع: أوقف الخدمة، أعد شيفرة/صورة الإصدار السابق، واستعد النسخة المشفرة الموثقة السابقة للترحيل إلى **مجلد جديد** ثم انقلها وفق `docs/INSTALL_UPGRADE_ROLLBACK_AR.md` §3. الاستعادة تُفعّل وضع الصيانة وتُلغي الجلسات؛ أعِد تفعيل الخدمة والنسخ الآلي بعد مراجعة المشغّل.
- سجّل سبب التراجع والوقت والقرار في الجدول **G**.

## 5. حالات التوقف الإلزامية

- فشل نسخ قاعدة الإنتاج أو عدم تطابق البصمات.
- أي فحص أولي مانع بلا إعفاء مكتوب.
- فشل أخذ النسخة، أو `status` غير `verified`، أو عدم تطابق `archiveSha256`.
- فشل `verify` أو فقدان المفتاح.
- فشل الاستعادة أو عدم تحقق شروط الصيانة/إلغاء الجلسات.
- مطابقة الفحص المستعاد غير مطابقة، أو وجود فروق صفوف غير متوقعة.
- تغيّر بصمة قاعدة الإنتاج بعد أخذ النسخة.
- أي غموض في البيئة أو الصلاحيات.

## 6. الحقول المطلوبة للتسجيل

> املأ الحقول بالقيم الفعلية. لا تكتب قيم المفاتيح أو كلمات المرور أو عينات بيانات.

### A. سجل الجلسة

| الحقل | القيمة |
|---|---|
| `changeId` (معرّف تغيير/تذكرة إن وجدت) | |
| `ownerApprovalRef` (مرجع موافقة المالك على الترحيل) | |
| `operator` | |
| `reviewer` | |
| `dateUtc` / `windowStartUtc` / `windowEndUtc` | |
| `host` / `environment` (production) | |
| `commit` / `imageTag` | |
| `dataVolume` / `dataDir` | |
| `appStoppedAtUtc` | |
| `dbSha256` (الإنتاج) / `copyDbSha256` | |
| `notes` | |

### B. نتيجة الفحص الأولي (قبل الترحيل)

| الحقل | القيمة |
|---|---|
| `command` | |
| `executedAtUtc` / `executedBy` | |
| `dbCopyPath` (دون بيانات حساسة) | |
| `ok` | |
| `exitCode` | |
| `checksTotal` / `passed` / `failed` | |
| `blockingFindingsRows` / `blockingClasses` | |
| `warnings` | |
| `migrationsRecorded` | |
| `reportSha256` | |
| `waiverRequired` (نعم/لا) / `waiverRef` | |

### C. النسخة الاحتياطية المشفرة

| الحقل | القيمة |
|---|---|
| `receiptFormat` (`AeroPlan-backup-receipt-v1`) | |
| `receiptId` | |
| `archiveName` | |
| `archivePath` (خارجي) | |
| `createdAt` / `verifiedAt` | |
| `release` / `keyId` | |
| `sizeBytes` | |
| `archiveSha256` (من الإيصال) | |
| `independentArchiveSha256` (من `sha256sum`) | |
| `status` (`verified`) | |
| `keyLocation` (مرجع مخزن الأسرار فقط، لا القيمة) | |
| `destinationConfirmedExternal` (نعم/لا) | |
| `archiveImmutabilityConfirmed` (نعم/لا) | |
| `prodDbSha256BeforeCapture` / `prodDbSha256AfterCapture` | |

### D. نتيجة التحقق من الأرشيف

| الحقل | القيمة |
|---|---|
| `verifyCommand` / `verifiedAtUtc` | |
| `database` (`ok`) | |
| `files` / `objects` / `accounts` | |
| `release` / `createdAt` | |
| `archiveSha256` | |
| `matchesReceipt` (نعم/لا) | |
| `tableCountsDigestOrFile` | |
| `result` (ناجح/فاشل) | |

### E. نتيجة الاستعادة وتمرين التحقق

| الحقل | القيمة |
|---|---|
| `restoreCommand` / `restoredAtUtc` | |
| `target` (مجلد جديد فارغ مؤقت) | |
| `sessionsRevoked` / `enrollmentRevoked` | |
| `writeMode` / `automatedBackupEnabled` | |
| `accounts` / `files` / `objects` | |
| `archiveSha256` | |
| `rowCountComparison` (التطابق والفروق المتوقعة فقط) | |
| `restoredPreflightOk` / `restoredPreflightExitCode` | |
| `restoredBlockingClassCount` | |
| `restoredPreflightSha256` | |
| `drillCommand` / `drillOk` / `drillArchiveSha256` | |
| `tempTargetDeleted` (نعم/لا) | |

### F. بوابة القرار والتوقيع

| الحقل | القيمة |
|---|---|
| `gateResult` (`go` / `no-go`) | |
| `checkedItems` (نتيجة شروط الخطوة 7 (بوابة القرار): 9/9 أو أقل) | |
| `waiverText` / `waiverClasses` (إن وجد) | |
| `ownerDecision` / `ownerName` / `ownerSignedAtUtc` | |
| `operatorDecision` / `operatorName` / `operatorSignedAtUtc` | |
| `reviewerName` / `reviewerSignedAtUtc` (اختياري) | |
| `noGoReason` (إن وجد) | |

### G. سجل ما بعد الترحيل

| الحقل | القيمة |
|---|---|
| `appliedAtUtc` | |
| `appliedMigrations` (العدد) / `migrationId` (`sql:0.76.0_f01_foreign_keys_core.sql`) | |
| `ledgerCountBefore` / `ledgerCountAfter` | |
| `healthzResult` | |
| `foreignKeyCheckRows` (متوقع 0) | |
| `foreignKeyCount` (متوقع 15) / `triggerCount` (متوقع 3) | |
| `postPreflightOk` / `postPreflightBlockingClasses` | |
| `postMigrationBackupReceiptId` / `postMigrationArchiveSha256` | |
| `writesReEnabledAtUtc` | |
| `rollbackDecision` / `rollbackReason` (إن وجد) | |
| `finalNotes` | |

## 7. الاحتفاظ والأمان

- احتفظ بالنسخة السابقة للترحيل (الأرشيف + الإيصال) دون تعديل، ولا تحذفها قبل إغلاق التغيير واعتماد نتيجة ما بعد الترحيل.
- احتفظ بالمفتاح منفصلًا عن الأرشيف والبيانات، وفي مخزن أسرار معتمد، مع نسخة احتياطية آمنة.
- سجّل المعرّفات والبصمات فقط في سجلات التقدم ووثيقة التغيير؛ لا تضع محتوى الأرشيف أو قيمة المفتاح أو بيانات الشركة.
- احذف المجلدات المؤقتة للفحص والاستعادة بعد التسجيل؛ أبقِ تقارير JSON المحجوبة حسب سياسة الاحتفاظ المعتمدة.

## 8. الحدود

- هذه الوثيقة إجراء تشغيلي فقط. لم يُنفَّذ أي جزء منها على الإنتاج في بيئة التطوير هذه؛ العينات المحلية في `docs/F01_F04_STAGE_A_CORE_FOREIGN_KEYS.md` §4 ليست فحصًا إنتاجيًا ولا نسخة إنتاجية.
- CI رقم #1002 يتحقق من البناء والاختبارات الاصطناعية فقط، ولا يغطي بيانات الإنتاج ولا المشغّل ولا المتصفح ولا PostgreSQL ولا D1 ولا صلاحيات Windows.
- F-01 Stage B/C ومحفزات JSON ومراحل F-04 وتنظيف البيانات لاحقًا ولم تبدأ؛ Phase B تبقى **OPEN** و`finalClosure=false`.

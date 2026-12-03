# التثبيت والترقية والتراجع وتمرين الاستعادة

هذا المستند هو الإجراء التشغيلي المعتمد (P1.5). كل أمر مكتوب هنا نُفِّذ في هذه البيئة ما لم يُذكر خلاف ذلك.

## 1) تثبيت نظيف بأمر واحد

```bash
npm ci --no-fund
npm run build:docker
docker compose up -d
curl -fsS http://127.0.0.1:8080/healthz
```

- `docker compose config --quiet` يتحقق من الملف قبل التشغيل (مرتبط بـ CI).
- `npm run start:docker` يشغّل الخادم محليًا بلا حاوية عند الحاجة.
- أول دخول: `/auth/admin` لإنشاء المالك، ثم `Company setup` لتهيئة الشركة.
- الحالة تُحفظ في `data/` و`secrets/` (مجلدان لا يدخلان حزمة الإصدار أبدًا).

## 2) ترقية ممارَسة

الترقية لا تنزّل شيئًا من الشبكة؛ تُبنى من مصدر مُلتزم ومُتحقَّق منه:

```bash
# 1. حزمة المصدر + الفرق عن إصدار سابق مُتحقَّق
node scripts/package-source-update.mjs out/ AeroPlan-Docker-<old>.zip

# 2. تدريب التطبيق على شجرة جديدة فارغة (بلا أي بيانات إنتاج)
python3 scripts/verify-source-update.py AeroPlan-Docker-<new>.zip AeroPlan-Update-<new>.zip .update-rehearsal node_modules AeroPlan-Docker-<old>.zip

# 3. تطبيق الحزمة على نسخة staging ثم نشرها
docker compose -f compose.yaml stop aeroplan
npm run build:docker
docker compose up -d
curl -fsS http://127.0.0.1:8080/healthz   # يجب أن يعيد الإصدار الجديد
```

`UPDATE_MANIFEST.json` يحمل بصمات SHA-256 لكل ملف، ويُرفض أي ملف محمي (`compose.yaml`، `.env*`، `data/`، `secrets/`، سياسات النسخ) إن حاولت الحزمة استبداله. ملفات التشغيل لا تُشحن في حزمة المصدر أبدًا.

## 3) تراجع ممارَس

التراجع خطوتان مستقلتان، وكلتاهما مطلوبة:

```bash
# 3.1 تراجع الكود: أعد صورة/شجرة الإصدار السابق
docker compose down
docker build --tag aeroplan:<old> .
docker compose up -d

# 3.2 تراجع البيانات عند الحاجة: استعادة النسخة الكاملة السابقة
node selfhost/full-backup-cli.mjs verify  --key-file secrets/backup.key --archive <archive>.apbackup
node selfhost/full-backup-cli.mjs restore --key-file secrets/backup.key --archive <archive>.apbackup --target data-restored
```

قواعد ثابتة في الكود:

- الاستعادة تقبل مجلدًا **جديدًا فارغًا** فقط، وترفض النسخة التي تحمل إصدارًا أحدث من البرنامج الحالي.
- بعد الاستعادة: تُلغى كل الجلسات، ويُلغى تسجيل الأجهزة، ويُفعَّل **حظر الكتابة** (وضع الصيانة لكل مساحة)، ويُعطَّل النسخ الآلي حتى يعيد المشغّل تفعيله بعد المراجعة.
- الاستعادة لا تمسّ بيانات الإنتاج الحالية: تُبنى في مجلد مؤقت ثم تُحوَّل إليه.

## 4) تمرين الاستعادة الآلي (P1.5)

```bash
npm run drill:restore
```

ما يفعله (`scripts/restore-drill.mjs`)، كله على بيانات اصطناعية في مجلد مؤقت:

1. يبني تثبيتًا كاملًا (هجرات + مالك + مساحة عمل + جلسة + ملف مرفق).
2. يأخذ نسخة كاملة مشفّرة بمفتاح عشوائي خارج مجلد البيانات.
3. يتحقق من الأرشيف (فك التشفير، البصمات، عدد الصفوف، الملفات).
4. يستعيد إلى مجلد جديد فارغ.
5. يقارن المستخدمين ومساحات العمل والسجلات، ويتأكد من إلغاء الجلسات، ومن أن حاجز الكتابة في وضع الصيانة، ومن وجود الملف المرفق.
6. يطبع تقريرًا JSON بحقول: `ok`, `durationMs`, `archiveBytes`, `archiveSha256`, `steps`. أي اختلاف يُرجع رمز خروج 1.

التمرين مرتبط بـ CI في `.github/workflows/docker.yml` كخطوة مستقلة بعد `test:coverage`، فأي انحدار في النسخ أو الاستعادة يُفشل البناء.

**آخر تشغيل محلي:** `node scripts/restore-drill.mjs` → `"ok": true` (2026-12-03)، بمدة قصيرة وأرشيف مُتحقَّق و33 جدولًا وملف واحد مُقارن.

## 5) ما لم يُنفَّذ هنا

- لم يُشغَّل `docker build` ولا `docker compose up` في هذه الجلسة (Docker موجود لكن بناء الصورة وتشغيلها يحتاج وقتًا وذاكرة أكبر من جلسة واحدة)؛ خطوات §1–§3 موثّقة من ملفات المشروع ومسار CI ولا تُعدّ «مُمارَسة» في هذه الجلسة إلا بعد تشغيلها على الهدف.
- تشغيل تمرين الاستعادة على Windows/Docker target ما زال بندًا مفتوحًا في `PROGRESS_STATE.json`.

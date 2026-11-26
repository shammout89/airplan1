# P0 — أمن وسلامة الإصدار (0.52.0)

**التاريخ:** 26 نوفمبر 2026 · **النطاق:** البنود 1–6 من خطة P0 في تقرير التحليل الهندسي · **الحالة:** `software_verified` لمسار Node/Next؛ فحص المتصفح البصري وبناء صورة Docker غير مُنفَّذ في هذه البيئة.

## ما نُفِّذ

| # | البند | التغيير | الملفات |
| --- | --- | --- | --- |
| 1 | بوابة اعتماديات | حُذف `audit=false` من `.npmrc`، وأُضيفت خطوة `npm audit --omit=dev --audit-level=high` إلى CI، وأُضيف Dependabot أسبوعي بحزم minor/patch وباستثناء ترقيات major لكسرات TypeScript و`@hookform/resolvers` | `.npmrc`, `.github/workflows/docker.yml`, `.github/dependabot.yml` |
| 2 | ترويسات أمنية | تعريف واحد لـCSP + `X-Frame-Options` + `Permissions-Policy` + `Referrer-Policy` + `nosniff`، يُطبَّق على كل استجابة في عامل Cloudflare/Next وعلى كل استجابة في بوابة النشر الذاتي. صفحات المصادقة المكتوبة يدوياً تُبقي سياستها الأضيق `default-src 'none'` | `lib/security-headers.ts`, `worker/index.ts`, `selfhost/server.mjs` |
| 3 | جودة CI | `npx tsc --noEmit` إلزامي، وسقف لينت (`scripts/lint-baseline.mjs`) يفشل عند أي خطأ أو تحذير جديد فوق الدين القديم المسجّل (3251/197) دون إخفائه، و`npm run check:consistency` | `.github/workflows/docker.yml`, `scripts/lint-baseline.mjs`, `scripts/eslint-baseline.json` |
| 4 | هوية المالك والمساحة | حُذف بريد المالك من الشيفرة. `AEROPLAN_OWNER_EMAIL` (بريد أو قائمة) مطلوب لتهيئة مساحة العمل، وغيابه يرفض التهيئة بـ503 مع رسالة إعداد. `AEROPLAN_WORKSPACE_ID` عبر `lib/workspace.ts` وافتراضيه `maintenance-department` | `lib/access.ts`, `lib/workspace.ts`, `lib/integrations.ts`, `lib/notifications.ts`, `cloudflare-env.d.ts` |
| 5 | إثبات حماية المسارات الثلاثة الاستثنائية | موثَّق أدناه؛ لا تغيير سلوكي | هذا المستند |
| 6 | انحراف الإصدار | الإصدار 0.52.0 موحّد في `package.json` و`release.json` و`compose.yaml`، واسم الحزمة صار `aeroplan`. `npm run check:consistency` يفشل عند أي انحراف أو عند اختلاف نص CSP بين الطبقتين | `package.json`, `release.json`, `compose.yaml`, `scripts/check-consistency.mjs` |

## إثبات المسارات الاستثنائية (بند 5)

| المسار | الحماية | لماذا لا يحتاج `checkOrigin` |
| --- | --- | --- |
| `app/api/backup-service` | `Authorization: Bearer` يُقارَن بمقارنة زمنية ثابتة (SHA-256 لكلا الطرفين) مع `BACKUP_SERVICE_TOKEN` بطول ≥40؛ غياب السر يعطي 503 وغير المطابق 401. الصلاحية محدودة بإنشاء/فحص/تصدير نسخة، ولا تستعيد بيانات ولا تغيّر صلاحيات | الطلب لا يعتمد على كوكي جلسة، فالمتصفح لا يستطيع إرسال الترويسة تلقائياً؛ لا يوجد سطح CSRF |
| `app/api/system-service` | توكن خدمة مستقل (`SYSTEM_SERVICE_TOKEN`، ≥40، مقارنة ثابتة الزمن)، والبوابة تستدعيه عبر 127.0.0.1 فقط | مصادقة خدمة-إلى-خدمة على loopback، لا كوكي |
| `app/api/ingest/oooi` | `authenticateIngest` برمز جهاز مُهشَّر قابل للإلغاء | مصادقة جهاز، لا كوكي |

بقية مسارات التعديل (39) تستدعي `checkOrigin`.

## الأدلة المنفَّذة فعلياً

| الأمر | النتيجة |
| --- | --- |
| `npm ci --no-audit --no-fund` | نجح من `package-lock.json` دون تغيير الاعتماديات |
| `npx tsc --noEmit` | نجح (0 أخطاء) |
| `npm run lint:gate` | `3251 errors, 197 warnings` = السقف المسجّل → نجاح |
| `npm audit --omit=dev --audit-level=high` | `found 0 vulnerabilities` |
| `npm run check:consistency` | `release 0.52.0 consistent ...; CSP identical in both layers` |
| `npm run build:docker` | بناء الإنتاج نجح |
| `npm run test:docker` | 53 مجموعة نجحت، ومنها 263 فحص HTTP إنتاجي |
| `node selfhost/http.test.mjs` | 265 فحص HTTP إنتاجي، منها فحصان جديدان يثبتان CSP و`Permissions-Policy` على مستند الواجهة و`nosniff` على الـAPI |

## القيود

- Docker غير متاح في بيئة التنفيذ: بناء الصورة وفحوص الحاوية (`AEROPLAN_HTTP_DOCKER=1`) لم تُنفَّذ هنا؛ سكربت CI يغطيها عند الدفع.
- لم يُنفَّذ فحص متصفح بصري لتأكيد أن CSP لا يحجب أي مورد؛ الفحص الآلي يثبت وجود الترويسة لا سلامة العرض.
- معرّف المساحة ما زال ثابتاً في طبقة النشر الذاتي (`selfhost/*.mjs` تستخدم القيمة حرفياً)؛ توحيده عبر كل الطبقات مرتبط ببند تعدد المساحات (P3 #19).
- `next.config.ts` غير مُحمَّل فعلياً في مسار Vinext/Vite (تحقق بالبحث: لا مرجع له في `scripts/` أو `vite.config.ts`)، لذلك لم تُضف ترويسات هناك لتجنّب تكرار ميت.

## الخطوة التالية

الانتقال إلى P1: مخططات zod لحمولات الكتابة، ترقيم/فلاتر `GET /api/data`، تقييد معدل عام، قياس التغطية، تقليل `any` في حدود الصلاحيات والمسارات، و`requestId` في الاستجابات.

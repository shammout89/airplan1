# P0-4 — مركز تحكم لوحة القيادة

**التاريخ:** 2026-12-19
**المرجع:** `docs/AMOS_GAP_PLAN_AR.md` — البند P0-4.

## المصدر الواحد: `GET /api/dashboard`

مسار قراءة فقط (`Cache-Control: no-store`) مقيّد بنطاق الطائرات المسموح للمستخدم. يقبل `?days=1..365` لنافذة الاستخدام (الافتراضي 30).
يعيد `{generatedAt, today, windowDays, kpis, alerts}`:

| المؤشر | المصدر | عند نقص البيانات |
|---|---|---|
| `fleetReadiness` | `melReadiness` (نفس حالات منع الرحلات) | `available:false` والعدادات صفر |
| `adAccuracy` | التوجيهات النشطة + `adEffectivity` + `complianceForecast` + `adMatrixSummary` | `available:false` و`accuracyPct:null` |
| `certificates` | شهادات الطائرات ضمن النطاق + `certificateStatus` (نافذة 30 يومًا) | `available:false` وقائمة فارغة |
| `deferredDefects` | عناصر `melReadiness` بحالة `within`/`soon`/`overdue` | `available:false` |
| `utilization` | الرحلات المسجلة خلال النافذة: مجموع FH وFC وعدد الرحلات وسلسلة يومية | `available:false` و`hours/cycles:null` وسلسلة فارغة |
| `estimatedCosts` | `leaseBillingSummary` للفواتير المعتمدة + `componentReservePortfolio` للاحتياطي المعتمد | `available:false` والمجاميع `null` |

`alerts` قائمة مجمّعة (حرج/تحذير) تغطي: طائرة غير جاهزة، مؤجل متجاوز، شهادة منتهية/قريبة الانتهاء، توجيهات متجاوزة/قريبة/بانتظار التصنيف.

## الواجهة

- `app/components/DashboardControlCentre.tsx`: بطاقات المؤشرات الست مع اختيار المستخدم للبطاقات الظاهرة (يُحفظ في `localStorage` بالمفتاح `aeroplan.dashboard.kpis`).
  عند `available:false` تظهر «لا بيانات» بدل أي قيمة تقديرية.
- رسوم `recharts` (أعمدة يومية لـ FH وFC) تظهر فقط عند وجود رحلات.
- التنبيهات المجمّعة داخل منطقة حيّة `role="status" aria-live="polite"`.
- `app/page.tsx`: يستبدل بطاقة `MelReadinessCard` السابقة بـ`DashboardControlCentre` في تبويب لوحة القيادة؛ بطاقة جاهزية الأسطول داخل المركز تغطي متطلب P0-3.
- المفاتيح الإنجليزية `dash.*` في `lib/i18n-phrases.ts`.

## الاختبار والقيود

- `tests/dashboard.integration.mjs` (50 فحصًا): المصدر الواحد، القيم المحسوبة، التنبيهات، معامل النافذة، وحالات «لا بيانات» في مساحة فارغة.
- لا حساب وهمي: أي مؤشر بلا بيانات أصلية يعيد `available:false` و`null`.
- بيانات الاختبار اصطناعية؛ لم تُفحص الشاشة بصريًا في المتصفح؛ التكاليف تقديرية وليست قيدًا محاسبيًا؛ `finalClosure=false`.

# خطة القبول التشغيلي (Operational Acceptance) — AeroPlan

> مكمل لـ `docs/AMOS_GAP_PLAN_AR.md` و`docs/P3_POSTGRES_PLAN_AR.md`. `finalClosure=false` حتى اكتمال جميع البنود.

## 1. NVDA / إمكانية الوصول (Windows)
- **الهدف:** التحقق من قارئ الشاشة NVDA (العربية والإنجليزية) على كل الشاشات (dashboard، planning، maintenance، return package، lessor portal).
- **الخطوات:**
  1. تثبيت NVDA + متصفح Firefox/Chrome على Windows 10/11.
  2. تشغيل التطبيق (dev أو Docker) والتنقل بالكيبورد فقط.
  3. التحقق من ARIA live regions (تنبيهات/أخطاء)، ترتيب tab، تسميات form، تباين.
  4. تسجيل أي فشل (element غير مُعلن، ترتيب غير منطقي) كـ defect.
- **معيار القبول:** 0 defects P1/P2؛ P3 موثقة.

## 2. Windows / Docker (بناء + healthz + smoke)
- **الهدف:** صورة Docker تُبنى وتُشغَّل على Windows، `/api/health` (أو healthz) يُرجع 200، smoke tests pass.
- **الخطوات:**
  1. `docker build -t aeroplan:acceptance .`
  2. `docker run -p 3000:3000 -e DATABASE_URL=... aeroplan:acceptance`
  3. `curl http://localhost:3000/api/health` = 200.
  4. Smoke: login، فتح workspace، إنشاء flight، planning item، redelivery package.
  5. نسخة احتياطية/استعادة (pg-backup-restore) على بيانات تجريبية.
- **معيار القبول:** build exit 0، healthz 200، smoke 5/5، restore verified.

## 3. بيانات شركة (acceptance cases)
- **الهدف:** قبول ببيانات شركة حقيقية (مُعطّاة/مُماثلة) + مراجعة مستقلة + توقيع إصدار.
- **الخطوات:**
  1. إعداد fixture من بيانات شركة (aircraft، flights، maintenance records) في بيئة معزولة.
  2. تشغيل سيناريوهات AMOS: ingest OOOI، maintenance planning، return-to-lessor package، lessor portal.
  3. مراجعة مستقلة (QA/عميل) + signoff.
  4. تحديث PROGRESS_STATE (status=company_accepted) وfinalClosure تقييم.
- **معيار القبول:** كل سيناريو pass، signoff موقَّع، defects P1=0.

## 4. SLO (PostgreSQL multi-tenant)
- **الأهداف (اقتراح):** p95 latency < 500ms (reads)، < 1s (writes)؛ availability 99.5%؛ RLS isolation 100% (pg-rls-test).
- **التحقق:** load test (k6/autocannon) + مراقبة (APM) + pg-rls-test في CI.
- **معيار القبول:** SLO محقق على 7 أيام متواصلة.

## 5. التتبع
- كل بند يُسجَّل في `docs/PROGRESS_STATE.json` (checkpoint) و`docs/IMPLEMENTATION_PROGRESS_AR.md`.
- `finalClosure` يبقى false حتى اكتمال 1-4.
EOF
echo done
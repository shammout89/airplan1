# دليل القبول التشغيلي (Runbook) — AeroPlan

> **قاعدة:** لا تُسجَّل أي فحص غير منفَّذ كـ "pass". `finalClosure` يبقى `false` حتى اكتمال كل البنود مع أدلة موقَّعة.

## 0. إعداد عام
- **البيئة:** Windows 10/11 + Docker Desktop (WSL2) + PostgreSQL 16+ (أو صورة Docker).
- **المستودع:** `shammout89/airplan1`، الفرع `main`.
- **البيانات:** استخدام بيانات شركة (مُعطّاة/مُماثلة) في بيئة معزولة (ليس production).
- **السجل:** كل بند يُسجَّل في `docs/PROGRESS_STATE.json` (checkpoint) و`docs/IMPLEMENTATION_PROGRESS_AR.md`.

### 0.1 قالب سجل دليل (Evidence Record)
```
ID: OA-<section>-<nn>
Section: NVDA | Docker | CompanyData | SLO
Command: <exact command>
Exit code: <n>
Output (ملخص): <...>
Screenshot/Artifact: <path or link>
Executed by: <name>
Date (UTC): <ISO8601>
Result: PASS | FAIL | BLOCKED
Notes: <...>
```

## 1. NVDA / إمكانية الوصول (Windows)
### 1.1 إعداد
1. تثبيت NVDA (https://www.nvaccess.org/download/) على Windows 10/11.
2. تشغيل المتصفح Firefox أو Chrome (NVDA يدعم كليهما).
3. تشغيل التطبيق:
   - dev: `bun run dev` (الخادم على http://127.0.0.1:3000)
   - أو Docker: راجع القسم 2.

### 1.2 خطوات الفحص (لكل شاشة: dashboard، aircraft، planning، maintenance، return package، lessor portal)
- Tab-only navigation (بدون ماوس).
- التحقق من ARIA live regions (تنبيهات/أخطاء) — NVDA يقرأها.
- التحقق من ترتيب tab (منطقي، باتجاه RTL).
- التحقق من تسميات form (aria-label) وتباين (WCAG AA).
- التحقق من أن الأزرار/الحقول قابلة للوصول.

### 1.3 أوامر (verification helpers)
```bash
# Build للتأكد من عدم أخطاء
bun run build
# Lint/AXE (إن وُجد) — اختياري
# npx @axe-core/cli http://127.0.0.1:3000
```

### 1.4 معيار القبول
- 0 defects P1/P2 (P1 = blocker، P2 = major).
- P3 (minor) موثقة في defects log.
- كل defect مسجل (ID, شاشة, وصف, severity, حالة).

### 1.5 حقول الدليل
- NVDA version، OS version، browser version.
- قائمة شاشات مفحوصة (6 على الأقل).
- defects log (إن وُجد).
- Screenshot (NVDA speech viewer).

## 2. Windows / Docker (بناء + healthz + smoke)
### 2.1 بناء الصورة
```bash
docker build -t aeroplan:acceptance .
# expected: exit 0, "Successfully built"
```

### 2.2 تشغيل الحاوية
```bash
docker run -d --name aeroplan-acc -p 3000:3000 \
  -e DATABASE_URL="postgresql://postgres:postgres@host.docker.internal:5432/aeroplan" \
  aeroplan:acceptance
# wait 10s
sleep 10
```

### 2.3 healthz
```bash
curl -sS -o /tmp/healthz.out -w "%{http_code}" http://127.0.0.1:3000/api/health
# expected: 200
cat /tmp/healthz.out
```

### 2.4 smoke tests (يدوي أو سكربت)
1. login (admin).
2. فتح workspace.
3. إنشاء aircraft (SYN-ACC).
4. إنشاء task + submit/review/approve.
5. return package (generate + download JSON).
6. lessor portal (issue token + open link).
7. predictive maintenance (open panel).

### 2.5 نسخ/استعادة (backup/restore)
```bash
# backup
node scripts/pg-backup-restore.mjs backup --db "$DATABASE_URL" --out /tmp/backup.sql
# restore into fresh db
createdb aeroplan_restore
node scripts/pg-backup-restore.mjs restore --db "postgresql://postgres:postgres@127.0.0.1:5432/aeroplan_restore" --in /tmp/backup.sql
# verify counts
psql "postgresql://postgres:postgres@127.0.0.1:5432/aeroplan_restore" -c "SELECT count(*) FROM records WHERE kind='aircraft';"
```

### 2.6 إيقاف/تنظيف
```bash
docker stop aeroplan-acc && docker rm aeroplan-acc
```

### 2.7 معيار القبول
- build exit 0.
- healthz = 200.
- smoke 7/7 pass.
- restore verified (counts match).

### 2.8 حقول الدليل
- Docker version، image digest، container ID.
- healthz response body + status.
- smoke checklist (7 items) with pass/fail.
- backup/restore commands + counts.

## 3. بيانات شركة (Company Data Acceptance)
### 3.1 إعداد fixture
1. تجهيز بيانات شركة (aircraft، flights، maintenance records، defects) في بيئة معزولة.
2. استيراد عبر `/api/imports` أو seed script (`selfhost/seed-sample-data.mjs` كمرجع).
3. تحقق من counts (aircraft N، flights M).

### 3.2 سيناريوهات AMOS
- **S1 OOOI ingest:** استيراد OOOI (3 messages) → 0 duplicates، journal entries.
- **S2 maintenance planning:** إنشاء planning item + approval (submit/review/approve) → state approved.
- **S3 return-to-lessor package:** generate package → readiness badge + blockers list (إن وُجدت).
- **S4 lessor portal:** issue token → open link → read-only JSON/CSV.
- **S5 predictive maintenance:** open panel → aircraft rows + components at risk (إن وُجدت).
- **S6 aircraft status report:** `/api/aircraft-status` → summary counts match fleet.

### 3.3 مراجعة مستقلة + signoff
- QA/عميل يراجع كل سيناريو.
- signoff موقَّع (اسم، دور، تاريخ).
- defects log (P1=0 مطلوب).

### 3.4 معيار القبول
- كل سيناريو S1–S6 pass.
- P1 defects = 0.
- signoff موقَّع.

### 3.5 حقول الدليل
- fixture description (N aircraft، M flights).
- سيناريو results (S1–S6) pass/fail.
- defects log.
- signoff (اسم، دور، تاريخ، توقيع).

## 4. SLO (PostgreSQL multi-tenant)
### 4.1 أهداف (اقتراح)
- p95 latency reads < 500ms، writes < 1s.
- availability 99.5%.
- RLS isolation 100% (`pg-rls-test`).

### 4.2 أوامر
```bash
# RLS isolation
DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:5432/postgres" node scripts/pg-rls-test.mjs
# expected: {"ok":true,...}
# load test (example with autocannon)
npx autocannon -c 10 -d 60 http://127.0.0.1:3000/api/health
# capture p95
```

### 4.3 معيار القبول
- SLO محقق على 7 أيام متواصلة.
- RLS test ok:true.

### 4.4 حقول الدليل
- load test report (p50/p95/p99، RPS).
- 7-day monitoring screenshot/export.
- RLS test output.

## 5. تحديث التقدم
بعد كل بند:
1. إضافة checkpoint في `docs/PROGRESS_STATE.json` (status=operational_accepted أو software_verified appropriately).
2. إضافة entry في `docs/IMPLEMENTATION_PROGRESS_AR.md`.
3. `finalClosure` يبقى `false` حتى اكتمال 1–4.

## 6. قاعدة "لا فحص غير منفَّذ"
- لا تسجل PASS لفحص لم يُنفَّذ.
- استخدم BLOCKED/NOT_RUN مع سبب.
- Evidence fields إلزامية (command، exit code، output، executed by، date).
EOF
echo done
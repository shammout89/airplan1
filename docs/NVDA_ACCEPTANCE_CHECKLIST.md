# قائمة قبول NVDA (يدوية) — AeroPlan

**الحالة:** Blocked — محاولة تنفيذ 2026-12-16 لم تكتمل. NVDA غير مثبت على مضيف Windows هذا، ولا يوجد خادم AeroPlan يعمل. هذه القائمة هي إجراء قبول يدوي على Windows host.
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

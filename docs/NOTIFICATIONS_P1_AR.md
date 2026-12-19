# P1-4 — إشعارات البريد/push

## ما أُنجز

- **`lib/notifications.ts`**: إضافة إشارات (signals) لـ:
  - شهادات الطائرة (`aircraft_certificate`) منتهية أو قريبة الانتهاء (≤30 يومًا) عبر `certificateStatus`.
  - استحقاقات توجيهات إلزامية (`ad_compliance` بـ `dueDate` ≤30 يومًا، و`ad_directive` نشط بـ `deadline` ≤30 يومًا دون تكرار عند وجود صف امتثال).
  - الأعطال المؤجّلة (موجود مسبقًا).
- كل إشارة تصبح `alert_incident` (مفتاح SHA-256) وتنشئ `notification_job` لكل مستلم مؤهل (admin/planner) مع `cycle` و`slot` (reminderHours)، ما يمنع إشعارًا يوميًا مكررًا.
- **سجل إرسال (send log)**: `notification_job` (state queued/sending/sent/transient/dead/uncertain, attempts, acceptedAt, deliveryNote) و`webhook_delivery` (pending/delivered/failed, attempts, lastStatus).
- **`lib/webhooks.ts`**: `emitWebhookEvent` يضع `webhook_delivery` في قائمة الانتظار (already); `sealWebhookSecret`/`webhookSecret`/`webhookKeyId` لاشتراك موقّع.
- **اختبار تكامل** `tests/notifications-p1.integration.mjs` (13 فحصًا): بذار شهادة/AD/عطل مستحق، تقييم → وظائف، إعادة تقييم → لا تكرار، claim + settle بمرسل وهمي → state sent + acceptedAt في السجل، اشتراك webhook → delivery في قائمة الانتظار.

## الاختبارات المنفذة

- `bun tests/notifications-p1.integration.mjs` — 13 فحصًا، exit 0.
- `bun x tsc --noEmit` — exit 0.
- `bun tests/i18n-english.test.mjs` — 4211 سلسلة، 0 فشل.
- `bun run build` — Build complete.

## القيود

- بيانات اختبار اصطناعية فقط؛ لم يُجرَّب تسليم SMTP فعلي (مرسل وهمي فقط).
- الإشارات لـ AD/الشهادات مبنية على حقول `deadline`/`dueDate`/`expiryDate` (لا تحليل امتثال completions).
- التغييرات غير ملتزمة وغير مرفوعة؛ `finalClosure=false`.
- قبول الشركة الحقيقية/التشغيلي يبقى معلقًا.

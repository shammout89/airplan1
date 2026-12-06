# AeroPlan P2.3 — ربط مصدر ACARS الخارجي بمسار استقبال OOOI

## الهدف

المسار `POST /api/ingest/oooi` كان يستقبل عقد OOOI الكنسي فقط، ويترك تحويل صيغة مزوّد
ACARS للجهة المشغّلة. هذه الشريحة تربط **مصدر ACARS خارجيًا موثّقًا** بالمسار نفسه:

- برقية ARINC 620 / SITA نصية خام يُرسلها وسيط ACARS.
- رسالة JSON من مزوّد حركة/هبوط (حقول `registration`/`flightNumber`/`out`…).
- ظرف موحّد `format: "acars.v1"` يحمل المزوّد وتاريخ الدفعة والرسائل.

كل رسالة تُحوَّل إلى العقد الكنسي ثم تمر على `normalizeOooiMessage` ودفتر الاستقبال
`integration_event` و`postActualFlight` نفسها؛ لا مسار كتابة موازٍ.

## المصادقة

- `Authorization: Bearer aero_<43 حرفًا>` من رمز استقبال صادر لمساحة عمل الموصلات.
- الإصدار: الإعدادات ← استقبال OOOI، أو `POST /api/ingest-tokens` بحساب مدير النظام.
- يُخزَّن SHA-256 فقط، والرمز يُعرض مرة واحدة، والإلغاء فوري ومسجّل في التدقيق.
- لا جلسة متصفح ولا فحص Origin في هذا المسار؛ الرمز هو المصادقة الوحيدة.

## توقيع الطلب (API موقّع)

الظرف `acars.v1` **يجب** أن يكون موقّعًا، إضافة إلى رمز الاستقبال:

| الترويسة | القيمة |
|---|---|
| `Authorization` | `Bearer aero_…` |
| `X-AeroPlan-Timestamp` | ثواني Unix UTC |
| `X-AeroPlan-Signature` | `v1=<Base64(HMAC-SHA256(token, "<timestamp>.<body>"))>` |

- `<body>` هو **البايتات المرسلة حرفيًا** كما هي في الطلب، وليس JSON معاد ترميزه.
- المفتاح هو رمز الاستقبال نفسه؛ إلغاء الرمز يوقف التوقيع فورًا، والتدوير = إصدار رمز جديد.
- نافذة السماحية 300 ثانية؛ الطابع القديم أو التوقيع المغلوط أو المعدّل يرد 401 ولا يكتب شيئًا.
- عقد OOOI الكنسي المباشر (بلا `format`) يبقى على رمز Bearer فقط للبوابات القائمة.

مثال Node:

```js
const raw = JSON.stringify(envelope);
const ts = String(Math.floor(Date.now()/1000));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(token), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ts + '.' + raw)));
const signature = 'v1=' + Buffer.from(mac).toString('base64');
await fetch(base + '/api/ingest/oooi', {method:'POST', headers:{'Content-Type':'application/json', authorization:'Bearer '+token, 'X-AeroPlan-Timestamp':ts, 'X-AeroPlan-Signature':signature}, body:raw});
```

مثال OpenSSL:

```bash
TS=$(date +%s)
SIG="v1=$(printf '%s.%s' "$TS" "$(cat envelope.json)" | openssl dgst -sha256 -hmac "$TOKEN" -binary | base64 -w0)"
curl -sS -X POST "$BASE/api/ingest/oooi"   -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json"   -H "X-AeroPlan-Timestamp: $TS" -H "X-AeroPlan-Signature: $SIG"   --data-binary @envelope.json
```

## العقد

`POST /api/ingest/oooi` مع `Content-Type: application/json`، أقصى 512 KiB و1–200 رسالة.

```json
{
  "format": "acars.v1",
  "provider": "SITA",
  "date": "2026-11-05",
  "confirmOpening": true,
  "openingAsOf": "2026-11-01T00:00:00.000Z",
  "messages": ["QU AMMCZXS\n.AMM1XBA 051200\nAGM\nAN SYN-A\n-  /FLT SV900/DEP AAA/ARR BBB\n-  /OUT 1015/OFF 1025/ON 1205/IN 1215"]
}
```

| حقل الظرف | إلزامي | القاعدة |
|---|---|---|
| `format` | نعم | `acars.v1` حصرًا |
| `provider` | نعم | 2–40 حرفًا (SITA، ARINC، …) |
| `date` | لا | `YYYY-MM-DD` (UTC) — تاريخ أساس أوقات HHMM في البرقيات النصية |
| `messages` | نعم | 1–200؛ كل عنصر نص برقية أو كائن JSON |
| `confirmOpening` / `openingAsOf` | لا | bootstrap فقط لأول قطاع على عدادات غير مفتوحة؛ يُطبَّقان على الرسائل التي لا تحددهما |

### برقية ARINC 620 / SITA

```
QU AMMCZXS
.AMM1XBA 051200
AGM
AN SYN-A
-  /FLT SV900/DEP AAA/ARR BBB
-  /OUT 1015/OFF 1025/ON 1205/IN 1215
-  /FOB 12400
```

- `AN`/`REG` = تسجيل الطائرة، `/FLT` = رقم الرحلة، `/DEP` و`/ARR` (أو `/ORG`/`/DES`) = المحطتان.
- `/OUT` `/OFF` `/ON` `/IN` بصيغة `HHMM` UTC على تاريخ `date`، وإذا تخطى وقتٌ منتصف الليل
  يُزاح هو وما بعده يومًا واحدًا تلقائيًا (OUT 2330 → IN 0035 = 65 دقيقة حجب).
- `/FOB` يُقرأ ولا يُرحَّل ضمن الرحلة (لا حقل وقود في عقد OOOI).
- `referenceDate` يُشتق من `date`، وبدونه من تاريخ اليوم UTC.

### رسالة JSON من المزوّد

```json
{
  "format": "acars.v1",
  "provider": "ARINC",
  "messages": [{
    "messageId": "ARINC-77",
    "registration": "SYN-A",
    "flightNumber": "SV901",
    "from": "BBB",
    "to": "CCC",
    "out": "2026-11-06T08:00:00.000Z",
    "off": "2026-11-06T08:10:00.000Z",
    "on": "2026-11-06T08:50:00.000Z",
    "in": "2026-11-06T09:00:00.000Z",
    "cycles": 1
  }]
}
```

تُقبل مرادفات المزوّدين (`origin`/`destination`، `outTime`/`takeoff`/`landing`/`blockIn`،
`tail`/`tailNumber`، الطوابع Unix بالثواني أو المللي ثانية) كما في `lib/acars.ts`.

## قواعد التحويل

1. `messageId` هو `externalId` عند وجوده؛ وإلا `ACARS-<provider>-<registration>-<flight>-<OUT ISO>`.
2. الرسالة الجزئية داخل `acars.v1` (بلا OUT/OFF/ON/IN الأربعة، مثل `TAKEOFF_REPORT`) تُرفض 400
   برسالة «جزئية» ولا تُسجَّل؛ لا يُحتسب قطاع ناقص. البديل للبوابات التي ترسل مراحل منفصلة
   هو العقد الكنسي (0.64.0): أرسل كل مرحلة برسالة تحمل `sectorKey` نفسه، وتُجمَّع وتُرحّل مرة واحدة.
3. الترتيب OUT ≤ OFF ≤ ON ≤ IN والمدد (طيران 1–2880 دقيقة، حجب ≥ طيران) تُفحص في العقد الكنسي.
4. المرجع الافتراضي للقطاع = `externalId`، والدورات = 1 ما لم تُرسل.
5. الرسالة نفسها (نفس الهوية ونفس البصمة) عند إعادة الإرسال = `duplicate` بلا رحلة ثانية؛
   ونفس الهوية ببيانات مختلفة = `conflict` ويحتاج تصحيحًا معتمدًا.
6. ما ترفضه قواعد الطائرة (صيانة/MEL/تسلسل عدادات) يُسجَّل `failed` ولا يُعتمد تلقائيًا.

## الاستجابة

```json
{"received":1,"applied":1,"duplicate":0,"conflict":0,"invalid":0,"failed":0,"pending":0,
 "messages":[{"externalId":"…","reference":"…","airborneMinutes":100,"state":"applied","journalState":"applied","flightId":"…","eventId":"…","error":""}]}
```

أخطاء الظرف/الرسالة = 400، الرمز غير الصالح أو الملغى = 401، رمز مساحة أخرى = 403،
نافذة الاستعادة = 503، تجاوز الحجم = 413.

## خطوات الربط التشغيلي

1. أصدر رمز استقبال من الإعدادات ← استقبال OOOI (مرة واحدة، انسخه إلى خزنة أسرار الوسيط).
2. اضبط وسيط ACARS على `POST https://<host>/api/ingest/oooi` مع
   `Authorization: Bearer <token>` و`Content-Type: application/json` وظرف `acars.v1`.
3. أرسل برقية اختبارية لقطاع معروف، ثم راجع شاشة الخدمات/دفتر الاستقبال للنتيجة.
4. راقب `last_used_at` في قائمة الرموز، وألغِ الرمز فورًا عند تغيير الوسيط.
5. بعد استعادة نسخة احتياطية أعد إصدار الرمز (الرموز ليست ضمن النسخة).

## التحقق المُنفَّذ

`node tests/acars-oooi-connection.integration.mjs` → 27 فحصًا على SQLite حقيقي عبر مسار
الرمز نفسه: رفض بلا رمز، برقية SITA خام موقّعة تُرحّل رحلة وتحرّك العدادات، إعادة إرسال
`duplicate` بلا رحلة ثانية، رسالة ARINC JSON بمعرّفها، عبور منتصف الليل (45 دقيقة)،
ورفض البرقية الجزئية وظرف غير مدعوم/مزوّد مفقود/تاريخ خاطئ/رسالة ناقصة دون أي كتابة،
ورفض التوقيع المفقود/المغلوط/الطابع القديم/الحمولة المعدّلة (401).

## حدود لم تُختبر

- لا اتصال شبكي فعلي ببوابة SITA/ARINC أو مزوّد؛ الرسائل اصطناعية عبر الوسيط نفسه.
- لا توقيع/شهادة مزوّد ولا OAuth؛ الرمز هو المصادقة.
- لا وقود/موقع/PIREP في هذا المسار. الاستقبال الجزئي التدريجي متاح في العقد الكنسي عبر
  `sectorKey` (0.64.0)، لا داخل ظرف `acars.v1`.
- لا فحص Windows/Docker أو نشر سحابي في هذه الجولة.

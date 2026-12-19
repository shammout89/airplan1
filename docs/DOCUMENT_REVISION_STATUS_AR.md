# P1-2 — مراجعة إصدارات الوثائق وتقرير حالة الصلاحية

## ما أُنجز

- **مراجعة الإصدارات ضمن Documents** (بدون تغيير مخطط قاعدة البيانات):
  - `lib/document-status.ts` يبني صفوف الإصدارات لكل وثيقة مرتّبة من الأحدث، مع:
    - `status`: `current` للإصدار المنشور النشط (`activeVersionId`)، `previous` لمنشور سابق، `unpublished` لغير المنشور.
    - `date`: تاريخ رفع الإصدار (`document_versions.created`)، و`publishedAt` وقت النشر.
    - `revisions` تحفظ كل الإصدارات السابقة، و`historyCount`.
  - شاشة `app/components/Documents.tsx`:
    - عمود «تاريخ الإصدار» في جدول الإصدارات، وترتيب الأحدث أولًا.
    - وسم «المنشور الحالي (الأحدث)» للإصدار النشط، مع بقاء «منشور سابق» و«غير منشور» للتاريخ.
    - رابطان لتصدير حالة الصلاحية JSON وCSV.
- **تقرير حالة الصلاحية (مستوحى من ATA Spec 2500)** عبر `GET /api/documents`:
  - `?report=airworthiness`: JSON بعقد `aeroplan.airworthiness-status.v1` يتضمن `generatedAt`، وملخصًا (`documents`, `current`, `inReview`, `draft`, `revisions`)، وصفًا لكل وثيقة: الرمز، العنوان، التصنيف، حالة سير العمل، الحالة، الإصدار الحالي المنشور وتاريخه وبصمته، أحدث إصدار، عدد الإصدارات، التاريخ الكامل للإصدارات، والروابط.
  - `?report=airworthiness&format=csv` (أو `?format=csv`): ملف CSV بترميز UTF-8 BOM وبأعمدة حالة قابلة للربط الخارجي، يشمل `revisionHistory` بصيغة `R2 [current] ...; R1 [previous] ...`.
  - القيم مشتقة من نفس حقول الشاشة (`state`, `activeVersionId`, `published`, `versions`)؛ وتُطبَّق نفس صلاحيات الرؤية: غير المحرر لا يرى إلا الوثائق ذات إصدار منشور والإصدارات المنشورة فقط.
  - تقرير غير معروف يعيد 404.

## الاختبارات المنفذة

- `bun tests/documents-status.integration.mjs` — 76 فحصًا، exit 0: رفع R1 واعتماده، رفع R2 كمسودة مع بقاء R1 منشورًا، اعتماد R2 ليصبح الأحدث مع بقاء R1 في التاريخ، تطابق تقرير JSON وCSV مع بيانات الشاشة، وإخفاء المسودات عن دور العرض.
- `bun tests/component-documents.integration.mjs` — 80 فحصًا، exit 0.
- `bun x tsc --noEmit` — exit 0.
- `bun tests/i18n-english.test.mjs` — 4201 سلسلة، 0 فشل.
- `bun run build` — Build complete.

## القيود

- اختبار التكامل ببيانات اصطناعية فقط؛ لم تُفحص شاشة Documents بصريًا في المتصفح.
- التصدير للقراءة فقط ومستوحى من ATA Spec 2500، وليس شهادة مطابقة رسمية للمواصفة.
- تاريخ الإصدار هو تاريخ الرفع (`created`)؛ لا يوجد حقل تاريخ إصدار تشريعي منفصل.
- قبول الشركة الحقيقية/التشغيلي يبقى معلقًا، و`finalClosure=false`.

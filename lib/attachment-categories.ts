// تصنيفات المرفقات (الوثائق الواجب ارفاقها) — قائمة مُدارة من «الإعدادات ← تهيئة النظام»
// وتظهر في أي نموذج يحتاج إلى ارفاق مستندات (عقود الإيجار، ...). كل تصنيف يحدد
// اسم الوثيقة وقيود الامتداد/الحجم. مرفق واحد لكل تصنيف (cardinality = 1).
// لا إلزام (اختياري). التعطيل يُخفي التصنيف من القائمة مع بقاء مرفقاته في
// السجلات القديمة. لا حذف — التعطيل فقط لحماية السجلات، وكل حفظ ينشئ إصدارًا موثقًا.
// حد 60 تصنيفًا (كما في lessors/certificate_types).

export type AttachmentCategoryItem = {
  id: string;
  label: string;
  active: boolean;
  builtin: boolean;
  extensions: string[]; // allowed extensions (lowercase, without dot)
  maxSizeMB: number; // max size in MB
};

type RawItem = { id?: unknown; label?: unknown; active?: unknown; extensions?: unknown; maxSizeMB?: unknown };
type RawList = { items?: RawItem[] };
type Setting = { data?: { items?: unknown } };

export const MAX_ATTACHMENT_CATEGORIES = 60;
export const MAX_ATTACHMENT_CATEGORY_LABEL = 80;
export const MAX_ATTACHMENT_SIZE_MB = 100;
export const MIN_ATTACHMENT_SIZE_MB = 1;
export const DEFAULT_ATTACHMENT_SIZE_MB = 10;
export const DEFAULT_ATTACHMENT_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg'];

export const ALLOWED_ATTACHMENT_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'png', 'jpg', 'jpeg', 'gif', 'bmp', 'tiff', 'txt', 'csv', 'zip', 'rar', '7z'];

export const ATTACHMENT_MODELS: {key:string;label:string}[] = [
 {key:'aircraft',label:'الطائرات'},
 {key:'task',label:'المهام (الصيانة)'},
 {key:'flight',label:'الرحلات'},
 {key:'defect',label:'الأعطال والمؤجلات'},
 {key:'technical_revision',label:'المتطلبات الفنية — إصدار'},
 {key:'applicability',label:'المتطلبات الفنية — انطباق'},
 {key:'technical_execution',label:'المتطلبات الفنية — تنفيذ'},
 {key:'airworthiness_directive',label:'التوجيهات (Airworthiness Directives)'},
 {key:'component',label:'المكونات (المحركات/APU)'},
 {key:'movement',label:'حركات المكونات'},
 {key:'unit_service',label:'صيانة وعمرة الوحدات'},
 {key:'unit_correction',label:'تصحيح عدادات الوحدات'},
 {key:'unit_classification',label:'تصنيف المحركات/APU'},
 {key:'unit_usage',label:'استخدام المحركات/APU'},
 {key:'certificate',label:'الشهادات'},
 {key:'lease_contract',label:'عقود الإيجار'},
 {key:'document',label:'المستندات'},
 {key:'material',label:'طلبات المواد'},
 {key:'inventory',label:'المخزون'},
 {key:'stock_move',label:'حركات المخزون'},
 {key:'assembly',label:'التجميعات'},
 {key:'package',label:'حزم العمل'},
 {key:'manual_execution',label:'بطاقات العمل (Manual Execution)'},
 {key:'correction_request',label:'طلبات التصحيح'},
 {key:'deferral',label:'التأجيل (Deferral)'},
 {key:'deferral_extension',label:'تمديد التأجيل'},
 {key:'defect_extension',label:'تمديد العطل'},
 {key:'schedule_variation',label:'تسامحات الاستحقاق'},
 {key:'rectification',label:'الإصلاح وإغلاق العطل'},
 {key:'quality',label:'الجودة'},
 {key:'engineering',label:'الهندسة'},
 {key:'planning',label:'التخطيط (Forecast/Packages/Resources)'},
 {key:'reliability',label:'الموثوقية'},
 {key:'program',label:'البرامج (Programs)'},
 {key:'execution',label:'التنفيذ (Execution)'},
];

export const CUSTOM_ATTACHMENT_CATEGORY_PATTERN = /^custom_[A-Za-z0-9_-]{1,40}$/;

export const defaultAttachmentCategoryItems: AttachmentCategoryItem[] = [];

export function normalizeAttachmentCategoryList(
  raw: RawList | undefined,
  prior?: RawList,
): { items: AttachmentCategoryItem[] } {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items) || raw.items.length < 1 || raw.items.length > MAX_ATTACHMENT_CATEGORIES) {
    throw Error('قائمة تصنيفات المرفقات غير صالحة — أضف تصنيفًا واحدًا على الأقل بحد ' + MAX_ATTACHMENT_CATEGORIES);
  }
  const items: AttachmentCategoryItem[] = raw.items.map((it, n: number) => {
    const id = String(it?.id || '').trim();
    const label = String(it?.label || '').normalize('NFC').trim().replace(/\s+/g, ' ');
    if (!CUSTOM_ATTACHMENT_CATEGORY_PATTERN.test(id)) throw Error('معرّف التصنيف رقم ' + (n + 1) + ' غير صالح — التصنيفات المضافة تبدأ بـ custom_');
    if (!label || label.length > MAX_ATTACHMENT_CATEGORY_LABEL || /[\x00-\x1f\x7f]/.test(label)) throw Error('تسمية التصنيف رقم ' + (n + 1) + ' مطلوبة بحد ' + MAX_ATTACHMENT_CATEGORY_LABEL + ' حرفًا دون رموز تحكم');
    // extensions
    const rawExt = Array.isArray(it?.extensions) ? (it.extensions as unknown[]) : [];
    const extSet = new Set<string>();
    for (const e of rawExt) {
      const v = String(e || '').trim().toLowerCase().replace(/^\./, '');
      if (!v) continue;
      if (!ALLOWED_ATTACHMENT_EXTENSIONS.includes(v)) throw Error('امتداد غير مدعوم في التصنيف رقم ' + (n + 1) + ': ' + v);
      extSet.add(v);
    }
    if (extSet.size < 1) throw Error('حدد امتدادًا واحدًا على الأقل للتصنيف رقم ' + (n + 1));
    const extensions = [...extSet];
    // maxSizeMB
    const m = Number(it?.maxSizeMB);
    const maxSizeMB = Number.isFinite(m) && m >= MIN_ATTACHMENT_SIZE_MB && m <= MAX_ATTACHMENT_SIZE_MB ? Math.round(m) : DEFAULT_ATTACHMENT_SIZE_MB;
    return { id, label, active: it?.active !== false, builtin: false, extensions, maxSizeMB };
  });
  const ids = new Set<string>(), labels = new Set<string>();
  for (const it of items) {
    if (ids.has(it.id)) throw Error('معرّف التصنيف مكرر: ' + it.id);
    const key = it.label.toLocaleLowerCase('ar');
    if (labels.has(key)) throw Error('تسمية التصنيف مكررة: ' + it.label);
    ids.add(it.id);
    labels.add(key);
  }
  if (Array.isArray(prior?.items) && prior.items.length) {
    for (const oldItem of prior.items) {
      if (!items.find((i) => i.id === oldItem?.id)) throw Error('لا يمكن حذف تصنيف قائم؛ استخدم التعطيل لحماية المرفقات المسجلة به');
    }
  }
  return { items };
}

export function attachmentCategoriesFromSetting(setting: Setting | undefined): AttachmentCategoryItem[] {
  const raw = setting?.data?.items;
  if (!Array.isArray(raw)) return defaultAttachmentCategoryItems.map((i) => ({ ...i }));
  const items: AttachmentCategoryItem[] = [], ids = new Set<string>();
  for (const it of raw) {
    if (!it || typeof it !== 'object') continue;
    const id = String((it as RawItem).id || '').trim();
    if (!CUSTOM_ATTACHMENT_CATEGORY_PATTERN.test(id) || ids.has(id)) continue;
    ids.add(id);
    const label = String((it as RawItem).label || '').normalize('NFC').trim().replace(/\s+/g, ' ').replace(/[\x00-\x1f\x7f]/g, '').slice(0, MAX_ATTACHMENT_CATEGORY_LABEL);
    const rawExt = Array.isArray((it as RawItem).extensions) ? ((it as RawItem).extensions as unknown[]) : [];
    const extSet = new Set<string>();
    for (const e of rawExt) {
      const v = String(e || '').trim().toLowerCase().replace(/^\./, '');
      if (ALLOWED_ATTACHMENT_EXTENSIONS.includes(v)) extSet.add(v);
    }
    const extensions = extSet.size ? [...extSet] : [...DEFAULT_ATTACHMENT_EXTENSIONS];
    const m = Number((it as RawItem).maxSizeMB);
    const maxSizeMB = Number.isFinite(m) && m >= MIN_ATTACHMENT_SIZE_MB && m <= MAX_ATTACHMENT_SIZE_MB ? Math.round(m) : DEFAULT_ATTACHMENT_SIZE_MB;
    items.push({ id, label: label || id, active: (it as RawItem).active !== false, builtin: false, extensions, maxSizeMB });
  }
  return items.slice(0, MAX_ATTACHMENT_CATEGORIES);
}

// قاعدة التحقق من ملف مقابل تصنيف.
export function attachmentCategoryFileError(
  category: AttachmentCategoryItem | undefined,
  fileName: string,
  size: number,
): string {
  if (!category) return 'التصنيف غير معروف';
  const ext = String(fileName || '').split('.').pop()?.toLowerCase() || '';
  if (!ext || !category.extensions.includes(ext)) {
    return 'الامتداد غير مسموح لهذا التصنيف. المسموح: ' + category.extensions.join(', ');
  }
  if (size <= 0) return 'ملف فارغ';
  if (size > category.maxSizeMB * 1024 * 1024) {
    return 'حجم الملف يتجاوز ' + category.maxSizeMB + ' ميجابايت';
  }
  return '';
}

// تحويل قائمة الامتدادات إلى سلسلة accept لعنصر input.
export function attachmentAcceptString(category: AttachmentCategoryItem): string {
  return category.extensions.map((e) => '.' + e).join(',');
}

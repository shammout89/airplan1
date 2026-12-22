// lib/component-status.ts — v0.27.0
// طبقة حالة وعرض نقية فوق نتائج componentLife() بدون أي تغيير في عقود الخادم:
// تقرأ فقط الشكل الذي يعيده GET /api/planning للتبويب (المكونات: {data,life,counterSource,forecast,error}).
// عتبات «قريب من الحد» موحّدة مع ممارسات برامج CAMO العالمية: نسبة استهلاك 90%، أو 90 يومًا متبقية تقويميًا.

import type { Lang } from './i18n';

const L=(lang:Lang|undefined,ar:string,en:string)=>lang==='en'?en:ar;

interface ComponentLife {
  hours?: unknown; cycles?: unknown; leftHours?: unknown; leftCycles?: unknown; leftDays?: unknown; overhaulLeftDays?: unknown; status?: unknown; limitsKnown?: unknown; sinceOverhaulHours?: unknown; sinceOverhaulCycles?: unknown;
  [key: string]: unknown;
}
interface ComponentDataRow {
  name?: unknown; partNumber?: unknown; serialNumber?: unknown; category?: unknown; condition?: unknown; location?: unknown;
  installation?: {aircraftId?: unknown; position?: unknown; date?: unknown} | null;
  totalHours?: unknown; totalCycles?: unknown; limitHours?: unknown; limitCycles?: unknown; expiryDate?: unknown;
  reference?: unknown; notes?: unknown; directiveRefs?: unknown; releaseDocType?: unknown; releaseDocNumber?: unknown;
  releaseDocIssuer?: unknown; releaseDocDate?: unknown; ownershipClass?: unknown; ownershipParty?: unknown;
  acqSupplier?: unknown; acqDate?: unknown; acqReference?: unknown; svDate?: unknown; svFacility?: unknown;
  svWorkscope?: unknown; svReference?: unknown; svCount?: unknown; btbConfirmed?: unknown; custom?: unknown;
  configurationVersion?: unknown; modificationStatus?: unknown; model?: unknown; manufacturer?: unknown;
  assembly?: unknown; ata?: unknown;
  [key: string]: unknown;
}
export interface ComponentRow {
  id?: string; code?: string; state?: string; etag?: string; created?: string; error?: unknown;
  counterSource?: {type: string}; warnings?: {message?: string}[];
  life?: ComponentLife | null; data: ComponentDataRow; forecast?: {date?: unknown} | null;
  docFile?: {name?: unknown} | null;
  [key: string]: unknown;
}
export const COMPONENT_CRITICAL_PERCENT=90;
export const COMPONENT_CRITICAL_DAYS=90;
// عتبة الشريط الكهرماني للأشرطة المرئية: الاستهلاك من 75% يرفع الراية قبل عتبة
// «قريب من الحد» (90%) لتعطي مجال تخطيط أطول — نمط AMOS/TRAX في لوحات LLP.
export const COMPONENT_WARN_PERCENT=75;
export const COMPONENT_CRITICAL_HINT=`التنبيه المبكر عند استهلاك ${COMPONENT_CRITICAL_PERCENT}% من أي حد أو بقاء ${COMPONENT_CRITICAL_DAYS} يومًا أو أقل على الحد التقويمي`;

const num=(v:unknown)=>{if(v===''||v===null||v===undefined)return null;const n=Number(v);return Number.isFinite(n)?n:null};

// نسبة الاستهلاك من الحد (0–999%) أو null عند غياب الحد أو القيمة
export function consumedPercent(used:unknown,limit:unknown):number|null{
 const u=num(used),l=num(limit);
 if(u===null||l===null||l<=0)return null;
 return Math.min(999,Math.round((u/l)*1000)/10);
}
const PERCENT_DIMS:{label:string,en:string,used:string,limit:string}[]=[
 {label:'الساعات',en:'Hours',used:'hours',limit:'limitHours'},
 {label:'الدورات',en:'Cycles',used:'cycles',limit:'limitCycles'},
 {label:'العمرة — ساعات',en:'Overhaul — hours',used:'sinceOverhaulHours',limit:'overhaulLimitHours'},
 {label:'العمرة — دورات',en:'Overhaul — cycles',used:'sinceOverhaulCycles',limit:'overhaulLimitCycles'}];
export function componentMaxConsumedPercent(row:ComponentRow):number|null{
 const life=row?.life,limits=row?.data||{};
 const values=PERCENT_DIMS.map(d=>consumedPercent(life?.[d.used],limits[d.limit])).filter((n):n is number=>n!==null);
 return values.length?Math.max(...values):null;
}
export function componentPercentLabels(row:ComponentRow,lang:Lang='ar'):string[]{
 const life=row?.life,limits=row?.data||{};
 return PERCENT_DIMS.map(d=>{const p=consumedPercent(life?.[d.used],limits[d.limit]);return p===null?null:`${L(lang,d.label,d.en)} ${p}%`}).filter((v):v is string=>!!v);
}
// أشرطة الاستهلاك المرئية: لكل بُعد له حد مسجل شريط عرضه نسبة الاستهلاك
// (مقيّدة للعرض إلى 100% والقيمة تبقى غير مقيّدة) ولوّنه بحسب العتبات:
// أحمر ≥ 90% أو تجاوز، كهرماني ≥ 75%، أخضر ما دون — بدون أي احتساب جديد،
// فقط قراءة لlife/data الجاهزتين من الخادم.
export function componentBars(row:ComponentRow,lang:Lang='ar'):{label:string,percent:number,width:number,cls:string}[]{
 const life=row?.life,limits=row?.data||{};
 return PERCENT_DIMS.map(d=>{
  const p=consumedPercent(life?.[d.used],limits[d.limit]);
  if(p===null)return null;
  const cls=p>=COMPONENT_CRITICAL_PERCENT?'overdue':p>=COMPONENT_WARN_PERCENT?'soon':'ok';
  return {label:L(lang,d.label,d.en),percent:p,width:Math.min(100,p),cls};
 }).filter((v):v is {label:string,percent:number,width:number,cls:string}=>v!==null);
}
export function componentMinRemainingDays(life:ComponentLife | null | undefined):number|null{
 const values=[life?.leftDays,life?.overhaulLeftDays].map(num).filter((n):n is number=>n!==null);
 return values.length?Math.min(...values):null;
}

export type ComponentStatusId='expired'|'critical'|'within'|'no_limits'|'error';
const STATUS_LABELS:Record<ComponentStatusId,string>={expired:'بلغ حد العمر',critical:'قريب من الحد',within:'ضمن الحدود المسجلة',no_limits:'لا حدود مسجلة',error:'تعذر احتساب العمر'};
const STATUS_LABELS_EN:Record<ComponentStatusId,string>={expired:'Life limit reached',critical:'Near limit',within:'Within recorded limits',no_limits:'No recorded limits',error:'Unable to calculate life'};
const statusLabel=(id:ComponentStatusId,lang:Lang|undefined)=>L(lang,STATUS_LABELS[id],STATUS_LABELS_EN[id]);
// الحالة ثلاثية المستويات بدل الثنائية القديمة (expired/within): المستوى الأوسط
// يقابل النطاق الكهرماني في الأنظمة العالمية ويُشتق من أقصى نسبة استهلاك أو أقرب حد تقويمي.
export function componentStatus(row:ComponentRow,lang:Lang='ar'):{id:ComponentStatusId,cls:string,label:string}{
 const row_=row||{};
 if(row_.error||!row_.life)return {id:'error',cls:'unknown',label:statusLabel('error',lang)};
 if(row_.life.status==='expired')return {id:'expired',cls:'overdue',label:statusLabel('expired',lang)};
 const pct=componentMaxConsumedPercent(row_),days=componentMinRemainingDays(row_.life);
 if(pct!==null&&pct>=COMPONENT_CRITICAL_PERCENT)return {id:'critical',cls:'soon',label:statusLabel('critical',lang)};
 if(days!==null&&days>0&&days<=COMPONENT_CRITICAL_DAYS)return {id:'critical',cls:'soon',label:statusLabel('critical',lang)};
 if(!row_.life.limitsKnown)return {id:'no_limits',cls:'closed',label:statusLabel('no_limits',lang)};
 return {id:'within',cls:'ok',label:statusLabel('within',lang)};
}
export function componentSummary(components:ComponentRow[]):{total:number,expired:number,critical:number,within:number,no_limits:number,error:number}{
 const s={total:0,expired:0,critical:0,within:0,no_limits:0,error:0};
 for(const c of components||[]){s.total++;s[componentStatus(c).id]++}
 return s;
}

export type ComponentFilters={query?:string,aircraft?:string,category?:string,condition?:string,status?:string,doc?:string,btb?:string,ownership?:string,sort?:string,dir?:'asc'|'desc'};
const STATUS_RANK:Record<ComponentStatusId,number>={expired:0,critical:1,error:2,within:3,no_limits:4};
// ترتيب رؤوس الأعمدة (0.34.0): كل عمود في جدول الأسطول قابل للفرز بالنقر مع عكس الاتجاه —
// أوضاع إضافية لحالة المستند (صالح ثم محجوز ثم مشتبه بها ثم مستبعد) والموقع (المركب قبل المخزن)
// بأسلوب جداول AMOS/TRAX، والاتجاه الافتراضي لكل وضع هو الأنسب لقراءة مدير الصيانة.
export const COMPONENT_SORT_LABELS:Record<string,string>={urgency:'الأقرب للحد أولًا',name:'حسب الاسم',tsn:'الأعلى استخدامًا TSN',condition:'حسب حالة المستند',location:'حسب الطائرة والموقع'};
const CONDITION_RANK:Record<string,number>={serviceable:0,quarantine:1,suspected:2,scrapped:3};
// تصفية وترتيب واعي بالاستعجال: بلغ الحد أولًا ثم قريب من الحد ثم تعذر الاحتساب
// (جودة بيانات تستدعي مراجعة) ثم ضمن الحدود ثم بلا حدود؛ التفريق الداخلي بأقرب متبقي ثم الاسم.
export function filterComponents(components:ComponentRow[],aircraftList:ComponentRow[],f:ComponentFilters):ComponentRow[]{
 const q=(f.query||'').trim().toLowerCase();
 const aircraftName=(c:ComponentRow)=>{const p=aircraftList?.find((p:ComponentRow)=>p.id===c.data.installation?.aircraftId);return String(p?.data?.name??p?.name??'')};
 const rows=(components||[]).filter(c=>{
  if(f.category&&c.data.category!==f.category)return false;
  if(f.condition&&c.data.condition!==f.condition)return false;
  if(f.aircraft==='uninstalled'&&c.data.installation)return false;
  if(f.aircraft&&f.aircraft!=='uninstalled'&&c.data.installation?.aircraftId!==f.aircraft)return false;
  if(f.status&&componentStatus(c).id!==f.status)return false;
  if(f.doc==='with'&&!componentDocInfo(c.data).present)return false;
  if(f.doc==='without'&&componentDocInfo(c.data).present)return false;
  if(f.btb&&componentBtbStatus(c).id!==f.btb)return false;
  if(f.ownership&&String(c.data.ownershipClass||'')!==f.ownership)return false;
  if(q){
   const hay=[c.data.name,c.data.partNumber,c.data.serialNumber,c.data.ata,c.data.location,c.data.reference,c.data.notes,aircraftName(c),c.data.installation?.position,c.data.releaseDocNumber,c.data.releaseDocIssuer,componentDocInfo(c.data).typeLabel,OWNERSHIP_CLASSES[String(c.data.ownershipClass||'')]||'',c.data.ownershipParty,c.data.acqSupplier,c.data.acqReference,...(Array.isArray(c.data.directiveRefs)?c.data.directiveRefs.map((r:ComponentRow)=>String(r?.number||'')):[]),c.data.svFacility,c.data.svWorkscope,c.data.svReference,c.docFile?.name].map(v=>String(v||'')).join(' ').toLowerCase();
   if(!hay.includes(q.toLowerCase()))return false;
  }
  return true;
 });
 const days=(c:ComponentRow)=>{const d=componentMinRemainingDays(c.life);return d===null?Number.POSITIVE_INFINITY:d};
 const byName=(a:ComponentRow,b:ComponentRow)=>String(a.data.name).localeCompare(String(b.data.name),'ar');
 const planeLabel=(c:ComponentRow)=>{const p=aircraftList?.find((p:ComponentRow)=>p.id===c.data.installation?.aircraftId);return String(p?.data?.name??p?.name??'')};
 const sorted=[...rows];
 const cmp=(a:ComponentRow,b:ComponentRow)=>{
  if(f.sort==='name')return byName(a,b);
  if(f.sort==='tsn')return (num(b.life?.hours)??-1)-(num(a.life?.hours)??-1)||(num(b.life?.cycles)??-1)-(num(a.life?.cycles)??-1)||byName(a,b);
  if(f.sort==='condition')return (CONDITION_RANK[String(a.data.condition)]??9)-(CONDITION_RANK[String(b.data.condition)]??9)||planeLabel(a).localeCompare(planeLabel(b),'ar')||byName(a,b);
  if(f.sort==='location'){const ia=a.data.installation?0:1,ib=b.data.installation?0:1;return ia-ib||planeLabel(a).localeCompare(planeLabel(b),'ar')||String(a.data.installation?.position||'').localeCompare(String(b.data.installation?.position||''),'ar')||byName(a,b);}
  return STATUS_RANK[componentStatus(a).id]-STATUS_RANK[componentStatus(b).id]||days(a)-days(b)||byName(a,b);
 };
 if(f.dir==='desc')sorted.sort((a,b)=>cmp(b,a));else sorted.sort(cmp);
 return sorted;
}
// تجميع صفوف جدول الأسطول حسب الطائرة (0.35.0): طائرة تلو أخرى بترتيب قائمة الطائرات نفسها
// ثم مجموعة «غير مركبة (مخزن)» أخيرًا — عرض قراءة فقط لا يمس التصفية أو الترتيب داخل المجموعات،
// والمجموعات الفارغة تُحذف، وكل مجموعة تحمل تسميتها وعدد سجلاتها.
export function componentGroups(rows:ComponentRow[],aircraftList:ComponentRow[],lang:Lang='ar'):{label:string,rows:ComponentRow[]}[]{
 const list=(aircraftList||[]).map((p:ComponentRow)=>({id:String(p?.id??''),label:String(p?.data?.name??p?.name??'')}));
 const groups:{label:string,rows:ComponentRow[]}[]=list.map((g:{id:string,label:string})=>({label:g.label,rows:[]}));
 const at=new Map(list.map((g:{id:string},i:number)=>[g.id,i]));
 const loose={label:L(lang,'غير مركبة (مخزن)','Uninstalled (store)'),rows:[] as ComponentRow[]};
 for(const c of rows||[]){const aid=c?.data?.installation?.aircraftId;const i=aid!=null?at.get(String(aid)):undefined;
  if(i===undefined)loose.rows.push(c);else groups[i].rows.push(c);}
 return [...groups.filter(g=>g.rows.length),...(loose.rows.length?[loose]:[])];
}

// معاينة حية داخل نموذج تسجيل المكوّن: تحاكي حساب الخادم (المتبقي = الحد − المستهلك،
// والأيام التقويمية من اليوم) وتصدر تحذيرًا قبل الحفظ عند تجاوز أي حد أو الاقتراب منه.
export function componentFormStatus(form:Record<string, unknown>,today:string,lang:Lang='ar'):{id:ComponentStatusId,label:string,cls:string,phrase:string}|null{
 if(!form)return null;
 const totalHours=num(form.totalHours),totalCycles=num(form.totalCycles);
 const limitHours=form.limitHours===''||form.limitHours==null?null:num(form.limitHours);
 const limitCycles=form.limitCycles===''||form.limitCycles==null?null:num(form.limitCycles);
 const expiry=/^\d{4}-\d{2}-\d{2}$/.test(String(form.expiryDate||''))?String(form.expiryDate):null;
 if(limitHours===null&&limitCycles===null&&expiry===null)return {id:'no_limits',cls:'closed',label:statusLabel('no_limits',lang),phrase:L(lang,'أدخل حد ساعات أو دورات أو تاريخ انتهاء ليحسب النظام المتبقي تلقائيًا مع الحفظ','Enter an hour limit, cycle limit or expiry date so the remaining life is calculated automatically on save')};
 const parts:string[]=[];let expired=false,critical=false;
 if(limitHours!==null&&totalHours!==null){
  const left=Math.round((limitHours-totalHours)*1e6)/1e6;
  if(left<=0){expired=true;parts.push(L(lang,`تجاوز حد الساعات بمقدار ${Math.abs(left)} FH`,`Exceeded the hour limit by ${Math.abs(left)} FH`))}
  else{
   const pct=consumedPercent(totalHours,limitHours);
   if(pct!==null&&pct>=COMPONENT_CRITICAL_PERCENT)critical=true;
   parts.push(L(lang,`يتبقى ${left} FH من حد الساعات${pct!==null?` (${Math.min(100,Math.round(pct))}% مستهلك)`:''}`,`Remaining ${left} FH of the hour limit${pct!==null?` (${Math.min(100,Math.round(pct))}% consumed)`:''}`));
  }
 }
 if(limitCycles!==null&&totalCycles!==null){
  const left=limitCycles-totalCycles;
  if(left<=0){expired=true;parts.push(L(lang,`تجاوز حد الدورات بمقدار ${Math.abs(left)} FC`,`Exceeded the cycle limit by ${Math.abs(left)} FC`))}
  else{
   const pct=consumedPercent(totalCycles,limitCycles);
   if(pct!==null&&pct>=COMPONENT_CRITICAL_PERCENT)critical=true;
   parts.push(L(lang,`يتبقى ${left} FC من حد الدورات${pct!==null?` (${Math.min(100,Math.round(pct))}% مستهلك)`:''}`,`Remaining ${left} FC of the cycle limit${pct!==null?` (${Math.min(100,Math.round(pct))}% consumed)`:''}`));
  }
 }
 if(expiry){
  const days=Math.round((Date.parse(expiry+'T00:00:00Z')-Date.parse(today+'T00:00:00Z'))/86400000);
  if(days<0){expired=true;parts.push(L(lang,`تجاوز الحد التقويمي منذ ${Math.abs(days)} يوم`,`Exceeded the calendar limit by ${Math.abs(days)} days`))}
  else if(days===0){expired=true;parts.push(L(lang,'الحد التقويمي اليوم — يطابق حساب الخادم (leftDays=0 منتهٍ)','Calendar limit is today — matches server calculation (leftDays=0 expired)'))}
  else{
   if(days<=COMPONENT_CRITICAL_DAYS)critical=true;
   parts.push(L(lang,`يتبقى ${days} يوم على الحد التقويمي`,`Remaining ${days} days to the calendar limit`));
  }
 }
 const id:ComponentStatusId=expired?'expired':critical?'critical':'within';
 return {id,cls:id==='expired'?'overdue':id==='critical'?'soon':'ok',label:statusLabel(id,lang),phrase:parts.length?parts.join(' · '):L(lang,'الحدود المدخلة ضمن النطاق','Entered limits are within range')};
}

// وثيقة الإصدار (0.30.0): الوثيقة المعتمدة المصاحبة للمكوّن — EASA Form 1 أو FAA 8130-3
// أو وثيقة معتمدة أخرى؛ نصوص موحّدة بين النموذج والجدول ولوحة التفاصيل والتصدير.
export const RELEASE_DOC_TYPES:Record<string,string>={easa_form1:'EASA Form 1',faa_8130_3:'FAA 8130-3',other:'وثيقة إصدار معتمدة أخرى'};
export function componentDocInfo(d:Record<string, unknown>,lang:Lang='ar'):{present:boolean,typeLabel:string,phrase:string}{
 const key=String(d?.releaseDocType||''),raw=RELEASE_DOC_TYPES[key];
 const type=raw?(key==='other'?L(lang,raw,'Other approved release document'):raw):undefined;
 if(!type)return {present:false,typeLabel:'',phrase:L(lang,'بلا وثيقة إصدار','No release document')};
 const n=String(d?.releaseDocNumber||'').trim(),issuer=String(d?.releaseDocIssuer||'').trim(),date=String(d?.releaseDocDate||'').trim();
 const parts=[type];
 if(n)parts.push(L(lang,'رقم ','No. ')+n);
 if(issuer)parts.push(L(lang,'صادرة من ','Issued by ')+issuer);
 if(date)parts.push(L(lang,'بتاريخ ','dated ')+date);
 return {present:true,typeLabel:type,phrase:parts.join(' — ')};
}
// فئة الملكية (0.32.0): مملوك / مؤجر / مستعار / تبادلي — البعد القراري الذي يعتمد عليه
// قرار إعادة تسليم الطائرات المؤجرة وجدولة البدائل، ويظهر في النموذج والجدول والتفاصيل والتصفية والتصدير.
export const OWNERSHIP_CLASSES:Record<string,string>={owned:'مملوك',leased:'مؤجر',loaned:'مستعار',exchange:'تبادلي'};
const OWNERSHIP_CLASSES_EN:Record<string,string>={owned:'Owned',leased:'Leased',loaned:'On loan',exchange:'Exchange'};
export function componentOwnershipInfo(d:Record<string, unknown>,lang:Lang='ar'):{present:boolean,label:string,phrase:string}{
 const key=String(d?.ownershipClass||''),raw=OWNERSHIP_CLASSES[key];
 if(!raw)return {present:false,label:'',phrase:L(lang,'فئة الملكية غير مسجلة','Ownership class not recorded')};
 const label=L(lang,raw,OWNERSHIP_CLASSES_EN[key]||raw);
 const party=String(d?.ownershipParty||'').trim();
 return {present:true,label,phrase:party?L(lang,`${label} — الجهة: ${party}`,`${label} — Party: ${party}`):label};
}
// مراجع الاقتناء (0.34.0): المورّد وتاريخ الاقتناء والمرجع المالي / التعاقدي — البُعد الذي
// يوثق مصدر القطعة وسلسلة الشراء ويخدم جلسات التدقيق وإعادة تسليم الطائرات المؤجرة؛
// نصوص موحّدة بين لوحة التفاصيل والبحث والتصدير بلا أي قراءة خارج السجل نفسه.
export function componentAcqInfo(d:Record<string, unknown>,lang:Lang='ar'):{present:boolean,phrase:string,reference:string}{
 const supplier=String(d?.acqSupplier||'').trim(),date=String(d?.acqDate||'').trim(),reference=String(d?.acqReference||'').trim();
 if(!supplier&&!date&&!reference)return {present:false,phrase:'',reference:''};
 const parts:string[]=[];
 if(supplier)parts.push(L(lang,'المورّد: ','Supplier: ')+supplier);
 if(date)parts.push(L(lang,'بتاريخ ','dated ')+date);
 return {present:true,phrase:parts.length?parts.join(' — '):L(lang,'مرجع مالي / تعاقدي مسجل','Financial / contractual reference recorded'),reference};
}
// مراجع التعميمات ورسائل الخدمة (0.36.0): AD / SB التي تخضع لها القطعة — روابط قابلية
// التطبيق على مستوى القطعة تظهر في التفاصيل والبحث والتصدير؛ تسميات النوع موحّدة مع
// لغة وحدة التوجيهات الإلزامية (توجيه إلزامي AD / لائحة خدمة إلزامية SB).
export const COMPONENT_DIRECTIVE_TYPES:Record<string,string>={ad:'توجيه إلزامي (AD)',sb:'لائحة خدمة إلزامية (SB)'};
export function componentDirectiveInfo(d:Record<string, unknown>,lang:Lang='ar'):{present:boolean,count:number,phrase:string}{
 const refs=Array.isArray(d?.directiveRefs)?d.directiveRefs:[];
 if(!refs.length)return {present:false,count:0,phrase:L(lang,'لا تعميمات مرتبطة مسجلة','No linked directives recorded')};
 const typeLabel=(t:string)=>t==='ad'?L(lang,COMPONENT_DIRECTIVE_TYPES.ad,'Airworthiness Directive (AD)'):t==='sb'?L(lang,COMPONENT_DIRECTIVE_TYPES.sb,'Service Bulletin (SB)'):L(lang,'مرجع','reference');
 const parts=refs.map((r:ComponentRow)=>`${typeLabel(String(r?.type))} ${String(r?.number||'')}`);
 return {present:true,count:refs.length,phrase:parts.join(' · ')};
}
// منذ آخر تركيب معتمد (0.32.0): TSI/CSI — يُشتق نقياً من السجل نفسه: تاريخ التركيب
// مخزّن في كائن installation عند اعتماد الحركة، والفارق بين العدادات الحالية وعدادات
// بداية التركيب (totalHours/totalCycles المحفوظة مع السجل) هو الزمن المستهلك على الموضع.
// لا احتساب جديد ولا قراءة لسجل الحركات — نفس مبادئ الطبقة النقية.
export function componentSinceInstall(row:ComponentRow,today:string):{date:string,days:number,hours:number|null,cycles:number|null}|null{
 const inst=row?.data?.installation;
 if(!inst?.date||!/\d{4}-\d{2}-\d{2}/.test(String(inst.date)))return null;
 const days=Math.round((Date.parse(today+'T00:00:00Z')-Date.parse(inst.date+'T00:00:00Z'))/86400000);
 if(!Number.isFinite(days)||days<0)return null;
 const hours=num(row?.life?.hours),baseH=num(row?.data?.totalHours);
 const cycles=num(row?.life?.cycles),baseC=num(row?.data?.totalCycles);
 const hoursSince=(hours!==null&&baseH!==null&&hours-baseH>=0)?Math.round((hours-baseH)*1e6)/1e6:null;
 const cyclesSince=(cycles!==null&&baseC!==null&&cycles-baseC>=0)?Math.round(cycles-baseC):null;
 return {date:String(inst.date),days,hours:hoursSince,cycles:cyclesSince};
}
// مؤشر Back-to-Birth (0.30.0): جودة توثيق سلسلة التتبع منذ الولادة — حالة توثيقية لا تمس
// حساب العمر: أخضر للسجل المتصل الموثق منذ الجديد من المصنع، كهرماني لقطعة LLP بحد دورات
// دون توثيق متصل (العمر المتبقي لا يُثبت عند التدقيق أو إعادة التأجير)، رمادي لما لم يوثّق بعد.
export type ComponentBtbId='confirmed'|'gap'|'unknown';
export function componentBtbStatus(row:ComponentRow,lang:Lang='ar'):{id:ComponentBtbId,cls:string,label:string,hint:string}{
 const d=row?.data??row??{};
 if(d.btbConfirmed===true)return {id:'confirmed',cls:'ok',label:L(lang,'سجل متصل منذ الولادة','Continuous record since new'),hint:L(lang,'سلسلة التتبع Back-to-Birth موثقة بالكامل منذ الجديد من المصنع','The Back-to-Birth chain is fully documented from new at the factory')};
 const llp=d.category==='LLP',hasLimit=num(d.limitCycles)!==null,hasCycles=(num(d.totalCycles)??0)>0;
 if(llp&&(hasLimit||hasCycles))return {id:'gap',cls:'soon',label:L(lang,'سجل بحاجة توثيق','Record needs documentation'),hint:L(lang,'قطعة محدودة العمر بحد دورات دون توثيق Back-to-Birth متصل — العمر المتبقي لا يُثبت عند التدقيق أو إعادة التأجير','A life-limited part with a cycle limit has no continuous Back-to-Birth documentation — the remaining life cannot be proven in an audit or at lease return')};
 return {id:'unknown',cls:'closed',label:L(lang,'لم يوثق التتبع المتصل','Continuous tracking not documented'),hint:L(lang,'سجل Back-to-Birth غير موثق بعد — علّم «سجل متصل منذ الولادة» بعد مراجعة السلسلة كاملة','The Back-to-Birth record is not documented yet — tick "Continuous record since new" after reviewing the full chain')};
}
// تنبيهات ناعمة قبل الحفظ (0.30.0 / 0.31.0): لا تمنع الحفظ؛ ترفع جودة التوثيق وفق ممارسات AMOS/TRAX.
// 0.31.0: عند تعديل سجل قائم موثق بوثيقة إصدار دون ملف ممسوح يُنصح بإرفاق النسخة (PDF/صورة)
// — لا يُطبق على السجلات الجديدة لأن رفع الملف يتطلب حفظ السجل أولًا لوجود هوية التخزين.
export function componentFormWarnings(form:Record<string, unknown>,opts:{editing?:boolean,hasFile?:boolean}={},lang:Lang='ar'):string[]{
 const w:string[]=[];
 if(!form)return w;
 if(!RELEASE_DOC_TYPES[String(form.releaseDocType||'')])w.push(L(lang,'المكوّن بلا وثيقة إصدار — اللوائح تشترط وثيقة إصدار معتمدة (EASA Form 1 أو FAA 8130-3) قبل التركيب على الطائرة؛ سجّلها عند توفرها','The component has no release document — regulations require an approved release document (EASA Form 1 or FAA 8130-3) before installation on an aircraft; record it when available'));
 if(componentBtbStatus({data:form} as ComponentRow,lang).id==='gap')w.push(L(lang,'قطعة محدودة العمر بحد دورات دون توثيق Back-to-Birth متصل — فعّل علامة «سجل متصل منذ الولادة» بعد مراجعة السلسلة كاملة','A life-limited part with a cycle limit has no continuous Back-to-Birth documentation — tick "Continuous record since new" after reviewing the full chain'));
 if(form.btbConfirmed===true&&num(form.totalCycles)===null)w.push(L(lang,'توثيق Back-to-Birth بلا عداد دورات CSN مسجل — سجّل العدادات لإثبات التتبع','Back-to-Birth is confirmed but no CSN cycle counter is recorded — record the counters to prove the chain'));
 if(form?.svDate&&!String(form.svFacility||'').trim())w.push(L(lang,'الزيارة الورشية مسجلة بلا منشأة تنفيذ — سجّل الورشة/المنشأة المعتمدة لإتمام التتبع الورشي','A shop visit is recorded with no facility — record the approved shop or facility to complete the shop-visit history'));
 if(opts.editing&&RELEASE_DOC_TYPES[String(form.releaseDocType||'')]&&!opts.hasFile)w.push(L(lang,'وثيقة الإصدار مسجلة دون ملف ممسوح مرفق — أرفق نسخة PDF أو صورة من قسم «وثيقة الإصدار» لتكتمل حقيبة التدقيق','A release document is recorded without an attached scan — attach a PDF or image in the "Release document" section to complete the audit file'));
 return w;
}
// حرّاس نموذج تسجيل المكوّن (0.29.0): فحوص قبل الحفظ تمنع الوصول للخادم برسالة عربية واضحة،
// بنفس القواعد التي يطبّقها الخادم في normalizeComponent — طبقة نقية لا تغيّر أي عقد:
// 1) هوية القطعة PN+SN فريدة (لا تكرار مع سجل آخر غير السجل الحالي)،
// 2) عدادات الدورات أعداد صحيحة (الخادم يرفض الكسور عبر counter(...,true))،
// 3) قطعة LLP تحتاج حدًا واحدًا على الأقل (ساعات/دورات/تاريخ)،
// 4) منطق وثيقة الإصدار (0.30.0): نوع صحيح، وكل حقل وثيقة يستلزم النوع، والوثيقة تحتاج رقمًا وتاريخًا غير مستقبلي.
export function componentFormGuards(form:Record<string, unknown>,existing:ComponentRow[],currentId?:string|null,today:string=new Date().toISOString().slice(0,10),lang:Lang='ar'):string|null{
 const pn=String(form?.partNumber||'').trim().toUpperCase(),sn=String(form?.serialNumber||'').trim().toUpperCase();
 if(pn&&sn){
  const dup=(existing||[]).find((c:ComponentRow)=>c?.id!==currentId&&String(c?.data?.partNumber||'').trim().toUpperCase()===pn&&String(c?.data?.serialNumber||'').trim().toUpperCase()===sn);
  if(dup)return L(lang,`هوية القطعة PN ${pn} / SN ${sn} مسجلة مسبقًا للمكوّن «${String(dup?.data?.name||'')}» — هوية القطعة فريدة ولا تُسجَّل مرتين`,`Part identity PN ${pn} / SN ${sn} is already recorded for component "${String(dup?.data?.name||'')}" — part identity is unique and cannot be recorded twice`);
 }
 for(const [value,label,labelEn] of [[form?.totalCycles,'إجمالي العمر المستهلك CSN','Total consumed life CSN'],[form?.limitCycles,'حد العمر الكلي بالدورات','Total life limit in cycles'],[form?.svCount,'عدد الزيارات الورشية منذ الجديد','Number of shop visits since new']]){
  const s=String(value??'').trim();
  if(s!==''&&!/^\d+$/.test(s))return L(lang,label+' يجب أن يكون عددًا صحيحًا',labelEn+' must be a whole number');
 }
 if(form?.category==='LLP'&&(form?.limitHours===''||form?.limitHours==null)&&(form?.limitCycles===''||form?.limitCycles==null)&&!String(form?.expiryDate||'').trim())return L(lang,'القطعة محدودة العمر (LLP) تحتاج حدًا واحدًا على الأقل: ساعات أو دورات أو تاريخ انتهاء','A life-limited part (LLP) needs at least one limit: hours, cycles or an expiry date');
 const docType=String(form?.releaseDocType||'');
 if(docType&&!RELEASE_DOC_TYPES[docType])return L(lang,'نوع وثيقة الإصدار غير صحيح','Release document type is not valid');
 if((form?.releaseDocNumber||form?.releaseDocIssuer||form?.releaseDocDate)&&!docType)return L(lang,'اختر نوع وثيقة الإصدار أولًا قبل إدخال رقمها أو جهتها أو تاريخها','Select the release document type first before entering its number, issuer or date');
 if(docType&&!String(form?.releaseDocNumber||'').trim())return L(lang,'وثيقة الإصدار تحتاج رقمًا مسجلًا على الوثيقة','The release document needs the number shown on the document');
 if(docType&&!String(form?.releaseDocDate||'').trim())return L(lang,'وثيقة الإصدار تحتاج تاريخ الوثيقة','The release document needs its date');
 if(form?.releaseDocDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(form.releaseDocDate))||String(form.releaseDocDate)>today))return L(lang,'تاريخ وثيقة الإصدار غير صحيح أو مستقبلي','Release document date is not valid or is in the future');
 if(form?.svDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(form.svDate))||String(form.svDate)>today))return L(lang,'تاريخ آخر زيارة ورشية غير صحيح أو مستقبلي','Last shop visit date is not valid or is in the future');
 if(form?.acqDate&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(form.acqDate))||String(form.acqDate)>today))return L(lang,'تاريخ الاقتناء غير صحيح أو مستقبلي','Acquisition date is not valid or is in the future');
 return null;
}

// معاينة أشرطة الاستهلاك داخل النموذج: تبني صفًا مكافئًا من قيم الحقول الحية وتقرأ
// componentBars نفسها المعتمدة في الجدول ولوحة التفاصيل — فارغة حين لا حد أو لا عداد.
export function componentFormPreview(form:Record<string, unknown>){return componentBars({data:{limitHours:num(form?.limitHours),limitCycles:num(form?.limitCycles)},life:{hours:num(form?.totalHours),cycles:num(form?.totalCycles)}})}

// csvCell: تهريب CSV القياسي + حماية من حقن المعادلات (OWASP CSV Injection):
// أي نص يبدأ بـ = أو + أو @ أو TAB يُسبق بعلامة اقتباس مفردة حتى لا يُنفّذ كصيغة في Excel.
// الشرطة (-) مستثناة عمداً لأن الأرقام السالبة مشروعة في عمود المتبقي.
const csvCell=(v:unknown)=>{let s=String(v??'');if(/^[=+@\t]/.test(s))s="'"+s;if(/[",\n\r]/.test(s))s='"'+s.replace(/"/g,'""')+'"';return s};
// تصدير القائمة الظاهرة (بعد التصفية) بصيغة CSV متوافقة مع Excel عبر BOM —
// جاهزة للمراجعات وجلسات إعادة تسليم الطائرات المؤجرة.
export function componentCsv(components:ComponentRow[],aircraftList:ComponentRow[]):string{
 const head=['الاسم','PN','SN','الفئة','الحالة','الطائرة','الموضع','الموقع','TSN FH','CSN FC','حد الساعات FH','المتبقي FH','استهلاك الساعات %','حد الدورات FC','المتبقي FC','استهلاك الدورات %','الحد التقويمي','المتبقي أيام','حالة العمر','الاستحقاق المتوقع','آخر تركيب','منذ التركيب يوم','منذ التركيب FH','منذ التركيب FC','المرجع','التعميمات المرتبطة AD/SB','فئة الملكية','الجهة المالكة / المؤجرة','المورّد','تاريخ الاقتناء','المرجع المالي','الزيارة الورشية — التاريخ','الزيارة الورشية — المنشأة','الزيارة الورشية — نطاق العمل','الزيارة الورشية — المرجع','الزيارات منذ الجديد','وثيقة الإصدار','رقم الوثيقة','جهة الإصدار','تاريخ الوثيقة','ملف الوثيقة','التتبع BTB','ملاحظات'];
 const lines=[head.map(csvCell).join(',')];
 const today=new Date().toISOString().slice(0,10);
 for(const c of components||[]){
  const d=c?.data||{},life=c?.life||{},st=componentStatus(c);
  const si=componentSinceInstall(c,today),own=componentOwnershipInfo(d);
  const install=d.installation,plane=aircraftList?.find((p:ComponentRow)=>p.id===install?.aircraftId),planeName=String(plane?.data?.name??plane?.name??'');
  const pctH=consumedPercent(life.hours,d.limitHours),pctC=consumedPercent(life.cycles,d.limitCycles);
  lines.push([d.name,d.partNumber,d.serialNumber,d.category,d.condition,
   planeName,install?.position||'',install?'':(d.location||'غير مركب'),
   life.hours??'',life.cycles??'',
   d.limitHours??'',c?.life?(life.leftHours??''):'',pctH??'',
   d.limitCycles??'',c?.life?(life.leftCycles??''):'',pctC??'',
   d.expiryDate||'',c?.life?componentMinRemainingDays(life)??'':'',
   st.label,c?.forecast?.date||'',si?.date||'',si?si.days:'',si?.hours??'',si?.cycles??'',d.reference||'',(Array.isArray(d.directiveRefs)?d.directiveRefs:[]).map((r:ComponentRow)=>`${COMPONENT_DIRECTIVE_TYPES[String(r?.type)]||'مرجع'} ${String(r?.number||'')}`).join(' ; '),own.present?own.label:'',own.present?String(d.ownershipParty||''):'',d.acqSupplier||'',d.acqDate||'',d.acqReference||'',d.svDate||'',d.svFacility||'',d.svWorkscope||'',d.svReference||'',d.svCount??'',componentDocInfo(d).typeLabel,d.releaseDocNumber||'',d.releaseDocIssuer||'',d.releaseDocDate||'',String(c?.docFile?.name||''),componentBtbStatus(c).label,d.notes||''].map(csvCell).join(','));
 }
 return lines.join('\r\n');
}

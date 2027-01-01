import {referenceSnapshotIssues} from './aircraft-reference-types';
import {validDate,programToday} from './program';
import {counter} from './recurrence';
import {AccessError} from './permissions';
import {type Lang} from './i18n';
import {missingOpeningBalanceTypes,openingBalanceDocTypeKnown,openingBalanceDocTypeLabel} from './opening-balance-files';
export const aircraftProfileVersion='aircraft-card-v1';
export const fleetStates:Record<string,string>={in_service:'ضمن الأسطول',maintenance:'تحت الصيانة',stored:'مخزنة',retired:'خارج الأسطول'};
export const aircraftTextFields:Record<string,string>={name:'تسجيل الطائرة',manufacturer:'الشركة المصنّعة',family:'عائلة الطراز',model:'الطراز الدقيق / Variant',msn:'الرقم المصنعي للهيكل MSN',fleetNumber:'الرقم الداخلي للأسطول',registrationCountry:'بلد التسجيل',authority:'جهة الإشراف الرقابي',operator:'المشغّل',owner:'المالك',maintenanceBase:'قاعدة الصيانة',currentLocation:'الموقع الحالي',acceptedBy:'قبول بواسطة',counterSource:'مرجع مصدر العدادات',notes:'ملاحظات',icaoType:'رمز ICAO',engineModel:'طراز المحرك',apuModel:'طراز APU',engineSerial:'الرقم التسلسلي للمحرك',apuSerial:'الرقم التسلسلي لـ APU',valuationSource:'مصدر التقييم'};
export const aircraftDateFields:Record<string,string>={manufactureDate:'تاريخ التصنيع',deliveryDate:'تاريخ التسليم الأول',acceptanceDate:'تاريخ القبول',operatorEntryDate:'تاريخ الانضمام للمشغّل',serviceDate:'تاريخ بدء الخدمة — مرجع الحساب الآلي'};
// English counterparts used by the aircraft form when the UI language is English.
export const textFieldsEn:Record<string,string>={name:'Aircraft registration',manufacturer:'Manufacturer',family:'Model family',model:'Exact model / Variant',msn:'Airframe serial number (MSN)',fleetNumber:'Internal fleet number',registrationCountry:'Registration country',authority:'Regulatory oversight authority',operator:'Operator',owner:'Owner',maintenanceBase:'Maintenance base',currentLocation:'Current location',acceptedBy:'Accepted by',counterSource:'Counter source reference',notes:'Notes',icaoType:'ICAO type code',engineModel:'Engine model',apuModel:'APU model',engineSerial:'Engine serial number',apuSerial:'APU serial number',valuationSource:'Valuation source'};
export const dateFieldsEn:Record<string,string>={manufactureDate:'manufacture date',deliveryDate:'first delivery date',acceptanceDate:'acceptance date',operatorEntryDate:'operator entry date',serviceDate:'service entry date'};
const counterFieldsEn:Record<string,string>={hours:'airframe hours (FH)',cycles:'airframe cycles (FC)'};
const fieldLabel=(lang:Lang,key:string)=>lang==='en'?(textFieldsEn[key]||key):aircraftTextFields[key];
const dateLabel=(lang:Lang,key:string)=>lang==='en'?(dateFieldsEn[key]||key):aircraftDateFields[key];
// 0.39.0 — aircraftCardFields now includes all form fields so they persist to
// the records.data JSON. Previously icaoType, engineModel, apuModel, mtow,
// nextAirworthinessReview and counterEvidenceFileIds were silently dropped by
// normalizeAircraft (which only keeps fields listed here).
// - icaoType, engineModel, apuModel: added to aircraftTextFields above so they
//   get normalized (trim/NFC/length) and appear in the audit trail.
// - nextAirworthinessReview: NOT in aircraftDateFields because that would make
//   aircraftIssues reject future dates (it checks >programToday()). Listed
//   here directly and normalized separately in normalizeAircraft.
// - mtow: number, normalized separately (optional positive integer).
// - counterEvidenceFileIds: array of versionId strings from
//   /api/aircraft-opening-balance; normalized to a deduped string array.
export const aircraftCardFields=[...Object.keys(aircraftTextFields),...Object.keys(aircraftDateFields),'hours','cycles','serviceHours','serviceCycles','counterAsOf','counterConfirmed','counterEvidenceVersionId','counterEvidenceFileIds','counterEvidenceTypes','fleetStatus','mtow','marketValue','bookValue','valuationDate','nextAirworthinessReview','phaseInDate','phaseOutDate'];
export const aircraftIdentityFields=['name','manufacturer','family','model','msn','registrationCountry','manufactureDate'];
const criticalFields=[...aircraftIdentityFields,'authority','catalogRefs','hours','cycles','serviceDate','serviceHours','serviceCycles','counterAsOf','counterSource','counterEvidenceVersionId','counterEvidenceTypes'];
const blank=(v:any)=>v===null||v===undefined||String(v).trim()==='';
const normalizedText=(v:any,label:string,max=150,lang:'ar'|'en'='ar')=>{if(v==null)return '';if(typeof v!=='string'||v.trim().length>max||(label==='ملاحظات'?/[\u0000-\u0008\u000b-\u001f\u007f]/:/[\u0000-\u001f\u007f]/).test(v))throw Error(lang==='en'?'Check '+label:'تحقق من '+label);return v.normalize('NFC').trim()};
const keyText=(v:any)=>String(v||'').trim().replace(/\s+/g,' ').toUpperCase();
export function aircraftIdentityKey(data:any){return ['manufacturer','model','msn'].every(k=>!blank(data?.[k]))?JSON.stringify(['manufacturer','model','msn'].map(k=>keyText(data[k]))):''}
export function aircraftIdentity(data:any){return Object.fromEntries(aircraftIdentityFields.map(k=>[k,data?.[k]??'']))}
export function aircraftCriticalChanged(previous:any,next:any){return criticalFields.some(k=>JSON.stringify(previous?.[k]??null)!==JSON.stringify(next?.[k]??null))}
function optionalCounter(v:any,label:string,integer=false,lang:'ar'|'en'='ar'){return blank(v)?null:counter(v,label,integer,lang)}
// lang is optional so server callers keep the Arabic wording; the aircraft form
// passes the UI language to render its remaining-requirements list in English.
export function aircraftIssues(data:any,lang:Lang='ar'){
 const en=lang==='en';
 const issues:string[]=referenceSnapshotIssues(data,lang);
 for(const key of (data?.catalogVersion===1?['name','msn','counterSource']:['name','manufacturer','model','msn','registrationCountry','counterSource']))if(blank(data?.[key]))issues.push((en?'Complete ':'أكمل ')+(en?fieldLabel(lang,key):aircraftTextFields[key]));
 for(const [key,label,integer] of [['hours','ساعات الهيكل FH',false],['cycles','دورات الهيكل FC',true]] as const){try{counter(data?.[key],label,integer)}catch{issues.push(en?'Complete '+(counterFieldsEn[key]||key)+' with a confirmed balance':'أكمل '+label+' برصيد مؤكد')}}
 const asOf=data?.counterAsOf;if(typeof asOf!=='string'||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString()!==asOf||Date.parse(asOf)>Date.now())issues.push(en?'Enter a valid counter reference date and time in UTC':'أكمل تاريخ ووقت مرجع العدادات الصحيح بتوقيت UTC');
 if(data?.counterConfirmed!==true)issues.push(en?'Confirm the identity and balance data against its source':'أكد مراجعة بيانات الهوية والرصيد مع مصدرها');if(!Object.hasOwn(fleetStates,data?.fleetStatus||''))issues.push(en?'Choose the aircraft status in fleet management':'اختر حالة الطائرة في إدارة الأسطول');
 // 0.69.x — opening-balance evidence taxonomy. When the card carries uploaded
 // evidence (and the type map that comes with it), the two required documents
 // must be attached before planning can be activated. Cards verified before
 // this version have no map and are left untouched so existing data and
 // backups keep validating; the form asks for types at their next activation.
 if(data?.counterEvidenceTypes&&typeof data.counterEvidenceTypes==='object'&&!Array.isArray(data.counterEvidenceTypes)&&(data.counterEvidenceFileIds||[]).length){
  const missing=missingOpeningBalanceTypes(data.counterEvidenceTypes,data.counterEvidenceFileIds||[]);
  if(missing.length)issues.push((en?'Attach the required opening-balance document: ':'أرفق مستند الرصيد الافتتاحي المطلوب: ')+missing.map(code=>openingBalanceDocTypeLabel(code,lang)).join(en?', ':'، '));
 }
 for(const key of Object.keys(aircraftDateFields))if(data?.[key]&&(!validDate(data[key])||data[key]>programToday()))issues.push((en?'Check ':'تحقق من ')+dateLabel(lang,key));
 for(const key of ['phaseInDate','phaseOutDate'])if(data?.[key]&&!validDate(data[key]))issues.push(en?'Check '+(key==='phaseInDate'?'phase-in date':'phase-out date'):'تحقق من '+(key==='phaseInDate'?'تاريخ phase-in':'تاريخ phase-out'));
 if(data?.phaseInDate&&data?.phaseOutDate&&data.phaseOutDate<data.phaseInDate)issues.push(en?'Phase-out date cannot predate the phase-in date':'تاريخ phase-out لا يسبق تاريخ phase-in');
 if(data?.valuationDate&&(!validDate(data.valuationDate)||data.valuationDate>programToday()))issues.push(en?'Check the valuation date':'تحقق من تاريخ التقييم');
 for(const key of ['marketValue','bookValue'])if(data?.[key]!=null&&(!Number.isFinite(Number(data[key]))||Number(data[key])<0||Number(data[key])>1e12))issues.push(en?'Check the '+key:'تحقق من قيمة التقييم');
 if(data?.nextAirworthinessReview&&(!validDate(data.nextAirworthinessReview)||data.nextAirworthinessReview<programToday()))issues.push(en?'The next airworthiness review cannot be in the past':'تاريخ مراجعة الصلاحية القادمة لا يمكن أن يكون في الماضي');
 for(const key of ['deliveryDate','operatorEntryDate','serviceDate'])if(data?.manufactureDate&&data?.[key]&&data[key]<data.manufactureDate)issues.push(en?fieldLabel(lang,key)+' cannot predate the manufacture date':'لا يسبق '+aircraftDateFields[key]+' تاريخ التصنيع');
 if(data?.counterAsOf&&[data.manufactureDate,data.serviceDate].some(v=>v&&data.counterAsOf.slice(0,10)<v))issues.push(en?'The counter reference cannot predate manufacture or service entry':'مرجع العدادات لا يسبق التصنيع أو بدء الخدمة');
 if(['serviceDate','serviceHours','serviceCycles'].some(k=>!blank(data?.[k]))){if(!validDate(data.serviceDate||'')||data.serviceDate>programToday())issues.push(en?'Enter a valid service entry date':'أكمل تاريخ بدء الخدمة الصحيح');for(const key of ['serviceHours','serviceCycles']){try{const n=counter(data?.[key],key,key==='serviceCycles');if(!blank(data?.[key==='serviceHours'?'hours':'cycles'])&&n>Number(data[key==='serviceHours'?'hours':'cycles']))issues.push(en?'Service entry counters exceed the current counters':'عدادات بدء الخدمة تتجاوز العدادات الحالية')}catch{issues.push(en?'Complete the service entry reference counters':'أكمل عدادات مرجع بدء الخدمة')}}}
 return [...new Set(issues)];
}
export function aircraftVerificationValid(data:any){const snap=data?.counterSnapshot;try{counter(snap?.hours,'FH مرجعي');counter(snap?.cycles,'FC مرجعي',true)}catch{return false}return !!data?.profileVerifiedBy&&!!data?.profileVerifiedEmail&&Number.isFinite(Date.parse(data?.profileVerifiedAt||''))&&Date.parse(data.profileVerifiedAt)<=Date.now()&&snap.asOf===data.counterAsOf&&snap.reference===data.counterSource}
export function aircraftPlanningBlock(data:any,lang:Lang='ar'){const en=lang==='en';if(!data||data.profileVersion!==aircraftProfileVersion||data.profileStatus!=='verified')return en?'The aircraft card is a draft or an old record that still needs completion and verification':'بطاقة الطائرة مسودة أو سجل قديم يحتاج الاستكمال والتحقق';if(!aircraftVerificationValid(data))return en?'The aircraft card needs verification recorded by an authorised user':'بطاقة الطائرة تحتاج تحققًا مسجلًا من مستخدم مخوّل';const issues=aircraftIssues(data,lang);if(issues.length)return issues[0];if(data.fleetStatus==='retired')return en?'The aircraft is outside the fleet; new planning is stopped':'الطائرة خارج الأسطول؛ التخطيط الجديد متوقف';return null}
export function aircraftPlanningReady(data:any,lang:Lang='ar'){return !aircraftPlanningBlock(data,lang)}
export function requireAircraftReady(data:any){const why=aircraftPlanningBlock(data);if(why)throw new AccessError(why,409)}
export function normalizeAircraft(raw:any,previous:any=null,options:{activate?:boolean,userId?:string,email?:string,reason?:string,lang?:'ar'|'en',catalog?:{version:number,refs:any,snapshot:any}|null}={}){
 const lang:Lang=options?.lang==='en'?'en':'ar'; const en=lang==='en';
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error(en?'Invalid aircraft data':'بيانات الطائرة غير صالحة');const data:any={...previous,...Object.fromEntries([...aircraftCardFields,'custom','_revision'].filter(k=>Object.hasOwn(raw,k)).map(k=>[k,raw[k]]))};
 for(const [key,label] of Object.entries(aircraftTextFields))data[key]=normalizedText(data[key],label,key==='notes'?2000:key==='counterSource'?500:150,lang);data.name=keyText(data.name);data.msn=keyText(data.msn);if(!data.name)throw Error(en?'Aircraft registration is required to save the draft':'تسجيل الطائرة مطلوب لحفظ المسودة');
 for(const [key,label] of Object.entries(aircraftDateFields)){const value=data[key]||'';if(typeof value!=='string'||value&&(!validDate(value)||value>programToday()))throw Error(en?'Check '+dateLabel(lang,key):'تحقق من '+label);data[key]=value}
 for(const key of ['deliveryDate','operatorEntryDate','serviceDate'])if(data.manufactureDate&&data[key]&&data[key]<data.manufactureDate)throw Error(en?dateLabel(lang,key)+' cannot predate the manufacture date':'لا يسبق '+aircraftDateFields[key]+' تاريخ التصنيع');
 data.hours=optionalCounter(data.hours,'ساعات الهيكل FH',false,lang);data.cycles=optionalCounter(data.cycles,'دورات الهيكل FC',true,lang);data.serviceHours=optionalCounter(data.serviceHours,'ساعات بدء الخدمة',false,lang);data.serviceCycles=optionalCounter(data.serviceCycles,'دورات بدء الخدمة',true,lang);data.counterAsOf=data.counterAsOf||'';
 if(data.counterAsOf&&(typeof data.counterAsOf!=='string'||!Number.isFinite(Date.parse(data.counterAsOf))||new Date(data.counterAsOf).toISOString()!==data.counterAsOf||Date.parse(data.counterAsOf)>Date.now()))throw Error(en?'The counter reference date must be a valid UTC timestamp with no future date':'تاريخ مرجع العدادات يجب أن يكون UTC صحيحًا دون تاريخ مستقبلي');
 if(data.counterAsOf&&[data.manufactureDate,data.serviceDate].some(v=>v&&data.counterAsOf.slice(0,10)<v))throw Error(en?'The counter reference cannot predate manufacture or service entry':'مرجع العدادات لا يسبق التصنيع أو بدء الخدمة');
 data.counterConfirmed=data.counterConfirmed===true;data.counterEvidenceVersionId=normalizedText(data.counterEvidenceVersionId||'','مستند مصدر العدادات',100,lang);data.fleetStatus=data.fleetStatus||'';if(data.fleetStatus&&!Object.hasOwn(fleetStates,data.fleetStatus))throw Error(en?'Invalid fleet management status':'حالة إدارة الأسطول غير صحيحة');data.identityKey=aircraftIdentityKey(data);data.profileVersion=aircraftProfileVersion;if(options.catalog){data.catalogVersion=options.catalog.version;data.catalogRefs=options.catalog.refs;data.catalogSnapshot=options.catalog.snapshot}
 // 0.39.0 — normalize the previously-dropped fields so they persist correctly.
 // mtow: optional positive integer (kg). Empty string → null (no MTOW recorded).
 data.mtow=blank(data.mtow)?null:(()=>{
  const n=Number(data.mtow);if(!Number.isFinite(n)||n<0||!Number.isInteger(n)||n>1_000_000)throw Error(en?'Maximum take-off weight (MTOW) must be a positive integer up to 1,000,000 kg':'الوزن الأقصى للإقلاع MTOW يجب أن يكون رقمًا صحيحًا موجبًا حتى 1,000,000 كجم');return n
 })();
 // nextAirworthinessReview: optional ISO date. May be in the future (next review
 // is by definition upcoming). Empty → ''. Invalid format → error.
 data.nextAirworthinessReview=blank(data.nextAirworthinessReview)?'':String(data.nextAirworthinessReview).slice(0,10);
 if(data.nextAirworthinessReview&&!/^\d{4}-\d{2}-\d{2}$/.test(data.nextAirworthinessReview))throw Error(en?'Invalid next airworthiness review date':'تاريخ مراجعة الصلاحية القادمة غير صحيح');
 // 0.69.x — the next review is an upcoming due date: a past value is rejected.
 if(data.nextAirworthinessReview&&data.nextAirworthinessReview<programToday())throw Error(en?'The next airworthiness review cannot be in the past':'تاريخ مراجعة الصلاحية القادمة لا يمكن أن يكون في الماضي');
 for(const key of ['phaseInDate','phaseOutDate']){const value=blank(data[key])?'':data[key];if(typeof value!=='string'||(value&&!validDate(value)))throw Error(en?'Invalid '+(key==='phaseInDate'?'phase-in date':'phase-out date'):'تاريخ '+(key==='phaseInDate'?'phase-in':'phase-out')+' غير صحيح');data[key]=value}
 if(data.phaseInDate&&data.phaseOutDate&&data.phaseOutDate<data.phaseInDate)throw Error(en?'Phase-out date cannot predate the phase-in date':'تاريخ phase-out لا يسبق تاريخ phase-in');
 for(const key of ['marketValue','bookValue'])data[key]=blank(data[key])?null:(()=>{const n=Number(data[key]);if(!Number.isFinite(n)||n<0||n>1e12)throw Error(en?'Check asset valuation':'تحقق من قيمة تقييم الأصل');return Math.round(n*100)/100})();
 const valuationDate=blank(data.valuationDate)?'':data.valuationDate;
 if(typeof valuationDate!=='string'||(valuationDate&&(!validDate(valuationDate)||valuationDate>programToday())))throw Error(en?'Invalid valuation date':'تاريخ التقييم غير صحيح');
 data.valuationDate=valuationDate;
 // counterEvidenceFileIds: dedupe + filter to non-empty strings. Capped at 10
 // (matches MAX_OPENING_BALANCE_FILES_PER_AIRCRAFT in lib/opening-balance-files).
 if(Array.isArray(data.counterEvidenceFileIds)){
  const seen=new Set<string>();data.counterEvidenceFileIds=data.counterEvidenceFileIds.filter((id:any)=>{if(typeof id!=='string'||!id.trim()||seen.has(id))return false;seen.add(id);return true}).slice(0,10);
 }else if(data.counterEvidenceFileIds==null){data.counterEvidenceFileIds=[]}else{throw Error(en?'Invalid opening-balance evidence document list':'قائمة مستندات الرصيد الافتتاحي غير صحيحة')}
 // counterEvidenceTypes: {versionId: docType}. Only entries that reference a
 // listed file and a known type code are kept; anything else is dropped so a
 // stale or crafted value cannot claim coverage for a type.
 if(data.counterEvidenceTypes!=null){
  if(typeof data.counterEvidenceTypes!=='object'||Array.isArray(data.counterEvidenceTypes))throw Error(en?'Invalid opening-balance document types':'أنواع مستندات الرصيد الافتتاحي غير صحيحة');
  const mapped:Record<string,string>={};
  for(const [versionId,code] of Object.entries(data.counterEvidenceTypes as Record<string,unknown>)){
   if(!data.counterEvidenceFileIds.includes(versionId)||!openingBalanceDocTypeKnown(code))continue;
   mapped[versionId]=String(code);
  }
  data.counterEvidenceTypes=mapped;
 }
 if(previous?.storagePlanId&&data.fleetStatus!==previous.fleetStatus)throw Error(en?'A stored aircraft status changes through a return-to-service action':'حالة الطائرة المخزنة تتغير بإجراء عودة للخدمة');const changed=aircraftCriticalChanged(previous,data);if(previous?.profileStatus==='verified'&&changed&&!String(options.reason||'').trim())throw Error(en?'Enter a reason for editing previously verified data':'أدخل سبب تعديل بيانات سبق التحقق منها');data.profileStatus=previous?.profileVersion===aircraftProfileVersion&&previous.profileStatus==='verified'&&!changed?'verified':'draft';
 for(const key of ['profileVerifiedBy','profileVerifiedEmail','profileVerifiedAt','counterSnapshot','counterEvidenceSnapshot']){if(previous?.[key]!==undefined)data[key]=previous[key];else delete data[key]}
 if(data.profileStatus!=='verified'){delete data.profileVerifiedBy;delete data.profileVerifiedEmail;delete data.profileVerifiedAt}
 if(options.activate){if(raw.counterConfirmed!==true)throw Error(en?'Confirming the identity and counter review is required to activate planning':'تأكيد مراجعة الهوية والعدادات مطلوب لتفعيل التخطيط');const issues=aircraftIssues(data,lang);if(issues.length)throw Error(issues.join(en?'; ':'؛ '));data.profileStatus='verified';data.profileVerifiedBy=options.userId;data.profileVerifiedEmail=options.email;data.profileVerifiedAt=new Date().toISOString();data.counterSnapshot={hours:data.hours,cycles:data.cycles,asOf:data.counterAsOf,reference:data.counterSource}}
 return data;
}
export function aircraftAudit(previous:any,next:any,reason=''){const labels:any={...aircraftTextFields,...aircraftDateFields,hours:'FH',cycles:'FC',serviceHours:'FH بدء الخدمة',serviceCycles:'FC بدء الخدمة',fleetStatus:'حالة الأسطول',phaseInDate:'تاريخ phase-in',phaseOutDate:'تاريخ phase-out',counterAsOf:'مرجع العدادات UTC',counterConfirmed:'تأكيد المصدر',profileStatus:'حالة التحقق',counterEvidenceVersionId:'إصدار دليل العدادات',counterEvidenceTypes:'أنواع مستندات الرصيد'};const changes=Object.keys(labels).filter(k=>String(previous?.[k]??'')!==String(next[k]??'')).map(k=>labels[k]+': '+String(previous?.[k]??'غير مسجل')+' ← '+String(next[k]??'غير مسجل'));return 'بطاقة الطائرة '+next.name+' — '+changes.join('؛ ')+(reason?' — السبب: '+reason:'')}

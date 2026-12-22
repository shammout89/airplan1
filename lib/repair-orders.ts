import {newDependencies} from './domain';
import {componentAircraftId} from './component-tree';
import {repairOrderReasons,repairOutcomes,currencies,maxRepairScope,componentConditions} from './pool-labels';

// External repair orders and their return receipts, plus the derived status of
// each order. Nothing here writes counters or tasks: an order is a controlled
// record, and a receipt is evidence of the physical return.

const DAY=86400000;
const LIMIT=1e12;
const round=(value:number,digits=2)=>Math.round(value*10**digits)/10**digits;

function text(value:any,label:string,max=200,required=true){
 if(typeof value!=='string'||value.trim().length>max||(required&&!value.trim()))throw Error('تحقق من '+label);
 return value.trim();
}
function day(value:any,label:string,required=true){
 if((value===''||value===null||value===undefined)&&!required)return '';
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||new Date(value+'T00:00:00.000Z').toISOString().slice(0,10)!==value)throw Error('تحقق من '+label+' بصيغة YYYY-MM-DD');
 return value;
}
function amount(value:any,label:string){
 if(value===''||value===null||value===undefined)return null;
 const number=Number(value);
 if(!Number.isFinite(number)||number<0||number>LIMIT)throw Error('تحقق من '+label);
 return round(number);
}
const todayISO=(now:number)=>new Date(now).toISOString().slice(0,10);
const daysBetween=(from:string,to:string)=>Math.round((Date.parse(to+'T00:00:00.000Z')-Date.parse(from+'T00:00:00.000Z'))/DAY);

// Structural contract shared by the record normalizer and the backup reader.
export function validateRepairOrderData(raw:any){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('بيانات أمر الإصلاح غير صالحة');
 const vendor=text(raw.vendor,'ورشة الإصلاح',150);
 const orderNumber=text(raw.orderNumber,'رقم أمر الإصلاح',80);
 if(!repairOrderReasons[raw.reason])throw Error('حدد سبب أمر الإصلاح');
 const aircraftId=raw.aircraftId?text(raw.aircraftId,'الطائرة',100):'';
 const componentId=raw.componentId?text(raw.componentId,'المكون',100):'';
 if(!!aircraftId===!!componentId)throw Error('أمر الإصلاح يستهدف طائرة أو مكونًا واحدًا فقط');
 const sentDate=day(raw.sentDate,'تاريخ الإرسال');
 const expectedReturnDate=day(raw.expectedReturnDate,'تاريخ العودة المتوقع',false);
 if(expectedReturnDate&&expectedReturnDate<sentDate)throw Error('تاريخ العودة المتوقع قبل الإرسال');
 const cost=raw.costEstimate??{};
 const currency=String(cost.currency||'USD');
 if(!currencies[currency])throw Error('عملة التكلفة غير مدعومة');
 const costEstimate={amount:amount(cost.amount,'التكلفة التقديرية'),currency};
 if(!componentConditions[raw.conditionAtSend||'serviceable'])throw Error('حالة الوحدة عند الإرسال غير صحيحة');
 const warrantyMonths=Number(raw.warrantyMonths??0);
 if(!Number.isFinite(warrantyMonths)||warrantyMonths<0||warrantyMonths>120)throw Error('تحقق من مدة الضمان بالأشهر (0–120)');
 return {
  aircraftId,componentId,
  vendor,orderNumber,reason:raw.reason,
  sentDate,expectedReturnDate,
  scope:text(raw.scope,'نطاق العمل المطلوب',maxRepairScope),
  costEstimate,
  warrantyMonths:Math.round(warrantyMonths),
  conditionAtSend:raw.conditionAtSend||'serviceable',
  shippingReference:text(raw.shippingReference||'','مرجع الشحن',100,false),
  notes:text(raw.notes||'','ملاحظات',2000,false),
 };
}

export function normalizeRepairOrder(raw:any,old:any,c:any){
 const dep=newDependencies();
 const data=validateRepairOrderData(raw);
 let planeId=data.aircraftId;
 if(data.componentId){
  const component=dep.add('planning_items',c.planning.find((p:any)=>p.id===data.componentId&&p.kind==='component'));
  if(!['approved','active'].includes(component.state))throw Error('المكون المحدد غير معتمد للاستخدام');
  const derived=componentAircraftId(component,c.planning);
  if(!derived)throw Error('تعذر تحديد طائرة المكون المحدد');
  planeId=derived;
 }
 const plane=dep.add('records',c.records.find((p:any)=>p.kind==='aircraft'&&p.id===planeId));
 if(old&&(old.data.aircraftId!==data.aircraftId||old.data.componentId!==(data.componentId||'')||old.data.orderNumber!==data.orderNumber))throw Error('الهدف ورقم أمر الإصلاح ثابتان بعد الإنشاء');
 const clash=c.items.find((r:any)=>r.id!==old?.id&&r.kind==='repair_order'&&r.state!=='draft'&&r.data.vendor.trim().toLowerCase()===data.vendor.toLowerCase()&&r.data.orderNumber===data.orderNumber);
 if(clash)throw Error('يوجد أمر إصلاح آخر بالرقم نفسه لدى الورشة: '+clash.code);
 if(raw.evidenceVersionIds!==undefined&&!Array.isArray(raw.evidenceVersionIds))throw Error('أدلة أمر الإصلاح غير صالحة');
 return {checks:dep.checks,data:{...data,aircraftId:plane.id,componentId:data.componentId||'',evidenceVersionIds:Array.isArray(raw.evidenceVersionIds)?raw.evidenceVersionIds:[]}};
}

export function validateRepairReceiptData(raw:any){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('بيانات استلام الإصلاح غير صالحة');
 const orderId=text(raw.orderId,'أمر الإصلاح',100);
 const receivedDate=day(raw.receivedDate,'تاريخ الاستلام');
 if(!repairOutcomes[raw.outcome])throw Error('حدد نتيجة استلام الوحدة');
 const receiveCondition=raw.conditionAtReceive===undefined||raw.conditionAtReceive===null||raw.conditionAtReceive===''?null:String(raw.conditionAtReceive);if(receiveCondition!==null&&!componentConditions[receiveCondition])throw Error('حالة الوحدة عند الاستلام غير صحيحة');
 const certificateRef=text(raw.certificateRef,'مرجع شهادة الإفراج',120);
 const cost=raw.costActual??{};
 const currency=String(cost.currency||'USD');
 if(!currencies[currency])throw Error('عملة التكلفة غير مدعومة');
 const hours=raw.hours===undefined||raw.hours===''||raw.hours===null?null:Number(raw.hours);
 const cycles=raw.cycles===undefined||raw.cycles===''||raw.cycles===null?null:Number(raw.cycles);
 if(hours!==null&&(!Number.isFinite(hours)||hours<0||hours>1e9))throw Error('تحقق من الساعات عند الاستلام');
 if(cycles!==null&&(!Number.isFinite(cycles)||cycles<0||cycles>1e9))throw Error('تحقق من الدورات عند الاستلام');
 return {
  orderId,receivedDate,outcome:raw.outcome,certificateRef,
  conditionAtReceive:raw.conditionAtReceive||null,
  workPerformed:text(raw.workPerformed||'','العمل المنفذ',2000,false),
  hours:hours===null?null:round(hours),cycles:cycles===null?null:Math.round(cycles),
  costActual:{amount:amount(cost.amount,'التكلفة الفعلية'),currency},
  newSerialNumber:text(raw.newSerialNumber||'','الرقم التسلسلي الجديد',80,false),
  notes:text(raw.notes||'','ملاحظات',2000,false),
 };
}

export function normalizeRepairReceipt(raw:any,old:any,c:any){
 const dep=newDependencies();
 const data=validateRepairReceiptData(raw);
 const order=dep.add('extension_items',c.items.find((r:any)=>r.id===data.orderId&&r.kind==='repair_order'));
 if(order.state!=='approved')throw Error('لا يُسجل الاستلام قبل اعتماد أمر الإصلاح');
 if(data.receivedDate<order.data.sentDate)throw Error('تاريخ الاستلام قبل إرسال الوحدة');
 const duplicate=c.items.find((r:any)=>r.id!==old?.id&&r.kind==='repair_receipt'&&r.data.orderId===order.id&&['submitted','reviewed','approved'].includes(r.state));
 if(duplicate)throw Error('يوجد استلام مسجل لأمر الإصلاح: '+duplicate.code);
 if(old&&old.data.orderId!==order.id)throw Error('أمر الإصلاح ثابت بعد إنشاء الاستلام');
 if(raw.evidenceVersionIds!==undefined&&!Array.isArray(raw.evidenceVersionIds))throw Error('أدلة الاستلام غير صالحة');
 return {checks:dep.checks,data:{...data,orderId:order.id,aircraftId:order.data.aircraftId,componentId:order.data.componentId||'',conditionAtReceive:data.conditionAtReceive||null,evidenceVersionIds:Array.isArray(raw.evidenceVersionIds)?raw.evidenceVersionIds:[]}};
}

// Derived status: a receipt settles the order; otherwise the expected return date
// decides between at_vendor, due_soon and overdue. No stored state is rewritten.
export function repairOrderStatus(order:any,receipts:any[],now=Date.now()){
 const today=todayISO(now);
 const receipt=receipts.filter((r:any)=>r.data?.orderId===order.id&&['approved'].includes(r.state)).sort((a:any,b:any)=>b.data.receivedDate.localeCompare(a.data.receivedDate)||b.updated.localeCompare(a.updated))[0]||null;
 const expected=order.data.expectedReturnDate||'';
 const late=!receipt&&expected&&expected<today?daysBetween(expected,today):0;
 const state=receipt?'received':!expected?'unknown':late>0?'overdue':daysBetween(today,expected)<=7?'due_soon':'at_vendor';
 return {
  orderId:order.id,
  code:order.code,
  aircraftId:order.data.aircraftId,
  componentId:order.data.componentId||'',
  vendor:order.data.vendor,
  orderNumber:order.data.orderNumber,
  reason:order.data.reason,
  sentDate:order.data.sentDate,
  expectedReturnDate:expected,
  daysOpen:Math.max(0,daysBetween(order.data.sentDate,receipt?receipt.data.receivedDate:today)),
  daysLate:late,
  state,
  approvalState:order.state,
  receipt:receipt?{receiptId:receipt.id,receivedDate:receipt.data.receivedDate,outcome:receipt.data.outcome,certificateRef:receipt.data.certificateRef,hours:receipt.data.hours,cycles:receipt.data.cycles,costActual:receipt.data.costActual,newSerialNumber:receipt.data.newSerialNumber||'',conditionAtReceive:receipt.data.conditionAtReceive||null}:null,
  conditionAtSend:order.data.conditionAtSend||'serviceable',
  costEstimate:order.data.costEstimate||{amount:null,currency:'USD'},
  costActual:receipt?.data?.costActual||null,
 };
}

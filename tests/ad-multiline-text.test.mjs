// AD multiline text fields: textarea values keep their line breaks, while the
// other control characters are still rejected. Guards the text() validator in
// lib/fleet-compliance.ts that previously refused any \n in complianceRequirements,
// unsafeCondition, amoc and notes.
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const bundle=await build({
 stdin:{
  contents:`export {normalizeDirective,normalizeCompliance} from './lib/fleet-compliance';`,
  resolveDir:process.cwd(),
  loader:'ts'
 },
 bundle:true,
 write:false,
 platform:'node',
 format:'esm'
});
const {normalizeDirective,normalizeCompliance}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));

const base={directiveNumber:'AD-ML-1',directiveType:'ad',issueDate:'2026-01-01',subject:'اختبار حقول النص متعدد الأسطر',complianceMethod:'فحص تفصيلي وفق النشرة',sourceReference:'FAA AD 2026-ML',authority:'FAA'};
const requirements='السطر الأول: فحص الوصلات.\nالسطر الثاني: استبدال البراغي.\nالسطر الثالث: تسجيل النتيجة.';
const unsafe='شرخ محتمل في الوصلة العلوية.\nيتطلب فحصاً بصرياً إضافياً.';
const amoc='طريقة بديلة معتمدة:\n1) فحص الموجات فوق الصوتية.\n2) تقرير فني موقع.';

const directive=normalizeDirective({...base,complianceRequirements:requirements,unsafeCondition:unsafe,amoc},null);
assert.equal(directive.complianceRequirements,requirements,'complianceRequirements keeps its line breaks');
assert.equal(directive.unsafeCondition,unsafe,'unsafeCondition keeps its line breaks');
assert.equal(directive.amoc,amoc,'amoc keeps its line breaks');

// CRLF and tabs are acceptable inside a textarea value.
const crlf=normalizeDirective({...base,directiveNumber:'AD-ML-2',complianceRequirements:'سطر أول\r\n\tسطر ثانٍ'},null);
assert.equal(crlf.complianceRequirements,'سطر أول\r\n\tسطر ثانٍ','CRLF and tab are accepted');

// Multiline notes on the compliance record.
const compliance=normalizeCompliance({status:'in_progress',notes:'ملاحظة أولى\nملاحظة ثانية'},null,{id:'ad-1',data:{}},{id:'plane-1',data:{hours:100,cycles:100}});
assert.equal(compliance.notes,'ملاحظة أولى\nملاحظة ثانية','compliance notes keep their line breaks');

// Other control characters are still rejected. The range is checked in one
// textarea; one character in the other areas proves they use the same rule.
for(const [label,value] of [['bell','سطر\x07آخر'],['vertical tab','سطر\x0bآخر'],['NUL','سطر\x00آخر'],['unit separator','سطر\x1fآخر']]){
 assert.throws(()=>normalizeDirective({...base,directiveNumber:'AD-ML-BAD',complianceRequirements:value},null),/متطلبات التنفيذ غير صالحة/,`${label} is rejected in complianceRequirements`);
}
assert.throws(()=>normalizeDirective({...base,directiveNumber:'AD-ML-BAD',unsafeCondition:'سطر\x0bآخر'},null),/وصف الحالة غير الآمنة غير صالح/,'a control character is rejected in unsafeCondition');
assert.throws(()=>normalizeCompliance({status:'in_progress',notes:'سطر\x0bآخر'},null,{id:'ad-1',data:{}},{id:'plane-1',data:{}}),/الملاحظات طويلة جداً/,'a control character is rejected in notes');

console.log('AD multiline text: 11 checks — textarea fields keep \\n/\\r\\n/tab, and control characters are still rejected.');

'use client';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {useEffect} from 'react';

type Field = HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement;

const DATE_TYPES=['date','datetime-local','month','week','time'];
const NUMBER_TYPES=['number','range'];

function arabicMessage(field:Field):string|null{
  const validity=field.validity;
  if(validity.customError)return null; // رسالة يضبطها النموذج بنفسه بالعربية
  const input=field instanceof HTMLInputElement?field:null;
  const type=input?.type||'';
  if(validity.valueMissing){
    if(type==='checkbox'||type==='radio')return 'يجب تحديد هذا الخيار.';
    if(type==='file')return 'اختر ملفًا.';
    if(field instanceof HTMLSelectElement)return 'اختر قيمة من القائمة.';
    return 'هذا الحقل مطلوب.';
  }
  if(validity.badInput){
    if(NUMBER_TYPES.includes(type))return 'أدخل عددًا صحيحًا.';
    if(DATE_TYPES.includes(type))return 'أدخل تاريخًا أو وقتًا بصيغة صحيحة.';
    return 'أدخل قيمة بصيغة صحيحة.';
  }
  if(validity.typeMismatch){
    if(type==='email')return 'أدخل بريدًا إلكترونيًا بصيغة صحيحة.';
    if(type==='url')return 'أدخل رابطًا بصيغة صحيحة.';
    return 'أدخل قيمة بالصيغة المطلوبة.';
  }
  if(validity.patternMismatch)return 'القيمة لا تطابق الصيغة المطلوبة.';
  if(validity.tooShort)return `أدخل ${field.getAttribute('minlength')||''} حرفًا على الأقل.`;
  if(validity.tooLong)return `لا تتجاوز ${field.getAttribute('maxlength')||''} حرفًا.`;
  if(validity.rangeUnderflow){
    const min=field.getAttribute('min');
    return min?`القيمة يجب ألا تقل عن ${min}.`:'القيمة أقل من الحد الأدنى المسموح.';
  }
  if(validity.rangeOverflow){
    const max=field.getAttribute('max');
    return max?`القيمة يجب ألا تزيد عن ${max}.`:'القيمة أكبر من الحد الأعلى المسموح.';
  }
  if(validity.stepMismatch){
    const step=field.getAttribute('step');
    return step?`القيمة يجب أن تكون من مضاعفات ${step}.`:'القيمة يجب أن تكون من مضاعفات الخطوة المسموحة.';
  }
  return null;
}

export default function ArabicValidationMessages(){
 const {lang}=useLanguage();
  useEffect(()=>{
    function onInvalid(event:Event){
      const target=event.target as unknown as Field|null;
      if(!target||target.dataset.arValidation==='1')return;
      const message=arabicMessage(target);
      if(!message)return;
      target.setCustomValidity(message);
      target.dataset.arValidation='1';
    }
    function clear(event:Event){
      const target=event.target as unknown as Field|null;
      if(!target||target.dataset?.arValidation!=='1')return;
      target.setCustomValidity('');
      delete target.dataset.arValidation;
    }
    function clearStale(event:Event){
      const form=event.target as HTMLFormElement|null;
      form?.querySelectorAll('[data-ar-validation="1"]').forEach(element=>{
        const field=element as Field;
        field.setCustomValidity('');
        delete field.dataset.arValidation;
      });
    }
    document.addEventListener('invalid',onInvalid,true);
    document.addEventListener('input',clear,true);
    document.addEventListener('change',clear,true);
    document.addEventListener('submit',clearStale,true);
    document.addEventListener('reset',clearStale,true);
    return ()=>{
      document.removeEventListener('invalid',onInvalid,true);
      document.removeEventListener('input',clear,true);
      document.removeEventListener('change',clear,true);
      document.removeEventListener('submit',clearStale,true);
      document.removeEventListener('reset',clearStale,true);
    };
  },[]);
  return null;
}

'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect} from 'react';

type Field = HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement;

const DATE_TYPES=['date','datetime-local','month','week','time'];
const NUMBER_TYPES=['number','range'];

function arabicMessage(field:Field):string|null{const lang=currentLang();
  const validity=field.validity;
  if(validity.customError)return null; // رسالة يضبطها النموذج بنفسه بالعربية
  const input=field instanceof HTMLInputElement?field:null;
  const type=input?.type||'';
  if(validity.valueMissing){
    if(type==='checkbox'||type==='radio')return t(lang,"pc68d1562","يجب تحديد هذا الخيار.");
    if(type==='file')return t(lang,"pcd68d258","اختر ملفًا.");
    if(field instanceof HTMLSelectElement)return t(lang,"pf32596a3","اختر قيمة من القائمة.");
    return t(lang,"p3084c82a","هذا الحقل مطلوب.");
  }
  if(validity.badInput){
    if(NUMBER_TYPES.includes(type))return t(lang,"pb29ea285","أدخل عددًا صحيحًا.");
    if(DATE_TYPES.includes(type))return t(lang,"pe7ccfa20","أدخل تاريخًا أو وقتًا بصيغة صحيحة.");
    return t(lang,"p90eb2aee","أدخل قيمة بصيغة صحيحة.");
  }
  if(validity.typeMismatch){
    if(type==='email')return t(lang,"p6462fed2","أدخل بريدًا إلكترونيًا بصيغة صحيحة.");
    if(type==='url')return t(lang,"p44af3f3f","أدخل رابطًا بصيغة صحيحة.");
    return t(lang,"pa331da33","أدخل قيمة بالصيغة المطلوبة.");
  }
  if(validity.patternMismatch)return t(lang,"p93a8e361","القيمة لا تطابق الصيغة المطلوبة.");
  if(validity.tooShort)return t(lang,"pa73b4b71","أدخل {a} حرفًا على الأقل.",{a:field.getAttribute('minlength')||''});
  if(validity.tooLong)return t(lang,"p357c7b28","لا تتجاوز {a} حرفًا.",{a:field.getAttribute('maxlength')||''});
  if(validity.rangeUnderflow){
    const min=field.getAttribute('min');
    return min?t(lang,"p41956488","القيمة يجب ألا تقل عن {a}.",{a:min}):t(lang,"p20435489","القيمة أقل من الحد الأدنى المسموح.");
  }
  if(validity.rangeOverflow){
    const max=field.getAttribute('max');
    return max?t(lang,"p37c0ff83","القيمة يجب ألا تزيد عن {a}.",{a:max}):t(lang,"p407aad18","القيمة أكبر من الحد الأعلى المسموح.");
  }
  if(validity.stepMismatch){
    const step=field.getAttribute('step');
    return step?t(lang,"p197cc0c6","القيمة يجب أن تكون من مضاعفات {a}.",{a:step}):t(lang,"p3328c699","القيمة يجب أن تكون من مضاعفات الخطوة المسموحة.");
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

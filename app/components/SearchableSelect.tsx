'use client';
import {useEffect,useId,useState} from 'react';
import {useLanguage} from './LanguageProvider';
import {t} from '../../lib/i18n';
import {Combobox,ComboboxInput,ComboboxContent,ComboboxList,ComboboxItem,ComboboxEmpty} from '../../components/ui/combobox';
// 0.38.0 — `name` carries the display name without the code, used by
// `selectedLabel` to render only the name in the selected-value chip while the
// dropdown still shows «name / code» for disambiguation. Follows the MRO
// industry pattern (AMOS, TRAX, SAP): selected field = name only; dropdown
// options = name + code for disambiguation; reports = code (stable, unique).
//
// 0.38.1 — Switched to a controlled `inputValue` because base-ui 1.9.0's
// `itemToStringLabel` does not reliably drive the input's displayed text when
// the value is an object (it fell back to `item.value` = UUID in some code
// paths). Controlling `inputValue` directly guarantees the field shows the
// selected name while the dropdown list still renders each option's full
// «name / code» label.
export type SelectOption={value:string,label:string,disabled?:boolean,name?:string};
export default function SearchableSelect({label,value,options,onChange,disabled=false,required=false,order,hint,selectedLabel}:{label:string,value:string,options:SelectOption[],onChange:(value:string)=>void,disabled?:boolean,required?:boolean,order?:number,hint?:string,selectedLabel?:(option:SelectOption)=>string}){
 const {lang}=useLanguage();
 const id=useId(),hintId=id+'-hint',selected=options.find(x=>x.value===value)||null;
 // resolveSelectedLabel: returns the text to show in the input for a given option.
 // Uses selectedLabel (typically option.name) when provided; otherwise option.label.
 const resolveSelectedLabel=(option:SelectOption)=>selectedLabel?selectedLabel(option):option.label;
 // The input must display the selected option's name. We control `inputValue`
 // explicitly so the field reliably shows the name (not the UUID) even when
 // base-ui's internal label resolution would fall back to option.value.
 const selectedDisplay=selected?resolveSelectedLabel(selected):'';
 const [inputValue,setInputValue]=useState(selectedDisplay);
 // Sync inputValue when the parent's value prop changes (e.g., loading a saved
 // aircraft, or clearing the field). Avoids stale display after external resets.
 useEffect(()=>{setInputValue(selectedDisplay)},[selectedDisplay,value,options]);
 return <div className="reference-select-field" style={order===undefined?undefined:{order}}><label htmlFor={id}><span>{label}{required&&<span className="required-mark" aria-hidden="true"> *</span>}</span></label><Combobox items={options} value={selected} inputValue={inputValue} onInputValueChange={(val:string)=>setInputValue(val)} onValueChange={(option:SelectOption|null)=>{onChange(option?.value||''); /* inputValue will sync via useEffect when `value` prop updates */}} itemToStringLabel={resolveSelectedLabel} itemToStringValue={(option:SelectOption)=>option.value} isItemEqualToValue={(a:SelectOption,b:SelectOption)=>a.value===b.value} disabled={disabled}>
  <ComboboxInput className="reference-select-control" id={id} disabled={disabled} aria-label={label} aria-required={required||undefined} aria-describedby={hint?hintId:undefined} placeholder={t(lang,'ss.search','ابحث ثم اختر…')} showClear={!disabled}/><ComboboxContent className="aircraft-reference-popup" dir="rtl"><ComboboxEmpty>{t(lang,'ss.noResults','لا توجد نتائج مطابقة')}</ComboboxEmpty><ComboboxList>{(option:SelectOption)=><ComboboxItem key={option.value} value={option} disabled={option.disabled}>{option.label}</ComboboxItem>}</ComboboxList></ComboboxContent>
 </Combobox>{hint&&<small id={hintId} className="hint">{hint}</small>}</div>;
}

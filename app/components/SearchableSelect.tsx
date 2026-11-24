'use client';
import {useId} from 'react';
import {Combobox,ComboboxInput,ComboboxContent,ComboboxList,ComboboxItem,ComboboxEmpty} from '../../components/ui/combobox';
// 0.38.0 — `name` carries the display name without the code, used by
// `selectedLabel` to render only the name in the selected-value chip while the
// dropdown still shows «name / code» for disambiguation. Follows the MRO
// industry pattern (AMOS, TRAX, SAP): selected field = name only; dropdown
// options = name + code for disambiguation; reports = code (stable, unique).
export type SelectOption={value:string,label:string,disabled?:boolean,name?:string};
export default function SearchableSelect({label,value,options,onChange,disabled=false,required=false,order,hint,selectedLabel}:{label:string,value:string,options:SelectOption[],onChange:(value:string)=>void,disabled?:boolean,required?:boolean,order?:number,hint?:string,selectedLabel?:(option:SelectOption)=>string}){
 const id=useId(),hintId=id+'-hint',selected=options.find(x=>x.value===value)||null;
 // When selectedLabel is provided, the field's selected-value text uses it
 // (typically the name only); the dropdown options still use option.label
 // (name + code) for disambiguation. When not provided, falls back to the
 // original behavior (option.label) so existing callers are unaffected.
 const resolveSelectedLabel=(option:SelectOption)=>selectedLabel?selectedLabel(option):option.label;
 return <div className="reference-select-field" style={order===undefined?undefined:{order}}><label htmlFor={id}><span>{label}{required&&<span className="required-mark" aria-hidden="true"> *</span>}</span></label><Combobox items={options} value={selected} onValueChange={(option:SelectOption|null)=>onChange(option?.value||'')} itemToStringLabel={resolveSelectedLabel} itemToStringValue={(option:SelectOption)=>option.value} isItemEqualToValue={(a:SelectOption,b:SelectOption)=>a.value===b.value} disabled={disabled}>
  <ComboboxInput className="reference-select-control" id={id} disabled={disabled} aria-label={label} aria-required={required||undefined} aria-describedby={hint?hintId:undefined} placeholder="ابحث ثم اختر…" showClear={!disabled}/><ComboboxContent className="aircraft-reference-popup" dir="rtl"><ComboboxEmpty>لا توجد نتائج مطابقة</ComboboxEmpty><ComboboxList>{(option:SelectOption)=><ComboboxItem key={option.value} value={option} disabled={option.disabled}>{option.label}</ComboboxItem>}</ComboboxList></ComboboxContent>
 </Combobox>{hint&&<small id={hintId} className="hint">{hint}</small>}</div>;
}

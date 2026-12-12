export const referenceTypes={
 manufacturer:{label:'الشركات المصنّعة',singular:'الشركة المصنّعة',singularEn:'manufacturer',field:'manufacturer',parent:null,permission:'manage_aircraft_manufacturers',required:true},
 family:{label:'عائلات الطراز',singular:'عائلة الطراز',singularEn:'model family',field:'family',parent:'manufacturer',permission:'manage_aircraft_families',required:true},
 variant:{label:'الطرازات الدقيقة',singular:'الطراز الدقيق / Variant',singularEn:'exact model / variant',field:'model',parent:'family',permission:'manage_aircraft_variants',required:true},
 country:{label:'بلدان التسجيل',singular:'بلد التسجيل',singularEn:'registration country',field:'registrationCountry',parent:null,permission:'manage_aircraft_countries',required:true},
 authority:{label:'الجهات الرقابية',singular:'جهة الإشراف الرقابي',singularEn:'regulatory oversight authority',field:'authority',parent:'country',permission:'manage_aircraft_authorities',required:true},
 maintenanceBase:{label:'قواعد الصيانة',singular:'قاعدة الصيانة',singularEn:'maintenance base',field:'maintenanceBase',parent:null,permission:'manage_aircraft_maintenance_bases',required:false}
} as const;
export type ReferenceType=keyof typeof referenceTypes;
export const referenceOrder=Object.keys(referenceTypes) as ReferenceType[];
export const referencePermissions=referenceOrder.map(k=>referenceTypes[k].permission);
export const referencePermissionLabels=Object.fromEntries(referenceOrder.map(k=>[referenceTypes[k].permission,'إدارة '+referenceTypes[k].label]));
export const referenceKey=(value:unknown)=>String(value||'').normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleUpperCase('en-US');
export function referenceSnapshot(row:unknown){return {id:row.id,type:row.data.type,parentId:row.data.parentId||null,name:row.data.name,code:row.data.code||'',revision:row.etag}}
export function changeAircraftReference(data:unknown,type:ReferenceType,row?:unknown){
 const def=referenceTypes[type];if(row&&(row.data.type!==type||(row.data.parentId||null)!==(def.parent?data.catalogRefs?.[def.parent]||null:null)))throw Error('الاختيار لا يتبع القائمة المرتبطة');
 if(row?.effectiveActive===false){if(data.catalogRefs?.[type]===row.id)return data;throw Error('الاختيار غير نشط');}
 const refs={...data.catalogRefs},snapshots={...data.catalogSnapshot},next={...data,catalogVersion:1,counterConfirmed:false};
 const clear=(key:ReferenceType)=>{delete refs[key];delete snapshots[key];next[referenceTypes[key].field]='';for(const child of referenceOrder.filter(k=>referenceTypes[k].parent===key))clear(child)};
 clear(type);if(row){refs[type]=row.id;snapshots[type]=referenceSnapshot(row);next[def.field]=row.data.name}next.catalogRefs=refs;next.catalogSnapshot=snapshots;return next;
}
export function referenceSnapshotIssues(data:unknown,lang:'ar'|'en'='ar'){
 if(data?.catalogVersion!==1)return [];
 const errors:string[]=[];
 for(const type of referenceOrder){const def=referenceTypes[type],id=data.catalogRefs?.[type],snap=data.catalogSnapshot?.[type];if(!id&&!data?.[def.field]){if(def.required!==false)errors.push(lang==='en'?'Complete the '+def.singularEn+' from the approved lists':'استكمل '+def.singular+' من القوائم المعتمدة');continue;}if(!id||!snap||snap.id!==id||snap.type!==type||snap.name!==data[def.field]||!snap.revision||snap.parentId!==(def.parent?data.catalogRefs?.[def.parent]||null:null))errors.push(lang==='en'?'Complete the '+def.singularEn+' from the approved lists':'استكمل '+def.singular+' من القوائم المعتمدة');}
 return errors;
}

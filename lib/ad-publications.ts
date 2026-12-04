// P2.3 — AD publication import: an authority publication is validated with the same
// directive contract used by the AD screen, then matched automatically against the
// operating fleet by model family and MSN window. The verdict is returned for every
// tail (applicable / not applicable / unverified when the MSN is missing), so the
// importer never claims effectivity that rests on an unknown serial.
import {adEffectivity,normalizeDirective} from './fleet-compliance';

export type AdPublicationTail = {id:string;name:string;model:string;msn:string;applicable:boolean;unverified:boolean;reason:string};
export type AdPublicationMatch = {applicable:AdPublicationTail[];notApplicable:AdPublicationTail[];unverified:AdPublicationTail[];counts:{total:number;applicable:number;notApplicable:number;unverified:number}};

const isoDate=(v:unknown)=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||''))&&Number.isFinite(Date.parse(String(v)));

export function normalizeAdPublication(raw:any):{directive:any;publication:{authority:string;sourceReference:string;publishedAt:string;revision:string;directiveNumber:string}}{
  if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('منشور AD غير صالح');
  const directive=(raw.directive&&typeof raw.directive==='object'&&!Array.isArray(raw.directive)?raw.directive:raw) as any;
  const valid=normalizeDirective(directive,null);
  if(!valid.authority)throw Error('الجهة المصدرة مطلوبة لمنشور AD');
  const publishedAt=typeof raw.publishedAt==='string'?raw.publishedAt.trim():'';
  if(publishedAt&&!isoDate(publishedAt))throw Error('تاريخ نشر AD غير صالح (YYYY-MM-DD)');
  return {directive:valid,publication:{authority:valid.authority,sourceReference:valid.sourceReference,publishedAt,revision:valid.revision||'',directiveNumber:valid.directiveNumber}};
}

/** Automatic effectivity match of one publication against the operating fleet. */
export function matchAdPublication(directive:any,aircraft:{id:string;data?:{name?:unknown;model?:unknown;msn?:unknown}}[]):AdPublicationMatch{
  const applicable:AdPublicationTail[]=[],notApplicable:AdPublicationTail[]=[],unverified:AdPublicationTail[]=[];
  for(const plane of aircraft||[]){
    const verdict=adEffectivity({data:directive},plane);
    const tail:AdPublicationTail={id:plane.id,name:String(plane.data?.name??plane.id),model:String(plane.data?.model??''),msn:String(plane.data?.msn??'').trim(),...verdict};
    if(verdict.unverified)unverified.push(tail);
    else if(verdict.applicable)applicable.push(tail);
    else notApplicable.push(tail);
  }
  const byName=(a:AdPublicationTail,b:AdPublicationTail)=>a.name.localeCompare(b.name,'en');
  return {applicable:applicable.sort(byName),notApplicable:notApplicable.sort(byName),unverified:unverified.sort(byName),counts:{total:applicable.length+notApplicable.length+unverified.length,applicable:applicable.length,notApplicable:notApplicable.length,unverified:unverified.length}};
}

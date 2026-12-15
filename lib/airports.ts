// Airport reference data — managed via extension_items with kind='airport'.
// Same pattern as aircraft references (manufacturers, families, models).

export interface AirportData{
 icaoCode:string;  // e.g., OJAI
 iataCode:string;  // e.g., AMM
 name:string;      // e.g., Queen Alia International
 city:string;      // e.g., Amman
 country:string;   // e.g., Jordan
}

const text=(v:unknown,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.trim().length<=max&&!/[\x00-\x1f]/.test(v);
const ICAO=/^[A-Z]{4}$/;
const IATA=/^[A-Z]{3}$/;

export function normalizeAirport(raw:unknown,old?:unknown):{data:AirportData,code:string}{
 if(!raw||typeof raw!=='object')throw Error('بيانات المطار غير صالحة');
 const r=raw as Record<string,unknown>;
 const icaoCode=(typeof r.icaoCode==='string'?r.icaoCode.trim().toUpperCase():'');
 if(!ICAO.test(icaoCode))throw Error('رمز ICAO يجب أن يكون 4 أحرف لاتينية (مثل OJAI)');
 const iataCode=(typeof r.iataCode==='string'?r.iataCode.trim().toUpperCase():'');
 if(!IATA.test(iataCode))throw Error('رمز IATA يجب أن يكون 3 أحرف لاتينية (مثل AMM)');
 const name=(typeof r.name==='string'?r.name.trim():'');
 if(!text(name,3,200))throw Error('اسم المطار مطلوب (3-200 حرف)');
 const city=(typeof r.city==='string'?r.city.trim():'');
 if(!text(city,2,100))throw Error('المدينة مطلوبة (2-100 حرف)');
 const country=(typeof r.country==='string'?r.country.trim():'');
 if(!text(country,2,100))throw Error('الدولة مطلوبة (2-100 حرف)');
 return {data:{icaoCode,iataCode,name,city,country},code:iataCode};
}

// Generate a unique sector reference: {flightNumber}-{YYYYMMDD}-{from}-{to}
// This format is sortable chronologically and human-readable.
// Used by international MRO systems (TRAX, Ramco, AMOS pattern).
export function generateSectorReference(flightNumber:string,departure:string,from:string,to:string):string{
 const fn=(flightNumber||'').trim().replace(/\s+/g,'').toUpperCase()||'UNK';
 const d=departure?departure.slice(0,10).replace(/-/g,''):'UNK';
 const f=(from||'UNK').toUpperCase();
 const t=(to||'UNK').toUpperCase();
 return `${fn}-${d}-${f}-${t}`;
}

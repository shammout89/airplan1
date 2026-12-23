const fields=['date','hours','cycles','reference','performedBy','notes','method','organisation','evidenceVersionIds','evidenceSnapshot','workCardId','workCardProof','compliance','exceptionReference'];
export function unitExecutionPayload(data:Record<string,unknown>){return Object.fromEntries(fields.filter(k=>data[k]!==undefined).map(k=>[k,data[k]]))}
export function effectiveUnitExecution(row:{data:{effectiveExecution?:{data:unknown};[k:string]:unknown}}):{date:unknown;hours:number;cycles:number;[k:string]:unknown}{const v=(row.data.effectiveExecution?.data||unitExecutionPayload(row.data as Record<string,unknown>)) as {date?:unknown;hours?:unknown;cycles?:unknown;[k:string]:unknown};return {...v,date:v.date,hours:Number(v.hours??0),cycles:Number(v.cycles??0)}
}

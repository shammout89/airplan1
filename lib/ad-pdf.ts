import {extractPdfLayout} from './pdf-layout';
import {parseEasaAdText} from './easa-ad-pdf';
import {parseFaaAdText} from './faa-ad-pdf';
import type {AdPdfDraft,AdPdfKind} from './ad-pdf-common';

export type {AdPdfDraft,AdPdfKind,AdPdfApplicabilityStatus} from './ad-pdf-common';
export {parseEasaAdText,parseEasaAdPdf} from './easa-ad-pdf';
export {parseFaaAdText,parseFaaAdPdf} from './faa-ad-pdf';

/** Detect the authority of an AD PDF from its text without trusting a single mention. */
export function detectAdPdfKind(text:string):AdPdfKind|''{
  const count=(re:RegExp)=>(text.match(re)||[]).length;
  const faa=count(/Federal\s+Aviation\s+Administration/gi)*3
    +count(/Department\s+of\s+Transportation/gi)*2
    +count(/14\s*CFR\s*Part\s*39/gi)*2
    +count(/Docket\s+No\.\s*FAA-/gi)*2
    +count(/AD\s*Number\s*:/gi)*2
    +count(/Airworthiness\s+Directives/gi)
    +count(/Federal\s+Register\s*\/\s*Vol\./gi)*2;
  const easa=count(/European\s+Union\s+Aviation\s+Safety\s+Agency/gi)*4
    +count(/EASA\s+AD\s+No\.?/gi)*6
    +count(/EASA\s+Airworthiness\s+Directive/gi)*3;
  if(faa===0&&easa===0)return '';
  return faa>easa?'faa':'easa';
}

export function parseAdPdfText(text:string):AdPdfDraft{
  const kind=detectAdPdfKind(text);
  if(kind==='faa')return parseFaaAdText(text);
  if(kind==='easa')return parseEasaAdText(text);
  throw Error('ملف PDF لا يبدو توجيهاً من EASA أو FAA');
}

export async function parseAdPdfFile(file:File):Promise<AdPdfDraft>{
  if(!file)throw Error('لم يُختر ملف');
  if(file.size<=0)throw Error('الملف فارغ');
  if(file.size>5*1024*1024)throw Error('حجم ملف PDF يتجاوز 5 ميجابايت');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!(bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46&&bytes[4]===0x2D))throw Error('ملف PDF غير صالح');
  return parseAdPdfText(extractPdfLayout(bytes).text);
}

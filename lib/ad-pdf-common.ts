import {extractPdfLayout} from './pdf-layout';

// Shared types and helpers for the AD PDF parsers (EASA and FAA). The draft is
// validated by the existing publication normalizer before any storage; no
// compliance obligations are created from this import path.

export type AdPdfKind='easa'|'faa';
export type AdPdfApplicabilityStatus='simple'|'unverified'|'missing';
export type AdPdfMsnRange={from:number;to:number|null};
export type AdPdfDraft={
  authority:string;
  directiveNumber:string;
  directiveType:'ad';
  revision:string;
  issueDate:string;
  effectiveDate:string;
  subject:string;
  complianceMethod:string;
  sourceReference:string;
  publishedAt:string;
  warnings:string[];
  pdfKind:AdPdfKind;
  applicabilityDetails:string;
  applicabilityStatus:AdPdfApplicabilityStatus;
  applicableModels:string[];
  msnRanges:AdPdfMsnRange[];
  exclusions:string[];
};

const MONTHS:Record<string,number>={
  january:1,february:2,march:3,april:4,may:5,june:6,
  july:7,august:8,september:9,october:10,november:11,december:12,
};
const MONTH_NAMES=Object.keys(MONTHS).map(m=>m[0].toUpperCase()+m.slice(1)).join('|');
const MONTH_FIRST=new RegExp(`(${MONTH_NAMES})\\s+(\\d{1,2}),?\\s+(\\d{4})`,'i');
const DAY_FIRST=new RegExp(`(\\d{1,2})\\s+(${MONTH_NAMES})\\s+(\\d{4})`,'i');
const NUMERIC_DATE=/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/;

export function clean(value:string):string{
  return value
    .replace(/[\u0091\u0092]/g,"'")
    .replace(/[\u0093\u0094]/g,'"')
    .replace(/[\u0095]/g,' ')
    .replace(/[\u0085]/g,' ')
    .replace(/[\u0096\u0097\u2010-\u2015\u2212]/g,'-')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u0090\u0098-\u009f]/g,' ')
    .replace(/\s+/g,' ').trim();
}

function isoFromParts(month:number,day:number,year:number):string{
  if(!Number.isInteger(month)||!Number.isInteger(day)||!Number.isInteger(year))return '';
  const probe=new Date(Date.UTC(year,month-1,day));
  if(probe.getUTCFullYear()!==year||probe.getUTCMonth()!==month-1||probe.getUTCDate()!==day)return '';
  return `${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}

/** Read a "22 July 2026" date as ISO, or return an empty string. */
export function dayMonthYearDate(value:string):string{
  const m=DAY_FIRST.exec(value);
  return m?isoFromParts(MONTHS[m[2].toLowerCase()],Number(m[1]),Number(m[3])):'';
}

/** Read the first date in any supported AD format ("January 12, 2027", "12 January 2027", "01/12/2027"). */
export function anyDate(value:string):string{
  const mf=MONTH_FIRST.exec(value);
  if(mf)return isoFromParts(MONTHS[mf[1].toLowerCase()],Number(mf[2]),Number(mf[3]));
  const df=DAY_FIRST.exec(value);
  if(df)return isoFromParts(MONTHS[df[2].toLowerCase()],Number(df[1]),Number(df[3]));
  const num=NUMERIC_DATE.exec(value);
  return num?isoFromParts(Number(num[1]),Number(num[2]),Number(num[3])):'';
}

/** Extract positioned text from the PDF layout for field parsing. */
export function layoutText(bytes:Uint8Array):string{
  return extractPdfLayout(bytes).text;
}

import {clean,dayMonthYearDate,layoutText,type AdPdfDraft,type AdPdfMsnRange} from './ad-pdf-common';

// Stage 2 EASA AD PDF parser: reads the positioned text (with font ToUnicode
// mapping), then extracts the header fields and applicability scope (models, MSN
// ranges, exclusions) for manual review. The scope stays unverified; compliance
// obligations are NOT inferred here and the reviewed directive is saved without
// creating obligations.

const NOISE_LINE=/^(EASA\s+AD\s+No\.?\s*:|TE\.CAP\.|Page\s+\d+\s+of\s+\d+\b|An agency of the European Union|Proprietary document|Copies are not controlled|Confirm revision status|Airworthiness Directive$)/i;
const SECTION_HEADING=/^(Manufacturer|Applicability|Definitions|Groups|Effective\s*Date|Design\s+Approval|Type\/Model|TCDS|Foreign\s+AD|Supersedure|EASA\s+AD\s+No|Page\s+\d|Required\s+Action|Ref\.?\s*Publications|Remarks|Rev\.?|Subject|Compliance|Note\s*:)/i;
const EXCLUSION_START=/\b(?:except|excluding|other\s+than)\b/i;

function joinLines(parts:string[]):string{
  let out='';
  for(const raw of parts){
    const line=clean(raw);
    if(!line)continue;
    if(!out){out=line;continue}
    if(/-$/.test(out))out+=line;
    else out+=' '+line;
  }
  return out;
}

function extractEasaModels(paragraph:string):string[]{
  const head=paragraph.split(EXCLUSION_START)[0].split(/\b(?:MSN|manufacturer\s+serial\s+numbers?|serial\s+numbers?|s\/n|installed\s+on)\b/i)[0];
  const tokens=head.match(/\b(?:[A-Z]{1,5}-?\d{1,4}(?:-[A-Z0-9]+)*(?:\/[A-Z0-9]+)*|\d{2,4}-[A-Z][A-Z0-9]*(?:\/[A-Z0-9]+)*)\b/gi)||[];
  const models:string[]=[];
  for(const raw of tokens){
    const token=raw.toUpperCase();
    if(token.length<3||token.length>30||models.includes(token))continue;
    models.push(token);
    if(models.length>=50)break;
  }
  return models;
}

function extractEasaMsnRanges(paragraph:string):AdPdfMsnRange[]{
  const beforeExclusion=paragraph.split(EXCLUSION_START)[0];
  const clause=/\b(?:MSN|manufacturer\s+serial\s+numbers?|serial\s+numbers?|s\/n)\b[\s\S]*/i.exec(beforeExclusion)?.[0];
  if(!clause)return [];
  const ranges:AdPdfMsnRange[]=[];
  const add=(from:number,to:number|null)=>{
    if(!Number.isSafeInteger(from)||from<0||(to!=null&&(!Number.isSafeInteger(to)||to<from)))return;
    if(!ranges.some(r=>r.from===from&&r.to===to))ranges.push({from,to});
  };
  for(const m of clause.matchAll(/(\d{1,7})\s*(up\s+to|to|through|thru|until|[–—-])\s*(\d{1,7})/gi)){
    const sep=m[2];
    if(/^[-–—]$/.test(sep)&&Number(m[1])<1000)continue;
    add(Number(m[1]),Number(m[3]));
  }
  for(const m of clause.matchAll(/(\d{1,7})\s+(?:and\s+(?:subsequent|following)|onwards?)\b/gi))add(Number(m[1]),null);
  return ranges;
}

function extractEasaExclusions(paragraph:string):string[]{
  const out:string[]=[];
  for(const m of paragraph.matchAll(/\b(?:except|excluding|other\s+than)\b\s*([^.;]+)/gi)){
    const clause=clean(m[1]).replace(/^[,:;\s-]+|[,;\s]+$/g,'');
    if(clause&&!out.includes(clause))out.push(clause);
    if(out.length>=10)break;
  }
  return out;
}

/** Extract fields from the text lines of one EASA AD PDF. Throws when the file is
 * clearly not an EASA AD or when a required core field cannot be read. */
export function parseEasaAdText(input:string):AdPdfDraft{
  const rawLines=input.replace(/\r/g,'\n').split('\n').map(l=>clean(l)).filter(Boolean);
  // Drop repeated page headers/footers so section detection is not cut at page breaks.
  const lines=rawLines.filter(l=>!NOISE_LINE.test(l)&&!/©.*European Union Aviation Safety Agency/i.test(l));
  const text=lines.join('\n');
  if(!text.trim())throw Error('ملف PDF لا يحتوي نصًا قابلًا للقراءة');
  if(!/\bEASA\b|European Union Aviation Safety Agency/i.test(text))throw Error('ملف PDF لا يبدو توجيهاً من EASA');

  const warnings:string[]=[];

  const numMatch=/AD\s*No\.?\s*:?\s*([0-9]{4}-[0-9]{4})(?:\s*(R\s*[0-9]+))?/i.exec(text)
    ||/([0-9]{4}-[0-9]{4})(\s*R\s*[0-9]+)?/.exec(text);
  if(!numMatch)throw Error('تعذر قراءة رقم توجيه EASA من ملف PDF');
  const directiveNumber=numMatch[1];
  let revision=numMatch[2]?`R${numMatch[2].replace(/\D/g,'')}`:'';
  if(!revision){
    const headerEnd=lines.findIndex((l,i)=>i>0&&/^(?:Applicability|Manufacturer|ATA\s+\d|Required\s+Action)/i.test(l));
    const headerText=lines.slice(0,Math.min(headerEnd>0?headerEnd:lines.length,20)).join('\n');
    const rev=/\bRevision\s*(?:No\.?|Number)?\s*:?\s*0*([0-9]+)\b/i.exec(headerText);
    if(rev)revision=`R${rev[1]}`;
  }
  if(!revision)warnings.push('revision');

  const issuedLine=/(?:Issued|Issue\s*date)\s*:?\s*(?:the\s+)?([^\n]{0,60})/i.exec(text);
  let issueDate=issuedLine?dayMonthYearDate(issuedLine[1]):'';
  if(!issueDate){
    const original=/Original\s+issue\s*:?\s*([^\n]{0,60})/i.exec(text);
    if(original)issueDate=dayMonthYearDate(original[1]);
  }
  if(!issueDate){
    for(const line of lines){
      const lineDate=dayMonthYearDate(line);
      if(lineDate){issueDate=lineDate;break}
    }
  }
  if(!issueDate)throw Error('تعذر قراءة تاريخ إصدار توجيه EASA من ملف PDF');

  const effectiveLine=/Effective\s*Date\s*:?\s*(?:Revision\s*\d+\s*:\s*)?([^\n]{0,60})/i.exec(text);
  const effectiveDate=effectiveLine?dayMonthYearDate(effectiveLine[1]):'';
  if(!effectiveDate)warnings.push('effectiveDate');

  let subject='';
  const ataIndex=lines.findIndex(l=>/\bATA\s*\d{2}\b/i.test(l));
  if(ataIndex>=0){
    const parts=[lines[ataIndex]];
    for(let i=ataIndex+1;i<lines.length;i++){
      const line=lines[i];
      if(SECTION_HEADING.test(line))break;
      if(/\bATA\s*\d{2}\b/i.test(line))break;
      parts.push(line);
      if(parts.join(' ').length>=500)break;
    }
    subject=joinLines(parts).slice(0,500);
  }
  if(!subject){
    subject=`Airworthiness Directive ${directiveNumber}${revision?' '+revision:''}`;
    warnings.push('subject');
  }

  // Extract the applicability paragraph and its scope summary; EASA scope still
  // stays unverified and requires manual review before import.
  let applicabilityDetails='';
  const applicabilityIndex=lines.findIndex(l=>/^Applicability\s*:?/i.test(l));
  if(applicabilityIndex>=0){
    const parts=[lines[applicabilityIndex].replace(/^Applicability\s*:?\s*/i,'')];
    for(let i=applicabilityIndex+1;i<lines.length;i++){
      const line=lines[i];
      if(SECTION_HEADING.test(line))break;
      if(/\bATA\s*\d{2}\b/i.test(line))break;
      parts.push(line);
      if(parts.join(' ').length>=4000)break;
    }
    applicabilityDetails=joinLines(parts).slice(0,4000);
  }
  const applicabilityStatus=applicabilityDetails?'unverified':'missing';
  const scope=applicabilityDetails
    ?{applicableModels:extractEasaModels(applicabilityDetails),msnRanges:extractEasaMsnRanges(applicabilityDetails),exclusions:extractEasaExclusions(applicabilityDetails)}
    :{applicableModels:[],msnRanges:[],exclusions:[]};

  let complianceMethod='';
  const headingRe=/Required\s+Action(?:\(s\))?\s+and\s+Compliance\s+Time(?:\(s\))?/i;
  const heading=headingRe.exec(text);
  if(heading){
    const after=text.slice(heading.index+heading[0].length).replace(/^\s*:?\s*/,'');
    const next=/\n\s*(Ref\.?\s*Publications|Remarks\s*:|Special\s+Flight|Alternative\s+Methods|Note\s*:)/i.exec(after);
    complianceMethod=joinLines((next?after.slice(0,next.index):after).split('\n')).slice(0,2000);
  }
  if(!complianceMethod){
    const fallback=/Required\s+as\s+indicated[\s\S]{0,1800}/i.exec(text);
    if(fallback)complianceMethod=clean(fallback[0]).slice(0,2000);
  }
  if(!complianceMethod)warnings.push('complianceMethod');

  warnings.push(applicabilityStatus==='unverified'?'applicabilityUnverified':'scope');
  const sourceReference=`EASA AD ${directiveNumber}${revision?' '+revision:''}`.slice(0,200);

  return {
    authority:'EASA',
    directiveNumber,
    directiveType:'ad',
    revision,
    issueDate,
    effectiveDate,
    subject,
    complianceMethod,
    sourceReference,
    publishedAt:issueDate,
    warnings,
    pdfKind:'easa',
    applicabilityDetails,
    applicabilityStatus,
    applicableModels:scope.applicableModels,
    msnRanges:scope.msnRanges,
    exclusions:scope.exclusions,
  };
}

export function parseEasaAdPdf(bytes:Uint8Array):AdPdfDraft{
  return parseEasaAdText(layoutText(bytes));
}

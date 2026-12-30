import {clean,dayMonthYearDate,layoutText,type AdPdfDraft} from './ad-pdf-common';

// Stage 1 EASA AD PDF parser: reads the positioned text (with font ToUnicode
// mapping), then extracts the header fields for manual review. Applicability and
// compliance obligations are NOT inferred here; the reviewed directive is saved
// without creating obligations.

const NOISE_LINE=/^(EASA\s+AD\s+No\.?\s*:|TE\.CAP\.|Page\s+\d+\s+of\s+\d+\b|An agency of the European Union|Proprietary document|Copies are not controlled|Confirm revision status|Airworthiness Directive$)/i;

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
    const rev=/\bRevision\s*(?:No\.?)?\s*0*([0-9]+)\b/i.exec(text);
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
      if(/^(Manufacturer|Applicability|Definitions|Groups|Effective\s*Date|Design\s+Approval|Type\/Model|TCDS|Foreign\s+AD|Supersedure|EASA\s+AD\s+No|Page\s+\d|Required\s+Action|Ref\.?\s*Publications|Remarks|Rev\.?)/i.test(line))break;
      if(/\bATA\s*\d{2}\b/i.test(line))break;
      parts.push(line);
      if(parts.join(' ').length>=500)break;
    }
    subject=clean(parts.join(' ')).slice(0,500);
  }
  if(!subject){
    subject=`Airworthiness Directive ${directiveNumber}${revision?' '+revision:''}`;
    warnings.push('subject');
  }

  let complianceMethod='';
  const headingRe=/Required\s+Action(?:\(s\))?\s+and\s+Compliance\s+Time(?:\(s\))?/i;
  const heading=headingRe.exec(text);
  if(heading){
    const after=text.slice(heading.index+heading[0].length).replace(/^\s*:?\s*/,'');
    const next=/\n\s*(Ref\.?\s*Publications|Remarks\s*:|Special\s+Flight|Alternative\s+Methods|Note\s*:)/i.exec(after);
    complianceMethod=clean(next?after.slice(0,next.index):after).slice(0,2000);
  }
  if(!complianceMethod){
    const fallback=/Required\s+as\s+indicated[\s\S]{0,1800}/i.exec(text);
    if(fallback)complianceMethod=clean(fallback[0]).slice(0,2000);
  }
  if(!complianceMethod)warnings.push('complianceMethod');

  warnings.push('scope');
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
    applicabilityDetails:'',
    applicabilityStatus:'missing',
    applicableModels:[],
  };
}

export function parseEasaAdPdf(bytes:Uint8Array):AdPdfDraft{
  return parseEasaAdText(layoutText(bytes));
}

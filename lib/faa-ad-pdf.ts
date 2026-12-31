import {anyDate,clean,layoutText,type AdPdfApplicabilityStatus,type AdPdfDraft} from './ad-pdf-common';

// FAA AD PDF parser (Federal Register final rule layout or DRS document layout).
// It extracts the directive number, publication/effective dates, applicability
// paragraph and compliance time for manual review. Complex applicability is
// marked unverified and no compliance obligations are created.

const NOISE_LINE=/^(?:\d{4,6}\s+)?Federal\s+Register\s*\/\s*Vol\.|^\d{1,6}$|^VerDate\b|\bJkt\s+\d|\bPO\s+00000\b|^Rules\s+and\s+Regulations$|^Proposed\s+Rules$|^Notices$/i;

function publicationDate(rawText:string):string{
  const header=/Vol\.\s*\d+,\s*No\.\s*\d+\s*\/\s*[A-Za-z]+day,?\s+([A-Z][a-z]+\s+\d{1,2},?\s+\d{4})/i.exec(rawText);
  if(header){const d=anyDate(header[1]);if(d)return d;}
  const pub=/Publication\s+Date\s*:?\s*\[?([^\]\n]{6,40})\]?/i.exec(rawText);
  if(pub){const d=anyDate(pub[1]);if(d)return d;}
  const citation=/Citation\s+Publish\s+Date\s*:?\s*\[?([^\]\n]{6,40})\]?/i.exec(rawText);
  if(citation){const d=anyDate(citation[1]);if(d)return d;}
  const published=/Published\s+in\s+the\s+Federal\s+Register\s+on\s+([A-Z][a-z]+\s+\d{1,2},?\s+\d{4})/i.exec(rawText);
  if(published){const d=anyDate(published[1]);if(d)return d;}
  return '';
}

function directiveNumber(text:string):string{
  const patterns=[
    /\bAD\s*Number\s*:?\s*(\d{4}-\d{2}-\d{2})\b/i,
    /\bAD\s*(?:No\.?)?\s*(\d{4}-\d{2}-\d{2})\b/i,
    /^\s*(\d{4}-\d{2}-\d{2})\s+[A-Z][A-Za-z .&]+:/m,
    /\b(\d{4}-\d{2}-\d{2})\b/,
  ];
  for(const re of patterns){
    const m=re.exec(text);
    if(m)return m[1];
  }
  return '';
}

const KNOWN_SECTION=/^(?:Affected\s+ADs|Applicability|Subject|Unsafe\s+Condition|Compliance|Required\s+Actions|Exceptions|Alternative\s+Methods(?:\s+of\s+Compliance)?|Special\s+Flight|Terminating\s+Action|Definitions|Related\s+Service\s+Information|Credit\s+for\s+Prior|Material\s+Incorporated|Effective\s+Date)\b/i;
const FRONT_HEADING=/^(?:AGENCY:|ACTION:|SUMMARY:|DATES:|ADDRESSES:|FOR\s+FURTHER\s+INFORMATION\s+CONTACT:|SUPPLEMENTARY\s+INFORMATION:|TABLE\s+OF\s+CONTENTS:|Airworthiness\s+Directives\s*;)/i;

function isNextSection(line:string):boolean{
  if(/^\([a-z]\)\s+/.test(line)){
    if(line.length<=110&&KNOWN_SECTION.test(line.replace(/^\([a-z]\)\s+/,'')))return true;
    if(line.length<=70&&/^\([a-z]\)\s+[A-Z][A-Za-z-]*(?:\s+[A-Za-z()-]+){0,5}\s*$/.test(line))return true;
  }
  if(/^(?:PART\s+39\b|§\s*39\.13\b|\[\s*§\s*39\.13)/i.test(line))return true;
  return FRONT_HEADING.test(line);
}

/** Collect the lines that follow a section heading up to the next section heading. */
function sectionAfter(lines:string[],headingRe:RegExp):string{
  for(let i=0;i<lines.length;i++){
    const line=lines[i];
    const m=headingRe.exec(line);
    if(!m)continue;
    const rest=line.slice(m.index+m[0].length).replace(/^[\s:.\-]+/,'').trim();
    const parts:string[]=rest?[rest]:[];
    for(let j=i+1;j<lines.length;j++){
      if(isNextSection(lines[j]))break;
      parts.push(lines[j]);
    }
    if(parts.length)return clean(parts.join(' '));
  }
  return '';
}

/** Collect a paragraph that starts with the given regex until the next section heading. */
function paragraphFrom(lines:string[],startRe:RegExp):string{
  for(let i=0;i<lines.length;i++){
    if(!startRe.test(lines[i]))continue;
    const parts=[lines[i]];
    for(let j=i+1;j<lines.length;j++){
      if(isNextSection(lines[j]))break;
      parts.push(lines[j]);
    }
    return clean(parts.join(' '));
  }
  return '';
}

// Wording that makes an applicability paragraph conditional or list-based. Such
// paragraphs stay unverified so a reviewer must confirm them manually.
const COMPLEX_APPLICABILITY=/serial\s+numbers?|\bs\/n\b|\bMSN\b|manufacturer\s+serial|as\s+identified\s+in|identified\s+in\s+paragraph|in\s+accordance\s+with|modified\s+in\s+accordance|provisioned|equipped\s+with|\bhaving\b|\bexcept\b|group\s+\d|\bgroups?\b|service\s+bulletin|\bSB\b|\bSTC\b|supplemental\s+type\s+certificate|configuration|on\s+which|aircraft\s+having|listed\s+in|paragraph\s*\([a-z0-9]+\)|\([1-9]\)\s/i;

function simpleApplicableModels(paragraph:string):string[]{
  const m=/^This\s+AD\s+applies\s+to\s+(?:all\s+)?(.+?)\s+Model\s+(.+?)\s+(?:series\s+)?(?:airplanes|helicopters|engines|propellers),?\s*certificated\s+in\s+any\s+category\.?$/i.exec(paragraph);
  if(!m)return [];
  const tokens=m[2].split(/\s*,\s*(?:and\s+)?|\s+and\s+/i).map(t=>t.replace(/\bseries\b/ig,'').replace(/^Model\s+/i,'').trim()).filter(Boolean);
  if(!tokens.length)return [];
  for(const token of tokens){
    if(token.length<2||token.length>40)return [];
    if(!/^[A-Z0-9]/i.test(token))return [];
    if(COMPLEX_APPLICABILITY.test(token))return [];
  }
  return Array.from(new Set(tokens.map(t=>t.replace(/\s+/g,' '))));
}

/** Extract fields from the text lines of one FAA AD PDF. Throws when the file is
 * clearly not an FAA AD or when the directive number cannot be read. */
export function parseFaaAdText(input:string):AdPdfDraft{
  const raw=input.replace(/\r/g,'\n');
  if(!raw.trim())throw Error('ملف PDF لا يحتوي نصًا قابلًا للقراءة');
  if(!/Federal\s+Aviation\s+Administration|\bFAA\b|Department\s+of\s+Transportation|14\s*CFR\s*Part\s*39/i.test(raw))throw Error('ملف PDF لا يبدو توجيهاً من FAA');
  if(/Federal\s+Register\s*\/\s*Vol\.[^\n]*\/\s*(?:Proposed\s+Rules|Notices)\b/i.test(raw))throw Error('ملف PDF ليس توجيهاً نهائياً من FAA (قسم Proposed Rules أو Notices)');

  const allLines=raw.split('\n').map(l=>clean(l)).filter(l=>l&&!NOISE_LINE.test(l));
  const headerRe=/(?:\[\s*(?:Docket\s+No\.|Amendment\s+\d)|AD\s*Number\s*:)/i;
  const start=allLines.findIndex(l=>headerRe.test(l));
  let end=allLines.length;
  if(start>=0){
    for(let i=start+1;i<allLines.length;i++){
      if(headerRe.test(allLines[i])){end=i;break}
    }
  }
  const lines=start>=0?allLines.slice(start,end):allLines;
  
  const text=lines.join('\n');

  const warnings:string[]=[];
  const number=directiveNumber(text);
  if(!number)throw Error('تعذر قراءة رقم توجيه FAA من ملف PDF');

  const pubDate=publicationDate(raw);
  if(!pubDate)warnings.push('issueDate');

  const effectiveSection=sectionAfter(lines,/(?:\([a-z]\)\s*Effective\s+Date\b|Effective\s+Date\s*:)/i);
  let effectiveDate=anyDate(effectiveSection);
  if(!effectiveDate){
    const sentence=/This\s+AD\s+is\s+effective\s+([^.]{6,60})|airworthiness\s+directive\s*\(AD\)\s+is\s+effective\s+([^.]{6,60})/i.exec(text);
    if(sentence)effectiveDate=anyDate(sentence[1]||sentence[2]);
  }
  if(!effectiveDate)warnings.push('effectiveDate');

  let subject='';
  const titleLine=lines.find(l=>/Airworthiness\s+Directives\s*;/i.test(l));
  if(titleLine){
    const m=/Airworthiness\s+Directives\s*;\s*(.+?)(?:\s*(?:•|You may|AGENCY:|$))/i.exec(titleLine);
    subject=clean(m?m[1]:titleLine.replace(/^.*Airworthiness\s+Directives\s*;\s*/i,'')).slice(0,500);
  }
  if(!subject){
    const subjectSection=sectionAfter(lines,/\([a-z]\)\s*Subject\b/i);
    if(subjectSection.length>=5)subject=subjectSection.slice(0,500);
  }
  if(!subject){
    subject=`FAA Airworthiness Directive ${number}`;
    warnings.push('subject');
  }

  let applicability=sectionAfter(lines,/(?:\([a-z0-9]+\)\s*Applicability\b|Applicability\s*:?\s*$)/i);
  if(!applicability)applicability=paragraphFrom(lines,/^This\s+AD\s+applies\s+to\b/i);
  let applicabilityStatus:AdPdfApplicabilityStatus='missing';
  let applicableModels:string[]=[];
  if(applicability){
    const complex=COMPLEX_APPLICABILITY.test(applicability)||applicability.length>650;
    const models=complex?[]:simpleApplicableModels(applicability);
    if(models.length){
      applicabilityStatus='simple';
      applicableModels=models;
    }else{
      applicabilityStatus='unverified';
      warnings.push('applicabilityUnverified');
    }
  }else{
    warnings.push('applicability');
  }

  let complianceTime=sectionAfter(lines,/(?:\([a-z0-9]+\)\s*Compliance\b|Compliance\s*:\s*$)/i);
  if(!complianceTime)complianceTime=paragraphFrom(lines,/^Comply\s+with\s+this\s+AD\s+within\b/i);
  if(!complianceTime){
    const fallback=/(?:Comply\s+with\s+this\s+AD\s+within|Within\s+\d+\s+(?:days?|months?|years?|hours?|cycles?))[^.\n]{0,300}\./i.exec(text);
    if(fallback)complianceTime=clean(fallback[0]);
  }
  if(!complianceTime)warnings.push('complianceTime');

  return {
    authority:'FAA',
    directiveNumber:number,
    directiveType:'ad',
    revision:'',
    issueDate:pubDate,
    effectiveDate,
    subject,
    complianceMethod:complianceTime.slice(0,2000),
    sourceReference:`FAA AD ${number}`.slice(0,200),
    publishedAt:pubDate,
    warnings,
    pdfKind:'faa',
    applicabilityDetails:applicability.slice(0,4000),
    applicabilityStatus,
    applicableModels,
    msnRanges:[],
    exclusions:[],
  };
}

export function parseFaaAdPdf(bytes:Uint8Array):AdPdfDraft{
  return parseFaaAdText(layoutText(bytes));
}

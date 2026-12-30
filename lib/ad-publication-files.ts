import {inflateSync,unzlibSync} from 'fflate';
import {parseCSV,readImportFile} from './excel-reader';

// AD/SP publication package files: CSV, Excel (.xlsx) and PDF. CSV and Excel are
// converted to the same CSV text contract the existing csv-preview/csv-import
// actions already validate, so limits, duplicate checks and audit stay unchanged.
export type AdPackageFormat='csv'|'xlsx'|'pdf';

const MAX_CSV_BYTES=1024*1024;
const MAX_XLSX_BYTES=5*1024*1024;
const MAX_PDF_BYTES=5*1024*1024;

export const AD_PACKAGE_ACCEPT:Record<AdPackageFormat,string>={
  csv:'.csv,text/csv',
  xlsx:'.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pdf:'.pdf,application/pdf',
};

export function rowsToCsv(rows:string[][]):string{
  return rows.map(row=>row.map(cell=>{
    const value=cell==null?'':String(cell);
    return /[",\r\n]/.test(value)?'"'+value.replace(/"/g,'""')+'"':value;
  }).join(',')).join('\r\n')+'\r\n';
}

function latin1(bytes:Uint8Array):string{
  let out='';
  for(let i=0;i<bytes.length;i+=4096)out+=String.fromCharCode(...bytes.subarray(i,Math.min(i+4096,bytes.length)));
  return out;
}

function tryInflate(data:Uint8Array):Uint8Array|null{
  try{return unzlibSync(data)}catch{/* try raw deflate */}
  try{return inflateSync(data)}catch{return null}
}

type Tok={k:'str'|'num'|'op'|'open'|'close';v?:string|number};
const ARR=Symbol('arr');

function readLiteral(src:string,start:number):{value:string;next:number}{
  let i=start+1,depth=1,out='';
  while(i<src.length){
    const c=src[i];
    if(c==='\\'){
      const n=src[i+1];
      if(n==='n'){out+='\n';i+=2}
      else if(n==='r'){out+='\r';i+=2}
      else if(n==='t'){out+='\t';i+=2}
      else if(n==='b'){out+='\b';i+=2}
      else if(n==='f'){out+='\f';i+=2}
      else if(n==='('||n===')'||n==='\\'){out+=n;i+=2}
      else if(n==='\r'){i+=src[i+2]==='\n'?3:2}
      else if(n==='\n'){i+=2}
      else if(n>='0'&&n<='7'){
        let oct='';let j=i+1;
        while(j<src.length&&oct.length<3&&src[j]>='0'&&src[j]<='7'){oct+=src[j];j++}
        out+=String.fromCharCode(parseInt(oct,8));i=j;
      }
      else{out+=n||'';i+=2}
      continue;
    }
    if(c==='('){depth++;out+='(';i++;continue}
    if(c===')'){
      depth--;
      if(depth===0){i++;break}
      out+=')';i++;continue;
    }
    out+=c;i++;
  }
  return {value:out,next:i};
}

function readHex(src:string,start:number):{value:string;next:number}{
  let i=start+1,hex='';
  while(i<src.length&&src[i]!=='>'){
    const c=src[i];
    if(/[0-9a-fA-F]/.test(c))hex+=c;
    i++;
  }
  i++;
  if(hex.length%2)hex+='0';
  const bytes=new Uint8Array(hex.length/2);
  for(let k=0;k<bytes.length;k++)bytes[k]=parseInt(hex.slice(k*2,k*2+2),16);
  if(bytes.length>=2&&bytes[0]===0xFE&&bytes[1]===0xFF){
    let s='';
    for(let k=2;k+1<bytes.length;k+=2)s+=String.fromCharCode((bytes[k]<<8)|bytes[k+1]);
    return {value:s,next:i};
  }
  return {value:latin1(bytes),next:i};
}

function tokenize(src:string):Tok[]{
  const toks:Tok[]=[];
  let i=0;
  const n=src.length;
  const delim=/[\s[\]<>()/%]/;
  while(i<n){
    const c=src[i];
    if(c===' '||c==='\t'||c==='\r'||c==='\n'||c==='\f'||c==='\0'){i++;continue}
    if(c==='%'){while(i<n&&src[i]!=='\n'&&src[i]!=='\r')i++;continue}
    if(c==='('){
      const r=readLiteral(src,i);
      toks.push({k:'str',v:r.value});i=r.next;continue;
    }
    if(c==='<'){
      if(src[i+1]==='<'){i+=2;continue}
      const r=readHex(src,i);
      toks.push({k:'str',v:r.value});i=r.next;continue;
    }
    if(c==='>'){i+=src[i+1]==='>'?2:1;continue}
    if(c==='['){toks.push({k:'open'});i++;continue}
    if(c===']'){toks.push({k:'close'});i++;continue}
    if(c==='/'){
      i++;
      while(i<n&&!delim.test(src[i]))i++;
      continue;
    }
    if(c==='+'||c==='-'||c==='.'||(c>='0'&&c<='9')){
      let j=i+1;
      while(j<n&&/[0-9.eE+-]/.test(src[j]))j++;
      const num=Number(src.slice(i,j));
      if(Number.isFinite(num))toks.push({k:'num',v:num});
      i=j;continue;
    }
    let j=i;
    while(j<n&&!delim.test(src[j]))j++;
    if(j===i){i++;continue}
    toks.push({k:'op',v:src.slice(i,j)});i=j;
  }
  return toks;
}

function contentStreamText(content:string):string{
  const toks=tokenize(content);
  const stack:unknown[]=[];
  let line='',out='';
  const nl=()=>{if(line.trim()){out+=line.trim()+'\n';line=''}};
  for(const tok of toks){
    if(tok.k==='num'||tok.k==='str'){stack.push(tok.v);continue}
    if(tok.k==='open'){stack.push(ARR);continue}
    if(tok.k==='close'){
      const arr:unknown[]=[];
      while(stack.length){const x=stack.pop();if(x===ARR)break;arr.unshift(x)}
      stack.push(arr);continue;
    }
    const op=String(tok.v);
    if(op==='Tj'||op==="'"||op==='"'){
      if(op!=='Tj')nl();
      const s=stack.length?stack[stack.length-1]:'';
      if(typeof s==='string')line+=s;
    }else if(op==='TJ'){
      const arr=stack.length?stack[stack.length-1]:[];
      if(Array.isArray(arr)){
        for(const item of arr){
          if(typeof item==='string')line+=item;
          else if(typeof item==='number'&&item<=-120)line+=' ';
        }
      }
    }else if(op==='Td'||op==='TD'){
      const nums=stack.filter((x):x is number=>typeof x==='number');
      const ty=nums.length>=2?nums[nums.length-1]:0;
      if(ty!==0)nl();
      else if(line&&!line.endsWith(' '))line+=' ';
    }else if(op==='T*'||op==='Tm'||op==='ET')nl();
    stack.length=0;
  }
  nl();
  return out;
}

/** Best-effort text extraction from a PDF (uncompressed and FlateDecode streams). */
export function extractPdfText(bytes:Uint8Array):string{
  const raw=latin1(bytes);
  if(!raw.startsWith('%PDF-'))throw Error('ملف PDF غير صالح');
  const parts:string[]=[];
  let at=0,found=false;
  while(true){
    const start=raw.indexOf('stream',at);
    if(start<0)break;
    if(raw.slice(Math.max(0,start-3),start)==='end'){at=start+6;continue}
    let dataStart=start+6;
    if(raw[dataStart]==='\r')dataStart++;
    if(raw[dataStart]==='\n')dataStart++;
    const end=raw.indexOf('endstream',dataStart);
    if(end<0)break;
    const dictStart=raw.lastIndexOf('<<',start);
    const dict=dictStart>=0?raw.slice(dictStart,start):'';
    let data=bytes.subarray(dataStart,end);
    while(data.length&&(data[data.length-1]===10||data[data.length-1]===13))data=data.subarray(0,data.length-1);
    if(/\/FlateDecode/.test(dict)){
      const inflated=tryInflate(data);
      data=inflated??new Uint8Array();
    }
    if(data.length){
      parts.push(contentStreamText(latin1(data)));
      found=true;
    }
    at=end+9;
  }
  const text=parts.join('').trim();
  if(!found||!text)throw Error('تعذر استخراج نص من ملف PDF');
  return text;
}

/** Convert extracted PDF text into CSV text when it holds a publication table. */
export function pdfTextToCsv(text:string):string{
  const lines=text.split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  if(lines.length<2)throw Error('ملف PDF لا يحتوي جدول منشورات');
  const sample=lines.slice(0,5);
  const count=(ch:string)=>sample.reduce((sum,l)=>sum+l.split(ch).length-1,0);
  const multiSpace=sample.reduce((sum,l)=>sum+(l.match(/\s{2,}/g)?.length||0),0);
  const tab=count('\t'),pipe=count('|'),comma=count(','),semi=count(';');
  let split:(l:string)=>string[];
  if(tab>0&&tab>=pipe&&tab>=comma)split=l=>l.split('\t');
  else if(pipe>0&&pipe>=comma)split=l=>l.split('|');
  else if(comma>0)split=l=>parseCSV(l)[0]||[];
  else if(semi>0&&semi>=multiSpace)split=l=>l.split(';');
  else if(multiSpace>0)split=l=>l.split(/\s{2,}/);
  else throw Error('ملف PDF لا يحتوي أعمدة واضحة للمنشورات');
  const rows=lines.map(l=>split(l).map(c=>c.trim()));
  if((rows[0]||[]).length<2)throw Error('ملف PDF لا يحتوي أعمدة كافية');
  return rowsToCsv(rows);
}

/** Read one selected package file and return the CSV text used by the API. */
export async function packageFileToCsv(file:File,format:AdPackageFormat):Promise<string>{
  if(!file)throw Error('لم يُختر ملف');
  if(file.size<=0)throw Error('الملف فارغ');
  if(format==='csv'){
    if(file.size>MAX_CSV_BYTES)throw Error('ملف منشورات AD أكبر من 1 ميجابايت');
    const text=await file.text();
    if(!text.trim())throw Error('ملف منشورات AD فارغ');
    return text;
  }
  if(format==='xlsx'){
    if(file.size>MAX_XLSX_BYTES)throw Error('الحد الأقصى للملف 5 MiB');
    const book=await readImportFile(file);
    const rows=book.sheets[0]?.rows||[];
    if(rows.length<2)throw Error('ملف Excel لا يحتوي صفوفًا');
    return rowsToCsv(rows);
  }
  if(file.size>MAX_PDF_BYTES)throw Error('حجم ملف PDF يتجاوز 5 ميجابايت');
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(!(bytes[0]===0x25&&bytes[1]===0x50&&bytes[2]===0x44&&bytes[3]===0x46&&bytes[4]===0x2D))throw Error('ملف PDF غير صالح');
  return pdfTextToCsv(extractPdfText(bytes));
}

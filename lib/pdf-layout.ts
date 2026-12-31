import {inflateSync,unzlibSync} from 'fflate';

// Layout-aware PDF text extraction for publication PDFs (EASA/FAA ADs).
// Reads indirect objects, expands object streams, decodes FlateDecode streams,
// maps font codes through their ToUnicode CMap, interprets the text operators and
// rebuilds positioned lines so field parsing can use layout order. Scanned/image
// PDFs have no text operators and are rejected by the caller.

export type PdfLayoutLine={page:number;y:number;x:number;text:string};
export type PdfLayout={lines:PdfLayoutLine[];text:string};

type PdfObject={num:number;dict:string;stream:Uint8Array|null};

function latin1(bytes:Uint8Array):string{
  let out='';
  for(let i=0;i<bytes.length;i+=4096)out+=String.fromCharCode(...bytes.subarray(i,Math.min(i+4096,bytes.length)));
  return out;
}

function inflateAny(data:Uint8Array):Uint8Array|null{
  try{return unzlibSync(data)}catch{/* raw deflate fallback */}
  try{return inflateSync(data)}catch{return null}
}

function parseObjects(bytes:Uint8Array):Map<number,PdfObject>{
  const raw=latin1(bytes);
  const map=new Map<number,PdfObject>();
  const header=/(\d+)\s+(\d+)\s+obj\b/g;
  let match:RegExpExecArray|null;
  while((match=header.exec(raw))){
    const num=Number(match[1]);
    const bodyStart=header.lastIndex;
    const streamIdx=raw.indexOf('stream',bodyStart);
    let dictEnd=raw.indexOf('endobj',bodyStart);
    if(dictEnd<0)dictEnd=raw.length;
    if(streamIdx>=0&&streamIdx<dictEnd){
      const dictText=raw.slice(bodyStart,streamIdx);
      let dataStart=streamIdx+6;
      if(raw[dataStart]==='\r')dataStart++;
      if(raw[dataStart]==='\n')dataStart++;
      let dataEnd=-1;
      if(!/\/Length\s+\d+\s+\d+\s+R/.test(dictText)){
        const lenMatch=/\/Length\s+(\d+)/.exec(dictText);
        if(lenMatch){
          const len=Number(lenMatch[1]);
          if(dataStart+len<=bytes.length&&raw.slice(dataStart+len,dataStart+len+12).includes('endstream'))dataEnd=dataStart+len;
        }
      }
      if(dataEnd<0){
        const es=raw.indexOf('endstream',dataStart);
        if(es>=0)dataEnd=es;
      }
      if(dataEnd<0){header.lastIndex=dictEnd+6;continue}
      let data=bytes.subarray(dataStart,dataEnd);
      const filter=/\/Filter\s*(\[[^\]]*\]|\/\w+)/.exec(dictText);
      if(filter&&/FlateDecode/.test(filter[1])){
        const inflated=inflateAny(data);
        if(inflated)data=inflated;
      }
      map.set(num,{num,dict:dictText,stream:data});
      const after=raw.indexOf('endobj',dataEnd);
      header.lastIndex=(after>=0?after:dataEnd)+6;
      continue;
    }
    map.set(num,{num,dict:raw.slice(bodyStart,dictEnd),stream:null});
    header.lastIndex=Math.min(raw.length,dictEnd+6);
  }
  // Expand compressed object streams (/Type /ObjStm).
  for(const obj of [...map.values()]){
    if(!/\/Type\s*\/ObjStm\b/.test(obj.dict)||!obj.stream)continue;
    const text=latin1(obj.stream);
    const firstMatch=/\/First\s+(\d+)/.exec(obj.dict);
    const countMatch=/\/N\s+(\d+)/.exec(obj.dict);
    if(!firstMatch||!countMatch)continue;
    const first=Number(firstMatch[1]);
    const count=Number(countMatch[1]);
    const head=text.slice(0,first).trim().split(/\s+/);
    for(let i=0;i<count;i++){
      const num=Number(head[i*2]);
      const offset=Number(head[i*2+1]);
      if(!Number.isFinite(num)||!Number.isFinite(offset))continue;
      const start=first+offset;
      const end=i+1<count?first+Number(head[(i+1)*2+1]):text.length;
      if(!map.has(num))map.set(num,{num,dict:text.slice(start,end),stream:null});
    }
  }
  return map;
}

function refNum(value:string|null):number|null{
  if(!value)return null;
  const m=/^\s*(\d+)\s+\d+\s+R\b/.exec(value);
  return m?Number(m[1]):null;
}

function dictValue(dict:string,key:string):string|null{
  const idx=dict.indexOf('/'+key);
  if(idx<0)return null;
  let i=idx+key.length+1;
  while(i<dict.length&&/\s/.test(dict[i]))i++;
  const refMatch=/^(\d+)\s+(\d+)\s+R\b/.exec(dict.slice(i));
  if(refMatch)return `${refMatch[1]} ${refMatch[2]} R`;
  if(dict.startsWith('<<',i)){
    let depth=0;const start=i;
    for(;i<dict.length;i++){
      if(dict[i]==='<'&&dict[i+1]==='<'){depth++;i++;continue}
      if(dict[i]==='>'&&dict[i+1]==='>'){depth--;i++;if(depth===0)return dict.slice(start,i+1);continue}
    }
    return dict.slice(start);
  }
  if(dict[i]==='['){
    let depth=0;const start=i;
    for(;i<dict.length;i++){
      if(dict[i]==='[')depth++;
      else if(dict[i]===']'){depth--;if(depth===0)return dict.slice(start,i+1)}
    }
    return dict.slice(start);
  }
  const start=i;
  while(i<dict.length&&!/\s/.test(dict[i])&&dict[i]!=='/'&&!dict.startsWith('>>',i))i++;
  return dict.slice(start,i);
}

function refDict(value:string|null):Record<string,number>{
  const out:Record<string,number>={};
  if(!value)return out;
  const re=/\/([^\s/<>\[\]()]+)\s+(\d+)\s+\d+\s+R/g;
  let m:RegExpExecArray|null;
  while((m=re.exec(value)))out[m[1]]=Number(m[2]);
  return out;
}

function hexBytes(hex:string):Uint8Array{
  const clean=hex.length%2?hex+'0':hex;
  const out=new Uint8Array(clean.length/2);
  for(let i=0;i<out.length;i++)out[i]=parseInt(clean.slice(i*2,i*2+2),16);
  return out;
}

function utf16be(bytes:Uint8Array):string{
  let s='';
  for(let i=0;i+1<bytes.length;i+=2)s+=String.fromCharCode((bytes[i]<<8)|bytes[i+1]);
  if(bytes.length%2)s+=String.fromCharCode(bytes[bytes.length-1]);
  return s;
}

type FontDecoder={codeLength:number;decode:(bytes:Uint8Array)=>string;width?:(bytes:Uint8Array)=>number};

function parseToUnicode(text:string):{map:Map<number,string>;codeLength:number}{
  const map=new Map<number,string>();
  let codeLength=0;
  const cs=/begincodespacerange([\s\S]*?)endcodespacerange/.exec(text);
  if(cs){
    const m=/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>/.exec(cs[1]);
    if(m)codeLength=Math.max(1,m[1].length/2);
  }
  const bc=/beginbfchar([\s\S]*?)endbfchar/g;
  let sec:RegExpExecArray|null;
  while((sec=bc.exec(text))){
    const re=/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g;
    let m:RegExpExecArray|null;
    while((m=re.exec(sec[1]))){
      map.set(parseInt(m[1],16),utf16be(hexBytes(m[2])));
      if(!codeLength)codeLength=Math.max(1,m[1].length/2);
    }
  }
  const br=/beginbfrange([\s\S]*?)endbfrange/g;
  while((sec=br.exec(text))){
    const re=/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<([0-9a-fA-F]*)>|\[([^\]]*)\])/g;
    let m:RegExpExecArray|null;
    while((m=re.exec(sec[1]))){
      const lo=parseInt(m[1],16),hi=parseInt(m[2],16);
      if(!codeLength)codeLength=Math.max(1,m[1].length/2);
      if(m[4]!=null){
        const base=hexBytes(m[4]);
        const units:number[]=[];
        for(let k=0;k+1<base.length;k+=2)units.push((base[k]<<8)|base[k+1]);
        if(!units.length)units.push(base[0]||0);
        for(let code=lo;code<=hi&&code-lo<65536;code++){
          const cur=units.slice();
          cur[cur.length-1]+=code-lo;
          map.set(code,cur.map(u=>String.fromCharCode(u&0xffff)).join(''));
        }
      }else if(m[5]!=null){
        const arr=[...m[5].matchAll(/<([0-9a-fA-F]*)>/g)].map(x=>utf16be(hexBytes(x[1])));
        for(let code=lo;code<=hi&&code-lo<arr.length;code++)map.set(code,arr[code-lo]);
      }
    }
  }
  return {map,codeLength:codeLength||1};
}

function fallbackDecoder(codeLength:number, widthOf?:(code:number)=>number):FontDecoder{
  return {codeLength,
    decode:(bytes)=>{
      if(codeLength===2)return utf16be(bytes);
      let s='';
      for(const b of bytes)s+=String.fromCharCode(b);
      return s;
    },
    width:widthOf?((bytes)=>{
      let units=0;
      for(let i=0;i+codeLength<=bytes.length;i+=codeLength){
        let code=0;
        for(let k=0;k<codeLength;k++)code=(code*256)|bytes[i+k];
        units+=widthOf(code);
      }
      return units;
    }):undefined};
}

function widthNumbers(value:string,objects:Map<number,PdfObject>):number[]{
  let text=value;
  const ref=refNum(value);
  if(ref!=null)text=objects.get(ref)?.dict||'';
  const out:number[]=[];
  for(const m of text.matchAll(/-?\d+(?:\.\d+)?/g))out.push(Number(m[0]));
  return out;
}

function parseCidWidths(value:string,objects:Map<number,PdfObject>):Map<number,number>{
  let text=value;
  const ref=refNum(value);
  if(ref!=null)text=objects.get(ref)?.dict||'';
  const map=new Map<number,number>();
  const toks=[...text.matchAll(/\[|\]|-?\d+(?:\.\d+)?/g)].map(m=>m[0]);
  let i=0;
  while(i<toks.length){
    if(toks[i]==='['||toks[i]===']'){i++;continue}
    const first=Number(toks[i++]);
    if(toks[i]==='['){
      i++;let cid=first;
      while(i<toks.length&&toks[i]!==']'){map.set(cid++,Number(toks[i++]));}
      i++;
    }else{
      const last=Number(toks[i++]);
      const w=Number(toks[i++]);
      if(Number.isFinite(last)&&Number.isFinite(w)&&last>=first)for(let c=first;c<=last&&c-first<65536;c++)map.set(c,w);
    }
  }
  return map;
}

function fontWidthLookup(objects:Map<number,PdfObject>,font:PdfObject,isType0:boolean):((code:number)=>number)|null{
  try{
    if(isType0){
      const desc=dictValue(font.dict,'DescendantFonts')||'';
      const m=/\[\s*(\d+)\s+\d+\s+R/.exec(desc)||/^\s*(\d+)\s+\d+\s+R/.exec(desc);
      const cid=m?objects.get(Number(m[1])):null;
      if(!cid)return null;
      const dwRaw=dictValue(cid.dict,'DW');
      const dw=dwRaw!=null&&Number.isFinite(Number(dwRaw))?Number(dwRaw):1000;
      const wRaw=dictValue(cid.dict,'W');
      const map=wRaw?parseCidWidths(wRaw,objects):new Map<number,number>();
      return (code)=>map.get(code)??dw;
    }
    const widthsRaw=dictValue(font.dict,'Widths');
    if(!widthsRaw)return null;
    const widths=widthNumbers(widthsRaw,objects);
    if(!widths.length)return null;
    const firstRaw=dictValue(font.dict,'FirstChar');
    const first=firstRaw!=null&&Number.isFinite(Number(firstRaw))?Number(firstRaw):0;
    return (code)=>{const i=code-first;return i>=0&&i<widths.length?widths[i]:500};
  }catch{return null}
}

function buildFontDecoder(objects:Map<number,PdfObject>,fontNum:number):FontDecoder{
  const font=objects.get(fontNum);
  if(!font)return fallbackDecoder(1);
  const isType0=/\/Subtype\s*\/Type0\b/.test(font.dict);
  const defaultLen=isType0?2:1;
  const widthOf=fontWidthLookup(objects,font,isType0);
  const toUniRef=refNum(dictValue(font.dict,'ToUnicode'));
  if(toUniRef!=null){
    const toUni=objects.get(toUniRef);
    if(toUni?.stream){
      const cmap=parseToUnicode(latin1(toUni.stream));
      const len=cmap.codeLength||defaultLen;
      return {codeLength:len,
        decode:(bytes)=>{
          let s='';
          for(let i=0;i+len<=bytes.length;i+=len){
            let code=0;
            for(let k=0;k<len;k++)code=(code*256)|bytes[i+k];
            const ch=cmap.map.get(code);
            if(ch!=null)s+=ch;
          }
          return s;
        },
        width:widthOf?((bytes)=>{
          let units=0;
          for(let i=0;i+len<=bytes.length;i+=len){
            let code=0;
            for(let k=0;k<len;k++)code=(code*256)|bytes[i+k];
            units+=widthOf(code);
          }
          return units;
        }):undefined};
    }
  }
  return fallbackDecoder(defaultLen,widthOf??undefined);
}

type CToken={k:'num'|'str'|'name'|'op'|'open'|'close';v?:number|string|Uint8Array};

function readLiteralBytes(src:string,start:number):{value:Uint8Array;next:number}{
  let i=start+1,depth=1;
  const bytes:number[]=[];
  while(i<src.length){
    const c=src[i];
    if(c==='\\'){
      const n=src[i+1];
      if(n==='n'){bytes.push(10);i+=2}
      else if(n==='r'){bytes.push(13);i+=2}
      else if(n==='t'){bytes.push(9);i+=2}
      else if(n==='b'){bytes.push(8);i+=2}
      else if(n==='f'){bytes.push(12);i+=2}
      else if(n==='('||n===')'||n==='\\'){bytes.push(n.charCodeAt(0));i+=2}
      else if(n==='\r'){i+=src[i+2]==='\n'?3:2}
      else if(n==='\n'){i+=2}
      else if(n>='0'&&n<='7'){
        let oct='';let j=i+1;
        while(j<src.length&&oct.length<3&&src[j]>='0'&&src[j]<='7'){oct+=src[j];j++}
        bytes.push(parseInt(oct,8)&0xff);i=j;
      }
      else{bytes.push((n||'').charCodeAt(0)||0);i+=2}
      continue;
    }
    if(c==='('){depth++;bytes.push(40);i++;continue}
    if(c===')'){
      depth--;
      if(depth===0){i++;break}
      bytes.push(41);i++;continue;
    }
    bytes.push(c.charCodeAt(0)&0xff);i++;
  }
  return {value:Uint8Array.from(bytes),next:i};
}

function tokenizeContent(src:string):CToken[]{
  const toks:CToken[]=[];
  let i=0;
  const n=src.length;
  const delim=/[\s[\]<>()/%]/;
  while(i<n){
    const c=src[i];
    if(c===' '||c==='\t'||c==='\r'||c==='\n'||c==='\f'||c==='\0'){i++;continue}
    if(c==='%'){while(i<n&&src[i]!=='\n'&&src[i]!=='\r')i++;continue}
    if(c==='('){
      const r=readLiteralBytes(src,i);
      toks.push({k:'str',v:r.value});i=r.next;continue;
    }
    if(c==='<'){
      if(src[i+1]==='<'){i+=2;continue}
      let j=i+1,hex='';
      while(j<n&&src[j]!=='>'){if(/[0-9a-fA-F]/.test(src[j]))hex+=src[j];j++}
      j++;
      toks.push({k:'str',v:hexBytes(hex)});i=j;continue;
    }
    if(c==='>'){i+=src[i+1]==='>'?2:1;continue}
    if(c==='['){toks.push({k:'open'});i++;continue}
    if(c===']'){toks.push({k:'close'});i++;continue}
    if(c==='/'){
      let j=i+1;
      while(j<n&&!delim.test(src[j]))j++;
      toks.push({k:'name',v:src.slice(i+1,j)});i=j;continue;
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

type Matrix=[number,number,number,number,number,number];
const IDENTITY:Matrix=[1,0,0,1,0,0];
function translate(tx:number,ty:number):Matrix{return [1,0,0,1,tx,ty]}
function matMul(m1:Matrix,m2:Matrix):Matrix{
  return [
    m1[0]*m2[0]+m1[1]*m2[2],
    m1[0]*m2[1]+m1[1]*m2[3],
    m1[2]*m2[0]+m1[3]*m2[2],
    m1[2]*m2[1]+m1[3]*m2[3],
    m1[4]*m2[0]+m1[5]*m2[2]+m2[4],
    m1[4]*m2[1]+m1[5]*m2[3]+m2[5],
  ];
}

type Run={text:string;x:number;y:number;size:number;width:number};
const ARR=Symbol('arr');

function runContent(content:string,decoders:(name:string)=>FontDecoder,fonts:Map<string,FontDecoder>):Run[]{
  const toks=tokenizeContent(content);
  const stack:unknown[]=[];
  const runs:Run[]=[];
  let tm:Matrix=IDENTITY;
  let tlm:Matrix=IDENTITY;
  let leading=0;
  let fontSize=12;
  let fontName='';
  const getDecoder=(name:string)=>{let dec=fonts.get(name);if(!dec){dec=decoders(name);fonts.set(name,dec)}return dec};
  const pushText=(text:string,units?:number)=>{
    if(!text)return;
    const scale=Math.hypot(tm[2],tm[3])||1;
    const advance=units!=null?units/1000*fontSize:text.length*fontSize*0.5;
    runs.push({text,x:tm[4],y:tm[5],size:fontSize*scale,width:advance*(Math.hypot(tm[0],tm[1])||1)});
    tm=[tm[0],tm[1],tm[2],tm[3],tm[4]+advance*tm[0],tm[5]+advance*tm[1]];
  };
  const showBytes=(bytes:Uint8Array)=>{
    const dec=getDecoder(fontName);
    pushText(dec.decode(bytes),dec.width?dec.width(bytes):undefined);
  };
  for(const tok of toks){
    if(tok.k==='num'||tok.k==='str'||tok.k==='name'){stack.push(tok.v);continue}
    if(tok.k==='open'){stack.push(ARR);continue}
    if(tok.k==='close'){
      const arr:unknown[]=[];
      while(stack.length){const x=stack.pop();if(x===ARR)break;arr.unshift(x)}
      stack.push(arr);continue;
    }
    const op=String(tok.v);
    if(op==='BT'){tm=IDENTITY;tlm=IDENTITY}
    else if(op==='Tf'){
      const name=stack.find(x=>typeof x==='string');
      const size=stack.find(x=>typeof x==='number');
      if(typeof name==='string')fontName=name;
      if(typeof size==='number')fontSize=size;
    }else if(op==='Td'||op==='TD'){
      const nums=stack.filter((x):x is number=>typeof x==='number');
      const tx=nums.length>=2?nums[nums.length-2]:0;
      const ty=nums.length>=2?nums[nums.length-1]:0;
      tlm=matMul(translate(tx,ty),tlm);tm=tlm;
      if(op==='TD')leading=-ty;
    }else if(op==='Tm'){
      const nums=stack.filter((x):x is number=>typeof x==='number');
      if(nums.length>=6){const m=nums.slice(-6) as Matrix;tm=m;tlm=m}
    }else if(op==='T*'){
      tlm=matMul(translate(0,-leading),tlm);tm=tlm;
    }else if(op==="'"||op==='"'){
      tlm=matMul(translate(0,-leading),tlm);tm=tlm;
      const bytes=stack.length?stack[stack.length-1]:null;
      if(bytes instanceof Uint8Array)showBytes(bytes);
    }else if(op==='Tj'){
      const bytes=stack.length?stack[stack.length-1]:null;
      if(bytes instanceof Uint8Array)showBytes(bytes);
    }else if(op==='TJ'){
      const arr=stack.length?stack[stack.length-1]:null;
      if(Array.isArray(arr)){
        const dec=getDecoder(fontName);
        let text='';
        let units=0;
        for(const item of arr){
          if(item instanceof Uint8Array){
            text+=dec.decode(item);
            units+=dec.width?dec.width(item):item.length*500;
          }else if(typeof item==='number'){
            units-=item;
            if(item<=-120)text+=' ';
          }
        }
        pushText(text,units);
      }
    }
    stack.length=0;
  }
  return runs;
}

function splitColumns(runs:Run[]):Run[][]{
  if(runs.length<8)return [runs];
  const xs=[...new Set(runs.map(r=>Math.round(r.x)))].sort((a,b)=>a-b);
  let bounds=xs.reduce<number[]>((acc,x,i)=>{
    if(i>0&&x-xs[i-1]>50)acc.push((xs[i-1]+x)/2);
    return acc;
  },[]);
  // Drop bounds that create tiny columns.
  let columns:Run[][]=[];
  do{
    columns=Array.from({length:bounds.length+1},()=>[]);
    for(const r of runs){
      let idx=0;
      for(let i=0;i<bounds.length;i++)if(r.x>=bounds[i])idx=i+1;
      columns[idx].push(r);
    }
    const bad=columns.findIndex(c=>c.length<4);
    if(bad<0)break;
    // remove bound adjacent to tiny column
    if(bad>0&&bad-1<bounds.length)bounds.splice(bad-1,1);
    else if(bad<bounds.length)bounds.splice(bad,1);
    else break;
  }while(bounds.length);
  if(!bounds.length)return [runs];
  columns=Array.from({length:bounds.length+1},()=>[]);
  for(const r of runs){
    let idx=0;
    for(let i=0;i<bounds.length;i++)if(r.x>=bounds[i])idx=i+1;
    columns[idx].push(r);
  }
  for(const col of columns){
    const ys=col.map(r=>r.y);
    if(col.length<4||Math.max(...ys)-Math.min(...ys)<100)return [runs];
  }
  return columns;
}

function rebuildLines(runs:Run[],page:number):PdfLayoutLine[]{
  if(!runs.length)return[];
  const lines:PdfLayoutLine[]=[];
  for(const column of splitColumns(runs)){
    const byY=[...column].sort((a,b)=>b.y-a.y);
    const groups:{y:number;items:Run[]}[]=[];
    for(const run of byY){
      const group=groups[groups.length-1];
      const tol=Math.max(2,(run.size||10)*0.35);
      if(group&&Math.abs(group.y-run.y)<=tol)group.items.push(run);
      else groups.push({y:run.y,items:[run]});
    }
    for(const group of groups){
      const items=[...group.items].sort((a,b)=>a.x-b.x);
      let text='';
      let lastEnd=-Infinity;
      let lastSize=10;
      for(const item of items){
        if(text){
          const gap=item.x-lastEnd;
          if(gap>Math.max(1.5,lastSize*0.25))text+=' ';
        }
        text+=item.text;
        lastSize=item.size||lastSize;
        lastEnd=item.x+(item.width||item.text.length*lastSize*0.5);
      }
      const cleanText=text.replace(/\s+/g,' ').trim();
      if(cleanText)lines.push({page,y:group.y,x:items[0]?.x||0,text:cleanText});
    }
  }
  return lines;
}

export function extractPdfLayout(bytes:Uint8Array):PdfLayout{
  const raw=latin1(bytes);
  if(!raw.startsWith('%PDF-'))throw Error('ملف PDF غير صالح');
  const objects=parseObjects(bytes);

  const pages:{page:PdfObject;resources:string|null}[]=[];
  const visited=new Set<number>();
  const walk=(num:number,inherited:string|null):void=>{
    if(visited.has(num))return;
    visited.add(num);
    const obj=objects.get(num);
    if(!obj)return;
    const resValue=dictValue(obj.dict,'Resources');
    let resources=inherited;
    if(resValue){
      const resRef=refNum(resValue);
      resources=resRef!=null?objects.get(resRef)?.dict??resValue:resValue;
    }
    const type=/\/Type\s*(\/\w+)/.exec(obj.dict)?.[1]||'';
    if(type==='/Pages'){
      const kids=dictValue(obj.dict,'Kids')||'';
      for(const m of kids.matchAll(/(\d+)\s+\d+\s+R/g))walk(Number(m[1]),resources);
      return;
    }
    if(type==='/Page')pages.push({page:obj,resources});
  };
  const catalog=[...objects.values()].find(o=>/\/Type\s*\/Catalog\b/.test(o.dict));
  const pagesRoot=catalog?refNum(dictValue(catalog.dict,'Pages')):null;
  if(pagesRoot!=null)walk(pagesRoot,null);
  if(!pages.length){
    for(const obj of [...objects.values()].sort((a,b)=>a.num-b.num)){
      if(/\/Type\s*\/Page\b/.test(obj.dict)&&!/\/Type\s*\/Pages\b/.test(obj.dict)){
        const resValue=dictValue(obj.dict,'Resources');
        let resources=resValue;
        if(resValue){const resRef=refNum(resValue);if(resRef!=null)resources=objects.get(resRef)?.dict??resValue}
        pages.push({page:obj,resources});
      }
    }
  }

  const allLines:PdfLayoutLine[]=[];
  let pageNumber=0;
  for(const {page,resources} of pages){
    pageNumber++;
    const fontMap=refDict(dictValue(resources||'','Font'));
    const decoderCache=new Map<number,FontDecoder>();
    const fontByName=new Map<string,FontDecoder>();
    const decoderFor=(name:string):FontDecoder=>{
      const num=fontMap[name];
      if(num==null)return fallbackDecoder(1);
      let dec=decoderCache.get(num);
      if(!dec){dec=buildFontDecoder(objects,num);decoderCache.set(num,dec)}
      return dec;
    };
    const contentsValue=dictValue(page.dict,'Contents');
    const contentNums:number[]=[];
    if(contentsValue){
      const single=refNum(contentsValue);
      if(single!=null)contentNums.push(single);
      else for(const m of contentsValue.matchAll(/(\d+)\s+\d+\s+R/g))contentNums.push(Number(m[1]));
    }
    let content='';
    for(const num of contentNums){
      const obj=objects.get(num);
      if(obj?.stream)content+=latin1(obj.stream)+'\n';
    }
    if(!content.trim())continue;
    const runs=runContent(content,decoderFor,fontByName);
    allLines.push(...rebuildLines(runs,pageNumber));
  }
  return {lines:allLines,text:allLines.map(l=>l.text).join('\n')};
}

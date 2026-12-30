// AD/SP publication package file helpers: CSV text reuse, PDF text extraction
// and conversion into the CSV contract that parseAdPublicationCsv validates.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {zlibSync} from 'fflate';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {rowsToCsv,extractPdfText,pdfTextToCsv,packageFileToCsv,AD_PACKAGE_ACCEPT} from './lib/ad-publication-files';\nexport {parseAdPublicationCsv} from './lib/ad-publications';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/ad-publication-files.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const env=globalThis.__env',loader:'js'}))}}]
});
const M=await import('../.sites-runtime/ad-publication-files.mjs');
let checks=0;
const ok=(v,msg)=>{assert.ok(v,msg);checks++};
const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};

const header='authority,directiveNumber,directiveType,issueDate,subject,complianceMethod,sourceReference';
const row='EASA,AD-TEST-1,AD,2026-11-20,Wing inspection,Inspect per manual,REF-1';

// 1. rowsToCsv quotes commas, quotes and line breaks.
eq(M.rowsToCsv([['a','b,c'],['x"y','z']]),'a,"b,c"\r\n"x""y",z\r\n','rowsToCsv quotes CSV special characters');
ok(M.AD_PACKAGE_ACCEPT.csv.includes('.csv')&&M.AD_PACKAGE_ACCEPT.xlsx.includes('.xlsx')&&M.AD_PACKAGE_ACCEPT.pdf.includes('.pdf'),'accept map covers csv, xlsx and pdf');

// 2. Plain PDF text extraction produces the two table lines.
const plain='%PDF-1.4\n1 0 obj\n<< /Length 0 >>\nstream\nBT /F1 12 Tf 72 720 Td ('+header+') Tj ET BT /F1 12 Tf 72 700 Td ('+row+') Tj ET\nendstream\nendobj\n%%EOF';
const plainBytes=new TextEncoder().encode(plain);
const extracted=M.extractPdfText(plainBytes);
ok(extracted.includes(header)&&extracted.includes(row),'plain PDF text extraction returns both table lines');

// 3. FlateDecode PDF stream is inflated before extraction.
const content='BT /F1 12 Tf 72 720 Td ('+header+') Tj ET BT /F1 12 Tf 72 700 Td ('+row+') Tj ET';
const compressed=zlibSync(new TextEncoder().encode(content));
const head=new TextEncoder().encode('%PDF-1.4\n1 0 obj\n<< /Filter /FlateDecode /Length '+compressed.length+' >>\nstream\n');
const tail=new TextEncoder().encode('\nendstream\nendobj\n%%EOF');
const zpdf=new Uint8Array(head.length+compressed.length+tail.length);
zpdf.set(head,0);zpdf.set(compressed,head.length);zpdf.set(tail,head.length+compressed.length);
const ztext=M.extractPdfText(zpdf);
ok(ztext.includes('AD-TEST-1'),'FlateDecode PDF stream is inflated');

// 4. Extracted text converts to CSV and passes the existing publication CSV parser.
const csv=M.pdfTextToCsv(ztext);
const parsed=M.parseAdPublicationCsv(csv);
eq(parsed.length,1,'PDF table becomes one publication row');
eq(parsed[0].publication.directiveNumber,'AD-TEST-1','PDF row keeps the directive number');
eq(parsed[0].publication.applicableModels,undefined,'missing optional column stays absent');

// 5. Invalid PDF and non-tabular PDF are rejected with explicit errors.
let threw=false;try{M.extractPdfText(new TextEncoder().encode('not a pdf'))}catch{threw=true}
ok(threw,'non-PDF bytes are rejected');
threw=false;try{M.pdfTextToCsv('one line only')}catch{threw=true}
ok(threw,'PDF text without a table is rejected');

// 6. packageFileToCsv: empty CSV rejected, valid CSV returned unchanged.
threw=false;try{await M.packageFileToCsv(new File([''],'empty.csv',{type:'text/csv'}),'csv')}catch(e){threw=/فارغ/.test(e.message)}
ok(threw,'empty CSV file is rejected');
const csvIn=header+'\n'+row;
eq(await M.packageFileToCsv(new File([csvIn],'pkg.csv',{type:'text/csv'}),'csv'),csvIn,'valid CSV file text is returned for the existing csv-preview/csv-import actions');

console.log(`${checks} AD public file checks passed: rowsToCsv quoting, accept map, plain and FlateDecode PDF text extraction, PDF table to CSV, existing CSV parser compatibility, invalid/empty rejection.`);

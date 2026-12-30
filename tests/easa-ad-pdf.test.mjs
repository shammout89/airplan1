// Stage 1 EASA AD PDF: layout-aware text extraction with ToUnicode, field parsing
// for manual review, and acceptance by the existing publication normalizer.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {zlibSync} from 'fflate';
import {readFileSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {parseEasaAdText,parseEasaAdPdf} from './lib/easa-ad-pdf';\nexport {extractPdfLayout} from './lib/pdf-layout';\nexport {normalizeAdPublication} from './lib/ad-publications';\nexport {adEffectivity} from './lib/fleet-compliance';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/easa-ad-pdf.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const env=globalThis.__env',loader:'js'}))}}]
});
const M=await import('../.sites-runtime/easa-ad-pdf.mjs');
let checks=0;
const ok=(v,msg)=>{assert.ok(v,msg);checks++};
const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};

const EASA_LINES=[
  'EASA',
  'Airworthiness Directive',
  'AD No.: 2026-0133R1',
  'Issued: 22 July 2026',
  'Effective Date: Revision 01: 09 December 2026 Original issue: 22 July 2026',
  "Design Approval Holder's Name: AIRBUS S.A.S.",
  'Type/Model designation(s): A318, A319, A320 and A321 aeroplanes',
  'Manufacturer(s): Airbus',
  'ATA 53 - Fuselage - Centre Fuselage Forward Pressure Bulkhead - Inspection',
  'Applicability: Airbus A318 and A320 aeroplanes, all MSN.',
  'Required Action(s) and Compliance Time(s):',
  'Required as indicated, unless accomplished previously:',
  '(1) Within 30 days, inspect the forward pressure bulkhead.',
  'Ref. Publications: Airbus SB A320-53-1001.',
  'Remarks: None.',
  'EASA AD No.: 2026-0133R1',
  'Page 1 of 4',
  'An agency of the European Union',
];

// 1. Field parsing from EASA-style text with repeated headers/footers.
const draft=M.parseEasaAdText(EASA_LINES.join('\n'));
eq(draft.authority,'EASA','authority detected as EASA');
eq(draft.directiveNumber,'2026-0133','directive number base extracted');
eq(draft.revision,'R1','revision suffix extracted');
eq(draft.directiveType,'ad','directive type is ad');
eq(draft.issueDate,'2026-07-22','issue date parsed to ISO');
eq(draft.effectiveDate,'2026-12-09','effective date parsed from revision line to ISO');
ok(draft.subject.includes('ATA 53')&&draft.subject.includes('Inspection'),'subject taken from the ATA line');
ok(!draft.subject.includes('Applicability'),'subject stops before the applicability block');
ok(draft.complianceMethod.includes('Within 30 days, inspect the forward pressure bulkhead'),'compliance method captured from the required actions section');
ok(!draft.complianceMethod.includes('Ref. Publications'),'compliance method stops before Ref. Publications');
eq(draft.sourceReference,'EASA AD 2026-0133 R1','source reference built from number and revision');
ok(draft.applicabilityDetails.includes('Airbus A318 and A320 aeroplanes'),'EASA applicability paragraph extracted');
eq(draft.applicabilityStatus,'unverified','extracted-but-unparsed EASA applicability is marked unverified');
eq(draft.applicableModels,['A318','A320'],'EASA simple model list extracted');
eq(draft.msnRanges,[],'all MSN text yields no numeric MSN range');
eq(draft.exclusions,[],'no EASA exclusion found in simple scope');
ok(draft.warnings.includes('applicabilityUnverified'),'unverified applicability warning is recorded');
ok(!draft.warnings.includes('scope'),'missing-scope warning is not used when applicability text was extracted');

// 2. The extracted draft passes the existing publication normalizer and persists unverified scope.
const normalized=M.normalizeAdPublication({...draft,warnings:undefined,applicabilityUnverified:draft.applicabilityStatus==='unverified'});
eq(normalized.directive.directiveNumber,'2026-0133','normalizer keeps the directive number');
eq(normalized.directive.issueDate,'2026-07-22','normalizer keeps the issue date');
eq(normalized.directive.effectiveDate,'2026-12-09','normalizer keeps the effective date');
eq(normalized.directive.revision,'R1','normalizer keeps the revision');
eq(normalized.publication.authority,'EASA','normalizer keeps the authority');
ok(normalized.directive.applicabilityDetails.includes('Airbus A318 and A320 aeroplanes'),'normalizer stores the EASA applicability paragraph');
eq(normalized.directive.applicableModels,['A318','A320'],'normalizer stores extracted EASA models');
eq(normalized.directive.applicabilityUnverified,true,'normalizer persists the EASA unverified applicability flag');
const scopeVerdict=M.adEffectivity({data:normalized.directive},{data:{name:'SYN-EASA',model:'A320',msn:'1000'}});
eq(scopeVerdict.unverified,true,'EASA unverified applicability requires manual scope review');
eq(scopeVerdict.reason,'ad.reason.scopeUnverified','EASA unverified applicability reason is explicit');

// 2b. EASA text without an applicability paragraph keeps the missing-scope warning.
const noScope=M.parseEasaAdText(EASA_LINES.filter(l=>!l.startsWith('Applicability:')).join('\n'));
eq(noScope.applicabilityDetails,'','missing EASA applicability has no paragraph text');
eq(noScope.applicabilityStatus,'missing','missing EASA applicability stays missing');
ok(noScope.warnings.includes('scope')&&!noScope.warnings.includes('applicabilityUnverified'),'missing EASA scope keeps only the scope warning');
eq(noScope.applicableModels,[],'missing EASA scope extracts no models');

// 2c. Real-format EASA fixtures: models, MSN ranges and exclusions.
const fixture=(name)=>readFileSync(new URL(`./fixtures/easa-ad-pdf/${name}`,import.meta.url),'utf8');
const multi=M.parseEasaAdText(fixture('2026-0133r1.txt'));
eq(multi.directiveNumber,'2026-0133','fixture directive number extracted');
eq(multi.revision,'R1','fixture revision extracted');
eq(multi.applicableModels,['A318-111','A318-112','A319-111','A319-112','A320-214','A321-231'],'real-format fixture extracts every listed model');
eq(multi.msnRanges,[],'all MSN fixture has no numeric MSN range');
eq(multi.exclusions.length,1,'single modification exclusion captured');
ok(multi.exclusions[0].includes('Airbus modification 160000'),'modification exclusion text captured');
eq(multi.applicabilityStatus,'unverified','fixture applicability stays unverified');
ok(multi.warnings.includes('applicabilityUnverified'),'fixture unverified warning recorded');
const ranged=M.parseEasaAdText(fixture('2025-0042r2.txt'));
eq(ranged.applicableModels,['A320-214','A321-231'],'ranged fixture extracts models before MSN clause');
eq(ranged.msnRanges,[{from:1000,to:5000},{from:7000,to:8000}],'multiple MSN ranges extracted without the exclusion range');
eq(ranged.exclusions.length,1,'mixed MSN and SB exclusion captured as one clause');
ok(ranged.exclusions[0].includes('MSN 4500 to 4600')&&ranged.exclusions[0].includes('Airbus Service Bulletin A320-57-1090'),'exclusion keeps both MSN and service bulletin conditions');
const openEnded=M.parseEasaAdText(fixture('2024-0178r1.txt'));
eq(openEnded.applicableModels,['A330-243'],'open-ended fixture extracts single model');
eq(openEnded.msnRanges,[{from:1200,to:null}],'open-ended MSN range extracted');
ok(openEnded.exclusions.length===1&&openEnded.exclusions[0].includes('Airbus modification 200000'),'open-ended fixture captures exclusion');

// 3. Reject non-EASA and incomplete text.
let threw=false;try{M.parseEasaAdText('FAA AD 2026-01-01\nIssued: 01 January 2026')}catch(e){threw=/EASA/.test(e.message)}
ok(threw,'non-EASA text is rejected');
threw=false;try{M.parseEasaAdText('EASA Airworthiness Directive\nNo directive number here')}catch(e){threw=/رقم|directive/i.test(e.message)}
ok(threw,'text without an EASA directive number is rejected');

// 4. Build a synthetic PDF with a custom (non-ASCII) font code space and a
//    ToUnicode CMap; text is placed at positions so layout ordering is exercised.
function pdfBytes(items){
  const allText=items.flatMap(it=>it.runs.map(r=>r.text)).join('');
  const chars=[...new Set(allText)];
  const code=new Map(chars.map((c,i)=>[c,i+1]));
  const bf=chars.map((c,i)=>`<${(i+1).toString(16).padStart(4,'0')}> <${c.charCodeAt(0).toString(16).padStart(4,'0')}>`).join('\n');
  const cmap=`/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n${chars.length} beginbfchar\n${bf}\nendbfchar\nendcmap\nend end\n`;
  const content=items.flatMap(it=>it.runs.map(r=>{
    const hex=[...r.text].map(c=>code.get(c).toString(16).padStart(4,'0')).join('');
    return `BT /F1 12 Tf 1 0 0 1 ${r.x} ${it.y} Tm <${hex}> Tj ET`;
  })).join('\n');
  const compressed=zlibSync(new TextEncoder().encode(content));
  const chunks=[];
  const put=v=>chunks.push(typeof v==='string'?Uint8Array.from([...v].map(c=>c.charCodeAt(0))):v);
  put('%PDF-1.4\n');
  put('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  put('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n');
  put('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n');
  put(`4 0 obj\n<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`);put(compressed);put('\nendstream\nendobj\n');
  put('5 0 obj\n<< /Type /Font /Subtype /Type0 /BaseFont /Test /Encoding /Identity-H /DescendantFonts [7 0 R] /ToUnicode 6 0 R >>\nendobj\n');
  const cmapBytes=Uint8Array.from([...cmap].map(c=>c.charCodeAt(0)));
  put(`6 0 obj\n<< /Length ${cmapBytes.length} >>\nstream\n`);put(cmapBytes);put('\nendstream\nendobj\n');
  put('7 0 obj\n<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Test >>\nendobj\n%%EOF\n');
  const total=chunks.reduce((n,c)=>n+c.length,0);
  const out=new Uint8Array(total);
  let at=0;for(const c of chunks){out.set(c,at);at+=c.length}
  return out;
}

const items=EASA_LINES.map((text,i)=>({y:760-i*14,runs:[{text,x:60}]}));
// split the directive number header into two positioned runs on the same line
const numIdx=EASA_LINES.indexOf('AD No.: 2026-0133R1');
items[numIdx]={y:760-numIdx*14,runs:[{text:'AD No.:',x:60},{text:'2026-0133R1',x:130}]};
const bytes=pdfBytes(items);
const layout=M.extractPdfLayout(bytes);
ok(layout.lines.length>=EASA_LINES.length,'layout returns lines');
ok(layout.text.includes('AD No.: 2026-0133R1'),'ToUnicode decoding plus x ordering rebuilds the header line');
const pdfDraft=M.parseEasaAdPdf(bytes);
eq(pdfDraft.directiveNumber,'2026-0133','PDF end-to-end extracts the directive number');
eq(pdfDraft.revision,'R1','PDF end-to-end extracts the revision');
eq(pdfDraft.issueDate,'2026-07-22','PDF end-to-end extracts the issue date');
eq(pdfDraft.effectiveDate,'2026-12-09','PDF end-to-end extracts the effective date');
ok(pdfDraft.subject.includes('ATA 53'),'PDF end-to-end extracts the subject from the ATA line');
ok(pdfDraft.complianceMethod.includes('Within 30 days'),'PDF end-to-end extracts the compliance method');
ok(pdfDraft.applicabilityDetails.includes('Airbus A318 and A320 aeroplanes'),'PDF end-to-end extracts the EASA applicability paragraph');
eq(pdfDraft.applicabilityStatus,'unverified','PDF end-to-end marks extracted EASA applicability unverified');
eq(pdfDraft.applicableModels,['A318','A320'],'PDF end-to-end extracts EASA models');
const rangedPdfItems=fixture('2025-0042r2.txt').trim().split('\n').map((text,i)=>({y:760-i*14,runs:[{text,x:60}]}));
const rangedPdf=M.parseEasaAdPdf(pdfBytes(rangedPdfItems));
eq(rangedPdf.applicableModels,['A320-214','A321-231'],'PDF end-to-end extracts ranged fixture models');
eq(rangedPdf.msnRanges,[{from:1000,to:5000},{from:7000,to:8000}],'PDF end-to-end extracts ranged fixture MSN ranges');
ok(rangedPdf.exclusions.length===1&&rangedPdf.exclusions[0].includes('Airbus Service Bulletin A320-57-1090'),'PDF end-to-end extracts ranged fixture exclusion');

console.log(`${checks} EASA AD PDF checks passed: layout + ToUnicode extraction (FlateDecode, positioned runs), field parsing, real-format applicability fixtures (models, MSN ranges, exclusions), unverified persistence, warnings, normalizer acceptance and rejection cases.`);

// FAA AD PDF: field extraction (number, publication/effective dates, applicability
// paragraph, compliance time), unverified complex applicability, normalizer acceptance.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {zlibSync} from 'fflate';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime',{recursive:true});
await build({
  stdin:{contents:`export {parseFaaAdText,parseFaaAdPdf,parseAdPdfText,detectAdPdfKind} from './lib/ad-pdf';\nexport {extractPdfLayout} from './lib/pdf-layout';\nexport {normalizeAdPublication,matchAdPublication} from './lib/ad-publications';\nexport {adEffectivity,adEffectivityLabel} from './lib/fleet-compliance';`,resolveDir:process.cwd(),loader:'ts'},
  outfile:'.sites-runtime/faa-ad-pdf.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'bindings',setup(b){b.onResolve({filter:/^(next\/headers|cloudflare:workers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const env=globalThis.__env',loader:'js'}))}}]
});
const M=await import('../.sites-runtime/faa-ad-pdf.mjs');
let checks=0;
const ok=(v,msg)=>{assert.ok(v,msg);checks++};
const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);checks++};

const FAA_COMPLEX=[
  'Federal Register / Vol. 91, No. 227 / Friday, November 20, 2026 / Rules and Regulations',
  'DEPARTMENT OF TRANSPORTATION',
  'Federal Aviation Administration',
  '14 CFR Part 39',
  '[Docket No. FAA-2026-3876; Project Identifier AD-2025-01892-T; Amendment 39-23522; AD 2026-23-05]',
  'RIN 2120-AA64',
  'Airworthiness Directives; The Boeing Company Airplanes',
  'AGENCY: Federal Aviation Administration (FAA), DOT.',
  'ACTION: Final rule.',
  'DATES: This AD is effective December 28, 2026.',
  'The Director of the Federal Register approved the incorporation by reference of a certain publication listed in this AD as of December 28, 2026.',
  'ADDRESSES: You may send comments using the procedures found in 14 CFR 11.43.',
  'SUPPLEMENTARY INFORMATION:',
  '(a) Effective Date',
  'This airworthiness directive (AD) is effective December 28, 2026.',
  '(b) Affected ADs',
  'None.',
  '(c) Applicability',
  'This AD applies to The Boeing Company Model 757-200, -200PF, and -300 series airplanes, certificated in any category, as identified in Boeing Alert Requirements Bulletin 757-53A0129 RB, dated December 8, 2025.',
  '(d) Subject',
  'Air Transport Association (ATA) of America Code 57, Wings.',
  '(f) Compliance',
  'Comply with this AD within the compliance times specified, unless already done.',
  '(g) Required Actions',
  'Except as specified by paragraph (h) of this AD: do the actions.',
];

// 1. Complex Federal Register applicability stays unverified.
const complex=M.parseFaaAdText(FAA_COMPLEX.join('\n'));
eq(complex.authority,'FAA','authority detected as FAA');
eq(complex.pdfKind,'faa','draft kind is FAA');
eq(complex.directiveNumber,'2026-23-05','FAA AD number extracted');
eq(complex.issueDate,'2026-11-20','publication date parsed from the Federal Register header');
eq(complex.publishedAt,'2026-11-20','publishedAt equals publication date');
eq(complex.effectiveDate,'2026-12-28','effective date parsed to ISO');
eq(complex.subject,'The Boeing Company Airplanes','subject parsed from the Airworthiness Directives title');
eq(complex.sourceReference,'FAA AD 2026-23-05','source reference built from the AD number');
ok(complex.applicabilityDetails.includes('Model 757-200')&&complex.applicabilityDetails.includes('as identified in Boeing Alert Requirements Bulletin'),'applicability paragraph extracted with its conditions');
ok(!complex.applicabilityDetails.includes('(d) Subject'),'applicability paragraph stops at the next section');
eq(complex.applicabilityStatus,'unverified','complex applicability is marked unverified');
eq(complex.applicableModels,[],'complex applicability does not guess model scope');
ok(complex.warnings.includes('applicabilityUnverified'),'unverified applicability warning is recorded');
ok(complex.complianceMethod.includes('within the compliance times specified'),'compliance time extracted from the Compliance section');

// 2. The FAA draft passes the existing publication normalizer without obligations scope.
const normalized=M.normalizeAdPublication({...complex,warnings:undefined,applicabilityUnverified:true});
eq(normalized.directive.directiveNumber,'2026-23-05','normalizer keeps the FAA directive number');
eq(normalized.directive.issueDate,'2026-11-20','normalizer keeps the publication date as issue date');
eq(normalized.directive.effectiveDate,'2026-12-28','normalizer keeps the effective date');
eq(normalized.publication.authority,'FAA','normalizer keeps the FAA authority');
ok(normalized.directive.applicabilityDetails.includes('as identified in Boeing Alert Requirements Bulletin'),'normalizer stores the applicability paragraph');
ok(!Array.isArray(normalized.directive.applicableModels)||normalized.directive.applicableModels.length===0,'normalizer stores no guessed models for unverified applicability');
eq(normalized.directive.applicabilityUnverified,true,'normalizer persists the unverified applicability flag on the directive');
// Effectivity must require manual scope review instead of whole-fleet applicable.
const scopeVerdict=M.adEffectivity({data:normalized.directive},{data:{name:'SYN-1',model:'B737-800',msn:'1234'}});
eq(scopeVerdict.applicable,true,'unverified-scope tail stays in scope for review');
eq(scopeVerdict.unverified,true,'unverified-scope tail is marked unverified');
eq(scopeVerdict.reason,'ad.reason.scopeUnverified','unverified-scope reason is explicit');
const scopeMatch=M.matchAdPublication(normalized.directive,[{id:'p1',data:{name:'P1',model:'B737-800',msn:'1234'}}]);
eq(scopeMatch.counts.applicable,0,'unverified scope is not counted as whole-fleet applicable');
eq(scopeMatch.counts.unverified,1,'unverified scope is counted as unverified');
eq(scopeMatch.unverified[0].reason,'ad.reason.scopeUnverified','match keeps the manual-review reason');
eq(M.adEffectivityLabel({data:normalized.directive}),'نطاق غير مُتحقق — راجع يدويًا','effectivity label does not claim whole fleet');
// Clearing the flag after manual review restores normal model/MSN effectivity.
const reviewed=M.normalizeAdPublication({...complex,warnings:undefined,applicabilityUnverified:false,applicableModels:['737-800']});
eq(reviewed.directive.applicabilityUnverified,undefined,'cleared flag is not stored');
eq(M.adEffectivity({data:reviewed.directive},{data:{name:'P1',model:'B737-800',msn:'1234'}}).unverified,false,'reviewed directive uses normal effectivity');
let badFlag=false;try{M.normalizeAdPublication({...complex,warnings:undefined,applicabilityUnverified:'yes'})}catch(e){badFlag=/التحقق من الانطباق/.test(e.message)}
ok(badFlag,'non-boolean applicabilityUnverified is rejected');

// 3. Simple applicability extracts a safe model list; no unverified warning.
const FAA_SIMPLE=[
  'Federal Register / Vol. 91, No. 213 / Monday, November 02, 2026 / Rules and Regulations',
  'DEPARTMENT OF TRANSPORTATION',
  'Federal Aviation Administration',
  '14 CFR Part 39',
  '[Docket No. FAA-2026-1322; Amendment 39-23507; AD 2026-22-05]',
  'Airworthiness Directives; The Boeing Company Airplanes',
  '(a) Effective Date',
  'This airworthiness directive (AD) is effective December 7, 2026.',
  '(c) Applicability',
  'This AD applies to all The Boeing Company Model 787-8, 787-9, and 787-10 airplanes, certificated in any category.',
  '(d) Subject',
  'Air Transport Association (ATA) of America Code 57, Wings.',
  '(f) Compliance',
  'Comply with this AD within the compliance times specified, unless already done.',
];
const simple=M.parseFaaAdText(FAA_SIMPLE.join('\n'));
eq(simple.directiveNumber,'2026-22-05','second FAA AD number extracted');
eq(simple.issueDate,'2026-11-02','numeric month name date parsed from the header');
eq(simple.effectiveDate,'2026-12-07','second effective date parsed');
eq(simple.applicabilityStatus,'simple','plain model list applicability is simple');
eq(simple.applicableModels,['787-8','787-9','787-10'],'simple applicability models extracted');
const simpleNorm=M.normalizeAdPublication({...simple,warnings:undefined});
eq(simpleNorm.directive.applicabilityUnverified,undefined,'simple applicability stores no unverified flag');
eq(M.adEffectivity({data:simpleNorm.directive},{data:{name:'P2',model:'787-9',msn:'10'}}).unverified,false,'simple applicability stays normally applicable');
ok(!simple.warnings.includes('applicabilityUnverified'),'no unverified warning for simple applicability');
ok(!simple.warnings.includes('subject'),'subject found without warning');

// 4. DRS-style details header with numeric dates.
const FAA_DRS=[
  'AD Number: 2026-24-04',
  'Document Type: AD Final Rules',
  'Docket Number: FAA-2026-13825',
  'Subject Heading: Airworthiness Directives; Airbus Canada Limited Partnership',
  'Airworthiness Directives; Airbus Canada Limited Partnership',
  'Citation: Federal Register, Volume 91 Number 226',
  'Citation Publish Date: 11/25/2026',
  'Effective Date: 12/30/2026',
  '(c) Applicability',
  'This AD applies to Airbus Canada Limited Partnership Model BD-500-1A10 and BD-500-1A11 airplanes, certificated in any category.',
  '(f) Compliance',
  'Comply with this AD within the compliance times specified, unless already done.',
];
const drs=M.parseFaaAdText(FAA_DRS.join('\n'));
eq(drs.directiveNumber,'2026-24-04','DRS AD Number field parsed');
eq(drs.issueDate,'2026-11-25','DRS citation publish date parsed');
eq(drs.effectiveDate,'2026-12-30','DRS effective date parsed');
eq(drs.applicabilityStatus,'simple','DRS plain applicability is simple');
eq(drs.applicableModels,['BD-500-1A10','BD-500-1A11'],'DRS models extracted');

// 5. Unified authority detection still picks FAA when an EASA AD is referenced.
eq(M.detectAdPdfKind(FAA_COMPLEX.join('\n')),'faa','FAA text detected as FAA');
eq(M.detectAdPdfKind(FAA_COMPLEX.join('\n')+'\nEuropean Union Aviation Safety Agency (EASA) AD 2025-0111'),'faa','EASA reference inside an FAA AD does not flip detection');
eq(M.detectAdPdfKind('EASA\nEuropean Union Aviation Safety Agency\nAirworthiness Directive\nAD No.: 2026-0133\nForeign AD: FAA AD 2024-01-01\nEASA AD No.: 2026-0133'),'easa','EASA text detected as EASA');
eq(M.parseAdPdfText(FAA_COMPLEX.join('\n')).pdfKind,'faa','parseAdPdfText dispatches FAA text');

// 6. Missing fields become warnings instead of guessed values.
const sparse=M.parseFaaAdText([
  'Federal Aviation Administration',
  'AD 2026-01-01',
  'Airworthiness Directives; Test Airplanes',
  '(c) Applicability',
  'This AD applies to all Test Model 100 airplanes, certificated in any category.',
].join('\n'));
ok(sparse.warnings.includes('issueDate'),'missing publication date is a warning');
ok(sparse.warnings.includes('effectiveDate'),'missing effective date is a warning');
ok(sparse.warnings.includes('complianceTime'),'missing compliance time is a warning');
eq(sparse.issueDate,'','missing publication date is not guessed');
eq(sparse.complianceMethod,'','missing compliance time is not guessed');

// 7. Rejection cases.
let threw=false;try{M.parseFaaAdText('EASA AD No.: 2026-0133\nEuropean Union Aviation Safety Agency')}catch(e){threw=/FAA/.test(e.message)}
ok(threw,'non-FAA text is rejected');
threw=false;try{M.parseFaaAdText('Federal Aviation Administration\nAirworthiness Directives; Test Airplanes')}catch(e){threw=/FAA|رقم|directive/i.test(e.message)}
ok(threw,'FAA text without a directive number is rejected');

// 8. Synthetic PDF end-to-end (FlateDecode, Type1 font, escaped literal strings).
function pdfBytes(lines){
  const esc=t=>t.replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
  const content=lines.map((t,i)=>`BT /F1 12 Tf 1 0 0 1 60 ${760-i*14} Tm (${esc(t)}) Tj ET`).join('\n');
  const compressed=zlibSync(new TextEncoder().encode(content));
  const chunks=[];
  const put=v=>chunks.push(typeof v==='string'?Uint8Array.from([...v].map(c=>c.charCodeAt(0))):v);
  put('%PDF-1.4\n');
  put('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  put('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n');
  put('3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>\nendobj\n');
  put(`4 0 obj\n<< /Length ${compressed.length} /Filter /FlateDecode >>\nstream\n`);put(compressed);put('\nendstream\nendobj\n');
  put('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n%%EOF\n');
  const total=chunks.reduce((n,c)=>n+c.length,0);
  const out=new Uint8Array(total);
  let at=0;for(const c of chunks){out.set(c,at);at+=c.length}
  return out;
}
const bytes=pdfBytes(FAA_COMPLEX);
const layout=M.extractPdfLayout(bytes);
ok(layout.text.includes('AD 2026-23-05'),'layout extractor rebuilds FAA header line');
const pdfDraft=M.parseFaaAdPdf(bytes);
eq(pdfDraft.directiveNumber,'2026-23-05','PDF end-to-end extracts the FAA AD number');
eq(pdfDraft.issueDate,'2026-11-20','PDF end-to-end extracts the publication date');
eq(pdfDraft.effectiveDate,'2026-12-28','PDF end-to-end extracts the effective date');
eq(pdfDraft.applicabilityStatus,'unverified','PDF end-to-end keeps complex applicability unverified');
ok(pdfDraft.applicabilityDetails.includes('Model 757-200'),'PDF end-to-end extracts the applicability paragraph');
ok(pdfDraft.complianceMethod.includes('within the compliance times specified'),'PDF end-to-end extracts the compliance time');

console.log(`${checks} FAA AD PDF checks passed: number, publication/effective dates, applicability paragraph (simple vs unverified complex), compliance time, normalizer acceptance, authority detection and rejection cases.`);

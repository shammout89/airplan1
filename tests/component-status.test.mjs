import {build} from 'esbuild';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';await mkdir('.sites-runtime',{recursive:true});await build({entryPoints:['lib/component-status.ts'],outfile:'.sites-runtime/component-status-test.mjs',bundle:true,platform:'node',format:'esm'});await build({entryPoints:['lib/planning.ts'],outfile:'.sites-runtime/planning-life-test.mjs',bundle:true,platform:'node',format:'esm'});const {COMPONENT_CRITICAL_PERCENT,COMPONENT_CRITICAL_DAYS,COMPONENT_WARN_PERCENT,consumedPercent,componentMaxConsumedPercent,componentPercentLabels,componentBars,componentMinRemainingDays,componentStatus,componentSummary,filterComponents,componentFormStatus,componentFormGuards,componentFormPreview,componentFormWarnings,componentDocInfo,componentBtbStatus,RELEASE_DOC_TYPES,componentOwnershipInfo,componentSinceInstall,OWNERSHIP_CLASSES,componentAcqInfo,COMPONENT_SORT_LABELS,componentGroups,componentDirectiveInfo,COMPONENT_DIRECTIVE_TYPES,componentCsv}=await import('../.sites-runtime/component-status-test.mjs');const {componentLife}=await import('../.sites-runtime/planning-life-test.mjs');let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++};const today='2026-11-13';const day=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);// Relative dates must start from the department calendar the application uses
// (Asia/Amman), not from UTC: between 21:00 and 24:00 UTC the two differ by a day
// and the 91-day boundary assertion failed on the UTC-based helper.
const departmentDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Amman'}).format(new Date());const rday=n=>new Date(Date.parse(departmentDay+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
// ─── 1. consumedPercent: الحدود والقيم الحدية ──
eq(consumedPercent(90,100),90);eq(consumedPercent(90.0,100),90);eq(consumedPercent(0,100),0);eq(consumedPercent(120,100),120,'over-consumption stays visible');eq(consumedPercent(999,1),999,'capped at 999');eq(consumedPercent('',100),null);eq(consumedPercent(10,''),null);eq(consumedPercent(10,null),null);eq(consumedPercent(10,0),null,'zero limit never divides');eq(consumedPercent(10,-5),null);
// ─── 2. componentStatus عبر componentLife الحقيقي: الحدود الثلاثية ──
const mkLife=(data,plane)=>{const rows={data:{totalHours:0,totalCycles:0,limitHours:null,limitCycles:null,expiryDate:'',...data},life:null};rows.life=componentLife(rows.data,plane);return rows};
const within=mkLife({totalHours:50,totalCycles:30,limitHours:100,limitCycles:80,expiryDate:rday(400)});eq(componentStatus(within),{id:'within',cls:'ok',label:'ضمن الحدود المسجلة'});
const criticalPct=mkLife({totalHours:91,totalCycles:30,limitHours:100,limitCycles:80});eq(componentStatus(criticalPct).id,'critical','91% consumed = critical');eq(componentStatus(criticalPct).cls,'soon');
const boundary=mkLife({totalHours:90,totalCycles:30,limitHours:100});eq(componentStatus(boundary).id,'critical','exactly 90% consumed = critical (threshold inclusive)');
const criticalDays=mkLife({totalHours:10,totalCycles:5,limitHours:1000,expiryDate:rday(45)});eq(componentStatus(criticalDays).id,'critical','45 calendar days left = critical');
const criticalBoundary=mkLife({totalHours:10,limitHours:1000,expiryDate:rday(90)});eq(componentStatus(criticalBoundary).id,'critical','exactly 90 days = critical');
const withinDays=mkLife({totalHours:10,limitHours:1000,expiryDate:rday(91)});eq(componentStatus(withinDays).id,'within','91 days stays within');
const expiredH=mkLife({totalHours:101,totalCycles:10,limitHours:100,limitCycles:50});eq(componentStatus(expiredH),{id:'expired',cls:'overdue',label:'بلغ حد العمر'});
const expiredC=mkLife({totalHours:10,totalCycles:51,limitHours:100,limitCycles:50});eq(componentStatus(expiredC).id,'expired');
const expiredD=mkLife({totalHours:10,limitHours:1000,expiryDate:rday(-3)});eq(componentStatus(expiredD).id,'expired','calendar breach expires');
const expiredToday=mkLife({totalHours:10,limitHours:1000,expiryDate:rday(0)});eq(componentStatus(expiredToday).id,'expired','expiry today expires (leftDays=0)');
const noLimits=mkLife({totalHours:120,totalCycles:40});eq(componentStatus(noLimits),{id:'no_limits',cls:'closed',label:'لا حدود مسجلة'});
const errRow={data:{},life:null,error:'مصدر عدادات المكوّن غير موجود'};eq(componentStatus(errRow),{id:'error',cls:'unknown',label:'تعذر احتساب العمر'});
eq(componentStatus(null).id,'error');eq(componentStatus({}).id,'error');
// نصابة أصغر من العتبة: البقية القريبة بالساعات دون 10%
const nearH=mkLife({totalHours:995,totalCycles:1,limitHours:1000});eq(componentStatus(nearH).id,'critical','99.5% consumed = critical');
const farH=mkLife({totalHours:894,totalCycles:1,limitHours:1000});eq(componentStatus(farH).id,'within','89.4% stays within');
// ─── 3. العمرة (وحدات مستقلة): النسب والحدود عبر componentLife الحقيقي ──
const ohBase={unitType:'engine',counterMode:'independent',manufacturer:'GE',model:'CFM56',counterAsOf:new Date().toISOString(),counterReference:'REF-1',counterConfirmed:true,overhaulBaseline:{hours:5000,cycles:2000,date:rday(-400),type:'overhaul',reference:'OH-CERT'},overhaulLimitHours:2000,overhaulLimitCycles:2000};
const ohCritical=mkLife({...ohBase,totalHours:6800,totalCycles:3800});eq(consumedPercent(ohCritical.life.sinceOverhaulHours,ohCritical.data.overhaulLimitHours),90,'overhaul hours 90%');eq(consumedPercent(ohCritical.life.sinceOverhaulCycles,ohCritical.data.overhaulLimitCycles),90,'overhaul cycles 90%');eq(componentMaxConsumedPercent(ohCritical),90);eq(componentStatus(ohCritical).id,'critical','overhaul 90% = critical');
const ohWithin=mkLife({...ohBase,totalHours:6000,totalCycles:3000});eq(componentStatus(ohWithin).id,'within','overhaul 50% stays within');
const ohExpired=mkLife({...ohBase,totalHours:7500,totalCycles:4000});eq(componentStatus(ohExpired).id,'expired','overhaul breach expires');
// ─── 4. تسميات النسب والمتبقي التقويمي ──
eq(componentPercentLabels(within),['الساعات 50%','الدورات 37.5%']);eq(componentPercentLabels(noLimits),[]);ok(componentPercentLabels(criticalPct).includes('الساعات 91%'));eq(componentMinRemainingDays(within.life),400);eq(componentMinRemainingDays(noLimits.life),null);
// ─── 5. componentSummary ──
eq(componentSummary([within,criticalPct,criticalDays,expiredH,errRow,noLimits]),{total:6,expired:1,critical:2,within:1,no_limits:1,error:1});eq(componentSummary([]).total,0);eq(componentSummary(null).total,0);
// ─── 6. filterComponents: التصفية والترتيب ──
const aircraftList=[{id:'p1',data:{name:'JY-AAA'}},{id:'p2',data:{name:'JY-BBB'}}];
const rows=[
 {id:'r1',data:{name:'محرك يسار',partNumber:'CFM-56',serialNumber:'SN-001',ata:'71',location:'',notes:'',reference:'REF-A',category:'LLP',condition:'serviceable',limitHours:100,limitCycles:null,expiryDate:'',installation:{aircraftId:'p1',position:'POS-1'}},life:{hours:101,cycles:10,leftHours:-1,leftCycles:null,leftDays:null,status:'expired',limitsKnown:true}},
 {id:'r2',data:{name:'فلتر هيدروليك',partNumber:'HYD-11',serialNumber:'SN-002',ata:'29',location:'المستودع',notes:'',reference:'REF-B',category:'ROTABLE',condition:'serviceable',limitHours:100,limitCycles:null,expiryDate:rday(200),installation:null},life:{hours:40,cycles:5,leftHours:60,leftCycles:null,leftDays:200,status:'within',limitsKnown:true}},
 {id:'r3',data:{name:'مضخة وقود',partNumber:'FQ-77',serialNumber:'SN-003',ata:'28',location:'',notes:'ملاحظة خاصة',reference:'REF-C',category:'ROTABLE',condition:'quarantine',limitHours:null,limitCycles:100,expiryDate:'',installation:{aircraftId:'p2',position:'POS-9'}},life:{hours:20,cycles:99,leftHours:null,leftCycles:1,leftDays:null,status:'within',limitsKnown:true}},
 {id:'r4',data:{name:'عجلة مقدمة',partNumber:'NLG-9',serialNumber:'SN-004',ata:'32',location:'',notes:'',reference:'REF-D',category:'LLP',condition:'scrapped',limitHours:50,limitCycles:null,expiryDate:'',installation:null},life:{hours:30,cycles:2,leftHours:20,leftCycles:null,leftDays:null,status:'within',limitsKnown:true}},
 {id:'r5',data:{name:'مؤشر سرعة',partNumber:'AV-1',serialNumber:'SN-005',ata:'34',location:'',notes:'',reference:'REF-E',category:'ROTABLE',condition:'serviceable',limitHours:null,limitCycles:null,expiryDate:'',installation:{aircraftId:'p1',position:'POS-3'}},life:{hours:15,cycles:3,leftHours:null,leftCycles:null,leftDays:null,status:'within',limitsKnown:false}},
 {id:'r6',data:{name:'مكوّن معطوب',partNumber:'BRK-2',serialNumber:'SN-006',ata:'32',location:'',notes:'',reference:'REF-F',category:'LLP',condition:'quarantine',limitHours:10,limitCycles:null,expiryDate:'',installation:{aircraftId:'p2',position:'POS-5'}},life:null,error:'عداد المصدر أقل من مرجع تركيب المكوّن'}];
const all=filterComponents(rows,aircraftList,{});
eq(all.length,6,'no filters pass all');
eq(all.map(r=>r.id).join(','),'r1,r3,r6,r2,r4,r5','urgency: expired, critical(cycles 99%), error, within(min-days 60 first), within, no-limits');
eq(filterComponents(rows,aircraftList,{query:'SN-002'})[0].id,'r2','query by SN');
eq(filterComponents(rows,aircraftList,{query:'jy-bbb'}).map(r=>r.id).join(','),'r3,r6','query matches installed aircraft name');
eq(filterComponents(rows,aircraftList,{query:'ملاحظة'})[0].id,'r3','query hits notes');
eq(filterComponents(rows,aircraftList,{query:'28'})[0].id,'r3','query hits ATA');
eq(filterComponents(rows,aircraftList,{aircraft:'p1'}).map(r=>r.id).join(','),'r1,r5','aircraft filter (installed only)');
eq(filterComponents(rows,aircraftList,{aircraft:'uninstalled'}).map(r=>r.id).join(','),'r2,r4','uninstalled pseudo-option');
eq(filterComponents(rows,aircraftList,{category:'LLP'}).length,3,'category filter');
eq(filterComponents(rows,aircraftList,{condition:'quarantine'}).length,2,'condition filter');
eq(filterComponents(rows,aircraftList,{status:'expired'})[0].id,'r1','status filter expired');
eq(filterComponents(rows,aircraftList,{status:'error'})[0].id,'r6','status filter error');
eq(filterComponents(rows,aircraftList,{status:'no_limits'})[0].id,'r5','status filter no-limits');
eq(filterComponents(rows,aircraftList,{sort:'name'})[0].id,'r4','name sort (Arabic locale: ع before م)');
const tsn=filterComponents(rows,aircraftList,{sort:'tsn'});eq(tsn[0].id,'r1','tsn sort puts highest hours first');ok((tsn[0].life?.hours??-1)>=(tsn[1].life?.hours??-1),'tsn monotonic');
// ─── 7. componentFormStatus: المعاينة الحية في النموذج ──
const noLimitForm=componentFormStatus({totalHours:'50',totalCycles:'30',limitHours:'',limitCycles:'',expiryDate:''},today);eq(noLimitForm.id,'no_limits');ok(noLimitForm.phrase.includes('أدخل حد'));
eq(componentFormStatus(null,today),null);
const formExpired=componentFormStatus({totalHours:'120',totalCycles:'0',limitHours:'100',limitCycles:'',expiryDate:''},today);eq(formExpired.id,'expired');eq(formExpired.cls,'overdue');ok(formExpired.phrase.includes('تجاوز حد الساعات بمقدار 20 FH'));
const formCriticalPct=componentFormStatus({totalHours:'95',totalCycles:'0',limitHours:'100',limitCycles:'',expiryDate:''},today);eq(formCriticalPct.id,'critical');ok(formCriticalPct.phrase.includes('95% مستهلك'));
const formCriticalDays=componentFormStatus({totalHours:'1',totalCycles:'0',limitHours:'100',limitCycles:'',expiryDate:day(30)},today);eq(formCriticalDays.id,'critical','30 calendar days = critical preview');
const formWithin=componentFormStatus({totalHours:'50',totalCycles:'30',limitHours:'100',limitCycles:'80',expiryDate:day(200)},today);eq(formWithin.id,'within');ok(formWithin.phrase.includes('يتبقى 50 FH'));ok(formWithin.phrase.includes('يتبقى 50 FC'));ok(formWithin.phrase.includes('يتبقى 200 يوم'));
const formExpiredCal=componentFormStatus({totalHours:'0',totalCycles:'0',limitHours:'',limitCycles:'',expiryDate:day(-7)},today);eq(formExpiredCal.id,'expired');ok(formExpiredCal.phrase.includes('تجاوز الحد التقويمي منذ 7 يوم'));
const formCalToday=componentFormStatus({totalHours:'0',totalCycles:'0',limitHours:'1000',limitCycles:'',expiryDate:today},today);eq(formCalToday.id,'expired','calendar due today mirrors server leftDays=0 = expired');
const malformed=componentFormStatus({totalHours:'abc',totalCycles:'0',limitHours:'100',limitCycles:'x',expiryDate:'2026-6-1'},today);eq(malformed.id,'within','unparseable axis is skipped, limit alone stays within');
const cyclesExceeded=componentFormStatus({totalHours:'0',totalCycles:'81',limitHours:'',limitCycles:'80',expiryDate:''},today);eq(cyclesExceeded.id,'expired');ok(cyclesExceeded.phrase.includes('تجاوز حد الدورات بمقدار 1 FC'));
// ─── 8. componentCsv: الهيكل والتهريب ──
const csv=componentCsv([rows[0],rows[1]],aircraftList);const lines=csv.split('\r\n');eq(lines.length,3,'header + 2 rows');ok(lines[0].includes('الاسم,PN,SN,الفئة,الحالة'),'Arabic header row');ok(lines[0].includes('حالة العمر'));ok(lines[1].includes('JY-AAA'),'installed aircraft resolved in CSV');ok(lines[1].includes('POS-1'));ok(lines[2].includes('المستودع'),'uninstalled location fallback');ok(lines[1].includes('بلغ حد العمر'),'status label in CSV');
const csvEsc=componentCsv([{data:{name:'اسم, بفاصلة',partNumber:'P"N',serialNumber:'',ata:'',location:'',notes:'',reference:'',category:'LLP',condition:'serviceable',installation:null},life:null,error:'x'}],[]);ok(csvEsc.includes('"اسم, بفاصلة"'),'comma field quoted');ok(csvEsc.includes('"P""N"'),'quote doubled');
const csvInject=componentCsv([{data:{name:'=SUM(A1:A9)',partNumber:'+cmd',serialNumber:'@x',ata:'',location:'',notes:'',reference:'',category:'LLP',condition:'serviceable',installation:null},life:null,error:'x'}],[]);ok(csvInject.includes("'=SUM"),'formula injection neutralized');ok(csvInject.includes("'+cmd"),'plus injection neutralized');ok(csvInject.includes("'@x"),'at-sign injection neutralized');
const csvNegative=componentCsv([{data:{name:'ط',partNumber:'P',serialNumber:'S',ata:'',location:'',notes:'',reference:'',category:'LLP',condition:'serviceable',limitHours:100,installation:null},life:{hours:110,cycles:0,leftHours:-10,leftCycles:null,leftDays:null,status:'expired',limitsKnown:true}}],[]);ok(csvNegative.includes('-10'),'negative remaining stays clean (no apostrophe)');
eq(componentCsv([],[]).split('\r\n').length,1,'empty list → header only');
ok(COMPONENT_CRITICAL_PERCENT===90&&COMPONENT_CRITICAL_DAYS===90&&COMPONENT_WARN_PERCENT===75,'threshold constants pinned');
// ─── 9. componentBars: الأشرطة المرئية وألوان العتبات ──
eq(componentBars(null),[]);eq(componentBars({}),[]);eq(componentBars(errRow),[]);eq(componentBars(noLimits),[]);
eq(componentBars(within),[{label:'الساعات',percent:50,width:50,cls:'ok'},{label:'الدورات',percent:37.5,width:37.5,cls:'ok'}]);
const warnBar=componentBars(mkLife({totalHours:75,totalCycles:0,limitHours:100}))[0];eq(warnBar.cls,'soon','75% inclusive amber');eq(warnBar.percent,75);
ok(componentBars(mkLife({totalHours:749,totalCycles:0,limitHours:1000}))[0].cls==='ok','74.9% stays green');
const critBars=componentBars(criticalPct);eq(critBars.length,2);eq(critBars[0].cls,'overdue','91% red');eq(critBars[0].percent,91);eq(critBars[1].cls,'ok','cycles 37.5% stays green in same row');
const overBar=componentBars(mkLife({totalHours:120,totalCycles:0,limitHours:100}))[0];eq(overBar.percent,120,'percent unclamped');eq(overBar.width,100,'width clamped to 100');eq(overBar.cls,'overdue');
const ohBars=componentBars(ohCritical);eq(ohBars.map(b=>b.label).join('|'),'العمرة — ساعات|العمرة — دورات','overhaul-only dims when no total limits');eq(ohBars[0].cls,'overdue');eq(ohBars[0].percent,90);
eq(componentBars(ohWithin).map(b=>b.cls).join(','),'ok,ok','overhaul 50% green');
// ─── 10. componentFormGuards + componentFormPreview: حرّاس النموذج والمعاينة الحية (0.29.0) ──
const fleet=[{id:'c1',data:{name:'مكوّن منتهٍ',partNumber:'PN-EXP',serialNumber:'SN-EXP'}},{id:'c2',data:{name:'مكوّن حرج',partNumber:'PN-CRIT',serialNumber:'SN-CRIT'}}];
const validForm={name:'جديد',partNumber:'PN-NEW',serialNumber:'SN-NEW',category:'LLP',totalCycles:'30',limitHours:'100',limitCycles:'80',expiryDate:''};
eq(componentFormGuards(validForm,fleet,null),null,'valid form passes all guards');
eq(componentFormGuards(null,fleet,null),null);eq(componentFormGuards(validForm,null,null),null);eq(componentFormGuards(validForm,[],null),null);
const dup=componentFormGuards({...validForm,partNumber:'pn-exp',serialNumber:'sn-exp'},fleet,null);ok(dup&&dup.includes('مسجلة مسبقًا'),'duplicate identity blocked case-insensitively');ok(dup&&dup.includes('مكوّن منتهٍ'),'duplicate message names the existing record');ok(dup&&dup.includes('PN-EXP')&&dup.includes('SN-EXP'),'duplicate message carries the identity');
eq(componentFormGuards({...validForm,partNumber:'pn-exp',serialNumber:'sn-exp'},fleet,'c1'),null,'duplicate check skips the edited record itself');
eq(componentFormGuards({...validForm,partNumber:'PN-EXP',serialNumber:''},fleet,null),null,'empty SN skips identity check');
const fracCSN=componentFormGuards({...validForm,totalCycles:'10.5'},fleet,null);ok(fracCSN&&fracCSN.includes('عددًا صحيحًا')&&fracCSN.includes('CSN'),'fractional CSN blocked');
const fracLimit=componentFormGuards({...validForm,limitCycles:'80.5'},fleet,null);ok(fracLimit&&fracLimit.includes('عددًا صحيحًا')&&fracLimit.includes('الدورات'),'fractional limit cycles blocked');
const negLimit=componentFormGuards({...validForm,limitCycles:'-4'},fleet,null);ok(negLimit&&negLimit.includes('عددًا صحيحًا'),'negative cycles blocked');
const llpEmptyCycles=componentFormGuards({...validForm,totalCycles:'',limitCycles:'',limitHours:''},fleet,null);ok(llpEmptyCycles&&llpEmptyCycles.includes('حدًا واحدًا على الأقل'),'LLP limits still required when cycles empty');
const bothFrac=componentFormGuards({...validForm,totalCycles:'1.5',limitCycles:'2.5'},fleet,null);ok(bothFrac.includes('CSN'),'CSN guard fires before limit cycles');
const llpNoLimits=componentFormGuards({partNumber:'PN',serialNumber:'SN',category:'LLP',totalCycles:'5',limitHours:'',limitCycles:'',expiryDate:''},fleet,null);ok(llpNoLimits&&llpNoLimits.includes('حدًا واحدًا على الأقل'),'LLP without any limit blocked');
const dupAndLlp=componentFormGuards({partNumber:'PN-EXP',serialNumber:'SN-EXP',category:'LLP',limitHours:'',limitCycles:'',expiryDate:''},fleet,null);ok(dupAndLlp&&dupAndLlp.includes('مسجلة مسبقًا'),'identity guard wins over LLP rule');
eq(componentFormGuards({...validForm,limitHours:'',limitCycles:'',expiryDate:'2027-01-01'},fleet,null),null,'LLP with expiry-only passes');
eq(componentFormGuards({...validForm,category:'ROTABLE',limitHours:'',limitCycles:'',expiryDate:''},fleet,null),null,'ROTABLE without limits passes');
eq(componentFormPreview({}),[]);eq(componentFormPreview(null),[]);eq(componentFormPreview({totalHours:'',limitHours:'100'}),[]);eq(componentFormPreview({totalHours:'50',limitHours:''}),[]);
eq(componentFormPreview({totalHours:'95',totalCycles:'',limitHours:'100',limitCycles:''}),[{label:'الساعات',percent:95,width:95,cls:'overdue'}],'preview bar mirrors table colors');
eq(componentFormPreview({totalHours:'40',totalCycles:'40',limitHours:'100',limitCycles:'80'}).map(b=>b.cls).join(','),'ok,ok','two green preview bars');
eq(componentFormPreview({totalHours:'75',limitHours:'100'})[0].cls,'soon','75% amber preview boundary');
eq(componentFormPreview({totalHours:'120',limitHours:'100'})[0].width,100,'preview width clamped');
eq(componentFormPreview({totalHours:'10',limitHours:'1000',expiryDate:'2027-05-01'}).map(b=>[b.percent,b.cls]),[[1,'ok']],'hours bar alongside calendar-only extra limit');eq(componentFormPreview({expiryDate:'2027-05-01'}),[],'calendar-only form (no hour/cycle limits) has no bars');
// ─── 11. وثيقة الإصدار وBack-to-Birth (0.30.0): الوثائق والمؤشر والتنبيهات والحرّاس والفلاتر وCSV ──
ok(RELEASE_DOC_TYPES.easa_form1==='EASA Form 1'&&RELEASE_DOC_TYPES.faa_8130_3==='FAA 8130-3'&&RELEASE_DOC_TYPES.other==='وثيقة إصدار معتمدة أخرى','doc type labels pinned');
eq(componentDocInfo({}),{present:false,typeLabel:'',phrase:'بلا وثيقة إصدار'});eq(componentDocInfo(null).present,false);
const docFull=componentDocInfo({releaseDocType:'easa_form1',releaseDocNumber:'EASA-0142',releaseDocIssuer:'AMO-145/0124',releaseDocDate:'2026-05-14'});
eq(docFull.present,true);eq(docFull.typeLabel,'EASA Form 1');eq(docFull.phrase,'EASA Form 1 — رقم EASA-0142 — صادرة من AMO-145/0124 — بتاريخ 2026-05-14');
ok(componentDocInfo({releaseDocType:'faa_8130_3'}).phrase.startsWith('FAA 8130-3'),'FAA phrase starts with type label');
ok(componentDocInfo({releaseDocType:'other',releaseDocNumber:'C-1'}).phrase.startsWith('وثيقة إصدار معتمدة أخرى'),'other type label in phrase');
eq(componentBtbStatus({data:{btbConfirmed:true}}).id,'confirmed');eq(componentBtbStatus({data:{btbConfirmed:true}}).cls,'ok');eq(componentBtbStatus({data:{btbConfirmed:true}}).label,'سجل متصل منذ الولادة');
eq(componentBtbStatus({data:{category:'LLP',limitCycles:20000}}).id,'gap','LLP with cycle limit and no btb flag = gap');
eq(componentBtbStatus({data:{category:'LLP',totalCycles:5}}).id,'gap','LLP with CSN only = gap');
eq(componentBtbStatus({data:{category:'LLP',limitCycles:'20000'}}).id,'gap','string cycle limit counts too');
eq(componentBtbStatus({data:{category:'ROTABLE',limitCycles:80}}).id,'unknown','ROTABLE without flag = unknown (no hard cycle limit)');
eq(componentBtbStatus({data:{}}).id,'unknown');eq(componentBtbStatus({}).id,'unknown');eq(componentBtbStatus(null).id,'unknown');
eq(componentBtbStatus({data:{category:'LLP',limitCycles:20000,btbConfirmed:true}}).id,'confirmed','explicit flag wins over LLP gap');
ok(componentBtbStatus({data:{category:'LLP',limitCycles:1}}).hint.includes('إعادة التأجير'),'gap hint mentions lease return reality');
eq(componentFormWarnings(null),[],'null form → no warnings');
const warnRotable=componentFormWarnings({category:'ROTABLE'});eq(warnRotable.length,1,'undocumented form warns once');ok(warnRotable[0].includes('بلا وثيقة إصدار'));
const warnGap=componentFormWarnings({category:'LLP',limitCycles:'80',totalCycles:'30'});eq(warnGap.length,2,'no-doc + btb-gap warnings together');ok(warnGap[1].includes('سجل متصل منذ الولادة'));
const warnBtbNoCsn=componentFormWarnings({category:'ROTABLE',btbConfirmed:true,releaseDocType:'easa_form1',releaseDocNumber:'F1',releaseDocDate:'2026-01-01'});ok(warnBtbNoCsn.some(w=>w.includes('CSN')),'btb flag without CSN counter warned');
eq(componentFormWarnings({category:'LLP',limitCycles:'80',totalCycles:'30',btbConfirmed:true,releaseDocType:'faa_8130_3',releaseDocNumber:'8130-1',releaseDocDate:'2026-02-01'}).length,0,'fully documented form = zero warnings');
const docForm={...validForm};
ok(componentFormGuards({...docForm,releaseDocNumber:'X'},fleet,null,'2026-11-13')?.includes('اختر نوع'),'doc number without type blocked');
ok(componentFormGuards({...docForm,releaseDocIssuer:'AMO'},fleet,null,'2026-11-13')?.includes('اختر نوع'),'doc issuer without type blocked');
ok(componentFormGuards({...docForm,releaseDocDate:'2026-01-01'},fleet,null,'2026-11-13')?.includes('اختر نوع'),'doc date without type blocked');
ok(componentFormGuards({...docForm,releaseDocType:'easa_form1'},fleet,null,'2026-11-13')?.includes('رقمًا مسجلًا'),'doc without number blocked');
ok(componentFormGuards({...docForm,releaseDocType:'easa_form1',releaseDocNumber:'E-1'},fleet,null,'2026-11-13')?.includes('تاريخ الوثيقة'),'doc without date blocked');
ok(componentFormGuards({...docForm,releaseDocType:'bogus'},fleet,null,'2026-11-13')?.includes('نوع وثيقة الإصدار غير صحيح'),'bogus doc type blocked');
ok(componentFormGuards({...docForm,releaseDocType:'easa_form1',releaseDocNumber:'E-1',releaseDocDate:'2999-01-01'},fleet,null,'2026-11-13')?.includes('مستقبلي'),'future doc date blocked');
ok(componentFormGuards({...docForm,releaseDocType:'easa_form1',releaseDocNumber:'E-1',releaseDocDate:'2026-13-45'},fleet,null,'2026-11-13')?.includes('تاريخ وثيقة الإصدار غير صحيح'),'malformed doc date blocked');
eq(componentFormGuards({...docForm,releaseDocType:'faa_8130_3',releaseDocNumber:'8130-3-9912',releaseDocDate:'2026-05-01'},fleet,null,'2026-11-13'),null,'valid FAA 8130-3 passes guards');
eq(componentFormGuards({...docForm,releaseDocType:'easa_form1',releaseDocNumber:'E-1',releaseDocDate:'2026-11-13'},fleet,null,'2026-11-13'),null,'doc dated today passes (today is not future)');
const btbRows=[
 {id:'b1',data:{name:'LLP موثق',partNumber:'P1',serialNumber:'S1',ata:'',location:'',notes:'',reference:'',category:'LLP',condition:'serviceable',limitCycles:20000,btbConfirmed:true,releaseDocType:'easa_form1',releaseDocNumber:'F1-9'},life:{hours:1,cycles:1,leftHours:null,leftCycles:100,leftDays:null,status:'within',limitsKnown:true}},
 {id:'b2',data:{name:'LLP بلا توثيق',partNumber:'P2',serialNumber:'S2',ata:'',location:'',notes:'',reference:'',category:'LLP',condition:'serviceable',limitCycles:15000},life:{hours:1,cycles:1,leftHours:null,leftCycles:100,leftDays:null,status:'within',limitsKnown:true}},
 {id:'b3',data:{name:'متداول بلا وثيقة',partNumber:'P3',serialNumber:'S3',ata:'',location:'',notes:'',reference:'',category:'ROTABLE',condition:'serviceable'},life:{hours:1,cycles:1,leftHours:null,leftCycles:null,leftDays:null,status:'within',limitsKnown:false}}];
eq(filterComponents(btbRows,aircraftList,{doc:'with'})[0].id,'b1','doc filter with = documented only');
eq(filterComponents(btbRows,aircraftList,{doc:'without'}).map(r=>r.id).join(','),'b2,b3','doc filter without = undocumented only');
eq(filterComponents(btbRows,aircraftList,{btb:'confirmed'})[0].id,'b1','btb confirmed filter');
eq(filterComponents(btbRows,aircraftList,{btb:'gap'})[0].id,'b2','btb gap filter targets LLP without flag');
eq(filterComponents(btbRows,aircraftList,{btb:'unknown'})[0].id,'b3','btb unknown filter');
eq(filterComponents(btbRows,aircraftList,{query:'F1-9'})[0].id,'b1','doc number searchable');
eq(filterComponents(btbRows,aircraftList,{query:'موثق'}).length,1,'query word matches documented name only');
const csvDoc=componentCsv([btbRows[0],btbRows[2]],aircraftList);const dl=csvDoc.split('\r\n');
ok(dl[0].includes('المرجع,فئة الملكية,الجهة المالكة / المؤجرة,وثيقة الإصدار,رقم الوثيقة,جهة الإصدار,تاريخ الوثيقة,التتبع BTB,ملاحظات')||dl[0].includes('تاريخ الوثيقة,ملف الوثيقة,التتبع BTB'),'doc+btb CSV columns appended in order');
ok(dl[1].includes('EASA Form 1,F1-9,,'),'doc type and number land in the CSV row');
ok(dl[1].includes('سجل متصل منذ الولادة'),'btb label in CSV row');
ok(!dl[2].includes('EASA Form 1')&&dl[2].includes('لم يوثق التتبع المتصل'),'undocumented row keeps empty doc cells and carries the unknown-btb label');
// ─── 12. ملف وثيقة الإصدار المرفق (0.31.0): تحذير الرفع، البحث باسم الملف، وعمود CSV ──
const docNoFile={category:'ROTABLE',releaseDocType:'easa_form1',releaseDocNumber:'E-9',releaseDocDate:'2026-01-01'};
eq(componentFormWarnings(docNoFile).length,0,'legacy call without options = documented form has no warnings (backward compatible)');
eq(componentFormWarnings(docNoFile,{}).length,0,'empty options = same as legacy');
eq(componentFormWarnings(docNoFile,{editing:false}).length,0,'not editing = no file warning');
eq(componentFormWarnings(docNoFile,{editing:true}).length,1,'editing documented record without file warns once');
const fileWarn=componentFormWarnings(docNoFile,{editing:true})[0];
ok(fileWarn.includes('دون ملف ممسوح'),'file warning mentions the missing scan');ok(fileWarn.includes('PDF'),'file warning suggests PDF');
eq(componentFormWarnings(docNoFile,{editing:true,hasFile:true}).length,0,'attached file clears the file warning');
eq(componentFormWarnings({category:'ROTABLE',btbConfirmed:true,totalCycles:'40',releaseDocType:'faa_8130_3',releaseDocNumber:'F-9',releaseDocDate:'2026-02-01'},{editing:true,hasFile:true}).length,0,'fully documented record with file = zero warnings');
eq(componentFormWarnings({category:'ROTABLE'},{editing:true}).length,1,'undocumented editing keeps only the no-doc warning (no file warning without a type)');
const fileRow={...btbRows[0],docFile:{name:'form1-scan.pdf',size:204800,type:'application/pdf',versionId:'v-b1'}};
const csvFile=componentCsv([fileRow,btbRows[2]],aircraftList);const fl=csvFile.split('\r\n');
ok(fl[0].includes('تاريخ الوثيقة,ملف الوثيقة,التتبع BTB'),'file column sits between doc date and btb');
ok(fl[1].includes('F1-9,,,form1-scan.pdf'),'file name lands in the CSV row (empty issuer and date cells before it)');
ok(!fl[2].includes('form1-scan.pdf'),'rows without file keep an empty file cell');
ok(fl[0].includes('التتبع BTB,ملاحظات'),'btb and notes remain the trailing columns');
eq(filterComponents([fileRow,btbRows[1]],aircraftList,{query:'form1-scan'})[0].id,'b1','doc file name searchable');
eq(filterComponents([fileRow,btbRows[1]],aircraftList,{query:'FORM1-SCAN'})[0].id,'b1','file-name search is case-insensitive');
eq(filterComponents(btbRows,aircraftList,{query:'form1-scan'}).length,0,'no crash when rows carry no docFile');
eq(filterComponents([{...fileRow,docFile:{name:'=cmd.pdf',size:1,type:'application/pdf',versionId:'v'}}],aircraftList,{query:'=cmd'})[0].id,'b1','file name with formula prefix still searchable (no CSV injection here)');
// ─── 13. فئة الملكية ومنذ آخر تركيب معتمد (0.32.0): البعد القراري وTSI/CSI والبحث والتصدير ──
ok(OWNERSHIP_CLASSES.owned==='مملوك'&&OWNERSHIP_CLASSES.leased==='مؤجر'&&OWNERSHIP_CLASSES.loaned==='مستعار'&&OWNERSHIP_CLASSES.exchange==='تبادلي','ownership labels pinned');
eq(componentOwnershipInfo({}),{present:false,label:'',phrase:'فئة الملكية غير مسجلة'});eq(componentOwnershipInfo(null).present,false);eq(componentOwnershipInfo({ownershipClass:'bogus'}).present,false,'unknown class → not present');
const ownFull=componentOwnershipInfo({ownershipClass:'leased',ownershipParty:'ALPHA LEASE CO'});
eq(ownFull.present,true);eq(ownFull.label,'مؤجر');eq(ownFull.phrase,'مؤجر — الجهة: ALPHA LEASE CO');
eq(componentOwnershipInfo({ownershipClass:'owned'}).phrase,'مملوك','owned without party keeps the bare label');
const sinceInstall=componentSinceInstall({data:{totalHours:20,totalCycles:5,installation:{date:'2026-11-03',aircraftHours:100,aircraftCycles:50}},life:{hours:95,cycles:10}},'2026-11-13');
eq(sinceInstall,{date:'2026-11-03',days:10,hours:75,cycles:5},'TSI/CSI derived from installation date and counter baselines');
eq(componentSinceInstall({data:{totalHours:20,installation:{date:'2026-11-03'}},life:{hours:95,cycles:2}},'2026-11-13').cycles,null,'missing baseline cycles → null cycles axis only');
eq(componentSinceInstall({data:{installation:{}}},'2026-11-13'),null,'installation without date → null');
eq(componentSinceInstall({data:{totalHours:0,installation:{date:'2999-01-01'}},life:{}},'2026-11-13'),null,'future install date rejected');
eq(componentSinceInstall({data:{totalHours:200,installation:{date:'2026-11-03'}},life:{hours:95,cycles:0}},'2026-11-13'),{date:'2026-11-03',days:10,hours:null,cycles:null},'negative counter delta (data anomaly) → null axes, date kept');
eq(componentSinceInstall(null,'2026-11-13'),null);eq(componentSinceInstall({data:{}},'2026-11-13'),null);
eq(componentSinceInstall({data:{totalHours:0,installation:{date:'2026-11-03'}},life:{hours:20,cycles:0}},'2026-11-13').hours,20,'hours axis counts growth since install');
const ownedRow={...btbRows[0],data:{...btbRows[0].data,ownershipClass:'owned'}};
const leasedRow={...btbRows[1],data:{...btbRows[1].data,ownershipClass:'leased',ownershipParty:'ALPHA LEASE CO'}};
eq(filterComponents([ownedRow,leasedRow],aircraftList,{ownership:'leased'})[0].id,'b2','ownership leased filter');
eq(filterComponents([ownedRow,leasedRow],aircraftList,{ownership:'owned'})[0].id,'b1','ownership owned filter');
eq(filterComponents([ownedRow,leasedRow],aircraftList,{query:'ALPHA LEASE'})[0].id,'b2','ownership party searchable');
eq(filterComponents([ownedRow,leasedRow],aircraftList,{query:'easa form 1'})[0].id,'b1','doc TYPE text searchable (EASA Form 1)');
eq(filterComponents(btbRows,aircraftList,{query:'مؤجر'}).length,0,'absent ownership adds no search noise');
const installDate=new Date(Date.now()-10*86400000).toISOString().slice(0,10);
const installRow={id:'ins',data:{name:'مركب حديث',partNumber:'INS-1',serialNumber:'S-INS',ata:'',location:'',notes:'',reference:'REF-INS',category:'ROTABLE',condition:'serviceable',totalHours:20,totalCycles:5,ownershipClass:'leased',ownershipParty:'ALPHA LEASE CO',installation:{aircraftId:'p1',position:'POS-7',date:installDate}},life:{hours:95,cycles:10,leftHours:null,leftCycles:null,leftDays:null,status:'within',limitsKnown:false}};
const csvOwn=componentCsv([installRow],aircraftList);const ol=csvOwn.split('\r\n');
ok(ol[0].includes('الاستحقاق المتوقع,آخر تركيب,منذ التركيب يوم,منذ التركيب FH,منذ التركيب FC,المرجع,التعميمات المرتبطة AD/SB,فئة الملكية,الجهة المالكة / المؤجرة'),'since-install, directive and ownership CSV columns appended in order (0.36.0)');
ok(ol[1].includes(','+installDate+',10,75,5,'),'since-install values land in the CSV row (date, days, FH, FC)');
ok(ol[1].includes('مؤجر,ALPHA LEASE CO'),'ownership label and party land in the CSV row');
const csvBareLine=componentCsv([btbRows[2]],aircraftList).split('\r\n')[1];
ok(!csvBareLine.includes('مؤجر')&&!csvBareLine.includes('202'),'rows without ownership/install keep empty cells (no noise)');
// ─── 14. الزيارة الورشية وحالة المشتبه بها (0.33.0): الحراس والتنبيه الناعم والبحث والCSV ──
const svForm={...validForm,svDate:'2026-10-01',svFacility:'AJW TECHNIQUE',svWorkscope:'FULL OVERHAUL',svReference:'SVR-9',svCount:'3'};
eq(componentFormGuards(svForm,fleet,null,'2026-11-13'),null,'valid shop-visit record passes guards');
ok(componentFormGuards({...svForm,svDate:'2999-01-01'},fleet,null,'2026-11-13')?.includes('زيارة ورشية غير صحيح أو مستقبلي'),'future SV date blocked by client guard');
ok(componentFormGuards({...svForm,svDate:'2026-13-45'},fleet,null,'2026-11-13')?.includes('زيارة ورشية غير صحيح'),'malformed SV date blocked by client guard');
const svFrac=componentFormGuards({...svForm,svCount:'2.5'},fleet,null,'2026-11-13');
ok(svFrac?.includes('عدد الزيارات الورشية منذ الجديد')&&svFrac.includes('عددًا صحيحًا'),'fractional SV count blocked with its own label');
const svWarn=componentFormWarnings({...svForm,svFacility:''});
ok(svWarn.some(w=>w.includes('بلا منشأة تنفيذ')),'SV without facility gets the soft warning');
ok(!componentFormWarnings(svForm).some(w=>w.includes('منشأة تنفيذ')),'complete SV record adds no SV warning');
const svSearchRow={...btbRows[2],data:{...btbRows[2].data,svFacility:'AJW TECHNIQUE',svWorkscope:'FULL OVERHAUL',svReference:'SVR-9'}};
eq(filterComponents([svSearchRow,btbRows[1]],aircraftList,{query:'ajw'})[0].id,'b3','SV facility searchable');
eq(filterComponents([svSearchRow,btbRows[1]],aircraftList,{query:'SVR-9'})[0].id,'b3','SV report reference searchable');
const svCsvRow={id:'sv',data:{name:'متداول بعد زيارة',partNumber:'SV-1',serialNumber:'S-SV',ata:'',location:'',notes:'',reference:'REF-SV',category:'ROTABLE',condition:'serviceable',svDate:'2026-10-01',svFacility:'AJW TECHNIQUE',svWorkscope:'FULL OVERHAUL',svReference:'SVR-9',svCount:3},life:{hours:1,cycles:1,leftHours:null,leftCycles:null,leftDays:null,status:'within',limitsKnown:false}};
const csvSv=componentCsv([svCsvRow],aircraftList);const sl=csvSv.split('\r\n');
ok(sl[0].includes('الجهة المالكة / المؤجرة,المورّد,تاريخ الاقتناء,المرجع المالي,الزيارة الورشية — التاريخ,الزيارة الورشية — المنشأة,الزيارة الورشية — نطاق العمل,الزيارة الورشية — المرجع,الزيارات منذ الجديد,وثيقة الإصدار'),'SV CSV columns appended in order after the acquisition columns (0.34.0)');
ok(sl[1].includes('2026-10-01,AJW TECHNIQUE,FULL OVERHAUL,SVR-9,3,'),'SV values land in the CSV row in order');
ok(sl[0].includes('الجهة المالكة / المؤجرة,المورّد,تاريخ الاقتناء,المرجع المالي,الزيارة الورشية — التاريخ'),'acquisition CSV columns appended in order between ownership and SV columns (0.34.0)');
// ───── 0.34.0: مراجع الاقتناء والفرز برؤوس الأعمدة ─────
const acqFull=componentAcqInfo({acqSupplier:'AJW TECHNIQUE',acqDate:'2026-08-15',acqReference:'PO-2026-077'});
ok(acqFull.present&&acqFull.phrase==='المورّد: AJW TECHNIQUE — بتاريخ 2026-08-15'&&acqFull.reference==='PO-2026-077','acquisition phrase with supplier and date plus reference passthrough');
ok(componentAcqInfo({acqReference:'PO-9'}).present&&componentAcqInfo({acqReference:'PO-9'}).phrase==='مرجع مالي / تعاقدي مسجل','reference-only acquisition still present with neutral phrase');
ok(!componentAcqInfo({}).present&&!componentAcqInfo({acqSupplier:'  '}).present,'empty/blank acquisition fields = absent');
const acqSearchRow={...btbRows[2],data:{...btbRows[2].data,acqSupplier:'SKY SUPPLY CO',acqReference:'PO-2026-900'}};
eq(filterComponents([acqSearchRow,btbRows[1]],aircraftList,{query:'sky supply'})[0].id,'b3','acquisition supplier searchable');
eq(filterComponents([acqSearchRow,btbRows[1]],aircraftList,{query:'po-2026-900'})[0].id,'b3','acquisition financial reference searchable');
ok(componentFormGuards({...svForm,acqDate:'2999-01-01'},fleet,null,'2026-11-13')?.includes('تاريخ الاقتناء'),'future acquisition date blocked');
ok(componentFormGuards({...svForm,acqDate:'2026-13-45'},fleet,null,'2026-11-13')?.includes('تاريخ الاقتناء'),'malformed acquisition date blocked');
ok(componentFormGuards({...svForm,acqDate:'2026-08-01'},fleet,null,'2026-11-13')===null,'valid past acquisition date passes');
const acqCsvRow={id:'acq',data:{name:'متداول بعتر',partNumber:'ACQ-1',serialNumber:'S-ACQ',ata:'',location:'',notes:'',reference:'REF-ACQ',category:'ROTABLE',condition:'serviceable',acqSupplier:'SKY SUPPLY CO',acqDate:'2026-07-01',acqReference:'PO-77'},life:{hours:1,cycles:1,leftHours:null,leftCycles:null,leftDays:null,status:'within',limitsKnown:false}};
const csvAcq=componentCsv([acqCsvRow],aircraftList);const al=csvAcq.split('\r\n');
ok(al[1].includes('SKY SUPPLY CO,2026-07-01,PO-77'),'acquisition values land in the CSV row in order');
// الفرز برؤوس الأعمدة: أوضاع condition وlocation وdir=desc مع ثبات الاسم كفاصل
ok(Object.keys(COMPONENT_SORT_LABELS).join(',')==='urgency,name,tsn,condition,location','five documented sort modes');
const sortFleet=[
 {id:'s1',data:{name:'Alpha',partNumber:'P1',serialNumber:'S1',condition:'serviceable',installation:{aircraftId:'p1',position:'POS-B'}},life:{hours:10,cycles:1,leftDays:400,leftHours:null,leftCycles:null,status:'within',limitsKnown:true}},
 {id:'s2',data:{name:'Bravo',partNumber:'P2',serialNumber:'S2',condition:'quarantine',installation:{aircraftId:'p1',position:'POS-A'}},life:{hours:90,cycles:9,leftDays:20,leftHours:5,leftCycles:null,status:'critical',limitsKnown:true}},
 {id:'s3',data:{name:'Charlie',partNumber:'P3',serialNumber:'S3',condition:'scrapped',installation:null,location:'STORE'},life:{hours:120,cycles:12,leftDays:-5,leftHours:null,leftCycles:null,status:'expired',limitsKnown:true}},
 {id:'s4',data:{name:'Delta',partNumber:'P4',serialNumber:'S4',condition:'suspected',installation:{aircraftId:'p2',position:'POS-C'}},life:{hours:50,cycles:5,leftDays:100,leftHours:null,leftCycles:null,status:'within',limitsKnown:true}}];
const ids=(f)=>filterComponents(sortFleet,aircraftList,f).map(c=>c.id).join(',');
eq(ids({sort:'urgency'}),'s3,s2,s4,s1','urgency asc: expired, critical, suspected+within by days, then within');
eq(ids({sort:'urgency',dir:'desc'}),'s1,s4,s2,s3','urgency desc fully reverses');
eq(ids({sort:'name'}),'s1,s2,s3,s4','name asc: Alpha..Delta');
eq(ids({sort:'name',dir:'desc'}),'s4,s3,s2,s1','name desc reverses');
eq(ids({sort:'tsn'}),'s3,s2,s4,s1','TSN asc mode = highest hours first');
eq(ids({sort:'tsn',dir:'desc'}),'s1,s4,s2,s3','TSN desc toggle = lowest hours first');
eq(ids({sort:'condition'}),'s1,s2,s4,s3','condition rank: serviceable, quarantine, suspected, scrapped');
eq(ids({sort:'condition',dir:'desc'}),'s3,s4,s2,s1','condition desc reverses the rank');
eq(ids({sort:'location'}),'s2,s1,s4,s3','location: installed by plane/position first, uninstalled last');
eq(ids({sort:'location',dir:'desc'}),'s3,s4,s1,s2','location desc puts uninstalled first');
// ───── 0.35.0: تجميع حسب الطائرة (عرض قراءة لا يمس التصفية أو الترتيب) ─────
const grouped=componentGroups([sortFleet[0],sortFleet[2],sortFleet[1],sortFleet[3]],aircraftList);
eq(grouped.map(g=>g.label).join('|'),'JY-AAA|JY-BBB|غير مركبة (مخزن)','groups follow aircraft list order with uninstalled last');
eq(grouped[0].rows.map(r=>r.id).join(','),'s1,s2','JY-AAA rows keep their incoming (already sorted) order');
eq(grouped[1].rows.map(r=>r.id).join(','),'s4','JY-BBB receives its own rows only');
eq(grouped[2].rows.map(r=>r.id).join(','),'s3','loose group receives uninstalled rows');
eq(componentGroups([],aircraftList).length,0,'no rows = no groups at all');
eq(componentGroups([sortFleet[2]],aircraftList).map(g=>g.label).join('|'),'غير مركبة (مخزن)','uninstalled-only input yields the loose group only');
// ───── 0.36.0: مراجع التعميمات ورسائل الخدمة AD/SB ─────
const dirFull=componentDirectiveInfo({directiveRefs:[{type:'ad',number:'2024-05-12'},{type:'sb',number:'SB-32-41-02'}]});
ok(dirFull.present&&dirFull.count===2&&dirFull.phrase==='توجيه إلزامي (AD) 2024-05-12 · لائحة خدمة إلزامية (SB) SB-32-41-02','directive phrase joins both refs with unified type labels');
ok(!componentDirectiveInfo({}).present&&componentDirectiveInfo({}).count===0,'no refs = absent with zero count');
const dirSearchRow={...btbRows[2],data:{...btbRows[2].data,directiveRefs:[{type:'sb',number:'SB-32-41-02'}]}};
eq(filterComponents([dirSearchRow,btbRows[1]],aircraftList,{query:'sb-32-41'})[0].id,'b3','directive number searchable');
const dirCsvRow={id:'dir',data:{name:'متداول بتعميم',partNumber:'DIR-1',serialNumber:'S-DIR',ata:'',location:'',notes:'',reference:'REF-DIR',category:'ROTABLE',condition:'serviceable',directiveRefs:[{type:'ad',number:'2024-05-12'}]},life:{hours:1,cycles:1,leftHours:null,leftCycles:null,leftDays:null,status:'within',limitsKnown:false}};
const csvDir=componentCsv([dirCsvRow],aircraftList);const dcl=csvDir.split('\r\n');
ok(dcl[0].includes('المرجع,التعميمات المرتبطة AD/SB,فئة الملكية'),'directive CSV column between reference and ownership (0.36.0)');
ok(dcl[1].includes('REF-DIR,توجيه إلزامي (AD) 2024-05-12,'),'directive value lands in the CSV row in order');
ok(Object.keys(COMPONENT_DIRECTIVE_TYPES).join(',')==='ad,sb','two documented directive reference types');
console.log(`${checks} component status/filters/form-preview/CSV checks passed`);

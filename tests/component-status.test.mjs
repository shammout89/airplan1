import {build} from 'esbuild';import assert from 'node:assert/strict';import {mkdir} from 'node:fs/promises';await mkdir('.sites-runtime',{recursive:true});await build({entryPoints:['lib/component-status.ts'],outfile:'.sites-runtime/component-status-test.mjs',bundle:true,platform:'node',format:'esm'});await build({entryPoints:['lib/planning.ts'],outfile:'.sites-runtime/planning-life-test.mjs',bundle:true,platform:'node',format:'esm'});const {COMPONENT_CRITICAL_PERCENT,COMPONENT_CRITICAL_DAYS,COMPONENT_WARN_PERCENT,consumedPercent,componentMaxConsumedPercent,componentPercentLabels,componentBars,componentMinRemainingDays,componentStatus,componentSummary,filterComponents,componentFormStatus,componentFormGuards,componentFormPreview,componentCsv}=await import('../.sites-runtime/component-status-test.mjs');const {componentLife}=await import('../.sites-runtime/planning-life-test.mjs');let checks=0;const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++},ok=(v,m)=>{assert.ok(v,m);checks++};const today='2026-11-13';const day=n=>new Date(Date.parse(today)+n*86400000).toISOString().slice(0,10);const rday=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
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
console.log(`${checks} component status/filters/form-preview/CSV checks passed`);

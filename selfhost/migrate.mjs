import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import path from 'node:path';
// Default airports inlined (not imported from .ts) because migrate.mjs runs as plain
// .mjs in Docker/Node without a TypeScript compiler.
const DEFAULT_AIRPORTS=[
 {icaoCode:'OJAI',iataCode:'AMM',name:'Queen Alia International',city:'Amman',country:'Jordan'},
 {icaoCode:'OJAQ',iataCode:'AQJ',name:'King Hussein International',city:'Aqaba',country:'Jordan'},
 {icaoCode:'OMDB',iataCode:'DXB',name:'Dubai International',city:'Dubai',country:'UAE'},
 {icaoCode:'OMAA',iataCode:'AUH',name:'Abu Dhabi International',city:'Abu Dhabi',country:'UAE'},
 {icaoCode:'OMSJ',iataCode:'SHJ',name:'Sharjah International',city:'Sharjah',country:'UAE'},
 {icaoCode:'OERK',iataCode:'RUH',name:'King Khalid International',city:'Riyadh',country:'Saudi Arabia'},
 {icaoCode:'OEJN',iataCode:'JED',name:'King Abdulaziz International',city:'Jeddah',country:'Saudi Arabia'},
 {icaoCode:'OEDF',iataCode:'DMM',name:'King Fahd International',city:'Dammam',country:'Saudi Arabia'},
 {icaoCode:'OEMA',iataCode:'MED',name:'Prince Mohammad Bin Abdulaziz',city:'Madinah',country:'Saudi Arabia'},
 {icaoCode:'OTBD',iataCode:'DOH',name:'Hamad International',city:'Doha',country:'Qatar'},
 {icaoCode:'OBBI',iataCode:'BAH',name:'Bahrain International',city:'Manama',country:'Bahrain'},
 {icaoCode:'OKBK',iataCode:'KWI',name:'Kuwait International',city:'Kuwait City',country:'Kuwait'},
 {icaoCode:'OOMS',iataCode:'MCT',name:'Muscat International',city:'Muscat',country:'Oman'},
 {icaoCode:'HECA',iataCode:'CAI',name:'Cairo International',city:'Cairo',country:'Egypt'},
 {icaoCode:'LTFM',iataCode:'IST',name:'Istanbul Airport',city:'Istanbul',country:'Turkey'},
 {icaoCode:'LTFJ',iataCode:'SAW',name:'Sabiha Gokcen',city:'Istanbul',country:'Turkey'},
 {icaoCode:'OIIE',iataCode:'IKA',name:'Imam Khomeini International',city:'Tehran',country:'Iran'},
 {icaoCode:'OLBA',iataCode:'BEY',name:'Beirut Rafic Hariri',city:'Beirut',country:'Lebanon'},
 {icaoCode:'LLBG',iataCode:'TLV',name:'Ben Gurion',city:'Tel Aviv',country:'Israel'},
 {icaoCode:'OSDI',iataCode:'DAM',name:'Damascus International',city:'Damascus',country:'Syria'},
 {icaoCode:'ORBI',iataCode:'BGW',name:'Baghdad International',city:'Baghdad',country:'Iraq'},
 {icaoCode:'EGLL',iataCode:'LHR',name:'Heathrow',city:'London',country:'United Kingdom'},
 {icaoCode:'EGKK',iataCode:'LGW',name:'Gatwick',city:'London',country:'United Kingdom'},
 {icaoCode:'EGCC',iataCode:'MAN',name:'Manchester',city:'Manchester',country:'United Kingdom'},
 {icaoCode:'LFPG',iataCode:'CDG',name:'Charles de Gaulle',city:'Paris',country:'France'},
 {icaoCode:'LFPO',iataCode:'ORY',name:'Orly',city:'Paris',country:'France'},
 {icaoCode:'EDDF',iataCode:'FRA',name:'Frankfurt',city:'Frankfurt',country:'Germany'},
 {icaoCode:'EDDM',iataCode:'MUC',name:'Munich',city:'Munich',country:'Germany'},
 {icaoCode:'EHAM',iataCode:'AMS',name:'Schiphol',city:'Amsterdam',country:'Netherlands'},
 {icaoCode:'LEMD',iataCode:'MAD',name:'Barajas',city:'Madrid',country:'Spain'},
 {icaoCode:'LEBL',iataCode:'BCN',name:'El Prat',city:'Barcelona',country:'Spain'},
 {icaoCode:'LIRF',iataCode:'FCO',name:'Fiumicino',city:'Rome',country:'Italy'},
 {icaoCode:'LIMC',iataCode:'MXP',name:'Malpensa',city:'Milan',country:'Italy'},
 {icaoCode:'LSZH',iataCode:'ZRH',name:'Zurich',city:'Zurich',country:'Switzerland'},
 {icaoCode:'LSGG',iataCode:'GVA',name:'Geneva',city:'Geneva',country:'Switzerland'},
 {icaoCode:'LOWW',iataCode:'VIE',name:'Vienna',city:'Vienna',country:'Austria'},
 {icaoCode:'EBBR',iataCode:'BRU',name:'Brussels',city:'Brussels',country:'Belgium'},
 {icaoCode:'EIDW',iataCode:'DUB',name:'Dublin',city:'Dublin',country:'Ireland'},
 {icaoCode:'EKCH',iataCode:'CPH',name:'Copenhagen',city:'Copenhagen',country:'Denmark'},
 {icaoCode:'ENGM',iataCode:'OSL',name:'Oslo Gardermoen',city:'Oslo',country:'Norway'},
 {icaoCode:'ESSA',iataCode:'ARN',name:'Stockholm Arlanda',city:'Stockholm',country:'Sweden'},
 {icaoCode:'EFHK',iataCode:'HEL',name:'Helsinki',city:'Helsinki',country:'Finland'},
 {icaoCode:'LPPT',iataCode:'LIS',name:'Lisbon',city:'Lisbon',country:'Portugal'},
 {icaoCode:'LGAV',iataCode:'ATH',name:'Athens',city:'Athens',country:'Greece'},
 {icaoCode:'EPWA',iataCode:'WAW',name:'Warsaw Chopin',city:'Warsaw',country:'Poland'},
 {icaoCode:'LKPR',iataCode:'PRG',name:'Prague',city:'Prague',country:'Czech Republic'},
 {icaoCode:'LHBP',iataCode:'BUD',name:'Budapest',city:'Budapest',country:'Hungary'},
 {icaoCode:'UUDD',iataCode:'DME',name:'Domodedovo',city:'Moscow',country:'Russia'},
 {icaoCode:'UUEE',iataCode:'SVO',name:'Sheremetyevo',city:'Moscow',country:'Russia'},
 {icaoCode:'WSSS',iataCode:'SIN',name:'Changi',city:'Singapore',country:'Singapore'},
 {icaoCode:'VHHH',iataCode:'HKG',name:'Hong Kong International',city:'Hong Kong',country:'China'},
 {icaoCode:'RJAA',iataCode:'NRT',name:'Narita',city:'Tokyo',country:'Japan'},
 {icaoCode:'RJTT',iataCode:'HND',name:'Haneda',city:'Tokyo',country:'Japan'},
 {icaoCode:'RJBB',iataCode:'KIX',name:'Kansai',city:'Osaka',country:'Japan'},
 {icaoCode:'RKSI',iataCode:'ICN',name:'Incheon',city:'Seoul',country:'South Korea'},
 {icaoCode:'ZBAA',iataCode:'PEK',name:'Beijing Capital',city:'Beijing',country:'China'},
 {icaoCode:'ZSPD',iataCode:'PVG',name:'Pudong',city:'Shanghai',country:'China'},
 {icaoCode:'ZGGG',iataCode:'CAN',name:'Baiyun',city:'Guangzhou',country:'China'},
 {icaoCode:'VTBS',iataCode:'BKK',name:'Suvarnabhumi',city:'Bangkok',country:'Thailand'},
 {icaoCode:'WMKK',iataCode:'KUL',name:'Kuala Lumpur International',city:'Kuala Lumpur',country:'Malaysia'},
 {icaoCode:'WIII',iataCode:'CGK',name:'Soekarno-Hatta',city:'Jakarta',country:'Indonesia'},
 {icaoCode:'RPLL',iataCode:'MNL',name:'Ninoy Aquino',city:'Manila',country:'Philippines'},
 {icaoCode:'VIDP',iataCode:'DEL',name:'Indira Gandhi',city:'New Delhi',country:'India'},
 {icaoCode:'VABB',iataCode:'BOM',name:'Chhatrapati Shivaji',city:'Mumbai',country:'India'},
 {icaoCode:'VOBL',iataCode:'BLR',name:'Kempegowda',city:'Bangalore',country:'India'},
 {icaoCode:'OPKC',iataCode:'KHI',name:'Jinnah',city:'Karachi',country:'Pakistan'},
 {icaoCode:'OPRN',iataCode:'ISB',name:'Islamabad',city:'Islamabad',country:'Pakistan'},
 {icaoCode:'VGHS',iataCode:'DAC',name:'Hazrat Shahjalal',city:'Dhaka',country:'Bangladesh'},
 {icaoCode:'VTBD',iataCode:'DMK',name:'Don Mueang',city:'Bangkok',country:'Thailand'},
 {icaoCode:'VTSP',iataCode:'HKT',name:'Phuket',city:'Phuket',country:'Thailand'},
 {icaoCode:'KJFK',iataCode:'JFK',name:'John F Kennedy',city:'New York',country:'USA'},
 {icaoCode:'KLAX',iataCode:'LAX',name:'Los Angeles',city:'Los Angeles',country:'USA'},
 {icaoCode:'KORD',iataCode:'ORD',name:"O'Hare",city:'Chicago',country:'USA'},
 {icaoCode:'KATL',iataCode:'ATL',name:'Hartsfield-Jackson',city:'Atlanta',country:'USA'},
 {icaoCode:'KMIA',iataCode:'MIA',name:'Miami',city:'Miami',country:'USA'},
 {icaoCode:'KSFO',iataCode:'SFO',name:'San Francisco',city:'San Francisco',country:'USA'},
 {icaoCode:'KIAD',iataCode:'IAD',name:'Dulles',city:'Washington',country:'USA'},
 {icaoCode:'KDFW',iataCode:'DFW',name:'Dallas Fort Worth',city:'Dallas',country:'USA'},
 {icaoCode:'KSEA',iataCode:'SEA',name:'Seattle-Tacoma',city:'Seattle',country:'USA'},
 {icaoCode:'KBOS',iataCode:'BOS',name:'Logan',city:'Boston',country:'USA'},
 {icaoCode:'KIAH',iataCode:'IAH',name:'George Bush',city:'Houston',country:'USA'},
 {icaoCode:'KLAS',iataCode:'LAS',name:'Harry Reid',city:'Las Vegas',country:'USA'},
 {icaoCode:'KPHX',iataCode:'PHX',name:'Sky Harbor',city:'Phoenix',country:'USA'},
 {icaoCode:'KDEN',iataCode:'DEN',name:'Denver International',city:'Denver',country:'USA'},
 {icaoCode:'KCLT',iataCode:'CLT',name:'Charlotte Douglas',city:'Charlotte',country:'USA'},
 {icaoCode:'CYYZ',iataCode:'YYZ',name:'Pearson',city:'Toronto',country:'Canada'},
 {icaoCode:'CYVR',iataCode:'YVR',name:'Vancouver International',city:'Vancouver',country:'Canada'},
 {icaoCode:'CYUL',iataCode:'YUL',name:'Pierre Elliott Trudeau',city:'Montreal',country:'Canada'},
 {icaoCode:'MMMX',iataCode:'MEX',name:'Mexico City International',city:'Mexico City',country:'Mexico'},
 {icaoCode:'MMUN',iataCode:'CUN',name:'Cancun',city:'Cancun',country:'Mexico'},
 {icaoCode:'FAOR',iataCode:'JNB',name:'O R Tambo',city:'Johannesburg',country:'South Africa'},
 {icaoCode:'FACT',iataCode:'CPT',name:'Cape Town',city:'Cape Town',country:'South Africa'},
 {icaoCode:'HKJK',iataCode:'NBO',name:'Jomo Kenyatta',city:'Nairobi',country:'Kenya'},
 {icaoCode:'HAAB',iataCode:'ADD',name:'Bole',city:'Addis Ababa',country:'Ethiopia'},
 {icaoCode:'DGAA',iataCode:'ACC',name:'Kotoka',city:'Accra',country:'Ghana'},
 {icaoCode:'DNMM',iataCode:'LOS',name:'Murtala Muhammed',city:'Lagos',country:'Nigeria'},
 {icaoCode:'DAAG',iataCode:'ALG',name:'Houari Boumediene',city:'Algiers',country:'Algeria'},
 {icaoCode:'GMMN',iataCode:'CMN',name:'Mohammed V',city:'Casablanca',country:'Morocco'},
 {icaoCode:'DTTA',iataCode:'TUN',name:'Carthage',city:'Tunis',country:'Tunisia'},
 {icaoCode:'HSSS',iataCode:'KRT',name:'Khartoum',city:'Khartoum',country:'Sudan'},
 {icaoCode:'YSSY',iataCode:'SYD',name:'Kingsford Smith',city:'Sydney',country:'Australia'},
 {icaoCode:'YMML',iataCode:'MEL',name:'Tullamarine',city:'Melbourne',country:'Australia'},
 {icaoCode:'YBBN',iataCode:'BNE',name:'Brisbane',city:'Brisbane',country:'Australia'},
 {icaoCode:'YPPH',iataCode:'PER',name:'Perth',city:'Perth',country:'Australia'},
 {icaoCode:'NZAA',iataCode:'AKL',name:'Auckland',city:'Auckland',country:'New Zealand'},
];
// 0.57.0 — جهات مصدرة التوجيهات المعتمدة (بذور) — مطابقة lib/directive-authorities.ts (مضمنة هنا
// لأن migrate.mjs يعمل كـ .mjs خالص بلا مترجم TypeScript، كما في المطارات).
const DEFAULT_DIRECTIVE_AUTHORITIES=[
 'FAA','EASA','GACA (السعودية)','GCAA (الإمارات)','CARC (الأردن)','QCAA (قطر)','BCAA (البحرين)','هيئة الطيران المدني (عُمان)','DGCA (الكويت)','ECAA (مصر)','CAFAC','CAA (المملكة المتحدة)','TCCA (كندا)','CASA (أستراليا)','CAAC (الصين)','JCAB (اليابان)','ANAC (البرازيل)','DGAC (المكسيك)',
];
async function seedDefaultAirports(db,scope){
 const existing=await db.prepare("SELECT COUNT(*) as n FROM extension_items WHERE workspace_id=? AND kind='airport'").bind(scope).first();
 if(existing&&existing.n>0)return;
 const now=new Date().toISOString();
 const stmts=DEFAULT_AIRPORTS.map((ap)=>{
  const id=crypto.randomUUID();
  const data=JSON.stringify({icaoCode:ap.icaoCode,iataCode:ap.iataCode,name:ap.name,city:ap.city,country:ap.country});
  return db.prepare('INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,scope,'airport',ap.iataCode,'active',data,ap.iataCode+'-seed','system',now,now);
 });
 await db.batch(stmts);
}
async function seedDefaultDirectiveAuthorities(db,scope){
 const existing=await db.prepare("SELECT COUNT(*) as n FROM extension_items WHERE workspace_id=? AND kind='directive_authority'").bind(scope).first();
 if(existing&&existing.n>0)return;
 const now=new Date().toISOString();
 const stmts=DEFAULT_DIRECTIVE_AUTHORITIES.map((name,i)=>db.prepare('INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind('dirauth-seed-'+String(i+1).padStart(2,'0'),scope,'directive_authority',name,'active',JSON.stringify({name}),name+'-seed','system',now,now));
 await db.batch(stmts);
}
async function seedDefaultComplianceApprovalPolicies(db,scope){
 const now=new Date().toISOString();
 const defaultPolicy={reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],requireDocument:false,mode:'three_person',approvers:[]};
 for(const code of ['ad_compliance','component_compliance']){
  const existing=await db.prepare("SELECT COUNT(*) as n FROM settings_versions WHERE workspace_id=? AND kind='approval' AND code=?").bind(scope,code).first();
  if(existing&&existing.n>0)continue;
  const id='approval-seed-'+code;
  await db.prepare('INSERT OR IGNORE INTO settings_versions(id,workspace_id,kind,code,data,previous_id,created_by,created) VALUES(?,?,?,?,?,?,?,?)').bind(id,scope,'approval',code,JSON.stringify(defaultPolicy),null,'system',now).run();
 }
}
export async function migrate(db,root=process.cwd()){await db.prepare('CREATE TABLE IF NOT EXISTS _local_migrations(name TEXT PRIMARY KEY,digest TEXT NOT NULL,applied TEXT NOT NULL)').run();for(const name of (await readdir(path.join(root,'drizzle'))).filter(n=>/^\d+_.+\.sql$/.test(n)).sort()){const sql=(await readFile(path.join(root,'drizzle',name),'utf8')).replace(/\r\n?/g,'\n'),digest=createHash('sha256').update(sql).digest('hex'),prior=await db.prepare('SELECT digest FROM _local_migrations WHERE name=?').bind(name).first();if(prior){if(prior.digest!==digest)throw Error('Applied migration checksum changed: '+name);continue}const statements=sql.split('--> statement-breakpoint').map(s=>s.trim()).filter(Boolean).map(s=>db.prepare(s));statements.push(db.prepare('INSERT INTO _local_migrations(name,digest,applied) VALUES(?,?,?)').bind(name,digest,new Date().toISOString()));await db.batch(statements)}await applySqlMigrations(db,root)}
// Schema objects that are not Drizzle table changes live in db/migrations/*.sql
// (0.73.0 AD/component triggers). They are applied to new and existing databases by
// this runner and are re-created by bootstrap after a restore because the database
// file carries them. Recorded under the sql: prefix so names never collide.
export async function applySqlMigrations(db,root=process.cwd()){let names=[];try{names=(await readdir(path.join(root,'db','migrations'))).filter(n=>/^[0-9.]+_.+\.sql$/.test(n)).sort()}catch{return 0}await db.prepare('CREATE TABLE IF NOT EXISTS _local_migrations(name TEXT PRIMARY KEY,digest TEXT NOT NULL,applied TEXT NOT NULL)').run();let applied=0;for(const name of names){const key='sql:'+name,sql=(await readFile(path.join(root,'db','migrations',name),'utf8')).replace(/\r\n?/g,'\n'),digest=createHash('sha256').update(sql).digest('hex'),prior=await db.prepare('SELECT digest FROM _local_migrations WHERE name=?').bind(key).first();if(prior&&prior.digest===digest)continue;const statements=[];for(const part of sql.split(/\n\s*\n/)){for(const piece of part.split(/(?=CREATE\s+TRIGGER)/i)){const text=piece.trim();if((text.match(/create\s+trigger/gi)||[]).length===1)statements.push(db.prepare(text))}}statements.push(db.prepare('INSERT OR REPLACE INTO _local_migrations(name,digest,applied) VALUES(?,?,?)').bind(key,digest,new Date().toISOString()));await db.batch(statements);applied++}return applied}
export async function bootstrapWorkspace(db,owner){if(!owner)return false;const scope='maintenance-department',existing=await db.prepare('SELECT * FROM workspaces WHERE id=?').bind(scope).first();if(existing&&existing.owner_user_id!==owner.id)throw Error('Local owner does not match this database. Restore the matching account database; ownership will not be reassigned automatically.');const now=new Date().toISOString();await db.batch([db.prepare('INSERT OR IGNORE INTO workspaces(id,name,owner_user_id,created) VALUES(?,?,?,?)').bind(scope,'دائرة تخطيط صيانة الطائرات',owner.id,now),db.prepare("INSERT OR IGNORE INTO members(id,workspace_id,email,user_id,role,state,created,updated) VALUES('workspace-owner',?,?,?,'admin','active',?,?)").bind(scope,owner.email,owner.id,now,now)]);await seedDefaultAirports(db,scope);await seedDefaultDirectiveAuthorities(db,scope);await seedDefaultComplianceApprovalPolicies(db,scope);return true}

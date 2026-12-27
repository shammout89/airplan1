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
const MIGRATION_TABLE='CREATE TABLE IF NOT EXISTS _local_migrations(name TEXT PRIMARY KEY,digest TEXT NOT NULL,applied TEXT NOT NULL)';
const DRIZZLE_MIGRATION=/^\d+_.+\.sql$/;
const SQL_MIGRATION=/^[0-9.]+_.+\.sql$/;
const FORBIDDEN_MIGRATION_SQL=/(?:^|;)\s*(?:BEGIN(?:\s+(?:TRANSACTION|DEFERRED|IMMEDIATE|EXCLUSIVE))?\b|COMMIT\b|ROLLBACK\b|SAVEPOINT\b|RELEASE\b|VACUUM\b|ATTACH\b|DETACH\b|PRAGMA\b)/i;
function normalizeMigrationSql(sql){return sql.replace(/\r\n?/g,'\n')}
function migrationDigest(sql){return createHash('sha256').update(sql).digest('hex')}
function sqlCodeOnly(sql){
 let code='';
 for(let index=0;index<sql.length;){
  const char=sql[index],next=sql[index+1];
  if(char==='-'&&next==='-'){index+=2;while(index<sql.length&&sql[index]!=='\n')index++;code+='\n';continue}
  if(char==='/'&&next==='*'){const end=sql.indexOf('*/',index+2);if(end<0)throw Error('Unterminated block comment in migration SQL');index=end+2;code+=' ';continue}
  if(char==="'"||char==='"'||char==='`'){
   const quote=char;index++;let closed=false;
   while(index<sql.length){
    if(sql[index]===quote){
     if(sql[index+1]===quote){index+=2;continue}
     index++;closed=true;break;
    }
    index++;
   }
   if(!closed)throw Error('Unterminated quoted value in migration SQL');
   code+=quote+quote;continue;
  }
  if(char==='['){const end=sql.indexOf(']',index+1);if(end<0)throw Error('Unterminated bracket identifier in migration SQL');index=end+1;code+='[]';continue}
  code+=char;index++;
 }
 return code;
}
function validateMigrationSql(sql,name){
 const code=sqlCodeOnly(sql);
 if(!code.trim())throw Error('Migration contains no SQL statements: '+name);
 if(!code.includes(';'))throw Error('Migration contains no terminated SQL statement: '+name);
 const match=code.match(FORBIDDEN_MIGRATION_SQL);
 if(match)throw Error('Migration contains a forbidden transaction or connection statement: '+name+' ('+match[0].trim()+')');
}
function compareMigrationVersions(left,right){
 const length=Math.max(left.length,right.length);
 for(let index=0;index<length;index++){const difference=(left[index]||0)-(right[index]||0);if(difference)return difference}
 return 0;
}
async function readDrizzleMigrations(root){
 const directory=path.join(root,'drizzle'),files=(await readdir(directory)).filter(name=>DRIZZLE_MIGRATION.test(name)),seen=new Map(),entries=[];
 for(const name of files){
  const number=Number(name.match(/^(\d+)_/)[1]);
  if(seen.has(number))throw Error('Duplicate Drizzle migration number: '+seen.get(number)+' and '+name);
  seen.set(number,name);
  const sql=normalizeMigrationSql(await readFile(path.join(directory,name),'utf8'));
  entries.push({key:name,name,source:'drizzle',number,sql,digest:migrationDigest(sql)});
 }
 entries.sort((left,right)=>left.number-right.number||left.name.localeCompare(right.name));
 return entries;
}
async function readSqlMigrations(root){
 const directory=path.join(root,'db','migrations');
 let files=[];
 try{files=(await readdir(directory)).filter(name=>SQL_MIGRATION.test(name))}catch(error){if(error.code==='ENOENT')return [];throw error}
 const manifestFile=path.join(directory,'manifest.json');
 let manifestText;
 try{manifestText=await readFile(manifestFile,'utf8')}catch(error){
  if(error.code==='ENOENT'){
   if(files.length)throw Error('SQL migration manifest missing: db/migrations/manifest.json');
   return [];
  }
  throw error;
 }
 let manifest;
 try{manifest=JSON.parse(manifestText)}catch{throw Error('SQL migration manifest is not valid JSON')}
 if(!manifest||manifest.schemaVersion!==1||!Array.isArray(manifest.files))throw Error('SQL migration manifest needs schemaVersion 1 and a files array');
 const listed=new Set(),entries=[];let previous=null;
 for(const name of manifest.files){
  if(typeof name!=='string'||name!==path.basename(name)||!SQL_MIGRATION.test(name))throw Error('Invalid SQL migration manifest entry: '+String(name));
  if(listed.has(name))throw Error('Duplicate SQL migration manifest entry: '+name);
  listed.add(name);
  const version=name.match(/^[0-9.]+/)[0].split('.').map(Number);
  if(previous&&compareMigrationVersions(version,previous)<=0)throw Error('SQL migrations must be listed in increasing version order: '+name);
  previous=version;
  let sql;
  try{sql=await readFile(path.join(directory,name),'utf8')}catch(error){if(error.code==='ENOENT')throw Error('SQL migration listed in manifest is missing: '+name);throw error}
  sql=normalizeMigrationSql(sql);
  entries.push({key:'sql:'+name,name,source:'sql',sql,digest:migrationDigest(sql)});
 }
 for(const file of files)if(!listed.has(file))throw Error('SQL migration is not listed in db/migrations/manifest.json: '+file);
 return entries;
}
async function readMigrationPlan(root){
 const entries=[...await readDrizzleMigrations(root),...await readSqlMigrations(root)];
 for(const entry of entries)validateMigrationSql(entry.sql,entry.key);
 return entries;
}
async function migrationLedger(db){
 await db.prepare(MIGRATION_TABLE).run();
 const rows=(await db.prepare('SELECT name,digest FROM _local_migrations').all()).results;
 return new Map(rows.map(row=>[row.name,row.digest]));
}
function verifyMigrationPlan(entries,ledger){
 const known=new Map(entries.map(entry=>[entry.key,entry]));
 for(const [key,digest] of ledger){
  const entry=known.get(key);
  if(!entry)throw Error('Applied migration is not present in this release: '+key);
  if(entry.digest!==digest)throw Error('Applied migration checksum changed: '+key);
 }
 for(const source of ['drizzle','sql']){
  let pending=false;
  for(const entry of entries.filter(item=>item.source===source)){
   if(ledger.has(entry.key)){if(pending)throw Error('Applied migration order gap: '+entry.key)}
   else pending=true;
  }
 }
}
async function runPendingMigrations(db,entries,ledger,source){
 let applied=0;
 for(const entry of entries){
  if(source&&entry.source!==source)continue;
  if(ledger.has(entry.key))continue;
  await db.transaction(async transaction=>{
   await transaction.exec(entry.sql);
   await transaction.prepare('INSERT INTO _local_migrations(name,digest,applied) VALUES(?,?,?)').bind(entry.key,entry.digest,new Date().toISOString()).run();
  });
  applied++;
 }
 return applied;
}
export async function migrate(db,root=process.cwd()){
 const entries=await readMigrationPlan(root),ledger=await migrationLedger(db);
 verifyMigrationPlan(entries,ledger);
 return runPendingMigrations(db,entries,ledger);
}
// Schema objects that are not Drizzle table changes live in db/migrations/*.sql
// (0.73.0 AD/component triggers). They are applied to new and existing databases by
// this runner and are re-created by bootstrap after a restore because the database
// file carries them. Recorded under the sql: prefix so names never collide.
export async function applySqlMigrations(db,root=process.cwd()){
 const entries=await readMigrationPlan(root),ledger=await migrationLedger(db);
 verifyMigrationPlan(entries,ledger);
 return runPendingMigrations(db,entries,ledger,'sql');
}
export async function bootstrapWorkspace(db,owner){if(!owner)return false;const scope='maintenance-department',existing=await db.prepare('SELECT * FROM workspaces WHERE id=?').bind(scope).first();if(existing&&existing.owner_user_id!==owner.id)throw Error('Local owner does not match this database. Restore the matching account database; ownership will not be reassigned automatically.');const now=new Date().toISOString();await db.batch([db.prepare('INSERT OR IGNORE INTO workspaces(id,name,owner_user_id,created) VALUES(?,?,?,?)').bind(scope,'دائرة تخطيط صيانة الطائرات',owner.id,now),db.prepare("INSERT OR IGNORE INTO members(id,workspace_id,email,user_id,role,state,created,updated) VALUES('workspace-owner',?,?,?,'admin','active',?,?)").bind(scope,owner.email,owner.id,now,now)]);await seedDefaultAirports(db,scope);await seedDefaultDirectiveAuthorities(db,scope);await seedDefaultComplianceApprovalPolicies(db,scope);return true}

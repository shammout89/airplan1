// Default airport seed data — ~90 major international airports covering all regions.
// Seeded automatically on workspace creation via bootstrapWorkspace().
// Users can add/delete airports from Settings ← المطارات after seeding.

export interface SeedAirport{icaoCode:string;iataCode:string;name:string;city:string;country:string}

export const DEFAULT_AIRPORTS:SeedAirport[]=[
 // ─── Middle East ───────────────────────────────────────────────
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
 // ─── Europe ────────────────────────────────────────────────────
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
 // ─── Asia ──────────────────────────────────────────────────────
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
 // ─── North America ─────────────────────────────────────────────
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
 // ─── Africa ────────────────────────────────────────────────────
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
 // ─── Oceania ───────────────────────────────────────────────────
 {icaoCode:'YSSY',iataCode:'SYD',name:'Kingsford Smith',city:'Sydney',country:'Australia'},
 {icaoCode:'YMML',iataCode:'MEL',name:'Tullamarine',city:'Melbourne',country:'Australia'},
 {icaoCode:'YBBN',iataCode:'BNE',name:'Brisbane',city:'Brisbane',country:'Australia'},
 {icaoCode:'YPPH',iataCode:'PER',name:'Perth',city:'Perth',country:'Australia'},
 {icaoCode:'NZAA',iataCode:'AKL',name:'Auckland',city:'Auckland',country:'New Zealand'},
];

/** Seed default airports into extension_items if none exist yet. Idempotent. */
export async function seedDefaultAirports(db:any,scope:string){
 const existing=await db.prepare("SELECT COUNT(*) as n FROM extension_items WHERE workspace_id=? AND kind='airport'").bind(scope).first();
 if(existing&&existing.n>0)return; // Already has airports — don't re-seed
 const now=new Date().toISOString();
 const stmts=DEFAULT_AIRPORTS.map((ap)=>{
  const id=crypto.randomUUID();
  const data=JSON.stringify({icaoCode:ap.icaoCode,iataCode:ap.iataCode,name:ap.name,city:ap.city,country:ap.country});
  return db.prepare('INSERT OR IGNORE INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(id,scope,'airport',ap.iataCode,'active',data,ap.iataCode+'-seed','system',now,now);
 });
 await db.batch(stmts);
}

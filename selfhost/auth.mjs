import {MFAStore} from './mfa.mjs';
import {randomBytes,randomUUID,createHash,scrypt as scryptCallback,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
const scrypt=promisify(scryptCallback),hash=value=>createHash('sha256').update(value).digest('hex');
export const localRoles=['admin','planner','reviewer','approver','viewer'];
export const roleLabels={admin:'مدير النظام',planner:'مخطط',reviewer:'مراجع',approver:'معتمد',viewer:'مشاهد'};
export function emailAddress(value){const email=String(value||'').trim().toLowerCase();if(email.length>200||!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)||/[\x00-\x20<>"'\\]/.test(email))throw Error('أدخل بريدًا إلكترونيًا صالحًا');return email}
export function passwordPolicy(value){if(typeof value!=='string'||value.length<12||value.length>128)throw Error('كلمة المرور مطلوبة بطول 12 إلى 128 حرفًا');return value}
async function encodePassword(password){passwordPolicy(password);const salt=randomBytes(16),key=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});return salt.toString('hex')+':'+Buffer.from(key).toString('hex')}
async function verifyPassword(password,encoded){const [salt,key]=String(encoded||'00'.repeat(16)+':'+ '00'.repeat(64)).split(':');if(!/^[a-f0-9]{32}$/.test(salt)||!/^[a-f0-9]{128}$/.test(key))return false;const derived=await scrypt(String(password||'').slice(0,128),Buffer.from(salt,'hex'),64,{N:32768,r:8,p:1,maxmem:64*1024*1024});return timingSafeEqual(Buffer.from(derived),Buffer.from(key,'hex'))}
// Every read and write below goes through the asynchronous database facade, so
// the same module can later run on a driver that is not node:sqlite. Because a
// facade call is a Promise, no predicate here may be left unawaited: an
// unawaited `if (!user.enabled)` would evaluate a Promise and read as true.
// The only direct sqlite access left is the schema bootstrap in the
// constructor, which cannot await.
export class LocalAuth{
 constructor(db,options={}){this.db=db;this.mfa=new MFAStore(db,options);this.sql=db.sqlite;this.sql.exec(`
 CREATE TABLE IF NOT EXISTS _local_users(id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,name TEXT NOT NULL,password TEXT,enabled INTEGER NOT NULL DEFAULT 1,created TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_auth_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL,created INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_enrollment(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL,expires INTEGER NOT NULL,created_by TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_login_limits(key TEXT PRIMARY KEY,failures INTEGER NOT NULL,window_start INTEGER NOT NULL,blocked_until INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS _local_auth_audit(id TEXT PRIMARY KEY,actor TEXT NOT NULL,action TEXT NOT NULL,target TEXT NOT NULL,created TEXT NOT NULL);`);this.pendingLogins=new Map()}
 #first(sql,...args){return this.db.prepare(sql).bind(...args).first()}
 async #all(sql,...args){return (await this.db.prepare(sql).bind(...args).all()).results}
 #run(sql,...args){return this.db.prepare(sql).bind(...args).run()}
 async transaction(fn){return this.db.transaction(async()=>await fn())}
 async audit(actor,action,target){await this.#run('INSERT INTO _local_auth_audit VALUES(?,?,?,?,?)',randomUUID(),actor,action,target,new Date().toISOString())}
 async owner(){const id=await this.#first("SELECT value FROM _local_auth_meta WHERE key='owner_id'").then(row=>row?.value);return id?await this.user(id):null}
 async user(id){const row=await this.#first('SELECT id,email,name,enabled,created FROM _local_users WHERE id=?',id);return row?{...row}:null}
 async initializeOwner(email,name,password){email=emailAddress(email);name=String(name||'مدير النظام').trim().slice(0,100);const encoded=await encodePassword(password);return this.transaction(async()=>{if(await this.owner())throw Error('تمت تهيئة المدير مسبقًا؛ لن تُستبدل الملكية');const id='local:'+randomUUID(),created=new Date().toISOString();await this.#run('INSERT INTO _local_users(id,email,name,password,created) VALUES(?,?,?,?,?)',id,email,name,encoded,created);await this.#run("INSERT INTO _local_auth_meta VALUES('owner_id',?)",id);await this.audit(id,'initialize-owner',id);return await this.user(id)})}
 async membership(id){const exists=await this.#first("SELECT 1 FROM sqlite_master WHERE type='table' AND name='members'");if(!exists)return null;const row=await this.#first("SELECT * FROM members WHERE workspace_id='maintenance-department' AND user_id=?",id);return row??undefined}
 async blocked(email,ip){const now=Date.now();for(const key of ['email:'+email+'|'+ip,'ip:'+ip]){const row=await this.#first('SELECT blocked_until FROM _local_login_limits WHERE key=?',hash(key));if((row?.blocked_until||0)>now)return true}return false}
 async failure(email,ip){const now=Date.now();for(const [key,maximum] of [['email:'+email+'|'+ip,10],['ip:'+ip,100]]){const id=hash(key),old=await this.#first('SELECT * FROM _local_login_limits WHERE key=?',id),within=old&&now-old.window_start<15*60*1000,failures=within?old.failures+1:1,start=within?old.window_start:now;await this.#run('INSERT INTO _local_login_limits VALUES(?,?,?,?) ON CONFLICT(key) DO UPDATE SET failures=excluded.failures,window_start=excluded.window_start,blocked_until=excluded.blocked_until',id,failures,start,failures>=maximum?now+15*60*1000:0)}}
 // Two-step sign-in. The password step never creates a session for an account
 // that enrolled a second factor: it only issues a short-lived pending token.
 async loginStart(email,password,ip){
  email=emailAddress(email);if(await this.blocked(email,ip))throw Error('محاولات كثيرة؛ أعد المحاولة بعد 15 دقيقة');
  const user=await this.#first('SELECT * FROM _local_users WHERE email=?',email),correct=await verifyPassword(password,user?.password),member=user?await this.membership(user.id):null;
  if(!user||!user.password||!correct||!user.enabled||member?.state!=='active'){await this.failure(email,ip);return null}
  if((await this.mfa.state(user.id)).enabled){
   // The pending step lives only in this process: no schema change, no stored
   // secret, and a restart simply sends the user back to the password screen.
   const token=randomBytes(32).toString('hex'),now=Date.now();this.#prunePending(now);
   for(const [key,value] of this.pendingLogins)if(value.userId===user.id)this.pendingLogins.delete(key);
   if(this.pendingLogins.size>=1000){const oldest=[...this.pendingLogins].sort((a,b)=>a[1].expires-b[1].expires)[0];if(oldest)this.pendingLogins.delete(oldest[0])}
   this.pendingLogins.set(hash(token),{userId:user.id,expires:now+5*60*1000});
   return {pending:token,user:{id:user.id,email:user.email,name:user.name},requiresMFA:true,expiresAt:new Date(now+5*60*1000).toISOString()};
  }
  const result=await this.transaction(async()=>{const latest=await this.#first('SELECT password,enabled FROM _local_users WHERE id=?',user.id);if(latest?.password!==user.password||!latest.enabled||(await this.membership(user.id))?.state!=='active'||(await this.mfa.state(user.id)).enabled)return null;return this.#signIn(user,'login',email,ip)});
  if(!result)await this.failure(email,ip);return result;
 }
 #prunePending(now){for(const [key,value] of this.pendingLogins)if(value.expires<=now)this.pendingLogins.delete(key)}
 async pendingLogin(token){if(!/^[a-f0-9]{64}$/.test(String(token||'')))return null;this.#prunePending(Date.now());const entry=this.pendingLogins.get(hash(token));if(!entry)return null;const user=await this.user(entry.userId);return user?.enabled&&(await this.membership(user.id))?.state==='active'?{user,expiresAt:new Date(entry.expires).toISOString()}:null}
 async loginOTP(token,otp,ip){
  const pending=await this.pendingLogin(token);if(!pending)return null;
  if(await this.blocked(pending.user.email,ip))throw Error('محاولات كثيرة؛ أعد المحاولة بعد 15 دقيقة');
  const result=await this.transaction(async()=>{const latest=await this.#first('SELECT enabled FROM _local_users WHERE id=?',pending.user.id);if(!latest?.enabled||(await this.membership(pending.user.id))?.state!=='active'||!(await this.mfa.consume(pending.user.id,otp)))return null;this.pendingLogins.delete(hash(token));return this.#signIn(pending.user,'login',pending.user.email,ip)});
  if(!result)await this.failure(pending.user.email,ip);return result;
 }
 async #signIn(user,action,email,ip){const token=randomBytes(32).toString('hex'),now=Date.now();await this.#run('DELETE FROM _local_sessions WHERE expires<=?',now);await this.#run('INSERT INTO _local_sessions VALUES(?,?,?,?)',hash(token),user.id,now+8*60*60*1000,now);await this.#run('DELETE FROM _local_login_limits WHERE key=?',hash('email:'+email+'|'+ip));await this.audit(user.id,action,user.id);return {token,user:await this.user(user.id),needsMFASetup:await this.requiresMFA(user.id)&&!(await this.mfa.state(user.id)).enabled}}
 // Kept for callers that already hold the second factor in the same call.
 async login(email,password,ip,otp=''){
  const started=await this.loginStart(email,password,ip);
  if(!started)return null;
  if(!started.pending)return started;
  if(!otp){await this.failure(started.user.email,ip);return null}
  return this.loginOTP(started.pending,otp,ip);
 }
 async mfaRoles(){return JSON.parse(await this.#first("SELECT value FROM _local_auth_meta WHERE key='mfa_required_roles'").then(row=>row?.value||'[]'))}
 async requiresMFA(userId){return (await this.mfaRoles()).includes((await this.membership(userId))?.role)}
 async setMFAPolicy(actor,roles){await this.requireOwner(actor);if(!Array.isArray(roles)||roles.some(r=>!localRoles.includes(r))||new Set(roles).size!==roles.length)throw Error('أدوار سياسة المصادقة غير صالحة');if(roles.includes((await this.membership(actor.id))?.role)&&!(await this.mfa.state(actor.id)).enabled)throw Error('فعّل المصادقة الإضافية لحسابك قبل إلزام دوره');await this.transaction(async()=>{await this.#run("INSERT INTO _local_auth_meta VALUES('mfa_required_roles',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",JSON.stringify(roles));await this.audit(actor.id,'mfa-policy',roles.join(','))})}
 async mfaAttempt(userId,purpose,fn){const key='mfa:'+userId;if(await this.blocked(key,purpose))throw Error('محاولات كثيرة؛ أعد المحاولة بعد 15 دقيقة');try{return await fn()}catch(e){await this.failure(key,purpose);throw e}}
 async beginMFA(user,password){const encoded=await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password);if(await this.blocked('mfa:'+user.id,'begin'))throw Error('محاولات كثيرة؛ أعد المحاولة لاحقًا');if(!await verifyPassword(password,encoded)){await this.failure('mfa:'+user.id,'begin');throw Error('كلمة المرور الحالية غير صحيحة')}return this.transaction(async()=>{if(await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password)!==encoded)throw Error('تغيرت كلمة المرور');const result=await this.mfa.begin(user);await this.audit(user.id,'mfa-enrollment-started',user.id);return result})}
 async enableMFA(user,otp){return this.mfaAttempt(user.id,'enable',async()=>this.transaction(async()=>{const result=await this.mfa.enable(user.id,otp);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',user.id);await this.audit(user.id,'mfa-enabled',user.id);return result}))}
 async rotateMFARecovery(user,password,otp){if(await this.blocked('mfa:'+user.id,'recovery'))throw Error('محاولات كثيرة؛ أعد المحاولة لاحقًا');const encoded=await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password);if(!await verifyPassword(password,encoded)){await this.failure('mfa:'+user.id,'recovery');throw Error('كلمة المرور الحالية غير صحيحة')}return this.mfaAttempt(user.id,'recovery',async()=>this.transaction(async()=>{if(await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password)!==encoded)throw Error('تغيرت كلمة المرور');const codes=await this.mfa.rotateRecovery(user.id,otp);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',user.id);await this.audit(user.id,'mfa-recovery-codes-rotated',user.id);return codes}))}
 async disableMFA(user,password,otp){if(await this.blocked('mfa:'+user.id,'disable'))throw Error('محاولات كثيرة؛ أعد المحاولة لاحقًا');if(await this.requiresMFA(user.id))throw Error('سياسة دورك تلزم المصادقة الإضافية');const encoded=await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password);if(!await verifyPassword(password,encoded)){await this.failure('mfa:'+user.id,'disable');throw Error('كلمة المرور الحالية غير صحيحة')}return this.mfaAttempt(user.id,'disable',async()=>this.transaction(async()=>{if(await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password)!==encoded||!(await this.mfa.consume(user.id,otp)))throw Error('إثبات المصادقة غير صحيح أو مستخدم');this.mfa.remove(user.id);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',user.id);await this.audit(user.id,'mfa-disabled',user.id)}))}
 async proveMFA(user,password,otp){if(await this.blocked('mfa:'+user.id,'sensitive'))throw Error('محاولات كثيرة؛ أعد المحاولة لاحقًا');const encoded=await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password);if(!await verifyPassword(password,encoded)){await this.failure('mfa:'+user.id,'sensitive');throw Error('كلمة المرور الحالية غير صحيحة')}return this.mfaAttempt(user.id,'sensitive',async()=>this.transaction(async()=>{if(await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password)!==encoded||!(await this.mfa.consume(user.id,otp)))throw Error('رمز المصادقة غير صحيح أو مستخدم');return true}))}
 async resetMFAFromConsole(userId){if(!await this.user(userId))throw Error('المستخدم غير موجود');await this.transaction(async()=>{await this.mfa.remove(userId);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',userId);await this.audit(userId,'console-mfa-recovery',userId)})}

 async session(cookie=''){const values=cookie.split(';').map(v=>v.trim()).filter(v=>v.startsWith('aeroplan_session='));if(values.length!==1)return null;const token=values[0].slice('aeroplan_session='.length);if(!/^[a-f0-9]{64}$/.test(token))return null;const row=await this.#first('SELECT user_id FROM _local_sessions WHERE token_hash=? AND expires>?',hash(token),Date.now()),user=row?await this.user(row.user_id):null;return user?.enabled&&(await this.membership(user.id))?.state==='active'?{user,tokenHash:hash(token),scope:hash('aeroplan-public-session-v1:'+hash(token))}:null}
 async logout(tokenHash){await this.transaction(async()=>{const prior=await this.#first('SELECT user_id FROM _local_sessions WHERE token_hash=?',tokenHash);await this.#run('DELETE FROM _local_sessions WHERE token_hash=?',tokenHash);if(prior)await this.audit(prior.user_id,'logout-current-session',prior.user_id)})}
 async logoutAll(userId){await this.transaction(async()=>{await this.#run('DELETE FROM _local_sessions WHERE user_id=?',userId);await this.audit(userId,'logout-all-sessions',userId)})}
 async requireOwner(actor){if(!actor||actor.id!==(await this.owner())?.id)throw Error('إدارة الحسابات المحلية متاحة لمالك المساحة فقط')}
 async invite(actor,email,name,role,state='active'){return this.#createLocalAccount(actor,email,name,role,null,state)}
 async createAccount(actor,email,name,role,password,state='active'){
  await this.requireOwner(actor);
  const encoded=await encodePassword(password);
  return this.#createLocalAccount(actor,email,name,role,encoded,state);
 }
 async #createLocalAccount(actor,email,name,role,encoded,state){
  await this.requireOwner(actor);email=emailAddress(email);name=String(name||email).trim().slice(0,100);
  if(!localRoles.includes(role))throw Error('دور غير صالح');
  if(!['active','disabled'].includes(state))throw Error('حالة غير صالحة');
  return this.transaction(async()=>{
   if(await this.#first('SELECT id FROM _local_users WHERE email=?',email))throw Error('الحساب موجود؛ استخدم إعادة ضبط كلمة المرور');
   const prior=await this.#first("SELECT * FROM members WHERE workspace_id='maintenance-department' AND email=?",email);
   if(prior?.user_id)throw Error('العضوية مرتبطة بهوية أخرى؛ لن يُعاد ربطها تلقائيًا');
   const id='local:'+randomUUID(),created=new Date().toISOString();
   await this.#run('INSERT INTO _local_users(id,email,name,password,created) VALUES(?,?,?,?,?)',id,email,name,encoded,created);
   if(prior)await this.#run('UPDATE members SET user_id=?,role=?,state=?,updated=? WHERE id=?',id,role,state,created,prior.id);
   else await this.#run("INSERT INTO members VALUES(?,'maintenance-department',?,?,?,?,?,?)",randomUUID(),email,id,role,state,created,created);
   const result={user:await this.user(id)};
   if(!encoded){
    result.token=randomBytes(32).toString('hex');
    await this.#run('INSERT INTO _local_enrollment VALUES(?,?,?,?)',hash(result.token),id,Date.now()+24*60*60*1000,actor.id);
   }
   await this.audit(actor.id,encoded?'create-local-account':'invite-local-account',id);
   return result;
  });
 }
 async resetEnrollment(actor,id){await this.requireOwner(actor);if(id===actor.id)throw Error('غيّر كلمة مرورك من صفحة حسابي');const user=await this.user(id);if(!user)throw Error('الحساب غير موجود');return this.transaction(async()=>{const token=randomBytes(32).toString('hex');await this.#run('UPDATE _local_users SET password=NULL WHERE id=?',id);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',id);await this.#run('DELETE FROM _local_enrollment WHERE user_id=?',id);await this.#run('INSERT INTO _local_enrollment VALUES(?,?,?,?)',hash(token),id,Date.now()+24*60*60*1000,actor.id);await this.audit(actor.id,'reset-local-account',id);return {token,user}})}
 async activate(token,password){if(!/^[a-f0-9]{64}$/.test(token||''))throw Error('رمز تفعيل غير صالح أو منتهي');const encoded=await encodePassword(password);return this.transaction(async()=>{const enrollment=await this.#first('SELECT * FROM _local_enrollment WHERE token_hash=? AND expires>?',hash(token),Date.now());if(!enrollment)throw Error('رمز تفعيل غير صالح أو منتهي');await this.#run('UPDATE _local_users SET password=? WHERE id=?',encoded,enrollment.user_id);await this.#run('DELETE FROM _local_enrollment WHERE user_id=?',enrollment.user_id);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',enrollment.user_id);await this.audit(enrollment.user_id,'activate-local-account',enrollment.user_id);return await this.user(enrollment.user_id)})}
 async changePassword(user,oldPassword,newPassword){const encoded=await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password);if(!await verifyPassword(oldPassword,encoded))throw Error('كلمة المرور الحالية غير صحيحة');const next=await encodePassword(newPassword);await this.transaction(async()=>{if(await this.#first('SELECT password FROM _local_users WHERE id=?',user.id).then(row=>row?.password)!==encoded)throw Error('تغيرت كلمة المرور أثناء الطلب؛ أعد تسجيل الدخول');await this.#run('UPDATE _local_users SET password=? WHERE id=?',next,user.id);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',user.id);await this.audit(user.id,'change-password',user.id)})}
 async recoverOwner(password){const owner=await this.owner();if(!owner)throw Error('لا يوجد مدير مهيأ');const encoded=await encodePassword(password);await this.transaction(async()=>{await this.#run('UPDATE _local_users SET password=?,enabled=1 WHERE id=?',encoded,owner.id);await this.#run('DELETE FROM _local_sessions WHERE user_id=?',owner.id);const now=new Date().toISOString();await this.#run("INSERT OR IGNORE INTO members(id,workspace_id,email,user_id,role,state,created,updated) VALUES('workspace-owner','maintenance-department',?,?,?,'admin','active',?,?)",owner.email,owner.id,now,now);await this.audit(owner.id,'console-owner-password-recovery',owner.id)})}
 async requireManager(actor){const user=actor&&await this.user(actor.id),member=user&&await this.membership(user.id);if(!user?.enabled||member?.state!=='active'||(user.id!==(await this.owner())?.id&&member.role!=='admin'))throw Error('إدارة المستخدمين تتطلب صلاحية إدارة الفريق')}
 async directory(actor){
  await this.requireManager(actor);
  const accounts=await this.#all("SELECT m.id,u.id AS accountId,u.id AS userId,u.email,u.name,u.enabled,u.password IS NOT NULL AS enrolled,m.role,m.state,m.updated FROM _local_users u LEFT JOIN members m ON m.user_id=u.id AND m.workspace_id='maintenance-department' ORDER BY u.created");
  const pending=await this.#all("SELECT m.id,NULL AS accountId,m.user_id AS userId,m.email,m.email AS name,NULL AS enabled,0 AS enrolled,m.role,m.state,m.updated FROM members m LEFT JOIN _local_users u ON u.id=m.user_id WHERE m.workspace_id='maintenance-department' AND u.id IS NULL ORDER BY m.created");
  return [...accounts,...pending].map(row=>({...row,role:row.role||'viewer',state:row.id?row.state:'disabled'}));
 }
 async updateAccount(actor,{id,accountId,role,state}){
  await this.requireManager(actor);
  if(!localRoles.includes(role)||!['active','disabled'].includes(state))throw Error('دور أو حالة غير صحيحة');
  return this.transaction(async()=>{
   const member=id?await this.#first("SELECT * FROM members WHERE id=? AND workspace_id='maintenance-department'",id):null;
   if(id&&!member)throw Error('المستخدم غير موجود');
   if(member&&accountId&&member.user_id!==accountId)throw Error('هوية الحساب لا تطابق العضوية');
   const user=await this.user(member?.user_id||accountId);
   if(!user)throw Error('استكمل إنشاء حساب الدخول لهذا المستخدم أولًا');
   if(user.id===(await this.owner())?.id)throw Error('صلاحيات المالك محمية ولا يمكن تعطيله أو تغيير دوره');
   const now=new Date().toISOString();
   if(member)await this.#run('UPDATE members SET role=?,state=?,updated=? WHERE id=?',role,state,now,member.id);
   else{
    if(await this.#first("SELECT id FROM members WHERE workspace_id='maintenance-department' AND (user_id=? OR email=?)",user.id,user.email))throw Error('العضوية موجودة؛ حدّث قائمة المستخدمين');
    await this.#run("INSERT INTO members VALUES(?,'maintenance-department',?,?,?,?,?,?)",randomUUID(),user.email,user.id,role,state,now,now);
   }
   await this.#run('UPDATE _local_users SET enabled=? WHERE id=?',state==='active'?1:0,user.id);
   if(state==='disabled')await this.#run('DELETE FROM _local_sessions WHERE user_id=?',user.id);
   await this.#run('INSERT INTO audit(id,owner,action,created) VALUES(?,?,?,?)',randomUUID(),'maintenance-department',`${actor.email} — تحديث مستخدم: ${user.email} / ${role} / ${state}`,now);
   await this.audit(actor.id,'update-local-account',user.id);
   return await this.user(user.id);
  });
 }
 async accounts(actor){await this.requireOwner(actor);return (await this.#all("SELECT u.id,u.email,u.name,u.password IS NOT NULL AS enrolled,u.enabled,m.role,m.state FROM _local_users u LEFT JOIN members m ON m.user_id=u.id AND m.workspace_id='maintenance-department' ORDER BY u.created")).map(r=>({...r}))}

 // ---- externally provisioned identities (SSO / SCIM) ----
 // These methods are only called by trusted server code after a signed identity
 // assertion or an owner-issued SCIM token has been verified. They never accept
 // a role or state that the browser chose.
 async externalFind(email){email=emailAddress(email);return await this.#first('SELECT id,email,name,enabled,created FROM _local_users WHERE email=?',email)||null}
 async externalProvision({email,name,role,source='sso'}){
  email=emailAddress(email);name=String(name||email).trim().slice(0,100)||email;
  if(!localRoles.includes(role))throw Error('دور غير صالح');
  return this.transaction(async()=>{
   if(await this.#first('SELECT id FROM _local_users WHERE email=?',email))throw Error('الحساب موجود مسبقًا؛ أعد ربطه من إعدادات المستخدمين');
   const prior=await this.#first("SELECT * FROM members WHERE workspace_id='maintenance-department' AND email=?",email);
   if(prior?.user_id)throw Error('العضوية مرتبطة بهوية أخرى؛ لن يُعاد ربطها تلقائيًا');
   const id='local:'+randomUUID(),created=new Date().toISOString();
   await this.#run('INSERT INTO _local_users(id,email,name,password,enabled,created) VALUES(?,?,?,NULL,1,?)',id,email,name,created);
   if(prior)await this.#run('UPDATE members SET user_id=?,role=?,state=?,updated=? WHERE id=?',id,role,'active',created,prior.id);
   else await this.#run("INSERT INTO members VALUES(?,'maintenance-department',?,?,?,?,?,?)",randomUUID(),email,id,role,'active',created,created);
   await this.audit('system:'+source,source+'-provision',id);
   return await this.user(id);
  });
 }
 async externalRename(id,name){
  name=String(name||'').trim().slice(0,100);if(!name)throw Error('اسم المستخدم مطلوب');
  return this.transaction(async()=>{const user=await this.user(id);if(!user)throw Error('الحساب غير موجود');await this.#run('UPDATE _local_users SET name=? WHERE id=?',name,id);await this.audit('system:scim','scim-rename',id);return await this.user(id)});
 }
 async externalSetRole(id,role){
  if(!localRoles.includes(role))throw Error('دور غير صالح');
  return this.transaction(async()=>{
   const user=await this.user(id);if(!user)throw Error('الحساب غير موجود');
   if(user.id===(await this.owner())?.id)throw Error('صلاحيات المالك محمية ولا يمكن تغيير دوره');
   const member=await this.membership(id);if(!member)throw Error('العضوية غير موجودة');
   await this.#run('UPDATE members SET role=?,updated=? WHERE id=?',role,new Date().toISOString(),member.id);
   await this.audit('system:scim','scim-role',id);
   return await this.user(id);
  });
 }
 async externalSetState(id,active){
  return this.transaction(async()=>{
   const user=await this.user(id);if(!user)throw Error('الحساب غير موجود');
   if(user.id===(await this.owner())?.id)throw Error('صلاحيات المالك محمية ولا يمكن تعطيله');
   const member=await this.membership(id);if(!member)throw Error('العضوية غير موجودة');
   const now=new Date().toISOString();
   await this.#run('UPDATE _local_users SET enabled=? WHERE id=?',active?1:0,id);
   await this.#run('UPDATE members SET state=?,updated=? WHERE id=?',active?'active':'disabled',now,member.id);
   if(!active)await this.#run('DELETE FROM _local_sessions WHERE user_id=?',id);
   await this.audit('system:scim',active?'scim-enable':'scim-disable',id);
   return await this.user(id);
  });
 }
 // A signed single sign-on identity still passes the local account gates.
 // A locally enrolled second factor is never bypassed: such accounts must use
 // the local password flow (see docs/ENTERPRISE_0_51_0_AR.md).
 async issueSession(userId){
  const user=await this.user(userId),member=await this.membership(userId);
  if(!user?.enabled||member?.state!=='active')throw Error('الحساب غير مفعّل أو العضوية معطلة');
  if((await this.mfa.state(userId)).enabled)throw Error('هذا الحساب محمي بمصادقة إضافية محلية؛ استخدم الدخول المحلي');
  return this.transaction(async()=>{
   const token=randomBytes(32).toString('hex'),now=Date.now();
   await this.#run('DELETE FROM _local_sessions WHERE expires<=?',now);
   await this.#run('INSERT INTO _local_sessions VALUES(?,?,?,?)',hash(token),user.id,now+8*60*60*1000,now);
   await this.audit(user.id,'sso-login',user.id);
   return {token,user:await this.user(user.id),needsMFASetup:await this.requiresMFA(user.id)};
  });
 }
}

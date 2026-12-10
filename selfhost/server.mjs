import {AuditIntegrity} from './audit-integrity.mjs';
import http from 'node:http';
import {NativeServices} from './services.mjs';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {FullBackupManager} from './backup-manager.mjs';
import {SELFHOST_VERSION} from './release.mjs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {startProdServer} from 'vinext/server/prod-server';
import {ensureInstallationId,localRuntime} from './runtime.mjs';
import {migrate,bootstrapWorkspace} from './migrate.mjs';
import {LocalAuth,localRoles,roleLabels} from './auth.mjs';
import {SSOStore} from './sso.mjs';
import {SCIMService,SCHEMAS,CONTENT as SCIM_CONTENT} from './scim.mjs';
import {enrollmentMarkup,confirmEnrollmentForm} from './mfa-enrollment.mjs';
import {ApiRateLimiter,RATE_LIMIT_MESSAGE,isRateLimitedPath,rateLimitSettings,requestIdentity} from '../lib/api-rate-limit.mjs';

const labels={admin:'مدير النظام',planner:'مخطط',reviewer:'مراجع',approver:'معتمد',viewer:'مشاهد'};
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const input=(name,label,type='text',extra='')=>`<label>${label}<input name="${name}" type="${type}" required ${extra}></label>`;
const password=(name,label,autocomplete='new-password')=>input(name,label,'password',`minlength="12" maxlength="128" autocomplete="${autocomplete}"`);
const button=label=>`<button type="submit">${label}</button>`;
const otp=(required=true)=>`<label>رمز تطبيق المصادقة أو رمز الاسترداد<input name="otp" type="text" autocomplete="one-time-code" maxlength="80" ${required?'required':''}></label>`;
async function mfaPage(auth,user,{setup,error}={}){
 const state=await auth.mfa.state(user.id),owner=(await auth.owner())?.id===user.id,requiredRoles=await auth.mfaRoles();
 const begin=`<form method="post" action="/auth/mfa/begin">${password('current','كلمة المرور الحالية','current-password')}${button(state.pending?'بدء ربط جديد واستبدال المفتاح السابق':'بدء ربط تطبيق المصادقة')}</form>`;
 let body;
 if(setup)body=enrollmentMarkup(setup);
 else if(state.enabled)body=`<p>رموز الاسترداد المتبقية: ${state.recoveryRemaining}</p><form method="post" action="/auth/mfa/recovery">${password('current','كلمة المرور الحالية','current-password')}${otp()}${button('استبدال رموز الاسترداد وإنهاء الجلسات')}</form>${(await auth.requiresMFA(user.id))?'<p>سياسة دورك تلزم المصادقة الإضافية.</p>':`<form method="post" action="/auth/mfa/disable">${password('current','كلمة المرور الحالية','current-password')}${otp()}${button('تعطيل المصادقة وإنهاء الجلسات')}</form>`}`;
 else if(state.pending)body=`<p>طلب الربط الحالي ما زال صالحًا. أدخل رمز الحساب الذي أضفته إلى تطبيق المصادقة؛ لم يتغيّر المفتاح بسبب المحاولة المرفوضة.</p>${confirmEnrollmentForm()}<details class="mfa-manual"><summary>مسح رمز QR جديد بدل الطلب الحالي</summary><p>بدء ربط جديد يستبدل المفتاح السابق. بعده امسح رمز QR الجديد في التطبيق.</p>${begin}</details>`;
 else body=begin;
 return page('المصادقة الإضافية',`<nav><a href="/auth/account">حسابي</a><a href="/">النظام</a></nav><section><h2>${state.enabled?'مفعلة':'ربط تطبيق مصادقة'}</h2><p>رمز متغير كل 30 ثانية. الرمز المقبول يستخدم مرة واحدة. احفظ رموز الاسترداد في مكان آمن منفصل.</p>${body}</section>${owner&&state.enabled?`<section><h2>سياسة المصادقة لأدوار الفريق</h2><form method="post" action="/auth/mfa/policy">${localRoles.map(role=>`<label><span>${escape(labels[role])}</span><input type="checkbox" name="role_${role}" value="1" ${requiredRoles.includes(role)?'checked':''}></label>`).join('')}${password('current','كلمة المرور الحالية','current-password')}${otp()}${button('حفظ سياسة الأدوار')}</form></section>`:''}`,error||'',true);
}
function page(title,content,error='',authenticated=false,lang='ar',bare=false){
  const htmlLang=lang==='en'?'en':'ar';const htmlDir=lang==='en'?'ltr':'rtl';return `<!doctype html><html lang="${htmlLang}" dir="${htmlDir}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)} · AeroPlan</title><style>
  *{box-sizing:border-box}body{margin:0;background:#f3f6fa;color:#15253d;font:16px/1.8 system-ui,sans-serif}main{max-width:920px;margin:5vh auto;padding:28px}.brand{font-size:26px;font-weight:800;color:#12584b}h1{font-size:25px;margin:8px 0 20px}h2{font-size:19px}section{background:white;border:1px solid #dce5eb;border-radius:16px;padding:24px;margin:18px 0}form{display:grid;gap:15px;max-width:490px}label{display:grid;gap:5px;font-weight:600}input,select,button{font:inherit;border:1px solid #bccbd6;border-radius:8px;padding:10px;min-width:0}input{direction:ltr;text-align:start;width:100%}input[name=name]{direction:rtl}button{background:#12584b;color:white;border:0;cursor:pointer}a{color:#126655}nav{display:flex;gap:20px;flex-wrap:wrap}.auth-actions{display:flex;gap:12px;flex-wrap:wrap}summary{cursor:pointer;font-weight:700}.muted{color:#5c6b7e;font-size:14px}.error{background:#fff0ef;color:#9c2b20;padding:12px;border-radius:8px}.success{background:#edf9f2;border:1px solid #b5deca;padding:16px;border-radius:10px;overflow-wrap:anywhere}.link{direction:ltr;text-align:left;display:block;word-break:break-all}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:right;border-bottom:1px solid #e0e8ee;padding:10px}td form{display:block}td button{padding:6px 10px;font-size:13px}.table{overflow:auto}@media(max-width:600px){main{padding:16px;margin:0}section{padding:18px}}.mfa-scan{margin:20px 0;text-align:center;max-width:340px}.mfa-qr{display:block;width:320px;max-width:100%;height:auto;background:white;margin:0 auto}.mfa-scan figcaption{font-size:14px;color:#5c6b7e;margin:10px 0}.mfa-manual{margin:20px 0;padding:14px;border:1px solid #dce5eb;border-radius:10px}.mfa-manual strong{overflow-wrap:anywhere}:focus-visible{outline:3px solid #3187cc;outline-offset:3px}
  .auth-shell{display:grid;gap:16px;max-width:460px;margin:0 auto}.auth-lang{text-align:end}.auth-lang select{width:auto;min-width:120px}.auth-card{background:#fff;border:1px solid #dce5eb;border-radius:18px;padding:32px;box-shadow:0 12px 36px rgba(18,88,75,.08)}.auth-brand{text-align:center;margin-bottom:8px}.brand-mark{font-size:28px;font-weight:800;color:#12584b;letter-spacing:.02em}.auth-subtitle{margin:4px 0 0;color:#5c6b7e;font-size:14px}.auth-card h2{margin:18px 0 6px;font-size:22px}.auth-lead{margin:0 0 18px}.auth-form{gap:14px}.password-field{position:relative}.password-field label{display:grid;gap:5px;font-weight:600}.password-toggle{position:absolute;inset-inline-end:8px;bottom:8px;background:transparent;border:0;color:#126655;cursor:pointer;font-size:13px;padding:4px 6px}.auth-divider{display:flex;align-items:center;gap:12px;margin:18px 0;color:#5c6b7e;font-size:13px}.auth-divider::before,.auth-divider::after{content:'';flex:1;height:1px;background:#dce5eb}.auth-sso{display:inline-block;padding:10px 14px;border:1px solid #12584b;border-radius:8px;color:#12584b;text-decoration:none;font-weight:600}.auth-sso:hover{background:#edf9f2}.auth-note{margin-top:18px;font-size:13px}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}.auth-page{min-height:100vh;margin:-5vh -28px;display:grid;grid-template-columns:1.05fr 1fr;background:#f3f6fa}.auth-bg{background:linear-gradient(135deg,#0f3d35 0%,#12584b 55%,#1f7a66 100%);position:relative;overflow:hidden}.auth-bg::before{content:'';position:absolute;inset:-20%;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.12),transparent 50%),radial-gradient(circle at 70% 70%,rgba(255,255,255,.08),transparent 45%)}.auth-wrap{display:flex;align-items:center;justify-content:center;padding:40px 24px}.auth-wrap.narrow{grid-column:1/-1}.auth-side{display:flex;align-items:center;padding:60px 48px;color:#fff;background:linear-gradient(135deg,#0f3d35 0%,#12584b 55%,#1f7a66 100%);position:relative;overflow:hidden}.auth-side-inner{max-width:460px;position:relative;z-index:1}.auth-side::before{content:"";position:absolute;inset:-20%;background:radial-gradient(circle at 30% 30%,rgba(255,255,255,.12),transparent 50%),radial-gradient(circle at 70% 70%,rgba(255,255,255,.08),transparent 45%)}.auth-side .brand-mark.big{font-size:40px;color:#fff}.auth-side-title{font-size:30px;line-height:1.3;margin:18px 0 12px;color:#fff}.auth-side-text{font-size:16px;opacity:.9;margin:0 0 24px}.auth-features{list-style:none;padding:0;margin:0;display:grid;gap:10px}.auth-features li{padding-inline-start:22px;position:relative;opacity:.9}.auth-features li::before{content:'✓';position:absolute;inset-inline-start:0;color:#7fd6b8;font-weight:700}.auth-card-wrap{display:flex;align-items:center;justify-content:center;padding:40px 24px}.auth-card{background:#fff;border:1px solid #dce5eb;border-radius:20px;padding:36px 32px;box-shadow:0 20px 60px rgba(18,88,75,.12);width:100%;max-width:440px}.auth-card-head{text-align:center;margin-bottom:8px}.auth-card-head .brand-mark{display:inline-block;margin-bottom:6px}.auth-card-head h2{margin:8px 0 4px}.auth-lang{position:absolute;top:16px;inset-inline-end:16px}.auth-page{position:relative}.auth-page .auth-lang{position:static;display:flex;justify-content:flex-end;margin-bottom:8px}.auth-footer{margin-top:20px;font-size:12px;text-align:center}.auth-link{color:#126655;font-weight:600;text-decoration:none}.auth-link:hover{text-decoration:underline}.ltr{direction:ltr;display:inline-block}@media(max-width:900px){.auth-page{grid-template-columns:1fr}.auth-side{display:none}}@media(max-width:600px){.auth-card{padding:28px 22px;border-radius:16px}.auth-wrap{padding:24px 16px}}</style><main>${bare?``:`<div class="brand" dir="ltr">AeroPlan</div><h1>${escape(title)}</h1>`}${error?`<p class="error" role="alert">${escape(error)}</p>`:``}${content}${bare?``:`<p class="muted">AeroPlan ${SELFHOST_VERSION}</p>`}</main>${authenticated?'<script type="module" src="/auth/session-page.js"></script>':''}<script>try{localStorage.setItem('aeroplan.lang','${lang}')}catch{}</script></html>`;
}
// Step one asks for the two values every account has. A second-factor field is
// never rendered here: only accounts that enrolled a code see step two.
const loginPage=(error,ssoEnabled,email='',lang='ar')=>{const isEn=lang==='en';const t=(ar,en)=>isEn?en:ar;return page(t('تسجيل الدخول','Sign in'),`<div class="auth-page"><div class="auth-side"><div class="auth-side-inner"><span class="brand-mark big" dir="ltr">AeroPlan</span><h1 class="auth-side-title">${t('نظام تخطيط صيانة الطائرات','Aircraft maintenance planning')}</h1><p class="auth-side-text">${t('أدر الأسطول والمهام والشهادات والموارد من مكان واحد — بتحكم صلاحيات وتدقيق كامل.','Manage fleet, tasks, certificates and resources in one place — with full access control and audit.')}</p><ul class="auth-features"><li>${t('RBAC: مالك، مراجع، معتمد، مشاهد','RBAC: owner, reviewer, approver, viewer')}</li><li>${t('تدقيق ونسخ احتياطي محلي','Local audit and backup')}</li><li>${t('دعم عربي/إنجليزي وRTL/LTR','Arabic/English with RTL/LTR')}</li></ul></div></div><div class="auth-card-wrap"><section class="auth-card"><div class="auth-card-head"><div class="auth-lang"><form method="get" action="/auth/login"><label for="auth-lang" class="sr-only">${t('اللغة','Language')}</label><select id="auth-lang" name="lang" onchange="this.form.submit()"><option value="ar" ${lang==='ar'?'selected':''}>العربية</option><option value="en" ${lang==='en'?'selected':''}>English</option></select></form></div><span class="brand-mark" dir="ltr">AeroPlan</span><h2>${t('تسجيل الدخول','Sign in')}</h2><p class="muted auth-lead">${t('أدخل بيانات حسابك للوصول إلى مساحة العمل.','Enter your account details to access the workspace.')}</p></div><form method="post" action="/auth/login" class="auth-form"><input type="hidden" name="lang" value="${lang}">${input('email',t('اسم المستخدم (البريد الإلكتروني)','Username (email)'),'email',`maxlength="200" autocomplete="username" value="${escape(email)}" autofocus`)}<div class="password-field"><label>${t('الرقم السري','Password')}<input id="password" name="password" type="password" minlength="12" maxlength="128" autocomplete="current-password" required aria-label="${t('الرقم السري','Password')}"></label><button type="button" class="password-toggle" data-target="password" aria-controls="password" aria-label="${t('إظهار كلمة المرور','Show password')}">${t('إظهار','Show')}</button></div>${button(t('متابعة','Continue'))}</form>${ssoEnabled?`<div class="auth-divider"><span>${t('أو','or')}</span></div><p class="auth-actions"><a class="auth-sso" href="/auth/sso/start">${t('الدخول الموحد للمؤسسة (SSO)','Enterprise SSO (SSO)')}</a></p>`:''}<p class="muted auth-note">${t('إن كان حسابك مربوطًا برمز دخول إضافي فستظهر لك خطوة ثانية لإدخاله. يُنشئ مالك المساحة حسابات الدخول من الإعدادات ← المستخدمون والصلاحيات.','If your account has an extra sign-in code, a second step will ask for it. The workspace owner creates accounts from Settings → Users & Permissions.')}</p><p class="muted auth-footer">AeroPlan · ${t('النسخة المحلية','Local version')} ${SELFHOST_VERSION}</p></section></div><script>(function(){var btn=document.querySelector('.password-toggle');if(!btn)return;btn.addEventListener('click',function(){var inp=document.querySelector('input[name="password"]');if(!inp)return;var show=inp.type==='password';inp.type=show?'text':'password';btn.textContent=show?${JSON.stringify(t('إخفاء','Hide'))}:${JSON.stringify(t('إظهار','Show'))};btn.setAttribute('aria-label',show?${JSON.stringify(t('إخفاء كلمة المرور','Hide password'))}:${JSON.stringify(t('إظهار كلمة المرور','Show password'))});btn.setAttribute('aria-pressed',show?'true':'false');});})();</script>`,error,false,lang,true);};
const loginCodePage=(email,error)=>page('رمز الدخول',`<div class="auth-page"><div class="auth-side"><div class="auth-side-inner"><span class="brand-mark big" dir="ltr">AeroPlan</span><h1 class="auth-side-title">رمز الدخول</h1><p class="auth-side-text">خطوة ثانية للحسابات المحمية برمز دخول إضافي.</p></div></div><div class="auth-card-wrap"><section class="auth-card"><div class="auth-card-head"><span class="brand-mark" dir="ltr">AeroPlan</span><h2>رمز الدخول</h2><p class="muted auth-lead">الحساب <span dir="ltr" class="ltr">${escape(email)}</span> محمي برمز دخول إضافي.</p></div><form method="post" action="/auth/login/code" class="auth-form"><input type="hidden" name="email" value="${escape(email)}"><label>رمز الدخول<input name="otp" type="text" autocomplete="one-time-code" maxlength="80" required autofocus inputmode="numeric" aria-label="رمز الدخول"></label>${button('تأكيد الدخول')}</form><p class="muted auth-note">الرمز صالح لاستخدام واحد. إن لم يظهر لديك رمز فتوقف عن المحاولة وتواصل مع مالك المساحة.</p><p class="auth-actions"><a class="auth-link" href="/auth/login">العودة إلى اسم المستخدم والرقم السري</a></p><p class="muted auth-footer">AeroPlan · ${SELFHOST_VERSION}</p></section></div></div>`,error,false,'ar',true);
const activatePage=(token,error)=>page('تفعيل الحساب',`<section><p>اختر كلمة مرور لحسابك. رابط التفعيل صالح لمرة واحدة ولمدة 24 ساعة.</p><form method="post" action="/auth/activate"><input type="hidden" name="token" value="${escape(token)}">${password('password','كلمة المرور')}${password('confirm','تأكيد كلمة المرور')}${button('تفعيل الحساب')}</form></section><a href="/auth/login">العودة لتسجيل الدخول</a>`,error);
const accountPage=(user,isOwner,error)=>page('حسابي',`
<nav><a href="/">العودة للنظام</a><a href="/auth/mfa">المصادقة الإضافية</a>${isOwner?'<a href="/?settings=team">المستخدمون والصلاحيات</a><a href="/auth/audit">فحص التدقيق الموقع</a>':''}</nav>
<section><h2>بيانات الحساب</h2><p>${escape(user.name)} · <span dir="ltr">${escape(user.email)}</span></p></section>
<section><h2>الجلسات</h2><p class="muted">الخروج العادي ينهي الجلسة الحالية في تبويبات هذا المتصفح. خيار جميع الأجهزة ينهي كل جلسات حسابك، ويتطلب تسجيل الدخول مجددًا.</p><div class="auth-actions">
<form method="post" action="/auth/logout" data-auth-action="logout">${button('تسجيل الخروج')}</form>
<form method="post" action="/auth/logout-all" data-auth-action="logout-all">${button('تسجيل الخروج من جميع الأجهزة')}</form>
</div></section>
<section><details${error?' open':''}><summary>تغيير كلمة المرور</summary><p class="muted">اختياري. حفظ كلمة مرور جديدة ينهي جميع جلسات حسابك.</p><form method="post" action="/auth/password" data-auth-action="password">${password('current','كلمة المرور الحالية','current-password')}${password('password','كلمة المرور الجديدة')}${password('confirm','تأكيد كلمة المرور الجديدة')}${button('حفظ كلمة المرور وإنهاء جميع الجلسات')}</form></details></section>`,error,true);
function ssoPage({config,tokens,callbackURL,error,message,issued}){
 const secrets=tokens.map(t=>`<tr><td>${escape(t.name)}</td><td dir="ltr">${escape(t.created.slice(0,10))}</td><td dir="ltr">${escape((t.last_used||'—').slice(0,19).replace('T',' '))}</td><td>${t.revoked?'ملغى':'نشط'}</td><td>${t.revoked?'':`<form method="post" action="/auth/sso/scim-token/revoke"><input type="hidden" name="id" value="${escape(t.id)}">${button('إلغاء')}</form>`}</td></tr>`).join('');
 return page('الدخول الموحّد وتزويد المستخدمين',`
<nav><a href="/auth/account">حسابي</a><a href="/">النظام</a><a href="/?settings=team">المستخدمون والصلاحيات</a></nav>
${message?`<p class="success" role="status">${escape(message)}</p>`:''}
${issued?`<section><h2>رمز تزويد SCIM الجديد</h2><p>يظهر هذا الرمز مرة واحدة. استخدمه في مزود الهوية كـ Bearer token، وخزّنه في مخزن أسرار المزود.</p><pre class="link" dir="ltr">${escape(issued)}</pre></section>`:''}
<section><h2>الدخول الموحّد (OpenID Connect)</h2>
<p class="muted">يُقبل فقط رمز هوية موقّع من مزود الهوية. يتم إنشاء العضو تلقائيًا عند أول دخول ناجح ضمن النطاقات المسموحة. لا يلغي هذا الإعداد الدخول المحلي.</p>
<p>عنوان الاستدعاء المُسجل في مزود الهوية:</p><p class="link" dir="ltr">${escape(callbackURL)}</p>
<form method="post" action="/auth/sso/config">
<label><span>تفعيل الدخول الموحّد</span><input type="checkbox" name="enabled" value="1" ${config.enabled?'checked':''}></label>
<label>مُصدر الهوية (Issuer)<input name="issuer" dir="ltr" maxlength="300" value="${escape(config.issuer)}" placeholder="https://idp.example.com"></label>
<label>معرّف العميل (Client ID)<input name="clientId" dir="ltr" maxlength="200" value="${escape(config.clientId)}"></label>
<label>سر العميل (Client secret)<input name="clientSecret" type="password" dir="ltr" maxlength="400" autocomplete="new-password" placeholder="${config.hasSecret?'محفوظ ومشفّر — اتركه فارغًا للإبقاء':'مطلوب للتفعيل'}"></label>
<label>الدور الافتراضي للأعضاء الجدد<select name="defaultRole">${localRoles.map(role=>`<option value="${role}" ${config.defaultRole===role?'selected':''}>${escape(roleLabels[role]||role)}</option>`).join('')}</select></label>
<label>نطاقات البريد المسموحة (مفصولة بفواصل؛ فارغة = كل النطاقات)<input name="domains" dir="ltr" maxlength="600" value="${escape(config.domains.join(', '))}"></label>
<label>خريطة مجموعات المزود إلى الأدوار (JSON)<textarea name="roleMap" rows="4" dir="ltr" maxlength="4000" style="font-family:monospace">${escape(JSON.stringify(config.roleMap))}</textarea></label>
${button('حفظ إعداد الدخول الموحّد')}
</form>
<p class="muted">ملاحظة: بروتوكول SAML غير مُفعّل في هذه النسخة (انظر docs/ENTERPRISE_0_51_0_AR.md). الحسابات التي فعّلت مصادقة إضافية محلية تستخدم الدخول المحلي.</p>
</section>
<section><h2>تزويد المستخدمين SCIM 2.0</h2>
<p>عناوين SCIM: <span dir="ltr">/scim/v2/Users</span> و<span dir="ltr">/scim/v2/Groups</span> و<span dir="ltr">/scim/v2/ServiceProviderConfig</span>. المجموعات عرض افتراضي لأدوار المساحة؛ الدور يُضبط على المستخدم.</p>
<form method="post" action="/auth/sso/scim-token"><label>اسم الرمز<input name="name" required maxlength="100" placeholder="Okta production"></label>${button('إصدار رمز تزويد')}</form>
<div class="table"><table><thead><tr><th>الاسم</th><th>أُنشئ</th><th>آخر استخدام</th><th>الحالة</th><th></th></tr></thead><tbody>${secrets||'<tr><td colspan="5">لا رموز تزويد.</td></tr>'}</tbody></table></div>
</section>`,error||'',true);
}
async function formData(req){
  if(!String(req.headers['content-type']||'').startsWith('application/x-www-form-urlencoded'))throw Error('نوع طلب غير صالح');
  const parts=[];let size=0;
  for await(const part of req){size+=part.length;if(size>16384)throw Error('الطلب أكبر من الحد المسموح');parts.push(part)}
  const form=new URLSearchParams(Buffer.concat(parts).toString('utf8'));
  if([...form.keys()].some(k=>form.getAll(k).length!==1))throw Error('قيم مكررة غير مسموحة');
  return Object.fromEntries(form);
}
const DOCUMENT_CSP="default-src 'none'; script-src 'self' 'unsafe-inline'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self'; worker-src 'self' blob:; manifest-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'";
function headers(res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-AeroPlan-Release',SELFHOST_VERSION);
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=()');
  // Hand-written pages override this with their stricter default-src 'none' policy.
  res.setHeader('Content-Security-Policy',DOCUMENT_CSP);
  // Native form POSTs use Origin: null under no-referrer. Keep same-origin
  // form origins intact without sending referrers to other sites.
  res.setHeader('Referrer-Policy','same-origin');
}
function html(res,status,body){res.writeHead(status,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"});res.end(body)}
function json(res,status,value){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(value))}
function redirect(res,to){res.writeHead(303,{Location:to});res.end()}
function matchingPasswords(form){if(form.password!==form.confirm)throw Error('كلمتا المرور غير متطابقتين');return form.password}

export async function startServer(options={}){
  process.umask(0o077);
  // Forwarded headers are never a source of identity, URL, or TLS trust.
  process.env.VINEXT_TRUST_PROXY='false';
  const runtime=options.runtime||localRuntime(),{db}=runtime;
  runtime.serviceToken=randomBytes(32).toString('base64url');
  const build=JSON.parse(await readFile(path.resolve(options.outDir||'dist-node','build-fingerprint.json'),'utf8'));if(!/^[a-f0-9]{64}$/.test(build.fingerprint))throw Error('Invalid build provenance; rebuild the application');runtime.buildFingerprint=build.fingerprint;
  await migrate(db,options.root||process.cwd());
  const backups=await new FullBackupManager(runtime,options.backup||{}).initialize();
  const auth=new LocalAuth(db);runtime.auth=auth;
  await bootstrapWorkspace(db,(await auth.owner()));const auditIntegrity=db.auditIntegrity||new AuditIntegrity(db,{initialize:true});
  // Page count/size are SQLite pragmas reported by the owner metrics endpoint. They go
  // through the async facade like every other read so no synchronous handle leaks here;
  // PostgreSQL replaces this measurement with pg_database_size() in Stage B/C.
  const databaseBytes=async()=>{const pageCount=(await db.prepare('PRAGMA page_count').first()).page_count,pageSize=(await db.prepare('PRAGMA page_size').first()).page_size;return Number(pageCount)*Number(pageSize)};
  await ensureInstallationId();
  const publicURL=new URL(options.publicURL||process.env.PUBLIC_URL||'http://localhost:8080');
  if(!['http:','https:'].includes(publicURL.protocol)||publicURL.pathname!=='/'||publicURL.search||publicURL.hash||publicURL.username||publicURL.password)throw Error('PUBLIC_URL must be an http(s) origin without a path or credentials');
  runtime.publicOrigin=publicURL.origin;
  const sso=new SSOStore(db,{dataDir:options.dataDir||runtime.directory||'data'});await sso.init();sso.publicOrigin=publicURL.origin;
  const scim=new SCIMService(db,{auth});
  const cookie=token=>`aeroplan_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${token?28800:0}${publicURL.protocol==='https:'?'; Secure':''}`;
  const pendingCookie=token=>`aeroplan_login=${token}; HttpOnly; SameSite=Strict; Path=/auth; Max-Age=${token?300:0}${publicURL.protocol==='https:'?'; Secure':''}`;
  const jarCookie=(req,name)=>{const found=String(req.headers.cookie||'').split(';').map(value=>value.trim()).filter(value=>value.startsWith(name+'='));return found.length===1?found[0].slice(name.length+1):''};
  const wantsJSON=req=>String(req.headers.accept||'').includes('application/json');
  const finishLogout=(req,res,session,all)=>{
    res.setHeader('Set-Cookie',cookie(''));
    if(wantsJSON(req))json(res,200,{ok:true,event:{type:'session-ended',userId:session.user.id,sessionId:session.scope,all,eventId:randomUUID(),at:Date.now()}});
    else redirect(res,'/auth/login');
  };
  const sessionAssets=new Map(await Promise.all([
    ['/auth/session-sync.js','./session-sync.mjs'],
    ['/auth/session-page.js','./session-page.mjs'],
  ].map(async([url,file])=>[url,await readFile(new URL(file,import.meta.url),'utf8')])));
  // Reuse Vinext's production request listener, then close its temporary loopback socket.
  // Only the authenticated gateway below remains listening; there is no bypass port.
  const native=await startProdServer({port:0,host:'127.0.0.1',outDir:path.resolve(options.outDir||'dist-node'),silent:true});
  const listeners=native.server.listeners('request');
  await new Promise((resolve,reject)=>native.server.close(e=>e?reject(e):resolve()));
  if(listeners.length!==1)throw Error('Unsupported Vinext production request listener');
  const framework=listeners[0];let expensive=0;
  const apiLimiter=new ApiRateLimiter(rateLimitSettings(process.env));
  runtime.withPasswordOperation=async operation=>{if(expensive>=2)throw Object.assign(Error('الخادم مشغول؛ أعد المحاولة'),{status:429});expensive++;try{return await operation()}finally{expensive--}};
  const metrics={startedAt:new Date().toISOString(),requests:0,active:0,errors:0,statuses:{},durations:[]};let services;
  const sameSecret=(a,b)=>{const x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};
  const serviceRequest=async body=>{const control=await db.prepare("SELECT epoch FROM recovery_control WHERE workspace_id='maintenance-department'").first(),payload=Buffer.from(JSON.stringify(body));return await new Promise((resolve,reject)=>{const r=http.request({host:'127.0.0.1',port:server.address().port,path:'/api/system-service',method:'POST',headers:{Host:publicURL.host,Origin:publicURL.origin,Authorization:'Bearer '+runtime.serviceToken,'Content-Type':'application/json','Content-Length':payload.length,'X-AeroPlan-Epoch':control?.epoch||'initial'}},res=>{const parts=[];let size=0;res.on('data',chunk=>{size+=chunk.length;if(size>8*1024*1024){res.destroy(Error('Service response too large'));return}parts.push(chunk)});res.on('error',reject);res.on('end',()=>{try{const j=JSON.parse(Buffer.concat(parts).toString('utf8'));if(res.statusCode!==200)throw Error(j.error||'Service request failed');resolve(j)}catch(e){reject(e)}})});r.setTimeout(120000,()=>r.destroy(Error('Service request timeout')));r.on('error',reject);r.end(payload)})};
  const server=http.createServer(async(req,res)=>{
    headers(res);
    if(publicURL.protocol==='https:')res.setHeader('Strict-Transport-Security','max-age=31536000');
    const started=performance.now();const incomingId=String(req.headers['x-request-id']||''),requestId=/^[A-Za-z0-9._-]{8,64}$/.test(incomingId)?incomingId:randomUUID();res.setHeader('X-Request-Id',requestId);req.headers['x-request-id']=requestId;metrics.requests++;metrics.active++;res.once('finish',()=>{const ms=performance.now()-started;metrics.active--;metrics.statuses[res.statusCode]=(metrics.statuses[res.statusCode]||0)+1;if(res.statusCode>=500)metrics.errors++;metrics.durations.push(ms);if(metrics.durations.length>512)metrics.durations.shift();if(options.requestLogging!==false&&process.env.AEROPLAN_REQUEST_LOG==='true'){const route=String(req.url||'').split('?')[0];console.log(JSON.stringify({event:'request',requestId,method:req.method,route:route.startsWith('/api/')?route:'/auth-or-page',status:res.statusCode,durationMs:Math.round(ms)}))}});
    try{
      const requestHost=String(req.headers.host||'').toLowerCase();const publicHost=publicURL.host.toLowerCase();let hostAllowed=requestHost===publicHost;if(!hostAllowed){const remote=req.socket.remoteAddress;const isLoopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(remote);if(isLoopback){const splitHost=value=>{const i=value.lastIndexOf(':');if(i<0)return [value,''];const port=value.slice(i+1);if(!/^\d+$/.test(port))return [value,''];return [value.slice(0,i),port]};const [requestName,requestPort]=splitHost(requestHost);const [publicName,publicPort]=splitHost(publicHost);const loopbackNames=new Set(['localhost','127.0.0.1','::1','[::1]']);if(requestPort&&requestPort===publicPort&&loopbackNames.has(requestName)&&loopbackNames.has(publicName))hostAllowed=true}}if(!hostAllowed){json(res,421,{error:'عنوان الخادم لا يطابق PUBLIC_URL'});return}
      const url=new URL(req.url,publicURL);
      if(url.origin!==publicURL.origin){json(res,400,{error:'عنوان طلب غير صالح'});return}
      const read=['GET','HEAD'].includes(req.method);
      // The OOOI push route is a machine endpoint: it authenticates with its own bearer
      // credential, so it is exempt from the browser session and CSRF-origin gate.
      const machineRoute=url.pathname==='/api/ingest/oooi';
      const scimRoute=url.pathname.startsWith('/scim/v2/');
      if(!read&&!machineRoute&&!scimRoute&&req.headers.origin!==publicURL.origin){json(res,403,{error:'مصدر الطلب غير مسموح'});return}
      if(Number(req.headers['content-length']||0)>12*1024*1024){json(res,413,{error:'الطلب أكبر من الحد المسموح'});return}
      if(url.pathname==='/healthz'&&read){
        await db.prepare('SELECT 1').first();json(res,(await auth.owner())?200:503,{status:(await auth.owner())?'ok':'initialization_required',version:SELFHOST_VERSION,buildFingerprint:runtime.buildFingerprint,backups:backups.health()});return;
      }
      if(url.pathname==='/readyz'&&read){let ready=true;try{await db.prepare('SELECT 1').first();const mode=(await db.prepare("SELECT mode FROM recovery_control WHERE workspace_id='maintenance-department'").first())?.mode;if(mode&&mode!=='open'||auditIntegrity.lastError)ready=false}catch{ready=false}json(res,ready&&(await auth.owner())?200:503,{status:ready&&(await auth.owner())?'ready':'not_ready',version:SELFHOST_VERSION});return}
      if(url.pathname==='/api/system-service'){
        const loopback=['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
        if(!loopback||req.method!=='POST'||!sameSecret(req.headers.authorization,'Bearer '+runtime.serviceToken)){json(res,404,{error:'المسار غير موجود'});return}
        for(const name of Object.keys(req.headers))if(name.startsWith('oai-')||name.startsWith('x-oai-')||name.startsWith('x-forwarded-')||name==='forwarded'||name.startsWith('x-vinext-'))delete req.headers[name];
        req.headers.origin='http://'+publicURL.host;framework.call(native.server,req,res);return;
      }
      // Global API budget, applied before authentication so a login-less flood is
      // bounded too. Pages, assets, health checks and the loopback service channel
      // keep their own gates (see lib/api-rate-limit.mjs).
      if(isRateLimitedPath(url.pathname)){
        const verdict=apiLimiter.check(requestIdentity(req,req.socket.remoteAddress));
        res.setHeader('X-RateLimit-Limit',String(verdict.limit));
        res.setHeader('X-RateLimit-Remaining',String(verdict.remaining));
        res.setHeader('X-RateLimit-Reset',new Date(verdict.resetAt).toISOString());
        if(!verdict.allowed){res.setHeader('Retry-After',String(verdict.retryAfter));json(res,429,{error:RATE_LIMIT_MESSAGE,requestId});return}
      }
      if(read&&sessionAssets.has(url.pathname)){res.writeHead(200,{'Content-Type':'application/javascript; charset=utf-8'});res.end(sessionAssets.get(url.pathname));return}
      if(!(await auth.owner())){html(res,503,page('تهيئة المدير مطلوبة','<section><p>شغّل الأمر التالي من طرفية الخادم لإنشاء المدير وتفعيل عضويته، ثم حدّث هذه الصفحة:</p><pre dir="ltr">docker compose run --rm app node selfhost/admin.mjs init</pre></section>'));return}
      if(scimRoute){
        if(!['GET','POST','PUT','PATCH','DELETE'].includes(req.method)){json(res,405,{schemas:[SCHEMAS.error],detail:'الطريقة غير مسموحة',status:'405'});return}
        let body;if(!read){let text='';for await(const chunk of req){text+=chunk.toString();if(Buffer.byteLength(text)>65536){json(res,413,{schemas:[SCHEMAS.error],detail:'الطلب أكبر من الحد المسموح',status:'413'});return}}if(text.trim()){try{body=JSON.parse(text)}catch{json(res,400,{schemas:[SCHEMAS.error],detail:'JSON غير صالح',scimType:'invalidSyntax',status:'400'});return}}}
        try{const result=await scim.handle({method:req.method,pathname:url.pathname,query:Object.fromEntries(url.searchParams),body,authorization:req.headers.authorization});res.writeHead(result.status||200,{'Content-Type':SCIM_CONTENT});res.end(result.status===204?'':JSON.stringify(result.body));}catch(e){json(res,e.status||400,{schemas:[SCHEMAS.error],detail:String(e.message).slice(0,300),status:String(e.status||400),...(e.scimType?{scimType:e.scimType}:{})})}return;
      }
      const session=(await auth.session(req.headers.cookie)),user=session?.user;if(user&&(await auth.requiresMFA(user.id))&&!(await auth.mfa.state(user.id)).enabled&&!url.pathname.startsWith('/auth/')){if(url.pathname.startsWith('/api/'))json(res,403,{error:'دورك يتطلب تفعيل المصادقة الإضافية',setupURL:'/auth/mfa'});else redirect(res,'/auth/mfa');return}
      if(url.pathname==='/api/local-audit'){if(!user||user.id!==(await auth.owner()).id){json(res,user?403:401,{error:'فحص وتصدير التدقيق متاحان للمالك'});return}if(!read){json(res,405,{error:'الفحص يتطلب GET'});return}try{if(url.searchParams.get('format')==='export'){res.setHeader('Content-Disposition','attachment; filename=\"AeroPlan-signed-audit.json\"');json(res,200,auditIntegrity.export())}else json(res,200,auditIntegrity.verify())}catch(e){json(res,409,{valid:false,error:e.message})}return}
      if(url.pathname==='/api/local-services'||url.pathname==='/api/local-metrics'){
        if(!user){json(res,401,{error:'يلزم تسجيل الدخول'});return}if(user.id!==(await auth.owner()).id){json(res,403,{error:'إدارة التشغيل متاحة للمالك فقط'});return}
        if(url.pathname==='/api/local-metrics'){if(!read){json(res,405,{error:'طريقة غير مسموحة'});return}const values=[...metrics.durations].sort((a,b)=>a-b),p=q=>values[Math.min(values.length-1,Math.floor(values.length*q))]||0;json(res,200,{version:SELFHOST_VERSION,startedAt:metrics.startedAt,requests:metrics.requests,active:metrics.active,errors:metrics.errors,statuses:metrics.statuses,latencyMs:{p50:Math.round(p(.5)),p95:Math.round(p(.95)),sampleCount:values.length},memory:{rssBytes:process.memoryUsage().rss,heapUsedBytes:process.memoryUsage().heapUsed},database:{bytes:await databaseBytes()},backups:backups.health(),services:services.status().configured});return}
        if(read){try{const offset=Math.max(0,Math.min(100000,Number(url.searchParams.get('offset'))||0));json(res,200,{...services.status(),journal:await serviceRequest({action:'status',offset,limit:100})})}catch(e){json(res,503,{error:'تعذر قراءة حالة الخدمات المحلية: '+String(e.message).slice(0,200)})}return}
        if(req.method!=='POST'){json(res,405,{error:'طريقة غير مسموحة'});return}
        try{let text='';for await(const chunk of req){text+=chunk.toString();if(Buffer.byteLength(text)>32768)throw Error('الطلب كبير')}const b=JSON.parse(text);let result;if(b.action==='configure')result=await services.configure(b.policy,user.id);else if(b.action==='reload')result=await services.reload();else if(b.action==='resume')result=await services.resume(b.reason,user.id);else result=await services.execute(b.action,{...b,actor:user.id,to:user.email});json(res,200,{result});}catch(e){json(res,409,{error:e.message})}return;
      }
      if(url.pathname==='/api/local-backups/health'){if(!user){json(res,401,{error:'يلزم تسجيل الدخول'});return}if(!read){json(res,405,{error:'طريقة غير مسموحة'});return}json(res,200,backups.health());return}
      if(url.pathname==='/api/local-backups'){
        if(!user){json(res,401,{error:'يلزم تسجيل الدخول'});return}if(user.id!==(await auth.owner()).id){json(res,403,{error:'إدارة النسخ الكاملة متاحة للمالك فقط'});return}
        if(read){json(res,200,await backups.status());return}if(req.method!=='POST'){json(res,405,{error:'طريقة غير مسموحة'});return}
        try{let text='';for await(const chunk of req){text+=chunk.toString();if(Buffer.byteLength(text)>8192)throw Error('الطلب كبير')}const b=JSON.parse(text);if(b.action==='configure')json(res,200,await backups.configure(b.policy));else if(b.action==='cancel')json(res,200,backups.cancel());else json(res,202,await backups.run(b.action,b.archiveName,user.id));}catch(e){json(res,409,{error:e.message})}return;
      }
      if(url.pathname.startsWith('/auth/')){
        if(read){
          if(['/auth/logout','/auth/logout-all','/auth/password'].includes(url.pathname)){res.setHeader('Allow','POST');json(res,405,{error:'هذا الإجراء يتطلب POST'});return}
          if(url.pathname==='/auth/session'){if(!user)json(res,401,{error:'يلزم تسجيل الدخول'});else json(res,200,{userId:user.id,sessionId:session.scope});return}
          if(url.pathname==='/auth/login'){const lang=url.searchParams.get('lang')==='en'?'en':'ar';if(user)redirect(res,'/');else html(res,200,loginPage('',await sso.config().enabled,'',lang));return}
          if(url.pathname==='/auth/sso/start'){
            if(user){redirect(res,'/');return}
            try{const begun=await sso.begin(url.searchParams.get('returnTo')||'/');res.setHeader('Set-Cookie','aeroplan_sso='+begun.state+'; HttpOnly; SameSite=Lax; Path=/auth/sso; Max-Age=600'+(publicURL.protocol==='https:'?'; Secure':''));redirect(res,begun.url)}
            catch(e){const lang=url.searchParams.get('lang')==='en'?'en':'ar';html(res,400,loginPage(String(e.message).slice(0,300),await sso.config().enabled,'',lang))}
            return;
          }
          if(url.pathname==='/auth/sso/callback'){
            if(user){redirect(res,'/');return}
            const jars=Object.fromEntries(String(req.headers.cookie||'').split(';').map(v=>v.trim()).filter(Boolean).map(v=>{const i=v.indexOf('=');return i<0?[v,'']:[v.slice(0,i),decodeURIComponent(v.slice(i+1))]}));
            if(url.searchParams.get('error')){const lang=url.searchParams.get('lang')==='en'?'en':'ar';html(res,401,loginPage('رفض مزود الهوية تسجيل الدخول',await sso.config().enabled,'',lang));return}
            try{
              const identity=await sso.complete({code:url.searchParams.get('code')||'',state:url.searchParams.get('state')||'',expectedState:jars.aeroplan_sso||''});
              let account=auth.externalFind(identity.email);
              if(account){const member=await auth.membership(account.id);if(!account.enabled||member?.state!=='active')throw Error('حسابك غير مفعّل أو العضوية معطلة')}
              else account=auth.externalProvision({email:identity.email,name:identity.name,role:identity.role,source:'sso'});
              const signed=auth.issueSession(account.id);
              res.setHeader('Set-Cookie',[cookie(signed.token),'aeroplan_sso=; HttpOnly; SameSite=Lax; Path=/auth/sso; Max-Age=0']);
              redirect(res,signed.needsMFASetup?'/auth/mfa':identity.returnTo);
            }catch(e){html(res,401,loginPage(String(e.message).slice(0,300),await sso.config().enabled))}
            return;
          }
          if(url.pathname==='/auth/sso'){
            if(!user){redirect(res,'/auth/login');return}
            if(user.id!==(await auth.owner())?.id){json(res,403,{error:'إعداد الدخول الموحّد متاح للمالك فقط'});return}
            html(res,200,ssoPage({config:await sso.config(),tokens:await scim.tokens(),callbackURL:sso.redirectURI()}));return;
          }
          if(url.pathname==='/auth/activate'){html(res,200,activatePage(url.searchParams.get('token')||''));return}
          if(!user){redirect(res,'/auth/login');return}
          if(url.pathname==='/auth/audit'){if(user.id!==(await auth.owner()).id){json(res,403,{error:'فحص التوقيع متاح للمالك'});return}try{const v=auditIntegrity.verify();html(res,200,page('سلامة سجل التدقيق',`<nav><a href="/auth/account">حسابي</a></nav><section><h2>اجتاز التحقق</h2><p>عدد الأحداث الموقعة: ${v.events}</p><p>وقت الفحص: ${escape(v.checkedAt)}</p><p>بصمة مفتاح التحقق:</p><p dir="ltr">${escape(v.anchor.keyId)}</p><p>يبدأ إثبات السلسلة من وقت تهيئة التوقيع. احتفظ بالبصمة وتصدير موقع في مكان مستقل لمراجعة السجل لاحقًا.</p><a href="/api/local-audit?format=export">تنزيل سجل موقع قابل للتحقق المستقل</a></section>`,undefined,true))}catch(e){html(res,409,page('فشل تحقق التدقيق','<section><p>توقف عن اعتماد هذا السجل حتى معالجة نتيجة الفحص.</p></section>',e.message,true))}return}if(url.pathname==='/auth/mfa'){html(res,200,await mfaPage(auth,user));return}if(url.pathname==='/auth/account'){html(res,200,accountPage(user,user.id===(await auth.owner()).id));return}
          if(url.pathname==='/auth/admin'){if(user.id!==(await auth.owner()).id){json(res,403,{error:'إدارة الحسابات متاحة لمالك المساحة فقط'});return}redirect(res,'/?settings=team');return}
          json(res,404,{error:'المسار غير موجود'});return;
        }
        if(req.method!=='POST'){json(res,405,{error:'طريقة غير مسموحة'});return}
        const form=await formData(req);
        if(url.pathname.startsWith('/auth/mfa/')){
          if(!user){json(res,401,{error:'يلزم تسجيل الدخول'});return}
          if(publicURL.protocol!=='https:'&&!['localhost','127.0.0.1','[::1]'].includes(publicURL.hostname)){json(res,409,{error:'ربط المصادقة يتطلب HTTPS أو بيئة محلية'});return}
          if(expensive>=2){json(res,429,{error:'الخادم مشغول؛ أعد المحاولة'});return}expensive++;
          try{
            if(url.pathname==='/auth/mfa/begin'){const setup=await auth.beginMFA(user,form.current);html(res,200,await mfaPage(auth,user,{setup}));return}
            if(['/auth/mfa/enable','/auth/mfa/recovery'].includes(url.pathname)){const codes=url.pathname.endsWith('/enable')?await auth.enableMFA(user,form.otp):await auth.rotateMFARecovery(user,form.current,form.otp);res.setHeader('Set-Cookie',cookie(''));html(res,200,page('حُفظت رموز الاسترداد',`<section><p>حُفظت الرموز الجديدة وأُنهيت جميع الجلسات. تظهر رموز الاسترداد هذه مرة واحدة؛ كل رمز صالح لاستخدام واحد.</p><pre dir="ltr">${codes.map(escape).join('\n')}</pre><a href="/auth/login">تسجيل الدخول بالرمز التالي من التطبيق</a></section>`));return}
            if(url.pathname==='/auth/mfa/disable'){await auth.disableMFA(user,form.current,form.otp);finishLogout(req,res,session,true);return}
            if(url.pathname==='/auth/mfa/policy'){await auth.requireOwner(user);await auth.proveMFA(user,form.current,form.otp);await auth.setMFAPolicy(user,localRoles.filter(role=>form['role_'+role]==='1'));html(res,200,await mfaPage(auth,user));return}
            json(res,404,{error:'الإجراء غير موجود'});return;
          }catch(e){html(res,400,await mfaPage(auth,user,{error:e.message}));return}finally{expensive--}
        }
        if(url.pathname.startsWith('/auth/sso/')){
          if(!user){json(res,401,{error:'يلزم تسجيل الدخول'});return}
          if(user.id!==(await auth.owner())?.id){json(res,403,{error:'إعداد الدخول الموحّد متاح للمالك فقط'});return}
          if(expensive>=1&&url.pathname==='/auth/sso/config'){json(res,429,{error:'الخادم مشغول؛ أعد المحاولة'});return}
          try{
            if(url.pathname==='/auth/sso/config'){
              const config=await sso.configure(user,{enabled:form.enabled==='1',issuer:form.issuer,clientId:form.clientId,clientSecret:form.clientSecret,defaultRole:form.defaultRole,domains:form.domains,roleMap:form.roleMap,clearSecret:form.clearSecret==='1'});
              html(res,200,ssoPage({config,tokens:await scim.tokens(),callbackURL:sso.redirectURI(),message:'حُفظ إعداد الدخول الموحّد'}));return;
            }
            if(url.pathname==='/auth/sso/scim-token'){const issued=await scim.issueToken(user,form.name);html(res,200,ssoPage({config:await sso.config(),tokens:await scim.tokens(),callbackURL:sso.redirectURI(),issued:issued.token,message:'أُصدر رمز تزويد جديد'}));return}
            if(url.pathname==='/auth/sso/scim-token/revoke'){await scim.revokeToken(user,form.id);html(res,200,ssoPage({config:await sso.config(),tokens:await scim.tokens(),callbackURL:sso.redirectURI(),message:'أُلغي رمز التزويد'}));return}
            json(res,404,{error:'الإجراء غير موجود'});return;
          }catch(e){html(res,400,ssoPage({config:await sso.config(),tokens:await scim.tokens(),callbackURL:sso.redirectURI(),error:String(e.message).slice(0,300)}));return}
        }
        if(url.pathname==='/auth/login'||url.pathname==='/auth/login/code'||url.pathname==='/auth/activate'||url.pathname==='/auth/password'){
          // Bound memory use for password hashing instead of admitting an unbounded queue.
          if(expensive>=2){json(res,429,{error:'الخادم مشغول؛ أعد المحاولة بعد قليل'});return}
          expensive++;
          try{
            const ip=req.socket.remoteAddress||'local';
            if(url.pathname==='/auth/login'){
              const started=await auth.loginStart(form.email,form.password,ip);
              if(!started){const lang=form.lang==='en'?'en':'ar';html(res,401,loginPage(lang==='en'?'Invalid username or password, or account disabled':'اسم المستخدم أو الرقم السري غير صحيح، أو الحساب غير مفعّل','','',lang));return}
              if(!started.pending){res.setHeader('Set-Cookie',cookie(started.token));redirect(res,started.needsMFASetup?'/auth/mfa':'/');return}
              if(form.otp){
                const signed=await auth.loginOTP(started.pending,form.otp,ip);
                if(!signed){html(res,401,loginCodePage(started.user.email,'رمز الدخول غير صحيح أو مستخدم'));return}
                res.setHeader('Set-Cookie',[cookie(signed.token),pendingCookie('')]);redirect(res,signed.needsMFASetup?'/auth/mfa':'/');return;
              }
              res.setHeader('Set-Cookie',pendingCookie(started.pending));
              html(res,200,loginCodePage(started.user.email,''));return;
            }
            if(url.pathname==='/auth/login/code'){
              const token=jarCookie(req,'aeroplan_login'),pending=await auth.pendingLogin(token);
              if(!pending){const lang=form.lang==='en'?'en':'ar';res.setHeader('Set-Cookie',pendingCookie(''));html(res,400,loginPage(lang==='en'?'Verification step expired or cancelled; re-enter username and password':'انتهت خطوة التحقق أو أُلغي طلب الدخول؛ أعد إدخال اسم المستخدم والرقم السري','','',lang));return}
              const signed=await auth.loginOTP(token,form.otp,ip);
              if(!signed){html(res,401,loginCodePage(pending.user.email,'رمز الدخول غير صحيح أو مستخدم'));return}
              res.setHeader('Set-Cookie',[cookie(signed.token),pendingCookie('')]);redirect(res,signed.needsMFASetup?'/auth/mfa':'/');return;
            }
            if(url.pathname==='/auth/activate'){
              await auth.activate(form.token,matchingPasswords(form));
              html(res,200,page('تم تفعيل الحساب','<section><a href="/auth/login">انتقل لتسجيل الدخول</a></section>'));return;
            }
            if(!user){json(res,401,{error:'يلزم تسجيل الدخول'});return}
            await auth.changePassword(user,form.current,matchingPasswords(form));
            finishLogout(req,res,session,true);return;
          }catch(e){
            if(wantsJSON(req))json(res,400,{error:e.message});
            else if(url.pathname==='/auth/login'){const lang=form.lang==='en'?'en':'ar';html(res,400,loginPage(e.message,'',form.email,lang));}
            else if(url.pathname==='/auth/login/code')html(res,400,loginCodePage(form.email,e.message));
            else if(url.pathname==='/auth/activate')html(res,400,activatePage(form.token,e.message));
            else html(res,400,accountPage(user,user?.id===(await auth.owner()).id,e.message));
            return;
          }finally{expensive--}
        }
        if(!user){json(res,401,{error:'يلزم تسجيل الدخول'});return}
        if(url.pathname==='/auth/logout'||url.pathname==='/auth/logout-all'){const all=url.pathname==='/auth/logout-all';if(all)await auth.logoutAll(user.id);else await auth.logout(session.tokenHash);finishLogout(req,res,session,all);return}
        if(['/auth/admin/create','/auth/admin/invite','/auth/admin/reset'].includes(url.pathname)){if(user.id!==(await auth.owner()).id){json(res,403,{error:'إدارة الحسابات متاحة لمالك المساحة فقط'});return}redirect(res,'/?settings=team');return}
        json(res,404,{error:'المسار غير موجود'});return;
      }
      if(!user&&!machineRoute){if(url.pathname.startsWith('/api/'))json(res,401,{error:'يلزم تسجيل الدخول'});else redirect(res,'/auth/login');return}
      for(const name of Object.keys(req.headers))if(name.startsWith('oai-')||name.startsWith('x-oai-')||name.startsWith('x-forwarded-')||name==='forwarded'||name.startsWith('x-vinext-')||(machineRoute||scimRoute)&&name==='cookie')delete req.headers[name];
      if(user){req.headers['oai-authenticated-user-id']=user.id;
      req.headers['oai-authenticated-user-email']=user.email;}
      // Origin was checked against PUBLIC_URL above. Internal Node requests use http.
      if(!read)req.headers.origin='http://'+publicURL.host;
      framework.call(native.server,req,res);
    }catch(e){console.error('[aeroplan] Request failed:',e.message);if(!res.headersSent)json(res,400,{error:'تعذر إتمام الطلب'});else res.end()}
  });
  server.requestTimeout=60000;server.headersTimeout=15000;server.keepAliveTimeout=5000;server.maxRequestsPerSocket=100;
  server.on('clientError',(_e,socket)=>{if(socket.writable)socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n')});
  const port=Number(options.port??process.env.PORT??3000),host=options.host||process.env.HOST||'0.0.0.0';
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,host,resolve)});
  runtime.backups=backups;
  services=new NativeServices(runtime,{...options.services,request:serviceRequest,backupHealth:()=>backups.health()});await services.reload();
  backups.start();services.start();
  const webhookTimer=setInterval(()=>{serviceRequest({action:'dispatch-webhooks'}).catch(()=>{/* retries are stored on the delivery; the next tick resumes them */})},30000);webhookTimer.unref();
  // AD feed schedule: the tick is cheap and each workspace decides if it is due.
  let adFeedTimer=null;
  try{
    const {runAdFeedSchedules}=await import('../dist-node/ad-feed-sync.mjs');
    const tick=()=>runAdFeedSchedules(localRuntime().db).then(s=>{if(s.ran)console.log('[aeroplan] AD feed schedule:',JSON.stringify(s))}).catch(e=>console.error('[aeroplan] AD feed schedule failed:',e.message));
    adFeedTimer=setInterval(tick,15*60*1000);adFeedTimer.unref();tick();
  }catch(e){console.error('[aeroplan] AD feed scheduler unavailable:',e.message)}
  const close=async()=>{clearInterval(webhookTimer);if(adFeedTimer)clearInterval(adFeedTimer);await services.stop();await backups.stop();return new Promise((resolve,reject)=>{server.close(e=>{if(e){reject(e);return}db.close();resolve()})});};
  return {server,auth,backups,services,port:server.address().port,close};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  const app=await startServer();
  console.log(`AeroPlan is listening on port ${app.port}. Public URL: ${process.env.PUBLIC_URL||'http://localhost:8080'}. Docker release: ${SELFHOST_VERSION}`);
  let stopping=false;
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{if(stopping)return;stopping=true;app.close().then(()=>process.exit(0)).catch(()=>process.exit(1));setTimeout(()=>process.exit(1),15000).unref()});
}

import {createInterface} from 'node:readline/promises';
import {localRuntime} from './runtime.mjs';
import {LocalAuth} from './auth.mjs';
import {AuditIntegrity} from './audit-integrity.mjs';
import {migrate,bootstrapWorkspace} from './migrate.mjs';
process.umask(0o077);
async function hidden(prompt){
 if(!process.stdin.isTTY)throw Error('شغّل الأمر في طرفية تفاعلية دون تمرير كلمة المرور في سطر الأوامر');
 return new Promise((resolve,reject)=>{
  let value='';
  const cleanup=()=>{process.stdin.off('data',onData);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n')};
  const onData=chars=>{for(const char of chars){
   if(char==='\u0003'){cleanup();reject(Error('أُلغي الإدخال'));return}
   if(char==='\r'||char==='\n'){cleanup();resolve(value);return}
   if(char==='\u007f'||char==='\b'){value=value.slice(0,-1);continue}
   if(char>=' '&&value.length<129)value+=char;
  }};
  // Disable terminal echo and attach the listener BEFORE displaying the prompt.
  process.stdin.setRawMode(true);process.stdin.setEncoding('utf8');process.stdin.on('data',onData);process.stdin.resume();process.stdout.write(prompt);
 });
}
const command=process.argv[2];
if(!['init','reset-owner'].includes(command)){
 console.error('Usage: node selfhost/admin.mjs init | reset-owner [--reset-mfa]');
 process.exitCode=1;
} else {
 const {db}=localRuntime();
 try{
  await migrate(db);
  const auth=new LocalAuth(db);
  // Establish and verify the signed audit chain before any owner audit event is written.
  const auditIntegrity=db.auditIntegrity||new AuditIntegrity(db,{initialize:true});
  const verification=auditIntegrity.verify();
  if(!verification?.valid)throw Error('فشل التحقق من سلامة سجل التدقيق أثناء التهيئة');
  if(command==='init'){if(command==='init'){
  if(await auth.owner()){
   // Repair databases initialized before 0.28.1: the owner existed without an active workspace membership,
   // so every login was rejected with «العضوية غير مفعّلة» until a full service restart re-ran bootstrap.
   if((await auth.membership((await auth.owner()).id))?.state==='active')throw Error('المدير مهيأ مسبقًا وعضوية مالك المساحة مفعّلة؛ لا حاجة لإعادة التهيئة');
   await bootstrapWorkspace(db,await auth.owner());
   console.log('أُصلحت عضوية مالك المساحة (كانت مفقودة ولهذا رُفض تسجيل الدخول). افتح http://localhost:8080 وسجّل الدخول بالحساب الحالي');}
  else{
   const envEmail=process.env.AEROPLAN_ADMIN_EMAIL,envPassword=process.env.AEROPLAN_ADMIN_PASSWORD;
   let email,name,password;
   if(envEmail&&envPassword){
     email=envEmail;name=process.env.AEROPLAN_ADMIN_NAME||'Administrator';password=envPassword;
   } else {
     const rl=createInterface({input:process.stdin,output:process.stdout});
     email=await rl.question('بريد المدير: ');name=await rl.question('اسم المدير: ');rl.close();
     password=await hidden('كلمة المرور (12 حرفًا على الأقل، لن تظهر): ');const confirm=await hidden('تأكيد كلمة المرور: ');
     if(password!==confirm)throw Error('كلمتا المرور غير متطابقتين');
   }
   await auth.initializeOwner(email,name,password);await bootstrapWorkspace(db,await auth.owner());
   console.log('تم إنشاء حساب المدير وتهيئة المساحة. افتح http://localhost:8080 وسجّل الدخول.');}}
else if(command==='reset-owner'){const password=await hidden('كلمة مرور جديدة للمدير: '),confirm=await hidden('تأكيد كلمة المرور: ');if(password!==confirm)throw Error('كلمتا المرور غير متطابقتين');await auth.recoverOwner(password);await bootstrapWorkspace(db,await auth.owner());if(process.argv.includes('--reset-mfa'))await auth.resetMFAFromConsole((await auth.owner()).id);console.log('تم تغيير كلمة مرور المدير وإبطال جلساته السابقة.');}
 }catch(e){console.error(e.message);process.exitCode=1}finally{db.close()}
}

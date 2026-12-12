'use client';
import {useLanguage} from './LanguageProvider';
import { t, currentLang } from '../../lib/i18n';
import {useEffect,useRef,useState} from 'react';
import {apiFetch} from '../client-fetch';
import {roleLabels} from '../../lib/permissions';
import {roleLabel} from '../../lib/i18n';
import Registers from './Registers';
import RoleMatrix from './RoleMatrix';

const emptyForm=()=>({id:'',accountId:'',pendingId:'',name:'',email:'',role:'viewer',state:'active',password:'',confirm:'',invitation:false});
export default function LocalUsers({permissions,isOwner,onChanged}:{permissions:string[],isOwner:boolean,onChanged:()=>void}){const {lang}=useLanguage();
 const [users,setUsers]=useState<any[]>([]),[owner,setOwner]=useState(''),[form,setForm]=useState(emptyForm),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[activation,setActivation]=useState(''),[reset,setReset]=useState<unknown>(null);
 const pending=useRef(false),panel=useRef<HTMLElement>(null),editing=!!form.accountId;
 async function load(){const response=await apiFetch('/api/team'),data:unknown=await response.json();if(!response.ok)throw Error(data.error);setUsers(data.members);setOwner(data.ownerUserId)}
 async function reload(){setLoading(true);setError('');try{await load()}catch(e:unknown){setError(e.message)}finally{setLoading(false)}}
 useEffect(()=>{reload()},[]);
 function begin(user:unknown){setError('');setMessage('');setActivation('');setReset(null);setForm({...emptyForm(),id:user.id||'',accountId:user.accountId||'',pendingId:user.accountId?'':user.id,name:user.name===user.email?'':user.name,email:user.email,role:user.role,state:user.state});panel.current?.scrollIntoView?.({block:'start',behavior:'smooth'})}
 async function submit(e:unknown){const lang=currentLang();
  e.preventDefault();if(pending.current)return;
  setError('');setMessage('');setActivation('');
  if(!editing&&!form.invitation&&form.password!==form.confirm){setError(t(lang,"p3c26da10","كلمتا المرور غير متطابقتين"));return}
  pending.current=true;setBusy(true);
  try{
   const body=editing?{action:'update',id:form.id||undefined,accountId:form.accountId,role:form.role,state:form.state}:{action:form.invitation?'invite':'create',name:form.name,email:form.email,role:form.role,state:form.state,...(!form.invitation?{password:form.password,confirm:form.confirm}:{})};
   const response=await apiFetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}),data:unknown=await response.json();if(!response.ok)throw Error(data.error);
   setForm(emptyForm());setMessage(data.message);setActivation(data.activationURL||'');
   try{await load()}catch{setError(t(lang,"p349a4ae3","تم الحفظ، لكن تعذر تحديث القائمة. اضغط تحديث المستخدمين."))}
   onChanged();
  }catch(e:unknown){setError(e.message);setForm(old=>({...old,password:'',confirm:''}))}finally{pending.current=false;setBusy(false)}
 }
 async function resetPassword(){const lang=currentLang();
  if(!reset||pending.current)return;pending.current=true;setBusy(true);setError('');setMessage('');setActivation('');
  try{const response=await apiFetch('/api/team',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'reset',accountId:reset.accountId})}),data:unknown=await response.json();if(!response.ok)throw Error(data.error);setReset(null);setMessage(data.message);setActivation(data.activationURL);try{await load()}catch{setError(t(lang,"pe98c3632","تم إصدار الرابط، لكن تعذر تحديث القائمة. اضغط تحديث المستخدمين."))}onChanged()}catch(e:unknown){setError(e.message)}finally{pending.current=false;setBusy(false)}
 }
 return <div className="users-management">
  <div className="configintro"><div><h2>{t(lang,"p097e05fd","المستخدمون والصلاحيات")}</h2><p>{t(lang,"p61f5add6","أنشئ حساب المستخدم وحدّد دوره وحالته، ثم أدر صلاحياته من هذه الصفحة.")}</p></div><button type="button" className="secondary" disabled={busy||loading} onClick={reload}>{t(lang,"p827e4b0b","تحديث المستخدمين")}</button></div>
  {error&&<div className="error" role="alert">{error}</div>}
  {message&&<div className="notice" role="status">{message}</div>}
  {activation&&<section className="panel users-activation" aria-label={t(lang,"p1cf60f66","رابط تفعيل المستخدم")}><div className="padded"><p>{t(lang,"pc2526ecf","شارك الرابط مع صاحب الحساب بقناة موثوقة. صالح لمرة واحدة خلال ٢٤ ساعة.")}</p><a dir="ltr" href={activation}>{activation}</a><p>{t(lang,"pdf400737","يختار المستخدم كلمة المرور من الرابط.")}</p></div></section>}
  {(isOwner||editing)?<section className="panel" ref={panel} aria-label={t(lang,"pd98bf428","بيانات المستخدم")}><div className="sectionhead"><h2>{editing?t(lang,"p5b4f6fa7","تعديل المستخدم"):form.pendingId?t(lang,"p7576cd66","استكمال حساب المستخدم"):t(lang,"p94f4544d","إنشاء مستخدم")}</h2></div>
   <form onSubmit={submit} onInvalidCapture={()=>setError(t(lang,"p9a4865a1","تحقق من الحقول المطلوبة. كلمة المرور من ١٢ إلى ١٢٨ حرفًا."))}>
    <fieldset disabled={busy||loading} className="users-fields"><div className="formgrid">
     <label>{t(lang,"p0a92494e","الاسم")}<input name="name" required={!editing} maxLength={100} value={form.name} readOnly={editing} onChange={e=>setForm({...form,name:e.target.value})}/></label>
     <label>{t(lang,"p0915ef8e","البريد الإلكتروني")}<input name="email" required type="email" maxLength={200} autoComplete="username" dir="ltr" value={form.email} readOnly={editing||!!form.pendingId} onChange={e=>setForm({...form,email:e.target.value})}/></label>
     <label>{t(lang,"pc46562fd","الدور")}<select name="role" value={form.role} onChange={e=>setForm({...form,role:e.target.value})}>{Object.keys(roleLabels).map(key=><option value={key} key={key}>{roleLabel(lang,key)}</option>)}</select></label>
     <label>{t(lang,"p23bc232b","حالة المستخدم")}<select name="state" value={form.state} onChange={e=>setForm({...form,state:e.target.value})}><option value="active">{t(lang,"pa41566d2","مفعّل")}</option><option value="disabled">{t(lang,"pd93ceddb","معطّل — منع الدخول")}</option></select></label>
     {!editing&&!form.invitation&&<><label>{t(lang,"p7ba22cf7","كلمة المرور")}<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={form.password} onChange={e=>setForm({...form,password:e.target.value})}/></label><label>{t(lang,"p2fe5d407","تأكيد كلمة المرور")}<input name="confirm" type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={form.confirm} onChange={e=>setForm({...form,confirm:e.target.value})}/></label></>}
    </div>
    {!editing&&<details className="padded"><summary>{t(lang,"pffc269fa","خيارات تفعيل الحساب")}</summary><label className="users-invite-choice"><input type="checkbox" checked={form.invitation} onChange={e=>setForm({...form,invitation:e.target.checked,password:'',confirm:''})}/>{t(lang,"paa492fe1","يختار المستخدم كلمة مروره من رابط تفعيل")}</label><p className="hint">{t(lang,"p628c9450","يُنشأ الحساب وعضويته معًا. عند اختيار الرابط لن يستطيع المستخدم الدخول حتى يختار كلمة المرور.")}</p></details>}
    <div className="modalfoot"><button className="primary" type="submit">{busy?t(lang,"p97f917e1","جارٍ الحفظ…"):editing?t(lang,"p33081e44","حفظ التغييرات"):form.pendingId?t(lang,"p12d44272","استكمال الحساب"):t(lang,"p49e108c4","إنشاء المستخدم")}</button>{(editing||form.pendingId)&&<button type="button" className="secondary" onClick={()=>setForm(emptyForm())}>{t(lang,"p5c3d18b6","إلغاء التعديل")}</button>}</div>
    </fieldset>
   </form>
  </section>:<p className="notice">{t(lang,"pef2aeece","إنشاء الحسابات وإعادة ضبط كلمات المرور متاحان لمالك مساحة العمل. يمكنك تعديل الأدوار وحالة المستخدمين وفق صلاحياتك.")}</p>}
  {reset&&<section className="panel" aria-label={t(lang,"p1d6ef134","تأكيد إعادة ضبط كلمة المرور")}><div className="padded"><h3>{t(lang,"peec93376","إعادة ضبط كلمة مرور {a}",{a:reset.email})}</h3><p>{t(lang,"p4a7eb379","سيُصدر رابط جديد ويُوقف استخدام كلمة المرور والجلسات الحالية لهذا المستخدم.")}</p><div className="opactions"><button type="button" className="primary" disabled={busy} onClick={resetPassword}>{t(lang,"p6c538f22","تأكيد إعادة الضبط")}</button><button type="button" className="secondary" disabled={busy} onClick={()=>setReset(null)}>{t(lang,"p645fb6b0","إلغاء إعادة الضبط")}</button></div></div></section>}
  <section className="panel teamlist"><div className="sectionhead"><h2>{t(lang,"p5ef8d1d7","قائمة المستخدمين")}</h2><span>{users.length}  {t(lang,"p7a3250c3","مستخدمين")}</span></div>{loading?<p className="empty">{t(lang,"p5960f423","جارٍ تحميل المستخدمين…")}</p>:<div className="tablewrap"><table><thead><tr><th>{t(lang,"pd79fe04a","المستخدم")}</th><th>{t(lang,"pc46562fd","الدور")}</th><th>{t(lang,"pd6370401","الحالة")}</th><th>{t(lang,"pdda2988c","حساب الدخول")}</th><th>{t(lang,"p732b0b6a","الإجراءات")}</th></tr></thead><tbody>{users.map(user=><tr key={user.accountId||user.id}>
   <td><strong>{user.name}</strong><br/><span dir="ltr">{user.email}</span></td><td>{roleLabel(lang,user.role)}</td><td>{user.id?(user.state==='active'&&user.enabled!==0?t(lang,"pa41566d2","مفعّل"):t(lang,"pa0b026ca","معطّل")):t(lang,"p6b680b64","دون عضوية")}</td><td>{user.accountId?(user.enrolled?t(lang,"p7912dde6","جاهز للدخول"):t(lang,"pebfe5faa","بانتظار تعيين كلمة المرور")):user.userId?t(lang,"pc2345aa0","ارتباط يحتاج مراجعة"):t(lang,"p992d45e3","يحتاج استكمال الحساب")}</td><td><div className="users-row-actions">
    {user.accountId===owner?<span className="badge">{t(lang,"p3727f9ef","المالك — محمي")}</span>:user.accountId?<button type="button" className="link" disabled={busy} onClick={()=>begin(user)}>{t(lang,"p4e4436dc","تعديل الدور / الحالة")}</button>:!user.userId&&isOwner?<button type="button" className="link" disabled={busy} onClick={()=>begin(user)}>{t(lang,"p12d44272","استكمال الحساب")}</button>:<span className="hint">{user.userId?t(lang,"pb2799d8b","تعذر مطابقة هوية حساب الدخول"):t(lang,"p16d7729b","يستكمل المالك إنشاء الحساب")}</span>}
    {isOwner&&user.accountId&&user.accountId!==owner&&<button type="button" className="link" disabled={busy} onClick={()=>{setReset(user);setActivation('');setMessage('');setError('')}}>{t(lang,"p0ae0c4d1","إعادة ضبط كلمة المرور")}</button>}
   </div></td>
  </tr>)}</tbody></table>{!users.length&&<p className="empty">{t(lang,"p814c221a","لا يوجد مستخدمون.")}</p>}</div>}</section>
  <Registers title={t(lang,"p4a675344","تفويضات الصلاحيات وعقود مصادر البيانات")} kinds={['access_grant','integration_contract','integration_acceptance']} permissions={permissions} onChanged={onChanged}/>
  <RoleMatrix/>
 </div>;
}

import {env} from 'cloudflare:workers';
import {access,failure} from '../../../lib/access';
import {currentSetting} from '../../../lib/settings';
import {lessorItemsFromSetting} from '../../../lib/lessors';

export const dynamic='force-dynamic';

// الجهات المؤجرة — قراءة مستقلة للقائمة المُدارة في «الإعدادات ← تهيئة النظام»
// (settings_versions: kind='lessors', code='list'). تقرأ شاشة عقد الإيجار القائمة
// مع بقية الإعدادات من /api/settings، ويخدم هذا المسار من يحتاج القائمة وحدها
// (تكامل قراءة أو فحص) بالصلاحية نفسها: جلسة مصادقة داخل المساحة فقط.
// لا توجد كتابة هنا: الإضافة والتعديل والتعطيل تمر عبر /api/settings بصلاحية configure
// وبإصدار موثق، حفاظًا على سجل التدقيق وسلامة العقود المسجلة.
export async function GET(){
 try{
  const a=await access();
  const items=lessorItemsFromSetting(await currentSetting(env.DB!,a.scope,'lessors','list')||undefined);
  return Response.json({items,active:items.filter(i=>i.active).map(i=>i.label),scope:a.scope});
 }catch(e){return failure(e)}
}

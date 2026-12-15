import {referencePermissions} from './aircraft-reference-types';
export const roleLabels:Record<string,string>={admin:'مدير النظام',planner:'مخطط',reviewer:'مراجع',approver:'معتمد',viewer:'مشاهد'};
export const rolePermissions:Record<string,string[]>={
 admin:[...referencePermissions,'manage_technical','manage_components','manage_documents','manage_inventory','import_data','edit_planning','record_acceptance','log_usage','request_correction','record_execution','edit_program','read','edit_aircraft','edit_task','configure','manage_members','audit','submit','review','approve','close'],
 planner:['manage_technical','manage_components','manage_documents','manage_inventory','import_data','edit_planning','log_usage','request_correction','record_execution','edit_program','read','edit_aircraft','edit_task','submit'],
 reviewer:['record_acceptance','read','review','audit'],
 approver:['record_acceptance','read','approve','close','audit'],
 viewer:['read']
};
// manage_components is first-class; roles that hold manage_technical keep component access (0.73.0).
export function expandPermissions(permissions:string[]){return permissions.includes('manage_technical')&&!permissions.includes('manage_components')?[...permissions,'manage_components']:permissions}
export function permissionCeiling(role:string){return rolePermissions[role]?expandPermissions([...new Set([...rolePermissions[role],...referencePermissions])]):[]}
export function allowed(role:string|{role?:string;permissions?:string[]},permission:string){const name=(typeof role==='string'?role:role?.role) as string;return typeof role==='string'?!!expandPermissions(rolePermissions[name]||[]).includes(permission):permissionCeiling(name).includes(permission)&&expandPermissions(Array.isArray(role?.permissions)?role.permissions:rolePermissions[name]||[]).includes(permission)}
export class AccessError extends Error{constructor(message:string,public status=403){super(message)}}
export function requirePermission(role:string|{role?:string;permissions?:string[]},p:string){if(!allowed(role,p))throw new AccessError('ليس لديك صلاحية لتنفيذ هذا الإجراء')}
export function workflowTransition(data:Record<string,unknown>,action:string,actor:string,role:string,mode:'two_person'|'three_person'='three_person',approvers?:string[]):Record<string,unknown>{
 // A user named in the ordered approver list may act even without the role permission.
 if(!(approvers?.length&&(action==='review'||action==='approve')))requirePermission(role,action);const state=data.reviewState||'draft';
 if(action==='close'&&state==='approved'&&data.status!=='closed')return {...data,status:'closed',closedBy:actor};
 if(action==='submit'&&state==='draft')return {...data,reviewState:'submitted',submittedBy:actor,reviewedBy:null,approvedBy:null};
 if(approvers?.length){
  if(approvers.length===1){
   if(action==='approve'&&state==='submitted'){if(data.submittedBy===actor||data.modifiedBy===actor)throw new AccessError('يلزم اعتماد مستقل عن الإعداد والإرسال');return {...data,reviewState:'approved',reviewedBy:actor,approvedBy:actor}}
   throw new AccessError('الانتقال غير متاح في حالة المهمة الحالية',409);
  }
  if(action==='review'&&(state==='submitted'||state==='reviewed')){if(data.submittedBy===actor||data.modifiedBy===actor||data.reviewedBy===actor)throw new AccessError('يلزم مراجعة مستقلة عن الإعداد والإرسال والمراجعة السابقة');return {...data,reviewState:'reviewed',reviewedBy:actor}}
  if(action==='approve'&&state==='reviewed'){if(data.submittedBy===actor||data.reviewedBy===actor||data.modifiedBy===actor)throw new AccessError('يلزم اعتماد مستقل عن الإعداد والمراجعة');return {...data,reviewState:'approved',approvedBy:actor}}
  throw new AccessError('الانتقال غير متاح في حالة المهمة الحالية',409);
 }
 if(mode==='two_person'){
  if(action==='review')throw new AccessError('هذا المسار يدمج المراجعة والاعتماد في خطوة واحدة',409);
  if(action==='approve'&&state==='submitted'){if(data.submittedBy===actor||data.modifiedBy===actor)throw new AccessError('يلزم اعتماد مستقل عن الإعداد والإرسال');return {...data,reviewState:'approved',reviewedBy:actor,approvedBy:actor}}
  throw new AccessError('الانتقال غير متاح في حالة المهمة الحالية',409);
 }
 if(action==='review'&&state==='submitted'){if(data.submittedBy===actor||data.modifiedBy===actor)throw new AccessError('لا يمكنك مراجعة المهمة التي أعددتها');return {...data,reviewState:'reviewed',reviewedBy:actor}}
 if(action==='approve'&&state==='reviewed'){if(data.submittedBy===actor||data.reviewedBy===actor||data.modifiedBy===actor)throw new AccessError('يلزم اعتماد مستقل عن الإعداد والمراجعة');return {...data,reviewState:'approved',approvedBy:actor}}
 throw new AccessError('الانتقال غير متاح في حالة المهمة الحالية',409);
}

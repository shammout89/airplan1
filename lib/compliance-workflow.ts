import {AccessError,workflowTransition} from './permissions';
import {policyGate,policyWrites} from './approval-policy';
import {commitDomain,domainContext} from './domain';
import {normalizeCompliance} from './fleet-compliance';
import {requirePermission,AccessContext} from './access';

type DomainRow={id:string;kind:string;code?:string;state:string;data:Record<string,unknown>;etag?:string;updated?:string;modified_by?:string;submitted_by?:string;reviewed_by?:string;approved_by?:string};

const WORKFLOW_ACTIONS=['submit','review','approve','apply','return'];

export function isComplianceWorkflowAction(action:string){return WORKFLOW_ACTIONS.includes(action)}

export async function runComplianceWorkflow(opts:{db:D1Database;a:AccessContext;lock:unknown;old:DomainRow;kind:string;action:string;b:Record<string,unknown>;isComponent:boolean}):Promise<unknown>{
 const {db,a,lock,old,kind,action,b,isComponent}=opts; if(typeof b?.lang==='string') (a as {lang?:string}).lang=b.lang==='en'?'en':'ar';
 const managePerm=isComponent?'manage_components':'manage_technical';
 let state=old.state||'draft',actors:Record<string,unknown>={modified:old.modified_by||a.userId,submitted:old.submitted_by,reviewed:old.reviewed_by,approved:old.approved_by},data:Record<string,unknown>=old.data,pending:unknown;
 if(action==='apply'){
  requirePermission(a,'approve');
  if(state!=='approved')throw new AccessError('الاعتماد مطلوب قبل التطبيق',409);
  // Applying an approval means «ممتثل»: the same evidence contract as the save
  // path must pass first (compliance date, reference, and the counter rules for a
  // recurring AD). The host aircraft supplies the current counters; a component in
  // storage keeps the date/reference rule but skips counter comparison.
  const ctx=await domainContext(db,(a as {scope:string}).scope);
  const source={...(data as Record<string,unknown>)}
  const directive=(ctx.items as {id:string;kind?:string;data?:Record<string,unknown>}[]).find(r=>r.kind==='ad_directive'&&r.id===String(source.directiveId||''));
  const component=isComponent?(ctx.records as {id:string;kind?:string;data?:Record<string,unknown>}[]).find(r=>r.kind==='component'&&r.id===String(source.componentId||'')):null;
  const host=(ctx.records as {id:string;kind?:string;data?:Record<string,unknown>}[]).find(r=>r.kind==='aircraft'&&r.id===String(isComponent?component?.data?.currentAircraftId||'':source.aircraftId||''));
  const evidenceAircraft=host||{id:isComponent?'component:'+String(source.componentId||''):String(source.aircraftId||''),data:{}};
  // A component record may outlive its directive row in legacy fixtures; the evidence
  // rule (date + reference) still applies, and the counter rule runs when the directive
  // is present. An aircraft record keeps the strict 404 from normalizeCompliance.
  const evidenceDirective=directive||(isComponent?{id:String(source.directiveId||''),data:{}}:directive);
  const validated=normalizeCompliance({...source,status:'compliant'},old,evidenceDirective,evidenceAircraft) as Record<string,unknown>;
  state='applied';
  data=isComponent
   ?{...source,status:validated.status,complianceDate:validated.complianceDate,complianceReference:validated.complianceReference,notes:validated.notes,...(validated.complianceHours!=null?{complianceHours:validated.complianceHours}:{}),...(validated.complianceCycles!=null?{complianceCycles:validated.complianceCycles}:{})}
   :validated;
  // Keep data.state equal to the workflow state, as the save path does; the backup
  // validator re-normalizes the record with the row state and compares it.
  data={...(data as Record<string,unknown>),state};
 } else if(action==='return'){
  requirePermission(a,managePerm);
  if(!['submitted','reviewed'].includes(state))throw new AccessError('لا يمكن إعادة هذه الحالة',409);
  const reason=String(b.rejectionReason||'').trim();
  if(reason.length<5)throw new AccessError('سبب الإعادة (5 أحرف على الأقل)',400);
  state='draft';
  data={...data,rejectedBy:a.userId,rejectedReason:reason};
  actors.submitted=null;actors.reviewed=null;actors.approved=null;
 } else {
  if((action==='review'||action==='approve')&&!old.submitted_by)throw new AccessError('السجل لم يُرسل بعد',409);
  pending=await policyGate(db,a,kind,old,action);
  if(action==='submit')requirePermission(a,managePerm);
  const next=workflowTransition({reviewState:state,modifiedBy:old.modified_by,submittedBy:old.submitted_by,reviewedBy:old.reviewed_by},action,a.userId,a.role,((((pending as Record<string,unknown>)?.policy as {mode?:unknown})?.mode) as 'two_person'|'three_person'),((((pending as Record<string,unknown>)?.policy as {approvers?:unknown})?.approvers) as string[] | undefined));
  state=String(next.reviewState ?? '');
  actors={modified:old.modified_by,submitted:next.submittedBy as string,reviewed:next.reviewedBy as string,approved:next.approvedBy as string};
 }
 // E-signatures: persist actor identities in data so the evidence bundle can carry them.
 data.modifiedBy=actors.modified;data.submittedBy=actors.submitted||null;data.reviewedBy=actors.reviewed||null;data.approvedBy=actors.approved||null;
 const code=old.code||String(old.id);
 const entityLabel=isComponent?'مكوّن':'توجيه';
 const target=isComponent?String(old.data.componentId||''):String(old.data.directiveId||'');
 const result=await commitDomain(db,a,lock,old,kind,code,data,state,actors,[],(w:Record<string,unknown>)=>policyWrites(db,a,pending,String(w.id),String(w.token)),`امتثال ${entityLabel} ${target}: ${action}`);
 return result;
}
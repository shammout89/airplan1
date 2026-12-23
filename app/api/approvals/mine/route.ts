import {env} from 'cloudflare:workers';
import {access,failure} from '../../../../lib/access';
import {canManageApprovalReassignments,managedApprovalTargets,myApprovalSteps} from '../../../../lib/approval-policy';
export const dynamic='force-dynamic';

export async function GET(){
 try{
  const a=await access();
  return Response.json({keys:await myApprovalSteps(env.DB!,a),managed:await managedApprovalTargets(env.DB!,a),canReassign:canManageApprovalReassignments(a)});
 }catch(e){return failure(e)}
}

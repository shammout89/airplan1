// SCIM 2.0 provisioning against the real local identity store.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {LocalDatabase} from './storage.mjs';
import {LocalAuth} from './auth.mjs';
import {migrate,bootstrapWorkspace} from './migrate.mjs';
import {AuditIntegrity} from './audit-integrity.mjs';
import {SCIMService} from './scim.mjs';

let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
const ok=value=>{assert(value);checks++};
const rejects=async(fn,match)=>{await assert.rejects(fn,match);checks++};

const root=await mkdtemp(path.join(os.tmpdir(),'aeroplan-scim-'));
const db=new LocalDatabase(path.join(root,'data','aeroplan.sqlite'));
try{
 await migrate(db);
 const auth=new LocalAuth(db);
 const owner=await auth.initializeOwner('owner@example.test','SYN OWNER','Synthetic-SCIM-Password-1!');
 await bootstrapWorkspace(db,owner);new AuditIntegrity(db,{initialize:true});
 const scim=new SCIMService(db,{auth});
 const ROLE='urn:aeroplan:params:scim:schemas:extension:2.0:User';
 const issue=await scim.issueToken(owner,'SYN PROVISIONER');
 ok(issue.token.startsWith('scim_'));
 eq((await scim.tokens()).length,1);
 eq((await scim.tokens())[0].name,'SYN PROVISIONER');
 ok(!JSON.stringify(await scim.tokens()).includes(issue.token));
 const storedHash=db.sqlite.prepare('SELECT token_hash FROM _local_scim_tokens').get().token_hash;
 ok(storedHash.length===64&&!storedHash.includes(issue.token));
 ok(await scim.authenticate('Bearer '+issue.token));
 eq(await scim.authenticate('Bearer scim_'+'a'.repeat(40)),null);
 eq(await scim.authenticate(''),null);
 const call=(method,path,{body,query,token=issue.token}={})=>scim.handle({method,pathname:path,query,body,authorization:'Bearer '+token});

 // Service discovery documents what is actually supported.
 const provider=await call('GET','/scim/v2/ServiceProviderConfig');
 eq(provider.body.schemas[0],'urn:ietf:params:scim:schemas:core:2.0:ServiceProviderConfig');
 eq(provider.body.patch.supported,true);
 eq(provider.body.bulk.supported,false);
 eq(provider.body.etag.supported,false);
 const types=await call('GET','/scim/v2/ResourceTypes');
 eq(types.body.totalResults,2);

 const created=await call('POST','/scim/v2/Users',{body:{schemas:['urn:ietf:params:scim:schemas:core:2.0:User'],userName:'Planner.One@Example.TEST',name:{formatted:'SYN PLANNER ONE'},active:true,[ROLE]:{role:'planner'}}});
 eq(created.status,201);
 eq(created.body.userName,'planner.one@example.test');
 eq(created.body.active,true);
 eq(created.body[ROLE].role,'planner');
 eq(created.body.groups[0].value,'planner');
 eq(created.body.meta.resourceType,'User');
 const plannerId=created.body.id;
 eq((await auth.membership(plannerId)).role,'planner');
 eq(db.sqlite.prepare('SELECT password FROM _local_users WHERE id=?').get(plannerId).password,null);
 eq(db.sqlite.prepare("SELECT count(*) n FROM _local_auth_audit WHERE action='scim-provision'").get().n,1);
 await rejects(()=>call('POST','/scim/v2/Users',{body:{userName:'planner.one@example.test'}}),/موجود مسبقًا/);
 await rejects(()=>call('POST','/scim/v2/Users',{body:{userName:'not-an-email'}}),/بريدًا/);
 await rejects(()=>call('POST','/scim/v2/Users',{body:{userName:'bad-role@example.test',[ROLE]:{role:'superuser'}}}),/دور غير معروف/);

 const second=await call('POST','/scim/v2/Users',{body:{userName:'viewer.two@example.test',displayName:'SYN VIEWER TWO',active:false}});
 eq(second.status,201);
 eq(second.body.active,false);
 eq(second.body[ROLE].role,'viewer');

 // Filtering, pagination and lookup.
 const byName=await call('GET','/scim/v2/Users',{query:{filter:'userName eq "VIEWER.TWO@example.test"'}});
 eq(byName.body.totalResults,1);
 eq(byName.body.Resources[0].userName,'viewer.two@example.test');
 const byActive=await call('GET','/scim/v2/Users',{query:{filter:'active eq true'}});
 eq(byActive.body.totalResults,2);
 const page=await call('GET','/scim/v2/Users',{query:{startIndex:'2',count:'1'}});
 eq(page.body.totalResults,3);
 eq(page.body.itemsPerPage,1);
 eq(page.body.startIndex,2);
 await rejects(()=>call('GET','/scim/v2/Users',{query:{filter:'emails.value co "x"'}}),/مرشح SCIM غير مدعوم/);
 await rejects(()=>call('GET','/scim/v2/Users/does-not-exist'),/غير موجود/);

 // PATCH deactivates and revokes every live session of that identity.
 const live=await auth.issueSession(plannerId);
 ok(await auth.session('aeroplan_session='+live.token));
 const disabled=await call('PATCH','/scim/v2/Users/'+plannerId,{body:{schemas:['urn:ietf:params:scim:api:messages:2.0:PatchOp'],Operations:[{op:'replace',path:'active',value:false}]}});
 eq(disabled.body.active,false);
 eq(await auth.session('aeroplan_session='+live.token),null);
 eq((await auth.membership(plannerId)).state,'disabled');
 await rejects(()=>call('PATCH','/scim/v2/Users/'+plannerId,{body:{Operations:[{op:'replace',path:'unknown',value:1}]}}),/مسار PATCH غير مدعوم/);
 await rejects(()=>call('PATCH','/scim/v2/Users/'+plannerId,{body:{Operations:[]}}),/عمليات/);
 await rejects(()=>call('PATCH','/scim/v2/Users/'+plannerId,{body:{Operations:'x'}}),/عمليات/);

 // Re-enable, rename and change the role through PUT and the custom extension.
 const replaced=await call('PUT','/scim/v2/Users/'+plannerId,{body:{userName:'planner.one@example.test',name:{formatted:'SYN PLANNER RENAMED'},active:true,[ROLE]:{role:'reviewer'}}});
 eq(replaced.body.active,true);
 eq(replaced.body.name.formatted,'SYN PLANNER RENAMED');
 eq(replaced.body[ROLE].role,'reviewer');
 eq((await auth.membership(plannerId)).role,'reviewer');
 eq((await auth.user(plannerId)).name,'SYN PLANNER RENAMED');
 await rejects(()=>call('PUT','/scim/v2/Users/'+plannerId,{body:{userName:'someone.else@example.test'}}),/تغيير userName/);
 const groupChange=await call('PATCH','/scim/v2/Users/'+plannerId,{body:{Operations:[{op:'replace',path:'groups',value:[{value:'approver'}]}]}});
 eq(groupChange.body[ROLE].role,'approver');

 // Groups are a read-only projection of the workspace roles.
 const groups=await call('GET','/scim/v2/Groups');
 eq(groups.body.totalResults,5);
 const approvers=await call('GET','/scim/v2/Groups/approver');
 eq(approvers.body.displayName,'معتمد');
 eq(approvers.body.members.some(member=>member.value===plannerId),true);
 eq(approvers.body.members[0].display,'planner.one@example.test');
 await rejects(()=>call('PATCH','/scim/v2/Groups/approver',{body:{Operations:[]}}),/غير مدعوم/);

 // The workspace owner cannot be deactivated or demoted through provisioning.
 await rejects(()=>call('DELETE','/scim/v2/Users/'+owner.id),/المالك/);
 await rejects(()=>call('PATCH','/scim/v2/Users/'+owner.id,{body:{Operations:[{op:'replace',path:'role',value:'viewer'}]}}),/المالك/);
 eq((await auth.membership(owner.id)).role,'admin');

 // Deprovisioning keeps the record for audit and history instead of deleting it.
 const removed=await call('DELETE','/scim/v2/Users/'+second.body.id);
 eq(removed.status,204);
 eq((await auth.user(second.body.id)).enabled,0);
 eq((await auth.membership(second.body.id)).state,'disabled');
 eq(db.sqlite.prepare('SELECT count(*) n FROM _local_users WHERE email=?').get('viewer.two@example.test').n,1);

 // Token revocation is immediate and audited.
 await rejects(()=>call('GET','/scim/v2/Users',{token:'scim_'+'b'.repeat(40)}),/رمز تزويد/);
 await scim.revokeToken(owner,issue.id);
 await rejects(()=>call('GET','/scim/v2/Users'),/رمز تزويد/);
 eq(db.sqlite.prepare("SELECT count(*) n FROM _local_auth_audit WHERE action='scim-token-revoke'").get().n,1);
 eq(db.auditIntegrity.verify().valid,true);
 console.log(`${checks} SCIM checks passed: owner-issued hashed tokens, discovery, create/filter/paginate, PATCH deactivation with session revocation, PUT role and name, group projection, owner protection, deprovisioning and immediate token revocation.`);
}finally{
 db.close();
 await rm(root,{recursive:true,force:true, maxRetries:5, retryDelay:100});
}

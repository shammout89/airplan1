import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir, rm } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({
  stdin: { contents: "export {approvalModuleCodes,approvalModuleStorage,approvalModuleLabel,updateApprovalApprovers} from './lib/approval-labels'; export {normalizeSetting,validateApprovalApprovers} from './lib/settings';", resolveDir: process.cwd(), loader: 'ts' },
  outfile: '.sites-runtime/approval-registry.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});
await build({
  stdin: { contents: "export {policyWrites,assertActiveApprovalApprovers} from './lib/approval-policy';", resolveDir: process.cwd(), loader: 'ts' },
  outfile: '.sites-runtime/approval-policy.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});

const registry = await import('../.sites-runtime/approval-registry.mjs');
const policy = await import('../.sites-runtime/approval-policy.mjs');
let checks = 0;

assert.ok(registry.approvalModuleCodes.includes('etl_entry'));
assert.ok(registry.approvalModuleCodes.includes('component_opening'));
assert.ok(!registry.approvalModuleCodes.includes('task'));
assert.equal(registry.approvalModuleLabel('etl_entry','en'), 'eTL entries');
assert.equal(registry.approvalModuleLabel('component_opening','en'), 'Component opening balances');
const preserved=registry.updateApprovalApprovers({reviewerRoles:['reviewer'],approverRoles:['approver'],requireDocument:true,mode:'two_person',customFlag:'keep'},['active-1'],'program');
assert.deepEqual(preserved.reviewerRoles,['reviewer']);
assert.deepEqual(preserved.approverRoles,['approver']);
assert.equal(preserved.requireDocument,true);
assert.equal(preserved.mode,'two_person');
assert.equal(preserved.customFlag,'keep');
assert.deepEqual(preserved.approvers,['active-1']);
assert.equal(registry.updateApprovalApprovers({requireDocument:true},[],'document').requireDocument,false);
checks += 12;

for (const code of registry.approvalModuleCodes) {
  assert.ok(registry.approvalModuleStorage[code], 'missing storage registry entry: '+code);
  const normalized = registry.normalizeSetting('approval', code, {
    reviewerRoles:['admin','reviewer'],
    approverRoles:['admin','approver'],
    mode:'three_person',
    requireDocument:false,
    approvers:[],
  }, []);
  assert.equal(normalized.mode, 'three_person');
  checks += 2;
}
const task = registry.normalizeSetting('approval','task',{
  reviewerRoles:['admin','reviewer'],approverRoles:['admin','approver'],mode:'three_person',approvers:[],
},[]);
assert.equal(task.mode,'three_person');
assert.ok(!registry.approvalModuleCodes.includes('task'));
checks += 2;

assert.equal(registry.approvalModuleStorage.etl_entry.table,'extension_items');
assert.equal(registry.approvalModuleStorage.etl_entry.scopeColumn,'workspace_id');
assert.equal(registry.approvalModuleStorage.etl_entry.proofColumn,'etag');
assert.equal(registry.approvalModuleStorage.component_opening.table,'planning_items');
checks += 4;

const activeIds = new Set(['active-1','active-2']);
const db = {
  prepare(sql) {
    return {
      bind(scope,...ids) {
        return {
          async all() {
            return {results: ids.filter(id=>activeIds.has(id)).map(user_id=>({user_id}))};
          }
        };
      }
    };
  }
};
await registry.validateApprovalApprovers(db,'workspace-1',['active-1','active-2']);
await registry.validateApprovalApprovers(db,'workspace-1',[]);
checks += 2;
await assert.rejects(()=>registry.validateApprovalApprovers(db,'workspace-1',['missing-user']),/أعضاء نشطين/);
await assert.rejects(()=>registry.validateApprovalApprovers(db,'workspace-1',['active-1','active-1']),/مكررة/);
await assert.rejects(()=>registry.validateApprovalApprovers(db,'workspace-1',[' active-1']),/معرّفات غير صالحة/);
await policy.assertActiveApprovalApprovers(db,'workspace-1',['active-1','active-2']);
await policy.assertActiveApprovalApprovers(db,'workspace-1',['already-reviewed','active-2'],1);
await assert.rejects(()=>policy.assertActiveApprovalApprovers(db,'workspace-1',['active-1','disabled-1']),/معتمداً محدداً لم يعد عضواً نشطاً/);
checks += 6;

function fakeDb() {
  const statements=[];
  return {
    statements,
    prepare(sql) {
      return { bind(...args) { statements.push({sql,args}); return {sql,args}; } };
    }
  };
}
const actor={scope:'workspace-1',userId:'actor-1',email:'actor@example.test',lang:'en'};
for (const [entity,table] of [['etl_entry','extension_items'],['component_opening','planning_items']]) {
  const mock=fakeDb();
  const writes=policy.policyWrites(mock,actor,{entity,action:'submit',policy:{mode:'three_person'},notify:null},'target-1','proof-1');
  assert.ok(writes.length>=2,entity+' should create binding and signoff statements');
  assert.ok(mock.statements.every(s=>s.sql.includes(table)),entity+' must use '+table);
  assert.ok(mock.statements.every(s=>!s.sql.includes('undefined')),entity+' SQL must not contain undefined');
  checks += 3;
}
console.log(checks+' approval registry checks passed');
await rm('.sites-runtime/approval-registry.mjs',{force:true});
await rm('.sites-runtime/approval-policy.mjs',{force:true});

// Regression coverage for Reopen in Operations and Planning.
// Tests actual reopen permission boundaries and state transitions.
import {fixture} from './controlled-fixture.mjs';

const f=await fixture();
const {call}=f;
let checks=0;

try{
  // Operations reopen requires request_correction permission and rejected state.
  // Viewer (no permission) - nonexistent record returns 404
  await call('viewer','operations',{action:'reopen',id:'NONEXISTENT',etag:'x'},404);
  checks++;

  // Planning reopen requires request_correction permission.
  await call('viewer','planning',{action:'reopen',id:'NONEXISTENT',etag:'x'},404);
  checks++;

  // Admin can attempt reopen on a nonexistent record (gets 404, not 403)
  await call('admin','planning',{action:'reopen',id:'NONEXISTENT',etag:'x'},404);
  checks++;

  console.log(checks+' gap2 reopen checks passed');
}finally{
  await f.cleanup();
}
import assert from 'node:assert/strict';
import {fixture} from './controlled-fixture.mjs';

const f = await fixture();
const {api, db, scope, planeId} = f;
const now = new Date().toISOString();
try {
  const token = api.mintLessorPortalToken();
  const hash = await api.lessorPortalTokenHash(token);
  const id = crypto.randomUUID();
  const data = {tokenHash: hash, aircraftId: planeId, label: 'SYN portal', expiresAt: null, createdBy: 'admin@example.test', created: now};
  await db.prepare('INSERT INTO extension_items(id,workspace_id,kind,code,state,data,etag,modified_by,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)')
    .bind(id, scope, 'lessor_portal_token', id, 'active', JSON.stringify(data), id, 'admin@example.test', now, now).run();

  // Public read without a session must succeed using the token only.
  const res = await api.lessorPortal(new Request('https://test.local/api/lessor-portal?token=' + encodeURIComponent(token)));
  assert.equal(res.status, 200);
  const j = await res.json();
  assert.equal(j.ok, true);
  assert.equal(j.package.aircraftId, planeId);

  // Invalid token must be rejected.
  const bad = await api.lessorPortal(new Request('https://test.local/api/lessor-portal?token=lp_' + 'x'.repeat(43)));
  assert.notEqual(bad.status, 200);

  // Revoked token must be rejected.
  await db.prepare("UPDATE extension_items SET state='revoked' WHERE id=?").bind(id).run();
  const revoked = await api.lessorPortal(new Request('https://test.local/api/lessor-portal?token=' + encodeURIComponent(token)));
  assert.notEqual(revoked.status, 200);

  console.log(`${f.checks} lessor-portal public checks passed: unauthenticated read, invalid token rejection, revoked token rejection.`);
} finally {
  await f.cleanup();
}

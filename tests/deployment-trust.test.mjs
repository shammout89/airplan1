import assert from 'node:assert/strict';
import {
  D1_PREVIEW_ACK,
  DEPLOYMENT_BLOCKED_MESSAGE,
  deploymentTrust,
  isHostedPreviewHost,
  sanitizeIngressHeaders,
  trustPlatformIdentity,
} from '../lib/deployment-trust.mjs';

let checks = 0;
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const ok = (value, message) => { assert(value, message); checks++; };

// F-02: D1/Cloudflare fails closed by default.
{
  const blocked = deploymentTrust({ env: {}, dev: false, hostname: 'aeroplan.example.com' });
  eq(blocked.allowed, false, 'D1 production default is blocked');
  eq(blocked.status, 503, 'blocked status is 503');
  eq(blocked.message, DEPLOYMENT_BLOCKED_MESSAGE, 'blocked message explains decision');
  ok(/Cloudflare\/D1/.test(blocked.message), 'blocked message names D1');

  const wrongAck = deploymentTrust({ env: { AEROPLAN_D1_PREVIEW_ACK: 'yes' }, dev: false, hostname: 'aeroplan.example.com' });
  eq(wrongAck.allowed, false, 'wrong acknowledgement stays blocked');

  const ack = deploymentTrust({ env: { AEROPLAN_D1_PREVIEW_ACK: D1_PREVIEW_ACK }, dev: false, hostname: 'aeroplan.example.com' });
  eq(ack.allowed, true, 'explicit preview acknowledgement allows worker');
  eq(ack.mode, 'd1-preview', 'acknowledged mode is preview');

  const dev = deploymentTrust({ env: {}, dev: true, hostname: 'aeroplan.example.com' });
  eq(dev.allowed, true, 'local development is allowed');
  for (const hostname of ['localhost', '127.0.0.1', '::1']) {
    const local = deploymentTrust({ env: {}, dev: false, hostname });
    eq(local.allowed, true, `local preview host allowed: ${hostname}`);
  }

  // Managed ChatGPT Sites hostnames work without repository-external variables.
  for (const hostname of ['chatgpt.site', 'airplan1.workspace.chatgpt.site', 'site.openai.chatgpt.site']) {
    const hosted = deploymentTrust({ env: {}, dev: false, hostname });
    eq(hosted.allowed, true, `managed hosted preview allowed: ${hostname}`);
    eq(hosted.mode, 'hosted-preview', `managed hosted preview mode: ${hostname}`);
    eq(isHostedPreviewHost(hostname), true, `hosted host detected: ${hostname}`);
  }
  for (const hostname of ['evilchatgpt.site', 'chatgpt.site.evil.test', 'airplan1.example.com']) {
    eq(isHostedPreviewHost(hostname), false, `non-platform host rejected: ${hostname}`);
    const blockedHost = deploymentTrust({ env: {}, dev: false, hostname });
    eq(blockedHost.allowed, false, `non-platform host stays fail-closed: ${hostname}`);
  }
}

// F-03: identity headers are denied unless the deployment trusts the platform.
{
  eq(trustPlatformIdentity({ env: {}, dev: false }), false, 'platform identity untrusted by default');
  eq(trustPlatformIdentity({ env: {}, dev: true }), true, 'development identity trusted');
  eq(trustPlatformIdentity({ env: { AEROPLAN_TRUSTED_IDENTITY_SOURCE: 'platform' }, dev: false }), true, 'explicit platform source trusted');
  eq(trustPlatformIdentity({ env: { AEROPLAN_TRUSTED_IDENTITY_SOURCE: 'other' }, dev: false }), false, 'unknown identity source rejected');
  eq(trustPlatformIdentity({ env: {}, dev: false, hostname: 'airplan1.workspace.chatgpt.site' }), true, 'managed hosted preview trusts platform identity');
  eq(trustPlatformIdentity({ env: {}, dev: false, hostname: 'airplan1.example.com' }), false, 'custom hostname needs explicit identity trust');
  eq(trustPlatformIdentity({ env: { AEROPLAN_TRUSTED_IDENTITY_SOURCE: 'platform' }, dev: false, hostname: 'airplan1.example.com' }), true, 'custom hostname opts in explicitly');
  eq(trustPlatformIdentity({ env: { AEROPLAN_TRUSTED_IDENTITY_SOURCE: 'other' }, dev: false, hostname: 'airplan1.workspace.chatgpt.site' }), false, 'wrong identity source fails closed on hosted preview');

  const forged = new Headers({
    'oai-authenticated-user-id': 'forged-owner',
    'oai-authenticated-user-email': 'owner@example.test',
    'oai-authenticated-user-full-name': 'Forged',
    'oai-authenticated-user-full-name-encoding': 'percent-encoded-utf-8',
    'oai-other': 'x',
    'x-oai-user': 'x',
    'x-forwarded-for': '203.0.113.9',
    'x-forwarded-host': 'evil.test',
    forwarded: 'for=203.0.113.9',
    'x-vinext-route': '/api/data',
    'x-request-id': 'request-12345678',
    authorization: 'Bearer keep-me',
  });

  const stripped = sanitizeIngressHeaders(forged, { trustIdentityHeaders: false });
  ok(stripped, 'untrusted request headers change');
  for (const name of ['oai-authenticated-user-id', 'oai-authenticated-user-email', 'oai-authenticated-user-full-name', 'oai-authenticated-user-full-name-encoding', 'oai-other', 'x-oai-user', 'x-forwarded-for', 'x-forwarded-host', 'forwarded', 'x-vinext-route']) {
    eq(stripped.get(name), null, `untrusted header removed: ${name}`);
  }
  eq(stripped.get('x-request-id'), 'request-12345678', 'request id preserved');
  eq(stripped.get('authorization'), 'Bearer keep-me', 'authorization preserved');

  const trusted = sanitizeIngressHeaders(forged, { trustIdentityHeaders: true });
  ok(trusted, 'trusted request headers change');
  eq(trusted.get('oai-authenticated-user-id'), 'forged-owner', 'platform identity id kept when trusted');
  eq(trusted.get('oai-authenticated-user-email'), 'owner@example.test', 'platform identity email kept when trusted');
  eq(trusted.get('oai-authenticated-user-full-name'), 'Forged', 'platform full name kept when trusted');
  eq(trusted.get('oai-authenticated-user-full-name-encoding'), 'percent-encoded-utf-8', 'platform full-name encoding kept when trusted');
  for (const name of ['oai-other', 'x-oai-user', 'x-forwarded-for', 'x-forwarded-host', 'forwarded', 'x-vinext-route']) {
    eq(trusted.get(name), null, `unallowed header removed when trusted: ${name}`);
  }
  eq(sanitizeIngressHeaders(new Headers({ authorization: 'Bearer keep-me' })), null, 'clean request is not rebuilt');
}

console.log(`${checks} deployment trust checks passed (F-02 fail-closed guard + hosted preview, F-03 header trust boundary).`);

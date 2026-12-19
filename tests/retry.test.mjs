import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm, mkdir } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

await mkdir('.sites-runtime', { recursive: true });
await build({ entryPoints: ['lib/retry.ts'], outfile: '.sites-runtime/retry.mjs', bundle: true, platform: 'node', format: 'esm' });
const { retryAsync } = await import('../.sites-runtime/retry.mjs');

let checks = 0;

// 1. succeeds on first attempt
{
  let calls = 0;
  const r = await retryAsync(async () => { calls++; return 42; }, 3, 1);
  assert.equal(r, 42);
  assert.equal(calls, 1);
  checks++;
}

// 2. retries on failure then succeeds
{
  let calls = 0;
  const r = await retryAsync(async () => { calls++; if (calls < 3) throw new Error('boom'); return 'ok'; }, 3, 1);
  assert.equal(r, 'ok');
  assert.equal(calls, 3);
  checks++;
}

// 3. throws after all attempts fail
{
  let calls = 0;
  let thrown = null;
  try { await retryAsync(async () => { calls++; throw new Error('fail'); }, 3, 1); }
  catch (e) { thrown = e; }
  assert.ok(thrown);
  assert.equal(calls, 3);
  checks++;
}

// 4. single attempt
{
  let calls = 0;
  let thrown = null;
  try { await retryAsync(async () => { calls++; throw new Error('x'); }, 1, 1); }
  catch (e) { thrown = e; }
  assert.ok(thrown);
  assert.equal(calls, 1);
  checks++;
}

console.log(`${checks} retry tests passed.`);

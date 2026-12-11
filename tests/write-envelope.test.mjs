// Structural validation for every remaining JSON write endpoint (P1 gap).
//
// Before this change 36 routes called `await req.json()` directly, so a body that
// was not JSON at all, a bare array, or a 200 MB payload reached authorization and
// the domain normalizers. These checks pin the shared envelope behaviour and, just
// as important, fail when a route goes back to reading JSON unvalidated.
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';
import {readFileSync, readdirSync, statSync} from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// lib/payload.ts is TypeScript; bundle it the way the other domain tests do.
await mkdir('.sites-runtime', {recursive: true});
await build({
  stdin: {
    contents: `export {readWriteBody, PayloadError, MAX_WRITE_BODY_BYTES} from './lib/payload';`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  outfile: '.sites-runtime/write-envelope.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm',
});
const {readWriteBody, PayloadError, MAX_WRITE_BODY_BYTES} = await import('../.sites-runtime/write-envelope.mjs');

const root = fileURLToPath(new URL('..', import.meta.url));
const request = (body, headers = {}) =>
  new Request('http://localhost/api/test', {method: 'POST', body, headers: {'content-type': 'application/json', ...headers}});

const json = (value) => request(JSON.stringify(value));

// 1. a well-formed envelope passes and unknown fields survive untouched
const saved = {action: 'save', id: 'abc', etag: 'r1', data: {name: 'طائرة'}, extra: 42, nested: {a: [1, 2]}};
assert.deepEqual(await readWriteBody(json(saved)), saved);

// 2. a body without any optional field is still valid
assert.deepEqual(await readWriteBody(json({rows: []})), {rows: []});

// 3. invalid JSON is a 400 with a precise message
await assert.rejects(readWriteBody(request('{not json')), (error) => {
  assert.ok(error instanceof PayloadError);
  assert.equal(error.status, 400);
  assert.match(error.message, /JSON غير صالح/);
  return true;
});

// 4. arrays, null and scalars are rejected: a write body must be an object
for (const value of [[], null, 'text', 7, true]) {
  await assert.rejects(readWriteBody(json(value)), (error) => {
    assert.equal(error.status, 400, `body ${JSON.stringify(value)} should be a 400`);
    return true;
  });
}

// 5. structural field types are checked, unsupported actions are not
for (const value of [{action: 'x'.repeat(81)}, {id: 12}, {etag: {}}, {action: ['save']}]) {
  await assert.rejects(readWriteBody(json(value)), (error) => {
    assert.equal(error.status, 400, `body ${JSON.stringify(value)} should be a 400`);
    return true;
  });
}
assert.deepEqual(await readWriteBody(json({action: 'join_aircraft_engine_inspection', id: null})), {action: 'join_aircraft_engine_inspection', id: null});

// 6. oversized payloads fail before parsing, by declared length and by real size
const declared = request('{"a":1}', {'content-length': String(MAX_WRITE_BODY_BYTES + 1)});
await assert.rejects(readWriteBody(declared), (error) => {
  assert.equal(error.status, 413);
  return true;
});
const huge = JSON.stringify({data: 'x'.repeat(MAX_WRITE_BODY_BYTES + 10)});
await assert.rejects(readWriteBody(request(huge)), (error) => {
  assert.equal(error.status, 413);
  return true;
});

// 7. every JSON write route goes through the shared reader
function walk(dir, out = []) {
  for (const entry of readdirSync(path.join(root, dir)).sort()) {
    const rel = `${dir}/${entry}`;
    if (statSync(path.join(root, rel)).isDirectory()) walk(rel, out);
    else if (rel.endsWith('/route.ts')) out.push(rel);
  }
  return out;
}
const routes = walk('app/api');
const rawReaders = routes.filter((file) => {
  const text = readFileSync(path.join(root, file), 'utf8');
  return /await (req|request)\.json\(\)/.test(text);
});
assert.deepEqual(rawReaders, [], `routes still read JSON without validation: ${rawReaders.join(', ')}`);
const validated = routes.filter((file) => /readWriteBody|readJson/.test(readFileSync(path.join(root, file), 'utf8')));
assert.ok(validated.length >= 42, `only ${validated.length} routes validate their body`);

// 8. the shared reader is exported with the documented ceiling
assert.equal(MAX_WRITE_BODY_BYTES, 4 * 1024 * 1024);

console.log(
  `${12} write-envelope checks passed: object-only bodies (400 for malformed JSON, arrays, null, scalars and wrong field types), ` +
    `413 by declared and real size, unknown fields preserved, unsupported actions left to the route, ` +
    `${validated.length}/${routes.length} routes validated and 0 reading JSON unvalidated.`,
);

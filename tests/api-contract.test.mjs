// API contract and supply-chain checks (P3).
// The OpenAPI document is generated from the route files, so these assertions
// also prove the committed surface matches the implementation. The SBOM check
// runs npm's own generator against the installed production tree.
import {buildSpec, checkSpec, routeOperations, authFor} from '../scripts/api-spec.mjs';
import {buildSbom, checkSbom} from '../scripts/sbom.mjs';
import assert from 'node:assert/strict';


const {problems, stats, spec} = checkSpec();
assert.deepEqual(problems, [], `API spec problems:\n${problems.join('\n')}`);
assert.ok(stats.operations >= 85, `only ${stats.operations} operations`);

const operations = routeOperations();
assert.equal(stats.operations, operations.length, 'operation count must equal the handlers found in app/api');
assert.ok(operations.every((o) => o.path.startsWith('/api/')));

assert.equal(authFor('/api/ingest/oooi'), 'ingestToken');
assert.equal(authFor('/api/backup-service'), 'serviceToken');
assert.equal(authFor('/api/system-service'), 'serviceToken');
assert.equal(authFor('/api/data'), 'sessionCookie');
assert.deepEqual(spec.paths['/api/ingest/oooi'].post.security, [{ingestToken: []}]);
assert.deepEqual(spec.paths['/api/data'].get.security, [{sessionCookie: []}]);

const ids = new Set(operations.map((o) => `${o.method} ${o.path}`));
assert.equal(ids.size, operations.length, 'no duplicate method+path pairs');
assert.ok(Object.values(spec.paths).every((methods) => Object.values(methods).every((op) => op.responses['200'])));
assert.equal(spec.components.securitySchemes.sessionCookie.name, 'aeroplan_session');

// Request bodies: one shared envelope, documented for every method that takes one.
const envelope = spec.components.schemas.WriteEnvelope;
assert.equal(envelope.additionalProperties, true, 'WriteEnvelope must stay open for kind-specific fields');
assert.equal(envelope.properties.action.maxLength, 80);
assert.equal(envelope.properties.id.maxLength, 200);
const withBody = operations.filter((o) => ['POST', 'PUT', 'PATCH'].includes(o.method));
const withoutBody = operations.filter((o) => !['POST', 'PUT', 'PATCH'].includes(o.method));
assert.ok(withBody.length >= 54, `expected at least 54 body operations, found ${withBody.length}`);
for (const op of withBody) {
  const ref = spec.paths[op.path][op.method.toLowerCase()].requestBody?.content?.['application/json']?.schema?.$ref;
  assert.equal(ref, '#/components/schemas/WriteEnvelope', `${op.method} ${op.path} must reference the shared envelope`);
}
for (const op of withoutBody) {
  assert.equal(spec.paths[op.path][op.method.toLowerCase()].requestBody, undefined, `${op.method} ${op.path} must not document a body`);
}
assert.ok(buildSpec().info.version, 'spec must carry the release version');

const {bom, supplemented} = buildSbom();
const sbom = checkSbom(bom);
assert.deepEqual(sbom.problems, [], `SBOM problems:\n${sbom.problems.join('\n')}`);
assert.ok(sbom.stats.components >= 100, `only ${sbom.stats.components} components`);
assert.ok(sbom.stats.direct >= 25, `only ${sbom.stats.direct} direct dependencies`);
assert.deepEqual(new Set(supplemented), new Set(['next', 'react', 'react-dom', 'zod']));

console.log(
  `${20} API contract and SBOM checks passed: ${stats.operations} operations over ${stats.paths} paths match the route files, ` +
    `${withBody.length} documented request bodies on the shared envelope, ` +
    `security classified per surface, ${sbom.stats.components} SBOM components (${sbom.stats.direct} direct, ` +
    `${supplemented.length} completed from the lockfile).`,
);

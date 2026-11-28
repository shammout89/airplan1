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
assert.ok(buildSpec().info.version, 'spec must carry the release version');

const {bom, supplemented} = buildSbom();
const sbom = checkSbom(bom);
assert.deepEqual(sbom.problems, [], `SBOM problems:\n${sbom.problems.join('\n')}`);
assert.ok(sbom.stats.components >= 100, `only ${sbom.stats.components} components`);
assert.ok(sbom.stats.direct >= 25, `only ${sbom.stats.direct} direct dependencies`);
assert.deepEqual(new Set(supplemented), new Set(['next', 'react', 'react-dom', 'zod']));

console.log(
  `${12} API contract and SBOM checks passed: ${stats.operations} operations over ${stats.paths} paths match the route files, ` +
    `security classified per surface, ${sbom.stats.components} SBOM components (${sbom.stats.direct} direct, ` +
    `${supplemented.length} completed from the lockfile).`,
);

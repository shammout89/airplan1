// API surface generator and gate (P3: versioned contract + OpenAPI).
//
// The spec is generated from the route files themselves, so it cannot drift
// from the implementation: CI fails when docs/openapi.json is stale. It
// documents the surface (path, method, security scheme, tags, responses) and
// deliberately does not invent request schemas — the payload contracts live in
// lib/payload.ts (zod) and docs/INTEGRATION_CONTRACT_0_11.md.
//
// npm run api:spec     regenerate docs/openapi.json
// npm run check:api-spec   fail when it is stale or structurally invalid
import {readFileSync, readdirSync, statSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const SPEC_FILE = 'docs/openapi.json';
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

function walk(dir, out = []) {
  for (const entry of readdirSync(path.join(root, dir)).sort()) {
    const rel = `${dir}/${entry}`;
    if (statSync(path.join(root, rel)).isDirectory()) walk(rel, out);
    else if (rel.endsWith('/route.ts')) out.push(rel);
  }
  return out;
}

// Which credential protects an operation. Session is the default; the three
// service surfaces accept a bearer token and never a browser cookie.
export function authFor(apiPath) {
  if (apiPath === '/api/ingest/oooi') return 'ingestToken';
  if (apiPath === '/api/backup-service' || apiPath === '/api/system-service') return 'serviceToken';
  return 'sessionCookie';
}

export function routeOperations() {
  const operations = [];
  for (const file of walk('app/api')) {
    const apiPath = '/api' + file.slice('app/api'.length, -'/route.ts'.length);
    const text = read(file);
    for (const method of METHODS) {
      if (!new RegExp(`export (async )?function ${method}\\b`).test(text)) continue;
      operations.push({method, path: apiPath, routeFile: file, auth: authFor(apiPath), tag: apiPath.split('/')[2] ?? 'root'});
    }
  }
  return operations.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
}

// Methods that carry a JSON body. The surface is uniform because lib/payload.ts
// enforces one envelope (writeEnvelopeSchema) on every write route, so the
// document points at that single schema instead of inventing per-route shapes.
const BODY_METHODS = new Set(['POST', 'PUT', 'PATCH']);
const operationId = ({method, path: apiPath}) =>
  method.toLowerCase() + apiPath.replace(/^\/api\/?/, '').split('/').filter(Boolean).map((s) => s.replace(/[^a-zA-Z0-9]/g, '_')).map((s, i) => (i === 0 ? s : s[0].toUpperCase() + s.slice(1))).join('') || 'root';

export function buildSpec() {
  const release = JSON.parse(read('release.json'));
  const operations = routeOperations();
  const routeFileCount = new Set(operations.map((operation) => operation.routeFile)).size;
  const paths = {};
  for (const operation of operations) {
    paths[operation.path] ??= {};
    paths[operation.path][operation.method.toLowerCase()] = {
      operationId: operationId(operation),
      summary: `${operation.method} ${operation.path}`,
      description: `Generated from ${operation.routeFile}. Request and response payloads are validated by lib/payload.ts and described in docs/INTEGRATION_CONTRACT_0_11.md.`,
      tags: [operation.tag],
      security: [{[operation.auth]: []}],
      ...(BODY_METHODS.has(operation.method)
        ? {
            requestBody: {
              required: true,
              description:
                'JSON object validated by lib/payload.ts (writeEnvelopeSchema): no array, null or scalar, action ≤ 80 chars, ' +
                'id/etag/expectedRevision ≤ 200 chars, everything else is passed to the route normalizers. Bodies above 4 MiB are rejected with 413.',
              content: {'application/json': {schema: {$ref: '#/components/schemas/WriteEnvelope'}}},
            },
          }
        : {}),
      responses: {
        200: {
          description: 'Success (JSON unless the route streams a document)',
          headers: {'X-Request-Id': {description: 'Correlation id echoed by the server', schema: {type: 'string'}}},
          content: {'application/json': {schema: {type: 'object'}}},
        },
        400: {description: 'Invalid payload or business-rule rejection'},
        401: {description: 'Missing, expired or revoked credential'},
        403: {description: 'Authenticated but not permitted, or cross-origin mutation rejected'},
        404: {description: 'Record or route not found'},
        409: {description: 'Revision conflict or state change'},
        429: {description: 'Rate limit exceeded (see Retry-After)'},
        503: {description: 'Configuration or dependency unavailable'},
      },
    };
  }
  const tags = [...new Set(operations.map((o) => o.tag))].sort().map((name) => ({name}));
  return {
    openapi: '3.1.0',
    info: {
      title: 'AeroPlan API',
      version: release.version,
      description:
        `Generated surface of the AeroPlan HTTP API: ${routeFileCount} route files under app/api, session-cookie access for the UI and bearer-token access for the ` +
        'ingest, backup and system service surfaces. Bodies are validated by zod schemas in lib/payload.ts; field-level contracts are in ' +
        'docs/INTEGRATION_CONTRACT_0_11.md. This document is produced by scripts/api-spec.mjs and must be committed when the surface changes.',
    },
    servers: [{url: '{baseUrl}', variables: {baseUrl: {default: 'https://aeroplan.local', description: 'Deployment origin'}}}],
    tags,
    components: {
      securitySchemes: {
        sessionCookie: {type: 'apiKey', in: 'cookie', name: 'aeroplan_session', description: 'HttpOnly, SameSite=Strict session cookie issued by /auth/login'},
        ingestToken: {type: 'http', scheme: 'bearer', description: 'Per-source ingest token (hashed at rest, revocable)'},
        serviceToken: {type: 'http', scheme: 'bearer', description: 'Backup or system service token from the server environment (>= 40 chars)'},
      },
      schemas: {
        WriteEnvelope: {
          type: 'object',
          required: [],
          properties: {
            action: {type: ['string', 'null'], maxLength: 80},
            id: {type: ['string', 'null'], maxLength: 200},
            etag: {type: ['string', 'null'], maxLength: 200},
            expectedRevision: {type: ['string', 'null'], maxLength: 200},
            data: {description: 'Kind-specific payload, validated by the route normalizers'},
          },
          additionalProperties: true,
        },
      },
    },
    paths,
  };
}

const serialize = (spec) => JSON.stringify(spec, null, 2) + '\n';

export function checkSpec() {
  const problems = [];
  const spec = buildSpec();
  const text = serialize(spec);
  let committed = null;
  try {
    committed = read(SPEC_FILE);
  } catch {
    problems.push(`${SPEC_FILE} is missing; run npm run api:spec`);
  }
  if (committed !== null && committed !== text) problems.push(`${SPEC_FILE} is stale; run npm run api:spec and commit the result`);

  const operations = Object.entries(spec.paths).flatMap(([p, methods]) =>
    Object.entries(methods).map(([method, op]) => ({path: p, method, op})),
  );
  const ids = new Set();
  for (const {path: p, method, op} of operations) {
    if (!p.startsWith('/api/')) problems.push(`${method.toUpperCase()} ${p} is not under /api/`);
    if (ids.has(op.operationId)) problems.push(`duplicate operationId ${op.operationId}`);
    ids.add(op.operationId);
    if (!op.security?.[0] || !spec.components.securitySchemes[Object.keys(op.security[0])[0]]) {
      problems.push(`${method.toUpperCase()} ${p} has no known security scheme`);
    }
    if (!op.responses?.['200']) problems.push(`${method.toUpperCase()} ${p} has no 200 response`);
    if (BODY_METHODS.has(method.toUpperCase())) {
      const ref = op.requestBody?.content?.['application/json']?.schema?.$ref;
      if (ref !== '#/components/schemas/WriteEnvelope') problems.push(`${method.toUpperCase()} ${p} does not reference the shared WriteEnvelope schema`);
    } else if (op.requestBody) {
      problems.push(`${method.toUpperCase()} ${p} documents a body although it takes none`);
    }
  }
  if (operations.length < 85) problems.push(`only ${operations.length} operations generated, expected at least 85`);
  return {problems, stats: {operations: operations.length, paths: Object.keys(spec.paths).length, tags: spec.tags.length, version: spec.info.version}, spec, text};
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.includes('--write')) {
    const {spec, stats} = checkSpec();
    writeFileSync(path.join(root, SPEC_FILE), serialize(spec));
    console.log(`wrote ${SPEC_FILE}: ${stats.operations} operations across ${stats.paths} paths for ${stats.version}`);
  } else {
    const {problems, stats} = checkSpec();
    if (problems.length) {
      console.error(`API spec check failed:\n- ${problems.join('\n- ')}`);
      process.exit(1);
    }
    console.log(`API spec OK: ${stats.operations} operations across ${stats.paths} paths, ${stats.tags} tags, version ${stats.version}; ${SPEC_FILE} is current`);
  }
}

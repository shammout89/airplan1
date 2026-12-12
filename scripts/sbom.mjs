// Production dependency SBOM (P3: supply chain).
//
// Generates a CycloneDX bill of materials for the installed production tree with
// npm's own `npm sbom`, then refuses to accept a result that is empty, lacks
// versions, or omits a direct production dependency from package.json. Nothing
// here needs the network: npm reads the installed tree and the lockfile.
//
// npm run sbom        write docs/sbom.cdx.json (commit it with release changes)
// npm run check:sbom  validate without writing
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(path.join(root, file), 'utf8');
const OUT = 'docs/sbom.cdx.json';

// npm 11 omits a few direct production packages from the component list (in this
// repository `next`, `react`, `react-dom` and `zod`, in both CycloneDX and SPDX
// output) even though the lockfile and the installed tree contain them. The SBOM
// is completed from package-lock.json so the document is not silently incomplete;
// supplemented entries are marked with a property instead of being disguised.
function supplement(bom) {
  const pkg = JSON.parse(read('package.json'));
  const lock = JSON.parse(read('package-lock.json'));
  const have = new Set((bom.components ?? []).map((c) => c.name));
  const rootRef = bom.metadata?.component?.['bom-ref'];
  const rootEntry = (bom.dependencies ?? []).find((d) => d.ref === rootRef);
  const added = [];
  for (const name of Object.keys(pkg.dependencies ?? {})) {
    if (have.has(name)) continue;
    const locked = lock.packages?.[`node_modules/${name}`];
    if (!locked?.version) continue;
    const ref = `${name}@${locked.version}`;
    const component = {
      'bom-ref': ref,
      type: 'library',
      name,
      version: locked.version,
      scope: 'required',
      purl: `pkg:npm/${name.replace('@', '%40')}@${locked.version}`,
      properties: [{name: 'aeroplan:source', value: 'package-lock.json (npm sbom omitted this direct dependency)'}],
    };
    if (typeof locked.integrity === 'string' && locked.integrity.startsWith('sha512-')) {
      component.hashes = [{alg: 'SHA-512', content: locked.integrity.slice('sha512-'.length)}];
    }
    bom.components = [...(bom.components ?? []), component];
    rootEntry?.dependsOn?.push(ref);
    bom.dependencies ??= [];
    bom.dependencies.push({ref, dependsOn: []});
    added.push(name);
  }
  bom.components.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  rootEntry?.dependsOn?.sort();
  return added;
}

export function buildSbom() {
  const npmExec = process.env.npm_execpath;
  const raw = npmExec
    ? execFileSync(process.execPath, [npmExec, 'sbom', '--sbom-format=cyclonedx', '--omit=dev', '--json'], { cwd: root, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] }).toString()
    : execFileSync('npm', ['sbom', '--sbom-format=cyclonedx', '--omit=dev', '--json'], { cwd: root, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], shell: true }).toString();
  const bom = JSON.parse(raw);
  const supplemented = supplement(bom);
  return {bom, text: JSON.stringify(bom, null, 2) + '\n', supplemented};
}

export function checkSbom(bom) {
  const problems = [];
  const pkg = JSON.parse(read('package.json'));
  const components = bom.components ?? [];
  if (bom.bomFormat !== 'CycloneDX') problems.push(`bomFormat is ${JSON.stringify(bom.bomFormat)}, expected CycloneDX`);
  if (!bom.specVersion) problems.push('specVersion is missing');
  if (components.length < 100) problems.push(`only ${components.length} components, expected at least 100`);
  const withoutVersion = components.filter((c) => !c.name || !c.version).map((c) => c.name ?? '(unnamed)');
  if (withoutVersion.length) problems.push(`${withoutVersion.length} components without a name or version: ${withoutVersion.slice(0, 5).join(', ')}`);
  const names = new Set(components.map((c) => c.name));
  const missing = Object.keys(pkg.dependencies ?? {}).filter((name) => !names.has(name));
  if (missing.length) problems.push(`${missing.length} direct production dependencies are absent from the SBOM: ${missing.slice(0, 5).join(', ')}`);
  if (!bom.dependencies?.length) problems.push('dependency graph is empty');
  return {
    problems,
    stats: {
      components: components.length,
      direct: Object.keys(pkg.dependencies ?? {}).length,
      graphEdges: bom.dependencies?.length ?? 0,
      missingDirect: missing,
      serialNumber: bom.serialNumber ?? null,
      specVersion: bom.specVersion,
    },
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const {bom, text, supplemented} = buildSbom();
  const {problems, stats} = checkSbom(bom);
  if (problems.length) {
    console.error(`SBOM check failed:\n- ${problems.join('\n- ')}`);
    process.exit(1);
  }
  if (process.argv.includes('--write')) {
    writeFileSync(path.join(root, OUT), text);
    console.log(`wrote ${OUT}: ${stats.components} components (${stats.direct} direct), CycloneDX ${stats.specVersion}`);
  } else {
    console.log(
      `SBOM OK: CycloneDX ${stats.specVersion}, ${stats.components} components, ${stats.graphEdges} graph entries, every direct production dependency present` +
        (supplemented.length ? ` (completed from package-lock.json: ${supplemented.join(', ')})` : ''),
    );
  }
}

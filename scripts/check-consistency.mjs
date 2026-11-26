// Release metadata must have one source of truth (release.json) and the CSP text
// exists in the TypeScript and gateway layers; both are verified here.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFileSync(path.join(root, file), "utf8");
const problems = [];

const pkg = JSON.parse(read("package.json"));
const release = JSON.parse(read("release.json"));
const compose = read("compose.yaml");
const imageTag = /image:\s*aeroplan:([0-9]+\.[0-9]+\.[0-9]+)/.exec(compose)?.[1] ?? null;

if (pkg.name !== "aeroplan") problems.push(`package.json name is "${pkg.name}", expected "aeroplan"`);
if (pkg.version !== release.version) problems.push(`package.json ${pkg.version} != release.json ${release.version}`);
const lock = JSON.parse(read("package-lock.json"));
if (lock.name !== pkg.name || lock.packages?.[""]?.name !== pkg.name) problems.push("package-lock.json root name does not match package.json");
if (lock.version !== release.version || lock.packages?.[""]?.version !== release.version) {
  problems.push(`package-lock.json ${lock.version} != release.json ${release.version}`);
}
if (!imageTag) problems.push("compose.yaml has no aeroplan:<version> image tag");
else if (imageTag !== release.version) problems.push(`compose.yaml ${imageTag} != release.json ${release.version}`);

const cspOf = (text) => /DOCUMENT_CSP\s*=\s*(["'`])([\s\S]*?)\1\s*;/.exec(text)?.[2] ?? null;
const tsCsp = cspOf(read("lib/security-headers.ts"));
const gatewayCsp = cspOf(read("selfhost/server.mjs"));
if (!tsCsp) problems.push("lib/security-headers.ts has no DOCUMENT_CSP literal");
if (!gatewayCsp) problems.push("selfhost/server.mjs has no DOCUMENT_CSP literal");
if (tsCsp && gatewayCsp && tsCsp !== gatewayCsp) {
  problems.push("DOCUMENT_CSP differs between lib/security-headers.ts and selfhost/server.mjs");
}

// Proprietary licensing: the LICENSE file and the package metadata must agree,
// so a stray open-source header cannot slip in unnoticed.
const licenseField = pkg.license ?? null;
const lockLicense = lock.packages?.[""]?.license ?? null;
if (licenseField !== "UNLICENSED") {
  problems.push(`package.json license is ${JSON.stringify(licenseField)}, expected "UNLICENSED" (proprietary)`);
}
if (lockLicense !== licenseField) {
  problems.push(`package-lock.json root license ${JSON.stringify(lockLicense)} != package.json ${JSON.stringify(licenseField)}`);
}
let licenseText = "";
try {
  licenseText = read("LICENSE");
} catch {
  problems.push("LICENSE file is missing");
}
if (licenseText) {
  if (!/^PROPRIETARY/i.test(licenseText.trimStart())) problems.push("LICENSE must open with PROPRIETARY and its terms");
  if (!/All rights reserved/i.test(licenseText)) problems.push('LICENSE must state "All rights reserved"');
  const licenceBody = licenseText.split("---")[0];
  if (/\b(MIT License|Apache License|GNU (General|Lesser) Public License|BSD License)\b/i.test(licenceBody)) {
    problems.push("LICENSE body names an open-source licence although the project is proprietary");
  }
}

if (problems.length) {
  console.error("Consistency check failed:\n- " + problems.join("\n- "));
  process.exit(1);
}
console.log(`release ${release.version} consistent across package.json, release.json and compose.yaml; CSP identical in both layers; LICENSE proprietary and matching UNLICENSED metadata`);

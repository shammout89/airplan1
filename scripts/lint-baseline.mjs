// ESLint ratchet: the legacy files carry a large, documented error debt
// (mostly @typescript-eslint/no-explicit-any). CI must not accept new errors or
// warnings, while the existing debt stays visible and measurable.
// Update scripts/eslint-baseline.json only when the count genuinely drops.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const baselinePath = path.join(root, "scripts", "eslint-baseline.json");
const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));
const eslint = path.join(root, "node_modules", "eslint", "bin", "eslint.js");

const run = spawnSync(process.execPath, [eslint, ".", "-f", "json"], {
  cwd: root,
  encoding: "utf8",
  maxBuffer: 128 * 1024 * 1024,
});

let report;
try {
  report = JSON.parse(run.stdout || "[]");
} catch {
  console.error("ESLint did not return JSON. Exit status:", run.status);
  console.error(run.stderr || run.stdout);
  process.exit(1);
}
if (!Array.isArray(report) || report.length === 0) {
  console.error("ESLint returned no results. Exit status:", run.status, "stderr:", run.stderr);
  process.exit(1);
}

let errors = 0;
let warnings = 0;
let filesWithErrors = 0;
for (const file of report) {
  errors += file.errorCount;
  warnings += file.warningCount;
  if (file.errorCount > 0) filesWithErrors++;
}

console.log(
  `ESLint: ${errors} errors, ${warnings} warnings in ${filesWithErrors}/${report.length} files; baseline ${baseline.errors}/${baseline.warnings}`,
);

const regressions = [];
if (errors > baseline.errors) regressions.push(`${errors - baseline.errors} new error(s)`);
if (warnings > baseline.warnings) regressions.push(`${warnings - baseline.warnings} new warning(s)`);
if (regressions.length) {
  console.error(`Lint baseline exceeded: ${regressions.join(", ")}. Fix the new findings instead of raising the baseline.`);
  if (warnings > baseline.warnings) {
    console.error("Warning details (file:line:column rule message):");
    for (const file of report) {
      for (const message of file.messages ?? []) {
        if (message.severity !== 1) continue;
        const location = `${file.filePath}:${message.line ?? 0}:${message.column ?? 0}`;
        console.error(`- ${location} ${message.ruleId ?? "unknown"} ${message.message}`);
      }
    }
  }
  process.exit(1);
}
process.exit(0);

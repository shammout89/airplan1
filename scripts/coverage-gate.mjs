// Coverage ratchet for the gateway layer (`selfhost/**`), which runs as source in
// production. The baseline is a measured figure, not a target: it may only go up.
// lib/*.ts is bundled by esbuild/vite for each test, so its coverage cannot be
// attributed to the source file here and is deliberately out of scope.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const summaryPath = path.join(root, "coverage", "coverage-summary.json");
const baselinePath = path.join(root, "scripts", "coverage-baseline.json");
const METRICS = ["lines", "statements", "functions", "branches"];
const TOLERANCE = 0.5; // percentage points of run-to-run noise

let summary;
try {
  summary = JSON.parse(readFileSync(summaryPath, "utf8")).total;
} catch {
  console.error(`No coverage summary at ${path.relative(root, summaryPath)}. Run "npm run test:coverage" first.`);
  process.exit(1);
}
const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));

const rows = METRICS.map((metric) => {
  const actual = Number(summary?.[metric]?.pct ?? 0);
  const recorded = Number(baseline[metric] ?? 0);
  return { metric, actual, recorded, ok: actual + TOLERANCE >= recorded };
});

for (const row of rows) {
  console.log(
    `${row.ok ? "ok  " : "FAIL"} ${row.metric.padEnd(10)} ${row.actual.toFixed(2).padStart(6)}%  baseline ${row.recorded.toFixed(2)}%`,
  );
}

const failing = rows.filter((row) => !row.ok);
if (failing.length) {
  console.error(
    `Coverage gate failed: ${failing.map((row) => `${row.metric} ${row.actual.toFixed(2)}% < ${row.recorded.toFixed(2)}%`).join(", ")}. ` +
      "Add the missing test coverage instead of lowering scripts/coverage-baseline.json.",
  );
  process.exit(1);
}
console.log(
  "Coverage gate passed (gateway layer). This measures executed lines in selfhost/**, not the whole product.",
);

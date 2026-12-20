import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../app/components/AirworthinessDirectives.tsx', import.meta.url), 'utf8');

let checks = 0;

// The import path must chunk the publications into 50-item batches.
assert.match(src, /const batchSize\s*=\s*50;/, 'batch size is 50');
checks++;
assert.match(src, /for\s*\(\s*let i\s*=\s*0;\s*i\s*<\s*publications\.length;\s*i\s*\+=\s*batchSize\s*\)/, 'loops over publications in batches');
checks++;
assert.match(src, /publications\.slice\(\s*i\s*,\s*i\s*\+\s*batchSize\s*\)/, 'slices each 50-item batch');
checks++;
assert.match(src, /action:\s*'pull-import'/, 'sends pull-import per batch');
checks++;
assert.match(src, /publications:\s*batch/, 'sends the sliced batch as publications');
checks++;

// Aggregated counters are reported to the user.
assert.match(src, /imported\.push\(\.\.\.\(j\.imported\s*\|\|\s*\[\]\)\)/, 'aggregates imported');
checks++;
assert.match(src, /skipped\.push\(\.\.\.\(j\.skipped\s*\|\|\s*\[\]\)\)/, 'aggregates skipped');
checks++;
assert.match(src, /failed\.push\(\.\.\.\(j\.failed\s*\|\|\s*\[\]\)\)/, 'aggregates failed');
checks++;

console.log(`${checks} AD feed batching UI checks passed.`);

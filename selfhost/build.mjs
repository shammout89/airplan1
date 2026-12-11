import {rm,writeFile} from 'node:fs/promises';
import {sourceFingerprint} from './build-fingerprint.mjs';
import {randomBytes} from 'node:crypto';

process.env.NODE_ENV='production';
process.env.__VINEXT_SHARED_BUILD_ID=randomBytes(16).toString('hex');
process.env.__VINEXT_SHARED_REVALIDATE_SECRET=randomBytes(32).toString('hex');
await rm('dist-node',{recursive:true,force:true, maxRetries:5, retryDelay:100});
const {createBuilder}=await import('vite');
await (await createBuilder({configFile:'selfhost/vite.config.ts',mode:'production'})).buildApp();

// The self-host timer runs the same AD feed pass as the worker cron. Bundle the
// shared module for Node so server.mjs never loads TypeScript at runtime.
const {build}=await import('esbuild');
await build({entryPoints:['lib/ad-publication-sync.ts'],outfile:'dist-node/ad-feed-sync.mjs',bundle:true,platform:'node',format:'esm',target:'node22',logLevel:'warning'});

await writeFile('dist-node/build-fingerprint.json',JSON.stringify(await sourceFingerprint())+'\n');

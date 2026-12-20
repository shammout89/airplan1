import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({ entryPoints: ['lib/ad-publications.ts'], outfile: '.sites-runtime/ad-federal-register.mjs', bundle: true, platform: 'node', format: 'esm' });
const M = await import('../.sites-runtime/ad-federal-register.mjs');
let checks = 0;

const feedUrl = 'https://www.federalregister.gov/api/v1/documents.json?conditions[term]=airworthiness+directive';
const publicResolve = async () => ['93.184.216.34'];
const jsonFetch = (body) => async () => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });

// Recorded Federal Register response: Transportation Department is listed first, FAA
// second, so authority preference must still resolve to FAA.
const recorded = {
  results: [
    {
      document_number: '2026-12345',
      title: 'Airworthiness Directives; Example Airplane Model',
      publication_date: '2026-11-20',
      abstract: 'Inspect the wing spar for cracks.',
      html_url: 'https://www.federalregister.gov/documents/2026/11/20/2026-12345/example',
      agencies: [{ name: 'Transportation Department' }, { name: 'Federal Aviation Administration' }],
      effective_on: '2026-12-01',
    },
    {
      document_number: '2026-12346',
      title: 'Airworthiness Directives; Second Example',
      publication_date: '2026-11-21',
      abstract: '',
      html_url: 'https://www.federalregister.gov/documents/2026/11/21/2026-12346/example',
      agencies: [{ name: 'Federal Aviation Administration' }],
      effective_on: '',
    },
  ],
};

// 1. recorded response normalizes into the AD publication contract
{
  const items = await M.fetchFederalRegisterFeed(feedUrl, { fetcher: jsonFetch(recorded), resolve: publicResolve });
  assert.equal(items.length, 2);
  assert.equal(items[0].authority, 'Federal Aviation Administration');
  assert.equal(items[0].directiveNumber, '2026-12345');
  assert.equal(items[0].directiveType, 'ad');
  assert.equal(items[0].issueDate, '2026-11-20');
  assert.equal(items[0].subject, 'Airworthiness Directives; Example Airplane Model');
  assert.equal(items[0].complianceMethod, 'Inspect the wing spar for cracks.');
  assert.equal(items[0].sourceReference, 'https://www.federalregister.gov/documents/2026/11/20/2026-12345/example');
  assert.equal(items[0].publishedAt, '2026-11-20');
  assert.equal(items[0].effectiveDate, '2026-12-01');
  checks++;
}

// 2. FAA is preferred even when Transportation Department is listed first
{
  const items = await M.fetchFederalRegisterFeed(feedUrl, { fetcher: jsonFetch(recorded), resolve: publicResolve });
  assert.equal(items[0].authority, 'Federal Aviation Administration');
  checks++;
}

// 3. a missing abstract falls back to the title
{
  const items = await M.fetchFederalRegisterFeed(feedUrl, { fetcher: jsonFetch(recorded), resolve: publicResolve });
  assert.equal(items[1].complianceMethod, 'Airworthiness Directives; Second Example');
  assert.equal(items[1].authority, 'Federal Aviation Administration');
  checks++;
}

// 4. more than 50 results are capped to 50
{
  const big = { results: Array.from({ length: 51 }, (_, i) => ({ ...recorded.results[0], document_number: '2026-' + (10000 + i) })) };
  const items = await M.fetchFederalRegisterFeed(feedUrl, { fetcher: jsonFetch(big), resolve: publicResolve });
  assert.equal(items.length, 50);
  checks++;
}

// 5. per_page is capped to 50 when the URL requests more
{
  let requestedUrl = '';
  const fetcher = async (url) => { requestedUrl = String(url); return new Response(JSON.stringify({ results: [] }), { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  const manyUrl = 'https://www.federalregister.gov/api/v1/documents.json?per_page=1000';
  await M.fetchFederalRegisterFeed(manyUrl, { fetcher, resolve: publicResolve });
  assert.match(requestedUrl, /per_page=50/);
  checks++;
}

// 6. a non-Federal-Register-shaped body is refused
{
  let threw = false;
  try { await M.fetchFederalRegisterFeed(feedUrl, { fetcher: jsonFetch({ data: [] }), resolve: publicResolve }); } catch (e) { threw = /العقد/.test(e.message); }
  assert.ok(threw, 'refused a body without results');
  checks++;
}

console.log(`${checks} Federal Register adapter checks passed.`);

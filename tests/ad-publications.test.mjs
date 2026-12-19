import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdir } from 'node:fs/promises';

await mkdir('.sites-runtime', { recursive: true });
await build({ entryPoints: ['lib/ad-publications.ts'], outfile: '.sites-runtime/ad-publications.mjs', bundle: true, platform: 'node', format: 'esm' });
const M = await import('../.sites-runtime/ad-publications.mjs');
let checks = 0;

const base = {
  authority: 'EASA',
  directiveNumber: 'AD-2026-014',
  directiveType: 'ad',
  issueDate: '2026-11-20',
  subject: 'Wing spar inspection for the A320 family',
  applicableModels: ['A320'],
  msnFrom: 1000,
  msnTo: 2000,
  complianceMethod: 'Detailed visual inspection of the wing spar according to the published procedure',
  sourceReference: 'EASA AD 2026-014',
  revision: 'R1',
};

// 1. a complete publication normalizes with its source metadata
{
  const { directive, publication } = M.normalizeAdPublication({ ...base, publishedAt: '2026-11-21' });
  assert.equal(directive.msnFrom, 1000);
  assert.equal(directive.msnTo, 2000);
  assert.deepEqual(publication, { authority: 'EASA', sourceReference: 'EASA AD 2026-014', publishedAt: '2026-11-21', revision: 'R1', directiveNumber: 'AD-2026-014' });
  checks++;
}
// 2. a nested publication payload is accepted
{
  const { directive, publication } = M.normalizeAdPublication({ publishedAt: '2026-11-21', directive: { ...base } });
  assert.equal(directive.directiveNumber, 'AD-2026-014');
  assert.equal(publication.authority, 'EASA');
  checks++;
}
// 3. missing authority, source reference or a bad publish date are refused
{
  let authority = false, source = false, date = false;
  try { M.normalizeAdPublication({ ...base, authority: '' }); } catch { authority = true; }
  try { M.normalizeAdPublication({ ...base, sourceReference: '' }); } catch { source = true; }
  try { M.normalizeAdPublication({ ...base, publishedAt: '21/11/2026' }); } catch { date = true; }
  assert.ok(authority && source && date);
  checks++;
}
// 4. an inverted MSN window is refused
{
  let threw = false;
  try { M.normalizeAdPublication({ ...base, msnFrom: 3000, msnTo: 2000 }); } catch { threw = true; }
  assert.ok(threw);
  checks++;
}

const fleet = [
  { id: 'p1', data: { name: 'SYN-A320-1', model: 'A320', msn: '1500' } },
  { id: 'p2', data: { name: 'SYN-A320-2', model: 'A320-200', msn: '2500' } },
  { id: 'p3', data: { name: 'SYN-A321-1', model: 'A321', msn: '1800' } },
  { id: 'p4', data: { name: 'SYN-A320-3', model: 'A320', msn: '' } },
];
const scoped = M.normalizeAdPublication(base).directive;

// 5. applicable tail: model family matches and MSN is inside the window
{
  const match = M.matchAdPublication(scoped, fleet);
  assert.deepEqual(match.applicable.map((t) => t.id), ['p1']);
  assert.equal(match.counts.total, 4);
  checks++;
}
// 6. non-applicable tail: model outside the directive scope
{
  const match = M.matchAdPublication(scoped, fleet);
  const tail = match.notApplicable.find((t) => t.id === 'p3');
  assert.ok(tail);
  assert.equal(tail.reason, 'ad.reason.modelMismatch');
  checks++;
}
// 7. non-applicable tail: MSN outside the window
{
  const match = M.matchAdPublication(scoped, fleet);
  const tail = match.notApplicable.find((t) => t.id === 'p2');
  assert.ok(tail);
  assert.equal(tail.reason, 'ad.reason.msnOutOfRange');
  assert.deepEqual(tail.reasonVars, { msn: '2500', from: 1000, to: 2000 });
  checks++;
}
// 8. unverified tail: an in-scope model with no recorded MSN is neither applicable nor non-applicable
{
  const match = M.matchAdPublication(scoped, fleet);
  assert.deepEqual(match.unverified.map((t) => t.id), ['p4']);
  assert.equal(match.unverified[0].applicable, true);
  assert.equal(match.unverified[0].unverified, true);
  assert.equal(match.unverified[0].reason, 'ad.reason.msnUnregistered');
  assert.equal(match.counts.applicable + match.counts.notApplicable + match.counts.unverified, match.counts.total);
  checks++;
}
// 9. a publication with no model/MSN scope applies to the whole fleet
{
  const whole = M.normalizeAdPublication({ ...base, applicableModels: [], msnFrom: undefined, msnTo: undefined }).directive;
  const match = M.matchAdPublication(whole, fleet);
  assert.deepEqual(match.counts, { total: 4, applicable: 4, notApplicable: 0, unverified: 0 });
  checks++;
}
// 10. model family match covers series variants but not a different model
{
  assert.equal(M.matchAdPublication({ ...scoped, applicableModels: ['A320'] }, [{ id: 'x', data: { model: 'A320NEO', msn: '1500' } }]).counts.applicable, 1);
  assert.equal(M.matchAdPublication({ ...scoped, applicableModels: ['A320'] }, [{ id: 'y', data: { model: 'A321', msn: '1500' } }]).counts.notApplicable, 1);
  checks++;
}

// 10a. normalizeAdPublication preserves tail and configuration applicability fields
{
  const { directive } = M.normalizeAdPublication({ ...base, applicableTails: ['T-1', 'T-2'], applicableConfigurations: ['CFM', 'IAE'] });
  assert.deepEqual(directive.applicableTails, ['T-1', 'T-2']);
  assert.deepEqual(directive.applicableConfigurations, ['CFM', 'IAE']);
  checks++;
}
// 10b. absent tail/configuration fields are not written (canonical form)
{
  const { directive } = M.normalizeAdPublication({ ...base });
  assert.equal(directive.applicableTails, undefined);
  assert.equal(directive.applicableConfigurations, undefined);
  checks++;
}
// 10c. non-string entries are dropped while normalizing tail/configuration fields
{
  const { directive } = M.normalizeAdPublication({ ...base, applicableTails: ['T-1', 5, null], applicableConfigurations: ['CFM', 3] });
  assert.deepEqual(directive.applicableTails, ['T-1']);
  assert.deepEqual(directive.applicableConfigurations, ['CFM']);
  checks++;
}

// 10d. tail list narrows applicability by tail number/name
{
  const tailScoped = M.normalizeAdPublication({ ...base, applicableModels: ['A320'], applicableTails: ['SYN-A320-1', 'SYN-A320-3'] }).directive;
  const match = M.matchAdPublication(tailScoped, fleet);
  assert.deepEqual(match.applicable.map((t) => t.id), ['p1']);
  assert.deepEqual(match.unverified.map((t) => t.id), ['p4']);
  const p2 = match.notApplicable.find((t) => t.id === 'p2');
  assert.ok(p2);
  assert.equal(p2.reason, 'ad.reason.tailMismatch');
  const p3 = match.notApplicable.find((t) => t.id === 'p3');
  assert.ok(p3);
  assert.equal(p3.reason, 'ad.reason.modelMismatch');
  checks++;
}
// 10e. tail list matches by aircraft id when the name is missing
{
  const tailScoped = M.normalizeAdPublication({ ...base, applicableModels: [], msnFrom: undefined, msnTo: undefined, applicableTails: ['p2'] }).directive;
  const match = M.matchAdPublication(tailScoped, fleet);
  assert.deepEqual(match.applicable.map((t) => t.id), ['p2']);
  const p1 = match.notApplicable.find((t) => t.id === 'p1');
  assert.ok(p1);
  assert.equal(p1.reason, 'ad.reason.tailMismatch');
  checks++;
}
// 10f. an empty tail list does not narrow applicability
{
  const tailScoped = M.normalizeAdPublication({ ...base, applicableModels: [], msnFrom: undefined, msnTo: undefined, applicableTails: [] }).directive;
  const match = M.matchAdPublication(tailScoped, fleet);
  assert.deepEqual(match.counts, { total: 4, applicable: 4, notApplicable: 0, unverified: 0 });
  checks++;
}

// 10g. configuration list narrows applicability by card configuration
{
  const cfgScoped = M.normalizeAdPublication({ ...base, applicableModels: ['A320'], applicableConfigurations: ['CFM'] }).directive;
  const fleetCfg = [
    { id: 'c1', data: { name: 'A1', model: 'A320', msn: '1500', configuration: 'CFM' } },
    { id: 'c2', data: { name: 'A2', model: 'A320', msn: '1500', configuration: 'IAE' } },
  ];
  const match = M.matchAdPublication(cfgScoped, fleetCfg);
  assert.deepEqual(match.applicable.map((t) => t.id), ['c1']);
  const c2 = match.notApplicable.find((t) => t.id === 'c2');
  assert.ok(c2);
  assert.equal(c2.reason, 'ad.reason.configurationMismatch');
  checks++;
}
// 10h. configuration list matches variantId, catalogRefs.variant and family (case-insensitive)
{
  const cfgScoped = M.normalizeAdPublication({ ...base, applicableModels: ['A320'], applicableConfigurations: ['V-123'] }).directive;
  const fleetCfg = [
    { id: 'c1', data: { name: 'A1', model: 'A320', msn: '1500', variantId: 'v-123' } },
    { id: 'c2', data: { name: 'A2', model: 'A320', msn: '1500', catalogRefs: { variant: 'V-999' } } },
    { id: 'c3', data: { name: 'A3', model: 'A320', msn: '1500', family: 'v-123' } },
  ];
  const match = M.matchAdPublication(cfgScoped, fleetCfg);
  assert.deepEqual(match.applicable.map((t) => t.id).sort(), ['c1', 'c3']);
  const c2 = match.notApplicable.find((t) => t.id === 'c2');
  assert.ok(c2);
  assert.equal(c2.reason, 'ad.reason.configurationMismatch');
  checks++;
}
// 10i. an empty configuration list does not narrow applicability
{
  const cfgScoped = M.normalizeAdPublication({ ...base, applicableModels: [], msnFrom: undefined, msnTo: undefined, applicableConfigurations: [] }).directive;
  const match = M.matchAdPublication(cfgScoped, fleet);
  assert.deepEqual(match.counts, { total: 4, applicable: 4, notApplicable: 0, unverified: 0 });
  checks++;
}

// 10j. tail and configuration scopes are combined (AND)
{
  const scoped = M.normalizeAdPublication({ ...base, applicableModels: ['A320'], applicableTails: ['SYN-A320-1'], applicableConfigurations: ['CFM'] }).directive;
  const fleetCfg = [
    { id: 'a', data: { name: 'SYN-A320-1', model: 'A320', msn: '1500', configuration: 'CFM' } },
    { id: 'b', data: { name: 'SYN-A320-1', model: 'A320', msn: '1500', configuration: 'IAE' } },
    { id: 'c', data: { name: 'SYN-A320-2', model: 'A320', msn: '1500', configuration: 'CFM' } },
  ];
  const match = M.matchAdPublication(scoped, fleetCfg);
  assert.deepEqual(match.applicable.map((t) => t.id), ['a']);
  const b = match.notApplicable.find((t) => t.id === 'b');
  assert.ok(b);
  assert.equal(b.reason, 'ad.reason.configurationMismatch');
  const c = match.notApplicable.find((t) => t.id === 'c');
  assert.ok(c);
  assert.equal(c.reason, 'ad.reason.tailMismatch');
  checks++;
}

// 11. a feed target that is internal is refused: IPv6 literals, IPv6-mapped IPv4,
// and the short, decimal and hex IPv4 forms that the URL parser normalizes.
{
  const refused = [
    'https://[::1]/ad-feed.json', 'https://[::]/ad-feed.json', 'https://[fd00::1]/ad-feed.json',
    'https://[fe80::1]/ad-feed.json', 'https://[ff02::1]/ad-feed.json',
    'https://[::ffff:127.0.0.1]/ad-feed.json', 'https://[::ffff:10.0.0.5]/ad-feed.json',
    'https://2130706433/ad-feed.json', 'https://127.1/ad-feed.json', 'https://0x7f.0.0.1/ad-feed.json',
    'https://169.254.169.254/ad-feed.json', 'https://100.64.0.1/ad-feed.json',
    'https://localhost/ad-feed.json', 'https://10.1.2.3/ad-feed.json',
  ];
  for (const url of refused) {
    let threw = false; try { M.adFeedUrl(url); } catch { threw = true; }
    assert.ok(threw, 'refused internal feed URL: ' + url);
  }
  assert.equal(M.adFeedUrl('https://authority.example/ad-feed.json').hostname, 'authority.example');
  assert.equal(M.adFeedUrl('https://93.184.216.34/ad-feed.json').hostname, '93.184.216.34');
  checks++;
}

const feedUrl = 'https://feed.authority.example/ad-feed.json';
const publicResolve = async () => ['93.184.216.34'];
const jsonFetch = (body) => async () => new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } });

// 12. a public-looking name that resolves to an internal address never reaches the
// fetch; one internal answer among public ones is enough; a dead name is left to
// the fetch, and a public answer is fetched once.
{
  let called = 0;
  const fetcher = async () => { called++; return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } }); };
  for (const resolve of [async () => ['10.1.2.3'], async () => ['93.184.216.34', 'fd12::1'], async () => ['::ffff:7f00:1']]) {
    let message = '';
    try { await M.fetchAdPublicationFeed(feedUrl, { fetcher, resolve }); } catch (e) { message = e.message; }
    assert.match(message, /شبكة داخلية/);
  }
  assert.equal(called, 0);
  assert.deepEqual(await M.fetchAdPublicationFeed(feedUrl, { fetcher, resolve: publicResolve }), []);
  assert.equal(called, 1);
  assert.deepEqual(await M.fetchAdPublicationFeed(feedUrl, { fetcher, resolve: async () => { throw Error('ENOTFOUND'); } }), []);
  assert.equal(called, 2);
  checks++;
}

// 13. accepted feed shapes are an array, {publications} and {items}; other shapes,
// broken JSON and more than 50 items are refused.
{
  const single = { ...base, publishedAt: '2026-11-21' };
  for (const body of [JSON.stringify([single]), JSON.stringify({ publications: [single] }), JSON.stringify({ items: [single] })]) {
    assert.equal((await M.fetchAdPublicationFeed(feedUrl, { fetcher: jsonFetch(body), resolve: publicResolve })).length, 1);
  }
  const refused = [[JSON.stringify({ data: [single] }), /العقد/], ['not json', /JSON/], [JSON.stringify({ publications: Array.from({ length: 51 }, () => single) }), /50/]];
  for (const [body, pattern] of refused) {
    let matched = false;
    try { await M.fetchAdPublicationFeed(feedUrl, { fetcher: jsonFetch(body), resolve: publicResolve }); } catch (e) { matched = pattern.test(e.message); }
    assert.ok(matched, 'refused feed shape: ' + body.slice(0, 24));
  }
  checks++;
}

// 14. a body above 4 MiB is refused before parsing.
{
  let matched = false;
  try { await M.fetchAdPublicationFeed(feedUrl, { fetcher: jsonFetch('x'.repeat(4 * 1024 * 1024 + 1)), resolve: publicResolve }); } catch (e) { matched = /4 ميجابايت/.test(e.message); }
  assert.ok(matched, 'refused a feed body above 4 MiB');
  checks++;
}

// 15. a stalled feed is aborted near the configured timeout and reports it.
{
  const stalled = (url, init) => new Promise((resolve, reject) => {
    const signal = init?.signal;
    if (!signal) return;
    signal.addEventListener('abort', () => reject(signal.reason && signal.reason.name ? signal.reason : Error('aborted')));
  });
  const started = Date.now();
  let aborted = false;
  try { await M.fetchAdPublicationFeed(feedUrl, { fetcher: stalled, timeoutMs: 1000, resolve: publicResolve }); } catch (e) { aborted = /abort/i.test(String(e?.name || e?.message || e)); }
  const elapsed = Date.now() - started;
  assert.ok(aborted, 'a stalled feed is aborted');
  assert.ok(elapsed >= 900 && elapsed < 5000, 'the timeout fires near one second; took ' + elapsed);
  checks++;
}

// 16. a wrapped {publication:{...}} payload is accepted like the bare object and the
// nested {directive:{...}} form, with the publish date read from the wrapper.
{
  const wrapped = M.normalizeAdPublication({ publication: { ...base, publishedAt: '2026-11-21' } });
  assert.equal(wrapped.directive.directiveNumber, 'AD-2026-014');
  assert.equal(wrapped.publication.publishedAt, '2026-11-21');
  assert.equal(wrapped.publication.authority, 'EASA');
  checks++;
}

// 17. a single publication URL uses the feed safety rules: HTTPS only, no internal
// host, JSON only, and the 4 MiB ceiling; a public JSON object is returned as-is.
{
  const source = { ...base, publishedAt: '2026-11-21' };
  const got = await M.fetchAdPublicationSource('https://authority.example/ad-2026-014.json', { fetcher: jsonFetch(JSON.stringify(source)), resolve: publicResolve });
  assert.equal(got.directiveNumber, 'AD-2026-014');
  for (const url of ['http://authority.example/ad-2026-014.json', 'https://127.0.0.1/ad.json', 'https://localhost/ad.json', 'https://user:pw@authority.example/ad.json']) {
    let threw = false; try { await M.fetchAdPublicationSource(url, { fetcher: async () => { throw Error('must not fetch'); }, resolve: publicResolve }); } catch { threw = true; }
    assert.ok(threw, 'refused publication URL: ' + url);
  }
  let internal = false;
  try { await M.fetchAdPublicationSource('https://authority.example/ad.json', { fetcher: jsonFetch('{}'), resolve: async () => ['10.1.2.3'] }); } catch (e) { internal = /شبكة داخلية/.test(e.message); }
  assert.ok(internal, 'refused a name that resolves to an internal address');
  let badJson = false;
  try { await M.fetchAdPublicationSource('https://authority.example/ad.json', { fetcher: jsonFetch('not json'), resolve: publicResolve }); } catch (e) { badJson = /JSON/.test(e.message); }
  assert.ok(badJson, 'refused a non-JSON publication body');
  let big = false;
  try { await M.fetchAdPublicationSource('https://authority.example/ad.json', { fetcher: jsonFetch('x'.repeat(4 * 1024 * 1024 + 1)), resolve: publicResolve }); } catch (e) { big = /4 ميجابايت/.test(e.message); }
  assert.ok(big, 'refused a publication body above 4 MiB');
  checks++;
}

console.log(`${checks} AD publication checks passed.`);

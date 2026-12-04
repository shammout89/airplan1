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
  assert.match(tail.reason, /الطراز/);
  checks++;
}
// 7. non-applicable tail: MSN outside the window
{
  const match = M.matchAdPublication(scoped, fleet);
  const tail = match.notApplicable.find((t) => t.id === 'p2');
  assert.ok(tail);
  assert.match(tail.reason, /MSN 2500 خارج مجال 1000–2000/);
  checks++;
}
// 8. unverified tail: an in-scope model with no recorded MSN is neither applicable nor non-applicable
{
  const match = M.matchAdPublication(scoped, fleet);
  assert.deepEqual(match.unverified.map((t) => t.id), ['p4']);
  assert.equal(match.unverified[0].applicable, true);
  assert.equal(match.unverified[0].unverified, true);
  assert.match(match.unverified[0].reason, /MSN غير مسجل/);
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

console.log(`${checks} AD publication checks passed.`);

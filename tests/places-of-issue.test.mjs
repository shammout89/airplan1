// Places of issue: settings-managed list synchronized with the aircraft certificate
// form, plus mandatory issue-date validation (rejects years like 202666).
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime', {recursive: true});
await build({
  stdin: {
    contents: `export {defaultPlaceOfIssueItems,BUILTIN_PLACE_OF_ISSUE_ITEMS,normalizePlaceOfIssueList,placeOfIssueItemsFromSetting,placeOfIssueWriteError,CUSTOM_PLACE_OF_ISSUE_PATTERN} from './lib/places-of-issue';
export {normalizeSetting} from './lib/settings';
export {certificateIssueDateError,CERTIFICATE_ISSUE_YEAR_MIN,CERTIFICATE_ISSUE_YEAR_MAX} from './lib/certificate-issue-date';`,
    resolveDir: process.cwd(),
    loader: 'ts'
  },
  outfile: '.sites-runtime/places-of-issue-test.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm'
});

const {
  defaultPlaceOfIssueItems, BUILTIN_PLACE_OF_ISSUE_ITEMS, normalizePlaceOfIssueList,
  placeOfIssueItemsFromSetting, placeOfIssueWriteError, CUSTOM_PLACE_OF_ISSUE_PATTERN,
  normalizeSetting, certificateIssueDateError, CERTIFICATE_ISSUE_YEAR_MIN, CERTIFICATE_ISSUE_YEAR_MAX
} = await import('../.sites-runtime/places-of-issue-test.mjs');

let checks = 0;
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const ok = (v, m) => { assert.ok(v, m); checks++; };
const throws = (fn, m) => { assert.throws(fn, Error, m); checks++; };

// 1) Seed list: enough real places of issue for major civil aviation authorities
ok(defaultPlaceOfIssueItems.length >= 20, 'seed list covers many places of issue');
const labels = defaultPlaceOfIssueItems.map(i => i.label).join(' | ');
for (const code of ['CARC', 'GCAA', 'EASA', 'FAA', 'GACA', 'QCAA', 'TCCA', 'CASA', 'CAAC', 'JCAB', 'ANAC']) ok(labels.includes('(' + code + ')'), `real issuing place present for ${code}`);
ok(labels.includes('London, UK (CAA)'), 'real issuing place present for UK CAA');
eq(new Set(defaultPlaceOfIssueItems.map(i => i.id)).size, defaultPlaceOfIssueItems.length, 'seed ids are unique');
eq(new Set(defaultPlaceOfIssueItems.map(i => i.label)).size, defaultPlaceOfIssueItems.length, 'seed labels are unique');
ok(defaultPlaceOfIssueItems.every(i => i.active === true && i.builtin === true), 'all seed items start active and built-in');
eq(defaultPlaceOfIssueItems, BUILTIN_PLACE_OF_ISSUE_ITEMS, 'default export matches built-in list');

// 2) Normalizer: add/relabel/deactivate allowed, delete and malformed entries rejected
const base = defaultPlaceOfIssueItems.map(i => ({...i}));
const withCustom = [...base, {id: 'custom_jordan_amman', label: 'Amman — Jordan (custom)', active: true, builtin: false}];
eq(normalizePlaceOfIssueList({items: withCustom}).items.length, base.length + 1, 'custom place accepted');
eq(normalizePlaceOfIssueList({items: withCustom}).items.at(-1).builtin, false, 'custom flag preserved false');
eq(normalizePlaceOfIssueList({items: base.map(i => i.id === 'amman-carc' ? {...i, label: 'Amman (CARC)'} : i)}).items.find(i => i.id === 'amman-carc').label, 'Amman (CARC)', 'built-in label editable');
eq(normalizePlaceOfIssueList({items: base.map(i => i.id === 'amman-carc' ? {...i, active: false} : i)}).items.find(i => i.id === 'amman-carc').active, false, 'deactivation allowed');
throws(() => normalizePlaceOfIssueList({items: []}), 'empty list rejected');
throws(() => normalizePlaceOfIssueList({items: base.map(i => i.id === 'amman-carc' ? {...i, id: 'bad id!'} : i)}), 'invalid id rejected');
throws(() => normalizePlaceOfIssueList({items: [...base, {id: 'unprefixed_place', label: 'x'}]}), 'custom id without custom_ prefix rejected');
throws(() => normalizePlaceOfIssueList({items: [...base, {id: 'custom_ok', label: ''}]}), 'empty label rejected');
throws(() => normalizePlaceOfIssueList({items: [...base, {id: 'custom_ok', label: 'x'.repeat(81)}]}), 'label above 80 chars rejected');
throws(() => normalizePlaceOfIssueList({items: [...base, {id: 'custom_a', label: 'Same'}, {id: 'custom_b', label: 'Same'}]}), 'duplicate label rejected');
throws(() => normalizePlaceOfIssueList({items: base.slice(1)}, {items: base}), 'deleting a prior item is rejected');
ok(CUSTOM_PLACE_OF_ISSUE_PATTERN.test('custom_a-B_9') && !CUSTOM_PLACE_OF_ISSUE_PATTERN.test('custom_'), 'custom place id pattern boundaries');

// 3) Tolerant reader
eq(placeOfIssueItemsFromSetting({data: {items: withCustom}}).length, base.length + 1, 'reader accepts managed list');
const messy = placeOfIssueItemsFromSetting({data: {items: [{id: 'amman-carc', label: 'Amman'}, {id: 'bad id!', label: 'bad'}, {id: 'custom_x', label: 'X', active: false}]}});
eq(messy.map(i => i.id).join(','), 'amman-carc,custom_x', 'reader drops invalid ids and keeps active flag');
eq(messy.find(i => i.id === 'custom_x').active, false, 'reader keeps deactivated flag');
eq(placeOfIssueItemsFromSetting({}).length, base.length, 'reader falls back to built-ins when setting is absent');
eq(placeOfIssueItemsFromSetting({data: {items: []}}).length, base.length, 'reader falls back when stored list is empty');

// 4) Write rule: place of issue is mandatory and synchronized
const items = placeOfIssueItemsFromSetting({data: {items: withCustom.map(i => i.id === 'cologne-easa' ? {...i, active: false} : i)}});
ok(placeOfIssueWriteError('', items).includes('مطلوب'), 'empty place of issue rejected');
ok(placeOfIssueWriteError('   ', items).includes('مطلوب'), 'whitespace-only place of issue rejected');
eq(placeOfIssueWriteError('amman-carc', items), '', 'active managed place accepted');
ok(placeOfIssueWriteError('unknown-place', items).includes('غير معتمد'), 'unknown place rejected');
ok(placeOfIssueWriteError('cologne-easa', items).includes('معطّل'), 'inactive place rejected for new records');
eq(placeOfIssueWriteError('cologne-easa', items, 'cologne-easa'), '', 'inactive place accepted unchanged on the record that holds it');
eq(placeOfIssueWriteError('عمّان / EASA', items, 'عمّان / EASA'), '', 'legacy free-text value stays accepted when unchanged');
ok(placeOfIssueWriteError('عمّان / EASA', items).includes('غير معتمد'), 'legacy free-text rejected for new records');

// 5) Settings wiring
eq(normalizeSetting('places_of_issue', 'list', {items: withCustom}, []).items.length, base.length + 1, 'normalizeSetting accepts places_of_issue/list');
throws(() => normalizeSetting('places_of_issue', 'other', {items: withCustom}, []), 'non-list code rejected');
throws(() => normalizeSetting('places_of_issue', 'list', {items: base.slice(1)}, [], {items: base}), 'normalizeSetting enforces no-delete via prior');

// 6) Issue date: mandatory, real calendar date, year bounded 1900..2100
eq(CERTIFICATE_ISSUE_YEAR_MIN, 1900, 'minimum issue year constant');
eq(CERTIFICATE_ISSUE_YEAR_MAX, 2100, 'maximum issue year constant');
ok(certificateIssueDateError('').includes('مطلوب'), 'empty issue date rejected');
ok(certificateIssueDateError('   ').includes('مطلوب'), 'whitespace issue date rejected');
ok(certificateIssueDateError('202666-12-31').includes('1900'), 'six-digit year 202666 rejected');
ok(certificateIssueDateError('2101-01-01').includes('1900'), 'year 2101 rejected');
ok(certificateIssueDateError('1899-12-31').includes('1900'), 'year 1899 rejected');
ok(certificateIssueDateError('2025-6-1').includes('غير صالح'), 'malformed date rejected');
ok(certificateIssueDateError('2025-02-30').includes('غير صالح'), 'impossible calendar date rejected');
eq(certificateIssueDateError('2025-06-01'), '', 'valid date accepted');
eq(certificateIssueDateError('1900-01-01'), '', 'minimum boundary accepted');
eq(certificateIssueDateError('2100-12-31'), '', 'maximum boundary accepted');

console.log(`${checks} places-of-issue/issue-date checks passed: real seed list, managed settings normalization and reader, required synchronized write rule, and bounded mandatory issue-date validation.`);

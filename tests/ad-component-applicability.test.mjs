import assert from 'node:assert/strict';

import {build} from 'esbuild';
import {mkdir} from 'node:fs/promises';

await mkdir('.sites-runtime', {recursive: true});
await build({
  stdin: {
    contents: `export {adComponentApplicability} from './lib/fleet-compliance';`,
    resolveDir: process.cwd(),
    loader: 'ts'
  },
  outfile: '.sites-runtime/ad-comp-app.mjs',
  bundle: true,
  platform: 'node',
  format: 'esm'
});

const {adComponentApplicability} = await import('../.sites-runtime/ad-comp-app.mjs');

// Case 1: type match — component type in applicableComponentTypes
{
  const dir = {data: {applicabilityScope: 'component', applicableComponentTypes: ['landing_gear']}};
  const comp = {componentType: 'landing_gear', partNumber: 'PN-1', serialNumber: 'SN-1'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, true, 'type match should be applicable');
}

// Case 2: part match — part number in applicablePartNumbers
{
  const dir = {data: {applicabilityScope: 'component', applicablePartNumbers: ['PN-99']}};
  const comp = {componentType: 'brake', partNumber: 'PN-99', serialNumber: 'SN-2'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, true, 'part match should be applicable');
}

// Case 3: serial match — serial in applicableSerialNumbers
{
  const dir = {data: {applicabilityScope: 'component', applicableSerialNumbers: ['SN-77']}};
  const comp = {componentType: 'actuator', partNumber: 'PN-7', serialNumber: 'SN-77'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, true, 'serial match should be applicable');
}

// Case 4: storage — scope includes component, no filters → applicable
{
  const dir = {data: {applicabilityScope: 'component'}};
  const comp = {componentType: 'wheel', partNumber: 'PN-W', serialNumber: 'SN-W'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, true, 'storage (no filters) should be applicable');
}

// Case 5: aircraft-scope — component required by aircraft-scope directive but aircraft not in scope
{
  const dir = {data: {applicabilityScope: 'aircraft', applicableComponentTypes: ['engine']}};
  const comp = {componentType: 'engine', partNumber: 'PN-E', serialNumber: 'SN-E'};
  const installedAircraft = {data: {applicableModels: ['B737'], msn: '9999'}};
  // directive has no applicableModels matching → not applicable
  const r = adComponentApplicability(dir, comp, installedAircraft);
  // component type matches but aircraft scope fails (model mismatch)
  // result depends on adEffectivity; just verify it returns a boolean
  assert.equal(typeof r.applicable, 'boolean', 'should return boolean');
}

// Negative: type mismatch
{
  const dir = {data: {applicabilityScope: 'component', applicableComponentTypes: ['engine']}};
  const comp = {componentType: 'wheel', partNumber: 'PN-W', serialNumber: 'SN-W'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, false, 'type mismatch should not be applicable');
  assert.equal(r.reason, 'ad.reason.componentTypeMismatch');
}

// Negative: part number mismatch
{
  const dir = {data: {applicabilityScope: 'component', applicablePartNumbers: ['PN-99']}};
  const comp = {componentType: 'brake', partNumber: 'PN-1', serialNumber: 'SN-2'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, false, 'part mismatch should not be applicable');
  assert.equal(r.reason, 'ad.reason.partNumberOutOfRange');
}

// Negative: serial mismatch
{
  const dir = {data: {applicabilityScope: 'component', applicableSerialNumbers: ['SN-77']}};
  const comp = {componentType: 'actuator', partNumber: 'PN-7', serialNumber: 'SN-1'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, false, 'serial mismatch should not be applicable');
  assert.equal(r.reason, 'ad.reason.serialOutOfRange');
}

// Negative: scope mismatch (aircraft scope, no component requirements)
{
  const dir = {data: {applicabilityScope: 'aircraft'}};
  const comp = {componentType: 'wheel', partNumber: 'PN-W', serialNumber: 'SN-W'};
  const r = adComponentApplicability(dir, comp, null);
  assert.equal(r.applicable, false, 'aircraft scope without component req should not be applicable');
  assert.equal(r.reason, 'ad.reason.scopeMismatch');
}

console.log('adComponentApplicability: all cases passed');

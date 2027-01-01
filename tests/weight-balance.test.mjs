import {build} from 'esbuild';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('.sites-runtime',{recursive:true});
await build({entryPoints:['lib/weight-balance.ts'],outfile:'.sites-runtime/weight-balance-test.mjs',bundle:true,platform:'node',format:'esm'});
const {computeWeightBalance}=await import('../.sites-runtime/weight-balance-test.mjs');
let checks=0;
const eq=(a,b)=>{assert.deepEqual(a,b);checks++};

// Full entry: takeoff weight, landing weight (takeoff - fuel), CG position, moment.
eq(computeWeightBalance({weight:52000,balance:18.5,fuelConsumption:2500}),{takeoffWeight:52000,landingWeight:49500,cgPosition:18.5,moment:962000});
// String inputs from the flight form give the same result.
eq(computeWeightBalance({weight:'52000',balance:'18.5',fuelConsumption:'2500'}),{takeoffWeight:52000,landingWeight:49500,cgPosition:18.5,moment:962000});
// No fuel consumption: landing weight stays unknown, other values still calculate.
eq(computeWeightBalance({weight:52000,balance:18.5}),{takeoffWeight:52000,landingWeight:null,cgPosition:18.5,moment:962000});
// Missing weight: nothing calculates.
eq(computeWeightBalance({balance:18.5,fuelConsumption:2500}),{takeoffWeight:null,landingWeight:null,cgPosition:18.5,moment:null});
// Empty strings from untouched form inputs.
eq(computeWeightBalance({weight:'',balance:'',fuelConsumption:''}),{takeoffWeight:null,landingWeight:null,cgPosition:null,moment:null});
// Invalid text is ignored.
eq(computeWeightBalance({weight:'abc',balance:'x',fuelConsumption:'y'}),{takeoffWeight:null,landingWeight:null,cgPosition:null,moment:null});
// Zero is a valid value, not a missing value.
eq(computeWeightBalance({weight:0,balance:0,fuelConsumption:0}),{takeoffWeight:0,landingWeight:0,cgPosition:0,moment:0});
// Rounding stays stable for fractional inputs.
eq(computeWeightBalance({weight:52000.1234567,balance:18.5,fuelConsumption:2500.5}),{takeoffWeight:52000.123457,landingWeight:49499.623457,cgPosition:18.5,moment:962002.283949});
// Fuel greater than takeoff weight: landing weight is invalid, not negative.
eq(computeWeightBalance({weight:1000,balance:10,fuelConsumption:1500}),{takeoffWeight:1000,landingWeight:null,landingWeightInvalid:true,cgPosition:10,moment:10000});
eq(computeWeightBalance({weight:'50000',balance:'12',fuelConsumption:'60000'}),{takeoffWeight:50000,landingWeight:null,landingWeightInvalid:true,cgPosition:12,moment:600000});
// Fuel equal to takeoff weight gives zero landing weight, which is valid.
eq(computeWeightBalance({weight:1000,balance:10,fuelConsumption:1000}),{takeoffWeight:1000,landingWeight:0,cgPosition:10,moment:10000});
console.log(`${checks} weight and balance calculation checks passed`);

// Basic weight and balance calculation from flight record fields.
// weight is the entered takeoff weight (kg). balance is the entered CG position.
// Landing weight = takeoff weight - fuelConsumption (trip fuel burned, kg).
// Moment = weight x balance.
export type WeightBalanceInput = {
  weight?: unknown;
  balance?: unknown;
  fuelConsumption?: unknown;
};
export type WeightBalanceResult = {
  takeoffWeight: number | null;
  landingWeight: number | null;
  landingWeightInvalid?: boolean;
  cgPosition: number | null;
  moment: number | null;
};
function num(v: unknown): number | null {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}
function round(n: number) {
  return Math.round(n * 1e6) / 1e6;
}
export function computeWeightBalance(input: WeightBalanceInput): WeightBalanceResult {
  const weight = num(input.weight);
  const balance = num(input.balance);
  const fuel = num(input.fuelConsumption);
  const landingWeightInvalid = weight !== null && fuel !== null && fuel > weight;
  return {
    takeoffWeight: weight === null ? null : round(weight),
    landingWeight: weight !== null && fuel !== null && !landingWeightInvalid ? round(weight - fuel) : null,
    ...(landingWeightInvalid ? {landingWeightInvalid: true} : {}),
    cgPosition: balance === null ? null : round(balance),
    moment: weight !== null && balance !== null ? round(weight * balance) : null,
  };
}

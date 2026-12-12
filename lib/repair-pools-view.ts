// Shared labels and the read model for repair orders, pools and loans.
// Client components import this module, so it must stay free of node-only APIs.
import {repairOrderStatus} from './repair-orders';
import {loanStatus} from './component-pools';
import {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels,maxRepairScope} from './pool-labels';
export {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels,maxRepairScope};
export {validateRepairOrderData,normalizeRepairOrder,validateRepairReceiptData,normalizeRepairReceipt,repairOrderStatus} from './repair-orders';
export {validatePoolData,normalizePool,validateLoanData,normalizeLoan,loanStatus} from './component-pools';

const num = (value: unknown) => Number(value) || 0;
const money = (rows: unknown[]) => {
  const map = new Map<string, number>();
  for (const row of rows) if (row.amount !== null && row.amount !== undefined) map.set(row.currency, Math.round(((map.get(row.currency) || 0) + num(row.amount)) * 100) / 100);
  return [...map.entries()].map(([currency, amount]) => ({currency, amount})).sort((a, b) => b.amount - a.amount);
};

// Combines approved orders, their receipts, pools and loans into one scoped
// read model. Amounts are grouped per currency; nothing is converted.
export function repairPoolsReport(rows: unknown, c: unknown, now = Date.now()) {
  const approvedReceipts = (rows.receipts || []).filter((r: unknown) => r.state === 'approved');
  const orders = (rows.orders || []).map((order: unknown) => {
    const status = repairOrderStatus(order, approvedReceipts, now);
    return {...status, state: order.state === 'approved' ? status.state : 'pending'};
  });
  const pools = (rows.pools || []).map((pool: unknown) => {
    const poolLoans = (rows.loans || []).filter((loan: unknown) => loan.data?.poolId === pool.id && loan.state === 'approved');
    const statuses = poolLoans.map((loan: unknown) => loanStatus(loan, pool, now));
    return {
      poolId: pool.id,
      code: pool.code,
      name: pool.data.name,
      provider: pool.data.provider,
      agreementRef: pool.data.agreementRef,
      model: pool.data.model || '',
      feePerDay: num(pool.data.feePerDay),
      currency: pool.data.currency,
      maxLoanDays: num(pool.data.maxLoanDays),
      approvalState: pool.state,
      openLoans: statuses.filter((s: unknown) => s.state !== 'returned').length,
      overdueLoans: statuses.filter((s: unknown) => s.state === 'overdue').length,
    };
  });
  const poolRows = new Map((rows.pools || []).map((pool: unknown) => [pool.id, pool]));
  const loans = (rows.loans || []).filter((loan: unknown) => loan.state === 'approved').map((loan: unknown) => {
    const pool = poolRows.get(loan.data.poolId);
    return loanStatus(loan, pool || {data: {feePerDay: 0, currency: 'USD', maxLoanDays: 0}}, now);
  }).sort((a: unknown, b: unknown) => (a.state === 'overdue' ? 0 : 1) - (b.state === 'overdue' ? 0 : 1) || b.daysOut - a.daysOut);
  const aircraft = new Map((c.records || []).filter((r: unknown) => r.kind === 'aircraft').map((r: unknown) => [r.id, r.data.name]));
  const components = new Map((c.planning || []).filter((p: unknown) => p.kind === 'component').map((p: unknown) => [p.id, (p.data?.name || p.data?.partNumber || p.code)]));
  const withNames = <T extends {aircraftId?: string, componentId?: string}>(row: T) => ({...row, aircraft: row.aircraftId ? aircraft.get(row.aircraftId) || '' : '', component: row.componentId ? components.get(row.componentId) || '' : ''});
  const requested = orders.filter((order: unknown) => order.state !== 'pending');
  return {
    orders: orders.map(withNames),
    pools,
    loans: loans.map(withNames),
    totals: {
      orders: orders.length,
      approvedOrders: requested.length,
      openOrders: requested.filter((order: unknown) => order.state !== 'received').length,
      overdueOrders: requested.filter((order: unknown) => order.state === 'overdue').length,
      dueSoonOrders: requested.filter((order: unknown) => order.state === 'due_soon').length,
      receivedOrders: requested.filter((order: unknown) => order.state === 'received').length,
      unserviceableReturns: requested.filter((order: unknown) => order.receipt && order.receipt.outcome !== 'serviceable').length,
      pools: pools.filter((pool: unknown) => pool.approvalState === 'approved').length,
      openLoans: loans.filter((loan: unknown) => loan.state !== 'returned').length,
      overdueLoans: loans.filter((loan: unknown) => loan.state === 'overdue').length,
      loanCosts: money(loans.filter((loan: unknown) => loan.fee.direction === 'cost').map((loan: unknown) => loan.fee)),
      loanIncome: money(loans.filter((loan: unknown) => loan.fee.direction === 'income').map((loan: unknown) => loan.fee)),
      estimatedRepairCosts: money(requested.map((order: unknown) => ({amount: order.costEstimate.amount, currency: order.costEstimate.currency}))),
      actualRepairCosts: money(requested.filter((order: unknown) => order.costActual).map((order: unknown) => order.costActual)),
    },
    aircraft: (c.records || []).filter((r: unknown) => r.kind === 'aircraft').map((r: unknown) => ({id: r.id, name: r.data.name})),
    components: (c.planning || []).filter((p: unknown) => p.kind === 'component' && ['approved', 'active'].includes(p.state)).map((p: unknown) => ({id: p.id, name: p.data?.name || p.data?.partNumber || p.code, aircraftId: p.data?.aircraftId || ''})),
    poolOptions: pools.filter((pool: unknown) => pool.approvalState === 'approved').map((pool: unknown) => ({id: pool.poolId, name: pool.name, currency: pool.currency})),
    generatedFor: new Date(now).toISOString(),
  };
}

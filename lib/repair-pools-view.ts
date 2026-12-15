// Shared labels and the read model for repair orders, pools and loans.
// Client components import this module, so it must stay free of node-only APIs.
import {repairOrderStatus} from './repair-orders';
import {loanStatus} from './component-pools';
import {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels,maxRepairScope} from './pool-labels';
export {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels,maxRepairScope};
export {validateRepairOrderData,normalizeRepairOrder,validateRepairReceiptData,normalizeRepairReceipt,repairOrderStatus} from './repair-orders';
export {validatePoolData,normalizePool,validateLoanData,normalizeLoan,loanStatus} from './component-pools';

const num = (value: unknown) => Number(value) || 0;
const money = (rows: Record<string,unknown>[]) => {
  const map = new Map<string, number>();
  for (const row of rows) if (row.amount !== null && row.amount !== undefined) map.set(String(row.currency), Math.round(((map.get(String(row.currency)) || 0) + num(row.amount)) * 100) / 100);
  return [...map.entries()].map(([currency, amount]) => ({currency, amount})).sort((a, b) => b.amount - a.amount);
};

// Combines approved orders, their receipts, pools and loans into one scoped
// read model. Amounts are grouped per currency; nothing is converted.
export function repairPoolsReport(rows: {receipts?:Record<string,unknown>[];orders?:Record<string,unknown>[];pools?:Record<string,unknown>[];loans?:Record<string,unknown>[]}, c: {records?:Record<string,unknown>[];planning?:Record<string,unknown>[]}, now = Date.now()) {
  const approvedReceipts = (rows.receipts || []).filter((r: Record<string,unknown>) => r.state === 'approved');
  const orders = (rows.orders || []).map((order: Record<string,unknown>) => {
    const status = repairOrderStatus(order, approvedReceipts, now);
    return {...status, state: order.state === 'approved' ? status.state : 'pending'};
  });
  const pools = (rows.pools || []).map((pool: Record<string,unknown>) => {
    const poolLoans = (rows.loans || []).filter((loan: Record<string,unknown>) => (loan.data as Record<string,unknown>)?.poolId === pool.id && loan.state === 'approved');
    const statuses = poolLoans.map((loan: Record<string,unknown>) => loanStatus(loan, pool, now));
    return {
      poolId: pool.id,
      code: pool.code,
      name: (pool.data as Record<string,unknown>).name,
      provider: (pool.data as Record<string,unknown>).provider,
      agreementRef: (pool.data as Record<string,unknown>).agreementRef,
      model: (pool.data as Record<string,unknown>).model || '',
      feePerDay: num((pool.data as Record<string,unknown>).feePerDay),
      currency: (pool.data as Record<string,unknown>).currency,
      maxLoanDays: num((pool.data as Record<string,unknown>).maxLoanDays),
      approvalState: pool.state,
      openLoans: statuses.filter((s: Record<string,unknown>) => s.state !== 'returned').length,
      overdueLoans: statuses.filter((s: Record<string,unknown>) => s.state === 'overdue').length,
    };
  });
  const poolRows = new Map((rows.pools || []).map((pool: Record<string,unknown>) => [pool.id, pool]));
  const loans = (rows.loans || []).filter((loan: Record<string,unknown>) => loan.state === 'approved').map((loan: Record<string,unknown>) => {
    const pool = poolRows.get((loan.data as Record<string,unknown>).poolId as string);
    return loanStatus(loan, pool || {data: {feePerDay: 0, currency: 'USD', maxLoanDays: 0}}, now);
  }).sort((a: Record<string,unknown>, b: Record<string,unknown>) => (a.state === 'overdue' ? 0 : 1) - (b.state === 'overdue' ? 0 : 1) || Number(b.daysOut) - Number(a.daysOut));
  const aircraft = new Map((c.records || []).filter((r: Record<string,unknown>) => r.kind === 'aircraft').map((r: Record<string,unknown>) => [r.id, (r.data as Record<string,unknown>).name]));
  const components = new Map((c.planning || []).filter((p: Record<string,unknown>) => p.kind === 'component').map((p: Record<string,unknown>) => [p.id, ((p.data as Record<string,unknown>)?.name || (p.data as Record<string,unknown>)?.partNumber || p.code)]));
  const withNames = <T extends {aircraftId?: string, componentId?: string}>(row: T) => ({...row, aircraft: row.aircraftId ? aircraft.get(row.aircraftId) || '' : '', component: row.componentId ? components.get(row.componentId) || '' : ''});
  const requested = orders.filter((order: Record<string,unknown>) => order.state !== 'pending');
  return {
    orders: orders.map(withNames),
    pools,
    loans: loans.map(withNames as (row: Record<string,unknown>) => Record<string,unknown>),
    totals: {
      orders: orders.length,
      approvedOrders: requested.length,
      openOrders: requested.filter((order: Record<string,unknown>) => order.state !== 'received').length,
      overdueOrders: requested.filter((order: Record<string,unknown>) => order.state === 'overdue').length,
      dueSoonOrders: requested.filter((order: Record<string,unknown>) => order.state === 'due_soon').length,
      receivedOrders: requested.filter((order: Record<string,unknown>) => order.state === 'received').length,
      unserviceableReturns: requested.filter((order: Record<string,unknown>) => order.receipt && (order.receipt as Record<string,unknown>).outcome !== 'serviceable').length,
      pools: pools.filter((pool: Record<string,unknown>) => pool.approvalState === 'approved').length,
      openLoans: loans.filter((loan: Record<string,unknown>) => loan.state !== 'returned').length,
      overdueLoans: loans.filter((loan: Record<string,unknown>) => loan.state === 'overdue').length,
      loanCosts: money(loans.filter((loan: Record<string,unknown>) => ((loan.fee as Record<string,unknown>)?.direction) === 'cost').map((loan: Record<string,unknown>) => (loan.fee || {}) as Record<string,unknown>)),
      loanIncome: money(loans.filter((loan: Record<string,unknown>) => ((loan.fee as Record<string,unknown>)?.direction) === 'income').map((loan: Record<string,unknown>) => (loan.fee || {}) as Record<string,unknown>)),
      estimatedRepairCosts: money(requested.map((order: Record<string,unknown>) => ({amount: (order.costEstimate as Record<string,unknown>)?.amount, currency: (order.costEstimate as Record<string,unknown>)?.currency}))),
      actualRepairCosts: money(requested.filter((order: Record<string,unknown>) => order.costActual).map((order: Record<string,unknown>) => (order.costActual || {}) as Record<string,unknown>)),
    },
    aircraft: (c.records || []).filter((r: Record<string,unknown>) => r.kind === 'aircraft').map((r: Record<string,unknown>) => ({id: r.id, name: (r.data as Record<string,unknown>).name})),
    components: (c.planning || []).filter((p: Record<string,unknown>) => p.kind === 'component' && ['approved', 'active'].includes(String(p.state))).map((p: Record<string,unknown>) => ({id: p.id, name: (p.data as Record<string,unknown>)?.name || (p.data as Record<string,unknown>)?.partNumber || p.code, aircraftId: (p.data as Record<string,unknown>)?.aircraftId || ''})),
    poolOptions: pools.filter((pool: Record<string,unknown>) => pool.approvalState === 'approved').map((pool: Record<string,unknown>) => ({id: pool.poolId, name: pool.name, currency: pool.currency})),
    generatedFor: new Date(now).toISOString(),
  };
}

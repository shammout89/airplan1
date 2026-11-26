// Shared labels and the read model for repair orders, pools and loans.
// Client components import this module, so it must stay free of node-only APIs.
import {repairOrderStatus} from './repair-orders';
import {loanStatus} from './component-pools';
import {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels,maxRepairScope} from './pool-labels';
export {currencies,repairOrderReasons,repairOutcomes,repairOrderStateLabels,poolTypes,loanDirections,poolStateLabels,loanStateLabels,maxRepairScope};
export {validateRepairOrderData,normalizeRepairOrder,validateRepairReceiptData,normalizeRepairReceipt,repairOrderStatus} from './repair-orders';
export {validatePoolData,normalizePool,validateLoanData,normalizeLoan,loanStatus} from './component-pools';

const num = (value: any) => Number(value) || 0;
const money = (rows: any[]) => {
  const map = new Map<string, number>();
  for (const row of rows) if (row.amount !== null && row.amount !== undefined) map.set(row.currency, Math.round(((map.get(row.currency) || 0) + num(row.amount)) * 100) / 100);
  return [...map.entries()].map(([currency, amount]) => ({currency, amount})).sort((a, b) => b.amount - a.amount);
};

// Combines approved orders, their receipts, pools and loans into one scoped
// read model. Amounts are grouped per currency; nothing is converted.
export function repairPoolsReport(rows: any, c: any, now = Date.now()) {
  const approvedReceipts = (rows.receipts || []).filter((r: any) => r.state === 'approved');
  const orders = (rows.orders || []).map((order: any) => {
    const status = repairOrderStatus(order, approvedReceipts, now);
    return {...status, state: order.state === 'approved' ? status.state : 'pending'};
  });
  const pools = (rows.pools || []).map((pool: any) => {
    const poolLoans = (rows.loans || []).filter((loan: any) => loan.data?.poolId === pool.id && loan.state === 'approved');
    const statuses = poolLoans.map((loan: any) => loanStatus(loan, pool, now));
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
      openLoans: statuses.filter((s: any) => s.state !== 'returned').length,
      overdueLoans: statuses.filter((s: any) => s.state === 'overdue').length,
    };
  });
  const poolRows = new Map((rows.pools || []).map((pool: any) => [pool.id, pool]));
  const loans = (rows.loans || []).filter((loan: any) => loan.state === 'approved').map((loan: any) => {
    const pool = poolRows.get(loan.data.poolId);
    return loanStatus(loan, pool || {data: {feePerDay: 0, currency: 'USD', maxLoanDays: 0}}, now);
  }).sort((a: any, b: any) => (a.state === 'overdue' ? 0 : 1) - (b.state === 'overdue' ? 0 : 1) || b.daysOut - a.daysOut);
  const aircraft = new Map((c.records || []).filter((r: any) => r.kind === 'aircraft').map((r: any) => [r.id, r.data.name]));
  const components = new Map((c.planning || []).filter((p: any) => p.kind === 'component').map((p: any) => [p.id, (p.data?.name || p.data?.partNumber || p.code)]));
  const withNames = <T extends {aircraftId?: string, componentId?: string}>(row: T) => ({...row, aircraft: row.aircraftId ? aircraft.get(row.aircraftId) || '' : '', component: row.componentId ? components.get(row.componentId) || '' : ''});
  const requested = orders.filter((order: any) => order.state !== 'pending');
  return {
    orders: orders.map(withNames),
    pools,
    loans: loans.map(withNames),
    totals: {
      orders: orders.length,
      approvedOrders: requested.length,
      openOrders: requested.filter((order: any) => order.state !== 'received').length,
      overdueOrders: requested.filter((order: any) => order.state === 'overdue').length,
      dueSoonOrders: requested.filter((order: any) => order.state === 'due_soon').length,
      receivedOrders: requested.filter((order: any) => order.state === 'received').length,
      unserviceableReturns: requested.filter((order: any) => order.receipt && order.receipt.outcome !== 'serviceable').length,
      pools: pools.filter((pool: any) => pool.approvalState === 'approved').length,
      openLoans: loans.filter((loan: any) => loan.state !== 'returned').length,
      overdueLoans: loans.filter((loan: any) => loan.state === 'overdue').length,
      loanCosts: money(loans.filter((loan: any) => loan.fee.direction === 'cost').map((loan: any) => loan.fee)),
      loanIncome: money(loans.filter((loan: any) => loan.fee.direction === 'income').map((loan: any) => loan.fee)),
      estimatedRepairCosts: money(requested.map((order: any) => ({amount: order.costEstimate.amount, currency: order.costEstimate.currency}))),
      actualRepairCosts: money(requested.filter((order: any) => order.costActual).map((order: any) => order.costActual)),
    },
    aircraft: (c.records || []).filter((r: any) => r.kind === 'aircraft').map((r: any) => ({id: r.id, name: r.data.name})),
    components: (c.planning || []).filter((p: any) => p.kind === 'component' && ['approved', 'active'].includes(p.state)).map((p: any) => ({id: p.id, name: p.data?.name || p.data?.partNumber || p.code, aircraftId: p.data?.aircraftId || ''})),
    poolOptions: pools.filter((pool: any) => pool.approvalState === 'approved').map((pool: any) => ({id: pool.poolId, name: pool.name, currency: pool.currency})),
    generatedFor: new Date(now).toISOString(),
  };
}

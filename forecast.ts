// =====================================================================
// VELYNK · CASH-FLOW FORECAST
// =====================================================================
// Clockwork AI, Ploro, and Centage all sell some version of "project our
// cash position forward." Their versions sync a full accounting ledger;
// VELYNK's already has the two numbers that matter most for a freelancer
// or small business - invoices (money coming in) and expenses (money
// going out) - so a real, honest projection is buildable directly from
// data already in the app, with no external sync required.
//
// Method: take the trailing `historyMonths` of actuals, compute average
// monthly inflow (paid invoices + a discounted estimate of outstanding
// ones, weighted by how overdue they are) and average monthly outflow
// (expenses), then project forward `forecastMonths`. Three scenarios
// (best/likely/worst) just scale the projected inflow, since revenue is
// the variable freelancers are most uncertain about - expenses are
// assumed roughly stable, which is the standard simplifying assumption
// this class of tool uses for an early "at a glance" forecast.
// =====================================================================

export type ForecastScenario = 'worst' | 'likely' | 'best';

export interface ForecastPoint {
  month: string; // "2026-09"
  label: string; // "Sep 2026"
  projectedInflow: number;
  projectedOutflow: number;
  projectedNet: number;
  runningBalance: number;
  isProjection: boolean;
}

const SCENARIO_MULTIPLIER: Record<ForecastScenario, number> = {
  worst: 0.7,
  likely: 1.0,
  best: 1.25,
}; 

function monthKey(dateStr: string): string {
  return dateStr.slice(0, 7); // "YYYY-MM"
}

function monthLabel(monthKeyStr: string): string {
  const [y, m] = monthKeyStr.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

function invoiceTotal(invoice: any): number {
  return (invoice.items || []).reduce((s: number, i: any) => {
    const line = (i.quantity || 0) * (i.rate || 0);
    const tax = (line * (i.taxRate || 0)) / 100;
    return s + line + tax - (i.discount || 0);
  }, 0);
}

/**
 * Historical actuals, grouped by month: paid-invoice inflow and expense
 * outflow. Used both to show "how we got here" and to derive the average
 * run-rate the forward projection is based on.
 */
export function getHistoricalCashFlow(invoices: any[], expenses: any[], historyMonths = 6): ForecastPoint[] {
  const now = new Date();
  const months: string[] = [];
  for (let i = historyMonths - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }

  let runningBalance = 0;
  return months.map((mk) => {
    const inflow = invoices
      .filter((inv: any) => inv.status === 'paid' && inv.paidAt && monthKey(inv.paidAt) === mk)
      .reduce((s: number, inv: any) => s + invoiceTotal(inv), 0);
    const outflow = expenses
      .filter((e: any) => monthKey(e.date) === mk)
      .reduce((s: number, e: any) => s + (e.amount || 0), 0);
    const net = inflow - outflow;
    runningBalance += net;
    return {
      month: mk,
      label: monthLabel(mk),
      projectedInflow: inflow,
      projectedOutflow: outflow,
      projectedNet: net,
      runningBalance,
      isProjection: false,
    };
  });
}

export function getCashFlowForecast(
  invoices: any[],
  expenses: any[],
  scenario: ForecastScenario = 'likely',
  historyMonths = 6,
  forecastMonths = 6
): ForecastPoint[] {
  const history = getHistoricalCashFlow(invoices, expenses, historyMonths);
  const startingBalance = history.length ? history[history.length - 1].runningBalance : 0;

  const avgInflow = history.reduce((s, p) => s + p.projectedInflow, 0) / Math.max(1, history.length);
  const avgOutflow = history.reduce((s, p) => s + p.projectedOutflow, 0) / Math.max(1, history.length);

  // Outstanding (sent/overdue) invoices are added into the first
  // projected month at a discount based on how likely they are to be
  // collected - unpaid-but-not-yet-due counts fuller than long-overdue.
  const outstanding = invoices.filter((inv: any) => inv.status && inv.status !== 'paid' && inv.status !== 'draft' && inv.status !== 'void');
  const outstandingValue = outstanding.reduce((s: number, inv: any) => {
    const daysOverdue = inv.dueDate ? Math.max(0, Math.round((Date.now() - new Date(inv.dueDate).getTime()) / 86400000)) : 0;
    const collectionOdds = daysOverdue > 60 ? 0.3 : daysOverdue > 30 ? 0.6 : daysOverdue > 0 ? 0.85 : 1.0;
    return s + invoiceTotal(inv) * collectionOdds;
  }, 0);

  const multiplier = SCENARIO_MULTIPLIER[scenario];
  const now = new Date();
  let runningBalance = startingBalance;
  const projected: ForecastPoint[] = [];

  for (let i = 1; i <= forecastMonths; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const inflow = avgInflow * multiplier + (i === 1 ? outstandingValue : 0);
    const outflow = avgOutflow;
    const net = inflow - outflow;
    runningBalance += net;
    projected.push({
      month: mk,
      label: monthLabel(mk),
      projectedInflow: Math.round(inflow),
      projectedOutflow: Math.round(outflow),
      projectedNet: Math.round(net),
      runningBalance: Math.round(runningBalance),
      isProjection: true,
    });
  }

  return [...history, ...projected];
}

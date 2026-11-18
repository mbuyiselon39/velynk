import { formatCurrencyPrecise } from './currencies.ts';
// =====================================================================
// VELYNK · FINANCIAL & COMMERCIAL ENGINE
// =====================================================================
// Every calculator in the app is a thin presentation layer over the pure
// functions in this file. Keeping the maths in one dependency-free module
// means it can be unit-tested exactly, reused by the invoice builder, the
// reports screen and the public calculators, and audited line by line.
//
// Conventions:
// - All monetary values are plain numbers (no floats-as-strings games).
// - Money is rounded to 2 decimals with round2() at every boundary, so a
//   total always equals the sum of the rounded parts a user can see.
// - Percentages are expressed as whole numbers (15 means 15%, not 0.15).
// - Nothing here touches the DOM, localStorage or the network.
// =====================================================================

/** Round a monetary value to 2 decimal places, half-up, avoiding binary drift. */
export function round2(n: number): number {
  if (!Number.isFinite(n)) return 0;
  // The epsilon nudge corrects values such as 1.005 which are stored as
  // 1.00499999999999989 and would otherwise round down.
  const rounded = Math.round((n + Number.EPSILON) * 100) / 100;
  // Math.round(-0.4) is -0, which renders as "-0.00" in some formatters.
  // Adding 0 collapses negative zero to positive zero.
  return rounded + 0;
}

/** Round to a given number of decimals (used for percentages and rates). */
export function roundTo(n: number, decimals: number): number {
  if (!Number.isFinite(n)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((n + Number.EPSILON) * factor) / factor;
}

/** Clamp a number into an inclusive range, treating NaN as the minimum. */
export function clamp(n: number, min: number, max: number): number {
  const v = Number.isFinite(n) ? n : min;
  return Math.min(max, Math.max(min, v));
}

/** Safe numeric parse for form input: empty/garbage becomes `fallback`. */
export function num(value: unknown, fallback = 0): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
  if (typeof value === 'string') {
    const cleaned = value.replace(/[^0-9.-]/g, '');
    if (!cleaned || cleaned === '-' || cleaned === '.') return fallback;
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

// =====================================================================
// 1. INVOICE & LINE-ITEM TOTALS
// =====================================================================
// The single source of truth for invoice arithmetic. The invoice builder,
// the PDF renderer and the calculators all call this, so a number quoted by
// a calculator is always identical to the number on the invoice.
//
// Per line:  gross = qty x rate
//            discount is a fixed amount, capped at gross
//            net   = gross - discount      (the taxable base)
//            tax   = net x taxRate / 100
//            total = net + tax

export interface LineItemInput {
  description?: string;
  quantity: number;
  rate: number;
  /** Percentage, e.g. 15 for 15% VAT. Defaults to 0. */
  taxRate?: number;
  /** Fixed discount amount for this line, not a percentage. Defaults to 0. */
  discount?: number;
  unit?: string;
}

export interface LineTotals {
  gross: number;
  discount: number;
  net: number;
  tax: number;
  total: number;
}

/** Totals for a single invoice line. */
export function lineTotals(item: LineItemInput): LineTotals {
  const quantity = Math.max(0, num(item?.quantity));
  const rate = Math.max(0, num(item?.rate));
  const taxRate = clamp(num(item?.taxRate), 0, 100);

  const gross = round2(quantity * rate);
  // A discount can never exceed the line value, and never goes negative.
  const discount = round2(clamp(num(item?.discount), 0, gross));
  const net = round2(gross - discount);
  const tax = round2((net * taxRate) / 100);
  const total = round2(net + tax);

  return { gross, discount, net, tax, total };
}

export interface InvoiceTotals {
  /** Sum of line subtotals after discounts, before tax. */
  subtotal: number;
  /** Sum of all line discounts. */
  discountTotal: number;
  /** Sum of all line tax. */
  taxTotal: number;
  /** subtotal + taxTotal. */
  total: number;
  /** Tax broken down per rate, useful for VAT201 returns. */
  taxByRate: { rate: number; base: number; tax: number }[];
}

/** Totals for a whole invoice (or estimate). */
export function invoiceTotals(items: LineItemInput[]): InvoiceTotals {
  const safeItems = Array.isArray(items) ? items : [];
  const byRate = new Map<number, { base: number; tax: number }>();

  let subtotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;

  for (const item of safeItems) {
    const t = lineTotals(item);
    subtotal += t.net;
    discountTotal += t.discount;
    taxTotal += t.tax;

    const rate = clamp(num(item?.taxRate), 0, 100);
    const bucket = byRate.get(rate) ?? { base: 0, tax: 0 };
    bucket.base += t.net;
    bucket.tax += t.tax;
    byRate.set(rate, bucket);
  }

  return {
    subtotal: round2(subtotal),
    discountTotal: round2(discountTotal),
    taxTotal: round2(taxTotal),
    total: round2(subtotal + taxTotal),
    taxByRate: Array.from(byRate.entries())
      .map(([rate, v]) => ({ rate, base: round2(v.base), tax: round2(v.tax) }))
      .sort((a, b) => a.rate - b.rate),
  };
}

// =====================================================================
// 2. VAT / TAX CALCULATOR
// =====================================================================
// Supports both directions, which is what trips people up in practice:
// - exclusive: the amount entered excludes tax (add tax on top)
// - inclusive: the amount entered already includes tax (extract it)

export interface VatBreakdown {
  net: number;
  vat: number;
  gross: number;
  rate: number;
  mode: 'exclusive' | 'inclusive';
}

export function vatBreakdown(amount: number, rate = 15, mode: 'exclusive' | 'inclusive' = 'exclusive'): VatBreakdown {
  const value = Math.max(0, num(amount));
  const r = clamp(num(rate), 0, 100);

  if (mode === 'inclusive') {
    const gross = round2(value);
    const net = round2(value / (1 + r / 100));
    const vat = round2(gross - net);
    return { net, vat, gross, rate: r, mode };
  }

  const net = round2(value);
  const vat = round2((net * r) / 100);
  const gross = round2(net + vat);
  return { net, vat, gross, rate: r, mode };
}

// =====================================================================
// 3. PRICING: MARKUP, MARGIN, BREAK-EVEN
// =====================================================================

/** Selling price from cost and markup-on-cost percentage. */
export function priceFromMarkup(cost: number, markupPct: number): number {
  return round2(Math.max(0, num(cost)) * (1 + Math.max(0, num(markupPct)) / 100));
}

/** Selling price from cost and target gross margin percentage (margin on price). */
export function priceFromMargin(cost: number, marginPct: number): number {
  const c = Math.max(0, num(cost));
  const m = clamp(num(marginPct), 0, 99.99); // a 100% margin is impossible
  return round2(c / (1 - m / 100));
}

/** Gross margin percentage achieved at a given price. */
export function marginFromPrice(cost: number, price: number): number {
  const p = num(price);
  if (p <= 0) return 0;
  const c = Math.max(0, num(cost));
  return roundTo(((p - c) / p) * 100, 2);
}

/** Markup-on-cost percentage implied by a price. */
export function markupFromPrice(cost: number, price: number): number {
  const c = num(cost);
  if (c <= 0) return 0;
  const p = Math.max(0, num(price));
  return roundTo(((p - c) / c) * 100, 2);
}

export interface BreakEvenResult {
  contributionPerUnit: number;
  contributionMarginPct: number;
  breakEvenUnits: number;
  breakEvenRevenue: number;
  unitsForTargetProfit: number | null;
}

/**
 * Break-even analysis.
 * Fixed costs are covered once cumulative contribution (price - variable
 * cost) equals them, so break-even units = fixed / contribution.
 */
export function breakEven(
  fixedCosts: number,
  pricePerUnit: number,
  variableCostPerUnit: number,
  targetProfit = 0
): BreakEvenResult {
  const fixed = Math.max(0, num(fixedCosts));
  const price = Math.max(0, num(pricePerUnit));
  const variable = Math.max(0, num(variableCostPerUnit));
  const contribution = round2(price - variable);

  if (contribution <= 0) {
    return {
      contributionPerUnit: contribution,
      contributionMarginPct: price > 0 ? roundTo((contribution / price) * 100, 2) : 0,
      breakEvenUnits: 0,
      breakEvenRevenue: 0,
      unitsForTargetProfit: null,
    };
  }

  const breakEvenUnits = Math.ceil(fixed / contribution);
  const target = Math.max(0, num(targetProfit));

  return {
    contributionPerUnit: contribution,
    contributionMarginPct: roundTo((contribution / price) * 100, 2),
    breakEvenUnits,
    breakEvenRevenue: round2(breakEvenUnits * price),
    unitsForTargetProfit: Math.ceil((fixed + target) / contribution),
  };
}

// =====================================================================
// 4. FREELANCE HOURLY RATE
// =====================================================================
// Works backwards from the income you actually want to keep. This is the
// calculation most freelancers get wrong: they divide a salary by 2,080
// hours and forget that only a fraction of their week is billable.

export interface HourlyRateInput {
  /** Take-home income you want to draw per year. */
  targetAnnualIncome: number;
  /** Business overheads per year (software, insurance, accounting...). */
  annualOverheads?: number;
  /** Hours you actually work per week. */
  hoursPerWeek?: number;
  /** Weeks worked per year (52 minus leave and public holidays). */
  weeksPerYear?: number;
  /** Percentage of working hours that can be billed (0-100). */
  billableUtilisationPct?: number;
}

export interface HourlyRateResult {
  billableHoursPerYear: number;
  /** Income + overheads that must be recovered from billable hours. */
  requiredRevenue: number;
  hourlyRate: number;
  dayRate: number;
  weekRate: number;
  monthRate: number;
  effectiveUtilisationPct: number;
}

export function hourlyRate(input: HourlyRateInput): HourlyRateResult {
  const target = Math.max(0, num(input?.targetAnnualIncome));
  const overheads = Math.max(0, num(input?.annualOverheads));
  const hours = clamp(num(input?.hoursPerWeek, 40), 0, 168);
  const weeks = clamp(num(input?.weeksPerYear, 46), 0, 52);
  const utilisation = clamp(num(input?.billableUtilisationPct, 70), 0, 100);

  const totalHours = hours * weeks;
  const billableHours = roundTo((totalHours * utilisation) / 100, 2);
  const requiredRevenue = target + overheads;
  // Guard against a divide-by-zero when someone enters 0 billable hours.
  const rate = billableHours > 0 ? requiredRevenue / billableHours : 0;

  return {
    billableHoursPerYear: billableHours,
    requiredRevenue: round2(requiredRevenue),
    hourlyRate: round2(rate),
    dayRate: round2(rate * 8),
    weekRate: round2(rate * hours),
    monthRate: round2((rate * billableHours) / 12),
    effectiveUtilisationPct: roundTo(utilisation, 1),
  };
}

// =====================================================================
// 5. PAYE, UIF AND SDL (SOUTH AFRICA)
// =====================================================================
// Statutory payroll maths for South African employers. Rates and rebates
// are declared as constants so they can be updated each February without
// touching the algorithms. Values below reflect the 2026/27 tax year.
//
// Sources: SARS PAYE deduction tables, Unemployment Insurance Act (1% each
// side, capped at the maximum contribution ceiling) and the Skills
// Development Levy Act (1% of payroll above the annual exemption).

export interface TaxBracket {
  /** Lower bound of taxable annual income (inclusive). */
  from: number;
  /** Upper bound of taxable annual income (exclusive); null = no limit. */
  to: number | null;
  /** Marginal rate as a percentage. */
  rate: number;
  /** Fixed base tax at the bottom of the bracket. */
  base: number;
}

/** 2026/27 individual income tax brackets (annual, ZAR). */
export const PAYE_BRACKETS: TaxBracket[] = [
  { from: 0, to: 245_100, rate: 18, base: 0 },
  { from: 245_100, to: 383_100, rate: 26, base: 44_118 },
  { from: 383_100, to: 530_200, rate: 31, base: 79_998 },
  { from: 530_200, to: 695_800, rate: 36, base: 125_599 },
  { from: 695_800, to: 887_000, rate: 39, base: 185_215 },
  { from: 887_000, to: 1_878_600, rate: 41, base: 259_783 },
  { from: 1_878_600, to: null, rate: 45, base: 666_339 },
];

/** Annual primary, secondary and tertiary rebates for 2026/27 (ZAR). */
export const PAYE_REBATES = {
  primary: 17_820,
  secondary: 9_765, // age 65+
  tertiary: 3_249, // age 75+
  /** Annual income above which tax becomes payable for under-65s. */
  threshold: 95_750,
};

/** UIF: 1% employee + 1% employer, on earnings up to this monthly ceiling. */
export const UIF = {
  employeeRatePct: 1,
  employerRatePct: 1,
  monthlyEarningsCeiling: 17_712,
  maxMonthlyContribution: 177.12,
};

/** SDL: 1% of payroll, only once annual payroll exceeds the exemption. */
export const SDL = {
  ratePct: 1,
  annualPayrollExemption: 500_000,
};

export interface PayeResult {
  taxableIncome: number;
  taxBeforeRebates: number;
  rebates: number;
  annualTax: number;
  monthlyTax: number;
  marginalRatePct: number;
  effectiveRatePct: number;
}

/**
 * Annual PAYE for a given taxable income.
 * Applies the bracket's fixed base + marginal rate on the excess, then
 * subtracts the age-appropriate rebates (never below zero).
 */
export function calculatePaye(taxableAnnualIncome: number, age = 30): PayeResult {
  const income = Math.max(0, num(taxableAnnualIncome));
  // The upper bound is inclusive: a taxable income of exactly 245,100 sits in
  // the 18% bracket, matching how the SARS deduction tables are published.
  // The fixed bases make tax continuous across boundaries either way, so this
  // only affects the reported marginal rate, never the amount owed.
  const bracket = PAYE_BRACKETS.find((b) => income >= b.from && (b.to === null || income <= b.to)) ?? PAYE_BRACKETS[PAYE_BRACKETS.length - 1];

  const taxBeforeRebates = round2(bracket.base + ((income - bracket.from) * bracket.rate) / 100);

  let rebates = PAYE_REBATES.primary;
  if (num(age) >= 65) rebates += PAYE_REBATES.secondary;
  if (num(age) >= 75) rebates += PAYE_REBATES.tertiary;

  const annualTax = round2(Math.max(0, taxBeforeRebates - rebates));

  return {
    taxableIncome: round2(income),
    taxBeforeRebates,
    rebates: round2(rebates),
    annualTax,
    monthlyTax: round2(annualTax / 12),
    marginalRatePct: bracket.rate,
    effectiveRatePct: income > 0 ? roundTo((annualTax / income) * 100, 2) : 0,
  };
}

export interface PayrollInput {
  monthlyGross: number;
  age?: number;
  /** Set false to exclude UIF (e.g. for contractors). */
  applyUif?: boolean;
  /** Annual employer payroll, used to decide whether SDL applies. */
  annualPayrollForSdl?: number;
}

export interface PayrollResult {
  monthlyGross: number;
  annualGross: number;
  paye: PayeResult;
  uifEmployee: number;
  uifEmployer: number;
  sdlEmployer: number;
  /** What the employee takes home each month. */
  monthlyNet: number;
  /** What the employer pays each month, including contributions. */
  monthlyCostToEmployer: number;
}

export function calculatePayroll(input: PayrollInput): PayrollResult {
  const monthlyGross = round2(Math.max(0, num(input?.monthlyGross)));
  const annualGross = round2(monthlyGross * 12);
  const paye = calculatePaye(annualGross, input?.age ?? 30);

  const applyUif = input?.applyUif !== false;
  const uifBase = Math.min(monthlyGross, UIF.monthlyEarningsCeiling);
  const uifEmployee = applyUif ? round2(Math.min((uifBase * UIF.employeeRatePct) / 100, UIF.maxMonthlyContribution)) : 0;
  const uifEmployer = applyUif ? round2(Math.min((uifBase * UIF.employerRatePct) / 100, UIF.maxMonthlyContribution)) : 0;

  const annualPayroll = num(input?.annualPayrollForSdl, annualGross);
  const sdlApplies = annualPayroll > SDL.annualPayrollExemption;
  const sdlEmployer = sdlApplies ? round2((monthlyGross * SDL.ratePct) / 100) : 0;

  const monthlyNet = round2(monthlyGross - paye.monthlyTax - uifEmployee);
  const monthlyCostToEmployer = round2(monthlyGross + uifEmployer + sdlEmployer);

  return { monthlyGross, annualGross, paye, uifEmployee, uifEmployer, sdlEmployer, monthlyNet, monthlyCostToEmployer };
}

// =====================================================================
// 6. LOAN / FINANCE REPAYMENT
// =====================================================================
// Standard amortising annuity. Used for equipment finance and the
// "should I borrow to grow?" decision.

export interface LoanResult {
  monthlyPayment: number;
  totalPaid: number;
  totalInterest: number;
  months: number;
  effectiveAnnualRatePct: number;
}

export function loanRepayment(principal: number, annualRatePct: number, months: number): LoanResult {
  const p = Math.max(0, num(principal));
  const annualRate = Math.max(0, num(annualRatePct));
  const n = Math.max(1, Math.round(num(months)));

  if (p === 0) return { monthlyPayment: 0, totalPaid: 0, totalInterest: 0, months: n, effectiveAnnualRatePct: annualRate };

  const monthlyRate = annualRate / 100 / 12;
  // Zero-interest loans are simply the principal split across the term.
  const payment = monthlyRate === 0 ? p / n : (p * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -n));

  const monthlyPayment = round2(payment);
  const totalPaid = round2(monthlyPayment * n);

  return {
    monthlyPayment,
    totalPaid,
    totalInterest: round2(totalPaid - p),
    months: n,
    effectiveAnnualRatePct: annualRate,
  };
}

/** Full month-by-month amortisation schedule, for auditing a repayment plan. */
export function amortisationSchedule(principal: number, annualRatePct: number, months: number) {
  const p = Math.max(0, num(principal));
  const annualRate = Math.max(0, num(annualRatePct));
  const n = Math.max(1, Math.round(num(months)));
  const monthlyRate = annualRate / 100 / 12;
  const payment = monthlyRate === 0 ? p / n : (p * monthlyRate) / (1 - Math.pow(1 + monthlyRate, -n));

  const rows: { month: number; opening: number; interest: number; principal: number; closing: number }[] = [];
  let balance = p;

  for (let month = 1; month <= n; month++) {
    const interest = round2(balance * monthlyRate);
    const principalPortion = round2(Math.min(payment - interest, balance));
    const closing = round2(Math.max(0, balance - principalPortion));
    rows.push({ month, opening: round2(balance), interest, principal: principalPortion, closing });
    balance = closing;
  }

  return rows;
}

// =====================================================================
// 7. QUOTE / ESTIMATE CONVERSION
// =====================================================================
// Turning an accepted quote into an invoice involves a deposit and a
// retention, and both change the cash-flow picture. These helpers keep the
// numbers consistent with invoiceTotals().

export interface QuoteResult {
  total: number;
  depositAmount: number;
  balanceDue: number;
  retentionHeld: number;
}

export function quoteConversion(totalInclTax: number, depositPct: number, retentionPct = 0): QuoteResult {
  const total = round2(Math.max(0, num(totalInclTax)));
  const deposit = round2((total * clamp(num(depositPct), 0, 100)) / 100);
  const retention = round2((total * clamp(num(retentionPct), 0, 100)) / 100);
  const balanceDue = round2(total - deposit - retention);

  return { total, depositAmount: deposit, balanceDue, retentionHeld: retention };
}

// =====================================================================
// 8. LATE-PAYMENT RISK SCORE
// =====================================================================
// Deterministic, explainable scoring so a freelancer can see *why* an
// invoice is flagged, rather than a black-box number. Returns 0-100 where
// higher means more likely to be paid late.

export interface RiskInput {
  amount: number;
  daysOverdue: number;
  /** Number of previous late payments from this client. */
  priorLateCount?: number;
  /** Average days late historically for this client. */
  priorAvgDaysLate?: number;
  /** A partial payment has already been received. */
  partiallyPaid?: boolean;
}

export interface RiskResult {
  score: number;
  band: 'low' | 'medium' | 'high' | 'critical';
  label: string;
  reasons: string[];
}

export function paymentRisk(input: RiskInput): RiskResult {
  const amount = Math.max(0, num(input?.amount));
  const daysOverdue = num(input?.daysOverdue);
  const priorLate = Math.max(0, num(input?.priorLateCount));
  const avgLate = Math.max(0, num(input?.priorAvgDaysLate));

  let score = 10;
  const reasons: string[] = [];

  if (daysOverdue > 0) {
    score += Math.min(45, daysOverdue * 0.9);
    reasons.push(`Already ${Math.round(daysOverdue)} day${Math.round(daysOverdue) === 1 ? '' : 's'} overdue`);
  }
  if (amount >= 25_000) {
    score += 20;
    reasons.push('High invoice value relative to typical cash flow');
  } else if (amount >= 10_000) {
    score += 12;
    reasons.push('Mid-size invoice value');
  }
  if (priorLate >= 3) {
    score += 18;
    reasons.push(`${priorLate} previous late payments from this client`);
  } else if (priorLate > 0) {
    score += extraLateWeight(priorLate);
    reasons.push(`${priorLate} previous late payment${priorLate === 1 ? '' : 's'}`);
  }
  if (avgLate >= 14) {
    score += 10;
    reasons.push(`Client pays ${Math.round(avgLate)} days late on average`);
  }
  if (input?.partiallyPaid) {
    score -= 15;
    reasons.push('Partial payment already received');
  }

  score = Math.round(clamp(score, 0, 100));

  const band: RiskResult['band'] = score >= 80 ? 'critical' : score >= 60 ? 'high' : score >= 35 ? 'medium' : 'low';
  const label = band === 'critical' ? 'Critical risk' : band === 'high' ? 'High risk' : band === 'medium' ? 'Medium risk' : 'Low risk';

  if (!reasons.length) reasons.push('On time, no adverse payment history');

  return { score, band, label, reasons };
}

function extraLateWeight(count: number): number {
  return Math.min(12, count * 4);
}

// =====================================================================
// 9. MULTI-CURRENCY CONVERSION
// =====================================================================
// Rates are expressed as "units of currency per 1 ZAR" is avoided in favour
// of the more intuitive "ZAR per 1 unit", which matches how the app stores
// its base currency.

/**
 * Convert an amount between currencies using ZAR-per-unit rates.
 *
 * Note for callers doing reconciliation: this rounds to cents in the target
 * currency, so converting A->B->A is not guaranteed to be lossless. The drift
 * is bounded by half a cent scaled by the A-per-B rate. Any report that must
 * balance should store the original amount and the rate used, not the
 * converted figure alone.
 */
export function convertCurrency(
  amount: number,
  from: { code: string; zarPerUnit: number },
  to: { code: string; zarPerUnit: number }
): number {
  const value = num(amount);
  const fromRate = num(from?.zarPerUnit);
  const toRate = num(to?.zarPerUnit);
  if (fromRate <= 0 || toRate <= 0) return 0;
  if (from?.code === to?.code) return round2(value);
  return round2((value * fromRate) / toRate);
}

// =====================================================================
// 10. CASH RUNWAY
// =====================================================================
// How many months the business can survive at its current burn. This is the
// single most requested number from founders and the reason a workspace
// beats a spreadsheet.

export interface RunwayResult {
  monthlyBurn: number;
  runwayMonths: number | null;
  isProfitable: boolean;
}

export function cashRunway(cashOnHand: number, monthlyInflow: number, monthlyOutflow: number): RunwayResult {
  const cash = Math.max(0, num(cashOnHand));
  const inflow = Math.max(0, num(monthlyInflow));
  const outflow = Math.max(0, num(monthlyOutflow));
  const burn = round2(outflow - inflow);

  if (burn <= 0) {
    // Cash is growing, so there is no finite runway to report.
    return { monthlyBurn: burn, runwayMonths: null, isProfitable: true };
  }
  return { monthlyBurn: burn, runwayMonths: roundTo(cash / burn, 1), isProfitable: false };
}

// =====================================================================
// 11. RECURRING REVENUE METRICS (MRR / ARR / CHURN)
// =====================================================================
// Organisational-grade subscription reporting for teams that bill monthly.

export interface RevenueMetricsInput {
  activeMonthlyRevenue: number;
  startOfPeriodRevenue: number;
  churnedRevenue: number;
  newRevenue?: number;
}

export interface RevenueMetrics {
  mrr: number;
  arr: number;
  churnPct: number;
  netNewMrr: number;
  /** Customer lifetime value style multiple: 1 / churn. */
  averageLifetimeMonths: number | null;
}

export function revenueMetrics(input: RevenueMetricsInput): RevenueMetrics {
  const mrr = round2(Math.max(0, num(input?.activeMonthlyRevenue)));
  const opening = Math.max(0, num(input?.startOfPeriodRevenue));
  const churned = Math.max(0, num(input?.churnedRevenue));
  const churnPct = opening > 0 ? roundTo((churned / opening) * 100, 2) : 0;

  return {
    mrr,
    arr: round2(mrr * 12),
    churnPct,
    netNewMrr: round2(mrr - opening + churned),
    averageLifetimeMonths: churnPct > 0 ? roundTo(100 / churnPct, 1) : null,
  };
}

// =====================================================================
// 12. CAPACITY & UTILISATION PLANNING (TEAM SCALING)
// =====================================================================
// For SMEs and enterprises: how much delivery capacity does the team have,
// and what revenue can that capacity support?

export interface CapacityInput {
  headcount: number;
  hoursPerWeek: number;
  billableUtilisationPct: number;
  hourlyRate: number;
  weeksPerYear?: number;
}

export interface CapacityResult {
  totalBillableHours: number;
  monthlyBillableHours: number;
  annualRevenueCapacity: number;
  monthlyRevenueCapacity: number;
}

export function capacityPlan(input: CapacityInput): CapacityResult {
  const headcount = Math.max(0, Math.floor(num(input?.headcount)));
  const hours = clamp(num(input?.hoursPerWeek, 40), 0, 168);
  const utilisation = clamp(num(input?.billableUtilisationPct, 70), 0, 100);
  const rate = Math.max(0, num(input?.hourlyRate));
  const weeks = clamp(num(input?.weeksPerYear, 46), 0, 52);

  const totalBillableHours = roundTo(headcount * hours * weeks * (utilisation / 100), 2);
  const annualRevenue = totalBillableHours * rate;

  return {
    totalBillableHours,
    monthlyBillableHours: roundTo(totalBillableHours / 12, 2),
    annualRevenueCapacity: round2(annualRevenue),
    monthlyRevenueCapacity: round2(annualRevenue / 12),
  };
}

// =====================================================================
// 13. DISCOUNT & PAYMENT TERMS
// =====================================================================
// "2% off if paid in 7 days" style early-settlement discounts, plus the
// true annualised cost of offering them.

export interface EarlySettlementResult {
  discountedTotal: number;
  savingToClient: number;
  /** Annualised cost to the business of financing the discount. */
  annualisedCostPct: number;
}

export function earlySettlement(total: number, discountPct: number, payWithinDays: number): EarlySettlementResult {
  const t = Math.max(0, num(total));
  const pct = clamp(num(discountPct), 0, 100);
  const days = Math.max(1, num(payWithinDays, 7));

  const discountedTotal = round2(t * (1 - pct / 100));
  const saving = round2(t - discountedTotal);
  // Annualising: the discount is the cost of being paid `days` earlier.
  const annualisedCostPct = discountedTotal > 0 ? roundTo(((saving / discountedTotal) * (365 / days)) * 100, 2) : 0;

  return { discountedTotal, savingToClient: saving, annualisedCostPct };
}

/** Simple percentage discount applied to a tax-inclusive total. */
export function applyDiscount(total: number, discountPct: number): number {
  const t = Math.max(0, num(total));
  return round2(t * (1 - clamp(num(discountPct), 0, 100) / 100));
}

// =====================================================================
// 14. GROWTH & TARGET PLANNING
// =====================================================================
// How long until we hit the revenue target at this growth rate?

export interface GrowthResult {
  monthsToTarget: number | null;
  projectedRevenue: number;
  requiredMonthlyGrowthPct: number | null;
}

export function growthToTarget(currentMonthlyRevenue: number, monthlyGrowthPct: number, targetMonthlyRevenue: number, maxMonths = 120): GrowthResult {
  const current = Math.max(0, num(currentMonthlyRevenue));
  const target = Math.max(0, num(targetMonthlyRevenue));
  const growth = num(monthlyGrowthPct) / 100;

  if (target <= current) {
    return { monthsToTarget: 0, projectedRevenue: current, requiredMonthlyGrowthPct: 0 };
  }
  if (growth <= 0) {
    return { monthsToTarget: null, projectedRevenue: current, requiredMonthlyGrowthPct: null };
  }

  // Solve current * (1+g)^n = target  =>  n = ln(target/current) / ln(1+g)
  const exact = Math.log(target / current) / Math.log(1 + growth);
  const months = Math.ceil(exact);

  return {
    monthsToTarget: months <= maxMonths ? months : null,
    projectedRevenue: round2(current * Math.pow(1 + growth, Math.min(months, maxMonths))),
    requiredMonthlyGrowthPct: roundTo((Math.pow(target / current, 1 / Math.max(1, months)) - 1) * 100, 2),
  };
}

// =====================================================================
// 15. FORMATTING HELPERS
// =====================================================================
// Kept here so calculators, invoices and reports always render money
// identically for a given currency and locale.

export function formatMoney(amount: number, currency = 'ZAR', locale?: string): string {
  // Delegates to the currency registry. The old implementation forced two
  // decimal places for every currency, which rendered yen as "¥1,500.00".
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  try {
    return formatCurrencyPrecise(safe, currency, locale);
  } catch {
    return `${currency} ${round2(safe).toFixed(2)}`;
  }
}

export function formatPercent(value: number, decimals = 2): string {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  return `${roundTo(safe, decimals).toFixed(decimals)}%`;
}

export function formatNumber(value: number, decimals = 0): string {
  const safe = Number.isFinite(Number(value)) ? Number(value) : 0;
  try {
    return new Intl.NumberFormat('en-ZA', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(safe);
  } catch {
    return safe.toFixed(decimals);
  }
}

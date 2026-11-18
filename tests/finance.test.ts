// =====================================================================
// VELYNK · FINANCIAL ENGINE TEST SUITE
// =====================================================================
// Run with: npm run test
//
// Every calculator in the app is a UI over finance.ts. These tests pin the
// maths down with hand-calculated expectations, so a refactor or a UI change
// can never silently alter a number a business relies on.
// =====================================================================

import assert from 'node:assert/strict';
import {
  round2, roundTo, clamp, num,
  lineTotals, invoiceTotals,
  vatBreakdown,
  priceFromMarkup, priceFromMargin, marginFromPrice, markupFromPrice,
  breakEven,
  hourlyRate,
  calculatePaye, calculatePayroll, PAYE_REBATES, UIF,
  loanRepayment, amortisationSchedule,
  quoteConversion,
  paymentRisk,
  convertCurrency,
  cashRunway,
  revenueMetrics,
  capacityPlan,
  earlySettlement, applyDiscount,
  growthToTarget,
  formatMoney, formatPercent,
} from '../finance.ts';

let passed = 0;
const failures: { name: string; error: string }[] = [];

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
  } catch (error) {
    failures.push({ name, error: error instanceof Error ? error.message : String(error) });
  }
}

function near(actual: number, expected: number, tolerance = 0.01, message = '') {
  assert.ok(
    Math.abs(actual - expected) <= tolerance,
    `${message} expected ${expected}, received ${actual} (tolerance ${tolerance})`
  );
}

// ---------------------------------------------------------------------
// Rounding primitives
// ---------------------------------------------------------------------
test('round2 handles binary floating point drift', () => {
  assert.equal(round2(1.005), 1.01); // notorious float case
  assert.equal(round2(2.675), 2.68);
  assert.equal(round2(0.1 + 0.2), 0.3);
  const negativeZero = round2(-0.004);
  assert.equal(negativeZero, 0);
  // Guard against -0, which formats as "-0.00" in Intl.NumberFormat.
  assert.ok(!Object.is(negativeZero, -0), 'round2 must not return negative zero');
});

test('round2 and roundTo are safe for non-finite input', () => {
  assert.equal(round2(NaN), 0);
  assert.equal(round2(Infinity), 0);
  assert.equal(roundTo(NaN, 2), 0);
});

test('clamp and num guard invalid input', () => {
  assert.equal(clamp(NaN, 0, 100), 0);
  assert.equal(clamp(150, 0, 100), 100);
  assert.equal(clamp(-5, 0, 100), 0);
  assert.equal(num('R 1,250.50'), 1250.5);
  assert.equal(num(''), 0);
  assert.equal(num('abc', 7), 7);
  assert.equal(num(undefined, 42), 42);
});

// ---------------------------------------------------------------------
// Line and invoice totals
// ---------------------------------------------------------------------
test('lineTotals: quantity x rate with 15% VAT', () => {
  const t = lineTotals({ quantity: 2, rate: 4500, taxRate: 15 });
  assert.equal(t.gross, 9000);
  assert.equal(t.discount, 0);
  assert.equal(t.net, 9000);
  assert.equal(t.tax, 1350);
  assert.equal(t.total, 10350);
});

test('lineTotals: fixed discount reduces the taxable base', () => {
  const t = lineTotals({ quantity: 1, rate: 1000, discount: 100, taxRate: 15 });
  assert.equal(t.gross, 1000);
  assert.equal(t.discount, 100);
  assert.equal(t.net, 900);
  assert.equal(t.tax, 135); // tax on 900, not on 1000
  assert.equal(t.total, 1035);
});

test('lineTotals: discount can never exceed the line value', () => {
  const t = lineTotals({ quantity: 1, rate: 500, discount: 9999 });
  assert.equal(t.discount, 500);
  assert.equal(t.net, 0);
  assert.equal(t.tax, 0);
  assert.equal(t.total, 0);
});

test('lineTotals: zero-rated and out-of-range tax', () => {
  assert.equal(lineTotals({ quantity: 3, rate: 100, taxRate: 0 }).total, 300);
  // A tax rate above 100 is clamped, never multiplied blindly.
  assert.equal(lineTotals({ quantity: 1, rate: 100, taxRate: 500 }).tax, 100);
  assert.equal(lineTotals({ quantity: 1, rate: 100, taxRate: -20 }).tax, 0);
});

test('lineTotals: fractional quantities', () => {
  const t = lineTotals({ quantity: 7.5, rate: 320, taxRate: 15 });
  assert.equal(t.gross, 2400);
  assert.equal(t.tax, 360);
  assert.equal(t.total, 2760);
});

test('invoiceTotals sums a multi-line invoice exactly', () => {
  const totals = invoiceTotals([
    { quantity: 2, rate: 4500, taxRate: 15 },   // 9000 net, 1350 tax
    { quantity: 1, rate: 1200, taxRate: 15 },   // 1200 net,  180 tax
    { quantity: 3, rate: 99.99, taxRate: 0 },   //  299.97 net, 0 tax
  ]);
  assert.equal(totals.subtotal, 10499.97);
  assert.equal(totals.taxTotal, 1530);
  assert.equal(totals.total, 12029.97);
});

test('invoiceTotals breaks tax down by rate for VAT201 returns', () => {
  const totals = invoiceTotals([
    { quantity: 1, rate: 1000, taxRate: 15 },
    { quantity: 1, rate: 2000, taxRate: 15 },
    { quantity: 1, rate: 500, taxRate: 0 },
  ]);
  const standard = totals.taxByRate.find((r) => r.rate === 15);
  const zero = totals.taxByRate.find((r) => r.rate === 0);
  assert.equal(standard?.base, 3000);
  assert.equal(standard?.tax, 450);
  assert.equal(zero?.base, 500);
  assert.equal(zero?.tax, 0);
});

test('invoiceTotals is total on empty and malformed input', () => {
  const empty = invoiceTotals([]);
  assert.equal(empty.total, 0);
  const malformed = invoiceTotals(null as any);
  assert.equal(malformed.total, 0);
});

test('invoiceTotals: stated total always equals the sum of visible parts', () => {
  const totals = invoiceTotals([
    { quantity: 3, rate: 333.33, taxRate: 15, discount: 10 },
    { quantity: 1, rate: 77.77, taxRate: 15 },
  ]);
  near(totals.total, totals.subtotal + totals.taxTotal, 0.001, 'total == subtotal + tax');
  assert.ok(totals.discountTotal > 0);
});

// ---------------------------------------------------------------------
// VAT calculator (both directions)
// ---------------------------------------------------------------------
test('VAT exclusive: add tax on top', () => {
  const v = vatBreakdown(1000, 15, 'exclusive');
  assert.equal(v.net, 1000);
  assert.equal(v.vat, 150);
  assert.equal(v.gross, 1150);
});

test('VAT inclusive: extract tax from the gross amount', () => {
  const v = vatBreakdown(1150, 15, 'inclusive');
  assert.equal(v.net, 1000);
  assert.equal(v.vat, 150);
  assert.equal(v.gross, 1150);
});

test('VAT inclusive round-trips with exclusive', () => {
  for (const amount of [99.99, 1, 4500, 123456.78]) {
    const forward = vatBreakdown(amount, 15, 'exclusive');
    const back = vatBreakdown(forward.gross, 15, 'inclusive');
    near(back.net, forward.net, 0.011, `round trip net for ${amount}`);
    near(forward.net + forward.vat, forward.gross, 0.001, `parts sum for ${amount}`);
  }
});

test('VAT at 0% is a pass-through', () => {
  const v = vatBreakdown(500, 0, 'exclusive');
  assert.equal(v.vat, 0);
  assert.equal(v.gross, 500);
});

test('VAT rejects negative amounts', () => {
  const v = vatBreakdown(-500, 15, 'exclusive');
  assert.equal(v.net, 0);
  assert.equal(v.gross, 0);
});

// ---------------------------------------------------------------------
// Markup, margin and break-even
// ---------------------------------------------------------------------
test('priceFromMarkup vs priceFromMargin differ as expected', () => {
  // 50% markup on 100 = 150. 50% margin on 100 = 200.
  assert.equal(priceFromMarkup(100, 50), 150);
  assert.equal(priceFromMargin(100, 50), 200);
});

test('margin and markup invert correctly', () => {
  const price = priceFromMargin(600, 40);
  assert.equal(price, 1000);
  assert.equal(marginFromPrice(600, 1000), 40);
  assert.equal(markupFromPrice(600, 1000), 66.67);
});

test('margin handles a 100% target without dividing by zero', () => {
  const price = priceFromMargin(100, 100);
  assert.ok(Number.isFinite(price));
  assert.ok(price > 0);
});

test('marginFromPrice guards zero price', () => {
  assert.equal(marginFromPrice(100, 0), 0);
});

test('breakEven computes units and revenue', () => {
  // Fixed 50,000, price 500, variable 300 -> contribution 200 -> 250 units.
  const r = breakEven(50_000, 500, 300);
  assert.equal(r.contributionPerUnit, 200);
  assert.equal(r.contributionMarginPct, 40);
  assert.equal(r.breakEvenUnits, 250);
  assert.equal(r.breakEvenRevenue, 125_000);
});

test('breakEven rounds up to a whole unit', () => {
  // 1000 / 300 = 3.33 -> must be 4 units, never 3.
  const r = breakEven(1000, 500, 200);
  assert.equal(r.breakEvenUnits, 4);
});

test('breakEven reports impossible economics instead of infinity', () => {
  const r = breakEven(10_000, 100, 150); // selling below variable cost
  assert.equal(r.breakEvenUnits, 0);
  assert.equal(r.unitsForTargetProfit, null);
});

test('breakEven solves for a target profit', () => {
  // (50,000 + 10,000) / 200 = 300 units
  const r = breakEven(50_000, 500, 300, 10_000);
  assert.equal(r.unitsForTargetProfit, 300);
});

// ---------------------------------------------------------------------
// Freelance hourly rate
// ---------------------------------------------------------------------
test('hourlyRate: billable hours, not total hours, drive the rate', () => {
  // 40h x 46 weeks = 1840 total hours; 70% billable = 1288 billable.
  const r = hourlyRate({
    targetAnnualIncome: 600_000,
    annualOverheads: 44_000,
    hoursPerWeek: 40,
    weeksPerYear: 46,
    billableUtilisationPct: 70,
  });
  assert.equal(r.billableHoursPerYear, 1288);
  assert.equal(r.requiredRevenue, 644_000);
  near(r.hourlyRate, 500, 0.01, 'hourly rate');
  assert.equal(r.dayRate, 4000);
});

test('hourlyRate collapses gracefully at zero utilisation', () => {
  const r = hourlyRate({ targetAnnualIncome: 500_000, billableUtilisationPct: 0 });
  assert.equal(r.hourlyRate, 0);
  assert.equal(r.billableHoursPerYear, 0);
});

test('hourlyRate clamps impossible utilisation values', () => {
  const r = hourlyRate({ targetAnnualIncome: 100_000, billableUtilisationPct: 250 });
  assert.ok(r.effectiveUtilisationPct <= 100);
  assert.ok(r.hourlyRate > 0);
});

// ---------------------------------------------------------------------
// PAYE / UIF / SDL
// ---------------------------------------------------------------------
test('PAYE: income below the tax threshold pays nothing', () => {
  const r = calculatePaye(90_000);
  assert.equal(r.annualTax, 0);
  assert.equal(r.monthlyTax, 0);
});

test('PAYE: first bracket is a flat 18%', () => {
  // 245,100 x 18% = 44,118; minus 17,820 rebate = 26,298
  const r = calculatePaye(245_100);
  assert.equal(r.taxBeforeRebates, 44_118);
  assert.equal(r.annualTax, 26_298);
  assert.equal(r.marginalRatePct, 18);
});

test('PAYE: brackets are continuous at every boundary', () => {
  // Tax just below and just above each boundary must not jump.
  const boundaries = [245_100, 383_100, 530_200, 695_800, 887_000, 1_878_600];
  for (const b of boundaries) {
    const below = calculatePaye(b - 1).taxBeforeRebates;
    const above = calculatePaye(b + 1).taxBeforeRebates;
    assert.ok(Math.abs(above - below) < 1.5, `discontinuity at ${b}: ${below} -> ${above}`);
  }
});

test('PAYE: second bracket uses base plus marginal on the excess', () => {
  // 383,100 -> 44,118 + 26% x (383,100 - 245,100) = 44,118 + 35,880 = 79,998
  const r = calculatePaye(383_100);
  assert.equal(r.taxBeforeRebates, 79_998);
});

test('PAYE: top bracket applies 45% with no upper limit', () => {
  const r = calculatePaye(3_000_000);
  assert.equal(r.marginalRatePct, 45);
  assert.ok(r.annualTax > 0);
});

test('PAYE: age rebates reduce tax correctly', () => {
  const under65 = calculatePaye(400_000, 30);
  const over65 = calculatePaye(400_000, 66);
  const over75 = calculatePaye(400_000, 80);
  assert.equal(under65.rebates, PAYE_REBATES.primary);
  assert.equal(over65.rebates, PAYE_REBATES.primary + PAYE_REBATES.secondary);
  assert.equal(over75.rebates, PAYE_REBATES.primary + PAYE_REBATES.secondary + PAYE_REBATES.tertiary);
  assert.ok(over65.annualTax < under65.annualTax);
  assert.ok(over75.annualTax < over65.annualTax);
});

test('PAYE: effective rate is always below the marginal rate', () => {
  for (const income of [200_000, 500_000, 900_000, 2_000_000]) {
    const r = calculatePaye(income);
    assert.ok(r.effectiveRatePct <= r.marginalRatePct, `effective <= marginal at ${income}`);
  }
});

test('PAYE: negative income is treated as zero', () => {
  const r = calculatePaye(-50_000);
  assert.equal(r.annualTax, 0);
});

test('UIF is capped at the monthly earnings ceiling', () => {
  // Below the ceiling: 1% of gross.
  const low = calculatePayroll({ monthlyGross: 10_000 });
  assert.equal(low.uifEmployee, 100);
  assert.equal(low.uifEmployer, 100);

  // Above the ceiling: capped.
  const high = calculatePayroll({ monthlyGross: 60_000 });
  assert.equal(high.uifEmployee, UIF.maxMonthlyContribution);
  assert.equal(high.uifEmployer, UIF.maxMonthlyContribution);
});

test('payroll net pay subtracts PAYE and employee UIF only', () => {
  const r = calculatePayroll({ monthlyGross: 30_000 });
  near(r.monthlyNet, r.monthlyGross - r.paye.monthlyTax - r.uifEmployee, 0.011, 'net pay');
  assert.ok(r.monthlyNet < r.monthlyGross);
});

test('payroll cost to employer adds employer contributions, not employee ones', () => {
  const r = calculatePayroll({ monthlyGross: 30_000 });
  near(r.monthlyCostToEmployer, r.monthlyGross + r.uifEmployer + r.sdlEmployer, 0.011, 'employer cost');
  assert.ok(r.monthlyCostToEmployer > r.monthlyGross);
});

test('SDL is exempt below the annual payroll threshold', () => {
  const small = calculatePayroll({ monthlyGross: 20_000, annualPayrollForSdl: 200_000 });
  assert.equal(small.sdlEmployer, 0);
  const large = calculatePayroll({ monthlyGross: 20_000, annualPayrollForSdl: 900_000 });
  assert.equal(large.sdlEmployer, 200); // 1% of 20,000
});

test('payroll can skip UIF for contractors', () => {
  const r = calculatePayroll({ monthlyGross: 25_000, applyUif: false });
  assert.equal(r.uifEmployee, 0);
  assert.equal(r.uifEmployer, 0);
});

// ---------------------------------------------------------------------
// Loan repayment
// ---------------------------------------------------------------------
test('loanRepayment matches a manually amortised loan', () => {
  // 100,000 at 12% over 24 months -> 4,707.35/month.
  const r = loanRepayment(100_000, 12, 24);
  near(r.monthlyPayment, 4707.35, 0.02, 'monthly payment');
  near(r.totalPaid, r.monthlyPayment * 24, 0.011, 'total paid');
  assert.ok(r.totalInterest > 0);
});

test('loanRepayment with zero interest is principal / months', () => {
  const r = loanRepayment(12_000, 0, 12);
  assert.equal(r.monthlyPayment, 1000);
  assert.equal(r.totalInterest, 0);
});

test('amortisation schedule clears the balance exactly', () => {
  const rows = amortisationSchedule(50_000, 15, 12);
  assert.equal(rows.length, 12);
  // Final closing balance must be zero, not a few cents.
  assert.equal(rows[rows.length - 1].closing, 0);
  // Interest + principal split must reconcile to the principal.
  const principalPaid = rows.reduce((sum, r) => sum + r.principal, 0);
  near(principalPaid, 50_000, 0.5, 'principal repaid');
});

test('amortisation schedule interest declines over time', () => {
  const rows = amortisationSchedule(100_000, 12, 24);
  assert.ok(rows[0].interest > rows[rows.length - 1].interest);
});

// ---------------------------------------------------------------------
// Quote conversion
// ---------------------------------------------------------------------
test('quoteConversion splits deposit, retention and balance', () => {
  const q = quoteConversion(115_000, 30, 10);
  assert.equal(q.depositAmount, 34_500);
  assert.equal(q.retentionHeld, 11_500);
  assert.equal(q.balanceDue, 69_000);
  near(q.depositAmount + q.retentionHeld + q.balanceDue, q.total, 0.001, 'parts sum to total');
});

test('quoteConversion clamps out-of-range percentages', () => {
  const q = quoteConversion(1000, 150, 0);
  assert.equal(q.depositAmount, 1000);
  assert.equal(q.balanceDue, 0);
});

// ---------------------------------------------------------------------
// Payment risk
// ---------------------------------------------------------------------
test('paymentRisk ranks an overdue, large, late-paying client as high', () => {
  const r = paymentRisk({ amount: 40_000, daysOverdue: 45, priorLateCount: 4, priorAvgDaysLate: 20 });
  assert.ok(r.score >= 60, `expected high score, got ${r.score}`);
  assert.ok(['high', 'critical'].includes(r.band));
  assert.ok(r.reasons.length >= 2);
});

test('paymentRisk ranks an on-time small invoice as low', () => {
  const r = paymentRisk({ amount: 2_000, daysOverdue: 0 });
  assert.ok(r.score < 35, `expected low score, got ${r.score}`);
  assert.equal(r.band, 'low');
});

test('paymentRisk rewards a partial payment', () => {
  const without = paymentRisk({ amount: 40_000, daysOverdue: 30 });
  const withPartial = paymentRisk({ amount: 40_000, daysOverdue: 30, partiallyPaid: true });
  assert.ok(withPartial.score < without.score);
});

test('paymentRisk score is always bounded 0-100', () => {
  const extreme = paymentRisk({ amount: 10_000_000, daysOverdue: 5000, priorLateCount: 99, priorAvgDaysLate: 400 });
  assert.ok(extreme.score <= 100 && extreme.score >= 0);
  const negative = paymentRisk({ amount: -500, daysOverdue: -10 });
  assert.ok(negative.score >= 0 && negative.score <= 100);
});

// ---------------------------------------------------------------------
// Currency conversion
// ---------------------------------------------------------------------
test('convertCurrency round-trips between two currencies', () => {
  const zar = { code: 'ZAR', zarPerUnit: 1 };
  const usd = { code: 'USD', zarPerUnit: 18 };
  assert.equal(convertCurrency(1800, zar, usd), 100);
  assert.equal(convertCurrency(100, usd, zar), 1800);
  // A round trip is not lossless: rounding to cents in the intermediate
  // currency is then multiplied back by the exchange rate. At R18/$, a half
  // cent of USD rounding becomes 9 cents of ZAR, so the honest bound is half
  // a cent scaled by the rate, not a flat cent.
  const roundTripped = convertCurrency(convertCurrency(5000, zar, usd), usd, zar);
  const bound = (0.005 * usd.zarPerUnit) + 0.005;
  assert.ok(
    Math.abs(roundTripped - 5000) <= bound,
    `round trip drift ${Math.abs(roundTripped - 5000).toFixed(4)} exceeds bound ${bound}`
  );
});

test('convertCurrency returns the same amount for the same currency', () => {
  const zar = { code: 'ZAR', zarPerUnit: 1 };
  assert.equal(convertCurrency(1234.56, zar, zar), 1234.56);
});

test('convertCurrency is safe with zero or invalid rates', () => {
  const bad = { code: 'BAD', zarPerUnit: 0 };
  const zar = { code: 'ZAR', zarPerUnit: 1 };
  assert.equal(convertCurrency(100, zar, bad), 0);
  assert.equal(convertCurrency(100, bad, zar), 0);
});

// ---------------------------------------------------------------------
// Runway
// ---------------------------------------------------------------------
test('cashRunway reports months at the current burn rate', () => {
  const r = cashRunway(300_000, 50_000, 100_000);
  assert.equal(r.monthlyBurn, 50_000);
  assert.equal(r.runwayMonths, 6);
  assert.equal(r.isProfitable, false);
});

test('cashRunway returns null runway when cash is growing', () => {
  const r = cashRunway(100_000, 120_000, 100_000);
  assert.equal(r.runwayMonths, null);
  assert.equal(r.isProfitable, true);
});

// ---------------------------------------------------------------------
// Revenue metrics
// ---------------------------------------------------------------------
test('revenueMetrics computes MRR, ARR and churn', () => {
  const r = revenueMetrics({ activeMonthlyRevenue: 95_000, startOfPeriodRevenue: 100_000, churnedRevenue: 5_000 });
  assert.equal(r.mrr, 95_000);
  assert.equal(r.arr, 1_140_000);
  assert.equal(r.churnPct, 5);
  assert.equal(r.averageLifetimeMonths, 20);
});

test('revenueMetrics avoids divide-by-zero churn', () => {
  const r = revenueMetrics({ activeMonthlyRevenue: 10_000, startOfPeriodRevenue: 0, churnedRevenue: 0 });
  assert.equal(r.churnPct, 0);
  assert.equal(r.averageLifetimeMonths, null);
});

// ---------------------------------------------------------------------
// Capacity planning
// ---------------------------------------------------------------------
test('capacityPlan scales revenue with headcount and utilisation', () => {
  // 5 people x 40h x 46 weeks x 70% = 6,440 billable hours at R500 = R3.22m
  const r = capacityPlan({ headcount: 5, hoursPerWeek: 40, billableUtilisationPct: 70, hourlyRate: 500, weeksPerYear: 46 });
  assert.equal(r.totalBillableHours, 6_440);
  assert.equal(r.annualRevenueCapacity, 3_220_000);
  near(r.monthlyRevenueCapacity, 3_220_000 / 12, 0.02, 'monthly capacity');
});

test('capacityPlan is zero for an empty team', () => {
  const r = capacityPlan({ headcount: 0, hoursPerWeek: 40, billableUtilisationPct: 70, hourlyRate: 500 });
  assert.equal(r.annualRevenueCapacity, 0);
});

// ---------------------------------------------------------------------
// Discounts
// ---------------------------------------------------------------------
test('earlySettlement computes the saving and annualised cost', () => {
  const r = earlySettlement(10_000, 2, 7);
  assert.equal(r.discountedTotal, 9800);
  assert.equal(r.savingToClient, 200);
  // 200/9800 annualised over 7 days ~= 106.4%
  near(r.annualisedCostPct, 106.41, 0.05, 'annualised cost');
});

test('applyDiscount never returns a negative total', () => {
  assert.equal(applyDiscount(1000, 20), 800);
  assert.equal(applyDiscount(1000, 150), 0);
  assert.equal(applyDiscount(-500, 10), 0);
});

// ---------------------------------------------------------------------
// Growth planning
// ---------------------------------------------------------------------
test('growthToTarget solves the compound growth period', () => {
  // Doubling at 10%/month takes ceil(log(2)/log(1.1)) = 8 months.
  const r = growthToTarget(100_000, 10, 200_000);
  assert.equal(r.monthsToTarget, 8);
});

test('growthToTarget returns 0 when already at target', () => {
  const r = growthToTarget(200_000, 10, 100_000);
  assert.equal(r.monthsToTarget, 0);
});

test('growthToTarget returns null without growth', () => {
  const r = growthToTarget(100_000, 0, 200_000);
  assert.equal(r.monthsToTarget, null);
});

// ---------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------
test('formatMoney renders ZAR consistently', () => {
  const formatted = formatMoney(1234.5, 'ZAR');
  assert.ok(formatted.includes('1'));
  assert.ok(formatted.includes('234'));
  assert.ok(formatted.includes('50'));
});

test('formatMoney handles invalid currency codes', () => {
  const formatted = formatMoney(99.5, 'NOTACURRENCY');
  assert.ok(formatted.includes('99'));
});

test('formatPercent and roundTo agree', () => {
  assert.equal(formatPercent(12.345), '12.35%');
  assert.equal(roundTo(12.3449, 2), 12.34);
});

// ---------------------------------------------------------------------
// Cross-checks: the calculator and the invoice agree
// ---------------------------------------------------------------------
test('a VAT calculator result matches the invoice arithmetic for the same figures', () => {
  const items = [{ quantity: 1, rate: 2500, taxRate: 15 }];
  const invoice = invoiceTotals(items);
  const vat = vatBreakdown(2500, 15, 'exclusive');
  assert.equal(invoice.taxTotal, vat.vat);
  assert.equal(invoice.total, vat.gross);
});

test('quote conversion on an invoice total reconciles to the invoice', () => {
  const invoice = invoiceTotals([{ quantity: 4, rate: 7500, taxRate: 15 }]);
  const quote = quoteConversion(invoice.total, 50, 0);
  near(quote.depositAmount + quote.balanceDue, invoice.total, 0.001, 'deposit + balance == invoice total');
});

// ---------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------
const total = passed + failures.length;
console.log(`\nVELYNK financial engine: ${passed}/${total} tests passed`);

if (failures.length) {
  console.error('\nFAILURES:');
  for (const f of failures) console.error(`  x ${f.name}\n    ${f.error}`);
  process.exit(1);
}

console.log('All financial calculations verified.\n');

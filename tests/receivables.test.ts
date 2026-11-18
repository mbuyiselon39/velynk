// =====================================================================
// VELYNK · receivables engine tests
// =====================================================================
// Every money path in receivables.ts is exercised here. The cases are
// chosen around the ones that actually break in production: month ends,
// leap years, weekend deadlines, over-crediting, and float drift.
// =====================================================================

import assert from 'node:assert/strict';
import {
  addDays,
  daysBetween,
  daysOverdue,
  ageReceivables,
  AGEING_BUCKETS,
  buildStatement,
  buildVat201,
  DEFAULT_REMINDERS,
  scheduleReminders,
  nextReminder,
  calculateLateFee,
  buildCreditNote,
  nextDocumentNumber,
  sarsDeadlines,
  upcomingDeadlines,
  whatsappLink,
  invoiceMessage,
  collectionsSummary,
} from '../receivables.ts';

let passed = 0;
function check(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
  } catch (error) {
    console.error(`\nx  ${name}`);
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}

/* ---------------------------------------------------------------- */
/* Dates                                                            */
/* ---------------------------------------------------------------- */

check('addDays crosses a month boundary', () => {
  assert.equal(addDays('2026-01-31', 1), '2026-02-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

check('addDays handles a leap year', () => {
  // 2028 is a leap year, 2026 is not.
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(addDays('2026-02-28', 1), '2026-03-01');
});

check('addDays goes backwards', () => {
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(addDays('2026-01-01', -1), '2025-12-31');
});

check('addDays returns the input for an unparseable date', () => {
  assert.equal(addDays('not-a-date', 5), 'not-a-date');
  assert.equal(addDays('2026-02-31', 1), '2026-02-31');
});

check('daysBetween is signed and symmetric', () => {
  assert.equal(daysBetween('2026-01-01', '2026-01-31'), 30);
  assert.equal(daysBetween('2026-01-31', '2026-01-01'), -30);
  assert.equal(daysBetween('2026-01-01', '2026-01-01'), 0);
});

check('daysBetween spans a leap day correctly', () => {
  assert.equal(daysBetween('2028-02-28', '2028-03-01'), 2);
  assert.equal(daysBetween('2026-02-28', '2026-03-01'), 1);
});

check('daysOverdue never goes negative', () => {
  assert.equal(daysOverdue('2026-03-01', '2026-03-10'), 9);
  assert.equal(daysOverdue('2026-03-10', '2026-03-10'), 0);
  assert.equal(daysOverdue('2026-03-20', '2026-03-10'), 0);
});

/* ---------------------------------------------------------------- */
/* Ageing                                                           */
/* ---------------------------------------------------------------- */

const today = '2026-06-15';

check('ageReceivables puts not-yet-due balances in current', () => {
  const result = ageReceivables(
    [
      { balance: 1000, dueDate: '2026-07-01' },
      { balance: 500, dueDate: '2026-06-15' },
    ],
    today,
  );
  assert.equal(result.buckets[0].key, 'current');
  assert.equal(result.buckets[0].total, 1500);
  assert.equal(result.buckets[0].count, 2);
  assert.equal(result.overdue, 0);
  assert.equal(result.total, 1500);
});

check('ageReceivables assigns every bucket correctly', () => {
  const result = ageReceivables(
    [
      { balance: 100, dueDate: '2026-07-01' }, // current
      { balance: 200, dueDate: '2026-06-14' }, // 1 day
      { balance: 300, dueDate: '2026-05-16' }, // 30 days
      { balance: 400, dueDate: '2026-05-01' }, // 45 days
      { balance: 500, dueDate: '2026-04-01' }, // 75 days
      { balance: 600, dueDate: '2026-01-01' }, // 165 days
    ],
    today,
  );
  const byKey = Object.fromEntries(result.buckets.map((b) => [b.key, b.total]));
  assert.equal(byKey.current, 100);
  assert.equal(byKey.d1_30, 500);
  assert.equal(byKey.d31_60, 400);
  assert.equal(byKey.d61_90, 500);
  assert.equal(byKey.d90plus, 600);
  assert.equal(result.total, 2100);
  assert.equal(result.overdue, 2000);
  assert.equal(result.overdueCount, 5);
});

check('ageReceivables puts exactly 1 and exactly 30 days in d1_30', () => {
  const result = ageReceivables(
    [
      { balance: 10, dueDate: '2026-06-14' },
      { balance: 20, dueDate: '2026-05-16' },
      { balance: 30, dueDate: '2026-05-15' },
    ],
    today,
  );
  assert.equal(result.buckets.find((b) => b.key === 'd1_30')!.total, 30);
  assert.equal(result.buckets.find((b) => b.key === 'd31_60')!.total, 30);
});

check('ageReceivables puts 91 days in d90plus', () => {
  // 2026-03-16 is exactly 91 days before 2026-06-15.
  const result = ageReceivables([{ balance: 50, dueDate: '2026-03-16' }], today);
  assert.equal(result.buckets.find((b) => b.key === 'd90plus')!.total, 50);
});

check('ageReceivables ignores zero, negative and voided balances', () => {
  const result = ageReceivables(
    [
      { balance: 0, dueDate: '2026-01-01' },
      { balance: -500, dueDate: '2026-01-01' },
      { balance: 900, dueDate: '2026-01-01', status: 'void' },
      { balance: 250, dueDate: '2026-01-01' },
    ],
    today,
  );
  assert.equal(result.total, 250);
  assert.equal(result.overdueCount, 1);
});

check('ageReceivables reports the worst and average overdue', () => {
  const result = ageReceivables(
    [
      { balance: 100, dueDate: '2026-06-05' }, // 10 days
      { balance: 300, dueDate: '2026-05-16' }, // 30 days
    ],
    today,
  );
  assert.equal(result.worstDays, 30);
  // (10*100 + 30*300) / 400 = 25
  assert.equal(result.averageDaysOverdue, 25);
});

check('ageReceivables on an empty ledger is all zeroes', () => {
  const result = ageReceivables([], today);
  assert.equal(result.total, 0);
  assert.equal(result.overdue, 0);
  assert.equal(result.buckets.length, AGEING_BUCKETS.length);
  assert.ok(result.buckets.every((bucket) => bucket.total === 0));
});

check('ageReceivables buckets always sum to the total', () => {
  const result = ageReceivables(
    [
      { balance: 111.11, dueDate: '2026-07-01' },
      { balance: 222.22, dueDate: '2026-06-01' },
      { balance: 333.33, dueDate: '2026-04-01' },
    ],
    today,
  );
  const summed = result.buckets.reduce((sum, bucket) => sum + bucket.total, 0);
  assert.equal(Math.round(summed * 100) / 100, result.total);
});

/* ---------------------------------------------------------------- */
/* Statements                                                       */
/* ---------------------------------------------------------------- */

check('buildStatement carries a balance forward from before the period', () => {
  const result = buildStatement(
    [
      { id: '1', date: '2026-01-10', description: 'Invoice 1', amount: 1000 },
      { id: '2', date: '2026-02-10', description: 'Payment', amount: -400 },
      { id: '3', date: '2026-03-05', description: 'Invoice 2', amount: 500 },
    ],
    { from: '2026-03-01', to: '2026-03-31' },
  );
  assert.equal(result.openingBalance, 600);
  assert.equal(result.lines.length, 1);
  assert.equal(result.closingBalance, 1100);
  assert.equal(result.movement, 500);
});

check('buildStatement excludes entries after the period', () => {
  const result = buildStatement(
    [
      { id: '1', date: '2026-03-05', description: 'Invoice', amount: 500 },
      { id: '2', date: '2026-04-05', description: 'Later', amount: 900 },
    ],
    { from: '2026-03-01', to: '2026-03-31' },
  );
  assert.equal(result.lines.length, 1);
  assert.equal(result.closingBalance, 500);
});

check('buildStatement tracks a running balance line by line', () => {
  const result = buildStatement(
    [
      { id: 'a', date: '2026-03-01', description: 'Invoice', amount: 1000 },
      { id: 'b', date: '2026-03-05', description: 'Part payment', amount: -250 },
      { id: 'c', date: '2026-03-10', description: 'Credit note', amount: -100 },
    ],
    { from: '2026-03-01', to: '2026-03-31' },
  );
  assert.deepEqual(result.lines.map((line) => line.balance), [1000, 750, 650]);
  assert.equal(result.invoiced, 1000);
  assert.equal(result.settled, 350);
  assert.equal(result.closingBalance, 650);
});

check('buildStatement orders by date then id', () => {
  const result = buildStatement(
    [
      { id: 'z', date: '2026-03-02', description: 'Second', amount: 20 },
      { id: 'a', date: '2026-03-02', description: 'First', amount: 10 },
      { id: 'm', date: '2026-03-01', description: 'Earliest', amount: 5 },
    ],
    { from: '2026-03-01', to: '2026-03-31' },
  );
  assert.deepEqual(result.lines.map((line) => line.id), ['m', 'a', 'z']);
});

check('buildStatement handles an empty period', () => {
  const result = buildStatement([], { from: '2026-03-01', to: '2026-03-31' });
  assert.equal(result.openingBalance, 0);
  assert.equal(result.closingBalance, 0);
  assert.equal(result.lines.length, 0);
});

/* ---------------------------------------------------------------- */
/* VAT201                                                           */
/* ---------------------------------------------------------------- */

check('buildVat201 computes field 19 as output minus input', () => {
  const result = buildVat201({
    standardSales: 100_000,
    zeroRatedSales: 20_000,
    exemptSales: 5_000,
    outputTax: 15_000,
    standardPurchases: 40_000,
    inputTax: 6_000,
  });
  assert.equal(result.netVat, 9_000);
  assert.equal(result.payable, true);
  assert.equal(result.refundable, false);
  assert.equal(result.totalSupplies, 125_000);
});

check('buildVat201 renders the SARS field numbers', () => {
  const result = buildVat201({
    standardSales: 1, zeroRatedSales: 2, exemptSales: 3, outputTax: 4,
    standardPurchases: 5, inputTax: 6,
  });
  assert.deepEqual(result.fields.map((field) => field.field), ['1', '2', '3', '4', '14', '15', '19']);
});

check('buildVat201 flags a refund and reports it as a positive field', () => {
  const result = buildVat201({
    standardSales: 0, zeroRatedSales: 0, exemptSales: 0,
    outputTax: 1_000, standardPurchases: 0, inputTax: 2_500,
  });
  assert.equal(result.netVat, -1_500);
  assert.equal(result.refundable, true);
  assert.equal(result.payable, false);
  const field19 = result.fields.find((field) => field.field === '19')!;
  assert.equal(field19.value, 1_500);
  assert.match(field19.label, /refundable/i);
});

check('buildVat201 at zero is neither payable nor refundable', () => {
  const result = buildVat201({
    standardSales: 0, zeroRatedSales: 0, exemptSales: 0,
    outputTax: 0, standardPurchases: 0, inputTax: 0,
  });
  assert.equal(result.netVat, 0);
  assert.equal(result.payable, false);
  assert.equal(result.refundable, false);
});

/* ---------------------------------------------------------------- */
/* Reminders                                                        */
/* ---------------------------------------------------------------- */

check('the default reminder curve has six escalating steps', () => {
  assert.equal(DEFAULT_REMINDERS.length, 6);
  const offsets = DEFAULT_REMINDERS.map((rule) => rule.offsetDays);
  assert.deepEqual(offsets, [...offsets].sort((a, b) => a - b));
});

check('scheduleReminders produces a date for every rule', () => {
  const schedule = scheduleReminders('2026-06-20', '2026-06-15');
  assert.equal(schedule.length, 6);
  assert.equal(schedule[0].sendOn, '2026-06-17'); // 3 days before
  assert.equal(schedule[1].sendOn, '2026-06-20'); // on the day
  assert.equal(schedule[2].sendOn, '2026-06-23'); // 3 after
});

check('scheduleReminders marks past reminders as negative inDays', () => {
  const schedule = scheduleReminders('2026-06-20', '2026-06-25');
  assert.equal(schedule[0].inDays, -8);
  assert.equal(schedule[1].inDays, -5);
  assert.equal(schedule[3].inDays, 2); // 7 days after due
});

check('nextReminder skips reminders that already fired', () => {
  const next = nextReminder('2026-06-20', '2026-06-22');
  assert.ok(next);
  assert.equal(next!.sendOn, '2026-06-23');
  assert.equal(next!.inDays, 1);
});

check('nextReminder is null once the whole curve has passed', () => {
  assert.equal(nextReminder('2026-06-20', '2026-09-01'), null);
});

/* ---------------------------------------------------------------- */
/* Late fees                                                        */
/* ---------------------------------------------------------------- */

check('calculateLateFee applies the grace period before charging', () => {
  const result = calculateLateFee(1000, '2026-06-10', '2026-06-14', {
    graceDays: 5, model: 'percent', percent: 2,
  });
  assert.equal(result.daysLate, 4);
  assert.equal(result.chargeableDays, 0);
  assert.equal(result.fee, 0);
  assert.equal(result.total, 1000);
});

check('calculateLateFee charges one period once grace has passed', () => {
  const result = calculateLateFee(1000, '2026-06-10', '2026-06-16', {
    graceDays: 5, model: 'percent', percent: 2, periodDays: 30,
  });
  assert.equal(result.chargeableDays, 1);
  assert.equal(result.fee, 20);
  assert.equal(result.total, 1020);
  assert.equal(result.effectiveRatePercent, 2);
});

check('calculateLateFee charges per started period', () => {
  // 40 chargeable days at 30-day periods is 2 periods.
  const result = calculateLateFee(1000, '2026-05-01', '2026-06-15', {
    graceDays: 5, model: 'percent', percent: 2, periodDays: 30, capMultiple: 1,
  });
  assert.equal(result.chargeableDays, 40);
  assert.equal(result.fee, 40);
});

check('calculateLateFee caps the charge at the cap multiple', () => {
  // 300 days at 2%/30d would be 20% of the balance; the default cap is 10%.
  const result = calculateLateFee(1000, '2026-01-01', '2026-10-28', {
    graceDays: 5, model: 'percent', percent: 2,
  });
  assert.equal(result.fee, 100);
  assert.equal(result.effectiveRatePercent, 10);
});

check('calculateLateFee supports the flat model', () => {
  const result = calculateLateFee(1000, '2026-06-01', '2026-06-20', {
    graceDays: 5, model: 'flat', amount: 150,
  });
  assert.equal(result.fee, 150);
  assert.equal(result.total, 1150);
});

check('calculateLateFee on a not-yet-overdue invoice is zero', () => {
  const result = calculateLateFee(1000, '2026-07-01', '2026-06-15', { model: 'flat', amount: 999 });
  assert.equal(result.daysLate, 0);
  assert.equal(result.fee, 0);
});

check('calculateLateFee on a paid-off invoice is zero', () => {
  const result = calculateLateFee(0, '2026-01-01', '2026-06-15', { model: 'percent', percent: 2 });
  assert.equal(result.fee, 0);
  assert.equal(result.effectiveRatePercent, 0);
});

/* ---------------------------------------------------------------- */
/* Credit notes                                                     */
/* ---------------------------------------------------------------- */

check('buildCreditNote adds VAT for an exclusive note', () => {
  const result = buildCreditNote({
    invoiceNumber: 'INV-2026-0001',
    invoiceTotal: 1150,
    lines: [{ description: 'Refund of consulting', quantity: 1, unitPrice: 1000 }],
    vatRate: 15,
  });
  assert.equal(result.subtotal, 1000);
  assert.equal(result.vat, 150);
  assert.equal(result.total, 1150);
  assert.equal(result.remaining, 0);
  assert.equal(result.fullyCredited, true);
  assert.equal(result.exceedsInvoice, false);
});

check('buildCreditNote backs VAT out of an inclusive note', () => {
  const result = buildCreditNote({
    invoiceNumber: 'INV-2026-0002',
    invoiceTotal: 1150,
    lines: [{ description: 'Full credit', quantity: 1, unitPrice: 1150 }],
    vatRate: 15,
    vatInclusive: true,
  });
  assert.equal(result.total, 1150);
  assert.equal(result.vat, 150);
  assert.equal(result.subtotal, 1000);
});

check('buildCreditNote flags over-crediting', () => {
  const result = buildCreditNote({
    invoiceNumber: 'INV-2026-0003',
    invoiceTotal: 500,
    lines: [{ description: 'Too much', quantity: 1, unitPrice: 1000 }],
    vatRate: 15,
  });
  assert.equal(result.exceedsInvoice, true);
  assert.equal(result.fullyCredited, false);
});

check('buildCreditNote accounts for earlier credits', () => {
  const result = buildCreditNote({
    invoiceNumber: 'INV-2026-0004',
    invoiceTotal: 1000,
    alreadyCredited: 400,
    lines: [{ description: 'Partial', quantity: 1, unitPrice: 600 }],
    vatRate: 0,
  });
  assert.equal(result.total, 600);
  assert.equal(result.exceedsInvoice, false);
  assert.equal(result.remaining, 0);
  assert.equal(result.fullyCredited, true);
});

check('buildCreditNote sums multiple lines', () => {
  const result = buildCreditNote({
    invoiceNumber: 'INV-2026-0005',
    invoiceTotal: 2300,
    lines: [
      { description: 'A', quantity: 2, unitPrice: 500 },
      { description: 'B', quantity: 1, unitPrice: 1000 },
    ],
    vatRate: 15,
  });
  assert.equal(result.subtotal, 2000);
  assert.equal(result.vat, 300);
  assert.equal(result.total, 2300);
});

/* ---------------------------------------------------------------- */
/* Document numbering                                               */
/* ---------------------------------------------------------------- */

check('nextDocumentNumber starts at one for an empty ledger', () => {
  assert.equal(nextDocumentNumber([], { prefix: 'INV', year: 2026 }), 'INV-2026-0001');
});

check('nextDocumentNumber continues from the highest issued', () => {
  const next = nextDocumentNumber(['INV-2026-0001', 'INV-2026-0007', 'INV-2026-0003'], {
    prefix: 'INV', year: 2026,
  });
  assert.equal(next, 'INV-2026-0008');
});

check('nextDocumentNumber ignores other prefixes and years', () => {
  const next = nextDocumentNumber(['CRN-2026-0099', 'INV-2025-0900', 'INV-2026-0001'], {
    prefix: 'INV', year: 2026,
  });
  assert.equal(next, 'INV-2026-0002');
});

check('nextDocumentNumber ignores malformed suffixes', () => {
  const next = nextDocumentNumber(['INV-2026-DRAFT', 'INV-2026-0004x', 'INV-2026-0002'], {
    prefix: 'INV', year: 2026,
  });
  assert.equal(next, 'INV-2026-0003');
});

check('nextDocumentNumber pads to the requested width', () => {
  assert.equal(nextDocumentNumber([], { prefix: 'INV', year: 2026, width: 6 }), 'INV-2026-000001');
  assert.equal(nextDocumentNumber(['INV-2026-000001'], { prefix: 'INV', year: 2026, width: 6 }), 'INV-2026-000002');
});

check('nextDocumentNumber never reuses a number', () => {
  const issued = ['INV-2026-0001'];
  const next = nextDocumentNumber(issued, { prefix: 'INV', year: 2026 });
  assert.ok(!issued.includes(next));
});

/* ---------------------------------------------------------------- */
/* SARS calendar                                                    */
/* ---------------------------------------------------------------- */

check('sarsDeadlines covers twelve VAT201 and twelve EMP201 returns', () => {
  const deadlines = sarsDeadlines(2026);
  assert.equal(deadlines.filter((d) => d.name === 'VAT201 (category A)').length, 12);
  assert.equal(deadlines.filter((d) => d.name === 'EMP201').length, 12);
});

check('sarsDeadlines puts EMP201 on the 7th of the following month', () => {
  const deadlines = sarsDeadlines(2026, { businessDayOnly: false });
  const emp = deadlines.filter((d) => d.name === 'EMP201');
  assert.ok(emp.some((d) => d.due === '2026-02-07'));
  assert.ok(emp.some((d) => d.due === '2027-01-07'));
});

check('sarsDeadlines puts monthly VAT201 at the end of the next month', () => {
  const deadlines = sarsDeadlines(2026, { businessDayOnly: false });
  const vat = deadlines.filter((d) => d.name === 'VAT201 (category A)');
  assert.ok(vat.some((d) => d.due === '2026-02-28')); // January period
  assert.ok(vat.some((d) => d.due === '2026-05-31')); // April period
});

check('sarsDeadlines moves weekend dates to the preceding Friday', () => {
  const deadlines = sarsDeadlines(2026, { businessDayOnly: true });
  for (const deadline of deadlines) {
    const weekday = new Date(`${deadline.due}T00:00:00Z`).getUTCDay();
    assert.ok(weekday !== 0 && weekday !== 6, `${deadline.name} fell on ${deadline.due}`);
  }
});

check('sarsDeadlines is sorted by date', () => {
  const dates = sarsDeadlines(2026).map((deadline) => deadline.due);
  assert.deepEqual(dates, [...dates].sort());
});

check('sarsDeadlines includes both provisional tax payments', () => {
  const provisionals = sarsDeadlines(2026).filter((d) => d.name.includes('Provisional'));
  assert.equal(provisionals.length, 2);
});

check('upcomingDeadlines returns only future dates within the limit', () => {
  const upcoming = upcomingDeadlines('2026-06-15', 2026, 3);
  assert.equal(upcoming.length, 3);
  assert.ok(upcoming.every((deadline) => deadline.due >= '2026-06-15'));
  assert.ok(upcoming[0].due <= upcoming[1].due);
});

/* ---------------------------------------------------------------- */
/* WhatsApp                                                         */
/* ---------------------------------------------------------------- */

check('whatsappLink converts a leading zero to the SA country code', () => {
  assert.equal(whatsappLink('0821234567', 'hi'), 'https://wa.me/27821234567?text=hi');
});

check('whatsappLink keeps an already-international number', () => {
  assert.equal(whatsappLink('+27 82 123 4567', 'hi'), 'https://wa.me/27821234567?text=hi');
});

check('whatsappLink strips spaces, dashes and brackets', () => {
  assert.equal(whatsappLink('(082) 123-4567', 'hi'), 'https://wa.me/27821234567?text=hi');
});

check('whatsappLink handles a double-zero international prefix', () => {
  assert.equal(whatsappLink('0044 7700 900123', 'hi'), 'https://wa.me/447700900123?text=hi');
});

check('whatsappLink encodes the message', () => {
  const link = whatsappLink('0821234567', 'Pay R1 150,00 now & thanks');
  assert.ok(link.includes('%26'));
  assert.ok(link.includes('%20'));
  assert.ok(!link.includes(' '));
});

check('whatsappLink falls back to a contact picker without a number', () => {
  assert.equal(whatsappLink('', 'hello'), 'https://wa.me/?text=hello');
});

check('whatsappLink honours a different country code', () => {
  assert.equal(whatsappLink('07700900123', 'x', { countryCode: '44' }), 'https://wa.me/447700900123?text=x');
});

check('invoiceMessage leads with the amount and due date', () => {
  const message = invoiceMessage({
    clientName: 'Thandi',
    invoiceNumber: 'INV-2026-0042',
    amountLabel: 'R 1 150,00',
    dueDate: '2026-06-30',
    businessName: 'Velynk Studio',
  });
  assert.match(message, /Thandi/);
  assert.match(message, /INV-2026-0042/);
  assert.match(message, /R 1 150,00/);
  assert.match(message, /2026-06-30/);
  assert.match(message, /Velynk Studio/);
});

check('invoiceMessage escalates its tone when overdue', () => {
  const base = {
    clientName: 'Thandi',
    invoiceNumber: 'INV-2026-0042',
    amountLabel: 'R 1 150,00',
    dueDate: '2026-06-01',
    businessName: 'Velynk Studio',
  };
  const gentle = invoiceMessage({ ...base, daysOverdue: 5 });
  const firm = invoiceMessage({ ...base, daysOverdue: 45 });
  assert.match(gentle, /reminder/i);
  assert.match(firm, /45 days overdue/);
  assert.notEqual(gentle, firm);
});

check('invoiceMessage uses the singular for one day overdue', () => {
  const message = invoiceMessage({
    clientName: 'A', invoiceNumber: 'B', amountLabel: 'C', dueDate: 'D',
    businessName: 'E', daysOverdue: 1,
  });
  assert.match(message, /1 day ago/);
});

check('invoiceMessage appends a portal link when given one', () => {
  const message = invoiceMessage({
    clientName: 'A', invoiceNumber: 'B', amountLabel: 'C', dueDate: 'D',
    businessName: 'E', portalUrl: 'https://velynk.co.za/i/abc',
  });
  assert.match(message, /https:\/\/velynk\.co\.za\/i\/abc/);
});

check('invoiceMessage falls back to a neutral greeting', () => {
  const message = invoiceMessage({
    clientName: '  ', invoiceNumber: 'B', amountLabel: 'C', dueDate: 'D', businessName: 'E',
  });
  assert.match(message, /^Hi there,/);
});

/* ---------------------------------------------------------------- */
/* Collections summary                                              */
/* ---------------------------------------------------------------- */

check('collectionsSummary computes a collection rate', () => {
  const summary = collectionsSummary([], { invoiced: 10_000, collected: 7_500, today });
  assert.equal(summary.collectionRatePercent, 75);
});

check('collectionsSummary caps the collection rate at 100', () => {
  const summary = collectionsSummary([], { invoiced: 1_000, collected: 5_000, today });
  assert.equal(summary.collectionRatePercent, 100);
});

check('collectionsSummary is zero without any invoicing', () => {
  const summary = collectionsSummary([], { invoiced: 0, collected: 0, today });
  assert.equal(summary.collectionRatePercent, 0);
  assert.equal(summary.outstanding, 0);
  assert.equal(summary.averageDaysToPay, 0);
});

check('collectionsSummary surfaces the outstanding and overdue totals', () => {
  const summary = collectionsSummary(
    [
      { balance: 1000, dueDate: '2026-07-01' },
      { balance: 3000, dueDate: '2026-05-01' },
    ],
    { invoiced: 10_000, collected: 6_000, today },
  );
  assert.equal(summary.outstanding, 4000);
  assert.equal(summary.overdue, 3000);
  assert.equal(summary.collectionRatePercent, 60);
});

check('collectionsSummary weights the average age by amount', () => {
  const summary = collectionsSummary(
    [
      { balance: 100, dueDate: '2026-06-05' }, // 10 days -> bucket d1_30, midpoint 15
      { balance: 900, dueDate: '2026-01-01' }, // -> d90plus, midpoint 120
    ],
    { today },
  );
  // (100*15 + 900*120) / 1000 = 109.5 -> 110
  assert.equal(summary.averageDaysToPay, 110);
});

/* ---------------------------------------------------------------- */

console.log(`\nreceivables: ${passed} assertions passed`);
if (process.exitCode) {
  console.error(`receivables: FAILED`);
} else {
  console.log('receivables: all good');
}

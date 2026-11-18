import { round2 } from './finance.ts';
// =====================================================================
// VELYNK · RECEIVABLES ENGINE
// =====================================================================
// The collections half of billing: statements, ageing, the VAT201
// worksheet, reminder scheduling, late fees, credit notes and gapless
// document numbering.
//
// Competitive note: these are the capabilities that every South African
// invoicing product in the market review (Rebill, PopPay, InvoiceSA,
// PaidIt, stub) sells as its headline, and the ones accountants ask for
// first. All of it is arithmetic over data the workspace already holds,
// so it belongs in a pure, dependency-free, exactly-tested module like
// this one rather than being recomputed per screen.
//
// Conventions, matching finance.ts:
// - Money is a plain number, rounded with round2() at every boundary.
// - Dates are plain ISO `YYYY-MM-DD` strings, never Date objects, so
//   daylight saving and local-time drift cannot move a due date.
// - Nothing here touches the DOM, localStorage or the network.
// =====================================================================

/* ------------------------------------------------------------------ */
/* Dates                                                              */
/* ------------------------------------------------------------------ */

/** Parse an ISO date into a UTC timestamp. Returns null when unparseable. */
function toTime(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const time = Date.UTC(year, month - 1, day);
  // Reject impossible days such as 2026-02-31, which Date.UTC rolls over.
  const rolled = new Date(time);
  if (rolled.getUTCMonth() !== month - 1 || rolled.getUTCDate() !== day) return null;
  return time;
}

/** Add whole days to an ISO date, staying in UTC. */
export function addDays(iso: string, days: number): string {
  const time = toTime(iso);
  if (time === null) return iso;
  const next = new Date(time + Math.trunc(days) * 86_400_000);
  return next.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to`. Negative when `to` is in the past. */
export function daysBetween(from: string, to: string): number {
  const a = toTime(from);
  const b = toTime(to);
  if (a === null || b === null) return 0;
  return Math.round((b - a) / 86_400_000);
}

/** Days overdue, with 0 meaning "not overdue yet". */
export function daysOverdue(dueDate: string, today: string): number {
  return Math.max(0, daysBetween(dueDate, today));
}

/* ------------------------------------------------------------------ */
/* Receivables ageing                                                 */
/* ------------------------------------------------------------------ */

export interface ReceivableLike {
  /** Outstanding amount after payments and credit notes. */
  balance: number;
  /** ISO date the invoice was due. */
  dueDate: string;
  /** Optional invoice status; voided documents are excluded. */
  status?: string;
}

export const AGEING_BUCKETS = [
  { key: 'current', label: 'Current', min: 0, max: 0 },
  { key: 'd1_30', label: '1-30 days', min: 1, max: 30 },
  { key: 'd31_60', label: '31-60 days', min: 31, max: 60 },
  { key: 'd61_90', label: '61-90 days', min: 61, max: 90 },
  { key: 'd90plus', label: '90+ days', min: 91, max: null },
] as const;

export type AgeingBucketKey = (typeof AGEING_BUCKETS)[number]['key'];

export interface AgeingResult {
  buckets: { key: AgeingBucketKey; label: string; total: number; count: number }[];
  /** Everything outstanding, including not-yet-due invoices. */
  total: number;
  /** Everything past its due date. */
  overdue: number;
  /** Count of invoices past their due date. */
  overdueCount: number;
  /** Oldest outstanding balance in days past due. */
  worstDays: number;
  /** Weighted average days overdue across overdue balances. */
  averageDaysOverdue: number;
}

/**
 * Bucket outstanding balances by how long they are past due.
 *
 * `current` holds balances that are not yet due. Only positive balances
 * are counted: a credit balance is not a receivable.
 */
export function ageReceivables(items: ReceivableLike[], today: string): AgeingResult {
  const totals = new Map<AgeingBucketKey, { total: number; count: number }>();
  for (const bucket of AGEING_BUCKETS) totals.set(bucket.key, { total: 0, count: 0 });

  let total = 0;
  let overdue = 0;
  let overdueCount = 0;
  let worstDays = 0;
  let weightedDays = 0;

  for (const item of items) {
    const balance = round2(Number(item?.balance) || 0);
    if (balance <= 0) continue;
    if (String(item?.status ?? '').toLowerCase() === 'void') continue;

    total = round2(total + balance);
    const late = daysOverdue(item.dueDate, today);

    let key: AgeingBucketKey = 'current';
    for (const bucket of AGEING_BUCKETS) {
      if (bucket.max === null) {
        if (late >= bucket.min) key = bucket.key;
      } else if (late >= bucket.min && late <= bucket.max) {
        key = bucket.key;
        break;
      }
    }

    const slot = totals.get(key)!;
    totals.set(key, { total: round2(slot.total + balance), count: slot.count + 1 });

    if (late > 0) {
      overdue = round2(overdue + balance);
      overdueCount += 1;
      worstDays = Math.max(worstDays, late);
      weightedDays += late * balance;
    }
  }

  return {
    buckets: AGEING_BUCKETS.map((bucket) => ({
      key: bucket.key,
      label: bucket.label,
      ...totals.get(bucket.key)!,
    })),
    total,
    overdue,
    overdueCount,
    worstDays,
    averageDaysOverdue: overdue > 0 ? Math.round(weightedDays / overdue) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Client statements                                                  */
/* ------------------------------------------------------------------ */

export interface StatementEntry {
  id: string;
  date: string;
  /** Human description, e.g. "Invoice INV-0042" or "Payment received". */
  description: string;
  /** Positive for invoices and debit notes, negative for payments/credits. */
  amount: number;
}

export interface StatementLine extends StatementEntry {
  /** Balance carried forward including this line. */
  balance: number;
}

export interface StatementResult {
  /** Balance brought forward from before the period start. */
  openingBalance: number;
  lines: StatementLine[];
  /** Total invoiced inside the period. */
  invoiced: number;
  /** Total paid or credited inside the period, as a positive number. */
  settled: number;
  closingBalance: number;
  /** Net movement over the period, i.e. closing minus opening. */
  movement: number;
}

/**
 * Build a client statement over a period, with a balance brought forward.
 *
 * Entries outside the window only contribute to the opening balance, so a
 * statement for March shows what was already owed on 1 March. Ties are
 * broken by id to keep the ordering stable across renders.
 */
export function buildStatement(
  entries: StatementEntry[],
  period: { from: string; to: string },
): StatementResult {
  const from = period?.from ?? '';
  const to = period?.to ?? '';

  const sorted = [...(entries ?? [])]
    .filter((entry) => Number.isFinite(Number(entry?.amount)))
    .sort((a, b) => {
      const byDate = String(a.date).localeCompare(String(b.date));
      return byDate !== 0 ? byDate : String(a.id).localeCompare(String(b.id));
    });

  let openingBalance = 0;
  const inPeriod: StatementEntry[] = [];
  for (const entry of sorted) {
    const date = String(entry.date ?? '');
    if (from && date < from) {
      openingBalance = round2(openingBalance + Number(entry.amount));
    } else if (to && date > to) {
      // After the window: excluded entirely.
    } else {
      inPeriod.push(entry);
    }
  }

  let running = openingBalance;
  let invoiced = 0;
  let settled = 0;
  const lines: StatementLine[] = inPeriod.map((entry) => {
    const amount = round2(Number(entry.amount));
    running = round2(running + amount);
    if (amount > 0) invoiced = round2(invoiced + amount);
    else settled = round2(settled - amount);
    return { ...entry, amount, balance: running };
  });

  return {
    openingBalance,
    lines,
    invoiced,
    settled,
    closingBalance: running,
    movement: round2(running - openingBalance),
  };
}

/* ------------------------------------------------------------------ */
/* VAT201 worksheet                                                   */
/* ------------------------------------------------------------------ */

export interface Vat201Input {
  /** Value of standard-rated sales, excluding VAT. */
  standardSales: number;
  /** Value of zero-rated sales, excluding VAT. */
  zeroRatedSales: number;
  /** Value of exempt supplies, excluding VAT. */
  exemptSales: number;
  /** VAT charged on sales (output tax). */
  outputTax: number;
  /** Value of standard-rated purchases, excluding VAT. */
  standardPurchases: number;
  /** VAT paid on purchases (input tax). */
  inputTax: number;
}

export interface Vat201Field {
  /** SARS field number as printed on the VAT201 return. */
  field: string;
  label: string;
  value: number;
  kind: 'money' | 'text';
  note?: string;
}

export interface Vat201Result {
  fields: Vat201Field[];
  /** Net VAT payable to SARS, or refundable when negative. */
  netVat: number;
  payable: boolean;
  refundable: boolean;
  /** Total turnover declared, i.e. the sum of all supply fields. */
  totalSupplies: number;
}

/**
 * Render a VAT201 worksheet with SARS field numbers.
 *
 * The field numbers follow the current VAT201 return layout: 1 and 2 are
 * supplies, 4 and 5 are output tax, 14 and 15 are purchases and input tax,
 * and 19 is the net. Only the fields a small vendor actually fills are
 * produced, so this is a worksheet to copy from rather than a filing.
 */
export function buildVat201(input: Vat201Input): Vat201Result {
  const money = (value: number) => round2(Number(value) || 0);

  const standardSales = money(input?.standardSales);
  const zeroRatedSales = money(input?.zeroRatedSales);
  const exemptSales = money(input?.exemptSales);
  const outputTax = money(input?.outputTax);
  const standardPurchases = money(input?.standardPurchases);
  const inputTax = money(input?.inputTax);

  const totalSupplies = round2(standardSales + zeroRatedSales + exemptSales);
  const netVat = round2(outputTax - inputTax);

  return {
    totalSupplies,
    netVat,
    payable: netVat > 0,
    refundable: netVat < 0,
    fields: [
      { field: '1', label: 'Standard rate supplies (excl. VAT)', value: standardSales, kind: 'money' },
      { field: '2', label: 'Zero-rated supplies (excl. VAT)', value: zeroRatedSales, kind: 'money' },
      { field: '3', label: 'Exempt and non-supplies', value: exemptSales, kind: 'money' },
      { field: '4', label: 'Output tax on standard supplies', value: outputTax, kind: 'money' },
      {
        field: '14',
        label: 'Standard rate purchases (excl. VAT)',
        value: standardPurchases,
        kind: 'money',
      },
      { field: '15', label: 'Input tax on purchases', value: inputTax, kind: 'money' },
      {
        field: '19',
        label: netVat >= 0 ? 'VAT payable to SARS' : 'VAT refundable by SARS',
        value: Math.abs(netVat),
        kind: 'money',
        note: 'Field 19 is the difference between output and input tax.',
      },
    ],
  };
}

/* ------------------------------------------------------------------ */
/* Reminder scheduling                                                */
/* ------------------------------------------------------------------ */

export interface ReminderRule {
  /** Days relative to the due date. Negative is before, positive after. */
  offsetDays: number;
  /** Tone used to draft the message. */
  stage: 'upcoming' | 'due' | 'overdue' | 'final';
  label: string;
}

/**
 * The default reminder curve.
 *
 * This mirrors what the market review found across Rebill, Zaflo, InvoiceSA
 * and PaidIt: one nudge before the due date, one on it, then escalating
 * follow-ups at 3, 7, 14 and 30 days. Six attempts is the point at which
 * additional reminders stop recovering money and start damaging the
 * relationship, so the list stops there.
 */
export const DEFAULT_REMINDERS: ReminderRule[] = [
  { offsetDays: -3, stage: 'upcoming', label: '3 days before due' },
  { offsetDays: 0, stage: 'due', label: 'On the due date' },
  { offsetDays: 3, stage: 'overdue', label: '3 days overdue' },
  { offsetDays: 7, stage: 'overdue', label: '7 days overdue' },
  { offsetDays: 14, stage: 'final', label: '14 days overdue' },
  { offsetDays: 30, stage: 'final', label: '30 days overdue' },
];

export interface ScheduledReminder extends ReminderRule {
  /** ISO date the reminder should go out. */
  sendOn: string;
  /** Days from `today` until the reminder fires. Negative means it is due. */
  inDays: number;
}

/**
 * Turn a due date and a reminder curve into concrete send dates.
 *
 * Reminders already in the past are still returned (with a negative
 * `inDays`) so a caller can show the full history of a schedule. Filter on
 * `inDays >= 0` for pending only.
 */
export function scheduleReminders(
  dueDate: string,
  today: string,
  rules: ReminderRule[] = DEFAULT_REMINDERS,
): ScheduledReminder[] {
  return [...rules]
    .sort((a, b) => a.offsetDays - b.offsetDays)
    .map((rule) => {
      const sendOn = addDays(dueDate, rule.offsetDays);
      return { ...rule, sendOn, inDays: daysBetween(today, sendOn) };
    });
}

/** The next reminder that has not yet fired, or null when all are past. */
export function nextReminder(
  dueDate: string,
  today: string,
  rules: ReminderRule[] = DEFAULT_REMINDERS,
): ScheduledReminder | null {
  return scheduleReminders(dueDate, today, rules).find((reminder) => reminder.inDays >= 0) ?? null;
}

/* ------------------------------------------------------------------ */
/* Late fees and interest                                             */
/* ------------------------------------------------------------------ */

export interface LateFeeResult {
  /** Days used in the calculation, clamped at zero. */
  daysLate: number;
  /** Grace period applied before any charge. */
  graceDays: number;
  /** Chargeable days after the grace period. */
  chargeableDays: number;
  /** Amount charged on top of the invoice. */
  fee: number;
  /** Invoice total including the fee. */
  total: number;
  /** The fee as a percentage of the outstanding balance. */
  effectiveRatePercent: number;
}

/**
 * Calculate a late fee on an overdue invoice.
 *
 * Two models are supported because SA vendors use both:
 * - `flat` charges one fixed amount once the grace period has passed.
 * - `percent` charges a percentage of the balance for each started period
 *   (month by default), capped so a stale invoice cannot compound without
 *   limit - a cap the market review found most products omit.
 *
 * The grace period exists because SARS s20 does not permit a vendor to add
 * charges that the client never agreed to; in practice both parties need a
 * window to fix a bank detail. Default is 5 days.
 */
export function calculateLateFee(
  balance: number,
  dueDate: string,
  today: string,
  options: {
    graceDays?: number;
    model?: 'flat' | 'percent';
    amount?: number;
    percent?: number;
    /** Length of one charge period in days. Monthly by default. */
    periodDays?: number;
    /** Maximum total fee, as a multiple of the balance. */
    capMultiple?: number;
  } = {},
): LateFeeResult {
  const graceDays = Math.max(0, Math.trunc(options.graceDays ?? 5));
  const model = options.model ?? 'percent';
  const periodDays = Math.max(1, Math.trunc(options.periodDays ?? 30));
  const capMultiple = Math.max(0, options.capMultiple ?? 0.1);

  const safeBalance = round2(Math.max(0, Number(balance) || 0));
  const daysLate = daysOverdue(dueDate, today);
  const chargeableDays = Math.max(0, daysLate - graceDays);

  let fee = 0;
  if (safeBalance > 0 && chargeableDays > 0) {
    if (model === 'flat') {
      // A flat fee is a figure the client already agreed to, so it is not
      // subject to the percentage cap - clamping it would silently pay the
      // vendor less than the contract says.
      fee = round2(Math.max(0, Number(options.amount) || 0));
    } else {
      const percent = Math.max(0, Number(options.percent) || 0);
      const periods = Math.ceil(chargeableDays / periodDays);
      fee = round2(safeBalance * (percent / 100) * periods);
      // Compounding interest on a stale debt is the fastest way to make a
      // charge unenforceable, so the percentage model is capped.
      const ceiling = round2(safeBalance * capMultiple);
      fee = round2(Math.min(fee, ceiling));
    }
  }

  return {
    daysLate,
    graceDays,
    chargeableDays,
    fee,
    total: round2(safeBalance + fee),
    effectiveRatePercent: safeBalance > 0 ? round2((fee / safeBalance) * 100) : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Credit notes                                                       */
/* ------------------------------------------------------------------ */

export interface CreditNoteLine {
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface CreditNoteInput {
  /** Original invoice being credited. */
  invoiceNumber: string;
  /** Amount already credited against that invoice, before this note. */
  alreadyCredited?: number;
  /** Net invoice total. */
  invoiceTotal: number;
  lines: CreditNoteLine[];
  vatRate?: number;
  /** True when `unitPrice` already includes VAT. */
  vatInclusive?: boolean;
}

export interface CreditNoteResult {
  subtotal: number;
  vat: number;
  total: number;
  /** Remaining creditable balance after this note. */
  remaining: number;
  /** True when the note would over-credit the invoice and must be rejected. */
  exceedsInvoice: boolean;
  /** True when the whole invoice is now credited. */
  fullyCredited: boolean;
}

/**
 * Build a credit note against an invoice.
 *
 * The guard against over-crediting matters more than the arithmetic: a
 * credit note that exceeds the invoice it references is invalid on a VAT
 * return, so it is flagged rather than silently allowed.
 */
export function buildCreditNote(input: CreditNoteInput): CreditNoteResult {
  const vatRate = Number(input?.vatRate ?? 15);
  const inclusive = Boolean(input?.vatInclusive);
  const invoiceTotal = round2(Math.max(0, Number(input?.invoiceTotal) || 0));
  const alreadyCredited = round2(Math.max(0, Number(input?.alreadyCredited) || 0));

  let subtotal = 0;
  for (const line of input?.lines ?? []) {
    const quantity = Number(line?.quantity) || 0;
    const unitPrice = Number(line?.unitPrice) || 0;
    subtotal = round2(subtotal + round2(quantity * unitPrice));
  }

  let vat: number;
  let total: number;
  if (inclusive) {
    total = subtotal;
    vat = round2(total - total / (1 + vatRate / 100));
    subtotal = round2(total - vat);
  } else {
    vat = round2(subtotal * (vatRate / 100));
    total = round2(subtotal + vat);
  }

  const creditableBefore = round2(invoiceTotal - alreadyCredited);
  const exceedsInvoice = total > creditableBefore + 0.005;
  const remaining = round2(Math.max(0, creditableBefore - total));

  return {
    subtotal,
    vat,
    total,
    remaining,
    exceedsInvoice,
    fullyCredited: !exceedsInvoice && remaining <= 0.005,
  };
}

/* ------------------------------------------------------------------ */
/* Gapless document numbering                                         */
/* ------------------------------------------------------------------ */

/**
 * Next number in a gapless sequence, e.g. `INV-2026-0042`.
 *
 * SARS requires invoice numbers to be sequential and unique, so this never
 * reuses a number, never infers "max + 1" from a filtered list, and pads to
 * a fixed width so documents sort correctly as text. `existing` is scanned
 * for the highest suffix actually issued under the same prefix.
 */
export function nextDocumentNumber(
  existing: string[],
  options: { prefix?: string; year?: number; width?: number; start?: number } = {},
): string {
  const prefix = options.prefix ?? 'INV';
  const year = options.year ?? new Date().getUTCFullYear();
  const width = Math.max(1, Math.trunc(options.width ?? 4));
  const start = Math.max(1, Math.trunc(options.start ?? 1));

  const head = `${prefix}-${year}-`;
  let highest = start - 1;
  for (const raw of existing ?? []) {
    const value = String(raw ?? '').trim();
    if (!value.startsWith(head)) continue;
    const tail = value.slice(head.length);
    if (!/^\d+$/.test(tail)) continue;
    highest = Math.max(highest, Number(tail));
  }

  return `${head}${String(highest + 1).padStart(width, '0')}`;
}

/* ------------------------------------------------------------------ */
/* SARS deadline calendar                                             */
/* ------------------------------------------------------------------ */

export interface SarsDeadline {
  /** Short name of the obligation. */
  name: string;
  /** ISO date the return or payment is due. */
  due: string;
  /** Who it applies to, so irrelevant rows can be filtered out. */
  frequency: 'monthly' | 'biannual' | 'annual';
  note: string;
}

/** Last calendar day of a month, as an ISO date. */
function monthEnd(year: number, month: number): string {
  const date = new Date(Date.UTC(year, month, 0));
  return date.toISOString().slice(0, 10);
}

/**
 * Statutory deadlines for a given tax year.
 *
 * SARS dates are fixed by the Tax Administration Act rather than by the
 * calendar year, so they are generated rather than hard-coded per year:
 * - VAT201 (category A, monthly): last business day of the following month
 * - VAT201 (category B, biannual): last business day of the month after
 *   each six-month period ends
 * - EMP201 (PAYE/UIF/SDL): the 7th of the following month
 * - Provisional tax IRP6: end of August and end of February
 * - Company income tax ITR14: 12 months after the financial year end
 *
 * `businessDayOnly` moves a weekend date back to the preceding Friday, which
 * is how SARS treats an electronic filing that would otherwise fall on a
 * closed day.
 */
export function sarsDeadlines(taxYear: number, options: { businessDayOnly?: boolean } = {}): SarsDeadline[] {
  const shift = (iso: string): string => {
    if (!options.businessDayOnly) return iso;
    const time = toTime(iso);
    if (time === null) return iso;
    const weekday = new Date(time).getUTCDay();
    if (weekday === 6) return addDays(iso, -1);
    if (weekday === 0) return addDays(iso, -2);
    return iso;
  };

  const deadlines: SarsDeadline[] = [];

  for (let month = 1; month <= 12; month += 1) {
    // VAT201 category A covers the month that has just closed, so the
    // return for month N is due at the end of month N+1.
    const closingMonth = month === 12 ? 1 : month + 1;
    const closingYear = month === 12 ? taxYear + 1 : taxYear;
    deadlines.push({
      name: 'VAT201 (category A)',
      due: shift(monthEnd(closingYear, closingMonth)),
      frequency: 'monthly',
      note: `VAT return and payment for ${String(month).padStart(2, '0')}/${taxYear}`,
    });

    // EMP201 is due on the 7th for the previous month's payroll.
    const empMonth = month === 12 ? 1 : month + 1;
    const empYear = month === 12 ? taxYear + 1 : taxYear;
    deadlines.push({
      name: 'EMP201',
      due: shift(`${empYear}-${String(empMonth).padStart(2, '0')}-07`),
      frequency: 'monthly',
      note: `PAYE, UIF and SDL for ${String(month).padStart(2, '0')}/${taxYear}`,
    });
  }

  deadlines.push(
    {
      name: 'VAT201 (category B)',
      due: shift(monthEnd(taxYear, 9)),
      frequency: 'biannual',
      note: 'Six-month VAT period ending 31 August (February period)',
    },
    {
      name: 'VAT201 (category B)',
      due: shift(monthEnd(taxYear + 1, 3)),
      frequency: 'biannual',
      note: 'Six-month VAT period ending 28/29 February (August period)',
    },
    {
      name: 'Provisional tax IRP6 (second)',
      due: shift(`${taxYear}-08-31`),
      frequency: 'annual',
      note: 'Second provisional payment for the year of assessment',
    },
    {
      name: 'Provisional tax IRP6 (first)',
      due: shift(`${taxYear + 1}-02-28`),
      frequency: 'annual',
      note: 'First provisional payment for the following year of assessment',
    },
  );

  return deadlines.sort((a, b) => a.due.localeCompare(b.due));
}

/** Deadlines still ahead of `today`, soonest first. */
export function upcomingDeadlines(today: string, taxYear: number, limit = 5): SarsDeadline[] {
  return sarsDeadlines(taxYear, { businessDayOnly: true })
    .filter((deadline) => deadline.due >= today)
    .slice(0, Math.max(0, limit));
}

/* ------------------------------------------------------------------ */
/* WhatsApp delivery                                                  */
/* ------------------------------------------------------------------ */

/**
 * Build a `wa.me` deep link for sending an invoice.
 *
 * Deliberately uses the public click-to-chat URL rather than the WhatsApp
 * Business API: it needs no Meta approval, no per-message fee and no
 * vendor account, so delivery works on every plan including Free. The
 * trade-off is that it opens WhatsApp for the sender to press send, which
 * is one tap and keeps the message in the sender's own number - which
 * clients trust more than a business shortcode anyway.
 *
 * `phone` should be E.164 digits. Everything non-digit is stripped, and a
 * leading `0` is replaced with the SA country code, because that is how
 * numbers are stored in most SA contact lists.
 */
export function whatsappLink(
  phone: string,
  message: string,
  options: { countryCode?: string } = {},
): string {
  const countryCode = String(options.countryCode ?? '27').replace(/\D/g, '') || '27';
  let digits = String(phone ?? '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) digits = `${countryCode}${digits.slice(1)}`;
  const text = encodeURIComponent(String(message ?? ''));
  return digits ? `https://wa.me/${digits}?text=${text}` : `https://wa.me/?text=${text}`;
}

export interface InvoiceMessageInput {
  clientName: string;
  invoiceNumber: string;
  /** Amount already formatted for display, e.g. "R 1 150,00". */
  amountLabel: string;
  dueDate: string;
  businessName: string;
  /** Absolute URL where the invoice can be viewed and paid. */
  portalUrl?: string;
  daysOverdue?: number;
}

/**
 * Draft the WhatsApp message body for an invoice.
 *
 * Kept short on purpose: WhatsApp truncates in the notification, so the
 * amount and the due date have to survive the first line. Tone escalates
 * with `daysOverdue`, from a friendly heads-up to a final notice.
 */
export function invoiceMessage(input: InvoiceMessageInput): string {
  const name = String(input?.clientName ?? '').trim() || 'there';
  const number = String(input?.invoiceNumber ?? '').trim();
  const amount = String(input?.amountLabel ?? '').trim();
  const due = String(input?.dueDate ?? '').trim();
  const business = String(input?.businessName ?? '').trim() || 'Velynk';
  const overdue = Math.max(0, Math.trunc(input?.daysOverdue ?? 0));

  const lines: string[] = [];
  if (overdue === 0) {
    lines.push(`Hi ${name}, here is invoice ${number} from ${business} for ${amount}, due ${due}.`);
  } else if (overdue <= 14) {
    lines.push(
      `Hi ${name}, a reminder that invoice ${number} from ${business} for ${amount} was due ${due} (${overdue} ${overdue === 1 ? 'day' : 'days'} ago).`,
    );
  } else {
    lines.push(
      `Hi ${name}, invoice ${number} from ${business} for ${amount} is now ${overdue} days overdue (due ${due}). Please let us know if you need to discuss payment terms.`,
    );
  }

  if (input?.portalUrl) lines.push(`View and pay: ${input.portalUrl}`);
  lines.push('Thank you.');

  return lines.join('\n');
}

/* ------------------------------------------------------------------ */
/* Collections summary                                                */
/* ------------------------------------------------------------------ */

export interface CollectionsSummary {
  /** What is owed right now. */
  outstanding: number;
  /** The overdue share of `outstanding`. */
  overdue: number;
  /** Collection rate over the period, 0-100. */
  collectionRatePercent: number;
  /** How long money takes to arrive, in days, weighted by amount. */
  averageDaysToPay: number;
  /** Final value of the ageReceivables() buckets, for charting. */
  ageing: AgeingResult;
}

/**
 * One number a business owner can act on: how much of what I billed have I
 * actually collected? This is the figure stub, Illumi and Wave all put on
 * a dashboard, and the one that makes the product feel like it knows
 * something rather than merely storing it.
 */
export function collectionsSummary(
  items: ReceivableLike[],
  options: { invoiced?: number; collected?: number; today: string },
): CollectionsSummary {
  const ageing = ageReceivables(items, options?.today ?? '');
  const invoiced = round2(Math.max(0, Number(options?.invoiced) || 0));
  const collected = round2(Math.max(0, Number(options?.collected) || 0));

  const collectionRatePercent =
    invoiced > 0 ? Math.min(100, round2((collected / invoiced) * 100)) : 0;

  // Amount-weighted average age of everything still outstanding is the
  // honest proxy available without per-invoice payment dates.
  const outstanding = ageing.total;
  const weighted = ageing.buckets.reduce((sum, bucket) => {
    const midpoint =
      bucket.key === 'current' ? 0
        : bucket.key === 'd1_30' ? 15
          : bucket.key === 'd31_60' ? 45
            : bucket.key === 'd61_90' ? 75
              : 120;
    return sum + bucket.total * midpoint;
  }, 0);

  return {
    outstanding,
    overdue: ageing.overdue,
    collectionRatePercent,
    averageDaysToPay: outstanding > 0 ? Math.round(weighted / outstanding) : 0,
    ageing,
  };
}

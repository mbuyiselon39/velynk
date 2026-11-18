import { useMemo, useState } from 'react';
import {
  Calculator, Receipt, Percent, TrendingUp, Wallet, Landmark, Coins, Clock,
  Gauge, ShieldAlert, Users, ArrowRight, Plus, Trash2, Sparkles,
} from 'lucide-react';
import {
  vatBreakdown, invoiceTotals, hourlyRate, priceFromMargin, priceFromMarkup,
  marginFromPrice, markupFromPrice, breakEven, calculatePayroll, loanRepayment,
  amortisationSchedule, cashRunway, quoteConversion, paymentRisk, capacityPlan,
  formatMoney, round2, num,
} from './finance';
import {
  NumberField, Segmented, ResultRow, ResultPanel, HowItWorks,
  CalculatorShell, useNumberState, CopyResult, Delta,
} from './calc-ui';

/* =====================================================================
   VELYNK · PUBLIC TOOL PAGES
   ---------------------------------------------------------------------
   Eleven calculators, each with its own crawlable URL, title, description
   and structured data (declared in routes.ts). All maths delegates to
   finance.ts so the numbers here are the same ones the invoice builder
   produces.
   ===================================================================== */

// Every tool formats through the currency registry, so a visitor in Lagos or
// Berlin sees their own currency rather than a Rand sign.
import { getCurrency, currencyOptions, readStoredCurrency, storeCurrency } from './currencies';

/**
 * The visitor's chosen display currency, persisted across tools and visits.
 * Kept as a hook so the picker and the formatter can never disagree.
 */
function useCurrencyChoice() {
  const [currency, setCurrencyState] = useState<string>(() => readStoredCurrency());
  const setCurrency = (next: string) => {
    setCurrencyState(next);
    storeCurrency(next);
    // The invoice builder and the workspace read the same key, so a choice made
    // here is already in effect when the visitor opens the app.
    try {
      window.dispatchEvent(new CustomEvent('velynk:currency', { detail: next }));
    } catch {}
  };
  return [currency, setCurrency] as const;
}

/** The currency selector shown at the top of every money-based tool. */
function CurrencyPicker({ value, onChange }: { value: string; onChange: (code: string) => void }) {
  return (
    <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[12.5px] font-medium text-slate-600 shadow-[0_2px_10px_-6px_rgba(15,23,42,0.4)]">
      <span className="kicker text-[9px] text-slate-400">Currency</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="bg-transparent font-semibold text-slate-800 outline-none cursor-pointer"
        aria-label="Display currency"
      >
        {currencyOptions(value).map((c) => (
          <option key={c.code} value={c.code}>
            {c.flag} {c.code} - {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Shared page framing for every tool: heading, lede and CTA. */
function ToolPage({
  icon: Icon,
  eyebrow,
  title,
  lede,
  children,
  onOpenApp,
}: {
  icon: any;
  eyebrow: string;
  title: string;
  lede: string;
  children: React.ReactNode;
  onOpenApp: () => void;
}) {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8 py-10 sm:py-14">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/70 bg-indigo-50/80 px-3 py-1">
          <Icon className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-indigo-700">{eyebrow}</span>
        </div>
        <h1 className="mt-4 text-[clamp(1.7rem,4vw,2.4rem)] font-bold tracking-tight text-slate-900 leading-tight">
          {title}
        </h1>
        <p className="mt-3 text-[14.5px] text-slate-600 leading-relaxed">{lede}</p>
      </div>

      <div className="mt-8">{children}</div>

      <div className="mt-10 rounded-2xl border border-slate-200/80 bg-gradient-to-br from-[#0d1120] via-[#121a33] to-[#1a1240] p-6 sm:p-7 text-white relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(600px_200px_at_10%_0%,rgba(63, 143, 232,0.18),transparent_60%),radial-gradient(500px_200px_at_90%_120%,rgba(86, 184, 252,0.16),transparent_60%)]" aria-hidden="true" />
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-5 justify-between">
          <div>
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-cyan-300/80">Do it for real</p>
            <h2 className="mt-1.5 text-lg font-bold tracking-tight">Turn this number into a sent invoice.</h2>
            <p className="text-[13px] text-white/60 mt-1 max-w-md">
              Velynk keeps the maths, the client record and the PDF in one place. Free to start, no card required.
            </p>
          </div>
          <button
            onClick={onOpenApp}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-300 via-indigo-300 to-fuchsia-300 px-5 py-3 text-[13.5px] font-semibold text-[#080a12] shadow-[0_16px_40px_-16px_rgba(63, 143, 232,0.8)] hover:-translate-y-0.5 transition-all whitespace-nowrap"
          >
            Open the console <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------
   1. VAT CALCULATOR
   --------------------------------------------------------------------- */
export function VatCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const amount = useNumberState(1000);
  const [rate, setRate] = useState('15');
  const [mode, setMode] = useState<'exclusive' | 'inclusive'>('exclusive');

  const result = useMemo(
    () => vatBreakdown(amount.value, num(rate, 15), mode),
    [amount.value, rate, mode]
  );

  return (
    <ToolPage
      icon={Percent}
      eyebrow="Free tool"
      title="VAT calculator"
      lede="Add VAT to a price, or work backwards from a VAT-inclusive total. Set 15% for South African standard-rated goods, or change the rate for any other jurisdiction."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Amount" prefix={symbol} value={amount.raw} onChange={amount.setRaw} step={0.01} min={0} hint="The figure you have in hand." />
            <NumberField label="VAT rate" suffix="%" value={rate} onChange={setRate} step={0.5} min={0} max={100} hint="South Africa's standard rate is 15%." />
            <Segmented
              label="The amount I entered is"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'exclusive', label: 'Excluding VAT' },
                { value: 'inclusive', label: 'Including VAT' },
              ]}
            />
          </>
        }
        results={
          <ResultPanel
            title={mode === 'exclusive' ? 'Price including VAT' : 'Price excluding VAT'}
            hero={money(mode === 'exclusive' ? result.gross : result.net)}
            heroLabel={mode === 'exclusive' ? 'Charge the client this' : 'Your net revenue'}
            footer={<CopyResult text={`${money(result.net)} + ${money(result.vat)} VAT (${result.rate}%) = ${money(result.gross)}`} />}
          >
            <ResultRow label="Net (excluding VAT)" value={money(result.net)} />
            <ResultRow label={`VAT at ${result.rate}%`} value={money(result.vat)} tone="accent" />
            <ResultRow label="Gross (including VAT)" value={money(result.gross)} emphasis />
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p><strong>Adding VAT:</strong> VAT = net x rate / 100. The gross total is the net plus that VAT.</p>
            <p><strong>Removing VAT:</strong> if an amount already includes VAT, the net is <em>gross / (1 + rate / 100)</em>, and the VAT is the difference. This is not the same as subtracting the rate from the gross - at 15%, R1,150 inclusive is R1,000 net, not R977.50.</p>
            <p>Amounts are rounded to the nearest cent, and the parts always add up exactly to the total shown.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   2. INVOICE TOTAL CALCULATOR
   --------------------------------------------------------------------- */
interface CalcLine { id: string; description: string; quantity: string; rate: string; tax: string; discount: string }

let lineSeq = 0;
const newLine = (): CalcLine => ({
  id: `line-${++lineSeq}`,
  description: '',
  quantity: '1',
  rate: '',
  tax: '15',
  discount: '0',
});

export function InvoiceTotalCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const [lines, setLines] = useState<CalcLine[]>([newLine()]);

  const update = (id: string, patch: Partial<CalcLine>) =>
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));

  const totals = useMemo(
    () =>
      invoiceTotals(
        lines.map((l) => ({
          quantity: num(l.quantity),
          rate: num(l.rate),
          taxRate: num(l.tax),
          discount: num(l.discount),
        }))
      ),
    [lines]
  );

  return (
    <ToolPage
      icon={Receipt}
      eyebrow="Free tool"
      title="Invoice total calculator"
      lede="Add up a multi-line invoice with quantities, rates, per-line discounts and tax. See exactly what to charge, and how much of it is tax you owe."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <div className="space-y-3">
              {lines.map((line, index) => (
                <div key={line.id} className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                      Line {index + 1}
                    </span>
                    {lines.length > 1 && (
                      <button
                        onClick={() => setLines((prev) => prev.filter((l) => l.id !== line.id))}
                        className="p-1 rounded-md hover:bg-rose-50 text-slate-400 hover:text-rose-500 transition-colors"
                        aria-label={`Remove line ${index + 1}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="space-y-2.5">
                    <input
                      value={line.description}
                      onChange={(e) => update(line.id, { description: e.target.value })}
                      placeholder="Description (optional)"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px] focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-300"
                    />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <NumberField label="Qty" value={line.quantity} onChange={(v) => update(line.id, { quantity: v })} step={0.5} min={0} />
                      <NumberField label="Rate" prefix={symbol} value={line.rate} onChange={(v) => update(line.id, { rate: v })} step={0.01} min={0} />
                      <NumberField label="Tax" suffix="%" value={line.tax} onChange={(v) => update(line.id, { tax: v })} step={1} min={0} max={100} />
                      <NumberField label="Disc." prefix={symbol} value={line.discount} onChange={(v) => update(line.id, { discount: v })} step={0.01} min={0} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button
              onClick={() => setLines((prev) => [...prev, newLine()])}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-300 px-4 py-2.5 text-[12.5px] font-semibold text-slate-600 hover:border-indigo-400 hover:text-indigo-600 hover:bg-indigo-50/40 transition-all"
            >
              <Plus className="w-4 h-4" /> Add line item
            </button>
          </>
        }
        results={
          <ResultPanel
            title="Invoice total"
            hero={money(totals.total)}
            heroLabel="Amount due"
            footer={<CopyResult text={`Subtotal ${money(totals.subtotal)} + tax ${money(totals.taxTotal)} = ${money(totals.total)}`} />}
          >
            <ResultRow label="Subtotal (after discounts)" value={money(totals.subtotal)} />
            {totals.discountTotal > 0 && (
              <ResultRow label="Total discounts applied" value={`- ${money(totals.discountTotal)}`} tone="negative" />
            )}
            {totals.taxByRate.map((t) => (
              <ResultRow
                key={t.rate}
                label={`Tax at ${t.rate}%`}
                value={money(t.tax)}
                hint={t.rate === 0 ? 'Zero-rated' : `on ${money(t.base)}`}
              />
            ))}
            <ResultRow label="Total including tax" value={money(totals.total)} emphasis />
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p>Each line is calculated as <em>quantity x rate</em>, then the fixed discount is subtracted to give the taxable amount. Tax is applied to that discounted amount, not the original gross.</p>
            <p>A discount can never exceed the line value, so a line can reach zero but never go negative.</p>
            <p>Tax is reported per rate so the figure can be dropped straight into a VAT return.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   3. HOURLY RATE CALCULATOR
   --------------------------------------------------------------------- */
export function HourlyRateCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const income = useNumberState(600_000);
  const overheads = useNumberState(60_000);
  const hours = useNumberState(40);
  const weeks = useNumberState(46);
  const utilisation = useNumberState(70);

  const result = useMemo(
    () =>
      hourlyRate({
        targetAnnualIncome: income.value,
        annualOverheads: overheads.value,
        hoursPerWeek: hours.value,
        weeksPerYear: weeks.value,
        billableUtilisationPct: utilisation.value,
      }),
    [income.value, overheads.value, hours.value, weeks.value, utilisation.value]
  );

  return (
    <ToolPage
      icon={Clock}
      eyebrow="Free tool"
      title="Freelance hourly rate calculator"
      lede="The rate you need to charge is not your salary divided by 2,080 hours. Most of a freelancer's week is not billable, so work backwards from the income you actually want to keep."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Annual income you want to take home" prefix={symbol} value={income.raw} onChange={income.setRaw} step={1000} min={0} hint="Before personal income tax - the amount you pay yourself." />
            <NumberField label="Annual business overheads" prefix={symbol} value={overheads.raw} onChange={overheads.setRaw} step={1000} min={0} hint="Software, insurance, accounting, equipment, marketing." />
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Hours worked per week" value={hours.raw} onChange={hours.setRaw} step={1} min={0} max={168} />
              <NumberField label="Weeks worked per year" value={weeks.raw} onChange={weeks.setRaw} step={1} min={0} max={52} hint="52 minus leave." />
            </div>
            <NumberField label="Billable utilisation" suffix="%" value={utilisation.raw} onChange={utilisation.setRaw} step={5} min={0} max={100} hint="The share of working hours you can realistically invoice - 60-75% is typical." />
          </>
        }
        results={
          <ResultPanel
            title="Rate you need to charge"
            hero={money(result.hourlyRate)}
            heroLabel="per billable hour"
            footer={<CopyResult text={`Hourly ${money(result.hourlyRate)} | Day ${money(result.dayRate)} | Month ${money(result.monthRate)}`} />}
          >
            <ResultRow label="Billable hours per year" value={result.billableHoursPerYear.toLocaleString('en-ZA')} hint={`${result.effectiveUtilisationPct}% of ${(num(hours.value) * num(weeks.value)).toLocaleString('en-ZA')} working hours`} />
            <ResultRow label="Revenue you must generate" value={money(result.requiredRevenue)} hint="Income target plus overheads" />
            <ResultRow label="Day rate (8 hours)" value={money(result.dayRate)} tone="accent" />
            <ResultRow label="Month rate (avg.)" value={money(result.monthRate)} />
            <ResultRow label="Required hourly rate" value={money(result.hourlyRate)} emphasis />
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p>Billable hours = hours per week x weeks per year x utilisation. Required revenue = income target + overheads. The rate is that revenue divided by billable hours.</p>
            <p>Dropping utilisation from 80% to 60% raises the required rate by a third for the same income. That is why "I charge R500 an hour" means very different things to different freelancers.</p>
            <p>This is a gross revenue figure - it does not deduct personal income tax. Use the PAYE calculator to see what a given salary nets after tax.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   4. PROFIT MARGIN & MARKUP
   --------------------------------------------------------------------- */
export function MarginCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const cost = useNumberState(600);
  const [targetMargin, setTargetMargin] = useState('40');
  const [targetMarkup, setTargetMarkup] = useState('66.67');
  const sellPrice = useNumberState(1000);

  const marginPrice = useMemo(() => priceFromMargin(cost.value, num(targetMargin)), [cost.value, targetMargin]);
  const markupPrice = useMemo(() => priceFromMarkup(cost.value, num(targetMarkup)), [cost.value, targetMarkup]);
  const actualMargin = useMemo(() => marginFromPrice(cost.value, sellPrice.value), [cost.value, sellPrice.value]);
  const actualMarkup = useMemo(() => markupFromPrice(cost.value, sellPrice.value), [cost.value, sellPrice.value]);
  const profit = useMemo(() => round2(sellPrice.value - cost.value), [cost.value, sellPrice.value]);

  return (
    <ToolPage
      icon={Percent}
      eyebrow="Free tool"
      title="Profit margin and markup calculator"
      lede="Margin and markup are different numbers, and confusing them quietly costs businesses money. A 50% markup is only a 33% margin. Convert between the two, or find the price to charge for a target margin."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Unit cost" prefix={symbol} value={cost.raw} onChange={cost.setRaw} step={0.01} min={0} hint="What it costs you to deliver one unit." />
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-3.5 space-y-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Price for a target</p>
              <div className="grid grid-cols-2 gap-3">
                <NumberField label="Gross margin" suffix="%" value={targetMargin} onChange={setTargetMargin} step={1} min={0} max={99} />
                <NumberField label="Markup" suffix="%" value={targetMarkup} onChange={setTargetMarkup} step={1} min={0} />
              </div>
              <div className="grid grid-cols-2 gap-2 text-[12px]">
                <div className="rounded-lg bg-white border border-slate-200 px-2.5 py-2">
                  <p className="text-slate-400 text-[10px] uppercase tracking-wide">At margin</p>
                  <p className="font-bold text-slate-900 tabular-nums">{money(marginPrice)}</p>
                </div>
                <div className="rounded-lg bg-white border border-slate-200 px-2.5 py-2">
                  <p className="text-slate-400 text-[10px] uppercase tracking-wide">At markup</p>
                  <p className="font-bold text-slate-900 tabular-nums">{money(markupPrice)}</p>
                </div>
              </div>
            </div>
            <NumberField label="Or check an existing selling price" prefix={symbol} value={sellPrice.raw} onChange={sellPrice.setRaw} step={0.01} min={0} hint="See the margin and markup this price actually achieves." />
          </>
        }
        results={
          <ResultPanel
            title="At your selling price"
            hero={`${actualMargin.toFixed(2)}%`}
            heroLabel="gross margin"
            heroHint={`${money(profit)} profit per unit at ${money(sellPrice.value)}`}
            footer={<CopyResult text={`Price ${money(sellPrice.value)} | Cost ${money(cost.value)} | Margin ${actualMargin.toFixed(2)}% | Markup ${actualMarkup.toFixed(2)}%`} />}
          >
            <ResultRow label="Selling price" value={money(sellPrice.value)} />
            <ResultRow label="Unit cost" value={money(cost.value)} />
            <ResultRow label="Gross profit per unit" value={money(profit)} tone={profit >= 0 ? 'positive' : 'negative'} />
            <ResultRow label="Gross margin" value={`${actualMargin.toFixed(2)}%`} hint="Profit as a share of the price" />
            <ResultRow label="Markup" value={`${actualMarkup.toFixed(2)}%`} hint="Profit as a share of the cost" tone="accent" />
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p><strong>Margin</strong> = (price - cost) / price. <strong>Markup</strong> = (price - cost) / cost. The numerator is the same; the denominator is what changes.</p>
            <p>To hit a target margin: price = cost / (1 - margin / 100). A 100% margin is mathematically impossible, so the input is capped just below it.</p>
            <p>To hit a target markup: price = cost x (1 + markup / 100).</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   5. BREAK-EVEN
   --------------------------------------------------------------------- */
export function BreakEvenCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const fixed = useNumberState(50_000);
  const price = useNumberState(500);
  const variable = useNumberState(300);
  const targetProfit = useNumberState(0);

  const result = useMemo(
    () => breakEven(fixed.value, price.value, variable.value, targetProfit.value),
    [fixed.value, price.value, variable.value, targetProfit.value]
  );

  const impossible = result.contributionPerUnit <= 0;

  return (
    <ToolPage
      icon={TrendingUp}
      eyebrow="Free tool"
      title="Break-even calculator"
      lede="Find the number of sales that covers your fixed costs. Below that line every sale still loses money on its own; above it, every sale adds profit."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Fixed costs (per period)" prefix={symbol} value={fixed.raw} onChange={fixed.setRaw} step={1000} min={0} hint="Rent, salaries, subscriptions - costs that do not change with volume." />
            <NumberField label="Price per unit" prefix={symbol} value={price.raw} onChange={price.setRaw} step={0.01} min={0} />
            <NumberField label="Variable cost per unit" prefix={symbol} value={variable.raw} onChange={variable.setRaw} step={0.01} min={0} hint="Materials, delivery, payment fees." />
            <NumberField label="Target profit (optional)" prefix={symbol} value={targetProfit.raw} onChange={targetProfit.setRaw} step={1000} min={0} hint="Units needed to earn this much, not just break even." />
          </>
        }
        results={
          <ResultPanel
            title={impossible ? 'These economics do not break even' : 'Break-even point'}
            hero={impossible ? 'Never' : `${result.breakEvenUnits.toLocaleString('en-ZA')} units`}
            heroLabel={impossible ? 'Each sale loses money' : `Revenue of ${money(result.breakEvenRevenue)}`}
            heroHint={impossible ? 'Your price is at or below the variable cost per unit.' : undefined}
            footer={!impossible ? <CopyResult text={`Break even at ${result.breakEvenUnits} units (${money(result.breakEvenRevenue)})`} /> : undefined}
          >
            <ResultRow label="Contribution per unit" value={money(result.contributionPerUnit)} hint="Price minus variable cost" tone={impossible ? 'negative' : 'positive'} />
            <ResultRow label="Contribution margin" value={`${result.contributionMarginPct.toFixed(2)}%`} />
            <ResultRow label="Break-even units" value={impossible ? '-' : result.breakEvenUnits.toLocaleString('en-ZA')} />
            <ResultRow label="Break-even revenue" value={impossible ? '-' : money(result.breakEvenRevenue)} />
            {num(targetProfit.value) > 0 && (
              <ResultRow
                label={`Units for ${money(num(targetProfit.value))} profit`}
                value={result.unitsForTargetProfit === null ? '-' : result.unitsForTargetProfit.toLocaleString('en-ZA')}
                emphasis
              />
            )}
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p>Contribution per unit = price - variable cost. Break-even units = fixed costs / contribution, always rounded <em>up</em>, because you cannot sell a fraction of a unit and still cover the cost.</p>
            <p>If the contribution is zero or negative, no volume can break even - the answer is to raise the price or cut the variable cost, not to sell more.</p>
            <p>The target-profit figure adds the desired profit to fixed costs before dividing, so it answers "how much do I need to sell to earn this?" rather than just "how much to survive?".</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   6. PAYE / UIF / SDL PAYROLL
   --------------------------------------------------------------------- */
export function PayeCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  // PAYE, UIF and SDL are South African statutory amounts. Rendering them in
  // another currency would be meaningless, so this tool stays in Rand and the
  // currency picker is deliberately hidden.
  const symbol = 'R';
  const money = (n: number) => formatMoney(n, 'ZAR');
  const gross = useNumberState(30_000);
  const age = useNumberState(35);
  const [uif, setUif] = useState<'yes' | 'no'>('yes');
  const [payroll, setPayroll] = useState('900000');

  const result = useMemo(
    () =>
      calculatePayroll({
        monthlyGross: gross.value,
        age: age.value,
        applyUif: uif === 'yes',
        annualPayrollForSdl: num(payroll),
      }),
    [gross.value, age.value, uif, payroll]
  );

  return (
    <ToolPage
      icon={Wallet}
      eyebrow="South Africa"
      title="PAYE, UIF and SDL payroll calculator"
      lede="Estimate what a salary actually costs and what the employee actually takes home. Includes PAYE per the SARS annual brackets, UIF at 1% each side, and SDL where it applies."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <p className="text-[11.5px] text-slate-500 rounded-xl bg-slate-50 border border-slate-200/70 px-3 py-2">
              Amounts are in South African Rand. PAYE, UIF and SDL are statutory Rand figures, so a currency switch would change nothing but the symbol.
            </p>
            <NumberField label="Monthly gross salary" prefix={symbol} value={gross.raw} onChange={gross.setRaw} step={500} min={0} />
            <NumberField label="Employee age" value={age.raw} onChange={age.setRaw} step={1} min={16} max={100} hint="Age affects the rebates applied to PAYE (65+ and 75+)." />
            <Segmented
              label="UIF contributions"
              value={uif}
              onChange={setUif}
              options={[{ value: 'yes', label: 'Standard' }, { value: 'no', label: 'Exempt / contractor' }]}
            />
            <NumberField label="Annual payroll (for SDL)" prefix={symbol} value={payroll} onChange={setPayroll} step={50_000} min={0} hint="SDL only applies once total annual payroll exceeds R500,000." />
          </>
        }
        results={
          <ResultPanel
            title="Monthly take-home"
            hero={money(result.monthlyNet)}
            heroLabel="paid to the employee"
            heroHint={`${money(result.monthlyCostToEmployer)} total cost to the employer`}
          >
            <ResultRow label="Gross salary" value={money(result.monthlyGross)} />
            <ResultRow label="PAYE" value={`- ${money(result.paye.monthlyTax)}`} hint={`Effective ${result.paye.effectiveRatePct}%`} tone="negative" />
            <ResultRow label="UIF (employee 1%)" value={`- ${money(result.uifEmployee)}`} tone="negative" />
            <ResultRow label="Net pay" value={money(result.monthlyNet)} emphasis />
            <div className="pt-3 mt-1 border-t border-slate-200/80">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-1">Employer view</p>
              <ResultRow label="UIF (employer 1%)" value={money(result.uifEmployer)} />
              <ResultRow label="SDL (1% if applicable)" value={money(result.sdlEmployer)} hint={result.sdlEmployer === 0 ? 'Payroll below R500k exemption' : undefined} />
              <ResultRow label="Total monthly cost" value={money(result.monthlyCostToEmployer)} emphasis />
            </div>
            <div className="pt-3 mt-1 border-t border-slate-200/80">
              <ResultRow label="Annual PAYE" value={money(result.paye.annualTax)} hint={`${money(result.paye.taxBeforeRebates)} before rebates of ${money(result.paye.rebates)}`} />
              <ResultRow label="Marginal tax rate" value={`${result.paye.marginalRatePct}%`} />
            </div>
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p><strong>PAYE</strong> uses the annual progressive brackets: each bracket taxes only the income inside it, at a fixed base plus a marginal rate on the excess. The primary rebate (R17,820) is subtracted, with additional rebates if the employee is 65 or 75 and older.</p>
            <p><strong>UIF</strong> is 1% from the employee and 1% from the employer, on earnings up to the monthly ceiling (R17,712), giving a maximum contribution of R177.12 per side.</p>
            <p><strong>SDL</strong> is 1% of payroll, but only once annual payroll exceeds R500,000.</p>
            <p>This is an estimate for planning. It assumes standard deductions only - it does not include medical aid credits, retirement fund contributions, company car fringe benefits or other allowances that change the taxable income.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   7. LOAN REPAYMENT
   --------------------------------------------------------------------- */
export function LoanCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const principal = useNumberState(250_000);
  const rate = useNumberState(12.5);
  const months = useNumberState(36);
  const [showSchedule, setShowSchedule] = useState(false);

  const result = useMemo(() => loanRepayment(principal.value, rate.value, months.value), [principal.value, rate.value, months.value]);
  const schedule = useMemo(
    () => (showSchedule ? amortisationSchedule(principal.value, rate.value, months.value) : []),
    [showSchedule, principal.value, rate.value, months.value]
  );

  return (
    <ToolPage
      icon={Landmark}
      eyebrow="Free tool"
      title="Business loan repayment calculator"
      lede="Work out the monthly repayment on equipment finance or a business loan, and see how much of the total is interest. Compare terms before you sign."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Loan amount" prefix={symbol} value={principal.raw} onChange={principal.setRaw} step={5000} min={0} />
            <NumberField label="Annual interest rate" suffix="%" value={rate.raw} onChange={rate.setRaw} step={0.25} min={0} hint="The nominal annual rate your lender quotes." />
            <NumberField label="Term" suffix="months" value={months.raw} onChange={months.setRaw} step={1} min={1} max={480} />
          </>
        }
        results={
          <>
            <ResultPanel
              title="Monthly repayment"
              hero={money(result.monthlyPayment)}
              heroLabel={`over ${result.months} months`}
              heroHint={`${money(result.totalInterest)} of that total is interest`}
              footer={<CopyResult text={`Repayment ${money(result.monthlyPayment)}/month for ${result.months} months. Total ${money(result.totalPaid)}, interest ${money(result.totalInterest)}.`} />}
            >
              <ResultRow label="Amount borrowed" value={money(principal.value)} />
              <ResultRow label="Total repaid" value={money(result.totalPaid)} />
              <ResultRow label="Total interest" value={money(result.totalInterest)} tone="negative" />
              <ResultRow label="Interest as % of loan" value={`${principal.value > 0 ? ((result.totalInterest / principal.value) * 100).toFixed(1) : '0'}%`} />
              <ResultRow label="Monthly repayment" value={money(result.monthlyPayment)} emphasis />
            </ResultPanel>
            <button
              onClick={() => setShowSchedule((v) => !v)}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {showSchedule ? 'Hide' : 'Show'} full amortisation schedule
            </button>
            {showSchedule && (
              <div className="rounded-2xl border border-slate-200/80 bg-white overflow-hidden">
                <div className="max-h-72 overflow-y-auto">
                  <table className="w-full text-[11.5px]">
                    <thead className="sticky top-0 bg-slate-50 border-b border-slate-200">
                      <tr className="text-left text-slate-500">
                        <th className="px-3 py-2 font-semibold">#</th>
                        <th className="px-3 py-2 font-semibold text-right">Opening</th>
                        <th className="px-3 py-2 font-semibold text-right">Interest</th>
                        <th className="px-3 py-2 font-semibold text-right">Principal</th>
                        <th className="px-3 py-2 font-semibold text-right">Closing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 tabular-nums">
                      {schedule.map((row) => (
                        <tr key={row.month} className="text-slate-700">
                          <td className="px-3 py-1.5 text-slate-400">{row.month}</td>
                          <td className="px-3 py-1.5 text-right">{money(row.opening)}</td>
                          <td className="px-3 py-1.5 text-right text-rose-600">{money(row.interest)}</td>
                          <td className="px-3 py-1.5 text-right">{money(row.principal)}</td>
                          <td className="px-3 py-1.5 text-right font-medium">{money(row.closing)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        }
        notes={
          <HowItWorks>
            <p>This is a standard amortising loan: the repayment is fixed, but the split between interest and principal shifts each month. Early payments are mostly interest, which is why settling a loan early saves more than people expect.</p>
            <p>Formula: payment = P x r / (1 - (1 + r)^-n), where r is the monthly rate (annual / 12) and n is the number of months. A 0% loan simply splits the principal evenly.</p>
            <p>It excludes initiation fees, monthly service fees and insurance, which lenders typically add. Use the quoted instalment from your lender for a final decision.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   8. CASH RUNWAY
   --------------------------------------------------------------------- */
export function RunwayCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const cash = useNumberState(300_000);
  const inflow = useNumberState(50_000);
  const outflow = useNumberState(90_000);

  const result = useMemo(() => cashRunway(cash.value, inflow.value, outflow.value), [cash.value, inflow.value, outflow.value]);

  return (
    <ToolPage
      icon={Gauge}
      eyebrow="Free tool"
      title="Cash runway calculator"
      lede="How many months can the business keep operating before the money runs out? This is the number that decides whether you hire, cut, or raise."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Cash on hand" prefix={symbol} value={cash.raw} onChange={cash.setRaw} step={10_000} min={0} hint="Money available today, not money owed to you." />
            <NumberField label="Average monthly income" prefix={symbol} value={inflow.raw} onChange={inflow.setRaw} step={1000} min={0} />
            <NumberField label="Average monthly costs" prefix={symbol} value={outflow.raw} onChange={outflow.setRaw} step={1000} min={0} hint="Everything that leaves the account, including salaries and tax." />
          </>
        }
        results={
          <ResultPanel
            title="Runway"
            hero={result.isProfitable ? 'Cash-positive' : `${result.runwayMonths} months`}
            heroLabel={result.isProfitable ? 'No finite runway to run out of' : `At ${money(result.monthlyBurn)} net burn per month`}
            heroHint={result.isProfitable ? `Surplus of ${money(Math.abs(result.monthlyBurn))} per month` : undefined}
            footer={<CopyResult text={`Runway: ${result.isProfitable ? 'cash-positive' : result.runwayMonths + ' months'} at ${money(Math.abs(result.monthlyBurn))} ${result.isProfitable ? 'surplus' : 'burn'}/month`} />}
          >
            <ResultRow label="Cash on hand" value={money(cash.value)} />
            <ResultRow label="Monthly income" value={money(inflow.value)} tone="positive" />
            <ResultRow label="Monthly costs" value={money(outflow.value)} tone="negative" />
            <ResultRow label={result.isProfitable ? 'Monthly surplus' : 'Monthly net burn'} value={money(Math.abs(result.monthlyBurn))} emphasis tone={result.isProfitable ? 'positive' : 'negative'} />
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p>Net burn = monthly costs - monthly income. Runway = cash on hand / net burn.</p>
            <p>If income exceeds costs, the business is cash-positive and there is no runway to run out of - the result says so rather than showing a meaningless negative number.</p>
            <p>This uses averages. In practice cash arrives unevenly, so keep a buffer: many operators plan against 60-70% of the calculated runway, because one late-paying client can shorten it sharply.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   9. QUOTE CONVERSION
   --------------------------------------------------------------------- */
export function QuoteCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const total = useNumberState(50_000);
  const deposit = useNumberState(30);
  const retention = useNumberState(10);

  const result = useMemo(() => quoteConversion(total.value, deposit.value, retention.value), [total.value, deposit.value, retention.value]);

  return (
    <ToolPage
      icon={Coins}
      eyebrow="Free tool"
      title="Quote to invoice and deposit calculator"
      lede="Turn an accepted quote into a payment plan. Work out the deposit to ask for, any retention the client holds back, and what falls due on completion."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Accepted quote total" prefix={symbol} value={total.raw} onChange={total.setRaw} step={1000} min={0} hint="Including VAT, as the client will be invoiced." />
            <NumberField label="Deposit requested" suffix="%" value={deposit.raw} onChange={deposit.setRaw} step={5} min={0} max={100} />
            <NumberField label="Retention held back" suffix="%" value={retention.raw} onChange={retention.setRaw} step={5} min={0} max={100} hint="Common on construction and long contracts - 5-10%." />
          </>
        }
        results={
          <ResultPanel
            title="Payment plan"
            hero={money(result.depositAmount)}
            heroLabel="deposit to invoice up front"
            heroHint={`${money(result.balanceDue)} balances due on completion`}
            footer={<CopyResult text={`Deposit ${money(result.depositAmount)} | Retention ${money(result.retentionHeld)} | Balance ${money(result.balanceDue)}`} />}
          >
            <ResultRow label="Quote total" value={money(result.total)} />
            <ResultRow label="Deposit" value={money(result.depositAmount)} tone="positive" />
            <ResultRow label="Retention held" value={money(result.retentionHeld)} hint="Paid after the retention period" />
            <ResultRow label="Balance on completion" value={money(result.balanceDue)} emphasis />
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p>Deposit = total x deposit%. Retention = total x retention%. The balance is the remainder.</p>
            <p>Retention is deliberately kept separate from the balance: it is money the client owes you but is contractually holding back for a period, so it should not be counted as cash you expect this month.</p>
            <p>Percentages are capped at 100%, so a deposit plus retention can never exceed the quote.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   10. LATE PAYMENT RISK
   --------------------------------------------------------------------- */
export function RiskCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const amount = useNumberState(15_000);
  const daysOverdue = useNumberState(30);
  const priorLate = useNumberState(2);
  const avgLate = useNumberState(10);
  const [partial, setPartial] = useState<'no' | 'yes'>('no');

  const result = useMemo(
    () =>
      paymentRisk({
        amount: amount.value,
        daysOverdue: daysOverdue.value,
        priorLateCount: priorLate.value,
        priorAvgDaysLate: avgLate.value,
        partiallyPaid: partial === 'yes',
      }),
    [amount.value, daysOverdue.value, priorLate.value, avgLate.value, partial]
  );

  const tone = result.band === 'low' ? 'positive' : result.band === 'medium' ? 'accent' : 'negative';
  const barColor =
    result.band === 'low' ? 'bg-emerald-500' : result.band === 'medium' ? 'bg-amber-500' : result.band === 'high' ? 'bg-orange-500' : 'bg-rose-500';

  return (
    <ToolPage
      icon={ShieldAlert}
      eyebrow="Free tool"
      title="Late payment risk checker"
      lede="Score how likely an invoice is to be paid late, and see exactly which factors drove the score. No black box - every point is explained."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Invoice amount" prefix={symbol} value={amount.raw} onChange={amount.setRaw} step={1000} min={0} />
            <NumberField label="Days overdue" value={daysOverdue.raw} onChange={daysOverdue.setRaw} step={1} min={0} hint="Zero if the invoice is not yet due." />
            <NumberField label="Previous late payments from this client" value={priorLate.raw} onChange={priorLate.setRaw} step={1} min={0} max={99} />
            <NumberField label="Their average days late" value={avgLate.raw} onChange={avgLate.setRaw} step={1} min={0} />
            <Segmented
              label="Has anything been paid?"
              value={partial}
              onChange={setPartial}
              options={[{ value: 'no', label: 'Nothing yet' }, { value: 'yes', label: 'Part payment' }]}
            />
          </>
        }
        results={
          <>
            <ResultPanel
              title="Risk score"
              hero={`${result.score} / 100`}
              heroLabel={result.label}
              heroHint={result.band === 'low' ? 'Normal follow-up is fine' : 'Consider escalating this collection'}
            >
              <div className="pt-3">
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${barColor} transition-all duration-500`} style={{ width: `${Math.max(4, result.score)}%` }} />
                </div>
              </div>
              <div className="pt-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400 mb-2">Why this score</p>
                <ul className="space-y-1.5">
                  {result.reasons.map((reason) => (
                    <li key={reason} className="flex items-start gap-2 text-[12.5px] text-slate-600">
                      <span className={`mt-1.5 w-1.5 h-1.5 rounded-full flex-shrink-0 ${barColor}`} />
                      {reason}
                    </li>
                  ))}
                </ul>
              </div>
            </ResultPanel>
            <div className={`rounded-xl px-4 py-3 border text-[12.5px] leading-relaxed ${tone === 'negative' ? 'bg-rose-50 border-rose-200 text-rose-800' : tone === 'accent' ? 'bg-amber-50 border-amber-200 text-amber-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800'}`}>
              {result.band === 'low' && 'Low risk. A single polite reminder around the due date is usually enough.'}
              {result.band === 'medium' && 'Medium risk. Send a reminder before the due date and confirm receipt of the invoice.'}
              {result.band === 'high' && 'High risk. Follow up by phone, not email, and ask for a dated payment commitment.'}
              {result.band === 'critical' && 'Critical. Pause new work for this client and consider a formal demand or collection process.'}
            </div>
          </>
        }
        notes={
          <HowItWorks>
            <p>The score starts at 10 and adds weight for days overdue, invoice size, previous late payments and the client's average lateness. A partial payment reduces it.</p>
            <p>It is deliberately deterministic and explainable: the same inputs always produce the same score, and the reasons list names what moved it. There is no model to audit, which matters when the output influences whether you keep supplying a client.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   11. CAPACITY PLANNER
   --------------------------------------------------------------------- */
export function CapacityCalculator({ onOpenApp }: { onOpenApp: () => void }) {
  const [currency, setCurrency] = useCurrencyChoice();
  const symbol = getCurrency(currency).symbol;
  const money = (n: number) => formatMoney(n, currency);
  const headcount = useNumberState(5);
  const hours = useNumberState(40);
  const utilisation = useNumberState(70);
  const rate = useNumberState(650);
  const weeks = useNumberState(46);

  const result = useMemo(
    () => capacityPlan({ headcount: headcount.value, hoursPerWeek: hours.value, billableUtilisationPct: utilisation.value, hourlyRate: rate.value, weeksPerYear: weeks.value }),
    [headcount.value, hours.value, utilisation.value, rate.value, weeks.value]
  );

  return (
    <ToolPage
      icon={Users}
      eyebrow="Free tool"
      title="Team capacity and revenue planner"
      lede="For SMEs and larger teams: how much billable work can the team actually deliver, and what revenue does that capacity support? Plan hiring against numbers, not hopes."
      onOpenApp={onOpenApp}
    >
      <CalculatorShell
        inputs={
          <>
            <CurrencyPicker value={currency} onChange={setCurrency} />
            <NumberField label="Team headcount" value={headcount.raw} onChange={headcount.setRaw} step={1} min={0} hint="Billable people only." />
            <div className="grid grid-cols-2 gap-3">
              <NumberField label="Hours per week" value={hours.raw} onChange={hours.setRaw} step={1} min={0} max={168} />
              <NumberField label="Weeks per year" value={weeks.raw} onChange={weeks.setRaw} step={1} min={0} max={52} />
            </div>
            <NumberField label="Billable utilisation" suffix="%" value={utilisation.raw} onChange={utilisation.setRaw} step={5} min={0} max={100} hint="Time actually invoiced, not time at a desk." />
            <NumberField label="Average billable rate" prefix={symbol} value={rate.raw} onChange={rate.setRaw} step={25} min={0} hint="Per hour, blended across the team." />
          </>
        }
        results={
          <ResultPanel
            title="Annual delivery capacity"
            hero={money(result.annualRevenueCapacity)}
            heroLabel="revenue the team can support"
            heroHint={`${result.totalBillableHours.toLocaleString('en-ZA')} billable hours per year`}
            footer={<CopyResult text={`Capacity: ${result.totalBillableHours} billable hours/year, ${money(result.annualRevenueCapacity)} at ${money(rate.value)}/hr`} />}
          >
            <ResultRow label="Billable hours per year" value={result.totalBillableHours.toLocaleString('en-ZA')} />
            <ResultRow label="Billable hours per month" value={result.monthlyBillableHours.toLocaleString('en-ZA')} />
            <ResultRow label="Monthly revenue capacity" value={money(result.monthlyRevenueCapacity)} />
            <ResultRow label="Annual revenue capacity" value={money(result.annualRevenueCapacity)} emphasis />
          </ResultPanel>
        }
        notes={
          <HowItWorks>
            <p>Billable hours = headcount x hours per week x weeks per year x utilisation. Revenue capacity is that figure multiplied by the average rate.</p>
            <p>Two levers move this number more than hiring: raising utilisation (less non-billable admin) and raising the blended rate. Adding a person at 60% utilisation can be worth less than lifting the existing team from 65% to 75%.</p>
            <p>This is gross capacity, before the cost of delivery. Pair it with the break-even and margin tools to see what the capacity is actually worth.</p>
          </HowItWorks>
        }
      />
    </ToolPage>
  );
}

/* ---------------------------------------------------------------------
   TOOLS INDEX
   --------------------------------------------------------------------- */
const TOOL_CARDS = [
  { path: '/tools/vat-calculator', label: 'VAT calculator', icon: Percent, desc: 'Add or remove 15% VAT in either direction.' },
  { path: '/tools/invoice-total-calculator', label: 'Invoice total', icon: Receipt, desc: 'Line items, discounts and tax in one total.' },
  { path: '/tools/hourly-rate-calculator', label: 'Hourly rate', icon: Clock, desc: 'The rate you need for the income you want.' },
  { path: '/tools/profit-margin-calculator', label: 'Margin & markup', icon: Percent, desc: 'Convert between margin, markup and price.' },
  { path: '/tools/break-even-calculator', label: 'Break-even', icon: TrendingUp, desc: 'How many sales cover your fixed costs.' },
  { path: '/tools/paye-calculator', label: 'PAYE payroll', icon: Wallet, desc: 'Take-home pay and true cost to the employer.' },
  { path: '/tools/loan-calculator', label: 'Loan repayment', icon: Landmark, desc: 'Monthly repayments and total interest.' },
  { path: '/tools/cash-runway-calculator', label: 'Cash runway', icon: Gauge, desc: 'Months of operating cash you have left.' },
  { path: '/tools/quote-conversion-calculator', label: 'Quote & deposit', icon: Coins, desc: 'Deposits, retention and balance due.' },
  { path: '/tools/late-payment-risk', label: 'Payment risk', icon: ShieldAlert, desc: 'How likely this invoice is to be paid late.' },
  { path: '/tools/capacity-planner', label: 'Capacity planner', icon: Users, desc: 'Revenue your team can actually deliver.' },
];

export function ToolsIndex({ onNavigate, onOpenApp }: { onNavigate: (path: string) => void; onOpenApp: () => void }) {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8 py-10 sm:py-14">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/70 bg-indigo-50/80 px-3 py-1">
          <Calculator className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-indigo-700">Eleven free tools</span>
        </div>
        <h1 className="mt-4 text-[clamp(1.8rem,4.2vw,2.5rem)] font-bold tracking-tight text-slate-900 leading-tight">
          Business calculators that match the invoice
        </h1>
        <p className="mt-3 text-[14.5px] text-slate-600 leading-relaxed">
          Every number here is produced by the same engine that totals a real invoice, so a figure you
          quote to a client is the figure the invoice will produce. No sign-up, no email, no limits.
        </p>
      </div>

      <div className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {TOOL_CARDS.map((tool) => (
          <button
            key={tool.path}
            onClick={() => onNavigate(tool.path)}
            className="group text-left rounded-2xl border border-slate-200/80 bg-white p-4 hover:border-indigo-300 hover:shadow-[0_18px_40px_-32px_rgba(44, 64, 207,0.6)] hover:-translate-y-0.5 transition-all"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-50 to-cyan-50 border border-indigo-100 flex items-center justify-center">
                <tool.icon className="w-4 h-4 text-indigo-600" />
              </span>
              <span className="text-[13.5px] font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors">{tool.label}</span>
              <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-indigo-500 ml-auto transition-colors" />
            </div>
            <p className="mt-2 text-[12px] text-slate-500 leading-relaxed">{tool.desc}</p>
          </button>
        ))}
      </div>

      <div className="mt-10 rounded-2xl border border-slate-200/80 bg-white p-6">
        <div className="flex items-start gap-3">
          <Sparkles className="w-5 h-5 text-indigo-500 flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-[15px] font-semibold text-slate-900">Which tools come with which plan?</h2>
            <p className="mt-1.5 text-[13px] text-slate-600 leading-relaxed">
              The VAT and invoice total calculators are free forever. The planning tools - PAYE, margin,
              break-even, loan, runway, capacity and payment risk - are included from the Starter plan
              (R79/month) upward, inside the workspace. The public versions on this page stay free.
            </p>
            <button
              onClick={onOpenApp}
              className="mt-3 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg hover:-translate-y-0.5 transition-all"
            >
              Open the console <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Map a tools path to its component. */
export function renderTool(path: string, onOpenApp: () => void) {
  switch (path) {
    case '/tools/vat-calculator': return <VatCalculator onOpenApp={onOpenApp} />;
    case '/tools/invoice-total-calculator': return <InvoiceTotalCalculator onOpenApp={onOpenApp} />;
    case '/tools/hourly-rate-calculator': return <HourlyRateCalculator onOpenApp={onOpenApp} />;
    case '/tools/profit-margin-calculator': return <MarginCalculator onOpenApp={onOpenApp} />;
    case '/tools/break-even-calculator': return <BreakEvenCalculator onOpenApp={onOpenApp} />;
    case '/tools/paye-calculator': return <PayeCalculator onOpenApp={onOpenApp} />;
    case '/tools/loan-calculator': return <LoanCalculator onOpenApp={onOpenApp} />;
    case '/tools/cash-runway-calculator': return <RunwayCalculator onOpenApp={onOpenApp} />;
    case '/tools/quote-conversion-calculator': return <QuoteCalculator onOpenApp={onOpenApp} />;
    case '/tools/late-payment-risk': return <RiskCalculator onOpenApp={onOpenApp} />;
    case '/tools/capacity-planner': return <CapacityCalculator onOpenApp={onOpenApp} />;
    default: return null;
  }
}

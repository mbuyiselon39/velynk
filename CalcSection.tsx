import { useMemo, useState } from 'react';
import {
  Percent, Receipt, Clock, TrendingUp, Gauge, Wallet, Landmark, Users,
  ShieldAlert, Layers, ChevronRight, Lock, ArrowUpRight,
} from 'lucide-react';
import {
  vatBreakdown, hourlyRate, breakEven, calculatePayroll, loanRepayment,
  cashRunway, capacityPlan, paymentRisk, round2,
} from './finance';
import type { SubscriptionTier, PlanCapabilities } from './plans';
import { hasCapability } from './plans';

/* =====================================================================
   VELYNK · IN-APP CALCULATOR SUITE
   ---------------------------------------------------------------------
   The same engine as the public tools, but pre-filled from the user's own
   data and gated per plan:
     - VAT and invoice totals: every tier
     - PAYE, margin, break-even, loan, runway, capacity: Starter upward
     - Payment risk and capacity planning: Pro upward
   Gating reads the capability flags in plans.ts, so the pricing page and
   this screen can never disagree.
   ===================================================================== */

const PLAN_LABELS: Record<string, string> = {
  free: 'the Starter Pack',
  growth: 'Starter',
  pro: 'Pro',
  enterprise: 'Enterprise',
};

// The in-app suite formats in the workspace currency, not a hardcoded Rand.
// `money` is created per render so a currency change in Settings is reflected
// immediately, without a reload.
import { formatMoney, currencySymbol, readStoredCurrency } from './currencies';

type ToolKey = 'vat' | 'rate' | 'paye' | 'breakeven' | 'loan' | 'runway' | 'capacity' | 'risk';

const TOOLS: { key: ToolKey; label: string; icon: any; cap?: keyof PlanCapabilities; blurb: string }[] = [
  { key: 'vat', label: 'VAT', icon: Percent, blurb: 'Add or extract VAT from any amount' },
  { key: 'rate', label: 'Hourly rate', icon: Clock, cap: 'cashFlowForecasts', blurb: 'The rate you need to hit your income target' },
  { key: 'paye', label: 'PAYE & UIF', icon: Wallet, cap: 'payroll', blurb: 'Take-home pay and cost to employer' },
  { key: 'breakeven', label: 'Break-even', icon: TrendingUp, cap: 'profitLossReports', blurb: 'Units needed to cover fixed costs' },
  { key: 'loan', label: 'Loan', icon: Landmark, cap: 'profitLossReports', blurb: 'Repayments and total interest' },
  { key: 'runway', label: 'Runway', icon: Gauge, cap: 'cashFlowForecasts', blurb: 'Months of cash you have left' },
  { key: 'capacity', label: 'Capacity', icon: Users, cap: 'advancedCalculators', blurb: 'Revenue your team can deliver' },
  { key: 'risk', label: 'Payment risk', icon: ShieldAlert, cap: 'advancedCalculators', blurb: 'How likely an invoice is to be paid late' },
];

/** Small labelled input used inside the in-app calculators. */
function Field({ label, value, onChange, prefix, suffix, hint }: {
  label: string; value: string; onChange: (v: string) => void;
  prefix?: string; suffix?: string; hint?: string;
}) {
  return (
    <div>
      <label className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500 mb-1">{label}</label>
      <div className="relative flex items-center">
        {prefix && <span className="absolute left-3 text-[12.5px] text-slate-400">{prefix}</span>}
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full rounded-lg border border-slate-200 bg-white py-2 text-[13px] font-medium tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-300 ${prefix ? 'pl-7' : 'pl-3'} ${suffix ? 'pr-10' : 'pr-3'}`}
        />
        {suffix && <span className="absolute right-3 text-[10.5px] font-semibold text-slate-400">{suffix}</span>}
      </div>
      {hint && <p className="mt-1 text-[10.5px] text-slate-400">{hint}</p>}
    </div>
  );
}

function Out({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 py-1.5 ${strong ? 'border-t border-slate-200 mt-1 pt-2.5' : ''}`}>
      <span className={`text-[12px] ${strong ? 'font-semibold text-slate-900' : 'text-slate-500'}`}>{label}</span>
      <span className={`tabular-nums ${strong ? 'text-[15px] font-bold text-slate-900' : 'text-[12.5px] font-semibold text-slate-800'}`}>{value}</span>
    </div>
  );
}

export default function CalcSection({
  tier,
  currencyCode,
  revenue,
  expenses,
  employeeCount,
  onUpgrade,
}: {
  tier: SubscriptionTier;
  currencyCode?: string;
  revenue?: number;
  expenses?: number;
  employeeCount?: number;
  onUpgrade: () => void;
}) {
  const [active, setActive] = useState<ToolKey>('vat');

  // Bound to the user's currency so every figure in the suite agrees with the
  // invoices it was pre-filled from. Falls back to the visitor's stored choice,
  // then the registry default, if no currency prop was passed.
  const activeCurrency = currencyCode || readStoredCurrency();
  const money = (n: number) => formatMoney(n, activeCurrency);
  const symbol = currencySymbol(activeCurrency);

  // Header context: how much of the suite this plan opens up.
  const available = TOOLS.filter((t) => !t.cap || hasCapability(tier, t.cap)).length;
  const planName = PLAN_LABELS[tier] || 'your plan';

  // VAT
  const [vatAmount, setVatAmount] = useState('1000');
  const [vatRate, setVatRate] = useState('15');
  const [vatInclusive, setVatInclusive] = useState(false);

  // Hourly rate
  const [targetIncome, setTargetIncome] = useState('600000');
  const [overheads, setOverheads] = useState('60000');
  const [utilisation, setUtilisation] = useState('70');

  // PAYE
  const [grossSalary, setGrossSalary] = useState('30000');

  // Break-even
  const [fixedCosts, setFixedCosts] = useState('50000');
  const [unitPrice, setUnitPrice] = useState('500');
  const [unitVarCost, setUnitVarCost] = useState('300');

  // Loan
  const [loanAmount, setLoanAmount] = useState('250000');
  const [loanRate, setLoanRate] = useState('12.5');
  const [loanMonths, setLoanMonths] = useState('36');

  // Runway (pre-filled from the user's own books where available)
  const [cashOnHand, setCashOnHand] = useState('300000');
  const monthlyIn = useMemo(() => String(Math.round((revenue ?? 0) / 12) || 50000), [revenue]);
  const monthlyOut = useMemo(() => String(Math.round((expenses ?? 0) / 12) || 90000), [expenses]);

  // Capacity
  const [headcount, setHeadcount] = useState(String(employeeCount || 5));
  const [rate, setRate] = useState('650');

  // Risk
  const [riskAmount, setRiskAmount] = useState('15000');
  const [riskDays, setRiskDays] = useState('30');
  const [riskLateCount, setRiskLateCount] = useState('2');

  const num = (v: string) => {
    const parsed = Number(v.replace(/[^0-9.-]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const activeTool = TOOLS.find((t) => t.key === active)!;
  const locked = activeTool.cap ? !hasCapability(tier, activeTool.cap) : false;

  const body = () => {
    if (locked) {
      return (
        <div className="flex flex-col items-center justify-center py-10 px-4 text-center">
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center mb-3">
            <Lock className="w-5 h-5 text-amber-600" />
          </div>
          <p className="text-[13.5px] font-semibold text-slate-900">{activeTool.label} is not on your plan</p>
          <p className="text-[12px] text-slate-500 mt-1 max-w-xs">
            {activeTool.cap === 'advancedCalculators'
              ? 'Scenario planning and capacity modelling are part of Pro and Enterprise.'
              : 'This calculator is included from the Starter plan upward.'}
          </p>
          <button
            onClick={onUpgrade}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-[12.5px] font-semibold text-white shadow-md"
          >
            View plans <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    switch (active) {
      case 'vat': {
        const r = vatBreakdown(num(vatAmount), num(vatRate), vatInclusive ? 'inclusive' : 'exclusive');
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Amount" prefix="R" value={vatAmount} onChange={setVatAmount} />
              <Field label="VAT rate" suffix="%" value={vatRate} onChange={setVatRate} />
              <div className="inline-flex p-1 rounded-lg bg-slate-100">
                {[{ v: false, l: 'Excluding VAT' }, { v: true, l: 'Including VAT' }].map((opt) => (
                  <button
                    key={String(opt.v)}
                    onClick={() => setVatInclusive(opt.v)}
                    className={`px-3 py-1.5 rounded-md text-[11.5px] font-semibold transition-all ${vatInclusive === opt.v ? 'bg-white text-indigo-700 shadow-sm' : 'text-slate-500'}`}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <Out label="Net" value={money(r.net)} />
              <Out label={`VAT ${r.rate}%`} value={money(r.vat)} />
              <Out label="Gross" value={money(r.gross)} strong />
            </div>
          </div>
        );
      }
      case 'rate': {
        const r = hourlyRate({
          targetAnnualIncome: num(targetIncome),
          annualOverheads: num(overheads),
          billableUtilisationPct: num(utilisation),
        });
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Annual income target" prefix="R" value={targetIncome} onChange={setTargetIncome} />
              <Field label="Annual overheads" prefix="R" value={overheads} onChange={setOverheads} />
              <Field label="Billable utilisation" suffix="%" value={utilisation} onChange={setUtilisation} hint="60-75% is typical" />
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <Out label="Billable hours / year" value={r.billableHoursPerYear.toLocaleString('en-ZA')} />
              <Out label="Required revenue" value={money(r.requiredRevenue)} />
              <Out label="Day rate" value={money(r.dayRate)} />
              <Out label="Hourly rate" value={money(r.hourlyRate)} strong />
            </div>
          </div>
        );
      }
      case 'paye': {
        const r = calculatePayroll({ monthlyGross: num(grossSalary) });
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Monthly gross salary" prefix="R" value={grossSalary} onChange={setGrossSalary} />
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Uses the SARS annual brackets, UIF at 1% each side and SDL above the R500k payroll exemption.
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <Out label="PAYE" value={money(r.paye.monthlyTax)} />
              <Out label="UIF (employee)" value={money(r.uifEmployee)} />
              <Out label="Net pay" value={money(r.monthlyNet)} />
              <Out label="Cost to employer" value={money(r.monthlyCostToEmployer)} strong />
            </div>
          </div>
        );
      }
      case 'breakeven': {
        const r = breakEven(num(fixedCosts), num(unitPrice), num(unitVarCost));
        const impossible = r.contributionPerUnit <= 0;
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Fixed costs" prefix="R" value={fixedCosts} onChange={setFixedCosts} />
              <Field label="Price per unit" prefix="R" value={unitPrice} onChange={setUnitPrice} />
              <Field label="Variable cost / unit" prefix="R" value={unitVarCost} onChange={setUnitVarCost} />
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <Out label="Contribution / unit" value={money(r.contributionPerUnit)} />
              <Out label="Margin" value={`${r.contributionMarginPct}%`} />
              <Out label="Break-even units" value={impossible ? 'Never' : r.breakEvenUnits.toLocaleString('en-ZA')} />
              <Out label="Break-even revenue" value={impossible ? '-' : money(r.breakEvenRevenue)} strong />
            </div>
          </div>
        );
      }
      case 'loan': {
        const r = loanRepayment(num(loanAmount), num(loanRate), num(loanMonths));
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Loan amount" prefix="R" value={loanAmount} onChange={setLoanAmount} />
              <Field label="Annual rate" suffix="%" value={loanRate} onChange={setLoanRate} />
              <Field label="Term" suffix="months" value={loanMonths} onChange={setLoanMonths} />
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <Out label="Monthly repayment" value={money(r.monthlyPayment)} />
              <Out label="Total repaid" value={money(r.totalPaid)} />
              <Out label="Total interest" value={money(r.totalInterest)} strong />
            </div>
          </div>
        );
      }
      case 'runway': {
        const r = cashRunway(num(cashOnHand), Number(monthlyIn), Number(monthlyOut));
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Cash on hand" prefix="R" value={cashOnHand} onChange={setCashOnHand} />
              <Field label="Monthly income" prefix="R" value={monthlyIn} onChange={() => {}} hint="From your paid invoices" />
              <Field label="Monthly costs" prefix="R" value={monthlyOut} onChange={() => {}} hint="From your expense records" />
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <Out label="Net monthly burn" value={money(Math.abs(r.monthlyBurn))} />
              <Out label="Runway" value={r.isProfitable ? 'Cash positive' : `${r.runwayMonths} months`} strong />
              <p className="text-[10.5px] text-slate-400 mt-2">
                Plan against 60-70% of this figure: one late-paying client can shorten it sharply.
              </p>
            </div>
          </div>
        );
      }
      case 'capacity': {
        const r = capacityPlan({
          headcount: num(headcount),
          hoursPerWeek: 40,
          billableUtilisationPct: 70,
          hourlyRate: num(rate),
          weeksPerYear: 46,
        });
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Headcount" value={headcount} onChange={setHeadcount} />
              <Field label="Average billable rate" prefix="R" value={rate} onChange={setRate} suffix="/hr" />
              <p className="text-[11px] text-slate-400">Assumes 40h weeks, 46 weeks a year, 70% billable.</p>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <Out label="Billable hours / year" value={r.totalBillableHours.toLocaleString('en-ZA')} />
              <Out label="Monthly capacity" value={money(r.monthlyRevenueCapacity)} />
              <Out label="Annual capacity" value={money(r.annualRevenueCapacity)} strong />
            </div>
          </div>
        );
      }
      case 'risk': {
        const r = paymentRisk({ amount: num(riskAmount), daysOverdue: num(riskDays), priorLateCount: num(riskLateCount) });
        const color = r.band === 'low' ? 'text-emerald-600' : r.band === 'medium' ? 'text-amber-600' : 'text-rose-600';
        return (
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-3">
              <Field label="Invoice amount" prefix="R" value={riskAmount} onChange={setRiskAmount} />
              <Field label="Days overdue" value={riskDays} onChange={setRiskDays} />
              <Field label="Previous late payments" value={riskLateCount} onChange={setRiskLateCount} />
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div className="flex items-baseline justify-between">
                <span className="text-[12px] text-slate-500">Risk score</span>
                <span className={`text-2xl font-bold tabular-nums ${color}`}>{r.score}</span>
              </div>
              <p className={`text-[11.5px] font-semibold ${color} mb-2`}>{r.label}</p>
              <ul className="space-y-1">
                {r.reasons.slice(0, 3).map((reason) => (
                  <li key={reason} className="text-[10.5px] text-slate-500 flex gap-1.5">
                    <span className="text-slate-300">-</span>{reason}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        );
      }
      default: return null;
    }
  };

  return (
    <div className="space-y-4 animate-fadeIn">
      <div className="flex items-end justify-between gap-4 flex-wrap pb-1">
        <div className="min-w-0">
          <p className="kicker text-[9.5px] text-indigo-600 mb-1.5 flex items-center gap-1.5">
            <span className="w-1 h-1 rounded-full bg-current" />
            Planning tools
          </p>
          <h2 className="text-[22px] sm:text-2xl font-bold tracking-[-0.02em] text-slate-900 leading-tight">Calculators</h2>
          <p className="text-[13px] text-slate-500 mt-1.5 leading-snug">
            {available} of {TOOLS.length} available on {planName} · the same engine that totals your invoices
          </p>
        </div>
        <a
          href="/tools"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-[12.5px] font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors inline-flex items-center gap-2"
        >
          All free tools <ArrowUpRight className="w-3.5 h-3.5" />
        </a>
      </div>

      <div className="grid lg:grid-cols-[200px_1fr] gap-4">
        {/* Tool picker */}
        <div className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-1 lg:pb-0">
          {TOOLS.map((tool) => {
            const isLocked = tool.cap ? !hasCapability(tier, tool.cap) : false;
            const isActive = active === tool.key;
            return (
              <button
                key={tool.key}
                onClick={() => setActive(tool.key)}
                className={`rail-item flex-shrink-0 flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[12.5px] font-medium whitespace-nowrap lg:whitespace-normal text-left ${
                  isActive ? 'is-active' : 'text-slate-600'
                }`}
              >
                <tool.icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-indigo-500' : 'text-slate-400'}`} />
                <span className="flex-1">{tool.label}</span>
                {isLocked && <Lock className="w-3 h-3 text-slate-300 flex-shrink-0" />}
                {!isLocked && <ChevronRight className={`w-3 h-3 flex-shrink-0 hidden lg:block ${isActive ? 'text-indigo-400' : 'text-transparent'}`} />}
              </button>
            );
          })}
        </div>

        {/* Active tool */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-[0_18px_44px_-40px_rgba(15,23,42,0.6)]">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-50 to-cyan-50 border border-indigo-100 flex items-center justify-center">
                <activeTool.icon className="w-4 h-4 text-indigo-600" />
              </span>
              <div>
                <p className="text-[13.5px] font-semibold text-slate-900 leading-tight">{activeTool.label}</p>
                <p className="text-[11px] text-slate-400">{activeTool.blurb}</p>
              </div>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400 bg-slate-100 rounded-full px-2 py-0.5">
              {currencyCode}
            </span>
          </div>
          {body()}
        </div>
      </div>
    </div>
  );
}

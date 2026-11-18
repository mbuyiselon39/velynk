import { useId, useMemo, useState, type ReactNode } from 'react';
import { Info, TrendingUp, TrendingDown, Minus, Lock, ArrowRight, Copy, Check } from 'lucide-react';

/* =====================================================================
   VELYNK · CALCULATOR UI KIT
   ---------------------------------------------------------------------
   Shared primitives so all eleven public tools behave the same way:
   - consistent numeric input with live recalculation
   - results rendered as labelled rows, never raw floats
   - a visible "how this is calculated" note per tool
   - accessible labels, no placeholder-as-label
   - a single upgrade nudge component for gated tools
   ===================================================================== */

/** Numeric input with a label, unit suffix and optional helper text. */
export function NumberField({
  label,
  value,
  onChange,
  suffix,
  prefix,
  hint,
  min,
  max,
  step = 1,
  placeholder,
}: {
  label: string;
  value: number | string;
  onChange: (v: string) => void;
  suffix?: string;
  prefix?: string;
  hint?: string;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 mb-1.5">
        {label}
      </label>
      <div className="relative flex items-center">
        {prefix && (
          <span className="absolute left-3.5 text-sm text-slate-400 pointer-events-none select-none">{prefix}</span>
        )}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          value={value}
          min={min}
          max={max}
          step={step}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value)}
          className={`w-full rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-medium text-slate-900
                      tabular-nums shadow-[inset_0_1px_2px_rgba(15,23,42,0.03)]
                      focus:outline-none focus:ring-2 focus:ring-indigo-500/25 focus:border-indigo-300 transition-all
                      ${prefix ? 'pl-8' : 'pl-3.5'} ${suffix ? 'pr-12' : 'pr-3.5'}`}
        />
        {suffix && (
          <span className="absolute right-3.5 text-[11px] font-semibold text-slate-400 pointer-events-none select-none">
            {suffix}
          </span>
        )}
      </div>
      {hint && <p className="mt-1 text-[11px] text-slate-400 leading-snug">{hint}</p>}
    </div>
  );
}

/** Segmented control for small mutually exclusive choices. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
}) {
  const id = useId();
  return (
    <div>
      <span id={id} className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500 mb-1.5">
        {label}
      </span>
      <div role="group" aria-labelledby={id} className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/70">
        {options.map((opt) => {
          const active = opt.value === value;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={active}
              onClick={() => onChange(opt.value)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                active
                  ? 'bg-white text-indigo-700 shadow-[0_2px_8px_rgba(15,23,42,0.10)] ring-1 ring-slate-900/5'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** A single labelled figure in the results panel. */
export function ResultRow({
  label,
  value,
  hint,
  emphasis = false,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  hint?: string;
  emphasis?: boolean;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent';
}) {
  const tones = {
    neutral: 'text-slate-900',
    positive: 'text-emerald-600',
    negative: 'text-rose-600',
    accent: 'text-indigo-600',
  } as const;

  return (
    <div className={`flex items-start justify-between gap-4 py-2.5 ${emphasis ? 'border-t border-slate-200/80 pt-3.5 mt-1' : ''}`}>
      <div className="min-w-0">
        <p className={`text-[13px] ${emphasis ? 'font-semibold text-slate-900' : 'text-slate-600'}`}>{label}</p>
        {hint && <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{hint}</p>}
      </div>
      <p className={`text-sm tabular-nums whitespace-nowrap ${emphasis ? 'text-lg font-bold' : 'font-semibold'} ${tones[tone]}`}>
        {value}
      </p>
    </div>
  );
}

/** The panel that holds results, with an optional hero figure at the top. */
export function ResultPanel({
  title = 'Result',
  hero,
  heroLabel,
  heroHint,
  children,
  footer,
}: {
  title?: string;
  hero?: string;
  heroLabel?: string;
  heroHint?: string;
  children?: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative rounded-2xl border border-slate-200/80 bg-white shadow-[0_20px_50px_-40px_rgba(15,23,42,0.65)] overflow-hidden">
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-indigo-400/60 to-transparent" aria-hidden="true" />
      <div className="px-5 sm:px-6 pt-5 pb-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-400">{title}</p>
        {hero !== undefined && (
          <div className="mt-2" aria-live="polite">
            <p className="text-3xl sm:text-[2.1rem] font-bold tracking-tight text-slate-900 tabular-nums leading-none break-words">
              {hero}
            </p>
            {heroLabel && <p className="text-[12px] text-slate-500 mt-1.5 font-medium">{heroLabel}</p>}
            {heroHint && <p className="text-[11px] text-slate-400 mt-1">{heroHint}</p>}
          </div>
        )}
      </div>
      {children && <div className="px-5 sm:px-6 pb-5 divide-y divide-slate-100">{children}</div>}
      {footer && <div className="px-5 sm:px-6 py-3.5 bg-slate-50/80 border-t border-slate-100">{footer}</div>}
    </div>
  );
}

/** "How this is calculated" disclosure, required reading for every tool. */
export function HowItWorks({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-4 py-3 text-left text-[12.5px] font-semibold text-slate-700 hover:bg-slate-100/70 transition-colors"
      >
        <Info className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
        How this is calculated
        <span className={`ml-auto transition-transform ${open ? 'rotate-90' : ''}`}>
          <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
        </span>
      </button>
      {open && (
        <div className="px-4 pb-4 -mt-1 text-[12.5px] text-slate-600 leading-relaxed space-y-2">
          {children}
        </div>
      )}
    </div>
  );
}

/** Delta indicator for scenario comparisons. */
export function Delta({ value, suffix = '%' }: { value: number; suffix?: string }) {
  const positive = value > 0;
  const neutral = Math.abs(value) < 0.005;
  const Icon = neutral ? Minus : positive ? TrendingUp : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${neutral ? 'text-slate-400' : positive ? 'text-emerald-600' : 'text-rose-600'}`}>
      <Icon className="w-3 h-3" />
      {positive ? '+' : ''}{value.toFixed(2)}{suffix}
    </span>
  );
}

/** Consistent upgrade nudge used by gated tools. */
export function UpgradeNote({ message, onUpgrade }: { message: string; onUpgrade?: () => void }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-4 py-3">
      <Lock className="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5" />
      <div className="min-w-0">
        <p className="text-[12.5px] text-amber-900 leading-relaxed">{message}</p>
        {onUpgrade && (
          <button onClick={onUpgrade} className="mt-1.5 text-[12px] font-semibold text-amber-800 underline hover:text-amber-950">
            See plans
          </button>
        )}
      </div>
    </div>
  );
}

/** Copy-to-clipboard button for sharing a result. */
export function CopyResult({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          // Clipboard access can be blocked; failing silently is correct here.
        }
      }}
      className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied' : 'Copy summary'}
    </button>
  );
}

/** Two-column calculator shell: inputs on the left, results on the right. */
export function CalculatorShell({ inputs, results, notes }: { inputs: ReactNode; results: ReactNode; notes?: ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] gap-5 items-start">
      <div className="space-y-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-[0_18px_44px_-40px_rgba(15,23,42,0.6)]">
          <div className="space-y-4">{inputs}</div>
        </div>
        {notes}
      </div>
      <div className="space-y-4 lg:sticky lg:top-24">{results}</div>
    </div>
  );
}

/** Live-updating state hook that keeps raw input strings but exposes numbers. */
export function useNumberState(initial: number | string) {
  const [raw, setRaw] = useState<string>(String(initial));
  const value = useMemo(() => {
    const parsed = Number(String(raw).replace(/[^0-9.-]/g, ''));
    return Number.isFinite(parsed) ? parsed : 0;
  }, [raw]);
  return { raw, setRaw, value } as const;
}

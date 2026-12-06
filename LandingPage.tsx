import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Sparkles, Zap, ShieldCheck, FileText, Camera,
  TrendingUp, Wallet, Package, Users, Check, ChevronRight, Activity, Cpu,
  Gauge, Layers, Rocket, Lock, Globe, Star, Terminal, Menu, X,
  MessageCircle, FileSpreadsheet, Landmark,
} from 'lucide-react';
import { PLANS, PLAN_ORDER } from './plans';

/* =====================================================================
   VELYNK · LANDING SURFACE
   ---------------------------------------------------------------------
   A single dark, high-density "operating system" landing page.
   Design intent:
   - Deep-space canvas + cobalt signal colour, on an instrument grid, so the
     page reads as a console rather than as a brochure.
   - Show the product, don't describe it: a live command-deck mock sits
     inside the hero instead of a static tagline billboard.
   - Motion is scroll-triggered and restrained (reveal / spotlight /
     ticker) so the page feels alive without hurting readability.
   - Everything is keyboard reachable and respects reduced-motion.
   ===================================================================== */

interface LandingPageProps {
  onEnter: () => void;
  onEnterInvoices: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
  /** Navigate to a public marketing/tool page by path. */
  onNavigate: (path: string) => void;
}

/* ---------- reveal-on-scroll ---------- */
function useReveal(rootRef: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('.vl-reveal'));
    if (!nodes.length) return;

    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-in'));
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            io.unobserve(entry.target);
          }
        });
      },
      { root: root || null, rootMargin: '0px 0px -12% 0px', threshold: 0.12 }
    );

    nodes.forEach((n) => io.observe(n));

    // Failsafe: if the observer never reports (unsupported nested scroll
    // container, headless render, etc.) never leave content invisible.
    const failsafe = window.setTimeout(() => {
      nodes.forEach((n) => {
        if (!n.classList.contains('is-in')) n.classList.add('is-in');
      });
    }, 3200);

    return () => {
      window.clearTimeout(failsafe);
      io.disconnect();
    };
  }, [rootRef]);
}

/* ---------- pointer spotlight for cards ---------- */
function spotlightFromEvent(e: React.MouseEvent<HTMLElement>) {
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
  el.style.setProperty('--my', `${e.clientY - rect.top}px`);
}

/* ---------- animated hero sparkline ---------- */
function HeroSparkline({ id = 'a' }: { id?: string }) {
  const stroke = `vlStroke-${id}`;
  const fill = `vlFill-${id}`;
  return (
    <svg viewBox="0 0 320 96" className="w-full h-full" fill="none" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={stroke} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#3f8fe8" />
          <stop offset="52%" stopColor="#6d80fa" />
          <stop offset="100%" stopColor="#56b8fc" />
        </linearGradient>
        <linearGradient id={fill} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3f8fe8" stopOpacity="0.32" />
          <stop offset="100%" stopColor="#3f8fe8" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[24, 48, 72].map((y) => (
        <line key={y} x1="0" y1={y} x2="320" y2={y} stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
      ))}
      <path
        d="M0 78 L38 66 L70 72 L104 50 L136 58 L170 36 L204 44 L238 24 L272 30 L306 12 L320 8 L320 96 L0 96 Z"
        fill={`url(#${fill})`}
      />
      <path
        className="vl-draw"
        d="M0 78 L38 66 L70 72 L104 50 L136 58 L170 36 L204 44 L238 24 L272 30 L306 12 L320 8"
        stroke={`url(#${stroke})`}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle r="3.4" fill="#8ed3ff">
        <animateMotion
          dur="3s"
          repeatCount="indefinite"
          path="M0 78 L38 66 L70 72 L104 50 L136 58 L170 36 L204 44 L238 24 L272 30 L306 12 L320 8"
        />
      </circle>
    </svg>
  );
}

/* ---------- live event tape (rotating hero readout) ---------- */
const LIVE_EVENTS = [
  'invoice INV-2041 sent · R 15,390',
  'receipt coded → Travel',
  'payroll scheduled · 5 staff',
  'shift logged · 07:58',
  'cash forecast recalculated',
];

function LiveReadout() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setI((v) => (v + 1) % LIVE_EVENTS.length), 3200);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="mt-6 flex items-center gap-2.5 h-5 overflow-hidden" aria-hidden="true">
      <span className="vl-dot flex-shrink-0" />
      <span className="kicker text-[9px] text-white/30 flex-shrink-0">live</span>
      <div className="relative h-5 flex-1 overflow-hidden">
        {LIVE_EVENTS.map((ev, idx) => (
          <span
            key={ev}
            aria-hidden={idx !== i}
            className="absolute inset-0 whitespace-nowrap font-mono text-[11px] text-cyan-200/70 transition-all [transition-duration:600ms]"
            style={{
              opacity: idx === i ? 1 : 0,
              transform: idx === i ? 'translateY(0)' : 'translateY(0.7em)',
              filter: idx === i ? 'blur(0)' : 'blur(4px)',
            }}
          >
            {ev}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ======================= MAIN ======================= */
export default function LandingPage({ onEnter, onEnterInvoices, onSignIn, onSignUp, onNavigate }: LandingPageProps) {
  const scrollRef = useRef<HTMLElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [stuck, setStuck] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useReveal(scrollRef);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const handle = () => {
      const max = el.scrollHeight - el.clientHeight;
      setProgress(max > 0 ? Math.min(100, (el.scrollTop / max) * 100) : 0);
      setStuck(el.scrollTop > 24);
    };
    el.addEventListener('scroll', handle, { passive: true });
    handle();
    return () => el.removeEventListener('scroll', handle);
  }, []);

  const go = (id: string) => {
    setMenuOpen(false);
    const el = scrollRef.current?.querySelector<HTMLElement>(`#${id}`);
    if (el && scrollRef.current) {
      scrollRef.current.scrollTo({ top: el.offsetTop - 72, behavior: 'smooth' });
    }
  };

  return (
    <main
      ref={scrollRef as any}
      role="main"
      aria-label="Velynk - the operating system for your business"
      className="vl-landing vl-geniai fixed inset-0 z-[999]"
    >
      <div className="vl-progress" style={{ width: `${progress}%` }} aria-hidden="true" />

      {/* ================= NAV ================= */}
      <nav className={`vl-nav ${stuck ? 'is-stuck' : ''}`}>
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => { e.preventDefault(); scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="flex items-center gap-2.5 group"
          >
            <span className="relative flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-300 via-indigo-400 to-indigo-600 shadow-[0_10px_30px_-10px_rgba(63, 143, 232,0.8)]">
              <span className="absolute inset-0 rounded-xl blur-md bg-gradient-to-br from-cyan-300 to-indigo-500 opacity-50 group-hover:opacity-80 transition-opacity" />
              <svg viewBox="0 0 24 24" className="relative w-5 h-5" fill="none" stroke="#080a12" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 5l7 14 7-14" />
              </svg>
            </span>
            <span className="vl-display text-[19px] text-white tracking-tight">Velynk</span>
            <span className="hidden sm:inline-flex ml-1 px-1.5 py-0.5 rounded-md border border-white/15 text-[9px] kicker text-white/50">OS&nbsp;1.0</span>
          </a>

          <div className="hidden md:flex items-center gap-7">
            <button className="vl-nav-link" onClick={() => go('deck')}>Platform</button>
            <button className="vl-nav-link" onClick={() => onNavigate('/tools')}>Tools</button>
            <button className="vl-nav-link" onClick={() => onNavigate('/security')}>Security</button>
            <button className="vl-nav-link" onClick={() => onNavigate('/pricing')}>Pricing</button>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={onSignIn} className="hidden sm:inline-flex text-[13px] font-medium text-white/70 hover:text-white px-3 py-2 transition-colors">
              Sign in
            </button>
            <button
              onClick={onEnter}
              className="vl-btn vl-btn-primary text-[13px] px-4 sm:px-5 py-2.5"
            >
              Launch console
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Menu"
              className="md:hidden p-2 rounded-lg border border-white/12 text-white/70 hover:text-white hover:border-white/25 transition-colors"
            >
              {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="md:hidden border-t border-white/10 bg-[#07090f]/95 backdrop-blur-xl px-5 py-4 space-y-1">
            <button onClick={() => { setMenuOpen(false); go('deck'); }} className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors">Platform</button>
            <button onClick={() => { setMenuOpen(false); onNavigate('/tools'); }} className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors">Free tools</button>
            <button onClick={() => { setMenuOpen(false); onNavigate('/security'); }} className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors">Security</button>
            <button onClick={() => { setMenuOpen(false); onNavigate('/pricing'); }} className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors">Pricing</button>
            <button onClick={onSignIn} className="w-full text-left px-3 py-2.5 rounded-lg text-sm text-white/70 hover:text-white hover:bg-white/5 transition-colors">
              Sign in
            </button>
          </div>
        )}
      </nav>

      {/* ================= HERO ================= */}
      <section id="top" className="relative vl-mesh overflow-hidden">
        <div className="absolute inset-0 vl-grid" aria-hidden="true" />
        <div className="vl-floor" aria-hidden="true" />
        <div className="vl-scan" aria-hidden="true" />
        <div className="vl-sweep" aria-hidden="true" />
        <div className="vl-noise" aria-hidden="true" />

        {/* orbits */}
        <div className="absolute left-1/2 top-[-14rem] -translate-x-1/2 pointer-events-none" aria-hidden="true">
          <div className="vl-orbit w-[46rem] h-[46rem] opacity-60" />
          <div className="vl-orbit vl-orbit-spin w-[62rem] h-[62rem] -mt-[54rem] -ml-[8rem] border-dashed opacity-40" />
        </div>

        <div className="relative max-w-7xl mx-auto px-5 sm:px-8 pt-14 sm:pt-20 pb-16 sm:pb-24">
          <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.02fr)] gap-12 lg:gap-8 items-center">

            {/* ---- copy ---- */}
            <div className="max-w-xl">
              <div className="vl-chip">
                <span className="vl-dot" />
                THE BUSINESS FINANCE WORKSPACE
              </div>

              <h1 className="vl-display mt-6 text-white text-[clamp(2.6rem,7vw,4.5rem)]">
                Get paid faster.
                <br />
                Run your business
                <br />
                <span className="vl-signal-text">smarter.</span>
              </h1>

              <LiveReadout />

              <p className="mt-5 text-[15px] sm:text-base leading-relaxed text-white/55 max-w-lg">
                Create polished invoices, collect payments and stay ahead of cash flow.
                Bring clients, expenses, inventory, payroll and reporting into one
                connected workspace built for ambitious businesses.
              </p>

              <div className="mt-8 flex flex-col sm:flex-row gap-3">
                <button onClick={onEnter} className="vl-btn vl-btn-primary px-6 py-3.5 text-[15px]">
                  <Rocket className="w-[18px] h-[18px]" />
                  Get started for free
                </button>
                <button onClick={onEnterInvoices} className="vl-btn vl-btn-ghost px-6 py-3.5 text-[15px]">
                  Create an invoice
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </div>

              <p className="mt-4 kicker text-[10px] text-white/35">
                No card · No install · Works offline ·{' '}
                <button onClick={() => onNavigate('/tools')} className="underline decoration-white/20 hover:decoration-cyan-300/70 hover:text-cyan-200/80 transition-colors">
                  11 free calculators
                </button>
              </p>

              {/* inline proof */}
              <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3">
                {[
                  { k: '34', v: 'currencies' },
                  { k: '11', v: 'free calculators' },
                  { k: '6mo', v: 'cash forecast' },
                ].map((s) => (
                  <div key={s.v} className="flex items-baseline gap-2">
                    <span className="vl-display text-xl text-white">{s.k}</span>
                    <span className="text-[11px] text-white/40">{s.v}</span>
                  </div>
                ))}
                <div className="flex items-center gap-1.5 text-[11px] text-white/40">
                  <span className="flex">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <Star key={i} className="w-3 h-3 text-amber-300/80" fill="currentColor" strokeWidth={0} />
                    ))}
                  </span>
                  Built for SA businesses
                </div>
              </div>
            </div>

            {/* ---- command deck mock ---- */}
            <div className="relative">
              <div className="absolute -inset-6 bg-gradient-to-tr from-cyan-500/22 via-indigo-500/18 to-violet-500/22 blur-3xl rounded-[40px] pointer-events-none" aria-hidden="true" />

              <div className="relative vl-glass vl-hud p-3 sm:p-4 vl-float" style={{ animationDuration: '9s' }}>
                {/* window chrome */}
                <div className="flex items-center justify-between px-1.5 pb-3">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-400/70" />
                    <span className="w-2 h-2 rounded-full bg-amber-400/70" />
                    <span className="w-2 h-2 rounded-full bg-emerald-400/70" />
                  </div>
                  <div className="flex items-center gap-1.5 kicker text-[9px] text-white/35">
                    <Terminal className="w-3 h-3" />
                    velynk · financial overview
                  </div>
                </div>

                <div className="rounded-2xl bg-[#080b14]/85 border border-white/8 p-4 space-y-3">
                  <p className="text-[9px] text-white/35 text-right">Illustrative product preview</p>
                  {/* HUD status rail */}
                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-0.5 border-b border-white/6">
                    <div className="flex items-center gap-1.5 overflow-hidden">
                      {['INV', 'PAY', 'TIME', 'INV\u00b7T'].map((tag, idx) => (
                        <span
                          key={tag}
                          className={`kicker text-[7.5px] px-1.5 py-0.5 rounded border ${idx === 0
                            ? 'text-cyan-200 border-cyan-300/35 bg-cyan-300/10'
                            : 'text-white/30 border-white/10'}`}
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                    <span className="kicker text-[7.5px] text-emerald-300/70 flex items-center gap-1">
                      <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" /> synced
                    </span>
                  </div>

                  {/* top metrics */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Revenue', value: 'R 48,250', tone: 'text-emerald-300', delta: '+12.4%' },
                      { label: 'Pending', value: 'R 9,120', tone: 'text-amber-300', delta: '3 overdue' },
                      { label: 'Forecast', value: 'R 61,800', tone: 'text-cyan-300', delta: 'best case' },
                    ].map((m) => (
                      <div key={m.label} className="rounded-xl bg-white/[0.04] border border-white/8 px-2.5 py-2.5">
                        <p className="kicker text-[8px] text-white/40">{m.label}</p>
                        <p className="vl-display text-[13px] sm:text-[15px] text-white mt-1 leading-tight">{m.value}</p>
                        <p className={`text-[9px] mt-0.5 ${m.tone}`}>{m.delta}</p>
                      </div>
                    ))}
                  </div>

                  {/* chart */}
                  <div className="rounded-xl bg-white/[0.03] border border-white/8 p-3">
                    <div className="flex items-center justify-between mb-1">
                      <p className="text-[11px] text-white/60 font-medium">Cash position · 6 months</p>
                      <span className="kicker text-[8px] text-cyan-300/80 flex items-center gap-1">
                        <Activity className="w-2.5 h-2.5" /> live
                      </span>
                    </div>
                    <div className="h-[86px]"><HeroSparkline /></div>
                  </div>

                  {/* feed */}
                  <div className="space-y-1.5">
                    {[
                      { icon: FileText, text: 'Invoice INV-2041 · paid', meta: 'R 12,400', tone: 'text-emerald-300' },
                      { icon: Camera, text: 'Receipt scanned · Travel', meta: 'auto-coded', tone: 'text-cyan-300' },
                      { icon: Users, text: 'Payroll run · 5 staff', meta: 'scheduled', tone: 'text-violet-300' },
                    ].map((row) => (
                      <div key={row.text} className="flex items-center gap-2.5 rounded-lg bg-white/[0.02] border border-white/6 px-2.5 py-2">
                        <row.icon className="w-3.5 h-3.5 text-white/45 flex-shrink-0" />
                        <span className="text-[11px] text-white/65 flex-1 truncate">{row.text}</span>
                        <span className={`text-[10px] ${row.tone}`}>{row.meta}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* floating HUD chips */}
              <div className="hidden sm:flex absolute -left-5 top-24 vl-glass px-3 py-2 items-center gap-2 vl-float" style={{ animationDelay: '1.2s', animationDuration: '8s' }}>
                <Gauge className="w-3.5 h-3.5 text-cyan-300" />
                <div>
                  <p className="kicker text-[7.5px] text-white/40">runway</p>
                  <p className="text-[11px] text-white font-medium leading-tight">7.2 months</p>
                </div>
              </div>
              <div className="hidden sm:flex absolute -right-4 bottom-16 vl-glass px-3 py-2 items-center gap-2 vl-float" style={{ animationDelay: '2.4s', animationDuration: '7.5s' }}>
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                <div>
                  <p className="kicker text-[7.5px] text-white/40">attention needed · example</p>
                  <p className="text-[11px] text-white font-medium leading-tight">2 flagged</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= TELEMETRY ================= */}
      {/* Six real readouts from the product, set as instrument output. Every
          figure here is something the app actually computes: the reminder
          curve, the ageing buckets, the VAT201 fields, the currency count. */}
      <section className="vl-telemetry" aria-label="Platform telemetry">
        {[
          { label: 'reminder step', value: '6', unit: 'per invoice', hint: '-3d .. +30d' },
          { label: 'ageing buckets', value: '05', unit: 'bands', hint: 'current .. 90+' },
          { label: 'vat201 fields', value: '07', unit: 'mapped', hint: 'field 19 net' },
          { label: 'currencies', value: '34', unit: 'registry', hint: 'ZAR default' },
          { label: 'whatsapp', value: 'R0', unit: 'per send', hint: 'no credits' },
          { label: 'invoice no.', value: '0001', unit: 'gapless', hint: 'SARS s20' },
        ].map((item) => (
          <div key={item.label} className="px-4 sm:px-5 py-3.5">
            <p className="kicker text-[8.5px] text-white/30">{item.label}</p>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className="vl-num text-[15px] text-white leading-none">{item.value}</span>
              <span className="text-[9.5px] text-white/35">{item.unit}</span>
            </p>
            <p className="kicker text-[8px] text-cyan-300/45 mt-1">{item.hint}</p>
          </div>
        ))}
      </section>

      {/* ================= MODULE TICKER ================= */}
      <section className="relative border-y border-white/8 bg-[#06070e]/80 overflow-hidden">
        <div className="vl-fade-x py-3.5">
          <div className="vl-ticker items-center">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex gap-10 items-center pr-10" aria-hidden={dup === 1}>
                {['Invoicing', 'WhatsApp delivery', 'Client statements', 'Ageing 30/60/90', 'Recurring billing', 'Reminder schedule', 'Late fees', 'VAT201 worksheet', 'SARS calendar', 'Credit notes', 'Estimates', 'Payroll', 'GPS attendance', 'Projects & tasks', 'Expenses', 'Receipt AI', 'Inventory', 'P&L reports', 'Cash forecast', '34 currencies', 'Cloud sync'].map((m) => (
                  <span key={m + dup} className="flex items-center gap-2.5 kicker text-[10px] text-white/32 whitespace-nowrap">
                    <span className="w-1 h-1 rounded-full bg-cyan-300/60" />
                    {m}
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= PLATFORM / BENTO ================= */}
      <section id="deck" className="relative vl-mesh py-20 sm:py-28">
        <div className="absolute inset-0 vl-grid opacity-60" aria-hidden="true" />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl vl-reveal">
            <p className="vl-eyebrow">The platform</p>
            <h2 className="vl-display text-white text-[clamp(1.9rem,4.2vw,3rem)] mt-3">
              Not a toolkit.
              <span className="vl-signal-text"> An operating system.</span>
            </h2>
            <p className="mt-4 text-[15px] text-white/50 leading-relaxed">
              Every module reads from the same source of truth. Send an invoice and the
              forecast moves. Log a shift and payroll recalculates. Scan a receipt and
              the P&amp;L updates itself.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-6 gap-4">
            {/* feature: AI invoicing (wide) */}
            <article
              onMouseMove={spotlightFromEvent}
              className="vl-reveal vl-glass vl-glass-hover vl-spotlight md:col-span-4 p-6 sm:p-7 overflow-hidden"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-400/90 to-indigo-500/90 flex items-center justify-center shadow-lg shadow-cyan-500/20">
                  <Sparkles className="w-5 h-5 text-[#080a12]" />
                </div>
                <span className="kicker text-[9px] text-cyan-300/70 border border-cyan-300/20 rounded-full px-2.5 py-1">AI core</span>
              </div>
              <h3 className="vl-display text-white text-xl mt-5">Describe it. It's invoiced.</h3>
              <p className="text-[13.5px] text-white/50 mt-2 leading-relaxed max-w-md">
                Type plain language - “two days design at R4,500 plus travel” - and Velynk
                builds the line items, tax and totals. Then it drafts the follow-up when the
                due date slips.
              </p>
              <div className="mt-5 rounded-xl bg-[#070a12]/80 border border-white/8 px-3.5 py-3 font-mono text-[11px] leading-relaxed">
                <span className="text-cyan-300/70">›</span>{' '}
                <span className="text-white/70 vl-caret">invoice Acme for 3 workshops, 14% VAT</span>
                <div className="mt-1.5 text-emerald-300/80">✓ 3 line items · R 15,390 incl. VAT · due in 14 days</div>
              </div>
            </article>

            {/* feature: forecast (tall-ish) */}
            <article
              onMouseMove={spotlightFromEvent}
              className="vl-reveal vl-glass vl-glass-hover vl-spotlight md:col-span-2 p-6 overflow-hidden"
            >
              <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-400/90 to-teal-500/90 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                <TrendingUp className="w-5 h-5 text-[#080a12]" />
              </div>
              <h3 className="vl-display text-white text-lg mt-5">Six months ahead</h3>
              <p className="text-[13px] text-white/50 mt-2 leading-relaxed">
                Best, likely and worst-case cash curves from your real invoice and expense history.
              </p>
              <div className="mt-4 h-16"><HeroSparkline id="b" /></div>
            </article>

            {/* feature: collections (wide) */}
            <article
              onMouseMove={spotlightFromEvent}
              className="vl-reveal vl-glass vl-glass-hover vl-spotlight md:col-span-6 p-6 sm:p-7 overflow-hidden"
            >
              <div className="flex flex-col lg:flex-row lg:items-center gap-6">
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-4">
                    <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-400/90 to-teal-500/90 flex items-center justify-center shadow-lg shadow-emerald-500/20">
                      <MessageCircle className="w-5 h-5 text-[#080a12]" />
                    </div>
                    <span className="kicker text-[9px] text-emerald-300/70 border border-emerald-300/20 rounded-full px-2.5 py-1">
                      New · Collections
                    </span>
                  </div>
                  <h3 className="vl-display text-white text-xl mt-5">Built to close the gap between sent and paid.</h3>
                  <p className="text-[13.5px] text-white/50 mt-2 leading-relaxed max-w-lg">
                    Send the invoice as a WhatsApp message from your own number, then let a six-step
                    reminder curve chase it. Statements carry the balance forward, ageing sorts what
                    is late into 30/60/90 bands, and the VAT201 arrives with the SARS field numbers
                    already filled in.
                  </p>
                </div>
                <div className="lg:w-[280px] flex-shrink-0 rounded-xl bg-[#070a12]/80 border border-white/8 p-3.5 space-y-2">
                  {[
                    { k: 'WhatsApp', v: 'R0 / send' },
                    { k: 'Reminders', v: '6 per invoice' },
                    { k: 'Ageing', v: '5 buckets' },
                    { k: 'Late fee', v: 'cap 10%' },
                  ].map((row) => (
                    <div key={row.k} className="flex items-center justify-between gap-3">
                      <span className="kicker text-[8.5px] text-white/35">{row.k}</span>
                      <span className="vl-num text-[11px] text-cyan-200/80">{row.v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </article>

            {/* three small */}
            {[
              { icon: Wallet, title: 'Payroll & time', desc: 'GPS-verified attendance flows straight into payslips.', grad: 'from-indigo-400/90 to-violet-500/90' },
              { icon: Camera, title: 'Receipt AI', desc: 'Snap a photo, get a coded expense in seconds.', grad: 'from-amber-300/90 to-orange-500/90' },
              { icon: Package, title: 'Inventory', desc: 'Low-stock alerts before you lose the sale.', grad: 'from-sky-400/90 to-blue-500/90' },
            ].map((f) => (
              <article
                key={f.title}
                onMouseMove={spotlightFromEvent}
                className="vl-reveal vl-glass vl-glass-hover vl-spotlight md:col-span-2 p-6"
              >
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${f.grad} flex items-center justify-center shadow-lg`}>
                  <f.icon className="w-[18px] h-[18px] text-[#080a12]" />
                </div>
                <h3 className="text-white font-semibold text-[15px] mt-4">{f.title}</h3>
                <p className="text-[12.5px] text-white/45 mt-1.5 leading-relaxed">{f.desc}</p>
              </article>
            ))}

            {/* security strip */}
            <article className="vl-reveal vl-glass md:col-span-6 p-6 flex flex-col sm:flex-row sm:items-center gap-5 justify-between">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 rounded-xl bg-white/6 border border-white/10 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-white/70" />
                </div>
                <div>
                  <h3 className="text-white font-semibold text-[15px]">Your ledger, your keys</h3>
                  <p className="text-[12.5px] text-white/45 mt-1">Row-level security on every table. Local-first by default, cloud when you choose it. Never used to train models.</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {['RLS', 'Local-first', 'Export anytime', 'POPIA-aware'].map((t) => (
                  <span key={t} className="kicker text-[9px] text-white/50 border border-white/12 rounded-full px-2.5 py-1">{t}</span>
                ))}
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* ================= MODULES GRID ================= */}
      <section id="modules" className="relative bg-[#080a12] py-20 sm:py-24 border-y border-white/8">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 vl-reveal">
            <div>
              <p className="vl-eyebrow">Every module included</p>
              <h2 className="vl-display text-white text-[clamp(1.8rem,3.8vw,2.6rem)] mt-3">One subscription. Fourteen surfaces.</h2>
            </div>
            <p className="text-[13px] text-white/40 max-w-xs">No bolt-ons and no per-seat surprises. WhatsApp delivery and the SARS deadline calendar are on every plan, including the free one.</p>
          </div>

          <div className="mt-10 grid grid-cols-2 lg:grid-cols-5 gap-px bg-white/8 rounded-2xl overflow-hidden border border-white/8 vl-reveal">
            {[
              { icon: FileText, name: 'Invoicing' },
              { icon: Layers, name: 'Estimates' },
              { icon: MessageCircle, name: 'WhatsApp' },
              { icon: FileSpreadsheet, name: 'Statements' },
              { icon: Landmark, name: 'VAT201' },
              { icon: Wallet, name: 'Payroll' },
              { icon: Users, name: 'Clients' },
              { icon: Globe, name: '34 currencies' },
              { icon: Cpu, name: 'AI drafting' },
              { icon: Camera, name: 'Receipt capture' },
              { icon: Activity, name: 'Time & GPS' },
              { icon: Package, name: 'Inventory' },
              { icon: Gauge, name: 'Forecasting' },
              { icon: ShieldCheck, name: 'Audit & SSO' },
            ].map((m) => (
              <div key={m.name} className="group bg-[#090b14] hover:bg-[#0b0f1a] transition-colors px-4 py-6 flex flex-col items-center justify-center gap-2.5 text-center">
                <m.icon className="w-5 h-5 text-white/35 group-hover:text-cyan-300 transition-colors" />
                <span className="text-[11.5px] text-white/60 group-hover:text-white transition-colors">{m.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FLOW ================= */}
      <section id="flow" className="relative vl-mesh py-20 sm:py-28 overflow-hidden">
        <div className="absolute inset-0 vl-grid opacity-50" aria-hidden="true" />
        <div className="relative max-w-7xl mx-auto px-5 sm:px-8">
          <div className="max-w-2xl vl-reveal">
            <p className="vl-eyebrow">The workflow</p>
            <h2 className="vl-display text-white text-[clamp(1.9rem,4.2vw,3rem)] mt-3">
              From quote to cash in
              <span className="vl-signal-text"> three moves.</span>
            </h2>
          </div>

          <div className="mt-12 grid md:grid-cols-3 gap-4 relative">
            {/* connecting line */}
            <div className="hidden md:block absolute top-[62px] left-[12%] right-[12%] h-px bg-gradient-to-r from-transparent via-cyan-400/40 to-transparent" aria-hidden="true" />
            {[
              { n: '01', icon: Layers, title: 'Quote', desc: 'Draft an estimate in the console or let AI write it. Send a branded PDF link in one click.' },
              { n: '02', icon: Zap, title: 'Deliver', desc: 'Track hours against the project, attach receipts as they happen, watch budget burn live.' },
              { n: '03', icon: TrendingUp, title: 'Collect', desc: 'Convert to invoice, chase automatically, and see the payment land in your forecast.' },
            ].map((step) => (
              <article key={step.n} onMouseMove={spotlightFromEvent} className="vl-reveal vl-glass vl-glass-hover vl-spotlight p-6 relative">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 rounded-xl bg-white/6 border border-white/12 flex items-center justify-center">
                    <step.icon className="w-5 h-5 text-cyan-300" />
                  </div>
                  <span className="vl-display text-3xl text-white/12">{step.n}</span>
                </div>
                <h3 className="vl-display text-white text-lg mt-5">{step.title}</h3>
                <p className="text-[13px] text-white/45 mt-2 leading-relaxed">{step.desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ================= FREE TOOLS ================= */}
      <section className="relative bg-[#080a12] py-16 border-t border-white/8 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 vl-reveal">
            <div>
              <p className="vl-eyebrow">No sign-up required</p>
              <h2 className="vl-display text-white text-[clamp(1.6rem,3.4vw,2.2rem)] mt-3">
                Eleven calculators, <span className="vl-signal-text">free forever.</span>
              </h2>
            </div>
            <button
              onClick={() => onNavigate('/tools')}
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-cyan-300/90 hover:text-cyan-200 transition-colors"
            >
              See all tools <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-8 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 vl-reveal">
            {[
              { label: 'VAT', path: '/tools/vat-calculator' },
              { label: 'Invoice total', path: '/tools/invoice-total-calculator' },
              { label: 'Hourly rate', path: '/tools/hourly-rate-calculator' },
              { label: 'Margin', path: '/tools/profit-margin-calculator' },
              { label: 'Break-even', path: '/tools/break-even-calculator' },
              { label: 'PAYE payroll', path: '/tools/paye-calculator' },
              { label: 'Loan', path: '/tools/loan-calculator' },
              { label: 'Cash runway', path: '/tools/cash-runway-calculator' },
              { label: 'Quote deposit', path: '/tools/quote-conversion-calculator' },
              { label: 'Payment risk', path: '/tools/late-payment-risk' },
              { label: 'Capacity', path: '/tools/capacity-planner' },
              { label: 'All tools', path: '/tools' },
            ].map((tool) => (
              <button
                key={tool.path}
                onClick={() => onNavigate(tool.path)}
                className="group rounded-xl border border-white/10 bg-white/[0.03] px-3 py-3.5 text-left hover:border-cyan-300/40 hover:bg-white/[0.06] transition-all"
              >
                <span className="text-[12px] text-white/65 group-hover:text-white transition-colors">{tool.label}</span>
                <ArrowRight className="w-3 h-3 text-white/20 group-hover:text-cyan-300 mt-1.5 transition-colors" />
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ================= TRUST / WHO IT'S FOR ================= */}
      <section className="relative bg-[#080a12] py-16 border-y border-white/8 overflow-hidden">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-white/8 rounded-2xl overflow-hidden border border-white/8 vl-reveal">
            {[
              { k: '< 5ms', v: 'Late-payment risk scored on every open invoice' },
              { k: '100%', v: 'Row-level security - your rows, your keys' },
              { k: '0', v: 'Spreadsheets required to run the business' },
              { k: '30s', v: 'From landing page to first sent invoice' },
            ].map((s) => (
              <div key={s.v} className="bg-[#090b14] px-5 py-7">
                <p className="vl-display text-2xl sm:text-[1.9rem] vl-signal-text">{s.k}</p>
                <p className="text-[11.5px] text-white/40 mt-2 leading-relaxed">{s.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================= PRICING ================= */}
      <section id="pricing" className="relative bg-[#080a12] py-20 sm:py-28 border-y border-white/8">
        <div className="max-w-7xl mx-auto px-5 sm:px-8">
          <div className="text-center max-w-2xl mx-auto vl-reveal">
            <p className="vl-eyebrow">Pricing</p>
            <h2 className="vl-display text-white text-[clamp(1.9rem,4.2vw,3rem)] mt-3">
              Priced for reality, <span className="vl-signal-text">not enterprise theatre.</span>
            </h2>
            <p className="text-[14px] text-white/45 mt-4">Start free forever. Upgrade when the business does. Cancel in one tap.</p>
          </div>

          <div className="mt-12 grid sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
            {PLAN_ORDER.map((tier, i) => {
              const plan = PLANS[tier];
              const featured = tier === 'growth';
              return (
                <article
                  key={tier}
                  onMouseMove={spotlightFromEvent}
                  className={`vl-reveal vl-spotlight relative flex flex-col p-6 sm:p-7 rounded-[22px] ${
                    featured
                      ? 'bg-gradient-to-b from-[#0d1424] to-[#0c0f19] border border-cyan-400/35 shadow-[0_30px_80px_-40px_rgba(63, 143, 232,0.7)] md:-translate-y-2'
                      : 'vl-glass vl-glass-hover'
                  }`}
                  style={{ transitionDelay: `${i * 60}ms` }}
                >
                  {featured && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 kicker text-[9px] text-[#080a12] bg-gradient-to-r from-cyan-300 via-indigo-300 to-violet-300 px-3 py-1 rounded-full font-semibold">
                      Most chosen
                    </span>
                  )}
                  <div className="flex items-baseline justify-between">
                    <h3 className="vl-display text-white text-lg">{plan.name}</h3>
                    <span className="kicker text-[9px] text-white/35">{plan.emoji}</span>
                  </div>
                  <p className="text-[12px] text-white/40 mt-1 min-h-[32px]">{plan.tagline}</p>

                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="vl-display text-white text-[2.4rem] leading-none">
                      R{plan.priceZAR}
                    </span>
                    <span className="text-[12px] text-white/40">{plan.priceZAR === 0 ? 'forever' : '/month'}</span>
                  </div>

                  <button
                    onClick={plan.priceZAR === 0 ? onSignUp : () => onNavigate('/pricing')}
                    className={`mt-6 w-full py-3 text-[13.5px] ${featured ? 'vl-btn vl-btn-primary' : 'vl-btn vl-btn-ghost'}`}
                  >
                    {plan.priceZAR === 0 ? 'Start free' : `Choose ${plan.name}`}
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <ul className="mt-6 space-y-2.5">
                    {plan.features.slice(0, 6).map((f) => (
                      <li key={f} className="flex items-start gap-2.5 text-[12.5px] text-white/60">
                        <Check className="w-3.5 h-3.5 text-cyan-300 flex-shrink-0 mt-0.5" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </article>
              );
            })}
          </div>

          <p className="text-center text-[11.5px] text-white/30 mt-8 vl-reveal">
            Prices in ZAR · VAT inclusive · Pay via Paystack · Upgrade or downgrade anytime
          </p>
        </div>
      </section>

      {/* ================= FINAL CTA ================= */}
      <section className="relative vl-mesh py-24 overflow-hidden">
        <div className="absolute inset-0 vl-grid opacity-50" aria-hidden="true" />
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[42rem] h-[42rem] rounded-full bg-cyan-500/10 blur-[120px] pointer-events-none" aria-hidden="true" />

        <div className="relative max-w-3xl mx-auto px-5 sm:px-8 text-center">
          <div className="flex justify-center">
            <div className="vl-chip">
              <span className="vl-dot" />
              Ready in 30 seconds
            </div>
          </div>
          <h2 className="vl-display text-white text-[clamp(2.1rem,5.5vw,3.6rem)] mt-6">
            Stop running your business
            <br className="hidden sm:block" /> out of a spreadsheet.
          </h2>
          <p className="text-[15px] text-white/50 mt-5 max-w-lg mx-auto">
            Open the console and send your first invoice before your coffee goes cold.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <button onClick={onEnter} className="vl-btn vl-btn-primary px-7 py-3.5 text-[15px]">
              <Rocket className="w-[18px] h-[18px]" />
              Launch free console
            </button>
            <button onClick={onSignUp} className="vl-btn vl-btn-ghost px-7 py-3.5 text-[15px]">
              Create an account
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="relative border-t border-white/8 bg-[#06080e]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-2.5">
              <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-300 via-indigo-400 to-indigo-600">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="#080a12" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 5l7 14 7-14" />
                </svg>
              </span>
              <div>
                <p className="vl-display text-white text-[15px] leading-none">Velynk</p>
                <p className="text-[10px] text-white/30 mt-1">A Vertex Stream Group product</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-white/40">
              <button onClick={() => go('deck')} className="hover:text-white transition-colors">Platform</button>
              <button onClick={() => onNavigate('/tools')} className="hover:text-white transition-colors">Free tools</button>
              <button onClick={() => onNavigate('/pricing')} className="hover:text-white transition-colors">Pricing</button>
              <button onClick={() => onNavigate('/security')} className="hover:text-white transition-colors">Security</button>
              <button onClick={() => onNavigate('/about')} className="hover:text-white transition-colors">About</button>
              <button onClick={onSignIn} className="hover:text-white transition-colors">Sign in</button>
            </div>

            <p className="kicker text-[9px] text-white/25">© {new Date().getFullYear()} Velynk</p>
          </div>
        </div>
      </footer>
    </main>
  );
}

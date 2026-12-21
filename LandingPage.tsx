import { useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, ChevronDown, Menu, X, ShieldCheck,
  FileText, Wallet, Users, Clock3, Package, BarChart3, Sparkles,
  Globe2, LockKeyhole, Calculator, TrendingUp, Receipt, Briefcase,
} from 'lucide-react';
import { PLANS, PLAN_ORDER } from './plans';

interface LandingPageProps {
  onEnter: () => void;
  onEnterInvoices: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
  onNavigate: (path: string) => void;
}

const features = [
  { icon: FileText, title: 'Invoicing that gets you paid', text: 'Create branded invoices and estimates, share them with clients and keep every payment in view.' },
  { icon: Wallet, title: 'Know your cash position', text: 'Track income, expenses and receivables, then explore forward-looking cash-flow scenarios.' },
  { icon: Clock3, title: 'People and payroll', text: 'Bring time entries, attendance and payroll workflows into the same business workspace.' },
  { icon: Package, title: 'Keep operations moving', text: 'Manage projects, tasks, stock and expenses without stitching together separate tools.' },
];

const languages = [
  { code: 'EN', label: 'English' }, { code: 'IS', label: 'Icelandic' },
  { code: 'KO', label: 'Korean' }, { code: 'ZH', label: 'Chinese' },
  { code: 'ES', label: 'Spanish' }, { code: 'FR', label: 'French' },
  { code: 'DE', label: 'German' },
];

export default function LandingPage({ onEnter, onEnterInvoices, onSignIn, onSignUp, onNavigate }: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);

  const go = (path: string) => {
    setMenuOpen(false);
    onNavigate(path);
  };

  return (
    <main className="min-h-screen overflow-x-hidden bg-white text-slate-900" style={{ fontFamily: 'Inter, Arial, sans-serif' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
        .vf-hero { background: radial-gradient(ellipse at 78% 12%, rgba(59,130,246,.28), transparent 36%), linear-gradient(125deg,#071a3b 0%,#0b2c62 55%,#104b8d 100%); }
        .vf-shadow { box-shadow: 0 28px 80px -38px rgba(2,22,58,.42); }
        .vf-grid { background-image: linear-gradient(rgba(255,255,255,.055) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.055) 1px,transparent 1px); background-size: 42px 42px; mask-image: linear-gradient(to bottom,black,transparent); }
        .vf-card { box-shadow: 0 16px 44px -32px rgba(15,35,75,.28); }
        @media (prefers-reduced-motion:no-preference) { .vf-float { animation: vfFloat 7s ease-in-out infinite; } @keyframes vfFloat { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } } }
      `}</style>

      <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-2.5" aria-label="Velynk home">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-800 text-white shadow-lg shadow-blue-900/20">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 5l8 14 3-6 3 6 4-14" /></svg>
            </span>
            <span className="text-[21px] font-bold tracking-[-.06em] text-[#0b2450]">velynk</span>
          </button>

          <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary navigation">
            <a href="#features" className="text-sm font-medium text-slate-600 hover:text-blue-700">Features</a>
            <a href="#products" className="text-sm font-medium text-slate-600 hover:text-blue-700">Products</a>
            <div className="relative">
              <button onClick={() => setLanguageOpen(v => !v)} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-700" aria-expanded={languageOpen}>
                <Globe2 className="h-4 w-4" /> English <ChevronDown className="h-3.5 w-3.5" />
              </button>
              {languageOpen && <div className="absolute right-0 top-9 z-50 w-48 rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">Interface language</p>
                {languages.map(lang => <div key={lang.code} className={`flex items-center justify-between rounded-lg px-2 py-2 text-sm ${lang.code === 'EN' ? 'bg-blue-50 font-semibold text-blue-800' : 'text-slate-500'}`}><span>{lang.label}</span>{lang.code === 'EN' && <Check className="h-4 w-4" />}</div>)}
                <p className="px-2 pb-1 pt-2 text-[10px] leading-relaxed text-slate-400">Additional interface translations are not yet available.</p>
              </div>}
            </div>
            <a href="#contact" className="text-sm font-medium text-slate-600 hover:text-blue-700">Contact us</a>
          </nav>

          <div className="hidden items-center gap-3 sm:flex">
            <button onClick={onSignIn} className="px-3 py-2 text-sm font-semibold text-slate-700 hover:text-blue-700">Log in</button>
            <button onClick={onSignUp} className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/20 transition hover:-translate-y-0.5 hover:bg-blue-800">Get started <ArrowRight className="h-4 w-4" /></button>
          </div>
          <button onClick={() => setMenuOpen(v => !v)} className="rounded-lg border border-slate-200 p-2 text-slate-700 sm:hidden" aria-label="Toggle navigation" aria-expanded={menuOpen}>{menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
        </div>
        {menuOpen && <div className="border-t border-slate-200 bg-white px-5 py-4 sm:hidden">
          <div className="flex flex-col gap-1">
            <a href="#features" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-700">Features</a>
            <a href="#products" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-700">Products</a>
            <button onClick={() => go('/tools')} className="rounded-lg px-3 py-2.5 text-left text-sm text-slate-700">Resources & free tools</button>
            <a href="#contact" onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-700">Contact us</a>
            <button onClick={onSignIn} className="mt-2 rounded-lg border border-slate-200 px-3 py-2.5 text-left text-sm font-semibold text-slate-700">Log in</button>
            <button onClick={onSignUp} className="rounded-lg bg-blue-700 px-3 py-2.5 text-sm font-semibold text-white">Get started</button>
          </div>
        </div>}
      </header>

      <section className="vf-hero relative isolate overflow-hidden text-white">
        <div className="vf-grid absolute inset-0 -z-10" />
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[.92fr_1.08fr] lg:gap-10">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/25 bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-blue-100"><Sparkles className="h-3.5 w-3.5" /> FINANCIAL MANAGEMENT, MADE CLEAR</div>
            <h1 className="mt-7 text-[clamp(2.8rem,6vw,5.2rem)] font-semibold leading-[1.04] tracking-[-.055em]">A clearer future for <span className="text-blue-200">your business.</span></h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-blue-100/80 sm:text-lg">Embrace a simpler way to manage your business finances. Bring invoicing, cash flow, clients, payroll and day-to-day operations together in one secure workspace.</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <button onClick={onSignUp} className="inline-flex items-center justify-center gap-2 rounded-lg bg-white px-6 py-3.5 text-sm font-bold text-blue-900 shadow-xl transition hover:-translate-y-0.5 hover:bg-blue-50">Get started <ArrowRight className="h-4 w-4" /></button>
              <button onClick={() => go('/about')} className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-white/10">Learn more <ArrowUpRight className="h-4 w-4" /></button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-blue-100/70">
              <span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-blue-200" /> Privacy-first design</span>
              <span className="inline-flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-blue-200" /> Local-first option</span>
              <span className="inline-flex items-center gap-2"><Check className="h-4 w-4 text-blue-200" /> Free plan available</span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[650px] lg:ml-auto">
            <div className="absolute -inset-8 rounded-[40px] bg-blue-300/20 blur-3xl" />
            <div className="vf-shadow vf-float relative rounded-[24px] border border-white/50 bg-white p-3 text-slate-900 sm:p-5">
              <div className="flex items-center justify-between border-b border-slate-100 px-2 pb-4">
                <div className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-red-400" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" /></div>
                <span className="text-[10px] font-semibold uppercase tracking-[.16em] text-slate-400">Velynk business overview</span>
                <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[10px] font-semibold text-blue-700">Preview</span>
              </div>
              <div className="grid grid-cols-2 gap-3 py-4 sm:grid-cols-3">
                {[['Revenue','R 48,250','+12.4%'],['Total balance','R 72,840','Available'],['Outstanding','R 9,120','3 invoices']].map(([label,value,meta]) => <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-medium text-slate-500">{label}</p><p className="mt-2 text-lg font-bold tracking-tight text-[#102b58]">{value}</p><p className="mt-1 text-[10px] font-semibold text-emerald-600">{meta}</p></div>)}
              </div>
              <div className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between"><div><p className="text-xs font-semibold text-slate-800">Cash flow overview</p><p className="mt-1 text-[10px] text-slate-400">Illustrative sample data</p></div><span className="rounded-md bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">6 months</span></div>
                <svg viewBox="0 0 520 130" className="mt-3 h-28 w-full" role="img" aria-label="Illustrative upward cash flow trend"><defs><linearGradient id="velynk-area" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#3b82f6" stopOpacity=".22" /><stop offset="1" stopColor="#3b82f6" stopOpacity="0" /></linearGradient></defs>{[25,60,95].map(y => <line key={y} x1="0" y1={y} x2="520" y2={y} stroke="#e2e8f0" strokeDasharray="4 5" />)}<path d="M0 102 C55 96 65 70 120 78 S205 65 245 53 S320 72 365 42 S450 34 520 12 L520 130 L0 130Z" fill="url(#velynk-area)" /><path d="M0 102 C55 96 65 70 120 78 S205 65 245 53 S320 72 365 42 S450 34 520 12" fill="none" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" /></svg>
              </div>
              <div className="mt-3 grid grid-cols-[1fr_auto] gap-3">
                <div className="rounded-xl bg-[#0b2450] p-4 text-white">
                  <div className="flex items-center justify-between"><span className="text-[10px] font-semibold text-blue-100/70">VELYNK BUSINESS CARD</span><span className="text-xs font-bold">V</span></div>
                  <p className="mt-6 text-sm tracking-[.2em]">••••  ••••  ••••  4821</p>
                  <div className="mt-4 flex items-end justify-between"><span className="text-[10px] text-blue-100/70">BUSINESS WORKSPACE PREVIEW</span><span className="text-lg font-semibold italic">velynk</span></div>
                </div>
                <div className="flex min-w-0 flex-col justify-center rounded-xl border border-slate-200 bg-slate-50 p-3"><Wallet className="h-5 w-5 text-blue-700" /><p className="mt-2 text-[10px] font-semibold text-slate-700">Financial control</p><p className="mt-1 text-[9px] leading-relaxed text-slate-500">Invoices, expenses and forecasts in one view.</p></div>
              </div>
              <p className="px-1 pt-3 text-center text-[9px] text-slate-400">Illustrative interface only. Velynk is business management software, not a bank or card issuer.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-5 py-8 sm:grid-cols-4 sm:px-8">
          {[['34','Currencies supported'],['11','Free business calculators'],['10','Invoice templates'],['6 months','Cash-flow forecast horizon']].map(([v,l]) => <div key={l} className="text-center sm:border-r sm:border-slate-200 last:border-0"><p className="text-2xl font-bold tracking-tight text-[#0b2b5e] sm:text-3xl">{v}</p><p className="mt-1 text-xs text-slate-500">{l}</p></div>)}
        </div>
      </section>

      <section id="features" className="bg-[#f7f9fc] py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="mx-auto max-w-2xl text-center"><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">One connected platform</p><h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#10264b] sm:text-4xl">Everything your business needs to move forward.</h2><p className="mt-4 text-sm leading-7 text-slate-600">A practical set of tools for the financial and operational work that keeps a business running.</p></div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({icon:Icon,title,text}) => <article key={title} className="vf-card rounded-2xl border border-slate-200/80 bg-white p-6"><span className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700"><Icon className="h-5 w-5" /></span><h3 className="mt-5 text-base font-semibold text-[#10264b]">{title}</h3><p className="mt-2 text-sm leading-6 text-slate-600">{text}</p></article>)}
          </div>
        </div>
      </section>

      <section id="products" className="bg-white py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2">
          <div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">A more useful overview</p><h2 className="mt-4 text-3xl font-semibold tracking-tight text-[#10264b] sm:text-4xl">See the whole business, not just the transactions.</h2><p className="mt-4 text-sm leading-7 text-slate-600">Move from client activity to invoices, expenses, stock and forecasts without losing context. The workspace is designed to keep the important numbers close and the next action clear.</p><ul className="mt-7 space-y-3">{['Client and invoice management','Income, expenses and cash-flow visibility','Projects, tasks, payroll and inventory','Local-first use with optional cloud sync'].map(x => <li key={x} className="flex items-start gap-3 text-sm text-slate-700"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-blue-700" />{x}</li>)}</ul><button onClick={onEnter} className="mt-8 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">Explore Velynk <ArrowRight className="h-4 w-4" /></button></div>
          <div className="rounded-[26px] bg-[#0b2450] p-5 text-white vf-shadow sm:p-7"><div className="flex items-center justify-between"><div><p className="text-xs text-blue-200/70">WORKSPACE SNAPSHOT</p><h3 className="mt-2 text-xl font-semibold">Your business at a glance</h3></div><BarChart3 className="h-7 w-7 text-blue-200" /></div><div className="mt-7 grid grid-cols-2 gap-3">{[{i:Receipt,t:'Invoices',d:'Create and track'},{i:Users,t:'Clients',d:'Keep relationships'},{i:Briefcase,t:'Projects',d:'Plan the work'},{i:TrendingUp,t:'Reports',d:'Understand trends'}].map(({i:Icon,t,d})=><div key={t} className="rounded-xl border border-white/10 bg-white/[.07] p-4"><Icon className="h-5 w-5 text-blue-200" /><p className="mt-4 text-sm font-semibold">{t}</p><p className="mt-1 text-xs text-blue-100/60">{d}</p></div>)}</div></div>
        </div>
      </section>

      <section className="bg-[#f7f9fc] py-20 sm:py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div className="rounded-3xl bg-gradient-to-br from-[#0b2450] to-[#12539a] px-7 py-12 text-center text-white sm:px-14"><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-200">Simple, transparent plans</p><h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Start with what you need. Grow from there.</h2><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-blue-100/75">Explore the plans and choose the workspace that fits your business today.</p><div className="mt-8 flex flex-wrap justify-center gap-3">{PLAN_ORDER.slice(0,3).map(tier => <div key={tier} className="min-w-[145px] rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-left"><p className="text-xs text-blue-100/70">{PLANS[tier].name}</p><p className="mt-1 text-xl font-bold">R{PLANS[tier].priceZAR}<span className="text-xs font-normal text-blue-100/60">{PLANS[tier].priceZAR ? '/mo' : ' forever'}</span></p></div>)}</div><button onClick={() => go('/pricing')} className="mt-8 inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-bold text-blue-900 hover:bg-blue-50">View all plans <ArrowRight className="h-4 w-4" /></button></div>
        </div>
      </section>

      <section id="contact" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto flex max-w-7xl flex-col gap-5 px-5 sm:px-8 md:flex-row md:items-center md:justify-between"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Need a hand?</p><h2 className="mt-2 text-2xl font-semibold text-[#10264b]">A better way to run your business starts here.</h2><p className="mt-2 text-sm text-slate-600">Contact the Velynk team at help@velynk.app.</p></div><div className="flex flex-wrap gap-3"><button onClick={onSignIn} className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Log in</button><button onClick={onSignUp} className="rounded-lg bg-blue-700 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800">Get started</button></div></div>
      </section>

      <footer className="bg-[#071a3b] text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-4">
            <div><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 font-bold">V</span><span className="text-lg font-bold tracking-tight">velynk</span></div><p className="mt-4 max-w-xs text-sm leading-6 text-blue-100/65">A connected workspace for business finance and operations.</p></div>
            <div><h3 className="text-xs font-bold uppercase tracking-wider text-blue-200">Product</h3><div className="mt-4 flex flex-col gap-3 text-sm text-blue-100/70"><button onClick={() => go('/pricing')} className="text-left hover:text-white">Pricing</button><button onClick={() => go('/tools')} className="text-left hover:text-white">Free tools</button><button onClick={onEnter} className="text-left hover:text-white">Open workspace</button></div></div>
            <div><h3 className="text-xs font-bold uppercase tracking-wider text-blue-200">Company</h3><div className="mt-4 flex flex-col gap-3 text-sm text-blue-100/70"><button onClick={() => go('/about')} className="text-left hover:text-white">About</button><button onClick={() => go('/security')} className="text-left hover:text-white">Security</button><a href="mailto:help@velynk.app" className="hover:text-white">Contact</a></div></div>
            <div><h3 className="text-xs font-bold uppercase tracking-wider text-blue-200">Legal</h3><div className="mt-4 flex flex-col gap-3 text-sm text-blue-100/70"><button onClick={() => go('/privacy')} className="text-left hover:text-white">Privacy policy</button><button onClick={() => go('/terms')} className="text-left hover:text-white">Terms of service</button><button onClick={() => go('/security')} className="text-left hover:text-white">Data protection</button></div></div>
          </div>
          <div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-blue-100/45 sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} Velynk. A Vertex Stream Group product.</span><span>South Africa · Built for teams worldwide</span></div>
        </div>
      </footer>
    </main>
  );
}

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, Check, Menu, X, ShieldCheck,
  FileText, Wallet, Users, Clock3, Package, BarChart3, Sparkles,
  LockKeyhole, Calculator, TrendingUp, Receipt, Briefcase,
  Layers3, Workflow, Zap, CircleCheck, ArrowDown, ArrowUp, CalendarDays, FileSpreadsheet,
  BellRing, ClipboardCheck, UsersRound,
} from 'lucide-react';
import { PLANS, PLAN_ORDER } from './plans';

interface LandingPageProps {
  onEnter: () => void;
  onEnterInvoices: () => void;
  onSignIn: () => void;
  onSignUp: () => void;
  onNavigate: (path: string) => void;
}

const stages = [
  {
    number: '01', title: 'Bring your business activity together', eyebrow: 'Capture & organise',
    description: 'Start with the information your team already works with. Keep clients, invoices, estimates and business details connected instead of scattered across files and tools.',
    productLabel: 'One connected workspace', manualLabel: 'Scattered information',
    productPoints: ['Create and manage client records', 'Prepare branded estimates and invoices', 'Keep key activity together'],
    manualPoints: ['Search across separate files and tools', 'Re-enter client and invoice details', 'Switch between disconnected records'],
    tags: ['Client records', 'Invoicing', 'Estimates'],
    icon: Layers3,
  },
  {
    number: '02', title: 'Turn transactions into a clearer picture', eyebrow: 'Track & understand',
    description: 'Record income and expenses, review receivables and use reports to understand what is happening across your business.',
    productLabel: 'Connected financial records', manualLabel: 'Manual reconciliation',
    productPoints: ['Track income and expenses', 'Monitor outstanding invoices', 'Review financial summaries'],
    manualPoints: ['Collect figures from different sources', 'Reconcile records by hand', 'Build summaries from scratch'],
    tags: ['Expenses', 'Receivables', 'Reports'],
    icon: BarChart3,
  },
  {
    number: '03', title: 'Keep people and work moving', eyebrow: 'Coordinate operations',
    description: 'Bring projects, tasks, time, attendance and payroll workflows into the same operating environment, with plan availability applying where relevant.',
    productLabel: 'Shared operational view', manualLabel: 'Separate processes',
    productPoints: ['Organise projects and assigned tasks', 'Record time and attendance', 'Manage payroll workflows'],
    manualPoints: ['Follow up across separate channels', 'Reconcile timesheets and attendance', 'Repeat updates between systems'],
    tags: ['Projects & tasks', 'Time tracking', 'Payroll'],
    icon: Workflow,
  },
  {
    number: '04', title: 'Plan the next move with more context', eyebrow: 'Review & plan',
    description: 'Use the information already captured in your workspace to review business performance, stock and cash-flow outlooks.',
    productLabel: 'A more joined-up view', manualLabel: 'Disconnected snapshots',
    productPoints: ['Review business reports', 'Monitor inventory and stock levels', 'Explore cash-flow forecasts where available'],
    manualPoints: ['Pull figures together repeatedly', 'Check stock in separate records', 'Make plans with incomplete context'],
    tags: ['Analytics', 'Inventory', 'Cash-flow forecasts'],
    icon: TrendingUp,
  },
];

const featureCards = [
  { icon: FileText, title: 'Invoicing that stays organised', text: 'Create branded invoices and estimates, share them with clients and keep payment status visible.' },
  { icon: Wallet, title: 'A clearer cash position', text: 'Track income, expenses and receivables, then review cash-flow scenarios where your plan supports them.' },
  { icon: Users, title: 'People and payroll workflows', text: 'Bring time entries, attendance and payroll tasks into one business workspace.' },
  { icon: Package, title: 'Operations in context', text: 'Manage projects, tasks, stock and expenses without losing sight of the bigger picture.' },
  { icon: Receipt, title: 'Recurring billing and receivables', text: 'Keep repeat billing, payment follow-ups and outstanding balances visible so fewer items fall through the cracks.' },
  { icon: FileSpreadsheet, title: 'Accounting-ready records', text: 'Keep transaction details and exportable records organised for review, reconciliation and your accounting workflow.' },
  { icon: CalendarDays, title: 'Projects, schedules and time', text: 'Coordinate assigned work, project progress, time entries and attendance from a shared operational view.' },
  { icon: ClipboardCheck, title: 'Team access and oversight', text: 'Bring employees and approved accountant or adviser collaboration into a more controlled workspace.' },
  { icon: BellRing, title: 'Reminders and follow-ups', text: 'Make it easier to keep invoices, tasks and operational follow-ups moving with built-in reminders and communication workflows.' },
  { icon: UsersRound, title: 'Client relationship records', text: 'Keep client details, estimates, invoices and activity connected rather than maintaining disconnected contact lists.' },
];

function useCountUp(target: number, active: boolean, duration = 900) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(target * eased));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, duration, target]);
  return value;
}

function Metric({ value, suffix = '', label, active }: { value: number; suffix?: string; label: string; active: boolean }) {
  const count = useCountUp(value, active);
  return <div><div className="text-4xl font-semibold tracking-[-.06em] text-white sm:text-5xl tabular-nums">{count}{suffix}</div><div className="mt-2 text-xs font-medium text-slate-400">{label}</div></div>;
}

export default function LandingPage({ onEnter, onEnterInvoices, onSignIn, onSignUp, onNavigate }: LandingPageProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeMetrics, setActiveMetrics] = useState(false);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [contactStatus, setContactStatus] = useState('');
  const heroMetrics = useRef<HTMLDivElement>(null);
  const go = (path: string) => { setMenuOpen(false); onNavigate(path); };

  useEffect(() => {
    const updateScroll = () => setShowBackToTop(window.scrollY > 560);
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    return () => window.removeEventListener('scroll', updateScroll);
  }, []);

  const submitContact = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get('name') || '').trim();
    const email = String(data.get('email') || '').trim();
    const topic = String(data.get('topic') || 'General enquiry');
    const message = String(data.get('message') || '').trim();
    const subject = encodeURIComponent(`Velynk enquiry: ${topic}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}`);
    setContactStatus('Your email application is opening with your message. Please review and send it there.');
    window.location.href = `mailto:help@velynk.app?subject=${subject}&body=${body}`;
  };

  useEffect(() => {
    const node = heroMetrics.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') { setActiveMetrics(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setActiveMetrics(true); observer.disconnect(); }
    }, { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <main className="min-h-screen overflow-x-hidden bg-[#080b12] text-white" style={{ fontFamily: 'Inter, Arial, sans-serif' }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Inter:wght@400;500;600;700;800&display=swap');
        .va-hero { background: radial-gradient(ellipse at 76% 8%,rgba(92,74,255,.22),transparent 34%),radial-gradient(ellipse at 8% 75%,rgba(0,205,190,.10),transparent 30%),#080b12; }
        .va-grid { background-image:linear-gradient(rgba(255,255,255,.045) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.045) 1px,transparent 1px);background-size:44px 44px;mask-image:linear-gradient(to bottom,black,transparent 85%); }
        .va-panel { background:linear-gradient(145deg,rgba(24,29,43,.96),rgba(13,17,27,.98));border:1px solid rgba(148,163,184,.17);box-shadow:0 24px 80px -42px rgba(0,0,0,.9); }
        .va-accent { color:#9b91ff; }.va-mono{font-family:'DM Mono',monospace}
        .va-glow{box-shadow:0 0 38px rgba(124,108,255,.16)}
        .va-line{background:linear-gradient(90deg,#7164f5,#20c7b7)}
        @media(prefers-reduced-motion:no-preference){.va-float{animation:vaFloat 8s ease-in-out infinite}@keyframes vaFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}}
      `}</style>

      <header className="sticky top-0 z-50 border-b border-white/[.07] bg-[#080b12]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
          <button onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="flex items-center gap-2.5" aria-label="Velynk home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#8d82ff] to-[#4f46e5] text-white shadow-lg shadow-indigo-950/50"><svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 5l6.7 13.2a1.5 1.5 0 0 0 2.6 0L20 5"/></svg></span>
            <span className="text-xl font-bold tracking-[-.06em]">velynk<span className="va-accent">.</span></span>
          </button>
          <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary navigation">
            <a href="#workflow" className="text-sm text-slate-400 transition hover:text-white">Workflow</a>
            <a href="#features" className="text-sm text-slate-400 transition hover:text-white">Features</a>
            <a href="#products" className="text-sm text-slate-400 transition hover:text-white">Plans</a>
            <a href="#contact" className="text-sm text-slate-400 transition hover:text-white">Contact</a>
          </nav>
          <div className="hidden items-center gap-3 sm:flex"><button onClick={onSignIn} className="px-3 py-2 text-sm font-semibold text-slate-300 hover:text-white">Log in</button><button onClick={onSignUp} className="inline-flex items-center gap-2 rounded-full bg-[#786bff] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/40 transition hover:-translate-y-0.5 hover:bg-[#897eff]">Get started <ArrowUpRight className="h-4 w-4"/></button></div>
          <button onClick={() => setMenuOpen(v=>!v)} className="rounded-lg border border-white/10 p-2 text-slate-200 sm:hidden" aria-label="Toggle navigation" aria-expanded={menuOpen}>{menuOpen?<X className="h-5 w-5"/>:<Menu className="h-5 w-5"/>}</button>
        </div>
        {menuOpen&&<div className="border-t border-white/10 bg-[#0d111b] px-5 py-4 sm:hidden"><div className="flex flex-col gap-1"><a href="#workflow" onClick={()=>setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-300">Workflow</a><a href="#features" onClick={()=>setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-300">Features</a><a href="#products" onClick={()=>setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-300">Plans</a><a href="#contact" onClick={()=>setMenuOpen(false)} className="rounded-lg px-3 py-2.5 text-sm text-slate-300">Contact</a><button onClick={onSignIn} className="mt-2 rounded-lg border border-white/10 px-3 py-2.5 text-left text-sm">Log in</button><button onClick={onSignUp} className="rounded-lg bg-[#786bff] px-3 py-2.5 text-left text-sm font-semibold">Get started</button></div></div>}
      </header>

      <section className="va-hero relative isolate overflow-hidden">
        <div className="va-grid absolute inset-0 -z-10"/>
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 py-20 sm:px-8 sm:py-28 lg:grid-cols-[.92fr_1.08fr] lg:gap-12">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-indigo-400/[.09] px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[.16em] text-indigo-200"><Sparkles className="h-3.5 w-3.5"/> Business operations, connected</div>
            <h1 className="mt-7 text-[clamp(2.8rem,6vw,5.25rem)] font-semibold leading-[1.02] tracking-[-.065em]">See how we can <span className="va-accent">simplify</span> your workflow.</h1>
            <p className="mt-6 max-w-xl text-base leading-8 text-slate-400 sm:text-lg">Bring invoicing, clients, expenses, projects and business reporting into one clear workspace. Spend less time chasing information and more time moving your business forward.</p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row"><button onClick={onSignUp} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#786bff] px-6 py-3.5 text-sm font-semibold text-white shadow-xl shadow-indigo-950/50 transition hover:-translate-y-0.5 hover:bg-[#897eff]">Get started <ArrowRight className="h-4 w-4"/></button><button onClick={()=>document.getElementById('workflow')?.scrollIntoView({behavior:'smooth'})} className="inline-flex items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[.035] px-6 py-3.5 text-sm font-semibold text-slate-200 hover:bg-white/[.07]">See the workflow <ArrowDown className="h-4 w-4"/></button></div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-xs text-slate-500"><span className="inline-flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-teal-300"/> Privacy-conscious design</span><span className="inline-flex items-center gap-2"><LockKeyhole className="h-4 w-4 text-teal-300"/> Local mode available</span><span className="inline-flex items-center gap-2"><CircleCheck className="h-4 w-4 text-teal-300"/> Start with a free plan</span></div>
          </div>
          <div className="relative mx-auto w-full max-w-[650px] lg:ml-auto">
            <div className="absolute -inset-8 rounded-[40px] bg-indigo-500/10 blur-3xl"/>
            <div className="va-panel va-glow va-float relative rounded-[24px] p-3 sm:p-5">
              <div className="flex items-center justify-between border-b border-white/[.08] px-2 pb-4"><div className="flex gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-rose-400"/><i className="h-2.5 w-2.5 rounded-full bg-amber-300"/><i className="h-2.5 w-2.5 rounded-full bg-emerald-400"/></div><span className="va-mono text-[10px] uppercase tracking-[.15em] text-slate-500">velynk / workspace</span><span className="rounded-full border border-teal-300/20 bg-teal-300/10 px-2.5 py-1 text-[9px] text-teal-200">PRODUCT PREVIEW</span></div>
              <div className="grid grid-cols-2 gap-3 py-4 sm:grid-cols-3">{[['CLIENTS','Organised records'],['INVOICES','Track status'],['OPERATIONS','Connected work']].map(([a,b])=><div key={a} className="rounded-xl border border-white/[.08] bg-white/[.035] p-3"><p className="va-mono text-[9px] tracking-wider text-slate-500">{a}</p><p className="mt-2 text-xs font-semibold text-slate-200">{b}</p><div className="mt-3 h-1 rounded-full bg-white/[.07]"><div className="va-line h-1 w-2/3 rounded-full"/></div></div>)}</div>
              <div className="rounded-xl border border-white/[.09] bg-[#0b101a] p-4"><div className="flex items-center justify-between"><div><p className="text-xs font-semibold text-slate-200">Workspace activity</p><p className="mt-1 text-[10px] text-slate-500">Illustrative interface preview</p></div><span className="va-mono text-[9px] text-teal-300">OVERVIEW</span></div><div className="mt-5 space-y-3">{[['Invoice created','Client billing',82],['Expense recorded','Operations',55],['Project updated','Team activity',68]].map(([label,sub,width])=><div key={String(label)}><div className="flex justify-between text-[10px]"><span className="text-slate-300">{label}</span><span className="text-slate-500">{sub}</span></div><div className="mt-1.5 h-1.5 rounded-full bg-white/[.06]"><div className="va-line h-1.5 rounded-full" style={{width:`${width}%`}}/></div></div>)}</div></div>
              <div className="mt-3 grid grid-cols-[1fr_auto] gap-3"><div className="rounded-xl border border-indigo-300/15 bg-indigo-400/[.09] p-4"><div className="flex items-center gap-2 text-indigo-200"><Zap className="h-4 w-4"/><span className="va-mono text-[9px] tracking-wider">CONNECTED WORKFLOW</span></div><p className="mt-3 text-sm font-semibold text-white">Less switching. More clarity.</p><p className="mt-1 text-[10px] leading-relaxed text-slate-400">Keep business activity in one place.</p></div><div className="flex flex-col justify-center rounded-xl border border-white/[.08] bg-white/[.035] p-3"><Workflow className="h-5 w-5 text-teal-300"/><p className="mt-2 text-[10px] font-semibold text-slate-200">One workspace</p><p className="mt-1 text-[9px] text-slate-500">Your business, connected</p></div></div>
              <p className="px-1 pt-3 text-center text-[9px] text-slate-600">Illustrative product UI - figures and activity are not live account data.</p>
            </div>
          </div>
        </div>
      </section>

      <section ref={heroMetrics} className="border-y border-white/[.07] bg-[#0d121d]">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-9 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1fr_auto_1fr] lg:items-center">
          <div><p className="va-mono text-[10px] uppercase tracking-[.18em] text-teal-300">The Velynk approach</p><div className="mt-3 flex items-end gap-3"><Metric value={1} suffix=" workspace" label="Connected business operations" active={activeMetrics}/></div></div>
          <div className="hidden h-16 w-px bg-white/10 lg:block"/>
          <div><p className="va-mono text-[10px] uppercase tracking-[.18em] text-slate-500">The typical setup</p><div className="mt-3 flex items-end gap-3"><Metric value={4} suffix="+ tools" label="Often separate systems and hand-offs" active={activeMetrics}/></div></div>
        </div>
        <p className="mx-auto max-w-7xl px-5 pb-5 text-[10px] text-slate-600 sm:px-8">Conceptual comparison, not a measured time-saving claim. Actual workflows depend on your business, setup and selected modules.</p>
      </section>

      <section id="workflow" className="bg-[#080b12] py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl"><p className="va-mono text-[10px] font-medium uppercase tracking-[.2em] text-indigo-300">A clearer way to work</p><h2 className="mt-4 text-3xl font-semibold tracking-[-.045em] sm:text-5xl">From scattered tasks to a connected workflow.</h2><p className="mt-5 text-sm leading-7 text-slate-400">Explore how Velynk brings common business activities together. Each stage compares the connected workspace with the extra hand-offs that can come with separate tools.</p></div>
          <div className="mt-14 space-y-5">{stages.map(({number,title,eyebrow,description,productLabel,manualLabel,productPoints,manualPoints,tags,icon:Icon})=><article key={number} className="grid gap-6 rounded-2xl border border-white/[.08] bg-[#0d121d] p-5 sm:p-7 lg:grid-cols-[.75fr_1.25fr] lg:gap-10"><div><div className="flex items-center gap-3"><span className="va-mono text-sm text-indigo-300">{number}</span><span className="h-px w-8 bg-indigo-400/50"/><span className="va-mono text-[9px] uppercase tracking-[.16em] text-slate-500">{eyebrow}</span></div><div className="mt-5 flex h-11 w-11 items-center justify-center rounded-xl border border-indigo-300/15 bg-indigo-400/10 text-indigo-200"><Icon className="h-5 w-5"/></div><h3 className="mt-5 text-xl font-semibold tracking-tight text-white">{title}</h3><p className="mt-3 text-sm leading-7 text-slate-400">{description}</p><div className="mt-5 flex flex-wrap gap-2">{tags.map(tag=><span key={tag} className="va-mono rounded-full border border-white/[.08] bg-white/[.025] px-2.5 py-1 text-[9px] text-slate-400">{tag}</span>)}</div></div><div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border border-indigo-300/20 bg-indigo-400/[.07] p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-indigo-200">Velynk workflow</span><span className="rounded-full bg-indigo-300/10 px-2 py-1 text-[9px] text-indigo-200">CONNECTED</span></div><p className="mt-4 text-lg font-semibold tracking-tight text-white">{productLabel}</p><ul className="mt-4 space-y-3">{productPoints.map(point=><li key={point} className="flex gap-2.5 text-xs leading-5 text-slate-300"><Check className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-teal-300"/>{point}</li>)}</ul></div><div className="rounded-xl border border-white/[.07] bg-[#111722] p-4 sm:p-5"><div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold text-slate-300">Typical manual setup</span><span className="rounded-full bg-white/[.05] px-2 py-1 text-[9px] text-slate-500">MORE HAND-OFFS</span></div><p className="mt-4 text-lg font-semibold tracking-tight text-slate-200">{manualLabel}</p><ul className="mt-4 space-y-3">{manualPoints.map(point=><li key={point} className="flex gap-2.5 text-xs leading-5 text-slate-400"><span className="mt-2 h-1 w-1 flex-shrink-0 rounded-full bg-slate-600"/>{point}</li>)}</ul></div></div></article>)}</div>
        </div>
      </section>

      <section id="features" className="border-y border-white/[.06] bg-[#0d121d] py-20 sm:py-24"><div className="mx-auto max-w-7xl px-5 sm:px-8"><div className="max-w-2xl"><p className="va-mono text-[10px] uppercase tracking-[.2em] text-teal-300">Built around the work</p><h2 className="mt-4 text-3xl font-semibold tracking-[-.045em] sm:text-4xl">The tools your business uses, working together.</h2><p className="mt-4 text-sm leading-7 text-slate-400">A practical collection of finance and operations tools, with advanced capabilities available according to plan.</p></div><div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{featureCards.map(({icon:Icon,title,text})=><article key={title} className="rounded-2xl border border-white/[.08] bg-[#111722] p-5 transition hover:-translate-y-1 hover:border-indigo-300/25"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-400/10 text-indigo-200"><Icon className="h-5 w-5"/></span><h3 className="mt-5 text-sm font-semibold text-white">{title}</h3><p className="mt-2 text-xs leading-6 text-slate-400">{text}</p></article>)}</div></div></section>

      <section id="products" className="bg-[#080b12] py-20 sm:py-24"><div className="mx-auto grid max-w-7xl items-center gap-12 px-5 sm:px-8 lg:grid-cols-2"><div><p className="va-mono text-[10px] uppercase tracking-[.2em] text-indigo-300">Your business control room</p><h2 className="mt-4 text-3xl font-semibold tracking-[-.045em] sm:text-4xl">See the whole picture. Decide what comes next.</h2><p className="mt-5 text-sm leading-7 text-slate-400">Move from client activity to invoices, expenses, stock and forecasts without losing context. The workspace is designed to keep important information close and the next action clear.</p><ul className="mt-7 space-y-3">{['Client and invoice management','Income, expenses and cash-flow visibility','Projects, tasks, payroll and inventory','Local-first use with optional connected services'].map(x=><li key={x} className="flex items-start gap-3 text-sm text-slate-300"><Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-teal-300"/>{x}</li>)}</ul><button onClick={onEnter} className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#786bff] px-5 py-3 text-sm font-semibold text-white hover:bg-[#897eff]">Explore Velynk <ArrowRight className="h-4 w-4"/></button></div><div className="va-panel rounded-2xl p-5 sm:p-7"><div className="flex items-center justify-between"><div><p className="va-mono text-[9px] tracking-wider text-slate-500">WORKSPACE MODULES</p><h3 className="mt-2 text-xl font-semibold">Your business at a glance</h3></div><BarChart3 className="h-7 w-7 text-indigo-300"/></div><div className="mt-7 grid grid-cols-2 gap-3">{[{i:Receipt,t:'Invoices',d:'Create and track'},{i:Users,t:'Clients',d:'Manage relationships'},{i:Briefcase,t:'Projects',d:'Plan the work'},{i:Calculator,t:'Calculators',d:'Make informed estimates'}].map(({i:Icon,t,d})=><div key={t} className="rounded-xl border border-white/[.08] bg-white/[.035] p-4"><Icon className="h-5 w-5 text-teal-300"/><p className="mt-4 text-sm font-semibold">{t}</p><p className="mt-1 text-[10px] text-slate-500">{d}</p></div>)}</div></div></div></section>

      <section className="border-y border-white/[.06] bg-[#0d121d] py-20 sm:py-24"><div className="mx-auto max-w-6xl px-5 sm:px-8"><div className="rounded-3xl border border-indigo-300/15 bg-[radial-gradient(ellipse_at_top_right,rgba(120,107,255,.22),transparent_48%),#111722] px-6 py-12 text-center sm:px-14"><p className="va-mono text-[10px] uppercase tracking-[.2em] text-teal-300">Straightforward plans</p><h2 className="mt-4 text-3xl font-semibold tracking-[-.04em] sm:text-4xl">Start with what you need. Grow from there.</h2><p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-slate-400">Choose the workspace that fits your business today and explore additional capabilities as you grow.</p><div className="mt-8 flex flex-wrap justify-center gap-3">{PLAN_ORDER.map(tier=><div key={tier} className="min-w-[145px] rounded-xl border border-white/10 bg-white/[.04] px-4 py-3 text-left"><p className="text-xs text-slate-400">{PLANS[tier].name}</p><p className="mt-1 text-xl font-bold">{PLANS[tier].priceZAR === 0 ? 'Free' : `R${PLANS[tier].priceZAR}`}<span className="text-[10px] font-normal text-slate-500">{PLANS[tier].priceZAR ? '/mo' : ' forever'}</span></p></div>)}</div><button onClick={()=>go('/pricing')} className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#786bff] px-5 py-3 text-sm font-semibold text-white hover:bg-[#897eff]">View all plans <ArrowRight className="h-4 w-4"/></button></div></div></section>

      <section id="contact" className="border-t border-white/[.07] bg-[#0d121d] py-20 sm:py-24">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
          <div className="max-w-lg">
            <p className="va-mono text-[10px] uppercase tracking-[.2em] text-indigo-300">Talk to our team</p>
            <h2 className="mt-4 text-3xl font-semibold tracking-[-.045em] sm:text-4xl">Let’s make work flow better.</h2>
            <p className="mt-4 text-sm leading-7 text-slate-400">Tell us what your business needs. Whether you have a product question, need help choosing a plan or want to discuss a team workflow, we’ll help you find the right next step.</p>
            <a href="mailto:help@velynk.app" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-indigo-200 hover:text-white">help@velynk.app <ArrowUpRight className="h-4 w-4"/></a>
            <div className="mt-8 rounded-2xl border border-white/[.08] bg-white/[.025] p-5"><p className="text-sm font-semibold text-white">Prefer to explore first?</p><p className="mt-2 text-xs leading-6 text-slate-400">Review the plans or open the workspace to see how Velynk brings business activity together.</p><div className="mt-4 flex flex-wrap gap-3"><button onClick={()=>go('/pricing')} className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-white/[.06]">Compare plans</button><button onClick={onEnter} className="rounded-full bg-[#786bff] px-4 py-2 text-xs font-semibold text-white hover:bg-[#897eff]">Open workspace</button></div></div>
          </div>
          <form onSubmit={submitContact} className="va-panel rounded-2xl p-5 sm:p-7">
            <div className="grid gap-5 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-slate-300">Your name<input name="name" required autoComplete="name" maxLength={100} placeholder="Full name" className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b101a] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400"/></label>
              <label className="block text-xs font-semibold text-slate-300">Work email<input name="email" type="email" required autoComplete="email" maxLength={254} placeholder="you@company.com" className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b101a] px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400"/></label>
              <label className="block text-xs font-semibold text-slate-300 sm:col-span-2">What can we help with?<select name="topic" className="mt-2 w-full rounded-xl border border-white/10 bg-[#0b101a] px-4 py-3 text-sm text-white outline-none focus:border-indigo-400"><option>General enquiry</option><option>Product support</option><option>Plans and pricing</option><option>Team and enterprise</option><option>Partnerships</option></select></label>
              <label className="block text-xs font-semibold text-slate-300 sm:col-span-2">Your message<textarea name="message" required minLength={10} maxLength={4000} rows={5} placeholder="Tell us a little about what you need..." className="mt-2 w-full resize-y rounded-xl border border-white/10 bg-[#0b101a] px-4 py-3 text-sm leading-6 text-white outline-none transition placeholder:text-slate-500 focus:border-indigo-400"/></label>
            </div>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><p className="max-w-sm text-[11px] leading-5 text-slate-500">Submitting opens your email application with the details filled in. Your message is sent only when you press Send in that application.</p><button type="submit" className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-[#786bff] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#897eff]">Prepare message <ArrowRight className="h-4 w-4"/></button></div>
            {contactStatus && <p role="status" className="mt-4 text-xs text-teal-300">{contactStatus}</p>}
          </form>
        </div>
      </section>

      <footer className="border-t border-white/[.07] bg-[#06080e] text-white"><div className="mx-auto max-w-7xl px-5 py-12 sm:px-8"><div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-4"><div><div className="flex items-center gap-2"><span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-500 font-bold">V</span><span className="text-lg font-bold">velynk.</span></div><p className="mt-4 max-w-xs text-sm leading-6 text-slate-500">A connected workspace for business finance and operations.</p></div><div><h3 className="va-mono text-[10px] uppercase tracking-wider text-indigo-300">Product</h3><div className="mt-4 flex flex-col gap-3 text-sm text-slate-500"><button onClick={()=>go('/pricing')} className="text-left hover:text-white">Pricing</button><button onClick={()=>go('/tools')} className="text-left hover:text-white">Free tools</button><button onClick={onEnter} className="text-left hover:text-white">Open workspace</button></div></div><div><h3 className="va-mono text-[10px] uppercase tracking-wider text-indigo-300">Company</h3><div className="mt-4 flex flex-col gap-3 text-sm text-slate-500"><button onClick={()=>go('/about')} className="text-left hover:text-white">About</button><button onClick={()=>go('/security')} className="text-left hover:text-white">Security</button><a href="mailto:help@velynk.app" className="hover:text-white">Contact</a></div></div><div><h3 className="va-mono text-[10px] uppercase tracking-wider text-indigo-300">Legal</h3><div className="mt-4 flex flex-col gap-3 text-sm text-slate-500"><button onClick={()=>go('/privacy')} className="text-left hover:text-white">Privacy policy</button><button onClick={()=>go('/terms')} className="text-left hover:text-white">Terms of service</button><button onClick={()=>go('/security')} className="text-left hover:text-white">Data protection</button></div></div></div><div className="mt-10 flex flex-col gap-3 border-t border-white/10 pt-6 text-xs text-slate-600 sm:flex-row sm:items-center sm:justify-between"><span>© {new Date().getFullYear()} Velynk. A Vertex Stream Group product.</span><span>South Africa · Built for teams worldwide</span></div></div></footer>
      {showBackToTop && <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="Back to top" title="Back to top" className="fixed bottom-6 right-5 z-[60] flex h-12 w-12 items-center justify-center rounded-full border border-indigo-300/30 bg-[#786bff] text-white shadow-[0_12px_36px_rgba(0,0,0,.45)] transition hover:-translate-y-1 hover:bg-[#897eff] focus:outline-none focus:ring-2 focus:ring-indigo-200 focus:ring-offset-2 focus:ring-offset-[#080b12] sm:bottom-8 sm:right-8"><ArrowUp className="h-5 w-5"/></button>}
    </main>
  );
}

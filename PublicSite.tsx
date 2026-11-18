import { Fragment, useEffect, useState } from 'react';
import { ArrowRight, Menu, X, Shield, FileText, Lock, Sparkles } from 'lucide-react';
import { ROUTES, TOOL_ROUTES, type RouteMeta } from './routes';
import { applyRouteMeta } from './seo';
import { PLANS, PLAN_ORDER, FEATURE_MATRIX, formatZAR, planLabel } from './plans';
import { ToolsIndex, renderTool } from './ToolsPages';

/* =====================================================================
   VELYNK · PUBLIC SITE SHELL
   ---------------------------------------------------------------------
   Wraps every marketing page and tool with a single header and footer.
   The footer is generated from the route registry, which is what makes
   every page reachable by a crawler: nothing can exist without a link.
   ===================================================================== */

interface SiteShellProps {
  path: string;
  onNavigate: (path: string) => void;
  onOpenApp: () => void;
  onSignIn: () => void;
  children?: React.ReactNode;
}

const NAV_LINKS = [
  { path: '/', label: 'Home' },
  { path: '/tools', label: 'Tools' },
  { path: '/pricing', label: 'Pricing' },
  { path: '/security', label: 'Security' },
  { path: '/about', label: 'About' },
];

/** Header used by every public page. */
export function SiteHeader({ path, onNavigate, onOpenApp, onSignIn }: Omit<SiteShellProps, 'children'>) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`sticky top-0 z-40 transition-all ${scrolled ? 'bg-white/85 backdrop-blur-xl border-b border-slate-200/70 shadow-[0_10px_30px_-28px_rgba(15,23,42,0.5)]' : 'bg-white/60 backdrop-blur-sm border-b border-transparent'}`}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
        <button onClick={() => onNavigate('/')} className="flex items-center gap-2.5 group" aria-label="Velynk home">
          <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-300 via-indigo-400 to-indigo-600 shadow-[0_8px_20px_-8px_rgba(63, 143, 232,0.8)] group-hover:scale-105 transition-transform">
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="#080a12" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 5l7 14 7-14" />
            </svg>
          </span>
          <span className="text-[17px] font-semibold tracking-tight text-slate-900">Velynk</span>
        </button>

        <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
          {NAV_LINKS.map((link) => {
            const active = path === link.path || (link.path !== '/' && path.startsWith(link.path));
            return (
              <button
                key={link.path}
                onClick={() => onNavigate(link.path)}
                aria-current={active ? 'page' : undefined}
                className={`text-[13px] font-medium transition-colors ${active ? 'text-indigo-700' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {link.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button onClick={onSignIn} className="hidden sm:inline-flex text-[13px] font-medium text-slate-600 hover:text-slate-900 px-3 py-2 transition-colors">
            Sign in
          </button>
          <button
            onClick={onOpenApp}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-[13px] font-semibold text-white shadow-[0_12px_28px_-14px_rgba(44, 64, 207,0.9)] hover:-translate-y-px transition-all"
          >
            Open app <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg border border-slate-200 text-slate-600"
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-5 py-3 space-y-1">
          {NAV_LINKS.map((link) => (
            <button
              key={link.path}
              onClick={() => { onNavigate(link.path); setMenuOpen(false); }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-[13.5px] text-slate-700 hover:bg-slate-50"
            >
              {link.label}
            </button>
          ))}
        </div>
      )}
    </header>
  );
}

/** Footer generated from the route registry - every page is linked here. */
export function SiteFooter({ onNavigate }: { onNavigate: (path: string) => void }) {
  const tools = ROUTES.filter((r) => r.group === 'tools');
  const product = ROUTES.filter((r) => r.group === 'product');
  const company = ROUTES.filter((r) => r.group === 'company');
  const legal = ROUTES.filter((r) => r.group === 'legal');

  const Column = ({ title, routes }: { title: string; routes: RouteMeta[] }) => (
    <div>
      <h2 className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-400 mb-3">{title}</h2>
      <ul className="space-y-2">
        {routes.map((route) => (
          <li key={route.path}>
            <button onClick={() => onNavigate(route.path)} className="text-[12.5px] text-slate-600 hover:text-indigo-700 transition-colors text-left">
              {route.label}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <footer className="border-t border-slate-200 bg-slate-50/80 mt-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-8">
          <div className="col-span-2 sm:col-span-3 lg:col-span-1">
            <div className="flex items-center gap-2.5">
              <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-300 via-indigo-400 to-indigo-600">
                <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="#080a12" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 5l7 14 7-14" />
                </svg>
              </span>
              <div>
                <p className="text-[15px] font-semibold text-slate-900 leading-none">Velynk</p>
                <p className="text-[10px] text-slate-400 mt-1">A Vertex Stream Group product</p>
              </div>
            </div>
            <p className="mt-3 text-[12px] text-slate-500 leading-relaxed max-w-xs">
              One workspace for invoices, cash flow, people and operations. Built for freelancers,
              SMEs and enterprises.
            </p>
          </div>

          <Column title="Product" routes={product} />
          <Column title="Tools" routes={tools.slice(0, 6)} />
          <Column title="More tools" routes={tools.slice(6)} />
          <Column title="Company" routes={[...company, ...legal]} />
        </div>

        <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[11.5px] text-slate-400">
            &copy; {new Date().getFullYear()} Velynk. All prices in ZAR, VAT inclusive.
          </p>
          <div className="flex items-center gap-4">
            <button onClick={() => onNavigate('/security')} className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500 hover:text-indigo-700">
              <Shield className="w-3 h-3" /> Security
            </button>
            <button onClick={() => onNavigate('/privacy')} className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500 hover:text-indigo-700">
              <Lock className="w-3 h-3" /> Privacy
            </button>
            <button onClick={() => onNavigate('/terms')} className="inline-flex items-center gap-1.5 text-[11.5px] text-slate-500 hover:text-indigo-700">
              <FileText className="w-3 h-3" /> Terms
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

/* =====================================================================
   PRICING PAGE
   ===================================================================== */
export function PricingPage({ onNavigate, onOpenApp }: { onNavigate: (p: string) => void; onOpenApp: () => void }) {
  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12 sm:py-16">
      <div className="text-center max-w-2xl mx-auto">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-200/70 bg-indigo-50/80 px-3 py-1">
          <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-indigo-700">Four plans, four kinds of business</span>
        </div>
        <h1 className="mt-4 text-[clamp(1.9rem,4.4vw,2.7rem)] font-bold tracking-tight text-slate-900 leading-tight">
          Priced for the business you have today
        </h1>
        <p className="mt-3 text-[14.5px] text-slate-600 leading-relaxed">
          Start free as a freelancer. Move to Starter or Pro as the team grows. Step up to Enterprise
          when you need multi-entity governance, audit trails and SSO. Every price is in South African
          rand, VAT inclusive, and you can change plan at any time.
        </p>
      </div>

      <div className="mt-10 grid sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch">
        {PLAN_ORDER.map((tier) => {
          const plan = PLANS[tier];
          const featured = tier === 'growth';
          const isEnterprise = tier === 'enterprise';
          return (
            <article
              key={tier}
              className={`relative flex flex-col rounded-2xl p-5 ${
                featured
                  ? 'border-2 border-indigo-400/70 bg-gradient-to-b from-indigo-50/70 via-white to-white shadow-[0_30px_70px_-45px_rgba(44, 64, 207,0.9)]'
                  : isEnterprise
                  ? 'border border-slate-800 bg-[linear-gradient(160deg,#0d1120,#0c0f19)] text-white shadow-[0_30px_70px_-50px_rgba(0,0,0,0.9)]'
                  : 'border border-slate-200 bg-white'
              }`}
            >
              {featured && (
                <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gradient-to-r from-cyan-400 via-indigo-400 to-violet-400 px-3 py-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#080a12]">
                  Most popular
                </span>
              )}

              <p className={`text-[10.5px] font-semibold uppercase tracking-[0.14em] ${isEnterprise ? 'text-cyan-300/80' : 'text-slate-400'}`}>
                {plan.segment}
              </p>
              <h2 className={`mt-1 text-[17px] font-bold tracking-tight ${isEnterprise ? 'text-white' : 'text-slate-900'}`}>
                {plan.name}
              </h2>
              <p className={`mt-1 text-[11.5px] leading-snug min-h-[32px] ${isEnterprise ? 'text-white/50' : 'text-slate-500'}`}>
                {plan.tagline}
              </p>

              <div className="mt-4 flex items-baseline gap-1">
                <span className={`text-[2rem] font-bold tracking-tight leading-none ${isEnterprise ? 'text-white' : 'text-slate-900'}`}>
                  {plan.priceZAR === 0 ? 'Free' : `R${plan.priceZAR}`}
                </span>
                {plan.priceZAR > 0 && (
                  <span className={`text-[11px] ${isEnterprise ? 'text-white/40' : 'text-slate-400'}`}>/month</span>
                )}
              </div>
              <p className={`text-[10.5px] mt-1 ${isEnterprise ? 'text-white/35' : 'text-slate-400'}`}>
                {plan.priceZAR === 0 ? 'Free forever, no card required' : 'VAT inclusive, cancel anytime'}
              </p>

              <button
                onClick={onOpenApp}
                className={`mt-4 w-full rounded-xl py-2.5 text-[13px] font-semibold transition-all ${
                  featured
                    ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-[0_14px_30px_-16px_rgba(44, 64, 207,0.9)] hover:-translate-y-px'
                    : isEnterprise
                    ? 'bg-white text-slate-900 hover:bg-slate-100'
                    : 'border border-slate-300 text-slate-800 hover:bg-slate-50'
                }`}
              >
                {plan.priceZAR === 0 ? 'Start free' : `Choose ${plan.name}`}
              </button>

              <ul className="mt-5 space-y-2 flex-1">
                {plan.features.slice(0, 7).map((feature) => (
                  <li key={feature} className={`flex items-start gap-2 text-[11.5px] leading-relaxed ${isEnterprise ? 'text-white/65' : 'text-slate-600'}`}>
                    <svg viewBox="0 0 24 24" className={`w-3 h-3 flex-shrink-0 mt-1 ${isEnterprise ? 'text-cyan-300' : 'text-emerald-500'}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                    {feature}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="text-[15px] font-semibold text-slate-900">What is the difference between Starter and Pro?</h2>
        <p className="mt-2 text-[13px] text-slate-600 leading-relaxed max-w-3xl">
          Every plan sends invoices. Starter adds the collections suite: WhatsApp delivery, client
          statements with a balance brought forward, receivables ageing, the VAT201 worksheet, credit
          notes, late fees and 100 AI actions a month, alongside payroll for up to five people,
          projects, expenses and inventory. Pro removes the employee and project ceilings and adds
          multi-currency invoicing, barcode inventory, bank statement import, cash-flow forecasting
          and 300 AI actions. Enterprise adds the governance layer on top: up to ten legal entities,
          consolidated group reporting, role-based access control, approval workflows, audit logs,
          SSO, a sandbox company and unlimited AI actions.
        </p>
        <div className="mt-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PLAN_ORDER.map((tier) => (
            <div key={tier} className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-3">
              <p className="text-[11.5px] font-semibold text-slate-900">{planLabel(tier)}</p>
              <p className="text-[11px] text-slate-500 mt-0.5">{formatZAR(PLANS[tier].priceZAR)}{PLANS[tier].priceZAR > 0 ? ' / month' : ''}</p>
            </div>
          ))}
        </div>
        <button onClick={() => onNavigate('/tools')} className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-indigo-600 hover:text-indigo-800">
          Try the free calculators first <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Full comparison. Rendered from FEATURE_MATRIX so a capability can
          never be advertised here without also existing in the plan model. */}
      <div className="mt-10 rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-6 pt-5 pb-3 border-b border-slate-100">
          <h2 className="text-[15px] font-semibold text-slate-900">Everything, side by side</h2>
          <p className="mt-1 text-[12.5px] text-slate-500">
            Every capability in the product, and the plan it starts on.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px] min-w-[620px]">
            <thead className="sticky top-0">
              <tr className="bg-slate-50/95 backdrop-blur">
                <th className="px-6 py-2.5 text-left text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                  Capability
                </th>
                {PLAN_ORDER.map((tier) => (
                  <th key={tier} className="px-4 py-2.5 text-center text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                    {PLANS[tier].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FEATURE_MATRIX.map((row, index) => {
                // A category change gets a labelled separator row, so the
                // matrix reads as groups rather than as one long list.
                const newCategory = index === 0 || FEATURE_MATRIX[index - 1].category !== row.category;
                return (
                  <Fragment key={`${row.category}-${row.label}`}>
                    {newCategory && (
                      <tr>
                        <td
                          colSpan={1 + PLAN_ORDER.length}
                          className="px-6 pt-4 pb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-indigo-600"
                        >
                          {row.category}
                        </td>
                      </tr>
                    )}
                    <tr className="border-t border-slate-100">
                      <td className="px-6 py-2 text-slate-700">{row.label}</td>
                      {PLAN_ORDER.map((tier) => {
                        const value = row.values[tier];
                        return (
                          <td key={tier} className="px-4 py-2 text-center">
                            {typeof value === 'boolean' ? (
                              value ? (
                                <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 mx-auto text-emerald-500" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-label="Included">
                                  <path d="M20 6L9 17l-5-5" />
                                </svg>
                              ) : (
                                <span className="text-slate-300" aria-label="Not included">-</span>
                              )
                            ) : (
                              <span className="font-medium text-slate-700">{value}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/* =====================================================================
   CONTENT PAGES (security, about, privacy, terms)
   ===================================================================== */
function ContentPage({ title, lede, sections }: { title: string; lede: string; sections: { heading: string; body: string[] }[] }) {
  return (
    <div className="mx-auto max-w-3xl px-5 sm:px-8 py-12 sm:py-16">
      <h1 className="text-[clamp(1.8rem,4.2vw,2.4rem)] font-bold tracking-tight text-slate-900 leading-tight">{title}</h1>
      <p className="mt-3 text-[14.5px] text-slate-600 leading-relaxed">{lede}</p>
      <div className="mt-8 space-y-7">
        {sections.map((section) => (
          <section key={section.heading}>
            <h2 className="text-[15.5px] font-semibold text-slate-900">{section.heading}</h2>
            <div className="mt-2 space-y-2.5">
              {section.body.map((paragraph) => (
                <p key={paragraph} className="text-[13.5px] text-slate-600 leading-relaxed">{paragraph}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function SecurityPage() {
  return (
    <ContentPage
      title="Security, privacy and compliance"
      lede="Business data is sensitive by default: client names, invoice amounts, salaries. Velynk is built local-first, with cloud sync as an explicit choice rather than a condition of using the product."
      sections={[
        {
          heading: 'Two storage modes',
          body: [
            'In local mode, every record lives in your browser storage on this device. Nothing is transmitted, and the app works offline. This is the default for anyone who starts without an account.',
            'When you create an account, selected records sync through Supabase. You choose that trade explicitly by signing in, and you can export everything and clear the local copy at any time from Settings.',
          ],
        },
        {
          heading: 'Tenant isolation',
          body: [
            'Cloud data is protected by PostgreSQL row-level security on every table. Policies are scoped to the authenticated user ID, so a query can only ever return rows belonging to the account making it. This is enforced in the database, not in application code, which means a bug in the UI cannot leak another tenant\'s records.',
            'The public client portal uses an unguessable share token per invoice rather than a sequential ID, and it is excluded from search indexing by robots.txt.',
          ],
        },
        {
          heading: 'Encryption',
          body: [
            'All traffic is served over HTTPS with strict transport security enforced. Data at rest in Supabase is encrypted by the platform. The application only ever holds the public anonymous key in the browser; the service role key is used exclusively inside server-side functions.',
          ],
        },
        {
          heading: 'Access control and audit',
          body: [
            'On Starter and Pro you can invite an accountant or advisor with read-only access to clients, invoices, expenses and projects. They never see employee records or payroll, and they cannot edit or delete anything.',
            'On Enterprise, role-based access control adds granular per-module permissions, invoice approval workflows before sending, and a filterable audit log of sensitive changes that can be exported for compliance review. Single sign-on (SAML / OIDC) lets an organisation enforce its own identity provider, centralise offboarding and require multi-factor authentication through a system it already governs.',
          ],
        },
        {
          heading: 'Multi-entity isolation',
          body: [
            'Enterprise accounts can hold up to ten legal entities or branches in one workspace. Each entity keeps its own clients, invoices and reports, and consolidated reporting rolls them up for the group. Switching entity changes the data scope, not just a filter, so a user working in one entity cannot accidentally issue an invoice in another.',
            'A sandbox company is available for training and for testing a change to templates, tax settings or approval chains before it reaches live books.',
          ],
        },
        {
          heading: 'Data handling and POPIA',
          body: [
            'Velynk is built to align with the Protection of Personal Information Act: collect the minimum needed, keep it for as long as the account is active, allow export at any time, and allow full deletion on request. No analytics or advertising trackers are loaded.',
            'Your business data is never used to train machine-learning models, ours or anyone else\'s. The AI invoice drafting feature sends only the text you type in that field, and only when you invoke it.',
          ],
        },
        {
          heading: 'Reporting a vulnerability',
          body: [
            'If you believe you have found a security issue, contact the team through the details on the About page before disclosing it publicly. We aim to acknowledge reports within two business days.',
          ],
        },
      ]}
    />
  );
}

export function AboutPage() {
  return (
    <ContentPage
      title="About Velynk"
      lede="Velynk is a business workspace built for how small teams actually operate: one place for invoices, cash flow, people and operations, without the enterprise price tag or the spreadsheet sprawl."
      sections={[
        {
          heading: 'Why it exists',
          body: [
            'A freelancer needs an invoice, a quote and a way to see whether the month worked. A five-person agency needs the same things plus payroll and time tracking. A larger organisation needs all of that with an approval chain and an audit trail.',
            'Most tools pick one of those and charge enterprise rates for the rest. Velynk ships the whole surface, priced in rands, with the governance features arriving at the tier where a business actually needs them.',
          ],
        },
        {
          heading: 'What is in the box',
          body: [
            'Invoicing with ten professional templates and PDF export, estimates and quotes, recurring billing, automated payment reminders, client records, time and GPS attendance, payroll with PAYE and UIF, projects and tasks, expense tracking with receipt capture, inventory with low-stock alerts, profit and loss reporting, VAT summaries and cash-flow forecasting.',
            'Alongside the workspace there are eleven free public calculators for the numbers that come up before you need software at all: VAT, invoice totals, hourly rates, margin, break-even, PAYE, loan repayments, runway, quote deposits, payment risk and capacity planning.',
          ],
        },
        {
          heading: 'Built by Vertex Stream Group',
          body: [
            'Velynk is a Vertex Stream Group product, built and supported from South Africa for businesses operating locally and internationally. Pricing is quoted in rand, and the payroll tooling understands South African statutory deductions.',
          ],
        },
      ]}
    />
  );
}

export function PrivacyPage() {
  return (
    <ContentPage
      title="Privacy policy"
      lede="This policy explains what data Velynk handles, where it is stored, how long it is kept and how you can get it back or have it deleted."
      sections={[
        {
          heading: 'What we collect',
          body: [
            'If you use local mode without an account, we collect nothing: your records stay in your browser and never reach a server.',
            'If you create an account, we store the email address you sign up with, a hashed password, your business profile details and the business records you enter. Nothing more is required to use the product.',
          ],
        },
        {
          heading: 'Where it is stored',
          body: [
            'Account data is stored in Supabase (PostgreSQL) with row-level security scoped to your user ID. Local-mode data is stored in your browser and is removed when you clear the app data or the browser storage.',
          ],
        },
        {
          heading: 'How long we keep it',
          body: [
            'For as long as your account is active. If you delete your account we remove your business records. Financial records that a business is legally required to retain should be exported before deletion; the export tool is in Settings.',
          ],
        },
        {
          heading: 'Your rights',
          body: [
            'You can export all of your data as JSON at any time from Settings, and you can delete it from the same screen. If you need a copy in another format, or want the account itself closed, contact the team.',
          ],
        },
        {
          heading: 'Third parties',
          body: [
            'Payments are processed by Paystack. We never see or store your card details. The only other third party involved in serving the app is Cloudflare, which hosts the static site and the server functions.',
            'There are no advertising networks, no third-party analytics scripts and no cross-site trackers on any page.',
          ],
        },
      ]}
    />
  );
}

export function TermsPage() {
  return (
    <ContentPage
      title="Terms of service"
      lede="These terms govern your use of Velynk. By creating an account or using the app you agree to them."
      sections={[
        {
          heading: 'Accounts',
          body: [
            'You are responsible for the accuracy of the information in your account and for keeping your sign-in credentials secure. One account is for one business unless you are on a plan that includes multiple entities.',
          ],
        },
        {
          heading: 'Subscriptions and billing',
          body: [
            'The Starter Pack is free indefinitely. Starter, Pro and Enterprise are billed monthly in South African rand, VAT inclusive, through Paystack. Paid plans renew automatically until cancelled.',
            'You can change plan at any time. Downgrading takes effect at the end of the current billing period, and no partial-month refunds are issued. If a payment fails we will retry and notify you before restricting paid features.',
          ],
        },
        {
          heading: 'Acceptable use',
          body: [
            'Do not use Velynk to send unlawful, fraudulent or unsolicited bulk communications, to store data you have no right to store, or to attempt to access another account\'s records. We may suspend accounts that put other customers or the service at risk.',
          ],
        },
        {
          heading: 'Your data',
          body: [
            'You own your business data. We store and process it only to provide the service to you. You can export it at any time. We do not use it to train machine-learning models.',
          ],
        },
        {
          heading: 'Availability and liability',
          body: [
            'The service is provided on an as-available basis. Enterprise plans include an uptime commitment and a named success manager as described on the pricing page. To the extent permitted by law, our liability is limited to the fees paid in the preceding twelve months.',
            'Nothing in these terms excludes rights you have under the Consumer Protection Act or other applicable South African law.',
          ],
        },
      ]}
    />
  );
}

/** Renders the correct public page for a path. */
export function renderSitePage(path: string, onNavigate: (p: string) => void, onOpenApp: () => void): React.ReactNode {
  switch (path) {
    case '/tools': return <ToolsIndex onNavigate={onNavigate} onOpenApp={onOpenApp} />;
    case '/pricing': return <PricingPage onNavigate={onNavigate} onOpenApp={onOpenApp} />;
    case '/security': return <SecurityPage />;
    case '/about': return <AboutPage />;
    case '/privacy': return <PrivacyPage />;
    case '/terms': return <TermsPage />;
    default: {
      const tool = renderTool(path, onOpenApp);
      if (tool) return tool;
      return null;
    }
  }
}

/** Full public shell: header + page + footer. */
export function PublicSite({ path, onNavigate, onOpenApp, onSignIn }: Omit<SiteShellProps, 'children'>) {
  // Keep the document head in sync whenever the path changes.
  useEffect(() => { applyRouteMeta(path); }, [path]);

  const page = renderSitePage(path, onNavigate, onOpenApp);

  return (
    <div className="min-h-screen bg-[#f7f9fd] page-aurora">
      <SiteHeader path={path} onNavigate={onNavigate} onOpenApp={onOpenApp} onSignIn={onSignIn} />
      <main>{page ?? <ToolsIndex onNavigate={onNavigate} onOpenApp={onOpenApp} />}</main>
      <SiteFooter onNavigate={onNavigate} />
    </div>
  );
}

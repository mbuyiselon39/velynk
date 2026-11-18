// =====================================================================
// VELYNK · ROUTE REGISTRY
// =====================================================================
// Every public page and tool on the site is declared exactly once, here.
// This single registry drives:
//   - client-side routing in main.tsx
//   - the <title>, meta description, canonical and JSON-LD written per page
//   - the footer/nav sitemap links, so no page is orphaned
//   - scripts/generate-sitemap.mjs, which writes dist/sitemap.xml
//
// Keeping it in one typed place means a new tool cannot ship without a
// description, and cannot exist without being linked and crawlable.
// =====================================================================

export interface RouteMeta {
  /** URL path, always starting with a slash. */
  path: string;
  /** <title> content. Should stay under ~60 characters for SERP display. */
  title: string;
  /** Meta description. 120-160 characters is the useful range. */
  description: string;
  /** Short label for navigation and footer links. */
  label: string;
  /** Grouping used by the footer and the tools index. */
  group: 'product' | 'tools' | 'company' | 'legal';
  /** Included in sitemap.xml and linked in the footer. */
  public: boolean;
  /** Priority hint for the sitemap. */
  priority?: number;
  /** Structured data type, when the page warrants it. */
  schema?: 'SoftwareApplication' | 'WebApplication' | 'WebPage' | 'FAQPage';
}

/** Canonical origin. Overridable at build time for previews. */
export const SITE_ORIGIN = 'https://velynk.app';

export const ROUTES: RouteMeta[] = [
  {
    path: '/',
    title: 'Velynk - The Operating System for Your Business',
    description:
      'Invoicing, quotes, payroll, projects, expenses and inventory in one business workspace. Built for freelancers, SMEs and enterprises. Start free, no card required.',
    label: 'Home',
    group: 'product',
    public: true,
    priority: 1.0,
    schema: 'SoftwareApplication',
  },
  {
    path: '/tools',
    title: 'Free Business Calculators & Planning Tools | Velynk',
    description:
      'Eleven free calculators for freelancers and businesses: VAT, invoice totals, freelance hourly rate, profit margin, break-even, PAYE payroll, loan repayment, cash runway and more.',
    label: 'Business tools',
    group: 'tools',
    public: true,
    priority: 0.9,
    schema: 'WebPage',
  },
  {
    path: '/tools/vat-calculator',
    title: 'VAT Calculator (South Africa, 15%) | Velynk',
    description:
      'Add or remove 15% VAT instantly. Enter an amount to see the net price, the VAT portion and the gross total, in either direction. Free, no sign-up needed.',
    label: 'VAT calculator',
    group: 'tools',
    public: true,
    priority: 0.8,
    schema: 'WebApplication',
  },
  {
    path: '/tools/invoice-total-calculator',
    title: 'Invoice Total Calculator with Tax & Discounts | Velynk',
    description:
      'Build up an invoice total from line items with quantity, rate, per-line discount and tax. See the subtotal, total discount, tax by rate and the final amount due.',
    label: 'Invoice total calculator',
    group: 'tools',
    public: true,
    priority: 0.8,
    schema: 'WebApplication',
  },
  {
    path: '/tools/hourly-rate-calculator',
    title: 'Freelance Hourly Rate Calculator | Velynk',
    description:
      'Work out the hourly, daily and monthly rate you need to charge. Accounts for overheads, weeks worked and how much of your week is actually billable.',
    label: 'Hourly rate calculator',
    group: 'tools',
    public: true,
    priority: 0.8,
    schema: 'WebApplication',
  },
  {
    path: '/tools/profit-margin-calculator',
    title: 'Profit Margin & Markup Calculator | Velynk',
    description:
      'Convert between cost, selling price, markup and gross margin. Find the price to charge for a target margin, or the margin you are actually earning.',
    label: 'Margin & markup calculator',
    group: 'tools',
    public: true,
    priority: 0.8,
    schema: 'WebApplication',
  },
  {
    path: '/tools/break-even-calculator',
    title: 'Break-Even Calculator for Small Business | Velynk',
    description:
      'Find how many units or how much revenue you need to cover fixed costs. Includes contribution margin and the volume required to hit a target profit.',
    label: 'Break-even calculator',
    group: 'tools',
    public: true,
    priority: 0.8,
    schema: 'WebApplication',
  },
  {
    path: '/tools/paye-calculator',
    title: 'PAYE, UIF & SDL Payroll Calculator (South Africa) | Velynk',
    description:
      'Estimate monthly PAYE, employee and employer UIF and SDL for a South African salary. See the employee take-home pay and the true cost to the employer.',
    label: 'PAYE payroll calculator',
    group: 'tools',
    public: true,
    priority: 0.8,
    schema: 'WebApplication',
  },
  {
    path: '/tools/loan-calculator',
    title: 'Business Loan Repayment Calculator | Velynk',
    description:
      'Calculate monthly repayments, total interest and the full amortisation schedule for equipment finance or a business loan. Compare terms side by side.',
    label: 'Loan calculator',
    group: 'tools',
    public: true,
    priority: 0.7,
    schema: 'WebApplication',
  },
  {
    path: '/tools/cash-runway-calculator',
    title: 'Cash Runway Calculator | Velynk',
    description:
      'See how many months your business can operate at its current burn rate. Enter cash on hand, monthly income and monthly costs to get your runway in seconds.',
    label: 'Cash runway calculator',
    group: 'tools',
    public: true,
    priority: 0.7,
    schema: 'WebApplication',
  },
  {
    path: '/tools/quote-conversion-calculator',
    title: 'Quote to Invoice & Deposit Calculator | Velynk',
    description:
      'Turn an accepted quote into a payment plan: work out the deposit, any retention to be held back, and the balance due on completion.',
    label: 'Quote & deposit calculator',
    group: 'tools',
    public: true,
    priority: 0.7,
    schema: 'WebApplication',
  },
  {
    path: '/tools/late-payment-risk',
    title: 'Late Payment Risk Checker | Velynk',
    description:
      'Score how likely an invoice is to be paid late, based on amount, days overdue and the client payment history. Every score explains the reasons behind it.',
    label: 'Late payment risk',
    group: 'tools',
    public: true,
    priority: 0.7,
    schema: 'WebApplication',
  },
  {
    path: '/tools/capacity-planner',
    title: 'Team Capacity & Revenue Planner | Velynk',
    description:
      'Model how many billable hours your team can deliver and the revenue that capacity supports. Plan headcount, utilisation and rates for the year ahead.',
    label: 'Capacity planner',
    group: 'tools',
    public: true,
    priority: 0.7,
    schema: 'WebApplication',
  },
  {
    path: '/pricing',
    title: 'Pricing: Free, R79, R149 and Enterprise | Velynk',
    description:
      'Four plans for four kinds of business: Starter Pack free for freelancers, Starter at R79 and Pro at R149 for SMEs, and Enterprise at R299 for large organisations.',
    label: 'Pricing',
    group: 'product',
    public: true,
    priority: 0.9,
    schema: 'WebPage',
  },
  {
    path: '/security',
    title: 'Security, Privacy & Compliance | Velynk',
    description:
      'How Velynk protects business data: row-level security, encryption in transit and at rest, local-first storage, audit logging and POPIA-aware data handling.',
    label: 'Security',
    group: 'company',
    public: true,
    priority: 0.6,
    schema: 'WebPage',
  },
  {
    path: '/about',
    title: 'About Velynk | Vertex Stream Group',
    description:
      'Velynk is business software built for how small teams actually work: one workspace for invoices, cash flow, people and operations, priced for real businesses.',
    label: 'About',
    group: 'company',
    public: true,
    priority: 0.5,
    schema: 'WebPage',
  },
  {
    path: '/privacy',
    title: 'Privacy Policy | Velynk',
    description:
      'What data Velynk collects, where it is stored, how long it is kept and how to export or delete it. Local-first by design, with optional cloud sync.',
    label: 'Privacy',
    group: 'legal',
    public: true,
    priority: 0.4,
    schema: 'WebPage',
  },
  {
    path: '/terms',
    title: 'Terms of Service | Velynk',
    description:
      'The terms that govern use of Velynk: accounts, subscriptions and billing, acceptable use, data ownership and service availability.',
    label: 'Terms',
    group: 'legal',
    public: true,
    priority: 0.4,
    schema: 'WebPage',
  },
];

/** Routes in the tools group, in registry order. */
export const TOOL_ROUTES = ROUTES.filter((r) => r.group === 'tools');

/** Look up a route by path, tolerating a trailing slash. */
export function findRoute(path: string): RouteMeta | undefined {
  const normalised = path.length > 1 ? path.replace(/\/+$/, '') : path;
  return ROUTES.find((r) => r.path === normalised);
}

/** Absolute canonical URL for a path. */
export function canonicalUrl(path: string): string {
  return `${SITE_ORIGIN}${path === '/' ? '/' : path}`;
}

/** Client routes handled by the SPA (everything except the public invoice portal). */
export function isAppRoute(path: string): boolean {
  if (path.startsWith('/invoice/')) return false;
  if (findRoute(path)) return true;
  // Unknown marketing/app paths fall through to the app shell.
  return true;
}

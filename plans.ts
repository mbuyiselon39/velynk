// =====================================================================
// VELYNK · FOUR-TIER SUBSCRIPTION MODEL
// =====================================================================
// Product-pricing refresh: November 2026.
// Benchmarked against current South African pricing for Zoho Books,
// Xero and QuickBooks, plus global Invoice Ninja / FreshBooks patterns.
// Velynk keeps the free entry point useful while pricing paid plans
// materially below the large-suite alternatives.
//
//   starter-pack  Free        Freelancers and side businesses
//   starter       R99/month   Small and medium businesses
//   pro           R249/month  Established SMEs with teams
//   enterprise    R499/month  Large organisations, multi-entity
//
// The internal tier keys ('free' | 'growth' | 'pro' | 'enterprise') are
// deliberately stable: they are persisted in localStorage, stored in the
// subscription_tier enum and referenced by the Paystack integration.
// =====================================================================

export type SubscriptionTier = 'free' | 'growth' | 'pro' | 'enterprise';

export interface PlanCapabilities {
  invoicing: boolean;
  estimates: boolean;
  recurringInvoices: boolean;
  paymentReminders: boolean;
  customBranding: boolean;
  clientCRM: boolean;
  timeTracking: boolean;
  attendanceGPS: boolean;
  payroll: boolean;
  projects: boolean;
  taskAssignment: boolean;
  expenseTracking: boolean;
  receiptCapture: boolean;
  inventoryBasic: boolean;
  inventoryLowStockAlerts: boolean;
  inventoryBarcode: boolean;
  multiCurrency: boolean;
  taxReports: boolean;
  profitLossReports: boolean;
  cashFlowForecasts: boolean;
  csvExport: boolean;
  pdfExport: boolean;
  quickBooksExport: boolean;
  bulkExport: boolean;
  apiAccess: boolean;
  cloudSync: boolean;
  automatedBackups: boolean;
  prioritySupport: boolean;
  dedicatedManager: boolean;
  teamAccess: boolean;
  // ---- Organisation-grade capabilities (Enterprise) ----
  /** Multiple legal entities / branches under one login. */
  multiEntity: boolean;
  /** Configurable approval chains before an invoice is sent. */
  approvalWorkflows: boolean;
  /** Documented, filterable audit trail exported for compliance. */
  auditLogs: boolean;
  /** Single sign-on via SAML / OIDC identity providers. */
  sso: boolean;
  /** Role-based access control with granular per-module permissions. */
  rbac: boolean;
  /** Sandbox company for training and testing before go-live. */
  sandboxEnvironment: boolean;
  /** Scheduled, automated data exports to a warehouse or file store. */
  scheduledExports: boolean;
  /** Uptime / response commitments in a signed agreement. */
  slaGuarantee: boolean;
  /** Enterprise calculators: scenario planning and capacity modelling. */
  advancedCalculators: boolean;
  /** Consolidated group-level reporting across entities. */
  consolidatedReporting: boolean;

  // ---- Collections capabilities (added after the 41-site market review) ----
  /** Client statements with a running balance carried forward. */
  clientStatements: boolean;
  /** Receivables ageing in 30/60/90/90+ buckets. */
  ageingReports: boolean;
  /** WhatsApp delivery of invoices via a click-to-chat deep link. */
  whatsappDelivery: boolean;
  /** SARS VAT201 worksheet with field numbers ready to copy across. */
  vat201Worksheet: boolean;
  /** SARS statutory deadline calendar. */
  taxCalendar: boolean;
  /** Credit notes against an issued invoice. */
  creditNotes: boolean;
  /** Contractual late fees and interest on overdue invoices. */
  lateFees: boolean;
  /** Per-tier monthly allowance of AI actions. */
  aiActions: boolean;
}

export interface PlanLimits {
  tier: SubscriptionTier;
  name: string;
  tagline: string;
  priceZAR: number;
  emoji: string;
  targetAudience: string;
  maxClients: number | null;
  maxEmployees: number | null;
  maxInvoicesPerMonth: number | null;
  maxEstimatesPerMonth: number | null;
  maxProjects: number | null;
  maxInventoryItems: number | null;
  maxTeamMembers: number | null;
  maxStorageMB: number | null;
  /** Number of legal entities / branches included. */
  maxEntities?: number;
  /** Monthly AI action allowance. null / undefined = unlimited. */
  maxAiActionsPerMonth?: number | null;
  /** Display label used on the pricing grid ("Starter Pack", "Enterprise"). */
  shortName?: string;
  /** Who the tier is for, shown as a one-line badge on pricing cards. */
  segment?: string;
  /** Position in the grid, used for ordering and highlight logic. */
  order?: number;
  /** Marks the tier the pricing page highlights. */
  featured?: boolean;
  capabilities: PlanCapabilities;
  features: string[];
  limitations?: string[];
  unlockedTemplates: string[];
}

const FREE: PlanLimits = {
  tier: 'free',
  name: 'Starter Pack',
  shortName: 'Starter Pack',
  segment: 'Freelancers',
  order: 0,
  tagline: 'Everything one person needs to invoice and get paid',
  priceZAR: 0,
  emoji: '📊',
  targetAudience: 'Freelancers, side businesses and sole traders',
  maxClients: 3,
  maxEmployees: 0,
  maxInvoicesPerMonth: 5,
  maxEstimatesPerMonth: 3,
  maxProjects: 1,
  maxInventoryItems: 10,
  maxTeamMembers: 1,
  maxStorageMB: 50,
  maxEntities: 1,
  maxAiActionsPerMonth: 0,
  capabilities: {
    invoicing: true, estimates: true, recurringInvoices: false, paymentReminders: false, customBranding: false,
    clientCRM: true, timeTracking: false, attendanceGPS: false, payroll: false,
    projects: true, taskAssignment: false, expenseTracking: true, receiptCapture: false,
    inventoryBasic: true, inventoryLowStockAlerts: false, inventoryBarcode: false,
    multiCurrency: false, taxReports: false, profitLossReports: false, cashFlowForecasts: false,
    csvExport: true, pdfExport: true, quickBooksExport: false, bulkExport: false, apiAccess: false,
    cloudSync: false, automatedBackups: false, prioritySupport: false, dedicatedManager: false, teamAccess: false,
    multiEntity: false, approvalWorkflows: false, auditLogs: false, sso: false, rbac: false,
    sandboxEnvironment: false, scheduledExports: false, slaGuarantee: false,
    advancedCalculators: false, consolidatedReporting: false,
    clientStatements: false, ageingReports: false, whatsappDelivery: true,
    vat201Worksheet: false, taxCalendar: true, creditNotes: false,
    lateFees: false, aiActions: false,
  },
  unlockedTemplates: ['classic-ledger', 'mono-typewriter'],
  features: [
    'Professional invoicing for up to 3 clients',
    '5 invoices + 3 estimates per month',
    'Expense & income tracking',
    '2 invoice templates',
    'Local device storage (50 MB)',
    'PDF & CSV export',
    'Public invoice sharing links',
    'Send invoices on WhatsApp with one tap',
    'SARS deadline calendar',
    'Basic quote-to-invoice calculators',
  ],
  limitations: [
    'No recurring billing or automated reminders',
    'No payroll, time tracking or cloud sync',
    'No receipt scanning or AI actions',
    'No client statements or VAT201 worksheet',
  ],
};

const GROWTH: PlanLimits = {
  tier: 'growth',
  name: 'Starter',
  shortName: 'Starter',
  segment: 'SMEs',
  order: 1,
  featured: true,
  tagline: 'Run a small or medium business end to end',
  priceZAR: 99,
  emoji: '🚀',
  targetAudience: 'Small and medium businesses with a small team',
  maxClients: null,
  maxEmployees: 5,
  maxInvoicesPerMonth: null,
  maxEstimatesPerMonth: null,
  maxProjects: 25,
  maxInventoryItems: 250,
  maxTeamMembers: 5,
  maxStorageMB: 5_000,
  maxEntities: 1,
  maxAiActionsPerMonth: 100,
  capabilities: {
    invoicing: true, estimates: true, recurringInvoices: true, paymentReminders: true, customBranding: true,
    clientCRM: true, timeTracking: true, attendanceGPS: true, payroll: true,
    projects: true, taskAssignment: true, expenseTracking: true, receiptCapture: true,
    inventoryBasic: true, inventoryLowStockAlerts: true, inventoryBarcode: false,
    multiCurrency: false, taxReports: true, profitLossReports: true, cashFlowForecasts: false,
    csvExport: true, pdfExport: true, quickBooksExport: false, bulkExport: true, apiAccess: false,
    cloudSync: true, automatedBackups: true, prioritySupport: false, dedicatedManager: false, teamAccess: true,
    multiEntity: false, approvalWorkflows: false, auditLogs: false, sso: false, rbac: false,
    sandboxEnvironment: false, scheduledExports: false, slaGuarantee: false,
    advancedCalculators: false, consolidatedReporting: false,
    clientStatements: true, ageingReports: true, whatsappDelivery: true,
    vat201Worksheet: true, taxCalendar: true, creditNotes: true,
    lateFees: true, aiActions: true,
  },
  unlockedTemplates: [
    'classic-ledger', 'mono-typewriter', 'mageplaza-bold',
    'go-receipt', 'rimiti-elegant', 'spr-statement', 'kimai-timesheet',
  ],
  features: [
    'Everything in Starter Pack',
    'Unlimited clients, invoices & estimates',
    'Recurring invoices + automated payment reminders',
    'Custom branding & 7 professional templates',
    'Time, GPS attendance & payroll for up to 5 employees',
    'Projects, tasks, expenses & receipt capture',
    'Inventory with low-stock alerts (250 items)',
    'P&L + VAT/tax reporting',
    'VAT201 worksheet + SARS deadline calendar',
    'Client statements, receivables ageing & credit notes',
    'Late fees and 6-step reminder schedule',
    '100 AI actions a month (receipt scan + drafting)',
    'Full calculator suite: VAT, margin, break-even, PAYE',
    'Secure account sync (5 GB) & team access',
  ],
};

const PRO: PlanLimits = {
  tier: 'pro',
  name: 'Pro',
  shortName: 'Pro',
  segment: 'SMEs',
  order: 2,
  tagline: 'Advanced control for established, multi-project teams',
  priceZAR: 249,
  emoji: '🏢',
  targetAudience: 'Agencies and established SMEs running several projects at once',
  maxClients: null,
  maxEmployees: null,
  maxInvoicesPerMonth: null,
  maxEstimatesPerMonth: null,
  maxProjects: null,
  maxInventoryItems: null,
  maxTeamMembers: null,
  maxStorageMB: 25_000,
  maxEntities: 1,
  maxAiActionsPerMonth: 300,
  capabilities: {
    invoicing: true, estimates: true, recurringInvoices: true, paymentReminders: true, customBranding: true,
    clientCRM: true, timeTracking: true, attendanceGPS: true, payroll: true,
    projects: true, taskAssignment: true, expenseTracking: true, receiptCapture: true,
    inventoryBasic: true, inventoryLowStockAlerts: true, inventoryBarcode: true,
    multiCurrency: true, taxReports: true, profitLossReports: true, cashFlowForecasts: true,
    csvExport: true, pdfExport: true, quickBooksExport: false, bulkExport: true, apiAccess: false,
    cloudSync: true, automatedBackups: true, prioritySupport: true, dedicatedManager: false, teamAccess: true,
    multiEntity: false, approvalWorkflows: false, auditLogs: false, sso: false, rbac: false,
    sandboxEnvironment: false, scheduledExports: false, slaGuarantee: false,
    advancedCalculators: true, consolidatedReporting: false,
    clientStatements: true, ageingReports: true, whatsappDelivery: true,
    vat201Worksheet: true, taxCalendar: true, creditNotes: true,
    lateFees: true, aiActions: true,
  },
  unlockedTemplates: [
    'classic-ledger', 'mono-typewriter', 'mageplaza-bold', 'go-receipt',
    'rimiti-elegant', 'spr-statement', 'kimai-timesheet',
    'usgc-federal', 'edison-pro', 'anvil-letter',
  ],
  features: [
    'Everything in Starter',
    'Unlimited employees, projects, clients & inventory',
    'Barcode / SKU inventory controls',
    'Multi-currency invoicing',
    'Advanced VAT/tax, P&L & cash-flow forecasting',
    'Cash runway, capacity & growth planning tools',
    'Bulk data exports (CSV / PDF)',
    'All 10 professional invoice templates',
    '300 AI actions a month, across scanning and drafting',
    'Bank statement import (CSV / OFX) for reconciliation',
    'Priority support + team access',
    '25 GB cloud storage',
  ],
};

const ENTERPRISE: PlanLimits = {
  tier: 'enterprise',
  name: 'Enterprise',
  shortName: 'Enterprise',
  segment: 'Enterprises',
  order: 3,
  tagline: 'Organisation-grade governance for large, multi-entity teams',
  priceZAR: 499,
  emoji: '🛡️',
  targetAudience: 'Large organisations, groups and multi-entity companies',
  maxClients: null,
  maxEmployees: null,
  maxInvoicesPerMonth: null,
  maxEstimatesPerMonth: null,
  maxProjects: null,
  maxInventoryItems: null,
  maxTeamMembers: null,
  maxStorageMB: 100_000,
  maxEntities: 10,
  maxAiActionsPerMonth: null,
  capabilities: {
    invoicing: true, estimates: true, recurringInvoices: true, paymentReminders: true, customBranding: true,
    clientCRM: true, timeTracking: true, attendanceGPS: true, payroll: true,
    projects: true, taskAssignment: true, expenseTracking: true, receiptCapture: true,
    inventoryBasic: true, inventoryLowStockAlerts: true, inventoryBarcode: true,
    multiCurrency: true, taxReports: true, profitLossReports: true, cashFlowForecasts: true,
    csvExport: true, pdfExport: true, quickBooksExport: false, bulkExport: true, apiAccess: false,
    cloudSync: true, automatedBackups: true, prioritySupport: true, dedicatedManager: true, teamAccess: true,
    multiEntity: true, approvalWorkflows: true, auditLogs: true, sso: true, rbac: true,
    sandboxEnvironment: true, scheduledExports: true, slaGuarantee: true,
    advancedCalculators: true, consolidatedReporting: true,
    clientStatements: true, ageingReports: true, whatsappDelivery: true,
    vat201Worksheet: true, taxCalendar: true, creditNotes: true,
    lateFees: true, aiActions: true,
  },
  unlockedTemplates: [
    'classic-ledger', 'mono-typewriter', 'mageplaza-bold', 'go-receipt',
    'rimiti-elegant', 'spr-statement', 'kimai-timesheet',
    'usgc-federal', 'edison-pro', 'anvil-letter',
  ],
  features: [
    'Everything in Pro',
    'Up to 10 legal entities / branches in one workspace',
    'Consolidated group reporting across entities',
    'Role-based access control with granular permissions',
    'Configurable invoice approval workflows',
    'Full audit trail, filterable and export-ready',
    'Single sign-on (SAML / OIDC)',
    'Sandbox company for training and change testing',
    'Scheduled automated exports',
    'Unlimited AI actions and WhatsApp delivery volume',
    'Named success manager + uptime SLA',
  ],
};

/**
 * Capabilities that exist in the type system and in the UI's feature matrix
 * but are deliberately not sold on any tier today. Listing them explicitly
 * stops the entitlement tests from treating them as an accidental omission,
 * and gives the roadmap a single place to flip them on.
 */
export const UNSOLD_CAPABILITIES: (keyof PlanCapabilities)[] = [
  'quickBooksExport',
  'apiAccess',
];

export const PLANS: Record<SubscriptionTier, PlanLimits> = {
  free: FREE,
  growth: GROWTH,
  pro: PRO,
  enterprise: ENTERPRISE,
};

/** Paystack charge amounts are derived from the published ZAR plan prices. */
export const PAYSTACK_PLAN_AMOUNTS = {
  growth: PLANS.growth.priceZAR * 100,
  pro: PLANS.pro.priceZAR * 100,
  enterprise: PLANS.enterprise.priceZAR * 100,
} as const;

export const PLAN_ORDER: SubscriptionTier[] = ['free', 'growth', 'pro', 'enterprise'];

/** Tiers that require a paid Paystack checkout. */
export const PAID_TIERS: SubscriptionTier[] = ['growth', 'pro', 'enterprise'];

/** The tier the pricing UI highlights. */
export const FEATURED_TIER: SubscriptionTier = 'growth';

/** Human label including the segment, e.g. "Starter (SMEs)". */
export function planLabel(tier: SubscriptionTier): string {
  const plan = PLANS[tier] ?? PLANS.free;
  return plan.segment ? `${plan.name} - ${plan.segment}` : plan.name;
}

export function getPlan(tier: SubscriptionTier): PlanLimits {
  return PLANS[tier] || PLANS.free;
}

export function withinLimit(limit: number | null, count: number): boolean {
  if (limit === null) return true;
  return count < limit;
}

export function hasCapability(tier: SubscriptionTier, cap: keyof PlanCapabilities): boolean {
  return PLANS[tier]?.capabilities[cap] ?? false;
}

export function formatZAR(amount: number): string {
  if (amount === 0) return 'Free';
  return `R${amount.toFixed(0)}`;
}

export interface FeatureRow {
  category: string;
  label: string;
  values: Record<SubscriptionTier, string | boolean>;
}

export const FEATURE_MATRIX: FeatureRow[] = [
  // ---- Invoicing & estimates ----
  { category: 'Invoicing & Estimates', label: 'Active clients', values: { free: '3', growth: 'Unlimited', pro: 'Unlimited', enterprise: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Invoices per month', values: { free: '5', growth: 'Unlimited', pro: 'Unlimited', enterprise: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Estimates per month', values: { free: '3', growth: 'Unlimited', pro: 'Unlimited', enterprise: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Invoice templates', values: { free: '2', growth: '7', pro: 'All 10', enterprise: 'All 10' } },
  { category: 'Invoicing & Estimates', label: 'Recurring invoices', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Invoicing & Estimates', label: 'Automated payment reminders', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Invoicing & Estimates', label: 'Custom branding & logo', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Invoicing & Estimates', label: 'Invoice approval workflows', values: { free: false, growth: false, pro: false, enterprise: true } },
  { category: 'Invoicing & Estimates', label: 'Send invoices on WhatsApp', values: { free: true, growth: true, pro: true, enterprise: true } },
  { category: 'Invoicing & Estimates', label: 'Credit notes', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Invoicing & Estimates', label: 'Gapless invoice numbering', values: { free: true, growth: true, pro: true, enterprise: true } },

  // ---- People & payroll ----
  { category: 'People & Payroll', label: 'Client CRM', values: { free: 'Basic', growth: 'Full', pro: 'Full', enterprise: 'Full' } },
  { category: 'People & Payroll', label: 'Time tracking', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'People & Payroll', label: 'GPS attendance', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'People & Payroll', label: 'Payroll', values: { free: false, growth: 'Up to 5 staff', pro: 'Unlimited', enterprise: 'Unlimited' } },
  { category: 'People & Payroll', label: 'PAYE / UIF / SDL calculator', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'People & Payroll', label: 'Team & accountant access', values: { free: false, growth: '5 seats', pro: 'Unlimited', enterprise: 'Unlimited + RBAC' } },

  // ---- Operations ----
  { category: 'Operations', label: 'Projects', values: { free: '1', growth: '25', pro: 'Unlimited', enterprise: 'Unlimited' } },
  { category: 'Operations', label: 'Task assignment', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Operations', label: 'Expense tracking', values: { free: 'Basic', growth: 'Advanced', pro: 'Advanced', enterprise: 'Advanced' } },
  { category: 'Operations', label: 'Receipt capture', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Operations', label: 'Inventory items', values: { free: '10', growth: '250', pro: 'Unlimited', enterprise: 'Unlimited' } },
  { category: 'Operations', label: 'Low-stock alerts', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Operations', label: 'Barcode / SKU scanning', values: { free: false, growth: false, pro: true, enterprise: true } },
  { category: 'Operations', label: 'Legal entities / branches', values: { free: '1', growth: '1', pro: '1', enterprise: 'Up to 10' } },

  // ---- Collections ----
  { category: 'Collections', label: 'Client statements', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Collections', label: 'Receivables ageing (30/60/90+)', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Collections', label: 'Reminder schedule', values: { free: false, growth: '6 steps', pro: '6 steps', enterprise: 'Custom' } },
  { category: 'Collections', label: 'Late fees & interest', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Collections', label: 'Bank statement import', values: { free: false, growth: false, pro: 'CSV / OFX', enterprise: 'CSV / OFX' } },

  // ---- Finance & reporting ----
  { category: 'Finance & Reporting', label: 'Multi-currency', values: { free: false, growth: false, pro: true, enterprise: true } },
  { category: 'Finance & Reporting', label: 'VAT / tax reports', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Finance & Reporting', label: 'Profit & Loss', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Finance & Reporting', label: 'Cash-flow forecasting & runway', values: { free: false, growth: false, pro: true, enterprise: true } },
  { category: 'Finance & Reporting', label: 'Consolidated group reporting', values: { free: false, growth: false, pro: false, enterprise: true } },
  { category: 'Finance & Reporting', label: 'VAT201 worksheet', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Finance & Reporting', label: 'SARS deadline calendar', values: { free: 'View only', growth: true, pro: true, enterprise: true } },
  { category: 'Finance & Reporting', label: 'AI actions per month', values: { free: '0', growth: '100', pro: '300', enterprise: 'Unlimited' } },

  // ---- Calculators & planning tools ----
  { category: 'Calculators & Planning', label: 'VAT & quote calculators', values: { free: 'Basic', growth: 'Full', pro: 'Full', enterprise: 'Full' } },
  { category: 'Calculators & Planning', label: 'Margin & break-even tools', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Calculators & Planning', label: 'Freelance rate & capacity planner', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Calculators & Planning', label: 'Loan & finance calculator', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Calculators & Planning', label: 'Scenario planning & growth models', values: { free: false, growth: false, pro: true, enterprise: true } },

  // ---- Data & integrations ----
  { category: 'Data & Integrations', label: 'PDF & CSV export', values: { free: true, growth: true, pro: true, enterprise: true } },
  { category: 'Data & Integrations', label: 'Bulk data export', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Data & Integrations', label: 'Scheduled automated exports', values: { free: false, growth: false, pro: false, enterprise: true } },
  { category: 'Data & Integrations', label: 'Accounting export (QuickBooks)', values: { free: false, growth: false, pro: false, enterprise: false } },

  // ---- Security & governance ----
  { category: 'Security & Governance', label: 'Role-based access control', values: { free: false, growth: false, pro: false, enterprise: true } },
  { category: 'Security & Governance', label: 'Single sign-on (SAML / OIDC)', values: { free: false, growth: false, pro: false, enterprise: true } },
  { category: 'Security & Governance', label: 'Audit log & export', values: { free: false, growth: false, pro: false, enterprise: true } },
  { category: 'Security & Governance', label: 'Sandbox environment', values: { free: false, growth: false, pro: false, enterprise: true } },
  { category: 'Security & Governance', label: 'Uptime SLA', values: { free: false, growth: false, pro: false, enterprise: true } },

  // ---- Cloud & support ----
  { category: 'Cloud & Support', label: 'Storage', values: { free: '50 MB local', growth: '5 GB', pro: '25 GB', enterprise: '100 GB' } },
  { category: 'Cloud & Support', label: 'Cloud sync', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Cloud & Support', label: 'Automated backups', values: { free: false, growth: true, pro: true, enterprise: true } },
  { category: 'Cloud & Support', label: 'Priority support', values: { free: false, growth: false, pro: true, enterprise: true } },
  { category: 'Cloud & Support', label: 'Named success manager', values: { free: false, growth: false, pro: false, enterprise: true } },
];

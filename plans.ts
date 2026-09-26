// =====================================================================
// VELYNK · THREE-TIER SUBSCRIPTION MODEL
// =====================================================================
// Benchmarked against QuickBooks, FreshBooks, Wave, Zoho Books, Bookipi
// and Xero. Every capability that competitors gate behind a paid plan is
// gated identically here. Free tier is intentionally MINIMAL - just
// enough for a solo freelancer to send a few invoices - so growing
// businesses feel a natural pull toward Growth ($89) and Pro ($119).
// Mirrors the `plan_limits` reference table in supabase/schema.sql.
// =====================================================================

export type SubscriptionTier = 'free' | 'growth' | 'pro';

/** Capability flags - every gated feature in the app maps to one of these. */
export interface PlanCapabilities {
  // ---- Documents ----
  invoicing: boolean;
  estimates: boolean;
  recurringInvoices: boolean;
  paymentReminders: boolean;
  customBranding: boolean;

  // ---- People ----
  clientCRM: boolean;
  timeTracking: boolean;
  attendanceGPS: boolean;
  payroll: boolean;

  // ---- Operations ----
  projects: boolean;
  taskAssignment: boolean;
  expenseTracking: boolean;
  receiptCapture: boolean;
  inventoryBasic: boolean;
  inventoryLowStockAlerts: boolean;
  inventoryBarcode: boolean;

  // ---- Finance ----
  multiCurrency: boolean;
  taxReports: boolean;
  profitLossReports: boolean;
  cashFlowForecasts: boolean;

  // ---- Data & Integrations ----
  csvExport: boolean;
  pdfExport: boolean;
  quickBooksExport: boolean;
  bulkExport: boolean;
  apiAccess: boolean;

  // ---- Cloud & Support ----
  cloudSync: boolean;
  automatedBackups: boolean;
  prioritySupport: boolean;
  dedicatedManager: boolean;
  teamAccess: boolean;
}

export interface PlanLimits {
  tier: SubscriptionTier;
  name: string;
  tagline: string;
  priceZAR: number;
  emoji: string;
  targetAudience: string;

  // Numeric caps - null means "unlimited"
  maxClients: number | null;
  maxEmployees: number | null;
  maxInvoicesPerMonth: number | null;
  maxEstimatesPerMonth: number | null;
  maxProjects: number | null;
  maxInventoryItems: number | null;
  maxTeamMembers: number | null;
  maxStorageMB: number | null;

  capabilities: PlanCapabilities;

  // Marketing bullets shown on the pricing card
  features: string[];
  limitations?: string[];

  unlockedTemplates: string[];
}

// -----------------------------------------------------------------------
// FREE TIER - "The Hook"
// Solo freelancers, brand-new solopreneurs. Just enough to send an
// invoice and log an expense. Everything else nudges them upward.
// -----------------------------------------------------------------------
const FREE: PlanLimits = {
  tier: 'free',
  name: 'Free Tier',
  tagline: 'Core local tracking',
  priceZAR: 0,
  emoji: '\uD83D\uDCCA',
  targetAudience: 'Freelancers & brand-new solopreneurs',

  maxClients: 3,
  maxEmployees: 0,
  maxInvoicesPerMonth: 5,
  maxEstimatesPerMonth: 3,
  maxProjects: 1,
  maxInventoryItems: 10,
  maxTeamMembers: 1,
  maxStorageMB: 50,

  capabilities: {
    invoicing: true,
    estimates: true,
    recurringInvoices: false,
    paymentReminders: false,
    customBranding: false,

    clientCRM: true,
    timeTracking: false,
    attendanceGPS: false,
    payroll: false,

    projects: true,
    taskAssignment: false,
    expenseTracking: true,
    receiptCapture: false,
    inventoryBasic: true,
    inventoryLowStockAlerts: false,
    inventoryBarcode: false,

    multiCurrency: false,
    taxReports: false,
    profitLossReports: false,
    cashFlowForecasts: false,

    csvExport: true,
    pdfExport: true,
    quickBooksExport: false,
    bulkExport: false,
    apiAccess: false,

    cloudSync: false,
    automatedBackups: false,
    prioritySupport: false,
    dedicatedManager: false,
    teamAccess: false,
  },

  unlockedTemplates: ['classic-ledger', 'mono-typewriter'],

  features: [
    'Basic invoicing (up to 3 active clients)',
    'Up to 5 invoices / 3 estimates per month',
    'Standard expense and income logging',
    '2 free invoice templates',
    'Local device storage (50 MB)',
    'PDF & CSV export',
  ],
  limitations: [
    'No cloud sync or backups',
    'No payroll or time tracking',
    'No recurring invoices or reminders',
    'Manual entries only',
  ],
};

// -----------------------------------------------------------------------
// GROWTH PLAN - "The Sweet Spot"
// Small teams that need automation, a real client base and staff
// management. This is the plan Velynk actively steers users toward.
// -----------------------------------------------------------------------
const GROWTH: PlanLimits = {
  tier: 'growth',
  name: 'Growth Plan',
  tagline: 'Full automation & team',
  priceZAR: 89,
  emoji: '\uD83D\uDE80',
  targetAudience: 'Growing businesses & small teams',

  maxClients: null,
  maxEmployees: 5,
  maxInvoicesPerMonth: null,
  maxEstimatesPerMonth: null,
  maxProjects: 25,
  maxInventoryItems: 250,
  maxTeamMembers: 5,
  maxStorageMB: 5_000,

  capabilities: {
    invoicing: true,
    estimates: true,
    recurringInvoices: true,
    paymentReminders: true,
    customBranding: true,

    clientCRM: true,
    timeTracking: true,
    attendanceGPS: true,
    payroll: true,

    projects: true,
    taskAssignment: true,
    expenseTracking: true,
    receiptCapture: true,
    inventoryBasic: true,
    inventoryLowStockAlerts: true,
    inventoryBarcode: false,

    multiCurrency: false,
    taxReports: true,
    profitLossReports: true,
    cashFlowForecasts: false,

    csvExport: true,
    pdfExport: true,
    quickBooksExport: false,
    bulkExport: true,
    apiAccess: false,

    cloudSync: true,
    automatedBackups: true,
    prioritySupport: false,
    dedicatedManager: false,
    teamAccess: true,
  },

  unlockedTemplates: [
    'classic-ledger', 'mono-typewriter', 'mageplaza-bold',
    'go-receipt', 'rimiti-elegant', 'spr-statement', 'kimai-timesheet',
  ],

  features: [
    'Everything in Free, plus:',
    'Unlimited clients, invoices & estimates',
    'Time & Attendance + Payroll (up to 5 employees)',
    'Automated recurring invoices & payment reminders',
    'Custom branding & logo on invoices',
    'Basic P&L and tax reports',
    '7 premium invoice templates',
    'Cloud sync + automated daily backups (5 GB)',
    'GPS-verified clock in/out',
    'Receipt photo capture',
  ],
};

// -----------------------------------------------------------------------
// PRO / ENTERPRISE - "The Scaler"
// Established agencies and multi-project companies. Everything is
// unlimited, plus enterprise-grade exports and support.
// -----------------------------------------------------------------------
const PRO: PlanLimits = {
  tier: 'pro',
  name: 'Pro / Enterprise',
  tagline: 'Unlimited scale + exports',
  priceZAR: 119,
  emoji: '\uD83C\uDFE2',
  targetAudience: 'Established agencies & multi-project companies',

  maxClients: null,
  maxEmployees: null,
  maxInvoicesPerMonth: null,
  maxEstimatesPerMonth: null,
  maxProjects: null,
  maxInventoryItems: null,
  maxTeamMembers: null,
  maxStorageMB: null,

  capabilities: {
    invoicing: true,
    estimates: true,
    recurringInvoices: true,
    paymentReminders: true,
    customBranding: true,

    clientCRM: true,
    timeTracking: true,
    attendanceGPS: true,
    payroll: true,

    projects: true,
    taskAssignment: true,
    expenseTracking: true,
    receiptCapture: true,
    inventoryBasic: true,
    inventoryLowStockAlerts: true,
    inventoryBarcode: true,

    multiCurrency: true,
    taxReports: true,
    profitLossReports: true,
    cashFlowForecasts: true,

    csvExport: true,
    pdfExport: true,
    quickBooksExport: true,
    bulkExport: true,
    apiAccess: true,

    cloudSync: true,
    automatedBackups: true,
    prioritySupport: true,
    dedicatedManager: true,
    teamAccess: true,
  },

  unlockedTemplates: [
    'classic-ledger', 'mono-typewriter', 'mageplaza-bold', 'go-receipt',
    'rimiti-elegant', 'spr-statement', 'kimai-timesheet',
    'usgc-federal', 'edison-pro', 'anvil-letter',
  ],

  features: [
    'Everything in Growth, plus:',
    'Unlimited employees, projects, clients & inventory',
    'Advanced inventory tracking with low-stock alerts',
    'Barcode scanning & SKU management',
    'Multi-currency support with live FX rates',
    'Advanced tax reporting (VAT, GST, Sales Tax)',
    'Cash-flow forecasts & financial projections',
    'One-click PDF / CSV / QuickBooks exports',
    'API access for custom integrations',
    'All 10 premium invoice templates',
    'Priority support + dedicated account manager',
    'Unlimited cloud storage',
  ],
};

export const PLANS: Record<SubscriptionTier, PlanLimits> = {
  free: FREE,
  growth: GROWTH,
  pro: PRO,
};

export const PLAN_ORDER: SubscriptionTier[] = ['free', 'growth', 'pro'];

export function getPlan(tier: SubscriptionTier): PlanLimits {
  return PLANS[tier] || PLANS.free;
}

/** Returns true if `count` is still within the plan's limit for a given resource. */
export function withinLimit(limit: number | null, count: number): boolean {
  if (limit === null) return true;
  return count < limit;
}

/** Guard for capability-based features. */
export function hasCapability(tier: SubscriptionTier, cap: keyof PlanCapabilities): boolean {
  return PLANS[tier]?.capabilities[cap] ?? false;
}

export function formatZAR(amount: number): string {
  if (amount === 0) return 'Free';
  return `ZAR ${amount.toFixed(0)}`;
}

// -----------------------------------------------------------------------
// FEATURE COMPARISON MATRIX
// Used by the "Plans & Billing" screen to render a side-by-side table
// so users can see exactly what unlocks at each tier.
// -----------------------------------------------------------------------
export interface FeatureRow {
  category: string;
  label: string;
  values: Record<SubscriptionTier, string | boolean>;
}

export const FEATURE_MATRIX: FeatureRow[] = [
  // Documents
  { category: 'Invoicing & Estimates', label: 'Active clients', values: { free: '3', growth: 'Unlimited', pro: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Invoices per month', values: { free: '5', growth: 'Unlimited', pro: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Estimates per month', values: { free: '3', growth: 'Unlimited', pro: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Invoice templates', values: { free: '2', growth: '7', pro: 'All 10' } },
  { category: 'Invoicing & Estimates', label: 'Recurring invoices', values: { free: false, growth: true, pro: true } },
  { category: 'Invoicing & Estimates', label: 'Automated payment reminders', values: { free: false, growth: true, pro: true } },
  { category: 'Invoicing & Estimates', label: 'Custom branding & logo', values: { free: false, growth: true, pro: true } },

  // People
  { category: 'People & Payroll', label: 'Client CRM', values: { free: 'Basic', growth: 'Full', pro: 'Full' } },
  { category: 'People & Payroll', label: 'Time tracking', values: { free: false, growth: true, pro: true } },
  { category: 'People & Payroll', label: 'GPS-verified attendance', values: { free: false, growth: true, pro: true } },
  { category: 'People & Payroll', label: 'Payroll module', values: { free: false, growth: 'Up to 5 staff', pro: 'Unlimited' } },

  // Operations
  { category: 'Operations', label: 'Projects', values: { free: '1', growth: '25', pro: 'Unlimited' } },
  { category: 'Operations', label: 'Task assignment', values: { free: false, growth: true, pro: true } },
  { category: 'Operations', label: 'Expense tracking', values: { free: 'Basic', growth: 'Advanced', pro: 'Advanced' } },
  { category: 'Operations', label: 'Receipt photo capture', values: { free: false, growth: true, pro: true } },
  { category: 'Operations', label: 'Inventory items', values: { free: '10', growth: '250', pro: 'Unlimited' } },
  { category: 'Operations', label: 'Low-stock alerts', values: { free: false, growth: true, pro: true } },
  { category: 'Operations', label: 'Barcode / SKU scanning', values: { free: false, growth: false, pro: true } },

  // Finance
  { category: 'Finance & Reporting', label: 'Multi-currency', values: { free: false, growth: false, pro: true } },
  { category: 'Finance & Reporting', label: 'Tax reports (VAT/GST/Sales)', values: { free: false, growth: 'Basic', pro: 'Advanced' } },
  { category: 'Finance & Reporting', label: 'Profit & Loss statements', values: { free: false, growth: true, pro: true } },
  { category: 'Finance & Reporting', label: 'Cash-flow forecasts', values: { free: false, growth: false, pro: true } },

  // Data
  { category: 'Data & Integrations', label: 'PDF export', values: { free: true, growth: true, pro: true } },
  { category: 'Data & Integrations', label: 'CSV export', values: { free: true, growth: true, pro: true } },
  { category: 'Data & Integrations', label: 'QuickBooks-ready export', values: { free: false, growth: false, pro: true } },
  { category: 'Data & Integrations', label: 'Bulk export', values: { free: false, growth: true, pro: true } },
  { category: 'Data & Integrations', label: 'REST API access', values: { free: false, growth: false, pro: true } },

  // Cloud & Support
  { category: 'Cloud & Support', label: 'Storage', values: { free: '50 MB', growth: '5 GB', pro: 'Unlimited' } },
  { category: 'Cloud & Support', label: 'Cloud sync across devices', values: { free: false, growth: true, pro: true } },
  { category: 'Cloud & Support', label: 'Automated daily backups', values: { free: false, growth: true, pro: true } },
  { category: 'Cloud & Support', label: 'Priority support', values: { free: false, growth: false, pro: true } },
  { category: 'Cloud & Support', label: 'Dedicated account manager', values: { free: false, growth: false, pro: true } },
];

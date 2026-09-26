// =====================================================================
// VELYNK · THREE-TIER SUBSCRIPTION MODEL
// =====================================================================
// Product-pricing refresh: September 2026.
// Benchmarked against current South African pricing for Zoho Books,
// Xero and QuickBooks, plus global Invoice Ninja / FreshBooks patterns.
// Velynk keeps the free entry point useful while pricing paid plans
// materially below the large-suite alternatives.
// =====================================================================

export type SubscriptionTier = 'free' | 'growth' | 'pro';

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
  capabilities: PlanCapabilities;
  features: string[];
  limitations?: string[];
  unlockedTemplates: string[];
}

const FREE: PlanLimits = {
  tier: 'free',
  name: 'Free',
  tagline: 'Start without risk',
  priceZAR: 0,
  emoji: '📊',
  targetAudience: 'Freelancers, side-hustles & micro businesses',
  maxClients: 3,
  maxEmployees: 0,
  maxInvoicesPerMonth: 5,
  maxEstimatesPerMonth: 3,
  maxProjects: 1,
  maxInventoryItems: 10,
  maxTeamMembers: 1,
  maxStorageMB: 50,
  capabilities: {
    invoicing: true, estimates: true, recurringInvoices: false, paymentReminders: false, customBranding: false,
    clientCRM: true, timeTracking: false, attendanceGPS: false, payroll: false,
    projects: true, taskAssignment: false, expenseTracking: true, receiptCapture: false,
    inventoryBasic: true, inventoryLowStockAlerts: false, inventoryBarcode: false,
    multiCurrency: false, taxReports: false, profitLossReports: false, cashFlowForecasts: false,
    csvExport: true, pdfExport: true, quickBooksExport: false, bulkExport: false, apiAccess: false,
    cloudSync: false, automatedBackups: false, prioritySupport: false, dedicatedManager: false, teamAccess: false,
  },
  unlockedTemplates: ['classic-ledger', 'mono-typewriter'],
  features: [
    'Professional invoicing for up to 3 clients',
    '5 invoices + 3 estimates per month',
    'Expense & income tracking',
    '2 invoice templates',
    'Local device storage (50 MB)',
    'PDF & CSV export',
    'Public invoice viewing',
  ],
  limitations: [
    'No recurring billing or automated reminders',
    'No payroll, time tracking or cloud sync',
    'No receipt scanning or advanced reporting',
  ],
};

const GROWTH: PlanLimits = {
  tier: 'growth',
  name: 'Starter',
  tagline: 'Everything a growing solo business needs',
  priceZAR: 59,
  emoji: '🚀',
  targetAudience: 'Freelancers, consultants & small businesses',
  maxClients: null,
  maxEmployees: 5,
  maxInvoicesPerMonth: null,
  maxEstimatesPerMonth: null,
  maxProjects: 25,
  maxInventoryItems: 250,
  maxTeamMembers: 5,
  maxStorageMB: 5_000,
  capabilities: {
    invoicing: true, estimates: true, recurringInvoices: true, paymentReminders: true, customBranding: true,
    clientCRM: true, timeTracking: true, attendanceGPS: true, payroll: true,
    projects: true, taskAssignment: true, expenseTracking: true, receiptCapture: true,
    inventoryBasic: true, inventoryLowStockAlerts: true, inventoryBarcode: false,
    multiCurrency: false, taxReports: true, profitLossReports: true, cashFlowForecasts: false,
    csvExport: true, pdfExport: true, quickBooksExport: false, bulkExport: true, apiAccess: false,
    cloudSync: true, automatedBackups: true, prioritySupport: false, dedicatedManager: false, teamAccess: true,
  },
  unlockedTemplates: [
    'classic-ledger', 'mono-typewriter', 'mageplaza-bold',
    'go-receipt', 'rimiti-elegant', 'spr-statement', 'kimai-timesheet',
  ],
  features: [
    'Everything in Free',
    'Unlimited clients, invoices & estimates',
    'Recurring invoices + automated payment reminders',
    'Custom branding & 7 professional templates',
    'Time, GPS attendance & payroll for up to 5 employees',
    'Projects, tasks, expenses & receipt capture',
    'Inventory with low-stock alerts (250 items)',
    'P&L + VAT/tax reporting',
    'Cloud sync + automated daily backups (5 GB)',
    'Bulk PDF/CSV export',
  ],
};

const PRO: PlanLimits = {
  tier: 'pro',
  name: 'Pro',
  tagline: 'Advanced control for established teams',
  priceZAR: 149,
  emoji: '🏢',
  targetAudience: 'Agencies, multi-project teams & growing companies',
  maxClients: null,
  maxEmployees: null,
  maxInvoicesPerMonth: null,
  maxEstimatesPerMonth: null,
  maxProjects: null,
  maxInventoryItems: null,
  maxTeamMembers: null,
  maxStorageMB: null,
  capabilities: {
    invoicing: true, estimates: true, recurringInvoices: true, paymentReminders: true, customBranding: true,
    clientCRM: true, timeTracking: true, attendanceGPS: true, payroll: true,
    projects: true, taskAssignment: true, expenseTracking: true, receiptCapture: true,
    inventoryBasic: true, inventoryLowStockAlerts: true, inventoryBarcode: true,
    multiCurrency: true, taxReports: true, profitLossReports: true, cashFlowForecasts: true,
    csvExport: true, pdfExport: true, quickBooksExport: true, bulkExport: true, apiAccess: true,
    cloudSync: true, automatedBackups: true, prioritySupport: true, dedicatedManager: false, teamAccess: true,
  },
  unlockedTemplates: [
    'classic-ledger', 'mono-typewriter', 'mageplaza-bold', 'go-receipt',
    'rimiti-elegant', 'spr-statement', 'kimai-timesheet',
    'usgc-federal', 'edison-pro', 'anvil-letter',
  ],
  features: [
    'Everything in Starter',
    'Unlimited employees, projects, clients & inventory',
    'Barcode/SKU inventory controls',
    'Multi-currency + live FX support',
    'Advanced VAT/tax, P&L & cash-flow forecasting',
    'QuickBooks-ready + bulk data exports',
    'REST API access for integrations',
    'All 10 professional invoice templates',
    'Priority support + team access',
    'Unlimited cloud storage',
  ],
};

export const PLANS: Record<SubscriptionTier, PlanLimits> = { free: FREE, growth: GROWTH, pro: PRO };
export const PLAN_ORDER: SubscriptionTier[] = ['free', 'growth', 'pro'];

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
  return `ZAR ${amount.toFixed(0)}`;
}

export interface FeatureRow {
  category: string;
  label: string;
  values: Record<SubscriptionTier, string | boolean>;
}

export const FEATURE_MATRIX: FeatureRow[] = [
  { category: 'Invoicing & Estimates', label: 'Active clients', values: { free: '3', growth: 'Unlimited', pro: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Invoices per month', values: { free: '5', growth: 'Unlimited', pro: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Estimates per month', values: { free: '3', growth: 'Unlimited', pro: 'Unlimited' } },
  { category: 'Invoicing & Estimates', label: 'Invoice templates', values: { free: '2', growth: '7', pro: 'All 10' } },
  { category: 'Invoicing & Estimates', label: 'Recurring invoices', values: { free: false, growth: true, pro: true } },
  { category: 'Invoicing & Estimates', label: 'Automated payment reminders', values: { free: false, growth: true, pro: true } },
  { category: 'Invoicing & Estimates', label: 'Custom branding & logo', values: { free: false, growth: true, pro: true } },
  { category: 'People & Payroll', label: 'Client CRM', values: { free: 'Basic', growth: 'Full', pro: 'Full' } },
  { category: 'People & Payroll', label: 'Time tracking', values: { free: false, growth: true, pro: true } },
  { category: 'People & Payroll', label: 'GPS attendance', values: { free: false, growth: true, pro: true } },
  { category: 'People & Payroll', label: 'Payroll', values: { free: false, growth: 'Up to 5 staff', pro: 'Unlimited' } },
  { category: 'Operations', label: 'Projects', values: { free: '1', growth: '25', pro: 'Unlimited' } },
  { category: 'Operations', label: 'Task assignment', values: { free: false, growth: true, pro: true } },
  { category: 'Operations', label: 'Expense tracking', values: { free: 'Basic', growth: 'Advanced', pro: 'Advanced' } },
  { category: 'Operations', label: 'Receipt capture', values: { free: false, growth: true, pro: true } },
  { category: 'Operations', label: 'Inventory items', values: { free: '10', growth: '250', pro: 'Unlimited' } },
  { category: 'Operations', label: 'Low-stock alerts', values: { free: false, growth: true, pro: true } },
  { category: 'Operations', label: 'Barcode / SKU scanning', values: { free: false, growth: false, pro: true } },
  { category: 'Finance & Reporting', label: 'Multi-currency', values: { free: false, growth: false, pro: true } },
  { category: 'Finance & Reporting', label: 'VAT / tax reports', values: { free: false, growth: true, pro: true } },
  { category: 'Finance & Reporting', label: 'Profit & Loss', values: { free: false, growth: true, pro: true } },
  { category: 'Finance & Reporting', label: 'Cash-flow forecasting', values: { free: false, growth: false, pro: true } },
  { category: 'Data & Integrations', label: 'PDF & CSV export', values: { free: true, growth: true, pro: true } },
  { category: 'Data & Integrations', label: 'QuickBooks-ready export', values: { free: false, growth: false, pro: true } },
  { category: 'Data & Integrations', label: 'Bulk export', values: { free: false, growth: true, pro: true } },
  { category: 'Data & Integrations', label: 'REST API', values: { free: false, growth: false, pro: true } },
  { category: 'Cloud & Support', label: 'Storage', values: { free: '50 MB local', growth: '5 GB', pro: 'Unlimited' } },
  { category: 'Cloud & Support', label: 'Cloud sync', values: { free: false, growth: true, pro: true } },
  { category: 'Cloud & Support', label: 'Automated backups', values: { free: false, growth: true, pro: true } },
  { category: 'Cloud & Support', label: 'Priority support', values: { free: false, growth: false, pro: true } },
  { category: 'Cloud & Support', label: 'Team access', values: { free: false, growth: true, pro: true } },
];

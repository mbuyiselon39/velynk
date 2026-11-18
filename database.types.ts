// TypeScript type definitions mirroring supabase/schema.sql
// Regenerate with `supabase gen types typescript` once your project is live
// for a fully generated, always-in-sync version of this file.

export type SubscriptionTier = 'free' | 'growth' | 'pro' | 'enterprise';
export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
export type EstimateStatus = 'draft' | 'sent' | 'accepted' | 'rejected' | 'converted';
export type RecurringFrequency = 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type PayType = 'hourly' | 'salary';
export type EmployeeStatus = 'active' | 'inactive' | 'terminated';
export type AttendanceStatus = 'present' | 'absent' | 'late' | 'half-day' | 'holiday' | 'leave';
export type AttendanceMethod = 'gps' | 'face' | 'manual' | 'qr';
export type PayrollStatus = 'draft' | 'approved' | 'paid';
export type ProjectStatus = 'active' | 'completed' | 'on-hold' | 'cancelled';
export type PriorityLevel = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'todo' | 'in-progress' | 'review' | 'done';
export type ExpenseStatus = 'pending' | 'approved' | 'reimbursed';

export interface ProfileRow {
  id: string;
  business_name: string;
  logo_url: string;
  address: string;
  email: string;
  phone: string;
  website: string;
  tax_id: string;
  currency: string;
  date_format: string;
  timezone: string;
  industry: string;
  registration_number: string;
  created_at: string;
  updated_at: string;
}

export interface PlanLimitRow {
  tier: SubscriptionTier;
  display_name: string;
  price_zar: number;
  max_clients: number | null;
  max_employees: number | null;
  max_invoices: number | null;
  max_projects: number | null;
  max_inventory_items: number | null;
  allow_recurring: boolean;
  allow_multi_currency: boolean;
  allow_advanced_reports: boolean;
  allow_data_export: boolean;
  features: string[];
}

export interface SubscriptionRow {
  id: string;
  user_id: string;
  tier: SubscriptionTier;
  status: SubscriptionStatus;
  unlocked_templates: string[];
  current_period_start: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export interface ClientRow {
  id: string;
  user_id: string;
  name: string;
  company: string;
  address: string;
  email: string;
  phone: string;
  tax_id: string;
  notes: string;
  total_billed: number;
  created_at: string;
  updated_at: string;
}

export interface InvoiceRow {
  id: string;
  user_id: string;
  client_id: string | null;
  number: string;
  date: string;
  due_date: string | null;
  notes: string;
  terms: string;
  status: InvoiceStatus;
  paid_at: string | null;
  payment_method: string;
  recurring: boolean;
  recurring_frequency: RecurringFrequency | null;
  created_at: string;
  updated_at: string;
}

export interface InvoiceItemRow {
  id: string;
  invoice_id: string;
  user_id: string;
  description: string;
  quantity: number;
  rate: number;
  tax_rate: number;
  discount: number;
  unit: string;
  position: number;
}

export interface EstimateRow {
  id: string;
  user_id: string;
  client_id: string | null;
  number: string;
  date: string;
  expiry_date: string | null;
  notes: string;
  status: EstimateStatus;
  total: number;
  created_at: string;
  updated_at: string;
}

export interface EstimateItemRow {
  id: string;
  estimate_id: string;
  user_id: string;
  description: string;
  quantity: number;
  rate: number;
  tax_rate: number;
  discount: number;
  unit: string;
  position: number;
}

export interface EmployeeRow {
  id: string;
  user_id: string;
  name: string;
  email: string;
  phone: string;
  position: string;
  department: string;
  hourly_rate: number;
  salary: number;
  pay_type: PayType;
  start_date: string;
  employee_code: string;
  address: string;
  emergency_contact: string;
  bank_account: string;
  tax_id: string;
  status: EmployeeStatus;
  avatar_url: string;
  created_at: string;
  updated_at: string;
}

export interface TimeEntryRow {
  id: string;
  user_id: string;
  employee_id: string | null;
  date: string;
  clock_in: string;
  clock_out: string | null;
  break_minutes: number;
  project_id: string | null;
  task_id: string | null;
  notes: string;
  location: Record<string, unknown>;
  verified: boolean;
  created_at: string;
}

export interface AttendanceRecordRow {
  id: string;
  user_id: string;
  employee_id: string | null;
  date: string;
  status: AttendanceStatus;
  check_in: string;
  check_out: string;
  location: string;
  verified: boolean;
  method: AttendanceMethod;
  notes: string;
  created_at: string;
}

export interface PayrollRow {
  id: string;
  user_id: string;
  employee_id: string | null;
  period_start: string;
  period_end: string;
  total_hours: number;
  regular_hours: number;
  overtime_hours: number;
  double_time_hours: number;
  gross_pay: number;
  net_pay: number;
  status: PayrollStatus;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PayrollDeductionRow {
  id: string;
  payroll_id: string;
  user_id: string;
  type: string;
  label: string;
  amount: number;
  percentage: number;
}

export interface ProjectRow {
  id: string;
  user_id: string;
  client_id: string | null;
  name: string;
  description: string;
  start_date: string | null;
  end_date: string | null;
  budget: number;
  spent: number;
  status: ProjectStatus;
  priority: PriorityLevel;
  created_at: string;
  updated_at: string;
}

export interface TaskRow {
  id: string;
  project_id: string;
  user_id: string;
  assignee_id: string | null;
  name: string;
  description: string;
  due_date: string | null;
  status: TaskStatus;
  priority: PriorityLevel;
  estimated_hours: number;
  logged_hours: number;
  created_at: string;
  updated_at: string;
}

export interface ExpenseRow {
  id: string;
  user_id: string;
  project_id: string | null;
  client_id: string | null;
  category: string;
  amount: number;
  date: string;
  description: string;
  receipt_url: string;
  billable: boolean;
  reimbursable: boolean;
  paid_by: string;
  status: ExpenseStatus;
  created_at: string;
  updated_at: string;
}

export interface InventoryItemRow {
  id: string;
  user_id: string;
  name: string;
  sku: string;
  category: string;
  quantity: number;
  min_quantity: number;
  unit_price: number;
  cost_price: number;
  supplier: string;
  location: string;
  description: string;
  image_url: string;
  created_at: string;
  updated_at: string;
}

export interface AuditLogRow {
  id: number;
  user_id: string;
  table_name: string;
  record_id: string | null;
  action: 'insert' | 'update' | 'delete';
  changed_data: Record<string, unknown> | null;
  created_at: string;
}

export interface DashboardStatsRow {
  user_id: string;
  total_clients: number;
  total_invoices: number;
  total_revenue: number;
  total_expenses: number;
  active_employees: number;
  active_projects: number;
  low_stock_items: number;
}

// Minimal Supabase `Database` generic shape used by createClient<Database>()
export interface Database {
  public: {
    Tables: {
      profiles: { Row: ProfileRow; Insert: Partial<ProfileRow> & { id: string }; Update: Partial<ProfileRow> };
      plan_limits: { Row: PlanLimitRow; Insert: PlanLimitRow; Update: Partial<PlanLimitRow> };
      subscriptions: { Row: SubscriptionRow; Insert: Partial<SubscriptionRow> & { user_id: string }; Update: Partial<SubscriptionRow> };
      clients: { Row: ClientRow; Insert: Partial<ClientRow> & { user_id: string; name: string }; Update: Partial<ClientRow> };
      invoices: { Row: InvoiceRow; Insert: Partial<InvoiceRow> & { user_id: string; number: string }; Update: Partial<InvoiceRow> };
      invoice_items: { Row: InvoiceItemRow; Insert: Partial<InvoiceItemRow> & { invoice_id: string; user_id: string }; Update: Partial<InvoiceItemRow> };
      estimates: { Row: EstimateRow; Insert: Partial<EstimateRow> & { user_id: string; number: string }; Update: Partial<EstimateRow> };
      estimate_items: { Row: EstimateItemRow; Insert: Partial<EstimateItemRow> & { estimate_id: string; user_id: string }; Update: Partial<EstimateItemRow> };
      employees: { Row: EmployeeRow; Insert: Partial<EmployeeRow> & { user_id: string; name: string }; Update: Partial<EmployeeRow> };
      time_entries: { Row: TimeEntryRow; Insert: Partial<TimeEntryRow> & { user_id: string; clock_in: string }; Update: Partial<TimeEntryRow> };
      attendance_records: { Row: AttendanceRecordRow; Insert: Partial<AttendanceRecordRow> & { user_id: string }; Update: Partial<AttendanceRecordRow> };
      payrolls: { Row: PayrollRow; Insert: Partial<PayrollRow> & { user_id: string; period_start: string; period_end: string }; Update: Partial<PayrollRow> };
      payroll_deductions: { Row: PayrollDeductionRow; Insert: Partial<PayrollDeductionRow> & { payroll_id: string; user_id: string; label: string }; Update: Partial<PayrollDeductionRow> };
      projects: { Row: ProjectRow; Insert: Partial<ProjectRow> & { user_id: string; name: string }; Update: Partial<ProjectRow> };
      tasks: { Row: TaskRow; Insert: Partial<TaskRow> & { project_id: string; user_id: string; name: string }; Update: Partial<TaskRow> };
      expenses: { Row: ExpenseRow; Insert: Partial<ExpenseRow> & { user_id: string }; Update: Partial<ExpenseRow> };
      inventory_items: { Row: InventoryItemRow; Insert: Partial<InventoryItemRow> & { user_id: string; name: string }; Update: Partial<InventoryItemRow> };
      audit_logs: { Row: AuditLogRow; Insert: Partial<AuditLogRow> & { user_id: string; table_name: string; action: string }; Update: never };
    };
    Views: {
      dashboard_stats: { Row: DashboardStatsRow };
    };
  };
}

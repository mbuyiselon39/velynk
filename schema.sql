-- =====================================================================
-- VELYNK · PRODUCTION DATABASE SCHEMA (Supabase / Postgres)
-- =====================================================================
-- This schema powers every module in the Velynk UI: business profiles,
-- clients, invoices, estimates, employees, time & attendance, payroll,
-- projects/tasks, expenses, inventory, and subscription billing tiers.
--
-- SECURITY MODEL
-- ----------------------------------------------------------------------
-- Velynk is multi-tenant: every business owner is a Supabase Auth user
-- (auth.users). Every business-data table carries a `user_id` column
-- that references auth.users(id). Row Level Security (RLS) is enabled
-- on every table, and every policy scopes reads/writes to
-- `auth.uid() = user_id`, so a user can only ever see or mutate rows
-- that belong to their own account - enforced at the database layer,
-- not just in application code. This also holds for child rows
-- (invoice_items, estimate_items, tasks, payroll_deductions) which
-- are denormalized with their own `user_id` column for fast, simple
-- RLS checks and indexing (no cross-table joins required at query time).
--
-- HOW TO DEPLOY
-- ----------------------------------------------------------------------
-- 1. Create a new Supabase project.
-- 2. Open the SQL editor and run this file (schema.sql) once.
-- 3. Run seed.sql to load reference/plan data (safe to re-run).
-- 4. Copy your Project URL + anon public key into your Cloudflare Pages
--    environment variables as VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.
-- =====================================================================

-- ---------------------------------------------------------------------
-- EXTENSIONS
-- ---------------------------------------------------------------------
create extension if not exists "pgcrypto";      -- gen_random_uuid()
create extension if not exists "uuid-ossp";

-- ---------------------------------------------------------------------
-- ENUM TYPES
-- ---------------------------------------------------------------------
do $$ begin
  create type subscription_tier as enum ('free', 'growth', 'pro', 'enterprise');
exception when duplicate_object then null; end $$;

do $$ begin
  create type subscription_status as enum ('active', 'trialing', 'past_due', 'canceled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type invoice_status as enum ('draft', 'sent', 'paid', 'overdue', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type estimate_status as enum ('draft', 'sent', 'accepted', 'rejected', 'converted');
exception when duplicate_object then null; end $$;

do $$ begin
  create type recurring_frequency as enum ('weekly', 'monthly', 'quarterly', 'yearly');
exception when duplicate_object then null; end $$;

do $$ begin
  create type pay_type as enum ('hourly', 'salary');
exception when duplicate_object then null; end $$;

do $$ begin
  create type employee_status as enum ('active', 'inactive', 'terminated');
exception when duplicate_object then null; end $$;

do $$ begin
  create type attendance_status as enum ('present', 'absent', 'late', 'half-day', 'holiday', 'leave');
exception when duplicate_object then null; end $$;

do $$ begin
  create type attendance_method as enum ('gps', 'face', 'manual', 'qr');
exception when duplicate_object then null; end $$;

do $$ begin
  create type payroll_status as enum ('draft', 'approved', 'paid');
exception when duplicate_object then null; end $$;

do $$ begin
  create type project_status as enum ('active', 'completed', 'on-hold', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type priority_level as enum ('low', 'medium', 'high', 'urgent');
exception when duplicate_object then null; end $$;

do $$ begin
  create type task_status as enum ('todo', 'in-progress', 'review', 'done');
exception when duplicate_object then null; end $$;

do $$ begin
  create type expense_status as enum ('pending', 'approved', 'reimbursed');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------------
-- UTILITY: updated_at trigger function
-- ---------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Optional TOTP MFA is enforced at the database boundary for accounts
-- that have a verified authenticator. Accounts without a verified factor
-- continue to use the normal authenticated RLS path.
create or replace function public.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $mfa$
  select case
    when exists (
      select 1
      from auth.mfa_factors
      where user_id = auth.uid()
        and status = 'verified'
    )
    then coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    else true
  end;
$mfa$;

revoke all on function public.mfa_satisfied() from public, anon;
grant execute on function public.mfa_satisfied() to authenticated;

-- =====================================================================
-- 1. PROFILES (1:1 with auth.users) - the "Business Profile" screen
-- =====================================================================
create table if not exists public.profiles (
  id                    uuid primary key references auth.users(id) on delete cascade,
  business_name         text not null default '',
  logo_url              text default '',
  address               text default '',
  email                 text default '',
  phone                 text default '',
  website               text default '',
  tax_id                text default '',
  currency              text default 'ZAR',
  date_format           text default 'DD/MM/YYYY',
  timezone              text default 'Africa/Johannesburg',
  industry              text default '',
  registration_number   text default '',
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete using (auth.uid() = id);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function set_updated_at();

-- =====================================================================
-- 2. PLAN LIMITS (reference table - readable by everyone, no RLS lock)
-- =====================================================================
create table if not exists public.plan_limits (
  tier                  subscription_tier primary key,
  display_name          text not null,
  price_zar             numeric(10,2) not null default 0,
  max_clients           integer,        -- null = unlimited
  max_employees         integer,        -- null = unlimited
  max_invoices          integer,        -- null = unlimited
  max_projects          integer,        -- null = unlimited
  max_inventory_items   integer,        -- null = unlimited
  allow_recurring       boolean not null default false,
  allow_multi_currency  boolean not null default false,
  allow_advanced_reports boolean not null default false,
  allow_data_export     boolean not null default true,
  features              jsonb not null default '[]'::jsonb
);

alter table public.plan_limits enable row level security;
create policy "plan_limits_read_all" on public.plan_limits
  for select using (true);

-- =====================================================================
-- 3. SUBSCRIPTIONS (billing state per user)
-- =====================================================================
create table if not exists public.subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  tier                  subscription_tier not null default 'free',
  status                subscription_status not null default 'active',
  unlocked_templates    text[] not null default array['classic-ledger', 'mono-typewriter'],
  current_period_start  timestamptz not null default now(),
  current_period_end    timestamptz,
  cancel_at_period_end  boolean not null default false,
  provider              text not null default 'paystack',
  provider_reference    text,
  provider_customer_code text,
  provider_subscription_code text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (user_id)
);

alter table public.subscriptions enable row level security;

create policy "subscriptions_select_own" on public.subscriptions
  for select using (auth.uid() = user_id);

-- NOTE (security): there is intentionally NO client-side insert policy.
-- The default 'free' row is created exclusively by the handle_new_user()
-- SECURITY DEFINER trigger below. Clients must never be able to insert
-- their own subscriptions row (that would let anyone insert 'pro' directly).

-- Clients may only use this policy to SELF-DOWNGRADE to the free tier
-- (e.g. the in-app "Downgrade to Free" button). Any paid tier ('growth',
-- 'pro', etc.) may ONLY be written by the trusted server-side
-- /api/paystack-verify function using the Supabase service_role key, which
-- bypasses RLS entirely after independently confirming the Paystack transaction
-- with Paystack's servers. Without this restriction, a user could open dev
-- tools and call `supabase.from('subscriptions').update({ tier: 'pro' })`
-- directly and grant themselves a paid plan for free.
create policy "subscriptions_update_downgrade_only" on public.subscriptions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id and tier = 'free');

create policy "subscriptions_delete_own" on public.subscriptions
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_subscriptions_updated_at on public.subscriptions;
create trigger trg_subscriptions_updated_at before update on public.subscriptions
  for each row execute function set_updated_at();

create index if not exists idx_subscriptions_user on public.subscriptions(user_id);
create unique index if not exists idx_subscriptions_provider_reference
  on public.subscriptions(provider_reference) where provider_reference is not null;
create unique index if not exists idx_subscriptions_provider_subscription
  on public.subscriptions(provider_subscription_code) where provider_subscription_code is not null;

-- =====================================================================
-- 4. CLIENTS
-- =====================================================================
create table if not exists public.clients (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null,
  company       text default '',
  address       text default '',
  email         text default '',
  phone         text default '',
  tax_id        text default '',
  notes         text default '',
  total_billed  numeric(14,2) not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.clients enable row level security;

create policy "clients_select_own" on public.clients
  for select using (auth.uid() = user_id);
create policy "clients_insert_own" on public.clients
  for insert with check (auth.uid() = user_id);
create policy "clients_update_own" on public.clients
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "clients_delete_own" on public.clients
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_clients_updated_at on public.clients;
create trigger trg_clients_updated_at before update on public.clients
  for each row execute function set_updated_at();

create index if not exists idx_clients_user on public.clients(user_id);

-- =====================================================================
-- 5. INVOICES + INVOICE ITEMS
-- =====================================================================
create table if not exists public.invoices (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  client_id             uuid references public.clients(id) on delete set null,
  number                text not null,
  date                  date not null default current_date,
  due_date              date,
  notes                 text default '',
  terms                 text default '',
  status                invoice_status not null default 'draft',
  paid_at               timestamptz,
  payment_method        text default '',
  recurring             boolean not null default false,
  recurring_frequency   recurring_frequency,
  template_id           text default 'classic-ledger',
  currency              text default 'ZAR',
  share_token           text unique,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (user_id, number)
);

alter table public.invoices enable row level security;

create policy "invoices_select_own" on public.invoices
  for select using (auth.uid() = user_id);
create policy "invoices_insert_own" on public.invoices
  for insert with check (auth.uid() = user_id);
create policy "invoices_update_own" on public.invoices
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "invoices_delete_own" on public.invoices
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_invoices_updated_at on public.invoices;
create trigger trg_invoices_updated_at before update on public.invoices
  for each row execute function set_updated_at();

create index if not exists idx_invoices_user on public.invoices(user_id);
create index if not exists idx_invoices_client on public.invoices(client_id);
create index if not exists idx_invoices_status on public.invoices(user_id, status);
create index if not exists idx_invoices_share_token on public.invoices(share_token) where share_token is not null;

create table if not exists public.invoice_items (
  id            uuid primary key default gen_random_uuid(),
  invoice_id    uuid not null references public.invoices(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  description   text default '',
  quantity      numeric(12,2) not null default 1,
  rate          numeric(12,2) not null default 0,
  tax_rate      numeric(6,2) not null default 0,
  discount      numeric(6,2) not null default 0,
  unit          text default 'hr',
  position      integer not null default 0
);

alter table public.invoice_items enable row level security;

create policy "invoice_items_select_own" on public.invoice_items
  for select using (auth.uid() = user_id);
create policy "invoice_items_insert_own" on public.invoice_items
  for insert with check (auth.uid() = user_id);
create policy "invoice_items_update_own" on public.invoice_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "invoice_items_delete_own" on public.invoice_items
  for delete using (auth.uid() = user_id);

create index if not exists idx_invoice_items_invoice on public.invoice_items(invoice_id);
create index if not exists idx_invoice_items_user on public.invoice_items(user_id);

-- =====================================================================
-- 6. ESTIMATES + ESTIMATE ITEMS
-- =====================================================================
create table if not exists public.estimates (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  client_id     uuid references public.clients(id) on delete set null,
  number        text not null,
  date          date not null default current_date,
  expiry_date   date,
  notes         text default '',
  status        estimate_status not null default 'draft',
  total         numeric(14,2) not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, number)
);

alter table public.estimates enable row level security;

create policy "estimates_select_own" on public.estimates
  for select using (auth.uid() = user_id);
create policy "estimates_insert_own" on public.estimates
  for insert with check (auth.uid() = user_id);
create policy "estimates_update_own" on public.estimates
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "estimates_delete_own" on public.estimates
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_estimates_updated_at on public.estimates;
create trigger trg_estimates_updated_at before update on public.estimates
  for each row execute function set_updated_at();

create index if not exists idx_estimates_user on public.estimates(user_id);

create table if not exists public.estimate_items (
  id            uuid primary key default gen_random_uuid(),
  estimate_id   uuid not null references public.estimates(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  description   text default '',
  quantity      numeric(12,2) not null default 1,
  rate          numeric(12,2) not null default 0,
  tax_rate      numeric(6,2) not null default 0,
  discount      numeric(6,2) not null default 0,
  unit          text default 'hr',
  position      integer not null default 0
);

alter table public.estimate_items enable row level security;

create policy "estimate_items_select_own" on public.estimate_items
  for select using (auth.uid() = user_id);
create policy "estimate_items_insert_own" on public.estimate_items
  for insert with check (auth.uid() = user_id);
create policy "estimate_items_update_own" on public.estimate_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "estimate_items_delete_own" on public.estimate_items
  for delete using (auth.uid() = user_id);

create index if not exists idx_estimate_items_estimate on public.estimate_items(estimate_id);

-- =====================================================================
-- 7. EMPLOYEES
-- =====================================================================
create table if not exists public.employees (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  name                text not null,
  email               text default '',
  phone               text default '',
  position            text default '',
  department          text default '',
  hourly_rate         numeric(10,2) not null default 0,
  salary              numeric(12,2) not null default 0,
  pay_type            pay_type not null default 'hourly',
  start_date          date default current_date,
  employee_code       text default '',
  address             text default '',
  emergency_contact   text default '',
  bank_account        text default '',
  tax_id              text default '',
  status              employee_status not null default 'active',
  avatar_url          text default '',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

alter table public.employees enable row level security;

create policy "employees_select_own" on public.employees
  for select using (auth.uid() = user_id);
create policy "employees_insert_own" on public.employees
  for insert with check (auth.uid() = user_id);
create policy "employees_update_own" on public.employees
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "employees_delete_own" on public.employees
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_employees_updated_at on public.employees;
create trigger trg_employees_updated_at before update on public.employees
  for each row execute function set_updated_at();

create index if not exists idx_employees_user on public.employees(user_id);
create index if not exists idx_employees_status on public.employees(user_id, status);

-- =====================================================================
-- 8. TIME ENTRIES (clock in/out)
-- =====================================================================
create table if not exists public.time_entries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  employee_id   uuid references public.employees(id) on delete set null,
  date          date not null default current_date,
  clock_in      timestamptz not null,
  clock_out     timestamptz,
  break_minutes integer not null default 0,
  project_id    uuid,
  task_id       uuid,
  notes         text default '',
  location      jsonb default '{}'::jsonb,
  verified      boolean not null default false,
  created_at    timestamptz not null default now()
);

alter table public.time_entries enable row level security;

create policy "time_entries_select_own" on public.time_entries
  for select using (auth.uid() = user_id);
create policy "time_entries_insert_own" on public.time_entries
  for insert with check (auth.uid() = user_id);
create policy "time_entries_update_own" on public.time_entries
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "time_entries_delete_own" on public.time_entries
  for delete using (auth.uid() = user_id);

create index if not exists idx_time_entries_user on public.time_entries(user_id);
create index if not exists idx_time_entries_employee on public.time_entries(employee_id);
create index if not exists idx_time_entries_date on public.time_entries(user_id, date);

-- =====================================================================
-- 9. ATTENDANCE RECORDS
-- =====================================================================
create table if not exists public.attendance_records (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  employee_id   uuid references public.employees(id) on delete set null,
  date          date not null default current_date,
  status        attendance_status not null default 'present',
  check_in      text default '',
  check_out     text default '',
  location      text default '',
  verified      boolean not null default false,
  method        attendance_method not null default 'manual',
  notes         text default '',
  created_at    timestamptz not null default now()
);

alter table public.attendance_records enable row level security;

create policy "attendance_select_own" on public.attendance_records
  for select using (auth.uid() = user_id);
create policy "attendance_insert_own" on public.attendance_records
  for insert with check (auth.uid() = user_id);
create policy "attendance_update_own" on public.attendance_records
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "attendance_delete_own" on public.attendance_records
  for delete using (auth.uid() = user_id);

create index if not exists idx_attendance_user on public.attendance_records(user_id);
create index if not exists idx_attendance_date on public.attendance_records(user_id, date);

-- =====================================================================
-- 10. PAYROLLS + PAYROLL DEDUCTIONS
-- =====================================================================
create table if not exists public.payrolls (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  employee_id       uuid references public.employees(id) on delete cascade,
  period_start      date not null,
  period_end        date not null,
  total_hours       numeric(8,2) not null default 0,
  regular_hours     numeric(8,2) not null default 0,
  overtime_hours    numeric(8,2) not null default 0,
  double_time_hours numeric(8,2) not null default 0,
  gross_pay         numeric(12,2) not null default 0,
  net_pay           numeric(12,2) not null default 0,
  status            payroll_status not null default 'draft',
  paid_at           timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.payrolls enable row level security;

create policy "payrolls_select_own" on public.payrolls
  for select using (auth.uid() = user_id);
create policy "payrolls_insert_own" on public.payrolls
  for insert with check (auth.uid() = user_id);
create policy "payrolls_update_own" on public.payrolls
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "payrolls_delete_own" on public.payrolls
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_payrolls_updated_at on public.payrolls;
create trigger trg_payrolls_updated_at before update on public.payrolls
  for each row execute function set_updated_at();

create index if not exists idx_payrolls_user on public.payrolls(user_id);
create index if not exists idx_payrolls_employee on public.payrolls(employee_id);

create table if not exists public.payroll_deductions (
  id            uuid primary key default gen_random_uuid(),
  payroll_id    uuid not null references public.payrolls(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  type          text default 'tax',
  label         text not null,
  amount        numeric(12,2) not null default 0,
  percentage    numeric(6,2) not null default 0
);

alter table public.payroll_deductions enable row level security;

create policy "payroll_deductions_select_own" on public.payroll_deductions
  for select using (auth.uid() = user_id);
create policy "payroll_deductions_insert_own" on public.payroll_deductions
  for insert with check (auth.uid() = user_id);
create policy "payroll_deductions_update_own" on public.payroll_deductions
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "payroll_deductions_delete_own" on public.payroll_deductions
  for delete using (auth.uid() = user_id);

create index if not exists idx_payroll_deductions_payroll on public.payroll_deductions(payroll_id);

-- =====================================================================
-- 11. PROJECTS + TASKS
-- =====================================================================
create table if not exists public.projects (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  client_id     uuid references public.clients(id) on delete set null,
  name          text not null,
  description   text default '',
  start_date    date default current_date,
  end_date      date,
  budget        numeric(14,2) not null default 0,
  spent         numeric(14,2) not null default 0,
  status        project_status not null default 'active',
  priority      priority_level not null default 'medium',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.projects enable row level security;

create policy "projects_select_own" on public.projects
  for select using (auth.uid() = user_id);
create policy "projects_insert_own" on public.projects
  for insert with check (auth.uid() = user_id);
create policy "projects_update_own" on public.projects
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "projects_delete_own" on public.projects
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at before update on public.projects
  for each row execute function set_updated_at();

create index if not exists idx_projects_user on public.projects(user_id);
create index if not exists idx_projects_status on public.projects(user_id, status);

create table if not exists public.tasks (
  id                uuid primary key default gen_random_uuid(),
  project_id        uuid not null references public.projects(id) on delete cascade,
  user_id           uuid not null references auth.users(id) on delete cascade,
  assignee_id       uuid references public.employees(id) on delete set null,
  name              text not null,
  description       text default '',
  due_date          date,
  status            task_status not null default 'todo',
  priority          priority_level not null default 'medium',
  estimated_hours   numeric(8,2) not null default 0,
  logged_hours      numeric(8,2) not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

alter table public.tasks enable row level security;

create policy "tasks_select_own" on public.tasks
  for select using (auth.uid() = user_id);
create policy "tasks_insert_own" on public.tasks
  for insert with check (auth.uid() = user_id);
create policy "tasks_update_own" on public.tasks
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "tasks_delete_own" on public.tasks
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at before update on public.tasks
  for each row execute function set_updated_at();

create index if not exists idx_tasks_project on public.tasks(project_id);
create index if not exists idx_tasks_user on public.tasks(user_id);

-- =====================================================================
-- 12. EXPENSES
-- =====================================================================
create table if not exists public.expenses (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  project_id    uuid references public.projects(id) on delete set null,
  client_id     uuid references public.clients(id) on delete set null,
  category      text default 'Other',
  amount        numeric(12,2) not null default 0,
  date          date not null default current_date,
  description   text default '',
  receipt_url   text default '',
  billable      boolean not null default true,
  reimbursable  boolean not null default false,
  paid_by       text default '',
  status        expense_status not null default 'pending',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

alter table public.expenses enable row level security;

create policy "expenses_select_own" on public.expenses
  for select using (auth.uid() = user_id);
create policy "expenses_insert_own" on public.expenses
  for insert with check (auth.uid() = user_id);
create policy "expenses_update_own" on public.expenses
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "expenses_delete_own" on public.expenses
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_expenses_updated_at on public.expenses;
create trigger trg_expenses_updated_at before update on public.expenses
  for each row execute function set_updated_at();

create index if not exists idx_expenses_user on public.expenses(user_id);

-- =====================================================================
-- 13. INVENTORY ITEMS
-- =====================================================================
create table if not exists public.inventory_items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null,
  sku           text default '',
  category      text default 'Other',
  quantity      integer not null default 0,
  min_quantity  integer not null default 5,
  unit_price    numeric(12,2) not null default 0,
  cost_price    numeric(12,2) not null default 0,
  supplier      text default '',
  location      text default '',
  description   text default '',
  image_url     text default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, sku)
);

alter table public.inventory_items enable row level security;

create policy "inventory_select_own" on public.inventory_items
  for select using (auth.uid() = user_id);
create policy "inventory_insert_own" on public.inventory_items
  for insert with check (auth.uid() = user_id);
create policy "inventory_update_own" on public.inventory_items
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "inventory_delete_own" on public.inventory_items
  for delete using (auth.uid() = user_id);

drop trigger if exists trg_inventory_updated_at on public.inventory_items;
create trigger trg_inventory_updated_at before update on public.inventory_items
  for each row execute function set_updated_at();

create index if not exists idx_inventory_user on public.inventory_items(user_id);
create index if not exists idx_inventory_low_stock on public.inventory_items(user_id) where quantity <= min_quantity;

-- =====================================================================
-- 14. AUDIT LOG (production-grade change tracking)
-- =====================================================================
create table if not exists public.audit_logs (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references auth.users(id) on delete cascade,
  table_name    text not null,
  record_id     uuid,
  action        text not null check (action in ('insert', 'update', 'delete')),
  changed_data  jsonb,
  created_at    timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

create policy "audit_logs_select_own" on public.audit_logs
  for select using (auth.uid() = user_id);
create policy "audit_logs_insert_own" on public.audit_logs
  for insert with check (auth.uid() = user_id);

create index if not exists idx_audit_logs_user on public.audit_logs(user_id, created_at desc);

-- Generic audit trigger function, attach to any table you want tracked
create or replace function log_audit_event()
returns trigger as $$
declare
  v_user_id uuid;
begin
  v_user_id := coalesce(new.user_id, old.user_id);
  insert into public.audit_logs (user_id, table_name, record_id, action, changed_data)
  values (
    v_user_id,
    TG_TABLE_NAME,
    coalesce(new.id, old.id),
    lower(TG_OP),
    case when TG_OP = 'DELETE' then to_jsonb(old) else to_jsonb(new) end
  );
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

drop trigger if exists trg_audit_invoices on public.invoices;
create trigger trg_audit_invoices after insert or update or delete on public.invoices
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_payrolls on public.payrolls;
create trigger trg_audit_payrolls after insert or update or delete on public.payrolls
  for each row execute function log_audit_event();

drop trigger if exists trg_audit_inventory on public.inventory_items;
create trigger trg_audit_inventory after insert or update or delete on public.inventory_items
  for each row execute function log_audit_event();

-- =====================================================================
-- 15. AUTOMATIONS: new user bootstrap
-- =====================================================================
-- Whenever a new auth.users row is created (sign up), automatically
-- create a matching profile row and a default "free" subscription.
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, business_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'business_name', ''))
  on conflict (id) do nothing;

  insert into public.subscriptions (user_id, tier, status, unlocked_templates)
  values (new.id, 'free', 'active', array['classic-ledger', 'mono-typewriter'])
  on conflict (user_id) do nothing;

  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_on_auth_user_created on auth.users;
create trigger trg_on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- =====================================================================
-- 16. AUTOMATIONS: keep clients.total_billed in sync when invoices
--     are marked paid / unmarked
-- =====================================================================
create or replace function public.recalc_client_total_billed()
returns trigger as $$
declare
  v_client_id uuid;
  v_total numeric;
begin
  v_client_id := coalesce(new.client_id, old.client_id);
  if v_client_id is null then
    return coalesce(new, old);
  end if;

  select coalesce(sum(ii.quantity * ii.rate), 0)
    into v_total
  from public.invoices i
  join public.invoice_items ii on ii.invoice_id = i.id
  where i.client_id = v_client_id
    and i.status = 'paid';

  update public.clients set total_billed = v_total where id = v_client_id;

  return coalesce(new, old);
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_invoices_recalc_client on public.invoices;
create trigger trg_invoices_recalc_client
  after insert or update of status or delete on public.invoices
  for each row execute function public.recalc_client_total_billed();

-- =====================================================================
-- 17a. RPC: atomic inventory quantity adjustment (used by the +1/-1 stock
--      controls in the Inventory tab). Runs as a single UPDATE guarded by
--      RLS-equivalent ownership check, preventing race conditions between
--      concurrent adjustments and negative stock counts.
-- =====================================================================
create or replace function public.adjust_inventory_quantity(p_item_id uuid, p_delta integer)
returns public.inventory_items as $$
declare
  v_row public.inventory_items;
begin
  update public.inventory_items
    set quantity = greatest(0, quantity + p_delta)
    where id = p_item_id and user_id = auth.uid()
  returning * into v_row;

  if v_row.id is null then
    raise exception 'Inventory item not found or access denied';
  end if;

  return v_row;
end;
$$ language plpgsql security invoker set search_path = public;

-- =====================================================================
-- 17. HELPER VIEW: dashboard aggregate stats per user (used by Reports)
-- =====================================================================
create or replace view public.dashboard_stats
with (security_invoker = true) as
select
  u.id as user_id,
  coalesce((select count(*) from public.clients c where c.user_id = u.id), 0) as total_clients,
  coalesce((select count(*) from public.invoices i where i.user_id = u.id), 0) as total_invoices,
  coalesce((select sum(ii.quantity * ii.rate) from public.invoices i
              join public.invoice_items ii on ii.invoice_id = i.id
              where i.user_id = u.id and i.status = 'paid'), 0) as total_revenue,
  coalesce((select sum(e.amount) from public.expenses e where e.user_id = u.id), 0) as total_expenses,
  coalesce((select count(*) from public.employees e where e.user_id = u.id and e.status = 'active'), 0) as active_employees,
  coalesce((select count(*) from public.projects p where p.user_id = u.id and p.status = 'active'), 0) as active_projects,
  coalesce((select count(*) from public.inventory_items inv where inv.user_id = u.id and inv.quantity <= inv.min_quantity), 0) as low_stock_items
from auth.users u;

-- =====================================================================
-- DONE. Run seed.sql next to load plan_limits reference data.
-- =====================================================================

-- =====================================================================
-- 18. ACCOUNTANT / ADVISOR GUEST ACCESS
-- =====================================================================
-- QuickBooks and Sage both let a business owner invite their accountant
-- as a scoped guest user. This is that feature: an owner invites a
-- collaborator by email; when someone signs up (or already has an
-- account) with that email, they get READ-ONLY access to the owner's
-- financial data - never write access, and never to employee/payroll
-- PII, which stays owner-only unless you deliberately widen the grants
-- below in a future migration.
create table if not exists public.collaborators (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  invited_email text not null,
  role text not null default 'accountant' check (role in ('accountant', 'advisor')),
  status text not null default 'pending' check (status in ('pending', 'active', 'revoked')),
  accepted_user_id uuid references auth.users(id) on delete cascade,
  invited_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (owner_id, invited_email)
);
alter table public.collaborators enable row level security;

-- The owner can see, create, and revoke their own invitations.
create policy "collaborators_owner_select" on public.collaborators
  for select using (auth.uid() = owner_id);
create policy "collaborators_owner_insert" on public.collaborators
  for insert with check (auth.uid() = owner_id);
create policy "collaborators_owner_update" on public.collaborators
  for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);
create policy "collaborators_owner_delete" on public.collaborators
  for delete using (auth.uid() = owner_id);

-- An invited person can see invitations addressed to their own verified
-- email, so the app can show them "you've been invited" before they've
-- necessarily been auto-linked yet.
create policy "collaborators_invitee_select" on public.collaborators
  for select using (invited_email = auth.jwt() ->> 'email');

-- Auto-links a pending invitation the moment someone signs up (or logs
-- in for the first time) with the invited email - mirrors the existing
-- handle_new_user() pattern below rather than requiring a server-side
-- linking step.
create or replace function public.link_pending_collaborations()
returns trigger as $$
begin
  update public.collaborators
    set status = 'active', accepted_user_id = new.id, accepted_at = now()
    where invited_email = new.email and status = 'pending';
  return new;
end;
$$ language plpgsql security definer set search_path = public;

drop trigger if exists trg_link_collaborations on auth.users;
create trigger trg_link_collaborations
  after insert on auth.users
  for each row execute function public.link_pending_collaborations();

-- Helper used inside other tables' RLS policies below. SECURITY DEFINER
-- so it can read the collaborators table regardless of the caller's own
-- RLS visibility into it (avoids recursive-policy issues), but it only
-- ever returns a boolean - it never leaks row contents to the caller.
create or replace function public.is_active_collaborator_of(p_owner_id uuid)
returns boolean as $$
  select exists (
    select 1 from public.collaborators
    where owner_id = p_owner_id
      and accepted_user_id = auth.uid()
      and status = 'active'
  );
$$ language sql security definer stable set search_path = public;

-- Read-only grants for the tables an accountant/advisor actually needs:
-- clients, invoices + line items, estimates + line items, expenses,
-- projects, and inventory. Deliberately NOT extended to employees,
-- time_entries, attendance_records, payrolls, or payroll_deductions -
-- staff PII and payroll stay owner-only by default.
create policy "clients_select_collaborator" on public.clients
  for select using (public.is_active_collaborator_of(user_id));
create policy "invoices_select_collaborator" on public.invoices
  for select using (public.is_active_collaborator_of(user_id));
create policy "invoice_items_select_collaborator" on public.invoice_items
  for select using (public.is_active_collaborator_of(user_id));
create policy "estimates_select_collaborator" on public.estimates
  for select using (public.is_active_collaborator_of(user_id));
create policy "estimate_items_select_collaborator" on public.estimate_items
  for select using (public.is_active_collaborator_of(user_id));
create policy "expenses_select_collaborator" on public.expenses
  for select using (public.is_active_collaborator_of(user_id));
create policy "projects_select_collaborator" on public.projects
  for select using (public.is_active_collaborator_of(user_id));
create policy "inventory_select_collaborator" on public.inventory_items
  for select using (public.is_active_collaborator_of(user_id));

-- =====================================================================
-- DONE (collaborators). A collaborator signing in sees the SAME app,
-- scoped to the owner's data, only once the client explicitly asks
-- Supabase to query "as owner X" - see src/lib/collaborators.ts and the
-- Settings > Team & Access panel for the client-side half of this.
-- =====================================================================


-- =====================================================================
-- 19. OPTIONAL MFA RLS ENFORCEMENT
-- =====================================================================
-- A verified TOTP factor requires AAL2 for every private business-data
-- table, including collaborator reads. RESTRICTIVE policies are ANDed
-- with the existing ownership/collaborator policies, so they do not
-- widen access. Public plan catalogue reads remain available.
do $mfa_gate$
declare
  table_name text;
  private_tables text[] := array[
    'profiles', 'subscriptions', 'clients', 'invoices', 'invoice_items',
    'estimates', 'estimate_items', 'employees', 'time_entries',
    'attendance_records', 'payrolls', 'payroll_deductions', 'projects',
    'tasks', 'expenses', 'inventory_items', 'audit_logs', 'collaborators'
  ];
begin
  foreach table_name in array private_tables loop
    execute format('drop policy if exists %I on public.%I', 'mfa_gate_' || table_name, table_name);
    execute format(
      'create policy %I on public.%I as restrictive for all to authenticated using (public.mfa_satisfied()) with check (public.mfa_satisfied())',
      'mfa_gate_' || table_name,
      table_name
    );
  end loop;
end;
$mfa_gate$;


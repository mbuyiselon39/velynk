-- =====================================================================
-- VELYNK · SEED DATA
-- =====================================================================
-- Safe to re-run (uses upsert semantics). Loads the three pricing tiers
-- into plan_limits so the app can read live plan definitions from the
-- database instead of hardcoding them client-side.
-- =====================================================================

-- Free tier is MINIMAL by design: just enough to send a few invoices, then
-- upgrade prompts kick in. This mirrors src/lib/plans.ts exactly.
insert into public.plan_limits (
  tier, display_name, price_zar, max_clients, max_employees, max_invoices,
  max_projects, max_inventory_items, allow_recurring, allow_multi_currency,
  allow_advanced_reports, allow_data_export, features
) values
(
  'free', 'Free Tier', 0,
  3,        -- max_clients
  0,        -- max_employees (no payroll/time module on free tier)
  5,        -- max_invoices per month (very restrictive - drives upgrades)
  1,        -- max_projects
  10,       -- max_inventory_items
  false, false, false, true,
  '[
    "Basic invoicing (up to 3 active clients)",
    "Up to 5 invoices / 3 estimates per month",
    "Standard expense and income logging",
    "2 free invoice templates",
    "Local device storage (50 MB)",
    "PDF & CSV export"
  ]'::jsonb
),
(
  'growth', 'Growth Plan', 89,
  null,     -- unlimited clients
  5,        -- up to 5 employees
  null,     -- unlimited invoices
  25,       -- up to 25 projects
  250,      -- inventory slots
  true, false, true, true,
  '[
    "Everything in Free, plus:",
    "Unlimited clients, invoices & estimates",
    "Time & Attendance + Payroll (up to 5 employees)",
    "Automated recurring invoices & payment reminders",
    "Custom branding & logo on invoices",
    "Basic P&L and tax reports",
    "7 premium invoice templates",
    "Cloud sync + automated daily backups (5 GB)",
    "GPS-verified clock in/out",
    "Receipt photo capture"
  ]'::jsonb
),
(
  'pro', 'Pro / Enterprise', 119,
  null, null, null, null, null,
  true, true, true, true,
  '[
    "Everything in Growth, plus:",
    "Unlimited employees, projects, clients & inventory",
    "Advanced inventory tracking with low-stock alerts",
    "Barcode scanning & SKU management",
    "Multi-currency support with live FX rates",
    "Advanced tax reporting (VAT, GST, Sales Tax)",
    "Cash-flow forecasts & financial projections",
    "One-click PDF / CSV / QuickBooks exports",
    "API access for custom integrations",
    "All 10 premium invoice templates",
    "Priority support + dedicated account manager",
    "Unlimited cloud storage"
  ]'::jsonb
)
on conflict (tier) do update set
  display_name = excluded.display_name,
  price_zar = excluded.price_zar,
  max_clients = excluded.max_clients,
  max_employees = excluded.max_employees,
  max_invoices = excluded.max_invoices,
  max_projects = excluded.max_projects,
  max_inventory_items = excluded.max_inventory_items,
  allow_recurring = excluded.allow_recurring,
  allow_multi_currency = excluded.allow_multi_currency,
  allow_advanced_reports = excluded.allow_advanced_reports,
  allow_data_export = excluded.allow_data_export,
  features = excluded.features;

-- =====================================================================
-- OPTIONAL: demo data generator for a given user id.
-- Run manually after creating a test account, e.g.:
--   select public.seed_demo_data('11111111-1111-1111-1111-111111111111');
-- =====================================================================
create or replace function public.seed_demo_data(p_user_id uuid)
returns void as $$
declare
  v_client_1 uuid;
  v_client_2 uuid;
  v_invoice_1 uuid;
  v_project_1 uuid;
begin
  insert into public.clients (user_id, name, company, email, phone, address)
  values (p_user_id, 'Amara Okafor', 'Lagos Digital Co.', 'amara@lagosdigital.com', '+234 801 234 5678', '12 Marina Rd, Lagos')
  returning id into v_client_1;

  insert into public.clients (user_id, name, company, email, phone, address)
  values (p_user_id, 'Liam Carter', 'Carter & Partners', 'liam@carterpartners.co.uk', '+44 20 7946 0958', '221B Baker Street, London')
  returning id into v_client_2;

  insert into public.invoices (user_id, client_id, number, date, due_date, status, notes)
  values (p_user_id, v_client_1, 'INV-2025-001', current_date - 14, current_date + 16, 'paid', 'Thank you for your business!')
  returning id into v_invoice_1;

  insert into public.invoice_items (invoice_id, user_id, description, quantity, rate, tax_rate)
  values
    (v_invoice_1, p_user_id, 'Brand identity design', 1, 1800, 0),
    (v_invoice_1, p_user_id, 'Website build (5 pages)', 1, 3200, 15);

  insert into public.invoices (user_id, client_id, number, date, due_date, status, notes)
  values (p_user_id, v_client_2, 'INV-2025-002', current_date - 3, current_date + 27, 'sent', 'Net 30 terms');

  insert into public.projects (user_id, client_id, name, description, budget, spent, status, priority)
  values (p_user_id, v_client_1, 'Lagos Digital Rebrand', 'Full brand refresh + new marketing site', 8000, 3200, 'active', 'high')
  returning id into v_project_1;

  insert into public.tasks (project_id, user_id, name, status, priority, estimated_hours, logged_hours)
  values
    (v_project_1, p_user_id, 'Logo concepts', 'done', 'high', 8, 9),
    (v_project_1, p_user_id, 'Homepage wireframes', 'in-progress', 'medium', 12, 6),
    (v_project_1, p_user_id, 'Copywriting pass', 'todo', 'low', 6, 0);

  insert into public.expenses (user_id, category, amount, date, description, status)
  values
    (p_user_id, 'Software', 49.99, current_date - 5, 'Design tool subscription', 'approved'),
    (p_user_id, 'Travel', 120.00, current_date - 2, 'Client site visit', 'pending');

  insert into public.inventory_items (user_id, name, sku, category, quantity, min_quantity, unit_price, cost_price)
  values
    (p_user_id, 'Branded USB Drives', 'SKU-1001', 'Marketing', 42, 20, 8.50, 3.10),
    (p_user_id, 'Presentation Folders', 'SKU-1002', 'Office Supplies', 6, 15, 2.75, 1.05);

  insert into public.employees (user_id, name, email, position, department, pay_type, hourly_rate, status)
  values (p_user_id, 'Zanele Dlamini', 'zanele@velynk.demo', 'Project Coordinator', 'Operations', 'hourly', 28.50, 'active');
end;
$$ language plpgsql security definer set search_path = public;

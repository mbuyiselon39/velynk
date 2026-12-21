-- =====================================================================
-- VELYNK · SEED DATA
-- =====================================================================
-- Safe to re-run (uses upsert semantics). Loads the four pricing tiers
-- into plan_limits so the app can read live plan definitions from the
-- database instead of hardcoding them client-side.
-- =====================================================================

-- Pricing catalogue (December 2026). Feature descriptions mirror plans.ts.
insert into public.plan_limits (
  tier, display_name, price_zar, max_clients, max_employees, max_invoices,
  max_projects, max_inventory_items, allow_recurring, allow_multi_currency,
  allow_advanced_reports, allow_data_export, features
) values
(
  'free', 'Starter Pack', 0, 3, 0, 5, 1, 10, false, false, false, true,
  '["Professional invoicing for up to 3 clients","5 invoices + 3 estimates per month","Expense & income tracking","2 invoice templates","Local device storage (50 MB)","PDF & CSV export","Public invoice sharing links","Send invoices on WhatsApp with one tap","SARS deadline calendar","Basic quote-to-invoice calculators"]'::jsonb
),
(
  'growth', 'Starter', 99, null, 5, null, 25, 250, true, false, true, true,
  '["Everything in Starter Pack","Unlimited clients, invoices & estimates","Recurring invoices + automated payment reminders","Custom branding & 7 professional templates","Time, GPS attendance & payroll for up to 5 employees","Projects, tasks, expenses & receipt capture","Inventory with low-stock alerts (250 items)","P&L + VAT/tax reporting","VAT201 worksheet + SARS deadline calendar","Client statements, receivables ageing & credit notes","Late fees and 6-step reminder schedule","100 AI actions a month (receipt scan + drafting)","Full calculator suite: VAT, margin, break-even, PAYE","Secure account sync (5 GB) & team access"]'::jsonb
),
(
  'pro', 'Pro', 249, null, null, null, null, null, true, true, true, true,
  '["Everything in Starter","Unlimited employees, projects, clients & inventory","Barcode / SKU inventory controls","Multi-currency invoicing","Advanced VAT/tax, P&L & cash-flow forecasting","Cash runway, capacity & growth planning tools","Bulk data exports (CSV / PDF)","All 10 professional invoice templates","300 AI actions a month, across scanning and drafting","Bank statement import (CSV / OFX) for reconciliation","Priority support + team access","25 GB cloud storage"]'::jsonb
),
(
  'enterprise', 'Enterprise', 499, null, null, null, null, null, true, true, true, true,
  '["Everything in Pro","Up to 10 legal entities / branches in one workspace","Consolidated group reporting across entities","Role-based access control with granular permissions","Configurable invoice approval workflows","Full audit trail, filterable and export-ready","Single sign-on (SAML / OIDC)","Sandbox company for training and change testing","Scheduled automated exports","Unlimited AI actions and WhatsApp delivery volume","Named success manager + uptime SLA"]'::jsonb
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

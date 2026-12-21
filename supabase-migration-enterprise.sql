-- =====================================================================
-- VELYNK · MIGRATION: ENTERPRISE TIER + PRICE UPDATE
-- =====================================================================
-- Apply this to an existing project that was created from an earlier
-- schema.sql. A fresh install already includes these values, so this file
-- is only needed when upgrading a database that is already in use.
--
-- Safe to re-run.
-- =====================================================================

-- 1. Extend the subscription tier enum with the new Enterprise tier.
--    Postgres cannot add an enum value inside a transaction on older
--    versions, so this is intentionally a standalone statement.
alter type subscription_tier add value if not exists 'enterprise';

-- 2. Reprice Starter to R99 and refresh the plan catalogue.
update public.plan_limits
   set price_zar = 99,
       max_clients = null,
       max_employees = 5,
       max_invoices = null,
       max_projects = 25,
       max_inventory_items = 250,
       allow_recurring = true,
       allow_multi_currency = false,
       allow_advanced_reports = true,
       allow_data_export = true,
       features = '["Everything in Starter Pack","Unlimited clients, invoices & estimates","Recurring invoices + automated payment reminders","Custom branding & 7 professional templates","Time, GPS attendance & payroll for up to 5 employees","Projects, tasks, expenses & receipt capture","Inventory with low-stock alerts (250 items)","P&L + VAT/tax reporting","VAT201 worksheet + SARS deadline calendar","Client statements, receivables ageing & credit notes","Late fees and 6-step reminder schedule","100 AI actions a month (receipt scan + drafting)","Full calculator suite: VAT, margin, break-even, PAYE","Secure account sync (5 GB) & team access"]'::jsonb
 where tier = 'growth';

-- 3. Reprice Pro and keep its feature list aligned with plans.ts.
-- 3. Reprice Pro and keep its feature list aligned with plans.ts.
update public.plan_limits
   set price_zar = 249,
       max_clients = null,
       max_employees = null,
       max_invoices = null,
       max_projects = null,
       max_inventory_items = null,
       allow_recurring = true,
       allow_multi_currency = true,
       allow_advanced_reports = true,
       allow_data_export = true,
       features = '["Everything in Starter","Unlimited employees, projects, clients & inventory","Barcode / SKU inventory controls","Multi-currency invoicing","Advanced VAT/tax, P&L & cash-flow forecasting","Cash runway, capacity & growth planning tools","Bulk data exports (CSV / PDF)","All 10 professional invoice templates","300 AI actions a month, across scanning and drafting","Bank statement import (CSV / OFX) for reconciliation","Priority support + team access","25 GB cloud storage"]'::jsonb
 where tier = 'pro';

-- 4. Refresh the Free tier label so it reads as the Starter Pack.
update public.plan_limits set display_name = 'Starter Pack' where tier = 'free';

-- 5. Insert or update the Enterprise tier.
insert into public.plan_limits (
  tier, display_name, price_zar, max_clients, max_employees, max_invoices,
  max_projects, max_inventory_items, allow_recurring, allow_multi_currency,
  allow_advanced_reports, allow_data_export, features
) values (
  'enterprise', 'Enterprise', 499, null, null, null, null, null, true, true, true, true,
  '["Everything in Pro","Up to 10 legal entities / branches","Consolidated group reporting","Role-based access control with granular permissions","Configurable invoice approval workflows","Full audit trail, filterable and export-ready","Single sign-on (SAML / OIDC)","Sandbox company for training and change testing","Scheduled automated exports","Unlimited AI actions and WhatsApp delivery volume","Named success manager + uptime SLA"]'::jsonb
)
on conflict (tier) do update set
  display_name = excluded.display_name,
  price_zar = excluded.price_zar,
  features = excluded.features;

-- 6. Enterprise subscriptions need the full template set unlocked.
--    Existing rows are left alone; new Enterprise sign-ups get all ten.

-- 7. Verification query: should return four rows, 0 / 99 / 249 / 499.
-- select tier, display_name, price_zar from public.plan_limits order by price_zar;

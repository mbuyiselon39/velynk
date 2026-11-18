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

-- 2. Reprice Starter from R59 to R79 and refresh the plan catalogue.
update public.plan_limits
   set price_zar = 79,
       features = '["Everything in Starter Pack","Unlimited clients, invoices & estimates","Recurring invoices + automated payment reminders","Custom branding & 7 professional templates","Time, GPS attendance & payroll for up to 5 employees","Projects, tasks, expenses & receipt capture","Inventory with low-stock alerts (250 items)","P&L + VAT/tax reporting","Full calculator suite: VAT, margin, break-even, PAYE","Secure account sync (5 GB) & team access"]'::jsonb
 where tier = 'growth';

-- 3. Refresh the Free tier label so it reads as the Starter Pack.
update public.plan_limits set display_name = 'Starter Pack' where tier = 'free';

-- 4. Insert or update the Enterprise tier.
insert into public.plan_limits (
  tier, display_name, price_zar, max_clients, max_employees, max_invoices,
  max_projects, max_inventory_items, allow_recurring, allow_multi_currency,
  allow_advanced_reports, allow_data_export, features
) values (
  'enterprise', 'Enterprise', 299, null, null, null, null, null, true, true, true, true,
  '["Everything in Pro","Up to 10 legal entities / branches","Consolidated group reporting","Role-based access control with granular permissions","Configurable invoice approval workflows","Full audit trail, filterable and export-ready","Single sign-on (SAML / OIDC)","Sandbox company for training and change testing","Scheduled automated exports","Named success manager + uptime SLA"]'::jsonb
)
on conflict (tier) do update set
  display_name = excluded.display_name,
  price_zar = excluded.price_zar,
  features = excluded.features;

-- 5. Enterprise subscriptions need the full template set unlocked.
--    Existing rows are left alone; new Enterprise sign-ups get all ten.

-- 6. Verification query: should return four rows, 0 / 79 / 149 / 299.
-- select tier, display_name, price_zar from public.plan_limits order by price_zar;

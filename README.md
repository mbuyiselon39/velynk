# Velynk - Production Backend (Supabase + Cloudflare Pages)

This repository contains the Velynk SaaS frontend, Supabase data layer and Cloudflare Pages Functions.

## 1. Create your Supabase project

1. Go to [supabase.com](https://supabase.com) and create a new project.
2. Open **SQL Editor** in the Supabase dashboard.
3. Paste the contents of `schema.sql` and run it. This creates:
   - All tables (profiles, subscriptions, clients, invoices, invoice_items,
     estimates, estimate_items, employees, time_entries, attendance_records,
     payrolls, payroll_deductions, projects, tasks, expenses,
     inventory_items, audit_logs, plan_limits)
   - Every enum type used by the app
   - **Row Level Security (RLS)** on every private business-data table, scoped
     to ownership/collaborator rules and an optional verified-MFA AAL2 gate
   - Triggers: `updated_at` maintenance, new-user bootstrap
     (auto-creates a `profiles` row + a `free` subscription the moment
     someone signs up), automatic `clients.total_billed` recalculation
     when invoices are paid, and audit logging on sensitive tables
   - A `dashboard_stats` view for fast aggregate reads on the Dashboard tab
4. Paste and run `seed.sql`. This loads all four pricing tiers into
   `plan_limits` (Starter Pack / Starter / Pro / Enterprise) and defines an optional
   `seed_demo_data(user_id)` helper you can call for any test account.

## 2. Configure authentication

Velynk's current authentication screen supports email/password sign-up,
sign-in and password reset. Google, GitHub and Magic Link buttons are not
wired into the UI yet; enabling those providers in Supabase alone will not
make them appear.

In **Authentication -> URL Configuration**, set your production URL
(your Cloudflare Pages domain) as the Site URL and add it to the redirect
allow-list.

## 3. Get your API keys

In **Project Settings -> API**, copy:
- `Project URL` -> `VITE_SUPABASE_URL`
- `anon public` key -> `VITE_SUPABASE_ANON_KEY`

**Never expose your `service_role` key in client code.** The app only ever
uses the `anon` key, and RLS policies do the rest of the security work.

## 4. Deploy to Cloudflare Pages

1. Push this repository to GitHub/GitLab.
2. In the Cloudflare dashboard: **Workers & Pages -> Create -> Pages ->
   Connect to Git**.
3. Build settings:
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Under **Settings -> Environment variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Deploy. Cloudflare will rebuild on every push to your main branch.

The app auto-detects these environment variables at build time (`supabaseClient.ts`). If they are not present, Velynk gracefully
falls back to 100%-local mode (localStorage only, no account required) -
so the same codebase works both as a private local-only PWA and as a
fully authenticated, multi-tenant SaaS backed by Postgres.

## 6. Security model summary

| Layer | Mechanism |
|---|---|
| Transport | HTTPS enforced by Supabase + Cloudflare |
| AuthN | Supabase Auth (email/password, magic link, OAuth) |
| AuthZ | Postgres Row Level Security on every table, `auth.uid() = user_id` |
| Secrets | Only the `anon` public key ships to the browser; RLS prevents misuse |
| Auditing | `audit_logs` table records insert/update/delete on invoices, payroll, inventory |
| Data isolation | Every business table is namespaced by `user_id`; no cross-tenant queries are possible even with a compromised client |

## 7. Extending the schema

All child tables (`invoice_items`, `estimate_items`, `tasks`,
`payroll_deductions`) are denormalized with their own `user_id` for
fast RLS checks without joins. If you add new tables, follow the same
pattern:

```sql
create table public.my_table (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  -- ...your columns
);

alter table public.my_table enable row level security;

create policy "my_table_select_own" on public.my_table
  for select using (auth.uid() = user_id);
create policy "my_table_insert_own" on public.my_table
  for insert with check (auth.uid() = user_id);
create policy "my_table_update_own" on public.my_table
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "my_table_delete_own" on public.my_table
  for delete using (auth.uid() = user_id);
```


## September 2026 product upgrade

Velynk now uses a simpler value ladder designed for freelancers and growing businesses:

| Plan | Monthly price | Positioning |
|---|---:|---|
| Starter Pack | R0 | Freelancers and sole traders - up to 3 clients, 5 invoices and 3 estimates per month |
| Starter | R99/month | Small businesses - recurring billing, reminders, payroll for up to 5 staff, projects, inventory and VAT tools |
| Pro | R249/month | Growing teams - unlimited employees/projects/inventory, multi-currency, bank statement import, advanced reporting and 300 AI actions |
| Enterprise | R499/month | Larger organisations - up to 10 entities, consolidated reporting, role-based access, approval workflows, audit logs, SSO and sandbox environment |

The pricing refresh was benchmarked against current published South African pricing and feature sets from Zoho Books, Xero and QuickBooks, plus Invoice Ninja and FreshBooks. The product direction also incorporates benchmark patterns such as recurring billing, automated reminders, receipt capture, project/time tracking, client portals, team/accountant collaboration, inventory controls, exports and financial forecasting.

### Cloudflare Pages

Production is configured for a Git-connected Cloudflare Pages project:

- Production branch: `main`
- Root directory: `/`
- Build command: `npm run build`
- Build output: `dist`
- Node: `22`
- Wrangler Pages config: `wrangler.toml`
- Pages Functions: `/functions`

Every push to `main` should trigger the connected Cloudflare Pages production deployment. The repository CI runs dependency security checks, TypeScript validation, the Vite production build, the finance/plan/currency/receivables tests and route verification. Safe dependency fixes are applied to the lockfile and committed only after the full test suite passes.

### Payments after the pricing change

The Paystack checkout and server-side verification now derive their charge amounts from the canonical plan catalogue: Starter R99/month, Pro R249/month and Enterprise R499/month. The Cloudflare environment variables `PAYSTACK_GROWTH_PLAN_CODE`, `PAYSTACK_PRO_PLAN_CODE` and `PAYSTACK_ENTERPRISE_PLAN_CODE` must each point to a Paystack recurring plan configured at the matching amount before paid checkout is enabled in production. The checkout endpoint verifies the configured Paystack plan amount, currency and interval before redirecting customers, and prevents overlapping subscriptions. Customers can update payment details or cancel recurring billing from their current plan card. No secret values are committed to this repository.

-- Velynk Paystack billing migration
-- Safe to run against an existing Supabase project.
alter table public.subscriptions
  add column if not exists provider text not null default 'paystack',
  add column if not exists provider_reference text,
  add column if not exists provider_customer_code text,
  add column if not exists provider_subscription_code text;

create unique index if not exists idx_subscriptions_provider_reference
  on public.subscriptions(provider_reference) where provider_reference is not null;

create unique index if not exists idx_subscriptions_provider_subscription
  on public.subscriptions(provider_subscription_code) where provider_subscription_code is not null;

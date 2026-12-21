import { verifyUser, unauthorized, json as jsonResponse, rateLimit, tooManyRequests } from './_auth';
import { PAYSTACK_PLAN_AMOUNTS } from '../../plans';

// The verified amount is sourced from the canonical plans catalogue, never from client input.
const ALL_TEMPLATES = ['classic-ledger','mono-typewriter','mageplaza-bold','go-receipt','rimiti-elegant','spr-statement','kimai-timesheet','usgc-federal','edison-pro','anvil-letter'];
const STARTER_TEMPLATES = ALL_TEMPLATES.slice(0, 7);

const PLANS = {
  growth: { amount: PAYSTACK_PLAN_AMOUNTS.growth, tier: 'growth', templates: STARTER_TEMPLATES },
  pro: { amount: PAYSTACK_PLAN_AMOUNTS.pro, tier: 'pro', templates: ALL_TEMPLATES },
  enterprise: { amount: PAYSTACK_PLAN_AMOUNTS.enterprise, tier: 'enterprise', templates: ALL_TEMPLATES },
} as const;

export async function onRequestGet(context: any): Promise<Response> {
  const { request, env } = context;
  const json = jsonResponse;
  const user = await verifyUser(request, env);
  if (!user) return unauthorized();

  // Verification hits Paystack's API on every call; bound how often one
  // account can trigger it.
  const limit = rateLimit(`pay-verify:${user.id}`, 12, 60_000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);
  if (!env.PAYSTACK_SECRET_KEY || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return json({ success: false, error: 'Payment verification is not configured.' }, 503);
  }

  const reference = new URL(request.url).searchParams.get('reference') || '';
  if (!/^[A-Za-z0-9_.=-]{10,100}$/.test(reference)) return json({ success: false, error: 'Invalid payment reference.' }, 400);

  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
      signal: AbortSignal.timeout(15_000),
    });
    const result = await response.json().catch(() => ({}));
    const tx = result?.data;
    const tier = tx?.metadata?.plan_tier as keyof typeof PLANS;
    const expected = PLANS[tier];

    if (!response.ok || !result?.status || !tx || tx.status !== 'success' || !expected) {
      return json({ success: false, error: 'Payment could not be verified.' }, 402);
    }

    const metadataUser = tx.metadata?.user_id;
    const amount = Number(tx.amount);
    if (metadataUser !== user.id || amount !== expected.amount || tx.currency !== 'ZAR' || !reference.startsWith(`velynk_${tier}_`)) {
      return json({ success: false, error: 'Payment details did not match this account.' }, 403);
    }

    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation',
    };
    const existingResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=provider_subscription_code,provider_customer_code&limit=1`, { headers });
    if (!existingResponse.ok) {
      console.error('Unable to read existing subscription identifiers', existingResponse.status);
      return json({ success: false, error: 'Payment was verified, but subscription details could not be reconciled yet. Please retry shortly.' }, 502);
    }
    const existingRows = await existingResponse.json();
    const existing = existingRows?.[0] || {};
    const providerSubscriptionCode = tx.subscription_code || tx.plan_object?.subscription_code || existing.provider_subscription_code || null;
    const providerCustomerCode = tx.customer?.customer_code || existing.provider_customer_code || null;

    const upsert = await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?on_conflict=user_id`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        user_id: user.id,
        tier: expected.tier,
        status: 'active',
        unlocked_templates: expected.templates,
        provider: 'paystack',
        provider_reference: reference,
        provider_customer_code: providerCustomerCode,
        provider_subscription_code: providerSubscriptionCode,
        cancel_at_period_end: false,
        current_period_start: new Date().toISOString(),
      }),
    });
    if (!upsert.ok) {
      console.error('Subscription upsert failed', await upsert.text());
      return json({ success: false, error: 'Payment verified but account activation failed. Support can reconcile it safely.' }, 500);
    }

    return json({ success: true, tier: expected.tier });
  } catch (error) {
    console.error('paystack-verify error', error);
    return json({ success: false, error: 'Unable to verify payment.' }, 500);
  }
}

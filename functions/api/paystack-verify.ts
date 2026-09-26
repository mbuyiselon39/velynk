import { verifyUser, unauthorized } from './_auth';

const PLANS = {
  growth: { amount: 8900, tier: 'growth', templates: ['classic-ledger','mono-typewriter','mageplaza-bold','go-receipt','rimiti-elegant','spr-statement','kimai-timesheet'] },
  pro: { amount: 11900, tier: 'pro', templates: ['classic-ledger','mono-typewriter','mageplaza-bold','go-receipt','rimiti-elegant','spr-statement','kimai-timesheet','usgc-federal','edison-pro','anvil-letter'] },
} as const;

export async function onRequestGet(context: any): Promise<Response> {
  const { request, env } = context;
  const json = (body: any, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
  const user = await verifyUser(request, env);
  if (!user) return unauthorized();
  if (!env.PAYSTACK_SECRET_KEY || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return json({ success: false, error: 'Payment verification is not configured.' }, 503);
  }

  const reference = new URL(request.url).searchParams.get('reference') || '';
  if (!/^[A-Za-z0-9_.=-]{10,100}$/.test(reference)) return json({ success: false, error: 'Invalid payment reference.' }, 400);

  try {
    const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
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
    if (metadataUser !== user.id || amount !== expected.amount || tx.currency !== 'ZAR') {
      return json({ success: false, error: 'Payment details did not match this account.' }, 403);
    }

    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates,return=representation',
    };
    const upsert = await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        user_id: user.id,
        tier: expected.tier,
        status: 'active',
        unlocked_templates: expected.templates,
        provider: 'paystack',
        provider_reference: reference,
        provider_customer_code: tx.customer?.customer_code || null,
        provider_subscription_code: tx.plan_object?.subscription_code || tx.subscription_code || null,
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

import { PAYSTACK_PLAN_AMOUNTS, PLANS } from '../../plans';

async function verifySignature(rawBody: string, signature: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-512' }, false, ['sign']);
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
  const hex = Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
  return hex === signature.toLowerCase();
}

async function findSubscription(env: any, code?: string, customerCode?: string) {
  if (!code && !customerCode) return null;
  const base = `${env.SUPABASE_URL}/rest/v1/subscriptions`;
  const headers = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
  const query = code
    ? `provider_subscription_code=eq.${encodeURIComponent(code)}&select=user_id,tier,status`
    : `provider_customer_code=eq.${encodeURIComponent(customerCode!)}&select=user_id,tier,status`;
  const res = await fetch(`${base}?${query}&limit=1`, { headers });
  const rows = res.ok ? await res.json() : [];
  return rows?.[0] || null;
}

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;
  const raw = await request.text();
  if (!env.PAYSTACK_SECRET_KEY || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return new Response('Not configured', { status: 503 });
  const signature = request.headers.get('x-paystack-signature') || '';
  if (!signature || !(await verifySignature(raw, signature, env.PAYSTACK_SECRET_KEY))) return new Response('Invalid signature', { status: 401 });

  try {
    const event = JSON.parse(raw);
    const data = event?.data || {};
    const code = data?.subscription_code || data?.subscription?.subscription_code;
    const customerCode = data?.customer?.customer_code || data?.customer_code;
    let sub = await findSubscription(env, code, customerCode);

    if (event.event === 'charge.success' && data.status === 'success') {
      const tier = data?.metadata?.plan_tier;
      const userId = data?.metadata?.user_id;
      if (userId && (tier === 'growth' || tier === 'pro' || tier === 'enterprise') && Number(data.amount) === PAYSTACK_PLAN_AMOUNTS[tier] && data.currency === 'ZAR') {
        sub = { user_id: userId, tier, status: 'active' };
      }
    }

    if (!sub) return new Response('ok', { status: 200 });

    const status = event.event === 'invoice.payment_failed' ? 'past_due'
      : event.event === 'subscription.disable' ? 'canceled'
      : event.event === 'subscription.not_renew' ? 'active'
      : 'active';

    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'resolution=merge-duplicates',
    };
    const subscriptionPatch: Record<string, unknown> = { status, provider: 'paystack' };
    if (event.event === 'subscription.not_renew') subscriptionPatch.cancel_at_period_end = true;
    if (event.event === 'subscription.disable') {
      subscriptionPatch.tier = 'free';
      subscriptionPatch.unlocked_templates = PLANS.free.unlockedTemplates;
      subscriptionPatch.cancel_at_period_end = false;
    }
    await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(sub.user_id)}`, {
      method: 'PATCH',
      headers,
      body: JSON.stringify(subscriptionPatch),
    });
    return new Response('ok', { status: 200 });
  } catch (error) {
    console.error('paystack-webhook error', error);
    return new Response('ok', { status: 200 });
  }
}

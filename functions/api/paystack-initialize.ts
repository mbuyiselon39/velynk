import { verifyUser, unauthorized, json as jsonResponse, rateLimit, tooManyRequests, readJsonBody, isEmail } from './_auth';
import { PAYSTACK_PLAN_AMOUNTS } from '../../plans';

// Amounts are in the smallest currency unit (cents), matching Paystack's API.
// Keep these in lockstep with plans.ts priceZAR.
const PLANS = {
  growth: { amount: PAYSTACK_PLAN_AMOUNTS.growth, planEnv: 'PAYSTACK_GROWTH_PLAN_CODE', name: 'Starter' },
  pro: { amount: PAYSTACK_PLAN_AMOUNTS.pro, planEnv: 'PAYSTACK_PRO_PLAN_CODE', name: 'Pro' },
  enterprise: { amount: PAYSTACK_PLAN_AMOUNTS.enterprise, planEnv: 'PAYSTACK_ENTERPRISE_PLAN_CODE', name: 'Enterprise' },
} as const;

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;
  const json = jsonResponse;
  const user = await verifyUser(request, env);
  if (!user) return unauthorized();

  // Checkout initialisation creates a real transaction record at Paystack.
  const limit = rateLimit(`pay-init:${user.id}`, 10, 60_000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);

  try {
    const body = await readJsonBody(request, 8 * 1024);
    if (!body) return json({ success: false, error: 'Invalid request payload.' }, 400);
    const planTier = body?.planTier as keyof typeof PLANS;
    const plan = PLANS[planTier];
    if (!plan) return json({ success: false, error: 'Invalid plan.' }, 400);
    // Paystack requires a genuine email; never forward an empty or garbled one.
    if (!isEmail(user.email)) return json({ success: false, error: 'Your account needs a valid email address before checkout.' }, 400);
    if (!env.PAYSTACK_SECRET_KEY) return json({ success: false, error: 'Paystack is not configured.' }, 503);
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ success: false, error: 'Subscription storage is not configured.' }, 503);

    const planCode = env[plan.planEnv];
    if (!planCode) return json({ success: false, error: `${plan.name} Paystack plan is not configured.` }, 503);

    const currentResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=tier,status&limit=1`,
      { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } },
    );
    if (!currentResponse.ok) return json({ success: false, error: 'Unable to confirm your current subscription. Please try again.' }, 502);
    const currentRows = await currentResponse.json();
    const currentSubscription = currentRows?.[0];
    if (currentSubscription?.tier && currentSubscription.tier !== 'free' && currentSubscription.status !== 'canceled') {
      return json({ success: false, error: 'You already have a paid subscription. Manage or cancel it before starting another plan to avoid duplicate billing.' }, 409);
    }

    // Paystack ignores the transaction amount when a recurring plan code is
    // supplied. Fetch the plan first so a stale dashboard plan can never
    // charge a different price from the one shown in Velynk.
    const planResponse = await fetch(`https://api.paystack.co/plan/${encodeURIComponent(planCode)}`, {
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
      signal: AbortSignal.timeout(12_000),
    });
    const planResult = await planResponse.json().catch(() => ({}));
    const configuredPlan = planResult?.data;
    if (
      !planResponse.ok ||
      !planResult?.status ||
      Number(configuredPlan?.amount) !== plan.amount ||
      configuredPlan?.currency !== 'ZAR' ||
      configuredPlan?.interval !== 'monthly'
    ) {
      console.error('Paystack plan configuration does not match Velynk pricing', planTier);
      return json({ success: false, error: `The ${plan.name} recurring plan is not configured at the current Velynk price. Update its Paystack plan code in Cloudflare before checkout.` }, 503);
    }

    const origin = new URL(request.url).origin;
    const reference = `velynk_${planTier}_${crypto.randomUUID().replace(/-/g, '')}`;
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
      signal: AbortSignal.timeout(15_000),
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: user.email,
        amount: plan.amount,
        currency: 'ZAR',
        reference,
        plan: planCode,
        callback_url: `${origin}/?payment=paystack&reference=${encodeURIComponent(reference)}`,
        metadata: {
          user_id: user.id,
          plan_tier: planTier,
          product: 'velynk',
        },
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.status || !data?.data?.authorization_url) {
      console.error('Paystack initialization failed', response.status);
      return json({ success: false, error: 'Paystack could not initialize the payment.' }, 502);
    }
    return json({ success: true, authorization_url: data.data.authorization_url, reference });
  } catch (error) {
    console.error('paystack-initialize error', error);
    return json({ success: false, error: 'Unable to initialize checkout.' }, 500);
  }
}

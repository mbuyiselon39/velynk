import { verifyUser, unauthorized } from './_auth';

const PLANS = {
  growth: { amount: 8900, planEnv: 'PAYSTACK_GROWTH_PLAN_CODE', name: 'Growth Plan' },
  pro: { amount: 11900, planEnv: 'PAYSTACK_PRO_PLAN_CODE', name: 'Pro Plan' },
} as const;

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;
  const json = (body: any, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
  const user = await verifyUser(request, env);
  if (!user) return unauthorized();

  try {
    const body = await request.json().catch(() => ({}));
    const planTier = body?.planTier as keyof typeof PLANS;
    const plan = PLANS[planTier];
    if (!plan) return json({ success: false, error: 'Invalid plan.' }, 400);
    if (!env.PAYSTACK_SECRET_KEY) return json({ success: false, error: 'Paystack is not configured.' }, 503);

    const planCode = env[plan.planEnv];
    if (!planCode) return json({ success: false, error: `${plan.name} Paystack plan is not configured.` }, 503);

    const origin = new URL(request.url).origin;
    const reference = `velynk_${planTier}_${crypto.randomUUID().replaceAll('-', '')}`;
    const response = await fetch('https://api.paystack.co/transaction/initialize', {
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

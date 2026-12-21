import { verifyUser, unauthorized, json as jsonResponse, rateLimit, tooManyRequests } from './_auth';

export async function onRequestGet(context: any): Promise<Response> {
  const { request, env } = context;
  const user = await verifyUser(request, env);
  if (!user) return unauthorized();
  const limit = rateLimit(`pay-manage:${user.id}`, 5, 60_000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);
  if (!env.PAYSTACK_SECRET_KEY || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return jsonResponse({ success: false, error: 'Subscription management is not configured.' }, 503);
  }

  try {
    const dbResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=tier,status,provider_subscription_code&limit=1`,
      { headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` } },
    );
    if (!dbResponse.ok) return jsonResponse({ success: false, error: 'Unable to load your subscription.' }, 502);
    const rows = await dbResponse.json();
    const subscription = rows?.[0];
    const code = subscription?.provider_subscription_code;
    if (!code || subscription.tier === 'free' || subscription.status === 'canceled') {
      return jsonResponse({ success: false, error: 'No active Paystack subscription is linked to this account. Please contact support if you still see recurring charges.' }, 409);
    }

    const response = await fetch(`https://api.paystack.co/subscription/${encodeURIComponent(code)}/manage/link`, {
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
      signal: AbortSignal.timeout(12_000),
    });
    const payload = await response.json().catch(() => ({}));
    const link = payload?.data?.link;
    if (!response.ok || !payload?.status || typeof link !== 'string' || !link.startsWith('https://paystack.com/')) {
      return jsonResponse({ success: false, error: 'Paystack could not create a subscription management link. Please try again or contact support.' }, 502);
    }
    return jsonResponse({ success: true, url: link });
  } catch (error) {
    console.error('paystack-manage-link error', error);
    return jsonResponse({ success: false, error: 'Unable to open subscription management right now.' }, 500);
  }
}

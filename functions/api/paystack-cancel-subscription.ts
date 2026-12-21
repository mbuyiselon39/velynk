import { verifyUser, unauthorized, json as jsonResponse, rateLimit, tooManyRequests } from './_auth';
import { PLANS } from '../../plans';

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;
  const user = await verifyUser(request, env);
  if (!user) return unauthorized();
  const limit = rateLimit(`pay-cancel:${user.id}`, 3, 60_000);
  if (!limit.allowed) return tooManyRequests(limit.retryAfter);
  if (!env.PAYSTACK_SECRET_KEY || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    return jsonResponse({ success: false, error: 'Subscription cancellation is not configured.' }, 503);
  }

  try {
    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    };
    const dbResponse = await fetch(
      `${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=tier,status,provider_subscription_code&limit=1`,
      { headers },
    );
    if (!dbResponse.ok) return jsonResponse({ success: false, error: 'Unable to load your subscription.' }, 502);
    const rows = await dbResponse.json();
    const subscription = rows?.[0];
    const code = subscription?.provider_subscription_code;
    if (!code || subscription.tier === 'free' || subscription.status === 'canceled') {
      return jsonResponse({ success: false, error: 'No active Paystack subscription is linked to this account.' }, 409);
    }

    const fetchResponse = await fetch(`https://api.paystack.co/subscription/${encodeURIComponent(code)}`, {
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}` },
      signal: AbortSignal.timeout(12_000),
    });
    const fetched = await fetchResponse.json().catch(() => ({}));
    const emailToken = fetched?.data?.email_token;
    if (!fetchResponse.ok || !fetched?.status || !emailToken) {
      return jsonResponse({ success: false, error: 'Paystack could not verify the subscription cancellation details.' }, 502);
    }

    const disableResponse = await fetch('https://api.paystack.co/subscription/disable', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.PAYSTACK_SECRET_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, token: emailToken }),
      signal: AbortSignal.timeout(12_000),
    });
    const disabled = await disableResponse.json().catch(() => ({}));
    if (!disableResponse.ok || !disabled?.status) {
      return jsonResponse({ success: false, error: disabled?.message || 'Paystack could not cancel the recurring subscription.' }, 502);
    }

    const update = await fetch(
      `${env.SUPABASE_URL}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}`,
      {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          tier: 'free',
          status: 'canceled',
          unlocked_templates: PLANS.free.unlockedTemplates,
          cancel_at_period_end: false,
        }),
      },
    );
    if (!update.ok) {
      // Paystack cancellation succeeded; its subscription.disable webhook will
      // retry the local entitlement update.
      console.error('Paystack cancelled subscription but local sync failed', update.status);
      return jsonResponse({ success: true, message: 'Recurring billing was cancelled. Account access will sync shortly.' });
    }
    return jsonResponse({ success: true, message: 'Recurring billing was cancelled. Your account has moved to Starter Pack.' });
  } catch (error) {
    console.error('paystack-cancel-subscription error', error);
    return jsonResponse({ success: false, error: 'Unable to cancel your subscription right now.' }, 500);
  }
}

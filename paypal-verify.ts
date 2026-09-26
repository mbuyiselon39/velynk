// =====================================================================
// VELYNK · SERVER-SIDE PAYPAL CAPTURE VERIFICATION + PLAN UPGRADE
// =====================================================================
// Mapped as a Cloudflare Pages Function at /api/paypal-verify.
//
// WHY THIS FILE EXISTS (read before deleting it):
// PayPalCheckout.tsx creates and captures the order entirely in the
// browser. That is fine for money movement (PayPal owns that part), but
// the PREVIOUS version of this app trusted the browser's `onSuccess`
// callback to also grant the paid tier, by writing directly to the
// `subscriptions` table with the anon key. Anyone with devtools open
// could call `supabase.from('subscriptions').update({ tier: 'pro' })`
// and get every paid feature for free - no payment required.
//
// This function is the fix. The client sends the PayPal orderID here.
// We:
//   1. Ask PayPal's own servers (not the browser) whether that order was
//      actually captured, and for how much / which currency.
//   2. Confirm the captured amount matches the plan the user claims to
//      have bought (protects against a tampered client sending a real
//      but mismatched orderID/amount pair).
//   3. Only then write the subscription tier, using the Supabase
//      service_role key, which bypasses RLS - this is the ONLY code path
//      in the whole app that is allowed to set a paid tier.
//
// Required environment variables (set in Cloudflare Pages > Settings >
// Environment variables - NEVER prefix these with VITE_, or they will be
// bundled into client JS):
//   PAYPAL_CLIENT_ID          (server-side; separate from VITE_PAYPAL_CLIENT_ID)
//   PAYPAL_CLIENT_SECRET
//   PAYPAL_ENV                "sandbox" | "live"
//   SUPABASE_URL
//   SUPABASE_SERVICE_ROLE_KEY (Project Settings > API > service_role - secret!)
// =====================================================================

interface VerifyBody {
  orderID: string;
  userId: string;
  planTier: 'growth' | 'pro';
  expectedAmount: number;
  expectedCurrency: string;
  unlockedTemplates: string[];
}

const PAYPAL_API_BASE: Record<string, string> = {
  sandbox: 'https://api-m.sandbox.paypal.com',
  live: 'https://api-m.paypal.com',
};

async function getPayPalAccessToken(env: any): Promise<string> {
  const base = PAYPAL_API_BASE[env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox'];
  const basicAuth = btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`);
  const res = await fetch(`${base}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });
  if (!res.ok) throw new Error(`PayPal auth failed: ${res.status}`);
  const data = await res.json();
  return data.access_token;
}

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;
  const json = (body: any, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  try {
    const body: VerifyBody = await request.json();
    const { orderID, userId, planTier, expectedAmount, expectedCurrency, unlockedTemplates } = body;

    if (!orderID || !userId || !planTier || !expectedAmount || !expectedCurrency) {
      return json({ success: false, error: 'Missing required fields.' }, 400);
    }

    if (!env.PAYPAL_CLIENT_ID || !env.PAYPAL_CLIENT_SECRET) {
      return json({ success: false, error: 'PayPal server credentials are not configured.' }, 500);
    }
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return json({ success: false, error: 'Supabase service role is not configured.' }, 500);
    }

    // 1. Ask PayPal directly whether this order was really captured.
    const accessToken = await getPayPalAccessToken(env);
    const base = PAYPAL_API_BASE[env.PAYPAL_ENV === 'live' ? 'live' : 'sandbox'];
    const orderRes = await fetch(`${base}/v2/checkout/orders/${orderID}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!orderRes.ok) return json({ success: false, error: 'Could not verify order with PayPal.' }, 402);
    const order = await orderRes.json();

    const capture = order.purchase_units?.[0]?.payments?.captures?.[0];
    const capturedAmount = parseFloat(capture?.amount?.value ?? '0');
    const capturedCurrency = capture?.amount?.currency_code;

    const isCompleted = order.status === 'COMPLETED' && capture?.status === 'COMPLETED';
    const amountMatches = Math.abs(capturedAmount - expectedAmount) < 0.01;
    const currencyMatches = capturedCurrency === expectedCurrency;

    if (!isCompleted || !amountMatches || !currencyMatches) {
      return json({
        success: false,
        error: 'Payment could not be verified. No changes were made to your plan.',
      }, 402);
    }

    // 2. Payment is genuine - now (and only now) upgrade the plan, using the
    // service role key so this bypasses the "downgrade only" client RLS
    // policy on purpose, from a trusted server context.
    const upsertRes = await fetch(`${env.SUPABASE_URL}/rest/v1/subscriptions`, {
      method: 'POST',
      headers: {
        apikey: env.SUPABASE_SERVICE_ROLE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=representation',
      },
      body: JSON.stringify({
        user_id: userId,
        tier: planTier,
        status: 'active',
        unlocked_templates: unlockedTemplates,
        current_period_start: new Date().toISOString(),
      }),
    });

    if (!upsertRes.ok) {
      const errText = await upsertRes.text();
      throw new Error(`Supabase upsert failed: ${errText}`);
    }

    return json({ success: true, tier: planTier, orderID });
  } catch (error: any) {
    console.error('paypal-verify error:', error);
    return json({ success: false, error: error.message || 'Verification failed.' }, 500);
  }
}

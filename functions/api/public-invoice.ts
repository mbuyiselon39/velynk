import { rateLimit, clientKey, tooManyRequests, json as jsonResponse } from './_auth';

/* =====================================================================
   PUBLIC INVOICE VIEW
   ---------------------------------------------------------------------
   Tokenised, read-only. The share token in the URL is the credential, so
   this endpoint is deliberately unauthenticated, and therefore deliberately
   narrow:
     - a token must be present, high-entropy and correctly shaped
     - the caller is throttled per IP, which caps token guessing
     - only client-safe columns are selected, so internal fields (user_id,
       share token, payment references) never leave the database
     - every failure returns the same shape, so probe results are not
       distinguishable beyond "found" and "not found"
   ===================================================================== */

const TOKEN_RE = /^[A-Za-z0-9_-]{20,200}$/;

export async function onRequestGet(context: any): Promise<Response> {
  const { request, env } = context;
  const json = (body: any, status = 200) => jsonResponse(body, status);
  try {
    // 30 lookups a minute per IP is generous for a human opening a link and
    // far too slow to enumerate a 128-bit token space.
    const limit = rateLimit(`public-invoice:${clientKey(request)}`, 30, 60_000);
    if (!limit.allowed) return tooManyRequests(limit.retryAfter);

    const token = new URL(request.url).searchParams.get('token') || '';
    if (!TOKEN_RE.test(token)) return json({ success: false, error: 'Invalid or missing invoice link.' }, 400);
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return json({ success: false, error: 'Invoice sharing is not configured.' }, 503);
    const headers = { apikey: env.SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}` };
    const encoded = encodeURIComponent(token);
    const invRes = await fetch(`${env.SUPABASE_URL}/rest/v1/invoices?share_token=eq.${encoded}&select=id,number,date,due_date,status,notes,terms,client_id,user_id&limit=1`, { headers });
    if (!invRes.ok) throw new Error('invoice lookup failed');
    const invoice = (await invRes.json())?.[0];
    if (!invoice) return json({ success: false, error: 'This invoice link is invalid or no longer active.' }, 404);
    const itemsRes = await fetch(`${env.SUPABASE_URL}/rest/v1/invoice_items?invoice_id=eq.${encodeURIComponent(invoice.id)}&select=description,quantity,rate,tax_rate,discount,unit`, { headers });
    const clientRes = await fetch(`${env.SUPABASE_URL}/rest/v1/clients?id=eq.${encodeURIComponent(invoice.client_id)}&select=name,company,address,email,phone,tax_id&limit=1`, { headers });
    const profileRes = await fetch(`${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${encodeURIComponent(invoice.user_id)}&select=business_name,address,email,phone,tax_id,website,currency&limit=1`, { headers });
    return json({ success: true, data: {
      invoiceNumber: invoice.number, date: invoice.date, dueDate: invoice.due_date, status: invoice.status,
      notes: invoice.notes, terms: invoice.terms,
      items: itemsRes.ok ? await itemsRes.json() : [],
      client: clientRes.ok ? ((await clientRes.json())?.[0] || {}) : {},
      business: profileRes.ok ? ((await profileRes.json())?.[0] || {}) : {},
    }});
  } catch (error) {
    console.error('public-invoice error', error);
    return json({ success: false, error: 'Could not load this invoice right now.' }, 500);
  }
}

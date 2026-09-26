// =====================================================================
// VELYNK · PUBLIC INVOICE LOOKUP (Client Portal foundation)
// =====================================================================
// Mapped as a Cloudflare Pages Function at /api/public-invoice.
//
// InvoiceNinja calls this a "Client Portal"; Invoiless calls it a
// "shareable invoice link." Same underlying idea either way: a client
// should be able to open one invoice without ever creating a VELYNK
// account or logging in. This endpoint is the ONLY way that happens -
// it takes an unguessable share token and returns exactly one invoice's
// public-safe fields. It never returns a client's other invoices, the
// business's full client list, or anything else in the account.
//
// Security model, explicitly:
//   - The token is a long random string (see src/App.tsx generateShareToken),
//     stored on the invoice row itself. Nothing is derivable from it.
//   - This function uses the Supabase service_role key deliberately, so
//     it bypasses RLS - but it compensates by hand-filtering to exactly
//     one row (WHERE share_token = <token>) and hand-picking which
//     columns leave this function. Never return `select('*')` here.
//   - An invoice with no share_token (the default) can never be fetched
//     this way, at any token value - sharing is opt-in per invoice.
// =====================================================================

export async function onRequestGet(context: any): Promise<Response> {
  const { request, env } = context;
  const json = (body: any, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

  try {
    const url = new URL(request.url);
    const token = url.searchParams.get('token');
    if (!token || token.length < 20) {
      return json({ success: false, error: 'Invalid or missing invoice link.' }, 400);
    }
    if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
      return json({ success: false, error: 'This feature is not configured yet.' }, 500);
    }

    const headers = {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    };

    // 1. Look up the invoice by token only - never by id, never a list.
    const invRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/invoices?share_token=eq.${encodeURIComponent(token)}&select=id,number,date,due_date,status,notes,terms,client_id,user_id`,
      { headers }
    );
    if (!invRes.ok) throw new Error('Lookup failed');
    const invoices = await invRes.json();
    const invoice = invoices?.[0];
    if (!invoice) return json({ success: false, error: 'This invoice link is invalid or is no longer being shared.' }, 404);

    // 2. Line items for that one invoice.
    const itemsRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/invoice_items?invoice_id=eq.${invoice.id}&select=description,quantity,rate,tax_rate,discount,unit`,
      { headers }
    );
    const items = itemsRes.ok ? await itemsRes.json() : [];

    // 3. Just enough client info to address the invoice - not the client's other records.
    const clientRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/clients?id=eq.${invoice.client_id}&select=name,company,address,email,phone,tax_id`,
      { headers }
    );
    const client = clientRes.ok ? (await clientRes.json())?.[0] ?? {} : {};

    // 4. Just enough business info to brand the invoice - not the owner's account details.
    const profileRes = await fetch(
      `${env.SUPABASE_URL}/rest/v1/profiles?id=eq.${invoice.user_id}&select=business_name,address,email,phone,tax_id,website,currency`,
      { headers }
    );
    const business = profileRes.ok ? (await profileRes.json())?.[0] ?? {} : {};

    return json({
      success: true,
      data: {
        invoiceNumber: invoice.number,
        date: invoice.date,
        dueDate: invoice.due_date,
        status: invoice.status,
        notes: invoice.notes,
        terms: invoice.terms,
        items,
        client,
        business,
      },
    });
  } catch (error: any) {
    console.error('public-invoice error:', error);
    return json({ success: false, error: 'Could not load this invoice right now - please try again shortly.' }, 500);
  }
}

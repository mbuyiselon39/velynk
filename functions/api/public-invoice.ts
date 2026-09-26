export async function onRequestGet(context: any): Promise<Response> {
  const { request, env } = context;
  const json = (body: any, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  try {
    const token = new URL(request.url).searchParams.get('token') || '';
    if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) return json({ success: false, error: 'Invalid or missing invoice link.' }, 400);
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

// =====================================================================
// VELYNK · AI RECEIPT SCANNER
// =====================================================================
// Mapped as a Cloudflare Pages Function at /api/scan-receipt.
//
// Two products informed this: Invoscope (AI-powered invoice/receipt
// field extraction - vendor, date, total, line items, straight to a
// spreadsheet) and Receipt Stash ("real-time expense capture and
// processing... in under 5 seconds", snap a photo, get a coded expense).
// This endpoint is VELYNK's version of both: send it a receipt photo,
// get back the fields the Expenses form needs, pre-filled and ready for
// a one-second review - never auto-saved, since a misread total or the
// wrong category should always get a human glance before it hits the
// books.
//
// Accepts: { imageBase64: string (no data: prefix), mimeType: string }
// Returns: { success, data: { vendor, date, amount, currency, category,
//            taxAmount, description, lineItems } }
// =====================================================================

import { verifyUser } from './_auth';

const CATEGORY_OPTIONS = [
  'Travel', 'Meals & Entertainment', 'Software & Subscriptions', 'Office Supplies',
  'Marketing & Advertising', 'Utilities', 'Professional Fees', 'Equipment',
  'Insurance', 'Rent', 'Bank & Transaction Fees', 'Shipping & Postage', 'Other',
];

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;
  const json = (body: any, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

  // See ai-generate.ts for why this is identify-not-block: VELYNK works
  // without an account, so receipt scanning should too. Abuse control
  // belongs in a Cloudflare Rate Limiting Rule on this path, not here.
  await verifyUser(request, env);

  try {
    const { imageBase64, mimeType } = await request.json();
    if (!imageBase64 || !mimeType) {
      return json({ success: false, error: 'No receipt image was provided.' }, 400);
    }
    if (!mimeType.startsWith('image/') && mimeType !== 'application/pdf') {
      return json({ success: false, error: 'Please upload a photo or PDF of the receipt.' }, 400);
    }
    // Rough safety cap so a single request can't balloon - ~8MB of base64.
    if (imageBase64.length > 11_000_000) {
      return json({ success: false, error: 'That file is too large - try a smaller photo or a clearer crop.' }, 400);
    }

    const apiKey = env.GEMINI_API_KEY;
    if (!apiKey) return json({ success: false, error: 'Receipt scanning is not configured yet.' }, 500);

    const aiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { inlineData: { mimeType, data: imageBase64 } },
              {
                text: `You are looking at a photo or scan of a business receipt or bill. Extract the following as a single raw JSON object - no markdown, no commentary:
- "vendor" (string, the merchant/supplier name, "" if illegible)
- "date" (string, ISO format YYYY-MM-DD, best guess from the receipt; use today if truly unreadable)
- "amount" (number, the FINAL total paid, not the subtotal)
- "currency" (string, ISO 3-letter code, guess from symbols/context, default "ZAR")
- "taxAmount" (number, VAT/tax portion if shown separately, 0 if not shown)
- "category" (string, pick the single best fit from EXACTLY this list: ${CATEGORY_OPTIONS.join(', ')})
- "description" (string, a short human-readable summary like "Office lunch at Mugg & Bean" or "AWS hosting - March")
- "lineItems" (array of {description, amount}, only if individual items are clearly listed; [] otherwise)
- "confidence" (string, one of "high", "medium", "low" - your own honest assessment of how legible/complete this receipt was)
If this image is not a receipt/bill/invoice at all, return {"error": "not_a_receipt"} instead.`,
              },
            ],
          }],
        }),
      }
    );

    if (!aiRes.ok) {
      const errText = await aiRes.text();
      throw new Error(`AI vision request failed (${aiRes.status}): ${errText}`);
    }

    const aiData = await aiRes.json();
    const rawText = aiData.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const cleaned = rawText.replace(/```json|```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    if (parsed.error === 'not_a_receipt') {
      return json({ success: false, error: "That doesn't look like a receipt - try a clearer photo of just the receipt itself." }, 422);
    }

    // Never trust the model's category blindly - clamp to the list we actually support in the app.
    if (!CATEGORY_OPTIONS.includes(parsed.category)) parsed.category = 'Other';
    parsed.amount = Number(parsed.amount) || 0;
    parsed.taxAmount = Number(parsed.taxAmount) || 0;

    return json({ success: true, data: parsed });
  } catch (error: any) {
    console.error('scan-receipt error:', error);
    return json({ success: false, error: 'Could not read that receipt - please try a clearer photo or enter it manually.' }, 500);
  }
}

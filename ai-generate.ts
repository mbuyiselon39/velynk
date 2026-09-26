// =====================================================================
// VELYNK · NATURAL LANGUAGE AI INVOICE GENERATION PIPELINE
// =====================================================================
// Mapped as a Cloudflare Pages Function at /api/ai-generate.
// Edge-native, runs on the V8 runtime engine with zero Node.js native filesystem access.
// Converts raw prompt texts like "Bill ABC Corp R4500 for copywriting..."
// into structured Velynk invoice and client data payloads.
// =====================================================================

import { verifyUser } from './_auth';

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;

  // VELYNK works fully without an account (local-only mode is a deliberate
  // product choice), so this deliberately does NOT hard-require sign-in -
  // that would break AI invoice generation for every anonymous user. We
  // still identify the caller when a session is present (useful for
  // future per-user quotas / abuse investigation), and rely on a
  // Cloudflare Rate Limiting Rule (dashboard > Security > WAF, scoped to
  // /api/ai-generate) for the actual "don't let someone hammer this for
  // free" protection - see functions/api/_auth.ts for why that belongs
  // at the edge rather than in this function.
  const user = await verifyUser(request, env);

  try {
    const { promptText } = await request.json();

    if (!promptText || !promptText.trim()) {
      return new Response(JSON.stringify({ success: false, error: 'Empty prompt text provided' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const apiKey = env.GEMINI_API_KEY || 'AIzaSyFakeKeyPlaceholder_PleaseReplaceInCloudflareConsole';

    // Call Gemini 1.5 Flash via standard fetch to extract structured fields.
    // Extremely lightweight, edge-compatible.
    const aiInferenceResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `You are Velynk AI, a world-class financial assistant. Convert this user request into a structured invoice and customer profile: "${promptText}". 
                     Return ONLY a valid, raw JSON dictionary. Do not wrap in markdown code blocks. 
                     The JSON must contain these exact keys:
                     - "clientName" (string, default "New Client")
                     - "companyName" (string, default "")
                     - "email" (string, default "")
                     - "address" (string, default "")
                     - "currency" (string, ISO 3-letter, default "ZAR")
                     - "notes" (string, friendly payment instructions/thank you note)
                     - "items" (list of dictionaries, each containing:
                          - "description" (string, e.g. "Copywriting services")
                          - "quantity" (number, default 1)
                          - "rate" (number, default 0)
                          - "taxRate" (number, default 15)
                          - "unit" (string, default "hr")
                       )`
            }]
          }]
        })
      }
    );

    if (!aiInferenceResponse.ok) {
      const errText = await aiInferenceResponse.text();
      throw new Error(`AI inference API returned status ${aiInferenceResponse.status}: ${errText}`);
    }

    const aiDataText = await aiInferenceResponse.json();
    const rawText = aiDataText.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    const cleanJsonString = rawText.replace(/```json|```/g, '').trim();
    const parsedInvoiceData = JSON.parse(cleanJsonString);

    return new Response(JSON.stringify({
      success: true,
      data: parsedInvoiceData
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('AI Generator Pipeline breakdown:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// =====================================================================
// VELYNK · WHATSAPP BUSINESS TEXT-TO-INVOICE WEBHOOK
// =====================================================================
// Mapped as a Cloudflare Pages Function at /api/whatsapp (or /functions/api/whatsapp.ts).
// Edge-native, runs on the V8 runtime engine with zero Node.js native filesystem access.
// Processes incoming webhook payloads from Meta's Graph API, parses messages
// like "Bill ABC Corp R4500 for copywriting work done this week" via an
// AI inference layer (Gemini or Groq), and registers draft invoices.
// =====================================================================

export async function onRequestPost(context: any): Promise<Response> {
  const { request, env } = context;

  try {
    const payload = await request.json();

    // Extract metadata components from incoming Meta message event object payload arrays
    const entry = payload.entry?.[0];
    const changes = entry?.changes?.[0];
    const messageObject = changes?.value?.messages?.[0];

    if (!messageObject || messageObject.type !== 'text') {
      return new Response(JSON.stringify({ status: 'ignored', reason: 'Non-text message or empty payload' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }

    const senderPhoneNumber = messageObject.from; // Identifier mapping user account records
    const userPromptText = messageObject.text.body; // Incoming text instruction (e.g., "Invoice John 500 ZAR")

    const apiKey = env.GEMINI_API_KEY || 'AIzaSyFakeKeyPlaceholder_PleaseReplaceInCloudflareConsole';

    // Send payload off to Gemini Free Tier mapping structure elements
    const aiInferenceResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `You are Velynk AI, a world-class financial assistant. Extract invoice variables from this user text: "${userPromptText}". 
                     Return ONLY a valid, raw JSON dictionary. Do not wrap in markdown code blocks. 
                     The JSON must contain these exact keys:
                     - "client_name" (string, default "New Client")
                     - "currency" (string, ISO 3-letter, default "ZAR")
                     - "total_amount" (number, default 0)
                     - "description" (string, concise summary of work done)`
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

    // In production, write this transactional draft invoice to Cloudflare D1 or Supabase Postgres
    // to populate the user's dashboard next time they log in.
    console.log(`Generated Invoice Database Draft Payload for client account ${senderPhoneNumber}:`, parsedInvoiceData);

    return new Response(JSON.stringify({
      success: true,
      message: `Invoice draft created successfully for ${parsedInvoiceData.client_name}`,
      processed: parsedInvoiceData
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });

  } catch (error: any) {
    console.error('WhatsApp Webhook Pipeline breakdown:', error);
    return new Response(JSON.stringify({ success: false, error: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// WhatsApp Webhook verification endpoint (GET request required by Meta)
export async function onRequestGet(context: any): Promise<Response> {
  const { searchParams } = new URL(context.request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  // Verify webhook token set in Cloudflare environment
  const verifyToken = context.env.WHATSAPP_VERIFY_TOKEN || 'velynk_verification_token';

  if (mode === 'subscribe' && token === verifyToken) {
    return new Response(challenge, { status: 200 });
  }

  return new Response('Verification failed', { status: 403 });
}

// =====================================================================
// VELYNK · SHARED SERVER-SIDE AUTH CHECK
// =====================================================================
// Every function that spends real money (an AI API call) or touches
// user data must know WHO is calling it, not just trust the request.
// This does that by asking Supabase's own /auth/v1/user endpoint to
// validate the bearer token - no JWT library needed, works fine on the
// Cloudflare Workers runtime, and can't be spoofed client-side since
// Supabase itself is the one confirming the token is real and unexpired.
//
// Usage in a function:
//   const user = await verifyUser(request, env);
//   if (!user) return unauthorized();
// =====================================================================

export interface VerifiedUser {
  id: string;
  email: string | null;
}

export async function verifyUser(request: Request, env: any): Promise<VerifiedUser | null> {
  const authHeader = request.headers.get('Authorization') || '';
  const token = authHeader.replace(/^Bearer\s+/i, '');
  if (!token || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return null;

  try {
    const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY },
    });
    if (!res.ok) return null;
    const user = await res.json();
    if (!user?.id) return null;
    return { id: user.id, email: user.email ?? null };
  } catch {
    return null;
  }
}

export function unauthorized(message = 'Please sign in to use this feature.'): Response {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' },
  });
}

// ---------------------------------------------------------------------
// Minimal in-memory-per-request-isolate rate limiting is not reliable on
// Cloudflare Workers (each isolate is short-lived / can be cold-started
// per request), so real rate limiting for these endpoints should be
// configured as a Cloudflare Rate Limiting Rule in the dashboard
// (Security > WAF > Rate limiting rules) scoped to /api/ai-generate and
// /api/scan-receipt, keyed by the Supabase user id or IP. This file only
// handles the "who is this" half of the problem - the "how often" half
// belongs at the edge, not in application code.
// ---------------------------------------------------------------------

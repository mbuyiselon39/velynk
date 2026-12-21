// =====================================================================
// VELYNK · API AUTHENTICATION & HARDENING HELPERS
// =====================================================================
// Shared by every Pages Function. Centralising these means a new endpoint
// cannot accidentally ship without authentication, input limits or the
// right cache and security headers.
// =====================================================================

export interface VerifiedUser { id: string; email: string | null; }

/** Standard JSON response with no-store caching, used by every endpoint. */
export function json(body: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

export function unauthorized(message = 'Authentication required.'): Response {
  return json({ success: false, error: message }, 401);
}

export function badRequest(message = 'Invalid request.'): Response {
  return json({ success: false, error: message }, 400);
}

export function tooManyRequests(retryAfterSeconds = 60): Response {
  return json(
    { success: false, error: 'Too many requests. Please wait a moment and try again.' },
    429,
    { 'Retry-After': String(retryAfterSeconds) }
  );
}

/**
 * Resolve the caller from their Supabase bearer token.
 *
 * The token is verified against Supabase's own /auth/v1/user endpoint rather
 * than being decoded locally: a decoded JWT only proves the payload was once
 * signed, not that the session is still valid or that the user still exists.
 * This costs one round trip per request and is worth it.
 */
export async function verifyUser(request: Request, env: any): Promise<VerifiedUser | null> {
  const header = request.headers.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return null;

  // A bearer token is never legitimately huge; refuse early rather than
  // forwarding megabytes to the auth service.
  const token = match[1].trim();
  if (token.length < 20 || token.length > 4096) return null;

  try {
    const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const user = await res.json();
    if (!user?.id) return null;

    // Server-side companion to the client MFA challenge. The token has
    // already been verified by Supabase; inspect its AAL claim, and only
    // query factor enrollment for AAL1 sessions. This protects Pages
    // Functions that use service-role access and would bypass table RLS.
    const jwtPayload = token.split('.')[1];
    let assuranceLevel = 'aal1';
    try {
      const base64 = jwtPayload.replace(/-/g, '+').replace(/_/g, '/');
      const decoded = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
      assuranceLevel = decoded?.aal || 'aal1';
    } catch {
      return null;
    }
    if (assuranceLevel !== 'aal2') {
      const factorsResponse = await fetch(`${env.SUPABASE_URL}/rest/v1/auth/factors?select=factor_type,status`, {
        headers: { Authorization: `Bearer ${token}`, apikey: env.SUPABASE_ANON_KEY },
        signal: AbortSignal.timeout(8000),
      });
      if (!factorsResponse.ok) return null;
      const factors = await factorsResponse.json();
      const verifiedFactor = Array.isArray(factors) && factors.some((factor: any) =>
        factor.status === 'verified' && (factor.factor_type === 'totp' || factor.factor_type === 'phone')
      );
      if (verifiedFactor) return null;
    }

    return { id: user.id, email: user.email ?? null };
  } catch {
    return null;
  }
}

/**
 * Best-effort fixed-window rate limiter.
 *
 * Cloudflare isolates do not share memory, so this bounds abuse per isolate
 * rather than globally. It is a real speed bump (each burst costs an attacker
 * a cold start) but not a substitute for the edge rate limiting configured in
 * the Cloudflare dashboard. Documented here so nobody mistakes it for more.
 */
const buckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    // Opportunistic cleanup so the map cannot grow without bound.
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) if (now >= v.resetAt) buckets.delete(k);
    }
    return { allowed: true, retryAfter: 0 };
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    return { allowed: false, retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfter: 0 };
}

/** Client identifier for rate limiting: prefer Cloudflare's own client IP. */
export function clientKey(request: Request): string {
  return (
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-real-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() ||
    'unknown'
  );
}

/**
 * Parse a JSON body with a hard size ceiling.
 * Reading the raw text first means a 50 MB payload is rejected before it is
 * parsed into memory.
 */
export async function readJsonBody(request: Request, maxBytes = 64 * 1024): Promise<any | null> {
  try {
    const text = await request.text();
    if (text.length > maxBytes) return null;
    if (!text) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

/** Strip control characters and collapse whitespace from untrusted strings. */
export function sanitiseText(value: unknown, maxLength = 500): string {
  if (typeof value !== 'string') return '';
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/** Validate an email address without over-fitting to RFC 5322. */
export function isEmail(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

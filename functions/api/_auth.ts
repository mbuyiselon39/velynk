export interface VerifiedUser { id: string; email: string | null; }

export async function verifyUser(request: Request, env: any): Promise<VerifiedUser | null> {
  const header = request.headers.get('Authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) return null;
  try {
    const res = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${match[1]}`, apikey: env.SUPABASE_ANON_KEY },
    });
    if (!res.ok) return null;
    const user = await res.json();
    return user?.id ? { id: user.id, email: user.email ?? null } : null;
  } catch { return null; }
}

export function unauthorized(message = 'Authentication required.'): Response {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status: 401, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  });
}

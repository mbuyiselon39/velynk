import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import { supabase, isSupabaseConfigured } from './supabaseClient';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isConfigured: boolean;
  mfaRequired: boolean;
  authPending: boolean;
  verifyMfa: (code: string) => Promise<{ error: string | null }>;
  signUp: (email: string, password: string, businessName: string) => Promise<{ error: string | null }>;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<{ error: string | null }>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [authPending, setAuthPending] = useState(false);
  const [mfaFactorId, setMfaFactorId] = useState<string | null>(null);

  const resolveRequiredMfaFactor = async (): Promise<string | null> => {
    if (!supabase) return null;
    const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (assuranceError) throw assuranceError;
    if (assurance?.currentLevel !== 'aal2' && assurance?.nextLevel === 'aal2') {
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) throw factorsError;
      const factor = factors?.totp?.find((item) => item.status === 'verified');
      if (!factor) throw new Error('A second factor is required, but no verified authenticator is available.');
      return factor.id;
    }
    return null;
  };

  useEffect(() => {
    const client = supabase;
    if (!client) {
      setLoading(false);
      return;
    }

    let active = true;
    client.auth.getSession().then(async ({ data }) => {
      let resolvedSession = data.session;
      if (resolvedSession) {
        setAuthPending(true);
        try {
          const factorId = await resolveRequiredMfaFactor();
          if (active) {
            setMfaFactorId(factorId);
            setMfaRequired(Boolean(factorId));
          }
        } catch {
          // Fail closed: do not restore an AAL1 session when a second factor is required.
          await client.auth.signOut();
          resolvedSession = null;
        }
      }
      if (active) {
        setSession(resolvedSession);
        setUser(resolvedSession?.user ?? null);
        setAuthPending(false);
        setLoading(false);
      }
    }).catch(() => {
      if (active) { setAuthPending(false); setLoading(false); }
    });

    const { data: listener } = client.auth.onAuthStateChange((event, newSession) => {
      setSession(newSession);
      setUser(newSession?.user ?? null);
      if (event === 'SIGNED_OUT' || !newSession) {
        setMfaRequired(false);
        setMfaFactorId(null);
        setAuthPending(false);
      } else if (event === 'TOKEN_REFRESHED') {
        // Check outside the auth callback to avoid awaiting Supabase from
        // inside onAuthStateChange (which can deadlock the auth lock).
        setAuthPending(true);
        Promise.resolve().then(async () => {
          try {
            const factorId = await resolveRequiredMfaFactor();
            if (active) {
              setMfaFactorId(factorId);
              setMfaRequired(Boolean(factorId));
            }
          } catch {
            await client.auth.signOut();
          } finally {
            if (active) setAuthPending(false);
          }
        });
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const signUp: AuthContextValue['signUp'] = async (email, password, businessName) => {
    if (!supabase) return { error: 'Supabase is not configured for this deployment.' };
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { business_name: businessName } },
    });
    return { error: error?.message ?? null };
  };

  const signIn: AuthContextValue['signIn'] = async (email, password) => {
    if (!supabase) return { error: 'Supabase is not configured for this deployment.' };
    setAuthPending(true);
    setMfaRequired(false);
    setMfaFactorId(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAuthPending(false);
      return { error: error.message };
    }
    try {
      const factorId = await resolveRequiredMfaFactor();
      setMfaFactorId(factorId);
      setMfaRequired(Boolean(factorId));
      setAuthPending(false);
      return { error: null };
    } catch (checkError) {
      await supabase.auth.signOut();
      setAuthPending(false);
      return { error: checkError instanceof Error ? checkError.message : 'Could not verify your account security. Please try again.' };
    }
  };

  const verifyMfa: AuthContextValue['verifyMfa'] = async (code) => {
    if (!supabase || !mfaFactorId) return { error: 'No pending authenticator challenge was found. Please sign in again.' };
    const cleanCode = code.replace(/\D/g, '');
    if (!/^\d{6}$/.test(cleanCode)) return { error: 'Enter the six-digit code from your authenticator app.' };
    setAuthPending(true);
    const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: mfaFactorId, code: cleanCode });
    if (error) {
      setAuthPending(false);
      return { error: error.message };
    }
    setMfaRequired(false);
    setMfaFactorId(null);
    setAuthPending(false);
    return { error: null };
  };

  const signOut = async () => {
    setMfaRequired(false);
    setMfaFactorId(null);
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  const resetPassword: AuthContextValue['resetPassword'] = async (email) => {
    if (!supabase) return { error: 'Supabase is not configured for this deployment.' };
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    return { error: error?.message ?? null };
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, isConfigured: isSupabaseConfigured, mfaRequired, authPending, verifyMfa, signUp, signIn, signOut, resetPassword }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}

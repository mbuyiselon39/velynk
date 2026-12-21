import { useState } from 'react';
import { Mail, Lock, Building2, ArrowRight, Shield, Loader2, CheckCircle, X } from 'lucide-react';
import { useAuth } from './auth';
import OtpCodeInput from './OtpCodeInput';

interface AuthScreenProps {
  onSkip: () => void;
  initialMode?: 'signin' | 'signup' | 'reset';
  onClose?: () => void;
}

export default function AuthScreen({ onSkip, initialMode = 'signin', onClose }: AuthScreenProps) {
  const { signUp, signIn, resetPassword, mfaRequired, authPending, verifyMfa } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [otpCode, setOtpCode] = useState<string[]>(Array(6).fill(''));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mfaRequired) {
        const { error } = await verifyMfa(otpCode.join(''));
        if (error) setError(error);
        else setMessage('Identity verified. Your secure workspace is ready.');
      } else if (mode === 'signup') {
        const { error } = await signUp(email, password, businessName);
        if (error) setError(error);
        else setMessage('Account created! Check your inbox to confirm your email, then sign in.');
      } else if (mode === 'signin') {
        const { error } = await signIn(email, password);
        if (error) setError(error);
      } else {
        const { error } = await resetPassword(email);
        if (error) setError(error);
        else setMessage('Password reset email sent - check your inbox.');
      }
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to complete this request. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="vl-landing vl-auth-geniai fixed inset-0 z-[999] flex items-center justify-center overflow-hidden px-4 py-8">
      <div className="absolute inset-0 vl-auth-silk" aria-hidden="true" />
      <div className="absolute inset-0 vl-grid opacity-20" aria-hidden="true" />
      <div className="absolute top-[-8rem] left-1/2 -translate-x-1/2 w-[38rem] h-[38rem] rounded-full bg-blue-400/15 blur-[110px] pointer-events-none" aria-hidden="true" />
      <div className="absolute bottom-[-10rem] right-[-6rem] w-[32rem] h-[32rem] rounded-full bg-indigo-500/20 blur-[110px] pointer-events-none" aria-hidden="true" />
      <div className="vl-noise" aria-hidden="true" />

      <div className="relative z-10 w-full max-w-md">
        {onClose && (
          <button
            onClick={onClose}
            className="absolute -top-2 -right-2 z-20 w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 flex items-center justify-center text-white/70 hover:text-white transition-all"
            title="Close"
          >
            <X className="w-5 h-5" />
          </button>
        )}
        <div className="vl-glass vl-hud p-8 animate-scaleIn">
          <div className="text-center mb-6">
            <div className="relative inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-300 via-indigo-500 to-blue-700 shadow-[0_18px_45px_-18px_rgba(63,87,232,0.8)] mb-4">
              <span className="absolute inset-0 rounded-2xl blur-lg bg-gradient-to-br from-blue-300 to-indigo-500 opacity-45" aria-hidden="true" />
              <svg className="relative h-8 w-8" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5 6.5 13.4 25a2.8 2.8 0 0 0 5.2 0L27 6.5" stroke="#071426" strokeWidth="4.1" strokeLinecap="round" strokeLinejoin="round"/></svg>
            </div>
            <p className="mb-2 text-[9px] font-bold uppercase tracking-[.24em] text-blue-200/60">Velynk · Secure business access</p>
            <h2 className="vl-display text-2xl text-white">
              {mfaRequired ? 'Verify it’s you' : mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back'}
            </h2>
            <p className="text-[13px] text-white/45 mt-1.5">
              {mfaRequired ? 'Enter the six-digit code from your authenticator app to finish signing in.' : mode === 'signup'
                ? 'Set up secure, private access to your business data'
                : mode === 'reset'
                ? "We'll email you a reset link"
                : 'Sign in to sync your business across devices'}
            </p>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-sm text-red-300">
              {error}
            </div>
          )}
          {message && (
            <div className="mb-4 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-sm text-emerald-300 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 flex-shrink-0" /> {message}
            </div>
          )}

          <form onSubmit={submit} className="space-y-3">
            {mfaRequired ? (
              <div className="space-y-4 py-2">
                <div className="flex justify-center"><OtpCodeInput value={otpCode} onChange={setOtpCode} disabled={loading || authPending} /></div>
                <p className="text-center text-[11px] leading-5 text-white/45">Open your authenticator app and enter the current six-digit Velynk code.</p>
              </div>
            ) : mode === 'signup' && (
              <div className="relative">
                <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <input
                  type="text" required value={businessName} onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Business name"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-white placeholder-white/25 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-300/60 transition-all"
                />
              </div>
            )}
            {!mfaRequired && (<div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-white placeholder-white/25 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-300/60 transition-all"
              />
            </div>)}
            {!mfaRequired && mode !== 'reset' && (
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <input
                  type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-white placeholder-white/25 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400/30 focus:border-indigo-300/60 transition-all"
                />
              </div>
            )}

            <button
              type="submit" disabled={loading || authPending || (mfaRequired && otpCode.join('').length !== 6)}
              className="vl-btn vl-btn-primary w-full gap-2 mt-3 px-6 py-3.5 text-sm disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                <>
                  {mfaRequired ? 'Verify & continue' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {!mfaRequired && <div className="mt-5 flex items-center justify-between kicker text-[10px] text-white/35">
            {mode === 'signin' && (
              <>
                <button onClick={() => { setMode('signup'); setError(''); setMessage(''); }} className="hover:text-white/70 transition-colors">Create an account</button>
                <button onClick={() => { setMode('reset'); setError(''); setMessage(''); }} className="hover:text-white/70 transition-colors">Forgot password?</button>
              </>
            )}
            {mode === 'signup' && (
              <button onClick={() => { setMode('signin'); setError(''); setMessage(''); }} className="hover:text-white/70 transition-colors">Already have an account? Sign in</button>
            )}
            {mode === 'reset' && (
              <button onClick={() => { setMode('signin'); setError(''); setMessage(''); }} className="hover:text-white/70 transition-colors">Back to sign in</button>
            )}
          </div>}
        </div>

        {!mfaRequired && <button onClick={onSkip} className="w-full text-center kicker text-[10px] text-white/30 hover:text-blue-200 mt-6 transition-colors">
          Continue without an account (local-only mode) &rarr;
        </button>}
      </div>
    </div>
  );
}

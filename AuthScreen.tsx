import { useState } from 'react';
import { Mail, Lock, Building2, ArrowRight, Shield, Loader2, CheckCircle, X } from 'lucide-react';
import { useAuth } from '../lib/auth';

interface AuthScreenProps {
  onSkip: () => void;
  initialMode?: 'signin' | 'signup' | 'reset';
  onClose?: () => void;
}

export default function AuthScreen({ onSkip, initialMode = 'signin', onClose }: AuthScreenProps) {
  const { signUp, signIn, resetPassword } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mode === 'signup') {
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
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[999] bg-[#0a0a0f] flex items-center justify-center overflow-hidden px-4">
      <div className="absolute inset-0 bg-[linear-gradient(rgba(99,102,241,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(99,102,241,0.06)_1px,transparent_1px)] bg-[size:80px_80px]" />
      <div className="absolute w-72 h-72 bg-indigo-600/20 rounded-full blur-3xl -top-20 -left-20" />
      <div className="absolute w-72 h-72 bg-fuchsia-600/20 rounded-full blur-3xl -bottom-20 -right-20" />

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
        <div className="bg-white/[0.04] backdrop-blur-2xl border border-white/10 rounded-[28px] p-8 shadow-2xl animate-scaleIn">
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 via-violet-600 to-fuchsia-500 shadow-lg mb-4">
              <Shield className="w-7 h-7 text-white" />
            </div>
            <h2 className="text-2xl font-bold text-white">
              {mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back'}
            </h2>
            <p className="text-sm text-white/50 mt-1">
              {mode === 'signup'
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
            {mode === 'signup' && (
              <div className="relative">
                <Building2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <input
                  type="text" required value={businessName} onChange={(e) => setBusinessName(e.target.value)}
                  placeholder="Business name"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/30 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400/40"
                />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
              <input
                type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/30 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400/40"
              />
            </div>
            {mode !== 'reset' && (
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
                <input
                  type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="Password"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white placeholder-white/30 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-400/40"
                />
              </div>
            )}

            <button
              type="submit" disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 mt-2 px-6 py-3.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-violet-500 to-indigo-600 hover:from-violet-600 hover:to-indigo-700 shadow-lg shadow-indigo-900/50 active:scale-[0.98] transition-all disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : (
                <>
                  {mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 flex items-center justify-between text-xs text-white/40">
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
          </div>
        </div>

        <button onClick={onSkip} className="w-full text-center text-xs text-white/30 hover:text-white/60 mt-6 transition-colors">
          Continue without an account (local-only mode) &rarr;
        </button>
      </div>
    </div>
  );
}

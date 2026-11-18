import { useState } from 'react';
import { Loader2, ShieldCheck, ArrowRight } from 'lucide-react';
import { supabase } from './supabaseClient';

export interface PaystackCheckoutProps {
  planTier: 'growth' | 'pro' | 'enterprise';
  planName: string;
  variant?: 'light' | 'dark';
}

export default function PaystackCheckout({ planTier, planName, variant = 'light' }: PaystackCheckoutProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const startCheckout = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
      const token = data.session?.access_token;
      if (!token) throw new Error('Please sign in before starting a paid plan.');

      const res = await fetch('/api/paystack-initialize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ planTier }),
      });
      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.authorization_url) {
        throw new Error(payload.error || 'Unable to start secure checkout.');
      }
      window.location.assign(payload.authorization_url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to start checkout.');
      setLoading(false);
    }
  };

  return (
    <div className={variant === 'dark' ? 'text-slate-200' : 'text-slate-700'}>
      <button
        type="button"
        onClick={startCheckout}
        disabled={loading}
        className={`w-full py-3 rounded-2xl text-sm font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60 disabled:cursor-wait ${
          variant === 'dark'
            ? 'bg-white text-slate-950 hover:bg-slate-100'
            : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg hover:shadow-indigo-200'
        }`}
      >
        {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Opening secure checkout…</> : <>Upgrade to {planName} <ArrowRight className="w-4 h-4" /></>}
      </button>
      {error && <p className="mt-2 text-[11px] text-rose-600">{error}</p>}
      <div className="flex items-center justify-center gap-1.5 mt-2 text-[10px] text-slate-400">
        <ShieldCheck className="w-3 h-3" /> Secure checkout powered by Paystack
      </div>
    </div>
  );
}

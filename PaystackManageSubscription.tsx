import { useState } from 'react';
import { ExternalLink, Loader2, CreditCard } from 'lucide-react';
import { supabase } from './supabaseClient';

export default function PaystackManageSubscription() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const openManagement = async () => {
    setError('');
    setLoading(true);
    try {
      const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
      const token = data.session?.access_token;
      if (!token) throw new Error('Please sign in to manage your subscription.');
      const response = await fetch('/api/paystack-manage-link', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload.url) throw new Error(payload.error || 'Unable to open subscription management.');
      window.location.assign(payload.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to open subscription management.');
      setLoading(false);
    }
  };

  return (
    <div className="mt-2">
      <button type="button" onClick={openManagement} disabled={loading} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-400/30 bg-indigo-500/10 px-3 py-2.5 text-xs font-semibold text-indigo-200 transition hover:border-indigo-300/50 hover:bg-indigo-500/15 disabled:cursor-wait disabled:opacity-50">
        {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CreditCard className="h-3.5 w-3.5" />}
        Manage or cancel subscription <ExternalLink className="h-3 w-3" />
      </button>
      {error && <p role="alert" className="mt-2 text-[10px] leading-4 text-rose-400">{error}</p>}
    </div>
  );
}

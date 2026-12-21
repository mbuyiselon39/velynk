// From Uiverse.io by SSpisso - https://uiverse.io/SSpisso/kind-cobra-45
// MIT License, Copyright (c) mi-series, mi-series (Md Mainul Islam Satabddo), SSpisso
// Adapted into a Velynk plan review summary. No placeholder shipping, card or tax values are used.
import { useState } from 'react';
import { Loader2, ShieldCheck, ArrowRight, ReceiptText, CreditCard, X } from 'lucide-react';
import { supabase } from './supabaseClient';
import { PLANS, formatZAR } from './plans';

export interface PaystackCheckoutProps {
  planTier: 'growth' | 'pro' | 'enterprise';
  planName: string;
  variant?: 'light' | 'dark';
}

export default function PaystackCheckout({ planTier, planName, variant = 'light' }: PaystackCheckoutProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reviewOpen, setReviewOpen] = useState(false);
  const plan = PLANS[planTier];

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
      <button type="button" onClick={() => setReviewOpen((open) => !open)} className={`w-full rounded-2xl px-4 py-3 text-sm font-semibold flex items-center justify-center gap-2 transition-all ${variant === 'dark' ? 'bg-white text-slate-950 hover:bg-slate-100' : 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg hover:shadow-indigo-200'}`}>
        <ReceiptText className="h-4 w-4" /> {reviewOpen ? 'Hide plan summary' : `Review ${planName} plan`}
      </button>

      {reviewOpen && (
        <section className="vl-checkout-shell mt-3 overflow-hidden rounded-2xl border border-indigo-400/20 shadow-2xl" aria-label={`${plan.name} checkout summary`}>
          <div className="vl-checkout-card">
            <div className="vl-checkout-title">PLAN SUMMARY</div>
            <div className="vl-checkout-steps">
              <div>
                <span>SELECTED PLAN</span>
                <p className="vl-checkout-strong">{plan.name}</p>
                <p>{plan.tagline}</p>
              </div>
              <hr />
              <div>
                <span>BILLING FREQUENCY</span>
                <p className="vl-checkout-strong">Monthly subscription</p>
                <p>Change or cancel from your account billing settings.</p>
              </div>
              <hr />
              <div>
                <span>PAYMENT METHOD</span>
                <p className="vl-checkout-strong flex items-center gap-2"><CreditCard className="h-4 w-4" /> Paystack secure checkout</p>
                <p>Available payment methods are shown on Paystack's hosted page.</p>
              </div>
              <hr />
              <div className="vl-checkout-payments">
                <span>PAYMENT</span>
                <div className="vl-checkout-details">
                  <span>Plan subtotal</span><span>{formatZAR(plan.priceZAR)}</span>
                  <span>VAT</span><span>Included</span>
                  <span>Billing period</span><span>Monthly</span>
                </div>
              </div>
            </div>
          </div>
          <div className="vl-checkout-footer">
            <div><p className="vl-checkout-total">{formatZAR(plan.priceZAR)}<small> / month</small></p><p className="text-[10px] text-slate-500">VAT inclusive</p></div>
            <button type="button" onClick={startCheckout} disabled={loading} className="vl-checkout-button">
              {loading ? <><Loader2 className="h-4 w-4 animate-spin" /> Opening…</> : <>Continue <ArrowRight className="h-4 w-4" /></>}
            </button>
          </div>
          <div className="flex items-center justify-center gap-1.5 border-t border-slate-200/10 px-3 py-2 text-[10px] text-slate-500"><ShieldCheck className="h-3 w-3" /> Payment is processed securely by Paystack</div>
        </section>
      )}
      {error && <p role="alert" className="mt-2 text-[11px] text-rose-400">{error}</p>}
    </div>
  );
}

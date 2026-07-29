import { useEffect, useRef, useState } from 'react';
import { CheckCircle, Loader2, ShieldCheck } from 'lucide-react';

// ============================================================================
// VELYNK - PayPal Checkout Button (Smart Payment Buttons v2)
// ============================================================================
// This component renders official PayPal buttons directly under a paid plan
// card. When the user completes payment, the `onSuccess` callback fires and
// the parent (SettingsSection) upgrades the account to the purchased tier.
//
// -----  YOUR PAYPAL CREDENTIALS  --------------------------------------------
//   1. Log in to https://developer.paypal.com/dashboard
//   2. Create a REST API app - copy the *Client ID*
//   3. Paste it into `.env.local` (Vite):
//         VITE_PAYPAL_CLIENT_ID="AeXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
//         VITE_PAYPAL_CURRENCY="ZAR"      # optional, defaults to plan currency
//         VITE_PAYPAL_ENV="sandbox"       # or "live" when you go into production
//   4. In production (Cloudflare Pages), add the same variables under
//         Pages > Settings > Environment variables.
//
// If VITE_PAYPAL_CLIENT_ID is missing we render a hard-coded placeholder
// string ("PASTE_YOUR_PAYPAL_CLIENT_ID_HERE") so you get a loud error in
// the console and the checkout button will not appear.
// ============================================================================

// Read from Vite env at build time, with an obvious fallback string.
const PAYPAL_CLIENT_ID: string =
  (import.meta.env.VITE_PAYPAL_CLIENT_ID as string | undefined) ||
  'PASTE_YOUR_PAYPAL_CLIENT_ID_HERE';

const PAYPAL_ENV: 'sandbox' | 'live' =
  ((import.meta.env.VITE_PAYPAL_ENV as string | undefined) === 'live'
    ? 'live'
    : 'sandbox');

// Global promise so the SDK <script> is only ever loaded once, even if
// multiple PayPalCheckout instances mount at the same time.
let sdkPromise: Promise<any> | null = null;

function loadPayPalSdk(currency: string): Promise<any> {
  if (typeof window === 'undefined') return Promise.reject(new Error('SSR'));
  const w = window as any;
  if (w.paypal) return Promise.resolve(w.paypal);
  if (sdkPromise) return sdkPromise;

  sdkPromise = new Promise((resolve, reject) => {
    // Vault + subscription-friendly SDK params. `intent=capture` gives us
    // one-off payments (safer default). Swap to `subscription` if you set
    // up a real PayPal billing plan later.
    const params = new URLSearchParams({
      'client-id': PAYPAL_CLIENT_ID,
      currency,
      intent: 'capture',
      components: 'buttons',
      'enable-funding': 'card',
      'disable-funding': 'credit,paylater',
    });

    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?${params.toString()}`;
    script.async = true;
    script.dataset.env = PAYPAL_ENV;
    script.onload = () => resolve((window as any).paypal);
    script.onerror = () => {
      sdkPromise = null;
      reject(new Error('Failed to load PayPal SDK - check your internet connection or Client ID.'));
    };
    document.head.appendChild(script);
  });

  return sdkPromise;
}

export interface PayPalCheckoutProps {
  /** Amount to charge (e.g. 89 for ZAR 89). */
  amount: number;
  /** ISO 4217 currency code shown to PayPal (e.g. "ZAR", "USD"). */
  currency: string;
  /** Human-readable plan name for the payment description (e.g. "Growth Plan"). */
  planName: string;
  /** Fires the moment PayPal confirms a successful capture. */
  onSuccess: (details: { orderID: string; payerName: string; email: string }) => void;
  /** Optional: fires when the user closes the popup without paying. */
  onCancel?: () => void;
  /** Optional: fires on any PayPal-side error. */
  onError?: (err: unknown) => void;
  /** Optional: 'dark' inverts the wrapper text for dark plan cards (e.g. Pro). */
  variant?: 'light' | 'dark';
}

export default function PayPalCheckout({
  amount,
  currency,
  planName,
  onSuccess,
  onCancel,
  onError,
  variant = 'light',
}: PayPalCheckoutProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'paying' | 'success' | 'error'>('loading');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Guard against missing credentials up front - PayPal will silently 401
  // otherwise, which is a confusing UX.
  const missingCreds = PAYPAL_CLIENT_ID === 'PASTE_YOUR_PAYPAL_CLIENT_ID_HERE';

  useEffect(() => {
    if (missingCreds) {
      setStatus('error');
      setErrorMsg('PayPal Client ID is not set. Add VITE_PAYPAL_CLIENT_ID to your environment.');
      return;
    }

    let cancelled = false;

    loadPayPalSdk(currency)
      .then((paypal) => {
        if (cancelled || !containerRef.current) return;

        // Clear any previous render so re-mounts stay clean (e.g. if the
        // user toggles between plan cards).
        containerRef.current.innerHTML = '';

        paypal
          .Buttons({
            style: {
              layout: 'vertical',
              color: variant === 'dark' ? 'white' : 'gold',
              shape: 'pill',
              label: 'pay',
              height: 44,
              tagline: false,
            },

            createOrder: (_data: any, actions: any) =>
              actions.order.create({
                intent: 'CAPTURE',
                purchase_units: [
                  {
                    description: `Velynk - ${planName} subscription (1 month)`,
                    amount: {
                      value: amount.toFixed(2),
                      currency_code: currency,
                    },
                  },
                ],
                application_context: {
                  brand_name: 'Velynk',
                  shipping_preference: 'NO_SHIPPING',
                  user_action: 'PAY_NOW',
                },
              }),

            onApprove: async (_data: any, actions: any) => {
              setStatus('paying');
              try {
                const details = await actions.order.capture();
                if (cancelled) return;
                setStatus('success');
                onSuccess({
                  orderID: details.id,
                  payerName:
                    (details.payer?.name?.given_name || '') +
                    (details.payer?.name?.surname ? ' ' + details.payer.name.surname : ''),
                  email: details.payer?.email_address || '',
                });
              } catch (err) {
                if (cancelled) return;
                setStatus('error');
                setErrorMsg('Payment approval succeeded but capture failed. Please contact support.');
                onError?.(err);
              }
            },

            onCancel: () => {
              if (cancelled) return;
              setStatus('ready');
              onCancel?.();
            },

            onError: (err: unknown) => {
              if (cancelled) return;
              setStatus('error');
              setErrorMsg('PayPal ran into an issue. Please try again in a moment.');
              onError?.(err);
            },
          })
          .render(containerRef.current)
          .then(() => {
            if (!cancelled) setStatus('ready');
          });
      })
      .catch((err) => {
        if (cancelled) return;
        setStatus('error');
        setErrorMsg(err instanceof Error ? err.message : 'Could not load PayPal.');
      });

    return () => {
      cancelled = true;
    };
    // Re-render buttons whenever price / currency / plan changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amount, currency, planName]);

  return (
    <div className={variant === 'dark' ? 'text-slate-200' : 'text-slate-700'}>
      {/* Loading skeleton */}
      {status === 'loading' && (
        <div className="w-full h-11 rounded-full border border-slate-200 bg-slate-50 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Loading secure PayPal checkout...
        </div>
      )}

      {/* Capturing (spinner while onApprove runs) */}
      {status === 'paying' && (
        <div className="w-full h-11 rounded-full bg-indigo-500 text-white flex items-center justify-center gap-2 text-sm font-semibold">
          <Loader2 className="w-4 h-4 animate-spin" />
          Confirming your payment...
        </div>
      )}

      {/* Success confirmation replaces the button once the payment clears */}
      {status === 'success' && (
        <div className="w-full rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-center gap-3 animate-fadeIn">
          <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center flex-shrink-0">
            <CheckCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-semibold text-emerald-900">Payment successful</p>
            <p className="text-[11px] text-emerald-700">Welcome to {planName} - your account has been upgraded.</p>
          </div>
        </div>
      )}

      {/* Error message */}
      {status === 'error' && (
        <div className="w-full rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-[11px] text-amber-800">
          {errorMsg}
        </div>
      )}

      {/* PayPal SDK renders inside this container */}
      <div ref={containerRef} style={{ display: status === 'ready' ? 'block' : 'none' }} />

      {/* Trust footer (only shown when the button is live) */}
      {status === 'ready' && (
        <div className={`flex items-center justify-center gap-1.5 mt-2 text-[10px] ${
          variant === 'dark' ? 'text-slate-400' : 'text-slate-400'
        }`}>
          <ShieldCheck className="w-3 h-3" />
          Secured by PayPal &middot; {PAYPAL_ENV === 'sandbox' ? 'Sandbox mode' : 'Live payments'}
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { ShieldCheck, Shield, Loader2, CheckCircle, AlertCircle, Smartphone, Trash2, KeyRound, LockKeyhole, Sparkles } from 'lucide-react';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import OtpCodeInput from './OtpCodeInput';

type TotpFactor = { id: string; friendly_name?: string | null; status: string; created_at?: string };

export default function MfaSettings() {
  const [factors, setFactors] = useState<TotpFactor[]>([]);
  const [enrollment, setEnrollment] = useState<{ id: string; qrCode: string; secret: string } | null>(null);
  const [code, setCode] = useState<string[]>(Array(6).fill(''));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const refreshFactors = async () => {
    if (!supabase) return;
    const { data, error: factorError } = await supabase.auth.mfa.listFactors();
    if (factorError) { setError(factorError.message); return; }
    setFactors((data?.totp || []) as TotpFactor[]);
  };

  useEffect(() => { void refreshFactors(); }, []);

  const startEnrollment = async () => {
    if (!supabase) return;
    setLoading(true); setError(''); setNotice('');
    try {
      const { data: existingFactors, error: listError } = await supabase.auth.mfa.listFactors();
      if (listError) throw listError;
      const incomplete = (existingFactors?.all || []).filter((factor) => factor.status === 'unverified');
      for (const factor of incomplete) {
        const { error: cleanupError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (cleanupError) throw cleanupError;
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Velynk authenticator' });
      if (enrollError) throw enrollError;
      setEnrollment({ id: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
      setCode(Array(6).fill(''));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not start authenticator setup.');
    } finally { setLoading(false); }
  };

  const verifyEnrollment = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanCode = code.join('');
    if (!supabase || !enrollment || !/^\\d{6}$/.test(cleanCode)) return;
    setLoading(true); setError(''); setNotice('');
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: enrollment.id });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId: enrollment.id, challengeId: challenge.id, code: cleanCode });
      if (verifyError) throw verifyError;
      setEnrollment(null); setCode(Array(6).fill(''));
      setNotice('Two-factor authentication is enabled for this account.');
      await refreshFactors();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The code could not be verified. Try the current code again.');
    } finally { setLoading(false); }
  };

  const cancelEnrollment = async () => {
    if (!supabase || !enrollment) return;
    setLoading(true); setError('');
    try {
      const { error: cancelError } = await supabase.auth.mfa.unenroll({ factorId: enrollment.id });
      if (cancelError) throw cancelError;
      setEnrollment(null); setCode(Array(6).fill(''));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not cancel authenticator setup.');
    } finally { setLoading(false); }
  };

  const removeFactor = async (factorId: string) => {
    if (!supabase || !window.confirm('Disable this authenticator? Your account will no longer require its code at sign-in.')) return;
    setLoading(true); setError(''); setNotice('');
    try {
      const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId });
      if (removeError) throw removeError;
      setNotice('Authenticator removed. You can enable it again at any time.');
      await refreshFactors();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not remove this authenticator.');
    } finally { setLoading(false); }
  };

  const verified = factors.filter((factor) => factor.status === 'verified');

  return (
    <section className="vl-security-card relative isolate overflow-hidden rounded-[26px] border border-white/10 bg-[#0b1425] p-5 text-slate-100 shadow-[0_28px_80px_-44px_rgba(0,0,0,.8)] sm:p-7">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/15 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-indigo-500/10 blur-3xl" aria-hidden="true" />
      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-blue-300/20 bg-blue-400/10 text-blue-200 shadow-inner shadow-white/5"><ShieldCheck className="h-5 w-5" /></div>
            <div className="min-w-0">
              <p className="mb-1 text-[9px] font-bold uppercase tracking-[.22em] text-blue-200/65">Account protection</p>
              <h3 className="text-base font-semibold tracking-tight text-white sm:text-lg">Two-factor authentication</h3>
              <p className="mt-1 max-w-xl text-xs leading-5 text-slate-400">Add a second proof of identity with a time-based code from your authenticator app.</p>
            </div>
          </div>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider ${verified.length ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300' : 'border-slate-500/25 bg-white/[.04] text-slate-400'}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${verified.length ? 'bg-emerald-400' : 'bg-slate-500'}`} />{verified.length ? 'Protection active' : 'Not enabled'}
          </span>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/[.07] bg-white/[.035] p-3.5"><Smartphone className="mb-2 h-4 w-4 text-cyan-300" /><p className="text-xs font-semibold text-slate-200">Authenticator app</p><p className="mt-1 text-[10px] leading-4 text-slate-500">Google, Microsoft, 1Password and compatible apps.</p></div>
          <div className="rounded-2xl border border-white/[.07] bg-white/[.035] p-3.5"><KeyRound className="mb-2 h-4 w-4 text-indigo-300" /><p className="text-xs font-semibold text-slate-200">Six-digit code</p><p className="mt-1 text-[10px] leading-4 text-slate-500">A rotating code is required at sign-in.</p></div>
          <div className="rounded-2xl border border-white/[.07] bg-white/[.035] p-3.5"><LockKeyhole className="mb-2 h-4 w-4 text-emerald-300" /><p className="text-xs font-semibold text-slate-200">Extra sign-in check</p><p className="mt-1 text-[10px] leading-4 text-slate-500">Your password alone is not enough.</p></div>
        </div>

        {!isSupabaseConfigured ? (
          <p className="mt-5 rounded-xl border border-amber-400/20 bg-amber-400/[.07] p-4 text-xs leading-5 text-amber-200">Connect a Velynk account to configure two-factor authentication. Local-only mode does not provide server-verified sign-in security.</p>
        ) : enrollment ? (
          <form onSubmit={verifyEnrollment} className="mt-5 rounded-2xl border border-blue-300/15 bg-[#101f37]/85 p-4 sm:p-5">
            <div className="mb-4 flex items-center gap-2"><Sparkles className="h-4 w-4 text-cyan-300" /><h4 className="text-sm font-semibold text-white">Connect your authenticator</h4></div>
            <p className="mb-4 text-xs leading-5 text-slate-400">Scan this QR code with your authenticator app. Then enter the current six-digit code to confirm setup.</p>
            <div className="mx-auto flex w-fit rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xl shadow-black/20"><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrollment.qrCode)}`} alt="Authenticator setup QR code" className="h-40 w-40" /></div>
            <div className="mx-auto mt-4 max-w-md rounded-xl border border-white/10 bg-black/20 p-3"><p className="text-[9px] font-bold uppercase tracking-[.16em] text-slate-500">Manual setup key</p><code className="mt-1 block break-all text-xs font-semibold tracking-wider text-blue-100">{enrollment.secret}</code></div>
            <div className="mt-5 flex justify-center"><OtpCodeInput value={code} onChange={setCode} disabled={loading} /></div>
            <div className="mt-5 flex flex-wrap gap-2"><button type="submit" disabled={loading || code.join('').length !== 6} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 via-indigo-500 to-cyan-500 px-4 py-3 text-xs font-bold text-white shadow-lg shadow-blue-950/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />} Verify and enable</button><button type="button" onClick={() => void cancelEnrollment()} disabled={loading} className="rounded-xl border border-white/10 px-4 py-3 text-xs font-semibold text-slate-300 transition hover:bg-white/[.06] disabled:opacity-50">Cancel</button></div>
          </form>
        ) : (
          <div className="mt-5 rounded-2xl border border-white/[.07] bg-white/[.035] p-4 sm:p-5">
            {verified.length ? verified.map((factor) => (
              <div key={factor.id} className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/10 text-emerald-300"><CheckCircle className="h-5 w-5" /></span><div><p className="text-xs font-semibold text-white">{factor.friendly_name || 'Authenticator app'}</p><p className="mt-1 text-[10px] text-emerald-300/80">Verified and protecting your account</p></div></div>
                <button type="button" onClick={() => void removeFactor(factor.id)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/20 px-3 py-2 text-[11px] font-semibold text-rose-300 transition hover:bg-rose-400/10 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Disable</button>
              </div>
            )) : (
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div><p className="text-sm font-semibold text-white">Secure your next sign-in</p><p className="mt-1 max-w-lg text-xs leading-5 text-slate-400">Enable an authenticator to protect your workspace with a second verification step.</p></div>
                <button type="button" onClick={() => void startEnrollment()} disabled={loading} className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 via-indigo-500 to-cyan-500 px-4 py-3 text-xs font-bold text-white shadow-lg shadow-blue-950/30 transition hover:brightness-110 disabled:opacity-50">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />} Set up authenticator</button>
              </div>
            )}
            {verified.length > 0 && <p className="mt-4 border-t border-white/[.07] pt-3 text-[10px] leading-5 text-slate-500">Keep access to your authenticator app. If you lose it, you may need account recovery before signing in again.</p>}
          </div>
        )}
        {error && <p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-rose-400/15 bg-rose-400/[.06] p-3 text-xs leading-5 text-rose-300"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
        {notice && <p role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-emerald-400/15 bg-emerald-400/[.06] p-3 text-xs leading-5 text-emerald-300"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />{notice}</p>}
      </div>
    </section>
  );
}

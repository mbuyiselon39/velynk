import { useEffect, useState } from 'react';
import { ShieldCheck, Shield, Loader2, CheckCircle, AlertCircle, Smartphone, Trash2 } from 'lucide-react';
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
      const incomplete = (existingFactors?.totp || []).filter((factor) => factor.status === 'unverified');
      for (const factor of incomplete) {
        const { error: cleanupError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (cleanupError) throw cleanupError;
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: 'Velynk authenticator',
      });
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
    if (!supabase || !enrollment || !/^\d{6}$/.test(cleanCode)) return;
    setLoading(true); setError(''); setNotice('');
    try {
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: enrollment.id });
      if (challengeError) throw challengeError;
      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: enrollment.id,
        challengeId: challenge.id,
        code: cleanCode,
      });
      if (verifyError) throw verifyError;
      setEnrollment(null); setCode(Array(6).fill(''));
      setNotice('Two-factor authentication is enabled for this account.');
      await refreshFactors();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The code could not be verified. Try the current code again.');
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
    <section className="vl-security-card rounded-2xl border border-slate-200/80 bg-white p-5 sm:p-6 shadow-sm">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-400"><ShieldCheck className="h-5 w-5" /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold text-slate-900">Two-factor authentication</h4>
            <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${verified.length ? 'bg-emerald-500/10 text-emerald-400' : 'bg-slate-500/10 text-slate-400'}`}>{verified.length ? 'Enabled' : 'Not enabled'}</span>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-500">Add a time-based code from an authenticator app. When enabled, Velynk asks for the code after your password at each new sign-in.</p>
        </div>
      </div>

      {!isSupabaseConfigured ? (
        <p className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs text-amber-300">Connect a Velynk account to configure two-factor authentication. Local-only mode does not provide server-verified sign-in security.</p>
      ) : enrollment ? (
        <form onSubmit={verifyEnrollment} className="mt-5 space-y-4 rounded-xl border border-indigo-400/20 bg-indigo-500/[.04] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900"><Smartphone className="h-4 w-4 text-indigo-400" /> Scan with your authenticator</div>
          <p className="text-xs leading-5 text-slate-500">Use Google Authenticator, Microsoft Authenticator, 1Password or another TOTP-compatible app.</p>
          <div className="mx-auto flex w-fit rounded-xl bg-white p-3"><img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(enrollment.qrCode)}`} alt="Authenticator setup QR code" className="h-40 w-40" /></div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Can't scan? Enter this setup key</p><code className="mt-1 block break-all text-xs font-semibold text-slate-800">{enrollment.secret}</code></div>
          <div className="flex justify-center"><OtpCodeInput value={code} onChange={setCode} disabled={loading} /></div>
          <div className="flex flex-wrap gap-2"><button type="submit" disabled={loading || code.join('').length !== 6} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-50">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle className="h-4 w-4" />} Verify and enable</button><button type="button" onClick={async () => {
            if (supabase && enrollment) {
              setLoading(true);
              const { error: cancelError } = await supabase.auth.mfa.unenroll({ factorId: enrollment.id });
              if (cancelError) setError(cancelError.message);
              setLoading(false);
            }
            setEnrollment(null); setCode(Array(6).fill(''));
          }} className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50">Cancel</button></div>
        </form>
      ) : (
        <div className="mt-4">
          {verified.map((factor) => (
            <div key={factor.id} className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[.05] p-3">
              <div className="flex items-center gap-2 text-xs text-emerald-300"><CheckCircle className="h-4 w-4" /> {factor.friendly_name || 'Authenticator app'} is active</div>
              <button type="button" onClick={() => void removeFactor(factor.id)} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/10 disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" /> Disable</button>
            </div>
          ))}
          {!verified.length && <button type="button" onClick={() => void startEnrollment()} disabled={loading} className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-50">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shield className="h-4 w-4" />} Set up authenticator</button>}
          {verified.length > 0 && <p className="text-[11px] leading-5 text-slate-500">Keep access to your authenticator app. If you lose it, you may need account recovery before signing in again.</p>}
        </div>
      )}

      {error && <p role="alert" className="mt-3 flex items-start gap-2 text-xs text-rose-400"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      {notice && <p role="status" className="mt-3 flex items-start gap-2 text-xs text-emerald-400"><CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />{notice}</p>}
    </section>
  );
}

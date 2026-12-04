import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, MailCheck, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export function VerifyEmailScreen({
  email,
  onVerified,
  onBackToSignIn,
}: {
  email: string;
  onVerified: () => void;
  onBackToSignIn?: () => void;
}) {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendWait, setResendWait] = useState(60);
  const [resentNotice, setResentNotice] = useState(false);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    inputsRef.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (resendWait <= 0) return;
    const t = setTimeout(() => setResendWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [resendWait]);

  const setDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setCode((c) => {
      const next = [...c];
      next[index] = digit;
      return next;
    });
    if (digit && index < 5) inputsRef.current[index + 1]?.focus();
  };

  const onKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputsRef.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    setCode((c) => pasted.split('').map((d, i) => d || c[i]));
    inputsRef.current[Math.min(pasted.length, 5)]?.focus();
  };

  const resend = async () => {
    setError(null);
    setResentNotice(false);
    const { error: resendErr } = await supabase.auth.resend({
      type: 'signup',
      email,
    });
    if (resendErr) {
      setError("Impossible de renvoyer le code pour le moment. Réessayez.");
      return;
    }
    setResendWait(60);
    setResentNotice(true);
  };

  const verify = async () => {
    setError(null);
    setLoading(true);
    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: code.join(''),
      type: 'signup',
    });
    setLoading(false);
    if (verifyError) {
      setError(
        'Code invalide ou expiré. Vérifiez le code reçu par e-mail et réessayez.',
      );
      return;
    }
    onVerified();
  };

  const complete = code.every((d) => d !== '');

  return (
    <div className="animate-rise float-card w-full max-w-md p-7 text-center sm:p-10">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-lg">
        <MailCheck size={30} />
      </div>
      <p className="text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-700">
        Compte créé avec succès
      </p>
      <h1 className="mt-1 text-2xl font-black text-slate-950">
        Code envoyé par e-mail
      </h1>
      <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-left text-sm font-semibold text-emerald-950">
        <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
        <span>
          Un code de vérification vient d’être envoyé à{' '}
          <strong className="break-all text-emerald-800">{email}</strong>.
          Consultez votre boîte de réception et saisissez-le ci-dessous.
        </span>
      </div>

      <div className="my-7 flex justify-center gap-2" onPaste={handlePaste}>
        {code.map((digit, i) => (
          <input
            key={i}
            ref={(el) => {
              inputsRef.current[i] = el;
            }}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Chiffre ${i + 1}`}
            value={digit}
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            className="h-13 w-11 rounded-xl border-2 border-slate-300 bg-white py-2 text-center text-xl font-black text-slate-950 transition-all focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-500/20 sm:w-12"
          />
        ))}
      </div>

      {resentNotice && (
        <p className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
          Nouveau code envoyé à {email}.
        </p>
      )}

      {error && (
        <div className="animate-fade-in mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {error}
        </div>
      )}

      <button
        onClick={() => void verify()}
        disabled={!complete || loading}
        className="btn-primary w-full"
      >
        {loading ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
        {loading ? 'Vérification...' : 'Valider mon e-mail'}
      </button>

      <div className="mt-5 flex flex-col items-center gap-2 text-xs font-semibold text-slate-500">
        <p>
          Code non reçu ?{' '}
          {resendWait > 0 ? (
            <span className="font-bold text-slate-700">
              Renvoyer possible dans {resendWait} s
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void resend()}
              className="font-extrabold text-emerald-700 hover:underline"
            >
              Renvoyer le code
            </button>
          )}
        </p>
        {onBackToSignIn && (
          <button
            type="button"
            onClick={onBackToSignIn}
            className="font-bold text-slate-600 underline hover:text-slate-900"
          >
            Retour à la connexion
          </button>
        )}
      </div>
    </div>
  );
}

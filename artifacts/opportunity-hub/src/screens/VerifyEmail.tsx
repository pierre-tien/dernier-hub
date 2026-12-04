import { useEffect, useRef, useState } from 'react';
import { Loader2, MailCheck, ShieldCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export function VerifyEmailScreen({ email, onVerified }: { email: string; onVerified: () => void }) {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resendWait, setResendWait] = useState(0);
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
    await supabase.auth.resend({ type: 'signup', email });
    setResendWait(60);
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
      setError('Code invalide ou expiré. Vérifiez le code reçu par e-mail et réessayez.');
      return;
    }
    onVerified();
  };

  const complete = code.every((d) => d !== '');

  return (
    <div className="animate-rise float-card w-full max-w-md p-6 sm:p-10 text-center">
      <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
        <MailCheck size={30} />
      </div>
      <h1 className="text-2xl font-bold text-slate-900">Vérifiez votre e-mail</h1>
      <p className="mt-3 text-sm text-slate-500 leading-relaxed">
        Un code de vérification a été envoyé à<br />
        <span className="font-semibold text-slate-700">{email}</span>.
        Copiez-le et saisissez-le ci-dessous.
      </p>

      <div className="my-8 flex justify-center gap-2" onPaste={handlePaste}>
        {code.map((digit, i) => (
          <input
            key={i}
            ref={(el) => { inputsRef.current[i] = el; }}
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label={`Chiffre ${i + 1}`}
            value={digit}
            onChange={(e) => setDigit(i, e.target.value)}
            onKeyDown={(e) => onKeyDown(i, e)}
            className="h-13 w-11 sm:w-12 rounded-xl border-2 border-slate-300 bg-white text-center text-xl font-bold text-slate-800 transition-all focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/30 focus:outline-none py-2"
          />
        ))}
      </div>

      {error && (
        <div className="animate-fade-in mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <button onClick={verify} disabled={!complete || loading} className="btn-primary w-full">
        {loading ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
        {loading ? 'Vérification...' : 'Valider mon e-mail'}
      </button>

      <p className="mt-5 text-xs text-slate-400">
        Code non reçu ?{' '}
        {resendWait > 0 ? (
          <span>Renvoyer possible dans {resendWait} s</span>
        ) : (
          <button onClick={resend} className="font-semibold text-emerald-600 hover:text-emerald-700">
            Renvoyer le code
          </button>
        )}
      </p>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, ShieldCheck } from 'lucide-react';
import { useSendChannelOtp, useVerifyChannelOtp } from '@workspace/api-client-react';
import type { OtpChannel } from '@/lib/otp';

export function OtpInput({ channel, target, onVerified }: { channel: OtpChannel; target: string; onVerified: () => void }) {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const sendMutation = useSendChannelOtp();
  const verifyMutation = useVerifyChannelOtp();
  const channelLabel = channel === 'whatsapp' ? 'WhatsApp' : 'e-mail';

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);
  useEffect(() => {
    setSent(false);
    setCode(['', '', '', '', '', '']);
    setError('');
    setSeconds(0);
  }, [channel, target]);

  const send = () => {
    setError('');
    sendMutation.mutate({ data: { channel, target: target.trim() } }, {
      onSuccess: (result) => {
        if (!result.success) { setError("L'envoi du code a échoué. Réessayez dans un instant."); return; }
        setSent(true);
        setSeconds(result.expiresInSeconds || 60);
        setCode(['', '', '', '', '', '']);
        window.setTimeout(() => refs.current[0]?.focus(), 0);
      },
      onError: () => setError("Impossible d'envoyer le code pour le moment. Vérifiez le canal et réessayez."),
    });
  };
  const verify = () => {
    setError('');
    verifyMutation.mutate({ data: { channel, target: target.trim(), code: code.join('') } }, {
      onSuccess: (result) => result.success ? onVerified() : setError('Code invalide ou expiré. Vérifiez le code reçu et réessayez.'),
      onError: () => setError('Vérification impossible pour le moment. Réessayez.'),
    });
  };
  const updateDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setCode((current) => current.map((old, i) => i === index ? digit : old));
    if (digit && index < 5) refs.current[index + 1]?.focus();
  };
  const paste = (event: React.ClipboardEvent) => {
    event.preventDefault();
    const value = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (value) setCode(Array.from({ length: 6 }, (_, i) => value[i] ?? ''));
  };
  const busy = sendMutation.isPending || verifyMutation.isPending;

  return <div className="animate-rise mt-4 rounded-2xl border border-[#d6d0c3] bg-[#fffefa] p-4 sm:p-5" data-testid={`otp-panel-${channel}`}>
    <h4 className="text-sm font-bold text-[#183c34]">Vérification du canal {channelLabel}</h4>
    {sent ? <>
      <p className="mt-2 text-sm leading-6 text-[#63756b]" role="status" data-testid="status-otp-sent">
        Un code de vérification a été envoyé à <strong className="break-all text-[#183c34]">{target}</strong>. Saisissez-le ci-dessous. Le code expire dans {Math.ceil(seconds / 60)} min.
      </p>
      <div className="my-4 flex justify-center gap-2" onPaste={paste}>
        {code.map((digit, index) => <input key={index} ref={(element) => { refs.current[index] = element; }} inputMode="numeric" autoComplete={index === 0 ? 'one-time-code' : 'off'} aria-label={`Chiffre ${index + 1} du code`} data-testid={`input-otp-digit-${index + 1}`} value={digit} onChange={(event) => updateDigit(index, event.target.value)} onKeyDown={(event) => { if (event.key === 'Backspace' && !digit && index) refs.current[index - 1]?.focus(); }} className="h-12 w-10 rounded-xl border border-[#cfcabd] bg-white text-center text-lg font-bold text-[#183c34] outline-none focus:border-[#23845f] focus:ring-4 focus:ring-[#23845f]/10 sm:w-11" />)}
      </div>
      {error && <p role="alert" data-testid="status-otp-error" className="mb-3 rounded-lg bg-[#fff0ed] px-3 py-2 text-xs text-[#a43b2f]">{error}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" data-testid="button-verify-otp" className="btn-primary px-4 py-2.5" disabled={code.some((digit) => !digit) || busy} onClick={verify}>{verifyMutation.isPending ? <LoaderCircle size={16} className="animate-spin" /> : <ShieldCheck size={16} />}{verifyMutation.isPending ? 'Vérification…' : 'Vérifier le code'}</button>
        <button type="button" data-testid="button-resend-otp" className="btn-ghost px-3 py-2 text-xs" disabled={busy || seconds > 0} onClick={send}>{seconds > 0 ? `Renvoyer dans ${seconds}s` : 'Renvoyer le code'}</button>
      </div>
    </> : <>
      <p className="mt-2 text-sm leading-6 text-[#63756b]">Avant de continuer : en appuyant sur le bouton, un code de vérification à usage unique sera envoyé par {channelLabel} à <strong className="break-all text-[#183c34]">{target}</strong>. Aucun message ne sera envoyé sans cette action.</p>
      {error && <p role="alert" data-testid="status-otp-error" className="mt-3 rounded-lg bg-[#fff0ed] px-3 py-2 text-xs text-[#a43b2f]">{error}</p>}
      <button type="button" data-testid="button-send-otp" className="btn-primary mt-4 px-4 py-2.5" disabled={busy || !target.trim()} onClick={send}>{sendMutation.isPending && <LoaderCircle size={16} className="animate-spin" />}{sendMutation.isPending ? 'Envoi du code…' : `Envoyer le code par ${channelLabel}`}</button>
    </>}
  </div>;
}

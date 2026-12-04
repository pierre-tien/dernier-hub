import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { EmailLogo, WhatsAppLogo } from '@/components/ChannelLogos';
import { sendChannelOtp, verifyChannelOtp, type OtpChannel } from '@/lib/otp';

export function OtpInput({
  channel,
  target,
  autoSend = true,
  onVerified,
  onCancel,
}: {
  channel: OtpChannel;
  target: string;
  autoSend?: boolean;
  onVerified: () => void;
  onCancel?: () => void;
}) {
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [sending, setSending] = useState(autoSend);
  const [verifying, setVerifying] = useState(false);
  const [sent, setSent] = useState(false);
  const [deliveryMode, setDeliveryMode] = useState<'live' | 'demo'>('live');
  const [demoCode, setDemoCode] = useState('');
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(0);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const initialSentRef = useRef<string>('');

  const isWhatsapp = channel === 'whatsapp';
  const channelLabel = isWhatsapp ? 'WhatsApp' : 'e-mail';

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = window.setTimeout(() => setSeconds((n) => n - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  const send = useCallback(async () => {
    setError('');
    setSending(true);
    const result = await sendChannelOtp(channel, target);
    setSending(false);
    if (!result.ok) {
      setSent(false);
      setError(
        result.error ||
          "L'envoi du code a échoué. Vérifiez la configuration et réessayez.",
      );
      return;
    }
    setSent(true);
    setDeliveryMode(result.deliveryMode ?? 'live');
    setDemoCode(result.demoCode ?? '');
    setSeconds(60);
    setCode(['', '', '', '', '', '']);
    window.setTimeout(() => refs.current[0]?.focus(), 50);
  }, [channel, target]);

  useEffect(() => {
    const key = `${channel}:${target}`;
    if (autoSend && initialSentRef.current !== key) {
      initialSentRef.current = key;
      void send();
    }
  }, [autoSend, channel, target, send]);

  const verify = async () => {
    setError('');
    setVerifying(true);
    const result = await verifyChannelOtp(channel, target, code.join(''));
    setVerifying(false);
    if (!result.ok) {
      setError(
        result.error ||
          'Code invalide ou expiré. Vérifiez le code reçu et réessayez.',
      );
      return;
    }
    onVerified();
  };

  const updateDigit = (index: number, value: string) => {
    const digit = value.replace(/\D/g, '').slice(-1);
    setCode((current) => current.map((old, i) => (i === index ? digit : old)));
    if (digit && index < 5) refs.current[index + 1]?.focus();
  };

  const paste = (event: React.ClipboardEvent) => {
    event.preventDefault();
    const value = event.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 6);
    if (value) {
      setCode(Array.from({ length: 6 }, (_, i) => value[i] ?? ''));
      refs.current[Math.min(value.length, 5)]?.focus();
    }
  };

  const busy = sending || verifying;
  const complete = code.every((d) => d !== '');

  return (
    <div
      className="animate-rise rounded-2xl border-2 border-emerald-200 bg-white p-6 shadow-xl"
      data-testid={`otp-panel-${channel}`}
    >
      <div className="flex items-start gap-3">
        {isWhatsapp ? <WhatsAppLogo size={44} /> : <EmailLogo size={44} />}
        <div className="flex-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
            Confirmation {channelLabel}
          </p>
          <h4 className="mt-0.5 text-lg font-extrabold text-slate-950">
            {sending
              ? `Envoi du code sur ${channelLabel}…`
              : sent
                ? `Un code vient d’être envoyé par ${channelLabel}`
                : `Vérification par ${channelLabel}`}
          </h4>
        </div>
      </div>

      {sending ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <LoaderCircle
            size={30}
            className="animate-spin text-emerald-600"
          />
          <p className="mt-3 text-sm font-bold text-slate-700">
            Transmission sécurisée du code à{' '}
            <span className="text-slate-950">{target}</span>…
          </p>
        </div>
      ) : sent ? (
        <>
          <div
            role="status"
            data-testid="status-otp-sent"
            className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-950"
          >
            <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-600" />
            <span>
              Un code de vérification à 6 chiffres vient d’être envoyé par{' '}
              <strong>{channelLabel}</strong> au{' '}
              <strong className="break-all text-emerald-800">{target}</strong>.
              Consultez votre messagerie et saisissez-le ci-dessous (valable 10 min).
            </span>
          </div>

          {deliveryMode === 'demo' && demoCode && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-bold text-amber-900">
              Mode relais actif (clé API externe non configurée) — Votre code :{' '}
              <span className="font-mono text-sm font-black tracking-widest text-amber-950">
                {demoCode}
              </span>
            </div>
          )}

          <div className="my-6 flex justify-center gap-2 sm:gap-3" onPaste={paste}>
            {code.map((digit, index) => (
              <input
                key={index}
                ref={(element) => {
                  refs.current[index] = element;
                }}
                inputMode="numeric"
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                aria-label={`Chiffre ${index + 1} du code`}
                data-testid={`input-otp-digit-${index + 1}`}
                value={digit}
                onChange={(event) => updateDigit(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Backspace' && !digit && index > 0) {
                    refs.current[index - 1]?.focus();
                  }
                }}
                className="h-13 w-10 rounded-xl border-2 border-slate-300 bg-white text-center text-xl font-black text-slate-950 outline-none transition focus:border-emerald-600 focus:ring-4 focus:ring-emerald-500/15 sm:w-12"
              />
            ))}
          </div>

          {error && (
            <p
              role="alert"
              data-testid="status-otp-error"
              className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="button-verify-otp"
                className="btn-primary px-5 py-2.5"
                disabled={!complete || busy}
                onClick={verify}
              >
                {verifying ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <ShieldCheck size={16} />
                )}
                {verifying ? 'Vérification…' : 'Valider le code'}
              </button>
              <button
                type="button"
                data-testid="button-resend-otp"
                className="btn-ghost px-3 py-2 text-xs"
                disabled={busy || seconds > 0}
                onClick={() => void send()}
              >
                <RefreshCw size={13} />
                {seconds > 0 ? `Renvoyer dans ${seconds}s` : 'Renvoyer le code'}
              </button>
            </div>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="text-xs font-bold text-slate-500 underline hover:text-slate-800"
              >
                Modifier la destination
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="mt-4 space-y-4">
          {error && (
            <p
              role="alert"
              data-testid="status-otp-error"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700"
            >
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="button-send-otp"
              className="btn-primary px-5 py-2.5"
              disabled={busy || !target.trim()}
              onClick={() => void send()}
            >
              <RefreshCw size={15} />
              Réessayer l’envoi par {channelLabel}
            </button>
            {onCancel && (
              <button type="button" onClick={onCancel} className="btn-ghost text-xs">
                Retour
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

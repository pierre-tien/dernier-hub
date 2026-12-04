import { useEffect, useState } from 'react';
import {
  AtSign, Ban, BadgeCheck, CheckCircle2, Loader2, Mail,
  MessageCircle, Phone, ShieldCheck, Smartphone,
} from 'lucide-react';
import { OtpInput } from '@/components/OtpInput';
import { SelectedBadge, SectionShell, Toggle } from '@/components/ui';
import { isChannelVerified, saveChannelConsent, type OtpChannel } from '@/lib/otp';
import type { ChannelKey, Preferences } from '@/lib/onboarding';

const CHANNEL_CARDS: { key: ChannelKey; label: string; desc: string; icon: typeof Mail }[] = [
  { key: 'whatsapp', label: 'WhatsApp', desc: 'Recevez vos opportunités directement sur WhatsApp', icon: MessageCircle },
  { key: 'email', label: 'E-mail', desc: 'Des e-mails détaillés dans votre boîte de réception', icon: Mail },
  { key: 'none', label: 'Aucun canal externe', desc: 'Consultez vos opportunités uniquement ici, sur la plateforme', icon: Ban },
];

export function ChannelsStep({
  prefs,
  update,
  email,
  onContinue,
  onBack,
}: {
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  email: string;
  onContinue: () => void;
  onBack: () => void;
}) {
  const toggleChannel = (key: ChannelKey) => {
    let next = prefs.channels.includes(key)
      ? prefs.channels.filter((c) => c !== key)
      : [...prefs.channels, key];
    if (key === 'none' && next.includes('none')) next = ['none'];
    else next = next.filter((c) => c !== 'none');
    update({ channels: next });
  };

  const wantsWhatsapp = prefs.channels.includes('whatsapp');
  const wantsEmail = prefs.channels.includes('email');

  const whatsappReady =
    prefs.whatsappNumber.trim().length >= 8 &&
    prefs.whatsappVerified &&
    prefs.whatsappConsent;
  const emailReady = prefs.emailNotificationsEnabled;
  const canContinue =
    prefs.channels.length > 0 &&
    (!wantsWhatsapp || whatsappReady) &&
    (!wantsEmail || emailReady);

  return (
    <SectionShell
      title="Canaux de réception"
      question="Où souhaitez-vous recevoir vos opportunités ?"
      hint="Vous pouvez combiner plusieurs canaux. Un canal n'est activé qu'après vérification par code et consentement."
      icon={<MessageCircle size={24} />}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {CHANNEL_CARDS.map(({ key, label, desc, icon: Icon }) => {
          const selected = prefs.channels.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleChannel(key)}
              className={`choice-card ${selected ? 'selected' : ''}`}
            >
              <SelectedBadge show={selected} />
              <Icon size={22} className={selected ? 'text-emerald-600' : 'text-slate-400'} />
              <span className="text-sm font-semibold text-slate-800">{label}</span>
              <span className="text-xs leading-relaxed text-slate-500">{desc}</span>
            </button>
          );
        })}
      </div>

      {wantsWhatsapp && (
        <div className="animate-rise mt-6 rounded-2xl border border-emerald-200 bg-emerald-50/60 p-5">
          <ChannelConfig
            channel="whatsapp"
            prefs={prefs}
            update={update}
          />
        </div>
      )}

      {wantsEmail && (
        <div className="animate-rise mt-4 rounded-2xl border border-sky-200 bg-sky-50/60 p-5">
          <ChannelConfig channel="email" prefs={prefs} update={update} email={email} />
        </div>
      )}

      {prefs.channels.includes('none') && (
        <p className="animate-fade-in mt-4 rounded-xl bg-slate-100 px-4 py-3 text-sm text-slate-600">
          Aucun message ne vous sera envoyé en dehors de la plateforme.
        </p>
      )}

      <div className="mt-8 flex items-center justify-between">
        <button onClick={onBack} className="btn-ghost">Retour</button>
        <button onClick={onContinue} disabled={!canContinue} className="btn-primary">
          Continuer
        </button>
      </div>
    </SectionShell>
  );
}

function ChannelConfig({
  channel,
  prefs,
  update,
  email,
}: {
  channel: OtpChannel;
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  email?: string;
}) {
  const isWhatsapp = channel === 'whatsapp';
  const accent = isWhatsapp ? 'emerald' : 'sky';
  const title = isWhatsapp ? 'Configuration WhatsApp' : 'Configuration e-mail';

  const [target, setTarget] = useState(isWhatsapp ? prefs.whatsappNumber : (email ?? ''));
  const [verified, setVerified] = useState(false);
  const [consent, setConsent] = useState(
    isWhatsapp ? prefs.whatsappConsent : prefs.emailNotificationsEnabled
  );
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const check = async () => {
      setChecking(true);
      const ok = await isChannelVerified(channel, target);
      setVerified(ok);
      setChecking(false);
    };
    if (target.trim().length >= (isWhatsapp ? 8 : 5)) check();
    else {
      setVerified(false);
      setChecking(false);
    }
  }, [channel, target, isWhatsapp]);

  const onOtpVerified = () => setVerified(true);

  const toggleConsent = async (value: boolean) => {
    setConsent(value);
    setConsentSaving(true);
    setConsentError(null);
    try {
      await saveChannelConsent(channel, value);
      if (isWhatsapp) update({ whatsappConsent: value });
      else update({ emailNotificationsEnabled: value });
    } catch {
      setConsent(value === false);
      setConsentError("Impossible d'enregistrer le consentement. Réessayez.");
    }
    setConsentSaving(false);
  };

  const headerIcon = isWhatsapp ? <Smartphone size={18} className={`text-${accent}-700`} /> : <AtSign size={18} className={`text-${accent}-700`} />;

  return (
    <div>
      <div className="mb-4 flex items-center gap-2">
        {headerIcon}
        <h3 className={`text-sm font-bold text-${accent}-900`}>{title}</h3>
      </div>

      {isWhatsapp ? (
        <>
          <label className="label-text" htmlFor="wa-number">Numéro avec indicatif international</label>
          <div className="relative">
            <Phone size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="wa-number"
              className="input-field pl-10"
              placeholder="+228 90 00 00 00"
              value={target}
              onChange={(e) => {
                setTarget(e.target.value);
                update({ whatsappNumber: e.target.value });
              }}
            />
          </div>
        </>
      ) : (
        <div className="rounded-xl bg-white/80 px-4 py-3 text-sm text-slate-700">
          Adresse vérifiée de votre compte :{' '}
          <span className="font-semibold text-slate-900">{email}</span>
        </div>
      )}

      {checking ? (
        <p className="mt-3 text-xs text-slate-400 flex items-center gap-1.5">
          <Loader2 size={12} className="animate-spin" /> Vérification de l'état du canal...
        </p>
      ) : verified ? (
        <p className="animate-fade-in mt-3 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
          <CheckCircle2 size={15} />
          {isWhatsapp ? `Numéro vérifié : ${target}` : 'Adresse e-mail vérifiée pour ce canal'}
        </p>
      ) : target.trim().length >= (isWhatsapp ? 8 : 5) ? (
        <OtpInput channel={channel} target={target} onVerified={onOtpVerified} />
      ) : (
        <p className="mt-3 text-xs text-slate-400">
          {isWhatsapp
            ? 'Saisissez votre numéro complet avec indicatif pour recevoir un code.'
            : "L'adresse doit être vérifiée pour activer ce canal."}
        </p>
      )}

      <div className="mt-4">
        <Toggle
          checked={consent}
          onChange={(v) => toggleConsent(v)}
          label={
            isWhatsapp
              ? 'Je consens à recevoir des messages WhatsApp'
              : 'Utiliser cette adresse pour les notifications'
          }
          description={
            isWhatsapp
              ? 'OPPORTUNITY HUB vous enverra uniquement des opportunités correspondant à vos préférences.'
              : 'Vous pourrez modifier cette adresse plus tard via une procédure sécurisée.'
          }
        />
      </div>

      {consentSaving && (
        <p className="mt-2 text-xs text-slate-400 flex items-center gap-1.5">
          <Loader2 size={12} className="animate-spin" /> Enregistrement du consentement...
        </p>
      )}
      {consentError && (
        <p className="mt-2 text-xs text-rose-600">{consentError}</p>
      )}

      {verified && consent && (
        <p className="animate-fade-in mt-3 flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
          <ShieldCheck size={14} /> Canal prêt à être activé à la confirmation finale.
        </p>
      )}
    </div>
  );
}

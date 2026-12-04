import { useState } from 'react';
import {
  CheckCircle2,
  Loader2,
  Phone,
} from 'lucide-react';
import {
  EmailLogo,
  PlatformLogo,
  WhatsAppLogo,
} from '@/components/ChannelLogos';
import { OtpInput } from '@/components/OtpInput';
import { SelectedBadge, SectionShell, Toggle } from '@/components/ui';
import {
  isChannelVerified,
  normalizePhoneTarget,
  saveChannelConsent,
  type OtpChannel,
} from '@/lib/otp';
import { useAppSettings } from '@/lib/settings';
import type { ChannelKey, Preferences } from '@/lib/onboarding';

const CHANNEL_CARDS: {
  key: ChannelKey;
  label: string;
  desc: string;
  renderLogo: () => React.ReactNode;
}[] = [
  {
    key: 'whatsapp',
    label: 'WhatsApp',
    desc: 'Recevez vos alertes d’opportunités directement sur WhatsApp',
    renderLogo: () => <WhatsAppLogo size={34} />,
  },
  {
    key: 'email',
    label: 'E-mail',
    desc: 'Des résumés détaillés livrés dans votre boîte de réception',
    renderLogo: () => <EmailLogo size={34} />,
  },
  {
    key: 'none',
    label: 'Plateforme uniquement',
    desc: 'Consultez vos opportunités uniquement ici sur votre tableau de bord',
    renderLogo: () => <PlatformLogo size={34} />,
  },
];

const QUICK_COUNTRY_CODES = [
  { label: 'Togo (+228)', code: '+228' },
  { label: 'Bénin (+229)', code: '+229' },
  { label: 'Côte d’Ivoire (+225)', code: '+225' },
  { label: 'Sénégal (+221)', code: '+221' },
  { label: 'Burkina (+226)', code: '+226' },
  { label: 'Mali (+223)', code: '+223' },
  { label: 'Ghana (+233)', code: '+233' },
  { label: 'Nigeria (+234)', code: '+234' },
  { label: 'France (+33)', code: '+33' },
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
  const { settings } = useAppSettings();
  const [validating, setValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [pendingQueue, setPendingQueue] = useState<OtpChannel[]>([]);

  const visibleCards = CHANNEL_CARDS.filter((card) => {
    if (card.key === 'whatsapp' && !settings.whatsapp_channel_enabled) return false;
    if (card.key === 'email' && !settings.email_channel_enabled) return false;
    return true;
  });

  const toggleChannel = (key: ChannelKey) => {
    setValidationError(null);
    let next = prefs.channels.includes(key)
      ? prefs.channels.filter((c) => c !== key)
      : [...prefs.channels, key];
    if (key === 'none' && next.includes('none')) next = ['none'];
    else next = next.filter((c) => c !== 'none');
    update({ channels: next });
  };

  const wantsWhatsapp =
    prefs.channels.includes('whatsapp') && settings.whatsapp_channel_enabled;
  const wantsEmail =
    prefs.channels.includes('email') && settings.email_channel_enabled;

  const cleanPhone = normalizePhoneTarget(prefs.whatsappNumber);
  const phoneLooksValid = /^\+[1-9]\d{7,14}$/.test(cleanPhone);

  const canSubmit =
    prefs.channels.length > 0 &&
    (!wantsWhatsapp || (phoneLooksValid && prefs.whatsappConsent)) &&
    (!wantsEmail || prefs.emailNotificationsEnabled);

  const handleValidateAndContinue = async () => {
    setValidationError(null);
    if (wantsWhatsapp && !phoneLooksValid) {
      setValidationError(
        'Entrez un numéro WhatsApp valide avec l’indicatif pays (ex. +228 90 00 00 00).',
      );
      return;
    }

    setValidating(true);
    try {
      if (wantsWhatsapp) {
        await saveChannelConsent('whatsapp', prefs.whatsappConsent);
      }
      if (wantsEmail) {
        await saveChannelConsent('email', prefs.emailNotificationsEnabled);
      }

      const queue: OtpChannel[] = [];
      if (wantsWhatsapp && settings.whatsapp_otp_enabled) {
        const waVerified = await isChannelVerified('whatsapp', cleanPhone);
        if (waVerified) {
          update({ whatsappVerified: true });
        } else {
          queue.push('whatsapp');
        }
      }
      if (wantsEmail && settings.email_otp_enabled) {
        const mailVerified = await isChannelVerified('email', email);
        if (!mailVerified) {
          queue.push('email');
        }
      }

      if (queue.length === 0) {
        setValidating(false);
        onContinue();
        return;
      }

      setPendingQueue(queue);
    } catch {
      setValidationError(
        'Impossible d’enregistrer vos choix pour le moment. Réessayez.',
      );
    } finally {
      setValidating(false);
    }
  };

  const currentOtpChannel = pendingQueue[0] ?? null;

  const handleChannelVerified = () => {
    if (currentOtpChannel === 'whatsapp') {
      update({ whatsappVerified: true });
    }
    const rest = pendingQueue.slice(1);
    setPendingQueue(rest);
    if (rest.length === 0) {
      onContinue();
    }
  };

  if (currentOtpChannel) {
    const target = currentOtpChannel === 'whatsapp' ? cleanPhone : email;
    return (
      <SectionShell
        title="Validation du canal"
        question={
          currentOtpChannel === 'whatsapp'
            ? 'Confirmez votre numéro WhatsApp'
            : 'Confirmez votre adresse e-mail'
        }
        hint="Saisissez le code que nous venons de vous transmettre pour finaliser l’activation."
        icon={
          currentOtpChannel === 'whatsapp' ? (
            <WhatsAppLogo size={26} />
          ) : (
            <EmailLogo size={26} />
          )
        }
      >
        <OtpInput
          channel={currentOtpChannel}
          target={target}
          autoSend
          onVerified={handleChannelVerified}
          onCancel={() => setPendingQueue([])}
        />
      </SectionShell>
    );
  }

  return (
    <SectionShell
      title="Canaux de réception"
      question="Où souhaitez-vous recevoir vos opportunités ?"
      hint="Sélectionnez vos canaux préférés et complétez vos coordonnées ci-dessous."
      icon={<PlatformLogo size={26} />}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {visibleCards.map(({ key, label, desc, renderLogo }) => {
          const selected = prefs.channels.includes(key);
          return (
            <button
              key={key}
              type="button"
              data-testid={`card-channel-${key}`}
              onClick={() => toggleChannel(key)}
              className={`choice-card ${selected ? 'selected' : ''}`}
            >
              <SelectedBadge show={selected} />
              {renderLogo()}
              <span className="text-sm font-extrabold text-slate-900">
                {label}
              </span>
              <span className="text-xs font-medium leading-relaxed text-slate-600">
                {desc}
              </span>
            </button>
          );
        })}
      </div>

      {wantsWhatsapp && (
        <div className="animate-rise mt-6 rounded-2xl border-2 border-emerald-200 bg-emerald-50/50 p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <WhatsAppLogo size={24} />
            <h3 className="text-sm font-extrabold text-emerald-950">
              Votre numéro WhatsApp
            </h3>
          </div>

          <div className="mb-3 flex flex-wrap gap-1.5">
            {QUICK_COUNTRY_CODES.map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => {
                  const stripped = prefs.whatsappNumber.replace(/^\+\d{1,3}\s*/, '');
                  update({
                    whatsappNumber: `${c.code} ${stripped}`.trim(),
                    whatsappVerified: false,
                  });
                }}
                className="rounded-full border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
              >
                {c.label}
              </button>
            ))}
          </div>

          <label className="label-text" htmlFor="wa-number">
            Numéro WhatsApp avec indicatif international
          </label>
          <div className="relative">
            <Phone
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="wa-number"
              data-testid="input-whatsapp-number"
              className="input-field pl-10 font-bold"
              placeholder="+228 90 00 00 00"
              value={prefs.whatsappNumber}
              onChange={(e) =>
                update({
                  whatsappNumber: e.target.value,
                  whatsappVerified: false,
                })
              }
            />
          </div>
          {prefs.whatsappNumber.trim().length > 0 && !phoneLooksValid && (
            <p className="mt-1.5 text-xs font-bold text-amber-700">
              Format international requis, commençant par + (ex. +228 90 00 00 00).
            </p>
          )}
          {prefs.whatsappVerified && phoneLooksValid && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-extrabold text-emerald-700">
              <CheckCircle2 size={14} /> Numéro confirmé
            </p>
          )}

          <div className="mt-4">
            <Toggle
              checked={prefs.whatsappConsent}
              onChange={(v) => update({ whatsappConsent: v })}
              label="J’accepte de recevoir mes opportunités sur WhatsApp"
              description="Uniquement les opportunités ciblées selon vos préférences."
            />
          </div>
        </div>
      )}

      {wantsEmail && (
        <div className="animate-rise mt-4 rounded-2xl border-2 border-sky-200 bg-sky-50/50 p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <EmailLogo size={24} />
            <h3 className="text-sm font-extrabold text-sky-950">
              Votre adresse e-mail de réception
            </h3>
          </div>
          <div className="rounded-xl border border-sky-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700">
            Adresse e-mail sélectionnée :{' '}
            <strong className="text-slate-950">{email}</strong>
          </div>
          <div className="mt-4">
            <Toggle
              checked={prefs.emailNotificationsEnabled}
              onChange={(v) => update({ emailNotificationsEnabled: v })}
              label="Recevoir les alertes opportunités par e-mail"
              description="Envois personnalisés selon vos horaires et fréquence."
            />
          </div>
        </div>
      )}

      {prefs.channels.includes('none') && (
        <p className="animate-fade-in mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
          Aucun message ne vous sera envoyé en dehors de votre tableau de bord.
        </p>
      )}

      {validationError && (
        <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
          {validationError}
        </p>
      )}

      <div className="mt-8 flex items-center justify-between">
        <button type="button" onClick={onBack} className="btn-ghost">
          Retour
        </button>
        <button
          type="button"
          data-testid="button-channels-continue"
          onClick={() => void handleValidateAndContinue()}
          disabled={!canSubmit || validating}
          className="btn-primary"
        >
          {validating ? <Loader2 size={17} className="animate-spin" /> : null}
          {validating ? 'Validation…' : 'Valider et continuer'}
        </button>
      </div>
    </SectionShell>
  );
}

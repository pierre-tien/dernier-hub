import { useState } from 'react';
import {
  CheckCircle2, ClipboardEdit, Loader2, PartyPopper, Rocket, ShieldCheck,
} from 'lucide-react';
import { SectionShell } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import {
  CATEGORIES, DOMAINS, FORMATS, FREQUENCIES, GEO_SCOPES, RELEVANCE_OPTIONS,
  labelFor, type Preferences,
} from '@/lib/onboarding';

const DAYS_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function SummaryStep({
  prefs,
  profile,
  email,
  onBack,
  onActivated,
}: {
  prefs: Preferences;
  profile: {
    firstName: string;
    lastName: string;
    country: string;
    city: string;
    educationLevel: string;
    fieldOfStudy: string;
  } | null;
  email: string;
  onBack: () => void;
  onActivated: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const activate = async () => {
    setSaving(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) {
      setError('Session expirée. Reconnectez-vous puis reprenez la configuration.');
      setSaving(false);
      return;
    }
    const { error: rpcError } = await supabase.rpc('finalize_channel_setup', {
      p_channels: prefs.channels,
      p_whatsapp_number: prefs.whatsappNumber || null,
      p_email_enabled: prefs.emailNotificationsEnabled,
      p_frequency: prefs.frequency,
    });
    if (rpcError) {
      setError("L'enregistrement a échoué. Vérifiez votre connexion et réessayez.");
      setSaving(false);
      return;
    }
    await supabase
      .from('reception_preferences')
      .update({
        categories: prefs.categories,
        domains: prefs.domains,
        geo_scopes: prefs.geoScopes,
        countries: prefs.countries,
        formats: prefs.formats,
        channel_frequencies: prefs.channelFrequencies,
        start_time: prefs.startTime,
        end_time: prefs.endTime,
        timezone: prefs.timezone,
        reception_days: prefs.receptionDays,
        urgent_alerts: prefs.urgentAlerts,
        urgency_exception: prefs.urgencyException,
        relevance_preferences: prefs.relevancePreferences,
        setup_completed: true,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);
    await supabase
      .from('profiles')
      .update({ onboarding_completed: true, updated_at: new Date().toISOString() })
      .eq('id', userId);
    setSaving(false);
    setSuccess(true);
    setTimeout(onActivated, 2200);
  };
  const daysLabel =
    prefs.receptionDays.length === 7
      ? 'Lundi à dimanche'
      : prefs.receptionDays
          .slice()
          .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
          .map((d) => DAYS_SHORT[d])
          .join(', ');

  const channelsLabel = prefs.channels.includes('none')
    ? 'Aucun canal externe'
    : [
        prefs.channels.includes('whatsapp') &&
          `WhatsApp (${prefs.whatsappNumber}${prefs.whatsappVerified ? ', vérifié' : ''})`,
        prefs.channels.includes('email') && `E-mail (${email})`,
      ]
        .filter(Boolean)
        .join(' et ');

  return (
    <SectionShell
      title="Récapitulatif"
      question="Tout est prêt. Confirmez votre configuration."
      hint="Vérifiez vos choix : vous pourrez les modifier à tout moment depuis votre espace personnel."
      icon={<Rocket size={24} />}
    >
      <div className="space-y-3">
        <SummaryRow label="Profil">
          {profile
            ? `${profile.firstName} ${profile.lastName} · ${profile.city}, ${profile.country} · ${profile.educationLevel}`
            : email}
        </SummaryRow>
        <SummaryRow label="Canaux">{channelsLabel || 'Non configuré'}</SummaryRow>
        <SummaryRow label="Catégories">
          {prefs.categories.map((c) => labelFor(CATEGORIES, c)).join(', ')}
        </SummaryRow>
        <SummaryRow label="Domaines">
          {prefs.domains.map((d) => labelFor(DOMAINS, d)).join(', ')}
        </SummaryRow>
        <SummaryRow label="Zones">
          {prefs.geoScopes.map((g) => labelFor(GEO_SCOPES, g)).join(', ')}
          {prefs.countries.length > 0 && ` + ${prefs.countries.join(', ')}`}
        </SummaryRow>
        <SummaryRow label="Formats">
          {prefs.formats.map((f) => labelFor(FORMATS, f)).join(', ')}
        </SummaryRow>
        <SummaryRow label="Horaires">
          {prefs.startTime} – {prefs.endTime} · {prefs.timezone} · {daysLabel}
        </SummaryRow>
        <SummaryRow label="Fréquence">{labelFor(FREQUENCIES, prefs.frequency)}</SummaryRow>
        <SummaryRow label="Alertes prioritaires">
          {prefs.urgentAlerts
            ? `Activées${prefs.urgencyException ? ' avec exception hors horaires' : ''}`
            : 'Désactivées'}
        </SummaryRow>
        {prefs.relevancePreferences.length > 0 && (
          <SummaryRow label="Pertinence">
            {prefs.relevancePreferences.map((r) => labelFor(RELEVANCE_OPTIONS, r)).join(', ')}
          </SummaryRow>
        )}
      </div>

      {error && (
        <div className="animate-fade-in mt-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {success ? (
        <div className="animate-pop mt-7 flex flex-col items-center gap-3 rounded-2xl bg-emerald-50 border border-emerald-200 px-6 py-8 text-center">
          <PartyPopper size={36} className="text-emerald-600" />
          <p className="text-lg font-bold text-emerald-800">Configuration activée !</p>
          <p className="text-sm text-emerald-700">
            Votre profil de distribution est actif. L'IA travaille désormais pour vous.
          </p>
        </div>
      ) : (
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <button onClick={onBack} disabled={saving} className="btn-ghost w-full sm:w-auto">
            <ClipboardEdit size={17} /> Modifier mes préférences
          </button>
          <button onClick={activate} disabled={saving} className="btn-primary w-full sm:w-auto">
            {saving ? <Loader2 size={18} className="animate-spin" /> : <ShieldCheck size={18} />}
            {saving ? 'Activation...' : 'Confirmer et activer OPPORTUNITY HUB'}
          </button>
        </div>
      )}
    </SectionShell>
  );
}

function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-4 rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3">
      <span className="shrink-0 sm:w-40 text-xs font-bold uppercase tracking-wide text-slate-400 pt-0.5">
        {label}
      </span>
      <span className="flex-1 text-sm font-medium text-slate-700 leading-relaxed">
        {children}
        <CheckCircle2 size={13} className="mb-0.5 ml-1.5 inline text-emerald-500" />
      </span>
    </div>
  );
}

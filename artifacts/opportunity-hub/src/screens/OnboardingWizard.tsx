import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Compass, Globe2, Layers, MessageCircle, Rocket, Star } from 'lucide-react';
import { ProgressBar } from '@/components/ui';
import { ChannelsStep } from '@/screens/steps/ChannelsStep';
import { CategoriesStep } from '@/screens/steps/CategoriesStep';
import { DomainsStep } from '@/screens/steps/DomainsStep';
import { GeoStep } from '@/screens/steps/GeoStep';
import { ScheduleStep } from '@/screens/steps/ScheduleStep';
import { RelevanceStep } from '@/screens/steps/RelevanceStep';
import { SummaryStep } from '@/screens/steps/SummaryStep';
import { supabase } from '@/lib/supabase';
import { EMPTY_PREFERENCES, type Preferences } from '@/lib/onboarding';

const TOTAL_STEPS = 7;
const STORAGE_KEY = 'oh-onboarding-step';

export function OnboardingWizard({
  email,
  profile,
  onFinished,
}: {
  email: string;
  profile: {
    firstName: string;
    lastName: string;
    country: string;
    city: string;
    educationLevel: string;
    fieldOfStudy: string;
  } | null;
  onFinished: () => void;
}) {
  const [step, setStep] = useState(() => {
    const saved = Number(localStorage.getItem(STORAGE_KEY));
    return saved >= 1 && saved <= TOTAL_STEPS ? saved : 1;
  });
  const [prefs, setPrefs] = useState<Preferences>(EMPTY_PREFERENCES);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) {
        setLoaded(true);
        return;
      }
      const { data } = await supabase
        .from('reception_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (data) {
        setPrefs({
          ...EMPTY_PREFERENCES,
          channels: data.channels ?? [],
          whatsappNumber: data.whatsapp_number ?? '',
          whatsappConsent: data.whatsapp_consent ?? false,
          whatsappVerified: data.whatsapp_verified ?? false,
          emailNotificationsEnabled: data.email_notifications_enabled ?? false,
          categories: data.categories ?? [],
          domains: data.domains ?? [],
          geoScopes: data.geo_scopes ?? [],
          countries: data.countries ?? [],
          formats: data.formats ?? [],
          frequency: data.frequency ?? 'daily',
          channelFrequencies: data.channel_frequencies ?? {},
          startTime: data.start_time ?? '07:00',
          endTime: data.end_time ?? '21:00',
          timezone: data.timezone ?? 'Africa/Lome',
          receptionDays: data.reception_days ?? [1, 2, 3, 4, 5, 6, 0],
          urgentAlerts: data.urgent_alerts ?? false,
          urgencyException: data.urgency_exception ?? false,
          relevancePreferences: data.relevance_preferences ?? [],
        });
      }
      setLoaded(true);
    };
    load();
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(step));
  }, [step]);

  const update = useCallback((patch: Partial<Preferences>) => {
    setPrefs((p) => ({ ...p, ...patch }));
  }, []);

  const go = (next: number) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!loaded) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  const stepLabels = [
    'Canaux de réception',
    'Catégories',
    'Domaines',
    'Zones géographiques',
    'Horaires et fréquence',
    'Pertinence',
    'Récapitulatif',
  ];

  const stepProps = { prefs, update };

  return (
    <div className="min-h-screen py-8 px-4 sm:px-6">
      <div className="mb-8 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-emerald-600">
          OPPORTUNITY HUB
        </p>
        <h1 className="mt-2 text-xl sm:text-2xl font-bold text-slate-900">
          Assistant de configuration
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Personnalisez une seule fois, l'IA s'occupe du reste.
        </p>
      </div>

      <div className="mb-8">
        <ProgressBar current={step} total={TOTAL_STEPS} label={stepLabels[step - 1]} />
      </div>

      {step === 1 && (
        <ChannelsStep
          {...stepProps}
          email={email}
          onContinue={() => go(2)}
          onBack={() => go(1)}
        />
      )}
      {step === 2 && (
        <CategoriesStep
          {...stepProps}
          profileField={profile?.fieldOfStudy ?? ''}
          onContinue={() => go(3)}
          onBack={() => go(1)}
        />
      )}
      {step === 3 && (
        <DomainsStep {...stepProps} onContinue={() => go(4)} onBack={() => go(2)} />
      )}
      {step === 4 && (
        <GeoStep
          {...stepProps}
          userCountry={profile?.country ?? ''}
          onContinue={() => go(5)}
          onBack={() => go(3)}
        />
      )}
      {step === 5 && (
        <ScheduleStep {...stepProps} onContinue={() => go(6)} onBack={() => go(4)} />
      )}
      {step === 6 && (
        <RelevanceStep {...stepProps} onContinue={() => go(7)} onBack={() => go(5)} />
      )}
      {step === 7 && (
        <SummaryStep
          prefs={prefs}
          profile={profile}
          email={email}
          onBack={() => go(6)}
          onActivated={onFinished}
        />
      )}
    </div>
  );
}

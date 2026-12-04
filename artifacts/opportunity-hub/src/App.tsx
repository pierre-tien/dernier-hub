import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  ArrowUpRight,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { setAuthTokenGetter } from '@workspace/api-client-react';
import { BrandLogo } from '@/components/BrandLogo';
import { IntroMotion } from '@/components/IntroMotion';
import { AUTHORIZED_ADMIN_EMAIL, useAppSettings } from '@/lib/settings';
import { supabase } from '@/lib/supabase';
import { AdminDashboard } from '@/screens/AdminDashboard';
import { SignInScreen, SignUpScreen } from '@/screens/Auth';
import { Dashboard } from '@/screens/Dashboard';
import { OnboardingWizard } from '@/screens/OnboardingWizard';
import { VerifyEmailScreen } from '@/screens/VerifyEmail';
import heroOpportunitiesImg from '@/assets/hero-opportunities-pro.jpg';
import mobileAlertsImg from '@/assets/mobile-alerts-pro.jpg';

const ADMIN_PATHS = new Set(['/admin_pierre']);

type Flow =
  | 'loading'
  | 'signup'
  | 'signin'
  | 'verify'
  | 'wizard'
  | 'dashboard';

interface ProfileRow {
  first_name: string;
  last_name: string;
  email: string;
  country: string;
  city: string;
  education_level: string;
  field_of_study: string;
  onboarding_completed: boolean;
}

function App() {
  const { settings } = useAppSettings();
  const [isAdminRoute] = useState(() =>
    ADMIN_PATHS.has(window.location.pathname.replace(/\/+$/, '')),
  );
  const [showIntro, setShowIntro] = useState(
    () => !ADMIN_PATHS.has(window.location.pathname.replace(/\/+$/, '')),
  );
  const [flow, setFlow] = useState<Flow>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');
  const [profile, setProfile] = useState<ProfileRow | null>(null);

  const routeAuthenticated = useCallback(async (currentSession: Session) => {
    const userId = currentSession.user.id;
    const { data } = await supabase
      .from('profiles')
      .select(
        'first_name, last_name, email, country, city, education_level, field_of_study, onboarding_completed',
      )
      .eq('id', userId)
      .maybeSingle();
    setProfile(data ?? null);
    const { data: prefs } = await supabase
      .from('reception_preferences')
      .select('setup_completed')
      .eq('user_id', userId)
      .maybeSingle();
    setFlow(
      prefs?.setup_completed || data?.onboarding_completed
        ? 'dashboard'
        : 'wizard',
    );
  }, []);

  const applySession = useCallback(
    (newSession: Session | null) => {
      setSession(newSession);
      if (!newSession) {
        setFlow('signup');
        return;
      }
      if (
        newSession.user.email_confirmed_at ||
        newSession.user.phone_confirmed_at
      ) {
        void routeAuthenticated(newSession);
      } else {
        setPendingEmail(newSession.user.email ?? '');
        setFlow('verify');
      }
    },
    [routeAuthenticated],
  );

  useEffect(() => {
    setAuthTokenGetter(async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    });
    void supabase.auth.getSession().then(({ data }) => {
      applySession(data.session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      applySession(newSession);
    });
    return () => {
      subscription.unsubscribe();
      setAuthTokenGetter(null);
    };
  }, [applySession]);

  const finishIntro = useCallback(() => {
    setShowIntro(false);
  }, []);

  const wizardProfile = profile
    ? {
        firstName: profile.first_name,
        lastName: profile.last_name,
        country: profile.country,
        city: profile.city,
        educationLevel: profile.education_level,
        fieldOfStudy: profile.field_of_study,
      }
    : null;

  if (isAdminRoute) {
    return <AdminDashboard />;
  }

  const isCurrentUserAdmin =
    session?.user?.email?.toLowerCase() === AUTHORIZED_ADMIN_EMAIL.toLowerCase();

  if (settings.maintenance_mode && !isCurrentUserAdmin) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[#022C22] px-4 text-white">
        <div className="max-w-md rounded-3xl border border-white/15 bg-white/10 p-8 text-center backdrop-blur-xl">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-400 text-slate-950 shadow-lg">
            <ShieldAlert size={30} />
          </div>
          <h1 className="text-2xl font-black text-white">
            {settings.brand_name} · Maintenance
          </h1>
          <p className="mt-3 text-sm font-semibold leading-relaxed text-emerald-100">
            {settings.maintenance_message}
          </p>
        </div>
      </main>
    );
  }

  const heroPrimaryImg = settings.hero_image_url?.trim() || heroOpportunitiesImg;
  const accent = settings.accent_color || '#F59E0B';

  return (
    <div
      className="min-h-[100dvh]"
      style={{
        backgroundColor: settings.background_color || '#FFFFFF',
        color: settings.text_color || '#0F172A',
      }}
    >
      <IntroMotion
        visible={Boolean(settings.intro_motion_enabled && showIntro)}
        onComplete={finishIntro}
      />

      {flow === 'loading' && (
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
        </div>
      )}

      {(flow === 'signup' || flow === 'signin') && (
        <div className="mx-auto grid min-h-[100dvh] max-w-[1440px] lg:grid-cols-[1.03fr_.97fr]">
          {/* Left Pro Visual Showcase */}
          <section className="relative hidden min-h-[100dvh] overflow-hidden bg-[#022C22] p-10 text-white lg:flex lg:flex-col lg:justify-between xl:p-14">
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)',
                backgroundSize: '20px 20px',
              }}
            />
            <div
              className="pointer-events-none absolute -right-28 top-20 h-96 w-96 rounded-full opacity-25 blur-3xl"
              style={{ backgroundColor: accent }}
            />

            <div className="relative z-10">
              <div className="flex items-center gap-3.5">
                <BrandLogo size={48} />
                <div>
                  <div className="font-display text-lg font-extrabold tracking-tight text-white">
                    {settings.brand_name}
                  </div>
                  <div className="font-fancy text-xs font-bold tracking-wide text-emerald-300">
                    {settings.slogan}
                  </div>
                </div>
              </div>

              <div className="animate-rise mt-12 max-w-xl">
                <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  <Sparkles size={13} />
                  {settings.hero_badge_text}
                </span>
                <h1 className="font-display text-4xl font-extrabold leading-[1.06] tracking-tight text-white xl:text-5xl">
                  {settings.landing_title}
                </h1>
                <p className="mt-5 max-w-lg text-base font-semibold leading-7 text-emerald-100">
                  {settings.landing_description}
                </p>

                <div className="mt-6 flex flex-wrap gap-2">
                  {[
                    '🎓 Bourses financées',
                    '💼 Emplois & Stages',
                    '🚀 Subventions & Hackathons',
                    '⚡ Alertes WhatsApp & E-mail',
                  ].map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="relative z-10 mt-10 space-y-4">
              <div className="grid grid-cols-[1.35fr_.65fr] gap-4">
                <div className="relative h-[220px] overflow-hidden rounded-3xl border border-white/20 shadow-2xl xl:h-[250px]">
                  <img
                    src={heroPrimaryImg}
                    alt="Jeunes talents collaborant sur Opportunity Hub"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/90 via-transparent to-transparent" />
                  <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-base font-black text-white">
                        Les opportunités ne devraient pas être un secret.
                      </p>
                      <p className="mt-0.5 text-xs font-semibold text-emerald-200">
                        Ciblées par IA, livrées en temps réel.
                      </p>
                    </div>
                    <ArrowUpRight className="shrink-0 text-amber-400" />
                  </div>
                </div>
                <div className="relative h-[220px] overflow-hidden rounded-3xl border border-white/20 shadow-2xl xl:h-[250px]">
                  <img
                    src={mobileAlertsImg}
                    alt="Notifications mobiles instantanées"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/90 via-transparent to-transparent" />
                  <p className="absolute bottom-4 left-4 right-4 text-xs font-extrabold text-white">
                    Alertes instantanées sur WhatsApp & E-mail
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 text-xs font-bold text-emerald-200/80">
                <span>Afrique de l’Ouest & International</span>
                <span className="h-px flex-1 bg-white/15" />
                <span>01 — 07</span>
              </div>
            </div>
          </section>

          {/* Right Auth Column */}
          <section className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#F8FAFC] px-4 py-8 sm:px-8 lg:px-12">
            <div className="w-full max-w-2xl">
              <div className="mb-6 flex items-center gap-3 lg:hidden">
                <BrandLogo size={42} />
                <div>
                  <div className="font-display text-base font-extrabold text-slate-950">
                    {settings.brand_name}
                  </div>
                  <div className="font-fancy text-xs font-bold text-emerald-700">
                    {settings.slogan}
                  </div>
                </div>
              </div>

              <div className="relative mb-6 h-40 overflow-hidden rounded-2xl shadow-md lg:hidden">
                <img
                  src={heroPrimaryImg}
                  alt={settings.brand_name}
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#022C22]/90 via-[#022C22]/50 to-transparent" />
                <div className="absolute bottom-4 left-4 right-4">
                  <p className="text-lg font-black leading-tight text-white">
                    {settings.landing_title}
                  </p>
                </div>
              </div>

              {flow === 'signup' ? (
                <SignUpScreen
                  onDone={(email) => {
                    setPendingEmail(email);
                    setFlow('verify');
                  }}
                />
              ) : (
                <SignInScreen onDone={() => setFlow('loading')} />
              )}

              <div className="mt-6 flex flex-col items-center gap-2 text-center text-sm font-semibold text-slate-600">
                {flow === 'signup' ? (
                  <p>
                    Déjà inscrit ?{' '}
                    <button
                      onClick={() => setFlow('signin')}
                      className="font-extrabold text-emerald-700 hover:underline"
                    >
                      Se connecter
                    </button>
                  </p>
                ) : (
                  <p>
                    Pas encore de compte ?{' '}
                    <button
                      onClick={() => setFlow('signup')}
                      className="font-extrabold text-emerald-700 hover:underline"
                    >
                      Créer un compte
                    </button>
                  </p>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {flow === 'verify' && (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-10">
          <VerifyEmailScreen
            email={pendingEmail}
            onVerified={() =>
              session ? void routeAuthenticated(session) : setFlow('signin')
            }
            onBackToSignIn={() => setFlow('signin')}
          />
        </div>
      )}

      {flow === 'wizard' && session && (
        <OnboardingWizard
          email={session.user.email ?? ''}
          profile={wizardProfile}
          onFinished={() => setFlow('dashboard')}
        />
      )}

      {flow === 'dashboard' && session && (
        <Dashboard
          profile={{
            firstName: profile?.first_name ?? '',
            lastName: profile?.last_name ?? '',
            email: session.user.email ?? '',
            country: profile?.country ?? '',
            city: profile?.city ?? '',
            fieldOfStudy: profile?.field_of_study ?? '',
            educationLevel: profile?.education_level ?? '',
          }}
          onSignOut={async () => {
            await supabase.auth.signOut();
            setFlow('signup');
          }}
        />
      )}
    </div>
  );
}

export default App;

import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { SignInScreen, SignUpScreen } from '@/screens/Auth';
import { VerifyEmailScreen } from '@/screens/VerifyEmail';
import { OnboardingWizard } from '@/screens/OnboardingWizard';
import { Dashboard } from '@/screens/Dashboard';
import { AdminDashboard } from '@/screens/AdminDashboard';
import heroImage from '@/assets/opportunity-community-hero.jpg';
import { ArrowUpRight, Sparkles } from 'lucide-react';
import { setAuthTokenGetter } from '@workspace/api-client-react';

const ADMIN_PATH = '/admin_pierre';

type Flow = 'loading' | 'signup' | 'signin' | 'verify' | 'verify-wait' | 'wizard' | 'dashboard';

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
  const [isAdminRoute] = useState(
    () => window.location.pathname === ADMIN_PATH
  );
  const [flow, setFlow] = useState<Flow>('loading');
  const [session, setSession] = useState<Session | null>(null);
  const [pendingEmail, setPendingEmail] = useState('');
  const [profile, setProfile] = useState<ProfileRow | null>(null);

  useEffect(() => {
    setAuthTokenGetter(async () => {
      const { data } = await supabase.auth.getSession();
      return data.session?.access_token ?? null;
    });
    supabase.auth.getSession().then(({ data }) => {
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
  }, []);

  const applySession = (newSession: Session | null) => {
    setSession(newSession);
    if (!newSession) {
      setFlow('signup');
      return;
    }
    if (newSession.user.email_confirmed_at || newSession.user.phone_confirmed_at) {
      routeAuthenticated(newSession);
    } else {
      setPendingEmail(newSession.user.email ?? '');
      setFlow('verify');
    }
  };

  const routeAuthenticated = async (currentSession: Session) => {
    const userId = currentSession.user.id;
    const { data } = await supabase
      .from('profiles')
      .select('first_name, last_name, email, country, city, education_level, field_of_study, onboarding_completed')
      .eq('id', userId)
      .maybeSingle();
    setProfile(data ?? null);
    const { data: prefs } = await supabase
      .from('reception_preferences')
      .select('setup_completed')
      .eq('user_id', userId)
      .maybeSingle();
    setFlow(prefs?.setup_completed || data?.onboarding_completed ? 'dashboard' : 'wizard');
  };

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

  return (
    <div className="min-h-[100dvh] bg-[#f6f3e9]">
      {flow === 'loading' && (
        <div className="flex min-h-screen items-center justify-center">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
        </div>
      )}

      {(flow === 'signup' || flow === 'signin') && (
        <div className="mx-auto grid min-h-[100dvh] max-w-[1440px] lg:grid-cols-[1.02fr_.98fr]">
          <section className="relative hidden min-h-[100dvh] overflow-hidden bg-[#173e34] p-10 text-[#fff9eb] lg:flex lg:flex-col lg:justify-between xl:p-16">
            <div className="hero-grid absolute inset-0 opacity-35" />
            <div className="absolute -right-28 top-24 h-80 w-80 rounded-full bg-[#e8ad4e]/20 blur-3xl" />
            <div className="relative z-10">
              <div className="flex items-center gap-3">
                <div className="brand-mark flex h-12 w-12 items-center justify-center rounded-2xl text-[#173e34] shadow-lg"><Sparkles size={23} /></div>
                <div><div className="font-[var(--app-font-serif)] text-lg font-extrabold tracking-tight">OPPORTUNITY HUB</div><div className="text-[10px] font-bold uppercase tracking-[.23em] text-[#c6d8c8]">Le prochain chapitre commence ici</div></div>
              </div>
              <div className="mt-16 max-w-xl animate-rise">
                <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#f3d78f]"><span className="h-1.5 w-1.5 rounded-full bg-[#f4c65b]" /> POUR LES TALENTS D’AFRIQUE DE L’OUEST</span>
                <h1 className="font-[var(--app-font-serif)] text-5xl font-extrabold leading-[1.03] tracking-[-.045em] xl:text-6xl">Votre avenir<br />mérite <span className="text-[#f3c968]">mieux</span><br />qu’une recherche.</h1>
                <p className="mt-6 max-w-md text-base leading-7 text-[#d2e0d6]">Bourses, emplois, stages et formations. Les bonnes opportunités, au bon endroit, au bon moment.</p>
              </div>
            </div>
            <div className="relative z-10 mt-12">
              <div className="relative h-[250px] overflow-hidden rounded-[2rem] border border-white/15 shadow-2xl xl:h-[300px]">
                <img src={heroImage} alt="Jeunes professionnels ouest-africains collaborant autour d’un ordinateur" className="h-full w-full object-cover object-[62%_50%]" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#102d27]/90 via-transparent to-transparent" />
                <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between">
                  <div><p className="font-[var(--app-font-serif)] text-xl font-bold">Les opportunités ne devraient pas être un secret.</p><p className="mt-1 text-xs text-white/75">On les rend visibles. Vous faites le reste.</p></div>
                  <ArrowUpRight className="mb-1 text-[#f3c968]" />
                </div>
              </div>
              <div className="mt-6 flex items-center gap-4 text-xs text-[#bdd0c4]"><span>Afrique de l’Ouest, sans frontières.</span><span className="h-px flex-1 bg-white/20" /><span>01 — 07</span></div>
            </div>
          </section>
          <section className="flex min-h-[100dvh] items-center justify-center px-4 py-8 sm:px-8 lg:px-12">
          <div className="w-full max-w-2xl">
            <div className="mb-7 flex items-center gap-3 lg:hidden"><div className="brand-mark flex h-11 w-11 items-center justify-center rounded-2xl text-[#173e34]"><Sparkles size={21}/></div><div className="font-[var(--app-font-serif)] font-extrabold text-[#173e34]">OPPORTUNITY HUB</div></div>
            <div className="relative mb-6 h-36 overflow-hidden rounded-2xl lg:hidden">
              <img src={heroImage} alt="" className="h-full w-full object-cover object-[60%_45%]" />
              <div className="absolute inset-0 bg-gradient-to-r from-[#173e34]/85 via-[#173e34]/40 to-transparent" />
              <p className="absolute bottom-4 left-4 max-w-[260px] font-[var(--app-font-serif)] text-xl font-extrabold leading-tight text-white">Le prochain chapitre commence ici.</p>
            </div>
            {flow === 'signup' ? (
              <SignUpScreen
                onDone={(email) => {
                  setPendingEmail(email);
                  setFlow('verify-wait');
                }}
              />
            ) : (
              <SignInScreen onDone={() => setFlow('loading')} />
            )}
            <p className="mt-6 text-center text-sm text-slate-500">
              {flow === 'signup' ? (
                <>
                  Déjà inscrit ?{' '}
                  <button onClick={() => setFlow('signin')} className="font-semibold text-emerald-600 hover:text-emerald-700">
                    Se connecter
                  </button>
                </>
              ) : (
                <>
                  Pas encore de compte ?{' '}
                  <button onClick={() => setFlow('signup')} className="font-semibold text-emerald-600 hover:text-emerald-700">
                    Créer un compte
                  </button>
                </>
              )}
            </p>
          </div>
          </section>
        </div>
      )}

      {flow === 'verify-wait' && (
        <VerifyWaitScreen
          email={pendingEmail}
          onRetry={() => setFlow('verify')}
        />
      )}

      {flow === 'verify' && (
        <div className="flex min-h-screen items-center justify-center px-4 py-10">
          <VerifyEmailScreen
            email={pendingEmail}
            onVerified={() => (session ? routeAuthenticated(session) : setFlow('signup'))}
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

function VerifyWaitScreen({
  email,
  onRetry,
}: {
  email: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="animate-rise float-card max-w-md p-8 text-center">
        <h1 className="text-xl font-bold text-slate-900">Compte créé</h1>
        <p className="mt-3 text-sm text-slate-500 leading-relaxed">
          Un code de vérification vient d'être envoyé à{' '}
          <span className="font-semibold text-slate-700">{email}</span>.
          Consultez votre boîte e-mail et saisissez le code pour continuer.
        </p>
        <button onClick={onRetry} className="btn-primary mt-6 w-full">
          J'ai reçu le code
        </button>
      </div>
    </div>
  );
}

export default App;

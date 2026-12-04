import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  Flame,
  Globe2,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { WhatsAppLogo } from '@/components/ChannelLogos';
import { OtpInput } from '@/components/OtpInput';
import {
  isChannelVerified,
  normalizePhoneTarget,
  saveChannelConsent,
} from '@/lib/otp';
import { useAppSettings } from '@/lib/settings';
import { supabase } from '@/lib/supabase';
import {
  CATEGORIES,
  DOMAINS,
  FORMATS,
  FREQUENCIES,
  GEO_SCOPES,
  RELEVANCE_OPTIONS,
  TIMEZONES,
  type Preferences,
} from '@/lib/onboarding';
import mobileAlertsImg from '@/assets/mobile-alerts-pro.jpg';

interface FullProfile {
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  city?: string;
  fieldOfStudy?: string;
  educationLevel?: string;
}

interface OpportunityItem {
  id: string;
  title: string;
  organization: string;
  category_key: string;
  domain_key: string;
  country: string;
  format: 'online' | 'in_person' | 'hybrid';
  summary: string;
  reward_or_funding: string;
  deadline: string | null;
  application_url: string;
  is_urgent: boolean;
  is_featured: boolean;
}

const FALLBACK_OPPORTUNITIES: OpportunityItem[] = [
  {
    id: 'demo-1',
    title: 'Bourse d’Excellence Master Afrique de l’Ouest & Europe',
    organization: 'Fondation Horizon Talents',
    category_key: 'bourse',
    domain_key: 'ia',
    country: 'International',
    format: 'in_person',
    summary:
      'Bourse complète couvrant frais de scolarité, billet d’avion et allocation mensuelle pour les talents en IA, Data et Ingénierie.',
    reward_or_funding: '100% financée · 1 200 €/mois',
    deadline: new Date(Date.now() + 12 * 86400000).toISOString(),
    application_url: '#',
    is_urgent: true,
    is_featured: true,
  },
  {
    id: 'demo-2',
    title: 'Hackathon Innovation Fintech & Mobile Money UEMOA',
    organization: 'West Africa Tech Alliance',
    category_key: 'hackathon',
    domain_key: 'informatique',
    country: 'Togo',
    format: 'hybrid',
    summary:
      '48 heures pour bâtir des solutions financières inclusives. Prix cash, mentorat et incubation directe.',
    reward_or_funding: '15 000 000 FCFA + Incubation',
    deadline: new Date(Date.now() + 6 * 86400000).toISOString(),
    application_url: '#',
    is_urgent: true,
    is_featured: true,
  },
  {
    id: 'demo-3',
    title: 'Développeur Full-Stack React / Node.js (Remote)',
    organization: 'Kora Digital Labs',
    category_key: 'emploi',
    domain_key: 'technologie',
    country: 'Afrique',
    format: 'online',
    summary:
      'Poste en télétravail complet au sein d’une équipe construisant des plateformes EdTech & FinTech en Afrique francophone.',
    reward_or_funding: 'CDI · Salaire compétitif',
    deadline: new Date(Date.now() + 25 * 86400000).toISOString(),
    application_url: '#',
    is_urgent: false,
    is_featured: true,
  },
  {
    id: 'demo-4',
    title: 'Fonds d’Amorçage Jeunes Entrepreneurs Verts',
    organization: 'GreenImpact Africa',
    category_key: 'subvention',
    domain_key: 'developpement_durable',
    country: 'Côte d’Ivoire',
    format: 'hybrid',
    summary:
      'Subvention non-dilutive et accompagnement sur 6 mois pour projets agricoles, climat et énergies propres.',
    reward_or_funding: 'Jusqu’à 25 000 USD',
    deadline: new Date(Date.now() + 19 * 86400000).toISOString(),
    application_url: '#',
    is_urgent: false,
    is_featured: false,
  },
];

export function Dashboard({
  profile,
  onSignOut,
}: {
  profile: FullProfile;
  onSignOut: () => void;
}) {
  const { settings } = useAppSettings();
  const [activeTab, setActiveTab] = useState<
    'feed' | 'saved' | 'preferences' | 'preview'
  >(() => (settings.opportunities_feed_enabled ? 'feed' : 'preferences'));

  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [whatsappVerifiedHere, setWhatsappVerifiedHere] = useState(false);
  const [pendingWhatsappOtp, setPendingWhatsappOtp] = useState(false);

  // Opportunities & Bookmarks
  const [opportunities, setOpportunities] = useState<OpportunityItem[]>([]);
  const [savedIds, setSavedIds] = useState<Record<string, string>>({});
  const [feedSearch, setFeedSearch] = useState('');
  const [feedCategory, setFeedCategory] = useState('all');
  const [urgentOnly, setUrgentOnly] = useState(false);

  // Profile editor state
  const [profileForm, setProfileForm] = useState({
    city: profile.city ?? '',
    fieldOfStudy: profile.fieldOfStudy ?? '',
    educationLevel: profile.educationLevel ?? '',
  });
  const [profileSaved, setProfileSaved] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) return;

      const [prefsRes, oppsRes, savedRes] = await Promise.all([
        supabase
          .from('reception_preferences')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle(),
        supabase
          .from('opportunities')
          .select('*')
          .eq('is_active', true)
          .order('is_featured', { ascending: false }),
        supabase
          .from('saved_opportunities')
          .select('opportunity_id, status')
          .eq('user_id', userId),
      ]);

      if (prefsRes.data) {
        const data = prefsRes.data;
        setPrefs({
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
        if (data.whatsapp_number) {
          const ok = await isChannelVerified('whatsapp', data.whatsapp_number);
          setWhatsappVerifiedHere(ok || (data.whatsapp_verified ?? false));
        }
      }

      if (oppsRes.data && oppsRes.data.length > 0) {
        setOpportunities(oppsRes.data as OpportunityItem[]);
      } else {
        setOpportunities(FALLBACK_OPPORTUNITIES);
      }

      if (savedRes.data) {
        const map: Record<string, string> = {};
        for (const row of savedRes.data as Array<{
          opportunity_id: string;
          status: string;
        }>) {
          map[row.opportunity_id] = row.status;
        }
        setSavedIds(map);
      }
    };
    void load();
  }, []);

  const patch = (p: Partial<Preferences>) => {
    setPrefs((prev) => (prev ? { ...prev, ...p } : prev));
    setSaved(false);
  };

  const commitSave = async () => {
    if (!prefs) return;
    setSaving(true);
    setError(null);
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) {
      setError('Session expirée. Reconnectez-vous.');
      setSaving(false);
      return;
    }

    if (prefs.channels.includes('whatsapp')) {
      await saveChannelConsent('whatsapp', prefs.whatsappConsent);
    }
    if (prefs.channels.includes('email')) {
      await saveChannelConsent('email', prefs.emailNotificationsEnabled);
    }

    const { error: saveError } = await supabase.rpc('finalize_channel_setup', {
      p_channels: prefs.channels,
      p_whatsapp_number: prefs.whatsappNumber
        ? normalizePhoneTarget(prefs.whatsappNumber)
        : null,
      p_email_enabled: prefs.emailNotificationsEnabled,
      p_frequency: prefs.frequency,
    });
    if (saveError) {
      setSaving(false);
      setError("L'enregistrement a échoué. Réessayez dans un instant.");
      return;
    }
    const { error: prefError } = await supabase
      .from('reception_preferences')
      .update({
        categories: prefs.categories,
        domains: prefs.domains,
        geo_scopes: prefs.geoScopes,
        countries: prefs.countries,
        formats: prefs.formats,
        frequency: prefs.frequency,
        channel_frequencies: prefs.channelFrequencies,
        start_time: prefs.startTime,
        end_time: prefs.endTime,
        timezone: prefs.timezone,
        reception_days: prefs.receptionDays,
        urgent_alerts: prefs.urgentAlerts,
        urgency_exception: prefs.urgencyException,
        relevance_preferences: prefs.relevancePreferences,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);
    setSaving(false);
    if (prefError) {
      setError("L'enregistrement a échoué. Réessayez dans un instant.");
      return;
    }
    setSaved(true);
    setEditing(false);
    setPendingWhatsappOtp(false);
  };

  const handleSaveClick = async () => {
    if (!prefs) return;
    setError(null);
    const wantsWa = prefs.channels.includes('whatsapp');
    const cleanPhone = normalizePhoneTarget(prefs.whatsappNumber);
    if (wantsWa && !/^\+[1-9]\d{7,14}$/.test(cleanPhone)) {
      setError('Entrez un numéro WhatsApp valide avec indicatif (ex. +228...).');
      return;
    }

    if (wantsWa && settings.whatsapp_otp_enabled) {
      const verified = await isChannelVerified('whatsapp', cleanPhone);
      if (!verified) {
        setPendingWhatsappOtp(true);
        return;
      }
      setWhatsappVerifiedHere(true);
    }
    await commitSave();
  };

  const toggleSaveOpportunity = async (oppId: string) => {
    const isSaved = Boolean(savedIds[oppId]);
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) return;

    setSavedIds((cur) => {
      const next = { ...cur };
      if (isSaved) delete next[oppId];
      else next[oppId] = 'saved';
      return next;
    });

    if (!oppId.startsWith('demo-')) {
      if (isSaved) {
        await supabase
          .from('saved_opportunities')
          .delete()
          .eq('user_id', userId)
          .eq('opportunity_id', oppId);
      } else {
        await supabase.from('saved_opportunities').upsert({
          user_id: userId,
          opportunity_id: oppId,
          status: 'saved',
        });
      }
    }
  };

  const updateSavedStatus = async (oppId: string, status: string) => {
    setSavedIds((cur) => ({ ...cur, [oppId]: status }));
    if (!oppId.startsWith('demo-')) {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (userId) {
        await supabase
          .from('saved_opportunities')
          .update({ status })
          .eq('user_id', userId)
          .eq('opportunity_id', oppId);
      }
    }
  };

  const saveProfileDetails = async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user.id;
    if (!userId) return;
    await supabase
      .from('profiles')
      .update({
        city: profileForm.city,
        field_of_study: profileForm.fieldOfStudy,
        education_level: profileForm.educationLevel,
        updated_at: new Date().toISOString(),
      })
      .eq('id', userId);
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 3000);
  };

  const exportPreferencesJson = () => {
    if (!prefs) return;
    const blob = new Blob([JSON.stringify({ profile, preferences: prefs }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mon-profil-opportunity-hub.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const scoredOpportunities = useMemo(() => {
    return opportunities
      .map((opp) => {
        let score = 68;
        if (prefs?.categories.includes(opp.category_key)) score += 16;
        if (prefs?.domains.includes(opp.domain_key)) score += 10;
        if (prefs?.formats.includes(opp.format)) score += 4;
        if (
          opp.country === profile.country ||
          opp.country === 'International' ||
          opp.country === 'Afrique'
        ) {
          score += 2;
        }
        return { ...opp, matchScore: Math.min(score, 99) };
      })
      .filter((opp) => {
        if (feedCategory !== 'all' && opp.category_key !== feedCategory)
          return false;
        if (urgentOnly && !opp.is_urgent) return false;
        const q = feedSearch.trim().toLowerCase();
        if (
          q &&
          !`${opp.title} ${opp.organization} ${opp.summary} ${opp.country}`
            .toLowerCase()
            .includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.matchScore - a.matchScore);
  }, [opportunities, prefs, profile.country, feedCategory, urgentOnly, feedSearch]);

  const savedOpportunitiesList = useMemo(
    () => scoredOpportunities.filter((o) => Boolean(savedIds[o.id])),
    [scoredOpportunities, savedIds],
  );

  if (!prefs) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  const channelsLabel = prefs.channels.includes('none')
    ? 'Plateforme uniquement'
    : [
        prefs.channels.includes('whatsapp') &&
          `WhatsApp (${prefs.whatsappNumber || 'non configuré'})`,
        prefs.channels.includes('email') &&
          `E-mail (${prefs.emailNotificationsEnabled ? profile.email : 'non activé'})`,
      ]
        .filter(Boolean)
        .join(' et ') || 'Non configuré';

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandLogo size={40} />
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-emerald-700">
                {settings.brand_name}
              </p>
              <p className="text-sm font-black text-slate-950">
                Bonjour {profile.firstName || 'Membre'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-slate-600 transition hover:bg-slate-100 hover:text-slate-950"
            >
              <LogOut size={15} /> Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6">
        {/* Hero Status Banner */}
        <section className="mb-6 overflow-hidden rounded-3xl border border-emerald-200 bg-[#022C22] text-white shadow-xl">
          <div className="grid items-center gap-6 p-6 sm:p-8 lg:grid-cols-[1.3fr_.7fr]">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                <Sparkles size={12} /> Profil de distribution actif
              </span>
              <h1 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl">
                Vos opportunités ciblées en temps réel.
              </h1>
              <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-emerald-100">
                Notre moteur filtre en continu les meilleures annonces selon vos{' '}
                <strong>{prefs.categories.length} catégories</strong> et vous
                alerte sur <strong>{channelsLabel}</strong>.
              </p>
              <div className="mt-5 flex flex-wrap gap-3 text-xs font-bold">
                <span className="rounded-xl bg-white/10 px-3 py-2">
                  🎯 {scoredOpportunities.length} opportunités matchées
                </span>
                <span className="rounded-xl bg-white/10 px-3 py-2">
                  ⏰ Fenêtre : {prefs.startTime} – {prefs.endTime}
                </span>
                {whatsappVerifiedHere && (
                  <span className="rounded-xl bg-emerald-500/25 px-3 py-2 text-emerald-200">
                    ✓ WhatsApp vérifié
                  </span>
                )}
              </div>
            </div>
            <div className="relative hidden h-48 overflow-hidden rounded-2xl border border-white/15 lg:block">
              <img
                src={mobileAlertsImg}
                alt="Alertes mobiles Opportunity Hub"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#022C22]/80 via-transparent to-transparent" />
            </div>
          </div>
        </section>

        {/* Navigation Tabs */}
        <nav className="mb-6 flex gap-2 overflow-x-auto border-b border-slate-200">
          {settings.opportunities_feed_enabled && (
            <TabBtn
              active={activeTab === 'feed'}
              onClick={() => setActiveTab('feed')}
              icon={<Flame size={15} />}
              label={`Opportunités (${scoredOpportunities.length})`}
            />
          )}
          {settings.saved_opportunities_enabled && (
            <TabBtn
              active={activeTab === 'saved'}
              onClick={() => setActiveTab('saved')}
              icon={<BookmarkCheck size={15} />}
              label={`Mes suivis (${savedOpportunitiesList.length})`}
            />
          )}
          <TabBtn
            active={activeTab === 'preferences'}
            onClick={() => setActiveTab('preferences')}
            icon={<Settings size={15} />}
            label="Préférences & Canaux"
          />
          <TabBtn
            active={activeTab === 'preview'}
            onClick={() => setActiveTab('preview')}
            icon={<UserCheck size={15} />}
            label="Aperçu Alertes & Profil"
          />
        </nav>

        {activeTab === 'feed' && settings.opportunities_feed_enabled && (
          <section className="space-y-5">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  className="input-field pl-10"
                  placeholder="Rechercher une bourse, un emploi, un pays…"
                  value={feedSearch}
                  onChange={(e) => setFeedSearch(e.target.value)}
                />
              </div>
              <select
                className="input-field font-bold sm:w-48"
                value={feedCategory}
                onChange={(e) => setFeedCategory(e.target.value)}
              >
                <option value="all">Toutes catégories</option>
                {CATEGORIES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setUrgentOnly((v) => !v)}
                className={`rounded-xl border-2 px-4 py-2.5 text-xs font-extrabold transition ${
                  urgentOnly
                    ? 'border-rose-500 bg-rose-500 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-rose-300'
                }`}
              >
                🔥 Urgentes
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              {scoredOpportunities.map((opp) => {
                const isSaved = Boolean(savedIds[opp.id]);
                const daysLeft = opp.deadline
                  ? Math.max(
                      0,
                      Math.ceil(
                        (new Date(opp.deadline).getTime() - Date.now()) /
                          86400000,
                      ),
                    )
                  : null;
                return (
                  <article
                    key={opp.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs transition hover:border-emerald-300 hover:shadow-md"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap gap-1.5">
                          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                            {opp.matchScore}% compatible
                          </span>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                            {CATEGORIES.find((c) => c.key === opp.category_key)
                              ?.label ?? opp.category_key}
                          </span>
                          {opp.is_urgent && (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-700">
                              Clôture proche
                            </span>
                          )}
                        </div>
                        {settings.saved_opportunities_enabled && (
                          <button
                            type="button"
                            onClick={() => void toggleSaveOpportunity(opp.id)}
                            aria-label="Sauvegarder"
                            className={`rounded-lg p-1.5 transition ${
                              isSaved
                                ? 'bg-amber-100 text-amber-700'
                                : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
                            }`}
                          >
                            {isSaved ? (
                              <BookmarkCheck size={18} />
                            ) : (
                              <Bookmark size={18} />
                            )}
                          </button>
                        )}
                      </div>

                      <h3 className="mt-3 text-lg font-black leading-snug text-slate-950">
                        {opp.title}
                      </h3>
                      <p className="mt-1 text-xs font-extrabold text-emerald-700">
                        {opp.organization} · {opp.country}
                      </p>
                      <p className="mt-2.5 text-sm font-medium leading-relaxed text-slate-600">
                        {opp.summary}
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <div className="text-xs font-bold text-slate-700">
                        {opp.reward_or_funding && (
                          <span className="block font-extrabold text-slate-950">
                            {opp.reward_or_funding}
                          </span>
                        )}
                        {daysLeft !== null && (
                          <span className="text-slate-500">
                            <CalendarClock size={12} className="mr-1 inline" />
                            Expire dans {daysLeft} j
                          </span>
                        )}
                      </div>
                      <a
                        href={opp.application_url || '#'}
                        target={
                          opp.application_url?.startsWith('http')
                            ? '_blank'
                            : undefined
                        }
                        rel="noreferrer"
                        className="btn-primary px-4 py-2 text-xs"
                      >
                        Voir l’opportunité <ExternalLink size={13} />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {activeTab === 'saved' && settings.saved_opportunities_enabled && (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
            <h2 className="text-xl font-black text-slate-950">
              Mes opportunités suivies
            </h2>
            {savedOpportunitiesList.length === 0 ? (
              <div className="mt-6 rounded-2xl border-2 border-dashed border-slate-200 py-14 text-center">
                <Bookmark size={28} className="mx-auto text-slate-400" />
                <p className="mt-3 font-extrabold text-slate-800">
                  Aucune opportunité enregistrée
                </p>
                <p className="mt-1 text-sm font-medium text-slate-500">
                  Cliquez sur l’icône signet d’une offre pour suivre votre
                  candidature ici.
                </p>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {savedOpportunitiesList.map((opp) => (
                  <div
                    key={opp.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-extrabold text-slate-950">
                        {opp.title}
                      </p>
                      <p className="text-xs font-semibold text-slate-600">
                        {opp.organization} · {opp.reward_or_funding}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        className="input-field py-2 text-xs font-bold"
                        value={savedIds[opp.id] ?? 'saved'}
                        onChange={(e) =>
                          void updateSavedStatus(opp.id, e.target.value)
                        }
                      >
                        <option value="saved">À explorer</option>
                        <option value="in_progress">Dossier en cours</option>
                        <option value="applied">Candidature envoyée</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void toggleSaveOpportunity(opp.id)}
                        className="btn-ghost px-3 py-2 text-xs text-rose-700"
                      >
                        Retirer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {activeTab === 'preferences' && (
          <section className="float-card p-6 sm:p-8">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Settings size={20} />
                </span>
                <h2 className="text-lg font-black text-slate-950">
                  Mes préférences de réception
                </h2>
              </div>
              <div className="flex items-center gap-2">
                {settings.export_preferences_enabled && (
                  <button
                    type="button"
                    onClick={exportPreferencesJson}
                    className="btn-ghost border border-slate-200 px-3.5 py-2 text-xs"
                  >
                    <Download size={14} /> Exporter
                  </button>
                )}
                {!editing && (
                  <button
                    onClick={() => setEditing(true)}
                    className="btn-primary px-4 py-2 text-xs"
                  >
                    Modifier
                  </button>
                )}
              </div>
            </div>

            {saved && (
              <div className="animate-fade-in mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800">
                Vos préférences ont été enregistrées. Elles s'appliquent aux
                prochaines notifications.
              </div>
            )}
            {error && (
              <div className="animate-fade-in mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
                {error}
              </div>
            )}

            {pendingWhatsappOtp ? (
              <OtpInput
                channel="whatsapp"
                target={prefs.whatsappNumber}
                autoSend
                onVerified={() => {
                  setWhatsappVerifiedHere(true);
                  patch({ whatsappVerified: true });
                  void commitSave();
                }}
                onCancel={() => setPendingWhatsappOtp(false)}
              />
            ) : editing ? (
              <div className="space-y-6">
                <EditBlock label="Canaux">
                  <div className="flex flex-wrap gap-2">
                    {(['whatsapp', 'email', 'none'] as const).map((c) => {
                      if (
                        c === 'whatsapp' &&
                        !settings.whatsapp_channel_enabled
                      )
                        return null;
                      if (c === 'email' && !settings.email_channel_enabled)
                        return null;
                      const labels: Record<string, string> = {
                        whatsapp: 'WhatsApp',
                        email: 'E-mail',
                        none: 'Plateforme uniquement',
                      };
                      const selected = prefs.channels.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() =>
                            patch({
                              channels: selected
                                ? prefs.channels.filter((x) => x !== c)
                                : c === 'none'
                                  ? ['none']
                                  : [
                                      ...prefs.channels.filter(
                                        (x) => x !== 'none',
                                      ),
                                      c,
                                    ],
                            })
                          }
                          className={`rounded-full border-2 px-4 py-1.5 text-xs font-bold transition ${
                            selected
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 text-slate-700 hover:border-emerald-400'
                          }`}
                        >
                          {labels[c]}
                        </button>
                      );
                    })}
                  </div>
                  {prefs.channels.includes('whatsapp') && (
                    <div className="mt-3 space-y-2">
                      <input
                        className="input-field font-bold"
                        placeholder="+228 90 00 00 00"
                        value={prefs.whatsappNumber}
                        onChange={(e) => {
                          setWhatsappVerifiedHere(false);
                          patch({
                            whatsappNumber: e.target.value,
                            whatsappVerified: false,
                          });
                        }}
                      />
                      {whatsappVerifiedHere && (
                        <p className="flex items-center gap-1 text-xs font-bold text-emerald-700">
                          <CheckCircle2 size={13} /> Numéro vérifié
                        </p>
                      )}
                    </div>
                  )}
                </EditBlock>

                <EditBlock label="Catégories">
                  <div className="flex flex-wrap gap-2">
                    {CATEGORIES.map((c) => (
                      <PillToggle
                        key={c.key}
                        label={c.label}
                        selected={prefs.categories.includes(c.key)}
                        onClick={() =>
                          patch({
                            categories: prefs.categories.includes(c.key)
                              ? prefs.categories.filter((x) => x !== c.key)
                              : [...prefs.categories, c.key],
                          })
                        }
                      />
                    ))}
                  </div>
                </EditBlock>

                <EditBlock label="Domaines">
                  <div className="flex flex-wrap gap-2">
                    {DOMAINS.map((d) => (
                      <PillToggle
                        key={d.key}
                        label={d.label}
                        selected={prefs.domains.includes(d.key)}
                        onClick={() =>
                          patch({
                            domains: prefs.domains.includes(d.key)
                              ? prefs.domains.filter((x) => x !== d.key)
                              : [...prefs.domains, d.key],
                          })
                        }
                      />
                    ))}
                  </div>
                </EditBlock>

                <EditBlock label="Zones">
                  <div className="flex flex-wrap gap-2">
                    {GEO_SCOPES.map((g) => (
                      <PillToggle
                        key={g.key}
                        label={g.label}
                        selected={prefs.geoScopes.includes(g.key)}
                        onClick={() =>
                          patch({
                            geoScopes: prefs.geoScopes.includes(g.key)
                              ? prefs.geoScopes.filter((x) => x !== g.key)
                              : [...prefs.geoScopes, g.key],
                          })
                        }
                      />
                    ))}
                  </div>
                </EditBlock>

                <EditBlock label="Formats">
                  <div className="flex flex-wrap gap-2">
                    {FORMATS.map((f) => (
                      <PillToggle
                        key={f.key}
                        label={f.label}
                        selected={prefs.formats.includes(f.key)}
                        onClick={() =>
                          patch({
                            formats: prefs.formats.includes(f.key)
                              ? prefs.formats.filter((x) => x !== f.key)
                              : [...prefs.formats, f.key],
                          })
                        }
                      />
                    ))}
                  </div>
                </EditBlock>

                <EditBlock label="Fréquence">
                  <div className="flex flex-wrap gap-2">
                    {FREQUENCIES.map((f) => (
                      <PillToggle
                        key={f.key}
                        label={f.label}
                        selected={prefs.frequency === f.key}
                        onClick={() => patch({ frequency: f.key })}
                      />
                    ))}
                  </div>
                </EditBlock>

                <EditBlock label="Horaires et jours">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="label-text" htmlFor="edit-start">
                        Début
                      </label>
                      <input
                        id="edit-start"
                        type="time"
                        className="input-field"
                        value={prefs.startTime}
                        onChange={(e) => patch({ startTime: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="label-text" htmlFor="edit-end">
                        Fin
                      </label>
                      <input
                        id="edit-end"
                        type="time"
                        className="input-field"
                        value={prefs.endTime}
                        onChange={(e) => patch({ endTime: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="label-text" htmlFor="edit-tz">
                        Fuseau horaire
                      </label>
                      <select
                        id="edit-tz"
                        className="input-field"
                        value={prefs.timezone}
                        onChange={(e) => patch({ timezone: e.target.value })}
                      >
                        {TIMEZONES.map((tz) => (
                          <option key={tz} value={tz}>
                            {tz}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'].map(
                      (d, i) => (
                        <PillToggle
                          key={d}
                          label={d}
                          selected={prefs.receptionDays.includes(i)}
                          onClick={() =>
                            patch({
                              receptionDays: prefs.receptionDays.includes(i)
                                ? prefs.receptionDays.filter((x) => x !== i)
                                : [...prefs.receptionDays, i],
                            })
                          }
                        />
                      ),
                    )}
                  </div>
                </EditBlock>

                {settings.urgent_alerts_enabled && (
                  <EditBlock label="Alertes prioritaires">
                    <div className="flex flex-wrap gap-2">
                      <PillToggle
                        label={prefs.urgentAlerts ? 'Activées' : 'Désactivées'}
                        selected={prefs.urgentAlerts}
                        onClick={() =>
                          patch({ urgentAlerts: !prefs.urgentAlerts })
                        }
                      />
                      {prefs.urgentAlerts && (
                        <PillToggle
                          label="Exception hors horaires"
                          selected={prefs.urgencyException}
                          onClick={() =>
                            patch({
                              urgencyException: !prefs.urgencyException,
                            })
                          }
                        />
                      )}
                    </div>
                  </EditBlock>
                )}

                <EditBlock label="Critères de pertinence">
                  <div className="flex flex-wrap gap-2">
                    {RELEVANCE_OPTIONS.map((r) => (
                      <PillToggle
                        key={r.key}
                        label={r.label}
                        selected={prefs.relevancePreferences.includes(r.key)}
                        onClick={() =>
                          patch({
                            relevancePreferences:
                              prefs.relevancePreferences.includes(r.key)
                                ? prefs.relevancePreferences.filter(
                                    (x) => x !== r.key,
                                  )
                                : [...prefs.relevancePreferences, r.key],
                          })
                        }
                      />
                    ))}
                  </div>
                </EditBlock>

                <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
                  <button
                    onClick={() => setEditing(false)}
                    className="btn-ghost"
                    disabled={saving}
                  >
                    Annuler
                  </button>
                  <button
                    onClick={() => void handleSaveClick()}
                    className="btn-primary"
                    disabled={saving}
                  >
                    {saving ? (
                      <Loader2 size={17} className="animate-spin" />
                    ) : (
                      <Save size={17} />
                    )}
                    {saving ? 'Enregistrement...' : 'Enregistrer'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <PrefRow label="Canaux" value={channelsLabel} />
                <PrefRow
                  label="Catégories"
                  value={prefs.categories
                    .map(
                      (c) => CATEGORIES.find((x) => x.key === c)?.label ?? c,
                    )
                    .join(', ')}
                />
                <PrefRow
                  label="Domaines"
                  value={prefs.domains
                    .map((d) => DOMAINS.find((x) => x.key === d)?.label ?? d)
                    .join(', ')}
                />
                <PrefRow
                  label="Zones"
                  value={
                    prefs.geoScopes
                      .map(
                        (g) =>
                          GEO_SCOPES.find((x) => x.key === g)?.label ?? g,
                      )
                      .join(', ') +
                    (prefs.countries.length > 0
                      ? ` + ${prefs.countries.join(', ')}`
                      : '')
                  }
                />
                <PrefRow
                  label="Formats"
                  value={prefs.formats
                    .map((f) => FORMATS.find((x) => x.key === f)?.label ?? f)
                    .join(', ')}
                />
                <PrefRow
                  label="Horaires"
                  value={`${prefs.startTime} – ${prefs.endTime} · ${prefs.timezone}`}
                />
                <PrefRow
                  label="Fréquence"
                  value={
                    FREQUENCIES.find((f) => f.key === prefs.frequency)?.label ??
                    prefs.frequency
                  }
                />
              </div>
            )}
          </section>
        )}

        {activeTab === 'preview' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
              <div className="mb-4 flex items-center gap-2.5">
                <WhatsAppLogo size={24} />
                <h2 className="text-lg font-black text-slate-950">
                  Simulateur d’alerte WhatsApp
                </h2>
              </div>
              <div className="rounded-2xl bg-[#E7F8EE] p-4 text-sm font-medium text-slate-900 shadow-inner">
                <p className="text-xs font-extrabold text-emerald-800">
                  {settings.brand_name} · Alerte personnalisée
                </p>
                <p className="mt-2 font-bold">
                  Bonjour {profile.firstName} 👋 Voici une opportunité à{' '}
                  {scoredOpportunities[0]?.matchScore ?? 96}% compatible avec
                  votre profil :
                </p>
                <p className="mt-2 font-extrabold text-emerald-900">
                  🎓 {scoredOpportunities[0]?.title}
                </p>
                <p className="mt-1 text-xs text-slate-700">
                  {scoredOpportunities[0]?.organization} ·{' '}
                  {scoredOpportunities[0]?.reward_or_funding}
                </p>
                <p className="mt-2 text-xs font-bold text-emerald-700">
                  👉 Postuler directement depuis votre espace membre
                </p>
              </div>
            </section>

            {settings.profile_editing_enabled && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-2xs">
                <div className="mb-4 flex items-center gap-2">
                  <Globe2 size={18} className="text-emerald-600" />
                  <h2 className="text-lg font-black text-slate-950">
                    Mon profil talent
                  </h2>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="label-text">Ville</label>
                    <input
                      className="input-field"
                      value={profileForm.city}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, city: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label className="label-text">Domaine d’études</label>
                    <input
                      className="input-field"
                      value={profileForm.fieldOfStudy}
                      onChange={(e) =>
                        setProfileForm({
                          ...profileForm,
                          fieldOfStudy: e.target.value,
                        })
                      }
                    />
                  </div>
                  {profileSaved && (
                    <p className="text-xs font-extrabold text-emerald-700">
                      Profil mis à jour !
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void saveProfileDetails()}
                    className="btn-primary px-4 py-2.5 text-xs"
                  >
                    <Save size={14} /> Mettre à jour mon profil
                  </button>
                </div>
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold transition ${
        active
          ? 'border-emerald-600 text-emerald-700'
          : 'border-transparent text-slate-500 hover:text-slate-950'
      }`}
    >
      {icon}
      {label}
    </button>
  );
}

function EditBlock({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="label-text">{label}</p>
      {children}
    </div>
  );
}

function PillToggle({
  label,
  selected,
  onClick,
}: {
  label: string;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border-2 px-3.5 py-1.5 text-xs font-bold transition ${
        selected
          ? 'border-emerald-600 bg-emerald-600 text-white'
          : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400'
      }`}
    >
      {label}
    </button>
  );
}

function PrefRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:flex-row sm:items-start sm:gap-4">
      <span className="shrink-0 text-xs font-extrabold uppercase tracking-wide text-slate-500 sm:w-40 sm:pt-0.5">
        {label}
      </span>
      <span className="flex-1 text-sm font-bold text-slate-900">
        {value || '—'}
      </span>
    </div>
  );
}

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  BadgeCheck,
  BookOpen,
  BriefcaseBusiness,
  Check,
  CircleAlert,
  Download,
  ExternalLink,
  Eye,
  Flame,
  GraduationCap,
  Layers,
  LoaderCircle,
  Lock,
  LogOut,
  Mail,
  MessageCircle,
  Palette,
  Play,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { IntroMotion } from '@/components/IntroMotion';
import {
  CATEGORIES as FALLBACK_CATEGORIES,
  DOMAINS,
  FREQUENCIES,
  labelFor,
} from '@/lib/onboarding';
import {
  AUTHORIZED_ADMIN_EMAIL,
  DEFAULT_APP_SETTINGS,
  useAppSettings,
  type AppSettings,
} from '@/lib/settings';
import { supabase } from '@/lib/supabase';
import heroProImg from '@/assets/hero-opportunities-pro.jpg';
import mobileAlertsImg from '@/assets/mobile-alerts-pro.jpg';
import communityHeroImg from '@/assets/opportunity-community-hero.jpg';

interface AdminUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  country: string;
  city: string;
  education_level: string;
  field_of_study: string;
  onboarding_completed: boolean;
  created_at: string;
  channels: string[] | null;
  whatsapp_number: string | null;
  whatsapp_verified: boolean | null;
  email_notifications_enabled: boolean | null;
  categories: string[] | null;
  domains: string[] | null;
  frequency: string | null;
  setup_completed: boolean | null;
}

interface Overview {
  authorized: boolean;
  total_users?: number;
  completed_setups?: number;
  whatsapp_verified?: number;
  email_enabled?: number;
  users?: AdminUser[];
}

interface Category {
  id?: string;
  key: string;
  label: string;
  icon: string;
  description: string;
  is_active: boolean;
  sort_order: number;
}

interface Opportunity {
  id?: string;
  title: string;
  organization: string;
  category_key: string;
  domain_key: string;
  country: string;
  format: 'online' | 'in_person' | 'hybrid';
  summary: string;
  reward_or_funding: string;
  deadline: string;
  application_url: string;
  image_url: string;
  is_urgent: boolean;
  is_featured: boolean;
  is_active: boolean;
}

interface ProviderRuntimeStatus {
  whatsappTokenConfigured: boolean;
  resendKeyConfigured: boolean;
  replitConnectorRuntime: boolean;
  supabaseServiceRoleConfigured: boolean;
  sessionSecretConfigured: boolean;
}

const ADMIN_TOKEN_STORAGE = 'oh_admin_session_token';

const ICON_CHOICES = [
  'Briefcase',
  'GraduationCap',
  'PiggyBank',
  'BookOpen',
  'BadgeCheck',
  'FileText',
  'Code2',
  'FolderKanban',
  'Handshake',
  'Coins',
  'Lightbulb',
  'Egg',
  'Rocket',
  'HeartHandshake',
  'Mic',
  'CalendarDays',
  'FlaskConical',
  'Sparkles',
];

const PURE_COLOR_PRESETS = [
  {
    name: 'Émeraude Pur & Or',
    primary: '#059669',
    accent: '#F59E0B',
    bg: '#FFFFFF',
    surface: '#F8FAFC',
    text: '#0F172A',
  },
  {
    name: 'Bleu Royal & Ambre',
    primary: '#1D4ED8',
    accent: '#F59E0B',
    bg: '#FFFFFF',
    surface: '#F1F5F9',
    text: '#020617',
  },
  {
    name: 'Noir Absolu & Or Pur',
    primary: '#0F172A',
    accent: '#EAB308',
    bg: '#FFFFFF',
    surface: '#F8FAFC',
    text: '#09090B',
  },
  {
    name: 'Émeraude Profond & Corail',
    primary: '#047857',
    accent: '#F97316',
    bg: '#FFFFFF',
    surface: '#F0FDF4',
    text: '#064E3B',
  },
];

const BUILTIN_IMAGES = [
  { label: 'Collaboration Pro (Défaut)', url: heroProImg },
  { label: 'Alertes Mobile & Café', url: mobileAlertsImg },
  { label: 'Communauté Tech', url: communityHeroImg },
];

export function AdminDashboard() {
  const { settings: globalSettings, setLocalSettings, refreshSettings } =
    useAppSettings();
  const [overview, setOverview] = useState<Overview | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [opportunities, setOpportunities] = useState<Opportunity[]>([]);
  const [draft, setDraft] = useState<AppSettings>(globalSettings);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState<boolean>(false);
  const [adminToken, setAdminToken] = useState<string>(
    () => sessionStorage.getItem(ADMIN_TOKEN_STORAGE) ?? '',
  );
  const [providerStatus, setProviderStatus] =
    useState<ProviderRuntimeStatus | null>(null);

  const [tab, setTab] = useState<
    'overview' | 'opportunities' | 'categories' | 'design' | 'controls'
  >('overview');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingOpp, setEditingOpp] = useState<Opportunity | null>(null);
  const [previewIntro, setPreviewIntro] = useState(false);

  // Admin Login Form (strictly empty on load)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Provider secret keys (saved server-side only)
  const [waTokenInput, setWaTokenInput] = useState('');
  const [resendKeyInput, setResendKeyInput] = useState('');
  const [savingProviders, setSavingProviders] = useState(false);

  // OTP Test State
  const [testChannel, setTestChannel] = useState<'whatsapp' | 'email'>(
    'whatsapp',
  );
  const [testTarget, setTestTarget] = useState('');
  const [testingOtp, setTestingOtp] = useState(false);

  const loadProviderStatus = useCallback(
    async (tokenOverride?: string) => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const jwt = sessionData.session?.access_token;
        const headers: Record<string, string> = {};
        if (tokenOverride || adminToken) {
          headers['X-Admin-Token'] = tokenOverride ?? adminToken;
        }
        if (jwt) {
          headers.Authorization = `Bearer ${jwt}`;
        }
        const resp = await fetch('/api/admin/status', { headers });
        if (resp.ok) {
          setProviderStatus((await resp.json()) as ProviderRuntimeStatus);
        }
      } catch {
        // Backend optional in static-only preview
      }
    },
    [adminToken],
  );

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    setError('');

    const { data: sessionData } = await supabase.auth.getSession();
    const sessionEmail = sessionData.session?.user?.email?.toLowerCase() ?? '';

    const { data: rpcAdmin } = await supabase.rpc('is_current_user_admin');
    const hasBackendToken = Boolean(sessionStorage.getItem(ADMIN_TOKEN_STORAGE));
    const authorized =
      Boolean(rpcAdmin) ||
      sessionEmail === AUTHORIZED_ADMIN_EMAIL ||
      hasBackendToken;

    setAdmin(authorized);
    if (!authorized) {
      setLoading(false);
      return;
    }

    const [overviewResult, catsResult, settingsResult, oppsResult] =
      await Promise.all([
        supabase.rpc('get_admin_overview'),
        supabase
          .from('opportunity_categories')
          .select('*')
          .order('sort_order', { ascending: true }),
        supabase.from('app_settings').select('*').limit(1).maybeSingle(),
        supabase
          .from('opportunities')
          .select('*')
          .order('created_at', { ascending: false }),
      ]);

    if (overviewResult.data) {
      setOverview(overviewResult.data as Overview);
    }
    if (catsResult.data) {
      setCategories(catsResult.data as Category[]);
    }
    if (settingsResult.data) {
      const row = settingsResult.data as AppSettings & { id?: string };
      setSettingsId(row.id ?? null);
      const merged = { ...DEFAULT_APP_SETTINGS, ...row };
      setDraft(merged);
      setLocalSettings(merged);
    }
    if (oppsResult.data) {
      setOpportunities(oppsResult.data as Opportunity[]);
    }

    void loadProviderStatus();
    setLoading(false);
  }, [loadProviderStatus, setLocalSettings]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    const normalizedEmail = loginEmail.trim().toLowerCase();
    if (normalizedEmail !== AUTHORIZED_ADMIN_EMAIL) {
      setLoginError('Accès refusé. Identifiants administrateur invalides.');
      return;
    }
    setLoginLoading(true);

    let backendOk = false;
    let issuedToken = '';
    try {
      const resp = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          password: loginPassword,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as {
        authorized?: boolean;
        token?: string;
        error?: string;
      };
      if (resp.status === 401) {
        setLoginError(data.error || 'Email ou mot de passe administrateur incorrect.');
        setLoginLoading(false);
        return;
      }
      if (resp.ok && data.authorized && data.token) {
        backendOk = true;
        issuedToken = data.token;
        sessionStorage.setItem(ADMIN_TOKEN_STORAGE, data.token);
        setAdminToken(data.token);
      }
    } catch {
      // Fall back to Supabase auth if API server is unreachable
    }

    const { error: sbErr } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password: loginPassword,
    });

    if (sbErr && !backendOk) {
      setLoginError(
        'Identifiants invalides ou compte administrateur non confirmé dans Supabase.',
      );
      setLoginLoading(false);
      return;
    }

    setLoginLoading(false);
    await loadAdminData();
    if (issuedToken) {
      void loadProviderStatus(issuedToken);
    }
  };

  const signOut = async () => {
    sessionStorage.removeItem(ADMIN_TOKEN_STORAGE);
    setAdminToken('');
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const saveSettings = async () => {
    setSaving(true);
    setError('');
    setNotice('');
    const payload = { ...draft };
    delete payload.id;
    delete payload.created_at;
    payload.updated_at = new Date().toISOString();

    const result = settingsId
      ? await supabase.from('app_settings').update(payload).eq('id', settingsId)
      : await supabase.from('app_settings').upsert(payload);

    setLocalSettings(draft);

    if (result.error) {
      setError(
        `Aperçu appliqué localement, mais l’enregistrement Supabase a échoué : ${result.error.message}. Exécutez la dernière migration SQL si de nouvelles colonnes manquent.`,
      );
    } else {
      setNotice('Paramètres de design et contrôles enregistrés avec succès.');
      await refreshSettings();
      await loadAdminData();
    }
    setSaving(false);
  };

  const saveCategory = async (category: Category) => {
    setSaving(true);
    setError('');
    setNotice('');
    const { id, ...payload } = category;
    const result = id
      ? await supabase
          .from('opportunity_categories')
          .update(payload)
          .eq('id', id)
      : await supabase.from('opportunity_categories').insert(payload);

    if (result.error) {
      setError(
        `Impossible d'enregistrer cette catégorie : ${result.error.message}`,
      );
    } else {
      setNotice('Catégorie enregistrée.');
      setEditingCategory(null);
      await loadAdminData();
    }
    setSaving(false);
  };

  const toggleCategory = async (item: Category) => {
    const keyOrId = item.id ? { col: 'id', val: item.id } : { col: 'key', val: item.key };
    const { error: updateError } = await supabase
      .from('opportunity_categories')
      .update({ is_active: !item.is_active })
      .eq(keyOrId.col, keyOrId.val);
    if (updateError) {
      setError("Impossible de modifier le statut de la catégorie.");
    } else {
      setCategories((current) =>
        current.map((c) =>
          c.key === item.key ? { ...c, is_active: !c.is_active } : c,
        ),
      );
    }
  };

  const removeCategory = async (item: Category) => {
    if (!window.confirm(`Supprimer la catégorie « ${item.label} » ?`)) return;
    const keyOrId = item.id ? { col: 'id', val: item.id } : { col: 'key', val: item.key };
    const { error: deleteError } = await supabase
      .from('opportunity_categories')
      .delete()
      .eq(keyOrId.col, keyOrId.val);
    if (deleteError) {
      setError('Suppression impossible. Cette catégorie est peut-être utilisée.');
    } else {
      setCategories((current) => current.filter((c) => c.key !== item.key));
    }
  };

  const saveOpportunity = async (opp: Opportunity) => {
    setSaving(true);
    setError('');
    setNotice('');
    const { id, ...payload } = opp;
    const cleanPayload = {
      ...payload,
      deadline: opp.deadline ? new Date(opp.deadline).toISOString() : null,
      updated_at: new Date().toISOString(),
    };
    const result = id
      ? await supabase.from('opportunities').update(cleanPayload).eq('id', id)
      : await supabase.from('opportunities').insert(cleanPayload);

    if (result.error) {
      setError(
        `Impossible d’enregistrer l’opportunité : ${result.error.message}`,
      );
    } else {
      setNotice('Opportunité publiée et mise à jour.');
      setEditingOpp(null);
      await loadAdminData();
    }
    setSaving(false);
  };

  const deleteOpportunity = async (opp: Opportunity) => {
    if (!opp.id || !window.confirm(`Supprimer « ${opp.title} » ?`)) return;
    const { error: delErr } = await supabase
      .from('opportunities')
      .delete()
      .eq('id', opp.id);
    if (delErr) setError('Suppression impossible.');
    else {
      setOpportunities((cur) => cur.filter((o) => o.id !== opp.id));
      setNotice('Opportunité supprimée.');
    }
  };

  const sendTestOtp = async () => {
    if (!testTarget.trim()) return;
    setTestingOtp(true);
    setError('');
    setNotice('');
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const jwt = sessionData.session?.access_token;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (adminToken) headers['X-Admin-Token'] = adminToken;
      if (jwt) headers.Authorization = `Bearer ${jwt}`;

      const resp = await fetch('/api/admin/test-otp', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          channel: testChannel,
          target: testTarget.trim(),
          whatsapp_phone_number_id: draft.whatsapp_phone_number_id,
          whatsapp_template_name: draft.whatsapp_template_name,
          whatsapp_template_language: draft.whatsapp_template_language,
          resend_from_email: draft.resend_from_email,
        }),
      });
      const body = (await resp.json().catch(() => ({}))) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (resp.ok && body.ok) {
        setNotice(body.message || 'Code de test envoyé avec succès !');
      } else {
        setError(body.error || 'Échec de l’envoi du test.');
      }
    } catch {
      setError('Impossible de joindre le serveur API pour le test.');
    } finally {
      setTestingOtp(false);
    }
  };

  const users = useMemo(
    () =>
      (overview?.users ?? []).filter((u) => {
        const q = search.trim().toLowerCase();
        return (
          !q ||
          `${u.first_name} ${u.last_name} ${u.email} ${u.country} ${u.city}`
            .toLowerCase()
            .includes(q)
        );
      }),
    [overview?.users, search],
  );

  const topCategories = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const u of overview?.users ?? []) {
      for (const c of u.categories ?? []) {
        counts[c] = (counts[c] ?? 0) + 1;
      }
    }
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [overview?.users]);

  const exportUsersCsv = () => {
    const rows = [
      [
        'Prénom',
        'Nom',
        'E-mail',
        'Pays',
        'Ville',
        'WhatsApp',
        'WhatsApp Vérifié',
        'E-mail Actif',
        'Fréquence',
      ],
      ...users.map((u) => [
        u.first_name,
        u.last_name,
        u.email,
        u.country,
        u.city,
        u.whatsapp_number ?? '',
        u.whatsapp_verified ? 'Oui' : 'Non',
        u.email_notifications_enabled ? 'Oui' : 'Non',
        u.frequency ?? '',
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'opportunity-hub-membres.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-white p-6">
        <div className="mx-auto max-w-6xl animate-pulse space-y-6">
          <div className="h-16 rounded-2xl bg-slate-100" />
          <div className="grid gap-4 sm:grid-cols-4">
            <div className="h-32 rounded-2xl bg-slate-100" />
            <div className="h-32 rounded-2xl bg-slate-100" />
            <div className="h-32 rounded-2xl bg-slate-100" />
            <div className="h-32 rounded-2xl bg-slate-100" />
          </div>
          <div className="h-72 rounded-3xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (!admin) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-[#022C22] px-4 py-10">
        <section className="float-card w-full max-w-md border-2 border-emerald-500/20 p-8 shadow-2xl">
          <div className="mb-6 text-center">
            <div className="mb-4 flex justify-center">
              <BrandLogo size={56} />
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
              <ShieldCheck size={13} /> Espace Administrateur Sécurisé
            </span>
            <h1 className="mt-3 text-2xl font-black text-slate-950">
              Console de Contrôle
            </h1>
            <p className="mt-1.5 text-sm font-medium text-slate-600">
              Accès exclusif réservé à l’administrateur principal.
            </p>
          </div>

          <form onSubmit={(e) => void handleAdminLogin(e)} className="space-y-4">
            <div>
              <label className="label-text" htmlFor="admin-email">
                E-mail administrateur
              </label>
              <input
                id="admin-email"
                type="email"
                autoComplete="off"
                placeholder="Adresse e-mail"
                data-testid="input-admin-email"
                className="input-field font-bold"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="label-text" htmlFor="admin-password">
                Mot de passe
              </label>
              <div className="relative">
                <Lock
                  size={15}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="admin-password"
                  type="password"
                  data-testid="input-admin-password"
                  className="input-field pl-10 font-bold"
                  placeholder="••••••••"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  required
                />
              </div>
            </div>

            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-700"
              >
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginLoading}
              data-testid="button-admin-login"
              className="btn-primary w-full py-3.5 text-sm font-extrabold"
            >
              {loginLoading ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <ShieldCheck size={17} />
              )}
              {loginLoading ? 'Vérification…' : 'Accéder au tableau admin'}
            </button>
          </form>

          <button
            type="button"
            onClick={() => (window.location.href = '/')}
            className="btn-ghost mt-3 w-full text-xs"
          >
            Retour à l’accueil public
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#F8FAFC] text-slate-950">
      <IntroMotion
        visible={previewIntro}
        onComplete={() => setPreviewIntro(false)}
      />

      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-3.5 sm:px-7">
          <div className="flex items-center gap-3">
            <BrandLogo size={42} />
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-emerald-700">
                {draft.brand_name} · ADMIN
              </p>
              <p className="text-base font-black text-slate-950 sm:text-lg">
                Tour de Contrôle Globale
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/"
              className="btn-ghost hidden px-3 py-2 text-xs sm:inline-flex"
            >
              <ExternalLink size={14} /> Voir le site
            </a>
            <button
              onClick={() => void loadAdminData()}
              className="btn-ghost hidden px-3 py-2 text-xs sm:inline-flex"
              data-testid="button-admin-refresh"
            >
              Actualiser
            </button>
            <button
              onClick={() => void signOut()}
              className="btn-ghost px-3 py-2 text-xs text-rose-700 hover:bg-rose-50"
              data-testid="button-admin-signout"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">Déconnexion</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-9">
        <div className="mb-7 flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[.18em] text-emerald-700">
              Administration · {AUTHORIZED_ADMIN_EMAIL}
            </p>
            <h1 className="mt-1.5 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
              Contrôle Total de la Plateforme
            </h1>
            <p className="mt-1.5 text-sm font-semibold text-slate-600">
              Design pur, motion d’accueil, catégories, opportunités et activation
              de toutes les fonctionnalités.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-800">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            Session Administrateur Vérifiée
          </span>
        </div>

        <nav
          className="mb-7 flex gap-2 overflow-x-auto border-b border-slate-200"
          aria-label="Sections admin"
        >
          {(
            [
              { id: 'overview', label: 'Membres & Stats', icon: Users },
              {
                id: 'opportunities',
                label: 'Opportunités',
                icon: Flame,
              },
              {
                id: 'categories',
                label: 'Catégories',
                icon: BriefcaseBusiness,
              },
              { id: 'design', label: 'Design & Motion', icon: Palette },
              {
                id: 'controls',
                label: 'Contrôles & OTP',
                icon: Sliders,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              data-testid={`tab-admin-${id}`}
              className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-extrabold transition ${
                tab === id
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon size={16} />
              {label}
            </button>
          ))}
        </nav>

        {error && (
          <div
            role="alert"
            data-testid="status-admin-error"
            className="mb-5 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-800"
          >
            <CircleAlert size={17} />
            <span className="flex-1">{error}</span>
            <button onClick={() => setError('')} aria-label="Fermer">
              <X size={16} />
            </button>
          </div>
        )}
        {notice && (
          <div
            role="status"
            data-testid="status-admin-success"
            className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800"
          >
            <Check size={17} />
            <span className="flex-1">{notice}</span>
            <button onClick={() => setNotice('')} aria-label="Fermer">
              <X size={16} />
            </button>
          </div>
        )}

        {tab === 'overview' && (
          <>
            <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Comptes créés"
                value={overview?.total_users ?? 0}
                detail="Membres inscrits"
                icon={<Users size={18} />}
                accent="green"
              />
              <StatCard
                label="Parcours complétés"
                value={overview?.completed_setups ?? 0}
                detail="Préférences actives"
                icon={<BadgeCheck size={18} />}
                accent="gold"
              />
              <StatCard
                label="WhatsApp vérifié"
                value={overview?.whatsapp_verified ?? 0}
                detail="Canaux confirmés OTP"
                icon={<MessageCircle size={18} />}
                accent="teal"
              />
              <StatCard
                label="E-mail activé"
                value={overview?.email_enabled ?? 0}
                detail="Alertes e-mail actives"
                icon={<Mail size={18} />}
                accent="coral"
              />
            </section>

            {topCategories.length > 0 && (
              <section className="mb-7 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-lg font-black text-slate-950">
                  Catégories les plus demandées
                </h2>
                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {topCategories.map(([key, count]) => {
                    const max = topCategories[0]?.[1] || 1;
                    const pct = Math.round((count / max) * 100);
                    return (
                      <div
                        key={key}
                        className="rounded-xl border border-slate-100 bg-slate-50 p-3.5"
                      >
                        <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
                          <span>
                            {categories.find((c) => c.key === key)?.label ??
                              labelFor(FALLBACK_CATEGORIES, key)}
                          </span>
                          <span className="text-emerald-700">{count} membres</span>
                        </div>
                        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-black text-slate-950">
                    Membres du hub
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-slate-500">
                    {users.length} résultat{users.length !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search
                      size={16}
                      className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                    />
                    <input
                      data-testid="input-admin-user-search"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Nom, e-mail, ville, pays…"
                      className="input-field pl-10"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={exportUsersCsv}
                    className="btn-ghost border border-slate-200 px-3.5 py-2.5 text-xs"
                  >
                    <Download size={14} /> Export CSV
                  </button>
                </div>
              </div>

              {!users.length ? (
                <div className="rounded-2xl border-2 border-dashed border-slate-200 px-5 py-14 text-center">
                  <Users size={26} className="mx-auto text-slate-400" />
                  <p className="mt-3 font-extrabold text-slate-800">
                    {search
                      ? 'Aucun membre trouvé'
                      : 'Aucun membre pour le moment'}
                  </p>
                  <p className="mt-1 text-sm font-medium text-slate-500">
                    {search
                      ? 'Essayez une autre recherche.'
                      : 'Les nouveaux inscrits apparaîtront ici.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {users.map((u) => (
                    <article
                      key={u.id}
                      data-testid={`row-admin-user-${u.id}`}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 transition hover:border-emerald-300"
                    >
                      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
                        <div className="flex gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-xs font-black uppercase text-emerald-800">
                            {`${u.first_name?.[0] ?? '?'}${u.last_name?.[0] ?? ''}`}
                          </div>
                          <div>
                            <p
                              data-testid={`text-admin-user-${u.id}`}
                              className="font-extrabold text-slate-950"
                            >
                              {u.first_name} {u.last_name}{' '}
                              {u.onboarding_completed && (
                                <BadgeCheck
                                  size={15}
                                  className="ml-1 inline text-emerald-600"
                                />
                              )}
                            </p>
                            <p className="text-sm font-semibold text-slate-600">
                              {u.email}
                            </p>
                            <p className="mt-1 text-xs font-medium text-slate-500">
                              {[
                                u.city,
                                u.country,
                                u.education_level,
                                u.field_of_study,
                              ]
                                .filter(Boolean)
                                .join(' · ') || 'Profil à compléter'}
                            </p>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {u.channels?.includes('whatsapp') && (
                            <span
                              className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                                u.whatsapp_verified
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              <MessageCircle size={11} className="mr-1 inline" />
                              {u.whatsapp_verified
                                ? `WhatsApp vérifié (${u.whatsapp_number ?? ''})`
                                : 'WhatsApp à vérifier'}
                            </span>
                          )}
                          {u.email_notifications_enabled && (
                            <span className="rounded-full bg-sky-100 px-2.5 py-1 text-[11px] font-bold text-sky-800">
                              <Mail size={11} className="mr-1 inline" />
                              E-mail actif
                            </span>
                          )}
                          {u.frequency && (
                            <span className="rounded-full bg-slate-200 px-2.5 py-1 text-[11px] font-bold text-slate-700">
                              {labelFor(FREQUENCIES, u.frequency)}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'opportunities' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-black text-slate-950">
                  Opportunités publiées
                </h2>
                <p className="mt-1 text-sm font-medium text-slate-600">
                  Publiez des bourses, emplois, stages et concours visibles dans
                  le tableau de bord des membres.
                </p>
              </div>
              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  setEditingOpp({
                    title: '',
                    organization: '',
                    category_key: categories[0]?.key || 'bourse',
                    domain_key: 'informatique',
                    country: 'International',
                    format: 'online',
                    summary: '',
                    reward_or_funding: '',
                    deadline: '',
                    application_url: '',
                    image_url: '',
                    is_urgent: false,
                    is_featured: false,
                    is_active: true,
                  })
                }
              >
                <Plus size={17} /> Publier une opportunité
              </button>
            </div>

            {opportunities.length === 0 ? (
              <div className="rounded-2xl border-2 border-dashed border-slate-200 py-14 text-center">
                <Flame size={28} className="mx-auto text-slate-400" />
                <p className="mt-3 font-extrabold text-slate-800">
                  Aucune opportunité en base pour le moment
                </p>
                <p className="mt-1 text-sm font-medium text-slate-500">
                  Cliquez sur « Publier une opportunité » ou exécutez la migration
                  SQL des opportunités.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {opportunities.map((opp) => (
                  <article
                    key={opp.id ?? opp.title}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-slate-50/70 p-5"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-800">
                          {opp.category_key}
                        </span>
                        <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                          {opp.country}
                        </span>
                        {opp.is_urgent && (
                          <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-extrabold text-rose-700">
                            URGENT
                          </span>
                        )}
                        {!opp.is_active && (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            Masquée
                          </span>
                        )}
                      </div>
                      <h3 className="mt-2.5 text-base font-black text-slate-950">
                        {opp.title}
                      </h3>
                      <p className="text-xs font-bold text-emerald-700">
                        {opp.organization}
                        {opp.reward_or_funding
                          ? ` · ${opp.reward_or_funding}`
                          : ''}
                      </p>
                      <p className="mt-2 line-clamp-2 text-xs font-medium text-slate-600">
                        {opp.summary}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-end gap-2 border-t border-slate-200 pt-3">
                      <button
                        type="button"
                        onClick={() => setEditingOpp({ ...opp })}
                        className="btn-ghost px-3 py-1.5 text-xs"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteOpportunity(opp)}
                        className="btn-ghost px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
                      >
                        <Trash2 size={13} /> Supprimer
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'categories' && (
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-xl font-black text-slate-950">
                  Catégories d’opportunités
                </h2>
                <p className="mt-1 text-sm font-medium text-slate-600">
                  Ajoutez de nouvelles catégories, modifiez leurs icônes et
                  contrôlez leur visibilité.
                </p>
              </div>
              <button
                className="btn-primary"
                onClick={() =>
                  setEditingCategory({
                    key: '',
                    label: '',
                    icon: 'Briefcase',
                    description: '',
                    is_active: true,
                    sort_order: categories.length * 10 + 10,
                  })
                }
                data-testid="button-category-add"
              >
                <Plus size={17} /> Ajouter une catégorie
              </button>
            </div>
            {categories.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-slate-200 py-12 text-center">
                <BookOpen className="mx-auto text-slate-400" />
                <p className="mt-3 font-extrabold text-slate-800">
                  Aucune catégorie chargée
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {categories.map((c) => (
                  <div
                    key={c.id ?? c.key}
                    data-testid={`row-category-${c.key}`}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                        <GraduationCap size={19} />
                      </div>
                      <div>
                        <p className="font-extrabold text-slate-950">
                          {c.label}
                          <span className="ml-2 font-mono text-xs font-semibold text-slate-400">
                            {c.key}
                          </span>
                        </p>
                        <p className="text-xs font-medium text-slate-500">
                          {c.description || 'Aucune description'} · icône{' '}
                          {c.icon} · ordre {c.sort_order}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                          c.is_active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {c.is_active ? 'Active' : 'Masquée'}
                      </span>
                      <button
                        onClick={() => void toggleCategory(c)}
                        className="btn-ghost px-3 py-2 text-xs"
                        data-testid={`button-category-toggle-${c.key}`}
                      >
                        {c.is_active ? 'Désactiver' : 'Activer'}
                      </button>
                      <button
                        onClick={() => setEditingCategory({ ...c })}
                        className="btn-ghost px-3 py-2 text-xs"
                        data-testid={`button-category-edit-${c.key}`}
                      >
                        Modifier
                      </button>
                      <button
                        onClick={() => void removeCategory(c)}
                        className="btn-ghost px-3 py-2 text-xs text-rose-700 hover:bg-rose-50"
                        data-testid={`button-category-delete-${c.key}`}
                      >
                        Supprimer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'design' && (
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-xl font-black text-slate-950">
                    Identité, Images & Motion Design
                  </h2>
                  <p className="mt-1 text-sm font-medium text-slate-600">
                    Contrôlez l’apparence complète du site, le logo, les slogans
                    et l’animation d’ouverture.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setLocalSettings(draft);
                    setPreviewIntro(true);
                  }}
                  className="btn-ghost border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-extrabold text-emerald-800"
                >
                  <Play size={14} /> Tester le Motion Design
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <TextField
                  label="Nom de marque"
                  value={draft.brand_name}
                  onChange={(v) => setDraft({ ...draft, brand_name: v })}
                />
                <TextField
                  label="Slogan (affiché dans le Motion Design & Accueil)"
                  value={draft.slogan}
                  onChange={(v) => setDraft({ ...draft, slogan: v })}
                />
                <TextField
                  label="Badge d’accueil"
                  value={draft.hero_badge_text}
                  onChange={(v) => setDraft({ ...draft, hero_badge_text: v })}
                />
                <TextField
                  label="Titre principal d’accueil"
                  value={draft.landing_title}
                  onChange={(v) => setDraft({ ...draft, landing_title: v })}
                />
                <div className="md:col-span-2">
                  <TextField
                    label="Description d’accueil"
                    value={draft.landing_description}
                    onChange={(v) =>
                      setDraft({ ...draft, landing_description: v })
                    }
                  />
                </div>
                <TextField
                  label="URL du logo personnalisé (optionnel)"
                  placeholder="https://… (laisser vide pour le logo vectoriel animé)"
                  value={draft.logo_url}
                  onChange={(v) => setDraft({ ...draft, logo_url: v })}
                />
                <div>
                  <TextField
                    label="URL de l’image principale d’accueil"
                    placeholder="https://… ou choisissez un visuel pro ci-dessous"
                    value={draft.hero_image_url}
                    onChange={(v) => setDraft({ ...draft, hero_image_url: v })}
                  />
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {BUILTIN_IMAGES.map((img) => (
                      <button
                        key={img.label}
                        type="button"
                        onClick={() =>
                          setDraft({ ...draft, hero_image_url: img.url })
                        }
                        className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-bold text-slate-700 hover:border-emerald-400"
                      >
                        {img.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">
                Palette de Couleurs Pures & Typographie
              </h2>
              <p className="mt-1 text-sm font-medium text-slate-600">
                Appliquez un thème pur instantanément ou personnalisez chaque
                couleur.
              </p>

              <div className="mt-4 flex flex-wrap gap-2">
                {PURE_COLOR_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        primary_color: p.primary,
                        accent_color: p.accent,
                        background_color: p.bg,
                        surface_color: p.surface,
                        text_color: p.text,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-full border-2 border-slate-200 bg-white px-3.5 py-2 text-xs font-extrabold text-slate-800 transition hover:border-emerald-500"
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: p.primary }}
                    />
                    <span
                      className="h-3.5 w-3.5 rounded-full"
                      style={{ backgroundColor: p.accent }}
                    />
                    {p.name}
                  </button>
                ))}
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <ColorPicker
                  label="Couleur principale"
                  value={draft.primary_color}
                  onChange={(v) => setDraft({ ...draft, primary_color: v })}
                />
                <ColorPicker
                  label="Couleur d’accent"
                  value={draft.accent_color}
                  onChange={(v) => setDraft({ ...draft, accent_color: v })}
                />
                <ColorPicker
                  label="Fond pur"
                  value={draft.background_color}
                  onChange={(v) => setDraft({ ...draft, background_color: v })}
                />
                <ColorPicker
                  label="Surface cartes"
                  value={draft.surface_color}
                  onChange={(v) => setDraft({ ...draft, surface_color: v })}
                />
                <ColorPicker
                  label="Texte principal"
                  value={draft.text_color}
                  onChange={(v) => setDraft({ ...draft, text_color: v })}
                />
              </div>

              <div className="mt-6 grid gap-4 md:grid-cols-4">
                <label className="block">
                  <span className="label-text">Police d’écriture</span>
                  <select
                    className="input-field font-bold"
                    value={draft.font_family}
                    onChange={(e) =>
                      setDraft({ ...draft, font_family: e.target.value })
                    }
                  >
                    <option value="Manrope">Manrope (Pro Gras)</option>
                    <option value="Plus Jakarta Sans">
                      Plus Jakarta Sans
                    </option>
                    <option value="Outfit">Outfit (Moderne)</option>
                    <option value="Inter">Inter (Classique)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="label-text">Arrondi du design</span>
                  <select
                    className="input-field font-bold"
                    value={draft.border_radius}
                    onChange={(e) =>
                      setDraft({ ...draft, border_radius: e.target.value })
                    }
                  >
                    <option value="sharp">Structuré (Sharp)</option>
                    <option value="rounded">Équilibré (Rounded)</option>
                    <option value="pill">Doux (Pill)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="label-text">Durée Motion Intro (ms)</span>
                  <input
                    type="number"
                    min={1500}
                    max={6000}
                    step={200}
                    className="input-field font-bold"
                    value={draft.intro_duration_ms}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        intro_duration_ms: Number(e.target.value),
                      })
                    }
                  />
                </label>

                <div className="flex items-end">
                  <button
                    type="button"
                    onClick={() => setLocalSettings(draft)}
                    className="btn-ghost w-full border border-slate-200"
                  >
                    <Eye size={15} /> Prévisualiser en direct
                  </button>
                </div>
              </div>

              <div className="mt-5 grid gap-3 md:grid-cols-2">
                <FeatureSwitch
                  label="Titres en gras extra-fort (Bold Pro)"
                  desc="Renforce l’impact visuel de tous les titres de la plateforme."
                  checked={draft.bold_headings}
                  onChange={(v) => setDraft({ ...draft, bold_headings: v })}
                />
                <FeatureSwitch
                  label="Motion Design d’accueil à l’ouverture"
                  desc="Animation logo + slogan à l’entrée des visiteurs sur le site."
                  checked={draft.intro_motion_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, intro_motion_enabled: v })
                  }
                />
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => void saveSettings()}
                  disabled={saving}
                  className="btn-primary"
                  data-testid="button-settings-save"
                >
                  {saving ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Check size={16} />
                  )}
                  {saving ? 'Enregistrement…' : 'Enregistrer le design'}
                </button>
              </div>
            </div>
          </section>
        )}

        {tab === 'controls' && (
          <section className="space-y-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">
                Contrôles de Toutes les Fonctionnalités
              </h2>
              <p className="mt-1 text-sm font-medium text-slate-600">
                Activez ou désactivez chaque module du site en un clic.
              </p>

              <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <FeatureSwitch
                  label="Vérification OTP WhatsApp"
                  desc="Envoi automatique d’un code WhatsApp après validation du numéro."
                  checked={draft.whatsapp_otp_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, whatsapp_otp_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Vérification OTP E-mail"
                  desc="Envoi automatique d’un code par e-mail après validation."
                  checked={draft.email_otp_enabled}
                  onChange={(v) => setDraft({ ...draft, email_otp_enabled: v })}
                />
                <FeatureSwitch
                  label="Canal WhatsApp actif"
                  desc="Afficher l’option WhatsApp aux utilisateurs."
                  checked={draft.whatsapp_channel_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, whatsapp_channel_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Canal E-mail actif"
                  desc="Afficher l’option E-mail dans les canaux de réception."
                  checked={draft.email_channel_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, email_channel_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Alertes prioritaires urgentes"
                  desc="Autoriser les alertes de fermeture imminente."
                  checked={draft.urgent_alerts_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, urgent_alerts_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Inscriptions ouvertes"
                  desc="Autoriser la création de nouveaux comptes membres."
                  checked={draft.registration_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, registration_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Suggestions IA de catégories"
                  desc="Recommandations automatiques selon le domaine d’études."
                  checked={draft.ai_suggestions_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, ai_suggestions_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Flux d’opportunités membre"
                  desc="Afficher le fil d’opportunités matchées dans le Dashboard."
                  checked={draft.opportunities_feed_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, opportunities_feed_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Favoris & suivi candidatures"
                  desc="Permettre aux membres de sauvegarder et suivre leurs offres."
                  checked={draft.saved_opportunities_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, saved_opportunities_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Édition du profil membre"
                  desc="Permettre la mise à jour du profil personnel."
                  checked={draft.profile_editing_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, profile_editing_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Export des préférences"
                  desc="Permettre le téléchargement de la fiche préférences."
                  checked={draft.export_preferences_enabled}
                  onChange={(v) =>
                    setDraft({ ...draft, export_preferences_enabled: v })
                  }
                />
                <FeatureSwitch
                  label="Mode Maintenance"
                  desc="Bloquer temporairement l’accès public (sauf Admin)."
                  checked={draft.maintenance_mode}
                  onChange={(v) => setDraft({ ...draft, maintenance_mode: v })}
                />
              </div>

              {draft.maintenance_mode && (
                <div className="mt-4">
                  <TextField
                    label="Message affiché pendant la maintenance"
                    value={draft.maintenance_message}
                    onChange={(v) =>
                      setDraft({ ...draft, maintenance_message: v })
                    }
                  />
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-black text-slate-950">
                Configuration Fournisseurs WhatsApp & E-mail OTP
              </h2>
              <p className="mt-1 text-sm font-medium text-slate-600">
                Paramétrez les identifiants Meta WhatsApp Cloud API et Resend.
              </p>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <TextField
                  label="WhatsApp · Phone Number ID"
                  placeholder="ex. 123456789012345"
                  value={draft.whatsapp_phone_number_id}
                  onChange={(v) =>
                    setDraft({ ...draft, whatsapp_phone_number_id: v })
                  }
                />
                <TextField
                  label="WhatsApp · Nom du modèle approuvé (ou __text__)"
                  placeholder="ex. opportunity_otp ou __text__"
                  value={draft.whatsapp_template_name}
                  onChange={(v) =>
                    setDraft({ ...draft, whatsapp_template_name: v })
                  }
                />
                <TextField
                  label="WhatsApp · Langue du modèle"
                  placeholder="fr"
                  value={draft.whatsapp_template_language}
                  onChange={(v) =>
                    setDraft({ ...draft, whatsapp_template_language: v })
                  }
                />
                <TextField
                  label="E-mail expéditeur Resend"
                  placeholder="Opportunity Hub <bonjour@exemple.com>"
                  value={draft.resend_from_email}
                  onChange={(v) => setDraft({ ...draft, resend_from_email: v })}
                />
              </div>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block">
                  <span className="label-text">
                    Meta WhatsApp Access Token (serveur)
                  </span>
                  <input
                    type="password"
                    autoComplete="off"
                    className="input-field"
                    placeholder="EAA... (laisser vide pour conserver)"
                    value={waTokenInput}
                    onChange={(e) => setWaTokenInput(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="label-text">Resend API Key (serveur)</span>
                  <input
                    type="password"
                    autoComplete="off"
                    className="input-field"
                    placeholder="re_... (laisser vide pour conserver)"
                    value={resendKeyInput}
                    onChange={(e) => setResendKeyInput(e.target.value)}
                  />
                </label>
              </div>

              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  disabled={savingProviders || (!waTokenInput.trim() && !resendKeyInput.trim())}
                  onClick={async () => {
                    setSavingProviders(true);
                    setError('');
                    setNotice('');
                    try {
                      const headers: Record<string, string> = {
                        'Content-Type': 'application/json',
                      };
                      if (adminToken) headers['X-Admin-Token'] = adminToken;
                      const resp = await fetch('/api/admin/providers-config', {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                          whatsappAccessToken: waTokenInput || undefined,
                          whatsappPhoneNumberId: draft.whatsapp_phone_number_id,
                          whatsappTemplateName: draft.whatsapp_template_name,
                          whatsappTemplateLanguage: draft.whatsapp_template_language,
                          resendApiKey: resendKeyInput || undefined,
                          resendFromEmail: draft.resend_from_email,
                        }),
                      });
                      if (resp.ok) {
                        setWaTokenInput('');
                        setResendKeyInput('');
                        setNotice('Clés API enregistrées côté serveur.');
                        void loadProviderStatus();
                      } else {
                        setError("Impossible d'enregistrer les clés API.");
                      }
                    } catch {
                      setError('Erreur réseau.');
                    } finally {
                      setSavingProviders(false);
                    }
                  }}
                  className="btn-ghost border border-slate-200 px-4 py-2 text-xs"
                >
                  {savingProviders ? 'Enregistrement…' : 'Enregistrer les clés API'}
                </button>
              </div>

              {providerStatus && (
                <div className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-3">
                  <StatusPill
                    label="Token WhatsApp Cloud API"
                    ok={
                      providerStatus.whatsappTokenConfigured ||
                      providerStatus.replitConnectorRuntime
                    }
                  />
                  <StatusPill
                    label="Clé API Resend"
                    ok={
                      providerStatus.resendKeyConfigured ||
                      providerStatus.replitConnectorRuntime
                    }
                  />
                  <StatusPill
                    label="Secret Signature OTP"
                    ok={providerStatus.sessionSecretConfigured}
                  />
                </div>
              )}

              <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                  Tester l’envoi OTP en direct
                </p>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <select
                    className="input-field font-bold sm:w-40"
                    value={testChannel}
                    onChange={(e) =>
                      setTestChannel(e.target.value as 'whatsapp' | 'email')
                    }
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="email">E-mail</option>
                  </select>
                  <input
                    className="input-field flex-1"
                    placeholder={
                      testChannel === 'whatsapp'
                        ? '+228 90 00 00 00'
                        : 'test@exemple.com'
                    }
                    value={testTarget}
                    onChange={(e) => setTestTarget(e.target.value)}
                  />
                  <button
                    type="button"
                    disabled={testingOtp || !testTarget.trim()}
                    onClick={() => void sendTestOtp()}
                    className="btn-primary px-4 py-2.5 text-xs"
                  >
                    {testingOtp ? (
                      <LoaderCircle size={14} className="animate-spin" />
                    ) : (
                      <Send size={14} />
                    )}
                    Envoyer un test
                  </button>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => void saveSettings()}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Check size={16} />
                  )}
                  {saving
                    ? 'Enregistrement…'
                    : 'Enregistrer tous les contrôles'}
                </button>
              </div>
            </div>
          </section>
        )}
      </main>

      {editingCategory && (
        <CategoryDialog
          category={editingCategory}
          saving={saving}
          onClose={() => setEditingCategory(null)}
          onSave={(c) => void saveCategory(c)}
        />
      )}

      {editingOpp && (
        <OpportunityDialog
          opportunity={editingOpp}
          categories={categories}
          saving={saving}
          onClose={() => setEditingOpp(null)}
          onSave={(o) => void saveOpportunity(o)}
        />
      )}
    </div>
  );
}

function TextField({
  label,
  value,
  placeholder = '',
  onChange,
}: {
  label: string;
  value: string;
  placeholder?: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="label-text">{label}</span>
      <input
        className="input-field"
        value={value ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function ColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="label-text">{label}</span>
      <div className="flex gap-2">
        <input
          type="color"
          value={value || '#059669'}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-12 cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
        />
        <input
          className="input-field font-mono text-xs font-bold"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    </label>
  );
}

function FeatureSwitch({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border-2 border-slate-200 bg-slate-50/60 p-4 transition hover:border-emerald-300">
      <span>
        <span className="block text-sm font-extrabold text-slate-950">
          {label}
        </span>
        <span className="mt-1 block text-xs font-medium leading-4 text-slate-600">
          {desc}
        </span>
      </span>
      <input
        type="checkbox"
        className="peer sr-only"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden
        className="relative h-6 w-11 shrink-0 rounded-full bg-slate-300 transition peer-checked:bg-emerald-600 after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
      />
    </label>
  );
}

function StatusPill({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-white px-3 py-2 shadow-2xs">
      <span className="font-bold text-slate-700">{label}</span>
      <span
        className={`rounded-full px-2 py-0.5 text-[11px] font-extrabold ${
          ok ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
        }`}
      >
        {ok ? 'Prêt' : 'À définir (env)'}
      </span>
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon,
  accent,
}: {
  label: string;
  value: number;
  detail: string;
  icon: ReactNode;
  accent: string;
}) {
  const shades: Record<string, string> = {
    green: 'bg-emerald-100 text-emerald-700',
    gold: 'bg-amber-100 text-amber-700',
    teal: 'bg-teal-100 text-teal-700',
    coral: 'bg-sky-100 text-sky-700',
  };
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div
        className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${shades[accent]}`}
      >
        {icon}
      </div>
      <p className="text-3xl font-black tabular-nums text-slate-950">
        {value.toLocaleString('fr-FR')}
      </p>
      <p className="mt-1 text-sm font-extrabold text-slate-900">{label}</p>
      <p className="mt-0.5 text-xs font-medium text-slate-500">{detail}</p>
    </article>
  );
}

function CategoryDialog({
  category,
  saving,
  onClose,
  onSave,
}: {
  category: Category;
  saving: boolean;
  onClose: () => void;
  onSave: (v: Category) => void;
}) {
  const [draft, setDraft] = useState(category);
  const set = (key: keyof Category, value: string | number | boolean) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className="my-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">
              Catalogue
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-950">
              {draft.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <div className="space-y-4">
          <label className="block">
            <span className="label-text">Clé unique</span>
            <input
              data-testid="input-category-key"
              className="input-field font-mono"
              value={draft.key}
              disabled={Boolean(draft.id)}
              onChange={(e) =>
                set(
                  'key',
                  e.target.value.toLowerCase().trim().replace(/\s+/g, '_'),
                )
              }
              placeholder="ex. bourse_ia"
            />
          </label>
          <label className="block">
            <span className="label-text">Nom affiché</span>
            <input
              data-testid="input-category-label"
              className="input-field"
              value={draft.label}
              onChange={(e) => set('label', e.target.value)}
              placeholder="Bourses d’études"
            />
          </label>
          <label className="block">
            <span className="label-text">Description</span>
            <textarea
              data-testid="input-category-description"
              className="input-field min-h-20 resize-y"
              value={draft.description}
              onChange={(e) => set('description', e.target.value)}
              placeholder="Décrivez cette catégorie."
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label-text">Icône</span>
              <select
                data-testid="select-category-icon"
                className="input-field"
                value={draft.icon}
                onChange={(e) => set('icon', e.target.value)}
              >
                {ICON_CHOICES.map((icon) => (
                  <option key={icon}>{icon}</option>
                ))}
              </select>
            </label>
            <label>
              <span className="label-text">Ordre d’affichage</span>
              <input
                data-testid="input-category-order"
                type="number"
                className="input-field"
                value={draft.sort_order}
                onChange={(e) => set('sort_order', Number(e.target.value))}
              />
            </label>
          </div>
          <label className="flex items-center gap-3 rounded-xl bg-slate-100 p-3 text-sm font-bold text-slate-900">
            <input
              data-testid="toggle-category-active"
              type="checkbox"
              checked={draft.is_active}
              onChange={(e) => set('is_active', e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Visible dans les préférences
          </label>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button
            data-testid="button-category-save"
            disabled={saving || !draft.key || !draft.label}
            className="btn-primary"
            onClick={() => onSave(draft)}
          >
            {saving ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Check size={16} />
            )}
            Enregistrer
          </button>
        </div>
      </section>
    </div>
  );
}

function OpportunityDialog({
  opportunity,
  categories,
  saving,
  onClose,
  onSave,
}: {
  opportunity: Opportunity;
  categories: Category[];
  saving: boolean;
  onClose: () => void;
  onSave: (v: Opportunity) => void;
}) {
  const [draft, setDraft] = useState<Opportunity>({
    ...opportunity,
    deadline: opportunity.deadline
      ? opportunity.deadline.slice(0, 10)
      : '',
  });
  const set = <K extends keyof Opportunity>(key: K, value: Opportunity[K]) =>
    setDraft((c) => ({ ...c, [key]: value }));
  const catOptions = categories.length ? categories : FALLBACK_CATEGORIES;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        className="my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
      >
        <div className="mb-5 flex items-start justify-between">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">
              Opportunité
            </p>
            <h2 className="mt-1 text-xl font-black text-slate-950">
              {draft.id ? 'Modifier l’opportunité' : 'Nouvelle opportunité'}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="label-text">Titre de l’opportunité</span>
            <input
              className="input-field"
              value={draft.title}
              onChange={(e) => set('title', e.target.value)}
              placeholder="Ex. Bourse d’Excellence IA 2027"
            />
          </label>
          <label className="block">
            <span className="label-text">Organisation</span>
            <input
              className="input-field"
              value={draft.organization}
              onChange={(e) => set('organization', e.target.value)}
              placeholder="Fondation Horizon"
            />
          </label>
          <label className="block">
            <span className="label-text">Avantage / Financement</span>
            <input
              className="input-field"
              value={draft.reward_or_funding}
              onChange={(e) => set('reward_or_funding', e.target.value)}
              placeholder="100% financée · 1 200 €/mois"
            />
          </label>
          <label className="block">
            <span className="label-text">Catégorie</span>
            <select
              className="input-field"
              value={draft.category_key}
              onChange={(e) => set('category_key', e.target.value)}
            >
              {catOptions.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label-text">Domaine</span>
            <select
              className="input-field"
              value={draft.domain_key}
              onChange={(e) => set('domain_key', e.target.value)}
            >
              {DOMAINS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="label-text">Pays / Zone</span>
            <input
              className="input-field"
              value={draft.country}
              onChange={(e) => set('country', e.target.value)}
              placeholder="Togo, Afrique, International…"
            />
          </label>
          <label className="block">
            <span className="label-text">Format</span>
            <select
              className="input-field"
              value={draft.format}
              onChange={(e) =>
                set('format', e.target.value as Opportunity['format'])
              }
            >
              <option value="online">En ligne</option>
              <option value="in_person">En présentiel</option>
              <option value="hybrid">Hybride</option>
            </select>
          </label>
          <label className="block">
            <span className="label-text">Date limite</span>
            <input
              type="date"
              className="input-field"
              value={draft.deadline}
              onChange={(e) => set('deadline', e.target.value)}
            />
          </label>
          <label className="block">
            <span className="label-text">Lien officiel de candidature</span>
            <input
              className="input-field"
              value={draft.application_url}
              onChange={(e) => set('application_url', e.target.value)}
              placeholder="https://…"
            />
          </label>
          <label className="block sm:col-span-2">
            <span className="label-text">Résumé</span>
            <textarea
              className="input-field min-h-20"
              value={draft.summary}
              onChange={(e) => set('summary', e.target.value)}
              placeholder="Critères d’éligibilité et points clés…"
            />
          </label>
          <div className="flex flex-wrap gap-4 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={draft.is_urgent}
                onChange={(e) => set('is_urgent', e.target.checked)}
                className="h-4 w-4 accent-rose-600"
              />
              Urgent
            </label>
            <label className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={draft.is_featured}
                onChange={(e) => set('is_featured', e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
              À la une
            </label>
            <label className="flex items-center gap-2 text-sm font-bold text-slate-800">
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(e) => set('is_active', e.target.checked)}
                className="h-4 w-4 accent-emerald-600"
              />
              Publiée
            </label>
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Annuler
          </button>
          <button
            disabled={saving || !draft.title.trim()}
            className="btn-primary"
            onClick={() => onSave(draft)}
          >
            {saving ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Check size={16} />
            )}
            Enregistrer
          </button>
        </div>
      </section>
    </div>
  );
}

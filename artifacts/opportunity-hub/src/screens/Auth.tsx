import { useState } from 'react';
import {
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  MapPin,
  ShieldAlert,
  User,
} from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { supabase } from '@/lib/supabase';
import { COUNTRIES, DOMAINS } from '@/lib/onboarding';
import { useAppSettings } from '@/lib/settings';

const EDUCATION_LEVELS = [
  'Sans niveau particulier',
  'Brevet / BEPC',
  'Baccalauréat',
  'Licence (Bac+3)',
  'Master (Bac+5)',
  'Doctorat',
  'Formation professionnelle',
];

export function SignUpScreen({ onDone }: { onDone: (email: string) => void }) {
  const { settings } = useAppSettings();
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
    country: 'Togo',
    region: '',
    city: '',
    neighborhood: '',
    educationLevel: EDUCATION_LEVELS[0],
    fieldOfStudy: DOMAINS[0].label as string,
    customFieldOfStudy: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  if (!settings.registration_enabled) {
    return (
      <div className="animate-rise float-card w-full max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
          <ShieldAlert size={28} />
        </div>
        <h1 className="text-2xl font-black text-slate-950">
          Inscriptions temporairement suspendues
        </h1>
        <p className="mt-3 text-sm font-medium text-slate-600">
          La création de nouveaux comptes est actuellement désactivée par
          l’administrateur. Si vous avez déjà un compte, connectez-vous ci-dessous.
        </p>
      </div>
    );
  }

  const set = (key: keyof typeof form, value: string) =>
    setForm((f) => ({ ...f, [key]: value }));

  const validate = () => {
    const errors: Record<string, string> = {};
    if (!form.firstName.trim()) errors.firstName = 'Prénom requis';
    if (!form.lastName.trim()) errors.lastName = 'Nom requis';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      errors.email = 'E-mail invalide';
    if (form.password.length < 8) errors.password = '8 caractères minimum';
    if (form.password !== form.confirmPassword)
      errors.confirmPassword = 'Les mots de passe ne correspondent pas';
    if (!form.country) errors.country = 'Pays requis';
    if (!form.city.trim()) errors.city = 'Ville ou commune requise';
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validate()) return;
    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email.trim(),
      password: form.password,
    });
    if (signUpError) {
      setError(
        signUpError.message === 'User already registered'
          ? 'Un compte existe déjà avec cette adresse e-mail.'
          : 'Inscription impossible pour le moment. Vérifiez vos informations et réessayez.',
      );
      setLoading(false);
      return;
    }
    if (data.user) {
      await supabase.from('profiles').upsert({
        id: data.user.id,
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        email: form.email.trim(),
        country: form.country,
        region: form.region.trim(),
        city: form.city.trim(),
        neighborhood: form.neighborhood.trim(),
        education_level: form.educationLevel,
        field_of_study:
          form.fieldOfStudy === 'Autres'
            ? form.customFieldOfStudy.trim() || 'Autres'
            : form.fieldOfStudy.trim(),
      });
    }
    setLoading(false);
    onDone(form.email.trim());
  };

  const err = (key: string) =>
    fieldErrors[key] ? (
      <p className="mt-1 text-xs font-bold text-rose-600">{fieldErrors[key]}</p>
    ) : null;

  return (
    <div className="animate-rise float-card w-full max-w-2xl p-6 sm:p-10">
      <div className="mb-7 text-center">
        <div className="mb-4 flex justify-center">
          <BrandLogo size={54} />
        </div>
        <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">
          Rejoignez {settings.brand_name}
        </h1>
        <p className="mt-2 text-sm font-semibold text-slate-600">
          Créez votre profil pour recevoir uniquement les opportunités adaptées à
          votre parcours.
        </p>
      </div>

      <form onSubmit={(e) => void submit(e)} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text" htmlFor="firstName">
              Prénom
            </label>
            <div className="relative">
              <User
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="firstName"
                className="input-field pl-10"
                placeholder="Awa"
                value={form.firstName}
                onChange={(e) => set('firstName', e.target.value)}
              />
            </div>
            {err('firstName')}
          </div>
          <div>
            <label className="label-text" htmlFor="lastName">
              Nom
            </label>
            <input
              id="lastName"
              className="input-field"
              placeholder="Koffi"
              value={form.lastName}
              onChange={(e) => set('lastName', e.target.value)}
            />
            {err('lastName')}
          </div>
        </div>

        <div>
          <label className="label-text" htmlFor="email">
            Adresse e-mail
          </label>
          <div className="relative">
            <Mail
              size={15}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              id="email"
              data-testid="input-signup-email"
              type="email"
              className="input-field pl-10"
              placeholder="vous@exemple.com"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
            />
          </div>
          {err('email')}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text" htmlFor="password">
              Mot de passe
            </label>
            <div className="relative">
              <Lock
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                className="input-field pl-10 pr-10"
                placeholder="8 caractères minimum"
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
              />
              <button
                type="button"
                aria-label="Afficher ou masquer le mot de passe"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {err('password')}
          </div>
          <div>
            <label className="label-text" htmlFor="confirmPassword">
              Confirmer le mot de passe
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              className="input-field"
              value={form.confirmPassword}
              onChange={(e) => set('confirmPassword', e.target.value)}
            />
            {err('confirmPassword')}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="label-text" htmlFor="country">
              Pays
            </label>
            <select
              id="country"
              className="input-field"
              value={form.country}
              onChange={(e) => set('country', e.target.value)}
            >
              {COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text" htmlFor="region">
              Région
            </label>
            <input
              id="region"
              className="input-field"
              placeholder="Maritime"
              value={form.region}
              onChange={(e) => set('region', e.target.value)}
            />
          </div>
          <div>
            <label className="label-text" htmlFor="city">
              Ville ou commune
            </label>
            <input
              id="city"
              className="input-field"
              placeholder="Lomé"
              value={form.city}
              onChange={(e) => set('city', e.target.value)}
            />
            {err('city')}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label-text" htmlFor="neighborhood">
              Quartier
            </label>
            <div className="relative">
              <MapPin
                size={15}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                id="neighborhood"
                className="input-field pl-10"
                placeholder="Bè-Kpota"
                value={form.neighborhood}
                onChange={(e) => set('neighborhood', e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="label-text" htmlFor="field">
              Domaine d’études ou d’activité
            </label>
            <select
              id="field"
              className="input-field"
              value={form.fieldOfStudy}
              onChange={(e) => set('fieldOfStudy', e.target.value)}
            >
              {DOMAINS.map((d) => (
                <option key={d.key} value={d.label}>
                  {d.label}
                </option>
              ))}
            </select>
            {form.fieldOfStudy === 'Autres' && (
              <input
                type="text"
                className="input-field mt-2"
                placeholder="Précisez votre domaine…"
                value={form.customFieldOfStudy}
                onChange={(e) => set('customFieldOfStudy', e.target.value)}
              />
            )}
          </div>
        </div>

        <div>
          <label className="label-text" htmlFor="education">
            Niveau d’études
          </label>
          <select
            id="education"
            className="input-field"
            value={form.educationLevel}
            onChange={(e) => set('educationLevel', e.target.value)}
          >
            {EDUCATION_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <div className="animate-fade-in rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          data-testid="button-signup-submit"
          className="btn-primary w-full py-3.5 text-base font-extrabold"
          disabled={loading}
        >
          {loading ? <Loader2 size={18} className="animate-spin" /> : null}
          {loading ? 'Création du compte...' : 'Créer mon compte'}
        </button>
      </form>
    </div>
  );
}

export function SignInScreen({ onDone }: { onDone: () => void }) {
  const { settings } = useAppSettings();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetMode, setResetMode] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setLoading(false);
    if (signInError) {
      setError(
        'Connexion impossible. Vérifiez votre e-mail et votre mot de passe.',
      );
      return;
    }
    onDone();
  };

  const sendReset = async () => {
    setError(null);
    if (!email.trim()) {
      setError(
        'Saisissez votre adresse e-mail pour recevoir le lien de réinitialisation.',
      );
      return;
    }
    setLoading(true);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(
      email.trim(),
    );
    setLoading(false);
    if (resetError) {
      setError(
        "Le lien n'a pas pu être envoyé. Vérifiez l'adresse et réessayez.",
      );
      return;
    }
    setResetSent(true);
  };

  return (
    <div className="animate-rise float-card w-full max-w-md p-6 sm:p-10">
      <div className="mb-8 text-center">
        <div className="mb-4 flex justify-center">
          <BrandLogo size={54} />
        </div>
        <h1 className="text-2xl font-black text-slate-950">
          {resetMode ? 'Retrouvons votre accès' : `Connexion à ${settings.brand_name}`}
        </h1>
        <p className="mt-2 text-sm font-semibold text-slate-600">
          {resetMode
            ? 'Un lien sécurisé sera envoyé à votre adresse e-mail.'
            : 'Accédez à votre espace personnel et vos opportunités.'}
        </p>
      </div>
      {resetSent ? (
        <div
          role="status"
          data-testid="status-password-reset"
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-4 text-sm font-semibold leading-6 text-emerald-900"
        >
          Si un compte correspond à <strong>{email}</strong>, un lien de
          réinitialisation vient d’être envoyé. Consultez aussi vos courriers
          indésirables.
        </div>
      ) : (
        <form
          onSubmit={
            resetMode
              ? (e) => {
                  e.preventDefault();
                  void sendReset();
                }
              : (e) => void submit(e)
          }
          className="space-y-5"
        >
          <div>
            <label className="label-text" htmlFor="login-email">
              Adresse e-mail
            </label>
            <input
              id="login-email"
              data-testid="input-login-email"
              type="email"
              className="input-field"
              placeholder="vous@exemple.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {!resetMode && (
            <div>
              <label className="label-text" htmlFor="login-password">
                Mot de passe
              </label>
              <input
                id="login-password"
                data-testid="input-login-password"
                type="password"
                className="input-field"
                placeholder="Votre mot de passe"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
              <button
                type="button"
                data-testid="button-forgot-password"
                onClick={() => {
                  setResetMode(true);
                  setError(null);
                }}
                className="mt-2 text-xs font-extrabold text-emerald-700 hover:underline"
              >
                Mot de passe oublié ?
              </button>
            </div>
          )}
          {error && (
            <div className="animate-fade-in rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">
              {error}
            </div>
          )}
          <button
            type="submit"
            data-testid={resetMode ? 'button-send-reset-link' : 'button-login-submit'}
            className="btn-primary w-full py-3.5 text-base font-extrabold"
            disabled={loading}
          >
            {loading ? <Loader2 size={18} className="animate-spin" /> : null}
            {loading
              ? resetMode
                ? 'Envoi du lien…'
                : 'Connexion...'
              : resetMode
                ? 'Envoyer le lien de réinitialisation'
                : 'Se connecter'}
          </button>
          {resetMode && (
            <button
              type="button"
              data-testid="button-back-to-login"
              className="btn-ghost w-full"
              onClick={() => {
                setResetMode(false);
                setResetSent(false);
                setError(null);
              }}
            >
              Retour à la connexion
            </button>
          )}
        </form>
      )}
    </div>
  );
}

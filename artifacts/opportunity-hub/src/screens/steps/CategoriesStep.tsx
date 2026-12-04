import { useEffect, useMemo, useState } from 'react';
import { Eraser, Layers, Search, ListChecks, Sparkles } from 'lucide-react';
import {
  BadgeCheck, BookOpen, Briefcase, CalendarDays, Code2, Coins,
  Egg, FileText, FlaskConical, FolderKanban, GraduationCap, Handshake,
  HeartHandshake, Lightbulb, Mic, PiggyBank, Rocket,
} from 'lucide-react';
import { SelectedBadge, SectionShell } from '@/components/ui';
import { CATEGORIES, type Preferences } from '@/lib/onboarding';
import { useAppSettings } from '@/lib/settings';
import { supabase } from '@/lib/supabase';

const ICONS: Record<string, typeof Briefcase> = {
  Briefcase, GraduationCap, PiggyBank, BookOpen, BadgeCheck, FileText, Code2,
  FolderKanban, Handshake, Coins, Banknote: Coins, Lightbulb, Egg, Rocket,
  HeartHandshake, Mic, CalendarDays, FlaskConical, Sparkles,
};

export function CategoriesStep({
  prefs,
  profileField,
  update,
  onContinue,
  onBack,
}: {
  prefs: Preferences;
  profileField: string;
  update: (patch: Partial<Preferences>) => void;
  onContinue: () => void;
  onBack: () => void;
}) {
  const { settings } = useAppSettings();
  const [search, setSearch] = useState('');
  const [dismissed, setDismissed] = useState(false);
  const [availableCategories, setAvailableCategories] = useState<Array<{ key: string; label: string; icon: string; description?: string }>>(CATEGORIES as unknown as Array<{ key: string; label: string; icon: string }>);

  useEffect(() => {
    let alive = true;
    supabase.from('opportunity_categories').select('key,label,icon,description,is_active,sort_order')
      .eq('is_active', true).order('sort_order', { ascending: true })
      .then(({ data }) => {
        if (alive && data?.length) setAvailableCategories(data);
      });
    return () => { alive = false; };
  }, []);

  const visible = availableCategories.filter((c) =>
    c.label.toLowerCase().includes(search.toLowerCase())
  );

  const toggle = (key: string) =>
    update({
      categories: prefs.categories.includes(key)
        ? prefs.categories.filter((c) => c !== key)
        : [...prefs.categories, key],
    });

  const suggestions = useMemo(
    () =>
      settings.ai_suggestions_enabled && profileField && !dismissed
        ? availableCategories.filter(
            (c) =>
              !prefs.categories.includes(c.key) &&
              c.label
                .toLowerCase()
                .includes(profileField.toLowerCase().split(' ')[0] ?? '###')
          ).slice(0, 3)
        : [],
    [settings.ai_suggestions_enabled, availableCategories, prefs.categories, profileField, dismissed]
  );

  return (
    <SectionShell
      title="Catégories d'opportunités"
      question="Quelles opportunités souhaitez-vous recevoir ?"
      hint="Choisissez une ou plusieurs catégories. L'IA n'activera jamais une catégorie sans votre accord."
      icon={<Layers size={24} />}
    >
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <div className="relative min-w-[180px] flex-1">
          <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            className="input-field pl-10"
            placeholder="Rechercher une catégorie..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          onClick={() => update({ categories: availableCategories.map((c) => c.key) })}
          data-testid="button-categories-select-all"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700"
        >
          <ListChecks size={14} /> Tout sélectionner
        </button>
        <button
          type="button"
          onClick={() => update({ categories: [] })}
          data-testid="button-categories-clear"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition hover:border-rose-400 hover:text-rose-600"
        >
          <Eraser size={14} /> Tout désélectionner
        </button>
      </div>

      {suggestions.length > 0 && (
        <div className="animate-fade-in mb-5 rounded-2xl bg-amber-50 border border-amber-200 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                <Sparkles size={13} /> Suggérées selon votre profil
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => toggle(s.key)}
                    className="rounded-full bg-white border border-amber-300 px-3 py-1 text-xs font-medium text-amber-800 transition hover:bg-amber-100"
                  >
                    + {s.label}
                  </button>
                ))}
              </div>
            </div>
            <button
              onClick={() => setDismissed(true)}
              className="text-xs text-amber-700 underline hover:no-underline"
            >
              Ignorer
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {visible.map(({ key, label, icon }) => {
          const Icon = ICONS[icon] ?? Sparkles;
          const selected = prefs.categories.includes(key);
          return (
            <button
              key={key}
              data-testid={`button-category-choice-${key}`}
              type="button"
              onClick={() => toggle(key)}
              className={`choice-card items-start ${selected ? 'selected' : ''}`}
            >
              <SelectedBadge show={selected} />
              <Icon size={20} className={selected ? 'text-emerald-600' : 'text-slate-400'} />
              <span className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">{label}</span>
            </button>
          );
        })}
      </div>

      {visible.length === 0 && (
        <p className="mt-4 text-center text-sm text-slate-400">Aucune catégorie trouvée.</p>
      )}

      <p className="mt-5 text-sm font-medium text-emerald-700">
        {prefs.categories.length} catégorie{prefs.categories.length > 1 ? 's' : ''} sélectionnée
        {prefs.categories.length > 1 ? 's' : ''}
      </p>

      <div className="mt-6 flex items-center justify-between">
        <button onClick={onBack} className="btn-ghost">Retour</button>
        <button onClick={onContinue} disabled={prefs.categories.length === 0} className="btn-primary">
          Continuer
        </button>
      </div>
    </SectionShell>
  );
}

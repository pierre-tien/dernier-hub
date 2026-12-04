import { Star } from 'lucide-react';
import { SectionShell } from '@/components/ui';
import { RELEVANCE_OPTIONS, type Preferences } from '@/lib/onboarding';

export function RelevanceStep({
  prefs,
  update,
  onContinue,
  onBack,
}: {
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  onContinue: () => void;
  onBack: () => void;
}) {
  const toggle = (key: string) =>
    update({
      relevancePreferences: prefs.relevancePreferences.includes(key)
        ? prefs.relevancePreferences.filter((r) => r !== key)
        : [...prefs.relevancePreferences, key],
    });

  return (
    <SectionShell
      title="Préférences de pertinence"
      question="Quelles opportunités souhaitez-vous privilégier ?"
      hint="Ces critères aident l'IA à affiner ses recommandations. Ils complètent les conditions officielles des annonces sans jamais les remplacer."
      icon={<Star size={24} />}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {RELEVANCE_OPTIONS.map(({ key, label }) => {
          const selected = prefs.relevancePreferences.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className={`choice-card flex-row items-center gap-3 ${selected ? 'selected' : ''}`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
                  selected ? 'border-emerald-500 bg-emerald-500' : 'border-slate-300'
                }`}
              >
                {selected && (
                  <svg viewBox="0 0 12 12" className="h-3 w-3 text-white" fill="none">
                    <path d="M2 6l3 3 5-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className="text-sm font-medium text-slate-800">{label}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-4 text-xs text-slate-400">
        Vous pouvez ne rien cocher : l'IA utilisera uniquement vos catégories, domaines et zones.
      </p>

      <div className="mt-8 flex items-center justify-between">
        <button onClick={onBack} className="btn-ghost">Retour</button>
        <button onClick={onContinue} className="btn-primary">
          Continuer
        </button>
      </div>
    </SectionShell>
  );
}

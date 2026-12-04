import { useState } from 'react';
import { Compass } from 'lucide-react';
import { SectionShell } from '@/components/ui';
import { DOMAINS, type Preferences } from '@/lib/onboarding';

export function DomainsStep({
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
  const [search, setSearch] = useState('');

  const visible = DOMAINS.filter((d) =>
    d.label.toLowerCase().includes(search.toLowerCase())
  );

  const toggle = (key: string) =>
    update({
      domains: prefs.domains.includes(key)
        ? prefs.domains.filter((d) => d !== key)
        : [...prefs.domains, key],
    });

  return (
    <SectionShell
      title="Domaines"
      question="Dans quels domaines souhaitez-vous recevoir des informations ?"
      hint="Les domaines sont indépendants des catégories : par exemple « Bourses d'études » dans « Informatique » ou « Data science »."
      icon={<Compass size={24} />}
    >
      <div className="relative mb-5">
        <input
          className="input-field"
          placeholder="Rechercher un domaine..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="flex flex-wrap gap-2.5">
        {visible.map(({ key, label }) => {
          const selected = prefs.domains.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className={`rounded-full border-2 px-4 py-2 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 ${
                selected
                  ? 'border-emerald-500 bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                  : 'border-slate-300 bg-white/80 text-slate-600 hover:border-emerald-400'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {visible.length === 0 && (
        <p className="mt-4 text-center text-sm text-slate-400">Aucun domaine trouvé.</p>
      )}

      <p className="mt-5 text-sm font-medium text-emerald-700">
        {prefs.domains.length} domaine{prefs.domains.length > 1 ? 's' : ''} sélectionné
        {prefs.domains.length > 1 ? 's' : ''}
      </p>

      <div className="mt-6 flex items-center justify-between">
        <button onClick={onBack} className="btn-ghost">Retour</button>
        <button onClick={onContinue} disabled={prefs.domains.length === 0} className="btn-primary">
          Continuer
        </button>
      </div>
    </SectionShell>
  );
}

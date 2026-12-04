import { useState } from 'react';
import { Globe2, MapPin, Plus, X } from 'lucide-react';
import { SelectedBadge, SectionShell } from '@/components/ui';
import { COUNTRIES, GEO_SCOPES, type Preferences } from '@/lib/onboarding';

const SCOPE_ICONS: Record<string, typeof MapPin> = { MapPin, Map: MapPin, Globe2, Globe: Globe2, Plane: Globe2, Earth: Globe2 };

const FORMAT_OPTIONS = [
  { key: 'online', label: 'En ligne' },
  { key: 'in_person', label: 'En présentiel' },
  { key: 'hybrid', label: 'Hybride' },
];

export function GeoStep({
  prefs,
  update,
  userCountry,
  onContinue,
  onBack,
}: {
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  userCountry: string;
  onContinue: () => void;
  onBack: () => void;
}) {
  const [countrySearch, setCountrySearch] = useState('');

  const toggleScope = (key: string) =>
    update({
      geoScopes: prefs.geoScopes.includes(key)
        ? prefs.geoScopes.filter((s) => s !== key)
        : [...prefs.geoScopes, key],
    });

  const toggleCountry = (name: string) =>
    update({
      countries: prefs.countries.includes(name)
        ? prefs.countries.filter((c) => c !== name)
        : [...prefs.countries, name],
    });

  const toggleFormat = (key: string) =>
    update({
      formats: prefs.formats.includes(key)
        ? prefs.formats.filter((f) => f !== key)
        : [...prefs.formats, key],
    });

  const countryMatches = COUNTRIES.filter((c) =>
    c.toLowerCase().includes(countrySearch.toLowerCase())
  );

  return (
    <SectionShell
      title="Zones géographiques"
      question="Dans quelles zones souhaitez-vous recevoir des opportunités ?"
      hint="L'IA vérifie les conditions officielles d'éligibilité de chaque annonce : un pays correspondant ne suffit pas si les critères vous excluent."
      icon={<Globe2 size={24} />}
    >
      <p className="label-text">Zones de réception</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {GEO_SCOPES.map(({ key, label, icon }) => {
          const Icon = SCOPE_ICONS[icon] ?? MapPin;
          const selected = prefs.geoScopes.includes(key);
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggleScope(key)}
              className={`choice-card ${selected ? 'selected' : ''}`}
            >
              <SelectedBadge show={selected} />
              <Icon size={20} className={selected ? 'text-emerald-600' : 'text-slate-400'} />
              <span className="text-sm font-semibold text-slate-800">{label}</span>
              {key === 'mon_pays' && userCountry && (
                <span className="text-xs text-slate-500">{userCountry}</span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-7">
        <p className="label-text">Pays supplémentaires</p>
        <div className="relative mb-3">
          <input
            className="input-field"
            placeholder="Ajouter un pays (ex. : Canada)..."
            value={countrySearch}
            onChange={(e) => setCountrySearch(e.target.value)}
          />
          {countrySearch.trim() && (
            <div className="animate-fade-in absolute z-10 mt-1.5 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
              {countryMatches.slice(0, 6).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    if (c !== userCountry) toggleCountry(c);
                    setCountrySearch('');
                  }}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-700 transition hover:bg-emerald-50"
                >
                  <Plus size={14} className="text-emerald-600" /> {c}
                </button>
              ))}
              {countryMatches.length === 0 && (
                <p className="px-4 py-2.5 text-sm text-slate-400">Aucun pays trouvé.</p>
              )}
            </div>
          )}
        </div>
        {prefs.countries.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {prefs.countries.map((c) => (
              <span key={c} className="chip">
                {c}
                <button
                  type="button"
                  aria-label={`Retirer ${c}`}
                  onClick={() => toggleCountry(c)}
                  className="ml-0.5 rounded-full hover:bg-emerald-200"
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="mt-7">
        <p className="label-text">Formats d'opportunités</p>
        <div className="flex flex-wrap gap-2.5">
          {FORMAT_OPTIONS.map(({ key, label }) => {
            const selected = prefs.formats.includes(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleFormat(key)}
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
      </div>

      <div className="mt-8 flex items-center justify-between">
        <button onClick={onBack} className="btn-ghost">Retour</button>
        <button
          onClick={onContinue}
          disabled={prefs.geoScopes.length === 0 || prefs.formats.length === 0}
          className="btn-primary"
        >
          Continuer
        </button>
      </div>
    </SectionShell>
  );
}

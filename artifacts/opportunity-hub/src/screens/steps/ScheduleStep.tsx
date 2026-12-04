import { useState } from 'react';
import { CalendarClock, Layers, Moon, Sun, Sunset, CalendarRange, Zap } from 'lucide-react';
import { SectionShell, Toggle } from '@/components/ui';
import {
  DAY_LABELS, FREQUENCIES, TIMEZONES, type ChannelKey,
  type Frequency, type Preferences,
} from '@/lib/onboarding';
import { useAppSettings } from '@/lib/settings';

const FREQ_COMPONENTS: Record<string, typeof Zap> = {
  Zap, Layers, CalendarClock, CalendarRange,
};

const PRESETS = [
  { key: 'all_day', label: 'Toute la journée', start: '00:00', end: '23:59' },
  { key: 'morning', label: 'Matin', start: '06:00', end: '12:00' },
  { key: 'afternoon', label: 'Après-midi', start: '12:00', end: '18:00' },
  { key: 'evening', label: 'Soirée', start: '18:00', end: '23:00' },
];

export function ScheduleStep({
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
  const { settings } = useAppSettings();
  const [customHours, setCustomHours] = useState(false);
  const hasWhatsapp = prefs.channels.includes('whatsapp');
  const hasEmail = prefs.channels.includes('email');

  const setPreset = (start: string, end: string) => {
    setCustomHours(false);
    update({ startTime: start, endTime: end });
  };

  const isPresetActive = (p: (typeof PRESETS)[number]) =>
    !customHours && prefs.startTime === p.start && prefs.endTime === p.end;

  const toggleDay = (day: number) =>
    update({
      receptionDays: prefs.receptionDays.includes(day)
        ? prefs.receptionDays.filter((d) => d !== day)
        : [...prefs.receptionDays, day],
    });

  const setChannelFrequency = (channel: ChannelKey, freq: Frequency) =>
    update({
      channelFrequencies: { ...prefs.channelFrequencies, [channel]: freq },
    });

  return (
    <SectionShell
      title="Horaires et fréquence"
      question="À quels moments souhaitez-vous recevoir vos opportunités ?"
      hint="Aucune notification ne sera envoyée en dehors de ces horaires, sauf exception que vous choisissez vous-même."
      icon={<CalendarClock size={24} />}
    >
      <p className="label-text">Fréquence générale</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {FREQUENCIES.map(({ key, label, desc, icon }) => {
          const Icon = FREQ_COMPONENTS[icon] ?? Zap;
          const selected = prefs.frequency === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => update({ frequency: key as Frequency })}
              className={`choice-card ${selected ? 'selected' : ''}`}
            >
              <Icon size={20} className={selected ? 'text-emerald-600' : 'text-slate-400'} />
              <span className="text-sm font-semibold text-slate-800">{label}</span>
              <span className="text-xs text-slate-500">{desc}</span>
            </button>
          );
        })}
      </div>

      {(hasWhatsapp || hasEmail) && (
        <div className="mt-6">
          <p className="label-text">Fréquence par canal (optionnel)</p>
          <div className="space-y-3">
            {hasWhatsapp && (
              <FrequencyRow
                channelLabel="WhatsApp"
                value={prefs.channelFrequencies.whatsapp}
                fallback={prefs.frequency}
                onChange={(f) => setChannelFrequency('whatsapp', f)}
              />
            )}
            {hasEmail && (
              <FrequencyRow
                channelLabel="E-mail"
                value={prefs.channelFrequencies.email}
                fallback={prefs.frequency}
                onChange={(f) => setChannelFrequency('email', f)}
              />
            )}
          </div>
        </div>
      )}

      <div className="mt-7">
        <p className="label-text">Plages horaires</p>
        <div className="mb-3 flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPreset(p.start, p.end)}
              className={`rounded-full border-2 px-4 py-1.5 text-xs font-semibold transition-all hover:-translate-y-0.5 ${
                isPresetActive(p)
                  ? 'border-emerald-500 bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                  : 'border-slate-300 bg-white/80 text-slate-600 hover:border-emerald-400'
              }`}
            >
              {p.key === 'all_day' && <Sun size={12} className="mr-1 inline" />}
              {p.key === 'morning' && <Sun size={12} className="mr-1 inline" />}
              {p.key === 'afternoon' && <Sunset size={12} className="mr-1 inline" />}
              {p.key === 'evening' && <Moon size={12} className="mr-1 inline" />}
              {p.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setCustomHours(true)}
            className={`rounded-full border-2 px-4 py-1.5 text-xs font-semibold transition-all hover:-translate-y-0.5 ${
              customHours
                ? 'border-emerald-500 bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                : 'border-slate-300 bg-white/80 text-slate-600 hover:border-emerald-400'
            }`}
          >
            Horaires personnalisés
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="label-text" htmlFor="start">Heure de début</label>
            <input
              id="start" type="time" className="input-field"
              value={prefs.startTime}
              onChange={(e) => { setCustomHours(true); update({ startTime: e.target.value }); }}
            />
          </div>
          <div>
            <label className="label-text" htmlFor="end">Heure de fin</label>
            <input
              id="end" type="time" className="input-field"
              value={prefs.endTime}
              onChange={(e) => { setCustomHours(true); update({ endTime: e.target.value }); }}
            />
          </div>
          <div>
            <label className="label-text" htmlFor="tz">Fuseau horaire</label>
            <select
              id="tz" className="input-field" value={prefs.timezone}
              onChange={(e) => update({ timezone: e.target.value })}
            >
              {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
            </select>
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-400">
          Exemple : début 07:00, fin 21:00, {prefs.timezone}. Les horaires sont enregistrés
          dans votre fuseau local et convertis automatiquement côté serveur.
        </p>
      </div>

      <div className="mt-7">
        <p className="label-text">Jours de réception</p>
        <div className="flex flex-wrap gap-2">
          {DAY_LABELS.map((day, index) => {
            const selected = prefs.receptionDays.includes(index);
            return (
              <button
                key={day}
                type="button"
                onClick={() => toggleDay(index)}
                className={`h-11 w-11 rounded-2xl border-2 text-sm font-semibold transition-all hover:-translate-y-0.5 ${
                  selected
                    ? 'border-emerald-500 bg-emerald-500 text-white shadow-md shadow-emerald-500/30'
                    : 'border-slate-300 bg-white/80 text-slate-500 hover:border-emerald-400'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      </div>

      {settings.urgent_alerts_enabled && (
        <div className="mt-7 space-y-3">
          <Toggle
            checked={prefs.urgentAlerts}
            onChange={(v) => update({ urgentAlerts: v })}
            label="Alertes prioritaires"
            description="Recevoir une alerte lorsqu'une opportunité ferme très bientôt."
          />
          {prefs.urgentAlerts && (
            <div className="animate-rise">
              <Toggle
                checked={prefs.urgencyException}
                onChange={(v) => update({ urgencyException: v })}
                label="Autoriser les alertes urgentes hors de mes horaires"
                description="Exception ponctuelle : uniquement pour les fermetures imminentes."
              />
            </div>
          )}
        </div>
      )}

      <div className="mt-8 flex items-center justify-between">
        <button onClick={onBack} className="btn-ghost">Retour</button>
        <button
          onClick={onContinue}
          disabled={prefs.receptionDays.length === 0}
          className="btn-primary"
        >
          Continuer
        </button>
      </div>
    </SectionShell>
  );
}

function FrequencyRow({
  channelLabel,
  value,
  fallback,
  onChange,
}: {
  channelLabel: string;
  value: Frequency | undefined;
  fallback: Frequency;
  onChange: (f: Frequency) => void;
}) {
  const current = value ?? fallback;
  return (
    <div className="rounded-2xl border border-slate-200 bg-white/80 p-4">
      <p className="mb-2 text-sm font-semibold text-slate-800">{channelLabel}</p>
      <div className="flex flex-wrap gap-2">
        {FREQUENCIES.map(({ key, label, icon }) => {
          const Icon = FREQ_COMPONENTS[icon] ?? Zap;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onChange(key as Frequency)}
              className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-semibold transition ${
                current === key
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : 'border-slate-300 text-slate-600 hover:border-emerald-400'
              }`}
            >
              <Icon size={12} /> {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

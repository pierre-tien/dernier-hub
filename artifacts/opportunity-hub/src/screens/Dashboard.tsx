import { useEffect, useState } from 'react';
import { Loader2, LogOut, Save, Settings, ShieldCheck, Sparkles } from 'lucide-react';
import { OtpInput } from '@/components/OtpInput';
import { isChannelVerified, saveChannelConsent } from '@/lib/otp';
import { supabase } from '@/lib/supabase';
import {
  CATEGORIES, DOMAINS, FORMATS, FREQUENCIES, GEO_SCOPES, RELEVANCE_OPTIONS,
  TIMEZONES, type Preferences,
} from '@/lib/onboarding';

interface FullProfile {
  firstName: string;
  lastName: string;
  email: string;
  country: string;
}

export function Dashboard({
  profile,
  onSignOut,
}: {
  profile: FullProfile;
  onSignOut: () => void;
}) {
  const [prefs, setPrefs] = useState<Preferences | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [whatsappVerifiedHere, setWhatsappVerifiedHere] = useState(false);

  useEffect(() => {
    const load = async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData.session?.user.id;
      if (!userId) return;
      const { data } = await supabase
        .from('reception_preferences')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();
      if (data) {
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
    };
    load();
  }, []);

  const patch = (p: Partial<Preferences>) => {
    setPrefs((prev) => (prev ? { ...prev, ...p } : prev));
    setSaved(false);
  };

  const save = async () => {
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
    const { error: saveError } = await supabase.rpc('finalize_channel_setup', {
      p_channels: prefs.channels,
      p_whatsapp_number: prefs.whatsappNumber || null,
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
  };

  if (!prefs) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-emerald-500 border-t-transparent" />
      </div>
    );
  }

  const channelsLabel = prefs.channels.includes('none')
    ? 'Aucun canal externe'
    : [
        prefs.channels.includes('whatsapp') && `WhatsApp (${prefs.whatsappNumber || 'non configuré'})`,
        prefs.channels.includes('email') &&
          `E-mail (${prefs.emailNotificationsEnabled ? profile.email : 'non activé'})`,
      ]
        .filter(Boolean)
        .join(' et ') || 'Non configuré';

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-white/40 bg-white/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/30">
              <Sparkles size={17} />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-600">
                OPPORTUNITY HUB
              </p>
              <p className="text-sm font-semibold text-slate-800">
                Bonjour {profile.firstName}
              </p>
            </div>
          </div>
          <button
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <LogOut size={15} /> Déconnexion
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <section className="float-card mb-6 p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-2">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <Sparkles size={20} />
            </span>
            <h2 className="text-xl font-bold text-slate-900">Votre espace personnel</h2>
          </div>
          <p className="text-sm leading-relaxed text-slate-500">
            Votre profil de distribution est actif. L'IA analyse chaque nouvelle
            opportunité et vous transmet uniquement celles qui correspondent à vos
            préférences, sur vos canaux, dans vos horaires.
          </p>
        </section>

        <section className="float-card p-6 sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
                <Settings size={20} />
              </span>
              <h2 className="text-lg font-bold text-slate-900">
                Mes préférences de réception
              </h2>
            </div>
            {!editing && (
              <button
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border-2 border-emerald-500 bg-white px-4 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50"
              >
                Modifier
              </button>
            )}
          </div>

          {saved && (
            <div className="animate-fade-in mb-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700">
              Vos préférences ont été enregistrées. Elles s'appliquent aux prochaines notifications.
            </div>
          )}
          {error && (
            <div className="animate-fade-in mb-5 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {editing ? (
            <div className="space-y-6">
              <EditBlock label="Canaux">
                <div className="flex flex-wrap gap-2">
                  {(['whatsapp', 'email', 'none'] as const).map((c) => {
                    const labels: Record<string, string> = {
                      whatsapp: 'WhatsApp', email: 'E-mail', none: 'Aucun canal externe',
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
                                : [...prefs.channels.filter((x) => x !== 'none'), c],
                          })
                        }
                        className={`rounded-full border-2 px-4 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'border-emerald-500 bg-emerald-500 text-white'
                            : 'border-slate-300 text-slate-600 hover:border-emerald-400'
                        }`}
                      >
                        {labels[c]}
                      </button>
                    );
                  })}
                </div>
                {prefs.channels.includes('whatsapp') && (
                  <div className="mt-3">
                    <input
                      className="input-field"
                      placeholder="+228 90 00 00 00"
                      value={prefs.whatsappNumber}
                      onChange={(e) => patch({ whatsappNumber: e.target.value, whatsappVerified: false })}
                    />
                    {!whatsappVerifiedHere && prefs.whatsappNumber.trim().length >= 8 && (
                      <OtpInput
                        channel="whatsapp"
                        target={prefs.whatsappNumber}
                        onVerified={() => {
                          setWhatsappVerifiedHere(true);
                          patch({ whatsappVerified: true });
                        }}
                      />
                    )}
                    {whatsappVerifiedHere && (
                      <p className="mt-2 text-xs font-medium text-emerald-700 flex items-center gap-1">
                        <ShieldCheck size={13} /> Numéro vérifié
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
                    <label className="label-text" htmlFor="edit-start">Début</label>
                    <input
                      id="edit-start" type="time" className="input-field"
                      value={prefs.startTime}
                      onChange={(e) => patch({ startTime: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text" htmlFor="edit-end">Fin</label>
                    <input
                      id="edit-end" type="time" className="input-field"
                      value={prefs.endTime}
                      onChange={(e) => patch({ endTime: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-text" htmlFor="edit-tz">Fuseau horaire</label>
                    <select
                      id="edit-tz" className="input-field" value={prefs.timezone}
                      onChange={(e) => patch({ timezone: e.target.value })}
                    >
                      {TIMEZONES.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
                    </select>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'].map((d, i) => (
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
                  ))}
                </div>
              </EditBlock>

              <EditBlock label="Alertes prioritaires">
                <div className="flex flex-wrap gap-2">
                  <PillToggle
                    label={prefs.urgentAlerts ? 'Activées' : 'Désactivées'}
                    selected={prefs.urgentAlerts}
                    onClick={() => patch({ urgentAlerts: !prefs.urgentAlerts })}
                  />
                  {prefs.urgentAlerts && (
                    <PillToggle
                      label="Exception hors horaires"
                      selected={prefs.urgencyException}
                      onClick={() => patch({ urgencyException: !prefs.urgencyException })}
                    />
                  )}
                </div>
              </EditBlock>

              <EditBlock label="Critères de pertinence">
                <div className="flex flex-wrap gap-2">
                  {RELEVANCE_OPTIONS.map((r) => (
                    <PillToggle
                      key={r.key}
                      label={r.label}
                      selected={prefs.relevancePreferences.includes(r.key)}
                      onClick={() =>
                        patch({
                          relevancePreferences: prefs.relevancePreferences.includes(r.key)
                            ? prefs.relevancePreferences.filter((x) => x !== r.key)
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
                <button onClick={save} className="btn-primary" disabled={saving}>
                  {saving ? <Loader2 size={17} className="animate-spin" /> : <Save size={17} />}
                  {saving ? 'Enregistrement...' : 'Enregistrer'}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <PrefRow label="Canaux" value={channelsLabel} />
              <PrefRow
                label="Catégories"
                value={prefs.categories.map((c) => CATEGORIES.find((x) => x.key === c)?.label ?? c).join(', ')}
              />
              <PrefRow
                label="Domaines"
                value={prefs.domains.map((d) => DOMAINS.find((x) => x.key === d)?.label ?? d).join(', ')}
              />
              <PrefRow
                label="Zones"
                value={
                  prefs.geoScopes.map((g) => GEO_SCOPES.find((x) => x.key === g)?.label ?? g).join(', ') +
                  (prefs.countries.length > 0 ? ` + ${prefs.countries.join(', ')}` : '')
                }
              />
              <PrefRow
                label="Formats"
                value={prefs.formats.map((f) => FORMATS.find((x) => x.key === f)?.label ?? f).join(', ')}
              />
              <PrefRow
                label="Horaires"
                value={`${prefs.startTime} – ${prefs.endTime} · ${prefs.timezone}`}
              />
              <PrefRow
                label="Jours"
                value={
                  prefs.receptionDays.length === 7
                    ? 'Lundi à dimanche'
                    : ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam']
                        .filter((_, i) => prefs.receptionDays.includes(i))
                        .join(', ')
                }
              />
              <PrefRow label="Fréquence" value={FREQUENCIES.find((f) => f.key === prefs.frequency)?.label ?? prefs.frequency} />
              <PrefRow
                label="Alertes prioritaires"
                value={
                  prefs.urgentAlerts
                    ? `Activées${prefs.urgencyException ? ' · exception hors horaires' : ''}`
                    : 'Désactivées'
                }
              />
              {prefs.relevancePreferences.length > 0 && (
                <PrefRow
                  label="Pertinence"
                  value={prefs.relevancePreferences
                    .map((r) => RELEVANCE_OPTIONS.find((x) => x.key === r)?.label ?? r)
                    .join(', ')}
                />
              )}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

function EditBlock({ label, children }: { label: string; children: React.ReactNode }) {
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
      className={`rounded-full border-2 px-3.5 py-1.5 text-xs font-semibold transition ${
        selected
          ? 'border-emerald-500 bg-emerald-500 text-white'
          : 'border-slate-300 bg-white text-slate-600 hover:border-emerald-400'
      }`}
    >
      {label}
    </button>
  );
}

function PrefRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-0.5 sm:gap-4 rounded-xl bg-slate-50 border border-slate-100 px-4 py-3">
      <span className="shrink-0 sm:w-40 text-xs font-bold uppercase tracking-wide text-slate-400 sm:pt-0.5">
        {label}
      </span>
      <span className="flex-1 text-sm font-medium text-slate-700">{value || '—'}</span>
    </div>
  );
}

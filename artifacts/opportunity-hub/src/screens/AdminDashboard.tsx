import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Activity, BadgeCheck, BookOpen, BriefcaseBusiness, Check, CircleAlert, GraduationCap, LoaderCircle, LogOut, Mail, MessageCircle, Plus, Search, Settings2, ShieldCheck, Users, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { CATEGORIES as FALLBACK_CATEGORIES, DOMAINS, FREQUENCIES, labelFor } from '@/lib/onboarding';

interface AdminUser { id: string; first_name: string; last_name: string; email: string; country: string; city: string; education_level: string; field_of_study: string; onboarding_completed: boolean; created_at: string; channels: string[] | null; whatsapp_number: string | null; whatsapp_verified: boolean | null; email_notifications_enabled: boolean | null; categories: string[] | null; domains: string[] | null; frequency: string | null; setup_completed: boolean | null; }
interface Overview { authorized: boolean; total_users?: number; completed_setups?: number; whatsapp_verified?: number; email_enabled?: number; users?: AdminUser[]; }
interface Category { id?: string; key: string; label: string; icon: string; description: string; is_active: boolean; sort_order: number; }
type Settings = { brand_name: string; slogan: string; landing_title: string; landing_description: string; logo_url: string; hero_image_url: string; primary_color: string; accent_color: string; email_otp_enabled: boolean; whatsapp_otp_enabled: boolean; urgent_alerts_enabled: boolean; whatsapp_phone_number_id: string; whatsapp_template_name: string; whatsapp_template_language: string; resend_from_email: string; [key: string]: string | boolean | undefined };
const DEFAULT_SETTINGS: Settings = { brand_name: 'Opportunity Hub', slogan: 'Les opportunités ne devraient pas être un secret.', landing_title: 'Votre avenir mérite mieux qu’une recherche.', landing_description: 'Les bonnes opportunités, au bon endroit, au bon moment.', logo_url: '', hero_image_url: '', primary_color: '#23845f', accent_color: '#f3c968', email_otp_enabled: true, whatsapp_otp_enabled: false, urgent_alerts_enabled: true, whatsapp_phone_number_id: '', whatsapp_template_name: '', whatsapp_template_language: 'fr', resend_from_email: '' };
const iconChoices = ['Briefcase', 'GraduationCap', 'PiggyBank', 'BookOpen', 'BadgeCheck', 'FileText', 'Code2', 'Coins', 'Rocket', 'CalendarDays'];

export function AdminDashboard() {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [settingsId, setSettingsId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<'overview' | 'categories' | 'settings'>('overview');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);

  const loadAdminData = useCallback(async () => {
    setLoading(true); setError('');
    const { data: flag, error: authError } = await supabase.rpc('is_current_user_admin');
    if (authError) { setAdmin(false); setError('Impossible de vérifier vos droits. Rechargez la page.'); setLoading(false); return; }
    setAdmin(Boolean(flag));
    if (!flag) { setLoading(false); return; }
    const [overviewResult, catsResult, settingsResult] = await Promise.all([
      supabase.rpc('get_admin_overview'),
      supabase.from('opportunity_categories').select('*').order('sort_order', { ascending: true }),
      supabase.from('app_settings').select('*').limit(1).maybeSingle(),
    ]);
    if (overviewResult.error) setError("Les statistiques ne sont pas disponibles pour le moment.");
    else setOverview(overviewResult.data as Overview);
    if (catsResult.error) setError("Impossible de charger les catégories. Vérifiez les droits d'administration.");
    else setCategories((catsResult.data ?? []) as Category[]);
    if (settingsResult.data) {
      const row = settingsResult.data as Settings & { id?: string };
      setSettingsId(row.id ?? null);
      setSettings({ ...DEFAULT_SETTINGS, ...row });
    }
    setLoading(false);
  }, []);
  useEffect(() => { void loadAdminData(); }, [loadAdminData]);

  const users = useMemo(() => (overview?.users ?? []).filter((u) => {
    const q = search.trim().toLowerCase();
    return !q || `${u.first_name} ${u.last_name} ${u.email} ${u.country} ${u.city}`.toLowerCase().includes(q);
  }), [overview?.users, search]);
  const signOut = async () => { await supabase.auth.signOut(); window.location.href = '/'; };
  const saveSettings = async () => {
    setSaving(true); setError(''); setNotice('');
    const payload = { ...settings };
    delete payload.id;
    const result = settingsId
      ? await supabase.from('app_settings').update(payload).eq('id', settingsId)
      : await supabase.from('app_settings').upsert(payload);
    if (result.error) setError("Les paramètres n'ont pas pu être enregistrés. Vérifiez la configuration de app_settings.");
    else { setNotice('Paramètres enregistrés.'); await loadAdminData(); }
    setSaving(false);
  };
  const saveCategory = async (category: Category) => {
    setSaving(true); setError(''); setNotice('');
    const { id, ...payload } = category;
    const result = id
      ? await supabase.from('opportunity_categories').update(payload).eq('id', id)
      : await supabase.from('opportunity_categories').insert(payload);
    if (result.error) setError("Impossible d'enregistrer cette catégorie.");
    else { setNotice('Catégorie enregistrée.'); setEditingCategory(null); await loadAdminData(); }
    setSaving(false);
  };
  const toggleCategory = async (item: Category) => {
    const { error: updateError } = await supabase.from('opportunity_categories').update({ is_active: !item.is_active }).eq('id', item.id);
    if (updateError) setError("Impossible de modifier le statut de la catégorie.");
    else setCategories((current) => current.map((c) => c.id === item.id ? { ...c, is_active: !c.is_active } : c));
  };
  const removeCategory = async (item: Category) => {
    if (!window.confirm(`Supprimer la catégorie « ${item.label} » ?`)) return;
    const { error: deleteError } = await supabase.from('opportunity_categories').delete().eq('id', item.id);
    if (deleteError) setError('Suppression impossible. Cette catégorie est peut-être utilisée.');
    else setCategories((current) => current.filter((c) => c.id !== item.id));
  };

  if (loading) return <div className="min-h-[100dvh] bg-[#f6f3e9] p-6"><div className="mx-auto max-w-6xl animate-pulse"><div className="h-16 rounded-2xl bg-[#e8e3d7]" /><div className="mt-8 grid gap-4 sm:grid-cols-3"><div className="h-32 rounded-2xl bg-[#e8e3d7]" /><div className="h-32 rounded-2xl bg-[#e8e3d7]" /><div className="h-32 rounded-2xl bg-[#e8e3d7]" /></div><div className="mt-6 h-72 rounded-3xl bg-[#e8e3d7]" /></div></div>;
  if (!admin) return <main className="flex min-h-[100dvh] items-center justify-center bg-[#173e34] px-4"><section className="float-card max-w-md p-8 text-center"><ShieldCheck className="mx-auto mb-4 text-[#23845f]" size={38}/><h1 className="font-[var(--app-font-serif)] text-2xl font-extrabold text-[#183c34]">Accès réservé</h1><p className="mt-2 text-sm leading-6 text-[#63756b]">Connectez-vous avec un compte administrateur pour accéder à cet espace.</p><button onClick={signOut} className="btn-primary mt-6 w-full" data-testid="button-admin-signout"><LogOut size={16}/>Changer de compte</button></section></main>;

  return <div className="min-h-[100dvh] bg-[#f6f3e9] text-[#183c34]">
    <header className="sticky top-0 z-20 border-b border-[#ded9ce] bg-[#f9f7f0]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-4 sm:px-7">
        <div className="flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#173e34] text-[#f3c968]"><Activity size={20}/></div><div><p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-[#718078]">Opportunity Hub</p><p className="font-[var(--app-font-serif)] text-lg font-extrabold">Console d’administration</p></div></div>
        <div className="flex items-center gap-2"><button onClick={() => void loadAdminData()} className="btn-ghost hidden sm:inline-flex" data-testid="button-admin-refresh">Actualiser</button><button onClick={signOut} className="btn-ghost px-3" data-testid="button-admin-signout"><LogOut size={16}/><span className="hidden sm:inline">Déconnexion</span></button></div>
      </div>
    </header>
    <main className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-10">
      <div className="mb-8 flex flex-col justify-between gap-5 md:flex-row md:items-end"><div><p className="text-xs font-bold uppercase tracking-[.17em] text-[#23845f]">Vue d’ensemble</p><h1 className="mt-2 font-[var(--app-font-serif)] text-3xl font-extrabold tracking-tight sm:text-4xl">Le hub, en un coup d’œil.</h1><p className="mt-2 text-sm text-[#6d7a72]">Suivez votre communauté, vos catégories et les canaux de vérification.</p></div><span className="inline-flex w-fit items-center gap-2 rounded-full border border-[#cfdfd2] bg-[#eaf4ed] px-3 py-2 text-xs font-semibold text-[#277251]"><span className="h-2 w-2 rounded-full bg-[#3e9c69]"/>Session administrateur active</span></div>
      <nav className="mb-7 flex gap-2 overflow-x-auto border-b border-[#ded9ce]" aria-label="Sections admin">{([{id:'overview',label:'Utilisateurs',icon:Users},{id:'categories',label:'Catégories',icon:BriefcaseBusiness},{id:'settings',label:'Paramètres & canaux',icon:Settings2}] as const).map(({id,label,icon:Icon})=><button key={id} onClick={()=>setTab(id)} data-testid={`tab-admin-${id}`} className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition ${tab===id?'border-[#23845f] text-[#176b4b]':'border-transparent text-[#718078] hover:text-[#183c34]'}`}><Icon size={16}/>{label}</button>)}</nav>
      {error && <div role="alert" data-testid="status-admin-error" className="mb-5 flex items-center gap-2 rounded-xl border border-[#f1c8bd] bg-[#fff0ed] px-4 py-3 text-sm text-[#9f4536]"><CircleAlert size={17}/>{error}<button onClick={()=>setError('')} className="ml-auto" aria-label="Fermer"><X size={16}/></button></div>}
      {notice && <div role="status" data-testid="status-admin-success" className="mb-5 flex items-center gap-2 rounded-xl border border-[#c9dfce] bg-[#eaf4ed] px-4 py-3 text-sm text-[#277251]"><Check size={17}/>{notice}</div>}

      {tab==='overview' && <>
        <section className="mb-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Comptes créés" value={overview?.total_users??0} detail="Membres inscrits" icon={<Users size={18}/>} accent="green"/>
          <StatCard label="Préférences actives" value={overview?.completed_setups??0} detail="Parcours complétés" icon={<BadgeCheck size={18}/>} accent="gold"/>
          <StatCard label="WhatsApp vérifié" value={overview?.whatsapp_verified??0} detail="Canal confirmé" icon={<MessageCircle size={18}/>} accent="teal"/>
          <StatCard label="E-mail activé" value={overview?.email_enabled??0} detail="Notifications autorisées" icon={<Mail size={18}/>} accent="coral"/>
        </section>
        <section className="rounded-[1.6rem] border border-[#ded9ce] bg-[#fffefa] p-4 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="font-[var(--app-font-serif)] text-xl font-extrabold">Membres du hub</h2><p className="mt-1 text-xs text-[#748078]">{users.length} résultat{users.length!==1?'s':''}</p></div><div className="relative w-full sm:max-w-sm"><Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#829087]"/><input data-testid="input-admin-user-search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Nom, e-mail, ville, pays…" className="input-field pl-10"/></div></div>
          {!users.length?<div className="rounded-2xl border border-dashed border-[#d7d2c6] px-5 py-14 text-center"><Users size={24} className="mx-auto text-[#a9b0a8]"/><p className="mt-3 font-semibold">{search?'Aucun membre trouvé':'Aucun membre pour le moment'}</p><p className="mt-1 text-sm text-[#748078]">{search?'Essayez une autre recherche.':'Les nouveaux inscrits apparaîtront ici.'}</p></div>:<div className="space-y-3">{users.map((u)=><article key={u.id} data-testid={`row-admin-user-${u.id}`} className="rounded-2xl border border-[#e8e3d7] bg-[#fcfaf4] p-4 transition hover:border-[#b7cdbb]">
            <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start"><div className="flex gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#e5eee4] text-xs font-extrabold uppercase text-[#277251]">{`${u.first_name?.[0]??'?'}${u.last_name?.[0]??''}`}</div><div><p data-testid={`text-admin-user-${u.id}`} className="font-bold">{u.first_name} {u.last_name} {u.onboarding_completed&&<BadgeCheck size={15} className="ml-1 inline text-[#27885a]"/>}</p><p className="text-sm text-[#62746a]">{u.email}</p><p className="mt-1 text-xs text-[#839087]">{[u.city,u.country,u.education_level,u.field_of_study].filter(Boolean).join(' · ')||'Profil à compléter'}</p></div></div>
              <div className="flex flex-wrap gap-1.5">{u.channels?.includes('whatsapp')&&<span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${u.whatsapp_verified?'bg-[#e5f1e6] text-[#277251]':'bg-[#f2eee4] text-[#84764e]'}`}><MessageCircle size={11} className="mr-1 inline"/>{u.whatsapp_verified?'WhatsApp vérifié':'WhatsApp à vérifier'}</span>}{u.email_notifications_enabled&&<span className="rounded-full bg-[#e8f1ef] px-2.5 py-1 text-[11px] font-semibold text-[#307a75]"><Mail size={11} className="mr-1 inline"/>E-mail actif</span>}{u.frequency&&<span className="rounded-full bg-[#f0ede5] px-2.5 py-1 text-[11px] font-semibold text-[#66746a]">{labelFor(FREQUENCIES,u.frequency)}</span>}{!u.setup_completed&&<span className="rounded-full bg-[#fff1d4] px-2.5 py-1 text-[11px] font-semibold text-[#8e6422]">Configuration en cours</span>}</div></div>
            {!!(u.categories?.length||u.domains?.length)&&<div className="mt-3 flex flex-wrap gap-1.5 border-t border-[#e9e4d9] pt-3">{(u.categories??[]).slice(0,5).map(k=><span key={k} className="rounded-full bg-[#eaf4ed] px-2.5 py-1 text-[10px] font-semibold text-[#357653]">{categories.find(c=>c.key===k)?.label??labelFor(FALLBACK_CATEGORIES,k)}</span>)}{(u.domains??[]).slice(0,4).map(k=><span key={k} className="rounded-full bg-[#f2eee4] px-2.5 py-1 text-[10px] font-semibold text-[#737568]">{labelFor(DOMAINS,k)}</span>)}</div>}
          </article>)}</div>}
        </section>
      </>}
      {tab==='categories'&&<section className="rounded-[1.6rem] border border-[#ded9ce] bg-[#fffefa] p-4 shadow-sm sm:p-6">
        <div className="mb-5 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"><div><h2 className="font-[var(--app-font-serif)] text-xl font-extrabold">Catégories d’opportunités</h2><p className="mt-1 text-sm text-[#748078]">Gérez les choix visibles dans le parcours de préférences.</p></div><button className="btn-primary" onClick={()=>setEditingCategory({key:'',label:'',icon:'Briefcase',description:'',is_active:true,sort_order:categories.length+1})} data-testid="button-category-add"><Plus size={17}/>Ajouter une catégorie</button></div>
        {categories.length===0?<div className="rounded-xl border border-dashed border-[#d7d2c6] py-12 text-center"><BookOpen className="mx-auto text-[#9ba99e]"/><p className="mt-3 font-semibold">Aucune catégorie chargée</p><p className="mt-1 text-sm text-[#748078]">Les catégories initiales restent visibles dans le parcours.</p></div>:<div className="space-y-2">{categories.map((c,index)=><div key={c.id??c.key} data-testid={`row-category-${c.key}`} className="flex flex-col justify-between gap-3 rounded-xl border border-[#e8e3d7] p-4 sm:flex-row sm:items-center"><div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#eaf4ed] text-[#23845f]"><GraduationCap size={19}/></div><div><p className="font-bold">{c.label}<span className="ml-2 text-xs font-medium text-[#869188]">{c.key}</span></p><p className="text-xs text-[#748078]">{c.description||'Aucune description'} · ordre {c.sort_order}</p></div></div><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${c.is_active?'bg-[#e5f1e6] text-[#277251]':'bg-[#f1eee7] text-[#88877d]'}`}>{c.is_active?'Active':'Masquée'}</span><button onClick={()=>void toggleCategory(c)} className="btn-ghost px-3 py-2 text-xs" data-testid={`button-category-toggle-${c.key}`}>{c.is_active?'Désactiver':'Activer'}</button><button onClick={()=>setEditingCategory({...c})} className="btn-ghost px-3 py-2 text-xs" data-testid={`button-category-edit-${c.key}`}>Modifier</button><button onClick={()=>void removeCategory(c)} className="btn-ghost px-3 py-2 text-xs text-[#a34c3e]" data-testid={`button-category-delete-${c.key}`}>Supprimer</button></div></div>)}</div>}
      </section>}
      {tab==='settings'&&<SettingsPanel settings={settings} setSettings={setSettings} saving={saving} onSave={saveSettings}/>}
    </main>
    {editingCategory&&<CategoryDialog category={editingCategory} saving={saving} onClose={()=>setEditingCategory(null)} onSave={saveCategory}/>}
  </div>;
}

function StatCard({label,value,detail,icon,accent}:{label:string;value:number;detail:string;icon:ReactNode;accent:string}) { const shades:Record<string,string>={green:'bg-[#e5f1e6] text-[#277251]',gold:'bg-[#fff0cf] text-[#9a6c1d]',teal:'bg-[#e1f0ed] text-[#2e7a70]',coral:'bg-[#fce8df] text-[#a9573f]'};return <article className="rounded-2xl border border-[#ded9ce] bg-[#fffefa] p-5 shadow-sm"><div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-xl ${shades[accent]}`}>{icon}</div><p className="font-[var(--app-font-serif)] text-3xl font-extrabold tabular-nums">{value.toLocaleString('fr-FR')}</p><p className="mt-1 text-sm font-bold">{label}</p><p className="mt-1 text-xs text-[#78847c]">{detail}</p></article>; }

function SettingsPanel({settings,setSettings,saving,onSave}:{settings:Settings;setSettings:(v:Settings)=>void;saving:boolean;onSave:()=>void}) {
  const update=(key:keyof Settings,value:string|boolean)=>setSettings({...settings,[key]:value});
  const textField=(key:keyof Settings,label:string,placeholder='')=><label className="block"><span className="label-text">{label}</span><input data-testid={`input-setting-${key}`} className="input-field" value={String(settings[key]??'')} placeholder={placeholder} onChange={e=>update(key,e.target.value)}/></label>;
  const toggle=(key:keyof Settings,label:string,desc:string)=><label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#e8e3d7] bg-[#fcfaf4] p-4"><span><span className="block text-sm font-bold">{label}</span><span className="mt-1 block text-xs leading-5 text-[#748078]">{desc}</span></span><input data-testid={`toggle-setting-${key}`} type="checkbox" className="peer sr-only" checked={Boolean(settings[key])} onChange={e=>update(key,e.target.checked)}/><span aria-hidden className="relative h-6 w-11 shrink-0 rounded-full bg-[#d5d2c8] transition peer-checked:bg-[#23845f] after:absolute after:left-1 after:top-1 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-[#23845f]"/></label>;
  return <section className="space-y-5">
    <div className="rounded-[1.6rem] border border-[#ded9ce] bg-[#fffefa] p-5 sm:p-7"><div className="mb-5"><h2 className="font-[var(--app-font-serif)] text-xl font-extrabold">Identité de la plateforme</h2><p className="mt-1 text-sm text-[#748078]">Contenus et direction visuelle des écrans publics.</p></div><div className="grid gap-4 md:grid-cols-2">{textField('brand_name','Nom de marque')}{textField('slogan','Slogan')}{textField('landing_title','Titre d’accueil')}{textField('landing_description','Description d’accueil')}{textField('logo_url','URL du logo','https://…')}{textField('hero_image_url','URL de l’image principale','https://…')}<label className="block"><span className="label-text">Couleur principale</span><div className="flex gap-2"><input aria-label="Choisir la couleur principale" type="color" value={String(settings.primary_color)} onChange={e=>update('primary_color',e.target.value)} className="h-12 w-14 rounded-xl border border-[#ded9ce] bg-white p-1"/><input className="input-field" value={String(settings.primary_color)} onChange={e=>update('primary_color',e.target.value)}/></div></label><label className="block"><span className="label-text">Couleur d’accent</span><div className="flex gap-2"><input aria-label="Choisir la couleur d’accent" type="color" value={String(settings.accent_color)} onChange={e=>update('accent_color',e.target.value)} className="h-12 w-14 rounded-xl border border-[#ded9ce] bg-white p-1"/><input className="input-field" value={String(settings.accent_color)} onChange={e=>update('accent_color',e.target.value)}/></div></label></div></div>
    <div className="rounded-[1.6rem] border border-[#ded9ce] bg-[#fffefa] p-5 sm:p-7"><div className="mb-5"><h2 className="font-[var(--app-font-serif)] text-xl font-extrabold">Canaux & fonctionnalités</h2><p className="mt-1 text-sm text-[#748078]">Activez uniquement les fournisseurs réellement configurés.</p></div><div className="grid gap-3 md:grid-cols-3">{toggle('email_otp_enabled','Vérification e-mail','Autoriser les codes de vérification par e-mail.')}{toggle('whatsapp_otp_enabled','Vérification WhatsApp','Autoriser les codes WhatsApp lorsque le fournisseur est prêt.')}{toggle('urgent_alerts_enabled','Alertes prioritaires','Afficher la préférence d’alertes urgentes aux membres.')}</div><div className="mt-6 grid gap-4 md:grid-cols-2">{textField('whatsapp_phone_number_id','WhatsApp · Phone number ID')}{textField('whatsapp_template_name','WhatsApp · Nom du modèle')}{textField('whatsapp_template_language','WhatsApp · Langue du modèle','fr')}{textField('resend_from_email','E-mail expéditeur Resend','Opportunity Hub <bonjour@exemple.com>')}</div><div className="mt-5 rounded-xl border border-[#e7d8b6] bg-[#fff7e5] p-4"><p className="flex items-center gap-2 text-sm font-bold text-[#806021]"><CircleAlert size={16}/>État de configuration fournisseur</p><div className="mt-3 grid gap-2 text-xs sm:grid-cols-2"><ProviderStatus label="Envoi e-mail" ready={Boolean(settings.resend_from_email)} detail={settings.resend_from_email?'Expéditeur défini':'Expéditeur Resend à configurer'}/><ProviderStatus label="WhatsApp Business" ready={Boolean(settings.whatsapp_phone_number_id&&settings.whatsapp_template_name)} detail={settings.whatsapp_phone_number_id&&settings.whatsapp_template_name?'Identifiants et modèle définis':'Phone number ID et modèle requis'}/></div><p className="mt-3 text-[11px] leading-5 text-[#837656]">Les clés secrètes et jetons restent côté serveur. Cet écran n’affiche que les paramètres de connexion non sensibles.</p></div><div className="mt-6 flex justify-end"><button onClick={onSave} disabled={saving} className="btn-primary" data-testid="button-settings-save">{saving?<LoaderCircle size={16} className="animate-spin"/>:<Check size={16}/>} {saving?'Enregistrement…':'Enregistrer les paramètres'}</button></div></div>
  </section>;
}
function ProviderStatus({label,ready,detail}:{label:string;ready:boolean;detail:string}) {return <div className="flex items-center justify-between gap-3 rounded-lg bg-white/70 px-3 py-2.5"><span className="font-semibold text-[#5f6558]">{label}</span><span className={`text-right font-semibold ${ready?'text-[#277251]':'text-[#9a6c1d]'}`}>{ready?'Prêt':'À configurer'}<span className="block font-normal text-[#858374]">{detail}</span></span></div>}
function CategoryDialog({category,saving,onClose,onSave}:{category:Category;saving:boolean;onClose:()=>void;onSave:(v:Category)=>void}) {const [draft,setDraft]=useState(category);const set=(key:keyof Category,value:string|number|boolean)=>setDraft(current=>({...current,[key]:value}));return <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto bg-[#102d27]/55 p-4 backdrop-blur-sm" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><section role="dialog" aria-modal="true" aria-labelledby="category-dialog-title" className="my-auto w-full max-w-lg rounded-[1.5rem] border border-[#ded9ce] bg-[#fffefa] p-6 shadow-2xl"><div className="mb-5 flex items-start justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-[#23845f]">Catalogue</p><h2 id="category-dialog-title" className="mt-1 font-[var(--app-font-serif)] text-xl font-extrabold">{draft.id?'Modifier la catégorie':'Nouvelle catégorie'}</h2></div><button onClick={onClose} aria-label="Fermer" className="rounded-lg p-2 text-[#77847c] hover:bg-[#f0eee7]"><X size={18}/></button></div><div className="space-y-4"><label className="block"><span className="label-text">Clé unique</span><input data-testid="input-category-key" className="input-field" value={draft.key} disabled={Boolean(draft.id)} onChange={e=>set('key',e.target.value.toLowerCase().trim().replace(/\s+/g,'_'))} placeholder="ex. bourse"/></label><label className="block"><span className="label-text">Nom affiché</span><input data-testid="input-category-label" className="input-field" value={draft.label} onChange={e=>set('label',e.target.value)} placeholder="Bourses d’études"/></label><label className="block"><span className="label-text">Description</span><textarea data-testid="input-category-description" className="input-field min-h-20 resize-y" value={draft.description} onChange={e=>set('description',e.target.value)} placeholder="Décrivez cette catégorie."/></label><div className="grid grid-cols-2 gap-3"><label><span className="label-text">Icône</span><select data-testid="select-category-icon" className="input-field" value={draft.icon} onChange={e=>set('icon',e.target.value)}>{iconChoices.map(icon=><option key={icon}>{icon}</option>)}</select></label><label><span className="label-text">Ordre d’affichage</span><input data-testid="input-category-order" type="number" className="input-field" value={draft.sort_order} onChange={e=>set('sort_order',Number(e.target.value))}/></label></div><label className="flex items-center gap-3 rounded-xl bg-[#f3f1e9] p-3 text-sm font-semibold"><input data-testid="toggle-category-active" type="checkbox" checked={draft.is_active} onChange={e=>set('is_active',e.target.checked)} className="h-4 w-4 accent-[#23845f]"/>Visible dans les préférences</label></div><div className="mt-6 flex justify-end gap-2"><button className="btn-ghost" onClick={onClose}>Annuler</button><button data-testid="button-category-save" disabled={saving||!draft.key||!draft.label} className="btn-primary" onClick={()=>onSave(draft)}>{saving?<LoaderCircle size={16} className="animate-spin"/>:<Check size={16}/>}Enregistrer</button></div></section></div>}

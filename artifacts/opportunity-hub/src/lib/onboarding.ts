export interface ProfileData {
  firstName: string;
  lastName: string;
  email: string;
  country: string;
  region: string;
  city: string;
  neighborhood: string;
  educationLevel: string;
  fieldOfStudy: string;
}

export type ChannelKey = 'whatsapp' | 'email' | 'none';
export type Frequency = 'instant' | 'digest_day' | 'daily' | 'weekly';

export interface Preferences {
  channels: ChannelKey[];
  whatsappNumber: string;
  whatsappConsent: boolean;
  whatsappVerified: boolean;
  emailNotificationsEnabled: boolean;
  categories: string[];
  domains: string[];
  geoScopes: string[];
  countries: string[];
  formats: string[];
  frequency: Frequency;
  channelFrequencies: Partial<Record<ChannelKey, Frequency>>;
  startTime: string;
  endTime: string;
  timezone: string;
  receptionDays: number[];
  urgentAlerts: boolean;
  urgencyException: boolean;
  relevancePreferences: string[];
}

export const EMPTY_PREFERENCES: Preferences = {
  channels: [],
  whatsappNumber: '',
  whatsappConsent: false,
  whatsappVerified: false,
  emailNotificationsEnabled: false,
  categories: [],
  domains: [],
  geoScopes: [],
  countries: [],
  formats: [],
  frequency: 'daily',
  channelFrequencies: {},
  startTime: '07:00',
  endTime: '21:00',
  timezone: 'Africa/Lome',
  receptionDays: [1, 2, 3, 4, 5, 6, 0],
  urgentAlerts: false,
  urgencyException: false,
  relevancePreferences: [],
};

export const CATEGORIES = [
  { key: 'emploi', label: 'Emploi', icon: 'Briefcase' },
  { key: 'stage', label: 'Stage', icon: 'GraduationCap' },
  { key: 'bourse', label: 'Bourse d\u2019études', icon: 'PiggyBank' },
  { key: 'formation', label: 'Formation', icon: 'BookOpen' },
  { key: 'certification', label: 'Certification', icon: 'BadgeCheck' },
  { key: 'concours', label: 'Concours', icon: 'FileText' },
  { key: 'hackathon', label: 'Hackathon', icon: 'Code2' },
  { key: 'appel_projets', label: 'Appel à projets', icon: 'FolderKanban' },
  { key: 'sponsoring', label: 'Appel à sponsoring', icon: 'Handshake' },
  { key: 'subvention', label: 'Subvention', icon: 'Coins' },
  { key: 'financement', label: 'Financement', icon: 'Banknote' },
  { key: 'entrepreneuriat', label: 'Entrepreneuriat', icon: 'Lightbulb' },
  { key: 'incubation', label: 'Incubation', icon: 'Egg' },
  { key: 'acceleration', label: 'Accélération', icon: 'Rocket' },
  { key: 'volontariat', label: 'Volontariat', icon: 'HeartHandshake' },
  { key: 'conferences', label: 'Conférences', icon: 'Mic' },
  { key: 'evenements', label: 'Événements', icon: 'CalendarDays' },
  { key: 'recherche', label: 'Recherche académique', icon: 'FlaskConical' },
  { key: 'autres', label: 'Autres opportunités', icon: 'Sparkles' },
] as const;

export const DOMAINS = [
  { key: 'informatique', label: 'Informatique' },
  { key: 'ia', label: 'Intelligence artificielle' },
  { key: 'data', label: 'Data science' },
  { key: 'technologie', label: 'Technologie' },
  { key: 'education', label: 'Éducation' },
  { key: 'sante', label: 'Santé' },
  { key: 'agriculture', label: 'Agriculture' },
  { key: 'environnement', label: 'Environnement' },
  { key: 'entrepreneuriat', label: 'Entrepreneuriat' },
  { key: 'finance', label: 'Finance' },
  { key: 'economie', label: 'Économie' },
  { key: 'ingenierie', label: 'Ingénierie' },
  { key: 'sciences', label: 'Sciences' },
  { key: 'communication', label: 'Communication' },
  { key: 'droit', label: 'Droit' },
  { key: 'gouvernance', label: 'Gouvernance' },
  { key: 'humanitaire', label: 'Humanitaire' },
  { key: 'culture', label: 'Culture' },
  { key: 'innovation', label: 'Innovation' },
  { key: 'developpement_durable', label: 'Développement durable' },
  { key: 'recherche', label: 'Recherche' },
  { key: 'autres', label: 'Autres' },
] as const;

export const GEO_SCOPES = [
  { key: 'mon_pays', label: 'Mon pays', icon: 'MapPin' },
  { key: 'ma_region', label: 'Ma région', icon: 'Map' },
  { key: 'mon_continent', label: 'Mon continent', icon: 'Globe2' },
  { key: 'afrique', label: 'Afrique', icon: 'Globe' },
  { key: 'international', label: 'International', icon: 'Plane' },
  { key: 'monde', label: 'Partout dans le monde', icon: 'Earth' },
] as const;

export const FORMATS = [
  { key: 'online', label: 'En ligne', icon: 'Monitor' },
  { key: 'in_person', label: 'En présentiel', icon: 'Users' },
  { key: 'hybrid', label: 'Hybride', icon: 'Shuffle' },
] as const;

export const FREQUENCIES = [
  { key: 'instant', label: 'Dès que détectée', desc: 'Recevez chaque opportunité dès sa détection', icon: 'Zap' },
  { key: 'digest_day', label: 'Regroupement plusieurs fois par jour', desc: 'Des envois groupés répartis dans la journée', icon: 'Layers' },
  { key: 'daily', label: 'Une fois par jour', desc: 'Un résumé quotidien à heure fixe', icon: 'CalendarClock' },
  { key: 'weekly', label: 'Résumé hebdomadaire', desc: 'Une synthèse chaque semaine', icon: 'CalendarRange' },
] as const;

export const RELEVANCE_OPTIONS = [
  { key: 'gratuites', label: 'Gratuites' },
  { key: 'remunerees', label: 'Rémunérées' },
  { key: 'avec_financement', label: 'Avec financement' },
  { key: 'debutants', label: 'Ouvertes aux débutants' },
  { key: 'sans_experience', label: 'Sans expérience obligatoire' },
  { key: 'etudiants', label: 'Accessibles aux étudiants' },
  { key: 'jeunes_diplomes', label: 'Accessibles aux jeunes diplômés' },
  { key: 'internationales', label: 'Internationales' },
  { key: 'mon_pays', label: 'Accessibles à mon pays' },
] as const;

export const COUNTRIES = [
  'Togo', 'Bénin', 'Ghana', 'Côte d\u2019Ivoire', 'Nigeria', 'Sénégal',
  'Burkina Faso', 'Mali', 'Cameroun', 'Gabon', 'Congo', 'RD Congo',
  'Guinée', 'Niger', 'Tchad', 'Maroc', 'Algérie', 'Tunisie', 'Égypte',
  'Kenya', 'Rwanda', 'France', 'Belgique', 'Canada', 'États-Unis', 'Autre',
] as const;

export const TIMEZONES = [
  'Africa/Lome', 'Africa/Abidjan', 'Africa/Lagos', 'Africa/Accra',
  'Africa/Dakar', 'Africa/Casablanca', 'Africa/Cairo', 'Africa/Nairobi',
  'Europe/Paris', 'Europe/Brussels', 'America/New_York', 'America/Toronto',
  'UTC',
] as const;

export const DAY_LABELS = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

export function labelFor(
  list: readonly { key: string; label: string }[],
  key: string
): string {
  return list.find((item) => item.key === key)?.label ?? key;
}

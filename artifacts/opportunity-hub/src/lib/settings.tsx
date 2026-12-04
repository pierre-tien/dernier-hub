import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { supabase } from '@/lib/supabase';

export const AUTHORIZED_ADMIN_EMAIL = 'pierretchalla41@gmail.com';

export interface AppSettings {
  brand_name: string;
  slogan: string;
  landing_title: string;
  landing_description: string;
  hero_badge_text: string;
  logo_url: string;
  hero_image_url: string;
  primary_color: string;
  accent_color: string;
  background_color: string;
  surface_color: string;
  text_color: string;
  font_family: string;
  bold_headings: boolean;
  border_radius: string;
  intro_motion_enabled: boolean;
  intro_duration_ms: number;
  email_otp_enabled: boolean;
  whatsapp_otp_enabled: boolean;
  whatsapp_channel_enabled: boolean;
  email_channel_enabled: boolean;
  urgent_alerts_enabled: boolean;
  registration_enabled: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
  ai_suggestions_enabled: boolean;
  opportunities_feed_enabled: boolean;
  saved_opportunities_enabled: boolean;
  profile_editing_enabled: boolean;
  export_preferences_enabled: boolean;
  whatsapp_phone_number_id: string;
  whatsapp_template_name: string;
  whatsapp_template_language: string;
  resend_from_email: string;
  [key: string]: string | number | boolean | undefined;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  brand_name: 'OPPORTUNITY HUB',
  slogan: 'Révélez votre potentiel. Saisissez chaque opportunité.',
  landing_title: 'Votre avenir mérite mieux qu’une simple recherche.',
  landing_description:
    'Bourses d’études, emplois, stages et financements ciblés. Les meilleures opportunités livrées au bon moment sur vos canaux.',
  hero_badge_text: 'POUR LES TALENTS D’AFRIQUE & DU MONDE',
  logo_url: '',
  hero_image_url: '',
  primary_color: '#059669',
  accent_color: '#F59E0B',
  background_color: '#FFFFFF',
  surface_color: '#F8FAFC',
  text_color: '#0F172A',
  font_family: 'Manrope',
  bold_headings: true,
  border_radius: 'rounded',
  intro_motion_enabled: true,
  intro_duration_ms: 2600,
  email_otp_enabled: true,
  whatsapp_otp_enabled: true,
  whatsapp_channel_enabled: true,
  email_channel_enabled: true,
  urgent_alerts_enabled: true,
  registration_enabled: true,
  maintenance_mode: false,
  maintenance_message: 'Plateforme en cours de mise à jour. Nous revenons très vite.',
  ai_suggestions_enabled: true,
  opportunities_feed_enabled: true,
  saved_opportunities_enabled: true,
  profile_editing_enabled: true,
  export_preferences_enabled: true,
  whatsapp_phone_number_id: '',
  whatsapp_template_name: '',
  whatsapp_template_language: 'fr',
  resend_from_email: '',
};

const CACHE_KEY = 'oh_app_settings_v2';

function applyCssVariables(s: AppSettings) {
  const root = document.documentElement;
  root.style.setProperty('--oh-primary', s.primary_color || '#059669');
  root.style.setProperty('--oh-accent', s.accent_color || '#F59E0B');
  root.style.setProperty('--oh-bg', s.background_color || '#FFFFFF');
  root.style.setProperty('--oh-surface', s.surface_color || '#F8FAFC');
  root.style.setProperty('--oh-text', s.text_color || '#0F172A');

  const fontMap: Record<string, string> = {
    Manrope: "'Manrope', sans-serif",
    'Plus Jakarta Sans': "'Plus Jakarta Sans', sans-serif",
    Outfit: "'Outfit', sans-serif",
    Inter: "'Inter', sans-serif",
  };
  const chosenFont = fontMap[s.font_family] ?? "'Manrope', sans-serif";
  root.style.setProperty('--app-font-serif', chosenFont);
  root.style.setProperty('--app-font-sans', chosenFont);

  const radiusMap: Record<string, string> = {
    sharp: '0.5rem',
    rounded: '1rem',
    pill: '1.5rem',
  };
  root.style.setProperty('--radius', radiusMap[s.border_radius] ?? '1rem');
  root.dataset.boldHeadings = s.bold_headings ? 'true' : 'false';

  if (s.brand_name) {
    document.title = s.brand_name;
  }
}

interface AppSettingsContextValue {
  settings: AppSettings;
  loading: boolean;
  refreshSettings: () => Promise<void>;
  setLocalSettings: (next: AppSettings) => void;
}

const AppSettingsContext = createContext<AppSettingsContextValue>({
  settings: DEFAULT_APP_SETTINGS,
  loading: false,
  refreshSettings: async () => {},
  setLocalSettings: () => {},
});

export function AppSettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = { ...DEFAULT_APP_SETTINGS, ...JSON.parse(cached) };
        applyCssVariables(parsed);
        return parsed;
      }
    } catch {
      // Ignore invalid cache
    }
    applyCssVariables(DEFAULT_APP_SETTINGS);
    return DEFAULT_APP_SETTINGS;
  });
  const [loading, setLoading] = useState(true);

  const setLocalSettings = useCallback((next: AppSettings) => {
    const merged = { ...DEFAULT_APP_SETTINGS, ...next };
    setSettings(merged);
    applyCssVariables(merged);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(merged));
    } catch {
      // Ignore storage quota errors
    }
  }, []);

  const refreshSettings = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('app_settings')
        .select('*')
        .limit(1)
        .maybeSingle();
      if (data) {
        setLocalSettings({ ...DEFAULT_APP_SETTINGS, ...(data as Partial<AppSettings>) });
      }
    } catch {
      // Keep defaults/cache
    } finally {
      setLoading(false);
    }
  }, [setLocalSettings]);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  return (
    <AppSettingsContext.Provider
      value={{ settings, loading, refreshSettings, setLocalSettings }}
    >
      {children}
    </AppSettingsContext.Provider>
  );
}

export function useAppSettings() {
  return useContext(AppSettingsContext);
}

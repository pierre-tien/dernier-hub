-- Pro design controls, feature flags, opportunities feed & saved bookmarks

ALTER TABLE public.app_settings
  ADD COLUMN IF NOT EXISTS background_color text NOT NULL DEFAULT '#FFFFFF',
  ADD COLUMN IF NOT EXISTS surface_color text NOT NULL DEFAULT '#F8FAFC',
  ADD COLUMN IF NOT EXISTS text_color text NOT NULL DEFAULT '#0F172A',
  ADD COLUMN IF NOT EXISTS font_family text NOT NULL DEFAULT 'Manrope',
  ADD COLUMN IF NOT EXISTS bold_headings boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS border_radius text NOT NULL DEFAULT 'rounded',
  ADD COLUMN IF NOT EXISTS hero_badge_text text NOT NULL DEFAULT 'POUR LES TALENTS D''AFRIQUE & DU MONDE',
  ADD COLUMN IF NOT EXISTS intro_motion_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS intro_duration_ms integer NOT NULL DEFAULT 2600,
  ADD COLUMN IF NOT EXISTS whatsapp_channel_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_channel_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS registration_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS maintenance_mode boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS maintenance_message text NOT NULL DEFAULT 'Plateforme en cours de mise à jour. Nous revenons très vite.',
  ADD COLUMN IF NOT EXISTS ai_suggestions_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS opportunities_feed_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS saved_opportunities_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS profile_editing_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS export_preferences_enabled boolean NOT NULL DEFAULT true;

UPDATE public.app_settings
SET
  brand_name = COALESCE(NULLIF(brand_name, ''), 'OPPORTUNITY HUB'),
  slogan = COALESCE(NULLIF(slogan, ''), 'Révélez votre potentiel. Saisissez chaque opportunité.'),
  primary_color = CASE WHEN primary_color IN ('#0B7657', '#23845f') THEN '#059669' ELSE primary_color END,
  accent_color = CASE WHEN accent_color IN ('#E9A43B', '#f3c968') THEN '#F59E0B' ELSE accent_color END
WHERE id = true;

CREATE TABLE IF NOT EXISTS public.opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(trim(title)) >= 3),
  organization text NOT NULL DEFAULT '',
  category_key text NOT NULL DEFAULT 'emploi',
  domain_key text NOT NULL DEFAULT 'informatique',
  country text NOT NULL DEFAULT 'International',
  format text NOT NULL DEFAULT 'online' CHECK (format IN ('online', 'in_person', 'hybrid')),
  summary text NOT NULL DEFAULT '',
  reward_or_funding text NOT NULL DEFAULT '',
  deadline timestamptz,
  application_url text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  is_urgent boolean NOT NULL DEFAULT false,
  is_featured boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.saved_opportunities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  opportunity_id uuid NOT NULL REFERENCES public.opportunities(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'saved' CHECK (status IN ('saved', 'in_progress', 'applied')),
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, opportunity_id)
);

ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_opportunities ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.opportunities TO anon, authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON public.opportunities TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.saved_opportunities TO authenticated, service_role;

DROP POLICY IF EXISTS "Public can read active opportunities" ON public.opportunities;
CREATE POLICY "Public can read active opportunities"
ON public.opportunities FOR SELECT
TO anon, authenticated
USING (is_active);

DROP POLICY IF EXISTS "Admin can read all opportunities" ON public.opportunities;
CREATE POLICY "Admin can read all opportunities"
ON public.opportunities FOR SELECT
TO authenticated
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "Only admin can manage opportunities" ON public.opportunities;
CREATE POLICY "Only admin can manage opportunities"
ON public.opportunities FOR ALL
TO authenticated
USING (public.is_current_user_admin())
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "Users can manage own saved opportunities" ON public.saved_opportunities;
CREATE POLICY "Users can manage own saved opportunities"
ON public.saved_opportunities FOR ALL
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

INSERT INTO public.opportunities (
  id, title, organization, category_key, domain_key, country, format,
  summary, reward_or_funding, deadline, application_url, is_urgent, is_featured, is_active
)
SELECT * FROM (
  VALUES
    (
      '11111111-1111-4111-8111-111111111101'::uuid,
      'Bourse d’Excellence Master Afrique de l’Ouest & Europe',
      'Fondation Horizon Talents',
      'bourse',
      'ia',
      'International',
      'in_person',
      'Programme de bourses complètes couvrant les frais de scolarité, le billet d’avion et une allocation mensuelle pour les étudiants en IA, Data et Ingénierie.',
      '100% financée · 1 200 €/mois',
      now() + interval '12 days',
      'https://opportunity-hub.org/bourses/horizon-talents',
      true,
      true,
      true
    ),
    (
      '11111111-1111-4111-8111-111111111102'::uuid,
      'Hackathon Innovation Fintech & Mobile Money UEMOA',
      'West Africa Tech Alliance',
      'hackathon',
      'informatique',
      'Togo',
      'hybrid',
      '48 heures pour concevoir des solutions de paiement inclusives. Ouvert aux développeurs, designers et porteurs de projets.',
      'Prix de 15 000 000 FCFA + Incubation',
      now() + interval '6 days',
      'https://opportunity-hub.org/hackathons/fintech-uemoa',
      true,
      true,
      true
    ),
    (
      '11111111-1111-4111-8111-111111111103'::uuid,
      'Développeur Full-Stack React / Node.js (Remote)',
      'Kora Digital Labs',
      'emploi',
      'technologie',
      'Afrique',
      'online',
      'Rejoignez une équipe produit distribuée construisant des plateformes éducatives et financières à fort impact en Afrique francophone.',
      'CDI · Rémunération compétitive',
      now() + interval '25 days',
      'https://opportunity-hub.org/emplois/kora-fullstack',
      false,
      true,
      true
    ),
    (
      '11111111-1111-4111-8111-111111111104'::uuid,
      'Fonds d’Amorçage Jeunes Entrepreneurs Verts',
      'GreenImpact Africa',
      'subvention',
      'developpement_durable',
      'Côte d’Ivoire',
      'hybrid',
      'Subvention non-dilutive et mentorat sur 6 mois pour les startups agricoles, énergies propres et économie circulaire.',
      'Jusqu’à 25 000 USD',
      now() + interval '19 days',
      'https://opportunity-hub.org/subventions/greenimpact',
      false,
      false,
      true
    ),
    (
      '11111111-1111-4111-8111-111111111105'::uuid,
      'Stage Professionnel Data Analyst & BI (6 mois)',
      'AfriData Insights',
      'stage',
      'data',
      'Sénégal',
      'hybrid',
      'Stage rémunéré avec possibilité d’embauche pour jeunes diplômés passionnés par la visualisation de données et l’analyse prédictive.',
      'Gratification + Attestation',
      now() + interval '9 days',
      'https://opportunity-hub.org/stages/afridata-bi',
      true,
      false,
      true
    ),
    (
      '11111111-1111-4111-8111-111111111106'::uuid,
      'Certification Cloud & Cybersécurité Gratuite',
      'Campus Numérique Francophone',
      'certification',
      'informatique',
      'Partout dans le monde',
      'online',
      'Parcours intensif certifiant de 8 semaines avec examens pris en charge et accompagnement carrière.',
      '100% Gratuite · Certifiée',
      now() + interval '30 days',
      'https://opportunity-hub.org/formations/cloud-cyber',
      false,
      false,
      true
    )
) AS seed(id, title, organization, category_key, domain_key, country, format, summary, reward_or_funding, deadline, application_url, is_urgent, is_featured, is_active)
WHERE NOT EXISTS (SELECT 1 FROM public.opportunities LIMIT 1);

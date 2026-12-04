-- Public branding and delivery configuration. These values are identifiers,
-- not provider credentials; provider credentials remain managed by Replit.
CREATE TABLE IF NOT EXISTS public.app_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id = true),
  brand_name text NOT NULL DEFAULT 'OPPORTUNITY HUB',
  slogan text NOT NULL DEFAULT 'Les opportunités qui font avancer votre avenir.',
  landing_title text NOT NULL DEFAULT 'Votre prochaine opportunité commence ici.',
  landing_description text NOT NULL DEFAULT 'Bourses, emplois, stages et formations adaptés à votre parcours.',
  logo_url text NOT NULL DEFAULT '',
  hero_image_url text NOT NULL DEFAULT '',
  primary_color text NOT NULL DEFAULT '#0B7657' CHECK (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color text NOT NULL DEFAULT '#E9A43B' CHECK (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  email_otp_enabled boolean NOT NULL DEFAULT true,
  whatsapp_otp_enabled boolean NOT NULL DEFAULT true,
  urgent_alerts_enabled boolean NOT NULL DEFAULT true,
  whatsapp_phone_number_id text NOT NULL DEFAULT '',
  whatsapp_template_name text NOT NULL DEFAULT '',
  whatsapp_template_language text NOT NULL DEFAULT 'fr',
  resend_from_email text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_settings (id)
VALUES (true)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.opportunity_categories (
  key text PRIMARY KEY CHECK (key ~ '^[a-z0-9_]+$'),
  label text NOT NULL CHECK (length(trim(label)) BETWEEN 2 AND 80),
  icon text NOT NULL DEFAULT 'Sparkles',
  description text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.opportunity_categories (key, label, icon, sort_order)
VALUES
  ('emploi', 'Emploi', 'Briefcase', 10),
  ('stage', 'Stage', 'GraduationCap', 20),
  ('bourse', 'Bourse d’études', 'PiggyBank', 30),
  ('formation', 'Formation', 'BookOpen', 40),
  ('certification', 'Certification', 'BadgeCheck', 50),
  ('concours', 'Concours', 'FileText', 60),
  ('hackathon', 'Hackathon', 'Code2', 70),
  ('appel_projets', 'Appel à projets', 'FolderKanban', 80),
  ('sponsoring', 'Appel à sponsoring', 'Handshake', 90),
  ('subvention', 'Subvention', 'Coins', 100),
  ('financement', 'Financement', 'Banknote', 110),
  ('entrepreneuriat', 'Entrepreneuriat', 'Lightbulb', 120),
  ('incubation', 'Incubation', 'Egg', 130),
  ('acceleration', 'Accélération', 'Rocket', 140),
  ('volontariat', 'Volontariat', 'HeartHandshake', 150),
  ('conferences', 'Conférences', 'Mic', 160),
  ('evenements', 'Événements', 'CalendarDays', 170),
  ('recherche', 'Recherche académique', 'FlaskConical', 180),
  ('autres', 'Autres opportunités', 'Sparkles', 190)
ON CONFLICT (key) DO NOTHING;

ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunity_categories ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.app_settings TO anon, authenticated, service_role;
GRANT UPDATE ON public.app_settings TO authenticated, service_role;
GRANT SELECT ON public.opportunity_categories TO anon, authenticated, service_role;
GRANT INSERT, UPDATE, DELETE ON public.opportunity_categories TO authenticated, service_role;

DROP POLICY IF EXISTS "Public can read app settings" ON public.app_settings;
CREATE POLICY "Public can read app settings"
ON public.app_settings FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "Only the site administrator can update app settings" ON public.app_settings;
CREATE POLICY "Only the site administrator can update app settings"
ON public.app_settings FOR UPDATE
TO authenticated
USING (public.is_current_user_admin())
WITH CHECK (public.is_current_user_admin());

DROP POLICY IF EXISTS "Public can read active opportunity categories" ON public.opportunity_categories;
CREATE POLICY "Public can read active opportunity categories"
ON public.opportunity_categories FOR SELECT
TO anon, authenticated
USING (is_active);

DROP POLICY IF EXISTS "Administrator can read all opportunity categories" ON public.opportunity_categories;
CREATE POLICY "Administrator can read all opportunity categories"
ON public.opportunity_categories FOR SELECT
TO authenticated
USING (public.is_current_user_admin());

DROP POLICY IF EXISTS "Only the site administrator can manage categories" ON public.opportunity_categories;
CREATE POLICY "Only the site administrator can manage categories"
ON public.opportunity_categories FOR ALL
TO authenticated
USING (public.is_current_user_admin())
WITH CHECK (public.is_current_user_admin());

-- The single administrator is authenticated by the verified Supabase identity,
-- not by a password stored in application code or a client-writable profile flag.
CREATE OR REPLACE FUNCTION public.is_current_user_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    lower(auth.jwt() ->> 'email') = 'pierretchalla41@gmail.com'
    AND COALESCE((auth.jwt() ->> 'email_verified')::boolean, false),
    false
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_current_user_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_current_user_admin() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_admin_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_current_user_admin() THEN
    RETURN jsonb_build_object('authorized', false);
  END IF;

  SELECT jsonb_build_object(
    'authorized', true,
    'total_users', (SELECT count(*) FROM public.profiles),
    'completed_setups', (
      SELECT count(*) FROM public.reception_preferences WHERE setup_completed
    ),
    'whatsapp_verified', (
      SELECT count(*) FROM public.reception_preferences WHERE whatsapp_verified
    ),
    'email_enabled', (
      SELECT count(*) FROM public.reception_preferences WHERE email_notifications_enabled
    ),
    'users', (
      SELECT COALESCE(jsonb_agg(u ORDER BY u.created_at DESC), '[]'::jsonb)
      FROM (
        SELECT
          p.id,
          p.first_name,
          p.last_name,
          p.email,
          p.country,
          p.city,
          p.education_level,
          p.field_of_study,
          p.onboarding_completed,
          p.created_at,
          rp.channels,
          rp.whatsapp_number,
          rp.whatsapp_verified,
          rp.email_notifications_enabled,
          rp.categories,
          rp.domains,
          rp.frequency,
          rp.setup_completed
        FROM public.profiles p
        LEFT JOIN public.reception_preferences rp ON rp.user_id = p.id
      ) u
    )
  )
  INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_admin_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_overview() TO authenticated;

ALTER TABLE public.channel_verification_codes
  ADD COLUMN IF NOT EXISTS failed_attempts integer NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.prepare_channel_verification_code(
  p_channel text,
  p_target text,
  p_code_hash text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user uuid := auth.uid();
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;
  IF p_channel NOT IN ('email', 'whatsapp')
    OR p_code_hash !~ '^[0-9a-f]{64}$'
    OR p_target IS NULL
  THEN
    RETURN 'invalid';
  END IF;

  IF p_channel = 'email' AND (
    lower(p_target) <> lower(COALESCE(auth.jwt() ->> 'email', ''))
    OR NOT COALESCE((auth.jwt() ->> 'email_verified')::boolean, false)
  ) THEN
    RETURN 'invalid';
  END IF;

  IF p_channel = 'whatsapp' AND p_target !~ '^\+[1-9][0-9]{7,14}$' THEN
    RETURN 'invalid';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext(v_user::text),
    hashtext(lower(p_channel || ':' || p_target))
  );

  IF EXISTS (
    SELECT 1
    FROM public.channel_verification_codes
    WHERE user_id = v_user
      AND channel = p_channel
      AND lower(target) = lower(p_target)
      AND created_at > now() - interval '60 seconds'
  ) THEN
    RETURN 'rate_limited';
  END IF;

  UPDATE public.channel_verification_codes
  SET consumed_at = now()
  WHERE user_id = v_user
    AND channel = p_channel
    AND lower(target) = lower(p_target)
    AND consumed_at IS NULL;

  INSERT INTO public.channel_verification_codes (
    user_id, channel, target, code_hash, failed_attempts
  )
  VALUES (v_user, p_channel, p_target, p_code_hash, 0);

  RETURN 'ready';
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_channel_verification_code(
  p_channel text,
  p_target text,
  p_code_hash text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.channel_verification_codes
  SET consumed_at = now()
  WHERE user_id = auth.uid()
    AND channel = p_channel
    AND lower(target) = lower(p_target)
    AND code_hash = p_code_hash
    AND consumed_at IS NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_channel_verification_hash(
  p_channel text,
  p_target text,
  p_code_hash text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_code public.channel_verification_codes%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL
    OR p_channel NOT IN ('email', 'whatsapp')
    OR p_code_hash !~ '^[0-9a-f]{64}$'
  THEN
    RETURN false;
  END IF;

  SELECT *
  INTO v_code
  FROM public.channel_verification_codes
  WHERE user_id = auth.uid()
    AND channel = p_channel
    AND lower(target) = lower(p_target)
    AND consumed_at IS NULL
  ORDER BY created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  IF v_code.expires_at <= now() OR v_code.failed_attempts >= 5 THEN
    UPDATE public.channel_verification_codes
    SET consumed_at = now()
    WHERE id = v_code.id;
    RETURN false;
  END IF;

  IF v_code.code_hash <> p_code_hash THEN
    UPDATE public.channel_verification_codes
    SET failed_attempts = failed_attempts + 1,
        consumed_at = CASE WHEN failed_attempts + 1 >= 5 THEN now() ELSE NULL END
    WHERE id = v_code.id;
    RETURN false;
  END IF;

  UPDATE public.channel_verification_codes
  SET consumed_at = now()
  WHERE id = v_code.id;

  INSERT INTO public.channel_verifications (user_id, channel, target)
  VALUES (auth.uid(), p_channel, p_target)
  ON CONFLICT (user_id, channel, lower(target))
  DO UPDATE SET target = EXCLUDED.target, verified_at = now();

  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.prepare_channel_verification_code(text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.cancel_channel_verification_code(text, text, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.claim_channel_verification_hash(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.prepare_channel_verification_code(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_channel_verification_code(text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_channel_verification_hash(text, text, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.finalize_channel_setup(
  p_channels jsonb,
  p_whatsapp_number text,
  p_email_enabled boolean,
  p_frequency text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_whatsapp_verified boolean;
  v_email_verified boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM public.channel_verifications
    WHERE user_id = auth.uid()
      AND channel = 'whatsapp'
      AND lower(target) = lower(COALESCE(p_whatsapp_number, ''))
  ) INTO v_whatsapp_verified;

  SELECT EXISTS (
    SELECT 1 FROM public.channel_verifications
    WHERE user_id = auth.uid()
      AND channel = 'email'
      AND lower(target) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  ) INTO v_email_verified;

  UPDATE public.reception_preferences
  SET channels = p_channels,
      whatsapp_number = p_whatsapp_number,
      whatsapp_consent = EXISTS (
        SELECT 1 FROM public.channel_consents
        WHERE user_id = auth.uid() AND channel = 'whatsapp' AND consent
      ),
      whatsapp_verified = v_whatsapp_verified,
      email_notifications_enabled = COALESCE(p_email_enabled, false) AND v_email_verified,
      frequency = COALESCE(p_frequency, 'daily'),
      updated_at = now()
  WHERE user_id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION public.finalize_channel_setup(jsonb, text, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.finalize_channel_setup(jsonb, text, boolean, text) TO authenticated;

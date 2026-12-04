/*
# Restrict client-writable verification columns

1. Security changes
- Revoke table-level UPDATE on `reception_preferences` from `authenticated`.
- Re-grant UPDATE only on the columns the user legitimately edits from the UI.
  The verification flags (`whatsapp_verified`, `whatsapp_consent`) and the
  channel list leave client control: verified state now comes exclusively from
  the `channel_verifications` table, and consent/activation is set through the
  SECURITY DEFINER function below.
- Add `set_channel_consent(p_channel, p_consent)`: SECURITY DEFINER function,
  authenticated-only, that stores the user's explicit consent per channel in
  `channel_consents` (new table, RLS owner-scoped, service_role full grants).
  Consent cannot be forged by writing another column.
- Add `finalize_channel_setup(p_channels jsonb, p_whatsapp_number text,
  p_email_enabled boolean, p_frequency text)`: SECURITY DEFINER, authenticated
  only, that writes the channel configuration at confirmation time. It computes
  `whatsapp_verified`/effective activation from `channel_verifications`
  server-side — the browser never sets those flags.

2. Notes
- No data is removed; only privileges change, in line with the least-privilege
  column grant pattern. Re-runnable.
*/

CREATE TABLE IF NOT EXISTS channel_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  consent boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, channel)
);

ALTER TABLE channel_consents ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON channel_consents TO authenticated, service_role;
GRANT ALL ON channel_consents TO service_role;

DROP POLICY IF EXISTS "Users can view own consents" ON channel_consents;
CREATE POLICY "Users can view own consents"
ON channel_consents FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

REVOKE UPDATE ON reception_preferences FROM authenticated;
GRANT UPDATE (
  categories, domains, geo_scopes, countries, formats, frequency,
  channel_frequencies, start_time, end_time, timezone, reception_days,
  urgent_alerts, urgency_exception, relevance_preferences, setup_completed,
  updated_at
) ON reception_preferences TO authenticated;

CREATE OR REPLACE FUNCTION set_channel_consent(
  p_channel text,
  p_consent boolean
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF p_channel NOT IN ('email', 'whatsapp') THEN
    RAISE EXCEPTION 'Invalid channel';
  END IF;
  INSERT INTO channel_consents (user_id, channel, consent)
  VALUES (auth.uid(), p_channel, p_consent)
  ON CONFLICT (user_id, channel)
  DO UPDATE SET consent = EXCLUDED.consent, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION finalize_channel_setup(
  p_channels jsonb,
  p_whatsapp_number text,
  p_email_enabled boolean,
  p_frequency text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_whatsapp_verified boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM channel_verifications
    WHERE user_id = auth.uid() AND channel = 'whatsapp'
  ) INTO v_whatsapp_verified;

  UPDATE reception_preferences
  SET channels = p_channels,
      whatsapp_number = p_whatsapp_number,
      whatsapp_consent = EXISTS (
        SELECT 1 FROM channel_consents
        WHERE user_id = auth.uid() AND channel = 'whatsapp' AND consent
      ),
      whatsapp_verified = v_whatsapp_verified,
      email_notifications_enabled = COALESCE(p_email_enabled, false)
        AND EXISTS (
          SELECT 1 FROM channel_verifications
          WHERE user_id = auth.uid() AND channel = 'email'
        ),
      frequency = COALESCE(p_frequency, 'daily'),
      updated_at = now()
  WHERE user_id = auth.uid();
END;
$$;

REVOKE EXECUTE ON FUNCTION set_channel_consent FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION set_channel_consent TO authenticated;

REVOKE EXECUTE ON FUNCTION finalize_channel_setup FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION finalize_channel_setup TO authenticated;

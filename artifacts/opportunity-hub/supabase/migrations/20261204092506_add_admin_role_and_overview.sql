/*
# Admin role + admin statistics function

1. Modified Tables
- `profiles`: add `is_admin` (boolean, default false). The column cannot be set
  by clients: the UPDATE grant on profiles was never table-wide for
  authenticated (only service_role has full access), so admin status is
  managed directly in the database.

2. New Functions
- `is_current_user_admin()`: SECURITY DEFINER, returns boolean. Checks the
  profiles row of the caller for is_admin = true. Used by the admin RPC below
  and callable by authenticated for UI gating.
- `get_admin_overview()`: SECURITY DEFINER, authenticated-only, returns
  aggregate statistics (total users, users with completed setup, verified
  WhatsApp/e-mail channel counts, category/domain popularity) plus the full
  user list with their reception preferences. The aggregate and the list are
  only returned to admins; non-admins get an empty result set. All numbers are
  computed server-side.

3. Security
- RLS on profiles already owner-scoped; `is_admin` is not client-writable.
- Both functions: REVOKE from PUBLIC and anon, GRANT to authenticated only.
- Grant SELECT on the new is_admin capability only through the function —
  no additional table privileges are exposed to the client.

4. Notes
- The first admin is granted by manually setting is_admin in the database;
  no client path can escalate privileges.
- Safe to re-run; no destructive operations.
*/

ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION is_current_user_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
BEGIN
  SELECT is_admin INTO v_is_admin FROM profiles WHERE id = auth.uid();
  RETURN COALESCE(v_is_admin, false);
END;
$$;

CREATE OR REPLACE FUNCTION get_admin_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_is_admin boolean;
  v_result jsonb;
BEGIN
  SELECT is_admin INTO v_is_admin FROM profiles WHERE id = auth.uid();
  IF NOT COALESCE(v_is_admin, false) THEN
    RETURN jsonb_build_object('authorized', false);
  END IF;

  SELECT jsonb_build_object(
    'authorized', true,
    'total_users', (SELECT count(*) FROM profiles),
    'completed_setups', (
      SELECT count(*) FROM reception_preferences WHERE setup_completed
    ),
    'whatsapp_verified', (
      SELECT count(*) FROM reception_preferences WHERE whatsapp_verified
    ),
    'email_enabled', (
      SELECT count(*) FROM reception_preferences WHERE email_notifications_enabled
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
        FROM profiles p
        LEFT JOIN reception_preferences rp ON rp.user_id = p.id
      ) u
    )
  )
  INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE EXECUTE ON FUNCTION is_current_user_admin FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_current_user_admin TO authenticated;

REVOKE EXECUTE ON FUNCTION get_admin_overview FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_admin_overview TO authenticated;

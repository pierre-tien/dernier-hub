/*
# Channel OTP verification (e-mail and WhatsApp)

1. New Tables
- `channel_verification_codes`: one-time codes for verifying a reception channel.
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `channel` (text: 'email' | 'whatsapp')
  - `target` (text: the e-mail address or phone number being verified)
  - `code_hash` (text, not null: SHA-256 of the 6-digit code, never the code itself)
  - `expires_at` (timestamptz, not null: 10 minutes after creation)
  - `consumed_at` (timestamptz, null until the code is verified)
  - `created_at` (timestamptz)
- `channel_verifications`: one row per verified channel target.
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to the authenticated user)
  - `channel` (text: 'email' | 'whatsapp')
  - `target` (text, not null)
  - `verified_at` (timestamptz, not null)
  - unique on (user_id, channel, lower(target)) via a unique expression index.

2. Security
- RLS enabled on both tables.
- Users can SELECT and DELETE their own codes and verifications (so the UI can
  clean up after a target change). Users can NEVER INSERT a verification row or
  set verified state directly — only the edge function (service_role) writes.
- Codes are stored hashed; the plaintext code is never exposed to the browser.
- `service_role` has full grants for the edge function.

3. Functions
- `claim_channel_verification(p_code text, p_channel text, p_target text)`:
  SECURITY DEFINER, callable by `authenticated` only. Atomically marks the
  matching unconsumed, unexpired code as consumed and inserts the verification
  row. Returns boolean. Derived actor: auth.uid().

4. Notes
- No destructive operations; safe to re-run.
*/

CREATE TABLE IF NOT EXISTS channel_verification_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  target text NOT NULL,
  code_hash text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS channel_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  target text NOT NULL,
  verified_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS channel_verifications_user_channel_target_key
ON channel_verifications (user_id, channel, lower(target));

CREATE INDEX IF NOT EXISTS idx_verification_codes_lookup
ON channel_verification_codes(user_id, channel, lower(target));

ALTER TABLE channel_verification_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE channel_verifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, DELETE ON channel_verification_codes TO authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON channel_verifications TO service_role;
GRANT SELECT ON channel_verifications TO authenticated;

DROP POLICY IF EXISTS "Users can view own codes" ON channel_verification_codes;
CREATE POLICY "Users can view own codes"
ON channel_verification_codes FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own codes" ON channel_verification_codes;
CREATE POLICY "Users can delete own codes"
ON channel_verification_codes FOR DELETE
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can view own verifications" ON channel_verifications;
CREATE POLICY "Users can view own verifications"
ON channel_verifications FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION claim_channel_verification(
  p_code text,
  p_channel text,
  p_target text
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_id uuid;
BEGIN
  IF p_channel NOT IN ('email', 'whatsapp') THEN
    RAISE EXCEPTION 'Invalid channel';
  END IF;

  UPDATE channel_verification_codes
  SET consumed_at = now()
  WHERE id = (
    SELECT id FROM channel_verification_codes
    WHERE user_id = auth.uid()
      AND channel = p_channel
      AND lower(target) = lower(p_target)
      AND consumed_at IS NULL
      AND expires_at > now()
      AND code_hash = encode(sha256(p_code::bytea), 'hex')
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE SKIP LOCKED
  )
  RETURNING id INTO v_id;

  IF v_id IS NULL THEN
    RETURN false;
  END IF;

  INSERT INTO channel_verifications (user_id, channel, target)
  VALUES (auth.uid(), p_channel, p_target)
  ON CONFLICT (user_id, channel, lower(target))
  DO UPDATE SET target = EXCLUDED.target, verified_at = now();

  RETURN true;
END;
$$;

REVOKE EXECUTE ON FUNCTION claim_channel_verification FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION claim_channel_verification TO authenticated;

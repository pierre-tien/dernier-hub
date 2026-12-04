/*
# Create profiles and reception_preferences tables (OPPORTUNITY HUB)

1. New Tables
- `profiles`: one row per user account, mirroring the signup form data.
  - `id` (uuid, primary key, matches auth.users id)
  - `first_name`, `last_name` (text, from signup)
  - `email` (text, from signup)
  - `country`, `region`, `city`, `neighborhood` (text, location)
  - `education_level`, `field_of_study` (text, profile)
  - `onboarding_completed` (boolean, false until the wizard finishes)
  - `created_at`, `updated_at` (timestamps)
- `reception_preferences`: one row per user holding the full preference set
  chosen in the configuration assistant.
  - `id` (uuid, primary key)
  - `user_id` (uuid, not null, defaults to the authenticated user, unique)
  - `channels` (jsonb array: subset of "whatsapp" | "email" | "none")
  - `whatsapp_number` (text, nullable, international format)
  - `whatsapp_consent` (boolean, default false)
  - `whatsapp_verified` (boolean, default false)
  - `email_notifications_enabled` (boolean, default false)
  - `categories` (jsonb array of category keys)
  - `domains` (jsonb array of domain keys)
  - `geo_scopes` (jsonb array of zone keys)
  - `countries` (jsonb array of additional country names)
  - `formats` (jsonb array: subset of "online" | "in_person" | "hybrid")
  - `frequency` (text: "instant" | "digest_day" | "daily" | "weekly")
  - `channel_frequencies` (jsonb map channel -> frequency)
  - `start_time`, `end_time` (text "HH:MM", local time)
  - `timezone` (text, IANA name)
  - `reception_days` (jsonb array of day numbers 0-6, Sunday = 0)
  - `urgent_alerts` (boolean, default false)
  - `urgency_exception` (boolean, default false, allows alerts outside hours)
  - `relevance_preferences` (jsonb array of relevance keys)
  - `setup_completed` (boolean, default false)
  - `created_at`, `updated_at` (timestamps)

2. Security
- Enable RLS on both tables.
- Grant SELECT/INSERT/UPDATE to `authenticated` only (sign-in app, no deletes
  from the client).
- Owner-scoped policies: each user can only see and edit their own profile and
  preferences, using auth.uid().
- `service_role` gets full grants for future server-side AI distribution jobs.

3. Notes
- No destructive operations; safe to re-run.
- `profiles.id` references `auth.users` with cascade delete.
- `user_id` default `auth.uid()` lets the frontend insert without passing the owner.
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid() REFERENCES auth.users(id) ON DELETE CASCADE,
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  region text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  neighborhood text NOT NULL DEFAULT '',
  education_level text NOT NULL DEFAULT '',
  field_of_study text NOT NULL DEFAULT '',
  onboarding_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS reception_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  channels jsonb NOT NULL DEFAULT '[]'::jsonb,
  whatsapp_number text,
  whatsapp_consent boolean NOT NULL DEFAULT false,
  whatsapp_verified boolean NOT NULL DEFAULT false,
  email_notifications_enabled boolean NOT NULL DEFAULT false,
  categories jsonb NOT NULL DEFAULT '[]'::jsonb,
  domains jsonb NOT NULL DEFAULT '[]'::jsonb,
  geo_scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  countries jsonb NOT NULL DEFAULT '[]'::jsonb,
  formats jsonb NOT NULL DEFAULT '[]'::jsonb,
  frequency text NOT NULL DEFAULT 'daily',
  channel_frequencies jsonb NOT NULL DEFAULT '{}'::jsonb,
  start_time text NOT NULL DEFAULT '07:00',
  end_time text NOT NULL DEFAULT '21:00',
  timezone text NOT NULL DEFAULT 'Africa/Lome',
  reception_days jsonb NOT NULL DEFAULT '[1,2,3,4,5,6,0]'::jsonb,
  urgent_alerts boolean NOT NULL DEFAULT false,
  urgency_exception boolean NOT NULL DEFAULT false,
  relevance_preferences jsonb NOT NULL DEFAULT '[]'::jsonb,
  setup_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

CREATE INDEX IF NOT EXISTS idx_reception_preferences_user ON reception_preferences(user_id);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE reception_preferences ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE ON reception_preferences TO authenticated, service_role;

DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile"
ON profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON profiles;
CREATE POLICY "Users can insert own profile"
ON profiles FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON profiles;
CREATE POLICY "Users can update own profile"
ON profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can view own preferences" ON reception_preferences;
CREATE POLICY "Users can view own preferences"
ON reception_preferences FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own preferences" ON reception_preferences;
CREATE POLICY "Users can insert own preferences"
ON reception_preferences FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own preferences" ON reception_preferences;
CREATE POLICY "Users can update own preferences"
ON reception_preferences FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

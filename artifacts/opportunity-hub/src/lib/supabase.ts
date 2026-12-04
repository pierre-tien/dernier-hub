import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined) ||
  'https://pqywflsgzzzkxnecndcj.supabase.co';

const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBxeXdmbHNnenp6a3huZWNuZGNqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNjY4NzcsImV4cCI6MjExMTk0Mjg3N30.HgOOncUKw7j14UEkvaiEelo45tPG5PMiX9MIssp9TrY';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

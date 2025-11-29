import { createClient } from "@supabase/supabase-js";

// Safely access env to prevent crash if import.meta.env is undefined
// Cast to any to avoid TS errors if types aren't perfectly aligned in all envs
const env = (import.meta as any).env || {};

// Vercel + Vite requires variables to start with VITE_
const supabaseUrl = env.VITE_SUPABASE_URL;
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Create client with strict auth persistence settings
// If url/key are missing, use placeholders to prevent crash on init.
// The app checks isSupabaseConfigured before using the client for logic.
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    }
  }
);
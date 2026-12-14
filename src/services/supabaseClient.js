import { createClient } from "@supabase/supabase-js";

// Set these in .env (see .env.example and the README). Only the public
// anon key belongs here; the service role key stays in Edge Functions.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  console.error("Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill them in.");
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

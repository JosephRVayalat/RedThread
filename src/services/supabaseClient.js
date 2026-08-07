import { createClient } from "@supabase/supabase-js";

// ==============================================================
// TODO (YOU): Create a .env file at the project root with:
//   VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
//   VITE_SUPABASE_ANON_KEY=<your-project-anon-key>
// Both values are in Supabase Dashboard -> Project Settings -> API.
// Never put the service_role key here — that only belongs in the
// Edge Function (server-side), never in frontend code.
// ==============================================================
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  // Loud failure instead of a silent broken client — easy to miss otherwise.
  console.error(
    "Missing Supabase env vars. Did you create a .env file with VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY?"
  );
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";

// Client administrativo — usa a secret key (bypassa RLS). Uso exclusivo do backend.
export const supabaseAdmin = createClient(env.supabaseUrl, env.supabaseSecretKey, {
  auth: { persistSession: false },
});

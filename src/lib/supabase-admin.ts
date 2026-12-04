import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "./supabase";

// The public booking page has no signed-in account, so its server routes use the secret key,
// which skips row level security. Only use this for one teacher's rows at a time, found by
// their booking link, and never send anything it reads to the browser except open times.
export function supabaseAdmin() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!SUPABASE_URL || !key) return null;
  return createClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

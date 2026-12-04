import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

// tempoh's accounts and data live in Supabase. Both values are safe in the browser:
// row level security means each account can only reach its own rows.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export const supabaseReady = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

/** A Supabase client for this request that reads and refreshes the sign-in cookies. */
export async function supabaseServer() {
  const store = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages can't set cookies while rendering. The proxy refreshes them on the next request.
        }
      },
    },
  });
}

export interface SignedInUser {
  id: string;
  email: string | null;
  /** Sign-in methods on the account, such as ["google"] or ["email"]. */
  providers: string[];
  sb: SupabaseClient;
}

/** The signed-in account for this request, checked against Supabase's signing keys, or null. */
export async function currentUser(): Promise<SignedInUser | null> {
  if (!supabaseReady()) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const meta = (claims.app_metadata ?? {}) as { provider?: string; providers?: string[] };
  const providers = meta.providers ?? (meta.provider ? [meta.provider] : []);
  return { id: claims.sub, email: (claims.email as string | undefined) ?? null, providers, sb };
}

/** Only sends people back to a page on this site after signing in. */
export function safeNext(next: string | null | undefined) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/";
}

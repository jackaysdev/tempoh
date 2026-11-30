import { NextResponse } from "next/server";
import { supabaseReady, supabaseServer } from "@/lib/supabase";

// Starts Google sign-in. Google sends people back to /auth/callback.
// From the Mac app (?app=1), Google opens in the person's own browser, because Google refuses
// sign-ins inside app windows. The browser then hands the sign-in code back to the app.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = url.origin;
  const fromApp = url.searchParams.get("app") === "1";
  if (!supabaseReady()) return NextResponse.redirect(`${origin}/welcome?error=setup`);
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}/auth/callback${fromApp ? "?app=1" : ""}`, skipBrowserRedirect: true },
  });
  if (error || !data.url) return NextResponse.redirect(`${origin}/welcome?error=google`);
  return NextResponse.redirect(data.url);
}

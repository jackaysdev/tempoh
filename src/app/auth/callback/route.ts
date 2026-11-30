import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { DEMO_COOKIE } from "@/lib/session";
import { safeNext, supabaseServer } from "@/lib/supabase";

// Where Google sign-in, sign-up confirmation and password reset links land.
// It finishes the sign-in, then opens the app (or the new password page).
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const origin = request.nextUrl.origin;
  const next = safeNext(params.get("next"));
  if (params.get("error")) {
    const cancelled = params.get("error") === "access_denied";
    return NextResponse.redirect(`${origin}/welcome?error=${cancelled ? "cancelled" : "link"}`);
  }

  const code = params.get("code");
  // Google sign-in started in the Mac app finishes in the browser, which doesn't hold the app's
  // sign-in key, so the code goes back to the app to finish there. The code is useless without that key.
  if (params.get("app") === "1" && code && /^[\w-]{8,200}$/.test(code)) {
    return new NextResponse(handoffPage(`tempoh://auth?code=${encodeURIComponent(code)}`), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }

  const sb = await supabaseServer();
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;
  const { error } = code
    ? await sb.auth.exchangeCodeForSession(code)
    : tokenHash && type
      ? await sb.auth.verifyOtp({ token_hash: tokenHash, type })
      : { error: new Error("No sign-in code") };
  if (error) return NextResponse.redirect(`${origin}/welcome?error=link`);

  const res = NextResponse.redirect(`${origin}${type === "recovery" ? "/reset" : next}`);
  res.cookies.delete(DEMO_COOKIE);
  return res;
}

/** A small page that opens the tempoh Mac app, with a button in case the browser asks first. */
function handoffPage(appUrl: string) {
  const href = appUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Back to tempoh</title><meta http-equiv="refresh" content="0;url=${href}">
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;box-sizing:border-box;background:#e9e9ec;font:15px -apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif;color:#18181b}
.tile{background:#fff;border-radius:28px;padding:32px;max-width:360px;text-align:center;box-shadow:0 1px 2px rgba(0,0,0,.04),0 8px 24px rgba(0,0,0,.06)}
h1{font-size:22px;font-weight:600;margin:0 0 8px}p{margin:0 0 22px;color:#3f3f46;line-height:1.55}
a{display:inline-flex;align-items:center;justify-content:center;height:48px;padding:0 24px;border-radius:999px;background:#18181b;color:#fff;font-weight:600;text-decoration:none}
</style></head><body><div class="tile"><h1>You&rsquo;re signed in</h1>
<p>Go back to the tempoh app to finish. You can close this tab.</p>
<a href="${href}">Open tempoh</a></div></body></html>`;
}

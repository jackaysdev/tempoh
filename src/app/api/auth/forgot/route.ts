import { NextResponse } from "next/server";
import { supabaseReady, supabaseServer } from "@/lib/supabase";
import { fail, fields, friendly, validEmail } from "../_shared";

export async function POST(req: Request) {
  if (!supabaseReady()) return fail("Password reset isn't set up on this site yet.", 503);
  const { text } = await fields(req);
  const email = text("email").toLowerCase();
  if (!validEmail(email)) return fail("Enter a valid email.");
  const sb = await supabaseServer();
  const { error } = await sb.auth.resetPasswordForEmail(email, {
    redirectTo: `${new URL(req.url).origin}/auth/callback?next=/reset`,
  });
  // Same answer whether or not there's an account, so the form can't be used to look up emails.
  if (error && /rate limit|too many/i.test(error.message)) return fail(friendly(error), 429);
  if (error) console.error("Reset email failed", error.message);
  return NextResponse.json({ ok: true });
}

import { NextResponse } from "next/server";
import { supabaseReady, supabaseServer } from "@/lib/supabase";
import { fail, fields, friendly, validEmail } from "../_shared";

export async function POST(req: Request) {
  if (!supabaseReady()) return fail("Sign-up isn't set up on this site yet. You can still try the demo.", 503);
  const { text, raw } = await fields(req);
  const firstName = text("firstName", 60);
  const email = text("email").toLowerCase();
  const password = raw("password");
  if (!validEmail(email)) return fail("Enter a valid email.");
  if (password.length < 8) return fail("Use at least 8 characters for your password.");
  const sb = await supabaseServer();
  const { data, error } = await sb.auth.signUp({
    email,
    password,
    options: {
      data: { first_name: firstName || null },
      emailRedirectTo: `${new URL(req.url).origin}/auth/callback`,
    },
  });
  if (error) return fail(friendly(error));
  // With email confirmation on, there's no session until they open the link.
  return NextResponse.json({ ok: true, confirm: !data.session });
}

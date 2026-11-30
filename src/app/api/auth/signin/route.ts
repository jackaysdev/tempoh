import { NextResponse } from "next/server";
import { DEMO_COOKIE } from "@/lib/session";
import { supabaseReady, supabaseServer } from "@/lib/supabase";
import { fail, fields, friendly } from "../_shared";

export async function POST(req: Request) {
  if (!supabaseReady()) return fail("Sign-in isn't set up on this site yet. You can still try the demo.", 503);
  const { text, raw } = await fields(req);
  const email = text("email").toLowerCase();
  const password = raw("password");
  if (!email || !password) return fail("Enter your email and password.");
  const sb = await supabaseServer();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return fail(friendly(error), 401);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(DEMO_COOKIE);
  return res;
}

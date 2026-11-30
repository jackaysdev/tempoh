import { NextResponse } from "next/server";
import { DEMO_COOKIE } from "@/lib/session";
import { supabaseReady, supabaseServer } from "@/lib/supabase";

export async function POST() {
  if (supabaseReady()) await (await supabaseServer()).auth.signOut().catch((err) => console.error(err));
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(DEMO_COOKIE);
  // The old Notion-era sign-in cookie, if it's still around.
  res.cookies.delete("choreo_session");
  return res;
}

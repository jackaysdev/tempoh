import { NextResponse } from "next/server";
import { DEMO_COOKIE } from "@/lib/session";
import { supabaseReady, supabaseServer } from "@/lib/supabase";

// Signs out this browser, or with { everywhere: true } every device and the Mac app too.
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { everywhere?: unknown };
  const scope = body.everywhere === true ? "global" : "local";
  if (supabaseReady()) await (await supabaseServer()).auth.signOut({ scope }).catch((err) => console.error(err));
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(DEMO_COOKIE);
  // The old Notion-era sign-in cookie, if it's still around.
  res.cookies.delete("choreo_session");
  return res;
}

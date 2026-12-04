import { NextResponse } from "next/server";
import { removeBlob } from "@/lib/blob";
import { DEMO_COOKIE } from "@/lib/session";
import { currentUser } from "@/lib/supabase";
import { supabaseAdmin } from "@/lib/supabase-admin";

// Deletes the signed-in account for good: its songs in Vercel Blob, then the account itself,
// which removes every dance, dancer, combo, class, lesson and setting with it.
// The person has to type their own email to confirm.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "There's no account to delete in the demo." }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { email?: unknown };
  const typed = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!user.email || typed !== user.email.toLowerCase()) {
    return NextResponse.json({ error: "Type your email exactly as shown to confirm." }, { status: 400 });
  }
  const admin = supabaseAdmin();
  if (!admin) return NextResponse.json({ error: "Deleting accounts isn't set up on this site yet." }, { status: 503 });

  // Songs live outside the database, so they're removed first.
  const [dances, combos] = await Promise.all([
    user.sb.from("dances").select("song_url").not("song_url", "is", null),
    user.sb.from("combos").select("song_url").not("song_url", "is", null),
  ]);
  if (dances.error || combos.error) {
    return NextResponse.json({ error: "Couldn't read your songs, so nothing was deleted. Try again." }, { status: 500 });
  }
  for (const row of [...(dances.data ?? []), ...(combos.data ?? [])]) await removeBlob({ url: row.song_url as string });

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("Couldn't delete the account", error.message);
    return NextResponse.json({ error: "Couldn't delete your account. Try again in a minute." }, { status: 500 });
  }
  await user.sb.auth.signOut({ scope: "local" }).catch(() => {});
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(DEMO_COOKIE);
  return res;
}

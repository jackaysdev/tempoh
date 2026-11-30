import { NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase";
import { fail, fields, friendly } from "../_shared";

// Sets a new password for the signed-in account, after opening a reset link.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return fail("That reset link has expired. Ask for a new one.", 401);
  const { raw } = await fields(req);
  const password = raw("password");
  if (password.length < 8) return fail("Use at least 8 characters for your password.");
  const { error } = await user.sb.auth.updateUser({ password });
  if (error) return fail(friendly(error));
  return NextResponse.json({ ok: true });
}

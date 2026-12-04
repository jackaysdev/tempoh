import { NextResponse } from "next/server";
import { currentUser } from "@/lib/supabase";

// Saves the first name used in the greeting and on the booking page.
export async function PATCH(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Your name can't be changed in the demo." }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { firstName?: unknown };
  const firstName = typeof body.firstName === "string" ? body.firstName.trim().slice(0, 60) : "";
  const { error } = await user.sb.from("profiles").update({ first_name: firstName || null }).eq("id", user.id);
  if (error) return NextResponse.json({ error: `Couldn't save your name: ${error.message}` }, { status: 500 });
  return NextResponse.json({ firstName: firstName || null });
}

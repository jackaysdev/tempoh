import { NextResponse } from "next/server";

/** Reads a JSON body of short text fields. */
export async function fields(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const text = (key: string, max = 200) => (typeof body[key] === "string" ? (body[key] as string).trim().slice(0, max) : "");
  return { text, raw: (key: string) => (typeof body[key] === "string" ? (body[key] as string) : "") };
}

export const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

export const validEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

/** Supabase's messages, in tempoh's words. */
export function friendly(error: { message: string; code?: string }) {
  switch (error.code) {
    case "invalid_credentials":
      return "That email and password don't match. Try again, or reset your password.";
    case "email_not_confirmed":
      return "Confirm your email first. The link is in the email we sent you.";
    case "user_already_exists":
    case "email_exists":
      return "There's already an account with that email. Sign in instead.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many tries. Wait a few minutes, then try again.";
    case "same_password":
      return "Pick a password you haven't used here before.";
    case "weak_password":
      return "That password is too short or too easy to guess. Use at least 8 characters.";
  }
  const m = error.message.toLowerCase();
  if (m.includes("invalid login")) return "That email and password don't match. Try again, or reset your password.";
  if (m.includes("email not confirmed")) return "Confirm your email first. The link is in the email we sent you.";
  if (m.includes("already registered") || m.includes("already been registered")) return "There's already an account with that email. Sign in instead.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many tries. Wait a few minutes, then try again.";
  if (m.includes("same password") || m.includes("different from the old")) return "Pick a password you haven't used here before.";
  if (m.includes("weak") || m.includes("at least")) return "That password is too short or too easy to guess. Use at least 8 characters.";
  console.error("Sign-in error", error.code, error.message);
  return "Something went wrong. Try again in a minute.";
}

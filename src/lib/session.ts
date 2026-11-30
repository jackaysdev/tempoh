import { cookies } from "next/headers";

// Signed-in accounts use Supabase's own cookies (src/lib/supabase.ts). This cookie only marks a demo visitor.
export const DEMO_COOKIE = "choreo_demo";

export const cookieOptions = (maxAgeSeconds: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: maxAgeSeconds,
});

export async function currentDemoId() {
  const id = (await cookies()).get(DEMO_COOKIE)?.value;
  return id && /^[A-Za-z0-9_-]{20,}$/.test(id) ? id : null;
}

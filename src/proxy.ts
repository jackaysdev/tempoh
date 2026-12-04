import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const OLD_HOSTS = ["choreo-hq.vercel.app", "tempohapp.vercel.app"];
const NEW_ORIGIN = "https://hellotempoh.vercel.app";

// Pages anyone can open, plus the files a phone needs to install the app.
const OPEN_PATHS = [
  "/welcome",
  "/signup",
  "/forgot",
  "/guide",
  "/privacy",
  "/terms",
  "/api/demo",
  "/manifest.webmanifest",
  "/email-logo.png",
];
// The booking page and its routes are public: they show open times and take requests, nothing else.
const OPEN_PREFIXES = ["/auth/", "/api/auth/", "/book/", "/api/book/", "/icon", "/apple-icon", "/opengraph-image"];

// Refreshes the Supabase sign-in on every request, then sends signed-out visitors to sign in.
// Each API route checks the account again for itself.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // The app has moved addresses twice, so old links land on the same page at the current one.
  if (OLD_HOSTS.includes(request.headers.get("host") ?? "")) {
    return NextResponse.redirect(new URL(pathname + request.nextUrl.search, NEW_ORIGIN), 308);
  }

  let response = NextResponse.next({ request });
  let signedIn = false;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (url && key) {
    const sb = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list, headers) {
          for (const { name, value } of list) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of list) response.cookies.set(name, value, options);
          for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
        },
      },
    });
    const { data } = await sb.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  }

  const open = OPEN_PATHS.includes(pathname) || OPEN_PREFIXES.some((p) => pathname.startsWith(p));
  if (open || signedIn || request.cookies.has("choreo_demo")) return response;

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Sign in to continue" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/welcome", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

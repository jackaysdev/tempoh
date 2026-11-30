"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import GoogleButton from "@/components/auth/GoogleButton";
import PasswordInput from "@/components/auth/PasswordInput";
import { postAuth } from "@/components/auth/post";

const LINK_ERRORS: Record<string, string> = {
  cancelled: "Google sign-in was cancelled. You can try again any time.",
  google: "Google didn't finish the sign-in. Try again in a minute.",
  link: "That link has expired or was already used. Sign in, or ask for a new link.",
  setup: "Sign-in isn't set up on this site yet. You can still try the demo.",
};

export default function SignInForm() {
  const router = useRouter();
  const linkError = useSearchParams().get("error");
  const [error, setError] = useState<string | null>(linkError ? (LINK_ERRORS[linkError] ?? LINK_ERRORS.link) : null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const { error } = await postAuth("/api/auth/signin", {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (error) {
      setError(error);
      setBusy(false);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <>
      <h1 className="auth-title">Sign in</h1>
      <p className="welcome-copy">
        A choreography tracker for dance teachers. Dances, dancers, songs, costumes and solo payments in one place.
      </p>
      <GoogleButton label="Continue with Google" />
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="si-email">Email</label>
          <input id="si-email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div className="field">
          <div className="label">
            <label htmlFor="si-pass">Password</label>
            <Link href="/forgot" className="auth-link">Forgot password?</Link>
          </div>
          <PasswordInput id="si-pass" name="password" autoComplete="current-password" required />
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="btn-primary login-button" disabled={busy}>
          {busy ? "Signing in" : "Sign in"}
        </button>
      </form>
      <p className="auth-switch">
        New to tempoh? <Link href="/signup">Create an account</Link>
      </p>
      <div className="auth-rule" />
      <a className="btn login-button" href="/api/demo">
        Try the demo
      </a>
      <p className="welcome-fine auth-center">
        <a href="/guide">How it works</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
      </p>
    </>
  );
}

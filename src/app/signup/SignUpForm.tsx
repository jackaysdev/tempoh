"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import CheckEmail from "@/components/auth/CheckEmail";
import GoogleButton from "@/components/auth/GoogleButton";
import PasswordInput from "@/components/auth/PasswordInput";
import { postAuth } from "@/components/auth/post";

export default function SignUpForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ firstName: string; email: string } | null>(null);
  const [resent, setResent] = useState(false);
  const left = 8 - password.length;

  async function send(firstName: string, email: string) {
    return postAuth<{ ok: true; confirm: boolean }>("/api/auth/signup", { firstName, email, password });
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const firstName = String(form.get("firstName") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    setBusy(true);
    setError(null);
    const { data, error } = await send(firstName, email);
    setBusy(false);
    if (error || !data) return setError(error);
    if (!data.confirm) {
      router.replace("/");
      router.refresh();
      return;
    }
    setSent({ firstName, email });
  }

  if (sent) {
    return (
      <CheckEmail
        email={sent.email}
        body="Open it to confirm your account and sign in."
        resent={resent}
        onResend={async () => {
          setResent(true);
          await send(sent.firstName, sent.email);
        }}
      />
    );
  }

  return (
    <>
      <h1 className="auth-title">Create your account</h1>
      <p className="welcome-copy">Your dances, dancers and songs are only visible to you.</p>
      <GoogleButton label="Sign up with Google" />
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="su-name">First name</label>
          <input id="su-name" name="firstName" autoComplete="given-name" maxLength={60} className="input" />
        </div>
        <div className="field">
          <label className="label" htmlFor="su-email">Email</label>
          <input id="su-email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        <div className="field">
          <label className="label" htmlFor="su-pass">Password</label>
          <PasswordInput
            id="su-pass"
            name="password"
            autoComplete="new-password"
            required
            minLength={8}
            aria-describedby="su-hint"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <p id="su-hint" className={`auth-hint${left <= 0 ? " good" : ""}`}>
            {left <= 0 ? "Looks good." : password ? `At least 8 characters. ${left} more to go.` : "At least 8 characters."}
          </p>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="btn-primary login-button" disabled={busy}>
          {busy ? "Creating your account" : "Create account"}
        </button>
      </form>
      <p className="auth-switch">
        Already have an account? <Link href="/welcome">Sign in</Link>
      </p>
      <p className="welcome-fine auth-center">
        By creating an account you agree to the <a href="/terms">Terms</a> and <a href="/privacy">Privacy</a> policy.
      </p>
    </>
  );
}

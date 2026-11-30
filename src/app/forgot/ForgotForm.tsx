"use client";

import { IconArrowLeft } from "@tabler/icons-react";
import Link from "next/link";
import { useState } from "react";
import CheckEmail from "@/components/auth/CheckEmail";
import { postAuth } from "@/components/auth/post";

export default function ForgotForm() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "").trim();
    setBusy(true);
    setError(null);
    const { error } = await postAuth("/api/auth/forgot", { email });
    setBusy(false);
    if (error) return setError(error);
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <CheckEmail
        email={sentTo}
        body="Open it to set a new password."
        resent={resent}
        onResend={async () => {
          setResent(true);
          await postAuth("/api/auth/forgot", { email: sentTo });
        }}
      />
    );
  }

  return (
    <>
      <h1 className="auth-title">Reset your password</h1>
      <p className="welcome-copy">Enter the email you signed up with and we&apos;ll send you a link to set a new password.</p>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="fp-email">Email</label>
          <input id="fp-email" name="email" type="email" autoComplete="email" required className="input" />
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="btn-primary login-button" disabled={busy}>
          {busy ? "Sending" : "Send reset link"}
        </button>
      </form>
      <Link href="/welcome" className="auth-back">
        <IconArrowLeft size={15} stroke={2} aria-hidden="true" />
        Back to sign in
      </Link>
    </>
  );
}

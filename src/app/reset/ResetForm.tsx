"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import PasswordInput from "@/components/auth/PasswordInput";
import { postAuth } from "@/components/auth/post";

export default function ResetForm() {
  const router = useRouter();
  const [pass, setPass] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const hint =
    pass.length < 8 ? "At least 8 characters." : !again ? "Type it once more to confirm." : again !== pass ? "These don't match yet." : "Passwords match.";
  const ok = pass.length >= 8 && again === pass;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!ok) return setError(hint);
    setBusy(true);
    setError(null);
    const { error } = await postAuth("/api/auth/password", { password: pass });
    if (error) {
      setBusy(false);
      return setError(error);
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <>
      <h1 className="auth-title">Set a new password</h1>
      <p className="welcome-copy">You&apos;ll stay signed in on this device.</p>
      <form onSubmit={submit} noValidate>
        <div className="field">
          <label className="label" htmlFor="np-pass">New password</label>
          <PasswordInput id="np-pass" autoComplete="new-password" aria-describedby="np-hint" value={pass} onChange={(e) => setPass(e.target.value)} />
        </div>
        <div className="field">
          <label className="label" htmlFor="np-again">Type it again</label>
          <PasswordInput id="np-again" autoComplete="new-password" aria-describedby="np-hint" value={again} onChange={(e) => setAgain(e.target.value)} />
          <p id="np-hint" className={`auth-hint${ok ? " good" : ""}`}>{hint}</p>
        </div>
        {error && <p className="auth-error" role="alert">{error}</p>}
        <button type="submit" className="btn-primary login-button" disabled={busy}>
          {busy ? "Saving" : "Save password"}
        </button>
      </form>
    </>
  );
}

import LogoMark from "@/components/LogoMark";

/** The centered white card every sign-in screen sits in. */
export default function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="login">
      <div className="tile login-card auth-card">
        <div className="brand">
          <LogoMark size={36} />
          <span className="wordmark">
            temp<b>oh</b>
          </span>
        </div>
        {children}
      </div>
    </main>
  );
}

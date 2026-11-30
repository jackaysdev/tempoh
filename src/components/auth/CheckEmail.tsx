import { IconMail } from "@tabler/icons-react";
import Link from "next/link";

/** Shown after sign-up or a reset request, until they open the emailed link. */
export default function CheckEmail({ email, body, onResend, resent }: {
  email: string;
  body: string;
  onResend: () => void;
  resent: boolean;
}) {
  return (
    <div className="check-email" role="status">
      <span className="check-email-icon" aria-hidden="true">
        <IconMail size={26} stroke={1.8} />
      </span>
      <h1 className="auth-title">Check your email</h1>
      <p className="welcome-copy">
        We sent a link to <b>{email}</b>. {body}
      </p>
      <p className="auth-note">Not there after a minute? Check your spam folder. Open the link on this device.</p>
      <Link className="btn-primary login-button" href="/welcome">
        Back to sign in
      </Link>
      <p className="auth-switch">
        {resent ? "Sent again." : "Didn't get it?"}{" "}
        <button type="button" className="link-button" onClick={onResend} disabled={resent}>
          {resent ? "Check your inbox" : "Send it again"}
        </button>
      </p>
    </div>
  );
}

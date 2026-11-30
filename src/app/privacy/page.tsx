import { PORTFOLIO_URL } from "@/components/Credit";
import LogoMark from "@/components/LogoMark";
export const metadata = { title: "Privacy · tempoh" };

export default function PrivacyPage() {
  return (
    <div className="legal">
      <div className="tile legal-card">
        <a href="/welcome" className="brand">
          <LogoMark />
          <span className="wordmark">
            temp<b>oh</b>
          </span>
        </a>
        <h1>Privacy</h1>
        <p>tempoh is a personal portfolio project. Here&apos;s what it does with your information.</p>
        <h2>What tempoh stores</h2>
        <p>
          Your account: your email, the first name you give, and your password, which is never stored
          as plain text. If you sign in with Google, tempoh gets your name and email from Google and
          nothing else.
        </p>
        <p>
          Your tempoh data: dances, dancers, choreographers, combos, classes, notes, costumes, contracts
          and payments, plus your settings. If you connect a calendar, its private link is encrypted
          before it&apos;s saved.
        </p>
        <h2>Where it&apos;s kept</h2>
        <p>
          Accounts and data are kept in a Supabase database, set up so each account can only ever reach
          its own rows. Songs are kept in private Vercel Blob storage and play through links that expire
          after an hour. The app reads your data only to show and update it for you.
        </p>
        <h2>What it doesn&apos;t do</h2>
        <p>
          tempoh doesn&apos;t sell or share your information, show ads, or use analytics or tracking
          cookies. Its only cookies keep you signed in or keep your demo open.
        </p>
        <h2>Removing your data</h2>
        <p>
          Removing a dance or combo in tempoh deletes it, along with its song. To close your account
          and delete everything in it, get in touch through{" "}
          <a href={PORTFOLIO_URL} target="_blank" rel="noopener noreferrer">
            jackays.dev
          </a>
          . The demo keeps its sample data only in the server&apos;s memory, and it&apos;s cleared
          regularly.
        </p>
      </div>
    </div>
  );
}

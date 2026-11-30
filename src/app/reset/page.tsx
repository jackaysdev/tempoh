import AuthShell from "@/components/auth/AuthShell";
import ResetForm from "./ResetForm";

export const metadata = { title: "Set a new password · tempoh" };

export default function ResetPage() {
  return (
    <AuthShell>
      <ResetForm />
    </AuthShell>
  );
}

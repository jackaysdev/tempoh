import AuthShell from "@/components/auth/AuthShell";
import ForgotForm from "./ForgotForm";

export const metadata = { title: "Reset your password · tempoh" };

export default function ForgotPage() {
  return (
    <AuthShell>
      <ForgotForm />
    </AuthShell>
  );
}

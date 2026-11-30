import AuthShell from "@/components/auth/AuthShell";
import SignUpForm from "./SignUpForm";

export const metadata = { title: "Create your account · tempoh" };

export default function SignUpPage() {
  return (
    <AuthShell>
      <SignUpForm />
    </AuthShell>
  );
}

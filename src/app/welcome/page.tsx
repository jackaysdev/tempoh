import { Suspense } from "react";
import AuthShell from "@/components/auth/AuthShell";
import SignInForm from "./SignInForm";

export const metadata = { title: "Sign in · tempoh" };

export default function WelcomePage() {
  return (
    <AuthShell>
      <Suspense fallback={null}>
        <SignInForm />
      </Suspense>
    </AuthShell>
  );
}

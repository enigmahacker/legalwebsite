import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/sign-up-form";

export const metadata: Metadata = {
  title: "Request Client Access",
  description: "Create a secure Patne Legal client account."
};

export default function SignUpPage() {
  return (
    <AuthShell
      eyebrow="Private Onboarding"
      title="Create secure access."
      copy="Registration opens the assistant suite and stores conversation history under your authenticated profile."
    >
      <SignUpForm />
    </AuthShell>
  );
}

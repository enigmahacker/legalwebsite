import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/sign-in-form";

export const metadata: Metadata = {
  title: "Client Access",
  description: "Sign in to the Patne Legal client assistant suite."
};

type SignInPageProps = {
  searchParams: Promise<{
    registered?: string;
    callbackUrl?: string;
  }>;
};

export default async function SignInPage({ searchParams }: SignInPageProps) {
  const params = await searchParams;

  return (
    <AuthShell
      eyebrow="Secure Client Suite"
      title="Enter with discretion."
      copy="Access the Patne Legal Assistant, retained matter history, and secure upload intake."
    >
      <SignInForm registered={params.registered === "1"} callbackUrl={params.callbackUrl || "/assistant"} />
    </AuthShell>
  );
}

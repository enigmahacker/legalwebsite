"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

type SignInFormProps = {
  registered: boolean;
  callbackUrl: string;
};

export function SignInForm({ registered, callbackUrl }: SignInFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setError("");
    setPending(true);

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
      callbackUrl
    });

    setPending(false);

    if (result?.error) {
      setError("Sign-in failed. Check your email, password, and account status.");
      return;
    }

    router.push(result?.url || callbackUrl);
    router.refresh();
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      {registered ? <p className="success-banner">Account created. Sign in to continue.</p> : null}
      {error ? <p className="error-banner">{error}</p> : null}
      <label>
        Email
        <input
          type="email"
          name="email"
          value={email}
          autoComplete="email"
          required
          onChange={(event) => setEmail(event.target.value)}
        />
      </label>
      <label>
        Password
        <span className="password-field">
          <input
            type={showPassword ? "text" : "password"}
            name="password"
            value={password}
            autoComplete="current-password"
            required
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            type="button"
            className="icon-button"
            aria-label={showPassword ? "Hide password" : "Show password"}
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
      </label>
      <button type="submit" className="button button-gold full-width" disabled={pending}>
        <LockKeyhole size={18} aria-hidden="true" />
        {pending ? "Signing in..." : "Sign in"}
      </button>
      <p className="auth-switch">
        Need access? <Link href="/auth/sign-up">Create a client account</Link>
      </p>
    </form>
  );
}

"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { initialRegisterState, registerClient } from "@/actions/auth";

export function SignUpForm() {
  const [state, formAction, pending] = useActionState(registerClient, initialRegisterState);
  const [csrfToken, setCsrfToken] = useState("");

  useEffect(() => {
    let active = true;

    async function loadToken(): Promise<void> {
      const response = await fetch("/api/csrf", {
        cache: "no-store",
        credentials: "same-origin"
      });

      if (!response.ok) {
        return;
      }

      const data = (await response.json()) as { token: string };

      if (active) {
        setCsrfToken(data.token);
      }
    }

    void loadToken();

    return () => {
      active = false;
    };
  }, []);

  return (
    <form className="auth-form" action={formAction}>
      {state.status === "error" ? <p className="error-banner">{state.message}</p> : null}
      <input type="hidden" name="csrfToken" value={csrfToken} />
      <label>
        Full name
        <input type="text" name="name" autoComplete="name" required minLength={2} maxLength={120} />
      </label>
      <label>
        Email
        <input type="email" name="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          type="password"
          name="password"
          autoComplete="new-password"
          required
          minLength={12}
          maxLength={128}
          aria-describedby="password-help"
        />
      </label>
      <p id="password-help" className="field-help">
        Use at least 12 characters with uppercase, lowercase, and a number.
      </p>
      <button type="submit" className="button button-gold full-width" disabled={pending || !csrfToken}>
        <ShieldCheck size={18} aria-hidden="true" />
        {pending ? "Creating account..." : "Create secure account"}
      </button>
      <p className="auth-switch">
        Already have access? <Link href="/auth/sign-in">Sign in</Link>
      </p>
    </form>
  );
}

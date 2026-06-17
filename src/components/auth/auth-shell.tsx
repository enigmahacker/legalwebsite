import Image from "next/image";
import type { ReactNode } from "react";

type AuthShellProps = {
  eyebrow: string;
  title: string;
  copy: string;
  children: ReactNode;
};

export function AuthShell({ eyebrow, title, copy, children }: AuthShellProps) {
  return (
    <section className="auth-shell">
      <div className="auth-media" aria-hidden="true">
        <Image
          src="https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1400&q=82"
          alt=""
          fill
          sizes="(max-width: 900px) 100vw, 48vw"
          priority
        />
      </div>
      <div className="auth-panel">
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{copy}</p>
        {children}
      </div>
    </section>
  );
}

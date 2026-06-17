import Link from "next/link";
import { Scale } from "lucide-react";

const navigation = [
  { href: "/#practice", label: "Practice" },
  { href: "/#method", label: "Method" },
  { href: "/#intelligence", label: "AI Counsel" },
  { href: "/assistant", label: "Assistant" }
];

export function SiteHeader() {
  return (
    <header className="site-header" aria-label="Primary navigation">
      <Link href="/" className="brand-lockup" aria-label="Patne Legal home">
        <span className="brand-mark" aria-hidden="true">
          <Scale size={20} strokeWidth={1.7} />
        </span>
        <span>
          <span className="brand-name">Patne Legal</span>
          <span className="brand-subtitle">International Law Firm</span>
        </span>
      </Link>
      <nav className="nav-links" aria-label="Site">
        {navigation.map((item) => (
          <Link key={item.href} href={item.href}>
            {item.label}
          </Link>
        ))}
      </nav>
      <Link href="/auth/sign-in" className="header-action">
        Client access
      </Link>
    </header>
  );
}

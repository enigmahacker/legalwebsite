import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BriefcaseBusiness, Building2, Landmark, ShieldCheck, Sparkles } from "lucide-react";

export const metadata: Metadata = {
  title: "Patne Legal | International Counsel, Discreet Advocacy",
  description:
    "A premium law firm experience for complex disputes, cross-border transactions, private client strategy, and AI-assisted legal preparation."
};

const practices = [
  {
    title: "Complex Disputes",
    copy: "Commercial litigation, arbitration strategy, emergency relief, enforcement, and board-level risk positioning.",
    icon: Landmark
  },
  {
    title: "Corporate Mandates",
    copy: "Cross-border transactions, founder and investor negotiations, governance, diligence, and closing architecture.",
    icon: BriefcaseBusiness
  },
  {
    title: "Private Counsel",
    copy: "Confidential advisory for families, founders, executives, and high-trust matters that need discretion.",
    icon: ShieldCheck
  }
];

export default function HomePage() {
  return (
    <>
      <section className="hero-section">
        <Image
          src="https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=2200&q=82"
          alt="A refined legal library with open law books and counsel materials"
          fill
          priority
          sizes="100vw"
          className="hero-image"
        />
        <div className="hero-overlay" />
        <div className="hero-content">
          <p className="eyebrow">Royal Gold. Premium Black. Deep Navy Counsel.</p>
          <h1>Patne Legal</h1>
          <p className="hero-copy">
            International-grade advocacy for high-stakes disputes, transactions, and private mandates, supported by a
            secure AI legal assistant built for precise matter preparation.
          </p>
          <div className="hero-actions">
            <Link href="/auth/sign-up" className="button button-gold">
              Request client access
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <Link href="/assistant" className="button button-ghost">
              Open assistant
            </Link>
          </div>
        </div>
        <div className="hero-signature" aria-hidden="true">
          <span>Disputes</span>
          <span>Transactions</span>
          <span>Private Counsel</span>
        </div>
      </section>

      <section className="statement-band" aria-label="Firm positioning">
        <p>
          Built for clients who need judgment before motion, confidentiality before noise, and legal strategy that is
          composed enough to hold under pressure.
        </p>
      </section>

      <section id="practice" className="practice-section">
        <div className="section-heading">
          <p className="eyebrow">Practice Architecture</p>
          <h2>Elite counsel for moments where the structure of the decision matters.</h2>
        </div>
        <div className="practice-grid">
          {practices.map((practice) => {
            const Icon = practice.icon;

            return (
              <article className="practice-item" key={practice.title}>
                <div className="practice-icon" aria-hidden="true">
                  <Icon size={24} strokeWidth={1.6} />
                </div>
                <h3>{practice.title}</h3>
                <p>{practice.copy}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section id="method" className="cinematic-section">
        <div className="cinematic-copy">
          <p className="eyebrow">Counsel Method</p>
          <h2>Calm preparation. Sharp execution. No theatrical excess.</h2>
          <p>
            Every mandate begins with disciplined fact control: documents, timelines, obligations, leverage, exposure,
            forum, and commercial objective. The result is legal work that reads clearly in a boardroom and stands up in
            contested proceedings.
          </p>
          <ul className="signal-list">
            <li>Conflict-aware intake and secure client onboarding</li>
            <li>Issue maps for litigation, arbitration, and negotiated outcomes</li>
            <li>Audit-ready matter history and AI-assisted preparation</li>
          </ul>
        </div>
        <div className="cinematic-media">
          <Image
            src="https://images.unsplash.com/photo-1521587760476-6c12a4b040da?auto=format&fit=crop&w=1400&q=82"
            alt="A quiet premium law library with long tables and legal volumes"
            fill
            sizes="(max-width: 900px) 100vw, 44vw"
          />
        </div>
      </section>

      <section id="intelligence" className="intelligence-section">
        <div className="intelligence-panel">
          <Sparkles size={28} aria-hidden="true" />
          <p className="eyebrow">Patne Legal Assistant</p>
          <h2>Secure legal intelligence for intake, preparation, and context retention.</h2>
          <p>
            The assistant streams responses from Gemini 2.5 Pro, keeps authenticated conversation history, retrieves
            curated legal knowledge, and is designed for future vector RAG without changing the client experience.
          </p>
          <Link href="/assistant" className="text-link">
            Enter the assistant suite <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
        <div className="intelligence-grid" aria-label="Assistant capabilities">
          <div>
            <Building2 size={22} aria-hidden="true" />
            <span>Jurisdiction-aware prompts</span>
          </div>
          <div>
            <ShieldCheck size={22} aria-hidden="true" />
            <span>Prompt-injection guardrails</span>
          </div>
          <div>
            <Landmark size={22} aria-hidden="true" />
            <span>Knowledge retrieval layer</span>
          </div>
        </div>
      </section>
    </>
  );
}

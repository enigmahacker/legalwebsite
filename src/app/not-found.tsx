import Link from "next/link";

export default function NotFound() {
  return (
    <section className="not-found-section">
      <p className="eyebrow">404</p>
      <h1>That page is outside the record.</h1>
      <p>The requested page could not be found.</p>
      <Link href="/" className="button button-gold">
        Return home
      </Link>
    </section>
  );
}

import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div>
        <p className="footer-kicker">Patne Legal</p>
        <p>Discreet legal strategy for disputes, transactions, and private mandates.</p>
      </div>
      <div className="footer-links" aria-label="Footer links">
        <Link href="/auth/sign-in">Client access</Link>
        <Link href="/assistant">Legal assistant</Link>
        <Link href="/api/health">System status</Link>
      </div>
    </footer>
  );
}

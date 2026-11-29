import Link from "next/link";

export function SiteHeader() {
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link href="/" className="wordmark">
          Roadwren
        </Link>
        <nav className="site-nav" aria-label="Main">
          <Link href="/#product">Product</Link>
          <Link href="/#how">How it works</Link>
          <Link href="/#fleets">Who it is for</Link>
          <Link href="/pricing">Pricing</Link>
        </nav>
        <Link href="/demo" className="button button-primary button-sm">
          Book a demo
        </Link>
      </div>
    </header>
  );
}

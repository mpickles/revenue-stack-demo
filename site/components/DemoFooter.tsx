import Link from "next/link";
import { ConsentSettingsButton } from "./ConsentSettingsButton";

export function DemoFooter() {
  return (
    <footer className="site-footer">
      <svg className="footer-rings" viewBox="0 0 600 600" aria-hidden="true" focusable="false">
        <circle cx="120" cy="420" r="180" />
        <circle cx="120" cy="420" r="260" />
        <circle cx="120" cy="420" r="340" />
        <circle cx="120" cy="420" r="420" />
      </svg>
      <div className="site-footer-inner">
        <div className="footer-brand">
          <span className="wordmark">Roadwren</span>
          <p className="footer-tagline">Fleet telematics for delivery and service fleets.</p>
          <p className="footer-disclaimer">
            Fictional demo project. Roadwren and all data on this site are made up.
          </p>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          <div className="footer-col">
            <p className="footer-heading">Product</p>
            <Link href="/#product">Live vehicle location</Link>
            <Link href="/#product">Driver safety scores</Link>
            <Link href="/#product">Maintenance alerts</Link>
            <Link href="/pricing">Pricing</Link>
          </div>
          <div className="footer-col">
            <p className="footer-heading">Get started</p>
            <Link href="/demo">Book a demo</Link>
            <Link href="/#how">How it works</Link>
            <Link href="/#fleets">Who it is for</Link>
            <Link href="/#faq">Questions</Link>
          </div>
          <div className="footer-col">
            <p className="footer-heading">Privacy</p>
            <Link href="/privacy">Privacy</Link>
            <ConsentSettingsButton />
          </div>
        </nav>
      </div>
    </footer>
  );
}

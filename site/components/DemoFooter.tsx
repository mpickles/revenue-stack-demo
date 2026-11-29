import Link from "next/link";
import { ConsentSettingsButton } from "./ConsentSettingsButton";

export function DemoFooter() {
  return (
    <footer className="site-footer">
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
            <Link href="/#location">Live vehicle location</Link>
            <Link href="/#safety">Driver safety scores</Link>
            <Link href="/#maintenance">Maintenance alerts</Link>
            <Link href="/pricing">Pricing</Link>
          </div>
          <div className="footer-col">
            <p className="footer-heading">Get started</p>
            <Link href="/demo">Book a demo</Link>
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

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { DemoBanner } from "@/components/DemoBanner";
import { AttributionCapture } from "@/components/AttributionCapture";
import { ConsentBanner } from "@/components/ConsentBanner";
import { DemoFooter } from "@/components/DemoFooter";
import { JsonLd } from "@/components/JsonLd";
import { SiteHeader } from "@/components/SiteHeader";
import { CONSENT_DEFAULT_SCRIPT, gtmId, gtmScript } from "@/lib/headScripts";
import { organizationSchema, SITE_URL } from "@/lib/schema";
import "./globals.css";

const DESCRIPTION =
  "Fleet telematics for delivery and service fleets: live vehicle location, driver safety scores and maintenance alerts. Roadwren is a fictional company in a demo project.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Roadwren: fleet telematics for delivery and service fleets",
  description: DESCRIPTION,
  applicationName: "Roadwren",
  // A demo site for a made-up company stays out of search results (docs/spec-site.md).
  robots: { index: false, follow: false },
  openGraph: {
    type: "website",
    siteName: "Roadwren",
    title: "Roadwren: know where every vehicle is, and how it is driven",
    description: DESCRIPTION,
    url: "/",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: "Roadwren: know where every vehicle is, and how it is driven",
    description: DESCRIPTION,
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#191816" },
    { media: "(prefers-color-scheme: dark)", color: "#1c1f1e" },
  ],
};

const GTM_ID = gtmId(process.env.NEXT_PUBLIC_GTM_ID);

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script dangerouslySetInnerHTML={{ __html: CONSENT_DEFAULT_SCRIPT }} />
        {GTM_ID && <script dangerouslySetInnerHTML={{ __html: gtmScript(GTM_ID) }} />}
      </head>
      <body>
        <JsonLd data={organizationSchema()} />
        {GTM_ID && (
          <noscript>
            <iframe
              src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
              height="0"
              width="0"
              style={{ display: "none", visibility: "hidden" }}
            />
          </noscript>
        )}
        <DemoBanner />
        <SiteHeader />
        {children}
        <DemoFooter />
        <ConsentBanner />
        <AttributionCapture />
      </body>
    </html>
  );
}

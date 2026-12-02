// Structured data (schema.org JSON-LD) for search engines and AI answer engines.
// Everything here is built from the same data the pages show, so the markup
// can never say something the page does not (docs/spec-site.md, Structured data).
import type { Plan } from "./plans";

export const SITE_URL = "https://roadwren-demo.vercel.app";
const ORG_ID = `${SITE_URL}/#organization`;

type Json = Record<string, unknown>;

export function organizationSchema(): Json {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORG_ID,
    name: "Roadwren",
    url: SITE_URL,
    description:
      "Fleet telematics for delivery and service fleets. Roadwren is a fictional company in a demo project.",
  };
}

// "$19 per vehicle / month" -> "19". Custom pricing has no number.
export function priceNumber(price: string): string | null {
  const match = price.match(/^\$(\d+(?:\.\d+)?)/);
  return match ? match[1] : null;
}

export function softwareSchema(plans: Plan[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Roadwren",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web, iOS, Android",
    publisher: { "@id": ORG_ID },
    offers: plans
      .map((plan) => ({ plan, amount: priceNumber(plan.price) }))
      .filter(({ amount }) => amount !== null)
      .map(({ plan, amount }) => ({
        "@type": "Offer",
        name: plan.name,
        description: plan.summary,
        price: amount,
        priceCurrency: "USD",
        url: `${SITE_URL}/demo?plan=${plan.id}`,
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: amount,
          priceCurrency: "USD",
          unitText: "per vehicle per month",
        },
      })),
  };
}

export function faqSchema(faqs: { q: string; a: string }[]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}

// JSON for a <script> tag. "<" is escaped so a value can never close the tag.
export function toScriptJson(data: Json): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

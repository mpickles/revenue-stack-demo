import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/schema";

// robots.txt. Spec: docs/spec-ai-search.md, acceptance check 3.
// Every crawler is let in, the AI ones included: a page a search bot cannot
// reach cannot be cited in an answer. The lead API is the only thing kept out.
// Bots that fetch a page for a person may not follow this file at all.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: "/api/" }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}

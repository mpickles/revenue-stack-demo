import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/schema";

// Every page a visitor or a crawler should find. /thanks is left out: it only
// makes sense after a form is sent.
export const SITEMAP_PATHS = ["/", "/pricing", "/demo", "/privacy"] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  return SITEMAP_PATHS.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
}

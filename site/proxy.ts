// Runs on the server before each page is served. Its one job: hand requests
// from AI crawlers to the crawl log. Spec: docs/spec-ai-search.md, part 1.
//
// The page is never held up. The log is written after the response has gone
// (waitUntil), and a visitor who is not a known AI bot is passed straight on.

import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { claimedBot } from "@/lib/aiBots";
import { logAiCrawl } from "@/lib/aiCrawlLog";

export function proxy(request: NextRequest, event: NextFetchEvent) {
  const userAgent = request.headers.get("user-agent");
  // An AI bot gives its name. An AI agent in a real browser gives a signature.
  if (claimedBot(userAgent) || request.headers.has("signature-agent")) {
    event.waitUntil(
      logAiCrawl({
        userAgent,
        headers: request.headers,
        origin: request.nextUrl.origin,
        pathname: request.nextUrl.pathname,
        method: request.method,
        search: request.nextUrl.search,
      }),
    );
  }
  return NextResponse.next();
}

// Build files and the lead API are skipped before the code above even runs.
export const config = {
  matcher: ["/((?!_next/|api/).*)"],
};

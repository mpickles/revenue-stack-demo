// The AI crawler log. Spec: docs/spec-ai-search.md, part 1.
//
// What happens to one request:
//   1. Does its User-Agent claim to be a known AI bot? If not, stop. A normal
//      visitor is never logged.
//   2. Is its IP inside the ranges that company publishes? That decides
//      whether the claim is believed.
//   3. One counter goes up in the store: day, bot, company, purpose, check
//      result, status code, page. The IP itself is never stored or printed.
//
// GA4 cannot see any of this, because bots rarely run JavaScript. So the log
// is taken on the server, before the page is served.

import { claimedBot, type AiBot } from "@/lib/aiBots";
import { ipInRanges, rangesFromPublishedFile, type Range } from "@/lib/ipRanges";

// verified:   the IP is inside the company's published ranges. Counted.
// unverified: the IP is outside them. Something else using the bot's name.
// unchecked:  the published list could not be read, so nothing was proven.
//             Kept apart from both, and never counted as a real crawl.
export type Verdict = "verified" | "unverified" | "unchecked";

export type CrawlRow = {
  day: string;
  bot: string;
  company: string;
  purpose: string;
  verdict: Verdict;
  // 0 when the status was not looked up.
  status: number;
  // Empty for rows that are not verified. See pageFor().
  page: string;
};

// ---- Published IP ranges, cached ----

const RANGES_TTL_MS = 24 * 60 * 60 * 1000;
const FETCH_TIMEOUT_MS = 3000;

type CachedRanges = { ranges: Range[]; fetchedAt: number };
const rangesCache = new Map<string, CachedRanges>();

export function clearRangesCache(): void {
  rangesCache.clear();
}

// The ranges for one published file. Read once a day per server instance.
// If a refresh fails, yesterday's copy is used. Null only when there has
// never been a good read.
async function publishedRanges(url: string, now: number): Promise<Range[] | null> {
  const cached = rangesCache.get(url);
  if (cached && now - cached.fetchedAt < RANGES_TTL_MS) return cached.ranges;
  try {
    const response = await fetch(url, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`status ${response.status}`);
    const ranges = rangesFromPublishedFile(await response.json());
    if (ranges.length === 0) throw new Error("empty list");
    rangesCache.set(url, { ranges, fetchedAt: now });
    return ranges;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown";
    console.error(`[ai-crawl] could not read ${url}: ${reason}`);
    return cached ? cached.ranges : null;
  }
}

export async function verify(bot: AiBot, ip: string | null, now: number): Promise<Verdict> {
  const ranges = await publishedRanges(bot.rangesUrl, now);
  if (!ranges) return "unchecked";
  if (!ip) return "unverified";
  return ipInRanges(ip, ranges) ? "verified" : "unverified";
}

// ---- What gets stored ----

const MAX_PAGE_LENGTH = 200;

// Images, fonts, scripts and styles are not pages. robots.txt, sitemap.xml and
// llms.txt are kept: which bots ask for them is worth knowing.
const ASSET = /\.(?:png|jpe?g|gif|webp|avif|svg|ico|css|js|mjs|map|woff2?|ttf|otf|mp4|webm|pdf|json)$/i;

export function isLoggablePath(pathname: string): boolean {
  if (pathname.startsWith("/_next/") || pathname.startsWith("/api/")) return false;
  return !ASSET.test(pathname);
}

// The page is the path only. The query string is dropped: it can carry
// anything. The page is kept for verified rows only, so somebody faking a
// bot's name cannot fill the store with made-up addresses.
function pageFor(pathname: string, verdict: Verdict): string {
  return verdict === "verified" ? pathname.slice(0, MAX_PAGE_LENGTH) : "";
}

// The caller's IP as the host reports it. Vercel sets both headers itself, so
// a visitor cannot forge them.
export function clientIp(headers: Headers): string | null {
  const real = headers.get("x-real-ip")?.trim();
  if (real) return real;
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || null;
}

// ---- The store ----
//
// A Redis database reached over HTTPS (Upstash, added from the Vercel
// Marketplace, free tier). No package: one fetch call. One hash per day,
// "ai_crawl:2026-12-06", and each field in it is one row with a count.
// With no store set up, nothing is written and the site works as before.

export type Store = { url: string; token: string };

export function readStore(env: Record<string, string | undefined>): Store | null {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

export const DAYS_KEY = "ai_crawl:days";
export const dayKey = (day: string) => `ai_crawl:${day}`;

// The row as the hash field. A JSON list, in a fixed order, so the report
// script reads it back without guessing.
export function rowField(row: CrawlRow): string {
  return JSON.stringify([row.bot, row.company, row.purpose, row.verdict, row.status, row.page]);
}

export async function writeRow(store: Store, row: CrawlRow): Promise<boolean> {
  const response = await fetch(`${store.url}/pipeline`, {
    method: "POST",
    headers: { authorization: `Bearer ${store.token}`, "content-type": "application/json" },
    body: JSON.stringify([
      ["HINCRBY", dayKey(row.day), rowField(row), 1],
      ["SADD", DAYS_KEY, row.day],
    ]),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  return response.ok;
}

// ---- Status code ----
//
// The log runs before the page is served, so it cannot see the status code.
// For a verified crawl it asks the site for the same page once more (HEAD, no
// body) and stores that answer: 200, 404, or a 3xx for a redirect. The second
// request carries no bot name, so it is not logged itself.

export const PROBE_HEADER = "x-ai-crawl-probe";

async function lookUpStatus(origin: string, pathname: string): Promise<number> {
  try {
    const response = await fetch(`${origin}${pathname}`, {
      method: "HEAD",
      redirect: "manual",
      headers: { [PROBE_HEADER]: "1", "user-agent": "roadwren-crawl-log" },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    return response.status;
  } catch {
    return 0;
  }
}

// ---- One request, start to finish ----

export type RequestFacts = {
  userAgent: string | null;
  headers: Headers;
  origin: string;
  pathname: string;
};

// Returns the row that was logged, or null when nothing was. Never throws:
// a problem with the log must not break the page.
export async function logAiCrawl(
  facts: RequestFacts,
  env: Record<string, string | undefined> = process.env,
  now: Date = new Date(),
): Promise<CrawlRow | null> {
  try {
    if (facts.headers.get(PROBE_HEADER)) return null;
    const bot = claimedBot(facts.userAgent);
    if (!bot || !isLoggablePath(facts.pathname)) return null;
    const store = readStore(env);
    if (!store) return null;

    const verdict = await verify(bot, clientIp(facts.headers), now.getTime());
    const row: CrawlRow = {
      day: now.toISOString().slice(0, 10),
      bot: bot.token,
      company: bot.company,
      purpose: bot.purpose,
      verdict,
      status: verdict === "verified" ? await lookUpStatus(facts.origin, facts.pathname) : 0,
      page: pageFor(facts.pathname, verdict),
    };
    const written = await writeRow(store, row);
    if (!written) console.error(`[ai-crawl] store refused the row: bot=${row.bot}`);
    return written ? row : null;
  } catch (error) {
    const name = error instanceof Error ? error.name : "unknown";
    console.error(`[ai-crawl] log failed: ${name}`);
    return null;
  }
}
